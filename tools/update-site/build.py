"""Build an update-only ZIP locally. No server access or in-place publication."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from time import gmtime
from urllib.parse import urlsplit
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ORIGIN = "https://www.rkbtz.top/zhuangji/"
PC = "windows/updates/"
# Signed manifests of the offline clients that support in-app updates.
BASES = {
    "01455": "35e99be760122d2bd3ce96ae0f3c7ebcfe8ebaba",
    "01456": "b1873298c7ecfbd8c6148e7317fe5eafbc84bb37",
    "01457": "9db392cb17bde303877143fb53fac3f499ecb657",
    "01458": "3360ef1512166d8ae285e457ca76da276fbad5ff",
    "01459": "5aace15fd3c35d962012b7840c88a53ec5bd6214",
    "01460": "b1159b9e14054565fae8193cf9df0078ab880f93",
}


def verified_release(raw):
    # Use the same signature, channel and path checks as the Electron client.
    js = """const {manifest}=require('./updates.cjs');
            process.stdout.write(JSON.stringify(manifest(require('node:fs').readFileSync(0))))"""
    return json.loads(subprocess.check_output(["node", "-e", js], input=raw, cwd=HERE))


def read(name):
    path = ROOT / name
    if path.resolve() != path or not path.is_file():
        raise ValueError(f"Missing or linked file: {name}")
    return path.read_bytes()


def checked(name, size, digest):
    data = read(name)
    if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Size or SHA-256 mismatch: {name}")
    return data


def windows():
    name = PC + "stable.json"
    raw = read(name)
    release = verified_release(raw)
    required = {}
    for build, rev in BASES.items():
        if build >= release["version"]:
            continue
        old = verified_release(subprocess.check_output(
            ["git", "show", rev + ":" + name], cwd=ROOT))
        if old["version"] != build:
            raise ValueError("Unexpected Windows baseline")
        baked = {p: (n, h) for p, n, h in old["files"]}
        for path, size, digest in release["files"]:
            if baked.get(path) != (size, digest):
                required[digest] = size
    for digest, size in sorted(required.items()):
        part = PC + "parts/" + digest + ".bin"
        yield part, checked(part, size, digest)
    yield name, raw  # Keep the signed envelope byte for byte.


def android():
    version = json.loads(read("apk/version.json"))
    build = version["content"]
    apk = urlsplit(version["url"]).path.split("/")[-1]
    if not re.fullmatch(r"wangcai-\d+\.apk", apk) or not re.fullmatch(r"\d{5}", build):
        raise ValueError("Unexpected APK or content version")
    apk_path = "apk/" + apk
    package = read(apk_path)
    if len(package) != version["size"]:
        raise ValueError("APK size mismatch")
    version["url"] = ORIGIN + apk_path
    entry = read("wc/index.html")
    if (f'boot.js?v={build}" data-build="{build}"'.encode() not in entry
            or f"APP_BUILD='{build}'".encode() not in read("wc/assets/game.js")):
        raise ValueError("Android entry and game versions must match apk/version.json")
    raw = read("wc/assets/resources.json")
    seen = set()
    for item in json.loads(raw):
        path = item["path"]
        if not re.fullmatch(r"assets/(?:[\w-]+/)*[\w.-]+|music-player\.js", path, re.ASCII) or path in seen:
            raise ValueError(f"Unexpected resource path: {path}")
        seen.add(path)
        yield "wc/" + path, checked("wc/" + path, item["size"], item["sha256"])
    if "assets/game.js" not in seen:
        raise ValueError("Missing game script")
    yield apk_path, package
    yield "apk/music.zip", read("apk/music.zip")
    yield "wc/assets/boot.js", read("wc/assets/boot.js")
    yield "wc/assets/resources.json", raw
    yield "wc/index.html", entry  # Internal WebView entry only, no public download site.
    yield "apk/version.json", (json.dumps(version, ensure_ascii=False, indent=2) + "\n").encode()


def build_zip(output, platform):
    sources = {"windows": [windows], "android": [android], "all": [windows, android]}
    if output.suffix != ".zip" or output.exists():
        raise ValueError("Choose a new .zip file, existing files will not be overwritten")
    with TemporaryDirectory(dir=output.parent) as tmp:
        staged = Path(tmp) / "update.zip"
        with ZipFile(staged, "x") as out:
            for source in sources[platform]:
                for name, data in source():
                    info = ZipInfo("zhuangji/" + name, gmtime()[:6])
                    info.external_attr = 0o100644 << 16
                    method = ZIP_STORED if name.endswith((".apk", ".zip")) else ZIP_DEFLATED
                    out.writestr(info, data, compress_type=method)
        with ZipFile(staged) as check:
            if check.testzip() or len(set(check.namelist())) != len(check.namelist()):
                raise ValueError("Invalid ZIP or duplicate names")
        output.hardlink_to(staged)  # Atomic create, never replaces an existing file.


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", type=Path)
    cli.add_argument("--platform", choices=["windows", "android", "all"], default="all")
    args = cli.parse_args()
    build_zip(args.output, args.platform)
    print(args.output, args.output.stat().st_size, "bytes")
