// The tests, by name. Each gets the booted harness H.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, D, L, P } = H, C = window.S88C;
  const VIEWS = () => V.pages.concat([{ key: 'perform' }]); // every page, and ARRANGE's PERFORM view
  const T = {};
  const json = () => M.songJSON ? M.songJSON() : JSON.stringify(M.song);
  const closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; };
  const keys = t => { V.selectTrack(t); };
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  // states every page is drawn in for the lint: each kind of track, each operator kind
  const STATES = [
    () => keys(trackOfMode(3)),
    () => keys(trackOfMode(0)),
    () => { keys(trackOfMode(1)); U.roll.view = 1; },
    () => { keys(trackOfMode(1)); U.roll.view = 0; },
  ];

  T['boots with the demo song'] = async () => {
    assert(M.song && M.song.tracks.length >= 1, 'a song');
    assert.strictEqual(V.pages.length, 22, 'twenty-two pages (DJ the decks, reached from STUDIOS; DESIGN the design tools; STUDIOS the rooms; PERFORM is a view of ARRANGE; DRIVER, AUDIO, MEMORY, KEY ZONES, LOOPER, PLACE and HELP have no tab; VOICE is an operator of SOUND; VID is the VSE-88), got ' + V.pages.map(p => p.key)); assert(!V.page('perform') || V.page('perform').key === 'arrange', '#perform opens ARRANGE');
    assert.strictEqual(M.song.v, 4, 'migrated to version 4');
  };

  // ------------------------------------------------------------------ the sweep: every control, clicked

  // ------------------------------------------------------------------ menus: every pop-up selects

  // ------------------------------------------------------------------ renames
  // Paul: "Sometimes out of nowhere on the demo the river song just starts playing." A click on a rename dialog off its
  // field ended the typing but left the dialog open; the name typed next went to the machine: its space was PLAY OR
  // STOP, its letters played notes.

  // ------------------------------------------------------------------ the piano roll (every edit is ops: read the pattern again after one)

  // ------------------------------------------------------------------ pad mute and solo (a DRUMS track's pads)

  // ------------------------------------------------------------------ the song as a PNG
  // ------------------------------------------------------------------ section 32: the disk box and the floppy agree; mangle sets
  T['mangle sets: the star lists every set by the track it is for, SAVE MANGLE SET keeps the chain, and it loads onto another pattern'] = async () => {
    H.page('notes'); const t = M.song.tracks.findIndex(q => q.mode === 0); V.selectTrack(t); H.frames(1);
    const items = V.mangleSetItems({}), names = items.filter(i => i.cmd === 'preset.load').map(i => i.args.name);
    const rom = V.presetPicker({ for: 'mangles', all: true }).items.filter(i => i.src === 'ROM').map(i => i.name);
    assert.deepStrictEqual(rom.filter(n => !names.includes(n)), [], 'every factory set is listed');
    assert(items.some(i => i.sep && i.label === 'FOR POLY TRACKS'), 'grouped'); assert(items.some(i => i.disabled && /^FOR /.test(i.hint)), 'one this track cannot run, greyed with its kind');
    assert.strictEqual(items[items.length - 1].cmd, 'mangle.saveSet', 'SAVE at the end');
    C.exec('mangle.add', { type: 'ARP' }); C.exec('mangle.add', { type: 'HUMANIZE' }); const chain = V.clone(V.pattern().mangles);
    await C.exec('mangle.saveSet', { value: 'MY SET' }, { confirmed: true }); await H.tick(2);
    assert(V.mangleSetItems({}).some(i => i.args && i.args.name === 'MY SET'), 'yours, in the menu');
    C.exec('pattern.new'); H.frames(1); assert.strictEqual(V.pattern().mangles.length, 0, 'a new pattern, no mangles');
    C.exec('preset.load', { for: 'mangles', name: 'MY SET' }); assert.deepStrictEqual(V.pattern().mangles.map(m => m.type), chain.map(m => m.type), 'loaded onto it');
    V.undo(); V.undo(); V.undo(); V.undo();
  };
  T['plugin: the editor receives song text and SPL source byte for byte'] = async () => {
    const previous = H.replyOverride;
    const text = JSON.stringify({ name: 'Étude № 2 🎵', spl: 'say "A’s answer"\n'.repeat(5000), onset: 4/3 });
    try {
      H.replyOverride = cmd => cmd === 'getSong' ? text : undefined;
      assert.strictEqual(await M.call('getSong'), text);
    } finally { H.replyOverride = previous; }
  };

  // ------------------------------------------------------------------ files dropped on the window (ui/os/shell/drop.js)
  // a browser's drop: a DragEvent whose dataTransfer carries File objects (name, arrayBuffer())
  const file = (name, bytes) => ({ name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const dragEv = files => ({ preventDefault() { this.prevented = true; }, relatedTarget: null, dataTransfer: { types: ['Files'], items: files.map(() => ({ kind: 'file' })), files, dropEffect: 'none' } });
  const drop = async files => { const e = dragEv(files); H.winH.dragover(e); await H.winH.drop(e); await H.tick(3); H.frames(1); return e; };
  const undos = () => window.S88Doc.history[window.S88Doc.history.length - 1]; // the last undo step (the history is capped: its length stops counting)
  const opened = () => (undos() || {}).label === 'OPEN';
  const notSong = async () => P.encode(P.picture({ name: 'A PHOTO', tracks: [], clips: [] }, M), null, { Title: 'A PHOTO' }); // a PNG, no song inside
  // ------------------------------------------------------------------ an instrument from files (ui/os/core/instrument.js, section 42)
  // a tiny SoundFont: one preset, one instrument, two samples (a soft and a loud layer at middle C, the loud one looped)
  const tinySF2 = () => {
    const parts = [], u8 = a => new Uint8Array(a), le = (n, w) => { const b = new Uint8Array(w); for (let i = 0; i < w; ++i) b[i] = (n >>> (8 * i)) & 255; return b; };
    const str = (t, n) => { const b = new Uint8Array(n); for (let i = 0; i < Math.min(t.length, n); ++i) b[i] = t.charCodeAt(i); return b; };
    const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
    const chunk = (id, d) => cat(str(id, 4), le(d.length, 4), d, d.length & 1 ? u8([0]) : u8([]));
    const list = (id, ...cs) => { const d = cat(str(id, 4), ...cs); return chunk('LIST', d); };
    const N = 3200, smp = new Int16Array(2 * N + 92);
    for (let i = 0; i < N; ++i) { smp[i] = Math.round(8000 * Math.sin(2 * Math.PI * 261.63 * i / 32000)); smp[N + 46 + i] = Math.round(30000 * Math.sin(2 * Math.PI * 261.63 * i / 32000)); }
    const gen = (op, v) => cat(le(op, 2), le(v & 0xffff, 2)), rng = (op, lo, hi) => cat(le(op, 2), u8([lo, hi]));
    const shdr = (name, a, b, ls, lsE) => cat(str(name, 20), le(a, 4), le(b, 4), le(ls, 4), le(lsE, 4), le(32000, 4), u8([60, 0]), le(0, 2), le(1, 2));
    const pdta = list('pdta',
      chunk('phdr', cat(str('TINY KEYS', 20), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(0, 4), le(0, 4), str('EOP', 20), le(0, 2), le(0, 2), le(1, 2), le(0, 4), le(0, 4), le(0, 4))),
      chunk('pbag', cat(le(0, 2), le(0, 2), le(1, 2), le(0, 2))), chunk('pmod', new Uint8Array(10)), chunk('pgen', cat(gen(41, 0), gen(0, 0))),
      chunk('inst', cat(str('TINY', 20), le(0, 2), str('EOI', 20), le(2, 2))),
      chunk('ibag', cat(le(0, 2), le(0, 2), le(3, 2), le(0, 2), le(7, 2), le(0, 2))), chunk('imod', new Uint8Array(10)),
      chunk('igen', cat(rng(43, 0, 127), rng(44, 0, 63), gen(53, 0), rng(43, 0, 127), rng(44, 64, 127), gen(54, 1), gen(53, 1), gen(0, 0))),
      chunk('shdr', cat(shdr('SOFT C', 0, N, 100, N - 100), shdr('LOUD C', N + 46, 2 * N + 46, N + 46 + 1000, 2 * N + 46 - 200), shdr('EOS', 0, 0, 0, 0))));
    const sdta = list('sdta', chunk('smpl', new Uint8Array(smp.buffer)));
    const body = cat(str('sfbk', 4), list('INFO', chunk('ifil', cat(le(2, 2), le(1, 2)))), sdta, pdta);
    return cat(str('RIFF', 4), le(body.length, 4), body);
  };
  T['the floppy label: the address https://stellate.app, a long name elided'] = async () => {
    const r = P.picture({ name: 'THE RIVER THAT RUNS BACKWARDS AT NIGHT', bpm: 104, tracks: [{}], clips: [] }, M, { date: '2026-12-06' });
    assert.strictEqual(P.URL, 'https://stellate.app');
    // the label's ink (7) on the label's foot: the address's row, centred, inside the label
    const lx = 44, ly = 148, lw = 272, lh = r.h - ly - 6, row = ly + lh - 14, ink = [];
    for (let y = row; y < row + 7; ++y) for (let x = 0; x < r.w; ++x) if (r.px[y * r.w + x] === 7) ink.push(x);
    assert(ink.length > 60, 'the address is lettered: ' + ink.length + ' pixels');
    assert(Math.min(...ink) > lx + 60 && Math.max(...ink) < lx + lw - 60, 'centred on the label: ' + Math.min(...ink) + '..' + Math.max(...ink));
    // the name stops before the maker's stripes (at lx + lw - 82)
    let right = 0; for (let y = ly + 12; y < ly + 42; ++y) for (let x = lx; x < lx + lw - 84; ++x) if (r.px[y * r.w + x] === 7) right = Math.max(right, x);
    assert(right > lx + 100 && right < lx + lw - 86, 'the long name fits: ends at ' + right);
  };

  // ------------------------------------------------------------------ mangles: a pattern's (song version 3), on NOTES

  // ------------------------------------------------------------------ perform

  // ------------------------------------------------------------------ tracks: 1 to 16

  // ------------------------------------------------------------------ faces (docs/HIG.md 12)
  // ------------------------------------------------------------------ the sound page
  // docs/HIG.md 11: a command that needs something first makes it with a default, in its own undo step
  T['fewer steps: a TABLE operator, a cube, a DRAWN LFO, a driver and a group are made by the command that needs them, one undo step; FLAT MIX does not ask'] = async () => {
    closeAll(); const O = window.S88Ops, t = trackOfMode(0); keys(t); U.op = 1; U.pop = null;
    const P = ['tracks', t, 'patch'], opNow = () => V.patch().ops[1], kept = JSON.stringify(V.patch()), set0 = U.table.set;
    try {
      Object.assign(opNow(), { type: 'OSC' }); delete opNow().table; delete opNow().morph; V.patch().lfo[0].shape = 0; delete V.patch().drv;
      U.table.set = window.S88D.tableSets(M.song).findIndex(x => x.name === 'SAW'); const name = 'SAW';
      const once = (id, args, check, what) => { const before = JSON.stringify(M.song); assert(C.when(id, args), what + ': it can run'); C.exec(id, args); assert.notStrictEqual(JSON.stringify(M.song), before, what + ': done'); check();
        V.undo(); assert.strictEqual(JSON.stringify(M.song), before, what + ': one undo step'); };
      once('table.place', { x: 40 }, () => { assert.strictEqual(opNow().type, 'TABLE'); assert.strictEqual(opNow().table, name); assert.strictEqual(opNow().pos, 40); assert(opNow().morph, 'a morph of its own'); }, 'MOVE THE OPERATOR HERE on an OSC operator');
      once('table.playFrom', { f: 1 }, () => { assert.strictEqual(opNow().type, 'TABLE'); assert.strictEqual(opNow().table, name); }, 'PLAY FROM HERE');
      once('table.aimAt', { f: 2 }, () => { const m = opNow().morph; assert.strictEqual(opNow().type, 'TABLE'); assert(m.on && m.stages[m.stages.length - 1].to === 2, 'a leg to the frame'); }, 'MORPH TO A FRAME');
      once('morph.on', {}, () => { assert.strictEqual(opNow().type, 'TABLE'); assert(opNow().morph.on && opNow().morph.mode === 'AUTO'); }, 'AUTOMORPH ON');
      once('morph.aimPoint', { x: 64, y: 32, z: 127 }, () => { const cube = M.song.tables[M.song.tables.length - 1], st = opNow().morph.stages; assert.deepStrictEqual(cube.dims, [2, 2, 2], 'a cube made of the set');
        assert.strictEqual(opNow().table, cube.name, 'the operator plays it'); assert.deepStrictEqual([st[st.length - 1].x, st[st.length - 1].y, st[st.length - 1].z], [64, 32, 127]); }, 'MORPH TO A POINT on a row of frames');
      U.table.set = window.S88D.tableSets(M.song).findIndex(x => x.name === 'SAW');
      once('lfo.step', { k: 0, i: 2, value: 50 }, () => { assert.strictEqual(V.patch().lfo[0].shape, 11, 'DRAWN'); assert.strictEqual(V.patch().lfo[0].steps[2], 50); }, 'A DRAWN STEP on a sine LFO');
      once('lfo.steps', { k: 0, n: 32 }, () => { assert.strictEqual(V.patch().lfo[0].shape, 11); assert.strictEqual(V.patch().lfo[0].steps.length, 32); }, '32 STEPS');
      once('drv.row.add', { tab: 0, c: 0 }, () => assert.strictEqual(V.patch().drv.arp.rows.length, 1, 'a driver, and the row in it'), 'ADD A ROW with no driver');
      once('drv.value', { key: 'speed', value: 150 }, () => assert.strictEqual(V.patch().drv.speed, 150), 'a driver setting with no driver');
      const n = (M.song.groups || []).length;
      if (n < (M.MAX_GROUPS || 2)) once('track.out', { t, value: n + 1 }, () => { assert.strictEqual(M.song.groups.length, n + 1, 'a group made'); assert.strictEqual(M.song.tracks[t].out, n + 1, 'the track goes to it'); }, 'OUTPUT to A NEW GROUP');
      once('mix.flat', {}, () => { assert(!K.dialog, 'no question'); assert(M.song.tracks.every(tr => tr.level === 80)); }, 'FLAT MIX');
    } finally { O.get(M.song, P.slice(0, 2))[P[2]] = JSON.parse(kept); U.table.set = set0; U.op = 0; }
  };
  T['COMPOSE: queued seeds keep their own numbers and compare corresponding bars'] = async () => {
    H.page('band'); C.exec('band.pick', { name: 'HOUSE' });
    U.band.seed = 7;
    await C.exec('band.newSong', { genre: 'HOUSE' });
    const a = C.exec('band.another'), b = C.exec('band.another');
    await Promise.all([a, b]); H.frames(1);
    assert.strictEqual(M.song.band.seed, 9);
    assert.match(U.band.said, /Seed 9 vs 8 .*bars changed.*lead shape/);
    C.exec('band.undo'); assert.strictEqual(M.song.band.seed, 8); assert.strictEqual(U.band.seed, 8);
    C.exec('band.undo'); assert.strictEqual(M.song.band.seed, 7); assert.strictEqual(U.band.seed, 7);
    C.exec('band.undo'); C.exec('transport.stop');
  };
  T['band: MORE LIKE again and again keeps the song within the 64 scenes it holds, every section with its scene'] = async () => {
    const B = M.band; let song = JSON.parse(JSON.stringify(M.song));
    assert(song.sections.length >= 2, 'a song of sections');
    for (let i = 0; i < 12; ++i) {
      song = B.moreLike(song, { genre: ['DUB', 'HOUSE', 'TECHNO'][i % 3], amount: 60, seed: i + 1 });
      assert(song.scenes.length <= 64, 'run ' + i + ': ' + song.scenes.length + ' scenes');
      assert(song.sections.every(x => song.scenes.some(sc => sc.id === x.scene)), 'run ' + i + ': every section has its scene');
      assert(song.curScene == null || (song.curScene >= 0 && song.curScene < song.scenes.length), 'curScene in range');
      assert.deepStrictEqual(window.S88Schema.validate(song), [], 'valid');
    }
  };

  // ------------------------------------------------------------------ the lint: no text overflows, every control has a tooltip
  // ------------------------------------------------------------------ the pixel rule: everything is drawn in logical pixels, through gfx
  // ------------------------------------------------------------------ no panel covers another's controls
  T['layout lint: no panel is drawn over a control'] = async () => {
    const panel0 = K.panel, panels = [];
    K.panel = (x, y, w, h, title, o) => { panels.push({ x, y, w, h, title, at: K.hits.length, page: U.page }); return panel0(x, y, w, h, title, o); };
    const over = [];
    const check = () => { for (const p of panels) for (let i = 0; i < p.at; ++i) { const c = K.hits[i]; if (!c || c.layer || /^(pop\.|menu\.|page\.|trk\.|t\.|tr\.|k\d|kb\.)/.test(c.id) || (!c.click && !c.down)) continue; const ix = Math.min(c.x + c.w, p.x + p.w) - Math.max(c.x, p.x), iy = Math.min(c.y + c.h, p.y + p.h) - Math.max(c.y, p.y); if (ix > 1 && iy > 1) over.push(p.page + ': ' + c.id + ' under the panel ' + p.title); } panels.length = 0; };
    try { for (const st of STATES) for (const p of VIEWS()) { st(); for (const v of p.key === 'table' ? [0, 1, 2] : [0]) { U.table.view = v; panels.length = 0; H.page(p.key); H.frames(1); check(); } } }
    finally { K.panel = panel0; }
    assert.deepStrictEqual([...new Set(over)], [], 'controls covered by a panel:\n' + [...new Set(over)].slice(0, 20).join('\n'));
  };
  // ------------------------------------------------------------------ the integration: names, the library, the tables, the lanes
  // SMART MIX (the engine's smartMix, src/stellate88/SmartMix.h): its ops are applied as one step, and one undo takes them off
  T['SMART MIX: its ops are one undo step'] = async () => {
    const Doc = window.S88Doc, before = JSON.stringify(M.song);
    const r = await M.smartMix({});
    assert(r && Array.isArray(r.ops) && r.ops.length === 3, 'smartMix answers ops');
    Doc.dispatch(r.ops, { label: 'SMART MIX' });
    assert.strictEqual(M.song.tracks[0].level, 42);
    assert.strictEqual(M.song.tracks[1].level, 57);
    assert.strictEqual(M.song.mix.gain, 3.5);
    V.undo();
    assert.strictEqual(JSON.stringify(M.song), before, 'one undo restores the song');
  };

  // the DSP-88's chain (docs/STELLATE88.md 3.1): A B C, the reverb in C; the order only by hand; the feeds, the revision, WIDTH

  // the music driver (spec 24): the tracker table editor, edited by clicks and drags, every edit one undo step; the row
  // playing lit from the engine's status; LO-RES one table at a time
  // ------------------------------------------------------------------ section 31
  // (the walk: nine ARP rows made the picture's stretches too short for their numbers, "00" past its stretch)
  // the effects pack (spec 37): the new inserts and sends listed, the VOCODER's KEY, a list setting picked, a send's program
  // as an insert, a send slot's parameter as a destination
  // DRIVER tied to the operators (spec 38): each table says what it drives (WAVE and PULSE a set of operators, ghosted
  // where they cannot drive one, ALL); each is drawn as what it does, with the row playing and the tick on both; STARTS
  // sets the tables on the operators they can drive; AUDITION holds a note; SOUND marks the operators DRIVEN
  // the cube made legible (spec 38): the axes named by what grows along them (by hand, or from the spectra), GRID: the
  // frames flat, a click puts the operator there, aiming adds a point at the layer's Z; the layer; LO-RES's GRID by touch
  // speed (Paul: "more and more things slow down playback"): the engine reads a whole song on the audio thread, so a
  // song playing must never be sent again for nothing. Every page, HI-RES, while the song plays on through its
  // patterns (the engine's own cur, copied into the screen's song): nothing goes but what the page asks to see.
  T['playing, every page shown: the song is never sent again, and no values, while nothing was edited'] = async () => {
    closeAll(); H.page('arrange'); if (!V.playing()) { M.play(); await H.tick(2); }
    H.statusCur = M.song.tracks.slice(0, 8).map(t => ((t.patterns || []).length > 1 ? 1 : t.cur));
    H.frames(4); await H.tick(4); H.frames(2); if (M.flush) M.flush(); await H.tick(2);
    const n0 = H.calls.length;
    // (and a commit on each, as a page that keeps a view's state may make: with nothing edited, it sends nothing)
    let k = 0;
    for (const p of V.pages) { // (the song moving on to its next patterns between pages, as it does while it plays)
      ++k; H.statusCur = M.song.tracks.slice(0, 8).map(t => k % Math.max(1, (t.patterns || []).length));
      H.page(p.key); H.frames(3); M.commit(); await H.tick(2); H.frames(1); }
    H.page('arrange'); if (M.flush) M.flush(); await H.tick(3);
    const sent = H.calls.slice(n0).map(c => c[0]).filter(c => c === 'setSong' || c === 'setValues' || c === 'smartMix');
    H.statusCur = null; M.stop(); await H.tick(2);
    assert(!sent.length, 'sent while only looking: ' + sent.join(' '));
  };
  // the filter library (section 50): the type's pop-up lists the types under their groups' headings; a heading is not a
  // choice; a type chosen is its number; SHAPE named by the type, there only for a type with one
  // the MULTIMODE insert (section 50): any type of the library on a whole track, its MODE the type, by group
  // PDC (section 69): the engine's latencies, as the status says them (samples), read in ms on the strips and the master
  // section 69: the transport's position and the ARRANGE playhead where the song is heard, the PDC's delay behind
  // the CONVOLVER (49.6): its MODE the factory's impulses, then a sample by name; priced by the impulse's length
  // the vintage sample path (section 62): INTERP, CODEC, XFADE and an ERA on the SAMPLE operator; the loop finder; FIR ECHO
  return T;
};
