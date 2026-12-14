// STELLATE 88 page: HELP, the machine's manual (roadmap 11), as an old manual is laid out: the chapters down the left
// (THE MACHINE, a chapter a page, THE ICONS, TUTORIALS), the chapter on paper to the right. A chapter: its lead, what
// the page is for, its parts (each with the controls that live there, their icons and their tooltips, from the
// command registry: the manual's words and the machine's own), and how to do the common things. F1 (or ?) over any
// control opens it at that control, lit. No tab: the manual on the top bar opens it, BACK returns. Also the tutorial's
// strip along the bottom of every page (V.tutorialStrip): the step, how far along, SKIP and STOP. The logic and the
// commands: the core's, os/app/help.js; the words: ui/manual.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, C = window.S88C;
const U = window.S88State.U;
const H = /** @type {HelpApi} */ (window.S88App.help);
// F1 over a control: the command of the control under the pointer
H.hovered = () => { const h = K.hover; return h ? String(h.cmd || (h.cmds && h.cmds[0]) || '') : ''; };
V.add({ key: 'help', name: 'HELP', icon: 'mHELP', parent: 'help', tip: 'The manual: every page, control and icon explained', draw });
const ROW = 16, PAD = 10, LEFT = 196;
/** a line of the laid-out chapter
 * @typedef {{ t: 'title' | 'h' | 'sub' | 'p' | 'dim' | 'gap' | 'cmd' | 'icon' | 'tut' | 'hear' | 'pic', s?: string, x?: number, id?: string, icon?: string, key?: string, kind?: string, j?: number }} Line */
/** @param {string} key @returns {string} the chapter's title */
const titleOf = key => H.titleOf(key);
/** @param {string} key @returns {string} its icon */
const iconOf = key => key === 'machine' ? 'mHELP' : key === 'icons' ? 'pencil' : key === 'blocks' ? 'link' : key === 'tutorials' ? 'play' : H.partIcon(key) || ((V.page(key) || { icon: 'mHELP' }).icon || 'mHELP');
/** the icon size drawn in a row: 12, else 16; none past that
 * @param {string} name */
const rowSize = name => { const s = G.iconSizes(name); return s.includes(12) ? 12 : s.includes(16) ? 16 : 0; };
// ---- the manual's moving pictures of a cube (ui/manual/cubes.json, an area's "pic"): K.cube, bare and with no point,
// so a picture only (its corners' tips, nothing to drag); the point moves by itself (still for a person who asks)
const PIC_ROWS = 10;
const tNow = () => K.still ? 0 : K.now() / 1000;
const swing = (/** @type {number} */ f, /** @type {number} */ ph = 0) => Math.round(63.5 + 60 * Math.sin(tNow() * f + ph));
/** a wave at a place of a made-up cube: X sine to saw, Y a narrowing pulse mixed in, Z folded @param {number} x @param {number} y @param {number} z @returns {CubeRead} */
const waveAt = (x, y, z) => ({ wave: q => { const a = x / 127, b = y / 127, c = z / 127, s = Math.sin(2 * Math.PI * q), saw = 2 * q - 1, pul = q < 0.5 - 0.4 * b ? 1 : -1;
  const v = (s * (1 - a) + saw * a) * (1 - b * 0.6) + pul * b * 0.6; return Math.sin(v * (1 + 2.5 * c)) / Math.sin(1 + 2.5 * c) * 0.95; } });
const stepAt = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => waveAt(Math.round(x / 127 * 3) * 127 / 3, Math.round(y / 127 * 3) * 127 / 3, Math.round(z / 127) * 127);
const PATH = [{ x: 0, y: 0, z: 0, time: 0 }, { x: 127, y: 20, z: 0, time: 700 }, { x: 100, y: 127, z: 127, time: 900 }, { x: 20, y: 90, z: 60, time: 600 }];
/** where a point walking PATH (looping) is now */
const walkAt = () => { const total = PATH.slice(1).reduce((s, p) => s + p.time, 0) + 600, t = (tNow() * 1000) % total; let acc = 0;
  for (let i = 1; i <= PATH.length; ++i) { const a = PATH[i - 1], b = PATH[i % PATH.length], d = i < PATH.length ? b.time : 600; if (t <= acc + d) { const f = (t - acc) / d; return [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f]; } acc += d; }
  return [0, 0, 0]; };
