"""Instrumentation of the 34 commissions.

The notes, rests, dynamics and chart positions still come from street_band.
Here each space advances one written section in the song's own form. Slashes
pass the melody between players at even phrase boundaries. The two backing
parts and two bass parts follow the home and answering grooves respectively.
"""
from dataclasses import dataclass

from street_band import SCORE, length, transpose, root, scale, change_players


@dataclass(frozen=True)
class Band:
    solo: str
    comp: str
    bass: str
    reply: str
    drums: str
    room: str


PLAYERS = {
    # The invite arrives in 8-bit, then the little wooden keys echo it.
    'invite': Band('marimba/bit bit/marimba marimba/bit marimba/bit bit/marimba/bit/glock',
                   'square/pizz','rubber/sub','marimba','tick=block rim=clicker','arcade'),
    'watch': Band('folkharp/harmonica strum/harmonica harmonica/strum/harmonica/folkharp felt/harmonica',
                  'guitar/folkharp','upright/pizzlow','felt','kick=cajon rim=cajonedge shake=shaker','wood'),
    # A clipped brass line cuts through the broken drum pattern.
    'dropzone': Band('pulse/sthorn trumpet/rave trumpet/sthorn/trumpet/rave muted/pulse rave/sthorn trumpet/rave/trumpet/horn',
                     'fm/hardpick','acid/reese','trombone','tom=tomhi floor=tomlo','club'),
    'reserve': Band('tine/flute flute/tine/flute/strum strum/flute flute/tine',
                    'guitar/rhodes','upright/upright','folkharp','rim=claves hat=shaker shake=cabasa tick=guiro','wood'),
    'steam': Band('tranh/recorder bamboo/recorder/bamboo/tranh tranh/bamboo bamboo/tranh/bamboo/tranh',
                  'tranh/folkharp','pizzlow/pizzlow','recorder','rim=block open=shakerb tom=frameh floor=framed tick=triangle','courtyard'),
    'grip': Band('pizz/bassoon kalimba/bassoon/kalimba/bassoon kalimba/mbira/kalimba/bassoon kalimba/bassoon/pizz/kalimba',
                 'pizz/mbira','pizzlow/bassoon','spicviola','rim=loghi kick=logdrum shake=shakerb tick=block','wood'),
    'reverse': Band('vibes/rhodes felt/electric vibes/electric/felt/vibes',
                    'rhodes/electric','sub/upright','wine','rim=cajonedge hat=shaker','tape'),
    'dot': Band('muted/clav/clav/stalto clav/muted/clav/alto trombone/clav/alto/clav stbone/sttrumpet clav/muted/clav/organ',
                'electric/clav','bass/bass','stbone','ride=cabasa rim=claps','tight'),
    'sunset': Band('tenor/electric tenor/rhodes/alto/electric tenor/rhodes/electric/tenor',
                   'tine/electric','bass/round','electric','rim=block tom=tomhi','skyline'),
    'switch': Band('metal/clav metal/cembalo/metal/clav piano/metal/clav/metal cembalo/metal metal/clav/piano/metal',
                   'clav/pulse','grind/rubber','xylophone','tick=steel rim=clicker floor=tomlo','tight'),
    # Kept apart from the flute & zither tune. The bow takes the main line.
    'sugar': Band('folkharp/erhu erhu/folkharp/erhu/violin erhu/violin/erhu/folkharp erhu/violin/erhu/folkharp',
                  'folkharp/pizz','pizzlow/cello','tranh','rim=claves open=shaker tick=block tom=frameh floor=framed','courtyard'),
    'stripes': Band('organ/saxello saxello/organ/saxello/square wine/rhodes saxello/pulse/saxello/organ organ/saxello/bit/saxello',
                    'organ/tine','sub/rubber','clav','rim=agogol tom=darb floor=bongol','club'),
    'menu3': Band('piano/clarinet clarinet/piano/clarinet/clarinet clarinet/piano/stclar/piano piano/clarinet',
                  'piano/guitar','upright/upright','muted','tick=claves rim=cajonedge','jazz'),
    'bus17': Band('organ/drive drive/organ drive/organ/drive/drive organ/bright/drive/organ electric/drive drive/organ/drive/bright',
                  'power/organ','bass/bass','bright','tom=tomhi floor=tomlo','rock'),
    'album': Band('cello/musicbox musicbox/cello/musicbox/cello musicbox/cello/chimes/musicbox',
                  'felt/harp','pizzlow/cello','violin','kick=cajon rim=triangle tick=block','hall'),
    'chalk': Band('pizz/piccolo pizz/piccolo/spicc/pizz piccolo/pizz piccolo/pizz/xylophone/pizz pizz/piccolo/marimba/spicc',
                  'spicviola/marimba','bassoon/pizzlow','pizz','snare=roper tom=tomhi floor=tomlo tick=block','parade'),
    'tabs': Band('glass/pluck pluck/pulse/glass/pluck tine/glass pulse/pluck/pulse/glass pluck/pulse/fm/glass',
                 'glass/tine','sub/rubber','vibes','rim=claps hat=shakerb','club'),
    'paw': Band('whistle/guitar/clarinet/pizz whistle/guitar/pizz/whistle strum/guitar whistle/guitar',
                'guitar/pizz','upright/upright','pizz','rim=cajonedge tick=claves tom=bongo floor=bongol','jazz'),
    'bleachers': Band('horn/choir horn/trumpet/horn/choir trumpet/horn/choir/trumpet horn/trumpet/section/horn',
                      'piano/power','tuba/bass','trombone','rim=claps snare=roper kick=orcbass','parade'),
    'drizzle': Band('wine/vibes vibes/harp wine/vibes/harp/vibes',
                    'felt/harp','sub/pizzlow','chimes','kick=cajon rim=triangle tick=sleigh','hall'),
    'orbit': Band('fm/orbit orbit/fm/orbit/section orbit/fm/pulse/section choir/wine fm/section/pulse/fm orbit/fm/orbit/section',
                  'pulse/saw','reese/sub','choir','floor=orcbass','space'),
    'glider': Band('tine/ocarina flute/tine/ocarina/flute tine/ocarina/flute/ocarina wine/flute',
                   'rhodes/vibes','round/pizzlow','flute','rim=block tick=triangle shake=shakerb','hall'),
    'margin': Band('organ/alto organ/alto/organ/saxello alto/organ/clav/alto organ/alto/organ/tine',
                   'clav/section','bass/round','sttrumpet','rim=claps tick=tamb','skyline'),
    'outtake': Band('trumpet/trombone/clav/trumpet trumpet/clav/stbone/trumpet organ/sttrumpet/clav/organ trumpet/trombone trumpet/clav/alto/trumpet',
                    'organ/power','bass/bass','stbone','tom=bongo floor=bongol tick=agogo','rock'),
    'lesson': Band('pizz/marimba marimba/pizz/balafon/marimba balafon/marimba/pizz/balafon marimba/pizz/balafon/mbira',
                   'cembalo/pizz','pizzlow/pizzlow','kalimba','rim=loghi kick=logdrum shake=shaker tick=claves','wood'),
    'sheet': Band('accordion/strum/accordion/strum accordion/strum/accordion/accordion strum/soprano accordion/strum',
                  'strum/guitar','upright/upright','soprano','rim=tek snare=darb hat=shaker open=tamb tick=block','courtyard'),
    'projection': Band('section/piano piano/violin/section/piano piano/section/violin/section violin/piano/section/violin',
                       'harp/spicviola','cello/cello','viola','kick=orcbass rim=block snare=roper shake=shakerb','hall'),
    'drawer': Band('felt/cello cello/viola/cello/cello cello/musicbox/cello/viola',
                   'electric/felt','upright/pizzlow','cembalo','kick=cajon rim=steel hat=shaker','tape'),
    'voucher': Band('muted/piano piano/alto/piano/muted piano/muted/piano/alto clarinet/alto/piano/piano piano/alto/piano/muted',
                    'piano/organ','upright/upright','stbone','rim=claves tick=cabasa','jazz'),
    'rewind': Band('harmonica/rhodes rhodes/saxello/harmonica/rhodes saxello/rhodes/harmonica/saxello rhodes/harmonica',
                   'electric/felt','round/upright','vibes','rim=cajonedge hat=shakerb','tape'),
    'crease': Band('harp/metal harp/fm/cembalo/harp metal/harp/fm/harp vibes/metal/harp/vibes harp/fm/cembalo/glass',
                   'cembalo/pulse','acid/rubber','harp','tick=triangle rim=steel','arcade'),
    'butter': Band('tine/whistle/tine/whistle tine/clarinet/tine/whistle whistle/tine/piano/clarinet tine/piano/whistle/tine',
                   'piano/electric','upright/bass','xylophone','rim=block tom=bongo floor=bongol','tight'),
    'silent': Band('mbira/pulse pulse/mbira/pulse/bit mbira/pulse/kalimba/pulse fm/kalimba/bit/fm musicbox/mbira pulse/mbira/pulse/bit',
                   'square/glass','reese/acid','mbira','tick=clicker rim=block','arcade'),
    'dawn': Band('felt/guitar guitar/harmonica/guitar/oboe guitar/violin/oboe/guitar guitar/violin/piano/trumpet',
                 'piano/strum','upright/pizzlow','violin','rim=claps floor=tomlo tom=tomhi hat=shaker snare=frameh','courtyard'),
}


