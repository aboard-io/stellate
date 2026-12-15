// STELLATE 88 page: DESIGN's GENRE DESIGN (docs/STELLATE88.md section 49). A genre is a sketch song, and SKETCH shows
// it on one screen. Under the tools, the genres to open. In the middle, across the top, the genre's form as a timeline:
// a block a section, as wide as its bars, in its role's colour, dimmed by its chance (click to choose, drag to move,
// drag its right edge for its bars, + adds one), the chords each section plays under it. Below, what the section
// chosen plays: its progression (chord blocks: drag one up or down for its degree, its right edge for its beats, click
// for its quality), its three themes (bass, keys, lead: a step grid each, in the chair's colour) and its drum bar.
// Down the right, the genre's named parts: its progressions, each chair's themes, its drum bars. A click gives one to
// the section, + makes a copy of the one it plays, ready to change. A genre with no form of its own shows the form it
// plays now, outlined: the first touch makes it its own. The rest is a tab away: VARY (variations, chance, the seed),
// CAST (settings and sounds), FEEL (the cube), RULES, CODE, ABOUT.
// The logic and the commands: the core's, os/app/design-genre.js. v-design.js draws the page and calls here.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
const U = V.U;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** the genre being designed @returns {BandGenre | null} */
const draft = () => /** @type {BandGenre | null} */ (U.design.g || null);
const band = () => window.S88L.band();
const SQ = () => A.designGenreSeq, PA = () => A.designGenreParts, DG = () => A.DESIGN_GENRE;
// colour says whose (docs/HIG.md 4): a chair is its track's (the band's DRUMS, BASS, KEYS, LEAD), a section its role's,
// a progression the song's
const DRUM_COL = 't0', CHAIR_COL = ['t1', 't2', 't3'], PROG_COL = 'select';
const ROLE_COL = /** @type {Record<string, string>} */ ({ INTRO: 't4', OUTRO: 't4', TAG: 't4', BREAK: 't4', VERSE: 't5', HEAD: 't5', BRIDGE: 't6', BUILD: 't6', SOLO: 't6', CHORUS: 't7', DROP: 't7' });
const roleCol = (/** @type {string} */ r) => ROLE_COL[r] || 't5';
/** a chord as it is said: its degree, its quality where it has its own @param {{ deg: number, q?: string }} c */
const chordName = c => (DG().DEGREES[c.deg] || 'I') + (c.q ? ' ' + c.q : '');
/** a chord's length as the band plays it: in half bars @param {number} beats @param {number} bpb */
const played = (beats, bpb) => Math.max(1, Math.round(beats * 2 / bpb)) * bpb / 2;

// the form shown: the genre's own, or the form it plays now (FROM THE FORM's), each section where it starts and how
// many bars it takes (its bars, the genre's when 0, times its repeats)
/** @param {BandGenre} g */
const formOf = g => {
  const own = SQ().secsOf(g), mine = own.length > 0, full = g.secbars || 8;
  let at = 0;
  const secs = (mine ? own : PA().formSecs(g)).map(q => { const bars = (q.bars || full) * Math.max(1, q.reps || 1), s = { q, start: at, bars }; at += bars; return s; });
  return { mine, secs, total: at, full };
};
/** the genre's own form, made from the form it plays first when it has none (a section's part needs a section): the
 * section chosen */
const ensure = () => {
  const g = draft(); if (!g) return -1;
  if (!SQ().secsOf(g).length) { C.exec('design.genre.sec.fill'); C.exec('design.genre.sec.pick', { i: 0 }); }
  return Math.max(0, PA().selSec());
};

// ======================================================================= the genres to open (under the tools)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function list(x, y, w, h) {
  const q = K.panel(x, y, w, h, 'GENRES', { icon: 'pBand' }), sel = U.design.gsel || '';
  K.button('dg.new', q.x, q.y, q.w - 26, 18, { align: 'left', cmd: 'design.genre.blank', label: 'NEW', primary: true });
  K.button('dg.del', q.x + q.w - 22, q.y, 22, 18, { cmd: 'design.genre.remove', args: { name: sel }, label: '' });
  K.button('dg.fromsong', q.x, q.y + 22, q.w, 18, { align: 'left', cmd: 'design.genre.fromSong', args: { show: true }, label: 'FROM SONG', icon: 'pSong' });
  K.textField('dg.q', q.x, q.y + 44, q.w, 18, { cmd: 'design.genre.search', get: () => U.design.gq || '', set: v => C.exec('design.genre.search', { value: v }), allowEmpty: true, placeholder: 'find…', max: 24, tip: C.tipOf('design.genre.search') });
  const rows = A.designGenreList(), ly = q.y + 68, vis = Math.max(1, Math.floor((q.h - 70) / 16));
  if (!rows.length) { K.label('dg.none', q.x, ly + 8, q.w, 'NONE', 'g5', 'small'); return; }
  K.list('dg.list', q.x, ly, q.w, vis * 16, { n: rows.length, rowH: 16, sel: rows.findIndex(r => r.name === sel), cmd: 'design.genre.open',
    tip: i => C.tipOf('design.genre.open', { name: rows[i].name }),
    click: i => C.exec('design.genre.open', { name: rows[i].name }),
    draw: (i, rx, ry, rw, rh, hv, on) => {
      const row = rows[i];
      if (row.own) G.icon('star', rx + 2, ry + (rh - 12) / 2, on ? 'white' : 'amber');
      K.elide('dg.row', rx + (row.own ? 17 : 4), ry + rh / 2, rw - (row.own ? 21 : 8), row.name, on ? 'white' : 'ink', 'ui');
    } });
}


// ======================================================================= the genre being designed
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function draw(x, y, w, h) {
  const g = draft();
  if (!g) return; // (no genre open: nothing to draw; the list has NEW, HIG 8)
  // its name, where it came from; HEAR IT, SAVE, THE LIBRARY, SCRIPT, the draft's undo and redo; the views
  const from = g.parent ? '  ·  FROM ' + g.parent : '', title = g.name + (U.design.gdirty ? '  ·  CHANGED' : '') + from;
  const top = K.panel(x, y, w, 48, title, { icon: 'pBand', col: U.design.gdirty ? 'g5' : 'g3' }), f = K.flow(top.x, top.y, 4);
  K.button('dg.hear', f.take(72), top.y, 72, 18, { cmd: 'design.genre.hear', label: 'HEAR IT', primary: true });
  K.button('dg.make', f.take(44), top.y, 44, 18, { cmd: 'design.genre.make', label: 'MAKE', icon: null });
  K.button('dg.save', f.take(52), top.y, 52, 18, { cmd: 'design.genre.save', label: 'SAVE' });
  K.menuButton('dg.lib', f.take(72), top.y, 72, 18, { cmd: 'menu.genreLibrary', menuW: 300, items: () => A.designGenreLibItems() });
  K.button('dg.script', f.take(62), top.y, 62, 18, { cmd: 'design.genre.script', label: 'SCRIPT' }); // (the genre as its SPL program, in SCRIPT: spec 54)
  K.button('dg.undo', f.take(22), top.y, 22, 18, { cmd: 'design.genre.undo', label: '' });
  K.button('dg.redo', f.take(22), top.y, 22, 18, { cmd: 'design.genre.redo', label: '' });
  // (each tab as wide as its name: SKETCH first, the rest a tab away)
  const views = SQ().VIEWS, tws = views.map(v => Math.ceil(G.tw(v, 'ui')) + 10), vw = Math.min(tws.reduce((a, b) => a + b + 2, -2), top.x + top.w - f.x - 4);
  K.tabs('dg.view', top.x + top.w - vw, top.y, vw, 18, views.map((v, i) => ({ id: 'dg.view' + i, cmd: 'design.genre.view', args: { value: i }, label: v, w: tws[i], on: (U.design.gview | 0) === i })));
  const y1 = y + 54, h1 = h - 54;
  switch (U.design.gview | 0) {
    case 1: varyView(g, x, y1, w, h1); break;
    case 2: castView(g, x, y1, w, h1); break;
    case 3: feel(g, x, y1, w, h1); break;
    case 4: rulesView(g, x, y1, w, h1); break;
    case 5: codeView(g, x, y1, w, h1); break;
    case 6: aboutView(g, x, y1, w, h1); break;
    default: sketch(g, x, y1, w, h1);
  }
}

