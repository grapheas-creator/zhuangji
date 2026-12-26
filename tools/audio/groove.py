"""Written rhythm sections for the dances, the band and the compound metres.

One hex digit is a position in a saved phrase. Its duration comes from
meter.clock, not a constant sixteenth. r, t, f, o, n are bass root, third,
fifth, octave and approach. + means a grip, otherwise a single inner voice.
"""
from street_band import notes

# Bass, harmony at the start, bass, harmony in the refrain. The figures are
# intentionally different even when two songs have the same time signature.
FIGURES={
    'switch':   ('0r3r6farer/0r6r8obf','2+5t7+b+e+/3t6+a+df',
                 '0r3f6r8rafcn/0r6f8rbrer','0+3t6+8+b+e+/0+6t8+afc+'),
    'dot':      ('0r3obf/0r7rafen/0r3f6rbr/0r5o9rdn','2+6tarb+/3+7+e+/2t6+b+df/2+7+bf',
                 '0r3f6far/0r7r9odf/0r6o8rbf/0r3f7rbr','0+6+9+df/0+3t7+a+/0+6+a+e+/0+7t9+d+'),
    'bleachers':('0r6f8r/0r8fcn','0r2t4f7t8ratcfet/0r3t6f8tafc+',
                 '0r4r6f8rarer/0r4r8fafcn','0+3t4+6+8+a+e+/0+4+6t8+b+c+'),
    'stripes':  ('0r7rbf/0r5f9rdn/0r6oarfn/0r7rbr','2+6+9+df/3+7t9+c+',
                 '0r3o7f9rbn/0r6f9rdr','0+3t6+9+d+/0+6f8+b+et'),
    'margin':   ('0r3o6f8rarbrer/0r2r6o8raodn','2+6+9+b+e+/2+5t7+a+d+',
                 '0r2o6f8rarcren/0r3o6r8faoer','0+2+6+9+bfe+/2+4+7ta+c+e+'),
    'tabs':     ('2r6rafer/2r6farer','2+6+a+e+/2t6+afe+',
                 '0r2o6r8faren/0r2f6rarer','2+6+a+e+/0+2t6+a+e+'),
    'lesson':   ('0r6fbr/0r7fardn','2t4f6t8oatct/0t3f6t9octet',
                 '0r3o6farer/0r6r9obfdn','2t6f9tbfet/0r4t6faocfet'),
    'crease':   ('0r6f8r/0r3o9fbr','0r3t6f8obt/0+6+9+ef',
                 '0r3f6rar/0r7f9rbn','0+3+6+8+b+e+/0+3+6f9+b+d+'),

    'album':   ('0r8f/0r8r','3+5+btdf/3t5fb+d+',
                '0r8f/0r5t8f','3+5+b+d+/0r3t5f8obtdf'),
    'butter':  ('0r8f/0r8o','3+5+b+d+/3+5tb+d+',
                '0r8f/0r8tdn','3+5+b+d+/3+5+b+df'),
    'watch':   ('0raf/0r7fan','4+7td+/4t7+df',
                '0r7far/0ratdn','0r4t7fa+df/0+7fa+dt'),
    'drizzle': ('0r8f/0r7f8r','0r3t4f8rbtcf/1t4+7t9fc+',
                '0r8rdn/0r7f8r','0r1t3f4o7t8r9tbfco/0r3t4f5t8o9fbtcf'),
    'glider':  ('0r8r/0r7f8o','1t4+9fc+/0+7f8td+',
                '0r7f8rfn/0r8tbn','0+3t5f8+btdf/0r4+7t9fc+'),
    'sheet':   ('0r8f/0r8rfn','4+7tc+ff/3t4+bfc+',
                '0r7f8r/0r8rbtfn','0r4+7t8fc+/1t3f4+9tbfc+'),
    'rewind':  ('0r4t8fco/0r4t8fcn','3+7+b+f+/0+7+8+f+',
                '0r3t4f8ocf/0r4t7f8ocn','0+3+7+8+b+f+/0+4+7t8+c+ff'),
    'reverse': ('0r7f8r/0r5t8fdn','0+7f9+c+/0+5t8+f+',
                '0r7f8obf/0r4t8fcn','0+4t7+b+c+/0+3t5f7t8+df'),
    'sunset':  ('0r6f9oef/0r7t8rbfdn/0r3o6f8rbn/0r6tarfn',
                '0+7+b+/0+6t9+e+/0+5f8+b+/0+7t9+d+',
                '0r3o6f8rbtdn/0r6f9oafen/0r7f8rbfdn/0r3t6f9obn',
                '0+6+9+d+/0+3f7+a+e+/0+7+8+df/0+6t9+b+'),
    'bus17':   ('0r2r4r6f8rarcrer/0r2r4r6r8farcren','0+2+4+6+8+a+c+e+/0+2+4+7+8+c+e+',
                '0r2r4r6f8rarcren/0r2r4r6r8oafcrer','0+6+8+e+/0+4+8+a+e+'),
    'sugar':   ('0r8f/0r6t8r','0r2t4f8ratct/0r4t6f8oatcf',
                '0r6f8r/0r8fcn','0r2t4f6t8oafctef/0t4f6t8ratcfet'),
    'orbit':   ('0raf/0r6faren','0+6ta+/0+7+e+',
                '0r6far/0r3f8ran','0+6+e+/0+3t9+'),
}
# Accompaniment can answer a tap between a pair of long melody notes.
TOUCH={
    'album':'harp','watch':'guitar','butter':'piano','glider':'rhodes',
    'drizzle':'felt','sheet':'guitar','reverse':'electric','sugar':'folkharp',
    'rewind':'electric','bus17':'electric','sunset':'rhodes','orbit':'rhodes',
}


