// The map as a machine (docs/ZUI.md, 8, 13): every command by chance, for hours of its own time, at a phone's size first, and what must always hold after each.
//   node tests/atlas-model.test.mjs [--long]
import * as Commands from '../ui/lib/atlas/commands.js';
import * as A from '../ui/lib/atlas/math.js';
import * as Model from '../ui/lib/atlas/model.js';
import * as Places from '../ui/lib/atlas/src/core/places.js';
import * as Shells from '../ui/lib/atlas/src/core/shells.js';
import * as Engine from '../ui/lib/command-graph/engine.js';
import { made, wrong } from '../ui/lib/command-graph/json.js';
/** @typedef {import('../types/data.js').Json} Json */
/** @typedef {{ w: number, h: number }} Size */
const { commands } = Commands.part(); if (!commands) throw Error('the map has no commands');
const LIST = Object.entries(commands).filter(([, c]) => c.touch !== 'inner').map(([id, c]) => ({ id, ...c }));
/** @type {Set<string>} */ const seenBad = new Set();
let bad = 0, n = 0; const ok = (/** @type {unknown} */ v, /** @type {string} */ what) => { ++n; if (!v) { ++bad; if (!seenBad.has(what.slice(0, 40))) { seenBad.add(what.slice(0, 40)); console.log('FAIL ' + what); } } };
const random = (/** @type {number} */ s) => () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, turn = () => new Promise(r => setImmediate(r)), long = process.argv.includes('--long');
const hash = (/** @type {string} */ s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }, KID = 14, DEEP = 4;
/** a space of 14 in each, four deep; the last are texts and can be locked */
/** @param {string} id @returns {import('../ui/lib/atlas/index.js').Chunk} */
const chunk = id => { const d = id.split('.').length, asp = id === 'r' ? 0.7 : 1.1, ws = [...Array(KID).keys()].map(i => 1 + hash(id + i) % 300), ids = [id], up = [-1], rects = [0, 0, 1, 1], names = [id === 'r' ? 'Everything' : 'Part ' + id.slice(2)]; A.strips(A.fair(ws), A.ground({ x: 0, y: 0, w: 1, h: 1 / asp })).forEach((q, i) => { ids.push(id + '.' + i); up.push(0); rects.push(q.x, q.y * asp, q.w, q.h * asp); names.push('Part ' + (id + '.' + i).slice(2)); }); return { v: 1, id, rev: '1', aspect: asp, ids, up, rects, names, kind: ids.map((_, i) => i && d >= DEEP ? 1 : 0), kinds: ['folder', 'text'], color: ids.map((_, i) => i % 3), colors: ['#5b8def', '#e07a5f', '#81b29a'], more: ids.map((_, i) => i ? d >= DEEP ? 2 : 1 : 1), size: ids.map((_, i) => i * 7), notes: ids.map(() => '') }; };
/** @type {Model.MapSource} */
const source = { root: 'r', chunk: async id => chunk(id), content: async (id, from = 0) => ({ id, rev: '1', type: 'text', from, total: 40, lines: [...Array(40).keys()].map(i => 'line ' + i), spans: [], classes: [] }), path: async id => { if (!/^r(\.\d+)*$/.test(id) || id.split('.').length > DEEP + 1 || id.split('.').slice(1).some(x => +x >= KID)) throw Error('none'); const p = id.split('.'); return p.slice(0, -1).map((_, i) => p.slice(0, i + 1).join('.')); }, search: async () => [],
  scope: async s => { const w = s.words || '3', /** @type {string[]} */ ids = []; for (let i = 0; i < KID; ++i) for (let j = 0; j < KID; ++j) if (`${i}.${j}`.includes(w.slice(0, 1))) ids.push(`r.${i}.${j}`); const /** @type {Record<string, number>} */ under = {}; for (const id of ids) { const p = id.split('.'); for (let i = 1; i < p.length; ++i) { const k = p.slice(0, i).join('.'); under[k] = (under[k] || 0) + 1; } } return { total: ids.length, ids, under }; } };
