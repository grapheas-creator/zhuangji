"""Extra live percussion for the rhythm game. No changes to the story mixes.

Sixteenths in each bar, in hex. Each row is a different instrument.
Each room has its own kit. Use the same clock and sample rate as render.py.
"""
from arrangement import PIECES
from meter import clock

# The night score already has a bass drum at 0 and 8. Answer it softly, then
# bring the rim closer to the downbeat in the middle eight.
PARTS = {
    'night': (1, {
        'kick': '6 6a 6 6b 6a 36 6b 6a 6 6b 6 6',
        'rim':  '4c 4c 4c 4ce 4c 4c 4c 4ce 4c 4c 4c 4c',
        'hat':  '2ae 27e 2ae 27a 27e 2ae 27ae 237be 2ae 27ae 2ae 2a',
        'step': 'b 3 7 3e b 7 3 9 3 b 7 e',
    }),
    # 3+3+2 in the plucked guitar against a light, straight shaker.
    'story': (2, {
        'kick': '08 06 08 06a 08 06 08 06a 08 06a 08 06 08 06 08 0',
        'rim':  '4c 4c 4c 4ce 4c 4c 4c 4ce 4c 4c 4c 4ce 4c 4c 4c 4c',
        'hat':  '2a 2ae 2a 27a 2a 2ae 2a 27a 2a 2e 27a 2ae 2a 2ae 27a 2a',
        'step': '7 d 7 3 7 d 7 d 3 7 3 d 7 d 3 6',
    }),
    # Quiet half-time pulse under the felt piano, leave space at the cadence.
    'report': (2, {
        'kick': '08 08 08 06 08 08 08 06 08 08 08 06 08 08 08 0',
        'rim':  '4c 4c 4c 4c 4c 4c 4c 4ce 4c 4c 4c 4c 4c 4c 4c 4',
        'hat':  '26a 26a 26a 2ae 26a 26a 26a 2ae 26a 26a 26a 2ae 26a 26a 26a 2',
        'step': 'b 3 b 7 b 3 b 7d 3 b 37 7 b 3 bd 8',
    }),
}


def events(name):
    count = sum(len(bars) for _, bars in PIECES[name])
    for part, line in PARTS[name][1].items():
        bars = line.split()
        assert len(bars) == count
        for bar, word in enumerate(bars):
            for pos in word:
                yield 16 * bar + int(pos, 16), part


def render(name):
    import numpy as np
    from engine import RATE, drum, mix, encode
    from instruments import strike
    meter=clock(name)
    length = sum(len(bars) for _, bars in PIECES[name]) * meter.seconds
    bus = np.zeros((round(RATE * length), 2))
    for tick, part in events(name):
        bar, pos = divmod(tick, 16)
        rr = 1 + (bar + pos // 2) % 2
        if name=='story' and part=='kick':
            mix(bus, strike('cajon',rr), meter.time(tick), .051 if not pos else .042)
        elif name=='story' and part=='hat':
            mix(bus, strike('shaker',rr), meter.time(tick), .021 if pos in (2,10) else .016, .34)
        elif name=='story' and part=='step':
            mix(bus, strike('conga' if bar%2 else 'congas',rr), meter.time(tick), .021, -.42)
        elif name=='night' and part=='step':
            mix(bus, strike('clicker',rr), meter.time(tick), .014, -.35)
        elif name=='report' and part=='rim':
            mix(bus, strike('cajonedge',rr), meter.time(tick), .032, -.26)
        elif name=='report' and part=='step':
            mix(bus, strike('block',rr), meter.time(tick), .015, -.36)
        elif part == 'kick':
            mix(bus, drum('kick_snon', 2, rr), meter.time(tick), .048 if pos == 0 else .038)
        elif part == 'rim':
            mix(bus, drum('snare_crossstick', 4 if bar % 4 != 3 else 6, 1),
                meter.time(tick) + .009, .023 if pos == 12 else .019, -.22)
        elif part == 'hat':
            mix(bus, drum('hh_closed', 1, rr), meter.time(tick) + .004,
                .025 if pos in (2, 10) else .020, .32)
        else:
            mix(bus, drum('hh_pedal', 1, rr), meter.time(tick), .015, -.36)
    encode(bus, 'beat-' + name)


if __name__ == '__main__':
    for key in PARTS:
        render(key)
