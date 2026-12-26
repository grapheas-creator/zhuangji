"""Original electronic instruments, dry drum layers and synth production.

No backing loops. The input for each sound is a concert pitch, duration or
stick. Resonances are built from band-limited partials of the written note.
"""
from functools import lru_cache

import numpy as np
from scipy import signal

from engine import RATE, TAU, env, filter_audio, hz, mode, noise, time


TONES={'vowel','reedpop','dew','unison','satin','hollow','bellpop','sub808','wirebass','logbass'}
# Kick root, body decay, tuning of the snare, spread of the clap, sidechain.
KITS={
    'switch':   (52,.090,216,.010,.38),
    'dropzone': (55,.073,211,.009,.36),
    'silent':   (56,.071,235,.006,.31),
    'orbit':    (58,.064,228,.007,.29),
    'tabs':     (48,.123,201,.012,.52),
    'stripes':  (49,.089,242,.009,.29),
    'crease':   (51,.112,200,.014,.48),
    'sunset':   (50,.105,184,.014,.16),
    'dot':      (46,.132,182,.017,.21),
    'reverse':  (48,.115,190,.014,.17),
    'glider':   (49,.099,192,.013,.21),
    'margin':   (52,.115,204,.011,.24),
    'lesson':   (53,.113,233,.009,.13),
    'bleachers':(55,.098,208,.016,.14),
    'chalk':    (58,.085,227,.014,.12),
    'dawn':     (49,.121,199,.012,.16),
    'voucher':  (52,.098,218,.010,.20),
}
BRIGHT={'tabs','silent','switch','dropzone','crease','orbit'}
SMALL={'glider','reverse','sunset','stripes','dot'}


def normal(x,span=.15):
    x[0]=x[-1]=0
    return (x/max(np.std(x[:round(RATE*span)]),np.max(abs(x))*.135,1e-8)).astype('float32')


def bank(p,f,partials,stretch=1.):
    """Additive bank with a guard octave above the last emitted partial."""
    return sum(vol*np.sin((i+1)*p*stretch) for i,vol in enumerate(partials)
               if (i+1)*f*stretch<10300)


def softened(x,amount):
    return signal.resample_poly(np.tanh(signal.resample_poly(x,3,1)*amount),1,3)


