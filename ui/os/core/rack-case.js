// STELLATE 88 core: A EURORACK CASE (docs/EURORACK.md). A rack that has one (g.case) is rows of so many HP, a depth, and a
// supply; its modules stand in it at an HP of a row. How wide a module is follows from its panel, and its panel from its
// declaration: the knobs, switches and jacks its SPL function names, laid out here. The same layout draws the panels of
// every cabinet (ui/rack-studio.js). A module of your own is kept in the song with the rack it is in.
//   g.case  { rows, hp, depth, plus, minus, five, mods: { "OSC": { row, x, depth, plus, minus, five, group, plate } }, own: { "MY FOLDER": spl } }
//   depth in mm; plus, minus and five the current in mA from +12 V, -12 V and +5 V, of each row's supply and each module
// Its commands (design.case, design.place, design.own, design.dial) are run by os/core/racks.js and by DESIGN.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis, R = () => root.S88Racks;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

// ======================================================================= the panel: where each part goes
// A module with three or more of a kind numbered alike (a sequencer's stages, a bank's bands, a quad's four channels) has
// them in a table, a column each. The rest is a grid of knobs over the module's jacks. All panels are one height, 3U: 368
// px for 128.5 mm, so an HP is 14.55 px.
const H = 368, HEAD = 26, PAD = 7, BODY = H - HEAD - PAD * 2, CELL = 60, HP = 14.55;
const TALL = /** @type {Record<string, number>} */ ({ jack: 34, switch: 44, choice: 60, knob: 60, slider: 104 });

/** a table's sliders grown to fill HEIGHT @param {any} t @param {number} height */
function stretch(t, height) {
  const n = t.rows.filter((/** @type {any} */ r) => r.kind === 'slider').length, more = n ? clamp(Math.floor((height - t.least) / n), 0, 60) : 0; let y = 14;
  for (const r of t.rows) { r.h = r.least + (r.kind === 'slider' ? more : 0); r.y = y; y += r.h; }
}
/** a module's parts placed on its panel: { w, h, tables: [{x, y, gutter, cw, cols, rows: [{label, h, cells}]}], cells: [{x, y, w, h, kind, part}] }
 * @param {any} m a module of S88Racks.rackOf @param {(k: any) => any} dialOf @param {{ cell?: number, pad?: number }} [o] */
