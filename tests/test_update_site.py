"""Offline tests for the domestic update archive and the packaged PC client."""
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("update_site", ROOT / "tools/update-site/build.py")
site = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(site)


class UpdateSiteTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name)
        self.archive = self.work / "site.zip"

    def test_client_updates(self):
        site.build_zip(self.archive, "windows")
        with ZipFile(self.archive) as z:
            self.assertTrue(z.namelist())
            for path in z.namelist():
                self.assertRegex(path, r"^zhuangji/windows/updates/(stable\.json|parts/[0-9a-f]{64}\.bin)$")
            z.extractall(self.work)
        folder = self.work / "zhuangji/windows/updates"
        self.assertEqual((folder / "stable.json").read_bytes(), site.read("windows/updates/stable.json"))
        for build, rev in site.BASES.items():
            raw = subprocess.check_output(["git", "show", rev + ":windows/updates/stable.json"], cwd=ROOT)
            (self.work / (build + ".json")).write_bytes(raw)
        subprocess.run(["node", ROOT / "tests/update-site.cjs", self.work, *site.BASES], check=True)

    def test_no_overwrite_or_partial_release(self):
        self.archive.write_bytes(b"existing")
        with self.assertRaises(ValueError):
            site.build_zip(self.archive, "windows")
        self.assertEqual(self.archive.read_bytes(), b"existing")
        bad = self.work / "bad.zip"
        with patch.object(site, "checked", side_effect=ValueError("damaged")):
            with self.assertRaisesRegex(ValueError, "damaged"):
                site.build_zip(bad, "windows")
        self.assertFalse(bad.exists())
        self.assertEqual(list(self.work.iterdir()), [self.archive])

    def test_webview_files_and_download_origin(self):
        site.build_zip(self.archive, "android")
        with ZipFile(self.archive) as z:
            self.assertEqual([p for p in z.namelist() if p.endswith(".html")], ["zhuangji/wc/index.html"])
            config = json.loads(z.read("zhuangji/apk/version.json"))
            original = json.loads(site.read("apk/version.json"))
            apk = "apk/" + original["url"].split("/")[-1]
            self.assertEqual(config, {**original, "url": site.ORIGIN + apk})
            assets = json.loads(z.read("zhuangji/wc/assets/resources.json"))
            allowed = {"apk/version.json", apk, "apk/music.zip", "wc/index.html",
                       "wc/assets/boot.js", "wc/assets/resources.json"}
            for asset in assets:
                name = "wc/" + asset["path"]
                allowed.add(name)
                data = z.read("zhuangji/" + name)
                self.assertEqual(hashlib.sha256(data).hexdigest(), asset["sha256"])
            self.assertEqual(set(z.namelist()), {"zhuangji/" + name for name in allowed})


if __name__ == "__main__":
    unittest.main()