// ======================================================================= SKETCH: the form, what a section plays, the parts
const PALW = 172; // the parts' column
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function sketch(g, x, y, w, h) {
  const F = formOf(g), PT = PA().partsOf(g), si = F.mine ? Math.max(0, PA().selSec()) : -1;
  // what the section chosen plays (none chosen, the form not yet its own: what a verse plays)
  const sp = band().sectionParts(g, si >= 0 ? F.secs[si].q : { role: 'VERSE', bars: 0, reps: 1, keep: 100, use: [] }, PT);
  const mw = w - PALW - 6, fh = 100, ph = 52, dh = 30 + 8 * 9, th = Math.max(96, h - fh - ph - dh - 18), tw = Math.floor((mw - 12) / 3);
  form(g, F, si, x, y, mw, fh);
  progPanel(g, PT, sp, x, y + fh + 6, mw, ph);
  const ty = y + fh + ph + 12;
  for (let c = 0; c < 3; ++c) tunePanel(g, PT, sp, c, x + c * (tw + 6), ty, c === 2 ? mw - 2 * (tw + 6) : tw, th);
  beatPanel(g, PT, sp, x, ty + th + 6, mw, y + h - (ty + th + 6));
  palette(PT, sp, si, x + mw + 6, y, PALW, h);
}

/** the form: the section chosen's settings over the timeline, the chords under it
 * @param {BandGenre} g @param {ReturnType<typeof formOf>} F @param {number} si @param {number} x @param {number} y @param {number} w @param {number} h */
function form(g, F, si, x, y, w, h) {
  const r = K.panel(x, y, w, h, (F.mine ? 'FORM' : 'FORM  ·  ' + g.plan) + '  ·  ' + F.total + ' BARS', { icon: 'scene' });
  if (si >= 0) { // its role, bars, times and chance; HEAR it alone, COPY, DELETE
    const a = { i: si }, f = K.flow(r.x, r.y, 4), q = F.secs[si].q;
    K.pick('dg.srole', f.take(86), r.y, 86, 18, C.bind('design.genre.sec.role', a, { label: '', lw: 0 }));
    K.field('dg.sbars', f.take(92), r.y, 92, 18, { cmd: 'design.genre.sec.size', args: { i: si, bars: q.bars | 0 }, label: 'BARS', get: () => q.bars | 0, set: v => C.exec('design.genre.sec.size', { i: si, bars: v }),
      min: 0, max: 64, step: 1, def: 0, fmt: v => v ? String(v) : 'FULL', tip: C.tipOf('design.genre.sec.size', a) });
    K.pick('dg.sreps', f.take(56), r.y, 56, 18, C.bind('design.genre.sec.reps', a, { label: '', lw: 0 }));
    K.pick('dg.skeep', f.take(64), r.y, 64, 18, C.bind('design.genre.sec.keep', a, { label: '', lw: 0 }));
    const e = r.x + r.w;
    K.button('dg.shear', e - 116, r.y, 68, 18, { cmd: 'design.genre.hear', args: a, label: 'HEAR', icon: 'play' });
    K.button('dg.scopy', e - 44, r.y, 20, 18, { cmd: 'design.genre.sec.copy', args: a, label: '' });
    K.button('dg.sdel', e - 20, r.y, 20, 18, { cmd: 'design.genre.sec.remove', args: a, label: '' });
  } else K.button('dg.sfill', r.x, r.y, 104, 18, { cmd: 'design.genre.sec.fill', label: 'EDIT FORM', icon: 'scene', tip: 'Make the form it plays its own, to change' });
  // the timeline: a block a section; the + after it adds one
  const LH = 30, CH = 16, lx = r.x, ly = r.y + 22, lw = r.w - 26, bw = lw / Math.max(1, F.total), bx = (/** @type {number} */ b) => Math.round(lx + b * bw);
  G.fill(lx, ly, lw, LH, 'g3');
  F.secs.forEach((s, k) => {
    const xx = bx(s.start) + 1, ww = Math.max(4, bx(s.start + s.bars) - xx - 1), col = roleCol(s.q.role);
    V.sectionBlock(xx, ly, ww, LH, col, !F.mine, false);
    if (s.q.keep < 100) G.dither(xx + 1, ly + 3, Math.max(1, ww - 7), LH - 6, col + 'd', 'g3'); // (by chance: dimmed)
    if (k === si) { K.selFrame(xx, ly + 2, ww, LH - 4); if (F.mine && ww >= 12) { G.fill(xx + ww - 5, ly + 9, 1, LH - 18, 'white'); G.fill(xx + ww - 3, ly + 9, 1, LH - 18, 'white'); } } // (its right edge: a grip)
    if (ww < 18) return;
    const ink = F.mine ? 'ink' : 'white', reps = Math.max(1, s.q.reps || 1);
    K.elide('dg.tl.role', xx + 3, ly + 10, ww - 9, s.q.role, ink, 'small');
    K.elide('dg.tl.bars', xx + 3, ly + 20, ww - 9, (s.q.bars || F.full) + (reps > 1 ? ' X' + reps : '') + (s.q.keep < 100 ? '  ' + s.q.keep + '%' : ''), ink, 'small');
  });
  const secAt = (/** @type {number} */ mx) => F.secs.findIndex(s => mx >= bx(s.start) && mx < bx(s.start + s.bars));
  const edge = (/** @type {number} */ mx) => { const k = secAt(mx); if (k < 0) return false; const x1 = bx(F.secs[k].start + F.secs[k].bars); return mx >= x1 - clamp(Math.round((x1 - bx(F.secs[k].start)) / 3), 6, 12); };
  K.region(lx, ly, lw, LH, { id: 'dg.tl', cursor: F.mine && K.over(lx, ly, lw, LH) && edge(K.mouse.x) ? 'ew' : 'hand',
    cmds: F.mine ? ['design.genre.sec.pick', 'design.genre.sec.to', 'design.genre.sec.size'] : ['design.genre.sec.fill', 'design.genre.sec.pick'],
    tip: F.mine ? 'Click to choose, drag to move, drag the right edge to resize' : 'The form it plays now. Click a section to make the form its own',
    down: mx => { const d = /** @type {KitDrag} */ (K.drag), k = secAt(mx); d.sec = -1; if (k < 0) return;
      if (!F.mine) { ensure(); C.exec('design.genre.sec.pick', { i: k }); return; }
      C.exec('design.genre.sec.pick', { i: k }); d.sec = k; d.mode = edge(mx) ? 'size' : 'move'; d.bars0 = F.secs[k].q.bars || F.full; d.bw = bw * Math.max(1, F.secs[k].q.reps || 1); d.h.cursorDrag = d.mode === 'size' ? 'ew' : 'hand'; },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (d.sec < 0 || !d.moved) return; const key = 'tl:' + d.t0;
      if (d.mode === 'size') { const bars = clamp(d.bars0 + Math.round((mx - d.x0) / d.bw), 1, 64); if (bars !== ((SQ().secsOf(/** @type {BandGenre} */ (draft()))[d.sec] || { bars: 0 }).bars || F.full)) C.exec('design.genre.sec.size', { i: d.sec, bars, drag: key }); }
      else { const k = secAt(mx); if (k >= 0 && k !== d.sec) { C.exec('design.genre.sec.to', { i: d.sec, to: k, drag: key }); d.sec = k; } } } });
  K.button('dg.sadd', lx + lw + 4, ly + (LH - 24) / 2, 22, 24, { cmd: 'design.genre.sec.add', args: {}, label: '', primary: true, click: () => { ensure(); C.exec('design.genre.sec.add', {}); C.exec('design.genre.sec.pick', { i: SQ().secsOf(/** @type {BandGenre} */ (draft())).length - 1 }); } });
  // the chords each section plays, as the band plays them (a chord's beats to half bars), the section chosen's lit
  const cy = ly + LH + 2, PT = PA().partsOf(g), bpb = band().barBeats(g.meter);
  G.fill(lx, cy, lw, CH, 'well2'); G.clip(lx, cy, lw, CH);
  F.secs.forEach((s, k) => {
    const pi = band().sectionParts(g, s.q, PT).prog, x0 = bx(s.start), x1 = bx(s.start + s.bars);
    if (pi < 0) { V.chordBlock(x0, cy, x1 - x0, CH, 'ANY', k === si, false, false, lx, lw); return; }
    const l = PT.progs[pi].chords, len = s.bars * bpb;
    for (let beat = 0, i = 0; beat < len; i = (i + 1) % l.length) {
      const b = Math.min(played(l[i].beats, bpb), len - beat), c0 = Math.round(x0 + beat / bpb * bw), c1 = Math.round(x0 + (beat + b) / bpb * bw);
      if (c1 - c0 >= 2) V.chordBlock(c0, cy, c1 - c0, CH, chordName(l[i]), k === si, false, i % 2 === 1, lx, lw);
      beat += b;
    }
  });
  G.unclip();
  K.region(lx, cy, lw, CH, { id: 'dg.tlc', cursor: 'finger', cmds: ['design.genre.sec.pick', 'design.genre.sec.fill'], tip: 'The chords each section plays. Click to choose its section',
    click: mx => { const k = secAt(mx); if (k < 0) return; ensure(); C.exec('design.genre.sec.pick', { i: k }); } });
}

