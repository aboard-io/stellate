// STELLATE 88 page: DESIGN's GENRE DESIGN (docs/STELLATE88.md section 49), a genre of your own, drawn. Under the
// tools, the genres to open: yours first (a star), then the factory's, those the search finds. In the middle the
// genre being designed, in six views:
//   PARTS   its drum lanes on a grid (a click a hit, again an accent, again nothing), its three themes on small grids of
//           degrees, its chords a section; on the right its settings and the four members' sounds
//   THEMES  each theme and the drums, their variations listed; the one open on a large grid, zoomed, edited with the
//           mouse (a click a note, a drag right holds it on, the same again a rest; on the drums a hit, an accent,
//           nothing); a variation's kind, amount and weight; HEAR plays it alone
//   SONG    the genre's own form, a row a section (role, bars, times, chance, what each part plays); VARY, the seed,
//           NEW SEED; the song the seed makes, section by section
//   RULES   how often variations change, the song's length, the sections it must have, no repeats, its energy, the
//           key change; the energy of the song the seed makes
//   CODE    the rules as SPL: the hooks the generator calls (A.genreRules), an example, what went wrong
//   ABOUT   year, place, tempo range, tags, notes
// The logic and the commands: the core's, os/app/design-genre.js. v-design.js draws the page and calls here.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C, A = window.S88App;
const U = V.U;
const SIDE = 252; // the settings' column
/** the genre being designed @returns {BandGenre | null} */
const draft = () => /** @type {BandGenre | null} */ (U.design.g || null);
/** the cell of a grid the mouse is over, or null
 * @param {number} gx @param {number} gy @param {number} cw @param {number} ch @param {number} cols @param {number} rows @param {number} [mx] @param {number} [my] */
const cellAt = (gx, gy, cw, ch, cols, rows, mx = K.mouse.x, my = K.mouse.y) => {
  const c = Math.floor((mx - gx) / cw), r = Math.floor((my - gy) / ch);
  return c >= 0 && c < cols && r >= 0 && r < rows ? { c, r } : null;
};
/** a grid's ground: the steps as columns, a beat's first a shade lighter
 * @param {number} gx @param {number} gy @param {number} cw @param {number} ch @param {number} cols @param {number} rows @param {BandPulse} beat @param {number} [c0] the first column's step */
const ground = (gx, gy, cw, ch, cols, rows, beat, c0 = 0) => {
  G.fill(gx - 1, gy - 1, cols * cw + 1, rows * ch + 1, 'ink');
  for (let r = 0; r < rows; ++r) for (let c = 0; c < cols; ++c) G.fill(gx + c * cw, gy + r * ch, cw - 1, ch - 1, beat.starts.includes((c + c0) % beat.steps) ? 'g5' : 'g3');
};
const SQ = () => A.designGenreSeq;
const val = (/** @type {number} */ k) => k < A.DESIGN_GENRE.ROWS.length ? A.DESIGN_GENRE.ROWS[k] : '-';

