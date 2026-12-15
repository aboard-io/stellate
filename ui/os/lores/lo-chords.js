// STELLATE 88: LO-RES CHORDS (spec 13.6, 13.7; HI-RES's CHORDS). SEQUENCE: which sequence (a tap lists them), its
// chords as big tiles (a tap opens one), a new one from nothing or the library, duplicate, rename, delete, the whole
// sequence a step up or down, and which scenes play it; held upright, the harmony cube under them (the lattice). CHORD: the one opened: its degree or root, quality,
// inversion, bass, length in beats; what usually comes next; add, duplicate, delete, move it earlier or later.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, E = window.S88Edits, H = window.S88Chords, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const fill = (/** @type {LoCell[]} */ row, /** @type {number} */ n) => row.concat(Array(Math.max(0, n - row.length)).fill(null).map(() => ({ draw() {} })));
LO.opts['chords.pick'] = () => M.song.progs.map(p => p.name || '');
const LATTICE_H = 300; // (the page this high and more, held upright: the lattice under the tiles)

/** @param {Rect} r @param {LoPage} p */
function sequence(r, p) {
  const b = LO.header(r, p), s = M.song; U.chords.p = clamp(U.chords.p | 0, 0, Math.max(0, s.progs.length - 1));
  const pi = U.chords.p, pr = s.progs[pi], rows = /** @type {LoRow[]} */ ([]);
  rows.push({ row: [{ pick: 'chords.pick', label: 'SEQUENCE', w: '3fr' }, B('prog.rename', { p: pi }, '', 'rename', { w: 30 })] });
  if (pr) {
    const playing = window.S88App.playingChord(pi);
    const tiles = pr.chords.map((ch, i) => B('chord.select', { p: pi, i }, H.name(ch, s) + ' · ' + ch.beats, playing === i ? 'play' : null, { on: U.chords.sel === i, col: 'amber', ink: 'ink', tip: H.name(ch, s) + ', ' + ch.beats + ' beats: tap to open it', click: () => { C.exec('chord.select', { p: pi, i }); C.exec('lo.view', { page: 'chords', v: 'chord' }); } }));
    for (let i = 0; i < tiles.length; i += 4) rows.push({ row: fill(tiles.slice(i, i + 4), 4) });
    rows.push({ row: [addButton(pi,pr.chords.length-1,true), B('prog.transpose', { p: pi, d: -1 }, 'DOWN', 'down'), B('prog.transpose', { p: pi, d: 1 }, 'UP', 'up')] });
    // held upright the harmony cube fits (HI-RES's, V.harmonyCube: the 24 triads tiled, each a finger's size): the
    // sequence a path over them, to see (a place's handle a finger's size would sit across the triads' names, so the
    // path is not edited here: the CHORD view's WALK and NEXT add a step), WANDER and KEEP under it. On its side (200
    // high) a triad would be 35 by 11 to 22 px: the tiles above stay alone
    if (b.h >= LATTICE_H) { const d = V.harmonyDesc('lo.ch.k', pi); // (HI-RES's, V.harmonyDesc: drawn bare, the whole width, WANDER and KEEP big under it)
      rows.push({ h: Math.min(230, b.h - 6 * LO.ROW), row: [{ draw: (x, y, w, h) => K.cube('lo.ch.k', x, y, w, h, Object.assign({}, d, { bare: true, touch: LO.MIN, edit: null, pathEdit: null, point: null })) }] });
      const wd = d.wander, kp = d.keep; if (wd && kp) rows.push({ row: [B(wd.cmd, wd.args || {}, 'WANDER', 'random'), B(kp.cmd, kp.args || {}, 'KEEP', 'star')] }); }
    const users = s.scenes.filter(sc => V.progOfScene(s, sc) === pr).map(sc => sc.name);
    rows.push({ row: [B('lo.sheet', { kind: 'progScenes', p: pi }, users.length ? 'PLAYED IN ' + users.length + ' SCENE' + (users.length === 1 ? '' : 'S') : 'NO SCENE PLAYS IT', 'scene', { tip: 'Which scenes play this sequence' })] });
  }
  // a key change: the song's frame moved, every chord and note written in the key with it
  rows.push({ head: 'MOVE THE SONG' });
  rows.push({ row: [['DOWN', '5TH', 'down'], ['UP', '5TH', 'up'], ['RELATIVE', 'RELATIVE', null], ['PARALLEL', 'PARALLEL', null]].map(([move, label, icon]) => B('song.modulate', { move }, /** @type {string} */ (label), icon)) });
  rows.push({ head: 'SEQUENCES' });
  rows.push({ row: [B('prog.new', {}, 'NEW', 'newdoc'), B('lo.sheet', { kind: 'progLibrary' }, 'LIBRARY', 'star'), B('prog.dup', { p: pi }, 'COPY', 'dup'), B('prog.remove', { p: pi }, '', 'trash', { w: 30 })] });
  LO.form('lo.ch.s', b, rows.map(rw => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw));
}
// (the library as HI-RES's: the song's genres first, a caption each, then the general one)
LO.SHEETS.progLibrary = () => ({ title: 'A NEW SEQUENCE FROM', items: V.chordLib(M.song).map((l, lib) => 'head' in l ? { head: l.head } : { label: l.name, hint: l.text, icon: 'star', cmd: 'prog.library', args: { lib } }) });
LO.FEATURES.chords = Object.assign(LO.FEATURES.chords || {}, { "the library, the song's genres first": 'chords' }); // (LIBRARY's sheet: V.chordLib, as HI-RES's)
LO.SHEETS.progScenes = sh => { const s = M.song, pr = s.progs[sh.p]; return { title: 'SCENES THAT PLAY ' + ((pr || {}).name || ''), items: s.scenes.map((sc, k) => ({ label: sc.name, hint: (V.progOfScene(s, sc) || {}).name || '', on: V.progOfScene(s, sc) === pr, cmd: 'scene.prog', args: { k, p: sh.p } })) }; };

