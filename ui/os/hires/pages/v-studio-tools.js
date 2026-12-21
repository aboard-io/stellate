// STELLATE 88 page: STUDIOS, the studios of loops and tools on HI-RES (ACID, PULSE, TAPE, OSCILLATOR, GRAINS, LOSS; the
// DJ DECKS are a page of their own, v-dj.js). Each opens on a song of its own, already set to play, and draws one
// surface that shows the thing: the loop's parts as grids you click (a drum a row, a bass line its notes, dragged up or
// down), the tools as pictures you drag (the tape's repeats, the bank's spectrum, the cloud of grains on the
// recording), LOSS's four loops with their copies drawn. Beside it, a few labelled controls; the header as the lesson
// rooms have it, LEAVE at its right end. LEAVE gives your song back and keeps the studio's for next time; OPEN IN
// EDITOR keeps the studio's song in the machine. The songs are built by SPL: a loop studio's script
// (ui/spl/studios/acid.spl: its kit, its voice, what each part starts with), a tool studio's piece (tape-study.spl ...).
// LO-RES opens them as before (lo-studios.js, the phone player).
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const L = window.S88L, Doc = window.S88Doc, O = window.S88Ops, D = window.S88D, Host = window.S88Host;
const clamp = Host.clamp, VA = /** @type {any} */ (V), AA = /** @type {any} */ (A);

/** which kind of surface each studio is @type {Record<string, 'loop' | 'tool' | 'loss' | 'play'>} */
const KIND = { acid: 'loop', pulse: 'loop', tape: 'tool', osc: 'tool', grains: 'tool', loss: 'loss', solar: 'play', bandstand: 'play', garden: 'play', storyboard: 'play', pocket: 'play', jam: 'play', subway: 'play', duet: 'play' };
/** a tool studio's piece: the song it opens on @type {Record<string, string>} */
const PIECE = { tape: 'tape-study', osc: 'oscillator-study', grains: 'grain-study' };
/** where OPEN IN EDITOR goes @type {Record<string, string>} */
const EDITOR = { loop: 'notes', tool: 'mix', loss: 'looper', play: 'notes' };
/** what to do first, a sentence a studio @type {Record<string, string>} */
const SAY = {
  acid: 'Press PLAY. Click a step to add or take away a hit. Drag a note up or down.',
  pulse: 'Press PLAY. Click a step for a hit, drag a hit up or down for its weight.',

  loss: 'Press PLAY, then CAPTURE. Each pass of a loop is a copy of the last.'
};
const S = { id: '', title: '', icon: '', prev: /** @type {string | null} */ (null), spec: /** @type {any} */ (null), busy: 0 };
/** what you made in each, kept while the machine is on: it opens on it next time @type {Record<string, string>} */
const takes = {};
VA.toolStudio = { on: () => !!S.id, id: () => S.id, draw };
AA.toolStudio = () => S.id;

// ======================================================================= opening, leaving
const kindOf = (/** @type {string} */ id) => KIND[id] || (id === 'dj-decks' ? 'dj' : id === 'daw' ? 'daw' : '');
/** @param {string} id @param {boolean} fresh */
async function open(id, fresh) {
  const tile = A.roomTiles().find(t => t.id === id); if (!tile) return;
  if (id === 'daw') {
    if (U.room.id) C.exec('room.leave');
    if (S.id) { stopAll(); keepTake(); Object.assign(S, { id: '', title: '', prev: null, spec: null }); }
    if (U.lo.on) VA.lo.go('notes');
    else C.exec('go.notes');
    if (V.boot && V.boot.launchDawSplash) V.boot.launchDawSplash(!!fresh);
    return;
  }
  if (U.lo.on) { // (LO-RES: its own way, the phone player or the STUDIOS card)
    if (tile.kind === 'loop') { const src = await L.fetchText('spl/studios/' + id + '.spl'); if (src && Host.openStudio) Host.openStudio((await A.readStudio(src)).title, src); }
    else if (tile.kind === 'editor' || tile.kind === 'play') VA.lo.openStudio(id);
    else if (tile.page) C.exec('go.' + tile.page);
    return;
  }
  if (id === 'dj-decks') { djReady(); C.exec('go.dj'); return; }
  if (U.room.id) C.exec('room.leave');
  if (A.playing()) C.exec('transport.stop');
  const kind = KIND[id], prev = S.id ? S.prev : JSON.stringify(M.song);
  if (S.id) keepTake();
  S.busy++;
  try {
    S.spec = kind === 'loop' ? await A.readStudio(await L.fetchText('spl/studios/' + id + '.spl')) : null;
    if (kind === 'play') { if (AA.playState) AA.playState.ensurePlayReady(id); }
    else if (kind !== 'loss' && !fresh && takes[id]) A.setSong(takes[id], undefined, { label: tile.title });
    else if (kind === 'loop') await buildLoop(S.spec);
    else if (kind === 'tool') { const r = await A.splRun(await L.fetchText('spl/studios/' + PIECE[id] + '.spl')); if (!r.ok) throw Error(PIECE[id] + ', line ' + r.line + ': ' + r.error); }
    else lossSends();
    if (kind !== 'play') A.resetHistory();
  } finally { S.busy--; }
  Object.assign(S, { id, title: tile.title, icon: tile.icon, prev });
  if (kind !== 'play') A.selectTrack(kind === 'loop' ? firstVoice() : kind === 'tool' ? Math.max(0, M.song.tracks.findIndex(t => A.inserts(t).length)) : 0);
  U.mix.slot = 0;
  C.exec('go.studios');
}
/** a loop studio's song: its kit on the drums, its voice on each bass part, and what each part starts with @param {any} spec */
async function buildLoop(spec) {
  await C.exec('song.init', {}, { confirmed: true });
  C.exec('file.rename', { value: spec.title });
  A.selectTrack(0); await C.exec('preset.load', { for: 'kit', name: spec.kit });
  const voices = spec.parts.map((/** @type {{ track: number }} */ p) => p.track).filter((/** @type {number} */ t) => t > 0);
  if (voices.length) await L.presetsReady('patches');
  for (const t of voices) { A.selectTrack(t); C.exec('track.mode', { v: 1 }); await C.exec('preset.load', { for: 'patch', name: spec.voice }); C.exec('track.follow', { t, value: 0 }); }
  Doc.dispatch([O.set(['progs', 0, 'chords'], []), O.set(['prog'], { text: '', bars: 2 })]);
  for (const part of spec.start || []) {
    A.selectTrack(part.track);
    for (const n of part.notes) {
      if (part.track === 0) { C.exec('drum.hit', { pad: n[1], s: n[0] }); continue; }
      C.exec('step.pitch', { s: n[0], n: n[1] }); if (n[2]) C.exec('step.' + n[2], { s: n[0] });
    }
  }
}
const firstVoice = () => { const p = (S.spec && S.spec.parts || []).find((/** @type {{ track: number }} */ q) => q.track > 0); return p ? p.track : 0; };
/** LOSS on your song: where no loop listens to the tracks yet, the first four tracks a loop each */
function lossSends() {
  if ((M.song.loss || []).some(r => r && r.on)) return;
  for (let k = 0; k < 4 && k < M.song.tracks.length; ++k) C.exec('loss.send', { k, t: k, value: 100 });
}
/** the decks, each with a record on it */
function djReady() {
  const dj = AA.dj; if (!dj) return;
  ['HOUSE', 'TECHNO'].forEach((g, k) => { if (dj.deck(k).state === 'EMPTY' || !dj.deck(k).name) C.exec('dj.load', { deck: k, genre: g }); });
}
const keepTake = () => { if (S.id && KIND[S.id] !== 'loss' && KIND[S.id] !== 'play') takes[S.id] = JSON.stringify(M.song); };
function stopAll() {
  if (A.playing()) C.exec('transport.stop');
  if (S.id === 'loss' && C.can('loss.stopAll', {})) C.exec('loss.stopAll');
}
/** @param {boolean} keep the studio's song stays in the machine */
function leave(keep) {
  if (U.page === 'dj' && !S.id) { AA.dj.stopAll(); C.exec('go.studios'); return; }
  const prev = S.prev, id = S.id;
  stopAll(); keepTake();
  Object.assign(S, { id: '', title: '', prev: null, spec: null });
  if (keep) {
    const meta = KIND[id] === 'play' ? (AA.playStudios || []).find((/** @type {{ id: string }} */ q) => q.id === id) : null;
    C.exec('go.' + ((meta && meta.editor) || EDITOR[KIND[id]]));
    if (id === 'loss' && !U.looper.loss) C.exec('loss.view');
    return;
  }
  if (prev) A.setSong(prev, undefined, { label: 'YOUR SONG' });
  C.exec('go.studios');
}

