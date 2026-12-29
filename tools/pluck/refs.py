"""PLUCK LAB, the recordings: every open plucked set on disk ($STELLATE_REF, never copied into the repository) as a
list of notes: file, start and end, key, string (when named), dynamic 0..1, take. Mono, 48 kHz, cut at the onset.

Only verified open sources are permitted. Closed or installed sampler libraries are explicitly refused."""
from scipy.signal import butter, sosfilt
import os, re, struct, subprocess, glob, json
import numpy as np

REF = os.environ.get('STELLATE_REF') or None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
CACHE = os.path.join(ROOT, 'build/fit-cache/pluck')  # (temporary decoded cache under untracked build/)
SR = 48000
NAMES = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)

# Approved open-source subdirectories relative to REF (read-only)
OPEN_DIRS = (
    'guitars/classical-iowa',
    'guitars/classical-freepats',
    'guitars/steel-discordgm-martin',
    'guitars/archtop-karoryfer-shiny',
    'guitars/electric-freepats-fsbs-direct',
    'guitars/electric-egfxset-clean',
    'guitars/electric-karoryfer-emily',
    'guitars/bass-karoryfer-darkblack',
    'guitars/bass-freepats-yr-picked',
    'guitars/bass-freepats-yr-finger',
    'guitars/upright-dsmolken',
    'guitars/upright-karoryfer-meatbass',
    'guitars/harp-vcsl-concert',
    'guitars/harp-vcsl-folk',
    'guitars/ukulele-freepats',
    'guitars/ganjo',
    'guitars/sitar-discordgm',
    'guitars/dantranh-vcsl',
    'drums',
    'open-more/guitar-techs',
    'open-more/guitarset',
    'open-more/pipaset',
    'open-more/mandolin-ferrosintesis',
    'open-sfz/sfzinstruments__karoryfer.ergo',
    'open-sfz/sfzinstruments__karoryfer.pastabass',
    'open-sfz/sfzinstruments__karoryfer.growlybass',
    'open-sfz/sfzinstruments__karoryfer.fashionbass',
    'open-sfz/sfzinstruments__karoryfer.black-and-blue-basses',
    'open-sfz/sfzinstruments__karoryfer.swagbass',
    'open-sfz/sfzinstruments__hungarian_zither',
    'open-sfz/sfzinstruments__cithara-barbarica',
)

CLOSED_SETS = frozenset({'sitar2', 'gb', 'logic', 'closed'})


def reference_root():
    # Offline inventory replay supplies ledger-relative names without reading audio.
    if REF is None:
        raise ValueError('Set STELLATE_REF to the reference recording directory')
    return REF


def verify_open_path(path):
    """Refuse any path outside the verified open reference folders."""
    # Check the resolved target before consulting even the decoded cache.
    rel = os.path.relpath(os.path.realpath(path), os.path.realpath(reference_root())).replace('\\', '/')
    if rel.startswith('..') or not any(rel == d or rel.startswith(d + '/') for d in OPEN_DIRS):
        raise ValueError(f'Refused unverified audio source outside OPEN_DIRS: {rel}')
    return path


def key_of(name):
    m = re.match(r'^([a-gA-G])([#b]?)(-?\d)$', name)
    return 12 * (int(m[3]) + 1) + NAMES[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]]


def load(path, max_secs=9.0):
    """a file as mono float32 at 48 kHz (decoded once, kept in build/fit-cache)"""
    verify_open_path(path)
    os.makedirs(CACHE, exist_ok=True)
    tag = '' if max_secs is None else f'_{int(max_secs)}s'
    out = os.path.join(CACHE, re.sub(r'[^A-Za-z0-9]+', '_', os.path.relpath(path, REF)) + tag + '.npy')
    if os.path.exists(out):
        return np.load(out).astype(np.float32)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    if max_secs is not None and '-iowa' not in path:
        x = x[:int(SR * max_secs)]
    np.save(out, x.astype(np.float16))
    return x


def clean(x, key):
    """a room's rumble taken out: a fourth-order high-pass at 28 Hz, lower under a lower note"""
    fc = min(28., .6 * 440 * 2 ** ((key - 69) / 12))
    return sosfilt(butter(4, max(fc, 12.0), 'high', fs=SR, output='sos'), x).astype(np.float32)


