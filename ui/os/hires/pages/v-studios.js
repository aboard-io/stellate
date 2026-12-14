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

// the editor studios live on LO-RES (the phone's): open one there, as the phone player's hand-back does
A.openEditorStudio = (/** @type {string} */ id) => { if (!U.lo.on) C.exec('view.lores', { on: 1 }); V.lo.openStudio(id); };

const TAG_COL = /** @type {Record<string, Colour>} */ ({ LESSON: 'mG', LOOPS: 'mO', TOOLS: 'mB', MINE: 'mP' });
/** @param {Rect} r */
function draw(r) {
  if (A.room()) return room(r);
  const c = V.header(r, 'STUDIOS', 'studioEast');
  G.fill(c.x, c.y - 6, c.w, c.h + 6, 'desk');
  const intro = 'A studio is a small room: a few instruments chosen for you, a surface to play them and a lesson. Switch the lesson off to just play.';
  G.wrap(intro, c.w - 28, 'ui').slice(0, 2).forEach((l, i) => G.text(c.x + 14, c.y + 8 + i * 13, l, 'g12', 'ui'));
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
    G.fill(x + 46, y + 36, tgw, 11, tc); G.text(x + 51, y + 41.5, tag, 'black', 'small');
    const done = t.kind === 'room' ? A.roomProgress(t.id) : 0;
    const take = t.kind === 'room' && A.roomTakes(t.id) ? ' · YOUR TAKE' : '';
    if (done || take) K.label('st.done' + i, x + 52 + tgw, y + 41.5, tw - 92 - tgw, (done ? done + ' DONE' : '') + (done ? take : take.slice(3)), 'g11', 'small');
    G.wrap(t.about, tw - 20, 'ui').slice(0, Math.max(1, Math.floor((th - 70) / 14))).forEach((line, j) => G.text(x + 10, y + 68 + j * 14, line, 'ink', 'ui'));
    K.region(x, y, tw, th, { id: 'st.tile.' + t.id, cursor: 'hand', cmd: 'room.open', args: { name: t.id }, tip: t.title + ': ' + t.about,
      click: () => C.exec('room.open', { name: t.id }) });
  });
}