C.defs('studios', [
  { id: 'studio.open', args: { name: 'str' }, label: (c, a) => String(a.name || 'A STUDIO').toUpperCase(), icon: 'studioAcid',
    tip: (c, a) => { const t = A.roomTiles().find(x => x.id === a.name); return t && t.about ? t.about : 'Open a studio of loops or tools'; },
    when: (c, a) => !!kindOf(String(a.name)) && !S.busy, whyNot: (c, a) => S.busy ? 'Still opening' : 'No studio of loops or tools called ' + String(a.name || ''),
    gen: () => ({ name: 'acid' }), run: async (c, a) => { await open(String(a.name), false); return null; } },
  { id: 'studio.leave', args: {}, label: 'LEAVE', icon: 'left', tip: 'Back to STUDIOS with your song. This one is kept for next time',
    when: () => !!S.id || U.page === 'dj', whyNot: () => 'No studio open', gen: () => ({}), run: () => { leave(false); } },
  { id: 'studio.keep', args: {}, label: 'OPEN IN EDITOR', icon: 'pencil', tip: 'Keep this studio\'s song and work on it with every tool',
    when: () => !!S.id, whyNot: () => 'No studio open', gen: () => ({}), run: () => { leave(true); } },
  { id: 'studio.fresh', args: {}, label: 'START FRESH', icon: 'newdoc', tip: 'Build the studio anew from its first pattern',
    when: () => !!S.id && KIND[S.id] !== 'loss' && KIND[S.id] !== 'play' && !S.busy, whyNot: () => 'No studio with a song of its own open', gen: () => ({}),
    run: async () => { const id = S.id; delete takes[id]; S.id = ''; await open(id, true); return null; } }
]);

// ======================================================================= the screen
/** @param {Rect} r */
function draw(r) {
  const kind = KIND[S.id];
  const c = V.header(r, S.title, S.icon, { actions: [
    kind === 'play' && { id: 'studio.builderBtn', cmd: 'sdk.builder', args: { fromPlay: S.id }, label: 'EDIT IN BUILDER' },
    { id: 'studio.keepBtn', cmd: 'studio.keep', label: 'OPEN IN EDITOR' },
    kind !== 'loss' && kind !== 'play' && { id: 'studio.freshBtn', cmd: 'studio.fresh', label: 'START FRESH' },
    { id: 'studio.leaveBtn', cmd: 'studio.leave', label: 'LEAVE' }] });
  V.spot = r;
  G.fill(c.x, c.y - 6, c.w, c.h + 6, 'desk');
  if (S.busy) { K.elide('stu.wait', c.x, c.y + c.h / 2, c.w, 'SETTING UP THE STUDIO', 'white', 'title', 'center'); return; }
  const side = 236, x = c.x + 8, y = c.y + 2, w = c.w - 16 - side - 8, h = c.h - 26;
  if (kind === 'play' && VA.playStudio) {
    VA.playStudio.draw(S.id, x, y, w, h, x + w + 8, side);
    K.elide('stu.say', x, c.y + c.h - 10, c.w - 16, VA.playStudio.say(S.id), 'g12', 'ui');
    return;
  }
  if (kind === 'loop') loopSurface(x, y, w, h);
  else if (kind === 'tool') toolSurface(x, y, w, h);
  else lossSurface(x, y, w, h);
  controls(kind, x + w + 8, y, side, h);
  K.elide('stu.say', x, c.y + c.h - 10, c.w - 16, SAY[S.id] || toolSay(), 'g12', 'ui');
}

