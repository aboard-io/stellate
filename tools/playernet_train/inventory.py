"""Read only the reviewed inventory. No audio or reusable feature cache on disk."""
import hashlib
import json
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
# Changing a license, partition, selector or input requires reviewing the inventory again.
REVIEWED = 'd9bb721891a552701bd1058a556daf61b99882c2ce188892b67bdd0c23e79f9f'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory():
    raw = (HERE/'sources.json').read_bytes()
    manifest = json.loads(raw)
    sources = manifest['sources']
    for s in sources:
        if s['license'] not in {'MIT', 'CC BY 4.0'}:
            raise ValueError(f"Unapproved recording license: {s['id']}")
        if digest(json.dumps(s['files'], separators=(',', ':')).encode()) != s['sha256']:
            raise ValueError(f"Changed file list: {s['id']}")
    if digest(raw) != REVIEWED:
        raise ValueError('Unreviewed sources.json')
    for s in sources:
        folder = ROOT/'ui'
        for name, size, sha in s['files']:
            path = folder/name
            if path.resolve() != path or path.stat().st_size != size or digest(path.read_bytes()) != sha:
                raise ValueError(f'Unverified source: {path}')
        s['directory'] = folder
    return sources


if __name__ == '__main__':
    inventory()
