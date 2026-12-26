"""横跨两轨的节奏物语谱面。python3 -B tools/audio/charts.py [--check]。"""
import json
import sys
from pathlib import Path

from arrangement import PIECES, STEP
from meter import clock
from beat_parts import PARTS
import street_charts

DEST = Path(__file__).resolve().parents[2] / "wc/assets/rhythm-maps.js"

# 每词一小节，左手 / 右手，十六进制 0、4、8、c 是四个正拍。
# 两边相同拍位为双押。+ 沿本声部长按，在下一次用到这只手前留出两格。
# 旺财保留原谱及原来的左右提示。其余各段依次是墨桀、某菇、486。

BEGINNER = {
    'pickup': '0/4c 08/4 4/0a 0/8',
    'verse': '04/c 8/04 4/0c 08/4 04/c 8/04 4/0c 0/8',
    'reply': '0/48 04/8 0/48 0/c 8/04 04/8 0/8c 4/08',
    'lift': '0/8 4/0a 0/8 4/0c 0/48 c/04 08/4c 0/8',
    'hook': '0c/48 48/0c 0/48 4/0c 0c/48 48/0c 08/4 0/c',
    'finish': '08/4c 4c/08 08/4 0/8 0/48 4/08c 08/4 0/8',
    'turn': '0/48 48/0 08/4 4/8',
    'porch': '0/4c 8/04 04/c 8/0 4/08 08/4 4/08c 0/8',
    'reprise': '04/8c 8c/04 0/48 8/04 04/8 c/08 08/4c 0/8',
    'window': '04/8 6/0 8/04 0/8 08/4 0/8 0/8c 8/0 4/08 0/6a 08/4 a/0 4/08 08/4 0c/48 0/8',
    'door': '04/8 0/c c/0 0/4 8/04 0/8 04/8 4/0 08/4c 8/0 0/68 4/0 8/0 0/a 0/8 4/0',
    'shutters': '0/8 8/0c 0/8 8/0 0/8c 8/0 4/08 0/8 8/0 0/8 0/8 8/0',
    'milk': '0/48 8/0 04/8 a/0 08/4 8/0 04/8 c/08',
    'cat': '08/4 0/8 4/08 08/c 04/8 0/8c 8/0c 0/8',
    'lazy': '0/8 8/0 4c/08 0/8 8/0 0/8 0/68 8/0',
    'seats': '0/4c 08/4 4/08c 0/8 04/c 8/04 4/08 0/4c',
    'screen': '08/4 4/08 0/8c 4/0a 08/4c 4/08 0/4c 8/04',
    'credits': '0/4c 08/4 4/08 0/4c 08/4 0/48 08/4c 0/8',
    'sleeve': '0/4a 0/a 8/0 0/8 0/8 8/0 04/c 8/0',
    'aisle': '08/4 c/08 4/08 08/4 0/4c 8/0c 04/8 08/c',
    'stars': '04/c 8/0c 04/8 c/08 0/8c 4/08 08/4c 0/8',
}

