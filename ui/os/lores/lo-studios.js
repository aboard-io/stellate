// STELLATE 88: LO-RES THE STUDIOS (docs/ROADMAP.md 1b; HI-RES's menu on DESIGN, ui/os/app/studios.js): a card of MORE.
// Each studio a heading, what it is, its tools a button each (a tap puts the tool on the track in front as a USER insert:
// studio.put; its four knobs are then the insert's, on MIX), its keyboards (a tap makes the track play the recording
// chosen on SAMPLE from the keys: studio.keys) and its pieces (a tap opens the script at THE CONSOLE, said
// line by line, with RUN). DESIGN itself is HI-RES's; here a tool is heard, not drawn.
(function () {
'use strict';
const V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, M = window.S88, U = V.U, G = window.S88G, K = window.S88K;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const btn = (/** @type {string} */ cmd, /** @type {any} */ args, /** @type {string} */ label, /** @type {string | null} */ icon, /** @type {any} */ o = undefined) => ({ btn: Object.assign({ cmd, args, label, icon }, o || {}) });
/** a piece: its script opened at THE CONSOLE (open studios/NAME), the console shown */
const piece = (/** @type {string} */ file) => { C.exec('console.line', { value: 'open studios/' + file }); C.exec('lo.card', { card: 'console' }); };
const cards=A.editorStudios.filter(c=>c.id!=='loss');
const playCards = () => /** @type {any[]} */ (/** @type {any} */ (A).playStudios || []);
LO.openStudio=id=>{
  if (!A.editorStudios.some(c=>c.id===id) && !playCards().some(c=>c.id===id)) return;
  if (id==='loss') {
    LO.go('looper');
    if (!U.looper.loss) C.exec('loss.view');
    return;
  }
  LO.go('studios');
  C.exec('lo.view',{page:'studios',v:id});
};

// ======================================================================= a room (os/app/rooms.js; HI-RES's v-studios.js)
// A room open: its lesson, one thing at a time. The header: the room's name, MORE (its steps, the lesson put away, OPEN
// IN EDITOR, START FRESH, MAKE YOUR OWN, another genre) and LEAVE at the right end. Under it the step, the one sentence
// for now (large where it fits), how far it has got, GOOD and what the step before taught, the one control or the few
// buttons this step is about, and along the bottom the room's own PLAY, SHOW ME, SKIP and BACK. The music plays on and
// a step done moves on by itself. Finished: START AGAIN and LEAVE. (The counterpoint room keeps its own loop: SHOW ME
// and MY TURN, CHECK, NEXT.)
const any = (/** @type {any} */ x) => x;
const KIND_COL = /** @type {Record<string, Colour>} */ ({ INTRO: 'g8', VERSE: 'mB', CHORUS: 'mO', BRIDGE: 'mP', SOLO: 'mG', OUTRO: 'g8', BREAK: 'g10', BUILD: 'mG', DROP: 'mO', HEAD: 'mO', TAG: 'g8' });
const DECK_COL = /** @type {Colour[]} */ (['mB', 'mO']);
/** the genres to learn next: this one's parent and kin, else its family @returns {string[]} */
const kin = () => { const g = A.roomGenre(); if (!g) return []; const list = /** @type {any[]} */ (A.band.genres()), names = /** @type {string[]} */ ([]);
  for (const n of [g.parent, ...(g.kin || [])]) if (n && n !== g.name && !names.includes(n) && list.some(q => q.name === n)) names.push(n);
  if (!names.length) for (const q of list) if (q.family === g.family && q.name !== g.name) names.push(q.name);
  const here = list.findIndex(q => q.name === g.name), far = list[(here * 131 + 77) % list.length].name; if (!names.includes(far) && far !== g.name) names.push(far); // (and one far from this one)
  return names; };
LO.SHEETS.room = () => { const spec = any(A.room()); if (!spec) return { title: 'NO STUDIO OPEN', items: [] };
  const items = /** @type {any[]} */ ([{ head: 'THE STEPS' }]).concat(spec.lesson.map((/** @type {any} */ st, /** @type {number} */ i) => ({ label: (i + 1) + '  ' + String(st.goal).toUpperCase(), hint: U.room.done[i] ? 'DONE' : '', cmd: 'room.step', args: { k: i }, on: i === U.room.step && !U.room.finished })));
  items.push({ head: 'THE STUDIO' }, { label: 'BACK A STEP', icon: 'left', cmd: 'room.back', args: {} }, { label: U.room.lesson ? 'PUT THE LESSON AWAY' : 'THE LESSON', cmd: 'room.lesson', args: {} });
  if (spec.surface === 'counterpoint') items.push({ label: 'HOW IT WENT', hint: U.room.counts ? 'SHOWN' : '', cmd: 'room.counts', args: {} });
  items.push({ label: 'OPEN IN EDITOR', icon: 'pencil', cmd: 'room.edit', args: {} });
  if (C.when('room.fresh', {})) items.push({ label: 'START FRESH', cmd: 'room.fresh', args: {} });
  items.push({ label: 'MAKE YOUR OWN', cmd: 'room.copy', args: {} });
  if (spec.surface === 'band') { items.push({ head: 'LEARN ANOTHER GENRE' }); kin().forEach(n => items.push({ label: n, cmd: 'room.genre', args: { name: n } })); }
  return { title: spec.title, per: 1, items }; };

/** the part you write (a band room): its bar as one grid, a row a lane or a note of the scale; a tap puts a note in or
 * takes it out. The genre's own hits are a faint mark. One target, as NOTES's grid is: a finger lands on a cell of it
 * @param {any} pad @param {number} part @param {boolean} live */
const padRow = (pad, part, live) => ({ h: pad.rows.length * 26 + 2, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
  const lw = 34, gx = x + lw, cw = (w - lw) / pad.steps, RH = 26, col = /** @type {Colour} */ (['paper', 'mO', 'mB', 'mG'][part]), ps = A.playStep(part), play = ps == null ? -1 : Math.floor(ps) % pad.steps;
  G.fill(x, y, w, pad.rows.length * RH, 'ink');
  pad.rows.forEach((/** @type {any} */ row, /** @type {number} */ i) => {
    const ry = y + i * RH;
    K.elide('lo.rm.pad.l' + i, x + 2, ry + RH / 2, lw - 4, row.label, row.root ? 'amber' : 'g11', 'small');
    for (let s = 0; s < pad.steps; ++s) { const cx = Math.round(gx + s * cw), cw1 = Math.round(gx + (s + 1) * cw) - cx;
      G.fill(cx + 1, ry + 1, cw1 - 2, RH - 2, s === play ? 'g5' : s % pad.beat === 0 ? 'g3' : 'g2');
      const r0 = row.ref[s % row.ref.length]; if (r0 && r0 !== '.' && r0 !== '-') G.fill(cx + cw1 / 2 - 2, ry + RH / 2 - 2, 4, 4, 'g6'); }
    for (const q of pad.notes) if (q.n === row.n && q.s < pad.steps) { const len = pad.drum ? 1 : Math.max(1, Math.min(q.l || 1, pad.steps - q.s)); G.fill(Math.round(gx + q.s * cw) + 2, ry + 3, Math.round(len * cw) - 4, RH - 6, col); }
  });
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => [K.clamp(Math.floor((my - y) / RH), 0, pad.rows.length - 1), K.clamp(Math.floor((mx - gx) / cw), 0, pad.steps - 1)];
  if (live) K.region(gx, y, w - lw, pad.rows.length * RH, { id: 'lo.rm.pad', cursor: 'finger', cmd: pad.drum ? 'drum.hit' : 'note.add', cmds: ['drum.hit', 'note.add', 'note.remove', 'room.try'], tip: 'Tap a step to put a note there, or take it out',
    spots: () => pad.rows.map((/** @type {any} */ q, /** @type {number} */ i) => [gx + (i * 3 % pad.steps + 0.5) * cw, y + (i + 0.5) * RH]),
    click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ d) => { if (d && d.moved) return; const [i, s] = at(mx, my); if (U.room.phase === 'goal') C.exec('room.try'); A.roomTap(pad.rows[i].n, s); } });
} });

// THE RACK a finger's way (HI-RES's faceplates: v-design.js, the rack): its modules a list, each opening to its knobs
// (a bar each) and its jacks (a button each, saying where its cables go). A cable: an output tapped, then an input; a
// tap on a plugged input pulls its plug
/** a knob's place along its turn, 0 to 100 (a wide range by ratio), and back @param {{ min: number, max: number }} k */
const turn = k => { const log = k.min > 0 && k.max / k.min >= 100;
  return { at: (/** @type {number} */ v) => Math.round(100 * (log ? Math.log(K.clamp(v, k.min, k.max) / k.min) / Math.log(k.max / k.min) : k.max > k.min ? (K.clamp(v, k.min, k.max) - k.min) / (k.max - k.min) : 0)),
    to: (/** @type {number} */ t) => { t = K.clamp(t / 100, 0, 1); return log ? k.min * Math.pow(k.max / k.min, t) : k.min + (k.max - k.min) * t; } }; };
