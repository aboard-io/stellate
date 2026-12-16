// STELLATE 88: LO-RES ARRANGE (spec 13.6, 13.7; HI-RES's ARRANGE, song version 3: the song is a chain of scenes).
// SONG: the sections in order, a row each: the handle on the left drags it up or down, a tap on its name chooses it
// and plays the song from it (a scene looping: its scene loops from the next bar; again: opens it), the length on the right is a grip (drag it left or right; a tap types it). SECTION: the chosen
// one: play it, rename or colour its scene, ghost it, unlink it, take it out; its chords; what each track plays there
// (a tap: the track's patterns, REST, NEW NOTES; ALONE makes the change for this section only), and on a drum track the
// pads it drops there. SCENES: every scene
// as a tile, a tap launches it (the screen a set is played from), its own list of what else it can do.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, E = window.S88Edits, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
C.defs('lores', [
  { id: 'lo.alone', args: {}, label: 'ALONE', noIcon: 'its label', on: () => !!U.lo.alone, tip: () => U.lo.alone ? 'Changes make a new scene for this section only' : 'Changes apply to the scene and its repeats',
    gen: () => ({}), run: () => { U.lo.alone = U.lo.alone ? 0 : 1; } },
]);
const sceneName = (/** @type {number} */ k) => (E.sceneOf(M.song, k) || {}).name || '?';
const secCol = (/** @type {number} */ k) => { const sc = /** @type {Partial<Scene>} */ (E.sceneOf(M.song, k) || {}); return sc.color && G.C[sc.color] ? sc.color : 'select'; };
// which section plays now (the song's position; looping a scene, its first section)
function playingSection() {
  const s = M.song, T = M.transport || {}; if (!V.playing()) return -1;
  if (T.mode !== 'SONG') { const sc = s.scenes[M.status && M.status.scene >= 0 ? M.status.scene : s.curScene] || {}; return s.sections.findIndex(x => x.scene === sc.id); }
  let b = M.heardSteps() / 16; for (let k = 0; k < s.sections.length; ++k) { const n = s.sections[k].bars * (s.sections[k].repeat || 1); if (b < n) return k; b -= n; } return -1;
}

