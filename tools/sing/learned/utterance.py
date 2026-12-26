"""Read a Festival utterance: its sounds, with stress, part of the syllable, and word."""
import re

SAME = {'AX': 'AH', 'AXR': 'ER', 'PAU': 'PAU'}


def items(text):
    """Every named thing in the file, by number."""
    out = {}
    body = text.split('Stream_Items\n')[1].split('End_of_Stream_Items')[0]
    for line in body.splitlines():
        found = re.match(r'(\d+) id \S+ ; (.*)', line)
        if not found:
            continue
        pairs = re.findall(r'(\w+) ("[^"]*"|\S+) ;', found[2])
        out[int(found[1])] = {k: v.strip('"') for k, v in pairs}
    return out


def relation(text, name):
    """One relation as {node: (item, up, down, next, before)}."""
    body = text.split(f'Relation {name} ; ()\n')[1].split('End_of_Relation')[0]
    rows = [list(map(int, line.split())) for line in body.splitlines() if line.strip()]
    return {r[0]: r[1:] for r in rows}


def children(nodes, node):
    at, out = nodes[node][2], []
    while at:
        out.append(at)
        at = nodes[at][3]
    return out


def read(path):
    """[{ ph, stress, t0, t1, word, syllable, part }] in order."""
    text = open(path, encoding='latin-1').read()
    thing = items(text)
    tree = relation(text, 'SylStructure')
    about = {}
    # The words are a chain. Its first is nobody's child and follows nobody.
    root = next(n for n, r in tree.items() if r[1] == 0 and r[4] == 0)
    roots = []
    while root:
        roots.append(root)
        root = tree[root][3]
    syllables = 0
    for word, root in enumerate(roots, 1):
        for syl in children(tree, root):
            syllables += 1
            stress = int(thing[tree[syl][0]].get('stress', 0))
            sounds = [tree[n][0] for n in children(tree, syl)]
            names = [clean(thing[s]['name']) for s in sounds]
            middle = next((i for i, p in enumerate(names) if p[0] in 'AEIOU'), len(names))
            for i, s in enumerate(sounds):
                part = 'onset' if i < middle else 'nucleus' if i == middle else 'coda'
                about[s] = dict(stress=stress, word=thing[tree[root][0]]['name'],
                                word_at=word, syllable=syllables, part=part)
    chain = relation(text, 'Segment')
    at = next(n for n, r in chain.items() if r[4] == 0)
    out, t = [], 0.0
    while at:
        item = chain[at][0]
        end = float(thing[item]['end'])
        more = about.get(item, dict(stress=0, word='', word_at=0, syllable=0, part='none'))
        out.append(dict(ph=clean(thing[item]['name']), t0=t, t1=end, **more))
        t, at = end, chain[at][3]
    return out


def clean(name):
    name = name.upper()
    return SAME.get(name, name)
