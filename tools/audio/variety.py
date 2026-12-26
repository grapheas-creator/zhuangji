"""Audit repetition in the rhythm catalogue. Works on local scores and shipped audio.

Check note identity independently of instruments, and compare four-bar windows
of the decoded music at equal beat speed. The latter is a review queue, not a
pass/fail threshold for musical similarity.
"""
import argparse
from collections import defaultdict
from itertools import combinations
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

from engine import ROOT
from arrangement import PIECES
from street_band import compose, SCORE


def written():
    from render import performance
    for name in PIECES:
        n,_,events=performance(name)
        bars=[[] for _ in range(n)]
        for event in events:
            if event.part=='lead':
                bars[event.tick//16].append((event.tick%16,event.pitch,round(event.gate,1)))
        yield name,[tuple(sorted(b)) for b in bars]
    for name in SCORE:
        plan,events=compose(name)
        bars=[[] for _ in plan]
        for event in events:
            if event.part=='lead':
                bars[event.tick//16].append((event.tick%16,event.pitch,round(event.gate,1)))
        yield name,[tuple(sorted(b)) for b in bars]


def phrase(bars):
    # A phrase retains the spacing of attacks and the contour when it
    # is moved to another key, played by another voice, or given new gates.
    notes=[(16*i+t,p) for i,bar in enumerate(bars) for t,p,g in bar]
    if not notes:return ()
    return tuple((t,p-notes[0][1]) for t,p in notes)


def recurring(catalogue,n,melody=True):
    locations=defaultdict(list)
    for name,bars in catalogue.items():
        for i in range(1+len(bars)-n):
            p=phrase(bars[i:i+n])
            if len(p)>=n:
                locations[p if melody else tuple(t for t,_ in p)].append((name,i))
    return [(a,i,b,j) for entries in locations.values() for (a,i),(b,j)
            in combinations(entries,2) if a!=b or j-i>=n]


# A refrain may come back in its own song. An unmarked four-bar copy
# between different songs is worth a review. Record the actual entry points
# (zero based) of deliberate thematic returns so an unrelated copy elsewhere
# still fails the audit. The finale answers the title on guitar in G.
RETURNS = {frozenset({('title',0),('dawn',20)})}


def check_reprises(catalogue):
    shared={frozenset({(a,i),(b,j)}) for a,i,b,j in recurring(catalogue,4) if a!=b}
    if shared != RETURNS:
        raise ValueError('Unexpected or missing cross-song reprise', shared ^ RETURNS)

    def motif(name,start,n):
        return [(16*i+t,p) for i,b in enumerate(catalogue[name][start:start+2])
                for t,p,_ in b][:n]

    # The three-second shot on the wall really is the opening in concert
    # pitch. The clock in Dad's story transposes, keeping its six syllables.
    assert motif('projection',0,5)==motif('title',0,5)
    def contour(name,start,n):
        notes=motif(name,start,n)
        assert len(notes)==n
        return [(t,p-notes[0][1]) for t,p in notes]
    hands=contour('drawer',0,6)
    assert hands==contour('dawn',12,6)
    # The cassette plays the same six pitches with a blues lilt.
    assert contour('rewind',4,6)==[(t,p) for t,(_,p) in zip((0,7,9,16,19,20),hands)]
    assert contour('ticket',0,5)==contour('projection',4,5)


def report(catalogue):
    audit={}
    for label,names in [('all',catalogue),('street',{k:v for k,v in catalogue.items() if k in SCORE})]:
        repeated={k:len(v)-len(set(v)) for k,v in names.items()}
        result=dict(tracks=len(names),bars=sum(map(len,names.values())),
                    duplicate_bars=sum(repeated.values()),by_song=repeated)
        for n in (2,4,8):
            for melody in (True,False):
                matches=recurring(names,n,melody)
                metric=('tune' if melody else 'attacks')+str(n)
                result[metric]=dict(within=sum(a==b for a,i,b,j in matches),
                                    across=sum(a!=b for a,i,b,j in matches))
        audit[label]=result
    return audit


def fingerprint(path,bars):
    # 32 time bins per bar. Timbre, attack energy and chroma are measured
    # on the actual compressed audio, independent of the notation above.
    audio,rate=sf.read(path,dtype='float32',always_2d=True)
    assert rate==48000
    x=signal.resample_poly(audio.mean(axis=1),1,4)
    win=1024
    frame=np.lib.stride_tricks.sliding_window_view(np.pad(x,win//2),win)[::180]
    spectra=np.abs(np.fft.rfft(frame*np.hanning(win).astype('float32'),axis=1)).astype('float32')
    freq=np.fft.rfftfreq(win,1/12000)
    energy=[]
    for l,h in zip((35,105,200,390,760,1530,3120),(105,200,390,760,1530,3120,5890)):
        band=spectra[:,(freq>=l)&(freq<h)]
        energy.append(np.log1p(np.sum(band**2,axis=1)))
    env=np.stack(energy,axis=1)
    chroma=np.zeros((len(frame),12),np.float32)
    # Linear interpolation between neighbouring pitch classes.
    for i in np.flatnonzero((freq>85)&(freq<2200)):
        p=(69+12*np.log2(freq[i]/440))%12
        for m,weight in ((int(p),1-p%1),(int(p)+1,p%1)):
            chroma[:,m%12]+=spectra[:,i]**1.6*weight
    chroma/=np.maximum(chroma.sum(axis=1,keepdims=True),1e-4)
    onset=np.maximum(0,np.diff(env,axis=0,prepend=env[:1]))
    bins=np.minimum(np.arange(len(frame))*bars*32//len(frame),bars*32-1)
    def pool(feature):
        a=np.zeros((bars*32,feature.shape[1]))
        np.add.at(a,bins,feature)
        a/=np.maximum(1,np.bincount(bins)[:,None])
        a=a.reshape((bars,32,-1))
        return a-a.mean(axis=1,keepdims=True)
    return [pool(data) for data in (env,onset,chroma)]


def decoded(catalogue,root):
    labels=[]
    windows=[]
    for name,bars in catalogue.items():
        parts=fingerprint(root/(name+'.ogg'),len(bars))
        for i in range(len(bars)-3):
            labels.append((name,i))
            vec=[]
            for section,weight in zip(parts,(.32,.23,.45)):
                flat=section[i:i+4].ravel()
                vec.append(flat*(weight**.5/max(1e-5,np.linalg.norm(flat))))
            windows.append(np.concatenate(vec))
    matrix=np.stack(windows).astype('float32')
    corr=matrix@matrix.T
    within={}
    across={}
    for m,(a,i) in enumerate(labels):
        for n in range(m+1,len(labels)):
            b,j=labels[n]
            if a==b and i+4>j:continue
            pairs=within if a==b else across
            r=corr[m,n]
            if (a,b) not in pairs or pairs[(a,b)][0]<r:
                pairs[(a,b)]=(float(r),a,i+1,b,j+1)
    return {key:sorted(dic.values(),reverse=True) for key,dic in
            [('within',within),('across',across)]}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--audio',type=Path,default=ROOT)
    parser.add_argument('--scores-only',action='store_true')
    parser.add_argument('--json',type=Path)
    args=parser.parse_args()
    catalogue=dict(written())
    audit=report(catalogue)
    for kind,stat in audit.items():
        print(kind,{k:v for k,v in stat.items() if k!='by_song'})
    for a,i,b,j in recurring(catalogue,4)[:12]:
        print('refrain' if a==b else 'shared four-bar lead',a,i+1,b,j+1)
    if not args.scores_only:
        audit['audio']=decoded(catalogue,args.audio)
        for k,entries in audit['audio'].items():
            print(k,len(entries),'pairs / pieces')
            for r,a,i,b,j in entries[:8]:print(f'{r:.3f}',a,i,b,j)
    if args.json:
        args.json.write_text(json.dumps(audit,indent=2)+'\n')
