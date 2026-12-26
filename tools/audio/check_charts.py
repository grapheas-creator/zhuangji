"""Check note attacks against every instrument without loading the sample library."""
from unittest.mock import patch

import numpy as np

import charts
import render
import beat_parts
import soundfile as sf
from engine import ROOT, RATE, PATCHES
from instruments import PITCHED, HITS, articulation, source_key
from orchestration import PLAYERS, seating, responses, accents
from street_band import SCORE, BANDS, compose, position
from street_render import STAGES, FADERS, CURVES
import street_charts
import variety


def timing(name):
    attacks = set()
    bars = [
        (tag, i, chords.split('/'), melody)
        for tag, section in render.PIECES[name]
        for i, (chords, melody) in enumerate(section)
    ]

    def onset(bus, sound, t, *args):
        tick = t / render.STEP
        # Preserve the small expressive offsets in the original performance.
        if abs(round(tick) - tick) < .17:
            attacks.add(round(tick))

    def blank(*args, **kwargs):
        return np.zeros(4)

    # Let the original arranger schedule bass, percussion, lead and accompaniment.
    # Only the sample readers and the destination mixer are replaced.
    with patch.multiple(render, mix=onset, drum=blank, played=blank, chime=blank,
                        noise=blank, time=blank):
        for bar, (section, i, chords, melody) in enumerate(bars):
            t = bar * 16 * render.STEP
            if section in render.SPARSE:
                render.underscore(None, None, None, t, section, i, chords)
            else:
                render.kit(None, t, section, i)
                following = bars[(bar + 1) % len(bars)][2][0]
                render.bass(None, t, section, i, chords, following)
                render.backing(None, None, t, section, i, chords)
            render.melody(None, None, t, section, i, melody, chords)
    return attacks


def check_percussion(name, bars):
    # A written stroke must also exist in the decoded, shipped track. Check
    # the attack itself, not just the file length or the arrangement.
    pcm, rate = sf.read(ROOT / f"beat-{name}.ogg")
    assert rate == RATE and pcm.shape == (round(bars*16*render.STEP*rate), 2)
    assert np.isfinite(pcm).all() and np.max(abs(pcm)) < .4
    found = set()
    for tick, part in beat_parts.events(name):
        start = round(tick * render.STEP * rate)
        power = np.mean(pcm[start:start+round(.06*rate)]**2)
        if power < .003**2:
            raise ValueError((name, tick, part, "Missing attack"))
        found.add(tick)
    return found


def check_players(name,plan,events):
    """Check placement and sample zones without fetching the recordings."""
    drums = {'shake','ride','rim','brush','tom','lift','bloom','kick','snare',
             'hat','floor','open','tick'} | HITS.keys()
    electronic = {'accordion','acid','bamboo','bit','choir','drive','fm','glass',
                  'grind','metal','musicbox','orbit','pad','pluck','power','pulse',
                  'rave','reese','round','rubber','saw','square','sub','whistle'}
    song=SCORE[name]
    swing=BANDS[song.style].swing
    ticks=len(plan)*16
    assert PLAYERS[name].room in STAGES

    def check_voice(at,voice,key,span):
        assert 0<=at<ticks and 0<key<128 and span>0, (name,at,voice,key)
        if voice in electronic or voice in PATCHES:
            return
        assert voice in PITCHED,(name,voice)
        gate=(position(at+span,swing)-position(at,swing))*15/song.bpm
        for accent in (0.,1.):
            patch=articulation(voice,key,gate,accent)
            distance=abs(source_key(patch,key)-key)
            assert distance<=4,(name,at,patch,key,distance)

    for event,(source,voice,key,_) in zip(events,seating(name,plan,events),strict=True):
        assert event is source,(name,event)
        if event.part=='beat':
            assert voice in drums,(name,voice)
        else:
            check_voice(event.tick,voice,key,event.gate)
    for at,voice,key,span,_,_ in responses(name,plan):
        check_voice(at,voice,key,span)
    for at,voice,_,_ in accents(name,plan):
        assert voice in HITS and 0<=at<ticks,(name,at,voice)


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
        assert track['bars']==len(plan)
        assert plan[track['hook']][0]=='B'
        def at(t):
            return position(t,BANDS[s.style].swing)*15/s.bpm
        for tier,chart in enumerate(track['notes']):
            last=[-1.,-1.]
            for event in chart:
                t,h,n=event//32,event>>4&1,event%16
                assert t in ticks and t%16+n<=16,(name,tier,t)
                assert not n or tier and at(t+n)-at(t)>.27,(name,tier,t)
                previous=max(last) if tier==0 else last[h]
                assert at(t)-previous>=(.364,.268,.210,.158)[tier],(name,tier,t)
                last[h]=at(t+n)
            total+=len(chart)
    return total


if __name__ == '__main__':
    # Short motifs are part of an arrangement. Catch long pasted passages
    # even if the lead was moved to another key or given a different voice.
    repeated=variety.recurring(dict(variety.written()),4)
    if repeated:
        raise ValueError('Repeated four-bar lead (song, zero-based bar)',repeated)
    total = 0
    for name, sections in render.PIECES.items():
        onsets = timing(name)
        track = charts.build(name, sections)
        extra = check_percussion(name, track['bars']) if name in beat_parts.PARTS else set()
        for tier, chart in enumerate(track['notes']):
            if tier == track.get('percussionFrom'):
                assert tier > 0
                onsets |= extra
            missed = [divmod(value // 32, 16) for value in chart if value // 32 not in onsets]
            if missed:
                raise ValueError((name, tier, missed))
            total += len(chart)
    print(total+check_street(), '个落点均与对应档位的原曲或演奏声部相符')
