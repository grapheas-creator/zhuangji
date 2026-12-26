"""Rhythmic choreography and instrument cues for the commission pieces."""
from dataclasses import dataclass
from street_scores import SCORE
from street_sections import PAGES, DUETS, CHANGES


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
    if isinstance(n,str):
        return {'u':8,'v':10,'w':6,'h':3}[n]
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
    line=line.replace('|','')
    assert len(line) in (8,16),line
    assert not line.startswith('-') and '.-' not in line,line
    unit=16//len(line)
    for i,ch in enumerate(line):
        if ch in '.-':
            continue
        j=i+1
        while j<len(line) and line[j]=='-':
            j+=1
        deg={'x':-1,'y':-2,'z':-3,'u':'u','v':'v','w':'w','h':'h'}.get(ch)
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


def parts(song):
    """Expand the written music once. Register stays constant across a phrase."""
    s=SCORE[song]
    verse,chorus=DUETS[song]
    notes={'A':s.a.split(),'B':s.b.split()}
    harmony=s.chords.replace(' ','')
    plan=[]
    for section in s.form:
        count=length(section)
        start={'I':0,'A':0,'B':8,'F':8,'V':0,'D':4,'E':12}[section]
        if section in notes:
            chords=harmony[:8] if section=='A' else harmony[8:]
            lines=notes[section]
            voices=[(s.lead,s.answer)[int(i)] for i in (verse if section=='A' else chorus)]
        else:
            chords,players,music=PAGES[song][section]
            lines=music.split()
            voices=players.split('/')
        assert len(chords)==len(lines)==count and count%len(voices)==0,song
        for j,line in enumerate(lines):
            if line=='=':line=notes['B'][j]
            voice=voices[j*len(voices)//count]
            plan.append((section,j,start+j,int(chords[j]),line,voice))
    return plan


def transpose(inst,tonic):
    if inst=='cello':return -12
    if (inst=='musicbox' and tonic<62) or (inst=='piccolo' and tonic<58):return 12
    if inst in ('sax','clarinet','bassoon','brass','reed') and tonic>=63:return -12
    return 0


# Different endings, rests before returns, and drum pickups for the ensembles.
CLOSE={'pixel':12,'skate':9,'funk':11,'factory':13,'swing':12,'glitch':9,'mirror':14,
       'garage':9,'march':12,'paper':9,'lantern':12,'velocity':8,'breaks':9,
       'clock':11,'pluck':13,'disco':10,'boogie':12,'house':12}
FILL={
    'chip':('tick','rim','tick'), 'rock':('tom','floor','snare'),
    'steel':('tick','tom','floor'), 'break':('snare','rim','kick'),
    'dance':('open','hat','snare'), 'parade':('snare','snare','floor'),
    'live':('tom','rim','snare'), 'skin':('tick','tom','rim'),
    'jazz':('brush','rim','ride'), 'lofi':('hat','rim','hat'),
    'wood':('shake','tick','rim'), 'soft':('brush','tick','shake'),
}


# Little answers in the gaps of the new parts. They sound the original easy
# taps even where the new drum part rests. Tokens are section, zero-based bar,
# sixteenth in hex, and chord member (or '*' for an unpitched accent).
ANSWERS = {
    'reserve':    ('tine',     'B7ct D34f'),
    'steam':      ('zither',   'I08f'),
    'reverse':    ('vibes',    'I04t'),
    'dot':        ('clav',     'B78r'),
    'sunset':     ('rhodes',   'F74t'),
    'switch':     ('piano',    'I08r'),
    'stripes':    ('rim',      'I04* I28* F48*'),
    'album':      ('musicbox', 'I04r B44f B64t B74r'),
    'tabs':       ('glass',    'F74f'),
    'bleachers':  ('tom',      'I08*'),
    'glider':     ('tine',     'I0cf E34t'),
    'outtake':    ('clav',     'F78r'),
    'sheet':      ('guitar',   'E34f'),
    'projection': ('piano',    'I08f'),
    'rewind':     ('rhodes',   'B7ct'),
    'silent':     ('kalimba',  'I08t A58t B54r B74f V58r F34t'),
}


def change_players(section,j):
    # Change the written groove and the players together for a whole phrase.
    return (section in 'BE' or section=='I' and j<2 or section=='D' and j>=2 or
            section=='V' and j<4 or section=='F' and j in (2,3,6))


def chart_guide(song):
    """Frozen attack, sustain and fingering cues used to author the four charts.

    The reference pitches affect hand choice. Do not substitute the concert
    score here: a new solo must not invalidate players' saved performances.
    """
    s=SCORE[song]
    home=BANDS[s.style]
    other=Band(home.kit,*CHANGES[s.style],home.swing)
    tonic=root(s.key)
    plan=parts(song)
    answer,cues=ANSWERS.get(song,('', ''))
    cues={key[:2]:(int(key[2],16),key[3]) for key in cues.split()}
    events=[]
    for bar,(section,j,idx,d,line,inst) in enumerate(plan):
        following=plan[(bar+1)%len(plan)][3]
        end=bar==len(plan)-1
        intro=section=='I'
        bridge=section=='D'
        hook=section in 'BF'
        last=section in 'EF'
        swap=section=='V'
        # Entire phrases change groove as a unit. The home rhythm returns
        # under a new melodic answer, never under a replay of the same eight bars.
        replace=change_players(section,j)
        b=other if replace else home
        soft=b.kit in ('wood','soft','lofi','jazz')
        one=tonic+scale(d)
        cut=CLOSE.get(s.style,8)
        thin=bridge or (swap and j<4) or (intro and j<2)
        response=s.lead if inst==s.answer else s.answer
        def fold(p,lo):
            return lo+(p-lo)%12
        def put(t,inst,pitch,gate,gain,pan,part,lag=0.):
            events.append(Event(16*bar+t,inst,pitch,gate,gain,pan,part,lag))
        def hit(t,dr,gain,pan=0):
            put(t,dr,0,1,gain,pan,'beat')
        # Leave space around the opening and let the middle eight move to
        # half time. A quiet bar carries a brushed pulse or just the picked line.
        drop=thin and (j<2 or swap and j<3)
        pump=1.06 if hook else .71 if drop else .83 if section=='E' else .96
        if not end and j in (3,7):pump*=1.06
        if j==0 and hook and not soft:
            hit(0,'bloom' if b.kit in ('live','rock','parade') else 'open',.062,.32)
        if j==length(section)-1 and not end and b.kit in ('dance','steel','break'):
            hit(11 if swap else 12,'lift',.043,-.23)
        kick=choose(b.kick,j)
        snare=choose(b.backbeat,j)
        ticks=choose(b.ticks,j)
        if thin and (b.kit in ('rock','chip','break','steel','parade','dance') or swap):
            kick='0' if j%2==0 else '0b'
            snare='8' if j%2==0 else '8d'
            ticks='26ae' if intro else '0369ce'
        if intro and j==0 or section=='E' and j>=2:
            snare=''
            kick='' if soft else '0'
        if bridge and (song in ('silent','orbit','paw','reserve') or soft):
            kick='0' if j>=2 else ''
            snare='8' if j in (1,3) else ''
            ticks='26ae' if j%2 else '048c'
        if end:
            kick='0' if soft else '0'+('8' if cut>=11 else '')
            snare='' if soft else ('8' if cut>8 else '')
        for k in kick:
            t=int(k,16)
            hit(t,'kick',(.164 if soft else .223)*pump*(1 if t%4==0 else .78))
        for k in snare:
            t=int(k,16)
            hit(t,'rim' if thin or soft else 'snare',(.091 if soft else .146)*pump*(1 if t%4==0 else .63),-.06)
        for m,k in enumerate(ticks):
            t=int(k,16)
            if end and t>=cut or intro and j==0 and t>8:continue
            hand='ride' if hook and b.kit in ('rock','live','jazz') and t%4==0 else 'hat'
            if b.kit in ('dance','skin') and t%4==2:hand='open'
            if b.kit in ('soft','jazz') and not hook:hand='brush'
            if b.kit=='wood' and replace:hand='shake'
            hit(t,hand,(.034 if soft else .046)*pump*(.65 if m%2 else 1),.36)
        if not end and j%4==3 and section!='E':
            roll=FILL[b.kit]
            strokes=(10,13,15) if j==7 else (11,14)
            if bridge:strokes=(9,12,14)
            if soft and not hook:strokes=(14,)
            for m,t in enumerate(strokes):
                hit(t,roll[m],(.048 if soft else .081)*(1+m*.11),-.38+m*.31)
        if not end and not drop and j%4!=3:
            if b.kit in ('rock','chip','steel','parade','dance'):
                for t in ((3,11) if j%2==0 else (7,13,15)):
                    if format(t,'x') not in ticks:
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
        if d==3 and 'u' in line:tones['t']+=1
        if (cue:=cues.get(section+str(j))):
            t,member=cue
            if member=='*':hit(t,answer,.085,-.26)
            else:put(t,answer,fold(tones[member],55),2.36,.079,-.33,'answer')
        low=fold(one,32 if b.bass in ('bass','sub','reese') else 36)
        bass=notes(b.line,j)
        if thin:
            bass=[(0,'r'),(8,'f')] if j%2 else [(0,'r')]
        if intro and j==0 and soft:bass=[]
        for m,(t,ch) in enumerate(bass):
            if end and t>=cut:continue
            p=fold(tonic+scale(following),35)-1 if ch=='n' else low+tones[ch]-one
            gate=(bass[m+1][0] if m+1<len(bass) else 16)-t
            level=.124 if b.bass=='bass' else .105
            put(t,b.bass,p,gate*(.74 if gate<=4 else .88),level*pump*(1 if m==0 else .81),0,'bass')
        members='rtfs' if b.kit in ('jazz','wood','lofi','live') else 'rtf'
        voicing=sorted(fold(tones[ch],50) for ch in members)
        if b.backing=='power':
            voicing=[low+12,low+19,low+24]
        if section=='V' and b.backing!='power':
            voicing=[*voicing[1:],voicing[0]+12]
        comp=notes(b.riff,j)
        if drop and not soft and b.figure in ('stab','chop','chug'):
            comp=[(0,'r'),(6,'f'),(9,'o'),(13,'t')] if j%2 else [(0,'+'),(10,'f')]
        for m,(t,ch) in enumerate(comp):
            if end and t>=cut:continue
            if ch!='+':
                pitches=[fold(one,48)+tones[ch]-one]
            else:
                pitches=voicing if m%2==0 else list(reversed(voicing))
            gap=(comp[m+1][0] if m+1<len(comp) else 16)-t
            ratio={'chop':.36,'chug':.65,'roll':.85,'pick':1.13,'stab':.60,'pad':1,'strum':.78,'pluck':.8}[b.figure]
            if thin:ratio=max(.86,ratio)
            for ix,p in enumerate(pitches):
                lag=(.011 if b.figure in ('strum','roll') else .002)*ix
                gain=.037 if ch=='+' else .065
                if b.backing in ('power','clav','square','pulse','saw'):gain*=.77
                put(t,b.backing,p,max(.65,gap*ratio),gain*(1.08 if drop else 1),
                    -.36+ix*.13,'comp',lag)
        if (section=='F' or section=='B' and j>=4) and b.kit not in ('chip','wood','jazz'):
            for ix,p in enumerate(voicing[:3]):
                put(0,'pad',p,15,.022,(-.68,.67,.29)[ix],'pad')
        # Relative touches follow the phrase, not a fixed run of velocity 100.
        melody=list(tune_line(line))
        for m,(t,degree,span) in enumerate(melody):
            p=tonic+scale(degree)+transpose(inst,tonic)
            gate=max(.73,span-.43)
            if (intro or b.figure=='chop') and span==2:gate=1.24
            if span>=4 and inst in ('sax','flute','clarinet','strings','cello'):gate+=.30
            amp=.145 if span>=4 else .125 if span>=2 else .098
            if t%4:amp*=.91
            if inst in ('felt','guitar','piano','rhodes','tine'):amp*=1.16
            if thin:amp*=.88+.042*j
            if section in ('V','F') and m==0:amp*=1.10
            put(t,inst,p,gate,amp,.042 if inst==s.lead else -.077,'lead')
            if section=='F' and (span>=4 or t==0 and j>=4):
                harmony=min((fold(v,p-10) for v in voicing),key=lambda n:abs(p-n-5))
                put(t,response,harmony,gate*.92,.048,.38,'answer')
            if span>=6 and not end and not thin and j%2:
                for a,member in enumerate(['f','t']):
                    put(t+span-4+a*2,response,fold(tones[member],58),1.48,.052,.42,'answer')
        if end and b.kit in ('rock','parade','live'):
            put(0,'bloom',0,1,.052,-.27,'beat')
    plan=[(section,j,idx) for section,j,idx,d,line,inst in plan]
    return plan,events


def compose(song):
    """Score the band to the choreography, retaining every playable attack."""
    from playing import street
    return street(song)
