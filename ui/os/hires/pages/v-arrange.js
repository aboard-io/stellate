// STELLATE 88 page: ARRANGE (song version 3: the song is a chain of scenes). The scene lane on top: the sections in
// order, each a scene for some bars; the first of a scene solid, its later ones ghosts (outlined: the same scene,
// linked). Drag a section to reorder, its right edge to stretch it; duplicate it as a ghost, unlink a ghost, delete.
// Beneath, each track's row is derived: the pattern it plays in each section. Click a cell to choose (the scene
// changes, so its ghosts follow); option-click makes a new scene for that section alone. The chord track, the
// playhead. Left and right on a wheel or a trackpad (or shift and the wheel) scroll the timeline, always; everything
// along it is drawn inside it, never over the names or past its edge. Two views (14.3): ARRANGE, and PERFORM, where each
// track's row is its header and its performance bars (the SET) beside the patterns going by, a row opens to all of its
// controls, and the scenes are tiles to launch. ARRANGE monitors the master output. PERFORM keeps the live controls.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, X = window.S88Transport;
const clamp = Host.clamp;
const { eachHit, stepsPerBar, VIEWS, SIDE, BW, view, scrollTo, rnd, soundName } = window.S88App.arrangeParts; // (os/app/arrange.js)
V.add({ key: 'arrange', name: 'ARRANGE', icon: 'pSong', tip: 'Arrange the song as a chain of scenes, or perform it live', draw });
// the timeline has no scroll bar (the scroll lint, tests/ui/scroll.js, is told why): it is a canvas a person pans
// directly, by the wheel and a trackpad, and the playhead pans it when it follows; the ruler numbers the bars it shows
K.SCROLL_EXEMPT['^song\\.(ruler|scenes|grid|chords)$'] = "ARRANGE's timeline: panned directly by the wheel, a trackpad and the playhead; the ruler numbers the bars shown";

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

// Use the Video page's clock even before a song has saved video settings.
// pump only advances frames that are due, including during playback.
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function monitorPanel(x,y,w,h) {
  const vid=V.vid;
  G.bevel(x,y,w,h,true,'g12');
  x+=5; w-=10; y+=5; h-=10;
  const bottom=y+h-Math.max(168,92+M.song.tracks.length*11);
  K.label('mon.title',x,y+7,w,'VIDEO','ink','head');
  const vh=Math.round(w*vid.H/vid.W);
  G.well(x,y+18,w,vh,'well');
  if (!vid.ready() && vid.state!=='NONE') vid.load();
  vid.pump(K.now());
  const frame=vid.canvas();
  if (frame) G.imageSoft(frame,x+2,y+20,w-4,vh-4);
  else K.label('mon.empty',x,y+18+vh/2,w,vid.state==='NONE'?'NO VIDEO CHIP':'LOADING','g10','small','center');
  K.region(x,y+18,w,vh,{id:'mon.video',cmd:'go.vid',cursor:'hand',tip:'Open the video sequence',click:()=>C.exec('go.vid')});
  const top=y+vh+40, height=bottom-top-89;
  K.label('mon.master',x,top-10,w,'MASTER','ink','head');
  const samples=window.S88Web?.masterScope?.(), mix=M.status?.mix;
  G.well(x,top,w,height,'well');
  const mid=top+Math.floor(height/2);
  for (let i=1;i<8;i++) G.fill(x+Math.round(i*w/8),top+2,1,height-4,'wellLine');
  G.fill(x+2,mid,w-4,1,'wellLine2');
  if (samples) {
    let prev=mid;
    for (let i=0;i<w-4;i++) {
      const j=Math.floor(i*samples.length/(w-4)), end=Math.floor((i+1)*samples.length/(w-4));
      let lo=prev, hi=prev;
      for (let n=j;n<end;n++) {
        prev=mid-Math.round(clamp(samples[n],-1,1)*(height/2-3));
        lo=Math.min(lo,prev); hi=Math.max(hi,prev);
      }
      G.fill(x+2+i,lo,1,hi-lo+1,'lcdText');
    }
  }
  K.region(x,top,w,height,{id:'mon.scope',tip:'Master waveform, left and right summed to mono'});
  /** @param {number} i @param {string} label @param {number|undefined} value @param {string} tip */
  function row(i,label,value,tip) {
    const yy=top+height+4+i*16;
    const ok=value!=null && Number.isFinite(value) && value>-100;
    K.label('mon.name'+i,x,yy+7,w-43,label,'ink','small');
    K.label('mon.val'+i,x+w-43,yy+7,43,ok?value.toFixed(i===3?2:1):'--',ok && ((i===0 && value>=0)||(i===3 && value<0))?'rec':'ink','small','right');
    K.region(x,yy,w,16,{id:'mon.row'+i,tip});
  }
  row(0,'TRUE PEAK',mix?.truePeak,'True peak in dBTP. Red means zero or higher.');
  row(1,'LUFS M',mix?.lufsM,'Momentary loudness over 400 milliseconds');
  row(2,'LIMITER',mix?.limiter,'Limiter gain reduction in dB');
  row(3,'PHASE',mix && (mix.mid>-100 || mix.side>-100)?mix.corr:undefined,'Stereo correlation. Negative values warn of cancellation in mono.');
  row(4,'LUFS I',mix?.lufsI,'Integrated loudness since the meter reset');
  songSummary(x,bottom,w,y+h-bottom);
}

