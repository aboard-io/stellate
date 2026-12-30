"""How much real players differ from stroke to stroke, and how a held note moves: the spreads Touch.h uses (docs/PLAYER.md).
  python3 -I tools/listen/spread.py strokes          one note struck again and again, by family, from the recordings ($STELLATE_REF)
  python3 -I tools/listen/spread.py phrases          the notes of played phrases, each against the line through its neighbours (Philharmonia)
  python3 -I tools/listen/spread.py held             long notes: how level, colour and pitch go, slowly and quickly
  python3 -I tools/listen/spread.py comes            how a note comes on: dB under its loudest, moment by moment, and how far notes differ in it
  python3 -I tools/listen/spread.py partials         long notes: how far each partial goes its own way (a tone stands still when they do not)
                                                     (either: names after it, for those alone)
  python3 -I tools/listen/spread.py slurs [WAV...]   how one note becomes the next under one bow: how long it takes, and how far the tone falls
  python3 -I tools/listen/spread.py starts [DIR...]  how unlike each other the starts of short tongued notes are: how soon they come, how bright, how loud
  python3 -I tools/listen/spread.py ends [DIR...]    where the pitch of a brass note goes as it ends (DIR: rep-NAME-KEY-VEL-*.wav, as for ours)
  python3 -I tools/listen/spread.py tremble [DIR...] a held second by speed (.7-3, 3-8, 8-18 and 18-40 Hz): rms of level, of brightness (dB) and of pitch (cents)
  python3 -I tools/listen/spread.py repeats [DIR...] each note of a run against its neighbours: level, brightness (dB), pitch (cents) (DIR: held-, rep-NAME-KEY-*.wav)
  python3 -I tools/listen/spread.py ours DIR...      comes and partials for our own: held-NAME-KEY-*.wav (3 s), rep-NAME-KEY-*.wav (struck every .6 s from .05, held .3)
  python3 -I tools/listen/spread.py file KEY WAV...  the same for our own sound: a WAV with one note played again and again
Needs numpy and ffmpeg. The recordings are read where they lie and nothing of them is kept."""
import glob, io, os, re, subprocess, sys, tempfile, zipfile
from collections import defaultdict
import numpy as np
SR = 44100
REF = os.environ.get('STELLATE_REF') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../stellate-ref'))
# Set STELLATE_PHIL for the Philharmonia archives.
THIRD = 50 * 2 ** (np.arange(26) / 3)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def load(path):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, '<f4').astype(float)


def thirds(x, n=8192):
    X = np.abs(np.fft.rfft(x * 1.0, max(n, len(x)))) ** 2; f = np.fft.rfftfreq(max(n, len(x)), 1 / SR)
    return np.array([X[(f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))].sum() for c in THIRD]) + 1e-12


def onset(x):
    e = np.convolve(np.abs(x), np.ones(64) / 64, 'same'); return max(0, int(np.argmax(e > .1 * e.max())) - 32)


def stroke(x):
    """level, brightness (octaves), thirds of the first 40 ms and of 40 to 300 ms, the fall over the next half second"""
    a = onset(x); y = np.pad(x[a:a + SR], (0, max(0, SR - len(x) + a))); ms = lambda p, q: y[int(p * SR / 1000):int(q * SR / 1000)]
    front, body = thirds(ms(0, 40)), thirds(ms(40, 300)); all_ = front + body
    r = lambda p, q: 10 * np.log10((ms(p, q) ** 2).mean() + 1e-12)
    return dict(level=10 * np.log10(all_.sum()), bright=float((np.log2(THIRD) * all_).sum() / all_.sum()), front=10 * np.log10(front), body=10 * np.log10(body), fall=r(40, 120) - r(400, 600))


def apart(a, b):
    """dB between two spectra, their levels made one, over the bands within 40 dB of the loudest"""
    use = np.maximum(a, b) > max(a.max(), b.max()) - 40; d = (a - b)[use]; return float(np.sqrt(((d - d.mean()) ** 2).mean()))


def spread(groups):
    """groups: lists of strokes that were meant alike"""
    out = defaultdict(list)
    for g in groups:
        if len(g) < 2: continue
        for i in range(len(g)):
            for j in range(i):
                p, q = g[i], g[j]
                out['level'].append(abs(p['level'] - q['level'])); out['bright'].append(abs(p['bright'] - q['bright'])); out['front'].append(apart(p['front'], q['front']))
                out['body'].append(apart(p['body'], q['body'])); out['fall'].append(abs(p['fall'] - q['fall']))
    return {k: (np.median(v), np.percentile(v, 85)) for k, v in out.items()}, len(out['level'])


def row(name, groups):
    s, n = spread(groups)
    if n: print('%-30s %5d  ' % (name[:30], n) + '  '.join('%s %4.2f/%4.2f' % (k, *s[k]) for k in ('level', 'bright', 'front', 'body', 'fall')), flush=True)


