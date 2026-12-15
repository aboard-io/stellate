// STELLATE 88: LO-RES CHORDS (spec 13.6, 13.7; HI-RES's CHORDS). SEQUENCE: which sequence (a tap lists them), LOOP
// to hear it round and round, then its chords as a table, a row a chord: its colour and number, its name (a tap opens
// it), its beats, quality, inversion and bass, each a finger's size. Under it: a chord added, the whole sequence moved
// (MOVE ALL, a sheet of the circle's operations), SETS and ADD TO ARRANGEMENT (sheets), every scale the song can be in
// (chips, all of them shown), the key moved, who follows, and the sequence made, copied, deleted. CHORD: the one
// opened: its degree or root, quality, inversion, bass, beats; its voicing (ADD BASS, a PEDAL, OPEN, RESET); moved a
// semitone or a fifth; what usually comes next; added, duplicated, deleted, moved earlier or later. FIFTHS: the circle.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, H = window.S88Chords, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const fill = (/** @type {LoCell[]} */ row, /** @type {number} */ n) => row.concat(Array(Math.max(0, n - row.length)).fill(null).map(() => ({ draw() {} })));
const app = () => window.S88App;
/** a sheet's row for a command: its label, icon and tip are the command's @param {string} cmd @param {CommandArgs} args @param {Partial<LoItem>} [o] @returns {LoItem} */
const item = (cmd, args, o) => Object.assign(/** @type {LoItem} */ (C.itemOpts(cmd, args)), { cmd, args }, o || {});
// (a width on a button cell is the cell's: K.cols reads it there)
const widths = (/** @type {LoRow[]} */ rows) => rows.map(rw => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw);
LO.opts['chords.pick'] = () => M.song.progs.map(p => p.name || '');
const INV = ['ROOT', '1ST', '2ND', '3RD'];

