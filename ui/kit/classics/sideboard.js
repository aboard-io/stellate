// SIDEBOARD's panel (ui/kit/drum-bench.js): a window of twenty pieces of coloured glass in a black frame, one a rhythm, each with a lamp of its own
// behind it (ui/kit/display-boards.js), in a case of ochre, and a puck on it. Where the puck stands is what plays. Between two rhythms it is both: what they share is
// certain, and what only one has is as likely as it is near. A piece is as bright as its rhythm is heard, and beats on that rhythm's own hits; of a beat that is
// none of them each shows how like it is. After the preset boxes of the seventies (docs/CLONES.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const INKS = [[186, 44, 30], [206, 160, 92], [78, 112, 40], [224, 138, 32], [52, 104, 84], [150, 152, 112], [140, 44, 74], [218, 112, 82], [158, 78, 26], [172, 134, 156]]; /* (none of them is the blue of a hand) */
const B = () => root.S88DrumBeats.of('sideboard');
/** @type {Map<string, Array<[number, number]>>} */
const places = new Map();
/** where each rhythm lies: where its book has it, moved off its neighbours until each has room for its name and, under that, for the puck. The corner is the puck's own */
const DISH = 56;
/** @param {{ w: number; h: number }} c @param {DrumBeatInfo} b @returns {[number, number]} */
const pos = (c, b) => {
  const key = c.w + ' ' + c.h; let l = places.get(key); if (!l) { l = B().map(b => /** @type {[number, number]} */ ([(.1 + b.at[0] / 100 * .8) * c.w, (.07 + b.at[1] / 100 * .86) * c.h])); const X = c.w < 400 ? 84 : 96, Y = c.w < 400 ? 45 : 54; let more = true;
    for (let turn = 0; more && turn < 400; ++turn) {
      more = false; for (const p of l) for (const q of l) { const dx = q[0] - p[0], dy = q[1] - p[1], over = 1 - Math.max(Math.abs(dx) / X, Math.abs(dy) / Y); if (p === q || over <= .01) continue; more = true; const along = Math.abs(dx) / X > Math.abs(dy) / Y, s = Math.sign(along ? dx : dy) || 1; if (along) { p[0] -= s * over * X / 4; q[0] += s * over * X / 4; } else { p[1] -= s * over * Y / 4; q[1] += s * over * Y / 4; } }
      for (const r of l) { r[0] = Math.max(X / 2, Math.min(c.w - X / 2, r[0])); r[1] = Math.max(Y / 2 + 5, Math.min(c.h - Y / 2 - 3, r[1])); const in0 = r[0] + X / 2 - (c.w - DISH), in1 = r[1] + Y / 2 - (c.h - DISH); if (in0 > 0 && in1 > 0) { if (in0 < in1) r[0] -= in0; else r[1] -= in1; } }
    }
    places.set(key, l); }
  return l[B().indexOf(b)] ?? [0, 0]; };
/** where the puck lies when it is that rhythm and no other: under the name, never on it @param {{ w: number; h: number }} c @param {DrumBeatInfo} b @returns {[number, number]} */
const home = (c, b) => { const [x, y] = pos(c, b); return [x, y + 15]; };
/** @param {{ w: number; h: number }} c @returns {[number, number]} */
const dish = c => [c.w - 27, c.h - 27];
/** the middle of its piece of wood: of the name and the puck's place together @param {{ w: number; h: number }} c @param {DrumBeatInfo} b @returns {[number, number]} */
const heart = (c, b) => { const [x, y] = pos(c, b); return [x, y - (b.name.includes(' ') ? 5 : 0)]; };
/** @type {WeakMap<DrumBenchState, { x: number; y: number; pat: Pattern }>} */
const spots = new WeakMap(); // (where the puck was left, for a beat that is none of the twenty)
/** how much of each rhythm is heard at a place: the three nearest of the nearest one's length (a rhythm in three keeps out of one in four), and the fourth is where a third comes in from nothing
 * @param {DrumBenchContext} c @param {number} x @param {number} y @returns {Array<[number, number]>} */