// ======================================================================= SONG: the sections, a row each
/** @param {Rect} r @param {LoPage} p */
function song(r, p) {
  const s = M.song, b = LO.header(r, p), at = U.arrange.at = clamp(U.arrange.at | 0, 0, Math.max(0, s.sections.length - 1)), A = { k: at }, x = b.x + 2, w = b.w - 4;
  const f = K.cols(x, w, ['1.6fr', '1.1fr', 30, '1fr', 30], 2);
  LO.btn('lo.ar.add', f[0][0], b.y, f[0][1], 26, { cmd: 'section.add', primary: true, font: 'small' });
  LO.btn('lo.ar.app', f[1][0], b.y, f[1][1], 26, { cmd: 'lo.sheet', args: { kind: 'append' }, label: 'REUSE', icon: 'plus', tip: 'Add a four-bar section at the end' });
  LO.btn('lo.ar.ghost', f[2][0], b.y, f[2][1], 26, { cmd: 'section.ghost', args: A, label: '' });
  LO.btn('lo.ar.copy', f[3][0], b.y, f[3][1], 26, { cmd: 'section.copy', args: A, label: 'COPY' });
  LO.btn('lo.ar.del', f[4][0], b.y, f[4][1], 26, { cmd: 'section.remove', args: A, label: '' });
  const lr = { x: b.x, y: b.y + 28, w: b.w, h: b.h - 28 }, RH = 28, now = playingSection(), d = K.drag, moving = d && /^lo\.ar\.h\d+$/.test(d.h.id) && d.moved ? d : null;
  if (!s.sections.length) { K.label('lo.ar.none', x + 4, lr.y + 14, w - 8, 'NO SECTIONS', 'g5', 'small'); return; }
  const step = !window.S88App.help.tut() && window.S88App.sceneGuide(s,at);
  const free = lr.h - s.sections.length * RH - 2;
  if (step && free >= 28) {
    const h = free >= 48 ? 46 : 28, top = lr.y + lr.h - h;
    lr.h -= h;
    G.fill(x,top,w,h,'g2');
    if (h>28) K.elide('lo.ar.map',x+5,top+9,w-10,'A scene picks a pattern per track.', 'amber','small');
    const y = top+h-28, tw = w - (step.action ? 112 : 10);
    K.elide('lo.ar.part',x+5,y+8,tw,step.compact && G.tw(step.line,'small')>tw ? step.compact : step.line,'white','small');
    K.elide('lo.ar.tip',x+5,y+20,tw,step.tip,'g13','small');
    if (step.action) LO.btn('lo.ar.step',x+w-102,y+1,100,26,step.action);
  }
  const linked=E.sceneSections(s,at);
  const maxBars = Math.max(8, ...s.sections.map(q => q.bars * (q.repeat || 1)));
  LO.scroller('lo.ar.list', lr, s.sections.length * RH + 2, (y0, iw) => {
    s.sections.forEach((sec, k) => {
      const y = y0 + 1 + k * RH; if (y + RH < lr.y - 2 || y > lr.y + lr.h + 2) return;
      const ghost = E.isGhost(s, k), sel = k === at, col = secCol(k), cx = x + 28, cw = 128, gx = cx + cw + 2, gw = lr.x + iw - 2 - gx;
      // the handle: drag it up or down to move the section
      const hid = 'lo.ar.h' + k; K.bevel3(x, y, 26, 26, K.isDrag(hid), 'g12');
      for (let q = 0; q < 3; ++q) G.fill(x + 7, y + 8 + q * 4, 12, 2, 'g5');
      K.region(x, y, 26, 26, { id: hid, cursor: 'ns', cmd: 'section.move', args: { k }, tip: 'Move ' + sceneName(k),
        move: (mx, my) => { /** @type {KitDrag} */ (K.drag).to = clamp(k + Math.round((my - /** @type {KitDrag} */ (K.drag).y0) / RH), 0, s.sections.length - 1); },
        up: (mx, my, dd) => { if (dd && dd.moved && dd.to != null && dd.to !== k) C.exec('section.move', { k, to: dd.to }); } });
      // the name opens the options for this use of the scene
      const nid = 'lo.ar.s' + k, pr = K.isDrag(nid) && !/** @type {KitDrag} */ (K.drag).moved;
      if (ghost) { K.bevel3(cx, y, cw, 26, pr, 'g3'); G.frame(cx + 1, y + 1, cw - 2, 24, col); } else K.bevel3(cx, y, cw, 26, pr, col);
      if (sel) K.selFrame(cx, y, cw, 26);
      if (linked.length>1 && sec.scene===s.sections[at].scene) G.fill(cx+2,y+22,cw-4,2,'amber');
      if (k === now) G.icon('play', cx + 3, y + 7, ghost ? 'white' : 'ink');
      K.elide(nid + '.n', cx + (k === now ? 17 : 5), y + 13, cw - (k === now ? 21 : 9), (k + 1) + '  ' + sceneName(k), ghost ? 'white' : 'ink', 'small');
      K.region(cx,y,cw,26,{id:nid,cursor:'finger',cmd:'lo.sheet',args:{kind:'sceneActions',k},
        cmds:['section.select','lo.view','section.launch','arrange.locate','section.transition','section.txLen'],
        tip:sceneName(k)+(ghost?', a linked repeat':'')+'. Tap for transitions, playback and editing.',
        click:(mx,my,dd)=>{
          if (dd?.moved) return;
          C.exec('section.select',{k}); C.exec('lo.sheet',{kind:'sceneActions',k});
        }});
      // the length: a bar to the length, a grip at its end; drag left or right; a tap types it
      const gid = 'lo.ar.g' + k, bars = sec.bars, fw = Math.max(18, Math.round((gw - 2) * Math.min(1, bars * (sec.repeat || 1) / maxBars)));
      G.fill(gx, y, gw, 26, 'well'); G.fill(gx + 1, y + 1, fw, 24, ghost ? 'g4' : col);
      G.fill(gx + fw - 6, y + 4, 5, 18, 'g13'); G.frame(gx + fw - 6, y + 4, 5, 18, 'black');
      const label = bars + (bars === 1 ? ' BAR' : ' BARS') + (/** @type {number} */ (sec.repeat) > 1 ? ' x' + sec.repeat : '');
      const outside = G.tw(label,'small') > fw - 12 && G.tw(label,'small') <= gw - fw - 6;
      K.elide(gid + '.l', gx + 4 + (outside ? fw : 0), y + 13, outside ? gw - fw - 6 : fw - 12, label, 'white', 'small');
      const set = (/** @type {number} */ v) => C.exec('section.bars', { k, bars: clamp(Math.round(v), 1, 256) }, { merge: K.drag ? 'drag:' + K.drag.t0 : null });
      K.region(gx, y, gw, 26, { id: gid, cursor: 'ew', cmd: 'section.bars', args: { k }, axis: 'x', tip: 'How long ' + sceneName(k) + ' plays',
        get: () => (s.sections[k] || {}).bars || 1, set, min: 1, max: 256, def: 4, step: 1,
        down: () => { /** @type {KitDrag} */ (K.drag).b0 = bars; },
        move: mx => { const dd = /** @type {KitDrag} */ (K.drag); if (!dd.lock) { if (Math.abs(mx - dd.x0) < 5) return; dd.lock = 1; } set(dd.b0 + Math.round((mx - dd.x0) / 8)); },
        click: (mx, my, dd) => { if (dd && dd.moved) return; LO.numpad('BARS: ' + sceneName(k), { get: () => (s.sections[k] || {}).bars || 1, set: v => C.exec('section.bars', { k, bars: clamp(Math.round(v), 1, 256) }), min: 1, max: 256, def: 4, step: 1 }); } });
    });
    if (moving && moving.to != null) G.fill(x, y0 + 1 + moving.to * RH + (moving.to > +moving.h.id.slice(8) ? RH - 2 : -2), w, 3, 'amber');
  }, { snap: RH });
}
LO.SHEETS.sceneActions=({k})=>{
  const choices=window.S88App.transitionChoices(k), tr=M.song.sections[k]?.transition;
  return {title:sceneName(k)+(tr?' · '+(tr.title || tr.mode):''),per:2,items:[
    {cmd:'section.launch',args:{k},icon:'play',label:'PLAY FROM HERE'},
    {cmd:'lo.view',args:{page:'arrange',v:'section'},icon:'pencil',label:'EDIT SECTION'},
    {head:'TRANSITION'},
    ...(tr?[window.S88App.transitionWindow(k).hear,{cmd:'lo.sheet',args:{kind:'sceneLength',k},label:'LENGTH',hint:tr.beats?tr.beats+" BEATS":tr.length}]:[]),
    ...choices.modes
  ]};
};
LO.SHEETS.sceneLength=({k})=>({title:'TRANSITION TIMING',items:[
  ...window.S88App.transitionControls(k).map(o=>({
    label:o.label.toUpperCase(),hint:o.fmt(o.get()),tip:o.tip,disabled:o.min===o.max,
    cmds:['section.txLen'],act:()=>LO.numpad(o.label+' (BEATS)',o)
  })),
  {head:'LENGTH PRESETS'},...window.S88App.transitionChoices(k).lengths
]});
LO.SHEETS.append = () => ({ title: 'ADD A SCENE TO THE SONG', items: M.song.scenes.map((sc, i) => ({ label: sc.name, hint: M.song.sections.some(x => x.scene === sc.id) ? '' : 'NOT IN SONG', col: /** @type {Colour} */ (sc.color && G.C[sc.color] ? sc.color : null), cmd: 'section.append', args: { i } })) });