function layout(m, dialOf, o = {}) {
  const CW = o.cell || CELL, EDGE = o.pad == null ? PAD : o.pad;
  const parts = m.knobs.map((/** @type {any} */ k) => ({ kind: dialOf(k).kind, name: k.name, knob: k, dial: dialOf(k) })).concat(m.jacks.map((/** @type {any} */ j) => ({ kind: 'jack', name: j.name, jack: j })));
  const groups = new Map();
  for (const p of parts) {
    const q = /^(.*?)\s*(\d+)$/.exec(p.name); if (!q) continue;
    const key = (p.jack ? p.jack.dir : 'k') + ':' + q[1]; if (!groups.has(key)) groups.set(key, { label: q[1], at: new Map() }); groups.get(key).at.set(q[2], p);
  }
  const numbered = [...groups.values()].filter(g => g.at.size >= 3), wide = Math.max(0, ...numbered.map(g => g.at.size)), tables = [];
  let x = EDGE;
  // (a pair of a quad's beside its fours, QUAD 2 and QUAD 4, belongs in the table too)
  const rows = numbered.concat(wide ? [...groups.values()].filter(g => g.at.size === 2 && wide === 4 && g.label && !numbered.includes(g)) : []);
  const ORDER = ['choice', 'knob', 'slider', 'switch', 'jack'], rank = (/** @type {any} */ g) => { const p = [...g.at.values()][0]; return ORDER.indexOf(p.kind) * 2 + (p.jack && p.jack.dir === 'out' ? 1 : 0); };
  rows.sort((a, b) => rank(a) - rank(b) || (a.label.length === 1 && b.label.length === 1 ? a.label.localeCompare(b.label) : 0));
  const loose = parts.filter((/** @type {any} */ p) => !rows.some(g => [...g.at.values()].includes(p)));
  if (rows.length) {
    let left = rows.slice();
    while (left.length) {
      const cols = [...new Set(left.flatMap(g => [...g.at.keys()]))].sort((a, b) => a - b), many = cols.length > 4, take = /** @type {any[]} */ ([]);
      const least = (/** @type {any} */ g) => { const k = [...g.at.values()][0].kind; return k === 'jack' ? 26 : k === 'switch' ? 26 : k === 'slider' ? 52 : many ? 40 : 52; };
      let sum = 14; for (const g of left) if (sum + least(g) <= BODY) { sum += least(g); take.push(g); }
      if (!take.length) take.push(left[0]);
      left = left.filter(g => !take.includes(g));
      const names = cols.filter(c => take.some(g => g.at.has(c))), plain = take.every(g => !g.label), gutter = plain ? 0 : Math.max(...take.map(g => g.label.length)) * 5.4 + 7, cw = many || take.every(g => /** @type {any} */ ([...g.at.values()][0]).kind === 'jack') ? 30 : 44;
      const list = take.map(g => ({ label: g.label, kind: /** @type {any} */ ([...g.at.values()][0]).kind, h: 0, y: 0, least: least(g), cells: names.map(c => g.at.get(c) || null) }));
      const t = { x, y: 0, gutter, cw, cols: names, rows: list, least: sum, w: gutter + cw * names.length }; stretch(t, BODY); tables.push(t); x += t.w + 8;
    }
  }
  const cells = /** @type {any[]} */ ([]), of = (/** @type {string[]} */ ...kinds) => loose.filter((/** @type {any} */ p) => kinds.includes(p.kind)), jacks = (/** @type {string} */ dir) => loose.filter((/** @type {any} */ p) => p.jack && p.jack.dir === dir);
  // (in a case's narrow panels a switch stands among the knobs)
  const blocks = [[o.cell ? of('knob', 'choice', 'switch') : of('knob', 'choice'), TALL.knob], [o.cell ? [] : of('switch'), TALL.switch], [of('slider'), TALL.slider], [jacks('in'), TALL.jack], [jacks('out'), TALL.jack]].filter(b => b[0].length);
  const tall = (/** @type {number} */ cols) => blocks.reduce((sum, [list, h]) => sum + Math.ceil(list.length / cols) * h, 0);
  /** the grid of the rest, COLS wide at X: controls from TOP down, jacks at the foot */
  const put = (/** @type {number} */ x0, /** @type {number} */ top, /** @type {number} */ cols) => {
    let y = top; const foot = blocks.filter(b => b[0][0].jack).reduce((sum, [list, h]) => sum + Math.ceil(list.length / cols) * h, 0);
    for (const [list, h] of blocks) { if (list[0].jack && y < BODY - foot) y = BODY - foot; list.forEach((/** @type {any} */ p, /** @type {number} */ i) => cells.push({ x: x0 + (i % cols) * CW, y: y + Math.floor(i / cols) * h, w: CW, h, kind: p.kind, part: p })); y += Math.ceil(list.length / cols) * h; }
  };
  if (blocks.length) {
    // under the table when there is room for it there, else beside it
    const t = tables.length === 1 ? tables[0] : null, under = t ? Math.floor((t.w + 4) / CW) : 0;
    if (t && under && t.least + tall(under) + 6 <= BODY) { const h = BODY - tall(under) - 6; stretch(t, h); put(t.x, h + 6, under); x = t.x + t.w; }
    else { const s = of('slider').length; let cols = s >= 8 && !(s % 4) ? 4 : 1; while (tall(cols) > BODY) ++cols; put(x, 0, cols); x += cols * CW; }
  } else x -= 8;
  return { w: Math.max(Math.round(x + EDGE), o.cell ? CW + EDGE * 2 : 74), h: H, tables, cells };
}
const EURO = { cell: 51, pad: 3.5 };
/** a module's panel in a case: the layout, as wide as a whole number of HP and centred in it: { ..., hp } @param {any} m @param {(k: any) => any} dialOf */
const panel = (m, dialOf) => { const L = layout(m, dialOf, EURO), hp = Math.max(m.face || m.knobs.length || m.jacks.length ? 4 : 2, Math.ceil((L.w - 1) / HP)), w = hp * HP, off = Math.round((w - L.w) / 2); for (const t of L.tables) t.x += off; for (const c of L.cells) c.x += off; return { ...L, w, hp }; };

