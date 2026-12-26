"""Export original MP3 masters, in chapter order, and a separate melody desk."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import subprocess
import zipfile

import numpy as np
import soundfile as sf

from engine import GUITAR_CREDIT, RATE, ROOT
from meter import clock, STYLES, SCORE
from songs import song


ASSETS=ROOT.parent
TITLE='旺财装机店 · 节奏物语'


def catalogue():
    book=(ASSETS/'rhythm-book.js').read_text()
    names=re.findall(r"^ +\['\w+',\s*'(\w+)',\s*\d+,\s*\d+[,\]]",book,re.M)
    assert len(names)==len(STYLES) and set(names)==STYLES.keys()
    assert len({clock(k).bpm for k in names})==len(names)
    source=(ASSETS/'audio.js').read_text()
    rating=(ASSETS/'rhythm-score.js').read_text().split('const songDifficulty=')[1]
    for i,k in enumerate(names,1):
        c=clock(k)
        if k in SCORE:
            disc=SCORE[k]
            title,rank=disc.title,disc.rank
        else:
            title=re.search(r"\b"+k+r":'([^']+)'",source)[1]
            rank=re.search(r"\b"+k+r":'([^']+)'",rating)[1]
        yield dict(id=k,no=i,title=title,rank=rank,style=STYLES[k],meter=c.metre,
                   bpm=c.bpm,duration=round(len(song(k))*c.seconds,5))


def record(info):
    k=info['id']
    title=info['title']
    seq=info['no']
    if re.search(r'[<>:"/\\|?*]',title):
        raise ValueError(f'Invalid file name {title}')
    assert (ROOT/(k+'.ogg')).read_bytes()==(args.master/(k+'.ogg')).read_bytes()
    for solo in (False,True):
        folder=args.output/'solo' if solo else args.output
        origin=args.piano if solo else args.master
        path=folder/(k+'.mp3')
        subprocess.run(['ffmpeg','-y','-v','error','-nostdin','-i',origin/(k+'.wav'),
                        '-map_metadata','-1','-metadata','track='+str(seq),
                        '-metadata','artist=旺财装机店','-metadata','title='+title,
                        '-metadata','album='+TITLE+(' · 钢琴主旋律' if solo else ''),
                        '-metadata','comment='+GUITAR_CREDIT,'-metadata','genre='+info['style'],
                        '-id3v2_version','3','-c:a','libmp3lame','-b:a','96k' if solo else '192k',
                        path],check=True)
        audio,sr=sf.read(path,dtype='float32',always_2d=True)
        assert np.isfinite(audio).all() and .05<abs(audio).max()<.985,(k,solo,abs(audio).max())
        frames=round(len(song(k))*clock(k).seconds*RATE)
        # LAME retains up to 46 silent samples in a short final frame.
        # Both versions share that trailing pad. No shift at the front.
        tail=len(audio)-frames
        assert sr==RATE and audio.shape[1]==(1 if solo else 2) and 0<=tail<47,(path,tail)
        if tail:assert abs(audio[frames:]).max()<.001,(path,tail)
    return f"{seq:02} {title}   {info['style']}   {info['meter']}   {info['bpm']} BPM"


def score(rows):
    yield '《旺财装机店》节奏物语   合奏和弦表'
    yield '按游戏乐句分行，竖线分隔乐句。括号内的和弦在同一乐句中依次出现。'
    yield '3/4、2/4 和 6/8 每个乐句为两小节，5/4 按 3+2 分组。6/8 和 12/8 的一拍为附点四分音符。'
    for info in rows:
        k=info['id']
        yield ''
        yield f"{info['no']:02}  {info['title']}   {info['meter']}   {info['bpm']} BPM"
        bars=song(k)
        for a in range(0,len(bars),4):
            row=[]
            for bar in bars[a:a+4]:
                labels=[ch.label() for ch in bar.chords]
                row.append(labels[0] if len(labels)==1 else '('+'  '.join(labels)+')')
            yield '   |   '.join(row)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    for key in ('master','piano','output'):cli.add_argument(key,type=Path)
    cli.add_argument('--build',default='01470')
    args=cli.parse_args()
    (args.output/'solo').mkdir(exist_ok=True,parents=True)
    rows=list(catalogue())
    with ThreadPoolExecutor(3) as pool:listing=list(pool.map(record,rows))
    credits=Path(__file__).with_name('README.md').read_text().split('## 音源与许可')[1].split('- 拟音')[0]
    info='\n'.join([TITLE,'','按故事出场顺序收录，MP3 192 kbps 立体声。','',*listing,'','音源与许可',credits])
    (args.output/'credits.txt').write_text(info,encoding='utf-8-sig')
    (args.output/'chords.txt').write_text('\n'.join(score(rows)),encoding='utf-8-sig')
    (args.output/'tracks.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
    dest=args.output/f'Wangcai-{args.build}-Music-{len(rows)}.zip'
    with zipfile.ZipFile(dest,'w') as archive:
        for row in rows:
            archive.write(args.output/(row['id']+'.mp3'),f"{row['no']:02} {row['title']}.mp3")
        archive.write(args.output/'credits.txt','曲目与采样说明.txt')
        archive.write(args.output/'chords.txt','合奏和弦表.txt')
    with zipfile.ZipFile(dest) as archive:assert archive.testzip() is None
    print(dest,len(rows),round(sum(t['duration']for t in rows),2),'seconds',dest.stat().st_size,'bytes')