// ======================================================================= SECTION: the chosen one
LO.opts['scene.prog'] = () => M.song.progs.map(p => /** @type {string} */ (p.name));
LO.gets['scene.prog'] = a => { const sc = M.song.scenes[a.k]; const p = V.progOfScene ? V.progOfScene(M.song, sc) : -1; return typeof p === 'number' ? p : M.song.progs.indexOf(p); };
/** @param {Rect} r @param {LoPage} p */
function section(r, p) {
  const s = M.song, b = LO.header(r, p), x = b.x + 2, w = b.w - 4;
  if (!s.sections.length) { K.label('lo.ar.none', x + 4, b.y + 14, w - 8, 'NO SECTIONS YET', 'g5', 'small'); return; }
  const k = U.arrange.at = clamp(U.arrange.at | 0, 0, s.sections.length - 1), A = { k }, i = E.sceneIndex(s, s.sections[k].scene), alone = !!U.lo.alone, sc = s.scenes[i] || { pats: [] };
  /** @type {LoBtnCell} */
  const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
  const other=E.sceneSections(s,k).filter(i=>i!==k).map(i=>i+1);
  const cycle=window.S88App.sectionCycle(s,k);
  V.loopRulerRect=undefined;
  const ruler=window.S88App.help.step()?.loopTrack!=null?window.S88App.help.arrangeGoal()?.ruler:null;
  const rows = /** @type {LoRow[]} */ ([
    { row: [B('section.select', { k: k - 1 }, '', 'left', { w: 30 }), { draw: (xx, y, ww, h) => { G.fill(xx, y, ww, h, secCol(k)); G.frame(xx, y, ww, h, 'black'); K.elide('lo.ar.sn', xx + 5, y + h / 2, ww - 10, (k + 1) + '/' + s.sections.length + ' ' + sceneName(k) + (other.length ? '  LINKED TO '+other.slice(0,3).join(', ')+(other.length>3?' +'+(other.length-3):'') : ''), 'ink', 'small'); } }, B('section.select', { k: k + 1 }, '', 'right', { w: 30 })] },
    { row: [B('section.launch', A, 'PLAY HERE', 'play'), B('scene.rename', { i }, 'RENAME', 'rename'), B('scene.color', { i }, 'COLOUR', 'fill')] },
    { row: [{ draw: (xx, y, ww, h) => LO.num('lo.ar.bars', xx, y, ww, h, { cmd: 'section.bars', get: () => (s.sections[k] || {}).bars || 1, set: v => C.exec('section.bars', { k, bars: v }), min: 1, max: 256, step: 1, def: 4, fmt: v => v + (v === 1 ? ' BAR' : ' BARS'), tip: 'How long it plays, in bars', label: 'LENGTH' }) },
      ...(!cycle?[]:[cycle.aligned || cycle.bars>256
        ? {label:cycle.aligned?'LOOPS FIT':'OVER 256',col:'g4',w:80}
        : B('section.bars',{k,bars:cycle.bars},'FIT '+cycle.bars+' BARS',null,{w:96,tip:cycle.tip})]),
      s.progs.length ? B('lo.sheet', { kind: 'sceneProg', k: i }, s.progs[LO.gets['scene.prog']({ k: i })]?.name || 'NO CHORDS', 'chord', {tip:'Choose the chord progression for this scene'}) : { label: 'NO CHORDS' }], h: 30 },
    ...(ruler?[{h:38,draw:(/** @type {number} */ x,/** @type {number} */ y,/** @type {number} */ w)=>{
      V.loopRulerRect={x,y,w,h:38};
      K.loopRuler('lo.ar.turns',x,y,w,ruler);
    }}]:[]),
    { row: [B('section.ghost', A, 'REPEAT', 'scoreRepeat'), B('section.unlink', A, 'UNLINK', 'scoreUnlink'), B('section.remove', A, 'TAKE OUT', 'del'), B('scene.delete', { i }, '', 'trash', { w: 30 })] },
    { row: [{ label: 'WHAT EACH TRACK PLAYS', col: 'g4', w: '2fr' }, B('lo.alone', {}, 'ALONE', null, { on: alone, col: 'amber', ink: 'ink' })] },
    ...s.tracks.flatMap((t, ti) => { const pi = sc.pats[ti], pat = pi >= 0 ? t.patterns[pi] : null;
      const row = { row: [{ draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => { G.fill(xx, y, ww, h, 'g12'); G.fill(xx, y, K.STRIPE, h, G.TRACK[ti % 8]); const count=pat && t.mode!==4 ? pat.len+(pat.len===1?' STEP':' STEPS') : '';
        const size=count?G.tw(count,'small')+6:0;
        const span=pat && count ? window.S88App.loopSpan(s.sections[k],t.div,pat.len) : null;
        const mid=span?y+7:y+h/2;
        K.elide('lo.ar.tn'+ti,xx+9,mid,ww-12-size,t.name,'ink','small');
        if (span) {
          K.label('lo.ar.steps'+ti,xx+ww-size-3,mid,size,count,'g4','small','right');
          const full=span.summary.toUpperCase();
          const compact=G.tw(full,'small')>ww-12?full.replace(' + ','+'):full;
          K.elide('lo.ar.loops'+ti,xx+9,y+h-7,ww-12,compact,span.tail?'select':'g4','small');
        } } },
        B('lo.sheet', { kind: 'cell', k, t: ti }, pat ? pat.name : 'REST', pat ? 'pPattern' : 'del', { w: '0.84fr', tip: t.name + ' in ' + sceneName(k) + ': choose its pattern', leads: ['cell.set', 'cell.editNotes', 'cell.copyNotes', 'cell.newNotes', 'section.pc'] })] };
      if (t.mode !== 3) return [row];
      // a drum track: its pads here, a tap drops one from the scene (or plays it again); one dropped is dimmed
      const drop = E.scenePads(sc, ti);
      return [row, { row: [0, 1, 2, 3, 4, 5, 6, 7].map(pad => ({ draw: (/** @type {number} */ xx, /** @type {number} */ y, /** @type {number} */ ww, /** @type {number} */ h) => { const off = (drop >> pad) & 1;
        LO.btn('lo.ar.pad' + ti + '.' + pad, xx, y, ww, h, { cmd: 'cell.pad', args: { k, t: ti, pad, alone }, label: '', icon: null, on: false, face: off ? 'g8' : null });
        LO.padCaption('lo.ar.name'+ti+'.'+pad,xx,y,ww,h-2,t,pad,off?'g2':'ink',off?'mixMute':null);
        if (!off) G.fill(xx + 3, y + h - 4, ww - 6, 2, G.TRACK[ti % 8]); } })) }];
    }),
  ]);
  LO.form('lo.ar.sec', b, rows.map(rw => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw));
}
// (a scene's chords by the sequence's name, as HI-RES ARRANGE's lane: A.sceneProgItems, the one it plays lit)
LO.SHEETS.sceneProg = sh => ({ title: 'THE CHORDS OF ' + ((M.song.scenes[sh.k] || {}).name || ''), items: window.S88App.sceneProgItems(M.song, sh.k).map(it => /** @type {LoItem} */ (Object.assign({}, it, { on: it.cmd === 'scene.prog' && LO.gets['scene.prog']({ k: sh.k }) === (it.args || {}).p }))) });
LO.SHEETS.cell = sh => { const s = M.song, t = s.tracks[sh.t]; if (!t || !s.sections[sh.k]) return { title: 'NOTHING HERE', items: [] }; const alone = !!U.lo.alone, sc = E.sceneOf(s, sh.k) || { pats: [] };
  const {hint,notes} = window.S88App.cellScope(s,sh.k,sh.t,alone);
  const loops=window.S88App.cellLoops(s,sh.k,sh.t);
  return { per: 1, title: t.name + ' IN ' + sceneName(sh.k) + (alone ? ', ALONE' : ''), items: /** @type {LoItem[]} */ ([
    { label: 'EDIT NOTES', hint: notes.length > 1 ? notes.length+' SECTIONS' : 'THIS SECTION', cmd:'cell.editNotes', args:{ k:sh.k, t:sh.t } },
    { label: 'COPY NOTES', hint: 'THIS SECTION', cmd: 'cell.copyNotes', args: { k: sh.k, t: sh.t } }, { label: '+ NEW NOTES', hint, cmd: 'cell.newNotes', args: { k: sh.k, t: sh.t, alone } }, { label: 'REST', hint, icon: 'del', cmd: 'cell.set', args: { k: sh.k, t: sh.t, p: -1, alone }, on: !(sc.pats[sh.t] >= 0) }])
    .concat(t.patterns.map((q, pi) => ({ label: q.name, hint: sc.pats[sh.t] === pi ? q.len + ' STEPS' + (notes.length > 1 ? ' · ' + notes.length + ' USES' : '') : hint, col: G.TRACK[sh.t % 8], cmd: 'cell.set', args: { k: sh.k, t: sh.t, p: pi, alone }, on: sc.pats[sh.t] === pi })))
    .concat(loops.length?[{head:'EDIT LOOP LENGTH'},...loops]:[])
    // the sound for this section (section 22, a sound change): the track's sounds, by number
    .concat((t.sounds || []).length ? /** @type {LoItem[]} */ ([{ head: 'SOUND FOR THIS SECTION' }]).concat([-1].concat(Array.from({ length: /** @type {Sound[]} */ (t.sounds).length + 1 }, (_, v) => v)).map(v => ({ label: v < 0 ? 'NO CHANGE' : 'SOUND ' + (v + 1) + ' · ' + (v ? /** @type {Sound[]} */ (t.sounds)[v - 1].name : (t.patch && t.patch.name) || t.name), icon: 'pSound', cmd: 'section.pc', args: { k: sh.k, t: sh.t, v },
      on: ((s.sections[sh.k].pc || [])[sh.t] != null ? /** @type {number[]} */ (s.sections[sh.k].pc)[sh.t] : -1) === v }))) : []) }; };

