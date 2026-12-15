// STELLATE 88 page: STUDIOS. Closed, the studios as big tiles: the rooms (a lesson each: East Coast, Fux), the loop
// studios (Acid, Pulse) and the editor studios (Tape, Oscillator, Grains, Loss). Open, a room: its surface (the rack,
// drawn big, or the counterpoint roll), the few knobs it chose drawn big beside it, and the lesson along the bottom:
// GOAL, SHOW, DO, RECAP. The lesson's logic and the room's commands are os/app/rooms.js; the room itself is SPL
// (ui/spl/studios/NAME.spl, use "room").
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const clamp = window.S88Host.clamp;
V.add({ key: 'studios', name: 'STUDIOS', icon: 'studioEast', tip: 'Small rooms with chosen instruments, a surface to play them and a lesson', draw });
K.SCROLL_EXEMPT['^room\\.surface$'] = 'a studio surface: the rack scrolls itself, the roll is the Notes page\'s';

// the editor studios: on HI-RES a screen of their own (v-studio-tools.js), on LO-RES its STUDIOS card
A.openEditorStudio = (/** @type {string} */ id) => { if (U.lo.on) V.lo.openStudio(id); else C.exec('studio.open', { name: id }); };

const TAG_COL = /** @type {Record<string, Colour>} */ ({ LESSON: 'mG', LOOPS: 'mO', TOOLS: 'mB', MINE: 'mP' });
/** @param {Rect} r */
function draw(r) {
  if (A.room()) return room(r);
  if (/** @type {any} */ (V).toolStudio && /** @type {any} */ (V).toolStudio.on()) return /** @type {any} */ (V).toolStudio.draw(r); // (ACID, TAPE, LOSS ...: v-studio-tools.js)
  const c = V.header(r, 'STUDIOS', 'studioEast');
  G.fill(c.x, c.y - 6, c.w, c.h + 6, 'desk');
  const intro = 'A studio is a small room: a few instruments chosen for you, a surface to play them and a lesson. Switch the lesson off to just play.';
  G.wrap(intro, c.w - 28, 'ui').slice(0, 2).forEach((l, i) => K.elide('st.intro' + i, c.x + 14, c.y + 8 + i * 13, c.w - 26, l, 'g12', 'ui'));
  const tiles = A.roomTiles(), cols = tiles.length > 16 ? 5 : 4, gap = 12, // (more than four rows of four: five across)
   tw = Math.floor((c.w - 28 - gap * (cols - 1)) / cols), rows = Math.max(1, Math.ceil(tiles.length / cols));
  const th = Math.max(96, Math.min(168, Math.floor((c.h - 40 - gap * (rows - 1)) / rows))); // (your own studios make a third row: the tiles shrink to fit)
  tiles.forEach((t, i) => {
    const x = c.x + 14 + (i % cols) * (tw + gap), y = c.y + 34 + Math.floor(i / cols) * (th + gap);
    if (y + th > c.y + c.h) return;
    const hot = K.mouse.x >= x && K.mouse.x < x + tw && K.mouse.y >= y && K.mouse.y < y + th;
    G.bevel(x, y, tw, th, true, hot ? 'faceHi' : 'face');
    G.fill(x + 2, y + 2, tw - 4, 52, t.kind === 'room' ? 'ink' : 'desk2');
    G.icon(t.icon, x + 12, y + 8, 'white', 'amber', 24);
    G.icon(t.icon, x + tw - 34, y + 30, 'white', 'amber', 12);
    K.label('st.title' + i, x + 46, y + 22, tw - 56, t.title, 'white', 'title');
    const tag = t.tag, tc = TAG_COL[tag] || 'g8', tgw = G.tw(tag, 'small') + 10;
    G.fill(x + 46, y + 36, tgw, 11, tc); K.elide('st.tag' + i, x + 51, y + 41.5, tgw - 4, tag, 'black', 'small');
    const done = t.kind === 'room' ? A.roomProgress(t.id) : 0;
    const take = t.kind === 'room' && A.roomTakes(t.id) ? ' · YOUR TAKE' : '';
    if (done || take) K.label('st.done' + i, x + 52 + tgw, y + 41.5, tw - 92 - tgw, (done ? done + ' DONE' : '') + (done ? take : take.slice(3)), 'g11', 'small');
    { const all = G.wrap(t.about, tw - 20, 'ui'), n = Math.max(1, Math.floor((th - 70) / 14)), shown = all.slice(0, n); if (all.length > n) shown[n - 1] = G.fit(shown[n - 1] + '…', tw - 18, 'ui'); // (cut short: it says so)
      shown.forEach((line, j) => K.elide('st.about' + i + '.' + j, x + 10, y + 68 + j * 14, tw - 18, line, 'ink', 'ui')); }
    const cmd = t.kind === 'room' ? 'room.open' : 'studio.open'; // (the loops and the tools: a HI-RES screen each, v-studio-tools.js)
    K.region(x, y, tw, th, { id: 'st.tile.' + t.id, cursor: 'hand', cmd, args: { name: t.id }, tip: 'Open the ' + t.title + ' studio',
      click: () => C.exec(cmd, { name: t.id }) });
  });
}

// ---- an open room
/** @param {Rect} r */
function room(r) {
  const spec = /** @type {any} */ (A.room()), lessonOn = !!U.room.lesson;
  A.roomTick();
  const icon = (A.roomTiles().find(t => t.id === U.room.id) || { icon: 'studioEast' }).icon;
  if (spec.surface === 'counterpoint') return fux(spec, r, icon); // (FUX: its own grid, the lesson flowing under it)
  const st0 = /** @type {any} */ (A.roomStep()), writing = spec.surface === 'band' && !!st0 && !!st0.section && st0.part != null;
  // what the room shows now: a surface of its own (mix, chords, form: v-room-surfaces.js), listening, writing a part
  // (that alone, big), or the room whole. The header's actions follow it: LEAVE always, the rest where they apply
  const own = !U.room.finished && V.roomViews && V.roomViews[spec.surface], ear = !U.room.finished && spec.surface === 'ear', part = writing && lessonOn && !U.room.finished;
  const leave = { id: 'room.leave', cmd: 'room.leave', label: 'LEAVE' };
  const c = V.header(r, spec.title, icon, { actions: own || ear ? [leave]
    : part ? [leave, { id: 'room.lesson', cmd: 'room.lesson', label: 'ALL TOOLS', tip: 'Every tool of NOTES, and the lesson put away' }]
    : [{ id: 'room.copyBtn', cmd: 'room.copy', label: 'MAKE YOUR OWN' }, spec.surface === 'rack' && { id: 'room.freshBtn', cmd: 'room.fresh', label: 'START FRESH' }, leave,
      { id: 'room.lesson', cmd: 'room.lesson', label: 'LESSON' }, { id: 'room.edit', cmd: 'room.edit', label: 'OPEN IN EDITOR', primary: true }] });
  if (own) { V.spot = r; return V.roomViews[spec.surface](spec, c.x, c.y, c.w, c.h); }
  if (ear) { V.spot = r; return listen(spec, c.x, c.y, c.w, c.h); } // (listening: the question, big buttons, nothing else)
  if (part) { V.spot = r; return write(spec, st0, c.x, c.y, c.w, c.h); } // (the rest of the window dimmed)
  const strip = lessonOn ? 118 : 0, side = writing ? 0 : spec.surface === 'rack' || spec.surface === 'band' ? 170 : 0;
  const sx = c.x + 4, sy = c.y, sw = c.w - 8 - side - (side ? 6 : 0), sh = c.h - strip - (strip ? 6 : 0) - 4;
  if (spec.surface === 'rack') {
    const g = A.roomRack(), seqH = spec.steps ? (spec.parts ? 142 : 112) : 0, rh = sh - seqH - (seqH ? 6 : 0);
    if (g) V.rackView(g, sx, sy, sw, rh, { big: true, tool: 'VOICE', focus: U.room.phase === 'show' ? U.room.focus : [] });
    if (seqH) sequencer(sx, sy + rh + 6, sw, seqH);
    knobs(spec, sx + sw + 6, sy, side, sh);
  } else if (writing) roll(sx, sy, sw, sh); // (the lesson put away: NOTES, with all its tools)
  else if (spec.surface === 'band') { band(sx, sy, sw, sh); kin(sx + sw + 6, sy, side, sh); }
  else roll(sx, sy, sw, sh);
  if (lessonOn) lesson(spec, c.x + 4, c.y + c.h - strip - 2, c.w - 8, strip);
}

