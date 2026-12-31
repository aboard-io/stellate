// STELLATE 88 core: THE MATRIX SWITCHES of a rack (docs/MATRIX-CABINET.md). Ten lines run the length of each cabinet above its
// modules and ten below. Every jack of a module has a slider there, and jacks whose sliders stand at the same line are
// joined: no cords. Sound runs above and control below; a jack may have a slider on both. Each row of the rack is a
// cabinet with lines of its own, and a link joins a line to the same one in the cabinet under it.
//   g.matrix  { set: { "a|out|osc1.osc|0": 3 }, sides: { "out|osc1.osc|0": "ab" }, links: ["0|a|3"] }
//   a key: a above or b below, the jack's direction, its node and its port; a line 1 to 10. sides: what is not only below
// Its commands (design.matrix, design.side, design.slider, design.link) are run by os/core/racks.js and by DESIGN.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis, LINES = 10;
const T = (/** @type {string} */ type) => root.S88Micro.NODES[type];
/** @typedef {{ side: 'a' | 'b', line: number, row: number, dir: 'in' | 'out', n: MicroNode, port: number, key: string }} Stand
 * @typedef {{ id: string, dir: 'in' | 'out', port: number, side?: string, line?: number }} SocketArg
 * @typedef {{ row: number, side?: string, line: number, on?: boolean | number }} LinkArg */

/** @param {MicroGraph} g */
const start = g => { g.matrix = { set: {}, sides: {}, links: [], ...(g.matrix || {}) }; };
const jackKey = (/** @type {string} */ dir, /** @type {string} */ id, /** @type {number} */ port) => dir + '|' + id + '|' + port;
/** the sides a jack has a slider on: 'a', 'b' or 'ab' @param {MicroGraph} g @param {string} dir @param {string} id @param {number} port */
const sidesOf = (g, dir, id, port) => { if (!g.matrix) throw new TypeError('Missing matrix'); return (g.matrix.sides || {})[jackKey(dir, id, port)] || 'b'; };
/** @param {MicroGraph} g @param {SocketArg} a */
const socket = (g, a) => {
  const n = g.nodes.find(q => q.id === a.id), def = n ? T(n.type) : undefined;
  return n && def && (a.dir === 'in' || a.dir === 'out') && (a.dir === 'in' ? def.ins : def.outs)[a.port] ? n : null;
};
/** a jack's sliders declared: above, below or both (in a rack with no matrix, nothing: the jack takes a cord) @param {MicroGraph} g @param {SocketArg} a */
const side = (g, a) => {
  if (!g.matrix) return true;
  if (!socket(g, a)) return false;
  const s = a.side === 'above' ? 'a' : a.side === 'both' ? 'ab' : 'b', k = jackKey(a.dir, a.id, a.port);
  /** @type {Record<string, 'a' | 'b' | 'ab'>} */
  const sides = { ...g.matrix.sides };
  if (s === 'b') delete sides[k]; else sides[k] = s;
  g.matrix = { ...g.matrix, sides }; return true;
};
/** a slider moved to LINE (0 off) on a side its jack has @param {MicroGraph} g @param {SocketArg} a */
const slider = (g, a) => {
  if (!g.matrix || !socket(g, a)) return false; const s = a.side === 'above' ? 'a' : 'b'; if (!sidesOf(g, a.dir, a.id, a.port).includes(s)) return false;
  const set = { ...g.matrix.set }, k = s + '|' + jackKey(a.dir, a.id, a.port), line = Math.round(+(a.line ?? 0)) || 0; if (line < 0 || line > LINES) return false;
  if (line) set[k] = line; else delete set[k]; g.matrix = { ...g.matrix, set }; return true;
};
/** a line joined to the same one in the cabinet under it, or parted from it @param {MicroGraph} g @param {LinkArg} a */
const link = (g, a) => { if (!g.matrix || !(a.line >= 1 && a.line <= LINES) || !(a.row >= 0)) return false; const k = (a.row | 0) + '|' + (a.side === 'above' ? 'a' : 'b') + '|' + (a.line | 0), links = (g.matrix.links || []).filter(x => x !== k); if (a.on !== false && a.on !== 0) links.push(k); g.matrix = { ...g.matrix, links }; return true; };
/** what a module taken out leaves behind @param {MicroGraph} g */
const prune = g => {
  if (!g.matrix) return;
  const has = new Set(g.nodes.map(n => n.id));
  /** @template T @param {Record<string, T> | undefined} o @param {number} i @returns {Record<string, T>} */
  const keep = (o, i) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => { const p = k.split('|')[i]; return p !== undefined && has.has(p); }));
  g.matrix = { ...g.matrix, set: keep(g.matrix.set, 2), sides: keep(g.matrix.sides, 1) };
};

