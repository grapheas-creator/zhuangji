"""Eight circular pieces, sharing their chord sheet with the standalone tunes.

The charted drums have their own kit in render.py. Pitched parts here are
expressed in sixteenths so that entrances, half-bar changes and loop releases
can be tested before a single sample is read.
"""
from dataclasses import dataclass

from harmony import voicings
from playing import bassline, desk, sing, fill_rhythm, required
from songs import song
from street_band import Event


@dataclass(frozen=True)
class Room:
    solo:str
    low:str
    chords:str
    response:str
    pluck:str
    pattern:str
    pulse:str


# Bass and plucked chord figures. Hex positions in a bar, with chord
# voices numbered from the lowest finger. '/' alternates consecutive bars.
ROOMS={
    'title': Room('felt piano felt','upright','rhodes','guitar','harp',
                  '206182a1e0/306281c0','0r8r/0r6f8r'),
    'shop': Room('electric electric alto piano electric alto electric',
                 'bass','rhodes','muted','guitar',
                 '2171a2e0/206291c2','0r6f8rer/0r7f8rbten'),
    'story': Room('folkharp/clarinet','pizzlow','rhodes','guitar','harp',
                  '00316280b1e2/00316280b2e1','0r8f'),
    'report': Room('felt/cello','upright','felt','rhodes','guitar',
                   '204172a1c0e1/204172a1','0r'),
    'night': Room('cello/felt','round','felt','muted','felt',
                  '412180/4182','0r'),
    'cafe': Room('vibes clarinet vibes','upright','tine','pizz','strum',
                 '206181b2/2062c1e0','0r8ref/0r6f8r'),
    'ticket': Room('harmonica violin harmonica','pizzlow','piano','folkharp','strum',
                   '206182a1e0/206281c1','0r8f/0r8ret'),
    'encore': Room('felt oboe viola/felt','cello','rhodes','harp','guitar',
                   '00316281b2e1/00326180b1e2','0r8r/0r8f'),
}


def pair(pattern,j):
    words=pattern.split('/')
    word=words[j%len(words)]
    return {int(n,16):p for n,p in zip(word[::2],word[1::2],strict=True)}


def loop_notes(name,sections,drum_ticks):
    import charts
    from beat_parts import PARTS,events as percussion
    band=ROOMS[name]
    leaders=[]
    for (_,rows),team in zip(sections,band.solo.split(),strict=True):
        team=team.split('/')
        leaders.extend(team[i*len(team)//len(rows)] for i in range(len(rows)))
    bars=song(name)
    assert [(r.section,r.index) for r in bars]==[(s,i) for s,v in sections for i in range(len(v))],name
    voices=voicings(bars,59 if name in ('shop','cafe','title','ticket') else 57)
    tables=charts.build(name,sections,verbose=False)['notes']
    if name in PARTS:
        # The additional kit only plays in the higher difficulties. Never
        # rely on one of its hits to cover a tap in the story arrangement.
        border=PARTS[name][0]
        need=required(tables[:border])
        rhythm={t for t,_ in percussion(name)}
        for t,d in required(tables[border:]).items():
            if t not in rhythm or d:need[t]=max(need.get(t,0),d)
    else:
        need=required(tables)
    notes=[]
    previous=None
    for i,row in enumerate(bars):
        j=row.index
        label=row.section
        def add(t,voice,p,span,gain,pan,part,lag=0):
            notes.append(Event(16*i+t,voice,p,span,gain,pan,part,lag))
        intensity=1.045 if label in ('hook','finish','reprise','stars','screen') else .96
        sing(row,leaders[i],band.response,add,intensity=intensity)
        low=pair(band.pulse,j)
        if len(row.chords)>1:low[8]='r'
        bare=(label=='porch' and j<2 or label=='sleeve' and j<3 or
              label=='turn' and j==3 or label in ('credits','awning') and j==3)
        if bare:low={t:'r' for t in (0,8) if not t or len(row.chords)>1}
        for n,t in enumerate(sorted(low)):
            current=row.at(t)
            upcoming=row.at(8) if t<8 and len(row.chords)==2 else bars[(i+1)%len(bars)].at(0)
            down=not t or t==8 and len(row.chords)>1
            p=bassline(current,upcoming,previous,low[t],down,name=='shop',
                       39 if name in ('shop','night','cafe','title','report') else 43)
            gap=(sorted(low)+[16])[n+1]-t
            duration=gap*(.90 if gap>=6 else .78)
            gain=.125 if name not in ('story','report','night') else .09
            add(t,desk(band.low,p),p,duration,gain*(1. if down else .76),0,'bass')
            previous=p
        # The instruments on opposite sides never strike full chords
        # together. In the quiet rooms the right hand carries the beat.
        for m,c in enumerate(row.chords):
            at=m*8
            span=16//len(row.chords)
            chord=voices[i][m]
            volume=.044 if name in ('shop','title','cafe','ticket') else .033
            if label=='shutters':volume=.026
            strokes=[(at,span-.8)]
            if name=='shop' and span==16 and not bare:
                strokes=[(0,5.6),(7 if j%2 else 6,1.48),(10,4.1)]
            for off,d in strokes:
                for a,p in enumerate(chord):
                    add(off,desk(band.chords,p),p,d,volume*(.74 if off!=at else 1.),
                        -.39+.093*a,'comp',a*.006)
            if label in ('reprise','screen','stars','finish') and (j>=4 or label=='reprise'):
                for a,p in enumerate((chord[0],chord[-1])):
                    add(at,desk('section',p),p,span-.72,.021 if j>=4 else .012,(-.52,.49)[a],'pad',.012)
        pattern=pair(band.pattern,j)
        if bare:pattern={t:v for t,v in pattern.items() if t in (2,6,10,12)}
        for t,value in pattern.items():
            ch=voices[i][0 if t<8 else -1]
            d=min(3.65,(8 if len(row.chords)>1 and t<8 else 16)-t-.17)
            p=ch[int(value)]
            add(t,desk(band.pluck,p),p,d,.054 if t%4 else .061,.31,'comp')
        if name=='night':
            for t in (0,8):
                add(t,'kick',0,1,.102 if not t else .074,0,'beat')
    missing={k:h for k,h in need.items() if h or k not in drum_ticks}
    # Under dialogue use a real pluck, not a shaker from the play-only kit.
    fill_rhythm(notes,bars,missing,voices,band.pluck,
                'shake' if name not in PARTS else None,.85)
    return notes