/** @param {number} p @param {number} i @param {boolean} end */
function addButton(p,i,end) {
  return B('lo.sheet',{kind:'chordAdd',p,i},end?'ADD A CHORD':'ADD AFTER','plus',{
    primary:end,disabled:!C.can('chord.add',{p,i}),tip:end?'Add a chord at the end':'Add a chord after this one'
  });
}
LO.SHEETS.chordAdd=sh=>({title:'ADD A CHORD',items:window.S88App.chordAddItems(M.song,sh.p,sh.i)});
// the picks of the chord opened: each command takes {p, i, value}
const cur = () => { const s = M.song, pr = s.progs[U.chords.p]; return pr && pr.chords[U.chords.sel]; };
LO.opts['chord.inv'] = () => ['ROOT POSITION', 'FIRST', 'SECOND', 'THIRD'];
LO.gets['chord.inv'] = () => { const ch = cur(); return ch ? /** @type {number} */ (ch.inv) | 0 : 0; };
LO.opts['chord.q']=a=>{
  const ch=M.song.progs[a.p]?.chords[a.i];
  return ch?window.S88App.chordQualities(M.song,ch):H.QUALS;
};

/** @param {Rect} r @param {LoPage} p */
function chord(r, p) {
  const b = LO.header(r, p), s = M.song, pi = U.chords.p, pr = s.progs[pi], i = U.chords.sel, ch = pr && pr.chords[i];
  if (!ch) {
    const tiles = pr ? pr.chords.map((c2, k) => B('chord.select', { p: pi, i: k }, H.name(c2, s), null, { col: 'amber', ink: 'ink' })) : [], rows = /** @type {LoRow[]} */ ([{ text: 'TAP A CHORD TO OPEN IT', col: 'g5' }]);
    for (let k = 0; k < tiles.length; k += 4) rows.push({ row: fill(tiles.slice(k, k + 4), 4) });
    LO.form('lo.ch.c', b, rows); return;
  }
  const A = { p: pi, i }, n = pr.chords.length, app=window.S88App;
  const fit=app.chordFit(s,ch), live=pr.chords[app.playingChord(pi)];
  const rows = /** @type {LoRow[]} */ ([
    { row: [B('chord.select', { p: pi, i: i - 1 }, '', 'left', { w: 30 }), { draw: (x, y, w, h) => { G.fill(x, y, w, h, 'amber'); G.frame(x, y, w, h, 'black'); K.elide('lo.ch.nm', x + 6, y + h / 2, w - 12, (i + 1) + '/' + n + ' ' + H.name(ch, s), 'ink', 'small'); } },
      B('chord.select', { p: pi, i: i + 1 }, '', 'right', { w: 30 }), B('chord.close', {}, '', 'windowClose', { w: 30 })] },
    { h: 20, row: [{ draw: (x, y, w, h) => {
      K.elide('lo.ch.voicing',x+3,y+h/2,w-6,app.chordVoicing(s,ch,fit.tones).join(' ')+'   '+fit.detail,'ink','small');
    } }] },
    { h:b.h<140?64:84, row:[{draw:(x,y,w,h)=>K.chordKeyboard(x,y,w,h,fit.tones,
      pc=>app.pressChordKey(pi,i,pc),live?M.chordKeys(live,s):[])}] },
    { row: [{ pick: 'chord.deg', args: A, label: 'DEGREE' }, { pick: 'chord.root', args: A, label: 'ROOT' }] },
    { row: [{ pick: 'chord.q', args: A, label: 'QUALITY' }, { pick: 'chord.inv', args: A, label: 'LOWEST' }] },
    { row: [{ pick: 'chord.bass', args: A, label: 'BASS' }, B('chord.bass', Object.assign({ value: -1 }, A), 'NO BASS', null)] },
    { h: 30, row: [{ draw: (x, y, w, h) => LO.num('lo.ch.beats', x, y, w, h, { cmd: 'chord.beats', get: () => ch.beats, set: v => C.exec('chord.beats', Object.assign({ beats: v }, A)), min: 1, max: 64, step: 1, def: 4, tip: C.tipOf('chord.beats', A), label: 'BEATS' }) },
      B('chord.move', Object.assign({ to: i - 1 }, A), 'EARLIER', 'left'), B('chord.move', Object.assign({ to: i + 1 }, A), 'LATER', 'right')] },
    { row: [addButton(pi,i,false), B('chord.dup', A, 'DUPLICATE', 'dup'), B('chord.remove', A, 'DELETE', 'trash')] },
    { head: 'WALK THE LATTICE: ONE STEP, ADDED AFTER' },
    { row: H.MOVES.map(mv => B('chord.walk', Object.assign({ move: mv }, A), mv === 'UP' ? '5TH' : mv === 'DOWN' ? '5TH' : mv, mv === 'UP' ? 'up' : mv === 'DOWN' ? 'down' : null, { tip: C.tipOf('chord.walk', Object.assign({ move: mv }, A)) })) },
    { head: 'WHAT OFTEN COMES NEXT' },
    { row: fill(H.suggest(ch, s).slice(0, 4).map(sg => B('chord.suggest', Object.assign({ chord: sg }, A), H.name(sg, s), null, { tip: 'Add ' + H.name(sg, s) + ' after this one' })), 4) },
  ]);
  LO.form('lo.ch.c', b, rows.map(rw => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw));
}

LO.add({ key: 'chords', name: 'CHORDS', icon: 'chord', tab: 'more', hi: 'chords', tip: "The song's chord sequences",
  views: [{ key: 'seq', name: 'SEQUENCE', covers: ['chords.pick', 'chord.select', 'chord.add', 'prog.*', 'scene.prog', 'song.modulate', 'song.mode', 'follow.all', 'follow.none', 'menu.progArrange', 'menu.progSets'] },
    { key: 'chord', name: 'CHORD', covers: ['chord.*'] },
    { key: 'fifths', name: 'FIFTHS', covers: ['chords.inspect'] }],
  draw(r, p) { if (LO.viewOf('chords')==='fifths') V.fifths(LO.header(r,p),true); else if (LO.viewOf('chords') === 'chord') chord(r, p); else sequence(r, p); } });
})();
