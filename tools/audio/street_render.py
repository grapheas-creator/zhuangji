"""Render the commission pieces offline. The player only needs Opus and note times."""
from functools import lru_cache
import argparse
from multiprocessing import Pool
import numpy as np

from engine import (PATCHES, RATE, ROOT, TAU, drum, encode, env, equalize, filter_audio, hz,
                    mode, noise, played, room, time)
from instruments import HITS, PITCHED, perform, strike
from orchestration import PLAYERS, seating, accents, responses
from street_band import BANDS, SCORE, compose, position


# Synth voices are reserved for electronic parts, a whistle, bellows and air.
# The concert instruments use keyed, articulated recordings in instruments.py.
def level(x):
    rms = np.mean(x[:9600]**2)**.5
    return (x/max(.0001,rms,np.abs(x).max()*.17)).astype('float32')


@lru_cache(maxsize=240)
def synth(inst, pitch, nominal):
    gate = nominal/1000
    f = hz(pitch)
    rng = np.random.default_rng(301+pitch)
    tail = {'pad':.36,'glass':.23,'musicbox':.38,'choir':.26,'pluck':.19,
            'metal':.17,'orbit':.14,'bamboo':.11}.get(inst,.079)
    t = time(gate+tail)
    p = TAU*f*t
    if inst in ('musicbox','glass'):
        if inst=='musicbox':
            x = mode(t,f,.53,[(1,1,1),(2.006,.24,.37),(5.42,.20,.14),(9.18,.06,.27)])
        else:
            x = mode(t,f,.34,[(1,1,1),(2.74,.15,.42),(5.402,.29,.36),(1.005,.43,.63)])
        x += .066*noise(t,700,6700,rng)*np.exp(-t/.007)
        x *= 1-np.exp(-t/.002)
    elif inst in ('whistle','bamboo'):
        breath = noise(t,1100,6700,rng)
        depth = .006 if inst=='bamboo' else .009
        drift = depth*np.minimum(t/.28,1)*np.sin(TAU*(4.9+pitch%4*.21)*t)
        u = np.cumsum(1+drift-.044*np.exp(-t/.032))*TAU*f/RATE
        if inst=='bamboo':
            x = np.sin(u)+.31*np.sin(2*u)+.14*np.sin(3*u)
            x += .108*breath*(.45+np.exp(-t/.045))
        else:
            x = np.sin(u)+.053*np.sin(2*u)+.021*breath
        x *= env(t,.014,.17,.73)
    elif inst=='accordion':
        # Three ranks with a slow musette beat. Short button noise stays dry.
        x = np.zeros_like(t)
        for cents,gain in [(-11,.43),(0,1),(8,.52)]:
            phase = p*2**(cents/1200)
            for j,amp in enumerate((1,.64,.28,.1,.19,.14,.04,.07),1):
                x += gain*amp*np.sin(j*phase+j*.29)
        x *= env(t,.012,.12,.76)*(.96+.11*np.sin(8*t))
        x += .065*noise(t,260,4400,rng)*env(t,.001,.012)
    elif inst=='choir':
        x = np.zeros_like(t)
        for i in range(1,min(26,int(8200/f)+1)):
            gain = .4/i+sum(a*np.exp(-((i*f-centre)/w)**2)
                    for centre,w,a in ((570,155,.66),(1090,191,.33),(2590,310,.14)))
            x += gain*(np.sin(i*p)+.36*np.sin(i*p*1.005+.62)+.43*np.sin(i*p*.992+.88))
        x *= env(t,.067,.92,.79)
    elif inst in ('acid','rubber','sub','reese','round','grind'):
        p += .23*(1-np.exp(-t/.008))
        d = np.exp(-t/.088)
        if inst=='acid':
            x = np.tanh((1.74+d)*np.sin(p+1.18*d*np.sin(3*p))+.37*np.sin(2*p))
        elif inst=='rubber':
            x = np.sin(p+1.69*d*np.sin(p))+.21*np.sin(3*p)*d
        elif inst=='sub':
            x = np.sin(p)+(.33+.17*d)*np.sin(2*p)+.22*np.sin(3*p)*d
        elif inst=='round':
            x = np.tanh(1.7*np.sin(p)+.47*np.sin(2*p)+.32*d*np.sin(4*p))
        elif inst=='grind':
            # A low rotor with a pair of short, non-harmonic sidebands.
            x = np.sin(p)+.26*np.sin(2*p)+.14*np.sin(3*p)
            buzz = np.sin(4*p+.64*np.sin(2.52*p))+.48*np.sin(7*p)
            x = np.tanh(1.7*(x+.28*buzz*(.2+d)))
        else:
            x = np.sin(p)+.51*np.sin(2.009*p)+.46*np.sin(1.99*p)+.38*np.sin(3*p)
            x = np.tanh(1.71*x)
        x *= env(t,.003,.146,.49)
    elif inst in ('fm','metal','pluck'):
        if inst=='fm':
            x = np.sin(p+(.23+1.27*np.exp(-t/.09))*np.sin(2.003*p))
        elif inst=='metal':
            x = np.sin(p+.79*np.exp(-t/.092)*np.sin(3.506*p))
            x += .32*np.sin(p*2.003+.6*np.sin(p*1.503))*np.exp(-t/.106)
        else:
            x = np.sin(p+2.13*np.exp(-t/.049)*np.sin(p))
            x += .43*np.sin(p*1.006+.2)+.12*np.sin(2*p)
        x *= env(t,.002,.111,.17 if inst!='fm' else .34)
    elif inst=='pad':
        x = np.sin(p)+.46*np.sin(2.013*p)+.31*np.sin(2.997*p+.4)+.42*np.sin(1.006*p+1)
        x *= env(t,.159,.57,.71)
    else:
        assert inst in ('square','pulse','bit','saw','orbit','rave'),inst
        x = np.zeros_like(t)
        if inst=='bit':
            p += .68*(1-np.exp(-t/.011))
        for k in range(1,min(15,int(9600/f))+1):
            if inst=='square' and k%2==0:continue
            a = 1/k
            if inst=='pulse':a *= np.sin(.26*np.pi*k)
            if inst=='bit':a *= np.sin((.41+.16*np.sin(23*t))*np.pi*k)
            x += a*np.sin(p*k)
            if inst in ('saw','orbit','rave'):
                x += a*.52*np.sin(p*k*1.007+.62)
                x += a*.43*np.sin(p*k*.994-.82)
                if inst=='orbit':
                    x += a*.34*np.sin(p*k*.988+.17)+a*.28*np.sin(p*k*1.012+1.02)
                if inst=='rave':x += a*.32*np.sin(p*k*.5)
        if inst=='rave':
            x = np.tanh(1.73*x)
        x *= env(t,.003,.148,.49)
    x *= np.cos(np.clip((t-gate)/tail,0,1)*np.pi/2)**2
    return level(x)


