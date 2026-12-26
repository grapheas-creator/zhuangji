"""Play just the written melody on one piano for A/B checks, at game tempo."""
import argparse
from pathlib import Path
from multiprocessing import Pool

import numpy as np
import soundfile as sf

from engine import RATE, played
from songs import BOOK, song
from meter import clock


def solo(name):
    bars=song(name)
    meter=clock(name)
    def frame(tick):
        return round(RATE*meter.time(tick))
    pcm=np.zeros(frame(16*len(bars)),dtype='float32')
    for i,bar in enumerate(bars):
        for t,key,d in bar.melody:
            tick=i*16+t
            start=frame(tick)
            span=(frame(tick+d)-start)/RATE
            # A single hand, no left-hand chord, sustain pedal or reverb.
            # Release a little early so a short note doesn't mask its answer.
            gate=max(span*.66,span-.076)
            attack=1. if t in meter.marks else .89
            arc=.92+.17*np.sin(np.pi*(tick%64)/64)
            velocity=attack*arc*(1.04 if d>=4 else .96 if d>=2 else .76)
            y=played('piano',key,gate)
            out=pcm[start:start+len(y)]
            out+=y[:len(out)]*velocity
    pcm[-9600:]*=np.cos(np.linspace(0,np.pi*.5,9600))**2
    pcm*=min(.09/np.std(pcm),.72/np.max(abs(pcm)))
    return pcm


def write(job):
    folder,name=job
    target=folder/(name+'.wav')
    sf.write(target,solo(name),RATE,subtype='FLOAT')
    return target


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('destination',type=Path)
    cli.add_argument('songs',nargs='*')
    args=cli.parse_args()
    args.destination.mkdir(exist_ok=True,parents=True)
    with Pool(3) as pool:
        for path in pool.imap(write,[(args.destination,k) for k in args.songs or BOOK]):
            print(path)
