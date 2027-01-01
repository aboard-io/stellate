// The machine without a screen, for the manual's tools: tests/headless.js booted once, and one script run in it from an
// empty song as a document's cell runs it. Used by facts.mjs, probe.mjs, ref.mjs and tests/manual.test.mjs.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

/** a command that waits for something the screen would do never ends here */
const LIMIT = 60000;
let booted = null;
/** { w, H, A, C, Doc, Spl, run } */
export function machine() {
  return booted || (booted = (async () => {
    const say = console.error, H = require('../../tests/headless.js').boot(); await H.ready; console.error = say;
    H.M.offline = require('../spl-engine.js'); // (a test in a cell may listen: docs/SPL-TESTS.md)
    const w = globalThis.window, A = w.S88App, C = w.S88C, Doc = w.S88Doc, Spl = w.S88Spl;
    // A manual tool can load SPL before the document operations exist.
    w.S88Racks.setSpl(Spl);
    /** @template T @param {() => Promise<T>} f */
    const quiet = async f => { const e = console.error; console.error = () => {}; try { return await f(); } finally { console.error = e; } };
    /** a script from an empty song: { ok, out, error, line, before, after }; `script`: run as a file is, not as lines at a console (its limits, and a name made twice) */
    /** @param {string} src @param {{host?:object,script?:boolean}} [o] */
    const run = (src, o = {}) => quiet(async () => {
      // Studio commands can leave their own command scope active across song loads.
      const U = w.S88State.U;
      if (U.room.id) await C.exec('studio.leave', {}, { confirmed: true });
      // What an earlier script left sounding in place of the song goes too, and the sketch it had open.
      for (const id of ['playground.close', 'design.genre.hearStop']) await C.exec(id, {}, { confirmed: true });
      U.design = app.clone(design);
      w.S88Doc.load(w.S88App.clone(blank)); Object.assign(U, { track: 0, page: 'notes', pad: 0, op: 0 }); U.arrange.at = 0;
      for (const name of ['counterpoint', 'harmony', 'bass', 'drums']) await C.exec('course.forget', { name }, { confirmed: true }); // (a course keeps its drafts from one run to the next)
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const before = JSON.stringify(w.S88.song); let r, timer; Doc.begin();
      const host = { ...A.splHost, ...(o.host || {}) }, tested = !!Spl.parse(src).tests?.length, sess = o.script && !tested ? undefined : { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
      const all = async () => { const one = await Spl.run(src, host, sess); return one.ok && tested ? w.S88SplTest.typed(src, host, sess, one) : one; }; // (a test in it is run too, and finds in the session what the script made)
      try { r = await Promise.race([all(), new Promise(f => { timer = setTimeout(() => f({ ok: false, error: 'it did not end in ' + LIMIT / 1000 + ' seconds', line: 0 }), LIMIT); })]); } finally { clearTimeout(timer); Doc.end(); }
      return { ok: r.ok, out: r.out || [], error: r.error || '', line: r.line || 0, before, after: JSON.stringify(w.S88.song) };
    });
    const app = Reflect.get(w, 'S88App'), blank = app.clone(Reflect.get(w, 'S88').song), design = app.clone(Reflect.get(w, 'S88State').U.design);
    return { w, H, A, C, Doc, Spl, run, quiet };
  })());
}

/** an SPL literal for a value */
export function lit(v) {
  if (v === null || v === undefined) return 'none';
  if (typeof v === 'string') return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  if (Array.isArray(v)) return '[' + v.map(lit).join(', ') + ']';
  if (typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => (/^[A-Za-z_]\w*$/.test(k) ? k : lit(k)) + ': ' + lit(x)).join(', ') + '}';
  if (typeof v === 'number' && !Number.isInteger(v)) return String(+v.toFixed(4));
  return String(v);
}
/** what differs between two songs: [[path, was, now]], the first `most` of them */
export function diff(a, b, most = 6) {
  const out = [], walk = (x, y, at) => {
    if (out.length > 200 || x === y) return;
    const o = v => v && typeof v === 'object';
    if (!o(x) || !o(y) || Array.isArray(x) !== Array.isArray(y)) { out.push([at, x, y]); return; }
    if (Array.isArray(x) && x.length !== y.length) { out.push([at + ' length', x.length, y.length]); if (Math.abs(x.length - y.length) > 0) return; }
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], Array.isArray(x) ? at + '[' + k + ']' : at + '.' + k);
  };
  walk(a, b, 'song'); return Object.assign(out.slice(0, most), { total: out.length });
}
