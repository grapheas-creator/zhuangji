"""Render the looping music and effects bank distributed to the Android shell."""
import sys

import numpy as np
from scipy import ndimage
from arrangement import PIECES, STEP, VOICES
from engine import (RATE, ROOT, TAU, drum, encode, env, equalize, filter_audio, hz, mix,
                    noise, pitch, played as keyboard, polish, room, time)
from instruments import HITS, PITCHED, perform, strike


# Inversions and suspended chords don't always take the fifth above the bass.
PICKUPS = {'FA':'C3','F7A':'C3','GmC':'G2','CBb':'C3','DC':'A2','Eo':'Bb2','CE':'G2'}
REFRAIN = {'hook','finish','reprise'}
ENCORE = {'sleeve','aisle','stars'}
LIGHT = {'pickup','porch','turn','awning','seats','screen','credits'} | ENCORE
CAFE = {'milk','cat','lazy'}
SPARSE = {'door','window','shutters'}


# A phrase lasts four bars. The melodies are still written at their original
# pitches so these changes do not affect a single score or game timestamp.
PHRASES = {
    'pickup':('tine',), 'verse':('electric','alto'), 'reply':('clav','trumpet'),
    'lift':('piano','organ'), 'hook':('tine','alto'), 'finish':('bright','trumpet'),
    'turn':('electric',),
    'porch':('felt','violin'), 'reprise':('oboe','violin'), 'awning':('flute',),
    'window':('folkharp','clarinet','guitar','clarinet'),
    'door':('felt','cello','felt','muted'), 'shutters':('cello','felt','cello'),
    'milk':('vibes','tine'), 'cat':('pizz','clarinet'), 'lazy':('flute','vibes'),
    'seats':('harmonica','rhodes'), 'screen':('harp','section'),
    'credits':('violin','harmonica'),
    'sleeve':('felt','viola'), 'aisle':('guitar','oboe'), 'stars':('section','felt'),
}
REPLIES = {
    'verse':'sttrumpet','reply':'bright','lift':'alto','pickup':'clav',
    'turn':'sttrumpet','hook':'electric','porch':'flute','awning':'folkharp',
    'milk':'pizz','lazy':'clarinet','sleeve':'harp','aisle':'piano','stars':'viola',
    'seats':'folkharp','screen':'harmonica','credits':'harp',
}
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


def played(inst,key,gate,muted=False,take=0):
    if inst in HITS:
        return strike(inst,key)
    if inst in PITCHED:
        return perform(inst,key,gate,damp=muted,take=take)
    return keyboard(inst,key,gate,muted)


def kit(bus, start, section, i):
    """Light backbeat. The hats lead into the next section and the snare
    sits just behind the bass drum. In the café the backbeat is half time."""
    percussion=HAND_PERCUSSION.get(section,{})
    def hit(at, sound, velocity, gain, pan=0, rr=1, late=0):
        if sound in percussion:
            sample=played(percussion[sound],rr,STEP)
            gain*=.84
        else:
            sample=drum(sound,velocity,rr)
        mix(bus,sample,start+at*STEP+late,gain,pan)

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