// ======================================================================= the genres to open (under the tools)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function list(x, y, w, h) {
  const q = K.panel(x, y, w, h, 'GENRES', { icon: 'pBand' }), sel = U.design.gsel || '';
  K.button('dg.new', q.x, q.y, q.w - 26, 18, { align: 'left', cmd: 'design.genre.blank', label: 'NEW', primary: true });
  K.button('dg.del', q.x + q.w - 22, q.y, 22, 18, { cmd: 'design.genre.remove', args: { name: sel }, label: '' });
  K.textField('dg.q', q.x, q.y + 22, q.w, 18, { cmd: 'design.genre.search', get: () => U.design.gq || '', set: v => C.exec('design.genre.search', { value: v }), allowEmpty: true, placeholder: 'find…', max: 24, tip: C.tipOf('design.genre.search') });
  const rows = A.designGenreList(), ly = q.y + 46, vis = Math.max(1, Math.floor((q.h - 48) / 16));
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
  // its name, where it came from, HEAR IT, SAVE, THE LIBRARY, SCRIPT; the views
  const from = g.parent ? '  ·  FROM ' + g.parent : '', title = g.name + (U.design.gdirty ? '  ·  CHANGED' : '') + from;
  const top = K.panel(x, y, w, 48, title, { icon: 'pBand', col: U.design.gdirty ? 'g5' : 'g3' });
  K.button('dg.hear', top.x, top.y, 72, 18, { cmd: 'design.genre.hear', label: 'HEAR IT', primary: true });
  K.button('dg.save', top.x + 76, top.y, 52, 18, { cmd: 'design.genre.save', label: 'SAVE' });
  K.menuButton('dg.lib', top.x + 132, top.y, 80, 18, { cmd: 'menu.genreLibrary', menuW: 300, items: () => A.designGenreLibItems() });
  K.button('dg.script', top.x + 216, top.y, 66, 18, { cmd: 'design.genre.script', label: 'SCRIPT' }); // (the genre as its SPL program, in SCRIPT: spec 54)
  const views = SQ().VIEWS, vw = Math.min(56 * views.length, top.w - 288);
  K.tabs('dg.view', top.x + top.w - vw, top.y, vw, 18, views.map((v, i) => ({ id: 'dg.view' + i, cmd: 'design.genre.view', args: { value: i }, label: v, on: (U.design.gview | 0) === i })));
  const y1 = y + 54, h1 = h - 54;
  switch (U.design.gview | 0) {
    case 1: themesView(g, x, y1, w, h1); break;
    case 2: songView(g, x, y1, w, h1); break;
    case 3: rulesView(g, x, y1, w, h1); break;
    case 4: codeView(g, x, y1, w, h1); break;
    case 5: aboutView(g, x, y1, w, h1); break;
    default: parts(g, x, y1, w, h1);
  }
}

// ======================================================================= PARTS: drums, themes, chords; settings, sounds
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function parts(g, x, y, w, h) {
  const D = A.DESIGN_GENRE, n = D.stepsOf(g), lw = w - SIDE - 6;
  // (the themes' rows a pixel taller where the page has the room)
  const dh = 30 + D.LANES.length * 13, rows = D.ROWS.length + 1, ch = h >= dh + 6 + 46 + rows * 10 + 6 + 90 ? 10 : 9, th = 30 + 16 + rows * ch, y2 = y + dh + 6, y3 = y2 + th + 6;
  drums(g, n, x, y, lw, dh);
  themes(g, n, x, y2, lw, th, ch);
  chords(g, x, y3, lw, Math.min(30 + 3 * 20, y + h - y3));
  side(g, x + lw + 6, y, SIDE, h);
}

/** the drum lanes: a row a drum, a column a step
 * @param {BandGenre} g @param {number} n @param {number} x @param {number} y @param {number} w @param {number} h */
function drums(g, n, x, y, w, h) {
  const D = A.DESIGN_GENRE, r = K.panel(x, y, w, h, 'DRUMS', { icon: 'mDRUMS' });
  const LW = 62, cw = Math.max(8, Math.min(28, Math.floor((r.w - LW) / n))), ch = 13, gx = r.x + LW, gy = r.y, rows = D.LANES.length, beat = window.S88L.band().pulse(g.meter);
  ground(gx, gy, cw, ch, n, rows, beat);
  for (let l = 0; l < rows; ++l) {
    const s = String((g.drums || {})[D.LANES[l]] || '');
    K.elide('dg.lane', r.x, gy + l * ch + ch / 2, LW - 2, D.LANE_NAMES[l], s ? 'ink' : 'g6', 'small');
    for (let c = 0; c < n; ++c) {
      const v = s[c];
      if (v === 'x') G.fill(gx + c * cw + 2, gy + l * ch + 3, cw - 5, ch - 7, 'amber');
      else if (v === 'X') G.fill(gx + c * cw + 1, gy + l * ch + 1, cw - 3, ch - 3, 'white');
    }
  }
  const at = K.over(gx, gy, n * cw, rows * ch) ? cellAt(gx, gy, cw, ch, n, rows) : null;
  if (at) G.frame(gx + at.c * cw - 1, gy + at.r * ch - 1, cw + 1, ch + 1, 'white');
  K.region(gx, gy, n * cw, rows * ch, { id: 'dg.drums', cursor: 'finger', cmd: 'design.genre.drum',
    tip: at ? C.tipOf('design.genre.drum', { lane: D.LANES[at.r], step: at.c }) : 'Hit, accent, nothing',
    click: (mx, my) => { const q = cellAt(gx, gy, cw, ch, n, rows, mx, my); if (q) C.exec('design.genre.drum', { lane: D.LANES[q.r], step: q.c }); } });
}

