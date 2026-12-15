// STELLATE 88 page: CHORDS, and the chord lane on ARRANGE. A song has many chord sequences (song.progs); each scene
// picks one (scene.prog; none: the first). On ARRANGE the lane shows each section's chords as blocks: click one to
// edit it under the lane (V.chordEditor: degree or root, quality, inversion, bass; it plays as you change it; what
// usually comes next), drag its right edge to change its length (in beats), drag it to move it; a menu per section
// picks its scene's sequence or makes a new one. The CHORDS page opens one sequence: the circle of fifths with the
// sequence drawn on it, a table of its chords and who follows them (SEQUENCE), or each chord's notes (VOICES). Every
// action is a command; every edit is ops.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, H = window.S88Chords, D = window.S88D, L = window.S88L;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
V.add({ key: 'chords', name: 'CHORDS', icon: 'chord', tip: 'Edit the song\'s chord sequences', draw });

// Adding a chord is a choice. Opening or dismissing the menu leaves
// the sequence alone. The insert position belongs to the clicked button.
/** @param {string} id @param {number} x @param {number} y @param {number} p @param {number} i @param {boolean} end */
function addButton(id,x,y,p,i,end) {
  // (K.menuButton's part, done here so the region names the command its menu runs)
  const w=end?80:22,h=end?24:K.H;
  const open=()=>{
    const items=/** @type {MenuItem[]} */ (window.S88App.chordAddItems(M.song,p,i).map(it=>
      'head' in it?{sep:true,label:it.head}:Object.assign(C.itemOpts(it.cmd,it.args),it,{icon:null})));
    K.openMenu(id,x,y+h+1,200,items,-1,k=>{const it=items[k]; if (it && it.cmd) C.exec(it.cmd,it.args);});
  };
  K.button(id,x,y,w,h,{
    label:end?'CHORD':'',icon:'plus',primary:end,cmds:['chord.add'],args:{p,i},
    on:!!K.menu && K.menu.id===id,click:null,
    disabled:!C.can('chord.add',{p,i}),tip:end?'Add a chord at the end':'Add a chord after this one',
    down:()=>{ if (K.menu && K.menu.id===id) { K.menu=null; return; } open(); }
  });
}
// ======================================================================= the editor of one chord: a strip
/** @param {number} x @param {number} y @param {number} w @returns {number} */
V.chordEditor = (x, y, w) => {
  const s = M.song, p = U.chords.p, pr = s.progs[p], i = U.chords.sel, ch = pr && pr.chords[i];
  if (!ch) return 0;
  const A = { p, i }, f = K.flow(x, y, 4);
  G.fill(x - 2, y - 2, w + 4, 46, 'g12'); G.frame(x - 2, y - 2, w + 4, 46, 'g6');
  K.label('ch.name', f.take(76), y + 9, 74, H.name(ch, s), 'ink', 'ui');
  K.pick('ch.deg', f.take(76), y, 76, 18, C.bind('chord.deg', A));
  if (ch.root) K.pick('ch.root', f.take(54), y, 54, 18, /** @type {PickOpts} */ (C.bind('chord.root', A, { cols: 2 })));
  K.pick('ch.q', f.take(80), y, 80, 18, /** @type {PickOpts} */ (C.bind('chord.q', A, { menuW:260, short:(/** @type {number} */ v)=>H.QUALS[v],
    opts:window.S88App.chordQualities(s,ch).map(o=>({...o,label:o.name})) })));
  K.pick('ch.inv', f.take(72), y, 72, 18, /** @type {PickOpts} */ (C.bind('chord.inv', A, { short: (/** @type {number} */ v) => ['ROOT', '1ST', '2ND', '3RD'][v] })));
  K.pick('ch.bass', f.take(70), y, 70, 18, C.bind('chord.bass', A, { label: 'BASS', cols: 2 }));
  K.field('ch.beats', f.take(84), y, 84, 18, C.bind('chord.beats', A, { label: 'BEATS' }));
  if (f.x+22<=x+w) addButton('ch.add',f.take(22),y,p,i,false);
  for (const [id, cmd, args] of /** @type {[string, string, CommandArgs][]} */ ([['ch.dup', 'chord.dup', A], ['ch.del', 'chord.remove', A], ['ch.x', 'chord.close', {}]]))
    if (f.x + 22 <= x + w) K.button(id, f.take(22), y, 22, 18, { cmd, args, label: '' });
  // what usually comes next; on the right, a step on the harmony cube's lattice (P, L, R, a fifth up or down)
  const g = K.flow(x, y + 22, 3), walkW = 44 + H.MOVES.length * 27;
  K.label('ch.nxt', g.take(70), y + 31, 68, 'NEXT:', 'g4', 'small');
  H.suggest(ch, s).slice(0, 6).forEach((sg, k) => { const nm = H.name(sg, s), bw = Math.ceil(G.tw(nm, 'ui')) + 12; if (g.x + bw > x + w - walkW) return; K.button('ch.sg' + k, g.take(bw), y + 22, bw, 18, { cmd: 'chord.suggest', args: Object.assign({ chord: sg }, A), label: nm, icon: null, tip: 'Add ' + nm + ' after this one' }); });
  const wf = K.flow(x + w - walkW, y + 22, 3);
  K.label('ch.walkl', wf.take(41), y + 31, 41, 'WALK', 'g4', 'small');
  H.MOVES.forEach(mv => K.button('ch.walk' + mv, wf.take(24), y + 22, 24, 18, { cmd: 'chord.walk', args: Object.assign({ move: mv }, A), label: mv === 'UP' || mv === 'DOWN' ? '' : mv, icon: mv === 'UP' ? 'up' : mv === 'DOWN' ? 'down' : null }));
  return 48;
};

// ======================================================================= a chord on a lane (ARRANGE's, GENRE DESIGN's)
// a block from x0, ww wide, in a lane at y of height h: its name, where it fits inside the view gx..gx+gw; the chosen one
// blue; the first time round a sequence a shade lighter (alt: every other chord), with a handle at its right edge
// for its length; its later times round plain
/** @param {number} x0 @param {number} y @param {number} ww @param {number} h @param {string} nm @param {boolean} sel @param {boolean} first @param {boolean} alt @param {number} gx @param {number} gw */
V.chordBlock = (x0, y, ww, h, nm, sel, first, alt, gx, gw) => {
  G.fill(x0 + 1, y + 3, ww - 2, h - 6, sel ? 'select' : first ? (alt ? 'wellLine2' : 'wellBar') : 'wellLine'); G.fill(x0, y + 3, 1, h - 6, 'amber');
  if (first) G.fill(x0 + ww - 3, y + 6, 2, h - 12, 'wellText'); // the length handle
  const f = G.tw(nm, 'ui') <= ww - 6 ? 'ui' : 'small', vx = Math.max(x0 + 3, gx + 2);
  if (G.tw(nm, f) <= Math.min(x0 + ww, gx + gw) - vx - 2) G.text(vx, y + h / 2, nm, sel ? 'white' : 'wellHi', f);
};

// ======================================================================= the chord lane on ARRANGE
// sections: [{k, start (bars), bars}], bx(bar) -> x; returns nothing, draws blocks in the timeline's viewport
/** @param {number} x @param {number} y @param {number} h @param {number} gx @param {number} gw @param {number} labW @param {(bar: number) => number} bx
 *  @param {number} bw @param {number} b0 @param {number} visBars @param {(px: number, e?: PointerInfo) => void} hwheel @param {(d: number, shift?: boolean) => void} vwheel */
