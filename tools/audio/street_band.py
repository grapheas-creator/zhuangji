"""Play the street scores into an event list shared by the mix and four note charts."""
from dataclasses import dataclass
from street_scores import SCORE


@dataclass(frozen=True)
class Band:
    kit: str
    bass: str
    backing: str
    figure: str
    kick: str
    backbeat: str
    ticks: str
    line: str
    riff: str
    swing: float = 0.


# Hex digits are sixteenth positions. Two strings separated by a slash are
# alternate bars. Bass/comp notes use position followed by chord member.
# r = root, t = third, f = fifth, s = seventh, o = octave, n = approach.
# '+' in the comp part strums a voiced chord.
BANDS = {
    'pixel': Band('chip','rubber','square','stab', '08a/06a','4c','26ae','0r6f8oar/0r4o8fbrer','2+6+a+e+'),
    'porch': Band('wood','bass','guitar','strum', '08/08e','4c','048c','0r8f/0r8fct','0+4+7+8+c+e+', .16),
    'breaks': Band('break','acid','fm','stab', '06a/038b','4c/49c','02468ace','0r3r6oaf/0r6f8oar','3+8+d+/2+6+b+e+'),
    'bossa': Band('wood','bass','guitar','pluck','068e','36a/48b','02468ace','0r6f8fer','0+3+6+a+c+/0+4+7+b+e+',.06),
    'lantern': Band('skin','pizz','zither','pick','08a/068','4c','0268ae','0r8fco/0r6f8tco','0r3f6o8tatcfef'),
    'pluck': Band('wood','pizz','felt','stab','08/0a','4c','26ae','0r8o/0r8tcf','4+c+/4+a+e+',.14),
    'tape': Band('lofi','sub','rhodes','pad','07a/068e','4c','0268ace','0r7oaf/0r8fcneo','0+9+/0+6+b+',.22),
    'funk': Band('live','bass','clav','chop','03a/069e','4c','02468ace','0r3o6r9fafdo/0r2r6o8fbtdo','2+7+9+d+/3+6+a+c+f+',.09),
    'city': Band('live','bass','tine','stab','069/038a','4c','0268ace','0r6f9tcnen/0r3o6f8oar','0+7+a+/2+6+9+e+',.09),
    'factory': Band('steel','rubber','clav','chop','048b/069c','4c','02368abe','0r2r6o8farco/0r4r7f9obfer','0+3+7+b+/2+6+8+e+'),
    'paper': Band('skin','pizz','harp','pick','06a/08c','4b/4c','0368be','0r6oaf/0r4t8fct','0r3t6f8oatbfer'),
    'garage': Band('break','sub','organ','stab','07a/028b','4c','02679abe','0r7faf/0r2r8obf','2+6+9+e+/0+7+a+d+',.24),
    'swing': Band('jazz','bass','rhodes','chop','08/0ae','4c','0468ce','0r4t8fcn/0r4f8tcn','0+6+c+/4+a+e+',.31),
    'skate': Band('rock','bass','power','chug','028a/068e','4c','02468ace','0r2r4r6f8rarcren','0+2+4+6+8+a+c+e+'),
    'lullaby': Band('soft','pizz','felt','pick','08','4/c','048c','0r8f/0r8o','0r2f4o8tatcf',.10),
    'march': Band('parade','bassoon','piano','stab','08/08e','4c/4bcf','048c','0r8f/0r8tcf','4+c+/4+6+c+e+'),
    'house': Band('dance','sub','glass','stab','048c','4c','26ae','2r6raoef/2r6faoeo','0+6+a+/0+7+a+e+'),

    'brush': Band('jazz','bass','guitar','strum','08/06a','4c','0268ce','0r8f/0r6f8ocf','0+6+8+e+/0+4+9+e+',.23),
    'anthem': Band('parade','bass','piano','roll','04a/08a','4c','048ace','0r4f8oaf/0r4t8fcn','0+4+8+c+/0+6+8+a+c+'),
    'rain': Band('soft','sub','felt','pick','0a/08','48/c','0268ae','0ratco/0r8f','0r4f7tbo/0r3f8tco',.08),
    'velocity': Band('break','reese','pulse','chop','0a/038a','4c','02468ace','0r6fao/0r3r8fao','0+3+6+9+c+/0+4+7+b+e+'),
    'dream': Band('soft','rubber','rhodes','pad','08/0b','4c','246ace','0r8o/0r8tbf','0+8+/0+a+'),
    'disco': Band('dance','bass','clav','chop','048c','4c','0268ace','0r2o4r7o8rarcoef','2+6+7+a+e+/2+5+9+b+e+'),
    'ska': Band('rock','bass','organ','chop','048c/068','48c/4c','0268ae','0r4t8fco/0o4f8tcn','2+6+a+e+'),
    'clock': Band('wood','pizz','musicbox','pick','048/08c','4c','02468ace','0r4t8f/0r8tco','0f2t4o6t8fatarct'),
    'ferry': Band('skin','bass','guitar','strum','068/038b','36c/4ac','0368be','0r6f8oen/0r3t8fbf','0+3+6+8+b+e+'),
    'reel': Band('parade','cello','harp','pick','08/048a','4c','02468ace','0r8f/0r4f8oct','0r2f4t6f8oafctef'),
    'dust': Band('lofi','bass','guitar','pick','08/0a','4c','26ae','0r8f/0r8t','0r4f6t8ocf/0r2f4t8oafct',.18),
    'shuffle': Band('jazz','bass','piano','chop','04a/068','4c','0468ce','0r4t8fco/0o4f8tcn','0+6+a+c+/0+4+8+e+',.30),
    'cassette': Band('lofi','bass','organ','pad','03a/08b','4c','0268ae','0r3f8oaf/0r6t8fco','0+7+/0+4+b+',.12),
    'mirror': Band('steel','acid','fm','pick','036a/048c','4c','02468ace','0r3t6fao/0o4f8tcr','0r2t4f6o8satcfer'),
    'boogie': Band('live','bass','tine','chop','069c/03a','4c','02468ace','0r2o4t6f8oafcten','2+4+7+a+e+/0+3+6+9+c+',.17),
    'glitch': Band('chip','reese','square','chop','029/06ab','48c/4c','0267abef','0r2r9o/0r6faoen','4+6+c+/2+a+b+e+'),
    'sunrise': Band('live','bass','piano','roll','08a/068','4c','02468ace','0r6f8o/0r4t8fcn','0+4+8+a+/0+6+8+c+e+'),
}

