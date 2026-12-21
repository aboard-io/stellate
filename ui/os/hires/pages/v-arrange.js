// STELLATE 88 page: ARRANGE (song version 3: the song is a chain of scenes). The scene lane on top: the sections in
// order, each a scene for some bars; the first of a scene solid, its later ones ghosts (outlined: the same scene,
// linked). Drag a section to reorder, its right edge to stretch it; duplicate it as a ghost, unlink a ghost, delete.
// Beneath, each track's row is derived: the pattern it plays in each section. Click a cell to choose (the scene
// changes, so its ghosts follow); option-click makes a new scene for that section alone. The chord track, the
// playhead. Left and right on a wheel or a trackpad (or shift and the wheel) scroll the timeline, always; everything
// along it is drawn inside it, never over the names or past its edge. Two views (14.3): ARRANGE, and PERFORM, where each
// track's row is its header and its performance bars (the SET) beside the patterns going by, a row opens to all of its
// controls, and the scenes are tiles to launch. PERFORM keeps the live controls in a panel beside; ARRANGE has the width.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, X = window.S88Transport;
const clamp = Host.clamp;
const { eachHit, stepsPerBar, VIEWS, SIDE, BW, view, scrollTo, rnd, soundName } = window.S88App.arrangeParts; // (os/app/arrange.js)
V.add({ key: 'arrange', name: 'ARRANGE', icon: 'pSong', tip: 'Arrange the song as a chain of scenes, or perform it live', draw });
// the timeline has no scroll bar (the scroll lint, tests/ui/scroll.js, is told why): it is a canvas a person pans
// directly, by the wheel and a trackpad, and the playhead pans it when it follows; the ruler numbers the bars it shows
K.SCROLL_EXEMPT['^song\\.(ruler|scenes|tx|grid|chords)$'] = "ARRANGE's timeline: panned directly by the wheel, a trackpad and the playhead; the ruler numbers the bars shown";

C.defs('arrange', [
  
  
  
  { id: 'arrange.scroll', args: { by: 'num' }, label: 'SCROLL THE SONG', icon: 'right', tip: 'Scroll along the song', gen: (c, r) => ({ by: (r() - 0.5) * 16 }), run: (c, a) => { scrollTo(a.to != null ? a.to : U.arrange.scroll + a.by); U.arrange.manualAt = K.now(); } },
  
  
  
  
  
  
  
  // a click on a section: the song from its start (stopped: now; playing: from the next bar); a scene looping: its
  // scene loops instead, from the next bar (the statechart's SECTION)
  
  // a click on the ruler: the song from that bar (from the next bar if it plays)
  
  
  // the scenes, from the SCENES row: every scene (placed in the song or not) to launch or to add as a section; a
  // section's menu (right-click): launch, rename, colour, ghost, unlink, remove, delete its scene
  
  
  
  { id: 'scene.color', args: { i: 'int' }, label: 'ANOTHER COLOUR', icon: 'fill', when: (c, a) => !!c.s.scenes[a.i], tip: 'Give the scene the next colour', gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null,
    run: (c, a) => { const cols = G.TRACK, now = cols.indexOf(/** @type {string} */ (c.s.scenes[a.i].color)); return [O.set(['scenes', a.i, 'color'], cols[(now + 1 + cols.length) % cols.length])]; } },
  
  // NEW NOTES: an empty pattern for this track, as long as the section, placed in it, and NOTES open on it to write
  
  // a drum track's pads in a section: the scene drops one (no kick in the breakdown) without a new pattern
  
  // the sound for this section (section 22, a sound change): at the section's start the track switches to another of its sounds, and stays
  
  
]);

// a section on a timeline (ARRANGE's scene lane, GENRE DESIGN's form): a block in its colour, inside a lane at y of
// height h; a ghost (a later one of the same scene, a form not yet the genre's own) outlined; the chosen one framed in
// white; the grip on its right edge, dragged to make it longer or shorter (raised, three dots, its own colour)
/** @param {number} xx @param {number} sy @param {number} ww @param {number} sh @param {string} col @param {boolean} ghost @param {boolean} sel */
V.sectionBlock = (xx, sy, ww, sh, col, ghost, sel) => {
  if (ghost) { G.fill(xx, sy + 2, ww, sh - 4, 'g2'); G.frame(xx, sy + 2, ww, sh - 4, col); G.frame(xx + 1, sy + 3, ww - 2, sh - 6, col); }
  else { G.fill(xx, sy + 2, ww, sh - 4, col); G.fill(xx, sy + 2, ww, 1, 'white'); G.frame(xx, sy + 2, ww, sh - 4, 'black'); }
  if (sel) G.frame(xx - 1, sy + 1, ww + 2, sh - 2, 'white');
  const gx2 = xx + ww - 5, gc = ghost ? col : col + 'd';
  G.fill(gx2, sy + 5, 4, sh - 10, ghost ? 'g3' : col); G.fill(gx2, sy + 5, 4, 1, ghost ? col : col + 'l'); G.fill(gx2, sy + 5, 1, sh - 10, ghost ? col : col + 'l'); G.fill(gx2 + 3, sy + 5, 1, sh - 10, 'black'); G.fill(gx2, sy + sh - 6, 4, 1, 'black');
  for (let q = 0; q < 3; ++q) { G.fill(gx2 + 1, sy + 10 + q * 4, 2, 1, gc); G.fill(gx2 + 1, sy + 11 + q * 4, 2, 1, ghost ? 'white' : col + 'l'); }
};

