"""The modelled instruments and their recordings, as notes and phrases, for the listening page (tools/listen.mjs) and the
hearing score (hearing_score.py). One row an instrument: what plays it now, what played it before, and which recordings
show it. The recordings are read where they lie, outside the repository, and never copied into it."""
import json, os, re, subprocess, sys, tempfile, zipfile, zlib
from pathlib import Path
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
for d in ('tools/model_lab', 'tools/fit/struck', 'tools/pluck'):
    if str(ROOT / d) not in sys.path: sys.path.append(str(ROOT / d))
import windkit as wk
SR = 48000
LEAD = 480              # samples kept before a note starts (10 ms)
BEFORE = '66d87bd0'     # the engine before the models of 21 December 2026
PHIL = Path.home() / 'Library/Caches/Stellate/Philharmonia'
VEL = {'pp': 40, 'mf': 80, 'ff': 118}


def _i(label, family, now, before, refs, held=True, phil=None, **k):
    return dict(label=label, family=family, now=now, before=before, refs=refs, held=held, phil=phil, **k)


# refs: ('wind', windkit's name), ('struck', recordings.py's), ('pluck', refs.py's), ('drum', skins.py's), ('phil', technique)
# phil: Philharmonia's archive: (zip, the name in its files, technique): second takes, and played phrases
P = lambda z, n=None, t='normal': (z, n or z.replace(' ', '-'), t)
CATALOG = {
    'soprano': _i('Soprano saxophone', 'winds', 'MODEL SOPRANO', 'MODEL SOPRANO', ('wind', 'soprano')),
    'alto': _i('Alto saxophone', 'winds', 'MODEL ALTO', 'MODEL ALTO', ('wind', 'alto'), phil=P('saxophone')),
    'tenor': _i('Tenor saxophone', 'winds', 'MODEL TENOR', 'MODEL TENOR', ('wind', 'tenor')),
    'baritone': _i('Baritone saxophone', 'winds', 'MODEL BARI', 'MODEL BARI', ('wind', 'baritone')),
    'flute': _i('Flute', 'winds', 'MODEL FLUTE', 'kit:flute', ('wind', 'flute'), phil=P('flute')),
    'piccolo': _i('Piccolo', 'winds', 'MODEL PICCOLO', 'kit:piccolo', ('wind', 'piccolo')),
    'recorder': _i('Recorder', 'winds', 'MODEL RECORDER', None, ('wind', 'altorecorder')),
    'ocarina': _i('Ocarina', 'winds', 'MODEL OCARINA', None, ('wind', 'ocarina')),
    'clarinet': _i('Clarinet', 'winds', 'MODEL CLARINET', 'kit:clarinet', ('wind', 'clarinet'), phil=P('clarinet')),
    'bassclarinet': _i('Bass clarinet', 'winds', 'MODEL BASS CLARINET', 'kit:bassClarinet', ('wind', 'bassclarinet'), phil=P('bass clarinet')),
    'oboe': _i('Oboe', 'winds', 'MODEL OBOE', 'kit:oboe', ('wind', 'oboe'), phil=P('oboe')),
    'englishhorn': _i('English horn', 'winds', 'MODEL ENGLISH HORN', 'kit:englishHorn', ('wind', 'englishhorn'), phil=P('cor anglais', 'english-horn')),
    'bassoon': _i('Bassoon', 'winds', 'MODEL BASSOON', 'kit:bassoon', ('wind', 'bassoon'), phil=P('bassoon')),
    'contrabassoon': _i('Contrabassoon', 'winds', 'MODEL CONTRABASSOON', 'kit:contra', ('wind', 'contrabassoon'), phil=P('contrabassoon')),
    'trumpet': _i('Trumpet', 'brass', 'MODEL TRUMPET', 'MODEL TRUMPET', ('wind', 'trumpet'), phil=P('trumpet')),
    'trombone': _i('Trombone', 'brass', 'MODEL TROMBONE', 'MODEL TROMBONE', ('wind', 'trombone'), phil=P('trombone')),
    'horn': _i('French horn', 'brass', 'MODEL HORN', 'MODEL HORN', ('wind', 'horn'), phil=P('french horn')),
    'tuba': _i('Tuba', 'brass', 'MODEL TUBA', 'MODEL TUBA', ('wind', 'tuba'), phil=P('tuba')),
    'accordion': _i('Accordion', 'reeds and organs', 'MODEL ACCORDION', 'kit:accordion', ('wind', 'accordion')),
    'harmonica': _i('Harmonica', 'reeds and organs', 'MODEL HARMONICA', 'kit:harmonica', ('wind', 'harmonica')),
    'harmonium': _i('Harmonium', 'reeds and organs', 'MODEL HARMONIUM', 'kit:reedOrgan', ('wind', 'harmonium')),
    'pipeflute': _i('Pipe organ, flute stop', 'reeds and organs', 'kit:pipeFlute', None, ('wind', 'organ8')),
    'pipeorgan': _i('Pipe organ, principals', 'reeds and organs', 'MODEL PIPE ORGAN', 'kit:org_pipe', ('wind', 'churchloud')),
    'violin': _i('Violin', 'bowed strings', 'kit:violin', 'kit:violin', ('phil', 'violin'), phil=P('violin', t='arco-normal')),
    'viola': _i('Viola', 'bowed strings', 'kit:viola', 'kit:viola', ('phil', 'viola'), phil=P('viola', t='arco-normal')),
    'cello': _i('Cello', 'bowed strings', 'kit:cello', 'kit:cello', ('phil', 'cello'), phil=P('cello', t='arco-normal')),
    'doublebass': _i('Double bass, bowed', 'bowed strings', 'kit:arcoBass', 'kit:arcoBass', ('phil', 'double bass'), phil=P('double bass', t='arco-normal')),
}
for n, label, now, before, rec in (
        ('tine', 'Tine electric piano', 'TINE PIANO', 'kit:ep_tine', 'tine'), ('reed', 'Reed electric piano', 'REED PIANO', 'kit:ep_reed', 'reed'),
        ('pluckreed', 'Pluckreed', 'PLUCKREED', 'SAMPLED EP', 'pluckreed'), ('harpsichord', 'Harpsichord', 'HARPSICHORD', 'HARPSICHORD', 'harpsi-unk'),
        ('stagegrand', 'Electric grand', 'STAGE GRAND', 'MODEL GRAND', 'egrand'), ('uprightpiano', 'Upright piano', 'UPRIGHT', 'MODEL GRAND', 'upright'),
        ('marimba', 'Marimba', 'MARIMBA', 'kit:mal_marimba', 'marimba'), ('vibraphone', 'Vibraphone', 'VIBRAPHONE', 'kit:mal_vibes', 'vibes'),
        ('xylophone', 'Xylophone', 'XYLOPHONE', 'XYLOPHONE', 'xylo'), ('glockenspiel', 'Glockenspiel', 'GLOCKENSPIEL', 'TABLE BELLS', 'glock'),
        ('celesta', 'Celesta', 'CELESTA', 'CELESTA', 'celesta'), ('crotales', 'Crotales', 'CROTALES', 'FM BELL', 'crotale'), ('chimes', 'Tubular bells', 'CHIMES', 'TUBULAR BELLS', 'chimes'),
        ('kalimba', 'Kalimba', 'KALIMBA', 'KALIMBA', 'kalimba'), ('steelpan', 'Steel pan', 'STEEL PAN', 'STEEL PANS', 'pan')):
    CATALOG[n] = _i(label, 'keys and mallets', 'MODEL ' + now, before, ('struck', rec), held=False)