@lru_cache(maxsize=136)
def amp(name,key,nominal,take):
    # Parallel direct and cabinet paths. Drive the low strings harder than
    # the top string and preserve the pick transient in both cases.
    inst = ('bright','hardpick')[take%2]
    string = perform(inst,key,nominal/1000,damp=name=='power' and nominal<178)
    dry = filter_audio(string,112,'highpass')
    driven = np.tanh(dry*(1.18 if name=='drive' else 1.71)+.082)-np.tanh(.082)
    cone = filter_audio(driven,(105,4200 if name=='drive' else 3250),'bandpass',3)
    return level(cone+.23*dry)


def voice(name,key,seconds,accent,take,damp=False):
    if name in PITCHED:
        return perform(name,key,seconds,accent,damp,take)
    if name in PATCHES:
        return played(name,key,seconds,damp)
    if name in ('drive','power'):
        return amp(name,key,round(seconds*1000),take%2)
    return synth(name,key,round(seconds*1000))


def bend(x,cents,duration,tail=False):
    """Slide into pitch, or relax it just before a phrase ends."""
    span=min(round(duration*RATE),len(x)//2)
    pos=np.arange(span)
    speed=2**(cents/1200*(1-pos/span)**2)
    # End at the exact original sample so there is no discontinuity.
    read=span-np.cumsum(speed[::-1])[::-1]
    ret=x.copy()
    buf=ret[::-1] if tail else ret
    buf[:span]=np.interp(read,pos,buf[:span],left=0)
    buf[:96]*=np.linspace(0,1,96)
    return ret


def inflect(x,player,key,prev,gate,j,off):
    if gate<.24:
        return x
    if player=='erhu' and prev is not None and 2<=key-prev<=7 and off in (0,4,8):
        return bend(x,-116,.093)
    if player in ('tenor','alto','saxello','harmonica') and gate>.48:
        if j%4==3:
            return bend(x,-68,.116,True)
        if not j%2 and off<=4:
            return bend(x,-56,.068)
    if player in ('drive','bright') and gate>.47 and j%2:
        return bend(x,-142,.106)
    if player in ('tranh','violin') and gate>.54 and not j%2:
        return bend(x,-51,.061)
    return x


def swell(voice,key,gate):
    # A reversed, damped note rising toward the bar line. Fade at the
    # turnaround to leave the live player's attack audible.
    n=round(gate*RATE)
    x=perform(voice,key,gate)[::-1][-n:].copy()
    x*=np.linspace(0,1,len(x),dtype='float32')**1.4
    x[-960:]*=np.linspace(1,0,960)
    return x


@lru_cache(maxsize=168)
def kit(name,inst,rr):
    if inst in HITS:
        return strike(inst,rr)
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
    if name=='steel' and inst in ('snare','hat','open'):
        t=time(.255 if inst=='snare' else .17)
        metal=mode(t,429+34*rr,.068,[(1,.63,1),(2.17,.45,.64),(3.81,.36,.6),
                                     (7.19,.29,.4),(9.44,.32,.68),(13.82,.21,.48)])
        if inst=='snare':
            return level((metal+.52*noise(t,860,7100,rng))*env(t,.0009,.076))
        tick=noise(t,3800+rr*250,10900,rng)+.82*metal
        return level(tick*env(t,.0005,.014 if inst=='hat' else .054))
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


# Decay, room send, tapped echo, drums, bass, kick ducking, treble cutoff.
# The quieter rooms keep the original note attack and a more intimate dry sound.
STAGES = {
    'wood':      (.68,.148,.025,.75,.87,.00,13800),
    'courtyard': (1.04,.222,.064,.74,.88,.00,14400),
    'hall':      (1.47,.262,.043,.69,.81,.00,13900),
    'jazz':      (.79,.163,.018,.76,.86,.00,13900),
    'rock':      (.61,.144,.045,.86,.92,.04,15600),
    'parade':    (1.12,.196,.037,.77,.92,.02,14600),
    'arcade':    (.51,.105,.111,.84,.86,.10,14000),
    'club':      (.77,.134,.076,.88,.98,.18,15300),
    'space':     (1.34,.248,.142,.89,.99,.22,16200),
    'skyline':   (.92,.185,.088,.82,.93,.09,15100),
    'tight':     (.43,.112,.047,.81,.91,.04,15300),
    'tape':      (.75,.183,.107,.78,.87,.00,9100),
}
TRIM = {
    'pulse':.82,'square':.76,'rave':.73,'orbit':.81,'bit':.78,'saw':.81,
    'power':.81,'drive':.85,'metal':.89,'accordion':.89,'choir':.92,
    'whistle':.89,'bamboo':.96,'sttrumpet':.84,'sthorn':.89,'stalto':.9,
    'glass':.93,'musicbox':.98,'chimes':.96,'section':.97,'pad':.86,
    'organ':.89,'reese':.94,'acid':.91,'sub':1.07,'stclar':1.19,'soprano':1.1,
}

# Per-song rides (dB). Leave a little air around the quiet solos, and
# keep the punch of the fast songs without swallowing their shorter notes.
#                 lead, rhythm section, drums, bass
FADERS = {
    'watch':   (-.8, 1.2, 1.6, 1.1), 'reserve':(-1.0, .5,1.5, .7),
    'dot':     (1.6,  .1, -.5, -.8), 'sunset': (  0., .9, .1, .0),
    'switch':  ( .5, 1.3, -.4,  .1), 'stripes':( 1.1,-.3,-.5, .5),
    'bus17':   (1.3,  .0, -.4, -.5), 'album':  ( -.4, .4,1.3, .0),
    'chalk':   (1.5, -.6, -.7, -.6), 'tabs':   ( 1.9, .0,-.9,-.2),
    'paw':     (-.8,  .0, 1.0,  .2), 'orbit':  (  .0,1.5, .0, .7),
    'glider':  (-.9, 1.3, 1.7, 1.3), 'margin': ( 1.5, .0,-.7,-.4),
    'outtake': (2.1,  .3, -.4,-1.0), 'lesson': (  .6,-.8, .1, .0),
    'drawer':  (-1., 1.6, 2.7, 1.6), 'voucher':( -.5, .0, .7, .4),
    'rewind':  (-.4, 1.2, 1.4,  .5), 'crease': (  .7, .0,-.3, .5),
    'silent':  ( .7,  .9, -.7,  .5), 'invite': (  .4, .8,-.6, .1),
    'dropzone':( .8,  .0, -.3,  .4), 'grip':   (  .6, .2, .0, .0),
}

# Peaking bands for the instruments that compete with each other most.
CURVES = {
    'watch': [(6100,.67,-2.2),(245,.92,.8)],
    'steam': [(2790,.62,2.05)], 'sugar': [(1690,.85,1.2)],
    'reserve': [(400,.77,-1.3),(3710,.51,1.95)],
    'bus17': [(201,.84,-2.1),(1800,.64,2.85),(6170,.7,1.8)],
    'dot': [(265,.68,-1.4),(2160,.69,1.6)],
    'outtake': [(140,.65,-1.5),(3100,.79,2.4)],
    'tabs': [(73,.68,-1.2),(1410,.59,2.5)],
    'chalk': [(212,.81,-1.15),(2350,.6,1.7)],
    'drawer': [(1670,.7,1.5)], 'lesson': [(480,.85,-1.5)],
    'grip': [(120,.67,1.7),(450,.77,-1.)],
    'menu3': [(253,.84,-2.2),(1920,.47,2.5)],
    'butter': [(2080,.49,2.9),(6330,.87,1.7)],
    'paw': [(216,.64,-1.35),(3260,.65,2.)],
    'glider': [(509,.76,-1.55),(3540,.59,1.67)],
    'silent': [(127,.83,-1.1),(980,.66,1.7)],
    'margin': [(2450,.75,1.9)], 'sunset': [(493,.88,-.8),(2100,.57,1.2)],
}


def instrument_mix(name):
    song=SCORE[name]
    b=BANDS[song.style]
    plan,events=compose(name)
    step=15/song.bpm
    n=round(len(plan)*16*step*RATE)
    buses={k:np.zeros((n,2),dtype='float32') for k in ('bass','drums','comp','lead','answer','pad')}
    rand=np.random.default_rng(1492+song.bpm)
    rr={}
    previous={}
    kicks=[]
    def put(bus,start,x,gain,pan):
        out=buses[bus][start:start+len(x)]
        for i,w in enumerate((-pan,pan)):
            out[:,i]+=x[:len(out)]*(gain*((1+w)*.5)**.5)
    for e,player,key,section in seating(name,plan,events):
        at=position(e.tick,b.swing)
        start=round((at*step+e.lag)*RATE)
        rr[player]=take=rr.get(player,-1)+1
        gain=e.level*rand.uniform(.955,1.045)
        if e.part=='beat':
            x=kit(b.kit,player,take%2)
            if e.voice=='kick':
                kicks.append(start)
            put('drums',start,x,gain,e.pan)
            continue
        gate=step*(position(e.tick+e.gate,b.swing)-at)
        off=e.tick%16
        j=plan[e.tick//16][1]
        attack=(.65 if off==0 else .48 if not off%4 else .26)
        attack+=.11 if section in 'BF' else -.15 if section in 'ID' else 0.
        if j%4==3 and off>=8:attack-=.13
        damp=(e.part=='comp' and gate<.146 and player in ('guitar','electric','strum','clav'))
        if e.part=='pad':
            attack=.24
            gain*=.72 if player in ('section','viola','choir','horn') else .85
        x=voice(player,key,gate,attack,take,damp)
        gain*=TRIM.get(player,1.)
        pan=e.pan
        if e.part=='lead':
            x=inflect(x,player,key,previous.get(player),gate,j,off)
            previous[player]=key
            if name in ('reverse','rewind') and start and not j and not off:
                timbre='vibes' if name=='reverse' else 'electric'
                pickup=swell(timbre,key,step*(6 if section=='B' else 4))
                put('answer',start-len(pickup),pickup,.052,-.47)
            # Ease off on a pickup, and carry through the high point of a phrase.
            gain*=(.965,1.,1.065,1.008)[j%4]
            gain*=1.06 if section in 'BF' else .975 if section=='D' else 1.
            if key>=80:gain*=.89
            pan*=1.25
        elif e.part=='comp':
            pan*=1.19
            gain*=.94 if section in 'BF' else 1.
        elif e.part=='answer':
            pan*=1.23
            gain*=1.08
        put(e.part,start,x,gain,pan)
        if name=='outtake' and e.part=='lead' and player in ('trumpet','sttrumpet'):
            # The tenor trombone sits behind the trumpet on the punched
            # offbeats. Both stop before the next sung phrase.
            if off%4==2 or (section=='F' and off==0):
                lower=perform('stbone',key-12,min(.155,gate),take=take)
                put('answer',start+187,lower,gain*.51,-.37)
        if name=='bus17' and e.part=='comp' and player=='power':
            double=amp('power',key,round(gate*930),1-take%2)
            put('comp',start+round(RATE*.012),double,gain*.52,.62)
    for tick,player,gain,pan in accents(name,plan):
        start=round(position(tick,b.swing)*step*RATE)
        rr[player]=take=rr.get(player,-1)+1
        put('drums',start,strike(player,take),gain,pan)
    for tick,player,key,span,gain,pan in responses(name,plan):
        at=position(tick,b.swing)
        start=round(at*step*RATE)
        gate=step*(position(tick+span,b.swing)-at)
        x=voice(player,key,gate,.34,tick%4)
        put('answer',start,x,gain,pan)
    for part,gain in zip(('lead','comp','drums','bass'),FADERS.get(name,())):
        buses[part]*=10**(gain/20)
    return buses,kicks


def combine(name,buses,kicks):
    scene=PLAYERS[name].room
    decay,wet,echo,drums,bass,depth,cutoff=STAGES[scene]
    step=15/SCORE[name].bpm
    lead=buses['lead']
    n=len(lead)
    band=buses['comp']+buses['pad']+buses['answer']
    if scene in ('skyline','space','rock','club','arcade'):
        # Two wide returns, pitched a few cents either way by a slow
        # variable delay. Keep the direct signal intelligible in mono.
        t=np.arange(n,dtype='float32')
        for i,rate in enumerate((.43,.59)):
            moving=RATE*(.016+.007*i+.0018*np.sin(t*(TAU*rate/RATE)))
            read=t-moving
            src=filter_audio(buses['comp'][:,1-i],(215,6250),'bandpass')
            band[:,i]+=np.interp(read,t,src,left=0)*(.32 if scene=='rock' else .24)
    # Short dark repeats on opposite sides. Read only from the dry channel.
    for i in (0,1):
        delay=round(RATE*step*(3+3*i))
        copy=filter_audio(lead[:-delay,1-i],(310,4300),'bandpass')
        band[delay:,i]+=copy*echo*(1 if i==0 else .63)
    if scene=='tape':
        for i in (0,1):
            band[:,i]=filter_audio(band[:,i],4180)
            lead[:,i]=filter_audio(lead[:,i],6230)
        band=np.tanh(1.36*band)/1.30
    # A damped send with no wrap into the first beat. Leave the bass and
    # kick dry, and pull the pad behind the soloist.
    send=lead+band*.82+buses['pad']*.41+buses['drums']*.18
    for i in (0,1):
        send[:,i]=filter_audio(send[:,i],(174,6800),'bandpass')
    tail=room(np.pad(send,((0,round(RATE*decay)),(0,0))),wet,decay)[:n]-send
    bed=band+tail
    low=buses['bass']*bass
    # A quiet, midrange parallel bass path for small speakers. Keep sub
    # frequencies centred and don't distort the attack of the bass drum.
    if scene not in ('hall','wood'):
        extra=np.tanh(low[:,0]*14+.19)-np.tanh(.19)
        extra=filter_audio(extra,(178,1420),'bandpass')
        low+=extra[:,None]*(.035 if scene in ('rock','arcade','club','space') else .023)
    if depth:
        dip=np.zeros(n,dtype='float32')
        t=time(min(step*1.72,.24))
        release=np.exp(-t/.081)*(1-np.exp(-t/.002))*np.minimum(1,(t[-1]-t)/.028)
        for at in kicks:
            region=dip[at:at+len(t)]
            np.maximum(region,release[:len(region)],out=region)
        bed*=(1-depth*dip[:,None])
        low*=(1-depth*1.23*dip[:,None])
    mix=lead+bed+low+buses['drums']*drums
    if name in CURVES:
        equalize(mix,CURVES[name],loop=False)
    width=.21 if scene in ('arcade','tight','club','rock') else .12
    side=filter_audio(mix[:,0]-mix[:,1],144,'highpass')*width
    mix[:,0]+=side
    mix[:,1]-=side
    for i in (0,1):
        mix[:,i]=filter_audio(filter_audio(mix[:,i],31,'highpass'),cutoff)
    mix=np.tanh(1.23*mix)
    mix[:128]*=np.linspace(0,1,128)[:,None]
    fade=round(min(.34,step*1.8)*RATE)
    mix[-fade:]*=np.cos(np.linspace(0,np.pi*.5,fade))[:,None]**2
    return mix


def render(name):
    mix=combine(name,*instrument_mix(name))
    soft=PLAYERS[name].room in ('wood','courtyard','tape','hall')
    encode(mix,name,-21.3 if soft else -20.5,bitrate='108k')
    return name


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('songs',nargs='*')
    parser.add_argument('-j',type=int,default=3)
    args=parser.parse_args()
    ROOT.mkdir(exist_ok=True,parents=True)
    with Pool(args.j) as pool:
        pool.map(render,args.songs or list(SCORE),chunksize=1)