const PHONE = { w: 390, h: 844 }, WIDE = { w: 1440, h: 900 };
/** @param {Partial<Model.Options>} [o] */
const make = (o = {}) => { const /** @type {string[]} */ said = []; let t = 0; const m = Model.create({ source, measure: t1 => t1.length * 0.56, traits: s => s.kind === 'text' ? { width: 300, height: 300, scroll: 'y', zoom: 'none' } : null, only: src => src, say: w => { said.push(w); }, wait: async () => {}, ...o }); const step = async (/** @type {Size} */ win, /** @type {number} */ dt) => { t += dt; const r = m.tick(t, win); await turn(); return r; }, tick = async (/** @type {Size} */ win, k = 1, dt = 16) => { let r = await step(win, dt); for (let i = 1; i < k; ++i) r = await step(win, dt); return r; }; return { m, said, tick, now: () => t, rest: async (/** @type {Size} */ win) => { for (let i = 0; i < 400; ++i) { const r = await tick(win); if (!r.more && i > 6 && !m.moving) return true; } return false; } }; };

// ---- the list itself
{ const m = make().m, /** @type {Set<string>} */ ids = new Set(), /** @type {Map<string, string>} */ keys = new Map(); for (const c of LIST) { ok(!ids.has(c.id), 'twice: ' + c.id); ids.add(c.id); ok(/^[A-Z].{12,}[^.]$/.test(c.doc), 'no doc: ' + c.id); ok(['bar', 'more', 'tap', 'view'].includes(c.touch || ''), 'no way by thumb: ' + c.id); for (const k of [c.keys || []].flat()) { ok(!keys.has(k), `${k} is ${keys.get(k)} and ${c.id}`); keys.set(k, c.id); ok(m.byKey({ key: k.replace(/^.*\+(?=.)/, ''), altKey: k.startsWith('Alt+') }) === c.id, 'the key ' + k); } if (c.input) { const R = random(3); for (let i = 0; i < 200; ++i) { const a = made(c.input, R, () => 'r.1'); ok(!wrong(c.input, a), `${c.id} refuses its own ${JSON.stringify(a)}: ${wrong(c.input, a)}`); } ok(wrong(c.input, { zz: 1 }), c.id + ' takes anything'); } }
  ok(Commands.tools(m.commands.values()).every(t => /^[a-z_]+$/.test(t.name) && t.description && t.inputSchema.type === 'object'), 'the tools'); m.close(); }

// ---- what is lit: by a scope, or by the page, which comes first
{ const k = make(), { m } = k; await k.rest(WIDE); ok(m.found === null, 'nothing is lit at first'); m.find(['r.1']); ok(m.found?.has('r.1') && m.found.size === 1, 'what the page lights');
  m.find(null); ok(m.found === null, 'and no longer'); m.run('see.scope', { scope: { words: '1' } }); await k.rest(WIDE); ok(m.found?.size, 'what a scope lights'); m.close(); }

// ---- out of sight: a page that has another view over the map gives it no room, and then the room that it had
for (const less of [{ w: 0, h: 0 }, { w: 0, h: 844 }, { w: 390, h: 0 }]) {
  const k = make(), { m } = k; await k.rest(PHONE); const all = m.view.z; await k.rest(less); await k.rest(PHONE);
  ok(Math.abs(m.view.z / all - 1) < 1e-6, 'all of it is still seen after it was out of sight: ' + m.view.z + ' for ' + all);
  m.run('eye.go', { id: 'r.1', now: true }); await k.rest(PHONE); const near = m.view; await k.rest(less); await k.rest(PHONE);
  ok(near.z !== all && /** @type {const} */ (['x', 'y', 'z']).every(a => Math.abs(m.view[a] - near[a]) < 1e-6), 'and so is what was gone to'); m.close(); }
{ const k = make(), { m } = k; await k.rest({ w: 0, h: 0 }); await k.rest(PHONE); const q = make(); await q.rest(PHONE);
  ok(Math.abs(m.view.z / q.m.view.z - 1) < 1e-6, 'one that starts out of sight shows all when it is seen'); m.close(); q.m.close(); }