SETS = { # name: (files, what the takes of one note have in common) — confirmed open sources only
    'upright piano': ('keys/upright-vsco2-nr1/*_RR?.wav', r'_RR\d'), 'electric guitar': ('guitars/electric-karoryfer-emily/notes/*.wav', r'_rr\d+'),
    'archtop': ('guitars/archtop-karoryfer-shiny/Samples/acoustic/*_vl*_rr*.wav', r'_rr\d+'), 'plucked bass': ('guitars/upright-dsmolken/pizz/pizz_*.wav', r'(?<=_[mfp])[a-h]\.'),
    'harp': ('guitars/harp-vcsl-folk/*.wav', r'_RR\d'),
    'kalimba': ('drums/vcsl/kalimba-tanzania/*.wav', r'_rr\d'), 'timpani': ('drums/vcsl/timpani-2/**/*.wav', r'_rr\d'), 'conga': ('drums/vcsl/conga/**/*.wav', r'_rr\d'),
    'cowbell': ('drums/vcsl/cowbells/**/*.wav', r'_rr\d'), 'triangle': ('drums/vcsl/triangles/**/*.wav', r'_rr\d'), 'frame drum': ('drums/vcsl/frame-drum/**/*.wav', r'_rr\d'),
    'tubular bells': ('mallets/tubular-bells-1-vcsl/*.wav', r'_rr\d'), 'vibraphone': ('mallets/vibraphone-vcsl/*Mallets/*.wav', r'_rr\d'), 'agogo': ('drums/vcsl/agogo-bells/**/*.wav', r'_rr\d'),
    'woodblock': ('drums/vcsl/woodblock/**/*.wav', r'_rr\d'), 'pizzicato basses': ('strings/doublebass-vsco2/Pizz/*.wav', r'_rr\d'), 'spiccato basses': ('strings/doublebass-vsco2/Spic/*.wav', r'_rr\d'),
    'bowed basses': ('strings/doublebass-vsco2/SusNV/*.wav', r'_rr\d'), 'snare': ('drums/vcsl/snare-drum-modern-1/**/*.wav', r'_rr\d'), 'tenor sax, short': ('flutes-reeds/tenorsax-vcsl/Staccato/*.wav', r'_rr\d') }

# Isolated unconfirmed-license set: jlearman.SteelDrum ("pan") ships a software Unlicense without an explicit audio grant.
# Pass --include-unconfirmed to `strokes` to measure it explicitly.
UNCONFIRMED_LICENSE_SETS = {
    'steel pan': ('drums/steelpan-jlearman/flac/*.flac', r'(-\d)?\.flac'),
}


def strokes(*args):
    include_unconfirmed = '--include-unconfirmed' in args
    selected = {**SETS, **(UNCONFIRMED_LICENSE_SETS if include_unconfirmed else {})}
    print('two strokes meant alike: the median difference / that of the worst seventh. level dB, bright octaves, front and body dB of spectrum, fall dB')
    for name, (files, same) in selected.items():
        g = defaultdict(list)
        for f in sorted(glob.glob(os.path.join(REF, files), recursive=True)): g[re.sub(same, '', f, flags=re.I)].append(f)
        row(name, [[stroke(load(f)) for f in v[:6]] for v in list(g.values())[:60] if len(v) > 1])


def key_of(n):
    m = re.fullmatch(r'([A-G])(s?)(\d)', n); return NAMES[m[1]] + (1 if m[2] else 0) + 12 * (int(m[3]) + 1)


def phil(z, want):
    with zipfile.ZipFile(os.path.join(os.environ['STELLATE_PHIL'], z + '.zip')) as a:
        for n in sorted(a.namelist()):
            if n.endswith('.mp3') and re.search(want, n) and '__MACOSX' not in n:
                with tempfile.NamedTemporaryFile(suffix='.mp3') as t: t.write(a.read(n)); t.flush(); yield os.path.basename(n), load(t.name)


