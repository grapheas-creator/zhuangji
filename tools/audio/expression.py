"""Dynamics, changes of texture, and phrasing for the 42 original scores.

Each mark covers a four-bar thought. Adjacent marks meet on a breath at
the bar line, before the new solo attacks. The numbers are dB, expressed
relative to the loudest section of that piece.
"""
from functools import lru_cache

import numpy as np
from scipy import signal

from engine import RATE
from instruments import BOW, REEDS, BRASS


# Each pair is texture and loudness. s = solo with quiet pulse, p = picked
# verse, b = building, t = suspended time, h = broad hook, f = last lift,
# e = release. Reprises don't simply repeat the previous gain ride.
MARKS = {
    'title': 's-6 p-3 b-2 f1 e-5',
    'shop': 'p-4 p-3 b-2 p-3 h-1 t-5 b-2 h0 h-1 b-3 f1 e-4',
    'story': 's-4 p-1 b0 e-3',
    'night': 's-4 b0 e-3',
    'report': 's-4 p-1 b0 e-3',
    'cafe': 'p-5 p-2 b-1 h2 t-2 e-4',
    'ticket':'s-5 p-3 b-2 h0 f1 e-3',
    'encore':'s-6 p-3 p-4 b-1 f1 e-4',
    'invite':'s-5 p-3 b-1 t-5 h0 h-1 b-2 f1',
    'watch':'s-4 p-3 p-2 h0 b0 e-3',
    'dropzone':'t-6 p-3 b-2 h0 h1 s-6 p-3 b-2 h0 f2',
    'reserve':'p-4 b-2 h0 h-1 t-4 e-2',
    'steam':'s-5 p-3 b-2 h0 p-2 b0 f1',
    'grip':'s-5 p-3 b-2 p-3 h0 t-3 f1',
    'reverse':'s-6 p-3 b-2 h0 e-3',
    'dot':'p-3 b-1 h0 h-1 p-4 b-2 t-5 h-1 f1',
    'sunset':'p-4 b-2 h0 h-1 t-2 f1',
    'switch':'s-4 p-3 b-1 h0 h-1 t-5 b-3 h0 f1',
    'sugar':'s-3 p-3 b-2 h0 b-1 t-3 f0',
    'stripes':'s-6 p-3 b-2 t-5 h0 h-1 b-2 f1',
    'menu3':'p-4 p-2 b-1 h0 f1 e-4',
    'bus17':'p-4 p-3 b-2 h0 h-1 p-3 b-1 t-5 h0 f1',
    'album':'s-5 p-3 b-1 h0 e-3',
    'chalk':'p-4 p-3 b-2 s-5 h0 p-3 b-2 f1',
    'tabs':'s-4 p-3 b-1 t-6 h0 h-1 b-3 f1',
    'paw':'p-4 b-1 h0 h-1 s-4 e-2',
    'bleachers':'s-7 p-4 b-2 h0 h-1 b-3 f1',
    'drizzle':'s-5 p-3 b-2 h0 e-2',
    'orbit':'s-6 p-3 b-2 h1 h0 t-6 p-4 b-2 h0 f2',
    'glider':'s-6 p-4 b-2 h0 h-1 e-4',
    'margin':'p-3 b-2 h0 h1 t-4 b-1 h0 f1',
    'outtake':'p-4 b-2 h0 h-1 p-3 b-2 s-5 h0 f1',
    'lesson':'s-5 p-3 b-1 h1 h-1 p-4 f2',
    'sheet':'p-3 b-1 h0 h1 t-5 e-2',
    'projection':'s-7 p-4 b-2 h-1 h1 t-4 f1',
    'drawer':'s-5 p-3 b-1 h0 e-3',
    'voucher':'s-6 p-3 b-1 h0 h-1 p-4 b-1 h0 f1',
    'rewind':'s-5 p-3 p-2 b0 h1 e-4',
    'crease':'s-5 p-4 b-2 h0 h-1 p-4 b-1 h0 f1',
    'butter':'p-4 b-1 h0 h-1 t-5 b-2 h0 f1',
    'silent':'s-5 p-3 b-1 h0 h-1 p-4 b-2 t-4 h0 f1',
    'dawn':'s-5 p-4 b-2 h-1 h0 t-3 f1',
}

