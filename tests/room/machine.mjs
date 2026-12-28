// The room with no page: the song's commands in node (tests/headless.js), a short song to begin from, and every step as a line of SPL.
// All that tests/room does to a song, it does with `did`.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

/** a value as SPL writes it, to the last digit */
export const lit = v => v == null ? 'none' : typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(lit).join(', ')}]`
  : typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${/^[A-Za-z_]\w*$/.test(k) ? k : JSON.stringify(k)}: ${lit(x)}`).join(', ')}}` : String(v);
/** chance from a number that is written down: the same walk every time */
export const dice = seed => { let x = seed >>> 0 || 1; return () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

let made = null;
export const room = () => made || (made = (async () => {
  const say = console.error, H = require('../headless.js').boot(); await H.ready; console.error = say;
  globalThis.document ||= { baseURI: new URL('../../ui/', import.meta.url).href };
  const w = globalThis.window, { S88C: C, S88App: A, S88Doc: Doc, S88Tabletop: T, S88Spl: Spl } = w, M = w.S88;
  // There is no running worklet here. Give a throw its own copy of this
  // song, including its previous landings, and advance it between polls.
  const { engine } = await import('./sound.mjs'), call = M.call;
  let flight;
  M.call = function (cmd, ...args) {
    if (cmd === 'tabletopThrow') return engine().then(e => {
      flight = e;
      e.call('setSong', JSON.stringify(w.S88Hosts.expand(M.song, false)));
      e.render(128 / 48000);
      return e.call(cmd, ...args);
    });
    if (cmd === 'tabletopLies' && flight) {
      for (let i = 0; i < 120; ++i) {
        flight.render(0.1);
        const at = flight.call(cmd, ...args);
        if (at) { flight = null; return at; }
      }
      throw new Error('The throw has not settled in twelve seconds');
    }
    return call.call(this, cmd, ...args);
  };
  const song = () => JSON.stringify(M.song), load = text => { Doc.load(JSON.parse(text)); Object.assign(w.S88State.U, { track: 0, page: 'notes', pad: 0, op: 0 }); H.errors.length = 0; };
  /** one step by a command: { id, args, ok, why, was, now, steps (how many Undos it is), threw } */
  const did = async (id, args = {}) => {
    H.wait(1000); Doc.seal(); // (nobody is so quick that two steps are one)
    const was = song(), before = Doc.history.length, errors = H.errors.length; let r;
    try { r = await C.run(id, args); await H.tick(1); } catch (e) { r = { ok: false, threw: String(e?.stack || e) }; }
    return { id, args, ok: r.ok, why: r.why, was, now: song(), steps: Doc.history.length - before, threw: r.threw || H.errors.slice(errors).join('\n') };
  };
  const line = ([id, args]) => id + Object.entries(C.argsOut(id, args || {})).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}=${lit(v)}`).join('');
  /** a script from the short song: { ok, error, line, now } */
  const script = async src => {
    load(blank); const e = console.error; console.error = () => {};
    try { const r = await Spl.run(src, A.splHost, undefined); await H.tick(1); return { ok: r.ok, error: r.error, line: r.line, now: song() }; } finally { console.error = e; }
  };
  // (eight tracks take four times as long to check as one, and the room is on one)
  await C.exec('song.init', {}, { confirmed: true }); while (M.song.tracks.length > 2) await C.exec('track.remove', { t: M.song.tracks.length - 1 }, { confirmed: true }); H.frames(1);
  const blank = song();
  return { w, H, C, A, Doc, T, M, song, load, did, line, script, blank, fresh: () => load(blank), table: () => A.tabletop() };
})());
