"""Prepares a listening session, and reads one (docs/LISTENING-TESTS.md). Run by tools/listen.mjs.

    listen_session.py prepare DIR [INSTRUMENT ...] [--before 66d87bd0] [--now .] [--most N]
    listen_session.py report DIR ... [--apply]
"""
import argparse, json, math, secrets, sys, time, wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import heard as H, hearing_score as S

SR, LEAD = H.SR, H.LEAD
MARKS = ('attack', 'tone', 'noise', 'join', 'release', 'pitch', 'too even')
STOP = 12                                  # trials in a sitting of about two minutes
SAYS = {'pp': 'soft', 'mf': 'medium', 'ff': 'loud'}
loudword = lambda v: 'soft' if v < 55 else 'medium' if v < 100 else 'loud'


# ---- what is played

def assembled(name, R, rng):
    """A line put together from single recorded notes, each softer than the last: for what is struck or plucked, which no
    archive here plays in phrases. {x, notes [(t, key, vel, off)], rows}; None without notes at three strengths."""
    c = H.CATALOG[name]; vels = sorted({r['vel'] for r in R})
    if len(vels) < 3 and len({r['key'] for r in R}) < 4: return None
    drum = c['refs'][0] == 'drum'; mid = sorted(R, key=lambda r: r['key'])[len(R) // 2]['key']; at = mid if drum else int(np.clip(mid + rng.integers(-5, 6), min(r['key'] for r in R), max(r['key'] for r in R)))
    near = [r for r in R if abs(r['key'] - at) <= 5 and (not drum or r.get('stroke') == mode([q.get('stroke') for q in R]))]; want = np.linspace(max(vels), min(vels), 6); used, L = [], []
    for i, v in enumerate(want):
        k = at + (0 if drum else [0, 2, 0, -2, -3, -5][i]); r = min(near, key=lambda r: (abs(r['vel'] - v) / 12 + abs(r['key'] - k) * .5 + 3 * any(r is u for u in used), r['key'])); used.append(r); q = H.note(name, r, 2.2)
        if q: L.append(q)
    if len(L) < 5: return None
    step = .34 if drum else .42; x = np.zeros(int((step * len(L) + 1.3) * SR)); notes = []
    for i, q in enumerate(L):
        a = int(i * step * SR); y = q['x'][:len(x) - a].copy(); same = [j for j in range(i + 1, len(L)) if L[j]['key'] == q['key']]
        if same: n = int((same[0] - i) * step * SR); f = int(.012 * SR); y = y[:n + f]; y[-f:] *= np.linspace(1, 0, f) if len(y) == n + f else 1   # (struck again: the old one stops)
        x[a:a + len(y)] += y; notes.append((a / SR + LEAD / SR, q['key'], q['vel'], a / SR + (same[0] - i if same else 9) * step))
    return dict(x=x, notes=notes, rows=L)


def mode(v): return max(set(v), key=v.count)


def ready(X, secs=None):
    """The clips of one trial: one length, one loudness, faded ends, no peak over -1 dB."""
    n = min(len(x) for x in X); n = min(n, int(secs * SR)) if secs else n; out = []; X = [np.array(x[:n]) for x in X]; f, g = int(.002 * SR), int(min(.08, n / SR / 6) * SR)
    for x in X: x[:f] *= np.linspace(0, 1, f); x[-g:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, g)); out.append(x * 10 ** ((-20 - H.loudness(x)) / 20))
    top = max(np.abs(x).max() for x in out); return [x * min(1, .89 / top) for x in out]


