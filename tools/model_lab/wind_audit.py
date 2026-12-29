"""Check the complete factory bank, including shared players and rejected models."""
import hashlib
import csv
import sys
from wind_sources import ROOT, NAMES, LAB

variants = {'trumpet':['Plunger trumpet'], 'trombone':['Plunger trombone'],
            'tenor-sax':['Subtone tenor sax','Growl tenor sax'], 'alto-sax':['Funk alto sax']}


def load(tag):
    records = (ROOT/f'build/isolated-{tag}.hash').read_text().splitlines()
    return [(s[65:],s[:64]) for s in records]


def selections():
    with (LAB/'wind_final.csv').open() as f:
        rows = list(csv.DictReader(f))
    assert [r['instrument'] for r in rows]==NAMES
    return {r['instrument'] for r in rows if r['bit_identical']=='False'}


def allowed(tag):
    taken = selections()
    for n in NAMES:
        if tag=='candidate' or n in taken:
            yield n.replace('-',' ').capitalize()+', model'
            for other in variants.get(n,[]) if tag=='candidate' else []:
                yield other+', model'


def verify(tag):
    before, after = load('before'), load(tag)
    assert len(before)==len(after)==523
    unchanged = []
    changed = set()
    for (name,x),(other,y) in zip(before,after):
        assert name==other
        if x!=y:
            changed.add(name)
        else:
            unchanged.append(x+' '+name)
    assert changed==set(allowed(tag)),changed.symmetric_difference(allowed(tag))
    print(len(unchanged),'identical stereo renders, combined SHA-256',
          hashlib.sha256(('\n'.join(unchanged)+'\n').encode()).hexdigest())


if __name__=='__main__':
    verify('candidate' if sys.argv[1:]==['candidate'] else 'after')