/** the knobs the room chose, big: a drag up or down turns one, the wheel too, a double-click puts it back
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function knobs(spec, x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const part = (spec.parts || []).find((/** @type {{ track: number }} */ q) => U.room.progs && U.room.progs[q.track] === U.room.prog);
  K.label('room.knobsHead', x + 8, y + 10, w - 16, part ? String(part.label).toUpperCase() + ' KNOBS' : 'BIG KNOBS', 'g10', 'small');
  const list = /** @type {{ module: string, knob: string, label: string, lo?: number, hi?: number }[]} */ (spec.knobs || []);
  const cell = Math.min(92, Math.floor((h - 22) / Math.max(1, Math.ceil(list.length / 2)))), cw = Math.floor((w - 8) / 2);
  list.forEach((b, i) => {
    const k = A.roomKnob(b.module, b.knob); if (!k) return;
    const kx = x + 4 + (i % 2) * cw, ky = y + 22 + Math.floor(i / 2) * cell, cx = kx + cw / 2, cy = ky + 26, R = 20;
    // its travel: the room's own (knobrange), else the module's, and where that is a bare number's (any value at all)
    // nought to twice where it stood, so the whole turn of the knob is worth having
    const wild = k.max - k.min > 1e4, key = U.room.id + ':' + i; if (wild && b.hi == null && !travel.has(key)) travel.set(key, 2 * Math.max(Math.abs(k.def || 0), Math.abs(k.value || 0), 1));
    const lo = b.lo != null ? +b.lo : wild ? 0 : k.min, hi = b.hi != null ? +b.hi : wild ? /** @type {number} */ (travel.get(key)) : k.max;
    const log = lo > 0 && hi / lo >= 20, at = (/** @type {number} */ v) => { v = clamp(v, lo, hi); return log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / ((hi - lo) || 1); };
    const to = (/** @type {number} */ t) => { t = clamp(t, 0, 1); return log ? lo * Math.pow(hi / lo, t) : lo + (hi - lo) * t; };
    const t = at(k.value), a = (-135 + 270 * t) * Math.PI / 180;
    // the arc of its travel, lit up to where it is
    for (let q = 0; q <= 24; ++q) { const u = q / 24, aa = (-135 + 270 * u) * Math.PI / 180; G.disc(cx + Math.sin(aa) * (R + 6), cy - Math.cos(aa) * (R + 6), 1.6, u <= t ? 'amber' : 'g3'); }
    G.disc(cx, cy, R + 1, 'black'); G.disc(cx, cy, R, 'g11'); G.disc(cx, cy, R * 0.62, 'g13');
    G.line(cx + Math.sin(a) * 4, cy - Math.cos(a) * 4, cx + Math.sin(a) * R, cy - Math.cos(a) * R, 'black', 3);
    K.elide('room.knob.l' + i, kx + 2, ky + 60, cw - 4, b.label.toUpperCase(), 'white', 'small', 'center');
    const show = Math.round(t * 100) + '%'; // (read as a knob on a panel is: how far round)
    K.elide('room.knob.v' + i, kx, ky + 72, cw, show, 'amber', 'small', 'center');
    const set = (/** @type {number} */ v) => C.exec('design.param', { id: k.node, name: k.param, value: clamp(v, lo, hi) });
    K.region(cx - R - 6, cy - R - 6, 2 * R + 12, 2 * R + 12, { id: 'room.knob.' + i, kind: 'slider', cursor: 'ns', cmd: 'design.param', args: { id: k.node, name: k.param },
      tip: b.module + ' ' + b.knob + ': drag up or down', get: () => k.value, set, min: lo, max: hi, def: clamp(k.def, lo, hi),
      down: () => { if (K.drag) /** @type {any} */ (K.drag).turn0 = t; }, move: (qx, qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.turn0 != null) set(to(d.turn0 + (d.y0 - qy) / 140)); },
      dbl: () => set(clamp(k.def, lo, hi)), wheel: d => set(to(t + d / 60)) });
  });
}

