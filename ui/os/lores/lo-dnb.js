// STELLATE 88: LO-RES THE DRUM AND BASS ROOM (os/app/dnb.js; HI-RES's os/hires/pages/v-dnb.js). The room's surface as
// rows for a finger, under the step's sentence (lo-studios.js draws the lesson): the slices as buttons (a tap hears one
// and chooses it), the grid as rows of sixteen cells (a tap puts the chosen slice there), PITCH as a bar; a bass
// step's roll as eight rows (a tap a short note, a drag a long one), the reese's knobs as bars; THE SWITCH as eight
// buttons. The waveform is a picture here: its slices are the buttons.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = V.U, LO = /** @type {S88LoRes} */ (V.lo);
if (!LO || !LO.add || !A.dnb) return;
const KIND_COL = /** @type {Record<string, Colour>} */ ({ kick: 'mO', snare: 'rec', ghost: 'mP', hat: 'mB' });
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; // (flats: the bass is in F minor)

/** the break's waveform, a picture: each slice in its colour, its letter over it */
const wave = (/** @type {number} */ h) => ({ h, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
  const sl = A.dnb.slices(), pk = A.dnb.peaks(), mid = y + h / 2 + 4, amp = h / 2 - 6;
  G.fill(x, y, w, h, 'black');
  sl.forEach((s, k) => { const x0 = x + Math.round(s.at / 16 * w), x1 = x + Math.round((sl[k + 1] ? sl[k + 1].at : 16) / 16 * w);
    if (k === A.dnb.sel()) G.fill(x0, y, x1 - x0, h, 'g3');
    for (let px = x0; px < x1; ++px) { const v = (pk[Math.floor((px - x) / w * pk.length)] || 0) * amp; if (v > 0.5) G.fill(px, mid - v, 1, v * 2, KIND_COL[s.kind] || 'amber'); }
    G.fill(x0, y, 1, h, 'white'); G.text(x0 + 2, y + 6, s.name, 'white', 'small'); });
  // (a tap on a slice of the picture hears it, as on HI-RES: the buttons under it say the same)
  const kAt = (/** @type {number} */ mx) => { let k = 0; sl.forEach((s, i) => { if ((mx - x) / w * 16 >= s.at) k = i; }); return k; };
  if (U.room.phase !== 'show') K.region(x, y, w, h, { id: 'lo.dnb.wave', cursor: 'finger', cmd: 'dnb.slice', tip: 'Tap a slice to hear it alone and choose it',
    spots: () => sl.map(s => [x + (s.at + 0.5) / 16 * w, y + h / 2]), click: (/** @type {number} */ mx) => C.exec('dnb.slice', { k: kAt(mx) }) });
} });
/** the slices, four a row: a tap hears one and chooses it */
const sliceRows = (/** @type {boolean} */ full) => { const sl = A.dnb.slices(), out = [], per = full ? 4 : 8; // (beside the grid, a letter each: one row)
  for (let i = 0; i < sl.length; i += per) out.push({ h: 30, row: sl.slice(i, i + per).map((s, j) => B('dnb.slice', { k: i + j }, full ? s.name + ' ' + s.label.toUpperCase() : s.name, null, { on: A.dnb.sel() === i + j, col: KIND_COL[s.kind], tip: 'Hear ' + s.label + ' and choose it' })) });
  return out; };
/** sixteen cells of a pattern from FROM: a tap puts the chosen slice there @param {string} id @param {number} p @param {number} from @param {boolean} live */
const gridRow = (id, p, from, live) => ({ h: 30, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  const sl = A.dnb.slices(), cw = w / 16, ps = A.playStep(0), q = A.dnb.pattern(p), len = q ? q.len || 16 : 16, at = ps == null ? -1 : Math.floor(ps) % len;
  for (let i = 0; i < 16; ++i) { const s = from + i, cx = Math.round(x + i * cw), cw1 = Math.round(x + (i + 1) * cw) - cx, k = A.dnb.cell(p, s);
    G.fill(cx + 1, y, cw1 - 2, h, s === at ? 'g6' : i % 4 === 0 ? 'g3' : 'g2');
    if (k >= 0 && sl[k]) { G.fill(cx + 2, y + 3, cw1 - 4, h - 6, KIND_COL[sl[k].kind] || 'amber'); G.ctext(cx, y + h / 2, cw1, sl[k].name, 'black', 'small'); } }
  if (live) K.region(x, y, w, h, { id, cursor: 'finger', cmd: 'dnb.put', tip: 'Tap a cell to put the chosen slice there, or take it out', spots: () => [[x + cw / 2, y + h / 2]],
    click: (/** @type {number} */ mx) => C.exec('dnb.put', { s: from + K.clamp(Math.floor((mx - x) / cw), 0, 15) }) });
} });
/** a part's roll: a row a note of F minor, high on top; a tap a short note, a drag a long one */
const rollRows = (/** @type {boolean} */ live) => { const r = A.dnb.roll(); if (!r) return [];
  const RH = 22, rows = r.rows;
  return [{ h: rows.length * RH, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const lw = 30, gx = x + lw, cw = (w - lw) / 32, sn = r.t === 2 ? A.dnb.snareCells() : [], col = /** @type {Colour} */ (['paper', 'mO', 'mB', 'mG'][r.t] || 'amber'), d = A.dnb.drag();
    rows.forEach((n, i) => { const ry = y + (rows.length - 1 - i) * RH;
      K.elide('lo.dnb.l' + i, x, ry + RH / 2, lw - 3, NAMES[n % 12] + (Math.floor(n / 12) - 1), n % 12 === 5 ? 'amber' : 'g11', 'small');
      for (let s = 0; s < 32; ++s) { const cx = Math.round(gx + s * cw), cw1 = Math.round(gx + (s + 1) * cw) - cx; G.fill(cx, ry, cw1 - 1, RH - 1, sn.includes(s) ? 'recDk' : s % 4 === 0 ? 'g3' : 'g2'); } });
    for (const nt of r.q ? r.q.notes : []) { const i = rows.indexOf(nt.n); if (i >= 0) G.fill(Math.round(gx + nt.s * cw) + 1, y + (rows.length - 1 - i) * RH + 3, Math.max(2, Math.round(Math.min(nt.l || 1, 32 - nt.s) * cw) - 2), RH - 7, col); }
    if (d) { const i = rows.indexOf(d.n), s0 = Math.min(d.s, d.to); if (i >= 0) G.frame(Math.round(gx + s0 * cw), y + (rows.length - 1 - i) * RH + 2, Math.round((Math.abs(d.to - d.s) + 1) * cw), RH - 5, 'amber', 2); }
    const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ s: K.clamp(Math.floor((mx - gx) / cw), 0, 31), n: rows[K.clamp(rows.length - 1 - Math.floor((my - y) / RH), 0, rows.length - 1)] });
    if (live) K.region(gx, y, w - lw, rows.length * RH, { id: 'lo.dnb.roll', cursor: 'finger', cmd: 'dnb.note', tip: 'Tap for a short note, drag for a long one, tap a note to take it out',
      spots: () => [[gx + cw, y + (rows.length - 0.5) * RH]],
      down: (/** @type {number} */ mx, /** @type {number} */ my) => { const p = at(mx, my); A.dnb.dragTo({ s: p.s, n: p.n, to: p.s }); },
      move: (/** @type {number} */ mx) => { const dd = A.dnb.drag(); if (dd) dd.to = K.clamp(Math.floor((mx - gx) / cw), 0, 31); },
      click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ g) => { const dd = A.dnb.drag(); A.dnb.dragTo(null);
        if (dd && g && g.moved && dd.to !== dd.s) C.exec('dnb.note', { s: Math.min(dd.s, dd.to), n: dd.n, l: Math.abs(dd.to - dd.s) + 1 });
        else { const p = at(mx, my); C.exec('dnb.note', { s: p.s, n: p.n, l: 2 }); } } });
  } }]; };