V.chordLane = (x, y, h, gx, gw, labW, bx, bw, b0, visBars, hwheel, vwheel) => {
  const s = M.song, /** @type {number[]} */ starts = []; { let b = 0; s.sections.forEach(sec => { starts.push(b); b += sec.bars * (sec.repeat || 1); }); }
  G.fill(x + 6, y, labW + gw - 6, h, 'well2');
  G.icon('chord', x + 10, y + h / 2 - 6, 'amber', 'amber'); K.label('song.chordl', x + 26, y + h / 2, labW - 30, 'CHORDS', 'wellText', 'small');
  /** @type {{ k?: number, p: number, i: number, x0: number, ww: number, first: boolean }[]} */ const blocks = [];
  G.clip(gx, y, gw, h);
  s.sections.forEach((sec, k) => {
    const sc = E.sceneOf(s, k), pr = V.progOfScene(s, sc), p = s.progs.indexOf(pr), len = sec.bars * (sec.repeat || 1) * 4;
    if (!pr || !pr.chords.length) return;
    for (let beat = 0, i = 0; beat < len; i = (i + 1) % pr.chords.length) {
      const ch = pr.chords[i], b = Math.min(ch.beats, len - beat), x0 = bx(starts[k] + beat / 4), ww = b * bw / 4;
      const first = beat < pr.chords.reduce((a, q) => a + q.beats, 0), sel = U.chords.p === p && U.chords.sel === i && first;
      if (x0 + ww >= gx && x0 <= gx + gw) {
        V.chordBlock(x0, y, ww, h, H.name(ch, s), sel, first, i % 2 === 1, gx, gw);
        blocks.push({ k, p, i, x0, ww, first });
      }
      beat += b; if (beat >= len) break;
    }
  });
  G.unclip();
  const at = (/** @type {number} */ mx) => blocks.find(b => mx >= b.x0 && mx < b.x0 + b.ww);
  K.region(gx, y, gw, h, { id: 'song.chords', cursor: 'finger', cmds: ['chord.select', 'chord.beats', 'chord.move', 'menu.sceneProg', 'arrange.scroll'],
    tip: 'Each section\'s chords. Click one to edit it',
    down: (mx, my) => {
      const b = at(mx), d = /** @type {KitDrag} */ (K.drag); if (!b) return;
      if (K.mouse.alt) { const sc = E.sceneOf(s, /** @type {number} */ (b.k)), k = s.scenes.indexOf(/** @type {Scene} */ (sc)); const items = /** @type {MenuItem[]} */ (s.progs.map((q, p) => ({ cmd: 'scene.prog', args: { k, p } , label: q.name }))).concat([{ sep: true }, { cmd: 'prog.new', args: { scene: k }, label: 'A NEW SEQUENCE' }]);
        C.exec('menu.sceneProg', { open: () => K.openMenu('song.progmenu', mx, my + 6, 180, items.map(it => it.sep ? it : Object.assign(C.itemOpts(/** @type {string} */ (it.cmd), it.args), it)), -1, i => { const it = items[i]; if (it && it.cmd) C.exec(it.cmd, it.args); }, 1, 'scene.prog') }); return; }
      C.exec('chord.select', { p: b.p, i: b.i }); d.b = b; d.mode = mx > b.x0 + b.ww - 6 && b.first ? 'len' : 'move'; d.beats0 = s.progs[b.p].chords[b.i].beats; d.h.cursorDrag = d.mode === 'len' ? 'ew' : 'hand';
    },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (!d.b || !d.moved) return; const merge = { merge: 'drag:' + d.t0 };
      if (d.mode === 'len') C.exec('chord.beats', { p: d.b.p, i: d.b.i, beats: d.beats0 + Math.round((mx - d.x0) / (bw / 4)) }, merge);
      else { const t = at(mx); if (t && t.p === d.b.p && t.i !== d.b.i) { C.exec('chord.move', { p: d.b.p, i: d.b.i, to: t.i }, merge); d.b = Object.assign({}, d.b, { i: t.i }); } } },
    wheel: vwheel, hwheel });
};

// ======================================================================= the CHORDS page
// Two views. SEQUENCE: on the left the circle of fifths at the page's height, the sequence drawn on it (V.chordMap),
// the key and every scale beside it, the operations under it; on the right a table of the chords (one row a chord,
// every cell edited in place) and who follows them. VOICES: each chord's notes, dragged to voice it
// (v-chords-voices.js, V.chordVoices). The header: the sequence by name, LOOP, SETS, ADD TO SONG, and NEW, DUPLICATE,
// RENAME and DELETE.
/** @param {Rect} r */
function draw(r) {
  const s = M.song, progs = s.progs; U.chords.p = clamp(U.chords.p, 0, progs.length - 1);
  const p = U.chords.p, view = U.chords.view === 1 ? 1 : 0;
  const c = V.header(r, 'CHORDS', 'chord', {
    views: /** @type {[string, number, string][]} */ ([['ch.circle', 0, 'SEQUENCE'], ['ch.voices', 1, 'VOICES']]).map(([id, v, label]) => ({ id, cmd: 'chords.view', args: { v }, label, icon: null, on: view === v })),
    actions: /** @type {[string, string, CommandArgs][]} */ ([['ch.new', 'prog.new', {}], ['ch.pdup', 'prog.dup', { p }], ['ch.ren', 'prog.rename', { p }], ['ch.pdel', 'prog.remove', { p }]]).map(([id, cmd, args]) => ({ id, cmd, args, label: '' })) });
  headerTools(c, r, p);
  if (view === 1) {
    if (typeof V.chordVoices === 'function') V.chordVoices({ x: c.x, y: c.y, w: c.w, h: c.h }, p);
    else { G.well(c.x + 6, c.y, c.w - 12, c.h - 6, 'well'); K.elide('ch.vnone', c.x + 16, c.y + 16, c.w - 32, 'VOICES', 'wellText'); }
    return;
  }
  // the circle's panel, as wide as the circle is tall with the scales beside it; the table takes the rest
  const lw = Math.min(530, Math.floor((c.w - 12) * 0.53)), left = { x: c.x + 6, y: c.y, w: lw, h: c.h - 6 };
  circlePanel(left, p);
  const rx = left.x + lw + 8, rw = c.x + c.w - 6 - rx, fh = followHeight(rw);
  tablePanel({ x: rx, y: c.y, w: rw, h: c.h - 6 - fh - 8 }, p);
  followPanel({ x: rx, y: c.y + c.h - 6 - fh, w: rw, h: fh });
}
// the header's middle: the sequence by name, LOOP (green: it plays), SETS and ADD TO SONG (menus)
/** @param {{ x: number, y: number, w: number, h: number, hx: number, hw: number }} c @param {Rect} r @param {number} p */
function headerTools(c, r, p) {
  const s = M.song, progs = s.progs, by = r.y + 4, f = K.flow(c.hx, by, 6);
  const looping = window.S88App.chordLoop.p() === p;
  const ws = [Math.min(180, Math.max(90, c.hw - 330)), 74, 70, 112];
  K.pick('ch.pick', f.take(ws[0]), by, ws[0], K.H, Object.assign(C.bind('chords.pick'), { opts: progs.map(q => /** @type {string} */ (q.name)), label: undefined, short: (/** @type {number} */ v) => String(progs[v].name).slice(0, 10) }));
  K.button('ch.loop', f.take(ws[1]), by, ws[1], K.H, { cmd: 'prog.loop', args: { p }, label: looping ? 'STOP' : 'LOOP', icon: looping ? 'stop' : 'loop', face: 'plusDk', inkOff: 'white', col: 'plusDk' });
  K.menuButton('ch.sets', f.take(ws[2]), by, ws[2], K.H, { cmd: 'menu.progSets', label: 'SETS', icon: 'star', menuW: 300, items: () => setItems(p) });
  K.menuButton('ch.arrange', f.take(ws[3]), by, ws[3], K.H, { cmd: 'menu.progArrange', label: 'ADD TO SONG', icon: 'scene', menuW: 220, items: () => arrangeItems(p) });
}
// SETS: keep this one first, then the sequences to start from (the song's genres', the general library's), then the
// owner's own sets, each with its sequences by name, and RENAME and DELETE for it
/** @param {number} p @returns {MenuItem[]} */
const setItems = p => {
  /** @type {MenuItem[]} */
  const out = [{ cmd: 'prog.set.keep', args: { p }, label: 'KEEP THIS SEQUENCE IN A SET' }];
  for (const g of window.S88App.chordSets(M.song)) {
    out.push({ sep: true, label: g.factory ? g.name : g.name + ' (YOURS)' });
    g.seqs.forEach((q, i) => out.push({ cmd: 'prog.set.add', args: { set: g.name, i }, label: q.name, hint: G.fit(q.text, 110, 'small'), icon: 'plus' }));
    if (!g.factory) out.push({ cmd: 'prog.set.rename', args: { set: g.name } }, { cmd: 'prog.set.remove', args: { set: g.name } });
  }
  return out;
};
// ADD TO SONG: each scene by name (what it plays now), then every scene
/** @param {number} p @returns {MenuItem[]} */
const arrangeItems = p => /** @type {MenuItem[]} */ (window.S88App.progTargets(M.song, p).map(t => ({ cmd: 'prog.toArrange', args: { p, k: t.k }, label: t.name || 'SCENE ' + (t.k + 1),
  hint: t.on ? 'PLAYS IT' : t.sections + (t.sections === 1 ? ' SECTION' : ' SECTIONS') }))).concat([{ sep: true }, { cmd: 'prog.toArrange', args: { p, k: -1 } }]);

