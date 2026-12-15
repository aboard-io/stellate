// STELLATE 88: LO-RES GENRES (HI-RES's GENRE DESIGN, docs/STELLATE88.md 49; the logic os/app/design-genre.js): a card of
// MORE. A genre is a sketch song: named progressions, named themes for each chair and named drum bars, and a form whose
// sections each say which of them they play. Four views. GENRES: yours to open (and any genre, found by name), the one
// open, its seed, NEW SEED, HEAR IT and SAVE. SKETCH: the form as a row of section blocks (as wide as their bars,
// coloured by role, dim where they may be left out, the chords each plays under it; a tap picks one, a drag along moves
// it), the section picked (its role, bars, times, chance; HEAR), what it plays (PROGRESSION, the three THEMES, DRUMS:
// each a list of the genre's parts to give it, a new one, rename, delete), its progression's chords (a tap: degree,
// quality, beats), and the part it plays on its grid (a tap a note, again a rest; on the drums a hit, an accent,
// nothing). Its variations are folded under it. RULES: VARY, how often variations change, the song's length, the
// sections it must have, energy, the key change. ABOUT: year, place, tempo range, tags, notes. With nothing open, every
// view is GENRES: opening one is the next step.
(function () {
'use strict';
const G = window.S88G, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, U = V.U, K = window.S88K;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
/** a number cell with its range @param {string} cmd @param {CommandArgs} args @param {string} label @param {number} min @param {number} max @param {number} [step] @param {((v: number) => string)} [fmt] */
const N = (cmd, args, label, min, max, step = 1, fmt) => /** @type {LoCell} */ ({ num: cmd, args, label, o: { min, max, step, def: min, fmt } });
const fill = (/** @type {LoCell[]} */ row, /** @type {number} */ n) => row.concat(Array(Math.max(0, n - row.length)).fill(null).map(() => ({ draw() {} })));
const rowsOf = (/** @type {LoCell[]} */ cells, /** @type {number} */ n) => { const out = /** @type {LoRow[]} */ ([]); for (let i = 0; i < cells.length; i += n) out.push({ row: fill(cells.slice(i, i + n), n) }); return out; };
const draft = () => /** @type {BandGenre | null} */ (U.design.g || null);
const band = () => window.S88L.band();
const S = () => A.designGenreSeq, P = () => A.designGenreParts;
const CHAIRS = ['BASS', 'KEYS', 'LEAD'];
// colour says whose it is: a chair's, as its member's track (drums 0, bass 1, keys 2, lead 3); a section's, by its role
/** @type {Colour[]} */ const SEQ_COL = ['t1', 't2', 't3', 't0'];
/** @type {Record<string, Colour>} */
const ROLE_COL = { INTRO: 'g9', OUTRO: 'g9', TAG: 'g9', VERSE: 'select', CHORUS: 'amber', HEAD: 'amber', DROP: 'amber', BRIDGE: 't5', BREAK: 't5', BUILD: 't6', SOLO: 't6' };
const roleCol = (/** @type {string} */ r) => ROLE_COL[r] || 'g9';
const roleInk = (/** @type {string} */ r) => roleCol(r) === 'select' || roleCol(r) === 't5' ? 'white' : 'ink';
/** the section picked: the one SKETCH shows (none picked: the first) @param {BandGenre} g */
const secAt = g => { const n = S().secsOf(g).length, i = P().selSec(); return n ? (i >= 0 ? i : 0) : -1; };
/** a progression as its numerals @param {{ chords: { deg: number }[] }} p */
const numerals = p => p.chords.map(c => A.DESIGN_GENRE.DEGREES[c.deg] || 'I').join(' ');
/** a bar's beats in the genre's meter @param {BandGenre} g */
const bpbOf = g => band().barBeats(g.meter);
/** what section i plays (no sections: the defaults) @param {BandGenre} g @param {number} i */
const playsOf = (g, i) => band().sectionParts(g, i >= 0 ? S().secsOf(g)[i] : null);
/** the part a chair (0..2 a theme, 3 the drums) plays in section i: ANY shows the first @param {BandGenre} g @param {number} i @param {number} t */
const partOf = (g, i, t) => { const pl = playsOf(g, i); return Math.max(0, t < 3 ? pl.tunes[t] : pl.beat); };
/** the bars a section is long (0: the genre's own) @param {BandGenre} g @param {{ bars?: number, reps?: number }} q */
const barsOf = (g, q) => (q.bars || g.secbars || 8) * Math.max(1, q.reps || 1);
// the form a genre without its own plays: its plan's sections, as FROM THE FORM makes them (design-genre.js formSecs)
/** @param {BandGenre} g @returns {{ role: string, bars: number, reps: number, keep: number }[]} */
const planSecs = g => { const b = /** @type {any} */ (band()), F = (b.FORMS || {})[g.plan] || (b.FORMS || {}).SONG || [], full = g.secbars || 8, half = full === 12 ? 4 : Math.max(4, full >> 1); let last = 100;
  return F.map((/** @type {[string, number | string, number]} */ [role, len, c]) => { const keep = c > 0 ? c : c < 0 ? last : 100; last = keep; return { role, bars: len === 'F' ? full : len === 'H' ? half : len === '2F' ? full * 2 : +len, reps: 1, keep }; }); };
// the header: the views, and the genre's own UNDO and REDO while one is open
/** @param {Rect} r @param {LoPage} p */
const header = (r, p) => LO.header(r, p, /** @type {any} */ (draft() ? { actions: [{ id: 'lo.gk.undo', o: { cmd: 'design.genre.undo', icon: 'undo' } }, { id: 'lo.gk.redo', o: { cmd: 'design.genre.redo', icon: 'redo' } }] } : {}));

// ======================================================================= GENRES: open one, hear it
/** @param {Rect} r @param {LoPage} p */
function genres(r, p) {
  const b = header(r, p), g = draft();
  const q = String(U.design.gq || ''), found = A.designGenreList().filter(x => x.own || (q && x.name.includes(q))).slice(0, 12);
  /** @type {LoRows} */ const rows = [
    { row: [{ draw: (x, y, w, h) => K.textField('lo.gn.q', x, y, w, h, { cmd: 'design.genre.search', get: () => U.design.gq || '', set: v => C.exec('design.genre.search', { value: v }), allowEmpty: true, max: 24, font: 'small', elide: true, placeholder: 'FIND', title: 'FIND A GENRE', tip: C.tipOf('design.genre.search') }) },
      Object.assign(B('design.genre.blank', {}, 'NEW', 'plus'), { w: 70 })] },
    { row: [B('design.genre.fromSong', { show: true }, 'FROM THE SONG', 'pSong')] }];
  rows.push(...rowsOf(found.map(x => B('design.genre.open', { name: x.name }, x.name, x.own ? 'star' : null, { col: 'select', on: !!g && (U.design.gsel === x.name || g.name === x.name) })), 2));
  if (!g) { LO.form('lo.gn', b, rows); return; }
  rows.push({ head: g.name + (U.design.gdirty ? ' · CHANGED' : '') },
    { text: [g.year ? String(g.year) : '', g.place || '', (g.bpmLo && g.bpmHi ? g.bpmLo + '-' + g.bpmHi : String(g.bpm)) + ' BPM', band().pulse(g.meter).name].filter(Boolean).join(' · ') },
    (g.tags || []).length ? { text: (g.tags || []).join(', '), col: 'g5' } : null,
    { h: 30, row: [{ draw: (x, y, w, h) => LO.num('lo.gn.seed', x, y, w, h, Object.assign(C.bind('design.genre.seed', {}), { label: 'SEED', min: 1, max: 9999, step: 1, def: 1 })) },
      B('design.genre.reseed', {}, 'NEW SEED', 'dice')] },
    { h: 30, row: [B('design.genre.hear', {}, 'HEAR IT', 'play', { primary: true }), B('design.genre.make', {}, 'MAKE', 'pSong'), B('design.genre.save', {}, 'SAVE', 'save')] });
  LO.form('lo.gn', b, rows);
}

// ======================================================================= SKETCH: the form, a section, what it plays
const BH = 26, LH = 12, BLK = BH + LH; // (a block: its role over the chords it plays)
/** the blocks laid out in lines, as wide as their bars: as few lines as a finger's width each allows (two for most
 * forms) @param {number[]} bars @param {number} w @param {number} [lh] a line's height @returns {{ at: { x: number, y: number, w: number }[], h: number }} */
const layBlocks = (bars, w, lh = BLK) => {
  const total = bars.reduce((a, n) => a + n, 0) || 1, MINW = 40;
  const lay = (/** @type {number} */ px) => { const at = /** @type {{ x: number, y: number, w: number }[]} */ ([]); let x = 0, y = 0;
    bars.forEach(n => { const bw = Math.min(w, Math.max(MINW, Math.round(n * px))); if (x > 0 && x + bw > w) { x = 0; y += lh + 2; } at.push({ x, y, w: bw }); x += bw + 2; });
    return { at, h: bars.length ? y + lh : 0 }; };
  const lines = Math.max(2, Math.ceil(bars.length * (MINW + 2) / (w + 2)));
  for (let px = Math.min(10, 2 * w / total); px > 0.5; px *= 0.9) { const l = lay(px); if (l.h <= lines * (lh + 2)) return l; }
  return lay(0.5);
};
/** a button that opens a list (a sheet): what it is, the part it is now, a caret; a stripe in the colour of whose it is
 * @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {CommandArgs} args @param {string} label @param {string} value @param {Colour} col @param {string} tip */
const sheetBtn = (id, x, y, w, h, args, label, value, col, tip) => {
  const pr = K.isDrag(id) && !/** @type {KitDrag} */ (K.drag).moved, lw = Math.min(Math.ceil(G.tw(label, 'small')) + 6, Math.floor(w * 0.5));
  K.bevel3(x, y, w, h, pr, 'g12'); G.fill(x + 3, y + 3, K.STRIPE, h - 6, col);
  K.elide(id + '.l', x + 10, y + h / 2, lw, label, 'g5', 'small');
  K.elide(id + '.v', x + 10 + lw, y + h / 2, w - lw - 26, value, 'ink', 'small');
  G.icon('caret', x + w - 13, y + (h - 12) / 2, 'g3');
  return K.region(x, y, w, h, { id, cursor: 'finger', kind: 'pick', cmd: 'lo.sheet', args, tip, click: (mx, my, d) => { if (d && d.moved) return; C.exec('lo.sheet', args); } });
};
/** @param {Rect} r @param {LoPage} p */
function sketch(r, p) {
  const b = header(r, p), g = /** @type {BandGenre} */ (draft()), Sq = S(), Pp = P(), D = A.DESIGN_GENRE, parts = Pp.partsOf(g), secs = Sq.secsOf(g), own = secs.length > 0, i = secAt(g), pl = playsOf(g, i);
  const ghosts = own ? [] : planSecs(g), list = own ? secs : ghosts, bars = list.map(q => barsOf(g, q)), formW = b.w - K.SB() - LO.GAP, lay = layBlocks(bars, formW);
  // the form: a block a section; a tap picks it (the plan's form, ghosted: made the genre's own first), a drag along moves it
  /** @type {LoRows} */ const rows = [{ h: lay.h, wide: true, draw: (x, y) => {
    const d = K.drag, moving = own && d && /^lo\.gk\.b\d+$/.test(d.h.id) && d.moved && d.to != null ? d : null;
    list.forEach((q, k) => {
      const a = lay.at[k], bx = x + a.x, by = y + a.y, id = 'lo.gk.b' + k, col = roleCol(q.role), dim = (q.keep ?? 100) < 100 || !own, pr = K.isDrag(id) && !/** @type {KitDrag} */ (d).moved;
      if (dim) { K.bevel3(bx, by, a.w, BH, pr, 'g3'); G.frame(bx + 1, by + 1, a.w - 2, BH - 2, col); } else K.bevel3(bx, by, a.w, BH, pr, col);
      // (its role, as many letters as fit; then how many times, and its chance where it may be left out)
      const more = ((q.reps || 1) > 1 ? ' X' + q.reps : '') + (own && (q.keep ?? 100) < 100 ? ' ' + q.keep + '%' : ''), mw = more && G.tw(more, 'small') <= a.w - 26 ? Math.ceil(G.tw(more, 'small')) : 0;
      K.label(id + '.n', bx + 4, by + BH / 2, a.w - 8 - mw, LO.cut(q.role, a.w - 8 - mw), dim ? 'white' : roleInk(q.role), 'small');
      if (mw) K.label(id + '.m', bx + a.w - 4 - mw, by + BH / 2, mw, more.trim(), dim ? 'white' : roleInk(q.role), 'small', 'right');
      // (the chords it plays, under it: its progression's numerals; ANY, the dice's)
      const pk = playsOf(g, own ? k : -1).prog, pg = parts.progs[pk];
      G.fill(bx, by + BH, a.w, LH, 'well'); K.elide(id + '.c', bx + 3, by + BH + LH / 2, a.w - 6, pk === -2 ? 'ANY' : pg ? numerals(pg) : '', 'wellText', 'small');
      if (own && k === i) K.selFrame(bx, by, a.w, BLK);
      K.region(bx, by, a.w, BLK, { id, cursor: own ? 'ew' : 'finger', axis: 'x', cmd: own ? 'design.genre.sec.pick' : 'design.genre.sec.fill', cmds: own ? ['design.genre.sec.pick', 'design.genre.sec.to'] : ['design.genre.sec.fill', 'design.genre.sec.pick'], args: own ? { i: k } : {},
        tip: own ? 'Tap to pick it, drag it along to move it' : 'Tap to make this form the genre\'s own',
        move: own ? (mx, my) => { const dd = /** @type {KitDrag} */ (K.drag); let best = k, far = Infinity; lay.at.forEach((o, j) => { const dx = mx - (x + o.x + o.w / 2), dy = my - (y + o.y + BLK / 2), dist = dx * dx + 4 * dy * dy; if (dist < far) { far = dist; best = j; } }); dd.to = best; } : undefined,
        up: own ? (mx, my, dd) => { if (dd && dd.moved && dd.to != null && dd.to !== k) C.exec('design.genre.sec.to', { i: k, to: dd.to }); } : undefined,
        click: (mx, my, dd) => { if (dd && dd.moved) return; if (!own) C.exec('design.genre.sec.fill', {}); if (Sq.secsOf(/** @type {BandGenre} */ (draft())).length) C.exec('design.genre.sec.pick', { i: Math.min(k, Sq.secsOf(/** @type {BandGenre} */ (draft())).length - 1) }); } });
    });
    if (moving) { const a = lay.at[/** @type {number} */ (moving.to)], from = +moving.h.id.slice(7); G.fill(x + a.x + (/** @type {number} */ (moving.to) > from ? a.w - 1 : -2), y + a.y, 3, BLK, 'amber'); }
  } }];
  const n = secs.length;
  rows.push({ row: [B('design.genre.sec.add', {}, 'ADD', 'plus', { click: () => { C.exec('design.genre.sec.add', {}); C.exec('design.genre.sec.pick', { i: n }); } }),
    ...(own ? [B('design.genre.sec.copy', { i }, 'COPY', 'dup'), B('design.genre.sec.remove', { i }, '', 'trash', { w: 30 }), B('design.genre.hear', { i }, 'HEAR', 'play', { primary: true })] : [B('design.genre.hear', {}, 'HEAR IT', 'play', { primary: true })])] });
  // the section picked: its role, length, times and chance
  if (own) {
    const q = secs[i], a = { i }, mg = () => (K.drag ? { drag: 'lo' + K.drag.t0 } : {});
    rows.push({ head: (i + 1) + ' ' + q.role },
      { row: [{ pick: 'design.genre.sec.role', args: a, label: 'ROLE' }, { draw: (x, y, w, h) => LO.num('lo.gk.bars', x, y, w, h, { cmd: 'design.genre.sec.size', args: { i, bars: q.bars | 0 }, label: 'BARS', min: 0, max: 64, step: 1, def: 0, tip: 'Bars it plays, 0 the genre\'s own',
        fmt: v => v ? String(v) : 'FULL', get: () => (Sq.secsOf(/** @type {BandGenre} */ (draft()))[i] || { bars: 0 }).bars | 0, set: v => C.exec('design.genre.sec.size', Object.assign({ i, bars: v }, mg())) }) }] },
      { row: [{ pick: 'design.genre.sec.reps', args: a, label: 'TIMES' }, { pick: 'design.genre.sec.keep', args: a, label: 'CHANCE' }] });
  }
  // what it plays: a list of the genre's parts each (a part given it, a new one, renamed, deleted)
  const name = (/** @type {number} */ k, /** @type {{ name: string }[]} */ l) => k === -2 ? 'ANY' : (l[k] || { name: '' }).name;
  if (own) {
    const pg = parts.progs[pl.prog];
    rows.push({ head: 'WHAT IT PLAYS' },
      { draw: (x, y, w, h) => sheetBtn('lo.gk.prog', x, y, w, h, { kind: 'genreProg', i }, 'CHORDS', name(pl.prog, parts.progs) + (pg ? '  ' + numerals(pg) : ''), roleCol(secs[i].role), 'Its progression: one of the genre\'s, or a new one') },
      { row: [0, 1, 2].map(t => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => sheetBtn('lo.gk.tune' + t, x, y, w, h, { kind: 'genreTune', i, t }, CHAIRS[t], name(pl.tunes[t], parts.tunes[t]), SEQ_COL[t], 'The ' + CHAIRS[t].toLowerCase() + ' theme it plays') })) },
      { draw: (x, y, w, h) => sheetBtn('lo.gk.beat', x, y, w, h, { kind: 'genreBeat', i }, 'DRUMS', name(pl.beat, parts.beats), SEQ_COL[3], 'The drum bar it plays') });
  }
  // its progression's chords: a block a chord as long as its beats; a tap, its degree, quality and beats
  const pk = Math.max(0, pl.prog), prog = parts.progs[pk], bpb = bpbOf(g), cl = layBlocks(prog.chords.map(c => c.beats / bpb * 8).concat([4]), formW, BH);
  rows.push({ head: 'CHORDS · ' + prog.name }, { h: cl.h, wide: true, draw: (x, y) => {
    prog.chords.forEach((c, k) => { const a = cl.at[k], lab = (D.DEGREES[c.deg] || 'I') + (c.q ? ' ' + c.q : '');
      LO.btn('lo.gk.ch' + k, x + a.x, y + a.y, a.w, BH, { cmd: 'lo.sheet', args: { kind: 'genreChord', p: pk, i: k }, label: G.fit(lab, a.w - 6, 'small'), font: 'small', tip: 'Its degree, quality and beats' }); });
    const a = cl.at[prog.chords.length]; LO.btn('lo.gk.chAdd', x + a.x, y + a.y, a.w, BH, { cmd: 'design.genre.prog.chordAdd', args: { p: pk }, label: '', icon: 'plus' });
  } }, { row: [B('design.genre.prog.set', { p: pk }, 'TYPE', 'rename')] });
  // the part a chair plays here, on its grid
  const gt = Math.max(0, Math.min(3, U.design.gt | 0)), drum = gt === 3, k = partOf(g, i, gt), n0 = D.stepsOf(g), beat = n0 === 12 ? 3 : 4;
  rows.push({ head: (drum ? 'DRUMS ' + parts.beats[k].name : CHAIRS[gt] + ' ' + parts.tunes[gt][k].name) + ((drum ? pl.beat : pl.tunes[gt]) === -2 ? ' · ANY' : '') },
    { row: Sq.SEQS.map((nm, t) => B('design.genre.seq', { t, v: 0 }, nm, null, { col: SEQ_COL[t], on: gt === t, ink: 'ink' })) });
  const text = drum ? '' : parts.tunes[gt][k].text, lanes = drum ? parts.beats[k].lanes : {};
  const w0 = Math.max(0, Math.min(D.ROWS.length - 7, U.design.grow | 0)), RW = drum ? D.LANES.split('') : D.ROWS.slice(w0, w0 + 7).concat(['-']);
  const nrow = RW.length, cols = drum ? n0 : text.length, LW = 14, chH = 13;
  if (!drum) rows.push({ row: [B('design.genre.rows', { by: -1 }, 'HIGHER', 'up'), B('design.genre.rows', { by: 1 }, 'LOWER', 'down')] });
  rows.push({ h: nrow * chH + 2, wide: true, draw: (x, y, w) => {
    const cw = Math.max(4, Math.floor((w - LW) / Math.max(1, cols))), gx = x + LW;
    G.fill(gx - 1, y - 1, cols * cw + 1, nrow * chH + 1, 'ink');
    for (let rr = 0; rr < nrow; ++rr) {
      G.text(x, y + rr * chH + chH / 2, RW[rr].toUpperCase(), 'g6', 'small');
      for (let c = 0; c < cols; ++c) {
        const cx = gx + c * cw, cy = y + rr * chH;
        G.fill(cx, cy, cw - 1, chH - 1, c % beat === 0 ? 'g5' : 'g3');
        if (c && c % n0 === 0) G.fill(cx - 1, cy, 1, chH, 'white');
        if (drum) { const v = (lanes[D.LANES[rr]] || '')[c]; if (v === 'x') G.fill(cx + 2, cy + 3, cw - 5, chH - 7, SEQ_COL[3]); else if (v === 'X') G.fill(cx + 1, cy + 1, cw - 3, chH - 3, 'white'); }
        else { const v = text[c], at = v === '-' ? nrow - 1 : RW.indexOf(v); if (at === rr) G.fill(cx, cy + (v === '-' ? chH / 2 - 2 : 1), cw - 1, v === '-' ? 4 : chH - 3, v === '-' ? 'g9' : SEQ_COL[gt]); }
      }
    }
    K.region(gx, y, cols * cw, nrow * chH, { id: 'lo.gk.grid', cursor: 'finger', cmd: drum ? 'design.genre.beat.hit' : 'design.genre.tune.cell', tip: drum ? 'Tap: a hit, an accent, nothing' : 'Tap: a note, again a rest',
      click: (mx, my) => { const c = Math.floor((mx - gx) / cw), rr = Math.floor((my - y) / chH); if (c < 0 || c >= cols || rr < 0 || rr >= nrow) return;
        const P2 = Pp.partsOf(/** @type {BandGenre} */ (draft()));
        if (drum) { const was = (P2.beats[k].lanes[D.LANES[rr]] || '')[c] || '.'; C.exec('design.genre.beat.hit', { k, lane: D.LANES[rr], step: c, value: was === 'x' ? 'X' : was === 'X' ? '.' : 'x' }); return; }
        const v = RW[rr], cur = P2.tunes[gt][k].text[c]; C.exec('design.genre.tune.cell', { c: gt, k, step: c, value: cur === v ? '.' : v }); } });
  } });
  rows.push({ row: drum ? [B('design.genre.beat.set', { k }, 'TYPE', 'rename')] : [B('design.genre.tune.set', { c: gt, k }, 'TYPE', 'rename'), B('design.genre.tune.length', { c: gt, k }, C.labelOf('design.genre.tune.length', { c: gt, k }), 'steps')] });
  // its variations, the dice's variety on the parts: folded
  const gv = Math.min(U.design.gv | 0, Sq.varsOf(g, gt).length), va = { t: gt, v: gv }, vq = gv ? Sq.varsOf(g, gt)[gv - 1] : null;
  rows.push(/** @type {any} */ ({ fold: 'lo.gk.vars', head: 'VARIATIONS' }));
  if (own) rows.push({ row: [0, 1].map(t => ({ pick: 'design.genre.sec.use', args: { i, t }, label: Sq.SEQS[t] })) }, { row: [2, 3].map(t => ({ pick: 'design.genre.sec.use', args: { i, t }, label: Sq.SEQS[t] })) });
  rows.push(...rowsOf(Sq.varsOf(g, gt).map((_, v) => B('design.genre.seq', { t: gt, v: v + 1 }, Sq.seqName(g, gt, v + 1), null, { col: 'select', on: gv === v + 1 })), 4));
  if (vq) { const R = Sq.VAR_N[vq.kind];
    rows.push({ pick: 'design.genre.var.kind', args: va, label: 'HOW' }, { row: [R[1] > R[0] ? N('design.genre.var.n', va, 'BY', R[0], R[1]) : { draw() {} }, N('design.genre.var.w', va, 'WEIGHT', 0, 9)] },
      { row: [B('design.genre.listen', va, 'HEAR', 'speaker'), B('design.genre.var.remove', va, 'DELETE', 'trash')] }); }
  rows.push(...rowsOf(Sq.kindsOf(gt).map(kd => B('design.genre.var.add', { t: gt, kind: kd }, kd, 'plus')), 3));
  LO.form('lo.gk', b, rows);
}
// the lists a section's parts are given from: its default, ANY, each of the genre's; then a new one (a copy of the one it
// plays, given it), and the one it plays renamed or deleted
/** @param {string} what @param {number} i @param {number} cur @param {{ name: string }[]} l @param {number} def @param {number} playing @param {string} set @param {CommandArgs} setArgs @param {(k: number) => string} hint @param {string} kind @param {CommandArgs} kindArgs */
const partSheet = (what, i, cur, l, def, playing, set, setArgs, hint, kind, kindArgs) => {
  const it = (/** @type {string} */ label, /** @type {string} */ h, /** @type {number} */ value) => ({ label, hint: h, cmd: set, args: Object.assign({ i, value }, setArgs), on: cur === value });
  /** @type {LoItem[]} */ const items = [it('ITS OWN', l[def] ? l[def].name : '', -1), it('ANY', 'THE DICE', -2)].concat(l.map((x, k) => it(x.name, hint(k), k)));
  const one = l[playing];
  items.push({ head: what }, { label: '+ NEW', hint: 'A COPY', cmd: 'design.genre.' + kind + '.add', args: Object.assign({ sec: i }, kindArgs) });
  if (one) items.push({ label: 'RENAME ' + one.name, cmd: 'design.genre.' + kind + '.rename', args: Object.assign({}, kindArgs, kind === 'prog' ? { p: playing } : { k: playing }) },
    { label: 'DELETE ' + one.name, icon: 'trash', cmd: 'design.genre.' + kind + '.remove', args: Object.assign({}, kindArgs, kind === 'prog' ? { p: playing } : { k: playing }) });
  return items;
};
/** the section a sheet is about (none given: the one picked) @param {LoSheet} s @returns {[BandGenre, number] | null} */
const sheetSec = s => { const g = draft(); if (!g) return null; const i = s.i != null ? s.i : secAt(g); return i >= 0 && i < S().secsOf(g).length ? [g, i] : null; };
const NONE = { title: 'NO SECTION PICKED', items: [] };
LO.SHEETS.genreProg = s => { const at = sheetSec(s); if (!at) return NONE; const [g, i] = at, q = S().secsOf(g)[i], l = P().partsOf(g).progs, pl = playsOf(g, i);
  return { title: 'CHORDS OF ' + (i + 1) + ' ' + q.role, items: partSheet('THE CHORDS', i, q.prog ?? -1, l, band().sectionParts(g, Object.assign({}, q, { prog: -1 })).prog, Math.max(0, pl.prog), 'design.genre.sec.prog', {}, k => numerals(l[k]), 'prog', {}) }; };
