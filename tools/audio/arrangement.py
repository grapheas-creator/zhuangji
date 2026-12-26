"""店门口的风 / original instrumental score. 4/4, quarter = 100.

Each event is sixteenth-note position, pitch and gate length. A slash
introduces a mid-bar change. No random timing or quantised imported MIDI.
"""
from engine import pitch

BPM = 100
STEP = 60 / BPM / 4
# Bass, Rhodes voicing, four strings of the answering guitar.
VOICES = {
    'Bb9':  'Bb1  A3 D4 F4 C5    D3 A3 D4 F4',
    'Bb6':  'Bb1  G3 C4 D4 F4    F3 G3 D4 F4',
    'Bbm':  'Bb1  Ab3 C4 Db4 F4  F3 Ab3 Db4 F4',
    'Gm':   'G1   A3 Bb3 D4 F4   D3 G3 Bb3 F4',
    'G13':  'G1   B3 D4 E4 A4    F3 B3 E4 A4',
    'GmC':  'C2   G3 Bb3 D4 F4   G3 Bb3 D4 F4',
    'F':    'F1   A3 C4 E4 G4    E3 A3 C4 G4',
    'F6':   'F1   A3 C4 D4 G4    F3 A3 D4 G4',
    'FA':   'A1   G3 C4 E4 F4    F3 A3 C4 E4',
    'F7':   'F1   A3 C4 Eb4 G4   Eb3 A3 C4 F4',
    'F7A':  'A1   G3 C4 Eb4 F4   F3 A3 C4 Eb4',
    'C':    'C2   G3 Bb3 D4 E4   E3 Bb3 D4 G4',
    'C13':  'C2   Bb3 D4 E4 A4   E3 Bb3 D4 A4',
    'CBb':  'Bb1  G3 C4 D4 E4    E3 G3 C4 D4',
    'CE':   'E2   G3 C4 D4 E4    G3 C4 D4 E4',
    'Am':   'A1   G3 C4 E4 B4    E3 G3 C4 E4',
    'Am7':  'A1   G3 C4 E4 A4    E3 G3 C4 E4',
    'A7':   'A1   G3 Bb3 C#4 E4  E3 G3 Bb3 C#4',
    'AC#':  'C#2  A3 C#4 E4 G4   G3 A3 C#4 E4',
    'As':   'A1   G3 A3 D4 E4    E3 G3 A3 D4',
    'Dm':   'D2   F3 A3 C4 E4    F3 A3 C4 E4',
    'Dm7':  'D2   A3 C4 D4 F4    A3 C4 D4 F4',
    'DC':   'C2   F3 A3 C4 D4    F3 A3 C4 F4',
    'D7':   'D2   F#3 A3 C4 E4   F#3 A3 C4 E4',
    'Eo':   'E2   G3 Bb3 D4 G4   G3 Bb3 D4 G4',
    'Eb':   'Eb2  G3 Bb3 D4 F4   G3 Bb3 D4 F4',
}
VOICES = {chord:tuple(map(pitch,notes.split())) for chord,notes in VOICES.items()}

