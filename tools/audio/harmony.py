"""A concert-pitch lead sheet shared by all the instrumental desks.

Write symbols relative to C (or its relative minor Am). A slash is a bass
note, a colon a change halfway through a row. Melody cells
use the 16 stored slots, paired eighths or explicit metrical groups. '.' rests, '-' sustains. Accidentals have their own keys so
the notation remains monospaced. All the music is written in songs.py.
"""
from dataclasses import dataclass
from functools import lru_cache
import itertools
import re

SEMITONES = dict(zip('yx0123456789abcde', (-5,-3,-1,0,2,4,5,7,9,11,12,14,16,17,19,21,23)))
SEMITONES.update(u=1,h=3,w=6,p=8,q=10,r=13,s=15,v=18,z=-4,j=-2,l=-7,k=-8)
QUALITY = {
    '':(0,4,7), 'm':(0,3,7), '5':(0,7), 'dim':(0,3,6),
    'sus2':(0,2,7), 'sus4':(0,5,7), '6':(0,4,7,9), 'm6':(0,3,7,9),
    '7':(0,4,7,10), 'm7':(0,3,7,10), 'maj7':(0,4,7,11), 'm7b5':(0,3,6,10),
    '7sus4':(0,5,7,10), 'add9':(0,4,7,14), 'madd9':(0,3,7,14),
    '9':(0,4,7,10,14), 'm9':(0,3,7,10,14), 'maj9':(0,4,7,11,14),
    '13':(0,4,7,10,21),
}
PITCH = {k:i for i,k in enumerate('C.D.EF.G.A.B') if k!='.'}


def note(key):
    return PITCH[key[0]]+key.count('#')-key.count('b')


def tonic(key):
    return note(key[:-1])+12*(1+int(key[-1]))


def nearest(pc, target):
    return int(pc)+12*round((target-int(pc))/12)


def name(pc,flat=True):
    notes = 'C Db D Eb E F Gb G Ab A Bb B' if flat else 'C C# D D# E F F# G G# A A# B'
    return notes.split()[pc%12]


@dataclass(frozen=True)
class Chord:
    root: int
    bass: int
    quality: str

    def tones(self):
        return tuple((self.root+i)%12 for i in QUALITY[self.quality])

    def label(self,flat=True):
        return name(self.root,flat)+self.quality+('/'+name(self.bass,flat) if self.bass!=self.root else '')


@lru_cache(None)
def chord(key,symbol):
    tag,_,over=symbol.partition('/')
    base,qual=re.fullmatch(r'([A-G][b#]?)(.*)',tag).groups()
    if qual not in QUALITY or (over and not re.fullmatch('[A-G][b#]?',over)):
        raise ValueError(symbol)
    return Chord((key+note(base))%12,(key+note(over or base))%12,qual)


@dataclass(frozen=True)
class Bar:
    section:str
    index:int
    chords:tuple
    melody:tuple
    response:tuple
    split:int=8

    def at(self,t):
        return self.chords[0 if t<self.split else -1]


def line(cell,key):
    if cell=='.':return ()
    groups=tuple(map(len,cell.split('|')))
    cell=cell.replace('|','')
    # Written groups of real beats. 3+3 = two measures of waltz; 3+2
    # is one measure of five. Four triplets spell two 6/8 bars or one
    # 12/8 bar. Sixteen slots remain available for the old hand parts.
    from meter import WALTZ,FIVE
    if groups==(3,3): slots=(*WALTZ,16)
    elif groups==(3,2): slots=(*FIVE,16)
    elif groups==(3,3,3,3): slots=(0,1,3,4,5,7,8,9,11,12,13,15,16)
    elif len(cell) in (8,16): slots=tuple(range(0,17,16//len(cell)))
    else: raise ValueError(f'Invalid rhythm "{cell}"')
    if cell[0]=='-' or '.-' in cell:
        raise ValueError(f'Invalid tie "{cell}"')
    out=[]
    for i,c in enumerate(cell):
        if c in '.-':continue
        j=i+1
        while j<len(cell) and cell[j]=='-':j+=1
        out.append((slots[i],key+SEMITONES[c],slots[j]-slots[i]))
    return tuple(out)


def read(score,key,split=8):
    """The key anchors both staves. An optional third stave answers the lead."""
    bars=[]
    for label,(symbols,melody,*response) in score.items():
        cells=symbols.split()
        answers=response[0].split() if response else ['.']*len(cells)
        for i,(symbol,lead,answer) in enumerate(zip(cells,melody.split(),answers,strict=True)):
            changes=tuple(chord(key,c) for c in symbol.split(':'))
            if len(changes)>2:raise ValueError(symbol)
            bars.append(Bar(label,i,changes,line(lead,key),line(answer,key),split))
    return bars


@lru_cache(None)
def positions(c,centre):
    """Three inner voices, with root supplied by bass. No low seconds."""
    pcs=c.tones()
    if len(pcs)==2:
        first=nearest(c.root,centre-6)
        return (((first,first+7,first+12),0.),)
    # The third and seventh define a seventh chord. The fifth may be left
    # to the bass or tune. In add9 chords keep both third and ninth.
    groups=[(pcs[:3],0.)]
    if len(pcs)==4:
        groups=[((pcs[0],pcs[1],pcs[3]),0.),((pcs[1],pcs[2],pcs[3]),.42)]
    elif len(pcs)==5:
        groups=[((pcs[1],pcs[3],pcs[4]),0.),((pcs[0],pcs[1],pcs[3]),1.6)]
    positions=[]
    for members,penalty in groups:
        octaves=[range(centre-11+(n-centre+11)%12,centre+12,12) for n in members]
        for notes in itertools.product(*octaves):
            v=tuple(sorted(notes))
            if v[-1]-v[0]>16 or v[1]-v[0]<3 or v[2]-v[1]<2:continue
            cost=penalty+.25*abs(sum(v)/3-centre)+.15*abs((v[2]-v[0])-9)
            if v[1]-v[0]<5 and v[0]<52:cost+=1.3
            if v[2]-v[1]==2:cost+=.45
            if v[0]%12==c.bass:cost+=.38
            positions.append((v,cost))
    if not positions:raise ValueError(c)
    return tuple(positions)


def voicings(bars,centre):
    """Minimise each finger's travel over the phrase. Penalise a low minor
    second with a sustained solo and avoid moving all three voices in parallel.
    Cadences are still the written chords, never a best-fit reharmonisation.
    """
    states={(): (0.,())}
    for bar in bars:
        for i,c in enumerate(bar.chords):
            a=i*bar.split
            b=bar.split if not i and len(bar.chords)>1 else 16
            next_states={}
            held=[n for t,n,d in bar.melody if min(t+d,b)-max(t,a)>=3]
            for v,penalty in positions(c,centre):
                penalty+=sum(13. for p in v for q in held if abs(p-q) in (1,13))
                penalty+=sum(.65 for p in v for q in held if p==q)
                def travel(old):
                    steps=[abs(n-m) for n,m in zip(v,old)]
                    return .26*sum(steps)+.6*sum(max(d-4,0)**2 for d in steps)+.6*(0 not in steps)
                best,history=min((val+travel(u),path) for u,(val,path) in states.items())
                next_states[v]=(best+penalty,history+(v,))
            states=next_states
    seq=iter(min(states.values())[1])
    return [tuple(next(seq) for _ in bar.chords) for bar in bars]
