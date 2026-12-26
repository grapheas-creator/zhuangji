# 旺财装机店配乐与音效

这些脚本只在制作资源时运行。客户端从校验过的本地资源播放八条立体声循环、34 首节奏物语专用乐曲、剧情录音和音效。唱片商出售的录音仍从原 APK 配套的音乐包读取，制作配乐时无需该音乐包。

## 导出

在仓库根目录执行下列命令。需要 Python 3.10 或更新版本、带 Ogg Opus 支持的 libsndfile 和带 libopus 的 FFmpeg。01438 使用 Python 3.12、NumPy 2.3.5、SciPy 1.17.0、SoundFile 0.14.0 及 FFmpeg 7.1.5。

```sh
python -m pip install numpy scipy soundfile
python tools/audio/fetch.py
python tools/audio/check_samples.py
python tools/audio/render.py
python tools/audio/beat_parts.py
python tools/audio/street_render.py -j 3
python tools/audio/charts.py
node tools/prepare-boot-media.mjs
python tools/audio/check.py
python tests/test_game.py -v
```

- `sources.json` 固定源仓库、提交和文件的 Git 对象哈希。`fetch.py` 下载并校验到 `~/.cache/wc-samples`，可以用环境变量 `WC_SAMPLES` 换目录。原始采样无需提交。
- `arrangement.py` 写八首循环的和弦、段落及旋律。它们为 4/4 拍，每分钟 100 拍。音符如 `2:A4:3` 表示从小节内第 2 个十六分音符位置起，演奏 A4，时值为 3 个十六分音符。位置从 0 开始。
- `render.py` 负责编曲，`engine.py` 处理采样、混音和响度。混响、滤波和延迟按整首长度循环。`shop` 是《店门口的风》，`cafe` 是《猫压着我手机了》。`title`、`story`、`night` 和 `report` 分别用于标题、日常剧情、失窃和报案。`ticket` 是《零号票》，在街口放映会使用。读完这一场后，同一存档的留声机可以切换到它。单独渲染时用 `python tools/audio/render.py ticket`。
- `foley.py` 裁剪叠加拟音，并以秒为单位生成 `cues.js` 的偏移量。改营业曲时要一起更新试听片段，如 `python tools/audio/render.py shop cues`。仅改其他曲目时可按名称单独导出。
- `chunks.mjs` 由资源构建脚本调用，读取完整的 Ogg 文件并生成 `parts.js` 中的页偏移、采样位置和校验和。客户端提前解码下一段，用音频时钟衔接。旧 WebView 如果无法单独解码这些片段，会使用原文件播放。
- `check.py` 逐项检查成品声道、时长、峰值、循环接缝、试听和音效边界，核对分段解码波形，并从成品音频反测拍速。三首带独立打击乐的配乐按游戏内演奏时的方式叠加后测量。资源改动后先运行 `node tools/prepare-boot-media.mjs`。

## 01469 配器与混音

42 首沿用 01468 的曲长、速度、调性、谱面和存档键。两种模式共用的 8 首循环也重新配器，剧情和经营播放时保持循环接缝。整曲用 48 kHz 立体声 Opus，编码目标 108 kb/s VBR。三个独立演奏声部及拟音另行导出。

- `ensemble.json` 固定新增的 573 条单音与敲击录音。每行依次存实际 MIDI 音高或打击乐序号、测量出的音分偏差、原文件名、Git blob。长弓、跳弓和不同力度的录音分开存放。制作用 `WC_SAMPLES` 缓存，客户端只下载混音成品。
- `instruments.py` 对齐起音，按实音选择和调准采样区，根据时值、力度及重复次数安排演奏法和替换录音。`check_samples.py` 在下载后检查每段的波形、起音及最初的能量。
- `orchestration.py` 按段落和乐句安排 34 首委托曲的主奏、和弦、低音、打击乐和插句。例子有《糖人的第四面》中的二胡与小提琴、《六点的玻璃》中的次中音萨克斯与电吉他，以及《铅笔绕着爪子走》里口哨和单簧管的应答。其余 8 首的演奏者见 `render.py` 的 `PHRASES` 和 `REPLIES`。
- `street_render.py` 分别混合主奏、应答、和弦、铺底、低音和打击乐。手动控制分曲电平、空间、滤波和节拍延迟。在 `check_charts.py` 中检查所有原有事件仍由对应声部演奏，并检查音域和乐器名称。仅改配器无需改动 `rhythm-maps.js`。

## 节奏物语

42 话各有一首曲子。早期的 8 首使用上面的总谱和 Ogg 音频。每首有旺财、墨桀、某菇、486 四张谱。制作和校验谱面只需要前面列出的 Python 音频依赖和 Node.js，无需下载采样。

