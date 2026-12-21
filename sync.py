"""Copie manuelle des constats locaux vers une installation Elastic existante."""
import json
import os
import ssl
from contextlib import closing
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from app import connect

INDEX = "vigie-events-v1"


def send(base, path, body, bulk=False):
    if urlsplit(base).scheme != "https":
        raise ValueError("HTTPS requis")
    headers = {"Authorization": "ApiKey " + os.environ["ELASTIC_API_KEY"],
               "Content-Type": "application/x-ndjson" if bulk else "application/json",
               "kbn-xsrf": "vigie"}
    payload = body if bulk else json.dumps(body)
    request = Request(base.rstrip("/") + path, payload.encode(), headers)
    with urlopen(request, timeout=30, context=ssl.create_default_context(cafile=os.getenv("ELASTIC_CA"))) as res:
        return json.load(res)


def batch(rows):
    lines = []
    for row in rows:
        event = dict(row)
        key = event.pop("id")
        for field in ("first_seen", "last_seen"):
            event[field] = datetime.fromtimestamp(event[field], timezone.utc).isoformat()
        event["closed"] = bool(event["closed"])
        lines.extend([json.dumps({"index": {"_id": key}}), json.dumps(event)])
    return "\n".join(lines) + "\n"


def sync():
    total = 0
    with closing(connect()) as db:
        cursor = db.execute("SELECT * FROM events")
        while rows := cursor.fetchmany(500):
            result = send(os.environ["ELASTIC_URL"], "/" + INDEX + "/_bulk?refresh=wait_for", batch(rows), True)
            if result["errors"]:
                raise RuntimeError("Échec partiel de l’indexation. Vérifiez les droits et le mapping.")
            total += len(rows)
    if total and os.getenv("KIBANA_URL"):
        send(os.environ["KIBANA_URL"], "/api/data_views/data_view", {
            "data_view": {"id": INDEX, "title": INDEX, "name": "Vigie", "timeFieldName": "last_seen"},
            "override": True})
    print(total, "constats indexés")


if __name__ == "__main__":
    sync()