@lru_cache(maxsize=192)
def tone(voice,key,ms):
    gate=ms*.001
    bass=voice in ('sub808','logbass','wirebass')
    release={'satin':.255,'unison':.101,'dew':.226,'bellpop':.19,
             'hollow':.087,'vowel':.075}.get(voice,.047 if bass else .069)
    t=time(gate+release)
    f=hz(key)
    p=TAU*f*t
    if bass:
        # Phase settles in the first 12 ms. The bass does not fight a long
        # kick for the downbeat. Let 2f and 3f carry it on a phone.
        p+=.74*(1-np.exp(-t/.009))
        if voice=='sub808':
            x=.96*np.sin(p)+.16*np.sin(2*p)+.046*np.sin(3*p+.16)
            x=softened(x,1.78)
            x+=.115*np.sin(p*2+.24)+.072*np.sin(4*p)*np.exp(-t/.12)
            x*=env(t,.005,.49,.28)
        elif voice=='logbass':
            body=.62*np.exp(-t/.074)+.06
            x=np.sin(p+body*np.sin(1.002*p))+.205*np.sin(2*p)+.12*np.sin(3*p)
            x+=.096*np.sin(6*p+.28)*np.exp(-t/.06)
            x*=env(t,.0018,.155,.095)
        else:
            d=np.exp(-t/.103)
            x=np.sin(p+.64*d*np.sin(2*p))+.31*np.sin(2*p)
            growl=bank(p,f,(.6,.25,.23,.18,.10,.06,.05,.03),1.009)
            growl-=bank(p,f,(.6,.21,.18,.13,.10,.04,.04,.02),.989)
            x=softened(x+(.26+.56*d)*growl,1.72)
            x*=env(t,.0019,.137,.52)
    elif voice in ('vowel','reedpop'):
        # The apparent vowel opens slightly as a note speaks. Keep the
        # formants fixed in Hz when playing across an octave.
        light=voice=='vowel'
        drift=np.sin(t*(TAU*5.15)+.2)*.0027*np.minimum(1,t/.265)
        p+=TAU*f*np.cumsum(drift)/RATE
        p-=TAU*f*.00065*(1-np.exp(-t/.024))
        d=np.exp(-t/(.087 if light else .064))
        first=(670,1130,2610) if light else (535,1780,2350)
        end=(465,1270,2620) if light else (740,1220,2350)
        def bands(freq,peaks):
            return sum(a*np.exp(-((freq-centre)/w)**2)
                       for centre,a,w in zip(peaks,(1.,.72,.43),(233,325,425)))
        x=np.zeros_like(t)
        for h in range(1,min(17,int(7400/f))+1):
            a=bands(h*f,first)
            b=bands(h*f,end)
            amp=(a*d+b*(1-d)+.17)/h**.71
            phi=h*p
            x+=amp*(np.sin(phi)+.24*np.sin(phi*1.0032+.42)+.18*np.sin(phi*.997-.37))
        x+=np.sin(p)*(.67 if light else .43)
        x*=env(t,.009 if light else .004,.157,.46 if light else .62)
    elif voice in ('dew','bellpop','hollow'):
        # A clear onset with a darker pitched body, no constant hiss.
        d=np.exp(-t/(.078 if voice=='dew' else .045))
        if voice=='hollow':
            x=np.sin(p+(.14+.91*d)*np.sin(2*p))+.21*np.sin(2*p)
            x+=.19*np.sin(.997*p+.6)
        elif voice=='dew':
            x=np.sin(p)+.28*np.sin(2.002*p)+.092*np.sin(3*p)
            x+=.43*np.sin(1.005*p+.37)+d*(.31*np.sin(3.01*p)+.15*np.sin(4*p))
        else:
            x=np.sin(p+(.12+.80*d)*np.sin(3.009*p))+.34*np.sin(2.004*p)
            x+=d*(.22*np.sin(p*4.01)+.082*np.sin(6.006*p))
        x*=env(t,.002,.123 if voice=='dew' else .099,.14 if voice=='hollow' else .22)
    else:
        # Refrain lead and a less bright companion pad. Each partial
        # decays at a slightly different rate as the filter closes.
        spread=voice=='unison'
        x=np.zeros_like(t)
        opening=np.exp(-t/.106)
        for h in range(1,min(15,int(8900/f))+1):
            a=h**(-1.13 if spread else -1.53)
            if h>2:a*=.45+.55*opening
            phi=h*p
            x+=a*(np.sin(phi)+.38*np.sin(phi*1.0043+.57)+.42*np.sin(phi*.9959-.7))
            if spread:x+=a*.21*(np.sin(phi*1.009+1.1)+np.sin(phi*.991-1.27))
        x*=env(t,.006 if spread else .029,.256,.64 if spread else .67)
    x*=np.cos(np.clip((t-gate)/release,0,1)*np.pi*.5)**2
    return normal(x)


@lru_cache(maxsize=208)
def drum_layer(name,voice,take):
    hz0,decay,pitch,spread,_=KITS[name]
    hard=name in BRIGHT
    rng=np.random.default_rng(100+take+31*round(hz0)+round(spread*1000))
    if voice=='kick':
        t=time(min(.58,4.5*decay))
        phase=TAU*(hz0*t+.75*(1-np.exp(-168*t))+.90*(1-np.exp(-49*t)))
        x=softened(np.sin(phase)+.16*np.sin(2*phase+.24),1.65)
        x+=noise(t,960,5500,rng)*np.exp(-t/.0057)*(.38 if hard else .23)
        x*=env(t,.00065,decay)
    elif voice=='snare':
        t=time(.31)
        d=1. if hard else .72 if name in SMALL else .86
        x=.83*np.sin(TAU*(t*pitch-.65*np.exp(-t/.008)))*env(t,.0011,.052)
        x+=d*noise(t,1280,10200,rng)*env(t,.00067,.054)
        for i in range(3):
            a=np.maximum(0,t-i*spread)
            clap=noise(t,870,4230,rng)
            x+=clap*env(a,.00043,.012 if i!=2 else .036)*(.71 if hard else .88)
    elif voice=='rim':
        t=time(.184)
        x=mode(t,720+take*15,.029,[(1,.92,1),(1.71,.59,.75),(3.68,.28,.4)])
        x*=env(t,.00043,.044)
        x+=noise(t,1170,8890,rng)*env(t,.0009,.013)*.46
    else:
        assert voice in ('hat','open','ride','shake')
        ring=voice in ('open','ride')
        t=time(.39 if ring else .145)
        x=noise(t,5100+130*take,14200,rng)
        x+=.43*noise(t,3100,6380,rng)
        x+=.34*mode(t,2117+take*50,.029,[(1,1,.91),(2.31,.73,.51),(3.35,.6,.5)])
        x*=env(t,.00052,.063 if ring else .0156)
    x[-320:]*=np.cos(np.linspace(0,np.pi/2,320))**2
    return normal(x,.11)


