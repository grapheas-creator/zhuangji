"""Perform an original lead sheet over the rhythm game's saved hand patterns."""
from collections import defaultdict
from dataclasses import replace
from functools import lru_cache

from harmony import nearest, voicings
from meter import clock, FOUR
from groove import FIGURES, TOUCH, drums, figures
from orchestration import PLAYERS, LINING
from songs import song
from street_band import BANDS, Event, SCORE, length, chart_guide, change_players, notes
from street_sections import CHANGES
from street_charts import chart

# A single transposition per lead, never per note. Keep the sung line clear
# of the left hand. In particular a high wind should not jump octaves in
# the middle of a line, even when the player changes articulation.
CENTRE = {
    'cello':57, 'bassoon':61, 'horn':57, 'trombone':57, 'stbone':58,
    'alto':65, 'tenor':65, 'tine':65, 'guitar':65, 'trumpet':68, 'viola':64,
    'drive':67, 'section':69, 'choir':69, 'piccolo':85, 'whistle':75,
    'soprano':79, 'ocarina':77, 'flute':74, 'bamboo':74, 'recorder':74,
    'erhu':70, 'musicbox':76, 'saxello':71, 'violin':72, 'chimes':77,
    'wine':79, 'xylophone':76, 'glock':86, 'harp':70, 'tranh':69,
    'bit':69, 'pulse':70, 'fm':69, 'orbit':72, 'pizz':67,
}


def transpose(pitches,player,centre=None):
    if not pitches:return 0
    c=centre if centre is not None else CENTRE.get(player,68)
    mid=(min(pitches)+max(pitches))*.5
    return 12*round((c-mid)/12)


def desk(name,key):
    """Hand an occasional outer note to its natural neighbour in the section."""
    if name=='tine':return 'rhodes'
    if name=='electric' and key>84:return 'rhodes'
    if name=='bright' and key>76:return 'electric'
    if name=='section' and key<54:return 'viola'
    if name=='chimes' and key>86:return 'glock'
    if name=='horn' and key>64:return 'trombone' if key<69 else 'trumpet'
    if name=='vibes' and key<55:return 'marimba'
    if name=='piccolo' and key<81:return 'flute'
    if name=='wine' and key<73:return 'vibes'
    if name=='saxello' and key<58:return 'alto'
    if name=='bass' and key>50:return 'upright'
    return name


def sing(bar,player,reply,add,level=1.,intensity=1.,marks=FOUR):
    """Breath at the end of the line, gentle anacrusis, a single foreground."""
    for i,(at,p,d) in enumerate(bar.melody):
        # Do not split held notes at the beat. Short neighbours lead into
        # a stronger landing, with a release before the next pickup.
        connected=i+1<len(bar.melody) and bar.melody[i+1][0]==at+d
        gate=max(.68,d-(.18 if connected else .36 if d<=3 else .48))
        if d>=2 and player in ('erhu','bamboo','violin','flute','section','tenor','alto','cello'):
            gate+=.135 if connected else .064
        if player=='erhu' and connected:
            # Keep bow pressure across a slurred step. Release just ahead
            # of a new separated bow, without two pitches ringing at once.
            gate=d-.029
        weight=(1.07 if d>=4 else .95 if d>=2 else .76)*(.91 if at not in marks else 1.)
        if at>=12 and d<=2:weight*=.92
        if i and abs(p-bar.melody[i-1][1])>=5 and d<=2:weight*=.86
        if p>=77:weight*=.94
        if player in ('violin','erhu','soprano','trumpet','piccolo','flute'):weight*=.93
        if player in ('guitar','rhodes','strum','piano','felt','electric','tine'):weight*=1.12
        add(at,desk(player,p),p,gate,.148*weight*level*intensity,.015,'lead')
    if bar.response:
        shift=transpose([p for t,p,d in bar.response],reply,CENTRE.get(reply,64))
        for at,p,d in bar.response:
            add(at,desk(reply,p+shift),p+shift,d*.87,.077*level,.36,'answer')