# Melodies have space at their ends for the guitar's reply.
INTRO = [
    ('Bb9','2:A4:2 4:C5:3 7:D5:4 12:F5:2 14:D5:2'),
    ('Am7/Dm','0:C5:5 7:A4:3 10:G4:2 12:F4:3'),
    ('Gm/GmC','2:G4:2 4:A4:2 6:Bb4:3 10:D5:1 11:C5:3'),
    ('F/F7A','0:A4:5 6:G4:2 8:F4:3'),
]
VERSE = [
    ('Bb9','2:F4:2 4:A4:2 7:C5:3 10:A4:2 12:G4:1 13:F4:2'),
    ('CBb','0:E4:4 6:G4:1 7:C5:5'),
    ('Am7','2:E4:2 4:G4:2 6:A4:4 11:G4:1 12:E4:2'),
    ('Dm','0:D4:3 4:F4:2 7:E4:3'),
    ('Gm','3:D4:1 4:F4:2 6:G4:2 9:A4:3 12:G4:1 13:F4:2'),
    ('C13','0:E4:3 3:D4:1 4:C4:4 10:E4:2 12:G4:3'),
    ('F','2:A4:2 4:C5:3 7:A4:5 14:G4:2'),
    ('F7A','0:F4:5'),
]
VERSE_B = [
    ('Bb6','0:D4:4 4:F4:2 7:G4:3 11:F4:2 13:D4:3'),
    ('Bbm','0:Db4:3 4:F4:2 7:Ab4:5 12:C5:2 14:Db5:2'),
    ('Am','0:B4:2 3:C5:4 8:G4:2 10:A4:3 14:C5:2'),
    ('D7','0:E5:4 5:D5:2 7:C5:4'),
    ('Gm','1:Bb4:3 4:A4:1 5:G4:3 10:D4:2 12:F4:2'),
    ('GmC/C','0:G4:3 4:Bb4:2 7:A4:2 9:G4:2 11:E4:3'),
    ('F6','0:D4:2 2:F4:6 12:C4:2 14:F4:2'),
    ('Eo/A7','0:G4:3 4:E4:2 6:D4:2 8:C#4:5'),
]
LIFT = [
    ('Dm','0:D4:5 6:A4:3 10:G4:2 12:F4:4'),
    ('DC','0:E4:1 1:F4:4 8:A4:2 10:C5:3'),
    ('Bb9','0:D5:6 7:C5:1 8:A4:3 11:G4:2 14:F4:2'),
    ('Am7','0:E4:8'),
    ('Gm','2:D4:2 4:F4:1 5:G4:4 10:Bb4:2 12:A4:3'),
    ('FA','2:E4:2 4:G4:1 5:A4:4 10:C5:2 12:A4:2'),
    ('Bb9/Bbm','0:D5:3 4:F5:3 8:Db5:4 12:Ab4:2'),
    ('GmC/C','0:G4:5 6:E4:2 8:G4:4'),
]
CHORUS = [
    INTRO[0],
    ('CBb','0:C5:4 5:G4:1 6:A4:3 10:C5:2 12:E5:2 14:C5:2'),
    ('Am7','0:A4:6 7:G4:2 9:E4:2 12:G4:2 14:A4:2'),
    ('Dm','0:C5:4 6:D5:2 8:E5:3 12:D5:3'),
    ('Gm','2:A4:2 4:Bb4:2 7:D5:4 12:A4:2 14:G4:2'),
    ('C13','0:E4:3 4:G4:2 6:A4:2 9:C5:3 12:G4:2'),
    ('F','0:A4:3 3:G4:1 4:F4:6 12:C4:3'),
    ('F7A','0:Eb4:3 3:F4:4 10:G4:3'),
]
CHORUS_B = [
    ('Bb6/Gm','0:D5:3 4:C5:2 7:A4:4 12:G4:3'),
    ('C13/CE','0:E4:4 5:G4:2 7:A4:2 10:G4:2 12:E4:1 14:G4:2'),
    ('Am7','0:A4:3 4:C5:2 6:E5:3 10:C5:2 12:A4:2'),
    ('D7','0:F#4:3 3:A4:3 6:C5:2 8:D5:5'),
    ('Gm','2:D5:2 4:C5:1 5:Bb4:4 9:A4:3 12:F4:2'),
    ('GmC/C','0:G4:4 5:F4:1 6:G4:2 8:E4:3 12:D4:2 14:E4:2'),
    ('F6','0:F4:9 12:A4:2 14:C5:2'),
    ('F7A','0:Eb5:5 6:C5:2 8:A4:4'),
]
OUTRO = [
    ('Bb9','0:D5:3 4:C5:3 8:A4:3'),
    ('Bbm','0:Ab4:4 6:C5:2 8:Db5:5'),
    ('F6','0:C5:3 4:A4:2 6:G4:2 8:F4:5'),
    ('GmC/C',''),
]