// ======================================================================= SCENES: tiles, a tap launches one
/** @param {Rect} r @param {LoPage} p */
function scenes(r, p) {
  const s = M.song, b = LO.header(r, p), x = b.x + 2, w = b.w - 4, playing = V.playing();
  LO.btn('lo.sc.add', x, b.y, (w - 2) / 2, 26, { cmd: 'scene.capture', label: 'ADD SCENE', primary: true });
  LO.btn('lo.sc.loop', x + (w + 2) / 2, b.y, (w - 2) / 2, 26, { cmd: 'transport.loop', label: 'LOOP', col: 'select' });
  const lr = { x: b.x, y: b.y + 28, w: b.w, h: b.h - 28 }, TH = 54, sH = Math.ceil(s.scenes.length / 3) * (TH + 2) + 2, cs = K.cols(x, LO.innerW(lr, sH) - 4, ['1fr', '1fr', '1fr'], 2);
  LO.scroller('lo.sc.list', lr, sH, y0 => {
    s.scenes.forEach((sc, i) => {
      const c = cs[i % 3], y = y0 + 1 + Math.floor(i / 3) * (TH + 2), id = 'lo.sc.' + i; if (y + TH < lr.y - 2 || y > lr.y + lr.h + 2) return;
      const cur = s.curScene === i, pr = K.isDrag(id) && !/** @type {KitDrag} */ (K.drag).moved, col = sc.color && G.C[sc.color] ? sc.color : G.TRACK[i % 8];
      K.bevel3(c[0], y, c[1], TH, pr, cur ? col : 'g12');
      if (!cur) G.fill(c[0] + 2, y + 2, c[1] - 4, 4, col);
      K.elide(id + '.n', c[0] + 5, y + 16, c[1] - 34, /** @type {string} */ (sc.name), 'ink', 'small');
      s.tracks.forEach((t, j) => G.fill(c[0] + 5 + j * Math.min(8, Math.floor((c[1] - 10) / Math.max(1, s.tracks.length))), y + TH - 17, 4, 4, sc.pats[j] >= 0 ? G.TRACK[j % 8] : 'g9'));
      K.label(id + '.i', c[0] + 5, y + TH - 7, c[1] - 10, (i + 1) + (cur ? (playing ? ' · PLAYING' : ' · HERE') : ''), cur ? 'ink' : 'g6', 'small');
      K.region(c[0], y, c[1], TH, { id, cursor: 'finger', cmd: 'scene.launch', args: { i }, tip: C.tipOf('scene.launch', { i }), click: (mx, my, d) => { if (d && d.moved) return; C.exec('scene.launch', { i }); } });
      LO.btn(id + '.more', c[0] + c[1] - 28, y + 2, 26, 26, { cmd: 'lo.sheet', args: { kind: 'scene', i }, label: '…', icon: null, font: 'title', tip: 'Add, rename, colour or delete this scene' });
    });
  });
}
// ======================================================================= FORM (docs/HIG.md 13): the song a path through its scenes
// HI-RES's FORM, a finger's way: the map (the kit's cube, SLICES: each scene a stone where what it plays puts it,
// A.formOf; the sections in order the path through them; the section playing or chosen the point), then the scenes, a
// button each (a tap adds a section of it after the chosen one), then the path as a row: the sections in order (a tap
// chooses one), EARLIER, LATER and TAKE OUT for the one chosen
/** @param {Rect} r @param {LoPage} p */
function form(r, p) {
  const s = M.song, b = LO.header(r, p), A = window.S88App, f = A.formOf(s), at = U.arrange.at = clamp(U.arrange.at | 0, 0, Math.max(0, s.sections.length - 1)), now = playingSection(), here = f.places[now >= 0 ? now : at];
  /** @type {CubeDesc} */
  const desc = { dims: [2, 2, 2], axes: ['PARTS PLAYING', 'NOTES A BAR', 'PITCH'], fmt: f.fmt, title: 'FORM', lattice: 'marks', marks: s.scenes.map((sc, i) => ({ name: sc.name || ('SCENE ' + (i + 1)), at: f.at[i] })),
    paths: [{ places: f.places, loop: -1, rel: -1, name: 'THE FORM' }], live: here ? [here.x, here.y, here.z] : null, wander: { cmd: 'form.wander' } }; // (WANDER: HI-RES's, a new form walked over the map)
  const scs = s.scenes.map((sc, i) => B('section.scene', { k: s.sections.length ? at + 1 : 0, i, add: true }, sc.name || ('SCENE ' + (i + 1)), null, { col: sc.color && G.C[sc.color] ? sc.color : G.TRACK[i % 8], tip: 'A section of ' + (sc.name || ('SCENE ' + (i + 1))) + ' after section ' + (at + 1) }));
  const secs = s.sections.map((x, k) => { const si = Math.max(0, s.scenes.findIndex(q => q.id === x.scene)); return B('section.select', { k }, (k + 1) + ' ' + sceneName(si), null, { on: k === at, col: secCol(si) }); });
  /** @type {LoRows} */ const rows = [...LO.cube('lo.ar.fm', desc, { h: Math.min(84, b.h - 2 * LO.ROW - 3 * LO.GAP), places: [] }), { head: 'SCENES' }];
  for (let i = 0; i < scs.length; i += 3) rows.push({ row: scs.slice(i, i + 3).concat(Array(Math.max(0, 3 - scs.slice(i, i + 3).length)).fill(null)) });
  rows.push({ head: 'THE FORM' });
  for (let i = 0; i < secs.length; i += 3) rows.push({ row: secs.slice(i, i + 3).concat(Array(Math.max(0, 3 - secs.slice(i, i + 3).length)).fill(null)) });
  if (s.sections.length) rows.push({ row: [B('section.move', { k: at, to: at - 1 }, 'EARLIER', 'up'), B('section.move', { k: at, to: at + 1 }, 'LATER', 'down'), B('section.remove', { k: at }, 'TAKE OUT', 'trash')] });
  LO.form('lo.ar.f', b, rows);
}
LO.SHEETS.scene = sh => { const sc = M.song.scenes[sh.i]; if (!sc) return { title: 'NO SCENE', items: [] }; const i = sh.i;
  return { title: 'SCENE ' + sc.name, items: [{ label: 'PLAY IT', icon: 'play', cmd: 'scene.launch', args: { i } }, { label: 'ADD TO THE SONG', icon: 'plus', cmd: 'section.append', args: { i } }, { label: 'RENAME', icon: 'rename', cmd: 'scene.rename', args: { i } },
    { label: 'ANOTHER COLOUR', icon: 'fill', cmd: 'scene.color', args: { i } }, { label: 'DELETE', icon: 'trash', cmd: 'scene.delete', args: { i } }] }; };