def bassline(ch,following,prior,member,down,walk,register):
    base=nearest(ch.bass,register)
    if down:
        if prior is not None:
            opts=[n for n in (base-12,base,base+12) if abs(n-register)<=7]
            base=min(opts,key=lambda n:abs(n-register)*.38+abs(prior-n))
        return base
    if member=='o':
        return base+12 if walk and base<=register+1 else base
    tones=ch.tones()
    if member=='n':
        # An approach is taken from this chord, not an arbitrary half step
        # below the following root sounding over a sustained solo.
        dest=nearest(following.bass,register)
        return min([nearest(pc,dest) for pc in tones[:3]],
                   key=lambda n:abs(n-dest)+.18*abs(n-register)+1.8*(n==dest))
    if member in 'tf':
        return nearest(tones[min(2 if member=='f' else 1,len(tones)-1)],register+3)
    return base


def grips(v,kind,ch,order):
    if kind=='power':
        root=nearest(ch.root,51)
        # The second string follows the chord's fifth, including a
        # diminished fifth under the chromatic bass in 别剪掉笑声.
        return (root,root+(ch.tones()[2]-ch.root)%12)
    if kind=='+':return v
    # Pick the same moving voices a pianist would hold. Octave folding the
    # root and stacking new thirds on it made entire arpeggios jump at once.
    if kind=='o' and v[-1]-v[0]<12 and v[0]+12>v[-1]+1:
        return (v[0]+12,)
    return (v[{'r':0,'t':1,'f':2,'o':2,'s':1}.get(kind,order%3)],)


def required(charts):
    need={}
    for lane in charts:
        for code in lane:
            t=code//32
            need[t]=max(need.get(t,0),code%16)
    return need


def fill_rhythm(events,bars,needed,voices,colour,muted='shake',volume=1.,soft=False):
    """Uncovered taps use a single quiet pluck or shaker, never a second tune.

    Keep a sustained inner voice under long presses where the singer now
    rests. New attacks are drawn only from the documented play pattern.
    """
    durations=defaultdict(float)
    for e in events:
        if not e.lag:
            durations[e.tick]=max(durations[e.tick],e.gate)
    for tick,hold in sorted(needed.items()):
        bar,t=divmod(tick,16)
        sounded=durations[tick]
        if sounded and sounded+.7>=hold:continue
        ch=bars[bar]
        i=0 if t<ch.split else -1
        v=voices[bar][i]
        if muted and not hold and (t%2 or t%4 and (durations[tick-1] or durations[tick+1])):
            events.append(Event(tick,muted,0,1,(.022 if soft else .034)*volume,-.22,'beat'))
            continue
        # A held chord tone resolves into the second half without bleeding
        # through an unrelated bass change.
        end=t+max(hold,1.7)
        if len(ch.chords)==2 and t<ch.split<end:
            end=ch.split
        pitch=v[1 if hold or t%4 else 0 if t==0 else 2]
        events.append(Event(tick,desk(colour,pitch),pitch,end-t,
                            (.044 if sounded else .061)*volume,.31,'comp'))
    events.sort(key=lambda e:e.tick)


def articulate(events,needed,name):
    """Give quiet, exposed rhythmic pickups an attack of their own.
    A reversed cymbal rises after the tap and a held organ has no pick.
    Both need a quiet stick or key at the front. Don't layer loud attacks.
    """
    voices=defaultdict(list)
    for i,e in enumerate(events):
        if e.tick in needed:voices[e.tick].append(i)
    for tick,indices in voices.items():
        if len(indices)!=1:continue
        i=indices[0]
        e=events[i]
        if e.voice=='lift' or e.part=='comp' and e.voice in ('organ','pad','section','satin'):
            if name in ('voucher','menu3','margin'):
                events.append(Event(tick,'piano',e.pitch,1.25,.043,.32,'comp'))
            else:
                events.append(Event(tick,'hat',0,1,.045,-.28,'beat'))
        elif e.part=='beat' and e.voice in ('hat','open'):
            if name in ('orbit','switch','silent','tabs','invite','crease','margin'):
                events[i]=replace(e,level=max(.058 if name in ('silent','orbit') else .044,e.level))
        elif e.part=='comp' and e.voice in ('pulse','clav','square'):
            events[i]=replace(e,level=max(.075 if name=='margin' else .055,e.level))
            if e.voice=='pulse' and name=='crease':
                events.append(Event(tick,'rim',0,1,.03,.42,'beat'))
        elif e.voice=='felt' and name in ('dot','chalk') and e.part=='comp':
            events[i]=replace(e,voice='rhodes' if name=='dot' else 'piano',level=e.level*1.24)
        elif e.part=='comp' and name=='butter' and e.voice=='piano':
            events[i]=replace(e,level=e.level*1.22)
    events.sort(key=lambda e:e.tick)


