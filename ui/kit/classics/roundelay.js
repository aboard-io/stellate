// ROUNDELAY's face (ui/kit/classics/pictured.js): a colour tube, and a colour for each voice (ui/kit/display.js, docs/DISPLAYS.md). Three voices stand at the
// corners of a triangle, each drawn as its own wave closed on itself, as large as it is loud and as bright as its gate is open. Along each side run four lines from one voice
// to the next: it is bent, folded, rung and gated by what comes along them. Pull a line and it is slack no more; it trembles as the voice it comes from sounds. In a
// canon the notes are seen going round, and arrive when the next voice sings them.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const { fold, clamp, TAU, define } = root.S88Pictured;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
const HUE = ['#ff7a58', '#f2b53e', '#8fd65f'], INK = [[1, 0.20, 0.09], [1, 0.62, 0.07], [0.30, 1, 0.20]], WHITE = [1, 0.93, 0.86], PALE = '#f3e6ea', HOW = ['mod', 'fold', 'ring', 'gate'], JOIN = ['12', '23', '31'], GLYPH = ['M-7,0C-5,-7 -2,-7 0,0S5,7 7,0', 'M-7,4L-3,-5L0,4L3,-5L7,4', 'M-5,-5L5,5M5,-5L-5,5', 'M-6,5V-5H6V5M-6,0H6'], PLACE = [.2, .4, .6, .8];
/** how far a line can be pulled, how far a handle stands off it, and a voice's size at its loudest @param {{ small: boolean }} s */
const PULL = s => (s.small ? 14 : 62);
/** @param {{ small: boolean }} s */
const OFF = s => (s.small ? 12 : 18);
/** @param {{ small: boolean }} s */
const BIG = s => (s.small ? 33 : 80);
/** @param {{ small: boolean }} s @returns {[[number, number], [number, number], [number, number]]} */
const corners = s => (s.small ? [[173, 41], [302, 219], [44, 219]] : [[320, 104], [546, 474], [94, 474]]);
/** @param {{ small: boolean }} s @returns {[number, number]} */
const middle = s => { const c = corners(s); return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3 + (s.small ? 6 : 8)]; };
const JUST = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 7 / 5, 3 / 2, 8 / 5, 5 / 3, 7 / 4, 15 / 8];
/** @param {PicturedState} s @param {number} i */
const ratio = (s, i) => { if (Math.round(s.v.play ?? 0) === 0) return 1; const st = s.v['step' + (i + 1)] ?? 0; if ((s.v.just ?? 0) < .5) return 2 ** (st / 12); const n = Math.round(st), o = Math.floor(n / 12); return 2 ** o * (JUST[n - 12 * o] ?? 1) * 2 ** ((st - n) / 12); };
/** how strong what goes into voice I is now, as SPIN has it @param {PicturedState} s @param {number} i */
const strength = (s, i) => { const v = s.v, d = v.spin ?? 0, at = s.seen.around == null ? .25 : s.seen.around; return 2 * (v.round ?? 0) * (1 - d + d * (.5 + .5 * Math.sin(TAU * (at - (i + 2) / 3 + .25))) * (1 + .5 * d)); };
/** string K of side E: where it starts, ends, and the point it is pulled to @param {PicturedState} s @param {number} e @param {number} k */
const string = (s, e, k) => {
  const c = corners(s), a = c[e] ?? c[0], b = c[(e + 1) % 3] ?? c[0], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), out = /** @type {[number, number]} */ ([y / l, -x / l]), t = PLACE[k] ?? 0, join = JOIN[e] ?? '';
  /** @param {number} j */
  const at = j => (s.v[(HOW[j] ?? '') + join] ?? 0) * PULL(s);
  const far = at(k), most = Math.max(...PLACE.map((u, j) => at(j) * Math.sin((t < u ? t / u : (1 - t) / (1 - u)) * Math.PI / 2))), p = /** @type {[number, number]} */ ([a[0] + x * t + out[0] * far, a[1] + y * t + out[1] * far]);
  return { a, b, p, out, t, clear: /** @type {[number, number]} */ ([a[0] + x * t + out[0] * (most + OFF(s)), a[1] + y * t + out[1] * (most + OFF(s))]) };
}; // (CLEAR: outside all four, where its handle is)
/** @typedef {{ beads?: Array<{ e: number; u: number }>; was?: number[]; last?: boolean[] }} RoundelayKeep */
/** @param {DisplayPen} pen @param {PicturedState} s */
function draw(pen, s) {
  const v = s.v, c = corners(s), m = middle(s), k0 = /** @type {RoundelayKeep} */ (s.keep), gates = [0, 1, 2].map(i => s.seen['gate' + (i + 1)] ?? null), play = Math.round(v.play ?? 0), big = BIG(s), wide = s.small ? 1 : 1.3;
  // the lines: each trembles as the voice it comes from sounds
  for (let e = 0; e < 3; ++e) { const into = (e + 1) % 3, strong = clamp(strength(s, into)), ge = gates[e], from = ge == null ? 0 : clamp(ge), ce = c[e] ?? c[0], ci = c[into] ?? c[0]; pen.ink = INK[e] ?? WHITE; pen.line([...ce, ...ci], .16, { wide: .8 });
    for (let k = 0; k < 4; ++k) { const q = string(s, e, k), amt = v[(HOW[k] ?? '') + (JOIN[e] ?? '')] ?? 0; if (amt < .005) continue; const N = 30, n = 3 + k * 2, wag = s.still ? 0 : from * strong * amt * (s.small ? 3 : 7), l = [], base = /** @type {[number, number]} */ ([q.a[0] + (q.b[0] - q.a[0]) * q.t, q.a[1] + (q.b[1] - q.a[1]) * q.t]);
      for (let i = 0; i <= N; ++i) { const u = i / N, lift = Math.sin((u < q.t ? u / q.t : (1 - u) / (1 - q.t)) * Math.PI / 2), w = wag * Math.sin(Math.PI * u) * Math.sin(TAU * (n * u / 2 - s.t * (2.4 + k))); l.push(q.a[0] + (q.b[0] - q.a[0]) * u + (q.p[0] - base[0]) * lift + q.out[0] * w, q.a[1] + (q.b[1] - q.a[1]) * u + (q.p[1] - base[1]) * lift + q.out[1] * w); }
      pen.line(l, (.4 + .9 * amt) * (.4 + .6 * strong) * (ge == null ? .75 : .4 + 1.1 * from), { wide: wide * (.8 + .5 * amt) }); } }
  // which way it goes round, and where it has got to
  const R_ = s.small ? 22 : 38, at = s.seen.around == null ? 0 : s.seen.around;
  /** @param {number} from @param {number} to @param {number} r @param {number} n */
  const ring = (from, to, r, n) => { const l = []; for (let i = 0; i <= n; ++i) { const a = from + (to - from) * i / n; l.push(m[0] + r * Math.cos(a), m[1] + r * Math.sin(a)); } return l; };
  pen.ink = WHITE; pen.line(ring(0, TAU, R_, 60), .13, { wide: .8 });
  const roundVal = v.round ?? 0, spinVal = v.spin ?? 0;
  if (roundVal > .01) { const a = TAU * at + Math.PI / 6 + TAU / 12; pen.line(ring(a - .5 - spinVal, a + .5, R_, 24), .35 + .6 * spinVal, { wide: wide * (.7 + 1.4 * roundVal) }); }
  // the notes of a canon on their way
  const beads = k0.beads || (k0.beads = []), was = k0.was || (k0.was = [0, 0, 0]), last = k0.last || (k0.last = []);
  if (s.on) for (let i = 0; i < 2; ++i) { const q = gates[i] || 0, wi = was[i] ?? 0; if (q > wi + .06 && !last[i] && play === 2) beads.push({ e: i, u: 0 }); last[i] = q > wi + .02; was[i] = q; }
  k0.beads = beads.filter(b => (b.u += s.dt * s.bpm / 60 / (v.after ?? 1)) < 1 && s.on).slice(-24); for (const b of k0.beads) { const a = c[b.e] ?? c[0], z = c[(b.e + 1) % 3] ?? c[0]; pen.ink = INK[b.e] ?? WHITE; pen.dot_(a[0] + (z[0] - a[0]) * b.u, a[1] + (z[1] - a[1]) * b.u, 1.6, s.small ? 3.4 : 5); }
  // the voices: the outer line is the wave, and what is inside it, as bright as its gate is open, the same again and again
  for (let i = 0; i < 3; ++i) { const p = (i + 2) % 3, z = strength(s, i), r = ratio(s, p) / ratio(s, i), J = JOIN[p] ?? '', md = 5.5 * (v['mod' + J] ?? 0) ** 2 * z, bd = clamp((v['fold' + J] ?? 0) * z), rg = clamp((v['ring' + J] ?? 0) * z), op = clamp((v['gate' + J] ?? 0) * z), gi = gates[i], light = gi == null ? .45 : clamp(gi), G = .5 * 2 ** (4.2 * (v['fold' + (i + 1)] ?? 0) * (.35 + .65 * light) + .1), off = .55 * (v.symmetry ?? 0) * G, N = s.small ? 110 : 200, y = /** @type {number[]} */ ([]), ci = c[i] ?? c[0]; let top = 1e-6;
    for (let n = 0; n < N; ++n) { const t = n / N, one = (/** @type {number} */ tt) => { const x = Math.sin(TAU * r * tt), sn = Math.sin(TAU * tt + md * x); let w = fold(clamp(G * (1 + bd * (.5 + 1.5 * x)), -12, 12) * sn + off); w *= (1 - rg) + rg * 1.414 * x; const lid = Math.max(0, x); return w * ((1 - op) + op * 1.6 * lid * (2 - lid)); }; let w = one(t); if (t > .88) { const f = (t - .88) / .12; w = w * (1 - f) + one(t - 1) * f; } y.push(w); top = Math.max(top, Math.abs(w)); } // (closed on itself: the end leans over to the beginning)
    const loud = v['level' + (i + 1)] ?? 0, size = big * (.66 + .34 * loud) * (gi == null ? .92 : .8 + .3 * light), spin = s.still ? 0 : s.t * (.35 + .1 * i) * (i === 1 ? -1 : 1), round = (/** @type {number} */ k) => { const l = []; for (let n = 0; n < N; ++n) { const a = TAU * n / N + spin - Math.PI / 2, q = size * (k * .74 + .26 * (.35 + .65 * k) * (y[n] ?? 0) / top); l.push(ci[0] + q * Math.cos(a), ci[1] + q * Math.sin(a)); } return l; };
    pen.ink = INK[i] ?? WHITE; pen.line(round(1), .5 + 1.3 * light * (.3 + .7 * loud), { shut: true, wide }); for (let k = 1; k < (s.small ? 3 : 5); ++k) pen.line(round(1 - k * (s.small ? .16 : .115)), (.08 + 1.1 * light) * (.2 + .8 * loud) * .74 ** k, { shut: true, wide: wide * .8 }); }
}
/** how far each is from the key, by it; and the four lines by name */
const TUBE = { wide: /** @type {[number, number, number, number]} */ ([30, 26, 640, 584]), small: /** @type {[number, number, number, number]} */ ([17, 18, 346, 258]) };
/** @param {PicturedState} s */
const write = s => Object.fromEntries([0, 1, 2].map(i => { const st = s.v['step' + (i + 1)] ?? 0; return ['step' + i, Math.round(s.v.play ?? 0) === 0 ? '' : (st > 0 ? '+' : st < 0 ? '−' : '') + Math.round(Math.abs(st) * 10) / 10]; }));
/** @param {ClassicLayoutG} G */
const words = G => { const s = { small: G.phone }, [x, y] = G.phone ? TUBE.small : TUBE.wide, c = corners(s), by = BIG(s) + (G.phone ? 8 : 14);
  return c.map((q, i) => `<b class="rd-step" data-w="step${i}" style="color:${HUE[i]};left:${x + q[0] + (i ? (i === 1 ? .5 : -.5) * by : by + 12)}px;top:${y + q[1] - (i ? by + (G.phone ? 2 : 6) : 0) - 9}px"></b>`).join('') + `<ul class="rd-ways" style="left:${x + (G.phone ? 14 : 22)}px;top:${y + (G.phone ? 12 : 22)}px">${msg('rack-round-strings').split('|').map((t, i) => `<li><svg viewBox="-9 -9 18 18" aria-hidden="true"><path d="${GLYPH[i]}"/></svg>${root.S88ClassicLay.esc(t)}</li>`).join('')}</ul>`; };