/** the section's progression: its chords as blocks, as wide as their beats
 * @param {BandGenre} g @param {BandGenreParts} PT @param {BandSectionParts} sp @param {number} x @param {number} y @param {number} w @param {number} h */
function progPanel(g, PT, sp, x, y, w, h) {
  const pi = sp.prog, p = pi >= 0 ? PT.progs[pi] : null;
  const r = K.panel(x, y, w, h, 'PROGRESSION  ·  ' + (p ? p.name : 'ANY'), { icon: 'chord' });
  if (!p) { K.label('dg.pany', r.x, r.y + 9, r.w, 'THE DICE CHOOSE ONE FOR EACH SONG', 'g5', 'small'); return; }
  const bpb = band().barBeats(g.meter), half = bpb / 2, total = p.chords.reduce((a, c) => a + played(c.beats, bpb), 0);
  const sw = r.w - 22 - 56 - 8, ppb = Math.min(sw / Math.max(1, total), 128 / bpb), CHH = r.h, D = DG();
  /** @type {{ x0: number, ww: number }[]} */ const spans = [];
  G.fill(r.x, r.y, sw, CHH, 'well2');
  let at = 0;
  p.chords.forEach((c, i) => { const x0 = Math.round(r.x + at * ppb), b = played(c.beats, bpb), ww = Math.round(r.x + (at + b) * ppb) - x0; spans.push({ x0, ww });
    V.chordBlock(x0, r.y, ww, CHH, chordName(c), K.isDrag('dg.chords') && /** @type {KitDrag} */ (K.drag).ci === i, true, i % 2 === 1, r.x, sw); at += b; });
  const chordAt = (/** @type {number} */ mx) => spans.findIndex(s => mx >= s.x0 && mx < s.x0 + s.ww);
  const ew = Math.min(sw, Math.round(at * ppb));
  // a drag up or down: its degree; its right edge: its beats, in half bars; a click: its degree, its quality, delete
  K.region(r.x, r.y, ew, CHH, { id: 'dg.chords', cursor: 'ns', cmds: ['design.genre.prog.chord', 'design.genre.prog.chordRemove'],
    tip: 'Drag up or down for the degree, the right edge for its length. Click for more',
    down: mx => { const d = /** @type {KitDrag} */ (K.drag), i = chordAt(mx); d.ci = i; if (i < 0) return;
      d.mode = mx >= spans[i].x0 + spans[i].ww - 6 ? 'len' : 'deg'; d.beats0 = played(p.chords[i].beats, bpb); d.deg0 = p.chords[i].deg; d.ppb = ppb; d.h.cursorDrag = d.mode === 'len' ? 'ew' : 'ns'; },
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (d.ci < 0 || !d.moved) return; const key = 'ch:' + d.t0, now = PA().partsOf(/** @type {BandGenre} */ (draft())).progs[pi].chords[d.ci];
      if (!now) return;
      if (d.mode === 'len') { const beats = clamp(d.beats0 + Math.round((mx - d.x0) / d.ppb / half) * half, half, 64); if (beats !== played(now.beats, bpb)) C.exec('design.genre.prog.chord', { p: pi, i: d.ci, beats, drag: key }); }
      else { const deg = clamp(d.deg0 - Math.round((my - d.y0) / 8), 0, 6); if (deg !== now.deg) C.exec('design.genre.prog.chord', { p: pi, i: d.ci, deg, drag: key }); } },
    up: (mx, my, d) => { if (!d || d.moved || d.ci < 0) return;
      const i = d.ci, ch = p.chords[i], Q = band().QUALITIES, mk = (/** @type {string} */ cmd, /** @type {CommandArgs} */ args, /** @type {string} */ label) => Object.assign(C.itemOpts(cmd, args), { cmd, args, label });
      /** @type {MenuItem[]} */
      const items = [{ sep: true, label: 'DEGREE' }, ...D.DEGREES.map((n, k) => mk('design.genre.prog.chord', { p: pi, i, deg: k }, n)),
        { sep: true, label: 'QUALITY' }, mk('design.genre.prog.chord', { p: pi, i, q: '' }, 'THE GENRE\'S'), ...Q.map(q => mk('design.genre.prog.chord', { p: pi, i, q }, q)),
        { sep: true }, mk('design.genre.prog.chordRemove', { p: pi, i }, 'DELETE')];
      const cur = items.findIndex(it => it.args && it.args.q != null && it.args.q === ch.q);
      K.openMenu('dg.chmenu', mx, my + 6, 76, items, cur, j => { const it = items[j]; if (it && it.cmd) C.exec(it.cmd, it.args); }, 3); } });
  K.button('dg.chadd', r.x + sw + 4, r.y + (CHH - 18) / 2, 22, 18, { cmd: 'design.genre.prog.chordAdd', args: { p: pi }, label: '' });
  K.button('dg.ptype', r.x + r.w - 56, r.y + (CHH - 18) / 2, 56, 18, { cmd: 'design.genre.prog.set', args: { p: pi }, label: 'TYPE', icon: null });
}

