"""Fixed wind experiment. Assignment uses names alone. Never scan a user path."""
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from windkit import ROOT, REF, key_of

LAB = Path(__file__).parent
LEDGER = ROOT / 'tools/sources'
WORK = ROOT / 'build/open-winds'
WORK.mkdir(exist_ok=True)
NAMES = 'soprano-sax alto-sax tenor-sax baritone-sax oboe english-horn bassoon contrabassoon trumpet trombone french-horn tuba muted-trumpet brass-section'.split()
LOW = dict(zip(NAMES, [56,49,44,37,58,52,34,22,52,40,35,26,52,48]))
MID = dict(zip(NAMES, [72,65,60,53,74,67,50,38,68,58,56,45,68,62]))
TOP = dict(zip(NAMES, [88,81,76,69,90,81,69,55,84,77,77,65,84,77]))
FOLDERS = dict(tiny='open-more/tinysol-all', vsco='open-more/vsco2-more',
               bear='open-sfz/sfzinstruments__karoryfer.bear-sax', bricks='open-more/choralebricks')
TERMS = {'tiny':'CC BY 4.0', 'bricks':'CC BY 4.0', 'bear':'CC0 1.0', 'vsco':'CC0 1.0',
         'vcsl':'CC0 1.0', 'iowa':'“may be downloaded and used for any projects, without restrictions”'}


def split():
    for source, folder in FOLDERS.items():
        for line in (REF/folder/'SHA256').read_text().splitlines():
            digest, rel = line.split('  ', 1)
            path = folder + '/files/' + rel
            if source == 'bricks':
                if re.search(r'/alignments/(01_tp|02_tp|03_bar|04_tba)\.csv$', rel):
                    # Ensemble timing alone. No isolated unison section to score.
                    if rel.split('/')[1].startswith('Vulpius'): continue
                    group = 'choose' if rel.split('/')[1].startswith(('Jan_', 'Telemann_')) else 'fit'
                    yield group, 'brass-section', 0, 0, source, path, digest
                continue
            if source == 'tiny':
                m = re.fullmatch(r'(TpC|Tbn|Hn|BTb|Ob|Bn|ASax)-ord-([A-G]#?\d)-(pp|mf|ff)-N-N.wav', Path(rel).name)
                if not m: continue
                name = dict(TpC='trumpet', Tbn='trombone', Hn='french-horn', BTb='tuba',
                            Ob='oboe', Bn='bassoon', ASax='alto-sax')[m[1]]
                k, v = key_of(m[2]), dict(pp=48, mf=84, ff=116)[m[3]]
            elif source == 'vsco':
                m = re.fullmatch(r'Brass/Trumpet/harmonM-sus/Sum_SHTrumpet_harmonM-sus_([A-G]#?\d)_v([13])_rr1.wav', rel)
                if not m: continue
                name, k, v = 'muted-trumpet', key_of(m[1])+12, 48 if m[2]=='1' else 116
            else:
                m = re.fullmatch(r'Samples/([a-g]b?\d)_looped_([pf]).wav', rel)
                if not m: continue
                name, k, v = 'baritone-sax', key_of(m[1].capitalize())+12, 48 if m[2]=='p' else 116
            group = partition(k)
            if group and LOW[name] <= k <= TOP[name]:
                yield group, name, k, v, source, path, digest
    for source, _, digest, path in inventory():
        m = re.fullmatch(r'flutes-reeds/tenorsax-vcsl/Non-Vibrato/BrettTenor_NV_Main_([A-G]#?\d)_vl([23])_rr1.wav',path)
        if source == 'vcsl' and m:
            k = key_of(m[1])+12
            if partition(k) and 44 <= k <= 76:
                yield partition(k), 'tenor-sax', k, 84 if m[2]=='2' else 116, source, path, digest
        m = re.fullmatch(r'winds-iowa/dynamics/SopSax\.NoVib\.(pp|mf|ff)\.(Ab3B3|C4B4|C5B5|C6Eb6)\.aiff',path)
        if source == 'iowa' and m:
            lo = key_of(m[2][:3] if m[2].startswith("Ab") else m[2][:2])
            group = {56:'choose',60:'fit',72:'test',84:'fit'}[lo]
            for k in range(lo, lo+(12 if lo in (60,72) else 4)):
                if k not in (72,83):
                    yield group, 'soprano-sax', k, dict(pp=48,mf=84,ff=116)[m[1]], source, path, digest


def partition(k):
    return (('fit',)*6 + (None,'choose','choose','test','test',None))[k % 12]


def inventory():
    with (LEDGER/'files.tsv').open() as f:
        return list(csv.reader(f, delimiter='\t'))[1:]


def approved():
    sources = {s['id']:s for s in json.loads((LEDGER/'sources.json').read_text())}
    for key, terms in TERMS.items():
        s = sources[key]
        if s['verdict'] != 'open' or s['license'] != terms or s.get('terms_read') is not True:
            raise ValueError('Unapproved source '+key)
    files = {path:(source,int(size),sha) for source,size,sha,path in inventory()}
    rows = sorted(split())
    if snapshot(rows) != (LAB/'wind_split.sha256').read_text().strip():
        raise ValueError('Wind split changed')
    for group,name,key,_,source,path,sha in rows:
        if group == 'test':
            for g,n,k,_,_,_,h in rows:
                if g!='test' and (h==sha or (g=='fit' and n==name and abs(k-key)<=1)):
                    raise ValueError('Leaked recording or adjacent training pitch')
        p = REF/path
        if (p.resolve() != p or not p.is_relative_to(REF) or
                files.get(path) != (source,p.stat().st_size,sha)):
            raise ValueError(path)
    return rows


def snapshot(rows):
    return hashlib.sha256(json.dumps(sorted(rows)).encode()).hexdigest()


def checked(path, sha):
    p = REF/path
    if hashlib.sha256(p.read_bytes()).hexdigest() != sha:
        raise ValueError(path)
    return p


if __name__ == '__main__':
    rows = sorted(split())
    print(snapshot(rows))
    for n in NAMES:
        print(n, Counter(g for g,name,*_ in rows if n==name))
