"""Verify rendered files, independently of the WebView and original samples."""
import json
from base64 import b64decode
from io import BytesIO

import numpy as np
import soundfile as sf
from scipy import signal

from engine import RATE, ROOT
from arrangement import PIECES
from meter import clock
from beat_parts import PARTS
from street_band import SCORE, length


def assert_audio(path, channels):
    a, rate = sf.read(path, dtype='float32', always_2d=True)
    assert rate==RATE and a.shape[1]==channels, path
    assert np.isfinite(a).all() and .05<np.abs(a).max()<.94, path
    return a


def tempo(audio):
    # Estimate an onset curve from the compressed stereo file. Compare the
    # autocorrelation at a beat and its multiples. No MIDI data goes into it.
    x = signal.resample_poly(audio.mean(axis=1),1,4)
    frames = np.lib.stride_tricks.sliding_window_view(x,768)[::60]
    spectra = np.abs(np.fft.rfft(frames*np.hanning(768).astype('float32'),axis=1))
    onsets = np.maximum(0,np.diff(np.log(.04+spectra),axis=0)).mean(axis=1)
    onsets -= onsets.mean()
    ac = signal.correlate(onsets,onsets,method='fft')[len(onsets)-1:]
    speeds = np.arange(65,186,.1)
    strength = sum(np.interp(12000/speeds*i,np.arange(len(ac)),ac/ac[0])/(.5+i*.22)
                   for i in [1,2,3,4,6,8])
    return round(float(speeds[np.argmax(strength)]),1)


def check_parts(path, data, index):
    # Independently reassemble what the client hands to decodeAudioData().
    raw = path.read_bytes()
    head = index['head']
    parts = index['parts']
    assert index['duration']==len(data)/RATE and parts[0]['at']==0
    for i,part in enumerate(parts):
        end = parts[i+1]['at'] if i+1<len(parts) else index['duration']
        chunk = bytearray(raw[:head]+raw[part['from']:part['to']])
        for at, header in part['headers']:
            patch = b64decode(header)
            chunk[at:at+len(patch)] = patch
        y, rate = sf.read(BytesIO(chunk),dtype='float32',always_2d=True)
        assert rate==RATE and len(y)<12*RATE,(path,i)
        ref = data[round(part['at']*RATE):round(end*RATE)]
        first = round(part['skip']*RATE)
        out = y[first:first+len(ref)]
        assert out.shape==ref.shape,(path,i)
        # Opus decoding uses a little prediction history. The priming page
        # should leave the useful part of the clip closely matched.
        corr = np.sum(out*ref)/np.sqrt(np.sum(out*out)*np.sum(ref*ref))
        assert corr>.997,(path,i,corr)


def check_music(name, parts, index):
    x = assert_audio(ROOT/(name+'.ogg'),2)
    bars = sum(len(section) for _,section in parts)
    assert len(x)==round(RATE*clock(name).seconds*bars), name
    edge = max(abs(x[0]-x[-1]))
    regular = np.quantile(abs(np.diff(x,axis=0)),.999)
    assert edge<regular and edge<.04,(name,edge)
    # A strongly out-of-phase mix could lose its lead on a phone speaker.
    assert np.mean(x.mean(axis=1)**2)>.53*np.mean(x*x),name
    check_parts(ROOT/(name+'.ogg'),x,index)
    info = [name,f'{bars} bars',f'{len(x)/RATE:.1f} s']
    # The three sparse scene loops get their backbeat from a separate
    # recording during play. Measure the same sum used by rhythm-play.js.
    if name in PARTS:
        beat=assert_audio(ROOT/f'beat-{name}.ogg',2)
        assert x.shape==beat.shape and np.max(abs(x+beat))<.94,name
        x=x+beat
    measured = tempo(x)
    assert abs(measured-clock(name).bpm)<.5, (name,measured)
    info.append(f'{measured} BPM')
    print(*info,flush=True)


def check_street(name, song, index):
    path=ROOT/(name+'.ogg')
    x=assert_audio(path,2)
    bars=sum(map(length,song.form))
    assert len(x)==round(RATE*clock(name).seconds*bars), name
    assert np.mean(x.mean(axis=1)**2)>.53*np.mean(x*x),name
    assert np.max(abs(x[[0,-1]]))<.015, name
    check_parts(path,x,index)
    # Estimate the tempo again from the decoded file. A swung tune
    # can register in half or double time.
    measured=tempo(x)
    assert min(abs(measured*k-clock(name).bpm) for k in (.5,1,2))<.5,(name,measured)
    print(name,bars,'bars',round(len(x)/RATE,2),'s',clock(name).metre,clock(name).bpm,'BPM, measured',measured,flush=True)


def check_cues():
    bank = assert_audio(ROOT/'cues.ogg',1)[:,0]
    index = json.loads((ROOT/'cues.js').read_text().split('window.WC_EFFECTS=')[1].rstrip(';\n'))
    # Only visible actions have cues. Music preview is routed separately.
    assert set(index)=={'ram','ram2','gpu','gpu2','remove','remove2','case','boot',
                        'shutter','knock','tea','preview','message'}
    last = 0
    for name,(start,duration) in index.items():
        a = round(start*RATE)
        b = a+round(duration*RATE)
        assert last<=a<b<=len(bank), name
        clip = bank[a:b]
        ceiling = .72 if name=='preview' else .255
        assert .045<np.max(abs(clip))<ceiling, name
        if name=='preview':
            # Guard against shipping an old mix in the shop preview bank.
            shop=sf.read(ROOT/'shop.ogg',start=round(28*clock('shop').seconds*RATE),
                         frames=len(clip),dtype='float32')[0].mean(axis=1)
            trim=slice(480,-7200)
            assert np.corrcoef(shop[trim],clip[trim])[0,1]>.98,'shop preview'
        if last:
            assert a-last>=.05*RATE, name
            # Ignore a little codec ringing on either side of the padding.
            assert np.max(abs(bank[last+800:a-800]))<.003, name
        last = b
    print(len(index),'effects and previews,',len(bank)/RATE,'s')


if __name__=='__main__':
    table = json.loads((ROOT/'parts.js').read_text().split('window.WC_SCORE=')[1].rstrip(';\n'))
    assert table.keys()==PIECES.keys()|SCORE.keys()
    for name,parts in PIECES.items():
        check_music(name,parts,table[name])
    for name,song in SCORE.items():
        check_street(name,song,table[name])
    for key in ('encore-rain','encore-clap'):
        layer=assert_audio(ROOT/(key+'.ogg'),2)
        assert len(layer)==round(7.2*RATE) and np.max(abs(layer))<.4
    check_cues()
