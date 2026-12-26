"""Soloists and rhythm-section desks. A space advances one section.

A slash marks a deliberate handover halfway through a long section.
The two comp/bass colours cover the verse and the chorus.
"""
from dataclasses import dataclass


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
    'invite': Band('marimba bit marimba bit bit/marimba',
                   'square/pizz','rubber/sub','marimba','tick=block rim=clicker','arcade'),
    'watch': Band('folkharp strum clarinet felt',
                  'guitar/folkharp','upright/pizzlow','felt','kick=cajon rim=cajonedge shake=shaker','wood'),
    # A clipped brass line cuts through the broken drum pattern.
    'dropzone': Band('tranh hollow unison muted tranh/reedpop unison',
                     'electric/hardpick','wirebass/reese','tranh','tom=tomhi floor=tomlo','club'),
    'reserve': Band('flute tine strum flute',
                    'guitar/rhodes','upright/upright','folkharp','rim=claves hat=shaker shake=cabasa tick=guiro','wood'),
    'steam': Band('tranh bamboo recorder bamboo',
                  'tranh/folkharp','pizzlow/pizzlow','recorder','rim=block open=shakerb tom=frameh floor=framed tick=triangle','courtyard'),
    'grip': Band('pizz kalimba pizz kalimba',
                 'pizz/mbira','pizzlow/bassoon','spicviola','rim=loghi kick=logdrum shake=shakerb tick=block','wood'),
    'reverse': Band('vibes dew electric/vowel',
                    'rhodes/electric','sub808/bass','dew','rim=cajonedge hat=shaker','tape'),
    'dot': Band('hollow vowel clav muted hollow/vowel',
                'electric/rhodes','sub808/logbass','clav','ride=cabasa rim=claps','tight'),
    'sunset': Band('dew/alto vowel electric/alto',
                   'rhodes/rhodes','bass/sub808','electric','tom=tomhi','skyline'),
    'switch': Band('bellpop hollow unison reedpop hollow/unison',
                   'clav/satin','wirebass/sub808','tranh','tick=steel rim=clicker floor=tomlo','tight'),
    # The plucked introduction hands the whole tune to a low bamboo flute.
    'sugar': Band('folkharp bamboo bamboo bamboo',
                  'folkharp/harp','pizzlow/cello','tranh','rim=claves open=shaker tick=block tom=frameh floor=framed','courtyard'),
    'stripes': Band('dew electric/vowel rhodes vowel reedpop/vowel',
                    'rhodes/hollow','sub808/wirebass','electric','rim=agogol tom=darb floor=bongol','club'),
    'menu3': Band('piano clarinet piano clarinet',
                  'piano/guitar','upright/upright','muted','tick=claves rim=cajonedge','jazz'),
    'bus17': Band('organ drive drive electric organ drive',
                  'power/power','bass/bass','bright','tom=tomhi floor=tomlo','rock'),
    'album': Band('cello musicbox cello/musicbox',
                  'felt/harp','pizzlow/cello','violin','kick=cajon rim=triangle tick=block','hall'),
    'chalk': Band('pizz guitar/bright marimba flute electric/pizz',
                  'electric/guitar','bass/pizzlow','pizz','tom=tomhi floor=tomlo tick=block','parade'),
    'tabs': Band('glass dew tine hollow/unison unison',
                 'hollow/satin','wirebass/rubber','bellpop','rim=claps hat=shakerb','club'),
    'paw': Band('whistle clarinet guitar whistle',
                'guitar/pizz','upright/upright','pizz','rim=cajonedge tick=claves tom=bongo floor=bongol','jazz'),
    'bleachers': Band('guitar electric reedpop violin/reedpop',
                      'guitar/strum','bass/bass','electric','rim=claps','parade'),
    'drizzle': Band('vibes harp vibes',
                    'felt/harp','sub/pizzlow','chimes','kick=cajon rim=triangle tick=sleigh','hall'),
    'orbit': Band('rhodes electric unison piano electric reedpop/unison',
                  'rhodes/satin','round/wirebass','rhodes','floor=orcbass','space'),
    'glider': Band('dew electric flute/vowel dew',
                   'rhodes/satin','round/sub808','flute','rim=block tick=triangle shake=shakerb','hall'),
    'margin': Band('clav/bright reedpop hollow reedpop/alto',
                   'electric/clav','bass/wirebass','electric','rim=claps tick=tamb','skyline'),
    'outtake': Band('trumpet clav organ trombone trumpet',
                    'organ/power','bass/bass','stbone','tom=bongo floor=bongol tick=agogo','rock'),
    'lesson': Band('pizz marimba balafon marimba/dew',
                   'electric/mbira','logbass/logbass','kalimba','rim=loghi shake=shaker tick=claves','wood'),
    'sheet': Band('accordion strum saxello accordion',
                  'strum/guitar','upright/upright','soprano','rim=tek snare=darb hat=shaker open=tamb tick=block','courtyard'),
    'projection': Band('felt/violin piano violin section/violin',
                       'harp/spicviola','cello/cello','viola','kick=orcbass rim=block snare=roper shake=shakerb','hall'),
    'drawer': Band('felt cello cello/viola',
                   'electric/felt','upright/pizzlow','cembalo','kick=cajon rim=steel hat=shaker','tape'),
    'voucher': Band('muted piano alto reedpop piano/muted',
                    'piano/rhodes','upright/logbass','stbone','rim=claves tick=cabasa','jazz'),
    'rewind': Band('harmonica rhodes saxello harmonica',
                   'electric/felt','round/upright','vibes','rim=cajonedge hat=shakerb','tape'),
    'crease': Band('harp bellpop unison vibes bellpop/unison',
                   'dew/satin','sub808/wirebass','harp','tick=triangle rim=steel','arcade'),
    'butter': Band('tine whistle piano whistle',
                   'piano/electric','upright/bass','xylophone','rim=block tom=bongo floor=bongol','tight'),
    'silent': Band('mbira pulse/vowel hollow/unison mbira bit vowel/unison',
                   'square/glass','wirebass/acid','mbira','tick=clicker rim=block','arcade'),
    'dawn': Band('felt guitar violin guitar/violin',
                 'piano/strum','upright/pizzlow','cello','rim=claps floor=tomlo tom=tomhi hat=shaker','courtyard'),
}