def onset(x):
    """the sample where the string is let go: foot of the steep rise bringing the note within 14 dB of its first peak"""
    hop, w = 24, 72
    n = min(len(x), SR * 2) // hop - 4
    if n <= 1:
        return 0
    c = np.concatenate([[0], np.cumsum(x[:min(len(x), SR * 2 + 400)].astype(np.float64) ** 2)])
    i0 = np.arange(n) * hop
    e = 10 * np.log10((c[i0 + w] - c[i0]) / w + 1e-12)
    top = e.max()
    i = int(np.argmax(e > top - 24))
    pk = e[i:i + 160].max()
    j = i + int(np.argmax(e[i:i + 160] > pk - 14))
    while j > 0 and e[j - 1] < e[j] - 0.4 and e[j] > pk - 32:
        j -= 1
    return j * hop + w // 2


def parse_midi_notes(path):
    """Minimal pure-Python SMF parser returning [(onset_s, offset_s, key, vel, chan), ...] sorted by onset."""
    verify_open_path(path)
    data = open(path, 'rb').read()
    assert data[:4] == b'MThd', f'Not a MIDI file: {path}'
    _, _, ntrks, division = struct.unpack('>IHHH', data[4:14])
    pos = 14
    tempos = [(0, 500000)]  # (tick, us_per_quarter)
    raw_notes = []

    def read_vlq(buf, p):
        v = 0
        while True:
            b = buf[p]; p += 1
            v = (v << 7) | (b & 0x7F)
            if not (b & 0x80):
                return v, p

    for _ in range(ntrks):
        assert data[pos:pos + 4] == b'MTrk'
        tlen = struct.unpack('>I', data[pos + 4:pos + 8])[0]
        end = pos + 8 + tlen
        p = pos + 8
        tick = 0
        running = 0
        active = {}
        while p < end:
            dt, p = read_vlq(data, p)
            tick += dt
            b = data[p]
            if b & 0x80:
                status = b; p += 1
                if status < 0xF0:
                    running = status
            else:
                status = running
            if status == 0xFF:
                mtype = data[p]; p += 1
                mlen, p = read_vlq(data, p)
                mdata = data[p:p + mlen]; p += mlen
                if mtype == 0x51 and mlen == 3:
                    us = (mdata[0] << 16) | (mdata[1] << 8) | mdata[2]
                    tempos.append((tick, us))
            elif status in (0xF0, 0xF7):
                slen, p = read_vlq(data, p); p += slen
            else:
                cmd = status & 0xF0; ch = status & 0x0F
                if cmd in (0xC0, 0xD0):
                    p += 1
                else:
                    d1, d2 = data[p], data[p + 1]; p += 2
                    if cmd == 0x90 and d2 > 0:
                        active[(ch, d1)] = (tick, d2)
                    elif cmd == 0x80 or (cmd == 0x90 and d2 == 0):
                        if (ch, d1) in active:
                            t0, vel = active.pop((ch, d1))
                            raw_notes.append((t0, tick, d1, vel, ch))
        for (ch, d1), (t0, vel) in active.items():
            raw_notes.append((t0, tick, d1, vel, ch))
        pos = end

    tempos.sort(key=lambda x: x[0])
    # Deduplicate same-tick tempos
    tmap = []
    for tk, us in tempos:
        if tmap and tmap[-1][0] == tk:
            tmap[-1] = (tk, us)
        else:
            tmap.append((tk, us))

    def tick_to_sec(target):
        sec = 0.0
        for i, (tk, us) in enumerate(tmap):
            nxt = tmap[i + 1][0] if i + 1 < len(tmap) else target
            if target <= tk:
                break
            seg = min(target, nxt) - tk
            sec += seg * (us / 1e6) / division
        return sec

    out = []
    for t0, t1, k, vel, ch in raw_notes:
        s0, s1 = tick_to_sec(t0), tick_to_sec(t1)
        if s1 > s0 + 0.04:
            out.append((s0, s1, k, vel, ch))
    out.sort(key=lambda x: (x[0], x[2]))
    return out


def _files(sub, pat):
    base = verify_open_path(os.path.join(reference_root(), sub))
    return sorted(verify_open_path(f) for f in glob.glob(os.path.join(base, '**', pat), recursive=True))