const num = (/** @type {number} */ v) => Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'K' : String(+(+v).toPrecision(3));
/** a count and its noun, the noun plural but for one: many(1, 'JACK') is "1 JACK" */
const many = (/** @type {number} */ n, /** @type {string} */ w) => n + ' ' + w + (n === 1 ? '' : 'S');
/** @param {MicroGraph} g @param {boolean} live @returns {any[]} */
function rackRows(g, live) {
  const R = A.rackOf(g, 'VOICE'), wire = U.design.wire, rows = /** @type {any[]} */ ([]);
  const name = (/** @type {RackJackT} */ j) => { const m = R.modules.find(q => q.jacks.includes(j)); return m ? m.name + ' ' + j.name : j.name; };
  const from = wire ? R.modules.flatMap(m => m.jacks).find(j => j.dir === 'out' && j.node === wire.from && j.port === wire.out) : null;
  rows.push({ head: 'THE RACK · ' + R.modules.length + ' MODULES · ' + R.cables.length + ' CABLES' });
  // its colourway (49.12): a strip of its panel with its lettering, and a button for each the rack may wear
  const looks = g.looks || [], lk = A.rackLook(g);
  if (lk.plate) rows.push({ h: 16, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { G.fill(x, y + 1, w, h - 2, /** @type {Colour} */ (lk.plate)); G.fill(x, y + h - 4, w, 2, /** @type {Colour} */ (lk.ring || lk.ink));
    K.elide('lo.rk.look', x + 6, y + h / 2, w - 12, 'COLOURWAY ' + lk.name, /** @type {Colour} */ (lk.ink || 'white'), 'small'); } });
  if (looks.length > 1) rows.push({ row: looks.map(l => B('design.rackLook', { value: l.name }, l.name, null, { on: l.name === lk.name, tip: 'Wear the ' + l.name + ' colourway' })) });
  if (from) rows.push({ text: 'Now tap an input for ' + name(from) + '.', col: 'amberDk' }, B('design.rackTake', { from: from.node, out: from.port }, 'PUT THE CABLE DOWN', null, { tip: 'Patch nothing' }));
  for (const m of R.modules) {
    const open = U.design.rackOpen === m.name, n = m.jacks.filter(j => j.wired).length;
    rows.push(B('design.rackFind', { name: m.name }, m.name + (open ? '' : ' · ' + many(m.knobs.length, 'KNOB') + ' · ' + many(m.jacks.length, 'JACK')), open ? 'down' : 'right', { on: open, align: 'left', tip: open ? 'Close ' + m.name : 'Open its knobs and jacks' + (n ? ', ' + n + ' plugged' : '') }));
    if (!open) continue;
    for (const [i, k] of m.knobs.entries()) { const tr = turn(k), a = { id: k.node, name: k.param };
      rows.push({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.rk.k' + i, x, y, w, h, { cmd: 'design.param', args: a, get: () => tr.at(k.value), set: (/** @type {number} */ v) => C.exec('design.param', Object.assign({ value: tr.to(v) }, a)), min: 0, max: 100, def: tr.at(k.def), step: 1, fmt: () => num(k.value), tip: m.name + ' ' + k.name, disabled: !live }, k.name, 'amber') }); }
    for (const j of m.jacks) {
      const out = j.dir === 'out', cs = R.cables.filter(c => out ? c.from === j : c.to === j), ends = cs.map(c => name(out ? c.to : c.from)), held = !!wire && out && wire.from === j.node && wire.out === j.port;
      const say = j.name + (out ? ' OUT' : ' IN') + (ends.length ? (out ? ' TO ' : ' FROM ') + ends.slice(0, 2).join(', ') + (ends.length > 2 ? ' AND ' + (ends.length - 2) + ' MORE' : '') : '');
      if (out) rows.push(B('design.rackTake', { from: j.node, out: j.port }, say, null, { on: held, col: 'amber', align: 'left', disabled: !live, tip: held ? 'Put the cable down' : 'Take a cable from here, then tap an input' }));
      else rows.push(B(wire ? 'design.wire' : 'design.unwire', wire ? { from: wire.from, out: wire.out, to: j.node, in: j.port } : { to: j.node, in: j.port }, say, null, { align: 'left', disabled: !live || (!wire && !cs.length),
        tip: wire ? 'Plug the cable in here' : cs.length ? 'Pull its plug out' : 'Take a cable from an output first' }));
    }
  }
  return rows;
}

/** what the step is about, as rows, and the room's own buttons (its PLAY: SHOW ME, SKIP and BACK are the lesson's)
 * @param {any} spec @param {any} st @returns {{ rows: any[], mine: any[], start: string, hint?: string, hintCol?: Colour, lead?: boolean }} */
function surface(spec, st) {
  const ph = U.room.phase, live = ph === 'do', rows = /** @type {any[]} */ ([]);
  const play = (/** @type {string} */ cmd, /** @type {boolean} */ on, /** @type {string} */ label = 'PLAY') => ({ cmd, label: on ? 'STOP' : label, icon: on ? 'stop' : 'play' });
  const BARS = any(LO).djBars;
  const own = any(LO).roomSurfaces && any(LO).roomSurfaces[spec.surface]; if (own) return own(spec, st); // (a room surface with a LO-RES file of its own: lo-dnb.js, lo-melody.js)
  if (any(LO).roomRows && any(LO).roomRows[spec.surface]) return any(LO).roomRows[spec.surface](spec, st, { B, live }); // (a surface with a file of its own: TAPE, lo-tape.js)
  if (spec.surface === 'sdk') {
    const sdkRows = any(V).SDK && spec.layout ? any(V).SDK.toLoRows(spec.layout, { id: String(U.room.id || 'sdk'), pfx: 'lo.sdk' }) : [];
    return { rows: sdkRows, mine: [play('room.play', A.playing()), { cmd: 'room.copy', label: 'EDIT SPL' }], start: '' };
  }
  if (spec.surface === 'mix') {
    const k = A.roomMixControl(); if (!k) return { rows, mine: [], start: '' };
    rows.push({ h: 34, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.rm.fader', x, y, w, h, { cmd: 'room.mix.set', args: {}, get: () => Math.round(k.get()), set: (/** @type {number} */ v) => C.exec('room.mix.set', { value: v }), min: k.min, max: k.max, def: 0, step: 1, mid: k.what === 'pan',
      fmt: k.what === 'pan' ? (/** @type {number} */ v) => v === 0 ? 'THE MIDDLE' : Math.abs(v) + (v < 0 ? ' LEFT' : ' RIGHT') : undefined, tip: C.tipOf('room.mix.set', {}), disabled: ph === 'show' }, k.names[k.t] + (k.what === 'pan' ? ' PAN' : k.what === 'send' ? ' REVERB' : ' LEVEL'), k.what === 'send' ? 'mB' : 'amber') });
    rows.push({ text: k.names.map((/** @type {string} */ n, /** @type {number} */ t) => n + ' ' + Math.round(k.levels[t])).join(' · '), col: 'g5' }); // (the other faders: where they stand)
    return { rows, mine: [play('room.play', A.playing())], start: '' };
  }
  if (spec.surface === 'chords') {
    const c = A.roomChords(), want = /** @type {string[]} */ ((st.check && st.check.chords) || []);
    if (c.slots.some((/** @type {number} */ d) => d >= 0)) rows.push({ h: 34, row: c.slots.map((/** @type {number} */ d, /** @type {number} */ i) => { // (your chords, in their places: a tap takes one out)
      const right = d >= 0 && i < want.length && (!want[i] || c.nums[d] === want[i]), label = d < 0 ? String(i + 1) : c.nums[d] + ' ' + c.names[d];
      return d >= 0 && live ? B('room.chord.clear', { i }, label, null, { on: true, col: c.at === i ? 'amber' : right && want[i] ? 'plusDk' : 'select' }) : { label, col: d < 0 ? 'g5' : c.at === i ? 'recDk' : 'ink' }; }) });
    for (const ds of [[0, 1, 2, 3], [4, 5, 6]]) rows.push({ h: 34, row: ds.map(d => B('room.chord', { d }, c.nums[d] + ' ' + c.names[d], null)) });
    return { rows, mine: [play('room.chords.play', c.busy, 'PLAY THE CHORDS')], start: '' };
  }
  if (spec.surface === 'form') {
    const f = A.roomBlocks(), cell = (/** @type {string} */ k, /** @type {string} */ cmd, /** @type {any} */ args) => B(cmd, args, k, null, { on: true, col: KIND_COL[k] || 'amber', ink: 'ink' });
    if (f.order.length) { rows.push({ head: 'YOUR SONG' }); for (let i = 0; i < f.order.length; i += 4) rows.push({ row: f.order.slice(i, i + 4).map((/** @type {string} */ k, /** @type {number} */ j) => live ? cell(k, 'room.block.take', { i: i + j }) : { label: k, col: 'ink' }).concat(Array(Math.max(0, 4 - (f.order.length - i))).fill({ draw() {} })) }); }
    rows.push({ head: 'ADD A SECTION' }); for (let i = 0; i < f.blocks.length; i += 3) rows.push({ h: 34, row: f.blocks.slice(i, i + 3).map((/** @type {string} */ k) => cell(k, 'room.block', { name: k })) });
    return { rows, mine: [play('room.form.play', A.playing())], start: '', hint: live && f.missing ? 'STILL TO DO: ' + f.missing : '', hintCol: 'recDk' };
  }
  if (spec.surface === 'ear') {
    const e = A.roomEar(); if (!e) return { rows, mine: [], start: '' };
    const shown = e.mine && e.picked >= 0 && live;
    for (let i = 0; i < e.choices.length; i += 2) rows.push({ h: 34, row: e.choices.slice(i, i + 2).map((/** @type {any} */ ch, /** @type {number} */ j) => { const q = i + j, lit = ph === 'show' && U.room.focus.includes(ch.label), col = lit ? 'amber' : shown && q === e.was ? 'plusDk' : shown && q === e.picked ? 'rec' : undefined;
      return B('room.ear.pick', { i: q }, ch.label, null, { on: !!col, col, ink: lit ? 'ink' : undefined }); }) });
    const hint = shown ? (e.ok ? '✓ YES: ' + e.choices[e.was].label : 'NO: THAT WAS ' + e.choices[e.was].label) : '';
    return { rows, mine: [{ cmd: 'room.ear.play', label: 'PLAY IT', icon: 'play' }], start: '', hint, hintCol: shown && !e.ok ? 'recDk' : 'plusDk' };
  }
  if (spec.surface === 'dj') {
    const r = A.roomDj();
    if (!r.ready) { r.progress.forEach((/** @type {number} */ q, /** @type {number} */ k) => rows.push({ text: 'LOADING RECORD ' + 'AB'[k] + ' ' + Math.round(q * 100) + '%', col: 'ink' })); return { rows, mine: [], start: '' }; }
    const a = A.dj.deck(0), b = A.dj.deck(1);
    rows.push(BARS.close(40), { text: 'A ' + a.tempo.toFixed(1) + ' BPM · B ' + b.tempo.toFixed(1) + ' BPM', col: 'ink' });
    for (const c of r.controls) { const k = /1$/.test(c) ? 1 : 0, d = A.dj.deck(k), o = { disabled: !live, wide: true };
      if (/^play/.test(c)) { const back = k === 1 && d.playing; rows.push(B(back ? 'dj.cue' : 'dj.play', { deck: k }, back ? 'BACK TO THE START' : (d.playing ? 'STOP ' : 'PLAY ') + 'AB'[k], back ? 'left' : d.playing ? 'stop' : 'play', { primary: !d.playing && live, disabled: !live, col: DECK_COL[k] })); }
      else if (/^nudge/.test(c)) rows.push({ row: [B('dj.nudge', { deck: k, dir: -1 }, 'AB'[k] + ' BACK', 'left', { disabled: !live }), B('dj.nudge', { deck: k, dir: 1 }, 'AB'[k] + ' AHEAD', 'right', { disabled: !live })] });
      else if (/^pitch/.test(c)) rows.push(BARS.pitch(k, 'lo.rm.pitch' + k, o));
      else if (/^low/.test(c)) rows.push(BARS.eq(k, 'low', 'lo.rm.low' + k, o));
      else if (c === 'xf') rows.push(BARS.xf('lo.rm.xf', o)); }
    return { rows, mine: [], start: '', hint: ph === 'show' || U.room.finished ? '' : r.hint, hintCol: r.ok ? 'plusDk' : 'recDk' };
  }
  if (spec.surface === 'cube') { // (the cube itself is HI-RES's: here its point as three bars, the step's buttons, how far along)
    const q = A.roomCube(); if (!q) return { rows, mine: [], start: '' };
    const op = q.op, kind = st.check ? st.check.cube : '';
    const axis = (/** @type {string} */ key, /** @type {string} */ label) => ({ h: 34, wide: true, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.rm.' + key, x, y, w, h,
      { cmd: 'op.value', args: { k: 0, key }, get: () => +(/** @type {any} */ (A.roomCube() || {}).op || {})[key] || 0, set: (/** @type {number} */ v) => C.exec('op.value', { k: 0, key, value: Math.round(v) }), min: 0, max: 127, def: 0, step: 1, tip: C.tipOf('op.value', { k: 0, key }), disabled: ph === 'show' }, label, 'opTABLE') });
    if (q.kind === 'wave' && op) {
      rows.push(axis('pos', 'X'), axis('posY', 'Y'), axis('posZ', 'Z'));
      if (kind === 'path') rows.push({ row: [B('cube.path', { k: 0 }, 'NEW PATH', 'plus'), B('cube.wander', { k: 0 }, 'WANDER', null)] });
      if (kind === 'wrap') rows.push({ row: ['wrapX', 'wrapY', 'wrapZ'].map((key, a) => B('op.value', { k: 0, key, value: (/** @type {any} */ (op))[key] ? 0 : 1 }, 'WRAP ' + 'XYZ'[a], null, { on: !!(/** @type {any} */ (op))[key] })) });
      if (kind === 'rule') rows.push({ row: ['MIX', 'STEP'].map((lab, v) => B('op.value', { k: 0, key: 'rule', value: v }, lab, null, { on: (op.rule | 0) === v })) });
    } else if (q.kind === 'lfo' && q.lfo) { // (LFO 1's cube a finger's way, LO.cube: its shapes the big buttons)
      rows.push(...LO.cube('lo.rm.lfo', V.lfoCube(q.lfo, 0, true), { h: 84, cols: 3 }));
      return { rows, mine: [play('room.play', A.playing())], start: '', lead: true }; // (the cube first: it and its nine shapes in view as it comes, the words under it)
    } else if (q.kind === 'harmony') {
      const pr = M.song.progs[0], last = pr ? pr.chords.length - 1 : 0;
      rows.push({ text: pr ? pr.chords.slice(-6).map(c => window.S88Chords.name(c, M.song)).join(' ') : '', col: 'ink' });
      rows.push({ h: 34, row: ['P', 'L', 'R'].map(mv => B('chord.walk', { p: 0, i: last, move: mv }, mv, null)) }, { h: 34, row: [B('chord.walk', { p: 0, i: last, move: 'UP' }, '5TH UP', null), B('chord.walk', { p: 0, i: last, move: 'DOWN' }, '5TH DOWN', null)] });
    } else if (q.kind === 'rhythm') {
      rows.push({ h: 34, row: [B('rhythm.density', { d: -1 }, 'FEWER HITS', 'down'), B('rhythm.density', { d: 1 }, 'MORE HITS', 'up')] }, { text: q.hits + ' HITS IN THE BAR', col: 'ink' });
    } else if (q.kind === 'chip') {
      if (!q.chip) rows.push(B('chip.add', {}, 'ADD A CHIP', 'plus', { primary: true }));
      else rows.push({ h: 34, row: [B('chip.set', { mac: 5, v: [0, 42, 85, 127], loop: 0 }, 'UP', null), B('chip.set', { mac: 5, v: [127, 85, 42, 0], loop: 0 }, 'DOWN', null), B('chip.set', { mac: 5, v: [0, 127, 32, 96], loop: 0 }, 'JUMPS', null)] },
        { text: 'THE CUBE ITSELF IS ON THE LARGE DISPLAY', col: 'ink' });
    }
    return { rows, mine: [play('room.play', A.playing())], start: '' };
  }
  if (spec.surface === 'band') {
    const g = A.roomGenre(); if (!g) return { rows: [{ text: 'THE GENRES ARE STILL LOADING', col: 'g5' }], mine: [], start: 'room.try' };
    if (st.section && st.part != null) { // writing a part
      const pad = A.roomPad(), fit = A.roomFit() || { ok: false, says: [] }, missing = fit.says.find((/** @type {string} */ t) => t.startsWith('·'));
      rows.push({ head: 'THE ' + st.section + ' · ' + A.band.ROLES[st.part | 0] });
      if (pad) rows.push(padRow(pad, st.part | 0, ph !== 'show'));
      return { rows, mine: [play('room.play', A.playing()), { cmd: 'room.example', label: 'THE BAND' }], start: '',
        hint: ph === 'show' || U.room.finished ? '' : fit.ok ? '✓ IT FITS ' + g.name : missing ? 'STILL TO DO: ' + missing.slice(2) : '', hintCol: fit.ok ? 'plusDk' : 'recDk' };
    }
    rows.push({ text: g.name + ' · ' + M.song.bpm + ' BPM · ' + g.chord + ' CHORDS · ' + g.plan + ' FORM', col: 'ink' },
      { row: [spec.listen ? B('room.play', {}, A.playing() ? 'STOP' : 'PLAY', A.playing() ? 'stop' : 'play', { primary: !A.playing() }) : B('room.example', {}, 'HEAR THE BAND', 'play', { primary: true }), B('room.another', {}, 'ANOTHER', 'dice')] }, // (GENRE EARS: the band's song is the one here)
      { row: [0, 1, 2, 3].filter(m => M.song.tracks[m]).map(m => B('track.mute', { t: m }, A.band.ROLES[m], null, { on: !!M.song.tracks[m].mute, col: 'rec' })) });
    return { rows, mine: [], start: '' };
  }
  if (spec.surface === 'rack') {
    // the knobs the room chose, a bar each (the rack itself, its jacks and cables, is DESIGN's: HI-RES's)
    // (in per cent of the travel the room chose, as HI-RES's big knobs read)
    for (const [i, kb] of /** @type {any[]} */ (spec.knobs || []).entries()) { const k = A.roomKnob(kb.module, kb.knob); if (!k) continue;
      const tr = A.roomTravel(kb, k), a = { id: k.node, name: k.param };
      rows.push({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.bar('lo.rm.knob' + i, x, y, w, h, { cmd: 'design.param', args: a, get: () => Math.round(tr.at(k.value) * 100), set: (/** @type {number} */ v) => C.exec('design.param', Object.assign({ value: tr.to(v / 100) }, a)), min: 0, max: 100, def: Math.round(tr.at(k.def) * 100), step: 1, fmt: (/** @type {number} */ v) => v + '%', tip: kb.module + ' ' + kb.knob }, String(kb.label).toUpperCase(), 'amber') }); }
    if (spec.steps) rows.push(B('lo.tab', { tab: 'notes' }, 'ITS STEPS, ON NOTES', 'pPattern'));
    const g = A.roomRack(); if (g) rackRows(g, ph !== 'show').forEach(x => rows.push(x));
    return { rows, mine: [play('room.play', A.playing())], start: '' };
  }
  // counterpoint (FUX): the grid itself, a tap a note, checked as it goes; the bars that hold; the one thing to fix
  const g = A.fuxGrid ? A.fuxGrid() : null, k = U.room.step, mine = /** @type {any[]} */ ([]);
  if ((st.show || []).length) mine.push({ cmd: 'room.show', label: 'SHOW ME' });
  mine.push({ cmd: 'room.next', label: k >= spec.lesson.length - 1 ? 'FINISH' : 'SKIP' });
  if (k > 0) mine.push({ cmd: 'room.back', label: 'BACK' });
  if (!g) return { rows: [{ text: 'THE CANTUS IS BEING WRITTEN', col: 'g5' }], mine, start: '' };
  const praised = !!U.room.praise && Date.now() - U.room.praised < 5000; // (the line about how it goes first: the grid may scroll)
  rows.push({ text: g.demo ? 'WATCH AND LISTEN: THE EXAMPLE, ONCE ROUND' : praised ? 'GOOD JOB. ' + U.room.praise : g.have + ' OF ' + g.need + ' BARS GOOD. ' + g.say, col: g.demo ? 'g5' : praised || g.ok ? 'plusDk' : g.issue || (g.coach && g.coach.deadEnd) ? 'recDk' : 'ink' });
  const coachRow = [B('room.coach', {}, 'COACH: ' + String(U.room.coach || 'guide').toUpperCase(), 'mCOURSE', { on: (U.room.coach || 'guide') !== 'off', col: 'mG', ink: 'black' })];
  if (C.when('room.hearFix', {})) coachRow.push(B('room.hearFix', {}, 'HEAR FIX', 'speaker'));
  if (g.coach && g.coach.deadEnd && g.coach.backtrack) coachRow.push(B('room.backtrack', {}, 'BACKTRACK B' + g.coach.backtrack.unit, 'undo', { on: true, col: 'amber', ink: 'ink' }));
  rows.push(fuxRow(g),
    { h: 30, row: [B('course.place', { s: fux.sel, n: fuxStep(g, 1) }, 'NOTE UP', 'up', { disabled: g.demo || fuxStep(g, 1) < 0 }), B('course.place', { s: fux.sel, n: fuxStep(g, -1) }, 'NOTE DOWN', 'down', { disabled: g.demo || fuxStep(g, -1) < 0 })] },
    { h: 30, row: coachRow });
  return { rows, mine, start: '' };
}

