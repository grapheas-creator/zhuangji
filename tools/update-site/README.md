# 旺财装机店国内更新源

游戏从 `https://www.rkbtz.top/zhuangji/` 获取资源。没有下载首页、后台页面或目录列表。`wc/index.html` 是安卓客户端内部入口。发布工具只在手动调用时连接国内站，服务器不会定时访问 GitHub，提交到仓库也不会自动发布。

## 给负责游戏更新的会话

从 01461 起，版本更新只推送在线内容。保留已有完整安装包和历史文件，无需生成新的离线补丁。同步调整 `windows/updates/index.html` 的更新说明与 `windows/index.html` 的入口文案。更新后的客户端须能从现有正式版联网下载、校验、启用并在重启后继续旧存档。

先在原项目完成构建。Windows 需要原发行者签名的 `windows/updates/stable.json` 和分块。安卓网页内容更新时递增 `apk/version.json` 的 `content`，同步入口和游戏脚本版本，重新生成 `wc/assets/resources.json`。只有更换 APK 时才需要使用原签名、递增 `code` 和更新文件名、大小。保留构建密钥在原项目中。

在有完整历史的仓库根目录使用 Python 3.11+ 和 Node.js 18+。核对新 APK 还需要 Android SDK 的 `apksigner` 和 `aapt2`。发布时使用 Codex 环境中的个人网络密钥 `WANGCAI_UPLOAD_TOKEN`，仅允许发送至 `www.rkbtz.top`。不要在命令行参数、聊天、日志或 Git 中保存密钥。

```sh
# 只查询线上版本
python3 -B tools/update-site/publish.py

# 仅上传变动文件并在服务器校验，玩家仍使用旧版本
python3 -B tools/update-site/publish.py --platform all

# 确认用户要求上线后再执行
python3 -B tools/update-site/publish.py --platform all --publish
```

只发单个平台时，把 `all` 换成 `windows` 或 `android`。受限网络或个人密钥尚未配置时先完成打包和离线测试。不要向用户索取密码或私钥。传输中断后先查询状态，同一份内容重新执行即可从已收到的分块继续。一次准备一个版本。不同的上传会使前一份未发布的计划失效。正式发布后，若网络检查中断，应重新核对线上版本，不要假定切换失败。

服务核对来源版本、文件路径、大小和 SHA-256，验证 Windows Ed25519 签名、安卓资源清单、APK 下载地址及压缩包结构。安卓证书和包名由发布工具在发送新版 APK 前通过 Android SDK 核对，服务器不保存签名私钥。密钥持有人有权更新游戏的 WebView 脚本和安装包，只给受信任的发布者使用。服务器用同一文件系统中的符号链接切换完整版本，保留前一个快照。网页及资源跨版本加载时，客户端仍需校验和重试。

## 现有 01457 站点的一次性安装

`install.py` 仅适用于已部署 338 个游戏文件的 Ubuntu 24.04、Nginx、systemd 环境，要求 Python 3.11+、系统自带的 `cryptography`、有效 HTTPS 证书和至少 1 GiB 剩余空间。先核对安装程序的 SHA-256，再以管理员身份运行。程序会下载并校验固定哈希的 `receiver.py`。不会自动安装软件包或开放新的公网端口。域名、原有规则或文件指纹不一致时停止。

- 保留 `/var/www/html/zhuangji/` 原版副本。仅替换该站的原有 `/zhuangji/` 规则，并添加精确的 `/zhuangji/_publish` 路径。配置备份位置见终端 `BACKUP` 行。Nginx 配置或上线检查失败时恢复原配置。若已创建的独立服务文件仍在，修复问题后可重试激活。
- 新增无登录权限的 `wangcai-publish` 系统用户和同名的 systemd socket、service。Nginx 通过 `/run/wangcai-publish.sock` 通信。接收程序无外部网络访问权限，游戏快照和待发布文件放在 `/var/lib/wangcai-publish/`。程序和仅管理员可读的凭据保存在 `/opt/wangcai-publish/`。
- 看到 `UPLOAD OK 01457` 后，在私密终端中读取 `/opt/wangcai-publish/token`，仅粘贴到个人密钥设置。不要截取含密钥的画面。保存配置，应用至当前会话并发布环境，供后续会话使用。先运行上述只读查询。若要暂停上传，管理员可运行 `sudo systemctl stop wangcai-publish.socket wangcai-publish.service`，静态下载仍由 Nginx 提供。泄露时应停用上传，替换为新随机密钥后重新启动套接字，并更新个人密钥。
- 一次性安装与以后发布分开。不要重复安装来更新游戏。请勿整站同步或覆盖其他站点配置。

## 本地打包

在有完整 Git 历史的仓库根目录运行，使用 Python 3.10+ 和 Node.js 18+。给每次输出选择一个新的文件名。

