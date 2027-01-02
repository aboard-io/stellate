// A PIECE OF A TRACK, TAKEN AWAY TO BE WORKED ON: what Third Copy (copier.js) and Advance Notice (notice.js) share. The
// sums run in ui/sheets-worker.js. Nothing is in the song until it is kept. Defines S88App.sheets:
//   settings(key, table)       a lab's settings, in song.labs.KEY. table: { name: { lo, hi, def, step } }
//   piece(song, t, bar, bars)  a promise of { left, right, rate, bpm, step }: the track alone, with its effects, those bars long
//   work(job)                  a promise of { sheet, dark }
//   save(name, sheet)          a promise of the id of a new recording
//   beside(song, t, name, clip)  ops: a new audio track after track t, as loud and as far left as t is. null: no more tracks fit; none: the song cannot be made long enough, and it was said
//   wake(), play(name, layers), change(layers), stop(), at()   hears sheets round and round, apart from the song
(function () {
'use strict';
const root = /** @type {any} */ (window), { S88: M, S88App: A, S88Ops: O, S88Edits: E } = root;
const msg = root.S88L10n.t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PART = 65536;

// ------------------------------------------------------------ settings
// A lane of the song's automation can move each one (auto.add module="copier" param="wear"). These are read when a
// sheet is made and not while the song plays, because by then the sound is made.
const tables = {};
function settings(key, table) {
  tables[key] = table;
  const read = song => {
    const kept = song.labs?.[key] ?? {};
    return Object.fromEntries(Object.entries(table).map(([k, q]) =>
      [k, Number.isFinite(kept[k]) ? clamp(kept[k], q.lo, q.hi) : q.def]));
  };
  const lane = (song, k) => (song.automation || []).find(l => l && l.on !== 0
    && l.target?.module === key && l.target.param === k && l.points?.length);
  return {
    table, read,
    moved: (song, k) => !!lane(song, k),
    /** the settings as they are at a bar (from 0), with what the lanes say */
    at(song, bar) {
      const out = read(song);
      for (const [k, q] of Object.entries(table)) {
        const l = lane(song, k), v = l && window.S88Automation.place(l, bar, (out[k] - q.lo) / (q.hi - q.lo));
        if (v != null) out[k] = q.lo + v * (q.hi - q.lo);
      }
      return out;
    },
    fits: (k, v) => typeof k === 'string' && Object.hasOwn(table, k) && Number.isFinite(v) && v >= table[k].lo && v <= table[k].hi,
    write(song, some) {
      const next = { ...read(song), ...some };
      return [song.labs ? O.set(['labs', key], next) : O.set(['labs'], { [key]: next })];
    },
  };
}
/** a target of the song's automation that is one of these: { value 0..1, display, label }, or null */
function knob(target) {
  const table = target && tables[target.module], q = table && Object.hasOwn(table, target.param) && table[target.param];
  if (!q) return null;
  const v = M.song.labs?.[target.module]?.[target.param] ?? q.def;
  return { value: (v - q.lo) / (q.hi - q.lo), display: String(Math.round(v * 100) / 100),
    label: String(target.label || target.param).toUpperCase() };
}

// ------------------------------------------------------------ in and out
/** all of a recording, left and right */
async function take(id) {
  const info = (M.takes || []).find(x => x.id === id);
  if (!info) throw new Error(msg('sheets-no-sound'));
  const both = new Float32Array(info.frames * 2);
  if (root.S88Takes) both.set(await root.S88Takes.whole(id));
  else for (let from = 0; from < info.frames; from += PART) {
    const text = await M.call('audioPcm', id, from, Math.min(info.frames, from + PART));
    both.set(new Float32Array(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer), from * 2);
  }
  const side = k => Float32Array.from({ length: info.frames }, (_, i) => both[2 * i + k]);
  return { left: side(0), right: side(1), rate: info.rate };
}
async function save(name, sheet) {
  const n = sheet.left.length, both = new Float32Array(2 * n);
  for (let i = 0; i < n; ++i) { both[2 * i] = sheet.left[i]; both[2 * i + 1] = sheet.right[i]; }
  const meta = { name, rate: sheet.rate, bpm: sheet.bpm };
  if (root.S88Takes) return root.S88Takes.add(meta, both);
  let id = 0;
  for (let at = 0; at < both.length; at += 2 * PART) {
    const part = new Uint8Array(both.slice(at, at + 2 * PART).buffer);
    let text = '';
    for (let i = 0; i < part.length; i += 32768) text += String.fromCharCode(...part.subarray(i, i + 32768));
    id = await M.call('audioPut', id, { ...meta, more: +(at > 0), open: +(at + 2 * PART < both.length) }, btoa(text));
  }
  await M.refreshTakes();
  return id;
}
const seconds = (song, from, to) => {
  const map = M.tempoMap(song), at = step => map ? map.at(step) : step * 15 / (song.bpm || 120);
  return at(to * 16) - at(from * 16);
};
/** bar: from 1 */
async function piece(song, t, bar, bars) {
  if (!A.printTake) throw new Error(msg('sheets-no-print'));
  const id = await A.capturePart(song, t, bar, bars);
  if (!(id > 0)) throw new Error(msg('sheets-no-sound'));
  const all = await take(id), long = seconds(song, bar - 1, bar - 1 + bars), n = Math.round(long * all.rate);
  const cut = x => { const y = new Float32Array(n); y.set(x.subarray(0, n)); return y; };
  return { left: cut(all.left), right: cut(all.right), rate: all.rate, bpm: 240 * bars / long, step: long / bars / 16 };
}
const loud = sheet => {
  let p = 0;
  for (const x of [sheet.left, sheet.right]) for (let i = 0; i < x.length; ++i) p = Math.max(p, Math.abs(x[i]));
  return p;
};
const total = song => (song.sections || []).reduce((n, s) => n + (s.bars || 1) * (s.repeat || 1), 0);
/** the first bar of the first 64 in which a track from T on plays, { t, bar }, or null. only(track): which will do */
function somewhere(song, t, only = /** @type {(track: any) => boolean} */ (() => true)) {
  for (let bar = 1; bar <= Math.min(64, total(song)); ++bar) {
    const k = played(song, t, bar, only);
    if (k >= 0) return { t: k, bar };
  }
  return null;
}
/** the first track from T on that has something to play in a bar (from 1), or -1 */
function played(song, t, bar, only = /** @type {(track: any) => boolean} */ (() => true)) {
  let at = 0;
  const section = (song.sections || []).find(s => (at += (s.bars || 1) * (s.repeat || 1)) >= bar);
  const scene = (song.scenes || []).find(s => s.id === section?.scene), order = song.tracks.map((_, k) => (k + t) % song.tracks.length);
  const on = k => song.tracks[k].mode === 4 ? song.tracks[k].clips?.some(c => c.at < bar * 16)
    : song.tracks[k].patterns?.[scene?.pats?.[k] ?? 0]?.notes?.length;
  return order.find(k => !song.tracks[k].mute && only(song.tracks[k]) && on(k)) ?? -1;
}
function beside(song, t, name, clip) {
  const from = song.tracks[t], same = {};
  for (const k of ['level', 'pan', 'sends', 'sendPre', 'out', 'vca']) if (from[k] !== undefined) same[k] = from[k];
  const ops = E.addTrack(song, { patch: M.patch({ filter: 0 }), ...same, mode: 4, name, mute: 0, clips: [clip] });
  return ops.length ? root.S88Cells.fitted(song, ops.concat(E.moveTrack(O.applyAll(song, ops), song.tracks.length, t + 1)), root.S88Host.say) : null;
}

// ------------------------------------------------------------ the work
let worker, jobs = 0;
const waiting = new Map();
function fail(text) {
  if (worker) {
    worker.onmessage = worker.onerror = null;
    worker.terminate();
    worker = null;
  }
  for (const [, no] of waiting.values()) no(new Error(text));
  waiting.clear();
}
function begin() {
  worker = new Worker('sheets-worker.js');
  worker.onmessage = ({ data }) => {
    const [ok, no] = waiting.get(data.id) ?? [];
    waiting.delete(data.id);
    if (data.error) no?.(new Error(data.error));
    else ok?.(data);
    idle();
  };
  worker.onerror = e => fail(e.message || msg('sheets-no-work'));
}
function work(job) {
  if (typeof Worker === 'undefined') return Promise.resolve().then(() => root.S88SheetsWork(job));
  if (!worker) begin();
  const id = ++jobs;
  return new Promise((ok, no) => {
    waiting.set(id, [ok, no]);
    worker.postMessage({ ...job, id });
  });
}

// ------------------------------------------------------------ hearing
// Every layer goes round on one clock, so one can be muted or changed while the others go on.
let context, on = null;
function layer({ sheet, gain = 1 }, when, from, long) {
  const c = context, n = c.createBufferSource(), v = c.createGain();
  const b = c.createBuffer(2, Math.max(1, Math.round(long * sheet.rate)), sheet.rate);
  b.copyToChannel(sheet.left.subarray(0, b.length), 0);
  b.copyToChannel(sheet.right.subarray(0, b.length), 1);
  n.buffer = b;
  n.loop = true;
  n.connect(v).connect(c.destination);
  v.gain.setValueAtTime(0, when);
  v.gain.linearRampToValueAtTime(gain, when + .006);
  n.start(when, from);
  return { sheet, n, v };
}
const longest = layers => Math.max(...layers.map(q => q.sheet.left.length / q.sheet.rate));
const hush = (q, when) => {
  q.v.gain.cancelScheduledValues(when);
  q.v.gain.setTargetAtTime(0, when, .004);
  q.n.stop(when + .05);
};
/** in the hand's own moment, or a browser keeps the sound shut */
function wake() {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  context.resume();
}
/** @param {string} name what is heard: at() says it back */
function play(name, layers) {
  stop();
  if (A.playing?.()) M.stop();
  const long = longest(layers);
  on = { name, long, start: 0, layers: [] };
  if (typeof AudioContext === 'undefined') return;
  wake();
  on.start = context.currentTime + .03;
  on.layers = layers.map(q => layer(q, on.start, 0, long));
}
/** the same place of the same round, with these layers */
function change(layers) {
  if (!on?.layers.length) return;
  const now = context.currentTime + .02, from = Math.max(0, now - on.start) % on.long;
  const kept = [];
  for (const q of layers) {
    const was = on.layers.find(x => x.sheet === q.sheet);
    if (was) was.v.gain.setTargetAtTime(q.gain ?? 1, now, .006);
    kept.push(was ?? layer(q, now, from, on.long));
  }
  for (const q of on.layers) if (!kept.includes(q)) hush(q, now);
  on.layers = kept;
}
function stop() {
  if (on) for (const q of on.layers) hush(q, context.currentTime);
  on = null;
}
/** { name, secs, long }: where the round is now; null: nothing is heard */
function at() {
  if (on && A.playing?.()) stop(); // (the song has begun: it is its turn)
  if (!on) return null;
  const late = context ? context.currentTime - on.start - (context.outputLatency || 0) : 0;
  return { name: on.name, long: on.long, secs: Math.max(0, late) % on.long };
}

// The desk can contain unkept recordings. Park them in this tab's private
// scratch space before clearing the arrays. If storage fails, keep the desk.
const away = new Map(), parked = new Map();
let here, scratch;
const deskOf = name => name === 'copier' ? A.copier.desk : A.notice.wall;
async function local(request) {
  if (!scratch) {
    scratch = new Promise((ok, no) => {
      const q = root.indexedDB.open('stellate88_sheets', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('scratch', { autoIncrement: true });
      q.onerror = () => no(q.error);
      q.onsuccess = () => {
        const db = q.result;
        root.addEventListener('pagehide', event => {
          if (event.persisted) return;
          const store = db.transaction('scratch', 'readwrite').objectStore('scratch');
          for (const { key } of parked.values()) store.delete(key);
          db.close();
        });
        ok(db);
      };
    }).catch(e => { scratch = null; throw e; });
  }
  const db = await scratch;
  return new Promise((ok, no) => {
    const tx = db.transaction('scratch', 'readwrite');
    const q = request(tx.objectStore('scratch'));
    tx.oncomplete = () => ok(q.result);
    tx.onabort = () => no(tx.error);
  });
}
const forget = key => local(store => store.delete(key)).catch(() => {});
// Both rooms use one worker. Let a print in flight finish first.
function idle() {
  if (here || !away.size || waiting.size || !worker) return;
  worker.terminate();
  worker = null;
}
async function enter(name) {
  here = name;
  clearTimeout(away.get(name));
  away.delete(name);
  const saved = parked.get(name);
  if (!saved) return;
  const desk = deskOf(name);
  const state = await local(store => store.get(saved.key)).catch(() => null);
  if (parked.get(name) !== saved) return;
  parked.delete(name);
  forget(saved.key);
  // A new song or command while reading supersedes the old sheets.
  if (state && desk.rev === saved.rev) {
    Object.assign(desk, state, { rev: desk.rev + 1 });
    if (name === 'notice') await A.notice.cast().catch(() => {});
  }
}
function leave(name) {
  here = null;
  stop();
  context?.close();
  context = null;
  const rest = async () => {
    const desk = deskOf(name), rev = desk.rev;
    if (desk.busy) {
      away.set(name, setTimeout(rest, 500));
      return;
    }
    away.delete(name);
    if (!desk.on) return;
    const key = await local(store => store.add(desk)).catch(() => null);
    if (key === null) return;
    if (here === name || away.has(name) || rev !== desk.rev) return forget(key);
    const old = parked.get(name);
    if (old) forget(old.key);
    A[name].reset();
    parked.set(name, { key, rev: desk.rev });
  };
  away.set(name, setTimeout(rest, 30000));
  idle();
}

A.sheets = { settings, knob, take, save, piece, seconds, loud, total, played, somewhere, beside, work, wake, play, change, stop, at };
const DESKS = ['notice', 'copier'];
root.S88C.defs('sheets', [
  { id: 'sheets.open', args: { desk: 'str' }, label: 'OPEN THE SHEETS', noIcon: 'a page does it', tip: 'The sheets of this desk are brought back from where they were put aside', outside: 'reads what this tab put aside',
    when: (_c, a) => DESKS.includes(a.desk), whyNot: 'A desk is notice or copier', gen: () => null, run: (_c, a) => enter(a.desk) },
  { id: 'sheets.close', args: { desk: 'str' }, label: 'CLEAR THE DESK', noIcon: 'a page does it', tip: 'What plays here stops. After half a minute the sheets are put aside, and the room they took is free', outside: 'keeps the sheets in this tab',
    when: (_c, a) => DESKS.includes(a.desk), whyNot: 'A desk is notice or copier', gen: () => null, run: (_c, a) => { leave(a.desk); } },
]);
})();