/** where every slider that is not off stands @param {MicroGraph} g @returns {Stand[]} */
const stands = g => {
  /** @type {Map<string, MicroNode>} */
  const by = new Map(g.nodes.map(n => [n.id, n]));
  /** @type {Stand[]} */
  const out = [];
  for (const [key, line] of Object.entries(g.matrix?.set || {})) {
    const [s, dir, id, port] = key.split('|'), n = id ? by.get(id) : undefined, def = n ? T(n.type) : undefined;
    if (!n || !def || port === undefined || !(+line >= 1 && +line <= LINES) || !(dir === 'in' ? def.ins : def.outs)[+port]) continue;
    out.push({ side: s === 'a' ? 'a' : 'b', line: +line, row: n.row || 0, dir: dir === 'in' ? 'in' : 'out', n, port: +port, key });
  }
  return out;
};
/** the lines with a slider on them, linked ones as one: { at: [row|side|line], outs, ins } @param {MicroGraph} g */
const lines = g => {
  /** @type {Map<string, string>} */
  const up = new Map();
  /** @param {string} k */
  const find = k => { let q = k; for (;;) { const next = up.get(q); if (next === undefined) return q; q = next; } };
  /** @type {Map<string, { at: string[], outs: Stand[], ins: Stand[] }>} */
  const all = new Map();
  for (const k of g.matrix?.links || []) { const [r, s, l] = k.split('|'); if (r === undefined || s === undefined || l === undefined) continue; const a = find(k), b = find((+r + 1) + '|' + s + '|' + l); if (a !== b) up.set(b, a); }
  for (const s of stands(g)) { const own = s.row + '|' + s.side + '|' + s.line, k = find(own), e = all.get(k) || { at: [], outs: [], ins: [] }; if (!e.at.includes(own)) e.at.push(own); (s.dir === 'in' ? e.ins : e.outs).push(s); all.set(k, e); }
  // (a line a link brings a signal to, with no slider of its own there)
  for (const k of g.matrix?.links || []) { const [r, s, l] = k.split('|'); if (r === undefined || s === undefined || l === undefined) continue; for (const own of [k, (+r + 1) + '|' + s + '|' + l]) { const e = all.get(find(own)); if (e && !e.at.includes(own)) e.at.push(own); } }
  return [...all.values()];
};
/** the matrix as the SPL that sets it @param {MicroGraph} g @returns {string[]} */
const script = g => {
  const X = g.matrix; if (!X) return []; const q = JSON.stringify, has = new Set(g.nodes.map(n => n.id)), out = ['design.matrix'];
  for (const [k, s] of Object.entries(X.sides || {})) { const [dir, id, port] = k.split('|'); if (id && has.has(id)) out.push(`design.side id=${q(id)} way=${q(dir)} port=${port} side=${q(s === 'a' ? 'above' : 'both')}`); }
  for (const [k, line] of Object.entries(X.set || {})) { const [s, dir, id, port] = k.split('|'); if (id && has.has(id)) out.push(`design.slider id=${q(id)} way=${q(dir)} port=${port} side=${q(s === 'a' ? 'above' : 'below')} line=${line}`); }
  for (const k of X.links || []) { const [row, s, line] = k.split('|'); out.push(`design.link row=${row} side=${q(s === 'a' ? 'above' : 'below')} line=${line}`); }
  return out;
};
/** the reach of a knob of these modules, by its name (racks.js's dial asks here first), or null @param {string} n @param {string} type @param {string} mod */
const dial = (n, type, mod) => {
  if (!/^10\d\d /.test(mod)) return null;
  const pct = { max: 100, step: 1, scale: 100, unit: '%' }, oct = (/** @type {number} */ max) => ({ max, step: 0.01, unit: 'oct' }), ms = { kind: 'slider', min: 1, max: 10000, step: 1, curve: 'log', unit: 'ms' };
  if (/^(KEYS( \d)?|RUN|ON \d|ONE ROW)$/.test(n)) return { kind: 'switch', step: 1 };
  if (n === 'STEPS') return { min: 1, max: 10, step: 1 };
  if (/^[ABC]\d+$/.test(n)) return { kind: 'slider', min: -24, max: 24, step: 1, scale: 12, unit: 'st' };
  if (/^RATE( \d)?$/.test(n)) return { min: 0.03, max: 100, step: 0.01, curve: 'log', unit: 'Hz' };
  if (/^SPEED/.test(n)) return { min: 0.02, max: 10, step: 0.01, curve: 'log', unit: 'Hz' };
  if (/^TUNE( \d)?$/.test(n)) return { min: 0.0625, max: 16, step: 0.005, curve: 'log', unit: 'x' };
  if (/^(CUTOFF|FREQ)$/.test(n)) return { min: 0.1, max: 60, step: 0.01, curve: 'log', unit: 'x' };
  if (/^F CV.* AMT$|^ENV 2 AMT$/.test(n)) return { ...oct(8), min: -8 };
  if (/^FM.* AMT/.test(n)) return { ...oct(4), curve: 'time' };
  if (/ LVL$/.test(n)) return { ...pct, kind: 'slider', min: -100 };
  if (/^(ATTACK|DECAY|RELEASE) \d$/.test(n)) return ms; if (/^SUSTAIN \d$/.test(n)) return { ...pct, kind: 'slider' };
  if (/^DELAY \d$/.test(n)) return { ...ms, kind: 'knob', scale: 1000 }; if (/^LAG \d$/.test(n)) return { ...ms, kind: 'knob', min: 0.1, max: 1000 };
  if (n === 'RES') return { ...pct, max: type === 'LADDER' ? 120 : 100 }; if (n === 'GAIN' || n === 'WIDTH' || /^(RES CV|PWM) AMT$|^LEVEL|^IN \d$|^[AB]$|^MODULATE$|^SAW PULSE$/.test(n)) return pct;
  if (n === 'PING') return { ...pct, max: 800 }; return null;
};
root.S88RackMatrix = { LINES, dial, start, side, sidesOf, slider, link, prune, stands, lines, script };
})();
