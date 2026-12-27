// THE YARD, as the labs' store has it (docs/YARD.md): one world of things that move and things that sound when something reaches them.
// Here is what it is set to and what can be done to it. What happens in it is worked out by ui/os/core/yard-world.js, played by
// ui/os/core/yard-player.js. The commands are ui/os/app/yard.js, the page ui/yard.js.
// A state: the world's own settings (WORLD), things: [{ id, kind, the fields of its kind }], lfos: [{ to, rate, depth, shape }], lock?
// The world is 160 across and 100 high, in tenths of a metre, y up from the ground. A thing's setting is called ID.FIELD ("3.note"),
// an LFO's lN.FIELD ("l1.rate"): both are set as the world's own are.
// Defines window.S88Yard { KINDS, WORLD, WIDE, HIGH, field(thing, key), swayed(state): what an LFO can move, presets, hash }.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, K = root.S88SeqKit; if (!Store || !K) return;
const msg = (/** @type {string} */ id, /** @type {any} */ o = undefined) => root.S88L10n.t(id, o), { whole, clamp, mod } = K, WIDE = 160, HIGH = 100, MOST = 40, LFOS = 4;
/** @type {Record<string, [number, number, number, number?]>} lowest, highest, usual, step */
const FIELDS = {
  note: [-14, 28, 0], loud: [0, 100, 80], x: [0, WIDE, 80], y: [0, HIGH, 50], vx: [-200, 200, 0], vy: [-200, 200, 0], every: [0, 64, 0], long: [5, 90, 45], lean: [-90, 90, 40],
  wide: [5, 48, 25], turn: [0.5, 64, 4, 0.25], hits: [1, 16, 4], steps: [1, 16, 16], chord: [1, 5, 1], drops: [0, 16, 0], fast: [5, 90, 25], tilt: [-90, 90, 0],
};
/** the kinds of thing, in the order of the palette, and what each is set by */
const KINDS = /** @type {Record<string, string[]>} */ ({
  ball: ['note', 'loud', 'x', 'y', 'vx', 'vy', 'every'], swing: ['note', 'loud', 'x', 'y', 'long', 'lean'], planet: ['note', 'loud', 'x', 'y', 'wide', 'turn', 'hits', 'steps', 'chord', 'drops'], fly: ['x', 'y', 'fast'],
  flower: ['note', 'loud', 'x', 'y'], stone: ['note', 'loud', 'x', 'y'], string: ['note', 'loud', 'x', 'y', 'long', 'tilt'],
});
const USUAL = /** @type {Record<string, any>} */ ({ string: { long: 30 } });
const usual = (/** @type {string} */ kind, /** @type {string} */ f) => USUAL[kind]?.[f] ?? FIELDS[f][2];
const near = (/** @type {number} */ v, /** @type {number} */ step) => Math.round(Math.round(v / step) * step * 100) / 100;
const beats = (/** @type {number} */ v) => msg('yard-beats', { n: v }), percent = (/** @type {number} */ v) => v + '%', metres = (/** @type {number} */ v) => (v / 10).toFixed(1) + ' m', speed = (/** @type {number} */ v) => (v / 10).toFixed(1) + ' m/s', degrees = (/** @type {number} */ v) => v + '°';
const SHOW = /** @type {Record<string, (v: number) => string>} */ ({ every: v => (v ? beats(v) : msg('yard-once')), turn: beats, loud: v => (v ? percent(v) : msg('yard-silent')), x: metres, y: metres, long: metres, wide: metres, vx: speed, vy: speed, fast: speed, lean: degrees, tilt: degrees, drops: v => (v ? msg('yard-each', { n: v }) : msg('yard-none')) });

