"""The eight loop forms in the lead book. The title sets the calibration speed."""
from itertools import groupby

from songs import LOOP_KEYS, song

BPM = 100
STEP = 60 / BPM / 4
PIECES = {name: [(label,list(group)) for label,group in groupby(song(name),key=lambda row:row.section)]
          for name in ('shop', 'title', 'story', 'report', 'night', 'cafe', 'ticket', 'encore')}
assert set(LOOP_KEYS)==set(PIECES)
