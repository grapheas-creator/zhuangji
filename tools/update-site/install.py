"""One-time Ubuntu 24.04 install for the existing 01457 domestic mirror."""
import grp
from hashlib import sha256
from http.client import HTTPConnection
import importlib.util
import json
import os
from pathlib import Path
import pwd
import secrets
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

APP = "wangcai-publish"
CODE = Path("/opt") / APP
STATE = Path("/var/lib") / APP
UNITS = Path("/etc/systemd/system")
NGINX = Path("/etc/nginx")
GAME = Path("/var/www/html/zhuangji")
HOST = "www.rkbtz.top"
BASE = "https://grapheas-creator.github.io/zhuangji/tools/update-site/"
SOURCE_SHA = "f5aa384e9463d627513d46d78f655ddf9c6f9c2d2a1070f0f5e7de0b3913f640"
BASELINE = "ca8c64736136838ef8f97bc08ecbb11e1ededf47b449e971d63ff0dd7803c01d"
OLD = b"""    location ^~ /zhuangji/ {
        root /var/www/html;
        autoindex off;
        expires -1;
        try_files $uri =404;
    }
"""
NEW = b"""    location = /zhuangji/_publish {
        if ($host != www.rkbtz.top) { return 404; }
        if ($https != on) { return 404; }
        if ($request_uri != /zhuangji/_publish) { return 404; }
        if ($request_method !~ ^(GET|POST)$) { return 405; }
        if ($http_authorization = "") { return 401; }
        access_log off;
        client_max_body_size 1m;
        client_body_timeout 20s;
        proxy_cache off;
        proxy_pass_request_headers off;
        proxy_set_header Host www.rkbtz.top;
        proxy_set_header Authorization $http_authorization;
        proxy_set_header X-WC-Step $http_x_wc_step;
        proxy_set_header X-WC-Session $http_x_wc_session;
        proxy_set_header X-WC-Blob $http_x_wc_blob;
        proxy_set_header X-WC-Offset $http_x_wc_offset;
        proxy_pass http://unix:/run/wangcai-publish.sock;
    }
    location ^~ /zhuangji/ {
        root /var/lib/wangcai-publish/current;
        autoindex off;
        open_file_cache off;
        disable_symlinks if_not_owner;
        expires -1;
        try_files $uri =404;
    }
"""
SOCKET = """[Unit]
Description=Wangcai game updates via local Nginx

[Socket]
ListenStream=/run/wangcai-publish.sock
SocketUser=root
SocketGroup=www-data
SocketMode=0660
RemoveOnStop=yes

[Install]
WantedBy=sockets.target
"""
SERVICE = """[Unit]
Description=Publish Wangcai releases

[Service]
ExecStart=/usr/bin/python3 -I -B /opt/wangcai-publish/receiver.py
User=wangcai-publish
Group=wangcai-publish
LoadCredential=token:/opt/wangcai-publish/token
UMask=0022
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
PrivateNetwork=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
ProtectKernelLogs=yes
ProtectClock=yes
ProtectHostname=yes
RestrictAddressFamilies=AF_UNIX
RestrictNamespaces=yes
RestrictSUIDSGID=yes
LockPersonality=yes
CapabilityBoundingSet=
ReadWritePaths=/var/lib/wangcai-publish
InaccessiblePaths=-/var/www -/etc/nginx -/opt/wangcai-publish/token
MemoryMax=192M
CPUQuota=60%
TasksMax=8
"""


def check(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def run(*cmd):
    subprocess.run(cmd, check=True)


def site_config():
    matches = [p.resolve() for p in (NGINX / "sites-enabled").glob("*")
               if p.is_file() and HOST.encode() in p.read_bytes()]
    check(len(matches) == 1 and matches[0].is_relative_to(NGINX), "SITE")
    path = matches[0]
    original = path.read_bytes()
    check(original.count(OLD) == 1 and original.count(b"/zhuangji") == 1
          and HOST.encode() in original.split(OLD)[0] and b"listen 443" in original,
          "NGINX RULE")
    return path, original


def fetch_source():
    for attempt in range(3):
        try:
            with urlopen(BASE + "receiver.py?v=" + SOURCE_SHA[:12], timeout=25) as resp:
                source = resp.read(100000)
            check(sha256(source).hexdigest() == SOURCE_SHA, "SOURCE HASH")
            return source
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1)