const travel = /** @type {Map<string, number>} */ (new Map());
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the room's sequencer: sixteen big steps of its track's pattern, each a note (drag it up or down), a rest, a slide
 * and an accent, the way the little bass boxes are programmed; PLAY runs it round
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function sequencer(x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const spec = /** @type {any} */ (A.room()), p = A.roomPattern(); if (!p) return;
  const t = U.room.track, tr = M.song.tracks[t], drum = !!tr && tr.mode === 3, len = Math.min(16, p.len || 16), ps = V.playStep ? V.playStep(t) : null, at = A.playing() && ps != null ? Math.floor(ps) % (p.len || 16) : -1;
  // on the left: the room's parts (the drum machine, each voice), and PLAY
  const parts = /** @type {{ track: number, label: string }[]} */ (spec.parts || []), pw = parts.length ? 72 : 64;
  parts.forEach((q, i) => K.button('room.part' + i, x + 6, y + 6 + i * 24, pw, 20, { cmd: 'room.part', args: { t: q.track }, label: String(q.label).toUpperCase(), icon: null, on: q.track === t, col: 'amber', ink: 'ink', font: 'ui' }));
  K.button('room.playSeq', x + 6, parts.length ? y + h - 30 : y + Math.round((h - 24) / 2), pw, 24, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing(), font: 'ui' });
  const focus = U.room.phase === 'show' ? U.room.focus : [];
  if (drum) { // the drum machine: a row a pad, a square a step, a click a hit
    const rows = /** @type {{ pad: number, label: string }[]} */ (spec.drums || [{ pad: 0, label: 'Kick' }, { pad: 1, label: 'Snare' }, { pad: 3, label: 'Hat' }]), lw = 52, cx0 = x + pw + 14 + lw, cw = Math.floor((w - (cx0 - x) - 6) / len), rh = Math.floor((h - 22) / rows.length);
    const want = /** @type {any} */ (A.roomStep())?.check?.hits, COLS = /** @type {Colour[]} */ (['rec', 'mO', 'amber', 'mG', 'mB']);
    for (let s2 = 0; s2 < len; ++s2) K.elide('room.seq.i' + s2, cx0 + s2 * cw, y + 11, cw, String(s2 + 1), s2 === at ? 'amber' : s2 % 4 === 0 ? 'white' : 'g8', 'small', 'center');
    rows.forEach((row, r) => { const ry = y + 20 + r * rh;
      K.elide('room.drum.l' + r, x + pw + 14, ry + rh / 2, lw - 4, String(row.label).toUpperCase(), 'white', 'ui');
      for (let s2 = 0; s2 < len; ++s2) { const nx = cx0 + s2 * cw, hit = p.notes.some((/** @type {Note} */ q) => q.s === s2 && q.n === row.pad), asked = !!want && want[0] === row.pad && want[1].includes(s2) && !hit;
        G.fill(nx + 1, ry + 1, cw - 2, rh - 2, hit ? COLS[r % COLS.length] : s2 === at ? 'g6' : s2 % 4 === 0 ? 'g3' : 'g2');
        if (asked && Math.floor(K.now() / 400) % 2 === 0) G.frame(nx + 2, ry + 2, cw - 4, rh - 4, 'amber'); // (where the lesson asks for one)
        if (hit && s2 === at) G.fill(nx + 1, ry + 1, cw - 2, 3, 'white');
        K.region(nx + 1, ry + 1, cw - 2, rh - 2, { id: 'room.drum.' + r + '.' + s2, cursor: 'finger', cmd: 'drum.hit', args: { pad: row.pad, s: s2 }, tip: String(row.label) + ' on step ' + (s2 + 1),
          click: () => { if (U.track !== t) A.selectTrack(t); C.exec('drum.hit', { pad: row.pad, s: s2 }); } }); } });
    return;
  }
  const keys = /** @type {number[]} */ (spec.keys || []), root = spec.root || 36, kh = keys.length ? 26 : 0;
  const cx0 = x + pw + 14, cw = Math.floor((w - (cx0 - x) - 6) / len), sel = U.room.sel;
  for (let s = 0; s < len; ++s) {
    const nx = cx0 + s * cw, n = p.notes.find((/** @type {Note} */ q) => q.s === s), beat = s % 4 === 0;
    const lit = focus.includes('STEP ' + s) && Math.floor(K.now() / 250) % 2 === 0;
    G.fill(nx + 1, y + 4, cw - 2, h - 8 - kh, s === at ? 'amber' : lit ? 'select' : beat ? 'g3' : 'g2');
    K.elide('room.seq.i' + s, nx, y + 11, cw, String(s + 1), s === at ? 'black' : 'g8', 'small', 'center');
    // the note: a tap puts one there and chooses the step (its pitch is picked from the keys below); tapped again, a rest
    const label = n ? NAMES[n.n % 12] + (Math.floor(n.n / 12) - 1) : '—';
    G.fill(nx + 3, y + 18, cw - 6, 34, n ? 'paper' : 'g4'); if (s === sel) G.frame(nx + 2, y + 17, cw - 4, 36, 'select');
    K.elide('room.seq.l' + s, nx, y + 35, cw, label, n ? 'ink' : 'g8', 'ui', 'center');
    K.region(nx + 3, y + 18, cw - 6, 34, { id: 'room.seq.n' + s, cursor: 'finger', cmds: ['step.gate', 'room.pick'], tip: n ? 'Step ' + (s + 1) + ': tap to choose it, tap again for a rest' : 'Step ' + (s + 1) + ': tap for a note',
      click: () => { if (U.track !== t) A.selectTrack(t); if (!n || sel === s) C.exec('step.gate', { s }); C.exec('room.pick', { s: n && sel === s ? -1 : s }); } });
    // slide and accent, a chunky switch each
    const sw2 = cw - 6, by = y + 56;
    const sl = !!(n && n.g), ac = !!(n && n.a);
    K.button('room.seq.g' + s, nx + 3, by, sw2, 18, { cmd: 'step.slide', args: { s }, label: 'SL', icon: null, on: sl, col: 'mO', font: 'small', tip: 'Slide into step ' + (s + 1) + ' from the note before' });
    K.button('room.seq.a' + s, nx + 3, by + 22, sw2, 18, { label: 'AC', icon: null, on: ac, col: 'rec', font: 'small', tip: 'Accent step ' + (s + 1) + ': harder, brighter',
      click: () => { C.exec('step.accent', { s }); const q = A.roomPattern().notes.find((/** @type {Note} */ o) => o.s === s); if (q) C.exec('step.velocity', { s, v: q.a ? 127 : 92 }); } });
  }
  if (!kh) return;
  // the keys: the pitches that sit well in the line (the root and its octaves amber), for the step chosen; and a line rolled for you
  const ky = y + h - kh - 2, rollW = 104, kw = Math.floor((w - (cx0 - x) - 6 - rollW - 8) / keys.length), cur = sel >= 0 ? p.notes.find((/** @type {Note} */ q) => q.s === sel) : null;
  keys.forEach((d, i) => { const n = root + d, home = ((d % 12) + 12) % 12 === 0;
    K.button('room.key' + i, cx0 + i * kw, ky, kw - 2, 22, { label: NAMES[n % 12] + (Math.floor(n / 12) - 1), icon: null, on: !!cur && cur.n === n, face: home ? 'amber' : undefined, font: 'small',
      cmd: 'step.pitch', args: { s: Math.max(0, sel), n }, tip: sel >= 0 ? 'Step ' + (sel + 1) + ' plays this pitch' : 'Tap a step first, then its pitch here',
      click: () => { if (sel < 0) { window.S88Host.say('TAP A STEP FIRST, THEN ITS PITCH'); return; } if (U.track !== t) A.selectTrack(t); C.exec('step.pitch', { s: sel, n }); } }); });
  K.button('room.rollBtn', x + w - rollW - 6, ky, rollW, 22, { cmd: 'room.roll', label: 'ROLL A LINE', font: 'small' });
}

// Show the actual two bars under the playhead. A study can have several
// independent voices on one sound, so a single theme row would hide notes.
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {BandPulse} pulse @param {number} pickup */
function studyBars(x, y, w, h, pulse, pickup) {
  const tr = M.song.tracks[0], pattern = tr?.patterns[M.status?.cur?.[0] ?? tr.cur ?? 0] || tr?.patterns[0];
  if (!pattern?.notes.length || h < 55) return;
  const play = A.playStep(0), span = 2 * pulse.steps, first = Math.floor((play || 0) / span) * span;
  const pitches = pattern.notes.map(n => n.n);
  const lo = Math.min(...pitches), hi = Math.max(...pitches);
  const dx = (w - 52) / span, dy = (h - 28) / (hi - lo + 1);
  const left = x + 41, top = y + 21;
  G.fill(left, top, w - 52, h - 28, 'black');
  for (let k = lo; k <= hi; k++) {
    if (k % 12) continue;
    const cy = top + (hi - k + 0.5) * dy;
    K.elide('room.study.oct' + k, x + 9, cy, 30, M.noteName(k), 'g10', 'small');
    G.fill(left, cy, w - 52, 1, 'g3');
  }
  for (let bar = 0; bar < 2; ++bar) {
    for (const step of pulse.starts) {
      const bx = left + (bar * pulse.steps + step + pickup) * dx;
      G.fill(bx, top, 1, h - 28, step ? 'g3' : 'g8');
      if (!step) K.elide('room.study.bar' + bar, bx, y + 10, pulse.steps * dx - 4, pattern.name + ' · BAR ' + (first / pulse.steps + bar + 1), 'paper', 'small');
    }
  }
  for (const note of pattern.notes) {
    const start = note.s + (note.o || 0) / 100, end = start + (note.l || 1);
    const a = Math.max(start - first, 0), b = Math.min(end - first, span);
    if (b <= a) continue;
    const on = play != null && play >= start && play < end;
    G.fill(left + a * dx, top + (hi - note.n) * dy, Math.max(1, (b - a) * dx - 1), Math.max(2, dy - 1), on ? 'amber' : 'mG');
  }
  if (play != null) G.fill(left + (play - first) * dx, top, 1, h - 28, 'amber');
}