// ======================================================================= a knob's reach, as its module declares it
// UNIT: "%" (the number is 0 to 1), "st" (octaves shown in semitones), "Hz", "ms", "s", "oct", "x", "" as they are;
// "switch"; CURVE "lin" or "log" says it is in the module's own numbers, whatever the unit; or the names of its places, "SAW/PULSE/OFF". LOW and HIGH are what is shown. KIND "slider" stands it up
const UNITS = ['%', 'st', 'Hz', 'ms', 's', 'oct', 'x', 'beat', 'N', 'g', 'm/s', 'kg/s', ''];
/** @param {any} d { unit, low, high, kind } */
const dial = d => {
  const u = d.unit || '', lo = +d.low, hi = +d.high;
  if (d.curve) { const scale = u === '%' ? 100 : 1, size = Math.max(Math.abs(lo), Math.abs(hi)); return { kind: 'knob', min: lo, max: hi, step: d.curve === 'log' ? Math.min(0.01, lo) : size >= 40 ? 1 : 0.01, scale, curve: d.curve, unit: u }; }
  if (u === 'switch') return { kind: 'switch', min: 0, max: 1, step: 1 };
  if (u.includes('/')) { const names = u.split('/'); return { kind: 'choice', min: 0, max: names.length - 1, step: 1, names }; }
  const kind = d.kind === 'slider' || (u === 'ms' && d.kind !== 'knob') ? 'slider' : 'knob', scale = u === '%' ? 100 : u === 'st' ? 12 : 1;
  const curve = (u === 'Hz' || u === 'ms' || u === 'x' || u === 's') && lo > 0 && hi / lo > 20 ? 'log' : 'lin';
  return { kind, min: lo, max: hi, step: u === '%' || u === 'st' || d.whole ? 1 : u === 'beat' ? 0.125 : curve === 'log' ? Math.min(0.01, lo) : 0.01, scale, curve, unit: u };
};
/** what design.dial says, checked and kept on the node: true, or why not @param {any} g @param {any} a */
const setDial = (g, a) => {
  const n = g.nodes.find((/** @type {any} */ q) => q.id === a.id), T = n && root.S88Micro.NODES[n.type]; if (!n) return 'No node ' + a.id;
  if (!(T.params || []).some((/** @type {any} */ q) => q[0] === a.name)) return n.type + ' has no ' + a.name;
  const unit = String(a.unit || ''), low = a.low == null ? 0 : +a.low, high = a.high == null ? (unit === '%' ? 100 : 1) : +a.high;
  if (!UNITS.includes(unit) && unit !== 'switch' && !/^[^/]{1,8}(\/[^/]{1,8}){1,7}$/.test(unit)) return 'No unit called ' + unit;
  if (!(high > low)) return 'A knob goes from low to high';
  n.dial = { ...n.dial, [a.name]: { unit, low, high, ...(a.kind ? { kind: String(a.kind) } : {}), ...(a.whole ? { whole: 1 } : {}), ...(a.curve === 'log' && low > 0 || a.curve === 'lin' ? { curve: a.curve } : {}) } }; return true;
};

