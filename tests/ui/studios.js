// THE STUDIOS on the screen (docs/ROADMAP.md 1b; ui/os/app/studios.js): the cards' menu on DESIGN, a tool opened as a
// design of yours and put on the track, a piece opened in SCRIPT and run; and THE TAPE STUDIO's razor blade on the
// AUDIO page in both modes (a sample to tape, the cut, the splice, its angle), against the real engine's takes. What
// each tool sounds like is tests/studios.test.mjs.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, S = window.S88Schema;
  const T = {};
  T['studios: tempo tape spaces all four heads at the song clock and keeps shared designs intact'] = async () => {
    const saved=V.clone(M.song),design={...U.design},track=U.track;
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('studio.put',{t:0,name:'TAPE LOOP'});
      C.exec('insert.add',{t:1,type:'USER'});
      const tape=()=>A.inserts(M.song.tracks[0])[0];
      const old=tape().prog;
      assert.equal(A.inserts(M.song.tracks[1])[0].prog,old);
      const result=await A.splRun('insert.duration t=0 slot=0 value=16');
      assert(result.ok,result.error);
      assert.notEqual(tape().prog,old);
      assert.equal(A.tapeDuration({t:1,slot:0}),0);
      assert.equal(A.tapeDuration({t:0,slot:0}),16);
      const chip=M.song.micro[tape().prog];
      assert.equal(chip.error,undefined);
      const sr=12000;
      for (const bpm of [80,120,160]) {
        const gap=60*sr/bpm, input=new Float32Array(gap*4+10); input[0]=1;
        const out=window.S88Micro.machine(chip,sr).run(input,input,[tape().p[0],0,100,100],bpm,0,0);
        for (let head=1;head<=4;head++) {
          const ch=head%2?out.L:out.R, at=head*gap;
          assert(ch.slice(at-2,at+3).some(x=>x>.3),'head '+head+' at '+bpm);
        }
      }
      C.exec('insert.duration',{t:0,slot:0,value:6});
      assert.equal(A.tapeDuration({t:0,slot:0}),6);
      assert.equal(M.song.micro.length,2);
      C.exec('insert.duration',{t:0,slot:0,value:0});
      assert.equal(A.tapeDuration({t:0,slot:0}),0);
      V.undo();assert.equal(A.tapeDuration({t:0,slot:0}),6);
      assert.deepStrictEqual(S.validate(M.song),[]);
    } finally {V.setSong(saved);V.selectTrack(track);Object.assign(U.design,design);}
  };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const settle = async () => { for (let i = 0; i < 12; ++i) await Promise.resolve(); await H.tick(3); H.frames(1); };

  T['studios: readouts follow the active chip range and ignore cabled knobs'] = () => {
    const tool=A.STUDIOS.flatMap(c=>c.tools).find(t=>t.name==='GRAIN CLOUD');
    const graph=A.studioGraph(tool), p=A.effectEntry(graph,tool.name,tool.about);
    const values=n=>V.effectFace(p).controls.map(c=>V.faceValue(c,n,100));
    assert.deepStrictEqual(values(0),['20ms','0.5x','5ms','0ms']);
    assert.deepStrictEqual(values(100),['400ms','2x','1500ms','500ms']);
    const size=graph.nodes.find(n=>n.id==='size');
    size.p.hi=.8;size.p.curve=0;
    assert.equal(values(50)[0],'410ms');
    graph.wires.push({from:'pitch',out:0,to:'size',in:0});
    assert.equal(values(50)[0],'50');
    p.name='A DIFFERENT GRAPH';
    assert.strictEqual(V.effectFace(p),null);
  };

  T['studios: Mix comparisons follow the selected track, pad and group'] = async () => {
    const start=V.clone(M.song),track=U.track,design={...U.design},mix={...U.mix};
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('studio.put',{t:0,name:'TAPE LOOP'});
      C.exec('group.add');
      const owners=[{t:0,slot:0},{t:0,pad:2,slot:0},{g:0,slot:0}];
      for (const {slot,...owner} of owners.slice(1)) C.exec('insert.add',{...owner,type:'USER'});
      const values=()=>owners.map(a=>A.insList(M.song,a)[0].p[0]);
      owners.forEach((a,i)=>C.exec('insert.param',{...a,k:0,value:10+i}));
      H.page('mix'); U.mix.smart=false;
      for (const [i,a] of owners.entries()) {
        C.exec('mix.slot',a); H.frames(2);
        assert.equal(V.insertBadge(A.insList(M.song,a)[0]).icon,'studioTape');
        assert(H.hit('mx.compare1')); lints('Mix comparison '+i);
        H.clickId('mx.compare1'); H.frames(2);
        assert.deepStrictEqual(values(),owners.map((_,j)=>i===j?80:10+j));
        V.undo();H.frames(1);
        assert.deepStrictEqual(values(),[10,11,12]);
        H.clickId('mx.duration'); H.frames(1);
        const menu=K.menu;
        menu.set(menu.opts.findIndex(o=>o.label==='1 BAR')); K.menu=null; H.frames(2);
        assert.deepStrictEqual(owners.map(a=>A.tapeDuration(a)),owners.map((_,j)=>i===j?16:0));
        assert(!H.hit('mx.ip0')); lints('synced tape '+i);
        V.undo(); H.frames(1);
        assert.deepStrictEqual(values(),[10,11,12]);
      }
      C.exec('view.lores',{on:1}); V.lo.go('mix');
      C.exec('lo.view',{page:'mix',v:'inserts'}); C.exec('mix.slot',owners[1]); H.frames(2);
      const choice=K.hits.find(h=>h.cmd==='insert.param' && h.args?.value===20);
      assert(choice);lints('touch comparison');
      H.click(...H.center(choice));H.frames(2);
      assert.deepStrictEqual(values(),[10,20,12]);
      const clock=K.hits.find(h=>h.cmd==='insert.duration');
      assert(clock);H.click(...H.center(clock));H.frames(2);
      const beat=K.hits.find(h=>h.cmd==='insert.duration' && h.args?.value===4);
      assert(beat);H.click(...H.center(beat));H.frames(2);
      assert.deepStrictEqual(owners.map(a=>A.tapeDuration(a)),[0,4,0]);lints('touch synced tape');
      V.undo();H.frames(2);
      C.exec('insert.bypass',owners[1]);H.frames(2);
      const other=K.hits.find(h=>h.cmd==='insert.param' && h.args?.value===80);
      assert(other);H.click(...H.center(other));H.frames(1);
      assert.deepStrictEqual(values(),[10,20,12],'bypassed comparisons are disabled');
      C.exec('view.lores',{on:0}); H.page('mix');
      for (const card of A.editorStudios) for (const tool of card.tools||[]) {
        C.exec('studio.put',{t:1,name:tool.name}); H.frames(2);
        const insert=A.inserts(M.song.tracks[1])[0];
        assert.equal(V.insertBadge(insert).icon,card.icon);
        assert(H.hit('mx.compare0') && H.hit('mx.compare1'),tool.name);
        lints(tool.name);
        C.exec('studio.put',{t:1,name:tool.name});
      }
    } finally {
      C.exec('view.lores',{on:0}); V.setSong(start); V.selectTrack(track);
      Object.assign(U.design,design); Object.assign(U.mix,mix);
    }
  };

  T['studios: trying the same tool again reuses only a free unchanged design'] = async () => {
    const start=V.clone(M.song),track=U.track,design={...U.design};
    try {
      await C.exec('song.init',{},{confirmed:true});
      const put=t=>C.exec('studio.put',{name:'TAPE LOOP',t});
      const slot=t=>A.inserts(M.song.tracks[t])[0]?.prog;
      put(1);put(1);put(1);
      assert.equal(M.song.micro.length,1,'a repeated audition needs one design');
      assert.equal(slot(1),0);
      put(2);assert.equal(slot(2),1,'two tracks stay independently editable');
      put(1);put(2);
      M.song.micro[0].defaults[0]=12;
      put(1);assert.equal(slot(1),1,'leave a custom design alone');
      put(1);
      const s=V.clone(M.song);
      while(s.micro.length<64) s.micro.push({...s.micro[0],name:'OTHER '+s.micro.length});
      V.setSong(s);
      const args={name:'TAPE LOOP',t:1};
      assert(C.can('studio.put',args));
      put(1);assert.equal(slot(1),1);
      assert.equal(M.song.micro.length,64);
      assert(!C.can('studio.put',{...args,t:2}));
      V.undo();assert.equal(slot(1),undefined);
      V.redo();assert.equal(slot(1),1);
      assert.equal(M.song.micro[0].defaults[0],12);
    } finally {V.setSong(start); V.selectTrack(track); Object.assign(U.design,design);}
  };

  T['studios: THE STUDIOS on DESIGN: the cards\' menu, a tool opened as a design and put on the track, a piece opened in SCRIPT and run'] = async () => {
    const start = V.clone(M.song), tool0 = U.design.tool, src0 = U.spl.src;
    try {
      M.song.micro = []; U.design.prog = 0; U.design.sel = '';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      assert(H.hit('dz.studio'), 'THE STUDIOS on the page, with the music effects'); lints('MUSIC EFFECT DESIGN with THE STUDIOS');
      H.click(...H.center(H.hit('dz.studio'))); H.frames(1);
      const tools = A.STUDIOS.reduce((n, c) => n + c.tools.length, 0), keys = A.STUDIOS.reduce((n, c) => n + c.keys.length, 0), pieces = A.STUDIOS.reduce((n, c) => n + c.pieces.length, 0);
      assert(K.menu && K.menu.id === 'dz.studio' && K.menu.opts.length === A.splStudios.length + A.STUDIOS.length + tools + keys + pieces && keys >= 2, 'the menu: each card\'s name, its tools, its keyboards and its pieces');
      assert(K.menu.opts.some(o=>o.cmd==='spl.open' && o.args.name==='studios/acid' && o.args.preview));
      assert(K.menu.opts.filter(o => o.cmd).every(o => o.tip && o.tip.length <= 80), 'each with its tip');
      lints('the menu open');
      const menu = K.menu; menu.set(menu.opts.findIndex(o => o.label === 'TAPE LOOP')); K.menu = null; H.frames(2);
      const p = M.song.micro[0]; assert(p && p.name === 'TAPE LOOP' && !p.error && p.cost > 0 && p.graph.nodes.some(n => n.type === 'TAPE') && p.lines.length === 1, 'the TAPE LOOP is a design of the song\'s: a patch round a TAPE node, one line');
      assert.deepStrictEqual(p.knobs, ['LENGTH', 'AGAIN', 'TONE', 'MIX']); lints('the TAPE LOOP on the board');
      // every tool of every card opens, compiles, and draws within the lints; the same tool twice is named apart
      for (let card = 0; card < A.STUDIOS.length; ++card) for (let tool = 0; tool < A.STUDIOS[card].tools.length; ++tool) {
        C.exec('design.studio', { card, tool }); H.frames(2); const q = M.song.micro[M.song.micro.length - 1];
        assert(q && !q.error && q.cost > 0 && q.cost <= 400, A.STUDIOS[card].tools[tool].name + ' compiles: ' + (q && (q.error || q.cost)));
        lints(q.name + ' on the board');
      }
      assert(M.song.micro.some(q => q.name === 'TAPE LOOP 2'), 'opened again, TAPE LOOP 2');
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
      // by its name (a script's way), then USE: a USER insert at the tool's own settings
      const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); M.song.tracks[t].inserts = [];
      C.exec('design.studio', { name: 'GRAIN CLOUD' }); C.exec('design.use'); H.frames(1);
      const ins = M.song.tracks[t].inserts[0]; assert(ins && ins.type === 'USER' && M.song.micro[ins.prog].name.startsWith('GRAIN CLOUD') && JSON.stringify(ins.p) === '[55,50,10,20]', 'USE: a USER insert playing it, its knobs where the tool starts them');
      assert(!C.when('design.studio', { name: 'NO SUCH TOOL' }), 'a name that is no tool is refused');
      // a piece: its script in SCRIPT; RUN builds it
      C.exec('design.studioPiece', { card: 2, k: 0 }); await settle();
      assert(U.design.tool === 6 && /GRAIN STUDY/.test(U.spl.src), 'the GRAIN STUDY\'s script is in SCRIPT'); lints('SCRIPT with a studio\'s piece');
      const r = await A.splRun(U.spl.src); await settle();
      assert(r.ok && M.song.name === 'GRAIN STUDY' && M.song.tracks.length === 2 && M.song.micro.length === 2, 'RUN, whatever the song was: ' + (r.ok ? 'the piece' : 'line ' + r.line + ': ' + r.error));
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
    } finally { U.design.tool = tool0; U.spl.src = src0; U.design.prog = 0; U.design.sel = ''; K.menu = null; A.setSong(start); H.frames(1); }
  };

  T['studios: a card\'s keyboard from the menu: VARISPEED and GRAINS make the track play the recording chosen on SAMPLE from the keys, one undo step each'] = () => {
    const start = V.clone(M.song), tool0 = U.design.tool, sel0 = U.sample.sel;
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); U.sample.sel = 'HAND BELL';
      H.page('design'); C.exec('design.tool', { value: 2 }); H.frames(2);
      const pick = name => { H.click(...H.center(H.hit('dz.studio'))); H.frames(1); const m = K.menu, i = m.opts.findIndex(o => o.label === name && o.cmd === 'studio.keys'); assert(i >= 0, name + ' on the menu, a keyboard'); m.set(i); K.menu = null; H.frames(2); };
      const h = Doc.history.length; pick('VARISPEED');
      const p = () => M.song.tracks[t].patch, o = () => p().ops[0];
      assert(o().type === 'SAMPLE' && o().sample === 'HAND BELL' && o().keytrack === 1 && o().env.s === 100 && p().ops.slice(1).every(q => q.type === 'OFF') && Doc.history.length === h + 1, 'VARISPEED: a SAMPLE operator on the bell, following the keys, the rest off, one undo step');
      pick('GRAINS');
      assert(o().type === 'SPECTRA' && o().wave === 3 && M.KINDS.SPECTRA.models[o().wave] === 'GRAINS' && o().sample === 'HAND BELL' && Doc.history.length === h + 2, 'GRAINS: SPECTRA\'s GRAINS model on the bell, one undo step');
      lints('DESIGN after a keyboard');
      V.undo(); H.frames(1); assert(o().type === 'SAMPLE', 'undo: the varispeed keyboard again');
      // an AUDIO track is made POLY first; a group named wins over SAMPLE's
      C.exec('track.mode', { v: 3 }); C.exec('studio.keys', { name: 'VARISPEED', group: 'CHOIR AAH' }); H.frames(1);
      assert(M.song.tracks[t].mode === 0 && o().sample === 'CHOIR AAH', 'from an AUDIO track: POLY, the choir named');
      assert(!C.when('studio.keys', { name: 'NO SUCH KEYS' }) && C.whyNot('studio.keys', { name: 'NO SUCH KEYS' }) === 'No such keyboard on the cards', 'a keyboard there is not');
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
    } finally { U.design.tool = tool0; U.sample.sel = sel0; K.menu = null; A.setSong(start); H.frames(1); }
  };

  T['studios: LO-RES, the STUDIOS card of MORE: a tool tapped goes on the track as a USER insert, one undo step; a piece opens at THE CONSOLE'] = async () => {
    const start = V.clone(M.song), src0 = U.spl.src, name0 = U.spl.name; Doc.history.splice(0, Math.max(0, Doc.history.length - 100)); // (room under the history's cap)
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tap = h => { const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    // a control of the card, scrolled into sight (the card scrolls under a finger)
    const find = f => { let h = null; U.lo.scr['lo.studios'] = { y: 0, v: 0 }; for (let k = 0; k < 45 && !h; ++k) { H.frames(1); h = H.K.hits.find(q => f(q) && q.h >= 12); if (!h) U.lo.scr['lo.studios'].y += 20; } return h; };
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); M.song.tracks[t].inserts = []; // (a track with room for an insert)
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'studios' }); H.frames(2);
      // (the lessons and the studios' own pages come first: the studios' headings are further down the card, scrolled to)
      const seen = s => { U.lo.scr['lo.studios'] = { y: 0, v: 0 }; for (let k = 0; k < 45; ++k) { H.frames(1); if (H.texts.some(x => x.s === s)) return true; U.lo.scr['lo.studios'].y += 20; } return false; };
      assert(U.lo.card === 'studios' && A.STUDIOS.every(cd => seen(cd.name)), 'the card, its studios a heading each');
      const btn = find(r => r.cmd === 'studio.put' && r.args && r.args.card === 0 && r.args.tool === 0); assert(btn, 'TAPE LOOP a button');
      const n = (M.song.micro || []).length, h = Doc.history.length; tap(btn);
      const ins = A.inserts(M.song.tracks[t]);
      assert(ins.length === 1 && ins[0].type === 'USER' && M.song.micro.length === n + 1 && M.song.micro[ins[0].prog].name === 'TAPE LOOP' && Doc.history.length === h + 1, 'a tap: TAPE LOOP on the track as a USER insert, one undo step');
      const compare=find(r=>r.cmd==='insert.param' && r.args?.value===80 && r.h>=24);
      assert(compare);tap(compare);
      assert.equal(A.inserts(M.song.tracks[t])[0].p[0],80);
      V.undo();H.frames(1);assert.equal(A.inserts(M.song.tracks[t])[0].p[0],55);
      V.undo(); H.frames(1); assert(A.inserts(M.song.tracks[t]).length === 0 && (M.song.micro || []).length === n, 'undo takes it all away');
      assert(!C.when('studio.put', { name: 'NO SUCH TOOL' }) && C.whyNot('studio.put', { name: 'NO SUCH TOOL' }) === 'No such tool on the cards', 'a tool there is not');
      const pc = find(r => r.cmd === 'console.line' && r.args && r.args.value === 'open studios/tape-study'); assert(pc, 'TAPE STUDY a button');
      tap(pc); await settle();
      assert(U.lo.card === 'console' && U.spl.name === 'studios/tape-study' && (U.console.links || []).some(l => l.line === 'open run'), 'a piece: open at THE CONSOLE, RUN offered');
      assert(window.S88V.lo.parity().missing.indexOf('studio.put') < 0, 'LO-RES has a way in to it');
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); U.lo.card = ''; U.console.links = null; U.spl.src = src0; U.spl.name = name0; A.setSong(start); H.frames(1); }
  };
  T['studios: the razor blade on AUDIO, HI-RES and LO-RES: a sample to tape, CUT HERE, SPLICE THE NEXT ON, the ANGLE; by hand, an edge dragged in, a clip dropped on another'] = async () => {
    const start = V.clone(M.song), t = M.song.tracks.findIndex(x => x.mode === 0), a0 = V.clone(U.audio), sel0 = U.sample.sel;
    try {
      V.selectTrack(t); H.page('sound'); C.exec('track.mode', { v: 3 }); H.page('audio');
      M.song.tracks[t].clips = []; U.audio.clip = 0; U.audio.sel = null; U.sample.sel = 'GONG';
      assert(H.hit('au.sample') && !H.hit('au.cut'), 'SAMPLE on the page; the blade waits for a clip'); lints('AUDIO with no clip');
      assert(!C.when('audio.split', {}) && !C.when('audio.join', {}), 'nothing to cut or splice yet');
      H.click(...H.center(H.hit('au.sample'))); await settle();
      H.frames(1); assert(H.hit('au.cut') && H.hit('au.join') && H.hit('au.angle'), 'CUT HERE, SPLICE and ANGLE once there is a clip'); lints('AUDIO with the razor blade');
      const cl = () => M.song.tracks[t].clips;
      assert(cl().length === 1 && M.takes.some(x => x.id === cl()[0].media && x.name === 'GONG' && x.frames === 2 * x.rate), 'the GONG chosen on SAMPLE is a take, two seconds at its own rate, a clip on the track');
      const SRt = M.takes.find(x => x.id === cl()[0].media).rate, HALF = SRt / 2; // (a take keeps the rate it was recorded at)
      C.exec('audio.select', { from: HALF, to: HALF + 7950 }); H.frames(1); H.click(...H.center(H.hit('au.cut'))); await settle();
      assert(cl().length === 2 && cl()[0].len === HALF && cl()[1].from === HALF && cl()[1].len === 3 * HALF && cl()[1].media === cl()[0].media, 'CUT HERE: two clips of the one take, where the selection started');
      const steps = fr => fr / SRt / (60 / (M.song.bpm || 120) / 4);
      assert(Math.abs(cl()[1].at - (cl()[0].at + steps(HALF))) < 1e-9, 'the second where the first ends: nothing moved');
      lints('AUDIO with two clips');
      C.exec('audio.clip', { k: 0 }); C.exec('audio.angle', { value: 40 }); H.frames(1); H.click(...H.center(H.hit('au.join'))); await settle();
      const n = Math.round(0.04 * SRt);
      assert(cl()[0].fadeOut === n && cl()[1].fadeIn === n && Math.abs(cl()[1].at - (cl()[0].at + steps(HALF - n))) < 1e-9, 'SPLICE THE NEXT ON: butted on, 40 ms across the join');
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
      C.exec('edit.undo'); H.frames(1); assert(cl()[0].fadeOut === 0 && cl().length === 2, 'UNDO takes the splice back');
      // the blade by hand: the second clip's right edge dragged in halfway cuts it there
      M.song.sections = [Object.assign({}, M.song.sections[0], { bars: 4 })]; H.frames(2); // (a short song: the lane is eight bars, a clip wide enough to hold by an edge)
      const e = H.hit('au.e1.1'); assert(e && H.hit('au.e0.1'), 'each clip\'s two edges are handles: ' + K.hits.filter(q => /^au\.[ce]/.test(q.id)).map(q => q.id + ' ' + Math.round(q.w)).join(', ')); lints('AUDIO with its edges');
      const c1 = H.hit('au.c1'), [ex, ey] = H.center(e), want = HALF + Math.round((ex - 2 - c1.w / 2 - c1.x) / c1.w * 3 * HALF);
      H.drag(ex, ey, ex - 2 - c1.w / 2, ey); await settle();
      assert(cl().length === 3 && cl()[1].from === HALF && Math.abs(cl()[1].len - (want - HALF)) < 700 && cl()[2].from === cl()[1].from + cl()[1].len && cl()[2].from + cl()[2].len === 4 * HALF, 'an edge dragged in: the clip cut where it was let go (' + (cl()[1].from + cl()[1].len) + ', about ' + want + ')');
      // a splice by hand: the last piece moved away, then dropped on the one before it, is butted on after it
      C.exec('audio.move', { k: 2, at: 96 }); H.frames(2); const before = cl()[1].at, n2 = Math.round(0.04 * SRt);
      const a1 = H.center(H.hit('au.c1')), a2 = H.center(H.hit('au.c2')); H.drag(a2[0], a2[1], a1[0], a1[1]); await settle();
      assert(cl().length === 3 && cl()[1].fadeOut === n2 && cl()[2].fadeIn === n2 && cl()[1].at === before && Math.abs(cl()[2].at - (cl()[1].at + steps(cl()[1].len - n2))) < 1e-9, 'a clip dropped on the one before it: spliced on after it, the ANGLE across the join');
      C.exec('edit.undo'); H.frames(1); assert(cl()[2].at === 96 && cl()[2].fadeIn === 0, 'UNDO takes the dragged splice back');
      // dropped on a later one, it is the one that moves, back against it
      const b0 = H.center(H.hit('au.c0')), b2 = H.center(H.hit('au.c2')); const at2 = cl()[2].at; H.drag(b0[0], b0[1], b2[0], b2[1]); await settle();
      assert(cl()[2].at === at2 && cl()[0].fadeOut === n2 && Math.abs(cl()[0].at - (at2 - steps(cl()[0].len - n2))) < 1e-9, 'a clip dropped on a later one: it goes back against it, overlapped by the ANGLE');
      lints('AUDIO after the drags');
      // LO-RES: the same three on EDIT, SAMPLE on CLIPS
      U.lo.on = 1; H.frames(1); C.exec('lo.card', { card: 'audio' }); C.exec('lo.view', { page: 'audio', v: 'edit' }); H.frames(2);
      assert(K.hits.some(h => h.cmd === 'audio.split') && K.hits.some(h => h.cmd === 'audio.join') && K.hits.some(h => h.cmd === 'audio.angle'), 'LO-RES EDIT has CUT HERE, SPLICE and ANGLE'); lints('LO-RES AUDIO EDIT');
      C.exec('lo.view', { page: 'audio', v: 'clips' }); H.frames(2); assert(K.hits.some(h => h.cmd === 'audio.sample'), 'LO-RES CLIPS has SAMPLE'); lints('LO-RES AUDIO CLIPS');
    } finally { U.lo.on = 0; H.frames(1); V.go('notes'); U.audio = a0; U.sample.sel = sel0; A.setSong(start); H.frames(2); if (A.audioGc) A.audioGc(); }
  };
  T['studios: LOOPS and TOOLS open on HI-RES as a screen each: a surface, PLAY, LEAVE at the right; LEAVE puts your song back, OPEN IN EDITOR keeps theirs'] = async () => {
    const start = V.clone(M.song), name = start.name;
    try {
      H.page('studios'); H.frames(1);
      const tile = H.hit('st.tile.acid'); assert(tile && tile.cmd === 'studio.open', 'a tile opens the studio on this screen');
      const want = { acid: ['stu.d.0.0', 'stu.b.0'], pulse: ['stu.d.0.0'], tape: ['stu.pic'], osc: ['stu.pic'], grains: ['stu.pic'], loss: ['stu.l.main0', 'stu.capture'] };
      for (const id of Object.keys(want)) {
        await C.exec('studio.open', { name: id }); await settle();
        assert.strictEqual(A.toolStudio(), id, id + ' open'); assert.strictEqual(U.page, 'studios'); assert(!U.lo.on, 'HI-RES stays HI-RES');
        for (const h of want[id].concat(['stu.play', 'studio.leaveBtn'])) assert(H.hit(h), id + ': ' + h);
        const lv = H.hit('studio.leaveBtn'), all = K.hits.filter(h => h.y === lv.y); assert(all.every(h => h.x <= lv.x), id + ': LEAVE at the header\'s right end');
        lints(id);
        if (id !== 'loss') assert(M.song.tracks.some(t => A.inserts(t).length || (t.patterns || []).some(q => q && (q.notes || []).length || (q && q.hits || []).some(Boolean))), id + ': a song with something to hear');
        C.exec('studio.leave'); await settle();
        assert.strictEqual(A.toolStudio(), '', id + ' left'); assert.strictEqual(M.song.name, name, id + ': your song back');
      }
      // ACID: a step clicked is a hit, and OPEN IN EDITOR keeps the studio's song
      await C.exec('studio.open', { name: 'acid' }); await settle();
      const was = JSON.stringify(M.song.tracks[0]);
      const [x, y] = H.center(H.hit('stu.d.0.1')); H.down(x, y); H.up(x, y); H.frames(1);
      assert.notStrictEqual(JSON.stringify(M.song.tracks[0]), was, 'a click on a step changes the pattern');
      C.exec('studio.keep'); await settle();
      assert.strictEqual(A.toolStudio(), '', 'out of the studio'); assert.strictEqual(U.page, 'notes', 'in the editor'); assert.notStrictEqual(M.song.name, name, 'the studio\'s song kept');
      // DJ DECKS: two decks loaded, LEAVE on the header
      await C.exec('studio.open', { name: 'dj-decks' }); await settle(); assert.strictEqual(U.page, 'dj'); assert(H.hit('dj.leave'), 'LEAVE on the DJ page');
      C.exec('studio.leave'); H.frames(1); assert.strictEqual(U.page, 'studios', 'back to STUDIOS');
    } finally { if (A.toolStudio()) C.exec('studio.leave'); if (A.dj) A.dj.stopAll(); C.exec('transport.stop'); A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1); }
  };
  T['studios: all Play Studios open on HI-RES (PIXEL and MODERN) and LO-RES, pass lints, and write to the live song'] = async () => {
    const G = window.S88G, start = V.clone(M.song), look0 = G.look;
    const ids = ['solar', 'bandstand', 'garden', 'storyboard', 'pocket', 'jam', 'subway', 'duet'];
    try {
      H.page('studios'); H.frames(1);
      assert(H.hit('st.tile.daw') && H.hit('st.openDaw') && H.hit('st.buildSpl'), 'Studio Hub shows STELLATE 88 DAW tile & SDK header actions');
      lints('STUDIOS ALL hub');
      // Opening STELLATE 88 DAW launches the workstation and triggers the hardware splash when enabled
      const BS = window.S88BootScreen, savedMode = window.S88BootMode;
      try {
        BS.dawBooted = false; window.S88BootMode = 'short';
        await C.exec('studio.open', { name: 'daw' }); H.frames(1);
        assert.strictEqual(U.page, 'notes', 'STELLATE 88 DAW opens the workstation');
        assert(BS.showing() && BS.dawBooted, 'hardware boot splash moved into launching STELLATE 88 DAW studio');
        BS.replay('off'); H.frames(1);
      } finally { window.S88BootMode = savedMode; BS.replay('off'); H.frames(1); }
      H.page('studios'); H.frames(1);
      C.exec('room.tab', { tab: 'PLAY' }); H.frames(1);
      for (const id of ids) assert(H.hit('st.tile.' + id), 'PLAY tab has tile ' + id);
      lints('STUDIOS PLAY tab');
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        for (const id of ids) {
          await C.exec('studio.open', { name: id }); await settle(); H.frames(2);
          assert.strictEqual(A.toolStudio(), id, id + ' open (' + look + ')');
          assert(H.hit('stu.play') && H.hit('studio.leaveBtn'), id + ': PLAY and LEAVE present');
          lints('play:' + id + ':' + look);
          C.exec('studio.leave'); await settle(); H.frames(1);
        }
      }
      // exercise live song mutations in each Play Studio
      await C.exec('studio.open', { name: 'solar' }); await settle();
      C.exec('play.solarChord', { dir: 1 }); C.exec('play.solarOrbit', { t: 0, radius: 0.45 }); C.exec('play.solarCommit'); H.frames(1);
      assert(M.song.tracks[0].patterns[A.patternIndex(0)].notes.length > 0, 'solarCommit wrote Euclidean notes');
      C.exec('studio.leave'); await settle();
      await C.exec('studio.open', { name: 'bandstand' }); await settle();
      C.exec('play.stagePos', { t: 0, x: 0.5, y: 0.3 }); C.exec('play.stageCue', { cue: 'SWELL' }); H.frames(1);
      assert.strictEqual(M.song.tracks[0].pan, 50, 'stagePos set pan');
      C.exec('studio.leave'); await settle();
      await C.exec('studio.open', { name: 'garden' }); await settle();
      C.exec('play.gardenWeather', { preset: 'RAIN' }); C.exec('play.gardenCapture'); H.frames(1);
      assert.strictEqual(M.song.scale, 'DORIAN', 'gardenWeather set scale');
      C.exec('studio.leave'); await settle();
      await C.exec('studio.open', { name: 'storyboard' }); await settle();
      C.exec('play.storyMood', { k: 0, mood: 'BRIGHTER' }); C.exec('play.storyKeep'); H.frames(1);
      assert(M.song.sections.length >= 4, 'storyKeep ensured 4 sections');
      C.exec('studio.leave'); await settle();
      await C.exec('studio.open', { name: 'pocket' }); await settle();
      C.exec('play.pocketMode', { mode: 'PADS' }); H.frames(1); lints('play:pocket:pads');
      C.exec('play.pocketMode', { mode: 'RIBBON' }); H.frames(1); lints('play:pocket:ribbon');
      C.exec('studio.leave'); await settle();
      // HARMONIC SUBWAY chord route writing
      await C.exec('studio.open', { name: 'subway' }); await settle();
      C.exec('play.subwayLine', { line: 'JAZZ' }); C.exec('play.subwayStop', { i: 0 }); C.exec('play.subwayCommit'); H.frames(1);
      assert(M.song.progs[0].chords.length >= 4, 'subwayCommit wrote progression to song');
      lints('play:subway:commit');
      C.exec('studio.leave'); await settle();
      // CALL & RESPONSE duet partner
      await C.exec('studio.open', { name: 'duet' }); await settle();
      C.exec('play.duetNote', { deg: 0 }); C.exec('play.duetNote', { deg: 2 }); C.exec('play.duetStyle', { style: 'HARMONY' });
      C.exec('play.duetAnswer'); C.exec('play.duetKeep'); H.frames(1);
      assert(M.song.tracks[U.track].patterns[A.patternIndex(U.track)].notes.length >= 2, 'duetKeep wrote duet notes');
      lints('play:duet:keep');
      C.exec('studio.leave'); await settle();
      // Multiuser JAM ROOM op sync + presence + Bandstand live peer badges
      await C.exec('studio.open', { name: 'jam' }); await settle();
      C.exec('jam.join', { room: 'TEST-JAM', mode: 'local' }); H.frames(1);
      assert(A.jam.state.connected && H.hit('status.jam'), 'JAM live with bottom presence pill');
      const sentBefore = A.jam.state.opsSent;
      A.jam.receive({ t: 'ops', room: 'TEST-JAM', from: 'peer99', name: 'ALEX', color: 'mB', track: 1, ops: [{ op: 'set', path: ['bpm'], value: 132 }] });
      H.frames(1);
      assert.strictEqual(M.song.bpm, 132, 'remote jam op applied cleanly to local song');
      assert.strictEqual(A.jam.state.opsSent, sentBefore, 'remote op did not echo back');
      assert.strictEqual(A.jam.peersList().length, 1, 'remote peer tracked in roster');
      assert(C.can('jam.syncPlay', {}), 'jam.syncPlay available while connected');
      lints('play:jam:live');
      C.exec('studio.leave'); await settle();
      // Verify Bandstand renders live Jam peer badges without overlap
      await C.exec('studio.open', { name: 'bandstand' }); await settle(); H.frames(2);
      lints('play:bandstand:jamPeers');
      C.exec('jam.leave'); C.exec('studio.leave'); await settle();
      // 5-Lens workspace mode + Sub-Lens pills on both PIXEL and MODERN + visible SOUND MONO/POLY + VID social formats & snapshot
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false);
        C.exec('setup.workspace', { value: 'lenses' }); H.frames(1);
        assert(H.hit('page.studios') && H.hit('page.notes') && H.hit('page.sound') && H.hit('page.mix') && H.hit('page.vid') && H.hit('t.allPages'), '5-Lens bar rendered in ' + look);
        H.page('notes'); H.frames(1);
        assert(H.hit('lens.sub.notes') && H.hit('lens.sub.arrange') && H.hit('lens.sub.chords'), 'COMPOSE Sub-Lens pills visible in ' + look);
        lints('5lens:notes:' + look);
        H.page('sound'); H.frames(1);
        assert(H.hit('snd.kind') && H.hit('lens.sub.sound') && H.hit('lens.sub.mod'), 'POLY/MONO + SOUND Sub-Lens pills visible (' + look + ')');
        lints('5lens:sound:' + look);
        H.page('vid'); C.exec('vid.view', { value: 1 }); C.exec('vid.social', { format: '9:16' }); C.exec('vid.titleCard'); H.frames(2);
        assert(H.hit('vid.snapBtn'), 'SNAPSHOT PNG button visible in VID OUTPUT (' + look + ')');
        C.exec('vid.snapshot');
        lints('5lens:vid:social:' + look);
        C.exec('vid.titleCard'); C.exec('vid.social', { format: 'OFF' });
      }
      C.exec('setup.workspace', { value: 'classic' }); H.frames(1);
      // LO-RES mobile views + parity
      C.exec('view.lores', { on: 1 }); H.frames(1);
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'studios' }); C.exec('lo.view', { page: 'studios', v: 'play' }); H.frames(2);
      lints('LO-RES PLAY STUDIOS list');
      for (const id of ids) {
        C.exec('lo.view', { page: 'studios', v: id }); H.frames(2);
        lints('LO-RES play:' + id);
      }
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^(play|jam|setup|vid)\./.test(id)), [], 'LO-RES parity: all new play/jam/setup/vid commands covered');
      assert.deepStrictEqual(par.stale, [], 'LO-RES parity: no stale exclusions');
      assert.deepStrictEqual(par.nothing, [], 'LO-RES parity: no dead covers');
    } finally {
      if (A.jam && A.jam.state.connected) C.exec('jam.leave');
      C.exec('setup.workspace', { value: 'classic' });
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      if (A.toolStudio()) C.exec('studio.leave');
      C.exec('room.tab', { tab: 'ALL' });
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: SPL UI SDK (use "sdk", surface: "sdk") composes live musical, OST, and chip widgets on PIXEL, MODERN, and LO-RES'] = async () => {
    const G = window.S88G, start = V.clone(M.song), look0 = G.look;
    try {
      const man = A.sdk.manifest();
      assert(man.components.length >= 18 && man.layouts.length === 4, 'SDK exposes 18+ components and 4 layouts');
      for (const need of ['note_editor', 'fifths', 'chord_editor', 'jam_bar', 'song_form', 'synth_face', 'chip_macros', 'sound_stage', 'xy_pad', 'video']) {
        assert(V.SDK.components[need], 'V.SDK registers ' + need);
      }
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        await C.exec('room.open', { name: 'harmony-lab' }); await settle(); H.frames(2);
        assert.strictEqual(A.room()?.surface, 'sdk', 'harmony-lab opened as surface: sdk (' + look + ')');
        assert(H.hit('room.copyBtn') && H.hit('room.edit') && H.hit('room.leave'), 'SDK studio header has MAKE YOUR OWN, OPEN IN EDITOR, LEAVE');
        lints('sdk:harmony-lab:' + look);
        // switch through every tab (CHIP, SYNTH, STAGE, MIX, XY, VID) and verify zero lints
        for (let ti = 0; ti < 6; ++ti) {
          const tabHit = K.hits.find(h => h.id && h.id.endsWith('.tb' + ti));
          if (tabHit) { H.click(...H.center(tabHit)); H.frames(2); lints('sdk:harmony-lab:' + look + ':tab' + ti); }
        }
        C.exec('room.leave'); await settle(); H.frames(1);
      }
      // Mobile LO-RES auto-flattening
      C.exec('view.lores', { on: 1 }); H.frames(1);
      await C.exec('room.open', { name: 'harmony-lab' }); await settle(); H.frames(2);
      lints('sdk:harmony-lab:lores');
      C.exec('room.leave'); await settle();
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^sdk\./.test(id)), [], 'LO-RES parity: sdk.* covered');
    } finally {
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: typed drag-and-drop Studio Builder docks widgets, binds typed props, generates runnable SPL, and round-trips PIXEL/MODERN/LO-RES'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, start = V.clone(M.song), look0 = G.look;
    let savedId = '';
    try {
      assert(B && B.PALETTE.length >= 18, 'Studio Builder exposes all 18 typed SDK widgets');
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        C.exec('sdk.builder', { template: 'HARMONY' }); H.frames(2);
        assert(B.state.active && B.state.mode === 'design', 'Studio Builder opens in design mode (' + look + ')');
        assert(H.hit('sb.mode') && H.hit('sb.save') && H.hit('sb.spl') && H.hit('sb.leave'), 'Builder header actions present');
        assert(B.state.boxes.length >= 3 && B.state.gutters.length >= 2, 'Design canvas exposes selectable widget boxes and split gutters');
        lints('sdk-builder:design:' + look);
        // Toggle to TEST LIVE mode and check zero lints
        C.exec('sdk.builder.mode', { mode: 'live' }); H.frames(2);
        lints('sdk-builder:live:' + look);
        C.exec('sdk.builder.mode', { mode: 'design' }); H.frames(1);
        C.exec('sdk.builder.close'); H.frames(1);
      }
      // Docking drops, typed property binding, undo/redo, and SPL round-trip
      G.setLook('smooth', false);
      C.exec('sdk.builder', { template: 'BLANK' }); H.frames(2);
      const beforeLeaves = B.flattenLeaves().length;
      B.dockDrop('r', 'right', B.paletteOf('xy_pad').make());
      B.dockDrop('r.1', 'tab', B.paletteOf('chip_macros').make());
      B.dockDrop('r', 'top', B.paletteOf('jam_bar').make());
      H.frames(2);
      assert(B.flattenLeaves().length === beforeLeaves + 3, 'dockDrop split_h, tab, and split_v added 3 widgets');
      B.setProp('r.1.0', 'track', 2);
      const xyLeaf = B.flattenLeaves().find(l => l.node.kind === 'xy_pad');
      assert(xyLeaf, 'xy_pad leaf present');
      B.setProp(xyLeaf.path, 'x.param', 'res');
      B.setProp(xyLeaf.path, 'y.param', 'drive');
      const spl = B.toSPL();
      assert(spl.includes('use "sdk"') && spl.includes('jam_bar()') && spl.includes('xy_pad(') && spl.includes('"res"') && spl.includes('"drive"'), 'toSPL emits clean runnable SDK SPL with typed bindings');
      // Undo & Redo
      const nBeforeUndo = B.flattenLeaves().length;
      assert(B.undo() && B.redo() && B.flattenLeaves().length === nBeforeUndo, 'Undo/Redo restores layout tree');
      // Save & Launch live as a real SDK studio
      await C.exec('sdk.builder.save'); await settle(); H.frames(2);
      assert(!B.state.active && A.room()?.surface === 'sdk', 'SAVE & RUN launches generated SPL as live surface: sdk studio');
      savedId = U.room.id;
      lints('sdk-builder:saved-live');
      // Round-trip back from running SDK room via EDIT LAYOUT
      C.exec('sdk.builder', { fromRoom: 1 }); H.frames(2);
      assert(B.state.active && B.flattenLeaves().length === nBeforeUndo, 'EDIT LAYOUT imports running SDK studio tree back into builder');
      C.exec('sdk.builder.close'); H.frames(1);
      // Mobile LO-RES Studio Builder (design + live)
      C.exec('view.lores', { on: 1 }); H.frames(1);
      C.exec('sdk.builder', { template: 'CHIP' }); H.frames(2);
      lints('sdk-builder:lores:design');
      assert(B.swapLeaf(0, 1), 'LO-RES widget stack reorder swaps leaves');
      C.exec('sdk.builder.mode', { mode: 'live' }); H.frames(2);
      lints('sdk-builder:lores:live');
      C.exec('sdk.builder.close'); H.frames(1);
    } finally {
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      if (savedId && A.roomDropMine) A.roomDropMine(savedId);
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: SDK-first arrangement automation (song.automation, auto_lane) and Play Studio SDK widgets work across Arrange, Builder, PIXEL, MODERN, and LO-RES'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, auto = A.auto, start = V.clone(M.song), look0 = G.look;
    try {
      assert(auto && B && B.PALETTE.length >= 26, 'SDK & Studio Builder expose 26+ widgets including auto_lane and 6 Play instruments');
      for (const k of ['auto_lane', 'auto_lanes', 'solar_orbits', 'subway_map', 'call_response', 'rhythm_garden', 'storyboard', 'pocket_play']) {
        assert(V.SDK.components[k], 'V.SDK registers ' + k);
      }
      // Curve math & schema validation
      const lane = auto.ensureLane({ track: 1, param: 'cutoff', label: 'FILTER' }, [
        { bar: 0, val: 0.2, curve: 'linear' },
        { bar: 4, val: 0.8, curve: 'step' },
        { bar: 8, val: 0.4, curve: 'linear' },
      ]);
      assert(lane && Math.abs(auto.evalAt(lane, 2) - 0.5) < 1e-6, 'linear interpolation at bar 2 = 0.5');
      assert(Math.abs(auto.evalAt(lane, 6) - 0.8) < 1e-6, 'step curve holds 0.8 across bar 4..8');
      assert(Math.abs(auto.evalAt(lane, 8) - 0.4) < 1e-6, 'step drops to 0.4 at bar 8');
      assert.deepStrictEqual(S.validate(M.song), [], 'song with arrangement automation passes schema validation');
      // DAW ARRANGE mounts shared V.autoLane on PIXEL and MODERN
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.page('arrange');
        C.exec('auto.show', { on: 1 }); H.frames(2);
        assert(H.hit('arr.auto.rgn'), 'DAW ARRANGE mounts shared SDK auto_lane (' + look + ')');
        lints('arrange:auto:' + look);
        C.exec('auto.show', { on: 0 }); H.frames(1);
      }
      // Play Studio -> EDIT IN BUILDER (fromPlay) composes Play instrument + auto_lane + jam_bar -> valid SPL
      G.setLook('smooth', false);
      C.exec('sdk.builder', { fromPlay: 'solar' }); H.frames(2);
      assert(B.state.active && B.flattenLeaves().some(l => l.node.kind === 'solar_orbits') && B.flattenLeaves().some(l => l.node.kind === 'auto_lane'), 'fromPlay imports Play Studio + auto_lane into Studio Builder');
      const spl = B.toSPL();
      assert(spl.includes('solar_orbits()') && spl.includes('auto_lane('), 'toSPL emits solar_orbits() and auto_lane(...)');
      lints('sdk-builder:fromPlay:solar:design');
      C.exec('sdk.builder.mode', { mode: 'live' }); H.frames(2);
      lints('sdk-builder:fromPlay:solar:live');
      C.exec('sdk.builder.close'); H.frames(1);
      // Mobile LO-RES ARRANGE AUTO view + parity
      C.exec('view.lores', { on: 1 }); H.frames(1);
      C.exec('lo.tab', { tab: 'arrange' }); C.exec('lo.view', { page: 'arrange', v: 'auto' }); H.frames(2);
      lints('lores:arrange:auto');
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^auto\./.test(id)), [], 'LO-RES parity: auto.* covered');
    } finally {
      if (B && B.state.active) B.closeBuilder();
      if (auto) { auto.state.showArrange = false; auto.state.rec = false; }
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: LLM-Native SDK Pack (strict validator, self-repair card, reactive synth-drop-lab lesson, llmSpec, lossless builder, share URL, Floppy PNG)'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      // 1. Strict schema validator + fuzzy "did you mean?" diagnostics
      const bad = sdk.validateSpec({
        title: 'BROKEN',
        surface: 'sdk',
        layout: {
          kind: 'panel', title: 'P', color: 'neon',
          body: { kind: 'split_h', items: [{ kind: 'piano_roll' }, { kind: 'auto_lane', target: { track: 1, param: 'cutof' } }] },
        },
      });
      assert(!bad.ok && bad.errors.length >= 3, 'validator catches unknown color, widget, and param');
      assert(bad.errors.some(e => /note_editor/.test(e.message)), 'validator suggests note_editor for piano_roll');
      assert(bad.errors.some(e => /cutoff/.test(e.message)), 'validator suggests cutoff for cutof');
      // Self-repair inline error card renders cleanly with 0 layout lints
      G.setLook('smooth', false);
      await A.roomRun('use "sdk"\nlet room = { title: "REPAIR TEST", surface: "sdk", keep_song: true, layout: panel("BROKEN", { kind: "piano_roll" }), lesson: [] }');
      await settle(); H.frames(2);
      lints('sdk:self-repair-card');
      C.exec('room.leave'); await settle(); H.frames(1);
      // 2. Live single-page LLM spec
      const specTxt = sdk.llmSpec();
      assert(specTxt.includes('## Typed Widgets (' + sdk.manifest().components.length + ')') && specTxt.includes('## ParamTarget Helpers & Valid Params (14)') && specTxt.includes('on_chord('), 'llmSpec reflects live widgets, 14 params, and reactive hooks');
      C.exec('sdk.copySpec');
      assert.strictEqual(sdk.state.lastSpecText, specTxt, 'sdk.copySpec caches live LLM spec');
      // 3. Flagship pure-SPL reactive tutorial studio (synth-drop-lab) across PIXEL, MODERN, and LO-RES
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        await C.exec('room.open', { name: 'synth-drop-lab' }); await settle(); H.frames(2);
        assert.strictEqual(A.room()?.surface, 'sdk', 'synth-drop-lab opens as surface: sdk (' + look + ')');
        assert((A.room()?.lesson || []).length === 3, 'synth-drop-lab has 3 interactive lesson steps');
        assert(H.hit('room.lesson'), 'COACH toggle visible in header for SDK rooms with lessons');
        lints('sdk:synth-drop-lab:' + look);
        C.exec('room.leave'); await settle(); H.frames(1);
      }
      // Exercise reactive on_note + interactive lesson checks on synth-drop-lab
      G.setLook('smooth', false);
      await C.exec('room.open', { name: 'synth-drop-lab' }); await settle(); H.frames(2);
      assert(A.auto.lanes().length >= 1, 'synth-drop-lab seeded arrangement automation lane');
      assert.strictEqual(U.room.step, 0, 'starts at lesson step 0');
      const firedBefore = sdk.reactState.fired;
      sdk.playNote(1, 60, 100, 20);
      assert(sdk.reactState.fired > firedBefore, 'on_note reaction fired on live note');
      assert(sdk.evalSdkCheck({ played: true }), 'step 1 check ({played: true}) satisfied');
      assert(sdk.evalSdkCheck({ auto_points: 3 }), 'step 2 check ({auto_points: 3}) satisfied by seeded lane');
      sdk.paramSet({ track: 1, param: 'cutoff' }, 0.92);
      assert(sdk.evalSdkCheck({ param: 'cutoff', track: 1, min: 0.75 }), 'step 3 check (cutoff >= 0.75) satisfied');
      // 4. Lossless Studio Builder round-trip preserves automation, reactions, and lesson
      C.exec('sdk.builder', { fromRoom: 1 }); H.frames(2);
      assert(B.state.active && B.state.automation.length >= 1 && B.state.reactions.length >= 2 && B.state.lesson.length === 3, 'Studio Builder captures automation, reactions, and lesson from open room');
      const rtSpl = B.toSPL();
      assert(rtSpl.includes('automation: [') && rtSpl.includes('reactions: [') && rtSpl.includes('lesson: [') && rtSpl.includes('sdk_step('), 'Studio Builder toSPL round-trips automation, reactions, and lesson');
      // 5. Shareable URL + Real Drag-and-Drop Studio Floppy PNG Cartridge
      const encoded = sdk.encodeStudioUrl(rtSpl);
      assert.strictEqual(sdk.decodeStudioUrl(encoded), rtSpl, 'encodeStudioUrl / decodeStudioUrl round-trips full SPL losslessly');
      await C.exec('sdk.shareUrl');
      assert(sdk.state.lastShareUrl.includes('#studios/code/'), 'sdk.shareUrl generates #studios/code/ link');
      const pngBytes = await sdk.encodeFloppy('DROP LAB', rtSpl);
      assert(pngBytes.length > 64 && pngBytes[0] === 0x89 && pngBytes[1] === 0x50 && pngBytes[2] === 0x4E && pngBytes[3] === 0x47, 'encodeFloppy produces real PNG image bytes');
      const decoded = sdk.decodeFloppy(pngBytes);
      assert(decoded && decoded.title === 'DROP LAB' && decoded.source === rtSpl, 'decodeFloppy extracts embedded SPL cartridge losslessly');
      C.exec('sdk.builder.close'); C.exec('room.leave'); await settle(); H.frames(1);
      // Dropping the Floppy PNG launches the custom SDK studio directly
      const resDrop = await V.openFiles([{ name: 'drop-lab.studio.s88.png', bytes: pngBytes }]); await settle(); H.frames(2);
      assert(resDrop && resDrop.ok, 'V.openFiles accepted Studio Floppy PNG');
      assert.strictEqual(A.room()?.surface, 'sdk', 'Dropping Studio Floppy PNG boots the custom SDK studio live');
      assert.strictEqual(A.room()?.title, 'MY SYNTH DROP LAB', 'Dropped Floppy PNG loaded full studio title');
      lints('sdk:dropped-floppy-png');
      C.exec('room.leave'); await settle();
      // Mobile LO-RES synth-drop-lab + parity
      C.exec('view.lores', { on: 1 }); H.frames(1);
      await C.exec('room.open', { name: 'synth-drop-lab' }); await settle(); H.frames(2);
      lints('sdk:synth-drop-lab:lores');
      C.exec('room.leave'); await settle();
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^sdk\./.test(id)), [], 'LO-RES parity: all new sdk.* commands covered');
    } finally {
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: Prototyping Engine (canvas widget, Tonnetz & Pendulum studios, generative emitters, CODE+LIVE playground, PASTE & AUTO-FIX)'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      assert(sdk.manifest().components.length >= 27 && V.SDK.components.canvas, 'SDK exposes 27+ widgets including invent-anything canvas');
      assert(sdk.llmSpec().includes('canvas_view(') && sdk.llmSpec().includes('on_beat_euclid('), 'llmSpec documents canvas_view and generative beat emitters');
      // 1. Flagship pure-SPL canvas studios (tonnetz-lattice & pendulum-clock) across PIXEL, MODERN, LO-RES
      for (const id of ['tonnetz-lattice', 'pendulum-clock']) {
        for (const look of ['pixel', 'smooth']) {
          G.setLook(look, false); H.frames(1);
          await C.exec('room.open', { name: id }); await settle(); H.frames(2);
          assert.strictEqual(A.room()?.surface, 'sdk', id + ' opens as surface: sdk (' + look + ')');
          lints('sdk:' + id + ':' + look);
          C.exec('room.leave'); await settle(); H.frames(1);
        }
        C.exec('view.lores', { on: 1 }); H.frames(1);
        await C.exec('room.open', { name: id }); await settle(); H.frames(2);
        lints('sdk:' + id + ':lores');
        C.exec('room.leave'); await settle();
        C.exec('view.lores', { on: 0 }); H.frames(1);
      }
      // Exercise musical actions + generative Euclidean check
      const played0 = sdk.state.playedCount | 0;
      sdk.runAction({ do: 'chord', track: 1, notes: [60, 64, 67], vel: 96 }, 'test.tri');
      assert(sdk.state.playedCount >= played0 + 3 && sdk.state.canvasFlashes['test.tri'] > 0, 'act_chord plays 3 triad notes and records flash');
      assert(sdk.euclidAt(0, 5, 16) && !sdk.euclidAt(1, 5, 16), 'Bjorklund Euclidean rhythm generator fires on expected steps');
      // 2. Live Split-Screen CODE + LIVE Prototyping Playground (PIXEL, MODERN, LO-RES)
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        C.exec('sdk.builder', { template: 'TONNETZ', mode: 'code' }); H.frames(2);
        assert(B.state.active && B.state.mode === 'code', 'Studio Builder opens directly in CODE+LIVE playground (' + look + ')');
        assert(H.hit('sb.code.apply') && H.hit('sb.code.fix') && H.hit('sb.code.prompt') && H.hit('sb.code.paste'), 'CODE+LIVE toolbar controls present');
        assert(B.state.codeSrc.includes('canvas_view(') && B.state.codeSrc.includes('pad_tri('), 'TONNETZ template serializes cleanly to canvas_view SPL');
        lints('sdk-builder:code:' + look);
        C.exec('sdk.builder.template', { name: 'PENDULUM' }); H.frames(2);
        assert(B.state.codeSrc.includes('pendulum_arm('), 'PENDULUM template serializes pendulum_arm SPL');
        lints('sdk-builder:code:pendulum:' + look);
        C.exec('sdk.builder.close'); H.frames(1);
      }
      // 3. PASTE markdown-fenced broken LLM SPL -> detect issues -> 1-click AUTO-FIX -> 0 errors!
      G.setLook('smooth', false);
      C.exec('sdk.builder', { template: 'BLANK', mode: 'code' }); H.frames(1);
      const brokenFromLlm = [
        '```spl',
        'use "sdk"',
        'let room = {',
        '  title: "LLM DRAFT",',
        '  surface: "sdk",',
        '  keep_song: true,',
        '  layout: panel_col("DRAFT", "neon", split_h([{ kind: "piano_roll" }, auto_lane(track_knob(1, "cutof", "FILTER"))])),',
        '  lesson: []',
        '}',
        '```',
      ].join('\n');
      await C.exec('sdk.builder.paste', { src: brokenFromLlm }); await settle(); H.frames(2);
      assert.strictEqual(B.state.title, 'LLM DRAFT', 'PASTE strips markdown fences and compiles SPL');
      assert(B.state.codeIssues.length >= 3, 'validator flags unknown color, widget, and param in pasted SPL');
      C.exec('sdk.builder.prompt');
      assert(B.state.lastPrompt.includes('Validation Issues to Fix') && B.state.lastPrompt.includes('canvas_view('), 'LLM PROMPT bundles live spec, current SPL, and exact diagnostics');
      await C.exec('sdk.builder.autofix'); await settle(); H.frames(2);
      assert.strictEqual(B.state.codeIssues.length, 0, '1-click AUTO-FIX resolves all unknown widget/param/color issues to 0 errors');
      assert(B.state.codeSrc.includes('"note_editor"') && B.state.codeSrc.includes('"cutoff"') && !B.state.codeSrc.includes('"neon"'), 'AUTO-FIX patched SPL source cleanly');
      lints('sdk-builder:code:autofixed');
      // 4. Mobile LO-RES CODE mode + parity
      C.exec('view.lores', { on: 1 }); H.frames(2);
      lints('sdk-builder:lores:code');
      C.exec('sdk.builder.close'); H.frames(1);
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^sdk\./.test(id)), [], 'LO-RES parity: all new sdk.builder.* commands covered');
    } finally {
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: Stateful SPL SDK (state.vars, pad_toggle, step_grid, Game of Life, undo-safe song-writing, and 4 ported pure-SPL studios)'] = async () => {
    const G = window.S88G, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      // 1. Studio local state + {state.key} token resolution + act_set / act_toggle / act_cycle / act_all
      sdk.initVars({ scene: 'OPEN', flag: false });
      assert.strictEqual(sdk.resolveText('MODE: {state.scene}'), 'MODE: OPEN', '{state.key} resolves room state');
      sdk.runAction({ do: 'all', actions: [{ do: 'set', key: 'scene', value: 'DUB' }, { do: 'toggle', key: 'flag' }, { do: 'cycle', key: 'mode', values: ['A', 'B', 'C'] }] });
      assert.strictEqual(sdk.getVar('scene'), 'DUB', 'act_set updates studio state');
      assert.strictEqual(sdk.getVar('flag'), true, 'act_toggle flips boolean state');
      assert.strictEqual(sdk.getVar('mode'), 'B', 'act_cycle advances state value');
      // 2. Undo-safe song-writing actions (write_note, write_chord, write_auto, evolve_grid, commit_grid, clear_pat)
      const chBefore = (M.song.progs && M.song.progs[0] && M.song.progs[0].chords.length) || 0;
      sdk.runAction({ do: 'write_chord', prog: 0, degree: 4, quality: 'maj' });
      assert.strictEqual(M.song.progs[0].chords.length, chBefore + 1, 'act_write_chord appends chord to song progression');
      sdk.runAction({ do: 'write_auto', target: { track: 1, param: 'cutoff', label: 'FILTER' }, bar: 3, value: 0.85, curve: 'exp' });
      assert(A.auto.lanes().some(l => l.points.some(p => p.bar === 3 && Math.abs(p.val - 0.85) < 0.01)), 'act_write_auto writes breakpoint to song.automation');
      sdk.runAction({ do: 'clear_pat', track: 1 });
      const pat1 = () => M.song.tracks[1].patterns[A.patternIndex(1)];
      assert.strictEqual(pat1().notes.length, 0, 'act_clear_pat clears track pattern');
      sdk.runAction({ do: 'write_note', track: 1, step: 0, midi: 60, len: 2, vel: 108 });
      assert.strictEqual(pat1().notes.length, 1, 'act_write_note writes note to active pattern');
      sdk.runAction({ do: 'evolve_grid', key: 'life', rows: 4, cols: 8 });
      assert(sdk.getVar('life_gen', 0) >= 1, 'act_evolve_grid advances Game of Life generation');
      sdk.runAction({ do: 'commit_grid', key: 'life', track: 1, notes: [72, 69, 67, 64] });
      assert(pat1().notes.length > 0, 'act_commit_grid commits living cellular notes directly to song pattern');
      assert(window.S88Doc.canUndo(), 'song-writing actions record undoable document history');
      A.undo();
      assert.strictEqual(pat1().notes.length, 1, 'Ctrl+Z undo cleanly reverses act_commit_grid');
      // 3. All 4 ported & stateful pure-SPL studios across PIXEL, MODERN, and LO-RES
      for (const id of ['perform-desk', 'bandstand-live', 'pocket-canvas', 'life-sequencer']) {
        for (const look of ['pixel', 'smooth']) {
          G.setLook(look, false); H.frames(1);
          await C.exec('room.open', { name: id }); await settle(); H.frames(2);
          assert.strictEqual(A.room()?.surface, 'sdk', id + ' opens as surface: sdk (' + look + ')');
          lints('sdk:' + id + ':' + look);
          C.exec('room.leave'); await settle(); H.frames(1);
        }
        C.exec('view.lores', { on: 1 }); H.frames(1);
        await C.exec('room.open', { name: id }); await settle(); H.frames(2);
        lints('sdk:' + id + ':lores');
        C.exec('room.leave'); await settle();
        C.exec('view.lores', { on: 0 }); H.frames(1);
      }
    } finally {
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: All-in-One Instrument/FX Cartridges & Describe a Studio Live Generator (dub-cartridge, voice_patch, effect_insert, offline composer, BYOK config)'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      // 1. Validator checks invalid insert effect type and suggests closest DSP-88 insert
      const badFx = sdk.validateSpec({
        title: 'BAD FX', surface: 'sdk',
        layout: { kind: 'note_editor', track: 1 },
        effects: [{ track: 1, type: 'TAPEE', mix: 50 }],
      });
      assert(!badFx.ok && badFx.errors.some(e => /TAPE/.test(e.message)), 'validateSpec flags invalid insert type TAPEE and suggests TAPE');
      assert(sdk.llmSpec().includes('voice_patch(') && sdk.llmSpec().includes('effect_insert('), 'llmSpec documents voice_patch and effect_insert cartridges');

      // 2. Flagship DUB CARTRIDGE studio: opens cleanly on PIXEL, MODERN, LO-RES and mounts embedded voice + TAPE insert FX
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        await C.exec('room.open', { name: 'dub-cartridge' }); await settle(); H.frames(2);
        assert.strictEqual(A.room()?.surface, 'sdk', 'dub-cartridge opens as surface: sdk (' + look + ')');
        const tr1 = M.song.tracks[1];
        const ins1 = A.inserts ? A.inserts(tr1) : (tr1 && tr1.inserts) || [];
        const tapeIns = ins1.find(s => String(s && s.type || '').toUpperCase() === 'TAPE');
        assert(tapeIns && tapeIns.mix === 58, 'dub-cartridge automatically mounted TAPE insert (mix 58) onto Track 2 (' + look + ')');
        assert(Math.abs(sdk.paramGet({ track: 1, param: 'cutoff' }).value - 0.44) < 0.08, 'dub-cartridge applied voice_patch cutoff to Track 2');
        lints('sdk:dub-cartridge:' + look);
        if (look === 'smooth') {
          // Lossless Builder round-trip + Floppy PNG preserves voices & effects
          C.exec('sdk.builder', { fromRoom: 1 }); H.frames(2);
          assert(B.state.voices.length === 1 && B.state.effects.length === 1, 'Studio Builder captures voices and effects from open cartridge');
          const rt = B.toSPL();
          assert(rt.includes('voice_patch(') && rt.includes('effect_insert(') && rt.includes('"TAPE"'), 'Builder toSPL serializes voices and effects losslessly');
          const png = await sdk.encodeFloppy('DUB CART', rt);
          const dec = sdk.decodeFloppy(png);
          assert(dec && dec.source === rt, 'Floppy PNG round-trips full voiced + FX cartridge');
          C.exec('sdk.builder.close'); H.frames(1);
        } else {
          C.exec('room.leave'); await settle(); H.frames(1);
        }
      }
      C.exec('view.lores', { on: 1 }); H.frames(1);
      await C.exec('room.open', { name: 'dub-cartridge' }); await settle(); H.frames(2);
      lints('sdk:dub-cartridge:lores');
      C.exec('room.leave'); await settle();
      C.exec('view.lores', { on: 0 }); H.frames(1);

      // 3. In-app "Describe a Studio" Live Generator (offline composer + UI controls across PIXEL, MODERN, LO-RES)
      B.setLlmConfig({ endpoint: '', apiKey: '', model: '' });
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        C.exec('sdk.builder', { template: 'BLANK', mode: 'code' }); H.frames(2);
        assert(H.hit('sb.code.idea') && H.hit('sb.code.gen'), 'Describe a Studio input and GEN button present (' + look + ')');
        await C.exec('sdk.builder.generate', { idea: 'dub tonnetz with filter sweep and mixer' }); await settle(); H.frames(2);
        assert.strictEqual(B.state.codeError, '', 'generated dub tonnetz compiles with 0 syntax errors (' + look + ')');
        assert.strictEqual(B.state.codeIssues.length, 0, 'generated dub tonnetz validates with 0 SDK issues (' + look + ')');
        assert(B.state.codeSrc.includes('voice_patch(') && B.state.codeSrc.includes('effect_insert('), 'generated studio includes embedded voice_patch + effect_insert');
        assert(B.state.codeSrc.includes('pad_tri(') && B.state.codeSrc.includes('auto_lane('), 'generated studio includes requested Tonnetz + filter sweep');
        assert.strictEqual(B.state.genSource, 'offline', 'zero-key offline composer powered generation');
        lints('sdk-builder:generate:dub:' + look);
        C.exec('sdk.builder.close'); H.frames(1);
      }

      // Generate cellular Game of Life + vinyl cartridge and verify Mobile LO-RES
      C.exec('view.lores', { on: 1 }); H.frames(1);
      C.exec('sdk.builder', { template: 'BLANK', mode: 'code' }); H.frames(2);
      await C.exec('sdk.builder.generate', { idea: 'cellular game of life with vinyl lofi' }); await settle(); H.frames(2);
      assert.strictEqual(B.state.codeIssues.length, 0, 'generated Game of Life vinyl studio has 0 issues');
      assert(B.state.codeSrc.includes('step_grid(') && B.state.codeSrc.includes('"VINYL"'), 'generated Game of Life includes step_grid and VINYL insert');
      lints('sdk-builder:generate:life:lores');

      // 4. BYOK / Ollama LLM config save + status + clear
      C.exec('sdk.builder.llmConfig', { endpoint: 'http://localhost:11434/v1/chat/completions', model: 'qwen2.5-coder' });
      assert.strictEqual(B.getLlmConfig().model, 'qwen2.5-coder', 'sdk.builder.llmConfig saves endpoint & model');
      C.exec('sdk.builder.llmConfig', {});
      C.exec('sdk.builder.llmConfig', { endpoint: '', apiKey: '', model: '' });
      assert.strictEqual(B.getLlmConfig().endpoint, '', 'sdk.builder.llmConfig clears endpoint cleanly');
      C.exec('sdk.builder.close'); H.frames(1);
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^sdk\./.test(id)), [], 'LO-RES parity: sdk.builder.generate & llmConfig covered');
    } finally {
      if (B) B.setLlmConfig({ endpoint: '', apiKey: '', model: '' });
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: Rapid Prototyping v2 (gravity-arp physics/poly/scope, QWERTY & MIDI CC, REFINE, A/B/C slots, inline LLM setup, Visual Cartridge Inspector)'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      // 1. Flagship GRAVITY ARP studio: bounce_ball, euclid_poly, audio_scope, telemetry tokens, QWERTY & MIDI CC across PIXEL, MODERN, LO-RES
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        await C.exec('room.open', { name: 'gravity-arp' }); await settle(); H.frames(2);
        assert.strictEqual(A.room()?.surface, 'sdk', 'gravity-arp opens as surface: sdk (' + look + ')');
        assert(sdk.state.keyBindings.length >= 4 && sdk.state.ccBindings.length >= 2, 'gravity-arp loads QWERTY and MIDI CC bindings');
        const pBefore = sdk.state.playedCount | 0;
        assert.strictEqual(sdk.handleKey('a'), true, 'QWERTY key "a" handled by on_key binding');
        assert(sdk.state.playedCount > pBefore, 'on_key "a" fired Track 2 scale note');
        assert(sdk.resolveText('BEAT {beat} BAR {bar} NOTE {midi}').indexOf('{') < 0, 'live telemetry tokens resolve cleanly');
        // Incoming MIDI CC 74 updates Track 2 filter cutoff live!
        const firedCC = sdk.handleMidiCC(74, 118);
        assert(firedCC >= 1 && sdk.paramGet({ track: 1, param: 'cutoff' }).value > 0.85, 'MIDI CC 74 modulates Track 2 filter cutoff live');
        lints('sdk:gravity-arp:' + look);
        if (look === 'smooth') {
          // Lossless Builder round-trip preserves keys, midi_cc, bounce_ball, euclid_poly, audio_scope
          C.exec('sdk.builder', { fromRoom: 1 }); H.frames(2);
          assert(B.state.keys.length >= 4 && B.state.midi_cc.length >= 2, 'Builder captures keys and midi_cc from gravity-arp');
          const rt = B.toSPL();
          assert(rt.includes('bounce_ball(') && rt.includes('euclid_poly(') && rt.includes('audio_scope('), 'Builder serializes bounce_ball, euclid_poly, audio_scope');
          assert(rt.includes('on_key(') && rt.includes('on_cc('), 'Builder serializes on_key and on_cc losslessly');
          // Exercise Visual Cartridge Inspector (SOUND & FX tab) on PIXEL and MODERN
          B.state.insTab = 'cartridge'; H.frames(2);
          assert(H.hit('sb.car.fx') && H.hit('sb.car.hk') && H.hit('sb.car.hcc'), 'Visual Cartridge Inspector exposes FX, QWERTY, and MIDI CC controls');
          lints('sdk-builder:cartridge-inspector:smooth');
          G.setLook('pixel', false); H.frames(2);
          lints('sdk-builder:cartridge-inspector:pixel');
          B.state.insTab = 'widget';
          C.exec('sdk.builder.close'); H.frames(1);
        } else {
          C.exec('room.leave'); await settle(); H.frames(1);
        }
      }
      C.exec('view.lores', { on: 1 }); H.frames(1);
      await C.exec('room.open', { name: 'gravity-arp' }); await settle(); H.frames(2);
      lints('sdk:gravity-arp:lores');
      C.exec('room.leave'); await settle();
      C.exec('view.lores', { on: 0 }); H.frames(1);

      // 2. Iterative REFINE + A/B/C Live Prototype Slots + Inline LLM Setup Drawer
      B.setLlmConfig({ endpoint: '', apiKey: '', model: '' });
      G.setLook('smooth', false); H.frames(1);
      C.exec('sdk.builder', { template: 'TONNETZ', mode: 'code' }); H.frames(2);
      assert(H.hit('sb.code.refine') && H.hit('sb.code.slot0') && H.hit('sb.code.slot1') && H.hit('sb.code.llm'), 'REFINE, A/B/C slots, and LLM setup button present');
      const slotATitle = B.state.title;
      // Fork Slot A -> Slot B and iteratively refine Slot B without losing Slot A!
      C.exec('sdk.builder.slot', { slot: 1 }); H.frames(1);
      assert.strictEqual(B.state.slot, 1, 'switched to prototype slot B');
      await C.exec('sdk.builder.refine', { idea: 'add tape delay, mixer, and live scope' }); await settle(); H.frames(2);
      assert.strictEqual(B.state.codeIssues.length, 0, 'refined Slot B compiles with 0 SDK issues');
      assert(B.state.codeSrc.includes('effect_insert(') && B.state.codeSrc.includes('"TAPE"'), 'REFINE added TAPE insert effect');
      assert(B.state.codeSrc.includes('mixer_strip(') && B.state.codeSrc.includes('audio_scope('), 'REFINE docked mixer and audio_scope onto existing Tonnetz');
      assert(B.state.codeSrc.includes('pad_tri('), 'REFINE preserved existing Tonnetz triangles');
      // Switch back to Slot A — original Tonnetz intact!
      C.exec('sdk.builder.slot', { slot: 0 }); H.frames(1);
      assert.strictEqual(B.state.title, slotATitle, 'Slot A preserved original studio');
      assert(!B.state.codeSrc.includes('audio_scope('), 'Slot A unaffected by Slot B refinement');
      // Switch back to Slot B — refined version restored!
      C.exec('sdk.builder.slot', { slot: 1 }); H.frames(1);
      assert(B.state.codeSrc.includes('audio_scope('), 'Slot B hot-swaps back with refined audio_scope');
      // 3. Inline LLM Setup Drawer on both MODERN and PIXEL
      C.exec('sdk.builder.llmConfig', { open: 1 }); H.frames(2);
      assert(B.state.llmOpen && H.hit('sb.llm.url') && H.hit('sb.llm.model') && H.hit('sb.llm.key'), 'Inline LLM Setup drawer opens with URL/Model/Key fields');
      C.exec('sdk.builder.llmConfig', { preset: 'OLLAMA' }); H.frames(1);
      assert(B.getLlmConfig().endpoint.includes('11434'), 'OLLAMA preset populates local endpoint');
      lints('sdk-builder:llm-drawer:smooth');
      G.setLook('pixel', false); H.frames(2);
      lints('sdk-builder:llm-drawer:pixel');
      C.exec('sdk.builder.llmConfig', { preset: 'OFFLINE' });
      C.exec('sdk.builder.llmConfig', { open: 0 });
      // Mobile LO-RES parity & code mode lints
      C.exec('view.lores', { on: 1 }); H.frames(2);
      lints('sdk-builder:lores:slots-refine');
      C.exec('sdk.builder.close'); H.frames(1);
      const par = V.lo.parity();
      assert.deepStrictEqual(par.missing.filter(id => /^sdk\./.test(id)), [], 'LO-RES parity: all sdk.builder.* commands covered');
    } finally {
      if (B) B.setLlmConfig({ endpoint: '', apiKey: '', model: '' });
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  T['studios: SPL Musical Navigation Library (theory.spl fifths/semitones/P-R-L/voice_lead, live act_chord_move, chord-compass across PIXEL/MODERN/LO-RES)'] = async () => {
    const G = window.S88G, B = A.sdkBuilder, sdk = A.sdk, start = V.clone(M.song), look0 = G.look;
    try {
      // 1. Verify pure SPL theory.spl musical navigation functions in the real SPL interpreter
      const splTest = [
        'use "theory"',
        'let c = chord("C4", "MAJ")',
        'let up1 = next_semitone("C4")',
        'let dn1 = prev_semitone("C4")',
        'let f5 = next_fifth(60)',
        'let f4 = prev_fifth(f5)',
        'let walk12 = 60',
        'for i in range(12)',
        '  walk12 = next_fifth(walk12)',
        'end',
        'let fw = fifths_walk("C4", 4)',
        'let sc_up = next_scale_step("E4", "C4", "MAJOR")',
        'let sc_dn = prev_scale_step("C4", "C4", "MAJOR")',
        'let inv1 = invert(c, 1)',
        'let inv0 = invert(inv1, -1)',
        'let cm = parallel(c)',
        'let am = relative(c)',
        'let em = leading_tone(c)',
        'let g_vl = next_chord(c, "fifth")',
        'let c_back = next_chord(g_vl, "fourth")',
        'let b_ch = next_chord(c, "semitone_down")',
        'let tri = tritone_sub(c)',
        'let res = { up1: up1, dn1: dn1, f5: f5, f4: f4, walk12: walk12, fw: fw, sc_up: sc_up, sc_dn: sc_dn, inv1: inv1, inv0: inv0, cm: chord_name(cm), am: chord_name(am), em: chord_name(em), g_vl: chord_name(g_vl), c_back: chord_name(c_back), b_ch: chord_name(b_ch), tri: chord_name(tri), p_inv: chord_name(parallel(cm)), r_inv: chord_name(relative(am)), l_inv: chord_name(leading_tone(em)) }',
      ].join('\n');
      const r = await A.splRun(splTest);
      assert(r && r.ok, 'theory.spl navigation script executes cleanly: ' + (r && r.error || ''));
      const roomWrap = await A.readRoom(splTest + '\nlet room = { title: "THEORY TEST", surface: "sdk", lesson: [], data: res }');
      const env = roomWrap.data;
      assert.strictEqual(env.up1, 61, 'next_semitone("C4") == 61');
      assert.strictEqual(env.dn1, 59, 'prev_semitone("C4") == 59');
      assert.strictEqual(env.f5, 67, 'next_fifth(60) == 67 (G4)');
      assert.strictEqual(env.f4, 60, 'prev_fifth(next_fifth(60)) == 60');
      assert.strictEqual(env.walk12, 60, '12 steps around circle of fifths returns exactly to 60 (C4)');
      assert.deepStrictEqual(env.fw, [60, 67, 62, 69], 'fifths_walk("C4", 4) == [C, G, D, A]');
      assert.strictEqual(env.sc_up, 65, 'next_scale_step("E4", "C4", "MAJOR") == 65 (F4)');
      assert.strictEqual(env.sc_dn, 59, 'prev_scale_step("C4", "C4", "MAJOR") == 59 (B3)');
      assert.deepStrictEqual(env.inv1, [64, 67, 72], 'invert(C, 1) == 1st inversion');
      assert.deepStrictEqual(env.inv0, [60, 64, 67], 'invert(inv1, -1) == root position');
      assert.strictEqual(env.cm, 'Cm', 'parallel(C) == Cm');
      assert.strictEqual(env.am, 'Am', 'relative(C) == Am');
      assert.strictEqual(env.em, 'Em', 'leading_tone(C) == Em');
      assert.strictEqual(env.g_vl, 'G', 'next_chord(C, "fifth") == G');
      assert.strictEqual(env.c_back, 'C', 'next_chord(G, "fourth") == C');
      assert.strictEqual(env.b_ch, 'B', 'next_chord(C, "semitone_down") == B');
      assert.strictEqual(env.tri, 'F#', 'tritone_sub(C) == F#');
      assert.strictEqual(env.p_inv, 'C', 'P(P(C)) == C involution');
      assert.strictEqual(env.r_inv, 'C', 'R(R(C)) == C involution');
      assert.strictEqual(env.l_inv, 'C', 'L(L(C)) == C involution');

      // 2. Flagship CHORD COMPASS studio across PIXEL, MODERN, and LO-RES + live QWERTY harmony walks
      for (const look of ['pixel', 'smooth']) {
        G.setLook(look, false); H.frames(1);
        await C.exec('room.open', { name: 'chord-compass' }); await settle(); H.frames(2);
        assert.strictEqual(A.room()?.surface, 'sdk', 'chord-compass opens as surface: sdk (' + look + ')');
        assert.strictEqual(sdk.getVar('chord_name'), 'C', 'chord-compass starts on C');
        sdk.handleKey('d'); assert.strictEqual(sdk.getVar('chord_name'), 'G', 'key d walks clockwise to G (' + look + ')');
        sdk.handleKey('a'); assert.strictEqual(sdk.getVar('chord_name'), 'C', 'key a walks counter-clockwise back to C');
        sdk.handleKey('s'); assert.strictEqual(sdk.getVar('chord_name'), 'B', 'key s drops one semitone to B');
        sdk.handleKey('w'); assert.strictEqual(sdk.getVar('chord_name'), 'C', 'key w raises one semitone back to C');
        sdk.handleKey('p'); assert.strictEqual(sdk.getVar('chord_name'), 'Cm', 'key p switches to parallel Cm');
        sdk.handleKey('r'); assert.strictEqual(sdk.getVar('chord_name'), 'Eb', 'key r moves to relative major Eb');
        sdk.handleKey('l'); assert.strictEqual(sdk.getVar('chord_name'), 'Gm', 'key l performs leading-tone exchange to Gm');
        sdk.handleKey('c'); assert.strictEqual(sdk.getVar('chord_name'), 'C', 'key c resets to C major');
        lints('sdk:chord-compass:' + look);
        if (look === 'smooth') {
          C.exec('sdk.builder', { fromRoom: 1 }); H.frames(2);
          const rt = B.toSPL();
          assert(rt.includes('act_chord_move(') && rt.includes('act_chord_set('), 'Studio Builder round-trips act_chord_move and act_chord_set');
          C.exec('sdk.builder.close'); H.frames(1);
        } else {
          C.exec('room.leave'); await settle(); H.frames(1);
        }
      }
      C.exec('view.lores', { on: 1 }); H.frames(1);
      await C.exec('room.open', { name: 'chord-compass' }); await settle(); H.frames(2);
      lints('sdk:chord-compass:lores');
      C.exec('room.leave'); await settle();
      C.exec('view.lores', { on: 0 }); H.frames(1);
    } finally {
      if (B && B.state.active) B.closeBuilder();
      if (A.room && A.room()) C.exec('room.leave');
      C.exec('view.lores', { on: 0 }); G.setLook(look0 || 'pixel', false);
      A.setSong(JSON.stringify(start)); H.page('studios'); H.frames(1);
    }
  };
  return T;
};