def _iowa(sub, strings):
    """Iowa's runs: one string, a chromatic run a file; cut at its onsets"""
    out = []
    for f in _files(sub, '*.aif*'):
        m = re.search(r'\.(pp|mf|ff)\.sul(_?[A-Z])\.([A-G]b?\d)([A-G]b?\d)?\.aif', os.path.basename(f))
        if not m or '/notes/' in f:
            continue
        lo = key_of(m[3]); hi = key_of(m[4]) if m[4] else lo
        out.append(dict(file=f, run=(lo, hi), string=strings[m[2]] if m[2] in strings else None, vel=dict(pp=.26, mf=.63, ff=.88)[m[1]]))
    return out


def cut_run(x, lo, hi):
    """a run's onsets: hi - lo + 1 notes, the strongest rises, at least 0.4 s apart"""
    n = hi - lo + 1
    hop = 240
    y = sosfilt(butter(4, 70, 'hp', fs=SR, output='sos'), x)
    e = np.array([np.sqrt(np.mean(y[i:i + 2 * hop] ** 2)) for i in range(0, len(y) - 2 * hop, hop)]) + 1e-7
    d = 20 * np.log10(e)
    r = np.zeros_like(d)
    r[4:] = d[4:] - np.minimum(d[2:-2], d[:-4])
    r *= (d > d.max() - 30)
    picks = []
    order = np.argsort(-(r + 0.3 * (d - d.max())))
    for i in order:
        if r[i] < 6:
            continue
        if all(abs(i - p) * hop > 0.4 * SR for p in picks):
            picks.append(int(i))
        if len(picks) == n:
            break
    picks.sort()
    return [max(0, (p - 6) * hop) for p in picks]


def _guitar_techs(tech, players=('P1', 'P2')):
    """Open Guitar-TECHS (CC BY 4.0) DI tracks segmented via synced MIDI annotations."""
    out = []
    for player in players:
        p = player + '_techniques'
        wav = os.path.join(reference_root(), 'open-more/guitar-techs/files', p, 'audio/directinput', f'directinput_{tech}.wav')
        mid = os.path.join(reference_root(), 'open-more/guitar-techs/files', p, 'midi', f'midi_{tech}.mid')
        if not (os.path.exists(wav) and os.path.exists(mid)):
            continue
        events = parse_midi_notes(mid)
        # Filter overlapping events and very short glitches
        for i, (s0, s1, key, vel, ch) in enumerate(events):
            nxt_s0 = events[i + 1][0] if i + 1 < len(events) else s0 + 4.0
            end_s = min(s1 + 0.35, nxt_s0 - 0.04, s0 + 4.0)
            if end_s - s0 < 0.12:
                continue
            # Fishman Triple Play assigns strings 1..6 to channels 0..5 (high E=0 -> string 5 in low-to-high)
            str_idx = (5 - ch) if 0 <= ch <= 5 else None
            out.append(dict(
                file=wav, seg=(max(0.0, s0 - 0.04), end_s),
                key=key, vel=float(np.clip(vel / 127.0, 0.25, 0.92)),
                string=str_idx, take=p[:2], player=p[:2]
            ))
    return out


