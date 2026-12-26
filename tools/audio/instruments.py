"""A small, offline performance sampler for the shop music and rhythm pieces.

The frozen manifest gives the concert key, measured pitch offset in cents,
original filename and Git blob for each isolated instrument note or drum hit.
The client only gets the stereo render.
"""
from fractions import Fraction
from functools import lru_cache

import numpy as np
from scipy import signal, ndimage
import soundfile as sf

from engine import RATE, hz, filter_audio
from fetch import ENSEMBLES, CACHE


PITCHED = {}
HITS = {}
for library in ENSEMBLES.values():
    for voice, rows in library['patches'].items():
        mapping = {key: cents for key, cents, _, _ in rows}
        (HITS if 0 in mapping else PITCHED)[voice] = mapping

# A different take for the tongue or bow attack, followed by a held note
# for longer durations. Never speed a long bow envelope into a short stab.
SHORT = {
    'violin':'stviolin','section':'spicc','viola':'spicviola','cello':'spiccello',
    'erhu':'sterhu','bassoon':'stbassoon','clarinet':'stclar','oboe':'stoboe',
    'flute':'stflute','trombone':'stbone','horn':'sthorn','tuba':'sttuba',
    'trumpet':'sttrumpet','tenor':'tenorst',
}
BOW = {'violin','viola','cello','section','erhu'}
REEDS = {'flute','clarinet','bassoon','oboe','alto','tenor','recorder','soprano',
         'piccolo','saxello','ocarina','harmonica'}
BRASS = {'trumpet','horn','trombone','tuba','muted'}
SUSTAIN = BOW | REEDS | BRASS | {'organ','wine'}
PLUCK = {'harp','folkharp','cembalo','strum','strumb','tranh','electric','bright',
         'hardpick','clav','mbira','kalimba'}
LOW = {'upright','uprightb','pizzlow','cello','spiccello','tuba','sttuba'}
# Gain after near-field normalisation. A bell that carries through the
# other parts needs less level than a bassoon in the same register.
TRIM = {
    'violin':.86, 'erhu':.88, 'trumpet':.81, 'oboe':.83, 'recorder':.91,
    'piccolo':.76, 'soprano':.77, 'saxello':.85, 'clarinet':.93, 'muted':.78,
    'pizz':1.13, 'pizzlow':1.12, 'marimba':1.08, 'balafon':.95, 'vibes':.92,
    'xylophone':.83, 'glock':.67, 'chimes':.75, 'wine':.82, 'clav':.84,
    'kalimba':1.02, 'mbira':1.03, 'trombone':.93, 'harmonica':.91,
}
BRIGHT = {'upright':'uprightb','marimba':'marimbah','vibes':'vibesh','strum':'strumb',
          'electric':'hardpick','alto':'stalto'}
SHORTS = set(SHORT.values())


def _resample(x, scale):
    if abs(scale-1)<.0001:
        return x
    # Band-limited pitch conversion also removes harmonics which would alias
    # when using the top of a sample zone.
    frac = Fraction(float(scale)).limit_denominator(640)
    return signal.resample_poly(x,frac.numerator,frac.denominator).astype('float32')


@lru_cache(maxsize=84)
def _source(name, key):
    with sf.SoundFile(CACHE/f'studio_{name}_{key}.wav') as src:
        data = src.read(frames=src.samplerate*4,always_2d=True,dtype='float32')
        mono = data.mean(axis=1)
        if np.std(mono) < .44*np.std(data):
            mono = data[:,0]
        x = _resample(mono, RATE/src.samplerate)
    # Pick the body of a slow swell but keep the stick/pick noise of a
    # percussive note. Use a short RMS envelope so room hiss cannot start it.
    env = np.sqrt(np.maximum(0,ndimage.uniform_filter1d(x[:RATE]**2,144)))
    env /= max(.00001,env.max())
    if name in {'framed','frameh','shaker','shakerb'}:
        onset = np.argmax(env>.51)-int(RATE*.005)
    elif name in BOW or name=='wine':
        onset = np.argmax(env>.47)-int(RATE*.023)
    elif name in BRASS or name in REEDS:
        onset = np.argmax(env>.29)-int(RATE*.010)
    elif name in SHORTS:
        onset = min(np.argmax(env>.39)-350,np.argmax(env>.18))
    else:
        onset = np.argmax(env>.095)-120
    if name in PITCHED:
        # A scrape of bow or contact noise can precede the pitched sound.
        onset = max(onset,np.argmax(env>.43)-int(RATE*.018))
    return x[max(0,int(onset)):].copy()


def _level(x, seconds=.16, limit=6.2):
    power = np.mean(x[:round(RATE*seconds)]**2)**.5
    return (x/max(power,np.abs(x).max()/limit,.00001)).astype('float32')