- `street_scores.py` 记录 34 首新曲的调性、旋律、和弦、速度、段落和章节。每首有自己的一组主奏与应答。乐器组合、鼓点、低音和节奏型见 `street_band.py`。单独导出一首可运行 `python3 -B tools/audio/street_render.py orbit`。
- `street_render.py` 和 `street_charts.py` 都读 `compose` 的事件。每个十六分音符的基准时长为 15 除以 BPM。摇摆曲的拍内位置由 `position` 转换，客户端在 `rhythm-score.js` 使用同样的换算。倒数和小节边界保持等距。整曲试听从 B 段开始。
- `street_sections.py` 写每首的前奏、间奏、再现和结尾，以及主歌、副歌的乐器分句。歌谱的八分音符和十六分音符可以按小节交替使用。相同故事剪辑的起点和长度不变。旺财档遇到新编曲留白时，由 `street_band.py` 中的短应答接住原来的落点。
- 旧档按通关顺序解锁整曲。换曲前的章节成绩标为「旧曲」。01468 改编了 34 首委托曲与 3 首循环配乐。只有委托曲的墨桀、某菇、486 三档重排谱面，之前的成绩标为「旧谱」。整曲和章节分别计分。每次进入节奏物语，曲库各筛选条件下的随机选曲各自走一轮，切换演奏难度不会清空本轮记录。
- `variety.py` 分别比较同一首内互不重叠的乐句和不同曲子之间的乐句。第一遍按小节滑动，比对主旋律起音时刻和相对音高，忽略乐器、移调和延音。第二遍对实际 Ogg 解码，将每小节对齐为 32 个时间格，按频带能量、起音和音级分布列出最接近的四小节。分数只用来挑选复核片段，打印的小节从 1 开始。用 `--scores-only` 可跳过解码，`--json 文件名` 可保存全部结果。谱面测试会检查是否重新引入了整段相同的四小节主旋律。

```sh
python3 -B tools/audio/charts.py
python3 -B tools/audio/charts.py --check
python3 -B tools/audio/check_charts.py
OPENBLAS_NUM_THREADS=1 python3 -B tools/audio/variety.py
node tests/rhythm-score.js
node tools/prepare-boot-media.mjs
```

- 八首循环在 `charts.py` 的 `BEGINNER` 和 `PERFORMANCES` 中按乐句写节奏。每个十六分音符占 150 毫秒，`0`、`4`、`8`、`c` 是每小节的四个正拍。`build` 合并旋律、伴奏、长音和双押，检查同手间距与小节边界。`rhythm-maps.js` 由脚本生成，`--check` 只比对生成结果。
- `check_charts.py` 让原编曲程序记录各声部的发声时间，逐个检查落点。`beat_parts.py` 可用原采样库重制演奏专用的打击乐，检查脚本也会解码成品并核对起音。`tests/rhythm-score.js` 校验判定、分段、报酬和校准。`tests/rhythm-clock.js` 验证长音中途暂停、校音值和接续播放位置。
- `wc/assets/rhythm-book.js` 按委托指定乐曲、起始小节和长度。`WCScore.excerpt` 只解码所需片段。音频时钟、下落速度和输入校准各自独立，调整速度只改变音符在画面中停留的时间。
- 在仓库根目录运行 `python3 -B tests/test_game.py -v -k rhythm`，可用 Chromium 验证演奏、舞台镜头、选择分支、故事推进和自动存档。节奏模式读写 `pcbs2_rhythm_v1`，经营模式读写 `pcbs2_biz_v17`。

## 某菇的试听室

《最后一排》用 `encore.ogg` 作为 24 小节的母带。`listening.py` 合成三小节的雨声和掌声，分别保存在 `encore-rain.ogg`、`encore-clap.ogg` 里。两条支线各用一段，开头叠入 7.2 秒。重听故事仍保留当时选择，切到店内配乐后只循环母带。

## 音源与许可

- 新增管弦乐、键盘、拨弦与打击乐单音来自 Versilian Studios 的 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) 与 [VCSL](https://github.com/sgossner/VCSL)。另使用 [AliExpress Erhu](https://github.com/sfzinstruments/aliexpress-erhu)、Karoryfer 的 [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass)、[Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) 和 [Weresax](https://github.com/sfzinstruments/karoryfer.weresax)。这六组录音均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。实际使用的录音及版本见 `ensemble.json`。

- 木吉他使用 [University of Iowa Electronic Music Studios](http://theremin.music.uiowa.edu/) 的录音，由 Nicholaus P. Brosowsky 收录于 [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments/tree/master/samples/guitar-acoustic)。按[采样许可 CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)使用。已裁剪、滤波、变调、重新编排并混音。客户端的「设置 → 配乐与音源」和音频文件的注释内也保留了署名。
- 电钢琴使用 Jeff Learman 的 [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d)。[作者许可](https://github.com/sfzinstruments/jlearman.jRhodes3d/blob/master/LICENSE)对演奏创作的音乐适用 CC0。原始采样如单独再分发适用 CC BY 4.0。
- 电贝斯 [Karoryfer Black and Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses)、[Osiris Piano](https://github.com/sfzinstruments/Osiris_Piano)、[Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) 均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。
- 拟音使用 Kenney 的 [Impact Sounds](https://kenney.nl/assets/impact-sounds) 与 [Interface Sounds](https://kenney.nl/assets/interface-sounds)，两套压缩包内的 `License.txt` 均为 CC0 1.0。
- 装机和电源键用到 [Mechanify 收录的开关录音](https://github.com/abraraltaf92/mechanify/blob/502e480431dd6bde12821eabfc38acd5b1d35491/README.md)，均为 CC0 1.0。录制者为 [humi74](https://freesound.org/s/412926/)、[handygaber](https://freesound.org/s/499773/) 及 UberBosser（[W](https://freesound.org/s/421581/)、[Q](https://freesound.org/s/421583/)、[Ctrl](https://freesound.org/s/421584/)）。按压、回弹分开剪辑和变调，再叠加机箱和桌面的共振。
