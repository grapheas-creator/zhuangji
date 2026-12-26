"""Preflight the pinned performance samples after fetch.py, before rendering."""
from collections import Counter

import numpy as np

import re

from engine import RATE, PATCHES, played, drum
from fetch import LIBRARIES, approved_inputs
from sample_review import audit, findings
from instruments import HITS, PITCHED, keyed, strike


def check(name,key,sound,percussive):
    if not np.isfinite(sound).all() or len(sound)<RATE*.02:
        raise ValueError((name,key,'Empty or invalid source'))
    head=sound[:RATE//3]
    peak=np.max(np.abs(head))
    # The short closed hat decays in 10 ms. A 104 ms RMS test on it
    # measures mostly silence after the stick has already lifted.
    window=1200 if name=='hh_closed' else 5000
    if peak<.1 or np.sqrt(np.mean(head[:window]**2))<.38:
        raise ValueError((name,key,'Audible attack missing'))
    # The attack of a bow is softer and a little slower than a drumstick.
    mark=.23 if percussive else .31
    onset=np.argmax(np.abs(head)>=mark*peak)/RATE
    if onset>(.024 if percussive else .051):
        raise ValueError((name,key,'Late attack',round(onset*1000,1),'ms'))
    return onset


if __name__=='__main__':
    approved_inputs()
    rows=audit()
    if findings(rows):raise SystemExit(1)
    counts=Counter()
    for melodic,bank in [(True,PITCHED),(False,HITS)]:
        onsets=[]
        for name,keys in bank.items():
            for key in keys:
                x=keyed(name,key) if melodic else strike(name,key)
                onsets.append(check(name,key,x,not melodic))
                counts[name]+=1
        print('Pitched' if melodic else 'Percussion',len(onsets),
              'sources, max attack',round(max(onsets)*1000,1),'ms')
    for patch,keys in PATCHES.items():
        for key in keys:
            check(patch,key,played(patch,key,.65),False)
            counts[patch]+=1
    mics=LIBRARIES['sfzinstruments/virtuosity_drums']['files']
    for mic in mics:
        counts['kit']+=1
        if not mic.startswith('oh_'):continue
        take=re.fullmatch(r'oh_(.+)_vl(\d+)(?:_rr(\d+))?\.flac',mic)
        name=take[1]
        check(name,mic,drum(name,int(take[2]),int(take[3] or 1)),True)
    assert len(rows)==sum(counts.values())
    print('Checked',len(rows),'dry recordings, including all drum microphones')
