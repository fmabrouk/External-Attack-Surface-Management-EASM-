import json
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

import app
from simulation import workshop


class WorkshopTest(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(app, "DB", Path("missing-directory") / "forbidden.db"))
        server = self.enterContext(workshop(0))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        self.port = server.server_port

    def request(self, route, payload=None, expected=200):
        client = HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            headers = {"Content-Type": "application/json", "Origin": f"http://127.0.0.1:{self.port}"}
            client.request("POST" if payload is not None else "GET", "/api/" + route,
                           json.dumps(payload) if payload is not None else None, headers)
            response = client.getresponse()
            self.assertEqual(response.status, expected)
            return json.loads(response.read())
        finally:
            client.close()

    def test_workshop_blocks_diagnostic(self):
        with patch.object(app, "diagnose") as check:
            self.request("diagnostic", {}, 403)
            check.assert_not_called()

    def test_exclusive_port(self):
        with self.assertRaises(OSError):
            with app.LocalServer(("127.0.0.1", self.port), app.Handler):
                self.fail("Port partagé")

    def test_follow_up(self):
        events = self.request("events")
        self.assertEqual(len(events), 25)
        self.assertEqual(len({r["host"] for r in events}), 14)
        self.assertEqual({r["source"] for r in events}, set(app.SOURCES))
        critical = next(r["id"] for r in events if r["level"] == "critical")
        self.request("status", {"id": critical, "closed": True})
        report = Path(__file__).with_name("controle-rivage.jsonl").read_text(encoding="utf-8")
        for _ in range(2):
            self.assertEqual(self.request("import", {"source": "Nuclei", "data": report}), {"count": 2})
        events = self.request("events")
        self.assertEqual(len(events), 26)
        self.assertTrue(next(r["closed"] for r in events if r["id"] == critical))
        self.request("status", {"id": critical, "closed": False})
        self.assertEqual(sum(not r["closed"] for r in self.request("events")), 25)
        self.request("import", {"source": "Nuclei", "data": "{"}, 400)
        self.assertEqual(len(self.request("events")), 26)