@lru_cache(None)
def street(name):
    info=SCORE[name]
    plan,guide=chart_guide(name)
    groups=[defaultdict(list) for _ in plan]
    for e in guide:
        groups[e.tick//16][e.tick%16].append(e)
    need=required(chart(name,plan,groups,l) for l in range(4))
    band=PLAYERS[name]
    groove=BANDS[info.style]
    kit=groove.kit
    fast=kit in ('rock','chip','break','dance','steel')
    gentle=kit in ('wood','soft','lofi','jazz')
    bars=song(name)
    assert [(b.section,b.index) for b in bars]==[(s,i) for s,i,_ in plan],name
    by_section=dict(zip(info.form,band.solo.split(),strict=True))
    leaders=[]
    for s,j,_ in plan:
        team=by_section[s].split('/')
        leaders.append(team[j*len(team)//length(s)])
    voices=voicings(bars,59 if gentle or kit=='skin' else 57)
    # Keep the original kit where it still fits the metre. The dance
    # numbers have their own written rhythm sections in groove.py.
    events=[]
    for e in (() if name in FIGURES else guide):
        if e.part!='beat':continue
        section,j,_=plan[e.tick//16]
        small=e.voice in ('hat','ride','brush','shake','tick','open','lift')
        if small and e.tick not in need and e.tick%4 and section in 'DIV':continue
        gain=.9 if small else 1.
        if e.voice in ('snare','rim') and e.tick%4:gain*=.79
        if section in 'ID':gain*=.83
        events.append(replace(e,level=e.level*gain))
    previous=None
    for i,(s,j,_) in enumerate(plan):
        row=bars[i]
        hook=s in 'BF'
        thin=s in 'ID' or s=='V' and j<4
        last=i==len(bars)-1
        flow=.85 if thin else .91 if s=='E' else 1.03 if hook else .98
        switch=int(s in 'BV' or s=='D' and name not in ('watch','steam'))
        instrument=band.comp.split('/')[switch]
        bass=band.bass.split('/')[switch]
        def add(t,player,p,d,gain,pan,role,lag=0.):
            events.append(Event(i*16+t,player,p,d,gain,pan,role,lag))
        form=figures(name,s,j)
        if form:drums(name,s,j,last,add)
        sing(row,leaders[i],band.reply,add,intensity=.94 if thin else 1.,marks=clock(name).marks)
        # Keep rhythmic gestures, not the old pitches. Determine the harmonic
        # span before making any decisions about chord or bass duration.
        line={t for t,g in groups[i].items() if any(e.part=='bass' for e in g)}
        pattern=CHANGES[info.style][6] if change_players(s,j) else groove.line
        members=dict(notes(pattern,j))
        if thin:members={0:'r',8:'f'}
        if thin and gentle and not i:line=set()
        elif (i or not thin) and (kit!='dance' or not line):line.add(0)
        if form:members=form[0];line=set(members)
        if last:line={0}
        if len(row.chords)>1:line.add(row.split)
        line=sorted(line)
        for n,t in enumerate(line):
            ch=row.at(t)
            split=len(row.chords)==2 and t<row.split
            upcoming=row.at(row.split) if split else bars[(i+1)%len(bars)].at(0)
            down=not n or t==row.split and len(row.chords)>1
            p=bassline(ch,upcoming,previous,members.get(t,'r'),down,fast or kit=='live',
                       39 if bass not in ('bassoon','tuba','cello','pizzlow') else 43)
            gap=(line[n+1] if n+1<len(line) else 16)-t
            gate=gap*(.76 if gap<=4 else .9)
            if bass in ('wirebass','logbass','sub808'):
                gate=gap*(.85 if bass=='sub808' else (.56 if t%4 else .82))
            if name=='sunset':gate=gap*(.62 if t in (3,7,11) else .915)
            if name in ('butter','album'):gate=gap*(.49 if not last else .87)
            if name=='bus17':gate=gap*(.91 if hook else .68)
            if last:gate=min(12,gate)
            gain=.129 if bass=='bass' else .115
            if bass in ('wirebass','logbass','sub808'):gain*=1.26 if not thin else 1.07
            if name=='sunset':gain*=1.12
            if name=='bus17' and n and not t%4:gain*=1.18
            add(t,desk(bass,p),p,gate,gain*flow*(1 if down else .73),0,'bass')
            previous=p
        rhythm={t for t,g in groups[i].items() if any(e.part=='comp' for e in g)}
        slots=CHANGES[info.style][7] if change_players(s,j) else groove.riff
        pattern=dict(notes(slots,j))
        if form:pattern=form[1];rhythm=set(pattern)
        if last:rhythm={0}
        elif thin and not form:rhythm={t for t in rhythm if t in need or not t%4}
        if len(row.chords)>1:rhythm.add(row.split)
        if not rhythm or (i==0 and not fast and not form):rhythm.add(0)
        rhythm=sorted(rhythm)
        picking=groove.figure=='pick' or instrument in ('folkharp','tranh','harp','mbira')
        if name in ('watch','sunset','sheet','butter','album','rewind','reverse'):picking=False
        for n,t in enumerate(rhythm):
            idx=0 if t<row.split else -1
            v=voices[i][idx]
            ch=row.at(t)
            gap=(rhythm[n+1] if n+1<len(rhythm) else 16)-t
            kind=pattern.get(t,'+')
            if picking and kind=='+':kind='rtft'[n%4]
            if instrument=='power':kind='power'
            elif last or t==row.split and len(row.chords)>1:kind='+'
            elif thin and not form and t and kind=='+':kind='t' if n%2 else 'f'
            elif not form and kind=='+' and n>0 and len(rhythm)>4 and n%2:kind='t'
            keys=grips(v,kind,ch,n)
            if instrument!='power' and ch.quality in ('sus4','sus2','7sus4') and not t and len(row.chords)==2:keys=v
            sustain=.84 if thin or picking else .48 if groove.figure in ('chop','chug') else .78
            gate=max(.79,gap*sustain)
            if picking:gate=min(5.7,gate+1.7)
            if name in ('butter','album'):gate=gap*(.50 if name=='butter' else .72)
            if name in ('dot','margin','switch','tabs','stripes','silent','crease'):
                gate=max(.79,gap*(.47 if not hook else .74))
            if name=='watch':gate=.65*gap
            if name=='bus17':gate=(.965 if hook or thin else .49)*gap
            if bass in ('wirebass','logbass','sub808'):
                gate=gap*(.85 if bass=='sub808' else (.56 if t%4 else .82))
            if name=='sunset':gate=gap*(.88 if t==0 else .61)
            if name=='rewind':gate=min(.64*gap,2.55)
            if last:gate=11.
            if len(row.chords)==2 and t<row.split:gate=min(gate,row.split-t-.12)
            gate=min(gate,15.88-t)
            for m,p in enumerate(keys):
                gain=.041 if len(keys)==3 else .047 if len(keys)==2 else .061
                if instrument in ('clav','square','pulse','power','saw','fm'):gain*=.75
                if hook and instrument=='pad':gain*=1.22
                if instrument in ('satin','dew','bellpop','hollow'):gain*=.92
                if name=='sunset':gain*=1.21 if t%2 else 1.09
                if name in ('album','butter') and t in (5,13):gain*=.74
                if name=='bus17' and t%4==0:gain*=1.23
                pan=-.38+(.13*m if len(keys)>1 else .06*(n%3))
                lag=(.009 if groove.figure in ('strum','roll') else .003)*m
                add(t,desk(instrument,p),p,gate,gain*(1 if not t else .84)*flow,pan,'comp',lag)
        # With a sparse or arpeggiated backing, give the ear a held third.
        # Bring the strings in under the hook, then release the last chord.
        sustained=picking or hook and kit not in ('chip','wood','jazz') or not rhythm[0]==0
        if sustained and name not in ('butter','sunset','rewind'):
            layer=LINING.get(name,'pad') if hook else 'pad'
            for m,ch in enumerate(row.chords):
                k=m*row.split
                v=voices[i][m]
                for side,p in enumerate((v[0],v[1],v[2])):
                    dur=(row.split if len(row.chords)>1 and not m else 16-k)-.65
                    level=.023 if hook else .011
                    if instrument=='pad':continue
                    add(k,desk(layer,p),p,dur,level,(-.61,.62,.23)[side],'pad')
    fill_rhythm(events,bars,need,voices,TOUCH.get(name,'rhodes' if fast else 'felt'),
                'hat' if fast else 'shake',.9 if name in FIGURES else 1.,
                soft=name in ('album','drizzle','glider','watch','sugar','sheet','rewind'))
    articulate(events,need,name)
    return plan,events
