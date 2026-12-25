'use strict';
module.exports = (H, assert) => {
  const { S88:M, S88Doc:doc, S88App:A, S88Host:host } = window;
  const { listen,plan } = A.ants;
  const t = 5, p = 0;
  const notes = s => s.tracks[t].patterns[p].notes;
  const start = () => {
    const pat = M.song.tracks[t].patterns[p];
    const r = plan(pat,M.song);
    assert.notDeepEqual(r.notes,pat.notes);
    listen(t,p,pat,r);
    M.resendSong();
    M.flush();
    const json = H.calls.findLast(([k]) => k === 'setSong')[1];
    assert.deepEqual(notes(JSON.parse(json)),r.notes);
    return json;
  };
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
    tests['ants: '+kind+' job has the written song'] = () => {
      const original = H.clone(notes(M.song));
      try {
        start();
        const job = exporter().plan(M.song,opts);
        assert.deepEqual(notes(job.song),original);
      } finally { listen(); }
    };
  }
  tests['ants: film gets the written song and the video cannot bake preview notes'] = async () => {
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
      assert.deepEqual(notes(film),notes(M.song));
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
  tests['ants: Smart Mix by ear sends the written song to its worker'] = async () => {
    const s = H.clone(M.song);
    for (const tr of s.tracks) if (tr.mode === 4) tr.clips = [];
    doc.load(s);
    try {
      start();
      const heard = await exporter().listen();
      assert.deepEqual(notes(heard),notes(M.song));
    } finally { listen(); }
  };
  tests['ants: Smart Mix has an explicit clean score while auditioning'] = async () => {
    try {
      start();
      for (const opts of [{},{ listen:true }]) {
        await M.smartMix(opts);
        const sent = H.calls.findLast(([k]) => k === 'smartMix')[1];
        assert.deepEqual(notes(JSON.parse(sent.song)),notes(M.song));
      }
    } finally { listen(); }
  };
  for (const kind of ['recording','slicing']) {
    tests['ants: '+kind+' cannot enter history, a saved disk or Jam'] = async () => {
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
        assert.deepEqual(notes(file),notes(old));
        assert.deepEqual(notes(sent.find(m => m.t === 'snapshot').song),notes(old));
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
  tests['ants: host recording retires an audition before reading back'] = async () => {
    try {
      start();
      const count = H.calls.length;
      H.statusPatch = { transport:{ rec:true },songVersion:9 };
      H.frames();
      assert(!M.previewing());
      assert(!H.calls.slice(count).some(([k]) => k === 'getSong'));
      const restore = H.calls.findLast(([k]) => k === 'setSong')[1];
      assert.deepEqual(notes(JSON.parse(restore)),notes(M.song));
      await H.tick(2);
    } finally {
      H.statusPatch = undefined;
      M.transport.rec = false;
      listen();
    }
  };
  tests['ants: capture cannot record a live plan'] = async () => {
    try {
      start();
      assert.equal(await M.startResample(),false);
      assert.equal(await M.loop(0,'REC'),false);
      assert.equal(await M.call('loopCapture',1),false);
      assert.equal(await M.call('tableAct','RECORD'),false);
      assert.equal(await M.call('audioCube',t,'Test'),false);
      assert.equal(await M.recordLane(t,p,'LEVEL',[80]),null);
      assert.equal(await M.grabTape(2,2),-1);
      assert.equal(await M.audioRecord(t,0,1,0),false);
      M.transport.rec = true;
      assert.equal(M.previewPattern(M.song),M.song);
      const current = H.calls.findLast(([k]) => k === 'setSong')[1];
      assert.deepEqual(notes(JSON.parse(current)),notes(M.song));
      await H.tick(2);
      assert.equal(await M.grabTape(5,5),-1);
    } finally { M.transport.rec = false; listen(); }
  };
  tests['ants: shared pattern references cannot revive an old key or scale'] = () => {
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
  tests['ants: an outstanding recording read cannot cross a preview'] = async () => {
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
      H.replyOverride = H.statusPatch = undefined;
      listen();
    }
  };
  return tests;
};
