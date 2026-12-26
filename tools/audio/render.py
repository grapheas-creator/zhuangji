"""Original circular leads and drum desks for eight game scenes."""
import sys
from functools import lru_cache

import numpy as np
from scipy import ndimage
from arrangement import PIECES
from meter import clock
from engine import RATE, ROOT, TAU, drum, encode, equalize, filter_audio, mix, polish, room
from instruments import strike
from loop_band import loop_notes
from street_render import voice, kit as percussion
from expression import part, shape, line_shape, blocks

REFRAIN = {'hook','finish','reprise'}
ENCORE = {'sleeve','aisle','stars'}
LIGHT = {'pickup','porch','turn','awning','seats','screen','credits'} | ENCORE
CAFE = {'milk','cat','lazy'}
SPARSE = {'door','window','shutters'}


HAND_PERCUSSION = {
    'milk':{'hh_closed':'shaker','hh_pedal':'shakerb'},
    'cat':{'hh_closed':'cabasa','snare_crossstick':'cajonedge'},
    'lazy':{'hh_closed':'shaker','snare_crossstick':'claves'},
    'seats':{'snare_crossstick':'block','hh_closed':'shakerb'},
    'screen':{'snare_crossstick':'cajonedge'},
    'sleeve':{'hh_closed':'shaker','kick_snon':'cajon'},
    'aisle':{'snare_crossstick':'frameh'},
    'stars':{'snare_crossstick':'cajonedge','hh_closed':'shakerb'},
    'awning':{'hh_closed':'shakerb','snare_crossstick':'claves'},
    'porch':{'hh_closed':'shaker'},
    'reply':{'snare_offcenter':'claps'},
}


