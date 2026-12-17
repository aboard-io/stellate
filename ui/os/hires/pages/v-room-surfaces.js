(() => {
'use strict';
// The MIX, CHORDS, FORM and CUBES rooms drawn (their logic: os/app/room-surfaces.js). Each shows one thing at a time,
// big: the step, the one sentence for now and how far it has got, the one control or the few buttons this step is
// about, and along the bottom BACK, SKIP, SHOW ME and the room's own PLAY. The STUDIOS page (v-studios.js) dims the rest of the window and hands the room's rect here.
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;

/** how far a step has got: a bar lit to where it stands (green when it is so), the span it must reach marked, its words
 * over it (on the lesson's paper) or above it (on a dark surface) @param {string} id @param {RoomScore} sc
 * @param {number} x @param {number} y @param {number} w @param {boolean} dark */
V.roomMeter = (id, sc, x, y, w, dark) => {
  const h = dark ? 8 : 12, by = dark ? y + 16 : y, span = sc.lo < 1 || sc.hi < 1;
  const dist = sc.ok ? 0 : span ? (sc.at < sc.lo ? sc.lo - sc.at : sc.at > sc.hi ? sc.at - sc.hi : 0) : (1 - sc.at);
  const meterCol = sc.ok ? 'plus' : dist < 0.16 ? 'amber' : 'mB';
  if (dark) K.elide(id, x, y + 6, w, sc.text, meterCol, 'title');
  G.fill(x, by, w, h, dark ? 'g3' : 'g11');
  if (span) G.fill(x + Math.round(w * sc.lo), by, Math.max(3, Math.round(w * (sc.hi - sc.lo))), h, dark ? 'g6' : 'g8'); // (where it must get to)
  if (span) G.fill(x + Math.round(w * sc.at) - 2, by - 2, 4, h + 4, meterCol); // (a meter: where it stands)
  else G.fill(x, by, Math.round(w * sc.at), h, meterCol); // (a count: filled as it goes)
  if (!dark) K.elide(id, x, y + 6, w, sc.text, 'ink', 'small', 'center');
  return dark ? 28 : h;
};

/** the top of a room's surface: where you are, the one thing to do now and how far it has got, and GOOD with what the
 * step before taught. Finished: that it is, and the room stays to play in. Returns where the words end
 * @param {any} spec @param {number} x @param {number} y @param {number} w */
function top(spec, x, y, w) {
  const steps = /** @type {any[]} */ (spec.lesson), k = U.room.step, s = steps[k], show = U.room.phase === 'show', fin = !!U.room.finished;
  K.label('room.s.goal', x + 20, y + 18, w - 300, fin ? 'THAT IS ' + spec.title : (k + 1) + ' OF ' + steps.length + ' · ' + String(s.goal).toUpperCase(), 'white', 'title');
  G.fill(x + w - 180, y + 16, 160, 4, 'g3'); G.fill(x + w - 180, y + 16, Math.round(160 * U.room.done.filter(Boolean).length / steps.length), 4, 'plus');
  const say = fin ? 'Keep playing, or start again from the first step.' : show ? (U.room.said || 'Watch and listen.') : String(s.ask || '');
  const font = G.wrap(say, w - 40, 'big').length <= 2 ? 'big' : 'ui', lh = font === 'big' ? 26 : 16, lines = G.wrap(say, w - 40, font).slice(0, 4);
  lines.forEach((l, i) => K.elide('room.s.say' + i, x + 20, y + 50 + i * lh, w - 40, l, show ? 'g10' : 'white', font));
  let yy = y + 50 + lines.length * lh;
  const sc = fin || show ? null : A.roomScore();
  if (sc) yy += V.roomMeter('room.s.score', sc, x + 20, yy, Math.min(360, w - 40), true) + 4;
  if (U.room.praise) { // (the step before, done: GOOD, and its idea to keep)
    const pl = G.wrap('GOOD. ' + U.room.praise, w - 40, 'ui').slice(0, 2);
    pl.forEach((l, i) => K.elide('room.s.praise' + i, x + 20, yy + 6 + i * 15, w - 40, l, 'plus', 'ui')); yy += pl.length * 15 + 4;
  } else if (!fin && !show) {
    const hint = /** @type {any} */ (A).roomCoachHint ? /** @type {any} */ (A).roomCoachHint() : '';
    if (hint) { K.elide('room.s.coach', x + 20, yy + 6, w - 40, hint, 'amber', 'small'); yy += 16; }
  }
  return yy;
}

/** the buttons along the bottom: BACK at the left; at the right SKIP, SHOW ME where the step has a demonstration, and
 * the step's own (its PLAY). Finished: START AGAIN and LEAVE. Returns their top
 * @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{ id: string, cmd: string, label: string, icon?: string, args?: any }[]} mine */
function buttons(spec, x, y, w, h, mine) {
  const steps = /** @type {any[]} */ (spec.lesson), k = U.room.step, s = steps[k], bw = 168, bh = 36, by = y + h - bh - 14;
  let bx = x + w - 20 - bw;
  const put = (/** @type {string} */ id, /** @type {any} */ o) => { K.button(id, bx, by, bw, bh, Object.assign({ font: 'ui' }, o)); bx -= bw + 12; };
  if (U.room.finished) { put('room.doneLeave', { cmd: 'room.leave', label: 'LEAVE', icon: 'left', primary: true }); put('room.again', { cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN' }); }
  else if (U.room.phase !== 'show') {
    if (U.room.won) { const nw = bw + 60; bx = x + w - 20 - nw; K.button('room.skipBtn', bx, by, nw, 44, { cmd: 'room.next', label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', icon: 'right', font: 'title', primary: true }); bx -= bw + 12; } // (heard: a big NEXT, 44 high as PLAY)
    else put('room.skipBtn', { cmd: 'room.next', label: k >= steps.length - 1 ? 'FINISH' : 'SKIP', icon: 'right' });
    if ((s.show || []).length) put('room.showBtn', { cmd: 'room.show', label: 'SHOW ME' });
  }
  for (const b of mine) put(b.id, { cmd: b.cmd, args: b.args, label: b.label, icon: b.icon });
  if (k > 0 && !U.room.finished && U.room.phase !== 'show') K.button('room.backBtn', x + 20, by, 120, bh, { cmd: 'room.back', label: 'BACK', icon: 'left', font: 'ui' });
  return by;
}

const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

// ---- MIX: the step's control big, the other faders small and dim beside it
/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function mix(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const k = A.roomMixControl(); if (!k) return;
  const ty = top(spec, x, y, w), by = buttons(spec, x, y, w, h, [
    { id: 'room.s.play', cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }]);
  const live = U.room.phase !== 'show', ay = ty + 24, ah = by - ay - 30;
  if (k.what === 'pan') {
    // a pan: one wide bar, left to right, the middle marked
    const bx = x + 140, bw = w - 280, cy = ay + ah / 2, at = bx + (k.get() + 100) / 200 * bw;
    G.ctext(x, cy - 52, w, k.names[k.t], 'amber', 'title');
    G.fill(bx, cy - 22, bw, 44, 'g2'); G.fill(bx + bw / 2 - 1, cy - 30, 2, 60, 'g6');
    G.fill(at - 14, cy - 30, 28, 60, 'paper');
    G.ctext(bx - 60, cy, 50, 'L', 'g10', 'big'); G.ctext(bx + bw + 10, cy, 50, 'R', 'g10', 'big');
    G.ctext(x, cy + 54, w, k.get() === 0 ? 'THE MIDDLE' : Math.abs(Math.round(k.get())) + (k.get() < 0 ? ' LEFT' : ' RIGHT'), 'white', 'title');
    if (live) K.region(bx - 20, cy - 34, bw + 40, 68, { id: 'room.s.fader', kind: 'slider', cursor: 'ew', cmd: 'room.mix.set', tip: 'Drag left or right',
      get: () => k.get(), set: (/** @type {number} */ v) => C.exec('room.mix.set', { value: v }), min: -100, max: 100, def: 0,
      down: (qx) => C.exec('room.mix.set', { value: clamp((qx - bx) / bw * 200 - 100, -100, 100) }), move: (qx) => C.exec('room.mix.set', { value: clamp((qx - bx) / bw * 200 - 100, -100, 100) }) });
    return;
  }
  // a level or a send: the four tracks as faders, this one big and lit, the others narrow and dim
  const big = 150, small = 56, gap = 40, total = big + 3 * small + 3 * gap, x0 = x + Math.floor((w - total) / 2);
  let cx = x0;
  for (let t = 0; t < 4; ++t) {
    const on = t === k.t, cw = on ? big : small, v = on ? k.get() : k.levels[t], fy = ay + 20, fh = ah - 40;
    G.fill(cx, fy, cw, fh, on ? 'g2' : 'g1');
    G.fill(cx + (on ? 10 : 4), fy + fh - fh * v / 100, cw - (on ? 20 : 8), fh * v / 100, on ? (k.what === 'send' ? 'mB' : 'amber') : 'g4');
    if (on) G.fill(cx - 6, fy + fh - fh * v / 100 - 5, cw + 12, 10, 'paper');
    G.ctext(cx - 20, fy + fh + 16, cw + 40, k.names[t], on ? 'white' : 'g6', on ? 'title' : 'small');
    if (on) G.ctext(cx, fy - 12, cw, (k.what === 'send' ? 'REVERB ' : '') + Math.round(v), 'white', 'title');
    if (on && live) {
      const val = (/** @type {number} */ qy) => clamp((fy + fh - qy) / fh * 100, 0, 100);
      K.region(cx - 10, fy - 10, cw + 20, fh + 20, { id: 'room.s.fader', kind: 'slider', cursor: 'ns', cmd: 'room.mix.set', tip: 'Drag up or down',
        get: () => k.get(), set: (/** @type {number} */ q) => C.exec('room.mix.set', { value: q }), min: 0, max: 100, def: 0,
        down: (qx, qy) => C.exec('room.mix.set', { value: val(qy) }), move: (qx, qy) => C.exec('room.mix.set', { value: val(qy) }) });
    }
    cx += cw + gap;
  }
}

// ---- CHORDS: your four chords big along the top, the numerals to tap below
/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function chords(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const c = A.roomChords(), st = /** @type {any} */ (A.roomStep()), want = /** @type {string[]} */ ((st && st.check && st.check.chords) || []);
  const ty = top(spec, x, y, w), by = buttons(spec, x, y, w, h, [
    { id: 'room.s.play', cmd: 'room.chords.play', label: c.busy ? 'STOP' : 'PLAY THE CHORDS', icon: c.busy ? 'stop' : 'play' }]);
  // the four places
  const sw = 150, sh = 96, sg = 20, sx0 = x + Math.floor((w - (4 * sw + 3 * sg)) / 2), sy = ty + 26;
  for (let i = 0; i < 4; ++i) {
    const d = c.slots[i], sx = sx0 + i * (sw + sg), asked = i < want.length, right = d >= 0 && asked && (!want[i] || c.nums[d] === want[i]);
    G.fill(sx, sy, sw, sh, c.at === i ? 'amber' : d < 0 ? 'g2' : U.room.phase === 'do' && asked && want[i] ? (right ? 'plusDk' : 'g5') : 'g4');
    if (d >= 0) { G.ctext(sx, sy + 38, sw, c.nums[d], 'white', 'big'); G.ctext(sx, sy + 70, sw, c.names[d], 'g12', 'big'); }
    else G.ctext(sx, sy + sh / 2, sw, String(i + 1), 'g6', 'title');
    if (d >= 0 && U.room.phase === 'do') K.region(sx, sy, sw, sh, { id: 'room.s.slot' + i, cursor: 'hand', cmd: 'room.chord.clear', args: { i }, tip: 'Take this chord out', click: () => C.exec('room.chord.clear', { i }) });
  }
  // the numerals
  const nb = 7, bw = Math.min(130, Math.floor((w - 40 - 12 * (nb - 1)) / nb)), bh = 84, bx0 = x + Math.floor((w - (nb * bw + (nb - 1) * 12)) / 2), ny = Math.max(sy + sh + 40, Math.floor((sy + sh + by) / 2) - bh / 2);
  c.nums.forEach((n, d) => {
    const bx = bx0 + d * (bw + 12);
    K.button('room.s.chord' + d, bx, ny, bw, bh, { cmd: 'room.chord', args: { d }, label: n, icon: null, font: 'big', tip: c.names[d] + ': ' + n });
    G.ctext(bx, ny + bh + 16, bw, c.names[d], 'g10', 'big');
  });
}

// ---- FORM: your song as a row of blocks along the top, the band's sections to add below
const KIND_COL = /** @type {Record<string, Colour>} */ ({ INTRO: 'g8', VERSE: 'mB', CHORUS: 'mO', BRIDGE: 'mP', SOLO: 'mG', OUTRO: 'g8', BREAK: 'g10', BUILD: 'mG', DROP: 'mO', HEAD: 'mO', TAG: 'g8' });
/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function form(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const f = A.roomBlocks();
  const ty = top(spec, x, y, w), by = buttons(spec, x, y, w, h, [
    { id: 'room.s.play', cmd: 'room.form.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }]);
  // your song, in order: a block each, a tap takes it out
  const oy = ty + 40, ow = Math.min(130, Math.floor((w - 40 - 8 * 11) / 12)), oh = 64;
  G.text(x + 20, oy - 14, 'YOUR SONG', 'g10', 'title');
  if (!f.order.length) { G.fill(x + 20, oy, w - 40, oh, 'g1'); G.text(x + 36, oy + oh / 2, 'Nothing yet: tap a section below.', 'g6', 'big'); }
  f.order.forEach((k, i) => {
    const bx = x + 20 + i * (ow + 8);
    G.fill(bx, oy, ow, oh, KIND_COL[k] || 'amber'); G.ctext(bx, oy + oh / 2, ow, G.fit(k, ow - 6, 'ui'), 'black', 'ui');
    if (U.room.phase === 'do') K.region(bx, oy, ow, oh, { id: 'room.s.placed' + i, cursor: 'hand', cmd: 'room.block.take', args: { i }, tip: 'Take ' + k + ' out', click: () => C.exec('room.block.take', { i }) });
  });
  // the sections to add
  const n = f.blocks.length, bw = Math.min(170, Math.floor((w - 40 - 14 * (n - 1)) / Math.max(1, n))), bh = 90, bx0 = x + Math.floor((w - (n * bw + (n - 1) * 14)) / 2), ny = Math.floor((oy + oh + by) / 2) - bh / 2;
  f.blocks.forEach((k, i) => K.button('room.s.block' + i, bx0 + i * (bw + 14), ny, bw, bh, { cmd: 'room.block', args: { name: k }, label: k, icon: null, font: 'big', col: KIND_COL[k] || 'amber', on: true }));
  if (U.room.phase === 'do' && f.missing && !U.room.finished) K.elide('room.s.missing', x + 20, by - 22, w - 40, 'STILL TO DO: ' + f.missing, 'amber', 'title');
}

// ---- CUBES: the step's cube big at the left, in the view the step is about (its tab lit amber); at the right the few
// buttons the step needs and how far along it is
const VIEW_NAMES = /** @type {Record<string, string>} */ ({ wire: 'WIRE', slices: 'SLICES', frames: 'FRAMES', ribbon: 'RIBBON', torus: 'TORUS' });
/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function cube(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const q = A.roomCube(); if (!q) return;
  const ty = top(spec, x, y, w), by = buttons(spec, x, y, w, h, [
    { id: 'room.s.play', cmd: 'room.play', label: A.playing() ? 'STOP' : 'PLAY', icon: A.playing() ? 'stop' : 'play' }]);
  const rw = 230, cx = x + 20, cw = w - 60 - rw, rx = cx + cw + 20, cy = ty + 8, ch = by - cy - 16;
  // the views, as tabs over the cube: the one this step is about marked ●, the one shown pressed
  const all = q.kind === 'harmony' ? ['frames', 'torus', 'wire'] : q.kind === 'lfo' ? ['slices', 'frames', 'wire'] : q.kind === 'wave' ? K.cube.VIEWS.filter(v => v !== 'torus' || (q.op && (q.op.wrapX || q.op.wrapY || q.op.wrapZ))) : ['frames', 'wire', 'slices'];
  const now = (K.cube.state(q.id) || { view: q.view }).view;
  K.tabs('room.s.views', cx, cy, Math.min(cw, all.length * 84), 18, all.map(v => ({ id: 'room.s.view.' + v, cmd: 'cube.view', args: { id: q.id, v }, label: (v === q.view ? '● ' : '') + (VIEW_NAMES[v] || v.toUpperCase()), icon: null, on: now === v,
    tip: v === q.view ? 'This step is about the cube seen as ' + (VIEW_NAMES[v] || v) : 'See the cube as ' + (VIEW_NAMES[v] || v) })), { font: 'ui', col: 'amber' });
  if (now !== q.view && q.view) K.label('room.s.viewHint', cx + Math.min(cw, all.length * 84) + 12, cy + 9, cw - Math.min(cw, all.length * 84) - 12, 'THIS STEP: ' + (VIEW_NAMES[q.view] || q.view), 'amber', 'small');
  // the step's own: a big button or two, and how far along
  const bh = 40;
  let yy = cy + 26;
  const big = (/** @type {string} */ id, /** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {any} */ o = {}) => { K.button(id, rx, yy, rw, bh, Object.assign({ cmd, args, label, icon: null, font: 'title' }, o)); yy += bh + 10; };
  let said = 0; const say = (/** @type {string} */ s, /** @type {Colour} */ col = 'g10') => { G.wrap(s, rw, 'title').slice(0, 3).forEach(l => { K.label('room.s.say' + said++, rx, yy + 10, rw, l, col, 'title'); yy += 20; }); yy += 6; };
  const op = q.op, st = /** @type {any} */ (A.roomStep());
  if (q.kind === 'wave' && op) {
    say(['X', 'Y', 'Z'].map((a, i) => a + ' ' + Math.round(/** @type {any} */ (op)[['pos', 'posY', 'posZ'][i]] || 0)).join('  '), 'white');
    if (st.check.cube === 'path') { big('room.s.newpath', 'cube.path', { k: 0 }, 'NEW PATH', { primary: !(op.drive | 0) }); big('room.s.wander', 'cube.wander', { k: 0 }, 'WANDER');
    }
    if (st.check.cube === 'wrap') ['wrapX', 'wrapY', 'wrapZ'].forEach((key, a) => { const on = !!(/** @type {any} */ (op))[key];
      big('room.s.' + key, 'op.value', { k: 0, key, value: on ? 0 : 1 }, 'WRAP ' + 'XYZ'[a], { on, tip: on ? 'XYZ'[a] + ' is a circle. Click to give it two ends' : 'Make ' + 'XYZ'[a] + ' a circle: past the last wave, the first' }); });
    if (st.check.cube === 'rule') ['MIX', 'STEP'].forEach((lab, v) => big('room.s.rule' + v, 'op.value', { k: 0, key: 'rule', value: v }, lab, { on: (op.rule | 0) === v,
      tip: v ? 'Play the nearest wave alone, a step at a time' : 'Blend the waves round the point' }));
  } else if (q.kind === 'lfo' && q.lfo) {
    const pl = M.lfoPlace(q.lfo.shape | 0), now = (q.lfo.shape | 0) === 13 ? 'A BLEND' : pl >= 0 ? M.LFO_SHAPES[q.lfo.shape | 0] : M.LFO_SHAPES[q.lfo.shape | 0] || '';
    say('LFO 1: ' + now, 'white');
    big('room.s.lfoWander', 'lfo.wander', { k: 0 }, 'WANDER');
  } else if (q.kind === 'harmony') {
    const pr = M.song.progs[0], names = pr ? pr.chords.map(c => window.S88Chords.name(c, M.song)) : [];
    say(names.slice(-6).join(' '), 'white');
    if (pr && pr.chords.length > 1) big('room.s.undoChord', 'chord.remove', { p: 0, i: pr.chords.length - 1 }, 'TAKE THE LAST OUT');
  } else if (q.kind === 'rhythm') {
    big('room.s.more', 'rhythm.density', { d: 1 }, 'MORE HITS', { icon: 'up' }); big('room.s.fewer', 'rhythm.density', { d: -1 }, 'FEWER HITS', { icon: 'down' });
    say(q.hits + ' HITS IN THE BAR', 'white');
  } else if (q.kind === 'chip') {
    if (!q.chip) big('room.s.chip', 'chip.add', {}, 'ADD A CHIP', { primary: true });
    else say('CLICK IN THE CUBE FOR A TICK', 'white');
  }
  const qy = cy + 26, qh = ch - 26;
  if (q.kind === 'wave' && q.op) V.opCube(q.op, 0, cx, qy, cw, qh, true);
  else if (q.kind === 'lfo' && q.lfo) { const d = Object.assign(V.lfoCube(q.lfo, 0, true), { title: 'LFO 1 · ' + (q.lfo.table || 'LFO SHAPES') }); d.views = [K.cube.viewOf(q.id, d, cw, qh)]; K.cube(q.id, cx, qy, cw, qh, d); } // (its views are the tabs over it)
  else if (q.kind === 'harmony') V.harmonyCube('rm.harm', cx, qy, cw, qh, 0);
  else if (q.kind === 'rhythm') V.rhythmPanel(cx, qy, cw, qh);
  else if (q.kind === 'chip' && q.op) {
    const name = q.op.table || 'SAW', d = V.cubeOfSet.dims(name), c = q.chip, cp = /** @type {any} */ (M).cubePos, live = ((cp && cp[U.track]) || [])[0];
    const at = (/** @type {number[]} */ v, /** @type {number} */ i) => v.length ? v[Math.min(i, v.length - 1)] | 0 : 0;
    const places = c ? Array.from({ length: Math.min(16, c.n) }, (_, i) => ({ x: at(c.ms[0], i), y: at(c.ms[1], i), z: at(c.ms[2], i), time: i ? 120 : 0 })) : [];
    // (the track's chip: its colour, as CHIP's)
    K.cube(q.id, cx, qy, cw, qh, { dims: d, axes: ['CUBE', 'CUBE Y', 'CUBE Z'], col: G.TRACK[U.track % 8], title: name + ' · THE CHIP', read: V.cubeOfSet.read(name, d, q.op),
      live: live ? [live[0], live[1], live[2] || 0] : null, view: 'frames', views: ['frames', 'wire', 'slices'],
      paths: c ? [{ places: places.length ? places : [{ x: 0, y: 0, z: 0, time: 0 }], loop: c.loop }] : [], edit: c ? 0 : null, pathEdit: c ? A.roomChipEdit() : null });
  }
  K.owner(null); K.panels.push({ stop: true, at: K.hits.length }); // (the room's buttons are no panel's)
}

V.roomViews = { mix, chords, form, cube };
V.roomTop = top; V.roomButtons = buttons; // (for a room drawn elsewhere: the DJ training, v-dj.js; listening and writing a part, v-studios.js)
})();