# Keep a single register per player per piece. A small instrument takes the
# upper part, the low winds and solo cello answer below the melody.
REGISTER = {
    'trombone':55,'stbone':55,'horn':56,'sthorn':57,'cello':54,'bassoon':53,
    'viola':62,'tenor':61,'glock':86,'chimes':78,'wine':78,'piccolo':85,
    'soprano':81,'xylophone':78,'ocarina':77,'recorder':73,'bamboo':73,
    'saxello':71,'musicbox':78,'flute':72,'erhu':70,'violin':71,
}

# Sustained chord colours. Keep the upper string desk behind the singer.
LINING = {
    'steam':'viola', 'sugar':'viola', 'glider':'choir', 'dawn':'section',
    'projection':'section', 'chalk':'bassoon', 'bleachers':'horn', 'sheet':'organ',
    'album':'viola', 'drawer':'organ', 'drizzle':'section', 'rewind':'rhodes',
    'bus17':'organ', 'outtake':'organ', 'margin':'section', 'sunset':'rhodes',
    'dot':'organ', 'reverse':'felt', 'stripes':'choir', 'orbit':'choir',
}

# Bring a new desk in for a particular four-bar reply. The notes, including
# quiet hat pickups played on a different instrument, stay on the same grid.
RELAYS = {
    ('crease','V',4): {'bass':'round','comp':'glass','hat':'shakerb','snare':'claps'},
    ('orbit','B',4): {'bass':'reese','comp':'spicviola','hat':'shaker','rim':'tomhi'},
    ('paw','A',4): {'bass':'pizzlow','comp':'rhodes','rim':'claves','brush':'cabasa'},
    ('butter','B',4): {'bass':'upright','comp':'cembalo','ride':'shaker','snare':'cajonedge'},
    ('invite','F',0): {'comp':'pluck','hat':'block','snare':'claps'},
    ('margin','V',4): {'comp':'electric','open':'tamb','snare':'claps'},
    ('dawn','F',0): {'bass':'bass','hat':'tamb','snare':'snare'},
}


