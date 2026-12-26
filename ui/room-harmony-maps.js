// THE PICTURES OF WHERE TO GO, in the chord editor (ui/room-harmony.js): the circle of fifths, the lattice of thirds and fifths (the
// Tonnetz), and the chords of the key with those of its other mode. The chosen chord is lit in all three, the chords that are offered
// after it are tinted, and a press on any does what the editor is set to do. Defines window.S88HarmonyMaps.
(function (W) {
'use strict';
const msg = W.S88L10n.t, M = W.S88, A = W.S88App, H = W.S88Chords, { h } = W.S88Plain, S = () => M.song, mod = (a, n) => ((a % n) + n) % n;
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v === true ? '' : v); e.append(...kids.flat(2).filter(x => x != null && x !== false)); return e; };
/** the place a kind of chord has in the pictures: a major, a minor or a diminished triad */
const FAMILY = { MIN: 'MIN', M7: 'MIN', M6: 'MIN', MIN9: 'MIN', DIM: 'DIM', M7B5: 'DIM' }, family = q => FAMILY[q] || 'MAJ';
/** a mark that is pressed: by mouse, touch or keyboard */
const pressed = (e, go) => { e.addEventListener('click', go); e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); go(ev); } }); return e; };

W.S88HarmonyMaps = ({ g, name, numeral, take, now, list, i: at }) => {
  const rootOf = ch => H.rootPc(ch, S()), same = (a, b) => !!a && !!b && rootOf(a) === rootOf(b) && family(a.q) === family(b.q), fits = ch => !A.chordFit(S(), ch).outside.length;
  /** a chord on a pitch class, written as a degree of the key, so that it moves with the key; and what its root is called there */
  const on = (pc, q) => W.S88ChordWhy.chord(S(), pc - (S().key || 0), q), called = pc => name(on(pc, 'MAJ'));
  const state = (ch, next) => (same(ch, now()) ? ' on' : '') + (fits(ch) ? ' in' : '') + (next.some(q => same(q, ch)) ? ' next' : '');
  const mark = (ch, shape, k, next) => pressed(s('g', { class: 'h-mark' + state(ch, next), role: 'button', tabindex: same(ch, now()) ? 0 : -1, 'data-k': k, 'aria-label': fits(ch) ? msg('harmony-in-the-key', { chord: name(ch) }) : name(ch), 'aria-pressed': String(same(ch, now())) }, shape), () => take(ch));
  /** the arrows go from mark to mark of a picture, to the nearest that way */
  const roam = e => {
    e.addEventListener('keydown', ev => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], a = document.activeElement;
      if (!d || !a.closest('.h-mark')) return;
      ev.preventDefault(); ev.stopPropagation();
      const mid = x => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(a);
      let best = null, far = 1e9;
      for (const m of e.querySelectorAll('.h-mark')) {
        if (m === a) continue;
        const [u, v] = mid(m), al = (u - x) * d[0] + (v - y) * d[1], off = Math.abs((u - x) * d[1]) + Math.abs((v - y) * d[0]);
        if (al > 2 && al + off * 2 < far) { far = al + off * 2; best = m; }
      }
      if (best) { a.tabIndex = -1; best.tabIndex = 0; best.focus(); }
    });
    if (!e.querySelector('.h-mark[tabindex="0"]')) { const f = e.querySelector('.h-mark'); if (f) f.tabIndex = 0; }
    return e;
  };
  /** the progression as a path over a picture: from the chosen chord to the next one strong, the rest faint */
  const way = seen => {
    const L = list(), out = [];
    L.forEach((c, i) => {
      const n = L[(i + 1) % L.length], a = seen.get(family(c.q) + rootOf(c)), b = seen.get(family(n.q) + rootOf(n)); if (!a || !b || a === b) return;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (l < 28) return;
      const x0 = a[0] + u[0] * 13, y0 = a[1] + u[1] * 13, x1 = b[0] - u[0] * 13, y1 = b[1] - u[1] * 13;
      out.push(s('path', { class: 'h-way' + (i === at() ? ' on' : ''), d: `M${x0} ${y0}L${x1} ${y1}M${x1 - u[0] * 8 - u[1] * 5} ${y1 - u[1] * 8 + u[0] * 5}L${x1} ${y1}L${x1 - u[0] * 8 + u[1] * 5} ${y1 - u[1] * 8 - u[0] * 5}` }));
    });
    return s('g', { 'aria-hidden': 'true' }, out);
  };
  const RINGS = [['MAJ', 104, 146, 17], ['MIN', 68, 102, 14], ['DIM', 38, 66, 11]];
  /** the circle of fifths, the key at the top: major outside, its relative minor inside, then the diminished chord of the same notes */
  const circle = next => {
    const pairs = H.fifths(S()).pairs, C = 150, to = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)], F = q => q.map(n => n.toFixed(1)).join(' ');
    const seen = new Map(), e = s('svg', { viewBox: '0 0 300 300', preserveAspectRatio: 'xMidYMin', role: 'group', 'aria-label': msg('harmony-circle-of-fifths') });
    pairs.forEach((q, i) => RINGS.forEach(([kind, r0, r1, px]) => {
      const pc = kind === 'MAJ' ? q.pc : kind === 'MIN' ? q.pc + 9 : q.pc + 11, ch = on(pc, kind), a = (i / 12 - 0.25) * 2 * Math.PI, w = Math.PI / 12 - 0.6 / r1, i0 = Math.PI / 12 - 0.6 / r0, [tx, ty] = to((r0 + r1) / 2, a);
      seen.set(kind + mod(pc, 12), [tx, ty]);
      e.append(mark(ch, [s('path', { d: `M${F(to(r1, a - w))}A${r1} ${r1} 0 0 1 ${F(to(r1, a + w))}L${F(to(r0, a + i0))}A${r0} ${r0} 0 0 0 ${F(to(r0, a - i0))}Z` }), s('text', { x: tx, y: ty, 'font-size': px }, name(on(pc, kind)).replace('dim', '\u00b0'))], 'c' + kind + i, next));
    }));
    e.append(way(seen)); return roam(e);
  };
  /** the lattice: a fifth to the right, a major third up to the right. A triangle that points up is a major chord, down a minor one, and two that touch share two notes. The key's own chords are in the middle */
  const lattice = next => {
    const key = S().key || 0, mid = [...Array(12).keys()].map(i => mod(key + i, 12)).find(c => [c, c + 7, c + 5].every(x => fits(on(x, 'MAJ')))) ?? key, X = (i, j) => 30 + (i + j / 2) * 72, Y = j => 274 - j * 62, inside = (x, y) => x > 14 && x < 406 && y > 14 && y < 292;
    const e = s('svg', { viewBox: '16 14 388 284', preserveAspectRatio: 'xMidYMin', role: 'group', 'aria-label': msg('harmony-lattice-of-fifths-and-thirds') }), seen = new Map(), tones = new Set(now() ? (M.chordKeys(now(), S()) || []).map(t => t.pc) : []), tri = s('g', {}), dots = s('g', { 'aria-hidden': 'true' });
    for (let j = 0; j <= 4; ++j) for (let i = -3; i <= 6; ++i) {
      const pc = mod(mid + (i - 1) * 7 + (j - 2) * 4, 12), pts = [[X(i, j), Y(j)], [X(i + 1, j), Y(j)]];
      for (const [kind, third] of [['MAJ', [X(i, j + 1), Y(j + 1)]], ['MIN', [X(i + 1, j - 1), Y(j - 1)]]]) {
        const q = pts.concat([third]); if (!q.every(([x, y]) => inside(x, y))) continue;
        const cx = (q[0][0] + q[1][0] + q[2][0]) / 3, cy = (q[0][1] + q[1][1] + q[2][1]) / 3, id = kind + pc, far = Math.hypot(cx - 210, cy - 150);
        if (!seen.has(id) || far < seen.get(id)[2]) seen.set(id, [cx, cy, far]);
        tri.append(mark(on(pc, kind), [s('path', { d: 'M' + q.map(z => z.join(' ')).join('L') + 'Z' }), s('text', { x: cx, y: cy + (kind === 'MAJ' ? 3 : -3), 'font-size': 12.5 }, name(on(pc, kind)))], 'l' + kind + i + '.' + j, next));
      }
      if (inside(...pts[0])) dots.append(s('circle', { cx: pts[0][0], cy: pts[0][1], r: 12.5, class: 'h-dot' + (tones.has(pc) ? ' on' : '') }), s('text', { x: pts[0][0], y: pts[0][1], 'font-size': 12, class: 'h-dt' + (tones.has(pc) ? ' on' : '') }, called(pc)));
    }
    e.append(tri, dots, way(seen)); return roam(e);
  };
  const but = (ch, k) => h('button', { type: 'button', class: 'pl-b h-fit' + (same(ch, now()) ? ' on' : ''), 'data-k': k, 'aria-pressed': String(same(ch, now())), title: A.chordFit(S(), ch).notes, onclick: () => take(ch) }, h('b', null, name(ch)), h('small', null, numeral(ch)));
  /** the key's own chords, and those of the key's other mode */
  const fitting = () => {
    const key = S(), toDeg = l => l.map(q => on(H.rootPc(q, key), q.q)), home = toDeg(H.scaleTriads(key)), other = H.frameMove(key, 'PARALLEL'), lent = toDeg(H.scaleTriads(other).map(q => ({ ...q, root: H.rootNames(key)[H.rootPc(q, key)] }))).filter(q => !home.some(x => same(x, q)));
    const group = (t, l, k) => l.length > 0 && h('div', null, h('h4', null, t), h('div', { class: 'h-fits' }, l.slice(0, 12).map((q, i) => but(q, k + i))));
    return h('div', { class: 'h-list' }, group(msg('harmony-in', { value: M.NOTE_NAMES[key.key || 0], name: g.nice(key.scale).toLowerCase() }), home, 'k'), group(msg('harmony-borrowed-from', { name: g.nice(other.scale).toLowerCase() }), lent, 'b'));
  };
  /** what the colours say: the chord in hand, those that are offered after it, and the key's own */
  const colours = () => h('p', { class: 'h-key' }, [['on', msg('harmony-this-chord')], ['next', msg('harmony-offered')], ['in', msg('harmony-of-the-key')]].map(([c, t]) => h('span', { class: c }, t)));
  const view = (t, body, cls, key) => h('section', { class: 'rcard h-view ' + cls, 'aria-label': t }, h('div', { class: 'h-top' }, h('h3', null, t), key), body);
  return {
    views: next => h('div', { class: 'h-views' }, view(msg('harmony-circle-of-fifths'), circle(next), 'h-circle', colours()), view(msg('harmony-lattice'), lattice(next), 'h-net', colours())),
    fitting: () => view(msg('harmony-chords-that-fit'), fitting(), 'h-fitting')
  };
};
})(/** @type {any} */ (window));
