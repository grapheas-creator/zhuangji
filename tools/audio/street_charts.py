"""Chart the instruments that are audible in each section of the street pieces.

All times here are in sixteenths. Playback and the same-hand rest check use
the performed (shuffled) time. No holds span chapter cuts.
"""
from collections import defaultdict

from meter import clock

from street_band import SCORE, BANDS, chart_guide, position


# The first release closed on beat two except for the half-time and rain
# endings. Two syncopated pieces anticipate beat three in the listed bars.
# Keep that simple choreography even if the new lead offers a later attack.
EASY_END = {'drizzle':2,'stripes':8,'silent':8,'outtake':8,'lesson':8}
EARLY = {
    'stripes': {'I0','B0','B2','B6','F2','F6'},
    'silent': {'I1','B1','B3','B5','V7','F1','F3','F5'},
}


def chart(name, plan, groups, tier):
    s=SCORE[name]
    band=BANDS[s.style]
    sec=lambda t: position(t,band.swing)*15/s.bpm
    gap=(.365,.269,.211,.159)[tier]
    notes=[]
    last=[-10.,-10.]
    previous=s.bpm%2
    last_pair=-10.
    last_hold=-10.
    for i,(section,j,idx) in enumerate(plan):
        first=i*16
        hook=section in 'BF'
        quiet=section in 'ID'
        end=i==len(plan)-1
        turn=j%4==3
        group=groups[i]
        pattern=(idx+i//4+s.bpm)%4
        early=section+str(j) in EARLY.get(name,())
        def parts(t):
            return {e.part for e in group[t]}
        def voices(t):
            return {e.voice for e in group[t]}
        def weight(t):
            # Keep the backbeat under the thumbs in A, let the lead and
            # its answers take over during the chorus and the break.
            p,v=parts(t),voices(t)
            if tier==0:
                if end or early:
                    second=EASY_END.get(name,4) if end else 4
                    return 20 if t==0 else 12 if t==second else 9 if t==12 else 0
                accent=(4,12,4,12)[pattern]
                return (20 if t==0 else 12 if t==8 else 9 if t==accent else
                        7 if t%4==0 else 4 if t%2==0 else 1)+('lead' in p)
            return (18*(t==0)+3*(t%4==0)+5*('kick' in v)+
                    (4 if hook else 7)*bool(v & {'rim','snare'})+
                    (9 if hook or section=='V' else 6)*('lead' in p)+
                    (5 if section=='D' else 2)*('answer' in p)+
                    (4 if section=='A' else 2)*('bass' in p)+2*('comp' in p)+
                    (4 if turn and t>=12 else 0)+min(3,len(p)))
        ordered=sorted(group,key=lambda t:(-weight(t),t))
        # Quiet bars and the last release get breathing room. Don't force
        # a run through rests merely to reach the nominal number of taps.
        easy=2+int((hook and pattern!=0) or (not quiet and pattern%2) or s.bpm<98)
        if tier==0:
            quota=easy if not end else 2
        elif tier==1:
            quota=5+int(hook or pattern==2)+int(turn)-int(quiet or s.bpm>=144)
        elif tier==2:
            quota=7+int(hook or turn)+int(pattern==3)-int(quiet)
        else:
            quota=len(ordered)
        # Reserve a long melody note (or a bass pedal) on regular cadences.
        sustain={}
        target=None
        if tier and (j%2 or end):
            for t in ordered:
                for e in group[t]:
                    if e.part in ('lead','bass','answer') and e.gate>=3.35:
                        length=min(int(e.gate+.49),16-t,8)
                        if length>=3 and sec(first+t+length)-sec(first+t)>.271:
                            sustain[t]=max(length,sustain.get(t,0))
            if sustain and sec(first)-last_hold>1.38:
                target=max(sustain,key=lambda t:(sustain[t]+int('lead' in parts(t)),weight(t)))
                ordered.remove(target)
                ordered.insert(0,target)
            else:
                sustain.clear()
        chosen=[]
        for t in ordered:
            if len(chosen)>=quota:break
            # In the first two modes both thumbs can rest during a hold.
            if tier<=1:
                if any(abs(sec(first+t)-sec(first+a))<(.365 if tier==0 else .173) for a in chosen):
                    continue
                if target is not None and target<t and sec(first+t)-sec(first+target+sustain[target])<.164:
                    continue
            chosen.append(t)
        # Give big hits to both hands, but never put a double in the middle
        # of a fast alternation. Keep the leading hand tied to the phrasing.
        for ix,t in enumerate(sorted(chosen)):
            x=first+t
            at=sec(x)
            if tier==0 and at-max(last)<gap:continue
            # Clear the upbeat before a two-hand accent on the next bar.
            if tier>=2 and j%2 and not end and sec(first+16)-at<gap:continue
            available=[h for h in (0,1) if at-last[h]>=gap-1e-7]
            if not available:continue
            strong=t%4==0 and bool(voices(t)&{'snare','rim','kick','bloom','ride'})
            double=(tier>=2 and len(available)==2 and strong and t!=target
                    and at-last_pair>=(2.17 if tier==2 else .835)
                    and (t==0 and (tier==3 or j%2==0) or
                         tier==3 and t==(8 if pattern%2 else 12) or
                         tier==2 and turn and t==12))
            if double:
                hands=[0,1]
                last_pair=at
            else:
                hand=1-previous
                if ix==0:hand=(pattern+int(section in 'VF'))%2
                elif tier>0 and 'lead' in parts(t) and 'kick' not in voices(t):
                    pitch=next(e.pitch for e in group[t] if e.part=='lead')
                    if not (ix+pattern)%3:hand=int(pitch>=68)
                hands=[hand if hand in available else available[0]]
            for h in hands:
                hold=0
                if t==target:
                    hold=sustain[t]
                    last_hold=at
                notes.append(x*32+h*16+hold)
                last[h]=sec(x+hold)
                previous=h
    return notes


def build(name):
    s=SCORE[name]
    plan,events=chart_guide(name)
    groups=[defaultdict(list) for _ in plan]
    for e in events:
        groups[e.tick//16][e.tick%16].append(e)
    charts=[chart(name,plan,groups,l) for l in range(4)]
    hook=next(i for i,(section,_,_) in enumerate(plan) if section=='B')
    return dict(title=s.title,**clock(name).export(name),rank=s.rank,hook=hook,
                art=s.art,chapter=s.chapter,bars=len(plan),notes=charts)


def all_songs():
    return {name:build(name) for name in SCORE}