def cut(x, least=.07):
    """the notes of a phrase of parted notes, by their dips: (start, end) samples"""
    h = 441; e = 10 * np.log10(np.convolve(x ** 2, np.ones(2 * h) / (2 * h), 'same')[::h // 2] + 1e-10); dt = h / 2 / SR; top = np.percentile(e, 95); out = []; on = None; peak = -99
    for i, v in enumerate(e):
        if on is None:
            if v > top - 18 and (i == 0 or v > e[max(0, i - 6)] + 3): on = i; peak = v
        else:
            peak = max(peak, v)
            if v < peak - 7: out.append((on, i)) if (i - on) * dt > least else 0; on = None
    return [(int(a * h / 2), int(b * h / 2)) for a, b in out]


def against(v):
    """each value against the line through its two neighbours on each side; and how much one follows the last"""
    v = np.array(v); r = [v[i] - np.polyval(np.polyfit([-2, -1, 1, 2], v[[i - 2, i - 1, i + 1, i + 2]], 1), 0) for i in range(2, len(v) - 2)]
    return np.array(r) * .894 # (that line's own scatter taken off, if each is as free as the rest)


def phrases():
    print('notes of a phrase against their neighbours: standard deviation (robust)   n, level dB, colour dB (over 2 kHz against under), swell ms to the loudest')
    for z, want in (('violin', 'phrase.*(detache|staccato|spiccato|martele)'), ('cello', 'phrase.*(detache|staccato|spiccato)'), ('viola', 'phrase.*(detache|staccato|spiccato)'), ('trumpet', 'phrase.*(tonguing|staccato|nonlegato|tenuto)'), ('french horn', 'phrase.*(nonlegato|staccato|tonguing)'),
                    ('flute', 'phrase.*(tonguing|staccat|nonlegato|tenuto)'), ('oboe', 'phrase.*(staccat|nonlegato|tenuto)'), ('saxophone', 'phrase.*(staccat|nonlegato|tenuto)'), ('trombone', 'phrase.*(staccat|nonlegato|tenuto|tonguing)'), ('guitar', 'phrase'), ('banjo', 'phrase'), ('mandolin', 'phrase')):
        L, C, T, n = [], [], [], 0
        if not os.path.exists(os.path.join(os.environ['STELLATE_PHIL'], z + '.zip')): continue
        for name, x in phil(z, want):
            N = cut(x)
            if len(N) < 6: continue
            lev, col, tim = [], [], []
            for a, b in N:
                y = x[a:b]; t = thirds(y); lev.append(10 * np.log10((y ** 2).mean() + 1e-12)); col.append(10 * np.log10(t[THIRD > 2000].sum() / t[THIRD <= 2000].sum()))
                e = np.convolve(y ** 2, np.ones(441) / 441, 'same'); tim.append(1000 * np.argmax(e > .7 * e.max()) / SR)
            L += list(against(lev)); C += list(against(col)); T += list(against(tim)); n += len(N)
        if len(L) > 8: print('%-14s %4d  ' % (z, n) + '  '.join('%5.2f' % (1.4826 * np.median(np.abs(np.array(v)))) for v in (L, C, T)), flush=True)


def held_one(x, f):
    """level (dB), colour (dB), pitch (cents) every 20 ms over the note, its ends off"""
    hop, N = int(.02 * SR), int(max(.04, 5 / f) * SR); w = np.hanning(N); t = np.arange(N) / SR; k = np.arange(1, min(16, int(SR * .45 / f)) + 1)
    E = np.exp(-2j * np.pi * f * np.outer(k, t)) * w; H = np.stack([E @ x[i:i + N] for i in range(0, len(x) - N, hop)], 1)
    lev = 10 * np.log10((np.abs(H) ** 2).sum(0) + 1e-12); keep = lev > lev.max() - 25; a, b = np.argmax(keep), len(keep) - np.argmax(keep[::-1])
    low, high = (np.abs(H[:3]) ** 2).sum(0), (np.abs(H[3:]) ** 2).sum(0); ph = np.unwrap(np.angle(H[0]))
    return lev[a:b], (10 * np.log10(high / low))[a:b], np.append(np.diff(ph), 0)[a:b] / (2 * np.pi * .02) / f * 1731


def moves(lev, col, cents):
    n = len(lev); m = slice(int(.12 * n) + 8, int(.86 * n)); t = np.arange(n)[m]; T = t - t.mean(); r = {}
    smooth = lambda v, k: np.convolve(np.pad(v, k, 'edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid')
    for name, v in (('level', lev), ('colour', col), ('cents', np.clip(cents - np.median(cents[m]), -120, 120))):
        s = smooth(v, 12); r[name + ' slow'] = float(np.ptp(s[m])); r[name + ' quick'] = float((v - s)[m].std())
    a, b = smooth(lev, 5)[m], smooth(col, 5)[m]; r['together'] = float(np.corrcoef(a, b)[0, 1]); r['lean'] = float(np.polyfit(a - a.mean(), b, 1)[0]); r['peak at'] = float(np.argmax(smooth(lev, 12)) / n)
    return r


def table(name, rows):
    if rows: print('%-26s %3d ' % (name[:26], len(rows)) + ' '.join('%6.2f' % np.median([r[k] for r in rows]) for k in rows[0]), flush=True)


def held():
    print('%-30s' % 'held notes: median of' + ' '.join(k for k in ('level slow/quick', 'colour slow/quick', 'cents slow/quick', 'level with colour', 'colour dB a level dB', 'loudest at')))
    for z, want in (('trumpet', 'long_.*_normal'), ('trombone', 'long_.*_normal'), ('french horn', 'long_.*_normal'), ('tuba', 'long_.*_normal'), ('flute', 'long_.*_normal'), ('oboe', 'long_.*_normal'), ('clarinet', 'long_.*_normal'), ('saxophone', 'long_.*_normal'), ('bassoon', 'long_.*_normal'),
                    ('violin', 'long_.*_arco-normal'), ('cello', 'long_.*_arco-normal'), ('double bass', 'long_.*_arco-normal')):
        rows = []
        for name, x in phil(z, want):
            if 'cresc' in name: continue
            m = re.search(r'_([A-G]s?\d)_', name)
            if not m or len(rows) > 30: continue
            v = held_one(x, 440 * 2 ** ((key_of(m[1]) - 69) / 12))
            if len(v[0]) > 55: rows.append(moves(*v))
        table(z, rows)
    rows = []
    for f in glob.glob(REF + '/organs/accordion-tinysol/Keyboards/Accordion/**/*.wav', recursive=True)[::6]:
        m = re.search(r'-([A-G])(#?)(\d)-', f); v = held_one(load(f), 440 * 2 ** ((NAMES[m[1]] + len(m[2]) + 12 * (int(m[3]) + 1) - 69) / 12))
        if len(v[0]) > 55: rows.append(moves(*v))
    table('accordion', rows)


IOWA = (('flute', 'flutes-reeds/flute-iowa/notes/Flute.vib*'), ('flute, straight', 'flutes-reeds/flute-iowa/notes/Flute.nonvib*'), ('oboe', 'flutes-reeds/oboe-iowa/notes/*'), ('clarinet', 'flutes-reeds/clarinet-bb-iowa/notes/*'), ('bassoon', 'flutes-reeds/bassoon-iowa/notes/*'),
        ('alto sax', 'winds-iowa/notes/AltoSax.Vib*'), ('alto sax, straight', 'winds-iowa/notes/AltoSax.NoVib*'), ('trumpet', 'winds-iowa/notes/Trumpet*'), ('trombone', 'winds-iowa/notes/TenorTrombone*'), ('horn', 'winds-iowa/notes/Horn*'), ('tuba', 'winds-iowa/notes/Tuba*'))
COMES = (.01, .02, .03, .045, .06, .08, .1, .13, .16, .2, .3)
BOWED = (('violin', 'arco-normal'), ('viola', 'arco-normal'), ('cello', 'arco-normal'), ('double bass', 'arco-normal'))
BLOWN = tuple((z, 'normal') for z in ('flute', 'oboe', 'clarinet', 'bassoon', 'saxophone', 'trumpet', 'trombone', 'french horn', 'tuba'))


def coming(x):
    if len(x) < SR // 4: return None
    e = 10 * np.log10(np.convolve(x ** 2, np.ones(int(.008 * SR)) / int(.008 * SR), 'same') + 1e-12); e = e[np.argmax(e > e[:int(.6 * SR)].max() - 24):][:int(.35 * SR)]
    return [e[int(t * SR)] - e.max() for t in COMES] if len(e) >= int(.31 * SR) else None


def own_way(x, f, *, convolve=np.convolve):
    """the note's body alone, on its own pitch: each partial's level, the part that moves within half a second (sd) and the rest (range), dB, low, middle and high partials"""
    if len(x) < SR: return None
    e = convolve(x ** 2, np.ones(int(.1 * SR)) / int(.1 * SR), 'same'); off = np.flatnonzero(e <= e.max() * 10 ** -.9); top = int(np.argmax(e))
    a = max(off[off < top], default=0); b = min(off[off > top], default=len(x)); x = x[a + int(.15 * (b - a)):b - int(.12 * (b - a))]
    if len(x) < SR: return None
    P = np.abs(np.fft.rfft(x * np.hanning(len(x)), 4 * len(x))); at = lambda h: P[min(len(P) - 1, int(round(h * 4 * len(x) / SR)))]
    f *= 2 ** (max(range(-60, 61, 2), key=lambda c: sum(at(k * f * 2 ** (c / 1200)) for k in range(1, 6))) / 1200)
    hop, N = int(.01 * SR), int(max(.05, 6 / f) * SR); k = np.arange(1, min(12, int(SR * .42 / f)) + 1); E = np.exp(-2j * np.pi * f * np.outer(k, np.arange(N) / SR)) * np.hanning(N)
    H = 20 * np.log10(np.abs(np.stack([E @ x[i:i + N] for i in range(0, len(x) - N, hop)], 1)) + 1e-9)
    if H.shape[1] < 70: return None
    slow = np.stack([np.convolve(np.pad(h, 25, 'edge'), np.ones(51) / 51, 'valid') for h in H])[:, 25:-25]; quick = np.clip(H[:, 25:-25] - slow, -12, 12)
    part = lambda v, a, b: float(v[a:b].mean()) if len(v) > a + 1 else np.nan
    return [part(quick.std(1), 0, 3), part(quick.std(1), 3, 7), part(quick.std(1), 7, 12), part(np.ptp(slow, 1), 0, 3), part(np.ptp(slow, 1), 3, 7), part(np.ptp(slow, 1), 7, 12)]


def comes_row(name, rows):
    rows = [r for r in rows if r]
    if rows: a, b, c = np.percentile(np.array(rows), [25, 50, 75], axis=0); print('%-18s %3d ' % (name[:18], len(rows)) + ' '.join('%3.0f[%2.0f]' % v for v in zip(b, c - a)), flush=True)


def partials_row(name, rows):
    rows = [r for r in rows if r]
    if rows: print('%-18s %3d ' % (name[:18], len(rows)) + ' '.join('%5.1f' % v for v in np.nanmedian(np.array(rows), 0)), flush=True)


def head(which): print('%-22s' % '' + (' '.join('%-7d' % (1000 * t) for t in COMES) + '  ms: dB under the loudest [between the quarters]' if which == 'comes' else 'quick, partials 1-3, 4-7, 8-12 | slow, the same'))


def recorded(which, only):
    wanted = lambda name: not only or any(o in name for o in only)
    head(which); short = '_(05|1|15)_' if which == 'comes' else '_(15|long)_'
    for name in ('Violin', 'Viola', 'Violoncello', 'Contrabass'):
        rows = []
        if not wanted('ircam ' + name): continue
        for f in sorted(glob.glob(REF + '/strings/tinysol/Strings/%s/ordinario/*.wav' % name))[::5]:
            m = re.search(r'-([A-G])(#?)(\d)-', f); x = load(f); rows.append(coming(x) if which == 'comes' else own_way(x, 440 * 2 ** ((NAMES[m[1]] + len(m[2]) + 12 * (int(m[3]) + 1) - 69) / 12)))
        (comes_row if which == 'comes' else partials_row)('ircam ' + name, rows)
    for name, where in IOWA:
        rows = []
        if not wanted('iowa ' + name): continue
        for f in sorted(glob.glob(REF + '/' + where))[::2]:
            m = re.search(r'\.([A-G])(b?)(\d)\.', f)
            if m: x = load(f); rows.append(coming(x) if which == 'comes' else own_way(x, 440 * 2 ** ((NAMES[m[1]] - len(m[2]) + 12 * (int(m[3]) + 1) - 69) / 12)))
        (comes_row if which == 'comes' else partials_row)('iowa ' + name, rows)
    for z, how in BOWED + BLOWN:
        rows = []
        if not wanted(z): continue
        for i, (name, x) in enumerate(phil(z, short + '.*' + how)):
            m = re.search(r'_([A-G]s?\d)_', name)
            if i % 3 or not m or 'cresc' in name or len(rows) >= 60: continue
            rows.append(coming(x) if which == 'comes' else own_way(x, 440 * 2 ** ((key_of(m[1]) - 69) / 12)))
        (comes_row if which == 'comes' else partials_row)(z, rows)


def comes(*only): recorded('comes', only)
def partials(*only): recorded('partials', only)


def line(x, lowest, hop=88):
    """pitch (keys) and level (dB) every 2 ms: where a wave a period or so long best meets itself, near a slower answer"""
    n = len(x) // hop - 40; key, level = np.full(n, np.nan), np.full(n, -99.); room = 2048; y = np.r_[np.zeros(room), x, np.zeros(room)]
    def period(at, wide, a, b, nearest):
        s = y[at - wide // 2:at - wide // 2 + wide]; r = []
        for lag in range(a, b):
            t = y[at - wide // 2 + lag:at - wide // 2 + lag + wide]; r.append((s * t).sum() / np.sqrt((s ** 2).sum() * (t ** 2).sum() + 1e-20))
        tops = [i for i in range(1, len(r) - 1) if r[i] >= r[i - 1] and r[i] >= r[i + 1]]
        if not tops: return 0, 0
        best = max(r[i] for i in tops); i = next((i for i in tops if best > 0 and r[i] >= (best if nearest else .93 * best)), tops[0])
        bend = r[i - 1] - 2 * r[i] + r[i + 1]; return a + i + (.5 * (r[i - 1] - r[i + 1]) / bend if bend else 0), r[i]
    for k in range(0, n, 5):
        at = room + (k + 10) * hop
        if (y[at - 600:at + 600] ** 2).mean() < 1e-7: continue
        slow, sure = period(at, 1024, SR // 2600, SR // lowest, False)
        for j in range(k, min(n, k + 5)) if sure > .75 else ():
            at = room + (j + 10) * hop; quick, sure = period(at, max(int(2 * slow), 200), max(8, int(slow * .72)), int(slow * 1.4) + 3, True)
            if sure > .6: key[j] = 69 + 12 * np.log2(SR / quick / 440)
            level[j] = 10 * np.log10((y[at - 200:at + 200] ** 2).mean() + 1e-12)
    return key, level


def changes(key, level):
    """from one settled place to the next: (keys, ms from an eighth of the way to seven eighths, dB the tone falls)"""
    out, i, n = [], 20, len(key); mid = lambda a: np.nanmedian(a) if np.isfinite(a).sum() > .6 * len(a) else np.nan
    while i < n - 60:
        a = mid(key[max(0, i - 40):i])
        if not (abs(key[i] - a) >= .45 and abs(key[i + 2] - a) >= .45): i += 1; continue
        for w in range(i + 4, min(n - 30, i + 80)):
            z = key[w:w + 26]; b = mid(z)
            if abs(b - a) > .7 and np.nanmax(abs(z - b)) < .5: break
        else: i += 10; continue
        part = key[i - 12:w + 6]; way = (part - a) / (b - a)
        first = lambda v: next((k for k in range(len(way)) if np.isfinite(way[k]) and np.all((way[k:k + 3] > v) | ~np.isfinite(way[k:k + 3]))), None)
        on, there = first(.12), first(.88); falls = np.median(level[max(0, i - 60):i - 10]) - level[i - 12:w + 6].min()
        if on is not None and there is not None and there >= on and falls < 9 and np.isfinite(part).mean() > .8: out.append((abs(b - a), 2 * (there - on), falls))
        i = w + 20
    return out


def slurs(*files):
    print('note to note under one bow        n   ms to change, by quarters   at once (under 16 ms)   the tone falls, dB')
    sets = [(os.path.basename(f), [load(f)], 55) for f in files] or [(z, [x for _, x in phil(z, 'phrase_.*_arco-legato')], low) for z, low in (('violin', 190), ('viola', 120), ('cello', 60))]
    for name, takes, low in sets:
        got = [c for x in takes for c in changes(*line(x, low))]
        for what, a, b in (('steps', .7, 2.6), ('leaps, 3 to 10 keys', 2.6, 10.5)): # (nearer an octave it may be this ear that slipped)
            g = np.array([c for c in got if a <= c[0] < b])
            if len(g): print('%-10s %-20s %3d   %3.0f %3.0f %3.0f   %3d   %4.1f' % (name[:10], what, len(g), *np.percentile(g[:, 1], [25, 50, 75]), (g[:, 1] < 16).sum(), np.median(g[:, 2])), flush=True)


def start(x):
    """one short note's start: octaves of ms from 10 to 70 % of its body, and its first 50 ms against the body: top over bottom, and level (dB)"""
    e = np.sqrt(np.convolve(x ** 2, np.ones(int(.008 * SR)) / int(.008 * SR), 'same')); body = np.percentile(e[:SR // 2], 85); on = int(np.argmax(e > .1 * body)); up = max(on + 1, int(np.argmax(e > .7 * body)))
    a, b = x[on:on + int(.05 * SR)], x[on + int(.07 * SR):on + int(.25 * SR)]
    if len(b) < .1 * SR: return None
    def two(y):
        P = np.abs(np.fft.rfft(y * np.hanning(len(y)), 8192)) ** 2; f = np.fft.rfftfreq(8192, 1 / SR)
        return np.array([10 * np.log10(P[f > 2000].sum() / P[(f > 30) & (f <= 2000)].sum() + 1e-9), 10 * np.log10((y ** 2).mean() + 1e-12)])
    return np.r_[np.log2((up - on) / SR * 1000), two(a) - two(b)]


def struck(d):
    """a folder of ours: each name's files, as (key, its strokes)"""
    out = defaultdict(list)
    for f in sorted(glob.glob(d + '/rep-*.wav')):
        m = re.match(r'rep-(.*?)-(\d+)-', os.path.basename(f)); x = load(f)
        out[m[1]].append((int(m[2]), [x[int((.05 + .6 * i) * SR):int((.65 + .6 * i) * SR)] for i in range(1, 10)]))
    return out


START_PHRASES = ('trumpet', 'trombone', 'french horn')


def starts(*folders):
    print('%-22s   n  median ms  apart: octaves, top dB, level dB (sd within one phrase or key)' % '')
    def show(name, groups):
        G = [np.array([v for v in g if v is not None]) for g in groups]; G = [g for g in G if len(g) > 1]
        if not G: return
        d = np.concatenate([(g - g.mean(0)) * np.sqrt(len(g) / (len(g) - 1)) for g in G]); a = np.concatenate(G)
        print('%-22s %3d  %6.0f     %5.2f %5.1f %5.1f' % (name[:22], len(a), 2 ** np.median(a[:, 0]), *d.std(0)), flush=True)
    for z in () if folders else START_PHRASES:
        show(z, [[start(np.append(np.zeros(200), x[a:b])) for a, b in N] for N, x in ((cut(x), x) for _, x in phil(z, 'phrase.*staccat')) if len(N) >= 5])
    for d in folders:
        for n, keys in struck(d).items(): show('ours ' + n, [[start(np.append(np.zeros(200), x)) for x in xs] for _, xs in keys])


ENDS = (-80, -40, 0, 30, 60, 90)
def end(x, key):
    """cents a note has moved since 120 ms before it is 3 dB under its last fifth of a second, at ENDS (ms)"""
    f0 = 440 * 2 ** ((key - 69) / 12); T = SR / f0; e = np.sqrt(np.convolve(x ** 2, np.ones(SR // 50) / (SR // 50), 'same')); loud = np.flatnonzero(e > .3 * np.percentile(e, 90))
    if len(loud) < .15 * SR: return None
    b = loud[-1]; at = np.flatnonzero(e[:b + 1] > .7 * np.median(e[max(0, b - SR // 5):b]))[-1]; n = int(max(2.5 * T, .025 * SR)); lags = np.arange(int(T * .9), int(T * 1.12) + 1)
    def pitch(ms):
        a = at + int(ms * SR / 1000) - n // 2
        if a < 0 or a + n + lags[-1] >= len(x): return np.nan
        y = x[a:a + n]; c = np.array([(y * x[a + l:a + l + n]).sum() / np.sqrt((y * y).sum() * (x[a + l:a + l + n] ** 2).sum() + 1e-20) for l in lags]); k = int(np.argmax(c))
        if c[k] < .6: return np.nan
        d = .5 * (c[k - 1] - c[k + 1]) / (c[k - 1] - 2 * c[k] + c[k + 1]) if 0 < k < len(c) - 1 else 0
        return 1200 * np.log2(SR / (lags[k] + d) / f0)
    return np.array([pitch(ms) for ms in ENDS]) - pitch(-120)


def ending_runs():
    for z in ('Tuba', 'TenorTrombone', 'Horn'):
        for how in ('pp', 'mf', 'ff'):
            yield z, how, 'winds-iowa/dynamics/%s.%s.*.aif*' % (z, how)


def ends(*folders):
    """the recordings: chromatic runs of long notes (Iowa); a file whose notes do not come out one a key is left out"""
    print('%-22s   n ' % '' + ' '.join('%5d' % v for v in ENDS) + '  ms: cents since 120 ms before')
    def show(name, notes):
        v = [n for n in notes if n is not None]
        if v: print('%-22s %3d ' % (name[:22], len(v)) + ' '.join('%5.0f' % c for c in np.nanmedian(np.array(v), 0)), flush=True)
    number = lambda n: {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[n[0]] - ('b' in n) + 12 * (int(n[-1]) + 1)
    for z, how, pattern in () if folders else ending_runs():
        got = []
        for f in sorted(glob.glob(os.path.join(REF, pattern))):
            m = re.search(r'\.([A-G]b?\d)([A-G]b?\d)?\.aif', f); lo = number(m[1]); hi = number(m[2] or m[1]); x = load(f)
            e = np.sqrt(np.convolve(x ** 2, np.ones(SR // 20) / (SR // 20), 'same')); edge = np.flatnonzero(np.diff(np.r_[0, e > .03 * e.max(), 0].astype(int)))
            notes = [(a, b) for a, b in zip(edge[::2], edge[1::2]) if b - a > .4 * SR]
            if len(notes) == hi - lo + 1: got += [end(x[a:b + SR // 5], lo + i) for i, (a, b) in enumerate(notes)]
        show(z + ' ' + how, got)
    for d in folders:
        for n, keys in struck(d).items(): show('ours ' + n, [end(x, k) for k, xs in keys for x in xs])


HORNS = (('trumpet', 1500), ('french horn', 900), ('trombone', 1000), ('tuba', 500), ('flute', 1500), ('oboe', 1500), ('clarinet', 1500), ('bassoon', 1500), ('saxophone', 1500), ('violin', 1500), ('viola', 1500), ('cello', 1000), ('double bass', 500))
OVER = {'trumpet': 1500, 'cornett': 1500, 'horn': 900, 'trombone': 1000, 'tuba': 500} # (brightness: what is over this, Hz, against what is under)
SPEEDS = ((.7, 3), (3, 8), (8, 18), (18, 40))


def trembling(x, f, over):
    if len(x) < 1.4 * SR: return None
    e = 10 * np.log10(np.convolve(x ** 2, np.ones(441) / 441, 'same') + 1e-14); a = int(np.argmax(e > np.percentile(e, 90) - 12)) + int(.3 * SR); x = x[a:a + int(1.05 * SR)]; e = e[a:a + int(1.05 * SR)]
    if len(x) < 1.03 * SR or e.min() < np.median(e) - 7: return None
    size = 1 << 18; X = np.abs(np.fft.rfft(x * np.hanning(len(x)), size)); f *= 2 ** (max(range(-60, 61, 2), key=lambda c: sum(X[int(k * f * 2 ** (c / 1200) * size / SR)] for k in range(1, 7))) / 1200)
    h, N, k = int(.005 * SR), int(max(.02, 3 / f) * SR), np.arange(1, min(30, int(8000 / f)) + 1); w = np.hanning(N); w /= w.sum(); t = np.arange(len(x)) / SR
    H = np.array([[(y[i:i + N] * w).sum() for i in range(0, len(x) - N, h)] for y in (x * np.exp(-2j * np.pi * q * f * t) for q in k)]); P = np.abs(H) ** 2; hi = k * f > over
    db = lambda v: 10 * np.log10(v + 1e-14); top = np.argsort(-P.mean(1))[:5]; W = P[top].mean(1) * (top + 1) ** 2 # (the pitch from the five strongest partials together)
    cents = sum(a * np.gradient(np.unwrap(np.angle(H[q]))) / (q + 1) for a, q in zip(W, top)) / W.sum() / (2 * np.pi * .005) / f * 1731; out = []
    for v in (db(P.sum(0)), db(P[hi].sum(0)) - db(P[~hi].sum(0)), np.clip(cents - np.median(cents), -90, 90)):
        i = np.arange(len(v)); v = v - np.polyval(np.polyfit(i, v, 1), i); Y = np.abs(np.fft.rfft(v * np.hanning(len(v)))) ** 2; q = np.fft.rfftfreq(len(v), .005)
        out += [np.sqrt(2 * Y[(q >= a) & (q < b)].sum() / (.375 * len(v) ** 2)) for a, b in SPEEDS]
    return out


def tremble(*folders):
    print('%-26s' % '' + '%-28s%-28s%s' % ('level, dB', 'brightness, dB', 'pitch, cents') + '  by speed: ' + ', '.join('%g-%g' % v for v in SPEEDS) + ' Hz')
    def show(name, rows):
        rows = [r for r in rows if r]
        if len(rows) > 2: m = np.median(np.array(rows), 0); print('%-22s %3d ' % (name[:22], len(rows)) + '  | '.join(' '.join('%5.2f' % v for v in m[i:i + 4]) for i in (0, 4, 8)), flush=True)
    for z, over in () if folders else HORNS:
        rows = [trembling(x, 440 * 2 ** ((key_of(re.search(r'_([A-G]s?\d)_', n)[1]) - 69) / 12), over) for n, x in phil(z, r'_[A-G]s?\d_(15|long|very-long)_(?!.*cresc).*_(arco-)?normal')]; show(z, rows)
    for d in folders:
        g = defaultdict(list)
        for f in sorted(glob.glob(d + '/held-*.wav')): m = re.match(r'held-(.*?)-(\d+)-', os.path.basename(f)); g[m[1]].append(trembling(load(f), 440 * 2 ** ((int(m[2]) - 69) / 12), OVER.get(m[1].lower(), 1500)))
        for n, rows in g.items(): show('ours ' + n, rows)


def pitch_of(y):
    y = y[len(y) // 5:max(len(y) // 5 + int(.06 * SR), len(y) * 4 // 5)][:SR // 4]; w = np.hanning(len(y)); r = np.fft.irfft(np.abs(np.fft.rfft(y * w, 1 << 17)) ** 2)[:SR // 38 + 2]; q = np.fft.irfft(np.abs(np.fft.rfft(w, 1 << 17)) ** 2)[:len(r)]
    r = r / np.maximum(q, 1e-3 * q[0]); a = SR // 1500; k = a + int(np.argmax(r[a:-2])); k = next((i for i in range(a + 1, k) if r[i] > .93 * r[k] and r[i - 1] <= r[i] >= r[i + 1]), k) # (the shortest period nearly as good)
    return 69 + 12 * np.log2(SR / (k + (r[k - 1] - r[k + 1]) / (2 * (r[k - 1] - 2 * r[k] + r[k + 1]) + 1e-20)) / 440)


def repeats(*folders):
    print('%-26s' % '' + 'level dB  brightness dB  pitch cents')
    def told(x, notes, over):
        out = []
        for a, b in notes: t = thirds(x[a:b]); out.append([10 * np.log10((x[a:b] ** 2).mean() + 1e-12), 10 * np.log10(t[THIRD > over].sum() / t[THIRD <= over].sum()), 100 * pitch_of(x[a:b])])
        return np.array(out)
    def show(name, D):
        if D: v = [np.concatenate(q) for q in zip(*D)]; print('%-20s %4d ' % (name[:20], len(v[0])) + ' '.join('%9.2f' % (1.4826 * np.nanmedian(np.abs(q))) for q in v), flush=True)
    own = lambda G: [against(G[:, i]) for i in range(3)]
    for z, over in () if folders else HORNS:
        one, any_ = [], []
        for name, x in phil(z, 'phrase'):
            N = cut(x)
            if len(N) < 5: continue
            F = told(x, N, over); i = 0
            while i < len(F):
                j = i + 1
                while j < len(F) and abs(F[j, 2] - F[j - 1, 2]) < 60: j += 1
                if j - i >= 5: one.append(own(F[i:j]))
                i = j
            if len(F) > 5 and re.search('nonlegato|staccato|tenuto|tonguing', name): F[:, 2] -= 100 * np.round(F[:, 2] / 100); any_.append(own(F))
        show(z + ', one pitch', one); show(z + ', phrases', any_)
    for d in folders:
        g = defaultdict(list)
        for n, keys in struck(d).items(): g[n] = [own(told(np.concatenate(xs), np.cumsum([0] + [len(x) for x in xs])[:-1, None] + np.array([[0, int(.33 * SR)]]), OVER.get(n.lower(), 1500))) for k, xs in keys if len(xs) > 5]
        for n, D in g.items(): show('ours ' + n, D)


def ours(*folders):
    for d in folders:
        on, own = defaultdict(list), defaultdict(list)
        for f in sorted(glob.glob(d + '/*.wav')):
            m = re.match(r'(held|rep)-(.*?)-(\d+)-', os.path.basename(f)); x = load(f) if m else None
            if m and m[1] == 'rep': on[m[2]] += [coming(x[int((.05 + .6 * i) * SR):int((.65 + .6 * i) * SR)]) for i in range(1, 10)]
            elif m: own[m[2]].append(own_way(x[:3 * SR], 440 * 2 ** ((int(m[3]) - 69) / 12)))
        for which, rows, row_ in (('comes', on, comes_row), ('partials', own, partials_row)):
            if rows: head(which); [row_('ours ' + n, v) for n, v in rows.items()]


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else ''
    if what == 'file':
        f = 440 * 2 ** ((float(sys.argv[2]) - 69) / 12)
        for w in sys.argv[3:]:
            x = load(w); N = cut(x); row(os.path.basename(w), [[stroke(np.append(np.zeros(200), x[a:b])) for a, b in N[1:]]])
            v = held_one(x[N[0][0]:N[0][1]], f) if len(N) == 1 else None
            if v and len(v[0]) > 55: table('  held', [moves(*v)])
    elif what == 'ours': ours(*sys.argv[2:])
    elif what in ('strokes', 'phrases', 'held', 'comes', 'partials', 'slurs', 'starts', 'ends', 'tremble', 'repeats'): globals()[what](*sys.argv[2:])
    else: print(__doc__); sys.exit(1)
