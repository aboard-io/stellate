// THE FOURTH HAND's panel (ui/kit/classic-panel.js): the bench of its own page (ui/fourth-hand.js), whole, under its palette, and the
// part in hand in a card on it. Each in a rack is a machine of its own.
(function (/** @type {any} */ root) {
'use strict';
const W = 1180, H = 772, TOP = 182, INK = '#1c1e21', ID = 'fourth';
const L = () => root.S88RackLabs, A = () => root.S88FourthArt, LF = () => root.S88RackLabFace;
/** the parts of it that a phone brings near: x, y, w, h */
const NEAR = [[0, 0, 600, TOP], [580, 0, 600, TOP], ...[0, 295].flatMap(y => [0, 393, 786].map(x => [x, TOP + y, 394, 295]))];

/** how it looks at rest, for the module list and the library @type {Map<string, string>} */
const drawn = new Map();
function still(/** @type {any} */ face) {
  const F = root.S88Fourth; if (!A() || !L() || !root.document) return '';
  const s = L().fourth.state(face), key = JSON.stringify(s); let url = drawn.get(key);
  if (!url) {
    const c = root.document.createElement('canvas'), g = c.getContext('2d'); if (!g) return '';
    const P = F.plate(s), px = W / A().W, wide = W / F.KINDS.length; c.width = W; c.height = H - TOP + 80;
    g.fillStyle = '#2b2f34'; g.fillRect(0, 0, W, 80);
    F.KINDS.forEach((/** @type {string} */ kind, /** @type {number} */ k) => { const b = root.document.createElement('canvas'); A().part(b, kind, 72, 1); g.drawImage(b, (k + 0.5) * wide - 36, 4); });
    g.translate(0, 80); g.drawImage(A().ground(P, 5), 0, 0, W, W / 2); g.scale(px, px);
    A().draw(g, s, P, { px, at: root.S88FourthPlate.turns(P, 0), pos: 0, comb: 0, shaft: 0, hammer: [], air: [], ring: [], lit: () => 0, blow: () => ({ blow: 0, since: 999 }), time: 0, going: 0, wound: 0 });
    url = c.toDataURL('image/webp', .92); if (drawn.size > 11) drawn.delete(/** @type {string} */ (drawn.keys().next().value)); drawn.set(key, url);
  }
  return `<img class="fh-still" alt="" src="${url}">`;
}

/** the machines there are, by track and name: one drawn again goes on as it was */
const made = new Map(), page = (/** @type {string} */ id) => { if (!made.has(id)) made.set(id, root.S88FourthHand.make()); return made.get(id); };
function live(/** @type {any} */ box, /** @type {number} */ track, /** @type {any} */ face, /** @type {any} */ hand) {
  if (!hand || !root.S88FourthHand) return () => {};
  const X = page(track + ' ' + face.name); let held = false;
  const rack = LF().hold(track, face, hand, { id: ID, busy: () => held }), push = rack.push, done = rack.done;
  rack.push = (/** @type {any} */ s, /** @type {boolean} */ on) => { held = on; push(s, on); }; rack.done = () => { held = false; done(); };
  X.mount(box.querySelector('.fh-in'), { rack }); const pic = box.querySelector('.fh-still'); if (pic) pic.remove();
  const pace = root.S88True.pace(box), see = () => { const t = root.performance.now(); if (pace.due(t, held)) X.page.seeAt(t); };
  see.pause = () => rack.stop(); return see;
}
/** all of it as controls, and every note and step by its numbers */
function more(/** @type {any} */ el, /** @type {number} */ track, /** @type {any} */ face, /** @type {any} */ hand) {
  const X = root.S88FourthHand.make(), rack = LF().hold(track, face, hand, { id: ID, busy: () => root.S88Plain.dragging }); X.mount(el, { rack, plain: true });
  return { see: (/** @type {number} */ t) => X.page && X.page.seeAt(t), stop: () => { rack.done(); rack.stop(); X.stop(); } };
}
root.S88Classics.define('fourthhand', { face: 'geo', w: W, h: H, ink: INK, controls: [], tick: live, more,
  body: (/** @type {any} */ P, /** @type {any} */ face) => P.plate(0, 0, W, H, '#e6e9e8', 'satin', 6, 'cl-body') + still(face) + '<div class="fh-in"></div>'
    + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join(''),
  print: (/** @type {any} */ P) => P.word('FOURTH HAND', 16, 30, { size: 8, track: 0.16, wide: 1, pen: 1.6, anchor: 'start' }) });
})(typeof window !== 'undefined' ? window : globalThis);