```sh
python3 tools/update-site/build.py --platform windows ../windows-site.zip
python3 tools/update-site/build.py --platform android ../android-site.zip
python3 -B tests/test_update_site.py -v
# 发布服务测试另需 Python 3.11+ 和 cryptography
python3 -B tests/test_publisher.py -v
```

两个包均以 `zhuangji/` 开头。只发一次合并包时可用 `--platform all`。请先在本地或独立临时目录解压检查，确认网站根路径后，仅移入新建的游戏专用子目录。压缩包和源码不用放在网站上。打包程序不联网，也不会上传或覆盖现有压缩包。

- Windows 只生成 `windows/updates/stable.json` 和 `windows/updates/parts/<SHA-256>.bin`。直接使用原发行者签名的清单。以各支持在线更新的离线客户端为基准，打包所需文件的并集。发布新离线客户端后，在 `build.py` 的 `BASES` 登记该客户端内置文件对应的签名清单提交。生成新版本仍需用原项目签名，不要手改清单。
- 安卓包含客户端专用的 `wc/index.html`、启动脚本、清单列出的资源、`apk/music.zip`、`apk/version.json` 和该版本清单指向的 APK。只在输出包里改 APK 下载地址。现有 APK 01238 的启动地址仍为 GitHub，单独上传文件不能让它自动换源。

离线包用于备份和首次手动迁移。安装专用服务后，后续发布均通过上述工具完成。Windows 的分块按内容命名，保留仍在使用的旧分块。安卓相同路径文件有版本差异，建议在游戏专属目录内分版本准备，校验后整组切换。保留上一个已验证版本以便回滚。不要让登录页、重定向或网页兜底接管文件请求。更新清单应能直接通过 HTTPS GET 获取，避免长期缓存清单。

## 客户端接入

Windows 01455 至 01457 的 Electron 主进程使用同一版 `updates.cjs`。本目录的文件在原版来源列表首位加入国内站，保留原有备用地址、签名公钥、校验和离线恢复逻辑。新客户端构建时将该模块放在 `main.cjs` 旁。已有客户端需要一次离线升级，普通内容清单无法更新 Electron 主进程。若原项目的模块已发生变化，只合并来源列表的改动，保留新逻辑。

安卓需要在原项目中更新 WebView 入口、版本和音乐包访问逻辑。推荐维持 WebView 的旧逻辑来源，原生层只对游戏的受信任 HTTPS 主机和指定路径做请求映射，保留查询参数，继续拦截本地音乐文件。注意先处理客户端本地文件路径，不要把别的域、用户凭据、Cookie 或存档发送到镜像。直接切换网页域名会隔离 localStorage 和缓存，请先验证存档迁移。更新 APK 沿用原包名和签名，递增版本号。不要把签名私钥放进服务器目录或上传至聊天。

仓库中 01238 的包名为 `com.wangcai.zhuangji`。用 `apksigner verify --print-certs` 检查新 APK 的签名证书。原版证书的 SHA-256 为 `60B6A5B0D9116BAA4EE2F1BB60CDF7BA5C267CB3200C8543B66F6A5A60E3FE8F`。证书指纹仅供核对，签名仍须在持有原密钥的构建环境完成。

### Windows 01460 及以上版本的备用线路

国内站仍是首选。其清单通过签名校验但版本不高于已安装版本时，客户端会短暂查询备用站。找到已签名的新版本后，优先从提供该清单的站点取分块，每个分块继续核对长度和 SHA-256。备用站不可用时保留已验证的结果，不回退游戏版本。旧版 Electron 主进程未包含此逻辑。如果旧版只访问到滞后的线路，可先安装 01460 完整版，再从标题页检查更新。

有些站点会给已经压缩过的音乐分块再次加上 gzip。Fetch 返回的内容已经解压，响应头里的 Content-Length 可能仍是传输时的字节数。新版更新器只在无压缩传输时用这个值预检。所有分块仍逐块限制解压后的大小，再按签名清单核对精确字节数和 SHA-256。此改动随下次 Windows 客户端构建生效。现有客户端遇到这种情况时仍能通过备用线路下载。

## 上线核对

1. 确认游戏目录以外的原站保持不变。用 HTTPS 获取 `/zhuangji/windows/updates/stable.json`，对比校验值，再逐个核对分块。Windows 客户端会拒绝重定向。
2. 关闭原有外部更新源的访问，在有旧存档的测试设备上检查更新、下载、启用并重启。确认签名失败或资源损坏时不切换版本。
3. 安卓用原签名的测试安装包验证首次启动、升级后读档、唱片、重试和缓存命中。普通浏览器打开游戏入口会跳转，不能用它代替 WebView 验收。
