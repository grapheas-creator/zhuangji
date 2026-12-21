# 某菇的手办铺

## 某菇 · 夜曲

第一次开盒后上架，售价 188,800 游戏币。购买前只显示静态的 `nocturne.webp`，购买后可以点选动作、转动底座、双指缩放、定格和摆上桌面。点「近看」依次切换表情、唱片与全身。特别款独立存为 `life.figures.nocturne`，不参与墨桀四季合照的计数。

| 分组 | 动作 |
| --- | --- |
| 互动 | 扶耳机、递唱片、躲猫猫、打气 |
| 舞台 | 回眸、谢幕、星轨、小舞步 |
| 神态 | 挥手、浅笑、垂眸、听歌 |

轻点兜帽、脸、耳机、封套、双手、披风或裙摆，可分别触发不同动作。点「夜曲」播放 24 秒演出。演出使用《最后一排》的十小节选段，每分钟 100 拍。暂停、退到后台和退出演出时同步处理音轨。结束后恢复原先的营业曲或留声机。

源工程随 `mogu-01450-studio-r2.zip` 交付。用包内的 `Mogu-studio.blend` 在 Blender 4.3 导出。构建机需要 Embree 4、支持 OpenMP 的 C++ 编译器和 meshoptimizer 0.25.0。在装有该 npm 依赖的工作目录执行以下命令，替换工程路径。

```sh
blender -b /path/to/Mogu-studio.blend --disable-autoexec --python-exit-code 1 -P tools/figure/nocturne.py -- /tmp/wc-nocturne
c++ -O3 -fopenmp tools/figure/occlusion.cpp -lembree4 -o /tmp/wc-occlusion
node tools/figure/nocturne.mjs /tmp/wc-nocturne wc/assets/nocturne.bin /tmp/wc-occlusion
node tools/prepare-boot-media.mjs
```

`nocturne.py` 采样静候、听歌两段 12 秒的动作，按 15 帧每秒保存组变换和表情曲线。它还导出右手的 15 根指骨和顶点权重。`nocturne.mjs` 在简化网格时保留袖子、手指、耳机线、封套和碟片各自的绑定。更改网格拓扑时，先检查 `control()` 的顶点分区。`MG03` 模型共 88,241 个顶点，169,279 个三角形。动画期间只有带表情的网格需要从 CPU 更新顶点。

客户端使用 `nocturne-motion.js` 编排动作和演出，实时求解双臂姿势，并用 32 个变换控制骨骼。`nocturne.js` 负责双四元数蒙皮、口型和表情、动作衔接与触摸区域。`nocturne-stage.js` 绘制唱片标和星轨。角色在 Blender 中的四个场景与客户端的交互动画可分别编辑。

右手从托住另一侧衣袖的姿势开始。扶耳机、挥手和打气共用 `letGo` 松手，再沿 `toCup`、`toWave`、`toFist` 三条路径移动。腕点以毫米记录，`wristGuide` 限制相对前臂的屈伸和侧弯。打气时 `handRig` 先收四指，拇指从食指外侧合拢。

将腕部相对前臂的旋转分成弯曲与轴向扭转，把大部分扭转分摊给前臂。松手时，右袖的中心线从雕刻的抱臂姿势平滑转到肩、肘、腕和袖口之间，袖口和扣子仍跟手。裁片的环号和中心点记录在 `sleevePath`，重拓扑后需要随主体更新。中途切换时，`returnArc` 先沿当前动作的收手段避开左手和唱片，再衔接新动作。

`nocturne.mjs` 将环境遮蔽烘焙到静态顶点，用 gzip 压缩模型。运行 `python3 tests/test_game.py ReleaseTests.test_nocturne_pack GameTests.test_nocturne_right_hand_motion` 可以核对文件结构、动作循环、腕部转角及握拳时的指节运动。

## 墨桀的四季收藏

遇到某菇后，从「生活 → 某菇的手办铺」进入。第一次拆盒会播放《盒子里的墨桀》，在「记录 → 人物 → 某菇」可以重温。未购买的款式只显示静态样品，不能试动作或转动。付款时首次打开带有入手日期、编号和某菇留言的收藏卡。收下后可以转动、缩放或摆上店内电脑桌面。集齐四款会收到《四季同框》，也可以在相册里把这张纪念照设成桌面。轻触已购角色依次触发四种反应，动作结束后回到待机。「定格」保留当前姿势，拖动旋转和双指缩放仍可用。

| 款式 | 游戏币 | 上架条件 |
| --- | ---: | --- |
| 飞行夹克 | 48,800 | 第一次开盒 |
| 灯会裙装 | 88,800 | 第一次开盒 |
| VR 同游 | 138,800 | 完成墨桀的头显委托 |
| 爪印灯 | 228,800 | 完成《门口那盏灯》 |

四款共 505,200 游戏币。付款前用 `WCEconomy.bill` 核对下次月账和欠款，提醒不限制购买。只在确认时调用 `WCEconomy.post` 一次。已购买款式记在 `life.figures`，入手日期在 `life.figureDates`，四款合照记在 `journal.completed.quartet`，桌面选择记在 `journal.figurine`。桌面上一次展示一款，收起保留所有权。

## 从三视图到客户端

造型坐标的 x 从正面看向右为正，深度向后为正，纵向从上往下，脚掌接地线为 844。1 单位为 2 毫米。网格和衣饰由曲面建模，颜色保存在 `Paint` 顶点属性中。

