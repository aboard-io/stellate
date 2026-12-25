// One worker of the model fitter: s88fit.wasm (tools/fit/fit_wasm.cpp, wasm/build_fit.sh) and what it is asked. Every
// worker holds the same job and the same recorded notes, and scores the candidates it is sent; the first also runs the
// search. ui/fit-search.js asks. Nothing is shared between them, so no page needs special headers for it.
(function () {
'use strict';
/** what the module answers, as one function of a message. fit: the module, ready */
function answers(fit) {
  const P = fit._s88fit_parts();
  let notes = 0, dims = 0, had = 0, held = 0;
  // one block of memory, grown as needed, for whatever goes in or out
  const room = bytes => { if (bytes > held) { fit._free(had); had = fit._malloc(bytes); held = bytes; } return had; };
  const text = p => JSON.parse(fit.UTF8ToString(p));
  const put = (values, at = room(values.length * 8)) => { fit.HEAPF64.set(values, at >> 3); return at; };
  return {
    /** the notes of a whole recording (ui/fit-notes.js) */
    find: ({ samples, rate }) => globalThis.S88FitNotes.find(samples, rate),
    open({ job, recordings, refOf }) {
      const json = JSON.stringify(job), n = fit.lengthBytesUTF8(json) + 1, at = fit._malloc(n);
      fit.stringToUTF8(json, at, n);
      notes = fit._s88fit_open(at);
      fit._free(at);
      if (notes < 0) throw new Error('The fitter cannot read its job.');
      dims = job.dims.length;
      if (refOf) {
        const first = new Map(), usable = [];
        for (let i = 0; i < refOf.length; ++i) {
          const r = refOf[i];
          if (first.has(r)) {
            const [src, ok] = first.get(r);
            fit._s88fit_copy_ref(i, src);
            usable.push(ok);
          } else {
            const x = recordings[r], p = fit._malloc(Math.max(4, x.length * 4));
            if (x.length) fit.HEAPF32.set(x, p >> 2);
            const ok = !!fit._s88fit_recording(i, p, x.length);
            fit._free(p);
            first.set(r, [i, ok]);
            usable.push(ok);
          }
        }
        return { usable };
      }
      const usable = recordings.map((x, i) => {
        const p = fit._malloc(Math.max(4, x.length * 4));
        if (x.length) fit.HEAPF32.set(x, p >> 2);
        const ok = fit._s88fit_recording(i, p, x.length);
        fit._free(p);
        return !!ok;
      });
      return { usable };
    },
    features: () => Array.from({ length: notes }, (_, i) => text(fit._s88fit_features(i))),
    /** pairs: [candidate, note] flat; values: the candidates' settings, one after another */
    score({ pairs, values, cheap }) {
      const n = pairs.length / 2, out = new Float64Array(n * P), at = room((dims + P) * 8);
      for (let i = 0; i < n; ++i) {
        if (dims) fit.HEAPF64.set(values.subarray(pairs[2 * i] * dims, (pairs[2 * i] + 1) * dims), at >> 3);
        fit._s88fit_eval(at, pairs[2 * i + 1], cheap ? 1 : 0, at + dims * 8);
        out.set(fit.HEAPF64.subarray((at >> 3) + dims, (at >> 3) + dims + P), i * P);
      }
      return out;
    },
    /** room- and noise-robust parts for instrument guessing */
    scoreRank({ pairs, values, detilt }) {
      const n = pairs.length / 2, out = new Float64Array(n * P), at = room((dims + P) * 8);
      for (let i = 0; i < n; ++i) {
        if (dims) fit.HEAPF64.set(values.subarray(pairs[2 * i] * dims, (pairs[2 * i] + 1) * dims), at >> 3);
        fit._s88fit_eval_rank(at, pairs[2 * i + 1], detilt ? 1 : 0, at + dims * 8);
        out.set(fit.HEAPF64.subarray((at >> 3) + dims, (at >> 3) + dims + P), i * P);
      }
      return out;
    },
    /** one note as this candidate plays it: its samples, features and score parts */
    hear({ values, note }) {
      const at = put(values, room((dims + P) * 8)), features = text(fit._s88fit_hear(at, note));
      fit._s88fit_hear_parts(at + dims * 8);
      const parts = fit.HEAPF64.slice((at >> 3) + dims, (at >> 3) + dims + P);
      const p = fit._s88fit_audio() >> 2;
      return { features, audio: fit.HEAPF32.slice(p, p + fit._s88fit_audio_length()), parts };
    },
    begin({ parts }) { fit._s88fit_begin(put(parts)); return true; },
    ask() {
      if (fit._s88fit_done()) return null;
      const n = fit._s88fit_ask(), values = new Float64Array(n * dims);
      for (let k = 0; k < n; ++k) { const p = fit._s88fit_candidate(k) >> 3; values.set(fit.HEAPF64.subarray(p, p + dims), k * dims); }
      const want = cheap => Array.from({ length: notes }, (_, i) => i).filter(i => fit._s88fit_wanted(i, cheap));
      return { n, values, cheap: want(1), full: want(0) };
    },
    tellCheap({ parts }) {
      const at = room(parts.length * 8 + 512), list = at + parts.length * 8;
      put(parts, at);
      const n = fit._s88fit_tell_cheap(at, list);
      return Array.from(fit.HEAP32.subarray(list >> 2, (list >> 2) + n));
    },
    tellFull({ which, parts }) {
      const at = room(parts.length * 8 + Math.max(256, which.length * 4)), list = at + parts.length * 8;
      put(parts, at);
      fit.HEAP32.set(which, list >> 2);
      const better = !!fit._s88fit_tell_full(list, at, which.length), p = fit._s88fit_best() >> 3;
      return { better, evals: fit._s88fit_evals(), cost: fit._s88fit_cost(), best: fit.HEAPF64.slice(p, p + dims) };
    }
  };
}
if (typeof module !== 'undefined') { require('./fit-notes.js'); module.exports = answers; return; }
const w = /** @type {any} */ (self);
w.importScripts('s88fit.js?1', 'fit-notes.js?2');
let ready = null;
const init = () => (ready ||= w.S88Fit({ locateFile: () => 's88fit.wasm?1' }).then(answers));
w.onmessage = async ({ data: { id, ask, ...rest } }) => {
  try {
    const value = ask === 'find' ? globalThis.S88FitNotes.find(rest.samples, rest.rate) : (await init())[ask](rest);
    const xfer = [];
    if (value?.audio) xfer.push(value.audio.buffer);
    if (value?.parts) xfer.push(value.parts.buffer);
    if (!xfer.length && value?.buffer) xfer.push(value.buffer);
    w.postMessage({ id, value }, xfer);
  } catch (e) { w.postMessage({ id, error: String(e?.message || e) }); }
};
})();
