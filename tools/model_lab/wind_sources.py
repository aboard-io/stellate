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
WORK = ROOT / 'build/winds2'
WORK.mkdir(exist_ok=True)
NAMES = 'soprano-sax alto-sax tenor-sax baritone-sax oboe english-horn bassoon contrabassoon trumpet trombone french-horn tuba muted-trumpet brass-section'.split()
LOW = dict(zip(NAMES, [56,49,44,37,58,52,34,22,52,40,35,26,52,48]))
MID = dict(zip(NAMES, [72,65,60,53,74,67,50,38,68,58,56,45,68,62]))
TOP = dict(zip(NAMES, [88,82,78,70,93,81,72,60,84,77,77,65,84,77]))
FOLDERS = dict(tiny='open-more/tinysol-all', vsco='open-more/vsco2-more',
               bear='open-sfz/sfzinstruments__karoryfer.bear-sax', bricks='open-more/choralebricks')
TERMS = {'tiny':'CC BY 4.0', 'bricks':'CC BY 4.0', 'bear':'CC0 1.0', 'vsco':'CC0 1.0',
         'vcsl':'CC0 1.0', 'iowa':'“may be downloaded and used for any projects, without restrictions”'}


TERMS.update(mtg='CC BY 4.0', war='CC0 1.0', were='CC0 1.0')


def partition(k):
    # Leave E, G and B empty. All takes and velocities stay together.
    return (('fit',)*4 + (None,'choose','choose',None,'test','test','test',None))[k%12]


def split():
    for source, _, digest, path in inventory():
        file = Path(path).name
        if source == 'bricks':
            m = re.search(r'/(alignments|tracks)/(01_tp|02_tp|03_bar|04_tba|02_eh|01_ob)\.(csv|wav)$',path)
            if not m: continue
            piece = path.split('/')[-3]
            group = ('test' if piece.startswith('Vulpius') else
                     'choose' if piece.startswith(('Jan_', 'Telemann_')) else 'fit')
            # Alignments alone for the four-part timing study. Solo stems
            # are cut and pitch-guarded separately inside references().
            if m[1]=='alignments' and m[2] not in ('02_eh','01_ob'):
                yield group,'brass-section',0,0,source,path,digest
            if m[2] in ('01_tp','04_tba','01_ob','02_eh'):
                name = dict(zip(('01_tp','04_tba','01_ob','02_eh'),
                                ('trumpet','tuba','oboe','english-horn')))[m[2]]
                if group!='test' or name=='english-horn':
                    yield group,name,0,0,source,path,digest
            continue
        test = False
        if source == 'tiny':
            m = re.fullmatch(r'(TpC|Tbn|Hn|BTb|Ob|Bn|ASax)-ord-([A-G]#?\d)-(pp|mf|ff)-N-N.wav',file)
            if not m: continue
            name = dict(TpC='trumpet',Tbn='trombone',Hn='french-horn',BTb='tuba',
                        Ob='oboe',Bn='bassoon',ASax='alto-sax')[m[1]]
            k,v = key_of(m[2]),dict(pp=48,mf=84,ff=116)[m[3]]
        elif source == 'vsco':
            m = re.search(r'/(Trumpet|F Horn|Tenor Trombone|Tuba|Bassoon|Oboe)/(harmonM-sus|straightM-sus|[Ss]us|stac|Stacc)/.*_([A-G]#?\d)_v([1-4])_',path)
            if not m: continue
            name = {'Trumpet':'trumpet','F Horn':'french-horn','Tenor Trombone':'trombone'}.get(m[1],m[1].lower())
            if 'M-' in m[2]: name='muted-trumpet'
            k = key_of(m[3])+12
            v = (48,116 if name=='bassoon' else 84,116,120)[int(m[4])-1]
            test = m[2]!='harmonM-sus'
        elif source in ('bear','war','were'):
            m = re.fullmatch(r'([a-g]b?\d)_(?:looped_([pf])|vl([1-4])_rr\d|([pf])_rr\d_cnd|sus_cnd)\.wav',file)
            if not m: continue
            name = dict(bear='baritone-sax',war='tuba',were='alto-sax')[source]
            k = key_of(m[1].capitalize())+12
            v = (48,70,94,116)[int(m[3])-1] if m[3] else {None:84,'p':48,'f':116}[m[2] or m[4]]
            test = source!='bear'
        elif source == 'mtg':
            # The WAVs duplicate the trimmed FLAC performances. Never use
            # neighboring zones or count them as extra round robins.
            m = re.fullmatch(r'(ten|bar)_([pmf])_(\d+)\.flac',file)
            if not m: continue
            name = 'tenor-sax' if m[1]=='ten' else 'baritone-sax'
            k = (43 if m[1]=='ten' else 35)+int(m[3])
            v = dict(p=48,m=84,f=116)[m[2]]
            test = True
        elif source == 'vcsl':
            m = re.search(r'/Non-Vibrato/BrettTenor_NV_Main_([A-G]#?\d)_vl([23])_rr1.wav$',path)
            if not m: continue
            name,k,v = 'tenor-sax',key_of(m[1])+12,84 if m[2]=='2' else 116
        elif source == 'iowa':
            m = re.fullmatch(r'SopSax\.(NoVib|Vib)\.(pp|mf|ff)\.(Ab3B3|C4B4|C5B5|C6Eb6)\.aiff',file)
            if not m or '/dynamics/' not in path: continue
            lo = {'Ab3B3':56,'C4B4':60,'C5B5':72,'C6Eb6':84}[m[3]]
            for k in range(lo,lo+(12 if lo in (60,72) else 4)):
                group = partition(k)
                if group and (group=='test')==(m[1]=='Vib'):
                    yield group,'soprano-sax',k,dict(pp=48,mf=84,ff=116)[m[2]],source,path,digest
            continue
        else: continue
        group = partition(k)
        if name in ('trombone','french-horn'):
            group = partition(k-4)
        if name=='muted-trumpet':
            group = {58:'test',60:'fit',63:'fit',68:'choose',70:'test',74:'fit',77:'choose',81:'test'}.get(k)
        if group and (group=='test')==test and LOW[name]<=k<=TOP[name]:
            yield group,name,k,v,source,path,digest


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
        for g,n,k,_,s,_,h in rows:
            if g==group: continue
            if (h==sha and not (source=='iowa' and g!='test' and group!='test')
                    or n==name and k and key and abs(k-key)<=1):
                raise ValueError('Leaked recording or adjacent pitch')
            if (group=='test' and name==n and s==source
                    and name not in ('soprano-sax','muted-trumpet','english-horn','brass-section')):
                raise ValueError('Shared test session')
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