/** the three themes side by side: a row a degree (1 the chord's root), the last row HOLD
 * @param {BandGenre} g @param {number} n @param {number} x @param {number} y @param {number} w @param {number} h @param {number} ch */
function themes(g, n, x, y, w, h, ch) {
  const D = A.DESIGN_GENRE, r = K.panel(x, y, w, h, 'THEMES', { icon: 'piano' });
  const each = Math.floor((r.w - 12) / 3), LW = 14, rows = D.ROWS.length + 1, beat = window.S88L.band().pulse(g.meter);
  for (let t = 0; t < 3; ++t) {
    const tx = r.x + t * (each + 6), gx = tx + LW, gy = r.y + 20, s = String((g.themes || [])[t] || '');
    // (a theme of two bars: twice the columns, narrower, the bar line between them brighter)
    const cols = s.length > n ? 2 * n : n, cw = Math.max(3, Math.min(12, Math.floor((each - LW - 4) / cols)));
    K.label('dg.tn' + t, tx, r.y + 9, each - 70, D.THEMES[t], 'ink', 'ui');
    K.button('dg.len' + t, tx + each - 66, r.y, 20, 18, { cmd: 'design.genre.length', args: { t }, label: '', icon: 'steps', on: cols > n });
    K.button('dg.zoom' + t, tx + each - 44, r.y, 44, 18, { cmd: 'design.genre.seq', args: { t, v: 0 }, label: 'EDIT', icon: null });
    ground(gx, gy, cw, ch, cols, rows, beat);
    if (cols > n) G.fill(gx + n * cw - 1, gy, 1, rows * ch, 'white');
    for (let k = 0; k < rows; ++k) K.elide('dg.deg', tx, gy + k * ch + ch / 2, gx - tx - 2, k < D.ROWS.length ? D.ROWS[k].toUpperCase() : '-', k === 8 ? 'ink' : 'g6', 'small'); // (row 8 is degree 1)
    notes(s, gx, gy, cw, ch, 0, cols, rows, 'amber');
    const at = K.over(gx, gy, cols * cw, rows * ch) ? cellAt(gx, gy, cw, ch, cols, rows) : null;
    if (at) G.frame(gx + at.c * cw - 1, gy + at.r * ch - 1, cw + 1, ch + 1, 'white');
    K.region(gx, gy, cols * cw, rows * ch, { id: 'dg.theme' + t, cursor: 'finger', cmd: 'design.genre.note',
      tip: at ? C.tipOf('design.genre.note', { t, step: at.c, value: val(at.r) }) : 'Note, again a rest',
      click: (mx, my) => { const q = cellAt(gx, gy, cw, ch, cols, rows, mx, my); if (q) C.exec('design.genre.note', { t, step: q.c, value: val(q.r) }); } });
  }
}
/** a sequence's notes on a grid (columns c0.. of it, cols of them)
 * @param {string} s @param {number} gx @param {number} gy @param {number} cw @param {number} ch @param {number} c0 @param {number} cols @param {number} rows @param {string} col @param {boolean} [ghost] */
function notes(s, gx, gy, cw, ch, c0, cols, rows, col, ghost) {
  const D = A.DESIGN_GENRE;
  for (let c = 0; c < cols; ++c) {
    const v = s[c + c0], k = v === '-' ? rows - 1 : D.ROWS.indexOf(v);
    if (k < 0) continue;
    if (ghost) { if (v !== '-') G.frame(gx + c * cw, gy + k * ch, cw - 1, ch - 1, col); continue; }
    if (v === '-') G.fill(gx + c * cw, gy + k * ch + Math.max(2, ch / 2 - 2), cw - 1, Math.min(4, ch - 4), 'g9');
    else G.fill(gx + c * cw, gy + k * ch + 1, cw - 1, ch - 3, col);
  }
}