/** @param {Rect} r @param {LoPage} p */
function sequence(r, p) {
  const b = LO.header(r, p), s = M.song; U.chords.p = clamp(U.chords.p | 0, 0, Math.max(0, s.progs.length - 1));
  const pi = U.chords.p, pr = s.progs[pi], rows = /** @type {LoRow[]} */ ([]), looping = app().chordLoop.p() === pi;
  rows.push({ row: [{ pick: 'chords.pick', label: 'SEQUENCE', w: '3fr' }, B('prog.rename', { p: pi }, '', 'rename', { w: 30 }),
    B('prog.loop', { p: pi }, 'LOOP', 'loop', { w: 70, on: looping, col: 'amber', ink: 'ink' })] });
  if (pr) {
    const live = app().playingChord(pi), bars = Math.round(pr.chords.reduce((a, q) => a + q.beats, 0) / 4 * 10) / 10, users = app().progScenes(s, pi);
    rows.push({ text: pr.chords.length + ' CHORDS, ' + bars + ' BARS. ' + (!users.length ? 'NO SCENE PLAYS IT' : users.length <= 2 ? 'PLAYED IN ' + users.join(' AND ') : 'PLAYED IN ' + users.length + ' SCENES'), col: 'g5' });
    // the table: a row a chord, the one sounding lit
    pr.chords.forEach((ch, i) => { const A = { p: pi, i };
      rows.push({ row: [
        { w: 22, draw: (x, y, w, h) => { G.fill(x, y + 2, w, h - 4, 't' + (i % 8)); G.frame(x, y + 2, w, h - 4, live === i ? 'white' : 'ink');
          if (live === i) G.icon('play', x + (w - 12) / 2, y + (h - 12) / 2, 'ink'); else { const n = String(i + 1); G.text(x + (w - G.tw(n, 'small')) / 2, y + h / 2, n, 'ink', 'small'); } } },
        B('chord.select', A, H.name(ch, s), null, { w: '2fr', on: U.chords.sel === i || live === i, col: live === i ? 'plus' : 'amber', ink: 'ink',
          tip: H.name(ch, s) + ', ' + ch.beats + ' beats. Tap to open it', click: () => { C.exec('chord.select', A); C.exec('lo.view', { page: 'chords', v: 'chord' }); } }),
        { num: 'chord.beats', args: A, label: '', w: 40 },
        { pick: 'chord.q', args: A, label: '' },
        { pick: 'chord.inv', args: A, label: '', fmt: v => INV[v] || INV[0] },
        { pick: 'chord.bass', args: A, label: '', fmt: () => ch.bass ? '/' + ch.bass : ch.addBass ? '+ROOT' : '—' },
      ] }); });
    rows.push({ row: [addButton(pi, pr.chords.length - 1, true), B('lo.sheet', { kind: 'progOps', p: pi }, 'MOVE ALL', 'noteRaise', { tip: 'Move, flip, turn or retime the whole sequence' })] });
    const on = app().progTargets(s, pi).filter(t => t.on).length;
    rows.push({ row: [B('lo.sheet', { kind: 'progSets', p: pi }, 'SETS', 'star', { tip: 'Sequences to start from, and the sets you keep' }),
      B('lo.sheet', { kind: 'progArrange', p: pi }, on ? 'IN ' + on + ' SCENE' + (on === 1 ? '' : 'S') : 'ARRANGE', 'scene', { tip: 'Choose the scenes that play this sequence' })] });
  }
  // every scale and mode the song can be in, the one it is in lit: a tap moves the song into it
  const scales = app().scaleList(s);
  rows.push({ head: 'THE SCALE: ' + H.rootNames(s)[s.key || 0] + ' ' + (s.scale || 'MAJOR') });
  for (let i = 0; i < scales.length; i += 3) rows.push({ row: fill(scales.slice(i, i + 3).map(sc => B('song.mode', { value: sc.i }, sc.name, null, { on: sc.on, col: 'select', tip: sc.tip })), 3) });
  // a key change: the song's frame moved, every chord and note written in the key with it
  rows.push({ head: 'MOVE THE SONG' });
  rows.push({ row: [['DOWN', '5TH', 'down'], ['UP', '5TH', 'up'], ['RELATIVE', 'RELATIVE', null], ['PARALLEL', 'PARALLEL', null]].map(([move, label, icon]) => B('song.modulate', { move }, /** @type {string} */ (label), icon)) });
  // who follows the chords: how many do, all or none at once (a track's own way is on its NOTES TRACK view)
  const fc = app().followCount(s);
  rows.push({ head: 'WHO FOLLOWS: ' + fc.following + ' OF ' + fc.pitched.length + ' TRACKS' });
  rows.push({ row: [B('follow.all', {}, 'ALL FOLLOW', 'follow'), B('follow.none', {}, 'NONE FOLLOW', 'del')] });
  rows.push({ head: 'SEQUENCES' });
  rows.push({ row: [B('prog.new', {}, 'NEW', 'newdoc'), B('prog.dup', { p: pi }, 'COPY', 'dup'), B('prog.set.keep', { p: pi }, 'KEEP', 'save', { tip: 'Keep this sequence in a set of yours, for any song' }), B('prog.remove', { p: pi }, '', 'trash', { w: 30 })] });
  LO.form('lo.ch.s', b, widths(rows));
}

// ---- the sheets: the whole sequence's operations, the sets, the scenes that play it
LO.SHEETS.progOps = sh => { const p = sh.p, U2 = (/** @type {number} */ d) => ({ p, d });
  return { title: 'MOVE THE WHOLE SEQUENCE', items: [
    { head: 'UP OR DOWN' }, item('prog.semitone', U2(1)), item('prog.semitone', U2(-1)), item('prog.fifth', U2(1)), item('prog.fifth', U2(-1)), item('prog.transpose', U2(1), { label: 'A SCALE STEP UP' }), item('prog.transpose', U2(-1), { label: 'A SCALE STEP DOWN' }),
    { head: 'FLIP' }, item('prog.relative', { p }), item('prog.parallel', { p }),
    { head: 'ORDER AND TIME' }, item('prog.reverse', { p }), item('prog.rotate', U2(1), { label: 'ROTATE: FIRST TO THE END' }), item('prog.rotate', U2(-1), { label: 'ROTATE: LAST TO THE START' }),
    item('prog.time', { p, how: 'double' }), item('prog.time', { p, how: 'half' }) ] }; };
