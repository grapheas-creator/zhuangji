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

## 某菇的短片

《只招待两位》最后两句由《再来两遍》接替。保留原台词和逐句配音，供减少动态效果或视频解码失败时使用。读过本章的存档可从「记录 → 人物 → 某菇」点播。首次播放时仅记录进度，播完或跳过才由原剧情结算。

画面为无声的 720×1280 H.264，每秒 60 帧，共 768 帧。音乐、配音、环境音分别在 `assets/audio/duet-*.ogg`，均从第 0 秒开始。替换时同步检查时长、`filmAt` 及中断回退时间。木吉他采样来自 [University of Iowa，经 Nicholaus P. Brosowsky 整理](https://github.com/nbrosowsky/tonejs-instruments)，经过剪辑和变调，采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。

## 工单和结算

从 01451 起，`wc/assets/order-brief.js` 按用途匹配客户和软件。多种软件一起用时，各项配置取最高要求。改软件档位时要同时核对报价、装机检查和交机，尤其是视频硬解、存储空间和单卡显存。只在指定双卡渲染的任务里合计两张显卡的性能。

01453 起，陈默的两处剧情和重开后的 `CG1` 都用《英雄联盟》的流畅游玩档，单独要求加一张独显。用 `chenmoStarterPC()` 核对原机能否只加显卡交付。商店按新旧渠道分别检查报价，筛选和交机共用 `graphicsScore`。软件库从 `WCOrders.programs` 查当前单的项目，不要直接按加号拆分名称。旧网吧样机保留原约定，新样机按《绝地求生》和《CS2》的流畅游玩档逐项取高。

新剧情单和人物来信生成时带有 `atCost` 标记。检查页、确认页和交机小票共用 `WCEconomy.settlement`。配件按实际成本收款，上限是约定预算。店里承担超支，预付款只抵扣一次，返工会折减手工费。熟人单保留剧情进展与介绍奖励，取消额外现金。普通询价和日常老客回访仍有差价。已接的旧单没有 `atCost` 标记时沿用原合同。

`wc/assets/product-lines.js` 按厂商和系列标注定位。CPU 和显卡使用各代型号，显卡目录没有区分板厂。无系列信息的存储只核对接口、容量等规格。时价、二手折扣、跑分以及目录中其他商品的上下架都不改变定位。新增型号时检查同厂不同系列和同规格不同厂商的标签。

`linePlan` 是客户明确提出的选件要求。性价比单的主板、电源和散热选入门或主流系列。旗舰单这三类选旗舰，机箱、内存和显卡从主流起，另验全新、性能和存储。旧版没有 `linePlan` 的旗舰单继续认可已购件的旧标签。普通单、维修和剧情没有额外的系列要求。游戏的报价、商店筛选和交机共用 `WCSeries.issue`。

运行 `python3 tests/test_game.py -v GameTests.test_order_software_and_install_matrix GameTests.test_product_series_and_job_filters GameTests.test_series_contracts_are_independent_of_performance_and_condition`，验证试装、手机版筛选和交机拦截。

## 装机与商品目录

`tests/assembly-matrix.js` 由 Python 回归套件通过真实的安装与验收函数调用。按两种装机顺序逐一检查主板和处理器组合，包含 X99 的 DDR3 例外、核显与主板管理口、散热扣具和机箱限制。更新目录后在仓库根目录运行以下检查。

```sh
python tests/test_game.py GameTests.test_complete_systems_both_install_orders_all_sockets GameTests.test_workstation_and_low_profile_cooling_in_shop GameTests.test_stock_id_migration_preserves_pairs_and_owners
```

带明确报价的商品优先沿用原始数据。新增散热器采用游戏估价，并在商品规格标注。扣具描述对应游戏内随附的安装套件，散热数值用于游戏平衡。缺图、错图和已知复用图在 `assets/catalog-art.js` 里按完整型号处理，在客户端标记示意图。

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

## 人物来信和手办

01448 在「记录 → 人物」加入五个人的十五段故事。`people.js` 定义来信、分支、插画和重温用的镜头，`people-book.js` 负责列表和相册。每条线按开张天数和上一封完成日解锁，两段至少隔三天。某菇等玩家见过她才出现。委托走原有的 `return-jobs.js` 和交机检查。`ownerKey` 跟随机器，升级时保留原机。无工单的章节也会暂存待播内容。

墨桀的 VRChat 自用机沿用街坊的 `quiet` 标识，第 28 天起可单独从人物页接单。两处共用接单、回放和奖励状态。老档已接的委托沿用原条件。`WCEconomy.vr` 是她在多人房使用头显的个人需求。`vrCpu`、`vrGpu`、`vram` 同时供报价与验收使用。

`figure.js` 只给已买下的款式加载互动模型。未买时显示静态样品，确认购买后显示收藏卡，集齐四款后把《四季同框》放入相册。`gestures.js` 在 WebGL 2 设备上播放骨骼动画和表情，支持定格、旋转和动作切换。进入后台暂停播放，关闭手办柜释放网格和骨骼纹理。遇见某菇后，从「生活」打开手办铺。拆盒记在 `journal.completed.mini`，插画和重温免费。第一批商品是飞行夹克和灯会裙装，`quiet` 开放 VR 同游，`lamp` 开放爪印灯。每款在当前存档中买一次便可摆到电脑桌面。旧 WebView 无法解压或建立 WebGL 上下文时提供同款渲染图。修改模型请看 [手办构建说明](figure/README.md)。

## 更新配音

仓库已包含客户端需要的配音。只在替换录音时，才需要用带有 `index.json`、`配音对照.csv` 和 Ogg / FLAC 文件的混合压缩包重新导入。

```sh
python tools/import-voices.py /path/to/wangcai-voice-01449-mixed.zip
node tools/prepare-boot-media.mjs
python tests/test_game.py
```

导入脚本核对台本编号、角色、来源和文件 SHA-256，保留原音频字节和每句的播放增益。提交 `wc/assets/voice/` 中的分组文件、`catalog.js` 和更新后的 `wc/assets/resources.json`，按上面的步骤发布。

剧情和微信的旁白只显示字幕。导入时会跳过角色为「旁白」的文件。留声机纸条用独立角色「父亲的便笺」，保留爸爸的录音和整屏插画。背面字幕为「碟自己买——爸」，录音正文只填“碟自己买”。旧版混合包里这两句是旺财的录音，导入脚本会拒绝使用。

01445 的奶茶对白 `cafe_02` 使用 `cafe_02_v2.wav`，5.47 秒无损 FLAC。放杯子的旁白不朗读，接下来不是阿妈的三句台词使用 `showCase`，每句独占一页。短片引导里陈默和旺财的五句对白用 `playVideoStory`，对应 `plot:videoIntro`，收在 `chenmo` 组。第 01 和 05 页是无声旁白。01444 的 `video_04` 使用第二版录音 `video_04_v2.wav`，保留完整的 1.63 秒。

街坊来信的新增台词可运行 `node tools/street-lines.mjs > /tmp/street-lines.json` 导出。十段剧情共有 107 条角色对白，包含两条路线中需要配音的全部内容，共用台词只录一次。`spoken` 用于朗读，`text` 用于匹配字幕，`source` 是配音表的台本来源。旁白、选择按钮和普通客人的动态回访不在本批次中。

01448 的配音清单用 `node tools/people-lines.mjs > /tmp/people-lines.json` 导出。新增十五段故事共 165 条配音，另外 8 条用于更新墨桀和某菇的原剧情。先前的街坊台本中如有 `quiet` 同页对白，请按新版替换。旧录音仍按完整字幕匹配，未录音的新台词只显示字幕。

01449 接入手办剧情。另用 `node tools/people-lines.mjs --shop > /tmp/people-mini.json` 导出 12 句。第 04 页是无声旁白。原来的 173 句与编号保持不变，人物篇按故事线拆包，补录只需更新对应的资源和索引。

请在完整配音包里追加或替换录音，导入会重建整份索引。当前 275 句，包括原有的 90 句、人物篇的 173 句和手办铺的 12 句，其中 16 句为 FLAC。

游戏按场景、说话人和折行前的完整字幕匹配录音。改台词时请同步核对配音表里的字幕列，标点也要一致。剧情缺少匹配时会继续显示文字，自动阅读仍可翻页。