/** the world's own: lowest, highest, usual, how it is said */
const WORLD = /** @type {Record<string, [number, number, number, ((v: number) => string)?]>} */ ({
  tempo: [30, 240, 120, v => v + ' BPM'], gravity: [0, 200, 100, percent], bounce: [0, 100, 100, percent], air: [0, 100, 0, percent], wind: [-100, 100, 0, percent], len: [5, 800, 50, v => beats(v / 100)],
  low: [24, 84, 60, v => root.S88?.noteName?.(v) || String(v)], loud: [0, 127, 100], near: [0, 100, 60, v => (v ? v + ' ms' : msg('yard-no'))], most: [1, 16, 8], bars: [1, 16, 4], seed: [0, 9999, 1], track: [-1, 63, -1, v => (v < 0 ? msg('yard-own') : String(v + 1))], follow: [0, 1, 0, v => msg(v ? 'yard-yes' : 'yard-no')], stand: [0, 1, 0, v => msg(v ? 'yard-yes' : 'yard-no')],
});
/** what is chosen by name: how it is kept, and the message of its name */
const CHOICES = /** @type {Record<string, [any, string][]>} */ ({
  ground: [['own', 'yard-ground-own'], ['place', 'yard-ground-place'], ['quiet', 'yard-ground-quiet']],
  tight: [[0, 'yard-tight-free'], [4, 'yard-tight-16'], [2, 'yard-tight-8'], [3, 'yard-tight-3']],
  voice: [['Kalimba, model', 'yard-v-kalimba'], ['Marimba, model', 'yard-v-marimba'], ['Vibraphone, model', 'yard-v-vibes'], ['Tubular bells, model', 'yard-v-bells'], ['Harp, model', 'yard-v-harp'], ['Grand piano, model', 'yard-v-piano'], ['Synth pluck', 'yard-v-pluck'], ['Soft saw pad', 'yard-v-pad']],
});
// (the shapes that need nothing drawn: the names are the song's LFOs')
const SHAPES = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10], LFO = /** @type {Record<string, [number, number, number, number]>} */ ({ rate: [0.25, 64, 8, 0.25], depth: [0, 100, 30, 1] });
const FIXED = new Set(['near', 'most', 'bars', 'seed', 'track', 'follow', 'stand']);