const MODE_NAMES = /** @type {Record<string, string>} */ ({ ION: 'MAJOR', DOR: 'DORIAN', PHR: 'PHRYGIAN', LYD: 'LYDIAN', MIX: 'MIXOLYDIAN', AEO: 'MINOR', HAR: 'HARMONIC MINOR', PMAJ: 'PENTA MAJOR', PENT: 'PENTA MINOR' });
const LANE_NAMES = /** @type {Record<string, string>} */ ({ K: 'KICK', S: 'SNARE', C: 'CLAP', H: 'HAT', O: 'OPEN HAT', T: 'TOM', R: 'RIM', B: 'BELL' });
/** a member's part as the genre writes it: the drummer's lanes, a row each, or a theme by scale degree; the step
 * playing lit. Returns the height drawn
 * @param {any} g @param {number} m @param {number} lx @param {number} y @param {number} gw @param {number} unit @param {boolean} on @param {number} at */
function partRows(g, m, lx, y, gw, unit, on, at) {
  const steps = g.pulse.steps, cw = Math.floor(gw / steps);
  /** @param {string} pat @param {number} ry @param {Colour} col */
  const cells = (pat, ry, col) => {
    for (let s = 0; s < steps; ++s) {
      const c = pat[s] || '.', cx = lx + s * cw, hit = c !== '.' && c !== '-';
      G.fill(cx + 1, ry, cw - 2, unit - 2, s === at && on ? 'amber' : hit ? (on ? col : 'g6') : c === '-' ? 'g4' : g.pulse.starts.includes(s) ? 'g3' : 'g1');
      if (hit && m > 0 && cw > 14) K.elide('room.part.' + m + '.' + s, cx, ry + unit / 2 - 1, cw, /[a-i]/.test(c) ? '-' + (c.charCodeAt(0) - 96) : c, 'black', 'small', 'center');
    }
  };
  if (m === 0) {
    const lanes = Object.keys(g.drums || {});
    lanes.forEach((ln, i) => { const ry = y + i * unit; K.elide('room.lane.' + i, lx - 66, ry + unit / 2, 60, LANE_NAMES[ln] || ln, 'g10', 'small', 'right'); cells(String(g.drums[ln]), ry, 'paper'); });
    return Math.max(1, lanes.length) * unit;
  }
  cells(String((g.themes || [])[m - 1] || ''), y, m === 1 ? 'mO' : m === 2 ? 'mB' : 'mG');
  return unit;
}

/** the band's surface. Writing a part: that part of that section on NOTES, what the genre does with it above, and
 * how yours fits so far. Otherwise the genre's card and its four members, each a mute and its part
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function band(x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const g = A.roomGenre(); if (!g) { K.label('room.band.wait', x + 12, y + 20, w - 24, 'THE GENRES ARE STILL LOADING', 'g10', 'ui'); return; }
  const fam = A.band.famCol(g.family);
  G.fill(x, y, 6, 58, fam);
  K.label('room.band.name', x + 16, y + 18, w - 260, g.name, 'white', 'title');
  const facts = g.study ? [g.pulse.name, M.song.bpm + ' BPM', g.title, g.instrument].join(' · ') : [M.song.bpm + ' BPM', g.pulse.name, (M.NOTE_NAMES[M.song.key] || '') + ' ' + (MODE_NAMES[g.mode] || g.mode), g.keys === 'LINE' || g.chant ? 'LINES' : g.chord + ' CHORDS', (g.form || g.plan) + ' FORM'].join(' · ');
  K.label('room.band.facts', x + 16, y + 36, w - 260, facts, 'amber', 'small');
  K.label('room.band.from', x + 16, y + 50, w - 260, g.study ? g.author + ' · ' + g.year + ' edition' : g.family + ' FAMILY' + (g.place ? ' · ' + String(g.place).toUpperCase() : '') + (g.year ? ', ' + g.year : ''), 'g10', 'small');
  if (g.study) { // (a study: its score, whole, to play; another take of it; the two bars under the playhead)
    K.button('room.band.play', x + w - 236, y + 18, 110, 24, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing(), font: 'small' });
    K.button('room.band.another', x + w - 120, y + 21, 110, 18, { cmd: 'room.another', label: 'ANOTHER', icon: 'dice' });
    return studyBars(x, y + 60, w, h - 60, g.pulse, g.pickup || 0);
  }
  if (A.room()?.listen) K.button('room.band.play', x + w - 236, y + 18, 110, 24, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing(), font: 'small' }); // (GENRE EARS: the band's song is the one here)
  else K.button('room.band.example', x + w - 236, y + 18, 110, 24, { cmd: 'room.example', label: 'HEAR THE BAND', primary: true, font: 'small' });
  K.button('room.band.another', x + w - 120, y + 21, 110, 18, { cmd: 'room.another', label: 'ANOTHER', icon: 'dice' });
  const lanes = Object.keys(g.drums || {}), rows = [Math.max(2, lanes.length), 1, 1, 1], unit = Math.max(12, Math.min(22, Math.floor((h - 72) / (rows.reduce((a, b) => a + b, 0) + 4))));
  const who = /** @type {string[]} */ (g.who || []), lx = x + 216, steps = g.pulse.steps;
  let yy = y + 66;
  for (let m = 0; m < 4; ++m) {
    const t = M.song.band?.members?.[m] ?? m, tr = M.song.tracks[t], rh = rows[m] * unit + 8; if (!tr) continue;
    const on = !tr.mute, ps = A.playStep(t), at = ps == null ? -1 : Math.floor(ps) % steps;
    G.fill(x + 4, yy, w - 8, rh, on ? 'g2' : 'black');
    K.button('room.band.mute' + m, x + 10, yy + 4, 132, K.H, { cmd: 'track.mute', args: { t }, label: A.band.ROLES[m], on: !on, col: 'rec', font: 'ui',
      tip: (on ? 'Mute the ' : 'Bring back the ') + A.band.ROLES[m].toLowerCase() + (m && who[m - 1] ? ', the ' + who[m - 1].toLowerCase() : '') });
    if (m && who[m - 1] && rh > 40) K.label('room.band.who' + m, x + 12, yy + rh - 8, 128, who[m - 1], 'g10', 'small');
    partRows(g, m, lx, yy + 4, w - 226, unit, on, at);
    yy += rh + 4;
  }
}

/** writing a part: one sentence, one big grid, the buttons for now. The grid is the part's bar: the drummer's lanes
 * the genre uses (a faint mark where the genre puts its hits), or the notes of its scale where the part lives, the
 * key's note marked. A tap puts a note in or takes it out. Below, the one thing still missing, or that it fits
 * @param {any} spec @param {any} st @param {number} x @param {number} y @param {number} w @param {number} h */
