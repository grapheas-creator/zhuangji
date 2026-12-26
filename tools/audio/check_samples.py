"""Preflight the pinned performance samples after fetch.py, before rendering."""
from collections import Counter

import numpy as np

from engine import RATE
from instruments import HITS, PITCHED, keyed, strike


def check(name,key,sound,percussive):
    if not np.isfinite(sound).all() or len(sound)<RATE*.02:
        raise ValueError((name,key,'Empty or invalid source'))
    head=sound[:RATE//3]
    peak=np.max(np.abs(head))
    if peak<.1 or np.sqrt(np.mean(head[:5000]**2))<.38:
        raise ValueError((name,key,'Audible attack missing'))
    # The attack of a bow is softer and a little slower than a drumstick.
    mark=.23 if percussive else .31
    onset=np.argmax(np.abs(head)>=mark*peak)/RATE
    if onset>(.024 if percussive else .051):
        raise ValueError((name,key,'Late attack',round(onset*1000,1),'ms'))
    return onset


if __name__=='__main__':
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
    print('Checked',sum(counts.values()),'isolated recordings including alternate articulations')
