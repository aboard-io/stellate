// Where a panel's lamps go: beside the jack each reports, or at the head of the module, and never over a word, a jack, a screw or
// anything that is turned. The panel says what is on it (ui/kit/rack-dress.js, ui/kit/rack-panel.js) and this finds the room.
//
//   const P = S88LampPlaces.panel({w, top, end})    a panel W wide, whose lamps may stand from TOP to END
//   P.disc(x, y, r)  P.rect(x0, y0, x1, y1)         something that is there already
//   P.near(key, x, y, r)                            a place a lamp may ask to stand beside: a jack, a stage's number
//   P.put(lamps, keyOf, heads)                      [{lamp, x, y}]. HEADS: where one goes that stands beside nothing
//   S88LampPlaces.html(put, cls)                    them as markup
(function (/** @type {any} */ root) {
'use strict';
const R = 5, GAP = 1; // (the bezel's radius, and the least metal round it)
const f = (/** @type {number} */ v) => String(Math.round(v * 100) / 100);
/** the places looked for, by what stood in the way: a panel drawn again with a knob elsewhere has the same */
const known = new Map();
function panel(/** @type {any} */ { w, top, end }) {
  const discs = /** @type {number[][]} */ ([]), rects = /** @type {number[][]} */ ([]), spots = new Map(), mids = new Set([w / 2]);
  const free = (/** @type {number} */ x, /** @type {number} */ y) => {
    const a = R + GAP; if (x < a + 1 || x > w - a - 1 || y < top + a || y > end - a) return false;
    for (const [cx, cy, r] of discs) if (Math.hypot(x - cx, y - cy) < r + a) return false;
    for (const [x0, y0, x1, y1] of rects) if (Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) < a) return false;
    return true;
  };
  /** the nearest free place to X, Y, one in line with a control before one that is not */
  const seek = (/** @type {number} */ x, /** @type {number} */ y) => {
    const key = JSON.stringify([w, top, end, x, y, [...mids], discs, rects]), had = known.get(key); if (had !== undefined) return had;
    let best = null, least = 1e9; const cols = new Set([...mids, x]); for (let q = 7; q < w - 6; q += 2) cols.add(q);
    for (const px of cols) for (let py = Math.ceil(top + R + GAP); py <= end - R - GAP; py += 1.5) {
      const far = Math.hypot(px - x, py - y) + (mids.has(px) || Math.abs(py - y) < 0.8 ? 0 : 5); if (far < least && free(px, py)) { least = far; best = [px, py]; }
    }
    if (known.size > 4000) known.clear(); known.set(key, best); return best;
  };
  const P = {
    disc: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => { discs.push([x, y, r]); },
    rect: (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => { rects.push([a, b, c, d]); },
    near: (/** @type {any} */ key, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => { spots.set(key, { x, y, r }); mids.add(x); },
    put(/** @type {any[]} */ lamps, /** @type {(l: any) => any} */ keyOf, /** @type {number[][]} */ heads) {
      const out = /** @type {any[]} */ ([]), row = new Map(); lamps = [...lamps].sort((a, b) => Number(b.kind === 'level') - Number(a.kind === 'level')); // (a sound's is on the right of the head)
      const ways = (/** @type {number} */ r) => { const d = r + R + GAP + 0.6, s = d * 0.74; return [[-d, 0], [d, 0], [-s, -s], [s, -s], [0, -d]]; };
      // (a row of them stands the same way beside each, where there is a way that suits them all)
      for (const l of lamps) { const s = spots.get(keyOf(l)), k = s && l.kind + Math.round(s.y); if (s && !row.has(k)) { const all = lamps.filter(q => q.kind === l.kind).map(q => spots.get(keyOf(q))).filter(q => q && Math.round(q.y) === Math.round(s.y)); row.set(k, ways(s.r).find(([dx, dy]) => all.every(q => free(q.x + dx, q.y + dy)))); } }
      for (const l of lamps) {
        const s = spots.get(keyOf(l)); let at = null;
        if (s) { const all = ways(s.r), way = row.get(l.kind + Math.round(s.y)), it = (way ? [way, ...all] : all).find(([dx, dy]) => free(s.x + dx, s.y + dy)); if (it) at = [s.x + it[0], s.y + it[1]]; }
        else at = heads.find(([x, y]) => free(x, y)) || null;
        const from = s ? [s.x, s.y] : heads[0] || [w / 2, top]; at = at || seek(from[0], from[1]); if (!at) continue;
        discs.push([at[0], at[1], R + 0.6]); out.push({ lamp: l, x: at[0], y: at[1] });
      }
      return out;
    },
  };
  return P;
}
const html = (/** @type {any[]} */ put, cls = '') => put.map(q => `<span class="rkf-at${cls}" style="left:${f(q.x)}px;top:${f(q.y)}px">${root.S88RackLamps.html([q.lamp])}</span>`).join('');
root.S88LampPlaces = { panel, html, R };
})(typeof window !== 'undefined' ? window : globalThis);
