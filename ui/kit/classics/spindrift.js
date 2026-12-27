// SPINDRIFT's face (ui/kit/classics/pictured.js): a comb filter drawn as a comb. Low is at the foot and high is at the top, a tooth
// stands at every partial that rings, and each is as long as that partial is loud now. The two combs face each other: the second is
// slid up and down to its own pitch, and pushed towards the first to move it, as the first is pushed to move the second. What is
// blown into them comes up between, as a mist or as sparks.
(function (root) {
'use strict';
const { clamp, TAU, define } = root.S88Pictured;
const PALE = '#eaf0ee', ONE = '#e6b45c', TWO = '#d97b8c', RATE = 96000, MOST = 18;
/** where tooth K of a comb tuned to HZ is, over the note: its bars hold the high ones back less (src/stellate88/UnitSpindrift.cpp, Comb.set) */
const teeth = (hz, stiff, odd) => {
  const w = TAU * hz / RATE, T = RATE / hz, half = odd ? .5 : 1, q = stiff * .42 * T * half / 6, a = -Math.min(.82, Math.max(0, (q - 1) / (q + 1))), lag = x => x - 2 * Math.atan2(a * Math.sin(x), 1 + a * Math.cos(x)), len = Math.max(2.5, T * half - 6 * lag(w) / w), out = [];
  for (let k = 1; k <= MOST; ++k) { const want = odd ? Math.PI * (2 * k - 1) : TAU * k; let lo = 0, hi = Math.PI * .98; if (len * hi + 6 * lag(hi) < want) break; for (let i = 0; i < 30; ++i) { const m = (lo + hi) / 2; if (len * m + 6 * lag(m) < want) lo = m; else hi = m; } out.push(lo / w); } return out;
};
/** how strong HZ is in X, 12000 a second */
const strong = (x, hz) => { if (hz > 5600) return null; const c = 2 * Math.cos(TAU * hz / 12000), N = x.length; let a = 0, b = 0; for (let i = 0; i < N; ++i) { const t = x[i] * (.5 - .5 * Math.cos(TAU * i / N)) + c * a - b; b = a; a = t; } return Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) * 4 / N; };
const lay = s => (s.small ? { foot: 372, step: 46, l: 28, r: 352, long: 122 } : { foot: 572, step: 74, l: 84, r: 616, long: 236 }), octave = (s, o) => { const L = lay(s); return L.foot - (o + 1.2) * L.step; };
const spines = s => { const L = lay(s), run = s.small ? 58 : 130; return [L.l + s.v.answer * run, L.r - s.v.meet * run]; };
function draw(g, s) {
  const L = lay(s), v = s.v, k = s.keep, [xa, xb] = spines(s), note = 2 ** (s.seen.note1 || 8.0314), other = s.seen.note2 ? 2 ** s.seen.note2 : note * 2 ** (v.second / 12), key = [note, other, v.stiff, v.odd].map(q => q.toFixed(3)).join(); if (k.key !== key) { k.key = key; k.a = teeth(note, v.stiff, v.odd >= .5); k.b = teeth(other, v.stiff, false); }
  const back = g.createLinearGradient(0, 0, 0, s.h); back.addColorStop(0, '#22343a'); back.addColorStop(1, '#4b6a6c'); g.fillStyle = back; g.fillRect(0, 0, s.w, s.h);
  // octaves over the note
  g.textAlign = 'left'; for (let o = -1; o <= 5; ++o) { const y = octave(s, o); if (y < 30) break; g.beginPath(); g.moveTo(L.l, y); g.lineTo(L.r, y); g.strokeStyle = o ? 'rgba(234,240,238,.09)' : 'rgba(234,240,238,.32)'; g.lineWidth = 1; g.stroke(); }
  // what is blown in: its height is how bright, how thick how strong, and GRAIN breaks it into sparks
  const wind = s.seen.wind == null ? 1 : clamp(s.seen.wind), few = Math.round((s.small ? 90 : 190) * v.breath * (1 - .82 * v.grain)), x0 = (xa + xb) / 2, spread = (s.small ? 46 : 110), high = 1.2 + 5 * v.colour; for (let i = 0; i < few; ++i) { const r1 = (i * .61803) % 1, r2 = (i * .7548) % 1, r3 = (i * .5698) % 1, u = s.still ? r1 : (r1 + s.t * (.16 + .2 * r2)) % 1, y = octave(s, -1.1 + high * u), x = x0 + (r3 - .5) * 2 * spread * (.5 + .6 * u) + 7 * Math.sin(u * 9 + i), size = (1 + 2.6 * v.grain * r2 + 9 * (1 - v.grain) * u) * (s.small ? .7 : 1); g.beginPath(); g.arc(x, y, size, 0, TAU); g.fillStyle = PALE; g.globalAlpha = (v.grain > .5 ? .85 : .12 + .1 * r2) * (1 - u * .8) * (.25 + .75 * wind); g.fill(); } g.globalAlpha = 1;
  // the combs
  const topA = 2 ** (1.2 + 6 * v.top), one = (list, hz, x, way, hue, ring, share, loud) => {
    const heights = list.map(r => { if (s.wave) { const q = strong(s.wave, r * hz); if (q != null) return clamp(1 + Math.log10(Math.max(1e-6, q) * 5) / 2.4) * (loud > .0004 ? 1 : .2); } return s.on ? .04 : .85 / Math.sqrt(1 + (r / topA * 3) ** 2) * (.4 + .6 * share); }), fine = clamp(5.2 - 1.15 * Math.log2(1 + ring), 1.2, 5), spine = [octave(s, Math.log2(hz / note) - .3), octave(s, Math.min(5.7, Math.log2((list[list.length - 1] || 1) * hz / note) + .15))];
    k[way] = k[way] || []; list.forEach((r, i) => { const o = Math.log2(r * hz / note), y = octave(s, o); if (y < 20) return; const was = k[way][i] == null ? heights[i] : k[way][i], h = k[way][i] = s.still || !s.on ? heights[i] : was + (heights[i] - was) * (heights[i] > was ? .7 : .22), long = 8 + L.long * h, wag = s.on && !s.still ? 4 * (way > 0 ? v.answer : v.meet) * Math.sin(s.t * 21 + i) : 0; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + way * long * .6, y, x + way * long, y + wag); g.lineWidth = Math.max(1, fine * (1 - .03 * i)); g.strokeStyle = hue; g.globalAlpha = .4 + .6 * h; g.stroke(); g.beginPath(); g.arc(x + way * long, y + wag, fine * .7 + 1, 0, TAU); g.fillStyle = hue; g.fill(); });
    g.globalAlpha = 1; g.beginPath(); g.moveTo(x, Math.min(L.foot + 6, spine[0])); g.lineTo(x, Math.max(24, spine[1])); g.lineWidth = s.small ? 9 : 14; g.lineCap = 'round'; g.strokeStyle = hue; g.stroke(); };
  g.lineCap = 'round'; one(k.a, note, xa, 1, ONE, v.ring, 1 - v.mix, s.seen.loud1); one(k.b, other, xb, -1, TWO, v.ring2, v.mix, s.seen.loud2);
  g.fillStyle = PALE; g.font = '600 15px Inter, system-ui, sans-serif'; g.textAlign = 'center'; const st = v.second; g.fillText((st > 0 ? '+' : st < 0 ? '−' : '') + Math.round(Math.abs(st) * 10) / 10, xb - (s.small ? 4 : 0), Math.min(L.foot + 28, octave(s, st / 12 - .3) + 26));
}
const grips = s => {
  const L = lay(s), v = s.v, [xa, xb] = spines(s), top = 1.2 + 6 * v.top, ty = clamp(octave(s, Math.min(5.6, top * .8)), 60, L.foot), wx = (xa + xb) / 2, run = s.small ? 58 : 130, long = s.small ? 14 : 25;
  return [
    { id: 'first', x: Math.max(24, xa), y: octave(s, 0) - Math.log2(v.ring / .02) * long, keys: ['ring', 'answer'], glyph: 'M-6,0H6M3,-3L6,0L3,3M0,-7V7', drag: (p, from, was) => ({ answer: was.answer + (p.x - from.x) / run, ring: was.ring * 2 ** ((from.y - p.y) / long) }) },
    { id: 'second', x: Math.min(s.w - 24, xb), y: octave(s, v.second / 12 + .55), keys: ['second', 'meet'], glyph: 'M-6,0H6M-3,-3L-6,0L-3,3M0,-7V7', drag: (p, from, was) => ({ second: Math.abs(p.y - from.y) < 3 ? was.second : Math.round((was.second + (from.y - p.y) / L.step * 12) * (Math.abs(was.second % 1) > .01 ? 10 : 1)) / (Math.abs(was.second % 1) > .01 ? 10 : 1), meet: was.meet + (from.x - p.x) / run }) },
    { id: 'top', x: xa + (s.small ? 48 : 90), y: ty, keys: ['top'], glyph: 'M0,6V-6M-3,-3L0,-6L3,-3', drag: (p, from, was) => ({ top: was.top + (from.y - p.y) / (L.step * 4.8) }) },
    { id: 'wind', x: wx + (v.colour - .5) * (s.small ? 90 : 200), y: L.foot + 14 - v.breath * (s.small ? 90 : 130), keys: ['breath', 'colour'], glyph: 'M-6,-3C-3,-7 0,1 6,-3M-6,4C-3,0 0,8 6,4', drag: (p, from, was) => ({ breath: was.breath + (from.y - p.y) / (s.small ? 90 : 130), colour: was.colour + (p.x - from.x) / (s.small ? 90 : 200) }) },
  ];
};
const FIRST = { cap: ONE, point: '#1f2f33' }, OTHER = { cap: TWO, point: '#1f2f33' };
define('spindrift', { back: '#35494d', plate: '#d5dcd8', ink: PALE, word: '#1f2f33', cap: '#3f5558', point: PALE, tall: 420,
  eyes: ['wind', 'note1', 'note2', 'loud1', 'loud2'], live: s => !!s.wave, draw, grips,
  say: { ring: 'RING 1', answer: 'ANSWER', second: 'SECOND', meet: 'MEET' },
  groups: { first: ['FIRST COMB', [['ring', 'RING', FIRST], ['answer', 'ANSWER', FIRST], ['odd', 'ODD ONLY', { as: 'key' }]]], other: ['SECOND COMB', [['ring2', 'RING', OTHER], ['second', 'TUNE', OTHER], ['meet', 'MEET', OTHER]]],
    both: ['BOTH', [['mix', 'MIX'], ['top', 'TOP'], ['stiff', 'STIFF'], ['pass', 'PASS ON'], ['tune', 'TUNE']]], wind: ['WIND', [['breath', 'BREATH'], ['colour', 'COLOUR'], ['grain', 'GRAIN']]], touch: ['STROKE', [['strike', 'STRIKE'], ['pulse', 'BUZZ'], ['grip', 'GRIP']]],
    time: ['TIME', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE']]], out: ['OUT', [['wide', 'WIDE'], ['touch', 'TOUCH'], ['volume', 'VOLUME']]] },
  desk: ['first other', 'both', 'wind touch', 'time', 'out'], order: ['first other both wind touch time out'] });
})(typeof window !== 'undefined' ? window : globalThis);
