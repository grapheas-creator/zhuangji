"""Review pinned dry takes or an untrusted local candidate without installing it.

This module never downloads or overwrites samples. All clipping tests run on
each original channel, before mono conversion, EQ, normalisation or tuning.
An instrument can produce a noisy attack on purpose. Test the pitched body
separately and do not apply the harmonic test to unpitched percussion.
"""
import argparse
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path

import numpy as np
from scipy import ndimage
import soundfile as sf

from engine import PATCHES, RATE, _resample, hz
from fetch import CACHE, ENSEMBLES, LIBRARIES
from instruments import HITS, PITCHED, SUSTAIN, align


def inventory():
    for library in ENSEMBLES.values():
        for voice, entries in library['patches'].items():
            for key, _, _, _ in entries:
                yield voice, key, CACHE/f'studio_{voice}_{key}.wav'
    for voice, patch in PATCHES.items():
        for key, name in patch.items():
            yield voice, key, CACHE/name
    for i, name in enumerate(LIBRARIES['sfzinstruments/virtuosity_drums']['files']):
        yield 'kit', i, CACHE/name


def density(samples, key):
    """Estimate diffuse noise from the quieter spectral bins, relative to
    note power. Include inharmonic instruments, e.g. struck wooden bars.
    """
    n = min(4096 if hz(key)<230 else 2048, len(samples))
    if n<512:
        return None
    frames = np.lib.stride_tricks.sliding_window_view(samples,n)[::n//2]
    spec = abs(np.fft.rfft(frames*np.hanning(n),axis=1))**2
    frequencies = np.fft.rfftfreq(n,1/RATE)
    air = spec[:,(frequencies>1300)&(frequencies<8500)]
    floor = np.percentile(air,45,axis=1).sum()*air.shape[1]/.60
    return round(float(10*np.log10(1e-14+floor/max(1e-14,spec.sum()))),2)


def impulse(x):
    """Isolated discontinuity vs neighbouring high-frequency energy.
    Take the derivative before windowing. Ignore quiet changes at release.
    """
    d = np.diff(x.astype('float64'), n=4)
    local = np.maximum(0, ndimage.uniform_filter1d(d*d,384))
    peak = max(1e-8, np.max(abs(x)))
    score = abs(d)/np.sqrt(local+(peak*.003)**2)
    i = int(np.argmax(score))
    return round(float(score[i]),2), round(i/RATE,5)


def read_take(path):
    with sf.SoundFile(path) as f:
        if f.samplerate<22050 or f.frames<.02*f.samplerate or f.channels not in (1,2):
            raise ValueError(f'Invalid note format: {path}')
        rate=f.samplerate
        data=f.read(dtype='float32',always_2d=True)
        if len(data)!=f.frames or not np.isfinite(data).all() or np.max(abs(data))<1e-5:
            raise ValueError(f'Invalid note data: {path}')
    # Both +32767 and -32768 are rails on 16-bit PCM.
    clipped=int(np.count_nonzero(abs(data)>=.99995))
    mono=data.mean(axis=1)
    if np.std(mono) < .44*np.std(data):
        mono=data[:,0]
    return _resample(mono[:rate*4], RATE/rate),clipped


def review(entry):
    voice,key,path=entry
    x,rails=read_take(path)
    if voice in PITCHED or voice in HITS:
        x=align(voice,key,x)
    else:
        a=abs(x[:RATE//5])
        x=x[max(0,int(np.argmax(a>=.065*a.max()))-72):]
    if len(x)<.02*RATE or np.max(abs(x[:RATE//3]))<1e-6:
        raise ValueError(f'No usable attack: {path}')
    flags=[]
    hit=voice in HITS or voice=='kit'
    if rails:flags.append('peak')
    spike,at=impulse(x[:int(RATE*(1.8 if voice in SUSTAIN else .7))])
    if spike>14:flags.append('click')
    row=dict(voice=voice,key=key,file=path.name,rails=rails,impulse=spike,
             impulseTime=at,flags=flags)
    if hit:
        return row

    # A natural breath, finger or pick at onset is outside both windows.
    body=x[round(.05*RATE):round(.245*RATE)]
    tail=x[round(.245*RATE):round(.745*RATE)]
    floor=density(body,key)
    late=density(tail,key) if len(tail)>RATE*.08 else None
    if floor is None:
        flags.append('short')
    elif floor>-28:
        flags.append('sustain')
    if late is not None and late>-28 and np.mean(tail**2)>.10*np.mean(body**2):
        flags.append('tail')
    row.update(body=floor,tail=late)
    return row


def audit(workers=3):
    with ProcessPoolExecutor(workers) as pool:
        return list(pool.map(review,inventory(),chunksize=6))


def findings(rows):
    issues=[r for r in rows if r['flags']]
    print(f'{len(rows)} takes checked, {len(issues)} need review',
          dict(Counter(flag for row in issues for flag in row['flags'])))
    for r in issues:
        print(r['voice'],r['key'],','.join(r['flags']),r.get('body'),r.get('tail'),
              'rail samples',r['rails'],'impulse',r['impulse'],'at',r['impulseTime'])
    return issues


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--json',type=Path)
    parser.add_argument('--candidate',metavar=('VOICE','KEY','PATH'),nargs=3)
    args=parser.parse_args()
    if args.candidate:
        name,number,src=args.candidate
        if name not in PITCHED.keys()|HITS.keys()|PATCHES.keys()|{'kit'}:
            parser.error('Unknown instrument')
        results=[review((name,int(number),Path(src)))]
    else:
        results=audit()
    if args.json:
        args.json.write_text(json.dumps(results,indent=2)+'\n')
    if findings(results):
        raise SystemExit(1)
