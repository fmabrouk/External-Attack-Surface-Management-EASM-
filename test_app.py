import json
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import app
import sync


class Reports(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(app, "DB", Path(folder.name) / "test.db"))
        self.db = self.enterContext(closing(app.connect()))

    def test_formats(self):
        for source, data in [
            ("Nmap", '<nmaprun><host><address addr="192.0.2.1"/><ports><port protocol="tcp" portid="443"><state state="open"/></port></ports></host></nmaprun>'),
            ("Subfinder", 'API.EXAMPLE\n{"host":"api.example"}'),
            ("DNSTwist", '[{"domain":"a.example","fuzzer":"omission"}]'),
            ("Nuclei", '{"host":"https://api.example/path","info":{"name":"Test","severity":"high"}}')
        ]:
            self.assertEqual(app.ingest(self.db, source, data), 1)
        self.assertEqual(self.db.execute("SELECT count(*) FROM events").fetchone()[0], 4)

    def test_persistence(self):
        app.ingest(self.db, "Subfinder", "api.example")
        with self.db:
            self.db.execute("UPDATE events SET closed=1")
        with closing(app.connect()) as other:
            app.ingest(other, "Subfinder", "API.EXAMPLE")
            self.assertEqual([r["closed"] for r in other.execute("SELECT * FROM events")], [1])

    def test_atomic(self):
        with self.assertRaises(ValueError):
            app.ingest(self.db, "Subfinder", "a.example\nbad value")
        self.assertFalse(self.db.execute("SELECT * FROM events").fetchall())

    def test_xml(self):
        with self.assertRaises(ValueError):
            app.ingest(self.db, "Nmap", '<!DOCTYPE nmaprun [<!ENTITY x "x">]><nmaprun/>')

    @patch.dict("os.environ", ELASTIC_URL="https://es.example", KIBANA_URL="https://kb.example")
    @patch("sync.send", return_value={"errors": False})
    def test_sync(self, send):
        app.ingest(self.db, "Subfinder", "a.example")
        sync.sync()
        data = send.call_args_list[0].args[2].splitlines()
        self.assertEqual(json.loads(data[1])["host"], "a.example")
        self.assertEqual(send.call_args_list[1].args[2]["data_view"]["title"], sync.INDEX)