/** what to do in a tool studio: PLAY, then the point, by the knobs it moves */
function toolSay() {
  const it = (M.song.tracks[U.track] ? A.inserts(M.song.tracks[U.track]) : [])[clamp(U.mix.slot | 0, 0, 2)], prog = it && M.song.micro ? M.song.micro[it.prog] : null, pic = pictureOf(prog);
  return pic ? 'Press PLAY. Drag the point: ' + prog.knobs[pic.x] + ' across, ' + prog.knobs[pic.y] + ' up.' : 'Press PLAY. Drag the point in the cube to move three knobs at once.';
}
/** the controls beside the surface: PLAY big, then what this studio turns most @param {string} kind @param {number} x @param {number} y @param {number} w @param {number} h */
function controls(kind, x, y, w, h) {
  const loop = kind === 'loop', t = U.track, tr = M.song.tracks[t], top = y, sh = kind === 'loss' ? 30 + 5 * K.ROW + 18 + 8 : 30 + K.ROW + 18 + 8;
  let p = K.panel(x, y, w, sh, 'THE SONG', { own: 'select', icon: 'play' });
  const playing = A.playing();
  K.button('stu.play', p.x, p.y, p.w, 24, { cmd: playing ? 'transport.stop' : loop ? 'transport.loop' : 'transport.play', label: playing ? 'STOP' : 'PLAY', icon: playing ? 'stop' : 'play', primary: !playing, font: 'ui' });
  const half = Math.floor((p.w - 6) / 2);
  K.field('stu.bpm', p.x, p.y + 30, half, K.H, Object.assign(C.bind('song.bpm', {}), { label: 'TEMPO' }));
  K.slider('stu.swing', p.x + half + 6, p.y + 30, p.w - half - 6, K.H, Object.assign(C.bind('song.swing', {}), { label: 'SWING', vw: 30 }));
  if (kind === 'loss') {
    K.button('stu.capture', p.x, p.y + 30 + K.ROW, p.w, K.H, { cmd: 'loss.capture', label: 'CAPTURE', icon: 'rec', col: 'rec' });
    K.button('stu.stopAll', p.x, p.y + 30 + 2 * K.ROW, p.w, K.H, { cmd: 'loss.stopAll', label: 'STOP THE LOOPS', icon: 'stop' });
    K.slider('stu.dry', p.x, p.y + 30 + 3 * K.ROW, p.w, K.H, Object.assign(C.bind('loss.dry', {}), { label: 'SONG', fmt: (/** @type {number} */ v) => v + '%' }));
    K.button('stu.all', p.x, p.y + 30 + 4 * K.ROW, p.w, K.H, { cmd: 'studio.keep', label: 'EVERY CONTROL', icon: null, tip: 'Keep this song and open the LOSS STUDIO with all its machines' });
    return;
  }
  y += sh + 8;
  const room = h - (y - top);
  if (!tr) return;
  if (loop) { // the part's sound: its filter as a point on its response, the rest bars; its sends
    const parts = /** @type {{ track: number, label: string }[]} */ (S.spec.parts), part = parts.find(q => q.track === t) || parts[0], bass = t > 0;
    const ns = (S.spec.sends || []).length, ph = bass ? Math.min(320, room) : (1 + ns) * K.ROW + 26;
    p = K.panel(x, y, w, ph, String(part.label).toUpperCase() + ' SOUND', { own: G.TRACK[t % 8] });
    let yy = p.y;
    if (bass) {
      const pt = tr.patch || {}, xh = p.h - (2 + ns) * K.ROW - 2;
      const cut = Object.assign(C.bind('patch.value', { key: 'cut' }), { label: 'CUTOFF' }), res = Object.assign(C.bind('patch.value', { key: 'res' }), { label: 'RES' });
      K.xy('stu.filter', p.x - 12, yy, p.w + 12, xh, cut, res, { curve: D.filterCurve(pt.filter == null ? 1 : pt.filter, pt.cut == null ? 127 : pt.cut, pt.res || 0, pt.fshape == null ? 64 : pt.fshape) });
      yy += xh + 4;
      K.slider('stu.fenv', p.x, yy, p.w, K.H, Object.assign(C.bind('patch.value', { key: 'fenv' }), { label: 'ENV' })); yy += K.ROW;
      K.slider('stu.drive', p.x, yy, p.w, K.H, Object.assign(C.bind('patch.value', { key: 'drive' }), { label: 'DRIVE' })); yy += K.ROW;
    } else K.slider('stu.level', p.x, yy, p.w, K.H, Object.assign(C.bind('track.level', { t }), { label: 'LEVEL' })), yy += K.ROW;
    for (const sd of /** @type {{ slot: number, label: string }[]} */ (S.spec.sends || [])) { K.slider('stu.send' + sd.slot, p.x, yy, p.w, K.H, Object.assign(C.bind('track.send', { t, k: sd.slot }), { label: String(sd.label).toUpperCase() })); yy += K.ROW; }
    return;
  }
  // a tool studio: the tracks of its piece, the tools on the track shown, that tool's four knobs
  const tracks = M.song.tracks.map((q, i) => i).filter(i => A.inserts(M.song.tracks[i]).length), list = A.inserts(tr), slot = clamp(U.mix.slot | 0, 0, Math.max(0, list.length - 1));
  const it = list[slot], prog = it && M.song.micro ? M.song.micro[it.prog] : null, knobs = prog && prog.knobs || [];
  const ph = 18 + 12 + K.ROW * (tracks.length + list.length + knobs.length - pictured(t, slot, prog).length + 1) + 30;
  p = K.panel(x, y, w, Math.min(room, ph), 'THE TRACKS', { own: G.TRACK[t % 8] });
  let yy = p.y;
  tracks.forEach(i => { K.button('stu.tr' + i, p.x, yy, p.w, K.H, { cmd: 'track.select', args: { t: i }, label: M.song.tracks[i].name, on: i === t, col: G.TRACK[i % 8], icon: null, align: 'left' }); yy += K.ROW; });
  yy += 4;
  list.forEach((q, k) => { const pg = M.song.micro && M.song.micro[q.prog];
    K.button('stu.tool' + k, p.x, yy, p.w, K.H, { cmd: 'mix.slot', args: { slot: k, t }, label: (pg ? pg.name : q.type) + (q.on === 0 ? ' (OFF)' : ''), on: k === slot, col: 'amber', ink: 'ink', icon: null, align: 'left' }); yy += K.ROW; });
  if (!it) return;
  yy += 4; K.section(p.x, yy, p.w, 'ITS OTHER KNOBS'); yy += 12;
  const face = prog ? AA.studioFace(prog) : null, shown = pictured(t, slot, prog);
  knobs.forEach((/** @type {string} */ name, k) => {
    if (shown.includes(k)) return;
    const ctl = face && face.controls[k];
    K.slider('stu.knob' + k, p.x, yy, p.w, K.H, Object.assign(C.bind('insert.param', { t, slot, k }), { label: name, min: 0, max: 100, def: (prog.defaults || [])[k] ?? 50, vw: 52,
      fmt: (/** @type {number} */ v) => ctl && ctl.unit ? String(A.faceValue(ctl, v, 100)).toUpperCase() : v + '%' })); yy += K.ROW; });
  K.button('stu.bypass', p.x, yy + 4, p.w, K.H, { cmd: 'insert.bypass', args: { t, slot }, label: 'TOOL ON', on: it.on !== 0, icon: null, tip: 'Switch the tool off and on to hear what it does' });
}