/** the chords: a row a section, how many bars before they come round, then a degree a bar
 * @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function chords(g, x, y, w, h) {
  const D = A.DESIGN_GENRE, r = K.panel(x, y, w, h, 'CHORDS', { icon: 'chord' });
  // (eight chords a row at the most: each a narrow choice, its numeral and no caret)
  const LW = 54, BW = 66, pw = Math.max(24, Math.min(52, Math.floor((r.w - LW - BW - 6) / 8)));
  for (let c = 0; c < 3 && c * 20 + 18 <= r.h; ++c) {
    const yy = r.y + c * 20, cy = (g.cycles || [])[c];
    K.label('dg.sec' + c, r.x, yy + 9, LW - 4, D.SECTIONS[c], cy ? 'ink' : 'g6', 'ui');
    if (!cy) continue;
    K.pick('dg.bars' + c, r.x + LW, yy, BW, 18, C.bind('design.genre.bars', { c }));
    for (let b = 0; b < cy.length && b < 8; ++b) K.pick('dg.ch' + c + '.' + b, r.x + LW + BW + 6 + b * pw, yy, pw - 2, 18, /** @type {PickOpts} */ (C.bind('design.genre.cycle', { c, bar: b }, { short: (/** @type {number} */ v) => D.DEGREES[v] || '', menuW: 56 })));
  }
}

/** the genre's feel as a cube, its settings and its sounds, down the right. FEEL is the face (TEMPO, SWING, DENSITY);
 * SETTINGS shows the four choices heard most, the rest and the TEMPO and SWING bars under its MORE (then FEEL folds away)
 * @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function side(g, x, y, w, h) {
  const D = A.DESIGN_GENRE, RH = 19, open = K.isMore('dg.set'), FACE = ['key', 'mode', 'chord', 'kit'];
  const picks = open ? D.CHOICES : D.CHOICES.filter(q => FACE.includes(q.f)), nums = open ? Object.keys(D.NUMS) : [];
  const ssh = 30 + 4 * RH, sh = 30 + (nums.length + picks.length) * RH, fh = h - sh - ssh - 12;
  let yy = y;
  if (!open && fh >= 90) { feel(g, x, y, w, fh); yy = y + fh + 6; }
  const r = K.panel(x, yy, w, sh, 'SETTINGS', { icon: 'pSong', right: 64 });
  K.more('dg.set', x + w - 60, yy + 2, 54, { tip: 'Every choice, and TEMPO and SWING as numbers' });
  nums.forEach((f, i) => { const q = D.NUMS[f];
    K.slider('dg.num.' + f, r.x, r.y + i * RH, r.w, 18, C.bind('design.genre.num', { f }, { label: q.label, lw: 66, vw: 40, min: q.min, max: q.max, step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) })); });
  picks.forEach((q, i) => K.pick('dg.pick.' + q.f, r.x, r.y + (nums.length + i) * RH, r.w, 18, C.bind('design.genre.pick', { f: q.f }, { label: q.label, lw: 66 })));
  const y2 = yy + sh + 6;
  if (y2 + 30 + 18 > y + h) return;
  const s = K.panel(x, y2, w, Math.min(ssh, y + h - y2), 'SOUNDS', { icon: 'pSound' });
  for (let m = 0; m < 4 && m * RH + 18 <= s.h; ++m) {
    if (D.soundsOf(m).length) K.pick('dg.snd' + m, s.x, s.y + m * RH, s.w, 18, C.bind('design.genre.sound', { m }, { label: D.MEMBERS[m], lw: 66, short: (/** @type {number} */ v) => String(D.soundsOf(m)[v] || '').replace(/^[A-Z0-9]+:/, '') }));
    else K.label('dg.snd' + m, s.x, s.y + m * RH + 9, s.w, D.MEMBERS[m] + ': ' + String((g.sounds || [])[m] || ''), 'g5', 'small');
  }
}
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

