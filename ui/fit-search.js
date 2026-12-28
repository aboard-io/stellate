// THE SEARCH FOR A MODEL, shared out: several fit workers score the candidates, the first runs the search, and the page is
// told each time the sound got closer. The song goes on playing: the workers are one fewer than half the processors, and
// at most eight, and this thread only passes numbers.
//   const s = S88FitSearch(count?, spawn?)        the workers (spawn: another way to start one, as the tests do)
//   await s.guess(samples, rate, notes, names)   what instrument it is, of those named: [{ name, p }], the likeliest first
//   await s.fit(model, notes, held, recordings, { evals, stop, seed, better, progress, hold, look })
//                                                 better: told of each improvement. hold: a promise to wait for between rounds.
//                                                 look: only play and measure the instrument as it is
//   s.close()                                     ends them, whatever they were doing
(function (root) {
'use strict';
const J = () => root.S88FitJob;
/** a worker as a function: ask(what, message) gives a promise */
function port() {
  const w = new root.Worker('fit-worker.js?5'), waiting = new Map();
  let n = 0, dead = null;
  const fail = e => { dead = e; for (const q of waiting.values()) q.no(e); waiting.clear(); };
  w.onmessage = ({ data }) => { const q = waiting.get(data.id); waiting.delete(data.id); if (data.error) q?.no(new Error(data.error)); else q?.ok(data.value); };
  w.onerror = e => fail(new Error(e.message || S88L10n.t('ui-fit-search-the-fitter-could-not-start-error')));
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
  async function score(values, pairs, notes, cheap, stop) {
    const n = Math.max(1, ...pairs.map(p => p[0] + 1)), out = new Float64Array(n * notes * P);
    // (a few at a time: a slow note is not waited for, and Stop is soon obeyed)
    const size = Math.max(1, Math.ceil(pairs.length / (ports.length * 3)));
    let next = 0;
    await Promise.all(ports.map(async port => {
      while (next < pairs.length && !stop?.aborted) {
        const mine = pairs.slice(next, next += size), got = await port.ask('score', { pairs: mine.flat(), values, cheap });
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

  async function fit(model, notes, held, recordings, { stop, better, progress, look: only, hold, ...how } = {}) {
    const job = J().job(model, notes, held, how), n = notes.length, index = notes.map((_, i) => i);
    const usable = (await all('open', { job, recordings }))[0].usable;
    if (usable.some(ok => !ok)) throw new Error(S88L10n.t('ui-fit-search-note-value-error', { value: String(usable.indexOf(false)) }));
    const heard = await ports[0].ask('features');
    const away = parts => {
      const d = index.map(i => J().distance(parts, job.weights, i * P)), mean = l => l.length ? l.reduce((a, i) => a + d[i], 0) / l.length : null;
      return { notes: d, fit: mean(index.filter(i => !held.includes(i))), held: mean(held) };
    };
    // What a candidate is, on every note, the ones held back too: they are read here and never searched on.
    async function look(values, halt = stop) {
      const v = Float64Array.from(values);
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
    better?.({ ...start, heard, evals: 0 });
    let best = start, told = 0, done = 0;
    // Late in a search the notes it hears still come closer while the ones held back go away again: the point where those were
    // nearest is what is kept. Read at every improvement, so that it is the same on any machine.
    const turn = { away: held.length ? start.away.held : Infinity, values: null };
    async function unheard(values) {
      const parts = await score(Float64Array.from(values), every([0], held), n, false, stop), d = held.reduce((a, i) => a + J().distance(parts, job.weights, i * P), 0) / held.length;
      if (!stop?.aborted && d < turn.away) Object.assign(turn, { away: d, values: Array.from(values) });
    }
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
      if (r.better) { best = { ...best, values: Array.from(r.best), stale: true }; if (held.length) await unheard(r.best); }
      if (best.stale && performance.now() - told > 330) { const now = await look(best.values); if (!now) break; best = now; told = performance.now(); better?.({ ...best, heard, evals: done }); }
    }
    if (gone) return null;
    // Stopped or finished, the best so far is measured; never end worse than the library's own setting.
    let final = false;
    if (turn.values) best = { ...best, values: turn.values, stale: true };
    if (best.stale) { best = await look(best.values, null); final = true; }
    if (best && best !== start && !(scoreOf(best) < scoreOf(start))) { best = start; final = true; }
    if (final && best) better?.({ ...best, heard, evals: done });
    return { start, best, heard, evals: done, held };
  }
  const find = (samples, rate) => ports[0].ask('find', { samples, rate });
  const guess = (samples, rate, notes, names) => ports[0].ask('guess', { samples, rate, notes, names });
  return { find, guess, fit, workers: count, close() { gone = true; ports.forEach(p => p.close()); } };
};
if (typeof module !== 'undefined') module.exports = root.S88FitSearch;
})(typeof window !== 'undefined' ? window : globalThis);
