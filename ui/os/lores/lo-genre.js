// STELLATE 88: LO-RES GENRES (HI-RES's GENRE DESIGN, docs/STELLATE88.md 49; the logic os/app/design-genre.js): a card of
// MORE, in four views. GENRES: yours to open (and any genre, found by name), the one open as it stands, the seed, NEW
// SEED and HEAR IT. EDIT: a theme or the drums, or one of their variations, on a grid by touch (a tap a note, the same
// again a rest; on the drums a hit, an accent, nothing), its variations added, changed, heard alone. SONG: VARY, how
// often variations change, the genre's own form a section at a time, its rules (length, the sections it must have, no
// repeats, energy, the key change), the song the seed makes. ABOUT: year, place, tempo range, tags, notes.
(function () {
'use strict';
const G = window.S88G, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, U = V.U, K = window.S88K;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
/** a number cell with its range @param {string} cmd @param {CommandArgs} args @param {string} label @param {number} min @param {number} max @param {number} [step] @param {((v: number) => string)} [fmt] */
const N = (cmd, args, label, min, max, step = 1, fmt) => /** @type {LoCell} */ ({ num: cmd, args, label, o: { min, max, step, def: min, fmt } });
const fill = (/** @type {LoCell[]} */ row, /** @type {number} */ n) => row.concat(Array(Math.max(0, n - row.length)).fill(null).map(() => ({ draw() {} })));
const draft = () => /** @type {BandGenre | null} */ (U.design.g || null);

// ======================================================================= GENRES: open one, hear it
/** @param {Rect} r @param {LoPage} p */
function genres(r, p) {
  const b = LO.header(r, p), g = draft(), S = A.designGenreSeq;
  const q = String(U.design.gq || ''), found = A.designGenreList().filter(x => x.own || (q && x.name.includes(q))).slice(0, 12);
  /** @type {LoRows} */ const rows = [
    { row: [{ draw: (x, y, w, h) => K.textField('lo.gn.q', x, y, w, h, { cmd: 'design.genre.search', get: () => U.design.gq || '', set: v => C.exec('design.genre.search', { value: v }), allowEmpty: true, max: 24, font: 'small', elide: true, placeholder: 'FIND', title: 'FIND A GENRE', tip: C.tipOf('design.genre.search') }) },
      Object.assign(B('design.genre.blank', {}, 'NEW', 'plus'), { w: 70 })] }];
  for (let i = 0; i < found.length; i += 2) rows.push({ row: fill(found.slice(i, i + 2).map(x => B('design.genre.open', { name: x.name }, x.name, x.own ? 'star' : null, { col: 'select', on: !!g && (U.design.gsel === x.name || g.name === x.name) })), 2) });
  if (!g) { rows.push({ text: 'NONE OPEN', col: 'g5' }); LO.form('lo.gn', b, rows); return; }
  const f = A.designGenreForm();
  rows.push({ head: g.name + (U.design.gdirty ? ' · CHANGED' : '') },
    { text: [g.year ? String(g.year) : '', g.place || '', (g.bpmLo && g.bpmHi ? g.bpmLo + '-' + g.bpmHi : String(g.bpm)) + ' BPM', g.meter === '44' ? '4/4' : g.meter === '34' ? '3/4' : '12/8'].filter(Boolean).join(' · ') },
    (g.tags || []).length ? { text: (g.tags || []).join(', '), col: 'g5' } : null,
    g.notes ? { text: g.notes, col: 'g5' } : null,
    { h: 30, row: [{ draw: (x, y, w, h) => LO.num('lo.gn.seed', x, y, w, h, Object.assign(C.bind('design.genre.seed', {}), { label: 'SEED', min: 1, max: 9999, step: 1, def: 1 })) },
      B('design.genre.reseed', {}, 'NEW SEED', 'dice')] },
    { h: 30, row: [B('design.genre.hear', {}, 'HEAR IT', 'play', { primary: true }), B('design.genre.save', {}, 'SAVE', 'save')] },
    { head: 'THEMES' });
  for (let t = 0; t < 4; ++t) { const n = S.varsOf(g, t).length; rows.push({ text: S.SEQS[t] + ': ' + (n ? S.varsOf(g, t).map((_, k) => S.seqName(g, t, k + 1)).join(', ') : 'NO VARIATIONS') }); }
  rows.push({ head: 'FORM' + (f ? ' · ' + f.total + ' BARS' : '') });
  if (f) for (const s of f.secs) { const said = s.vb ? 'BY BAR' : s.vars.map((k, t) => k ? S.SEQS[t][0] + ' ' + S.seqName(g, t, k) : '').filter(Boolean).join(', '); rows.push({ text: s.role + ' ' + s.bars + (said ? ' · ' + said : ''), col: said ? 't3d' : 'ink' }); }
  LO.form('lo.gn', b, rows);
}

// ======================================================================= EDIT: a sequence by touch
/** @param {Rect} r @param {LoPage} p */
function editView(r, p) {
  const b = LO.header(r, p), g = draft(), S = A.designGenreSeq, D = A.DESIGN_GENRE;
  if (!g) { LO.form('lo.ge', b, [{ text: 'NONE OPEN', col: 'g5' }]); return; }
  const gt = U.design.gt | 0, nv = S.varsOf(g, gt).length, gv = Math.min(U.design.gv | 0, nv), a = { t: gt, v: gv }, q = gv ? S.varsOf(g, gt)[gv - 1] : null;
  /** @type {LoRows} */ const rows = [{ row: S.SEQS.map((nm, t) => B('design.genre.seq', { t, v: 0 }, nm, null, { col: 'select', on: gt === t })) }];
  const vs = [B('design.genre.seq', { t: gt, v: 0 }, 'THEME', null, { col: 'select', on: gv === 0 })].concat(S.varsOf(g, gt).map((_, k) => B('design.genre.seq', { t: gt, v: k + 1 }, S.seqName(g, gt, k + 1), null, { col: 'select', on: gv === k + 1 })));
  for (let i = 0; i < vs.length; i += 4) rows.push({ row: fill(vs.slice(i, i + 4), 4) });
  // the grid: a row a degree (HOLD the last) or a drum, a column a step
  const n = D.stepsOf(g), drum = gt === 3, text = S.seqText(g, gt, gv), base = gv ? S.seqText(g, gt, 0) : '';
  const lanes = (/** @type {string} */ t) => { /** @type {Record<string, string>} */ const o = {}; for (const m of t.matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
  // (a theme's grid seven degrees high, HIGHER and LOWER move it, and HOLD; the drums' eight lanes)
  const w0 = Math.max(0, Math.min(D.ROWS.length - 7, U.design.grow | 0)), RW = drum ? D.LANES.split('') : D.ROWS.slice(w0, w0 + 7).concat(['-']);
  const nrow = RW.length, cols = drum ? n : text.length, LW = 14, chH = 13;
  if (!drum) rows.push({ row: [B('design.genre.rows', { by: -1 }, 'HIGHER', 'up'), B('design.genre.rows', { by: 1 }, 'LOWER', 'down')] });
  const derived = !!q && q.kind !== 'EDIT';
  rows.push({ h: nrow * chH + 2, wide: true, draw: (x, y, w, h) => {
    const cw = Math.max(4, Math.floor((w - LW) / cols)), gx = x + LW, beat = n === 12 ? 3 : 4, L = drum ? lanes(text) : null, L0 = drum && gv ? lanes(base) : null;
    G.fill(gx - 1, y - 1, cols * cw + 1, nrow * chH + 1, 'ink');
    for (let rr = 0; rr < nrow; ++rr) {
      G.text(x, y + rr * chH + chH / 2, RW[rr].toUpperCase(), 'g6', 'small');
      for (let c = 0; c < cols; ++c) {
        const cx = gx + c * cw, cy = y + rr * chH;
        G.fill(cx, cy, cw - 1, chH - 1, c % beat === 0 ? 'g5' : 'g3');
        if (c && c % n === 0) G.fill(cx - 1, cy, 1, chH, 'white');
        if (drum) { const v = ((/** @type {Record<string, string>} */ (L))[D.LANES[rr]] || '')[c], v0 = L0 ? (L0[D.LANES[rr]] || '')[c] : '';
          if (v0 === 'x' || v0 === 'X') G.frame(cx, cy, cw - 1, chH - 1, 'g8');
          if (v === 'x') G.fill(cx + 2, cy + 3, cw - 5, chH - 7, derived ? 't3' : 'amber'); else if (v === 'X') G.fill(cx + 1, cy + 1, cw - 3, chH - 3, derived ? 't3' : 'white'); }
        else { const v = text[c], k = v === '-' ? nrow - 1 : RW.indexOf(v), k0 = gv && base[c] !== '-' ? RW.indexOf(base[c]) : -1;
          if (k0 === rr) G.frame(cx, cy, cw - 1, chH - 1, 'g8');
          if (k === rr) G.fill(cx, cy + (v === '-' ? chH / 2 - 2 : 1), cw - 1, v === '-' ? 4 : chH - 3, v === '-' ? 'g9' : derived ? 't3' : 'amber'); }
      }
    }
    K.region(gx, y, cols * cw, nrow * chH, { id: 'lo.ge.grid', cursor: 'finger', cmd: drum ? 'design.genre.hit' : 'design.genre.cell', tip: drum ? 'Tap: a hit, an accent, nothing' : 'Tap: a note, again a rest',
      click: (mx, my) => { const c = Math.floor((mx - gx) / cw), rr = Math.floor((my - y) / chH); if (c < 0 || c >= cols || rr < 0 || rr >= nrow) return;
        if (drum) { const was = ((lanes(S.seqText(/** @type {BandGenre} */ (draft()), 3, gv)))[D.LANES[rr]] || '')[c] || '.'; C.exec('design.genre.hit', { v: gv, lane: D.LANES[rr], step: c, value: was === 'x' ? 'X' : was === 'X' ? '.' : 'x' }); return; }
        const v = RW[rr], cur = S.seqText(/** @type {BandGenre} */ (draft()), gt, gv)[c]; C.exec('design.genre.cell', { t: gt, v: gv, step: c, value: cur === v ? '.' : v }); } });
  } });
  rows.push({ row: [B('design.genre.listen', a, 'HEAR', 'speaker'), gt < 3 && !gv ? B('design.genre.length', { t: gt }, 'BARS', null) : { draw() {} }, gv ? B('design.genre.var.remove', a, 'DELETE', 'trash') : { draw() {} }] });
  if (q) {
    rows.push({ head: S.seqName(g, gt, gv) });
    rows.push({ pick: 'design.genre.var.kind', args: a, label: 'HOW' });
    const R = S.VAR_N[q.kind];
    rows.push({ row: [R[1] > R[0] ? N('design.genre.var.n', a, 'BY', R[0], R[1]) : { draw() {} }, N('design.genre.var.w', a, 'WEIGHT', 0, 9)] });
  }
  rows.push({ head: 'ADD A VARIATION' });
  const ks = S.kindsOf(gt).map(k => B('design.genre.var.add', { t: gt, kind: k }, k, 'plus'));
  for (let i = 0; i < ks.length; i += 3) rows.push({ row: fill(ks.slice(i, i + 3), 3) });
  LO.form('lo.ge', b, rows);
}

// ======================================================================= SONG: chance, the form, the rules
/** @param {Rect} r @param {LoPage} p */
function songView(r, p) {
  const b = LO.header(r, p), g = draft(), S = A.designGenreSeq;
  if (!g) { LO.form('lo.gs', b, [{ text: 'NONE OPEN', col: 'g5' }]); return; }
  const secs = S.secsOf(g), f = A.designGenreForm();
  /** @type {LoRows} */ const rows = [
    { row: [B('help.open', { ch: 'genre', topic: 'returns' }, 'WHEN A TUNE RETURNS', 'studyNotes')] },
    { head: 'CHANCE' },
    { row: [N('design.genre.vary', {}, 'VARY', 0, 100, 5, v => v + '%'), { pick: 'design.genre.each', label: 'CHANGE' }] },
    { head: 'RULES' },
    { row: [N('design.genre.span', { f: 'lo' }, 'LEAST', 0, 512, 4, v => v ? String(v) : 'ANY'), N('design.genre.span', { f: 'hi' }, 'MOST', 0, 512, 4, v => v ? String(v) : 'ANY')] },
    { row: [{ pick: 'design.genre.curve', label: 'ENERGY' }, { pick: 'design.genre.lift', label: 'KEY' }] },
    { row: [B('design.genre.norep', {}, 'NO REPEATS', null, { col: 'select', on: !!g.norep })] },
    { text: 'ALWAYS', col: 'g5' }];
  const ms = S.ROLES.map(role => B('design.genre.must', { role }, role, null, { col: 'select', on: (g.must || []).includes(role) }));
  for (let i = 0; i < ms.length; i += 4) rows.push({ row: fill(ms.slice(i, i + 4), 4) });
  rows.push({ head: secs.length ? 'FORM' : 'FORM · ' + g.plan },
    { row: [B('design.genre.sec.add', {}, 'ADD', 'plus'), B('design.genre.sec.fill', {}, 'FROM FORM', 'scene'), B('design.genre.sec.clear', {}, 'CLEAR', null)] });
  secs.forEach((q, i) => {
    rows.push({ head: (i + 1) + ' ' + q.role });
    rows.push({ row: [{ pick: 'design.genre.sec.role', args: { i }, label: 'ROLE' }, { pick: 'design.genre.sec.bars', args: { i }, label: 'BARS' }] });
    rows.push({ row: [{ pick: 'design.genre.sec.reps', args: { i }, label: 'TIMES' }, { pick: 'design.genre.sec.keep', args: { i }, label: 'CHANCE' }] });
    rows.push({ row: [0, 1, 2, 3].map(t => ({ pick: 'design.genre.sec.use', args: { i, t }, label: S.SEQS[t][0] })) });
    rows.push({ row: [B('design.genre.sec.move', { i, by: -1 }, 'UP', 'up'), B('design.genre.sec.remove', { i }, 'DELETE', 'trash')] });
  });
  rows.push({ head: 'SONG' + (f ? ' · ' + f.total + ' BARS · ' + f.bpm + ' BPM' : '') });
  if (f) for (const s of f.secs) { const said = s.vb ? 'BY BAR' : s.vars.map((k, t) => k ? S.SEQS[t][0] + ' ' + S.seqName(g, t, k) : '').filter(Boolean).join(', '); rows.push({ text: s.role + ' ' + s.bars + (said ? ' · ' + said : ''), col: said ? 't3d' : 'ink' }); }
  if (f && f.lift) rows.push({ text: 'KEY UP ' + f.lift.by + ' AT BAR ' + (f.lift.bar + 1), col: 'amberDk' });
  LO.form('lo.gs', b, rows);
}

// ======================================================================= ABOUT: what it is
/** @param {Rect} r @param {LoPage} p */
function aboutView(r, p) {
  const b = LO.header(r, p), g = draft();
  if (!g) { LO.form('lo.ga', b, [{ text: 'NONE OPEN', col: 'g5' }]); return; }
  const bpm = (/** @type {number} */ v) => v ? String(v) : 'NONE';
  LO.form('lo.ga', b, [
    N('design.genre.year', {}, 'YEAR', -3000, 3000),
    { text: 'PLACE', col: 'g5' }, { field: 'design.genre.place', max: 32, upper: true },
    { row: [N('design.genre.range', { f: 'lo' }, 'SLOWEST', 0, 240, 1, bpm), N('design.genre.range', { f: 'hi' }, 'FASTEST', 0, 240, 1, bpm)] },
    { text: 'TAGS', col: 'g5' }, { field: 'design.genre.tags', max: 120, upper: true },
    { text: 'NOTES', col: 'g5' }, { field: 'design.genre.notes', max: 400 },
    g.notes ? { text: g.notes, col: 'g5' } : null]);
}

LO.add({ key: 'genre', name: 'GENRES', icon: 'pBand', tab: 'more', hi: null, tip: 'Your genres: make, edit, hear',
  views: [{ key: 'genres', name: 'GENRES', covers: [] }, { key: 'edit', name: 'EDIT', covers: [] }, { key: 'song', name: 'SONG', covers: [] }, { key: 'about', name: 'ABOUT', covers: [] }],
  draw(r, p) { const v = LO.viewOf('genre'); if (v === 'edit') editView(r, p); else if (v === 'song') songView(r, p); else if (v === 'about') aboutView(r, p); else genres(r, p); } });
})();
