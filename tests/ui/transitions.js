// The transition track (2026-12-12): a section's TRANSITION picked on ARRANGE's TRANSITIONS row, kept in the song, and
// played by the engine over the section's last bars as the song plays.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C;
  const root = path.join(__dirname, '..', '..', 'ui'), S88Engine = require(path.join(root, 's88engine.js')), sr = 48000;
  const render = async (/** @type {Song} */ song, preview = null, replay = false) => { const m = await S88Engine({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
    m._s88_init(sr, 128); call('setSong', JSON.stringify(song)); call('transport', { mode: 'SONG' });
    if (preview) call('locate',{bar:0,preview});
    call('play');
    const bar = 60 / song.bpm * 4, n = Math.ceil((song.sections[0].bars + 1) * bar * sr / 128), out = new Float32Array(n * 128);
    for (let b = 0; b < n; ++b) {
      if (replay && b === 200) call('locate',{bar:0});
      m._s88_process(128); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + 128), b * 128); } return out; };
  T['transitions: a section\'s TRANSITION picked on the row, its length, NONE; kept in the song; the engine runs it over the last bars'] = async () => {
    const start = V.clone(M.song);
    try {
      H.page('arrange'); H.frames(1);
      assert(H.hit('song.tx'), 'the TRANSITIONS row');
      C.exec('section.transition', { k: 0, mode: 'SLOWDOWN' }); H.frames(1);
      assert.deepStrictEqual(M.song.sections[0].transition && M.song.sections[0].transition.mode, 'SLOWDOWN', 'the first section ends by SLOWDOWN');
      C.exec('section.txLen', { k: 0, value: 2 }); assert.strictEqual(M.song.sections[0].transition.length, '1 BAR', 'over its last bar');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      assert(H.texts.some(x => x.s === 'TRANSITIONS'), 'the row named');
      V.undo(); assert.strictEqual(M.song.sections[0].transition.length, '1 BAR', 'undo: the length as it was'); V.redo();
      // the row clicked over a section: its menu, NONE first after the heading
      const h = H.hit('song.tx'); H.click(h.x + 4, h.y + 8); H.frames(1);
      assert(H.K.menu && H.K.menu.id === 'song.txmenu', 'a click opens the menu');
      H.K.menu = null;
      // heard: the engine with and without it, from the top in SONG; they differ only in the section's last bar
      const plain = V.clone(M.song); delete plain.sections[0].transition;
      const a = await render(plain), b = await render(M.song), bar = 60 / M.song.bpm * 4 * sr, bars = M.song.sections[0].bars;
      let first = -1, last = -1; for (let i = 0; i < a.length; ++i) if (Math.abs(a[i] - b[i]) > 1e-4) { if (first < 0) first = i; last = i; }
      assert(first >= 0, 'the transition is heard');
      assert(first > (bars - 1) * bar - 0.1 * bar && first < (bars - 1) * bar + 0.05 * bar, 'it starts as the section\'s last bar does: ' + (first / bar).toFixed(2) + ' bars');
      assert(last < bars * bar + 0.05 * bar, 'and is over as the next section starts: ' + (last / bar).toFixed(2) + ' bars');
      C.exec('section.transition', { k: 0, mode: '' }); assert.strictEqual(M.song.sections[0].transition, null, 'NONE takes it away');
    } finally { V.setSong(start); H.frames(1); }
  };
  T['transitions: move, stretch either edge, undo and pin at every zoom'] = async () => {
    const saved=V.clone(M.song), u=V.U.arrange, before={...u};
    try {
      H.page('arrange');
      C.exec('section.bars',{k:0,bars:4});
      for (const [zoom,bw] of [8,16,32].entries()) {
        Object.assign(u,{zoom,scroll:0,follow:0,view:0});
        C.exec('section.transition',{k:0,mode:''});
        C.exec('section.transition',{k:0,mode:'BREATH'});
        H.frames(2);
        const move=(x,dx)=>{
          const row=H.hit('song.tx'), y=row.y+9;
          H.wait(500); H.drag(row.x+x,y,row.x+x+dx,y); H.frames(2);
          assert(!H.K.menu);
        };
        const range=()=>{
          const {first,span}=window.S88App.transitionWindow(0);
          return [first*4,span*4];
        };
        move(3.5*bw,-2*bw); assert.deepStrictEqual(range(),[4,4]);
        move(bw+1,-bw/2); assert.deepStrictEqual(range(),[2,6]);
        move(2*bw-1,bw/2); assert.deepStrictEqual(range(),[2,8]);
        V.undo(); H.frames(2); assert.deepStrictEqual(range(),[2,6]);
        assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
        V.setSong(JSON.parse(JSON.stringify(M.song)));
        Object.assign(u,{zoom,scroll:0,follow:0,view:0}); H.frames(2);
        assert.deepStrictEqual(range(),[2,6]);
        move(bw,3*bw); assert.deepStrictEqual(range(),[10,6]);
        assert.strictEqual(M.song.sections[0].transition.beat,undefined);
        C.exec('section.bars',{k:0,bars:6}); assert.deepStrictEqual(range(),[18,6]);
        C.exec('section.bars',{k:0,bars:4});
      }
    } finally { V.setSong(saved); Object.assign(u,before); H.frames(1); }
  };
  T['transitions: the SPL sequences reach the pads and the engine, with a rest on the third beat of BREATH'] = async () => {
    const song = V.clone(M.song);
    song.sections[0].bars = 2; song.sections[0].repeat = 1; song.bpm = 120;
    // Measure the transition itself, without the release tail of the master compressor.
    song.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
    delete song.sections[0].transition;
    H.page('perform'); H.frames(2);
    for (const [i,mode] of M.REMIX_MODES.entries()) {
      assert(H.hit('pf.rx'+i), mode+' pad');
      assert(C.when('remix.pad',{mode}) && C.when('section.transition',{mode,k:0}),mode);
      assert.strictEqual(C.iconOf('remix.pad',{mode}), M.TRANSITIONS[i].pad);
    }
    const dry = await render(song), bar = 2*sr, results = new Set();
    const delta = (a,b,from,to) => {
      let peak = 0;
      for(let i=from;i<to;i++) peak = Math.max(peak, Math.abs(a[i] - (b ? b[i] : 0)));
      return peak;
    };
    for (const mode of ['BRAKE','BOUNCE','BACKSPIN','VAPOUR','TRIPWIRE','RATCHET','TAKEOFF','BREATH']) {
      song.sections[0].transition = {mode,length:'1 BAR',mix:100,seed:1};
      assert.deepStrictEqual(window.S88Schema.validate(song), []);
      const wet = await render(song);
      assert(wet.every(Number.isFinite),mode);
      assert(delta(wet,dry,0,bar-256)<1e-5,mode+' waits');
      assert(delta(wet,dry,bar,2*bar)>0.001,mode+' heard');
      assert(delta(wet,dry,2*bar+1024,3*bar)<0.0001,mode+' hands back');
      results.add(require('crypto').createHash('sha256').update(wet).digest('hex'));
      if (mode === 'BREATH') {
        assert(delta(wet,dry,bar,bar*1.49)<0.0001,'two dry beats');
        assert(delta(wet,null,bar*1.52,bar*1.73)<0.0001,'one beat of silence');
        assert(delta(wet,null,bar*1.76,bar*1.99)>0.001,'pickup');
      }
    }
    assert.strictEqual(results.size,8);
  };
  T['transitions: edit the SPL score on the selected section, undo and reload it into the chip'] = async () => {
    const start = V.clone(M.song), at = H.U.arrange.at, script = {...H.U.spl}, tool = H.U.design.tool, A = window.S88App;
    const play = src => window.S88Spl.run(src, A.splHost);
    const source = name => window.S88Spl.transitionScript(JSON.parse(fs.readFileSync(path.join(root,'transitions',name+'.json'),'utf8')));
    try {
      H.page('arrange'); H.U.arrange.at = 0;
      for (const name of A.splFiles.transitions) {
        const r = await play(source(name));
        assert(r.ok, name + ': '+r.error);
        const tr = M.song.sections[0].transition;
        assert.strictEqual(tr.mode,'SPL');
        assert.strictEqual(tr.title,name.replace(/-/g,' ').toUpperCase());
        assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      }
      const src = source('breath').replace('"BREATH"','"CUT"').replace('"PICKUP"','"REST"');
      const last = V.clone(M.song.sections[0].transition);
      assert((await play(src)).ok);
      const saved = JSON.parse(JSON.stringify(M.song));
      V.undo(); assert.deepStrictEqual(M.song.sections[0].transition,last);
      V.redo(); assert.strictEqual(M.song.sections[0].transition.title,'CUT');
      for (const bad of ['NOPE','AUTO','SPLICER']) assert(!(await play(src.replace('"DRY"','"'+bad+'"'))).ok);
      assert(!(await play(src.replace('parts: 2','parts: 0'))).ok);
      assert.deepStrictEqual(M.song.sections[0].transition,saved.sections[0].transition);
      const opened = await A.splOpen('transitions/current');
      assert(opened.ok && opened.src.includes('"CUT"'));
      assert((await play(opened.src)).ok);
      assert.deepStrictEqual(M.song.sections[0].transition,saved.sections[0].transition);
      saved.sections[0].bars = 2; saved.sections[0].repeat = 1; saved.bpm = 120;
      saved.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
      const out = await render(saved);
      assert(out.subarray(2.1*sr,2.9*sr).some(x=>Math.abs(x)>0.001),'first half heard');
      assert(out.subarray(3.05*sr,3.95*sr).every(x=>Math.abs(x)<0.0001),'the edited last half is silent');
      C.exec('section.transition',{k:0,mode:'BUILD'});
      assert(!M.song.sections[0].transition.steps && !M.song.sections[0].transition.title);
    } finally { V.setSong(start); Object.assign(H.U.spl,script); H.U.design.tool = tool; H.U.arrange.at = at; H.frames(1); }
  };
  T['transitions: the SPL diagram separates the recording bar from the sliced beats'] = async () => {
    const A=window.S88App, U=H.U, original=V.clone(M.song), saved={...U.spl}, at=U.arrange.at, tool=U.design.tool;
    const transport=A.transport, events=[];
    try {
      const song=V.clone(original);
      Object.assign(song.sections[0],{bars:2,repeat:1,transition:null});
      V.setSong(song); U.arrange.at=0;
      A.transport=e=>events.push(e);
      H.page('design'); C.exec('design.tool',{value:6});
      C.exec('spl.text',{value:window.S88Spl.transitionScript(JSON.parse(fs.readFileSync(path.join(root,'transitions/splicer.json'),'utf8')))});
      H.frames(2);
      const record=H.texts.find(t=>t.s==='RECORD'), splice=H.texts.find(t=>t.s==='SPLICER' && t.y>record?.y);
      for (const row of [record,splice])
        assert(row && H.texts.some(t=>t.y===row.y && t.x>row.x && t.s==='4'),JSON.stringify(H.texts.slice(-15)));
      await A.listenTransition(true);
      assert.strictEqual(events[0].preview[0].op,'SPLICER');
      events.length=0;
      C.exec('section.bars',{k:0,bars:1}); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('Splicer needs 2 bars')),JSON.stringify(H.texts.slice(-15)));
      await A.listenTransition(true);
      assert.strictEqual(events.length,0);
      await A.listenTransition(false);
      assert.strictEqual(events.length,1,'the saved song can still play');
      H.clickId('sp.tx.extend'); H.frames(2);
      assert.strictEqual(M.song.sections[0].bars,2);
      assert(!H.hit('sp.tx.extend'));
      V.undo(); H.frames(2);
      assert(H.hit('sp.tx.extend'));
    } finally {
      A.transport=transport; V.setSong(original); Object.assign(U.spl,saved);
      U.arrange.at=at; U.design.tool=tool; H.frames(1);
    }
  };
  T['transitions: compare a computed SPL draft to the song and reopen the exact text after saving'] = async () => {
    const A = window.S88App, U = H.U, original = V.clone(M.song), saved = {...U.spl}, tool = U.design.tool, at = U.arrange.at;
    const transport = A.transport, events = [];
    const src = '# @icon rx:BREATH\n# Two quiet beats before the return.\nlet space = 1 + 1\nsection.transition k=here.section mode="SPACE" steps=[\n  {op:"DRY",parts:2}, {op:"REST",parts:space}\n]\n';
    try {
      H.page('arrange'); U.arrange.at = 0;
      A.transport = e => events.push(e);
      C.exec('section.transition',{k:0,mode:'BUILD'});
      const before = JSON.stringify(M.song), history = window.S88Doc.history.length;
      C.exec('spl.text',{value:src});
      assert(C.when('spl.listen',{draft:true}));
      await A.listenTransition(true); await A.listenTransition(false);
      assert.strictEqual(events.length,2);
      assert.deepStrictEqual(events[0].preview,[{op:'DRY',parts:2},{op:'REST',parts:2}]);
      assert.strictEqual(events[0].bar,events[1].bar);
      assert(!events[1].preview);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(window.S88Doc.history.length,history);
      assert(!A.transitionScript(window.S88Spl.parse('song.bpm value=140\n'+src)));
      const result = await A.splRun(src); assert(result.ok,result.error);
      assert.strictEqual(M.song.sections[0].transition.source,src);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.undo(); assert.strictEqual(JSON.stringify(M.song),before); V.redo();
      V.setSong(JSON.parse(JSON.stringify(M.song)));
      U.arrange.at = 0;
      assert.strictEqual((await A.splOpen('transitions/current')).src,src);
      assert.strictEqual(A.splIcon(U.spl.src),'rx:BREATH');
      C.exec('section.transition',{k:0,mode:'STUTTER'});
      assert(!M.song.sections[0].transition.source);
    } finally {
      A.transport = transport; V.setSong(original); Object.assign(U.spl,saved);
      U.design.tool = tool; U.arrange.at = at; H.frames(1);
    }
  };
  T['transitions: preview overrides the song once and a second seek in the same section restores the saved move'] = async () => {
    const song = V.clone(M.song);
    song.sections[0].bars = 2; song.sections[0].repeat = 1; song.bpm = 120;
    song.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
    const rest = [{op:'REST',parts:1}], dry = [{op:'DRY',parts:1}];
    song.sections[0].transition = {mode:'SPL',title:'LEAVE SPACE',steps:rest,length:'1 BAR',mix:100,seed:1};
    const quiet = (audio,t) => audio.subarray(t*sr+4000,(t+1)*sr).every(x=>Math.abs(x)<1e-6);
    assert(quiet(await render(song),2),'rest in song');
    assert(!quiet(await render(song,dry),2),'draft replaces rest');
    assert(quiet(await render(song,dry,true),4),'normal seek replaces queued draft');
    delete song.sections[0].transition;
    assert(quiet(await render(song,rest),2),'one-shot on an empty section');
    assert(!quiet(await render(song,[{op:'REST',parts:0}]),2),'invalid preview rejected');
  };
  T['transitions: SPL headers supply the library and the icon picker preserves the body'] = () => {
    const A = window.S88App, P = window.S88Spl, U = H.U, saved = {...U.spl}, errors = [];
    const body = 'let a = 1\n# @icon pencil\n', src = '# @title Space\n# @voice 80\n# @author Jo\n\n'+body;
    assert.deepStrictEqual(P.metadata(src),{title:'Space',author:'Jo'});
    P.metadata('# @icon piano\n# @icon pencil\n# @about\n# @title '+'x'.repeat(41), e=>errors.push(e));
    assert.strictEqual(errors.length,3);
    const items = A.splOpenItems(()=>{},'transitions').filter(i=>i.cmd==='spl.open');
    assert.strictEqual(items.length,M.TRANSITIONS.length);
    assert.strictEqual(new Set(items.map(i=>i.icon)).size,items.length,'distinct menu drawings');
    for (const move of M.TRANSITIONS) {
      const item = items.find(i=>i.label===move.name);
      assert(item,move.name);
      assert.strictEqual(item.icon,move.icon);
      assert.strictEqual(item.tip,move.tip);
      for (const size of [12,24]) assert(window.S88G.iconSizes(item.icon).includes(size),move.name);
      for (const size of [16,32]) assert(window.S88G.iconSizes(move.pad).includes(size),move.name);
    }
    try {
      C.exec('spl.text',{value:src});
      assert(!C.when('spl.icon',{name:'unknown-art'}));
      for (const name of ['piano','rx:BREATH','']) {
        C.exec('spl.icon',{name});
        assert.strictEqual(U.spl.src,(name?'# @icon '+name+'\n':'')+src);
        assert.strictEqual(A.splIcon(U.spl.src),name||null);
      }
    } finally { Object.assign(U.spl,saved); }
  };
  return T;
};