// ======================================================================= the case
const SIZES = { rows: [1, 6], hp: [20, 208], depth: [20, 120], plus: [0, 5000], minus: [0, 5000], five: [0, 5000] };
const FRESH = { rows: 2, hp: 84, depth: 45, plus: 600, minus: 600, five: 300 };
/** the cases there are to begin from */
const CASES = [
  { name: 'Skiff', rows: 1, hp: 84, depth: 40, plus: 600, minus: 400, five: 200 }, { name: 'Palette', rows: 1, hp: 104, depth: 45, plus: 1000, minus: 600, five: 300 },
  { name: 'Suitcase', rows: 2, hp: 84, depth: 55, plus: 1000, minus: 800, five: 400 }, { name: 'Desktop', rows: 2, hp: 104, depth: 60, plus: 1200, minus: 1000, five: 500 },
  { name: 'Studio', rows: 3, hp: 104, depth: 70, plus: 1500, minus: 1200, five: 1000 }, { name: 'Wall', rows: 4, hp: 126, depth: 80, plus: 2000, minus: 1600, five: 1000 },
];
/** a case given to a rack, or its size changed @param {any} g @param {any} [a] */
const start = (g, a = {}) => { const c = { ...FRESH, mods: {}, ...(g.case || {}) }; for (const [k, [lo, hi]] of Object.entries(SIZES)) if (a[k] != null && Number.isFinite(+a[k])) /** @type {any} */ (c)[k] = clamp(Math.round(+a[k]), lo, hi); g.case = c; return true; };
const colour = (/** @type {unknown} */ v) => (/^#[0-9a-fA-F]{6}$/.test(String(v)) ? String(v).toLowerCase() : '');
/** a module's place and what it takes (design.place): said by the module's own function, or by a script @param {any} g @param {any} a */
const place = (g, a) => {
  if (!g.case) return true; const name = String(a.mod).toUpperCase().slice(0, 16), was = (g.case.mods || {})[name] || {}, m = { ...was };
  for (const k of ['row', 'x', 'depth', 'plus', 'minus', 'five']) if (a[k] != null) m[k] = Math.max(0, Math.round(+a[k]) || 0);
  if (a.group != null) m.group = String(a.group).toUpperCase().slice(0, 12); if (colour(a.plate)) m.plate = colour(a.plate);
  g.case = { ...g.case, mods: { ...g.case.mods, [name]: m } }; return true;
};

/** the rack as its case shows it: the key's phase and the design's own way out are behind the panels @param {any} g */
const faces = g => {
  const ends = new Set(g.nodes.filter((/** @type {any} */ n) => !n.mod).map((/** @type {any} */ n) => n.id)), r = R().rackOf(g), fromEnds = new Set(r.cables.filter((/** @type {any} */ c) => ends.has(c.from.node)).map((/** @type {any} */ c) => c.to.node + '|' + c.to.port)), modules = r.modules.map((/** @type {any} */ m) => ({ ...m, jacks: m.jacks.filter((/** @type {any} */ j) => !ends.has(j.node) && !(j.dir === 'in' && j.wired && fromEnds.has(j.node + '|' + j.port))) })).filter((/** @type {any} */ m) => m.nodes.some((/** @type {string} */ id) => !ends.has(id)));
  return { modules, cables: r.cables.filter((/** @type {any} */ c) => !ends.has(c.from.node) && !ends.has(c.to.node)) };
};
/** every module that has a panel, with its HP and what it takes (one that does not say: guessed from its parts) @param {any} g */
const sizes = g => {
  const types = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n.type])), out = /** @type {any[]} */ ([]);
  for (const m of faces(g).modules) {
    const p = panel(m, k => R().dial(k, types.get(k.node) || '', m.name)), own = (g.case.mods || {})[m.name] || {}, n = m.nodes.length;
    out.push({ name: m.name, hp: p.hp, row: own.row == null ? m.row || 0 : own.row, x: own.x == null ? -1 : own.x, depth: own.depth || 30, plus: own.plus == null ? 5 * n : own.plus, minus: own.minus == null ? 4 * n : own.minus, five: own.five || 0, group: own.group || '', plate: own.plate || '' });
  }
  return out;
};
/** modules in a row, none over another: each kept where it asks to be as far as the row allows. False: they do not fit
 * @param {any[]} list in order @param {number} hp */
