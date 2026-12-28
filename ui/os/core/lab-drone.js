// The Drone Lab, as the labs' store has it (lab-store.js): its settings by name and what can be done to it, over the state of
// ui/drone-voices.js (whose names these are: v1.x, f3.tune, lfo2.rate, bank.4, i5.mix, v1>f3, v1:i2). ui/os/app/lab-drone.js makes
// the commands; the page (ui/drone-lab.js) and the plug-in's page run the same.
(function (/** @type {any} */ root) {
'use strict';
const D = root.S88DroneVoices, T = root.S88DroneTunings, Store = root.S88LabStore, M = () => root.S88; if (!D) return;
const range = (/** @type {number} */ n, /** @type {(i: number) => any} */ f) => Array.from({ length: n }, (_, i) => f(i));
/** @type {(path: (string | number)[], name: string, names: any[], values?: any[]) => any} */
const choice = (path, name, names, values) => ({ path, name, names, values });
const flag = (/** @type {(string | number)[]} */ path, /** @type {string} */ name) => ({ path, name, lo: 0, hi: 1, step: 1, int: true, def: 0, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') });
const DIVS = (/** @type {number} */ n) => M().LFO_DIVS.slice(0, n), count = (/** @type {number} */ n) => range(n, i => i);
const FLAGS = /** @type {Record<string, string>} */ ({ mute: 'MUTE', solo: 'SOLO', orbit: 'IN ORBIT', back: 'GOES LEFT ROUND', still: 'STAYS PUT' });
/** where a control of D.control is kept @param {any} s @param {string} id @returns {(string | number)[] | null} */
function where(s, id) {
  if (id === 'travel.time') return ['secs']; if (['weight', 'drive', 'space', 'level', 'feed'].includes(id)) return [id];
  const line = /^(\w+)([>:])(\w+)$/.exec(id); if (line) { const key = line[2] === '>' ? 'ties' : 'wires', i = s[key].findIndex((/** @type {any} */ x) => x.from === line[1] && x.to === line[3]); return i < 0 ? null : [key, i, 'amt']; }
  const m = /^([a-z]+)(\d*)\.(\w+)$/.exec(id); if (!m) return null; const n = +m[2] - 1, key = m[3], peg = /^peg(\d+)$/.exec(key), p = /^p(\d)$/.exec(key);
  if (['delay', 'orbit', 'pulse'].includes(m[1])) return [m[1], key]; if (m[1] === 'bank') return ['bank', +key - 1];
  if (m[1] === 'i') { const i = s.inserts.findIndex((/** @type {any} */ x) => x.id === n + 1); return i < 0 ? null : p ? ['inserts', i, 'p', +p[1] - 1] : ['inserts', i, key]; }
  const list = /** @type {Record<string, string>} */ ({ v: 'voices', f: 'modules', lfo: 'lfos' })[m[1]]; return list ? peg ? [list, n, 'pegs', +peg[1] - 1] : [list, n, key] : null;
}
/** a setting by its name @param {any} s @param {string} id */
function setting(s, id) {
  if (typeof id !== 'string' || /^travel\.(to|store)$/.test(id)) return null;
  if (id === 'root') return choice(['root'], 'NOTE', D.NOTES, count(12)); if (id === 'oct') return { path: ['oct'], name: 'OCTAVE', lo: 0, hi: 5, step: 1, int: true, def: 2, show: String };
  if (id === 'glide') return { path: ['glide'], name: 'GLIDE', lo: 0, hi: 240, step: 1, def: 30, show: D.span, read: D.reads.time(0, 240, (/** @type {number} */ t) => t) };
  if (id === 'spread') return { path: ['spread'], name: 'LFO PHASE, VOICE TO VOICE', lo: 0, hi: 180, step: 5, def: 0, show: (/** @type {number} */ v) => Math.round(v) + '°' };
  if (id === 'delay.div' || id === 'pulse.div') { const n = id === 'pulse.div' ? M().LFO_DIVS.length : D.DELAY_DIVS + 1; return choice(id.split('.'), id === 'delay.div' ? 'DELAY IN TIME' : 'PULSE IN TIME', DIVS(n), count(n)); }
  if (id === 'orbit.for') return choice(['orbit', 'for'], 'HEARD ON', ['PHONES', 'SPEAKERS']);
  const m = /^(v|f|lfo|i|arrange)(\d*)\.(\w+)$/.exec(id), n = m ? +m[2] - 1 : -1;
  if (m && m[1] === 'arrange') { const k = +m[3] - 1; return k >= 0 && k < 4 ? { path: ['arrange', k], name: 'WHEEL ' + m[3] + ' STANDS', lo: -3600, hi: 3600, step: 1, def: 0, show: (/** @type {number} */ v) => Math.round(v) + '°' } : null; }
  if (m && m[1] === 'v' && s.voices[n]) { if (FLAGS[m[3]]) return flag(['voices', n, m[3]], 'VOICE ' + (n + 1) + ' ' + FLAGS[m[3]]); if (m[3] === 'cube') return choice(['voices', n, 'cube'], 'VOICE ' + (n + 1) + ' WAVES', D.CUBES); }
  if (m && m[1] === 'f' && s.modules[n] && m[3] === 'kind') return choice(['modules', n, 'kind'], 'FEEDBACK ' + (n + 1) + ' KIND', D.MODULE_KINDS.map((/** @type {any} */ k) => k[0]));
  if (m && m[1] === 'lfo' && s.lfos[n]) {
    if (m[3] === 'shape') { const L = M().LFO_SHAPES, on = count(L.length).filter(i => i !== 8 && i !== 11); return choice(['lfos', n, 'shape'], 'LFO ' + (n + 1) + ' SHAPE', on.map(i => L[i]), on); } // (STEPS and DRAWN want a drawing: the drone has none)
    const key = m[3], name = 'LFO ' + (n + 1) + ' ';
    if (key === 'div') return { ...choice(['lfos', n, key], name + 'IN TIME', DIVS(99), count(M().LFO_DIVS.length)), also: () => [[['lfos', n, 'wheel'], 0]] };
    if (key === 'wheel' || key === 'over' || key === 'under') {
      const wheel = key === 'wheel';
      return { path: ['lfos', n, key], name: name + key.toUpperCase(), lo: wheel ? 0 : 1, hi: wheel ? D.VOICES : D.GEAR, step: 1, int: true, def: wheel ? 0 : 1, show: String,
        also: (/** @type {any} */ _s, /** @type {number} */ v) => wheel && v ? [[['lfos', n, 'div'], 0]] : [] };
    }
    if (m[3] === 'table') return choice(['lfos', n, 'table'], 'LFO ' + (n + 1) + ' WAVES', ['LFO SHAPES', ...D.CUBES]);
  }
  if (m && m[1] === 'i') { const i = s.inserts.findIndex((/** @type {any} */ x) => x.id === n + 1), x = s.inserts[i], t = x && M().INSERT_TYPES.find((/** @type {any} */ q) => q.name === x.type); if (!t) return null;
    if (m[3] === 'on') return Object.assign(flag(['inserts', i, 'on'], x.type), { def: 1 }); if (m[3] === 'mode') return Array.isArray(t.modes) ? choice(['inserts', i, 'mode'], x.type + ' KIND', t.modes, count(t.modes.length)) : null; }
  const c = D.control(s, id), path = c && where(s, id); if (!c || !path) return null;
  /** @type {any} */ const x = { path, name: c.name, lo: c.lo, hi: c.hi, step: c.step, def: c.def, show: c.show, read: c.read, int: /\.(ratio|holes)$/.test(id) || !!c.list };
  // (a time set by hand is not in the song's time any more; a voice with no peg left sounds on)
  if (/^(delay\.time|pulse\.rate)$/.test(id)) { const div = path.slice(0, -1).concat('div'); x.also = (/** @type {any} */ q) => (Store.at(q, div) ? [[div, 0]] : []); }
  if (m && m[1] === 'lfo' && m[3] === 'rate') x.also = () => [[['lfos', n, 'div'], 0], [['lfos', n, 'wheel'], 0]];
  return x;
}
const VOICE = ['ratio', 'fine', 'level', 'pan', 'noise', 'color', 'cube', 'x', 'y', 'z', 'size', 'stretch', 'turn', 'tilt', 'period', 'start', 'holes', 'fall', ...Object.keys(FLAGS), ...range(D.HOLES, i => 'peg' + (i + 1)), 'shut'];
const FIXED = ['root', 'oct', 'glide', 'weight', 'travel.time', 'drive', 'space', 'level', 'feed', 'spread', ...['time', 'div', 'feedback', 'tone', 'mix'].map(k => 'delay.' + k), ...['rate', 'div', 'soft', 'swing', 'follower', 'bar'].map(k => 'pulse.' + k), ...['speed', 'doppler', 'for'].map(k => 'orbit.' + k),
  ...range(D.BANDS.length, i => 'bank.' + (i + 1)), ...range(4, i => 'arrange.' + (i + 1)), ...range(4, i => VOICE.map(k => 'v' + (i + 1) + '.' + k)).flat(), ...range(8, i => ['kind', 'tune', 'tone', 'level'].map(k => 'f' + (i + 1) + '.' + k)).flat(), ...range(12, i => ['shape', 'rate', 'div', 'wheel', 'over', 'under', 'depth', 'phase', 'table', 'x', 'y', 'z'].map(k => 'lfo' + (i + 1) + '.' + k)).flat()];
/** every setting there is now: the voices', and those of the effects and the lines @param {any} s */
const keys = s => FIXED.concat(s.inserts.flatMap((/** @type {any} */ x) => ['on', 'mode', 'mix', ...x.p.map((/** @type {any} */ _, /** @type {number} */ k) => 'p' + (k + 1))].map(k => 'i' + x.id + '.' + k)), s.ties.map((/** @type {any} */ t) => t.from + '>' + t.to), s.wires.map((/** @type {any} */ w) => w.from + ':' + w.to));

const has = (/** @type {any[]} */ list, /** @type {any} */ x, /** @type {string[]} */ ks) => list.find(q => ks.every(k => q[k] === x[k])), voice = (/** @type {any} */ s, /** @type {any} */ v) => s.voices[v - 1];
const id = (/** @type {any} */ x) => String(x || '').toLowerCase();
/** @type {Record<string, (s: any, a: any, env: any) => any>} */
const acts = {
  /** another program; the stops, the weight and the travel time are the instrument's and stay */
  use: (s, a) => { const p = D.PRESETS.find((/** @type {any} */ x) => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!p) return S88L10n.t('ui-lab-drone-there-is-no-drone-called-value-notice', { value: String(a.value) }); const n = D.preset(p.id); n.weight = s.weight; n.secs = s.secs; n.stops = s.stops; Object.assign(s, n); s.travel = null; },
  /** a state kept somewhere else, in its place */
  sound: (s, a) => { const n = D.state(Store.clone(a.value)); n.weight = s.weight; n.secs = s.secs; if (!Object.keys(n.stops).length) n.stops = s.stops; Object.assign(s, n); },
  tuning: (s, a) => { const t = T.LIST.find((/** @type {any} */ x) => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!t) return S88L10n.t('ui-lab-drone-there-is-no-tuning-called-value-notice', { value: String(a.value) }); D.retune(s, t.id); },
  example: (s, a) => { const l = D.tuning(s).tries, i = typeof a.value === 'number' ? a.value - 1 : l.findIndex((/** @type {any} */ x) => x.name.toUpperCase() === String(a.value).toUpperCase()); if (!l[i]) return S88L10n.t('ui-lab-drone-this-tuning-has-no-example-value-notice', { value: String(a.value) }); D.example(s, i); },
  peg: (s, a) => { const v = voice(s, a.v); if (!v || a.hole < 1 || a.hole > v.holes) return S88L10n.t('ui-lab-drone-there-is-no-such-hole-notice'); D.peg(v, a.hole - 1, a.high); },
  connect: (s, a) => { if (!s.lfos[a.lfo - 1]) return S88L10n.t('ui-lab-drone-there-is-no-lfo-lfo-notice', { lfo: String(a.lfo) }); if (!D.connect(s, a.lfo, a.to, a.amt)) return 'LFO ' + a.lfo + ' cannot move ' + a.to; },
  disconnect: (s, a) => { if (!D.route(s, a.lfo, a.to)) return 'LFO ' + a.lfo + ' does not move ' + a.to; D.unroute(s, a.lfo, a.to); },
  tie: (s, a) => { if (!D.tie(s, id(a.from), id(a.to), a.amt)) return S88L10n.t('ui-lab-drone-feedback-runs-between-v1-to-v4-notice'); },
  untie: (s, a) => { if (!has(s.ties, { from: id(a.from), to: id(a.to) }, ['from', 'to'])) return S88L10n.t('ui-lab-drone-nothing-runs-from-from-to-to-notice', { from: String(a.from), to: String(a.to) }); D.untie(s, id(a.from), id(a.to)); },
  wire: (s, a) => { if (!D.wire(s, id(a.from), id(a.to), a.amt)) return a.from + ' cannot go into ' + a.to; },
  unwire: (s, a) => { if (!has(s.wires, { from: id(a.from), to: id(a.to) }, ['from', 'to'])) return S88L10n.t('ui-lab-drone-nothing-is-drawn-from-from-to-notice', { from: String(a.from), to: String(a.to) }); D.unwire(s, id(a.from), id(a.to)); },
  out: (s, a) => { if (!D.mix(s, id(a.from), a.amt)) return a.from + ' cannot go straight out'; },
  insert: (s, a) => { const type = String(a.type).toUpperCase(); if (!D.EFFECTS().includes(type)) return S88L10n.t('ui-lab-drone-there-is-no-effect-called-type-notice', { type: String(a.type) }); const x = D.addInsert(s, type, a.v ? 1 : 2, { gear: a.v || 1 }); if (!x) return S88L10n.t('ui-lab-drone-there-is-room-for-eight-notice'); D.through(s, x); },
  remove: (s, a) => { if (!s.inserts.some((/** @type {any} */ x) => x.id === a.k)) return S88L10n.t('ui-lab-drone-there-is-no-effect-i-k-notice', { k: String(a.k) }); D.without(s, a.k); },
  carry: (s, a) => { if (!D.carry(s, a.k, a.v ? a.v - 1 : null)) return S88L10n.t('ui-lab-drone-it-cannot-go-there-notice'); },
  store: (s, a, e) => { if (!D.store(s, a.value, e.x)) return S88L10n.t('ui-lab-drone-the-places-are-a-b-c-notice'); },
  go: (s, a, e) => { if (!s.stops[a.value]) return S88L10n.t('ui-lab-drone-nothing-is-stored-as-value-notice', { value: String(a.value) }); if (!D.go(s, a.value, e.x)) return S88L10n.t('ui-lab-drone-it-is-on-its-way-there-notice'); },
  back: (s, _, e) => { if (!D.back(s, e.x)) return S88L10n.t('ui-lab-drone-it-has-not-moved-yet-notice'); },
  hold: s => { if (!s.travel) return S88L10n.t('ui-lab-drone-it-is-not-on-its-way-notice'); s.travel.hold = s.travel.hold ? 0 : 1; },
  stay: (s, _, e) => { if (!D.stay(s, e.x)) return S88L10n.t('ui-lab-drone-it-is-not-on-its-way-notice'); },
};
/** the lines and the effects a change made, moved or took away @param {any} was @param {any} is */
const rest = (was, is) => { /** @type {[string, any][]} */ const out = [], ends = ['from', 'to'], to = ['lfo', 'to'];
  if (was.tuning !== is.tuning) out.push(['tuning', { value: is.tuning }]);
  for (const x of was.inserts) if (!has(is.inserts, x, ['id', 'type'])) out.push(['remove', { k: x.id }]);
  for (const x of is.inserts) if (!has(was.inserts, x, ['id', 'type'])) out.push(['insert', D.tray(x.id) === 1 ? { type: x.type, v: x.gear } : { type: x.type }]);
  for (const [key, add, away] of [['ties', 'tie', 'untie'], ['wires', 'wire', 'unwire']]) { for (const x of was[key]) if (!has(is[key], x, ends)) out.push([away, { from: x.from, to: x.to }]); for (const x of is[key]) if (!has(was[key], x, ends)) out.push([add, { from: x.from, to: x.to, amt: x.amt }]); }
  for (const x of was.routes) if (!has(is.routes, x, to)) out.push(['disconnect', { lfo: x.lfo, to: x.to }]); for (const x of is.routes) if (!has(was.routes, x, [...to, 'amt'])) out.push(['connect', { lfo: x.lfo, to: x.to, amt: x.amt }]);
  return out; };
Store.define({ id: 'drone', title: S88L10n.t('ui-lab-drone-drone-lab-title'), fresh: () => D.preset('cab55'), read: D.state, setting, keys, acts, rest, env: () => ({ x: root.S88DronePlayer ? root.S88DronePlayer.progress() : 1 }) });
if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof window !== 'undefined' ? window : globalThis);
