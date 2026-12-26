"""Offline sampler, stereo image and mastering for the client soundtrack."""
import soundfile as sf
from fetch import CACHE, inputs
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
import math
import os
import re
import subprocess

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[2] / 'wc' / 'assets' / 'audio'
RATE = 48000
TAU = 2 * np.pi
GUITAR_CREDIT = ('Edited and pitched acoustic guitar by University of Iowa via Nicholaus P. Brosowsky, '
                 'https://github.com/nbrosowsky/tonejs-instruments (CC BY 3.0, '
                 'https://creativecommons.org/licenses/by/3.0/).')


def pitch(note):
    key = 'C.D.EF.G.A.B'.index(note[0]) + 12 * (int(note[-1]) + 1)
    return key + ('#' in note) - ('b' in note)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def time(seconds):
    return np.arange(round(RATE * seconds)) / RATE


def env(t, attack, decay, sustain=.0):
    return (1 - np.exp(-t/attack)) * (sustain + (1-sustain) * np.exp(-t/decay))


def filter_audio(x, freq, kind='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, freq, btype=kind, output='sos', fs=RATE), x)


def equalize(song, curves, loop=True):
    """Peaking filters (center Hz, Q, dB). Circular pre-roll only for looping music."""
    sections = []
    for frequency, q, db in curves:
        w = TAU*frequency/RATE
        k = 10**(db/40)
        alpha = np.sin(w)/(2*q)
        b = -2*np.cos(w)
        coef = [1+alpha*k,b,1-alpha*k,1+alpha/k,b,1-alpha/k]
        sections.append(np.array(coef)/coef[3])
    for i in range(2):
        y = np.concatenate((song[-RATE:,i],song[:,i])) if loop else song[:,i]
        song[:,i] = signal.sosfilt(sections,y)[-len(song):]


def noise(t, low, high, rand):
    a = filter_audio(rand.normal(size=len(t)), (low, high), 'bandpass')
    return a / max(1e-6, np.std(a))


def mode(t, freq, decay, harmonics):
    x = 0
    for ratio, amp, length in harmonics:
        x += amp * np.sin(TAU * freq * ratio * t) * np.exp(-t / (decay * length))
    return x


def mix(song, sound, start, level=1., pan=0):
    """Write a note onto a circular stereo bus, including any tail at the loop point."""
    start = round(start * RATE) % len(song)
    channels = (math.sqrt((1-pan)*.5),math.sqrt((1+pan)*.5))
    length = min(len(sound), len(song)-start)
    for channel, weight in enumerate(channels):
        song[start:start+length,channel] += sound[:length] * (level*weight)
        if length < len(sound):
            song[:len(sound)-length,channel] += sound[length:] * (level*weight)


def room(song, amount, length):
    # A different stereo early reflection pattern per channel plus a damped diffuse tail.
    t = time(length)
    seed = np.random.default_rng(23)
    mono = song.mean(axis=1)
    for i in range(2):
        ir = noise(t,135,5300,seed)*np.exp(-6*t/length)*np.minimum(t/.035,1)
        ir *= .84/np.linalg.norm(ir)
        for dt, amp in zip([.024,.039,.052,.069,.116],[.45,-.31,.27,-.24,.16]):
            ir[int(RATE*(dt+seed.uniform(-.006,.006)))] += amp
        wet = signal.oaconvolve(mono,ir.astype('float32'))
        wet[:len(ir)-1] += wet[len(song):]
        song[:,i] += wet[:len(song)]*amount
    return song


def polish(song):
    # Circular pre-roll so the loop doesn't reset the filter state.
    out = np.pad(song,((RATE,0),(0,0)),mode='wrap')
    for i in range(2):
        out[:,i] = filter_audio(filter_audio(out[:,i],31,'highpass'),14700)
    return out[RATE:]


def ffmpeg(audio, params):
    channels = 1 if audio.ndim==1 else audio.shape[1]
    cmd = ['ffmpeg','-nostdin','-nostats','-hide_banner','-y','-f','f32le','-ar',str(RATE),
           '-ac',str(channels),'-i','pipe:0'] + params
    return subprocess.run(cmd,input=audio.astype('<f4',copy=False).tobytes(),capture_output=True,check=True).stderr.decode()


def encode(song, name, target=None, *, bitrate=None):
    if target:
        info = ffmpeg(song,['-af','ebur128=framelog=verbose:peak=true','-f','null','-']).split('Summary:')[-1]
        loudness, peak = (float(re.search(rx,info)[1]) for rx in [r'I:\s+([-\d.]+) LUFS',r'Peak:\s+([-\d.]+) dBFS'])
        gain = min(target-loudness, -3.5-peak)
        song *= 10**(gain/20)
        print(name, 'LUFS',round(loudness+gain,1),'dBTP',round(peak+gain,1),flush=True)
    # Optional, for the download album. Export the gain-matched master
    # directly so that making an MP3 never transcodes already lossy Opus.
    masters = os.getenv('WC_MASTERS')
    master = masters and song.ndim == 2 and not name.startswith(('beat-', 'encore-'))
    if master:
        target_dir = Path(masters)
        target_dir.mkdir(parents=True, exist_ok=True)
        sf.write(target_dir/(name+'.wav'), song, RATE, subtype='FLOAT')
    path = ROOT/(name+'.ogg')
    bitrate=bitrate or ('88k' if song.ndim==2 else '64k')
    ffmpeg(song, ['-c:a','libopus','-b:a',bitrate,'-vbr','on',
                  '-metadata','comment='+GUITAR_CREDIT,
                  '-flags:a','+bitexact','-fflags','+bitexact',str(path)])
    if master:
        dest = target_dir/path.name
        if dest.resolve() != path.resolve():
            dest.write_bytes(path.read_bytes())
    print(name,round(len(song)/RATE,3),'s',path.stat().st_size,'bytes',flush=True)


# The three sample libraries use different octave conventions. Key numbers are
# in concert pitch. Keep two dynamics for the tine attack and the quiet piano.
PATCHES = {name:{} for name in ('rhodes','tine','guitar','bass','piano','felt')}
for filename,_,_ in inputs():
    if filename.startswith('ac'):
        PATCHES['guitar'][pitch(filename[2:-4])] = filename
    elif filename.startswith('A_'):
        key = int(filename.split('_')[1])
        PATCHES['tine' if filename.endswith('_3.flac') else 'rhodes'][key] = filename
    elif filename.startswith('darkblack'):
        key = pitch(filename.split('_')[1].upper())-12
        PATCHES['bass'][key] = filename
    elif filename.startswith('Piano'):
        key = pitch(filename.split('_')[-2])+12
        PATCHES['felt' if 'vl1' in filename else 'piano'][key] = filename


def _resample(x, scale):
    if abs(scale-1)<.0001:
        return x
    # Band-limited pitch conversion also removes harmonics which would alias
    # when using the top of a sample zone.
    frac = Fraction(float(scale)).limit_denominator(640)
    return signal.resample_poly(x,frac.numerator,frac.denominator).astype('float32')


def shift(x, ratio):
    if ratio == 1:
        return x
    return np.interp(np.arange(0,len(x)-1,ratio),np.arange(len(x)),x)


@lru_cache(maxsize=145)
def sample(file):
    """Align the transient, not the beginning of the file, to the beat."""
    with sf.SoundFile(CACHE/file) as src:
        x = src.read(frames=src.samplerate*6,always_2d=True,dtype='float32').mean(axis=1)
        rate = src.samplerate
    if rate!=RATE:
        x = signal.resample_poly(x,RATE,rate)
    attack = abs(x[:RATE//5])
    x = x[max(0,np.argmax(attack>=.065*attack.max())-72):]
    return x


# Match the brightness of neighbouring recorded notes. A high shelf
# preserves the pitch and attack. Keep the natural rise up the keyboard.
COLOUR = {
    'tenor': -15., 'alto':-12.5, 'clarinet':-16., 'violin':-9.8, 'erhu':-11.3,
    'viola':-10., 'cello':-12., 'trumpet':-10., 'oboe':-10., 'saxello':-11.5,
    'electric':-10.4, 'soprano':-11., 'harmonica':-13., 'flute':-16.,
    'recorder':-15., 'section':-10., 'muted':-11., 'bassoon':-13.,
    'vibes':-16., 'pizz':-16.5, 'kalimba':-22., 'mbira':-17.,
    'tranh':-15., 'guitar':-11., 'felt':-31., 'stclar':-16., 'stflute':-16.,
}


def balance_colour(x,name,key):
    a=x[:round(RATE*.27)]
    energy=np.sum(a*a)
    high=filter_audio(a,(1300,5200),'bandpass',3)
    contrast=10*np.log10(max(1.e-10,np.sum(high*high)/max(energy,1.e-10)))
    target=COLOUR[name]+np.clip(.19*(key-66),-2.,2.)
    if name=='felt':
        target+=np.clip(.46*(key-64),-4.,5.)
    if name in ('kalimba','mbira','guitar'):
        target+=np.clip(.20*(key-68),-1.,2.)
    db=float(np.clip(.92*(target-contrast),-11.,7. if name in ('clarinet','kalimba','felt','vibes') else 4.5))
    if abs(db)<.35:return x
    # RBJ high shelf at 1150 Hz. The steepest shifts are for the very
    # bright upper register of the sampled tenor sax and violin.
    a=10**(db/40)
    w=2*np.pi*1150/RATE
    c=np.cos(w)
    r=2*np.sqrt(a)*np.sin(w)/np.sqrt(2.)
    b=[a*((a+1)+(a-1)*c+r),-2*a*((a-1)+(a+1)*c),a*((a+1)+(a-1)*c-r)]
    den=[(a+1)-(a-1)*c+r,2*((a-1)-(a+1)*c),(a+1)-(a-1)*c-r]
    return signal.lfilter(b,den,x).astype('float32')


@lru_cache(maxsize=114)
def note(inst, key):
    patch = PATCHES[inst]
    source = min(patch,key=lambda k:abs(k-key))
    x = _resample(sample(patch[source]),2**((source-key)/12))
    lo,hi = {'guitar':(139,9200),'bass':(33,4500),'tine':(91,7800),
             'rhodes':(88,5750),'piano':(58,7800),'felt':(51,4600)}[inst]
    if inst in ('felt','piano'):
        # The quiet upright samples contain a little pedal/room rumble.
        # Remove it below the fundamental, especially on the top octave.
        lo = max(lo,hz(key)*.61)
    x = filter_audio(x,(lo,hi),'bandpass')
    if inst in ('guitar','felt'):
        x=balance_colour(x,inst,key)
    x[:54] *= np.linspace(0,1,54)
    rms = np.mean(x[:14400]**2)**.5
    # Keep the individual attack and decay, even when switching velocity layers.
    return (x / max(rms,np.max(abs(x))*.125)).astype('float32')


def played(inst, key, gate, muted=False):
    x = note(inst,key)
    start = min(len(x)-8,round(RATE*gate))
    tail = .045 if muted else {'bass':.061,'guitar':.133,'rhodes':.215,'tine':.18,'felt':.5,'piano':.31}[inst]
    y = x[:start+round(RATE*tail)].copy()
    y[start:] *= np.cos(np.linspace(0,np.pi*.5,len(y)-start))**3
    if muted:
        y *= np.exp(-np.arange(len(y))/(RATE*.048))
    return y


@lru_cache(maxsize=72)
def drum(sound, velocity, rr):
    # Blend the close mic with overheads. Tighten the natural room tail to fit the pocket.
    drum_name = sound.split('_')[0]
    def mic(name):
        variant = '_rr'+str(rr) if drum_name in ['kick','ride','crash','hh'] else ''
        return sample(f'{name}_{sound}_vl{velocity}{variant}.flac')
    x = mic('oh')
    if drum_name in ('kick','snare'):
        direct = mic(drum_name+'mic')
        n = min(len(x),len(direct))
        x = x[:n]/np.max(abs(x))*.32+direct[:n]/np.max(abs(direct))*.68
    duration = {'hh':.32 if sound=='hh_closed' else .56,'kick':.37,
                'snare':.36,'ride':1.05,'crash':2.35}.get(drum_name,.48)
    lo,hi = {'kick':(34,4700),'hh':(2400,14500),'ride':(880,12900),
             'crash':(810,15600),'snare':(123,9600)}.get(drum_name,(80,9000))
    y = filter_audio(x[:round(duration*RATE)],(lo,hi),'bandpass')
    y *= np.cos(np.linspace(0,np.pi/2,len(y)))**2
    if drum_name=='kick':
        t = np.arange(len(y))/RATE
        y /= max(abs(y))
        y += .73 * np.sin(TAU*(57*t+.49*(1-np.exp(-99*t)))) * env(t,.002,.093)
    # Cross-stick and the pedal mic can begin mid-wave. Only taper the
    # first quarter millisecond so the rim remains exactly on the beat.
    y[:12] *= np.sin(np.linspace(0,np.pi*.5,12))**2
    y[-288:] *= np.cos(np.linspace(0,np.pi*.5,288))**2
    return (y/max(np.mean(y[:5800]**2)**.5,np.max(abs(y))*.12)).astype('float32')
