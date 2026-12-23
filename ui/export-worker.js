// EXPORT's worker (docs/machine/export.md): an engine of its own renders a job off the page's thread, so the music and
// the screen go on.   page -> worker: {roms, job}   {stop: true}
//                     worker -> page: {progress}   {done: {name, blob, files, ...}}   {stopped: true}   {error}
'use strict';
importScripts('s88engine.js?v=69', 'export-core.js');
let stop = false;
self.onmessage = async e => {
  const d = e.data || {};
  if (d.stop) { stop = true; return; }
  try {
    const X = /** @type {any} */ (self).S88Export, eng = await X.openEngine(/** @type {any} */ (self).S88Engine, d.roms, d.job.rate);
    let last = 0, breath = Date.now();
    const r = await X.render(eng, d.job, {
      sum: true, stopped: () => stop,
      progress: (/** @type {number} */ p) => { if (p - last >= 0.005 || p === 1) { last = p; self.postMessage({ progress: p }); } },
      rest: () => Date.now() - breath < 100 ? undefined : new Promise(ok => setTimeout(() => { breath = Date.now(); ok(undefined); }, 0)), // (so a stop is heard)
    });
    self.postMessage(r ? { done: X.packed(r, d.job) } : { stopped: true });
  } catch (err) { self.postMessage({ error: String(err && /** @type {any} */ (err).message || err) }); }
};
