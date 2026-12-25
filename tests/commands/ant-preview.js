'use strict';
// Exercise both the in-place plan and the five added playback tracks.
module.exports = (H,assert) => ({
  ...suite(H,assert,'ants'),
  ...suite(H,assert,'bad translator'),
});
function suite(H,assert,room) {
  const { S88:M, S88Doc:doc, S88App:A, S88Host:host } = window;
  const ants = room === 'ants';
  const { listen } = ants ? A.ants : A.mishear;
  const plan = ants ? A.ants.plan : A.mishear.pass;
  const t = 5, p = 0;
  const notes = s => s.tracks[t].patterns[p].notes;
  // The status said that the engine's song is another. It is read back when that ends, and in this test, not in the next.
  const settle = async () => {
    H.replyOverride = H.statusPatch = undefined;
    listen();
    H.frames(1);
    await H.tick(2);
  };
  const start = () => {
    const pat = M.song.tracks[t].patterns[p];
    const r = plan(pat,M.song);
    const first = ants ? r.notes : r.players[0].notes;
    assert.notDeepEqual(first,pat.notes);
    listen(t,p,pat,r);
    M.resendSong();
    M.flush();
    const json = H.calls.findLast(([k]) => k === 'setSong')[1];
    const live = JSON.parse(json);
    assert.equal(live.tracks.length,M.song.tracks.length+(ants ? 0 : 5));
    assert.deepEqual(ants ? notes(live) : live.tracks.at(-5).patterns[0].notes,first);
    return json;
  };
  function clean(song,original = M.song) {
    assert.equal(song.tracks.length,original.tracks.length);
    assert.deepEqual(notes(song),notes(original));
  }
  // Run the real job builders in a private window. Stop before encoding.
  function exporter() {
    const root = {
      S88:{ ...M },S88L10n:window.S88L10n,
      S88Web:{ exportRoms:async () => ({}) },
    };
    class Worker {
      postMessage({ smart }) { this.onmessage({ data:{ done:smart.song } }); }
      terminate() {}
    }
    for (const file of ['export-core','export-page']) {
      const path = require.resolve('../../ui/'+file+'.js');
      const source = require('node:fs').readFileSync(path,'utf8');
      new Function('window','globalThis','Worker',source)(root,root,Worker);
    }
    return root.S88ExportPage;
  }
  const tests = {};
  for (const [kind,opts] of Object.entries({
    WAV:{ mix:true }, MIDI:{ mix:false,midi:'played' },
    MusicXML:{ mix:false,musicxml:'written' },
  })) {
    tests[room+': '+kind+' job has the written song'] = () => {
      const original = H.clone(M.song);
      try {
        start();
        const job = exporter().plan(M.song,opts);
        clean(job.song,original);
      } finally { listen(); }
    };
  }
  tests[room+': film gets the written song and the video cannot bake preview notes'] = async () => {
    const s = H.clone(M.song);
    for (const tr of s.tracks) if (tr.mode === 4) tr.clips = [];
    doc.load(s);
    const prior = M.offline, last = A.render.last;
    const was = host.use({ encoder:async () => ({}) });
    let film;
    M.offline = () => ({
      call(k,json) {
        if (k === 'setSong') film = JSON.parse(json);
        return false; // stop at the offline engine boundary
      },
    });
    try {
      start();
      await A.render.start();
      assert(film,A.render.last);
      clean(film);
      H.replyOverride = k => k === 'render' ? notes(M.previewPattern(M.song)) : undefined;
      assert.notDeepEqual(await M.call('render',t,p),notes(M.previewPattern(M.song)));
    } finally {
      M.offline = prior;
      A.render.last = last;
      host.use(was);
      H.replyOverride = null;
      listen();
    }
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
    notes(other)[0].n = 80;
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
      assert.equal(notes(M.song)[0].n,80);
    } finally {
      await settle();
    }
  };
  return tests;
}
