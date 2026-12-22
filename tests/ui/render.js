// RENDER KARAOKE (docs/STELLATE88.md 43.30): the command and its place on both screens; the refusal, with its reason,
// where there is no encoder; and a render of two bars with an encoder standing in for the browser's (the host's
// `encoder`) and the real engine off line (the WebAssembly one, in node): every frame the chip's own picture, every
// frame's samples, the song where the plan says it is, the same twice, the file handed to the host; and STOP.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, V } = H, C = window.S88C, A = window.S88App, Host = window.S88Host, O = window.S88Ops, R = A.render;
  const T = {};
  const UI = path.join(__dirname, '..', '..', 'ui');
  // the engine off line, as ui/web-backend.js makes it in a browser
  const offline = async rate => {
    const m = await require(path.join(UI, 's88engine.js'))({ wasmBinary: fs.readFileSync(path.join(UI, 's88engine.wasm')), print() {}, printErr() {} });
    const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
    m._s88_init(rate, 128);
    for (const [fn, name] of [[m._s88_load_library, 'samples'], [m._s88_load_tables, 'tables']]) { const u = fs.readFileSync(path.join(UI, name + '.wav')), j = str(fs.readFileSync(path.join(UI, name + '.json'), 'utf8')), p = m._malloc(u.length); m.HEAPU8.set(u, p); fn(j, p, u.length); m._free(j); m._free(p); }
    return { rate, call: (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = JSON.parse(m.UTF8ToString(m._s88_call(a, b))); m._free(a); m._free(b); return r; },
      process: n => { m._s88_process(n); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)]; },
      status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))), free() {} };
  };
  // an encoder standing in: what it was given, kept (a picture as its sum)
  const standIn = (seen, gate) => async o => { seen.cfg = o; seen.frames = []; seen.samples = 0; seen.peak = []; seen.closed = 0;
    return { kind: 'TEST', frame(px, k) { let h = 0; for (let i = 0; i < px.length; i += 4) h = (h * 31 + px[i] + px[i + 1] * 3 + px[i + 2] * 7) | 0; seen.frames.push({ k, n: px.length, h }); },
      audio(l, r) { let p = 0; for (let i = 0; i < l.length; ++i) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i])); seen.peak.push(p); seen.samples += l.length; },
      ready: () => gate ? gate() : Promise.resolve(), end: async ms => ({ bytes: Uint8Array.of(1, 2, 3, seen.frames.length & 255), mime: 'video/webm', ext: 'webm', frames: seen.frames.length, packets: seen.peak.length }), close() { seen.closed++; } }; };

  T['render: trace follows a transformation in a private engine and route explains the FM carrier'] = async () => {
    const start = V.clone(M.song), prior = M.offline, U = window.S88State.U, Doc = window.S88Doc;
    A.consoleReset();
    const run = async text => { U.console.log.length = 0; await A.consoleLine(text); return U.console.log.map(x => x.s).join('\n'); };
    try {
      M.offline = offline;
      await run('lesson bell'); await run('lesson next');
      const route = await run('route A');
      assert(route.includes('feeds B') && route.includes('release on B'), route);
      await run('lesson stop');
      await run('mangle.add type="OCTAVE"');
      await run('mangle.param i=0 k="chance" value=100');
      await run('mangle.param i=0 k="range" value=1');
      const before = JSON.stringify(M.song), mark = Doc.history.length;
      const text = await run('trace 1');
      assert(/Written +D4/.test(text) && /OCTAVE +D5/.test(text), text);
      assert.strictEqual(JSON.stringify(M.song), before);
      assert.strictEqual(Doc.history.length, mark);
      assert((await run('trace 0')).includes('Choose a step'));
      assert((await run('stage 2')).includes('Choose a stage'));
      const on = M.noteOn, off = M.noteOff, events = [];
      try {
        M.noteOn = (t, n) => events.push('on ' + n);
        M.noteOff = (t, n) => events.push('off ' + n);
        assert((await run('stage 0')).includes('Before transformations'));
        H.frames(2);
        assert(U.console.links.some(l => l.line === 'stage 1'));
        assert((await run('stage 1')).includes('OCTAVE'));
        H.frames(2);
        assert(U.console.links.some(l => l.label === 'MIX' && l.line === 'play'));
        await run('play');
        assert.deepStrictEqual(events, ['on 62', 'off 62', 'on 74', 'off 74']);
        assert.strictEqual(JSON.stringify(M.song), before);
        assert.strictEqual(Doc.history.length, mark);
      } finally { A.hearStop(); M.noteOn = on; M.noteOff = off; }
    } finally {
      if (prior) M.offline = prior; else delete M.offline;
      C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['render: Loss Studio plays the saved generations through a scene launch at both film rates'] = async () => {
    await H.ready;
    const start=V.clone(M.song), prior=M.offline, vid=A.vid, last=R.last;
    // Stereo diagnostic impulses at different offsets distinguish the three
    // takes. The return is soloed so no other signal can mask a missing loop.
    const impulse=(frame,value)=>{
      const bytes=Buffer.alloc(24000*8);
      bytes.writeFloatLE(value,frame*8);
      bytes.writeFloatLE(-value,(frame+39)*8+4);
      return bytes.toString('base64');
    };
    const sink=()=>{
      const pcm=[new Float32Array(192000),new Float32Array(192000)];
      let written=0;
      return {pcm,get written(){return written;},write(l,r){
        const n=Math.min(l.length,pcm[0].length-written);
        if(n<=0) return;
        pcm[0].set(l.subarray(0,n),written); pcm[1].set(r.subarray(0,n),written); written+=n;
      }};
    };
    let film;
    const was=Host.use({download:()=>true,encoder:async o=>{
      assert.strictEqual(o.fps,M.song.video.fps);
      const e=await standIn({})(o);
      film=sink(); e.audio=film.write; return e;
    }});
    try {
      H.eng('stop'); H.engAudio(.04,0);
      await C.exec('song.init',{}, {confirmed:true});
      H.page('vid'); vid.useFactory(require('../../ui/vse88.js'));
      vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm')); await vid.load();
      const song=V.clone(M.song);
      song.bpm=120; song.video={...vid.defVideo(),fps:30};
      song.sections=[{...song.sections[0],bars:2,repeat:1}];
      const put=(at,v)=>M.call('audioPut',0,{kind:'AUDIO',name:'TEST',rate:48000},impulse(at,v));
      const media=await put(500,.55),firstMedia=await put(1200,.43),latestMedia=await put(2800,.27);
      song.loops=[{k:0,media,firstMedia,latestMedia,passCount:4,passPhase:.375,steps:4,at:0,level:100,fade:100,track:-1,stop:0}];
      song.loss=[{on:1,solo:1,medium:2,copy:2,target:1,period:12,amount:30,listen:0},{},{},{}];
      A.setSong(song); M.flush(); await H.tick(3);
      // Let the live limiter finish releasing the previous test's mix.
      const initial=H.engAudio(3,0).looper.loops[0];
      assert.strictEqual(initial.generation,4,JSON.stringify(initial));
      M.offline=offline;
      const render=async()=>{
        assert(await R.start(),R.last);
        assert.strictEqual(H.engAudio(.04,0).looper.loops[0].generation,4);
        assert.strictEqual(film.written,192000);
        return film.pcm;
      };
      const first=await render(), second=await render();
      window.S88Doc.dispatch([O.set(['video','fps'],25)]);
      const at25=await render();
      assert.deepStrictEqual(at25,first);
      assert.deepStrictEqual(first,second);
      assert(first.every(ch=>ch.some(v=>Math.abs(v)>.01)));
      assert(first[0].slice(0,2400).every(v=>v===0),'the latest, not an earlier impulse');
      H.eng('transport',[{mode:'SONG',rec:false,metro:false}]); H.eng('locate',[0]); H.eng('play');
      const live=sink();
      H.engAudio(1,0,0,live.write);
      assert(H.eng('launchScene',[0]));
      const queued=H.engAudio(.2,0,0,live.write);
      assert.strictEqual(queued.scenePending,0);
      const after=H.engAudio(2.8,0,0,live.write);
      assert.strictEqual(after.scenePending,-1);
      assert.strictEqual(after.transport.mode,'PATTERN');
      assert(after.looper.loops[0].generation>=11);
      assert.strictEqual(live.written,192000);
      for(let ch=0;ch<2;ch++) {
        let delta=0,at=0;
        for(let i=0;i<first[ch].length;i++){
          const diff=Math.abs(first[ch][i]-live.pcm[ch][i]);
          if(!Number.isFinite(diff)) assert.fail('invalid output at '+i);
          if(diff>delta){delta=diff;at=i;}
        }
        assert(delta===0,'channel '+ch+' differs by '+delta+' at sample '+at);
      }
    } finally {
      H.eng('stop'); H.eng('loop',[0,'CLEAR']); H.engAudio(.04,0);
      R.last=last; Host.use(was); if(prior) M.offline=prior; else delete M.offline;
      window.S88Doc.load(start); H.frames(2);
    }
  };
  T['render: a generator repeats the first half bar frame for frame at both film rates'] = async () => {
    const vid=A.vid, start=V.clone(M.song), prior=M.offline, last=R.last, seen={}, ui={...vid.ui()};
    const was=Host.use({encoder:standIn(seen),download:()=>true});
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm'));
      await vid.load(); await H.tick(2);
      C.exec('song.bpm',{value:120});
      window.S88Doc.dispatch([O.set(['sections'],[{...M.song.sections[0],bars:2,repeat:1}])]);
      C.exec('vid.solo',{ch:1}); C.exec('vid.capture',{ch:1,name:'TIDE'});
      C.exec('vid.place',{ch:1,bar:1,generator:0});
      C.exec('vid.mangle',{k:1,repeat:8});
      M.offline=offline;
      for (const fps of [25,30]) for (const rate of [100,50]) {
        C.exec('vid.fps',{value:fps===25?1:0});
        C.exec('vid.mangle',{k:1,rate});
        assert(await R.start(),R.last);
        assert.strictEqual(seen.cfg.fps,fps);
        const first=seen.frames.slice(0,fps).map(f=>f.h);
        assert.strictEqual(new Set(first).size,fps);
        for (let k=0;k<2*fps;k++)
          assert.strictEqual(seen.frames[2*fps+k].h,first[Math.floor(k*rate/100)%fps],fps+' fps, '+rate+'%, frame '+k);
      }
    } finally {
      if (prior) M.offline=prior; else delete M.offline;
      R.last=last; Host.use(was); V.setSong(start); H.U.vid=ui; H.page('notes');
    }
  };
  T['render: forty Paint and Motion cuts from a saved disk reach the encoder as previewed'] = async () => {
    const vid=A.vid, ma=A.motion, start=V.clone(M.song), prior=M.offline, last=R.last, seen={}, cursor={...ma.ui()};
    const paint={...A.paint.ui()}, video={...vid.ui()}, was=Host.use({encoder:standIn(seen),download:()=>true});
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('vid');
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm'));
      await vid.load(); await H.tick(2);
      C.exec('song.bpm',{value:240});
      const section=M.song.sections[0];
      window.S88Doc.dispatch([O.set(['sections'],Array.from({length:5},()=>({...section,bars:8,repeat:1})))]);
      for (let bar=0;bar<40;bar++) {
        let slot;
        if (bar%2) {
          C.exec('motion.scene',{value:ma.nextScene(M.song)});
          C.exec('motion.new',{independent:1});
          C.exec('motion.add',{kind:'BOX',x:40+bar*5,col:2});
          slot=ma.scene(M.song).slot;
        } else {
          C.exec('paint.new',{}); slot=A.paint.ui().slot;
          C.exec('paint.stroke',{tool:'SOLIDBOX',fg:3,pts:[[10,10],[50+bar,40]]});
        }
        C.exec('vid.place',{ch:0,bar,slot});
      }
      // The last two cuts trade sides halfway through the bar, including
      // a still with a source period much shorter than the pass.
      for (const k of [38,39]) C.exec('vid.mangle',{k,repeat:8,flip:1});
      C.exec('vid.solo',{ch:0});
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('CUTS')));
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      const preview={}, capture=await standIn(preview)({});
      for(let bar=0;bar<40;bar++){
        C.exec('vid.scrub',{step:bar*16+4}); vid.step(3);
        capture.frame(vid.rgba(),bar);
      }
      assert.strictEqual(new Set(preview.frames.map(f=>f.h)).size,40);
      for (const k of [38,39]) {
        C.exec('vid.scrub',{step:k*16+8}); vid.step(3);
        capture.frame(vid.rgba(),k+2);
        assert.notStrictEqual(preview.frames[k].h,preview.frames[k+2].h);
      }
      M.offline=offline;
      const previous=M.lateSteps;
      try {
        M.lateSteps=()=>2;
        const result=await R.start(); assert(result,R.last);
      } finally { M.lateSteps=previous; }
      assert.strictEqual(vid.exportStep,undefined);
      const plan=R.plan({bpm:M.song.bpm,bars:40,fps:seen.cfg.fps});
      assert.strictEqual(seen.frames.length,plan.frames);
      for (let k=0;k<40;k++) {
        for (let frame=plan.frameOfBar(k);frame<plan.frameOfBar(k+1);frame++)
          assert.strictEqual(seen.frames[frame].h,preview.frames[k>=38 && frame-plan.frameOfBar(k)>=seen.cfg.fps/2?k+2:k].h,'picture at bar '+(k+1)+', frame '+frame);
      }
    } finally {
      if (prior) M.offline=prior; else delete M.offline;
      R.last=last; Host.use(was); V.setSong(start); Object.assign(ma.ui(),cursor); H.U.paint=paint; H.U.vid=video; H.page('notes');
    }
  };
  T['render: RENDER KARAOKE on SETUP of both screens; with no encoder it is refused and says why; two bars rendered: the chip\'s frames in time with the engine\'s sound, the same twice, the file handed over; STOP'] = async () => {
    const vid = V.vid, start = V.clone(M.song), said = [], was = Host.use({ say: s => { said.push(String(s)); } }); let st0 = M.status;
    const settle = async () => { for (let i = 0; i < 20; ++i) await Promise.resolve(); };
    let restore = null;
    try {
      // ---- its place: SETUP, on HI-RES and LO-RES; a command with a label, a tip and an icon
      C.exec('vid.view', { value: 1 }); H.page('vid');
      assert(H.hit('vid.render') && H.texts.some(x => x.s === 'RENDER KARAOKE') && H.texts.some(x => /A FILM FILE/.test(x.s)), 'HI-RES: the button and its line on SETUP');
      assert(C.tipOf('vid.render', {}).length <= 80 && C.iconOf('vid.render', {}) === 'export' && C.labelOf('vid.render', {}) === 'RENDER KARAOKE', 'the command');
      assert(window.S88V.lo.parity().missing.indexOf('vid.render') < 0, 'LO-RES has a way in to it');
      // ---- no WebCodecs here (node): refused, and it says why; nothing was started
      const dl = []; let enc0 = null;
      st0 = M.status; await C.exec('vid.render', {}); await settle(); await H.tick(2);
      assert(said.some(s => /^RENDER KARAOKE: .*WebCodecs/.test(s)), 'refused, with the reason: ' + said.join(' | '));
      assert(!R.job && /^NOT RENDERED/.test(R.last) && M.status === st0, 'no job left, the line says so');
      H.page('vid'); assert(H.texts.some(x => /^NOT RENDERED/.test(x.s)), 'the page shows it');
      // ---- a song of two bars, the drums on channel 1 with its envelope, karaoke on
      window.S88Doc.dispatch([O.set(['sections'], [Object.assign({}, M.song.sections.find(q => { const sc = M.song.scenes.find(x => x.id === q.scene); return sc && sc.pats[0] >= 0; }) || M.song.sections[0], { bars: 2 })])], { label: 'TEST' });
      // (a plasma and a cycle at their own speed)
      C.exec('vid.fader', { ch: 0, value: 255 }); C.exec('vid.fader', { ch: 1, value: 255 }); C.exec('vid.gen', { ch: 0, value: 1 }); C.exec('vid.speed', { ch: 0, value: 64 }); C.exec('vid.gen', { ch: 1, value: 2 }); C.exec('vid.speed', { ch: 1, value: 64 });
      C.exec('vid.from', { ch: 0, value: 1 }); if (!vid.get(M.song, 0, 'env.on')) C.exec('vid.env', { ch: 0 }); if (!vid.kara(M.song).on) C.exec('vid.kara', {});
      const plan = R.plan({ bpm: M.song.bpm, bars: 2, fps: 30 });
      const run = async () => { const seen = {}, pos = [];
        Object.assign(was, Object.assign(Host.use({ encoder: standIn(seen), download: (name, bytes, mime) => { dl.push({ name, bytes, mime }); return true; } }), was));
        M.offline = async rate => { const e = await offline(rate), st = e.status; e.status = () => { const s = st(); pos.push(s.transport.playing ? s.transport.posSteps : -1); return s; }; return e; };
        const pump = vid.pump, sent = vid.notesSent; st0 = M.status;
        const p = R.start(); assert(R.job && C.labelOf('vid.render', {}) === 'STOP THE RENDER', 'running: the button stops it');
        const out = await p;
        assert(out && !R.job && vid.pump === pump && M.status === st0, 'done: the job gone, the screen\'s clock and status as they were');
        return { seen, pos, out, notes: vid.notesSent - sent }; };
      const a = await run();
      assert.strictEqual(a.seen.cfg.w + 'x' + a.seen.cfg.h + '@' + a.seen.cfg.fps + ',' + a.seen.cfg.rate + ',x' + a.seen.cfg.scale, '320x200@30,48000,x3', 'the encoder asked for the chip\'s picture, three times its size, 48 kHz');
      assert.strictEqual(a.seen.frames.length, plan.frames, 'every frame of the plan'); assert(a.seen.frames.every((f, k) => f.k === k && f.n === 320 * 200 * 4), 'each the chip\'s whole picture, in order');
      assert.strictEqual(a.seen.samples, plan.samples, 'every sample of the plan');
      assert(new Set(a.seen.frames.map(f => f.h)).size > plan.songFrames / 2, 'the picture moves');
      assert(a.notes > 4, 'the drums\' notes reached the chip: ' + a.notes);
      // in time: at frame k the engine is where the plan says the song is (its status is a block or so behind)
      const off = a.pos.slice(1, plan.songFrames).map((p, k) => Math.abs(p - plan.stepAt(k + 1)));
      assert(Math.max(...off) < 0.25, 'the song at each frame within a quarter of a step of the plan: ' + Math.max(...off).toFixed(2));
      assert(a.pos.slice(plan.songFrames + 1).every(p => p < 0), 'stopped at the last bar: the tail is the ring-out');
      const loud = Math.max(...a.seen.peak.slice(0, plan.songFrames)), tail = a.seen.peak[a.seen.peak.length - 1];
      assert(loud > 0.05 && tail < loud / 4, 'it sounds, and has died away by the end: ' + loud.toFixed(3) + ', ' + tail.toFixed(4));
      const name = M.song.name; // (RIVER, unless a test before left another song in)
      assert(/^[A-Z0-9 ]+$/.test(name), 'a plain name: ' + name);
      assert(dl.length === 1 && dl[0].name === name + '.webm' && dl[0].mime === 'video/webm' && dl[0].bytes.length === 4, 'the file handed to the host: ' + JSON.stringify(dl.map(d => d.name)));
      assert(new RegExp('^' + name + '\\.WEBM: 0:0\\d, \\d+ FRAMES').test(R.last) && said.some(s => s.indexOf('Rendered ' + name + '.webm') === 0), 'said, and on the line: ' + R.last);
      // the same again: the chip starts anew, so a render is the same film whatever the screen showed before
      vid.step(3);
      const b = await run();
      assert.deepStrictEqual(b.seen.frames.map(f => f.h), a.seen.frames.map(f => f.h), 'the same pictures twice');
      assert.deepStrictEqual(b.seen.peak, a.seen.peak, 'the same sound twice');
      // ---- STOP: the same button; no file
      { const seen = {}; let n = 0, open = null; const gate = () => ++n === 5 ? new Promise(res => { open = res; }) : Promise.resolve();
        Host.use({ encoder: standIn(seen, gate) }); dl.length = 0;
        const p = R.start(); for (let i = 0; i < 400 && !open; ++i) await H.tick(1);
        assert(open && R.job && R.job.state === 'RENDERING' && R.job.k === 5, 'five frames in');
        H.page('vid'); assert(H.texts.some(x => /^BAR 1 OF 2, \d+%$/.test(x.s)) && H.texts.some(x => x.s === 'STOP THE RENDER'), 'the page shows how far it is');
        await C.exec('vid.render', {}); open();
        assert.strictEqual(await p, null, 'stopped'); assert(!R.job && !dl.length && seen.closed === 1 && /STOPPED/.test(R.last), 'no file, the encoder closed'); }
    } finally {
      delete M.offline; Host.use(was);
      for (let i = 0; i < 40 && JSON.stringify(M.song) !== JSON.stringify(start); ++i) V.undo();
      assert.deepStrictEqual(JSON.stringify(M.song), JSON.stringify(start), 'the song as it was'); H.frames(1); H.page('notes');
    }
  };
  return T;
};