// ---- the circle's panel: the circle at its height, the key and the scales beside it, the operations under it
const OPS_H = 2 * K.ROW, SCALES_W = 104;
/** @param {Rect} b @param {number} p */
function circlePanel(b, p) {
  const s = M.song, names = H.rootNames(s), key = s.key || 0;
  const pn = K.panel(b.x, b.y, b.w, b.h, 'THE CIRCLE OF FIFTHS', { icon: 'chord' });
  const S = Math.min(pn.h - OPS_H - 4, pn.w - SCALES_W - 6);
  V.chordMap({ x: pn.x, y: pn.y, w: S, h: S }, p);
  // the key and the scales, beside it: the key moves the song (song.modulate), a scale is the song in it (song.mode)
  const sx = pn.x + S + 6, sw = pn.x + pn.w - sx;
  K.pick('ch.key', sx, pn.y, sw, K.H, { label: 'KEY', opts: names.slice(), get: () => key, set: v => C.exec('song.modulate', { key: v }), cmd: 'song.modulate', args: { key },
    tip: 'The song\'s key. Every chord and note moves with it', menuW: 120, cols: 2 });
  const hw = Math.floor((sw - 4) / 2);
  K.button('ch.kdn', sx, pn.y + K.ROW, hw, K.H, { cmd: 'song.modulate', args: { move: 'DOWN' }, label: '5TH', icon: 'down' });
  K.button('ch.kup', sx + sw - hw, pn.y + K.ROW, hw, K.H, { cmd: 'song.modulate', args: { move: 'UP' }, label: '5TH', icon: 'up' });
  let y = pn.y + 2 * K.ROW + 4;
  K.label('ch.scl', sx, y + 4, sw, 'SCALE', 'g4', 'small'); y += 10;
  const list = window.S88App.scaleList(s), ch = (pn.y + S - y) / list.length >= K.H + 2 ? K.H : 14; // (a dense column: 14)
  list.forEach(q => { K.button('ch.sc' + q.i, sx, y, sw, ch, { cmd: 'song.mode', args: { value: q.i }, label: q.name, icon: null, col: 'amber', ink: 'ink', tip: names[key] + ' ' + q.name + ': ' + q.notes });
    y += ch + 2; });
  // the operations, under it: the whole sequence, then the chord chosen (and what may follow it)
  opsRows(pn.x, pn.y + S + 4, pn.w, p);
}
/** @param {number} x @param {number} y @param {number} w @param {number} p */
function opsRows(x, y, w, p) {
  const s = M.song, pr = s.progs[p], i = U.chords.sel, ch = pr.chords[i], A = { p, i };
  /** @param {string} id @param {ReturnType<typeof K.flow>} f @param {string} cmd @param {CommandArgs} args @param {string} label @param {number} [bw] */
  const btn = (id, f, cmd, args, label, bw = label ? Math.ceil(G.tw(label, 'ui')) + 26 : 22) => { if (f.x + bw > x + w) return; K.button(id, f.take(bw), f.y, bw, K.H, { cmd, args, label }); };
  /** @param {string} id @param {ReturnType<typeof K.flow>} f @param {string} t @param {number} [lw] */
  const cap = (id, f, t, lw = Math.ceil(G.tw(t, 'small')) + 1) => K.label(id, f.take(lw), f.y + 9, lw, t, 'g4', 'small');
  const capW = 22, a = K.flow(x, y, 3);
  cap('ch.o.all', a, 'ALL', capW);
  cap('ch.o.sem', a, 'SEMITONE'); btn('ch.o.sdn', a, 'prog.semitone', { p, d: -1 }, ''); btn('ch.o.sup', a, 'prog.semitone', { p, d: 1 }, ''); a.take(3);
  cap('ch.o.fif', a, 'FIFTH'); btn('ch.o.fdn', a, 'prog.fifth', { p, d: -1 }, ''); btn('ch.o.fup', a, 'prog.fifth', { p, d: 1 }, ''); a.take(3);
  btn('ch.o.rel', a, 'prog.relative', { p }, 'REL'); btn('ch.o.par', a, 'prog.parallel', { p }, 'PAR'); btn('ch.o.rev', a, 'prog.reverse', { p }, 'REV');
  btn('ch.o.rot', a, 'prog.rotate', { p, d: 1 }, 'ROT'); btn('ch.o.dbl', a, 'prog.time', { p, how: 'double' }, 'DBL'); btn('ch.o.half', a, 'prog.time', { p, how: 'half' }, 'HALF');
  const b = K.flow(x, y + K.ROW, 3);
  if (ch) numberDot(b.take(capW), b.y + K.H / 2, i); else b.take(capW); // (the chord chosen: its number in its colour, as on the circle and in the table)
  cap('ch.o.sem1', b, 'SEMITONE'); btn('ch.o.sdn1', b, 'chord.semitone', Object.assign({ d: -1 }, A), ''); btn('ch.o.sup1', b, 'chord.semitone', Object.assign({ d: 1 }, A), ''); b.take(3);
  cap('ch.o.fif1', b, 'FIFTH'); btn('ch.o.fdn1', b, 'chord.fifth', Object.assign({ d: -1 }, A), ''); btn('ch.o.fup1', b, 'chord.fifth', Object.assign({ d: 1 }, A), ''); b.take(3);
  cap('ch.o.then', b, 'THEN');
  for (const mv of ['P', 'L', 'R']) btn('ch.walk' + mv, b, 'chord.walk', Object.assign({ move: mv }, A), mv, 34);
  if (!ch) return;
  H.suggest(ch, s).slice(0, 4).forEach((sg, k) => { const nm = letters(/** @type {Chord} */ (sg), s), bw = Math.ceil(G.tw(nm, 'ui')) + 12; if (b.x + bw > x + w) return;
    K.button('ch.sg' + k, b.take(bw), b.y, bw, K.H, { cmd: 'chord.suggest', args: Object.assign({ chord: sg }, A), label: nm, icon: null, tip: 'Add ' + nm + ' after this one' }); });
}