// a theme's notes, a column at a time: the row of its degree, and whether it starts there ('X') or is held on ('-')
/** @param {string} s @returns {{ row: number[], kind: string[] }} */
const notesOf = s => {
  const R = DG().ROWS, row = [], kind = []; let last = -1;
  for (const v of s) { const k = R.indexOf(v); if (k >= 0) { last = k; row.push(k); kind.push('X'); } else if (v === '-' && last >= 0) { row.push(last); kind.push('-'); } else { last = -1; row.push(-1); kind.push(''); } }
  return { row, kind };
};
// a theme painted: a press puts the note (or takes it away, pressed where it is); a drag on to the right holds it on,
// a drag from a rest rests the steps it passes
const TG = { paint: '', from: -1 };
/** a step grid of a theme: a row a degree, 9 at the top, 1 the chord's root, A to C below
 * @param {string} id @param {string} s its steps @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{ steps: number, col: string, cmd: string, put: (c: number, v: string, key: string) => void, tip: (c: number, v: string) => string, ghost?: string }} o */
function themeGrid(id, s, x, y, w, h, o) {
  const R = DG().ROWS, rows = R.length, LW = 12, ch = Math.max(5, Math.floor(h / rows)), N = notesOf(s), G0 = o.ghost ? notesOf(o.ghost) : null;
  for (let k = 0; k < rows; ++k) if (ch >= 9 || k === 1 || k === 4 || k === 8) K.elide(id + '.deg', x, y + k * ch + ch / 2, LW - 2, R[k].toUpperCase(), k === 8 ? 'ink' : 'g6', 'small');
  return K.stepGrid(id, x + LW, y, w - LW, rows * ch, { cols: s.length, rows, steps: o.steps, starts: band().pulse(draft()?.meter).starts, col: o.col, cmd: o.cmd,
    cell: (c, r) => N.row[c] === r ? N.kind[c] : '', ghost: G0 ? (c, r) => G0.row[c] === r : undefined,
    tip: (c, r) => o.tip(c, R[r]), tipAll: 'Note, drag to paint',
    down: (c, r, key) => { TG.paint = N.row[c] === r ? '.' : R[r]; TG.from = c; o.put(c, TG.paint, key); },
    drag: (c, r, key) => { if (TG.from < 0) return; if (TG.paint === '.') o.put(c, '.', key); else if (c > TG.from) o.put(c, '-', key); },
    up: () => { TG.from = -1; } });
}
/** a chair's theme in the section: its grid, one bar or two
 * @param {BandGenre} g @param {BandGenreParts} PT @param {BandSectionParts} sp @param {number} c @param {number} x @param {number} y @param {number} w @param {number} h */