def _finish(x, offset):
    n = len(x)-offset
    x[offset:] *= np.cos(np.linspace(0,np.pi*.5,n,dtype='float32'))**2


def source_key(name,key,alternate=False):
    zone = PITCHED[name]
    closest = sorted(zone,key=lambda k:abs(k-key))
    # Repeated attacks can take the neighbouring recording when the source
    # zones overlap. Avoid stretching either player into a different register.
    if alternate and len(closest)>1 and abs(closest[1]-key)<=2:
        return closest[1]
    return closest[0]


@lru_cache(maxsize=272)
def keyed(name, key, alternate=False):
    source = source_key(name,key,alternate)
    offset = (source-key)+PITCHED[name][source]*.01
    x = _resample(_source(name,source),2**(offset/12))
    lo = max(29,min(330,hz(key)*.54))
    hi = 4800 if name in LOW else 13600 if name in PLUCK else 11300
    if name in ('muted','oboe','trumpet','sttrumpet','piccolo','soprano','clav'):
        hi = 7600
    elif name=='harmonica':
        # Tame the close recorder's reed hiss without darkening the rest
        # of the ensemble, especially the shaker on the opposite side.
        hi = 4210
    x = filter_audio(x,(lo,hi),'bandpass').astype('float32')
    # Bow tones use a short, shaped opening. Keep the little natural
    # variations in the following sustain and soften large crescendos.
    if name in SUSTAIN:
        rms = np.sqrt(np.maximum(0,ndimage.uniform_filter1d(x**2,6000)))
        ref = np.percentile(rms[:RATE],75)
        x *= (ref/np.maximum(rms,max(.00001,ref*.46)))**.62
    attack = .019 if name in BOW or name=='wine' else .006 if name in SUSTAIN else .001
    a = min(len(x),round(RATE*attack))
    x[:a] *= np.sin(np.linspace(0,np.pi*.5,a))**2
    return _level(x, .105 if name in SHORTS else .184)


def articulation(name,key,gate,accent):
    patch = name
    if name in SHORT and gate < (.30 if name in BOW else .204):
        patch = SHORT[name]
        if patch=='stflute' and key<66:patch=name
    elif name in BRIGHT and accent>.56:
        patch = BRIGHT[name]
    if name=='pizz' and key<54:
        patch = 'pizzlow'
    if name=='horn' and key>64:
        patch='sthorn' if gate<.36 else 'trombone'
    return patch


def perform(name, key, gate, accent=0., damp=False, take=0):
    """Concert pitches in, a mono performance with a free release tail out."""
    patch = articulation(name,key,gate,accent)
    alternate = take%4 in (1,2) and (patch in SHORTS or patch in PLUCK or
                                      patch in {'pizz','pizzlow','upright','marimba'})
    x = keyed(patch,int(key),alternate)
    if damp:
        release = .041
    elif patch in SHORTS:
        release = .065
    elif name in BOW:
        release = .153
    elif name in LOW:
        release = .078
    elif name in PLUCK:
        release = .179 if name in {'harp','tranh','folkharp'} else .108
    elif name in ('glock','wine','vibes','chimes'):
        release = .265
    else:
        release = .092
    stop = min(len(x)-96, round(RATE*gate))
    y = x[:stop+round(RATE*release)].copy()
    _finish(y,min(stop,len(y)-min(len(y)//4,round(RATE*.018))))
    if damp:
        y *= np.exp(-np.arange(len(y))/(RATE*.079))
    elif patch in SUSTAIN and gate>.33:
        # Shape the end of the breath (or bow) separately from its attack.
        t=np.clip(np.arange(len(y),dtype='float32') / (RATE*gate),0,1)
        y *= 1+(.10+.045*accent)*np.sin(np.pi*t)-.14*t**3
    scale = TRIM.get(name,1.)
    if patch=='harmonica':scale *= .82
    if patch in SHORTS:scale *= 1.055
    if patch in {'marimbah','vibesh','stalto','strumb'}:scale *= .90
    return y * scale


@lru_cache(maxsize=96)
def strike(name, take=0):
    key = take % len(HITS[name])
    lo = 35 if name in {'orcbass','framed','cajon','tomlo','gong'} else 91
    length = {'gong':1.62,'tambar':.84,'orcbass':.76,'triangle':.71,
              'claps':.29,'shaker':.154,'shakerb':.16,'guiro':.24}.get(name,.42)
    x = _source(name,key)[:round(RATE*length)]
    x = filter_audio(x,(lo,13400),'bandpass')
    x[:32] *= np.linspace(0,1,32)
    _finish(x,round(len(x)*.47))
    return _level(x,.073,7.)