CATALOG['grand'] = _i('Grand piano (STRUCK GRAND)', 'keys and mallets', 'STRUCK GRAND', 'MODEL GRAND', ('struck', 'grand'), held=False)
CATALOG['modelgrand'] = _i('Grand piano (MODEL GRAND)', 'keys and mallets', 'MODEL GRAND', 'MODEL GRAND', ('struck', 'grand'), held=False)
for n, label, now, before, rec in (
        ('nylon', 'Nylon guitar', 'NYLON GUITAR', 1, 'nylon'), ('steel', 'Steel guitar', 'STEEL GUITAR', 1, 'steel'), ('electric', 'Electric guitar, clean', 'ELECTRIC GUITAR', 1, 'electric'),
        ('bass', 'Electric bass, fingers', 'ELECTRIC BASS', 1, 'bass'), ('picked', 'Electric bass, pick', 'PICKED BASS', 1, 'picked'), ('uprightbass', 'Double bass, plucked', 'UPRIGHT BASS', 1, 'upright'),
        ('harp', 'Harp', 'HARP', 'HARP', 'harp'), ('ukulele', 'Ukulele', 'UKULELE', 'UKULELE', 'ukulele'), ('banjo', 'Banjo', 'BANJO', 'BANJO', 'banjo'), ('sitar', 'Sitar', 'SITAR', 'SITAR', 'sitar')):
    CATALOG[n] = _i(label, 'plucked strings', 'MODEL ' + now, 'MODEL ' + now if before == 1 else before, ('pluck', rec), held=False)