def index(name):
    """a set's notes: dicts with file, key, vel (0..1), string or None, take; start and end in samples where cut.
    Explicitly refuses closed/commercial sources."""
    if name in CLOSED_SETS:
        raise ValueError(f'Closed or commercial source refused: {name}')
    N = []
    if name == 'nylon':
        S = dict(E=0, A=1, D=2, G=3, B=4)
        S['_E'] = 5
        return _iowa('guitars/classical-iowa/dynamics', S)
    if name == 'steel':
        for f in _files('guitars/steel-discordgm-martin', '*.wav'):
            m = re.search(r'_(\d{3})__?([A-G][#b]?\d)_', f)
            if m:
                N.append(dict(file=f, key=int(m[1]), vel=.63))
    elif name in ('archtop', 'archtop-pickup'):
        t = '1' if name == 'archtop' else '2'
        for f in _files('guitars/archtop-karoryfer-shiny', f'*_vl?_rr?_{t}.wav'):
            m = re.match(r'([a-g]b?\d)_vl(\d)_rr(\d)', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=[.26, .45, .65, .88][int(m[2]) - 1], take=int(m[3])))
    elif name == 'electric':
        for f in _files('guitars/electric-freepats-fsbs-direct', '*.flac'):
            m = re.search(r'([A-G][#b]?\d)_s(\d)_(\w+)\.flac$', f)
            if m:
                N.append(dict(file=f, key=key_of(m[1]), string=int(m[2]) - 1, vel=.4 if 'soft' in f.lower() else .7, take=m[3]))
    elif name.startswith('strat-'):
        OP = [64, 59, 55, 50, 45, 40]
        pos = dict(bridge='Bridge', middle='Middle', neck='Neck')[name[6:]]
        for f in _files('guitars/electric-egfxset-clean', '*.wav'):
            if os.path.basename(os.path.dirname(f)) != pos:
                continue
            m = re.match(r'(\d)-(\d+)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=OP[int(m[1]) - 1] + int(m[2]), string=6 - int(m[1]), vel=.63))
    elif name == 'emily':
        for f in _files('guitars/electric-karoryfer-emily', '*.wav'):
            m = re.match(r'([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]], take=int(m[3])))
    elif name == 'bass':
        for f in _files('guitars/bass-karoryfer-darkblack', '*.wav'):
            m = re.match(r'darkblack_([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]], take=int(m[3])))
    elif name == 'picked':
        P = dict(E=28, F=29, G=31, A=33, B=35, C=36, D=38)
        for f in _files('guitars/bass-freepats-yr-picked', '*.flac'):
            m = re.search(r'([A-G])(#?)(\d?)\.flac$', f)
            if m:
                k = P[m[1]] + (1 if m[2] else 0) + (12 if m[3] == '2' else 0)
                N.append(dict(file=f, key=k, vel=.7))
    elif name == 'upright':
        for f in _files('guitars/upright-dsmolken', 'pizz_*.wav'):
            m = re.match(r'pizz_([a-g]b?\d)_([pmf])([a-d]?)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, m=.63, f=.88)[m[2]], take=m[3]))
    elif name == 'meatbass':
        for f in _files('guitars/upright-karoryfer-meatbass', '*.wav'):
            m = re.match(r'([a-g]b?\d)_vl(\d)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=[.26, .45, .65, .88][int(m[2]) - 1], take=int(m[3])))
    elif name == 'harp':
        for f in _files('guitars/harp-vcsl-concert', '*.wav'):
            m = re.match(r'KSHarp_([A-G]#?\d)_(p|mp|mf|f)\d', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]]))
    elif name == 'folkharp':
        for f in _files('guitars/harp-vcsl-folk', '*.wav'):
            m = re.search(r'Normal_([A-G]#?\d)_v(\d)', f)
            if m:
                N.append(dict(file=f, key=key_of(m[1]) + 12, vel=[.26, .55, .85][int(m[2]) - 1]))
    elif name == 'ukulele':
        for f in _files('guitars/ukulele-freepats', '*.flac'):
            m = re.match(r'(?:Ukulele )?([A-G]#?\d)\.flac$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=.63))
    elif name == 'banjo':
        for f in _files('guitars/ganjo', '*.wav'):
            m = re.search(r' - ([A-G]#?\d)(?:_(\d))?\.wav$', f)
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=.7, take=m[2] or 1))
    elif name == 'sitar':
        ks = [0, 2, 4, 5, 7, 9, 11]
        for i in range(26):
            f = os.path.join(reference_root(), 'guitars/sitar-discordgm/105-Sitar/Str%02d.flac' % (i + 1))
            N.append(dict(file=f, key=36 + 12 * (i // 7) + ks[i % 7], vel=.63))
    elif name == 'dantranh':
        for f in _files('guitars/dantranh-vcsl', '*.wav'):
            m = re.match(r'([A-G]#?\d)_(mf|f|ff)_(\d)\.wav$', os.path.basename(f)) or re.match(r'([A-G]#?\d)_\w*?_?(mf|f|ff)_(\d)\.wav$', os.path.basename(f))
            if m and '/Vibrato/' not in f and '/Gliss' not in f and '/Trem' not in f:
                N.append(dict(file=f, key=key_of(m[1]) + 12, vel=dict(mf=.5, f=.7, ff=.9)[m[2]], take=int(m[3])))
    elif name == 'muted':
        N = _guitar_techs('PalmMute')
    elif name == 'harmonics':
        N = _guitar_techs('Harmonics')
    elif name == 'pinch_harmonics':
        N = _guitar_techs('PinchHarmonics')
    elif name == 'fretless':
        for f in _files('open-sfz/sfzinstruments__karoryfer.ergo/files/ergo/pizz', '*.wav'):
            m = re.match(r'^([A-Ga-g]b?\d)_(\d)(?:_(p|mf|f))?\.wav$', os.path.basename(f))
            if m:
                k = key_of(m[1])
                if k >= 24:  # C1 and above (skip sub-21 Hz E0)
                    dyn = m[3] or 'mf'
                    N.append(dict(file=f, key=k, vel=dict(p=.31, mf=.63, f=.88)[dyn], take=int(m[2])))
    elif name == 'growlybass':
        for f in _files('open-sfz/sfzinstruments__karoryfer.growlybass/files/sustain', '*.wav'):
            m = re.match(r'^([a-g]b?\d)_(pp|p|f|ff)_rr(\d)\.wav$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=dict(pp=.26, p=.45, f=.72, ff=.90)[m[2]], take=int(m[3])))
    elif name == 'growlybass_stac':
        for f in _files('open-sfz/sfzinstruments__karoryfer.growlybass/files/staccato', '*.wav'):
            m = re.match(r'^([a-g]b?\d)_staccato_rr(\d)\.wav$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=.78, take=int(m[2])))
    elif name == 'pastabass':
        for f in _files('open-sfz/sfzinstruments__karoryfer.pastabass/files/samples/spaghetti', '*.wav'):
            m = re.match(r'^([a-g]b?\d)_vl(\d)_rr(\d)\.wav$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=[.31, .63, .88][int(m[2]) - 1], take=int(m[3])))
    elif name == 'hungarian_zither':
        for f in _files('open-sfz/sfzinstruments__hungarian_zither/files/Samples/mel', '*.flac'):
            m = re.match(r'^prime_zither_([a-g]b?\d)_mel_rr(\d)\.flac$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 24, vel=.63, take=int(m[2])))
    elif name == 'pipaset':
        for f in _files('open-more/pipaset/files/Preview_pipaset_v1/Material', 'mono_str*.wav'):
            m = re.match(r'^mono_str(\d)_([A-G])(\d)(#?)_', os.path.basename(f))
            if m:
                # Str 4=A2(45), 3=D3(50), 2=E3(52), 1=A3(57); filename octave is +2 above sounding
                note_name = f'{m[2]}{m[4]}{int(m[3])}'
                k = key_of(note_name) - 24
                N.append(dict(file=f, key=k, string=4 - int(m[1]), vel=.65))
    elif name == 'dulcimer_fs':
        # Nine verified hammered dulcimer single notes from Freesound pack 19445 (iternetcone, CC BY 4.0)
        # stored under open-more/mandolin-ferrosintesis/files/tools/ferrosintesis-samples/freesound-src/
        for f in _files('open-more/mandolin-ferrosintesis/files/tools/ferrosintesis-samples/freesound-src', 'dulcimer_*.wav'):
            m = re.match(r'^dulcimer_([A-G]#?\d)\.wav$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=.65, take='1', player='iternetcone'))
    else:
        raise ValueError(f'Unknown or disallowed source set: {name}')
    return N


def split_three(N):
    """Strict three-way pitch-disjoint split (fit / choose / test) with +/-1 semitone guard quarantine.
    - Guard semitone: keys within +/-1 semitone of ANY test key are quarantined as 'guard' and excluded from
      BOTH fit and choose (so neither optimization nor model selection ever sees a neighbor of a test key).
    - Player split: where a dataset has 2 distinct players (e.g. Guitar-TECHS P1 and P2), fit and choose use
      ONLY player 1 (P1) and test uses ONLY player 2 (P2) on test_keys (with P1's test_keys and +/-1 neighbors
      quarantined as 'guard', and P2's non-test keys quarantined as 'guard').
    """
    players = sorted({n.get('player') for n in N if n.get('player')})
    two_players = len(players) == 2

    if two_players:
        p_train, p_test = players[0], players[1]
        train_keys_all = sorted({n['key'] for n in N if n.get('player') == p_train})
        test_keys_all = sorted({n['key'] for n in N if n.get('player') == p_test})
        keys = sorted(set(train_keys_all) | set(test_keys_all))
        # Choose well-spaced test keys from p_test (separated by >= 3 semitones)
        n_test = max(5 if len(test_keys_all) >= 12 else 3, min(10, round(len(test_keys_all) * 0.25)))
        cand_idx = np.linspace(1, len(test_keys_all) - 2, n_test).round().astype(int) if len(test_keys_all) > 4 else np.arange(len(test_keys_all))
        test_keys = set()
        for idx in cand_idx:
            k = test_keys_all[int(idx)]
            if all(abs(k - tk) >= 3 for tk in test_keys):
                test_keys.add(k)
        guard_keys = {k for k in keys if k not in test_keys and any(abs(k - tk) == 1 for tk in test_keys)}
        avail_train = [k for k in train_keys_all if k not in test_keys and k not in guard_keys]
        if len(avail_train) < 4 or len(test_keys) < 2:
            for n in N:
                n['split'] = 'fit'; n['held'] = False
            return dict(splittable=False, player_split=False, fit_keys=keys, choose_keys=[], test_keys=[], guard_keys=[])
        n_choose = max(2, round(len(avail_train) * 0.28))
        ch_idx = np.linspace(1, len(avail_train) - 2, n_choose).round().astype(int) if len(avail_train) > n_choose + 1 else [0]
        choose_keys = {avail_train[int(i)] for i in ch_idx}
        fit_keys = {k for k in avail_train if k not in choose_keys}
        for n in N:
            k, pl = n['key'], n.get('player')
            if pl == p_test and k in test_keys:
                n['split'] = 'test'
            elif pl == p_train and k in fit_keys:
                n['split'] = 'fit'
            elif pl == p_train and k in choose_keys:
                n['split'] = 'choose'
            else:
                n['split'] = 'guard'
            n['held'] = (n['split'] != 'fit')
        # Strict assertions
        assert not (fit_keys & choose_keys) and not (fit_keys & test_keys) and not (choose_keys & test_keys)
        for kt in test_keys:
            for kfc in (fit_keys | choose_keys):
                assert abs(kt - kfc) >= 2, f'Guard violation: test {kt} vs fit/choose {kfc}'
        assert {n.get('player') for n in N if n['split'] in ('fit', 'choose')} == {p_train}
        assert {n.get('player') for n in N if n['split'] == 'test'} == {p_test}
        return dict(
            splittable=True, player_split=True, train_player=p_train, test_player=p_test,
            note='With 2 players, fit and choose share P1 (pitch-disjoint) while test is strictly unseen player P2 + pitch-disjoint + +/-1 guard semitone.',
            fit_keys=sorted(fit_keys), choose_keys=sorted(choose_keys),
            test_keys=sorted(test_keys), guard_keys=sorted(guard_keys),
        )

    keys = sorted({n['key'] for n in N})
    if len(keys) < 9:
        for n in N:
            n['split'] = 'fit'
            n['held'] = False
        return dict(splittable=False, player_split=False, fit_keys=keys, choose_keys=[], test_keys=[], guard_keys=[])

    # Choose ~20-25% well-spaced test keys across the compass, separated by >= 3 semitones,
    # preferring keys with fewer +/-1 neighbors when datasets are small (e.g., 9-note dulcimer).
    n_test = max(3, round(len(keys) * 0.22))
    if len(keys) <= 10:
        # Pick 3 spaced keys that leave at least 6 non-guard keys for fit+choose
        key_set = set(keys)
        isolated = [k for k in keys if (k - 1) not in key_set and (k + 1) not in key_set]
        test_keys = set()
        for k in isolated:
            if all(abs(k - tk) >= 3 for tk in test_keys):
                test_keys.add(k)
            if len(test_keys) >= 3:
                break
        if len(test_keys) < 3:
            for idx in np.linspace(0, len(keys) - 1, 3).round().astype(int):
                k = keys[int(idx)]
                if all(abs(k - tk) >= 3 for tk in test_keys):
                    test_keys.add(k)
    else:
        cand_idx = np.linspace(1, len(keys) - 2, n_test).round().astype(int)
        test_keys = set()
        for idx in cand_idx:
            k = keys[int(idx)]
            if all(abs(k - tk) >= 3 for tk in test_keys):
                test_keys.add(k)

    # STRICT GUARD QUARANTINE: any key within +/-1 semitone of ANY test key is quarantined from BOTH fit AND choose
    guard_keys = {k for k in keys if k not in test_keys and any(abs(k - tk) == 1 for tk in test_keys)}
    rem = [k for k in keys if k not in test_keys and k not in guard_keys]

    target_choose = max(2, round(len(rem) * 0.25))
    if len(rem) < target_choose + 3:
        for n in N:
            n['split'] = 'fit'; n['held'] = False
        return dict(splittable=False, player_split=False, fit_keys=keys, choose_keys=[], test_keys=[], guard_keys=[])
    ch_idx = np.linspace(0, len(rem) - 1, target_choose + 2)[1:-1].round().astype(int)
    choose_keys = {rem[int(i)] for i in ch_idx}
    fit_keys = {k for k in rem if k not in choose_keys}

    # Strict leakage assertions: disjoint AND +/-1 guard around test from BOTH fit AND choose
    assert not (fit_keys & choose_keys) and not (fit_keys & test_keys) and not (choose_keys & test_keys)
    for kt in test_keys:
        for kfc in (fit_keys | choose_keys):
            assert abs(kt - kfc) >= 2, f'Guard violation: test key {kt} neighbors fit/choose key {kfc}'

    for n in N:
        k = n['key']
        n['split'] = 'test' if k in test_keys else ('choose' if k in choose_keys else ('fit' if k in fit_keys else 'guard'))
        n['held'] = (n['split'] != 'fit')

    return dict(
        splittable=True,
        player_split=False,
        fit_keys=sorted(fit_keys),
        choose_keys=sorted(choose_keys),
        test_keys=sorted(test_keys),
        guard_keys=sorted(guard_keys),
    )


def notes(name, most=180, secs=5.0, do_split=True):
    """the set's notes cut and loaded: x from the onset (with 10 ms before), key, vel, string, seg_s, split"""
    out = []
    # Cache loaded long segmented files in memory during one call
    long_cache = {}
    for r in index(name):
        if 'seg' in r:
            f = r['file']
            if f not in long_cache:
                long_cache[f] = load(f, max_secs=None)
            full_x = long_cache[f]
            s0, s1 = r['seg']
            a, b = int(s0 * SR), min(len(full_x), int(s1 * SR))
            x = clean(full_x[a:b], r['key'])
            out.append(dict(r, x=x, seg_s=(round(s0, 4), round(s1, 4))))
        else:
            x = clean(load(r['file']), min(r.get('key') or 40, r['run'][0] if 'run' in r else 127))
            if 'run' in r:
                lo, hi = r['run']
                at = cut_run(x, lo, hi)
                if len(at) != hi - lo + 1:
                    continue
                for i, a in enumerate(at):
                    b = at[i + 1] - 480 if i + 1 < len(at) else len(x)
                    out.append(dict(r, key=lo + i, x=x[a:b], seg_s=(round(a / SR, 4), round(b / SR, 4))))
            else:
                out.append(dict(r, x=x, seg_s=(0.0, round(len(x) / SR, 4))))
    out.sort(key=lambda r: (str(r.get('player') or ''), r.get('string') if r.get('string') is not None else -1, round(r['vel'], 2), r['key'], str(r.get('take'))))
    if len(out) > most:
        out = [out[int(i)] for i in np.linspace(0, len(out) - 1, most)]
    for r in out:
        x = r['x']
        o = onset(x)
        a = max(0, o - 480)
        y = np.zeros(int(secs * SR) + 480, np.float32)
        z = x[a:a + len(y)]
        y[480 - (o - a):480 - (o - a) + len(z)][:] = z[:len(y) - (480 - (o - a))]
        r['x'] = y
        r['len'] = min(len(z), len(y)) / SR
    if do_split:
        split_three(out)
    return out


if __name__ == '__main__':
    import sys
    for s in sys.argv[1:]:
        N = notes(s)
        cnt = {sp: sum(1 for n in N if n['split'] == sp) for sp in ('fit', 'choose', 'test')}
        print(s, len(N), 'notes', cnt, 'keys:', sorted({n['key'] for n in N}))