def figures(name,s,j):
    if name not in FIGURES:return None
    bass,comp=FIGURES[name][2:4] if s in 'BF' else FIGURES[name][:2]
    if s in 'ID' and j<2:
        if name=='watch':bass,comp='0raf','4t7fdt'
        elif name=='bus17':bass,comp='0r8r','0+8+'
        elif name=='orbit':bass,comp='0r','0+'
        elif name in ('album','drizzle','glider','sugar','reverse'):
            bass='0r'
    if name=='bus17' and s=='D':bass,comp='0r8f','0+8+'
    if name=='orbit' and s=='V' and j<3:bass,comp='0r8r','0+8+'
    return dict(notes(bass,j)),dict(notes(comp,j))


def drums(name,s,j,last,add):
    """Balance the kit under the tune. Leave a breath before each new line."""
    hook=s in 'BF'
    thin=s in 'ID' and j<2 or s=='E' and j>=2
    lift=j%4==3
    weight=.72 if thin else 1.07 if hook else .94
    def play(voice,times,level,pan=0.,delay=0.):
        for n,value in enumerate(times):
            at=int(value,16)
            if last and at>=8:continue
            amount=level[n%len(level)] if isinstance(level,tuple) else level
            add(at,voice,0,1,amount*weight,pan,'beat',delay)
    if name in ('switch','crease'):
        half=name=='crease' or s in 'IV' and j<4
        play('kick',('03a','079','06b','036a')[j%4] if not thin else '0',(.23,.15,.19,.16))
        play('snare','8' if half else '4c',.156,-.03)
        if not thin:
            play('hat','02679ae' if j%2 else '02468ace',(.041,.031,.043,.022),-.35)
            if hook:play('open','2a' if j%2 else '6e',.045,.44)
            if lift:play('rim','def',(.034,.051,.067),.32)
    elif name=='dot':
        # A bass response after the third sixteenth. Drop the backbeat
        # to half-time while the hook is still in the low register.
        play('kick',('03b','07a','036b','059d')[j%4],(.241,.168,.185,.156))
        play('snare','4c' if hook else '8',.15,-.07,.008)
        play('rim','6e' if j%2 else '5d',.038,.44)
        if not thin:
            play('hat','0246aef' if j%2 else '02678ac',(.041,.029,.044,.016),-.38)
            if lift:play('open','e',.038,-.25)
    elif name=='bleachers':
        play('kick','08' if thin else '068a' if j%2 else '038',(.208,.15,.178,.155))
        if not thin:
            play('snare' if hook else 'rim','4c',(.127,.141),-.06)
            play('hat','02468ace' if hook else '26ae',(.037,.024,.036,.029),-.28)
            if hook:play('claps','4c',.059,.44,.013)
            if lift:play('tom','ab' if j==7 else 'e',.091,.24)
            if hook and not j:play('bloom','0',.041,.35)
    elif name=='stripes':
        play('kick',('0b','079','06b','03a')[j%4],(.241,.167,.202))
        play('snare' if hook else 'rim','4c',.14,-.13)
        play('hat','23569ae' if j%2 else '2679be',(.045,.027,.036),-.36)
        if j%2:play('open','6e',.042,.29)
        if lift:play('rim','7df',.039,.33)
    elif name in ('tabs','margin','lesson'):
        play('kick','08' if thin else '048c',(.226,.208,.216,.207))
        if not thin:
            play('hat','0268ae' if name=='lesson' else '048c',(.033,.024),-.39)
            play('open','26ae',(.04,.054),.36)
            play('rim' if name=='lesson' or name=='tabs' and hook else 'snare','4c',.128,-.18)
            if name=='lesson':
                play('shake','13679bdf',(.026,.038,.023),.37)
                play('tick','3b' if j%2 else '69e',.037,-.34)
            if lift:play('rim','be',(.04,.061),.33)
    elif name=='bus17':
        if s=='D' or s=='I' and not j:
            play('kick','08',.183)
            play('floor','8a' if j%2 else '8',.106,.24)
            play('hat','26ae',.036,-.33)
            if s=='D' and j>=2:play('snare','8',.148)
        else:
            play('kick',('028a','068b','028ae','068')[j%4],(.23,.165,.204,.172,.143))
            play('snare','4c' if not lift else '4',(.153,.166),-.06)
            play('ride' if hook else 'hat','02468ace' if not lift else '02468',
                 (.057,.029,.048,.039),.41 if hook else -.32)
            if j%4==1:play('open','e',.039,-.33)
        if not j and (hook or s=='A'):play('bloom','0',.06,.33)
        if lift:
            play('snare','ab' if j==7 else 'a',(.143,.084),-.07)
            play('tom','cd' if j==7 else 'c',(.118,.081),-.31)
            play('floor','e',.122,.32)
    elif name=='sunset':
        # Loose 16ths over a steady foot. The snare sits just behind the
        # closed hat. The bass anticipates, then leaves room for the alto.
        play('kick',('069','07b','036b','06a')[j%4],(.202,.145,.146,.164))
        play('hat','02468ace' if j%2==0 else '024678acd',(.035,.021,.031,.026),.32)
        play('snare' if hook else 'rim','4c',(.112,.127),-.14,.014)
        if hook:play('claps','4c',.035,.35,.023)
        if j%4==2:play('snare','7b',(.032,.026),-.14,.009)
        if lift:play('open','e',.035,.28)
    elif name in ('album','butter'):
        # Two waltz bars. A small left-hand lift on three instead of a
        # duple snare backbeat. The second waltz opens into a walking bass.
        if name=='album':
            play('kick','08' if not thin else '0',(.142,.109))
            play('brush','35bd' if not thin else '5d',(.019,.012),-.4)
            if not j and not thin:play('rim','0',.032,.43)
        else:
            play('kick','08',(.168,.139))
            play('ride' if hook else 'hat','0358bd',(.039,.027,.022),.31)
            play('brush','3b' if not lift else '35b',.035,-.25)
            if lift:play('rim','d',.046,-.23)
    elif name=='watch':
        play('kick','0a',(.164,.114))
        play('rim','4d' if not thin else 'd',(.078,.069),-.32)
        play('shake','047ad' if not hook else '024579acdf',(.027,.017,.024),.35)
        if lift and not thin:play('tick','7',.04,-.39)
    elif name in ('drizzle','glider','sheet'):
        # Different dances in two. Six eighths per bar, grouped 3 + 3.
        if name=='drizzle':
            play('kick','08',(.119,.091))
            play('brush','4c' if thin else '347bcf',(.014,.027,.013),-.37)
            if hook and j in (0,4):play('rim','8',.032,.45)
        if name=='glider':
            play('kick','08' if j%2==0 else '078',(.139,.083,.124))
            play('brush','4c',.044,-.32)
            play('shake','37bf' if not hook else '13579bdf',(.025,.031),.32)
            if hook:play('snare','4c',.068,-.09)
        if name=='sheet':
            play('snare','08',(.16,.137))
            play('rim','4c' if not lift else '4bcf',(.082,.072),-.24)
            play('hat','01345789bcdf' if hook else '1379bf',(.03,.019,.024),.33)
            if lift:play('open','c',.056,-.36)
    elif name in ('rewind','reverse'):
        play('kick',('08','078','038','08b')[j%4],(.17,.115,.137))
        play('snare' if hook else 'rim','4c',(.10,.112),-.13,.009)
        play('hat','0378bf' if thin else '03478bcf',(.047,.025,.032,.026),.35)
        if name=='rewind' and not thin:play('ride','048c',(.038,.031),.43)
        if name=='reverse' and hook:play('claps','4c',.048,-.36,.012)
        if lift:play('snare','df',(.051,.071),-.07)
    elif name=='sugar':
        play('framed','08' if not lift else '068',(.165,.115,.146))
        play('tick' if j%2 else 'rim','4c',(.048,.059),-.38)
        if not thin:play('open','26ae' if not hook else '0268aef',(.022,.016),.33)
        if hook and j%2:play('tom','e',.057,-.21)
    elif name=='orbit':
        if thin or s=='V' and j<3:
            play('kick','0',.189)
            play('rim','8',.118,-.18)
            play('hat','26ae',.042,.34)
        else:
            play('kick',('0a','06a','039','06a')[j%4],(.231,.185,.192))
            play('snare','4c',(.16,.154),-.04)
            play('hat','02468ace',(.045,.032,.042,.035),.3)
            play('rim','79' if j%2 else '7d',(.052,.041),-.28)
            if hook:play('open','2e' if j%2 else '6',.042,-.37)
            if lift:play('snare','ef',(.064,.092),-.12)
