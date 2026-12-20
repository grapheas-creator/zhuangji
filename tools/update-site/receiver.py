"""Private, socket-activated Wangcai publisher. Only Nginx listens on TCP."""
import base64
from hashlib import file_digest, sha256
import hmac
from http.server import BaseHTTPRequestHandler
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import socketserver
import tempfile
from zipfile import BadZipFile, ZipFile

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.serialization import load_der_public_key

STATE = Path("/var/lib/wangcai-publish")
ENDPOINT = "/zhuangji/_publish"
ORIGIN = "https://www.rkbtz.top/zhuangji/"
MIB = 1024 * 1024
CHUNK = MIB
HEX = re.compile(r"[0-9a-f]{64}")
PC = "windows/updates/"
STABLE = PC + "stable.json"
VERSION = "apk/version.json"
RESOURCES = "wc/assets/resources.json"
WEB = {"wc/index.html", RESOURCES, "wc/assets/boot.js", "wc/music-player.js"}
ASSET = re.compile(r"wc/assets/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\."
                   r"(?:css|js|json|webp|jpeg|jpg|png|ogg|mp3|mp4|webm|woff2|bin)")
APK = re.compile(r"apk/wangcai-([0-9]{5,8})\.apk")
PART = re.compile(r"windows/updates/parts/([0-9a-f]{64})\.bin")
PC_KEY = load_der_public_key(base64.b64decode(
    "MCowBQYDK2VwAyEAqkDKhr0n8iNNamf1QYLfqmAjcy2NRgXNaMdOkG7V+dw="))


class Rejected(Exception):
    def __init__(self, message, status=422):
        super().__init__(message)
        self.status = status


def require(ok, reason, status=422):
    if not ok:
        raise Rejected(reason, status)


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def unique(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), "duplicate JSON key")
    return result


def decode(data):
    return json.loads(data.decode("utf-8"), object_pairs_hook=unique,
                      parse_constant=lambda _: require(False, "invalid number"))