# The bass and percussion stay audible at the original tap and hold times.
# In the exposed measures the keyboard or plucked chords move forward.
BALANCE = {
    #     drums  bass comp  lead reply pad
    's': (-9.0, -4.,  1.7, -.8, -2., -10.),
    'p': (-2.9, -1.,  1.4, 0.,  -.6, -6.),
    'b': (-1.4,  0.,  1.2, 0.,  -.4, -1.),
    't': (-6.7, -2.,  1.9, -.9, -3., -9.),
    'h': ( 0.,   .1,  1.4, 0.,   .0,  1.),
    'f': (  .4,  .2,  1.6, .5,   .6,  2.),
    'e': (-4.2, -1.,  1.1, -.9, -2., -4.),
}
ROLES=('drums','bass','comp','lead','answer','pad')


@lru_cache(None)
def blocks(name):
    return tuple((token[0],float(token[1:])) for token in MARKS[name].split())


def part(name,role,tick):
    label,_=blocks(name)[int(tick)//64]
    shift=BALANCE[label][ROLES.index(role)]
    if label in ('b','t') and role in ('drums','bass','pad'):
        shift+=(tick%64/64-.5)*(3.4 if label=='b' else 5)
    return 10**(shift/20)


def shape(track,name,loop=False):
    """Ride the balance over phrases, preserving transients within each bar."""
    labels=blocks(name)
    # A quiet electric guitar can be 4 dB softer than an exposed reed even
    # when their attacks peak alike. Correct only the instrument imbalance
    # before applying the dramatic arc. Leave the rests and note accents.
    mono=track.mean(axis=1)
    mid=signal.sosfilt(signal.butter(2,(240,5100),btype='bandpass',fs=RATE,output='sos'),mono)
    energy=.4*mono**2+.6*mid**2
    rms=np.array([10*np.log10(x.mean()+1e-10) for x in np.array_split(energy,len(labels))])
    trim=np.clip((np.median(rms)-rms)*.72,-3.2,3.2)
    x=[]; y=[]
    for i,(label,base) in enumerate(labels):
        base+=trim[i]
        contour={
            's':(-.9,-.4,.22,.5,-.25), 'p':(-.45,.3,.8,.6,-.45),
            'h':(.2,.7,.4,1.,-.6), 'b':(-1.2,-.6,.15,.9,.45),
            't':(-.8,-1.3,-.7,.6,.85), 'f':(-.6,.35,1.,.4,-.95),
            'e':(.6,.1,-.3,-1.,-2.),
        }[label]
        x.extend(i+v for v in (.095,.305,.585,.725,.85))
        y.extend(base+v for v in contour)
    for j in range(0,len(track),RATE*3):
        buf=track[j:j+RATE*3]
        t=(np.arange(len(buf))+j)*len(labels)/len(track)
        db=np.interp(t,x,y,period=len(labels) if loop else None)
        buf*=(10**(db/20))[:,None]


def line_shape(x,player,gate,bar,at,legato,step=0):
    """An articulated phrase with a gentle breath. Never repitch a whole
    note for an automatic scoop or switch from a bow to a different attack.
    """
    y=x.copy()
    end=min(len(y),int(gate*RATE))
    if player=='erhu' and gate>.26:
        # A stopped finger rocks gently only after it lands. No broad bend
        # on every attack. The underlying recording retains its pitch drift.
        t=np.arange(len(y))/RATE
        depth=np.clip((t-.19)/.24,0,1)*np.clip((gate+.04-t)/.11,0,1)
        vibrato=depth*(9 if gate<.56 else 14)*np.sin((4.8+.23*(bar%3))*2*np.pi*t)
        # A small portamento into the held half-step within a single bow.
        # Only shift the first 65 ms. The beat and settled pitch stay put.
        if legato and abs(step)==1 and gate>.4:
            vibrato-=step*31*np.clip(1-t/.065,0,1)**1.5
        pos=np.cumsum(2**(vibrato/1200.))-1
        y=np.interp(pos,np.arange(len(y)),y,right=0).astype('float32')
    if player in (BOW|REEDS|BRASS|{'choir','organ','pad','orbit','bamboo','whistle'}):
        # Tone peaks a little later than the key or bow attack.
        warm=.023 if legato else .014
        a=min(end//3,round(RATE*warm))
        y[:a]*=np.linspace(.2 if legato else .44,1.,a)**.84
        if gate>.3:
            phase=np.minimum(np.arange(len(y),dtype='float32')/end,1)
            swell=.12 if gate<.5 else .22
            y*=.89+swell*np.sin(phase*np.pi)-(.09 if legato else .21)*phase**2
    # A pickup before the bar line is lighter, and a cadence releases
    # towards silence without an extra accent on the last short note.
    centre=(bar%4+at/16)/4
    gain=.92+.125*np.sin(np.pi*centre)
    if at>=12 and gate<.34:gain*=.86
    return y*gain
