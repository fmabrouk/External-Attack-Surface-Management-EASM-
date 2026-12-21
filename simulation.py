"""Vigie, atelier local indépendant avec des données synthétiques."""
import json
import tempfile
import time
from contextlib import closing, contextmanager
from pathlib import Path

from app import Handler, LocalServer, connect, ingest


def populate(db):
    now = int(time.time())
    hosts = ["portail", "docs", "support", "factures", "config", "catalogue",
             "livraison", "mobile", "partenaires", "statut", "api", "boutique"]
    for i, label in enumerate(hosts):
        host = label + ".rivage.example"
        day = now - (12 - i) * 86400
        ingest(db, "Subfinder", host, observed_at=day)
        if i % 2 == 0:
            xml = (f'<nmaprun><host><hostnames><hostname name="{host}"/></hostnames>'
                   '<ports><port protocol="tcp" portid="443"><state state="open"/>'
                   '<service name="https"/></port></ports></host></nmaprun>')
            ingest(db, "Nmap", xml, observed_at=day)
    ingest(db, "DNSTwist", json.dumps([
        {"domain": "rivage.example", "fuzzer": "*original"},
        {"domain": "rivge.example", "fuzzer": "omission"},
        {"domain": "rivvage.example", "fuzzer": "repetition"}
    ]), observed_at=now - 3 * 86400)
    for index, name, level, days in [
        (1, "En-tête de sécurité absent", "low", 6),
        (2, "Politique de sécurité incomplète", "medium", 5),
        (3, "Certificat proche de l’expiration", "medium", 2),
        (10, "Certificat TLS expiré", "high", 1),
        (0, "Certificat révoqué", "critical", 0)
    ]:
        report = {"host": hosts[index] + ".rivage.example",
                  "info": {"name": name, "severity": level}}
        ingest(db, "Nuclei", json.dumps(report), observed_at=now - days * 86400)
    with db:
        db.execute("UPDATE events SET closed=1 WHERE level='low'")


@contextmanager
def workshop(port=8081):
    with tempfile.TemporaryDirectory(prefix="vigie-") as directory:
        path = Path(directory) / "simulation.db"
        with closing(connect(path)) as db:
            populate(db)
        with LocalServer(("127.0.0.1", port), Handler) as server:
            server.database = path
            yield server


if __name__ == "__main__":
    with workshop() as server:
        print("Atelier Rivage | http://127.0.0.1:8081/ | Ctrl+C pour quitter", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