// ---- the table: a row a chord, in order; each cell edited in place; a row drags to another place
const TABLE_COLS = [22, '1fr', 52, 66, 50, 44, 22, 50, 46, 20], TABLE_HEADS = ['', 'CHORD', 'DEGREE', 'QUALITY', 'INV', 'BASS', '+B', 'PEDAL', 'BEATS', ''];
/** @param {Rect} b @param {number} p */
function tablePanel(b, p) {
  const s = M.song, pr = s.progs[p], A2 = window.S88App, beats = pr.chords.reduce((a, q) => a + q.beats, 0);
  const used = A2.progScenes(s, p), more = used.length ? 'IN ' + used.join(', ') : 'IN NO SCENE YET';
  const title = G.fit(pr.chords.length + (pr.chords.length === 1 ? ' CHORD · ' : ' CHORDS · ') + Math.round(beats / 4 * 10) / 10 + ' BARS · ' + more, b.w - 40, 'ui');
  const pn = K.panel(b.x, b.y, b.w, b.h, title, { icon: 'scene' });
  const rowH = K.H, pitch = K.ROW, top = pn.y + 12, listH = pn.y + pn.h - 30 - top, vis = Math.max(1, Math.floor(listH / pitch)), n = pr.chords.length;
  const sc = /** @type {ListScroll} */ (K.scrolls['ch.table'] = K.scrolls['ch.table'] || { v: 0 }), sbw = n > vis ? K.SB() : 0;
  if (U.chords.sel !== tableSel) { tableSel = U.chords.sel; if (tableSel >= 0) sc.v = clamp(sc.v, tableSel - vis + 1, tableSel); } // (the chord chosen: in view)
  sc.v = clamp(sc.v, 0, Math.max(0, n - vis));
  const cols = K.cols(pn.x, pn.w - sbw - (sbw ? 2 : 0), TABLE_COLS, 2);
  TABLE_HEADS.forEach((t, k) => { if (t) K.label('ch.th' + k, cols[k][0] + 1, pn.y + 4, cols[k][1], t, 'g4', 'small'); });
  K.sunken(pn.x - 1, top - 1, pn.w + 2, vis * pitch + 2, 'paper');
  const playing = A2.playingChord(p), runs = H.pedalRuns(pr.chords);
  // a row: its region first (choose it, drag it to another place), the cells on it
  const rowAt = (/** @type {number} */ my) => clamp(sc.v + Math.floor((my - top) / pitch), 0, n - 1);
  for (let r = 0; r < vis; ++r) {
    const i = sc.v + r; if (i >= n) break;
    const ch = pr.chords[i], y = top + r * pitch + (pitch - rowH) / 2, A = { p, i }, sel = U.chords.sel === i;
    if (playing === i) G.fill(pn.x, top + r * pitch, pn.w - sbw, pitch, 'plus'); else if (sel) G.fill(pn.x, top + r * pitch, pn.w - sbw, pitch, 'paper2');
    K.region(pn.x, top + r * pitch, pn.w - sbw, pitch, { id: 'ch.r' + i, cursor: 'hand', cmds: ['chord.select', 'chord.move'], tip: 'Chord ' + (i + 1) + '. Click to hear and choose it, drag to move it',
      down: () => { const d = /** @type {KitDrag} */ (K.drag); d.row = i; if (U.chords.sel !== i) C.exec('chord.select', { p, i }); },
      move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (d.row == null || !d.moved) return; const to = rowAt(my); if (to !== d.row) { C.exec('chord.move', { p, i: d.row, to }, { merge: 'drag:' + d.t0 }); d.row = to; } },
      wheel: dd => { sc.v = clamp(sc.v - dd, 0, Math.max(0, n - vis)); } });
    if (sel) K.selFrame(pn.x + 1, top + r * pitch + 1, pn.w - sbw - 2, pitch - 2);
    // the number in the chord's colour (as on the circle), its name
    numberDot(cols[0][0] + 2, y + rowH / 2, i);
    K.elide('ch.nm' + i, cols[1][0] + 2, y + rowH / 2, cols[1][1] - 2, letters(ch, s), 'ink', 'ui');
    degreePick('ch.deg' + i, cols[2][0], y, cols[2][1], rowH, p, i);
    K.pick('ch.q' + i, cols[3][0], y, cols[3][1], rowH, /** @type {PickOpts} */ (Object.assign(C.bind('chord.q', A, { menuW: 260, short: (/** @type {number} */ v) => H.QUALS[v],
      opts: window.S88App.chordQualities(s, ch).map(o => ({ ...o, label: o.name })) }), { label: undefined })));
    K.pick('ch.inv' + i, cols[4][0], y, cols[4][1], rowH, /** @type {PickOpts} */ (Object.assign(C.bind('chord.inv', A, { short: (/** @type {number} */ v) => ['ROOT', '1ST', '2ND', '3RD'][v] }), { label: undefined })));
    K.pick('ch.bass' + i, cols[5][0], y, cols[5][1], rowH, Object.assign(C.bind('chord.bass', A, { cols: 2 }), { label: undefined }));
    K.button('ch.ab' + i, cols[6][0], y, cols[6][1], rowH, { cmd: 'chord.addBass', args: A, label: '', col: 'amber', ink: 'ink' });
    pedalPick('ch.ped' + i, cols[7][0], y, cols[7][1], rowH, p, i, runs);
    K.field('ch.beats' + i, cols[8][0], y, cols[8][1], rowH, Object.assign(C.bind('chord.beats', A), { label: undefined }));
    K.button('ch.del' + i, cols[9][0], y, cols[9][1], rowH, { cmd: 'chord.remove', args: A, label: '' });
  }
  if (sbw) K.scrollbar('ch.table.sb', pn.x + pn.w - sbw, top, sbw, vis * pitch, { pos: sc.v, view: vis, total: n, set: v => { sc.v = v; }, area: { x: pn.x, y: top, w: pn.w - sbw, h: vis * pitch } });
  // under it: a chord at the end (a menu: the key's chords first)
  addButton('ch.addend', pn.x, pn.y + pn.h - 24, p, n - 1, true);
  K.label('ch.addhow', pn.x + 88, pn.y + pn.h - 12, pn.w - 88, n ? 'Or click a chord on the circle' : 'Click a chord on the circle to start', 'g4', 'small');
}
let tableSel = -2; // (the chord chosen when the table last scrolled to it)
// a chord's number in its colour (the circle's dots, the table's rows, the chord's operations): x its left, cy its middle
// a string centred on x (its own width: it always fits)
const mid = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ cy, /** @type {string} */ t, /** @type {Colour} */ c, /** @type {FontName} */ f) => { const w = G.tw(t, f); K.label(id, Math.round(x - w / 2), cy, w + 1, t, c, f); };
const numberDot = (/** @type {number} */ x, /** @type {number} */ cy, /** @type {number} */ i) => { const t = String(i + 1);
  G.disc(x + 8, cy, 8, 'ink'); G.disc(x + 8, cy, 7, /** @type {Colour} */ ('t' + (i % 8))); mid('ch.n' + i, x + 8, cy, t, 'ink', 'small'); };