def kit(strokes, start, section, i):
    """In sixteenths, preserving the heel and cross-stick's slight delay."""
    percussion=HAND_PERCUSSION.get(section,{})
    def hit(at, sound, velocity, gain, pan=0, rr=1, late=0):
        strokes.append((start+at,sound,percussion.get(sound),velocity,gain,pan,rr,late))

    big = section in REFRAIN
    half = section in CAFE
    light = section in LIGHT or (section=='lift' and i<4)
    rr = i%2+1
    if half:
        pulse=([0,6,11],[0,3,10],[0,7,12],[0,6])[i%4]
        if section=='cat' and i<4:
            pulse=([0,11],[0,3,12],[0,7,10],[0,6])[i]
        for j in pulse:
            hit(j,'kick_snon',2,.59 if j==0 else .41,rr=rr)
        hit(8,'snare_crossstick',6 if i%2 else 4,.28,-.14,late=.018)
        hit(8,'snare_offcenter',4,.13,.13,late=.025)
        for q in range(0,16,2):
            if i%4==3 and q>9:
                continue
            hit(q,'hh_pedal' if q%4==0 else 'hh_closed',1,.072 if q%4 else .055,
                .39,1+q//2%2,.014 if q%4 else .0)
        if i%4==1:
            hit(15,'hh_closed',1,.041,.36,3,.022)
        if i%4==3:
            hit(14,'ride_ride',1,.064,-.45,rr)
        return

    if section in ENCORE:
        if section=='sleeve' and i<3 or section=='stars' and i==7:
            return
        for k in (0, 10 if i%2 else 8):
            hit(k,'kick_snon',2,.49 if not k else .32,rr=rr)
        for k in (4,12):
            hit(k,'snare_crossstick',4,.195,.16,rr,late=.009)
        for k in range(0,16,2):
            if k%4 and section=='sleeve' and not i%2:
                continue
            hit(k,'ride_ride' if section=='aisle' and k%4 else 'hh_closed',1,
                .039 if k%4 else .056,-.31,1+(i+k//2)%2,.008 if k%4 else 0)
        if i in (3,7) and section!='sleeve':
            hit(15,'snare_offcenter',4,.066,.08)
        return

    if section in ('seats','screen','credits'):
        # A consistent pair of soft cross-sticks, with the last bar left
        # open for the guitar answering the first note of the next loop.
        final = section=='credits' and i==7
        if not final:
            for k in (0,8 if not i%2 else 10):
                hit(k,'kick_snon',2,.52 if not k else .36,rr=rr)
            for k in (4,12):
                hit(k,'snare_crossstick',4 if i%2 else 6,.206,.08,late=.009)
        for k in (4,12) if final else range(0,16,2):
            up = k%4==2
            if up and section=='screen':
                hit(k,'ride_ride',1,.047,.26,(k//4)%2+1,late=.005)
            elif not up or section=='credits' or i%2:
                hit(k,'hh_closed' if up else 'hh_pedal',1,.054 if up else .068,
                    -.33,(k//2+i)%2+1,late=.007 if up else 0)
        if i in (3,7) and not final:
            hit(14,'snare_offcenter',4,.079,.14,late=.009)
        return

    # Leave the title's first two bars open for the guitar.
    if section=='porch' and i<2:
        hit(4,'hh_pedal',1,.062,-.23)
        hit(12,'hh_pedal',1,.059,-.23,2)
        return
    if big and i==0:
        hit(0,'crash_crash',1,.092,-.45,rr)
    if section=='turn' and i==3:
        hit(0,'kick_snon',2,.56)
        hit(4,'snare_crossstick',6,.29,.07,late=.008)
        hit(6,'hh_half',1,.073,-.45)
        hit(12,'hh_pedal',2,.09,-.44)
        hit(14,'snare_offcenter',4,.122,.16)
        hit(15,'snare_offcenter',9,.157,.16)
        return

    if section=='finish' and i<4:
        # Pull back on the second chorus. Toms answer the picked guitar
        # on the fourth bar, leaving the ride for the final lift.
        for k in ([0,6,10],[0,7],[0,8,11],[0,6,12])[i]:
            hit(k,'kick_snon',2,.65 if k==0 else .39,rr=rr)
        for k in (4,12):
            hit(k,'snare_crossstick',6,.314,.12,late=.009)
        for k in range(0,16,2):
            hit(k,'hh_closed',1,.069 if k%4 else .049,-.21,1+k//2%2)
        if i==3:
            hit(11,'htom_center',4,.169,.16)
            hit(14,'ltom_center',4,.21,-.2)
        return
    if section=='awning':
        # Let the heel of the hi-hat carry the eighths under the piano.
        hit(0,'kick_snon',2,.50,rr=rr)
        for k in range(0,16,2):
            if i==3 and k in (2,10):continue
            hit(k,'hh_pedal',2,.086 if k in (4,12) else .059,-.38)
        if i<3:
            hit(8,'snare_crossstick',4,.22,.14,late=.009)
            if i==1:hit(10,'kick_snon',2,.32)
        else:
            hit(14,'htom_center',4,.135,.21)
            hit(15,'ltom_center',4,.152,-.22)
        return
    if section=='reprise':
        # The title walks up the steps in groups of 3+3+2 eighths. The
        # second half opens the ride before the quiet final four bars.
        for k in ([0,6,12],[0,7,10],[0,6,11],[0,8])[i%4]:
            hit(k,'kick_snon',2,.64 if k==0 else .39,rr=rr)
        for k in (4,12):
            hit(k,'snare_crossstick',6 if k==12 else 4,.28,-.13,late=.008)
        for k in range(0,16,2):
            ride=i>=4 and k in (0,6,12)
            hit(k,'ride_ride' if ride else 'hh_closed',1,.09 if ride else .064,.31,1+(i+k//2)%2)
        if i in (3,7):
            hit(11,'htom_center',4,.15,.16)
            hit(14,'ltom_center',4,.16,-.2)
        return
    kicks = ([0,6,8],[0,8,11],[0,6,10],[0,8])[i%4]
    if light:
        kicks = [0,8] if i%2==0 else [0,10]
    if big:
        kicks = ([0,6,8,14],[0,3,8,10],[0,6,8,11],[0,8,10])[i%4]
    if section=='lift' and i==7:
        kicks = [0,6,8]
    for k in kicks:
        strength = .74 if k==0 else .68 if k==8 else .49
        hit(k,'kick_snon',3 if (big or k==0 and not light) else 2,
            strength*(.84 if light else 1),rr=(i+k//2)%2+1)
    for k in (4,12):
        if section=='lift' and i==7 and k==12:
            continue
        if big:
            hit(k,'snare_center',14 if k==12 else 12,.36,.07,late=.006)
            hit(k,'snare_crossstick',7,.106,-.16,late=.013)
        else:
            hit(k,'snare_crossstick',([6,4,7,6] if light else [7,6,9,7])[i%4],
                .27 if light else .326,.06,late=.008)
            if k==12 and not light:
                hit(k,'snare_offcenter',9,.135,.28,late=.015)
    for q in range(0,16,2):
        if i==7 and q>11:
            continue
        accent = q%4==2
        gain = (.085,.103,.074,.114,.09,.108,.077,.099)[q//2]
        if i%2==1 and q==14:
            hit(q,'hh_half',1,.09,-.35,rr)
        elif section=='finish' and i>=4 and accent:
            hit(q,'ride_ride',1,.084,.44,(q//4)%2+1)
        else:
            hit(q,'hh_closed',2+int(big) if accent else 1,gain*(.74 if light else 1),
                -.35,(q//2+i)%3+1,.004 if accent else 0)
    if not light and i%4==2:
        hit(7,'hh_closed',1,.052,-.33,2)
        hit(15,'snare_offcenter',4,.1,.12,late=.008)
    if i%4==3:
        if i==7 and section in ('lift','reply','hook'):
            hit(11,'snare_offcenter',4,.139,.12)
            hit(12,'htom_center',8,.23,-.18)
            hit(14,'ltom_center',4,.224,.3)
            hit(15,'hh_half',1,.112,-.38,2)
        else:
            hit(10,'snare_offcenter',4,.082,.22)
            hit(14,'hh_pedal',1,.073,-.38)


def delay(bus, step, sixteenths, level, feedback):
    for side in range(2):
        repeat = filter_audio(bus.mean(axis=1),(360,4200),'bandpass').astype('float32')
        lag = round((side+1)*step*sixteenths*RATE)
        bus[:,side] += np.roll(repeat,lag)*level*feedback**side


def drift(bus, intensity, period):
    # Stereo tape chorus. One cycle per whole number of bars keeps both
    # channels sample-periodic on long loops.
    x = np.arange(len(bus),dtype=np.float64)
    wave = np.sin(x*TAU/len(bus)*period)
    for side in range(2):
        dry = bus[:,side]
        indexes = (x-RATE*(.014+wave*.0019*(1 if side else -1)))%len(bus)
        wet = np.interp(indexes,x,dry)
        dry += intensity*(wet-dry)



@lru_cache(None)
def performance(name):
    strokes=[]
    bar=0
    for section,rows in PIECES[name]:
        for j in range(len(rows)):
            if section not in SPARSE:kit(strokes,16*bar,section,j)
            bar+=1
    starts={at for at,*_,late in strokes if late<.17*clock(name).time(1)}
    return bar,strokes,loop_notes(name,PIECES[name],starts)


def score(name):
    bars,strokes,notes=performance(name)
    meter=clock(name)
    size=round(RATE*meter.seconds*bars)
    drums,low,keys,guitar,lead,echo=[np.zeros((size,2),'float32') for _ in range(6)]
    assert bars==4*len(blocks(name))
    for t,sound,player,velocity,gain,pan,rr,late in strokes:
        x=strike(player,rr) if player else drum(sound,velocity,rr)
        mix(drums,x,meter.time(t)+late,gain*(.252 if player else .294)*part(name,'drums',t),pan)
    takes={}
    previous=None
    for e in notes:
        n=e.voice
        takes[n]=rr=takes.get(n,-1)+1
        at=meter.time(e.tick)+e.lag
        if e.part=='beat':
            mix(drums,percussion('soft',n,rr%2),at,e.level,e.pan)
            continue
        gate=meter.time(e.tick+e.gate)-meter.time(e.tick)
        strength=.62 if e.tick%8==0 else .42 if e.tick%4==0 else .26
        x=voice(n,e.pitch,gate,strength,rr)
        if e.part=='lead':
            legato=previous and previous.voice==n and e.tick-previous.tick-previous.gate<.52
            x=line_shape(x,n,gate,e.tick//16,e.tick%16,legato)
            previous=e
            bus=lead
        elif e.part=='bass':bus=low
        elif e.part=='comp':bus=keys if e.pan<0 else guitar
        else:bus=echo
        mix(bus,x,at,e.level*part(name,e.part,e.tick),e.pan)
    dreamy = name=='cafe'
    intimate = name in ('night','report','story','ticket','encore')
    if name not in ('night','report'):
        drift(keys,.27 if dreamy else .16,bars//2)
    if dreamy:
        drift(guitar,.20,19)
        drift(lead,.2,15)
        delay(guitar,meter.time(1),3,.105,.63)
    delay(lead,meter.time(1),3,.115 if dreamy else .061 if not intimate else .047,.66)
    bed = keys+guitar+echo
    if dreamy:
        low*=.88
        lead*=1.09
    if name in ('ticket','encore'):
        low*=.90
    equalize(bed,[(395,.78,-1.2),(1700,.6,1.6)])
    equalize(lead,[(455,.89,-1.7),(1360,.52,1.8)])
    if not intimate:
        equalize(low,[(56,.78,1.7),(108,.94,-4.1),(930,.46,2.1)])
        equalize(drums,[(54,.89,1.5),(97,.85,-3.3),(1900,.65,1.65),(7800,.66,2.6)])
    room(bed,.26 if dreamy or intimate else .127,1.38 if intimate else .79)
    room(lead,.24 if dreamy or intimate else .138,1.75 if intimate else .98)
    if not intimate:
        room(drums,.071,.43)
    tracks = (drums,low,bed,lead)
    print(name,'drums, bass, harmony, lead RMS',np.round([np.mean(t*t)**.5 for t in tracks],3),flush=True)
    song = polish(sum(tracks))
    shape(song,name,loop=True)
    if not intimate:
        side = (song[:,0]-song[:,1])*.29
        song[:,0] += side
        song[:,1] -= side
        equalize(song,[(55,.88,3.3 if not dreamy else 1.8),(420,1.1,-1.6),
                       (1310,.71,1.6),(5600,.56,2.2)])
    # Gentle bus compression, using a circular look-ahead envelope; preserve
    # the transients and don't pump the shop chords to every kick.
    power = ndimage.uniform_filter1d((song**2).mean(axis=1),int(RATE*.19),mode='wrap')
    rms = np.sqrt(np.maximum(power,1e-8))
    reference = np.sqrt(np.mean(power))
    gain = (1+(rms/(reference*1.23))**3)**(-.086)
    song *= gain[:,None]
    song = np.tanh(song/(reference*4.65))
    encode(song,name,{'shop':-19.8,'title':-20.7,'story':-22.4,'report':-23.2,
                      'night':-23.8,'cafe':-21.6,'ticket':-21.4,'encore':-22.3}[name],bitrate='108k')
    if name=='encore':
        from listening import intros
        intros()


if __name__=='__main__':
    ROOT.mkdir(parents=True,exist_ok=True)
    for name in sys.argv[1:] or [*PIECES,'cues']:
        if name=='cues':
            from foley import effects
            effects()
        else:
            score(name)