/** the room's rows, under the lesson's sentence @param {any} spec */
/** @type {any} */ (LO).roomSurfaces = Object.assign(/** @type {any} */ (LO).roomSurfaces || {}, { dnb: (/** @type {any} */ spec) => {
  const ph = U.room.phase, live = ph !== 'show', v = A.dnb.view(), rows = /** @type {any[]} */ ([]);
  const mine = [{ cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }];
  if (v === 'break') { rows.push(wave(60), ...sliceRows(true)); return { rows, mine, start: '' }; }
  if (v === 'grid' || v === 'half') {
    const p = A.dnb.gridPat(), q = A.dnb.pattern(p), two = !!q && (q.len || 16) >= 32;
    rows.push({ head: v === 'half' ? 'HALF-TIME' : 'ROLLING · BAR 1' }, gridRow('lo.dnb.g0', p, 0, live));
    if (two) rows.push({ head: 'BAR 2' }, gridRow('lo.dnb.g1', p, 16, live));
    rows.push(...sliceRows(false));
    rows.push({ h: 34, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.dnb.pitch', x, y, w, h, { cmd: 'dnb.pitch', args: {}, get: () => A.dnb.pitch(), set: (/** @type {number} */ val) => C.exec('dnb.pitch', { value: val }),
      min: -12, max: 12, def: 0, step: 1, mid: true, fmt: (/** @type {number} */ val) => (val > 0 ? '+' : '') + val + ' ST', tip: C.tipOf('dnb.pitch', {}), disabled: !live }, 'PITCH', 'amber') });
    return { rows, mine, start: '', hint: live ? A.roomDnbHint() : '', hintCol: 'recDk' };
  }
  if (v === 'sub' || v === 'reese' || v === 'stab') {
    const r = A.dnb.roll(); rows.push({ head: (r ? r.name : '') + (v === 'reese' ? ' · THE SNARES IN RED' : '') }, ...rollRows(live));
    if (v === 'reese') for (const [i, kb] of /** @type {any[]} */ (spec.knobs || []).entries()) { const k = A.roomKnob(kb.module, kb.knob); if (!k) continue;
      const tr = A.roomTravel(kb, k), a = { id: k.node, name: k.param };
      rows.push({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.dnb.knob' + i, x, y, w, h, { cmd: 'design.param', args: a, get: () => Math.round(tr.at(k.value) * 100), set: (/** @type {number} */ val) => C.exec('design.param', Object.assign({ value: tr.to(val / 100) }, a)), min: 0, max: 100, def: Math.round(tr.at(k.def) * 100), step: 1, fmt: (/** @type {number} */ val) => val + '%', tip: kb.label + ': its travel, in per cent', disabled: !live }, String(kb.label).toUpperCase(), 'amber') }); }
    return { rows, mine, start: '' };
  }
  const b = A.dnb.plan(), sw = v === 'switch' && live;
  for (let i = 0; i < 8; i += 4) rows.push({ h: 34, row: b.slice(i, i + 4).map((c, j) => B('dnb.block', { i: i + j }, (c === 'H' ? 'HALF ' : 'ROLL ') + (i + j + 1), null, { on: true, col: c === 'H' ? 'mB' : 'mG', disabled: !sw })) });
  return { rows, mine, start: '', hint: live ? A.roomDnbHint() : '', hintCol: 'recDk' };
} });
})();
