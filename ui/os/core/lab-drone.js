// The Drone Lab, as the labs' store has it (lab-store.js): its settings by name and what can be done to it, over the state of
// ui/drone-voices.js (whose names these are: v1.x, f3.tune, lfo2.rate, bank.4, i5.mix, v1>f3, v1:i2). ui/os/app/lab-drone.js makes
// the commands; the page (ui/drone-lab.js) and the plug-in's page run the same.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const D = root.S88DroneVoices, T = root.S88DroneTunings, Store = root.S88LabStore, M = () => root.S88;
if (!D) return;
/** @template T @param {number} n @param {(i: number) => T} f @returns {T[]} */
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** @param {(string | number)[]} path @param {string} name @param {string[]} names @param {(string | number)[]} [values] @returns {LabSettingDef<DroneLabState>} */
const choice = (path, name, names, values) => (values ? { path, name, names, values } : { path, name, names });
/** @param {(string | number)[]} path @param {string} name @returns {LabSettingDef<DroneLabState>} */
const flag = (path, name) => ({ path, name, lo: 0, hi: 1, step: 1, int: true, def: 0, show: v => (v ? 'ON' : 'OFF') });
const DIVS = (/** @type {number} */ n) => M().LFO_DIVS.slice(0, n), count = (/** @type {number} */ n) => range(n, i => i);
/** @type {Record<string, string>} */
const FLAGS = { mute: 'MUTE', solo: 'SOLO', orbit: 'IN ORBIT', back: 'GOES LEFT ROUND', still: 'STAYS PUT' };
/** @type {Record<string, string>} */
const LISTS = { v: 'voices', f: 'modules', lfo: 'lfos' };
/** where a control of D.control is kept @param {DroneLabState} s @param {string} id @returns {(string | number)[] | null} */
function where(s, id) {
  if (id === 'travel.time') return ['secs'];
  if (['weight', 'drive', 'space', 'level', 'feed'].includes(id)) return [id];
  const line = /^(\w+)([>:])(\w+)$/.exec(id);
  if (line && line[1] && line[2] && line[3]) {
    const isTie = line[2] === '>';
    const i = (isTie ? s.ties : s.wires).findIndex(x => x.from === line[1] && x.to === line[3]);
    return i < 0 ? null : [isTie ? 'ties' : 'wires', i, 'amt'];
  }
  const m = /^([a-z]+)(\d*)\.(\w+)$/.exec(id);
  if (!m || !m[1] || !m[3]) return null;
  const n = +(m[2] || '') - 1, key = m[3], peg = /^peg(\d+)$/.exec(key), p = /^p(\d)$/.exec(key);
  if (['delay', 'orbit', 'pulse'].includes(m[1])) return [m[1], key];
  if (m[1] === 'bank') return ['bank', +key - 1];
  if (m[1] === 'i') {
    const i = s.inserts.findIndex(x => x.id === n + 1);
    return i < 0 ? null : p && p[1] ? ['inserts', i, 'p', +p[1] - 1] : ['inserts', i, key];
  }
  const list = LISTS[m[1]];
  return list ? peg && peg[1] ? [list, n, 'pegs', +peg[1] - 1] : [list, n, key] : null;
}
/** a setting by its name @param {DroneLabState} s @param {string} id @returns {LabSettingDef<DroneLabState> | null} */
function setting(s, id) {
  if (typeof id !== 'string' || /^travel\.(to|store)$/.test(id)) return null;
  if (id === 'root') return choice(['root'], 'NOTE', D.NOTES, count(12));
  if (id === 'oct') return { path: ['oct'], name: 'OCTAVE', lo: 0, hi: 5, step: 1, int: true, def: 2, show: String };
  if (id === 'glide') return { path: ['glide'], name: 'GLIDE', lo: 0, hi: 240, step: 1, def: 30, show: D.span, read: D.reads.time(0, 240, t => t) };
  if (id === 'spread') return { path: ['spread'], name: 'LFO PHASE, VOICE TO VOICE', lo: 0, hi: 180, step: 5, def: 0, show: v => Math.round(v) + '°' };
  if (id === 'delay.div' || id === 'pulse.div') { const n = id === 'pulse.div' ? M().LFO_DIVS.length : D.DELAY_DIVS + 1; return choice(id.split('.'), id === 'delay.div' ? 'DELAY IN TIME' : 'PULSE IN TIME', DIVS(n), count(n)); }
  if (id === 'orbit.for') return choice(['orbit', 'for'], 'HEARD ON', ['PHONES', 'SPEAKERS']);
  const m = /^(v|f|lfo|i|arrange)(\d*)\.(\w+)$/.exec(id), head = m?.[1], key = m?.[3], n = m ? +(m[2] || '') - 1 : -1;
  if (head === 'arrange' && key) { const k = +key - 1; return k >= 0 && k < 4 ? { path: ['arrange', k], name: 'WHEEL ' + key + ' STANDS', lo: -3600, hi: 3600, step: 1, def: 0, show: v => Math.round(v) + '°' } : null; }
  if (head === 'v' && key && s.voices[n]) {
    const fl = FLAGS[key];
    if (fl) return flag(['voices', n, key], 'VOICE ' + (n + 1) + ' ' + fl);
    if (key === 'cube') return choice(['voices', n, 'cube'], 'VOICE ' + (n + 1) + ' WAVE CUBE', M().TABLE_ROM.map(t => t.name));
  }
  if (head === 'f' && s.modules[n] && key === 'kind') return choice(['modules', n, 'kind'], 'FEEDBACK ' + (n + 1) + ' KIND', D.MODULE_KINDS.map(k => k[0]));
  if (head === 'lfo' && key && s.lfos[n]) {
    if (key === 'shape') { const L = M().LFO_SHAPES, on = count(L.length).filter(i => i !== 8 && i !== 11); return choice(['lfos', n, 'shape'], 'LFO ' + (n + 1) + ' SHAPE', on.map(i => L[i] ?? ''), on); } // (STEPS and DRAWN want a drawing: the drone has none)
    const name = 'LFO ' + (n + 1) + ' ';
    if (key === 'div') return { ...choice(['lfos', n, key], name + 'IN TIME', DIVS(99), count(M().LFO_DIVS.length)), also: () => [[['lfos', n, 'wheel'], 0]] };
    if (key === 'wheel' || key === 'over' || key === 'under') {
      const wheel = key === 'wheel';
      return { path: ['lfos', n, key], name: name + key.toUpperCase(), lo: wheel ? 0 : 1, hi: wheel ? D.VOICES : D.GEAR, step: 1, int: true, def: wheel ? 0 : 1, show: String,
        also: (_s, v) => wheel && v ? [[['lfos', n, 'div'], 0]] : [] };
    }
    if (key === 'table') return choice(['lfos', n, 'table'], 'LFO ' + (n + 1) + ' WAVE CUBE', M().TABLE_ROM.map(t => t.name));
  }
  if (head === 'i' && key) {
    const i = s.inserts.findIndex(x => x.id === n + 1), x = s.inserts[i], t = x && M().INSERT_TYPES.find(q => q.name === x.type);
    if (!x || !t) return null;
    if (key === 'on') return Object.assign(flag(['inserts', i, 'on'], x.type), { def: 1 });
    if (key === 'mode') return Array.isArray(t.modes) ? choice(['inserts', i, 'mode'], x.type + ' KIND', t.modes, count(t.modes.length)) : null;
  }
  const c = D.control(s, id), path = c && where(s, id);
  if (!c || !path) return null;
  /** @type {LabSettingDef<DroneLabState>} */
  const x = { path, name: c.name, lo: c.lo, hi: c.hi, step: c.step, def: c.def, show: c.show, read: c.read, int: /\.(ratio|holes)$/.test(id) || !!c.list };
  // (a time set by hand is not in the song's time any more; a voice with no peg left sounds on)
  if (/^(delay\.time|pulse\.rate)$/.test(id)) { const div = path.slice(0, -1).concat('div'); x.also = q => (Store.at(q, div) ? [[div, 0]] : []); }
  if (head === 'lfo' && key === 'rate') x.also = () => [[['lfos', n, 'div'], 0], [['lfos', n, 'wheel'], 0]];
  return x;
}
const VOICE = ['ratio', 'fine', 'level', 'pan', 'noise', 'color', 'cube', 'x', 'y', 'z', 'size', 'stretch', 'turn', 'tilt', 'period', 'start', 'holes', 'fall', ...Object.keys(FLAGS), ...range(D.HOLES, i => 'peg' + (i + 1)), 'shut'];
const FIXED = ['root', 'oct', 'glide', 'weight', 'travel.time', 'drive', 'space', 'level', 'feed', 'spread', ...['time', 'div', 'feedback', 'tone', 'mix'].map(k => 'delay.' + k), ...['rate', 'div', 'soft', 'swing', 'follower', 'bar'].map(k => 'pulse.' + k), ...['speed', 'doppler', 'for'].map(k => 'orbit.' + k),
  ...range(D.BANDS.length, i => 'bank.' + (i + 1)), ...range(4, i => 'arrange.' + (i + 1)), ...range(4, i => VOICE.map(k => 'v' + (i + 1) + '.' + k)).flat(), ...range(8, i => ['kind', 'tune', 'tone', 'level'].map(k => 'f' + (i + 1) + '.' + k)).flat(), ...range(12, i => ['shape', 'rate', 'div', 'wheel', 'over', 'under', 'depth', 'phase', 'table', 'x', 'y', 'z'].map(k => 'lfo' + (i + 1) + '.' + k)).flat()];