LO.SHEETS.genreTune = s => { const at = sheetSec(s); if (!at) return NONE; const [g, i] = at, q = S().secsOf(g)[i], t = Math.max(0, Math.min(2, s.t | 0)), l = P().partsOf(g).tunes[t], pl = playsOf(g, i);
  return { title: CHAIRS[t] + ' IN ' + (i + 1) + ' ' + q.role, items: partSheet('THE THEME', i, (q.tunes || [])[t] ?? -1, l, 0, Math.max(0, pl.tunes[t]), 'design.genre.sec.tune', { c: t }, k => l[k].text.length > A.DESIGN_GENRE.stepsOf(g) ? 'TWO BARS' : '', 'tune', { c: t }) }; };
LO.SHEETS.genreBeat = s => { const at = sheetSec(s); if (!at) return NONE; const [g, i] = at, q = S().secsOf(g)[i], l = P().partsOf(g).beats, pl = playsOf(g, i);
  return { title: 'DRUMS IN ' + (i + 1) + ' ' + q.role, items: partSheet('THE DRUM BAR', i, q.beat ?? -1, l, 0, Math.max(0, pl.beat), 'design.genre.sec.beat', {}, k => Object.keys(l[k].lanes).join(''), 'beat', {}) }; };
// a chord: its degree, its quality (or the genre's own), its beats; another after it, or none
LO.SHEETS.genreChord = s => { const g = draft(), pk = s.p | 0, k = s.i | 0, pg = g ? P().partsOf(g).progs[pk] : null, c = pg ? pg.chords[k] : null; if (!g || !pg || !c) return { title: 'NO CHORD', items: [] };
  const D = A.DESIGN_GENRE, a = { p: pk, i: k }, set = (/** @type {CommandArgs} */ x, /** @type {string} */ label, /** @type {boolean} */ on) => ({ label, cmd: 'design.genre.prog.chord', args: Object.assign({}, a, x), on });
  return { title: pg.name + ' · CHORD ' + (k + 1), per: 4, items: /** @type {LoItem[]} */ ([{ head: 'DEGREE' }]).concat(D.DEGREES.map((d, j) => set({ deg: j }, d, c.deg === j)),
    [{ head: 'QUALITY' }, set({ q: '' }, 'ITS OWN', !c.q)], band().QUALITIES.map(q => set({ q }, q, c.q === q)),
    [{ head: 'BEATS' }], [1, 2, 3, 4, 6, 8, 12, 16].map(n => set({ beats: n }, String(n), Math.abs(c.beats - n) < 1e-9)),
    [{ head: 'THE CHORD' }, { label: '+ AFTER', cmd: 'design.genre.prog.chordAdd', args: { p: pk, at: k + 1 } }, { label: 'DELETE', icon: 'trash', cmd: 'design.genre.prog.chordRemove', args: a }]) }; };