// ======================================================================= ACID, PULSE: the parts as grids
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function loopSurface(x, y, w, h) {
  const spec = S.spec, parts = /** @type {{ track: number, label: string }[]} */ (spec.parts), bass = parts.filter(q => q.track > 0), drums = parts.find(q => q.track === 0);
  const pads = /** @type {{ pad: number, label: string }[]} */ (spec.pads || []);
  const dh = bass.length ? Math.min(Math.floor(h * 0.42), 18 + 12 + 14 + pads.length * 15) : h;
  if (drums) drumGrid(x, y, w, dh, pads, String(drums.label).toUpperCase());
  if (!bass.length) return;
  const t = bass.some(q => q.track === U.track) ? U.track : bass[0].track;
  bassGrid(x, y + dh + 8, w, h - dh - 8, t, bass);
}
/** where the song plays a track's pattern now, or -1 @param {number} t @param {number} len */
const nowStep = (t, len) => { const ps = V.playStep ? V.playStep(t) : null; return A.playing() && ps != null ? Math.floor(ps) % len : -1; };
const patOf = (/** @type {number} */ t) => { const tr = M.song.tracks[t]; return tr ? tr.patterns[A.patternIndex(t)] : null; };
/** a command on a part's track (the commands act on the track shown) @param {number} t @param {string} cmd @param {any} args @param {any} [o] */
const on = (t, cmd, args, o) => { if (U.track !== t) A.selectTrack(t); return C.exec(cmd, args, o); };

/** the drums: a row a pad, a square a step; a click puts a hit in or takes it out, a drag up or down sets its weight
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {{ pad: number, label: string }[]} pads @param {string} label */
function drumGrid(x, y, w, h, pads, label) {
  const r = K.panel(x, y, w, h, label, { own: G.TRACK[0], icon: 'mDRUMS' }), p = patOf(0); if (!p) return;
  const len = Math.min(16, p.len || 16), lw = 70, cw = Math.floor((r.w - lw) / len), rh = Math.floor((r.h - 14) / pads.length), at = nowStep(0, p.len || 16), gx = r.x + lw;
  for (let s = 0; s < len; ++s) K.elide('stu.d.n' + s, gx + s * cw, r.y + 5, cw, String(s + 1), s === at ? 'amber' : s % 4 === 0 ? 'ink' : 'g6', 'small', 'center');
  pads.forEach((pd, row) => {
    const ry = r.y + 14 + row * rh;
    K.button('stu.pad' + pd.pad, r.x, ry, lw - 6, rh - 2, { cmd: 'drum.pad', args: { pad: pd.pad, tap: true }, label: String(pd.label).toUpperCase(), icon: null, font: 'small', align: 'left',
      tip: 'Hear the ' + String(pd.label).toLowerCase(), click: () => on(0, 'drum.pad', { pad: pd.pad, tap: true }) });
    for (let s = 0; s < len; ++s) {
      const cx = gx + s * cw, i = p.notes.findIndex((/** @type {Note} */ q) => q.n === pd.pad && q.s === s), hit = i >= 0 ? p.notes[i] : null;
      G.fill(cx + 1, ry, cw - 2, rh - 2, s === at ? 'g6' : s % 4 === 0 ? 'g3' : 'g2');
      if (hit) { const v = clamp((hit.v || 100) / 127, 0.15, 1), fh = Math.max(3, Math.round((rh - 4) * v)); G.fill(cx + 2, ry + rh - 3 - fh, cw - 4, fh, hit.a ? G.TRACK[0] + 'l' : G.TRACK[0]); if (s === at) G.fill(cx + 2, ry + 1, cw - 4, 2, 'white'); }
      K.region(cx + 1, ry, cw - 2, rh - 2, { id: 'stu.d.' + pd.pad + '.' + s, cursor: 'finger', cmd: 'drum.hit', cmds: ['drum.hit', 'drum.velocity'], args: { pad: pd.pad, s },
        tip: hit ? 'Click to take it out, drag up or down for its weight' : String(pd.label) + ' on step ' + (s + 1),
        down: () => { Doc.seal(); }, move: (mx, my) => { const d = K.drag; if (!d || !d.moved) return; const k = patOf(0).notes.findIndex((/** @type {Note} */ q) => q.n === pd.pad && q.s === s); if (k < 0) return;
          on(0, 'drum.velocity', { i: k, v: clamp(Math.round(127 * (ry + rh - 3 - my) / (rh - 4)), 1, 127) }, { merge: 'stu.vel.' + pd.pad + '.' + s }); },
        up: () => { Doc.seal(); }, click: (mx, my, d) => { if (d && d.moved) return; on(0, 'drum.hit', { pad: pd.pad, s }); } });
    }
  });
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** a bass line: a column a step, its note a block at its pitch; a click puts a note there or rests the step, a drag
 * moves the note up or down; SLIDE and ACCENT under each step. The other part is a tab in the title.
 * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} t @param {{ track: number, label: string }[]} bass */