CATALOG['mandolin'] = _i('Mandolin', 'plucked strings', 'MODEL MANDOLIN', 'MODEL MANDOLIN', ('phil', 'mandolin'), held=False, phil=P('mandolin'))
for n, label, now, old in (
        ('conga', 'Conga', 'kit:conga', 1), ('bongo', 'Bongo', 'kit:bongo', 1), ('dayan', 'Tabla, right hand', 'kit:dayan', 1), ('bayan', 'Tabla, left hand', 'kit:bayan', 1), 
        ('frame', 'Frame drum', 'kit:frame', 1), ('shaker', 'Shaker', 'kit:shaker', 1), ('tambourine', 'Tambourine', 'kit:tambourine', 1), ('darbuka', 'Darbuka', 'pad:MODELED WORLD/DARBUKA', 0), ('cajon', 'Cajon', 'pad:MODELED HANDS/CAJON', 0),
        ('claves', 'Claves', 'pad:MODELED HANDS/CLAVES', 0), ('woodblock', 'Wood block', 'pad:MODELED WORLD/WOODBLOCK', 0), ('cowbell', 'Cowbell', 'pad:MODELED HANDS/COWBELL', 0), ('triangle', 'Triangle', 'pad:MODELED WORLD/TRIANGLE', 0),
        ('timpani', 'Timpani', 'kit:timpani', 1), ('jazzkick', 'Jazz kick', 'kit:ad_jkick', 1), ('roomkick', 'Room kick', 'kit:ad_rkick', 1), ('jazzsnare', 'Jazz snare', 'kit:ad_jsnare', 1), ('roomsnare', 'Room snare', 'kit:ad_rsnare', 1),
        ('jazztom', 'Rack tom', 'kit:ad_jtom', 1), ('floortom', 'Floor tom', 'kit:ad_ftom', 1), ('sidestick', 'Side stick', 'kit:ad_rim', 1), ('closedhat', 'Closed hat', 'kit:ad_jhat', 1), ('openhat', 'Open hat', 'kit:ad_johat', 1),
        ('ride', 'Ride cymbal', 'kit:ad_jride', 1), ('crash', 'Crash cymbal', 'kit:ad_crash', 1)):
    CATALOG[n] = _i(label, 'drums and percussion', now, now if old else None, ('drum', n), held=False)
# (modelled, and no recording to hold them against)
UNHEARD = ['Djembe (its fit borrowed a small darbuka)', 'Flugelhorn', 'Tonewheel organ', 'Clavkeys', 'Brush snare', 'Church bell', 'Singing voices']


for n in ('accordion', 'harmonica', 'harmonium'): CATALOG[n]['op'] = dict(posZ=127)   # (recorded with one bank of reeds: the model's second is left off, as in its fit)


# ---- the sampler library that comes with GarageBand and Logic, where it is installed: instruments with no other recording,
# and second sets for some that have one. It may be studied where it lies, and never copied into the repository or published.
# Its notes are edited: cut at the start, looped or faded at the end, many brought to one peak ("flat": no level to compare).
APPLE = Path('/Library/Application Support/GarageBand/Instrument Library/Sampler/Sampler Files')
LOGIC = Path('/Library/Application Support/Logic/EXS Factory Samples/04 Keyboards')
N3, NAME = r'n(\d{3}|\d\d)\.aif$', r'([A-G]#?\d)'
LIBRARY = {                                # folder; (pattern of a name whose last group is the key, dynamic, velocity); semitones its names are out
    'oud': ('Turkish Oud Lute', [(r'Nvb_(\d\d)p', 'p', 60), (r'Nvb_(\d\d)f', 'f', 111)], 0, True),
    'koto': ('Japanese Koto', [(rf'nrm v{v} {N3}', f'v{v}', q) for v, q in ((3, 40), (5, 80), (7, 115))], 0, False),
    'dulcimer': ('Celtic Hammered Dulcimer', [(rf'-{k} {NAME}[a-z]\.aif$', k, q) for k, q in (('sft', 40), ('med', 80), ('hrd', 115))], 24, False),
    'muted': ('Muted Electric Guitar', [(rf'CLEAN-{NAME}X0{i}\.aif$', f'x{i}', q) for i, q in ((1, 33), (2, 60), (3, 80), (4, 100), (5, 115))], 12, False),
    'harmonics': ('Acoustic Harmonics', [(rf'Hrmncs {NAME}[a-d]\.aif$', 'mf', 80)], 12, True),
    'slap': ('Slapped Electric Bass', [(rf'SLCO1{NAME}X0{i}\.aif$', f'x{i}', q) for i, q in ((3, 45), (4, 80), (5, 105))], 0, False),
    'pop': ('Slapped Electric Bass', [(rf'SLCO1{NAME}X0{i}\.aif$', f'x{i}', q) for i, q in ((6, 60), (7, 90), (8, 115))], 0, False),
    'fretless': ('Fretless Electric Bass', [(rf'BWACO1{NAME}X0{i}\.aif$', f'x{i}', q) for i, q in ((3, 45), (4, 70), (5, 95), (6, 115))], 0, False),
    'shakuhachi': ('Japanese Shakuhachi Flute', [(r'nrm ' + N3, 'mf', 80)], 0, False),
    'panpipes': ('Peruvian Panpipes', [(r'SoftAtk ' + N3, 'pp', 50), (r'HardAtk ' + N3, 'mf', 90)], 0, False),
    'englishhorn': ('English Horn Solo', [(r'sus_m[fp]_' + NAME, 'mf', 80)], 0, True),
    'sitar': ('Indian Sitar', [(r'Nvb_(\d\d)p', 'p', 60), (r'Nvb_(\d\d)f', 'f', 111)], 0, True),
    'fiddle': ('Irish Fiddle', [(r' vib ' + N3, 'mf', 80)], 0, True), 'plainfiddle': ('Irish Fiddle', [(r'novib ' + N3, 'mf', 80)], 0, True),
    'tenor': ('Tenor Sax', [(r'TESLNOM([A-G]\d)X01$', 'mf', 80), (r'TESLNOM([A-G]#\d)X1$', 'mf', 80)], 12, True),
    'musicbox': (LOGIC / 'Music Box_consolidated.caf', None, 0, True), 'melodica': (LOGIC / 'Toy Melodica_consolidated.caf', [62, 66, 67, 69, 71, 72, 74, 76], 0, True)}
