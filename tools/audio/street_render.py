"""Render the commission pieces offline. The player only needs Opus and note times."""
from functools import lru_cache
import argparse
from multiprocessing import Pool
import numpy as np

from engine import (PATCHES, RATE, ROOT, TAU, drum, encode, env, filter_audio, hz,
                    mode, noise, played, room, time)
from street_band import BANDS, SCORE, compose, position


# The three mallet voices have different bar overtones, hammer transients,
# damping and amounts of inharmonicity. Strings also ring past note-off.
PLUCK = {
    'kalimba': (.22,.14,.52,[(1,1,1),(2.014,.17,.31),(5.21,.31,.18),(8.91,.18,.09)]),
    'harp': (.36,.18,.65,[(1,1,1),(2.001,.40,.63),(3.006,.35,.32),(5.01,.19,.24)]),
    'marimba': (.16,.14,.25,[(1,1,1),(4.01,.45,.20),(9.8,.19,.095)]),
    'vibes': (.61,.29,.54,[(1,1,1),(3.99,.32,.22),(10.0,.12,.12)]),
    'zither': (.30,.11,.47,[(1,1,1),(2,.59,.70),(3.013,.33,.49),(4.02,.5,.23),(6.01,.27,.14)]),
    'pizz': (.115,.09,.23,[(1,1,1),(2,.72,.64),(3,.43,.58),(5.02,.37,.23)]),
    'musicbox': (.53,.22,.69,[(1,1,1),(2.006,.24,.37),(5.42,.26,.14),(9.18,.08,.27)]),
    'glass': (.34,.21,.52,[(1,1,1),(2.74,.15,.42),(5.402,.29,.36),(1.005,.43,.63)]),
    'clav': (.115,.06,.10,[(1,.75,1),(2,.81,.67),(3,.48,.71),(5,.65,.31),(7,.44,.24)]),
}
# attack, vibrato depth (cycles per cycle), relative amplitudes and breath
WINDS = {
    'bamboo': (.019,.006,[1,.31,.15,.06],.079),
    'flute': (.029,.004,[1,.16,.08,.02],.053),
    'piccolo': (.011,.003,[1,.21,.03],.026),
    'whistle': (.026,.008,[1,.032,.01],.036),
    'clarinet': (.017,.003,[1,.062,.61,.047,.22,.039,.15],.029),
    'bassoon': (.018,.003,[.82,.58,.79,.35,.22,.18,.17,.08],.032),
    'sax': (.024,.007,[.98,.71,.40,.22,.28,.12,.15,.051,.069],.061),
    'trumpet': (.013,.005,[.82,.89,.61,.39,.25,.19,.13,.15,.09,.04],.02),
    'brass': (.019,.003,[1,.94,.65,.42,.16,.11,.097,.05],.013),
    'reed': (.012,.004,[1,.11,.43,.41,.29,.051,.19,.13,.19],.036),
    'accordion': (.014,.002,[1,.56,.39,.16,.09,.14,.11,.07],.019),
    'cello': (.041,.006,[.69,.97,.56,.46,.38,.24,.16,.12,.17,.08,.09],.04),
    'choir': (.064,.005,[1,.75,.31,.08,.025,.04,.06,.08],.03),
    'strings': (.048,.005,[1,.72,.53,.31,.19,.17,.12,.17,.08,.044,.048],.045),
}


def level(x):
    rms=np.mean(x[:min(len(x),9600)]**2)**.5
    return (x/max(.0001,rms,np.abs(x).max()*.17)).astype('float32')


