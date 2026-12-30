// MACHINE BUILDER panel (ui/kit/classic-panel.js): the bench of ui/machine-builder.js, whole, under its palette.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1180, H = 772, TOP = 182, INK = '#1c1e21', ID = 'builder';
const L = () => root.S88RackLabs, A = () => root.S88MachineArt, LF = () => root.S88RackLabFace;
/** @type {Array<[number, number, number, number]>} */
const NEAR = [[0, 0, 600, TOP], [580, 0, 600, TOP], ...[0, 295].flatMap(y => [0, 393, 786].map(x => /** @type {[number, number, number, number]} */ ([x, TOP + y, 394, 295])))];

/** @type {Map<string, string>} */
const drawn = new Map();
/** @param {ClassicFace} face */
function still(face) {
  const F = root.S88MachineBuilder, art = A(); if (!F || !art || !L() || !root.document) return '';
  const s = L().builder.state(face), key = JSON.stringify(s); let url = drawn.get(key);
  if (!url) {
    const c = root.document.createElement('canvas'), g = c.getContext('2d'); if (!g) return '';
    const P = F.plate(s), px = W / art.W, wide = W / F.KINDS.length; c.width = W; c.height = H - TOP + 80;
    g.fillStyle = '#2b2f34'; g.fillRect(0, 0, W, 80);
    F.KINDS.forEach((kind, k) => { const b = root.document.createElement('canvas'); art.part(b, kind, 72, 1); g.drawImage(b, (k + 0.5) * wide - 36, 4); });
    g.translate(0, 80); g.drawImage(art.ground(P, 5), 0, 0, W, W / 2); g.scale(px, px);
    art.draw(g, s, P, { px, at: root.S88MachinePlate.turns(P, 0), pos: 0, comb: 0, shaft: 0, hammer: [], air: [], ring: [], lit: () => 0, blow: () => ({ blow: 0, since: 999 }), time: 0, going: 0, wound: 0 });
    url = c.toDataURL('image/webp', .92);
    if (drawn.size > 11) { const first = drawn.keys().next().value; if (first !== undefined) drawn.delete(first); }
    drawn.set(key, url);
  }
  return `<img class="fh-still" alt="" src="${url}">`;
}

/** @type {Map<string, S88MachineBuilderPageInstance>} */
const made = new Map();
/** @param {string} id @returns {S88MachineBuilderPageInstance} */
const page = id => { let X = made.get(id); if (!X) { const P = root.S88MachineBuilderPage; if (!P) throw new Error('no S88MachineBuilderPage'); X = P.make(); made.set(id, X); } return X; };
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand} [hand] @returns {ClassicTickReturn} */
function live(box, track, face, hand) {
  if (!hand || !root.S88MachineBuilderPage) return () => {};
  const X = page(track + ' ' + face.name); let held = false;
  const rack = LF().hold(track, face, hand, { id: ID, busy: () => held }), push = rack.push, done = rack.done;
  rack.push = (s, on) => { held = !!on; push(s, on); }; rack.done = () => { held = false; done(); };
  X.mount(box.querySelector('.fh-in'), { rack }); const pic = box.querySelector('.fh-still'); if (pic) pic.remove();
  const pace = root.S88True.pace(box), see = () => { const t = root.performance.now(); if (pace.due(t, held)) X.page?.seeAt(t); };
  see.pause = () => rack.stop(); return see;
}
/** @param {HTMLElement} el @param {number} track @param {ClassicFace} face @param {ClassicHand} hand */
function more(el, track, face, hand) {
  const P = root.S88MachineBuilderPage;
  if (!P || !hand) throw new Error('machinebuilder needs its page and rack hand');
  const X = P.make(), rack = LF().hold(track, face, hand, { id: ID, busy: () => root.S88Plain.dragging }); X.mount(el, { rack, plain: true });
  return { see: (/** @type {number} */ t = 0) => { X.page?.seeAt(t); }, stop: () => { rack.done(); rack.stop(); X.stop(); } };
}
root.S88Classics.define('machinebuilder', { face: 'geo', w: W, h: H, ink: INK, controls: [], tick: live, more,
  body: (P, face) => P.plate(0, 0, W, H, '#e6e9e8', 'satin', 6, 'cl-body') + still(face) + '<div class="fh-in"></div>'
    + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join(''),
  print: P => P.word('MACHINE BUILDER', 16, 30, { size: 8, track: 0.16, wide: 1, pen: 1.6, anchor: 'start' }) });
})(typeof window !== 'undefined' ? window : globalThis);