const settle = (list, hp) => {
  let end = 0; for (const m of list) { m.x = Math.max(m.x, end); end = m.x + m.hp; }
  let from = hp; for (let i = list.length; i-- > 0;) { const m = list[i]; m.x = Math.min(m.x, from - m.hp); from = m.x; }
  return from >= 0;
};
/** where every module stands: { list: [{ name, hp, row, x, ... }], rows }: rows past the case's hold what it has no room for @param {any} g */
const places = g => {
  const hp = g.case.hp, all = sizes(g), rows = /** @type {any[][]} */ ([]), at = (/** @type {number} */ r) => (rows[r] = rows[r] || []);
  for (const m of all.filter(q => q.x >= 0).sort((a, b) => a.x - b.x)) at(m.row).push(m);
  const spill = /** @type {any[]} */ ([]);
  for (let r = 0; r < rows.length; ++r) while (at(r).length && !settle(at(r), hp)) spill.push(at(r).pop());
  const fits = (/** @type {number} */ r, /** @type {any} */ m) => { let end = 0; for (const q of at(r).concat([{ x: hp, hp: 0 }])) { if (q.x - end >= m.hp) { m.x = end; m.row = r; rows[r] = at(r).concat([m]).sort((a, b) => a.x - b.x); return true; } end = q.x + q.hp; } return false; };
  for (const m of all.filter(q => q.x < 0).concat(spill)) { let done = fits(m.row, m); for (let r = 0; !done && r < g.case.rows; ++r) done = fits(r, m); for (let r = g.case.rows; !done; ++r) { if (m.hp > hp) { m.x = 0; m.row = r; if (!at(r).length) { at(r).push(m); done = true; } } else done = fits(r, m); } }
  for (let r = 0; r < Math.max(rows.length, g.case.rows); ++r) at(r);
  return { list: all, rows };
};
/** the places written down, so that the next module moves none of them @param {any} g */
const fix = g => { if (!g.case) return; const mods = /** @type {any} */ ({}), was = g.case.mods || {}; for (const m of places(g).list) mods[m.name] = { ...was[m.name], row: m.row, x: m.x }; g.case = { ...g.case, mods }; };
/** a module moved to HP X of ROW, the others there making way. False: there is no room for it @param {any} g @param {string} name @param {number} row @param {number} x */
const move = (g, name, row, x) => {
  const { list } = places(g), m = list.find(q => q.name === name); if (!m || row < 0 || row >= g.case.rows) return false;
  const want = clamp(Math.round(x), 0, g.case.hp - m.hp), mid = want + m.hp / 2, rest = list.filter(q => q !== m && q.row === row).sort((a, b) => a.x - b.x), i = rest.findIndex(q => q.x + q.hp / 2 > mid);
  m.row = row; m.x = want; const line = rest.slice(); line.splice(i < 0 ? line.length : i, 0, m);
  // (what stands to its left goes left as far as it can before anything is pushed right)
  let from = want; for (let k = line.indexOf(m) - 1; k >= 0; --k) { const q = line[k]; q.x = Math.min(q.x, from - q.hp); from = q.x; } if (from < 0) { let end = 0; for (const q of line) { q.x = Math.max(q.x, end); end = q.x + q.hp; } }
  if (!settle(line, g.case.hp)) return false;
  const mods = { ...g.case.mods }; for (const q of list) mods[q.name] = { ...mods[q.name], row: q.row, x: q.x }; g.case = { ...g.case, mods }; return true;
};
/** what each row holds of what it can: [{ hp, depth, plus, minus, five, n, over: ['depth', ...] }] @param {any} g */
const usage = g => { const { rows } = places(g), c = g.case; return rows.map((list, r) => { const sum = (/** @type {string} */ k) => list.reduce((s, m) => s + m[k], 0), u = /** @type {any} */ ({ n: list.length, hp: sum('hp'), depth: Math.max(0, ...list.map(m => m.depth)), plus: sum('plus'), minus: sum('minus'), five: sum('five') }); u.over = r >= c.rows ? (list.length ? ['case'] : []) : ['hp', 'depth', 'plus', 'minus', 'five'].filter(k => u[k] > c[k]); return u; }); };
/** what a module taken out leaves behind @param {any} g */
const prune = g => { if (!g.case) return; const has = new Set(g.nodes.map((/** @type {any} */ n) => n.mod)); g.case = { ...g.case, mods: Object.fromEntries(Object.entries(g.case.mods || {}).filter(([k]) => has.has(k))) }; };

