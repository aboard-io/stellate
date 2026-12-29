"""Check the complete factory bank, including shared players and rejected models."""
import hashlib
import re
import sys
from wind_sources import ROOT, NAMES

variants = {'trumpet':['Plunger trumpet'], 'trombone':['Plunger trombone'],
            'tenor-sax':['Subtone tenor sax','Growl tenor sax'], 'alto-sax':['Funk alto sax']}


def load(tag):
    records = (ROOT/f'build/isolated-{tag}.hash').read_text().splitlines()
    return [(s[65:],s[:64]) for s in records]


def selections():
    choice = (ROOT/'src/stellate88/WindChoice.h').read_text().split('take[14] = {')[1].split('};')[0]
    flags = re.findall(r'\b(true|false)\b',choice)
    assert len(flags)==len(NAMES)
    return {n for n,flag in zip(NAMES,flags) if flag=='true'}


def allowed(tag):
    taken = selections()
    for n in NAMES:
        if tag=='candidate' or n in taken:
            yield n.replace('-',' ').capitalize()+', model'
            for other in variants.get(n,[]):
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
    if tag=='after' and (ROOT/'build/isolated-candidate.hash').exists():
        candidate = load('candidate')
        assert len(candidate)==len(after)
        for record,frozen in zip(after,candidate):
            if record[0] in changed:
                assert record==frozen,record[0]
    print(len(unchanged),'identical stereo renders, combined SHA-256',
          hashlib.sha256(('\n'.join(unchanged)+'\n').encode()).hexdigest())


if __name__=='__main__':
    verify('candidate' if sys.argv[1:]==['candidate'] else 'after')