// ======================================================================= THEMES: the sequences, one large to edit
const LISTW = 176, CW = [12, 18, 26, 36], CH = [14, 20, 26, 32]; // (the list's width; a cell at each zoom)
/** the scroll of the large grid, in steps */
const big = { c0: 0, paint: '', from: -1, last: -1 };
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function themesView(g, x, y, w, h) {
  const S = SQ(), D = A.DESIGN_GENRE, gt = U.design.gt | 0, gv = Math.min(U.design.gv | 0, S.varsOf(g, gt).length);
  // the list: each theme, its variations under it, + to add one
  const L = K.panel(x, y, LISTW, h, 'SEQUENCES', { icon: 'piano' });
  let yy = L.y;
  for (let t = 0; t < 4; ++t) {
    const vs = S.varsOf(g, t);
    if (yy + 18 > L.y + L.h) break;
    K.button('dg.sq' + t + '.0', L.x, yy, L.w - 24, 18, { cmd: 'design.genre.seq', args: { t, v: 0 }, label: S.SEQS[t], icon: null, on: gt === t && gv === 0 });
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
  // the one open
  const ex = x + LISTW + 6, ew = w - LISTW - 6, isVar = gv > 0, q = isVar ? S.varsOf(g, gt)[gv - 1] : null;
  const P = K.panel(ex, y, ew, h, S.SEQS[gt] + (isVar ? '  ·  ' + S.seqName(g, gt, gv) : ''), { icon: gt === 3 ? 'mDRUMS' : 'piano' });
  const a = { t: gt, v: gv };
  if (isVar && q) {
    K.pick('dg.vkind', P.x, P.y, 90, 18, C.bind('design.genre.var.kind', a, { label: '', lw: 0 }));
    const R = S.VAR_N[q.kind];
    if (R[1] > R[0]) K.slider('dg.vn', P.x + 94, P.y, 118, 18, C.bind('design.genre.var.n', a, { label: 'BY', lw: 22, vw: 22, min: R[0], max: R[1], step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) }));
    K.slider('dg.vw', P.x + 216, P.y, 126, 18, C.bind('design.genre.var.w', a, { label: 'WEIGHT', lw: 50, vw: 14, min: 0, max: 9, step: 1, fmt: (/** @type {number} */ v) => String(Math.round(v)) }));
    K.button('dg.vdel', P.x + 346, P.y, 22, 18, { cmd: 'design.genre.var.remove', args: a, label: '' });
  } else if (gt < 3) {
    K.button('dg.blen', P.x, P.y, 72, 18, { cmd: 'design.genre.length', args: { t: gt }, label: 'BARS', icon: 'steps' });
    K.button('dg.type', P.x + 76, P.y, 56, 18, { cmd: 'design.genre.type', args: { t: gt }, label: 'TEXT', icon: null });
  } else K.button('dg.dtype', P.x, P.y, 56, 18, { cmd: 'design.genre.drums', label: 'TEXT', icon: null });
  K.button('dg.listen', P.x + P.w - 72, P.y, 22, 18, { cmd: 'design.genre.listen', args: a, label: '', icon: 'speaker' });
  K.button('dg.zo', P.x + P.w - 46, P.y, 22, 18, { cmd: 'design.genre.zoom', args: { value: -1 }, label: '-', icon: null });
  K.button('dg.zi', P.x + P.w - 22, P.y, 22, 18, { cmd: 'design.genre.zoom', args: { value: 1 }, label: '+', icon: null });
  if (gt === 3) { drumBig(g, gv, isVar && !!q && q.kind !== 'EDIT', P); return; }
  // the grid: a row a degree, HOLD at the bottom; the theme's notes faint under a variation's
  const s = S.seqText(g, gt, gv), n = D.stepsOf(g), beat = window.S88L.band().pulse(g.meter), rows = D.ROWS.length + 1, z = U.design.gz | 0;
  const LW = 18, gx = P.x + LW, gy = P.y + 26, availW = P.w - LW - 2, availH = P.h - 26 - 12 - 14;
  const cw = CW[z], ch = Math.max(CH[0], Math.min(CH[z], Math.floor(availH / rows))), all = s.length, cols = Math.min(all, Math.floor(availW / cw));
  big.c0 = Math.max(0, Math.min(big.c0, all - cols));
  const c0 = big.c0;
  ground(gx, gy, cw, ch, cols, rows, beat, c0);
  for (let c = 1; c < cols; ++c) if ((c + c0) % n === 0) G.fill(gx + c * cw - 1, gy, 1, rows * ch, 'white');
  for (let k = 0; k < rows; ++k) K.elide('dg.deg', P.x, gy + k * ch + ch / 2, gx - P.x - 2, k < D.ROWS.length ? D.ROWS[k].toUpperCase() : '-', k === 8 ? 'ink' : 'g6', ch >= 16 ? 'ui' : 'small');
  if (isVar) notes(S.seqText(g, gt, 0), gx, gy, cw, ch, c0, cols, rows, 'g8', true);
  notes(s, gx, gy, cw, ch, c0, cols, rows, isVar && q && q.kind !== 'EDIT' ? 't3' : 'amber');
  for (let c = 0; c < cols; ++c) if (beat.starts.includes((c + c0) % n)) { const k = beat.starts.indexOf((c + c0) % n), w = ((beat.starts[k + 1] ?? n) - beat.starts[k]) * cw - 2; K.elide('dg.beat', gx + c * cw + 1, gy + rows * ch + 6, w, String(Math.floor((c + c0) / n) + 1) + '.' + String(k + 1), 'g6', 'small'); }
  const at = K.over(gx, gy, cols * cw, rows * ch) ? cellAt(gx, gy, cw, ch, cols, rows) : null;
  if (at) G.frame(gx + at.c * cw - 1, gy + at.r * ch - 1, cw + 1, ch + 1, 'white');
  // a click: a note (or a rest, where it is already); a drag on to the right holds it, or rests them all
  const put = (/** @type {number} */ c, /** @type {string} */ v) => C.exec('design.genre.cell', { t: gt, v: gv, step: c + c0, value: v });
  K.region(gx, gy, cols * cw, rows * ch, { id: 'dg.big', cursor: 'finger', cmd: 'design.genre.cell',
    tip: at ? C.tipOf('design.genre.cell', { t: gt, v: gv, step: at.c + c0, value: val(at.r) }) : C.tipOf('design.genre.cell', {}),
    down: (mx, my) => { const p = cellAt(gx, gy, cw, ch, cols, rows, mx, my); if (!p) return; const v = val(p.r), cur = S.seqText(/** @type {BandGenre} */ (draft()), gt, gv)[p.c + c0];
      big.paint = cur === v ? '.' : v; big.from = big.last = p.c; put(p.c, big.paint); },
    move: (mx, my) => { const p = cellAt(gx, gy, cw, ch, cols, rows, mx, Math.max(gy, Math.min(gy + rows * ch - 1, my))); if (!p || p.c === big.last || big.from < 0) return;
      const note = big.paint !== '.' && big.paint !== '-';
      if (note && p.c <= big.from) return;
      const lo = Math.min(big.last, p.c), hi = Math.max(big.last, p.c);
      for (let c = lo; c <= hi; ++c) if (c !== big.from) put(c, note ? '-' : big.paint);
      big.last = p.c; },
    up: () => { big.from = big.last = -1; } });
  if (all > cols) K.scrollbar('dg.bigsb', gx, gy + rows * ch + 12, cols * cw, 10, { pos: c0, view: cols, total: all, step: 1, page: cols, set: v => { big.c0 = v; } });
}
/** the drums (or a variation of them) large: a row a drum, a click a hit, again an accent, again nothing; a drag paints
 * the same @param {BandGenre} g @param {number} gv @param {boolean} derived @param {Rect} P */