# Sustained chord colours. Keep the upper string desk behind the singer.
LINING = {
    'steam':'viola', 'sugar':'viola', 'glider':'choir', 'dawn':'section',
    'projection':'section', 'chalk':'bassoon', 'bleachers':'section', 'sheet':'organ',
    'album':'viola', 'drawer':'organ', 'drizzle':'section', 'rewind':'rhodes',
    'bus17':'organ', 'outtake':'organ', 'margin':'satin', 'sunset':'rhodes',
    'dot':'organ', 'reverse':'felt', 'stripes':'choir', 'orbit':'section',
}


def seating(name,plan,events):
    """The lead sheet has already assigned each pitched part in concert pitch."""
    drums=dict(token.split('=') for token in PLAYERS[name].drums.split())
    for event in events:
        player=drums.get(event.voice,event.voice) if event.part=='beat' else event.voice
        yield event,player,event.pitch,plan[event.tick//16][0]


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
        elif name=='margin' and section=='V' and j in (5,7):
            yield stroke(5,'tamb',.032,-.36)
            yield stroke(13,'tamb',.024,-.24)
        elif name=='margin' and section in 'BF' and j%4<3:
            for t in (2,6,10,14):
                yield stroke(t,'tamb',.031 if t%8==6 else .018,-.45)
        elif name=='switch' and section=='V' and j in (0,2):
            for t in (7,10,11):
                yield stroke(t,'rattle',.033,-.37)
        elif name=='watch' and ((section=='I' and j<2) or (section=='E' and j==2)):
            for t in (0,4,7,10,13):
                # Tick and tock recede when the clarinet enters.
                yield stroke(t,'block' if t in (0,10) else 'clicker',.029 if not j else .018,.4)
        elif name=='silent' and section=='A' and j==7:
            for t in (4,6,7,12,13,14):
                yield stroke(t,'clicker',.036 if t%2 else .048,.4 if t%2 else -.4)
        elif name=='drizzle' and section=='I' and j==0:
            yield stroke(3,'triangle',.025,-.41)
            yield stroke(5,'steel',.018,.37)
        elif name=='bleachers' and section=='F' and j<4:
            yield stroke(4,'claps',.071,-.51)
            yield stroke(12,'claps',.064,.56)