- `sculpt.py` 提供截面放样、曲线扫掠和着色。`mojie.py` 创建脸、耳朵、头发和两套服饰。`lower.py` 处理膝盖、腿部毛色、爪垫和工装裤褶皱。
- `paw.py` 用同一套四指拓扑生成自然伸展、握手柄和提灯的手。手腕、指根和拇指连成一片，经两次 Catmull–Clark 细分后检查自交，再沿掌心及指腹表面投射肉垫。`JOINTS` 和骨架共用指节坐标。
- `pose.py` 创建 VR 和提灯姿势。小腿共用一圈接缝顶点，裤装省去完全遮住的腿。
- `expressions.py` 建立左右眨眼、视线、眼型、眉毛和嘴型等 12 个形态键。`skeleton.py` 按骨骼层级和距离为每个顶点分配至多两个关节。
- `motion.py` 用同一套 30 fps 动作生成客户端曲线和 Blender 关键帧。手腕的扭转分摊到前臂，腿部按原始站姿解算膝盖和脚踝，手持款的灯笼相对手腕摆动。
- `puppet.py` 绑定部件。`export.py` 输出网格和接触阴影。`compact.mjs` 在减面时保护眼睑、口腔、共用接缝、爪垫、爪尖、袖口及手腕的混合权重环，用同一套索引重排顶点、蒙皮和表情。
- `actor.py` 生成可编辑骨架、蒙皮和形态键。`clips.py` 把一条采样时间轴切成五个可独立播放的 glTF 动作。

## 重建安卓模型

在仓库根目录使用 Blender 4.3.2、Node.js 和 npm。依赖安装在临时目录中。客户端不依赖 Blender 或 meshoptimizer。

```sh
set -eu
repo=$PWD
work=$(mktemp -d)
printf '%s\n' "$work"
npm install --prefix "$work" --ignore-scripts --no-audit --save-exact meshoptimizer@1.3.0
for pose in base story; do
    out="$work/$pose"
    POSE=$pose MAKE=bind OCCLUSION=56 WC_FIGURE_DIR="$out" \
      blender -b --factory-startup -noaudio -t 4 --python-exit-code 1 --python tools/figure/build.py
    file=figure
    if [ "$pose" = story ]; then file=figure-story; fi
    (cd "$work" && node "$repo/tools/figure/compact.mjs" "$out/figure.bin" \
      "$repo/wc/assets/$file.bin" .31 "$out/bind.json" "$repo/wc/assets/$file-rig.bin")
done
node tools/prepare-boot-media.mjs
python tests/test_game.py ReleaseTests.test_figure_packs GameTests.test_figure_gestures_and_release \
  GameTests.test_people_figure_unlocks_and_fallback
```

快速检查时可设 `OCCLUSION=0`。仅调整动作时，可以用带 NumPy 的 Python 运行 `python tools/figure/motion.py "$work/base/bind.json" "$work/story/bind.json"`，再重跑减面和清单生成。若修改几何体、骨骼或形态键，须重新绑定。

## 导出可编辑工程和展示图

```sh
set -eu
for look in pilot lantern vr lamp; do
    pose=base
    case "$look" in vr|lamp) pose=story ;; esac
    POSE=$pose LOOK=$look MAKE=actor WC_FIGURE_DIR="$PWD/build/figure" \
      blender -b --factory-startup -noaudio -t 4 --python-exit-code 1 --python tools/figure/build.py
done
```

每个造型导出自己的 `.blend` 和 `.glb`。`MAKE=act` 只输出可编辑工程。选中 `Mojie` 进入姿态模式，打开叠加层查看骨架。选中 `Face` 可编辑形态键。时间轴上的动作交界处共用一帧。

| 动作 | glTF 名称 | Blender 帧 |
| --- | --- | --- |
| 待机 | idle | 1–217 |
| 招手 | hello | 217–333 |
| 偷笑 | laugh | 333–433 |
| 吓一跳 | startled | 433–520 |
| 委屈 | shy | 520–648 |

展示图沿用静态雕模。分别用 `POSE=base` 和 `POSE=story`，每组设 `MAKE=preview SAMPLES=184`，把生成的 `pilot.png` 和 `lantern.png` 用 FFmpeg 的 libwebp 转成质量 88、压缩级别 6 的 WebP。基础组使用 `mojie-pilot.webp` 和 `mojie-lantern.webp`，剧情组使用 `mojie-vr.webp` 和 `mojie-lamp.webp`。替换后重新生成资源清单。

## 合照

在同一输出目录生成四个带动作的 `mojie-*.blend` 后，用带 Open Image Denoise 的 Blender 4.3 运行下列命令。也可以使用官方 `bpy==4.3.0` 模块。

```sh
SAM=52 RES=2048 blender -b --factory-startup -noaudio --python-exit-code 1 --python tools/figure/quartet.py
ffmpeg -i build/figure/quartet.png -c:v libwebp -quality 90 -compression_level 6 wc/assets/people-quartet.webp
node tools/prepare-boot-media.mjs
```

## 运行格式

`figure.bin` 和 `figure-story.bin` 经 gzip 解压后以 `MJ48` 开头，依次为共用网格、裙装和夹克。每组由两个小端 uint32（顶点数和索引数）、顶点数组与索引数组组成。一个顶点占 12 字节，包含位置 int16 × 3（Y 向上，缩放 16384）、归一化法线 int8 × 3 和 sRGB 色 uint8 × 3。索引为相邻元素的 uint16 差值，按模 65536 累加。

两个 `-rig.bin` 文件是 gzip 压缩的 JSON。`bones` 按父节点在前的顺序存放静止关节位置。`groups` 中每个顶点记录两个骨骼编号和第一个权重乘以 255 的值。`shapes` 保存共用网格的稀疏位移，缩放 32768。`moves` 使用局部 XYZ 欧拉角（度）和骨盆位移（米）。客户端在 CPU 上插值表情，通过 WebGL 2 对当前套装和共用网格做蒙皮。只有支持 3D 且手办柜可见时才请求动画帧。旧设备保留转台或展示图。