const WAVE_AXES = ['SINE TO SAW', 'PULSE', 'FOLD'];
/** @type {Record<string, (id: string, x: number, y: number, w: number, h: number) => void>} */
const PICS = {
  frames: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: waveAt, live: [swing(0.6), swing(0.4, 1), swing(0.25, 2)], bare: true, view: 'frames', col: 'opTABLE' }),
  point: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: waveAt, live: [swing(0.9), swing(0.6, 1), swing(0.35, 2)], bare: true, view: 'slices', col: 'opOSC' }),
  path: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: waveAt, live: walkAt(), bare: true, view: 'slices', col: 'opFM', paths: [{ places: PATH, loop: 0 }] }),
  step: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: stepAt, live: [swing(0.5), 40, 0], bare: true, view: 'frames', col: 'opPD' }),
  wrap: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [4, 4, 2], wrap: [true, false, false], axes: WAVE_AXES, read: waveAt, live: [Math.round(tNow() * 30) % 128, swing(0.3), 0], bare: true, view: 'torus', col: 'opTABLE' }),
  origin: (id, x, y, w, h) => { const o = swing(0.4) - 64; K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: waveAt, origin: [o, 0, 0], live: [K.clamp(64 + o, 0, 127), 64, 0], bare: true, view: 'slices', col: 'opOSC',
    marks: [{ name: 'ORIGIN', at: [K.clamp(64 + o, 0, 127), 0, 0] }] }); },
  ribbon: (id, x, y, w, h) => { const at = walkAt(); K.cube(id, x, y, w, h, { dims: [4, 4, 2], axes: WAVE_AXES, read: waveAt, live: at, bare: true, view: 'ribbon', col: 'opFM', paths: [{ places: PATH, loop: 0, live: [at[0], at[1], at[2], 0, 1, 0] }] }); },
  // PAINT's colour cube: the point wanders the colours, the run from black to white its straight path
  colour: (id, x, y, w, h) => K.cube(id, x, y, w, h, { dims: [2, 2, 2], axes: ['RED', 'GREEN', 'BLUE'], live: [swing(0.5), swing(0.35, 1), swing(0.25, 2)], bare: true, view: 'wire',
    read: (px, py, pz) => ({ label: '#' + [px, py, pz].map(v => Math.round(v / 127 * 15).toString(16).toUpperCase()).join('') }), paths: [{ places: [{ x: 0, y: 0, z: 0, time: 0 }, { x: 127, y: 127, z: 127, time: 900 }] }] }),
  // GENRE DESIGN's FEEL: the factory's genres as dots, the point flying between them
  genre: (id, x, y, w, h) => { const GC = window.S88App.designGenreCube, all = GC ? GC.places() : [], N = window.S88App.DESIGN_GENRE.NUMS;
    const pos = (/** @type {GenrePlace} */ p) => [(p.bpm - N.bpm.min) / (N.bpm.max - N.bpm.min) * 127, (p.swing - N.swing.min) / (N.swing.max - N.swing.min) * 127, p.dens / (GC ? GC.D16 : 48) * 127].map(v => K.clamp(v, 0, 127));
    const marks = all.filter((p, i) => i % 9 === 0).map(p => ({ name: '', at: pos(p) })), k = all.length ? Math.floor(tNow() / 1.5) % all.length : 0;
    K.cube(id, x, y, w, h, { dims: [5, 4, 5], axes: ['TEMPO', 'SWING', 'DENSITY'], bare: true, view: 'wire', marks, live: all.length ? pos(all[(k * 37) % all.length]) : [64, 0, 64] }); },
  harmony: (id, x, y, w, h) => { const HC = window.S88Chords, s = { key: 0, scale: 'MAJOR' }, prog = [[0, 0, 0], [0, 3, 1], [2, 0, 0], [1, 0, 0]].map(at => ({ at, beats: 4 }));
    const places = prog.map(e => { const p = HC.placePoint(e.at); return { x: p[0], y: p[1], z: p[2], time: 600 }; }), k = Math.floor(tNow() / 1.2) % places.length;
    K.cube(id, x, y, w, h, Object.assign(V.harmonyLook(s, HC.pointPlace), { bare: true, live: [places[k].x, places[k].y, places[k].z], paths: [{ places, loop: 0 }] })); },
  rhythm: (id, x, y, w, h) => { const RH = window.S88Rhythm, cube = { n: 16, a: 'METRIC', b: 'SYNC' };
    K.cube(id, x, y, w, h, { dims: [5, 3, 4], wrap: [false, false, true], axes: ['DENSITY', 'SYNCOPATION', 'TURN'], col: 'amber', bare: true, view: 'frames', live: [swing(0.5), 30, 0],
      read: (px, py, pz) => { const hits = new Set(RH.read(/** @type {any} */ (cube), [px, py, pz])); return { label: hits.size + ' IN 16', wave: q => hits.has(Math.min(15, Math.floor(q * 16))) && (q * 16) % 1 < 0.55 ? 0.9 : -0.9 }; } }); },
};
// ---- a chapter laid out to a width (kept until the width or the chapter changes)
/** @type {{ key: string, lines: Line[] }} */
let laid = { key: '', lines: [] };
/** @param {string} ch @param {number} w @returns {Line[]} */
function layout(ch, w) {
  const k = ch + ':' + w + ':' + Object.keys(H.ch).length + ':' + H.icons.length + ':' + H.tuts.length; if (laid.key === k) return laid.lines;
  /** @type {Line[]} */
  const L = [];
  /** @param {string} s @param {Line['t']} t @param {number} [x] */
  const para = (s, t = 'p', x = 0) => { for (const l of G.wrap(s, w - x)) L.push({ t, s: l, x }); };
  const gap = () => { if (L.length && L[L.length - 1].t !== 'gap') L.push({ t: 'gap' }); };
  L.push({ t: 'title', s: titleOf(ch) });
  if (ch === 'icons') {
    para('Choose an icon to draw your own. Try it on a button, then choose APPLY to use it on this device.');
    for (const f of H.icons) { gap(); L.push({ t: 'h', s: f.title.toUpperCase() }); for (const i of f.icons) { const ls = G.wrap(i.is, w - 24); ls.forEach((s, j) => L.push({ t: j ? 'p' : 'icon', s, x: 24, icon: j ? undefined : i.name })); } }
  } else if (ch === 'blocks') {
    para('A design is blocks and the cables between them. Here is every kind of block, for the sound, the notes and the pictures: what it does, its sockets in and out, and its settings, from the lowest to the highest (where it starts).');
    for (const f of H.blocks()) {
      gap(); L.push({ t: 'h', s: f.title }); para(f.about, 'dim'); gap();
      for (const b of f.nodes) {
        L.push({ t: 'sub', s: b.type + '  (' + b.group + ')' }); para(b.about);
        if (b.ins) para('IN: ' + b.ins, 'dim', 12);
        if (b.outs) para('OUT: ' + b.outs, 'dim', 12);
        if (b.params) para('SETTINGS: ' + b.params, 'dim', 12);
        if (f.key === 'sound' && C.when('help.hear', { type: b.type })) L.push({ t: 'hear', s: 'HEAR ' + b.type, key: b.type, x: 12 });
        gap();
      }
    }
  } else if (ch === 'tutorials') {
    para('Choose a piece or a film to make. You can change it as you go.'); gap();
    L.push({ t: 'h', s: 'LESSONS' }); gap();
    para('Each study starts a new piece. Save & Start keeps your current song in Files. Choose Leave to switch back or keep playing your new piece.', 'dim'); gap();
    for (const [key, title, about] of LESSONS) { L.push({ t: 'tut', kind: 'lesson', s: title, key }); para(about, 'dim', 24); gap(); }
    L.push({ t: 'h', s: 'TUTORIALS' }); gap();
    para('Follow the instruction at the bottom. Click the page name to find the control. Skip changes to Next when you finish a step. Close with X to keep working on your own.', 'dim');
    gap();
    if (!H.tuts.length) para('(The tutorials are still loading.)', 'dim');
    for (const t of H.tuts) { L.push({ t: 'tut', s: t.title + '  (' + t.steps.length + ' STEPS)', key: t.key }); para(t.about, 'dim', 24); gap(); }
    L.push({ t: 'h', s: 'COURSES' }); gap();
    para('A course opens a new piece. Save your current song first. Choose Hear for an example, Write to try it and Check for feedback.', 'dim'); gap();
    for (const [key, title, about] of COURSES) { L.push({ t: 'tut', kind: 'course', s: title, key }); para(about, 'dim', 24); gap(); }
  } else {
    const c = H.ch[ch];
    if (!c) { para('(This chapter is still loading.)', 'dim'); laid = { key: '', lines: L }; return L; }
    if (ch === 'machine') { L.push({ t: 'tut', kind: 'learn', s: 'NEW HERE? LEARN: TUTORIALS, COURSES, LESSONS', key: 'tutorials' }); gap(); }
    para(c.lead); gap();
    for (const t of H.tuts) if (t.chapters?.includes(ch)) {
      L.push({ t:'tut', s:'TRY IT   '+t.title+'  ('+t.steps.length+' STEPS)', key:t.key });
      para(t.about,'dim',24); gap();
    }
    for (const p of c.about || []) { para(p); gap(); }
    if ((c.areas || []).length) { L.push({ t: 'h', s: c.parts || 'THE PARTS OF THE PAGE' }); gap(); }
    for (const a of c.areas || []) {
      L.push({ t: 'sub', s: a.name + (a.where ? '  (' + a.where.toUpperCase() + ')' : '') });
      para(a.text);
      if (a.pic && PICS[a.pic]) { gap(); for (let j = 0; j < PIC_ROWS; ++j) L.push({ t: 'pic', key: a.pic, j }); } // (a moving picture: rows it spans, drawn once)
      for (const id of a.cmds || []) L.push({ t: 'cmd', id, x: 12 });
      gap();
    }
    if ((c.howto || []).length) { L.push({ t: 'h', s: 'HOW TO' }); gap(); }
    for (const h of c.howto || []) {
      L.push({ t: 'sub', s: h.title.toUpperCase(), key: h.key });
      h.steps.forEach((s, i) => { const ls = G.wrap(s, w - 24); ls.forEach((l, j) => L.push({ t: 'p', s: (j ? '' : String(i + 1) + '.'), x: 0 }, { t: 'p', s: l, x: 24 })); });
      gap();
    }
  }
  // (a numbered step is its number and its words on one row: fold each pair)
  /** @type {Line[]} */
  const out = [];
  for (let i = 0; i < L.length; ++i) { const l = L[i], n = L[i + 1]; if (l.t === 'p' && l.x === 0 && n && n.t === 'p' && n.x === 24 && /^(\d+\.)?$/.test(l.s || '')) { out.push({ t: 'p', s: n.s, x: 24, key: l.s }); ++i; } else out.push(l); }
  laid = { key: k, lines: out };
  return out;
}
/** a command's label, read as the registry gives it
 * @param {string} id */