// ======================================================================= RULES: chance and the song's rules
/** @param {Rect} r @param {LoPage} p */
function rulesView(r, p) {
  const b = header(r, p), g = /** @type {BandGenre} */ (draft()), Sq = S(), f = A.designGenreForm();
  /** @type {LoRows} */ const rows = [
    { row: [B('help.open', { ch: 'genre', topic: 'returns' }, 'WHEN A TUNE RETURNS', 'studyNotes')] },
    { head: 'CHANCE' },
    { row: [N('design.genre.vary', {}, 'VARY', 0, 100, 5, v => v + '%'), { pick: 'design.genre.each', label: 'CHANGE' }] },
    { head: 'RULES' + (f ? ' · ' + f.total + ' BARS' : '') },
    { row: [N('design.genre.span', { f: 'lo' }, 'LEAST', 0, 512, 4, v => v ? String(v) : 'ANY'), N('design.genre.span', { f: 'hi' }, 'MOST', 0, 512, 4, v => v ? String(v) : 'ANY')] },
    { row: [{ pick: 'design.genre.curve', label: 'ENERGY' }, { pick: 'design.genre.lift', label: 'KEY' }] },
    { row: [B('design.genre.norep', {}, 'NO REPEATS', null, { col: 'select', on: !!g.norep })] },
    { text: 'ALWAYS', col: 'g5' },
    ...rowsOf(Sq.ROLES.map(role => B('design.genre.must', { role }, role, null, { col: 'select', on: (g.must || []).includes(role) })), 4),
    { head: 'FORM · ' + (Sq.secsOf(g).length ? 'ITS OWN' : g.plan) },
    { row: [B('design.genre.sec.fill', {}, 'FROM ' + g.plan, 'scene'), B('design.genre.sec.clear', {}, 'CLEAR', 'trash')] }];
  if (f && f.lift) rows.push({ text: 'KEY UP ' + f.lift.by + ' AT BAR ' + (f.lift.bar + 1), col: 'amberDk' });
  LO.form('lo.gs', b, rows);
}