function bassGrid(x, y, w, h, t, bass) {
  const part = bass.find(q => q.track === t) || bass[0];
  const r = K.panel(x, y, w, h, bass.length > 1 ? '' : String(part.label).toUpperCase(), { own: G.TRACK[t % 8], icon: bass.length > 1 ? undefined : 'piano' });
  if (bass.length > 1) K.tabs('stu.parts', x + 6, y + 1, Math.min(240, w - 12), 18, bass.map(q => ({ id: 'stu.part' + q.track, cmd: 'track.select', args: { t: q.track }, label: String(q.label).toUpperCase(), on: q.track === t })), { col: G.TRACK[t % 8] });
  const p = patOf(t); if (!p) return;
  const len = Math.min(16, p.len || 16), lw = 44, cw = Math.floor((r.w - lw) / len), gx = r.x + lw, foot = 2 * 16 + 4, gh = r.h - foot;
  const ns = p.notes.map((/** @type {Note} */ q) => q.n), low = ns.length ? Math.min(...ns) : 36, lo = clamp(Math.floor(Math.min(low, 36) / 12) * 12, 24, 60) - 2, rows = 25, rh = gh / rows;
  const yOf = (/** @type {number} */ n) => r.y + gh - (n - lo + 1) * rh, nOf = (/** @type {number} */ my) => clamp(lo + Math.floor((r.y + gh - my) / rh), lo, lo + rows - 1);
  const at = nowStep(t, p.len || 16), col = G.TRACK[t % 8];
  G.fill(gx, r.y, cw * len, gh, 'well');
  for (let k = 0; k < rows; ++k) { const n = lo + k, black = [1, 3, 6, 8, 10].includes(n % 12), ry = Math.round(yOf(n));
    if (!black) G.fill(gx, ry, cw * len, Math.max(1, Math.round(rh) - 1), 'well2');
    if (n % 12 === 0) { G.fill(gx, ry + Math.round(rh) - 1, cw * len, 1, 'wellLine2'); K.label('stu.b.o' + n, r.x, ry + rh / 2, lw - 4, 'C' + (Math.floor(n / 12) - 1), 'g4', 'small'); } }
  for (let s = 0; s <= len; s += 4) G.fill(gx + s * cw, r.y, 1, gh, 'wellLine2');
  if (at >= 0 && at < len) G.fill(gx + at * cw, r.y, cw, gh, 'wellLine');
  // the notes, a slide drawn from the one before
  const sorted = p.notes.slice().sort((/** @type {Note} */ a, /** @type {Note} */ b) => a.s - b.s);
  sorted.forEach((/** @type {Note} */ q, i) => { if (q.s >= len) return;
    const nx = gx + q.s * cw, ny = Math.round(yOf(q.n)), nw = Math.min(len - q.s, q.l || 1) * cw - 2, nh = Math.max(4, Math.round(rh) - 1);
    const pv = sorted[i - 1]; if (q.g && pv) G.line(gx + pv.s * cw + cw / 2, Math.round(yOf(pv.n)) + nh / 2, nx + cw / 2, ny + nh / 2, 'glide', 2);
    G.fill(nx + 1, ny, nw, nh, q.a ? col + 'l' : col); G.frame(nx + 1, ny, nw, nh, 'black');
    if (nh >= 8 && cw >= 24) K.elide('stu.b.nn' + q.s, nx + 3, ny + nh / 2, nw - 4, NAMES[q.n % 12] + (Math.floor(q.n / 12) - 1), 'black', 'small'); });
  for (let s = 0; s < len; ++s) {
    const q = p.notes.find((/** @type {Note} */ z) => z.s === s);
    K.region(gx + s * cw, r.y, cw, gh, { id: 'stu.b.' + s, cursor: 'finger', cmd: 'step.pitch', cmds: ['step.pitch', 'step.gate'], args: { s, n: q ? q.n : lo + 12 },
      tip: q ? 'Drag the note up or down. Click it to rest the step' : 'Step ' + (s + 1) + ': click a pitch for a note',
      down: () => { Doc.seal(); }, up: () => { Doc.seal(); },
      move: (mx, my) => { const d = K.drag; const cur = patOf(t).notes.find((/** @type {Note} */ z) => z.s === s); if (!d || !d.moved || !cur) return; const n = nOf(my); if (n !== cur.n) { on(t, 'step.pitch', { s, n }, { merge: 'stu.pitch.' + t + '.' + s }); hear(n); } },
      click: (mx, my, d) => { if (d && d.moved) return; const n = nOf(my), cur = patOf(t).notes.find((/** @type {Note} */ z) => z.s === s);
        if (cur && cur.n === n) on(t, 'step.gate', { s }); else { on(t, 'step.pitch', { s, n }); hear(n); } } });
  }
  // SLIDE and ACCENT, a small switch under each step
  [['slide', 'SLIDE', 'g'], ['accent', 'ACCENT', 'a']].forEach(([k, lab, f], j) => {
    const ry = r.y + gh + 4 + j * 16;
    K.label('stu.b.' + k, r.x, ry + 7, lw - 2, lab, 'ink', 'small');
    for (let s = 0; s < len; ++s) { const q = p.notes.find((/** @type {Note} */ z) => z.s === s);
      K.button('stu.b.' + k + s, gx + s * cw + 1, ry, cw - 2, 14, { cmd: 'step.' + k, args: { s }, label: '', icon: null, on: !!q && !!(/** @type {any} */ (q))[f], col: k === 'slide' ? 'glide' : col, disabled: !q,
        tip: (k === 'slide' ? 'Glide into step ' : 'Play step ') + (s + 1) + (k === 'slide' ? ' from the note before' : ' louder and sharper'), click: () => on(t, 'step.' + k, { s }) }); }
  });
}
/** a note heard as it is placed, while the song is stopped @param {number} n */
const hear = n => { if (!A.playing() && AA.notesParts && AA.notesParts.audition) { try { M.start(); AA.notesParts.audition(n); } catch (e) { /* no engine */ } } };

// ======================================================================= TAPE, OSCILLATOR, GRAINS: the tool as a picture you drag
/** a tool's knob as its own units (the KNOB node of its design: lo, hi, a curve; of two, the one named id) @param {any} prog @param {number} k @param {number} v @param {string} [id] */
const knobVal = (prog, k, v, id = '') => { const ns = (prog.graph && prog.graph.nodes || []).filter((/** @type {any} */ q) => q.type === 'KNOB' && q.p && q.p.knob === k), n = ns.find((/** @type {any} */ q) => q.id === id) || ns[0]; if (!n) return v / 100;
  const { lo = 0, hi = 1, curve } = n.p, f = clamp(v, 0, 100) / 100; return curve && lo > 0 && hi > 0 ? lo * Math.pow(hi / lo, f) : lo + (hi - lo) * f; };
/** a design's node setting by id ('tune3', 'a'), or d @param {any} prog @param {string} id @param {string} key @param {number} d */
const nodeP = (prog, id, key, d) => { const n = (prog.graph && prog.graph.nodes || []).find((/** @type {any} */ q) => q.id === id); return n && n.p && n.p[key] != null ? +n.p[key] : d; };
/** the recording a track plays: its peaks, columns wide, and its length in seconds @param {number} t @param {number} cols */
function recording(t, cols) {
  const op = (M.song.tracks[t].patch || { ops: [] }).ops[0], name = op && op.sample; if (!name) return null;
  const idx = M.samples.map((s, i) => s && s.group === name ? i : -1).filter(i => i >= 0); if (!idx.length) return null;
  const si = idx[Math.floor(idx.length / 2)], s = M.samples[si], pk = A.sampleParts.peakOf(si, Math.max(1, Math.floor(cols)));
  return pk ? { pk, secs: s.data.length / (s.rate || 32000), name } : null;
}
/** the recording's outline in a box, from secs0 to secs1 of it (time across the box from t0 to t1)
 * @param {{ pk: ArrayLike<number>, secs: number }} rec @param {number} x @param {number} y @param {number} w @param {number} h @param {number} t0 @param {number} t1 @param {number} gain @param {Colour} col */
function outline(rec, x, y, w, h, t0, t1, gain, col) {
  const cols = rec.pk.length / 2, mid = y + h / 2;
  for (let i = 0; i < w; ++i) { const secs = t0 + (t1 - t0) * i / w; if (secs < 0 || secs >= rec.secs) continue;
    const j = Math.floor(secs / rec.secs * cols), lo = rec.pk[j * 2], hi = rec.pk[j * 2 + 1], a = Math.max(Math.abs(lo), Math.abs(hi)) * gain * (h / 2 - 2);
    if (a >= 0.5) G.fill(x + i, Math.round(mid - a), 1, Math.max(1, Math.round(2 * a)), col); }
}
/** the knob k of the tool shown, bound @param {number} t @param {number} slot @param {any} prog @param {number} k @param {string} label */
const dial = (t, slot, prog, k, label) => { const face = AA.studioFace(prog), ctl = face && face.controls[k];
  return Object.assign(C.bind('insert.param', { t, slot, k }), { label, tip: label.charAt(0) + label.slice(1).toLowerCase(), min: 0, max: 100, step: 1, def: (prog.defaults || [])[k] ?? 50, fmt: (/** @type {number} */ v) => ctl && ctl.unit ? String(A.faceValue(ctl, v, 100)).toUpperCase() : v + '%' }); };