# Let the title start on the downbeat. The shop's guitar pickup follows
# in the very next commission, so give the opening its own piano line.
PORCH = [
    ('F6','0:F4:3 4:A4:2 7:C5:3 10:F5:2 12:E5:2 14:D5:2'),
    ('Gm/C','0:Bb4:4 4:A4:2 6:G4:2 8:E4:5'),
    ('Am7','0:E4:2 2:G4:2 4:A4:3 7:C5:4 12:E5:3'),
    ('Dm7/DC','0:D5:4 6:C5:2 8:A4:4'),
    ('Bb9','2:F4:2 4:A4:3 7:C5:4 12:A4:3'),
    ('Am7/Dm','0:G4:3 3:E4:2 6:F4:2 8:A4:6'),
    ('Gm/GmC','0:Bb4:3 4:G4:2 6:A4:2 8:G4:4 12:F4:2 14:E4:2'),
    ('F6/C','0:F4:7'),
]
# The opening and the shop used to share twelve bars. The new second half
# answers the pickup with a climbing line, a minor detour and an open C
# back into the porch. Leave the original hand positions playable.
STEPS = [
    ('Dm7',    '0:A4:3 5:D5:2 7:F5:4 12:E5:2 14:C5:2'),
    ('G13',    '0:B4:4 5:A4:2 7:G4:2 10:D5:5'),
    ('Gm/C13', '2:Bb4:2 4:A4:2 7:G4:3 11:E4:1 12:G4:4'),
    ('F/FA',   '0:C5:5 7:A4:2 10:G4:2 12:A4:3'),
    ('Bb6',    '0:D5:4 5:F5:2 9:D5:2 11:C5:2 14:Bb4:2'),
    ('Bbm',    '0:Ab4:4 5:C5:2 7:Db5:6 14:C5:2'),
    ('Am7/D7', '2:A4:2 4:C5:2 6:E5:4 11:D5:1 12:A4:2 14:F#4:2'),
    ('Gm/C',   '0:G4:6 8:Bb4:3 12:G4:2 14:E4:2'),
]
AWNING = [
    ('Dm/DC',  '0:F4:3 4:A4:2 6:C5:2 8:D5:6'),
    ('Bb9',    '0:F5:5 6:D5:2 10:C5:4'),
    ('Gm/CE',  '0:Bb4:3 4:A4:2 6:G4:2 8:E4:4 12:D4:2 14:E4:2'),
    ('F6/C',   '0:F4:4 12:E4:3'),
]
WINDOW = [
    ('F','4:C5:3 8:A4:5'),
    ('CE','0:G4:4 6:E4:3'),
    ('Dm','4:F4:3 8:A4:6'),
    ('Am7','0:E4:7'),
    ('Bb9','4:D4:2 6:F4:2 8:A4:4'),
    ('FA','0:G4:3 3:F4:6'),
    ('Gm','0:D4:5 8:F4:3 12:G4:4'),
    ('GmC/C','0:G4:6 8:E4:4'),
    ('F6','2:A4:2 4:C5:3 7:D5:5'),
    ('F7A','0:Eb5:4 6:C5:3 10:A4:4'),
    ('Bb9','0:F4:3 4:A4:2 6:C5:2 8:D5:4'),
    ('Bbm','0:Db5:7 10:Ab4:4'),
    ('FA','0:G4:4 4:F4:3 8:E4:5'),
    ('Dm','4:A4:4 8:C5:4'),
    ('Gm/C','0:Bb4:3 4:G4:3 8:E4:4 12:G4:3'),
    ('F6/C','0:F4:7'),
]
# After the burglary, the shop tune is reduced to the notes it would have
# without its upbeats. Let notes ring through the gaps in Wangcai's dialogue.
DOOR = [
    ('Dm','4:A4:3 8:C5:4 12:D5:4'),
    ('DC','0:C5:7 12:A4:4'),
    ('Bb9','0:F4:9 12:D4:3'),
    ('As/A7','0:E4:8'),
    ('Dm','4:D4:3 8:F4:6'),
    ('Am7','0:E4:5 8:C4:4'),
    ('Gm','4:D4:3 8:Bb3:5'),
    ('As/A7','0:A3:9'),
    ('Bb9','4:F4:3 8:A4:4 12:C5:4'),
    ('Am7','0:B4:6 8:G4:4'),
    ('Gm','0:F4:4 6:G4:2 8:Bb4:5'),
    ('As/A7','0:A4:9'),
    ('Dm','0:F4:6 8:E4:5'),
    ('DC','0:D4:7 10:A3:4'),
    ('Bb9','0:C4:6 8:D4:6'),
    ('As','0:E4:8'),
]
SHUTTERS = [
    ('Dm',''),('Dm','8:A3:3 12:C4:4'),('Eb','0:Bb3:7'),('Eb',''),
    ('Dm','0:D3:5 12:A3:4'),('DC','0:C4:7'),('Bb9','4:D4:6'),('As',''),
    ('Gm','0:Bb3:8'),('Eb','0:G3:4 8:Bb3:4'),('Eo','0:E3:7'),('As','8:E4:4'),
]

