// STELLATE 88 page: CHORDS, and the chord lane on ARRANGE. A song has many chord sequences (song.progs); each scene
// picks one (scene.prog; none: the first). On ARRANGE the lane shows each section's chords as blocks: click one to
// edit it under the lane (degree or root, quality, inversion, bass; it plays as you change it; what usually comes
// next), drag its right edge to change its length (in beats), drag it to move it; + adds after; duplicate, delete,
// transpose the sequence, and a menu per section picks its scene's sequence or makes a new one. The CHORDS page opens
// one sequence full width: its chords, a keyboard showing their notes and how the voices move, and a library of named
// sequences. Every action is a command; every edit is ops. The engine reads the first sequence as the one-line chord
// track (song.prog) until it reads sequences itself.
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
/** @param {number} x @param {number} y @param {number} w @param {boolean} [walked] the harmony cube is shown: its arrows walk the lattice, not a row here @returns {number} */
V.chordEditor = (x, y, w, walked) => {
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
  const g = K.flow(x, y + 22, 3), walkW = walked ? 0 : 44 + H.MOVES.length * 27;
  K.label('ch.nxt', g.take(70), y + 31, 68, 'NEXT:', 'g4', 'small');
  H.suggest(ch, s).slice(0, 6).forEach((sg, k) => { const nm = H.name(sg, s), bw = Math.ceil(G.tw(nm, 'ui')) + 12; if (g.x + bw > x + w - walkW) return; K.button('ch.sg' + k, g.take(bw), y + 22, bw, 18, { cmd: 'chord.suggest', args: Object.assign({ chord: sg }, A), label: nm, icon: null, tip: 'Add ' + nm + ' after this one' }); });
  if (walked) return 48;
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
/** @param {Rect} r */
function draw(r) {
  const s = M.song, progs = s.progs; U.chords.p = clamp(U.chords.p, 0, progs.length - 1);
  const p = U.chords.p, pr = progs[p], lattice = !!U.chords.lattice, circle = !lattice && !!U.chords.circle, map = lattice || circle ? '' : U.chords.map || '', view = lattice ? 0 : circle ? 2 : map === 'circle' ? 3 : map === 'tonnetz' ? 4 : 1;
  // the views: the sequence drawn in order on the circle of fifths or on the Tonnetz, how the voices move, the harmony
  // cube, the keys side by side. The sequence's own actions; DELETE, the sixth, under MORE
  const c = V.header(r, 'CHORDS', 'chord', {
    views: /** @type {[string, number, string][]} */ ([['ch.circle', 3, 'CIRCLE'], ['ch.tonnetz', 4, 'TONNETZ'], ['ch.voices', 1, 'VOICES'], ['ch.cube', 0, 'CUBE'], ['ch.fifths', 2, 'KEYS']]).map(([id, v, label]) => ({ id, cmd: 'chords.view', args: { v }, label, icon: null, on: view === v })),
    actions: /** @type {[string, string, CommandArgs][]} */ ([['ch.new', 'prog.new', {}], ['ch.pdup', 'prog.dup', { p }], ['ch.ren', 'prog.rename', { p }], ['ch.ptdn', 'prog.transpose', { p, d: -1 }], ['ch.ptup', 'prog.transpose', { p, d: 1 }], ['ch.pdel', 'prog.remove', { p }]]).map(([id, cmd, args]) => ({ id, cmd, args, label: '' })) });
  K.pick('ch.pick', c.hx, r.y + 4, Math.min(220, c.hw), K.H, Object.assign(C.bind('chords.pick'), { opts: progs.map(q => /** @type {string} */ (q.name)), label: undefined, short: (/** @type {number} */ v) => String(progs[v].name).slice(0, 10) }));
  // the library, on the left
  const lw = 190, lx = c.x + 6;
  K.label('ch.libl', lx, c.y + 6, lw, 'START FROM', 'g4', 'small');
  const lib = V.chordLib(s);
  const pth = !lattice ? 0 : window.S88App.pathLib().length ? 92 : 48; // (the cube's view: the song's PATHS under the library, to drop one on the cube; none yet, one line, as MOD's)
  K.list('ch.lib', lx, c.y + 14, lw, c.h - 20 - (pth ? pth + 8 : 0), { n: lib.length, rowH: 30, cmd: 'prog.library',
    draw: (i, x, y, w, h, hv, sel) => { const L = lib[i];
      if (L.head) { G.fill(x, y, w, h, 'g4'); K.elide('ch.lh' + i, x + 6, y + h / 2, w - 12, L.head, 'white', 'ui'); return; }
      const Q = /** @type {ChordLibSeq} */ (L); // (not a caption)
      K.elide('ch.ln' + i, x + 6, y + 10, w - 12, Q.name, sel ? 'white' : 'ink'); K.elide('ch.lt' + i, x + 6, y + 22, w - 12, Q.text, sel ? 'white' : 'g5', 'small'); },
    click: i => { if (!lib[i].head) C.exec('prog.library', { lib: i }); }, tip: i => lib[i].head ? lib[i].tip : C.tipOf('prog.library', { lib: i }) });
  if (pth) K.paths('ch.paths', lx, c.y + c.h - 6 - pth, lw, pth, { col: 'amber', tools: false, drop: (i, dest) => { if (dest && dest.k === -1) C.exec('prog.lay', { p, i }); } });
  // the sequence, a panel: its chords as blocks, as long as their beats; the chord chosen; who follows. The song's
  // tuning, set once a song, under MORE.
  const ex = lx + lw + 10, ew = c.x + c.w - 6 - ex, total = Math.max(16, pr.chords.reduce((a, q) => a + q.beats, 0));
  const used = s.scenes.filter(sc => (sc.prog || progs[0].id) === pr.id).map(sc => sc.name), more = K.isMore('chords.tuning');
  const editing = U.chords.sel >= 0 && !!pr.chords[U.chords.sel], bh = 40, ph = 30 + bh + 8 + (editing ? 54 : 0) + K.H + (more ? K.ROW : 0);
  const title = G.fit(pr.name + ' · ' + pr.chords.length + ' CHORDS · ' + Math.round(pr.chords.reduce((a, q) => a + q.beats, 0) / 4 * 10) / 10 + ' BARS · ' + (used.length ? 'PLAYED BY ' + used.join(', ') : 'NO SCENE PLAYS IT'), ew - 96, 'ui');
  const pn = K.panel(ex, c.y, ew, ph, title, { icon: 'chord', right: 64 });
  K.more('chords.tuning', ex + ew - 60, c.y + 2, 54, { tip: 'The song\'s tuning, and a Scala file for it' });
  let y = pn.y;
  const by = y, gw = pn.w - 86, bw = gw / total * 4, playing = window.S88App.playingChord(p);
  addButton('ch.addend', pn.x + pn.w - 80, by + 8, p, pr.chords.length - 1, true);
  G.well(pn.x, by, gw, bh, 'well2');
  let beat = 0; const blocks = /** @type {{ k?: number, p: number, i: number, x0: number, ww: number, first: boolean }[]} */ ([]);
  pr.chords.forEach((ch, i) => { const x0 = pn.x + beat * bw / 4, ww = ch.beats * bw / 4, sel = U.chords.sel === i; G.fill(x0 + 1, by + 2, ww - 2, bh - 4, sel ? 'select' : i % 2 ? 'wellLine2' : 'wellBar'); G.fill(x0, by + 2, 1, bh - 4, 'amber'); G.fill(x0 + ww - 3, by + 8, 2, bh - 16, 'wellText');
    if (playing === i) G.fill(x0 + 1, by + bh - 6, Math.max(1, ww - 2), 4, 'plus');
    K.elide('ch.b' + i, x0 + 4, by + bh / 2, ww - 8, H.name(ch, s), sel ? 'white' : 'wellHi', 'ui'); blocks.push({ p, i, x0, ww, first: true }); beat += ch.beats; });
  const at = (/** @type {number} */ mx) => blocks.find(b => mx >= b.x0 && mx < b.x0 + b.ww);
  K.region(pn.x, by, gw, bh, { id: 'ch.blocks', cursor: 'finger', cmds: ['chord.select', 'chord.beats', 'chord.move'], tip: 'Click a chord to edit it',
    down: mx => { const b = at(mx), d = /** @type {KitDrag} */ (K.drag); if (!b) return; C.exec('chord.select', { p, i: b.i }); d.b = b; d.mode = mx > b.x0 + b.ww - 6 ? 'len' : 'move'; d.beats0 = pr.chords[b.i].beats; },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (!d.b || !d.moved) return; const merge = { merge: 'drag:' + d.t0 }; if (d.mode === 'len') C.exec('chord.beats', { p, i: d.b.i, beats: d.beats0 + Math.round((mx - d.x0) / (bw / 4)) }, merge); else { const t = at(mx); if (t && t.i !== d.b.i) { C.exec('chord.move', { p, i: d.b.i, to: t.i }, merge); d.b = Object.assign({}, d.b, { i: t.i }); } } } });
  y += bh + 8;
  if (editing) y += V.chordEditor(pn.x + 2, y + 2, pn.w - 4, lattice || !!map) + 6;
  // who follows the chords: a chip a pitched track (amber: the chords move it), and the way to make them all follow
  { const pitched = s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0), un = V.unfollowing(s);
    K.label('ch.fl', pn.x, y + 9, 56, 'FOLLOW', un.length === pitched.length ? 'recDk' : 'g3', 'small');
    const bwid = un.length ? 168 : 0, cw = Math.min(70, Math.floor((pn.w - 60 - bwid - 6) / Math.max(1, pitched.length)) - 2);
    pitched.forEach((t, k) => { const tr = s.tracks[t], fo = tr.follow || 'DEGREE';
      K.menuButton('ch.f' + t, pn.x + 58 + k * (cw + 2), y, cw, K.H, { cmd: 'menu.follow', icon: null, label: G.fit(tr.name, cw - 8, 'small'), on: fo !== 'OFF', col: 'amber', ink: 'ink', inkOff: 'g6', font: 'small', menuW: 210,
        tip: tr.name + (fo !== 'OFF' ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(t) }); });
    if (un.length) K.button('ch.adopt', pn.x + pn.w - bwid, y, bwid, K.H, { cmd: 'follow.adopt', args: {}, icon: 'chord', face: 'amber', font: 'small', label: 'MAKE THEM FOLLOW' });
    y += K.ROW; }
  if (more) { const tc = K.cols(pn.x, Math.min(pn.w, 330), ['1fr', 110], 6);
    K.pick('ch.tuning', tc[0][0], y, tc[0][1], K.H, Object.assign(C.bind('song.tuning', {}, { label: 'TUNING', lw: 50 }), { opts: V.tuningOpts(s.tuning), menuW: 160 }));
    K.button('ch.scl', tc[1][0], y, tc[1][1], K.H, { cmd: 'tuning.import', args: { where: 'song' }, label: 'LOAD SCALA', icon: null }); }
  K.panels.push({ stop: true, at: K.hits.length }); // (the keyboard under it is no panel's)
  y = c.y + ph + 8;
  // the keyboard: each chord's notes, voice-led, and how the voices move from one to the next
  const selected = pr.chords[U.chords.sel];
  if (selected) {
    const fit=window.S88App.chordFit(s,selected), notes=window.S88App.chordVoicing(s,selected,fit.tones);
    G.fill(ex, y + 2, 10, 11, 'amber');
    G.frame(ex + 2, y + 4, 6, 7, 'ink');
    K.label('ch.rootName', ex + 13, y + 8, 74, 'ROOT ' + (fit.tones[0]?.name || '?'), 'ink', 'small');
    G.fill(ex + 85, y + 2, 10, 11, 'select');
    G.fill(ex + 88, y + 6, 4, 4, 'white');
    K.elide('ch.voicing', ex + 100, y + 8, ew - 100, 'LOW TO HIGH   ' + notes.join('  ') + '      ' + fit.detail, 'ink', 'small');
    y += 18;
  }
  const ky = y, kh = c.y + c.h - 6 - ky, lo = 36, hi = 84, rows = hi - lo, rh = kh / rows, kw = 22;
  if (circle) { V.fifths({x:ex,y:ky,w:ew,h:kh}); return; }
  if (map) { V.chordMap(map, { x: ex, y: ky, w: ew, h: kh }, p); return; }
  if (lattice) { V.harmonyCube('ch.cube', ex, ky, ew, kh, p); return; }
  G.well(ex, ky, ew, kh, 'well');
  for (let n = lo; n < hi; ++n) { const yy = ky + kh - (n - lo + 1) * rh, blk = [1, 3, 6, 8, 10].includes(n % 12); G.fill(ex, yy, kw, rh, blk ? 'g2' : 'g12'); if (n % 12 === 0) { G.fill(ex + kw, yy + rh - 1, ew - kw, 1, 'wellLine2'); K.label('ch.k' + n, ex + 2, yy + rh / 2, kw - 3, 'C' + (n / 12 - 1), blk ? 'white' : 'ink', 'small'); } }
  const voiced = H.voiceLead(pr.chords, s); let b2 = 0, /** @type {{ ns: number[], x1: number } | null} */ prev = null;
  pr.chords.forEach((ch, i) => {
    const x0 = ex + kw + b2 * (ew - kw) / Math.max(1, total), ww = ch.beats * (ew - kw) / Math.max(1, total), ns = voiced[i];
    ns.forEach(n => { if (n < lo || n >= hi) return; const yy = Math.round(ky + kh - (n - lo + 1) * rh); G.fill(Math.round(x0 + 2), yy, Math.max(2, Math.round(ww - 4)), Math.max(2, Math.round(rh - 1)), U.chords.sel === i ? 'select' : 't' + (i % 8)); });
    const pv = prev; if (pv) ns.forEach((n, k) => { const m = pv.ns[Math.min(k, pv.ns.length - 1)]; if (n === m || n < lo || n >= hi || m < lo || m >= hi) return; G.line(Math.round(pv.x1 - 2), Math.round(ky + kh - (m - lo + 0.5) * rh), Math.round(x0 + 2), Math.round(ky + kh - (n - lo + 0.5) * rh), 'wellText', 1); });
    prev = { ns, x1: x0 + ww }; b2 += ch.beats;
  });
  K.region(ex, ky, ew, kh, { id: 'ch.keys', tip: 'The voicing of each chord' });
}
// ======================================================================= THE CUBE: the harmony cube (docs/CUBE.md part two)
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
// ======================================================================= THE MAPS: the circle of fifths and the Tonnetz
// The same 24 triads as the cube, laid flat, and the sequence drawn over them in order: a numbered dot a chord, a line
// from each to the next. CIRCLE: the keys round the circle of fifths, major outside and its relative minor inside,
// home at the top, the key's own chords lit, so a sequence in a key is a short walk about the top. TONNETZ: the notes
// on a lattice (a fifth to the right, a major third up to the right), each triangle a triad (point up major, point
// down minor), so a step to a neighbour keeps two notes. Click a triad to add it after the chord chosen, drag a
// number to another triad to change that chord, double-click a number to take it out. One undo step each.
/** @param {string} kind 'circle' or 'tonnetz' @param {Rect} r @param {number} p */
let pressed = -1; // (the number last pressed on a map)
V.chordMap = (kind, r, p) => {
  const { x, y, w, h } = r, s = M.song, pr = s.progs[p], key = s.key || 0, mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
  const sc = M.SCALES[s.scale || 'MAJOR'] || [0, 2, 4, 5, 7, 9, 11], minorKey = sc.includes(3) && !sc.includes(4), tones = sc.map(d => mod(key + d, 12));
  const names = H.rootNames(s), path = H.pathOf(pr.chords, s), sel = U.chords.sel >= 0 && U.chords.sel < path.length ? U.chords.sel : -1;
  const pcOf = (/** @type {HarmonyPlace} */ e) => mod(key + H.latticePc(e.at[0], e.at[1]), 12);
  const atOf = (/** @type {number} */ pc, /** @type {number} */ z) => { const a = H.latticeOf(pc - key); return [a[0], a[1], z]; };
  const inKey = (/** @type {number} */ pc, /** @type {number} */ z) => [0, z ? 3 : 4, 7].every(d => tones.includes(mod(pc + d, 12)));
  /** @type {{ pc: number, z: number, poly: number[][], c: number[] }[]} */
  const cells = [], circle = kind !== 'tonnetz';
  /** @type {{ pc: number, at: number[] }[]} */
  const nodes = [];
  G.well(x, y, w, h, 'well');
  let side = 0; // (the circle leaves a column on its right for the key)
  if (circle) {
    const R = Math.floor(Math.min(h - 12, w - 240) / 2), cx = x + 12 + R, cy = y + Math.floor(h / 2), top = minorKey ? mod(key + 3, 12) : key, ang = Math.PI / 6;
    const pt = (/** @type {number} */ i, /** @type {number} */ f) => [cx + Math.sin(i * ang) * R * f, cy - Math.cos(i * ang) * R * f];
    const arc = (/** @type {number} */ i, /** @type {number} */ f) => Array.from({ length: 7 }, (_, n) => pt(i + (n - 3) / 6, f));
    for (let i = 0; i < 12; ++i) { const major = mod(top + 7 * i, 12);
      cells.push({ pc: major, z: 0, poly: arc(i, 1).concat(arc(i, 0.7).reverse()), c: pt(i, 0.85) });
      cells.push({ pc: mod(major + 9, 12), z: 1, poly: arc(i, 0.7).concat(arc(i, 0.4).reverse()), c: pt(i, 0.55) }); }
    side = cx + R + 18;
  } else {
    const dx = Math.max(36, Math.min(96, Math.floor((h - 24) / (4 * 0.866)))), dy = dx * 0.866, ox = x + w / 2 - dx / 2, oy = y + h / 2 + dy / 3;
    const node = (/** @type {number} */ i, /** @type {number} */ j) => [Math.round(ox + (i + j / 2) * dx), Math.round(oy - j * dy)];
    const inside = (/** @type {number[]} */ q) => q[0] >= x + 10 && q[0] <= x + w - 10 && q[1] >= y + 10 && q[1] <= y + h - 10;
    const span = Math.ceil(w / dx) + 2, seen = new Set();
    for (let j = -3; j <= 3; ++j) for (let i = -span; i <= span; ++i) {
      const a = node(i, j), b = node(i + 1, j), up = node(i, j + 1), dn = node(i + 1, j - 1), root = mod(key + 7 * i + 4 * j, 12);
      /** @type {[number, number[][]][]} */
      const both = [[0, [a, b, up]], [1, [a, b, dn]]];
      for (const [z, tri] of both) { if (!tri.every(inside)) continue;
        cells.push({ pc: root, z, poly: tri, c: [(tri[0][0] + tri[1][0] + tri[2][0]) / 3, (tri[0][1] + tri[1][1] + tri[2][1]) / 3] });
        tri.forEach((q, k) => { const id = q[0] + ':' + q[1]; if (seen.has(id)) return; seen.add(id); nodes.push({ pc: mod(root + [0, 7, z ? 3 : 4][k], 12), at: q }); }); } }
  }
  // the triads: the key's own lit, home marked; then the notes they share (the Tonnetz's corners)
  const homes = cells.filter(q => q.pc === key && q.z === (minorKey ? 1 : 0)), centre = [x + w / 2, y + h / 2], far = (/** @type {{ c: number[] }} */ q) => Math.hypot(q.c[0] - centre[0], q.c[1] - centre[1]);
  const homeCell = homes.sort((q1, q2) => far(q1) - far(q2))[0]; // (the Tonnetz shows home more than once: the one nearest the middle is marked, and the sequence starts from it)
  for (const q of cells) { const home = q === homeCell, lit = inKey(q.pc, q.z);
    G.poly(q.poly, home ? 'amber' : 'wellLine2', 1, true, lit ? 'wellBar' : 'well'); }
  const named = () => { for (const q of cells) { const home = q === homeCell, lit = inKey(q.pc, q.z);
    if (circle || q.poly[1][0] - q.poly[0][0] >= 56) { const t = names[q.pc] + (q.z ? 'm' : ''), f = circle ? 'ui' : 'small'; G.text(Math.round(q.c[0] - G.tw(t, f) / 2), Math.round(q.c[1]), t, home ? 'amber' : lit ? 'white' : 'wellText', f); } } };
  for (const n of nodes) { const t = names[n.pc]; G.disc(n.at[0], n.at[1], 8, 'well'); G.ring(n.at[0], n.at[1], 8, tones.includes(n.pc) ? 'wellHi' : 'wellLine2', 1); G.text(Math.round(n.at[0] - G.tw(t, 'small') / 2), n.at[1], t, tones.includes(n.pc) ? 'white' : 'wellText', 'small'); }
  // the sequence: each chord on its triad (the Tonnetz shows a triad more than once: the one nearest the chord before)
  /** @type {number[][]} */
  const pos = []; const mid = [x + w / 2, y + h / 2], stack = new Map();
  path.forEach((e, i) => { const pc = pcOf(e), z = e.at[2] ? 1 : 0, near = i ? pos[i - 1] : homeCell ? homeCell.c : mid; let best = null, bd = Infinity;
    for (const q of cells) if (q.pc === pc && q.z === z) { const d = Math.hypot(q.c[0] - near[0], q.c[1] - near[1]); if (d < bd) { bd = d; best = q; } }
    if (!best) { pos.push(near.slice()); return; }
    const k = stack.get(best) || 0; stack.set(best, k + 1); // (a triad played again: its numbers side by side, under its name)
    pos.push([Math.round(best.c[0] + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 15 : 0)), Math.round(best.c[1] + (circle ? 13 : 12))]); });
  const stroke = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {Colour} */ col, /** @type {number} */ wd) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 18) return;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, p0 = [a[0] + ux * 8, a[1] + uy * 8], p1 = [b[0] - ux * 9, b[1] - uy * 9];
    G.line(Math.round(p0[0]), Math.round(p0[1]), Math.round(p1[0]), Math.round(p1[1]), col, wd);
    G.poly([[p1[0], p1[1]], [p1[0] - ux * 7 - uy * 4, p1[1] - uy * 7 + ux * 4], [p1[0] - ux * 7 + uy * 4, p1[1] - uy * 7 - ux * 4]], col, 1, true, col); };
  if (pos.length > 2) stroke(pos[pos.length - 1], pos[0], 'wellLine2', 1); // (round again)
  for (let i = 1; i < pos.length; ++i) stroke(pos[i - 1], pos[i], 'amber', 2);
  named(); // (the names over the lines, the numbers over both)
  pos.forEach((q, i) => { const t = String(i + 1), on = i === sel; G.disc(q[0], q[1], 8, 'ink'); G.disc(q[0], q[1], 7, on ? 'select' : /** @type {Colour} */ ('t' + (i % 8))); G.text(Math.round(q[0] - G.tw(t, 'small') / 2), q[1], t, on ? 'white' : 'ink', 'small'); });
  V.chordMap.last = { kind, cells, pos }; // (what was drawn, for whoever asks: the tests)
  // by hand
  const within = (/** @type {number[][]} */ poly, /** @type {number} */ mx, /** @type {number} */ my) => { let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > my) !== (b[1] > my) && mx < (b[0] - a[0]) * (my - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
    return inside; };
  const cellAt = (/** @type {number} */ mx, /** @type {number} */ my) => cells.find(q => within(q.poly, mx, my)) || null;
  const dotAt = (/** @type {number} */ mx, /** @type {number} */ my) => { for (let i = pos.length - 1; i >= 0; --i) if (Math.hypot(mx - pos[i][0], my - pos[i][1]) <= 9) return i; return -1; };
  const put = (/** @type {HarmonyPlace[]} */ np, /** @type {string} */ m = '') => C.exec('prog.path', { p, path: np }, m ? { merge: m } : {});
  // (two quick clicks on two triads are two chords, not a double-click: only the number pressed twice goes)
  const press = (/** @type {number} */ mx, /** @type {number} */ my) => { const d = /** @type {KitDrag} */ (K.drag || {}), i = dotAt(mx, my); d.dot = -1; pressed = i;
      if (i >= 0) { if (i !== U.chords.sel) C.exec('chord.select', { p, i }); d.dot = i; return; }
      const q = cellAt(mx, my); if (!q) return;
      const at = sel >= 0 ? sel + 1 : path.length, np = path.slice(); np.splice(at, 0, { at: atOf(q.pc, q.z), beats: 4 }); put(np);
      C.exec('chord.select', { p, i: at }); };
  K.region(x, y, side ? side - x - 6 : w, h, { id: 'ch.map', cursor: 'finger', cmds: ['prog.path', 'chord.select', 'chord.remove'],
    tip: 'Click a triad to add it after the chosen chord. Drag a number to move it',
    down: press,
    move: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); if (d.dot == null || d.dot < 0 || !d.moved || !path[d.dot]) return;
      const q = cellAt(mx, my), e = path[d.dot]; if (!q || (pcOf(e) === q.pc && (e.at[2] ? 1 : 0) === q.z)) return;
      const np = path.slice(), ne = Object.assign({}, e, { at: atOf(q.pc, q.z) }); delete ne.q; delete ne.bass; np[d.dot] = ne; put(np, 'drag:' + d.t0); },
    dbl: (mx, my) => { const i = dotAt(mx, my); if (i >= 0 && i === pressed) C.exec('chord.remove', { p, i }); else press(mx, my); } });
  if (!side) return;
  // beside the circle: the key, the chords in order as the song names them, and the key's moves
  const lw = x + w - side - 10; let ly = y + 14;
  K.elide('ch.m.key', side, ly, lw, names[key] + ' ' + (s.scale || 'MAJOR') + '   HOME AT THE TOP', 'amber', 'ui'); ly += 16;
  K.elide('ch.m.how', side, ly, lw, 'MAJOR OUTSIDE, MINOR INSIDE. THE KEY\'S OWN CHORDS ARE LIT.', 'wellText', 'small'); ly += 18;
  const rowH = 15, rows = Math.max(1, Math.floor((y + h - 44 - ly) / rowH)), colsN = Math.max(1, Math.ceil(path.length / rows)), cw = Math.floor(lw / colsN);
  pr.chords.forEach((ch, i) => { if (i >= rows * colsN || cw < 44) return; const qx = side + Math.floor(i / rows) * cw, qy = ly + (i % rows) * rowH + 6, on = i === sel;
    G.disc(qx + 6, qy, 5, on ? 'select' : /** @type {Colour} */ ('t' + (i % 8)));
    K.elide('ch.m.c' + i, qx + 16, qy, cw - 20, (i + 1) + '  ' + H.name(ch, s) + (ch.deg ? '   ' + ch.deg : ''), on ? 'white' : 'wellHi', 'small'); });
  const kw = Math.floor((lw - 3 * 3) / 4), by = y + h - 28;
  K.label('ch.m.keyl', side, by - 10, lw, 'MOVE THE SONG', 'wellText', 'small');
  ['DOWN', 'UP', 'RELATIVE', 'PARALLEL'].forEach((mv, j) => K.button('ch.m.mv' + j, side + j * (kw + 3), by, kw, 18, { cmd: 'song.modulate', args: { move: mv }, label: ['5TH DOWN', '5TH UP', 'RELATIVE', 'PARALLEL'][j], icon: null, font: 'small' }));
};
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