// ======================================================================= ABOUT: what it is
/** @param {Rect} r @param {LoPage} p */
function aboutView(r, p) {
  const b = header(r, p), g = /** @type {BandGenre} */ (draft());
  const bpm = (/** @type {number} */ v) => v ? String(v) : 'NONE';
  LO.form('lo.ga', b, [
    N('design.genre.year', {}, 'YEAR', -3000, 3000),
    { text: 'PLACE', col: 'g5' }, { field: 'design.genre.place', max: 32, upper: true },
    { row: [N('design.genre.range', { f: 'lo' }, 'SLOWEST', 0, 240, 1, bpm), N('design.genre.range', { f: 'hi' }, 'FASTEST', 0, 240, 1, bpm)] },
    { text: 'TAGS', col: 'g5' }, { field: 'design.genre.tags', max: 120, upper: true },
    { text: 'NOTES', col: 'g5' }, { field: 'design.genre.notes', max: 400 },
    g.notes ? { text: g.notes, col: 'g5' } : null]);
}

const SKETCH = ['sec.pick', 'sec.to', 'sec.fill', 'sec.add', 'sec.copy', 'sec.remove', 'sec.role', 'sec.size', 'sec.reps', 'sec.keep', 'sec.use', 'sec.prog', 'sec.tune', 'sec.beat', 'hear',
  'prog.add', 'prog.set', 'prog.rename', 'prog.remove', 'prog.chord', 'prog.chordAdd', 'prog.chordRemove', 'tune.add', 'tune.set', 'tune.rename', 'tune.remove', 'tune.cell', 'tune.length',
  'beat.add', 'beat.set', 'beat.rename', 'beat.remove', 'beat.hit', 'seq', 'rows', 'listen', 'var.add', 'var.remove', 'var.kind', 'var.n', 'var.w', 'undo', 'redo'];
LO.add({ key: 'genre', name: 'GENRES', icon: 'pBand', tab: 'more', hi: null, tip: 'Your genres: make, edit, hear',
  views: [{ key: 'genres', name: 'GENRES', covers: ['search', 'blank', 'open', 'seed', 'reseed', 'hear', 'save', 'undo', 'redo'].map(c => 'design.genre.' + c) },
    { key: 'sketch', name: 'SKETCH', covers: SKETCH.map(c => 'design.genre.' + c) },
    { key: 'rules', name: 'RULES', covers: ['vary', 'each', 'span', 'curve', 'lift', 'norep', 'must', 'sec.fill', 'sec.clear'].map(c => 'design.genre.' + c) },
    { key: 'about', name: 'ABOUT', covers: ['year', 'place', 'range', 'tags', 'notes'].map(c => 'design.genre.' + c) }],
  draw(r, p) { const v = LO.viewOf('genre'); if (!draft()) genres(r, p); else if (v === 'sketch') sketch(r, p); else if (v === 'rules') rulesView(r, p); else if (v === 'about') aboutView(r, p); else genres(r, p); } });
})();
