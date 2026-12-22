// LO-RES (spec 13.6, 13.7): the 320 x 200 mode, its pages, its lints, a finger on it, and the parity of the two
// screens. Each test starts and ends in HI-RES. A finger: touch pointer events, never the mouse.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, LO = V.lo, Doc = window.S88Doc, PT = window.S88App.paint;
  const T = {};
  const json = () => JSON.stringify(M.song);
  const closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; U.lo.sheet = null; U.lo.tip = null; U.lo.explain = 0; U.lo.numpad = null; U.lo.card = ''; U.lo.view = {}; U.lo.scr = {}; };
  // what a finger ran in these tests (touch events only): the touch walk counts it as reached by a finger too
  H.touched = H.touched || new Set();
  const byFinger = () => { const d0 = H.down, u0 = H.up, m0 = H.move, wrap = f => (x, y, o) => { const was = new Map(C.reached); try { return f(x, y, o); } finally { if (o && o.pointerType === 'touch') for (const [id, k] of C.reached) if (k !== (was.get(id) || 0)) H.touched.add(id); } };
    H.down = wrap(d0); H.up = wrap(u0); H.move = wrap(m0); return () => { H.down = d0; H.up = u0; H.move = m0; }; };
  const lores = async f => { closeAll(); C.exec('view.lores', { on: 1 }); H.frames(2); const undo = byFinger(); try { await f(); } finally { undo(); closeAll(); C.exec('view.lores', { on: 0 }); H.frames(2); } };
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
  const tap = (x, y) => { H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
  const hit = id => { const h = H.hit(id); if (!h) throw new Error('no control ' + id + ' on LO-RES ' + U.lo.tab + ' ' + JSON.stringify(U.lo.view) + ': ' + K.hits.map(q => q.id).slice(0, 60).join(' ')); return h; };
  const tapId = id => { H.frames(1); const h = hit(id); const [x, y] = H.center(h); tap(x, y); return h; };
  const drag = (h, x0, y0, x1, y1) => H.drag(x0, y0, x1, y1, 6, touch);
  const view = (page, v) => { C.exec('lo.view', { page, v }); H.frames(1); };
  const row = label => { H.frames(1); const s = U.lo.sheet, items = LO.sheetDef(s).items, i = items.findIndex(x => !x.head && (x.label === label || x.label.startsWith(label))); assert(i >= 0, 'a row ' + label + ' in ' + items.map(x => x.label));
    for (let k = 0; k < 30; ++k) { const h = H.hit('lo.sh.' + i); if (h && h.h >= 20) { tap(...H.center(h)); return; } s.sc.y += 28; s.sc.v = 0; H.frames(1); } assert.fail('row ' + label + ' never in view'); };
  T['lo-res: One Picture follows the second clip by touch through Mirror, bypass and a dissolve'] = () => lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help, vid=V.vid, ui={...vid.ui()};
    const guide=()=>tapId('lo.t.step');
    const at=n=>{ H.frames(2); if (help.stepReady()) tapId('lo.t.next'); assert.strictEqual(U.help.step,n); };
    const seek=step=>{const h=hit('lo.seq.ruler');tap(h.x+(step+.5)*h.w/128,h.y+12);};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await help.load();
      K.lint.clear(); K.cmdless.clear();
      LO.go('help'); H.frames(2); tapId('lo.hp.ch'); row('LEARN');
      tapId(K.hits.find(h=>h.cmd==='tutorial.start' && h.args.key==='mirror').id);
      guide(); tapId('lo.fl.d.0'); if (K.dialog) tapId('dlg.b1'); at(1);
      guide(); row('NEW PAINT'); at(2);
      guide(); const h=hit('paint.canvas');
      drag(h,h.x+h.w-10,h.y+10,h.x+h.w-50,h.y+65); at(2);
      assert.strictEqual(help.markGoal().hint,'Clear the right half.');
      tapId('lo.t.undo'); at(2);
      drag(h,h.x+10,h.y+10,h.x+13,h.y+12); at(2);
      assert.strictEqual(help.markGoal().hint,'Draw a longer stroke.');
      drag(h,h.x+10,h.y+10,h.x+50,h.y+65); H.frames(2); assert(help.stepReady());
      tapId('lo.t.undo'); at(2);
      C.exec('edit.redo'); at(3);
      tapId('lo.vd.views'); row('MIXER'); at(3);
      guide(); at(4); tapId('lo.seq.layer0'); at(5); tapId('lo.seq.solo'); at(6);
      seek(0); at(7); guide(); row('PAINT 1'); at(8);
      seek(32); at(9); guide(); row('PAINT 1'); at(10);
      seek(0); tapId('lo.seq.mangle'); row('MIRROR'); tapId('lo.trial.apply'); at(10);
      tapId('lo.t.undo'); at(10);
      guide();
      const items=LO.sheetDef(U.lo.sheet).items;
      assert.strictEqual(items.find(it=>!it.head).label,'MIRROR');
      row('MIRROR'); at(10); tapId('lo.trial.apply'); at(11);
      assert(!vid.cues(M.song)[0].mangle && vid.cues(M.song)[1].mangle.mirror);
      tapId('lo.t.undo'); guide(); row('MIRROR'); tapId('lo.trial.apply'); at(11);
      guide(); row('BYPASS'); at(12); assert(vid.cues(M.song)[1].mangle.bypass);
      tapId('lo.t.undo'); guide(); row('BYPASS'); at(12);
      guide(); row('RESTORE'); at(13);
      tapId('lo.t.undo'); guide(); row('RESTORE'); at(13);
      guide(); row('DISSOLVE'); at(14);
      tapId('lo.t.undo'); seek(40); at(14);
      guide(); row('DISSOLVE'); at(14);
      const r=hit('lo.seq.ruler'); drag(r,r.x+44,r.y+12,r.x+84,r.y+12); at(15);
      const shorten=()=>{guide(); tapId('lo.seq.length'); tapId('lo.np.1'); tapId('lo.np.OK');};
      guide(); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('Tap LEN')));
      LO.grid={w:320,h:480,d:2}; H.frames(2);
      const grip=hit('lo.seq.trim'), [gx,gy]=H.center(grip);
      assert.strictEqual(grip.trimEdge.start,0);
      drag(grip,gx,gy,gx-grip.trimEdge.unit,gy); H.frames(2);
      assert(help.stepReady());
      tapId('lo.t.undo'); at(15);
      C.exec('edit.redo'); at(16);
      LO.grid=null; H.frames(2);
      tapId('lo.t.undo'); H.frames(1);
      assert(H.texts.some(t=>t.s.includes('CLIP LENGTH')));
      seek(24); at(16);
      assert(H.texts.some(t=>t.s.includes('Tap LEN')));
      assert.strictEqual(help.clipTarget(help.step()).need,'trim');
      shorten(); at(16);
      seek(16); at(16); assert(help.fadeHint().includes('right'));
      seek(31); at(16); assert(help.fadeHint().includes('left'));
      C.exec('vid.cueBeats',{k:1,value:16}); seek(24); at(16);
      assert.strictEqual(help.guideBar(),4); seek(48); at(17);
      const [a,b]=vid.cues(M.song);
      assert.strictEqual(b.bar,1);
      assert(a.slot===b.slot && !a.mangle && b.mangle.mirror && !b.mangle.bypass && b.join);
      guide(); assert(K.dialog && K.edit); tapId('lo.kb.cancel'); tapId('lo.t.end');
      assert.deepStrictEqual([...K.lint.keys(),...K.cmdless],[]);
    } finally { LO.grid=null; C.exec('tutorial.stop'); vid.stopPreview(); V.setSong(original); U.vid=ui; }
  });
  T['lo-res: a guided drum row follows taps and Undo'] = () => lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help, track=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      LO.go('notes'); view('notes','grid'); U.lo.dtool=0;
      const t=help.tuts.find(t=>t.key==='acid'), s=t.steps.find(s=>s.hits && s.args.pad!==0);
      help.preview({...t,page:'notes',steps:[{...s,touch:['DRUMS','Try a hit.']}]});
      H.frames(2); tapId('lo.n.pad'+s.args.pad);
      for (const n of s.hits) tapId('lo.n.st'+(n-1));
      H.frames(1); assert(help.stepReady() && H.texts.some(t=>t.s==='NEXT'));
      tapId('lo.t.undo'); H.frames(1); assert(!help.stepReady());
      assert(H.texts.some(t=>t.s==='SKIP'));
      assert.deepStrictEqual(help.drumGoal().missing,[s.hits.at(-1)]);
    } finally { C.exec('tutorial.stop'); V.setSong(original); V.selectTrack(track); }
  });
  T['lo-res: an unlink watch opens the linked section without changing it'] = () => lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help;
    try {
      await help.load();
      C.exec('song.init',{},{confirmed:true});
      C.exec('section.ghost',{k:0}); C.exec('section.select',{k:0});
      const step=help.tuts.find(t=>t.key==='acid').steps.find(s=>s.cmd==='section.unlink');
      help.preview({key:'unlink',title:'UNLINK',page:'arrange',steps:[step]});
      H.frames(2);tapId('lo.t.step');
      assert.strictEqual(U.arrange.at,1);assert.strictEqual(U.lo.view.arrange,'section');
      assert(!help.stepReady());
      const button=K.hits.find(h=>h.cmd==='section.unlink');
      assert(button && button.h>=22,JSON.stringify(button));
      tapId(button.id);assert(help.stepReady());
      tapId('lo.t.undo');assert(!help.stepReady());
    } finally {C.exec('tutorial.stop');V.setSong(original);}
  });
  T['lo-res: a length watch opens the requested pattern and checks the keypad edit'] = () => lores(async () => {
    const original=V.clone(M.song), track=U.track, help=window.S88App.help;
    await help.load();
    try {
      C.exec('song.init',{},{confirmed:true});
      const step=help.tuts.find(t=>t.key==='minuet').steps.find(s=>s.cmd==='pattern.len');
      help.preview({key:'length',title:'STEPS',page:'notes',steps:[step]});
      V.selectTrack(0); H.frames(2);
      tapId('lo.t.step');
      assert.strictEqual(U.track,2);
      assert.strictEqual(U.lo.view.notes,'pattern');
      const set=n=>{
        const field=K.hits.find(h=>h.cmd==='pattern.len');
        assert(field,K.hits.map(h=>h.id).join(' '));
        tapId(field.id);
        tapId('lo.np.1'); tapId('lo.np.'+n); tapId('lo.np.OK');
      };
      set(3); assert(!help.stepReady());
      assert(H.texts.some(t=>t.s==='1 step shorter.'));
      set(2); assert(help.stepReady());
      tapId('lo.t.undo'); assert(!help.stepReady());
    } finally { C.exec('tutorial.stop'); V.setSong(original); V.selectTrack(track); }
  });
  const drumLesson=(key,finish)=>lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help, track=U.track, {page,stepTool,dtool,zoom,sx,sy,len}=U.lo;
    await help.load();
    const next=()=>{
      H.frames(2);
      assert(help.stepReady(),U.help.step+' '+help.step().cmd+' '+U.help.mistake+' '+JSON.stringify(help.stepGoal()));
      tapId('lo.t.next');
    };
    const guide=()=>tapId('lo.t.step');
    const field=(cmd,args={})=>hit(K.hits.find(h=>h.cmd===cmd && Object.keys(args).every(k=>h.args?.[k]===args[k]))?.id||cmd);
    try {
      K.lint.clear();K.cmdless.clear();
      LO.go('help');H.frames(2);tapId('lo.hp.ch');row('LEARN');
      for (const t of help.tuts) field('tutorial.start',{key:t.key});
      tapId(field('tutorial.start',{key}).id);
      guide();tapId('lo.fl.d.0');if(K.dialog)tapId('dlg.b1');next();
      guide();tapId(field('song.bpm').id);
      for(const d of String(help.step().args.value))tapId('lo.np.'+d);
      tapId('lo.np.OK');next();
      guide();row('1 ');next();
      guide();tapId(field('preset.load',{name:help.step().args.name}).id);next();
      while(help.step().hits) {
        guide();tapId('lo.n.pad'+help.step().args.pad);
        for(const n of help.step().hits)tapId('lo.n.st'+(n-1));
        next();
      }
      guide();next();
      await finish({help,guide,next,field});
      assert(!help.step());
      assert.deepStrictEqual([...K.lint.keys(),...K.cmdless],[]);
    } finally {C.exec('tutorial.stop');C.exec('transport.stop');V.setSong(original);V.selectTrack(track);Object.assign(U.lo,{page,stepTool,dtool,zoom,sx,sy,len});}
  });
  T['lo-res: Acid House by touch from drums to an independent bass pattern'] = () =>
    drumLesson('acid',async ({help,guide,next,field})=>{
      guide();row('2 ');next();
      guide();tapId(field('track.mode',{v:1}).id);next();
      guide();tapId(field('preset.load',{name:help.step().args.name}).id);next();
      guide();next();
      guide();tapId('lo.n.pgR');
      const count=help.step().steps.count;
      for(let i=0;i<count;i++)tapId('lo.n.sp'+i);
      next();
      guide();
      for(let i=0;i<count;i++)tapId('lo.n.sp'+i);
      assert(H.texts.some(t=>t.s==='Tap two side by side.'));
      for(let i=0;i<count;i++)tapId('lo.n.sp'+i);
      tapId('lo.n.pgL');
      assert.strictEqual(LO.stepPrompt(help.stepGoal()).id,'lo.n.pgR');
      tapId('lo.n.pgR');
      const note=hit(LO.stepPrompt(help.stepGoal()).id), [x,y]=H.center(note);
      drag(note,x,y,x,y-16);next();
      for(const cmd of ['step.slide','step.accent']){
        guide();const flag=hit(LO.stepPrompt(help.stepGoal()).id);
        assert.strictEqual(flag.cmd,cmd);
        tapId(flag.id);tapId('lo.t.undo');assert(!help.stepReady());tapId(flag.id);next();
      }
      guide();const cut=field('patch.value',{key:'cut'}),[cx,cy]=H.center(cut);
      tapId('lo.t.stop');const cut0=V.patch().cut;drag(cut,cx,cy,cx+10,cy); // (CUT across THE FILTER's cube, a pad: a press goes where it is pressed; brighter, stopped: not yet)
      assert(V.patch().cut>cut0,'brighter while stopped');assert(!help.stepReady() && help.sweepGoal().hint.includes('Play'));
      tapId('lo.t.play');H.frames(2);
      const edge=cut.x+cut.w-2;
      drag(cut,cx+10,cy,edge,cy); // (from where the point is now, to the pad's bright edge)
      assert.equal(help.sweepGoal().direction,1,JSON.stringify(help.sweepGoal()));
      assert(!help.stepReady() && H.texts.some(t=>t.s.includes('Brighter')));
      drag(cut,edge,cy,cx,cy);next();
      guide();next();
      guide();tapId(field('mix.smart').id);next();
      guide();row('LOOP');next();
      guide();tapId(field('section.unlink').id);next();
      guide();row('COPY NOTES');next();
      const opening=JSON.stringify(M.song.tracks[1].patterns[0]);
      guide();assert(!help.stepReady());
      const accent=hit(LO.stepPrompt(help.stepGoal()).id);
      assert.equal(accent.cmd,'step.accent');
      tapId(accent.id);assert(help.stepReady());
      tapId('lo.t.undo');assert(!help.stepReady());tapId(accent.id);next();
      assert.equal(JSON.stringify(M.song.tracks[1].patterns[0]),opening);
      guide();H.listenThrough();next();
      guide();tapId(field('file.save').id);assert(await H.until(()=>help.stepReady()));next();
    });
  T['lo-res: Rock by touch through the guitar entrance and disk export'] = () =>
    drumLesson('rock',async ({help,guide,next,field})=>{
      for(const t of [2,1]){
        guide();row((t+1)+' ');next();
        guide();tapId(field('preset.load',{name:help.step().args.name}).id);next();
        U.lo.zoom=2;U.lo.sy=0;U.lo.len=0;
        guide();
        const total=help.noteGoal().total;
        if (t===2) {
          const h=hit('lo.n.grid'), grid=V.tutorialGrid;
          for (const n of help.step().try.notes) {
            const y=grid.row(n.n);
            assert(y>=h.y && y+grid.height<=h.y+h.h,'show both pitches at maximum zoom');
          }
        }
        for(let i=0;i<total;i++){
          const goal=help.noteGoal(), grid=V.tutorialGrid, h=hit('lo.n.grid');
          const y=goal.pitch==null?h.y+h.h/2:grid.row(goal.pitch)+grid.height/2;
          const start=grid.x+(goal.first-.5)*grid.step, end=grid.x+(goal.last-.5)*grid.step;
          assert(y>=h.y && y<h.y+h.h && start>=h.x && end<h.x+h.w,'the target fits on screen');
          if (goal.pitch!=null) assert(H.texts.some(t=>t.s===V.noteName(goal.pitch) && t.x<h.x),'name the highlighted key');
          drag(h,start,y,end,y);H.frames(2);
          assert.strictEqual(help.noteGoal().count,i+1);
        }
        next();
      }
      guide();tapId('lo.ar.add');next();
      guide();tapId('lo.ar.ghost');next();
      guide();row('REST');next();
      const scenes=M.song.sections.map((_,k)=>window.S88Edits.sceneOf(M.song,k));
      assert.deepStrictEqual(scenes.map(s=>s.pats[2]),[-1,0,0]);
      assert.strictEqual(scenes[1].id,scenes[2].id);
      guide();H.listenThrough();next();
      guide();tapId(field('mix.smart').id);next();
      guide();
      const before=H.replyOverride;
      try {
        H.replyOverride=cmd=>cmd==='exportFile'?'':undefined;
        tapId(field('file.export').id);
        assert(await H.until(()=>U.help.mistake.includes('No export'),20000));
        assert(!help.stepReady());
      } finally {H.replyOverride=before;}
      tapId(field('file.export').id);
      assert(await H.until(()=>help.stepReady(),20000));
      assert.strictEqual(H.saved.exported.mime,'image/png');
      next();
      const saved=json();
      C.exec('file.rename',{value:'CHANGED'});
      assert.notStrictEqual(json(),saved);
      H.saved.importNext={name:'rock.png',base64:H.saved.exported.base64};
      await V.importSong();await H.tick(2);
      assert.strictEqual(json(),saved,'the disk reopens the full arrangement');
    });
  T['lo-res: Minuet by touch from setup through preset choices, beat lengths and Save'] = () => lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help, {zoom,sx,sy,len}=U.lo, track=U.track;
    await help.load();
    const next=()=>{
      H.frames(2);
      assert(help.stepReady(),U.help.step+' '+help.step().cmd+' '+U.help.mistake+' '+JSON.stringify(help.noteGoal()));
      tapId('lo.t.next');H.frames(2);
    };
    const guide=()=>tapId('lo.t.step');
    const tapCmd=cmd=>tapId(K.hits.find(h=>h.cmd===cmd)?.id||cmd);
    const type=n=>{for(const digit of String(n)) tapId('lo.np.'+digit);tapId('lo.np.OK');};
    try {
      K.lint.clear();K.cmdless.clear();
      LO.go('help');H.frames(2);tapId('lo.hp.ch');row('LEARN');
      tapId(K.hits.find(h=>h.cmd==='tutorial.start' && h.args.key==='minuet')?.id||'minuet');
      guide();tapId('lo.fl.d.0');if(K.dialog)tapId('dlg.b1');next();
      guide();tapCmd('song.bpm');type(96);next();
      guide();row('G');next();
      guide();row('MAJOR');next();
      for(const t of [2,3,1]) {
        guide();row(String(t+1)+' ');next();
        const name=help.step().args.name;
        guide();H.frames(2);
        const preset=K.hits.find(h=>h.cmd==='preset.load' && h.args?.name===name);
        assert(preset && preset.h>=20,'reveal '+name);
        tapId(preset.id);next();
        guide();tapCmd('pattern.len');type(12);next();
        U.lo.zoom=2;U.lo.sy=0;U.lo.len=0;guide();H.frames(2);
        const example=help.step().try.notes[0];
        for(let start=0;start<12;start+=example.l) {
          const goal=help.noteGoal(), grid=V.tutorialGrid, h=hit('lo.n.grid');
          const y=goal.pitch==null?h.y+h.h/2:grid.row(goal.pitch)+grid.height/2;
          const x=grid.x+(start+.5)*grid.step, end=x+(example.l-1)*grid.step;
          assert(y>=h.y && y<h.y+h.h && x>=h.x && end<h.x+h.w,'the whole gesture fits');
          if (t===2 && !start) {
            tap(x,y);H.frames(2);
            assert(!help.stepReady() && H.texts.some(q=>q.s==='Tap note. Draw again.'));
            tap(x,y);H.frames(2);
          }
          drag(h,x,y,end,y);H.frames(2);
        }
        next();
      }
      guide();next();tapId('lo.t.stop');
      guide();tapId('lo.ar.bars');type(3);next();
      guide();tapId('lo.ar.ghost');next();
      guide();H.listenThrough();next();tapId('lo.t.stop');
      guide();tapCmd('file.save'); assert(await H.until(()=>help.stepReady()));next();
      assert(!help.step());assert.deepStrictEqual(M.song.sections.map(s=>s.bars),[3,3]);
      assert.deepStrictEqual([...K.lint.keys(),...K.cmdless],[]);
    } finally {C.exec('tutorial.stop');C.exec('transport.stop');V.setSong(original);V.selectTrack(track);Object.assign(U.lo,{zoom,sx,sy,len});}
  });
  T['lo-res: The Return by touch, from Help through the ending and Save As'] = () => lores(async () => {
    const original=V.clone(M.song), help=window.S88App.help, {zoom,sx}=U.lo;
    await help.load();
    const next=()=>{H.frames(1); assert(help.stepReady() && H.texts.some(t=>t.s==='NEXT'),'ready at '+U.help.step); tapId('lo.t.next');};
    const step=()=>{ if (help.stepReady()) next(); tapId('lo.t.step'); };
    const draw=()=>{
      step();
      const h=hit('lo.n.grid'), drawFrame=H.G.frame;
      let lit;
      H.G.frame=(x,y,w,height,c)=>{
        if(y===h.y && c==='amber' && w<h.w) lit={x,w};
        return drawFrame(x,y,w,height,c);
      };
      try { H.frames(1); } finally { H.G.frame=drawFrame; }
      assert(lit,'show the step range on the touch grid');
      tap(lit.x+lit.w/2,h.y+h.h/2);
      assert(help.stepReady());
    };
    try {
      K.lint.clear(); K.cmdless.clear();
      LO.go('help'); H.frames(2); tapId('lo.hp.ch'); row('LEARN');
      tapId(K.hits.find(h=>h.cmd==='tutorial.start').id);
      step(); tapId('lo.fl.d.0');
      if (K.dialog) tapId('dlg.b1');
      H.frames(2); next(); assert.strictEqual(U.help.step,1);
      step(); row('3 KEYS'); draw();
      step(); row('4 PAD'); draw();
      next(); assert.strictEqual(U.help.step,5);
      step(); assert.strictEqual(U.lo.view.arrange,'section');
      tapId('lo.ar.bars'); tapId('lo.np.2'); tapId('lo.np.OK'); H.frames(2);
      assert(H.texts.some(t=>t.s==='2 loops') && H.texts.some(t=>t.s==='16 STEPS') && H.texts.some(t=>t.s==='2 BARS'));
      step(); tapId('lo.ar.ghost');
      assert(!help.stepReady());
      assert(H.texts.some(t=>t.s.includes('Repeat shares')));
      tapId('lo.t.undo'); step(); tapId('lo.ar.copy');
      step(); row('REST');
      step(); row('LOOP');
      next(); assert.strictEqual(U.help.step,9);
      step(); H.listenThrough(); tapId('lo.t.stop');
      step(); row('+ NEW NOTES');
      assert(!help.stepReady() && help.arrangeGoal()?.undo);
      assert(H.texts.some(t=>t.s.includes('New starts empty. Undo.')));
      tapId('lo.t.undo'); assert(!help.arrangeGoal()?.undo);
      step(); row('COPY NOTES');
      next(); assert.strictEqual(U.help.step,11);
      tapId('lo.t.undo'); assert.strictEqual(help.partAction(help.step().part),'cell.copyNotes');
      U.lo.zoom=2; U.lo.sx=0;
      draw(); assert(U.lo.sx>0,'scroll to the ending when zoomed in'); next(); assert.strictEqual(U.help.step,12);
      step(); H.listenThrough(); tapId('lo.t.stop');
      next(); assert.strictEqual(U.help.step,13);
      step(); assert(K.dialog && K.edit); tapId('lo.kb.cancel');
      tapId('lo.t.end'); assert(!help.tut()); assert(H.hit('lo.t.bpm'));
      assert.deepStrictEqual([...K.lint.keys(),...K.cmdless],[]);
    } finally { C.exec('tutorial.stop'); C.exec('transport.stop'); V.setSong(original); Object.assign(U.lo,{zoom,sx}); }
  });
  // every LO-RES view: each page and each of its views in each kind of track, every sheet
  const everyView = function* () {
    for (const mode of [3, 0, 1]) { V.selectTrack(trackOfMode(mode)); for (const p of LO.pages) { if (p.tab === 'more') C.exec('lo.card', { card: p.key }); else C.exec('lo.tab', { tab: p.key });
      for (const v of LO.viewsOk(p).length ? LO.viewsOk(p) : [{ key: null }]) { if (v.key) U.lo.view[p.key] = v.key; H.frames(1); yield p.key + '/' + (v.key || '') + ' (' + mode + ')'; } } }
    V.selectTrack(trackOfMode(0));
    for (const kind of Object.keys(LO.SHEETS)) { const sa = { kind, slot: 0, mode: 'move', page: 'notes', k: 0, t: 0, i: 0, cmd: 'song.scale', args: {} }; if (!C.can('lo.sheet', sa)) continue; C.exec('lo.sheet', sa); H.frames(1); yield 'sheet ' + kind; C.exec('lo.sheetClose'); }
    for (const z of [0, 1, 2]) { C.exec('lo.tab', { tab: 'notes' }); view('notes', 'grid'); U.lo.zoom = z; H.frames(1); yield 'notes zoom ' + z; } U.lo.zoom = 1;
    U.lo.tip = { text: 'A card', id: 'x' }; H.frames(1); yield 'a tip'; U.lo.tip = null;
    LO.numpad('BPM', Object.assign(C.bind('song.bpm'), { step: 1 })); H.frames(1); yield 'the number pad'; U.lo.numpad = null;
    C.exec('file.rename'); H.frames(1); yield 'the keyboard'; K.dialog = null; K.edit = null;
    K.openMenu('x', 10, 10, 100, V.songMenu().filter(it => !it.sep).map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)).concat([{ sep: true, label: 'MORE' }, 'A', 'B']), -1, () => {}, null, 'menu.song'); H.frames(1); yield 'a menu'; K.menu = null;
  };

  T['lo-res: view.lores switches the VDP-88 to 320 x 200 and back; which mode a screen opens in; HI-RES is as it was'] = async () => {
    assert.strictEqual(G.W, 1024); H.page('notes'); const hiHits = K.hits.length;
    await lores(async () => {
      assert.strictEqual(G.mode, 'lores'); assert.strictEqual(G.W, 320); assert.strictEqual(G.H, 200);
      assert.strictEqual(H.canvas.width, 320 * Math.round(G.S), 'the backing store a whole number of device pixels a logical pixel');
      assert(K.hits.every(h => h.x >= 0 && h.y >= 0 && h.x + h.w <= 320.5 && h.y + h.h <= 200.5), 'everything on the 320 x 200 screen');
      assert.strictEqual(U.lo.tab, 'notes', 'it opens on the page you were on');
    });
    assert.strictEqual(G.W, 1024); assert.strictEqual(G.H, 640); assert.strictEqual(U.page, 'notes');
    H.frames(1); assert.strictEqual(K.hits.length, hiHits, 'HI-RES draws as before');
    assert(LO.query('?lores=1') === true && LO.query('?tracks=4&lores=1') === true && LO.query('?lores=0') === false && LO.query('?lores=10') === null && LO.query('') === null, '?lores=1 and ?lores=0');
    assert(LO.phone(390, 844, true) && LO.phone(844, 390, true) && LO.phone(834, 1194, true) && !LO.phone(1194, 834, true) && !LO.phone(800, 600, false), 'a phone-sized touch screen opens in LO-RES; a mouse never by itself');
    assert.strictEqual(C.get('view.lores').scope, 'global', 'everywhere (and the native app\'s View menu sends it)');
    // remembered in a browser; never in the plugin
    const st = {}, plug = M.plugin; M.plugin = false; global.localStorage = { getItem: k => st[k] == null ? null : st[k], setItem: (k, v) => { st[k] = String(v); } };
    try {
      C.exec('view.lores', { on: 1 }); assert.strictEqual(st['s88.lores'], '1', 'the choice is kept'); assert.strictEqual(LO.startMode(), true, 'and the next visit opens in it');
      C.exec('view.lores', { on: 0 }); assert.strictEqual(LO.startMode(), false);
      M.plugin = true; delete st['s88.lores']; assert.strictEqual(LO.startMode(), false, 'the plugin: never by itself'); C.exec('view.lores', { on: 1 }); assert.strictEqual(st['s88.lores'], undefined, 'nor remembered'); C.exec('view.lores', { on: 0 });
    } finally { M.plugin = plug; delete global.localStorage; H.frames(2); }
    // the plugin on iOS (the iPhone app, the AUv3): a phone opens in LO-RES, an iPad (its web view says Macintosh) in HI-RES
    const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', maxTouchPoints: 5 };
    const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)', maxTouchPoints: 5 };
    assert(LO.ios(iphone) && LO.ios(ipad) && !LO.ios({ userAgent: ipad.userAgent, maxTouchPoints: 0 }) && !LO.ios(null), 'iOS and iPadOS told from a Mac');
    const had = Object.getOwnPropertyDescriptor(global, 'navigator'), size = [global.innerWidth, global.innerHeight], plug2 = M.plugin;
    try {
      M.plugin = true; Object.defineProperty(global, 'navigator', { value: iphone, configurable: true, writable: true }); global.innerWidth = 852; global.innerHeight = 393;
      assert.strictEqual(LO.startMode(), true, 'the iOS plugin on a phone: LO-RES by itself');
      global.innerWidth = 1194; global.innerHeight = 834; assert.strictEqual(LO.startMode(), false, 'on an iPad: HI-RES');
    } finally { M.plugin = plug2; if (had) Object.defineProperty(global, 'navigator', had); else delete global.navigator; global.innerWidth = size[0]; global.innerHeight = size[1]; }
  };

  T['lo-res: every page, view, card and sheet draws in every kind of track at every width (320, 360, 400, 433) and held upright (320 by 400, 480, 560, 640); no overflow, every target a command with a tooltip, nothing overlaps, nothing off its page, every target at least 26 px'] = async () => {
    await lores(async () => {
      K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); V.errors.length = 0;
      const over = [], icon0 = G.icon, missing = new Set(), words = new Set(); let n = 0;
      G.icon = (name, ...rest) => { if (!G.hasIcon(name)) missing.add(name); return icon0(name, ...rest); };
      try {
        const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
        for (const { w, h: gh } of grids) {
          LO.grid = { w, h: gh, d: 2 }; H.frames(1); assert.strictEqual(G.W, w, 'the grid ' + w + ' wide'); assert.strictEqual(G.H, gh, 'the grid ' + gh + ' high'); assert.strictEqual(G.D, 2);
          assert.strictEqual(LO.TABY, gh - 28, 'the tabs at the bottom'); assert.strictEqual(LO.R.h, gh - 28 - LO.TOP, 'the page between');
          for (const v of everyView()) { n++; K.overlaps.clear(); K.overlapCheck().forEach(o => over.push(w + ' ' + v + ': ' + o)); assert(K.hits.length > 6, v + ' has controls');
            // (the text lint: the view drawn once more with every string recorded: none over another, none across a control's edge)
            G.texts = []; G.clips = []; H.frames(1); const texts = G.texts; G.texts = null; K.textCheck(texts, K.hits).forEach(t => words.add(w + 'x' + gh + ' ' + v + ': ' + t));
            const off = K.hits.filter(h => !h.layer && (h.x + h.w > w + 0.5 || h.y + h.h > gh + 0.5)); assert.deepStrictEqual(off.map(h => h.id), [], w + 'x' + gh + ' ' + v + ': off the edge'); }
          // (wider: the room goes to the page, not to a gap on the right)
          C.exec('lo.tab', { tab: 'mix' }); H.frames(1); assert(K.hits.some(h => !h.layer && h.y > LO.TOP && h.y < LO.TABY && h.x + h.w > w - 40), w + ': MIX reaches the right edge');
        }
      } finally { G.icon = icon0; LO.grid = null; H.frames(1); }
      if (process.env.WORDS) console.log([...words].join('\n')); // (WORDS=1: every finding of the text lint, not the first thirty)
      assert(n > 480, n + ' views');
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual([...K.cmdless], [], 'regions that name no command');
      assert.deepStrictEqual([...K.tipless], [], 'controls without a tooltip');
      assert.deepStrictEqual(over, [], 'controls that overlap');
      assert.deepStrictEqual([...missing], [], 'icons that do not exist');
      assert.deepStrictEqual([...words].slice(0, 30), [], 'words drawn over other words, or across a control\'s edge (' + words.size + ')');
    });
  };

  T['lo-res: the pixel rule at two dots a pixel: on a screen of 4 device px a logical pixel, everything drawn lands on the dot grid, no line thinner than a dot, the words at Departure Mono 11 and 22 and the two-dot icons used'] = async () => {
    await lores(async () => {
      const dpr0 = global.devicePixelRatio, off = new Map(), thin = [], fonts = new Set(), on = v => Math.abs(v * G.D - Math.round(v * G.D)) < 1e-6;
      const note = (k, a) => { if (!a.every(on)) { const key = k + ' ' + a.map(v => +v.toFixed(3)).join(','); off.set(key, (off.get(key) || 0) + 1); } };
      const line0 = G.line, poly0 = G.poly, ring0 = G.ring, icon0 = G.icon; let big = 0;
      G.line = (a, b, c2, d2, col, wd) => { if (wd != null && wd * G.D < 1 - 1e-9) thin.push('line ' + wd); return line0(a, b, c2, d2, col, wd); };
      G.poly = (pts, col, wd, ...r) => { if (col && wd != null && wd * G.D < 1 - 1e-9) thin.push('poly ' + wd); return poly0(pts, col, wd, ...r); };
      G.ring = (a, b, r2, col, wd, ...r) => { if (wd != null && wd * G.D < 1 - 1e-9) thin.push('ring ' + wd); return ring0(a, b, r2, col, wd, ...r); };
      G.icon = (name, x, y, ink, acc, size = 12) => { const e = G.ICONS[name]; if (e && !Array.isArray(e) && e[size * 2]) big++; return icon0(name, x, y, ink, acc, size); };
      try {
        global.devicePixelRatio = 4; G.resize(); H.frames(1);
        assert.strictEqual(G.S, 4 * 1, 'two device px a dot: ' + G.S); assert.strictEqual(G.D, 2);
        H.spy((k, a, font) => { if (k === 'fillText') { note('text', [a[1], a[2]]); fonts.add(font); } else note(k, k === 'drawImage' ? a.slice(-4) : a); });
        for (const w of [320, 433]) { LO.grid = { w, d: 2 }; H.frames(1); for (const v of everyView()) void v; }
      } finally { H.spy(null); G.line = line0; G.poly = poly0; G.ring = ring0; G.icon = icon0; LO.grid = null; global.devicePixelRatio = dpr0; G.resize(); H.frames(1); }
      assert.deepStrictEqual([...off.keys()].slice(0, 12), [], 'drawn off the dot grid');
      assert.deepStrictEqual(thin, [], 'lines thinner than a dot');
      // (the words at the desk's size: Departure Mono 11 and 22, a font pixel a logical pixel, two dots; nothing finer)
      assert([...fonts].every(f => /^(11|22)px "Departure Mono"|Pixelify/.test(f)) && [...fonts].some(f => /^11px/.test(f)) && [...fonts].some(f => /^22px/.test(f)), 'the faces: ' + [...fonts].join(' | '));
      assert(big > 100, 'the icons\' two-dot drawings: ' + big);
    });
  };

  T['lo-res parity (13.7): every command has a LO-RES way in or a reason; every HI-RES page a LO-RES page; nothing stale'] = async () => {
    const p = LO.parity();
    assert.deepStrictEqual(p.missing, [], 'commands with no LO-RES way in and no reason in LO.EXCLUDE (ui/os/lores/lo-parity.js): give each a page (LO.add covers) or a reason');
    assert.deepStrictEqual(p.stale, [], 'reasons in LO.EXCLUDE for commands that no longer exist');
    assert.deepStrictEqual(p.nothing, [], 'covers that name no command');
    assert.deepStrictEqual(p.pages, [], 'HI-RES pages with no LO-RES page standing for them (LO.add hi)');
    assert.deepStrictEqual(p.features, [], 'HI-RES features shown on a LO-RES page that does not exist (LO.FEATURES)');
    for (const [id, why] of Object.entries(LO.EXCLUDE)) assert(why && why.length > 12, id + ': a reason in words');
    for (const pg of LO.pages) { assert(pg.tab === 'more' || LO.TABS.some(t => t.key === pg.tab), pg.key + ': a tab or MORE'); if (pg.hi) assert(V.page(pg.hi), pg.key + ' stands for HI-RES ' + pg.hi); }
    // a command added without a LO-RES way in is caught
    C.def({ id: 'test.newThing', label: 'NEW THING', noIcon: 'a test', tip: 'A test', gen: () => ({}), run: () => null });
    try { assert.deepStrictEqual(LO.parity().missing, ['test.newThing'], 'a new command with no way in fails the test'); LO.EXCLUDE['test.newThing'] = 'a test of the parity test itself'; assert.deepStrictEqual(LO.parity().missing, []); }
    finally { delete LO.EXCLUDE['test.newThing']; C.unregister ? C.unregister('test.newThing') : null; }
  };

  T['lo-res: the target lint sees a target smaller than a finger'] = async () => {
    await lores(async () => {
      K.lint.clear(); const h0 = K.hits.length;
      K.region(10, 40, 18, 40, { id: 'tiny', click() {}, tip: 't', cmd: 'transport.play' });
      LO.targetLint(h0);
      assert(K.lint.has('target:tiny'), 'an 18 px target is too small');
      K.lint.clear(); H.frames(1); assert.strictEqual(K.lint.size, 0);
    });
  };

  T['lo-res: touch: a tap runs a tab; a long press says what a thing does and does not run it; ? then a tap says, too; a second finger is ignored'] = async () => {
    await lores(async () => {
      tapId('lo.tab.mix'); assert.strictEqual(U.lo.tab, 'mix'); assert.strictEqual(U.page, 'mix', 'MIX is HI-RES\'s MIX');
      assert(!K.mouse.inside, 'a finger lifted: no pointer drawn');
      V.selectTrack(trackOfMode(3)); tapId('lo.tab.notes'); view('notes', 'grid'); U.pad = 0; U.lo.dtool = 0; H.frames(1);
      const before = json(), h = hit('lo.n.st3'), [x, y] = H.center(h);
      H.frames(1); H.down(x, y, touch); H.wait(700); H.frames(1);
      assert(U.lo.tip && /step 4/i.test(U.lo.tip.text), 'the card says what the step does: ' + (U.lo.tip && U.lo.tip.text));
      H.up(x, y, touch); H.frames(1);
      assert.strictEqual(json(), before, 'the long press did not put a hit there');
      tap(x, y); assert.strictEqual(U.lo.tip, null, 'the next tap closes the card');
      assert.notStrictEqual(json(), before, '... and a tap puts a hit there'); V.undo(); assert.strictEqual(json(), before, 'one undo');
      tapId('lo.info'); assert.strictEqual(U.lo.explain, 1);
      tap(x, y); assert.strictEqual(json(), before, 'in the info mode a tap only says'); assert(U.lo.tip && /step 4/i.test(U.lo.tip.text));
      tapId('lo.info'); assert.strictEqual(U.lo.explain, 0); tap(x, y); assert.notStrictEqual(json(), before, 'then taps play again'); V.undo();
      assert(!/[Dd]ouble-click|[Rr]ight-click/.test(LO.tipOf({ tip: 'Drag; double-click resets. Right-click for more. Click to edit' })), 'a finger\'s words');
      // a second finger on the glass: not a second pointer
      const h2 = hit('lo.n.st5'), [x2, y2] = H.center(h2), j0 = json();
      H.handlers.pointerdown(H.ev(x2, y2, { pointerType: 'touch', pointerId: 7, isPrimary: false })); H.handlers.pointerup(H.ev(x2, y2, { pointerType: 'touch', pointerId: 7, isPrimary: false })); H.frames(1);
      assert.strictEqual(json(), j0, 'a second finger does nothing'); tap(x2, y2); assert.notStrictEqual(json(), j0, 'the first one still works'); V.undo();
    });
  };

  T['lo-res: HELP: the manual a chapter at a time by touch; SHOW ME and BACK; a long press on a control opens it at that control'] = async () => {
    await window.S88App.help.load();
    await lores(async () => {
      tapId('lo.tab.more'); tapId('lo.more.help'); assert.strictEqual(U.page, 'help'); H.frames(1);
      tapId('lo.hp.ch'); row('SOUND'); assert.strictEqual(U.help.ch, 'sound', 'a chapter from the list');
      assert(K.hits.some(h => /^lo\.hp\.sound/.test(h.id)), 'its text, scrolling');
      tapId('lo.hp.show'); assert.strictEqual(U.page, 'sound', 'SHOW ME: its page'); assert.strictEqual(U.lo.card, 'sound');
      C.exec('help.open', { ch: 'icons' }); H.frames(2); assert.strictEqual(U.lo.card, 'help', 'HELP follows U.page');
      tapId('lo.hp.back'); assert.strictEqual(U.page, 'sound', 'BACK');
      // a long press on a control: HELP, the manual at its command, scrolled to it
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.play'); view('play', 'bars'); H.frames(1);
      const [x, y] = H.center(hit('lo.CUTOFF.' + t)); H.down(x, y, touch); H.wait(700); H.frames(1); H.up(x, y, touch); H.frames(1);
      const cmd = U.lo.tip.h.cmd; tapId('lo.tip.help');
      assert.strictEqual(U.page, 'help'); assert.strictEqual(U.help.cmd, cmd, 'at ' + cmd); assert(U.lo.scr['lo.hp.' + U.help.ch].y > 0 || U.help.ch === 'arrange', 'scrolled to it');
      tapId('lo.hp.back'); assert.strictEqual(U.lo.tab, 'play');
    });
  };

  T['lo-res: a value: the long press types it on the number pad, resets it, and on a destination modulates or automates it'] = async () => {
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.play'); view('play', 'bars'); U.lo.set = 0; H.frames(1);
      const bar = hit('lo.CUTOFF.' + t), [x, y] = H.center(bar);
      H.frames(1); H.down(x, y, touch); H.wait(700); H.frames(1); H.up(x, y, touch); H.frames(1);
      assert(U.lo.tip && U.lo.tip.h, 'the card'); assert(H.hit('lo.tip.type') && H.hit('lo.tip.reset') && H.hit('lo.tip.mod') && H.hit('lo.tip.auto'), 'TYPE, RESET, MODULATE, AUTOMATE');
      tapId('lo.tip.type'); assert(U.lo.numpad, 'the number pad');
      tapId('lo.np.4'); tapId('lo.np.2'); tapId('lo.np.OK'); assert.strictEqual(U.lo.numpad, null);
      await H.tick(2); H.frames(1); assert.strictEqual(V.perfValue(t, 'CUTOFF'), 42, 'typed: 42');
      V.undo();
      // SETUP: a number field: a tap opens the pad, a drag to the right raises it
      tapId('lo.tab.more'); tapId('lo.more.setup');
      const sw = hit('lo.s.1.1'), [sx, sy] = H.center(sw), s0 = M.song.swing;
      drag(sw, sx, sy, sx + 30, sy); assert(M.song.swing > s0, 'a drag to the right raises it: ' + s0 + ' -> ' + M.song.swing); V.undo();
      tap(sx, sy); assert(U.lo.numpad && /SWING/.test(U.lo.numpad.title)); tapId('lo.np.6'); tapId('lo.np.0'); tapId('lo.np.OK'); assert.strictEqual(M.song.swing, 60); V.undo();
    });
  };

  T['lo-res: SCRIPT inserts from sections and swipes through the last menu column'] = async () => {
    const saved={...U.spl};
    try { await lores(async()=>{
      C.exec('spl.text',{value:''}); LO.go('script');H.frames(2);
      const open=()=>{tapId('lo.sp.open');row('Insert command');row('VIDEO');H.frames(2);};
      open();const item=label=>'lo.mn.'+K.menu.opts.findIndex(o=>o.label===label);
      tapId(item('CUES'));H.frames(2);tapId(item('vid.cueAdd'));H.frames(1);
      assert.strictEqual(U.spl.src,'vid.cueAdd\n');
      open();tapId('lo.mn.all');H.frames(2);
      const h=K.hits.find(h=>h.menuItem!=null && h.x>120);
      assert(h && h.h>=26); const [x,y]=H.center(h);
      drag(h,x,y,8,y);H.frames(2);
      assert(K.menu && K.menu.scroll>0 && U.spl.src==='vid.cueAdd\n');
      const thumb=K.hits.find(q=>q.sbar==='menu.scroll' && q.axis==='x');
      const [a,b]=H.center(thumb); drag(thumb,a,b,G.W-1,b);H.frames(2);
      tapId(item('vid.wipeTry'));assert(U.spl.src.includes('vid.wipeTry value=0'));
    }); } finally { K.menu=null; Object.assign(U.spl,saved); }
  };
  T['lo-res: an empty Motion stage flips through loops and opens the selected preview by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, song=M.song, old={...A.motion.ui()};
    try {
      await lores(async()=>{
        C.exec('spl.text',{value:''});
        const value=[0,1,2,3].find(i=>!A.motion.scene(song,i));
        C.exec('motion.scene',{value}); C.exec('motion.tab',{key:'SCENE'});
        LO.go('vid'); C.exec('lo.view',{page:'vid',v:'motion'}); H.frames(2);
        const name=hit('motion.stage').args.name;
        tapId('lo.loop.1'); H.frames(2);
        const next=hit('motion.stage').args.name;
        assert(next && name!==next);
        tapId('motion.stage');
        assert(await H.until(()=>U.spl.name===next && A.pictureDraft()?.playing));
        H.frames(2); assert(hit('lo.sp.picture') && hit('lo.sp.source'));
        assert.strictEqual(M.song,song);
      });
    } finally { Object.assign(A.motion.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['lo-res: jump from a section to one drum length'] = async () => {
    const before=V.clone(M.song), track=U.track, saved={...U.arrange}, pad=U.pad;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      C.exec('drum.length',{pad:1,value:15});U.pad=0;
      await lores(async()=>{
        LO.go('arrange');view('arrange','section');
        C.exec('lo.sheet',{kind:'cell',k:0,t:0});H.frames(2);
        row(V.padName(M.song.tracks[0],1)+' / 15 STEPS');H.frames(2);
        assert.strictEqual(LO.viewOf('notes'),'pattern');
        assert.strictEqual(U.pad,1);
        assert.strictEqual(hit('lo.n.padLength').get(),15);
        const dst=window.S88App.laneDsts()[0];
        C.exec('lane.add',{dst});C.exec('lane.length',{j:0,value:7});
        const label=V.laneDstLabel(dst);
        LO.go('arrange');view('arrange','section');
        C.exec('lo.sheet',{kind:'cell',k:0,t:0});H.frames(2);
        row(label+' / 7 STEPS');H.frames(2);
        assert.strictEqual(LO.viewOf('notes'),'lanes');
        assert.strictEqual(U.roll.lane,0);
        assert(K.hits.some(h=>h.cmd==='lane.length' && h.get?.()===7));
      });
    } finally { V.setSong(before); V.selectTrack(track);U.pad=pad;Object.assign(U.arrange,saved); }
  };
  T['lo-res: Fit loops stretches the section by touch'] = async () => {
    const before=V.clone(M.song), track=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1);
      C.exec('pattern.len',{value:12});
      C.exec('section.bars',{k:0,bars:4});
      await lores(async()=>{
        LO.go('arrange'); view('arrange','section'); H.frames(2);
        const button=K.hits.find(h=>h.cmd==='section.bars' && h.args?.bars===6);
        assert(button,K.hits.map(h=>h.id).join(' '));
        assert(H.texts.some(t=>t.s==='FIT 6 BARS'));
        U.lo.scr['lo.ar.sec'].y=150; H.frames(2);
        assert(H.texts.some(t=>t.s==='5 LOOPS + 4 STEPS'));
        U.lo.scr['lo.ar.sec'].y=0; H.frames(2);
        tapId(button.id);
        assert.strictEqual(M.song.sections[0].bars,6);
        U.lo.scr['lo.ar.sec'].y=150; H.frames(2);
        assert(H.texts.some(t=>t.s==='12 STEPS'));
        assert(H.texts.some(t=>t.s==='8 LOOPS'));
        U.lo.scr['lo.ar.sec'].y=0;
        V.undo(); assert.strictEqual(M.song.sections[0].bars,4);
      });
    } finally { V.setSong(before); V.selectTrack(track); Object.assign(U.arrange,saved); }
  };
  T['lo-res: Arrange offers a first pattern and a private copy below two sections'] = async () => {
    const before=V.clone(M.song), t=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      await lores(async()=>{
        LO.go('arrange'); view('arrange','song'); H.frames(2);
        tapId('lo.ar.step');
        assert.strictEqual(U.page,'notes'); assert.strictEqual(LO.viewOf('notes'),'grid');
        LO.go('arrange'); view('arrange','song'); tapId('lo.ar.copy');
        assert.strictEqual(U.arrange.at,1); const base=json();
        assert(H.texts.some(x=>x.s==='Copy for section 2 only.'));
        C.exec('section.select',{k:0}); H.frames(2);
        assert(H.texts.some(x=>x.s==='Copy for section 1 only.'));
        C.exec('section.select',{k:1}); H.frames(2);
        tapId('lo.ar.step');
        assert.strictEqual(U.page,'notes');
        assert.deepStrictEqual(window.S88App.cellScope(M.song,1,0).notes,[1]);
        V.undo(); assert.strictEqual(json(),base);
      });
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['lo-res: Variation opens the new section in Notes from Arrange or Uses'] = async () => {
    const before=V.clone(M.song), t=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1);
      C.exec('note.add',{notes:[{s:0,n:60,l:1}]});
      await lores(async()=>{
        LO.go('arrange'); view('arrange','song'); H.frames(2);
        const base=json();
        tapId('lo.ar.step');
        assert.strictEqual(U.page,'notes'); assert.strictEqual(LO.viewOf('notes'),'grid');
        assert.strictEqual(C.ctx().p,1); assert.strictEqual(U.arrange.at,1);
        V.undo(); assert.strictEqual(json(),base);
        view('notes','pattern'); tapId('lo.n.uses'); row('VARIATION');
        assert.strictEqual(LO.viewOf('notes'),'grid');
        assert.strictEqual(C.ctx().p,1); assert.strictEqual(U.arrange.at,1);
        V.undo(); assert.strictEqual(json(),base);
      });
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['lo-res: section grids show reach, private copies, variations and a direct return'] = async () => {
    const before=V.clone(M.song), t=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('section.ghost',{k:0});
      await lores(async()=>{
        for (const track of [0,1]) {
          LO.go('arrange'); view('arrange','section');
          C.exec('cell.editNotes',{k:1,t:track}); H.frames(2);
          const base=json();
          assert(H.texts.some(x=>x.s==='In 2 sections'));
          assert.strictEqual(hit('lo.n.part').cmd,'cell.copyNotes');
          if (track===0) {
            const last=hit('lo.n.st15');
            assert(last.h>=26 && last.y+last.h<=LO.TABY);
          } else assert(hit('lo.n.grid').h>=80);
          tapId('lo.n.part'); H.frames(2);
          assert(H.texts.some(x=>x.s==='Only section 2'));
          assert.deepStrictEqual(hit('lo.n.part').args,{k:1,vary:track});
          tapId('lo.n.part'); H.frames(2);
          assert(H.texts.some(x=>x.s==='Only section 3'));
          V.undo(); H.frames(2); assert.strictEqual(hit('lo.n.back').args.k,1);
          V.undo(); H.frames(2); assert.strictEqual(json(),base);
          assert.strictEqual(hit('lo.n.part').cmd,'cell.copyNotes');
          V.redo(); H.frames(2); assert.strictEqual(hit('lo.n.back').args.k,1);
          V.redo(); H.frames(2); assert.strictEqual(hit('lo.n.back').args.k,2);
          V.undo(); V.undo(); H.frames(2);
          tapId('lo.n.part'); assert.strictEqual(hit('lo.n.back').args.k,1);
          assert(!Doc.canRedo());
          V.undo(); H.frames(2); assert.strictEqual(json(),base);
          tapId('lo.n.back'); assert.strictEqual(U.page,'arrange');
          assert.strictEqual(LO.viewOf('arrange'),'section');
          assert.strictEqual(U.arrange.at,1);
        }
      });
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['lo-res: Edit Notes opens the cell in the grid and returns to its section'] = async () => {
    const before=V.clone(M.song), t=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      if (!M.song.sections.length) C.exec('section.add');
      C.exec('cell.set',{k:0,t:0,p:0}); C.exec('section.ghost',{k:0}); C.exec('pattern.new');
      const base=json();
      await lores(async()=>{
        LO.go('notes'); view('notes','pattern'); LO.go('arrange'); view('arrange','section');
        C.exec('lo.sheet',{kind:'cell',k:1,t:0}); H.frames(2); row('EDIT NOTES');
        assert.strictEqual(LO.viewOf('notes'),'grid'); assert.strictEqual(C.ctx().p,0);
        tapId('lo.n.pat'); row('COPY FOR SECTION 2'); H.frames(2);
        assert.deepStrictEqual(window.S88App.patternPlaces(M.song,0,C.ctx().p).map(q=>q.k),[1]);
        V.undo(); H.frames(2); assert.strictEqual(C.ctx().p,0);
        tapId('lo.n.pat'); row('2 USES'); row('BACK TO 2');
        assert.strictEqual(U.page,'arrange'); assert.strictEqual(LO.viewOf('arrange'),'section');
        assert.strictEqual(U.arrange.at,1); assert.strictEqual(json(),base);
        C.exec('lo.sheet',{kind:'cell',k:1,t:0}); H.frames(2); row('EDIT NOTES');
        tapId('lo.n.pat'); row('BACK TO 2');
        assert.strictEqual(U.page,'arrange'); assert.strictEqual(U.arrange.at,1);
        assert.strictEqual(LO.viewOf('arrange'),'section'); assert.strictEqual(json(),base);
      });
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['lo-res: Uses finds a section and gives its return a private pattern by touch'] = async () => {
    const before=V.clone(M.song), t=U.track, saved={...U.arrange};
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      if (!M.song.sections.length) C.exec('section.add');
      C.exec('cell.set',{k:0,t:0,p:0}); C.exec('section.ghost',{k:0});
      const base=json();
      await lores(async()=>{
        LO.go('notes'); view('notes','pattern'); tapId('lo.n.uses'); row('2  ');
        assert.strictEqual(U.arrange.at,1); assert.strictEqual(LO.viewOf('arrange'),'section');
        assert.strictEqual(U.page,'arrange'); assert.strictEqual(json(),base);
        LO.go('notes'); view('notes','grid'); tapId('lo.n.pat'); row('2 USES'); row('COPY NOTES FOR'); row('2  ');
        assert.strictEqual(LO.viewOf('notes'),'grid');
        assert.deepStrictEqual(window.S88App.patternPlaces(M.song,0,1).map(o=>o.k),[1]);
        V.undo(); assert.strictEqual(json(),base);
        C.exec('cell.set',{k:0,t:0,p:-1});
        const rest=json();
        assert.strictEqual(LO.patternUses().label,'PLACE…');
        view('notes','pattern'); tapId('lo.n.uses'); row('USE IN'); row('2  ');
        assert.strictEqual(U.page,'notes');
        assert.deepStrictEqual(window.S88App.patternPlaces(M.song,0,0).map(o=>o.k),[1]);
        V.undo(); assert.strictEqual(json(),rest);
        tapId('lo.n.uses'); row('ADD SECTION');
        assert.strictEqual(M.song.sections.length,3);
        V.undo(); assert.strictEqual(json(),rest);
      });
    } finally { V.setSong(before); V.selectTrack(t); Object.assign(U.arrange,saved); H.frames(1); }
  };
  T['lo-res: Moving accents edits drum velocity without moving hits'] = async () => {
    const A=window.S88App, before=V.clone(M.song), saved={...U.spl}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(trackOfMode(3));
      V.pattern().notes=[0,2,4,6].map(s=>M.note({s,n:1,v:80,l:1}));
      Doc.load(V.clone(M.song));
      await lores(async()=>{
        LO.go('notes'); view('notes','pattern'); C.exec('spl.text',{value:''});
        const base=json();
        tapId('lo.n.view'); row('TOOLS'); H.frames(2);
        const tool=K.hits.find(h=>h.cmd==='spl.tool' && h.args.name==='accent');
        assert(tool); tap(...H.center(tool));
        assert(await H.until(()=>A.scriptPanel()),U.spl.err); H.frames(2);
        tapId('lo.n.control.shift'); await H.tick(8);
        assert.deepStrictEqual(A.scriptPanel().levels.map(o=>o.after),[80,104,80,80]);
        LO.scrollBy('lo.n.panel.Moving accents',4); H.frames(2);
        assert.strictEqual(json(),base);
        LO.scrollBy('lo.n.panel.Moving accents',1000); H.frames(2);
        const apply=K.hits.find(h=>h.cmd==='spl.action' && h.args.action==='apply');
        assert(apply); tap(...H.center(apply));
        assert.deepStrictEqual(V.pattern().notes.map(n=>[n.s,n.v]),[[0,80],[2,104],[4,80],[6,80]]);
        V.undo(); assert.strictEqual(json(),base);
      });
    } finally { A.closePanel(); Object.assign(U.spl,saved); V.setSong(before); V.selectTrack(t); H.frames(1); }
  };
  T['lo-res: SPL tools choose a private section without leaving the preview'] = async () => {
    const A=window.S88App, before=V.clone(M.song), saved={...U.spl}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); C.exec('spl.text',{value:''});
      V.pattern().notes=V.clone(before.tracks.flatMap(tr=>tr.patterns).find(p=>p.notes.length).notes.slice(0,1));
      Doc.load(V.clone(M.song));
      C.exec('cell.set',{k:0,t:0,p:0}); C.exec('section.ghost',{k:0});
      await lores(async()=>{
        LO.go('notes'); view('notes','panel'); delete U.roll.editCell;
        const base=json();
        await C.exec('spl.tool',{name:'accent'}); H.frames(2);
        const picker=K.hits.find(h=>h.cmd==='lo.sheet' && h.args.mode==='panel');
        assert(picker); tap(...H.center(picker)); row('2  ');
        assert.strictEqual(A.panelTarget(A.scriptPanel()),1);
        assert.strictEqual(json(),base);
        LO.scrollBy('lo.n.panel.Moving accents',1000); H.frames(2);
        const save=K.hits.find(h=>h.cmd==='spl.action' && h.args.action==='loop');
        assert(save); tap(...H.center(save));
        assert.deepStrictEqual(A.patternPlaces(M.song,0,1).map(o=>o.k),[1]);
        V.undo(); assert.strictEqual(json(),base);
      });
    } finally { A.closePanel(); Object.assign(U.spl,saved); V.setSong(before); V.selectTrack(t); H.frames(1); }
  };
  T['lo-res: SPL note tools preview a selection, close, apply and undo by touch'] = async () => {
    const A=window.S88App, before=V.clone(M.song), saved={...U.spl}, t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(trackOfMode(0)); C.exec('spl.text',{value:''});
      V.pattern().notes=[M.note({s:0,n:60,v:90,l:1}),M.note({s:8,n:72,v:80,l:1})];
      Doc.load(V.clone(M.song));
      await lores(async()=>{
        LO.go('notes'); view('notes','pattern'); C.exec('sel.set',{idxs:[0]});
        const base=json();
        tapId('lo.n.view'); row('TOOLS');
        const press=(cmd,match)=>{ H.frames(2); const h=K.hits.find(h=>h.cmd===cmd && match(h.args));
          assert(h,cmd+' '+K.hits.map(h=>h.id).join(' ')); tap(...H.center(h)); };
        LO.scrollBy('lo.n.tools',1000);
        press('spl.tool',a=>a.name==='ripple');
        assert(await H.until(()=>A.scriptPanel()),U.spl.err);
        tapId('lo.n.control.taps.0'); await H.tick(8);
        const roll=A.panelRoll(A.scriptPanel());
        assert.deepStrictEqual([...roll.removed],[0]);
        assert.deepStrictEqual(roll.ghost.map(n=>n.s),[1,3]);
        assert.strictEqual(roll.notes.length,2);
        assert.strictEqual(json(),base);
        tapId('lo.n.close'); assert(!A.scriptPanel()); assert.strictEqual(json(),base);
        LO.scrollBy('lo.n.tools',-1000); press('spl.panel',()=>true);
        assert(await H.until(()=>A.scriptPanel()),U.spl.err); H.frames(2);
        LO.scrollBy('lo.n.panel.Ripple',1000);
        press('spl.action',a=>a.action==='apply');
        assert(!A.scriptPanel()); assert.strictEqual(V.pattern().notes.length,4);
        assert.strictEqual(V.pattern().notes.filter(n=>n.n===72).length,1);
        assert.deepStrictEqual(A.notesSel(),[0,2,3]);
        V.undo(); assert.strictEqual(json(),base);
        assert.deepStrictEqual(A.notesSel(),[0]);
      });
    } finally { A.closePanel(); Object.assign(U.spl,saved); V.setSong(before); V.selectTrack(t); H.frames(1); }
  };
  T['lo-res: interval study keeps the keyboard and spelling button together'] = async () => {
    const A=window.S88App, saved={...U.spl}, song=M.song;
    try {
      await lores(async()=>{
        LO.go('notes'); view('notes','pattern'); C.exec('spl.text',{value:''});
        tapId('lo.n.view'); row('TOOLS'); H.frames(2);
        const tool=K.hits.find(h=>h.cmd==='spl.tool' && h.args.name==='interval');
        assert(tool,'study in Tools'); tap(...H.center(tool));
        assert(await H.until(()=>A.scriptPanel()),U.spl.err); H.frames(2);
        const spell=K.hits.find(h=>h.cmd==='spl.action' && h.args?.action==='preset');
        assert(spell,K.hits.map(h=>h.id).join(' '));
        assert(H.texts.some(t=>t.s==='augmented fourth'));
        tap(...H.center(spell)); await H.tick(8); H.frames(2);
        assert.strictEqual(A.scriptPanel().widgets[2].label,'diminished fifth');
        assert(H.texts.some(t=>t.s==='6 semitones'));
        assert.strictEqual(M.song,song);
      });
    } finally { A.closePanel(); Object.assign(U.spl,saved); }
  };
  T['lo-res: reopen SUB source, compare a single change and undo the update'] = async () => {
    const A=window.S88App, before=V.clone(M.song), saved={...U.spl}, t=U.track, log=U.console.log.slice(), hear=A.hearPattern;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      V.pattern().len=16;
      V.pattern().notes=[M.note({s:0,n:2,v:90,l:1}),M.note({s:4,n:0,v:80,l:1})];
      Doc.load(V.clone(M.song));
      await lores(async()=>{
        LO.go('notes'); C.exec('sel.set',{idxs:[0]}); LO.go('console');
        await A.consoleLine('open panels/drift'); await A.consoleLine('open run'); H.frames(2);
        assert.strictEqual(U.lo.tab,'notes'); assert.strictEqual(LO.viewOf('notes'),'panel');
        const press=(cmd,action,i)=>{
          H.frames(2);
          const h=K.hits.find(q=>q.cmd===cmd && q.args?.action===action && q.args?.i===i);
          assert(h,cmd+' '+action+' '+K.hits.map(q=>q.id).join(' ')); tap(...H.center(h));
        };
        const scroll=y=>{LO.scrollBy('lo.n.panel.Drifting rhythm',y); H.frames(2);};
        scroll(1000); press('spl.action','loop');
        assert.strictEqual(LO.viewOf('notes'),'subs');
        const pat=()=>V.pattern(), sub=()=>pat().subs[0];
        assert(sub().panel); C.exec('sub.rep',{k:0,v:1,value:2}); C.exec('sub.rep',{k:0,v:2,value:3});
        C.exec('sub.show',{k:0,v:1}); H.frames(2);
        assert.strictEqual(hit('lo.n.subsource').cmd,'sub.show');
        tapId('lo.n.subsource'); assert.strictEqual(sub().sel || 0,0);
        const base=json(), n=Doc.history.length;
        C.exec('spl.text',{value:'say 1'}); tapId('lo.n.subsource');
        assert(K.dialog); tapId('dlg.b1'); H.frames(2);
        assert.strictEqual(U.lo.card,'script'); assert.strictEqual(U.spl.src,sub().panel.src);
        tapId('lo.sp.run');
        assert(await H.until(()=>A.scriptPanel()?.review),U.spl.err); H.frames(2);
        assert.strictEqual(U.lo.tab,'notes');
        assert.strictEqual(LO.viewOf('notes'),'panel');
        assert.deepStrictEqual(A.scriptPanel().review.different,[false,true,true,false]);
        assert.deepStrictEqual(A.notesSel().map(i=>[pat().notes[i].s,pat().notes[i].n]),[[0,2]],'restore the selected hit after switching reorders notes');
        scroll(1000); scroll(-35); press('spl.compare','toggle',2); scroll(1000);
        assert(H.texts.some(x=>x.s==='Changing C'));
        let heard;
        A.hearPattern=(_,pattern)=>{heard=pattern;};
        press('spl.compare','saved'); assert.strictEqual(heard.len,112);
        press('spl.compare','mix'); assert.strictEqual(heard.len,80);
        assert.strictEqual(json(),base);
        press('spl.update'); assert(!K.dialog,'no question: undo restores the SUB'); H.frames(2);
        assert.strictEqual(LO.viewOf('notes'),'subs');
        assert.deepStrictEqual(sub().vars.map(v=>v.rep),[1,2,1,1]);
        assert.strictEqual(Doc.history.length,n+1);
        tapId('lo.t.undo'); assert.strictEqual(json(),base);
      });
    } finally { A.hearPattern=hear; U.console.log=log; A.closePanel(); Object.assign(U.spl,saved); V.setSong(before); V.selectTrack(t); H.frames(1); }
  };
  T['lo-res: reopen saved beat switches from Motion and update by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, old={...A.motion.ui()}, start=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/80-levels');
      await C.exec('spl.picture',{}); await C.exec('spl.control',{key:'beats',value:2});
      assert((await A.splRun(src)).ok);
      const song=V.clone(M.song); C.exec('spl.text',{value:''}); A.setSong(V.clone(song));
      await lores(async()=>{
        LO.go('vid'); view('vid','motion'); C.exec('motion.tab',{key:'SCENE'}); H.frames(2);
        const choose=K.hits.find(h=>h.cmd==='motion.scene');
        assert(choose); tap(...H.center(choose));
        const items=LO.sheetDef(U.lo.sheet).items;
        assert.strictEqual(items[0].label,'1  PEAK HOLD'); assert.strictEqual(items[0].hint,'LAYER 1');
        assert.strictEqual(items[1].label,'2  EMPTY');
        row('1  PEAK HOLD'); H.frames(2);
        const control=scene=>{
          const button=K.hits.find(h=>h.cmd==='spl.picture' && h.args?.scene===scene);
          assert(button,'scene control '+scene); tap(...H.center(button));
        };
        control('open'); assert(await H.until(()=>A.sceneDraft()?.widgets.length)); H.frames(2);
        for (let i=0;i<4;i++) {
          const b=hit('lo.mo.control.beats.'+i); assert(b.w>=26 && b.h>=26,'touch target '+i);
        }
        tapId('lo.mo.control.beats.0');
        assert(await H.until(()=>A.sceneDraft()?.widgets[0].value[0]===0));
        assert.deepStrictEqual(M.song,song); assert.strictEqual(U.spl.src,'');
        control('apply'); assert(await H.until(()=>!A.sceneDraft()));
        assert.strictEqual(A.motion.scene(M.song).panel.controls[0].value[0],0);
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,song);
        const open=K.hits.find(h=>h.cmd==='spl.open' && h.args?.name==='pictures/current');
        assert(open,'the Script button'); tap(...H.center(open));
        assert(await H.until(()=>A.pictureDraft()?.revision));
        assert.strictEqual(A.pictureDraft().widgets[0].value[2],0);
        tapId('lo.sp.control.beats.4');
        assert(await H.until(()=>A.pictureDraft()?.widgets[0].value[4]===0));
        assert.deepStrictEqual(M.song,song);
        tapId('lo.sp.run');
        assert(await H.until(()=>A.motion.scene(M.song).panel.controls[0].value[4]===0));
        assert.deepStrictEqual(A.motion.scene(M.song).panel.controls[0].value,[1,1,0,1,0,1,1,1]);
        V.undo(); assert.deepStrictEqual(M.song,song);
      });
    } finally { A.setSong(start); Object.assign(A.motion.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: Wipes follows a desktop cue across page sizes and opens its SPL by touch'] = async () => {
    const A=window.S88App, vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()}, spl={...U.spl}, tool=U.design.tool;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load();
      C.exec('spl.text',{value:''});
      C.exec('vid.cueAdd',{bar:0,ch:2,do:'WIPE IN',wipe:27});
      C.exec('vid.wipeSheet',{k:0}); H.page('vid');
      const base=json();
      await lores(async()=>{
        LO.go('vid'); view('vid','wipes'); H.frames(2);
        assert.strictEqual(vid.ui().page,2);
        assert.strictEqual(hit('lo.vd.wipe3').args.value,27);
        C.exec('vid.wipePage',{value:0}); H.frames(2);
        assert.strictEqual(hit('lo.vd.wipe3').args.value,3);
        const edit=K.hits.find(h=>h.cmd==='spl.open' && h.args?.name==='wipes/27-pinwheel');
        tapId(edit.id);
        assert(await H.until(()=>A.pixelDraft()?.frame && H.hit('lo.sp.run')));
        assert.strictEqual(A.pixelDraft().ch,2);
        await C.exec('spl.open',{name:A.wipePath(200),preview:true,ch:2}); H.frames(2);
        assert(hit('lo.sp.pixel.0') && hit('lo.sp.pixel.1'));
        tapId('lo.sp.pixel.0'); assert(await H.until(()=>A.pixelDraft()?.busy===false));
        assert(!U.spl.src.includes('{"v": 8}'));
        tapId('lo.sp.source'); H.frames(2); assert(A.pixelDraft().source);
        tapId('lo.sp.picture'); assert(await H.until(()=>U.spl.src.includes('{"v": 8}')));
        assert.strictEqual(json(),base);
      });
    } finally {
      Doc.load(saved); Object.assign(vid.ui(),ui); Object.assign(U.spl,spl); U.design.tool=tool; H.frames(2);
    }
  };
  T['lo-res: VID Sequence places, trims and splices scenes directly on the touch ruler'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load();
      C.exec('vid.view',{value:5});
      await lores(async()=>{
        const button=name=>tapId('lo.seq.'+name);
        const seek=step=>{const h=hit('lo.seq.ruler'); tap(h.x+(step+.4)*h.w/128,h.y+12); H.frames(2);};
        LO.go('vid'); H.frames(2); assert.strictEqual(LO.viewOf('vid'),'sequence');
        button('new'); row('NEW PAINT'); assert.strictEqual(LO.viewOf('vid'),'paint');
        tapId('lo.vd.views'); row('STAGE'); button('layer0'); button('solo');
        assert(vid.chan(M.song,0).solo);
        seek(0); button('scene'); row('PAINT 1');
        const first=V.clone(M.song);
        seek(48); button('edit'); H.frames(2);
        assert.strictEqual(LO.viewOf('vid'),'paint');
        assert.deepStrictEqual(M.song,first);
        tapId('lo.tryEditor'); H.frames(2);
        assert.deepStrictEqual(vid.loopPreview().scene.target,{ch:0,bar:3});
        assert.deepStrictEqual(M.song,first);
        tapId('lo.try.close'); H.frames(2);
        seek(48); button('new'); row('PAINT 1'); H.frames(2);
        assert.strictEqual(hit('lo.try.place').args.bar,3,'target the ruler even while a previous clip is selected');
        tapId('lo.try.edit'); H.frames(2);
        assert.strictEqual(LO.viewOf('vid'),'paint'); assert(!vid.loopPreview());
        assert.deepStrictEqual(M.song,first);
        tapId('lo.vd.views'); row('STAGE'); seek(0);
        button('length'); tapId('lo.np.1'); tapId('lo.np.OK');
        assert.strictEqual(vid.cues(M.song)[1].do,'CUT OUT'); assert.strictEqual(vid.cues(M.song)[1].bar,1);
        seek(16); button('scene'); row('PAINT 1');
        assert.strictEqual(vid.cues(M.song)[1].do,'CUT IN'); assert.strictEqual(vid.cues(M.song).length,2);
        V.undo(); H.frames(2); assert.strictEqual(vid.cues(M.song)[1].do,'CUT OUT');
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,first);
        seek(32); assert.strictEqual(vid.previewStep(),32);
        button('scene'); row('PAINT 1'); button('join'); row('DISSOLVE');
        assert.strictEqual(vid.cues(M.song)[1].join,1);
        button('mangle'); row('MIRROR'); H.frames(2); assert(vid.loopPreview()?.trial);
        tapId('lo.trial.apply'); H.frames(2);
        assert(vid.cues(M.song)[1].mangle && !vid.cues(M.song)[0].mangle);
        C.exec('vid.cueWords',{bar:3,ch:0,value:'TITLE'}); H.frames(2);
        seek(1);
        const before=V.clone(M.song), length=hit('lo.seq.length'), [x,y]=H.center(length);
        drag(length,x,y,x+12,y); H.frames(2);
        assert(vid.cues(M.song)[2].bar>3 && vid.cues(M.song)[2].join);
        assert.strictEqual(vid.cues(M.song)[1].do,'WORDS');
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,before);
        LO.grid={w:320,h:480,d:2}; H.frames(2);
        const trim=bars=>{
          const grip=hit('lo.seq.trim'), [x,y]=H.center(grip);
          drag(grip,x,y,x+bars*hit('lo.seq.ruler').w/8,y); H.frames(2);
        };
        trim(3);
        assert.deepStrictEqual(vid.cues(M.song).map(q=>q.bar),[0,3,5]);
        assert.strictEqual(vid.cues(M.song)[1].do,'WORDS');
        assert.strictEqual(vid.cues(M.song)[2].join,1);
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,before);
        C.exec('vid.clipLength',{k:0,value:16});H.frames(2);
        const long=V.clone(M.song), count=Doc.history.length;
        button('end'); H.frames(2);
        assert.strictEqual(vid.previewStep(),255);
        assert.deepStrictEqual(M.song,long);
        const [tx,ty]=H.center(hit('lo.seq.trim'));
        const edge=hit('lo.seq.ruler').x+hit('lo.seq.ruler').w-1;
        H.down(tx,ty,touch); H.move(edge,ty,touch); H.frames(6);
        assert.strictEqual(vid.clipLength(M.song,0).bars,16);
        H.frames(12);H.up(edge,ty,touch);H.frames(2);
        assert.strictEqual(vid.clipLength(M.song,0).bars,19);
        assert.strictEqual(vid.previewStep(),19*16-1);
        assert.strictEqual(Doc.history.length,count+1);
        V.undo();H.frames(2);assert.deepStrictEqual(M.song,long);
        C.exec('vid.clipLength',{k:0,value:998});H.frames(2);
        button('end');H.frames(2);
        const [lastX,lastY]=H.center(hit('lo.seq.trim'));
        H.down(lastX,lastY,touch);H.move(edge,lastY,touch);H.frames(24);
        H.up(edge,lastY,touch);H.frames(4);
        assert.strictEqual(vid.clipLength(M.song,0).bars,999,'stop at the last legal cut');
        V.undo();H.frames(2);assert.strictEqual(vid.clipLength(M.song,0).bars,998);
        V.undo();H.frames(2);assert.deepStrictEqual(M.song,long);
        V.undo();C.exec('vid.scrub',{step:1});H.frames(2);assert.deepStrictEqual(M.song,before);
        C.exec('vid.cueAdd',{ch:1,bar:1,do:'CUT IN'});
        C.exec('vid.fader',{ch:1,value:137}); H.frames(2);
        const open=V.clone(M.song), lane=hit('lo.seq.lane1');
        tap(lane.x+lane.w*1.5/8,lane.y+12); H.frames(2);
        assert.strictEqual(vid.previewStep(),24);
        assert.deepStrictEqual(M.song,open);
        trim(-2);
        assert(vid.cues(M.song).some(q=>q.ch===1 && q.do==='CUT OUT' && q.bar===6));
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,open);
        button('eye1'); assert(!vid.layerBlock(M.song,1));
        button('eye1'); assert.strictEqual(vid.chan(M.song,1).fader,137);
        button('layer0');
        button('page1'); assert.strictEqual(vid.previewStep(),128);
        button('page-1'); assert.strictEqual(vid.previewStep(),0);
        button('layer2'); seek(16); button('scene'); row('PAINT 1');
        assert(vid.cues(M.song).some(q=>q.bar===1 && q.ch===2 && q.slot===vid.cues(M.song)[0].slot));
        button('bar'); for(const i of '1000') tapId('lo.np.'+i); tapId('lo.np.OK');
        assert.strictEqual(vid.previewStep(),15984);
        K.lint.clear(); K.cmdless.clear(); K.tipless.clear();
        for (const [w,h] of [[320,200],[433,200],[320,568]]) {
          LO.grid={w,h,d:2}; K.overlaps.clear(); K.bounds.clear(); H.frames(2);
          assert.deepStrictEqual([...K.lint.keys(),...K.cmdless,...K.tipless,...K.overlapCheck(),...K.boundsCheck()],[]);
        }
      });
    } finally { LO.grid=null; vid.stopPreview(); V.setSong(saved); U.vid=ui; H.frames(2); }
  };
  T['lo-res: Scenes keeps take numbers visible and separates preview from direct placement'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()}, grid=LO.grid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load();
      for(let i=1;i<=8;i++) C.exec('vid.capture',{ch:1,name:'SUNSET ON THE COAST '+i});
      C.exec('vid.scrub',{step:48});
      const before=V.clone(M.song);
      await lores(async()=>{
        LO.go('vid'); view('vid','sequence');
        for(const w of LO.WIDTHS) {
          LO.grid={w,h:200,d:2}; H.frames(2);
          tapId('lo.seq.new');
          assert.strictEqual(LO.sheetDef(U.lo.sheet).per,2);
          assert.strictEqual(hit('lo.sh.7').cmd,'vid.previewLoop');
          tapId('lo.sh.x'); tapId('lo.seq.scene');
          G.texts=[]; G.clips=[]; H.frames(1);
          const texts=G.texts; G.texts=null;
          assert.deepStrictEqual(K.textCheck(texts,K.hits),[]);
          for(let i=1;i<=8;i++) assert(texts.some(t=>t.s.endsWith('COAST '+i)),w+' shows take '+i);
          assert.strictEqual(hit('lo.sh.7').cmd,'vid.place');
          assert.deepStrictEqual(hit('lo.sh.7').args,{ch:1,bar:3,generator:7});
          tapId('lo.sh.x');
        }
        assert.deepStrictEqual(M.song,before);
      });
    } finally { G.texts=null; LO.grid=grid; V.setSong(saved); H.U.vid=ui; H.frames(2); }
  };
  T['lo-res: VID previews a saved scene before placing it by touch'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load();
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.cueDel',{k:0}); C.exec('vid.sel',{ch:2}); C.exec('vid.solo',{ch:2});
      C.exec('vid.scrub',{step:32});
      const before=V.clone(M.song);
      await lores(async()=>{
        LO.go('vid'); view('vid','chan'); H.frames(2);
        const open=()=>{
          tapId(K.hits.find(h=>h.args?.kind==='videoPreview').id); row('BLUE HOUR'); H.frames(2);
          assert.strictEqual(vid.loopPreview()?.scene.generator,0);
        };
        open(); tapId('lo.try.close'); assert(!vid.loopPreview());
        assert.deepStrictEqual(M.song,before);
        view('vid','sequence'); H.frames(2);
        tapId('lo.seq.new'); row('NEW BACKDROP'); H.frames(2);
        tapId('lo.try.step-1'); assert.strictEqual(vid.loopPreview().scene.backdrop,vid.backdrops.at(-1).label);
        tapId('lo.try.step1'); tapId('lo.try.name'); row('SNOWFALL'); H.frames(2);
        assert.deepStrictEqual(hit('lo.try.place').args,{ch:2,bar:2,backdrop:'SNOWFALL'});
        assert.deepStrictEqual(M.song,before);
        tapId('lo.try.place'); H.frames(2);
        assert.strictEqual(vid.cues(M.song).find(q=>q.bar===2).generator,1);
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,before);
        tapId('lo.seq.new'); row('BLUE HOUR'); H.frames(2);
        assert.strictEqual(hit('lo.try.place').args.ch,2);
        tapId('lo.try.inMix'); H.frames(2);
        assert.deepStrictEqual(vid.loopPreview().mix,{ch:2,bar:2});
        const ruler=hit('lo.try.ruler'), aimY=ruler.y+13, aimX=n=>ruler.x+(n+.5)*ruler.w/8;
        tap(aimX(5),aimY); H.frames(2);
        assert.deepStrictEqual(vid.loopPreview().mix,{ch:2,bar:5});
        drag(ruler,aimX(5),aimY,aimX(1),aimY); H.frames(2);
        assert.strictEqual(hit('lo.try.place').args.bar,1);
        assert.deepStrictEqual(vid.loopPreview().mix,{ch:2,bar:1});
        assert.strictEqual(vid.ui().scrub,32);
        tapId('lo.try.bar'); for (const n of '1000') tapId('lo.np.'+n); tapId('lo.np.OK');
        assert.strictEqual(hit('lo.try.place').args.bar,999);
        tap(aimX(0),aimY); assert.strictEqual(hit('lo.try.place').args.bar,992);
        tapId('lo.try.bar'); tapId('lo.np.5'); tapId('lo.np.OK');
        tapId('lo.try.name'); row('BLUE HOUR'); H.frames(2);
        assert.strictEqual(hit('lo.try.place').args.bar,4);
        assert.deepStrictEqual(vid.loopPreview().mix,{ch:2,bar:4});
        tapId('lo.try.inMix'); assert(!vid.loopPreview().mix);
        tapId('lo.try.close'); H.frames(2);
        assert(hit('lo.vd.views')); assert(!H.hit('lo.try.ruler'));
        assert.deepStrictEqual(M.song,before);
        tapId('lo.seq.new'); row('BLUE HOUR'); H.frames(2);
        assert.strictEqual(hit('lo.try.place').args.bar,2);
        tapId('lo.try.place'); H.frames(2);
        assert(!vid.loopPreview()); assert.strictEqual(vid.cues(M.song)[0].generator,0);
        const placed=V.clone(M.song);
        view('vid','cues'); H.frames(2);
        C.exec('lo.sheet',{kind:'clipMangles',k:0}); H.frames(1);
        row('HALF SPEED'); H.frames(2);
        assert(vid.loopPreview()?.trial);
        tapId('lo.trial.compare'); assert(vid.loopPreview().trial.before);
        tapId('lo.trial.compare'); assert(!vid.loopPreview().trial.before);
        tapId('lo.trial.choose'); row('HOLD LAST FRAME'); H.frames(2);
        const freeze=vid.loopPreview();
        assert(freeze.total*freeze.step>16,'the preview crosses the freeze');
        for (let n=0;n<150 && freeze.count<freeze.total;n++) vid.pump(n);
        assert.strictEqual(freeze.count,freeze.total);
        const last=freeze.frames.at(-1);
        assert.notDeepStrictEqual(freeze.frames[0],last,'the scene moved');
        assert.deepStrictEqual(freeze.frames[Math.ceil(16/freeze.step)],last,'the final image stays still');
        tapId('lo.trial.repeat'); tapId('lo.np.6'); tapId('lo.np.4'); tapId('lo.np.OK');
        const long=vid.loopPreview();
        assert(long.start<96 && long.start+long.total*long.step>96 && long.total<=long.fps*4);
        tapId('lo.trial.compare');
        assert.strictEqual(vid.loopPreview().start,long.start);
        tapId('lo.trial.hold'); row('LOOP');
        assert(!vid.loopPreview().trial.before);
        assert.deepStrictEqual(M.song,placed);
        tapId('lo.trial.apply'); H.frames(2);
        assert.strictEqual(vid.cues(M.song)[0].mangle.hold,0);
        assert.strictEqual(vid.cues(M.song)[0].mangle.repeat,64);
        V.undo(); assert.deepStrictEqual(M.song,placed);
        C.exec('lo.sheet',{kind:'clipMangles',k:0}); H.frames(1); row('SHUTTLE'); H.frames(2);
        tapId('lo.trial.page'); tapId('lo.trial.alternate'); row('ONE WAY'); H.frames(2);
        assert.strictEqual(vid.loopPreview().trial.args.alternate,0);
        tapId('lo.trial.page'); tapId('lo.trial.flip'); row('FIXED'); H.frames(2);
        tapId('lo.trial.compare'); tapId('lo.trial.compare');
        assert(hit('lo.trial.crop'));
        tapId('lo.trial.page'); assert(hit('lo.trial.stride'));
        assert.deepStrictEqual(M.song,placed);
        tapId('lo.trial.apply'); H.frames(2);
        const clip=vid.cues(M.song)[0].mangle;
        assert.deepStrictEqual([clip.repeat,clip.alternate,clip.flip],[4,0,0]);
        C.exec('lo.sheet',{kind:'clipMangles',k:0}); H.frames(1); row('ADJUST'); H.frames(2);
        assert.deepStrictEqual(vid.loopPreview().trial.args,clip);
        tapId('lo.trial.page'); tapId('lo.trial.repeat'); tapId('lo.np.7'); tapId('lo.np.OK');
        tapId('lo.trial.apply'); H.frames(2);
        assert.deepStrictEqual(vid.cues(M.song)[0].mangle,{...clip,repeat:7});
        V.undo(); assert.deepStrictEqual(vid.cues(M.song)[0].mangle,clip);
        V.undo(); assert.deepStrictEqual(M.song,placed);
        C.exec('lo.sheet',{kind:'clipMangles',k:0}); H.frames(1); row('BACKSPIN'); H.frames(2);
        const length=hit('lo.trial.repeat'), [x,y]=H.center(length);
        drag(length,x,y,x+20,y); H.frames(2);
        const steps=hit('lo.trial.repeat').get();
        assert(steps>4);
        tapId('lo.trial.compare'); tapId('lo.trial.compare');
        assert.deepStrictEqual(M.song,placed);
        tapId('lo.trial.apply'); H.frames(2);
        assert.strictEqual(vid.cues(M.song)[0].mangle.rate,200);
        assert.strictEqual(vid.cues(M.song)[0].mangle.repeat,steps);
        V.undo(); assert.deepStrictEqual(M.song,placed);
        V.undo(); assert.deepStrictEqual(M.song,before);
      });
    } finally { vid.stopPreview(); V.setSong(saved); U.vid=ui; H.frames(2); }
  };
  T['lo-res: VID uses the visible picture and restores layers by touch'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()}, B=V.channel, boxes=V.clone(B.boxes());
    try {
      await C.exec('song.init',{}, {confirmed:true});
      B.set([{bg:'PLASMA',kind:'CARD',text:'OTHER PICTURE'}]);
      C.exec('vid.boxPick',{n:0}); C.exec('vid.view',{value:5}); H.page('vid');
      assert(vid.override,'the full display is on Blocks');
      await lores(async()=>{
        LO.go('vid'); view('vid','pic'); H.frames(2);
        assert.strictEqual(vid.override,null);
        tapId('lo.vd.full'); assert(H.hit('vid.fullPic')); assert.strictEqual(vid.override,null);
        tapId('vid.fullPic');
        const press=(cmd,ch)=>{
          H.frames(2); const h=K.hits.find(q=>q.cmd===cmd && q.args?.ch===ch);
          assert(h,cmd+' on '+ch); tap(...H.center(h));
        };
        press('vid.solo',1); assert(vid.layerBlock(M.song,0));
        press('vid.mute',0); assert.strictEqual(vid.layerBlock(M.song,0).short,'MUTED');
        view('vid','chan'); press('vid.mute',0); press('vid.solo',0);
        assert(!vid.layerBlock(M.song,0)); assert(vid.chan(M.song,1).solo);
        C.exec('vid.view',{value:0}); view('vid','blocks'); H.frames(2);
        assert(vid.override,'the compact display is on Blocks');
        view('vid','chan'); assert.strictEqual(vid.override,null);
      });
    } finally { B.set(boxes); Doc.load(saved); Object.assign(vid.ui(),ui); vid.override=null; H.frames(1); }
  };
  T['lo-res: SCRIPT updates an installed source and keeps comments'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script');
        const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
        const before=json();
        C.exec('spl.text',{value:''});
        LO.go('vid'); view('vid','chan'); H.frames(2);
        const open=K.hits.find(h=>h.cmd==='spl.open' && h.args?.name==='pictures/channel-1-source');
        assert(open,'channel script button'); tapId(open.id);
        assert(await H.until(()=>A.pixelDraft()?.frame && H.hit('lo.sp.run')));
        assert(A.pixelDraft()?.frame); assert(!H.hit('lo.sp.channel'));
        const value=U.spl.src.replace('j=0 value=12','value=12.0 j=0 # density');
        assert.notStrictEqual(value,U.spl.src);
        C.exec('spl.text',{value}); await C.exec('spl.picture',{});
        await C.exec('spl.picture',{j:0,value:64}); H.frames(2);
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.knobs(M.song,0)[0]===64));
        assert(U.spl.src.includes('value=64 j=0 # density'));
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: saved backdrop preview opens the linked scene in Script by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('vid.place',{ch:0,bar:0,backdrop:'NIGHT ORBIT'});
      C.exec('vid.place',{ch:0,bar:2,generator:0}); C.exec('spl.text',{value:''});
      await lores(async()=>{
        const before=json(), d=()=>A.pixelDraft();
        LO.go('vid'); view('vid','sequence'); H.frames(2);
        tapId('lo.seq.new'); row('NIGHT ORBIT'); H.frames(2);
        assert(hit('lo.try.copy')); tapId('lo.try.script');
        assert(await H.until(()=>d()?.frame)); H.frames(2);
        assert(H.texts.some(t=>t.s.includes('2 CLIPS'))); assert(H.texts.some(t=>t.s==='ALL 2'));
        tapId('lo.sp.pixel.8'); assert(await H.until(()=>!d().busy && d().knobs[8]!==16));
        const speed=d().knobs[8]; assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.of(M.song).generators[0].speed===speed));
        assert.strictEqual(vid.of(M.song).generators.length,1);
        V.undo(); assert.strictEqual(json(),before);
        C.exec('spl.text',{value:''}); LO.go('vid'); view('vid','sequence');
        C.exec('vid.findClip',{ch:0,k:1}); C.exec('vid.scrub',{step:51}); H.frames(2);
        tapId('lo.seq.edit');
        assert(await H.until(()=>d()?.frame)); H.frames(2);
        assert.deepStrictEqual(A.backdropClip(),{ch:0,bar:2});
        tapId('lo.sp.pixel.8'); assert(await H.until(()=>!d().busy && d().knobs[8]!==16));
        tapId('lo.sp.only'); H.frames(2);
        assert.deepStrictEqual(vid.cues(M.song).map(q=>q.generator),[0,1]);
        assert.strictEqual(A.backdropEdit().links.length,1);
        tapId('lo.sp.video'); H.frames(2);
        assert.strictEqual(vid.ui().cue,1);
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { C.exec('spl.text',{value:''}); Object.assign(U.spl,saved); U.design.tool=tool; V.setSong(start); U.vid=ui; H.frames(1); }
  };
  T['lo-res: Chip Pictures saves a generator and remembers its layer and bar'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('spl.text',{value:''});
      await lores(async()=>{
        const before=json(), d=()=>A.pixelDraft();
        LO.go('vid'); view('vid','sequence'); H.frames(2);
        C.exec('vid.sel',{ch:2}); C.exec('vid.scrub',{step:48}); H.frames(1);
        tapId('lo.seq.new'); row('CHIP PICTURES');
        const names=LO.sheetDef(U.lo.sheet).items.map(it=>it.label);
        assert.deepStrictEqual(names,names.slice().sort());
        assert.strictEqual(names.length,Object.keys(window.S88Pix.GEN_OWN).length);
        row('PETALS');
        assert(await H.until(()=>d()?.frame)); H.frames(2);
        assert.strictEqual(d().program.name,'PETALS');
        assert.strictEqual(d().ch,2);
        assert.strictEqual(json(),before);
        tapId('lo.sp.save');
        assert(await H.until(()=>A.hasSavedVideo())); H.frames(2); tapId('lo.sp.video'); H.frames(2);
        assert.deepStrictEqual(hit('lo.try.place').args,{ch:2,bar:3,generator:0});
        assert.strictEqual(vid.cues(M.song).length,0);
        tapId('lo.try.close');
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Object.assign(U.spl,saved); U.design.tool=tool; V.setSong(start); U.vid=ui; H.frames(1); }
  };
  T['lo-res: New Title previews a type cartridge face and saves a scene by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('spl.text',{value:''});
      await lores(async()=>{
        const before=json(), d=()=>A.pixelDraft();
        LO.go('vid'); view('vid','sequence'); H.frames(2);
        C.exec('vid.sel',{ch:2}); C.exec('vid.scrub',{step:48}); H.frames(1);
        tapId('lo.seq.new'); row('NEW TITLE');
        assert(await H.until(()=>d()?.frame)); H.frames(2);
        assert(hit('lo.sp.title'));
        tapId('lo.sp.pixel.9'); row('NEWS');
        assert(await H.until(()=>!d().busy && d().knobs[9]===4));
        tapId('lo.sp.pixel.10'); row('NEON');
        assert(await H.until(()=>!d().busy && d().knobs[10]===2));
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.of(M.song).generators?.length));
        const sc=vid.of(M.song).generators[0];
        assert.deepStrictEqual([sc.text,sc.font,sc.look],['NIGHT WATCH','NEWS','NEON']);
        assert(await H.until(()=>A.hasSavedVideo())); H.frames(2); tapId('lo.sp.video'); H.frames(2);
        assert.deepStrictEqual(hit('lo.try.place').args,{ch:2,bar:3,generator:0});
        assert.strictEqual(vid.cues(M.song).length,0);
        tapId('lo.try.close');
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Object.assign(U.spl,saved); U.design.tool=tool; V.setSong(start); U.vid=ui; H.frames(1); }
  };
  T['lo-res: SCRIPT edits a backdrop from Sequence and saves it without placing a clip'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid, ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('spl.text',{value:''});
      await lores(async()=>{
        const before=json(), d=()=>A.pixelDraft();
        LO.go('vid'); view('vid','sequence'); H.frames(2);
        tapId('lo.seq.new'); row('NEW BACKDROP'); H.frames(2); tapId('lo.try.script');
        assert(await H.until(()=>d()?.frame)); H.frames(2);
        assert(!H.hit('lo.sp.channel'));
        tapId('lo.sp.pixel.8');
        assert(await H.until(()=>!d().busy && d().knobs[8]!==30));
        const speed=d().knobs[8]; tapId('lo.sp.source'); H.frames(2);
        assert(U.spl.src.includes('speed='+speed)); assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.of(M.song).generators?.length));
        assert.strictEqual(vid.of(M.song).generators[0].speed,speed);
        await C.exec('spl.open',{name:'scenes/1'}); H.frames(2);
        tapId('lo.sp.save');
        const scenes=vid.of(M.song).generators;
        assert.strictEqual(scenes[1].name,scenes[0].name+' 2');
        assert.strictEqual(A.pixelPlan(U.spl.src).program.name,scenes[1].name);
        assert.strictEqual(A.backdropEdit().index,1);
        V.undo();
        assert.strictEqual(vid.cues(M.song).length,0);
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Object.assign(U.spl,saved); U.design.tool=tool; V.setSong(start); U.vid=ui; H.frames(1); }
  };
  T['lo-res: SCRIPT shows the solo budget and applies the Diamonds controls by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'pictures/diamonds',preview:true});
        const before=json(), d=()=>A.pixelDraft();
        assert(await H.until(()=>d()?.frame)); tapId('lo.sp.play'); H.frames(2);
        const frame=d().frame, pixels=frame.rgba.slice();
        assert(H.texts.some(t=>t.s==='SOLO '+Math.round(100*frame.cost/frame.budget)+'% VSE'));
        assert.deepStrictEqual([0,1,2,3].map(k=>d().knobs[k]),[48,0,80,56]);
        tapId('lo.sp.pixel.1'); assert(await H.until(()=>!d().busy && d().knobs[1]===255));
        assert(d().frame.rgba.some((v,i)=>v!==pixels[i]));
        tapId('lo.sp.controls.sb.dn');
        const h=hit('lo.sp.pixel.3');
        tap(h.x+1,h.y+h.h/2); assert(await H.until(()=>!d().busy && d().knobs[3]<8));
        assert.strictEqual(json(),before);
        const knobs=[0,1,2,3].map(k=>d().knobs[k]);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,0).gen==='USER'));
        assert.deepStrictEqual(vid.knobs(M.song,0).slice(0,4),knobs);
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: SCRIPT switches the Sundown reflection and slides Swell by touch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'pictures/sundown',preview:true}); H.frames(2);
        const before=json(), d=()=>A.pixelDraft(), ready=()=>!d().busy;
        assert(hit('lo.sp.pixel.1').y<hit('lo.sp.pixel.2').y);
        assert.strictEqual(hit('lo.sp.pixel.2').args.value,0);
        tapId('lo.sp.pixel.2'); assert(await H.until(ready)); assert.strictEqual(d().knobs[2],0);
        tapId('lo.sp.pixel.2'); assert(await H.until(ready)); assert.strictEqual(d().knobs[2],255);
        tapId('lo.sp.controls.sb.dn'); tapId('lo.sp.controls.sb.dn');
        const h=hit('lo.sp.pixel.0');
        tap(h.x+h.w/4,h.y+h.h/2); assert(await H.until(ready));
        const swell=d().knobs[0]; assert(swell>40 && swell<90); assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,0).gen==='USER'));
        assert.deepStrictEqual(vid.knobs(M.song,0).slice(0,3),[swell,112,255]);
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: SCRIPT previews Tunnel with a black opening and keeps the ring switch'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, original=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await A.splOpen('pictures/tunnel');
        const before=json();
        tapId('lo.sp.picture'); assert(await H.until(()=>A.pixelDraft()?.frame));
        tapId('lo.sp.play');
        const frame=()=>A.pixelDraft().frame, first=frame().rgba.slice();
        const centre=(frame().w*(frame().h/2)+frame().w/2)*4;
        assert(first.slice(centre,centre+3).every(x=>x===0));
        assert(H.texts.some(t=>t.s==='6px'));
        tapId('lo.sp.pixel.2'); assert(await H.until(()=>A.pixelDraft()?.knobs[2]===255 && !A.pixelDraft().busy));
        assert(frame().rgba.some((v,i)=>v!==first[i]));
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,1).gen==='USER'));
        assert.deepStrictEqual(vid.knobs(M.song,1).slice(0,3),[0,20,255]);
        const p=M.song.micro[vid.chan(M.song,1).prog];
        assert(p.black && p.graph.black && A.designText(p).includes('black=true'));
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: SCRIPT moves Four waves with both controls before Run'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await A.splOpen('pictures/plasma');
        const before=json();
        tapId('lo.sp.picture'); assert(await H.until(()=>A.pixelDraft()?.frame));
        tapId('lo.sp.play');
        await C.exec('spl.picture',{j:0,value:87}); await C.exec('spl.picture',{j:1,value:139});
        tapId('lo.sp.channel'); assert(await H.until(()=>A.pixelDraft()?.frame && A.pixelDraft().ch===2));
        assert(!A.pixelDraft().playing); assert.strictEqual(json(),before);
        assert(U.spl.src.includes('vid.sel ch=2') && !U.spl.src.includes('ch=1'));
        tapId('lo.sp.source'); H.frames(2); assert(A.pixelDraft().source);
        tapId('lo.sp.source'); H.frames(2); assert(H.hit('lo.sp.pixel.1'));
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,2).gen==='USER'));
        assert.deepStrictEqual(vid.knobs(M.song,2).slice(0,2),[87,139]);
        assert.strictEqual(vid.chan(M.song,1).gen,'PLASMA');
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: SCRIPT chooses a mirror channel and compares it before Run'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, start=V.clone(M.song), vid=A.vid;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await A.splOpen('pictures/mirror');
        const before=json();
        tapId('lo.sp.picture'); assert(await H.until(()=>A.pixelDraft()?.error));
        tapId('lo.sp.channel'); assert(await H.until(()=>A.pixelDraft()?.frame));
        assert(U.spl.src.includes('vid.sel ch=1'));
        tapId('lo.sp.play'); const d=A.pixelDraft(), first=d.frame;
        assert(!d.playing);
        tapId('lo.sp.fx'); assert(d.bypass && d.frame.cost<first.cost);
        tapId('lo.sp.fx'); assert(!d.bypass);
        assert.strictEqual(d.frame.rgba.findIndex((v,i)=>v!==first.rgba[i]),-1);
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,1).fx>=0));
        assert.strictEqual(vid.chan(M.song,0).fx,-1);
        V.undo(); assert.strictEqual(json(),before);
        await A.splOpen('pictures/wipe-chevron'); H.frames(2);
        tapId('lo.sp.channel'); assert(await H.until(()=>A.pixelDraft()?.frame));
        assert.strictEqual(A.pixelDraft().program.kind,'WIPE');
        assert(!H.hit('lo.sp.fx'));
        tapId('lo.sp.run'); assert(await H.until(()=>vid.chan(M.song,1).wprog>=0));
        V.undo(); assert.strictEqual(json(),before);
      });
    } finally { Doc.load(start); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['lo-res: type station letters in the preview and change the saved channel line with the keyboard'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, old={...A.motion.ui()}, start=V.clone(M.song);
    const type=(id,value,key='ok')=>{
      tapId(id); H.frames(2); H.key('a',{metaKey:true}); H.type(value); tapId('lo.kb.'+key); H.frames(2);
    };
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('motion.scene',{value:0});
      const base=M.song, {src}=await A.splOpen('pictures/tv-ident');
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.picture',{}); H.frames(2);
        type('lo.sp.control.station','WX','cancel');
        assert.strictEqual(A.panelControl('station').value,'WSTV');
        type('lo.sp.control.station','WNXT');
        assert(await H.until(()=>A.panelControl('station')?.value==='WNXT'));
        assert.strictEqual(M.song,base); assert((await A.splRun(src)).ok);
        const kept=V.clone(M.song);
        assert.strictEqual(A.motion.scene(M.song).shapes.filter(sh=>sh.text==='WNXT').length,3);
        LO.go('vid'); view('vid','motion'); C.exec('motion.tab',{key:'SCENE'});
        await C.exec('spl.picture',{scene:'open'}); H.frames(2);
        type('lo.mo.control.channel','Channel 36');
        assert(await H.until(()=>A.panelControl('channel',true)?.value==='Channel 36'));
        await C.exec('spl.picture',{scene:'apply'});
        assert(A.motion.scene(M.song).shapes.some(sh=>sh.text==='Channel 36'));
        V.undo(); assert.deepStrictEqual(M.song,kept);
      });
    } finally { K.cancelEdit(); A.closeSceneDraft(); V.setSong(start); Object.assign(A.motion.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['lo-res: SCRIPT picks a font by name, reopens the saved choice in Motion and undoes it'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, old={...A.motion.ui()}, start=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('motion.scene',{value:0});
      const base=V.clone(M.song), {src}=await A.splOpen('pictures/tv-ident');
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.picture',{}); H.frames(2);
        tapId('lo.sp.control.face'); row('ROUND');
        assert(await H.until(()=>A.panelControl('face')?.value===2)); assert.deepStrictEqual(M.song,base);
        assert((await A.splRun(src)).ok); const savedScene=V.clone(M.song);
        C.exec('spl.text',{value:''}); A.setSong(V.clone(savedScene));
        LO.go('vid'); view('vid','motion'); C.exec('motion.tab',{key:'SCENE'});
        await C.exec('spl.picture',{scene:'open'}); H.frames(2);
        for (let i=0;i<6 && !K.hits.some(h=>h.id==='lo.mo.control.face' && h.h>=26);i++) {
          LO.scrollBy('lo.mo.controls',28); H.frames(2);
        }
        tapId('lo.mo.control.face');
        assert(LO.sheetDef(U.lo.sheet).items[2].on);
        row('NEWS'); assert(await H.until(()=>A.panelControl('face',true)?.value===0));
        assert.deepStrictEqual(M.song,savedScene);
        await C.exec('spl.picture',{scene:'apply'}); assert.strictEqual(A.motion.scene(M.song).panel.controls.find(o=>o.key==='face').value,0);
        V.undo(); assert.deepStrictEqual(M.song,savedScene);
      });
    } finally { A.closeSceneDraft(); V.setSong(start); Object.assign(A.motion.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['lo-res: SCRIPT previews and scrubs a moving picture without running the script'] = async () => {
    const A=window.S88App, saved={...U.spl}, tool=U.design.tool, song=M.song;
    try {
      await lores(async()=>{
        LO.go('script'); H.frames(2); tapId('lo.sp.open'); row('PICTURES'); row('MOVING TITLE');
        assert(await H.until(()=>U.spl.name==='pictures/title'));
        tapId('lo.sp.picture');
        assert(await H.until(()=>A.pictureDraft()?.playing));
        H.frames(2); const h=hit('lo.sp.frame');
        tap(h.x+Math.floor(h.w/2),h.y+10); H.frames(2);
        const draft=A.pictureDraft();
        assert.strictEqual(draft.at,16); assert(!draft.playing);
        tapId('lo.sp.picture'); assert(draft.playing);
        await A.splOpen('pictures/solid'); tapId('lo.sp.picture');
        assert(await H.until(()=>A.pictureDraft()?.widgets.length===3));
        H.frames(2); const light=hit('lo.sp.control.light');
        tap(light.x+Math.floor(light.w*0.8),light.y+10);
        assert(await H.until(()=>A.pictureDraft().widgets[0].value>0));
        const kept=A.pictureDraft().widgets[0].value;
        tapId('lo.sp.source'); H.frames(2); assert(hit('sp.src'));
        tapId('sp.src'); H.type('x'); H.frames(2);
        assert(!H.hit('lo.sp.frame'), 'a changed program hides the old picture');
        H.K.cancelEdit(); H.frames(2); assert(hit('lo.sp.frame'));
        tapId('lo.sp.source'); H.frames(2); assert(hit('lo.sp.control.light'));
        assert.strictEqual(A.pictureDraft().widgets[0].value,kept);
        await A.splOpen('pictures/80-levels'); H.frames(2); tapId('lo.sp.picture');
        assert(await H.until(()=>A.pictureDraft()?.widgets[0]?.kind==='steps'));
        H.frames(2); tapId('lo.sp.control.beats.6');
        assert(await H.until(()=>A.pictureDraft().widgets[0].value[6]===0));
        assert.deepStrictEqual(A.pictureDraft().widgets[0].value,[1,1,1,1,1,1,0,1]);
        assert.strictEqual(M.song,song);
      });
    } finally { Object.assign(U.spl,saved); U.design.tool=tool; }
  };
  T['lo-res: SCRIPT offers Use for a fresh effect only, and never for stale or already applied code'] = async () => {
    const original = V.clone(M.song), saved = {...U.spl}, A = window.S88App;
    try {
      await C.exec('song.init', {}, {confirmed:true});
      V.selectTrack(1);
      await lores(async () => {
        LO.go('script');
        const {src} = await A.splOpen('effects/tremolo');
        H.frames(2); assert(!H.hit('lo.sp.use'));
        tapId('lo.sp.run');
        assert(await H.until(() => { H.frames(1); return H.hit('lo.sp.use'); }), U.spl.err);
        const h = Doc.history.length;
        tapId('lo.sp.use');
        const inserts = () => A.inserts(M.song.tracks[1]);
        assert.strictEqual(inserts()[0].prog,0);
        assert.deepStrictEqual(inserts()[0].p.slice(0,2),[50,65]);
        assert.strictEqual(Doc.history.length,h+1);
        V.undo(); assert.strictEqual(inserts().length,0);
        V.undo(); H.frames(2); assert(!H.hit('lo.sp.use'));
        const applied = src + '\ndesign.use\n';
        C.exec('spl.text',{value:applied}); await C.exec('spl.run'); H.frames(2);
        assert.strictEqual(inserts().length,1); assert(!H.hit('lo.sp.use'));
        C.exec('spl.text',{value:src}); await C.exec('spl.run'); H.frames(2);
        assert(H.hit('lo.sp.use'));
        C.exec('design.prog',{value:0}); H.frames(2); assert(!H.hit('lo.sp.use'));
        C.exec('design.prog',{value:1}); C.exec('spl.text',{value:src+'# changed'}); H.frames(2);
        assert(!H.hit('lo.sp.use'));
      });
    } finally { Object.assign(U.spl,saved); V.setSong(original); }
  };
  T['lo-res: SCRIPT previews Key swell with a private gate and velocity'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'effects/key-swell'}); H.frames(2);
        const before=json(), d=()=>A.effectDraft();
        tapId('lo.sp.effect'); assert(await H.until(()=>d()?.wet)); H.frames(2);
        assert(d().hold===50 && d().velocity===100);
        tapId('lo.sp.effect.velocity'); assert(d().velocity!==100);
        tapId('lo.sp.effect.signal'); assert(d().velocity!==100 && d().hold===50);
        tapId('lo.sp.effect'); assert(d().velocity===100 && d().hold===50);
        assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT previews Second string with a temporary test note'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'effects/string'}); H.frames(2);
        const before=json(), d=()=>A.effectDraft();
        tapId('lo.sp.effect'); assert(await H.until(()=>d()?.wet)); H.frames(2);
        assert.strictEqual(d().note,-1);
        tapId('lo.sp.effect.note'); const note=d().note;
        assert(note>=0 && note<=127);
        tapId('lo.sp.effect.signal'); assert.strictEqual(d().note,note);
        tapId('lo.sp.effect'); assert.strictEqual(d().note,-1);
        assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT auditions a single band by touch'] = async () => {
    const saved={...U.spl}, design={...U.design}, L=window.S88L, play=L.playBuffer;
    let sound;
    try {
      L.playBuffer=buf=>{ sound=buf; return true; };
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'effects/band-shuffle'}); H.frames(2);
        const before=json(), d=()=>window.S88App.effectDraft();
        tapId('lo.sp.effect'); assert(await H.until(()=>d()?.wet)); H.frames(2);
        const h=hit('sp.effect.bands');
        tap(h.x+1,h.y+3);
        assert.strictEqual(d().heardBand,0);
        assert(sound[0].some(v=>v!==0));
        assert(H.texts.some(t=>t.s.includes('120 Hz')));
        tapId('lo.sp.effect.dry');
        assert.strictEqual(d().heardBand,undefined);
        assert.strictEqual(json(),before);
      });
    } finally { L.playBuffer=play; Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT previews Duck with an independent Input B switch'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'effects/duck'}); H.frames(2);
        const before=json(), d=()=>A.effectDraft();
        tapId('lo.sp.effect'); assert(await H.until(()=>d()?.wet)); H.frames(2);
        assert(d().side && !d().hit);
        assert(H.texts.some(t=>t.s.includes('CYCLES  '+d().read.registers.used+' REG')));
        tapId('lo.sp.effect.side'); assert(!d().side);
        tapId('lo.sp.effect.signal'); assert(!d().side && d().hit);
        tapId('lo.sp.effect.side'); assert(d().side.length===d().dry.length);
        tapId('lo.sp.effect'); assert(d().side && !d().hit);
        assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT previews Tremolo and keeps Depth across source and Use'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('track.select',{t:1});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'effects/tremolo'}); H.frames(2);
        const before=json(), d=()=>A.effectDraft();
        tapId('lo.sp.effect'); assert(await H.until(()=>d()?.wet)); H.frames(2);
        assert(!d().hit); tapId('lo.sp.effect.1');
        const depth=d().values[1]; assert.notStrictEqual(depth,65);
        tapId('lo.sp.effect.signal'); assert(d().hit);
        tapId('lo.sp.effect.source'); assert(hit('sp.src'));
        tapId('lo.sp.effect.source'); assert.strictEqual(d().values[1],depth);
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>{H.frames(1);return H.hit('lo.sp.use');}),U.spl.err);
        tapId('lo.sp.use'); assert.strictEqual(A.inserts(M.song.tracks[1])[0].p[1],depth);
        V.undo(); V.undo(); assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT gives Splicer room to record and restores Draft after extending'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('section.bars',{k:0,bars:1});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'transitions/splicer'}); H.frames(2);
        assert(!H.hit('lo.sp.draft') && H.texts.some(t=>t.s.includes('Splicer needs')));
        tapId('lo.sp.extend'); H.frames(2);
        assert.strictEqual(M.song.sections[0].bars,2);
        assert(hit('lo.sp.draft') && H.texts.some(t=>t.s.includes('Record 4 beats')));
        V.undo(); H.frames(2); assert(hit('lo.sp.extend'));
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT previews a pulse, moves Shape and uses the print on a track'] = async () => {
    const original=V.clone(M.song), saved={...U.spl}, design={...U.design}, A=window.S88App;
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('track.select',{t:1});
      await lores(async()=>{
        LO.go('script'); await C.exec('spl.open',{name:'voices/pulse'}); H.frames(2);
        const before=json();
        tapId('lo.sp.voice'); assert(await H.until(()=>A.voiceDraft())); H.frames(2);
        const d=()=>A.voiceDraft(), first=A.voiceCycle(d());
        tapId('lo.sp.voice.0'); assert.notDeepStrictEqual(A.voiceCycle(d()),first);
        const pos=d().program.defaults[0]; assert(pos>0);
        const calls=H.L.calls.length; tapId('lo.sp.voice.hear');
        assert(H.L.calls.slice(calls).some(c=>c[0]==='playBuffer'));
        tapId('lo.sp.voice.source'); assert(hit('sp.src')); assert(d().source);
        tapId('lo.sp.voice.source'); assert.strictEqual(d().program.defaults[0],pos);
        assert.strictEqual(json(),before);
        tapId('lo.sp.run'); assert(await H.until(()=>H.hit('lo.sp.use')));
        tapId('lo.sp.use'); assert.strictEqual(V.patch().ops[U.op].pos,Math.round(pos*127/100));
        V.undo(); V.undo(); assert.strictEqual(json(),before);
      });
    } finally { V.setSong(original); Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['lo-res: SCRIPT keyboard names the control, completes its field and locates a mismatched bracket'] = () => lores(async () => {
    const saved={...U.spl};
    try {
      const src='use "controls"\nlet pitch=slider("pitch","Tilt",0,45,18)\nsay pitch.v';
      LO.go('script'); C.exec('spl.text',{value:src}); H.frames(2);
      tapId('sp.src'); H.key('End',{ctrlKey:true}); H.frames(2);
      assert(H.texts.some(t=>/Tilt.*pitch.value/.test(t.s)));
      tapId('lo.kb.tab'); assert.strictEqual(K.edit.value.trim(),src+'alue');
      K.cancelEdit(); C.exec('spl.text',{value:'say [\n  max(1, 2]\n]'}); H.frames(2);
      tapId('sp.src'); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('Line 2') && t.s.includes('Use ) instead of ]')));
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); }
  });
  T['lo-res: SCRIPT keyboard shows the current library argument'] = () => lores(async () => {
    const saved={...U.spl};
    try {
      LO.go('script'); C.exec('spl.text',{value:'use "music"\nsay pitches("C4", '}); H.frames(2);
      tapId('sp.src'); H.key('End',{ctrlKey:true}); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('2/2 offsets')));
      H.key('Home'); H.frames(2);
      assert(!H.texts.some(t=>t.s.includes('2/2 offsets')));
    } finally { K.cancelEdit(); Object.assign(U.spl,saved); }
  });
  T['lo-res: SCRIPT opens a voice, edits a wrapped line and keeps the source across displays'] = async () => {
    const saved = { ...U.spl }, original = V.clone(M.song);
    try {
      await lores(async () => {
        LO.go('script'); C.exec('spl.text', { value: 'song.bpm vlaue=90' }); H.frames(2);
        assert(H.texts.some(t => t.s.includes('Try value=')), 'the correction is visible');
        C.exec('spl.text', { value: 'song.bp' }); H.frames(2);
        const field = hit('sp.src'); tap(field.x + 110, field.y + 6);
        assert(H.texts.some(t => t.s.includes('song.bpm?')), 'the keyboard shows the current suggestion');
        tapId('lo.kb.tab');
        assert(!H.texts.some(t => t.s.includes('song.bpm?')), 'completion clears the error immediately');
        assert.strictEqual(K.edit.value, 'song.bpm ');
        tapId('lo.kb.ok'); H.frames(2);
        tapId('lo.sp.open'); row('VOICES'); row('DRAWBAR ORGAN');
        assert(await H.until(() => U.spl.name === 'voices/organ'));
        const src = U.spl.src;
        H.frames(2); tapId('lo.sp.open'); row('Choose script icon'); row('Transitions'); row('BREATH');
        assert.strictEqual(window.S88App.splIcon(U.spl.src),'rx:BREATH');
        H.frames(2); tapId('lo.sp.open'); row('Choose script icon'); row('Studios'); row('PULSE');
        assert.strictEqual(window.S88App.splIcon(U.spl.src),'studioPulse');
        H.frames(2); tapId('lo.sp.open'); row('Choose script icon'); row('No icon');
        assert.strictEqual(U.spl.src,src.replace('# @icon piano\n',''));
        C.exec('spl.text',{value:src});
        H.frames(2); assert(hit('sp.src.bar.dn'));
        tapId('sp.src.bar.dn'); assert.strictEqual(K.scrolls['sp.src:text'].y, 1);
        tapId('sp.src.bar.up');
        const h = hit('sp.src'); tap(h.x + 55, h.y + 22);
        assert(K.edit.caret > 20 && K.edit.caret < src.indexOf('\n'), 'tap placed in the continuation');
        const at = K.edit.caret;
        tapId('lo.kb.symbols'); tapId('lo.kb.0.0'); tapId('lo.kb.newline');
        assert.strictEqual(K.edit.value, src.slice(0, at) + '=\n' + src.slice(at));
        tapId('lo.kb.cancel'); assert.strictEqual(U.spl.src, src);
        tapId('sp.find'); H.type('drawbars'); tapId('lo.kb.ok'); H.frames(2);
        assert.strictEqual(window.S88Text.selected(K.edit), 'drawbars');
        H.type('stops'); tapId('lo.kb.ok');
        assert.strictEqual(U.spl.src, src.replace('drawbars', 'stops'));
        tapId('lo.sp.run'); assert(await H.until(() => { H.frames(1); return H.hit('lo.sp.use'); }));
        tapId('lo.sp.use'); assert.strictEqual(V.patch().ops[U.op].type, 'TABLE');
      });
      assert(U.spl.src.includes('stops'));
    } finally { Object.assign(U.spl, saved); V.setSong(original); }
  };
  T['lo-res: the keyboard: a name typed with taps; CANCEL leaves it; a hardware key types too'] = async () => {
    await lores(async () => {
      const name = M.song.name;
      tapId('lo.tab.more'); tapId('lo.more.setup'); tapId('lo.s.0'); assert(K.edit, 'typing'); assert(H.hit('lo.kb.ok'), 'the keyboard');
      for (let k = 0; k < 12; ++k) tapId('lo.kb.del');
      tapId('lo.kb.1.0'); tapId('lo.kb.1.1'); tapId('lo.kb.space'); H.key('x'); tapId('lo.kb.ok');
      assert.strictEqual(M.song.name, 'QW X', 'typed: ' + M.song.name); V.undo(); assert.strictEqual(M.song.name, name);
      C.exec('file.rename'); H.frames(1); assert(K.dialog && K.edit, 'a rename asks'); tapId('lo.kb.del'); tapId('lo.kb.cancel'); assert(!K.dialog && !K.edit, 'CANCEL'); assert.strictEqual(M.song.name, name);
    });
  };

  T['lo-res: a list scrolls under a finger, a flick carries on and settles on a whole row; a drag that starts on a row does not choose it'] = async () => {
    await lores(async () => {
      tapId('lo.tab.play'); C.exec('lo.sheet', { kind: 'presets' }); H.frames(2);
      const s = U.lo.sheet.sc, r0 = hit('lo.sh.4'), [x, y] = H.center(r0), j0 = json();
      H.drag(x, y + 40, x, y - 40, 4, touch); assert(s.y > 40, 'the list moved: ' + s.y); assert.strictEqual(json(), j0, 'nothing chosen'); assert(U.lo.sheet, 'still open');
      const y1 = s.y; H.frames(10); assert(s.y >= y1, 'it carried on: ' + y1 + ' -> ' + s.y); H.frames(40); assert.strictEqual(s.v, 0, 'and stopped'); assert.strictEqual(s.y % 28, 0, 'on a whole row: ' + s.y);
      C.exec('lo.sheetClose');
    });
  };

  T['lo-res: PLAY: a track at a time (arrows, a swipe, the list), its patterns, its bars played as PERFORM; TRANSITION; MOVES'] = async () => {
    await lores(async () => {
      tapId('lo.tab.play'); assert.strictEqual(U.page, 'arrange'); assert.strictEqual(U.arrange.view, 1, 'ARRANGE\'s PERFORM view');
      view('play', 'bars'); V.selectTrack(0); H.frames(1);
      H.key('ArrowRight'); assert.strictEqual(U.track, 1, 'right: the next track'); H.key('ArrowLeft'); assert.strictEqual(U.track, 0);
      tapId('lo.next'); assert.strictEqual(U.track, 1); tapId('lo.prev'); assert.strictEqual(U.track, 0);
      tapId('lo.prev'); assert.strictEqual(U.track, M.song.tracks.length - 1, 'round to the last');
      V.selectTrack(0); H.frames(1);
      const card = hit('lo.trk'); H.drag(card.x + card.w - 10, card.y + 10, card.x + 20, card.y + 10, 6, touch); assert.strictEqual(U.track, 1, 'a swipe left: the next track');
      tapId('lo.trk'); assert.strictEqual(U.lo.sheet.kind, 'tracks', 'a tap: the list'); row('4 '); assert.strictEqual(U.track, 3); assert.strictEqual(U.lo.sheet, null);
      const t = trackOfMode(0); V.selectTrack(t); U.lo.set = 0; H.frames(1);
      const k = LO.SETS[0][1][0], bar = hit('lo.' + k + '.' + t); assert(bar.h >= 26);
      H.drag(bar.x + 5, bar.y + 10, bar.x + bar.w - 5, bar.y + 10, 6, touch); assert(C.reached.get('perform.gesture') > 0, 'a gesture');
      tapId('lo.set'); assert.strictEqual(U.lo.set, 1, 'the next SET'); assert(H.hit('lo.' + LO.SETS[1][1][0] + '.' + t), 'its bars');
      tapId('lo.mute'); assert.strictEqual(M.song.tracks[t].mute, 1); V.undo();
      tapId('lo.pat.0'); assert(C.reached.get('pattern.queue') > 0);
      tapId('lo.p.remix'); assert.strictEqual(LO.viewOf('play'), 'remix'); assert(H.hit('lo.v.play.bars'), 'the views'); assert(K.hits.some(h => h.cmd === 'remix.pad'), 'the pads');
      tapId('lo.v.play.moves'); const sm = K.hits.find(h => h.cmd === 'perform.smooth' && h.args && h.args.v === 7); assert(sm); tap(...H.center(sm)); assert.strictEqual(M.song.perform.smooth, '8 BARS'); V.undo();
    });
  };

  T['lo-res: NOTES shape picker draws a stack in one gesture and Fold changes the rows'] = async () => {
    const song=V.clone(M.song),roll={...U.roll},lo={...U.lo},track=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        V.selectTrack(trackOfMode(0)); LO.go('notes'); view('notes','grid');
        Object.assign(U.lo,{zoom:2,sy:-1,sx:0,fold:1}); C.exec('roll.draw'); H.frames(2);
        const choose=(tool,name)=>{tapId('lo.n.sel'); row(tool); row(name); H.frames(2);};
        choose('FOLD','ACTIVE'); tapId('lo.n.unfold'); assert.strictEqual(U.lo.fold,1);
        choose('CHORDS','SEVENTH');
        assert.strictEqual(C.iconOf('roll.chord'),'noteDrawSeventh');
        const g=hit('lo.n.grid'), x=g.x+10,y=g.y+g.h-12;
        H.down(x,y,touch); H.frames(2);
        assert.strictEqual(V.pattern().notes.length,0,'holding previews the stack');
        H.move(x+48,y,touch); H.frames(1); H.up(x+48,y,touch); H.frames(2);
        const notes=V.pattern().notes;
        assert.strictEqual(notes.length,4);
        assert(notes.every(n=>n.s===0 && n.l===3));
        choose('FOLD','ACTIVE');
        assert.deepStrictEqual(LO.rowsOf(V.pattern()),notes.map(n=>n.n));
        choose('FOLD','NONE'); assert.strictEqual(LO.rowsOf(V.pattern()).length,128);
        choose('FOLD','CHORD'); assert(notes.every(n=>LO.rowsOf(V.pattern()).includes(n.n)));
        V.undo(); assert.strictEqual(V.pattern().notes.length,0);
        V.selectTrack(trackOfMode(1)); view('notes','grid'); H.frames(2);
        assert.strictEqual(C.bind('roll.chord').get(),0);
        assert(!LO.sheetDef({kind:'rollTool'}).items.some(it=>it.label==='CHORDS'));
      });
    } finally { V.setSong(song); V.selectTrack(track); Object.assign(U.roll,roll); Object.assign(U.lo,lo); }
  };
  T['lo-res: NOTES: drag the keys up and down to move through the octaves (a flick glides and settles on a whole row), C rows named; draw, take away, select'] = async () => {
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.zoom = 1; U.lo.sy = 10; U.lo.sx = 0; H.frames(2);
      const keys = hit('lo.n.keys'); assert(keys.w >= 26, 'the keys: a finger wide');
      assert(H.texts.some(x => /^C\d$/.test(x.s)), 'the octaves named: ' + H.texts.map(x => x.s).filter(s => /^[A-G]#?\d$/.test(s)).join(' '));
      const [kx, ky] = H.center(keys);
      H.drag(kx, ky - 30, kx, ky + 30, 3, touch); assert(U.lo.sy > 12, 'dragging the keys down shows higher rows: ' + U.lo.sy);
      for (let k = 0; k < 40; ++k) H.frames(1); assert.strictEqual(U.lo.sy, Math.round(U.lo.sy), 'settled on a whole row: ' + U.lo.sy); assert.strictEqual(U.lo.vy, 0);
      const sy = U.lo.sy; H.drag(kx, ky + 20, kx, ky - 20, 4, touch); for (let k = 0; k < 40; ++k) H.frames(1); assert(U.lo.sy < sy, 'and back up');
      assert(C.reached.get('lo.scroll') > 0, 'a scroll is a command');
      // drawing
      U.lo.zoom = 2; U.lo.sy = 999; H.frames(2);
      const g = hit('lo.n.grid'), P = () => M.song.tracks[p].patterns[M.song.tracks[p].cur], n0 = P().notes.length;
      let cx = g.x + 12, cy = g.y + 4;
      for (let s = 0; s < 10; ++s) { cx = g.x + s * 24 + 12; tap(cx, cy); if (P().notes.length === n0 + 1) break; V.undo(); }
      assert.strictEqual(P().notes.length, n0 + 1, 'a tap on an empty cell draws a note');
      const pitch = P().notes.at(-1).n;
      tap(cx, cy); assert.strictEqual(P().notes.length, n0, 'a tap on it takes it away');
      C.exec('note.add', { notes: [{ s: 3, n: pitch, l: 1, o: -100/3 }] }); H.frames(2);
      const early = hit('lo.n.grid').spots().at(-1);
      assert(Math.abs(early[0] - g.x - (8/3 + 0.5) * 24) < 1, 'the triplet is drawn before step 3');
      tap(g.x + 2.8 * 24, early[1]);
      assert.strictEqual(P().notes.length, n0, 'tap the leading edge of the triplet');
      H.drag(cx, cy, cx + 24 * 3, cy, 6, touch); assert.strictEqual(P().notes.length, n0 + 1, 'a drag draws a longer note'); assert(P().notes.some(n => n.l === 4), 'four steps long');
      tapId('lo.n.sel'); row('SELECT'); assert.strictEqual(U.roll.tool, 1, 'SELECT'); tap(cx, cy); assert.strictEqual(U.roll.sel.length, 1, 'a tap chooses the note');
      view('notes', 'edit'); const del = K.hits.find(h => h.cmd === 'sel.delete'); tap(...H.center(del)); assert.strictEqual(P().notes.length, n0, 'EDIT: DELETE');
      V.undo(); V.undo(); C.exec('roll.draw'); U.roll.sel = [];
      view('notes', 'grid'); tapId('lo.n.zo'); assert.strictEqual(U.lo.zoom, 1); tapId('lo.n.len'); assert.strictEqual(U.lo.len, 1, 'LEN 2'); U.lo.len = 0;
    });
  };

  T['lo-res: NOTES: a drum\'s pads, steps and tools; a mono track\'s steps; lanes drawn; a mangle added and set; the views listed'] = async () => {
    await lores(async () => {
      const d = trackOfMode(3); V.selectTrack(d); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.dtool = 0; H.frames(1);
      tapId('lo.n.pad2'); assert.strictEqual(U.pad, 2, 'a pad chosen');
      const pat = () => M.song.tracks[d].patterns[M.song.tracks[d].cur], hitAt = s => pat().notes.find(n => n.n === 2 && n.s === s);
      const was = !!hitAt(5); tapId('lo.n.st5'); assert.strictEqual(!!hitAt(5), !was, 'a tap on step 6 toggles the hit'); V.undo();
      if (!hitAt(5)) tapId('lo.n.st5'); U.lo.dtool = 1; H.frames(1); const a0 = !!hitAt(5).a; tapId('lo.n.st5'); assert.strictEqual(!!hitAt(5).a, !a0, 'ACCENT'); U.lo.dtool = 0;
      tapId('lo.n.view'); assert.strictEqual(U.lo.sheet.kind, 'views'); row('LANES'); assert.strictEqual(LO.viewOf('notes'), 'lanes');
      U.roll.ltool = 0; U.roll.lane = -1; H.frames(1); const gr = hit('lo.n.lgraph'); H.drag(gr.x + 4, gr.y + 4, gr.x + gr.w - 4, gr.y + 30, 8, touch); assert(C.reached.get('lane.set') > 0, 'velocity drawn');
      view('notes', 'mangles'); tapId('lo.n.madd'); const first = LO.sheetDef(U.lo.sheet).items[0]; row(first.label); assert.strictEqual(pat().mangles.length >= 1, true, 'a mangle');
      if (!K.hits.some(h => h.cmd === 'mangle.param')) { const sel = K.hits.find(h => h.cmd === 'mangle.select'); tap(...H.center(sel)); H.frames(1); } assert(K.hits.some(h => h.cmd === 'mangle.param'), 'its settings');
      // a mono track: STEPS
      const m = trackOfMode(1); V.selectTrack(m); view('notes', 'steps'); assert.strictEqual(LO.viewOf('notes'), 'steps');
      const sp = hit('lo.n.sp0'), [x, y] = H.center(sp), P = () => M.song.tracks[m].patterns[M.song.tracks[m].cur];
      drag(sp, x, y + 10, x, y - 20); assert(C.reached.get('step.pitch') > 0, 'a drag sets the step\'s note');
      V.selectTrack(d); assert.notStrictEqual(LO.viewOf('notes'), 'steps', 'a drum has no STEPS'); void P;
    });
  };

  T['lo-res: SUB playback stays visible when another variation is being edited'] = async () => {
    const initial=V.clone(M.song), t=U.track, sub=U.roll.sub, app=window.S88App, play=app.playStep, state=M.trackState;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1);
      for(let s=0;s<8;s++) C.exec('sub.add',{s,len:1,lo:60,hi:62});
      for(let i=1;i<16;i++) C.exec('sub.addVar',{k:7});
      C.exec('sub.rep',{k:7,v:1,value:16}); C.exec('sub.show',{k:7,v:2});
      await lores(async()=>{
        LO.go('notes'); view('notes','subs');
        M.trackState=M.song.tracks.map(()=>({pass:0}));
        app.playStep=t=>{ M.trackState[t].pass=2; return 0; };
        H.frames(2);
        assert.strictEqual(K.hits.filter(h=>h.cmd==='sub.pick').length,8);
        const status=()=> {
          assert(H.texts.some(t=>t.s.startsWith('EDIT C')));
          assert(H.texts.some(t=>/^PLAY B +2\/16$/.test(t.s)));
        };
        status(); LO.scrollBy('lo.n.sb',140); H.frames(2); status();
        assert(H.texts.some(t=>t.s==='KEEP C ONLY'));
        app.playStep=()=>null; H.frames(2);
        assert(H.texts.some(t=>t.s==='16 VARIATIONS'));
      });
    } finally { app.playStep=play; M.trackState=state; V.setSong(initial); V.selectTrack(t); U.roll.sub=sub; H.frames(1); }
  };
  T['lo-res: SUBs (spec 19) by touch: drawn as a box on the notes and across a drum\'s steps, chosen, their variants added, shown, moved, repeated, deleted, back to plain notes'] = async () => {
    const start = json(), E = window.S88Edits;
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); C.exec('pattern.new'); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.zoom = 2; U.lo.sy = 3; U.lo.sx = 0; H.frames(2);
      const pat = () => M.song.tracks[p].patterns[M.song.tracks[p].cur];
      tapId('lo.n.sel'); row('SUB'); assert.strictEqual(U.roll.tool, 2, 'the SUB tool');
      const g = hit('lo.n.grid'); H.drag(g.x + 5, g.y + 5, g.x + 24 * 4 - 5, g.y + 22 * 2 + 5, 6, touch);
      assert.strictEqual((pat().subs || []).length, 1, 'a box drawn: a SUB'); assert.strictEqual(pat().subs[0].len, 4, 'four steps'); assert(pat().subs[0].hi > pat().subs[0].lo, 'over rows');
      K.lint.clear(); K.overlaps.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold with a SUB');
      view('notes', 'subs'); assert(H.hit('lo.n.subdraw'), 'DRAW A SUB');
      const tapCmd = (cmd, f) => { let h = null; U.lo.scr['lo.n.sb'] = { y: 0, v: 0 }; for (let k = 0; k < 12 && !h; ++k) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.h >= 20); if (!h) U.lo.scr['lo.n.sb'].y += 28; } assert(h, 'a control for ' + cmd); tap(...H.center(h)); };
      tapCmd('sub.addVar'); assert.strictEqual(pat().subs[0].vars.length, 2, 'NEW variant');
      tapCmd('sub.dupVar'); assert.strictEqual(pat().subs[0].vars.length, 3, 'DUPLICATE');
      tapCmd('sub.show', a => a.v === 1); assert.strictEqual(pat().subs[0].sel, 1, 'B shown');
      tapCmd('sub.moveVar', a => a.to === 0); assert.strictEqual(pat().subs[0].sel != null, true); assert(C.reached.get('sub.moveVar') > 0, 'moved earlier');
      tapCmd('sub.rep'); tapId('lo.np.3'); tapId('lo.np.OK'); assert(pat().subs[0].vars.some(v => v.rep === 3), 'REPEATS typed: 3');
      tapCmd('sub.delVar'); assert.strictEqual(pat().subs[0].vars.length, 2, 'DELETE');
      tapCmd('sub.dissolve'); assert.strictEqual((pat().subs || []).length, 0, 'PLAIN NOTES');
      // a drum: the SUB tool across the steps
      const d = trackOfMode(3); V.selectTrack(d); C.exec('pattern.new'); view('notes', 'grid'); C.exec('lo.tool', { value: 4 }); H.frames(1);
      const a0 = hit('lo.n.st0'), a3 = hit('lo.n.st3'); H.drag(...H.center(a0), ...H.center(a3), 6, touch);
      const dp = M.song.tracks[d].patterns[M.song.tracks[d].cur]; assert.strictEqual((dp.subs || []).length, 1, 'a drum SUB'); assert.strictEqual(dp.subs[0].len, 4);
      tapId('lo.n.st1'); assert(C.reached.get('sub.pick') > 0, 'a tap in it chooses it'); U.lo.dtool = 0;
      void E;
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
    assert.strictEqual(json(), start);
  };

  T['lo-res: a SUB\'s box by touch: its edges a step or a row at a time (what it drops said, undone), moved by the buttons and by a drag inside it, stopped at the pattern\'s start'] = async () => {
    const start = json(), E = window.S88Edits;
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); C.exec('pattern.new');
      const pat = () => M.song.tracks[p].patterns[M.song.tracks[p].cur], u = () => pat().subs[0], at = () => [u().s, u().len, u().lo, u().hi], rows = LO.rowsOf(pat());
      const plain = () => JSON.stringify(pat().notes.map(n => [n.s, n.n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
      const lo = rows[rows.indexOf(rows.find(n => n >= 60))], hi = rows[rows.indexOf(lo) + 2];
      C.exec('note.add', { notes: [{ s: 2, n: lo, l: 1 }] }); C.exec('sub.add', { s: 0, len: 4, lo, hi }); C.exec('sub.addVar', { k: 0 }); C.exec('note.add', { notes: [{ s: 3, n: lo, l: 1 }] }); C.exec('sub.show', { k: 0, v: 0 });
      const notes0 = plain();
      tapId('lo.tab.notes'); view('notes', 'subs');
      const tapCmd = (cmd, f) => { let h = null; U.lo.scr['lo.n.sb'] = { y: 0, v: 0 }; for (let k = 0; k < 16 && !h; ++k) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.h >= 20 && q.y + q.h <= 200); if (!h) U.lo.scr['lo.n.sb'].y += 28; } assert(h, 'a control for ' + cmd); tap(...H.center(h)); return h; };
      assert(H.texts.some(x => /^ITS BOX/.test(x.s)) || (() => { for (let k = 0; k < 8; ++k) { U.lo.scr['lo.n.sb'] = { y: 28 * k, v: 0 }; H.frames(1); if (H.texts.some(x => /^ITS BOX/.test(x.s))) return true; } return false; })(), 'the box\'s own rows');
      // the end a step later, the start a step later: the box covers steps 2 to 5 (1-based); B's note stays where it plays
      tapCmd('sub.resize', a => a.len === 5 && a.s === 0); assert.deepStrictEqual(at(), [0, 5, lo, hi], 'END: a step more');
      const s0 = json(); tapCmd('sub.resize', a => a.s === -1); assert.strictEqual(json(), s0, 'START cannot go before the pattern');
      tapCmd('sub.resize', a => a.s === 1); assert.deepStrictEqual(at(), [1, 4, lo, hi], 'START: a step later'); assert.deepStrictEqual(u().vars[1].notes.map(n => [n.s, n.n - 0]), [[2, 0]], 'B\'s note where it was');
      // the end two steps sooner: B's note on step 4 is dropped, and the status line says so; undo brings it back
      tapCmd('sub.resize', a => a.len === 3 && a.s === 1); tapCmd('sub.resize', a => a.len === 2 && a.s === 1); assert.deepStrictEqual(at(), [1, 2, lo, hi]);
      assert.strictEqual(u().vars[1].notes.length, 0, 'B\'s note dropped'); assert(/^1 note in other variants dropped/.test(K.toast.text), 'said: ' + K.toast.text);
      assert.strictEqual(plain(), notes0, 'the plain notes are where they were');
      tap(...H.center(K.hits.find(q => q.cmd === 'edit.undo'))); assert.strictEqual(u().vars[1].notes.length, 1, 'UNDO: it is back'); assert.deepStrictEqual(at(), [1, 3, lo, hi]);
      // the top a row higher, then the whole box a step later and a row lower
      tapCmd('sub.resize', a => a.hi > hi); assert.strictEqual(u().hi, rows[rows.indexOf(hi) + 1], 'TOP: a row higher');
      tapCmd('sub.move', a => a.s === 2); assert.deepStrictEqual(at().slice(0, 2), [2, 3], 'MOVE: a step later'); assert.deepStrictEqual(u().vars[1].notes.map(n => [n.s, n.n]), [[2, 0]], 'B goes with it');
      tapCmd('sub.move', a => a.lo < lo); assert(u().lo < lo, 'MOVE: lower'); assert.strictEqual(plain(), notes0, 'no note moved');
      // a drag inside it on the notes, with the SUB tool, moves it too
      view('notes', 'grid'); C.exec('roll.sub'); U.lo.zoom = 2; U.lo.sx = 0; U.lo.vy = 0; U.lo.sy = Math.max(0, rows.indexOf(u().lo) - 1); H.frames(2);
      const g = hit('lo.n.grid'), r0 = U.lo.sy, cell = (s, n) => [g.x + (s + 0.5) * 24, g.y + g.h - (rows.indexOf(n) - r0 + 1) * 22 + 11];
      const was = at(); H.drag(...cell(was[0], was[2]), ...cell(was[0] + 2, was[2]), 6, touch); assert.deepStrictEqual(at(), [was[0] + 2].concat(was.slice(1)), 'dragged two steps later');
      K.lint.clear(); K.overlaps.clear(); view('notes', 'subs'); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold with the box\'s rows');
      C.exec('roll.draw'); void E;
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
    assert.strictEqual(json(), start);
  };

  T['lo-res: a sound saved with SAVE as a user preset (named on the keyboard), found in FILES as yours, deleted'] = async () => {
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.more'); tapId('lo.more.sound'); C.exec('lo.view', { page: 'sound', v: 'main' }); H.frames(1);
      tap(...H.center(K.hits.find(h => h.cmd === 'sound.keep'))); assert(K.edit, 'SAVE asks for a name on the keyboard');
      for (let k = 0; k < 20; ++k) tapId('lo.kb.del'); tapId('lo.kb.1.0'); tapId('lo.kb.ok'); await H.until(() => (window.S88L.user.patches || []).some(u => u.name === 'Q'));
      tapId('lo.tab.more'); tapId('lo.more.files'); C.exec('lo.view', { page: 'files', v: 'presets' }); C.exec('presets.kind', { v: 0 }); C.exec('presets.cat', { cat: 'ALL' }); H.frames(1);
      let mine = null; for (let k = 0; k < 40 && !mine; ++k) { H.frames(1); mine = K.hits.find(h => h.cmd === 'presets.pick' && h.h >= 20 && (h.leads || []).includes('preset.delete')); if (!mine) { U.lo.scr['lo.fl.p'] = U.lo.scr['lo.fl.p'] || { y: 0, v: 0 }; U.lo.scr['lo.fl.p'].y += 56; } }
      assert(mine, 'the kept sound in the list, marked yours'); tap(...H.center(mine));
      tapId('lo.fl.pdel'); assert(K.dialog, 'it asks'); tapId('dlg.b1'); await H.until(() => !(window.S88L.user.patches || []).some(u => u.name === 'Q'));
      assert(C.reached.get('preset.delete') > 0, 'deleted');
    });
  };

  T['lo-res: SAMPLE CHOP by a finger (section 31): the chosen chopped, its slices TO KEYS (SLICE on the operator), TO PADS; a driver preset'] = async () => {
    const start = json();
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); U.op = 0;
      const g = window.S88D.sampleGroups().find(x => x.zones === 1 && !x.user); assert(g, 'a one-zone instrument');
      U.sample.sel = g.group; U.sample.chopBy = V.CHOP_BY.findIndex(x => x.id === '8 PARTS');
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'chosen');
      const btn = (cmd, form = 'lo.sm.c') => { H.frames(1); // (below the fold: the page scrolled until it is whole)
        for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === cmd && q.h >= 20); ++k) { const sc = U.lo.scr[form] = U.lo.scr[form] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
        const h = K.hits.find(q => q.cmd === cmd && q.h >= 20); assert(h, 'a ' + cmd + ' button'); tap(...H.center(h)); };
      btn('sample.chop'); await H.until(() => !!(M.samples[V.sampleZoneShown()] || {}).slices);
      const sl = M.samples[V.sampleZoneShown()].slices; assert(sl.length > 1, 'CHOP made slices');
      btn('sample.toKeys');
      const op = M.song.tracks[t].patch.ops[0];
      assert.strictEqual(op.type, 'SAMPLE'); assert.strictEqual(op.slice, -2, 'BY KEY'); assert.deepStrictEqual(op.slices, sl, 'the chop goes with the song'); assert.strictEqual(op.keytrack, 0); assert.strictEqual(op.root, 60, 'slice 1 on C4');
      tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'op'); H.frames(1);
      btn('op.slice', 'lo.op'); row('SLICE 2'); assert.strictEqual(M.song.tracks[t].patch.ops[0].slice, 1, 'the operator plays slice 2 on every key');
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'chosen');
      assert(C.when('sample.toKit', {}), 'TO PADS can run'); btn('sample.toKit'); assert(await H.until(() => C.reached.get('sample.toKit') > 0), 'TO PADS ran');
      // a driver preset, on a sound without a driver
      const u = M.song.tracks.findIndex(x => x.mode !== 3 && x.patch && !x.patch.drv); if (u >= 0) { V.selectTrack(u); tapId('lo.tab.more'); tapId('lo.more.driver'); view('driver', 'tables'); btn('drv.preset', 'lo.drv.none'); assert(M.song.tracks[u].patch.drv, 'a driver from the preset'); }
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
  };

  T['lo-res: SAMPLE VINTAGE (section 62): an ERA, INTERP and CODEC by a finger, FIND LOOP; a FIR ECHO\'s TAPS'] = async () => {
    const start = json();
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); U.op = 0; C.exec('op.kind', { k: 0, type: 'SAMPLE' });
      const g = window.S88D.sampleGroups().find(x => x.zones === 1 && !x.user); U.sample.sel = g.group;
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'vintage');
      const pick = (/** @type {string} */ cmd) => { H.frames(1); // (below the fold: the page scrolled until it is whole)
        for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === cmd && q.h >= 20); ++k) { const sc = U.lo.scr['lo.sm.v'] = U.lo.scr['lo.sm.v'] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
        const h = K.hits.find(q => q.cmd === cmd && q.h >= 20); assert(h, 'a ' + cmd); tap(...H.center(h)); };
      pick('sample.era'); row('16-BIT CONSOLE');
      const op = () => M.song.tracks[t].patch.ops[0];
      assert.deepStrictEqual([op().interp, op().codec, M.song.tracks[t].patch.rate], [3, 1, 1], 'the console by a finger');
      pick('sample.interp'); row('LINEAR'); assert.strictEqual(op().interp, 1, 'INTERP LINEAR');
      pick('sample.codec'); row('ADPCM 4'); assert.strictEqual(op().codec, 2, 'CODEC ADPCM 4');
      assert(K.hits.some(q => q.cmd === 'op.value' && q.args && q.args.key === 'xfade'), 'XFADE');
      pick('sample.loopFind'); assert(await H.until(() => (U.sample.loops || []).length > 0), 'FIND LOOP found points');
      pick('sample.importEra'); row('12-BIT SAMPLER'); assert.strictEqual(M.song.importEra, 4, 'IMPORT ERA by a finger');
      while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'FIR ECHO' }); U.mix.slot = 0;
      tapId('lo.tab.mix'); view('mix', 'inserts'); H.frames(1);
      for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === 'insert.fir'); ++k) { const sc = U.lo.scr['lo.mx.in'] = U.lo.scr['lo.mx.in'] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
      assert(K.hits.some(q => q.cmd === 'insert.fir'), 'the echo\'s TAPS');
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
  };

  T['lo-res: ARRANGE: a section chosen, stretched by its grip, moved by its handle, opened; what a track plays there; SCENES launch'] = async () => {
    await lores(async () => {
      tapId('lo.tab.arrange'); assert.strictEqual(U.page, 'arrange'); view('arrange', 'song'); U.lo.scr['lo.ar.list'] = { y: 0, v: 0 }; H.frames(1);
      const s = M.song, n = s.sections.length; assert(n >= 2); U.arrange.at = 0; H.frames(1);
      const c0 = H.calls.length; tapId('lo.ar.s1'); assert.strictEqual(U.arrange.at, 1, 'a tap chooses');
      assert.strictEqual(U.lo.sheet.kind,'sceneActions');
      assert(!H.calls.slice(c0).some(c=>c[0]==='locate'));
      row('SLOWDOWN'); assert.strictEqual(M.song.sections[1].transition.mode,'SLOWDOWN');
      tapId('lo.ar.s1'); row('LENGTH'); row('2 BARS'); assert.strictEqual(M.song.sections[1].transition.length,'2 BARS');
      tapId('lo.ar.s1'); row('LENGTH'); row('DURATION');
      tapId('lo.np.3'); tapId('lo.np.OK');
      assert.strictEqual(M.song.sections[1].transition.beats,3);
      tapId('lo.ar.s1'); row('LENGTH'); row('START BEAT');
      tapId('lo.np.1'); tapId('lo.np.OK');
      assert.strictEqual(M.song.sections[1].transition.beat,0);
      V.undo(); V.undo(); H.frames(2);
      assert.strictEqual(M.song.sections[1].transition.length,'2 BARS');
      const cue=window.S88App.transitionWindow(1).cue;
      tapId('lo.ar.s1'); row('HEAR ENDING');
      assert(H.calls.slice(c0).some(c=>c[0]==='locate' && c[1]?.bar===cue));
      C.exec('transport.stop'); await H.tick(2);
      tapId('lo.ar.s1'); row('NONE'); assert(!M.song.sections[1].transition);
      tapId('lo.ar.s1'); row('PLAY FROM HERE');
      assert(V.chart().state === 'PLAYING' && H.calls.slice(c0).some(c => c[0] === 'locate' && c[1] === 1), 'and plays the song from it'); C.exec('transport.stop'); await H.tick(2);
      const g = hit('lo.ar.g1'), [gx, gy] = H.center(g), b0 = s.sections[1].bars; H.drag(gx, gy, gx + 40, gy, 6, touch); assert.strictEqual(M.song.sections[1].bars, b0 + 5, 'the grip: ' + b0 + ' -> ' + M.song.sections[1].bars); V.undo();
      const sc0 = M.song.sections[0].scene, h0 = hit('lo.ar.h0'), [hx, hy] = H.center(h0); H.drag(hx, hy, hx, hy + 30, 6, touch); assert.strictEqual(M.song.sections[1].scene, sc0, 'the handle moved it down one'); V.undo();
      tapId('lo.ar.s1'); row('EDIT SECTION'); assert.strictEqual(LO.viewOf('arrange'), 'section', 'again: it opens');
      U.lo.scr['lo.ar.sec'] = { y: 140, v: 0 }; H.frames(1); const t = 0, cellBtn = K.hits.find(h => h.cmd === 'lo.sheet' && h.args && h.args.kind === 'cell' && h.args.t === t && h.h >= 20); tap(...H.center(cellBtn));
      assert.strictEqual(U.lo.sheet.kind, 'cell'); row('REST'); const sc = window.S88Edits.sceneOf(M.song, 1); assert.strictEqual(sc.pats[t], -1, 'the track rests there'); V.undo();
      view('arrange', 'scenes'); const i = (M.song.curScene + 1) % 3; U.lo.scr['lo.sc.list'] = { y: 0, v: 0 }; H.frames(1); tapId('lo.sc.' + i); assert.strictEqual(M.song.curScene, i, 'stopped, it is the scene you are on');
    });
  };

  T['lo-res: drum and step tools keep their own choice and show the matching command icon'] = async () => {
    const old=U.track, {dtool,stepTool}=U.lo;
    try {
      await lores(async()=>{
        const drums=trackOfMode(3), mono=trackOfMode(1);
        const show=(t,v)=>{ V.selectTrack(t); LO.go('notes'); view('notes',v); H.frames(2); };
        show(drums,'grid');
        tapId('lo.n.tool'); row('SOLO');
        assert.strictEqual(hit('lo.n.pad0').cmd,'pad.solo');
        show(mono,'steps'); tapId('lo.n.tool');
        const items=LO.sheetDef(U.lo.sheet).items;
        assert.deepStrictEqual(items.map(i=>i.icon),['noteTie','noteSlide','noteAccent']);
        assert.deepStrictEqual(items[2].leads,['step.accent']);
        row('SLIDE'); assert.strictEqual(hit('lo.n.fl0').cmd,'step.slide');
        show(drums,'grid'); assert.strictEqual(hit('lo.n.pad0').cmd,'pad.solo');
        tapId('lo.n.tool');
        assert.deepStrictEqual(LO.sheetDef(U.lo.sheet).items.slice(0,4).map(i=>i.icon),['noteHit','noteAccent','noteAccentAll','noteVelocity']);
        row('ACCENT ALL'); assert.strictEqual(hit('lo.n.st0').cmd,'drum.accentStep');
        show(mono,'steps'); assert.strictEqual(hit('lo.n.fl0').cmd,'step.slide');
        assert.strictEqual(LO.getOf('lo.tool',{}),1);
      });
    } finally { V.selectTrack(old); Object.assign(U.lo,{dtool,stepTool}); }
  };
  T['lo-res: pads by touch: MUTE and SOLO on NOTES\'s pads, PLAY\'s PADS, a pad dropped in a SECTION; each one undo'] = async () => {
    await lores(async () => {
      const d = trackOfMode(3), tr = () => M.song.tracks[d], pm0 = tr().padMute | 0, ps0 = tr().padSolo | 0; V.selectTrack(d);
      // NOTES: the tool MUTE, then a tap on a pad mutes it (dimmed); SOLO solos; HIT again plays it
      tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.dtool = 5; H.frames(1);
      const pad = hit('lo.n.pad1'); assert(pad.h >= 26 && pad.w >= 26, 'a pad a finger wide'); assert.strictEqual(pad.cmd, 'pad.mute', 'with MUTE a tap mutes');
      tapId('lo.n.pad1'); assert.strictEqual(tr().padMute, pm0 ^ 2, 'the snare muted'); assert(V.padOff(tr(), 1)); V.undo(); assert.strictEqual(tr().padMute | 0, pm0, 'one undo');
      U.lo.dtool = 6; H.frames(1); tapId('lo.n.pad0'); assert.strictEqual(tr().padSolo, ps0 ^ 1, 'SOLO: the kick soloed'); V.undo();
      U.lo.dtool = 0; H.frames(1); assert.strictEqual(hit('lo.n.pad0').cmd, 'drum.pad', 'HIT: a tap plays it');
      // PLAY: the SET PADS (a drum track's): two rows of four, MUTE (the pad) and SOLO beside it
      tapId('lo.tab.play'); view('play', 'bars'); U.lo.set = LO.SETS.findIndex(x => x[0] === 'PADS'); H.frames(1);
      const pm = hit('lo.pm.4'), ps = hit('lo.ps.4'); assert(pm.h >= 26 && ps.w >= 26, 'finger sized');
      tapId('lo.pm.4'); assert.strictEqual(tr().padMute, pm0 ^ 16, 'muted from PLAY'); tapId('lo.ps.2'); assert.strictEqual(tr().padSolo, ps0 ^ 4, 'soloed from PLAY'); V.undo(); V.undo();
      assert.strictEqual(tr().padMute | 0, pm0); assert.strictEqual(tr().padSolo | 0, ps0);
      V.selectTrack(trackOfMode(0)); H.frames(1); assert(!H.hit('lo.pm.0'), 'not on a POLY track: its first SET instead'); assert(!C.when('lo.set', { v: LO.SETS.length - 1 }), 'PADS is a drum track\'s'); V.selectTrack(d); U.lo.set = 0;
      // ARRANGE, SECTION: under a drum track, its pads; a tap drops one from the section's scene
      tapId('lo.tab.arrange'); U.arrange.at = 0; view('arrange', 'section'); H.frames(1);
      const sc = () => window.S88Edits.sceneOf(M.song, 0), d0 = window.S88Edits.scenePads(sc(), d);
      let b = null; for (let k = 0; k < 40 && !b; ++k) { b = K.hits.find(h => h.id === 'lo.ar.pad' + d + '.0' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!b) { U.lo.scr['lo.ar.sec'] = { y: k * 28, v: 0 }; H.frames(1); } }
      // (and a mono track's TIE by a finger: the touch walk's reach shifts with what is on the screen)
      V.selectTrack(trackOfMode(1)); tapId('lo.tab.notes'); view('notes', 'steps'); C.exec('lo.tool',{value:0}); H.frames(1); const ty = M.song.tracks[trackOfMode(1)]; const tl = JSON.stringify(ty.patterns[ty.cur].notes);
      tapId('lo.n.fl0'); assert.notStrictEqual(JSON.stringify(M.song.tracks[trackOfMode(1)].patterns[ty.cur].notes), tl, 'TIE on a step'); V.undo();
      tapId('lo.n.tool'); row('SLIDE'); H.frames(1); tapId('lo.n.fl0'); assert(C.reached.get('step.slide') > 0, 'SLIDE on a step'); V.undo(); C.exec('lo.tool',{value:0});
      // (and a TRANCE GATE's steps, on MIX)
      const gt = M.song.tracks.findIndex(q => window.S88V.inserts(q).length < 3); assert(gt >= 0, 'a track with room for an insert'); const ni = window.S88V.inserts(M.song.tracks[gt]).length; C.exec('insert.add', { t: gt, type: 'TRANCE GATE' }); assert.strictEqual(window.S88V.inserts(M.song.tracks[gt]).length, ni + 1, 'a TRANCE GATE added'); V.selectTrack(gt); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = window.S88V.inserts(M.song.tracks[gt]).length - 1; H.frames(1);
      let gb = null; for (let k = 0; k < 40 && !gb; ++k) { gb = K.hits.find(h => h.cmd === 'insert.gate' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!gb) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(gb, 'a gate step'); const g0 = C.reached.get('insert.gate') || 0; tap(...H.center(gb)); assert(C.reached.get('insert.gate') > g0, 'a gate step tapped'); V.undo(); V.undo(); V.selectTrack(d); tapId('lo.tab.arrange'); view('arrange', 'section'); H.frames(1);
      b = null; for (let k = 0; k < 40 && !b; ++k) { b = K.hits.find(h => h.id === 'lo.ar.pad' + d + '.0' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!b) { U.lo.scr['lo.ar.sec'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(b, 'the drum track\'s pads in the section'); tap(...H.center(b)); assert.strictEqual(window.S88Edits.scenePads(sc(), d), d0 ^ 1, 'the kick dropped there'); V.undo(); assert.strictEqual(window.S88Edits.scenePads(sc(), d), d0);
    });
  };

  // (two the touch walk reaches only by chance, its reach moving with whatever else is on the screen: by a finger here)
  T['lo-res: CHORDS\'s SETS lead with the built genre\'s sequences, as HI-RES\'s; a row tapped adds it'] = async () => {
    const before = json(); U.band.themes = null; await V.bandBuild('BLUES'); H.frames(1);
    await lores(async () => {
      C.exec('lo.card', { card: 'chords' }); view('chords', 'seq'); C.exec('lo.sheet', { kind: 'progSets', p: 0 }); H.frames(1);
      const items = LO.sheetDef(U.lo.sheet).items, hi = V.chordLib(M.song);
      assert.strictEqual(items[0].cmd, 'prog.set.keep', 'KEEP THIS SEQUENCE IN A SET first');
      assert.deepStrictEqual(items[1], { head: 'BLUES' }, 'the genre first: ' + JSON.stringify(items[1]));
      const lib = items.slice(1).filter(x => x.head || x.cmd === 'prog.library');
      assert.deepStrictEqual(lib.map(x => x.head || x.label), hi.map(x => x.head || x.name), 'the same rows as HI-RES');
      const n = M.song.progs.length; row(items[2].label); assert.strictEqual(M.song.progs.length, n + 1, 'a tap adds it'); assert(C.reached.get('prog.library') > 0);
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (two the touch walk reaches by chance or not at all: a block's HEAR, far down a long chapter, and LIVE, which wants a
  // set printed from a voice design, made here by commands: each then by a finger, scrolled into view)
  T['lo-res: by touch, HEAR on a block in HELP, and LIVE on a TABLE operator printed from a design'] = async () => {
    await window.S88App.help.load(); const before = json();
    const tapIn = (list, cmd, args) => { let h = null; const fits = q => q.cmd === cmd && Object.keys(args).every(k => (q.args || {})[k] === args[k]) && q.h >= 18 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h;
      for (let k = 0; k < 400 && !h; ++k) { U.lo.scr[list] = { y: k * 40, v: 0, t: 0 }; H.frames(1); h = K.hits.find(fits); }
      assert(h, 'a control for ' + cmd + ' on ' + list); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
    await lores(async () => {
      C.exec('help.open', { ch: 'blocks' }); H.frames(2); assert.strictEqual(U.lo.card, 'help');
      tapIn('lo.hp.blocks', 'help.hear', {});
    });
    V.selectTrack(trackOfMode(0)); H.page('design'); C.exec('design.tool', { value: 5 }); C.exec('design.new', {}); C.exec('design.use'); U.op = 0; H.frames(1);
    assert(C.when('op.live', { k: 0 }), 'LIVE offered: ' + C.whyNot('op.live', { k: 0 }));
    await lores(async () => { C.exec('lo.card', { card: 'sound' }); view('sound', 'op'); U.op = 0; H.frames(1); tapIn('lo.op', 'op.live', { k: 0 }); });
    assert.strictEqual(window.S88App.patch().ops[0].live, 1, 'LIVE on');
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (more the touch walk reaches by chance, its path moving with what else is reached: the presets' HEAR and FEEL, a
  // set's COPY and its name)
  T['lo-res: by touch, HEAR on a groove before it is loaded, THE LIBRARY by feel, a set copied and renamed'] = async () => {
    const before = json(), tapCmd = cmd => { H.frames(1); const h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && !q.disabled); assert(h, 'a control for ' + cmd);
      const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
    await lores(async () => {
      V.selectTrack(trackOfMode(3)); C.exec('lo.card', { card: 'files' }); view('files', 'presets'); U.files.kind = 'grooves'; U.files.cat = 'ALL'; U.files.q = ''; U.files.sel = 0; H.frames(2);
      tapCmd('preset.hear');
      // THE LIBRARY by feel: its list from a tap
      U.files.kind = 'library'; U.files.sel = 0; H.frames(2); tapId('lo.fl.feel'); const fr = C.reached.get('presets.feel') || 0;
      row(LO.sheetDef(U.lo.sheet).items[1].label); assert(C.reached.get('presets.feel') > fr && H.touched.has('presets.feel'), 'a feel by a finger');
      V.selectTrack(trackOfMode(0)); C.exec('lo.card', { card: 'table' }); view('table', 'frames'); C.exec('table.new', {}); await H.tick(4); H.wait(50); H.frames(2);
      tapCmd('table.copy');
      // the copy renamed: its name tapped, a letter typed, OK
      H.frames(1); tapId('lo.tb.name'); assert(K.edit, 'typing the name'); tapId('lo.kb.1.0'); tapId('lo.kb.ok');
      assert(C.reached.get('table.rename') > 0 && H.touched.has('table.rename'), 'RENAME by a finger');
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (the touch walk opens no chord to work on: a chord opened by a tap, then DUPLICATE, a suggestion and DELETE by a finger)
  T['lo-res: fifths respond to touch and leave the key and song untouched'] = async () => {
    const before=json(), old={...U.chords};
    try {
      await lores(async()=>{
        C.exec('lo.card',{card:'chords'}); view('chords','seq');
        tapId('lo.v.chords.fifths'); H.frames(2);
        const wheel=H.hit('ch.wheel');
        tap(wheel.x+wheel.w*.9,wheel.y+wheel.h/2); assert.strictEqual(U.chords.fifth,3);
        tapId('ch.f.nav1'); assert.strictEqual(U.chords.fifth,0);
        tapId('ch.f.nav0'); assert.strictEqual(U.chords.fifth,11);
        assert.strictEqual(json(),before);
      });
    } finally { U.chords=old; }
  };
  T['lo-res: chord palette, full-size keys, bass and quality follow the active chord'] = async () => {
    const before=V.clone(M.song), old={...U.chords};
    try {
      await lores(async()=>{
        C.exec('song.key',{value:0}); C.exec('song.scale',{value:'MINOR'});
        C.exec('lo.card',{card:'chords'}); view('chords','seq');
        U.chords.p=0; U.chords.sel=-1; U.lo.scr={}; H.frames(2);
        let add=null; for (let k=0;k<20 && !add;++k) { U.lo.scr['lo.ch.s']={y:k*28,v:0}; H.frames(1); add=K.hits.find(h=>h.args?.kind==='chordAdd' && h.h>=LO.MIN && h.y>=LO.R.y && h.y+h.h<=LO.R.y+LO.R.h); }
        assert(add,'ADD A CHORD under the table'); tap(...H.center(add)); row('Eb MAJ');
        const i=U.chords.sel, args={p:0,i}, ch=()=>M.song.progs[0].chords[i];
        assert.strictEqual(ch().root,'Eb');
        view('chords','chord'); H.frames(2);
        for (let n=0;n<12;n++) {
          const h=hit('rootk'+n);
          assert(h.w>=26 && h.h>=26,'pitch '+n+' has a full touch target '+JSON.stringify([h.x,h.y,h.w,h.h,LO.R]));
        }
        const length=window.S88Doc.history.length;
        tapId('rootk3'); assert.strictEqual(window.S88Doc.history.length,length);
        tapId('rootk2.u'); assert.strictEqual(ch().root,'D'); V.undo(); H.frames(1);
        U.lo.scr['lo.ch.c']={y:114,v:0}; H.frames(2);
        const pick=cmd=>tap(...H.center(K.hits.find(h=>h.cmd===cmd && h.kind==='pick')));
        pick('chord.q'); H.frames(1);
        const items=LO.sheetDef(U.lo.sheet).items;
        assert.strictEqual(items[0].head,'IN C MINOR');
        assert.strictEqual(items.find(o=>o.label==='MIN').hint,'Eb Gb Bb');
        row('MIN'); assert.strictEqual(ch().q,'MIN'); H.frames(1);
        pick('chord.bass'); row('Bb'); assert.strictEqual(ch().bass,'Bb');
        assert.strictEqual(LO.optsOf('chord.bass',args)[LO.getOf('chord.bass',args)].label,'Bb');
      });
    } finally { V.setSong(before); Object.assign(U.chords,old); }
  };
  T['lo-res: by touch, a chord opened by a tap: DUPLICATE, what often comes next, DELETE'] = async () => {
    const before = json();
    await lores(async () => {
      C.exec('lo.card', { card: 'chords' }); view('chords', 'seq'); U.chords.sel = -1;
      if (!M.song.progs.some(p => p.chords.length)) { C.exec('prog.new'); C.exec('chord.add', { p: M.song.progs.length - 1, i: -1 }); }
      U.chords.p = M.song.progs.findIndex(p => p.chords.length); U.lo.scr = {}; H.frames(1);
      const pr = () => M.song.progs[U.chords.p], n0 = pr().chords.length;
      const tile = K.hits.find(h => h.cmd === 'chord.select' && h.args && h.args.i === 0 && h.h >= 20);
      assert(tile, 'the first chord\'s tile'); tap(...H.center(tile));
      assert.strictEqual(LO.viewOf('chords'), 'chord', 'a tap opens it'); assert.strictEqual(U.chords.sel, 0);
      // a button of the chord's, scrolled into view
      const tapCmd = cmd => { let h = null; for (let k = 0; k < 40 && !h; ++k) { U.lo.scr['lo.ch.c'] = { y: k * 28, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      tapCmd('chord.dup'); assert.strictEqual(pr().chords.length, n0 + 1, 'DUPLICATE');
      tapCmd('chord.suggest'); assert.strictEqual(pr().chords.length, n0 + 2, 'a suggestion added after it');
      tapCmd('chord.remove'); assert.strictEqual(pr().chords.length, n0 + 1, 'DELETE');
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  T['lo-res: by touch, a TABLE frame aimed at'] = async () => {
    await lores(async () => {
      // (a track with no TABLE operator: TABLE offers the tracks that have one, ITS TABLE)
      V.selectTrack(trackOfMode(3)); C.exec('lo.card', { card: 'table' }); view('table', 'wave'); const to = K.hits.find(h => h.cmd === 'table.open' && h.h >= 20);
      assert(to, 'a track that has a table'); tap(...H.center(to)); assert(C.reached.get('table.open') > 0, 'ITS TABLE');
      const p = trackOfMode(0); V.selectTrack(p); U.op = 0; const k0 = (V.patch().ops[0] || {}).type; C.exec('op.kind', { k: 0, type: 'TABLE' }); C.exec('lo.card', { card: 'table' }); view('table', 'frames');
      U.table.aim = true; H.frames(1); let f = null; for (let k = 0; k < 20 && !f; ++k) { f = K.hits.find(h => h.cmd === 'table.aimAt' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!f) { U.lo.scr['lo.tb.fr'] = { y: k * 34, v: 0 }; Object.keys(U.lo.scr).forEach(q => { if (/^lo\.tb/.test(q)) U.lo.scr[q] = { y: k * 34, v: 0 }; }); H.frames(1); } }
      assert(f, 'a frame to aim at'); const a0 = C.reached.get('table.aimAt') || 0; tap(...H.center(f)); assert(C.reached.get('table.aimAt') > a0, 'aimed'); U.table.aim = false;
      while (window.S88Doc.canUndo() && (V.patch().ops[0] || {}).type !== k0) V.undo();
    });
  };

  T['lo-res: by touch, CUBE: the kit\'s cube (LO.cube), its view a tap, the point dragged in one undo, a place a tap, a hold adds it to the path, WANDER, RETRACE, REC, 3D under MORE; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); U.op = 0; C.exec('op.kind', { k: 0, type: 'TABLE' }); C.exec('table.newCube', {}); await H.tick(4); H.frames(1); C.exec('table.use', {});
      C.exec('lo.card', { card: 'table' }); view('table', 'cube'); U.table.view = 2; delete U.cubeView['lo.tb.k']; H.frames(2);
      assert(LO.pages.find(q => q.key === 'table').name === 'CUBE', 'the page is CUBE, as on HI-RES');
      assert(K.hits.some(h => /^lo\.tb\.k\./.test(h.id)), 'the kit\'s cube, drawn bare');
      assert(!K.hits.some(h => /^lo\.tb\.k\.(view|wander|retrace|rec)$/.test(h.id)), 'no small strip: its own buttons are finger-sized');
      const tapCmd = (cmd, ok = () => true) => { let h = null; for (let k = 0; k < 30 && !h; ++k) { U.lo.scr['lo.tb.cb'] = { y: k * 20, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && ok(q.args || {}) && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      // (one view button: a tap turns it to the next view, every view in turn)
      const seen = new Set(); for (let k = 0; k < 6; ++k) { seen.add(K.cube.state('lo.tb.k').view); tapCmd('cube.view'); }
      for (const v of ['slices', 'frames', 'ribbon', 'wire']) assert(seen.has(v), 'seen as ' + v + ': ' + [...seen]);
      C.exec('cube.view', { id: 'lo.tb.k', v: 'slices' }); U.lo.scr['lo.tb.cb'] = { y: 0, v: 0 }; H.frames(2);
      const lint = () => { K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); return [...K.lint.keys(), ...K.overlapCheck()].filter(q => /lo\.tb/.test(q)); };
      assert.deepStrictEqual(lint(), [], 'no lint on the cube');
      const xy = H.hit('lo.tb.k.xy'); assert(xy && xy.h >= 30, 'the X-Y slice, finger-sized'); const x0 = V.patch().ops[0].pos;
      H.drag(xy.x + xy.w * 0.2, xy.y + xy.h * 0.5, xy.x + xy.w * 0.8, xy.y + xy.h * 0.3, 6, touch);
      assert(V.patch().ops[0].pos !== x0, 'the point dragged by a finger: X ' + x0 + ' to ' + V.patch().ops[0].pos);
      V.undo(); assert.strictEqual(V.patch().ops[0].pos, x0, 'the drag one undo step');
      // a named place: a tap goes there; a hold adds it to the path (none walked: a path from the point to there)
      const at0 = H.hit('lo.tb.k.at0'); assert(at0 && at0.h >= LO.MIN && at0.w >= LO.MIN, 'a named place, a big button');
      tap(...H.center(at0)); assert.strictEqual(V.patch().ops[0].pos, 0, 'tapped: the point at the place');
      const paths = () => (V.patch().paths || []).length, n0 = paths(), at3 = H.hit('lo.tb.k.at3') || at0;
      H.frames(1); H.down(...H.center(at3), touch); H.wait(450); H.frames(2); H.up(...H.center(at3), touch); H.frames(1);
      assert(paths() === n0 + 1 && (V.patch().ops[0].drive | 0) === n0 + 1 && V.patch().paths[n0].places.length === 2, 'held: a path from the point to the place');
      assert(!U.lo.tip, 'held: no card over it');
      tapCmd('cube.wander'); assert((V.patch().ops[0].drive | 0) > 0, 'WANDER: a path, walked');
      tapCmd('op.value', a => a.key === 'drive' && a.value === 0); assert.strictEqual(V.patch().ops[0].drive | 0, 0, 'the path walked tapped: it stands still');
      H.frames(10); tapCmd('paths.record'); assert((V.patch().ops[0].drive | 0) > 0, 'RETRACE: where the point went');
      tapCmd('cube.rec'); assert(U.cubeRec['lo.tb.k'], 'REC armed'); const lib = () => window.S88App.pathLib().length, l1 = lib(), xy2 = H.hit('lo.tb.k.xy');
      H.drag(xy2.x + xy2.w * 0.3, xy2.y + xy2.h * 0.6, xy2.x + xy2.w * 0.7, xy2.y + xy2.h * 0.2, 8, touch);
      { const L = window.S88App.pathLib(), take = L[L.length - 1], walked = V.patch().paths[(V.patch().ops[0].drive | 0) - 1];
        assert(lib() === l1 + 1 && take.places.length >= 2 && !!walked && walked.lib === take.name, 'REC: the gesture a path of the library, walked: ' + l1 + ' -> ' + lib());
        assert(!U.cubeRec['lo.tb.k'], 'REC let go'); }
      U.more['lo.tb.k'] = 1; tapCmd('table.view', a => a.v === 1); assert.strictEqual(U.table.view, 1, '3D under MORE: the waterfall'); tapCmd('table.view', a => a.v === 2); delete U.more['lo.tb.k'];
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };

  // (docs/HIG.md 13, LO-RES: every card that has a cube on HI-RES has LO.cube) it draws; the point drags in one undo; no lint
  const cubeLint = re => { K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); return [...K.lint.keys(), ...K.overlapCheck()].filter(q => re.test(q)); };
  const padDrag = (id, val, what) => { H.frames(1); const pad = H.hit(id + '.xy'); assert(pad && pad.h >= 30 && pad.w >= 30, what + ': the X-Y slice, finger-sized'); const v0 = val();
    H.drag(pad.x + pad.w * 0.15, pad.y + pad.h * 0.8, pad.x + pad.w * 0.85, pad.y + pad.h * 0.2, 6, touch); assert.notStrictEqual(val(), v0, what + ': the point dragged by a finger');
    V.undo(); assert.strictEqual(val(), v0, what + ': the drag one undo step'); };
  T['lo-res: SOUND: a TABLE operator\'s cube is its face (LO.cube), first; the point drags in one undo; its paths under it; X, Y, Z under MORE; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); U.op = 0; C.exec('op.kind', { k: 0, type: 'TABLE' }); C.exec('table.newCube', {}); await H.tick(4); C.exec('table.use', {});
      C.exec('lo.card', { card: 'sound' }); view('sound', 'op'); U.lo.scr['lo.op'] = { y: 0, v: 0 }; H.frames(2);
      const pad = H.hit('lo.op.k.xy'); assert(pad && pad.y + pad.h <= LO.R.y + LO.R.h, 'the cube on the first screen');
      assert.deepStrictEqual(cubeLint(/lo\.op/), [], 'no lint');
      padDrag('lo.op.k', () => V.patch().ops[0].pos + ',' + V.patch().ops[0].posY, 'SOUND');
      assert(K.hits.some(h => (h.cmd === 'cube.path' || (h.cmd === 'op.value' && (h.args || {}).key === 'drive')) && h.h >= LO.MIN), 'its paths under it (none yet: A PATH)');
      assert(!K.hits.some(h => h.cmd === 'op.value' && (h.args || {}).key === 'posY'), 'Y by number is folded');
      U.more['lo.op.k'] = 1; let y = null; for (let k = 0; k < 40 && !y; ++k) { U.lo.scr['lo.op'] = { y: k * 26, v: 0 }; H.frames(1); y = K.hits.find(h => h.cmd === 'op.value' && (h.args || {}).key === 'posY'); }
      assert(y, 'under MORE: Y by number'); delete U.more['lo.op.k'];
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: SOUND VOICE: the filter is HI-RES\'s cube (LO.cube): CUT, RES, ENV dragged in one undo; a place a tap; REC and WANDER make the path it walks; CUT, RES and ENV under MORE; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); C.exec('patch.value', { key: 'filter', value: 1 });
      C.exec('lo.card', { card: 'sound' }); view('sound', 'voice'); U.lo.scr['lo.vc'] = { y: 0, v: 0 }; H.frames(2);
      const pad = H.hit('lo.vc.k.xy'); assert(pad && pad.y + pad.h <= LO.R.y + LO.R.h, 'the filter\'s cube, on the first screen'); assert.deepStrictEqual(cubeLint(/lo\.vc/), [], 'no lint');
      const cr = () => V.patch().cut + ',' + V.patch().res; padDrag('lo.vc.k', cr, 'THE FILTER');
      const at = H.hit('lo.vc.k.at0'); assert(at && at.h >= LO.MIN, 'a named place, finger-sized'); const c0 = cr(); tap(...H.center(at)); assert.notStrictEqual(cr(), c0, 'a place tapped: the filter there'); V.undo();
      const paths = () => (V.patch().paths || []).length, n0 = paths();
      tapId(K.hits.find(h => h.cmd === 'filter.wander').id); assert.strictEqual(paths(), n0 + 1, 'WANDER: a path the filter walks');
      assert(K.hits.some(h => h.cmd === 'cube.rec' && h.h >= LO.MIN), 'REC by a finger');
      assert(!K.hits.some(h => h.cmd === 'patch.value' && (h.args || {}).key === 'res'), 'RESONANCE by number is folded');
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: CHIP CUBE: the newest tick is the point, dragged in one undo; a place a tap moves it, a hold adds a tick; WANDER walks the ticks; REC by a finger; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); C.exec('chip.add', {}); C.exec('chip.mac', { mac: 5 }); C.exec('chip.tick', { mac: 5, d: 1 }); C.exec('chip.tick', { mac: 5, d: 1 });
      C.exec('lo.card', { card: 'chip' }); view('chip', 'macros'); U.lo.scr['lo.chip.m'] = { y: 0, v: 0 }; H.frames(2);
      const ticks = () => { const ch = V.patch().chip; return [ch.cube.v, ch.cubeY.v, ch.cubeZ.v].map(v => v.join(' ')).join(' / '); };
      assert.deepStrictEqual(cubeLint(/lo\.chip/), [], 'no lint');
      padDrag('lo.chip.k', ticks, 'CHIP');
      const at = H.hit('lo.chip.k.at3'); assert(at && at.h >= LO.MIN, 'a named place, finger-sized'); const t0 = ticks(); tap(...H.center(at)); assert.notStrictEqual(ticks(), t0, 'a place tapped: the newest tick there');
      const n = () => V.patch().chip.cube.v.length, n0 = n(); H.down(...H.center(at), touch); H.wait(450); H.frames(2); H.up(...H.center(at), touch); H.frames(1);
      assert.strictEqual(n(), n0 + 1, 'a place held: a tick more there');
      tapId(K.hits.find(h => h.cmd === 'chip.wander').id); assert.strictEqual(n(), 16, 'WANDER: sixteen ticks'); assert.strictEqual(V.patch().chip.cube.loop, 0, 'looping');
      assert(K.hits.some(h => h.cmd === 'cube.rec' && h.h >= LO.MIN), 'REC by a finger');
      C.exec('chip.record', { places: [{ x: 0, y: 0, z: 0, t: 0 }, { x: 127, y: 127, z: 127, t: 1000 }] }); const v = V.patch().chip.cube.v;
      assert(v.length > 2 && v[0] === 0 && v[v.length - 1] > v[1], 'REC: the gesture a tick at a time: ' + v.join(' '));
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: MIX STRIP ends with THE STAGE (LO.cube, PLACE\'s cube): the track the point, dragged in one undo; a place a tap; WANDER its motion; the arrows choose another track; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); LO.go('mix'); view('mix', 'strip'); H.frames(2);
      let pad = null; for (let k = 0; k < 40 && !(pad && pad.h >= 30); ++k) { U.lo.scr['lo.mx.st'] = { y: k * 28, v: 0 }; H.frames(1); pad = H.hit('lo.mx.k.xy'); }
      assert(pad, 'THE STAGE at the strip\'s foot'); assert.deepStrictEqual(cubeLint(/lo\.mx/), [], 'no lint');
      const where = () => { const q = window.S88App.placeOf(V.tr()); return [q.az, q.dist, q.el].join(','); };
      padDrag('lo.mx.k', where, 'THE STAGE');
      const at = H.hit('lo.mx.k.at3'); assert(at && at.h >= LO.MIN, 'BEHIND, finger-sized'); tap(...H.center(at)); assert.strictEqual(Math.abs(window.S88App.placeOf(V.tr()).az), 180, 'BEHIND tapped: the track behind');
      tapId(K.hits.find(h => h.cmd === 'place.orbit').id); assert(window.S88App.placePath(M.song, U.track), 'WANDER: the track moves round');
      const t0 = U.track; tapId('lo.next'); assert.notStrictEqual(U.track, t0, 'the arrows: another track the point');
      while (window.S88Doc.canUndo() && json() !== before) V.undo(); V.selectTrack(p);
    });
  };
  // (docs/HIG.md 13, "Pixel rules": an axis's name whole and clear, or not drawn) THROAT's CUBE, the singer's: WIRE in a
  // short box, where VOWEL's end is at the top; its name is not pushed down onto the cube's edge (the column beside says it)
  T['lo-res: SOUND THROAT: the singer\'s cube names its axes out past their corners, or not at all: VOWEL not on the cube\'s top'] = async () => {
    await lores(async () => {
      const t = M.song.tracks.findIndex(x => x.name === 'SINGER'); assert(t >= 0, 'the SINGER track'); V.selectTrack(t);
      C.exec('lo.card', { card: 'sound' }); view('sound', 'throat'); C.exec('voice.show', { v: 2 }); H.frames(3);
      const st = K.cube.state('lo.vc.cube.k'); assert(st && st.view === 'wire', 'the singer\'s cube, WIRE');
      const G = window.S88G, sc = G.scale || 1, b = st.box, inBox = q => q.x >= b.x * sc && q.x <= (b.x + b.w) * sc && q.y >= b.y * sc && q.y <= (b.y + b.h) * sc;
      const names = H.texts.filter(inBox).map(q => q.s); H.frames(1);
      assert(!names.includes('VOWEL'), 'VOWEL is not written on the cube: ' + JSON.stringify(names));
      assert(names.includes('EFFORT') && names.includes('REGISTER'), 'EFFORT and REGISTER whole, out past their corners: ' + JSON.stringify(names));
      assert(H.texts.some(q => q.s === 'VOWEL' && !inBox(q)), 'VOWEL said in the column beside it');
    });
  };
  // (docs/HIG.md 13, "EXPAND", by touch) the cube over the whole screen, the transport and the tabs under it, BACK its one
  // way back; a field whose axis has names (an LFO's shapes) a pick list of them; a number typed on the pad in the
  // field's own units (MIX's STAGE: metres); a track not yet placed, placed by a typed value in one undo step
  T['lo-res: a cube EXPANDed fills the whole screen, BACK a finger\'s way back; named places a pick list, numbers typed in the field\'s units; MIX STAGE\'s typed place one undo'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0), steps = () => window.S88Doc.history.length, G = window.S88G, W0 = G.W, H0 = G.H;
      try {
        V.selectTrack(p); C.exec('lfo.shape', { k: 0, value: 0 }); C.exec('lo.lfo', { k: 0 }); C.exec('lo.card', { card: 'mod' }); view('mod', 'lfo'); H.frames(2);
        tapId(K.hits.find(h => h.cmd === 'cube.focus').id); assert.strictEqual(U.cubeFocus, 'lo.md.k', 'EXPAND: laid over');
        // the whole screen: the tabs and the transport under it, out of reach; BACK in the band at the top, a finger's size
        for (const [x, y] of [[4, H0 - 4], [W0 - 4, H0 - 4], [4, 4], [W0 / 2, 10]]) { const f = K.find(x, y); assert(f && /^lo\.md\.k\.fx\./.test(f.id), 'at ' + x + ',' + y + ' the cube\'s, not the page\'s: ' + (f && f.id)); }
        const back = hit('lo.md.k.fx.back'); assert(back.w >= LO.MIN && back.h >= LO.MIN && back.y <= 2 && back.x + back.w >= W0 - 4, 'BACK at the top right, a finger\'s size');
        assert(!H.hit('lo.md.k.expand'), 'no small square at the corner: BACK is the way back');
        { const bx = K.cube.state('lo.md.k').box; assert(bx.h >= H0 - 40, 'the cube the screen\'s height: ' + JSON.stringify(bx)); }
        K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], 'its lints');
        // SHAPE: named places, a list of them; a pick is that shape, one undo
        const names = ['SINE', 'TRIANGLE', 'SAW UP', 'SAW DOWN', 'SQUARE', 'PULSE', 'STEPS', 'BOUNCE', 'EXPO RISE'], f0 = hit('lo.md.k.fx.f0'); assert(f0.picks && f0.picks.map(q => q.label).join() === names.join(), 'SHAPE: its nine shapes to pick: ' + JSON.stringify(f0.picks && f0.picks.map(q => q.label)));
        tapId('lo.md.k.fx.f0'); assert(K.menu && !U.lo.numpad, 'a tap: the list, not the number pad'); assert.deepStrictEqual(K.menu.opts, names, 'the list says the shapes');
        let n = steps(); K.menu.set(4); K.menu = null; H.frames(1);
        assert.strictEqual(hit('lo.md.k.fx.f0').fmt(hit('lo.md.k.fx.f0').get()), 'SQUARE', 'SQUARE picked'); assert.deepStrictEqual([V.patch().lfo[0].shape, V.patch().lfo[0].pos], [4, M.lfoPlacePos(4)], 'the LFO is SQUARE itself'); assert.strictEqual(steps(), n + 1, 'one undo');
        tapId('lo.md.k.fx.back'); assert.strictEqual(U.cubeFocus, null, 'BACK: the page again'); assert(K.hits.some(h => h.cmd === 'lo.tab'), 'the tabs again');
        // MIX's STAGE, a track not yet placed: DISTANCE typed on the pad in metres; heard where it is put and put there, one undo
        if (V.tr().place) C.exec('place.reset', {});
        assert.strictEqual(window.S88App.placeOf(V.tr()).render, 'OFF', 'a track not yet placed');
        LO.go('mix'); view('mix', 'strip'); H.frames(2);
        U.lo.scr['lo.mx.st'] = { y: 99999, v: 0 }; H.frames(3); // (THE STAGE at the strip's foot: scrolled to the end)
        const ex = K.hits.find(h => h.cmd === 'cube.focus' && h.args && h.args.id === 'lo.mx.k'); assert(ex && ex.y + ex.h <= LO.R.y + LO.R.h, 'THE STAGE\'s EXPAND in view'); tapId(ex.id); H.frames(1);
        const fd = hit('lo.mx.k.fx.f1'); assert(!fd.picks, 'DISTANCE: a number'); assert(/ M$/.test(fd.fmt(fd.get())), 'in metres: ' + fd.fmt(fd.get()));
        const want = fd.fmt(fd.max), num = String(K.parseNum(want)); n = steps();
        tapId('lo.mx.k.fx.f1'); assert(U.lo.numpad && !K.menu, 'a tap: the number pad'); for (const d of num) tapId('lo.np.' + d); tapId('lo.np.OK');
        assert.strictEqual(hit('lo.mx.k.fx.f1').fmt(hit('lo.mx.k.fx.f1').get()), want, num + ' typed: ' + want + ', in the field\'s units');
        assert.notStrictEqual(window.S88App.placeOf(V.tr()).render, 'OFF', 'heard where it is put'); assert.strictEqual(steps(), n + 1, 'placed by a typed value: one undo step');
        V.undo(); assert.strictEqual(window.S88App.placeOf(V.tr()).render, 'OFF', 'undone, both');
        // the azimuth's places are not all names (L45, R90): a number too
        assert(!hit('lo.mx.k.fx.f0').picks, 'AZIMUTH: a number, its places L and R in degrees');
        tapId('lo.mx.k.fx.back'); assert.strictEqual(U.cubeFocus, null, 'BACK');
      } finally { U.cubeFocus = null; K.menu = null; U.lo.numpad = null; while (window.S88Doc.canUndo() && json() !== before) V.undo(); V.selectTrack(p); }
    });
  };
  T['lo-res: ARRANGE FORM: the scenes a map (the cube, its marks), a button each that adds a section after the chosen one; the form a row of sections, EARLIER and TAKE OUT; one undo each; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), s = () => M.song; LO.go('arrange'); view('arrange', 'form'); U.arrange.at = 0; U.lo.scr['lo.ar.f'] = { y: 0, v: 0 }; H.frames(2);
      assert(H.hit('lo.ar.fm.xy'), 'the map on the first screen'); assert.deepStrictEqual(cubeLint(/lo\.ar/), [], 'no lint');
      const n0 = s().sections.length, last = s().scenes.length - 1, sc = s().scenes[last];
      const btn = () => K.hits.find(h => h.cmd === 'section.scene' && h.args && h.args.i === last);
      for (let k = 0; k < 40 && !(btn() && btn().h >= LO.MIN); ++k) { U.lo.scr['lo.ar.f'] = { y: k * 20, v: 0 }; H.frames(1); }
      tapId(btn().id); assert.strictEqual(s().sections.length, n0 + 1, 'a scene tapped: a section more'); assert.strictEqual(s().sections[1].scene, sc.id, 'after the chosen one, of that scene');
      V.undo(); assert.strictEqual(s().sections.length, n0, 'one undo step');
      U.arrange.at = 1; H.frames(1); const sec1 = s().sections[1].scene;
      const ear = () => K.hits.find(h => h.cmd === 'section.move'); for (let k = 0; k < 80 && !(ear() && ear().h >= LO.MIN); ++k) { U.lo.scr['lo.ar.f'] = { y: k * 20, v: 0 }; H.frames(1); }
      tapId(ear().id); assert.strictEqual(s().sections[0].scene, sec1, 'EARLIER: the chosen section first'); V.undo();
      const pick = () => K.hits.find(h => h.cmd === 'section.select' && h.args && h.args.k === s().sections.length - 1); assert(pick() && pick().h >= LO.MIN, 'the form a row of sections, the last a finger\'s size beside EARLIER');
      tapId(pick().id); assert.strictEqual(U.arrange.at, s().sections.length - 1, 'a section tapped: chosen');
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: CHORDS SEQUENCE: the chords as a table (name, beats, quality, inversion, bass a finger each), LOOP, MOVE ALL, every scale a chip, ADD TO ARRANGEMENT, who follows; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), g0 = LO.grid, A = window.S88App, chords = () => M.song.progs[U.chords.p].chords;
      const find = (f, id = 'lo.ch.s') => { let h = null; for (let k = 0; k < 40 && !h; ++k) { U.lo.scr[id] = { y: k * 28, v: 0 }; H.frames(1); h = K.hits.find(q => f(q) && q.h >= LO.MIN && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); } assert(h, 'a control: ' + f); return h; };
      try {
        C.exec('lo.card', { card: 'chords' }); view('chords', 'seq'); U.chords.p = 0; U.chords.sel = -1; U.lo.scr['lo.ch.s'] = { y: 0, v: 0 };
        for (const grid of [{ w: 320, h: 200, d: 2 }, { w: 320, h: 480, d: 2 }]) { LO.grid = grid; H.frames(2); assert.deepStrictEqual(cubeLint(/lo\.ch/), [], 'no lint ' + grid.w + 'x' + grid.h); }
        assert(!K.hits.some(h => /^lo\.ch\.k/.test(h.id)), 'no harmony cube');
        // a row a chord: its name, beats, quality, inversion and bass, each at least a finger high
        const n = chords().length, inRow = cmd => K.hits.filter(h => h.cmd === cmd && h.args && h.args.p === U.chords.p);
        for (const cmd of ['chord.select', 'chord.beats', 'chord.q', 'chord.inv', 'chord.bass']) { const hs = inRow(cmd); assert.strictEqual(new Set(hs.map(h => h.args.i)).size, n, cmd + ': a control each chord'); assert(hs.every(h => h.h >= LO.MIN), cmd + ': a finger high'); }
        // LOOP by a tap, the chord sounding lit; a tap again ends it, the song untouched
        const loop = find(h => h.cmd === 'prog.loop'); tap(...H.center(loop)); assert(A.chordLoop.on(), 'LOOP on'); assert.strictEqual(A.chordLoop.p(), U.chords.p);
        tap(...H.center(find(h => h.cmd === 'prog.loop'))); assert(!A.chordLoop.on(), 'LOOP off'); assert.strictEqual(json(), before, 'the song untouched by LOOP');
        // an inversion from its row's choice
        tap(...H.center(find(h => h.cmd === 'chord.inv' && h.args.i === 0))); row('1ST'); assert.strictEqual(chords()[0].inv, 1, 'the first chord in first inversion'); V.undo();
        // MOVE ALL: a sheet of the operations; a semitone up moves every chord
        const c0 = JSON.stringify(chords()); tap(...H.center(find(h => h.args && h.args.kind === 'progOps'))); row('ALL A SEMITONE UP'); assert.notStrictEqual(JSON.stringify(chords()), c0, 'a semitone up'); assert(H.touched.has('prog.semitone'));
        V.undo(); assert.strictEqual(JSON.stringify(chords()), c0);
        // every scale a chip, the song's lit; a tap moves the song into it
        const chips = A.scaleList(M.song).map(sc => find(h => h.cmd === 'song.mode' && h.args.value === sc.i)); assert(chips.every(h => h.h >= LO.MIN), 'every scale a finger high');
        const dor = M.SCALE_NAMES.indexOf('DORIAN'); tap(...H.center(find(h => h.cmd === 'song.mode' && h.args.value === dor))); assert.strictEqual(M.song.scale, 'DORIAN', 'a scale chip tapped'); V.undo();
        // ADD TO ARRANGEMENT: the scenes by name; one tapped plays the sequence
        C.exec('prog.new', {}); const p = U.chords.p; H.frames(1);
        tap(...H.center(find(h => h.args && h.args.kind === 'progArrange'))); row(M.song.scenes[0].name); assert.deepStrictEqual(A.progScenes(M.song, p).includes(M.song.scenes[0].name), true, 'the scene plays it');
        // who follows: none, then all
        if (C.can('follow.none', {})) { tap(...H.center(find(h => h.cmd === 'follow.none'))); assert.strictEqual(A.followCount(M.song).following, 0, 'NONE FOLLOW'); }
      } finally { A.chordLoop.stop(); LO.grid = g0; H.frames(1); while (window.S88Doc.canUndo() && json() !== before) V.undo(); }
    });
  };
  T['lo-res: CHORDS CHORD: ADD BASS, a PEDAL held under chords, OPEN and RESET VOICING, a semitone and a fifth, each by a finger'] = async () => {
    await lores(async () => {
      const before = json(), ch = () => M.song.progs[U.chords.p].chords[0];
      const find = cmd => { let h = null; for (let k = 0; k < 40 && !h; ++k) { U.lo.scr['lo.ch.c'] = { y: k * 28, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && q.h >= LO.MIN && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); } assert(h, 'a control for ' + cmd); return h; };
      try {
        C.exec('lo.card', { card: 'chords' }); U.chords.p = 0; C.exec('chord.select', { p: 0, i: 0 }); view('chords', 'chord'); H.frames(1);
        tap(...H.center(find('chord.addBass'))); assert.strictEqual(ch().addBass, 1, 'ADD BASS');
        tap(...H.center(K.hits.find(h => h.args && h.args.kind === 'chordPedal'))); const nm = window.S88Chords.rootNames(M.song)[7]; row(nm); assert.strictEqual(ch().pedal.note, nm, 'a pedal');
        assert(K.hits.some(h => h.id === 'lo.ch.span') || (H.frames(1), true));
        tap(...H.center(find('chord.voicing'))); assert(Array.isArray(ch().voicing), 'OPEN: a voicing of its own');
        const reset = K.hits.find(h => h.cmd === 'chord.voicing' && h.args.notes === null); tap(...H.center(reset)); assert(!ch().voicing, 'RESET VOICING');
        const r0 = JSON.stringify(ch()); tap(...H.center(find('chord.semitone'))); assert.notStrictEqual(JSON.stringify(ch()), r0, 'a semitone');
        tap(...H.center(find('chord.fifth'))); for (const c of ['chord.addBass', 'chord.pedal', 'chord.voicing', 'chord.semitone', 'chord.fifth']) assert(H.touched.has(c), c + ' by a finger');
      } finally { while (window.S88Doc.canUndo() && json() !== before) V.undo(); }
    });
  };
  T['lo-res: NOTES PATTERN: the rhythm cube (LO.cube): the point drags the row\'s bar in one undo; a named place a tap; THE FEEL; REC and WANDER make its path bar by bar; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); LO.go('notes'); view('notes', 'pattern'); H.frames(2);
      assert.deepStrictEqual(cubeLint(/lo\.n\.rc/), [], 'no lint');
      // (its named places, narrow buttons: each name whole, a word a line, or a shorter true one; never cut short)
      { H.frames(1); const ats = K.hits.filter(h => /^lo\.n\.rc\.at\d+$/.test(h.id)), G = window.S88G, sc = G.scale || 1, ins = (t, h) => ats.length && t.x >= (h.x - 1) * sc && t.x <= (h.x + h.w + 1) * sc && t.y >= (h.y - 1) * sc && t.y <= (h.y + h.h + 1) * sc;
        const said = ats.map(h => H.texts.filter(t => ins(t, h)).map(t => t.s).join(''));
        assert(ats.length && said.every(q => q && !/…/.test(q)), 'the places\' names whole: ' + JSON.stringify(said)); }
      const notes = () => JSON.stringify(V.pattern().notes.map(n => [n.n, n.s]));
      padDrag('lo.n.rc', notes, 'RHYTHM');
      const at = H.hit('lo.n.rc.at0'); assert(at && at.h >= LO.MIN, 'a named place (Euclid\'s)'); const n0 = notes(); tap(...H.center(at)); assert.notStrictEqual(notes(), n0, 'a place tapped: the row\'s bar is it');
      assert(!K.hits.some(h => h.cmd === 'rhythm.density'), 'FEWER and MORE are the cube\'s');
      tapId(K.hits.find(h => h.cmd === 'lo.sheet' && (h.args || {}).kind === 'rhythmCube').id); assert(LO.sheetDef(U.lo.sheet).items.every(it => it.cmd === 'rhythm.feel'), 'THE FEEL: the feels');
      U.lo.sheet = null; H.frames(1);
      // its path, HI-RES's: the row bar by bar. WANDER sweeps the density; REC, then a drag of the point, lays the drag over the bars
      const A = window.S88App, path = () => A.rhythmPath(C.ctx()), steps = () => window.S88Doc.history.length;
      const wd = K.hits.find(h => /^lo\.n\.rc\.t\d+$/.test(h.id) && h.cmd === 'rhythm.path'), rec = K.hits.find(h => /^lo\.n\.rc\.t\d+$/.test(h.id) && h.cmd === 'cube.rec');
      assert(wd && rec && wd.h >= LO.MIN && rec.h >= LO.MIN, 'WANDER and REC, a finger each');
      const p0 = JSON.stringify(path()); let n = steps(); tapId(wd.id); assert(path() && path().bars > 1 && JSON.stringify(path()) !== p0, 'WANDER: the row a path, bar by bar'); assert.strictEqual(steps(), n + 1, 'one undo'); V.undo(); assert.strictEqual(JSON.stringify(path()), p0, 'undone');
      tapId(rec.id); n = steps(); const pad = H.hit('lo.n.rc.xy'); H.drag(pad.x + pad.w * 0.15, pad.y + pad.h * 0.8, pad.x + pad.w * 0.85, pad.y + pad.h * 0.2, 6, touch);
      assert(path() && path().bars > 1 && JSON.stringify(path()) !== p0, 'REC and a drag: the drag laid over the bars'); assert.strictEqual(steps(), n + 1, 'the drag and its path: one undo');
      assert.deepStrictEqual(cubeLint(/lo\.n\.rc/), [], 'no lint with its path');
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: MOD: an LFO\'s cube (LO.cube): its shapes the places, a tap goes there in one undo; a generator its picture; CHIP\'s CUBE registers drawn as a path; lints empty'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); C.exec('lfo.shape', { k: 0, value: 0 }); C.exec('lo.lfo', { k: 0 });
      C.exec('lo.card', { card: 'mod' }); view('mod', 'lfo'); H.frames(2);
      assert.deepStrictEqual(cubeLint(/lo\.md/), [], 'no lint');
      // (as it comes, unscrolled: the whole cube in view, the point, its tools and its nine shapes)
      const tools = K.hits.filter(h => /^lo\.md\.k\.t\d+$/.test(h.id)); assert(tools.length >= 3 && tools.every(h => h.w >= LO.MIN && h.h >= LO.MIN), 'REC, WANDER, EXPAND in view, a finger\'s size: ' + JSON.stringify(tools.map(h => [h.id, h.w, h.h])));
      assert(K.cube.state('lo.md.k') && K.cube.state('lo.md.k').m.point > 0, 'the point drawn');
      const places = K.hits.filter(h => /^lo\.md\.k\.at\d+$/.test(h.id)); assert(places.length === M.LFO_PLACE_SHAPES.length && places.every(h => h.h >= LO.MIN && h.w >= LO.MIN), 'SINE: its nine shapes, finger-sized buttons: ' + JSON.stringify(places.map(h => [h.w, h.h])));
      assert(!K.hits.some(h => /^lo\.md\.k\.xy\.f\d+$/.test(h.id)), 'no frame handle narrower than a finger on the cube');
      const h0 = window.S88Doc.history.length; tap(...H.center(places[places.length - 1])); assert.deepStrictEqual([V.patch().lfo[0].shape, V.patch().lfo[0].pos], [10, 127], 'the last tapped: EXPO RISE itself'); assert.strictEqual(window.S88Doc.history.length, h0 + 1, 'one undo');
      tap(...H.center(places[4])); assert.deepStrictEqual([V.patch().lfo[0].shape, V.patch().lfo[0].pos], [4, M.lfoPlacePos(4)], 'the fifth tapped: SQUARE itself, at 63.5');
      C.exec('lfo.shape', { k: 0, value: 7 }); H.frames(1); assert(!K.hits.some(h => /^lo\.md\.k/.test(h.id)), 'SMOOTH RANDOM: a generator, no cube'); assert.deepStrictEqual(cubeLint(/lo\.md/), [], 'no lint on its picture');
      C.exec('chip.add', {}); C.exec('chip.mac', { mac: 5 }); C.exec('chip.tick', { mac: 5, d: 1 }); C.exec('chip.tick', { mac: 5, d: 1 }); C.exec('lo.card', { card: 'chip' }); view('chip', 'macros'); H.frames(1);
      let k = null; for (let i = 0; i < 20 && !k; ++i) { U.lo.scr['lo.chip.m'] = { y: i * 20, v: 0 }; H.frames(1); k = K.hits.find(h => /^lo\.chip\.k\./.test(h.id)); }
      assert(k, 'CHIP: the CUBE registers\' cube'); assert.deepStrictEqual(cubeLint(/lo\.chip/), [], 'no lint on CHIP');
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };
  T['lo-res: MOD PATHS by touch: NEW, a path chosen, laid on the operator, MAKE a mirror, FREE, DUP, DELETE; the sound\'s own kept'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); U.op = 0; C.exec('op.kind', { k: 0, type: 'TABLE' }); C.exec('path.add', {});
      C.exec('lo.card', { card: 'mod' }); view('mod', 'paths'); H.frames(2);
      const lib = () => window.S88App.pathLib().length, n0 = lib(), tapCmd = (cmd, ok = () => true) => { let h = null; for (let k = 0; k < 30 && !h; ++k) { U.lo.scr['lo.md.pa'] = { y: k * 20, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && ok(q.args || {}) && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      tapCmd('paths.keep'); assert.strictEqual(lib(), n0 + 1, 'KEEP: the sound\'s own path in the library');
      tapCmd('paths.new'); assert.strictEqual(lib(), n0 + 2, 'NEW');
      tapCmd('paths.pick', a => a.i === n0); assert.strictEqual(window.S88App.pathSel(), n0, 'a path chosen');
      tapCmd('paths.lay', a => a.i === n0); assert((V.patch().paths || []).some(q => q.lib === window.S88App.pathLib()[n0].name), 'laid on the operator');
      tapCmd('paths.free'); assert(window.S88App.pathLib()[n0].free, 'FREE');
      { const P0 = () => window.S88App.pathLib()[n0], ms = () => P0().places.slice(1).reduce((s0, q) => s0 + q.time, 0), was = ms();
        tapCmd('paths.tool', a => a.how === 'slower'); assert.strictEqual(ms(), 2 * was, 'SLOWER: twice as long'); tapCmd('paths.tool', a => a.how === 'faster'); assert.strictEqual(ms(), was, 'FASTER: back');
        tapCmd('paths.tool', a => a.how === 'smooth'); tapCmd('paths.tool', a => a.how === 'smooth'); assert(P0().places.every(q => !q.smooth), 'SMOOTH: every leg eased, then straight'); }
      tapCmd('lo.sheet', a => a.kind === 'pathMake'); row('MIRRORED'); assert.strictEqual(lib(), n0 + 3, 'MAKE: a mirror');
      tapCmd('paths.copy'); assert.strictEqual(lib(), n0 + 4, 'DUP'); tapCmd('paths.delete'); assert.strictEqual(lib(), n0 + 3, 'DELETE');
      assert.deepStrictEqual(cubeLint(/lo\.md/), [], 'no lint');
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };

  // (the frames of a set of one's own, below the fold on a small screen: the walk reaches the view, a finger the tools)
  T['lo-res: by touch, a set of one\'s own: its frames added, copied, moved, deleted; MORPH TO HERE and PLAY FROM on the frame'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); U.op = 0; C.exec('op.kind', { k: 0, type: 'TABLE' });
      C.exec('lo.card', { card: 'table' }); view('table', 'frames'); C.exec('table.new', {}); await H.tick(4); H.wait(50); H.frames(2);
      const set = () => window.S88D.tableSets(M.song)[U.table.set]; assert(set() && !set().rom, 'a set of its own, chosen');
      const tapCmd = cmd => { let h = null; for (let k = 0; k < 30 && !h; ++k) { U.lo.scr['lo.tb.fr'] = { y: k * 20, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      const n = () => set().frames.length, n0 = n();
      tapCmd('table.addFrame'); assert.strictEqual(n(), n0 + 1, 'ADD');
      tapCmd('table.dupFrame'); assert.strictEqual(n(), n0 + 2, 'DUP');
      C.exec('table.frame', { f: 0 }); H.frames(1); tapCmd('table.moveFrame'); assert.strictEqual(U.table.frame, 1, 'LATER: the frame one on');
      tapCmd('table.delFrame'); assert.strictEqual(n(), n0 + 1, 'DELETE');
      tapCmd('table.morphTo'); tapCmd('table.playFrom'); U.table.aim = false;
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };

  T['lo-res: by touch, GRID on a cube the operator does not play: a layer picked by a finger (38)'] = async () => {
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); U.op = 0; const k0 = (V.patch().ops[0] || {}).type; C.exec('op.kind', { k: 0, type: 'TABLE' });
      const all = window.S88D.tableSets(M.song), vc = all.findIndex(x => x.name === 'VOWEL CUBE'); assert(vc >= 0 && V.patch().ops[0].table !== 'VOWEL CUBE', 'a cube it does not play');
      U.table.set = vc; U.table.layer = 0; C.exec('lo.card', { card: 'table' }); view('table', 'grid');
      let l = null; for (let k = 0; k < 40 && !l; ++k) { H.frames(1); l = K.hits.find(h => h.cmd === 'table.layer' && (h.args || {}).value === 1 && h.h >= 20); if (!l) LO.scrollBy('lo.tb.gr', 10); }
      assert(l, 'the layers as buttons, scrolled to');
      tap(...H.center(l)); assert.strictEqual(U.table.layer, 1, 'the second layer, by a finger');
      U.table.layer = 0; while (window.S88Doc.canUndo() && (V.patch().ops[0] || {}).type !== k0) V.undo();
    });
  };

  T['lo-res: MIX: edit shared SPL in place with isolated drafts, failed Apply, Revert and Undo'] = async () => {
    const start=V.clone(M.song), A=window.S88App, old={...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      for (const path of ['effects/tremolo','effects/echo']) {
        const r=await A.splRun((await A.splOpen(path)).src); assert(r.ok,r.error);
      }
      V.selectTrack(1);
      const addr={t:1,slot:0};
      for (const t of [1,2]) {
        C.exec('insert.add',{t,type:'USER'});
        C.exec('insert.prog',{t,slot:0,value:0});
        C.exec('insert.param',{t,slot:0,k:1,value:t*20});
      }
      C.exec('mix.slot',addr);
      const script=U.spl.src, original=A.designText(M.song.micro[0]), changed=original.replace('"Pulse"','"Speed"');
      const pencil=()=>{
        const find=()=>K.hits.find(h=>h.cmd==='lo.view' && h.args?.v==='source' && h.h>=24);
        for (let i=0;!find() && i<12;i++) { LO.scrollBy('lo.mx.in',16); H.frames(1); }
        assert(find(),'pencil beside the program picker');
        tap(...H.center(find())); H.frames(2);
        assert(H.hit('dz.text'));
      };
      await lores(async()=>{
        tapId('lo.tab.mix'); view('mix','inserts'); pencil();
        const type=src=>{
          const f=hit('dz.text'); tap(f.x+70,f.y+7);
          assert.strictEqual(K.edit.id,'dz.text');
          window.S88Text.replaceRange(K.edit,0,K.edit.value.length,src);
          tapId('lo.kb.ok'); H.frames(2);
        };
        const n=Doc.history.length;
        type(changed);
        assert.strictEqual(U.design.text,changed);
        assert.strictEqual(Doc.history.length,n,'OK keeps a draft');
        tapId('lo.mx.back');
        C.exec('insert.prog',{...addr,value:1}); H.frames(2); pencil();
        assert.strictEqual(U.design.text,null);
        type(A.designText(M.song.micro[1])+'# other draft');
        tapId('lo.mx.revert'); assert.strictEqual(U.design.text,null);
        tapId('lo.mx.back'); V.undo(); H.frames(2); pencil();
        assert.strictEqual(U.design.text,changed);
        type(changed.replace(/(  knob RATE.*)\n(  knob DEPTH.*)/,'$2\n$1'));
        assert(H.texts.some(t=>t.s.includes('P1 (RATE) now controls DEPTH')), 'the first reconnected knob is named');
        type(changed.replace('left * gain','left * missing'));
        tapId('lo.mx.apply'); assert(await H.until(()=>!!U.design.terr));
        assert.strictEqual(A.designText(M.song.micro[0]),original);
        type(changed); tapId('lo.mx.only');
        assert(await H.until(()=>M.song.micro.length===3));
        assert.strictEqual(A.designText(M.song.micro[2]),changed);
        assert.strictEqual(A.inserts(M.song.tracks[1])[0].prog,2);
        assert.strictEqual(A.inserts(M.song.tracks[2])[0].prog,0);
        assert.strictEqual(A.inserts(M.song.tracks[1])[0].p[1],20);
        V.undo(); H.frames(2);
        assert.strictEqual(U.design.prog,0);
        type(changed); tapId('lo.mx.apply');
        assert(await H.until(()=>A.designText(M.song.micro[0])===changed));
        assert.strictEqual(M.song.micro.length,2);
        tapId('lo.mx.back'); H.frames(2);
        assert.strictEqual(LO.viewOf('mix'),'inserts');
        for (const t of [1,2]) {
          const it=A.inserts(M.song.tracks[t])[0];
          assert.strictEqual(it.p[1],t*20);
          assert.strictEqual(V.insertBadge(it).face.controls[0].label,'Speed');
        }
        V.undo(); assert.strictEqual(A.designText(M.song.micro[0]),original);
        assert.strictEqual(U.spl.src,script);
      });
    } finally { Object.assign(U.spl,old); Doc.load(start); H.frames(1); }
  };
  T['lo-res: MIX: switch SPL effects with a picture between their addresses and undo'] = async () => {
    const start = V.clone(M.song), A = window.S88App, addr = { t:1, slot:0 };
    const current = () => A.inserts(M.song.tracks[1])[0];
    try {
      await C.exec('song.init', {}, {confirmed:true});
      for (const path of ['effects/echo','pictures/rings','effects/tremolo']) {
        const src = await A.splOpen(path), r = await A.splRun(src.src);
        assert(r.ok, r.error);
      }
      V.selectTrack(1);
      U.design.prog = 1;
      C.exec('insert.add', {t:1, type:'USER'});
      assert.strictEqual(current().prog, 0, 'first effect when the selected program is a picture');
      assert.deepStrictEqual(current().p, [20,45,60,35]);
      assert(!C.can('insert.prog', {...addr, value:1}));
      assert(!C.can('insert.prog', {...addr, value:63}));
      C.exec('insert.param', {...addr, k:0, value:75});
      C.exec('insert.mix', {...addr, value:33});
      C.exec('insert.bypass', addr);
      const before = V.clone(current());
      H.page('mix'); H.frames(2); H.clickId('mx.iprog'); H.frames(1);
      assert.deepStrictEqual(K.menu.opts.map(o => o.value), [-1,0,2]);
      H.click(...H.center(K.hits.find(h => h.menuItem === 0))); H.frames(1);
      assert.strictEqual(current().prog,-1);
      assert(!H.hit('mx.ip0'), 'no knobs on a dry signal');
      V.undo(); assert.deepStrictEqual(current(),before);
      await lores(async () => {
        tapId('lo.tab.mix'); view('mix','inserts');
        let pick;
        for (let i=0; i<20; i++) {
          pick = K.hits.find(h => h.cmd === 'insert.prog' && h.h >= 24 && h.y >= LO.TOP && h.y+h.h <= LO.R.y+LO.R.h);
          if (pick) break;
          LO.scrollBy('lo.mx.in',16); H.frames(1);
        }
        assert(pick, 'design picker on touch');
        tap(...H.center(pick));
        const items = LO.sheetDef(U.lo.sheet).items;
        assert.deepStrictEqual(items.map(o => o.args.value), [-1,0,2]);
        assert(items[1].on && items[2].icon === 'pMod');
        const h = Doc.history.length;
        row('TREMOLO');
        assert.strictEqual(Doc.history.length,h+1);
        assert.strictEqual(current().prog,2);
        assert.strictEqual(V.insertBadge(current()).name, 'Tremolo');
        assert.strictEqual(V.insertBadge(current()).icon, 'mixBypass');
        assert.strictEqual(V.insertBadge({...current(), on:1}).icon, 'pMod');
        assert.deepStrictEqual(current().p,M.song.micro[2].defaults);
        assert.strictEqual(current().mix,before.mix); assert.strictEqual(current().on,before.on);
        assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
        V.undo(); assert.deepStrictEqual(current(),before);
      });
    } finally { K.menu = null; V.setSong(start); }
  };
  T['lo-res: MIX: listen in mono and keep a comparison on touch'] = async () => {
    const start=V.clone(M.song), mono=M.monoMonitor;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        tapId('lo.tab.mix'); view('mix','master');
        H.statusPatch={mix:{...M.status.mix,corr:-0.60,mid:-18,side:-12}};
        for(let i=0;i<12;i++) { LO.scrollBy('lo.mx.ms',80); H.frames(2); }
        const tapCmd=cmd=>tapId(K.hits.find(h=>h.cmd===cmd).id);
        for(const label of ['PHASE -0.60','MID  -18 DB','SIDE  -12 DB']) assert(H.texts.some(t=>t.s===label),label);
        const before=V.clone(M.song);
        tapCmd('mix.mono'); assert.strictEqual(!!M.monoMonitor,!mono);
        tapCmd('mix.ab'); assert(U.mix.ab); tapCmd('mix.abForget'); assert(!U.mix.ab);
        assert.deepStrictEqual(M.song,before);
      });
    } finally { H.statusPatch=null; M.monoMonitor=mono; V.setSong(start); H.frames(2); }
  };
  T['lo-res: MIX: route a track and open a named group or pad insert by touch'] = async () => {
    const start=V.clone(M.song), t=U.track, mix={...U.mix};
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('group.add');
      await lores(async()=>{
        V.selectTrack(0); tapId('lo.tab.mix'); view('mix','groups');
        const inputs=()=>{H.frames(2); tapId(K.hits.find(h=>h.args?.kind==='groupInputs').id);};
        inputs();
        assert.strictEqual(LO.sheetDef(U.lo.sheet).per,1);
        row('2 BASS'); assert.strictEqual(M.song.tracks[1].out,1);
        inputs(); row('2 BASS'); assert.strictEqual(M.song.tracks[1].out,0);
        C.exec('edit.undo'); assert.strictEqual(M.song.tracks[1].out,1);
        for(const [v,id,owner] of [['groups','gr',{g:0}],['pads','pd',{t:0,pad:0}]]) {
          V.selectTrack(0); view('mix',v);
          const bottom=()=>{ U.lo.scr['lo.mx.'+id]={y:1000,v:0,max:2000}; H.frames(2); };
          bottom();
          if(v==='groups') {
            tapId(K.hits.find(h=>h.args?.kind==='insertAdd').id);
            row('COMPRESSOR');
          } else C.exec('insert.add',{...owner,type:'COMPRESSOR'});
          bottom();
          const get=()=>V.insList(M.song,owner)[0];
          assert.strictEqual(get()?.type,'COMPRESSOR',v);
          assert(H.texts.some(x=>x.s.includes('1 COMPRESSOR')),v);
          const press=cmd=>tapId(K.hits.find(h=>h.cmd===cmd && h.args?.slot===0).id);
          press('insert.bypass'); assert.strictEqual(get().on,0);
          C.exec('edit.undo'); H.frames(2); assert.notStrictEqual(get().on,0);
          press('mix.slot'); assert.strictEqual(LO.viewOf('mix'),'inserts');
          assert.deepStrictEqual(V.deskSel(),owner);
          U.lo.scr['lo.mx.in']={y:0,v:0}; H.frames(2);
          assert(!K.hits.some(h=>h.args?.kind==='slot'),'track menu hidden on '+v);
          const remove=K.hits.find(h=>h.cmd==='insert.remove');
          assert.deepStrictEqual(remove.args,{...owner,slot:0});
          LO.scrollBy('lo.mx.in',150); H.frames(2);
          const kind=v==='groups'?'group':'pad';
          const label=V.insName(M.song,owner);
          assert(H.texts.some(x=>x.s===label),label);
          assert(H.texts.some(x=>x.s==='1  COMPRESSOR'));
          for (const action of ['mute','solo']) {
            const h=hit('lo.'+action), cmd=kind+'.'+action;
            assert.strictEqual(h.cmd,cmd); assert.deepStrictEqual(h.args,owner);
            tapId(h.id);
            assert(C.buttonOpts(cmd,owner).on);
            assert(!M.song.tracks[0][action],'the track must stay unchanged');
            V.undo(); H.frames(2); assert(!C.buttonOpts(cmd,owner).on);
          }
          tapId('lo.mx.bypass');
          assert.strictEqual(get().on,0);
          assert(H.texts.some(x=>x.s==='OFF  1  COMPRESSOR'));
          V.undo(); H.frames(2); assert.notStrictEqual(get().on,0);
          tapId('lo.trk');
          const choices=LO.sheetDef(U.lo.sheet).items;
          assert(choices.some(r=>r.on && r.label===label && r.hint==='COMPRESSOR'));
          row('BASS'); assert.deepStrictEqual(V.deskSel(),{t:1});
          tapId('lo.trk'); row(label); assert.deepStrictEqual(V.deskSel(),owner);
          const next=(U.track+1)%M.song.tracks.length;
          tapId('lo.next'); assert.deepStrictEqual(V.deskSel(),{t:next});
        }
      });
    } finally { V.setSong(start); V.selectTrack(t); Object.assign(U.mix,mix); H.frames(1); }
  };
  T['lo-res: a drum follows the player across Notes, Mix, Sound and Play'] = async () => {
    const start=V.clone(M.song), {track,pad}=U, mix={...U.mix}, {dtool,set}=U.lo;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        C.exec('group.add');V.selectTrack(0); U.mix.sel=null; U.lo.dtool=0;
        await C.exec('preset.load',{for:'kit',name:'Boom kit'});
        const saved=json();
        tapId('lo.tab.notes');view('notes','grid');tapId('lo.n.pad1');
        assert.deepStrictEqual(V.deskSel(),{t:0},'leave track inserts alone');
        tapId('lo.tab.mix');view('mix','pads');
        const at=k=>{
          const mute=K.hits.find(h=>h.cmd==='pad.mute' && h.h>=24);
          assert.strictEqual(mute.args.pad,k);
          assert.strictEqual(U.pad,k);
        };
        at(1);
        tapId(K.hits.find(h=>h.cmd==='pad.select' && h.args.pad===5).id);at(5);
        tapId('lo.tab.notes');assert.strictEqual(U.pad,5);
        tapId('lo.n.pad3');assert.deepStrictEqual(V.deskSel(),{t:0,pad:3});
        C.exec('sound.pad',{pad:2});H.frames(2);
        assert.deepStrictEqual(V.deskSel(),{t:0,pad:2});
        tapId('lo.tab.mix');at(2);
        tapId('lo.tab.play');view('play','bars');U.lo.set=LO.SETS.findIndex(x=>x[0]==='PADS');H.frames(2);
        for(const label of ['KICK','SNARE','CLAP','HAT','OPEN','TOM','RIM','BELL'])
          assert(H.texts.some(txt=>txt.s===label),'show '+label+' on the pad');
        assert.match(C.tipOf('pad.mute',{t:0,pad:2}),/every section/);
        assert.match(C.tipOf('cell.pad',{k:0,t:0,pad:2,alone:true}),/this section only/);
        C.exec('group.select',{g:0});
        assert.deepStrictEqual(V.deskSel(),{g:0});
        tapId('lo.tab.notes');tapId('lo.n.pad4');
        assert.deepStrictEqual(V.deskSel(),{g:0},'leave group inserts alone');
        assert.strictEqual(json(),saved,'navigation is not a song edit');
      });
    } finally {
      V.setSong(start);V.selectTrack(track);U.pad=pad;
      Object.assign(U.mix,mix);Object.assign(U.lo,{dtool,set});
    }
  };
  T['lo-res: MIX: pad mute and solo are within reach before scrolling'] = async () => {
    const start=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async () => {
        const t=trackOfMode(3);
        V.selectTrack(t); tapId('lo.tab.mix'); view('mix','pads');
        const press=cmd=>tap(...H.center(K.hits.find(h=>h.cmd===cmd && h.h>=24)));
        press('pad.solo');
        const state=()=>V.padMix(M.song.tracks[t],0);
        assert.strictEqual(state().solo,true);
        assert.strictEqual(V.padMix(M.song.tracks[t],1).off,true);
        press('pad.mute');
        assert.strictEqual(state().off,true);
        V.undo(); H.frames(1);
        assert.strictEqual(state().off,false);
      });
    } finally { window.S88App.setSong(start); H.frames(1); }
  };
  T['lo-res: MIX: pre and post sends on tracks, pads and groups follow a tap and undo'] = async () => {
    const start=V.clone(M.song);
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('group.add');
      await lores(async () => {
        V.selectTrack(trackOfMode(3)); tapId('lo.tab.mix');
        for (const [page,id,cmd] of [['strip','st','track.sendPre'],['pads','pd','pad.sendPre'],['groups','gr','group.sendPre']]) {
          view('mix',page);
          const button=()=>K.hits.find(h=>h.cmd===cmd && h.args.k===1 && h.h>=24);
          for (let i=0;i<10 && !button();i++) { LO.scrollBy('lo.mx.'+id,28); H.frames(1); }
          assert(button(),cmd);
          const state=pre=>{
            const opts=C.buttonOpts(cmd,button().args);
            assert.strictEqual(opts.icon,pre?'mixPre':'mixPost');
            assert.strictEqual(opts.on,pre);
            assert(opts.tip.includes(pre?'PRE':'POST'));
            assert(H.texts.some(x=>x.s===(pre?'PRE':'POST')),cmd);
          };
          state(false);
          tap(...H.center(button())); state(true);
          V.undo(); H.frames(1); state(false);
        }
      });
    } finally { window.S88App.setSong(start); H.frames(1); }
  };
  T['lo-res: MIX: effect families keep chip indices and pad restrictions'] = () => {
    const D = window.S88D;
    for (const [cmd, types] of [['insert.type', D.INSERTS], ['fx.type', D.FX_TYPES]]) {
      const opts = LO.optsOf(cmd, {t:0, slot:0, k:0});
      const rows = LO.SHEETS.pick({cmd, args:{t:0, slot:0, k:0}}).items;
      assert.strictEqual(rows.filter(r => !r.head).length, types.length);
      let family;
      for (const row of rows) {
        if (row.head) { family = row.head; continue; }
        const i = row.args.value;
        assert.strictEqual(types[i], row.label);
        if (row.label !== 'OFF') assert(family && opts[i].tip, row.label);
        assert.strictEqual(family, opts[i].group);
        assert.strictEqual(row.icon, 'fx:' + row.label);
        for (const n of [12,16,24]) assert(G.iconSizes(row.icon).includes(n), row.label + ' at ' + n);
      }
    }
    const pad = LO.SHEETS.pick({cmd:'insert.type',args:{t:0,slot:0,pad:0}}).items;
    assert.deepStrictEqual(pad.filter(r => r.disabled).map(r => r.label), ['CHOPPER']);
    const add = LO.SHEETS.insertAdd().items;
    assert(add.some(r => r.head === 'DYNAMICS'));
    assert(!add.some(r => r.label === 'OFF'));
    for (const row of add) if (!row.head) assert.strictEqual(row.args.type, row.label);
  };
  T['lo-res: MIX: a strip\'s bars; its inserts as sheets (remove, MOVE TO, COPY TO, a full strip says so); an effect\'s type; the master, SMART MIX and UNDO'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, b = 0;
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
    C.exec('insert.add', { t: a, type: 'FILTER' }); C.exec('insert.add', { t: a, type: 'TRANCE GATE' });
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'strip');
      ['LEVEL', 'PAN'].forEach(k => assert(H.hit('lo.mx.' + k + '.' + a), k));
      view('mix', 'inserts'); const more = s => K.hits.find(h => h.cmd === 'lo.sheet' && h.args && h.args.kind === 'slot' && h.args.slot === s);
      tap(...H.center(more(1))); assert.strictEqual(U.lo.sheet.kind, 'slot'); row('MOVE TO'); row('SLOT 1 HERE'); assert.deepStrictEqual(I(a).map(x => x.type), ['TRANCE GATE', 'FILTER'], 'moved within the strip'); V.undo();
      H.frames(1); tap(...H.center(more(0))); row('COPY TO'); row((b + 1) + ' '); assert.strictEqual(I(b)[0].type, 'FILTER', 'a copy on the other strip');
      C.exec('insert.add', { t: b, type: 'DRIVE' }); C.exec('insert.add', { t: b, type: 'DRIVE' }); V.selectTrack(a); H.frames(1); tap(...H.center(more(0))); row('COPY TO');
      assert(LO.SHEETS.slotTo(U.lo.sheet).items.some(x => x.hint === 'FULL' && x.label.startsWith((b + 1) + ' ')), 'a full strip says so'); C.exec('lo.sheetClose');
      V.selectTrack(a); H.frames(1); tap(...H.center(more(0))); row('REMOVE'); assert.strictEqual(I(a).length, 1, 'removed');
      view('mix', 'fx'); const tp = K.hits.find(h => h.cmd === 'fx.type'); tap(...H.center(tp)); assert.strictEqual(U.lo.sheet.kind, 'pick'); row('PLATE'); assert.strictEqual(M.song.fx[U.lo.fx | 0].type, 'PLATE'); V.undo();
      view('mix', 'master'); const lv = M.song.tracks.map(t => t.level);
      H.replyOverride = cmd => cmd === 'smartMix' ? null : undefined; tap(...H.center(K.hits.find(h => h.cmd === 'mix.smart'))); await H.until(() => !!U.mix.smart); H.frames(1); H.replyOverride = null;
      assert(U.mix.smart, 'SMART MIX ran'); tap(...H.center(K.hits.find(h => h.cmd === 'mix.smartUndo'))); assert(!U.mix.smart); assert.deepStrictEqual(M.song.tracks.map(t => t.level), lv, 'UNDO: every change');
      // its EQ and inserts (17.3): each change a line with its reason; UNDO takes them back with the levels
      const ins0 = JSON.stringify(V.inserts(M.song.tracks[1])), eq0 = JSON.stringify(M.song.tracks[1].eq || null);
      H.replyOverride = cmd => cmd === 'smartMix' ? { ops: [{ op: 'set', path: ['tracks', 1, 'eq'], value: Object.assign({}, V.EQ_DEF, { cut: 40 }) }, { op: 'set', path: ['tracks', 1, 'inserts'], value: [{ type: 'COMPRESSOR', p: [45, 46, 50, 60], steps: 0xFFFF, mix: 100, on: 1, mode: 0 }] }],
        report: { tracks: [{ t: 1, role: 'BASS', levelBefore: 70, levelAfter: 70, eq: [{ what: 'LOW CUT', to: '46 HZ', why: 'under its lowest note, C2' }], inserts: [{ type: 'COMPRESSOR', what: 'added', why: 'uneven, its level swings 11 dB' }] }], master: {} } } : undefined;
      tap(...H.center(K.hits.find(h => h.cmd === 'mix.smart'))); await H.until(() => !!U.mix.smart); H.frames(1); H.replyOverride = null;
      { const said = H.texts.map(x => x.s).join(' '); // (a long line goes on to the next: read them together)
        assert(/CUT 46 HZ · Low cut: under its lowest note, C2/.test(said) && /\+COMP · Added COMPRESSOR/.test(said), 'LO-RES lists each change with its reason'); }
      tap(...H.center(K.hits.find(h => h.cmd === 'mix.smartUndo'))); assert.strictEqual(JSON.stringify(V.inserts(M.song.tracks[1])), ins0, 'UNDO: the inserts'); assert.strictEqual(JSON.stringify(M.song.tracks[1].eq || null), eq0, 'UNDO: the EQ');
    });
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
  };
  // PDC (section 69): a late track's LATENCY on STRIP, the output's and the PDC switch on MASTER
  T['lo-res: MIX: each master switch stays beside its setting and names its state'] = async () => {
    const original=V.clone(M.song), icon=G.icon, drawn=new Set();
    try {
      await C.exec('song.init',{}, {confirmed:true});
      await lores(async()=>{
        G.icon=(name,...args)=>{drawn.add(name); return icon(name,...args);};
        tapId('lo.tab.mix'); view('mix','master'); LO.scrollBy('lo.mx.ms',112); H.frames(2);
        { const more=K.hits.find(h=>h.cmd==='view.more' && (h.args||{}).id==='lo.master' && h.y+h.h<=LO.TABY); assert(more,'MASTER OUTPUT is behind MORE: set once a song'); if(!K.isMore('lo.master')) tap(...H.center(more)); assert(K.isMore('lo.master'),'opened by a finger'); LO.scrollBy('lo.mx.ms',56); H.frames(2); }
        for(const [key,bar,label] of [['comp','gain','GAIN MATCH'],['monoBass','monoHz','MONO BASS'],
          ['limiter','ceiling','LIMITER'],['dither','bits','DITHER <16']]) {
          if (key==='dither') { LO.scrollBy('lo.mx.ms',64); H.frames(2); }
          const cmd='mix.'+key;
          const find=k=>K.hits.find(h=>h.cmd===k && h.w>0);
          for(const on of [true,false]) {
            const button=find(cmd), field=find('mix.'+bar);
            assert(button && field && button.y===field.y && button.x+button.w<=field.x,key);
            assert(drawn.has(C.iconOf(cmd)),key+' icon');
            assert(H.texts.some(t=>t.s===label+(on?' ON':' OFF')),key+' label');
            drawn.clear(); tap(...H.center(button)); H.frames(2);
            assert.strictEqual(C.buttonOpts(cmd,{}).on,!on);
          }
        }
      });
    } finally { G.icon=icon; V.setSong(original); H.frames(1); }
  };
  T['lo-res: MIX: LATENCY on the strip and the master, PDC by touch (69)'] = async () => {
    try {
      H.frames(1); const mix0 = M.status.mix, n = M.song.tracks.length;
      H.statusPatch = { mix: Object.assign({}, mix0, { latency: 1063, pdc: { on: true, total: 1000, tracks: Array.from({ length: n }, (_, t) => t === 0 ? 1000 : 0), groups: [0, 0], rate: 48000 } }) };
      await lores(async () => {
        V.selectTrack(0); tapId('lo.tab.mix'); view('mix', 'strip'); LO.scrollBy('lo.mx.st', 2000); H.frames(1); // (its last row)
        assert(H.texts.some(x => x.s === 'LATENCY 21 MS'), 'the late track\'s strip says it: ' + H.texts.map(x => x.s).filter(x => /LAT|OUT/.test(x)).join('|'));
        V.selectTrack(1); LO.scrollBy('lo.mx.st', 2000); H.frames(1); assert(!H.texts.some(x => /^LATENCY/.test(x.s)), 'a track with none says nothing');
        view('mix', 'master'); LO.scrollBy('lo.mx.ms', 4000); H.frames(1); assert(H.texts.some(x => x.s === 'LATENCY 22 MS'), 'MASTER: the output\'s');
        const pd = K.hits.find(h => h.cmd === 'mix.pdc'); assert(pd, 'a PDC switch'); tap(...H.center(pd)); assert.strictEqual(M.pdc, false, 'off by a finger');
        tap(...H.center(K.hits.find(h => h.cmd === 'mix.pdc'))); assert.strictEqual(M.pdc, true, 'and on');
      });
    } finally { H.statusPatch = undefined; M.pdc = true; }
  };
  // the effects pack (37): a VOCODER's KEY picked by a finger
  T['lo-res: MIX: a VOCODER\'s KEY by touch (37)'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'VOCODER' }); assert.strictEqual(I(a)[0].type, 'VOCODER');
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      let kp = null; for (let k = 0; k < 40 && !kp; ++k) { kp = K.hits.find(h => h.cmd === 'insert.key' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!kp) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(kp, 'a KEY row'); tap(...H.center(kp)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'KEY opens its list');
      row(M.song.tracks[0].name); assert.strictEqual(I(a)[0].key, 0, 'track 1 is the key'); assert(H.touched.has('insert.key'), 'by a finger');
      V.undo(); assert(I(a)[0].key == null, 'one undo');
    });
    V.setSong(saved); H.frames(1);
  };

  // a COMPRESSOR keyed by a track: its KEY HIGH-PASS dragged by a finger (35)
  T['lo-res: MIX: a keyed COMPRESSOR\'s KEY HIGH-PASS by touch (35)'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'COMPRESSOR' }); C.exec('insert.key', { t: a, slot: 0, value: 1 }); assert.strictEqual(I(a)[0].key, 0, 'keyed by track 1');
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      const a0={t:a,slot:0};
      const sheet=LO.sheetDef({kind:'pick',cmd:'insert.key',args:a0});
      const pad=sheet.items.find(o=>o.icon==='noteHit' && o.hint==='2');
      assert(pad); pad.act();
      assert.strictEqual(I(a)[0].key,0); assert.strictEqual(I(a)[0].keyPad,1);
      V.undo(); assert.strictEqual(I(a)[0].keyPad,-1);
      let hp = null; for (let k = 0; k < 40 && !hp; ++k) { hp = K.hits.find(h => h.cmd === 'insert.keyHp' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!hp) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(hp, 'a KEY HIGH-PASS bar'); const [cx, cy] = H.center(hp); drag(hp, cx, cy, cx + hp.w / 3, cy);
      assert((I(a)[0].keyHp || 0) > 0, 'the key high-passed'); assert(H.touched.has('insert.keyHp'), 'by a finger');
    });
    V.setSong(saved); H.frames(1);
  };
  // a lane's SHAPE picked and its INTENSITY dragged by a finger (NOTES's LANES)
  T['lo-res: NOTES: a lane\'s SHAPE and INTENSITY by touch'] = async () => {
    const saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    V.selectTrack(trackOfMode(0)); C.exec('lane.add', { dst: 'CUTOFF' }); const j = V.pattern().lanes.length - 1; assert(j >= 0, 'a lane'); U.roll.lane = j;
    await lores(async () => {
      tapId('lo.tab.notes'); view('notes', 'lanes'); H.frames(1);
      const inView = (cmd, k0) => { for (let k = 0; k < 20; ++k) { const h = K.hits.find(q => (q.cmd === cmd || (q.args && q.args.cmd === cmd)) && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); if (h) return h; U.lo.scr['lo.n.ln'] = { y: (k0 || 0) + k * 28, v: 0 }; H.frames(1); } return null; };
      const modes=K.hits.filter(h=>h.cmd==='lane.play');
      assert.deepStrictEqual(modes.map(h=>C.iconOf(h.cmd,h.args)),['laneLoop','laneOnce','laneBounce']);
      tap(...H.center(modes[2])); H.frames(2);
      assert.strictEqual(V.pattern().lanes[j].play,'PINGPONG');
      assert(!K.hits.some(h => h.cmd === 'lane.intensity'), 'STEP: no INTENSITY'); const sh = inView('lane.shape'); assert(sh, 'a SHAPE');
      tap(...H.center(sh)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'SHAPE opens its list'); row('GLIDE');
      assert.strictEqual(V.pattern().lanes[j].shape, 'GLIDE', 'GLIDE'); assert(H.touched.has('lane.shape'), 'the SHAPE by a finger'); H.frames(1);
      const graph=hit('lo.n.lgraph'), it=inView('lane.intensity');
      assert(graph && graph.y+graph.h<=it.y,'graph stays visible while adjusting intensity');
      assert.deepStrictEqual(LO.optsOf('lane.shape',{j}).map(o=>o.icon),['laneStep','laneGlide','laneCurve','laneRise','laneFall']);
      assert(it, 'an INTENSITY bar'); const i0 = V.pattern().lanes[j].intensity, [cx, cy] = H.center(it); drag(it, cx, cy, cx + it.w / 4, cy);
      assert.notStrictEqual(V.pattern().lanes[j].intensity, i0, 'the INTENSITY moved'); assert(H.touched.has('lane.intensity'), 'the INTENSITY by a finger');
    });
    V.setSong(saved); H.frames(1);
  };

  T['lo-res: MIX: the effects chain in its order, moved left and right, FEED, SYNC and its TIME, REVERB LAST, REV D, WIDTH'] = async () => {
    const saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song), slot = (type, feed) => ({ type, p: [50, 50, 50, 50], ret: 60, sync: 0, div: 0, feed: feed || 0 });
    V.setSong(Object.assign(JSON.parse(saved), { fx: [slot('HALL'), slot('ECHO', 25), slot('OFF')], fxOrder: [1, 0, 2], fxPin: 0 }));
    await lores(async () => {
      tapId('lo.tab.mix'); view('mix', 'fx'); H.frames(1);
      C.exec('fx.type', { k: 2, value: window.S88D.FX_TYPES.indexOf('ENSEMBLE') }); H.frames(1);
      assert(H.texts.some(t=>t.s==='ENSEMBLE'), 'the full name fits under the slot letter');
      tapId('lo.mx.fx.slot2'); assert.strictEqual(U.lo.fx,2);
      V.undo(); H.frames(1);
      const fxb = K.hits.filter(h => h.cmd === 'lo.fx').sort((p, q) => p.x - q.x).map(h => h.args.k); assert.deepStrictEqual(fxb, [1, 0, 2], 'in the chain\'s order');
      C.exec('lo.fx', { k: 1 }); H.frames(1);
      const fo = (f, t2) => K.hits.find(h => h.cmd === 'fx.order' && h.args.from === f && h.args.to === t2 && h.w > 0 && !h.small);
      tap(...H.center(fo(0, 1))); assert.deepStrictEqual(M.song.fxOrder, [0, 1, 2], 'ECHO later'); assert.strictEqual(M.song.fxPin, 1);
      LO.scrollBy('lo.mx.fx', 1000); H.frames(1); tap(...H.center(K.hits.find(h => h.cmd === 'fx.reverbLast'))); LO.scrollBy('lo.mx.fx', -1000); assert.deepStrictEqual(M.song.fxOrder, [1, 2, 0], 'the HALL last (the OFF slot before it)'); assert.strictEqual(M.song.fxPin, 1, 'by hand');
      const down = () => { H.frames(1); LO.scrollBy('lo.mx.fx', -1000); H.frames(1); };
      C.exec('lo.fx', { k: 1 }); down(); assert(K.hits.some(h => h.cmd === 'fx.feed'), 'ECHO feeds the HALL: a FEED bar');
      assert(H.texts.some(t=>t.s==='FEED B INTO A HALL'),'show the active destination past OFF');
      const feed=K.hits.find(h=>h.cmd==='fx.feed');
      assert(feed.h>=24,'the feed can be changed without scrolling');
      const [mx,my]=H.center(feed);
      tap(mx,my); H.frames(1); assert(M.song.fx[1].feed>40); V.undo(); H.frames(1);
      assert.strictEqual(M.song.fx[1].feed,25);
      C.exec('lo.fx', { k: 0 }); down(); assert(!K.hits.some(h => h.cmd === 'fx.feed'), 'the HALL is last: none');
      // the ECHO synced, then its TIME picked from the list
      C.exec('lo.fx', { k: 1 }); down(); LO.scrollBy('lo.mx.fx', 60); H.frames(1); const sy = K.hits.find(h => h.cmd === 'fx.sync' && h.w > 0); assert(sy, 'SYNC on the page'); tap(...H.center(sy)); assert.strictEqual(M.song.fx[1].sync, 1, 'SYNC by a finger'); H.frames(1);
      const dv = K.hits.find(h => h.cmd === 'fx.div' && h.w > 0); assert(dv, 'its TIME, synced'); tap(...H.center(dv)); assert.strictEqual(U.lo.sheet.kind, 'pick');
      const d0 = M.song.fx[1].div, rows = LO.sheetDef(U.lo.sheet).items.filter(x => !x.head), pickRow = rows.find((x, i) => i !== d0); row(pickRow.label);
      assert.notStrictEqual(M.song.fx[1].div, d0, 'a TIME picked'); assert(H.touched.has('fx.div'), 'the TIME by a finger');
      LO.scrollBy('lo.mx.fx', 1000); H.frames(1); const rv = K.hits.find(h => h.cmd === 'machine.dsp'); assert(rv, 'the revision'); const r0 = (M.song.machine || {}).dsp || 'B'; tap(...H.center(rv)); assert.notStrictEqual(M.song.machine.dsp, r0);
      view('mix', 'strip'); H.frames(1); for (let k = 0; k < 30 && !K.hits.some(h => h.cmd === 'track.width' && h.h > 0); ++k) { LO.scrollBy('lo.mx.st', 20); H.frames(1); } assert(K.hits.some(h => h.cmd === 'track.width' && h.h > 0), 'WIDTH on the strip (THE STAGE under it)');
    });
    V.setSong(saved);
  };

  T['lo-res: MORE: the cards; KEYS plays and its octave moves; a menu opens as a full-screen list; HI-RES from the list'] = async () => {
    await lores(async () => {
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, '');
      for (const p of LO.cards().filter(q => q.key !== 'more')) assert(H.hit('lo.more.' + p.key), 'a card for ' + p.key);
      tapId('lo.more.keys'); const pad = hit('lo.k.0'); assert(pad.w >= 26 && pad.h >= 26);
      H.frames(1); H.down(...H.center(pad), touch); H.up(...H.center(pad), touch); H.frames(1); assert(C.reached.get('keys.play') > 0, 'a pad plays');
      const o = U.oct; if (H.hit('lo.k.up')) { tapId('lo.k.up'); assert.strictEqual(U.oct, o + 1); tapId('lo.k.dn'); }
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, '', 'MORE again: the list');
      C.exec('file.new'); H.frames(2); assert.strictEqual(U.lo.tab, 'more'); assert.strictEqual(U.lo.card, 'files', 'NEW SONG from anywhere shows FILES');
      K.openMenu('x', 10, 10, 100, [{ label: 'ONE' }, { label: 'TWO' }], -1, i => { U.__menu = i; }, null, 'menu.song'); H.frames(1);
      const it = K.hits.find(h => h.layer === 1 && /^lo\.mn\.\d+$/.test(h.id) && h.h >= 26); assert(it, 'a row a finger can hit'); tap(...H.center(it)); assert.strictEqual(U.__menu, 0); delete U.__menu; assert(!K.menu);
      // COMPOSE: a genre tapped, NEW SONG made (it plays, COMPOSE stays), ANOTHER, UNDO; MIX IN; a double tap on a genre: ARRANGE
      V.setSong(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')); V.resetHistory(); const river = json();
      tapId('lo.tab.more'); tapId('lo.more.band'); view('band', 'genres'); C.exec('band.search', { value: '' }); H.frames(1);
      const rows = () => K.hits.filter(h => h.cmd === 'band.pick' && h.h >= 10 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); // (a family's heading between: the second row may be cut by the bottom)
      const r0 = rows()[0], g0 = r0.args.name; tap(...H.center(r0)); assert.strictEqual(U.band.genre, g0, 'a tap picks it');
      view('band', 'new'); U.band.seed = 5; tapId('lo.bd.n.3.0'); await H.tick(8); H.frames(1);
      assert(C.reached.get('band.newSong') > 0 && M.song.band.genre === g0 && M.song.band.seed === 5, 'NEW SONG: ' + JSON.stringify(M.song.band && [M.song.band.genre, M.song.band.seed]));
      assert.strictEqual(U.lo.card, 'band', 'COMPOSE stays'); assert(V.chart().state === 'PLAYING', 'it plays');
      tapId('lo.bd.n.2.1'); await H.tick(8); H.frames(1); assert.strictEqual(M.song.band.seed, 6, 'ANOTHER: the next seed');
      tapId('lo.bd.n.4.0'); tapId('lo.bd.n.4.0'); H.frames(1); assert.strictEqual(json(), river, 'UNDO twice: RIVER');
      view('band', 'mix'); tapId('lo.bd.m.1.0'); assert.strictEqual(U.band.amount, 25, '25%'); H.calls.length = 0;
      tapId('lo.bd.m.2.0'); await H.until(() => window.S88Doc.history.length === 1); await H.tick(4); H.frames(1);
      assert(C.reached.get('band.mixIn') > 0 && M.song.band.moreLike && M.song.band.moreLike.to === g0, 'MIX IN'); assert(H.calls.some(c => c[0] === 'replaceSong') && !H.calls.some(c => c[0] === 'stop'), 'at the next bar, playing on');
      assert(H.texts.some(t => /^PUSHED 25% TOWARD /i.test(t.s)), 'the line says what changed');
      tapId('lo.bd.m.3.0'); H.frames(1); assert.strictEqual(json(), river, 'UNDO');
      C.exec('band.pick', { name: 'WALTZ' }); view('band', 'new'); H.frames(1);
      const gameButton = cmd => {
        const h = K.hits.find(h => h.cmd === cmd && h.h >= 10);
        assert(h, cmd + ' visible'); return h;
      };
      tap(...H.center(gameButton('band.dice'))); H.frames(1);
      assert(U.band.dice && gameButton('band.hold'), 'the historical score has A and B controls');
      tap(...H.center(gameButton('band.newSong'))); await H.until(() => M.song.band?.score); H.frames(1);
      assert.strictEqual(M.song.band.score.seeds.length, 2);
      C.exec('band.undo'); H.frames(1); assert.strictEqual(json(), river);
      // a double tap (two taps, the first a tap): its song on ARRANGE, playing; two flicks are not a double tap
      view('band', 'genres'); H.frames(1); const r1 = rows()[1], g1 = r1.args.name, [x1, y1] = H.center(r1);
      H.drag(x1, y1, x1, y1 - 30, 4, touch); H.down(x1, y1, touch); H.up(x1, y1, touch); H.frames(1); await H.tick(4); assert.strictEqual(json(), river, 'a flick then a tap: no song');
      view('band', 'genres'); U.lo.scr['lo.bd.l'] = { y: 0, v: 0 }; H.frames(1); const r2 = rows()[1]; const [x2, y2] = H.center(r2);
      H.down(x2, y2, touch); H.up(x2, y2, touch); H.down(x2, y2, touch); H.up(x2, y2, touch); await H.tick(8); H.frames(1);
      assert(C.reached.get('band.play') > 0 && M.song.band.genre === r2.args.name, 'a double tap: ' + g1 + ' / ' + (M.song.band && M.song.band.genre));
      assert.strictEqual(U.lo.tab, 'arrange', 'ARRANGE'); assert.strictEqual(U.page, 'arrange', 'and HI-RES on ARRANGE'); assert(V.chart().state === 'PLAYING', 'playing');
      C.exec('transport.stop'); while (window.S88Doc.canUndo()) V.undo();
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, 'band', 'MORE: COMPOSE again, to build another'); tapId('lo.tab.more'); U.lo.scr['lo.more'] = { y: 1e9, v: 0 }; tapId('lo.hires'); // (the foot of the list: HI-RES under the cards) assert.strictEqual(U.lo.on, 0, 'HI-RES'); H.frames(1); assert.strictEqual(G.W, 1024);
    });
  };
  // the music driver (spec 24) by finger: a driver added, one table at a time, rows, a LOOP, a flag, the row's ticks
  // dragged, SETUP's chip tricks and settings from their lists, the driver removed; every step undone after
  // section 31: a DRAWN LFO drawn and its steps, GLIDE S&H's glide, ADDITIVE's partials, all by finger; another track's table
  T['lo-res: section 31 by finger: DRAWN drawn, 32 steps, GLIDE, ADDITIVE partials; a table from another track'] = () => lores(async () => {
    const saved = JSON.stringify(M.song), t = trackOfMode(0); V.selectTrack(t);
    try {
      const by = (cmd, f) => K.hits.find(h => h.cmd === cmd && !/\.xy\.f\d+$/.test(h.id) && (!f || f(h.args || {}))); // (the control, not the LFO cube's frames, which set a shape by a tap)
      const tapCmd = (cmd, f) => { H.frames(1); let h = by(cmd, f);
        // (the LFO's list is taller than the phone, its cube at the top: scroll it from the top until the control is whole in view)
        if (!(h && h.w > 0 && h.h >= 20) && U.lo.card === 'mod' && U.lo.scr['lo.md.lfo']) { U.lo.scr['lo.md.lfo'].y = 0; for (let k = 0; k < 60; ++k) { H.frames(1); h = by(cmd, f); if (h && h.w > 0 && h.h >= 20) break; LO.scrollBy('lo.md.lfo', 20); } } assert(h, 'a control for ' + cmd + ': ' + K.hits.map(q => q.id).slice(0, 50).join(' ')); tap(...H.center(h)); };
      C.exec('lo.card', { card: 'mod' }); view('mod', 'lfo');
      tapCmd('lfo.shape'); row('DRAWN'); assert.strictEqual(V.patch().lfo[0].shape, 11, 'DRAWN');
      const d = hit('lo.md.draw'); drag(d, d.x + 3, d.y + 3, d.x + d.w - 3, d.y + d.h - 3);
      assert(V.patch().lfo[0].steps.length === 16 && V.patch().lfo[0].steps[0] > 0, 'drawn with a finger');
      LO.scrollBy('lo.md.lfo', 300); H.frames(1); tapCmd('lfo.steps'); LO.scrollBy('lo.md.lfo', -600); H.frames(1); assert.strictEqual(V.patch().lfo[0].steps.length, 32, '32 STEPS');
      tapCmd('lfo.shape'); row('GLIDE S&H'); assert.strictEqual(V.patch().lfo[0].shape, 12);
      LO.scrollBy('lo.md.lfo', 300); H.frames(1); const g = by('lfo.glide'); assert(g, 'GLIDE'); drag(g, g.x + 4, g.y + g.h / 2, g.x + g.w - 4, g.y + g.h / 2);
      assert(V.patch().lfo[0].glide > 0, 'GLIDE dragged up');
      C.exec('lo.card', { card: 'sound' }); view('sound', 'op'); U.op = 0; H.frames(1);
      // (docs/CUBE.md) OSC is the one oscillator now (a TABLE on BASICS); an OSC on ADDITIVE comes only from a kept sound
      LO.scrollBy('lo.op', 90); H.frames(1); tapCmd('lo.sheet', a => a.kind === 'opKind'); row('OSC'); LO.scrollBy('lo.op', -600); H.frames(1); assert(V.patch().ops[0].type === 'TABLE' && V.patch().ops[0].table === 'BASICS', 'OSC: the oscillator, on BASICS');
      window.S88Doc.dispatch([window.S88Ops.set(['tracks', M.song.tracks.indexOf(V.tr()), 'patch', 'ops', 0], M.op({ type: 'OSC', wave: 28 }))], { label: 'ADDITIVE' }); H.frames(2); assert.strictEqual(V.patch().ops[0].wave, 28, 'ADDITIVE');
      LO.scrollBy('lo.op', 80); H.frames(1); const pb = hit('op0.parts'); drag(pb, pb.x + 3, pb.y + 4, pb.x + pb.w * 0.5, pb.y + 4);
      assert(V.patch().ops[0].partials.slice(1, 8).some(v => v > 50), 'partials drawn with a finger: ' + JSON.stringify(V.patch().ops[0].partials) + ' ' + JSON.stringify([pb.x, pb.y, pb.w, pb.h, !!pb.down, !!pb.move]));
      // TABLE on a track with no wavetable of its own: another track's
      V.patch().ops[0].type = 'TABLE'; const dt = trackOfMode(3); V.selectTrack(dt); C.exec('lo.card', { card: 'table' }); H.frames(1);
      const to = by('table.open'); if (to) { tap(...H.center(to)); }
    } finally { V.setSong(JSON.parse(saved)); H.frames(1); }
  });
  T['lo-res: DRIVER by finger: a driver, rows, a loop, a flag, ticks dragged, the chip tricks, SETUP, removed'] = () => lores(async () => {
    const O = window.S88Ops, t = trackOfMode(1); V.selectTrack(t); const path = ['tracks', t, 'patch', 'drv'], had = O.clone(O.get(M.song, path));
    if (had) C.exec('drv.remove');
    const by = (cmd, f) => K.hits.find(h => h.cmd === cmd && (!f || f(h.args || {})));
    // (TABLES is taller than the phone: scroll the form from the top until the control is whole in view)
    const tapCmd = (cmd, f, id = U.lo.card === 'driver' && LO.viewOf('driver') === 'setup' ? 'lo.drv.s' : 'lo.drv.t') => { H.frames(1); let h = by(cmd, f);
      if (!(h && h.w > 0 && !h.small) && U.lo.scr[id]) { U.lo.scr[id].y = 0; for (let i = 0; i < 80; ++i) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.w > 0 && !q.small); if (h) break; LO.scrollBy(id, 10); } }
      assert(h, 'a control for ' + cmd); tap(...H.center(h)); };
    C.exec('lo.card', { card: 'driver' }); view('driver', 'tables');
    tapCmd('drv.add'); assert(O.get(M.song, path), 'ADD A DRIVER');
    tapCmd('lo.drv.tab', a => a.tab === 1); assert.strictEqual(U.drv.lo, 1, 'the WAVE table');
    tapCmd('drv.row.add', a => a.c === 0); tapCmd('drv.row.add', a => a.c === 1);
    assert.deepStrictEqual(O.get(M.song, path.concat('wave', 'rows')).map(r => r.c), [0, 1], 'a row and a LOOP');
    tapCmd('drv.row.sel', a => a.i === 0);
    LO.scrollBy('lo.drv.t', 400); H.frames(1); const tk = K.hits.find(q => q.cmd === 'drv.row.value' && q.w > 0 && !q.small); assert(tk, 'the row\'s ticks'); drag(tk, ...H.center(tk), H.center(tk)[0] + 40, H.center(tk)[1]);
    assert(O.get(M.song, path.concat('wave', 'rows', 0, 't')) > 1, 'its ticks dragged up');
    tapCmd('drv.row.flag', a => a.bit === 1);
    assert.strictEqual(O.get(M.song, path.concat('wave', 'rows', 0, 'f')), 1, 'SYNC on row 0');
    // what WAVE drives: operator A, then every one it can (section 38); the picture of the table is on the page
    tapCmd('drv.ops', a => a.k === 4); assert(O.get(M.song, path.concat('wave', 'ops')) >= 1, 'WAVE drives the operators it can');
    assert(K.hits.find(q => q.cmd === 'drv.row.sel' && /^lo\.drv\.p\.c/.test(q.id)), 'the WAVE table drawn as its waves, a cell a row');
    tapCmd('drv.row.del'); tapCmd('drv.clear');
    view('driver', 'setup');
    tapId('lo.drv.s.2.1'); row('A');
    assert.strictEqual(M.song.tracks[t].patch.ops[1].sync, 1, 'B synced to A');
    LO.scrollBy('lo.drv.s', 90); H.frames(1); tapId('lo.drv.s.6.0'); row('60 HZ');
    assert.strictEqual(O.get(M.song, path.concat('rate')), 1, '60 HZ');
    tapCmd('drv.remove'); assert(!O.get(M.song, path), 'REMOVE THE DRIVER');
    while (O.get(M.song, ['tracks', t, 'patch', 'ops', 1, 'sync'])) V.undo();
    if (had) window.S88Doc.dispatch([O.set(path, had)], { label: 'BACK' });
  });
  // a TRANCE GATE's step by finger (MIX's INSERTS, under the insert's parameters: the walk's luck alone does not always
  // scroll that far)
  T['lo-res: a TRANCE GATE step tapped open and shut on MIX'] = () => lores(async () => {
    const O = window.S88Ops, t = trackOfMode(0); V.selectTrack(t); const before = O.clone(M.song.tracks[t].inserts || []);
    C.exec('lo.tab', { tab: 'mix' }); view('mix', 'inserts');
    if ((V.inserts(M.song.tracks[t]) || []).length >= 3) C.exec('insert.remove', { t, slot: 2 });
    C.exec('insert.add', { t, type: 'TRANCE GATE' }); const slot = V.inserts(M.song.tracks[t]).findIndex(x => x.type === 'TRANCE GATE'); U.mix.slot = slot; H.frames(1);
    LO.scrollBy('lo.mx.in', 2000); LO.scrollBy('lo.mx.in', -64); H.frames(1); // (to the gate, above the AUDITION rows at the end)
    const g = K.hits.find(h => h.cmd === 'insert.gate'); assert(g, 'a gate step on the page');
    const s0 = V.inserts(M.song.tracks[t])[slot].steps; tap(...H.center(g)); assert.notStrictEqual(V.inserts(M.song.tracks[t])[slot].steps, s0, 'the step flipped');
    window.S88Doc.dispatch([O.set(['tracks', t, 'inserts'], before)], { label: 'BACK' });
  });

  // (the touch walk reaches these by chance, and its path moves with every page added: here they are reached for sure)
  T['lo-res: Edit moves by a beat on each division and distinguishes length from position'] = () => lores(async()=>{
    const song=V.clone(M.song), t=U.track;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(2); C.exec('lo.tab',{tab:'notes'}); view('notes','edit');
      C.exec('note.add',{notes:[{s:0,n:60,l:2}]}); C.exec('sel.all');
      U.lo.scr['lo.n.ed']={y:0,v:0,max:2000};
      const action=(cmd,key,value)=>{
        H.frames(2);
        const h=K.hits.find(r=>r.cmd===cmd && r.args?.[key]===value);
        assert(h,cmd+' '+value);
        tap(...H.center(h));
      };
      const note=()=>V.pattern().notes[0];
      for (const [value,steps] of [2,4,8,3,6].entries()) {
        C.exec('track.div',{value});
        for (const d of [1,-1]) {
          const bar=C.get('sel.nudge').keyArgs(C.ctx(),d<0?'shift+left':'shift+right');
          assert.strictEqual(bar.ds,d*steps*4);
          assert.strictEqual(C.iconOf('sel.nudge',{ds:d*steps}),d>0?'noteLater':'noteEarlier');
          assert.strictEqual(C.iconOf('sel.move',{ds:d*steps,dn:0}),d>0?'noteLater':'noteEarlier');
          assert(C.tipOf('sel.move',{ds:d*steps,dn:0}).includes(steps+' steps'));
          action('sel.move','ds',d*steps);
          assert.strictEqual(note().s,d>0?steps:0);
          assert.strictEqual(note().l,2);
        }
      }
      action('sel.nudge','dn',12);
      assert.strictEqual(note().n,72);
      action('sel.nudge','dn',-12);
      assert.strictEqual(note().n,60);
      action('sel.nudge','ds',1);
      for(const d of [-1,1]) {
        assert.strictEqual(C.iconOf('sel.length',{dl:d}),d<0?'noteShorten':'noteLengthen');
        action('sel.length','dl',d);
        assert.strictEqual(note().l,d<0?1:2);
        assert.strictEqual(note().s,1);
      }
      C.exec('edit.undo'); assert.strictEqual(note().l,1);
    } finally { V.setSong(song); V.selectTrack(t); U.roll.sel=[]; }
  });
  T['lo-res: by a finger, STEPS (a tie, a slide, an accent, a gate) and EDIT (JOIN, the velocity bar); undo'] = async () => {
    const start = json();
    await lores(async () => {
      const m = trackOfMode(1); V.selectTrack(m); C.exec('lo.tab', { tab: 'notes' }); view('notes', 'steps'); U.lo.page = 0;
      for (const [tool, id] of [[0, 'lo.n.fl0'], [1, 'lo.n.fl1'], [2, 'lo.n.fl2']]) { C.exec('lo.tool',{value:tool}); H.frames(1); tapId(id); }
      tapId('lo.n.sp3');
      assert(['step.tie', 'step.slide', 'step.accent', 'step.gate'].every(id => C.reached.get(id) > 0), 'the steps by a finger');
      // the next eight steps and back (a pattern longer than a page)
      assert(V.pattern().len > 8, 'a pattern of more than a page: ' + V.pattern().len); U.lo.page = 0;
      tapId('lo.n.pgR'); assert.strictEqual(U.lo.page, 1, 'STEPS AFTER'); tapId('lo.n.pgL'); assert.strictEqual(U.lo.page, 0, 'STEPS BEFORE'); assert(H.touched.has('lo.page'), 'the page by a finger');
      const p = trackOfMode(0); V.selectTrack(p); view('notes', 'edit'); H.frames(1);
      const all = K.hits.find(h => h.cmd === 'sel.all'); tap(...H.center(all)); H.frames(1);
      const join = K.hits.find(h => h.cmd === 'sel.join'); tap(...H.center(join));
      C.exec('sel.all'); U.lo.scr['lo.n.ed'] = { y: 400, v: 0, max: 2000 }; H.frames(2); const vel = hit('lo.n.vel'); H.drag(vel.x + 4, vel.y + vel.h / 2, vel.x + vel.w / 2, vel.y + vel.h / 2, 5, touch);
      assert(C.reached.get('sel.join') > 0, 'JOIN by a finger'); assert(C.reached.get('sel.velocity') > 0, 'the velocity by a finger: ' + JSON.stringify([vel.x, vel.y, vel.w, vel.h, U.roll.sel.length]));
      U.lo.stepTool = 0; U.roll.sel = [];
    });
    while (json() !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(), start, 'undo');
  };

  T['lo-res: the words by a finger (spec 21.x): NOTES WORDS, a tap on a note types its word on the keyboard, SPACE and a hyphen go on; THE WORD sheet; undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.name === 'SINGER'), start = json(), W = V.W;
    await lores(async () => {
      V.selectTrack(t); C.exec('lo.tab', { tab: 'notes' }); view('notes', 'words'); U.lo.zoom = 1; U.lo.sy = -1; U.lo.sx = 0; H.frames(2);
      assert(H.texts.some(x => /^LIS|^lis/.test(x.s)), 'the notes show their words');
      const pat = () => V.pattern(), ons = () => W.onsets(pat()).map(g => g[0]);
      // a tap on the first note: its word, on the keyboard
      const g = hit('lo.n.grid'), n0 = pat().notes[ons()[0]], rows = LO.rowsOf(pat()), cw = 24; void cw;
      let tapped = false;
      for (let yy = g.y + 2; yy < g.y + g.h && !tapped; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w && !tapped; xx += 4) {
        tap(xx, yy); if (K.edit && K.edit.id === W.EDIT) tapped = true; else { K.edit = null; U.words.edit = null; while (json() !== start && V.canUndo()) V.undo(); }
      }
      void n0; void rows;
      assert(tapped, 'a tap on a note puts its word on the keyboard');
      const first = U.words.edit.i;
      // typed by the keyboard's keys: H, A, -, then SPACE after LO
      const key = ch => { const h = K.hits.find(x => /^lo\.kb\.\d\.\d$/.test(x.id) && (x.label || '').toLowerCase() === ch); if (h) tap(...H.center(h)); else K.key({ key: ch, preventDefault() {} }); };
      for (const ch of 'ha') key(ch);
      key('-');
      assert.strictEqual(pat().notes[first].w, 'ha-', 'a hyphen keeps ha- and goes on: ' + pat().notes[first].w);
      assert(K.edit && U.words.edit.i !== first, 'on the next note');
      const second = U.words.edit.i;
      for (const ch of 'lo') key(ch);
      tapId('lo.kb.space');
      assert.strictEqual(pat().notes[second].w, 'lo', 'SPACE keeps lo and goes on');
      K.key({ key: 'Enter', preventDefault() {} }); assert(!K.edit, 'OK, done');
      // THE WORD: the word picked, what can be done with it
      assert(await H.until(() => { H.frames(1); return !!(W.notes(t, M.song.tracks[t].cur)[second] || {}).word; }), 'the engine knows the word');
      U.words.pick = second; H.frames(1); tapId('lo.n.word'); assert.strictEqual(U.lo.sheet.kind, 'word', 'THE WORD');
      assert(LO.sheetDef(U.lo.sheet).items.some(it => it.cmd === 'words.pron') && LO.sheetDef(U.lo.sheet).items.some(it => it.cmd === 'note.lead'), 'SAY IT AS, EARLIER');
      row('EARLIER'); assert(pat().notes[second].cl > 0, 'earlier, by a finger');
      // SAY IT AS…: its sounds on the keyboard, OK; then AS THE DICTIONARY HAS IT
      const word = W.notes(t, M.song.tracks[t].cur)[second].word;
      if (!U.lo.sheet) tapId('lo.n.word');
      row('SAY IT AS'); assert(K.dialog && K.edit, 'SAY IT AS: its sounds, to type');
      if (!K.edit.value) for (const ch of 'HH EY1 L OW0') key(ch); // (the harness's dictionary may not know it: typed)
      tapId('lo.kb.ok'); assert(!K.dialog, 'OK, done');
      assert(M.song.pron && M.song.pron[word], 'said this way in this song: ' + JSON.stringify(M.song.pron));
      if (!U.lo.sheet) tapId('lo.n.word');
      row('AS THE DICTIONARY HAS IT'); assert(!(M.song.pron && M.song.pron[word] != null), 'as the dictionary has it');
      if (!U.lo.sheet) tapId('lo.n.word');
      row('PUT IT AWAY'); assert.strictEqual(U.words.pick, -1, 'PUT IT AWAY'); assert(H.touched.has('words.pick'), 'by a finger');
    });
    while (json() !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(), start, 'undo');
  };

  // the track's own TUNING (below the DAC on SOUND VOICE): the random touch walk reaches it only now and then
  T['lo-res: SOUND VOICE: the track\'s TUNING chosen by a finger, one undo'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      { const more = () => K.hits.find(h => h.cmd === 'view.more' && (h.args || {}).id === 'lo.dac' && h.y >= 20 && h.y + h.h <= 190); // (the DAC, PARAPHONIC and TUNING are behind MORE: set once a song)
        for (let k = 0; k < 40 && !more(); ++k) { H.drag(160, 150, 160, 110, 6, touch); H.wait(400); H.frames(2); } assert(more(), 'the fold\'s MORE'); if (!K.isMore('lo.dac')) tap(...H.center(more())); assert(K.isMore('lo.dac') && H.touched.has('view.more'), 'opened by a finger'); H.frames(2); }
      const t = U.track, find = () => K.hits.find(h => h.cmd === 'track.tuning' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let k = 0; k < 20 && !find(); ++k) { H.drag(160, 160, 160, 60, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the TUNING row');
      const opts = LO.opts['track.tuning'](); assert(opts.length > 1, 'tunings to choose: ' + opts.join(', '));
      tap(...H.center(h)); row(opts[1]);
      assert(M.song.tracks[t].tuning, 'the track has its own tuning: ' + opts[1]);
      assert(H.touched.has('track.tuning'), 'reached by a finger');
      V.undo(); assert(!M.song.tracks[t].tuning, 'one undo');
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };

  T['lo-res: SOUND VOICE: the DAC (the song\'s, and the track\'s own: 8-BIT) chosen by a finger, one undo'] = async () => {
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      // (short drags: a long one flings the short list past the row between looks)
      { const more = () => K.hits.find(h => h.cmd === 'view.more' && (h.args || {}).id === 'lo.dac' && h.y >= 20 && h.y + h.h <= 190); // (the DAC, PARAPHONIC and TUNING are behind MORE: set once a song)
        for (let k = 0; k < 40 && !more(); ++k) { H.drag(160, 150, 160, 110, 6, touch); H.wait(400); H.frames(2); } assert(more(), 'the fold\'s MORE'); if (!K.isMore('lo.dac')) tap(...H.center(more())); assert(K.isMore('lo.dac') && H.touched.has('view.more'), 'opened by a finger'); H.frames(2); }
      const find = () => K.hits.find(h => h.cmd === 'machine.dac' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let k = 0; k < 40 && !find(); ++k) { H.drag(160, 150, 160, 110, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the DAC row');
      tap(...H.center(h)); row('CLEAN');
      assert.strictEqual((M.song.machine || {}).dac, 'CLEAN', 'CLEAN chosen');
      V.undo(); assert.notStrictEqual((M.song.machine || {}).dac, 'CLEAN', 'one undo');
      // the track's own converter, beside it: 8-BIT on this track only, SONG for the others
      const t = U.track, findT = () => K.hits.find(h => h.cmd === 'track.dac' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      // (the track's DAC is the row above the song's: back up the list)
      for (let k = 0; k < 40 && !findT(); ++k) { H.drag(160, 110, 160, 150, 6, touch); H.wait(400); H.frames(2); }
      const ht = findT(); assert(ht, 'the track DAC row');
      tap(...H.center(ht)); row('8-BIT');
      assert.strictEqual(M.song.tracks[t].dac, '8-BIT', '8-BIT on the track');
      assert(M.song.tracks.every((tr, i) => i === t || (tr.dac || 'SONG') === 'SONG'), 'the others on SONG');
      assert.strictEqual(S88D.trackDac(M.song, M.song.tracks[t]), '8-BIT', 'heard through 8-BIT');
      V.undo(); assert.strictEqual(M.song.tracks[t].dac || 'SONG', 'SONG', 'one undo');
    });
  };
  // the mod matrix's VIA (spec 31): a route's second source, chosen by a finger on MOD ROUTES
  T['lo-res: MOD ROUTES: a route added and its VIA chosen by a finger, one undo each'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); C.exec('lo.card', { card: 'mod' }); view('mod', 'routes');
      const used = () => (V.patch().mod || []).filter(m => V.modLo.assigned(m)).length, n0 = used();
      tapId('lo.md.rt.0.0'); // (ADD A ROUTE: the form's first control)
      row(V.modLo.GROUPS()[0].name); assert.strictEqual(used(), n0 + 1, 'a route added');
      const k = (V.patch().mod || []).map((m, i) => [m, i]).filter(([m]) => V.modLo.assigned(m)).pop()[1];
      const find = () => K.hits.find(h => h.cmd === 'mod.via' && (h.args || {}).k === k && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let i = 0; i < 20 && !find(); ++i) { LO.scrollBy('lo.md.rt', 60); H.frames(1); }
      const h = find(); assert(h, 'route ' + (k + 1) + '\'s VIA: ' + K.hits.filter(q => q.cmd === 'mod.via').map(q => q.id + ' ' + q.y).join(', '));
      const src = M.MOD_SRCS[2]; tap(...H.center(h)); row(typeof src === 'string' ? src : src.name || src.label);
      assert.strictEqual(V.patch().mod[k].via, 2, 'VIA: the second source');
      assert(H.touched.has('mod.via'), 'reached by a finger');
      V.undo(); assert(!V.patch().mod[k].via, 'one undo'); V.undo(); assert.strictEqual(used(), n0, 'and the route');
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };
  T['lo-res: MIX: an insert opened: a setting dragged and a gate step tapped by a finger'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1;
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'TRANCE GATE' });
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      const seen = f => K.hits.find(h => f(h) && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      const find = f => { for (let k = 0; k < 20 && !seen(f); ++k) { const c = K.hits.find(h => /^lo\.mx\.ic\./.test(h.id) && h.y < 172 && h.y + h.h > 168), x = c ? 312 : 160; H.drag(x, 170, x, 90, 6, touch); H.wait(400); H.frames(2); } return seen(f); }; // (a drag on the effect's cube moves its point: the list dragged beside it)
      const p = find(h => h.cmd === 'insert.param' && h.kind !== 'pick' && !/^lo\.mx\.ic\./.test(h.id)); assert(p, 'a setting that is a bar (the first, RATE, is a choice and the picture\'s handle)');
      const before = JSON.stringify(I(a)[0].p), [px, py] = H.center(p); drag(p, px, py, Math.max(p.x + 2, px - 40), py);
      assert.notStrictEqual(JSON.stringify(I(a)[0].p), before, 'a setting moved'); V.undo();
      const g = find(h => h.cmd === 'insert.gate'); assert(g, 'a gate step');
      const s0 = I(a)[0].steps; tap(...H.center(g)); assert.notStrictEqual(I(a)[0].steps, s0, 'a step turned'); V.undo();
    });
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
  };

  // TABLE on a track with no wavetable offers the tracks that have one: a finger opens one (the walk's path no longer
  // passes it on every run)
  T['lo-res: TABLE on a drum track: a track with a wavetable, opened by a finger'] = async () => {
    const d = trackOfMode(3), has = M.song.tracks.findIndex((t, i) => V.tableOpOf(i) >= 0); if (has < 0) return;
    await lores(async () => {
      V.selectTrack(d); U.op = Math.max(0, V.patch().ops.findIndex(o => (o.type || 'OFF') !== 'TABLE')); C.exec('lo.card', { card: 'table' }); U.lo.view.table = 'wave'; H.frames(2);
      const b = K.hits.find(h => h.cmd === 'table.open' && h.h >= 20); assert(b, 'a track with a wavetable offered: ' + U.page + ' ' + K.hits.map(h => h.cmd || h.id).join(' '));
      tap(...H.center(b)); assert(V.tableOpOf(U.track) >= 0, 'opened: the track has its table');
    });
  };

  // the same as HI-RES (kernel.js's SCENE and ARRANGE tests), by a finger
  T['lo-res: SCENE loops and never stops, the LCD names the scene, a scene tapped takes over at the bar, PLAY goes back; a section tapped plays from it'] = async () => {
    const X = window.S88Transport, E = window.S88Edits, mode = m => ({ playing: true, posSteps: 0, bar: 0, rec: false, mode: m, metro: false, bpm: 104 });
    U.transport = X.initial();
    await lores(async () => {
      tapId('lo.tab.arrange'); view('arrange', 'song'); U.lo.scr['lo.ar.list'] = { y: 0, v: 0 }; U.arrange.at = 0; H.frames(1);
      const s = M.song, c0 = H.calls.length;
      // a section tapped (not the chosen one): the song from its start
      tapId('lo.ar.s2'); row('PLAY FROM HERE'); await H.tick(2); assert.strictEqual(U.arrange.at, 2); assert.strictEqual(V.chart().state, 'PLAYING', 'a tap plays the song');
      assert.deepStrictEqual(H.calls.slice(c0).filter(c => c[0] === 'locate' || c[0] === 'play'), [['locate', 2], ['play']], 'from section 3');
      // SCENE while the song plays: the scene playing loops from the bar; again: still looping
      const want = E.sceneIndex(s, s.sections[2].scene); H.statusPatch = { scene: want, transport: mode('SONG') }; H.frames(1);
      tapId('lo.t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.strictEqual(M.song.curScene, want);
      H.statusPatch = { scene: want, transport: mode('PATTERN') }; H.frames(1);
      assert(H.texts.some(t => t.s === G.fit(s.scenes[want].name, 40, 'small')), 'the LCD names the scene looping');
      tapId('lo.t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE', 'SCENE again: still looping');
      // SCENES: a tile tapped loops that scene from the bar
      view('arrange', 'scenes'); U.lo.scr['lo.sc.list'] = { y: 0, v: 0 }; H.frames(1); const other = want === 0 ? 1 : 0, n = H.calls.length;
      tapId('lo.sc.' + other); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.deepStrictEqual(H.calls.slice(n).filter(c => c[0] === 'launchScene').map(c => c[1]), [other]);
      // PLAY: the song again, from the looping scene's section, at the bar
      const k = s.sections.findIndex(x => x.scene === s.scenes[other].id); H.statusPatch = { scene: other, transport: mode('PATTERN') }; H.frames(1);
      const n2 = H.calls.length; tapId('lo.t.play'); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING');
      if (k >= 0) assert.deepStrictEqual(H.calls.slice(n2).filter(c => c[0] === 'locate').map(c => c[1]), [k], 'from its section');
      assert(!H.calls.slice(c0).some(c => c[0] === 'stop'), 'never stopped');
      H.statusPatch = null; tapId('lo.t.stop'); await H.tick(2); assert.strictEqual(V.chart().state, 'STOPPED', 'STOP stops');
    });
  };
  // (PAINT's panels show their own rows only with a picture, a brush or a cycle to show: each one, scrolled through, at every size)
  T['lo-res: PAINT toolbox fits the smallest screen and stays available in canvas mode'] = async () => {
    const u = PT.ui(), saved = {tool:u.tool, panel:u.panel, focus:u.focus};
    await lores(async () => {
      LO.grid = {w:320, h:200, d:2};
      try {
        C.exec('lo.tab', {tab:'more'}); C.exec('lo.card', {card:'vid'}); view('vid', 'paint');
        u.focus = false;
        tapId('lo.pt.tools');
        const items = LO.sheetDef(U.lo.sheet).items;
        assert.strictEqual(items.length, PT.tools.length);
        assert.strictEqual(U.lo.sheet.sc.max, 0);
        for (const [i, t] of PT.tools.entries()) {
          const h = hit('lo.sh.' + i);
          assert(h.y >= LO.TOP + 29 && h.y + h.h <= 200 && h.h >= 24, t.key);
          assert.strictEqual(items[i].icon, t.icon);
          assert(G.iconSizes(t.icon).includes(24), t.key);
          assert(G.tw(items[i].short(), 'small') <= h.w - 25, t.name);
        }
        row('OVAL'); assert.strictEqual(u.tool, 'OVAL');
        C.exec('paint.focus'); H.frames(1);
        assert(u.focus); tapId('lo.pt.tools');
        assert(LO.sheetDef(U.lo.sheet).items.find(x => x.label === 'OVAL').on);
        row('BRUSH'); assert.strictEqual(u.tool, 'BRUSH'); assert(u.focus);
        tapId('lo.pt.tools'); row('FLY'); assert.strictEqual(u.tool, 'MOVE');
        assert(!U.lo.sheet);
      } finally { LO.grid = null; Object.assign(u, saved); }
    });
  };
  T['lo-res: PAINT, every panel with a picture, a brush and a cycle, at every width and held upright: the lints hold'] = async () => {
    await lores(async () => {
      K.lint.clear(); V.errors.length = 0; const over = [], h0 = Doc.history.length;
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); view('vid', 'paint');
      C.exec('paint.slot', { value: 0 }); C.exec('paint.stroke', { pts: [[20, 20], [60, 40]], tool: 'DRAW', fg: 5 }); C.exec('paint.addFrame');
      C.exec('paint.text.words', { value: 'HI' }); C.exec('paint.text.brush'); C.exec('paint.fg', { value: 9 }); C.exec('paint.bg', { value: 2 }); C.exec('paint.cycleAdd'); C.exec('paint.twitter'); C.exec('paint.photo.take');
      try {
        const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
        for (const { w, h } of grids.concat([{ w: 0, h: 0 }])) { LO.grid = w ? { w, h, d: 2 } : null; // (and the size the screen picks itself, the walk's)
          for (const p of PT.panels) { C.exec('paint.panel', { key: p.key }); H.frames(1);
            for (let k = 0; k < 40; ++k) { K.overlaps.clear(); H.frames(1); K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' ' + p.key + ': ' + o)); const st = U.lo.scr['lo.pt']; if (!st || st.y >= (st.max || 0)) break; LO.scrollBy('lo.pt', 60); }
            U.lo.scr['lo.pt'] = { y: 0, v: 0, t: 0 }; } }
      } finally { LO.grid = null; if (PT.tvUi().twitter) C.exec('paint.twitter'); C.exec('paint.photo.drop'); while (Doc.history.length > h0) V.undo(); H.frames(1); }
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual(over, [], 'controls that overlap');
    });
  };
  // the buttons a random walk seldom finds ready (two colours apart, a brush of your own, a colour too bright for TV, a
  // cycle, a tool with settings): each set up, then reached with a finger, scrolled to on its panel
  T['lo-res: PAINT\'s buttons that need a picture set up first, each reached with a finger'] = async () => {
    await lores(async () => {
      const h0 = Doc.history.length;
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); view('vid', 'paint');
      C.exec('paint.slot', { value: 0 }); C.exec('paint.stroke', { pts: [[20, 20], [60, 40]], tool: 'DRAW', fg: 5 });
      C.exec('paint.text.words', { value: 'HI' }); C.exec('paint.text.brush'); C.exec('paint.fg', { value: 9 }); C.exec('paint.bg', { value: 2 }); C.exec('paint.cycleAdd');
      C.exec('paint.colour', { k: 200, value: 0xF0F });
      const inView = h => h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h && h.h >= 24; // (whole: not cut by the list's edge)
      const reachBy = (panel, id, prep) => {
        if (prep) prep();
        C.exec('paint.panel', { key: panel }); U.lo.scr['lo.pt'] = { y: 0, v: 0, t: 0 };
        for (let k = 0; k < 60 && !H.touched.has(id); ++k) {
          H.frames(1);
          const h = K.hits.find(q => q.cmd === id && inView(q));
          if (!h) { const st = U.lo.scr['lo.pt']; if (st) { st.y = Math.min(st.max || 0, st.y + 40); st.v = 0; } continue; }
          const [x, y] = H.center(h);
          if (h.w > 3 * h.h) drag(h, h.x + h.w * 0.3, y, h.x + h.w * 0.7, y); else tap(x, y); // (a bar slid, a button tapped)
        }
        assert(H.touched.has(id), id + ' reached with a finger on ' + panel);
      };
      try {
        reachBy('TOOL', 'paint.opt', () => C.exec('paint.tool', { key: 'AIRBRUSH' }));
        reachBy('BRUSH', 'paint.brushDouble');
        reachBy('MOVE', 'paint.move.ramp', () => C.exec('paint.mode', { value: PT.MODES.indexOf('COLOUR') }));
        reachBy('PALETTE', 'paint.spread');
        reachBy('PALETTE', 'paint.copyColour');
        reachBy('PALETTE', 'paint.swap');
        reachBy('CYCLE', 'paint.cycleFrom');
        reachBy('TV', 'paint.makeSafe');
        reachBy('PHOTO', 'paint.photo.take'); reachBy('PHOTO', 'paint.photo.keep'); reachBy('PHOTO', 'paint.photo.drop', () => C.exec('paint.photo.take'));
      } finally { PT.photo.hold('', null); while (Doc.history.length > h0) V.undo(); H.frames(1); }
    });
  };
  // the filter library (section 50) by a finger: its sheet under the groups' headings, SHAPE's row named by the type
  T['lo-res: SOUND VOICE: the filter type by group, by a finger; SHAPE only for a type with one'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); C.exec('patch.value', { key: 'filter', value: 1 }); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      const find = () => K.hits.find(h => h.cmd === 'patch.value' && (h.args || {}).key === 'filter' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      H.frames(2); for (let k = 0; k < 20 && !find(); ++k) { H.drag(160, 160, 160, 110, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the filter row'); assert(!K.hits.some(q => (q.args || {}).key === 'fshape'), 'LOW 12: no SHAPE');
      tap(...H.center(h)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'its sheet');
      const heads = LO.sheetDef(U.lo.sheet).items.filter(x => x.head).map(x => x.head || x.label); assert(heads.length >= 7, 'the groups\' headings: ' + heads);
      row('LADDER 24'); assert.strictEqual(V.patch().filter, M.FILTERS.indexOf('LADDER 24'), 'chosen by a finger'); H.frames(2);
      while (window.S88Doc.canUndo() && json() !== saved) V.undo();
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };

  // ------------------------------------------------------------------ STUDIOS as rooms, and the DJ decks, by a finger
  // a control of a form by its command, scrolled to; a tap on it, and the room's time passing (its notes sound and stop)
  const roomTools = form => {
    const A = window.S88App, seen = f => K.hits.find(h => f(h) && h.h >= 20 && h.y >= 28 && h.y + h.h <= LO.TABY);
    const find = f => { H.frames(1); for (let k = 0; k < 24 && !seen(f); ++k) { U.lo.scr[form()] = { y: k * 28, v: 0 }; H.frames(1); } return seen(f); };
    const pass = async (n = 8) => { for (let i = 0; i < n; ++i) { H.wait(250); await H.tick(1); } H.frames(1); };
    const tapCmd = async (cmd, f = () => true, n = 8) => { const h = find(q => q.cmd === cmd && f(q.args || {})); assert(h, 'a control for ' + cmd + ' on ' + form() + ' (' + U.room.phase + '): ' + K.hits.map(q => q.cmd || q.id).join(' ')); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); await pass(n); assert(C.reached.get(cmd) > r0 && H.touched.has(cmd), cmd + ' by a finger in ' + U.room.id + ' (' + U.room.phase + ', ' + h.id + (h.disabled ? ', a ghost: ' + C.whyNot(cmd, h.args || {}) : '') + ')'); };
    const sheetRow = async (label, n = 8) => { tapId('lo.rm.more'); row(label); await pass(n); };
    const inRoom = async (name, body) => { const start = V.clone(M.song);
      try { await lores(async () => { await C.exec('room.open', { name }); H.frames(2); assert.strictEqual(U.lo.card, 'studios', 'the room is STUDIOS\'s'); assert(H.hit('lo.rm.more') && H.hit('lo.back'), 'LEAVE, the name, MORE'); K.lint.clear(); await body(); H.frames(1); assert.deepStrictEqual([...K.lint.keys()], [], 'no lints in ' + name); }); }
      finally { if (U.room.id) C.exec('room.leave'); C.exec('transport.stop'); A.setSong(JSON.stringify(start)); H.frames(1); } };
    return { A, find, pass, tapCmd, sheetRow, inRoom };
  };
  T['lo-res: STUDIOS: a room by a finger: CHORDS from its tile; a numeral in each place, one taken out, and on by itself; PLAY, SKIP, BACK; the lesson put away; LEAVE at the right'] = async () => {
    const start = V.clone(M.song), { A, tapCmd, sheetRow, pass } = roomTools(() => A.room() ? 'lo.rm' : 'lo.studios');
    try {
      await lores(async () => {
        LO.go('studios'); H.frames(2);
        await tapCmd('room.open', a => a.name === 'chords', 16); assert(await H.until(() => A.room())); H.frames(2);
        assert.strictEqual(A.room().surface, 'chords'); assert.strictEqual(U.lo.card, 'studios'); assert(!H.hit('lo.v.studios.cards'), 'the room, not the list of studios');
        await sheetRow('3 '); assert.strictEqual(U.room.step, 2, 'a step from the list');
        assert.strictEqual(U.room.phase, 'do', 'no MY TURN: the step is yours at once'); assert(!K.hits.some(h => h.cmd === 'room.try'));
        for (const d of [0, 4, 3]) await tapCmd('room.chord', a => a.d === d); assert(!U.room.done[2], 'I V IV: not the four of pop');
        await tapCmd('room.chord.clear', a => a.i === 2); await tapCmd('room.chord', a => a.d === 5); await tapCmd('room.chord', a => a.d === 3);
        assert(U.room.done[2] && U.room.step === 3, 'I V vi IV, and on by itself');
        await tapCmd('room.chords.play', () => true, 2); await tapCmd('room.chords.play', () => true, 4); // (and stopped)
        await tapCmd('room.next'); assert.strictEqual(U.room.step, 4, 'SKIP');
        await tapCmd('room.back'); assert.strictEqual(U.room.step, 3, 'BACK');
        await tapCmd('room.show', () => true, 40); assert.strictEqual(U.room.phase, 'do', 'SHOW ME, and the step still yours');
        assert(!LO.sheetDef({ kind: 'room' }).items.some(it => it.label === 'HOW IT WENT'), 'no HOW IT WENT outside FUX');
        await sheetRow('PUT THE LESSON AWAY'); assert.strictEqual(U.room.lesson, 0); H.frames(1); await tapCmd('room.lesson'); assert.strictEqual(U.room.lesson, 1, 'the lesson back');
        const lv = hit('lo.rm.leave'), hd = hit('lo.back'); assert(lv && lv.x > hd.x + 200, 'LEAVE at the header\'s right end'); tapId('lo.rm.leave'); await pass(); assert(!A.room(), 'LEAVE'); assert(H.touched.has('room.leave'));
        H.frames(1); assert(K.hits.some(h => h.cmd === 'room.open'), 'the studios again');
      });
    } finally { if (U.room.id) C.exec('room.leave'); C.exec('transport.stop'); A.setSong(JSON.stringify(start)); U.room.lesson = 1; U.room.counts = 0; H.frames(1); }
  };
  T['lo-res: STUDIOS: CUBES by a finger: the point as bars, WRAP, the chord walk, the density, a chip\'s ticks'] = async () => {
    const { A, tapCmd, find, inRoom } = roomTools(() => 'lo.rm');
    await inRoom('cubes', async () => {
      assert(find(h => h.id === 'lo.rm.pos') && find(h => h.id === 'lo.rm.posZ'), 'the point: X, Y and Z as bars');
      await C.exec('room.step', { k: 2 }); await tapCmd('op.value', a => a.key === 'wrapX'); assert(U.room.done[2], 'X wrapped');
      // (step 4 is the LFO bent, its shapes the places: by a finger, the shapes are its buttons)
      await C.exec('room.step', { k: 4 }); assert(find(h => /^lo\.rm\.lfo\.at\d+$/.test(h.id) && h.w >= LO.MIN && h.h >= LO.MIN), 'the LFO\'s shapes, finger-sized');
      // (as it comes, unscrolled: the cube and its nine shapes whole in view, the step's words under them; and the words
      // the surface's: a tap, not a click)
      U.lo.scr['lo.rm'] = { y: 0, v: 0 }; H.frames(2);
      { const form = hit('lo.rm'), inView = h => h.y >= form.y - 0.5 && h.y + h.h <= form.y + form.h + 0.5, shapes = K.hits.filter(h => /^lo\.rm\.lfo\.at\d+$/.test(h.id));
        assert(shapes.length === 9 && shapes.every(inView) && inView(hit('lo.rm.lfo.xy')), 'the cube and its nine shapes in view with no scroll: ' + JSON.stringify(shapes.map(h => [h.y, h.h])) + ' in ' + JSON.stringify([form.y, form.h]));
        const said = H.texts.map(t => t.s).join(' '); assert(/\bTap another shape\b/.test(said) && !/\b[Cc]lick/.test(said), 'the words say tap: ' + said.slice(0, 300)); }
      await C.exec('room.step', { k: 5 }); for (const mv of ['R', 'L', 'UP']) await tapCmd('chord.walk', a => a.move === mv); assert(U.room.done[5], 'a walk of four');
      await C.exec('room.step', { k: 6 }); for (let i = 0; i < 4; ++i) await tapCmd('rhythm.density', a => a.d === 1); assert(U.room.done[6], 'swept');
      await C.exec('room.step', { k: 7 }); await tapCmd('chip.add'); await tapCmd('chip.set', a => a.v[1] === 42); assert(U.room.done[7], 'the chip steps the point');
    });
  };
  T['lo-res: STUDIOS: TAPE by a finger: the tape drawn, REVERSE, two cuts tapped on the tape and a piece taken out, a loop tapped'] = async () => {
    const { A, tapCmd, find, inRoom } = roomTools(() => 'lo.rm');
    let t = 100; A.tape.useClock(() => t);
    try {
      await inRoom('tape', async () => {
        assert(find(h => h.cmd === 'tape.play') && A.tape.state().playing, 'the tape going round, its PLAY');
        await C.exec('room.step', { k: 1 }); assert(find(h => h.id === 'lo.tape.speed' && h.h >= 20), 'SPEED, a finger-sized bar');
        await C.exec('room.step', { k: 3 }); await tapCmd('tape.reverse'); assert(A.tape.state().rev, 'REVERSE'); t += 1.5; A.roomTick(); assert(U.room.done[3], 'backwards, held');
        await C.exec('room.step', { k: 4 }); const tape = find(h => h.id === 'lo.tape.tap0'); assert(tape, 'the tape, to tap');
        for (const f of [0.3, 0.6]) { const h = find(q => q.id === 'lo.tape.tap0'); tap(h.x + h.w * f, h.y + h.h / 2); }
        assert.strictEqual(A.tape.strip(0).cuts.length, 2, 'two cuts tapped'); await tapCmd('tape.out', a => a.i === 1); A.roomTick(); assert(U.room.done[4], 'the piece between taken out');
        await C.exec('room.step', { k: 6 }); { const h = find(q => q.id === 'lo.tape.tap0'); tap(h.x + h.w * 0.2, h.y + h.h / 2); } A.roomTick(); assert(U.room.done[6], 'a loop from where the tape was tapped');
      });
    } finally { A.tape.useClock(null); A.tape.stop(); }
  };
  T['lo-res: STUDIOS: MIX\'s one fader, FORM\'s blocks, EAR\'s choices, a part of GENRES on its grid, FUX\'s grid and a rack\'s knobs, each by a finger'] = async () => {
    const { A, find, tapCmd, sheetRow, pass, inRoom } = roomTools(() => 'lo.rm');
    await inRoom('mix', async () => {
      assert.strictEqual(U.room.phase, 'do'); assert(!K.hits.some(h => h.cmd === 'room.mix.start' || h.cmd === 'room.try'), 'no START, no MY TURN');
      const f = find(h => h.id === 'lo.rm.fader'); assert(f && f.h >= 26, 'the one fader, a finger high'); drag(f, f.x + 10, f.y + f.h / 2, f.x + f.w * 0.82, f.y + f.h / 2); await pass(2);
      assert(M.song.tracks[0].level > 50 && H.touched.has('room.mix.set'), 'the drums brought up by a finger: ' + M.song.tracks[0].level);
      await tapCmd('room.play', () => true, 2); C.exec('transport.stop');
    });
    await inRoom('form', async () => {
      await tapCmd('room.block', a => a.name === 'VERSE'); await tapCmd('room.block', a => a.name === 'CHORUS');
      assert.deepStrictEqual(A.roomBlocks().order, ['VERSE', 'CHORUS']);
      await tapCmd('room.block.take', a => a.i === 0); assert.deepStrictEqual(A.roomBlocks().order, ['CHORUS']);
      await tapCmd('room.form.play', () => true, 2); C.exec('transport.stop');
    });
    await inRoom('ear', async () => {
      await tapCmd('room.ear.play', () => true, 40); assert.strictEqual(U.room.phase, 'do', 'START: the first question played');
      const c = A.roomEar().c; await tapCmd('room.ear.pick', a => a.i === c, 40); assert.strictEqual(A.roomEar().right, 1, 'a pick right, by a finger');
    });
    await inRoom('genres', async () => {
      const k = A.room().lesson.findIndex(st => st.section && st.part != null); assert(k >= 0, 'a part to write');
      await C.exec('room.step', { k }); H.frames(2);
      const g = find(h => h.id === 'lo.rm.pad'); assert(g && g.h >= 26, 'the part\'s grid'); const n0 = A.roomPad().notes.length;
      tap(g.x + 4, g.y + 6); await pass(2); assert.strictEqual(U.room.phase, 'do', 'a tap on the grid is your turn'); assert.strictEqual(A.roomPad().notes.length, n0 + 1, 'and a note there');
      await tapCmd('room.play', () => true, 2); C.exec('transport.stop'); await pass(2);
      const kin = LO.sheetDef({ kind: 'room' }).items.filter(it => it.cmd === 'room.genre'); assert(kin.length > 0, 'its kin, to learn next');
      await sheetRow(kin[0].label, 40); assert.strictEqual(U.room.genre, kin[0].label, 'another genre, by a finger'); assert(H.touched.has('room.genre'));
    });
    await inRoom('fux', async () => {
      const grid = find(h => h.id === 'lo.rm.fux'); assert(grid, 'FUX\'s grid'); tap(grid.x + 3, grid.y + grid.h / 2); await pass(2);
      const g = A.fuxGrid('task'); assert(H.touched.has('course.place') && g.cp.length === 1 && g.cp[0].s === 0, 'a tap: a note in bar 1');
      const n0 = g.cp[0].n; await tapCmd('course.place', a => a.s === 0 && a.n > n0, 2); assert(A.fuxGrid('task').cp[0].n > n0, 'NOTE UP');
      await tapCmd('room.show', () => true, 2); assert(A.fuxShowing(), 'SHOW ME: the example, once round');
      await tapCmd('room.next', () => true, 20); assert.strictEqual(U.room.step, 1, 'SKIP');
    });
    await inRoom('acid-line', async () => {
      const kn = find(h => h.cmd === 'design.param'); assert(kn && kn.h >= 26, 'a knob the room chose, as a bar');
      await sheetRow('START FRESH', 40); assert(A.room() && H.touched.has('room.fresh'), 'START FRESH');
      await sheetRow('OPEN IN EDITOR'); assert(!A.room() && H.touched.has('room.edit'), 'OPEN IN EDITOR leaves with the song');
    });
  };
  // THE RACK a finger's way: its modules a list, one opened to its knobs (bars) and jacks (buttons that say where their
  // cables go); a cable patched by an output, then an input; a plugged input tapped pulls its plug
  T['lo-res: STUDIOS: a rack as a list of modules, one opened to its knobs and jacks, a cable by an output then an input'] = async () => {
    const { A, find, tapCmd, inRoom } = roomTools(() => 'lo.rm');
    await inRoom('east-coast', async () => {
      const R = () => A.rackOf(A.roomRack(), 'VOICE'), say = () => A.rackSay(A.roomRack(), 'VOICE');
      const src = R().modules.find(m => m.name !== 'KEYS' && m.jacks.some(j => j.dir === 'out')), out = src.jacks.find(j => j.dir === 'out');
      const dst = R().modules.find(m => m !== src && m.jacks.some(j => j.dir === 'in' && !j.wired)), inn = dst.jacks.find(j => j.dir === 'in' && !j.wired);
      assert(src && dst, 'a module with an output, another with a free input');
      assert(find(h => h.cmd === 'design.rackFind' && h.args.name === src.name), 'each module a row: ' + src.name);
      await tapCmd('design.rackFind', a => a.name === src.name, 1); assert.strictEqual(U.design.rackOpen, src.name, 'opened');
      if (src.knobs.length) assert(find(h => /^lo\.rk\.k\d+$/.test(h.id) && h.h >= 26), 'its knobs, bars a finger high');
      await tapCmd('design.rackTake', a => a.from === out.node && a.out === out.port, 1); assert(U.design.wire && U.design.wire.from === out.node, 'a cable taken from ' + src.name + ' ' + out.name);
      await tapCmd('design.rackFind', a => a.name === dst.name, 1); assert.strictEqual(U.design.rackOpen, dst.name, 'the other module opened, the cable still in hand');
      const n0 = say().length;
      await tapCmd('design.wire', a => a.to === inn.node && a.in === inn.port, 1);
      assert(say().length === n0 + 1 && say().includes(src.name + ' ' + out.name + ' INTO ' + dst.name + ' ' + inn.name) && !U.design.wire, 'patched by a finger: ' + say().slice(-2));
      assert(find(h => h.cmd === 'design.unwire' && h.args.to === inn.node && h.args.in === inn.port), 'the input says where its cable comes from, and pulls it');
      await tapCmd('design.unwire', a => a.to === inn.node && a.in === inn.port, 1); assert.strictEqual(say().length, n0, 'its plug pulled');
      await tapCmd('design.rackFind', a => a.name === dst.name, 1); assert.strictEqual(U.design.rackOpen, '', 'closed again');
    });
  };
  T['lo-res: DJ DECKS: a record loaded from its list, PLAY, CUE, a nudge, the PITCH and the place by a finger; SYNC; the mixer'] = async () => {
    const A = window.S88App; let t = 100; A.dj.useClock(() => t);
    const seen = f => K.hits.find(h => f(h) && h.h >= 26 && h.y >= 28 && h.y + h.h <= LO.TABY);
    const find = f => { H.frames(1); const id = 'lo.dj.' + LO.viewOf('dj'); for (let k = 0; k < 16 && !seen(f); ++k) { U.lo.scr[id] = { y: k * 28, v: 0 }; H.frames(1); } return seen(f); };
    const tapCmd = (cmd, f = () => true) => { const h = find(q => q.cmd === cmd && f(q.args || {})); assert(h, 'a control for ' + cmd + ': ' + K.hits.map(q => q.cmd || q.id).join(' ')); tap(...H.center(h)); assert(H.touched.has(cmd), cmd + ' by a finger'); };
    const slide = id => { const h = find(q => q.id === id); assert(h && h.h >= 26, 'the bar ' + id); drag(h, h.x + h.w * 0.5, h.y + h.h / 2, h.x + h.w * 0.9, h.y + h.h / 2); };
    const load = async (k, genre) => { tapCmd('lo.sheet', a => a.kind === 'djLoad' && a.i === k); row(genre); for (let i = 0; i < 400 && A.dj.deck(k).state !== 'READY'; ++i) await H.tick(1); assert.strictEqual(A.dj.deck(k).state, 'READY', 'deck ' + k + ' loaded'); H.frames(1); };
    try {
      await lores(async () => {
        LO.go('dj'); H.frames(2); assert.strictEqual(U.page, 'dj', 'HI-RES\'s DJ page'); K.lint.clear();
        assert(!K.hits.some(h => h.cmd === 'dj.play'), 'nothing on the deck: LOAD and nothing else');
        await load(0, 'HOUSE'); assert(H.touched.has('dj.load'));
        tapCmd('dj.play'); assert(A.dj.deck(0).playing, 'PLAY'); t += 2;
        tapCmd('dj.nudge', a => a.dir === 1); slide('lo.dj.pitch0'); assert(A.dj.deck(0).pitch > 0 && H.touched.has('dj.pitch'), 'the PITCH up');
        const o = find(q => q.id === 'lo.dj.over0'); tap(o.x + o.w * 0.5, o.y + o.h / 2); assert(H.touched.has('dj.seek'), 'a tap on the song moves there');
        tapCmd('dj.cue'); assert(!A.dj.deck(0).playing, 'CUE: back and stopped');
        view('dj', 'b'); await load(1, 'TECHNO'); tapCmd('dj.sync', a => a.deck === 1); assert(Math.abs(A.dj.apart().tempo) < 0.01, 'SYNC: one tempo');
        view('dj', 'mixer'); slide('lo.dj.xf'); assert(A.dj.xf() > 50 && H.touched.has('dj.xfade'), 'the crossfader over');
        slide('lo.dj.vol0'); assert(H.touched.has('dj.fader')); const low = find(q => q.id === 'lo.dj.low1'); drag(low, low.x + low.w * 0.6, low.y + low.h / 2, low.x + 1, low.y + low.h / 2);
        assert.strictEqual(A.dj.deck(1).eq.low, A.dj.EQ_MIN, 'the LOW all the way down: gone'); assert(H.touched.has('dj.eq'));
        H.frames(1); assert.deepStrictEqual([...K.lint.keys()], [], 'no lints');
      });
    } finally { A.dj.stopAll(); A.dj.set(0, { pitch: 0, eq: { low: 0 }, vol: 80 }); A.dj.set(1, { pitch: 0, eq: { low: 0 } }); A.dj.setXf(0); A.dj.useClock(null); C.exec('go.arrange'); H.frames(1); }
  };
  return T;
};