// ======================================================================= modules of your own
/** the modules a source declares: "# @module TITLE NUMBERS" and what it does in comments, over def fn(r, name, ...) @param {string} src @returns {{ error: string, defs: any[] }} */
const own = src => {
  const lines = String(src).split('\n'), defs = /** @type {any[]} */ ([]);
  for (let i = 0; i < lines.length; ++i) {
    const m = /^# @module ([A-Z][A-Z0-9 ]*?)((?: -?[0-9.]+)*)\s*$/.exec(lines[i]); if (!m) { if (/^#\s*@module/.test(lines[i])) return { error: 'Line ' + (i + 1) + ': a module is named in capitals, # @module MY FOLDER', defs }; continue; }
    const about = []; let j = i + 1; for (; j < lines.length && lines[j].startsWith('#'); j++) about.push(lines[j].replace(/^# ?/, ''));
    const d = /^def ([a-z_][a-z0-9_]*)\(r, name\b/.exec(lines[j] || ''); if (!d) return { error: 'Line ' + (j + 1) + ': under it goes def its_name(r, name)', defs };
    const at = /\bunit\(r, name, "([^"]+)"/.exec(lines.slice(j).join('\n').split('\nend')[0]);
    defs.push({ lib: 'own', fn: d[1], title: m[1].slice(0, 16), args: m[2].trim() ? m[2].trim().split(' ').map(Number) : [], about: about.join(' '), group: at ? at[1] : 'YOURS', src: String(src) });
  }
  return defs.length ? { error: '', defs } : { error: 'It needs a line like # @module MY FOLDER over its def', defs };
};
const keep = (/** @type {any} */ g, /** @type {string} */ src) => { const o = own(src); if (o.error) return o.error; if (!g.case) return 'This rack has no case'; g.case = { ...g.case, own: { ...g.case.own, ...Object.fromEntries(o.defs.map(d => [d.title, String(src).slice(0, 20000)])) } }; return ''; };

/** the case as the SPL that makes it @param {any} g @returns {string[]} */
const script = g => {
  const c = g.case; if (!c) return []; const q = JSON.stringify, out = ['design.case ' + Object.keys(SIZES).map(k => k + '=' + c[k]).join(' ')], has = new Set(g.nodes.map((/** @type {any} */ n) => n.mod));
  for (const [name, m] of Object.entries(c.mods || {})) if (has.has(name)) out.push('design.place mod=' + q(name) + Object.entries(/** @type {any} */ (m)).map(([k, v]) => ' ' + k + '=' + q(v)).join(''));
  for (const src of new Set(Object.values(c.own || {}))) out.push('design.own value=' + q(src));
  return out;
};
root.S88RackCase = { H, BODY, HP, CASES, SIZES, layout, panel, dial, setDial, start, place, faces, sizes, places, fix, move, usage, prune, own, keep, script };
})();
