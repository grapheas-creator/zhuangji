"""Musical time for the arranger, the score reader and the game.

A saved phrase has sixteen addressable positions. These are storage slots,
not sixteen equal notes. A waltz phrase contains two complete measures. The
dotted quarter is the pulse in compound metres. The chart clock and the
players share one table of performed positions, in 480 units per pulse.
"""
from dataclasses import dataclass
from functools import lru_cache

from street_band import BANDS, SCORE, position

PULSE = 480
LOOP_BPM = dict(title=100,shop=108,story=94,night=80,report=89,cafe=97,ticket=96,encore=90)
STYLES = {
    'title':'钢琴小品', 'shop':'城市流行', 'story':'木吉他小品', 'night':'悬疑弦乐',
    'report':'室内乐', 'cafe':'咖啡爵士', 'ticket':'口琴民谣', 'encore':'室内乐',
    'invite':'芯片音乐', 'watch':'五拍爵士', 'dropzone':'电子摇滚', 'reserve':'波萨诺瓦',
    'steam':'国风小调', 'grip':'拨弦小品', 'reverse':'另类 R&B', 'dot':'流行嘻哈',
    'sunset':'R&B', 'switch':'日系电子流行', 'sugar':'国风民谣', 'stripes':'UK Garage',
    'menu3':'摇摆爵士', 'bus17':'车库摇滚', 'album':'圆舞曲', 'chalk':'独立流行',
    'tabs':'未来浩室', 'paw':'小爵士乐队', 'bleachers':'吉他流行', 'drizzle':'民谣',
    'orbit':'Drum & Bass', 'glider':'卧室流行', 'margin':'新迪斯科', 'outtake':'斯卡摇滚',
    'lesson':'阿马皮亚诺', 'sheet':'手风琴民谣', 'projection':'管弦乐', 'drawer':'低保真爵士',
    'voucher':'电子摇摆', 'rewind':'布鲁斯', 'crease':'未来贝斯', 'butter':'维也纳圆舞曲',
    'silent':'电玩流行', 'dawn':'流行摇滚',
}
# Each tuple gives the actual attacks of full pulses. Fast waltzes group
# 1-2-3 twice. The watch ticks in 3+2, with a new bass on the fourth pulse.
WALTZ = (0,3,5,8,11,13)
FIVE = (0,4,7,10,13)
FOUR = (0,4,8,12)
SIMPLE_TWO = {'chalk','lesson','bleachers','sugar'}
# A finger between two triplet eighths gets a little space. Each row keeps
# the downbeat and the dotted-quarter exact, including at chapter cuts.
TRIPLETS = {
    'drizzle': ((160,240,346),(143,248,320),(160,240,320),(160,240,320)),
    'glider':  ((160,228,344),(123,240,357),(160,240,320),(160,240,320)),
    'sheet':   ((160,240,320),(130,240,350),(160,240,320),(160,240,320)),
    'reverse': ((160,240,320),(160,240,320),(160,240,320),(147,247,320)),
    'rewind':  ((160,240,320),(130,255,320),(130,255,320),(160,240,320)),
}


@dataclass(frozen=True)
class Clock:
    bpm: int
    metre: str
    beats: int              # Pulses per actual measure
    marks: tuple            # Slot of each pulse in a saved phrase
    grid: tuple             # Includes the next downbeat

    @property
    def seconds(self):
        return len(self.marks)*60/self.bpm

    def time(self,tick):
        row,cell=divmod(tick,16)
        k=int(cell)
        u=self.grid[k]+(self.grid[k+1]-self.grid[k])*(cell-k)
        return row*self.seconds+u*60/(PULSE*self.bpm)

    def export(self,name):
        return dict(bpm=self.bpm,genre=STYLES[name],meter=self.metre,beats=self.beats,
                    grid=list(self.grid))


def groups(marks):
    values=[]
    for i,(lo,hi) in enumerate(zip(marks,(*marks[1:],16))):
        values.extend(i*PULSE+j*PULSE//(hi-lo) for j in range(hi-lo))
    return tuple(values)+(len(marks)*PULSE,)


@lru_cache(None)
def clock(name):
    if name in ('album','butter'):
        return Clock(124 if name=='album' else 180,'3/4',3,WALTZ,groups(WALTZ))
    if name=='watch':
        return Clock(110,'5/4',5,FIVE,groups(FIVE))
    score=SCORE.get(name)
    bpm=score.bpm if score else LOOP_BPM[name]
    if name in TRIPLETS:
        grid=tuple(i*PULSE+t for i,g in enumerate(TRIPLETS[name]) for t in (0,*g))+(4*PULSE,)
        slow=name in ('reverse','rewind')
        return Clock(bpm,'12/8' if slow else '6/8',4 if slow else 2,FOUR,grid)
    swing=BANDS[score.style].swing if score else 0
    grid=tuple(round(position(t,swing)*PULSE/4,4) for t in range(17))
    duple=name in SIMPLE_TWO
    return Clock(bpm,'2/4' if duple else '4/4',2 if duple else 4,FOUR,grid)