/** @param {Rect} r */
function draw(r) {
  const s = M.song;
  const perf = (U.arrange.view | 0) === 1, form = (U.arrange.view | 0) === 2;
  const at = U.arrange.at = clamp(U.arrange.at | 0, 0, Math.max(0, s.sections.length - 1)), A = { k: at };
  // the header: the two views; the section's actions (ARRANGE) or the sets of bars (PERFORM), + TRACK; the rest (the
  // zoom, FOLLOW, the track's COPY and DELETE) under MORE. A section's own menu (right-click) has its actions too.
  const acts = perf ? V.PERF_SETS.map((/** @type {unknown} */ st, /** @type {number} */ v) => ({ id: 'pf.set.' + v, cmd: 'perform.set', args: { v }, col: 'amber', ink: 'ink', font: 'small', w: 54 }))
    : [{ id: 'song.add', cmd: 'section.add', primary: true, w: 106 }, { id: 'song.copy', cmd: 'section.copy', args: A, label: 'COPY SCENE', w: 100 }, { id: 'song.ghost', cmd: 'section.ghost', args: A, w: 74 }, { id: 'song.unlink', cmd: 'section.unlink', args: A, w: 74 }];
  const c0 = V.header(r, 'ARRANGE', 'pSong', { views: VIEWS.map((/** @type {string[]} */ vw, /** @type {number} */ v) => ({ id: 'song.view.' + v, cmd: 'arrange.view', args: { v }, label: vw[0], icon: null })),
    actions: /** @type {any[]} */ (acts.slice(0, 4)).concat([{ id: 'trk.add', cmd: 'menu.addTrack', disabled: !C.when('menu.addTrack'), menu: () => V.addTrackItems(), w: 64 }], acts.slice(4), perf ? [] : [{ id: 'song.auto', cmd: 'auto.show', label: 'AUTO', w: 58 }, { id: 'song.del', cmd: 'section.remove', args: A }],
      [{ id: 'song.zoomout', cmd: 'arrange.zoom', args: { d: -1 } }, { id: 'song.zoomin', cmd: 'arrange.zoom', args: { d: 1 } }, { id: 'song.follow', cmd: 'arrange.follow' }, { id: 'trk.dup', cmd: 'track.dup' }, { id: 'trk.del', cmd: 'track.remove' }]) });
  const c = { x: c0.x, y: c0.y, w: perf ? c0.w - SIDE : c0.w, h: c0.h }; // (PERFORM keeps its panel beside; ARRANGE has the width)
  if (perf) V.perfPanel(c0.x + c0.w - SIDE + 2, c.y, SIDE - 8, c.h - 6);
  // ---- the timeline: its viewport is gx..gx+gw; everything along it is clipped to that
  const labW = perf ? 6 + V.PERF_HEAD + V.PERF_W : 168, gx = c.x + labW, gw = c.w - labW - 6, bw = BW[U.arrange.zoom], visBars = gw / bw;
  const total = Math.max(E.songBars(s) + 8, Math.ceil(visBars));
  view.gw = gw; view.total = total;
  const T = M.transport || {}, songPlaying = V.playing(), starts0 = /** @type {number[]} */ ([]); { let b = 0; s.sections.forEach(x => { starts0.push(b); b += x.bars * (x.repeat || 1); }); }
  // where the playhead is: the song's bar; looping a scene, inside the first section of that scene (the patterns go by)
  let pb = M.heardSteps() / 16; // (as heard: the PDC's delay behind the transport)
  if (songPlaying && T.mode !== 'SONG') { const sc = s.scenes[M.status && M.status.scene >= 0 ? M.status.scene : s.curScene] || {}, k = s.sections.findIndex(x => x.scene === sc.id);
    pb = k < 0 ? -1 : starts0[k] + pb % Math.max(1, s.sections[k].bars * (s.sections[k].repeat || 1)); }
  if (songPlaying && U.arrange.follow && K.now() - (U.arrange.manualAt || -1e9) > 2000 && (pb < U.arrange.scroll || pb > U.arrange.scroll + visBars - 1)) scrollTo(Math.floor(pb) - 1);
  U.arrange.scroll = clamp(U.arrange.scroll, 0, Math.max(0, total - visBars));
  const b0 = U.arrange.scroll, bx = (/** @type {number} */ b) => gx + (b - b0) * bw, first = Math.floor(b0), last = Math.ceil(b0 + visBars);
  const hwheel = (/** @type {number} */ px) => C.exec('arrange.scroll', { by: px / bw });
  const vwheel = (/** @type {number} */ d, /** @type {boolean | undefined} */ sh) => C.exec('arrange.scroll', { by: -d * 2 });
  const zwheel = (/** @type {unknown} */ e) => K.mouse.meta;
  let y = c.y;
  // the ruler
  G.fill(c.x + 6, y, c.w - 12, 16, 'g12'); G.frame(c.x + 6, y, c.w - 12, 16, 'g6');
  if (perf) { K.label('song.rl', c.x + 12, y + 8, 60, 'TRACKS', 'g4', 'small'); V.perfColHeads(c.x + 6 + V.PERF_HEAD, y, V.PERF_W, 16); }
  // the chosen section's length, to type (or drag its grip in the SCENES row), in the ruler's own cell
  else if (s.sections[at]) K.field('song.bars', c.x + 8, y + 1, labW - 12, 14, { cmd: 'section.bars', args: { k: at, bars: (s.sections[at] || {}).bars || 1 }, label: 'SECTION ' + (at + 1), get: () => (s.sections[at] || {}).bars || 1, set: v => C.exec('section.bars', { k: at, bars: v }), min: 1, max: 256, step: 1, def: 4, fmt: v => v + (v === 1 ? ' BAR' : ' BARS'), tip: 'Length of the chosen section, in bars' });
  else K.label('song.rl', c.x + 12, y + 8, labW - 10, 'BAR', 'g4', 'small');
  G.clip(gx, y, gw, 16);
  for (let b = first; b <= last; ++b) { const xx = bx(b); if (b % 4 === 0) { G.fill(xx, y + 1, 1, 14, 'g5'); if (bw * 4 >= 24) K.elide('song.bar' + b, xx + 3, y + 7, bw * 4 - 4, String(b + 1), 'ink', 'small'); } else G.fill(xx, y + 11, 1, 4, 'g8'); }
  G.unclip();
  // a click on a bar number: the song from that bar (the wheel still scrolls)
  K.region(gx, y, gw, 16, { id: 'song.ruler', cursor: 'finger', cmd: 'arrange.locate', cmds: ['arrange.locate', 'arrange.scroll'], tip: 'Bars. Click one to play the song from it', wheel: vwheel, hwheel,
    click: (mx, my, d) => { if (d && d.moved) return; const bar = Math.floor((mx - gx) / bw + b0); if (bar < E.songBars(s)) C.exec('arrange.locate', { bar }); } });
  y += 18;
  // ---- the scene lane: the sections
  const sy = y, sh = 30, starts = /** @type {number[]} */ ([]); { let b = 0; s.sections.forEach((x, k) => { starts.push(b); b += x.bars * (x.repeat || 1); }); }
  G.fill(c.x + 6, sy, c.w - 12, sh, 'g3');
  // its header: every scene (placed or not) to launch, to add to the song, and + SCENE (what plays now, kept)
  const sceneItems = (/** @type {string} */ cmd) => s.scenes.map((sc, i) => ({ cmd, args: { i }, label: sc.name, icon: 'scene', hint: s.sections.some(x => x.scene === sc.id) ? '' : 'NOT IN SONG' }));
  K.menuButton('song.scmenu', c.x + 10, sy + 6, 84, 18, { cmd: 'menu.scenes', font: 'small', label: 'SCENES', iconSize: 12, menuW: 200, items: () => sceneItems('scene.launch') });
  K.menuButton('song.sctosong', c.x + 98, sy + 6, 40, 18, { cmd: 'menu.toSong', font: 'small', icon: null, menuW: 200, items: () => sceneItems('section.append') });
  K.button('song.scadd', c.x + 142, sy + 6, 22, 18, { cmd: 'scene.capture', label: '', primary: true });
  const lesson=!perf ? window.S88App.help.step() : null;
  const target=lesson?.page==='arrange' ? lesson.cmd : undefined;
  const goal=lesson?.args;
  const unlinkDone=target==='section.unlink' && window.S88App.help.stepReady();
  const point=target==='section.append'?'song.sctosong':target==='section.copy'?'song.copy':
    target==='section.bars'?'song.bars':target==='section.add'?'song.add':target==='section.ghost'?'song.ghost':target==='section.unlink'?'song.unlink':'';
  // A hit can cover the whole grid or ruler. Give the lesson the visible
  // part of its actual cell, even when the track rests or the song scrolls.
  V.arrangeFocus=undefined;
  let spotlight = point && (goal?.k==null || goal.k===at)
    ? /** @type {Rect|undefined} */ (K.hits.find(h=>h.id===point)) : undefined;
  const uses=E.sceneSections(s,at);
  G.clip(gx, sy, gw, sh);
  s.sections.forEach((x, k) => {
    const sc = /** @type {Partial<Scene>} */ (E.sceneOf(s, k) || {}), xx = bx(starts[k]) + 1, ww = x.bars * (x.repeat || 1) * bw - 2, ghost = E.isGhost(s, k), sel = k === at, col = sc.color && G.C[sc.color] ? sc.color : 'select';
    if (xx + ww < gx || xx > gx + gw) return;
    V.sectionBlock(xx, sy, ww, sh, col, ghost, sel);
    if (uses.length>1 && x.scene===s.sections[at].scene) G.fill(xx,sy+sh-4,ww,2,'amber');
    if (K.isDrag('song.scenes') && /** @type {KitDrag} */ (K.drag).mode === 'stretch' && /** @type {KitDrag} */ (K.drag).sec === k) { // the length, live, as you drag
      const lab = x.bars + (x.bars === 1 ? ' BAR' : ' BARS'), lw2 = Math.ceil(G.tw(lab, 'small')) + 8, lx = Math.min(xx + ww - lw2 - 7, gx + gw - lw2 - 2);
      G.fill(lx, sy + 8, lw2, 14, 'ink'); G.frame(lx, sy + 8, lw2, 14, 'white'); K.label('song.bars.live', lx + 4, sy + 15, lw2 - 6, lab, 'white', 'small');
    }
    const vx = Math.max(xx, gx), vw = Math.min(xx + ww, gx + gw) - vx;
    if (vw > 14) {
      const name=sc.name || '', number=String(k+1), ink=ghost?'white':'ink';
      const room=vw-10, title=number+'  '+name;
      if (G.tw(title,'small')<=room) K.label('song.sn'+k,vx+4,sy+15,room,title,ink,'small');
      else {
        K.elide('song.index'+k,vx+4,sy+9,room,number,ink,'small');
        K.elide('song.sn'+k,vx+4,sy+20,room,name,ink,'small');
      }
    }
  });
  G.unclip();
  const secAt = (/** @type {number} */ mx) => { const b = (mx - gx) / bw + b0; for (let k = 0; k < s.sections.length; ++k) if (b >= starts[k] && b < starts[k] + s.sections[k].bars * (s.sections[k].repeat || 1)) return k; return -1; };
  const secMenu = (/** @type {number} */ k, /** @type {number} */ mx, /** @type {number} */ my) => { const i = E.sceneIndex(s, s.sections[k].scene), cycle = window.S88App.sectionCycle(s, k), items = [{ cmd: 'section.launch', args: { k } }, ...(cycle && !cycle.aligned && cycle.bars <= 256 ? [{ cmd: 'section.bars', args: { k, bars: cycle.bars }, label: cycle.label, tip: cycle.tip }] : []), { cmd: 'scene.rename', args: { i } }, { cmd: 'scene.color', args: { i } }, { cmd: 'section.ghost', args: { k } }, { cmd: 'section.copy', args: { k } }, { cmd: 'section.unlink', args: { k } }, { cmd: 'section.remove', args: { k } }, { cmd: 'scene.delete', args: { i } }];
    // (and its chords by the sequence's name: CHORDS's, A.sceneProgItems)
    const all = (/** @type {MenuItem[]} */ (items.map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)))).concat([{ sep: true, label: 'CHORDS' }], window.S88App.sceneProgItems(s, i).map(it => Object.assign(C.itemOpts(/** @type {string} */ (it.cmd), it.args), it)));
    C.exec('section.select', { k }); C.exec('menu.section', { open: () => K.openMenu('song.secmenu', mx, my + 4, 220, all, -1, j => { const it = all[j]; if (it && it.cmd) C.exec(it.cmd, it.args); }, null, 'menu.section') }); };
  const txMenu = (/** @type {number} */ k, /** @type {number} */ mx) => {
    const tr=s.sections[k].transition, choices=window.S88App.transitionChoices(k);
    /** @type {MenuItem[]} */
    const items=[{sep:true,label:'TRANSITION'},...choices.modes];
    if (tr) items.splice(1, 0, window.S88App.transitionWindow(k).hear, { cmd: 'spl.open', args: { name: 'transitions/' + (tr.steps ? 'current' : tr.mode.toLowerCase().replace(/ /g, '-')) }, label: 'EDIT SPL', icon: 'pencil' });
    if (tr) items.push({sep:true,label:'DURATION'},...choices.lengths);
    items.unshift({cmd:'section.launch',args:{k},label:'PLAY FROM HERE',icon:'play'},
      {cmd:'scene.rename',args:{i:E.sceneIndex(s,s.sections[k].scene)},label:'RENAME SCENE',icon:'rename'});
    // Keep the two menu columns balanced even when the duration group appears.
    items.splice(Math.ceil(items.length/2),0,{sep:true,label:'TRANSITIONS'});
    const full = items.map(it => it.cmd === 'spl.open' ? { ...it, tip: 'Edit ' + (tr?.title || tr?.mode) + ' in Design' } : it.cmd ? Object.assign(C.itemOpts(/** @type {string} */ (it.cmd), it.args), it) : it);
    K.openMenu('song.txmenu', mx, sy + sh + 2, 186, full, full.findIndex(it => /** @type {any} */ (it).on && /** @type {any} */ (it).cmd === 'section.transition'), i => {
      const it = full[i]; if (!it?.cmd) return;
      if (it.cmd !== 'spl.open') { C.exec(it.cmd, it.args); return; }
      const edit = () => {
        C.exec('section.select', { k });
        C.exec('go.design');
        C.exec('spl.open', it.args);
      };
      if (!U.spl.src.trim()) edit();
      else K.ask({ title: 'EDIT TRANSITION', icon: 'pencil', text: 'Replace the text currently in Script? Your song will stay as it is until you run the new script.',
        buttons: [{ label: 'CANCEL', act: () => {} }, { label: 'OPEN', act: edit }] });
    }, 2);
  };
  const nearEdge = (/** @type {number} */ mx) => { const b = (mx - gx) / bw + b0; return s.sections.some((x, k) => Math.abs(b - (starts[k] + x.bars * (x.repeat || 1))) * bw < 6); };
  const overEdge = K.mouse.y >= sy && K.mouse.y < sy + sh && K.mouse.x >= gx && K.mouse.x < gx + gw && nearEdge(K.mouse.x);
  K.region(gx, sy, gw, sh, { id: 'song.scenes', cursor: overEdge ? 'ew' : 'hand', cmds: ['section.select', 'section.move', 'section.bars', 'section.launch', 'scene.rename', 'menu.section', 'arrange.scroll', 'section.transition', 'section.txLen', 'spl.open', 'go.design'],
    tip: perf || form ? 'Sections. Click one to play from it'
      : 'Click for transitions or playback, drag to move, drag the right edge to resize',
    up: (mx, my, d) => {
      if (!d || d.moved || d.sec==null || d.mode!=='move') return;
      if (perf || form) C.exec('section.launch',{k:d.sec});
      else {
        const k=d.sec, i=E.sceneIndex(s,s.sections[k].scene);
        txMenu(k,mx);
        if (K.menu) K.menu.onDoubleClickOutside=(x,y)=>{
          if (y>=sy && y<sy+sh && Math.abs(x-mx)<6 && secAt(x)===k) C.exec('scene.rename',{i});
        };
      }
    },
    down: (mx, my, e) => { const k = secAt(mx), d = /** @type {KitDrag} */ (K.drag); if (k < 0) return; if (e && e.button === 2) { K.drag = null; secMenu(k, mx, my); return; } C.exec('section.select', { k }); d.sec = k; const end = bx(starts[k] + s.sections[k].bars*(s.sections[k].repeat || 1)); d.mode = mx > end - Math.min(6,(end-bx(starts[k]))/2) ? 'stretch' : 'move'; d.bars0 = s.sections[k].bars; d.h.cursorDrag = d.mode === 'stretch' ? 'ew' : 'hand'; },
    move: mx => { const d = /** @type {KitDrag} */ (K.drag); if (d.sec == null || !d.moved) return; const merge = { merge: 'drag:' + d.t0 };
      if (d.mode === 'stretch') C.exec('section.bars', { k: d.sec, bars: d.bars0 + Math.round((mx - d.x0) / (bw*(s.sections[d.sec].repeat || 1))) }, merge);
      else { const k = secAt(mx); if (k >= 0 && k !== d.sec) { C.exec('section.move', { k: d.sec, to: k }, merge); d.sec = k; } } },
    dbl: mx => { const k = secAt(/** @type {number} */ (mx)); if (k >= 0) { K.menu=null; C.exec('scene.rename', { i: E.sceneIndex(s, s.sections[k].scene) }); } },
    wheel: vwheel, hwheel });
  y += sh + 2;
  if (songPlaying) { const px = bx(pb); if (px >= gx && px <= gx + gw) { G.fill(px, sy, 2, sh, 'play'); G.fill(px - 3, sy, 8, 4, 'play'); } }
  if (form) { formView(c.x + 6, y + 2, c.w - 12, c.y + c.h - y - 8, at, songPlaying ? pb : -1, starts); return; }
  // Beat positions belong to this occurrence of the scene. Reordering
  // moves the clip with it. An omitted beat follows the section end.
  if (!perf) {
    const ty=y, th=20;
    const app=window.S88App;
    G.fill(gx,ty,gw,th,'g2'); G.clip(gx,ty,gw,th);
    s.sections.forEach((section,k)=>{
      const end=starts[k]+section.bars*(section.repeat||1), right=bx(end);
      if (right<gx || bx(starts[k])>gx+gw) return;
      G.fill(right-1,ty,1,th,'g6');
      const tr=section.transition;
      if (!tr) {
        if (K.over(bx(starts[k]),ty,right-bx(starts[k]),th)) G.icon('plus',right-14,ty+4,'g10',null,12);
        return;
      }
      const {span,first}=app.transitionWindow(k,starts[k]);
      if (!span) { G.icon('rx:SPLICER',right-14,ty+4,'g7',null,12); return; }
      const l=bx(first), width=span*bw;
      G.fill(l,ty+2,width,th-4,'amber');
      if (width>=6) {
        G.frame(l,ty+2,width,th-4,'black');
        for (const xx of [l+2,l+width-3]) G.fill(xx,ty+6,1,th-12,'amberd');
      }
      const ic=(tr.source && app.splIcon(tr.source)) || app.txIcon(tr.mode);
      if (width>=22) G.icon(ic,l+5,ty+4,'ink',null,12);
      if (width>40) K.elide('song.txn'+k,l+20,ty+th/2,width-25,tr.title || tr.mode,'ink','small');
    });
    G.unclip();
    const drag=K.drag?.moved && K.drag.tx;
    const windowNow=drag && s.sections[drag.k] && app.transitionWindow(drag.k,starts[drag.k]);
    const caption=windowNow?'BAR '+(Math.floor(windowNow.first)+1)+'.'+(windowNow.first%1*4+1)+'  /  '+windowNow.span*4+(windowNow.span===.25?' BEAT':' BEATS'):'TRANSITIONS';
    K.button('song.autotx',c.x+2,ty,gx-c.x-6,th,{cmd:'section.autoTx',label:caption,icon:null,font:'small',flat:true});
    const target=(/** @type {number} */ mx)=>{
      const k=secAt(mx), section=s.sections[k];
      if (!section?.transition) return null;
      const {first,span,lead}=app.transitionWindow(k,starts[k]);
      const dx=mx-bx(first), width=span*bw, grip=Math.min(6,width/3);
      const pad=width<12?3:0;
      if (!span || dx < -pad || dx>width+pad) return null;
      return {k,mode:dx<grip?'left':dx>=width-grip?'right':'move',from:(first-starts[k])*4,
        beats:span*4,min:lead*4,max:section.bars*(section.repeat||1)*4};
    };
    const hover=target(K.mouse.x);
    K.region(gx,ty,gw,th,{id:'song.tx',cursor:hover && hover.mode!=='move'?'ew':'hand',
      cmds:['section.transition','section.txLen','spl.open','section.select','go.design'],
      tip:(hover?app.transitionWindow(hover.k,starts[hover.k]).where+'. ':'')+'Click to choose, drag to move, pull either edge by beats',
      down:mx=>{
        const d=/** @type {KitDrag} */ (K.drag);
        d.tx=target(mx); d.sec=secAt(mx);
        if (d.sec>=0) C.exec('section.select',{k:d.sec});
      },
      move:mx=>{
        const d=/** @type {KitDrag} */ (K.drag), t=d.tx;
        if (!t) return;
        // At minimum zoom a beat is only two pixels.
        if (Math.abs(mx-d.x0)>=bw/4) d.moved=true;
        if (!d.moved) return;
        const delta=Math.round((mx-d.x0)*4/bw);
        let a=t.from,b=a+t.beats;
        if (t.mode==='left') a=clamp(a+delta,t.min,b-1);
        else {
          b=clamp(b+delta,t.mode==='move'?t.min+t.beats:a+1,t.max);
          if (t.mode==='move') a=b-t.beats;
        }
        C.exec('section.txLen',{k:t.k,beat:b===t.max?-1:a,beats:b-a},{merge:'drag:'+d.t0});
      },
      up:(mx,my,d)=>{ if (d && !d.moved && d.sec>=0) txMenu(d.sec,mx); },
      wheel:vwheel,hwheel });
    y += th + 2;
  }
  // the chord lane: each section's scene's chords; a chord picked opens its editor under the lane (ARRANGE view)
  if (!perf) {
    V.chordLane(c.x, y, 22, gx, gw, labW, bx, bw, b0, visBars, hwheel, vwheel);
    // the chosen section's chords by the sequence's name, a menu on the lane's head (scene.prog; NEW SEQUENCE FROM HERE)
    if (s.sections[at]) { const k = E.sceneIndex(s, s.sections[at].scene), pr = V.progOfScene(s, s.scenes[k]);
      K.menuButton('song.chprog', c.x + 8, y + 2, labW - 12, 18, { cmd: 'menu.sceneProg', icon: 'chord', font: 'small', iconSize: 12, menuW: 220, label: G.fit(String((pr && pr.name) || 'CHORDS'), labW - 36, 'small'),
        tip: 'Section ' + (at + 1) + ' plays ' + String((pr && pr.name) || 'the first sequence') + '. Choose its chords by name', items: () => window.S88App.sceneProgItems(s, k) }); }
    y += 24;
    if (U.chords.sel >= 0 && U.page === 'arrange') y += V.chordEditor(c.x + 8, y + 2, c.w - 16) + 2;
    const auto = /** @type {any} */ (window.S88App).auto;
    if (auto && auto.state.showArrange && /** @type {any} */ (V).autoLane) {
      const aLanes = auto.lanes();
      const activeLane = aLanes.find((/** @type {any} */ l) => l.id === auto.state.selId) || aLanes[0] || null;
      const ah = 92;
      /** @type {any} */ (V).autoLane({ x: c.x + 8, y: y + 2, w: c.w - 16, h: ah },
        activeLane ? activeLane.target : { track: U.track | 0, param: 'cutoff', label: 'FILTER' },
        { pfx: 'arr.auto', b0, visBars, showAdd: true, lane: activeLane });
      y += ah + 6;
    }
  }
  // ---- the tracks: names (or, in PERFORM, a header and the bars) on the left, never under a cell; the cells derived
  // from the sections' scenes. A PERFORM row opened to all its controls is taller
  const guide = !perf && c.y + c.h - y >= s.tracks.length * 16 + 46 ? 42 : 0;
  // (PERFORM: the scenes' map under the rows, where there is room for it and the rows)
  const n = s.tracks.length, scH = perf && V.perfSlides() ? K.SB() + 2 : 0, mapH = perf && c.y + c.h - y - 4 - scH >= n * 30 + 130 ? 130 : 0, avail = c.y + c.h - y - 4 - guide - scH - mapH, extra = perf && U.perform.open >= 0 && U.perform.open < n ? V.perfRowH(U.perform.open, 0) : 0;
  // the rows share the height left (no gap under eight), up to ROW_MAX a row; the pixels a division leaves over go a
  // pixel each to the first rows, so the last row ends on the page's foot
  const ROW_MAX = 96, room = perf ? avail - extra : avail, rowH = Math.max(perf ? 18 : 16, Math.min(ROW_MAX, Math.floor(room / n)));
  const spare = rowH < ROW_MAX ? Math.max(0, room - rowH * n) : 0, bases = s.tracks.map((t, ti) => rowH + (ti < spare ? 1 : 0));
  const rowHs = s.tracks.map((t, ti) => perf ? V.perfRowH(ti, bases[ti]) : bases[ti]), rowYs = /** @type {number[]} */ ([]); { let yy = y; rowHs.forEach(h => { rowYs.push(yy); yy += h; }); }
  const gridH = rowHs.reduce((a, b) => a + b, 0), rowAt = (/** @type {number} */ my) => { for (let ti = 0; ti < n; ++ti) if (my < rowYs[ti] + rowHs[ti]) return ti; return n - 1; };
  if (typeof goal?.k==='number' && s.sections[goal.k]) {
    const listening=window.S88App.help.listening();
    const k=listening?.section ?? goal.k, sec=s.sections[k], left=bx(starts[k]);
    const x=Math.max(gx,left+1), w=Math.min(gx+gw,left+sec.bars*(sec.repeat || 1)*bw-1)-x;
    if (w>0 && (target==='section.launch' || (target==='section.bars' && k!==at) || (target==='section.unlink' && (k!==at || unlinkDone)))) spotlight={x,y:sy+2,w,h:sh-4};
    if (w>0 && listening && listening.progress>0)
      spotlight={x,y:sy+2,w,h:y+gridH-sy-2};
    if (w>0 && (target==='cell.set' || target==='cell.copyNotes') && typeof goal.t==='number' && rowHs[goal.t])
      spotlight={x,y:rowYs[goal.t]+2,w,h:rowHs[goal.t]-5};
  }
  if (spotlight) V.arrangeFocus={rect:spotlight,bottom:c.y+c.h-guide,right:c.x+c.w};
  // Keep the explanation on the clicked cell while the pointer moves through its menu.
  const item = K.menu?.id === 'song.cellmenu' ? K.menu.opts[0] : null;
  const cell = item && typeof item !== 'string' ? item.args : null;
  const overGrid = !K.menu && !K.drag && K.over(gx,y,gw,gridH);
  const focus = cell ? cell.k : overGrid ? secAt(K.mouse.x) : -1;
  const track = cell ? cell.t : overGrid ? rowAt(K.mouse.y) : -1;
  const alone = cell ? !!cell.alone : K.mouse.alt;
  const ruler=target==='section.bars' && lesson?.loopTrack!=null ? window.S88App.help.arrangeGoal()?.ruler : null;
  const trace = !ruler && !lesson?.guide && !perf && focus >= 0 && s.tracks[track] && s.tracks[track].mode !== 4
    ? window.S88App.cellScope(s,focus,track,alone) : null;
  const video = window.S88App.vid;
  if (guide && video.inUse(s) && !window.S88App.help.tut()) {
    const top = c.y + c.h - guide, end = E.songBars(s), { CHCOL } = window.S88App.vidParts;
    K.button('song.picture', c.x + 6, top, labW - 9, guide - 5, { cmd: 'arrange.picture', label: 'PICTURE' });
    G.clip(gx, top, gw, guide - 4);
    G.fill(gx, top, gw, guide - 4, 'well');
    const solo = CHCOL.some((_, i) => video.chan(s, i).solo);
    CHCOL.forEach((col, i) => {
      const ch = video.chan(s, i), py = top + i * 9 + 1;
      if (ch.mute || !ch.fader || (solo && !ch.solo)) return;
      for (const [a, b] of video.spans(s, i, end)) G.fill(bx(a), py, (b - a) * bw, 7, col);
      for (const q of video.cues(s)) if (q.ch === i) {
        const xx = bx(q.bar), w = /^WIPE/.test(q.do) ? (q.beats || 4) * bw / 4 : 2;
        G.fill(xx, py, 1, 7, 'white');
        if (/^WIPE/.test(q.do)) G.line(xx, py + (/IN$/.test(q.do) ? 6 : 0), xx + w, py + (/IN$/.test(q.do) ? 0 : 6), 'white', 1);
      }
    });
    if (songPlaying) G.fill(bx(pb), top, 2, guide - 4, 'play');
    G.unclip();
    K.region(gx, top, gw, guide - 4, { id: 'song.film', cmd: 'arrange.picture', cursor: 'finger', wheel: vwheel, hwheel,
      tip: 'Video filmstrip — click to jump to frame',
      click: mx => C.exec('arrange.picture', { step: Math.floor((b0 + (mx - gx) / bw) * 16) }) });
  } else if (guide && ruler) {
    K.loopRuler('song.turns',c.x+6,c.y+c.h-guide,c.w-12,ruler);
  } else if (guide) {
    const top = c.y + c.h - guide, scene = E.sceneOf(s, at);
    const linked = uses.filter(i=>i!==at).map(i=>i+1);
    const where = linked.slice(0,3).join(', ')+(linked.length>3?' +'+(linked.length-3):'');
    G.fill(c.x + 6, top, c.w - 12, guide - 4, 'g2');
    const bars = E.songBars(s);
    const pattern=trace && s.tracks[track].patterns[trace.pattern];
    const amount=pattern ? window.S88App.loopSpan(s.sections[focus],s.tracks[track].div,pattern.len).summary.toUpperCase()
      : s.sections.length + (s.sections.length===1?' SECTION   ':' SECTIONS   ') + bars + (bars===1?' BAR':' BARS');
    K.elide('song.len',c.x+14,top+11,150,amount,'amber','small');
    if (trace) {
      const tr = s.tracks[track], pat = tr.patterns[trace.pattern];
      const sections = (/** @type {number[]} */ list) => list.length === 1 ? 'section ' + (list[0]+1)
        : 'sections ' + list.slice(0,4).map(i=>i+1).join(', ') + (list.length>4 ? ' +'+(list.length-4) : '');
      K.elide('song.focus', c.x+14, top+28, 150, (focus+1)+'  '+tr.name, 'white', 'small');
      const map = pat ? pat.name+' ('+pat.len+(pat.len===1?' step':' steps')+') plays in '+sections(trace.notes)+'.'+(trace.notes.length>1 ? ' COPY NOTES to edit just section '+(focus+1)+'.' : '')
        : 'This track rests in section '+(focus+1)+'. Choose a pattern or start with NEW NOTES.';
      const cue = 'Choosing a pattern or REST changes '+sections(trace.choices)+'.'+(trace.choices.length>1 ? ' Option-click for one section.' : '');
      K.elide('song.map', gx+4, top+11, gw-8, map, 'white', 'ui');
      K.elide('song.cue', gx+4, top+28, gw-8, cue, 'g13', 'ui');
    } else {
      const step = !window.S88App.help.tut() && window.S88App.sceneGuide(s,at);
      const textW = gw - 8 - (step && step.action ? 114 : 0);
      if (step && step.action) K.button('song.step',gx+gw-110,top+7,106,24,step.action);
      let map='A scene picks a pattern per track. A section sets how many bars.';
      if (typeof goal?.k==='number' && s.sections[goal.k]) {
        const k=goal.k, targetScene=E.sceneOf(s,k);
        if (target==='section.unlink' && targetScene) {
          const places=E.sceneSections(s,k);
          map=places.length>1 ? targetScene.name+' is shared by sections '+places.map(n=>n+1).join(', ')+'.' :
            targetScene.name+' now belongs to section '+(k+1)+' alone.';
        }
        if (target==='cell.copyNotes' && typeof goal.t==='number' && s.tracks[goal.t]) {
          const tr=s.tracks[goal.t], {pattern,notes}=window.S88App.cellScope(s,k,goal.t,false);
          const pat=tr.patterns[pattern];
          map=pat ? tr.name+' · '+pat.name+(notes.length>1?' shares notes across sections '+notes.map(n=>n+1).join(', '):
            ' plays only in section '+(k+1))+'.' : tr.name+' rests in section '+(k+1)+'.';
        }
      }
      K.elide('song.map', gx + 4, top + 11, textW, map, 'white', 'ui');
      K.elide('song.focus', c.x + 14, top + 28, 150, scene ? (at + 1) + '  ' + scene.name : 'START HERE', 'white', 'small');
      const cue = lesson?.guide || (window.S88App.help.tut() ? 'Read down to hear the group. Read across to follow one instrument.'
        : !scene ? 'Choose ADD SECTION to put the current patterns in the song for four bars.'
        : step ? step.line+'  '+step.tip
        : linked.length ? 'Linked to '+where+'. UNLINK for different parts. COPY NOTES for different notes.'
        : 'Read down a column for the group. Follow a row to see one track change.');
      K.elide('song.cue', gx + 4, top + 28, textW, cue, 'g13', 'ui');
    }
  }
  G.well(gx, y, gw, gridH, 'well');
  G.clip(gx, y, gw, gridH);
  for (let b = first; b <= last; ++b) G.fill(bx(b), y, 1, gridH, b % 4 === 0 ? 'wellLine2' : 'wellLine');
  s.tracks.forEach((t, ti) => {
    const ty = rowYs[ti], rowH = rowHs[ti], col = G.TRACK[ti % 8];
    G.fill(gx, ty + rowH - 1, gw, 1, 'wellLine');
    if (t.mode === 4) { // an AUDIO track: its clips where they sit on the bars (section 44), its waveform in each
      (t.clips || []).forEach((q, k) => {
        const xx = bx((q.at || 0) / 16) + 1, ww = Math.max(3, V.clipSteps(q, s.bpm || 120) / 16 * bw - 2), tk = (M.takes || []).find(m => m.id === q.media);
        if (xx + ww < gx || xx > gx + gw) return;
        G.fill(xx, ty + 2, ww, rowH - 5, col); G.fill(xx, ty + 2, ww, 1, col + 'l'); G.frame(xx, ty + 2, ww, rowH - 5, 'black');
        if (tk && rowH >= 22 && V.audioWave) V.audioWave(xx + 1, ty + 12, ww - 2, rowH - 16, q.media, q.from || 0, q.len > 0 ? (q.from || 0) + q.len : tk.frames, 'ink');
        const vx = Math.max(xx, gx), vw = Math.min(xx + ww, gx + gw) - vx;
        if (vw > 16 && rowH >= 16) K.elide('song.au' + ti + '.' + k, vx + 3, ty + 8, vw - 6, tk ? tk.name : 'NO TAKE', 'ink', 'small');
      });
      return;
    }
    s.sections.forEach((x, k) => {
      const sc = E.sceneOf(s, k); if (!sc) return;
      const pi = sc.pats[ti], xx = bx(starts[k]) + 1, ww = x.bars * (x.repeat || 1) * bw - 2;
      if (xx + ww < gx || xx > gx + gw || pi == null || pi < 0) return;
      const p = t.patterns[pi]; if (!p) return;
      const ghost = E.isGhost(s, k), drop = t.mode === 3 ? E.scenePads(sc, ti) : 0, dim = drop | E.livePads(t); // (a drum track's pads the scene drops, or silent live: dimmed)
      const empty = !p.notes.length && !p.mangles?.length && !p.subs?.length && !p.lanes?.length && !drop;
      G.fill(xx, ty + 2, ww, rowH - 5, empty ? 'g3' : ghost ? col + 'd' : col);
      G.fill(xx, ty + 2, ww, 1, empty ? 'g6' : col + 'l');
      G.frame(xx, ty + 2, ww, rowH - 5, 'black');
      if (p.notes.length && rowH >= 22) {
        const scale=bw/stepsPerBar(t.div), origin=xx-1;
        const from=Math.max(0,(gx-origin)/scale);
        const to=Math.min(x.bars*(x.repeat||1)*stepsPerBar(t.div),(gx+gw-origin)/scale);
        eachHit(p,t.mode===3,from,to,(start,end,pitch,n)=>{
          const left=Math.min(xx+ww-1,Math.max(xx,origin+start*scale));
          G.fill(left,ty+rowH-7-pitch*(rowH-21),Math.max(1,Math.min(xx+ww,origin+end*scale)-left),2,
            (dim >> (n & 7)) & 1 ? 'g8' : col + (ghost ? '' : 'd'));
        });
      }
      const vx = Math.max(xx, gx), vw = Math.min(xx + ww, gx + gw) - vx;
      // a pattern with SUBs (section 19) carries their mark: three cards, at the cell's right; a scene that drops pads, the mute's
      const subs = p.subs && p.subs.length && vw > 30 && rowH >= 16, dropped = !!drop && vw > (subs ? 46 : 30) && rowH >= 16;
      if (subs) G.icon('sub', vx + vw - 15, ty + 3, 'ink');
      // the track sound this section changes to: S and its number on an amber tab at the cell's start
      const pc = (x.pc || [])[ti] != null ? (x.pc || [])[ti] : -1, pcw = pc >= 0 && vw > 30 ? (pc >= 9 ? 20 : 16) : 0;
      if (pcw) { G.fill(vx + 1, ty + 3, pcw - 2, 10, 'amber'); K.label('song.pc' + ti + '.' + k, vx + 1, ty + 8, pcw - 2, 'S' + (pc + 1), 'ink', 'small', 'center'); }
      if (dropped) G.icon('mute', vx + vw - 15 - (subs ? 16 : 0), ty + 3, ghost ? 'white' : 'ink');
      if (trace && ti === track && pi === trace.pattern) {
        G.fill(xx,ty+rowH-3,ww,2,k===focus?'white':'amber');
        // Break the white underline at each restart. Skip ticks when
        // zoomed out too far to keep the selected cell legible.
        const stride=p.len*bw/stepsPerBar(t.div);
        if (k===focus && stride>=5) {
          const firstLoop=Math.max(1,Math.ceil((gx-xx+1)/stride));
          for (let j=firstLoop;j*stride<ww+1 && xx+j*stride<gx+gw+1;j++)
            G.fill(Math.round(xx-1+j*stride),ty+rowH-3,1,2,'ink');
        }
      }
      const room=vw-6-pcw-(subs?16:0)-(dropped?16:0);
      const count=p.len+(p.len===1?' STEP':' STEPS');
      const ink=empty?'g11':ghost?'white':'ink', id=ti+'.'+k;
      const caption=empty && room>72 ? p.name+'  EMPTY' : p.name;
      const size=G.tw(count,'small')+8;
      const show=room>=size+G.tw(caption,'small');
      if (room > 10 && rowH >= 16) {
        K.elide('song.cl'+id,vx+3+pcw,ty+8,room-(show?size:0),caption,ink,'small');
        if (show) K.label('song.steps'+id,vx+3+pcw+room-size,ty+8,size,count,ink,'small','right');
      }
    });
  });
  if (songPlaying) { const px = bx(pb); if (px >= gx && px <= gx + gw) G.fill(px, y, 2, gridH, 'play'); }
  G.unclip();
  if (mapH) V.perfMap(c.x + 6, c.y + c.h - mapH + 2, c.w - 12, mapH - 4);
  if (perf) { s.tracks.forEach((t, ti) => V.perfRow(ti, c.x + 6, rowYs[ti], labW - 8, rowHs[ti], bases[ti])); if (scH) V.perfSlideBar(c.x + 6 + V.PERF_HEAD, y + gridH + 2, V.PERF_W, { x: c.x + 6 + V.PERF_HEAD, y: c.y, w: V.PERF_W, h: y + gridH - c.y }); } // (the area: from the names in the ruler down)
  else s.tracks.forEach((t, ti) => {
    const ty = rowYs[ti], rowH = rowHs[ti], col = G.TRACK[ti % 8], sel = ti === U.track;
    G.fill(c.x + 6, ty, labW - 8, rowH - 1, sel ? 'g13' : 'g11'); G.fill(c.x + 6, ty, K.STRIPE, rowH - 1, col);
    // the row is the track: name, mute, solo, each its one size at the row's foot (a taller row is grey above them, as
    // PERFORM's: V.rowFoot). What it follows of the chords is CHORDS's.
    const fw = 0, bh = Math.min(18, rowH - 3), by = V.rowFoot(ty, rowH, bh), silent = window.S88App.trackListen(s,t).silent;
    G.icon(D.MODE_ICON[t.mode] || 'mPOLY', c.x + 13, by + (bh - 12) / 2, silent ? 'g7' : 'ink');
    const cg = V.tableOpOf(ti) >= 0 && rowH >= 17 ? 20 : 0; // a TABLE operator: its little cube, the live point in it
    if (cg) V.cubeGlyph(ti, c.x + labW - 2 - fw - 40 - cg, by + Math.round((bh - 16) / 2), 'song.cube' + ti);
    K.elide('song.tn' + ti, c.x + 29, by + bh / 2, labW - 37 - fw - 40 - cg, t.name, silent ? 'g6' : 'ink');
    K.region(c.x + 6, ty, labW - 8 - fw - 40 - cg, rowH - 1, { id: 'song.trk' + ti, cursor: 'finger', cmds: ['track.select', 'track.rename'], tip: 'Select ' + t.name + ', ' + D.MODE_NAME(t.mode) + ' on MIDI channel ' + (t.midiCh || ti + 1), click: () => C.exec('track.select', { t: ti }), dbl: () => C.exec('track.rename', { t: ti }) });
    K.muteSolo(['song.m' + ti, 'song.s' + ti], ti, c.x + labW - 2 - fw - 40, by, K.MS_ROW, bh, { iconSize: 12 });
  });
  // a click on a cell: the patterns of that track, to play in that section (option: for this section alone)
  K.region(gx, y, gw, gridH, { id: 'song.grid', cursor: 'finger', cmds: ['menu.cell', 'cell.editNotes', 'cell.set', 'section.pc', 'arrange.scroll', 'go.audio'],
    tip: 'Choose the pattern a track plays in a section. Option-click: this section only',
    click: (mx, my) => {
      const ti0 = rowAt(my); if (s.tracks[ti0] && s.tracks[ti0].mode === 4) { V.selectTrack(ti0); C.exec('go.audio'); return; } // (an AUDIO track's clips: on AUDIO)
      const k = secAt(mx), ti = ti0; if (k < 0) return;
      const tr = s.tracks[ti], alone = K.mouse.alt;
      // the patterns; a sound change; on a drum track, then its pads: one dropped here is greyed (a click drops it or plays it again; the menu stays)
      const {hint,notes} = window.S88App.cellScope(s,k,ti,alone);
      const loops=window.S88App.cellLoops(s,k,ti);
      const items = () => /** @type {MenuItem[]} */ ([{ cmd: 'cell.newNotes', hint, args: { k, t: ti, alone } }, { cmd: 'cell.copyNotes', label: 'COPY NOTES', args: { k, t: ti }, hint: 'THIS SECTION' },
        { cmd: 'cell.editNotes', args: { k, t: ti }, hint: notes.length > 1 ? notes.length+' SECTIONS' : 'THIS SECTION' },
        { cmd: 'cell.set', args: { k, t: ti, p: -1, alone }, label: 'REST', hint, icon: 'del' }]).concat(tr.patterns.map((q, p) => ({ cmd: 'cell.set', args: { k, t: ti, p, alone }, label: q.name, icon: 'pPattern', hint: E.sceneOf(s, k)?.pats[ti] === p ? 'CURRENT' : hint })))
        .concat(loops.length?[{sep:true,label:'EDIT LOOP LENGTH'},...loops]:[])
        .concat((tr.sounds || []).length ? /** @type {MenuItem[]} */ ([{ sep: true, label: 'SOUND FOR THIS SECTION' }]).concat([-1].concat(Array.from({ length: /** @type {Sound[]} */ (tr.sounds).length + 1 }, (_, v) => v)).map(v => ({ cmd: 'section.pc', args: { k, t: ti, v }, label: v < 0 ? 'NO CHANGE' : (v + 1) + ' ' + soundName(s, ti, v) }))) : [])
        .concat(tr.mode !== 3 ? [] : /** @type {MenuItem[]} */ ([{ sep: true, label: 'PADS' }]).concat([0, 1, 2, 3, 4, 5, 6, 7].map(pad => { const off = (E.scenePads(E.sceneOf(M.song, k), ti) >> pad) & 1;
          return /** @type {MenuItem} */ ({ cmd: 'cell.pad', args: { k, t: ti, pad, alone }, label: V.padName(tr, pad), icon: off ? 'mixMute' : V.drumFace(tr,pad).icon || 'mDRUMS', col: off ? 'g7' : null, hint: off ? 'DROPPED' : '' }); })))
        .map(it => it.sep ? it : Object.assign(C.itemOpts(/** @type {string} */ (it.cmd), it.args), it));
      C.exec('section.select', { k }); V.selectTrack(ti);
      const open = () => { const list = items(); K.openMenu('song.cellmenu', mx, my + 4, loops.length?284:232, list, -1, i => { const it = list[i]; if (!it || !it.cmd) return; C.exec(it.cmd, it.args); if (it.cmd === 'cell.pad' && !/** @type {CommandArgs} */ (it.args).alone) open(); }, 1, 'cell.set'); };
      C.exec('menu.cell', { open });
    },
    wheel: (d, sh) => { if (K.mouse.meta) return C.exec('arrange.zoom', { d }); vwheel(d, sh); }, hwheel });
  void zwheel;
}
// ======================================================================= FORM (docs/HIG.md 13; docs/CUBE.md, case 4)
// The song's form as a path through its scenes. The scenes are fixed places (the cube's lattice is its marks): each
// stands where what it plays puts it (A.formOf: PARTS playing, NOTES a bar, the tune's PITCH), a map, not a value to
// set. The sections in order are the path; it is edited, never the places: a click on a scene adds a section of it
// after the chosen one, a place dragged to another scene plays that scene there, a double-click takes a section out,
// and along the RIBBON a place dragged goes earlier or later, and its grip over the line sets the bars before it. While the song plays its point walks the path with the
// transport (K.cube.songAt); stopped, it stays where the song stopped (PLAY goes on from that section; STOP again, back to
// section 1), and a section chosen since is the point. WIRE, SLICES and RIBBON, one strip.
const FORM_IDS = ['song.form.wire', 'song.form.slices', 'song.form.ribbon'];
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} at @param {number} pb the bar playing (-1: stopped) @param {number[]} starts */
function formView(x, y, w, h, at, pb, starts) {
  const s = M.song, A = window.S88App, f = A.formOf(s);
  /** the scene at a mark (the kit hands back a mark's own place), else the nearest @param {number[]} p */
  const sceneAt = p => { let best = -1, d0 = Infinity; f.at.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < d0) { d0 = d; best = i; } }); return { i: best, d: d0 }; };
  /** what is at a place: the scene there, else the scene it is nearest (the map has no other words) */
  const read = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ pz) => { const n = sceneAt([px, py, pz]);
    return n.i < 0 ? null : { label: (n.d < 5 ? '' : 'NEAR ') + s.scenes[n.i].name }; };
  /** @type {CubePathEdit} */
  const pe = { cmds: ['section.scene', 'section.scene', 'section.remove', 'section.move'],
    add: (i, p, mg) => { const n = sceneAt(p); if (n.i >= 0) C.exec('section.scene', { k: i, i: n.i, add: true }, mg ? { merge: mg } : {}); },
    move: (i, p, mg) => { const n = sceneAt(p); if (n.i >= 0 && s.sections[i] && s.sections[i].scene !== s.scenes[n.i].id) C.exec('section.scene', { k: i, i: n.i }, mg ? { merge: mg } : {}); },
    del: i => C.exec('section.remove', { k: i }),
    order: (i, to, mg) => C.exec('section.move', { k: i, to }, mg ? { merge: mg } : {}),
    // (a place's time is the section before it, in bars: the kit drags it where the places are free)
    time: (i, ms, mg) => { const q = s.sections[i - 1]; if (q) C.exec('section.bars', { k: i - 1, bars: clamp(Math.round(ms / f.barMs / (q.repeat || 1)), 1, 256) }, mg ? { merge: mg } : {}); },
    select: i => { if (i >= 0 && i < s.sections.length && i !== U.arrange.at) C.exec('section.select', { k: i }); } };
  FORM_IDS.forEach(id => { U.cubeSel[id] = at; });
  const path = { places: f.places, loop: -1, rel: -1, name: 'THE FORM' }, take = A.formTakeNow();
  // (REC: the take, PERFORM's: while it records, a click on a scene goes there and is the take's next place, the form faint beside it)
  const tk = take.list.filter((/** @type {any} */ q) => f.at[q.i]).map((/** @type {any} */ q, /** @type {number} */ k, /** @type {any[]} */ l) => { const p = f.at[q.i], prev = l[k - 1]; return { x: p[0], y: p[1], z: p[2], time: !prev ? 0 : prev.bar != null && q.bar != null && q.bar > prev.bar ? (q.bar - prev.bar) * f.barMs : 4 * f.barMs }; });
  /** @type {CubePathEdit} */
  const tpe = { cmds: ['form.go', 'form.go', 'form.go'], add: (i, p) => { const n = sceneAt(p); if (n.i >= 0) C.exec('form.go', { i: n.i }); },
    move: (i, p) => { const n = sceneAt(p); if (n.i >= 0 && take.list[i]) take.list[i].i = n.i; }, del: i => { take.list.splice(i, 1); } };
  // where the song is: walked along the form by the bar playing (one scene looping: its section's bar), else the chosen section
  // (stopped: where the song stopped, while its section is the one chosen; STOP again, section 1)
  const sb = U.arrange.stopBar, held = pb < 0 && sb != null && A.sectionAtBar(sb) === at ? sb : -1, bar = pb >= 0 ? pb : held;
  const here = f.places[at], live = bar >= 0 ? K.cube.songAt('song.form', path, { ms: bar * 4 * 60000 / Math.max(20, s.bpm || 120) }) : here ? [here.x, here.y, here.z] : null;
  const desc = (/** @type {CubeViewName} */ v) => /** @type {CubeDesc} */ ({ dims: [2, 2, 2], axes: ['PARTS PLAYING', 'NOTES A BAR', 'PITCH'], fmt: f.fmt, title: 'FORM', views: [v], bar: false, view: v, lattice: 'marks',
    marks: s.scenes.map((sc, i) => ({ name: sc.name, at: f.at[i] })), live, read, paths: take.on ? [{ places: tk, loop: -1, rel: -1, name: 'THE TAKE' }, path] : [path], edit: 0, pathEdit: take.on ? tpe : pe });
  K.cubeBar('song.form', x, y, w, Object.assign(desc('wire'), { of: FORM_IDS, viewButton: false, wander: { cmd: 'form.wander' },
    take: { cmd: 'form.take', on: take.on, tip: take.on ? 'Stop: the scenes gone to become the song\'s sections' : 'Record a take: click the scenes in turn, and the bars between them; again, the take is the form' } }));
  // WIRE the main one, SLICES beside it, the RIBBON (the form in time, its places dragged earlier or later) under both
  const cy = y + 18, ch = h - 18, rh = clamp(Math.round(ch * 0.28), 80, 120), th = ch - rh - 6, rw = Math.min(th + 40, Math.floor(w * 0.4)), cw = w - rw - 8;
  K.cube(FORM_IDS[0], x, cy, cw, th, desc('wire'));
  K.cube(FORM_IDS[1], x + cw + 8, cy, rw, th, desc('slices'));
  K.cube(FORM_IDS[2], x, cy + th + 6, w, rh, desc('ribbon')); // (each section a block named by its scene, its grip dragging its bars)
}
})();