PERFORMANCES = {
    # 风铃偏爱晴天。主歌轮换领奏，答句换手，副歌把切分串起来。
    'pickup': (
        '08/4ce 46c/08e 08e/4a 0+a/6c',
        '0+8e/24c 248c/06a 04a/068e 46ae/08c',
        '0248c/0468ae 06ace/0248c 048ace/0246b 0246b/048a+',
    ),
    'verse': (
        '08c/46e 4b/08e 04a/68c 0+8/6c 38c/06a 04a/68e 28c/04a 04/a+',
        '047b/08ce 26ac/048 0+8c/246a 46a/048ce 0368a/47ce 048c/036ae 24ac/07e 0+8c/26b',
        '0247bd/0468ace 0468ace/0247b 0+7ace/2468be 0247b/0468ace 02468ace/0379b 037be/02468ac 0247ae/0468ce 0+8ace/246b',
    ),
    'reply': (
        '46e/08c 08e/4b 68c/04a 46c/08e 04a/68e 48c/06a 06c/48e 08+/4e',
        '08ce/047b 048/26ac 048a/0368e 057c/048ae 04a/258ce 069c/048be 08ce/047a 246b/0+8ce',
        '0468ace/0247bd 0247b/0468ace 037ae/02468ce 0257ce/0468ac 1468ac/0257be 0469be/0248ac 0468ce/0247ae 246be/0+8ac',
    ),
    'lift': (
        '0+8e/6c 24a/08c 04b/28e 048/a+ 48c/06a 04a/68e 28c/04ae 4b/068e',
        '0+8c/246ae 048a/268ce 28ce/047b 06a/048c+ 048be/257c 257c/048be 047ae/268c 0268c/04ae',
        '0+8ace/02468c 0468ac/168ce 0247ace/0468b 02468c/048ae 0257ace/0468b 0468b/0257ace 0247ace/0468e 0+7be/2468ac',
    ),
    'hook': (
        '048c/26ae 26ae/048c 038c/6ae 4b/068e 048c/26ae 26ae/048c 038c/6ae 0+8/6bd',
        '048ae/0368c 0368c/048ae 0379c/046be 48ce/0268a 068be/048c 0479c/036ae 036ae/048c 0+8ce/27bd',
        '02468ace/037be 0357be/02468ac 02468ace/0379be 037ac/02468be 037be/02468ace 02468ac/0379be 037be/02468ace 02468ace/037bd',
    ),
    'finish': (
        '26ae/048c 048c/26ae 68e/024b 048/6ae 26ae/048c 048c/26ae 6ae/038c 48c/06',
        '0368c/048ae 048ae/0368c 046be/037ac 0268a/48ce 0259c/048be 046be/0357c 048c/036ae 268b/0+8ce',
        '037be/02468ace 02468ac/0357be 037be/02468ace 02468be/037ac 02468ac/0359be 0357be/02468ac 02468ace/037be 2468b/0+7ace',
    ),
    'turn': (
        '0+8e/6c 24a/08c 08c/46a 4/08+',
        '0+8c/246ae 246ae/0+8c 048c/268ae 068+/04c',
        '0468ac/0248ce 0248ce/0468ac 02468ac/048ce 0+8cf/0468e',
    ),
    # 标题。第一小节先示范一手按住、另一手接拍，走进副歌再进长串。
    'porch': (
        '0ac/47 4a/08e 0ac/47e 0+8/6c 47a/02e 04a/28c 48c/026 0/8+',
        '028c/047a 048e/26ac 047a/028ce 26a/0+8c 048a/027ce 038c/046ae 246a/048c 0+8/24c',
        '028ce/047+c 0468c/028ae 0247ac/0468ce 246ace/0+8c 0468ce/0247ac 036ace/02468c 02468ac/048ce 0468c/0248a+',
    ),
    'reprise': (
        '08c/246a 046a/28c 38c/06ae 048/6ae 048c/26ae 26ae/048c 048c/26ae 08+/4e',
        '0368c/048ae 048ae/0357c 037ae/02468c 04a/068be 048be/0259c 0357c/0468ae 048c/036ae 0+8ce/27b',
        '02468ac/037be 0357be/02468ac 02468ace/037be 037be/02468ac 02468ac/0359be 0357be/02468ac 037be/02468ace 0+7ace/2468b',
    ),
    # 吉他保留 3+3+2。墨桀只打吉他和主旋律，某菇起让另一手接直拍。
    'window': (
        '06b/38e 0+8/6b 38e/06b 6b/0+8 06b/38e 3b/08 08c/36 6b/0+8 '
        '048/26b 36a/08e 06b/38e 6b/0+8 38e/06b 06b/38e 08c/36 0/8+',
        '06be/038c 038c/06ae 0368e/47b 0+8b/36ae 038c/06be 0+8e/36ac 047be/0368 36ae/0+8c '
        '0368b/047ae 047ae/0368b 06be/038c 36ac/0+8e 0+8a/36be 046b/038ce 047be/0368c 0368+/04c',
        '02468ace/037be 0368bd/0246ace 037be/02468ac 0+7be/2468ac 037be/02468ac 0246ace/0368bd 0468ac/037be 0+7bd/2468ace '
        '02468ace/037be 037be/02468ace 0247ace/0368b 0368bd/0246ace 037be/02468ac 0246ace/0368bd 02468ace/037be 0+8be/246ac',
    ),
    # 钢琴右手重复 0 2 4 | 7 a c e，跨乐句轮流接住尾音。
    'door': (
        '04a/28c 27c/04a 04a/27e 08+/4 27c/04a 04a/28e 27c/04a 08+/4 '
        '04a/27ce 27c/04a 04a/28e 4/08+ 04a/27e 27c/04a 04a/27e 2/04+',
        '047c/028ae 036ae/247c 028a/047ce 0+8c/26a 028ae/047c 247c/036ae 047ce/028a 246a/0+8c '
        '0368c/047ae 047be/0268c 037c/046ae 048a/26c 047c/028ae 247ce/036a 047ae/028bd 04+/28+',
        '0247ace/0468be 037ae/02468c 0468be/0247ac 0+7ce/2468ac 0468be/0247ac 02468ac/037ce 0247ac/0468be 2468ad/0+7ce '
        '037ac/02468ce 0247ace/0468be 02468ac/037ce 0+7ce/2468ac 0247ac/0468be 037ce/02468ac 0247ace/0468bd 028+/04+',
    ),
    # 雨幕下的两点十七分。心跳与闸门声保持在低音区，敲边声在两轨间传递。
    'shutters': (
        '0+8/6c 48e/26c 08c/46e 6a/0+8c 08c/46a 46a/08c 04a/68e 38c/06a '
        '0+8e/6c 48c/06a 08c/46e 0/8+',
        '0+8c/246ae 036ac/048e 048ae/26c 047be/0368c 0+8be/246c 046ac/038e 037be/048ac 0479c/0368be '
        '038c/046ae 26ac/0+8be 047ae/028c 0+8+/246c',
        '0+8ace/0246b 037ac/02468ce 0247ae/0468c 037be/02468ac 0247ac/0468be 02468ace/037c 037be/02468ace 02468ace/0379be '
        '0368ac/0246ae 0468be/0247ac 0247ae/0468ce 0+8+/246ac',
    ),
    # 咖啡店。猫爪落下时有半拍的停顿，接着左右手倒换。
    'milk': (
        '06b/48e 38c/06a 47a/02c 0+8/6c 48b/06e 06a/38c 0ac/47e 4c/068',
        '06b/048ce 037ae/268c 047ac/028e 246a/0+8c 048ce/06b 268c/037ae 028e/047ac 0+8/46ce',
        '02468ac/046be 037ae/02468ce 0247ac/0468be 0+7ce/2468a 046be/02468ac 02468ce/037ae 0468be/0247ac 0247ce/0468c',
    ),
    'cat': (
        '48b/06e 06a/38c 0ac/47e 4c/068 08c/46a 36a/08c 47a/02e 0+8/6c',
        '048be/026c 0268c/037ae 028e/047ac 046ce/08 06b/048ce 037ae/2468c 047ac/028e 0+8c/246e',
        '046be/02468ac 02468ce/037ae 0468be/0247ace 0247ce/0468c 02468ac/046be 037ae/02468ce 0247ace/0468be 0+7ce/2468c',
    ),
    'lazy': (
        '0+8e/6b 38c/06a 47a/02c 6c/0+8 06b/48e 06a/38c 0ac/47e 46c+/08',
        '0+8b/246ae 036ac/048e 047be/0268c 048c/26ae 06b/048ce 268c/037ae 028e/047ac 0+8c/246a',
        '0+8be/2468ac 037ae/02468ce 0247ac/0468be 0468ac/0247ce 02468ace/046b 02468ce/037ae 0468be/0247ac 0247ac/0+8ce',
    ),
    # 零号入场券。脚步由小到大，镜头切换时从两边同时入拍。
    'seats': (
        '04a/28c 08e/46c 0+8/6c 48b/06e 48c/06a 04a/68c 06b/48e 08+/4e',
        '046ad/028ce 04ac/268e 0+8c/246ae 048be/06c 26ac/048e 06b/048ace 048ce/26b 0+8c/246e',
        '02468ad/048ce 0468ac/0248ce 0+8ace/02468c 02468ac/048be 0248ce/0468ac 0468be/0246ac 02468ace/048b 0+8ce/2468ac',
    ),
    'screen': (
        '08e/46c 06b/48e 48c/06a 0+8/6c 04a/68ce 46c/028a 08c/26ae 48c/06a',
        '028ae/046c 06b/048ace 046ae/028c 246ae/0+8c 048ce/0268a 0268a/048ce 046ae/028c 0+8c/246ae',
        '02468ace/048c 0468be/02468ac 0248ce/0468ac 2468ac/0+8ce 02468ac/0468ce 0468ce/02468ac 0248ace/0468ac 0+8ce/2468ac',
    ),
    'credits': (
        '48c/06a 048/26ce 24a/08c 08+/4e 08e/46c 48c/06a 04a/68ce 0/48+',
        '028ce/046ad 048c/268ae 26ac/048e 246ae/0+8c 046ae/028c 04ac/268e 048ce/0268a 0+8+/246c',
        '048ce/02468ad 02468ace/048c 0468ac/0248ce 2468ac/0+8ce 02468ac/0468ce 0468ac/0248ce 02468ace/048c 0+8+/246ac',
    ),
    # 散场以后。独奏先留白，入场后八分音符换手，谢幕时用十六分音符作回声。
    'sleeve': (
        '08c/4a 0+8/ae 0+/8c 24a/08e 38c/06e 048/26ae 06b/48e 04a/68c',
        '048b/0+ac 08be/0+ac 0+8b/0+8c 036ac/048e 036bd/048ce 048ce/036b 06b/048ace 048be/036c',
        '048ac/08b 0+8be/1ac 0+8b/08+ 0368be/0246ac 0368bd/048ce 02468ace/036b 0368be/048ac 02468ac/036be',
    ),
    'aisle': (
        '08c/46a 06b/48e 48e/06b 04a/68c 48c/06a 08e/46c 06b/48e 0+8/6c',
        '048ce/26b 06b/048ace 048ace/06b 028ce/046b 046b/028ce 048ce/26b 06b/048ace 0+8c/246ae',
        '02468ac/048be 0468be/0246ac 02468ac/0468be 0468be/0246ace 0246ac/0468be 0468be/02468ac 02468ac/048be 0+8ce/2468ae',
    ),
    'stars': (
        '048c/26ae 26ae/048c 38c/06a 048c/26ae 26ae/048c 06b/48e 04a/68c 0+8/6b',
        '048ace/036b 036ac/048be 048ce/036b 06b/048ace 036b/048ace 048be/036ac 06b/048ace 036be/0+8c',
        '02468ace/036b 1368be/0246ac 0368be/0246ac 02468ace/036be 0368be/0246ac 02468ac/036be 0368be/02468ac 0+8be/036c',
    ),
}


