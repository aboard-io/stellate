// MOTION and SOLID, VID's animation programs (docs/STELLATE88.md 43.33, 43.34): a scene made by commands alone (as a
// script makes it); its frames change over time; on the air a channel's CLIP source plays the slot the scene draws
// into, in time with the song; the views draw with their lints holding; a drag on the stage is a key;
// the pictures written in SPL run from an empty machine and move.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, MA = A.motion, MO = window.S88Motion, vid = A.vid;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x; };
  const fresh = k => { C.exec('motion.scene', { value: k }); if (MA.scene(M.song)) C.exec('motion.remove'); C.exec('motion.new', {}); return MA.scene(M.song); };

  T['motion: a scene from commands alone: shapes, keys at the cursor, tweens, a path; its frames change over time; undo takes a step back'] = async () => {
    const sc0 = fresh(0); assert(sc0 && sc0.shapes.length === 0 && sc0.bars === 2, 'an empty scene of two bars');
    assert.strictEqual(C.exec('motion.key', {}), false, 'no shape, no key');
    C.exec('motion.add', { kind: 'TEXT', text: 'Tonight', y: 60, col: 5 }); C.exec('motion.add', { kind: 'BOX', w: 40, h: 20, x: 40, y: 150 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes.map(s => s.kind), ['TEXT', 'BOX']); assert.strictEqual(sc.shapes[0].text, 'Tonight', 'editable captions preserve typed case'); assert.strictEqual(MA.sel(M.song), 1, 'the new shape is picked');
    C.exec('motion.at', { value: 16 }); C.exec('motion.key', { x: 280 }); C.exec('motion.ease', { value: MO.EASES.indexOf('BOTH') });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[1].keys.map(k => [k.t, k.x, k.y]), [[0, 40, 150], [16, 280, 150]]); assert.strictEqual(sc.shapes[1].keys[1].ease, 'BOTH');
    C.exec('motion.at', { value: 8 }); assert.strictEqual(MA.poseNow(M.song).x, 160, 'half way at the cursor');
    C.exec('motion.pose', { key: 'r', value: 45 }); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 3, 'a number set between two keys is a key');
    C.exec('motion.keyDel'); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 2);
    C.exec('motion.keyGo', { d: 1 }); assert.strictEqual(MA.at(M.song), 16); C.exec('motion.keyGo', { d: -1 }); assert.strictEqual(MA.at(M.song), 0);
    const f = t => hash(MA.render(M.song, 0, t).px); assert.notStrictEqual(f(0), f(8)); assert.notStrictEqual(f(8), f(16));
    // a path: the first one drawn is a move along it
    C.exec('motion.pick', { value: 0 }); C.exec('motion.path', { pts: [[40, 40], [280, 40], [280, 160]] }); C.exec('motion.set', { key: 'follow', value: 1 });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[0].keys.map(k => [k.t, k.p]), [[0, 0], [32, 1000]]); assert.strictEqual(sc.shapes[0].follow, 1);
    C.exec('motion.set', { key: 'pitch', value: 3 }); assert.strictEqual(MA.scene(M.song).shapes[0].pitch, 'PATH'); C.exec('motion.wait'); assert.strictEqual(MA.scene(M.song).shapes[0].keys[0].wait, 1);
    C.exec('motion.track', { value: 1 }); assert.strictEqual(MA.scene(M.song).track, 0); C.exec('motion.bars', { value: 4 }); C.exec('motion.loop'); C.exec('motion.bg', { value: 17 });
    sc = MA.scene(M.song); assert.deepStrictEqual([sc.bars, sc.loop, sc.bg], [4, 0, 17]);
    C.exec('motion.raise', { d: 1 }); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX', 'TEXT']); C.exec('motion.del'); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX']);
    V.undo(); assert.strictEqual(MA.scene(M.song).shapes.length, 2, 'undone');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song is as its schema says');
    assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove'); assert(!MA.scene(M.song));
  };

  T['motion: SOLID by commands: solids on the same stage and timeline, a spin, the camera and the lights; frames change; polygons are priced against the frame'] = async () => {
    fresh(1);
    C.exec('solid.add', { kind: 'TEAPOT', w: 150, col: 60 }); C.exec('solid.spin', { turns: 1, tip: 20 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[0].keys.map(k => [k.t, k.rx, k.ry]), [[0, 20, 0], [32, 20, 360]]);
    C.exec('motion.set', { key: 'shade', value: 1 }); C.exec('motion.set', { key: 'n', value: 10 }); C.exec('solid.cam', { key: 'pitch', value: 15 }); C.exec('solid.light', { n: 1, key: 'level', value: 40 }); C.exec('solid.amb', { value: 10 });
    sc = MA.scene(M.song); assert.deepStrictEqual([sc.shapes[0].shade, sc.shapes[0].n, sc.cam.pitch, sc.lights[1].level, sc.amb], ['SMOOTH', 10, 15, 40, 10]);
    const a = MA.render(M.song, 1, 0), b = MA.render(M.song, 1, 8); assert(a.tris > 50 && a.pixels > 2000, 'a teapot: ' + a.tris + ' triangles'); assert.notStrictEqual(hash(a.px), hash(b.px), 'it spins');
    C.exec('motion.at', { value: 4 }); const cost = MA.cost(M.song); assert(cost && cost.cost > a.tris * 160 && cost.rate === 30 && cost.bytes > 64000, 'priced: ' + JSON.stringify(cost));
    C.exec('motion.set', { key: 'w', value: 640 }); C.exec('motion.pose', { key: 'z', value: -200 }); C.exec('motion.set', { key: 'n', value: 24 });
    C.exec('solid.add', { kind: 'LETTER', text: 's88' }); C.exec('motion.pose', { key: 'ry', value: 30 }); assert.strictEqual(MA.scene(M.song).shapes[1].text, 'S88');
    assert.strictEqual(C.exec('motion.add', { kind: 'CUBE' }), false, 'MOTION adds flat shapes, SOLID solids'); assert.strictEqual(MA.scene(M.song).shapes.length, 2);
    // the camera keyed (43.34): a key at the start, one at a bar with the camera round and a light moved; between them it tweens; the last key taken away leaves the camera where it was
    assert.strictEqual(C.exec('solid.camEase', { value: 1 }), false, 'no camera keys yet');
    C.exec('motion.at', { value: 0 }); C.exec('solid.camKey'); C.exec('motion.at', { value: 16 }); C.exec('solid.cam', { key: 'yaw', value: 90 }); C.exec('solid.light', { n: 0, key: 'az', value: 60 });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.camKeys.map(k => [k.t, k.yaw, k.az0]), [[0, 0, -40], [16, 90, 60]]); assert.strictEqual(sc.cam.yaw, 0, 'the scene\'s own camera is as it was');
    C.exec('motion.at', { value: 8 }); assert.strictEqual(C.bind('solid.cam', { key: 'yaw' }).get(), 45, 'half way round at the cursor'); C.exec('solid.camEase', { value: MO.EASES.indexOf('STEP') }); assert.strictEqual(MA.camAt(M.song).yaw, 0, 'a STEP holds');
    assert.notStrictEqual(hash(MA.render(M.song, 1, 4).px), hash(MA.render(M.song, 1, 20).px), 'the camera moved');
    C.exec('motion.at', { value: 16 }); C.exec('solid.camKeyDel'); C.exec('motion.at', { value: 0 }); C.exec('solid.camKeyDel'); sc = MA.scene(M.song); assert(!sc.camKeys && sc.cam.yaw === 0, 'the camera\'s keys gone, the camera as it was at the cursor');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []); assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove');
  };

  T['motion: on the air: a channel plays the slot the scene draws into; the chip is sent the scene and its time, draws it as the screen does, and the picture changes'] = async () => {
    fresh(0); C.exec('motion.add', { kind: 'BOX', w: 60, h: 60, x: 60, col: 2 }); C.exec('motion.at', { value: 32 }); C.exec('motion.key', { x: 260 }); C.exec('motion.at', { value: 0 });
    C.exec('motion.air', { ch: 0 }); const sc = MA.scene(M.song), c = vid.chan(M.song, 0);
    assert.deepStrictEqual([c.gen, c.clip, c.fader], ['CLIP', sc.slot, 255]); assert.deepStrictEqual(MA.onAir(M.song, sc), [0]);
    const l0 = vid.liveScene(M.song, sc.slot); assert(l0 && l0.list.length > 20 && l0.clip.pal.length === 256 && l0.t === 0, 'a scene list for the slot, and a clip under it for its palette');
    assert.strictEqual(vid.liveScene(M.song, sc.slot).list, l0.list, 'the same list while nothing changes'); assert.strictEqual(vid.liveScene(M.song, (sc.slot + 1) % 8), null);
    assert.strictEqual(MA.render(M.song, 0, 0).px[100 * 320 + 60], 2); C.exec('motion.at', { value: 32 }); const l1 = vid.liveScene(M.song, sc.slot); assert.strictEqual(l1.list, l0.list); assert.strictEqual(l1.t, 32 * 256, 'stopped: the cursor\'s time');
    if (vid.ready()) {
      const X = window.S88Vse; H.page('vid'); C.exec('vid.view', { value: 0 }); for (let i = 1; i < 4; ++i) C.exec('vid.mute', { ch: i }); H.frames(3); vid.step(2); const p0 = vid.checksum();
      const d = X.sceneDraw(sc.slot, l1.t), js = MA.render(M.song, 0, 32); assert(d && d.cost === js.cost && hash(d.px) === hash(js.px), 'the chip draws the scene as the screen does, pixel for pixel: ' + (d && d.cost) + ' / ' + js.cost);
      assert(X.stats().cost >= js.cost, 'the scene\'s cost is in the frame\'s');
      C.exec('motion.at', { value: 0 }); H.frames(2); vid.step(2); assert.notStrictEqual(vid.checksum(), p0, 'the chip\'s picture moved with the scene');
      for (let i = 1; i < 4; ++i) if (vid.chan(M.song, i).mute) C.exec('vid.mute', { ch: i });
    }
    C.exec('motion.remove'); assert.strictEqual(vid.liveScene(M.song, sc.slot), null);
  };
  // (Paul: "tons of call stacks messed up when I move sliders on the 3d tool": every bar of both views, both tabs, dragged
  // end to end and back; then every other VID view's, and PAINT's under each of its panels)
  // (LO-RES: the two views as rows, with a scene of every kind of shape, scrolled through at every size)
  T['motion: cartridge text follows keys, palette and cartridge changes without consuming a sprite slot'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    await vid.load();
    const chip=await window.S88Vse.independent(), cart=vid.cartIn(), disk=vid.diskIn();
    chip.start(30,0);
    try {
      vid.setCart(true); vid.setDisk(true);
      const base={...M.song,video:vid.defVideo()};
      const src='motion.new bars=2 palette=[[1,0,0,2],[2,15,15,15]]\nmotion.bg value=1\n'+
        'motion.add kind="TEXT" font="SCRIPT" text="Late Show" h=24 col=2\n'+
        'motion.at value=16\nmotion.key x=90 y=73 r=35 s=56\nmotion.air ch=0';
      const draft=await MA.draft(src,base,0); assert(draft.result.ok,draft.result.error);
      const song=draft.song, sc=MA.scene(song,0);
      assert.strictEqual(sc.shapes[0].text,'Late Show');
      const narrow={...sc.shapes[0],text:'W'.repeat(24),fit:24};
      const mask=MA.typeOptions(song,sc).mask(narrow);
      assert.strictEqual(mask.w,24);
      assert(mask.bytes.slice(1024).some((v,i)=>v && i%24===23),'the end of a fitted line still has ink');
      const tight={...sc,shapes:[narrow]}, song2=V.clone(song);
      Object.assign(MA.scene(song2,0),tight);
      assert(chip.scene(sc.slot,vid.liveScene(song2,sc.slot).list));
      assert.deepStrictEqual(chip.sceneDraw(sc.slot,0).px,MA.render(song2,0,0).px);
      assert.strictEqual(vid.clips(song).filter(Boolean).length,1);
      const encoded=vid.liveScene(song,sc.slot).list;
      assert(chip.scene(sc.slot,encoded));
      for (const t of [0,3.25,8,16]) {
        const f=MA.render(song,0,t), live=chip.sceneDraw(sc.slot,t*256);
        assert.strictEqual(hash(live.px),hash(f.px)); assert.strictEqual(live.cost,f.cost);
        assert(f.px.includes(2) && new Set(f.px).size>2,'antialiased edges');
      }
      const full=hash(MA.render(song,0,0).px);
      vid.setCart(false);
      assert.deepStrictEqual(vid.cartMissing(song),['SCRIPT']);
      const fallback=await MA.draft(src.replace('SCRIPT','SANS'),base,0);
      assert.strictEqual(hash(MA.render(song,0,0).px),hash(MA.render(fallback.song,0,0).px));
      assert.notStrictEqual(hash(MA.render(song,0,0).px),full);
      vid.setCart(true);
      assert.strictEqual(hash(MA.render(song,0,0).px),full);
      const block=await MA.draft(src.replace('SCRIPT','BLOCK'),base,0);
      vid.setDisk(false); assert(vid.diskMissing(block.song).includes('BLOCK'));
      const bad=encoded.slice(); bad[bad.length-1]=255;
      assert(!MO.decode(bad) && !chip.scene(sc.slot,bad),'invalid coverage refused');
      assert(!(await MA.draft(src.replace('SCRIPT','NOTAFONT'),base,0)).result.ok);
    } finally { vid.setCart(cart); vid.setDisk(disk); }
  };
  T['motion: broadcast type keeps the counters open and reaches the chip as one polygon per letter'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    const chip=await window.S88Vse.independent();
    chip.start(30,0);
    for (const face of [1,2]) {
      const extra = '&"()=_;#%ÁÉÍÓÚÝĆŃŚŹÀÈÌÒÙÂÊÎÔÛÄËÏÖÜŸÃÑÕČĎĚŇŘŠŤŽÅŮÇŞ';
      const outline = text => MO.local(MO.defShape('TEXT',{text,face,h:24}));
      assert.deepStrictEqual(outline('“Été” — Zoë'),outline('"E\u0301TÉ" - ZOË'));
      assert.deepStrictEqual(outline('★'),outline('?'));
      for (const text of MO.GLYPHS + extra) {
        const sc=MO.defScene(), sh=MO.defShape('TEXT',{text,face,h:24});
        sc.shapes.push(sh);
        assert.strictEqual(MO.local(sh).length,1,text);
        if (extra.includes(text)) assert.notDeepStrictEqual(outline(text),outline('?'),text);
        assert(chip.scene(0,MO.encode(sc)));
        const f=chip.sceneDraw(0,0);
        assert(f && f.px.some(Boolean),text);
        assert.strictEqual(hash(f.px),hash(MO.render(sc,0).px),text);
        if (text==='8') {
          for (const y of [95,105]) assert.strictEqual(f.px[y*320+160],0);
          assert(f.px[100*320+160]);
        }
      }
    }
  };
  T['motion: cartridge captions and both title lines fold accents before the chip counts letters'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    const chip=await window.S88Vse.independent();
    chip.start(30,0);
    const mask = s => chip.type(0,18,s).mask;
    assert.deepStrictEqual(mask('ÉTÉ “Zoë” — São ★'),mask('ETE "Zoe" - Sao ?'));
    const title = (a,b,n) => {
      chip.start(30,0);
      chip.title(a,b,n,128,0);
      assert(chip.tick());
      return hash(chip.rgba(true));
    };
    const normal=title('ETE','Zoe',2);
    assert.strictEqual(title('E\u0301TÉ','Zoë',3),normal);
    assert.notStrictEqual(title('ETE','Zoe',3),normal);
    assert.notStrictEqual(title('ETE','',2),normal);
  };
  T['motion: broadcast lower third keys over a moving picture and leaves the background alone'] = async () => {
    const before=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      C.exec('motion.scene',{value:0});
      Doc.dispatch(vid.ops(M.song,0,'blend','ADD'));
      Doc.dispatch(vid.ops(M.song,0,'mute',1));
      const start=JSON.stringify(M.song);
      const frame=()=>{vid.restart();vid.step(1);return vid.rgba().slice();};
      const smooth=frame();
      Doc.dispatch(vid.masterOps(M.song,'aa','OFF'));
      const bg=frame(), {src}=await A.splOpen('pictures/tv-lower-third');
      const r=await A.splRun(src); assert(r.ok,r.error);
      C.exec('motion.at',{value:24});
      const title=frame(), mask=MA.render(M.song,0,24).px;
      let visible=0;
      for (let i=0;i<mask.length;i++) {
        if (mask[i]) {visible++;continue;}
        for(let j=0;j<3;j++) assert.strictEqual(title[i*4+j],bg[i*4+j],'transparent pixel '+i);
      }
      assert(visible>8500 && visible<14000);
      assert.notStrictEqual(hash(title),hash(bg));
      Doc.dispatch(vid.masterOps(M.song,'aa','LOW'));
      const filtered=frame();
      for (let i=0;i<mask.length;i++) {
        if (mask[i] || mask[i-320] || mask[i+320] || mask[i-1] || mask[i+1]) continue;
        for (let j=0;j<3;j++) assert.strictEqual(filtered[i*4+j],smooth[i*4+j],'outside the antialias filter at '+i);
      }
      Doc.undo(); Doc.undo(); Doc.undo(); assert.strictEqual(JSON.stringify(M.song),start);
    } finally { V.setSong(before); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };

  T['motion: gallery loops fit the chip, match their SPL preview and leave the song alone'] = async () => {
    const before=V.clone(M.song), saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      const chip=await window.S88Vse.independent();
      chip.start(30,0);
      await C.exec('song.init',{}, {confirmed:true});
      const song=JSON.stringify(M.song), files=A.splFiles.pictures.filter(n=>A.splMetadata['pictures/'+n]?.gallery);
      assert(files.length>=16 && files.includes('pendulum'));
      const items=A.splOpenItems(()=>{},'pictures').filter(i=>i.args?.preview);
      assert.deepStrictEqual(items.map(i=>i.args.name),A.pictureLoops());
      const failures=[], images=new Set();
      for (const file of files) {
        const {src}=await A.splOpen('pictures/'+file);
        const draft=await MA.draft(src,M.song,0);
        const {result,song:s}=draft;
        if (!result.ok) { failures.push(file+' line '+result.line+' '+result.error);continue; }
        const sc=MA.scene(s,0), frames=Array.from({length:16},(_,i)=>MA.render(s,0,i*MO.len(sc)/16));
        assert(draft.widgets.length>=2 && sc.loop && sc.shapes.length<=MO.MAX_SHAPES,file);
        assert.deepStrictEqual(MA.onAir(s,sc),[0]);
        assert.deepStrictEqual(window.S88Schema.validate(s),[]);
        assert(frames.every(f=>f.cost<MA.budget(s)),file+' costs '+Math.max(...frames.map(f=>f.cost)));
        const broadcast=file.startsWith('tv-');
        const motion=broadcast ? Array.from({length:10},(_,i)=>MA.render(s,0,i)) : frames;
        assert(new Set(motion.map(f=>hash(f.px))).size>=4,file+' should move');
        if (broadcast) {
          assert(sc.shapes.some(sh=>sh.kind==='TEXT' && sh.face===2),file+' has a headline');
          assert.strictEqual(vid.chan(s,0).blend,'KEY');
          assert(sc.shapes.some(sh=>sh.kind==='TEXT' && sh.face>=7),file+' uses a cartridge face');
          if (file==='tv-news') {
            const top=frames.slice(4,13).map(f=>hash(f.px.subarray(0,70*320)));
            assert.strictEqual(new Set(top).size,9,'globe keeps rotating');
            const band=frames.slice(4,13).map(f=>hash(f.px.subarray(95*320,122*320)));
            assert.strictEqual(new Set(band).size,1,'news headline stays still');
            const stopped=await MA.draft(src,M.song,0,{spin:0});
            assert.strictEqual(hash(MA.render(stopped.song,0,16).px),hash(MA.render(stopped.song,0,48).px));
          } else assert.strictEqual(hash(frames[4].px),hash(frames[12].px),file+' holds for two bars');
          assert.deepStrictEqual(frames[0].px,MA.render(s,0,64).px);
        }
        for (const edge of ['low','high']) {
          const values=Object.fromEntries(draft.widgets.map(o=>[o.key,
            o.kind==='field' ? (edge==='low' ? '' : 'W'.repeat(o.limit)) : o.kind==='steps' ? o.value.map(()=>edge==='low'?0:1) : o[edge]]));
          const extreme=await MA.draft(src,M.song,0,values);
          assert(extreme.result.ok,file+' '+edge+' '+extreme.result.error);
          assert.deepStrictEqual(Object.fromEntries(extreme.widgets.map(o=>[o.key,o.value])),values,file+' '+edge);
          for (const t of [0,8,16,24]) assert(MA.render(extreme.song,0,t).cost<MA.budget(s),file+' '+edge+' exceeds its frame budget');
        }
        const live=vid.liveScene(s,sc.slot);
        assert(chip.scene(sc.slot,live.list));
        const step=MO.len(sc)/16;
        for (const j of [0,3,8,13,15]) {
          const f=chip.sceneDraw(sc.slot,j*step*256);
          assert(f && hash(f.px)===hash(frames[j].px) && f.cost===frames[j].cost,file+' frame '+j);
        }
        const draw=await A.loopStill('pictures/'+file,new Map());
        for (const j of [3,11,15]) {
          assert(draw && hash(draw(j*step).px)===hash(frames[j].px),file+' gallery step '+j);
          assert.strictEqual(hash(draw(j*step+MO.len(sc)).px),hash(frames[j].px),file+' next cycle');
        }
        if (file==='80-cassette') {
          assert.strictEqual(frames[0].px[0],1,'a blank palette frame leaves the background visible');
          const ink=new Uint8Array(64000); ink[0]=7;
          const painted=window.S88Ops.applyAll(s,A.paint.putOps(s,sc.slot,0,ink));
          assert.strictEqual(MA.render(painted,0,0).px[0],7,'a painted first frame is the backdrop');
          assert.strictEqual(vid.liveScene(painted,sc.slot).list[4],1);
        }
        images.add(hash(frames[broadcast?4:0].px));
      }
      assert.deepStrictEqual(failures,[]);
      assert.strictEqual(images.size,files.length);
      await C.exec('spl.open',items[0].args);
      assert(A.pictureDraft()?.playing,'a menu selection starts the loop');
      assert.strictEqual(JSON.stringify(M.song),song);
    } finally { V.setSong(before); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  // the pictures written in SPL (ui/spl/pictures): each run from an empty machine through the app's host, as RUN runs it
  for (const [file, what, solid] of [['title', 'a moving title', false], ['solid', 'a spinning solid', true], ['chart', 'a business chart that builds up', true], ['pulse','a square path with a custom palette',false]])
    T['motion: ' + what + ' in SPL (ui/spl/pictures/' + file + '.spl), from an empty machine: it runs, a channel plays it, its frames change over time within the frame budget'] = async () => {
      const fs = require('fs'), path = require('path'), start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const src = fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'spl', 'pictures', file + '.spl'), 'utf8');
        const draft=await MA.draft(src,M.song,MA.ui().scene);
        assert(draft.result.ok,draft.result.error);
        const r = await window.S88Spl.run(src,A.splHost);
        assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error);
        const sc = MA.scenes(M.song).find(Boolean); assert(sc && sc.shapes.length >= 3, 'a scene with its shapes');
        assert.strictEqual(sc.shapes.some(sh => MO.isSolid(sh.kind)), solid); assert.deepStrictEqual(MA.onAir(M.song, sc), [0], 'on channel 1');
        const k = MA.scenes(M.song).indexOf(sc), fr = Array.from({length:8},(_,i)=>MA.render(M.song,k,i*MO.len(sc)/8));
        assert.deepStrictEqual(MA.scene(draft.song,k),sc);
        if (file==='pulse') {
          const colours = MA.palOf(draft.song,sc);
          assert.deepStrictEqual(colours.slice(1,5),[0x113,0x348,0x6ed,0xf84]);
          assert.deepStrictEqual(colours,MA.palOf(M.song,sc));
          assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
        }
        H.page('vid'); await vid.load(); await H.tick(3); assert(vid.ready());
        H.frames(3); vid.step(2);
        for (const t of [0,4,12,19,28]) {
          const chip=window.S88Vse.sceneDraw(sc.slot,t*256), preview=MA.render(draft.song,k,t);
          assert(chip && chip.cost===preview.cost && hash(chip.px)===hash(preview.px),file+' step '+t+' chip '+chip?.cost+' preview '+preview.cost);
        }
        assert.strictEqual(new Set(fr.map(f => hash(f.px))).size, fr.length, 'eight frames over the two bars, each its own');
        for (const f of fr) assert(f.pixels > 0 && f.cost < MA.budget(M.song), 'a frame costs ' + f.cost + ' cycles of ' + MA.budget(M.song));
        if (solid) assert(Math.max(...fr.map(f => f.tris)) > 100, 'polygons drawn: ' + fr.map(f => f.tris));
        // and the source: the slot's frame at the cursor, another when the cursor moves
        C.exec('motion.scene', { value: k }); C.exec('motion.at', { value: 0 }); const l0 = vid.liveScene(M.song, sc.slot); C.exec('motion.at', { value: 12 }); const l1 = vid.liveScene(M.song, sc.slot);
        assert(l0 && l1 && l0.t === 0 && l1.t === 12 * 256, 'the chip is given the time the cursor is at');
      } finally { A.setSong(start); H.frames(1); }
    };
  return T;
};