// FUX a finger's way (HI-RES's grid: v-studios.js fux): the bars small, a tap on a place of one puts a note there (the
// note before's pitch, or an octave over the cantus) and chooses it; NOTE UP and NOTE DOWN move it a step of the key;
// a tap on the place chosen takes its note out
const fux = { sel: -1 };
/** the note chosen, a step of the rows up (1) or down (-1): its pitch there, or -1 @param {any} g @param {number} d */
const fuxStep = (g, d) => { const q = g.cp.find((/** @type {any} */ x) => x.s === fux.sel); if (!q) return -1; const i = g.rows.indexOf(q.n) - d; return i >= 0 && i < g.rows.length ? g.rows[i] : -1; };
/** @param {any} g */
const fuxRow = g => { const RH = 3, H = g.rows.length * RH;
  return { h: H + 14, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
    const s0 = g.cols[0].s, X = (/** @type {number} */ s) => x + (s - s0) * w / Math.max(1, g.end - s0), Y = (/** @type {number} */ n) => y + g.rows.indexOf(n) * RH;
    const bad = new Set(g.marks.map((/** @type {any} */ m) => m.at));
    G.fill(x, y, w, H, 'ink');
    g.cols.forEach((/** @type {any} */ c, /** @type {number} */ u) => { const bx = Math.round(X(c.s)), bw = Math.round(X(c.s + c.l)) - bx, b = g.bars[u];
      G.fill(bx + 1, y, bw - 1, H, b.ok ? 'plusDk' : b.tag ? 'recDk' : u % 2 ? 'g2' : 'g3'); if (b.ok || b.tag) G.fill(bx + 2, y + 1, bw - 3, H - 2, u % 2 ? 'g2' : 'g3');
      for (const sl of c.slots) if (sl > c.s) G.fill(Math.round(X(sl)), y, 1, H, 'g5'); });
    if (!g.demo && g.coach && g.coach.showGhosts && g.coach.at >= 0) {
      const gx2 = X(g.coach.at), gw2 = X(Math.min(g.end, g.coach.at + g.grain)) - gx2;
      for (const gh of g.coach.ghosts) if (gh.status === 'viable' && g.rows.includes(gh.n)) G.fill(gx2 + 2, Y(gh.n), Math.max(2, gw2 - 4), RH, 'plusDk');
    }
    if (!g.demo && g.slots.includes(fux.sel)) { const nx = X(fux.sel), nw = X(Math.min(g.end, fux.sel + g.grain)) - nx; G.frame(nx + 1, y, nw - 2, H, 'white'); }
    for (const q of g.cf) G.frame(X(q.s) + 1, Y(q.n), X(q.s + q.l) - X(q.s) - 2, RH, 'paper');
    for (const q of g.cp) G.fill(X(q.s) + 1, Y(q.n), X(q.s + q.l) - X(q.s) - 2, RH, bad.has(q.s) ? 'rec' : g.demo ? 'mB' : 'amber');
    const ps = A.playStep(g.lt); if (ps != null && ps >= s0 && ps < g.end) G.fill(X(ps), y, 1, H, 'white');
    for (const v of g.verts) K.elide('lo.rm.fux.iv' + v.at, X(v.at) + 1, y + H + 7, 12, String(v.num), bad.has(v.at) ? 'recDk' : v.kind === 'dissonant' ? 'mO' : 'plusDk', 'small');
    if (g.demo) return;
    const at = (/** @type {number} */ mx) => { const t = s0 + (mx - x) / w * (g.end - s0); let s = g.slots[0]; for (const q of g.slots) if (q <= t) s = q; return s; };
    K.region(x, y, w, H, { id: 'lo.rm.fux', cursor: 'finger', cmd: 'course.place', tip: 'Tap a place in a bar for a note, tap it again to take it out',
      spots: () => g.cols.map((/** @type {any} */ c) => [X(c.slots[0]) + 3, y + H / 2]),
      click: (/** @type {number} */ mx, /** @type {number} */ my, /** @type {any} */ d) => { if (d && d.moved) return; const s = at(mx), had = g.cp.find((/** @type {any} */ q) => q.s === s);
        if (had && fux.sel !== s) { fux.sel = s; return; } // (a note there: chosen, to move with NOTE UP and NOTE DOWN)
        const before = g.cp.filter((/** @type {any} */ q) => q.s < s).pop(), col = g.cols.find((/** @type {any} */ c) => s >= c.s && s < c.s + c.l) || g.cols[0];
        fux.sel = had ? -1 : s; C.exec('course.place', { s, n: had ? had.n : before ? before.n : col.n + 12 }); } });
  } }; };

