// THE REHEARSAL (docs/SOUND-BUFFER.md). The first time each part of the engine runs, the browser stops to compile it: 7 ms at a
// string quartet's first note, where a block has 2.7. So a song that brings in a sound this page has not made yet is first played to
// nobody, faster than it sounds, on an offline context's own thread. The page's audio worklets share what the browser has compiled,
// so the engine that is heard finds it ready. (A Worker's does not reach them: measured.)
//   every sound is struck once first, so that a Play that waits need wait only for that (ui/worklet.js rehearse)
//   it ends by its own clock, and whatever goes wrong the song is played without one
// Defines window.S88Rehearsal.
(root => {
'use strict';
const X = /** @type {any} */ ({});
/** how much is played, seconds, and the milliseconds it may take: less on a phone, where it is the same few cores */
X.WHOLE = { seconds: 12, ms: 6000 };
X.SMALL = { seconds: 1.5, ms: 1500 };
X.PHONE_MEMORY_MB = 64;
X.IDLE_CLOSE_MS = 30000;
X.PHONE_IDLE_CLOSE_MS = 15000;
const TRIES = 2, SLACK = 3000; // (a sound that is not heard is tried twice; ms for the engine to be made ready)

// what a sound runs, told from its values: its words (the kinds of its parts), its choices, and which of its amounts are in use
const CHOICE = /^(wave|algo|mode|law|panMode|filter|filter2|board|micPair|glideMode)$/;
const NAMES = /^(name|color|id|table|sample)$/; // (another table is the same work)
const plain = (/** @type {string} */ k, /** @type {any} */ v) => NAMES.test(k) ? undefined : typeof v !== 'number' || CHOICE.test(k) ? v : +(v !== 0);
const keyOf = (/** @type {any} */ x) => JSON.stringify(x, plain);
const asleep = (/** @type {any} */ o) => !o || !o.type || o.type === 'OFF' || o.on === 0;
const layers = (/** @type {any} */ p) => root.S88?.layers?.(p) || p.ops || [];
const sounds = (/** @type {any} */ p) => !!p && layers(p).some((/** @type {any} */ o) => !asleep(o));
const soundOf = (/** @type {any} */ p) => sounds(p) ? [{ ...p, ops: undefined, lfo: undefined, mod: undefined }, ...[layers(p), p.lfo, p.mod].flat().filter(o => o && !(o.type && asleep(o)))].map(keyOf) : [];
const fxOf = (/** @type {any[]} */ l) => (l || []).filter(f => !asleep(f)).map(f => 'fx ' + keyOf(f));

/** what each track's sounds are made of, and the song's effects @param {any} s @returns {{tracks: string[][], fx: string[]}} */
X.soundsOf = s => ({
  tracks: s.tracks.map((/** @type {any} */ t) => [...new Set([t.patch, ...(t.kit || []), ...(t.sounds || []).map((/** @type {any} */ x) => x.patch)].flatMap(soundOf).concat(fxOf(t.inserts)))]),
  fx: (s.buses || []).flatMap((/** @type {any} */ b) => fxOf(b.inserts)) });
/** the notes that strike each track's sounds: its first (or a middle C, for a hand), and one for each pad of
 * a kit @param {any} s @returns {[number, number][]} */
X.strikes = s => s.tracks.flatMap((/** @type {any} */ t, /** @type {number} */ k) => {
  const keys = new Set((t.patterns || []).flatMap((/** @type {any} */ p) => (p && p.notes || []).map((/** @type {any} */ n) => n.n)));
  const kit = (t.kit || []).length > 0; if (!keys.size) keys.add(kit ? 0 : 60);
  if (t.mute || !(kit ? t.kit : [t.patch]).some(sounds)) return [];
  return [...keys].slice(0, kit ? 16 : 1).map(n => [k, n]);
});

/** @typedef {{state?: string, close?: () => void | Promise<void>}} StageCtx */
/** @typedef {{node: any, render: () => Promise<any>, context?: StageCtx, ctx?: StageCtx, ac?: StageCtx, close?: () => void | Promise<void>}} Stage an offline context's engine (ui/web-backend.js) */
/** @param {{stage: (o: {seconds: number, ms: number, strikes: [number, number][], memory?: number}) => Promise<Stage>, small?: boolean, memory?: number, idleMs?: number, may?: () => boolean,
 *  told?: (x: {ms: number, heard: number}) => void}} o */
X.create = o => {
  const known = new Set(), tried = /** @type {Map<string, number>} */ (new Map()), size = o.small ? X.SMALL : X.WHOLE;
  const idleMs = o.idleMs ?? (o.small ? X.PHONE_IDLE_CLOSE_MS : X.IDLE_CLOSE_MS);
  let running = false, next = '', struck = Promise.resolve();
  /** @type {Stage | null} */ let idleStage = null;
  /** @type {StageCtx | null} */ let idleCtx = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let idleTimer;
  const dropIdle = () => {
    clearTimeout(idleTimer); idleTimer = undefined;
    const s = idleStage, c = idleCtx;
    idleStage = null; idleCtx = null;
    try { s?.close?.(); } catch { /* ignore */ }
    try { if (c && c.state !== 'closed') void c.close?.(); } catch { /* ignore */ }
  };
  const closeIdle = () => {
    clearTimeout(idleTimer); idleTimer = undefined;
    if (running) return;
    dropIdle();
  };
  const armIdle = () => {
    clearTimeout(idleTimer);
    if (!idleStage && !idleCtx) return;
    if (idleMs <= 0) { closeIdle(); return; }
    idleTimer = setTimeout(closeIdle, idleMs);
  };
  const onVisibility = () => { if (typeof document !== 'undefined' && document.hidden && !running) closeIdle(); };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onVisibility);

  /** one song, from the start to its engine let go @param {string} text @param {any} s @param {() => void} all */
  async function run(text, s, all) {
    dropIdle();
    const { tracks, fx } = X.soundsOf(s), strikes = X.strikes(s), want = new Set(strikes.map((/** @type {number[]} */ x) => x[0]));
    const from = Date.now(), waits = new Map(); let id = 0, heard = /** @type {number[]} */ ([]), over = () => {}, node = /** @type {any} */ (null);
    /** @type {ReturnType<typeof setTimeout> | undefined} */ let timer;
    /** @type {Promise<never>} */
    const failed = new Promise((_, no) => { over = () => no(new Error('The rehearsal was stopped')); timer = setTimeout(over, size.ms + SLACK); });
    failed.catch(() => {});
    /** @template T @param {Promise<T>} p @returns {Promise<T>} */
    const by = p => Promise.race([p, failed]);
    try {
      const memory = o.small ? X.PHONE_MEMORY_MB : o.memory;
      const making = o.stage({ ...size, strikes, ...(memory != null ? { memory } : {}) });
      making.then(x => { if (node === undefined) { drop(x.node); try { x.close?.(); } catch {} try { const c = x.context || x.ctx || x.ac; if (c && c.state !== 'closed') void c.close?.(); } catch {} } }, () => {}); // (made after it was given up)
      const stage = await by(making); node = stage.node;
      idleStage = stage;
      idleCtx = stage.context || stage.ctx || stage.ac || node?.context || null;
      let ready = () => {}; const begun = new Promise(ok => { ready = () => ok(null); });
      node.onprocessorerror = over;
      node.port.onmessage = (/** @type {{data: any}} */ { data: d }) => {
        if (d.type === 'ready') ready();
        else if (d.type === 'error') over();
        else if (d.type === 'result') waits.get(d.id)?.(d);
        else if (d.type === 'turn') node.port.postMessage(d);
        else if (d.type === 'heard') { /* (the last meter is the master's) */ heard = d.tracks.filter((/** @type {number} */ t) => t < tracks.length); if ([...want].every(t => heard.includes(t))) all(); }
      };
      const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => by(new Promise(ok => { waits.set(++id, ok); node.port.postMessage({ type: 'call', id, cmd, args }); }));
      await by(begun);
      if ((await call('setSong', text, 1)).json !== 'true') throw new Error('The song was not taken');
      await call('transport', { mode: 'SONG' });
      await by(stage.render());
    } finally {
      clearTimeout(timer); all(); drop(node); node = undefined;
      for (const t of heard) for (const k of tracks[t]) known.add(k);
      if (heard.length) for (const k of fx) known.add(k);
      if (o.told) o.told({ ms: Date.now() - from, heard: heard.length });
    }
  }
  const drop = (/** @type {any} */ n) => { if (!n) return; n.onprocessorerror = n.port.onmessage = null; n.port.postMessage({ type: 'dispose' }); n.disconnect?.(); n.port.close(); };

  /** the sounds of a song that were never made here, nor tried in vain @param {any} s @returns {string[]} */
  const fresh = s => { const { tracks, fx } = X.soundsOf(s); return [...new Set([...tracks.flat(), ...fx])].filter(k => !known.has(k) && (tried.get(k) || 0) < TRIES); };
  /** a song put on, or its sounds changed (its text, as the engine has it) @param {string} text */
  const want = async text => {
    if (running) { next = text; return; } // (the newest one put on meanwhile comes after)
    const s = JSON.parse(text), these = fresh(s);
    if (!these.length || (o.may && !o.may())) return;
    for (const k of these) tried.set(k, (tried.get(k) || 0) + 1);
    running = true; let all = () => {}; struck = new Promise(ok => { all = () => ok(undefined); });
    try { await run(text, s, all); } catch (e) { /* the song is played without one */ }
    running = false; const n = next; next = '';
    if (n) void want(n);
    else armIdle();
  };
  return {
    want, fresh, closeIdle,
    dispose: () => {
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onVisibility);
      closeIdle();
    },
    get running() { return running; },
    get hasIdleContext() { return !!(idleStage || idleCtx); },
    /** the sounds struck, or the time is up @param {number} ms */
    ready: ms => running ? Promise.race([struck, new Promise(ok => { setTimeout(ok, ms); })]) : Promise.resolve(),
  };
};
root.S88Rehearsal = X;
if (typeof module !== 'undefined') module.exports = X;
})(typeof window === 'undefined' ? globalThis : window);