def encoded(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()


def check_files(files):
    require(isinstance(files, dict) and 1 <= len(files) <= 6000, "bad file count")
    total = 0
    for name, item in files.items():
        require(isinstance(name, str) and len(name) <= 220 and
                (name in WEB | {VERSION, STABLE, "apk/music.zip"}
                 or ASSET.fullmatch(name) or APK.fullmatch(name) or PART.fullmatch(name)),
                "path outside the game release")
        require(isinstance(item, list) and len(item) == 2, "bad file record")
        size, checksum = item
        limit = MIB if name in {VERSION, STABLE, RESOURCES} else 128 * MIB
        if name in {"wc/index.html", "wc/assets/game.js", "wc/assets/boot.js"}:
            limit = 12 * MIB
        require(type(size) is int and 0 < size <= limit and isinstance(checksum, str)
                and HEX.fullmatch(checksum), "invalid size or digest")
        if PART.fullmatch(name):
            require(name == PC + "parts/" + checksum + ".bin", "incorrect part name")
        total += size
    require(total <= 640 * MIB, "release too large")


def signed_manifest(game):
    envelope = decode((game / STABLE).read_bytes())
    message = envelope["message"]
    try:
        PC_KEY.verify(base64.b64decode(envelope["signature"], validate=True), message.encode())
    except (InvalidSignature, ValueError):
        raise Rejected("invalid Windows signature") from None
    m = decode(message.encode())
    require(m["channel"] == "wangcai-pc-v1" and re.fullmatch("[0-9]{5}", m["version"])
            and 1 <= len(m["files"]) <= 3000, "invalid Windows release")
    index = {name: [size, h] for name, size, h in m["files"]}
    require(len(index) == len(m["files"]) and
            {"index.html", "assets/boot.js", "assets/resources.json",
             "assets/game.js", "controls.js"} <= index.keys(), "incomplete Windows manifest")
    return m["version"], index


def check_archives(game, package):
    # No uploaded archive is ever extracted or executed on this host.
    with ZipFile(game / package) as apk:
        names = apk.namelist()
        require({"AndroidManifest.xml", "classes.dex"} <= set(names)
                and len(names) == len(set(names)), "invalid APK structure")
    with ZipFile(game / "apk/music.zip") as music:
        names = music.namelist()
        require("manifest.js" in names and len(names) == len(set(names))
                and all(re.fullmatch(r"manifest\.js|m[0-9]+\.(?:ogg|mp3)", n) for n in names)
                and sum(f.file_size for f in music.infolist()) <= 256 * MIB,
                "invalid music package")


def validate(game, files, old=None, old_files=None):
    """Check the candidate before it can become visible to any player."""
    check_files(files)
    for name, (size, checksum) in files.items():
        p = game / name
        require(p.is_file() and p.stat().st_size == size and digest(p) == checksum,
                "file integrity check failed")
    win, pc = signed_manifest(game)
    previous_pc = {}
    old_files = old_files or {}
    if old:
        last_win, previous_pc = signed_manifest(old)
        require(win > last_win or (win == last_win and files[STABLE] == old_files[STABLE]),
                "Windows downgrade or reused build")
    allowed = {STABLE, VERSION, "apk/music.zip", "wc/index.html",
               "wc/assets/boot.js", RESOURCES}
    for name, entry in pc.items():
        size, h = entry
        part = PC + "parts/" + h + ".bin"
        if old and previous_pc.get(name) != entry:
            require(files.get(part) == entry, "missing changed Windows part")
        if part in files:
            require(files[part] == entry, "bad Windows part")
            allowed.add(part)
    # A launcher can be finishing a download it started before the cutover.
    allowed.update(p for p in old_files if PART.fullmatch(p) and files.get(p) == old_files[p])

    version = decode((game / VERSION).read_bytes())
    content, code = version["content"], version["code"]
    require(re.fullmatch("[0-9]{5}", content) and type(code) is int
            and 0 < code < 100000000, "bad Android version")
    package = f"apk/wangcai-{code:05d}.apk"
    require(version["url"] == ORIGIN + package and package in files
            and version["size"] == files[package][0], "bad domestic APK address or size")
    allowed.add(package)
    check_archives(game, package)
    if old:
        prev = decode((old / VERSION).read_bytes())
        prior = f"apk/wangcai-{prev['code']:05d}.apk"
        require(content >= prev["content"] and code >= prev["code"], "Android downgrade")
        require(files.get(prior) == old_files[prior], "replaced existing APK")
        allowed.add(prior)
        allowed.update(p for p in old_files if APK.fullmatch(p) and files.get(p) == old_files[p])
        if content == prev["content"]:
            same = lambda items: {n: v for n, v in items.items()
                                  if n.startswith("wc/") or n == "apk/music.zip"}
            require(same(files) == same(old_files), "reused Android content version")
            if code == prev["code"]:
                require(version == prev, "reused Android version")
    require(f'boot.js?v={content}" data-build="{content}"'.encode()
            in (game / "wc/index.html").read_bytes(), "wrong WebView entry version")
    assets = decode((game / RESOURCES).read_bytes())
    require(isinstance(assets, list) and len(assets) <= 3000, "bad Android manifest")
    for entry in assets:
        name = "wc/" + entry["path"]
        require(name not in allowed and (ASSET.fullmatch(name) or name == "wc/music-player.js")
                and files.get(name) == [entry["size"], entry["sha256"]], "invalid Android resource")
        allowed.add(name)
    require("wc/assets/game.js" in allowed and f"APP_BUILD='{content}'".encode()
            in (game / "wc/assets/game.js").read_bytes(), "wrong game version")
    require(allowed == files.keys(), "unexpected or missing game files")
    return {"windows": win, "android": content, "apk": code}


def index_release(directory, files, old=None, old_files=None):
    versions = validate(directory / "zhuangji", files, old, old_files)
    info = {"versions": versions, "revision": sha256(encoded(files)).hexdigest()}
    (directory / "index.json").write_bytes(encoded({"files": files, **info}))
    return info


def swap(state, link, target):
    require(re.fullmatch(r"release-[a-f0-9]{32}", target), "bad release slot")
    tmp = state / (link + ".new")
    tmp.unlink(missing_ok=True)
    tmp.symlink_to(target)
    os.replace(tmp, state / link)


class Publisher:
    """One serialized writer. A stale or interrupted upload cannot switch releases."""
    def __init__(self, state):
        self.state = state
        self.pending = state / "pending"

    def current(self):
        return decode((self.state / "current/index.json").read_bytes())

    def status(self):
        result = self.current()
        del result["files"]
        return result

    def prepare(self, request):
        plan = decode(request)
        current = self.current()
        require(plan["base"] == current["revision"], "release changed", 409)
        files = plan["files"]
        check_files(files)
        has_pc = any(n.startswith(PC) for n in files)
        has_android = any(not n.startswith(PC) for n in files)
        require(has_pc == (STABLE in files) and has_android == (VERSION in files),
                "partial platform")
        live = self.state / "current/zhuangji"
        signed_parts = {PC + "parts/" + h + ".bin"
                        for _, h in signed_manifest(live)[1].values()}
        package = f"apk/wangcai-{current['versions']['apk']:05d}.apk"
        for name, item in current["files"].items():
            if (name.startswith(PC) and not has_pc) or (not name.startswith(PC) and not has_android):
                files[name] = item
            elif name in signed_parts or name == package:
                files.setdefault(name, item)
        check_files(files)
        missing = {}
        for name, (size, h) in files.items():
            if current["files"].get(name) != [size, h]:
                require(missing.setdefault(h, size) == size, "conflicting sizes")
        session = sha256(request).hexdigest()
        meta = self.pending / "plan.json"
        if not meta.exists() or decode(meta.read_bytes())["session"] != session:
            if self.pending.exists():
                shutil.rmtree(self.pending)
            require(shutil.disk_usage(self.state).free > sum(missing.values()) + 256 * MIB,
                    "insufficient storage", 507)
            self.pending.mkdir(mode=0o700)
            tmp = self.pending / "new.json"
            tmp.write_bytes(encoded({"base": plan["base"], "session": session,
                                     "files": files, "missing": missing}))
            tmp.replace(meta)
        offsets = {}
        for h, size in missing.items():
            p = self.pending / h
            length = p.stat().st_size if p.exists() else 0
            if length == size and digest(p) != h:
                p.unlink()
                length = 0
            if length < size:
                offsets[h] = length
        return {"session": session, "offsets": offsets}

    def load(self, session):
        meta = self.pending / "plan.json"
        require(meta.exists(), "start a new upload", 409)
        plan = decode(meta.read_bytes())
        require(session == plan["session"] and self.status()["revision"] == plan["base"],
                "stale upload", 409)
        return plan

    def part(self, session, h, offset, data):
        plan = self.load(session)
        require(h in plan["missing"] and HEX.fullmatch(h), "unknown part")
        p = self.pending / h
        length = p.stat().st_size if p.exists() else 0
        size = plan["missing"][h]
        require(length == offset and 0 < len(data) <= CHUNK and length + len(data) <= size,
                "wrong offset or chunk length", 409)
        with p.open("ab") as stream:
            stream.write(data)
        if offset + len(data) == size and digest(p) != h:
            p.unlink()
            raise Rejected("damaged upload")
        return {"offset": offset + len(data)}

    def finish(self, session, publish):
        plan = self.load(session)
        current = self.current()
        old = self.state / "current/zhuangji"
        files = plan["files"]
        for h, size in plan["missing"].items():
            p = self.pending / h
            require(p.is_file() and p.stat().st_size == size, "incomplete upload")
        # Keep the active release and one predecessor. Clear only our obsolete slots.
        keep = {os.readlink(self.state / name) for name in ("previous", "current")
                if (self.state / name).is_symlink()}
        for p in self.state.iterdir():
            if re.fullmatch(r"release-[a-f0-9]{32}", p.name) and p.name not in keep:
                shutil.rmtree(p)
        with tempfile.TemporaryDirectory(dir=self.state) as tmp:
            release = Path(tmp) / ("release-" + secrets.token_hex(16))
            for name, item in files.items():
                source = old / name if current["files"].get(name) == item else self.pending / item[1]
                target = release / "zhuangji" / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.hardlink_to(source)
            result = index_release(release, files, old, current["files"])
            result["published"] = publish and result["revision"] != current["revision"]
            if result["published"]:
                release.rename(self.state / release.name)
                swap(self.state, "previous", os.readlink(self.state / "current"))
                swap(self.state, "current", release.name)
            return result


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Never log headers or request data.

    def dispatch(self):
        require(self.path == ENDPOINT, "not found", 404)
        auth = self.headers.get_all("Authorization", [])
        require(len(auth) == 1 and hmac.compare_digest(auth[0].encode(), self.server.auth),
                "unauthorized", 401)
        require("Transfer-Encoding" not in self.headers, "unexpected encoding", 400)
        pub = self.server.publisher
        if self.command == "GET":
            return pub.status()
        length = int(self.headers["Content-Length"])
        require(0 <= length <= CHUNK, "invalid length", 413)
        data = self.rfile.read(length)
        require(len(data) == length, "truncated upload", 400)
        command = self.headers.get("X-WC-Step")
        if command == "plan":
            return pub.prepare(data)
        session = self.headers.get("X-WC-Session")
        if command == "part":
            return pub.part(session, self.headers.get("X-WC-Blob"),
                            int(self.headers.get("X-WC-Offset")), data)
        require(command in ("verify", "publish") and not data, "bad action", 400)
        return pub.finish(session, command == "publish")

    def do_GET(self):
        try:
            status, result = 200, self.dispatch()
        except Rejected as exc:
            status, result = exc.status, {"error": str(exc)}
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError, FileNotFoundError, BadZipFile):
            status, result = 422, {"error": "invalid or incomplete release"}
        except Exception:
            status, result = 500, {"error": "storage or service error"}
        body = encoded(result)
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    do_POST = do_GET


class Server(socketserver.UnixStreamServer):
    def get_request(self):
        conn, address = super().get_request()
        conn.settimeout(20)
        return conn, address


if __name__ == "__main__":
    if os.getenv("LISTEN_PID") != str(os.getpid()) or os.getenv("LISTEN_FDS") != "1":
        raise SystemExit("start with wangcai-publish.socket")
    os.umask(0o022)
    token = (Path(os.environ["CREDENTIALS_DIRECTORY"]) / "token").read_bytes().strip()
    require(re.fullmatch(rb"[A-Za-z0-9_-]{43}", token), "invalid credential")
    with Server("", Handler, bind_and_activate=False) as server:
        server.socket.close()
        server.socket = socket.socket(fileno=3)
        server.auth = b"Bearer " + token
        server.publisher = Publisher(STATE)
        server.serve_forever()