function write(spec, st, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const g = A.roomGenre(), pad = A.roomPad(); if (!g || !pad) return;
  const part = st.part | 0, phase = U.room.phase, k = U.room.step, steps = /** @type {any[]} */ (spec.lesson), fit = A.roomFit() || { ok: false, says: [] };
  const col = /** @type {Colour} */ (['paper', 'mO', 'mB', 'mG'][part]);
  // where you are: the section and the part, and how far through the song
  K.label('room.write.what', x + 20, y + 18, w - 300, 'THE ' + st.section + ' · ' + A.band.ROLES[part], 'white', 'title');
  const writes = steps.filter(s => s.section), at = writes.indexOf(steps[k]);
  K.label('room.write.count', x + w - 260, y + 18, 150, 'PART ' + (at + 1) + ' OF ' + writes.length, 'g10', 'small');
  G.fill(x + w - 260, y + 30, 150, 4, 'g3'); G.fill(x + w - 260, y + 30, Math.round(150 * (at + (U.room.done[k] ? 1 : 0)) / Math.max(1, writes.length)), 4, 'plus');
  if (k > 0) K.button('room.backBtn', x + w - 100, y + 9, 84, 18, { cmd: 'room.back', label: 'BACK' });
  // the one sentence for now
  const say = phase === 'recap' ? steps[k].recap : phase === 'show' ? (U.room.said || 'Listen: this is how the band plays it.') : st.ask;
  const font = G.wrap(say, w - 40, 'big').length <= 3 ? 'big' : 'ui', lines = G.wrap(say, w - 40, font).slice(0, 5), lh = font === 'big' ? 26 : 15;
  lines.forEach((l, i) => K.elide('room.write.say' + i, x + 20, y + 54 + i * lh, w - 38, l, phase === 'show' ? 'g10' : 'white', font));
  // the grid, below the words
  const gx = x + 20 + 120, gy = y + 54 + lines.length * lh + 14, gw = w - 40 - 120, foot = 76, rows = pad.rows.length;
  const rh = Math.max(18, Math.min(60, Math.floor((h - (gy - y) - foot - 10) / Math.max(1, rows)))), cw = Math.floor(gw / pad.steps);
  const live = phase === 'goal' || phase === 'do' || phase === 'recap', ps = A.playStep(part), play = ps == null ? -1 : Math.floor(ps) % pad.steps;
  pad.rows.forEach((row, i) => {
    const ry = gy + i * rh;
    K.elide('room.pad.l' + i, x + 8, ry + rh / 2, gx - 20 - x, row.label, row.root ? 'amber' : 'g11', 'title', 'right');
    for (let s = 0; s < pad.steps; ++s) {
      const cx = gx + s * cw;
      G.fill(cx + 2, ry + 2, cw - 4, rh - 4, s === play ? 'g5' : s % pad.beat === 0 ? 'g3' : 'g2');
      const r0 = row.ref[s % row.ref.length];
      if (r0 && r0 !== '.' && r0 !== '-') G.fill(cx + cw / 2 - 3, ry + rh / 2 - 3, 6, 6, 'g6'); // (where the genre puts a hit)
      if (live) K.region(cx, ry, cw, rh, { id: 'room.pad.' + i + '.' + s, cursor: 'hand', tip: row.label + ', step ' + (s + 1),
        click: () => { if (U.room.phase === 'goal') C.exec('room.try'); A.roomTap(row.n, s); } });
    }
    for (const q of pad.notes) if (q.n === row.n && q.s < pad.steps) {
      const len = pad.drum ? 1 : Math.max(1, Math.min(q.l || 1, pad.steps - q.s));
      G.fill(gx + q.s * cw + 4, ry + 4, len * cw - 8, rh - 8, col);
    }
  });
  // the beats, numbered under the grid
  for (let s = 0; s < pad.steps; s += pad.beat) K.elide('room.pad.b' + s, gx + s * cw + 6, gy + rows * rh + 10, cw * pad.beat - 8, String(s / pad.beat + 1), 'g8', 'ui');
  // below: the one thing missing, or that it fits; and the buttons for now
  const by = y + h - foot + 14, missing = fit.says.find(t => t.startsWith('·'));
  const hint = phase === 'goal' ? 'Hear it once, or start: tap the grid.' : phase === 'show' ? '' : fit.ok ? '✓ IT FITS ' + g.name : missing ? missing.slice(2) : '';
  if (hint) G.wrap(hint, w - 520, 'big').slice(0, 2).forEach((l, i) => K.elide('room.write.hint' + i, x + 20, by + 12 + i * 26, w - 518, l, fit.ok && phase !== 'goal' ? 'plus' : 'amber', 'big'));
  const bw = 150, bx = x + w - 20 - bw, B = (/** @type {string} */ id, /** @type {number} */ n, /** @type {any} */ o) => K.button(id, bx - n * (bw + 10), by + (o.primary ? 0 : 3), bw, o.primary ? 24 : K.H, o);
  if (phase === 'goal') {
    B('room.showBtn', 0, { cmd: 'room.show', label: 'SHOW ME', primary: true });
    B('room.tryBtn', 1, { cmd: 'room.try', label: 'MY TURN' });
  } else if (phase === 'do') {
    B('room.write.play', 0, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing() });
    B('room.write.example', 1, { cmd: 'room.example', label: 'HEAR THE BAND' });
    B('room.showAgain', 2, { cmd: 'room.show', label: 'SHOW ME' });
  } else if (phase === 'recap') {
    B('room.nextBtn', 0, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT' });
    B('room.write.play', 1, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' });
    B('room.redo', 2, { cmd: 'room.step', args: { k }, label: 'AGAIN' });
  }
}

/** listening: one sentence, a big PLAY, the choices as big buttons, and how it went with the last one. SHOW ME
 * plays each choice and lights its button; your turn: hear, pick, the next one plays itself
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function listen(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const e = A.roomEar(), steps = /** @type {any[]} */ (spec.lesson), k = U.room.step, s = steps[k], phase = U.room.phase; if (!e || !s) return;
  K.label('room.ear.goal', x + 20, y + 18, w - 300, (k + 1) + ' OF ' + steps.length + ' · ' + s.goal.toUpperCase(), 'white', 'title');
  G.fill(x + w - 260, y + 16, 150, 4, 'g3'); G.fill(x + w - 260, y + 16, Math.round(150 * U.room.done.filter(Boolean).length / steps.length), 4, 'plus');
  if (k > 0) K.button('room.backBtn', x + w - 100, y + 9, 84, 18, { cmd: 'room.back', label: 'BACK' });
  const say = phase === 'recap' ? s.recap : phase === 'show' ? 'Each one, once: ' + (U.room.said || '') : s.ask;
  G.wrap(say, w - 40, 'big').slice(0, 3).forEach((l, i) => K.elide('room.ear.say' + i, x + 20, y + 54 + i * 26, w - 38, l, phase === 'show' ? 'g10' : 'white', 'big'));
  // the choices: big, side by side; lit while SHOW ME plays one, green or amber after a pick
  const n = e.choices.length, gap = 24, bw = Math.min(260, Math.floor((w - 40 - gap * (n - 1)) / n)), bh = 110, total = n * bw + (n - 1) * gap;
  const bx0 = x + Math.floor((w - total) / 2), by = y + Math.floor(h / 2) - 30;
  const shown = e.mine && e.picked >= 0 && phase === 'do'; // (the last answer: your pick, and the right one)
  e.choices.forEach((ch, i) => {
    const lit = phase === 'show' && U.room.focus.includes(ch.label);
    const col = lit ? 'amber' : shown && i === e.was ? 'plus' : shown && i === e.picked ? 'rec' : undefined;
    K.button('room.ear.pick' + i, bx0 + i * (bw + gap), by, bw, bh, { cmd: 'room.ear.pick', args: { i }, label: ch.label, icon: null, font: 'big', col, on: !!col });
  });
  // under the choices: how the last went, and the count
  const fy = by + bh + 40;
  if (phase === 'do' && e.mine) {
    if (shown) K.elide('room.ear.was', x, fy, w, e.ok ? '✓ YES: ' + e.choices[e.was].label : 'NO: THAT WAS ' + e.choices[e.was].label, e.ok ? 'plus' : 'amber', 'big', 'center');
    K.elide('room.ear.count', x, fy + 32, w, e.right + ' OF ' + e.need + ' RIGHT', 'g10', 'title', 'center');
  } else if (phase === 'goal') K.elide('room.ear.first', x, fy, w, 'Hear each one first, or start.', 'g10', 'big', 'center');
  // the buttons for now
  const b2 = 170, yb = y + h - 24 - 16, xr = x + w - 20 - b2, B = (/** @type {string} */ id, /** @type {number} */ n, /** @type {any} */ o) => K.button(id, xr - n * (b2 + 12), yb + (o.primary ? 0 : 3), b2, o.primary ? 24 : K.H, o);
  if (phase === 'goal') {
    B('room.showBtn', 0, { cmd: 'room.show', label: 'SHOW ME', primary: true });
    B('room.ear.play', 1, { cmd: 'room.ear.play', label: 'START', icon: 'play' });
  } else if (phase === 'do') {
    B('room.ear.play', 0, { cmd: 'room.ear.play', label: 'PLAY IT AGAIN', icon: 'play', primary: true });
    B('room.showAgain', 1, { cmd: 'room.show', label: 'HEAR EACH' });
  } else if (phase === 'recap') {
    B('room.nextBtn', 0, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT' });
    B('room.redo', 1, { cmd: 'room.step', args: { k }, label: 'AGAIN' });
  }
}

/** beside the band: the genre's kin and parents, a button each, to learn one of them next; and any genre at all
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function kin(x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const g = A.roomGenre(); if (!g) return;
  const list = A.band.genres(), here = list.findIndex(r => r.name === g.name), any = list[(here * 131 + 77) % list.length].name; // (a genre far from this one: a new one each time you move)
  K.button('room.anyGenre', x + 6, y + 6, w - 12, K.H, { cmd: 'room.genre', args: { name: any }, label: 'ANY GENRE', icon: 'dice', tip: 'Learn a genre far from this one: ' + any });
  const names = /** @type {string[]} */ ([]);
  for (const n of (g.tradition ? [] : [g.parent, ...(g.kin || [])])) if (n && n !== g.name && !names.includes(n) && list.some(r => r.name === n)) names.push(n);
  if (g.tradition) for (const r of list) if (r.family === g.family && r.name !== g.name) names.push(r.name);
  const kinned = names.length > 0; // (no kin named: its family instead)
  if (!kinned) for (const r of list) if ((g.tradition ? r.tag && r.tag === list[here]?.tag : r.family === g.family) && r.name !== g.name) names.push(r.name);
  K.label('room.kinHead', x + 8, y + 44, w - 16, kinned ? 'ITS KIN: LEARN ONE NEXT' : names.length ? 'SIMILAR SOUND' : 'ALONE IN ITS FAMILY', 'g10', 'small');
  const fit = Math.max(0, Math.floor((h - 56) / 24));
  names.slice(0, fit).forEach((n, i) => K.button('room.kin' + i, x + 6, y + 54 + i * 24, w - 12, K.H, { cmd: 'room.genre', args: { name: n }, label: n, font: 'small', tip: 'Learn ' + n + ' next' }));
}