/** @param {Rect} r @param {LoPage} p */
function autoView(r, p) {
  const b = LO.header(r, p), sdk = /** @type {any} */ (V).SDK, auto = /** @type {any} */ (window.S88App).auto;
  /** @type {any[]} */
  const rows = [
    { row: [B('auto.add', { track: U.track | 0, param: 'cutoff' }, '+ AUTO LANE', 'plus', { primary: true }),
      B('auto.rec', {}, auto && auto.state.rec ? 'REC ON' : 'REC AUTO', 'rec', { on: !!(auto && auto.state.rec), col: 'rec' })] },
  ];
  const comp = sdk && sdk.components && sdk.components.auto_lanes;
  if (comp && comp.loRows) rows.push(...comp.loRows({}, { id: 'lo-arr-auto', pfx: 'lo.ar.au' }));
  LO.form('lo.ar.auto', b, rows);
}

LO.add({ key: 'arrange', name: 'ARRANGE', icon: 'pSong', tab: 'arrange', hi: 'arrange',
  views: [{ key: 'song', name: 'SONG', covers: ['section.add', 'section.append', 'section.copy', 'section.ghost', 'section.unlink', 'section.remove', 'section.move', 'section.bars', 'section.select', 'section.launch', 'arrange.locate', 'section.transition', 'section.txLen'] },
    { key: 'section', name: 'SECTION', covers: ['section.*', 'cell.set', 'cell.pad', 'cell.editNotes', 'cell.copyNotes', 'cell.newNotes', 'scene.rename', 'scene.color', 'scene.delete', 'scene.prog', 'scene.newProg', 'lo.alone'] },
    { key: 'scenes', name: 'SCENES', covers: ['scene.launch', 'scene.capture', 'scene.rename', 'scene.color', 'scene.delete', 'section.append'] },
    { key: 'form', name: 'FORM', covers: ['section.scene', 'section.select', 'section.move', 'section.remove', 'form.wander', 'cube.focus'] },
    { key: 'auto', name: 'AUTO', covers: ['auto.*'] }],
  draw(r, p) { const v = LO.viewOf('arrange'); if (v === 'section') section(r, p); else if (v === 'scenes') scenes(r, p); else if (v === 'form') form(r, p); else if (v === 'auto') autoView(r, p); else song(r, p); } });
})();
