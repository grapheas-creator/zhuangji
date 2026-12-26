"""Inspect attacks at playable positions in the actual stereo Opus mix.
Measure 18 frequency bands in the mono fold-down, from 7.5 ms before
to 37.5 ms after the game time. A weak value requests a listening check.
"""
import argparse
import collections
import json
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from scipy import ndimage, fft
import soundfile as sf

from beat_parts import PARTS, events
from charts import DEST
from engine import RATE, ROOT
from meter import clock
from orchestration import seating
from playing import required
from render import performance
from street_band import SCORE, compose

hop=120

def measure(y):
    # masked flux in 32 ms overlapping windows, 2.5 ms between measurements
    win=1536; delay=4
    windows=np.lib.stride_tricks.sliding_window_view(np.pad(y,(win//2,win//2)),win)[::hop]
    curve=np.hanning(win).astype('float32')
    output=[]
    for start in range(0,len(windows),2000):
        packet=windows[start:start+2000]
        raw=np.abs(fft.rfft(packet*curve,axis=1)[:,1:321])
        bank=np.maximum(1e-7,np.add.reduceat(raw**2,[0,2,4,6,9,12,15,20,26,33,43,57,74,96,127,165,215,269],axis=1))
        output.append(bank)
    power=np.concatenate(output)
    ref=np.maximum(np.percentile(power,90,axis=0),np.median(power)*.31)
    comp=np.sqrt(power/(ref+.002)+.001)**.65
    change=np.maximum(comp[delay:]-comp[:-delay],0)
    flux=np.pad(np.sqrt(np.sum(change**2,axis=1)),(2,2))
    flux=ndimage.gaussian_filter1d(flux,1.4)
    base=ndimage.maximum_filter1d(flux,size=180)
    med=np.median(base)
    strength=flux/(.42*med+.58*ndimage.uniform_filter1d(base,size=800)+1e-8)
    return strength
def songjob(j):
    root,k,guide=j
    if k in SCORE:
        plan,ev=compose(k)
        voices=collections.defaultdict(list)
        for e,v,p,_ in seating(k,plan,ev):voices[e.tick].append(v)
    else:
        _,strokes,ev=performance(k)
        voices=collections.defaultdict(list)
        for e in ev:voices[e.tick].append(e.voice)
        for at,inst,v,*_ in strokes:voices[at].append(v or inst)
    y,r=sf.read(root/(k+'.ogg'),dtype='float32')
    assert r==RATE
    z=np.mean(y,axis=1)
    tiers=guide['notes']
    cuts=[(range(4),z)]
    if k in PARTS:
        border=PARTS[k][0]
        drum,sr=sf.read(root/f'beat-{k}.ogg',dtype='float32')
        assert sr==RATE and len(drum)==len(z)
        cuts=[(range(border),z),(range(border,4),z+drum.mean(axis=1))]
    result=[]
    for levels,wav in cuts:
        flux=measure(wav)
        req=required([tiers[i]for i in levels])
        for tick,hold in req.items():
            x=clock(k).time(tick)
            index=round(x*RATE/hop)
            a=max(0,index-3);b=min(len(flux),index+16)
            region=flux[a:b]
            if not len(region):raise ValueError((k,tick))
            m=np.argmax(region)
            row=dict(name=k,tick=tick,hold=hold,
                                                tiers=[i for i in levels if any(code//32==tick for code in tiers[i])],
                                                voices=voices[tick].copy(),pos=round(x,4),
                                                strength=round(float(region[m]),4),at=round((a+m-index)*hop*1000/RATE,2))
            if k in PARTS and min(levels)==PARTS[k][0]:
                row['voices']+=['+'+v for t,v in events(k) if t==tick]
            result.append(row)
    return result

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--audio',type=Path,default=ROOT)
    cli.add_argument('--maps',type=Path,default=DEST)
    cli.add_argument('--json',type=Path)
    cli.add_argument('--threshold',type=float,default=.09)
    args=cli.parse_args()
    songs=json.loads(args.maps.read_text().split('window.WCRhythmMaps=')[1].rstrip(';\n'))['songs']
    with Pool(3) as pool:
        jobs=[(args.audio,k,chart) for k,chart in songs.items()]
        result=[r for rows in pool.imap(songjob,jobs) for r in rows]
    if args.json:args.json.write_text(json.dumps(result))
    weak=[x for x in result if x['strength']<args.threshold]
    print(len(result),'positions,',len(weak),'to review')
    for row in sorted(weak,key=lambda r:r['strength']):
        print(row['name'],row['pos'],row['strength'],row['voices'],row['tiers'])
    if weak:raise SystemExit(1)