/** the pictures, by tool: the two knobs the point moves (across, up) and what is drawn under it
 * @type {Record<string, { x: number, y: number, draw: (t: number, prog: any, p: number[], x: number, y: number, w: number, h: number) => void }>} */
const PICTURES = {
  // the bell, then its repeats off the four heads, a quarter of the loop apart, round again by AGAIN, duller by TONE
  'TAPE LOOP': { x: 0, y: 1, draw: (t, prog, p, x, y, w, h) => {
    const rec = recording(t, 400), span = 4, len = knobVal(prog, 0, p[0]), fb = knobVal(prog, 1, p[1]), tone = knobVal(prog, 2, p[2]), col = G.TRACK[t % 8];
    for (let s = 0; s <= span; ++s) G.fill(Math.round(x + w * s / span), y, 1, h, 'wellLine');
    if (rec) outline(rec, x, y, w, h, 0, span, 1, col + 'd'); // (the bell as it was struck, under its repeats)
    const ink = /** @type {Colour} */ (tone > 6000 ? col + 'l' : tone > 2000 ? col : col + 'd'), mid = y + h / 2;
    for (let round = 0, g = 0.7; round < 12 && g > 0.03; ++round, g *= fb)
      for (let hd = 1; hd <= 4; ++hd) { const at = (round + hd / 4) * len; if (at >= span) break;
        const hx = Math.round(x + w * at / span), a = Math.max(2, Math.round(g * (h / 2 - 12)));
        G.fill(hx - 1, mid - a, 3, 2 * a, ink); G.fill(hx - 3, mid - a - 1, 7, 2, ink); G.fill(hx - 3, mid + a - 1, 7, 2, ink);
        if (!round) K.elide('stu.pic.h' + hd, hx - 6, y + 8, 12, String(hd), 'amber', 'small', 'center'); }
    K.elide('stu.pic.t', x + 4, y + h - 8, w - 8, 'FOUR SECONDS · A STEM EACH TIME A HEAD PLAYS IT BACK', 'wellText', 'small');
  } },
  // the pitch over four seconds: the slow wow and the quick flutter on it
  'WOW AND FLUTTER': { x: 2, y: 0, draw: (t, prog, p, x, y, w, h) => {
    const span = 4, wow = p[0] / 100, fl = p[1] / 100, wr = knobVal(prog, 2, p[2]), fr = knobVal(prog, 3, p[3]), mid = y + h / 2, pts = [];
    for (let i = 0; i <= w; i += 2) { const s = span * i / w; pts.push([x + i, mid - (h / 2 - 8) * (0.75 * wow * Math.sin(2 * Math.PI * wr * s) + 0.25 * fl * Math.sin(2 * Math.PI * fr * s))]); }
    G.fill(x, mid, w, 1, 'wellLine2'); G.poly(pts, G.TRACK[t % 8], 2);
    K.elide('stu.pic.t', x + 4, y + h - 8, w - 8, 'THE PITCH OVER FOUR SECONDS', 'wellText', 'small');
  } },
  // a copy of a copy of a copy: the recording three times down, each duller (TOP), wobblier and over more hiss
  'GENERATION LOSS': { x: 3, y: 2, draw: (t, prog, p, x, y, w, h) => {
    const rec = recording(t, 400), top = knobVal(prog, 3, p[3]), hiss = p[2] / 100, wow = p[1] / 100, col = G.TRACK[t % 8], rh = Math.floor(h / 3);
    const inks = /** @type {Colour[]} */ ([col + 'l', col, col + 'd']), dull = top < 5000 ? 1 : 0;
    for (let g = 0; g < 3; ++g) { const ry = y + g * rh, fl = Math.round(hiss * (g + 1) * rh * 0.12);
      if (fl) for (let i = 0; i < w; i += 2) G.fill(x + i, ry + rh / 2 - fl + ((i * 13 + g * 5) % 3), 1, 2 * fl - ((i * 13 + g * 5) % 3), 'wellLine2');
      if (rec) outline(rec, x + Math.round(wow * (g + 1) * 6 * Math.sin(g * 2.1)), ry + 4, w, rh - 8, 0, rec.secs, 1 - 0.18 * g, inks[Math.min(2, g + dull)]);
      K.elide('stu.pic.g' + g, x + 4, ry + 8, 80, g ? 'COPY ' + g : 'THE TAPE', 'wellText', 'small'); }
  } },
  // the test tone swept: its pitch over four seconds, CENTRE the middle, WIDTH how far either side, RATE how fast
  'WOBBULATOR': { x: 2, y: 1, draw: (t, prog, p, x, y, w, h) => {
    const span = 4, centre = knobVal(prog, 0, p[0]), width = knobVal(prog, 1, p[1]), rate = knobVal(prog, 2, p[2]), f0 = 30, f1 = 8000, pts = [];
    const fy = (/** @type {number} */ f) => y + h - 14 - (h - 28) * Math.log(clamp(f, f0, f1) / f0) / Math.log(f1 / f0);
    for (const f of [100, 1000]) { G.fill(x, Math.round(fy(f)), w, 1, 'wellLine'); K.label('stu.pic.f' + f, x + 4, Math.round(fy(f)) - 6, 40, f >= 1000 ? '1 KHZ' : '100 HZ', 'wellDim', 'small'); }
    for (let i = 0; i <= w; i += 2) pts.push([x + i, fy(centre * Math.pow(2, 3 * width * Math.sin(2 * Math.PI * rate * span * i / w)))]);
    G.poly(pts, G.TRACK[t % 8], 2);
    K.elide('stu.pic.t', x + 4, y + h - 8, w - 8, 'ITS PITCH OVER FOUR SECONDS', 'wellText', 'small');
  } },
  // the bank as a spectrum: a line an oscillator at its pitch, as loud as it is; the noise a floor under them
  'OSCILLATOR BANK': { x: 1, y: 0, draw: (t, prog, p, x, y, w, h) => {
    const tune = knobVal(prog, 1, p[1]), level = knobVal(prog, 0, p[0]), hiss = knobVal(prog, 3, p[3]), f0 = 40, f1 = 6000, col = G.TRACK[t % 8];
    const fx = (/** @type {number} */ f) => x + w * Math.log(f / f0) / Math.log(f1 / f0);
    for (const f of [100, 1000]) { G.fill(Math.round(fx(f)), y, 1, h, 'wellLine'); K.label('stu.pic.f' + f, Math.round(fx(f)) + 3, y + 8, 40, f >= 1000 ? '1 KHZ' : '100 HZ', 'wellDim', 'small'); }
    const floor = Math.round(clamp(hiss * 2, 0, 1) * (h - 20) * 0.35); if (floor) for (let i = 0; i < w; i += 3) G.fill(x + i, y + h - floor + ((i * 7) % 5), 2, floor - ((i * 7) % 5), 'wellLine2');
    // (over them, what the bank sounds as: twenty milliseconds of its wave, the oscillators summed)
    const bank = []; for (let n = 1; n <= 9; ++n) { const f = nodeP(prog, 'tune' + n, 'a', 0) * tune, amt = nodeP(prog, 'lvl' + n, 'amt', 0), osc = (prog.graph.nodes || []).find((/** @type {any} */ q) => q.id === 'osc' + n); if (f && amt) bank.push({ f, amt, sq: !!osc && osc.type !== 'SINE' }); }
    const wy = y + 20, wh = Math.round(h * 0.22), tot = bank.reduce((a, b) => a + b.amt, 0) || 1, wpts = [];
    for (let i = 0; i <= w; i += 2) { const secs = 0.02 * i / w; let v = 0; for (const b of bank) { const sn = Math.sin(2 * Math.PI * b.f * secs); v += b.amt * (b.sq ? Math.sign(sn) : sn); } wpts.push([x + i, wy + wh / 2 - (wh / 2) * clamp(v / tot, -1, 1)]); }
    G.poly(wpts, 'wellText', 1);
    for (let n = 1; n <= 9; ++n) { const f = nodeP(prog, 'tune' + n, 'a', 0) * tune, amt = nodeP(prog, 'lvl' + n, 'amt', 0); if (!f || !amt) continue;
      const lx = Math.round(fx(f)), lh = Math.round(clamp(amt * level * 4, 0.03, 1) * (h - wh - 40)); if (lx < x || lx > x + w) continue;
      G.fill(lx - 1, y + h - lh, 3, lh, col); G.fill(lx - 3, y + h - lh - 3, 7, 3, col + 'l'); }
  } },
  // the recording read backwards from now (at the left) to a second and a half ago: the four grains where POSITION
  // reads them, scattered by SPRAY, as wide as SIZE and as tall, so the point stands on the cloud
  'GRAIN CLOUD': { x: 2, y: 0, draw: (t, prog, p, x, y, w, h) => {
    const rec = recording(t, 400), lo = 0.005, hi = 1.5, size = knobVal(prog, 0, p[0], 'size'), pos = knobVal(prog, 2, p[2], 'pos'), spray = knobVal(prog, 3, p[3], 'spray'), col = G.TRACK[t % 8];
    if (rec) outline(rec, x, y, w, h, rec.secs - lo, rec.secs - hi, 0.8, col + 'd');
    const xOf = (/** @type {number} */ back) => x + w * (back - lo) / (hi - lo), gh = Math.max(10, Math.round((h - 8) * p[0] / 100));
    [0.89, 0.27, 0.61, 0].forEach((off, i) => { const gw = Math.max(4, w * size / (hi - lo)), gx = xOf(pos + spray * off) - gw / 2, pts = [];
      for (let k = 0; k <= 16; ++k) pts.push([gx + gw * k / 16, y + h - 1 - gh * Math.sin(Math.PI * k / 16)]);
      G.fillPoly(pts, i === 3 ? col + 'l' : col); G.poly(pts, 'white', 1); });
    G.fill(x, y, 2, h, 'amber');
    K.elide('stu.pic.t', x + 6, y + 8, w - 12, 'NOW AT THE LEFT · A SECOND AND A HALF AGO AT THE RIGHT', 'wellText', 'small');
  } }
};

