"""节奏装机谱面。沿用原配乐总谱，所有拍点按 1/16 小节编写。
python3 -B tools/audio/charts.py [--check] 不需要音源包或重新混音。
"""
from pathlib import Path
import json
import sys

from arrangement import PIECES, STEP
from engine import pitch

DEST = Path(__file__).resolve().parents[2] / "wc/assets/rhythm-maps.js"

# 旺财用双手轮流接乐句，单指可打。斜线两边分别是左、右轨。
# 0/4/8/c 为四个正拍。钢琴独奏留足空拍，进副歌才连打。
# 第二行是 486 的伴奏声部（低音、镲、交叉击和过门），与主旋律合谱。
# 第三行是某菇的骨架，* 对应两边同时落下的重拍。
PHRASES = {
    'pickup': ('0/4c 08/4 4/0a 0/8',
               '048ac 02468ce 048ce 048ac',
               '08 048* 0c 0*8'),
    'verse': ('04/c 8/04 4/0c 08/4 04/c 8/04 4/0c 0/8',
              '068e 048ac 068ace 048ac 068e 048ae 048ac 048',
              '08 48 08* 0c 08 48c 0*8 08'),
    'reply': ('0/48 04/8 0/48 0/c 8/04 04/8 0/8c 4/08',
              '0468e 048ac 046c 048ace 068e 048ce 0468a 048ac',
              '08 48c 4*8 048 08* 0c 48 0*c'),
    'lift': ('0/8 4/0a 0/8 4/0c 0/48 c/04 08/4c 0/8',
             '048e 048ce 046ac 048c 068e 048ae 0468ae 046bce',
             '048 4c 048 0*8 08 08* 08 0*c'),
    'hook': ('0c/48 48/0c 0/48 4/0c 0c/48 48/0c 08/4 0/c',
             '068e 038ae 0468b 048ae 068ae 038ae 068be 048ce',
             '0*8 08 48 08* 08 08c 08* 48'),
    'finish': ('08/4c 4c/08 08/4 0/8 0/48 4/08c 08/4 0/8',
               '068e 038ae 068be 048ac 068ae 038ae 0468a 046bce',
               '08* 08 08 4*c 08 08 08c 0*c'),
    'turn': ('0/48 48/0 08/4 4/8','046ace 048ace 0468ce 0468','08 04c 08* 0'),
    'porch': ('0/4c 8/04 04/c 8/0 4/08 08/4 4/08c 0/8',
              '048 048ac 068ae 048ac 068e 048ace 048ac 0468',
              '08 04c 08 4c 0*8 4c 08 04'),
    'reprise': ('04/8c 8c/04 0/48 8/04 04/8 c/08 08/4c 0/8',
                '068e 038ae 0468be 048ac 068ae 038ae 0468a 046bce',
                '08* 08 08 4c 0*8 08 08*c 0c'),
    'window': ('04/8 6/0 8/04 0/8 08/4 0/8 0/8c 8/0 4/08 0/6a 08/4 a/0 4/08 08/4 0c/48 0/8',
               '036be 0368be 036be 0368be 036be 0368be 036be 0368be 036be 0368be 036be 0368be 036be 0368be 036be 0368be',
               '0b 08b 0e 068 0b 68b 3*6 36b 0b 38e 0b 368 0*e 0b 0b 068'),
    'door': ('04/8 0/c c/0 0/4 8/04 0/8 04/8 4/0 08/4c 8/0 0/68 4/0 8/0 0/a 0/8 4/0',
             '0247ace 0247ae 0247ace 024 0247ace 0247ace 0247ace 0248ac 0247ace 0247ace 0247ace 024 0247ace 0247ace 0247ace 024',
             '02a 247a 47a 24 02c 24a 02c 24 0*7 24c 24c 24 247 247c 247c 2*4'),
    'shutters': ('0/8 8/0c 0/8 8/0 0/8c 8/0 4/08 0/8 8/0 0/8 0/8 8/0',
                 '08 08 08 08 08 08 08 08 08 08 08 08',
                 '08 08 08* 08 08 0*8 08 08 0*8 08 08 08*'),
    'milk': ('0/48 8/0 04/8 a/0 08/4 8/0 04/8 c/08',
             '068be 0368ac 0478ce 068e 068bc 0368ac 0478ce 068e',
             '06 038 08* 08 08 03a 08 0*8'),
    'cat': ('08/4 0/8 4/08 08/c 04/8 0/8c 8/0c 0/8',
            '068be 0368ac 0478ce 068e 068be 0368ac 0478ce 068e',
            '08* 03a 08 08 08 038* 078 08'),
    'lazy': ('0/8 8/0 4c/08 0/8 8/0 0/8 0/68 8/0',
             '068be 0368ac 0478ce 068e 068be 0368ac 0478ce 068e',
             '068 03a 08* 068 08b 038 07c 0*8'),
    'seats': ('0/4c 08/4 4/08c 0/8 04/c 8/04 4/08 0/4c',
              '048a 048ac 0468 048ae 048a 0468ae 0468ce 048ae',
              '08 04a 08* 04 08 04a 48 0*8'),
    'screen': ('08/4 4/08 0/8c 4/0a 08/4c 4/08 0/4c 8/04',
               '048ce 0248ae 048ae 048ae 0468ae 048ace 0248ce 048ac',
               '08 08c 4*8 48 08 04a 08 0*8'),
    'credits': ('0/4c 08/4 4/08 0/4c 08/4 0/48 08/4c 0/8',
                '048a 0248a 048ce 048ae 048c 024ace 068ae 04c',
                '08* 04a 08 08 04c 0c 08* 04'),
    'sleeve': ('0/4a 0/a 8/0 0/8 0/8 8/0 04/c 8/0',
               '08 08 08 048ac 048 048ce 048 048ac',
               '08 08 08 04c 08* 04 08 04'),
    'aisle': ('08/4 c/08 4/08 08/4 0/4c 8/0c 04/8 08/c',
              '048c 046ac 048ce 048ac 068e 048ae 048ce 048ae',
              '08 04a 4*c 04 08 04a 08 0*8'),
    'stars': ('04/c 8/0c 04/8 c/08 0/8c 4/08 08/4c 0/8',
              '068e 048ac 048ae 048ce 0468ae 048ac 068e 08',
              '08* 048 04 4c 04 04a 08 0*8')
}
# 另一把吉他的答句，位置同 render.melody。特意留空的尾奏由玩家收在长音上。
RESPONSE = dict(verse={1:'ce',3:'bce',7:'68bce'}, reply={3:'ce'}, lift={3:'8ace'},
                pickup={3:'bce'}, hook={7:'de'}, turn={3:'468'}, porch={7:'8ac'},
                milk={3:'24'}, sleeve={4:'de',7:'ce'}, aisle={2:'ce'}, stars={7:'ce'},
                seats={1:'ce',3:'bce',7:'ace'},screen={1:'bce',3:'ace'},
                credits={1:'ce',7:'8ac'},lazy={7:'8ac'})