// ---- an open room
/** @param {Rect} r */
function room(r) {
  const spec = /** @type {any} */ (A.room()), lessonOn = !!U.room.lesson;
  A.roomTick();
  const icon = (A.roomTiles().find(t => t.id === U.room.id) || { icon: 'studioEast' }).icon;
  const c = V.header(r, spec.title, icon, 'ink');
  const hy = r.y + 4;
  const st0 = /** @type {any} */ (A.roomStep()), writing = spec.surface === 'band' && !!st0 && !!st0.section && st0.part != null;
  if (V.roomViews && V.roomViews[spec.surface] && !U.room.finished) { // (mix, chords, form: v-room-surfaces.js)
    K.button('room.leave', r.x + r.w - 100, hy, 94, 18, { cmd: 'room.leave', label: 'LEAVE', font: 'small' });
    V.spot = r;
    return V.roomViews[spec.surface](spec, c.x, c.y, c.w, c.h);
  }
  if (spec.surface === 'ear' && !U.room.finished) { // (listening: the question, big buttons, nothing else)
    K.button('room.leave', r.x + r.w - 100, hy, 94, 18, { cmd: 'room.leave', label: 'LEAVE', font: 'small' });
    V.spot = r;
    return listen(spec, c.x, c.y, c.w, c.h);
  }
  if (writing && lessonOn && !U.room.finished) { // (writing a part: that alone, big, and the rest of the window dimmed)
    K.button('room.leave', r.x + r.w - 196, hy, 90, 18, { cmd: 'room.leave', label: 'LEAVE', font: 'small' });
    K.button('room.lesson', r.x + r.w - 100, hy, 94, 18, { cmd: 'room.lesson', label: 'ALL TOOLS', font: 'small', tip: 'Every tool of NOTES, and the lesson put away' });
    V.spot = r;
    return write(spec, st0, c.x, c.y, c.w, c.h);
  }
  K.button('room.leave', r.x + r.w - 380, hy, 90, 18, { cmd: 'room.leave', label: 'LEAVE', font: 'small' });
  K.button('room.copyBtn', r.x + r.w - (spec.surface === 'rack' ? 604 : 500), hy, 116, 18, { cmd: 'room.copy', label: 'MAKE YOUR OWN', font: 'small' });
  if (spec.surface === 'rack') K.button('room.freshBtn', r.x + r.w - 484, hy, 100, 18, { cmd: 'room.fresh', label: 'START FRESH', font: 'small' });
  K.button('room.lesson', r.x + r.w - 286, hy, 90, 18, { cmd: 'room.lesson', label: 'LESSON', font: 'small', col: 'select' });
  K.button('room.edit', r.x + r.w - 192, hy, 186, 18, { cmd: 'room.edit', label: 'OPEN IN EDITOR', font: 'small', primary: true });
  const strip = lessonOn ? 118 : 0, side = writing ? 0 : spec.surface === 'rack' || spec.surface === 'band' ? 170 : 0;
  const sx = c.x + 4, sy = c.y, sw = c.w - 8 - side - (side ? 6 : 0), sh = c.h - strip - (strip ? 6 : 0) - 4;
  if (spec.surface === 'rack') {
    const g = A.roomRack(), seqH = spec.steps ? 112 : 0, rh = sh - seqH - (seqH ? 6 : 0);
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
  K.label('room.knobsHead', x + 8, y + 10, w - 16, 'BIG KNOBS', 'g10', 'small');
  const list = /** @type {{ module: string, knob: string, label: string }[]} */ (spec.knobs || []);
  const cell = Math.min(92, Math.floor((h - 22) / Math.max(1, Math.ceil(list.length / 2)))), cw = Math.floor((w - 8) / 2);
  list.forEach((b, i) => {
    const k = A.roomKnob(b.module, b.knob); if (!k) return;
    const kx = x + 4 + (i % 2) * cw, ky = y + 22 + Math.floor(i / 2) * cell, cx = kx + cw / 2, cy = ky + 26, R = 20;
    const log = k.min > 0 && k.max / k.min >= 100, at = (/** @type {number} */ v) => { v = clamp(v, k.min, k.max); return log ? Math.log(v / k.min) / Math.log(k.max / k.min) : (v - k.min) / ((k.max - k.min) || 1); };
    const to = (/** @type {number} */ t) => { t = clamp(t, 0, 1); return log ? k.min * Math.pow(k.max / k.min, t) : k.min + (k.max - k.min) * t; };
    const t = at(k.value), a = (-135 + 270 * t) * Math.PI / 180;
    // the arc of its travel, lit up to where it is
    for (let q = 0; q <= 24; ++q) { const u = q / 24, aa = (-135 + 270 * u) * Math.PI / 180; G.disc(cx + Math.sin(aa) * (R + 6), cy - Math.cos(aa) * (R + 6), 1.6, u <= t ? 'amber' : 'g3'); }
    G.disc(cx, cy, R + 1, 'black'); G.disc(cx, cy, R, 'g11'); G.disc(cx, cy, R * 0.62, 'g13');
    G.line(cx + Math.sin(a) * 4, cy - Math.cos(a) * 4, cx + Math.sin(a) * R, cy - Math.cos(a) * R, 'black', 3);
    G.ctext(kx, ky + 60, cw, G.fit(b.label.toUpperCase(), cw - 4, 'small'), 'white', 'small');
    const show = Math.abs(k.value) >= 100 ? String(Math.round(k.value)) : String(+(+k.value).toPrecision(3));
    G.ctext(kx, ky + 72, cw, show, 'amber', 'small');
    const set = (/** @type {number} */ v) => C.exec('design.param', { id: k.node, name: k.param, value: clamp(v, k.min, k.max) });
    K.region(cx - R - 6, cy - R - 6, 2 * R + 12, 2 * R + 12, { id: 'room.knob.' + i, kind: 'slider', cursor: 'ns', cmd: 'design.param', args: { id: k.node, name: k.param },
      tip: b.module + ' ' + b.knob + ': drag up or down', get: () => k.value, set, min: k.min, max: k.max, def: k.def,
      down: () => { if (K.drag) /** @type {any} */ (K.drag).turn0 = t; }, move: (qx, qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.turn0 != null) set(to(d.turn0 + (d.y0 - qy) / 140)); },
      dbl: () => set(k.def), wheel: d => set(to(t + d / 60)) });
  });
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** the room's sequencer: sixteen big steps of its track's pattern, each a note (drag it up or down), a rest, a slide
 * and an accent, the way the little bass boxes are programmed; PLAY runs it round
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function sequencer(x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const p = A.roomPattern(); if (!p) return;
  const t = U.room.track, len = Math.min(16, p.len || 16), ps = V.playStep ? V.playStep(t) : null, at = A.playing() && ps != null ? Math.floor(ps) % (p.len || 16) : -1;
  K.button('room.playSeq', x + 6, y + 6, 64, h - 12, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing(), font: 'ui' });
  const cx0 = x + 78, cw = Math.floor((w - 84) / len), focus = U.room.phase === 'show' ? U.room.focus : [];
  for (let s = 0; s < len; ++s) {
    const nx = cx0 + s * cw, n = p.notes.find((/** @type {Note} */ q) => q.s === s), beat = s % 4 === 0;
    const lit = focus.includes('STEP ' + s) && Math.floor(K.now() / 250) % 2 === 0;
    G.fill(nx + 1, y + 4, cw - 2, h - 8, s === at ? 'amber' : lit ? 'select' : beat ? 'g3' : 'g2');
    G.ctext(nx, y + 11, cw, String(s + 1), s === at ? 'black' : 'g8', 'small');
    // the note: its name, dragged up or down a semitone at a time; a click on a rest puts the last note back
    const label = n ? NAMES[n.n % 12] + (Math.floor(n.n / 12) - 1) : '—';
    G.fill(nx + 3, y + 18, cw - 6, 34, n ? 'paper' : 'g4');
    G.ctext(nx, y + 35, cw, label, n ? 'ink' : 'g8', 'ui');
    K.region(nx + 3, y + 18, cw - 6, 34, { id: 'room.seq.n' + s, kind: 'slider', cursor: 'ns', cmd: 'step.pitch', args: { s }, tip: 'Step ' + (s + 1) + ': drag up or down for the note, click for a note or a rest',
      down: () => { if (K.drag) /** @type {any} */ (K.drag).n0 = n ? n.n : 36; },
      move: (qx, qy) => { const d = /** @type {any} */ (K.drag); if (d && d.moved && d.n0 != null) { const v = Math.max(24, Math.min(84, d.n0 + Math.round((d.y0 - qy) / 8))); if (!n || v !== n.n) C.exec('step.pitch', { s, n: v }); } },
      click: () => C.exec('step.gate', { s }) });
    // slide and accent, a chunky switch each
    const sw2 = cw - 6, by = y + 56;
    const sl = !!(n && n.g), ac = !!(n && n.a);
    K.button('room.seq.g' + s, nx + 3, by, sw2, 22, { cmd: 'step.slide', args: { s }, label: 'SL', icon: null, on: sl, col: 'mO', font: 'small', tip: 'Slide into step ' + (s + 1) + ' from the note before' });
    K.button('room.seq.a' + s, nx + 3, by + 26, sw2, 22, { label: 'AC', icon: null, on: ac, col: 'rec', font: 'small', tip: 'Accent step ' + (s + 1) + ': harder, brighter',
      click: () => { C.exec('step.accent', { s }); const q = A.roomPattern().notes.find((/** @type {Note} */ o) => o.s === s); if (q) C.exec('step.velocity', { s, v: q.a ? 127 : 92 }); } });
  }
}

