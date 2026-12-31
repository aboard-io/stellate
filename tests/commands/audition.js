'use strict';
// What a room tries on a pattern is heard and nowhere else: not in a file, a saved song, a mix or a recording.
module.exports = (H,assert) => {
  const { S88:M, S88Doc:doc, S88App:A, S88Ops:O } = window;
  if (!('S88L10n' in window)) throw Error('Missing localization');
  const { S88L10n } = window;
  const room = 'audition';
  const source = (/** @type {string} */ file) =>
    require('node:fs').readFileSync(require.resolve('../../ui/'+file+'.js'),'utf8');
  const t = 5, p = 0;
  /** @typedef {{tracks: {patterns: {notes:{n:number}[]}[]}[]}} Score */
  /** @typedef {{audio?:Score, picture?:Score}} Film */
  /** @param {Score} s */
  const notes = s => {
    const pattern = s.tracks[t]?.patterns[p];
    if (!pattern) throw Error('Missing audition pattern');
    return pattern.notes;
  };
  // The status said that the engine's song is another. It is read back when that ends, and in this test, not in the next.
  const settle = async () => {
    H.replyOverride = H.statusPatch = undefined;
    listen();
    H.frames(1);
    await H.tick(2);
  };
  const listen = (t,p,pat,notes) => A.audition.hold('test',notes && { t,p,pat,
    play:song => O.apply(song,O.set(['tracks',t,'patterns',p],{ ...pat,notes })) });
  const start = () => {
    const pat = M.song.tracks[t].patterns[p];
    const first = pat.notes.map(q => ({ ...q,n:q.n+12 }));
    listen(t,p,pat,first);
    M.resendSong();
    M.flush();
    const json = H.calls.findLast(([k]) => k === 'setSong')[1];
    assert.deepEqual(notes(JSON.parse(json)),first);
    return json;
  };
  /** @param {Score} song @param {Score} [original] */
  function clean(song,original = M.song) {
    assert.equal(song.tracks.length,original.tracks.length);
    assert.deepEqual(notes(song),notes(original));
  }
  // Run the real job builders in a private window. Stop before encoding.
  /** @param {Film} [film] */
  function exporter(film) {
    /** @type {{audition:typeof A.audition, exporter?:{run(options:object):Promise<unknown>}}} */
    const app = { audition:A.audition };
    const root = {
      ...Object.fromEntries(['S88TuningLine','S88Octave','S88Lock','S88Heard'].map(name=>[name,Reflect.get(window,name)])),
      S88App:app, S88Doc:doc, S88Host:{ say() {} },
      S88C:{ exec(/** @type {string} */ id, /** @type {object} */ o) {
        assert.equal(id,'song.export');
        if (!app.exporter) throw Error('Missing exporter');
        return app.exporter.run(o);
      } },
      S88:{ ...M },S88L10n,
      S88Web:{ engineTag:'?v=test', exportRoms:async () => ({}) },
    };
    class Worker {
      constructor(/** @type {string} */ url) { assert.equal(url,'export-worker.js?v=test'); }
      /** @type {((event:{data:{stopped:true}|{done:Score}}) => void) | undefined} */
      onmessage;
      /** @param {{job:{song:Score},smart?:never}|{smart:{song:Score},job?:never}} message */
      postMessage({ smart,job }) {
        if (!this.onmessage) throw Error('Missing worker listener');
        if (job) {
          if (!film) throw Error('Unexpected film job');
          film.audio=job.song; this.onmessage({ data:{ stopped:true } }); return;
        }
        this.onmessage({ data:{ done:smart.song } }); }
      terminate() {}
    }
    for (const file of ['export-core','export-page']) {
      new Function('window','globalThis','Worker',source(file))(root,root,Worker);
    }
    return root.S88ExportPage;
  }
  /** @type {Record<string, () => void | Promise<void>>} */
  const tests = {};
  for (const [kind,opts] of Object.entries({
    WAV:{ mix:true }, MIDI:{ mix:false,midi:'played' },
    MusicXML:{ mix:false,musicxml:'written' },
  })) {
    tests[room+': '+kind+' job has the written song'] = async () => {
      const original = H.clone(M.song);
      try {
        start();
        const job = await exporter().plan(M.song,opts);
        clean(job.song,original);
      } finally { listen(); }
    };
  }
  tests[room+': film cuts the written score and sends only that score to the audio worker'] = async () => {
    const s=H.clone(M.song);
    for (const tr of s.tracks) if (tr.mode===4) tr.clips=[];
    doc.load(s);
    const original=H.clone(M.song);
    /** @type {Film} */
    const film={};
    /** @type {{go?:() => Promise<void>}} */
    const button={};
    // Drive the video-only export button. Stop at the worker, before decoding or drawing.
    /** @param {string} [_] @param {{'data-k'?:string, onclick?:()=>Promise<void>} | null} [a] */
    const h=(_,a) => {
      if (a?.['data-k']==='exgo' && a.onclick) button.go=a.onclick;
      return { append(){}, addEventListener(){}, replaceChildren(){}, setAttribute(){},
        classList:{ toggle(){} }, firstChild:{ style:{} } };
    };
    try {
      start();
      assert.notDeepEqual(notes(M.previewPattern(M.song)),notes(original));
      /** @type {{export?:(el:ReturnType<typeof h>, controls:object)=>Promise<{paint():void}>}} */
      const made={};
      const root={
        S88:M, S88ExportPage:exporter(film), S88Web:{ exportRoms(){} },
        S88L10n, S88Units:{ bytes:String,percent:String }, S88Plain:{ h, choice:h },
        S88Rooms:{ made, need(){}, title(){} }, S88VideoEngine:{}, S88NewSchool:{},
        S88Video:{ project:()=>({ scenes:[{}] }) },
        S88App:{ eras:()=>[], eraNow:()=>null, film:{ cut(/** @type {Score} */ song){ film.picture=song; } } },
      };
      new Function('window','localStorage','innerWidth',source('room-export'))(root,{ getItem:()=>JSON.stringify({ video:true,mix:false }) },800);
      if (!made.export) throw Error('Missing export room');
      const page=await made.export(h(),{
        keep:(/** @type {()=>unknown} */ f)=>f(), bars:()=>original.sections.length, secName:()=>'', secStart:(/** @type {number} */ k)=>k, secBars:()=>1,
        X:{ videoMods(){} },
      });
      page.paint();
      if (!button.go) throw Error('Missing video export button');
      await button.go();
      if (!film.picture || !film.audio) throw Error('Missing film score');
      clean(film.picture,original);
      clean(film.audio,original);
      H.replyOverride=(/** @type {string} */ k)=>k==='render'?notes(M.previewPattern(M.song)):undefined;
      assert.notDeepEqual(await M.call('render',t,p),notes(M.previewPattern(M.song)));
    } finally { H.replyOverride=undefined; listen(); }
  };
  tests[room+': Smart Mix by ear sends the written song to its worker'] = async () => {
    const s = H.clone(M.song);
    for (const tr of s.tracks) if (tr.mode === 4) tr.clips = [];
    doc.load(s);
    try {
      start();
      const heard = await exporter().listen();
      clean(heard);
    } finally { listen(); }
  };
  tests[room+': Smart Mix has an explicit clean score while auditioning'] = async () => {
    try {
      start();
      for (const opts of [{},{ listen:true }]) {
        await M.smartMix(opts);
        const sent = H.calls.findLast(([k]) => k === 'smartMix')[1];
        clean(JSON.parse(sent.song));
      }
    } finally { listen(); }
  };
  for (const kind of ['recording','slicing']) {
    tests[room+': '+kind+' cannot enter history, a saved disk or Jam'] = async () => {
      const channel = global.BroadcastChannel, sent = [];
      global.BroadcastChannel = class {
        postMessage(m) { sent.push(m); }
        close() {}
      };
      const old = H.clone(M.song), depth = doc.history.length;
      try {
        A.jam.join();
        const json = start();
        H.replyOverride = k => k === 'getSong' ? json : undefined;
        const count = H.calls.length;
        if (kind === 'slicing') await M.slicesToKit(0,1);
        else {
          H.statusPatch = { songVersion:1 };
          H.frames(1);
          await H.tick(2);
        }
        A.jam.syncSong();
        const file = await H.L.songFromPNG(await H.L.songPNG());
        clean(file,old);
        clean(sent.find(m => m.t === 'snapshot').song,old);
        assert(!sent.some(m => m.t === 'ops'));
        assert.deepEqual(M.song,old);
        assert.equal(doc.history.length,depth);
        assert(!H.calls.slice(count).some(([k]) => ['getSong','slicesToKit'].includes(k)));
      } finally {
        A.jam.leave();
        global.BroadcastChannel = channel;
        H.replyOverride = H.statusPatch = undefined;
        listen();
      }
    };
  }
  tests[room+': host recording retires an audition before reading back'] = async () => {
    try {
      start();
      const count = H.calls.length;
      H.statusPatch = { transport:{ rec:true },songVersion:9 };
      H.frames();
      assert(!M.previewing());
      assert(!H.calls.slice(count).some(([k]) => k === 'getSong'));
      const restore = H.calls.findLast(([k]) => k === 'setSong')[1];
      clean(JSON.parse(restore));
      await H.tick(2);
    } finally {
      M.transport.rec = false;
      await settle();
    }
  };
  tests[room+': capture cannot record a live plan'] = async () => {
    try {
      start();
      assert.equal(await M.startResample(),false);
      assert.equal(await M.loop(0,'REC'),false);
      assert.equal(await M.loopKeep(0,t,0),-1);
      assert.equal(await M.call('loopCapture',1),false);
      assert.equal(await M.call('tableAct','RECORD'),false);
      assert.equal(await M.call('audioCube',t,'Test'),false);
      assert.equal(await M.recordLane(t,p,'LEVEL',[80]),null);
      assert.equal(await M.grabTape(2,2),-1);
      assert.equal(await M.audioRecord(t,0,1,0),false);
      M.transport.rec = true;
      assert.equal(M.previewPattern(M.song),M.song);
      const current = H.calls.findLast(([k]) => k === 'setSong')[1];
      clean(JSON.parse(current));
      await H.tick(2);
      assert.equal(await M.grabTape(5,5),-1);
    } finally { M.transport.rec = false; listen(); }
  };
  tests[room+': shared pattern references cannot revive an old key or scale'] = () => {
    try {
      start();
      for (const edit of [{ key:7 },{ scale:'MAJOR' }]) {
        const s = { ...M.song,...edit };
        assert.equal(M.previewPattern(s),s);
      }
      doc.load(M.song);
      assert.equal(M.previewPattern(M.song),M.song);
    } finally { listen(); }
  };
  tests[room+': an outstanding recording read cannot cross a preview'] = async () => {
    const original = H.clone(M.song);
    const other = H.clone(M.song);
    const first = notes(other)[0];
    if (!first) throw Error('Missing test note');
    first.n = 80;
    H.replyOverride = k => k === 'getSong' ? JSON.stringify(other) : undefined;
    try {
      await H.tick(2);
      const index = H.calls.length;
      H.statusPatch = { songVersion:3 };
      H.frames(1);
      assert(H.calls.slice(index).some(([k]) => k === 'getSong'));
      start();
      await H.tick(2);
      assert.deepEqual(M.song,original);
      listen();
      M.flush();
      assert.equal(await M.slicesToKit(0,1),false);
      await H.tick(2);
      assert(await M.slicesToKit(0,1));
      assert.equal(notes(M.song)[0]?.n,80);
    } finally {
      await settle();
    }
  };
  return tests;
};
