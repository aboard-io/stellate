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

// ======================================================================= the editor of one chord: a strip
/** @param {number} x @param {number} y @param {number} w @returns {number} */
V.chordEditor = (x, y, w) => {
  const s = M.song, p = U.chords.p, pr = s.progs[p], i = U.chords.sel, ch = pr && pr.chords[i];
  if (!ch) return 0;
  const A = { p, i }, f = K.flow(x, y, 4);
  G.fill(x - 2, y - 2, w + 4, 46, 'g12'); G.frame(x - 2, y - 2, w + 4, 46, 'g6');
  K.label('ch.name', f.take(76), y + 9, 74, H.name(ch, s), 'ink', 'head');
  K.pick('ch.deg', f.take(76), y, 76, 18, C.bind('chord.deg', A));
  if (ch.root) K.pick('ch.root', f.take(54), y, 54, 18, /** @type {PickOpts} */ (C.bind('chord.root', A, { cols: 2 })));
  K.pick('ch.q', f.take(80), y, 80, 18, /** @type {PickOpts} */ (C.bind('chord.q', A, { cols: 3 })));
  K.pick('ch.inv', f.take(72), y, 72, 18, /** @type {PickOpts} */ (C.bind('chord.inv', A, { short: (/** @type {number} */ v) => ['ROOT', '1ST', '2ND', '3RD'][v] })));
  K.pick('ch.bass', f.take(70), y, 70, 18, C.bind('chord.bass', A, { label: 'BASS', cols: 2 }));
  K.field('ch.beats', f.take(84), y, 84, 18, C.bind('chord.beats', A, { label: 'BEATS' }));
  for (const [id, cmd, args] of /** @type {[string, string, CommandArgs][]} */ ([['ch.add', 'chord.add', A], ['ch.dup', 'chord.dup', A], ['ch.del', 'chord.remove', A], ['ch.tdn', 'prog.transpose', { p, d: -1 }], ['ch.tup', 'prog.transpose', { p, d: 1 }], ['ch.x', 'chord.close', {}]]))
    if (f.x + 22 <= x + w) K.button(id, f.take(22), y, 22, 18, { cmd, args, label: '' });
  // what usually comes next
  const g = K.flow(x, y + 22, 3);
  K.label('ch.nxt', g.take(70), y + 31, 68, 'NEXT:', 'g4', 'small');
  H.suggest(ch, s).slice(0, 6).forEach((sg, k) => { const nm = H.name(sg, s), bw = Math.ceil(G.tw(nm, 'ui')) + 12; if (g.x + bw > x + w) return; K.button('ch.sg' + k, g.take(bw), y + 22, bw, 18, { cmd: 'chord.suggest', args: Object.assign({ chord: sg }, A), label: nm, icon: null, tip: 'Add ' + nm + ' after this one' }); });
  return 48;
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
        G.fill(x0 + 1, y + 3, ww - 2, h - 6, sel ? 'select' : first ? (i % 2 ? 'wellLine2' : 'wellBar') : 'wellLine'); G.fill(x0, y + 3, 1, h - 6, 'amber');
        if (first) G.fill(x0 + ww - 3, y + 6, 2, h - 12, 'wellText'); // the length handle
        const nm = H.name(ch, s), f = G.tw(nm, 'ui') <= ww - 6 ? 'ui' : 'small', vx = Math.max(x0 + 3, gx + 2);
        if (G.tw(nm, f) <= Math.min(x0 + ww, gx + gw) - vx - 2) G.text(vx, y + h / 2, nm, sel ? 'white' : 'wellHi', f);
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
  const p = U.chords.p, pr = progs[p], c = V.header(r, 'CHORDS', 'chord');
  K.pick('ch.pick', r.x + 140, r.y + 4, 220, 18, Object.assign(C.bind('chords.pick'), { opts: progs.map(q => /** @type {string} */ (q.name)), label: undefined, short: (/** @type {number} */ v) => String(progs[v].name).slice(0, 10) }));
  const hb = K.flow(r.x + 366, r.y + 4, 4);
  for (const [id, cmd, args] of /** @type {[string, string, CommandArgs][]} */ ([['ch.new', 'prog.new', {}], ['ch.pdup', 'prog.dup', { p }], ['ch.ren', 'prog.rename', { p }], ['ch.pdel', 'prog.remove', { p }], ['ch.ptdn', 'prog.transpose', { p, d: -1 }], ['ch.ptup', 'prog.transpose', { p, d: 1 }]])) K.button(id, hb.take(24), r.y + 4, 24, 18, { cmd, args, label: '' });
  const used = s.scenes.filter(sc => (sc.prog || progs[0].id) === pr.id).map(sc => sc.name);
  K.elide('ch.used', hb.x + 6, r.y + 13, r.x + r.w - hb.x - 12, used.length ? 'PLAYED BY ' + used.join(', ') : 'NO SCENE PLAYS IT', 'g11', 'small');
  // the library, on the left
  const lw = 190, lx = c.x + 6;
  K.label('ch.libl', lx, c.y + 6, lw, 'START FROM', 'g4', 'small');
  const lib = V.chordLib(s);
  K.list('ch.lib', lx, c.y + 14, lw, c.h - 20, { n: lib.length, rowH: 30, cmd: 'prog.library',
    draw: (i, x, y, w, h, hv, sel) => { const L = lib[i];
      if (L.head) { G.fill(x, y, w, h, 'g4'); K.elide('ch.lh' + i, x + 6, y + h / 2, w - 12, L.head, 'white', 'head'); return; }
      const Q = /** @type {ChordLibSeq} */ (L); // (not a caption)
      K.elide('ch.ln' + i, x + 6, y + 10, w - 12, Q.name, sel ? 'white' : 'ink'); K.elide('ch.lt' + i, x + 6, y + 22, w - 12, Q.text, sel ? 'white' : 'g5', 'small'); },
    click: i => { if (!lib[i].head) C.exec('prog.library', { lib: i }); }, tip: i => lib[i].head ? lib[i].tip : C.tipOf('prog.library', { lib: i }) });
  // the sequence: its chords as blocks, as long as their beats
  const ex = lx + lw + 10, ew = c.x + c.w - 6 - ex, total = Math.max(16, pr.chords.reduce((a, q) => a + q.beats, 0)), bw = ew / total * 4;
  let y = c.y;
  K.pick('ch.tuning', ex + ew - 80 - 6 - 30 - 4 - 160, y, 160, 16, Object.assign(C.bind('song.tuning', {}, { label: 'TUNING', lw: 50 }), { opts: V.tuningOpts(s.tuning), menuW: 160 }));
  K.button('ch.scl', ex + ew - 80 - 6 - 30, y, 30, 16, { cmd: 'tuning.import', args: { where: 'song' }, label: 'SCL', icon: null, font: 'small' });
  K.label('ch.seq', ex, y + 6, Math.min(300, ew - 310), pr.name + ' · ' + pr.chords.length + ' CHORDS · ' + Math.round(pr.chords.reduce((a, q) => a + q.beats, 0) / 4 * 10) / 10 + ' BARS', 'g3', 'small');
  K.button('ch.addend', ex + ew - 80, y, 80, 16, { cmd: 'chord.add', args: { p, i: pr.chords.length - 1 }, label: 'CHORD', primary: true, font: 'small' });
  y += 20;
  const by = y, bh = 40;
  G.well(ex, by, ew, bh, 'well2');
  let beat = 0; const blocks = /** @type {{ k?: number, p: number, i: number, x0: number, ww: number, first: boolean }[]} */ ([]);
  pr.chords.forEach((ch, i) => { const x0 = ex + beat * bw / 4, ww = ch.beats * bw / 4, sel = U.chords.sel === i; G.fill(x0 + 1, by + 2, ww - 2, bh - 4, sel ? 'select' : i % 2 ? 'wellLine2' : 'wellBar'); G.fill(x0, by + 2, 1, bh - 4, 'amber'); G.fill(x0 + ww - 3, by + 8, 2, bh - 16, 'wellText');
    K.elide('ch.b' + i, x0 + 4, by + bh / 2, ww - 8, H.name(ch, s), sel ? 'white' : 'wellHi', 'ui'); blocks.push({ p, i, x0, ww, first: true }); beat += ch.beats; });
  const at = (/** @type {number} */ mx) => blocks.find(b => mx >= b.x0 && mx < b.x0 + b.ww);
  K.region(ex, by, ew, bh, { id: 'ch.blocks', cursor: 'finger', cmds: ['chord.select', 'chord.beats', 'chord.move'], tip: 'Click a chord to edit it',
    down: mx => { const b = at(mx), d = /** @type {KitDrag} */ (K.drag); if (!b) return; C.exec('chord.select', { p, i: b.i }); d.b = b; d.mode = mx > b.x0 + b.ww - 6 ? 'len' : 'move'; d.beats0 = pr.chords[b.i].beats; },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (!d.b || !d.moved) return; const merge = { merge: 'drag:' + d.t0 }; if (d.mode === 'len') C.exec('chord.beats', { p, i: d.b.i, beats: d.beats0 + Math.round((mx - d.x0) / (bw / 4)) }, merge); else { const t = at(mx); if (t && t.i !== d.b.i) { C.exec('chord.move', { p, i: d.b.i, to: t.i }, merge); d.b = Object.assign({}, d.b, { i: t.i }); } } } });
  y += bh + 8;
  if (U.chords.p === p && U.chords.sel >= 0) y += V.chordEditor(ex, y, ew) + 4;
  // who follows the chords: a chip a pitched track (amber: the chords move it), and the way to make them all follow
  { const pitched = s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0), un = V.unfollowing(s);
    K.label('ch.fl', ex, y + 9, 56, 'FOLLOW', un.length === pitched.length ? 'recDk' : 'g3', 'small');
    const bwid = un.length ? 168 : 0, cw = Math.min(70, Math.floor((ew - 60 - bwid - 6) / Math.max(1, pitched.length)) - 2);
    pitched.forEach((t, k) => { const tr = s.tracks[t], fo = tr.follow || 'DEGREE';
      K.menuButton('ch.f' + t, ex + 58 + k * (cw + 2), y, cw, 18, { cmd: 'menu.follow', icon: null, label: G.fit(tr.name, cw - 8, 'small'), on: fo !== 'OFF', col: 'amber', ink: 'ink', inkOff: 'g6', font: 'small', menuW: 210,
        tip: tr.name + (fo !== 'OFF' ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(t) }); });
    if (un.length) K.button('ch.adopt', ex + ew - bwid, y, bwid, 18, { cmd: 'follow.adopt', args: {}, icon: 'chord', face: 'amber', font: 'small', label: 'MAKE THEM FOLLOW' });
    y += 24; }
  // the keyboard: each chord's notes, voice-led, and how the voices move from one to the next
  const selected = pr.chords[U.chords.sel];
  if (selected) {
    const notes = H.spell(selected, s, 60), root = M.chordPcs(selected)?.root;
    G.fill(ex, y + 2, 10, 11, 'amber');
    G.frame(ex + 2, y + 4, 6, 7, 'ink');
    K.label('ch.rootName', ex + 13, y + 8, 74, 'ROOT ' + (root == null ? '?' : H.ROOTS[root]), 'ink', 'small');
    G.fill(ex + 85, y + 2, 10, 11, 'select');
    G.fill(ex + 88, y + 6, 4, 4, 'white');
    K.elide('ch.voicing', ex + 100, y + 8, ew - 100, 'OTHER TONES      LOW TO HIGH   ' + notes.map(n => M.noteName(n)).join('  ') + '      LIT KEYS ARE SOUNDING', 'ink', 'small');
    y += 18;
  }
  const ky = y, kh = c.y + c.h - 6 - ky, lo = 36, hi = 84, rows = hi - lo, rh = kh / rows, kw = 22;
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
})();
