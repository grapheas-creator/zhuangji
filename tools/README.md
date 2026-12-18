# 安卓在线内容发布

现有 APK 在 Android WebView 内打开 `wc/index.html`。仓库首页提供 APK 下载和浏览器旧档导出。更新在线内容不会替换 APK 内置的离线副本、开场动画或独立音乐包。

1. 修改脚本或美术资源。新增文件要在 `prepare-boot-media.mjs` 中登记，脚本按清单顺序依次执行。在游戏里使用 `WCAssets.url('assets/文件名')` 读取校验后的文件。
2. 同步递增 `apk/version.json` 的 `content`、`wc/assets/game.js` 的 `APP_BUILD` 和 `wc/index.html` 中启动脚本的查询参数与 `data-build`。仅更新内容时保留 APK 的版本号、下载地址和文件大小。
3. 在仓库根目录运行以下命令。测试使用 Python Playwright 和系统 Chromium 模拟客户端。

   ```sh
   node tools/prepare-boot-media.mjs
   python tests/test_game.py
   ```

4. 将生成的 `wc/assets/media/`、`media-index.js`、`resources.json` 与对应改动一起提交。确认 GitHub Pages 已成功部署相同提交，再联网重启客户端核对标题页版本。

下载页按解压后的字节统计大小。客户端逐文件验证 SHA-256，复用校验通过的缓存。缓存不可用时会使用内存，下次启动可能需要重新下载。存档独立保存在本机，排查下载问题时请勿清除应用数据。
