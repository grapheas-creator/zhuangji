# 旺财装机店配乐与音效

01470 的 42 首原创配乐供「节奏物语」演奏，包含 8 首可循环的店内配乐和 34 首委托曲。游戏直接播放本地 Ogg Opus，安装时不需要 Python 或采样库。唱片商出售的歌曲由原 APK 的音乐包另行管理。

## 重制资源

在仓库根目录执行。需要 Python 3.10 以上、支持 Ogg Opus 的 libsndfile 和带 libopus 的 FFmpeg。制作 MP3 专辑还需要 libmp3lame。生成音频时尽量保持 NumPy、SciPy、FFmpeg 和 libopus 版本一致。

```sh
python3 -m pip install numpy scipy soundfile
export OPENBLAS_NUM_THREADS=1
python3 tools/audio/fetch.py
python3 tools/audio/check_samples.py
python3 tools/audio/render.py
python3 tools/audio/beat_parts.py
python3 tools/audio/street_render.py -j 3
python3 tools/audio/charts.py
node tools/prepare-boot-media.mjs
```

生成曲目或修改游戏脚本后，再生成一次 `resources.json`。该步骤还会用 `chunks.mjs` 重建分段解码索引。`foley.py` 的音效与试听剪辑合并到 `cues.ogg`，起始位置和长度写入 `cues.js`。

## 从谱到录音

- `songs.py` 是 42 首乐曲的和弦、主旋律与应答声部。`harmony.py` 把相对调的旋律、转位和半行换和弦转成实音。句内可以休止、延音或加入变化音。`expression.py` 写分句和力度。开场《把清晨拧亮》和终曲《两次跑向你》在不同调上呼应。
- `meter.py` 是游戏、乐谱和录音共用的时间表。42 个速度在 78–180 BPM 之间。每行存 16 个位置，以每拍 480 个单位记录实际起音。四拍和五拍各写一小节，2/4、3/4、6/8 每行两小节，12/8 一行一小节。复拍子按附点四分音符数拍。`clock(name).time(tick)` 才是实际秒数。
- `playing.py`、`loop_band.py` 和 `groove.py` 安排低音、和弦、应答和打击乐。`pop.py` 处理合成器、低音、鼓组分层和乐句过渡。`orchestration.py` 控制每段换手与配器。《糖人转过身》先用竖琴拨出动机，再交给合成竹笛演奏。
- `render.py` 和 `street_render.py` 分别负责循环曲、委托曲的混音。`street_scores.py` 和 `street_band.chart_guide` 中的旧乐句仍供谱面手型生成使用。改旋律请从 `songs.py` 着手，速度和拍号从 `meter.py` 核对。

## 采样审核

`fetch.py` 先校验 `sources.json` 与 `ensemble.json` 的审核指纹和目标文件名，再按固定提交核对每条录音。缓存默认为 `$HOME/.cache/wc-samples`，环境变量 `WC_SAMPLES` 可另指定目录。原采样不提交。

新音源先确认许可，再用本地干声试审。例如 `python3 tools/audio/sample_review.py --candidate piano 60 /path/to/C4.wav`。这个命令不写入库。单条录音通过后，核对音高、起音、尾音与相邻采样区的听感，最后同步清单和审核指纹。`check_samples.py` 同时检查未经处理的录音和游戏所用的起音，包含多麦克风鼓组。检测报告只提供筛查，音色衔接仍需试听。

## 演奏和检查

`charts.py` 和 `street_charts.py` 保留初版旺财档的左右手及拍位。`technique.py` 在后三档加进有实际音头的落点。墨桀加入上甩，某菇再加入定时松手，486 再加入跨轨滑。同一条滑轨的两个落点必须处于同一行，截取剧情乐段时一并保留。`rhythm-book.js` 中的起点和长度采用上述行号，起点从零算起。

```sh
python3 tools/audio/charts.py --check
python3 tools/audio/check_charts.py
python3 tools/audio/check_pulse.py
python3 tools/audio/check.py
OPENBLAS_NUM_THREADS=1 python3 tools/audio/variety.py
node tests/rhythm-score.js
node tests/story-flow.mjs
python3 -B tests/test_game.py -v -k rhythm
```