def write(path, x):
    with wave.open(str(path), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def apart(a, b):
    """Whether two renders differ by anything that could be heard."""
    n = min(len(a), len(b)); a, b = a[:n], b[:n]; g = np.dot(a, b) / (np.dot(b, b) + 1e-20); return np.sum((a - g * b) ** 2) > 1e-4 * np.sum(a ** 2)


def material(a):
    """An instrument's trials, unmixed: what is played, the recording, and each engine's rendering, with their scores."""
    name, engines, seed = a; rng = np.random.default_rng(seed); c = H.CATALOG[name]; R = H.index(name); out = []; now, before = engines
    if not R: return name, [], 'no recordings'
    keys = np.percentile([r['key'] for r in R], (12, 88)); mids = [r for r in R if keys[0] <= r['key'] <= keys[1]] or R; mids = [mids[i] for i in rng.permutation(len(mids))]; mids = sorted(mids, key=lambda r: r['dyn'] == 'pp')
    N = []
    for r in mids:
        q = H.note(name, r, 2.5)
        if q and all((q['key'], q['dyn']) != (p['key'], p['dyn']) for p in N): N.append(q)
        if len(N) == 2: break
    items = [dict(kind='note', rec=q['x'], key=q['key'], held=c['held'], off=q['off'], vel=q['vel'], what=f"One note, {loudword(q['vel'])}", job=lambda w, q=q: H.note_job(name, q, w)) for q in N]
    P = H.phrases(name, 3) if c['phil'] and c['held'] else []; P = [q for q in P if q['tech'] != 'swell'][:1] + [q for q in P if q['tech'] == 'swell'][:1]
    items += [dict(kind='phrase', rec=q['x'], key=q['notes'][0][1], held=True, notes=q['notes'], what='A phrase, ' + q['words'] if q['tech'] != 'swell' else 'A long note, ' + q['words'], job=lambda w, q=q: H.phrase_job(name, q, w)) for q in P]
    p = None if c['held'] or R[0].get('flat') else assembled(name, R, rng)   # (flat: every note was brought to one peak, so no line of them softens)
    if p: items.append(dict(kind='line', rec=p['x'], key=p['notes'][0][1], held=False, what='A line, each stroke softer (put together from single recorded ones)', job=lambda w, p=p: line_job(name, p, w)))
    sides = {}
    for which, eng in (('now', now), ('before', before)):
        if which == 'before' and not c['before']: continue
        _, X = H.render(eng, [i['job'](which) for i in items], 1); sides[which] = [H.settle(x, i['held']) for x, i in zip(X, items)]
    for n, i in enumerate(items):
        t = dict(name=name, kind=i['kind'], what=i['what'], key=int(i['key']), rec=i['rec']); ref = scored(i, i['rec'], None)
        for w in sides:
            if np.abs(sides[w][n]).max() > 1e-5: t[w] = sides[w][n]; t['terms_' + w] = scored(i, sides[w][n], ref)
        if 'now' not in t: continue
        if 'before' in t and not apart(t['now'], t['before']): del t['before']
        out.append(t)
    return name, out, None


def line_job(name, p, which):
    j = H.note_job(name, p['rows'][0], which); j['notes'] = [list(n) for n in p['notes']]; j['secs'] = len(p['x']) / SR + .1; return j


def scored(i, x, ref):
    """The recording made ready to be compared with (ref None), or a render's terms against it."""
    whole = i['kind'] != 'note'; s = S.Sound(x, i['key'], i['held'] and not whole, i.get('off'), True, ref is None); j = S.joins(x, i['notes']) if i.get('notes') and len(i['notes']) > 2 else None
    if ref is None: return s, j
    t = S.terms(ref[0], s)
    if i['held'] and whole: t = {k: v if k in ('tone', 'noise', 'modulation') else math.nan for k, v in t.items()}
    if j is not None: t['joins'] = S.join_steps(ref[1], j)[0]
    return {k: round(float(v), 3) for k, v in t.items() if np.isfinite(v)}


# ---- a session

def order(T):
    """One of each instrument before a second of any, families taking turns, phrases early."""
    seen, groups = {}, {}
    for t in T:
        k = t['name']; r = seen[k] = seen.get(k, -1) + 1; groups.setdefault(r, {}).setdefault(H.CATALOG[k]['family'], []).append(t)
    out = []
    for r in sorted(groups):
        fam = [groups[r][f] for f in groups[r]]; total = {id(f): len(f) for f in fam}
        if r > 1:
            for f in fam: f.sort(key=lambda t: t['kind'] == 'note')   # (what is played in phrases, and what dies away, first)
        while any(fam): f = max((f for f in fam if f), key=lambda f: len(f) / total[id(f)]); out.append(f.pop(0))
    return out


def prepare(a):
    d = Path(a.dir)
    if (d / 'session.json').exists(): sys.exit(f'{d} holds a session already')
    names = a.names or [n for n, c in H.CATALOG.items() if not c.get('second') and (c['before'] != c['now'] or c['refs'][0] in ('wind', 'pluck', 'drum') or c['held'])]
    if (bad := [n for n in names if n not in H.CATALOG]): sys.exit('no such instrument: ' + ', '.join(bad) + '\nthere are: ' + ' '.join(H.CATALOG))
    seed = a.seed if a.seed is not None else secrets.randbits(32); rng = np.random.default_rng(seed); info, none = [], []
    for e in (a.now, a.before): info.append(H.render(e, [], 1)[0])
    if info[0].get('stale'): print('! the engine file is older than the source: this session hears the built one', file=sys.stderr)
    rank = {}
    if (S.OUT / 'rank.json').exists(): rank = {r['name']: S.place(r)['over'] for r in json.loads((S.OUT / 'rank.json').read_text()) if 'error' not in r}
    names = sorted(names, key=lambda n: -rank.get(n, 0)); T = []
    with ProcessPoolExecutor(3) as pool:
        for i, (n, t, why) in enumerate(pool.map(material, [(n, (a.now, a.before), int(rng.integers(1 << 31))) for n in names])):
            print(f'\rpreparing {i + 1} of {len(names)}', end='', file=sys.stderr, flush=True); T.append(t)
            if why or not t: none.append(n)
    print(file=sys.stderr); L = []
    for t in T:
        # each instrument: one trial of before and now with the recording open (a phrase or line if there is one), one of
        # the model and the recording both hidden, then the rest
        P = sorted(t, key=lambda q: q['kind'] == 'note'); first = next((q for q in P if 'before' in q), None); rest = [q for q in P if q is not first]
        if first: L.append(dict(first, test='change'))
        r = (next((q for q in rest if q['kind'] == 'note'), None) if first else None) or (rest[0] if rest else None)
        if r: L.append(dict(r, test='real')); rest = [q for q in rest if q is not r]
        for q in rest: L.append(dict(q, test='change' if 'before' in q else 'real'))
    L = order(L)[:a.most or None]; out = []; (d / 'audio').mkdir(parents=True, exist_ok=True)
    def put(t, test, swap=None, of=None):
        sides = {'change': ('now', 'before'), 'real': ('now', 'rec'), 'same': ('now', 'now')}[test]; X = ready([t['rec']] + [t[s] for s in sides], 6.5); flip = bool(rng.integers(2)) if swap is None else swap; F = []
        for x in X: F.append(secrets.token_hex(8) + '.wav'); write(d / 'audio' / F[-1], x)
        ab = [dict(file=F[1], side='now'), dict(file=F[2], side={'before': 'before', 'rec': 'recording', 'now': 'now'}[sides[1]])]; ab = ab[::-1] if flip else ab
        if test == 'real': (d / 'audio' / F[0]).unlink()
        out.append(dict(id=secrets.token_hex(4), test=test, kind=t['kind'], name=t['name'], label=H.CATALOG[t['name']]['label'], family=H.CATALOG[t['name']]['family'], what=t['what'], key=t['key'], ref=None if test == 'real' else F[0], a=ab[0], b=ab[1], flip=flip, of=of,
                        terms={s: t[f'terms_{s}'] for s in ('now', 'before') if f'terms_{s}' in t}))
        return out[-1]
    back = []
    for i, t in enumerate(L):
        q = put(t, t['test'])
        if i % 11 == 2: back.append((i + 9, t, q))        # (asked again nine or more trials later, the other way round)
        if i % 11 == 7: put(L[max(0, i - 4)], 'same')      # (two of one sound)
        while back and back[0][0] <= i: _, u, p = back.pop(0); put(u, u['test'], not p['flip'], p['id'])
    for _, u, p in back[:1]:
        if len(L) >= 8: put(u, u['test'], not p['flip'], p['id'])
    (d / 'session.json').write_text(json.dumps(dict(v=1, name=d.name, made=time.strftime('%Y-%m-%d %H:%M'), seed=seed, stop=STOP, marks=MARKS, now={k: info[0][k] for k in ('rev', 'sha', 'stale')}, before={k: info[1][k] for k in ('rev', 'sha', 'stale')}, trials=out), indent=1, default=float))
    print(f"{len(out)} trials of {len({t['name'] for t in out})} instruments in {d}" + (f"; none for {', '.join(none)}" if none else ''))


# ---- the report

def answers(d):
    """A session's trials with their last answers."""
    d = Path(d); s = json.loads((d / 'session.json').read_text()); A = {}
    if (d / 'answers.jsonl').exists():
        for l in (d / 'answers.jsonl').read_text().splitlines():
            if l.strip(): q = json.loads(l); A[q['id']] = q
    return s, [dict(t, answer=A[t['id']], session=s['name']) for t in s['trials'] if t['id'] in A]


def chose(t, q):
    """1 when the present engine was chosen, 0 the other side, .5 no telling."""
    v = t['answer'].get(q)
    if v not in ('a', 'b'): return .5
    return float(t[v]['side'] == 'now')


def between(k, n, p=.9):
    """The range a share may lie in, having seen k of n (Jeffreys: a beta distribution's middle nine tenths)."""
    from scipy.stats import beta
    return (0. if k <= 0 else float(beta.ppf((1 - p) / 2, k + .5, n - k + .5))), (1. if k >= n else float(beta.ppf((1 + p) / 2, k + .5, n - k + .5)))


def merged(T):
    """A trial and its repeat counted once, at the middle of the two answers."""
    by = {t['id']: dict(t, near=[chose(t, 'near')], like=[chose(t, 'like')]) for t in T if not t['of'] and t['test'] != 'same'}
    for t in T:
        if t['of'] in by: by[t['of']]['near'].append(chose(t, 'near')); by[t['of']]['like'].append(chose(t, 'like'))
    return [dict(t, near=float(np.mean(t['near'])), like=float(np.mean(t['like']))) for t in by.values()]


def said(v):
    k, n = sum(v), len(v)
    if not n: return '-'.center(24)
    lo, hi = between(k, n); return f"{k:4.1f} of {n:<2d} ({100 * lo:3.0f} to {100 * hi:3.0f} %)"


def verdict(v, yes, no):
    if not v: return ''
    lo, hi = between(sum(v), len(v)); return yes if lo > .5 else no if hi < .5 else 'too few to say'


def agreement(M):
    """For each term, how often the side it calls nearer is the side that was chosen."""
    out = {}
    for n in S.TERMS + ('total',):
        k = m = 0
        for t in M:
            if t['test'] != 'change' or t['near'] == .5: continue
            a, b = t['terms'].get('now', {}), t['terms'].get('before', {}); both = [q for q in S.TERMS if q in a and q in b]
            d = (S.total({q: b[q] for q in both}) - S.total({q: a[q] for q in both})) if n == 'total' else S.soft(b[n]) - S.soft(a[n]) if n in both else 0
            if abs(d) < .1: continue
            m += 1; k += (d > 0) == (t['near'] > .5)
        out[n] = (k, m)
    return out


ENOUGH, GROUPS = 40, 8


def refit(M):
    """Weights nearer to the answers, or the old ones. A choice between two sides is a logistic in the weighed difference of
    their terms; the weights are held to the present ones by a ridge whose strength, and whether to move at all, is
    settled by instruments left out. They move only with ENOUGH answers over GROUPS instruments and when the left-out
    choices are foretold better by more than two standard errors. (dict)"""
    from scipy.optimize import minimize
    w0 = S.weights(); K = [k for k in S.TERMS if w0.get(k)]; p0 = np.array([w0[k] for k in K], float); D, y, g = [], [], []
    for t in M:
        a, b = t['terms'].get('now', {}), t['terms'].get('before', {})
        if t['test'] != 'change' or not a or not b: continue
        D.append([S.soft(b[k]) - S.soft(a[k]) if k in a and k in b else 0. for k in K]); y.append(t['near']); g.append(t['name'])
    D, y, g = np.array(D, float).reshape(-1, len(K)), np.array(y, float), np.array(g); n = int(np.sum(y != .5)); names = sorted(set(g)); res = dict(answers=n, instruments=len(names), moved=False, weights=w0)
    if n < ENOUGH or len(names) < GROUPS: return dict(res, why=f'{n} clear answers over {len(names)} instruments; {ENOUGH} over {GROUPS} are needed before the weights may move')
    loss = lambda th, D, y: np.logaddexp(0, D @ th) - y * (D @ th)
    def slope(D, y): return minimize(lambda b: loss(p0 * b[0], D, y).sum() + .5 * (b[0] - .3) ** 2, [.3], bounds=[(0, 10)]).x[0]     # (the old weights, with only their sureness fitted)
    def fit(D, y, lam):
        b = slope(D, y); c = max(b, .02); f = lambda u: loss(c * u, D, y).sum() + lam * np.sum((u - p0) ** 2)
        return c * minimize(f, p0, bounds=[(0, None)] * len(K)).x, c
    LAM = (100., 30., 10., 3., 1.); fold = {q: i % min(10, len(names)) for i, q in enumerate(np.random.default_rng(0).permutation(names))}; f = np.array([fold[q] for q in g])
    def held_out(D, y, f, lam): return np.concatenate([loss(fit(D[f != i], y[f != i], lam)[0], D[f == i], y[f == i]) for i in np.unique(f)])
    base, new = np.zeros(len(y)), np.zeros(len(y))
    for i in np.unique(f):                 # (the ridge is chosen inside each fold: what is left out has no say in it)
        tr = f != i; lam = min(LAM, key=lambda l: held_out(D[tr], y[tr], f[tr], l).sum()); base[~tr] = loss(p0 * slope(D[tr], y[tr]), D[~tr], y[~tr]); new[~tr] = loss(fit(D[tr], y[tr], lam)[0], D[~tr], y[~tr])
    per = np.array([np.sum((base - new)[g == q]) for q in names]); gain, se = per.sum(), per.std(ddof=1) * np.sqrt(len(per)); lam = min(LAM, key=lambda l: held_out(D, y, f, l).sum()); th, c = fit(D, y, lam); u = th / c; u = u / u.sum() * p0.sum()
    res |= dict(gain=float(gain), se=float(se), ridge=lam, proposed=dict(zip(K, np.round(u, 2).tolist())), right_before=float(np.mean(((D @ p0) > 0)[y != .5] == (y > .5)[y != .5])))
    if gain <= 2 * se: return dict(res, why=f'the new weights foretell left-out instruments no better (gain {gain:.1f} nats, give or take {se:.1f})')
    return dict(res, moved=True, weights=dict(w0) | res['proposed'], why=f'left-out instruments are foretold better (gain {gain:.1f} nats, give or take {se:.1f})')


def report(a):
    T, S_ = [], []
    for d in a.dirs: s, t = answers(d); S_.append(s); T += t
    whole = sum(len(s['trials']) for s in S_)
    print(f"{len(T)} of {whole} trials answered, in {', '.join(s['name'] for s in S_)}. Now: " + ', '.join(sorted({s['now']['rev'] for s in S_})) + '. Before: ' + ', '.join(sorted({s['before']['rev'] for s in S_})) + '.')
    if not T: return print('Nobody has listened yet.')
    same = [t for t in T if t['test'] == 'same']; again = {t['id']: t for t in T}; pairs = [(again[t['of']], t) for t in T if t['of'] in again]
    print('\nThe listener')
    if same: print(f"  two of one sound: no difference heard in {sum(t['answer']['near'] == '?' for t in same)} of {len(same)}")
    if pairs: print(f"  asked again: the same side chosen in {sum(chose(p, 'near') == chose(q, 'near') for p, q in pairs)} of {len(pairs)}")
    sided = [t['answer']['near'] for t in T if t['answer']['near'] in ('a', 'b')]
    if sided: print(f"  the first of the two chosen in {sided.count('a')} of {len(sided)} (half is even-handed)")
    M = merged(T); by = {}
    for t in M: by.setdefault(t['name'], []).append(t)
    head = f"\n{'':28s} {'now nearer than before':24s}  {'now preferred':24s}  {'taken for the recording':24s}  wrong with it"
    ch, re = lambda L, q='near': [t[q] for t in L if t['test'] == 'change'], lambda L: [t['near'] for t in L if t['test'] == 'real']
    def marks(L):
        c = {}
        ids = {t['id'] for t in L}
        for t in T:
            if t['test'] != 'same' and (t['id'] in ids or t['of'] in ids):
                for s in 'ab':
                    if t[s]['side'] == 'now':
                        for m in t['answer'].get('marks', {}).get(s, []): c[m] = c.get(m, 0) + 1
        return ', '.join(f'{m} {n}' for m, n in sorted(c.items(), key=lambda q: -q[1]))
    print(head + '\n' + '\n'.join(f"{L[0]['label'][:28]:28s} {said(ch(L)):24s}  {said(ch(L, 'like')):24s}  {said(re(L)):24s}  {marks(L)}  [{verdict(ch(L), 'better', 'worse') or verdict(re(L), 'passes', 'told apart')}]" for L in sorted(by.values(), key=lambda L: (sum(ch(L)) / len(ch(L)) if ch(L) else 1))))
    print('\nBy family'); fam = {}
    for t in M: fam.setdefault(t['family'], []).append(t)
    for f, L in [*fam.items(), ('all', M)]: print(f"{f:28s} {said(ch(L)):24s}  {said(ch(L, 'like')):24s}  {said(re(L)):24s}  [{verdict(ch(L), 'better', 'worse')}; {verdict(re(L), 'passes', 'told apart')}]")
    print('Ranges hold the true share nine times in ten. "Can\'t tell" counts half; a repeated trial counts once. Taken for the recording: half would mean no telling them apart.')
    print('\nWhich terms agree with the choices (now against before, where the term tells them apart)')
    for n, (k, m) in agreement(M).items():
        if m: lo, hi = between(k, m); print(f'  {n:13s} {k:3d} of {m:<3d} ({100 * lo:3.0f} to {100 * hi:3.0f} %)' + ('' if lo > .5 or hi < .5 else '  no better than chance, so far'))
    r = refit(M); print('\nWeights: ' + ('move: ' if r['moved'] else 'stay as they are: ') + r['why'] + '.')
    if 'proposed' in r: print('  ' + ', '.join(f"{k} {S.weights()[k]:g} -> {v:g}" for k, v in r['proposed'].items()))
    if a.apply and r['moved']:
        S.WEIGHTS.write_text(json.dumps({'from': 'answers in ' + ', '.join(s['name'] for s in S_) + ', ' + time.strftime('%Y-%m-%d'), 'answers': r['answers'], 'weights': r['weights']}, indent=2) + '\n'); print(f'  written to {S.WEIGHTS}')
    elif r['moved']: print('  report --apply writes them')


def main():
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest='what', required=True); p = sub.add_parser('prepare'); p.add_argument('dir'); p.add_argument('names', nargs='*'); p.add_argument('--before', default=H.BEFORE); p.add_argument('--now', default='.'); p.add_argument('--most', type=int, default=0); p.add_argument('--seed', type=int)
    r = sub.add_parser('report'); r.add_argument('dirs', nargs='+'); r.add_argument('--apply', action='store_true'); a = ap.parse_args(); (prepare if a.what == 'prepare' else report)(a)


if __name__ == '__main__': main()