const num = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ def, /** @type {number} */ step = 1) => (typeof v === 'number' && isFinite(v) ? clamp(near(v, step), lo, hi) : def);
const thing = (/** @type {any} */ o, /** @type {number} */ id) => { const q = /** @type {any} */ ({ id, kind: o.kind }); for (const f of KINDS[o.kind]) { const [lo, hi, , step] = FIELDS[f]; q[f] = num(o[f], lo, hi, usual(o.kind, f), step); } if (q.hits > q.steps) q.hits = q.steps; return q; };
const read = (/** @type {any} */ o) => {
  const q = o && typeof o === 'object' ? o : {}, s = /** @type {any} */ ({}); for (const k in WORLD) s[k] = whole(q[k], WORLD[k][0], WORLD[k][1], WORLD[k][2]);
  for (const k in CHOICES) s[k] = CHOICES[k].some(([v]) => v === q[k]) ? q[k] : CHOICES[k][0][0];
  const used = new Set(); s.things = (Array.isArray(q.things) ? q.things : []).filter((/** @type {any} */ t) => t && Object.hasOwn(KINDS, t.kind)).slice(0, MOST).map((/** @type {any} */ t) => { let id = Number.isInteger(t.id) && t.id > 0 && t.id < 10000 && !used.has(t.id) ? t.id : 1; while (used.has(id)) ++id; used.add(id); return thing(t, id); });
  s.lfos = (Array.isArray(q.lfos) ? q.lfos : []).filter((/** @type {any} */ l) => l && typeof l.to === 'string' && sways(s, l.to)).slice(0, LFOS).map((/** @type {any} */ l) => ({ to: l.to, rate: num(l.rate, 0.25, 64, 8, 0.25), depth: whole(l.depth, 0, 100, 30), shape: SHAPES.includes(l.shape) ? l.shape : 0 }));
  if (q.lock && typeof q.lock === 'object' && typeof q.lock.to === 'string') s.lock = JSON.parse(JSON.stringify(q.lock)); const p = lab.presets.find((/** @type {any} */ x) => x.id === q.preset); if (p) s.preset = p.id; return s;
};
const find = (/** @type {any} */ s, /** @type {any} */ id) => s.things.findIndex((/** @type {any} */ t) => t.id === Number(id));
/** can an LFO move it? */
const sways = (/** @type {any} */ s, /** @type {string} */ k) => { if (Object.hasOwn(WORLD, k)) return !FIXED.has(k); const [id, f] = String(k).split('.'), t = s.things[find(s, id)]; return !!t && f !== 'lean' && KINDS[t.kind].includes(f); };
const swayed = (/** @type {any} */ s) => [...Object.keys(WORLD).filter(k => !FIXED.has(k)), ...s.things.flatMap((/** @type {any} */ t) => KINDS[t.kind].filter(f => f !== 'lean').map(f => t.id + '.' + f))];
const named = (/** @type {any} */ t) => msg('yard-k-' + t.kind) + ' ' + t.id;
const of = (/** @type {string} */ say, /** @type {any[]} */ [lo, hi, def, step], /** @type {any} */ path, /** @type {any} */ show, front = '') => ({ path, name: (front + msg(say)).toUpperCase(), short: msg(say), tip: msg(say + '-tip'), lo, hi, step: step || 1, int: !step || step === 1, def, show: show || String });
const chosen = (/** @type {string} */ say, /** @type {any} */ path, /** @type {any[][]} */ list, front = '') => ({ path, name: (front + msg(say)).toUpperCase(), short: msg(say), tip: msg(say + '-tip'), values: list.map(q => q[0]), names: list.map(q => q[1]) });
const setting = (/** @type {any} */ s, /** @type {string} */ k) => {
  k = String(k); if (Object.hasOwn(WORLD, k)) return of('yard-' + k, WORLD[k].slice(0, 3), [k], WORLD[k][3]); if (Object.hasOwn(CHOICES, k)) return chosen('yard-' + k, [k], CHOICES[k].map(([v, m]) => [v, msg(m)]));
  const [id, f] = k.split('.'); if (/^l\d$/.test(id)) { const i = +id[1] - 1, l = s.lfos[i]; if (!l) return null; const front = 'LFO ' + (i + 1) + ' '; if (Object.hasOwn(LFO, f)) return of('yard-lfo-' + f, LFO[f], ['lfos', i, f], f === 'rate' ? beats : percent, front); if (f === 'shape') return chosen('yard-lfo-shape', ['lfos', i, 'shape'], SHAPES.map(n => [n, root.S88.LFO_SHAPES[n]]), front); return null; }
  const i = find(s, id), t = s.things[i]; if (!t || !KINDS[t.kind].includes(f)) return null; const [lo, hi, , step] = FIELDS[f]; return of('yard-f-' + f, [lo, hi, usual(t.kind, f), step], ['things', i, f], SHOW[f], named(t) + ' ');
};
const keys = (/** @type {any} */ s) => [...Object.keys(WORLD), ...Object.keys(CHOICES), ...s.things.flatMap((/** @type {any} */ t) => KINDS[t.kind].map(f => t.id + '.' + f)), ...s.lfos.flatMap((/** @type {any} */ _, /** @type {number} */ i) => ['rate', 'depth', 'shape'].map(f => 'l' + (i + 1) + '.' + f))];
const gone = (/** @type {any} */ a) => msg('yard-no-thing', { n: a.id ?? '' }), KEEPS = ['tempo', 'follow', 'track', 'voice', 'stand', 'lock', 'bars', 'loud', 'near'];
const mine = (/** @type {any} */ s) => { delete s.preset; };
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  // (another world keeps how it is played: its speed, its sound, where it stands)
  use: (s, a) => { const p = lab.presets.find((/** @type {any} */ x) => x.id === a.value); if (!p) return msg('yard-no-start', { name: a.value }); const n = read({ ...p.make(), preset: p.id }); for (const k of KEEPS) if (s[k] !== undefined) n[k] = s[k]; for (const k in s) delete s[k]; Object.assign(s, n); },
  add: (s, a) => { if (!Object.hasOwn(KINDS, a.kind)) return msg('yard-no-kind', { name: a.kind ?? '' }); if (s.things.length >= MOST) return msg('yard-full', { n: MOST }); const id = Math.max(0, ...s.things.map((/** @type {any} */ t) => t.id)) + 1, o = { ...a }; if (o.note == null) o.note = Math.round((o.y ?? 50) / HIGH * 14); s.things.push(thing(o, id)); mine(s); },
  place: (s, a) => { const t = s.things[find(s, a.id)]; if (!t) return gone(a); for (const k of ['x', 'y']) if (a[k] != null) t[k] = num(a[k], FIELDS[k][0], FIELDS[k][1], t[k]); mine(s); },
  throw: (s, a) => { const t = s.things[find(s, a.id)]; if (!t) return gone(a); if (t.kind !== 'ball') return msg('yard-no-throw'); for (const k of ['x', 'y', 'vx', 'vy']) if (a[k] != null) t[k] = num(a[k], FIELDS[k][0], FIELDS[k][1], t[k]); mine(s); },
  take: (s, a) => { const i = find(s, a.id); if (i < 0) return gone(a); const id = s.things[i].id; s.things.splice(i, 1); s.lfos = s.lfos.filter((/** @type {any} */ l) => !l.to.startsWith(id + '.')); mine(s); },
  empty: s => { s.things = []; s.lfos = s.lfos.filter((/** @type {any} */ l) => !l.to.includes('.')); mine(s); },
  sway: (s, a) => { if (!sways(s, a.to)) return msg('yard-no-sway', { name: a.to ?? '' }); const was = s.lfos.find((/** @type {any} */ l) => l.to === a.to); if (!was && s.lfos.length >= LFOS) return msg('yard-lfo-full', { n: LFOS }); const l = was || { to: a.to, rate: 8, depth: 30, shape: 0 }; if (!was) s.lfos.push(l); if (a.rate != null) l.rate = num(a.rate, 0.25, 64, 8, 0.25); if (a.depth != null) l.depth = whole(a.depth, 0, 100, 30); if (a.shape != null) { const n = root.S88.LFO_SHAPES.indexOf(String(a.shape).toUpperCase()); if (!SHAPES.includes(n)) return msg('yard-no-shape', { name: a.shape }); l.shape = n; } mine(s); },
  still: (s, a) => { const i = s.lfos.findIndex((/** @type {any} */ l) => l.to === a.to); if (i < 0) return msg('yard-no-lfo', { name: a.to ?? '' }); s.lfos.splice(i, 1); mine(s); },
};
/** what its settings do not cover: things put in and taken away, LFOs */
const rest = (/** @type {any} */ was, /** @type {any} */ is) => {
  /** @type {[string, any][]} */ const out = [], by = new Map(is.things.map((/** @type {any} */ t) => [t.id, t])); for (const t of was.things) if (by.get(t.id)?.kind !== t.kind) out.push(['take', { id: t.id }]);
  for (const t of is.things) if (!was.things.some((/** @type {any} */ q) => q.id === t.id && q.kind === t.kind)) { const { id, ...o } = t; out.push(['add', o]); } return out;
};
// <spl yard> made by tools/content.mjs from ui/spl/rooms/yard.spl: change it there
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
const lab = Store.define({ id: 'yard', title: 'THE YARD', presets: PRESETS, read, fresh: () => read({ ...PRESETS[0]?.make(), preset: PRESETS[0]?.id }), keys, setting, acts, rest });
root.S88Yard = { KINDS, FIELDS, WORLD, CHOICES, SHAPES, WIDE, HIGH, MOST, LFOS, swayed, named, presets: PRESETS, usual, mod, hash: K.hash };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Yard;
})(typeof window !== 'undefined' ? window : globalThis);