// the sets: the factory's groups (the song's genres first), then the composer's own, each sequence a tap to add it
LO.SHEETS.progSets = sh => { const s = M.song, out = /** @type {LoItem[]} */ ([item('prog.set.keep', { p: sh.p })]);
  for (const g of app().chordSets(s)) {
    out.push({ head: g.name });
    g.seqs.forEach((q, i) => out.push(g.factory && q.lib >= 0 ? item('prog.library', { lib: q.lib }, { label: q.name, hint: q.text, icon: 'star' }) : item('prog.set.add', { set: g.name, i }, { label: q.name, hint: q.text })));
    if (!g.factory) out.push({ label: 'CHANGE ' + g.name, icon: 'rename', cmd: 'lo.sheet', args: { kind: 'progSet', set: g.name }, tip: 'Rename the set, or take sequences out of it' });
  }
  return { title: 'SETS OF SEQUENCES', items: out }; };
// one set of the composer's: renamed, its sequences renamed or taken out, or deleted
LO.SHEETS.progSet = sh => { const g = app().chordSets(M.song).find(x => x.name === sh.set && !x.factory), set = sh.set, out = /** @type {LoItem[]} */ ([]);
  if (g) { g.seqs.forEach((q, i) => { out.push({ head: q.name }, item('prog.set.rename', { set, i }), item('prog.set.remove', { set, i })); });
    out.push({ head: 'THE SET' }, item('prog.set.rename', { set }), item('prog.set.remove', { set })); }
  return { title: 'THE SET ' + set, items: out }; };
// ADD TO ARRANGEMENT: each scene by name, lit where it plays this sequence; or every scene
LO.SHEETS.progArrange = sh => { const s = M.song, p = sh.p;
  return { title: 'ADD ' + ((s.progs[p] || {}).name || '') + ' TO', items: [item('prog.toArrange', { p, k: -1 })].concat(app().progTargets(s, p).map(t =>
    item('prog.toArrange', { p, k: t.k }, { label: t.name, on: t.on, hint: t.on ? 'PLAYS' : t.sections ? t.sections + (t.sections === 1 ? ' SECTION' : ' SECTIONS') : 'NOT IN THE SONG' }))) }; };
LO.FEATURES.chords = Object.assign(LO.FEATURES.chords || {}, { "the library, the song's genres first": 'chords' }); // (SETS's sheet: A.chordSets, as HI-RES's)

/** @param {number} p @param {number} i @param {boolean} end */
function addButton(p, i, end) {
  return B('lo.sheet', { kind: 'chordAdd', p, i }, end ? 'ADD A CHORD' : 'ADD AFTER', 'plus', {
    primary: end, disabled: !C.can('chord.add', { p, i }), tip: end ? 'Add a chord at the end' : 'Add a chord after this one'
  });
}
LO.SHEETS.chordAdd = sh => ({ title: 'ADD A CHORD', items: app().chordAddItems(M.song, sh.p, sh.i) });
LO.opts['chord.q'] = a => {
  const ch = M.song.progs[a.p]?.chords[a.i];
  return ch ? app().chordQualities(M.song, ch) : H.QUALS;
};
// a pedal: none, or a note held under this chord and the ones after it
LO.SHEETS.chordPedal = sh => { const s = M.song, A = { p: sh.p, i: sh.i }, pd = H.pedalAt((s.progs[sh.p] || { chords: [] }).chords, sh.i);
  return { title: 'A PEDAL UNDER IT', items: [item('chord.pedal', Object.assign({ note: null }, A), { on: !pd })].concat(H.rootNames(s).map(n =>
    item('chord.pedal', Object.assign({ note: n, span: pd && pd.from === sh.i ? pd.span : 1 }, A), { label: n, icon: 'noteTie', on: !!pd && pd.note === n }))) }; };