# Shaken seeds, brushed cymbal and ghost strokes sit behind the slower
# arrangements. Their pickups also carry the fast chart through a held note.
ORNAMENT = {
    'porch': ('shake','3b/79e'), 'pluck': ('tick','3/79'), 'lullaby': ('shake','37e/69d'),
    'swing': ('brush','2a/27a'), 'march': ('rim','26a/26e'), 'dream': ('shake','39/7b'),
    'brush': ('brush','3b/27'), 'anthem': ('rim','26/2ae'), 'clock': ('tick','b/3'),
    'dust': ('brush','39d/7be'), 'reel': ('shake','5d/39'), 'sunrise': ('hat','3b/7d'),
    'shuffle': ('brush','27a/2ab'), 'ferry': ('shake','5d/29'),
}


def length(section):
    return 4 if section in 'IDE' else 8


def position(tick, swing):
    # Move the eighth offbeat towards the last triplet. Keep the grid
    # monotone for sixteenth pickups, and bar lines exactly on the clock.
    return tick + min(tick % 4, 4-tick % 4)*swing


def scale(n):
    return (n-1)//7*12 + (0,2,4,5,7,9,11)[(n-1)%7]


def root(key):
    return 12*(int(key[-1])+1)+'C.D.EF.G.A.B'.index(key[0])-int('b' in key)


def choose(s, i):
    parts=s.split('/')
    return parts[i%len(parts)]


def notes(s, i):
    v=choose(s,i)
    assert len(v)%2==0
    return [(int(n,16),part) for n,part in zip(v[::2],v[1::2])]


def tune_line(line):
    assert len(line) in (8,16)
    unit=16//len(line)
    for i,ch in enumerate(line):
        if ch in '.-':
            continue
        j=i+1
        while j<len(line) and line[j]=='-':
            j+=1
        deg={'x':-1,'y':-2,'z':-3}.get(ch)
        yield i*unit, int(ch,16) if deg is None else deg, (j-i)*unit