@lru_cache(maxsize=256)
def double(voice,key,ms):
    """Separate oscillator phases on the sides. Centre survives mono."""
    a=tone(voice,key,ms)
    t=np.arange(len(a))
    return tuple(np.interp(t*(1+d),t,a,right=0).astype('float32') for d in (.0041,-.0035))


def band_hit(name,voice,rr,x):
    if voice not in ('kick','snare','rim','hat','open','ride','shake'):return x
    modern=drum_layer(name,voice,rr)
    if voice=='kick':
        direct,synth=(.31,.97) if name in BRIGHT|SMALL else (.57,.84)
    elif voice=='snare':
        direct,synth=(.28,.91) if name in BRIGHT|SMALL else (.66,.75)
    elif voice=='rim':
        direct,synth=.47,.72
    else:
        direct,synth=.44,.62
    out=np.zeros(max(len(x),len(modern)),dtype='float32')
    out[:len(x)]+=direct*x
    out[:len(modern)]+=synth*modern
    return out


def drop(mix,kicks,meter,name,bar_count):
    """A short breath before the chorus; let the pickup stay on the lead.
    The bass and backing duck at a rate tied to the kick and the tempo.
    """
    sub=mix['bass']
    beat=60/meter.bpm
    depth=KITS[name][-1]
    hang=round(RATE*min(.26,beat*.69))
    t=np.arange(hang)/hang
    pulse=(1-np.exp(-t*110))*(.5+.5*np.cos(np.pi*t**.66))
    duck=np.zeros(len(sub),dtype='float32')
    for frame in kicks:
        region=duck[frame:frame+hang]
        np.maximum(region,pulse[:len(region)],out=region)
    for part,amount in [('pad',1.27),('comp',.86),('bass',1.18),('lead',.21),('answer',.34)]:
        mix[part]*=(1-amount*depth*duck)[:,None]
    # Same notes, now with an actual rest in the arrangement. Keep a dry
    # tap, the sung pickup and the end of the bass on the player's grid.
    for row in bar_count:
        end=round(row*meter.seconds*RATE)
        start=end-round(RATE*beat*(1 if name in BRIGHT else .48))
        if start<0:continue
        x=np.arange(end-start)/(end-start)
        env1=np.clip(x*8,0,1)
        for part,amount in [('bass',.95),('pad',.96),('comp',.49),('drums',.32)]:
            mix[part][start:end]*=(1-amount*env1)[:,None]


def connect(x,voice,delta,gate,hook):
    """Finger slides link two adjacent bass notes; short notes stay dry."""
    width=.034 if voice in ('wirebass','logbass','sub808') else .042
    if abs(delta)>7 or gate<.112 or not delta:return x
    t=np.arange(len(x))/RATE
    cents=-np.minimum(abs(delta),4)*np.sign(delta)*(
        78. if voice=='sub808' else 27. if voice in ('wirebass','logbass') else 9. if hook else 14.)
    drift=cents*np.clip(1-t/width,0,1)**2
    return np.interp(np.cumsum(2**(drift/1200))-1,np.arange(len(x)),x,right=0).astype('float32')


def ornaments(name,plan,meter,put):
    """Play actual drum rudiments and delay throws at the end of phrases.
    Snare rolls answer the kick, short flurries never extend past the cut.
    """
    for row,(s,j,_) in enumerate(plan):
        if row+1==len(plan):break
        def roll(tick,n,span,sound,level,pan):
            start=meter.time(16*row+tick)
            step=(meter.time(16*row+tick+span)-start)/n
            for m in range(n):
                x=drum_layer(name,sound,m%2)
                gain=level*(.53+.52*m/n)
                put('drums',round((start+m*step)*RATE),x,gain,pan*(.4+.6*m/n))
        if name in ('dot','sunset','stripes','reverse') and s not in 'ID':
            if j%4==1:roll(13,3,2,'hat',.029,.43)
            if j%4==3:roll(5,3,2,'hat',.032,-.48)
            if j==6:roll(13,4,2,'hat',.028,.24)
        if name in BRIGHT and s in 'AFV' and j in (1,5):
            roll(10,3,2,'hat',.028,.4)
        upcoming=plan[row+1][0]
        if upcoming in 'BF' and s!=upcoming:
            if name in ('tabs','silent','dropzone','orbit'):
                roll(8,4,4,'snare',.069,-.17)
                roll(12,4 if name=='dropzone' else 6,3,'snare',.082,.17)
            if name=='switch':
                roll(13,3,2,'rim',.07,.23)
            if name=='margin':
                roll(11,3,3,'snare',.052,-.23)