def register(name, centre):
    if name not in REGISTER:
        return 0
    return 12*round((REGISTER[name]-centre)/12)


def seating(name, plan, events):
    """Player, concert pitch and section for each notated event."""
    score = SCORE[name]
    band = PLAYERS[name]
    lead = dict(zip(score.form,band.solo.split(),strict=True))
    last = {}
    patches = []
    voices = {}
    bass = band.bass.split('/')
    chords = band.comp.split('/')
    drums = dict(token.split('=') for token in band.drums.split())
    tonic = root(score.key)
    for e in events:
        section,j,_ = plan[e.tick//16]
        swap = change_players(section,j)
        p = e.pitch
        if e.part=='lead':
            group = lead[section].split('/')
            assert length(section)%len(group)==0
            player = group[j*len(group)//length(section)]
            p -= transpose(e.voice,tonic)
            voices.setdefault(player,[]).append(p)
        elif e.part=='answer':
            player = band.reply
        elif e.part=='comp':
            player = chords[int(swap)]
        elif e.part=='bass':
            player = bass[int(swap)]
        elif e.part=='beat':
            player = drums.get(e.voice,e.voice)
        else:
            assert e.part=='pad'
            player = LINING.get(name,e.voice)
        relay = RELAYS.get((name,section,j//4*4),{})
        player = relay.get(e.voice if e.part=='beat' else e.part,player)
        patches.append((player,p,section))
    for player,keys in voices.items():
        last[player] = register(player,(min(keys)+max(keys))/2)
    for event,(player,p,section) in zip(events,patches):
        if event.part=='lead':
            p += last[player]
        elif event.part=='answer':
            p += register(player,62)
        elif event.part=='comp' and player in ('section','vibes'):
            p += 12
        # Hand the outer notes to an adjacent desk instead of shifting a
        # single recording eight semitones out of its natural range.
        if player=='section' and p<55:player='viola'
        if player=='piccolo' and p<77:player='flute'
        if player=='wine' and p<73:player='vibes'
        if player=='saxello' and p<60:player='alto'
        if player=='glock' and p<76:player='vibes'
        if player=='chimes' and p>86:player='glock'
        yield event,player,p,section


def accents(name, plan):
    """Small percussion phrases independent of the playable drum lanes."""
    for bar,(section,j,_) in enumerate(plan):
        def stroke(t,sound,level,pan):
            return bar*16+t,sound,level,pan
        if name=='reserve' and section in 'AB' and j%4!=3:
            yield stroke(6 if j%2 else 5,'conga',.057,-.27)
            yield stroke(10 if j%2 else 12,'congas',.041,-.43)
            if section=='B':
                yield stroke(14,'conga',.046,-.26)
        elif name in ('steam','sugar'):
            if name=='steam' and not j and section in 'IF':
                yield stroke(0,'gong',.068,.31)
            if section in 'BF' and j in (0,3,5,6):
                yield stroke(8 if name=='steam' else 6,'framed',.064,-.23)
        elif name=='dot' and section in 'BV' and j%2==1:
            yield stroke(3,'agogo',.045,.34)
            yield stroke(10,'agogol',.038,.33)
        elif name in ('sheet','outtake','dawn') and section in 'AFB' and j==3:
            yield stroke(12,'tambar',.049,-.32)
        elif name=='chalk' and section=='D' and j in (1,3):
            yield stroke(11,'rattle',.042,.29)
            yield stroke(14,'rattle',.051,-.19)
        elif name=='margin' and section in 'BF' and j%4<3:
            for t in (2,6,10,14):
                yield stroke(t,'tamb',.031 if t%8==6 else .018,-.45)
        elif name=='switch' and section=='V' and j in (0,2):
            for t in (7,10,11):
                yield stroke(t,'rattle',.033,-.37)
        elif name=='watch' and ((section=='I' and j<2) or (section=='E' and j==2)):
            for t in (0,4,8,12):
                # Tick and tock recede when the harmonica enters.
                yield stroke(t,'clicker' if t%8 else 'block',.029 if not j else .018,.4)
        elif name=='silent' and section=='A' and j==7:
            for t in (4,6,7,12,13,14):
                yield stroke(t,'clicker',.036 if t%2 else .048,.4 if t%2 else -.4)
        elif name=='drizzle' and section=='I' and j==0:
            yield stroke(2,'triangle',.025,-.41)
            yield stroke(5,'steel',.018,.37)
        elif name=='bleachers' and section=='F' and j<4:
            yield stroke(4,'claps',.071,-.51)
            yield stroke(12,'claps',.064,.56)


# Short, through-composed responses to silence or a held melody note.
# (section + bar, voice, semitone register, level, pan, strokes)
# Each stroke is the sixteenth offset, scale degree, then gate in sixteenths.
# They sit behind the charted events. No existing attack is moved.
RESPONSES = {
    'invite': [
        ('I0','bit',12,.031,.47,[(0,1,1),(1,3,1),(2,5,1),(3,8,1)]),
        ('B3','marimba',0,.047,-.46,[(3,3,1.3),(6,6,1.2),(9,8,2.1)]),
    ],
    'watch': [('A7','folkharp',0,.055,.33,[(8,1,3),(9,5,3),(10,8,3),(11,10,3)])],
    'dropzone': [
        ('A7','stbone',-12,.065,.31,[(4,5,1),(7,7,1),(12,9,1.1),(13,7,1.2),(15,5,1)]),
        ('F7','sthorn',-12,.068,.32,[(0,6,2.1),(6,8,1),(8,6,2.9)]),
    ],
    'reserve': [('A7','guitar',-12,.058,.51,[(12,9,1.25),(14,7,1.3),(15,5,.9)])],
    'steam': [
        ('A7','tranh',0,.056,.37,[(10,1,3.4),(11,2,2.8),(12,3,3),(13,5,2.5),(14,6,2),(15,8,2)]),
        ('F7','folkharp',0,.042,.35,[(4,5,4),(6,3,2),(8,2,2),(10,1,5)]),
    ],
    'grip': [('B3','pizz',0,.063,.44,[(10,2,1.3),(12,5,1.6),(15,7,.86)])],
    'sunset': [('A7','electric',0,.051,.44,[(5,2,2.2),(7,5,2),(9,7,2.3),(11,9,3)])],
    'sugar': [('A7','tranh',0,.049,.4,[(2,5,2.9),(5,3,2.6),(7,2,1.6),(8,1,3.1)])],
    'menu3': [('A7','muted',0,.046,.34,[(6,2,1.4),(8,5,2.3),(12,7,1.5),(14,9,1.5)])],
    'bus17': [
        ('A7','bright',0,.064,.48,[(4,2,1.7),(6,5,1.8),(10,7,2.5),(13,9,1.7),(15,12,1.1)]),
        ('F0','drive',0,.041,.45,[(0,4,3.3),(6,6,1.4),(8,4,2.6)]),
    ],
    'album': [('I0','musicbox',12,.039,-.45,[(10,1,2),(13,3,1.3),(14,6,2)])],
    'tabs': [('I0','pluck',12,.039,.38,[(0,4,1.55),(3,6,1.4),(5,8,.9)])],
    'paw': [('A7','pizz',0,.061,.3,[(8,3,1.6),(10,5,1.4),(13,8,1.2),(14,5,1.1)])],
    'bleachers': [('B0','trombone',-12,.041,.39,[(0,8,6.6),(8,4,2.3),(12,6,2.6)])],
    'drizzle': [('A7','vibes',12,.034,.39,[(6,1,3.6),(11,3,2),(14,6,1.8)])],
    'orbit': [
        ('A7','pluck',12,.047,.48,[(8,1,2),(9,3,2),(10,6,2),(11,8,1),(12,10,1),(13,8,1),(14,6,1),(15,3,1)]),
        ('F0','spicc',0,.051,-.48,[(0,4,2),(3,6,1.4),(6,8,2),(10,11,1.6),(13,8,1)]),
    ],
    'glider': [('A7','harp',0,.043,.34,[(3,1,5),(6,5,4),(9,8,3),(12,10,3)])],
    'margin': [('A7','spicc',0,.052,.37,[(9,3,1.2),(10,5,1.4),(13,8,2.2),(15,5,.9)])],
    'projection': [
        ('A7','harp',0,.045,-.42,[(5,1,4),(8,5,4),(10,8,3),(12,10,3),(13,12,2),(14,15,2)]),
        ('B0','horn',-12,.036,.32,[(0,8,7),(8,6,5.6)]),
    ],
    'drawer': [('A7','cembalo',0,.032,.42,[(4,3,3),(7,6,2),(11,8,3),(14,10,2)])],
    'butter': [('A7','clarinet',-12,.052,.29,[(6,5,1.7),(10,8,2.1),(12,10,1.6),(14,12,1.4)])],
    'dawn': [('I0','horn',0,.029,.4,[(2,1,3.8),(6,3,2),(8,5,5.5)])],
}


def responses(name,plan):
    starts = {section+str(j):16*bar for bar,(section,j,_) in enumerate(plan)}
    tonic = root(SCORE[name].key)
    for cue,voice,register,gain,pan,notes in RESPONSES.get(name,()):
        for t,degree,duration in notes:
            key = tonic+register+scale(degree)
            yield starts[cue]+t,voice,key,duration,gain,pan