// The song at a glance: its length, tempo and key, then every track's level and what it plays through. Section
// commands live on the section itself (click it, or right-click for the menu).
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function songSummary(x,y,w,h) {
  const s=M.song, bars=E.songBars(s), secs=Math.round(bars*4*60/Math.max(1,s.bpm||120));
  K.region(x,y,w,h,{id:'mon.song',tip:'The song at a glance. Click a track to open it in Mix.'});
  K.label('mon.songHead',x,y+7,w,'SONG','ink','head');
  /** @param {number} i @param {string} label @param {string} value */
  const fact=(i,label,value)=>{
    const yy=y+16+i*13;
    K.label('mon.fact'+i,x,yy+6,48,label,'g4','small');
    K.elide('mon.factv'+i,x+48,yy+6,w-48,value,'ink','small','right');
  };
  fact(0,'LENGTH',bars+(bars===1?' BAR':' BARS')+' · '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'));
  fact(1,'TEMPO',((s.bpm||0)|0)+' BPM'+((s.swing||50)>50?' · SWING '+Math.round(s.swing)+'%':''));
  fact(2,'KEY',window.S88App.keyName());
  fact(3,'FORM',s.sections.length+' SECTIONS · '+s.scenes.length+' SCENES');
  const top=y+16+4*13+4, n=s.tracks.length, any=s.tracks.some(t=>t.solo);
  K.label('mon.mixHead',x,top+7,w,'MIX','ink','head');
  const rowH=Math.max(8,Math.min(13,Math.floor((y+h-top-16)/Math.max(1,n))));
  s.tracks.forEach((t,i)=>{
    const yy=top+16+i*rowH; if (yy+rowH>y+h) return;
    const silent=!!t.mute || (any && !t.solo), lev=Math.max(0,Math.min(100,t.level==null?80:t.level));
    G.fill(x,yy+1,3,rowH-2,G.TRACK[i%8]);
    const nw=Math.min(54,Math.floor(w*0.38));
    K.elide('mon.trk'+i,x+5,yy+rowH/2,nw-5,t.name,silent?'g6':'ink','small');
    const bx=x+nw, bw=w-nw-(t.inserts?.length?14:0);
    G.fill(bx,yy+2,bw,rowH-4,'well');
    G.fill(bx,yy+2,Math.round(bw*lev/100),2,silent?'g6':'g4');
    K.meter(bx,yy+4,bw,rowH-6,silent?0:M.meters && M.meters[i],{dim:silent,pad:0});
    if (t.inserts?.length) K.label('mon.fx'+i,x+w-12,yy+rowH/2,12,String(t.inserts.length),'g4','small','right');
    K.region(x,yy,w,rowH,{id:'mon.row.t'+i,cmd:'track.select',args:{t:i},cursor:'hand',tip:t.name+(silent?', silent':'')+', level '+C.fmt.db(lev)+(t.inserts?.length?', '+t.inserts.length+' inserts':''),
      click:()=>{ C.exec('track.select',{t:i}); C.exec('go.mix'); }});
  });
}

/** @param {Rect} r */
function draw(r) {
  const s = M.song;
  const perf = (U.arrange.view | 0) === 1;
  const c0 = V.header(r, perf ? 'PERFORM' : 'ARRANGE', perf ? 'pPerform' : 'pSong'), c = { x: c0.x, y: c0.y, w: c0.w - SIDE, h: c0.h };
  const hy = r.y + 4, at = U.arrange.at = clamp(U.arrange.at | 0, 0, Math.max(0, s.sections.length - 1)), A = { k: at };
  if (!perf) {
    K.button('song.add', r.x + 140, hy, 106, 18, { cmd: 'section.add', primary: true });
    K.button('song.ghost', r.x + 250, hy, 74, 18, { cmd: 'section.ghost', args: A });
    K.button('song.copy', r.x + 328, hy, 100, 18, { cmd: 'section.copy', args: A, label: 'COPY SCENE' });
    K.button('song.unlink', r.x + 432, hy, 74, 18, { cmd: 'section.unlink', args: A });
    K.button('song.del', r.x + 510, hy, 26, 18, { cmd: 'section.remove', args: A, label: '' });
    // the chosen section's length, to type (or drag its grip in the SCENES row)
    if (s.sections[at]) K.field('song.bars', r.x + 540, hy, 70, 18, { cmd: 'section.bars', args: { k: at, bars: (s.sections[at] || {}).bars || 1 }, get: () => (s.sections[at] || {}).bars || 1, set: v => C.exec('section.bars', { k: at, bars: v }), min: 1, max: 256, step: 1, def: 4, fmt: v => v + (v === 1 ? ' BAR' : ' BARS'), tip: 'Length of the chosen section, in bars' });
  } else V.PERF_SETS.forEach((/** @type {unknown} */ st, /** @type {number} */ v) => K.button('pf.set.' + v, r.x + 150 + v * 56, hy, 54, 18, { cmd: 'perform.set', args: { v }, col: 'amber', ink: 'ink', font: 'small' }));
  const zx = perf ? 382 : 618;
  K.button('song.zoomout', r.x + zx, hy, 22, 18, { cmd: 'arrange.zoom', args: { d: -1 } });
  K.button('song.zoomin', r.x + zx + 24, hy, 22, 18, { cmd: 'arrange.zoom', args: { d: 1 } });
  K.button('song.follow', r.x + zx + 52, hy, 26, 18, { cmd: 'arrange.follow', label: '' });
  V.trackTools(r.x + zx + 90, hy, 18); // (the tracks are the rows: no list beside the page)
  K.tabs('song.view', r.x + r.w - 126, hy, VIEWS.length * 60 - 2, 18, VIEWS.map((vw, v) => ({ id: 'song.view.' + v, cmd: 'arrange.view', args: { v }, icon: null })), { col: 'select', font: 'small' });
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
  if (!perf) monitorPanel(c0.x+c0.w-SIDE+2,c.y,SIDE-8,c.h-6);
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
    if (ghost) { G.fill(xx, sy + 2, ww, sh - 4, 'g2'); G.frame(xx, sy + 2, ww, sh - 4, col); G.frame(xx + 1, sy + 3, ww - 2, sh - 6, col); }
    else { G.fill(xx, sy + 2, ww, sh - 4, col); G.fill(xx, sy + 2, ww, 1, 'white'); G.frame(xx, sy + 2, ww, sh - 4, 'black'); }
    if (sel) G.frame(xx - 1, sy + 1, ww + 2, sh - 2, 'white');

    if (uses.length>1 && x.scene===s.sections[at].scene) G.fill(xx,sy+sh-4,ww,2,'amber');
    // the grip on its right edge: drag it to make the section longer or shorter (raised, three dots, its own colour)
    const gx2 = xx + ww - 5, gc = ghost ? col : col + 'd';
    G.fill(gx2, sy + 5, 4, sh - 10, ghost ? 'g3' : col); G.fill(gx2, sy + 5, 4, 1, ghost ? col : col + 'l'); G.fill(gx2, sy + 5, 1, sh - 10, ghost ? col : col + 'l'); G.fill(gx2 + 3, sy + 5, 1, sh - 10, 'black'); G.fill(gx2, sy + sh - 6, 4, 1, 'black');
    for (let q = 0; q < 3; ++q) { G.fill(gx2 + 1, sy + 10 + q * 4, 2, 1, gc); G.fill(gx2 + 1, sy + 11 + q * 4, 2, 1, ghost ? 'white' : col + 'l'); }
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
    C.exec('section.select', { k }); C.exec('menu.section', { open: () => K.openMenu('song.secmenu', mx, my + 4, 200, items.map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)), -1, j => C.exec(items[j].cmd, items[j].args), null, 'menu.section') }); };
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
    tip: perf ? 'Sections. Click one to play from it'
      : 'Click for transitions or playback. Drag to move, or drag the right edge to resize.',
    up: (mx, my, d) => {
      if (!d || d.moved || d.sec==null || d.mode!=='move') return;
      if (perf) C.exec('section.launch',{k:d.sec});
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
      tip:(hover?app.transitionWindow(hover.k,starts[hover.k]).where+'. ':'')+'Click to choose. Drag to move or pull either edge by beats. The right edge snaps to the section end.',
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
    y += 24;
    if (U.chords.sel >= 0 && U.page === 'arrange') y += V.chordEditor(c.x + 8, y + 2, c.w - 16) + 2;
  }
  // ---- the tracks: names (or, in PERFORM, a header and the bars) on the left, never under a cell; the cells derived
  // from the sections' scenes. A PERFORM row opened to all its controls is taller
  const guide = !perf && c.y + c.h - y >= s.tracks.length * 16 + 46 ? 42 : 0;
  const n = s.tracks.length, scH = perf && V.perfSlides() ? K.SB() + 2 : 0, avail = c.y + c.h - y - 4 - guide - scH, extra = perf && U.perform.open >= 0 && U.perform.open < n ? V.perfRowH(U.perform.open, 0) : 0;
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
      if (step && step.action) K.button('song.step',gx+gw-110,top+6,106,26,step.action);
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
  if (songPlaying) { const px = bx(pb); if (px >= gx && px <= gx + gw) { G.fill(px, sy, 2, sh, 'play'); G.fill(px - 3, sy, 8, 4, 'play'); } }
  if (perf) { s.tracks.forEach((t, ti) => V.perfRow(ti, c.x + 6, rowYs[ti], labW - 8, rowHs[ti], bases[ti])); if (scH) V.perfSlideBar(c.x + 6 + V.PERF_HEAD, y + gridH + 2, V.PERF_W, { x: c.x + 6 + V.PERF_HEAD, y: c.y, w: V.PERF_W, h: y + gridH - c.y }); } // (the area: from the names in the ruler down)
  else s.tracks.forEach((t, ti) => {
    const ty = rowYs[ti], rowH = rowHs[ti], col = G.TRACK[ti % 8], sel = ti === U.track;
    G.fill(c.x + 6, ty, labW - 8, rowH - 1, sel ? 'g13' : 'g11'); G.fill(c.x + 6, ty, K.STRIPE, rowH - 1, col);
    // the row is the track: name, mute, solo, FOLLOW, each its one size at the row's foot (a taller row is grey above
    // them, as PERFORM's: V.rowFoot)
    const fw = 36, bh = Math.min(18, rowH - 3), by = V.rowFoot(ty, rowH, bh), silent = window.S88App.trackListen(s,t).silent;
    G.icon(D.MODE_ICON[t.mode] || 'mPOLY', c.x + 13, by + (bh - 12) / 2, silent ? 'g7' : 'ink');
    const cg = V.tableOpOf(ti) >= 0 && rowH >= 17 ? 20 : 0; // a TABLE operator: its little cube, the live point in it
    if (cg) V.cubeGlyph(ti, c.x + labW - 2 - fw - 40 - cg, by + Math.round((bh - 16) / 2), 'song.cube' + ti);
    K.elide('song.tn' + ti, c.x + 29, by + bh / 2, labW - 37 - fw - 40 - cg, t.name, silent ? 'g6' : 'ink');
    K.region(c.x + 6, ty, labW - 8 - fw - 40 - cg, rowH - 1, { id: 'song.trk' + ti, cursor: 'finger', cmds: ['track.select', 'track.rename'], tip: 'Select ' + t.name + ', ' + D.MODE_NAME(t.mode) + ' on MIDI channel ' + (t.midiCh || ti + 1), click: () => C.exec('track.select', { t: ti }), dbl: () => C.exec('track.rename', { t: ti }) });
    K.muteSolo(['song.m' + ti, 'song.s' + ti], ti, c.x + labW - 2 - fw - 40, by, K.MS_ROW, bh, { iconSize: 12 });
    if (t.mode === 3 || t.mode === 4) return;
    { const fo = t.follow || 'DEGREE', on = fo !== 'OFF';
      K.menuButton('song.f' + ti, c.x + labW - 2 - fw, by, fw, bh, { cmd: 'menu.follow', icon: null, label: V.FOLLOW_SHORT[Math.max(0, V.FOLLOWS.indexOf(fo))], on, col: 'amber', ink: 'ink', inkOff: 'recDk', font: 'small', menuW: 210,
        tip: t.name + (on ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(ti) }); }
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
})();
