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

## 四档难度回归

调派单和现金流时保留实拍的全新价和二手价。先调整工单门槛、预算、人工费、账期和风险。经营日从重开张算起，已经扣过月账的旧档沿用上次扣款日。

```sh
python tools/check-economy.py --days 120 --seeds 16 --report /tmp/wangcai-economy.json
python tools/check-economy.py --days 365 --seeds 6
```

脚本在独立的模拟客户端里按固定种子生成工单，逐件验证商店价格、装配顺序、尺寸、功耗、验收和预算，再用游戏里的交机和打烊逻辑结算。测试不写玩家存档。模拟从重开第二天开始，默认现金 8,500 元，不计开局库存、剧情奖励、雇员和粉丝加单。

- `casual` 每周休一天，每个营业日按顺序挑一单。
- `steady` 每周休一天，每个营业日按预估回报挑两单。
- `skilled` 每天最多做三单，选件损耗较低。
- `recovery` 从零现金开始，每天最多做两单。
- `comeback` 从零现金开始，首个账期不接单，之后每天最多做三单。

报价是符合条件的一套实际配置。模拟另计选件偏差与二手故障损耗，模拟结余只用于版本之间的比较。检查按月还款、逾期余额、手头没钱时能否开工，也要在客户端里实际试装和读档。

## 街坊回访与存档

- `wc/assets/screening.js` 集中保存十段剧情、出现日期、立绘和配乐。日期是重开后的最早出现日，未读来信会保留。最后一封还需要看完还款对话。
- `wc/assets/return-jobs.js` 根据上次交机配置挑选升级项目，验收时检查原件的归属。缺少可用整机记录时，剧情可以改为另配新机。日常老客只带原机回来。
- `wc/assets/journal.js` 负责成长簿、邀约和回放。交机记录和待播剧情同时落盘，读档接着播，回放不重复结算。旧档首次按现有的最多 60 份工单补记。成长簿保留累计数、最近 12 枚章、8 位普通老客的旧机和最近 5 次回访。
- `tests/return-sim.js` 在独立页面中验证装配、升级、取机与旧工单恢复。运行 `python tests/test_game.py GameTests.test_return_assembly_matrix` 可单独执行。

## 更新配音

仓库已包含客户端需要的配音。只在替换录音时，才需要用带有 `index.json`、`配音对照.csv` 和 Ogg / FLAC 文件的混合压缩包重新导入。

```sh
python tools/import-voices.py /path/to/wangcai-voice-01445-mixed.zip
node tools/prepare-boot-media.mjs
python tests/test_game.py
```

导入脚本核对台本编号、角色、来源和文件 SHA-256，保留原音频字节和每句的播放增益。提交 `wc/assets/voice/` 中的分组文件、`catalog.js` 和更新后的 `wc/assets/resources.json`，按上面的步骤发布。

剧情和微信的旁白只显示字幕。导入时会跳过角色为「旁白」的文件。留声机纸条用独立角色「父亲的便笺」，保留爸爸的录音和整屏插画。背面字幕为「碟自己买——爸」，录音正文只填“碟自己买”。旧版混合包里这两句是旺财的录音，导入脚本会拒绝使用。

01445 的奶茶对白 `cafe_02` 使用 `cafe_02_v2.wav`，5.47 秒无损 FLAC。放杯子的旁白不朗读，接下来不是阿妈的三句台词使用 `showCase`，每句独占一页。短片引导里陈默和旺财的五句对白用 `playVideoStory`，对应 `plot:videoIntro`，收在 `chenmo` 组。第 01 和 05 页是无声旁白。01444 的 `video_04` 使用第二版录音 `video_04_v2.wav`，保留完整的 1.63 秒。

街坊来信的新增台词可运行 `node tools/street-lines.mjs > /tmp/street-lines.json` 导出。十段剧情共有 107 条角色对白，包含两条路线中需要配音的全部内容，共用台词只录一次。`spoken` 用于朗读，`text` 用于匹配字幕，`source` 是配音表的台本来源。旁白、选择按钮和普通客人的动态回访不在本批次中。

请在完整配音包里追加或替换录音，导入会重建整份索引。

游戏按场景、说话人和折行前的完整字幕匹配录音。改台词时请同步核对配音表里的字幕列，标点也要一致。剧情缺少匹配时会继续显示文字，自动阅读仍可翻页。