function drumBig(g, gv, derived, P) {
  const S = SQ(), D = A.DESIGN_GENRE, n = D.stepsOf(g), beat = window.S88L.band().pulse(g.meter), rows = D.LANES.length, z = U.design.gz | 0;
  const lanes = (/** @type {string} */ t) => { /** @type {Record<string, string>} */ const o = {}; for (const m of t.matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
  const cur = () => lanes(S.seqText(/** @type {BandGenre} */ (draft()), 3, gv)), L0 = gv ? lanes(S.seqText(g, 3, 0)) : null, Lx = cur();
  const LW = 58, gx = P.x + LW, gy = P.y + 26, cw = Math.min(CW[z] + 6, Math.floor((P.w - LW - 2) / n)), ch = Math.max(CH[0], Math.min(CH[z], Math.floor((P.h - 26 - 18) / rows)));
  ground(gx, gy, cw, ch, n, rows, beat);
  for (let l = 0; l < rows; ++l) {
    const k = D.LANES[l], s = Lx[k] || '', s0 = L0 ? L0[k] || '' : '';
    K.elide('dg.lane', P.x, gy + l * ch + ch / 2, LW - 2, D.LANE_NAMES[l], s ? 'ink' : 'g6', 'small');
    for (let c = 0; c < n; ++c) {
      if (L0 && /[xX]/.test(s0[c] || '')) G.frame(gx + c * cw, gy + l * ch, cw - 1, ch - 1, 'g8');
      if (s[c] === 'x') G.fill(gx + c * cw + 2, gy + l * ch + 3, cw - 5, ch - 7, derived ? 't3' : 'amber');
      else if (s[c] === 'X') G.fill(gx + c * cw + 1, gy + l * ch + 1, cw - 3, ch - 3, derived ? 't3' : 'white');
    }
  }
  for (let c = 0; c < n; ++c) if (beat.starts.includes(c)) { const k = beat.starts.indexOf(c), w = ((beat.starts[k + 1] ?? n) - c) * cw - 2; K.elide('dg.beat', gx + c * cw + 1, gy + rows * ch + 6, w, String(k + 1), 'g6', 'small'); }
  const at = K.over(gx, gy, n * cw, rows * ch) ? cellAt(gx, gy, cw, ch, n, rows) : null;
  if (at) G.frame(gx + at.c * cw - 1, gy + at.r * ch - 1, cw + 1, ch + 1, 'white');
  const put = (/** @type {number} */ r, /** @type {number} */ c, /** @type {string} */ v) => C.exec('design.genre.hit', { v: gv, lane: D.LANES[r], step: c, value: v });
  K.region(gx, gy, n * cw, rows * ch, { id: 'dg.dbig', cursor: 'finger', cmd: 'design.genre.hit',
    tip: at ? C.tipOf('design.genre.hit', { v: gv, lane: D.LANES[at.r], step: at.c, value: 'x' }) : C.tipOf('design.genre.hit', {}),
    down: (mx, my) => { const p = cellAt(gx, gy, cw, ch, n, rows, mx, my); if (!p) return; const was = (cur()[D.LANES[p.r]] || '')[p.c] || '.';
      big.paint = was === 'x' ? 'X' : was === 'X' ? '.' : 'x'; big.from = p.r; big.last = p.c; put(p.r, p.c, big.paint); },
    move: (mx, my) => { if (big.from < 0) return; const p = cellAt(gx, gy, cw, ch, n, rows, mx, gy + big.from * ch + 1); if (!p || p.c === big.last) return;
      const lo = Math.min(big.last, p.c), hi = Math.max(big.last, p.c); for (let c = lo; c <= hi; ++c) put(big.from, c, big.paint); big.last = p.c; },
    up: () => { big.from = big.last = -1; } });
}

// ======================================================================= SONG: chance and the seed, the form, the song
const PREVW = 176, SROW = 20;
/** @param {BandGenre} g @param {number} x @param {number} y @param {number} w @param {number} h */
function songView(g, x, y, w, h) {
  const S = SQ(), D = A.DESIGN_GENRE, secs = S.secsOf(g);
  // chance and the seed, across the top
  const R = K.panel(x, y, w, 48, 'CHANCE', { icon: 'dice' });
  K.slider('dg.vary', R.x, R.y, 200, 18, C.bind('design.genre.vary', {}, { label: 'VARY', lw: 40, vw: 36, min: 0, max: 100, step: 1, fmt: (/** @type {number} */ v) => Math.round(v) + '%' }));
  K.field('dg.seed', R.x + 210, R.y, 116, 18, Object.assign(C.bind('design.genre.seed', {}), { label: 'SEED', lw: 40, min: 1, max: 9999, step: 1, def: 1 }));
  K.button('dg.reseed', R.x + 330, R.y, 100, 18, { cmd: 'design.genre.reseed', label: 'NEW SEED', icon: 'dice' });
  // the form: a row a section (role, bars, times, chance, what each theme plays; up, delete)
  const fy = y + 54, fh = h - 54, fw = w - PREVW - 6;
  const F = K.panel(x, fy, fw, fh, secs.length ? 'FORM' : 'FORM  ·  ' + g.plan, { icon: 'scene' });
  K.button('dg.sadd', F.x, F.y, 64, 18, { cmd: 'design.genre.sec.add', args: {}, label: 'ADD', icon: 'plus' });
  K.button('dg.sfill', F.x + 68, F.y, 104, 18, { cmd: 'design.genre.sec.fill', label: 'FROM FORM', icon: 'scene' });
  K.button('dg.sclr', F.x + 176, F.y, 64, 18, { cmd: 'design.genre.sec.clear', label: 'CLEAR', icon: 'trash' });
  const ly = F.y + 38, vis = Math.max(1, Math.floor((F.h - 38) / SROW)), over = secs.length > vis;
  const cols = K.cols(F.x, F.w - (over ? 12 : 0), [70, 48, 38, 50, '1fr', '1fr', '1fr', '1fr', 18, 18], 3);
  ['ROLE', 'BARS', 'TIMES', 'CHANCE'].concat(S.SEQS).forEach((t, i) => K.label('dg.sh' + i, cols[i][0] + 2, F.y + 30, cols[i][1] - 2, t, 'g5', 'small'));
  U.design.gsec = Math.max(0, Math.min(U.design.gsec | 0, secs.length - vis));
  const i0 = U.design.gsec, useShort = (/** @type {number} */ v) => v === 0 ? 'ANY' : v === 1 ? 'THM' : 'V' + (v - 1);
  for (let j = 0; j < vis && i0 + j < secs.length; ++j) {
    const i = i0 + j, yy = ly + j * SROW;
    K.pick('dg.srole' + i, cols[0][0], yy, cols[0][1], 18, C.bind('design.genre.sec.role', { i }, { label: '', lw: 0, short: (/** @type {number} */ v) => S.ROLES[v].slice(0, 4) }));
    K.pick('dg.sbars' + i, cols[1][0], yy, cols[1][1], 18, C.bind('design.genre.sec.bars', { i }, { label: '', lw: 0 }));
    K.pick('dg.sreps' + i, cols[2][0], yy, cols[2][1], 18, C.bind('design.genre.sec.reps', { i }, { label: '', lw: 0 }));
    K.pick('dg.skeep' + i, cols[3][0], yy, cols[3][1], 18, C.bind('design.genre.sec.keep', { i }, { label: '', lw: 0 }));
    for (let t = 0; t < 4; ++t) K.pick('dg.suse' + i + '.' + t, cols[4 + t][0], yy, cols[4 + t][1], 18, C.bind('design.genre.sec.use', { i, t }, { label: '', lw: 0, short: useShort, menuW: 110 }));
    K.button('dg.sup' + i, cols[8][0], yy, cols[8][1], 18, { cmd: 'design.genre.sec.move', args: { i, by: -1 }, label: '', icon: 'up' });
    K.button('dg.sdel' + i, cols[9][0], yy, cols[9][1], 18, { cmd: 'design.genre.sec.remove', args: { i }, label: '' });
  }
  if (over) K.scrollbar('dg.ssb', F.x + F.w - 10, ly, 10, vis * SROW, { pos: i0, view: vis, total: secs.length, step: 1, page: vis, set: v => { U.design.gsec = v; } });
  // the song the seed makes: its sections, and the variation each theme plays in it
  const f = A.designGenreForm(), P = K.panel(x + fw + 6, fy, PREVW, fh, f ? f.total + ' BARS  ·  ' + f.bpm + ' BPM' : 'SONG', { icon: 'pSong' });
  if (!f) return;
  let ty = P.y + 6;
  for (const s of f.secs) {
    if (ty + 6 > P.y + P.h) break;
    K.elide('dg.f.role', P.x, ty, 52, s.role, 'ink', 'small'); K.elide('dg.f.bars', P.x + 54, ty, 16, String(s.bars), 'g6', 'small');
    const said = s.parts ? Object.entries(s.parts).map(([part, name]) => part[0] + ' ' + name).join(', ') : s.vb ? 'BY BAR' : s.vars.map((k, t) => k ? S.SEQS[t][0] + ' ' + S.seqName(g, t, k) : '').filter(Boolean).join(', ');
    const roots = s.roots?.some(Boolean) ? s.roots.map(d => d || '·').join(' ') + '   ' : '';
    if (roots || said) K.elide('dg.f.said', P.x + 72, ty, P.w - 74, roots + said, 't3', 'small');
    ty += 12;
  }
  if (f.lift && ty + 6 <= P.y + P.h) K.elide('dg.f.lift', P.x, ty, P.w, 'KEY UP ' + f.lift.by + ' AT BAR ' + (f.lift.bar + 1), 'amber', 'small');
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