const labelOf = id => { try { return C.labelOf(id, {}) || id; } catch (e) { return id; } };
/** @param {string} id */
const cmdIcon = id => { const ic = C.iconOf(id, {}); return ic && rowSize(ic) ? ic : null; };
/** @param {string} id */
const tipOf = id => { try { return C.tipOf(id, {}) || ''; } catch (e) { return ''; } };
// ---- where the looked-up control is: scrolled to and lit, once a time it is asked for
let shownVisit = ''; // (the visit shown: its count, with where it went, so a count that starts again is still a new visit)

/** @param {Rect} r */
function draw(r) {
  if (U.help.ch === 'icons' && window.S88App.iconEditor.current) return V.iconEditor(r, false);
  const ch = U.help.ch;
  // (THE ICONS, drawn once a studio: under MORE, not in the chapters)
  const c = V.header(r, 'HELP', 'mHELP', { actions: [
    C.when('help.show', { ch }) && { id: 'hp.show', cmd: 'help.show', args: { ch }, label: 'SHOW ME', w: 96 },
    { id: 'hp.more', cmd: 'menu.more', label: 'MORE', icon: null, menuW: 200, menu: [{ cmd: 'help.chapter', args: { ch: 'icons' }, label: 'THE ICONS', icon: 'pencil' }] },
    { id: 'hp.back', cmd: 'help.back', label: '' }] });
  // the chapters
  // (LEARN second, under THE MACHINE: Paul, 2026-12-12, "I don't know how to do a tutorial or get one to work")
  const keys = H.CHAPTERS.slice(0, 1).concat(['tutorials'], H.CHAPTERS.slice(1), H.EXTRA.filter(k => k !== 'tutorials' && k !== 'icons')), lx = c.x + 8, ly = c.y, lh = c.h - 8;
  K.list('hp.ch', lx, ly, LEFT, lh, { n: keys.length, rowH: 20, sel: keys.indexOf(ch), cmd: 'help.chapter',
    tip: i => 'Read ' + titleOf(keys[i]), click: i => C.exec('help.chapter', { ch: keys[i] }),
    draw: (i, x, y, w, h, hv, sel) => { const ic = iconOf(keys[i]); if (rowSize(ic)) G.icon(ic, x + 5, y + (h - rowSize(ic)) / 2, sel ? 'white' : 'ink', null, rowSize(ic));
      K.elide('hp.ch.' + i, x + 24, y + h / 2, w - 28, titleOf(keys[i]), sel ? 'white' : 'ink', 'ui'); } });
  // the chapter, on paper
  const tx = lx + LEFT + 10, tw = c.x + c.w - 8 - tx, ww = tw - 2 * PAD - K.SB();
  const lines = layout(ch, ww), sc = K.scrolls['hp.text'] = K.scrolls['hp.text'] || { v: 0 };
  const lit = U.help.topic ? lines.findIndex(l => l.t === 'sub' && l.key === U.help.topic) :
    U.help.cmd ? lines.findIndex(l => l.t === 'cmd' && l.id === U.help.cmd) : -1;
  const visit = (U.help.visit ?? 0) + '|' + ch + '|' + (U.help.topic || '') + '|' + (U.help.cmd || '');
  if (shownVisit !== visit && laid.key) {
    sc.v = Math.max(0, lit - (U.help.topic ? 0 : 4));
    shownVisit = visit;
  }
  K.list('hp.text', tx, ly, tw, lh, { n: lines.length, rowH: ROW, plain: true, sel: lit, cmd: 'view.scroll',
    tip: i => { const l = lines[i]; return l.t === 'icon' ? 'Edit ' + l.icon : l.t === 'cmd' ? tipOf(String(l.id)) || labelOf(String(l.id)) : l.t === 'tut' ? ({ course: 'Start this course', lesson: 'Start this guided study', learn: 'Read LEARN' }[String(l.kind)] || 'Start this tutorial') : l.t === 'hear' ? C.tipOf('help.hear', { type: String(l.key) }) : 'The manual: scroll to read on'; },
    click: i => { const l = lines[i]; if (l.t === 'icon') C.exec('icon.edit', { name: String(l.icon) }); else if (l.t === 'tut') learn(l); else if (l.t === 'hear') C.exec('help.hear', { type: String(l.key) }); },
    cmds: ['icon.edit', 'view.scroll', 'tutorial.start', 'help.hear', 'course.open', 'console.line', 'help.chapter'],
    bare: i => lines[i].t === 'pic', // (a picture's rows: its own, no row to click)
    draw: (i, x, y, w, h, hv, sel) => { const l = lines[i], top = i - (l.j || 0); row(l, i, x + PAD, y, w - 2 * PAD, h, sel, l.t === 'pic' && top >= sc.v && top + PIC_ROWS <= sc.v + Math.floor((lh - 1) / ROW)); } });
}
// LEARN's courses and lessons (ui/spl/courses, ui/spl/lessons), each started from its line
const COURSES = [['counterpoint', 'COUNTERPOINT  (9 PHASES)', 'Follow the cello and write the oboe part. Learn the five species after Fux, from one note at a time to a piece of your own.'],
  ['harmony', 'HARMONY  (9 PHASES)', 'Four voices, as the chorale books taught it: triads, spacing, cadences, the dominant seventh, a tune of your own harmonised.'],
  ['bass', 'BASS LINES  (9 PHASES)', 'Roots, fifths, walking and riffs under a chord sequence.'],
  ['drums', 'DRUM GROOVES  (9 PHASES)', 'Backbeats, fills and feel, one family of grooves at a time.']];
