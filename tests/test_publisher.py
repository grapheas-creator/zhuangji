"""Isolated release, retry, and installation safety checks. No cloud credentials."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools/update-site"))
import build
import install
import publish
import receiver as r


def archive(*paths):
    buf = io.BytesIO()
    with ZipFile(buf, "w") as z:
        for p in paths:
            z.writestr(p, b"fixture")
    return buf.getvalue()


def record(data):
    return [len(data), hashlib.sha256(data).hexdigest()]


def mobile(content="01457", code=1238):
    package = f"apk/wangcai-{code:05d}.apk"
    app = archive("classes.dex", "AndroidManifest.xml")
    js = f"const APP_BUILD='{content}'".encode()
    return {package: app, "apk/music.zip": archive("m01.mp3", "manifest.js"),
            r.VERSION: r.encoded({"url": r.ORIGIN + package, "code": code,
                                  "content": content, "size": len(app)}),
            "wc/assets/boot.js": b"boot", "wc/assets/game.js": js,
            "wc/index.html": f'boot.js?v={content}" data-build="{content}"'.encode(),
            r.RESOURCES: r.encoded([{"path": "assets/game.js", "size": len(js),
                                     "sha256": record(js)[1]}])}


def release(build_number):
    rev = build.BASES[build_number]
    return subprocess.check_output(["git", "show", rev + ":" + r.STABLE], cwd=ROOT)


class PublishingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.stable = release("01457")

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        slot = self.root / ("release-" + "0" * 32)
        self.game = slot / "zhuangji"
        data = {r.STABLE: self.stable, **mobile()}
        for path, content in data.items():
            dest = self.game / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content)
        self.initial = r.index_release(slot, {p: record(b) for p, b in data.items()})
        r.swap(self.root, "current", slot.name)
        self.publisher = r.Publisher(self.root)

    def prepare(self, data):
        req = r.encoded({"base": self.publisher.status()["revision"],
                         "files": {p: record(b) for p, b in data.items()}})
        return self.publisher.prepare(req)

    def stage(self, data):
        blobs = {record(b)[1]: b for b in data.values()}
        result = self.prepare(data)
        for h, offset in result["offsets"].items():
            while offset < len(blobs[h]):
                chunk = blobs[h][offset:offset + r.CHUNK]
                self.publisher.part(result["session"], h, offset, chunk)
                offset += len(chunk)
        return result["session"]

    def test_verify_then_publish_and_reject_stale_upload(self):
        data = mobile("01458")
        session = self.stage(data)
        result = self.publisher.finish(session, False)
        self.assertFalse(result["published"])
        self.assertEqual(self.initial, self.publisher.status())
        self.assertEqual(self.prepare(data)["offsets"], {})
        result = self.publisher.finish(session, True)
        self.assertTrue(result["published"])
        self.assertEqual((self.root / "previous/zhuangji").resolve(), self.game)
        self.assertEqual(self.publisher.status()["versions"]["android"], "01458")
        self.assertEqual((self.root / "current/zhuangji" / r.STABLE).read_bytes(), self.stable)
        with self.assertRaises(r.Rejected):
            self.publisher.finish(session, True)
        with self.assertRaisesRegex(r.Rejected, "downgrade"):
            self.publisher.finish(self.stage(mobile()), True)
        self.assertEqual(self.publisher.status()["versions"]["android"], "01458")

    def test_no_path_escape_or_unlisted_files(self):
        data = mobile("01458")
        for bad in ("index.html", "wc/../index.html", "wc/assets/../x.js",
                    "/tmp/other", "wc/assets/x.php", "wc/assets/evil.js\x00.json",
                    "windows/updates/parts/notahash.bin", "wc/assets/link.html"):
            with self.subTest(path=bad), self.assertRaises(r.Rejected):
                self.prepare({**data, bad: b"x"})
        with self.assertRaisesRegex(r.Rejected, "unexpected"):
            self.publisher.finish(self.stage({**data, "wc/assets/unlisted.js": b"x"}), True)
        self.assertEqual(self.initial, self.publisher.status())

    def test_resume_reject_wrong_offsets_and_damaged_chunks(self):
        data = mobile("01458")
        result = self.prepare(data)
        body = data["wc/index.html"]
        h = record(body)[1]
        session = result["session"]
        self.publisher.part(session, h, 0, body[:3])
        self.assertEqual(self.prepare(data)["offsets"][h], 3)
        with self.assertRaisesRegex(r.Rejected, "offset"):
            self.publisher.part(session, h, 0, body)
        with self.assertRaisesRegex(r.Rejected, "damaged"):
            self.publisher.part(session, h, 3, b"x" * (len(body) - 3))
        self.assertEqual(self.prepare(data)["offsets"][h], 0)
        with self.assertRaisesRegex(r.Rejected, "incomplete"):
            self.publisher.finish(session, True)
        self.assertEqual(self.initial, self.publisher.status())
        self.assertTrue(self.publisher.finish(self.stage(data), True)["published"])

    def test_invalid_manifest_reused_version_and_content_integrity(self):
        bad = json.loads(self.stable)
        bad["message"] += " "
        for data in ({r.STABLE: r.encoded(bad)}, {r.STABLE: release("01456")},
                     {**mobile(), "wc/assets/boot.js": b"silent replacement"},
                     {**mobile("01458"), "wc/assets/game.js": b"damaged"},
                     {**mobile("01458"), "apk/music.zip": archive("manifest.js", "../file")}):
            with self.subTest(names=len(data)), self.assertRaises(r.Rejected):
                self.publisher.finish(self.stage(data), True)
            self.assertEqual(self.initial, self.publisher.status())

    def test_new_signed_pc_release_needs_all_changed_parts(self):
        old = release("01456")
        (self.game / r.STABLE).write_bytes(old)
        index = self.publisher.current()["files"]
        index[r.STABLE] = record(old)
        r.index_release(self.game.parent, index)
        with self.assertRaisesRegex(r.Rejected, "missing changed"):
            self.publisher.finish(self.stage({r.STABLE: self.stable}), True)
        data = {r.STABLE: self.stable}
        old_files = r.signed_manifest(self.game)[1]
        for p, n, h in json.loads(json.loads(self.stable)["message"])["files"]:
            if old_files.get(p) != [n, h]:
                path = r.PC + "parts/" + h + ".bin"
                data[path] = build.checked(path, n, h)
        result = self.publisher.finish(self.stage(data), True)
        self.assertTrue(result["published"])
        self.assertEqual(result["versions"]["windows"], "01457")
        self.assertEqual((self.root / "current/zhuangji" / r.VERSION).read_bytes(), mobile()[r.VERSION])

    def test_apk_change_keeps_previous_and_preserves_other_platform(self):
        for code in (1239, 1240, 1241):
            self.publisher.finish(self.stage(mobile(code=code)), True)
            live = self.root / "current/zhuangji/apk"
            self.assertEqual(sorted(p.name for p in live.glob("*.apk")),
                             [f"wangcai-{i:05d}.apk" for i in (code-1, code)])
            self.assertEqual(self.publisher.status()["versions"]["apk"], code)

    def test_credential_not_forwarded_to_redirects(self):
        handler = publish.NoRedirect()
        self.assertIsNone(handler.redirect_request(None, None, 302, "", {}, "https://example.org/"))
        with self.assertRaises(ValueError):
            publish.Client("")


class InstallationTests(unittest.TestCase):
    def test_pinned_server_program(self):
        self.assertEqual(r.digest(Path(r.__file__)), install.SOURCE_SHA)

    def test_rule_check_and_rollback(self):
        for failure in ("nginx", "reload", "smoke", None):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                enabled = root / "sites-enabled"
                enabled.mkdir()
                path = root / "site"
                original = (b"server { server_name www.rkbtz.top;\n" + install.OLD +
                            b"    location / { proxy_pass http://example.invalid; }\n    listen 443 ssl; }")
                path.write_bytes(original)
                (enabled / "site").symlink_to(path)
                (enabled / "untouched").write_bytes(b"unrelated")
                error = RuntimeError("simulated failure")
                calls = {"nginx": [error, None, None], "reload": [None, error, None, None]}.get(failure)
                with patch.object(install, "NGINX", root), patch.object(install, "run", side_effect=calls), \
                        patch.object(install, "smoke", side_effect=error if failure == "smoke" else None):
                    self.assertEqual(install.site_config(), (path, original))
                    if failure:
                        with self.assertRaisesRegex(RuntimeError, "simulated"):
                            install.switch(path, original, "", {})
                        self.assertEqual(path.read_bytes(), original)
                    else:
                        install.switch(path, original, "", {})
                        self.assertEqual(path.read_bytes(), original.replace(install.OLD, install.NEW))
                        self.assertEqual(next(root.glob("wangcai-*/original")).read_bytes(), original)
                        with self.assertRaises(RuntimeError):
                            install.site_config()
                    self.assertTrue((enabled / "site").is_symlink())
                    self.assertEqual((enabled / "untouched").read_bytes(), b"unrelated")


if __name__ == "__main__":
    unittest.main()