/** @param {Rect} r @param {LoPage} p */
function room(r, p) {
  const spec = any(A.room()), steps = /** @type {any[]} */ (spec.lesson), k = U.room.step, st = steps[k] || steps[0], ph = U.room.phase, fin = !!U.room.finished, cp = spec.surface === 'counterpoint';
  A.roomTick();
  const icon = (A.roomTiles().find(t => t.id === U.room.id) || { icon: '' }).icon;
  const b = LO.header(r, Object.assign({}, p, { views: undefined }), any({ title: spec.title, icon: G.hasIcon(icon) ? icon : p.icon,
    back: { cmd: 'room.leave', label: '', icon: 'left', tip: 'Leave the studio. What you made here is kept' },
    actions: [{ id: 'lo.rm.more', o: { cmd: 'lo.sheet', args: { kind: 'room' }, icon: 'more16', tip: 'Its steps, the lesson put away, the editor', leads: ['room.step', 'room.back', 'room.lesson', 'room.counts', 'room.edit', 'room.fresh', 'room.copy', 'room.genre'] } },
      { id: 'lo.rm.leave', w: 64, o: { cmd: 'room.leave', label: 'LEAVE', icon: null, tip: 'Leave the studio. What you made here is kept' } }] }));
  const w = LO.textW(b), rows = /** @type {any[]} */ ([]), s = fin && cp ? { rows: [], mine: [], start: '' } : surface(spec, st);
  /** the one sentence for now: large where three lines hold it @param {string} say @param {Colour} col */
  const sentence = (say, col) => { say = LO.touchWords(say); const big = G.wrap(say, w - 4, 'title'), font = big.length <= 3 ? 'title' : 'small', lines = font === 'title' ? big : G.wrap(say, w - 4, 'small').slice(0, 6), lh = font === 'title' ? 18 : 12;
    rows.push({ h: lines.length * lh + 2, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ww) => lines.forEach((l, i) => K.elide('lo.rm.say' + i, x + 2, y + lh / 2 + i * lh, ww - 4, l, col, font)) }); };
  let btns = /** @type {any[]} */ ([]);
  if (!steps.length) {
    s.rows.forEach(x => rows.push(x));
    btns = s.mine;
  } else if (!cp && U.room.lesson) { // a flowing lesson: the music on, one thing to do, how far it has got, GOOD when it is done
    const show = ph === 'show', sc = fin || show ? null : A.roomScore();
    if (s.lead && !fin) s.rows.forEach(x => rows.push(x));
    rows.push({ head: fin ? 'THAT IS ' + spec.title : (k + 1) + ' OF ' + steps.length + ' · ' + String(st.goal).toUpperCase() });
    sentence(fin ? 'Keep playing, or start again from the first step.' : show ? (U.room.said || 'Watch and listen.') : String(st.ask || ''), show ? 'g5' : 'ink');
    if (sc) rows.push({ text: sc.text, col: sc.ok ? 'plusDk' : 'recDk' });
    if (U.room.praise) rows.push({ text: 'GOOD. ' + U.room.praise, col: 'plusDk' });
    else if (!fin && !show) { const hint = any(A).roomCoachHint && any(A).roomCoachHint(); if (hint) rows.push({ text: LO.touchWords(hint), col: 'select' }); }
    if (!s.lead || fin) s.rows.forEach(x => rows.push(x));
    if (s.hint) rows.push({ text: LO.touchWords(s.hint), col: s.hintCol || 'recDk' });
    if (fin) btns = [{ cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN' }, { cmd: 'room.leave', label: 'LEAVE', primary: true }];
    else if (!show) {
      btns = s.mine.concat((st.show || []).length && !U.room.won ? [{ cmd: 'room.show', label: 'SHOW ME' }] : [], [{ cmd: 'room.next', label: k >= steps.length - 1 ? 'FINISH' : U.room.won ? 'NEXT' : 'SKIP', primary: !!U.room.won }]); // (heard, going round: NEXT, yours to press)
      if (k > 0 && btns.length < 4) btns.push({ cmd: 'room.back', label: 'BACK' });
    }
  } else if (fin) {
    rows.push({ head: 'WHAT YOU LEARNED IN ' + spec.title });
    steps.forEach((q, i) => rows.push({ text: (U.room.done[i] ? '✓ ' : '· ') + q.recap, col: 'ink' }));
    btns = [{ cmd: 'room.step', args: { k: 0 }, label: 'START AGAIN' }];
  } else if (!U.room.lesson) { // the lesson put away: the room, to play in
    s.rows.forEach(x => rows.push(x)); btns = s.mine.filter(q => q.cmd !== 'room.show').concat([{ cmd: 'room.lesson', label: 'THE LESSON' }]);
  } else {
    const course = spec.surface === 'counterpoint' && A.course ? A.course() : null, ask = st.ask || (course && course.task) || '';
    // (a step whose cube leads, LFO 1's: the cube and its shapes first, in view as it comes; the step's words under it)
    if (s.lead && ph !== 'recap') s.rows.forEach(x => rows.push(x));
    rows.push({ head: (k + 1) + ' OF ' + steps.length + ' · ' + String(st.goal).toUpperCase() });
    sentence(ph === 'recap' ? st.recap : ph === 'show' ? (U.room.said || 'Watch and listen. The studio puts everything back when it is done.') : ask || 'Watch it done once, then try it yourself.', ph === 'show' ? 'g5' : 'ink');
    if (ph === 'recap' && U.room.found) rows.push({ text: 'YOU FOUND THIS YOURSELF, BEFORE THE LESSON ASKED.', col: 'plusDk' });
    if (!s.lead || ph === 'recap') s.rows.forEach(x => rows.push(x));
    if (s.hint) rows.push({ text: LO.touchWords(s.hint), col: s.hintCol || 'recDk' });
    if (U.room.counts && ph === 'do') rows.push({ text: U.room.touches + (U.room.touches === 1 ? ' TOUCH' : ' TOUCHES') + ' · ' + Math.round((Date.now() - U.room.t0) / 1000) + ' S', col: 'g5' });
    if (U.room.counts && ph === 'recap' && U.room.stats[k]) rows.push({ text: U.room.stats[k].touches + (U.room.stats[k].touches === 1 ? ' TOUCH' : ' TOUCHES') + (U.room.stats[k].secs ? ', ' + U.room.stats[k].secs + ' S' : ''), col: 'g5' });
    if (ph === 'goal') btns = [{ cmd: 'room.show', label: 'SHOW ME', primary: true }].concat(s.start ? [any({ cmd: s.start, label: s.start === 'room.try' ? 'MY TURN' : 'START', icon: s.start === 'room.try' ? 'hand' : 'play' })] : []);
    else if (ph === 'do') btns = s.mine.map((q, i) => Object.assign({ primary: i === 0 && !/STOP/.test(q.label) }, q));
    else if (ph === 'recap') btns = [any({ cmd: 'room.next', label: k >= steps.length - 1 ? 'FINISH' : 'NEXT', primary: true }), { cmd: 'room.step', args: { k }, label: 'AGAIN' }].concat(s.mine.filter(q => /play$/i.test(q.cmd)).slice(0, 1));
  }
  // the buttons for now: one row along the bottom, the first the thing to do
  // (no room for a list over a row of its own: the buttons are the list's last row)
  if (btns.length && b.h - 28 < 84) { rows.push({ row: btns.map((q, i) => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => LO.btn('lo.rm.b' + i, x, y, ww, h, Object.assign({ icon: null, args: {} }, q, { label: G.fit(q.label, ww - 6, 'small') })) })) }); btns = []; }
  const bh = btns.length ? 28 : 0;
  LO.form('lo.rm', { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h - bh }, rows, { pair: false });
  if (btns.length) { const cs = K.cols(b.x + 2, b.w - 4, btns.map(() => '1fr'), 2); btns.forEach((q, i) => LO.btn('lo.rm.b' + i, cs[i][0], b.y + b.h - 27, cs[i][1], 26, Object.assign({ icon: null, args: {} }, q, { label: G.fit(q.label, cs[i][1] - 6, 'small') }))); }
}