// a chord by its letters as it sounds in the song (Dm7, Bb), whatever it is written as (a degree, a root)
const letters = (/** @type {Chord} */ ch, /** @type {Song} */ s) => { const pc = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR'); return H.name({ root: pc ? H.rootNames(s, ch.root)[pc.root] : ch.root || 'C', q: ch.q || (pc && pc.tones.includes(3) && !pc.tones.includes(4) ? 'MIN' : 'MAJ') }, s); };
// DEGREE: the degrees of the key (I to VII), or a fixed root note; one pick, the two kinds grouped
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} p @param {number} i */
function degreePick(id, x, y, w, h, p, i) {
  const s = M.song, ch = M.song.progs[p].chords[i], names = H.rootNames(s, ch.root), A = { p, i };
  const opts = H.DEGREES.map((d, k) => ({ label: ch.deg && !ch.root && ch.deg.replace(/^[b#]/, '').toUpperCase() === d ? ch.deg : d, group: 'IN THE KEY', tip: 'Degree ' + d + ' of the key' }))
    .concat(names.map(nm => ({ label: nm, group: 'A FIXED ROOT', tip: 'A fixed root: ' + nm + ', it stays when the key moves' })));
  const get = () => ch.root ? 7 + H.rootPc(ch, s) : Math.max(0, H.DEGREES.indexOf(String(ch.deg || 'I').replace(/^[b#]/, '').toUpperCase()));
  K.pick(id, x, y, w, h, { opts, get, set: v => v < 7 ? C.exec('chord.deg', Object.assign({ value: v }, A)) : C.exec('chord.root', Object.assign({ value: v - 7 }, A)),
    cmd: 'chord.deg', args: Object.assign({ value: get() }, A), tip: 'The chord\'s degree in the key, or a fixed root note', menuW: 150 });
}
// PEDAL: a bass note held under this chord and the ones after it (chord.pedal); a pedal that began on an earlier chord
// shows its note here too, joined to it by a line
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} p @param {number} i @param {(string | null)[]} runs */
function pedalPick(id, x, y, w, h, p, i, runs) {
  const s = M.song, chs = s.progs[p].chords, pd = H.pedalAt(chs, i), names = H.rootNames(s);
  if (runs[i] && i > 0 && runs[i - 1] === runs[i]) G.fill(x + 4, y - (K.ROW - h) - 1, 2, K.ROW - h + 2, 'g6'); // (held on from the chord above)
  const opts = [{ label: '—', tip: 'No pedal under this chord' }].concat(names.map(nm => ({ label: nm, tip: 'Hold ' + nm + ' under this chord and the ones after it' })));
  const get = () => pd ? H.rootPc({ root: pd.note }, s) + 1 : 0;
  K.pick(id, x, y, w, h, { opts, get, cols: 2, menuW: 110, cmd: 'chord.pedal', args: { p, i, note: null },
    set: v => C.exec('chord.pedal', v ? { p, i, note: v - 1, span: pd && pd.from === i ? pd.span : 1 } : { p, i, note: null }),
    tip: pd ? 'A pedal of ' + pd.note + ' from chord ' + (pd.from + 1) + ' for ' + pd.span + (pd.span === 1 ? ' chord' : ' chords') : 'A bass note held under this chord and the ones after' });
}

// ---- who follows the chords: every pitched track as a chip (amber: it follows; its menu says how), ALL FOLLOW and
// NONE FOLLOW, how many do not; the song's tuning, set once a song, folded under MORE
const CHIP_W = 74;
/** @param {number} w */
const followHeight = w => { const n = window.S88App.followCount(M.song).pitched.length, per = Math.max(1, Math.floor((w - 12 + 2) / (CHIP_W + 2)));
  return 18 + 6 + K.ROW + Math.max(1, Math.ceil(n / per)) * K.ROW + (K.isMore('chords.tuning') ? K.ROW : 0) + 4; };
/** @param {Rect} b */
function followPanel(b) {
  const s = M.song, fc = window.S88App.followCount(s), more = K.isMore('chords.tuning');
  const pn = K.panel(b.x, b.y, b.w, b.h, 'WHO FOLLOWS THE CHORDS', { icon: 'follow', right: 64 });
  K.more('chords.tuning', b.x + b.w - 60, b.y + 2, 54, { tip: 'The song\'s tuning, and a Scala file for it' });
  const f = K.flow(pn.x, pn.y, 4);
  K.button('ch.fall', f.take(104), pn.y, 104, K.H, { cmd: 'follow.all', args: {}, label: 'ALL FOLLOW', icon: 'follow' });
  K.button('ch.fnone', f.take(104), pn.y, 104, K.H, { cmd: 'follow.none', args: {}, label: 'NONE FOLLOW', icon: 'del' });
  const off = fc.off.length, say = !fc.pitched.length ? 'NO PITCHED TRACKS' : off ? off + ' OF ' + fc.pitched.length + (off === 1 ? ' DOES NOT FOLLOW' : ' DO NOT FOLLOW') : 'ALL ' + fc.pitched.length + ' FOLLOW';
  K.elide('ch.fcount', f.x + 4, pn.y + 9, pn.x + pn.w - f.x - 4, say, off ? 'recDk' : 'g3', 'ui');
  const per = Math.max(1, Math.floor((pn.w + 2) / (CHIP_W + 2)));
  fc.pitched.forEach((t, k) => { const tr = s.tracks[t], fo = tr.follow || 'DEGREE', x = pn.x + (k % per) * (CHIP_W + 2), y = pn.y + K.ROW + Math.floor(k / per) * K.ROW;
    K.menuButton('ch.f' + t, x, y, CHIP_W, K.H, { cmd: 'menu.follow', icon: fo !== 'OFF' ? 'follow' : null, label: G.fit(tr.name, CHIP_W - (fo !== 'OFF' ? 26 : 8), 'small'), on: fo !== 'OFF', col: 'amber', ink: 'ink', inkOff: 'g6', font: 'small', menuW: 210,
      tip: tr.name + (fo !== 'OFF' ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(t) }); });
  if (more) { const y = pn.y + pn.h - K.H, tc = K.cols(pn.x, Math.min(pn.w, 330), ['1fr', 110], 6);
    K.pick('ch.tuning', tc[0][0], y, tc[0][1], K.H, Object.assign(C.bind('song.tuning', {}, { label: 'TUNING', lw: 50 }), { opts: V.tuningOpts(s.tuning), menuW: 160 }));
    K.button('ch.scl', tc[1][0], y, tc[1][1], K.H, { cmd: 'tuning.import', args: { where: 'song' }, label: 'LOAD SCALA', icon: null }); }
}

// ======================================================================= THE CIRCLE: the sequence on the circle of fifths
// The 24 triads round the circle of fifths, the majors outside and their relative minors inside, home at the top, the
// key's own chords lit and the scale's notes marked outside. The sequence is drawn on it in order: a numbered dot a
// chord, in the chord's colour, joined by arrows; round each dot an arc for its beats (a full ring is four bars), the
// number beside it. Click a triad to add it after the chord chosen; drag a dot to another triad; drag round a dot's
// ring, or wheel on it, for its beats in half bars; double-click a dot to take it out. HOME, the tab at the top, dragged
// to another triad moves the song's key there (song.modulate). One undo step each. V.chordMap.last: what was drawn.
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
const STACK = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1], [1, 1], [-1, 1]]; // (where a triad's dots go when it is played again)
/** @param {Rect} r @param {number} p */
V.chordMap = (r, p) => {
  const { x, y, w, h } = r, s = M.song, pr = s.progs[p], key = s.key || 0;
  const sc = M.SCALES[s.scale || 'MAJOR'] || [0, 2, 4, 5, 7, 9, 11], minorKey = sc.includes(3) && !sc.includes(4), tones = sc.map(d => mod(key + d, 12));
  const names = H.rootNames(s), path = H.pathOf(pr.chords, s), sel = U.chords.sel >= 0 && U.chords.sel < path.length ? U.chords.sel : -1;
  const playing = window.S88App.playingChord(p);
  const R = Math.floor(Math.min(w, h) / 2) - 18, cx = x + Math.floor(w / 2), cy = y + Math.floor(h / 2) + 6, top = minorKey ? mod(key + 3, 12) : key, ang = Math.PI / 6;
  const pt = (/** @type {number} */ i, /** @type {number} */ f) => [cx + Math.sin(i * ang) * R * f, cy - Math.cos(i * ang) * R * f];
  const arc = (/** @type {number} */ i, /** @type {number} */ f) => Array.from({ length: 7 }, (_, n) => pt(i + (n - 3) / 6, f));
  /** @type {{ pc: number, z: number, i: number, poly: number[][], c: number[], dot: number[] }[]} */
  const cells = [];
  for (let i = 0; i < 12; ++i) { const major = mod(top + 7 * i, 12);
    cells.push({ pc: major, z: 0, i, poly: arc(i, 1).concat(arc(i, 0.68).reverse()), c: pt(i, 0.9), dot: pt(i, 0.77) });
    cells.push({ pc: mod(major + 9, 12), z: 1, i, poly: arc(i, 0.68).concat(arc(i, 0.4).reverse()), c: pt(i, 0.615), dot: pt(i, 0.49) }); }
  const inKey = (/** @type {number} */ pc, /** @type {number} */ z) => [0, z ? 3 : 4, 7].every(d => tones.includes(mod(pc + d, 12)));
  const homeCell = /** @type {typeof cells[number]} */ (cells.find(q => q.pc === key && q.z === (minorKey ? 1 : 0)));
  const within = (/** @type {number[][]} */ poly, /** @type {number} */ mx, /** @type {number} */ my) => { let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > my) !== (b[1] > my) && mx < (b[0] - a[0]) * (my - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
    return inside; };
  const cellAt = (/** @type {number} */ mx, /** @type {number} */ my) => cells.find(q => within(q.poly, mx, my)) || null;
  const homing = K.drag && K.drag.h.id === 'ch.home' && K.drag.moved ? cellAt(K.mouse.x, K.mouse.y) : null;
  G.well(x, y, w, h, 'well');
  for (const q of cells) G.poly(q.poly, 'wellLine2', 1, true, q === homing ? 'amber' : inKey(q.pc, q.z) ? 'wellBar' : 'well');
  G.poly(homeCell.poly, 'amber', 2, true);
  // the scale's notes, marked outside the ring at their majors' places; the key in the middle
  for (let i = 0; i < 12; ++i) if (tones.includes(mod(top + 7 * i, 12))) { const m = pt(i, 1.045); G.disc(m[0], m[1], 2, 'wellHi'); }
  const kname = names[key] + (minorKey ? 'm' : '');
  mid('ch.m.key', cx, cy - 8, kname, 'amber', 'big');
  const sn = s.scale || 'MAJOR'; mid('ch.m.scale', cx, cy + 14, sn, 'wellText', 'ui');
  const hint = 'DRAG HOME', hw2 = G.tw(hint, 'small'); if (R * 0.8 > hw2) mid('ch.m.hint', cx, cy + 28, hint, 'wellDim', 'small');
  // the sequence: each chord's dot on its triad (a triad played again: side by side across it)
  /** @type {number[][]} */
  const pos = []; const stack = new Map();
  path.forEach(e => { const pc = mod(key + H.latticePc(e.at[0], e.at[1]), 12), z = e.at[2] ? 1 : 0, q = cells.find(c2 => c2.pc === pc && c2.z === z) || homeCell;
    const k = stack.get(q) || 0; stack.set(q, k + 1);
    const [u, v] = STACK[k % STACK.length], ta = q.i * ang, sp = q.z ? 15 : 20; // (u across the sector, v along its radius: out, then in)
    pos.push([Math.round(q.dot[0] + Math.cos(ta) * u * 22 + Math.sin(ta) * v * sp), Math.round(q.dot[1] + Math.sin(ta) * u * 22 - Math.cos(ta) * v * sp)]); });
  const stroke = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {Colour} */ col, /** @type {number} */ wd) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 30) return;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, p0 = [a[0] + ux * 14, a[1] + uy * 14], p1 = [b[0] - ux * 14, b[1] - uy * 14];
    G.line(Math.round(p0[0]), Math.round(p0[1]), Math.round(p1[0]), Math.round(p1[1]), col, wd);
    G.poly([[p1[0], p1[1]], [p1[0] - ux * 7 - uy * 4, p1[1] - uy * 7 + ux * 4], [p1[0] - ux * 7 + uy * 4, p1[1] - uy * 7 - ux * 4]], col, 1, true, col); };
  if (pos.length > 2) stroke(pos[pos.length - 1], pos[0], 'wellLine2', 1); // (round again)
  for (let i = 1; i < pos.length; ++i) stroke(pos[i - 1], pos[i], 'amber', 2);
  // the triads' names over the lines, the dots over them
  for (const q of cells) { const t = names[q.pc] + (q.z ? 'm' : ''); mid('ch.m.t' + t, q.c[0], Math.round(q.c[1]), t, q === homeCell ? 'amber' : inKey(q.pc, q.z) ? 'white' : 'wellText', 'ui'); }
  const RING = 12, TURN = 16; // (a full ring: four bars)
  pos.forEach((q, i) => { const ch = pr.chords[i], col = /** @type {Colour} */ ('t' + (i % 8)), f = Math.min(1, ch.beats / TURN), t = String(i + 1);
    G.ring(q[0], q[1], RING, 'wellLine2', 3);
    if (f > 0) G.ring(q[0], q[1], RING, col, 3, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI);
    if (i === playing) G.ring(q[0], q[1], RING + 3, 'plus', 2);
    G.disc(q[0], q[1], 8, 'ink'); G.disc(q[0], q[1], 7, col); if (i === sel) G.ring(q[0], q[1], 8, 'amber', 2);
    mid('ch.m.n' + i, q[0], q[1], t, 'ink', 'small');
    const bt = String(ch.beats); G.fill(q[0] + 9, q[1] + 8, G.tw(bt, 'small') + 3, 9, 'well'); K.label('ch.m.b' + i, q[0] + 10, q[1] + 12, G.tw(bt, 'small') + 1, bt, 'wellHi', 'small'); });
  V.chordMap.last = { cells, pos, home: [cx, cy - R - 9] }; // (what was drawn, for whoever asks: the tests)
  // by hand: a triad clicked adds it after the chord chosen
  const atOf = (/** @type {number} */ pc, /** @type {number} */ z) => { const a = H.latticeOf(pc - key); return [a[0], a[1], z]; };
  K.region(x, y, w, h, { id: 'ch.map', cursor: 'finger', cmds: ['chord.add'], tip: 'Click a chord to add it after the one chosen',
    down: (mx, my) => { const q = cellAt(mx, my); if (!q) return; const i = sel >= 0 ? sel : path.length - 1;
      C.exec('chord.add', { p, i, chord: H.chordAt({ at: atOf(q.pc, q.z), beats: 4 }, s) }); } });
  // each dot: its middle drags the chord to another triad, its ring sets its beats, a double-click takes it out
  pos.forEach((q, i) => {
    const ch = pr.chords[i], A = { p, i };
    K.region(q[0] - RING - 4, q[1] - RING - 4, 2 * RING + 8, 2 * RING + 8, { id: 'ch.dot' + i, float: true, cursor: 'hand', cmds: ['chord.select', 'prog.chords', 'chord.beats', 'chord.remove'],
      tip: letters(ch, s) + ', ' + ch.beats + ' beats. Drag it, or drag round its ring for beats',
      down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); d.dot = i; d.ring = Math.hypot(mx - q[0], my - q[1]) > 9; d.beats0 = ch.beats; d.a0 = Math.atan2(my - q[1], mx - q[0]); d.turn = 0;
        if (U.chords.sel !== i) C.exec('chord.select', A); },
      move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (!d.moved) return; const merge = { merge: 'drag:' + d.t0 };
        if (d.ring) { const a = Math.atan2(my - q[1], mx - q[0]); let da = a - /** @type {number} */ (d.a0); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; d.a0 = a; d.turn += da;
          const b = clamp(/** @type {number} */ (d.beats0) + 2 * Math.round(d.turn / (Math.PI / 4)), 1, 64); if (b !== s.progs[p].chords[i].beats) C.exec('chord.beats', Object.assign({ value: b }, A), merge); return; }
        const cq = cellAt(mx, my), now = s.progs[p].chords[i], e = H.place(now, s); if (!cq) return;
        if (mod(key + H.latticePc(e.at[0], e.at[1]), 12) === cq.pc && (e.at[2] ? 1 : 0) === cq.z) return;
        const ne = Object.assign({}, e, { at: atOf(cq.pc, cq.z) }); delete ne.q; delete ne.bass;
        /** @type {Chord} */ const nc = Object.assign(H.chordAt(ne, s), now.pedal ? { pedal: now.pedal } : {}, now.addBass ? { addBass: 1 } : {});
        C.exec('prog.chords', { p, chords: s.progs[p].chords.map((c2, k) => k === i ? nc : c2) }, merge); },
      wheel: dd => C.exec('chord.beats', Object.assign({ value: clamp(s.progs[p].chords[i].beats + 2 * dd, 1, 64) }, A)),
      dbl: (mx, my) => { if (Math.hypot(mx - q[0], my - q[1]) <= 10) C.exec('chord.remove', A); } });
  });
  // HOME: a tab at the top; dragged to another triad, the song's key goes there (on the other ring, to the other mode)
  const hx = cx, hy = cy - R - 9, tw = Math.ceil(G.tw('HOME', 'small')) + 10, drag = K.drag && K.drag.h.id === 'ch.home' && K.drag.moved;
  const tx = drag ? K.mouse.x : hx, ty = drag ? K.mouse.y : hy;
  G.fill(Math.round(tx - tw / 2), Math.round(ty - 6), tw, 12, 'amber'); mid('ch.m.home', tx, Math.round(ty), 'HOME', 'ink', 'small');
  K.region(Math.round(hx - tw / 2), hy - 7, tw, 14, { id: 'ch.home', float: true, cursor: 'hand', cmd: 'song.modulate', tip: 'Drag HOME to another chord to move the song\'s key there', down: () => {},
    up: (mx, my, d) => { if (!d || !d.moved) return; const q = cellAt(mx, my); if (!q || q === homeCell) return;
      const z = minorKey ? 1 : 0, to = q.z === z ? s.scale || 'MAJOR' : H.frameMove({ key: q.pc, scale: s.scale || 'MAJOR' }, 'PARALLEL').scale; C.exec('song.modulate', { key: q.pc, scale: to }); } });
};
// ======================================================================= the harmony cube (docs/CUBE.md part two)
// The 24 triads on their lattice [3, 4, 2] (X a circle of major thirds, Y of minor thirds, Z major or minor), drawn
// where they are (C at the corner), so the key's HOME sits on its own triad and a key change moves it. The sequence
// is a path over them: click a triad to add it after the chord chosen, drag a chord to another triad, double-click one
// to take it out; from the chord chosen, P, L, R and a fifth up or down are arrows to where each lands (a click adds
// it); drag HOME to another triad and the song modulates there, every chord and note going with it. Each one undo step
// the harmony cube as K.cube sees it, wherever it is drawn (CHORDS, CUBE's GALLERY, HELP): the 24 triads, the axes
// named, each place read as the chord there in song s (rel: a point drawn to the place it stands for)
/** @param {{ key?: number, scale?: string }} s @param {(pt: number[]) => number[]} rel @returns {CubeDesc} */
V.harmonyLook = (s, rel) => ({ dims: H.LATTICE, wrap: [true, true, false], axes: ['MAJOR 3RDS', 'MINOR 3RDS', 'KIND'], depthNames: ['MAJOR TRIADS', 'MINOR TRIADS'],
  view: 'frames', views: ['frames', 'torus', 'wire'], fmt: [v => String(Math.round(v / 128 * H.LATTICE[0]) % H.LATTICE[0]), v => String(Math.round(v / 128 * H.LATTICE[1]) % H.LATTICE[1]), v => v >= 64 ? 'MINOR' : 'MAJOR'], // (on the strip: steps of a major third, of a minor third; the triad's kind)
  read: (px, py, pz) => ({ label: H.name(H.chordAt({ at: rel([px, py, pz]), beats: 4 }, /** @type {any} */ (s)), /** @type {any} */ (s)) }) });
/** the harmony cube of sequence p as K.cube takes it (CHORDS draws it; LO-RES CHORDS draws it bare): its selected place
 * is the chord chosen (U.cubeSel[id]) @param {string} id @param {number} p @returns {CubeDesc} */
V.harmonyDesc = (id, p) => {
  const s = M.song, pr = s.progs[p], sc = M.SCALES[s.scale || 'MAJOR'] || [0, 2, 4, 5, 7, 9, 11], minor = sc.includes(3) && !sc.includes(4);
  const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n, home = H.latticeOf(s.key || 0);
  /** @param {number[]} at a place from home @returns {number[]} where it is drawn */
  const abs = at => H.placePoint([mod(at[0] + home[0], 3), mod(at[1] + home[1], 4), at[2] ? 1 : 0]);
  /** @param {number[]} pt a point drawn @returns {number[]} the place from home */
  const rel = pt => { const a = H.pointPlace(pt); return [mod(a[0] - home[0], 3), mod(a[1] - home[1], 4), a[2]]; };
  const path = H.pathOf(pr.chords, s), sel = U.chords.sel >= 0 && U.chords.sel < path.length ? U.chords.sel : -1;
  const ms = (/** @type {number} */ beats) => Math.round(beats * 60000 / Math.max(1, s.bpm || 120));
  const places = path.map(e => { const q = abs(e.at); return { x: q[0], y: q[1], z: q[2], time: ms(e.beats) }; });
  const put = (/** @type {HarmonyPlace[]} */ np, /** @type {string | undefined} */ m) => C.exec('prog.path', { p, path: np }, m ? { merge: m } : {});
  /** @type {CubePathEdit} */
  const pe = { cmds: ['prog.path', 'prog.path', 'chord.remove'],
    add: (at, pt) => { const np = path.slice(); np.splice(at, 0, { at: rel(pt), beats: 4 }); put(np); },
    move: (i, pt, m) => { const np = path.slice(), e = Object.assign({}, np[i], { at: rel(pt) }); delete e.q; delete e.bass; np[i] = e; put(np, m); },
    del: i => C.exec('chord.remove', { p, i }), select: i => { if (i >= 0 && i < pr.chords.length && i !== U.chords.sel) C.exec('chord.select', { p, i }); } };
  U.cubeSel[id] = sel; // (the chord chosen is the page's: the cube's selected place)
  const here = sel >= 0 ? path[sel] : null, WORDS = /** @type {Record<string, string>} */ ({ P: 'P', L: 'L', R: 'R', UP: '5TH UP', DOWN: '5TH DN' });
  const homeAt = abs([0, 0, minor ? 1 : 0]);
  // its point: a finger on the lattice, no value of the song's (U.chords.walk): dragged, it reads the triad under it; with
  // REC, the walk it makes is the sequence (prog.record), each triad held as long as it stayed there
  const wk = U.chords.walk && U.chords.walk.p === p ? U.chords.walk.at : (here ? abs(here.at) : homeAt);
  const wb = (/** @type {number} */ a) => { const put = (/** @type {number} */ v) => { const at = wk.slice(); at[a] = v; U.chords.walk = { p, at }; };
    return { get: () => wk[a], set: put, put, min: 0, max: 127, step: 1, cmd: 'prog.record', args: { p } }; };
  return Object.assign(V.harmonyLook(s, rel), { title: M.NOTE_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR'),
    marks: [{ name: 'HOME', at: homeAt, drop: { cmd: 'song.modulate', tip: 'Home is ' + M.NOTE_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR') + '. Drag it to another triad to move the song\'s key',
      to: pt => { const a = H.pointPlace(pt), key = H.latticePc(a[0], a[1]), z = a[2], to = z === (minor ? 1 : 0) ? s.scale || 'MAJOR' : H.frameMove({ key, scale: s.scale || 'MAJOR' }, 'PARALLEL').scale; C.exec('song.modulate', { key, scale: to }); } } }],
    moves: here ? H.MOVES.map(mv => ({ label: WORDS[mv], to: abs(H.move(here, mv).at), cmd: 'chord.walk', args: { p, i: sel, move: mv } })) : [],
    paths: [{ places, loop: 0 }], edit: 0, pathEdit: pe, point: [wb(0), wb(1), wb(2)],
    wander: { cmd: 'prog.wander', args: { p } }, record: { cmd: 'prog.record', args: { p } }, keep: { cmd: 'prog.keep', args: { p } }, lay: { k: -1 } }); // (lay: a path of the library dropped here is the sequence, prog.lay)
};
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {number} p */
V.harmonyCube = (id, x, y, w, h, p) => K.cube(id, x, y, w, h, V.harmonyDesc(id, p));
// Major and minor share one sector. The wheel stays fixed while the player
// looks around, so home, the selected chord and the comparison stay distinct.
V.fifths=({x,y,w,h},compact=false)=>{
  const s=M.song, {pairs,home,exact}=H.fifths(s), step=U.chords.fifth || 0, pair=pairs[step];
  const ch=s.progs[U.chords.p]?.chords[U.chords.sel], chord=ch && M.chordPcs(ch);
  const minor=chord?.tones.includes(3) && chord.tones.includes(7);
  const root=pairs.findIndex(p=>chord && (p.pc+(minor?9:0))%12===chord.root);
  const size=Math.min(h,compact?w-166:360), cx=x+Math.floor(size/2), cy=y+Math.floor(h/2);
  const radius=Math.floor(size/2)-(compact?2:9), angle=Math.PI/6;
  const point=(/** @type {number} */ i,/** @type {number} */ f)=>[Math.round(cx+Math.sin(i*angle)*radius*f),Math.round(cy-Math.cos(i*angle)*radius*f)];
  const centre=(/** @type {number[]} */ pt,/** @type {string} */ text,/** @type {Colour} */ ink,/** @type {FontName} */ font)=>
    G.text(Math.round(pt[0]-G.tw(text,font)/2),pt[1],text,ink,font);
  G.well(x,y,w,h,'well');
  for (let i=0;i<12;i++) {
    const arc=(/** @type {number} */ f)=>Array.from({length:7},(_,n)=>point(i+(n-3)/6,f));
    const ink=i===step?'white':i===0?'ink':'wellText';
    const col=i===step?'select':i===0?'amber':i===1 || i===11?'wellLine2':'wellBar';
    const shape=arc(1).concat(arc(compact ? .46 : .39).reverse());
    G.poly(shape,'well',1,true,col);
    if (!i) G.poly(arc(.98),'amber',compact?2:3);
    const outer=point(i,compact ? .78 : .83), inner=point(i,.54);
    centre(outer,pairs[i].major,ink,compact?'small':'ui');
    if (!compact) centre(inner,pairs[i].minor,ink,'ui');
    if ((compact && minor ? (root+9)%12 : root)===i) {
      const [u,v]=!compact && minor?inner:outer;
      G.fill(u-(compact?5:10),v+(compact?4:8),compact?10:20,2,i===0 && step!==0?'ink':'amber');
    }
  }
  centre([cx,cy-(compact?6:9)],pair.major,'white','ui');
  centre([cx,cy+(compact?6:9)],pair.minor,'amber',compact?'small':'ui');
  const inspect=(/** @type {number} */ mx,/** @type {number} */ my)=>{
    const d=Math.hypot(mx-cx,my-cy);
    if (d>radius+1) return;
    const next=d<radius*(compact ? .46 : .39)?0:(12+Math.round(Math.atan2(mx-cx,cy-my)/angle))%12;
    if (next!==(U.chords.fifth || 0)) C.exec('chords.inspect',{step:next});
  };
  K.region(cx-radius,cy-radius,2*radius,2*radius,{id:'ch.wheel',cursor:'finger',cmd:'chords.inspect',
    tip:'Drag clockwise by fifths. The centre brings you home.',down:inspect,move:inspect});
  const left=x+size+(compact?3:18), width=x+w-left-(compact?4:16);
  const line=(/** @type {string} */ id,/** @type {number} */ at,/** @type {string} */ text,/** @type {Colour} */ ink='white',/** @type {FontName} */ font='ui')=>
    K.elide('ch.f.'+id,left,y+at,width,text,ink,compact?'small':font);
  const shared=pairs[0].pitches.filter(pc=>pair.pitches.includes(pc));
  const missing=pairs[0].notes.filter((_,i)=>!shared.includes(pairs[0].pitches[i]));
  const added=pair.notes.filter((_,i)=>!shared.includes(pair.pitches[i]));
  const sig=Math.abs(pair.signature);
  const sign=sig?sig+(pair.signature>0?' SHARP':' FLAT')+(sig>1?'S':''):'NO SHARPS OR FLATS';
  const reference=exact?home:home+'   REF '+pairs[0].major+' MAJOR';
  const title=pair.major+' MAJOR   /   '+pair.minor.slice(0,-1)+' MINOR';
  const status=chord?'CHORD ROOT   '+(minor?pairs[root].minor.slice(0,-1):pairs[root].major)+'    '+H.name(ch,s):'SELECT A CHORD TO MARK ITS ROOT';
  const prev=pairs[(step+11)%12], next=pairs[(step+1)%12];
  if (compact) {
    line('home',8,reference,'amber');
    line('title',21,title);
    line('sig',33,sign,'wellText');
    line('notes',46,pair.notes.join(' '));
    line('change',59,step?shared.length+' COMMON   + '+added.join(' '):'CLOCKWISE BY FIFTHS','wellText');
    line('chord',72,status,'amber');
  } else {
    const dy=Math.floor((h-42)/10);
    line('home',dy,'SONG     '+reference,'amber');
    line('title',dy*2,title);
    line('sig',dy*3,sign,'wellText');
    const pitchWidth=Math.floor(width/7);
    for (let i=0;i<7;i++) {
      const xx=left+pitchWidth*i, changed=added.includes(pair.notes[i]);
      G.fill(xx,y+dy*4-10,pitchWidth-3,21,changed?'amber':'wellLine2');
      centre([xx+pitchWidth/2-2,y+dy*4],pair.notes[i],changed?'ink':'white','ui');
    }
    line('minor',dy*5,pair.minor+'     '+pair.notes.slice(5).concat(pair.notes.slice(0,5)).join('  '),'wellText');
    line('change',dy*6.4,step?shared.length+' NOTES IN COMMON WITH '+pairs[0].major+' MAJOR':'THESE TWO KEYS SHARE ALL SEVEN NOTES');
    line('diff',dy*7.4,step?'OUT   '+missing.join(' ')+'      IN   '+added.join(' '):'Move one place clockwise. Only one note changes.','wellText');
    const tones=chord?[chord.bass,...chord.tones.map(t=>(chord.root+t)%12)]:[];
    const outside=[...new Set(tones)].filter(pc=>!pair.pitches.includes(pc)).map(pc=>pairs.find(p=>p.pc===pc)?.major);
    const fit=chord?(outside.length?'   OUTSIDE   '+outside.join(' '):'   ALL TONES IN SCALE'):'';
    line('chord',dy*9,status+fit,'amber');
    // a key change: the song's frame moved, every chord and note written in the key with it (one undo each)
    const kw=Math.floor((width-72)/4);
    K.label('ch.f.keyl',left,y+dy*10,70,'MOVE THE SONG','wellText','small');
    ['DOWN','UP','RELATIVE','PARALLEL'].forEach((mv,j)=>K.button('ch.f.key'+j,left+72+j*kw,y+dy*10-9,kw-3,18,{cmd:'song.modulate',args:{move:mv},
      label:['FIFTH DOWN','FIFTH UP','RELATIVE','PARALLEL'][j],icon:null,font:'small'}));
  }
  const row=compact?26:K.H, by=y+h-row-4, gap=3, bw=Math.floor((width-2*gap)/3);
  [prev,pairs[0],next].forEach((q,j)=>{
    const target=j===1?0:(step+(j===0?11:1))%12;
    K.button('ch.f.nav'+j,left+j*(bw+gap),by,bw,row,{cmd:'chords.inspect',args:{step:target},
      label:j===1?'HOME':q.major+' / '+q.minor,icon:j===1 || compact?null:j===0?'left':'right',font:compact?'small':'ui',
      tip:j===1?'Return to '+home:'Inspect '+q.major+' major and '+q.minor.slice(0,-1)+' minor'});
  });
};
})();