function tunePanel(g, PT, sp, c, x, y, w, h) {
  const D = DG(), k = sp.tunes[c], t = k >= 0 ? PT.tunes[c][k] : null;
  const r = K.panel(x, y, w, h, D.THEMES[c] + '  ·  ' + (t ? t.name : 'ANY'), { icon: 'piano', col: CHAIR_COL[c], ink: 'ink', right: 48 });
  if (!t) { K.label('dg.tany' + c, r.x, r.y + 9, r.w, 'THE DICE CHOOSE', 'g5', 'small'); return; }
  const n = D.stepsOf(g);
  K.button('dg.tlen' + c, x + w - 46, y + 3, 42, 14, { cmd: 'design.genre.tune.length', args: { c, k }, label: t.text.length > n ? '2 BARS' : '1 BAR', icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' });
  themeGrid('dg.tune' + c, t.text, r.x, r.y, r.w, r.h, { steps: n, col: CHAIR_COL[c], cmd: 'design.genre.tune.cell',
    put: (s, v, key) => C.exec('design.genre.tune.cell', { c, k, step: s, value: v, drag: key }), tip: (s, v) => C.tipOf('design.genre.tune.cell', { c, k, step: s, value: v }) });
}
// a drum bar painted: a press a hit, again an accent, again nothing; a drag along its lane the same
const BG = { paint: 'x' };
/** a step grid of drum lanes: a row a drum
 * @param {string} id @param {Record<string, string>} lanes @param {number} n @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{ col: string, cmd: string, put: (lane: string, c: number, v: string, key: string) => void, tip: (lane: string, c: number) => string, ghost?: Record<string, string> }} o */
function drumGrid(id, lanes, n, x, y, w, h, o) {
  const D = DG(), rows = D.LANES.length, LW = 56, ch = Math.max(5, Math.floor(h / rows)), at = (/** @type {number} */ c, /** @type {number} */ r) => String(lanes[D.LANES[r]] || '')[c] || '.';
  for (let l = 0; l < rows; ++l) K.elide(id + '.lane', x, y + l * ch + ch / 2, LW - 2, D.LANE_NAMES[l], lanes[D.LANES[l]] ? 'ink' : 'g6', 'small');
  return K.stepGrid(id, x + LW, y, Math.min(w - LW, n * 36), rows * ch, { cols: n, rows, steps: n, starts: band().pulse(draft()?.meter).starts, col: o.col, cmd: o.cmd, lane: true,
    cell: (c, r) => { const v = at(c, r); return v === 'x' || v === 'X' ? v : ''; }, ghost: o.ghost ? (c, r) => /[xX]/.test(String((/** @type {Record<string, string>} */ (o.ghost))[D.LANES[r]] || '')[c] || '') : undefined,
    tip: (c, r) => o.tip(D.LANES[r], c), tipAll: 'Hit, accent, nothing',
    down: (c, r, key) => { const v = at(c, r); BG.paint = v === 'x' ? 'X' : v === 'X' ? '.' : 'x'; o.put(D.LANES[r], c, BG.paint, key); },
    drag: (c, r, key) => o.put(D.LANES[r], c, BG.paint, key) });
}
/** the section's drum bar
 * @param {BandGenre} g @param {BandGenreParts} PT @param {BandSectionParts} sp @param {number} x @param {number} y @param {number} w @param {number} h */
function beatPanel(g, PT, sp, x, y, w, h) {
  const k = sp.beat, b = k >= 0 ? PT.beats[k] : null;
  const r = K.panel(x, y, w, h, 'DRUMS  ·  ' + (b ? b.name : 'ANY'), { icon: 'mDRUMS', col: DRUM_COL, ink: 'ink' });
  if (!b) { K.label('dg.bany', r.x, r.y + 9, r.w, 'THE DICE CHOOSE ONE FOR EACH SECTION', 'g5', 'small'); return; }
  drumGrid('dg.beat', b.lanes, DG().stepsOf(g), r.x, r.y, r.w, r.h, { col: DRUM_COL, cmd: 'design.genre.beat.hit',
    put: (lane, c, v, key) => C.exec('design.genre.beat.hit', { k, lane, step: c, value: v, drag: key }), tip: (lane, c) => C.tipOf('design.genre.beat.hit', { k, lane, step: c, value: 'x' }) });
}

// ---- the parts, down the right: each kind a caption (RENAME, DELETE and + for the one the section plays) and a list
// of them, each its name and its picture, ANY last; a click gives the section that one
/** a progression in small: a bar a chord, as wide as its beats, as tall as its degree
 * @param {BandGenreParts['progs'][number]} p @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col */
const progPic = (p, x, y, w, h, col) => { const total = p.chords.reduce((a, c) => a + c.beats, 0) || 1; let at = 0;
  for (const c of p.chords) { const x0 = Math.round(x + at / total * w), x1 = Math.round(x + (at + c.beats) / total * w), bh = Math.max(1, Math.round((c.deg + 1) / 7 * h)); G.fill(x0, y + h - bh, Math.max(1, x1 - x0 - 1), bh, col); at += c.beats; } };
/** a theme in small: its notes, high to low @param {{ text: string }} t @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col */
const tunePic = (t, x, y, w, h, col) => { const N = notesOf(t.text), n = N.row.length || 1, R = DG().ROWS.length;
  N.row.forEach((r, i) => { if (r >= 0) G.fill(Math.round(x + i * w / n), Math.round(y + r * (h - 2) / (R - 1)), Math.max(1, Math.ceil(w / n)), 2, col); }); };
/** a drum bar in small: a line a drum, its hits @param {{ lanes: Record<string, string> }} b @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col */
const beatPic = (b, x, y, w, h, col) => { const L = DG().LANES; for (let l = 0; l < L.length; ++l) { const s = String(b.lanes[L[l]] || ''), n = s.length || 1;
  for (let i = 0; i < s.length; ++i) if (s[i] === 'x' || s[i] === 'X') G.fill(Math.round(x + i * w / n), Math.round(y + l * (h - 1) / (L.length - 1)), Math.max(1, Math.floor(w / n)), 1, col); } };
/** @param {BandGenreParts} PT @param {BandSectionParts} sp @param {number} si @param {number} x @param {number} y @param {number} w @param {number} h */
function palette(PT, sp, si, x, y, w, h) {
  const r = K.panel(x, y, w, h, 'PARTS', { icon: 'pPattern' }), D = DG(), RH = 14, CAP = 22, GAP = 4;
  /** @type {{ id: string, name: string, col: string, list: { name: string }[], cur: number, pic: (p: any, x: number, y: number, w: number, h: number, col: string) => void, set: string, sa: CommandArgs, add: string, aa: CommandArgs, ren: string, del: string, ka: (k: number) => CommandArgs }[]} */
  const groups = [
    { id: 'prog', name: 'PROGRESSIONS', col: PROG_COL, list: PT.progs, cur: sp.prog, pic: progPic, set: 'design.genre.sec.prog', sa: {}, add: 'design.genre.prog.add', aa: {}, ren: 'design.genre.prog.rename', del: 'design.genre.prog.remove', ka: k => ({ p: k }) },
    ...[0, 1, 2].map(c => ({ id: 'tune' + c, name: D.THEMES[c], col: CHAIR_COL[c], list: PT.tunes[c], cur: sp.tunes[c], pic: tunePic, set: 'design.genre.sec.tune', sa: { c }, add: 'design.genre.tune.add', aa: { c }, ren: 'design.genre.tune.rename', del: 'design.genre.tune.remove', ka: (/** @type {number} */ k) => ({ c, k }) })),
    { id: 'beat', name: 'DRUMS', col: DRUM_COL, list: PT.beats, cur: sp.beat, pic: beatPic, set: 'design.genre.sec.beat', sa: {}, add: 'design.genre.beat.add', aa: {}, ren: 'design.genre.beat.rename', del: 'design.genre.beat.remove', ka: k => ({ k }) },
  ];
  // the rows each list shows: two at least, the rest shared out among those with more
  const rows = groups.map(q => Math.min(q.list.length + 1, 2));
  let left = Math.floor((r.h - groups.length * (CAP + GAP + 1) + GAP) / RH) - rows.reduce((a, b) => a + b, 0);
  for (let more = true; more && left > 0;) { more = false; groups.forEach((q, i) => { if (left > 0 && rows[i] < q.list.length + 1) { rows[i]++; left--; more = true; } }); }
  let yy = r.y;
  const sec = Math.max(0, si), e = r.x + r.w;
  groups.forEach((q, gi) => {
    const k = Math.max(0, q.cur), n = q.list.length + 1, lh = rows[gi] * RH + 1, pc = q.col === PROG_COL ? 'select' : q.col + 'd';
    G.fill(r.x, yy, K.STRIPE, 18, q.col);
    K.label('dg.pal.' + q.id + '.l', r.x + K.STRIPE + 4, yy + 9, r.w - 72 - K.STRIPE, q.name, 'ink', 'ui');
    K.button('dg.pal.' + q.id + '.ren', e - 64, yy, 20, 18, { cmd: q.ren, args: q.ka(k), label: '' });
    K.button('dg.pal.' + q.id + '.del', e - 42, yy, 20, 18, { cmd: q.del, args: q.ka(k), label: '' });
    K.button('dg.pal.' + q.id + '.add', e - 20, yy, 20, 18, { cmd: q.add, args: q.aa, label: '', click: () => { const s = ensure(); if (s >= 0) C.exec(q.add, Object.assign({}, q.aa, { sec: s })); } });
    yy += CAP;
    const value = (/** @type {number} */ i) => i === n - 1 ? -2 : i;
    K.list('dg.pal.' + q.id, r.x, yy, r.w, lh, { n, rowH: RH, sel: q.cur === -2 ? n - 1 : q.cur, cmd: q.set, cmds: [q.set, q.ren, 'design.genre.sec.fill'],
      tip: i => C.tipOf(q.set, Object.assign({ i: sec, value: value(i) }, q.sa)),
      click: i => { const s = ensure(); if (s >= 0) C.exec(q.set, Object.assign({ i: s, value: value(i) }, q.sa)); },
      dbl: i => { if (i < n - 1) C.exec(q.ren, q.ka(i)); },
      draw: (i, rx, ry, rw, rh, hv, on) => {
        if (i === n - 1) { G.icon('dice', rx + 3, ry + 1, on ? 'white' : 'g5'); K.elide('dg.pal.any', rx + 18, ry + rh / 2, rw - 22, 'ANY', on ? 'white' : 'g5', 'small'); return; }
        K.elide('dg.pal.name', rx + 4, ry + rh / 2, rw - 52, q.list[i].name, on ? 'white' : 'ink', 'ui');
        q.pic(q.list[i], rx + rw - 44, ry + 2, 40, rh - 4, on ? 'white' : pc); } });
    yy += lh + GAP + 1;
  });
}

// ======================================================================= VARY: variations, chance and the seed
const LISTW = 176; // the list's width
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function varyView(g, x, y, w, h) {
  const S = SQ(), D = DG(), gt = U.design.gt | 0, gv = Math.min(U.design.gv | 0, S.varsOf(g, gt).length);
  // chance and the seed, across the top
  const R = K.panel(x, y, w, 48, 'CHANCE', { icon: 'dice' }), f = K.flow(R.x, R.y, 8);
  K.slider('dg.vary', f.take(200), R.y, 200, 18, C.bind('design.genre.vary', {}, { label: 'VARY', vw: 36, min: 0, max: 100, step: 1, fmt: (/** @type {number} */ v) => Math.round(v) + '%' }));
  K.field('dg.seed', f.take(116), R.y, 116, 18, Object.assign(C.bind('design.genre.seed', {}), { label: 'SEED', min: 1, max: 9999, step: 1, def: 1 }));
  K.button('dg.reseed', f.take(100), R.y, 100, 18, { cmd: 'design.genre.reseed', label: 'NEW SEED', icon: 'dice' });
  const sf = A.designGenreForm(); // (the song this seed makes, as long and as fast)
  if (sf) K.label('dg.song', f.x + 8, R.y + 9, R.x + R.w - f.x - 8, sf.total + ' BARS  ·  ' + sf.bpm + ' BPM', 'g5', 'small');
  // the list: each theme, its variations under it, + to add one
  const ly = y + 54, lh = h - 54, L = K.panel(x, ly, LISTW, lh, 'SEQUENCES', { icon: 'piano' });
  let yy = L.y;
  for (let t = 0; t < 4; ++t) {
    const vs = S.varsOf(g, t);
    if (yy + 18 > L.y + L.h) break;
    G.fill(L.x, yy, K.STRIPE, 18, t === 3 ? DRUM_COL : CHAIR_COL[t]);
    K.button('dg.sq' + t + '.0', L.x + K.STRIPE + 2, yy, L.w - 26 - K.STRIPE, 18, { cmd: 'design.genre.seq', args: { t, v: 0 }, label: S.SEQS[t], icon: null, on: gt === t && gv === 0 });
    K.menuButton('dg.add' + t, L.x + L.w - 22, yy, 22, 18, { cmd: 'menu.genreVar', args: { t }, icon: 'plus', label: '', menuW: 150,
      items: () => S.kindsOf(t).map(k => ({ cmd: 'design.genre.var.add', args: { t, kind: k } })) });
    yy += 20;
    vs.forEach((q, k) => {
      if (yy + 18 > L.y + L.h) return;
      const wt = q.w == null ? 1 : q.w;
      K.button('dg.sq' + t + '.' + (k + 1), L.x + 12, yy, L.w - 12, 18, { cmd: 'design.genre.seq', args: { t, v: k + 1 }, label: S.seqName(g, t, k + 1) + (wt ? '' : '  (OFF)'), icon: null, on: gt === t && gv === k + 1, font: 'small' });
      yy += 20;
    });
    yy += 4;
  }
  // the one open: what it is (a variation's kind, amount, weight), what the section chosen plays of it, its grid
  const ex = x + LISTW + 6, ew = w - LISTW - 6, isVar = gv > 0, q = isVar ? S.varsOf(g, gt)[gv - 1] : null, col = gt === 3 ? DRUM_COL : CHAIR_COL[gt];
  const P = K.panel(ex, ly, ew, lh, S.SEQS[gt] + (isVar ? '  ·  ' + S.seqName(g, gt, gv) : ''), { icon: gt === 3 ? 'mDRUMS' : 'piano', col, ink: 'ink' });
  const a = { t: gt, v: gv }, e = K.flow(P.x, P.y, 4);
  if (isVar && q) {
    K.pick('dg.vkind', e.take(90), P.y, 90, 18, C.bind('design.genre.var.kind', a, { label: '', lw: 0 }));
    const N = S.VAR_N[q.kind];
    if (N[1] > N[0]) K.slider('dg.vn', e.take(118), P.y, 118, 18, C.bind('design.genre.var.n', a, { label: 'BY', vw: 22, min: N[0], max: N[1], step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) }));
    K.slider('dg.vw', e.take(126), P.y, 126, 18, C.bind('design.genre.var.w', a, { label: 'WEIGHT', vw: 14, min: 0, max: 9, step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) }));
    K.button('dg.vdel', e.take(22), P.y, 22, 18, { cmd: 'design.genre.var.remove', args: a, label: '' });
  } else if (gt < 3) K.button('dg.type', e.take(56), P.y, 56, 18, { cmd: 'design.genre.type', args: { t: gt }, label: 'TEXT', icon: null });
  else K.button('dg.dtype', e.take(56), P.y, 56, 18, { cmd: 'design.genre.drums', label: 'TEXT', icon: null });
  K.button('dg.listen', P.x + P.w - 22, P.y, 22, 18, { cmd: 'design.genre.listen', args: a, label: '', icon: 'speaker' });
  const si = PA().selSec(), secs = S.secsOf(g);
  if (si >= 0 && P.x + P.w - 26 - 150 >= e.x) K.pick('dg.suse', P.x + P.w - 26 - 150, P.y, 150, 18, C.bind('design.genre.sec.use', { i: si, t: gt }, { label: 'IN ' + secs[si].role, menuW: 120 }));
  const gy = P.y + 24, gh = P.h - 24, n = D.stepsOf(g), derived = isVar && !!q && q.kind !== 'EDIT', ink = derived ? col + 'd' : col;
  if (gt === 3) { // the drums (or a variation of them): a click a hit, again an accent, again nothing
    const lanes = (/** @type {string} */ t) => { /** @type {Record<string, string>} */ const o = {}; for (const m of t.matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
    drumGrid('dg.dbig', lanes(S.seqText(g, 3, gv)), n, P.x, gy, P.w, gh, { col: ink, cmd: 'design.genre.hit', ghost: isVar ? lanes(S.seqText(g, 3, 0)) : undefined,
      put: (lane, c, v) => C.exec('design.genre.hit', { v: gv, lane, step: c, value: v }), tip: (lane, c) => C.tipOf('design.genre.hit', { v: gv, lane, step: c, value: 'x' }) });
    return;
  }
  // a theme (or a variation of it), its theme's notes outlined under a variation
  themeGrid('dg.big', S.seqText(g, gt, gv), P.x, gy, P.w, gh, { steps: n, col: ink, cmd: 'design.genre.cell', ghost: isVar ? S.seqText(g, gt, 0) : undefined,
    put: (c, v) => C.exec('design.genre.cell', { t: gt, v: gv, step: c, value: v }), tip: (c, v) => C.tipOf('design.genre.cell', { t: gt, v: gv, step: c, value: v }) });
}

// ======================================================================= CAST: the settings and the sounds
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function castView(g, x, y, w, h) {
  const D = DG(), RH = K.ROW, half = Math.floor((w - 8) / 2);
  const nums = Object.keys(D.NUMS), r = K.panel(x, y, half, Math.min(h, 30 + (nums.length + D.CHOICES.length) * RH), 'SETTINGS', { icon: 'pSong' });
  nums.forEach((f, i) => { const q = D.NUMS[f]; // (TEMPO and SWING as numbers: on FEEL they are where the point is)
    K.slider('dg.num.' + f, r.x, r.y + i * RH, r.w, 18, C.bind('design.genre.num', { f }, { label: q.label, lw: 66, vw: 40, min: q.min, max: q.max, step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) })); });
  D.CHOICES.forEach((q, i) => K.pick('dg.pick.' + q.f, r.x, r.y + (nums.length + i) * RH, r.w, 18, C.bind('design.genre.pick', { f: q.f }, { label: q.label, lw: 66 })));
  const s = K.panel(x + half + 8, y, w - half - 8, 30 + 4 * RH, 'SOUNDS', { icon: 'pSound' });
  for (let m = 0; m < 4; ++m) {
    if (D.soundsOf(m).length) K.pick('dg.snd' + m, s.x, s.y + m * RH, s.w, 18, C.bind('design.genre.sound', { m }, { label: D.MEMBERS[m], lw: 66, short: (/** @type {number} */ v) => String(D.soundsOf(m)[v] || '').replace(/^[A-Z0-9]+:/, '') }));
    else K.label('dg.snd' + m, s.x, s.y + m * RH + 9, s.w, D.MEMBERS[m] + ': ' + String((g.sounds || [])[m] || ''), 'g5', 'small');
  }
}

// ======================================================================= FEEL: the genre as a cube
/** FEEL, the genre cube (docs/HIG.md 13): TEMPO across, SWING up, DENSITY deep; the point is this genre (a drag sets its
 * tempo and swing, and along DENSITY thins or fills its own drum bar a hit at a time); the factory's genres are its
 * marks, the only places a set list stands on (a click on one adds it after the chosen place, a double-click on a place
 * takes it off, a place dragged goes from genre to genre); the set list is a path of the song's PATHS library (WANDER
 * walks one, REC and RETRACE take the genres the point passed); the genre's tradition through the years a second path
 * @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function feel(g, x, y, w, h) {
  const GC = A.designGenreCube, all = GC.places(), hits = GC.density(g), lib = A.pathLib(), li = lib.findIndex(p => p.name === U.design.gset), set = li >= 0 ? lib[li] : null;
  const r = K.panel(x, y, w, h, 'FEEL · ' + hits + ' HITS A BAR', { icon: 'cube16' });
  const fam = String(g.tradition || g.family || ''), kin = all.filter(p => fam && p.fam === fam && p.year).sort((a, b) => a.year - b.year);
  /** the genre standing at a place of the cube (a mark's own place: that genre) @param {number[]} at */
  const genreAt = at => all.reduce((b, p) => { const q = GC.cubeAt(p), d = Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]); return d < b.d ? { p, d } : b; }, { p: all[0], d: Infinity }).p;
  // the set list edited: each change one undo step, the whole list written again (paths.save); none yet, the first click makes it
  const list = set ? set.places.map(q => genreAt([q.x, q.y, q.z])) : [];
  // the marks: the set list's genres, the tradition's, and genres spread through the cube (each the farthest from those
  // shown), 40 in all: 516 stones of 7 px in a panel of 250 are a grey wall, and the nearest crowd the point's handle.
  // None by the point itself (the genre it was opened from stands there); the hover names the nearest genre anywhere
  const here = GC.cubeAt({ bpm: g.bpm, swing: g.swing, dens: hits }), d3 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const shown = list.concat(kin.filter(p => !list.includes(p))), seen = shown.map(p => GC.cubeAt(p)).concat([here]), rest = all.filter(p => !shown.includes(p) && d3(GC.cubeAt(p), here) > 12);
  const gap = rest.map(p => Math.min(...seen.map(q => d3(GC.cubeAt(p), q))));
  while (shown.length < 40 && rest.length) { let b = 0; gap.forEach((v, i) => { if (v > gap[b]) b = i; }); const p = rest.splice(b, 1)[0], q = GC.cubeAt(p); gap.splice(b, 1); shown.push(p); gap.forEach((v, i) => { gap[i] = Math.min(v, d3(GC.cubeAt(rest[i]), q)); }); }
  const marks = shown.map(p => ({ name: p.name, at: GC.cubeAt(p) }));
  /** @param {GenrePlace[]} l @param {string} [mg] */
  const save = (l, mg) => { if (!l.length) { if (li >= 0) C.exec('paths.delete', { i: li }); U.design.gset = ''; return; }
    let name = set ? set.name : 'SET LIST', k = 1; if (!set) while (lib.some(p => p.name === name)) name = 'SET LIST ' + ++k;
    const places = l.map((p, i) => { const [px, py, pz] = GC.cubeAt(p); return { x: Math.round(px), y: Math.round(py), z: Math.round(pz), time: i ? Math.round(32 * 60000 / Math.max(40, l[i - 1].bpm)) : 0, smooth: 1 }; });
    C.exec('paths.save', { name, places, loop: -1 }, mg ? { merge: mg } : {}); U.design.gset = name; };
  /** @type {CubePathEdit} */
  const pe = { cmds: ['paths.save', 'paths.save', 'paths.save'],
    add: (i, p, mg) => save(list.slice(0, i).concat([genreAt(p)], list.slice(i)), mg),
    move: (i, p, mg) => { const l = list.slice(); l[i] = genreAt(p); if (l[i] !== list[i]) save(l, mg); },
    del: i => save(list.filter((_, k) => k !== i)),
    order: (i, to, mg) => { const l = list.slice(), [q] = l.splice(i, 1); l.splice(to, 0, q); save(l, mg); } };
  const N = A.DESIGN_GENRE.NUMS, num = (/** @type {string} */ f) => Object.assign(C.bind('design.genre.num', { f }), { min: /** @type {any} */ (N)[f].min, max: /** @type {any} */ (N)[f].max, step: 1 });
  K.cube('dg.feel', r.x, r.y, r.w, r.h, { dims: [5, 4, 5], axes: ['TEMPO', 'SWING', 'DENSITY'], views: ['wire', 'ribbon'], lattice: 'marks', marks,
    paths: [{ places: set ? set.places : [], name: set ? set.name : 'SET LIST' }].concat(kin.length > 1 ? [{ places: kin.map((p, i) => { const [px, py, pz] = GC.cubeAt(p); return { x: px, y: py, z: pz, time: i ? (p.year - kin[i - 1].year) * 100 : 0 }; }), name: fam }] : []),
    edit: 0, pathEdit: pe, wander: { cmd: 'design.genre.wander' }, record: { cmd: 'design.genre.record' },
    read: (px, py, pz) => ({ label: genreAt([px, py, pz]).name }),
    point: [num('bpm'), num('swing'), Object.assign(C.bind('design.genre.density'), { min: 0, max: GC.D16, step: 1 })],
    fmt: [v => Math.round(N.bpm.min + v / 127 * (N.bpm.max - N.bpm.min)) + ' BPM', v => 'SWING ' + Math.round(N.swing.min + v / 127 * (N.swing.max - N.swing.min)), v => Math.round(v / 127 * GC.D16) + ' HITS'] });
}

