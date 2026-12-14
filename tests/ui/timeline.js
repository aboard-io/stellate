// Sequence selection, preview, placement and edits on the song ruler.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, vid = window.S88App.vid;
  T['timeline: layer names and editors follow entrances through wipes and clear in gaps'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, saved={...H.U.spl}, tool=H.U.design.tool;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11});
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.capture',{ch:2,name:'LAST LIGHT'});
      C.exec('vid.place',{ch:3,bar:1,generator:0});
      C.exec('vid.cueWords',{ch:3,bar:2,value:'NEWS'});
      C.exec('vid.cueAdd',{ch:3,bar:3,do:'WIPE OUT',wipe:1});
      C.exec('vid.place',{ch:3,bar:5,generator:1});
      C.exec('vid.cueAdd',{ch:3,bar:6,do:'CUT OUT'});
      const cues=vid.cues(M.song), exit=cues.find(q=>q.ch===3 && q.do==='WIPE OUT');
      C.exec('vid.cueBeats',{k:cues.indexOf(exit),value:2});
      const before=V.clone(M.song), history=window.S88Doc.history.length;
      const seek=step=>{ vid.ui().cue=-1; C.exec('vid.scrub',{step}); H.frames(2); };
      assert.strictEqual(vid.entranceAt(M.song,0,0),-1);
      for (const [step,name] of [[0,null],[16,'BLUE HOUR'],[32,'BLUE HOUR'],[55,'BLUE HOUR'],
          [56,null],[80,'LAST LIGHT'],[96,null],[89,'LAST LIGHT']]) {
        seek(step);
        const k=vid.entranceAt(M.song,3,step);
        assert.strictEqual(V.sequenceScene(3,k)?.label??null,name);
        if (name) assert(H.hit('vid.tl.edit3').tip.includes(name));
        else { assert(!H.hit('vid.tl.edit3')); assert(!H.hit('vid.tl.edit')); }
      }
      C.exec('vid.sel',{ch:0}); H.U.spl.src=''; H.frames(1);
      H.clickId('vid.tl.edit3'); await H.tick(4);
      assert.strictEqual(H.U.spl.name,'scenes/2');
      assert.strictEqual(vid.ui().sel,3);
      assert.strictEqual(vid.ui().cue,vid.entranceAt(M.song,3,89));
      assert.deepStrictEqual(M.song,before); assert.strictEqual(window.S88Doc.history.length,history);
    } finally {
      V.setSong(start); H.U.vid=ui; H.U.spl=saved; H.U.design.tool=tool; H.frames(1);
    }
  };
  T['timeline: generator thumbnails match placed scenes without changing the running chip'] = async () => {
    const A=window.S88App, start=V.clone(M.song), ui={...vid.ui()}, tool=H.U.design.tool;
    const original=H.G.rgbaCanvas, doc=window.S88Doc;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.view',{value:11}); C.exec('vid.solo',{ch:1});
      C.exec('vid.capture',{ch:0,name:'RINGS'});
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('WORDS')});
      C.exec('vid.text',{ch:0,value:'THE NEWS'});
      C.exec('vid.capture',{ch:0,name:'TITLE'});
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.place',{ch:1,bar:0,generator:2});
      const k=vid.cues(M.song).findIndex(q=>q.ch===1 && q.bar===0);
      C.exec('vid.mangle',{k,repeat:8,rate:200,mirror:1}); C.exec('vid.saveVariation',{k});
      const scenes=vid.of(M.song).generators;
      assert.deepStrictEqual(scenes.map(sc=>sc.gen),['USER','WORDS','PLASMA','PLASMA']);
      assert.strictEqual(scenes[3].variation.rate,200);
      assert.strictEqual(scenes[3].variation.mirror,1);
      for (const wide of [0,1]) {
        C.exec('vid.wide',{value:wide}); C.exec('vid.fps',{value:wide});
        const checksums=new Set();
        for (const [generator,scene] of vid.of(M.song).generators.entries()) {
          C.exec('vid.place',{ch:1,bar:0,generator});
          C.exec('vid.scrub',{step:4}); vid.step(4);
          assert.strictEqual(vid.cues(M.song)[k].generator,generator);
          checksums.add(vid.checksum());
          const before=vid.rgba(), history=doc.history.length;
          const frame=await vid.generatorStill(M.song,scene);
          assert.strictEqual(frame.w,wide?384:320);
          assert(Buffer.from(frame.rgba).equals(before),scene.name+' '+frame.w);
          assert(Buffer.from(vid.rgba()).equals(before));
          assert.strictEqual(doc.history.length,history);
        }
        assert.strictEqual(checksums.size,4);
      }
      let draws=0;
      H.G.rgbaCanvas=(w,h)=>({canvas:{width:w,height:h},put(bytes){this.bytes=bytes;draws++;}});
      const preview=V.sceneItems(vid.previewScenes(M.song));
      const place=V.lo.sheetDef({kind:'placePicture',args:{ch:2,bar:7}}).items;
      const tile=list=>list.find(o=>o.args?.generator===2).thumbnail();
      tile(preview); await H.tick(2);
      const first=tile(preview);
      assert.strictEqual(first.bytes.length,64*40*4);
      assert(new Set(first.bytes).size>10);
      assert.strictEqual(tile(place),first); assert.strictEqual(draws,1);
    } finally {
      H.G.rgbaCanvas=original; V.setSong(start); H.U.vid=ui; H.U.design.tool=tool; H.frames(1);
    }
  };
  T['timeline: scene thumbnails share pixels across preview and placement and follow edits and undo'] = async () => {
    const start=V.clone(M.song), A=window.S88App, ui={...vid.ui()}, paint={...A.paint.ui()}, ma=A.motion;
    const original=H.G.rgbaCanvas, motion={...ma.ui()}, doc=window.S88Doc;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('paint.new',{}); const slot=A.paint.ui().slot;
      const fill=fg=>C.exec('paint.stroke',{tool:'SOLIDBOX',fg,pts:[[0,0],[319,199]]});
      fill(2);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1});
      C.exec('solid.add',{kind:'CUBE'});
      const cube=ma.scene(M.song,0).slot;
      let draws=0;
      H.G.rgbaCanvas=(w,h)=>({canvas:{width:w,height:h},put(bytes){this.bytes=Array.from(bytes);draws++;}});
      const before=JSON.stringify(M.song), history=doc.history.length;
      const preview=V.sceneItems(vid.previewScenes(M.song));
      const place=V.lo.sheetDef({kind:'placePicture',args:{ch:2,bar:7}}).items;
      const item=(list,id)=>list.find(it=>it.args?.slot===id);
      assert.strictEqual(draws,0);
      assert(!item(place,-1).thumbnail);
      assert.deepStrictEqual(item(place,cube).args,{ch:2,bar:7,slot:cube});
      const rgb=()=>item(preview,slot).thumbnail().bytes.slice(0,3);
      assert.deepStrictEqual(rgb(),[255,0,0]);
      assert.deepStrictEqual(item(place,slot).thumbnail().bytes.slice(0,3),rgb());
      assert.strictEqual(draws,1);
      const pose=item(preview,cube).thumbnail().bytes;
      assert.strictEqual(item(place,cube).thumbnail().bytes,pose);
      assert.strictEqual(draws,2);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(doc.history.length,history);
      C.exec('motion.bg',{value:2});
      assert.notDeepStrictEqual(item(place,cube).thumbnail().bytes,pose);
      doc.undo(); assert.deepStrictEqual(item(place,cube).thumbnail().bytes,pose);
      fill(3); assert.notDeepStrictEqual(rgb(),[255,0,0]);
      doc.undo(); assert.deepStrictEqual(rgb(),[255,0,0]);
    } finally {
      H.G.rgbaCanvas=original; V.setSong(start); H.U.vid=ui;
      Object.assign(A.paint.ui(),paint); Object.assign(ma.ui(),motion); H.frames(1);
    }
  };
  T['timeline: start a scene on the ruler and try saved pictures beyond the first six'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      const sequence=()=>{
        C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
        C.exec('vid.sel',{ch:1}); C.exec('vid.scrub',{step:48}); vid.ui().cue=-1; H.frames(2);
      };
      sequence();
      for(const [key,label] of Object.entries({TIMELINE:'SEQUENCE',CHANNELS:'MIX',SOLID:'3D',SOURCE:'GENERATOR SETTINGS',BLOCKS:'BROADCAST PLAYLIST'}))
        assert.strictEqual(C.tipOf('vid.view',{value:vid.VIEWS.indexOf(key)}),'Show '+label);
      H.clickId('vid.tl.new0'); H.frames(2);
      assert.strictEqual(vid.VIEWS[vid.ui().view],'PAINT');
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:2,pts:[[10,10],[42,80]]});
      const slot=A.paint.ui().slot;
      for(let i=0;i<7;i++) C.exec('vid.capture',{ch:1,name:'STILL '+i});
      sequence();
      const before=V.clone(M.song), n=window.S88Doc.history.length;
      assert.deepStrictEqual(vid.previewScenes(M.song,7),vid.previewScenes(M.song).slice(0,7));
      H.clickId('vid.tl.try0'); H.frames(2);
      assert.deepStrictEqual(vid.loopPreview().scene,{slot,target:{ch:1,bar:3}});
      H.clickId('vid.try.close'); H.frames(2);
      H.clickId('vid.tl.all'); H.frames(1);
      const menu=H.K.menu, last=menu.opts.findIndex(o=>o.args?.generator===6);
      assert(last>=6); H.K.menu=null; menu.set(last); H.frames(2);
      assert.deepStrictEqual(vid.loopPreview().scene,{generator:6,target:{ch:1,bar:3}});
      assert.deepStrictEqual(M.song,before); assert.strictEqual(window.S88Doc.history.length,n);
      H.clickId('vid.try.place'); H.frames(2);
      assert(vid.cues(M.song).some(q=>q.ch===1 && q.bar===3 && q.generator===6));
      V.undo(); H.frames(2); assert.deepStrictEqual(M.song,before);
    } finally {
      vid.stopPreview(); V.setSong(start); H.U.vid=ui; Object.assign(A.paint.ui(),paint); H.frames(1);
    }
  };
  T['timeline: try the current artwork at the proposed cut before placing it'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()}, motion={...A.motion.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      for (const kind of ['PAINT','MOTION','3D']) {
        C.exec('vid.view',{value:11}); C.exec('vid.sel',{ch:1}); vid.ui().cue=-1;
        C.exec('vid.scrub',{step:48}); H.frames(2);
        H.clickId(kind==='PAINT'?'vid.tl.place':'vid.scenes'); H.frames(1);
        const menu=H.K.menu, i=menu.opts.findIndex(o=>o.label==='NEW '+kind);
        assert(i>=0); H.K.menu=null; menu.set(i); H.frames(2);
        assert.strictEqual(vid.previewStep(),undefined,'the editor clock is independent');
        if (kind==='PAINT') C.exec('paint.stroke',{tool:'SOLIDBOX',fg:2,pts:[[10,10],[42,80]]});
        else {
          assert(V.editorPreview(kind).disabled);
          if (kind==='MOTION') C.exec('motion.add',{kind:'BOX'});
          else C.exec('solid.add',{kind:'CUBE'});
        }
        H.frames(2);
        const slot=kind==='PAINT'?A.paint.ui().slot:A.motion.scene(M.song).slot;
        const before=V.clone(M.song), n=window.S88Doc.history.length;
        H.clickId('vid.tryEditor'); H.frames(2);
        const preview=vid.loopPreview().scene;
        assert.deepStrictEqual(preview,{slot,target:{ch:1,bar:3}});
        preview.target.ch=2; preview.target.bar=6;
        H.frames(2); H.clickId('vid.try.edit'); H.frames(2);
        H.clickId('vid.tryEditor'); H.frames(2);
        assert.deepStrictEqual(vid.loopPreview().scene,{slot,target:{ch:2,bar:6}});
        assert.deepStrictEqual(M.song,before); assert.strictEqual(window.S88Doc.history.length,n);
        H.clickId('vid.try.place'); H.frames(2);
        assert(vid.cues(M.song).some(q=>q.ch===2 && q.bar===6 && q.slot===slot));
        V.undo(); H.frames(2); assert.deepStrictEqual(M.song,before);
      }
    } finally {
      vid.stopPreview(); V.setSong(start); H.U.vid=ui;
      Object.assign(A.paint.ui(),paint); Object.assign(A.motion.ui(),motion); H.frames(1);
    }
  };
  T['timeline: scene menu creates an independent scene and opens its editor'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      for (const [label,editor] of [['NEW PAINT','PAINT'],['NEW 3D','SOLID'],['NEW MOTION','MOTION']]) {
        C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); H.frames(2);
        H.clickId('vid.scenes'); H.frames(1);
        const menu=H.K.menu, i=menu.opts.findIndex(o=>o.label===label);
        assert(i>=0); H.K.menu=null; menu.set(i); H.frames(2);
        assert.strictEqual(vid.VIEWS[vid.ui().view],editor);
        assert.strictEqual(vid.cues(M.song).length,0);
        const before=JSON.stringify(M.song);
        C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); H.frames(2);
        assert(!H.hit('vid.view.'+vid.VIEWS.indexOf(editor)));
        H.clickId('vid.scenes'); H.frames(1);
        const resume=H.K.menu, j=resume.opts.findIndex(o=>o.cmd==='vid.view' && o.args.value===vid.VIEWS.indexOf(editor));
        assert(j>=0); H.K.menu=null; resume.set(j); H.frames(2);
        assert.strictEqual(vid.VIEWS[vid.ui().view],editor);
        assert.strictEqual(JSON.stringify(M.song),before);
      }
    } finally { V.setSong(start); H.U.vid=ui; H.frames(1); }
  };
  T['timeline: the ruler seeks generators, bypasses feedback and keeps the live envelope'] = async () => {
    const before=V.clone(M.song), ui={...vid.ui()}, X=window.S88Vse;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true});
      H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('PLASMA')});
      C.exec('vid.solo',{ch:0});
      C.exec('song.bpm',{value:120});
      for (const fps of [30,25]) {
        C.exec('vid.fps',{value:fps===25?1:0});
        vid.restart(); vid.step(fps+1);
        const second=vid.checksum(), cost=vid.meter().cost;
        const seek=step=>{ C.exec('vid.scrub',{step}); vid.step(4); return vid.checksum(); };
        assert.strictEqual(seek(8),second,'one second at '+fps+' fps');
        assert.notStrictEqual(seek(17),second);
        C.exec('vid.trails',{value:242}); C.exec('vid.echo',{value:8});
        assert.strictEqual(seek(8),second,'backwards through feedback');
        assert.strictEqual(vid.meter().cost,cost);
        vid.step(6); assert.strictEqual(vid.checksum(),second,'ruler holds');
        H.frames(2); H.clickId('vid.tl.resume'); vid.step(3);
        assert.strictEqual(vid.previewStep(),undefined);
        assert(vid.meter().cost>cost,'feedback restored');
        C.exec('vid.trails',{value:0}); C.exec('vid.echo',{value:0});
      }
      C.exec('vid.env',{ch:0}); C.exec('vid.a',{ch:0,value:4}); C.exec('vid.r',{ch:0,value:4});
      C.exec('vid.scrub',{step:8}); vid.step(3);
      assert.strictEqual(vid.opacity(0),0,'scrubbing cannot invent a note');
      vid.noteOn(0,60,120); vid.step(1); const attack=vid.opacity(0); vid.step(3);
      assert(attack>0 && vid.opacity(0)>attack,'attack continues while the picture is paused');
      X.noteOff(0,60); vid.step(6); assert.strictEqual(vid.opacity(0),0);
    } finally { delete vid.ui().scrub; Object.assign(vid.ui(),ui); V.setSong(before); vid.restart(); }
  };
  T['timeline: save an inherited generator across old wipes and titles, reuse and reopen'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('BARS')});
      C.exec('vid.preset',{ch:0,k:1}); C.exec('vid.solo',{ch:0});
      C.exec('vid.cueAdd',{ch:0,bar:1,do:'WIPE OUT',wipe:0});
      C.exec('vid.cueWords',{ch:0,bar:2,value:'NEWS'});
      C.exec('vid.cueAdd',{ch:0,bar:3,do:'WIPE IN',wipe:5});
      C.exec('vid.cueSoft',{k:2,value:12}); C.exec('vid.cueRev',{k:2});
      const steps=[0,15,16,18,20,32,47,48,50,52,60];
      const seek=step=>{C.exec('vid.scrub',{step}); vid.step(4); return vid.checksum();};
      const old=V.clone(M.song.video), expected=steps.map(seek);
      assert(new Set(expected).size>=4);
      vid.ui().sel=0; vid.ui().cue=-1; H.frames(2); H.clickId('vid.tl.capture'); H.frames(2);
      assert.strictEqual(vid.of(M.song).generators[0].name,'BARS');
      assert.deepStrictEqual(steps.map(seek),expected);
      assert.deepStrictEqual(M.song.video.channels,old.channels);
      assert.deepStrictEqual(vid.cues(M.song).map(q=>q.do),['CUT IN','WIPE OUT','WORDS','WIPE IN']);
      V.undo(); assert.deepStrictEqual(M.song.video,old);
      const result=await window.S88Spl.run('vid.capture ch=0 name="Test signal"',window.S88App.splHost);
      assert(result.ok,result.error);
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('GLOBE')});
      assert.deepStrictEqual(steps.map(seek),expected);
      C.exec('vid.place',{ch:0,bar:4,generator:0});
      assert.strictEqual(seek(64),expected[0]);
      C.exec('vid.place',{ch:0,bar:5,slot:-1});
      assert.notStrictEqual(seek(80),expected[0]);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('SIGNAL'))); H.frames(2);
      assert.strictEqual(vid.of(M.song).generators[0].name,'TEST SIGNAL');
      assert.deepStrictEqual(steps.map(seek),expected);
      C.exec('vid.place',{ch:0,bar:3,slot:-1});
      assert.strictEqual(vid.pictureAt(M.song,0,52).gen,'GLOBE');
      assert.strictEqual(vid.cues(M.song)[3].do,'WIPE IN');
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('WORDS')});
      C.exec('vid.capture',{ch:0});
      C.exec('vid.place',{ch:2,bar:3,generator:1});
      assert.strictEqual(vid.pictureAt(M.song,2,48).gen,'WORDS');
      assert.strictEqual(vid.textOf(M.song,0,true,52,vid.pictureAt(M.song,0,52)),'NEWS');
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: copy a saved generator into a layer default without changing linked scenes'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      C.exec('vid.speed',{ch:1,value:123});
      C.exec('vid.knob',{ch:1,j:0,value:3});
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.place',{ch:2,bar:2,generator:0});
      C.exec('vid.place',{ch:2,bar:4,slot:-1});
      C.exec('vid.fader',{ch:2,value:137});
      const before=V.clone(M.song.video), saved=before.generators[0];
      const choices=vid.sceneChoices(M.song,2);
      assert.deepStrictEqual(choices,V.lo.sheetDef({kind:'videoScenes',i:2}).items.map(({on,thumbnail,...choice})=>choice));
      assert.strictEqual(choices[0].hint,'COPY PLASMA');
      assert.deepStrictEqual(choices[0].args,{ch:2,generator:0});
      for (const args of [{},{slot:0,generator:0},{generator:-1},{generator:1}]) {
        C.exec('vid.layer',{ch:2,...args});
        assert.deepStrictEqual(M.song.video,before);
      }
      C.exec(choices[0].cmd,choices[0].args);
      const copy=vid.chan(M.song,2);
      assert.strictEqual(copy.gen,'PLASMA');
      assert.strictEqual(copy.speed,123);
      assert.deepStrictEqual(copy.k,saved.k);
      assert.strictEqual(copy.name,undefined);
      assert.strictEqual(copy.blend,before.channels[2].blend);
      assert.strictEqual(copy.fader,137);
      assert.deepStrictEqual(vid.cues(M.song),before.cues);
      V.undo(); assert.deepStrictEqual(M.song.video,before);
      const result=await window.S88Spl.run('vid.layer ch=2 generator=0',window.S88App.splHost);
      assert(result.ok,result.error);
      C.exec('vid.knob',{ch:2,j:0,value:1});
      assert.strictEqual(vid.pictureAt(M.song,2,32).k[0],3);
      assert.strictEqual(vid.pictureAt(M.song,2,64).k[0],1);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('BLUE HOUR')));
      assert.deepStrictEqual(vid.of(M.song).generators[0],saved);
      assert.strictEqual(vid.pictureAt(M.song,2,64).k[0],1);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: Mangle a saved generator, reuse its clock, splice, bypass and reopen'] = async () => {
    const A=window.S88App, start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.solo',{ch:1}); C.exec('vid.capture',{ch:1,name:'SEA'});
      for (const bar of [1,2,3]) C.exec('vid.place',{ch:1,bar,generator:0});
      const seek=step=>{C.exec('vid.scrub',{step}); vid.step(4); return vid.checksum();};
      const before=V.clone(M.song.video), raw=[0,2,16,18,32,36,48].map(seek);
      const r=await window.S88Spl.run('vid.mangle k=1 repeat=4 rate=200',A.splHost);
      assert(r.ok,r.error); H.frames(2);
      assert(H.hit('vid.tl.mangle') && H.hit('vid.tl.saveVariation') && H.hit('vid.tl.independent'));
      assert.deepStrictEqual([16,17,18,19,32,36,48].map(seek),[raw[0],raw[1],raw[0],raw[1],...raw.slice(4)]);
      assert.notStrictEqual(raw[0],raw[2]);
      V.undo(); assert.deepStrictEqual(M.song.video,before);
      C.exec('vid.mangle',{k:1,value:1+A.clipTools.findIndex(t=>t.name==='14-backspin')});
      const loop=[16,17,18,19].map(seek);
      assert.strictEqual(loop[0],loop[2]); assert.notStrictEqual(loop[0],loop[1]);
      C.exec('vid.saveVariation',{k:1}); H.frames(2);
      assert.strictEqual(vid.of(M.song).generators[1].name,'SEA MIX');
      assert(!vid.cues(M.song)[1].mangle);
      C.exec('vid.place',{ch:1,bar:3,generator:1});
      assert.deepStrictEqual([48,49,50,51].map(seek),loop);
      assert.deepStrictEqual(vid.appearances(M.song,-1,1).map(u=>u.k),[1,3]);
      assert.deepStrictEqual([...vid.linkedBars(M.song,1,1)[1]],[1,3]);
      assert(!vid.linkedBars(M.song,0,1));
      assert.strictEqual(vid.linkedBars(M.song,1,1),vid.linkedBars(M.song,1,3));
      C.exec('vid.mangle',{k:1,bypass:1}); assert.strictEqual(seek(16),raw[2]);
      assert.strictEqual(seek(48),loop[0]);
      C.exec('vid.mangle',{k:1,reset:1}); assert.strictEqual(seek(16),loop[0]);
      C.exec('vid.join',{k:2,value:1,beats:1});
      assert.strictEqual(seek(32),loop[0]); assert.strictEqual(seek(36),raw[5]);
      const mid=seek(34);
      C.exec('vid.independent',{k:3});
      assert.strictEqual(vid.cues(M.song)[3].generator,2);
      assert.strictEqual(seek(48),loop[0]);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('SEA'))); H.frames(2);
      assert.strictEqual(seek(34),mid); assert.deepStrictEqual([48,49,50,51].map(seek),loop);
      assert.deepStrictEqual(vid.of(M.song).generators[0],before.generators[0]);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: dissolve and wipe between a saved SPL generator and a title in either direction'] = async () => {
    const A=window.S88App, start=V.clone(M.song), ui={...vid.ui()}, saved={...H.U.spl}, tool=H.U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.solo',{ch:0}); C.exec('vid.capture',{ch:0,name:'RINGS'});
      const {src}=await A.splOpen('pictures/channel-1-source');
      C.exec('spl.text',{value:src.replace('"Density"','"Spacing"')});
      assert(A.pixelEdit().copy,'saved scenes keep their pixel program');
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('WORDS')});
      C.exec('vid.text',{ch:0,value:'THE NEWS'});
      C.exec('vid.capture',{ch:0,name:'TITLE'});
      C.exec('vid.place',{ch:0,bar:1,generator:1});
      C.exec('vid.place',{ch:0,bar:2,generator:0});
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('BARS')});
      const seek=step=>{C.exec('vid.scrub',{step}); let wait=32; while (!vid.step() && --wait) {} assert(wait,'chip drew the requested frame'); return vid.checksum();};
      assert.strictEqual(vid.pictureAt(M.song,0,0).gen,'USER');
      const title=seek(16), full=seek(20), rings=seek(32);
      assert.notStrictEqual(title,rings);
      C.exec('vid.place',{ch:0,bar:1,generator:0});
      const outgoing=seek(16);
      C.exec('vid.place',{ch:0,bar:1,generator:1});
      C.exec('vid.join',{k:1,value:1,beats:1});
      C.exec('vid.join',{k:2,value:2,beats:1});
      assert.strictEqual(vid.previewStep()!=null,true);
      assert.strictEqual(seek(16),outgoing,'outgoing generator');
      assert.strictEqual(seek(32),title,'outgoing title');
      assert.strictEqual(seek(20),full,'incoming title');
      assert.notStrictEqual(seek(18),title);
      assert.notStrictEqual(seek(34),title);
      const middle=seek(18); seek(36); assert.strictEqual(seek(18),middle,'seek midpoint');
      for (const k of [1,2]) {
        const at=16*k+6, direct=seek(at);
        C.exec('vid.mangle',{k,mirror:1,repeat:4});
        const changed=seek(at);
        assert.notStrictEqual(changed,direct,'title and SPL picture both respond to Mangle');
        assert.strictEqual(seek(at+4),changed);
        C.exec('vid.mangle',{k,bypass:1}); assert.strictEqual(seek(at),direct);
      }
    } finally { V.setSong(start); H.U.vid=ui; Object.assign(H.U.spl,saved); H.U.design.tool=tool; H.frames(2); }
  };
  T['timeline: dragging the ruler across a wipe in both directions restores the same chip pixels'] = async () => {
    const before = V.clone(M.song);
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary = require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      H.page('vid'); await vid.load(); await H.tick(3); assert(vid.ready());
      C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') });
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('BARS') });
      C.exec('vid.preset', { ch: 0, k: 1 }); // A static test card isolates the wipe from free-running animation.
      C.exec('vid.fader', { ch: 0, value: 255 }); C.exec('vid.solo', { ch: 0 });
      C.exec('vid.cueAdd', { ch: 0, bar: 1, do: 'WIPE IN', wipe: 0 });
      H.frames(2);
      const r = H.hit('vid.tl.ruler'), bars = Math.max(8, window.S88Edits.songBars(M.song)), y = r.y + 5;
      const x = b => r.x + b * r.w / bars, song = JSON.stringify(M.song);
      const sample = bar => {
        H.move(x(bar), y); H.frames(2); vid.step(3);
        assert.strictEqual(vid.previewStep(), bar * 16);
        assert(H.hit('vid.tl.from'));
        return vid.checksum();
      };
      H.down(x(0.5), y);
      const early = sample(0.75), middle = sample(1.5), late = sample(2.25);
      assert.strictEqual(new Set([early, middle, late]).size, 3);
      assert.strictEqual(sample(1.5), middle);
      assert.strictEqual(sample(0.75), early); H.up(x(0.75), y);
      assert.strictEqual(JSON.stringify(M.song), song);
      C.exec('vid.view', { value: 0 }); H.frames(2); assert.strictEqual(vid.previewStep(), undefined);
      C.exec('vid.view', { value: 11 }); H.frames(2); assert.strictEqual(vid.previewStep(), undefined);
    } finally { delete vid.ui().scrub; vid.ui().view = 0; V.setSong(before); }
  };
  T['timeline: Arrange opens the picture on the same bars and returns to the score'] = () => {
    const start = V.clone(M.song), arr = H.U.arrange, saved = { ...arr }, opts = { ...vid.ui() };
    try {
      H.page('arrange'); arr.view = 0; arr.zoom = 2; arr.follow = 0;
      C.exec('section.bars', { k: 0, bars: 64 });
      C.exec('vid.cueAdd', { ch: 0, bar: 12, do: 'WIPE OUT', wipe: 0 });
      arr.scroll = 6; H.frames(2);
      const film = H.hit('song.film'), ruler = H.hit('song.ruler');
      assert(film && film.x === ruler.x && film.w === ruler.w);
      const song = JSON.stringify(M.song);
      H.click(film.x + 6 * 32, film.y + 4); H.frames(2);
      assert.strictEqual(H.U.page, 'vid');
      assert.strictEqual(vid.ui().scoreBars, film.w / 32);
      assert.strictEqual(vid.ui().timelineStart, 6);
      assert.strictEqual(vid.previewStep(), 12 * 16);
      assert(H.hit('vid.tl.music') && H.hit('vid.tl.row0'));
      assert.deepStrictEqual([...H.K.boundsCheck()], []);
      H.clickId('vid.tl.score'); H.frames(2);
      assert.strictEqual(H.U.page, 'arrange');
      assert.deepStrictEqual([arr.scroll, arr.zoom], [6, 2]);
      assert.strictEqual(JSON.stringify(M.song), song);
    } finally { V.setSong(start); Object.assign(arr, saved); H.U.vid = opts; }
  };
  T['timeline: MUSIC keeps the same bars, channel and cue while showing the score'] = () => {
    H.page('vid'); C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') }); H.frames(2);
    const ui = vid.ui(), before = [ui.sel, ui.cue], song = JSON.stringify(M.song);
    const rect = () => { const { x, w, y } = H.hit('vid.tl.row0'); return [x, w, y]; };
    const old = rect();
    try {
      H.clickId('vid.tl.music'); H.frames(2);
      assert(ui.showMusic && rect()[2] > old[2]);
      assert.deepStrictEqual(rect().slice(0, 2), old.slice(0, 2));
      assert(H.texts.some(t => t.s === M.song.tracks[0].name));
      assert.deepStrictEqual([ui.sel, ui.cue], before);
      H.clickId('vid.tl.music'); H.frames(2);
      assert.deepStrictEqual(rect(), old);
      assert.strictEqual(JSON.stringify(M.song), song);
    } finally { ui.showMusic = false; ui.view = 0; }
  };
  T['timeline: VID\'s TIMELINE draws the song\'s sections and a row a channel; a click selects, Wipe adds a cue, a drag moves it; the strip edits it'] = async () => {
    const start=V.clone(M.song), saved={...vid.ui()};
    try {
      H.page('vid'); C.exec('vid.view',{value:11}); C.exec('vid.scrub',{step:0}); C.exec('vid.timeZoom',{bars:8}); H.frames(2);
      for (const i of [0, 1, 2, 3]) assert(H.hit('vid.tl.row' + i), 'channel ' + (i + 1) + '\'s row');
      assert(H.texts.some(x => x.s === 'SECTIONS'), 'the sections over the rows');
      const n0 = vid.cues(M.song).length, row = H.hit('vid.tl.row2');
      H.click(row.x + 120, row.y + row.h / 2); H.frames(1);
      assert.strictEqual(vid.cues(M.song).length,n0,'clicking a layer only selects');
      assert.strictEqual(vid.ui().sel,2);
      H.clickId('vid.tl.add'); H.frames(2);
      const l = vid.cues(M.song); assert.strictEqual(l.length,n0+1,'Wipe made a cue');
      const q = l[vid.ui().cue | 0]; assert(q && q.ch === 2 && q.do === 'WIPE OUT', 'on channel 3, out (it was in, with no cue): ' + JSON.stringify(q));
      const b0 = q.bar;
      H.frames(1);
      const edge=row.x+b0*row.w/8;
      H.drag(edge,row.y+row.h/2,edge+100,row.y+row.h/2);
      const q2 = vid.cues(M.song)[vid.ui().cue | 0]; assert(q2 && q2.bar > b0, 'dragged later: bar ' + (b0 + 1) + ' to ' + (q2 && q2.bar + 1));
      assert(H.hit('vid.tl.wipe') && H.hit('vid.tl.del'), 'its wipe and DELETE beside the picture');
      V.undo(); assert.strictEqual(vid.cues(M.song)[vid.ui().cue | 0].bar, b0, 'undo: back where it was made');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
    } finally { V.setSong(start); H.U.vid=saved; H.frames(1); }
  };
  T['timeline: selecting and scrubbing a clip never inserts a wipe or changes its length'] = async () => {
    const start=V.clone(M.song), saved={...vid.ui()};
    try {
      await C.exec('song.init',{},{confirmed:true}); H.page('vid'); C.exec('vid.view',{value:11});
      C.exec('vid.cueAdd',{ch:0,bar:1,do:'CUT IN'});
      C.exec('vid.cueAdd',{ch:0,bar:4,do:'CUT OUT'});
      C.exec('vid.cueAdd',{ch:0,bar:6,do:'CUT IN'});
      C.exec('vid.scrub',{step:0}); C.exec('vid.timeZoom',{bars:8}); H.frames(2);
      const before=V.clone(M.song), count=window.S88Doc.history.length;
      const row=H.hit('vid.tl.row0'), x=n=>row.x+n*row.w/8, y=row.y+row.h/2;
      H.click(x(2.5),y); H.frames(2);
      assert.strictEqual(vid.ui().cue,0); assert.strictEqual(H.hit('vid.tl.length').get(),3);
      assert.strictEqual(H.hit('vid.tl.add').args.do,'WIPE OUT');
      H.drag(x(2.5),y,x(3.5),y); H.frames(2);
      assert.strictEqual(vid.ui().cue,0); assert(Math.abs(vid.previewStep()-56)<=1);
      H.click(x(5.5),y); H.frames(2);
      assert.strictEqual(vid.ui().cue,-1); assert(!H.hit('vid.tl.length'));
      assert.strictEqual(H.hit('vid.tl.add').args.do,'WIPE IN');
      assert.strictEqual(H.hit('vid.tl.add').args.bar,5);
      assert.strictEqual(window.S88Doc.history.length,count);
      assert.deepStrictEqual(M.song,before);
      H.clickId('vid.tl.add'); H.frames(2);
      assert.strictEqual(vid.cues(M.song)[2].do,'WIPE IN');
      V.undo(); assert.deepStrictEqual(M.song,before);
    } finally { V.setSong(start); H.U.vid=saved; H.frames(2); }
  };
  T['timeline: layer eyes, solo, blend and opacity preserve clip edits and undo'] = async () => {
    const start=V.clone(M.song), old={...vid.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11});
      C.exec('vid.cueAdd',{bar:0,ch:2,do:'CUT IN'});
      C.exec('vid.cueAdd',{bar:3,ch:2,do:'WIPE OUT'});
      H.frames(2);
      const click=id=>{H.clickId('vid.tl.'+id); H.frames(2);};
      const layer=()=>vid.chan(M.song,2);
      assert.strictEqual(layer().fader,255);
      click('ch2'); assert.strictEqual(vid.ui().sel,2);
      const f=H.hit('vid.tl.opacity'), y=f.y+f.h/2;
      H.drag(f.x+f.w-2,y,f.x+f.w/2,y,8); H.frames(2);
      assert(layer().fader>110 && layer().fader<145);
      V.undo(); H.frames(2); assert.strictEqual(layer().fader,255);
      C.exec('vid.fader',{ch:2,value:12}); H.frames(2);
      click('visible2'); assert(layer().mute);
      C.exec('vid.cueBar',{k:1,value:4}); C.exec('vid.cueBeats',{k:1,value:2});
      assert(layer().mute); assert.strictEqual(layer().fader,12);
      click('visible2'); assert(!layer().mute); assert.strictEqual(layer().fader,12);
      click('solo'); assert(layer().solo);
      assert(vid.layerBlock(M.song,1));
      click('visible1'); assert(vid.chan(M.song,1).solo);assert(layer().solo);
      C.exec('vid.fader',{ch:2,value:0}); H.frames(2);
      click('visible2'); assert.strictEqual(layer().fader,255);
      assert.strictEqual(H.hit('vid.tl.opacity').args.ch,2);
      assert.strictEqual(vid.cues(M.song)[1].bar,4);
    } finally { V.setSong(start);H.U.vid=old; H.frames(2); }
  };
  T['timeline: Backdrops preview chip presets, place one scene and undo together'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:11}); C.exec('vid.solo',{ch:0}); C.exec('vid.blend',{ch:0,value:0});
      C.exec('song.bpm',{value:120}); H.frames(1);
      const before=V.clone(M.song), history=window.S88Doc.history.length;
      assert(!C.can('vid.previewLoop',{backdrop:'UNKNOWN'}));
      assert(!C.can('vid.previewLoop',{backdrop:'THE NEWS',k:0,value:1}));
      assert(!C.can('vid.place',{backdrop:'THE NEWS',slot:-1,ch:0,bar:0}));
      H.clickId('vid.scenes'); H.frames(1);
      const menu=H.K.menu, i=menu.opts.findIndex(o=>o.label==='NEW BACKDROP');
      assert(i>=0); H.K.menu=null; menu.set(i); H.frames(2);
      assert.strictEqual(vid.loopPreview().scene.backdrop,'THE NEWS');
      H.clickId('vid.try.choose'); H.frames(1);
      const options=H.K.menu.opts; H.K.menu=null;
      assert.strictEqual(options.length,window.S88App.splFiles.backdrops.length);
      for (const option of options) {
        C.exec(option.cmd,option.args);
        const job=vid.loopPreview();
        for(let j=0;j<150 && job.count<job.total;j++) vid.pump(10000+j);
        assert.strictEqual(job.count,job.total);
        const expected=job.frames[15];
        assert(expected.some((v,i)=>i%4!==3 && v>0),option.label+' draws');
        if (option.label==='THE NEWS') assert.notDeepStrictEqual(job.frames[0],expected);
        assert.deepStrictEqual(M.song,before);
        assert.strictEqual(window.S88Doc.history.length,history);
        H.frames(1); H.clickId('vid.try.place'); H.frames(2);
        assert.strictEqual(vid.of(M.song).generators[0].name,option.label);
        assert.strictEqual(vid.cues(M.song)[0].generator,0);
        assert.deepStrictEqual(vid.of(M.song).channels,before.video.channels);
        C.exec('vid.scrub',{step:4}); vid.step(4);
        assert(Buffer.from(expected).equals(vid.rgba()),option.label+' matches preview');
        V.undo(); H.frames(1); assert.deepStrictEqual(M.song,before);
      }
      const result=await window.S88Spl.run('vid.place ch=0 bar=0 backdrop="SUNSET DRIVE"\nvid.place ch=0 bar=2 backdrop="SUNSET DRIVE"',window.S88App.splHost);
      assert(result.ok,result.error);
      assert.deepStrictEqual(vid.of(M.song).generators.map(sc=>sc.name),['SUNSET DRIVE','SUNSET DRIVE 2']);
      assert.strictEqual(vid.pictureAt(M.song,0,32).gen,'GRID');
    } finally { vid.stopPreview(); V.setSong(start); H.U.vid=ui; H.frames(1); }
  };
  T['timeline: preview an unused scene in isolation and choose its destination before placing'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:11});
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.cueDel',{k:0}); C.exec('vid.gen',{ch:1,value:0});
      C.exec('paint.new',{}); const slot=A.paint.ui().slot;
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:2,pts:[[0,0],[319,199]]});
      C.exec('vid.view',{value:11}); C.exec('vid.timeZoom',{bars:8});
      C.exec('vid.mute',{ch:0}); C.exec('vid.solo',{ch:3});
      C.exec('vid.scrub',{step:20}); H.frames(2);
      const original=V.clone(M.song), history=window.S88Doc.history.length;
      assert(!C.can('vid.previewLoop',{generator:0,slot}));
      assert(!C.can('vid.previewLoop',{generator:2}));
      const finish=()=>{
        const loop=vid.loopPreview();
        assert(loop?.scene);
        for(let n=0;n<150 && loop.count<loop.total;n++) vid.pump(2000+n);
        assert.strictEqual(loop.count,loop.total);
        vid.pump(loop.since);
      };
      C.exec('vid.previewLoop',{slot}); finish();
      assert.deepStrictEqual(Array.from(vid.rgba().slice(0,3)),[255,0,0]);
      H.frames(1); assert(H.hit('vid.try.edit')); H.clickId('vid.try.close'); H.frames(1);
      assert(!vid.loopPreview());
      H.clickId('vid.scenes'); H.frames(1);
      const item=H.K.menu.opts.find(o=>o.label==='BLUE HOUR');
      assert(item && item.cmd==='vid.previewLoop');
      H.K.menu=null; C.exec(item.cmd,item.args); finish();
      const first=vid.rgba(); vid.pump(vid.loopPreview().since+500);
      assert.notDeepStrictEqual(first,vid.rgba());
      H.frames(1); assert(!H.hit('vid.tl.uses'));
      const lane=H.hit('vid.tl.row1');
      H.click(lane.x+lane.w*2.5/8,lane.y+lane.h/2); H.frames(2);
      assert.deepStrictEqual(H.hit('vid.try.place').args,{generator:0,ch:1,bar:2});
      assert(!H.hit('vid.tl.trim1.0.in'));
      assert.deepStrictEqual(M.song,original);
      H.clickId('vid.tl.ch2'); H.frames(1);
      const r=H.hit('vid.tl.ruler'), x=r.x+r.w*3.25/8, y=r.y+5;
      H.down(x,y); H.up(x,y); H.frames(2);
      C.exec('vid.previewLoop',{slot}); H.frames(2);
      assert.deepStrictEqual(H.hit('vid.try.place').args,{slot,ch:2,bar:3});
      C.exec('vid.previewLoop',{generator:0}); H.frames(2);
      assert.deepStrictEqual(H.hit('vid.try.place').args,{generator:0,ch:2,bar:3});
      assert.strictEqual(vid.ui().scrub,20);
      assert.deepStrictEqual(M.song,original); assert.strictEqual(window.S88Doc.history.length,history);
      H.clickId('vid.try.place'); H.frames(2);
      assert(!vid.loopPreview());
      assert.strictEqual(vid.pictureAt(M.song,2,48).name,'BLUE HOUR');
      assert.strictEqual(window.S88Doc.history.length,history+1);
      V.undo(); assert.deepStrictEqual(M.song,original);
    } finally { vid.stopPreview(); V.setSong(start); H.U.vid=ui; Object.assign(A.paint.ui(),paint); H.frames(2); }
  };
  T['timeline: In Mix respects mute and declines an occupied wipe exit'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load();
      C.exec('vid.view',{value:11}); C.exec('vid.mute',{ch:0});
      C.exec('vid.cueAdd',{ch:0,bar:3,do:'WIPE OUT',wipe:1});
      C.exec('vid.scrub',{step:0}); vid.step(4);
      const expected=Buffer.from(vid.rgba()), before=V.clone(M.song);
      C.exec('vid.previewLoop',{backdrop:'SNOWFALL'});
      const target=vid.loopPreview().scene.target;
      target.ch=0; target.bar=0;
      C.exec('vid.previewMix',{});
      const job=vid.loopPreview(); assert(job.mix);
      for (let i=0;i<150 && job.count<job.total;i++) vid.pump(10000+i);
      assert.strictEqual(job.count,job.total); vid.pump(job.since);
      assert(expected.equals(vid.rgba()));
      assert.strictEqual(vid.placement(M.song,0,0).until,3);
      assert(!vid.placement(M.song,0,2).blocked);
      assert(vid.placement(M.song,0,3).blocked);
      target.bar=3; vid.pump(12000);
      assert(!vid.loopPreview().mix);
      assert.strictEqual(vid.loopPreview().scene.backdrop,'SNOWFALL');
      assert(!C.when('vid.place',{ch:0,bar:3,backdrop:'SNOWFALL'}));
      assert.deepStrictEqual(M.song,before);
    } finally { vid.stopPreview(); V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: In Mix matches placing a title, replacing a wipe and adding a backdrop'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, Doc=window.S88Doc;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.view',{value:11});
      C.exec('vid.title',{text:'NIGHT WATCH',font:'WIDE',look:'CHROME',speed:64,knobs:[1]});
      C.exec('vid.title',{text:'NEWS',font:'NEWS',look:'NEON',speed:64,knobs:[1]});
      C.exec('vid.fader',{ch:0,value:180});
      C.exec('vid.place',{ch:0,bar:0,generator:1}); C.exec('vid.place',{ch:0,bar:2,generator:1});
      C.exec('vid.join',{k:1,value:2,beats:2}); C.exec('vid.cueWipe',{k:1,value:5});
      const frame=i=>{
        const job=vid.loopPreview();
        for (let n=0;n<160 && job.count<job.total;n++) vid.pump(10000+n);
        assert.strictEqual(job.count,job.total);
        vid.pump(job.since+15000*i/job.fps);
        return Buffer.from(vid.rgba());
      };
      for (const wide of [0,1]) {
        // At both frame rates, 15 frames span exactly four ruler steps.
        C.exec('vid.wide',{value:wide}); C.exec('vid.fps',{value:wide});
        C.exec('song.bpm',{value:wide?100:120});
        for (const args of [{generator:0,ch:0,bar:1},{generator:0,ch:0,bar:2},{backdrop:'SNOWFALL',ch:1,bar:3}]) {
          const {ch,bar,...source}=args;
          const before=V.clone(M.song), count=Doc.history.length;
          C.exec('vid.previewLoop',source); H.frames(2);
          const alone=frame(1);
          H.clickId('vid.try.inMix'); H.frames(2);
          const target=vid.loopPreview().scene.target;
          target.ch=ch; target.bar=bar; vid.pump(9000);
          assert.deepStrictEqual(vid.loopPreview().mix,{ch,bar});
          const proposed=[0,1,2].map(frame);
          assert(!alone.equals(proposed[1]));
          assert.deepStrictEqual(M.song,before); assert.strictEqual(Doc.history.length,count);
          H.frames(2); H.clickId('vid.try.place'); H.frames(2);
          assert.strictEqual(Doc.history.length,count+1);
          for (const i of [0,1,2]) {
            C.exec('vid.scrub',{step:bar*16+4*i}); vid.step(4);
            assert(proposed[i].equals(vid.rgba()),'width '+wide+' bar '+bar+' frame '+i);
          }
          V.undo(); assert.deepStrictEqual(M.song,before);
        }
      }
    } finally { vid.stopPreview(); V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: isolated Motion, 3D and saved SPL previews match the placed frames'] = async () => {
    const A=window.S88App, ma=A.motion, start=V.clone(M.song), ui={...vid.ui()}, cursor={...ma.ui()};
    const spl={...H.U.spl}, tool=H.U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1,bars:1});
      C.exec('motion.add',{kind:'BOX',x:40,y:100,w:12,h:12,col:2});
      C.exec('motion.at',{value:16}); C.exec('motion.key',{x:280});
      C.exec('motion.scene',{value:1}); C.exec('motion.new',{independent:1});
      C.exec('solid.add',{kind:'CUBE'});
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.capture',{ch:0,name:'RINGS'});
      C.exec('vid.mangle',{k:0,repeat:8,rate:200,mirror:1}); C.exec('vid.saveVariation',{k:0});
      C.exec('vid.view',{value:11}); C.exec('vid.solo',{ch:0}); C.exec('vid.blend',{ch:0,value:0});
      for (const wide of [0,1]) {
        C.exec('vid.wide',{value:wide});
        const items=vid.previewScenes(M.song);
        for (const hint of ['MOTION','3D','RINGS MIX']) {
          const item=items.find(it=>it.hint===hint || it.label===hint);
          assert(item,hint);
          C.exec('vid.place',{ch:0,bar:0,...item.args});
          const expected=[0,4].map(step=>{ C.exec('vid.scrub',{step}); vid.step(4); return Buffer.from(vid.rgba()); });
          assert(expected[0].some((v,i)=>i%4!==3 && v>0),hint+' draws');
          if (hint==='MOTION') assert(!expected[0].equals(expected[1]));
          C.exec(item.cmd,item.args);
          const job=vid.loopPreview(); assert(job?.scene);
          for(let i=0;i<160 && job.count<job.total;i++) vid.pump(10000+i);
          assert.strictEqual(job.count,job.total);
          for (const j of [0,1]) {
            vid.pump(job.since+500*j);
            assert(expected[j].equals(vid.rgba()),hint+' at '+wide+' and '+j);
          }
          vid.stopPreview();
        }
      }
    } finally {
      vid.stopPreview(); V.setSong(start); H.U.vid=ui; Object.assign(ma.ui(),cursor);
      Object.assign(H.U.spl,spl); H.U.design.tool=tool; H.frames(2);
    }
  };
  T['timeline: cache a heavy overlap, inspect its layer costs and invalidate on edit'] = async () => {
    const start=V.clone(M.song), old={...vid.ui()}, paint=window.S88App.paint, settings={...paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('song.bpm',{value:120});
      for (const fg of [2,4]) {
        C.exec('paint.new',{}); C.exec('paint.stroke',{tool:'SOLIDBOX',fg,pts:[[0,0],[319,199]]});
        const slot=paint.ui().slot;
        for(let ch=0;ch<4;ch++){
          C.exec('vid.place',{ch,bar:fg-2,slot}); C.exec('vid.blend',{ch,value:4});
        }
      }
      C.exec('vid.view',{value:11});
      for(let k=4;k<8;k++) C.exec('vid.join',{k,value:1,beats:4});
      H.frames(3); vid.step(8); H.frames(2);
      const meter=vid.meter();
      assert(meter.cost>meter.budget && meter.layers.every(n=>n>0));
      assert(meter.layers.reduce((a,b)=>a+b,0)<=meter.cost);
      assert(H.hit('vid.tl.load'));
      const original=V.clone(M.song), before=vid.ui().scrub;
      H.clickId('vid.tl.cache');
      let now=10000;
      for(let i=0;i<75 && vid.loopPreview()?.count<60;i++) vid.pump(now+=20);
      const loop=vid.loopPreview();
      assert(loop && loop.count===60 && loop.peak>meter.budget);
      const read=ms=>{ vid.pump(loop.since+ms);return Array.from(vid.rgba().slice(0,3)); };
      assert.deepStrictEqual(read(0),[255,0,0]);
      const drawn=vid.meter().drawn;
      assert.deepStrictEqual(read(1000),[132,0,132]);
      assert.deepStrictEqual(read(2000),[255,0,0]);
      assert.strictEqual(vid.meter().drawn,drawn,'replay reads stored frames');
      assert.strictEqual(vid.ui().scrub,before);assert.deepStrictEqual(M.song,original);
      C.exec('vid.mute',{ch:1}); H.frames(2);
      assert(!vid.loopPreview(),'an edit releases the cached frames');
      C.exec('vid.fps',{value:1});
      C.exec('vid.cueBeats',{k:7,value:16}); H.frames(2);
      C.exec('vid.previewLoop',{}); vid.pump(now+=20);
      assert.strictEqual(vid.loopPreview().total,100,'limit a long dissolve to four seconds at 25 fps');
      C.exec('vid.scrub',{step:1}); assert(!vid.loopPreview(),'a seek cancels the render');
    } finally { vid.stopPreview();V.setSong(start);H.U.vid=old; Object.assign(paint.ui(),settings);H.frames(2); }
  };
  T['timeline: type clip length, move a shared wipe across captions and keep the entrance selected'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, doc=window.S88Doc;
    try {
      await C.exec('song.init',{},{confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11});
      C.exec('vid.cueAdd',{ch:0,bar:1,do:'CUT IN'});
      C.exec('vid.cueWords',{ch:0,bar:3,value:'HERE'});
      C.exec('vid.cueAdd',{ch:1,bar:4,do:'CUT IN'});
      C.exec('vid.findClip',{ch:0,k:0}); H.frames(2);
      const before=V.clone(M.song);
      assert.strictEqual(H.hit('vid.tl.bar').get(),2);
      assert.strictEqual(H.hit('vid.tl.length').get(),0);
      H.hit('vid.tl.length').set(5); H.frames(2);
      assert.strictEqual(vid.ui().cue,0);
      assert.strictEqual(vid.cues(M.song)[3].bar,6);
      assert.strictEqual(vid.cues(M.song)[3].do,'CUT OUT');
      doc.undo(); assert.deepStrictEqual(M.song,before);
      C.exec('vid.cueAdd',{ch:0,bar:6,do:'WIPE IN',wipe:3});
      C.exec('vid.join',{k:3,value:2,beats:6});
      C.exec('vid.cueAdd',{ch:0,bar:9,do:'CUT OUT'});
      C.exec('vid.findClip',{ch:0,k:0}); H.frames(2);
      assert.strictEqual(H.hit('vid.tl.length').max,7);
      assert(!C.can('vid.clipLength',{k:0,value:8}));
      const original=V.clone(M.song), wipe=vid.cues(M.song)[3];
      const r=await window.S88Spl.run('vid.clipLength k=0 value=1',window.S88App.splHost);
      assert(r.ok,r.error);
      assert.deepStrictEqual(vid.cues(M.song)[1],{...wipe,bar:2});
      assert.deepStrictEqual(vid.cues(M.song).slice(2,4),original.video.cues.slice(1,3));
      assert(!C.can('vid.clipLength',{k:2,value:1}));
      doc.undo(); assert.deepStrictEqual(M.song,original);
      H.frames(2); H.hit('vid.tl.bar').set(6); H.frames(2);
      assert.strictEqual(vid.ui().cue,2);
      assert.strictEqual(H.hit('vid.tl.length').get(),1);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: hold a trim at the ruler edge to reach a later cut and return in one gesture'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, doc=window.S88Doc;
    try {
      await C.exec('song.init',{},{confirmed:true}); H.page('vid'); C.exec('vid.view',{value:11});
      for (const bar of [0,6,11]) C.exec('vid.cueAdd',{ch:0,bar,do:'CUT IN'});
      C.exec('vid.cueWords',{ch:0,bar:9,value:'TITLE'});
      C.exec('vid.timeZoom',{bars:8});vid.ui().timelineStart=0; H.frames(2);
      const before=V.clone(M.song), n=doc.history.length;
      const row=H.hit('vid.tl.row0'), [x,y]=H.center(H.hit('vid.tl.trim0.0.out'));
      const edge=row.x+row.w-4;
      const bars=()=>vid.cues(M.song).filter(q=>q.do==='CUT IN').map(q=>q.bar);
      H.down(x,y);H.move(edge,y);H.frames(5);
      assert.deepStrictEqual(bars(),[0,8,11],'release here for the visible boundary');
      H.frames(18);
      assert.deepStrictEqual(bars(),[0,10,11],'stop before the next cut');
      assert.strictEqual(vid.ui().timelineStart,2);
      assert.strictEqual(vid.ui().cue,0);
      assert.strictEqual(vid.cues(M.song).find(q=>q.do==='WORDS').bar,9);
      H.move(edge-row.w/8,y);H.frames(12);
      assert.deepStrictEqual(bars(),[0,9,11],'moving off the edge stops scrolling');
      H.move(row.x+4,y);H.frames(18);H.up(row.x+4,y);H.frames(2);
      assert.deepStrictEqual(bars(),[0,1,11],'scroll back to the earliest legal cut');
      assert.strictEqual(doc.history.length,n+1);
      V.undo();H.frames(2);assert.deepStrictEqual(M.song,before);
    } finally {V.setSong(start);H.U.vid=ui;H.frames(2);}
  };
  T['timeline: short clips keep their own handles, selection and length at Fit'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, doc=window.S88Doc;
    try {
      await C.exec('song.init',{},{confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11}); C.exec('section.bars',{k:0,bars:200});
      for (const bar of [2,3,8]) C.exec('vid.cueAdd',{ch:0,bar,do:'CUT IN'});
      C.exec('vid.cueWords',{ch:0,bar:4,value:'TITLE'});
      C.exec('vid.timeZoom',{bars:0}); vid.ui().timelineStart=0; H.frames(2);
      const row=H.hit('vid.tl.row0'), y=row.y+row.h/2;
      const grip=side=>H.hit('vid.tl.trim0.'+side);
      const left=grip('0.in'), right=grip('0.out'), next=grip('1.in');
      assert(left && right && next);
      assert(left.x+left.w<right.x && right.x+right.w<=next.x);
      const width=next.x-row.x;
      assert.strictEqual(width,18);
      const before=json(), n=doc.history.length;
      H.click(row.x+15,y); H.frames(2);
      assert.strictEqual(vid.ui().cue,0);
      const x=right.x+right.w-1;
      H.down(x,y); H.move(x+18,y); H.frames(2);
      assert.strictEqual(vid.ui().cue,0);
      assert(H.texts.some(q=>q.s.includes('LENGTH 4 BARS')));
      H.move(x+72,y); H.frames(2); H.up(x+72,y); H.frames(2);
      assert.deepStrictEqual(vid.cues(M.song).map(q=>q.bar),[2,4,7,8]);
      assert.strictEqual(vid.cues(M.song)[1].do,'WORDS');
      assert.strictEqual(H.hit('vid.tl.length').get(),5);
      assert.strictEqual(doc.history.length,n+1);
      V.undo(); H.frames(2); assert.strictEqual(json(),before);
      H.down(next.x+1,y); H.move(next.x+13,y); H.frames(2);
      assert(H.texts.some(q=>q.s.includes('LENGTH 3 BARS')));
      H.up(next.x+13,y); H.frames(2);
      assert.strictEqual(vid.cues(M.song)[vid.ui().cue].bar,5);
      V.undo(); H.frames(2); assert.strictEqual(json(),before);
      // The thin strip above the grips uses the row's boundary drag.
      H.drag(next.x,row.y+1,next.x+90,row.y+1); H.frames(2);
      assert.deepStrictEqual(vid.cues(M.song).map(q=>q.bar),[2,4,7,8]);
      V.undo(); H.frames(2); assert.strictEqual(json(),before);
      C.exec('vid.scrub',{step:100*16}); vid.ui().cue=0; H.frames(2);
      H.clickId('vid.tl.focus'); H.frames(2);
      assert.strictEqual(vid.ui().timeBars,8);
      assert.strictEqual(vid.ui().timelineStart,0);
      assert.strictEqual(vid.ui().cue,0);
      assert.strictEqual(vid.previewStep(),1600);
      assert(grip('0.out').w>=12);
      assert.strictEqual(json(),before);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
    function json() { return JSON.stringify(M.song); }
  };
  T['timeline: trim the visible wipe end, start and an uncut layer with one undo per drag'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, doc=window.S88Doc;
    try {
      await C.exec('song.init',{},{confirmed:true}); H.page('vid');
      C.exec('vid.view',{value:11});
      C.exec('vid.cueAdd',{ch:0,bar:1,do:'CUT IN'});
      C.exec('vid.cueAdd',{ch:0,bar:5,do:'WIPE OUT',wipe:3});
      C.exec('vid.cueBeats',{k:1,value:6});
      C.exec('vid.cueWords',{bar:4,ch:0,value:'TITLE'});
      C.exec('vid.timeZoom',{bars:8}); H.frames(2);
      assert(H.hit('vid.scenes') && H.hit('vid.more') && !H.hit('vid.view.5'));
      const row=H.hit('vid.tl.row0'), width=row.w/8;
      const drag=(ch,side,bars)=>{
        const grip=H.hit('vid.tl.trim'+ch+'.0.'+side); assert(grip,side);
        const [x,y]=H.center(grip);
        H.down(x,y); H.move(x+bars*width/2,y); H.frames(2);
        H.move(x+bars*width,y); H.frames(2);
        assert(H.texts.some(t=>t.s.includes('LENGTH ')));
        H.up(x+bars*width,y); H.frames(2);
      };
      const before=V.clone(vid.cues(M.song)), h=doc.history.length;
      const out=()=>vid.cues(M.song).find(q=>q.do==='WIPE OUT');
      assert(Math.abs(H.hit('vid.tl.trim0.0.out').x-row.x-6.5*width)<18);
      drag(0,'out',-2);
      assert.deepStrictEqual([out().bar,out().beats,out().wipe],[3,6,3]);
      assert.strictEqual(vid.cues(M.song).find(q=>q.do==='WORDS').bar,4);
      assert.strictEqual(doc.history.length,h+1); V.undo(); H.frames(2);
      assert.deepStrictEqual(vid.cues(M.song),before);
      drag(0,'in',2); assert.strictEqual(vid.cues(M.song)[0].bar,3);
      V.undo(); H.frames(2); assert.deepStrictEqual(vid.cues(M.song),before);
      C.exec('vid.timeZoom',{bars:0}); H.frames(2);
      const g=H.hit('vid.tl.trim1.0.out'), [x,y]=H.center(g);
      H.drag(x,y,x-row.w/3,y); H.frames(2);
      assert.strictEqual(vid.cues(M.song).filter(q=>q.ch===1).length,1);
      V.undo(); assert.deepStrictEqual(vid.cues(M.song),before);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{slot:3});
      C.exec('solid.add',{kind:'CUBE'});
      const prior=V.clone(vid.chan(M.song,0));
      C.exec('vid.layer',{ch:0,slot:3}); H.frames(1);
      C.exec('vid.scrub',{step:0}); H.frames(1);
      assert(!H.hit('vid.tl.edit0'),'the layer default is off before the first cut');
      C.exec('vid.scrub',{step:16}); H.frames(1);
      assert(H.hit('vid.tl.edit0')); assert.strictEqual(vid.chan(M.song,0).clip,3);
      assert.deepStrictEqual(vid.cues(M.song),before);
      V.undo(); assert.deepStrictEqual(vid.chan(M.song,0),prior);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: splice two scenes, seek, trim their shared cut and reopen'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js'));
      vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true});
      H.page('vid'); await vid.load(); await H.tick(2);
      for (const slot of [0,1]) {
        C.exec('motion.scene',{value:slot}); C.exec('motion.new',{slot,bars:2});
        if (slot) C.exec('solid.add',{kind:'CUBE'});
        else C.exec('motion.add',{kind:'BOX'});
      }
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.layer',{ch:0,slot:0}); C.exec('vid.solo',{ch:0});
      C.exec('vid.timeZoom',{bars:8});
      const seek=step=>{ C.exec('vid.scrub',{step}); vid.step(4); return vid.checksum(); };
      const original=seek(32);
      const place=(bar,slot)=>C.exec('vid.place',{ch:0,bar,slot});
      place(2,1);
      assert.deepStrictEqual(vid.spans(M.song,0,8),[[0,2],[2,8]]);
      const cube=seek(32); assert.notStrictEqual(cube,original);
      assert.strictEqual(seek(0),original);
      assert.strictEqual(seek(32),cube);
      V.undo(); assert.strictEqual(vid.cues(M.song).length,0);
      place(2,1); place(4,-1);
      assert.strictEqual(seek(64),original);
      C.exec('vid.cueWords',{bar:3,ch:0,value:'TITLE'});
      H.frames(2);
      const [x,y]=H.center(H.hit('vid.tl.trim0.0.out')), dx=H.hit('vid.tl.row0').w/8;
      H.down(x,y); H.move(x+dx,y); H.frames(2); H.up(x+dx,y); H.frames(2);
      assert.deepStrictEqual(vid.spans(M.song,0,8),[[0,3],[3,4],[4,8]]);
      V.undo(); H.frames(2);
      C.exec('vid.cueAdd',{ch:0,bar:5,do:'WIPE IN',wipe:3});
      place(5,1);
      C.exec('vid.cueAdd',{ch:0,bar:6,do:'WIPE OUT',wipe:3});
      const saved=JSON.stringify(M.song);
      V.setSong(saved,'SPLICE'); H.frames(2);
      assert.deepStrictEqual(vid.cues(M.song),JSON.parse(saved).video.cues);
      assert.strictEqual(vid.pictureAt(M.song,0,56).clip,1,'words leave the scene alone');
      assert.strictEqual(vid.pictureAt(M.song,0,64).clip,0);
      assert.deepStrictEqual(vid.cueState(M.song,0,88),{wipe:3,pos:128});
      assert.strictEqual(vid.pictureAt(M.song,0,104).clip,1,'outgoing picture stays through wipe');
      assert.strictEqual(vid.chan(M.song,0).clip,0);
    } finally { V.setSong(start); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: drag an overlap, dissolve and wipe on one layer in either direction'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      for (const fg of [2,4]) {
        C.exec('paint.new',{});
        C.exec('paint.stroke',{tool:'SOLIDBOX',fg,pts:[[0,0],[319,199]]});
        const slot=A.paint.ui().slot;
        C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
        C.exec('vid.place',{bar:fg-2,ch:0,slot});
      }
      C.exec('vid.solo',{ch:0}); C.exec('vid.timeZoom',{bars:8}); H.frames(2);
      const seek=step=>{
        C.exec('vid.scrub',{step}); vid.step(4);
        const px=vid.rgba(),sample=x=>Array.from(px.slice((100*320+x)*4,(100*320+x)*4+3));
        return [sample(30),sample(290)];
      };
      const [x,y]=H.center(H.hit('vid.tl.join1')), dx=H.hit('vid.tl.row0').w/8;
      H.down(x,y); H.move(x+dx/2,y); H.frames(2); H.move(x+dx,y); H.frames(2); H.up(x+dx,y); H.frames(2);
      const cue=()=>vid.cues(M.song)[1];
      assert.deepStrictEqual([cue().bar,cue().join,cue().beats],[2,1,4]);
      const red=[255,0,0],blue=[0,0,255];
      assert.deepStrictEqual(seek(32),[red,red]);
      assert.deepStrictEqual(seek(48),[blue,blue]);
      const mid=seek(40); assert.deepStrictEqual(mid[0],[132,0,132]);
      const forward=Array.from({length:17},(_,i)=>seek(i+32));
      for (let i=16;i>=0;i--) assert.deepStrictEqual(seek(i+32),forward[i]);
      V.undo(); assert(!cue().join); assert.deepStrictEqual(seek(32),[blue,blue]);
      const r=await window.S88Spl.run('vid.join k=1 value=2 beats=4',A.splHost); assert(r.ok,r.error);
      C.exec('vid.cueWipe',{k:1,value:0});
      const saved=JSON.stringify(M.song); V.setSong(saved,'JOIN'); H.frames(2);
      assert.deepStrictEqual(seek(40),[blue,red]);
      assert.deepStrictEqual(seek(48),[blue,blue]);
      assert.deepStrictEqual(seek(32),[red,red]);
      C.exec('vid.cueRev',{k:1}); assert.deepStrictEqual(seek(40),[red,blue]);
      C.exec('vid.wipeSheet',{k:1}); vid.step(4);
      assert.deepStrictEqual(seek(0),[red,blue],'the wipe browser shows both scenes at the midpoint');
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.join',{k:1,value:0}); assert.deepStrictEqual(seek(32),[blue,blue]);
    } finally { V.setSong(start); H.U.vid=ui; Object.assign(A.paint.ui(),paint); H.frames(2); }
  };
  T['timeline: SPL mangles one Paint appearance, with exact repeats, bypass, undo and disk recall'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('paint.new',{}); const slot=A.paint.ui().slot;
      for(let k=0;k<8;k++) {
        if (k) C.exec('paint.addFrame');
        C.exec('paint.stroke',{tool:'SOLIDBOX',fg:k+1,pts:[[15,15],[60,60]]});
      }
      C.exec('paint.beats',{value:2});
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); C.exec('vid.solo',{ch:0});
      for (const bar of [0,1,2]) C.exec('vid.place',{bar,ch:0,slot});
      const original=V.clone(vid.clips(M.song)[slot]);
      const seek=step=>{C.exec('vid.scrub',{step}); vid.step(3); return vid.checksum();};
      const pages=Array.from({length:8},(_,k)=>seek(k));
      assert.strictEqual(new Set(pages).size,8);
      const run=async src=>{const r=await window.S88Spl.run(src,A.splHost); assert(r.ok,r.error);};
      await run('vid.mangle k=1 repeat=4 reverse=1 offset=2 rate=200');
      for (const t of [0,1,2,3,7,12,15]) assert.strictEqual(seek(16+t),pages[t%2?3:5]);
      assert.strictEqual(seek(32),pages[0]);
      assert.strictEqual(seek(5),pages[5]);
      H.frames(2); H.clickId('vid.tl.bypass'); H.frames(2);
      assert.strictEqual(seek(16),pages[0]); V.undo();
      assert.strictEqual(seek(16),pages[5]);
      await run('vid.mangle k=1 reset=1 repeat=4 alternate=1 stride=1');
      for (const t of [15,0,8,7,4,3,11,12,1,6]) {
        const pass=t>>2;
        assert.strictEqual(seek(16+t),pages[pass+(pass%2?3-t%4:t%4)],'bounce and advance at '+t);
      }
      await run('vid.mangle k=1 reset=1 repeat=4 stride=-1 rate=200');
      assert.deepStrictEqual([seek(18),seek(19),seek(20),seek(32)],[pages[7],pages[1],pages[6],pages[0]]);
      await run('vid.mangle k=1 reset=1 hold=1 rate=50');
      assert.strictEqual(seek(24),pages[4]);
      await run('vid.mangle k=1 rate=200');
      assert.strictEqual(seek(24),pages[7]);
      await run('vid.mangle k=1 reset=1 mirror=1');
      const mirrored=seek(16); assert.notStrictEqual(mirrored,pages[0]);
      const rgb=x=>Array.from(vid.rgba().slice((30*320+x)*4,(30*320+x)*4+3));
      assert.deepStrictEqual(rgb(30),[0,0,0]); assert.deepStrictEqual(rgb(289),[255,255,255]);
      await run('vid.mangle k=1 reset=1 flip=1 repeat=4');
      assert.deepStrictEqual([seek(20),seek(24),seek(28)],[mirrored,pages[0],mirrored]);
      await run('vid.mangle k=1 reset=1 mirror=1 cycle=1');
      const shifted=seek(20); assert.notStrictEqual(shifted,seek(4));
      assert.strictEqual(seek(16),mirrored);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('FLIP')));
      assert.strictEqual(seek(20),shifted);
      assert.deepStrictEqual(vid.clips(M.song)[slot],original);
      C.exec('vid.mangle',{k:1,reset:1}); assert(!vid.cues(M.song)[1].mangle);
      assert.strictEqual(seek(20),pages[4]);
      // Menu sections are ordered by first appearance. A later SPL file can
      // join an earlier group without changing the preset applied to this cue.
      const playing=vid.playing;
      try {
        vid.playing=()=>true;
        assert(vid.mangleItems(1).every(it=>it.cmd==='vid.mangle'));
      } finally { vid.playing=playing; }
      const options=vid.mangleItems(1), grouped=window.S88K.groupRows(options).rows;
      const touch=V.lo.sheetDef({kind:'clipMangles',k:1}).items;
      assert.deepStrictEqual(touch.map(it=>it.head || it.label),grouped.map(it=>it.label));
      assert.deepStrictEqual(touch.filter(it=>it.head).map(it=>it.head),[...new Set(options.map(it=>it.group))]);
      assert.strictEqual(touch.filter(it=>it.cmd).length,A.clipTools.length);
      for(const it of touch.filter(it=>it.cmd)) {
        const source=options[it.args.value-1];
        assert.deepStrictEqual([it.label,it.icon,it.tip,it.args.k],[source.label,source.icon,source.tip,1]);
      }
      const choose=label=>{
        const it=touch.find(row=>row.label===label);
        assert.strictEqual(it.cmd,'vid.previewLoop'); C.exec(it.cmd,it.args); H.frames(1);
        assert(vid.loopPreview()?.trial);
      };
      const apply=label=>{choose(label); H.clickId('vid.trial.apply'); H.frames(1); assert(!vid.loopPreview());};
      const frame=()=>{
        const loop=vid.loopPreview();
        for(let n=0;n<150 && loop.count<loop.total;n++) vid.pump(n);
        assert.strictEqual(loop.count,loop.total);
        vid.pump(loop.since); return Buffer.from(vid.rgba());
      };
      const history=window.S88Doc.history.length, untouched=V.clone(M.song);
      seek(16); const initial=Buffer.from(vid.rgba());
      choose('REVERSE'); choose('MIRROR');
      const draft=frame(); assert.notDeepStrictEqual(draft,initial);
      H.clickId('vid.trial.compare'); H.frames(1);
      assert.deepStrictEqual(frame(),initial);
      H.clickId('vid.trial.cancel'); H.frames(1); assert(!vid.loopPreview());
      assert.deepStrictEqual(M.song,untouched);
      assert.strictEqual(window.S88Doc.history.length,history);
      apply('MIRROR'); seek(16); assert.deepStrictEqual(Buffer.from(vid.rgba()),draft);
      assert.strictEqual(window.S88Doc.history.length,history+1);
      V.undo(); assert.deepStrictEqual(M.song,untouched);
      choose('SHUTTLE');
      H.hit('vid.trial.stride').set(-2); H.frames(1);
      const firstPage=vid.loopPreview();
      H.clickId('vid.trial.page.1'); H.frames(1);
      assert.strictEqual(vid.loopPreview(),firstPage,'paging keeps the cached frames');
      H.hit('vid.trial.rate').set(150); H.frames(1);
      assert(H.hit('vid.trial.alternate'));
      H.clickId('vid.trial.page.2'); H.frames(1);
      H.hit('vid.trial.crop').set(175); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      assert(H.hit('vid.trial.flip') && vid.loopPreview().trial.before);
      H.clickId('vid.trial.compare'); H.frames(1);
      assert.strictEqual(H.hit('vid.trial.crop').get(),175);
      const shuttle=frame();
      assert.deepStrictEqual(M.song,untouched);
      H.clickId('vid.trial.apply'); H.frames(1);
      const change=vid.cues(M.song)[1].mangle;
      assert.deepStrictEqual([change.stride,change.rate,change.crop,change.flip],[-2,150,175,1]);
      seek(16); assert.deepStrictEqual(Buffer.from(vid.rgba()),shuttle);
      assert.strictEqual(window.S88Doc.history.length,history+1);
      V.undo(); assert.deepStrictEqual(M.song,untouched);
      choose('BACKSPIN');
      H.hit('vid.trial.rate').set(50); H.frames(1);
      H.hit('vid.trial.repeat').set(7); H.frames(1);
      const bounded=vid.loopPreview();
      assert.strictEqual(bounded.start,16);
      assert((bounded.total-1)*bounded.step<16 && bounded.total*bounded.step>=16-1e-8,'end at the next cut');
      H.hit('vid.trial.rate').set(150); H.frames(1);
      H.hit('vid.trial.repeat').set(6); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      const tweaked=frame();
      assert.deepStrictEqual(M.song,untouched);
      assert.strictEqual(window.S88Doc.history.length,history);
      H.clickId('vid.trial.apply'); H.frames(1);
      seek(16); assert.deepStrictEqual(Buffer.from(vid.rgba()),tweaked);
      const custom=V.clone(vid.cues(M.song)[1]);
      assert.strictEqual(custom.mangle.rate,150); assert.strictEqual(custom.mangle.repeat,6);
      assert.strictEqual(window.S88Doc.history.length,history+1);
      V.undo(); assert.deepStrictEqual(M.song,untouched);
      choose('BACKSPIN'); assert.strictEqual(H.hit('vid.trial.rate').get(),200);
      H.clickId('vid.trial.cancel'); H.frames(1);
      choose('HOLD LAST FRAME');
      H.hit('vid.trial.repeat').set(4); H.frames(1);
      H.clickId('vid.trial.hold'); H.frames(1);
      const menu=H.K.menu; assert.deepStrictEqual(menu.opts,['LOOP','FREEZE']);
      H.K.menu=null; menu.set(0); H.frames(1);
      assert.deepStrictEqual(M.song,untouched);
      H.clickId('vid.trial.compare'); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      assert.strictEqual(H.hit('vid.trial.hold').get(),0);
      H.clickId('vid.trial.apply'); H.frames(1);
      assert.strictEqual(seek(20),pages[0]);
      assert.strictEqual(vid.cues(M.song)[1].mangle.repeat,4);
      V.undo(); assert.deepStrictEqual(M.song,untouched);
      apply('CLOSE UP'); apply('REVERSE'); apply('FULL FRAME');
      assert.strictEqual(vid.cues(M.song)[1].mangle.crop,100);
      assert.strictEqual(vid.cues(M.song)[1].mangle.reverse,1);
      apply('STEP BACK');
      assert.strictEqual(vid.cues(M.song)[1].mangle.stride,-1);
      apply('RESET CLIP');
      const preset=name=>C.exec('vid.mangle',{k:1,value:1+A.clipTools.findIndex(tool=>tool.name===name)});
      preset('16-bounce');
      assert.deepStrictEqual([seek(20),seek(23),seek(24)],[pages[3],pages[0],pages[0]]);
      C.exec('vid.mangle',{k:1,repeat:2});
      preset('17-advance');
      assert.deepStrictEqual([seek(18),seek(19),seek(20)],[pages[2],pages[1],pages[2]]);
      preset('19-fixed');
      assert.deepStrictEqual([seek(18),seek(19),seek(20)],[pages[0],pages[1],pages[0]]);
      C.exec('vid.mangle',{k:1,reset:1});
      for (const [i,tool] of A.clipTools.entries()) {
        vid.ui().cue=1;
        const src=require('fs').readFileSync(require.resolve('../../ui/spl/clip-mangles/'+tool.name+'.spl'),'utf8');
        if (tool.name==='14-backspin') {
          const h=A.splHost;
          const adjusted=await window.S88Spl.run(src,{...h,here:()=>({...h.here(),values:{rate:150,repeat:6}})});
          assert(adjusted.ok,adjusted.error);
          assert.deepStrictEqual(vid.cues(M.song)[1],custom);
          C.exec('vid.mangle',{k:1,reset:1});
        }
        await run(src);
        const result=V.clone(vid.cues(M.song)[1]);
        C.exec('vid.mangle',{k:1,reset:1});
        C.exec('vid.mangle',{k:1,value:i+1});
        assert.deepStrictEqual(vid.cues(M.song)[1],result,tool.name);
        C.exec('vid.mangle',{k:1,reset:1});
      }
    } finally { V.setSong(start); H.U.vid=ui; H.U.paint=paint; H.frames(2); }
  };
  T['timeline: Adjust reads a saved variation and edits only the selected appearance'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, doc=window.S88Doc;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('vid.capture',{ch:1,name:'BLUE HOUR'});
      C.exec('vid.mangle',{k:0,rate:150,repeat:6,stride:-2,mirror:1,flip:1,crop:125,cycle:12});
      C.exec('vid.saveVariation',{k:0});
      const generator=vid.cues(M.song)[0].generator;
      C.exec('vid.place',{ch:1,bar:3,generator});
      C.exec('vid.findClip',{ch:1,k:1}); H.frames(2);
      const prior=V.clone(M.song), history=doc.history.length, base=vid.of(M.song).generators[generator].variation;
      assert.deepStrictEqual(A.splHost.here().clip,base);
      const adjust=vid.mangleItems(1)[vid.adjustClip(1).value-1];
      assert.strictEqual(adjust.icon,'vidAdjust');
      assert.strictEqual(vid.adjustIcon,adjust.icon);
      for (const size of [12,24]) assert(H.G.iconSizes(adjust.icon).includes(size));
      H.clickId('vid.tl.adjust'); H.frames(1);
      assert.deepStrictEqual(vid.loopPreview().trial.args,base);
      H.clickId('vid.trial.page.1'); H.frames(1);
      H.hit('vid.trial.repeat').set(9); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      H.clickId('vid.trial.compare'); H.frames(1);
      assert.strictEqual(H.hit('vid.trial.repeat').get(),9);
      H.clickId('vid.trial.cancel'); H.frames(1);
      assert.deepStrictEqual(M.song,prior); assert.strictEqual(doc.history.length,history);
      H.clickId('vid.tl.adjust'); H.frames(1);
      H.clickId('vid.trial.page.5'); H.frames(1);
      assert.strictEqual(H.hit('vid.trial.crop').get(),125);
      H.hit('vid.trial.cycle').set(17); H.frames(1);
      H.clickId('vid.trial.apply'); H.frames(1);
      const changed={...base,cycle:17};
      assert.deepStrictEqual(vid.cues(M.song)[1].mangle,changed);
      assert.deepStrictEqual(vid.clipValues(M.song,0),base);
      assert.strictEqual(doc.history.length,history+1);
      V.undo(); H.frames(1); assert.deepStrictEqual(M.song,prior);
      const src=require('fs').readFileSync(require.resolve('../../ui/spl/clip-mangles/23-adjust.spl'),'utf8');
      const host=A.splHost;
      const r=await window.S88Spl.run(src,{...host,here:()=>({...host.here(),values:{cycle:17}})});
      assert(r.ok,r.error); assert.deepStrictEqual(vid.cues(M.song)[1].mangle,changed);
      C.exec('vid.mangle',{k:1,bypass:1}); H.frames(1);
      H.clickId('vid.tl.adjust'); H.frames(1);
      assert.deepStrictEqual(vid.loopPreview().trial.args,{...changed,bypass:1});
    } finally { vid.stopPreview(); V.setSong(start); H.U.vid=ui; H.frames(1); }
  };
  T['timeline: save a Paint variation, jump across layers, override, reset and reopen'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, A=window.S88App, paint={...A.paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('paint.new',{}); const slot=A.paint.ui().slot;
      for (let i=0;i<4;i++) {
        if (i) C.exec('paint.addFrame');
        C.exec('paint.stroke',{tool:'SOLIDBOX',fg:i+2,pts:[[10,10],[80,190]]});
      }
      C.exec('paint.beats',{value:1});
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); C.exec('vid.solo',{ch:0});
      C.exec('vid.timeZoom',{bars:8});
      for (const bar of [0,2]) C.exec('vid.place',{ch:0,bar,slot});
      C.exec('vid.join',{k:1,value:2,beats:2}); C.exec('vid.cueWipe',{k:1,value:5});
      C.exec('vid.mangle',{k:1,rate:200,mirror:1,reverse:1,repeat:4});
      const seek=step=>{C.exec('vid.scrub',{step}); vid.step(5);return vid.checksum();};
      const before=V.clone(M.song.video), frames=Array.from({length:16},(_,i)=>seek(i+32));
      H.frames(2); H.clickId('vid.tl.saveVariation'); H.frames(2);
      const saved=vid.cues(M.song)[1], mix=saved.slot;
      assert(mix!==slot && !saved.mangle && saved.join && saved.wipe===5);
      assert.deepStrictEqual(vid.clips(M.song)[mix].variation,before.cues[1].mangle);
      assert(!vid.clips(M.song)[slot].variation);
      assert.deepStrictEqual(Array.from({length:16},(_,i)=>seek(i+32)),frames);
      V.undo();assert.deepStrictEqual(M.song.video,before);
      const result=await window.S88Spl.run('vid.saveVariation k=1',A.splHost); assert(result.ok,result.error);
      C.exec('vid.place',{ch:0,bar:30,slot:mix});
      C.exec('vid.place',{ch:2,bar:5,slot:mix});
      C.exec('vid.layer',{ch:1,slot:mix}); C.exec('vid.cueWords',{ch:1,bar:2,value:'TITLE'});
      const links=vid.appearances(M.song,mix);
      assert.deepStrictEqual(links.map(u=>[u.ch,u.bar]),[[0,2],[0,30],[1,0],[2,5]]);
      const {k,ch}=links[1];
      const marks=vid.linkedBars(M.song,ch,k);
      assert.deepStrictEqual(marks.map(b=>[...b]),[[2,30],[0],[5],[]]);
      assert.strictEqual(vid.linkedBars(M.song,1,-1),marks);
      assert.strictEqual(vid.linkedBars(M.song,1,vid.cues(M.song).findIndex(q=>q.do==='WORDS')),null);
      C.exec('vid.findClip',{k,ch}); H.frames(2);
      assert.strictEqual(vid.ui().cue,k); assert.strictEqual(vid.previewStep(),480);
      assert(vid.ui().timelineStart>20);
      assert.strictEqual(seek(489),frames[9]);
      C.exec('vid.mangle',{k,mirror:0});
      assert.notStrictEqual(seek(489),frames[9]);
      assert.strictEqual(seek(41),frames[9]);
      C.exec('vid.mangle',{k,reset:1});
      assert.strictEqual(seek(489),frames[9]);
      C.exec('vid.mangle',{k,bypass:1}); assert.strictEqual(seek(489),seek(9));
      C.exec('vid.mangle',{k,bypass:0});
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('VARIATION'))); H.frames(2);
      assert.strictEqual(seek(489),frames[9]);
      assert.deepStrictEqual(vid.appearances(M.song,mix),links);
      C.exec('vid.cueDel',{k}); assert.strictEqual(vid.appearances(M.song,mix).length,3);
    } finally { V.setSong(start); H.U.vid=ui; H.U.paint=paint; H.frames(2); }
  };
  T['timeline: touch jumps to a linked clip and saves its variation'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, paint={...window.S88App.paint.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      C.exec('paint.new',{}); const slot=window.S88App.paint.ui().slot;
      for (const bar of [0,8]) C.exec('vid.place',{ch:0,bar,slot});
      C.exec('vid.mangle',{k:1,reverse:1}); C.exec('vid.findClip',{k:0,ch:0});
      C.exec('view.lores',{on:1}); H.frames(2);
      C.exec('lo.tab',{tab:'more'}); C.exec('lo.card',{card:'vid'}); C.exec('lo.view',{page:'vid',v:'cues'}); H.frames(2);
      const press=cmd=>{
        const scroll=H.U.lo.scr['lo.vd.cues'];
        for(let i=0;i<16;i++) {
          const h=H.K.hits.find(h=>h.cmd===cmd && h.h>=20 && h.w);
          if (h) { H.clickId(h.id,{pointerType:'touch',pointerId:2,isPrimary:true}); H.frames(2); return; }
          scroll.y+=24; scroll.v=0; H.frames(2);
        }
        assert.fail('Missing touch target '+cmd);
      };
      const choices=()=>V.lo.sheetDef({kind:'videoScenes',k:1}).items;
      assert.deepStrictEqual(choices().filter(it=>it.on).map(it=>it.args),[{ch:0,bar:8,slot}]);
      assert.strictEqual(choices().find(it=>it.on).hint,'PAINT');
      assert.strictEqual(choices().at(-1).args.slot,-1);
      assert(!V.lo.sheetDef({kind:'videoScenes',i:0}).items.some(it=>it.cmd!=='vid.layer'));
      press('vid.findClip'); assert.strictEqual(vid.ui().cue,1);
      C.exec('lo.view',{page:'vid',v:'sequence'}); H.frames(2);
      const tap=id=>{ H.clickId(id,{pointerType:'touch',pointerId:2,isPrimary:true}); H.frames(2); };
      tap('lo.seq.links');
      assert.deepStrictEqual(V.lo.sheetDef(H.U.lo.sheet).items.map(it=>it.hint),['','HERE']);
      tap('lo.sh.0'); assert.strictEqual(vid.ui().cue,0);
      tap('lo.seq.links'); tap('lo.sh.1');
      assert.strictEqual(vid.ui().cue,1); assert.strictEqual(vid.previewStep(),128);
      C.exec('lo.view',{page:'vid',v:'cues'}); H.frames(2);
      press('vid.saveVariation'); assert.notStrictEqual(vid.cues(M.song)[1].slot,slot);
      C.exec('lo.view',{page:'vid',v:'sequence'}); H.frames(2);
      assert(!H.hit('lo.seq.links'));
    } finally {
      C.exec('lo.card',{card:''}); C.exec('view.lores',{on:0}); V.setSong(start); H.U.vid=ui; H.U.paint=paint; H.frames(2);
    }
  };
  T['timeline: save a moving variation with a 3D shape and a painted backdrop'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, ma=window.S88App.motion, paint=window.S88App.paint;
    const cursor={...ma.ui()}, settings={...paint.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      const slot=3; C.exec('paint.slot',{value:slot});
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:5,pts:[[3,3],[30,30]]});
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{slot,bars:1});
      C.exec('motion.add',{kind:'BOX',x:40,y:100,w:12,h:12,col:2});
      C.exec('motion.at',{value:16}); C.exec('motion.key',{x:280});
      C.exec('solid.add',{kind:'CUBE'});
      const scene=ma.scene(M.song), original=V.clone(scene);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.place',{bar:0,ch:0,slot:scene.slot}); C.exec('vid.solo',{ch:0});
      C.exec('vid.mangle',{k:0,reverse:1,mirror:1});
      const seek=step=>{C.exec('vid.scrub',{step}); vid.step(5);return vid.checksum();};
      const frames=[seek(4),seek(12)];
      assert.notStrictEqual(...frames);
      C.exec('vid.saveVariation',{k:0});
      const id=vid.cues(M.song)[0].slot;
      assert.notStrictEqual(id,scene.slot);
      assert.strictEqual(ma.scene(M.song,ma.slotScene(M.song,id)).variation.reverse,1);
      assert.strictEqual(paint.frameOf(M.song,id,0)[10*320+10],5);
      assert.deepStrictEqual(ma.scene(M.song,0),original);
      C.exec('vid.place',{bar:3,ch:0,slot:id});
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('MIX'))); H.frames(2);
      assert.deepStrictEqual([seek(52),seek(60)],frames);
      const index=ma.slotScene(M.song,id);
      const draft=await ma.draft('motion.new palette=[[2,3,4,5]]\nmotion.add kind="BOX"',M.song,index,{},new Map(),
        {slot:id,palette:new Map([[2,0xf00]]),changed:false});
      assert(draft.result.ok,draft.result.error);
      assert.strictEqual(ma.scene(draft.song,index).variation.reverse,1);
      assert.strictEqual(ma.palOf(draft.song,ma.scene(draft.song,index))[2],0x345);
      assert.strictEqual(paint.frameOf(draft.song,id,0)[10*320+10],5);
    } finally { V.setSong(start); H.U.vid=ui; Object.assign(ma.ui(),cursor); Object.assign(paint.ui(),settings); H.frames(2); }
  };
  T['timeline: two layers share an animated drawing with independent playback clocks'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()}, ma=window.S88App.motion, cursor={...ma.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1,bars:1});
      C.exec('motion.add',{kind:'BOX',x:40,y:100,w:12,h:12,col:2});
      C.exec('motion.at',{value:16}); C.exec('motion.key',{x:280});
      const scene=ma.scene(M.song), before=V.clone(scene);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      for (let ch=0;ch<2;ch++) C.exec('vid.place',{ch,bar:0,slot:scene.slot});
      C.exec('vid.mangle',{k:1,reverse:1});
      const row=step=>{
        C.exec('vid.scrub',{step}); vid.step(4);
        const bytes=vid.rgba();
        return Array.from({length:320},(_,x)=>bytes[(100*320+x)*4]);
      };
      const first=row(4);
      assert(first[100]>0 && first[220]>0,'forward and reverse positions are both visible');
      assert.deepStrictEqual(row(12),first);
      C.exec('vid.mangle',{k:1,bypass:1});
      const both=row(4); assert(both[100]>0 && both[220]===0);
      C.exec('vid.mangle',{k:1,reset:1,repeat:4,stride:2});
      const later=row(8);
      assert(later[100]>0 && later[160]>0,'only the second layer advances two steps each beat');
      assert.deepStrictEqual(row(8),later);
      assert.deepStrictEqual(ma.scene(M.song),before);
    } finally { V.setSong(start); H.U.vid=ui; Object.assign(ma.ui(),cursor); H.frames(2); }
  };
  T['timeline: all four layers dissolve eight independent scenes without losing the keyed backdrop'] = async () => {
    const start=V.clone(M.song), ma=window.S88App.motion, ui={...vid.ui()}, cursor={...ma.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      for (let k=0;k<8;k++) {
        const ch=k%4;
        C.exec('motion.scene',{value:k});
        C.exec('motion.new',{independent:1,palette:[[2,k<4?15:0,0,k<4?0:15]]});
        C.exec('motion.add',{kind:'BOX',x:40+ch*80,y:100,w:20,h:20,col:2});
        C.exec('vid.place',{bar:k<4?0:1,ch,slot:ma.scene(M.song,k).slot});
        C.exec('vid.blend',{ch,value:4});
      }
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      for (let k=4;k<8;k++) C.exec('vid.join',{k,value:1,beats:4});
      for (const [step,r,b] of [[32,0,255],[24,132,132],[16,255,0],[24,132,132]]) {
        C.exec('vid.scrub',{step}); vid.step(8);
        const px=vid.rgba();
        for (let ch=0;ch<4;ch++) {
          const off=(32000+40+ch*80)*4;
          assert.deepStrictEqual(Array.from(px.slice(off,off+3)),[r,0,b],'step '+step+', layer '+ch);
        }
      }
    } finally { V.setSong(start); H.U.vid=ui; Object.assign(ma.ui(),cursor); H.frames(2); }
  };
  T['timeline: prepare four incoming scenes before a live overlap without uploading them at the cut'] = async () => {
    const start=V.clone(M.song), ma=window.S88App.motion, ui={...vid.ui()}, cursor={...ma.ui()};
    const X=window.S88Vse, send=X.scene, status=M.status, transport=M.transport;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      for (let k=0;k<8;k++) {
        const ch=k%4;
        C.exec('motion.scene',{value:k}); C.exec('motion.new',{independent:1});
        C.exec('motion.add',{kind:'BOX',x:40+ch*80,y:100,w:k<4?20:40,h:20,col:k<4?2:4});
        C.exec('solid.add',{kind:'CUBE'});
        C.exec('vid.place',{bar:k<4?0:2,ch,slot:ma.scene(M.song,k).slot});
        C.exec('vid.blend',{ch,value:4});
      }
      for (let k=4;k<8;k++) {
        C.exec('vid.join',{k,value:k%2?1:2,beats:4}); C.exec('vid.cueWipe',{k,value:6});
      }
      const sent=[];
      X.scene=(address,list)=>{ if(list) sent.push(address);return send(address,list); };
      M.status={...M.status,transport:{playing:true,posSteps:0}};
      const frame=t=>{ M.status.transport.posSteps=t; vid.step(1); };
      vid.restart(); frame(0);
      assert.strictEqual(sent.length,4);
      const opening=vid.checksum();
      for (let n=1;n<=4;n++) {
        frame(15+n); assert.strictEqual(sent.length,4+n);
        assert.strictEqual(vid.checksum(),opening);
      }
      assert.strictEqual(new Set(sent).size,8);
      const startDraw=vid.meter().drawn;
      for (let i=0;i<60;i++) frame(32+i*8/30);
      assert.strictEqual(vid.meter().drawn-startDraw,60,'sparse joins stay within the chip budget');
      frame(48);
      assert.strictEqual(sent.length,8);
      assert.notStrictEqual(vid.checksum(),opening);
      const final=vid.checksum();
      M.status.transport.playing=false;
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); C.exec('vid.scrub',{step:48}); vid.step(8);
      assert.strictEqual(vid.checksum(),final);
    } finally { X.scene=send; M.status=status; M.transport=transport; V.setSong(start); H.U.vid=ui; Object.assign(ma.ui(),cursor); H.frames(2); }
  };
  T['timeline: forty scenes share chip memory across four layers and reopen with distinct palettes'] = async () => {
    const start=V.clone(M.song), ma=window.S88App.motion, ui={...vid.ui()}, cursor={...ma.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js'));
      vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true});
      H.page('vid'); await vid.load(); await H.tick(2);
      const ids=[];
      for (let k=0;k<40;k++) {
        C.exec('motion.scene',{value:k});
        C.exec('motion.new',{independent:1,palette:[[1,k%16,Math.floor(k/16),12]]});
        C.exec('motion.bg',{value:1});
        C.exec('motion.add',{kind:'BOX',x:40+k*5});
        const scene=ma.scene(M.song,k);
        assert(scene && scene.slot>=vid.CLIP_SLOTS,'scene '+k);
        ids.push(scene.slot);
        C.exec('vid.place',{bar:k,ch:0,slot:scene.slot});
      }
      C.exec('motion.name',{value:'Last Light'});
      ids.forEach((slot,k)=>C.exec('vid.place',{bar:79-k,ch:0,slot}));
      assert.strictEqual(vid.cues(M.song).length,80);
      assert.strictEqual(new Set(ids).size,40);
      assert.strictEqual(vid.clips(M.song).filter(Boolean).length,0);
      assert.strictEqual(ma.pictureSlots(M.song).length,40);
      C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); H.frames(2);
      assert(H.hit('motion.scene.39'));
      H.clickId('motion.page.0'); H.frames(2); assert(H.hit('motion.scene.35'));
      H.clickId('motion.page.1'); H.frames(2); assert(H.hit('motion.scene.36'));
      for (let ch=1;ch<4;ch++) C.exec('vid.layer',{ch,slot:ids[ch]});
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.solo',{ch:0});
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      const seek=k=>{ C.exec('vid.scrub',{step:k*16}); vid.step(4); return vid.checksum(); };
      const frames=ids.map((_,k)=>seek(k));
      assert.strictEqual(new Set(frames).size,40,'forty palette changes reach the chip');
      const disk=await H.L.songPNG('FORTY');
      V.setSong(await H.L.songFromPNG(disk)); H.frames(2);
      assert.strictEqual(ma.sceneTitle(ma.scene(M.song,39)),'Last Light');
      assert.strictEqual(ma.sceneRoute(M.song,39),'2 CLIPS');
      for (let k=79;k>=0;k--) assert.strictEqual(seek(k),frames[k<40?k:79-k],'reopen '+k);
      C.exec('vid.solo',{ch:0});
      seek(39);
      for (let ch=0;ch<4;ch++) {
        const scene=ma.scene(M.song,ch||39);
        assert.strictEqual(vid.pictureAt(M.song,ch,39*16).clip,scene.slot);
        assert.deepStrictEqual(window.S88Vse.sceneDraw(vid.CLIP_SLOTS+ch,0).px,ma.render(M.song,ch||39,0).px);
      }
      C.exec('motion.scene',{value:22}); C.exec('motion.remove');
      C.exec('motion.new',{independent:1}); C.exec('solid.add',{kind:'CUBE'});
      assert.notStrictEqual(ma.scene(M.song,22).slot,ids[22]);
      assert.strictEqual(ma.slotScene(M.song,ids[22]),-1,'a deleted scene cannot redirect its cuts');
      const program='motion.new independent=1 palette=[[1,12,4,3]]\nmotion.add kind="BOX"';
      const draft=await ma.draft(program,M.song,40);
      assert(draft.result.ok,draft.result.error);
      const sc=ma.scene(draft.song,40);
      assert(sc.slot>=8 && !ids.includes(sc.slot));
      assert.strictEqual(ma.palOf(draft.song,sc)[1],0xc43);
      assert.strictEqual(vid.clips(draft.song).filter(Boolean).length,0);
    } finally { V.setSong(start); Object.assign(ma.ui(),cursor); H.U.vid=ui; H.frames(2); }
  };
  T['timeline: animated slots show their own frames, open at the chosen beat and leave cues alone'] = async () => {
    const start = V.clone(M.song), ma = window.S88App.motion;
    try {
      C.exec('song.init', {}, { confirmed: true });
      H.page('vid');
      for (const ch of [0, 1]) {
        C.exec('motion.scene', { value: ch });
        C.exec('motion.new', { slot: 3 - ch, bars: 2 });
        assert.strictEqual(ma.slotScene(M.song, 3 - ch), -1, 'empty scenes leave the clip alone');
        if (ch) C.exec('solid.add', { kind: 'CUBE' });
        else C.exec('motion.add', { kind: 'BOX' });
        C.exec('motion.air', { ch });
        assert.strictEqual(ma.slotScene(M.song, 3 - ch), ch);
      }
      for (const ch of [0, 1]) {
        C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') }); H.frames(2);
        H.clickId('vid.tl.ch' + ch); H.frames(1);
        assert(H.hit('vid.tl.edit' + ch) && H.hit('vid.tl.frame3'));
        H.clickId('vid.tl.frame3'); H.frames(1);
        assert.strictEqual(vid.VIEWS[vid.ui().view], ch ? 'SOLID' : 'MOTION');
        assert.strictEqual(ma.ui().scene, ch);
        assert.strictEqual(ma.at(M.song), 24);
        assert.strictEqual(vid.cues(M.song).length, 0);
      }
    } finally { V.setSong(start); vid.ui().view = 0; vid.ui().sel = 0; H.frames(1); }
  };
  T['timeline: older broadcast schedules retain timing, clock, messages and rotation with scene entries'] = async () => {
    const B=V.channel, wall=B.wall, saved=V.clone(B.boxes()), ui={...vid.ui()}, song=V.clone(M.song);
    try {
      H.page('vid'); await vid.load(); await H.tick(2);
      B.wall=()=>new Date(2025,4,10,16,35).getTime();
      const legacy=[
        {bg:'STARS',seed:9,speed:54,k:[100,150,32],kind:'CLOCK',secs:3,crawl:'HEADLINES'},
        {bg:'BARS',kind:'CARD',text:'NEXT/THE WEATHER',secs:2,wipe:8,every:2},
        {bg:'PLASMA',kind:'CARD',text:'SKIP',skip:1},
        {bg:'GRID',kind:'WEATHER',secs:5,wipe:-1}
      ].map(b=>({...b,music:'SILENCE'}));
      B.set(legacy);
      const stored=JSON.parse(JSON.stringify(B.boxes()));
      const observe=async()=>{
        const log=[];
        let now=10000; await B.start(now);
        for (let n=0;n<7;n++) {
          B.step(now+500);
          const st=B.st(), [title,picture,oldTitle,oldPicture]=vid.override.channels;
          log.push([st.at,st.loop,st.until-now,B.crawl?.text,title.text,picture.gen,picture.cut?.pos,
            oldTitle.text,oldPicture.gen,oldPicture.speed,oldPicture.k]);
          now=st.until; B.step(now); await st.pending;
        }
        B.stop();
        return log;
      };
      const log=await observe();
      assert.deepStrictEqual(log.map(row=>row.slice(0,3)),[[0,0,3000],[1,0,2000],[3,0,5000],[0,1,3000],[3,1,5000],[0,2,3000],[1,2,2000]]);
      assert.strictEqual(log[0][3],'HEADLINES');
      assert.strictEqual(log[1][4],'NEXT/THE WEATHER');
      assert.strictEqual(log[1][6],128);
      assert.strictEqual(log[1][7],B.clock(B.wall()));
      assert.strictEqual(log[1][8],'STARS');
      B.set(stored);
      assert.deepStrictEqual(await observe(),log);
      C.exec('vid.gen',{ch:1,value:vid.GENS.indexOf('GLOBE')}); C.exec('vid.capture',{ch:1,name:'WORLD'});
      C.exec('vid.boxBg',{n:1,value:B.backgrounds(1).indexOf('WORLD')});
      const mixed=await observe();
      assert.deepStrictEqual(mixed.map(row=>row.slice(0,5)),log.map(row=>row.slice(0,5)));
      assert.strictEqual(mixed[1][5],'GLOBE');
    } finally {
      if (B.on()) B.stop(); B.set(saved); B.wall=wall; V.setSong(song); H.U.vid=ui; H.frames(2);
    }
  };
  T['timeline: playlist keeps Paint, Motion sprites and SPL pictures through a song change and a wipe'] = async () => {
    const B=V.channel, wall=B.wall, A=window.S88App, ma=A.motion, saved=V.clone(B.boxes()), song=V.clone(M.song);
    const ui={...vid.ui()}, paint={...A.paint.ui()}, motion={...ma.ui()}, spl={...H.U.spl}, tool=H.U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      const legacy=[{bg:'STARS',kind:'CLOCK',secs:3,skip:0,wipe:5,crawl:'NEWS',music:'SILENCE'},
        {bg:'CYCLE',kind:'NONE',every:2,secs:5,music:'SILENCE'}, {bg:'GRID',kind:'NONE',skip:1,music:'SILENCE'},
        {bg:'BARS',kind:'NONE',secs:4,music:'SILENCE'}];
      B.set(legacy);
      const before=V.clone(B.boxes());
      const pick=(n,value)=>C.exec('vid.boxBg',{n,value:B.BACKS.length+value});
      C.exec('paint.slot',{value:0});
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:1,pts:[[30,30],[100,100]]});
      C.exec('paint.addFrame'); C.exec('paint.stroke',{tool:'SOLIDBOX',fg:2,pts:[[30,30],[100,100]]});
      C.exec('paint.beats',{value:2});
      pick(0,0);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1,bars:1});
      C.exec('motion.add',{kind:'SPRITE',x:160,y:100});
      pick(1,0);
      assert(B.boxes()[1].scene.sprites[0]);
      C.exec('paint.frame',{value:0});
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:3,pts:[[30,30],[100,100]]});
      pick(2,0);
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.capture',{ch:0,name:'RINGS'});
      C.exec('vid.mangle',{k:vid.ui().cue,rate:200,repeat:4,mirror:1});
      C.exec('vid.saveVariation',{k:vid.ui().cue});
      C.exec('vid.boxBg',{n:3,value:B.backgrounds(3).indexOf('RINGS MIX')});
      assert(B.boxes()[3].scene.program.length);
      const reload=JSON.parse(JSON.stringify(B.boxes()));
      assert.deepStrictEqual(reload.map(({scene,...b})=>b),before);
      const frame=(n,ms,prev=-1,p=1)=>{
        const entry=B.boxes()[n];
        vid.override=B.videoOf(n===0?{...entry,kind:'NONE'}:entry,B.boxes()[prev],p,ms);
        assert(vid.step(12)); return vid.checksum();
      };
      const a=frame(1,0), b=frame(2,0);
      assert.notStrictEqual(a,b,'snapshots store different images of the same sprite slot');
      assert.strictEqual(frame(2,0,1,0),a,'frame(2,0,1,0),a');
      assert.strictEqual(frame(2,0,1,1),b,'frame(2,0,1,1),b');
      const half=frame(2,0,1,0.5);
      const t=60000/M.song.bpm;
      B.wall=()=>0;
      const first=frame(0,0), next=frame(0,t);
      const ring=frame(3,t/4);
      assert.notStrictEqual(ring,frame(3,0));
      assert.strictEqual(ring,frame(3,3*t/4),'double-speed repeat on a playlist generator');
      assert.notStrictEqual(first,next,'second cel on beat two');
      await C.exec('song.init',{}, {confirmed:true}); B.set(reload);
      assert.strictEqual(frame(1,0),a,'frame(1,0),a'); assert.strictEqual(frame(2,0),b,'frame(2,0),b');
      assert.strictEqual(frame(2,0,1,0.5),half,'frame(2,0,1,0.5),half');
      assert.strictEqual(frame(0,t),next,'frame(0,t),next');
      const clock=()=>B.videoOf(B.boxes()[0]).channels[2].text;
      const midnight=clock(); B.wall=()=>60000;
      assert(midnight && clock()!==midnight,'live clock over a saved scene');
      C.exec('song.bpm',{value:87});
      assert.strictEqual(frame(3,t/4),ring,'the source clock keeps the saved tempo across songs');
      assert.deepStrictEqual(vid.override.channels[3].broadcastProgram,reload[3].scene.program);
      assert.strictEqual(B.boxes()[0].crawl,'NEWS');
      assert.deepStrictEqual(A.blocksParts.nextOf(0,1),{i:3,loop:1});
      assert.deepStrictEqual(A.blocksParts.nextOf(0,2),{i:1,loop:2});
    } finally {
      B.wall=wall; B.set(saved); vid.override=null; V.setSong(song); H.U.vid=ui; Object.assign(A.paint.ui(),paint);
      Object.assign(ma.ui(),motion); Object.assign(H.U.spl,spl); H.U.design.tool=tool; H.frames(2);
    }
  };
  T['timeline: Blocks follows the actual schedule and returns to the song'] = async () => {
    const B = V.channel, saved = V.clone(B.boxes()), name = M.song.name;
    try {
      B.set([{ bg: 'STARS', secs: 60 }, { bg: 'BARS', skip: 1 }, { bg: 'GRID', every: 2 }]);
      H.page('vid'); C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') });
      await B.start(window.S88K.now()); H.frames(2);
      assert.deepStrictEqual([0, 1, 2, 3, 4].map(n => H.hit('vid.tl.block' + n).args.n), [0, 2, 0, 0, 2]);
      assert(!H.hit('vid.tl.row0'));
      H.clickId('vid.tl.return'); H.frames(2);
      assert(!B.on() && H.hit('vid.tl.row0'));
      assert.strictEqual(M.song.name, name);
    } finally { if (B.on()) B.stop(); B.set(saved); vid.ui().view = 0; H.frames(1); }
  };
  return T;
};