function shares(c, x, y) {
  const list = B();
  /** @param {DrumBeatInfo} b */
  const n = b => root.S88DrumBeats.read(c.machine, b).len;
  const all4 = list.map((b, i) => { const [u, v] = home(c, b); return /** @type {[number, number]} */ ([1 / (Math.hypot(x - u, y - v) ** 2 + 60), i]); }).sort((a, b) => b[0] - a[0]);
  const firstBeat = all4[0] ? list[all4[0][1]] : undefined;
  if (!firstBeat) return [];
  const long = n(firstBeat), l = all4.filter(([, i]) => { const b = list[i]; return b ? n(b) === long : false; }), fourth = l[3]?.[0] ?? 0, w = l.slice(0, 3).map(([q, i]) => /** @type {[number, number]} */ ([q - fourth, i])), all = w.reduce((a, q) => a + q[0], 0);
  return w.map(([q, i]) => [q / all, i]);
}
/** the beat of those shares: how likely a hit is is how much of what is heard has it
 * @param {DrumBenchContext} c @param {Array<[number, number]>} list @returns {DrumBeatData} */
function mixed(c, list) {
  const beats = B(), head = list[0];
  if (!head) return { hits: [], len: 16 };
  const headBeat = beats[head[1]];
  if (head[0] > .8 && headBeat) return root.S88DrumBeats.read(c.machine, headBeat);
  /** @type {Array<[number, DrumBeatData]>} */
  const same = list.flatMap(([w, i]) => { const b = beats[i]; return b ? [/** @type {[number, DrumBeatData]} */ ([w, root.S88DrumBeats.read(c.machine, b)])] : []; });
  const first = same[0]?.[1];
  if (!first) return { hits: [], len: 16 };
  /** @type {Map<string, { k: number; s: number; p: number; v: number; a: number; r: number | undefined; n: number }>} */
  const at = new Map(); let shuffle = 0;
  for (const [w, r] of same) { shuffle += w * (r.shuffle ?? 0); for (const [k, s, q] of r.hits) { const key = k + ' ' + s; let o = at.get(key); if (!o) { o = { k, s, p: 0, v: 0, a: 0, r: q.r, n: 0 }; at.set(key, o); } o.p += w * (q.p || 100) / 100; o.v += w * (q.v ?? 0); o.a += w * (q.a || 0); o.n += w; } }
  return { hits: [...at.values()].filter(o => o.p > .12).map(o => [o.k, o.s, { v: Math.round(o.v / o.n), ...(o.a / o.n > .5 ? { a: 1 } : {}), ...(o.p < .88 ? { p: Math.round(o.p * 20) * 5 } : {}), ...(o.r != null && o.r > 1 ? { r: o.r } : {}) }]), len: first.len, shuffle: Math.round(shuffle) };
}
/** where it was put, or on the rhythm that plays, or in its dish @param {DrumBenchContext} c @returns {[number, number] | null} */
const puck = c => { const at = spots.get(c.state), i = c.beat(), b = i >= 0 ? B()[i] : undefined; return at && at.pat === c.pat ? [at.x * c.w, at.y * c.h] : b ? home(c, b) : null; };
/** how much of each of the twenty is in what plays: its share of the mix, or, of a beat that is none of them, how much of it the two have alike @param {DrumBenchContext} c */
const heard = c => {
  const at = puck(c), l = B(); if (at) { const s = shares(c, ...at), all = new Array(l.length).fill(0); for (const [w, i] of s) all[i] = w; return all; } if (!c.pat || !c.pat.notes.length) return l.map(() => 0);
  const mine = new Set(c.pat.notes.map(n => n.n + ' ' + n.s % 16)); return l.map(b => { const its = new Set(root.S88DrumBeats.read(c.machine, b).hits.map(([k, s]) => k + ' ' + s % 16)); let both = 0; for (const q of its) if (mine.has(q)) ++both; return .7 * (both / (its.size + mine.size - both)) ** 1.4; });
};
/** its name, cut in two where that is shortest, in lines of light with a dark edge (the same lines, laid down twice)
 * @param {ClassicPartsKit} P @param {number} w @param {number} h */