def bass(bus, start, section, i, chords, following):
    root, second, target = (VOICES[c][0] for c in (chords[0],chords[-1],following))
    fifth = pitch(PICKUPS[chords[-1]]) if chords[-1] in PICKUPS else second+7
    approach = target-1 if second<target else target+1
    if section in CAFE:
        notes = [(0,root,6.7),(8,second,4.8),(14,fifth,1.5)]
        if i%2:
            notes = [(0,root,4.7),(6,root+12,1.5),(8,second,6.9)]
    elif section=='awning':
        notes=[(0,root,5.5),(6,root+12,1.45),(8,second,6.8)]
        if i==3:notes=[(0,root,7.4),(8,second,3.6)]
    elif section in LIGHT or section=='lift' and i<4:
        notes = [(0,root,6.85),(8,second,5.8)]
        if i%2 and i!=3:
            notes += [(14,approach,1.7)]
        if section=='turn' and i==3:
            notes = [(0,root,5.75)]
    elif len(chords)==2:
        notes = [(0,root,5.2),(6,root+12,1.27),(8,second,3.2),(12,fifth,1.8),(14,approach,1.55)]
    else:
        notes = [
            [(0,root,4.4),(6,root+12,1.5),(8,root,2.55),(11,fifth,2.8),(14,root+12,1.4)],
            [(0,root,5.7),(7,fifth,.84),(8,root,2.25),(11,root+12,1.8),(14,approach,1.5)],
            [(0,root,4.9),(6,fifth,2.8),(10,root,3.2),(14,fifth,1.4)],
            [(0,root,5.35),(6,root+12,1.53),(8,root,3.35),(12,fifth,1.45),(14,approach,1.55)]
        ][i%4]
    if section=='lift' and i==7:
        notes = notes[:3]
    for pos,n,length in notes:
        inst = ('upright' if section in CAFE or section in ('seats','awning','porch') else
                'pizzlow' if section in ('screen','credits','aisle','stars') else 'bass')
        x = played(inst,n,length*STEP,take=i+pos//2)
        # Reinforce the fundamental under the recorded sound and keep the
        # pluck audible on a phone with no sub-bass.
        t = np.arange(len(x))/RATE
        sub = np.sin(TAU*hz(n)*t) * env(t,.017,.46,.38) * np.clip((length*STEP-t)/.041,0,1)
        y = np.tanh(x*.78)*1.17+.77*sub
        velocity = .72 if pos==0 else .655 if pos==8 else .49
        if section in CAFE:
            velocity *= .83
        if section in LIGHT:
            velocity *= .82
        mix(bus,y,start+pos*STEP,velocity)


def backing(keys, guitar, start, section, i, chords):
    chord_voice = {'screen':'piano','cat':'vibes','lazy':'felt','stars':'piano',
                   'porch':'felt','awning':'harp','reply':'electric'}.get(section,'rhodes')
    strings_voice = ('harp' if section in ('awning','credits','stars') else
                     'strum' if section in ('porch','aisle','cat','lift') else 'guitar')
    def voicing(pos):
        return VOICES[chords[0 if pos<8 else -1]]
    def comp(pos, length, volume):
        for j,n in enumerate(voicing(pos)[1:5]):
            x = played(chord_voice,n,length*STEP)
            mix(keys,x,start+pos*STEP+.003*j,volume*(.83,1,.91,.8)[j],-.46+j*.135)
    def brush(pos, length, volume, up=False, dead=False):
        strings = voicing(pos)[5:9]
        if up:
            strings = strings[::-1][:3]
        for j,n in enumerate(strings):
            x = played(strings_voice,n,length*STEP,dead,take=i+j+pos//2)
            mix(guitar,x,start+pos*STEP+.007*j,volume*(1,.79,.88,.87)[j],.42)
    def pick(pos, string, length, velocity):
        n = voicing(pos)[5+string]
        mix(guitar,played(strings_voice,n,length*STEP),start+pos*STEP,velocity,.41)
    if section=='finish' and i<4:
        comp(0,6.2,.132)
        comp(8,6.7,.114)
        for pos,string in ((3,2),(7,0),(11,3),(14,1)):
            pick(pos,string,2.75,.125)
        return
    if section=='awning':
        comp(0,7.35,.082)
        comp(8,6,.069)
        for t,string in ((2,0),(6,2),(10,3),(14,1)):
            if i!=3:pick(t,string,3.4,.104)
        return
    if section=='reprise':
        comp(0,6.6,.124)
        comp(8 if len(chords)>1 else 11,4.5,.097)
        pick(3,0,2.3,.131)
        pick(7,2,1.8,.117)
        brush(11,.86,.065,True)
        if i%2:pick(14,3,2,.098)
        return
    if section in ENCORE:
        comp(0,7.5 if len(chords)==2 else 10,.118)
        comp(8 if len(chords)==2 else 11,4.55,.083)
        if section=='sleeve' and i<3:
            pick(12,i,3.7,.081)
        elif section=='aisle':
            brush(6,1.8,.058,True)
            pick(8,0,3,.11)
            pick(12,3,2,.115)
        else:
            for k,string in zip([0,3,6,8,11,14],(0,1,2,1,3,2) if i%2 else (1,0,2,3,1,2)):
                pick(k,string,3.6,.107 if k%4==0 else .083)
        return
    if section in CAFE:
        comp(0,6.8,.14)
        if i%2:
            comp(7,.9,.071)
        comp(8 if len(chords)==2 else 10,4.8,.11)
        pick(2,0,3.8,.124)
        pick(6,2,1.5,.127)
        if i%2:
            brush(12,2.4,.06,True)
            pick(14,3,1.6,.097)
        else:
            pick(8,1,4.8,.118)
            pick(11,3,3.4,.136)
        return
    if section in LIGHT or section=='lift' and i<4:
        comp(0,6 if len(chords)==2 else 9,.113)
        if section=='turn' and i==3:
            brush(0,4.7,.082)
            comp(8,4.55,.11)
            return
        comp(8 if len(chords)==2 else 10,4.68,.096)
        for j,string in enumerate(([0,1,3,2,1,2],[0,2,1,3,0,2])[i%2]):
            pos = [0,2,6,8,10,14][j]
            pick(pos,string,2.8,.123 if j%2==0 else .107)
        return
    comp(0,4.55,.132)
    comp(6 if i%2==0 else 7,1.12,.091)
    comp(8 if len(chords)==2 else 10,3.58,.123)
    if i%4==2:
        comp(14,1.52,.084)
    if section in REFRAIN:
        brush(0,2.8,.075)
        brush(3,.61,.067,True)
        brush(6,1.54,.071,True)
        brush(8,3.25,.078)
        brush(11,.68,.051,False,True)
        brush(14,1.2,.066,True)
    elif section=='lift' and i==7:
        brush(0,2.6,.085)
        brush(6,1.35,.067,True)
        brush(8,2,.078)
    else:
        brush(2,1.26,.059,True)
        brush(4,.47,.044,False,True)
        if i%2:
            pick(6,1,1.6,.114)
            pick(7,2,.8,.083)
            brush(10,2,.061,True)
        else:
            brush(7,1.37,.071)
            brush(10,.75,.05,True)
        brush(12,.5,.044,False,True)
        if i%4!=3:
            brush(14,1.19,.052,True)


def chime(n, length):
    """Bell-like guitar harmonic with a little vibrato as the note decays."""
    t = time(length+.22)
    phase = TAU*hz(n)*(t+.000082*np.sin(TAU*4.5*t)*np.minimum(t/.21,1))
    return (np.sin(phase)+.31*np.sin(2*phase)+.13*np.sin(3*phase)) * env(t,.009,.31,.24) * np.clip((length+.22-t)/.22,0,1)**2


def melody(bus, harmony, start, section, i, line, chords):
    inst = PHRASES[section][i//4]
    for raw in line.split():
        pos, key, length = raw.split(':')
        pos,n,d = int(pos),pitch(key),int(length)
        at = start+pos*STEP
        gate = d*STEP*(.96 if d>=3 else .82)
        level = (.43 if d>=3 else .379 if d==2 else .29) * (1.05 if pos%4==0 else 1)
        if section in SPARSE:
            level *= .72
        if section in CAFE:
            level *= .77
        if section in ('seats','screen','credits'):
            level *= .87
            if section=='credits' and d>=3:
                mix(harmony,chime(n+12,gate),at+.012,.061,.31)
                mix(harmony,played('felt',n,gate),at+.008,.098,-.24)
        if section in ENCORE:
            level *= .88
            if section=='stars' and d>=4:
                mix(harmony,chime(n+12,gate),at+.009,.055,.31)
                mix(harmony,played('felt',n,gate),at+.012,.11,-.24)
        primary = 'rhodes' if inst=='tine' and n>=71 else inst
        concert=n-12 if section=='door' and primary=='cello' else n
        strength=.88 if primary not in PITCHED else .82
        mix(bus,played(primary,concert,gate,take=i+pos//2),at,level*strength,-.056)
        if section in ('door','shutters'):
            mix(bus,played('piano',n,gate*.91),at+.009,level*.35,.19)
        if section=='door' and i in (0,4,8,10,12,15) and d>=4:
            mix(harmony,played('guitar',n,gate),at+.021,.048,.39)
        if section in ('hook','pickup','reply','milk','lazy') or section=='finish' and i>=4:
            mix(harmony,played('guitar',n,gate*.77),at+.014,.091,-.42)
        if section in REFRAIN or section=='pickup':
            second = 'piano' if inst=='tine' else 'rhodes'
            mix(bus,played(second,n,gate*.83),at+.009,.161,.17)
            if section in ('finish','reprise') and d>=3:
                mix(harmony,chime(n+12,gate),at+.012,.093,.35)
        if section in CAFE:
            mix(harmony,chime(n+12,gate),at+.013,.117,.23)
            if d>=5 and i%2==0:
                # Swell into a long note with a reversed guitar harmonic.
                x = played('guitar',n,STEP*4)[::-1]
                mix(harmony,x*np.linspace(0,1,len(x)),at-len(x)/RATE,.095,-.4)
    if section in SPARSE:
        return
    # Counter-melodies in the breathing space at the end of sung phrases.
    reply = {
        ('verse',1):'12:G4:2 14:E4:2',
        ('verse',3):'11:C5:1 12:A4:2 14:F4:2',
        ('verse',7):'6:Eb4:2 8:F4:3 11:A4:1 12:C5:2 14:A4:2',
        ('reply',3):'12:A4:2 14:F#4:2',
        ('lift',3):'8:C5:2 10:B4:2 12:G4:2 14:E4:2',
        ('pickup',3):'11:C5:1 12:A4:2 14:F4:2',
        ('hook',7):'13:A4:1 14:C5:2',
        ('turn',3):'4:Bb4:2 6:A4:2 8:G4:5',
        ('awning',3):'4:A4:2 6:C5:2 8:G4:3',
        ('porch',7):'8:E4:2 10:G4:2 12:C5:4',
        ('milk',3):'2:D5:2 4:Bb4:4',
        ('sleeve',4):'13:A4:1 14:F4:2',
        ('sleeve',7):'12:G4:2 14:A4:2',
        ('aisle',2):'12:A4:2 14:F4:2',
        ('stars',7):'12:E4:2 14:C#4:2',
        ('seats',1):'12:D4:2 14:E4:2',
        ('seats',3):'11:G4:1 12:F4:2 14:D4:2',
        ('seats',7):'10:E4:2 12:G4:2 14:C5:2',
        ('screen',1):'11:C4:1 12:D4:2 14:F4:2',
        ('screen',3):'10:C4:2 12:E4:2 14:F4:2',
        ('credits',1):'12:E4:2 14:G4:2',
        ('credits',7):'8:D4:2 10:F4:2 12:G4:3',
        ('lazy',7):'8:Ab4:2 10:F4:2 12:D4:4',
    }.get((section,i),'')
    for raw in reply.split():
        pos,key,d = raw.split(':')
        x = played(REPLIES[section],pitch(key),int(d)*STEP*.85)
        mix(harmony,x,start+int(pos)*STEP,.218,-.32)


def underscore(keys, guitar, low, start, section, i, chords):
    for half,chord in enumerate(chords):
        at = start+half*8*STEP
        v = VOICES[chord]
        span = 16//len(chords)
        if section=='window':
            mix(low,played('pizzlow',v[0]+12,STEP*(span-2)),at,.2)
            for j,n in enumerate(v[1:5]):
                mix(keys,played('rhodes',n,STEP*(span-3)),at+.021*j,.085,-.35+.12*j)
            for p,j in zip([0,3,6,8,11,14],[0,1,2,3,1,2]):
                if p<span:
                    mix(guitar,played('harp' if i<8 else 'guitar',v[5+j],.5),at+STEP*p,.118,.41)
            continue
        if section=='door':
            mix(low,played('felt',v[0]+12,STEP*(span-1)),at,.26,-.17)
            for j,pos in enumerate([2,4,7,10,12,14]):
                if pos<span and (i%4!=3 or j<2):
                    n = v[[1,2,3,2,1,2][j]]
                    mix(keys,played('felt',n,.83),at+pos*STEP,.113 if j<2 else .084,.2+.057*j)
            if i>=8 or i in (0,3,6):
                for j in (1,2,3):
                    mix(guitar,played('rhodes',v[j],STEP*(span-1)),at+.031*j,.042,-.32)
        else:
            # A slow heartbeat and the reflection of the metal shutter.
            t = time(2.62)
            pad = (np.sin(TAU*hz(v[0])*t)+.44*np.sin(TAU*hz(v[0]+12)*t))
            pad *= env(t,.32,1.3)*np.minimum(1,(2.62-t)/.42)
            mix(low,pad,at,.46)
            for j in (0,8):
                mix(low,drum('kick_snon',2,1),at+STEP*j,.115 if j==0 else .084)
            if i%2==0:
                s = played('felt',v[3]+12,1.2)[::-1]
                mix(guitar,s,at+.35,.145,-.4 if i%4 else .4)
                air = noise(t,560,4600,np.random.default_rng(311+i))
                mix(guitar,air*np.sin(np.pi*t/2.62)**3,at-.12,.019,-.4 if i%4 else .38)
            mix(keys,played('felt',v[0]+12,1.63),at+.006,.192,-.14)


def delay(bus, sixteenths, level, feedback):
    for side in range(2):
        repeat = filter_audio(bus.mean(axis=1),(360,4200),'bandpass').astype('float32')
        lag = round((side+1)*STEP*sixteenths*RATE)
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


def score(name):
    bars = [(tag,i,chords.split('/'),line)
            for tag,section in PIECES[name] for i,(chords,line) in enumerate(section)]
    size = round(RATE*STEP*16*len(bars))
    drums,low,keys,guitar,lead,echo = [np.zeros((size,2),'float32') for _ in range(6)]
    for b,(section,i,chords,line) in enumerate(bars):
        at = b*16*STEP
        if section in SPARSE:
            underscore(keys,guitar,low,at,section,i,chords)
        else:
            kit(drums,at,section,i)
            bass(low,at,section,i,chords,bars[(b+1)%len(bars)][2][0])
            backing(keys,guitar,at,section,i,chords)
        melody(lead,echo,at,section,i,line,chords)
    dreamy = name=='cafe'
    intimate = name in ('night','report','story','ticket','encore')
    if name not in ('night','report'):
        drift(keys,.27 if dreamy else .16,len(bars)//2)
    if dreamy:
        drift(guitar,.35,19)
        drift(lead,.2,15)
        delay(guitar,3,.24,.63)
    delay(lead,3,.214 if dreamy else .082 if not intimate else .047,.66)
    bed = keys+guitar*1.22+echo
    if dreamy:
        low*=.88
        lead*=1.09
    if name in ('ticket','encore'):
        low*=.90
    equalize(bed,[(395,.78,-1.2),(1700,.6,3.3)])
    equalize(lead,[(455,.89,-1.7),(1360,.52,4.0)])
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
    gain = (1+(rms/(reference*1.23))**3)**(-.13)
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