/** the picture a tool has, by its name @param {any} prog */
const pictureOf = prog => prog ? PICTURES[prog.tool || prog.name] || PICTURES[String(prog.name).replace(/ \d+$/, '')] : null;
/** the knobs the surface moves (the picture's point, else the cube's): not bars as well @param {number} t @param {number} slot @param {any} prog @returns {number[]} */
function pictured(t, slot, prog) {
  const pic = pictureOf(prog); if (pic) return [pic.x, pic.y];
  const it = A.inserts(M.song.tracks[t])[slot]; if (!it || !prog) return [];
  const axes = AA.fxAxes(M.song, it, it.type === 'USER' ? V.insertBadge(it).face : null, { t, slot });
  return axes ? axes.map((/** @type {{ k: number }} */ ax) => ax.k) : [];
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function toolSurface(x, y, w, h) {
  const t = U.track, tr = M.song.tracks[t], list = tr ? A.inserts(tr) : [], slot = clamp(U.mix.slot | 0, 0, Math.max(0, list.length - 1)), it = list[slot];
  const prog = it && M.song.micro ? M.song.micro[it.prog] : null;
  const r = K.panel(x, y, w, h, tr ? tr.name + (prog ? ' · ' + prog.name : '') : '', { own: G.TRACK[t % 8], icon: S.icon });
  if (!it || !prog) { K.elide('stu.none', r.x, r.y + r.h / 2, r.w, 'NO TOOL ON THIS TRACK', 'g6', 'title', 'center'); return; }
  const pic = pictureOf(prog);
  const values = (prog.knobs || []).map((/** @type {string} */ k, i) => (it.p && it.p[i] != null ? it.p[i] : (prog.defaults || [])[i] ?? 50));
  if (pic) {
    const a = dial(t, slot, prog, pic.x, prog.knobs[pic.x]), b = dial(t, slot, prog, pic.y, prog.knobs[pic.y]);
    K.xy('stu.pic', r.x - 6, r.y, r.w + 6, r.h, a, b, { col: G.TRACK[t % 8], draw: (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ pw, /** @type {number} */ ph) => pic.draw(t, prog, values, px, py, pw, ph) });
    return;
  }
  // (a tool with no picture of its own: its SETTING cube, its three most musical knobs a place)
  const cube = V.fxCube ? V.fxCube({ t, slot }) : null;
  if (cube) K.cube('stu.cube', r.x, r.y, r.w, r.h, cube);
}

// ======================================================================= LOSS: four loops, each pass a copy of the last
const LOOP_COL = /** @type {Colour[]} */ (['t4', 't3', 't5', 't6']);
/** each loop's recording, as peaks, fetched once a take @type {({ media: number, data?: number[] } | null)[]} */
const waves = [];
/** @param {number} k @param {any} l */
function waveOf(k, l) {
  if (!l.media || !M.audioPeaks) { waves[k] = null; return null; }
  if (!waves[k] || /** @type {any} */ (waves[k]).media !== l.media) {
    const entry = waves[k] = { media: l.media }; // (a small outline once, never the sound itself)
    Promise.resolve(M.audioPeaks(l.media, 0, 0x7fffffff, 300)).then((/** @type {any} */ data) => {
      if (waves[k] !== entry || !data || !data.length) return;
      const peak = Math.max(1e-6, ...Array.from(data, (/** @type {number} */ v) => Math.abs(v))); /** @type {any} */ (entry).data = Array.from(data, (/** @type {number} */ v) => v / peak);
    }).catch(() => {});
  }
  return waves[k];
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function lossSurface(x, y, w, h) {
  const cs = K.cols(x, w, ['1fr', '1fr', '1fr', '1fr'], 8), tracks = M.song.tracks;
  for (let k = 0; k < 4; ++k) {
    const l = A.loopOf(k), route = (M.song.loss || [])[k], col = LOOP_COL[k], gen = l.generation | 0, a = { k };
    const r = K.panel(cs[k][0], y, cs[k][1], h, 'LOOP ' + (k + 1) + ' · ' + A.loopWord(l), { own: col, icon: 'loop' });
    // what it listens to: a chip a track, lit in the track's colour when it sends; a click turns the send on or off
    K.section(r.x, r.y, r.w, 'FROM'); const cy = r.y + 12, n = tracks.length, chw = Math.floor((r.w + 2) / Math.max(1, n));
    tracks.forEach((tr, i) => { const lv = (tr.lossSends && tr.lossSends[k]) || 0;
      K.button('stu.l.from' + k + '.' + i, r.x + i * chw, cy, chw - 2, 14, { cmd: 'loss.send', args: { k, t: i, value: lv ? 0 : 100 }, label: '', icon: null, on: !!lv, col: G.TRACK[i % 8], tip: (lv ? 'Stop sending ' : 'Send ') + tr.name + (lv ? ' to loop ' : ' to loop ') + (k + 1) }); });
    // the loop: the recording, and under it each copy of it, fainter and lower as it goes
    const wy = cy + 22, wh = Math.max(60, r.h - (wy - r.y) - 3 * K.ROW - 10);
    G.well(r.x, wy, r.w, wh, 'well');
    const wv = waveOf(k, l), data = wv && wv.data, copies = Math.min(gen, 6), band = Math.floor(wh / (copies + 2)), mid0 = wy + band;
    for (let c = copies; c >= 0; --c) {
      const my = mid0 + c * band, amp = (band - 2) * (c ? Math.pow(0.82, c) : 1), shade = /** @type {Colour} */ (c === 0 ? col : c < 3 ? col + 'd' : 'wellLine2');
      if (data) for (let i = 0; i < r.w - 2; ++i) { const v = Math.abs(data[Math.floor(i / (r.w - 2) * data.length)] || 0) * amp * (c ? 1 - c * 0.06 : 1); if (v >= 0.5) G.fill(r.x + 1 + i, Math.round(my - v), 1, Math.max(1, Math.round(2 * v)), shade); }
      else if (l.frames > 0) G.fill(r.x + 1, my, r.w - 2, 1, shade);
      if (c) K.elide('stu.l.g' + k + '.' + c, r.x + 4, my - band / 2 + 5, 60, 'COPY ' + (gen - copies + c), 'wellDim', 'small');
    }
    if (l.frames > 0) G.fill(r.x + 1 + Math.round((r.w - 3) * clamp(A.loopProgress(k), 0, 1)), wy + 1, 2, wh - 2, 'white');
    else K.elide('stu.l.e' + k, r.x, wy + wh / 2, r.w, route && route.on ? 'PRESS CAPTURE' : 'NOTHING SENT', 'wellDim', 'ui', 'center');
    K.elide('stu.l.n' + k, r.x + 4, wy + wh - 8, r.w - 8, l.frames > 0 ? (gen ? gen + (gen === 1 ? ' COPY' : ' COPIES') : 'THE RECORDING') + (l.steps ? ' · ' + A.loopLen(l) : '') : '', 'wellText', 'small');
    // its buttons: record, play or stop it; copy it through tape each pass; the copies thrown away
    const by = wy + wh + 6, bw = Math.floor((r.w - 8) / 3), st = l.state;
    const main = st === 'EMPTY' ? 'loop.rec' : st === 'PLAY' || st === 'DUB' ? 'loop.stop' : 'loop.play';
    K.button('stu.l.main' + k, r.x, by, bw, K.H, { cmd: main, args: a, label: main === 'loop.rec' ? 'REC' : main === 'loop.stop' ? 'STOP' : 'PLAY', col: 'rec' });
    K.button('stu.l.age' + k, r.x + bw + 4, by, bw, K.H, { cmd: 'loss.age', args: a, label: 'AGE', icon: null });
    K.button('stu.l.reset' + k, r.x + 2 * (bw + 4), by, r.w - 2 * (bw + 4), K.H, { cmd: 'loss.reset', args: a, label: 'RESET', icon: null });
    K.slider('stu.l.lv' + k, r.x, by + K.ROW, r.w, K.H, Object.assign(C.bind('loop.level', a), { label: 'LEVEL', vw: 34, fmt: (/** @type {number} */ v) => v + '%' }));
    // its inserts, run over each copy: a slot each, and one more to add (OFF takes one away)
    const list = A.insList(M.song, { loss: k }), slots = Math.min(3, list.length + 1), sw = Math.floor((r.w - 4 * (slots - 1)) / slots);
    for (let i = 0; i < slots; ++i) {
      const it = list[i], at = { loss: k, slot: i };
      K.pick('stu.l.ins' + k + '.' + i, r.x + i * (sw + 4), by + 2 * K.ROW, sw, K.H, { cmd: it ? 'insert.type' : 'insert.add', args: it ? at : { loss: k, type: 'FILTER' },
        opts: A.effectOptions(D.INSERTS), get: () => it ? Math.max(0, D.INSERTS.indexOf(it.type)) : -1, none: 'ADD',
        tip: it ? 'Insert ' + (i + 1) + ' on loop ' + (k + 1) + ', run on every copy' : 'Add an insert that runs on every copy', cols: 4, menuW: 164,
        set: (/** @type {number} */ v) => { if (!v) { if (it) C.exec('insert.remove', at); } else if (it) C.exec('insert.type', { ...at, value: v }); else C.exec('insert.add', { loss: k, type: D.INSERTS[v] }); } });
    }
  }
}
})();