@lru_cache(maxsize=350)
def synth(inst,pitch,nominal):
    gate=nominal/1000
    f=hz(pitch)
    rng=np.random.default_rng(301+pitch)
    tail=.09
    if inst in PLUCK:
        decay,release,tail=PLUCK[inst][:3]
        t=time(gate+tail)
        partials=[h for h in PLUCK[inst][3] if f*h[0]<13500]
        x=mode(t,f,decay,partials)
        if inst=='vibes':
            x*=.90+.1*np.cos(TAU*4.82*t)
        amount=.16 if inst in ('pizz','clav','zither') else .069
        x+=amount*noise(t,700,6700,rng)*np.exp(-t/.007)
        x*=(1-np.exp(-t/.0016))*np.exp(-np.maximum(0,t-gate)/release)
    elif inst in WINDS:
        a,v,amps,air=WINDS[inst]
        tail=.20 if inst in ('cello','strings','choir') else .118
        t=time(gate+tail)
        # Let sustained notes blossom after the tongued attack. Short answers
        # should sound clean, without the same exaggerated scoop on every hit.
        entry=min(1,gate/.34)
        vibrato=v*np.clip((t-.07)/.24,0,1)*np.sin(TAU*(4.85+(pitch%5)*.17)*t)
        scoop=entry*(.056 if inst in ('sax','whistle','brass') else .018)*np.exp(-t/.023)
        phase=np.cumsum(1+vibrato-scoop)*(TAU*f/RATE)
        x=np.sin(phase)*amps[0]
        body=env(t,a*1.43,.139,.73)
        for k,gain in enumerate(amps[1:],2):
            if f*k<12000:
                x+=gain*np.sin(k*phase+.14*k*k)*body
        if inst in ('accordion','choir','brass','strings'):
            for cents in [-8,9]:
                p=phase*2**(cents/1200)
                x+=.34*np.sin(p)+.14*np.sin(2*p+.2)
        x+=air*noise(t,610,6210,rng)*(.42+.92*np.exp(-t/.046))
        x*=env(t,min(a,gate*.24),.25,.70)
        if gate>.38:
            x*=1+.105*np.sin(np.pi*np.minimum(1,t/gate))
    else:
        if inst=='pad':tail=.37
        t=time(gate+tail)
        p=TAU*t*f
        if inst=='organ':
            x=np.sin(p)+.57*np.sin(2*p)+.36*np.sin(3*p)+.19*np.sin(6*p)
            x*=env(t,.003,.032,.69)*(.93+.07*np.cos(36*t))
        elif inst in ('acid','rubber','sub','reese'):
            p+=.23*(1-np.exp(-t/.008))
            d=np.exp(-t/.088)
            if inst=='acid':
                x=np.tanh((1.74+d)*np.sin(p+1.18*d*np.sin(3*p))+.37*np.sin(2*p))
            elif inst=='rubber':
                x=np.sin(p+1.69*d*np.sin(p))+.21*np.sin(3*p)*d
            elif inst=='sub':
                x=np.sin(p)+(.27+.19*d)*np.sin(2*p)+.15*np.sin(3*p)*d
            else:
                x=np.sin(p)+.51*np.sin(2.009*p)+.46*np.sin(1.99*p)+.38*np.sin(3*p)
                x=np.tanh(1.71*x)
            x*=env(t,.003,.146,.49)
        elif inst=='fm':
            x=np.sin(p+(.23+1.27*np.exp(-t/.09))*np.sin(2.003*p))
            x*=env(t,.002,.108,.33)
        elif inst=='pad':
            x=np.sin(p)+.46*np.sin(2.013*p)+.31*np.sin(2.997*p+.4)+.42*np.sin(1.006*p+1)
            x*=env(t,.159,.57,.71)
        else:
            assert inst in ('square','pulse','saw','power')
            x=np.zeros_like(t)
            for k in range(1,min(16,int(9200/f))+1):
                if inst=='square' and k%2==0:continue
                a=1./k
                if inst=='pulse':a*=np.sin(.26*np.pi*k)
                x+=a*np.sin(p*k)
                if inst in ('saw','power'):
                    x+=a*.52*np.sin(p*k*1.007+.62)
                    x+=a*.43*np.sin(p*k*.994-.82)
            if inst=='power':
                x=filter_audio(np.tanh(1.77*x),3950)
                x*=env(t,.003,.103,.49)
            else:
                x*=env(t,.003,.148,.49)
    x*=np.cos(np.clip((t-gate)/tail,0,1)*np.pi/2)**2
    return level(x)