/** @param {Rect} r @param {LoPage} p */
function chord(r, p) {
  const b = LO.header(r, p), s = M.song, pi = U.chords.p, pr = s.progs[pi], i = U.chords.sel, ch = pr && pr.chords[i];
  if (!ch) {
    const tiles = pr ? pr.chords.map((c2, k) => B('chord.select', { p: pi, i: k }, H.name(c2, s), null, { col: 'amber', ink: 'ink' })) : [], rows = /** @type {LoRow[]} */ ([{ text: 'TAP A CHORD TO OPEN IT', col: 'g5' }]);
    for (let k = 0; k < tiles.length; k += 4) rows.push({ row: fill(tiles.slice(k, k + 4), 4) });
    LO.form('lo.ch.c', b, rows); return;
  }
  const A = { p: pi, i }, n = pr.chords.length, a = app();
  const fit = a.chordFit(s, ch), live = pr.chords[a.playingChord(pi)], vc = H.voiced(pr.chords, s)[i], pd = H.pedalAt(pr.chords, i);
  // OPEN: the chord's second note from the top an octave down (a drop-2 voicing), kept as its own
  const tones = vc.tones.slice().sort((x, y) => x - y), open = tones.length >= 3 ? tones.map((t, k) => k === tones.length - 2 ? t - 12 : t).sort((x, y) => x - y) : null;
  const rows = /** @type {LoRow[]} */ ([
    { row: [B('chord.select', { p: pi, i: i - 1 }, '', 'left', { w: 30 }), { draw: (x, y, w, h) => { G.fill(x, y, w, h, 't' + (i % 8)); G.frame(x, y, w, h, 'black'); K.elide('lo.ch.nm', x + 6, y + h / 2, w - 12, (i + 1) + '/' + n + ' ' + H.name(ch, s), 'ink', 'small'); } },
      B('chord.select', { p: pi, i: i + 1 }, '', 'right', { w: 30 }), B('prog.loop', { p: pi }, '', 'loop', { w: 30, on: a.chordLoop.p() === pi, col: 'amber', ink: 'ink' }), B('chord.close', {}, '', 'windowClose', { w: 30 })] },
    { h: 20, row: [{ draw: (x, y, w, h) => {
      K.elide('lo.ch.voicing', x + 3, y + h / 2, w - 6, (vc.mine ? 'MINE ' : 'AUTO ') + a.chordVoicing(s, ch, fit.tones).join(' ') + '   ' + fit.detail, 'ink', 'small');
    } }] },
    { h: b.h < 140 ? 64 : 84, row: [{ draw: (x, y, w, h) => K.chordKeyboard(x, y, w, h, fit.tones,
      pc => a.pressChordKey(pi, i, pc), live ? M.chordKeys(live, s) : []) }] },
    { row: [{ pick: 'chord.deg', args: A, label: 'DEGREE' }, { pick: 'chord.root', args: A, label: 'ROOT' }] },
    { row: [{ pick: 'chord.q', args: A, label: 'QUALITY' }, { pick: 'chord.inv', args: A, label: 'LOWEST' }] },
    { row: [{ pick: 'chord.bass', args: A, label: 'BASS' }, B('chord.bass', Object.assign({ value: -1 }, A), 'NO BASS', null)] },
    { h: 30, row: [{ draw: (x, y, w, h) => LO.num('lo.ch.beats', x, y, w, h, { cmd: 'chord.beats', get: () => ch.beats, set: v => C.exec('chord.beats', Object.assign({ beats: v }, A)), min: 1, max: 64, step: 1, def: 4, tip: C.tipOf('chord.beats', A), label: 'BEATS' }) },
      B('chord.move', Object.assign({ to: i - 1 }, A), 'EARLIER', 'left'), B('chord.move', Object.assign({ to: i + 1 }, A), 'LATER', 'right')] },
    { row: [addButton(pi, i, false), B('chord.dup', A, 'DUPLICATE', 'dup'), B('chord.remove', A, 'DELETE', 'trash')] },
    { head: 'VOICING' },
    { row: [B('chord.addBass', A, 'ADD BASS', 'noteOctaveDown', { on: !!ch.addBass, col: 'amber', ink: 'ink' }),
      B('lo.sheet', Object.assign({ kind: 'chordPedal' }, A), pd ? 'PEDAL ' + pd.note : 'PEDAL', 'noteTie', { on: !!pd, col: 'amber', ink: 'ink', tip: pd ? pd.note + ' held under it' : 'Hold a bass note under this chord and the ones after it' })] },
    pd && pd.from === i ? { h: 30, row: [{ draw: (x, y, w, h) => LO.num('lo.ch.span', x, y, w, h, { cmd: 'chord.pedal', get: () => pd.span, set: v => C.exec('chord.pedal', Object.assign({ note: pd.note, span: v }, A)), min: 1, max: Math.max(1, n - i), step: 1, def: 1, tip: 'How many chords the pedal holds under', label: 'HELD UNDER', fmt: v => v + (v === 1 ? ' CHORD' : ' CHORDS') }) }] } : null,
    { row: [B('chord.voicing', Object.assign({ notes: open }, A), 'OPEN', 'piano', { disabled: !open, tip: 'Its second note from the top an octave down, kept as its voicing' }),
      B('chord.voicing', Object.assign({ notes: null }, A), 'RESET VOICING', 'init', { disabled: !ch.voicing })] },
    { head: 'MOVE IT' },
    { row: [B('chord.semitone', Object.assign({ d: -1 }, A), 'SEMI', 'noteLower'), B('chord.semitone', Object.assign({ d: 1 }, A), 'SEMI', 'noteRaise'), B('chord.fifth', Object.assign({ d: -1 }, A), '5TH', 'left'), B('chord.fifth', Object.assign({ d: 1 }, A), '5TH', 'right')] },
    { head: 'WALK THE CIRCLE: ONE STEP, ADDED AFTER' },
    { row: H.MOVES.map(mv => B('chord.walk', Object.assign({ move: mv }, A), mv === 'UP' ? '5TH' : mv === 'DOWN' ? '5TH' : mv, mv === 'UP' ? 'up' : mv === 'DOWN' ? 'down' : null, { tip: C.tipOf('chord.walk', Object.assign({ move: mv }, A)) })) },
    { head: 'WHAT OFTEN COMES NEXT' },
    { row: fill(H.suggest(ch, s).slice(0, 4).map(sg => B('chord.suggest', Object.assign({ chord: sg }, A), H.name(sg, s), null, { tip: 'Add ' + H.name(sg, s) + ' after this one' })), 4) },
  ].filter(Boolean));
  LO.form('lo.ch.c', b, widths(/** @type {LoRow[]} */ (rows)));
}

LO.add({ key: 'chords', name: 'CHORDS', icon: 'chord', tab: 'more', hi: 'chords', tip: "The song's chord sequences",
  views: [{ key: 'seq', name: 'SEQUENCE', covers: ['chords.pick', 'chord.select', 'chord.add', 'prog.*', 'scene.prog', 'song.modulate', 'song.mode', 'follow.all', 'follow.none'] },
    { key: 'chord', name: 'CHORD', covers: ['chord.*'] },
    { key: 'fifths', name: 'FIFTHS', covers: ['chords.inspect'] }],
  draw(r, p) { if (LO.viewOf('chords') === 'fifths') V.fifths(LO.header(r, p), true); else if (LO.viewOf('chords') === 'chord') chord(r, p); else sequence(r, p); } });
})();
