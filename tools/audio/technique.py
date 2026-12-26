"""Interactive parts for the three upper charts.

The old performance is also used by the arranger when orchestrating an
accent. Work on a copy here to avoid changing the music under our fingers.
Packed move: 8 * position + 4 * lane + 1 (flick), 2 (lift) or 3 (cross).
Only the start of the two-note cross needs a flag. Pairs stay in one row.
"""
from bisect import bisect_left, insort
from collections import Counter, defaultdict
from itertools import pairwise
import beat_parts
from meter import clock

FLICK, LIFT, CROSS = 1, 2, 3


def accents(song, tier):
    """The pitched lines, traps and pickups audible at this level."""
    import render
    from street_band import compose
    out = defaultdict(set)
    if song in render.PIECES:
        _, strokes, events = render.performance(song)
        for t, name, *_, lag in strokes:
            if abs(lag)<.17*clock(song).time(1):
                out[t].update(('beat', name))
    else:
        _, events = compose(song)
    for e in events:
        if not e.lag:
            out[e.tick].update((e.part, e.voice))
    if song in beat_parts.PARTS and tier>=beat_parts.PARTS[song][0]:
        for t, voice in beat_parts.events(song):
            out[t].update(('beat', voice))
    return out


def shape(song, tier, codes):
    meter = clock(song)
    voices = accents(song, tier)
    stamps = [meter.time(i) for i in range((codes[-1]//512+1)*16+1)]
    at = stamps.__getitem__
    notes = [(n//32, n>>4&1, n&15) for n in codes]
    last = notes[-1][0]
    # One-handed intermediate phrases and safe rests after holds. On the
    # hardest chart two fingers still suffice, even in the fastest fills.
    rest = [None, .232, .180, .139][tier]
    marked = {}
    locked = set()
    group = Counter(t for t,_,_ in notes)

    def emphasis(t):
        v = voices[t]
        return (7*('lead' in v) + 4*('answer' in v) + 2*('beat' in v)
                + 5*bool(v & {'kick','snare','rim','bloom','lift','floor','tom'})
                + 2*('bass' in v) + 2*(t%16 in meter.marks))

    def spaces(t,h):
        n = bisect_left(notes, (t,))
        before = min((at(t)-at(x+d) for x,k,d in notes[max(n-20,0):n]
                      if k==h or h is None), default=9.)
        after = min((at(x)-at(t) for x,k,d in notes[n:n+20]
                     if k==h or h is None), default=9.)
        return before,after

    # Draw a diagonal on a call-and-answer pair before filling in the kit.
    # Two unoccupied lanes at the entrance and exit are essential.
    if tier==3:
        trips=[]
        for i,((t,h,d),(x,k,z)) in enumerate(pairwise(notes)):
            if t<32 or t//16!=x//16 or h==k or d or z or group[t]+group[x]!=2:
                continue
            dt=at(x)-at(t)
            if not .175<=dt<=.53:continue
            if any(at(t)-at(y+r)<.128 for y,_,r in notes[max(0,i-18):i]):continue
            if i+2<len(notes) and at(notes[i+2][0])-at(x)<.140:continue
            weight=emphasis(t)+emphasis(x)+5*(t%16>=6)-int(abs(.30-dt)*40)
            trips.append((weight,t,x,h))
        prev=-10.
        next_hand=0
        # Prefer the melodic answer, alternate slide directions where possible.
        for a in range(32,last+1,32):
            options=[(w+5*(h==next_hand),t,x,h) for w,t,x,h in trips
                     if a<=t<a+32 and at(t)-prev>=1.48]
            if not options:continue
            _,t,x,h=max(options)
            marked[t,h]=CROSS
            locked.update(j for j in range(max(0,t-3),min(last+1,x+4))
                          if at(t)-.14<at(j)<at(x)+.14)
            prev=at(x)
            next_hand=1-h

    # Leave the first two rows readable. Select syncopations from the actual
    # band and put the second hand on a few strong, separated drum accents.
    added=0
    for start in range(32,last+1,16):
        base=sum(start<=t<start+16 for t,_,_ in notes)
        response=start//16%4==3
        candidates=[]
        for t in range(start,min(last+1,start+16)):
            if not voices.get(t) or t in locked:continue
            # Shakers alone sit low under the lead melody and are easy to miss on a phone.
            if voices[t]<={"beat","shake","shaker"}:continue
            if group[t]:
                if tier==1 or group[t]>1 or t%16 not in meter.marks or emphasis(t)<6:continue
                if any(d for x,_,d in notes if x==t):continue
            if not group[t] and emphasis(t)<2:continue
            weight=emphasis(t) + (4 if not group[t] else -4) + (3 if response and t%16>8 else 0)
            candidates.append((weight,t))
        quota=min(tier+int(response), round(base*[0,.22,.24,.23][tier]+.18*response))
        if not quota:continue
        for _,t in sorted(candidates,reverse=True):
            if group[t] and any(group[x]==2 and abs(at(x)-at(t))<(.91 if tier==2 else .44)
                                for x in range(max(0,t-12),min(last+1,t+13))):continue
            if tier==1 and min(spaces(t,None))<.142:continue
            available=[]
            for h in range(2):
                left,right=spaces(t,h)
                if min(left,right)<rest:continue
                if left>0 and right>0:
                    available.append((min(left,right),left+right,h))
            if not available:continue
            hand=max(available)[2]
            insort(notes,(t,hand,0))
            group[t]+=1
            added+=1
            quota-=1
            if not quota:break
    # A release is played like the end of a note, not a second tap. Leave
    # some plain holds in each song, and keep the first one conventional.
    if tier>=2:
        held=[(t,h,d) for t,h,d in notes if d]
        count=0
        for j,(t,h,d) in enumerate(held):
            if not j or t<32:continue
            if j%4==(3 if tier==3 else 2) and j+1<len(held):continue
            if at(t+d)-at(t)<.26:continue
            marked[t,h]=LIFT
            count+=1
        if not count:
            t,h,_=held[-1]
            marked[t,h]=LIFT

    # An upward flourish at the end of a riff. Never flick into a double,
    # immediately after a release, or so near a slide that the paths cross.
    options=[]
    for i,(t,h,d) in enumerate(notes):
        if t<32 or d or t in locked or group[t]>1:continue
        room=min((at(x)-at(t) for x,k,_ in notes[i+1:i+20] if k==h),default=5.)
        if room<[0,.285,.235,.200][tier]:continue
        if any(at(t)-at(x+r)<.185 for x,k,r in notes[max(i-16,0):i] if k==h):continue
        if any(abs(at(t)-at(x))<.38 for x,h2 in marked if marked[x,h2]==CROSS):continue
        strength=emphasis(t)+int(min(1.,room)*10)+5*(t%16>=8)+3*bool(voices[t]&{'lead','lift','open','snare'})
        options.append((strength,t,h))
    stride=[None,48,32,16][tier]
    prev=-5.
    prev_hand=0
    for first in range(32,last+1,stride):
        hits=[(w+4*(h!=prev_hand),t,h)for w,t,h in options
              if first<=t<first+stride and at(t)-prev>=[0,1.85,1.28,.95][tier]]
        if hits:
            _,t,h=max(hits)
            marked[t,h]=FLICK
            prev,prev_hand=at(t),h

    moves=sorted(t*8+h*4+x for (t,h),x in marked.items())
    assert len(notes)==len(codes)+added
    return [t*32+h*16+d for t,h,d in notes],moves


def playable(song, track):
    """Apply the advanced fingerings to a fresh copy of the four charts."""
    result={**track,'notes':[track['notes'][0]],'moves':[[]]}
    for tier in (1,2,3):
        notes,moves=shape(song,tier,track['notes'][tier])
        result['notes'].append(notes)
        result['moves'].append(moves)
    return result
