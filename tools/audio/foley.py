"""Offline Foley stage. One indexed mono bank, no oscillators in the APK."""
from functools import lru_cache
from io import BytesIO
import json
from zipfile import ZipFile

import numpy as np
from scipy import signal
import soundfile as sf

from engine import (CACHE, RATE, ROOT, TAU, encode, env, filter_audio, mode,
                    noise, sample, shift, time)


@lru_cache(maxsize=100)
def source(name, index):
    category = 'impact' if name.startswith(('impact','footstep')) else 'interface'
    with ZipFile(CACHE/f'kenney_{category}-sounds.zip') as archive:
        x, rate = sf.read(BytesIO(archive.read(f'Audio/{name}_{index:03}.ogg')),always_2d=True)
    x = signal.resample_poly(x.mean(axis=1),RATE,rate)
    x = filter_audio(x,(65,12300),'bandpass')
    onset = np.argmax(abs(x)>.045*np.max(abs(x)))
    return x[max(0,onset-55):]


class Cue:
    def __init__(self, length, peak, seed):
        self.t = time(length)
        self.x = np.zeros(len(self.t))
        self.peak = 10**(peak/20)
        self.seed = seed

    def add(self, x, at=0, level=1):
        pos = round(at*RATE)
        n = min(len(self.x)-pos,len(x))
        self.x[pos:pos+n] += x[:n]*level

    def sample(self, name, index, at, level, rate=1, dull=0):
        x = shift(source(name,index),rate)
        if dull:
            x = filter_audio(x,dull)
        self.add(x,at,level/max(1e-6,np.max(abs(x))))

    def brush(self, at, level, low, high, attack, decay):
        x = noise(self.t,low,high,self.seed)*env(self.t,attack,decay)
        self.add(x,at,level)

    def resonate(self, at, level, f, length):
        x = mode(self.t,f,length,[(1,.88,1),(1.53,.36,.62),(2.72,.29,.28),(4.63,.12,.19)])
        self.add(x,at,level)

    def spring(self, name, at, level, rate=1, cutoff=5100):
        # Use the downstroke and release independently. Avoid a high repeated
        # keypress sound on small speakers by keeping the body of the switch.
        x = filter_audio(shift(sample(name+'.wav'),rate),(103,cutoff),'bandpass')
        self.add(x,at,level/max(1e-6,np.max(abs(x))))

    def fan(self, at):
        # Narrow motor harmonics rise with RPM, then settle. The air has
        # its own random fluctuations around the blade-pass frequency.
        t = self.t
        revs = 6+19*(1-np.exp(-t/.139)) - 3/(1+np.exp(-(t-.66)/.085))
        blades = np.cumsum(revs)*TAU*7/RATE
        motor = .32*np.sin(blades) + .18*np.sin(2.003*blades)
        wind = noise(t,104,1190,self.seed)*(.96+.074*np.sin(blades))
        air = noise(t,710,2750,self.seed)*.158
        lift = (1-np.exp(-t/.145)) * np.clip((1.136-t)/.665,0,1)**1.6
        self.add((motor+wind+air)*lift,at,.086)

    def finish(self):
        x = filter_audio(self.x,73,'highpass')
        # Common short, damped reflections from the workbench and walls.
        reflected = filter_audio(x,(175,3640),'bandpass')
        for delay,level in ((.0093,.134),(.021,-.096),(.0337,.071),(.0528,.044),(.078,.022)):
            n = round(delay*RATE)
            x[n:] += reflected[:-n]*level
        x[:31] *= np.linspace(0,1,31)
        x[-1440:] *= np.linspace(1,0,1440)
        x = np.tanh(x/np.max(abs(x))*1.18)
        return x*(self.peak/np.max(abs(x)))


def message_alert(rand):
    # One handset ping. A short contact buzz under two rounded glass notes.
    # Render the motor here so silent mode also silences it on every WebView.
    c = Cue(.72,-15.8,rand)
    t = c.t
    motor = TAU*(176*t-.74*(1-np.exp(-t/.032)))
    contact = np.sin(motor)+.36*np.sin(2*motor)+.19*np.sin(3*motor)
    c.add(contact*env(t,.009,.072)*np.clip((.157-t)/.047,0,1),level=.24)
    c.brush(.007,.024,370,1520,.007,.044)
    for at, freq, decay, level in ((.033,784,.059,.78),(.168,1046.5,.098,1)):
        # The pitch settles quickly after the attack. Higher modes fall
        # away first, leaving a soft, short tail on the second note.
        phase = TAU*freq*(t+.00043*(1-np.exp(-t/.011)))
        note = np.sin(phase)*env(t,.005,decay)
        glass = mode(t,freq,decay,[(2.006,.23,.57),(3.14,.083,.28),(4.21,.03,.18)])
        c.add(note+glass*(1-np.exp(-t/.002)),at,level)
    return c