- `check_charts.py` 检查实际出谱的 34,123 个落点、声部、同手间距和手势。`check_pulse.py` 合并同刻的音符，在解码后的声音里复核起音。`check.py` 覆盖时长、峰值、速度、循环接缝、分段解码和音效边界。
- `variety.py` 分别检查同曲与跨曲的乐句，比较移调后的音程、节奏和录音。整曲内部允许副歌回归，片头与终曲按指定位置复现同一主题。
- `tests/rhythm-score.js` 核对手势判定、入门档兼容、歌曲评级和奖励。浏览器测试需安装 Playwright 和 Chromium，覆盖指针和键盘、校音、暂停、演奏、剧情顺序、选择分支与自动存档。
- 曲目难度是整首歌的固定等级。玩家选择的演奏档位单独保存。`pcbs2_rhythm_v1` 与经营模式的 `pcbs2_biz_v17` 分开存储，旧谱成绩保留。节奏物语的三档新谱使用 `_v4` 结尾的成绩键。

## 导出试听专辑

在重制资源前设置 `WC_MASTERS`，保存响度处理后的双声道浮点 WAV 和相应的游戏 Ogg。例如在根目录执行以下命令，输出路径放在仓库之外。

```sh
export WC_MASTERS="$HOME/wangcai-listen/master"
python3 tools/audio/render.py
python3 tools/audio/street_render.py -j 3
python3 tools/audio/piano.py "$HOME/wangcai-listen/piano"
python3 tools/audio/album.py "$WC_MASTERS" "$HOME/wangcai-listen/piano" "$HOME/wangcai-listen/out"
```

合奏版 MP3 使用未压缩母带。钢琴版只弹同一速度的主旋律。压缩包按章节顺序收录 42 首合奏、曲目说明和和弦表，钢琴版可在试听页切换。

## 某菇的试听室

故事《最后一排》用《散场以后》`encore.ogg` 作为 24 小节的母带。`listening.py` 合成雨声和掌声，两条支线各在开头叠入 7.2 秒。重听故事保留当时的选择，切到店内配乐后只循环母带。

## 音源与许可

- 新增管弦乐、键盘、拨弦与打击乐单音来自 Versilian Studios 的 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) 与 [VCSL](https://github.com/sgossner/VCSL)。另使用 [AliExpress Erhu](https://github.com/sfzinstruments/aliexpress-erhu)、Karoryfer 的 [Meatbass](https://github.com/sfzinstruments/karoryfer.meatbass)、[Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) 和 [Weresax](https://github.com/sfzinstruments/karoryfer.weresax)。这六组录音均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。实际使用的录音及版本见 `ensemble.json`。

- 木吉他使用 [University of Iowa Electronic Music Studios](http://theremin.music.uiowa.edu/) 的录音，由 Nicholaus P. Brosowsky 收录于 [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments/tree/master/samples/guitar-acoustic)。按[采样许可 CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)使用。已裁剪、滤波、变调、重新编排并混音。客户端的「设置 → 配乐与音源」和音频文件的注释内也保留了署名。
- 电钢琴使用 Jeff Learman 的 [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d)。[作者许可](https://github.com/sfzinstruments/jlearman.jRhodes3d/blob/master/LICENSE)对演奏创作的音乐适用 CC0。原始采样如单独再分发适用 CC BY 4.0。
- 电贝斯 [Karoryfer Black and Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses)、[Osiris Piano](https://github.com/sfzinstruments/Osiris_Piano)、[Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) 均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。
- 拟音使用 Kenney 的 [Impact Sounds](https://kenney.nl/assets/impact-sounds) 与 [Interface Sounds](https://kenney.nl/assets/interface-sounds)，两套压缩包内的 `License.txt` 均为 CC0 1.0。
- 装机和电源键用到 [Mechanify 收录的开关录音](https://github.com/abraraltaf92/mechanify/blob/502e480431dd6bde12821eabfc38acd5b1d35491/README.md)，均为 CC0 1.0。录制者为 [humi74](https://freesound.org/s/412926/)、[handygaber](https://freesound.org/s/499773/) 及 UberBosser（[W](https://freesound.org/s/421581/)、[Q](https://freesound.org/s/421583/)、[Ctrl](https://freesound.org/s/421584/)）。按压、回弹分开剪辑和变调，再叠加机箱和桌面的共振。
