"""Check note attacks against every instrument without loading the sample library."""
from collections import defaultdict
from itertools import pairwise
import numpy as np

import pop
import charts
import render
import beat_parts
from meter import clock
import soundfile as sf
from engine import ROOT, RATE, PATCHES
from instruments import PITCHED, HITS, articulation, source_key
from orchestration import PLAYERS, seating, accents
from street_band import SCORE, BANDS, compose, position
from street_render import STAGES, FADERS, CURVES
import street_charts
import technique
import variety
from songs import BOOK, song
from expression import MARKS, blocks
from playing import required


def timing(name):
    _,strokes,notes=render.performance(name)
    hits={at for at,*_,late in strokes if abs(late)<.17*clock(name).time(1)}
    return hits | {e.tick for e in notes if abs(e.lag)<.17*clock(name).time(1)}


def check_percussion(name, bars):
    # A written stroke must also exist in the decoded, shipped track. Check
    # the attack itself, not just the file length or the arrangement.
    pcm, rate = sf.read(ROOT / f"beat-{name}.ogg")
    assert rate == RATE and pcm.shape == (round(bars*clock(name).seconds*rate), 2)
    assert np.isfinite(pcm).all() and np.max(abs(pcm)) < .4
    found = set()
    for tick, part in beat_parts.events(name):
        start = round(clock(name).time(tick) * rate)
        power = np.mean(pcm[start:start+round(.06*rate)]**2)
        if power < .003**2:
            raise ValueError((name, tick, part, "Missing attack"))
        found.add(tick)
    return found


def check_players(name,plan,events):
    """Check placement and sample zones without fetching the recordings."""
    drums = {'shake','ride','rim','brush','tom','lift','bloom','kick','snare',
             'hat','floor','open','tick'} | HITS.keys()
    electronic = pop.TONES | {'accordion','acid','bamboo','bit','choir','drive','fm','glass',
                  'grind','metal','musicbox','orbit','pad','pluck','power','pulse',
                  'rave','reese','round','rubber','saw','square','sub','whistle'}
    ticks=len(plan)*16
    loop=name in render.PIECES
    meter=clock(name)
    if not loop:
        assert PLAYERS[name].room in STAGES
    def check_voice(at,voice,key,span):
        assert 0<=at<ticks and 0<key<128 and span>0, (name,at,voice,key)
        if voice in ('drive','power'):
            for patch in (('electric',) if voice=='drive' else ('bright','hardpick')):
                assert abs(source_key(patch,key)-key)<=4,(name,at,patch,key)
            return
        if voice in PATCHES:
            assert min(abs(k-key) for k in PATCHES[voice])<=5,(name,at,voice,key)
            return
        if voice in electronic:return
        assert voice in PITCHED,(name,voice)
        gate=meter.time(at+span)-meter.time(at)
        for accent in (0.,1.):
            patch=articulation(voice,key,gate,accent)
            distance=abs(source_key(patch,key)-key)
            assert distance<=4,(name,at,patch,key,distance)

    if loop:
        players=((e,e.voice,e.pitch,None) for e in events)
    else:
        players=seating(name,plan,events)
    for event,(source,voice,key,_) in zip(events,players,strict=True):
        assert event is source,(name,event)
        if event.part=='beat':
            assert voice in drums,(name,voice)
        else:
            check_voice(event.tick,voice,key,event.gate)
    if loop:return
    for at,voice,_,_ in accents(name,plan):
        assert voice in HITS and 0<=at<ticks,(name,at,voice)