/** the counterpoint roll: the Notes page, with the course's figures over it, drawn in the room
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function roll(x, y, w, h) {
  const notes = V.pages.find((/** @type {{ key: string }} */ p) => p.key === 'notes');
  if (notes) { G.clip(x, y, w, h); try { notes.draw({ x, y, w, h }); } finally { G.unclip(); } }
}

/** FUX: LEAVE at the top right, the grid (a column a cantus note, a row a note of the key, the places the species
 * strikes), the interval under each note coloured as the rules find it, the first broken rule in words, and the lesson
 * flowing along the bottom. A tap on a place puts a note there; again takes it out (os/app/course.js, A.fuxGrid)
 * @param {any} spec @param {Rect} r @param {string} icon */
function fux(spec, r, icon) {
  const c = V.header(r, spec.title, icon, { actions: [{ id: 'room.copyBtn', cmd: 'room.copy', label: 'MAKE YOUR OWN' }, { id: 'room.edit', cmd: 'room.edit', label: 'OPEN IN EDITOR' },
    { id: 'room.leave', cmd: 'room.leave', label: 'LEAVE', icon: 'left', primary: true }] });
  const strip = 118, x = c.x + 4, y = c.y, w = c.w - 8, h = c.h - strip - 10;
  G.fill(x, y, w, h, 'ink');
  flow(spec, c.x + 4, c.y + c.h - strip - 2, c.w - 8, strip);
  const g = /** @type {any} */ (A.fuxGrid());
  if (!g) { K.elide('fux.wait', x, y + h / 2, w, 'THE CANTUS IS BEING WRITTEN', 'g10', 'title', 'center'); return; }
  const live = !g.demo;
  // the head: what is shown, and the bars that hold
  K.label('fux.head', x + 14, y + 14, w - 220, g.demo ? 'WATCH AND LISTEN: THE EXAMPLE, ONCE ROUND' : 'THE CANTUS (OUTLINED) AND YOUR LINE (SOLID)', g.demo ? 'amber' : 'g11', 'ui');
  const lw = 46, gx = x + 14 + lw, gw = w - 28 - lw, top = y + 44, foot = 74, gh = h - (top - y) - foot;
  const rows = /** @type {number[]} */ (g.rows), rh = Math.max(8, Math.min(26, Math.floor(gh / Math.max(1, rows.length)))), s0 = g.cols[0].s, span = Math.max(1, g.end - s0);
  const X = (/** @type {number} */ s) => gx + (s - s0) * gw / span, Y = (/** @type {number} */ n) => top + rows.indexOf(n) * rh;
  // the bars: shaded a column each, green where it holds, red where a rule breaks; numbered above
  g.cols.forEach((/** @type {any} */ col, /** @type {number} */ u) => {
    const bx = X(col.s), bw = X(col.s + col.l) - bx, b = g.bars[u];
    G.fill(bx + 1, top, bw - 2, rows.length * rh, b.ok ? 'plusDk' : b.tag ? 'recDk' : u % 2 ? 'g2' : 'g3');
    if (b.ok || b.tag) G.fill(bx + 3, top + 2, bw - 6, rows.length * rh - 4, u % 2 ? 'g2' : 'g3'); // (a coloured rim, the cells inside dark)
    K.elide('fux.bar' + u, bx, y + 34, bw, (b.ok ? '✓ ' : '') + 'BAR ' + (u + 1), b.ok ? 'plus' : b.tag ? 'rec' : 'g10', 'small', 'center');
    for (const sl of col.slots) if (sl > col.s) G.fill(X(sl), top, 1, rows.length * rh, 'g5'); // (the places inside a bar)
  });
  rows.forEach((n, i) => { const C0 = n % 12 === 0; K.elide('fux.row' + i, x + 8, top + i * rh + rh / 2, lw - 4, rh >= 12 || C0 ? M.noteName(n) : '', C0 ? 'amber' : 'g10', 'small', 'right');
    if (C0) G.fill(gx, top + i * rh + rh - 1, gw, 1, 'g6'); });
  // the cantus, outlined; your line, solid (red where a rule breaks at its note)
  const bad = new Set(g.marks.map((/** @type {any} */ m) => m.at));
  for (const q of g.cf) { const qy = Y(q.n); if (qy < top) continue; G.fill(X(q.s) + 3, qy + 2, X(q.s + q.l) - X(q.s) - 6, rh - 4, 'g5'); G.frame(X(q.s) + 3, qy + 2, X(q.s + q.l) - X(q.s) - 6, rh - 4, 'paper'); }
  for (const q of g.cp) { const qy = Y(q.n); if (qy < top) continue; G.fill(X(q.s) + 3, qy + 2, X(q.s + q.l) - X(q.s) - 6, rh - 4, bad.has(q.s) ? 'rec' : g.demo ? 'mB' : 'amber'); }
  // where to tap: a place of a bar, the row under the pointer drawn faint
  if (live) for (const sl of g.slots) {
    const nx = X(sl), nw = X(Math.min(g.end, sl + (sl >= g.cols[g.cols.length - 1].s ? g.end - sl : g.grain))) - nx;
    const over = K.mouse.x >= nx && K.mouse.x < nx + nw && K.mouse.y >= top && K.mouse.y < top + rows.length * rh;
    const at = (/** @type {number} */ my) => rows[Math.max(0, Math.min(rows.length - 1, Math.floor((my - top) / rh)))];
    if (over) { const n = at(K.mouse.y); G.frame(nx + 3, Y(n) + 2, nw - 6, rh - 4, 'white'); }
    K.region(nx, top, nw, rows.length * rh, { id: 'fux.place' + sl, cursor: 'hand', cmd: 'course.place', args: { s: sl, n: at(K.mouse.y) }, tip: 'Tap a row to put a note here, tap it again to take it out',
      click: (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('course.place', { s: sl, n: at(my) }) });
  }
  // the playhead
  const ps = A.playStep(g.lt); if (ps != null && ps >= s0 && ps < g.end) G.fill(X(ps), top, 2, rows.length * rh, 'white');
  // under each note: the interval it makes with the cantus, green at rest, amber passing, red where a rule breaks
  const fy = top + rows.length * rh + 12;
  for (const v of g.verts) K.elide('fux.iv' + v.at, X(v.at) + 2, fy, 24, String(v.num), bad.has(v.at) ? 'rec' : v.kind === 'dissonant' ? 'amber' : 'plus', 'title');
  g.cols.forEach((/** @type {any} */ col, /** @type {number} */ u) => { if (g.bars[u].tag) K.elide('fux.tag' + u, X(col.s), fy + 18, X(col.s + col.l) - X(col.s), g.bars[u].tag, 'rec', 'small', 'center'); });
  // the one thing to fix, or what comes next, in words; a step just done: GOOD JOB and what it taught, for a while
  const praised = !!U.room.praise && Date.now() - U.room.praised < 5000;
  const say = U.room.finished ? 'The lesson is done. Keep writing, or LEAVE.' : praised ? 'GOOD JOB. ' + U.room.praise : g.demo ? '' : g.say;
  if (say) { const font = G.tw(say, 'big') <= w - 28 ? 'big' : 'title'; K.elide('fux.say', x + 14, y + h - 16, w - 28, say, praised || g.ok || U.room.finished ? 'plus' : g.issue ? 'amber' : 'white', font); }
}

const PH = ['GOAL', 'SHOW', 'DO', 'RECAP'];
/** a flowing lesson: what to do now, how far you have got with it, and what the last step taught. It never stops the
 * music; a step done moves on by itself; SKIP passes one, SHOW ME does it once while you watch
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function flow(spec, x, y, w, h) {
  G.bevel(x, y, w, h, true, 'paper');
  const steps = /** @type {{ goal: string, ask?: string, recap: string, show?: unknown[] }[]} */ (spec.lesson), k = U.room.step, s = steps[k];
  const dot = Math.min(26, Math.floor(150 / Math.max(1, steps.length)) + 8);
  steps.forEach((st, i) => {
    const dx = x + 10 + i * dot, col = i === k && !U.room.finished ? 'amber' : U.room.done[i] ? 'mG' : 'g10';
    G.fill(dx, y + 8, dot - 4, 16, col); K.elide('room.dot.n' + i, dx, y + 16, dot - 4, String(i + 1), 'black', 'small', 'center');
    K.region(dx, y + 8, dot - 4, 16, { id: 'room.dot' + i, cursor: 'hand', cmd: 'room.step', args: { k: i }, tip: (i + 1) + '. ' + st.goal, click: () => C.exec('room.step', { k: i }) });
  });
  const tx = x + 12, tw = w - 24 - 150, by = y + h - 30;
  const praise = U.room.praise ? G.wrap('GOOD. ' + U.room.praise, tw, 'small').slice(0, 2) : [];
  if (U.room.finished) {
    K.label('room.goal', tx, y + 40, tw, 'THAT IS ' + spec.title + '. KEEP PLAYING.', 'ink', 'title');
    G.wrap(steps[steps.length - 1].recap, tw, 'ui').slice(0, 3).forEach((l, i) => K.elide('room.learned' + i, tx, y + 60 + i * 13, tw + 2, l, 'ink', 'ui'));
    K.button('room.again', x + w - 140, y + 36, 128, K.H, { cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN', font: 'small' });
    K.button('room.doneLeave', x + w - 140, y + 62, 128, 24, { cmd: 'room.edit', label: 'OPEN IN EDITOR', primary: true, font: 'small' });
    return;
  }
  // how far: a counted step shows its count, filling as you go
  const sc = A.roomScore(), sw = sc ? 150 : 0;
  K.label('room.goal', tx, y + 40, tw - sw - 8, (k + 1) + '. ' + s.goal.toUpperCase(), 'ink', 'title');
  if (sc) { const bx = tx + tw - sw; G.fill(bx, y + 34, sw, 12, 'g11'); G.fill(bx, y + 34, Math.round(sw * sc.have / Math.max(1, sc.need)), 12, 'plus'); K.elide('room.score', bx, y + 40, sw, sc.have + ' OF ' + sc.need + ' ' + sc.word, 'ink', 'small', 'center'); }
  G.wrap(s.ask || '', tw, 'ui').slice(0, 2).forEach((l, i) => K.elide('room.say' + i, tx, y + 60 + i * 13, tw + 2, l, 'ink', 'ui'));
  praise.forEach((l, i) => K.elide('room.praise' + i, tx, y + h - 8 - (praise.length - i) * 11, tw + 2, l, 'plusDk', 'small'));
  if (U.room.phase === 'show') K.label('room.showing', x + w - 140, y + 46, 128, 'WATCH AND LISTEN', 'g6', 'small');
  else {
    if ((s.show || []).length) K.button('room.showBtn', x + w - 140, y + 36, 128, K.H, { cmd: 'room.show', label: 'SHOW ME', font: 'small' });
    K.button('room.skipBtn', x + w - 140, y + 60, 128, K.H, { cmd: 'room.next', label: k >= steps.length - 1 ? 'FINISH' : 'SKIP', icon: 'right', font: 'small' });
  }
  if (k > 0) K.button('room.backBtn', x + w - 140, by + 4, 128, K.H, { cmd: 'room.back', label: 'BACK', font: 'small' });
}
/** the lesson: the steps, where you are in this one, what to do now
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function lesson(spec, x, y, w, h) {
  if (spec.flow) { flow(spec, x, y, w, h); return; }
  G.bevel(x, y, w, h, true, 'paper');
  const steps = /** @type {{ goal: string, ask?: string, recap: string }[]} */ (spec.lesson), k = U.room.step, s = steps[k];
  // the steps, a dot each: done green, this one amber
  const dot = Math.min(26, Math.floor((150) / Math.max(1, steps.length)) + 8);
  steps.forEach((st, i) => {
    const dx = x + 10 + i * dot, col = i === k ? 'amber' : U.room.done[i] ? 'mG' : 'g10';
    G.fill(dx, y + 8, dot - 4, 16, col); K.elide('room.dot.n' + i, dx, y + 16, dot - 4, String(i + 1), 'black', 'small', 'center');
    K.region(dx, y + 8, dot - 4, 16, { id: 'room.dot' + i, cursor: 'hand', cmd: 'room.step', args: { k: i }, tip: (i + 1) + '. ' + st.goal, click: () => C.exec('room.step', { k: i }) });
  });
  // where in the loop: GOAL, SHOW, DO, RECAP
  const at = U.room.finished ? 4 : ['goal', 'show', 'do', 'recap'].indexOf(U.room.phase), px = x + 14 + steps.length * dot;
  PH.forEach((p, i) => { const bx = px + i * 62; G.fill(bx, y + 8, 58, 16, i === at ? 'ink' : i < at ? 'g11' : 'g12'); K.elide('room.ph' + i, bx, y + 16, 58, p, i === at ? 'amber' : 'g6', 'small', 'center'); });
  const tx = x + 12, tw = w - 24 - 150, by = y + h - 30;
  if (U.room.finished) {
    K.label('room.goal', tx, y + 40, tw, 'WHAT YOU LEARNED IN ' + spec.title, 'ink', 'title');
    const lines = steps.map((st, i) => (U.room.done[i] ? '✓ ' : '  ') + st.recap);
    G.wrap(lines.join('\n'), w - 24, 'ui').slice(0, 4).forEach((l, i) => K.elide('room.learned' + i, tx, y + 60 + i * 13, w - 22, l, 'ink', 'ui'));
    K.button('room.again', x + w - 140, by + 2, 128, K.H, { cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN', font: 'small' });
    return;
  }
  K.label('room.goal', tx, y + 40, tw, (k + 1) + '. ' + s.goal.toUpperCase(), 'ink', 'title');
  /** @param {string} text @param {Colour} [col] */
  const say = (text, col = 'ink') => G.wrap(text, tw, 'ui').slice(0, 3).forEach((l, i) => K.elide('room.say' + i, tx, y + 60 + i * 13, tw + 2, l, col, 'ui'));
  const course = spec.surface === 'counterpoint' ? A.course() : null;
  const ask = s.ask || (course && course.task) || '';
  if (U.room.phase === 'goal') {
    say(ask || 'Watch it done once, then try it yourself.');
    K.button('room.showBtn', x + w - 140, y + 36, 128, 24, { cmd: 'room.show', label: 'SHOW ME', primary: true, font: 'ui' });
    K.button('room.tryBtn', x + w - 140, y + 64, 128, K.H, { cmd: 'room.try', label: 'MY TURN', font: 'small' });
  } else if (U.room.phase === 'show') {
    say(U.room.said || 'Watch and listen. The studio puts everything back when it is done.', 'g4');
  } else if (U.room.phase === 'do') {
    say(ask);
    const secs = Math.round((Date.now() - U.room.t0) / 1000);
    if (U.room.counts) K.label('room.stats', tx, by + 11, tw, U.room.touches + (U.room.touches === 1 ? ' TOUCH' : ' TOUCHES') + ' · ' + U.room.keys + (U.room.keys === 1 ? ' KEY' : ' KEYS') + ' · ' + secs + ' S', 'g6', 'small');
    if (course) {
      K.button('room.hearMine', x + w - 140, y + 36, 128, K.H, { cmd: 'course.hear', args: { which: 'task' }, label: 'HEAR MINE', font: 'small' });
      K.button('room.checkBtn', x + w - 140, y + 58, 128, 24, { cmd: 'room.check', label: 'CHECK', primary: true });
      const mark = U.course.marks && U.course.marks.length && !course.passed ? (U.course.lines[1] || U.course.lines[0] || '') : '';
      if (mark) G.wrap(String(mark), tw, 'small').slice(0, 1).forEach(l => K.elide('room.mark', tx, by + 2, tw + 2, l, 'recDk', 'small'));
    } else K.button('room.showAgain', x + w - 140, y + 36, 128, K.H, { cmd: 'room.show', label: 'SHOW AGAIN', font: 'small' });
  } else {
    // listening first: what changed, before and after; how long it took only if you ask (HOW IT WENT)
    const st = U.room.stats[k];
    if (U.room.found) K.label('room.found', tx, y + 56, tw, 'YOU FOUND THIS YOURSELF, BEFORE THE LESSON ASKED.', 'plusDk', 'small');
    G.wrap(s.recap, tw, 'ui').slice(0, 2).forEach((l, i) => K.elide('room.recap' + i, tx, y + 68 + i * 13, tw + 2, l, 'ink', 'ui'));
    let bx = tx;
    if (spec.surface === 'rack') {
      K.button('room.hearBefore', bx, by + 4, 104, K.H, { cmd: 'room.hear', args: { which: 'before' }, label: 'HEAR BEFORE', font: 'small' }); bx += 108;
      K.button('room.hearAfter', bx, by + 4, 104, K.H, { cmd: 'room.hear', args: { which: 'after' }, label: 'HEAR AFTER', font: 'small' }); bx += 108;
    }
    K.button('room.countsBtn', bx, by + 4, 104, K.H, { cmd: 'room.counts', label: 'HOW IT WENT', font: 'small' }); bx += 112;
    if (st && U.room.counts) K.label('room.took', bx, by + 14, Math.max(10, tx + tw - bx), st.touches + (st.touches === 1 ? ' TOUCH' : ' TOUCHES') + (st.secs ? ', ' + st.secs + ' S' : ''), 'g6', 'small');
    K.button('room.nextBtn', x + w - 140, y + 36, 128, 24, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', font: 'ui' });
    K.button('room.redo', x + w - 140, y + 64, 128, K.H, { cmd: 'room.step', args: { k }, label: 'AGAIN', font: 'small' });
  }
  if (k > 0) K.button('room.backBtn', x + w - 140, by + 4, 128, K.H, { cmd: 'room.back', label: 'BACK', font: 'small' });
}
})();