/** Touch-friendly LO-RES renderer for the 5 Play Studios @param {string} id @returns {any[]} */
function playStudioRows(id) {
  const api = /** @type {any} */ (A).playState;
  if (!api) return [];
  api.ensurePlayReady(id);
  const ps = api.data, H = window.S88Chords, rows = /** @type {any[]} */ ([]);
  rows.push({ row: [btn('lo.view', { page: 'studios', v: 'play' }, 'PLAY STUDIOS', 'left', { tip: 'Back to Play Studios' }),
    id === 'solar' || id === 'garden' ? btn('play.run', {}, ps.run ? 'STOP' : 'PLAY', ps.run ? 'stop' : 'play', { primary: !ps.run })
      : btn(A.playing() ? 'transport.stop' : 'transport.loop', {}, A.playing() ? 'STOP' : 'PLAY', A.playing() ? 'stop' : 'play', { primary: !A.playing() })] });
  if (id === 'solar') {
    const chs = api.ensureChords(), ch = chs[ps.solar.chordIdx % chs.length], chName = H.name(ch, M.song);
    api.tickSolar(K.now());
    rows.push({ head: 'SOLAR SYSTEM · ' + chName });
    rows.push({ h: 120, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
      G.fill(x, y, w, h, 'ink');
      const cx = x + w / 2, cy = y + h / 2, maxR = Math.min(w, h) * 0.44, sunR = 16;
      G.line(cx, cy - maxR, cx, cy - sunR, 'amber', 2);
      for (const pl of ps.solar.planets) {
        const tr = M.song.tracks[pl.t]; if (!tr) continue;
        const r = sunR + 10 + (maxR - sunR - 12) * pl.radius, pa = pl.angle - Math.PI / 2;
        G.ring(cx, cy, r, 'g4', 1);
        G.disc(cx + Math.cos(pa) * r, cy + Math.sin(pa) * r, 5, tr.mute ? 'g5' : G.TRACK[pl.t % 8]);
      }
      G.disc(cx, cy, sunR, 'amber');
      K.elide('lo.ps.sunl', cx - sunR, cy, sunR * 2, chName, 'black', 'small', 'center');
      K.region(x, y, w, h, { id: 'lo.ps.solcv', cursor: 'finger', cmd: 'play.solarChord', args: { dir: 1 }, tip: 'Tap to advance the Sun chord',
        click: () => C.exec('play.solarChord', { dir: 1 }) });
    } });
    rows.push({ row: [btn('play.solarChord', { dir: -1 }, 'PREV CHORD', null), btn('play.solarChord', { dir: 1 }, 'NEXT CHORD', null)] });
    rows.push(btn('play.solarCommit', {}, 'COMMIT TO SONG', 'check', { primary: true }));
    for (const pl of ps.solar.planets) {
      const tr = M.song.tracks[pl.t]; if (!tr) continue;
      rows.push({ row: [
        btn('play.solarOrbit', { t: pl.t, radius: pl.radius > 0.6 ? 0.32 : pl.radius + 0.18 }, tr.name.slice(0, 9) + ' · ' + pl.steps, null, { col: G.TRACK[pl.t % 8] }),
        btn('track.mute', { t: pl.t }, tr.mute ? 'OFF' : 'ON', null, { on: !tr.mute, col: tr.mute ? 'rec' : 'play' }),
      ] });
    }
    return rows;
  }
  if (id === 'bandstand') {
    const bd = ps.band;
    rows.push({ head: 'THE BANDSTAND · ' + bd.cue });
    rows.push({ row: ['POCKET', 'BREAK', 'SWELL'].map(c => btn('play.stageCue', { cue: c }, c, null, { on: bd.cue === c, col: c === 'BREAK' ? 'rec' : 'play' })) });
    rows.push({ row: ['SOLO', 'FILL'].map(c => btn('play.stageCue', { cue: c }, c, null, { on: bd.cue === c, col: 'amber', ink: 'ink' })) });
    M.song.tracks.slice(0, 6).forEach((tr, t) => {
      const pos = api.stageCoord(t), en = tr.mute ? 0 : (bd.energy[t] != null ? bd.energy[t] : 2);
      rows.push({ row: [
        btn('play.stagePos', { t, x: pos.x > 0.3 ? -0.6 : pos.x + 0.45, y: pos.y }, tr.name.slice(0, 9) + ' P' + pos.pan, null, { col: G.TRACK[t % 8] }),
        btn('play.stageEnergy', { t }, api.ENERGY_NAMES[en], null, { on: en === 3, col: en === 0 ? 'rec' : 'amber' }),
      ] });
    });
    return rows;
  }
  if (id === 'garden') {
    const gd = ps.garden;
    api.tickGarden(K.now());
    rows.push({ head: 'SOUND GARDEN · ' + gd.weather });
    rows.push({ h: 112, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
      G.fill(x, y, w, h, 'ink');
      for (const p of gd.plants) G.disc(x + p.x * w, y + p.y * h, 5, p.kind === 'REED' ? 'mG' : 'amber');
      for (const f of gd.flies) G.disc(x + f.x * w, y + f.y * h, 3, 'white');
      K.region(x, y, w, h, { id: 'lo.ps.gdcv', cursor: 'finger', cmd: 'play.gardenTool', args: { tool: gd.tool }, tip: 'Tap terrain to plant ' + gd.tool,
        click: (mx, my) => api.gardenTap((mx - x) / w, (my - y) / h) });
    } });
    rows.push({ row: ['STONE', 'REED', 'FIREFLY', 'ERASE'].map(t => btn('play.gardenTool', { tool: t }, t, null, { on: gd.tool === t, col: t === 'ERASE' ? 'rec' : 'mG' })) });
    rows.push({ row: api.WEATHERS.map((/** @type {{ id: string, label: string }} */ w) => btn('play.gardenWeather', { preset: w.id }, w.label, null, { on: gd.weather === w.id, col: 'amber', ink: 'ink' })) });
    rows.push({ row: [btn('play.gardenCapture', {}, 'CAPTURE LOOP', 'rec', { col: 'rec' }), btn('play.gardenClear', {}, 'REPLANT', 'newdoc')] });
    return rows;
  }
  if (id === 'storyboard') {
    const sb = ps.story, chs = api.ensureChords();
    rows.push({ head: 'STORYBOARD' });
    sb.cards.forEach((cd, k) => {
      const chName = H.name(chs[k % chs.length], M.song);
      rows.push(btn('play.storySelect', { k }, (k + 1) + ' ' + cd.title + ' · ' + chName, null, { on: sb.sel === k, col: 'amber', ink: 'ink', align: 'left' }));
      rows.push({ text: cd.caption, col: 'g5' });
      rows.push({ row: ['BRIGHTER', 'DARKER', 'TWIST'].map(m => btn('play.storyMood', { k, mood: m }, m, null)) });
    });
    rows.push({ row: [btn('play.storyCaption', { k: sb.sel }, 'EDIT CAPTION', 'pencil'), btn('play.storyKeep', {}, 'WRITE TO SONG', 'check', { primary: true })] });
    return rows;
  }
  if (id === 'jam') {
    const jam = /** @type {any} */ (A).jam, st = jam ? jam.state : { connected: false, room: 'STELLATE-1', name: 'YOU', status: 'OFFLINE' };
    const peers = jam ? jam.peersList() : [];
    rows.push({ head: 'JAM ROOM · ' + st.room + ' (' + st.status + ')' });
    rows.push({ text: (peers.length + 1) + ' player(s) · ' + st.name, col: st.connected ? 'plusDk' : 'g5' });
    rows.push({ row: [
      st.connected ? btn('jam.leave', {}, 'LEAVE JAM', 'stop', { col: 'rec' }) : btn('jam.join', {}, 'START JAM', 'pBand', { primary: true }),
      btn('jam.name', {}, 'SET NAME', 'pencil'),
    ] });
    if (st.connected) rows.push({ row: [btn('jam.sync', {}, 'SYNC SONG', 'check'), btn('jam.syncPlay', {}, A.playing() ? 'SYNC STOP' : 'SYNC PLAY', 'play', { col: 'amber', ink: 'ink' })] });
    rows.push({ h: 48, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
      G.fill(x, y, w, h, 'ink');
      const cw = w / 8;
      for (let i = 0; i < 8; ++i) {
        const kx = Math.round(x + i * cw), kw = Math.round(x + (i + 1) * cw) - kx, midi = api.scaleMidi(i, 4);
        G.fill(kx + 1, y + 2, Math.max(2, kw - 2), h - 4, i === 0 || i === 7 ? 'amber' : 'g3');
        K.elide('lo.jam.k' + i, kx, y + h / 2, kw, H.noteName(midi, M.song), i === 0 || i === 7 ? 'black' : 'white', 'small', 'center');
      }
      K.region(x, y, w, h, { id: 'lo.jam.strip', cursor: 'finger', cmd: 'keys.play', args: { n: api.scaleMidi(0, 4), tap: true },
        tip: 'Tap notes to broadcast live to everyone in the Jam Room',
        down: mx => { const idx = Math.max(0, Math.min(7, Math.floor((mx - x) / cw))); api.playNote(U.track, api.scaleMidi(idx, 4), 104, 300); } });
    } });
    rows.push({ row: [btn('jam.offer', {}, 'P2P INVITE', 'link'), btn('jam.accept', {}, 'PASTE CODE', 'import'), btn('jam.join', { mode: 'relay' }, 'RELAY', 'pBand')] });
    return rows;
  }
  if (id === 'subway') {
    const swSt = ps.subway, sts = api.SUBWAY_STATIONS;
    rows.push({ head: 'HARMONIC SUBWAY · ' + swSt.line });
    rows.push({ row: api.SUBWAY_LINES.map((/** @type {{ id: string, col: Colour }} */ l) => btn('play.subwayLine', { line: l.id }, l.id, null, { on: swSt.line === l.id, col: l.col, ink: 'black' })) });
    for (let i = 0; i < sts.length; i += 4) {
      const slice = sts.slice(i, i + 4).map((/** @type {{ id: number, ch: Chord }} */ s) => btn('play.subwayStop', { i: s.id }, H.name(s.ch, M.song), null, { on: swSt.route.includes(s.id), col: 'amber', ink: 'ink' }));
      rows.push({ row: slice });
    }
    rows.push({ row: [btn('play.subwayCommit', {}, 'COMMIT ROUTE', 'check', { primary: true }), btn('play.subwayClear', {}, 'CLEAR', 'del')] });
    return rows;
  }
  if (id === 'duet') {
    const dt = ps.duet;
    rows.push({ head: 'CALL & RESPONSE · ' + dt.style });
    rows.push({ row: [0, 1, 2, 3].map(d => btn('play.duetNote', { deg: d }, H.noteName(api.scaleMidi(d, 4), M.song), null)) });
    rows.push({ row: [4, 5, 6, 7].map(d => btn('play.duetNote', { deg: d }, H.noteName(api.scaleMidi(d, 4), M.song), null)) });
    rows.push({ row: api.DUET_STYLES.map((/** @type {string} */ s) => btn('play.duetStyle', { style: s }, s, null, { on: dt.style === s, col: 'plus', ink: 'black' })) });
    rows.push({ row: [btn('play.duetAnswer', {}, 'ANSWER ME', 'play', { primary: true }), btn('play.duetKeep', {}, 'KEEP DUET', 'check'), btn('play.duetClear', {}, 'NEW', 'newdoc')] });
    return rows;
  }
  // pocket
  const pk = ps.pocket, pitches = api.pocketPitches();
  rows.push({ head: 'POCKET PLAY · ' + pk.mode });
  rows.push({ row: ['HARP', 'RIBBON', 'PADS'].map(m => btn('play.pocketMode', { mode: m }, m, null, { on: pk.mode === m, col: 'amber', ink: 'ink' })) });
  rows.push({ h: 96, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
    G.fill(x, y, w, h, 'ink');
    const n = Math.max(1, Math.min(8, pitches.length)), cw = w / n;
    for (let i = 0; i < n; ++i) {
      const sx = Math.round(x + i * cw), sw = Math.round(x + (i + 1) * cw) - sx;
      G.fill(sx + 1, y + 2, Math.max(2, sw - 2), h - 4, pk.activeIdx === i ? 'amber' : 'g3');
      K.elide('lo.ps.pk' + i, sx, y + h / 2, sw, H.noteName(pitches[i], M.song), pk.activeIdx === i ? 'black' : 'white', 'small', 'center');
    }
    K.region(x, y, w, h, { id: 'lo.ps.pkcv', cursor: 'finger', cmd: 'keys.play', args: { n: pk.lastMidi, tap: true }, tip: 'Tap or drag across to play in key',
      down: (mx, my) => api.pocketPlay(Math.floor((mx - x) / cw), (my - y) / Math.max(1, h)),
      move: (mx, my) => { if (K.drag) api.pocketPlay(Math.floor((mx - x) / cw), (my - y) / Math.max(1, h)); } });
  } });
  rows.push({ row: [btn('play.pocketOct', { d: -1 }, 'OCT -', 'left'), btn('play.pocketOct', { d: 1 }, 'OCT +', 'right'), btn('transport.rec', {}, 'REC', 'rec', { col: 'rec' })] });
  rows.push({ row: api.POCKET_VOICES.slice(0, 3).map((/** @type {{ id: string, label: string }} */ v) => btn('play.pocketVoice', { preset: v.id }, v.label, null, { on: pk.voice === v.id, col: 'amber', ink: 'ink' })) });
  rows.push({ row: api.POCKET_VOICES.slice(3, 6).map((/** @type {{ id: string, label: string }} */ v) => btn('play.pocketVoice', { preset: v.id }, v.label, null, { on: pk.voice === v.id, col: 'amber', ink: 'ink' })) });
  return rows;
}

