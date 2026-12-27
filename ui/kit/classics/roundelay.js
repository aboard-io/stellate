// ROUNDELAY's face (ui/kit/classics/pictured.js): three voices at the corners of a triangle, each drawn as its own wave closed on
// itself, as large as it is loud and as bright as its gate is open. Along each side run four strings from one voice to the next: it
// is bent, folded, rung and gated by what comes along them. Pull a string and it is slack no more. In a canon the notes are seen
// going round, and arrive when the next voice sings them.
(function (root) {
'use strict';
const { fold, clamp, TAU, define } = root.S88Pictured, msg = (id, o) => root.S88L10n.t(id, o);
const HUE = ['#ff8f6b', '#f2c14e', '#9fd06a'], PALE = '#f7ecf2', HOW = ['mod', 'fold', 'ring', 'gate'], JOIN = ['12', '23', '31'], GLYPH = ['M-7,0C-5,-7 -2,-7 0,0S5,7 7,0', 'M-7,4L-3,-5L0,4L3,-5L7,4', 'M-5,-5L5,5M5,-5L-5,5', 'M-6,5V-5H6V5M-6,0H6'], PLACE = [.23, .41, .59, .77];
const corners = s => (s.small ? [[190, 72], [334, 386], [46, 386]] : [[350, 104], [606, 462], [94, 462]]), middle = s => { const c = corners(s); return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3 + (s.small ? -6 : 0)]; };
const JUST = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 7 / 5, 3 / 2, 8 / 5, 5 / 3, 7 / 4, 15 / 8], ratio = (s, i) => { if (Math.round(s.v.play) === 0) return 1; const st = s.v['step' + (i + 1)]; if (s.v.just < .5) return 2 ** (st / 12); const n = Math.round(st), o = Math.floor(n / 12); return 2 ** o * JUST[n - 12 * o] * 2 ** ((st - n) / 12); };
/** how strong what goes into voice I is now, as SPIN has it */
const strength = (s, i) => { const v = s.v, d = v.spin, at = s.seen.around == null ? .25 : s.seen.around; return 2 * v.round * (1 - d + d * (.5 + .5 * Math.sin(TAU * (at - (i + 2) / 3 + .25))) * (1 + .5 * d)); };
/** string K of side E: where it starts, ends, and the point it is pulled to */
const string = (s, e, k) => { const c = corners(s), a = c[e], b = c[(e + 1) % 3], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), out = [y / l, -x / l], t = PLACE[k], far = s.v[HOW[k] + JOIN[e]] * (s.small ? 40 : 66), p = [a[0] + x * t + out[0] * far, a[1] + y * t + out[1] * far]; return { a, b, p, out, t }; };
function draw(g, s) {
  const v = s.v, c = corners(s), m = middle(s), k0 = s.keep, gates = [0, 1, 2].map(i => s.seen['gate' + (i + 1)]), play = Math.round(v.play), big = s.small ? 44 : 74;
  const back = g.createRadialGradient(m[0], m[1], 10, m[0], m[1], s.w * .75); back.addColorStop(0, '#4c2a48'); back.addColorStop(1, '#1f1222'); g.fillStyle = back; g.fillRect(0, 0, s.w, s.h); g.lineCap = 'round';
  // the strings: each trembles as the voice it comes from sings
  for (let e = 0; e < 3; ++e) { const into = (e + 1) % 3, strong = clamp(strength(s, into)), from = gates[e] == null ? 0 : clamp(gates[e]);
    for (let k = 0; k < 4; ++k) { const q = string(s, e, k), amt = v[HOW[k] + JOIN[e]], N = 36, n = 3 + k * 2, wag = s.still ? 0 : from * strong * amt * (s.small ? 5 : 8); g.beginPath();
      for (let i = 0; i <= N; ++i) { const u = i / N, belly = u < q.t ? u / q.t : (1 - u) / (1 - q.t), lift = Math.sin(belly * Math.PI / 2), base = [q.a[0] + (q.b[0] - q.a[0]) * u, q.a[1] + (q.b[1] - q.a[1]) * u], mid = [q.a[0] + (q.b[0] - q.a[0]) * q.t, q.a[1] + (q.b[1] - q.a[1]) * q.t], w = wag * Math.sin(Math.PI * u) * Math.sin(TAU * (n * u / 2 - s.t * (2.4 + k))), x = base[0] + (q.p[0] - mid[0]) * lift + q.out[0] * w, y = base[1] + (q.p[1] - mid[1]) * lift + q.out[1] * w; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.strokeStyle = amt > .005 ? HUE[e] : 'rgba(247,236,242,.2)'; g.globalAlpha = amt > .005 ? .3 + .7 * strong * (gates[e] == null ? .7 : .3 + .7 * from) : 1; g.lineWidth = amt > .005 ? 1.2 + 3.2 * amt : 1; g.stroke(); g.globalAlpha = 1; } }
  // which way it goes round, and where it has got to
  const R = s.small ? 26 : 38, at = s.seen.around == null ? 0 : s.seen.around; g.beginPath(); g.arc(m[0], m[1], R, 0, TAU); g.strokeStyle = 'rgba(247,236,242,.25)'; g.lineWidth = 2; g.stroke(); if (v.round > .01) { g.beginPath(); const a = TAU * at + Math.PI / 6 + TAU / 12; g.arc(m[0], m[1], R, a - .5 - v.spin, a + .5); g.strokeStyle = PALE; g.lineWidth = 2 + 6 * v.round; g.globalAlpha = .35 + .65 * v.spin; g.stroke(); g.globalAlpha = 1; }
  // the notes of a canon on their way
  k0.beads = k0.beads || []; k0.was = k0.was || [0, 0, 0]; if (s.on) for (let i = 0; i < 2; ++i) { const q = gates[i] || 0; if (q > k0.was[i] + .06 && !(k0.last || [])[i] && play === 2) { k0.beads.push({ e: i, u: 0, hue: HUE[i] }); } (k0.last = k0.last || [])[i] = q > k0.was[i] + .02; k0.was[i] = q; }
  k0.beads = k0.beads.filter(b => (b.u += s.dt * s.bpm / 60 / v.after) < 1 && s.on).slice(-24); for (const b of k0.beads) { const a = c[b.e], z = c[(b.e + 1) % 3]; g.beginPath(); g.arc(a[0] + (z[0] - a[0]) * b.u, a[1] + (z[1] - a[1]) * b.u, s.small ? 6 : 8, 0, TAU); g.fillStyle = b.hue; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
  // the voices
  for (let i = 0; i < 3; ++i) { const p = (i + 2) % 3, z = strength(s, i), r = ratio(s, p) / ratio(s, i), J = JOIN[p], md = 5.5 * v['mod' + J] ** 2 * z, bd = clamp(v['fold' + J] * z), rg = clamp(v['ring' + J] * z), op = clamp(v['gate' + J] * z), light = gates[i] == null ? .55 : clamp(gates[i]), G = .5 * 2 ** (4.2 * v['fold' + (i + 1)] * (.35 + .65 * light) + .1), off = .55 * v.symmetry * G, N = 220, y = []; let top = 1e-6;
    for (let n = 0; n < N; ++n) { const t = n / N, one = tt => { const x = Math.sin(TAU * r * tt), sn = Math.sin(TAU * tt + md * x); let w = fold(clamp(G * (1 + bd * (.5 + 1.5 * x)), -12, 12) * sn + off); w *= (1 - rg) + rg * 1.414 * x; const lid = Math.max(0, x); return w * ((1 - op) + op * 1.6 * lid * (2 - lid)); }; let w = one(t); if (t > .88) { const f = (t - .88) / .12; w = w * (1 - f) + one(t - 1) * f; } y.push(w); top = Math.max(top, Math.abs(w)); } // (closed on itself: the end leans over to the beginning)
    const size = big * (.5 + .5 * v['level' + (i + 1)]) * (gates[i] == null ? .92 : .62 + .5 * light), spin = s.still ? 0 : s.t * (.35 + .1 * i) * (i === 1 ? -1 : 1), path = k => { g.beginPath(); for (let n = 0; n <= N; ++n) { const a = TAU * n / N + spin - Math.PI / 2, q = size * k * (.7 + .3 * y[n % N] / top); if (n) g.lineTo(c[i][0] + q * Math.cos(a), c[i][1] + q * Math.sin(a)); else g.moveTo(c[i][0] + q * Math.cos(a), c[i][1] + q * Math.sin(a)); } g.closePath(); };
    path(1); g.fillStyle = HUE[i]; g.globalAlpha = (.14 + .5 * (gates[i] == null ? .25 : light)) * (.25 + .75 * v['level' + (i + 1)]); g.fill(); g.globalAlpha = 1; g.lineWidth = 2.5; g.strokeStyle = HUE[i]; g.stroke();
    const st = v['step' + (i + 1)], t = play === 0 ? '' : (st > 0 ? '+' : st < 0 ? '−' : '') + (Math.round(Math.abs(st) * 10) / 10); g.fillStyle = PALE; g.font = '600 15px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(t, c[i][0] + (i ? 0 : big + 24), c[i][1] + (i ? big + 22 : 4)); }
  // the four strings by name: a word each
  g.textAlign = 'left'; g.font = '14px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(247,236,242,.9)'; g.strokeStyle = PALE; g.lineWidth = 1.6; msg('rack-round-strings').split('|').forEach((t, i) => { const y = (s.small ? 22 : 34) + 24 * i, x = s.small ? 20 : 32; g.fillText(t, x + 17, y + 5); g.save(); g.translate(x, y); g.stroke(new root.Path2D(GLYPH[i])); g.restore(); });
}
const grips = s => {
  const v = s.v, c = corners(s), m = middle(s), list = [];
  const thick = Math.round(v.play) === 0, step = i => (thick ? [] : ['step' + (i + 1)]); // (as one thick voice they have no steps)
  for (let i = 0; i < 3; ++i) list.push({ id: 'voice' + i, loose: true, x: c[i][0], y: c[i][1], keys: [...step(i), 'level' + (i + 1)], glyph: thick ? 'M-7,0H7M-4,-3L-7,0L-4,3M4,-3L7,0L4,3' : 'M-7,0H7M0,-7V7M-5,-2L-7,0L-5,2M5,-2L7,0L5,2M-2,-5L0,-7L2,-5M-2,5L0,7L2,5', drag: (p, from, was) => { const up = from.y - p.y, by = p.x - from.x; return { ...(thick ? {} : { ['step' + (i + 1)]: Math.round(was['step' + (i + 1)] + (Math.abs(up) > 6 ? up / 7 : 0)) }), ['level' + (i + 1)]: was['level' + (i + 1)] + (Math.abs(by) > 10 ? (by - 10 * Math.sign(by)) / 130 : 0) }; } });
  for (let e = 0; e < 3; ++e) for (let k = 0; k < 4; ++k) { const q = string(s, e, k), key = HOW[k] + JOIN[e]; list.push({ id: key, x: q.p[0], y: q.p[1], keys: [key], glyph: GLYPH[k], drag: (p, from, was) => ({ [key]: was[key] + ((p.x - from.x) * q.out[0] + (p.y - from.y) * q.out[1]) / (s.small ? 40 : 66) }) }); }
  list.push({ id: 'hub', loose: true, x: m[0] + (v.spin - .5) * 30, y: m[1] - (v.round - .5) * 30, keys: ['round', 'spin'], glyph: 'M-5,2A6,6 0 1 1 4,5M4,5L5,1M4,5L0,5', drag: (p, from, was) => ({ round: was.round + (from.y - p.y) / 110, spin: was.spin + (p.x - from.x) / 110 }) });
  return list;
};
const [A, B, C] = HUE.map(cap => ({ cap, point: '#2a1a2c' }));
define('roundelay', { back: '#33203a', plate: '#cdbcc9', ink: PALE, word: '#2a1a2c', cap: '#5b3355', point: PALE, tall: 500,
  eyes: ['gate1', 'gate2', 'gate3', 'around'], live: s => s.seen.gate1 != null, draw, grips, picks: { k: 'play', name: 'play', words: ['Thick', 'Chord', 'Canon'] },
  groups: { pitch: ['PITCH', [['step1', 'STEP 1', A], ['step2', 'STEP 2', B], ['step3', 'STEP 3', C], ['tune', 'TUNE'], ['spread', 'SPREAD'], ['just', 'JUST', { as: 'key' }]]], fold: ['WAVE', [['fold1', 'FOLD 1', A], ['fold2', 'FOLD 2', B], ['fold3', 'FOLD 3', C], ['symmetry', 'SYMMETRY']]],
    loud: ['LOUDNESS', [['level1', 'LEVEL 1', A], ['level2', 'LEVEL 2', B], ['level3', 'LEVEL 3', C], ['wide', 'WIDE'], ['volume', 'VOLUME']]], round: ['ROUND', [['round', 'ROUND'], ['spin', 'SPIN'], ['beats', 'BEATS'], ['after', 'WAIT']]],
    gates: ['GATES', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['touch', 'TOUCH']]] },
  desk: ['pitch', 'fold', 'loud', 'round', 'gates'], order: ['pitch fold loud round gates'] });
})(typeof window !== 'undefined' ? window : globalThis);
