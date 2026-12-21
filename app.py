"""Vigie — consultation locale de rapports de sécurité."""
import hashlib
import ipaddress
import json
import re
import sqlite3
import socket
import time
import xml.etree.ElementTree as ET
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from diagnostic import diagnose

ROOT = Path(__file__).resolve().parent
DB = ROOT / "vigie.db"
LEVELS = ["critical", "high", "medium", "low", "info"]
SOURCES = ("Nmap", "Nuclei", "Subfinder", "DNSTwist")


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = not hasattr(socket, "SO_EXCLUSIVEADDRUSE")
    allow_reuse_port = False

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def hostname(value):
    raw = value.strip()
    try:
        return str(ipaddress.ip_address(raw))
    except ValueError:
        pass
    url = urlsplit(raw if "://" in raw else "//" + raw)
    host = (url.hostname or "").rstrip(".").encode("idna").decode().lower()
    if not re.fullmatch(r"[a-z0-9._-]{1,253}", host):
        raise ValueError
    return host


def parse(source, data):
    if source == "Nmap":
        if re.search(r"<!ENTITY|<!DOCTYPE[^>]*\[", data, re.I):
            raise ValueError
        root = ET.fromstring(data)
        if root.tag != "nmaprun":
            raise ValueError
        for item in root.findall("host"):
            address = item.find("address")
            name = item.find("hostnames/hostname")
            host = hostname(name.get("name") if name is not None else address.get("addr"))
            for port in item.findall("ports/port"):
                if port.find("state").get("state") == "open":
                    service = port.find("service")
                    label = service.get("name", "") if service is not None else ""
                    yield host, f"Service ouvert · {port.get('portid')}/{port.get('protocol')} {label}".strip(), "info"
        return
    if source not in SOURCES:
        raise ValueError
    if data.lstrip().startswith("["):
        records = json.loads(data)
    else:
        records = (json.loads(line) if line.strip().startswith("{") else line.strip()
                   for line in data.splitlines() if line.strip())
    for item in records:
        if source == "Subfinder":
            yield hostname(item if isinstance(item, str) else item["host"]), "Sous-domaine observé", "info"
        elif source == "DNSTwist":
            if item.get("fuzzer") != "*original":
                yield hostname(item["domain"]), "Variante de domaine · " + item["fuzzer"], "info"
        else:
            info = item["info"]
            level = info.get("severity", "info").lower()
            yield hostname(item.get("host") or item["matched-at"]), info["name"], level if level in LEVELS else "info"


def connect(path=None):
    db = sqlite3.connect(DB if path is None else path)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS events(
        id TEXT PRIMARY KEY, host TEXT, title TEXT, level TEXT, source TEXT,
        first_seen INTEGER, last_seen INTEGER, closed INTEGER DEFAULT 0)""")
    return db


def ingest(db, source, data, *, observed_at=None):
    now = int(time.time()) if observed_at is None else observed_at
    ids = set()
    with db:
        for host, title, level in parse(source, data):
            if not isinstance(title, str) or not title.strip() or len(title) > 400:
                raise ValueError
            key = hashlib.sha256(json.dumps([source, host, title]).encode()).hexdigest()
            db.execute("""INSERT INTO events VALUES(?,?,?,?,?,?,?,0)
                ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen, level=excluded.level""",
                       (key, host, title, level, source, now, now))
            ids.add(key)
            if len(ids) > 10000:
                raise ValueError
        if not ids:
            raise ValueError
    return len(ids)


class Handler(BaseHTTPRequestHandler):
    def send(self, data, mime="application/json", status=200):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)

    def valid(self):
        port = self.server.server_port
        return self.headers.get("Host") in (f"localhost:{port}", f"127.0.0.1:{port}")

    def database(self):
        return connect(getattr(self.server, "database", None))

    def do_GET(self):
        if not self.valid():
            return self.send({}, status=403)
        if self.path == "/api/events":
            with closing(self.database()) as db:
                return self.send([dict(row) for row in db.execute("SELECT * FROM events ORDER BY last_seen DESC")])
        files = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
                 "/style.css": ("style.css", "text/css"),
                 "/assets/vigie.svg": ("assets/vigie.svg", "image/svg+xml"),
                 "/assets/favicon.svg": ("assets/favicon.svg", "image/svg+xml"),
                 "/favicon.ico": ("assets/favicon.svg", "image/svg+xml")}
        if self.path not in files:
            return self.send({}, status=404)
        name, mime = files[self.path]
        self.send((ROOT / name).read_bytes(), mime)

    def do_POST(self):
        if (not self.valid() or self.headers.get("Content-Type") != "application/json"
                or self.headers.get("Origin") != "http://" + self.headers["Host"]):
            return self.send({}, status=403)
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 8000000:
                raise ValueError
            body = json.loads(self.rfile.read(size).decode())
            if self.path == "/api/diagnostic":
                if getattr(self.server, "database", None) is not None or self.client_address[0] != "127.0.0.1":
                    return self.send({"error": "Diagnostic réservé à l’application locale."}, status=403)
                if body != {}:
                    return self.send({"error": "Ce diagnostic ne prend aucun paramètre."}, status=400)
                data, status = diagnose()
                return self.send(data, status=status)
            with closing(self.database()) as db:
                if self.path == "/api/import":
                    return self.send({"count": ingest(db, body["source"], body["data"])})
                if self.path == "/api/status" and isinstance(body["closed"], bool):
                    with db:
                        result = db.execute("UPDATE events SET closed=? WHERE id=?", (body["closed"], body["id"]))
                        if result.rowcount != 1:
                            raise ValueError
                    return self.send({"ok": True})
        except (ValueError, KeyError, AttributeError, TypeError, ET.ParseError, RecursionError, LookupError, sqlite3.ProgrammingError):
            return self.send({"error": "Rapport vide ou invalide. Vérifiez le format et la source."}, status=400)
        self.send({}, status=404)


if __name__ == "__main__":
    with LocalServer(("127.0.0.1", 8080), Handler) as server:
        print("Vigie · http://127.0.0.1:8080", flush=True)
        server.serve_forever()