LO.add({ key: 'studios', name: 'STUDIOS', icon: 'folder', tab: 'more', hi: 'studios', tip: 'Open a studio: a play surface, lesson, or tool on the selected track',
  covers: ['room.*', 'course.place', 'dnb.*', 'tape.*', 'lo.melody.*', 'lo.sheet', 'play.*', 'jam.*', 'sdk.*'],
  views: [{key:'cards',name:'ALL',covers:['studio.put','studio.keys']},
    {key:'play',name:'PLAY',icon:'piano',tip:'Playable composing and jamming studios'},
    ...cards.map(({id,title,icon,about})=>({key:id,name:title,icon,tip:about})),
    ...playCards().map(({id,title,icon,about})=>({key:id,name:title,icon,tip:about,linked:true,parent:'play'}))],
  draw(r, p) {
    const B0 = any(A).sdkBuilder;
    if (B0 && B0.state.active) {
      const st = B0.state;
      const b = LO.header(r, p, { title: 'BUILDER · ' + st.title });
      /** @type {any[]} */ const brows = [
        { row: [
          btn('sdk.builder.mode', { mode: st.mode === 'code' ? 'design' : 'code' }, st.mode === 'code' ? 'DESIGN' : 'CODE', 'studyCode', { primary: st.mode === 'code' }),
          btn('sdk.builder.mode', { mode: st.mode === 'live' ? 'design' : 'live' }, st.mode === 'live' ? 'DESIGN' : 'LIVE', 'play', { primary: st.mode === 'live' }),
          btn('sdk.builder.save', {}, 'RUN', 'check', { primary: st.mode === 'design' }),
          btn('sdk.builder.close', {}, 'LEAVE', 'left'),
        ] },
      ];
      if (st.mode === 'live') {
        const liveRows = any(V).SDK ? any(V).SDK.toLoRows(st.tree, { id: 'lo-builder', pfx: 'lo.sb.live' }) : [];
        LO.form('lo.sdk.builder.live', b, brows.concat(liveRows));
        return;
      }
      if (st.mode === 'code') {
        const hasIssues = st.codeIssues && st.codeIssues.length > 0;
        const diag = st.codeError
          ? 'ERR: ' + st.codeError
          : (hasIssues ? st.codeIssues.length + ' ISSUE(S): ' + st.codeIssues[0].message : 'OK · 0 ERRORS · LIVE PREVIEW SYNCED');
        brows.push(
          { row: [
            btn('sdk.builder.slot', { slot: 0 }, st.slot === 0 ? '[A]' : 'A', null, { on: st.slot === 0, col: 'amber', ink: 'ink' }),
            btn('sdk.builder.slot', { slot: 1 }, st.slot === 1 ? '[B]' : 'B', null, { on: st.slot === 1, col: 'amber', ink: 'ink' }),
            btn('sdk.builder.slot', { slot: 2 }, st.slot === 2 ? '[C]' : 'C', null, { on: st.slot === 2, col: 'amber', ink: 'ink' }),
            btn('sdk.builder.refine', { idea: 'add tape delay and mixer' }, '+TAPE', null),
          ] },
          { row: [
            btn('sdk.builder.generate', { idea: 'dub tonnetz with tape delay and mixer' }, 'GEN DUB', null, { primary: true }),
            btn('sdk.builder.generate', { idea: 'cellular game of life with vinyl lofi' }, 'GEN LIFE', null),
            btn('sdk.builder.generate', { idea: 'acid pendulum with drive and filter sweep' }, 'GEN ACID', null),
          ] },
          { row: [
            btn('sdk.builder.codeApply', {}, 'APPLY', null, { primary: true }),
            btn('sdk.builder.autofix', {}, 'AUTO-FIX', null, { col: hasIssues ? 'amber' : undefined, ink: hasIssues ? 'ink' : undefined }),
            btn('sdk.builder.prompt', {}, 'PROMPT', null),
            btn('sdk.builder.paste', {}, 'PASTE', null),
          ] },
          { text: diag, col: st.codeError ? 'rec' : (hasIssues ? 'amberDk' : 'play') },
        );
        const liveRows = any(V).SDK ? any(V).SDK.toLoRows(st.tree, { id: 'lo-builder-code', pfx: 'lo.sb.code' }) : [];
        LO.form('lo.sdk.builder.code', b, brows.concat(liveRows));
        return;
      }
      brows.push({ row: [
        btn('sdk.builder.undo', {}, 'UNDO', 'left'),
        btn('sdk.builder.template', { name: st.title.includes('TONNETZ') ? 'PENDULUM' : st.title.includes('PENDULUM') ? 'CHIP' : st.title.includes('CHIP') ? 'STAGE' : st.title.includes('STAGE') ? 'HARMONY' : 'TONNETZ' }, 'TEMPLATE', 'newdoc'),
        btn('sdk.builder.openSpl', {}, 'VIEW SPL', 'studyCode'),
      ] });
      const leaves = B0.flattenLeaves();
      brows.push({ head: 'WIDGET STACK (' + leaves.length + ')' });
      leaves.forEach((/** @type {any} */ lf, /** @type {number} */ i) => {
        const nd = lf.node;
        const hasTrack = ['note_editor', 'synth_face', 'chip_macros', 'rack', 'keyboard'].includes(nd.kind);
        const tIdx = hasTrack ? Math.max(0, Math.min(M.song.tracks.length - 1, nd.track | 0)) : 0;
        const rowLbl = hasTrack && M.song.tracks[tIdx]
          ? lf.label.slice(0, 12) + ' · T' + (tIdx + 1)
          : lf.label.slice(0, 18);
        brows.push({ row: [
          btn('sdk.builder', {}, rowLbl, null, {
            on: st.sel === lf.panelPath, col: 'amber', ink: 'ink',
            click: () => {
              st.sel = lf.panelPath;
              if (hasTrack) B0.setProp(lf.panelPath, 'track', (tIdx + 1) % M.song.tracks.length);
            },
          }),
          { w: 34, btn: { cmd: 'sdk.builder', args: {}, label: 'UP', icon: null, click: () => B0.swapLeaf(i, -1) } },
          { w: 34, btn: { cmd: 'sdk.builder', args: {}, label: 'DN', icon: null, click: () => B0.swapLeaf(i, 1) } },
          { w: 34, btn: { cmd: 'sdk.builder.delete', args: { path: lf.panelPath }, label: 'X', icon: null, col: 'rec' } },
        ] });
      });
      brows.push({ head: 'ADD TYPED WIDGET' });
      const addList = B0.PALETTE.filter((/** @type {any} */ it) => it.cat === st.cat);
      brows.push({ row: B0.CATEGORIES.map((/** @type {{ id: string, label: string }} */ c0) => btn('sdk.builder', {}, c0.label, null, {
        on: st.cat === c0.id, col: 'amber', ink: 'ink', click: () => { st.cat = c0.id; },
      })) });
      for (let i = 0; i < addList.length; i += 2) {
        brows.push({ row: addList.slice(i, i + 2).map((/** @type {any} */ it) => btn('sdk.builder.add', { kind: it.kind }, '+ ' + it.label, null)) });
      }
      LO.form('lo.sdk.builder', b, brows);
      return;
    }
    if (A.room && A.room()) return room(r, p);
    const view=LO.viewOf('studios'), all=view==='cards';
    const playMeta = playCards().find(q => q.id === view);
    if (playMeta) {
      const b = LO.header(r, p, { title: playMeta.title });
      LO.form('lo.studios.' + view, b, playStudioRows(playMeta.id));
      return;
    }
    if (view === 'play') {
      const b = LO.header(r, p, { title: 'PLAY STUDIOS' });
      /** @type {any[]} */ const prows = [{ head: 'PLAYABLE STUDIOS' }];
      playCards().forEach(c => {
        prows.push(btn('lo.view', { page: 'studios', v: c.id }, c.title, G.hasIcon(c.icon) ? c.icon : null, { tip: c.about, align: 'left' }));
        prows.push({ text: c.about, col: 'g5' });
      });
      LO.form('lo.studios.play', b, prows);
      return;
    }
    const b = LO.header(r, p, { title: 'STELLATE STUDIOS' }), tr = M.song.tracks[U.track];
    /** @type {any[]} */ const rows = [];
    if (all) {
      rows.push(
        { row: [btn('studio.open', { name: 'daw' }, 'STELLATE 88 DAW', 'pPattern', { primary: true, tip: 'Boot the flagship 8-track workstation' }),
          btn('lo.view', { page: 'studios', v: 'play' }, 'PLAY STUDIOS', 'piano', { col: 'play', ink: 'ink', tip: 'Open all 8 playable composing studios' })] },
        { row: [btn('sdk.builder', {}, 'STUDIO BUILDER', 'pencil', { col: 'amber', ink: 'ink', tip: 'Build a custom studio visually from typed SDK widgets' }),
          btn('lo.card', { card: 'design' }, 'BUILD IN SPL', 'studyCode', { tip: 'Build instruments, effects, and studios in SPL' })] },
        { row: [btn('lo.view', { page: 'studios', v: 'jam' }, 'JAM ROOM', 'pBand', { tip: 'Jam live with friends across devices' })] }
      );
    }
    if (all && A.roomTiles) { // the rooms: a lesson each (what is done of it beside its name); the decks, a page of their own
      const tiles = A.roomTiles().filter(t => t.kind === 'room').map(t => { const done = A.roomProgress(t.id); return btn('room.open', { name: t.id }, t.title + (done ? ' · ' + done : ''), G.hasIcon(t.icon) ? t.icon : null, { tip: t.about || 'Open a studio' }); });
      if (LO.page('dj')) tiles.push(btn('lo.card', { card: 'dj' }, 'DJ DECKS', 'clipSpin', { tip: 'Two decks and a mixer' }));
      rows.push({ head: 'LESSONS' }); for (let i = 0; i < tiles.length; i += 2) rows.push({ row: tiles.slice(i, i + 2).concat(tiles.length - i === 1 ? [any({ draw() {} })] : []) });
      rows.push({ head: 'TOOLS' });
    }
    if (all && window.S88Host.openStudio) {
      const apps=A.splStudios.map(id=>{
        const name='studios/'+id, meta=A.splMetadata[name];
        return btn('spl.open',{name,preview:true},meta.title || id,meta.icon,{tip:meta.about});
      });
      for(let i=0;i<apps.length;i+=2) rows.push({row:apps.slice(i,i+2)});
    }
    const loss=A.editorStudios.find(c=>c.id==='loss');
    if (all && loss) rows.push(btn('lo.card',{card:'looper'},'Loss Studio',loss.icon,
      {tip:loss.about,click:()=>LO.openStudio(loss.id)}));
    A.STUDIOS.forEach((cd, card) => {
      if (!all && view!==cd.id) return;
      const info=cards.find(c=>c.id===cd.id);
      if (!all && info) rows.push({text:info.about,col:'g4'});
      rows.push({ head: cd.name }); // (what a tap does: said once, over the first)
      if (!all || card === 0) rows.push({ text: 'Tap a tool to add it to '+(tr?.name || 'this track')+'. Tap again to remove it. Adjust it in Mix.', col:'g5' });
      for (let i = 0; i < cd.tools.length; i += 2) rows.push({ row: /** @type {any[]} */ (cd.tools.slice(i, i + 2).map((f, j) => btn('studio.put', { card, tool: i + j }, f.name, 'link'))).concat(cd.tools.length - i === 1 ? [{ label: '' }] : []) });
      A.inserts(tr).forEach((_,slot)=>{
        const guide=A.studioGuide({t:U.track,slot});
        if (!guide?.choices.length || guide.id!==cd.id) return;
        rows.push({head:guide.name+' / '+guide.knob},{text:guide.hint,col:'g4'},
          {row:guide.choices.map(({args,label,...opts})=>btn('insert.param',args,label,null,opts))});
      });
      cd.keys.forEach((f, k) => rows.push(btn('studio.keys', { card, k }, f.name + ': ' + (U.sample.sel || 'A RECORDING') + ' FROM THE KEYS', 'oSAMPLE')));
      cd.pieces.forEach(pc => rows.push(btn('console.line', { value: 'open studios/' + pc.file }, pc.name, 'shText', { click: () => piece(pc.file), tip: pc.about })));
    });
    LO.form(all?'lo.studios':'lo.studios.'+view,b,rows);
  } });
})();