// ======================================================================= RULES: what every song keeps to
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function rulesView(g, x, y, w, h) {
  const S = SQ(), R = K.panel(x, y, w, 144, 'RULES', { icon: 'scene' }), cw = Math.floor((R.w - 12) / 3);
  K.pick('dg.each', R.x, R.y, cw, 18, C.bind('design.genre.each', {}, { label: 'CHANGE', lw: 54 }));
  K.pick('dg.curve', R.x + cw + 6, R.y, cw, 18, C.bind('design.genre.curve', {}, { label: 'ENERGY', lw: 54 }));
  K.pick('dg.lift', R.x + 2 * (cw + 6), R.y, cw, 18, C.bind('design.genre.lift', {}, { label: 'KEY', lw: 34 }));
  const bars = (/** @type {number} */ v) => v ? v + ' BARS' : 'ANY';
  K.field('dg.blo', R.x, R.y + 24, cw, 18, Object.assign(C.bind('design.genre.span', { f: 'lo' }), { label: 'LEAST', lw: 54, min: 0, max: 512, step: 4, def: 0, fmt: bars }));
  K.field('dg.bhi', R.x + cw + 6, R.y + 24, cw, 18, Object.assign(C.bind('design.genre.span', { f: 'hi' }), { label: 'MOST', lw: 54, min: 0, max: 512, step: 4, def: 0, fmt: bars }));
  K.button('dg.norep', R.x + 2 * (cw + 6), R.y + 24, cw, 18, { cmd: 'design.genre.norep', label: 'NO REPEATS', icon: null, on: !!g.norep });
  K.label('dg.mustl', R.x, R.y + 57, 60, 'ALWAYS', 'g5', 'small');
  const mw = Math.floor((R.w - 64) / 6);
  S.ROLES.forEach((role, i) => K.button('dg.must' + i, R.x + 64 + (i % 6) * mw, R.y + 48 + Math.floor(i / 6) * 22, mw - 3, 18, { cmd: 'design.genre.must', args: { role }, label: role, icon: null, font: 'small', on: (g.must || []).includes(role) }));
  const half = Math.floor((R.w - 6) / 2);
  K.pick('dg.tuning', R.x, R.y + 92, half, 18, C.bind('design.genre.tuning', {}, { label: 'TUNING', lw: 54 }));
  K.pick('dg.practice', R.x + half + 6, R.y + 92, half, 18, C.bind('design.genre.practice', {}, { label: 'ENSEMBLE', lw: 66 }));
  // the song the seed makes: each section's energy, its length
  const f = A.designGenreForm(), E = K.panel(x, y + 150, w, h - 150, f ? 'ENERGY  ·  ' + f.total + ' BARS' : 'ENERGY', { icon: 'pSong' });
  if (!f || !f.total) return;
  const bw = E.w / f.total, bh = E.h - 16;
  for (const s of f.secs) {
    const sx = E.x + s.start * bw, sw = Math.max(1, s.bars * bw - 1), lh = Math.round(bh * Math.max(0, Math.min(100, s.level)) / 100);
    G.fill(sx, E.y + bh - lh, sw, lh, s.role === 'CHORUS' || s.role === 'DROP' || s.role === 'HEAD' ? 'amber' : 'g7');
    if (sw > 26) K.elide('dg.e.role', sx + 2, E.y + bh + 7, sw - 3, s.role, 'g6', 'small');
  }
  if (f.lift) G.fill(E.x + f.lift.bar * bw, E.y, 1, bh, 'white');
}

