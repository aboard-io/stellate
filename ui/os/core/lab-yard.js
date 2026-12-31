// THE YARD, as the labs' store has it (docs/YARD.md): one world of things that move and things that sound when something reaches them.
// Here is what it is set to and what can be done to it. What happens in it is worked out by ui/os/core/yard-world.js, played by
// ui/os/core/yard-player.js. The commands are ui/os/app/yard.js, the page ui/yard.js.
// A state: the world's own settings (WORLD), things: [{ id, kind, the fields of its kind }], lfos: [{ to, rate, depth, shape }], lock?
// The world is 160 across and 100 high, in tenths of a metre, y up from the ground. A thing's setting is called ID.FIELD ("3.note"),
// an LFO's lN.FIELD ("l1.rate"): both are set as the world's own are.
// Defines window.S88Yard { KINDS, WORLD, WIDE, HIGH, field(thing, key), swayed(state): what an LFO can move, presets, hash }.
(function (/** @type {typeof globalThis & { S88Yard?: S88YardApi }} */ root) {
'use strict';
const Store = root.S88LabStore, K = root.S88SeqKit;
if (!Store || !K) return;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
const { whole, clamp, mod } = K, WIDE = 160, HIGH = 100, MOST = 40, LFOS = 4;
/** @param {unknown} v @returns {v is object} */
const isObj = v => !!v && typeof v === 'object';
/** @type {Record<string, [number, number, number, number?]>} lowest, highest, usual, step */
const FIELDS = {
  note: [-14, 28, 0], loud: [0, 100, 80], x: [0, WIDE, 80], y: [0, HIGH, 50], vx: [-200, 200, 0], vy: [-200, 200, 0], every: [0, 64, 0], long: [5, 90, 45], lean: [-90, 90, 40],
  wide: [5, 48, 25], turn: [0.5, 64, 4, 0.25], hits: [1, 16, 4], steps: [1, 16, 16], chord: [1, 5, 1], drops: [0, 16, 0], fast: [5, 90, 25], tilt: [-90, 90, 0],
};
/** the kinds of thing, in the order of the palette, and what each is set by @type {Record<string, string[]>} */
const KINDS = {
  ball: ['note', 'loud', 'x', 'y', 'vx', 'vy', 'every'], swing: ['note', 'loud', 'x', 'y', 'long', 'lean'], planet: ['note', 'loud', 'x', 'y', 'wide', 'turn', 'hits', 'steps', 'chord', 'drops'], fly: ['x', 'y', 'fast'],
  flower: ['note', 'loud', 'x', 'y'], stone: ['note', 'loud', 'x', 'y'], string: ['note', 'loud', 'x', 'y', 'long', 'tilt'],
};
/** @type {Record<string, Record<string, number>>} */
const USUAL = { string: { long: 30 } };
const usual = (/** @type {string} */ kind, /** @type {string} */ f) => { const v = USUAL[kind]?.[f]; if (v != null) return v; const field = FIELDS[f]; if (!field) throw new TypeError('Unknown field'); return field[2]; };
const near = (/** @type {number} */ v, /** @type {number} */ step) => Math.round(Math.round(v / step) * step * 100) / 100;
const beats = (/** @type {number} */ v) => msg('yard-beats', { n: v }), percent = (/** @type {number} */ v) => v + '%';
const metres = (/** @type {number} */ v) => (v / 10).toFixed(1) + ' m', speed = (/** @type {number} */ v) => (v / 10).toFixed(1) + ' m/s', degrees = (/** @type {number} */ v) => v + '°';
/** @type {Record<string, (v: number) => string>} */
const SHOW = { every: v => (v ? beats(v) : msg('yard-once')), turn: beats, loud: v => (v ? percent(v) : msg('yard-silent')), x: metres, y: metres, long: metres, wide: metres, vx: speed, vy: speed, fast: speed, lean: degrees, tilt: degrees, drops: v => (v ? msg('yard-each', { n: v }) : msg('yard-none')) };

/** the world's own: lowest, highest, usual, how it is said @type {Record<string, [number, number, number, ((v: number) => string)?]>} */
const WORLD = {
  tempo: [30, 240, 120, v => v + ' BPM'], gravity: [0, 200, 100, percent], bounce: [0, 100, 100, percent], air: [0, 100, 0, percent], wind: [-100, 100, 0, percent], len: [5, 800, 50, v => beats(v / 100)],
  low: [24, 84, 60, v => root.S88?.noteName?.(v) || String(v)], loud: [0, 127, 100], near: [0, 100, 60, v => (v ? v + ' ms' : msg('yard-no'))], most: [1, 16, 8], bars: [1, 16, 4], seed: [0, 9999, 1], track: [-1, 63, -1, v => (v < 0 ? msg('yard-own') : String(v + 1))], follow: [0, 1, 0, v => msg(v ? 'yard-yes' : 'yard-no')], stand: [0, 1, 0, v => msg(v ? 'yard-yes' : 'yard-no')],
};
/** what is chosen by name: how it is kept, and the message of its name @type {Record<string, [string | number, string][]>} */
const CHOICES = {
  ground: [['own', 'yard-ground-own'], ['place', 'yard-ground-place'], ['quiet', 'yard-ground-quiet']],
  tight: [[0, 'yard-tight-free'], [4, 'yard-tight-16'], [2, 'yard-tight-8'], [3, 'yard-tight-3']],
  voice: [['Kalimba, model', 'yard-v-kalimba'], ['Marimba, model', 'yard-v-marimba'], ['Vibraphone, model', 'yard-v-vibes'], ['Tubular bells, model', 'yard-v-bells'], ['Harp, model', 'yard-v-harp'], ['Grand piano, model', 'yard-v-piano'], ['Synth pluck', 'yard-v-pluck'], ['Soft saw pad', 'yard-v-pad']],
};
// (the shapes that need nothing drawn: the names are the song's LFOs')
const SHAPES = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10];
/** @type {Record<string, [number, number, number, number]>} */
const LFO = { rate: [0.25, 64, 8, 0.25], depth: [0, 100, 30, 1] };
const FIXED = new Set(['near', 'most', 'bars', 'seed', 'track', 'follow', 'stand']);

const num = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def, step = 1) => (typeof v === 'number' && isFinite(v) ? clamp(near(v, step), lo, hi) : def);
/** @param {object} o @param {string} kind @param {number} id @returns {YardThing} */
const thing = (o, kind, id) => {
  /** @type {YardThing} */
  const q = { id, kind };
  for (const f of KINDS[kind] || []) {
    const def = FIELDS[f];
    if (!def) continue;
    Reflect.set(q, f, num(Reflect.get(o, f), def[0], def[1], usual(kind, f), def[3]));
  }
  if (q.hits !== undefined && q.steps !== undefined && q.hits > q.steps) q.hits = q.steps;
  return q;
};
/** @param {unknown} o @returns {YardState} */
const read = o => {
  const q = isObj(o) ? o : {};
  const wv = (/** @type {string} */ k) => { const w = WORLD[k]; return w ? whole(Reflect.get(q, k), w[0], w[1], w[2]) : 0; };
  const cv = (/** @type {string} */ k) => { const list = CHOICES[k] || [], raw = Reflect.get(q, k); return list.some(([v]) => v === raw) ? raw : list[0]?.[0]; };
  const groundRaw = cv('ground'), tightRaw = cv('tight'), voiceRaw = cv('voice');
  /** @type {YardState} */
  const s = {
    tempo: wv('tempo'), gravity: wv('gravity'), bounce: wv('bounce'), air: wv('air'), wind: wv('wind'), len: wv('len'),
    low: wv('low'), loud: wv('loud'), near: wv('near'), most: wv('most'), bars: wv('bars'), seed: wv('seed'),
    track: wv('track'), follow: wv('follow'), stand: wv('stand'),
    ground: typeof groundRaw === 'string' ? groundRaw : 'own',
    tight: typeof tightRaw === 'number' ? tightRaw : 0,
    voice: typeof voiceRaw === 'string' ? voiceRaw : 'Kalimba, model',
    things: [], lfos: [],
  };
  /** @type {Set<number>} */
  const used = new Set();
  const rawThings = Reflect.get(q, 'things');
  if (Array.isArray(rawThings)) {
    for (const t of rawThings) {
      if (s.things.length >= MOST || !isObj(t)) continue;
      const kind = Reflect.get(t, 'kind');
      if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) continue;
      const tid = Reflect.get(t, 'id');
      let id = typeof tid === 'number' && Number.isInteger(tid) && tid > 0 && tid < 10000 && !used.has(tid) ? tid : 1;
      while (used.has(id)) ++id;
      used.add(id);
      s.things.push(thing(t, kind, id));
    }
  }
  const rawLfos = Reflect.get(q, 'lfos');
  if (Array.isArray(rawLfos)) {
    for (const l of rawLfos) {
      if (s.lfos.length >= LFOS || !isObj(l)) continue;
      const to = Reflect.get(l, 'to');
      if (typeof to !== 'string' || !sways(s, to)) continue;
      const shape = Reflect.get(l, 'shape');
      s.lfos.push({ to, rate: num(Reflect.get(l, 'rate'), 0.25, 64, 8, 0.25), depth: whole(Reflect.get(l, 'depth'), 0, 100, 30), shape: typeof shape === 'number' && SHAPES.includes(shape) ? shape : 0 });
    }
  }
  const lock = Reflect.get(q, 'lock');
  if (isObj(lock) && typeof Reflect.get(lock, 'to') === 'string') {
    /** @type {unknown} */
    const cloned = JSON.parse(JSON.stringify(lock));
    if (isObj(cloned)) s.lock = cloned;
  }
  const preset = Reflect.get(q, 'preset'), p = PRESETS.find(x => x.id === preset);
  if (p) s.preset = p.id;
  return s;
};
const find = (/** @type {YardState} */ s, /** @type {unknown} */ id) => s.things.findIndex(t => t.id === Number(id));
/** can an LFO move it? */
const sways = (/** @type {YardState} */ s, /** @type {string} */ k) => {
  if (Object.hasOwn(WORLD, k)) return !FIXED.has(k);
  const [id, f] = String(k).split('.'), t = s.things[find(s, id)];
  return !!t && !!f && f !== 'lean' && (KINDS[t.kind] || []).includes(f);
};
const swayed = (/** @type {YardState} */ s) => [...Object.keys(WORLD).filter(k => !FIXED.has(k)), ...s.things.flatMap(t => (KINDS[t.kind] || []).filter(f => f !== 'lean').map(f => t.id + '.' + f))];
const named = (/** @type {YardThing} */ t) => msg('yard-k-' + t.kind) + ' ' + t.id;
/** @param {string} say @param {[number, number, number, (number | undefined)?]} bounds @param {(string | number)[]} path @param {((v: number) => string) | undefined} show @param {string} [front] @returns {LabSettingDef<YardState>} */
const of = (say, [lo, hi, def, step], path, show, front = '') => ({ path, name: (front + msg(say)).toUpperCase(), short: msg(say), tip: msg(say + '-tip'), lo, hi, step: step || 1, int: !step || step === 1, def, show: show || String });
/** @param {string} say @param {(string | number)[]} path @param {[string | number, string][]} list @param {string} [front] @returns {LabSettingDef<YardState>} */
const chosen = (say, path, list, front = '') => ({ path, name: (front + msg(say)).toUpperCase(), short: msg(say), tip: msg(say + '-tip'), values: list.map(q => q[0]), names: list.map(q => q[1]) });
/** @param {YardState} s @param {string} k @returns {LabSettingDef<YardState> | null} */
const setting = (s, k) => {
  k = String(k);
  const w = Object.hasOwn(WORLD, k) ? WORLD[k] : undefined;
  if (w) return of('yard-' + k, [w[0], w[1], w[2]], [k], w[3]);
  const ch = Object.hasOwn(CHOICES, k) ? CHOICES[k] : undefined;
  if (ch) return chosen('yard-' + k, [k], ch.map(([v, m]) => [v, msg(m)]));
  const [id, f] = k.split('.');
  if (!id || !f) return null;
  if (/^l\d$/.test(id)) {
    const i = +(id[1] || '0') - 1, l = s.lfos[i];
    if (!l) return null;
    const front = 'LFO ' + (i + 1) + ' ';
    const lf = Object.hasOwn(LFO, f) ? LFO[f] : undefined;
    if (lf) return of('yard-lfo-' + f, lf, ['lfos', i, f], f === 'rate' ? beats : percent, front);
    if (f === 'shape') return chosen('yard-lfo-shape', ['lfos', i, 'shape'], SHAPES.map(n => [n, root.S88.LFO_SHAPES[n] ?? '']), front);
    return null;
  }
  const i = find(s, id), t = s.things[i], def = FIELDS[f];
  if (!t || !def || !(KINDS[t.kind] || []).includes(f)) return null;
  return of('yard-f-' + f, [def[0], def[1], usual(t.kind, f), def[3]], ['things', i, f], SHOW[f], named(t) + ' ');
};
/** @param {YardState} [s] */
const keys = s => (s ? [...Object.keys(WORLD), ...Object.keys(CHOICES), ...s.things.flatMap(t => (KINDS[t.kind] || []).map(f => t.id + '.' + f)), ...s.lfos.flatMap((_, i) => ['rate', 'depth', 'shape'].map(f => 'l' + (i + 1) + '.' + f))] : [...Object.keys(WORLD), ...Object.keys(CHOICES)]);
/** @typedef {{ value?: unknown, id?: unknown, kind?: unknown, note?: unknown, x?: unknown, y?: unknown, vx?: unknown, vy?: unknown, to?: unknown, rate?: unknown, depth?: unknown, shape?: unknown }} YardActArgs */
const gone = (/** @type {YardActArgs} */ a) => msg('yard-no-thing', { n: a.id == null ? '' : String(a.id) });
const KEEPS = ['tempo', 'follow', 'track', 'voice', 'stand', 'lock', 'bars', 'loud', 'near'];
const mine = (/** @type {YardState} */ s) => { delete s.preset; };
/** @type {Record<string, (s: YardState, a: YardActArgs) => string | undefined | void>} */
const acts = {
  // (another world keeps how it is played: its speed, its sound, where it stands)
  use: (s, a) => {
    const p = PRESETS.find(x => x.id === a.value);
    if (!p) return msg('yard-no-start', { name: String(a.value ?? '') });
    const n = read({ ...p.make(), preset: p.id });
    for (const k of KEEPS) { const v = Reflect.get(s, k); if (v !== undefined) Reflect.set(n, k, v); }
    delete s.lock; delete s.preset; Object.assign(s, n);
    return;
  },
  add: (s, a) => {
    const kind = a.kind;
    if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) return msg('yard-no-kind', { name: String(kind ?? '') });
    if (s.things.length >= MOST) return msg('yard-full', { n: MOST });
    const id = Math.max(0, ...s.things.map(t => t.id)) + 1;
    const o = { ...a };
    if (o.note == null) o.note = Math.round((typeof o.y === 'number' ? o.y : 50) / HIGH * 14);
    s.things.push(thing(o, kind, id)); mine(s);
    return;
  },
  place: (s, a) => {
    const t = s.things[find(s, a.id)]; if (!t) return gone(a);
    for (const k of ['x', 'y']) { const v = Reflect.get(a, k), f = FIELDS[k], cur = Reflect.get(t, k); if (v != null && f) Reflect.set(t, k, num(v, f[0], f[1], typeof cur === 'number' ? cur : f[2])); }
    mine(s); return;
  },
  throw: (s, a) => {
    const t = s.things[find(s, a.id)]; if (!t) return gone(a);
    if (t.kind !== 'ball') return msg('yard-no-throw');
    for (const k of ['x', 'y', 'vx', 'vy']) { const v = Reflect.get(a, k), f = FIELDS[k], cur = Reflect.get(t, k); if (v != null && f) Reflect.set(t, k, num(v, f[0], f[1], typeof cur === 'number' ? cur : f[2])); }
    mine(s); return;
  },
  take: (s, a) => {
    const i = find(s, a.id), cur = s.things[i]; if (!cur) return gone(a);
    const id = cur.id; s.things.splice(i, 1); s.lfos = s.lfos.filter(l => !l.to.startsWith(id + '.')); mine(s); return;
  },
  empty: s => { s.things = []; s.lfos = s.lfos.filter(l => !l.to.includes('.')); mine(s); },
  sway: (s, a) => {
    const to = typeof a.to === 'string' ? a.to : '';
    if (!to || !sways(s, to)) return msg('yard-no-sway', { name: String(a.to ?? '') });
    const was = s.lfos.find(l => l.to === to);
    if (!was && s.lfos.length >= LFOS) return msg('yard-lfo-full', { n: LFOS });
    const l = was || { to, rate: 8, depth: 30, shape: 0 };
    if (!was) s.lfos.push(l);
    if (a.rate != null) l.rate = num(a.rate, 0.25, 64, 8, 0.25);
    if (a.depth != null) l.depth = whole(a.depth, 0, 100, 30);
    if (a.shape != null) { const n = root.S88.LFO_SHAPES.indexOf(String(a.shape).toUpperCase()); if (!SHAPES.includes(n)) return msg('yard-no-shape', { name: String(a.shape) }); l.shape = n; }
    mine(s); return;
  },
  still: (s, a) => { const i = s.lfos.findIndex(l => l.to === a.to); if (i < 0) return msg('yard-no-lfo', { name: String(a.to ?? '') }); s.lfos.splice(i, 1); mine(s); return; },
};
/** what its settings do not cover: things put in and taken away, LFOs @param {YardState} was @param {YardState} is @returns {[string, object][]} */
const rest = (was, is) => {
  /** @type {[string, object][]} */
  const out = [];
  const by = new Map(is.things.map(t => [t.id, t]));
  for (const t of was.things) if (by.get(t.id)?.kind !== t.kind) out.push(['take', { id: t.id }]);
  for (const t of is.things) if (!was.things.some(q => q.id === t.id && q.kind === t.kind)) { const { id: _id, ...o } = t; out.push(['add', o]); }
  return out;
};
// <spl yard> made by tools/content.mjs from ui/spl/rooms/yard.spl: change it there
/** @type {YardPreset[]} */
const PRESETS = [
  { id: 'rings', say: 'yard-p-rings', make: () => ({ low: 60, len: 40, things: [{ kind: 'planet', note: -7, x: 80, y: 50, wide: 45, turn: 2, hits: 3, steps: 8, chord: 1, drops: 0 }, { kind: 'planet', note: 0, x: 80, y: 50, wide: 34, turn: 4, hits: 5, steps: 16, chord: 3, drops: 0 }, { kind: 'planet', note: 7, x: 80, y: 50, wide: 23, turn: 3, hits: 7, steps: 12, chord: 3, drops: 0 }, { kind: 'planet', note: 14, x: 80, y: 50, wide: 12, turn: 4, hits: 4, steps: 16, chord: 1, drops: 0 }] }) },
  { id: 'balls', say: 'yard-p-balls', make: () => ({ bounce: 100, things: [{ kind: 'ball', note: 0, x: 45, y: 88, vx: 0, vy: 0, every: 0 }, { kind: 'ball', note: 4, x: 80, y: 62, vx: 0, vy: 0, every: 0 }, { kind: 'ball', note: 9, x: 115, y: 40, vx: 0, vy: 0, every: 0 }] }) },
  { id: 'landing', say: 'yard-p-landing', make: () => ({ ground: 'place', bounce: 86, low: 48, len: 60, things: [{ kind: 'ball', note: 0, x: 25, y: 22, vx: 22, vy: -110, every: 16, loud: 60 }, { kind: 'ball', note: 4, x: 150, y: 74, vx: -32, vy: 0, every: 12, loud: 70 }, { kind: 'ball', note: 7, x: 63, y: 50, vx: 8, vy: 60, every: 8, loud: 70 }, { kind: 'ball', note: 2, x: 124, y: 67, vx: -23, vy: 30, every: 16, loud: 60 }] }) },
  { id: 'swings', say: 'yard-p-swings', make: () => ({ gravity: 200, low: 55, things: [{ kind: 'swing', note: 14, x: 56, y: 96, long: 7, lean: 25 }, { kind: 'swing', note: 9, x: 68, y: 96, long: 17, lean: 25 }, { kind: 'swing', note: 7, x: 80, y: 96, long: 30, lean: 25 }, { kind: 'swing', note: 4, x: 92, y: 96, long: 46, lean: 25 }, { kind: 'swing', note: 0, x: 104, y: 96, long: 90, lean: 25 }] }) },
  { id: 'dawn', say: 'yard-p-dawn', make: () => ({ seed: 26, low: 48, len: 120, things: [{ kind: 'planet', note: -5, x: 80, y: 50, wide: 47, turn: 8, hits: 3, steps: 8, chord: 1, drops: 0, loud: 70 }, { kind: 'planet', note: 4, x: 80, y: 78, wide: 16, turn: 12, hits: 5, steps: 16, chord: 3, drops: 0, loud: 45 }, { kind: 'fly', x: 30, y: 30, fast: 34 }, { kind: 'fly', x: 120, y: 60, fast: 30 }, { kind: 'fly', x: 70, y: 24, fast: 32 }, { kind: 'flower', note: 7, x: 22, y: 26 }, { kind: 'flower', note: 9, x: 48, y: 40 }, { kind: 'flower', note: 4, x: 74, y: 18 }, { kind: 'flower', note: 11, x: 96, y: 48 }, { kind: 'flower', note: 8, x: 122, y: 30 }, { kind: 'flower', note: 14, x: 144, y: 56 }, { kind: 'stone', note: 0, x: 60, y: 6 }, { kind: 'stone', note: 2, x: 110, y: 6 }], lfos: [{ to: '1.note', rate: 32, depth: 10, shape: 4 }, { to: '2.note', rate: 64, depth: 12, shape: 0 }] }) },
  { id: 'rain', say: 'yard-p-rain', make: () => ({ len: 25, things: [{ kind: 'fly', x: 30, y: 80, fast: 70 }, { kind: 'fly', x: 60, y: 85, fast: 62 }, { kind: 'fly', x: 100, y: 90, fast: 66 }, { kind: 'fly', x: 140, y: 80, fast: 74 }, { kind: 'flower', note: 0, x: 16, y: 14 }, { kind: 'flower', note: 4, x: 34, y: 28 }, { kind: 'flower', note: 2, x: 52, y: 20 }, { kind: 'flower', note: 7, x: 70, y: 38 }, { kind: 'flower', note: 5, x: 88, y: 24 }, { kind: 'flower', note: 9, x: 106, y: 42 }, { kind: 'flower', note: 6, x: 124, y: 18 }, { kind: 'flower', note: 11, x: 142, y: 50 }, { kind: 'stone', note: -7, x: 80, y: 66 }] }) },
  { id: 'dusk', say: 'yard-p-dusk', make: () => ({ seed: 5, low: 48, len: 220, loud: 84, things: [{ kind: 'planet', note: -7, x: 80, y: 52, wide: 44, turn: 6, hits: 3, steps: 8, chord: 3, drops: 0, loud: 60 }, { kind: 'fly', x: 40, y: 34, fast: 26 }, { kind: 'fly', x: 110, y: 30, fast: 23 }, { kind: 'fly', x: 70, y: 24, fast: 28 }, { kind: 'fly', x: 20, y: 40, fast: 21 }, { kind: 'flower', note: 0, x: 24, y: 22 }, { kind: 'flower', note: 4, x: 50, y: 44 }, { kind: 'flower', note: 7, x: 78, y: 30 }, { kind: 'flower', note: 9, x: 104, y: 52 }, { kind: 'flower', note: 2, x: 136, y: 36 }, { kind: 'stone', note: -3, x: 64, y: 5 }, { kind: 'stone', note: -7, x: 120, y: 5 }] }) },
  { id: 'bloom', say: 'yard-p-bloom', make: () => ({ seed: 27, low: 60, len: 60, things: [{ kind: 'planet', note: 0, x: 80, y: 50, wide: 20, turn: 8, hits: 7, steps: 16, chord: 3, drops: 0, loud: 50 }, { kind: 'fly', x: 20, y: 60, fast: 44 }, { kind: 'fly', x: 50, y: 40, fast: 40 }, { kind: 'fly', x: 110, y: 50, fast: 42 }, { kind: 'fly', x: 140, y: 30, fast: 48 }, { kind: 'flower', note: 7, x: 14, y: 30 }, { kind: 'flower', note: 9, x: 32, y: 46 }, { kind: 'flower', note: 11, x: 50, y: 62 }, { kind: 'flower', note: 14, x: 68, y: 74 }, { kind: 'flower', note: 16, x: 86, y: 80 }, { kind: 'flower', note: 14, x: 104, y: 70 }, { kind: 'flower', note: 11, x: 122, y: 56 }, { kind: 'flower', note: 9, x: 140, y: 42 }, { kind: 'flower', note: 4, x: 78, y: 24 }] }) },
  { id: 'harp', say: 'yard-p-harp', make: () => ({ seed: 40, low: 48, len: 180, voice: 'Harp, model', things: [{ kind: 'planet', note: -5, x: 40, y: 85, wide: 12, turn: 8, hits: 2, steps: 8, chord: 1, drops: 0, loud: 75 }, { kind: 'planet', note: 2, x: 114, y: 85, wide: 12, turn: 8, hits: 5, steps: 16, chord: 3, drops: 0, loud: 55 }, { kind: 'fly', x: 36, y: 20, fast: 40 }, { kind: 'fly', x: 100, y: 14, fast: 36 }, { kind: 'string', note: 0, x: 28, y: 40, long: 40, tilt: 78 }, { kind: 'string', note: 2, x: 42, y: 48, long: 40, tilt: 82 }, { kind: 'string', note: 4, x: 56, y: 56, long: 40, tilt: 85 }, { kind: 'string', note: 6, x: 70, y: 62, long: 40, tilt: 88 }, { kind: 'string', note: 7, x: 84, y: 62, long: 40, tilt: -88 }, { kind: 'string', note: 9, x: 98, y: 56, long: 40, tilt: -85 }, { kind: 'string', note: 11, x: 112, y: 48, long: 40, tilt: -82 }, { kind: 'string', note: 14, x: 126, y: 40, long: 40, tilt: -78 }], lfos: [{ to: '1.note', rate: 32, depth: 10, shape: 4 }, { to: '2.note', rate: 64, depth: 10, shape: 4 }] }) },
  { id: 'moon', say: 'yard-p-moon', make: () => ({ bounce: 65, low: 55, len: 45, things: [{ kind: 'planet', note: 0, x: 80, y: 66, wide: 28, turn: 8, hits: 5, steps: 8, chord: 3, drops: 3 }, { kind: 'stone', note: -7, x: 62, y: 8 }, { kind: 'stone', note: -5, x: 104, y: 8 }, { kind: 'string', note: 4, x: 40, y: 34, long: 44, tilt: -17 }, { kind: 'string', note: 7, x: 80, y: 24, long: 40, tilt: 11 }, { kind: 'string', note: 9, x: 122, y: 34, long: 44, tilt: 20 }] }) },
  { id: 'shaken', say: 'yard-p-shaken', make: () => ({ seed: 52, gravity: 200, low: 48, len: 90, things: [{ kind: 'swing', note: -7, x: 80, y: 96, long: 74, lean: 62 }, { kind: 'swing', note: 0, x: 136, y: 96, long: 22, lean: 30, loud: 60 }, { kind: 'fly', x: 20, y: 30, fast: 40 }, { kind: 'fly', x: 130, y: 24, fast: 36 }, { kind: 'flower', note: 4, x: 34, y: 24 }, { kind: 'flower', note: 7, x: 52, y: 22 }, { kind: 'flower', note: 9, x: 66, y: 17 }, { kind: 'flower', note: 11, x: 94, y: 17 }, { kind: 'flower', note: 14, x: 108, y: 22 }, { kind: 'flower', note: 16, x: 126, y: 24 }] }) },
  { id: 'all', say: 'yard-p-all', make: () => ({ seed: 17, most: 3, bounce: 65, low: 48, len: 60, things: [{ kind: 'ball', note: 4, x: 78, y: 88, vx: 6, vy: 0, every: 16 }, { kind: 'swing', note: 0, x: 40, y: 96, long: 66, lean: 48 }, { kind: 'planet', note: 7, x: 112, y: 68, wide: 24, turn: 8, hits: 5, steps: 8, chord: 3, drops: 4 }, { kind: 'fly', x: 140, y: 80, fast: 26 }, { kind: 'flower', note: 9, x: 24, y: 24 }, { kind: 'flower', note: 11, x: 56, y: 26 }, { kind: 'flower', note: 14, x: 142, y: 40 }, { kind: 'stone', note: -3, x: 78, y: 7 }, { kind: 'string', note: 2, x: 104, y: 26, long: 36, tilt: -16 }], lfos: [{ to: 'wind', rate: 16, depth: 20, shape: 0 }] }) },
];
// </spl>
Store.define({ id: 'yard', title: 'THE YARD', presets: PRESETS, read, fresh: () => read({ ...PRESETS[0]?.make(), preset: PRESETS[0]?.id }), keys, setting, acts, rest });
/** @type {S88YardApi} */
const api = { KINDS, FIELDS, WORLD, CHOICES, SHAPES, WIDE, HIGH, MOST, LFOS, swayed, named, presets: PRESETS, usual, mod, hash: K.hash };
root.S88Yard = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