@dataclass(frozen=True)
class Event:
    tick: int
    voice: str
    pitch: int
    gate: float
    level: float
    pan: float
    part: str
    lag: float = 0.


def compose(song):
    s=SCORE[song]
    b=BANDS[s.style]
    tonic=root(s.key)
    assert len(s.a.split())==len(s.b.split())==8
    chords=s.chords.replace(' ','')
    assert len(chords)==16
    plan=[]
    for section in s.form:
        start={'I':0,'A':0,'B':8,'F':8,'V':0,'D':4,'E':12}[section]
        for j in range(length(section)):
            plan.append((section,j,start+j))
    lines=(s.a+' '+s.b).split()
    events=[]
    for bar,(section,j,idx) in enumerate(plan):
        d=int(chords[idx])
        following=int(chords[plan[(bar+1)%len(plan)][2]])
        end=bar==len(plan)-1
        intro=section=='I'
        bridge=section=='D'
        hook=section in 'BF'
        last=section in 'EF'
        swap=section=='V'
        soft=b.kit in ('wood','soft','lofi','jazz')
        one=tonic+scale(d)
        def fold(p,lo):
            return lo+(p-lo)%12
        def put(t,inst,pitch,gate,gain,pan,part,lag=0.):
            events.append(Event(16*bar+t,inst,pitch,gate,gain,pan,part,lag))
        def hit(t,dr,gain,pan=0):
            put(t,dr,0,1,gain,pan,'beat')
        # The first downbeat of a section opens the cymbal or breathes in.
        drop=(intro and j<2) or bridge and j<2
        pump=1.10 if hook else .87 if drop else .98
        if j==0 and (hook or swap):
            hit(0,'bloom',.041 if soft else .068,.32)
        if j==length(section)-1 and not end and not soft:
            hit(12,'lift',.053,-.23)
        for k in choose(b.kick,j):
            t=int(k,16)
            if end and t>6:continue
            hit(t,'kick',(.164 if soft else .223)*pump*(1 if t%4==0 else .78))
        for k in choose(b.backbeat,j):
            t=int(k,16)
            if end and t>=8:continue
            hit(t,'rim' if drop or soft else 'snare',(.091 if soft else .146)*pump*(1 if t%4==0 else .63),-.06)
        for m,k in enumerate(choose(b.ticks,j)):
            t=int(k,16)
            if end and t>7:continue
            hand='ride' if hook and b.kit in ('rock','live','jazz') and t%4==0 else 'hat'
            if b.kit in ('dance','garage','skin') and t%4==2:hand='open'
            hit(t,hand,(.032 if soft else .046)*pump*(.61 if m%2 else 1),.36)
        if not end and j%4==3:
            fill=('rim','tick','rim') if soft else ('tom','snare','floor')
            for m,t in enumerate((10,13,15) if j==7 else (11,14)):
                hit(t,fill[m],(.055 if soft else .097)*(1+m*.15),-.38+m*.31)
        # A pickup into the next bar, in the character of the section.
        if not end and not drop and j%4!=3:
            if b.kit in ('rock','chip','steel','parade','dance'):
                for t in ((3,11) if j%2==0 else (7,13,15)):
                    if format(t,'x') not in choose(b.ticks,j):
                        hit(t,'hat' if t!=15 else 'snare',.039 if t!=15 else .059,-.38)
            elif hook and b.kit in ('wood','skin','jazz'):
                hit(11 if j%2 else 7,'tick',.041,-.44)
        if s.style in ORNAMENT and not end and not drop:
            dr,strokes=ORNAMENT[s.style]
            for k in choose(strokes,j):
                hit(int(k,16),dr,.039 if hook else .031,-.46)
        # Walking figures and octave answers use a separate register from the chords.
        tones={ch:tonic+scale(d+2*i) for i,ch in enumerate('rtfs')}
        tones['o']=one+12
        low=fold(one,32 if b.bass in ('bass','sub','reese') else 36)
        bass=notes(b.line,j)
        for m,(t,ch) in enumerate(bass):
            if end and t>=8:continue
            p=fold(tonic+scale(following),35)-1 if ch=='n' else low+tones[ch]-one
            gate=(bass[m+1][0] if m+1<len(bass) else 16)-t
            level=.124 if b.bass=='bass' else .105
            put(t,b.bass,p,gate*(.74 if gate<=4 else .88),level*pump*(1 if m==0 else .81),0,'bass')
        voicing=sorted(fold(tones[ch],50) for ch in ('rtfs' if b.kit in ('jazz','wood','lofi','live') else 'rtf'))
        if b.backing=='power':
            voicing=[low+12,low+19,low+24]
        comp=notes(b.riff,j)
        for m,(t,ch) in enumerate(comp):
            if end and t>=8:continue
            if ch!='+':
                pitches=[fold(one,48)+tones[ch]-one]
            else:
                pitches=voicing if m%2==0 else list(reversed(voicing))
            gap=(comp[m+1][0] if m+1<len(comp) else 16)-t
            ratio={'chop':.36,'chug':.65,'roll':.85,'pick':1.13,'stab':.60,'pad':1,'strum':.78,'pluck':.8}[b.figure]
            for ix,p in enumerate(pitches):
                lag=(.011 if b.figure in ('strum','roll') else .002)*ix
                gain=.036 if ch=='+' else .066
                if b.backing in ('power','clav','square'):gain*=.78
                put(t,b.backing,p,max(.65,gap*ratio),gain*(1.3 if drop else 1),
                    -.31+ix*.13,'comp',lag)
        if (last or (hook and not drop)) and b.kit not in ('chip','wood','jazz'):
            for ix,p in enumerate(voicing[:3]):
                put(0,'pad',p,15,.022,(-.68,.67,.29)[ix],'pad')
        # Keep the hook recognizable. The answer trades octaves and timbres
        # with the first voice. The break has its own strummed/picked line.
        melody=list(tune_line(lines[idx]))
        if intro and j<2:
            # Tease a chord shape before the first statement of the theme.
            contour=('rfto','ortf','ftor','trfo')[s.bpm%4 if not j else (s.bpm//5)%4]
            phrase=((0,4,10,12),(0,6,8,12),(0,3,6,10),(2,4,8,14))[(j+s.bpm)%4]
            melody=[(t, d+{'r':0,'t':2,'f':4,'o':7}[ch],min(4,u-t))
                    for t,u,ch in zip(phrase,(*phrase[1:],16),contour)]
        if section=='F' and j in (2,3,6):
            # Split the held notes into little turns for the final statement.
            varied=[]
            for t,n,span in melody:
                if span>=4:
                    varied.extend(((t,n,span-2),(t+span-2,n+(1 if j==3 else -1),2)))
                else:
                    varied.append((t,n,span))
            melody=varied
        if bridge:
            pattern=('rfto','otfr','rtfs','oftr')[j]
            melody=[(t, d+{'r':0,'t':2,'f':4,'o':7,'s':6}[ch],3) for t,ch in zip((0,3,8,12),pattern)]
        for m,(t,degree,span) in enumerate(melody):
            inst=s.answer if (intro or bridge or swap or section=='B' and j in (2,3)) else s.lead
            p=tonic+scale(degree)
            if inst=='cello':p-=12
            if inst in ('piccolo','musicbox') and p<76:p+=12
            if inst in ('sax','clarinet','reed','brass') and p>77:p-=12
            gate=max(1,span-.43)
            if intro and span==2:gate=1.12
            if swap and span>=4 and not end:
                put(t+span-2,s.lead,tonic+scale(degree+1 if j%2 else degree-1),1.3,.073,.32,'answer')
                gate-=1.7
            amp=.141 if span>=4 else .125
            if t%4:amp*=.91
            if inst in ('felt','guitar','piano','rhodes','tine'):amp*=1.16
            put(t,inst,p,gate,amp,-.065 if m%2 else .065,'lead')
            if last and (span>=4 or t==0):
                harmony=min((fold(v,p-10) for v in voicing),key=lambda n:abs(p-n-5))
                put(t,s.answer,harmony,gate*.95,.055,.36,'answer')
            if span>=6 and not end and not bridge:
                for a,member in enumerate(['f','t']):
                    put(t+span-4+a*2,s.answer,fold(tones[member],58),1.48,.059,.42,'answer')
        if end:
            put(0,'bloom',0,1,.053,-.27,'beat')
    return plan,events
