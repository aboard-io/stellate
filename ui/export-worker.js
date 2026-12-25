// EXPORT's worker (docs/machine/export.md): an engine of its own renders a job off the page's thread, so the music and
// the screen go on.   page -> worker: {roms, job}   {stop: true}
// SMART MIX listens here too: {roms, smart: {song, media, samples, opts}} -> {done: {ops, report}}
//                     worker -> page: {progress}   {done: {name, blob, files, ...}}   {stopped: true}   {error}
'use strict';
importScripts('s88engine.js?v=100', 'os/doc/note-score.js', 'os/doc/midi-file.js', 'os/doc/musicxml.js', 'export-core.js');
let stop = false;
self.onmessage = async e => {
  const d = e.data || {};
  if (d.stop) { stop = true; return; }
  try {
    if (d.smart) { // (src/stellate88/SmartListen.h: it plays the song to itself, twice, and answers with the changes)
      const X = /** @type {any} */ (self).S88Export, eng = await X.openEngine(/** @type {any} */ (self).S88Engine, d.roms, 48000);
      X.carryIn(eng, d.smart);
      const r = eng.call('smartMixHeard', { ...d.smart.opts, song: d.smart.song });
      self.postMessage(r && Array.isArray(r.ops) ? { done: r } : { error: 'no answer from the engine' });
      return;
    }
    const X = /** @type {any} */ (self).S88Export, eng = await X.openEngine(/** @type {any} */ (self).S88Engine, d.roms, d.job.rate);
    if (d.measure) {
      importScripts('os/app/reference-math.js');
      const meter = /** @type {any} */ (self).referenceMath.meter(eng.rate);
      await X.render(eng, { ...d.job, mix: false }, { samples: meter.push });
      self.postMessage({ done: meter.finish() });
      return;
    }
    let last = 0, breath = Date.now();
    const r = await X.render(eng, d.job, {
      sum: true, stopped: () => stop,
      progress: (/** @type {number} */ p) => { if (p - last >= 0.005 || p === 1) { last = p; self.postMessage({ progress: p }); } },
      rest: () => Date.now() - breath < 100 ? undefined : new Promise(ok => setTimeout(() => { breath = Date.now(); ok(undefined); }, 0)), // (so a stop is heard)
    });
    if (r && d.job.printTrack != null) {
      // The 32-bit writer keeps its WAV header separate from the PCM.
      self.postMessage({ done: new Blob(r.files[0].parts.slice(1)) });
      return;
    }
    self.postMessage(r ? { done: X.packed(r, d.job) } : { stopped: true });
  } catch (err) { self.postMessage({ error: String(err && /** @type {any} */ (err).message || err) }); }
};
