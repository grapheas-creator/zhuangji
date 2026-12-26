"""Two original seven-second field-recording effects over the first phrase."""
import numpy as np
from engine import RATE, TAU, encode, env, mix, mode, noise, room, time


def intros():
    # The two short layers are separate from the long, reusable music loop.
    rng = np.random.default_rng(1998)
    layer = np.zeros((round(7.2*RATE),2),np.float32)
    t = time(6.45)
    for pan in [-.7,.7]:
        spray = noise(t,680,5200,rng)+.47*noise(t,2800,8500,rng)
        fade = (.9+pan*(t/3.2-1))*np.minimum(t/.63,1)*np.clip((6.45-t)/2.1,0,1)
        mix(layer,spray*fade,0,.011,pan)
    # A droplet hitting the sill first splashes, then the trapped air rings.
    t = time(.32)
    for _ in range(155):
        pos = rng.uniform(.2,5.9)
        freq = rng.uniform(820,3100)
        tap = noise(t,1200,7800,rng)*env(t,.0007,.005)
        ping = np.sin(TAU*freq*t*(1+1.27*t))*env(t,.001,.012)
        mix(layer,tap+.59*ping,pos,rng.uniform(.003,.016),rng.uniform(-.93,.93))
    for pos,freq,pan in ((.61,1214,-.6),(1.76,892,-.37),(3.1,1084,.1),(4.66,1011,.29),(6.79,880,.54)):
        note = np.sin(TAU*freq*t*(1+.7*t))*env(t,.002,.049)
        mix(layer,note+.47*noise(t,750,4200,rng)*env(t,.0006,.009),pos,.08,pan)
    room(layer,.32,.46)
    encode(layer,'encore-rain',-34.5)

    layer.fill(0)
    t = time(.117)

    def clap(f):
        fingers = sum(env(np.maximum(0,t-delay),.00054,.0055) for delay in [0,.004,.0095])
        palm = mode(t,f,.009,[(1,.39,1),(1.45,.26,.54),(2.17,.12,.41)])
        return palm+fingers*(noise(t,f,6400,rng)*.27+noise(t,f,f*2.4,rng)*.41)

    for i in range(17):
        f = rng.uniform(560,1350)
        pan = rng.uniform(-.89,.89)
        period = rng.uniform(.26,.53)
        for pos in np.arange(rng.uniform(.18,1.62),rng.uniform(3.23,5.15),period):
            mix(layer,clap(f),pos+rng.normal(0,.023),rng.uniform(.014,.032),pan)
    for pos in (5.48,6.65):
        mix(layer,clap(808),pos,.119,.18)
        mix(layer,clap(1294),pos+.023,.034,-.32)
    room(layer,.99,.64)
    encode(layer,'encore-clap',-32.7)