def check_score(name,events,charts):
    bars=song(name)
    assert len(blocks(name))*4==len(bars),name
    heard=defaultdict(float)
    leads=defaultdict(list)
    for e in events:
        if e.part=='beat':continue
        if not e.lag:
            heard[e.tick]=max(heard[e.tick],e.gate)
        i,t=divmod(e.tick,16)
        if e.part=='lead':
            leads[i].append(e)
            if e.voice=='erhu':assert e.pitch>=62,(name,i,t,'below open D')
        elif e.part in ('pad','bass','comp'):
            chord=bars[i].at(t)
            assert e.pitch%12 in (*chord.tones(),chord.bass),(name,i,t,e,chord)
            # A held accompaniment may not bleed into a different change.
            end=min(bars[i].split if len(bars[i].chords)>1 and t<bars[i].split else 16,t+e.gate)
            assert end>=t+e.gate-.01,(name,i,t,e)
    for i,bar in enumerate(bars):
        assert [(e.tick%16,e.pitch) for e in leads[i]]==[(t,p) for t,p,_ in bar.melody],(name,i)
    for e in events:
        if e.part in ('lead','beat'):continue
        for solo in leads[e.tick//16]:
            overlap=min(e.tick+e.gate,solo.tick+solo.gate)-max(e.tick,solo.tick)
            # Allow passing notes. Catch a held minor second or minor ninth.
            if overlap>2.1 and abs(solo.pitch-e.pitch) in (1,13):
                raise ValueError(('Unresolved rub',name,solo,e))
    # A chord or bass may sustain the press while the solo takes a breath.
    for t,d in required(charts).items():
        if d:
            assert heard[t]+.7>=d,(name,t,d,heard[t])
    for a,b in pairwise(e for e in events if e.part=='lead'):
        if abs(b.pitch-a.pitch)>7 and b.tick-a.tick-a.gate<2:
            # The high sixth after the reprise is the apex of the entire finale.
            assert (name,b.tick,b.pitch)==('dawn',24*16+8,76),(name,a,b)


def check_playable(name, source):
    """Validate the authored notes plus the extra attacks actually shipped."""
    result=technique.playable(name,source)
    assert result['notes'][0]==source['notes'][0] and not result['moves'][0]
    at=clock(name).time
    for tier in (1,2,3):
        chart=result['notes'][tier]
        original=set(source['notes'][tier])
        assert original<=set(chart)
        voices=technique.accents(name,tier)
        last=[-1.,-1.]
        notes=[(v//32,v>>4&1,v&15) for v in chart]
        special={(v//8,v>>2&1):v&3 for v in result['moves'][tier]}
        assert set(special.values())==set(range(1,tier+1)),(name,tier)
        assert set(special)<={(t,h) for t,h,d in notes}
        for i,(t,h,d) in enumerate(notes):
            if chart[i] not in original:
                assert voices[t] and not voices[t]<={'beat','shake','shaker'},(name,tier,t)
            assert at(t)-last[h]>=(0,.232,.180,.139)[tier]-1e-6,(name,tier,t,h)
            last[h]=at(t+d)
            move=special.get((t,h))
            if move==technique.CROSS:
                x,k,y=notes[i+1]
                assert h!=k and d==y==0 and (x,k) not in special
                assert t//16==x//16 and .175<=at(x)-at(t)<=.53
            elif move==technique.LIFT:
                assert d and at(t+d)-at(t)>=.26
            elif move==technique.FLICK:
                assert not d
    return sum(map(len,result['notes']))


def check_street():
    total=0
    assert SCORE.keys()==PLAYERS.keys() and FADERS.keys()|CURVES.keys()<=SCORE.keys()
    assert len({band.solo for band in PLAYERS.values()})==len(SCORE)
    for attribute in ('title','chapter','style','a','b'):
        assert len({getattr(s,attribute) for s in SCORE.values()})==len(SCORE),attribute
    for name,s in SCORE.items():
        plan,events=compose(name)
        check_players(name,plan,events)
        ticks={e.tick for e in events if e.lag==0}
        track=street_charts.build(name)
        check_score(name,events,track['notes'])
        assert track['bars']==len(plan)
        assert plan[track['hook']][0]=='B'
        at=clock(name).time
        for tier,chart in enumerate(track['notes']):
            last=[-1.,-1.]
            for event in chart:
                t,h,n=event//32,event>>4&1,event%16
                assert t in ticks and t%16+n<=16,(name,tier,t)
                assert not n or tier and at(t+n)-at(t)>.27,(name,tier,t)
                previous=max(last) if tier==0 else last[h]
                assert at(t)-previous>=(.364,.268,.210,.158)[tier],(name,tier,t)
                last[h]=at(t+n)
        total+=check_playable(name,track)
    return total


if __name__ == '__main__':
    assert BOOK.keys()==MARKS.keys()==(render.PIECES.keys() | SCORE.keys())
    variety.check_reprises(dict(variety.written()))
    total = 0
    for name, sections in render.PIECES.items():
        onsets = timing(name)
        track = charts.build(name, sections)
        events=render.performance(name)[2]
        check_players(name,song(name),events)
        check_score(name,events,track['notes'])
        extra = check_percussion(name, track['bars']) if name in beat_parts.PARTS else set()
        for tier, chart in enumerate(track['notes']):
            if tier == track.get('percussionFrom'):
                assert tier > 0
                onsets |= extra
            missed = [divmod(value // 32, 16) for value in chart if value // 32 not in onsets]
            if missed:
                raise ValueError((name, tier, missed))
        total += check_playable(name,track)
    print(total+check_street(), '个落点均与对应档位的原曲或演奏声部相符')
