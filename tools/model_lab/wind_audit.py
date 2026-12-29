"""Check the complete factory bank, including other users of the same operators."""
import hashlib
from wind_sources import ROOT

allowed = {
    'Trumpet','Muted trumpet','Trombone','French horn','Tuba','Brass section',
    'Plunger trumpet','Plunger trombone','Oboe','English horn','Bassoon','Contrabassoon',
    'Soprano sax','Alto sax','Tenor sax','Baritone sax','Subtone tenor sax',
    'Growl tenor sax','Funk alto sax'
}


def load(tag):
    records = (ROOT/f'build/isolated-{tag}.hash').read_text().splitlines()
    return [(s[65:],s[:64]) for s in records]


before, after = load('before'), load('after')
assert len(before)==len(after)==523
unchanged = []
changed = set()
for (name,x),(other,y) in zip(before,after):
    assert name==other
    if x!=y:
        changed.add(name)
    else:
        unchanged.append(x+' '+name)
assert changed=={n+', model' for n in allowed},changed
print(len(unchanged),'identical stereo renders, combined SHA-256',
      hashlib.sha256(('\n'.join(unchanged)+'\n').encode()).hexdigest())