@lru_cache(maxsize=168)
def kit(name,inst,rr):
    rng=np.random.default_rng(53+rr)
    electronic=name in ('dance','break','chip','steel')
    soft=name in ('jazz','wood','soft','lofi')
    if inst=='lift':
        t=time(.435)
        return level(noise(t,820,9600,rng)*np.sin(np.pi*t/.435)**2*t)
    if inst=='bloom':
        return drum('crash_crash',1,1)
    if inst in ('brush','shake'):
        t=time(.21)
        hiss=noise(t,3350+rr*620,10250,rng)
        return level(hiss*(env(t,.009,.044) if inst=='brush' else env(t,.002,.022)))
    if inst=='tick' or inst=='rim' and name in ('wood','skin','chip','steel'):
        t=time(.127)
        f=792 if inst=='tick' else 560
        x=mode(t,f+rr*14,.031,[(1,1,1),(1.45,.34,.83),(2.81,.59,.67)])
        return level(x*env(t,.0006,.045))
    if electronic:
        if inst=='kick':
            t=time(.35)
            f={'dance':51,'break':58,'chip':70,'steel':46}[name]
            x=np.sin(TAU*(f*t+1.33*(1-np.exp(-69*t))))
            x+=.26*noise(t,1240,5940,rng)*np.exp(-t/.007)
            x=np.tanh(1.72*x)*env(t,.001,.106 if name=='dance' else .075)
        elif inst in ('snare','rim'):
            t=time(.28)
            x=noise(t,1050,8400,rng)*env(t,.0005,.063 if name=='dance' else .049)
            x+=1.02*np.sin(TAU*(194*t-.65*np.exp(-81*t)))*env(t,.001,.044)
            if name=='dance':
                for dt in (.011,.022):
                    x+=np.where(t>=dt,noise(t,910,4300,rng)*env(np.maximum(0,t-dt),.001,.035),0)
            if inst=='rim':x*=np.exp(-t/.036)
        elif inst in ('tom','floor'):
            t=time(.32)
            x=np.sin(TAU*((128 if inst=='tom' else 84)*t-.38*np.exp(-34*t)))*env(t,.001,.074)
        else:
            t=time(.28)
            x=noise(t,6750+rr*430,15100,rng)*env(t,.001,.024 if inst=='hat' else .071)
            if name=='steel':
                x+=.53*np.sin(5110*TAU*t)*env(t,.001,.013)
        return level(x)
    sample,velocity={
        'kick':('kick_snon',2 if soft else 3),
        'snare':('snare_center',12 if name=='rock' else 9),
        'rim':('snare_crossstick',4 if soft else 6),
        'open':('hh_half',1),'hat':('hh_closed',1 if soft else 2),
        'ride':('ride_ride',1),'tom':('htom_center',4),'floor':('ltom_center',4)
    }[inst]
    x=drum(sample,velocity,rr+1)
    if name=='lofi':return filter_audio(x,3550).astype('float32')
    if name=='soft' and inst=='hat':return x*.66
    return x


def render(name):
    song=SCORE[name]
    b=BANDS[song.style]
    plan,events=compose(name)
    step=15/song.bpm
    n=round(len(plan)*16*step*RATE)
    buses={k:np.zeros((n,2),dtype='float32') for k in ['bass','drums','band','front']}
    rand=np.random.default_rng(1492+song.bpm)
    rr={}
    for e in events:
        at=position(e.tick,b.swing)
        start=round((at*step+e.lag)*RATE)
        gate=step*(position(e.tick+e.gate,b.swing)-at)
        key=e.voice
        if e.part=='beat':
            rr[key]=1-rr.get(key,1)
            x=kit(b.kit,key,rr[key])
            bus=buses['drums']
        else:
            if key in PATCHES:
                x=played(key,e.pitch,gate)
            else:
                x=synth(key,e.pitch,round(gate*1000))
            bus=buses['bass' if e.part=='bass' else 'band' if e.part in ('comp','pad') else 'front']
        gain=e.level*rand.uniform(.94,1.06)
        if key in ('pulse','square','power','clarinet','piccolo','saw'):gain*=.82
        out=bus[start:start+len(x)]
        for i,pan in enumerate((-e.pan,e.pan)):
            out[:,i]+=x[:len(out)]*(gain*((1+pan)*.5)**.5)
    # Leave a post-roll for the ambience so the end doesn't bleed into the count-in.
    lead=buses['front']
    for i,amount in enumerate([.112,.064]):
        delay=round(RATE*step*(3+3*i))
        lead[delay:,i]+=lead[:-delay,1-i]*amount
    room_len=.93 if b.kit in ('soft','lofi') else .63
    def space(bus,amount):
        return room(np.pad(bus,((0,RATE),(0,0))),amount,room_len)[:n]
    front=space(lead,.215 if b.kit in ('wood','soft','jazz') else .151)
    band=space(buses['band'],.158)
    if b.kit=='lofi':
        for c in range(2):
            band[:,c]=filter_audio(band[:,c],3950)
            front[:,c]=filter_audio(front[:,c],5200)
    mix=front+band+buses['drums']*.82+buses['bass']*.91
    for i in (0,1):
        mix[:,i]=filter_audio(filter_audio(mix[:,i],31,'highpass'),14900)
    mix=np.tanh(1.57*mix)
    mix[:128]*=np.linspace(0,1,128)[:,None]
    # Keep the taps on the last eighth audible in shorter cadences.
    fade=round(min(.34,step*1.8)*RATE)
    mix[-fade:]*=np.cos(np.linspace(0,np.pi*.5,fade))[:,None]**2
    encode(mix,name,-21.5 if b.kit in ('wood','soft','lofi') else -20.6)
    return name


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('songs',nargs='*')
    parser.add_argument('-j',type=int,default=3)
    args=parser.parse_args()
    ROOT.mkdir(exist_ok=True,parents=True)
    with Pool(args.j) as pool:
        pool.map(render,args.songs or list(SCORE),chunksize=1)