def decode(word):
    for hand, part in enumerate(word.split('/')):
        for i, ch in enumerate(part):
            if ch != '+':
                yield int(ch, 16), hand, part[i+1:i+2] == '+'


def arrange(words, tier):
    notes = sorted((16*bar+tick, hand, hold) for bar, word in enumerate(words)
                   for tick, hand, hold in decode(word))
    # 由后往前安排松手点。墨桀不会一手按住另一手再点。
    free = [len(words)*16+2]*2
    codes = []
    for t, hand, hold in reversed(notes):
        gap = (min(free) if tier == 1 else free[hand]) - t
        length = min(gap-2, 16-t%16, 8) if hold else 0
        assert gap >= 2 and (not hold or length >= 3), (tier, t, hand, gap, hold)
        free[hand] = t
        codes.append(32*t+16*hand+length)
    return codes[::-1]


def build(song, sections, verbose=True):
    tracks = [[], [], [], []]
    for name, bars in sections:
        # Keep the original fingering under the title's new four-bar ending.
        if name=='awning': name='turn'
        for track, row in zip(tracks, (BEGINNER[name], *PERFORMANCES[name]), strict=True):
            words = row.split()
            assert len(words) == len(bars), name
            track.extend(words)
    charts = [arrange(words, tier) for tier, words in enumerate(tracks)]
    if verbose:print(f'{song:7} {len(tracks[0])*clock(song).seconds:5.1f}s', *(len(seq) for seq in charts))
    data = dict(bars=len(tracks[0]), notes=charts, **clock(song).export(song))
    if song in PARTS:
        data['percussionFrom'] = PARTS[song][0]
    return data


if __name__ == '__main__':
    data = dict(step=STEP, songs={k:build(k, v) for k, v in PIECES.items()})
    data['songs'].update(street_charts.all_songs())
    from technique import playable
    data['songs']={k:playable(k,v) for k,v in data['songs'].items()}
    out = ('// 由 tools/audio/charts.py 导出。每个数为拍位 × 32 + 轨道 × 16 + 长度。moves 为拍位 × 8 + 轨道 × 4 + 1 上甩 / 2 松手 / 3 滑轨。\n'
           'window.WCRhythmMaps='+json.dumps(data, separators=(',', ':'))+';\n')
    if '--check' in sys.argv:
        if out != DEST.read_text():
            sys.exit('谱面需要重新导出')
    else:
        DEST.write_text(out)