// ---- by chance
const kind = (/** @type {Model.Model} */ m) => [m.only ? 'only' : m.set.scope ? 'scoped' : 'all', m.lock.state, m.set.one ? 'one' : 'map', m.chosen ? 'chosen' : 'none'].join(' ');
/** @type {Map<string, number>} */ const reached = new Map();
/** @type {Set<string>} */ const edges = new Set();
let told = false;
/** @param {Json | undefined} v @returns {v is Record<string, Json>} */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** @param {number} seed @param {number} steps @param {Size} win @param {boolean} still */
async function walk(seed, steps, win, still) {
  const R = random(seed), k = make({ still: () => still }), { m } = k; await k.rest(win); const list = [...m.commands.values()].filter(c => c.owner === 'map'), word = (/** @type {string} */ h) => h === 'who' ? 'someone' : h === 'words' ? String(1 + Math.floor(R() * 9)) : 'r' + Array.from({ length: Math.floor(R() * (DEEP + 1)) }, () => '.' + Math.floor(R() * (KID + 0.3))).join(''), /** @type {string[]} */ trail = [];
  for (let i = 0; i < steps; ++i) {
    const c = list[Math.floor(R() * list.length)]; if (!c) throw Error('no commands');
    const raw = made(c.command.input, R, word);
    /** @type {Record<string, Json>} */
    const a = isObj(raw) ? { ...raw } : {};
    if (c.name === 'eye.look') { a['x'] = R(); a['y'] = R(); a['z'] = Math.exp(R() * 14); } if ('x' in a && c.name !== 'eye.look') { a['x'] = R() * win.w; a['y'] = R() * win.h; }
    const before = JSON.stringify(m.save()), was = kind(m), r = m.run(c.id, a); trail.push(c.id); if (r === false) { ok(m.why.length > 3, c.id + ' does not say why not'); ok(JSON.stringify(m.save()) === before, `${c.id} was refused and changed something`); } else edges.add(was + ' > ' + c.id); if (c.name === 'where') ok(JSON.stringify(m.save()) === before, c.id + ' reads and changed something');
    const last = trail.slice(-6).join(', '); await k.tick(win, 1 + Math.floor(R() * 12)); reached.set(kind(m), (reached.get(kind(m)) || 0) + 1);
    const v = m.view; ok([v.x, v.y, v.z].every(Number.isFinite) && v.z > 0, 'the view is ' + JSON.stringify(v) + ' after ' + last); ok(m.lock.state === 'free' || m.lock.state === 'approach' || !!m.L, `locked with nothing, ${m.lock.state} after ${last}`); ok(!m.L || m.L.id === m.lock.id || m.L.going === 'out', 'two things are locked after ' + last); ok(m.set.type >= 1 && m.set.type <= 4, 'type');
    if (i % 40 === 39) { { const r1 = await k.rest(win); if (!r1 && !told) { told = true; console.log({ way: m.way, goal: m.goal, lock: m.lock.state, L: m.L && m.L.going, chosen: m.chosen, v: m.view, set: JSON.stringify(m.set), moving: m.moving, last, open: m.scene.shown.filter(q => m.scene.open(q.id) > 0 && m.scene.open(q.id) < 1).map(q => q.id + ' ' + m.scene.open(q.id)), ready: m.ready, only: m.only, holds: m.space.size }); } ok(r1, 'it never rests after ' + last); } ok(m.lock.state !== 'locking' && m.lock.state !== 'leaving', 'the lock hangs after ' + last); if (m.ready && !m.isLocked()) ok(!m.chosen || m.chosen === 'r' || m.scene.of(m.chosen) || !m.chosen.includes(' more '), `${m.chosen} is chosen and is gone, after ${last}`);
      for (let q = 0; q < 3 && kind(m) !== 'all free map none'; ++q) { m.run('eye.home'); await k.rest(win); if (m.set.scope) m.run('see.all'); await k.rest(win); } ok(/^all (free|approach) map none$/.test(kind(m)), 'no way home from ' + kind(m) + ' after ' + last); }
  }
  // (the log again, with no map: what looked at one has in its line what it came to)
  /** @param {unknown} v @returns {v is ReturnType<typeof Engine.createEngine>} */
  const isFullEngine = v => !!v && typeof v === 'object' && 'log' in v && 'base' in v;
  const e = m.engine; if (!isFullEngine(e)) throw Error('no engine log');
  const r = Engine.replay({ ...Places.rules, parts: [Places.places({ shells: () => Shells, settings: () => e.registry.settings, up: () => null, shell: 'map' }), Commands.part()], thing: id => ({ id }), setting: (q, n1) => { const s = q?.['settings']; return isObj(s) ? (s[n1] ?? 1) : 1; } }, e.log, e.base);
  ok(r.slices['map'] && r.slices['']?.['look'] && JSON.stringify(r.slices['map']) === JSON.stringify(e.slices['map']) && JSON.stringify(r.slices['']['look']) === JSON.stringify(e.slices['']?.['look']), 'the log gives another state');
  m.close();
}
const t0 = performance.now(), runs = long ? 60 : 8; for (let i = 0; i < runs; ++i) await walk(100 + i, long ? 1500 : 400, i % 4 === 3 ? WIDE : PHONE, i % 5 === 4);

