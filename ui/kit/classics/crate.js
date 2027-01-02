// MILK CRATE's panel (ui/kit/drum-bench.js): gas between crossed wires (ui/kit/display.js, 'plasma'), and under it sixteen large pads in two rows. At the top
// the recording on the pad in hand, from where the pad begins: take hold of its front and it begins later. Under it the crate itself, ten seconds from end
// to end, with every recording as long as it is and what is left dark. Then eight sliders, one over each pad of the row in hand, and the key under a knob
// says which of the four knobs is on them. After the sampling drum machine of 1987 (docs/RACK-MACHINES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const K = () => root.S88Crate, M = () => root.S88, msg = (/** @type {string} */ k, /** @type {any} */ a) => root.S88L10n.t(k, a), name = (/** @type {number} */ k) => (k < 8 ? 'A' : 'B') + (k % 8 + 1);
const ORDER = Array.from({ length: 16 }, (_, k) => k), PITCH = 79.5, EDGE = 13, COLS = 228;
/** @param {DrumBenchContext} c */
const inHand = c => Math.max(0, c.voice);
/** the recording pad K plays @param {any} c @param {number} k */
const on = (c, k) => K().sampleOf(c.kit?.[k]?.ops?.[0], M().samples);
/** how loud a recording is from front to back, in COLS pieces: read once, and until it has come there is a line @type {Map<any, number[] | null>} */
const shapes = new Map();
/** @param {any} s @param {DrumBenchContext} c */
function shape(s, c) {
  if (!shapes.has(s)) {
    shapes.set(s, null);
    Promise.resolve(s.data || M().sampleData(s)).then(d => { if (!d) return; const n = d.length / COLS, l = Array.from({ length: COLS }, (_, i) => { let t = 0; for (let j = Math.floor(i * n); j < (i + 1) * n; ++j) t = Math.max(t, Math.abs(d[j] || 0)); return t; }), top = Math.max(1e-6, ...l); shapes.set(s, l.map(v => v / top)); c.dirty = true; }).catch(() => {});
  }
  return shapes.get(s) || null;
}
/** where things stand on the glass @param {{ w: number, h: number, phone?: boolean }} c */
const lay = c => ({ mid: c.phone ? 38 : 46, tall: c.phone ? 24 : 34, strip: c.phone ? 78 : 94, top: c.phone ? 112 : 128, foot: c.h - (c.phone ? 20 : 22), left: EDGE, wide: c.w - 2 * EDGE, dx: c.phone ? (c.w - 8) / 8 : PITCH, x0: c.phone ? 4 : 0 });
/** @param {DrumBenchContext} c @param {number} i */
const column = (c, i) => lay(c).x0 + (i + .5) * lay(c).dx;
/** @param {DrumBenchContext} c */
const bank = c => (inHand(c) < 8 ? 0 : 8);
/** @param {any} c @returns {string} */
const held = c => c.state.hold || 'LEVEL';
/** @param {DrumBenchContext} c @param {number} v */
const height = (c, v) => { const L = lay(c); return L.foot - v / 10 * (L.foot - L.top); };
/** what TAKE can take: what was just played, a crate at a time, and your own @param {DrumBenchContext} c @returns {any[]} */
function take(c) {
  const pad = inHand(c), now = () => /** @type {any} */ (c).state.slow, put = (/** @type {any} */ a) => () => c.run('crate.take', { pad, ...a, ...(now() ? { slow: true } : {}) }), all = root.S88D.sampleGroups(), here = on(c, pad);
  /** @type {Map<string, any[]>} */ const crates = new Map(); for (const g of all) if (g.cat === 'CRATE') { const [of = '', ...rest] = g.group.split(' '); if (!crates.has(of)) crates.set(of, []); crates.get(of)?.push([rest.join(' '), put({ from: g.group }), here?.name === g.group]); }
  const mine = all.filter((/** @type {any} */ g) => g.user).map((/** @type {any} */ g) => [g.group, put({ from: g.group }), here?.name === g.group]), first = [[msg('crate-last-bar'), put({ bars: 1 })], ...[2, 4].map(n => [msg("crate-last-bars", { n }), put({ bars: n })])];
  /** @type {any[]} */ const top = [...first]; const back = [msg('crate-back'), top]; if (mine.length) top.push([msg('crate-mine'), [back, ...mine]]); for (const [of, l] of crates) top.push([of, [back, ...l], l.some(x => x[2])]); return top;
}
root.S88DrumBench.make('crate', /** @type {any} */ ({ face: 'square', case: '#2c5876', finish: 'satin', ink: '#f2ead6', level: '#e8743b', knob: '#e9e2cf', point: '#22343f', on: '#ff9a5c', keys: '#e9e2cf', colours: ['#e9e2cf', '#c3c8c2', '#e9e2cf', '#c3c8c2'], order: ORDER, model: 'ribs', made: true,
  pads: { above: 112, x: 18 + PITCH / 2, y: -66, w: 73, h: 80, dx: PITCH, dy: 87, per: 8, cap: '#d8d3c6' },
  holds: ['LEVEL', 'TUNE', 'DECAY', 'START'],
  acts: [
    ['take', () => msg('crate-key-take'), () => msg('crate-take-tip'), take],
    ['slow', () => msg('crate-key-45'), () => msg('crate-key-45-tip'), (/** @type {any} */ c) => { c.state.slow = !c.state.slow; }, (/** @type {any} */ c) => c.state.slow],
    ['spread', () => msg('crate-key-spread'), () => msg('crate-spread-tip'), (/** @type {any} */ c) => { c.run('crate.spread', { pad: inHand(c) }); }, null, (/** @type {any} */ c) => !!on(c, inHand(c))],
    ['empty', () => msg('crate-key-empty'), () => msg('crate-empty-tip'), (/** @type {any} */ c) => { c.run('crate.empty', { pad: inHand(c) }); }, null, (/** @type {any} */ c) => !!on(c, inHand(c))]],
  picture: { h: 262, small: 236,
    light: { kind: 'plasma', house: 'window', o: (/** @type {number} */ w) => ({ dot: w < 400 ? 2.4 : 2.65 }),
      put(/** @type {any} */ c, /** @type {any} */ pen) {
        if (!c.kit) return; const L = lay(c), k = inHand(c), s = on(c, k), v = name(k), from = c.knob(v, 'START') / 10, decay = c.knob(v, 'DECAY'), long = K().secs(s), d = pen.dot;
        /** @param {number} x @param {number} y0 @param {number} y1 @param {number} [l] */
        const post = (x, y0, y1, l = 1) => { for (let y = y0; y <= y1; y += d) pen.dot_(x, y, l, d * .42); };
        // the recording: lit from where it begins, a row of dots before it, and the piece that is being heard the brightest
        const age = c.hit(k) / 1000 * 2 ** ((c.knob(v, 'TUNE') - 5) / 5), at = long && !c.still ? from + age / long : 2, l = s ? shape(s, c) : null, fine = Math.floor(L.wide / d), slope = decay >= 9.9 ? 0 : 3 * Math.LN10 / (.03 * 2 ** (decay * .8));
        for (let i = 0; i < fine; ++i) { const u = i / fine, x = L.left + (i + .5) * d, loud = (l ? l[Math.floor(u * COLS)] ?? 0 : 0) * (u < from ? 1 : Math.exp(-slope * (u - from) * long)), h = loud * L.tall; if (u < from) { if (i % 3 === 0) { pen.dot_(x, L.mid - h, 1, d * .42); pen.dot_(x, L.mid + h, 1, d * .42); } } else post(x, L.mid - h, L.mid + h, 1); }
        if (at < 1 && at >= from) post(L.left + at * L.wide, L.mid - L.tall - 5, L.mid + L.tall + 5, 1.4);
        // the crate: ten seconds, every recording as long as it is, and the one in hand filled
        let x = L.left; const per = L.wide / K().HOLDS; for (const [q] of K().held(c.kit, M().samples)) { const w = K().secs(q) * per, a = x + 1.6, b = Math.max(a + d, x + w - 2.6); pen.line([a, L.strip, b, L.strip], 1, { wide: d * .42 }); for (const y of q === s ? [-3, -2, -1, 1, 2, 3] : [-1, 1]) pen.line([a, L.strip + y * d, b, L.strip + y * d], 1, { wide: d * .42 }); x += w; }
        if (x < L.left + L.wide - 6) for (let y = x + 3; y < L.left + L.wide; y += 4 * d) pen.dot_(y, L.strip, 1, d * .42);
        // eight sliders: a track of dots, and lit as far as it is set, TUNE from its middle; wide while its pad is heard
        const p = held(c), mid = p === 'TUNE' ? 5 : 0;
        for (let i = 0; i < 8; ++i) {
          const q = bank(c) + i, cx = column(c, i), y = height(c, c.knob(name(q), p)), zero = height(c, mid), heard = !c.still && c.hit(q) < 140, half = heard ? 5 : q === k ? 3 : 2;
          for (let t = L.top; t <= L.foot; t += 4 * d) pen.dot_(cx, t, 1, d * .42);
          for (let j = -half; j <= half; ++j) post(cx + j * d, Math.min(y, zero), Math.max(y, zero), 1);
          if (mid) pen.line([cx - 7 * d, zero, cx + 7 * d, zero], 1, { wide: d * .42 });
        }
      } },
    print: (/** @type {any} */ P, /** @type {number} */ w, /** @type {number} */ h) => `<g style="--pt-ink:rgba(255,190,140,.9)">${ORDER.slice(0, 8).map(i => P.word(String(i + 1), column(/** @type {any} */ ({ w, h, phone: w < 400 }), i), h - 5, { size: 9.2, track: .1 })).join('')}</g>`,
    hands: (/** @type {any} */ c) => { const L = lay(c), k = inHand(c), p = held(c); return [...(on(c, k) ? [{ id: 'front', x: L.left + Math.min(.985, c.knob(name(k), 'START') / 10 + .012) * L.wide, y: L.mid, way: 'across', held: true }] : []), ...Array.from({ length: 8 }, (_, i) => ({ id: 's' + i, x: column(c, i), y: height(c, c.knob(name(bank(c) + i), p)), way: 'up', held: true }))]; },
    near: (/** @type {any} */ h, /** @type {number} */ x, /** @type {number} */ y) => h.id !== 'front' && Math.abs(x - h.x) < 20 && Math.abs(y - h.y) < 24,
    grab(/** @type {any} */ c, /** @type {any} */ h) {
      const L = lay(c), id = h.id + ' ' + c.grip, k = h.id === 'front' ? inHand(c) : bank(c) + +h.id.slice(1), p = held(c);
      return { move(/** @type {number} */ u, /** @type {number} */ w) { c.set([h.id === 'front' ? [name(k), 'START', ((u - L.left) / L.wide - .012) * 10] : [name(k), p, (L.foot - w) / (L.foot - L.top) * 10]], name(k), id); }, up() { if (!c.playing) c.pick(k); } };
    },
    tap(/** @type {any} */ c, /** @type {number} */ x, /** @type {number} */ y) { c.pick(y < lay(c).strip + 14 ? inHand(c) : bank(c) + Math.max(0, Math.min(7, Math.floor((x - lay(c).x0) / lay(c).dx)))); } } }));
})(typeof window !== 'undefined' ? window : globalThis);