// ======================================================================= CODE: the rules as SPL
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function codeView(g, x, y, w, h) {
  const form = g.code ? A.designGenreForm() : null;
  const st = g.code ? A.designGenreCodeState() : { players: [], busy: false, error: '', line: 0, out: [] };
  const field = V.splField('genre', g.code || '', st);
  const P = K.panel(x, y, w, h, 'CODE' + (!field.current ? '  ·  EDITED' : st.busy ? '  ·  RUNNING' : form ? '  ·  ' + form.total + ' BARS' : ''), { icon: 'shText' });
  K.button('dg.cex', P.x, P.y, 74, 18, { cmd: 'design.genre.codeExample', label: 'EXAMPLE' });
  K.button('dg.chear', P.x + 78, P.y, 72, 18, { cmd: 'design.genre.hear', label: 'HEAR IT', primary: true });
  K.button('dg.river', P.x + 154, P.y, 106, 18, { cmd: 'design.genre.codeExample', args: { river: true }, label: 'RIVER FORM', icon: 'pSong', tip: 'Open a 96-bar form with a delayed entrance and a returning melody' });
  K.button('dg.returns', P.x + P.w - 94, P.y, 94, 18, { cmd: 'help.open', args: { ch: 'genre', topic: 'returns' },
    label: 'RETURNS', icon: 'studyNotes', tip: 'Compare the return of a tune in Mozart, Beethoven and River Form' });
  if (field.current && st.players.length && P.w > 400) K.elide('dg.players', P.x + 270, P.y + 9, P.w - 372, '+ ' + st.players.map(p => p.name).join('  + '), 'ink', 'small');
  const msg = field.message || (field.current && st.out.length ? st.out[st.out.length - 1] : '');
  const eh = P.h - 24 - (msg ? 18 : 0);
  field.draw(P.x, P.y + 24, P.w, eh);
  if (msg) K.elide('dg.cmsg', P.x, P.y + 24 + eh + 9, P.w, msg, field.message ? 'rec' : 'g5', 'small');
}