for n, label, family, now, before, held in (
        ('shakuhachi', 'Shakuhachi', 'winds', 'MODEL SHAKUHACHI', 'SHAKUHACHI', 1), ('panpipes', 'Pan pipes', 'winds', 'MODEL PAN PIPES', 'PAN FLUTE', 1), ('melodica', 'Melodica (against a toy one)', 'reeds and organs', 'MODEL MELODICA', 'MELODICA', 1),
        ('musicbox', 'Music box', 'keys and mallets', 'MODEL MUSIC BOX', 'MUSIC BOX', 0), ('oud', 'Oud', 'plucked strings', 'MODEL OUD', 'OUD', 0), ('koto', 'Koto', 'plucked strings', 'MODEL KOTO', 'KOTO', 0), ('dulcimer', 'Hammered dulcimer', 'plucked strings', 'MODEL DULCIMER', 'DULCIMER', 0)):
    CATALOG[n] = _i(label, family, now, before, ('library', n), held=bool(held))
for n, of, label in (('englishhorn', 'englishhorn', 'English horn, second set'), ('tenor', 'tenor', 'Tenor saxophone, second set'), ('sitar', 'sitar', 'Sitar, second set'), ('fiddle', 'violin', 'Violin, against a fiddle'), ('plainfiddle', 'violin', 'Violin, against a fiddle without vibrato')):
    c = CATALOG[of]; CATALOG[n if n not in CATALOG else n + '2'] = _i(label, c['family'], c['now'], c['before'], ('library', n), held=c['held'], second=True)


CATALOG['timpani']['key'] = 46   # (the recorded drum stands a semitone over the key its file names)


# ---- the recordings

def high(x, key):
    """The room's rumble taken out, under what is played."""
    return signal.sosfilt(signal.butter(4, min(28., .6 * float(wk.hz(key))), 'hp', fs=SR, output='sos'), x)


