"""Fetch pinned instrument and Foley recordings for offline mastering only."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

CACHE = Path(os.getenv('WC_SAMPLES', Path.home()/'.cache'/'wc-samples'))
LIBRARIES = json.loads(Path(__file__).with_name('sources.json').read_text())
ENSEMBLES = json.loads(Path(__file__).with_name('ensemble.json').read_text())


def ensemble_inputs():
    """Isolated CC0 notes and drum hits. They are used only at render time."""
    for repo, info in ENSEMBLES.items():
        base = f"https://raw.githubusercontent.com/{repo}/{info['commit']}/"
        for patch, entries in info['patches'].items():
            for key, cents, path, sha in entries:
                yield f"studio_{patch}_{key}.wav", base+quote(path), sha


def inputs():
    for repo, info in LIBRARIES.items():
        for name, entry in info['files'].items():
            path, sha = entry.rsplit('#',1)
            url = f"https://raw.githubusercontent.com/{repo}/{info['commit']}/{quote(path)}"
            yield name, url, sha


def get(item):
    name, url, expected = item
    dest = CACHE / name

    def valid(data):
        header = b'blob ' + str(len(data)).encode() + b'\0'
        return hashlib.sha1(header + data).hexdigest() == expected

    if dest.is_file() and valid(dest.read_bytes()):
        return
    with urlopen(url, timeout=45) as response:
        data = response.read()
    if not valid(data):
        raise ValueError(f'File differs from the pinned Git blob: {name}')
    dest.write_bytes(data)


if __name__ == '__main__':
    CACHE.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(get,inputs()))
        list(pool.map(get,ensemble_inputs()))
    print('All recordings verified in',CACHE)