const names = (P, w, h) => {
  const c = { w, h }, d = B().map(b => { const [x, y] = pos(c, b), l = b.name.toUpperCase().split(' '), cut = l.map((_, j) => [l.slice(0, j).join(' '), l.slice(j).join(' ')]).slice(1).sort((a, b) => Math.max(...a.map(q => q.length)) - Math.max(...b.map(q => q.length)))[0], t = cut || l; return t.map((q, j) => (/ d="([^"]*)"/.exec(P.word(q, x, y - 7.4 - (t.length - 1) * 3 + (j - (t.length - 1) / 2) * 12.6, { size: 9.2, track: .08, wide: .84 })) || ['', ''])[1]).join(''); }).join(''), [u, v] = dish(c), all = `<path d="${d}"/><circle cx="${u}" cy="${v}" r="19"/>`;
  return (/** @type {Array<[string, number]>} */ ([['rgba(8,7,6,.66)', 4], ['#fff4da', 1.4]])).map(([ink, pen]) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round" style="stroke:${ink};stroke-width:${pen}px;--pt-ink:${ink};--w:${pen}px">${all}</g>`).join('');
};
/** the place of the puck on each, but where it lies @param {CanvasRenderingContext2D} g @param {DrumBenchContext} c */
const homes = (g, c) => { const [x0, y0] = puck(c) || dish(c); for (const b of B()) { const [x, y] = home(c, b); if (Math.hypot(x0 - x, y0 - y) < 15) continue; for (const [ink, pen] of /** @type {Array<[string, number]>} */ ([['rgba(8,7,6,.62)', 3.6], ['rgba(255,244,218,.8)', 1.2]])) { g.strokeStyle = ink; g.lineWidth = pen; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke(); } } };
root.S88DrumBench.make('sideboard', { face: 'engraved', case: '#c9973a', finish: 'satin', ink: '#2a1c10', level: '#a83f2b', knob: '#2f3b33', point: '#f7efdc', on: '#e2694a', keys: '#f4ead2', colours: ['#f7efdc', '#dfe0c4', '#f7efdc', '#dfe0c4'], model: 'dome',
  made: true,
  picture: { byStep: true, h: 360, small: 280, print: names,
    light: { kind: 'panes', house: 'window', o: (w, h) => ({ at: B().map(b => heart({ w, h }, b)), inks: INKS, tall: 1.5 }), over: homes,
      put(c, lamps) {
        const S = c.sees ||= {
          at: new Array(lamps.length).fill(-1e9), step: -1,
          rhythms: B().map(b => {
            const { len, hits } = root.S88DrumBeats.read(c.machine, b);
            return { len, steps: new Set(hits.map(q => q[1])) };
          })
        };
        const own = spots.get(c.state);
        if (S.pat !== c.pat || S.own !== own || !S.all) {
          S.pat = c.pat;
          S.own = own;
          S.all = heard(c);
        }
        if (c.step !== S.step) {
          S.step = c.step;
          if (c.step < 0) S.at.fill(-1e9);
          else S.rhythms.forEach(({ len, steps }, i) => {
            if (steps.has(c.step % len)) S.at[i] = c.now;
          });
        }
        const tapped = c.playing ? 1e9 : Math.min(...c.machine.voices.map((_, k) => c.hit(k))); S.all.forEach((w, i) => { const beat = c.still ? .3 : Math.exp(-Math.min(c.playing ? c.now - (S.at[i] ?? -1e9) : 1e9, tapped) / 170), much = Math.sqrt(w); lamps[i] = .05 + much * ((c.playing ? .36 : .56) + .5 * beat); });
      } },
    hands: c => { const [x, y] = puck(c) || dish(c); return [{ id: 'puck', x, y, way: 'both', held: true }]; },
    grab(c) {
      let was = ''; return { move(u, v) { u = Math.max(20, Math.min(c.w - 20, u)); v = Math.max(20, Math.min(c.h - 20, v)); const b = mixed(c, shares(c, u, v)), s = JSON.stringify(b); if (s !== was) { was = s; c.put(b, 'puck ' + c.grip); } spots.set(c.state, { x: u / c.w, y: v / c.h, pat: root.S88ClassicDrums.pattern(c.place).pat }); } };
    },
    // (a press on a piece of it: that rhythm)
    tap(c, x, y) { const far = (/** @type {DrumBeatInfo} */ b) => { const [u, v] = heart(c, b); return Math.hypot(x - u, (y - v) * 1.5); }; const b = B().slice().sort((a, b) => far(a) - far(b))[0]; if (!b) return; spots.delete(c.state); c.put(root.S88DrumBeats.read(c.machine, b)); root.S88ClassicDrums.turnTo(c.state, 0); } } });
})(typeof window !== 'undefined' ? window : globalThis);
