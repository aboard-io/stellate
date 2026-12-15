// STELLATE 88: LO-RES THE TAPE STUDIO (os/app/tape.js; HI-RES's v-tape.js), as the lesson's rows on the STUDIOS card.
// The tape, close past the heads and laid flat (HI-RES's own drawing, a picture), and under it what the step is about:
// a tap on the flat tape cuts it there, or makes a loop from there, as the tool says; a piece is taken out or moved
// by its button; SPEED, FEEDBACK, WEAR and the REC head as bars; REVERSE and RECORD as buttons. The room's PLAY.
(function () {
'use strict';
const V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, K = window.S88K, U = V.U;
if (!LO || !A.tape) return;
const any = (/** @type {any} */ x) => x;
/** a value of the tape as a bar @param {string} id @param {string} cmd @param {string} label @param {any} o */
const bar = (id, cmd, label, o) => ({ wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
  LO.bar(id, x, y, w, h, Object.assign({ cmd, args: {}, tip: C.tipOf(cmd, {}), set: (/** @type {number} */ v) => C.exec(cmd, { value: v }) }, o), label, o.lit ? 'amber' : undefined) });
/** the tape laid flat, a picture; a tap on it cuts there, or makes a loop from there @param {number} k @param {boolean} live */
const flat = (k, live) => ({ h: 34, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  LO.look(() => any(V).tapeFlat(k, 'lo.tape.flat' + k, x, y, w, h, false));
  const st = A.tape.state(), tool = k ? 'loop' : st.tool;
  if (!live || !tool) return;
  const f = (/** @type {number} */ qx) => Math.max(0, Math.min(1, (qx - x) / w)), len = A.tape.strip(k).secs;
  K.region(x, y, w, h, { id: 'lo.tape.tap' + k, cursor: 'finger', cmd: tool === 'loop' ? 'tape.loop' : 'tape.cut', tip: tool === 'loop' ? 'Tap where a loop of half a second starts' : 'Tap to cut the tape there',
    click: (qx) => { if (tool === 'loop') C.exec('tape.loop', { strip: k, from: f(qx), to: Math.min(1, f(qx) + (k ? 0.58 : 0.5) / len) }); else C.exec('tape.cut', { strip: k, at: f(qx) }); } });
} });
any(LO).roomRows = Object.assign(any(LO).roomRows || {}, {
  tape: (/** @type {any} */ spec, /** @type {any} */ st, /** @type {{ B: LoBtnCell, live: boolean }} */ o) => {
    const B = o.B, live = o.live, r = A.roomTape(), t = A.tape.state(), lit = (/** @type {string} */ c) => r.controls.includes(c), rows = /** @type {any[]} */ ([]);
    rows.push({ h: 36, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.look(() => any(V).tapeHeads(x, y, w, h, false)) });
    rows.push(flat(0, live));
    if (A.tape.strip(1).on) { rows.push(flat(1, live)); const d = A.tape.drift(); if (A.tape.strip(1).loop) rows.push({ text: 'A ' + d.la.toFixed(2) + ' S · B ' + d.lb.toFixed(2) + ' S' + (d.meet ? ' · TOGETHER EVERY ' + d.meet.toFixed(1) + ' S' : ''), col: 'ink' }); }
    const tools = lit('tools') || ['cut', 'move', 'loop'].includes(t.tool);
    if (tools) rows.push({ row: ['cut', 'move', 'loop'].map(k => B('tape.tool', { tool: k }, k.toUpperCase(), null, { on: t.tool === k, disabled: !live })).concat([B('tape.fresh', {}, 'NEW', null, { disabled: !live })]) });
    const ps = A.tape.strip(0).pieces;
    if (tools && ps.length > 1 && t.tool === 'cut') rows.push({ row: ps.slice(0, 5).map((/** @type {number[]} */ p, /** @type {number} */ i) => B('tape.out', { i }, 'OUT ' + (i + 1), null, { disabled: !live })) });
    if (tools && ps.length > 1 && t.tool === 'move') rows.push({ row: ps.slice(0, 5).map((/** @type {number[]} */ p, /** @type {number} */ i) => B('tape.move', { i, to: i === ps.length - 1 ? 0 : ps.length - 1 }, (i + 1) + (i === ps.length - 1 ? ' FIRST' : ' LAST'), null, { disabled: !live })) });
    if (lit('speed') || lit('tools') || !r.controls.length) rows.push(bar('lo.tape.speed', 'tape.speed', 'SPEED', { lit: lit('speed'), get: () => A.tape.state().speed, min: A.tape.SPEED_MIN, max: A.tape.SPEED_MAX, def: 1, step: 0.05, fmt: (/** @type {number} */ v) => '× ' + v.toFixed(2), disabled: !live }));
    const btns = /** @type {any[]} */ ([]);
    if (lit('reverse') || lit('tools') || !r.controls.length) btns.push(B('tape.reverse', {}, t.rev ? 'BACKWARDS' : 'REVERSE', null, { on: t.rev, primary: lit('reverse') && !t.rev, disabled: !live }));
    if (lit('record')) btns.push(B('tape.record', {}, 'RECORD', 'rec', { primary: true, disabled: !live }));
    if (btns.length) rows.push({ row: btns });
    if (lit('gap')) rows.push(bar('lo.tape.gap', 'tape.gap', 'REC HEAD', { lit: true, get: () => A.tape.state().gap, min: A.tape.GAP_MIN, max: A.tape.GAP_MAX, def: 0.3, step: 0.01, fmt: (/** @type {number} */ v) => v.toFixed(2) + ' S', disabled: !live }));
    if (lit('feedback')) rows.push(bar('lo.tape.fb', 'tape.feedback', 'FEEDBACK', { lit: true, get: () => A.tape.state().fb, min: 0, max: A.tape.FB_MAX, def: 0, step: 0.01, fmt: (/** @type {number} */ v) => Math.round(v * 100) + '%', disabled: !live }));
    if (lit('wear')) rows.push(bar('lo.tape.wear', 'tape.wear', 'WEAR', { lit: true, get: () => A.tape.state().wear, min: 0, max: 1, def: 0, step: 0.01, fmt: (/** @type {number} */ v) => Math.round(v * 100) + '%', disabled: !live }));
    return { rows, mine: [{ cmd: 'tape.play', label: t.playing ? 'STOP' : 'PLAY', icon: t.playing ? 'stop' : 'play' }], start: '', hint: U.room.phase === 'show' || U.room.finished ? '' : r.hint, hintCol: r.ok ? 'plusDk' : 'recDk' };
  },
});
})();
