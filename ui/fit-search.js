// THE SEARCH FOR A MODEL, shared out: several fit workers score the candidates, the first runs the search, and the page is
// told each time the sound got closer. The song goes on playing: the workers are one fewer than half the processors, and
// at most eight, and this thread only passes numbers.
//   const s = S88FitSearch(count?, spawn?)        the workers (spawn: another way to start one, as the tests do)
//   await s.rank(models, notes, recordings, stop) instruments as they are, nearest first: [{ model, distance }]
//   await s.nearest(models, notes, recordings, { stop, progress, trying })  the same, the nearest dozen tried for a moment each
//   await s.fit(model, notes, held, recordings, { evals, stop, seed, better, progress, hold, look })
//                                                 better: told of each improvement. hold: a promise to wait for between rounds.
//                                                 look: only play and measure the instrument as it is
//   s.close()                                     ends them, whatever they were doing
(function (root) {
'use strict';
const J = () => root.S88FitJob;
/** a worker as a function: ask(what, message) gives a promise */
function port() {
  const w = new root.Worker('fit-worker.js?2'), waiting = new Map();
  let n = 0, dead = null;
  const fail = e => { dead = e; for (const q of waiting.values()) q.no(e); waiting.clear(); };
  w.onmessage = ({ data }) => { const q = waiting.get(data.id); waiting.delete(data.id); if (data.error) q?.no(new Error(data.error)); else q?.ok(data.value); };
  w.onerror = e => fail(new Error(e.message || 'The fitter could not start.'));
  return {
    ask: (ask, message = {}) => new Promise((ok, no) => { if (dead) return no(dead); waiting.set(++n, { ok, no }); w.postMessage({ id: n, ask, ...message }); }),
    close() { w.terminate(); fail(new DOMException('Stopped', 'AbortError')); }
  };
}
const cores = () => Math.max(1, Math.min(8, Math.floor((root.navigator?.hardwareConcurrency || 4) / 2) - 1));

root.S88FitSearch = function (count = cores(), spawn = port) {
  const ports = Array.from({ length: count }, spawn), P = J().PARTS;
  let gone = false;
  const all = (ask, message) => Promise.all(ports.map(p => p.ask(ask, message)));
  /** every (candidate, note) pair scored, wherever there is a free worker: parts by candidate, then note */
  async function score(values, pairs, notes, cheap, stop, ask = 'score', extra = {}) {
    const n = Math.max(1, ...pairs.map(p => p[0] + 1)), out = new Float64Array(n * notes * P);
    // (a few at a time: a slow note is not waited for, and Stop is soon obeyed)
    const size = Math.max(1, Math.ceil(pairs.length / (ports.length * 3)));
    let next = 0;
    await Promise.all(ports.map(async port => {
      while (next < pairs.length && !stop?.aborted) {
        const mine = pairs.slice(next, next += size), got = await port.ask(ask, { pairs: mine.flat(), values, cheap, ...extra });
        mine.forEach(([k, i], q) => out.set(got.subarray(q * P, (q + 1) * P), (k * notes + i) * P));
      }
    }));
    return out;
  }
  const every = (candidates, notes) => candidates.flatMap(k => notes.map(i => [k, i]));
  const waitHold = (hold, stop) => {
    if (!hold || stop?.aborted) return;
    const p = hold(stop);
    if (!p || !stop) return p;
    return new Promise((ok, no) => {
      const done = () => ok();
      stop.addEventListener('abort', done, { once: true });
      Promise.resolve(p).then(() => { stop.removeEventListener('abort', done); ok(); }, e => { stop.removeEventListener('abort', done); no(e); });
    });
  };
  const scoreOf = q => (q.away.held != null ? q.away.held : q.away.fit);

  async function rank(models, notes, recordings, stop) {
    const sum = models.map(() => []);
    for (const { job, who } of J().ranking(models, notes)) {
      if (stop?.aborted) return [];
      await all('open', { job, recordings, refOf: who.map(([, i]) => i) });
      const parts = await score(new Float64Array(0), every([0], who.map((_, i) => i)), who.length, false, stop, 'scoreRank', { detilt: true });
      if (stop?.aborted) return [];
      who.forEach(([k], i) => sum[k].push(J().distance(parts, job.weights, i * P)));
    }
    return models.map((model, k) => ({ model, distance: sum[k].reduce((a, b) => a + b, 0) / Math.max(1, sum[k].length) + J().unlike(model, notes) })).sort((a, b) => a.distance - b.distance);
  }

  async function fit(model, notes, held, recordings, { stop, better, progress, look: only, hold, quiet = false, ...how } = {}) {
    const job = J().job(model, notes, held, how), n = notes.length, index = notes.map((_, i) => i);
    const usable = (await all('open', { job, recordings }))[0].usable;
    if (usable.some(ok => !ok)) throw new Error('note ' + usable.indexOf(false));
    const heard = quiet ? null : await ports[0].ask('features');
    const away = parts => {
      const d = index.map(i => J().distance(parts, job.weights, i * P)), mean = l => l.length ? l.reduce((a, i) => a + d[i], 0) / l.length : null;
      return { notes: d, fit: mean(index.filter(i => !held.includes(i))), held: mean(held) };
    };
    // What a candidate is, on every note, the ones held back too: they are read here and never searched on.
    async function look(values, halt = stop) {
      const v = Float64Array.from(values);
      if (quiet) {
        const parts = await score(v, every([0], index), n, false, halt);
        if (halt?.aborted) return null;
        return { values: Array.from(v), away: away(parts), played: [], parts };
      }
      const played = await Promise.all(index.map(i => ports[i % ports.length].ask('hear', { values: v, note: i })));
      if (halt?.aborted) return null;
      let parts;
      if (played.every(q => q?.parts)) {
        parts = new Float64Array(n * P);
        played.forEach((q, i) => parts.set(q.parts, i * P));
      } else {
        parts = await score(v, every([0], index), n, false, halt);
        if (halt?.aborted) return null;
      }
      return { values: Array.from(v), away: away(parts), played, parts };
    }
    const from = await look(job.dims.map(d => d.x0));
    if (!from) return null;
    const start = { ...from, values: null }; // (the library's own preset, as it is)
    if (only) return { start, best: start, heard, evals: 0, held };
    await ports[0].ask('begin', { parts: from.parts });
    if (!quiet) better?.({ ...start, heard, evals: 0 });
    let best = start, told = 0, done = 0;
    for (let ask; !stop?.aborted && (ask = await ports[0].ask('ask'));) {
      await waitHold(hold, stop);
      if (stop?.aborted) break;
      const k = Array.from({ length: ask.n }, (_, i) => i), cheap = await score(ask.values, every(k, ask.cheap), n, true, stop);
      if (stop?.aborted) break;
      const which = await ports[0].ask('tellCheap', { parts: cheap });
      const full = await score(ask.values, every(which, ask.full), n, false, stop);
      if (stop?.aborted) break;
      const packed = new Float64Array(which.length * n * P);
      which.forEach((c, i) => packed.set(full.subarray(c * n * P, (c + 1) * n * P), i * n * P));
      const r = await ports[0].ask('tellFull', { which, parts: packed });
      done = r.evals;
      progress?.(Math.min(1, done / job.maxEvals));
      // Heard at most three times a second, and always the last.
      if (r.better) best = { ...best, values: Array.from(r.best), stale: true };
      if (!quiet && best.stale && performance.now() - told > 330) { const now = await look(best.values); if (!now) break; best = now; told = performance.now(); better?.({ ...best, heard, evals: done }); }
    }
    if (gone) return null;
    // Stopped or finished, the best so far is measured; never end worse than the library's own setting.
    let final = false;
    if (best.stale) { best = await look(best.values, null); final = true; }
    if (best && best !== start && !(scoreOf(best) < scoreOf(start))) { best = start; final = true; }
    if (final && !quiet && best) better?.({ ...best, heard, evals: done });
    return { start, best, heard, evals: done, held };
  }
  /** Where to begin: every instrument as it is, then a diverse shortlist given a short search and judged on one common metric. */
  async function nearest(models, notes, recordings, { stop, progress, hold, trying } = {}) {
    const all = await rank(models, notes, recordings, stop);
    if (stop?.aborted || !all.length) return [];
    const tried = J().shortlist(all, 10), index = notes.map((_, i) => i);
    for (const [i, r] of tried.entries()) {
      trying?.(r.model);
      progress?.((i + 1) / (tried.length + 1));
      const got = await fit(r.model, notes, [], recordings, { stop, hold, evals: 48, stale: 1, pull: 3, quiet: true });
      if (stop?.aborted || !got) return [];
      const v = Float64Array.from(got.best.values ?? J().dims(r.model.op).map(d => d.x0));
      const parts = await score(v, every([0], index), notes.length, false, stop, 'scoreRank', { detilt: false });
      if (stop?.aborted) return [];
      const d = index.reduce((a, q) => a + J().distance(parts, J().RANK_WEIGHTS, q * P), 0) / Math.max(1, index.length);
      r.near = d + J().unlike(r.model, notes);
    }
    const done = new Set(tried);
    return [...tried.sort((a, b) => a.near - b.near), ...all.filter(r => !done.has(r))];
  }
  const find = (samples, rate) => ports[0].ask('find', { samples, rate });
  return { find, rank, nearest, fit, workers: count, close() { gone = true; ports.forEach(p => p.close()); } };
};
if (typeof module !== 'undefined') module.exports = root.S88FitSearch;
})(typeof window !== 'undefined' ? window : globalThis);