def load_source(path):
    spec = importlib.util.spec_from_file_location("receiver", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def scan(receiver):
    check(GAME.is_dir() and GAME.resolve() == GAME, "GAME ROOT")
    files = {}
    for p in GAME.rglob("*"):
        check(not p.is_symlink() and (p.is_dir() or p.is_file()), "GAME LINK")
        if p.is_file():
            files[p.relative_to(GAME).as_posix()] = [p.stat().st_size, receiver.digest(p)]
    check(sha256(receiver.encoded(files)).hexdigest() == BASELINE, "GAME VERSION")
    return files


def initialize(receiver, files, uid, gid):
    STATE.mkdir()
    slot = "release-" + secrets.token_hex(16)
    snapshot = STATE / slot
    for name in files:
        dest = snapshot / "zhuangji" / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(GAME / name, dest)
    info = receiver.index_release(snapshot, files)
    check(info["revision"] == BASELINE, "COPY")
    receiver.swap(STATE, "current", slot)
    # The service has not been enabled. Only the new copy changes ownership.
    for p in STATE.rglob("*"):
        os.chown(p, uid, gid, follow_symlinks=False)
    os.chown(STATE, uid, gid)


def local_get(url, token=None):
    """HTTPS loopback with the site's real SNI and certificate. No redirects."""
    client = HTTPConnection(HOST, 443, timeout=5)
    raw = socket.create_connection(("127.0.0.1", 443), timeout=5)
    try:
        client.sock = ssl.create_default_context().wrap_socket(raw, server_hostname=HOST)
        headers = {"Authorization": "Bearer " + token} if token else {}
        client.request("GET", url, headers=headers)
        response = client.getresponse()
        return response.status, response.read(1048577)
    finally:
        client.close()
        raw.close()


def smoke(token, files):
    path = "/zhuangji/_publish"
    for i in range(20):
        if local_get(path)[0] == 401:
            break
        time.sleep(0.25)
    else:
        raise RuntimeError("API ROUTE")
    check(local_get("/")[0] == 200, "HOME")
    check(local_get("/zhuangji/")[0] in (403, 404), "LISTING")
    for name in ("windows/updates/stable.json", "apk/version.json", "wc/assets/resources.json"):
        status, data = local_get("/zhuangji/" + name)
        check(status == 200 and sha256(data).hexdigest() == files[name][1], "PUBLIC FILE")
    status, data = local_get(path, token)
    check(status == 200 and json.loads(data)["revision"] == BASELINE, "API AUTH")


def switch(path, original, token, files):
    backup = Path(tempfile.mkdtemp(prefix="wangcai-", dir=NGINX))
    print("BACKUP", backup, flush=True)
    old = backup / "original"
    new = backup / "new"
    shutil.copy2(path, old)
    shutil.copy2(path, new)
    changed = original.replace(OLD, NEW)
    new.write_bytes(changed)
    for copy in (old, new):
        os.chown(copy, path.stat().st_uid, path.stat().st_gid)
    check(old.read_bytes() == path.read_bytes() == original, "NGINX CHANGED")
    os.replace(new, path)
    try:
        run("nginx", "-t")
        run("systemctl", "reload", "nginx")
        smoke(token, files)
    except BaseException:
        check(path.read_bytes() == changed, "CONCURRENT NGINX CHANGE")
        os.replace(old, path)
        run("nginx", "-t")
        run("systemctl", "reload", "nginx")
        print("ORIGINAL ROUTE RESTORED", flush=True)
        raise


def provision(units):
    marker = CODE / "prepared"
    if marker.is_file() and CODE.resolve() == CODE and CODE.stat().st_uid == 0:
        # Retry an interrupted activation without creating another account or key.
        check(not (CODE.stat().st_mode & 0o022) and marker.read_text() == BASELINE,
              "INSTALL MARKER")
        script = CODE / "receiver.py"
        secret = CODE / "token"
        for p in (marker, script, secret, *units):
            check(p.resolve() == p and p.stat().st_uid == 0 and not (p.stat().st_mode & 0o022),
                  "INSTALL OWNER")
        check(not secret.stat().st_mode & 0o077 and sha256(script.read_bytes()).hexdigest() == SOURCE_SHA
              and all(p.read_text() == data for p, data in units.items()), "INSTALL CHANGED")
        return secret.read_text().strip(), scan(load_source(script))
    for p in (CODE, STATE, Path("/run") / (APP + ".sock"), *units):
        check(not os.path.lexists(p) and p.parent.resolve() == p.parent, "ALREADY EXISTS")
    for lookup in (pwd.getpwnam, grp.getgrnam):
        try:
            lookup(APP)
        except KeyError:
            continue
        raise RuntimeError("ACCOUNT EXISTS")
    grp.getgrnam("www-data")
    source = fetch_source()
    with tempfile.TemporaryDirectory() as tmp:
        script = Path(tmp) / "receiver.py"
        script.write_bytes(source)
        receiver = load_source(script)
        files = scan(receiver)
        receiver.validate(GAME, files)
    print("CHECKED", len(files), "GAME FILES", flush=True)
    run("useradd", "--system", "--user-group", "--no-create-home", "--home-dir",
        "/nonexistent", "--shell", "/usr/sbin/nologin", APP)
    user = pwd.getpwnam(APP)
    CODE.mkdir()
    (CODE / "receiver.py").write_bytes(source)
    token = secrets.token_urlsafe(32)
    with os.fdopen(os.open(CODE / "token", os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as f:
        f.write(token + "\n")
    initialize(receiver, files, user.pw_uid, user.pw_gid)
    for p, data in units.items():
        with p.open("x") as f:
            f.write(data)
    marker.write_text(BASELINE)
    return token, files


def main():
    check(os.geteuid() == 0 and sys.version_info >= (3, 11), "ROOT OR PYTHON")
    os.umask(0o022)
    os.environ["PATH"] = "/usr/sbin:/usr/bin:/sbin:/bin"
    path, original = site_config()
    run("nginx", "-t")
    check(local_get("/")[0] == 200, "HOME BEFORE")
    check(shutil.disk_usage(STATE.parent).free > 1024 ** 3, "DISK SPACE")
    units = {UNITS / (APP + ".socket"): SOCKET, UNITS / (APP + ".service"): SERVICE}
    token, files = provision(units)
    run("systemctl", "daemon-reload")
    run("systemctl", "enable", "--now", APP + ".socket")
    try:
        switch(path, original, token, files)
    except BaseException:
        run("systemctl", "disable", "--now", APP + ".socket")
        run("systemctl", "stop", APP + ".service")
        raise
    print("UPLOAD OK 01457 | HOME 200 | AUTH OK | 338 FILES")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as err:
        sys.exit("STOP " + str(err))
    except Exception as err:
        sys.exit("STOP " + type(err).__name__)
