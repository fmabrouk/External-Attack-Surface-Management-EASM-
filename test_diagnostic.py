import json
import threading
import unittest
from http.client import HTTPConnection
from unittest.mock import patch

import app
from diagnostic import report


class DiagnosticTest(unittest.TestCase):
    def test_unavailable_is_distinct(self):
        checks = report({"defender": False, "Public": True, "Private": "False"})["checks"]
        self.assertEqual([x["status"] for x in checks], ["review", "ok"] + ["unknown"] * 5)

    def test_local_only(self):
        server = self.enterContext(app.LocalServer(("127.0.0.1", 0), app.Handler))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        origin = f"http://127.0.0.1:{server.server_port}"
        with patch.object(app, "diagnose", return_value=(report({}), 200)) as check:
            for source, body, expected in [
                ("https://example.org", {}, 403),
                (origin, {"target": "example.org"}, 400),
                (origin, {}, 200),
            ]:
                client = HTTPConnection("127.0.0.1", server.server_port, timeout=5)
                try:
                    client.request("POST", "/api/diagnostic", json.dumps(body),
                                   {"Content-Type": "application/json", "Origin": source})
                    self.assertEqual(client.getresponse().status, expected)
                finally:
                    client.close()
            check.assert_called_once_with()