const LESSONS = window.S88App.studies;
V.startStudy = key => {
  const start = (/** @type {boolean} */ save) => {
    C.exec('console.line', { value: 'lesson ' + key + ' guided' + (save ? ' save' : '') });
  };
  K.ask({ title: 'START A STUDY', icon: 'studyNotes',
    text: 'This opens a new piece. Save a copy of your song in Files first? Existing copies stay as they are.',
    buttons: [
      { label: 'CANCEL', act: () => {} },
      { label: 'START ONLY', act: () => start(false) },
      { label: 'SAVE & START', primary: true, act: () => start(true) }
    ], enter: () => { K.dialog = null; start(true); } });
};
/** a LEARN line clicked: a tutorial, a course or a lesson started, or LEARN read @param {Line} l */
function learn(l) {
  const key = String(l.key);
  if (l.kind === 'course') C.exec('course.open', { name: key });
  else if (l.kind === 'lesson') V.startStudy(key);
  else if (l.kind === 'learn') C.exec('help.chapter', { ch: key });
  else C.exec('tutorial.start', { key });
}
/** @param {Line} l @param {number} i @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} sel @param {boolean} [first] a picture: all of it in view */
function row(l, i, x, y, w, h, sel, first) {
  const cy = y + h / 2, ink = sel ? 'white' : 'ink';
  if (l.t === 'pic') { if (!l.j && first) PICS[String(l.key)]('hp.pic.' + l.key, x + 12, y, Math.min(w - 24, 420), PIC_ROWS * h - 6); return; } // (drawn whole, when all of it is in view)
  if (l.t === 'title') { G.fill(x - PAD + 1, y + 1, w + 2 * PAD - 2, h - 2, 'g3'); K.elide('hp.t', x, cy, w, String(l.s), 'white', 'ui'); return; }
  if (l.t === 'h') { K.elide('hp.h.' + i, x, cy, w, String(l.s), 'select', 'ui'); G.fill(x, y + h - 2, Math.min(w, G.tw(String(l.s), 'ui')), 1, 'select'); return; }
  if (l.t === 'sub') { K.elide('hp.s.' + i, x, cy, w, String(l.s), sel ? 'white' : 'g3', 'ui'); return; }
  if (l.t === 'p' || l.t === 'dim') { const lx = x + (l.x || 0); if (l.key) G.text(x + 4, cy, l.key, 'g5', 'ui'); G.text(lx, cy, String(l.s), l.t === 'dim' ? 'g5' : ink, 'ui'); return; } // (a line of a paragraph, wrapped to its width already: drawn as it is)
  if (l.t === 'icon') { const n = String(l.icon), s = rowSize(n); if (s) G.icon(n, x + 2, y + (h - s) / 2, 'ink', 'amber', s); G.text(x + (l.x || 0), cy, String(l.s), ink, 'ui'); return; }
  if (l.t === 'hear') { const hx = x + (l.x || 0); G.icon('speaker', hx, y + (h - 12) / 2, ink, null, 12); K.elide('hp.hear.' + i, hx + 18, cy, w - 18 - (l.x || 0), String(l.s), sel ? 'white' : 'select', 'ui'); return; }
  if (l.t === 'tut') { G.icon('play', x + 2, y + (h - 12) / 2, ink, null, 12); K.elide('hp.tut.' + i, x + 24, cy, w - 24, String(l.s), sel ? 'white' : 'select', 'ui'); return; }
  if (l.t === 'cmd') {
    const id = String(l.id), ic = cmdIcon(id), lx = x + (l.x || 0);
    if (ic) G.icon(ic, lx, y + (h - rowSize(ic)) / 2, ink, 'amber', rowSize(ic));
    const lw = Math.min(180, Math.floor(w * 0.36));
    K.elide('hp.c.' + i, lx + 20, cy, lw, labelOf(id), ink, 'ui');
    K.elide('hp.ct.' + i, lx + 26 + lw, cy, w - (l.x || 0) - 26 - lw, tipOf(id), sel ? 'white' : 'g5', 'ui');
  }
}