def build(song, sections):
    soft, lead, backing, middle, double, fills, bass = {}, {}, set(), set(), set(), set(), set()
    start = 0
    for section, bars in sections:
        a, b, c = (row.split() for row in PHRASES[section])
        assert len(a) == len(b) == len(c) == len(bars), section
        for i,(chords,line) in enumerate(bars):
            def ticks(pattern):
                return [start+int(x,16) for x in pattern]
            for hand, pattern in enumerate(a[i].split('/')):
                for at in ticks(pattern):
                    assert at not in soft
                    soft[at] = hand
            backing.update(ticks(b[i]))
            middle.update(ticks(c[i].replace('*','')))
            double.update(ticks(c[i][j+1] if j+1<len(c[i]) else c[i][j-1] for j,ch in enumerate(c[i]) if ch=='*'))
            fills.update(ticks(RESPONSE.get(section,{}).get(i,'')))
            # 无鼓的章节跟分解和弦和闸门底鼓走，不擅加踩镲。
            bass.add(start)
            if section not in ('door',): bass.add(start+8)
            if section == 'window':
                for half in range(chords.count('/')+1):
                    for t in ([0,3,6] if '/' in chords else [0,3,6,8,11,14]):
                        backing.add(start+8*half+t)
            if section == 'door' and '/' in chords:
                backing.add(start+8)
            for raw in line.split():
                pos,key,gate = raw.split(':')
                lead[start+int(pos)] = (pitch(key),int(gate))
            start += 16

    # 按音乐的主次整理手势。乐句头、旋律长音、回声优先于装饰音。
    # 慢档遇到十六分倚音只打主音，不把切分平移到附近的正拍。
    def trim(groups, space):
        kept = set()
        for group in groups:
            for t in sorted(group):
                if not any(p in kept for p in range(t-space+1,t+space)):
                    kept.add(t)
        return sorted(kept)
    heads = {t for t in bass if t%16 == 0}
    sing = {t for t in lead if lead[t][1] >= 3}
    normal = trim([sing, heads, lead, soft, fills, middle, bass], 3)
    hard = trim([double, sing, heads, lead, fills, middle, soft, bass], 2)
    expert = sorted(set(lead) | fills | backing | double | middle)
    # 钢琴与闸门的低音很慢，486 在长音下敲心跳，另一手接弱起。
    if song == 'night':
        normal = sorted(soft.keys() | set(lead) | bass)
        hard = expert = sorted(set(normal) | set(hard))
    def arrange(times, tier):
        rows = []
        free = [-80,-80]
        last = 1
        for j,t in enumerate(times):
            q = times[j+1] if j+1 < len(times) else start
            n, length = lead.get(t,(0,0))
            accent = tier >= 2 and (t in double or (
                tier == 3 and (t%64==0 or t%32==12 and t in lead or song=='night' and t%32==8)))
            # 双押前后给双手留时间换位，避免同手 150ms 的连打。
            accent = accent and q-t >= 2 and min(t-p for p in free) >= 2
            prefer = soft.get(t,1-last)
            if n and j and times[j-1] in lead:
                prev = lead[times[j-1]][0]
                if prev!=n: prefer = int(n>prev)
            if t-free[prefer] < (3 if tier < 3 else 2): prefer=1-prefer
            if t-free[prefer]<2: prefer=1-prefer
            for h in ([0,1] if accent else [prefer]):
                rows.append([t,h,0])
                free[h]=t
                last=h
        for j, note in enumerate(rows):
            t,h,_=note
            length = lead.get(t,(0,0))[1]
            if song=='night' and t%16==0: length=max(length,6 if tier<3 else 11)
            if not length and tier==1 and t%32==0: length=5
            if length<4 or j and rows[j-1][0]==t: continue
            # 某菇才有单手保持、另一手继续击打。留出松手和再按的余量。
            end=min(start,t+min(length,12),(t//16+1)*16)
            next_note=next((u for u,k,_ in rows[j+1:] if tier==1 or k==h),start+4)
            gap=min(end-t,next_note-t-2)
            if gap>=3: note[2] = gap
        return rows
    charts = [[[t,h,0] for t,h in sorted(soft.items())],
              arrange(normal,1),arrange(hard,2),arrange(expert,3)]
    for tier,notes in enumerate(charts):
        last = [-50,-50]
        for t,h,d in notes:
            assert 0 <= t < start and t+d<=start and 0<=d<=12
            assert t-last[h]>=2,(song,tier,t,h,d,last)
            last[h]=t+d
        if tier: assert len(notes)>=len(charts[tier-1]),(song,tier)
    print(f'{song:7} {start*STEP:5.1f}s',*(f'{len(x):3} / {sum(d>0 for _,_,d in x):2} / '
          f'{len(x)-len(set(t for t,_,_ in x)):2}' for x in charts))
    return dict(bars=start//16,notes=[[32*t+16*h+d for t,h,d in seq] for seq in charts])

if __name__ == '__main__':
    data = dict(step=STEP, songs={k:build(k,v) for k,v in PIECES.items()})
    out = ('// 由 tools/audio/charts.py 导出。每个数为拍位 × 32 + 轨道 × 16 + 长度。\n'
           'window.WCRhythmMaps='+json.dumps(data,separators=(',',':'))+';\n')
    if '--check' in sys.argv:
        if out != DEST.read_text(): sys.exit('谱面需要重新导出')
    else:
        DEST.write_text(out)