PIECES = {
    'shop': [('pickup',INTRO), ('verse',VERSE), ('reply',VERSE_B), ('lift',LIFT),
             ('hook',CHORUS), ('finish',CHORUS_B), ('turn',OUTRO)],
    'title': [('porch',PORCH), ('reprise',STEPS), ('awning',AWNING)],
    'story': [('window',WINDOW)],
    'report': [('door',DOOR)],
    'night': [('shutters',SHUTTERS)],
}


# 「不是阿妈」 — in the cat café down the street. Modal side-steps,
# a half-time pocket and a guitar that answers in harmonics.
CAFE = [
    ('Eb','2:G4:2 4:Bb4:3 8:D5:6'),
    ('Cm','0:C5:4 6:G4:2 8:Bb4:4'),
    ('Gm','4:A4:3 7:G4:6'),
    ('Gm/F6','10:F4:2 12:D4:4'),
    ('Eb','0:G4:4 6:Bb4:2 8:D5:4 14:F5:2'),
    ('Cm/F13','0:Eb5:4 6:D5:2 8:C5:5'),
    ('Bb9','2:D5:2 4:Bb4:3 7:A4:6'),
    ('Fm/Bb13','6:G4:2 8:Ab4:3 12:F4:3'),
    ('Eb','0:Eb4:4 6:G4:2 8:Bb4:3 11:C5:1 12:D5:3'),
    ('Ab9/Cm','3:Eb5:3 7:C5:3 12:G4:2 14:Bb4:2'),
    ('Gm','4:F5:3 7:D5:5'),
    ('Gm/F6','4:C5:2 6:A4:2 8:G4:3 12:F4:4'),
    ('Ab9','0:Eb4:3 4:G4:2 6:Ab4:4 12:Bb4:4'),
    ('Gm','0:A4:4 8:F4:3 12:D4:3'),
    ('Cm','0:Eb4:6 8:G4:4 12:Bb4:3'),
    ('Fm/Bb13','0:Ab4:5 6:G4:2 8:F4:5'),
    ('Eb','0:D5:7 10:Bb4:4'),
    ('Dm7/Gm','0:A4:4 6:F4:2 8:G4:5'),
    ('Cm','4:Eb4:3 8:G4:4 12:C5:3'),
    ('Bb9','0:Bb4:6 10:A4:3'),
    ('Ab9','0:G4:4 6:Eb4:4'),
    ('Gm','0:F4:4 8:D4:4'),
    ('Fm','0:Eb4:4 6:G4:2 8:Ab4:6'),
    ('Bb13','0:F4:6'),
]
for chord, notes in {
    'Cm':   'C2   G3 Bb3 D4 Eb4  Eb3 G3 Bb3 D4',
    'Fm':   'F1   Ab3 C4 Eb4 G4  Eb3 Ab3 C4 G4',
    'F13':  'F1   A3 D4 Eb4 G4   Eb3 G3 A3 D4',
    'Bb13': 'Bb1  Ab3 C4 D4 G4   F3 Ab3 D4 G4',
    'Ab9':  'Ab1  G3 Bb3 C4 Eb4  Eb3 G3 C4 Eb4',
}.items():
    VOICES[chord] = tuple(map(pitch,notes.split()))
PIECES['cafe'] = [('milk',CAFE[:8]),('cat',CAFE[8:16]),('lazy',CAFE[16:])]

