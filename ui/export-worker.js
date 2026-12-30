// EXPORT's worker (docs/machine/export.md): an engine of its own renders a job off the page's thread, so the music and
// the screen go on.   page -> worker: {roms, job}   {stop: true}
// SMART MIX listens here too: {roms, smart: {song, media, samples, opts}} -> {done: {ops, report}}
//                     worker -> page: {progress}   {done: {name, blob, files, ...}}   {stopped: true}   {error}
'use strict';
try { importScripts('faults.js'); } catch { /* it works without it */ }
const engineTag = self.location?.search || '';
if (self.location && !engineTag) throw Error('Reload Studio');
importScripts('s88engine.js' + engineTag, 'os/doc/gm-table.js', 'os/music/tuning-line.js', 'model.js', 'os/music/octave.js', 'os/music/automata.js',
  'os/doc/ops.js', 'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/edits.js', 'os/doc/cell-music.js',
  'os/doc/lock.js', 'os/doc/heard.js', 'os/doc/note-score.js', 'os/doc/midi-file.js',
  'os/doc/score-marks.js', 'os/doc/zip.js', 'os/doc/musicxml.js', 'export-core.js');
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
    let last = 0, breath = Date.now();
    const progress = (/** @type {number} */ p) => {
      if (p - last >= 0.005 || p === 1 && last < 1) {
        last = p;
        self.postMessage({ progress: p });
      }
    };
    /** @type {IDBDatabase | undefined} */
    let db;
    const readPart = async (/** @type {number} */ id, /** @type {number} */ k) => {
      db ||= await new Promise((ok,no)=>{
        const r=indexedDB.open('stellate88_takes',1);
        r.onsuccess=()=>ok(r.result);
        r.onerror=()=>no(r.error);
      });
      const store = db;
      if (!store) throw Error('Takes database unavailable');
      return new Promise((ok,no)=>{
        const r=store.transaction('parts').objectStore('parts').get([id,k]);
        r.onsuccess=()=>ok(r.result);
        r.onerror=()=>no(r.error);
      });
    };
    if (d.measure) {
      // The renderer reuses these arrays. postMessage snapshots each pair
      // before it is filled again. The final null follows all the samples.
      await X.render(eng, { ...d.job, mix: false }, {
        readPart, samples: (/** @type {Float32Array} */ l, /** @type {Float32Array} */ r) => d.measure.postMessage([l, r]),
        progress
      });
      d.measure.postMessage(null);
      return;
    }
    const r = await X.render(eng, d.job, {
      readPart, sum: true, stopped: () => stop,
      progress,
      rest: () => Date.now() - breath < 100 ? undefined : new Promise(ok => setTimeout(() => { breath = Date.now(); ok(undefined); }, 0)), // (so a stop is heard)
    });
    self.postMessage(r ? { done: X.result(r, d.job), delay:d.job.printDelay } : { stopped: true });
  } catch (err) { self.S88Faults?.error('', err); self.postMessage({ error: String(err && /** @type {any} */ (err).message || err) }); }
};
