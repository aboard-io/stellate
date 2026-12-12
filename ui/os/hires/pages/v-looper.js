// STELLATE 88 page: THE LOOPER (docs/STELLATE88.md 60). Four loops on the transport, recorded from the input: a row a
// loop (its number, the footswitch's when lit; its state and length; where it plays; REC, PLAY, DUB, STOP, UNDO, REDO,
// HALF, DOUBLE, REVERSE, CLEAR; its LEVEL, FADE, the track it plays through, KEEP). Above: the input's level, the
// FOOTSWITCH (F2) and its MIDI CC; below: KEEP AT, MONITOR, the round trip's TRIM. No tab: LOOPER by the keyboard opens it. The commands are the core's (os/app/looper.js).
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
V.add({ key: 'looper', name: 'LOOPER', icon: 'loop', parent: 'mix', tip: 'Four loops from the input, locked to the bars', draw });
/** @type {Record<string, Colour>} */
const COL = { EMPTY: 'g5', ARMED: 'amber', REC: 'rec', DUB: 'rec', PLAY: 'select', STOP: 'g4' };
const ACTS = ['loop.rec', 'loop.play', 'loop.dub', 'loop.stop', 'loop.undo', 'loop.redo', 'loop.half', 'loop.double', 'loop.reverse', 'loop.clear'];

/** @param {{ x: number, y: number, w: number, h: number }} r */
function draw(r) {
  const b = V.header(r, 'LOOPER', 'loop', 'g2'), lp = M.looper;
  K.button('lp.cycle', r.x + r.w - 110, r.y + 4, 104, 18, { cmd: 'loop.cycle', primary: true, label: 'FOOTSWITCH', font: 'small' });
  K.button('lp.learn', r.x + r.w - 180, r.y + 4, 66, 18, { cmd: 'loop.learn', font: 'small', col: 'amber', icon: null });
  K.field('lp.cc', r.x + r.w - 250, r.y + 4, 66, 18, Object.assign(C.bind('loop.cc'), { label: 'CC', fmt: (/** @type {number} */ v) => (v < 0 ? 'OFF' : String(v)) }));
  const x0 = b.x + 8, w0 = b.w - 16;
  let y = b.y + 6;
  // ---- the input
  const inp = (M.audioRec && M.audioRec.input) || 0;
  K.label('lp.inL', x0, y + 6, 40, 'INPUT', 'g5', 'small');
  K.meter(x0 + 44, y + 3, Math.min(240, w0 - 44), 6, inp, {});
  K.region(x0 + 44, y, Math.min(240, w0 - 44), 12, { id: 'lp.in', tip: 'The input level: the microphone or the host\'s input' });
  y += 20;
  // ---- the loops, a row each
  const RH = 18, cs = K.cols(x0, w0, [24, '2.2fr', '3fr'].concat(ACTS.map(() => 22)), 4);
  const fs = K.cols(x0 + 28, w0 - 28, ['1fr', '1fr', '2fr', '1fr'], 6);
  for (let k = 0; k < 4; ++k) {
    const l = A.loopOf(k), a = { k }, ry = y + k * (RH * 2 + 14), sel = (lp.sel | 0) === k;
    K.button('lp.k' + k, cs[0][0], ry, cs[0][1], RH * 2 + 4, { cmd: 'loop.pick', args: a, col: 'select' });
    K.elide('lp.st' + k, cs[1][0], ry + RH / 2, cs[1][1], A.loopWord(l) + (l.steps ? ' · ' + A.loopLen(l) : ''), COL[l.state] || 'ink', 'small');
    // where it plays: a bar along its length
    const px = cs[2][0], pw = cs[2][1];
    G.well(px, ry + 3, pw, RH - 6, 'well');
    if (l.frames > 0) G.fill(px + 1, ry + 4, Math.max(1, (pw - 2) * Math.max(0, Math.min(1, l.pos))), RH - 8, COL[l.state] || 'select');
    K.region(px, ry, pw, RH, { id: 'lp.pos' + k, tip: l.frames > 0 ? 'Where loop ' + (k + 1) + ' plays' : 'Loop ' + (k + 1) + ' is empty' });
    ACTS.forEach((id, i) => K.button('lp.' + id.slice(5) + k, cs[3 + i][0], ry, cs[3 + i][1], RH, { cmd: id, args: a, label: '', col: id === 'loop.reverse' ? 'select' : undefined }));
    const fy = ry + RH + 4;
    K.field('lp.lv' + k, fs[0][0], fy, fs[0][1], RH, Object.assign(C.bind('loop.level', a), { label: 'LEVEL', fmt: (/** @type {number} */ v) => v + '%' }));
    K.field('lp.fd' + k, fs[1][0], fy, fs[1][1], RH, Object.assign(C.bind('loop.fade', a), { label: 'FADE', fmt: (/** @type {number} */ v) => v + '%' }));
    K.pick('lp.tr' + k, fs[2][0], fy, fs[2][1], RH, Object.assign(C.bind('loop.track', a), { label: 'THROUGH', menuW: 150 }));
    K.button('lp.keep' + k, fs[3][0], fy, fs[3][1], RH, { cmd: 'loop.keep', args: a, font: 'small' });
    if (sel) G.fill(x0 - 6, ry, 3, RH * 2 + 4, 'select');
  }
  y += 4 * (RH * 2 + 14) + 4;
  K.field('lp.bar', x0, y, 120, RH, Object.assign(C.bind('loop.bar'), { label: 'KEEP AT' }));
  K.button('lp.mon', x0 + 128, y, 80, RH, { cmd: 'loop.monitor', font: 'small', col: 'amber' });
  K.field('lp.trim', x0 + 216, y, 110, RH, Object.assign(C.bind('loop.trim'), { label: 'TRIM', fmt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' MS' }));
}
})();