# 《零号票》 The low C glints through each phrase. Start on keys, let the
# acoustic guitar take the middle eight, then bring the two back together.
TICKET = [
    ('F',        '0:C5:3 4:A4:2 6:G4:5 13:A4:1 14:C5:2'),
    ('CE',       '0:D5:5 6:C5:2 8:G4:4'),
    ('Dm',       '2:A4:2 4:C5:3 8:E5:4 12:D5:3'),
    ('Cm/F13',   '0:C5:6 8:A4:3'),
    ('Bb9',      '0:C5:3 4:A4:2 6:F4:4 12:D4:2 14:F4:2'),
    ('Am7/D7',   '0:G4:6 8:F#4:3 11:E4:1 12:D4:3'),
    ('Gm',       '0:F4:6 8:G4:2 11:A4:3'),
    ('GmC/C13',  '0:Bb4:3 4:A4:2 6:G4:4'),
    ('FA',       '2:F4:2 4:G4:2 6:A4:3 10:C5:4'),
    ('Bb6',      '0:D5:3 4:F5:2 6:D5:5'),
    ('Bbm',      '0:Db5:5 6:C5:2 8:Ab4:4 12:F4:3'),
    ('F',        '0:G4:5 6:A4:4'),
    ('Eo/A7',    '2:Bb4:2 4:G4:2 6:E4:2 8:C#4:3 12:E4:2'),
    ('Dm/DC',    '0:F4:4 6:A4:2 8:C5:5'),
    ('Bb9',      '0:A4:3 4:C5:2 6:D5:3 10:F5:4'),
    ('GmC/C',    '0:G5:4 6:F5:2 8:E5:4 12:D5:3'),
    ('F',        '0:C5:3 4:A4:2 6:G4:5 13:A4:1 14:C5:2'),
    ('Am7',      '0:E5:4 6:D5:2 8:C5:4'),
    ('Dm',       '2:A4:2 4:C5:2 6:D5:2 8:E5:5'),
    ('Cm/F7',    '0:Eb5:3 4:D5:2 6:C5:4 12:A4:3'),
    ('Bb9/Bbm',  '0:F5:5 6:D5:2 8:Db5:5 14:C5:2'),
    ('Am7/D7',   '0:A4:3 4:G4:2 6:E4:2 8:F#4:5'),
    ('Gm/C13',   '0:G4:3 4:D4:3 8:E4:4 12:G4:3'),
    ('F6/GmC',   '0:F4:7')
]
PIECES['ticket'] = [('seats',TICKET[:8]),('screen',TICKET[8:16]),('credits',TICKET[16:])]

# 《最后一排》 The falling A–F–E is answered by a delayed pair of notes.
# Leave the first three bars to the recording inside the record sleeve.
ENCORE = [
    ('Dm',     '4:A4:5 10:F4:2 12:E4:4'),
    ('Bb9',    '1:D4:7 10:F4:2 12:A4:3'),
    ('Gm',     '0:Bb4:6 8:A4:3'),
    ('Eo/A7',  '0:G4:5 6:E4:2 8:C#4:3 14:E4:2'),
    ('Dm/DC',  '0:F4:6 8:C5:5'),
    ('Bb9',    '2:A4:4 8:F4:2 10:G4:4'),
    ('Am7/D7', '0:E4:3 4:G4:2 6:C5:3 10:A4:2 12:F#4:4'),
    ('Gm/C13', '0:G4:5 8:E4:4'),
    ('F',      '2:C5:4 6:A4:2 8:G4:4 14:A4:2'),
    ('FA',     '0:C5:6 8:E5:4 12:D5:3'),
    ('Bb9',    '0:C5:5 6:A4:2 8:F4:4'),
    ('Bbm',    '2:Ab4:3 6:C5:2 8:Db5:5 14:C5:2'),
    ('Am',     '0:B4:3 4:G4:4 10:E4:2 12:G4:3'),
    ('D7',     '0:A4:5 6:F#4:2 8:E4:3 12:D4:3'),
    ('Gm',     '2:D4:2 4:F4:2 6:G4:4 10:A4:3 14:Bb4:2'),
    ('Eo/A7',  '0:D5:5 6:C5:2 8:C#5:4 12:E5:3'),
    ('Dm',     '0:D5:4 4:A4:5 10:F4:2 12:E4:4'),
    ('Bb9',    '1:D4:6 8:F4:2 10:A4:3 14:C5:2'),
    ('Gm',     '0:D5:5 6:Bb4:2 8:A4:3 12:F4:3'),
    ('GmC/C',  '0:G4:5 6:A4:2 8:E4:5'),
    ('FA/F7',  '0:F4:6 8:C5:3 12:Eb5:3'),
    ('Bb9',    '0:D5:5 6:C5:2 8:A4:5 14:F4:2'),
    ('Gm/Eo',  '0:G4:3 4:D4:4 10:F4:2 12:G4:3'),
    ('As/A7',  '0:A4:6 8:E4:4'),
]
PIECES['encore'] = [('sleeve',ENCORE[:8]),('aisle',ENCORE[8:16]),('stars',ENCORE[16:])]