/** every setting there is now: the voices', and those of the effects and the lines @param {DroneLabState} [s] */
const keys = s => (s ? FIXED.concat(s.inserts.flatMap(x => ['on', 'mode', 'mix', ...range(D.knobs(x.type), k => 'p' + (k + 1))].map(k => 'i' + x.id + '.' + k)), s.ties.map(t => t.from + '>' + t.to), s.wires.map(w => w.from + ':' + w.to)) : FIXED);

/** @typedef {{ value?: unknown, v?: number, hole?: number, high?: number | null, lfo?: number, to?: string, amt?: number, from?: unknown, type?: unknown, sound?: unknown, k?: number }} DroneActArgs */
const idOf = (/** @type {unknown} */ x) => String(x || '').toLowerCase();
const sounding = (/** @type {string} */ type, /** @type {unknown} */ name) => D.sounds(type).find(q => [q.name, q.label].some(n => n.toLowerCase() === String(name).toLowerCase()));
const envX = (/** @type {object | undefined} */ e) => { const v = e ? Reflect.get(e, 'x') : undefined; return typeof v === 'number' ? v : 1; };
/** @param {unknown} v @returns {v is DroneLabStopKey} */
const isStop = v => v === 'A' || v === 'B' || v === 'C' || v === 'D';
/** @param {unknown} o @returns {DroneLabState} */
const read = o => {
  if (!o || typeof o !== 'object') return D.state(null);
  /** @type {DroneLabStateInput} */
  const copy = {};
  return D.state(Object.assign(copy, o));
};
/** @type {Record<string, (s: DroneLabState, a: DroneActArgs, env?: object) => string | undefined | void>} */
const acts = {
  /** another program; the stops, the weight and the travel time are the instrument's and stay */
  use: (s, a) => { const p = D.PRESETS.find(x => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!p) return 'There is no drone called ' + a.value; const n = D.preset(p.id); n.weight = s.weight; n.secs = s.secs; n.stops = s.stops; Object.assign(s, n); s.travel = null; return; },
  /** a state kept somewhere else, in its place */
  sound: (s, a) => { const n = read(Store.clone(a.value)); n.weight = s.weight; n.secs = s.secs; if (!Object.keys(n.stops).length) n.stops = s.stops; Object.assign(s, n); },
  tuning: (s, a) => { const t = T.LIST.find(x => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!t) return 'There is no tuning called ' + a.value; D.retune(s, t.id); return; },
  example: (s, a) => { const l = D.tuning(s).tries, i = typeof a.value === 'number' ? a.value - 1 : l.findIndex(x => x.name.toUpperCase() === String(a.value).toUpperCase()); if (!l[i]) return 'This tuning has no example ' + a.value; D.example(s, i); return; },
  peg: (s, a) => { const v = typeof a.v === 'number' ? s.voices[a.v - 1] : undefined; if (!v || typeof a.hole !== 'number' || a.hole < 1 || a.hole > v.holes) return 'There is no such hole'; D.peg(v, a.hole - 1, a.high); return; },
  connect: (s, a) => { const lfo = a.lfo ?? 0; if (!s.lfos[lfo - 1]) return 'There is no LFO ' + a.lfo; if (!a.to || !D.connect(s, lfo, a.to, a.amt)) return 'LFO ' + a.lfo + ' cannot move ' + a.to; return; },
  disconnect: (s, a) => { const lfo = a.lfo ?? 0; if (!a.to || !D.route(s, lfo, a.to)) return 'LFO ' + a.lfo + ' does not move ' + a.to; D.unroute(s, lfo, a.to); return; },
  tie: (s, a) => { if (!D.tie(s, idOf(a.from), idOf(a.to), a.amt)) return 'Feedback runs between v1 to v4 and f1 to f8'; return; },
  untie: (s, a) => { const from = idOf(a.from), to = idOf(a.to); if (!s.ties.some(q => q.from === from && q.to === to)) return 'Nothing runs from ' + a.from + ' to ' + a.to; D.untie(s, from, to); return; },
  wire: (s, a) => { if (!D.wire(s, idOf(a.from), idOf(a.to), a.amt)) return a.from + ' cannot go into ' + a.to; return; },
  unwire: (s, a) => { const from = idOf(a.from), to = idOf(a.to); if (!s.wires.some(q => q.from === from && q.to === to)) return 'Nothing is drawn from ' + a.from + ' to ' + a.to; D.unwire(s, from, to); return; },
  out: (s, a) => { if (typeof a.amt !== 'number' || !D.mix(s, idOf(a.from), a.amt)) return a.from + ' cannot go straight out'; return; },
  insert: (s, a) => {
    const type = String(a.type).toUpperCase();
    if (!D.EFFECTS().includes(type)) return 'There is no effect called ' + a.type;
    const as = a.sound ? sounding(type, a.sound) : undefined;
    if (a.sound && !as) return 'There is no sound called ' + a.sound;
    /** @type {Partial<DroneLabInsertInput>} */
    const opts = { gear: a.v || 1 };
    if (as) { opts.p = as.p; if (as.mix !== undefined) opts.mix = as.mix; }
    const x = D.addInsert(s, type, a.v ? 1 : 2, opts);
    if (!x) return 'There is room for eight';
    D.through(s, x);
    return;
  },
  /** one of its lab's sounds, in the effect k */
  dress: (s, a) => { const x = s.inserts.find(q => q.id === a.k); if (!x) return 'There is no effect ' + a.k; const as = sounding(x.type, a.value); if (!as) return 'There is no sound called ' + a.value; x.p = as.p; if (as.mix !== undefined) x.mix = as.mix; return; },
  remove: (s, a) => { if (typeof a.k !== 'number' || !s.inserts.some(x => x.id === a.k)) return 'There is no effect i' + a.k; D.without(s, a.k); return; },
  carry: (s, a) => { if (typeof a.k !== 'number' || !D.carry(s, a.k, a.v ? a.v - 1 : null)) return 'It cannot go there'; return; },
  store: (s, a, e) => { if (typeof a.value !== 'string' || !D.store(s, a.value, envX(e))) return 'The places are A, B, C and D'; return; },
  go: (s, a, e) => { if (!isStop(a.value) || !s.stops[a.value]) return 'Nothing is stored as ' + a.value; if (!D.go(s, a.value, envX(e))) return 'It is on its way there'; return; },
  back: (s, _, e) => { if (!D.back(s, envX(e))) return 'It has not moved yet'; return; },
  hold: s => { if (!s.travel) return 'It is not on its way anywhere'; s.travel.hold = s.travel.hold ? 0 : 1; return; },
  stay: (s, _, e) => { if (!D.stay(s, envX(e))) return 'It is not on its way anywhere'; return; },
};
/** the lines and the effects a change made, moved or took away @param {DroneLabState} was @param {DroneLabState} is @returns {[string, object][]} */
const rest = (was, is) => {
  /** @type {[string, object][]} */
  const out = [];
  if (was.tuning !== is.tuning) out.push(['tuning', { value: is.tuning }]);
  for (const x of was.inserts) if (!is.inserts.some(q => q.id === x.id && q.type === x.type)) out.push(['remove', { k: x.id }]);
  for (const x of is.inserts) if (!was.inserts.some(q => q.id === x.id && q.type === x.type)) out.push(['insert', D.tray(x.id) === 1 ? { type: x.type, v: x.gear } : { type: x.type }]);
  for (const x of was.ties) if (!is.ties.some(q => q.from === x.from && q.to === x.to)) out.push(['untie', { from: x.from, to: x.to }]);
  for (const x of is.ties) if (!was.ties.some(q => q.from === x.from && q.to === x.to)) out.push(['tie', { from: x.from, to: x.to, amt: x.amt }]);
  for (const x of was.wires) if (!is.wires.some(q => q.from === x.from && q.to === x.to)) out.push(['unwire', { from: x.from, to: x.to }]);
  for (const x of is.wires) if (!was.wires.some(q => q.from === x.from && q.to === x.to)) out.push(['wire', { from: x.from, to: x.to, amt: x.amt }]);
  for (const x of was.routes) if (!is.routes.some(q => q.lfo === x.lfo && q.to === x.to)) out.push(['disconnect', { lfo: x.lfo, to: x.to }]);
  for (const x of is.routes) if (!was.routes.some(q => q.lfo === x.lfo && q.to === x.to && q.amt === x.amt)) out.push(['connect', { lfo: x.lfo, to: x.to, amt: x.amt }]);
  return out;
};
Store.define({ id: 'drone', title: 'DRONE LAB', fresh: () => D.preset('cab55'), read, setting, keys, acts, rest, env: () => ({ x: root.S88DronePlayer ? root.S88DronePlayer.progress() : 1 }) });
if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof window !== 'undefined' ? window : globalThis);
