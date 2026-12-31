// Sequence selection, preview, placement and edits on the song ruler.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, vid = window.S88App.vid;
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
  T['timeline: In Mix respects mute and declines an occupied wipe exit'] = async () => {
    const start=V.clone(M.song), ui={...vid.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load();
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); C.exec('vid.mute',{ch:0});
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
  T['timeline: isolated Motion and saved SPL previews match the placed frames'] = async () => {
    const A=window.S88App, ma=A.motion, start=V.clone(M.song), ui={...vid.ui()}, cursor={...ma.ui()};
    const spl={...H.U.spl}, tool=H.U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid'); await vid.load(); await H.tick(2);
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1,bars:1});
      C.exec('motion.add',{kind:'BOX',x:40,y:100,w:12,h:12,col:2});
      C.exec('motion.at',{value:16}); C.exec('motion.key',{x:280});
      C.exec('motion.scene',{value:1}); C.exec('motion.new',{independent:1});
      C.exec('motion.add',{kind:'OVAL'});
      const r=await A.splRun((await A.splOpen('pictures/rings')).src); assert(r.ok,r.error);
      C.exec('vid.capture',{ch:0,name:'RINGS'});
      C.exec('vid.mangle',{k:0,repeat:8,rate:200,mirror:1}); C.exec('vid.saveVariation',{k:0});
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); C.exec('vid.solo',{ch:0}); C.exec('vid.blend',{ch:0,value:0});
      for (const wide of [0,1]) {
        C.exec('vid.wide',{value:wide});
        const items=vid.previewScenes(M.song);
        for (const hint of ['MOTION','RINGS MIX']) {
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
  T['timeline: save a moving variation with two shapes and a painted backdrop'] = async () => {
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
      C.exec('motion.add',{kind:'OVAL'});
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
        C.exec('motion.add',{kind:'OVAL'});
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
  return T;
};
