// THE STELLATE 85's panel (ui/kit/classic-panel.js): the studio's own page (ui/stellate-85.js), whole, laid out for one size. Each in a
// rack is a studio of its own with a piece of its own; what sounds is the song's engine (ui/os/core/rack-tracks.js), so PLAY is the song's.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1000, H = 880, ID = 's85', L = () => root.S88RackLabs, LF = () => root.S88RackLabFace, D = () => root.S88S85;
/** the parts of it that a phone brings near: x, y, w, h @type {Array<[number, number, number, number]>} */
const NEAR = [[280, 0, 440, 460], [280, 420, 440, 460], [0, 0, 440, 460], [560, 0, 440, 460], [0, 420, 440, 460], [560, 420, 440, 460]];
const INK = { back: '#2A2A8C', row: '#30309A', line: '#5C5CC8', dim: '#B9BBFF', edge: '#8C8CEB' }, PART = ['#7CE5F2', '#F0E46A', '#FFA3B8', '#9DF08E'];

/** @typedef {{ name: string; tracks: Array<{ level: number }>; chain: number[]; pats: Array<{ len: number; notes: Array<Array<{ n: number; s: number; l: number }>> }> }} S85Piece */
/** @typedef {{ mount(el: Element | null, opts: Record<string, unknown>): void; see(): void; stop(): void }} S85PageInstance */

/** how it looks at rest, for the module list and the library: its SONG screen, where each part's notes are @type {Map<string, string>} */
const drawn = new Map();
/** @param {ClassicFace} face */
function still(face) {
  if (!L() || !root.document) return '';
  /** @type {S85Piece} */ const p = L().s85.state(face).piece;
  const key = JSON.stringify(p); let url = drawn.get(key);
  if (!url) {
    const c = root.document.createElement('canvas'), g = c.getContext('2d'); if (!g) return ''; c.width = W; c.height = H;
    /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} colour */
    const box = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };
    box(0, 0, W, H, INK.edge); box(14, 14, W - 28, H - 28, INK.back); g.font = "16px 'S85 Pixel', monospace"; g.textBaseline = 'middle';
    /** @param {string} t @param {number} x @param {number} y @param {string} colour */
    const say = (t, x, y, colour) => { g.fillStyle = colour; g.fillText(t, x, y); };
    say(p.name, 150, 51, INK.dim); say('STELLATE 85', 26, 51, '#FFFFFF'); const top = 168, tall = 144, wide = Math.max(1.5, Math.min(5.4, 700 / p.chain.reduce((n, i) => n + (p.pats[i]?.len ?? 0), 0))); let x = 224;
    p.tracks.forEach((q, t) => { const y = top + t * tall, colour = PART[t] ?? '#FFFFFF'; box(26, y, 190, 44, INK.row); say(D().TRACKS[t]?.name ?? '', 34, y + 22, colour); for (let i = 0; i < 16; ++i) box(26 + i * 11.8, y + 58, 9.8, 12, i <= q.level ? colour : INK.line); });
    for (const i of p.chain) { const pat = p.pats[i]; if (!pat) continue; const w = Math.max(50, Math.floor(pat.len * wide)); if (x + w > W - 26) break; box(x, top - 54, w, 50, INK.row); say(D().letter(i), x + 8, top - 29, INK.dim);
      pat.notes.forEach((list, t) => { const y = top + t * tall, lo = t === 3 ? 0 : Math.min(...list.map(q => q.n)), hi = t === 3 ? 7 : Math.max(lo + 11, ...list.map(q => q.n)), colour = PART[t] ?? '#FFFFFF'; box(x, y, w, tall - 4, INK.row); for (const q of list) box(x + 2 + q.s * (w - 4) / pat.len, y + 6 + (hi - q.n) / (hi - lo) * (tall - 20), Math.max(2, q.l * (w - 4) / pat.len - 1), 4, colour); }); x += w + 4; }
    url = c.toDataURL('image/webp', .92);
    if (drawn.size > 11) { const first = drawn.keys().next().value; if (first !== undefined) drawn.delete(first); }
    drawn.set(key, url);
  }
  return `<img class="s5-still" alt="" src="${url}">`;
}

/** the machines there are, by track and name: one drawn again goes on as it was @type {Map<string, S85PageInstance>} */
const made = new Map();
/** @param {string} id @returns {S85PageInstance} */
const page = id => { let X = made.get(id); if (!X) { const S = root.S88Stellate85; if (!S) throw new Error('no S88Stellate85'); X = S.make(); made.set(id, X); } return X; };
/** what the page needs of the rack: the lab's hold, and the engine's tracks that are its parts
 * @param {number} track @param {ClassicFace} face @param {ClassicHand} hand @param {() => boolean} busy */
const hold = (track, face, hand, busy) => Object.assign(LF().hold(track, face, hand, { id: ID, busy }), { track, menu: (/** @type {unknown} */ state) => L()[ID].menu({ node: { config: { state } } }), tracks: () => root.S88RackTracks.four(track, root.S88Wholes.headOf(face.node)) });
/** @param {S85PageInstance} X @param {Element | null} el @param {number} track @param {ClassicFace} face @param {ClassicHand} hand @param {boolean} set */
function on(X, el, track, face, hand, set) {
  let held = false; const rack = hold(track, face, hand, () => held), push = rack.push, done = rack.done; rack.push = (s, h) => { held = !!h; push(s, h); }; rack.done = () => { held = false; done(); };
  X.mount(el, { rack, set }); return rack;
}
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand} [hand] @returns {ClassicTickReturn} */
function live(box, track, face, hand) {
  if (!hand || !root.S88Stellate85) return () => {};
  const X = page(track + ' ' + face.name), rack = on(X, box.querySelector('.s5-in'), track, face, hand, true), pic = box.querySelector('.s5-still'); if (pic) pic.remove();
  const pace = root.S88True.pace(box), see = () => { if (pace.due(root.performance.now(), false)) X.see(); };
  see.pause = () => rack.stop(); return see;
}
/** its page as it is by itself, as wide as the screen: on a phone, the larger one
 * @param {HTMLElement} el @param {number} track @param {ClassicFace} face @param {ClassicHand} hand */
function more(el, track, face, hand) {
  const S = root.S88Stellate85;
  if (!S || !hand) throw new Error('Eighty Five needs its page and rack hand');
  const X = S.make();
  const rack = on(X, el, track, face, hand, false);
  return { see: X.see, stop() { rack.done(); rack.stop(); X.stop(); } };
}
root.S88Classics.define('eightyfive', { face: 'geo', w: W, h: H, ink: INK.dim, controls: [], tick: live, more,
  body: (P, face) => P.plate(0, 0, W, H, INK.edge, 'satin', 6, 'cl-body') + still(face) + '<div class="s5-in"></div>' + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join('') });
})(typeof window !== 'undefined' ? window : globalThis);
