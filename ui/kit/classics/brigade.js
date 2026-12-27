// BRIGADE's face (ui/kit/classics/pictured.js): a ring of pails, and what is in them is the sound. A bucket brigade passes a wave from
// pail to pail at each tick of a clock, and here the ring is one period of the note long, so the levels round it are the note's own
// last period, handed round so slowly that it can be seen. A stroke fills them from above, a bow and a breath keep them going, and a
// second line stands inside, as far behind the first as its handle has been taken round.
(function (root) {
'use strict';
const { wound, clamp, TAU, define } = root.S88Pictured, msg = (id, o) => root.S88L10n.t(id, o);
const INK = '#26302e', TIN = '#6f7f7a', WATER = '#e8743c', PALE = '#f2ede2', FAR = '#b4552b';
const lay = s => (s.small ? { x: 190, y: 210, R: 104, pail: 28 } : { x: 350, y: 334, R: 186, pail: 44 });
const spot = (L, u, r) => [L.x + r * Math.sin(TAU * u), L.y - r * Math.cos(TAU * u)];
/** the stroke's own shape, as wide as it is hard, where nothing has been played yet */
const stroke = (v, u) => { const w = 1 - .86 * v.hard; return u < w ? (1 - v.grit) * Math.sin(TAU * u / w) + v.grit * Math.sin(Math.PI * u / w) * Math.sin(TAU * u / w * 5.3 + 1) : 0; };
function draw(g, s) {
  const L = lay(s), v = s.v, k = s.keep, N = Math.max(8, Math.min(s.small ? 22 : 32, Math.round(2 ** (5 + 5 * v.pails) / 4))), n = 128, live = s.wave && s.seen.note ? wound(s.wave, 2 ** s.seen.note, n) : null;
  const back = g.createLinearGradient(0, 0, 0, s.h); back.addColorStop(0, '#dfe5dd'); back.addColorStop(1, '#b9c5bd'); g.fillStyle = back; g.fillRect(0, 0, s.w, s.h);
  let top = .02; if (live) { for (const y of live) top = Math.max(top, Math.abs(y)); k.top = Math.max(top, (k.top || top) * .985); k.last = live; } const peak = live ? k.top : 1, passed = s.still ? 0 : s.t * .16, level = u => { u -= Math.floor(u); if (live) { const p = u * n, i = Math.floor(p) % n, f = p - Math.floor(p); return (live[i] + (live[(i + 1) % n] - live[i]) * f) / peak; } return stroke(v, u); }, size = live ? clamp(.25 + s.loud * 7, .25, 1) : .8;
  // what the compander lets out: the whole ring breathes
  const lets = s.seen.lets_out == null ? 0 : clamp(Math.log2(Math.max(.05, s.seen.lets_out)) / 6 + .7), halo = L.R + L.pail * .9 + 26 * lets * v.breath; g.beginPath(); g.arc(L.x, L.y, halo, 0, TAU); g.fillStyle = `rgba(242,237,226,${.3 + .35 * v.breath})`; g.fill();
  // the second line: the same water, so much later, seen as a line. How often its arm has been taken round is how many periods
  const sway = s.seen.sway == null || s.still ? 0 : .5 * v.sway * Math.sin(TAU * s.seen.sway) * Math.min(1, 1.1 / (1 + .5 * v.place)), late = v.place * (1 + sway), r2 = L.R * .6;
  if (v.second > .01) { g.beginPath(); for (let i = 0; i <= 160; ++i) { const u = i / 160, [x, y] = spot(L, u, r2 + (s.small ? 11 : 17) * size * level(u - passed - late)); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.lineWidth = 1.5 + 4 * v.second; g.strokeStyle = FAR; g.globalAlpha = .3 + .7 * v.second; g.stroke(); g.globalAlpha = 1; }
  g.beginPath(); const turns = Math.max(.001, late); for (let i = 0; i <= 200; ++i) { const u = turns * i / 200, [x, y] = spot(L, u, r2 * (.5 + .045 * u)); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineWidth = 1.6; g.strokeStyle = 'rgba(38,48,46,.5)'; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]);
  // the pails, and the water in them
  const w = Math.min(L.pail * .84, TAU * L.R / N * .8), h = L.pail;
  for (let i = 0; i < N; ++i) { const u = i / N, a = TAU * u, [x, y] = spot(L, u, L.R), fill = clamp(.5 + .46 * size * level(u - passed), .03, .98); g.save(); g.translate(x, y); g.rotate(a);
    const side = t => w * (.38 + .12 * t); g.beginPath(); g.moveTo(-side(0), h / 2); g.lineTo(-side(1), -h / 2); g.lineTo(side(1), -h / 2); g.lineTo(side(0), h / 2); g.closePath(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    g.beginPath(); g.moveTo(-side(0), h / 2); g.lineTo(-side(fill), h / 2 - h * fill); g.lineTo(side(fill), h / 2 - h * fill); g.lineTo(side(0), h / 2); g.closePath(); g.fillStyle = WATER; g.globalAlpha = live ? 1 : .72; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.moveTo(-side(1), -h / 2); g.lineTo(-side(0), h / 2); g.lineTo(side(0), h / 2); g.lineTo(side(1), -h / 2); g.lineWidth = 1.4; g.strokeStyle = TIN; g.stroke();
    if (v.droop > .02 && (i * 7) % 5 < 5 * v.droop) { const d = s.still ? .4 : (s.t * .9 + i * .37) % 1; g.beginPath(); g.arc(0, h / 2 + 4 + 14 * d, 1.6, 0, TAU); g.fillStyle = WATER; g.globalAlpha = .8 * (1 - d); g.fill(); g.globalAlpha = 1; } g.restore(); }
  // the stroke over the first pail, the bow at the left and the breath at the right
  const wide = (1 - .86 * v.hard) * (s.small ? 92 : 150), y0 = L.y - L.R - h / 2 - 10; g.beginPath(); for (let i = 0; i <= 60; ++i) { const t = i / 60, x = L.x + (t - .5) * wide, y = y0 - (s.small ? 26 : 34) * Math.sin(Math.PI * t) + v.grit * 6 * Math.sin(i * 2.7) * Math.sin(Math.PI * t); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineTo(L.x - wide / 2, y0); g.closePath(); g.fillStyle = INK; g.globalAlpha = .82; g.fill(); g.globalAlpha = 1;
  const [bx, by] = bow(s), wag = s.on && !s.still ? Math.sin(s.t * 3) * 9 * v.bow : 0, long = s.small ? 62 : 104; g.lineWidth = 3; g.strokeStyle = '#7a4a24'; g.beginPath(); g.moveTo(bx - 9, by - long + wag); g.quadraticCurveTo(bx - 20, by + wag, bx - 9, by + long + wag); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = INK; g.beginPath(); g.moveTo(bx - 9, by - long + wag); g.lineTo(bx - 9, by + long + wag); g.stroke();
  const [ax, ay] = air(s), room = s.w - 34 - ax; g.lineWidth = 2; g.strokeStyle = '#5c6b66'; for (let i = 0; i < 5; ++i) { const y = ay + (i - 2) * (s.small ? 13 : 20), l = Math.min(room, (s.small ? 22 : 34) * (.35 + v.air) * (1 - .14 * Math.abs(i - 2))), f = s.on && !s.still ? 5 * Math.sin(s.t * 5 + i * 1.7) * v.air : 0; if (l < -4) break; g.globalAlpha = .25 + .75 * v.air; g.beginPath(); g.moveTo(ax + 24 + l, y); g.bezierCurveTo(ax + 16 + l * .7, y - 7 + f, ax + 14 + l * .4, y + 7 + f, ax + 12, y); g.stroke(); } g.globalAlpha = 1;
  // the clock, in the middle
  g.textAlign = 'center'; g.fillStyle = INK; const kHz = s.seen.clock == null ? null : 2 ** s.seen.clock, count = Math.round(2 ** (s.seen.pails == null ? 5 + 5 * v.pails : s.seen.pails)); g.font = `600 ${s.small ? 17 : 24}px Inter, system-ui, sans-serif`; if (kHz != null) g.fillText(msg('rack-pails-clock', { rate: kHz < 10 ? kHz.toFixed(1) : String(Math.round(kHz)) }), L.x, L.y - 2); g.font = `${s.small ? 13 : 15}px Inter, system-ui, sans-serif`; g.fillText(msg('rack-pails-count', { count: String(count) }), L.x, L.y + (kHz != null ? (s.small ? 15 : 20) : 4));
}
const bow = s => { const L = lay(s), near = L.x - L.R - L.pail / 2 - 6, far = s.small ? 26 : 44; return [far + (near - far) * s.v.bow * .92, L.y]; };
const air = s => { const L = lay(s), near = L.x + L.R + L.pail / 2 + 4, far = s.small ? s.w - 26 : 644; return [far + (near - far) * s.v.air * .92, L.y]; };
/** how far the bow, or the breath, goes: its whole way is its whole range */
const ends = (s, k) => { const x = n => (k === 'bow' ? bow : air)({ ...s, v: { ...s.v, [k]: n } })[0]; return Math.abs(x(1) - x(0)); };
const grips = s => {
  const L = lay(s), v = s.v, r2 = L.R * .6, [sx, sy] = spot(L, v.place, r2 * (.72 + .5 * v.second)), [bx, by] = bow(s), [ax, ay] = air(s), y0 = L.y - L.R - L.pail / 2 - 10;
  return [
    { id: 'stroke', x: L.x + (v.hard - .5) * (s.small ? 60 : 110), y: y0 - (s.small ? 18 : 22) - (s.small ? 30 : 60) * v.grit, keys: ['hard', 'grit'], glyph: 'M-6,5C-3,5 -3,-5 0,-5S3,5 6,5', drag: (p, from, was) => ({ hard: was.hard + (p.x - from.x) / (s.small ? 60 : 110), grit: was.grit + (from.y - p.y) / (s.small ? 30 : 60) }) },
    { id: 'bow', x: bx, y: by, keys: ['bow'], glyph: 'M-3,-7V7M3,-7V7', drag: (p, from, was) => ({ bow: was.bow + (p.x - from.x) / ends(s, 'bow') }) },
    { id: 'air', x: ax, y: ay, keys: ['air'], glyph: 'M-6,-3C-3,-7 0,1 6,-3M-6,4C-3,0 0,8 6,4', drag: (p, from, was) => ({ air: was.air + (from.x - p.x) / ends(s, 'air') }) },
    { id: 'second', x: sx, y: sy, keys: ['place', 'second'], glyph: 'M-5,2A6,6 0 1 1 4,5M4,5L5,1M4,5L0,5', drag: (p, from, was, st) => { // (taken round and round, up to four times)
      const k = st.keep, a = was.place + (Math.atan2(p.x - L.x, L.y - p.y) - Math.atan2(from.x - L.x, L.y - from.y)) / TAU, near = k.arm && k.arm.was === was ? k.arm.at : was.place, r = Math.hypot(p.x - L.x, p.y - L.y), r0 = Math.hypot(from.x - L.x, from.y - L.y); let to = near + ((a - near) % 1 + 2.5) % 1 - .5; if (r < 14) to = near; to = clamp(to, 0, 4); k.arm = { was, at: to }; return { place: to, second: was.second + (r - r0) / (r2 * .5) }; } },
  ];
};
const PAIL = { cap: WATER, point: INK }, LINE = { cap: FAR };
define('brigade', { back: '#ccd6ce', plate: '#e6e2d6', ink: INK, word: INK, cap: '#54635f', point: PALE, tall: 366,
  eyes: ['level', 'note', 'clock', 'pails', 'lets_out', 'sway'], live: s => !!(s.wave && s.seen.note), draw, grips, say: { place: 'PERIODS', second: 'HOW MUCH' },
  groups: { stroke: ['STROKE', [['hard', 'HARD'], ['grit', 'GRIT'], ['bow', 'BOW'], ['air', 'AIR'], ['touch', 'TOUCH']]], pails: ['PAILS', [['pails', 'PAILS', PAIL], ['leak', 'LEAK', PAIL], ['droop', 'SPILL', PAIL], ['hiss', 'HISS', PAIL], ['over', 'OVER', { as: 'key' }]]],
    second: ['SECOND LINE', [['second', 'LEVEL', LINE], ['place', 'PERIODS', LINE], ['apart', 'MS', LINE], ['sway', 'SWAY', LINE], ['sway_hz', 'SWAYS', LINE]]], out: ['OUT', [['tone', 'TONE'], ['ring', 'RING'], ['breath', 'BREATH'], ['tune', 'TUNE'], ['volume', 'VOLUME']]], time: ['TIME', [['attack', 'ATTACK'], ['release', 'RELEASE']]] },
  desk: ['stroke', 'pails', 'second', 'out', 'time'], order: ['stroke pails second out time'] });
})(typeof window !== 'undefined' ? window : globalThis);