// ---- the same commands give the same state, and undo gives it back
{ const run = async () => { const k = make(), R = random(9), L = ['eye.closer', 'choose.right', 'choose.in', 'choose.down', 'eye.farther', 'type.larger', 'see.links', 'choose.enter', 'back']; await k.rest(PHONE); for (let i = 0; i < 60; ++i) { const cmd = L[Math.floor(R() * L.length)]; if (cmd) k.m.run(cmd); await k.rest(PHONE); } const s = JSON.stringify(k.m.save()); k.m.close(); return s; }; ok(await run() === await run(), 'the same commands gave another state'); }
{ const k = make(); await k.rest(PHONE); const s0 = JSON.stringify(k.m.set);
  /** @type {[string, Json?][]} */
  const calls = [['see.layer', { name: 'age' }], ['type.larger'], ['see.scope', { scope: { words: '3' }, calm: 'only' }], ['type.ground'], ['see.quiet']];
  for (const [c, a] of calls) { ok(k.m.run(c, a) !== false, c + ': ' + k.m.why); await k.rest(PHONE); } ok(k.m.set.calm === 'only' && k.m.only, 'only what was found'); for (let i = 0; i < 5; ++i) { ok(k.m.run('undo') !== false, 'undo'); await k.rest(PHONE); } ok(JSON.stringify(k.m.set) === s0 && !k.m.only, 'undo did not give it back'); ok(k.m.run('undo') === false, 'undo of nothing'); k.m.close(); }
// ---- by keys alone to a locked thing and back; and by thumb alone
{ const k = make(); await k.rest(PHONE); let steps = 0; while (k.m.lock.state !== 'locked' && steps < 20) { k.m.run('choose.in'); await k.rest(PHONE); if (k.m.chosen !== null && k.m.scene.of(k.m.chosen)?.kind === 'text' || steps % 2) k.m.run('choose.enter'); await k.rest(PHONE); ++steps; } ok(k.m.lock.state === 'locked', 'keys do not get to a thing that opens'); console.log('by keys: open after', steps, 'steps;', k.said.slice(-2).join(' / ')); k.m.run('back'); await k.rest(PHONE); ok(k.m.lock.state === 'free', 'Escape does not close'); k.m.close(); }
for (const type of [1, 2.5]) { const k = make(); await k.rest(PHONE); if (type > 1) { k.m.run('type.size', { times: type }); await k.rest(PHONE); } let taps = 0; while (k.m.lock.state !== 'locked' && taps < 24) { const s = k.m.facing(), l = k.m.scene.shown.filter(q => !q.near && q.w >= 28 && q.h >= 14 && q.x + q.w / 2 > 0 && q.x + q.w / 2 < 390 && q.y + q.h / 2 > 0 && q.y + q.h / 2 < 844 && !k.m.scene.bar(q.x + q.w / 2, q.y + q.h / 2)).sort((a, b) => b.w * b.h - a.w * a.h)[0]; void s; if (!l) break; if (taps > 18) console.log(taps, l.id, l.kind, l.name, Math.round(l.w) + 'x' + Math.round(l.h), k.m.scene.shown.length, k.m.scene.shown.slice(0, 5).map(q => q.id + ' ' + Math.round(q.w) + 'x' + Math.round(q.h) + (q.near ? ' open' : '')).join('; ')); k.m.run('choose.at', { x: l.x + l.w / 2, y: l.y + l.h / 2 }); await k.rest(PHONE); ++taps; } ok(k.m.lock.state === 'locked', `taps do not get to a thing that opens at type ${type}: ${taps}`); console.log(`by thumb at type ${type}: open after`, taps, 'taps'); k.m.close(); }
console.log([...reached.keys()].length, 'kinds of state,', edges.size, 'edges,', Math.round(performance.now() - t0), 'ms'); console.log(bad ? `${bad} of ${n} failed` : `all ${n} pass`); process.exit(bad ? 1 : 0);