/** @param {PicturedState} s @returns {PicturedGrip[]} */
const grips = s => {
  const v = s.v, c = corners(s), m = middle(s);
  /** @type {PicturedGrip[]} */
  const list = [];
  const thick = Math.round(v.play ?? 0) === 0;
  /** @param {number} i */
  const step = i => (thick ? [] : ['step' + (i + 1)]); // (as one thick voice they have no steps)
  for (let i = 0; i < 3; ++i) { const ci = c[i] ?? c[0]; list.push({ id: 'voice' + i, loose: true, x: ci[0], y: ci[1], keys: [...step(i), 'level' + (i + 1)], glyph: thick ? 'M-7,0H7M-4,-3L-7,0L-4,3M4,-3L7,0L4,3' : 'M-7,0H7M0,-7V7M-5,-2L-7,0L-5,2M5,-2L7,0L5,2M-2,-5L0,-7L2,-5M-2,5L0,7L2,5', drag: (p, from, was) => { const up = from.y - p.y, by = p.x - from.x; return { ...(thick ? {} : { ['step' + (i + 1)]: Math.round((was['step' + (i + 1)] ?? 0) + (Math.abs(up) > 6 ? up / 7 : 0)) }), ['level' + (i + 1)]: (was['level' + (i + 1)] ?? 0) + (Math.abs(by) > 10 ? (by - 10 * Math.sign(by)) / 130 : 0) }; } }); }
  for (let e = 0; e < 3; ++e) for (let k = 0; k < 4; ++k) { const q = string(s, e, k), key = (HOW[k] ?? '') + (JOIN[e] ?? ''); list.push({ id: key, loose: true, x: q.clear[0], y: q.clear[1], keys: [key], glyph: GLYPH[k] ?? '', drag: (p, from, was) => ({ [key]: (was[key] ?? 0) + ((p.x - from.x) * q.out[0] + (p.y - from.y) * q.out[1]) / (s.small ? 44 : 62) }) }); }
  list.push({ id: 'hub', loose: true, x: m[0], y: m[1], keys: ['round', 'spin'], glyph: 'M-5,2A6,6 0 1 1 4,5M4,5L5,1M4,5L0,5', drag: (p, from, was) => ({ round: (was.round ?? 0) + (from.y - p.y) / 110, spin: (was.spin ?? 0) + (p.x - from.x) / 110 }) });
  return list;
};
const [A, B, C] = /** @type {[{ cap: string; point: string }, { cap: string; point: string }, { cap: string; point: string }]} */ (HUE.map(cap => ({ cap, point: '#2a1a2c' })));
define('roundelay', { back: 'none', plate: '#cdbcc9', ink: PALE, word: '#2a1a2c', cap: '#5b3355', point: PALE, tall: 294, glass: { kind: 'mask', house: 'tube', ...TUBE }, words, write,
  eyes: ['gate1', 'gate2', 'gate3', 'around'], live: s => s.seen.gate1 != null, draw, grips,
  groups: { pitch: ['PITCH', [['step1', 'STEP 1', A], ['step2', 'STEP 2', B], ['step3', 'STEP 3', C], ['tune', 'TUNE'], ['spread', 'SPREAD'], ['just', 'JUST', { as: 'key' }]]], fold: ['WAVE', [['fold1', 'FOLD 1', A], ['fold2', 'FOLD 2', B], ['fold3', 'FOLD 3', C], ['symmetry', 'SYMMETRY']]],
    loud: ['LOUDNESS', [['level1', 'LEVEL 1', A], ['level2', 'LEVEL 2', B], ['level3', 'LEVEL 3', C], ['wide', 'WIDE'], ['volume', 'VOLUME']]], round: ['ROUND', [['play', '', { as: 'pick', words: ['THICK', 'CHORD', 'CANON'] }], ['round', 'ROUND'], ['spin', 'SPIN'], ['beats', 'BEATS'], ['after', 'WAIT']]],
    gates: ['GATES', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['touch', 'TOUCH']]] },
  desk: ['pitch', 'fold', 'loud', 'round', 'gates'], order: ['pitch fold loud round gates'] });
})(typeof window !== 'undefined' ? window : globalThis);