// ======================================================================= the tutorial's line, in the status bar's place
// The pointer is painted on the display, never dispatched as input.
const arrow=['#','##','#o#','#oo#','#ooo#','#oooo#','#ooooo#','#oooooo#','#ooooooo#','#oooo#####','#oo#oo#','#o##oo#','##  #oo#','    #oo#','     ##'];
/** @param {number} x @param {number} y @param {number} size */
V.tutorialPointer=(x,y,size)=>{
  arrow.forEach((row,j)=>{
    for (let i=0;i<row.length;i++) if (row[i]!==' ')
      G.fill(x+i*size,y+j*size,size,size,row[i]==='#'?'black':'amber');
  });
};
// Listening studies use the transport as their clock. The footer's buttons
// dispatch the very same actions a console player can type.
V.studyTarget=(x,y,w,h,first)=>{
  G.frame(x,y,w,h,'amber',2);
  if (first && !K.drag) V.tutorialPointer(Math.round(x+w/2),Math.round(y+h/2),U.lo?.on?1:2);
};
V.studyStrip=()=>{
  const guide=window.S88App.studyGuide();
  if (!guide) return;
  const lo=!!U.lo?.on, w=G.W, y=G.H-(lo?56:66), bar=lo?5:10;
  const roll=K.hits.find(h=>['roll.grid','dg.grid','st.notes','lo.n.grid'].includes(h.id));
  const top=lo?29:roll?.y ?? 85, left=lo?0:Math.max(0,(roll?.x ?? 200)-(roll?.id==='dg.grid'?100:roll?.id==='st.notes'?70:42));
  const bottom=lo?y:roll && roll.id==='roll.grid' && !guide.actions.some(a=>a.cmd==='lane.set')?roll.y+roll.h:y;
  K.overlayBegin(1);
  try {
    G.alpha(.7);
    G.fill(0,0,w,top,'black'); G.fill(0,top,left,bottom-top,'black');
    G.fill(0,bottom,w,Math.max(0,y-bottom),'black'); G.alpha(1);
    G.frame(left,top,w-left,bottom-top,'amber');
    G.fill(0,y,w,G.H-y,'g2'); G.fill(0,y,w,bar,'g5');
    G.fill(0,y,Math.floor(w*(guide.at+guide.progress)/guide.total),bar,'plus');
    for (let i=1;i<guide.total;i++) G.fill(Math.floor(i*w/guide.total),y,2,bar,'g2');
    const last=guide.at===guide.total-1;
    const label=guide.progress<1?'SKIP':last?'FINISH':'NEXT';
    const nav=(/** @type {string} */ id,/** @type {string} */ title)=>({id,cmd:'console.line',args:{value:'lesson '+id},label:title});
    /** @type {{id:string,cmd:string,args:CommandArgs,label:string}[]} */
    const controls=[nav('leave','LEAVE'),nav('again','HEAR'),nav('details','MORE')];
    if (guide.at) controls.splice(1,0,nav('back','BACK'));
    const back=guide.track!==U.track?{cmd:'track.select',args:{t:guide.track}}
      :guide.pattern!=null && guide.pattern!==V.patternIndex(U.track)?{cmd:'pattern.launch',args:{i:guide.pattern}}
      :lo && guide.pad!=null && U.pad!==guide.pad?{cmd:'drum.pad',args:{pad:guide.pad,tap:true}}:null;
    const away=!!back;
    if (guide.wrong && guide.pattern!=null) controls.push({id:'undo',cmd:'edit.undo',args:{},label:'UNDO'});
    const tries=back?[{...back,label:'RETURN',hint:'Return to the exercise'}]:guide.actions;
    const buttons=[...controls,...tries.map((a,i)=>({...a,id:'try'+i})),nav('next',label)];
    const widths=buttons.map(b=>Math.max(lo?28:74,G.tw(b.label,'small')+8));
    const space=w-widths.reduce((x,y)=>x+y,0);
    let bx=lo?0:space;
    const tw=(lo?w:bx)-12, font=lo?'small':'ui';
    const message=away && !guide.wrong
      ? back.cmd==='drum.pad'?'Choose Return to select the highlighted drum.':'Choose Return to get back to this part.'
      : guide.text;
    const lines=G.wrap(message,tw,font);
    if (!lo) K.elide('study.heading',6,y+20,tw,(guide.at+1)+'/'+guide.total+'   '+guide.title.toUpperCase(),'amber','small');
    K.elide('study.prompt1',6,y+(lo?11:37),tw,lines[0],guide.wrong?'amber':'white',font);
    if (lines.length>1) K.elide('study.prompt2',6,y+(lo?23:53),tw,lines.slice(1).join(' '),'white',font);
    K.region(0,y,w,G.H-y,{id:'study.footer',cmd:'console.line',args:{value:'lesson details'},tip:'Read the full step in the console',click:()=>C.exec('console.line',{value:'lesson details'})});
    if (!away && !guide.busy) for (const a of guide.actions) {
      if (!['step.slide','step.accent','step.gate'].includes(a.cmd)) continue;
      const row=K.hits.find(h=>lo?h.id.startsWith('lo.n.fl') && h.cmd===a.cmd && h.args?.s===a.args.s:h.id==='st.'+a.cmd.slice(5));
      if (!row) continue;
      const count=lo?1:Math.ceil(V.pattern().len/window.S88App.notesParts.ZX[U.roll.zx]);
      const cell=row.w/count, col=lo?0:a.args.s-U.roll.xs;
      if (col<0 || col>=count) continue;
      const x=Math.round(row.x+cell*col);
      G.frame(x,row.y,Math.ceil(cell),row.h,'amber');
      if (a===guide.actions[0]) V.tutorialPointer(x+Math.floor(cell/2),row.y+Math.floor(row.h/2),lo?1:2);
    }
    buttons.forEach((b,i)=>{
      const bw=lo?widths[i]+Math.floor(space*(i+1)/buttons.length)-Math.floor(space*i/buttons.length):widths[i];
      const action=b.id.startsWith('try');
      K.button('study.'+b.id,bx,y+(lo?30:23),bw-2,lo?26:32,{cmd:b.cmd,args:b.args,
        label:G.fit(b.label,bw-6,'small'),icon:null,font:'small',primary:b.id==='next' && guide.progress===1,
        disabled:guide.busy,...(action?{face:'amber'}:{}),tip:'hint' in b?b.hint:b.label});
      bx+=bw;
    });
  } finally { K.overlayBegin(0); }
};
// Locate the real control again after each page, scroll or zoom change.
/** @param {number} y @param {number} w @param {number} top */
V.tutorialFocus=(y,w,top)=>{
  const t=H.tut(),s=H.step();
  if (!t) return;
  const notes=H.noteGoal(), steps=H.stepGoal(), goal=H.drumGoal(), ready=H.stepReady(), color=ready?'plus':'amber';
  const tool=H.noteTool();
  const ids=s?.cmds || [s?.cmd];
  const sweep=H.sweepGoal();
  const trim=H.trimGoal();
  const undo=H.arrangeGoal()?.undo;
  const arrange=!undo && !top && U.page==='arrange' && !s?.focus ? V.arrangeFocus : undefined;
  const prompt=top && steps ? V.lo?.stepPrompt(steps) : null;
  // a focus may name alternatives, A|B: the first drawn (the filter's cube: its pad in SLICES, else its point in WIRE)
  const focusId=s?.focus?.includes('|') ? s.focus.split('|').find(id=>K.byId(id)) ?? '' : s?.focus;
  const target=s && !K.dialog && !U.lo?.sheet && (arrange?.rect || K.hits.find(h=>{
    if (h.y<top || h.y+h.h>y+(top?4:0) || h.id.startsWith('tut.')) return false;
    if (undo) return h.cmd==='edit.undo';
    if (trim) {
      if (top && !K.byId('lo.seq.trim')) return h.id==='lo.seq.length' && h.args?.k===trim.k;
      return h.trimEdge?.ch===0 && h.trimEdge.start===trim.start;
    }
    if (s.cmd==='vid.scrub' && s.bar) return h.id===(top?'lo.seq.ruler':'vid.tl.ruler');
    if (sweep?.wrongTrack && !top) return h.id==='trk.'+sweep.track;
    if (s.cmd==='pattern.len' && s.part && H.partAction(s.part)) return false;
    if (tool) return h.id===tool.focus;
    if (steps) return h.id===(prompt?.id ?? steps.focus);
    if (top && s.cmd==='patch.value') return h.cmd===s.cmd && h.args?.key===s.args?.key;
    if (goal) return h.id===(!top?'dg.grid':U.lo.page?'lo.n.pgL':U.lo.dtool?'lo.n.tool':
      U.pad!==goal.pad || ready?'lo.n.pad'+goal.pad:
      'lo.n.st'+((goal.extra[0] ?? goal.missing[0] ?? 1)-1));
    if (s.mark && h.paintView) {
      const {zx,vw}=h.paintView, mid=window.S88App.paint.W/2;
      return s.mark.side==='left' ? zx<mid : zx+vw>mid;
    }
    if (s.focus) return h.id===(top && s.focus==='roll.grid'?'lo.n.grid':focusId);
    return ids.some(cmd=>cmd && (h.cmd===cmd || h.cmds?.includes(cmd))) &&
      Object.entries(s.args || {}).every(([k,v])=>h.args?.[k]==null || h.args[k]===v);
  }));
  if (target) {
    const label=!top && steps?.focus.startsWith('st.') && K.hits.find(r=>r.id.startsWith('st.l') && r.y===target.y);
    const range=notes && !ready ? [notes.first,Math.max(notes.last,notes.edge||0)] : s?.part?.range, grid=V.tutorialGrid;
    const box=sweep && /** @type {Rect & {controlRect?:Rect}} */ (target).controlRect;
    let x=box?box.x:label?label.x:target.x, tw=box?box.w:target.x+target.w-x;
    const {paintView:view,trimEdge,videoRuler}=/** @type {Rect & Partial<RegionOpts>} */(target);
    let dragPath;
    if (videoRuler) {
      const bar=H.guideBar();
      if (bar!=null) {
        const a=target.x+(bar-1-videoRuler.first)*videoRuler.unit;
        const l=Math.max(target.x,Math.round(a));
        const r=Math.min(target.x+target.w,Math.round(a+videoRuler.unit));
        if (r>l) { x=l; tw=r-l; }
      }
    }
    if (trim && trimEdge && trim.bars) {
      const ruler=K.byId(top?'lo.seq.ruler':'vid.tl.ruler');
      if (ruler) {
        const from=x+tw/2, dx=Math.round((trim.wanted-trim.bars)*trimEdge.unit);
        const to=Math.max(ruler.x,Math.min(ruler.x+ruler.w,from+dx));
        const right=Math.min(ruler.x+ruler.w,Math.ceil(Math.max(from,to)+tw/2));
        x=Math.max(ruler.x,Math.floor(Math.min(from,to)-tw/2));
        tw=right-x;
        dragPath=[(from-x)/tw,.5,(to-x)/tw,.5];
      }
    }
    if (s?.mark && view) {
      const mid=Math.round(view.x+(window.S88App.paint.W/2-view.zx)*view.scale);
      if (mid>x && mid<x+tw) {
        if (s.mark.side==='left') tw=mid-x;
        else { tw=x+tw-mid; x=mid; }
      }
    }
    if (prompt && steps?.focus==='st.gate' && !steps.marks.length) {
      const last=K.byId('lo.n.sp7');
      if (last) tw=last.x+last.w-x;
    }
    if (!tool && range && grid && s?.part && !H.partAction(s.part) && s.focus==='roll.grid') {
      const left=Math.max(x,Math.round(grid.x+(range[0]-1)*grid.step));
      const right=Math.min(x+tw,Math.round(grid.x+range[1]*grid.step));
      if (right>left) { x=left; tw=right-left; }
    }
    const row=goal && !top ? target.h/8 : target.h;
    const ty=target.y+(goal && !top ? goal.pad*row : 0), h=Math.min(row,y-ty);
    G.alpha(.7);
    // Leave the picture at full brightness when comparing the two marks.
    const picture=videoRuler && s?.midFade && K.byId(top?'lo.seq.full':'vid.pic');
    if (picture && picture.y>=top && picture.y+picture.h<=ty) {
      G.fill(0,top,w,picture.y-top,'black');
      G.fill(0,picture.y,picture.x,picture.h,'black');
      G.fill(picture.x+picture.w,picture.y,w-picture.x-picture.w,picture.h,'black');
      G.fill(0,picture.y+picture.h,w,ty-picture.y-picture.h,'black');
    } else G.fill(0,top,w,ty-top,'black');
    G.fill(0,ty,x,h,'black');
    G.fill(x+tw,ty,w-x-tw,h,'black');
    const ruler=top && s?.loopTrack!=null && target===K.byId('lo.ar.bars') && V.loopRulerRect;
    if (ruler && ruler.y>=ty+h && ruler.y+ruler.h<=y) {
      G.fill(0,ty+h,w,ruler.y-ty-h,'black');
      G.fill(0,ruler.y,ruler.x,ruler.h,'black');
      G.fill(ruler.x+ruler.w,ruler.y,w-ruler.x-ruler.w,ruler.h,'black');
      G.fill(0,ruler.y+ruler.h,w,y-ruler.y-ruler.h,'black');
    } else G.fill(0,ty+h,w,(arrange?.bottom ?? y)-ty-h,'black');
    if (arrange && arrange.bottom<y) G.fill(arrange.right,arrange.bottom,w-arrange.right,y-arrange.bottom,'black');
    G.alpha(1); G.frame(x,ty,tw,h,color);
    const mark=label && V.stepPointer;
    let path=dragPath ?? (mark ? [(mark.x-x)/tw,(mark.y-ty)/h,(mark.x-x)/tw,(mark.y+mark.dy-ty)/h] : undo ? [.5,.5] : s?.pointer);
    if (sweep?.wrongTrack) path=undefined;
    else if (sweep && path?.length===4) {
      // Keep the name and readout bright. The pointer travels only on the bar.
      const [a,b,c,d]=path, px=(/** @type {number} */ f)=>(target.x-x+target.w*f)/tw, back=sweep.direction*(c-a)>0;
      // (a small target, a cube's point: the pointer sets out from where it is, as far as along a bar, and back)
      const mid=(target.x-x+target.w/2)/tw, far=(c-a)*160/tw;
      path=target.w<48?[mid,(b+d)/2,mid+(back?-far:far),(b+d)/2]:back?[px(c),d,px(a),b]:[px(a),b,px(c),d];
    }
    if (prompt && steps?.focus==='st.notes' && prompt.id.startsWith("lo.n.sp")) path=[.5,.7,.5,.3];
    if (!tool && notes && !ready && grid && s?.focus==='roll.grid') {
      const rh=grid.height, py=notes.pitch!=null && grid.row?.(notes.pitch);
      const start=grid.x+(notes.edge!=null ? notes.edge*grid.step-Math.min(3,grid.step/5) : (notes.first-.5)*grid.step);
      const end=grid.x+(notes.last-.5)*grid.step;
      if (typeof py==='number' && rh && py>=ty && py+rh<=ty+h) {
        G.frame(x,Math.round(py),tw,Math.round(rh),color,2);
        const keys=top && K.byId('lo.n.keys');
        if (keys && notes.pitch!=null && rh>=10) {
          G.fill(keys.x,py,keys.w,rh-1,color);
          K.elide('tut.key',keys.x+2,py+rh/2,keys.w-3,V.noteName(notes.pitch),'ink','small');
        }
        const cy=(py+rh/2-ty)/h;
        if ((!notes.repair || notes.edge!=null) && start>=x && start<x+tw && end>=x && end<x+tw) path=[(start-x)/tw,cy,(end-x)/tw,cy];
      } else if (notes.pitch==null && !notes.repair && start>=x && end<x+tw) {
        path=[(start-x)/tw,.5,(end-x)/tw,.5];
      }
    }
    if (path && !ready && !K.drag) {
      const elapsed=K.now()-(U.help.started ?? 0);
      const t=Math.max(0,Math.min(1,(elapsed-600)/1400));
      const [x0,y0,x1=x0,y1=y0]=path;
      if (elapsed<3600) V.tutorialPointer(Math.round(x+tw*(x0+t*(x1-x0))),Math.round(ty+h*(y0+t*(y1-y0))),top?1:3);
    }
  }
  const n=t.steps.length, height=top?4:9;
  G.fill(0,y,w,height,'g5');
  const progress=H.markGoal()?.progress ?? sweep?.progress ?? H.listening()?.progress ?? (notes ? notes.count/notes.total : steps ? steps.count/steps.total : goal ? goal.count/(goal.total+goal.extra.length) : Number(!!ready));
  G.fill(0,y,Math.floor(w*(U.help.step+progress)/n),height,'plus');
  for (let i=1;i<n;i++) G.fill(Math.floor(i*w/n),y,1,height,'g2');
};
/** @param {number} y @param {number} w the status bar's top and width (18 high): true when a tutorial took it */
V.tutorialStrip = (y, w) => {
  const t = H.tut(); if (!t) return false;
  const s = H.step(), n = t.steps.length, at = Math.min(U.help.step, n);
  const ready=H.stepReady(), goal=H.drumGoal();
  y=580;
  G.fill(0,y,w,60,'g2');
  V.tutorialFocus(y,w,0);
  y+=20;
  const count=(s?at+1:n)+'/'+n;
  const part=s?.part, page=s?.page;
  const action=part && H.partAction(part), args=part?{k:part.k,t:part.t}:{};
  const back=action && C.can(action,args), copy=action==='cell.copyNotes';
  let text=s?.text || t.finish || 'What would you change on a second listen? Save a version to come back to.';
  if (goal) text=goal.label+'  '+goal.count+'/'+goal.total+'   '+goal.hint+
    (goal.extra.length?' Click the marked hit again to clear it.':' '+text);
  const steps=H.stepGoal();
  if (steps) text=steps.hint || (steps.total>1 ? steps.count+'/'+steps.total+'   ' : '')+text;
  const notes=H.noteGoal();
  if (notes && !ready) text=H.noteTool()?.hint || notes.count+'/'+notes.total+'   '+notes.hint+' '+text;
  const clip=s && H.clipTarget(s);
  if (clip?.need) text=({
    trim:'Drag the dotted end of the first clip back to bar '+s?.clipBar+'.',
    place:'Place the painting again on layer 1 at bar '+s?.clipBar+'.',
    mirror:'On the second clip, choose MANGLE, then MIRROR and APPLY to bring back the reflection.',
    bypass:'Choose BYPASS on the second clip to see the original before restoring the reflection.',
    restore:'Choose RESTORE on the second clip to see the reflection before the dissolve.',
    dissolve:'On the second clip, choose DISSOLVE again before dragging across the change.'
  })[clip.need];
  if (!ready && (back || (page && page!==U.page && C.get('go.'+page)))) {
    const label=back && part ? copy?'COPY NOTES':window.S88.song.tracks[part.t].name.slice(0,8)+' · '+(part.k+1) : V.page(page || '')?.name;
    if (back && part) text=copy?'These notes are shared again. Choose COPY NOTES to change just section '+(part.k+1)+'.':
      'Open '+label+' to work on the pattern in section '+(part.k+1)+'.';
    K.button('tut.go',4,y+3,116,24,{cmd:back?action:'go.'+page,args:back?args:{},
      label,icon:back?(copy?'dup':'pPattern'):V.page(page || '')?.icon,font:'small',primary:true,
      tip:back?text:'Go to '+label+' for this step'});
    K.label('tut.count',124,y+15,48,count,'white','small','center');
  } else {
    G.icon('mHELP', 6, y + 8, 'white', null, 12);
    K.elide('tut.where', 22, y + 15, 150, t.title+' '+count, 'white', 'small');
  }
  const bw = 78, bx = w - 38;
  K.button('tut.stop', bx, y + 3, 32, 24, { cmd: 'tutorial.stop', label: '', icon: 'windowClose', tip: s ? 'End tutorial' : 'Close tutorial' });
  if (s) K.button('tut.skip', bx - 4 - bw, y + 3, bw, 24, { cmd: 'tutorial.skip', label:ready?'NEXT':'SKIP', icon:null, primary:ready });
  else K.button('tut.save', bx - 4 - bw, y + 3, bw, 24, { cmd: 'file.saveAs', args: { checkName: true }, label: 'SAVE AS', icon: null, font: 'small', primary: true });
  const tx = 176, tw = bx - 4 - bw - 8 - tx;
  const arrangement=H.arrangeGoal();
  const listen=H.listening(), sweep=H.sweepGoal();
  if (sweep?.hint) text=sweep.hint;
  if (listen) text='Section '+(listen.section+1)+'   '+listen.hint;
  const mistake=H.markGoal()?.hint || arrangement?.hint || (!clip?.need && (H.fadeHint() || U.help.mistake));
  const done=arrangement?.count?arrangement.count+'. '+(s?.done || 'Choose Next.'):s?.done;
  const lines=G.wrap(ready?(done || 'Done. Choose Next when you are ready.'):(mistake?mistake+' ':'')+text,tw,'ui');
  K.elide('tut.step',tx,y+(lines.length>1?7:15),tw,lines[0],ready?'plus':mistake || notes?.repair?'amber':'white','ui');
  if (lines.length>1) K.elide('tut.more',tx,y+23,tw,lines.slice(1).join(' '),'white','ui');
  return true;
};
})();
