// THE FOURTH HAND's panel (ui/kit/classic-panel.js): the section and the strip of its own page (ui/fourth-hand.js), whole, under a strip
// with its name, where it started from, the clamp and the drive. Each in a rack is a watch of its own.
(function (root) {
'use strict';
const W = 760, H = 897, TOP = 48, INK = '#1c1e21', ID = 'fourth';
const L = () => root.S88RackLabs, A = () => root.S88FourthArt, LF = () => root.S88RackLabFace;
/** the parts of it that a phone brings near: x, y, w, h */
const NEAR = [[0, 0, 440, 522], [320, TOP, 440, 474], [0, 522, 440, 375], [320, 522, 440, 375]];

/** how it looks at rest, for the module list and the library */
const drawn = new Map();
function still(face) {
  const F = root.S88Fourth; if (!A() || !L() || !root.document) return ''; const s = L().fourth.state(face), key = JSON.stringify(s); let url = drawn.get(key);
  if (!url) {
    const c = root.document.createElement('canvas'), g = c.getContext('2d'), sec = A().section(W), strip = A().strip(W, 280); if (!g) return ''; c.width = W; c.height = H - TOP; g.fillStyle = A().C.paper; g.fillRect(0, 0, W, H);
    A().drawSection(g, sec, s, { here: [0, 0], pos: 0, comb: 0, hammer: 0, wheel: 0, shaft: 0, ring: [], drum: 0, going: 0, time: 0, hand: 0, pin: null, lit: () => 0 }); g.translate(0, sec.H + 62);
    A().drawStrip(g, strip, s.wheels[0], { here: null, how: () => null, lit: () => 0, pin: null, name: i => F.noteName(s.low + i) });
    url = c.toDataURL('image/webp', .92); if (drawn.size > 11) drawn.delete(drawn.keys().next().value); drawn.set(key, url);
  }
  return `<img class="fh-still" alt="" src="${url}">`;
}

/** the machines there are, by track and name: one drawn again goes on as it was */
const made = new Map(), page = id => { if (!made.has(id)) made.set(id, root.S88FourthHand.make()); return made.get(id); };
function live(box, track, face, hand) {
  if (!hand || !root.S88FourthHand) return () => {};
  const X = page(track + ' ' + face.name); let held = false; const rack = LF().hold(track, face, hand, { id: ID, busy: () => held }), push = rack.push; rack.push = (s, on) => { held = on; push(s, on); }; const done = rack.done; rack.done = () => { held = false; done(); };
  X.mount(box.querySelector('.fh-in'), { rack }); const pic = box.querySelector('.fh-still'); if (pic) pic.remove();
  const pace = root.S88True.pace(box), see = () => { const t = root.performance.now(); if (pace.due(t, held)) X.page.see(t); };
  see.pause = () => rack.stop(); return see;
}
/** all of it as controls: the felt, the lowest tongue, the board, the drum's skin and pad, and every pin by its numbers */
function more(el, track, face, hand) {
  const X = root.S88FourthHand.make(), rack = LF().hold(track, face, hand, { id: ID, busy: () => root.S88Plain.dragging }); X.mount(el, { rack, plain: true });
  return { see: t => X.page && X.page.see(t), stop: () => { rack.done(); rack.stop(); X.stop(); } };
}
root.S88Classics.define('fourthhand', { face: 'geo', w: W, h: H, ink: INK, controls: [], tick: live, more,
  body: (P, face) => P.plate(0, 0, W, H, '#e6e9e8', 'satin', 6, 'cl-body') + still(face) + '<div class="fh-in"></div>' + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join(''),
  print: P => P.word('FOURTH HAND', 16, 30, { size: 8, track: 0.16, wide: 1, pen: 1.6, anchor: 'start' }) });
})(typeof window !== 'undefined' ? window : globalThis);