def start_of(x, held):
    """Where a note begins: a held one's foot (30 dB under its body, or where it rises out of the room), a struck one's blow."""
    if held:
        e = wk.envelope(x, SR, .008, .002); L = np.median(np.sort(e)[len(e) // 2:]); i = int(np.argmax(e > L - 6))
        floor = np.percentile(e[:max(i, 3)], 20) if i > 20 else -200
        while i > 0 and e[i - 1] > max(L - 30, floor + 6): i -= 1
        return int((i * .002 + .004) * SR)
    import recordings
    return int(recordings.onset(x.astype(np.float32), int(.6 * SR)))


def end_of(x):
    """Where a held note is let go (seconds): the last time it stands within 6 dB of its body; None if the cut ends first."""
    e = wk.envelope(x, SR, .02, .005); L = np.median(np.sort(e)[len(e) // 2:]); k = np.flatnonzero(e > L - 6)
    t = (k[-1] * .005 + .02) if len(k) else None
    return t if t is not None and t < len(x) / SR - .06 else None


def place(x, held, secs, key):
    """A note cut from LEAD samples before its start; its length and where it is let go."""
    x = high(np.asarray(x, float), key)
    a = start_of(x, held); y = x[max(0, a - LEAD):]
    if a < LEAD: y = np.concatenate([np.zeros(LEAD - a), y])
    off = end_of(y) if held else None
    y = y[:int((secs + .5 if held else secs) * SR)]
    if off is not None and off > len(y) / SR - .06: off = None
    return y, off


def one_side(x):
    """One channel of a stereo sound: the middle where the two agree, else the louder (summed, a wide pair would cancel)."""
    if np.corrcoef(x[:, 0], x[:, 1])[0, 1] > .9: return x.mean(1)
    return x[:, int(np.sum(x[:, 1] ** 2) > np.sum(x[:, 0] ** 2))]


def library_load(path, at=None):
    cut = ['-ss', str(at[0]), '-t', str(at[1] - at[0])] if at else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', str(path), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return one_side(np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float))


def library_index(src):
    """A library folder's plain notes, those whose pitch is what their names say. Kept in build/work, as names and numbers only."""
    where, what, shift, flat = LIBRARY[src]; path = APPLE / where; R = []
    if not path.exists(): return []
    kept = ROOT / f'build/work/library-{src}.json'
    if kept.exists(): return json.loads(kept.read_text())
    if path.is_dir():
        for f in sorted(path.rglob('*')):
            for pat, dyn, vel in what:
                if m := re.search(pat, f.name): k = m[m.lastindex]; R.append(dict(key=(int(k) if k.isdigit() else wk.key_of(k)) + shift, vel=vel, dyn=dyn, lib=str(f)))
    else:                                  # (one long file, silence between its notes)
        x = library_load(path); e = wk.envelope(x, SR, .02, .01); on = np.convolve(e > -75, np.ones(5), 'same') > 0; ed = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]]))).reshape(-1, 2) * .01; ed = [(a, b) for a, b in ed if b - a > 1.5]
        for i, (a, b) in enumerate(ed):
            if isinstance(what, list): k = what[i // 2] if i // 2 < len(what) else None
            else: y = x[int(a * SR):int(min(b, a + 1.5) * SR)]; Y = np.abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 17)); f = np.argmax(Y) * SR / (1 << 17); k = int(round(69 + 12 * np.log2(max(f, 20) / 440)))
            if k and 36 <= k <= 110: R.append(dict(key=k, vel=88, dyn='one', lib=str(path), at=(max(0, a - .05), float(b))))
    out, seen = [], {}
    for r in R:
        x = library_load(r['lib'], r.get('at')); y = high(x, r['key']); a = blow(y) + int((.03 if src == 'muted' else .12) * SR)
        if len(y) - a < SR // 20: continue
        f, _ = wk.pitch(y[a:a + SR // 2], float(wk.hz(r['key'])), SR, 1.5)
        if len(y) - a < (SR // 20 if src == 'muted' else SR // 3) or abs(1200 * np.log2(f / wk.hz(r['key']))) > 60: continue
        q = seen.setdefault((r['key'], r['dyn']), []); out.append(dict(r, set=src, take=len(q), flat=flat)); q.append(r)
    kept.parent.mkdir(parents=True, exist_ok=True); kept.write_text(json.dumps(out)); return out


def phil_index(zipname, name, technique):
    p = PHIL / (zipname + '.zip'); out = []
    if not p.exists(): return out
    D = {'pianissimo': 'pp', 'piano': 'pp', 'mezzo-piano': 'mf', 'mezzo-forte': 'mf', 'forte': 'ff', 'fortissimo': 'ff'}
    for f in sorted(zipfile.ZipFile(p).namelist()):
        m = re.fullmatch(re.escape(name) + r'_([A-G]s?\d)_([\w-]+)_([a-z-]+)_([a-z-]+)\.mp3', Path(f).name)
        if m and (technique is None or m[4] == technique): out.append(dict(zip=str(p), name=f, key=wk.key_of(m[1].replace('s', '#')), len=m[2], dyn=D.get(m[3]), mark=m[3], tech=m[4]))
    return out


def phil_load(r):
    with tempfile.NamedTemporaryFile(suffix='.mp3') as t:
        t.write(zipfile.ZipFile(r['zip']).read(r['name'])); t.flush()
        return wk.load(t.name, SR)


def spread(rows, n):
    """At most n of the rows, evenly over (dynamic, key)."""
    rows = sorted(rows, key=lambda r: (r['vel'], r['key'], str(r.get('take'))))
    return rows if len(rows) <= n else [rows[int(i)] for i in np.linspace(0, len(rows) - 1, n)]


def index(name):
    """An instrument's recorded notes, unloaded: key, vel (1..127), dyn, set (one gain, one player), take, and how to load it."""
    c = CATALOG[name]; kind, src = c['refs']; R = []
    if kind == 'wind':
        for r in wk.refs():
            if r['inst'] == src and abs(r['cents']) < 45 and r['dur'] > .7: R.append(dict(key=r['key'], vel=VEL[r['dyn']], dyn=r['dyn'], set=src, take=0, path=r['file'], at=(r['start'], r['end'])))
    elif kind == 'struck':
        import recordings
        for r in recordings.rows(src): R.append(dict(key=r['key'], vel=int(r['vel'] * 127), dyn=r['layer'], set=src, take=0, row=r))
        seen = {}
        for r in R: q = seen.setdefault((r['key'], r['dyn']), []); r['take'] = len(q); q.append(r)
    elif kind == 'pluck':
        import refs
        for r in refs.index(src):
            v = int(r['vel'] * 127)
            if 'run' in r: R += [dict(key=k, vel=v, dyn=str(v), set=src, take=0, string=r.get('string'), path=r['file'], run=(r['run'], k - r['run'][0])) for k in range(r['run'][0], r['run'][1] + 1)]
            else: R.append(dict(key=r['key'], vel=v, dyn=str(v), set=src, take=r.get('take', 0), string=r.get('string'), path=r['file'], cached=1))
    elif kind == 'drum':
        import drumfit, skins
        S = dict(skins.SKIN[src], name=src)
        for r in drumfit.strokes(S): R.append(dict(key=c.get('key', S['key']), vel=int(np.clip(r['vel'] * 127, 1, 127)), dyn=str(round(r['vel'], 2)), set=src, take=0, stroke=r['stroke'], place=r['place'], x=r['x'], len=r['len']))
        seen = {}
        for r in R: q = seen.setdefault((r['stroke'], r['dyn']), []); r['take'] = len(q); q.append(r)
    elif kind == 'phil': R = phil_notes(name)
    elif kind == 'library': R = library_index(src)
    return R


def phil_notes(name):
    c = CATALOG[name]
    if not c['phil']: return []
    order = {'1': 0, '15': 1, 'long': 2} if c['held'] else {'very-long': 0}
    R = [dict(r, vel=VEL[r['dyn']], set='philharmonia', take=(order[r['len']], r['mark'])) for r in phil_index(*c['phil']) if r['dyn'] and r['len'] in order]
    return [r for r in R if 24 <= r['key'] <= 100]


def note(name, r, secs=2.5):
    """A row's sound at 48 kHz from LEAD samples before its start, with `off` (seconds from there) and `len`; None if it is no note."""
    held = CATALOG[name]['held']
    try:
        if 'x' in r: x = np.asarray(r['x'], float)[:int(min(secs, r['len']) * SR)]; return dict(r, x=x, off=None)
        if 'lib' in r:                     # (what is looped is left out near its end, where it may be blended)
            x = library_load(r['lib'], r.get('at')); x = x[:len(x) - int(min(.5, len(x) / SR * .2) * SR)] if held else x
            if not held: x = high(x, r['key']); a = blow(x); x = np.concatenate([np.zeros(max(0, LEAD - a)), x[max(0, a - LEAD):]]); return dict(r, x=x[:int(secs * SR)], off=None)
        elif 'zip' in r: x = phil_load(r)
        elif 'row' in r:
            import recordings
            x = recordings.note(r['row'], 6.0).astype(float); x = np.concatenate([np.zeros(LEAD), x[max(0, recordings.onset(x) - 0):]]); return dict(r, x=x[:int(secs * SR)], off=None)
        elif 'run' in r:
            import refs
            x = refs.load(r['path']); (lo, hi), i = r['run']; at = refs.cut_run(x, lo, hi)
            if len(at) != hi - lo + 1: return None
            x = x[at[i]:at[i + 1] - 480 if i + 1 < len(at) else None]
        elif r.get('cached'):
            import refs
            x = refs.load(r['path'])
        else:
            a, b = r['at']; x = wk.load(r['path'], SR)[int(a * SR):int((b + .1) * SR)]
    except (subprocess.CalledProcessError, OSError, KeyError): return None
    if len(x) < .25 * SR or not np.any(x): return None
    if 'run' in r or r.get('cached'):
        import refs
        x = high(np.asarray(x, float), r['key']); a = refs.onset(x.astype(np.float32)); x = np.concatenate([np.zeros(max(0, LEAD - a)), x[max(0, a - LEAD):]])[:int(secs * SR)]
        return dict(r, x=x, off=None)
    y, off = place(x, held, secs, r['key'])
    return dict(r, x=y, off=off) if len(y) > .4 * SR else None


# ---- phrases, as played

def transcribe(x, near):
    """The notes of a recorded line: [(start, key, end, joined)], seconds; joined when no gap parts it from the one before."""
    from scipy.signal import medfilt
    f0 = float(wk.hz(near)); W = int(max(.045, 3.2 / (f0 / 2)) * SR); hop = 480; e = wk.envelope(x, SR, .01, .01); top = np.percentile(e, 95); N = 1 << int(np.ceil(np.log2(2 * W))); K = []
    lo, hi = int(SR / min(2400, f0 * 6)), min(W - 2, int(SR / (f0 / 2.9)))
    for i in range(0, len(x) - W, hop):
        s = x[i:i + W]; ac = np.fft.irfft(np.abs(np.fft.rfft(s - s.mean(), N)) ** 2)[:hi + 2]; ac = ac / (ac[0] + 1e-20) / (1 - np.arange(hi + 2) / W * .98)
        peaks = [k for k in range(lo + 1, hi) if ac[k] > ac[k - 1] and ac[k] >= ac[k + 1]]; best = max((ac[k] for k in peaks), default=0)
        k = next((k for k in peaks if ac[k] > .88 * best), 0)
        c = int((i + W / 2) / hop); l = e[min(c, len(e) - 1)]
        K.append(69 + 12 * np.log2(SR / k / 440) if k and best > .5 and l > top - 32 else 0)
    K = medfilt(np.array(K), 7); q = np.round(K).astype(int); off = W / 2 / SR; seg = []; i = 0
    while i < len(q):
        j = i
        while j < len(q) and q[j] == q[i]: j += 1
        if q[i] > 0 and j - i >= 7: seg.append([i * .01 + off, q[i], j * .01 + off])
        i = j
    out = []
    for a, k, b in seg:                    # (two pieces of one note, with no dip between them, are one)
        if out and out[-1][1] == k:
            m = e[int(out[-1][2] / .01) - 2:int(a / .01) + 2]
            if len(m) and m.min() > min(np.median(e[int(out[-1][0] / .01):int(out[-1][2] / .01)]), np.median(e[int(a / .01):int(b / .01)])) - 6: out[-1][2] = b; continue
        out.append([a, k, b])
    # a note struck again at one pitch, seen as a dip of 6 dB within it
    cutn = []
    for a, k, b in out:
        i0, i1 = int(a / .01), int(b / .01); s = e[i0:i1]; L = np.median(s) if len(s) else 0; dips = [i for i in range(6, len(s) - 6) if s[i] < L - 7 and s[i] == s[max(0, i - 6):i + 7].min()]; last = a
        for d in dips: cutn.append([last, k, i0 * .01 + d * .01]); last = i0 * .01 + d * .01
        cutn.append([last, k, b])
    N = []
    for n, (a, k, b) in enumerate(cutn):
        if b - a < .06: continue
        # the start: where the level climbs into the note, looked for between the last note's middle and this one's
        joined = False; t = a
        if N:
            p = N[-1]; m0, m1 = int((p[0] + p[2]) / 2 / .01), int((a + b) / 2 / .01); s = e[m0:m1]
            if len(s) > 3:
                d = int(np.argmin(s)); L = min(np.median(e[int(p[0] / .01):int(p[2] / .01)]), np.median(e[int(a / .01):int(b / .01)])); joined = bool(s[d] > L - 9)
                if joined: p[2] = t = (p[2] + a) / 2
                else:
                    up = d + int(np.argmax(s[d:] > L - 12)) if (s[d:] > L - 12).any() else d; back = d - int(np.argmax(s[:d + 1][::-1] > L - 12)) if (s[:d + 1] > L - 12).any() else d
                    t = (m0 + up) * .01; p[2] = min(t, (m0 + back) * .01 + .01)
        else: t = max(0, start_of(x[:int(b * SR)], True) / SR)
        N.append([float(t), int(k), float(b), joined])
    return [tuple(n) for n in N if n[2] - n[0] > .05]


PHRASE = {'legato': 'slurred', 'arco-legato': 'slurred', 'tongued-slur': 'tongued lightly', 'nonlegato': 'tongued', 'arco-detache': 'separate bows', 'arco-tenuto': 'separate bows, held', 'tenuto': 'tongued, held', 'normal': 'swelling and dying away'}


def phrases(name, most=6, secs=5.):
    """Played phrases: { x, notes [(start, key, end, joined)], tech, words }. Only from recordings of whole phrases."""
    c = CATALOG[name]; out = []
    if not c['phil']: return out
    R = [r for r in phil_index(c['phil'][0], c['phil'][1], None) if r['len'] == 'phrase' and r['tech'] in PHRASE and (r['tech'] != 'normal' or 'cresc' in r['mark'])]
    by = {}
    for r in R: by.setdefault(r['tech'], []).append(r)
    pick = [q for i in range(20) for t in PHRASE for q in [sorted(by.get(t, []), key=lambda r: zlib.crc32(r['name'].encode()))] if i < len(q) for q in [q[i]]]
    for r in pick:
        if len(out) >= most: break
        x = high(phil_load(r), r['key'])
        if r['tech'] == 'normal':   # (one long note: what it is told by its own level)
            a = start_of(x, True); y = np.concatenate([np.zeros(max(0, LEAD - a)), x[max(0, a - LEAD):]]); e = wk.envelope(y, SR, .05, .05); n = int(np.flatnonzero(e > e.max() - 28)[-1]) + 1
            if not 2 < n * .05 < 11: continue
            out.append(dict(x=y[:int((n * .05 + .4) * SR)], notes=[(LEAD / SR, r['key'], n * .05, False)], course=(e[:n] - e[:n].max()).tolist(), tech='swell', words=PHRASE['normal'], name=Path(r['name']).name)); continue
        N = []
        for n in transcribe(x, r['key']):  # (a slurred line's leaps may dip; it was still one breath or bow)
            j = n[3] or ('legato' in r['tech'] and bool(N) and n[0] - N[-1][2] < .06 and n[1] != N[-1][1])
            if n[3] and N and N[-1][1] == n[1]: N[-1] = (*N[-1][:2], n[2], N[-1][3])
            else: N.append((*n[:3], j))
        if len({n[1] for n in N}) < 2 or len(N) < (3 if len(x) < 2 * SR else 5) or abs(N[0][1] - r['key']) > 1: continue
        a = N[0][0] - LEAD / SR; k = next((i for i, n in enumerate(N) if n[2] - a > secs), len(N)); k = max(3, k); k -= k > 5 and N[k - 1][2] - N[k - 1][0] < .2; b = N[k - 1][2]
        y = x[max(0, int(a * SR)):int((b + .12) * SR)].copy(); y = np.concatenate([np.zeros(max(0, -int(a * SR))), y]); f = int(.08 * SR); y[-f:] *= np.linspace(1, 0, f)
        jumps = [abs(p[1] - q[1]) for p, q in zip(N[:k], N[1:k])]; short = min(n[2] - n[0] for n in N[:k])
        if max(jumps) > 14 or len(y) > 7.5 * SR or short < .13 or any(j == 12 and q[3] for j, q in zip(jumps, N[1:k])): continue   # (a misread octave, or a scrap)
        out.append(dict(x=y, notes=[(p - a, q, s - a, j) for p, q, s, j in N[:k]], tech=r['tech'], words=PHRASE[r['tech']], name=Path(r['name']).name))
    return out


# ---- the engine

def render(engine, jobs, procs=3):
    """Jobs as tools/listen/render.mjs takes them, without `out`; returns the engine's place and each job's sound."""
    with tempfile.TemporaryDirectory(prefix='listen') as d:
        for i, j in enumerate(jobs): j['out'] = f'{d}/{i}.f32'
        p = Path(d) / 'jobs.json'; p.write_text(json.dumps(dict(sr=SR, engine=engine, jobs=jobs), default=float))
        r = subprocess.run(['node', str(ROOT / 'tools/listen/render.mjs'), str(p), str(procs)], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(r.stderr[-800:])
        return json.loads(r.stdout.strip().splitlines()[-1]), [np.fromfile(j['out'], np.float32).astype(float) for j in jobs]


def note_job(name, r, which='now', secs=None):
    """How the engine is asked for a recorded note: its key, its dynamic, as long as it was held."""
    c = CATALOG[name]; n = len(r['x']) / SR; held = r['off'] if r.get('off') else n + 1
    j = dict(preset=c[which], notes=[[LEAD / SR, r['key'], r['vel'], held]], secs=n + .1)
    if which == 'now' and c.get('op'): j['op'] = dict(c['op'])
    if 'place' in r and c['now'].startswith(('kit:', 'pad:')) and 'ad_' not in c['now'] and name != 'timpani': j['op'] = dict(posY=127 * r['place'], damp=50, snap=0)
    return j


def phrase_job(name, p, which='now', vel=80):
    """A recorded phrase asked of the engine: joined notes overlap by 12 ms on one voice, parted ones are let go where the player did."""
    c = CATALOG[name]; N = p['notes']; notes = []
    for i, (a, k, b, _) in enumerate(N):
        joined = i + 1 < len(N) and N[i + 1][3] and N[i + 1][1] != k
        notes.append([a, k, vel, N[i + 1][0] + .012 if joined else (min(b, N[i + 1][0] - .02) if i + 1 < len(N) else b)])
    j = dict(preset=c[which], op=dict(c.get('op') or {}) if which == 'now' else {}, notes=notes, mono=1, secs=len(p['x']) / SR + .05)
    if p['tech'] == 'swell':
        blown = c['family'] in ('winds', 'brass')   # (blown: the breath is moved. bowed: the level, there being no one lane that is the whole bow)
        j['mods'] = [dict(src=7, dst='TABLE X' if blown else 'OP A LEVEL', amt=-60 if blown else -40)]
        j['cc'] = [[i * .05, 1, float(np.clip(-v / (20 if blown else 24) * 127, 0, 127))] for i, v in enumerate(p['course'])]; j['notes'][0][2] = 100
    return j


def blow(x):
    """Where a struck sound starts: its first millisecond within 30 dB of its loudest in the first .3 s."""
    n = SR // 1000; e = np.convolve(np.asarray(x[:int(.35 * SR)], float) ** 2, np.ones(n) / n)[:len(x)]
    return max(0, int(np.argmax(e > e.max() * 1e-3)) - n // 2)


def settle(x, held=True):
    """A sound's start brought to LEAD, a model's by the same rule as a recording's: it may speak a little late or early."""
    if not np.any(np.abs(x) > 1e-5): return x
    a = start_of(x, True) if held else blow(x); return np.concatenate([np.zeros(max(0, LEAD - a)), x[max(0, a - LEAD):]])


def loudness(x):
    """The loudness of what is heard, near ITU-R BS.1770: weighted for the ear, 0.4 s blocks, quiet ones left out (dB)."""
    x = np.asarray(x, float); X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    w = (f / np.sqrt(f * f + 60 ** 2)) ** 2 * (1 + .58 * f * f / (f * f + 1500 ** 2)); y = np.fft.irfft(X * w, len(x)) ** 2
    k = min(len(y), int(.4 * SR)); c = np.concatenate([[0], np.cumsum(y)]); i = np.arange(0, len(y) - k + 1, max(1, k // 4)); e = (c[i + k] - c[i]) / k
    return float(10 * np.log10(np.mean(e[e >= e.max() * .1]) + 1e-15))
