"""Send a verified game release directly to the domestic site over HTTPS."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

import build

ENDPOINT = build.ORIGIN + "_publish"
CHUNK = 1024 * 1024
ORIGINAL_APK = "c8d115a42515c221463658546f112d0db5337d6ea79a2376aa1011fa174875f8"
CERT = "60b6a5b0d9116baa4ee2f1bb60cdf7ba5c267cb3200c8543b66f6a5a60e3fe8f"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def verify_apk(package):
    # Already checked during the initial migration. Check the original signing
    # identity with Android's own tools for every replacement APK.
    if sha256(package).hexdigest() == ORIGINAL_APK:
        return
    signer = shutil.which("apksigner")
    aapt = shutil.which("aapt2") or shutil.which("aapt")
    if not signer or not aapt:
        raise ValueError("验证新 APK 需要 Android SDK 的 apksigner 和 aapt2")
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "game.apk"
        path.write_bytes(package)
        certs = subprocess.check_output([signer, "verify", "--print-certs", path], text=True)
        hashes = re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]+)$",
                            certs.lower(), re.MULTILINE | re.IGNORECASE)
        if hashes != [CERT]:
            raise ValueError("APK 签名证书不符合原版")
        info = subprocess.check_output([aapt, "dump", "badging", path], text=True)
        code = json.loads(build.read("apk/version.json"))["code"]
        if f"package: name='com.wangcai.zhuangji' versionCode='{code}'" not in info:
            raise ValueError("APK 包名或版本号不符合清单")


def release(platform):
    sources = {"android": [build.android], "windows": [build.windows],
               "all": [build.windows, build.android]}
    files, blobs = {}, {}
    for source in sources[platform]:
        for name, data in source():
            if name in files:
                raise ValueError("清单文件重复")
            if name.endswith(".apk"):
                verify_apk(data)
            h = sha256(data).hexdigest()
            files[name] = [len(data), h]
            blobs[h] = data
    return files, blobs


class Client:
    def __init__(self, token):
        if not token or not token.isascii() or any(c.isspace() for c in token):
            raise ValueError("请先在环境的个人密钥设置里填写 WANGCAI_UPLOAD_TOKEN")
        self.token = token
        self.opener = build_opener(NoRedirect)

    def request(self, step=None, data=b"", **headers):
        req = Request(ENDPOINT, data=data if step else None,
                      headers={"Authorization": "Bearer " + self.token,
                               "Cache-Control": "no-store", "Content-Type": "application/octet-stream"})
        if step:
            req.add_header("X-WC-Step", step)
        for name, value in headers.items():
            req.add_header("X-WC-" + name, str(value))
        try:
            with self.opener.open(req, timeout=90) as resp:
                if resp.status != 200 or resp.headers.get_content_type() != "application/json":
                    raise ValueError("更新接口响应异常")
                return json.loads(resp.read(2 * CHUNK))
        except HTTPError as exc:
            # Never relay arbitrary server data or authorization headers.
            hints = {401: "上传密钥未通过验证", 403: "请检查域名放行和接口权限",
                     404: "未找到专用上传接口", 409: "上传已过期，请重新检查当前版本",
                     422: "游戏包验证失败，检查版本号、签名和文件完整性",
                     507: "服务器可用空间不足"}
            raise ValueError(f"HTTP {exc.code} " + hints.get(exc.code, "上传接口请求失败")) from None

    def check_public(self, files, changed):
        for name, (size, h) in files.items():
            if h not in changed and name not in ("windows/updates/stable.json", "apk/version.json"):
                continue
            # Public downloads never use the upload credential.
            req = Request(build.ORIGIN + name, headers={"Cache-Control": "no-cache"})
            with self.opener.open(req, timeout=120) as resp:
                if resp.status != 200 or sha256(resp.read(size + 1)).hexdigest() != h:
                    raise ValueError("发布后文件核对失败，请检查国内站")

    def send(self, files, blobs, publish=False):
        status = self.request()
        plan = json.dumps({"base": status["revision"], "files": files},
                          sort_keys=True, separators=(",", ":")).encode()
        reply = self.request("plan", plan)
        session = sha256(plan).hexdigest()
        if session != reply["session"]:
            raise ValueError("发布编号不一致")
        changed = reply["offsets"]
        print("需传输的文件数", len(changed), flush=True)
        for h, offset in changed.items():
            data = blobs[h]
            if type(offset) is not int or not 0 <= offset < len(data):
                raise ValueError("续传位置无效")
            while offset < len(data):
                chunk = data[offset:offset + CHUNK]
                result = self.request("part", chunk, session=session, blob=h, offset=offset)
                offset += len(chunk)
                if result["offset"] != offset:
                    raise ValueError("上传长度不一致")
        result = self.request("publish" if publish else "verify", session=session)
        if publish:
            if self.request()["revision"] != result["revision"]:
                raise ValueError("线上版本与发布结果不一致，请先检查状态")
            self.check_public(files, changed)
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--platform", choices=["android", "windows", "all"])
    parser.add_argument("--publish", action="store_true", help="验证通过后正式发布")
    args = parser.parse_args()
    if args.publish and not args.platform:
        parser.error("--publish 需要指定 --platform")
    client = Client(os.environ.pop("WANGCAI_UPLOAD_TOKEN", ""))
    if not args.platform:
        result = client.request()
        print("已连接国内站", result["versions"])
        return
    result = client.send(*release(args.platform), publish=args.publish)
    print("发布完成" if result["published"] else "验证通过，线上版本未改变", result["versions"])


if __name__ == "__main__":
    try:
        main()
    except (URLError, TimeoutError, ConnectionError):
        sys.exit("连接中断。重新查询状态后，可以继续上传。")
    except (ValueError, KeyError, TypeError, OSError, subprocess.CalledProcessError) as exc:
        sys.exit(str(exc) if isinstance(exc, ValueError) else "请检查发布文件和环境配置")