def effects():
    cues = {}
    rand = np.random.default_rng(153)

    def create(label, seconds, peak):
        cues[label] = c = Cue(seconds,peak,rand)
        return c

    # RAM folds two small retaining clips in succession. GPU is one
    # heavier muted bracket slide, low body contact, then a single latch.
    for j,rate in enumerate([1,.94]):
        suffix = '2' if j else ''
        latch = ('Blue-down-02','Blue-down-03')[j]
        settle = ('Clear-down-01','Clear-down-07')[j]
        rebound = ('Clear-up-05','Clear-up-04')[j]
        base = ('Red-down-08','Red-down-05')[j]
        release = ('Red-up-02','Red-up-06')[j]
        c = create('ram'+suffix,.391,-15.1+1.25*j)
        c.brush(.001,.047,780,3150,.006,.032)
        for i,at in enumerate((.018,.098+.019*j)):
            c.spring(settle if i else base,at,.49,rate*1.04,3800)
            c.spring(latch,at+.009,.56-i*.072,rate*(1.06-i*.118),5830)
            c.resonate(at+.015,.23,528*rate-i*72,.012)
            c.spring(release,at+.035,.24,rate*1.24,4290)

        c = create('gpu'+suffix,.516,-13.5)
        c.sample('impactPlate_light',j+2,.001,.33,.85*rate,4050)
        c.sample('scratch',1,.016,.19,.56*rate,2880)
        c.brush(.006,.077,525,2410,.036,.054)
        at = .112+j*.014
        c.sample('impactPlate_medium',2,at,.42,.96*rate,2680)
        c.spring(base,at+.006,.79,.73*rate,3980)
        c.resonate(at+.009,.47,217*rate,.047)
        c.spring(latch,at+.035,.72,.84*rate)
        c.spring(rebound,at+.064,.39,.83*rate)
        c.sample('impactMetal_light',j,at+.057,.134,.712*rate,4090)

        c = create('remove'+suffix,.413,-15.4)
        c.spring(rebound,0,.78,rate)
        c.spring('Red-up-07',.022,.73,rate*.77)
        c.sample('impactTin_medium',4,.042,.34,rate*.906,3150)
        c.sample('scratch',4,.047,.094,.93,2980)
        c.brush(.039,.088,360,2260,.012,.059)
        c.resonate(.074,.18,314*rate,.029)

    c = create('case',.659,-14.1)
    c.sample('impactPlate_light',1,.0,.37,.725,2890)
    c.sample('scratch',4,.004,.22,.709,2180)
    c.brush(.041,.093,305,1900,.074,.118)
    c.sample('impactPlate_heavy',3,.193,.67,1.2,3380)
    c.spring('Red-down-08',.211,.91,.67,4030)
    c.resonate(.204,.494,156,.07)
    c.spring('Clear-up-05',.235,.49,.79)
    c.sample('impactTin_medium',1,.282,.119,.861,2560)

    # One power button and the initial spin-up. No beep, ticks or jingle.
    c = create('boot',1.29,-14.7)
    c.spring('Red-down-05',.001,.8,.78,3140)
    c.sample('impactWood_light',2,.013,.37,.86,2260)
    c.resonate(.008,.24,230,.027)
    c.spring('Red-up-07',.092,.59,.856,3610)
    c.fan(.058)

    # A bent slat catches, then rattles against its neighbours. Leave
    # long gaps for narration instead of looping a break-in ambience.
    c = create('shutter',1.223,-14.5)
    c.brush(.0,.11,129,1110,.067,.26)
    c.sample('scratch',4,.053,.212,.58,2340)
    for i,at in enumerate((.032,.119,.18,.247,.417,.47)):
        c.sample('impactPlate_medium',i%5,at,.36-i*.026,.87+i*.037,3100)
        c.sample('impactTin_medium',(i+1)%5,at+.019,.18,.663+i*.035,3930)
        c.resonate(at,.207,187-i*9,.038)
    c.sample('impactPlate_heavy',4,.595,.69,.93,3560)
    c.sample('impactMetal_heavy',3,.611,.41,.916,4000)
    c.resonate(.604,.47,129,.103)
    c.sample('impactMetal_light',2,.74,.123,.671,3660)

    c = create('knock',.87,-14.5)
    for j,at in enumerate((.0,.258)):
        c.sample('impactPlank_medium',j+1,at,.817,1.06-j*.11,2070)
        c.sample('impactWood_light',j+1,at+.004,.506,.91,2480)
        c.sample('impactPlate_medium',2,at+.009,.338,.739,1870)
        c.resonate(at+.005,.54,175-9*j,.064)
        c.resonate(at+.017,.177,317-j*21,.045)

    # Two paper-sleeved cups on the counter. Ice settles as the second lands.
    c = create('tea',.762,-16.2)
    for j,at in enumerate((0,.217)):
        c.sample('impactWood_medium',j+2,at,.864,1.21-j*.17,2840)
        c.sample('impactSoft_medium',j,at+.004,.642,1.76,2050)
        c.resonate(at+.006,.328,278-j*38,.027)
        c.brush(at+.011,.079,430,1730,.012,.056)
        c.sample('drop',3+j,at+.028,.097,.605,2290)
        for k,delta in enumerate((.016,.044,.115,.193)):
            c.sample('impactGlass_light',(2*k+j)%5,at+delta+j*.012,
                     .283/(1+.62*k),1.59+j*.14-k*.135,5280)

    # The preview is two bars of the actual shop hook. Carry its measured
    # level through to the music fader instead of normalising as an effect.
    from meter import clock
    bar=clock('shop').seconds
    with sf.SoundFile(ROOT/'shop.ogg') as f:
        assert f.samplerate==RATE
        f.seek(round(28*bar*RATE))
        hook = f.read(round(2*bar*RATE)).mean(axis=1)
    hook[:480] *= np.linspace(0,1,480)
    hook[-7200:] *= np.linspace(1,0,7200)
    clips, offsets = [], {}
    gap = np.zeros(round(RATE*.055))
    cursor = 0
    for label,c in [*cues.items(),('preview',None),('message',message_alert(rand))]:
        clip = c.finish() if c else hook
        offsets[label] = [round(cursor/RATE,6),round(len(clip)/RATE,6)]
        clips.extend([clip,gap])
        cursor += len(clip)+len(gap)
    encode(np.concatenate(clips),'cues')
    (ROOT/'cues.js').write_text('// Generated by tools/audio/render.py. Offset and duration in seconds.\n'
                                'window.WC_EFFECTS='+json.dumps(offsets,separators=(',',':'))+';\n')