// ======================================================================= ABOUT: what it is, when and where
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function aboutView(g, x, y, w, h) {
  const P = K.panel(x, y, Math.min(w, 520), h, 'ABOUT', { icon: 'pBand' }), LW = 70, fw = P.w;
  K.field('dg.year', P.x, P.y, 160, 18, Object.assign(C.bind('design.genre.year', {}), { label: 'YEAR', lw: LW, min: -3000, max: 3000, step: 1, def: 2000 }));
  K.textField('dg.place', P.x + LW, P.y + 24, fw - LW, 18, Object.assign(C.bind('design.genre.place', {}), { max: 32, allowEmpty: true }));
  K.label('dg.placel', P.x, P.y + 33, LW - 4, 'PLACE', 'ink', 'ui');
  K.field('dg.lo', P.x, P.y + 48, 160, 18, Object.assign(C.bind('design.genre.range', { f: 'lo' }), { label: 'SLOWEST', lw: LW, min: 0, max: 240, step: 1, def: 0, fmt: (/** @type {number} */ v) => v ? v + ' BPM' : 'NONE' }));
  K.field('dg.hi', P.x + 170, P.y + 48, 160, 18, Object.assign(C.bind('design.genre.range', { f: 'hi' }), { label: 'FASTEST', lw: LW, min: 0, max: 240, step: 1, def: 0, fmt: (/** @type {number} */ v) => v ? v + ' BPM' : 'NONE' }));
  K.textField('dg.tags', P.x + LW, P.y + 72, fw - LW, 18, Object.assign(C.bind('design.genre.tags', {}), { max: 120, allowEmpty: true }));
  K.label('dg.tagsl', P.x, P.y + 81, LW - 4, 'TAGS', 'ink', 'ui');
  K.label('dg.notesl', P.x, P.y + 105, LW - 4, 'NOTES', 'ink', 'ui');
  K.textArea('dg.notes', P.x + LW, P.y + 96, fw - LW, Math.min(160, P.h - 100), Object.assign(C.bind('design.genre.notes', {}), { max: 400, allowEmpty: true, upper: false }));
}

V.designGenre = { list, draw };
})();