const MODE_NAMES = /** @type {Record<string, string>} */ ({ ION: 'MAJOR', DOR: 'DORIAN', PHR: 'PHRYGIAN', LYD: 'LYDIAN', MIX: 'MIXOLYDIAN', AEO: 'MINOR', HAR: 'HARMONIC MINOR' });
const METERS = /** @type {Record<string, string>} */ ({ 44: '4/4', 34: '3/4', 128: '12/8' });
const LANE_NAMES = /** @type {Record<string, string>} */ ({ K: 'KICK', S: 'SNARE', C: 'CLAP', H: 'HAT', O: 'OPEN HAT', T: 'TOM', R: 'RIM', B: 'BELL' });
/** a member's part as the genre writes it: the drummer's lanes, a row each, or a theme by scale degree; the step
 * playing lit. Returns the height drawn
 * @param {any} g @param {number} m @param {number} lx @param {number} y @param {number} gw @param {number} unit @param {boolean} on @param {number} at */
function partRows(g, m, lx, y, gw, unit, on, at) {
  const steps = g.meter === '34' || g.meter === '128' ? 12 : 16, beat = g.meter === '128' ? 3 : 4, cw = Math.floor(gw / steps);
  /** @param {string} pat @param {number} ry @param {Colour} col */
  const cells = (pat, ry, col) => {
    for (let s = 0; s < steps; ++s) {
      const c = pat[s] || '.', cx = lx + s * cw, hit = c !== '.' && c !== '-';
      G.fill(cx + 1, ry, cw - 2, unit - 2, s === at && on ? 'amber' : hit ? (on ? col : 'g6') : c === '-' ? 'g4' : s % beat === 0 ? 'g3' : 'g1');
      if (hit && m > 0 && cw > 14) G.ctext(cx, ry + unit / 2 - 1, cw, /[a-i]/.test(c) ? '-' + (c.charCodeAt(0) - 96) : c, 'black', 'small');
    }
  };
  if (m === 0) {
    const lanes = Object.keys(g.drums || {});
    lanes.forEach((ln, i) => { const ry = y + i * unit; G.text(lx - 6 - G.tw(LANE_NAMES[ln] || ln, 'small'), ry + unit / 2, LANE_NAMES[ln] || ln, 'g10', 'small'); cells(String(g.drums[ln]), ry, 'paper'); });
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
  const g = A.roomGenre(); if (!g) { G.text(x + 12, y + 20, 'THE GENRES ARE STILL LOADING', 'g10', 'ui'); return; }
  const fam = A.band.famCol(g.family);
  G.fill(x, y, 6, 58, fam);
  K.label('room.band.name', x + 16, y + 18, w - 260, g.name, 'white', 'title');
  const facts = [M.song.bpm + ' BPM', METERS[g.meter] || '4/4', (M.NOTE_NAMES[M.song.key] || '') + ' ' + (MODE_NAMES[g.mode] || g.mode), g.chord + ' CHORDS', g.plan + ' FORM'].join(' · ');
  K.label('room.band.facts', x + 16, y + 36, w - 260, facts, 'amber', 'small');
  K.label('room.band.from', x + 16, y + 50, w - 260, g.family + ' FAMILY' + (g.place ? ' · ' + String(g.place).toUpperCase() : '') + (g.year ? ', ' + g.year : ''), 'g10', 'small');
  K.button('room.band.example', x + w - 236, y + 12, 110, 36, { cmd: 'room.example', label: 'HEAR THE BAND', primary: true, font: 'small' });
  K.button('room.band.another', x + w - 120, y + 12, 110, 36, { cmd: 'room.another', label: 'ANOTHER', icon: 'dice', font: 'ui' });
  const lanes = Object.keys(g.drums || {}), rows = [Math.max(2, lanes.length), 1, 1, 1], unit = Math.max(12, Math.min(22, Math.floor((h - 72) / (rows.reduce((a, b) => a + b, 0) + 4))));
  const who = /** @type {string[]} */ (g.who || []), lx = x + 216, steps = g.meter === '34' || g.meter === '128' ? 12 : 16;
  let yy = y + 66;
  for (let m = 0; m < 4; ++m) {
    const tr = M.song.tracks[m], rh = rows[m] * unit + 8; if (!tr) continue;
    const on = !tr.mute, ps = A.playStep(m), at = ps == null ? -1 : Math.floor(ps) % steps;
    G.fill(x + 4, yy, w - 8, rh, on ? 'g2' : 'black');
    K.button('room.band.mute' + m, x + 10, yy + 4, 132, Math.min(rh - 8, 34), { cmd: 'track.mute', args: { t: m }, label: A.band.ROLES[m], on: !on, col: 'rec', font: 'ui',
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
  if (k > 0) K.button('room.backBtn', x + w - 100, y + 8, 84, 22, { cmd: 'room.back', label: 'BACK', font: 'small' });
  // the one sentence for now
  const say = phase === 'recap' ? steps[k].recap : phase === 'show' ? (U.room.said || 'Listen: this is how the band plays it.') : st.ask;
  const font = G.wrap(say, w - 40, 'big').length <= 3 ? 'big' : 'ui', lines = G.wrap(say, w - 40, font).slice(0, 5), lh = font === 'big' ? 26 : 15;
  lines.forEach((l, i) => G.text(x + 20, y + 54 + i * lh, l, phase === 'show' ? 'g10' : 'white', font));
  // the grid, below the words
  const gx = x + 20 + 120, gy = y + 54 + lines.length * lh + 14, gw = w - 40 - 120, foot = 76, rows = pad.rows.length;
  const rh = Math.max(18, Math.min(60, Math.floor((h - (gy - y) - foot - 10) / Math.max(1, rows)))), cw = Math.floor(gw / pad.steps);
  const live = phase === 'goal' || phase === 'do' || phase === 'recap', ps = A.playStep(part), play = ps == null ? -1 : Math.floor(ps) % pad.steps;
  pad.rows.forEach((row, i) => {
    const ry = gy + i * rh;
    G.text(gx - 12 - G.tw(row.label, 'title'), ry + rh / 2, row.label, row.root ? 'amber' : 'g11', 'title');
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
  for (let s = 0; s < pad.steps; s += pad.beat) G.text(gx + s * cw + 6, gy + rows * rh + 10, String(s / pad.beat + 1), 'g8', 'ui');
  // below: the one thing missing, or that it fits; and the buttons for now
  const by = y + h - foot + 14, missing = fit.says.find(t => t.startsWith('·'));
  const hint = phase === 'goal' ? 'Hear it once, or start: tap the grid.' : phase === 'show' ? '' : fit.ok ? '✓ IT FITS ' + g.name : missing ? missing.slice(2) : '';
  if (hint) G.wrap(hint, w - 520, 'big').slice(0, 2).forEach((l, i) => G.text(x + 20, by + 12 + i * 26, l, fit.ok && phase !== 'goal' ? 'plus' : 'amber', 'big'));
  const bw = 150, bh = 44, bx = x + w - 20 - bw;
  if (phase === 'goal') {
    K.button('room.showBtn', bx, by, bw, bh, { cmd: 'room.show', label: 'SHOW ME', primary: true, font: 'ui' });
    K.button('room.tryBtn', bx - bw - 10, by, bw, bh, { cmd: 'room.try', label: 'MY TURN', font: 'ui' });
  } else if (phase === 'do') {
    K.button('room.write.play', bx, by, bw, bh, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', primary: !A.playing(), font: 'ui' });
    K.button('room.write.example', bx - bw - 10, by, bw, bh, { cmd: 'room.example', label: 'HEAR THE BAND', font: 'ui' });
    K.button('room.showAgain', bx - 2 * (bw + 10), by, bw, bh, { cmd: 'room.show', label: 'SHOW ME', font: 'ui' });
  } else if (phase === 'recap') {
    K.button('room.nextBtn', bx, by, bw, bh, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', font: 'ui' });
    K.button('room.write.play', bx - bw - 10, by, bw, bh, { cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play', font: 'ui' });
    K.button('room.redo', bx - 2 * (bw + 10), by, bw, bh, { cmd: 'room.step', args: { k }, label: 'AGAIN', font: 'ui' });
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
  if (k > 0) K.button('room.backBtn', x + w - 100, y + 8, 84, 22, { cmd: 'room.back', label: 'BACK', font: 'small' });
  const say = phase === 'recap' ? s.recap : phase === 'show' ? 'Each one, once: ' + (U.room.said || '') : s.ask;
  G.wrap(say, w - 40, 'big').slice(0, 3).forEach((l, i) => G.text(x + 20, y + 54 + i * 26, l, phase === 'show' ? 'g10' : 'white', 'big'));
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
    if (shown) G.ctext(x, fy, w, e.ok ? '✓ YES: ' + e.choices[e.was].label : 'NO: THAT WAS ' + e.choices[e.was].label, e.ok ? 'plus' : 'amber', 'big');
    G.ctext(x, fy + 32, w, e.right + ' OF ' + e.need + ' RIGHT', 'g10', 'title');
  } else if (phase === 'goal') G.ctext(x, fy, w, 'Hear each one first, or start.', 'g10', 'big');
  // the buttons for now
  const b2 = 170, bb = 48, yb = y + h - bb - 16, xr = x + w - 20 - b2;
  if (phase === 'goal') {
    K.button('room.showBtn', xr, yb, b2, bb, { cmd: 'room.show', label: 'SHOW ME', primary: true, font: 'ui' });
    K.button('room.ear.play', xr - b2 - 12, yb, b2, bb, { cmd: 'room.ear.play', label: 'START', icon: 'play', font: 'ui' });
  } else if (phase === 'do') {
    K.button('room.ear.play', xr, yb, b2, bb, { cmd: 'room.ear.play', label: 'PLAY IT AGAIN', icon: 'play', primary: true, font: 'ui' });
    K.button('room.showAgain', xr - b2 - 12, yb, b2, bb, { cmd: 'room.show', label: 'HEAR EACH', font: 'ui' });
  } else if (phase === 'recap') {
    K.button('room.nextBtn', xr, yb, b2, bb, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', font: 'ui' });
    K.button('room.redo', xr - b2 - 12, yb, b2, bb, { cmd: 'room.step', args: { k }, label: 'AGAIN', font: 'ui' });
  }
}

/** beside the band: the genre's kin and parents, a button each, to learn one of them next; and any genre at all
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function kin(x, y, w, h) {
  G.fill(x, y, w, h, 'ink');
  const g = A.roomGenre(); if (!g) return;
  const list = A.band.genres(), here = list.findIndex(r => r.name === g.name), any = list[(here * 131 + 77) % list.length].name; // (a genre far from this one: a new one each time you move)
  K.button('room.anyGenre', x + 6, y + 6, w - 12, 24, { cmd: 'room.genre', args: { name: any }, label: 'ANY GENRE', icon: 'dice', font: 'small', tip: 'Learn a genre far from this one: ' + any });
  const names = /** @type {string[]} */ ([]);
  for (const n of [g.parent, ...(g.kin || [])]) if (n && n !== g.name && !names.includes(n) && list.some(r => r.name === n)) names.push(n);
  const kinned = names.length > 0; // (no kin named: its family instead)
  if (!kinned) for (const r of list) if (r.family === g.family && r.name !== g.name) names.push(r.name);
  K.label('room.kinHead', x + 8, y + 44, w - 16, kinned ? 'ITS KIN: LEARN ONE NEXT' : names.length ? 'ITS FAMILY: LEARN ONE NEXT' : 'ALONE IN ITS FAMILY', 'g10', 'small');
  const fit = Math.max(0, Math.floor((h - 56) / 24));
  names.slice(0, fit).forEach((n, i) => K.button('room.kin' + i, x + 6, y + 54 + i * 24, w - 12, 20, { cmd: 'room.genre', args: { name: n }, label: n, font: 'small', tip: 'Learn ' + n + ' next' }));
}

/** the counterpoint roll: the Notes page, with the course's figures over it, drawn in the room
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function roll(x, y, w, h) {
  const notes = V.pages.find((/** @type {{ key: string }} */ p) => p.key === 'notes');
  if (notes) { G.clip(x, y, w, h); try { notes.draw({ x, y, w, h }); } finally { G.unclip(); } }
}

const PH = ['GOAL', 'SHOW', 'DO', 'RECAP'];
/** the lesson: the steps, where you are in this one, what to do now
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function lesson(spec, x, y, w, h) {
  G.bevel(x, y, w, h, true, 'paper');
  const steps = /** @type {{ goal: string, ask?: string, recap: string }[]} */ (spec.lesson), k = U.room.step, s = steps[k];
  // the steps, a dot each: done green, this one amber
  const dot = Math.min(26, Math.floor((150) / Math.max(1, steps.length)) + 8);
  steps.forEach((st, i) => {
    const dx = x + 10 + i * dot, col = i === k ? 'amber' : U.room.done[i] ? 'mG' : 'g10';
    G.fill(dx, y + 8, dot - 4, 16, col); G.ctext(dx, y + 16, dot - 4, String(i + 1), 'black', 'small');
    K.region(dx, y + 8, dot - 4, 16, { id: 'room.dot' + i, cursor: 'hand', cmd: 'room.step', args: { k: i }, tip: (i + 1) + '. ' + st.goal, click: () => C.exec('room.step', { k: i }) });
  });
  // where in the loop: GOAL, SHOW, DO, RECAP
  const at = U.room.finished ? 4 : ['goal', 'show', 'do', 'recap'].indexOf(U.room.phase), px = x + 14 + steps.length * dot;
  PH.forEach((p, i) => { const bx = px + i * 62; G.fill(bx, y + 8, 58, 16, i === at ? 'ink' : i < at ? 'g11' : 'g12'); G.ctext(bx, y + 16, 58, p, i === at ? 'amber' : 'g6', 'small'); });
  const tx = x + 12, tw = w - 24 - 150, by = y + h - 30;
  if (U.room.finished) {
    K.label('room.goal', tx, y + 40, tw, 'WHAT YOU LEARNED IN ' + spec.title, 'ink', 'title');
    const lines = steps.map((st, i) => (U.room.done[i] ? '✓ ' : '  ') + st.recap);
    G.wrap(lines.join('\n'), w - 24, 'ui').slice(0, 4).forEach((l, i) => G.text(tx, y + 60 + i * 13, l, 'ink', 'ui'));
    K.button('room.again', x + w - 140, by, 128, 22, { cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN', font: 'small' });
    return;
  }
  K.label('room.goal', tx, y + 40, tw, (k + 1) + '. ' + s.goal.toUpperCase(), 'ink', 'title');
  /** @param {string} text @param {Colour} [col] */
  const say = (text, col = 'ink') => G.wrap(text, tw, 'ui').slice(0, 3).forEach((l, i) => G.text(tx, y + 60 + i * 13, l, col, 'ui'));
  const course = spec.surface === 'counterpoint' ? A.course() : null;
  const ask = s.ask || (course && course.task) || '';
  if (U.room.phase === 'goal') {
    say(ask || 'Watch it done once, then try it yourself.');
    K.button('room.showBtn', x + w - 140, y + 36, 128, 24, { cmd: 'room.show', label: 'SHOW ME', primary: true, font: 'ui' });
    K.button('room.tryBtn', x + w - 140, y + 64, 128, 22, { cmd: 'room.try', label: 'MY TURN', font: 'small' });
  } else if (U.room.phase === 'show') {
    say(U.room.said || 'Watch and listen. The studio puts everything back when it is done.', 'g4');
  } else if (U.room.phase === 'do') {
    say(ask);
    const secs = Math.round((Date.now() - U.room.t0) / 1000);
    if (U.room.counts) K.label('room.stats', tx, by + 11, tw, U.room.touches + (U.room.touches === 1 ? ' TOUCH' : ' TOUCHES') + ' · ' + U.room.keys + (U.room.keys === 1 ? ' KEY' : ' KEYS') + ' · ' + secs + ' S', 'g6', 'small');
    if (course) {
      K.button('room.hearMine', x + w - 140, y + 36, 128, 22, { cmd: 'course.hear', args: { which: 'task' }, label: 'HEAR MINE', font: 'small' });
      K.button('room.checkBtn', x + w - 140, y + 62, 128, 22, { cmd: 'room.check', label: 'CHECK', primary: true, font: 'small' });
      const mark = U.course.marks && U.course.marks.length && !course.passed ? (U.course.lines[1] || U.course.lines[0] || '') : '';
      if (mark) G.wrap(String(mark), tw, 'small').slice(0, 1).forEach(l => G.text(tx, by + 2, l, 'recDk', 'small'));
    } else K.button('room.showAgain', x + w - 140, y + 36, 128, 22, { cmd: 'room.show', label: 'SHOW AGAIN', font: 'small' });
  } else {
    // listening first: what changed, before and after; how long it took only if you ask (HOW IT WENT)
    const st = U.room.stats[k];
    if (U.room.found) K.label('room.found', tx, y + 56, tw, 'YOU FOUND THIS YOURSELF, BEFORE THE LESSON ASKED.', 'plusDk', 'small');
    G.wrap(s.recap, tw, 'ui').slice(0, 2).forEach((l, i) => G.text(tx, y + 68 + i * 13, l, 'ink', 'ui'));
    let bx = tx;
    if (spec.surface === 'rack') {
      K.button('room.hearBefore', bx, by + 4, 104, 20, { cmd: 'room.hear', args: { which: 'before' }, label: 'HEAR BEFORE', font: 'small' }); bx += 108;
      K.button('room.hearAfter', bx, by + 4, 104, 20, { cmd: 'room.hear', args: { which: 'after' }, label: 'HEAR AFTER', font: 'small' }); bx += 108;
    }
    K.button('room.countsBtn', bx, by + 4, 104, 20, { cmd: 'room.counts', label: 'HOW IT WENT', font: 'small', col: 'select' }); bx += 112;
    if (st && U.room.counts) K.label('room.took', bx, by + 14, Math.max(10, tx + tw - bx), st.touches + (st.touches === 1 ? ' TOUCH' : ' TOUCHES') + (st.secs ? ', ' + st.secs + ' S' : ''), 'g6', 'small');
    K.button('room.nextBtn', x + w - 140, y + 36, 128, 24, { cmd: 'room.next', primary: true, label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', font: 'ui' });
    K.button('room.redo', x + w - 140, y + 64, 128, 22, { cmd: 'room.step', args: { k }, label: 'AGAIN', font: 'small' });
  }
  if (k > 0) K.button('room.backBtn', x + w - 140, by + 4, 128, 20, { cmd: 'room.back', label: 'BACK', font: 'small' });
}
})();
