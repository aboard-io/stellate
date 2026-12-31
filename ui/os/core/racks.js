// STELLATE 88 core: THE RACKS (docs/RACKS.md; docs/STELLATE88.md 49.1, 49.12), with no screen and no commands. A rack is a
// voice design's patch (S88Micro's graph) whose nodes say which module they belong to and which of their sockets and
// settings are on its faceplate. Here: the patch read as modules, jacks, knobs and cables; its edits, one for each way a
// patch changes; its compiled entry for the song; and a rack's script (ui/spl/racks) run on a song of its own, so
// a cabinet of hundreds of nodes is built, compiled once and given whole. DESIGN's commands (os/app/design.js) and the
// Studio's rack page (ui/rack-studio.js) both use it, so the two never read a rack two ways.
(function () {
'use strict';
const MC = () => window.S88Micro, D = () => window.S88D, M = () => window.S88, X = () => window.S88RackMatrix, K = () => window.S88RackCase, P = () => window.S88RackPasses, C8 = () => window.S88RackCube, FX = () => window.S88RackFx, W = () => window.S88Wholes;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
/** @typedef {Record<string, MicroNodeType>} Types */

/** @typedef {{ name: string, dir: 'in' | 'out', node: string, port: number, kind: string, wired: boolean }} RackJack */
/** @typedef {{ name: string, node: string, param: string, value: number, min: number, max: number, def: number }} RackKnob */
/** @typedef {{ name: string, nodes: string[], jacks: RackJack[], knobs: RackKnob[], face?: string, row?: number }} RackModule */
/** @typedef {{ from: RackJack, to: RackJack, a: string, b: string, kind: string }} RackCable */
/** @type {(g: MicroGraph | null | undefined, NTs?: Types, voice?: boolean) => { modules: RackModule[], cables: RackCable[] }} */
const rackOf = (g, NTs = MC().NODES, voice = true) => {
  /** @type {RackModule[]} */ const modules = []; /** @type {RackCable[]} */ const cables = [];
  if (!g) return { modules, cables };
  const at = /** @type {Map<string, RackModule>} */ (new Map()), by = new Map(g.nodes.map(n => [n.id, n]));
  const up = (/** @type {unknown} */ x) => String(x).toUpperCase();
  const nameOf = (/** @type {MicroNode} */ n) => n.mod || (n.type === 'IN' ? (voice ? 'KEYS' : 'IN') : n.type === 'OUT' ? 'OUT' : up(n.id));
  const modOf = (/** @type {MicroNode} */ n) => { const nm = nameOf(n); let m = modules.find(x => x.name === nm); if (!m) { m = { name: nm, nodes: [], jacks: [], knobs: [] }; modules.push(m); } at.set(n.id, m); return m; };
  /** a module's jack for a node's socket: the one there, or made (named as the socket, or as the faceplate names it) */
  const jack = (/** @type {MicroNode} */ n, /** @type {'in' | 'out'} */ dir, /** @type {number} */ port, as = '') => {
    const m = /** @type {RackModule} */ (at.get(n.id)), have = m.jacks.find(j => j.node === n.id && j.dir === dir && j.port === port); if (have) return have;
    const T = NTs[n.type]; if (!T) throw Error(n.type);
    const q = (dir === 'in' ? T.ins : T.outs)[port]; let name = as || (voice && n.type === 'IN' && port === 0 ? 'PHASE' : up(q[0])), k = 1;
    const base = name; while (m.jacks.some(j => j.name === name && j.dir === dir)) name = base + ' ' + (++k);
    /** @type {RackJack} */ const j = { name, dir, node: n.id, port, kind: String(q[1]), wired: false }; m.jacks.push(j); return j;
  };
  for (const n of g.nodes) {
    const T = NTs[n.type]; if (!T) continue;
    const m = modOf(n), own = !n.mod, fx = FX() && FX().dials(g, n);
    // (an effect: its panel's sections, its dials and where its knobs start are its description's)
    if (FX() && n.type === 'MODEL' && FX().isFx(/** @type {any} */ (n).unit)) /** @type {any} */ (m).fx = n;
    m.nodes.push(n.id); if (n.face && !m.face) m.face = n.face; if (n.row && m.row == null) m.row = n.row;
    T.ins.forEach((q, i) => { const as = n.jin && n.jin[String(q[0])]; if (as || own) jack(n, 'in', i, as || ''); });
    T.outs.forEach((q, i) => { const as = n.jout && n.jout[String(q[0])]; if (as || (own && !(voice && n.type === 'IN' && i > 0))) jack(n, 'out', i, as || ''); });
    for (const q of T.params || []) { const as = n.knobs && n.knobs[String(q[0])]; if (as || (own && n.type !== 'IN' && n.type !== 'OUT'))
      m.knobs.push({ name: as || up(q[0]), node: n.id, param: String(q[0]), value: n.p && n.p[q[0]] != null ? +n.p[q[0]] : +q[1], min: +q[2], max: +q[3], def: fx && fx[String(q[0])] ? +fx[String(q[0])].def : +q[1], ...(fx && fx[String(q[0])] || n.dial && n.dial[String(q[0])] ? { dial: { ...(fx || {})[String(q[0])], ...(n.dial || {})[String(q[0])] } } : {}) }); }
    if (/** @type {any} */ (n).inner) m.knobs.push(...W().knobs(n)); // (a whole instrument's: the knobs of the parts it is built of)
  }
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to); if (!a || !b || !NTs[a.type] || !NTs[b.type]) continue;
    const oi = typeof w.out === 'number' ? w.out : NTs[a.type].outs.findIndex(q => q[0] === w.out), ii = typeof w.in === 'number' ? w.in : NTs[b.type].ins.findIndex(q => q[0] === w.in);
    if (oi < 0 || ii < 0) continue;
    const ma = /** @type {RackModule} */ (at.get(a.id)), mb = /** @type {RackModule} */ (at.get(b.id));
    if (ma === mb && !(/** @type {any} */ (w).cord) && !(a.type === 'MODEL OUT' && b.type === 'MODEL IN')) { const j = mb.jacks.find(x => x.node === b.id && x.dir === 'in' && x.port === ii); if (j) j.wired = true; continue; } // (a cable inside the module: behind the faceplate; one from a model to itself is a cord on it, and so is one a hand put there)
    // (between two modules' nodes neither of whose faceplates names that socket: behind the panels, as the 962 reads its
    // 960 or a 921B its driver's DRIFT, so not a jack and not a cable)
    if (a.mod && b.mod && !(a.jout && a.jout[String(NTs[a.type].outs[oi][0])]) && !(b.jin && b.jin[String(NTs[b.type].ins[ii][0])])) continue;
    const from = jack(a, 'out', oi), to = jack(b, 'in', ii); from.wired = to.wired = true;
    cables.push({ from, to, a: ma.name, b: mb.name, kind: from.kind });
  }
  const o = modules.findIndex(m => m.name === 'OUT' && m.nodes.some(id => (by.get(id) || { type: '' }).type === 'OUT')); if (o >= 0) modules.push(modules.splice(o, 1)[0]); // (OUT at the end of the rails)
  return { modules, cables };
};
// THE RACKS' colourways (49.12): a look a rack wears, as its SPL declared it (racks.spl's style: design.look), each
// one of LOOK_KEYS (METAL what a panel is made of: brushed, satin or wrinkle; CASE the colour of the case it stands in; PAINT own: each module has
// its own plate); a colour as #rgb or #rrggbb, KNOB silver (a silver cap on a black skirt, a chicken-head
// pointer for a switch), caps (a coloured cap by the knob's job) or plain, JACK ring (quarter-inch, silver) or banana
// (coloured by the signal: CV, PULSE, small black AUDIO)
const LOOK_KEYS = ['metal', 'case', 'paint', 'plate', 'ink', 'head', 'rail', 'knob', 'skirt', 'cap', 'pointer', 'jack', 'ring', 'out', 'outInk', 'pitch', 'timbre', 'time', 'level', 'cv', 'pulse', 'audio'];
/** @type {(spec: unknown) => Record<string, string>} */
const lookParse = spec => { /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) { if (!LOOK_KEYS.includes(k) || !v) continue;
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) || /^[a-z]{1,8}$/.test(v)) o[k] = v.toLowerCase(); }
  return o; };
// (a rack that declares none: its style's first look, as racks.spl declares it)
const LOOK_BASE = /** @type {Record<string, Record<string, string>>} */ ({
  cabinet: { name: 'BLACK', style: 'cabinet', metal: 'satin', plate: '#17181b', ink: '#f1f1ea', rail: '#0c0c0d', case: '#5e3b24', skirt: '#17181b', cap: '#f1f1ee' },
  east: { name: 'BLACK', style: 'east', metal: 'wrinkle', plate: '#24272b', ink: '#f0e8d2', rail: '#0c0c0d', case: '#2a2c31', skirt: '#17181b', cap: '#e8dcc0' },
  west: { name: 'ALUMINIUM', style: 'west', metal: 'brushed', plate: '#dcdee1', ink: '#17489c', rail: '#0c0c0d', case: '#9a673c', skirt: '#17181b', cap: '#f1f1ee' },
});
/** the look a rack wears for a module's STYLE: the one picked (g.look) if it is of that style, else the style's first
 * @type {(g: MicroGraph | null | undefined, style?: string) => Record<string, string>} */
const lookOf = (g, style) => { const ls = (g && g.looks) || [], st = style || (ls[0] && ls[0].style) || '';
  const mine = ls.filter(l => !st || l.style === st), pick = mine.find(l => l.name === (g && g.look)) || mine[0];
  return pick || LOOK_BASE[st] || { name: '', style: st }; };

// ======================================================================= a knob in its own units
// A node's setting has the node's reach (a sum's is anything at all); a faceplate's knob has the module's: seconds from a
// millisecond to ten, a filter's cutoff in harmonics of the key, a sequencer's stage in semitones. What the knob is
// follows from its name on the panel and the setting under it. SCALE: what is shown is the number times it. KIND: a
// knob; a slider where the eye compares (stages, bands, a mixer's levels, an envelope's times); a switch of two; a
// choice of a few named places. The reach is widened to hold a number the patch already has.
/** @typedef {{ kind: 'knob' | 'slider' | 'switch' | 'choice', min: number, max: number, step: number, scale: number, curve: 'lin' | 'log' | 'time', unit: string, names?: string[] }} Dial */
const dial = (/** @type {RackKnob} */ k, /** @type {string} */ type, moduleName = '') => {
  const n = k.name, v = k.value, M0 = moduleName, seq = /^(960|245|246|208 SEQ)/.test(M0);
  /** @type {(o: Partial<Dial>) => Dial} */
  const as = o => { const d = Object.assign({ kind: 'knob', min: 0, max: 1, step: 0.01, scale: 1, curve: 'lin', unit: '' }, o), s = v * d.scale;
    if (d.kind === 'knob' || d.kind === 'slider') { if (s > d.max) d.max = Math.ceil(s); if (s < d.min) d.min = d.curve === 'log' ? s : Math.floor(s); } return /** @type {Dial} */ (d); };
  const own = /** @type {any} */ (k).dial && /** @type {any} */ (k).dial.high != null ? K().dial(/** @type {any} */ (k).dial) : X().dial(n, type, M0); if (own) return as(own);
  const secs = (/** @type {number} */ scale) => as({ kind: 'slider', min: 1, max: 10000, step: 1, scale, curve: 'log', unit: 'ms' });
  const pct = (o = {}) => as({ max: 100, step: 1, scale: 100, unit: '%', ...o });
  if (type === 'MODEL') { const names = window.S88NetUnits.library.map((/** @type {any} */ q) => q.name); return as({ kind: 'choice', max: names.length - 1, step: 1, names }); }
  if (k.param === 'mode' || n === 'CYCLE') return as({ kind: 'choice', max: 2, step: 1, names: type === 'FUNC' ? ['ONCE', 'CYCLE', 'HOLD'] : type === 'LPG' ? ['BOTH', 'GATE', 'TONE'] : ['LOW', 'BAND', 'HIGH'] });
  if (/^(PLAY|SLOPE) \d+$|^(PARALLEL|SERIES|ONCE|LINK|RUN)$|^FROM \d$|^E\d TO V\d$|^QUAD \d$/.test(n)) return as({ kind: 'switch', step: 1 });
  if (n === 'STAGES' || n === 'STATES') return as({ min: n === 'STATES' ? 2 : 1, max: type === 'STEPS' ? (/962/.test(M0) ? 3 : 16) : /^(245|208)/.test(M0) ? 5 : 16, step: 1 });
  if (seq && /^[ABC]\d+$/.test(n)) return as({ kind: 'slider', min: /^960/.test(M0) ? -24 : 0, max: 24, step: 1, scale: 12, unit: 'st' });
  if (/^248/.test(M0) && /^V\d+$/.test(n)) return as({ kind: 'slider', min: -24, max: 24, step: 1, scale: 12, unit: 'st' });
  if (/^248/.test(M0) && /^T\d+$/.test(n)) return as({ kind: 'slider', min: -5, max: 5, step: 0.01 }); // (powers of four of a second)
  if (/^984/.test(M0)) return pct();
  if (/^\d+$/.test(n) || /^(LEVEL( \d+)?|LOW|MID|HIGH|AIR|OUTPUT|MASTER|BUS \d)$/.test(n)) return pct({ kind: 'slider' });
  if (n === 'TIMING') return as({ min: -2, max: 2 });
  if (n === 'TRANSPOSE') return as({ min: -24, max: 24, step: 1, scale: 12, unit: 'st' });
  if (type === 'HERTZ' || type === 'LFO' && k.param === 'hz') return /^(RATE|CLOCK)$/.test(n) ? as({ min: 0.05, max: 50, step: 0.01, curve: 'log', unit: 'Hz' }) : as({ min: 20, max: 16000, step: 1, curve: 'log', unit: 'Hz' });
  if (type === 'DRIFT' || n === 'RATE') return as({ min: 0.05, max: 20, step: 0.01, curve: 'log', unit: 'Hz' });
  if (n === 'SHIFT') return as({ max: 2000, step: 0.1, curve: 'time', unit: 'Hz' });
  if (n === 'RANGE') return /^956/.test(M0) ? as({ max: 4, unit: 'oct' }) : /^1630/.test(M0) ? as({ min: 0.01, max: 10, curve: 'log', unit: 'x' }) : /^921/.test(M0) ? as({ min: 0.125, max: 8, step: 0.005, curve: 'log', unit: 'x' }) : as({ max: 100, step: 1 });
  if (/^92\d/.test(M0) && n === 'FREQUENCY' || n === 'FINE') return as({ min: -12, max: 12, scale: 12, unit: 'st' });
  if (/^(FREQ( [AB])?|MOD FREQ|TUNE|RATIO|MOD RATIO)$/.test(n)) return as({ min: 0.0625, max: 16, step: 0.005, curve: 'log', unit: 'x' });
  if (/^904C/.test(M0) && n !== 'CV AMT' || /^CUTOFF$|^COLOR$/.test(n)) return as({ max: 40, curve: 'time', unit: 'x' });
  if (/AMT$|^ENV MOD$|^ACCENT$|^(ENV|MOD)$/.test(n) && type !== 'VCO') return as({ max: 48, step: 0.1 });
  if (n === 'WIDTH') return pct({ min: 2, max: 98 });
  if (n === 'DRIFT') return as({ max: 20, step: 0.1, unit: 'ct' });
  if (type === 'FUNC' && (k.param === 'rise' || k.param === 'fall') || type === 'SLEW') return secs(1000);
  if (/^(ATTACK|DECAY|RELEASE|RISE|FALL( \w+)?|SLEW|LAG|RESPONSE)$/.test(n) && type !== 'MIX') return secs(1);
  if (/^E SUS$|^SUSTAIN$/.test(n)) return pct({ kind: 'slider' });
  if (/^(SCALE \w+|OFFSET( \d)?|SYMMETRY|WARP|AMOUNT)$/.test(n) && Math.abs(v) <= 2) return pct({ min: -100, max: /^SCALE/.test(n) ? 200 : 100 });
  if (n === 'DRIVE' || /^SENS|^GAIN$|^EDGE$/.test(n)) return as({ min: n === 'DRIVE' ? 0.1 : 0, max: n === 'EDGE' ? 100 : 8, step: 0.05, curve: 'time', unit: 'x' });
  if (/INDEX$|^FM (AMT|DEPTH)$|^FOLD$|^TIMBRE$|^DEPTH$/.test(n)) return pct({ max: 200, curve: 'time' });
  if (k.max - k.min <= 2) return pct({ min: k.min * 100, max: k.max * 100 });
  return Math.abs(v) > 2 ? as({ max: Math.abs(v) * 2, step: 0.1 }) : pct();
};

// ======================================================================= its edits, each on the graph it is given
// {hz: "FM", depth: "LEVEL"}: names by what they name (scripts from before maps wrote "hz=FM,depth=LEVEL")
const namedPairs = (/** @type {unknown} */ spec) => /** @type {[string, string][]} */ (spec && typeof spec === 'object' ? Object.entries(spec).map(([k, v]) => [k, String(v ?? '').trim()])
  : String(spec || '').split(',').map(p => { const [k, v] = p.split('='); return [k.trim(), (v || '').trim()]; }));
// a node's sockets or settings named on its module's faceplate (those the node has; a name 10 long)
const faceNames = (/** @type {unknown} */ spec, /** @type {string[]} */ have) => { /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) { if (k && have.includes(k)) o[k] = String(v || k).toUpperCase().slice(0, 10); }
  return Object.keys(o).length ? o : null; };
const nodeOf = (/** @type {MicroGraph} */ g, /** @type {unknown} */ id) => (W() ? W().nodeOf(g, id) : g.nodes.find(n => n.id === id) || null);
const newId = (/** @type {MicroGraph} */ g, /** @type {string} */ type) => { const base = type.toLowerCase().replace(/[^a-z]/g, '') || 'n'; let k = 1; while (g.nodes.some(n => n.id === base + k)) ++k; return base + k; };
/** a node added, with its module, jacks and knobs when a module's function made it (design.add's arguments) @param {MicroGraph} g @param {Types} NTs @param {any} a */
const add = (g, NTs, a) => {
  const id = a.id != null ? String(a.id) : newId(g, a.type), T = NTs[a.type];
  /** @type {MicroNode} */ const n = Object.assign({ id, type: a.type, x: a.x != null ? a.x : 200 + (g.nodes.length % 5) * 20, y: a.y != null ? a.y : 60 + (g.nodes.length % 7) * 30, p: {} }, a.type === 'EXPR' ? { f: 'A' } : {});
  if (a.mod) n.mod = String(a.mod).toUpperCase().slice(0, 16);
  if (a.face && /^[a-z]{0,8}(:[a-z]{1,8})?$/.test(String(a.face))) n.face = String(a.face);
  if ((a.row | 0) > 0) n.row = Math.min(32, a.row | 0); // (the cabinet's row its module is on, after the first: racks.spl's row)
  const ji = faceNames(a.ins, T.ins.map(q => String(q[0]))), jo = faceNames(a.outs, T.outs.map(q => String(q[0]))), kn = faceNames(a.knobs, (T.params || []).map(q => String(q[0])));
  if (ji) n.jin = ji; if (jo) n.jout = jo; if (kn) n.knobs = kn;
  if (a.unit) /** @type {any} */ (n).unit = String(a.unit).slice(0, 40); if (a.port) /** @type {any} */ (n).port = String(a.port).slice(0, 24); if (a.config) /** @type {any} */ (n).config = clone(a.config); // (a model's: os/core/rack-net.js)
  g.nodes.push(n); return n;
};
/** @param {MicroGraph} g @param {any} a */
const addLook = (g, a) => { const look = lookParse(a.value), name = String(a.name).toUpperCase();
  g.looks = (g.looks || []).filter(l => l.name !== name).concat([Object.assign(look, { name, style: String(a.style) })]).slice(-8); if (a.wear) g.look = name; };
/** @param {MicroGraph} g @param {unknown} id */
const remove = (g, id) => { g.nodes = g.nodes.filter(n => n.id !== id); g.wires = g.wires.filter(w => w.from !== id && w.to !== id); };
/** @param {MicroGraph} g @param {Types} NTs @param {any} a */
const param = (g, NTs, a) => { const n = nodeOf(g, a.id), q = n && NTs[n.type].params.find(x => x[0] === a.name); if (!n || !q) return;
  n.p = { ...n.p, [a.name]: n.slider ? clamp(Math.round(a.value), n.slider[1], n.slider[2]) : clamp(+a.value, q[2], q[3]) }; };
/** a cable into a socket, in place of what was there; with ADD, beside it, and the two are added (micro.js, summed). A joint takes several. What another
 * jack gives OUT by itself (NORMAL) is no cable, and stays until that jack is patched elsewhere @param {MicroGraph} g @param {Types} NTs @param {any} a */
const wire = (g, NTs, a) => { const t = /** @type {MicroNode} */ (nodeOf(g, a.to)), inName = NTs[t.type].ins[a.in][0], f = /** @type {MicroNode} */ (nodeOf(g, a.from)), outName = NTs[f.type].outs[a.out][0];
  const other = (/** @type {any} */ w) => w.normal && t.type === 'OUT' && !(w.from === a.from && (w.out === a.out || w.out === outName));
  g.wires = g.wires.filter(w => !(w.to === a.to && (w.in === a.in || w.in === inName) && !other(w) && (a.add ? w.from === a.from && (w.out === a.out || w.out === outName) : t.type !== 'JOINT IN' || w.from === a.from))); g.wires.push(/** @type {any} */ ({ from: a.from, out: outName, to: a.to, in: inName, ...(a.cord ? { cord: 1 } : {}), ...(a.normal ? { normal: 1 } : {}) })); };
/** @param {MicroGraph} g @param {Types} NTs @param {any} a */
const unwire = (g, NTs, a) => { const t = nodeOf(g, a.to), nm = t ? (NTs[t.type].ins[a.in] || [])[0] : ''; g.wires = g.wires.filter(w => !(w.to === a.to && (w.in === a.in || w.in === nm) && (a.from == null || w.from === a.from) && (a.out == null || w.out === a.out || w.out === ((NTs[(nodeOf(g, w.from) || { type: '' }).type] || { outs: [] }).outs[a.out] || [])[0]))); };
/** a module and every cable of it out of the rack @param {MicroGraph} g @param {string} name */
const removeModule = (g, name) => { const ids = new Set(g.nodes.filter(n => n.mod === name).map(n => n.id)); g.nodes = g.nodes.filter(n => !ids.has(n.id)); g.wires = g.wires.filter(w => !ids.has(w.from) && !ids.has(w.to)); X().prune(g); K().prune(g); if (g.cube) C8().read(g, { corners: g.cube.corners, ...(g.cube.cords ? { cords: g.cube.cords.map((/** @type {any[]} */ l) => l.filter(w => !ids.has(w.from) && !ids.has(w.to))) } : {}) }); return ids.size > 0; };
/** a module set down on ROW (0 the top) before the module BEFORE, or at the row's end @param {MicroGraph} g @param {string} name @param {number} row @param {string} [before] */
const moveModule = (g, name, row, before) => {
  const mine = g.nodes.filter(n => n.mod === name); if (!mine.length || before === name) return false;
  for (const n of mine) { if (row > 0) n.row = Math.min(32, row); else delete n.row; }
  const rest = g.nodes.filter(n => n.mod !== name); let at = before ? rest.findIndex(n => n.mod === before) : -1;
  if (at < 0) { at = rest.length; for (let i = rest.length; i-- > 0;) if (rest[i].mod && (rest[i].row || 0) === row) { at = i + 1; break; } }
  g.nodes = rest.slice(0, at).concat(mine, rest.slice(at)); return true;
};

// ======================================================================= a cable in hand
// What a press or a letting go on a jack comes to, for whoever holds the cable: the page (ui/rack-studio.js), a command, a
// rehearsal. An END is { module, jack }; HELD is an end, with the cable that was LIFTED out of another jack to be moved
/** @typedef {{ to: string, in: number, from: string, out: number }} Cord */
/** @typedef {{ module: string, jack: RackJack, lifted?: Cord | null }} End */
const cordOf = (/** @type {RackCable} */ c) => ({ to: c.to.node, in: c.to.port, from: c.from.node, out: c.from.port });
const sameCord = (/** @type {Cord} */ a, /** @type {Cord} */ b) => a.to === b.to && a.in === b.in && a.from === b.from && a.out === b.out;
const sameJack = (/** @type {RackJack} */ a, /** @type {RackJack} */ b) => a.dir === b.dir && a.node === b.node && a.port === b.port;
/** why no cable goes between two jacks: 'outs', 'ins', 'joint', 'bands', or '' @param {RackJack} a @param {RackJack} b */
const clash = (a, b) => a.dir === b.dir ? a.dir + 's' : (a.kind === 'j') !== (b.kind === 'j') ? 'joint' : ['s', 'v'].some(k => (a.kind === k) !== (b.kind === k)) ? 'bands' : '';
/** the cables at a jack @param {{ cables: RackCable[] }} rack @param {RackJack} j */
const cablesAt = (rack, j) => rack.cables.filter(c => sameJack(j.dir === 'out' ? c.from : c.to, j));
/** a jack that a cable in hand could go into, and has not @param {{ cables: RackCable[] }} rack @param {RackJack} a @param {RackJack} b */
const takes = (rack, a, b) => !clash(a, b) && !cablesAt(rack, a).some(c => sameJack(a.dir === 'out' ? c.to : c.from, b));
/** what taking hold of a jack takes: the last cable in an input by its plug, else a new one. TAIL: this cable @param {{ cables: RackCable[] }} rack @param {End} end @param {RackCable} [tail] @returns {End} */
const grab = (rack, end, tail) => {
  const c = tail || (end.jack.dir === 'in' ? cablesAt(rack, end.jack).pop() : undefined), far = end.jack.dir === 'out';
  return c ? { module: far ? c.b : c.a, jack: far ? c.to : c.from, lifted: cordOf(c) } : { module: end.module, jack: end.jack };
};
/** a cable in hand put into a jack: { why }, { back: true } when it goes where it was, or { from, to, args } for rack.wire. It goes beside
 * the cables that are in the input; what a module does behind its panel gives way @param {{ cables: RackCable[] }} rack @param {End} held @param {End} end */
const plug = (rack, held, end) => {
  const l = held.lifted; if (sameJack(held.jack, end.jack) || l && end.jack.dir === 'in' && l.to === end.jack.node && l.in === end.jack.port) return { back: true };
  const why = clash(held.jack, end.jack), [from, to] = held.jack.dir === 'out' ? [held, end] : [end, held]; if (why) return { why };
  return { from, to, args: { from: from.jack.node, out: from.jack.port, to: to.jack.node, in: to.jack.port, add: cablesAt(rack, to.jack).some(c => !l || !sameCord(l, cordOf(c))), cord: from.module === to.module, ...(l ? { lifted: l } : {}) } };
};

// ======================================================================= the design the song keeps
const KNOBS = ['SHAPE', 'K2', 'K3', 'K4'];
/** a new voice: a sine at the key @returns {MicroGraph} */
const blank = () => /** @type {MicroGraph} */ ({ knobs: KNOBS.slice(), defaults: [0, 50, 50, 50], nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }, { id: 's', type: 'SINE', x: 250, y: 150 }, { id: 'out', type: 'OUT', x: 480, y: 150 }],
  wires: [{ from: 'in', out: 'L', to: 's', in: 'in' }, { from: 's', out: 'out', to: 'out', in: 'L' }] });
/** how far from perfect a rack's parts are (src/stellate88/Juice.h): as it is set, or as one ships @param {any} g */
const ROOM = 14, JUICE = 50, juiceOf = g => (g.juice == null ? JUICE : Math.max(0, Math.min(100, Number(g.juice) || 0)));
/** has a voice a right side: something of its own in OUT's R @param {any} g */
const wideOf = g => { if (MC().auxWide(g)) return true; const out = g.nodes.find((/** @type {any} */ n) => n.type === 'OUT'), w = out && g.wires.find((/** @type {any} */ x) => x.to === out.id && (x.in === 'R' || x.in === 1)), a = w && g.nodes.find((/** @type {any} */ n) => n.id === w.from); return !!a && a.type !== 'IN' && g.wires.some((/** @type {any} */ x) => x.to === out.id && (x.in === 'L' || x.in === 0)); }; // (R alone is one signal, played on both sides)
/** a voice (section 49, VOICE DESIGN) as the song keeps it: its patch, and its DSP-88 program as `wave`, to print or to play
 * LIVE; no insert's program (code empty: an insert pointed at it plays dry). GAIN: how loud to play it LIVE, when it is
 * known already (a knob turned under a held note must not make the machine turn everything else down)
 * @param {MicroGraph} g @param {string} name @param {string} [about] @param {number} [gain] @returns {MicroProg} */
const entry = (g, name, about, gain) => {
  const mc = MC(), r = mc.compile(g, name, false, true);
  /** @type {MicroProg} */
  const e = { mc: mc.VERSION, name: /** @type {any} */ (g).instrument ? name : String(name).toUpperCase().slice(0, 24),
    knobs: (g.knobs || KNOBS).slice(0, 4), tool: 'VOICE', graph: g, cost: r.cost, lines: [], init: [], code: [],
    defaults: (g.defaults || [0, 50, 50, 50]).slice(0, 4) };
  if (r.prog) e.wave = { mc: r.prog.mc, name: e.name, lines: r.prog.lines, init: r.prog.init, code: r.prog.code, ...(wideOf(g) ? { wide: 1 } : {}) }; // (wide: its right side is its own)
  if (about) e.about = about;
  if (g.nodes.some(n => n.mod)) /** @type {any} */ (e).juice = juiceOf(g);
  // (what runs by itself, whatever the keys do, is a program of its own: rack-net.js)
  const nets = window.S88RackNet, own = r.ok && nets && nets.has(g) ? nets.parts(P().prepare(g, true)).own : null, by_itself = own && !own.empty ? mc.compile(own.graph, name, false, true) : null;
  const inside = r.ok && W() ? W().wrong(g) || (by_itself && !by_itself.ok ? by_itself.error : '') : '', err = inside ? inside : !r.ok ? r.error : r.prog && r.prog.natives && r.prog.natives.length ? 'A VOICE CALLS NO MACHINE BLOCK' : '';
  const why = err || (e.wave && window.S88RackNet ? window.S88RackNet.over(e) : '');
  if (why) { e.error = why; e.cost = 0; delete e.wave; }
  // (52, LIVE: played as loud as the print. A rack no more than twice as loud as it is: its cords carry about 1, and one whose
  // filter is shut for the printed cycle was turned up by hundreds, into the engine's clamp)
  else if (e.wave) { const loud = mc.voiceGain(e.wave, mc.readsShape(g), e.defaults.slice(1), true); e.gain = gain || +(g.nodes.some(n => n.mod) ? Math.min(2, loud) : loud).toPrecision(6); }
  return e;
};
/** the wave cube printed from a voice: its frames as the song keeps them @param {MicroProg} e */
const print = e => e.wave && !e.error ? MC().voiceFrames(e.wave, MC().readsShape(e.graph), (e.defaults || [0, 50, 50, 50]).slice(1)).map(D().frameToB64) : null;

/** a jack by the names on the panels, "VCA IN 1"; of a module's name alone, the jack that is its way in or out. { why } when there is none
 * @param {{ modules: RackModule[] }} rack @param {unknown} said @param {'in' | 'out'} dir @returns {End & { why?: string }} */
const named = (rack, said, dir) => {
  const { m, rest } = moduleIn(rack, said), l = m ? m.jacks.filter(j => j.dir === dir) : [], jack = rest ? l.find(j => j.name === rest) : m && wayOf(m, dir);
  const no = !m ? `There is no module in ${said}. There is ${rack.modules.filter(x => x.jacks.length).map(x => x.name).join(', ')}` : !l.length ? `${m.name} has no ${dir}put` : `${m.name} has no ${dir}put ${rest}. It has ${l.map(j => j.name).join(', ')}`;
  return /** @type {any} */ (jack && m ? { module: m.name, jack } : { why: no });
};
/** the module a name begins with, and what is left of it @param {{ modules: RackModule[] }} rack @param {unknown} said @returns {{ m?: RackModule, rest: string }} */
const moduleIn = (rack, said) => {
  const t = String(said ?? '').trim().toUpperCase().replace(/\s+/g, ' '), m = rack.modules.filter(x => t === x.name || t.startsWith(x.name + ' ')).sort((a, b) => b.name.length - a.name.length)[0];
  return { m, rest: m ? t.slice(m.name.length + 1) : t };
};
const WAYS = { in: [/^IN( L| 1)?$/, /^(GATE|TRIG|CLOCK)/, /^V\/OCT$/], out: [/^OUT( L| 1)?$/, /^LEFT$/] };
/** the jack that is a module's way in, or out @param {RackModule} m @param {'in' | 'out'} dir */
const wayOf = (m, dir) => { const l = m.jacks.filter(j => j.dir === dir && !['j', 's', 'v'].includes(j.kind)); for (const re of WAYS[dir]) { const j = l.find(x => re.test(x.name)); if (j) return j; } return l[0]; };
/** does a module change what goes through it, or only give? */
const passes = (/** @type {RackModule} */ m) => { const j = wayOf(m, 'in'); return !!j && WAYS.in.slice(0, 2).some(re => re.test(j.name)); };
/** a module put to work as it is added. FROM: an output that goes into it. TO: an input it goes into; what went there goes through it, if it lets anything
 * through. INSTEAD: the module whose cables and knobs it takes over, by their names, or its way in and out. Says why not, or ''
 * @param {MicroGraph} g @param {string} name @param {{ from?: string, to?: string, instead?: string }} a */
const setIn = (g, name, a) => {
  const NT = MC().NODES, rack = rackOf(g), me = /** @type {RackModule} */ (rack.modules.find(m => m.name === name)), way = { in: wayOf(me, 'in'), out: wayOf(me, 'out') };
  const put = (/** @type {RackJack | undefined} */ f, /** @type {RackJack | undefined} */ t, add = false) => { if (f && t && !clash(f, t)) wire(g, NT, { from: f.node, out: f.port, to: t.node, in: t.port, ...(add ? { add: 1 } : {}) }); };
  if (a.instead) {
    const { m: was } = moduleIn(rack, a.instead); if (!was) return `There is no module ${a.instead}`;
    const like = (/** @type {RackJack} */ j) => me.jacks.find(x => x.dir === j.dir && x.name === j.name) || (wayOf(was, j.dir) === j || j.dir === 'out' && !/GATE|TRIG/.test(j.name) ? way[j.dir] : undefined); // (a wave it has no such output for is still its sound)
    for (const c of rack.cables) if (c.b === was.name && c.a !== was.name) put(c.from, like(c.to), true); else if (c.a === was.name && c.b !== was.name) { put(like(c.from), c.to, true); unwire(g, NT, cordOf(c)); }
    for (const k of was.knobs) { const q = me.knobs.find(x => x.name === k.name); if (q) param(g, NT, { id: q.node, name: q.param, value: k.value }); }
    const at = g.case && K().places(g).list.find((/** @type {any} */ q) => q.name === was.name); removeModule(g, was.name); if (at) K().move(g, name, at.row, at.x);
    return '';
  }
  const all = { modules: rack.modules.filter(m => m !== me) }, f = a.from ? named(all, a.from, 'out') : null, t = a.to ? named(all, a.to, 'in') : null; // (not into itself)
  if (f?.why || t?.why) return f?.why || t?.why || '';
  if (f && !way.in || t && !way.out) return `${name} has no ${f && !way.in ? 'in' : 'out'}put`;
  if (f) put(f.jack, way.in);
  if (t) { const there = passes(me) ? cablesAt(rack, t.jack) : []; for (const c of there) { unwire(g, NT, cordOf(c)); if (!f) put(c.from, way.in, true); } put(way.out, t.jack, true); }
  // (an envelope nobody starts is no envelope: the key does)
  const key = rack.modules.find(m => m.name === 'KEYS')?.jacks.find(j => j.dir === 'out' && j.name === 'GATE'); if (t && !f && key && way.in?.name === 'GATE' && !cablesAt(rackOf(g), way.in).length) put(key, way.in);
  return '';
};

/** a module added with a cable in hand goes where that cable does, in the words of rack.module @param {{ modules: RackModule[] }} rack @param {End} held */
const along = (rack, held) => {
  const { lifted: l, jack } = held, end = (/** @type {string} */ dir, /** @type {string} */ node, /** @type {number} */ port) => { for (const m of rack.modules) for (const j of m.jacks) if (j.dir === dir && j.node === node && j.port === port) return `${m.name} ${j.name}`; return ''; };
  return l ? { to: end('in', l.to, l.in) } : jack.dir === 'out' ? { from: `${held.module} ${jack.name}` } : { to: `${held.module} ${jack.name}` };
};

// ======================================================================= the patch heard, with nothing played
// A second or so of the voice with a key held, by the core's own machine (micro.js): no engine, no track touched. JACK: what comes out of that
// jack instead. The engine's models (os/core/rack-net.js) play beside the voice, so here one lets through what goes into it, and one that is
// a voice by itself is a tone
const HEARD = 1e-3, CYCLE = 72; // (samples in a cycle of the key: a whole number, so that one cycle can be laid on another. With no JUICE, whose drift is no movement of the patch's)
/** how loud each partial of the cycle at AT is @param {Float32Array} x @param {number} at */
const partials = (x, at) => Array.from({ length: CYCLE / 2 }, (_, k) => { let a = 0, b = 0; for (let i = 0; i < CYCLE; ++i) { const w = 2 * Math.PI * (k + 1) * i / CYCLE; a += x[at + i] * Math.cos(w); b += x[at + i] * Math.sin(w); } return Math.hypot(a, b); });
/** @param {any} g */
const stand = g => {
  for (const o of g.nodes.filter((/** @type {any} */ n) => n.type === 'MODEL OUT')) {
    const ins = g.nodes.filter((/** @type {any} */ n) => n.mod === o.mod && n.type === 'MODEL IN' && /^IN\b/.test(Object.values(n.jin || {})[0] || '')).map((/** @type {any} */ n) => n.id);
    const from = ins.length ? g.wires.filter((/** @type {any} */ w) => ins.includes(w.to)) : [{ from: g.nodes.find((/** @type {any} */ n) => n.type === 'IN')?.id, out: 'L' }];
    g.wires = g.wires.flatMap((/** @type {any} */ w) => w.from === o.id ? from.map((/** @type {any} */ f) => ({ ...w, from: f.from, out: f.out })) : [w]);
  }
};
/** peak: how loud. moves: how unlike each other its cycles are once it has started, nothing for a note that only stands there
 * @param {MicroGraph} g @param {{ jack?: RackJack, note?: number, secs?: number, bpm?: number }} [o] @returns {{ peak: number, moves: number } | null} null: it does not compile */
const hear = (g, { jack, note = 57, secs = 1, bpm = 120 } = {}) => {
  const h = { ...clone(g), juice: 0 }, outs = g.nodes.filter(n => n.type === 'OUT').map(n => n.id);
  if (jack) { h.wires = h.wires.filter((/** @type {any} */ w) => !outs.includes(w.to)); wire(h, MC().NODES, { from: jack.node, out: jack.port, to: outs[0], in: 0 }); }
  stand(h); const e = entry(h, 'EAR', '', 1); if (e.error || !e.wave) return null;
  const rate = 440 * 2 ** ((note - 69) / 12) * CYCLE, all = Math.floor(rate * secs / CYCLE), n = all * CYCLE, ph = new Float32Array(n).map((_, i) => i % CYCLE / CYCLE);
  const { L, R } = MC().machine(e.wave, CYCLE, { note, running: true }).run(ph, ph, [0, 50, 50, 50], bpm, 0, bpm / 15 / rate);
  let peak = 0; for (let i = 0; i < n; ++i) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (peak < HEARD) return { peak, moves: 0 };
  // (its partials, not its shape: an oscillator that runs free slides along the cycle, and stands still)
  const x = Math.max(...L.map(Math.abs)) < HEARD ? R : L, from = Math.floor(all / 4), some = Array.from({ length: 24 }, (_, p) => partials(x, (from + Math.floor((all - from - 1) * p / 23)) * CYCLE));
  const mean = some[0].map((_, k) => some.reduce((s, c) => s + c[k], 0) / some.length), size = (/** @type {number[][]} */ l) => Math.sqrt(l.flat().reduce((s, v) => s + v * v, 0));
  return { peak, moves: size(some.map(c => c.map((v, k) => v - mean[k]))) / Math.max(1e-9, size(some)) };
};

// ---- why it is silent: from the way out back along the cables, listening at each jack, to the module where the sound stops. There a tone is
// put into each input, and each knob is turned, until one lets it through: so nothing here knows what any module does
/** @typedef {{ kind: 'out' | 'cable' | 'knob' | 'module', module: string, part: string, jack?: RackJack, knob?: RackKnob, gate?: boolean }} Stop */
const QUIET = 0.01;
/** @param {MicroGraph} g @returns {Stop | null} null: it sounds */
const why = g => {
  const NT = MC().NODES, rack = rackOf(g), key = g.nodes.find(n => n.type === 'IN'), out = rack.modules.find(m => m.name === 'OUT'), was = new Map();
  const level = (/** @type {MicroGraph} */ h, /** @type {RackJack} */ jack) => hear(h, { jack, secs: 0.25 })?.peak || 0, loud = (/** @type {MicroGraph} */ h, /** @type {RackJack} */ jack) => level(h, jack) > QUIET;
  const sounds = (/** @type {RackJack} */ j) => { const k = j.node + ' ' + j.port; if (!was.has(k)) was.set(k, loud(g, j)); return was.get(k); };
  const into = (/** @type {RackJack} */ j) => cablesAt(rack, j);
  /** the patch with a tone in these inputs, and nothing in those @param {RackJack[]} on @param {RackJack[]} [off] */
  const tone = (on, off = []) => { const h = clone(g); for (const j of off) unwire(h, NT, { to: j.node, in: j.port }); for (const j of on) wire(h, NT, { from: key?.id, out: 0, to: j.node, in: j.port }); return h; };
  const turned = (/** @type {[RackKnob, number][]} */ l) => { const h = clone(g); for (const [k, v] of l) param(h, NT, { id: k.node, name: k.param, value: v }); return h; };
  const places = (/** @type {RackModule} */ m, /** @type {RackKnob} */ k) => { const d = dial(k, nodeOf(g, k.node)?.type || '', m.name), mid = d.curve === 'log' ? Math.sqrt(d.min * d.max) : (d.min + d.max) / 2; return [d.max / d.scale, mid / d.scale, d.min / d.scale]; };
  /** where the sound stops, on the way to this output @param {RackJack} j @param {string} name @param {string[]} seen @returns {Stop} */
  const back = (j, name, seen) => {
    const m = /** @type {RackModule} */ (rack.modules.find(x => x.name === name)), ins = m.jacks.filter(x => x.dir === 'in' && !['j', 's', 'v'].includes(x.kind)), all = ins.filter(x => into(x).length);
    const live = all.filter(x => into(x).some(c => sounds(c.from))), dead = ins.filter(x => !live.includes(x));
    const opens = dead.filter(x => loud(tone([x]), j)), gates = opens.filter(x => live.length && !loud(tone([x], live), j));
    /** an input with no sound in it: it has no cable, or what its cable comes from is silent @param {RackJack} x @returns {Stop} */
    const at = x => { const c = into(x)[0]; return c && !seen.includes(c.a) ? back(c.from, c.a, [...seen, name]) : { kind: 'cable', module: name, part: x.name, jack: x, gate: gates.includes(x) }; };
    if (gates[0]) return at(gates[0]);
    const kin = (/** @type {RackKnob} */ k) => live.concat(gates).some(x => k.name.startsWith(x.name.split(' ')[0])) ? 1.5 : 1; // (a live input's own knob before the others)
    const knobs = live.length || !opens.length ? m.knobs.filter(k => k.param !== 'mode') : [], best = knobs.map(k => ({ k, up: kin(k) * Math.max(...places(m, k).map(v => level(turned([[k, v]]), j))) })).sort((a, b) => b.up - a.up)[0];
    if (best && best.up > QUIET) return { kind: 'knob', module: name, part: best.k.name, knob: best.k };
    // (shut by more than one: all of them up, and the first without which it stays shut)
    const up = knobs.map(k => /** @type {[RackKnob, number]} */ ([k, places(m, k)[0]])), last = knobs.length > 1 && loud(turned(up), j) && up.find(u => !loud(turned(up.filter(x => x !== u)), j));
    if (last) return { kind: 'knob', module: name, part: last[0].name, knob: last[0] };
    if (opens[0]) return at(opens.find(x => all.includes(x)) || opens[0]);
    const two = dead.flatMap((a, i) => dead.slice(i + 1).map(b => [a, b])).find(l => loud(tone(l), j));
    return two ? at(two[0]) : { kind: 'module', module: name, part: '' };
  };
  const last = (out?.jacks || []).flatMap(into); if (!last.length) return { kind: 'out', module: 'OUT', part: out?.jacks[0]?.name || 'L', jack: out?.jacks[0] };
  return last.some(c => sounds(c.from)) ? null : back(last[0].from, last[0].a, []);
};

// ======================================================================= a rack's script, run
// Every command a rack file uses, on a song of its own: nothing the player has is touched until what it made is mounted.
// A script that does more (another track's kit) runs whole in SCRIPT on the machine; here it is noted in `other`.
/** @typedef {{ t: number, graph: MicroGraph, name: string, about?: string, entry?: MicroProg, op: any, patch: Record<string, number>, inserts: string[], len: number, notes: any[], mode?: number }} Built */
/** @typedef {{ run: (src: string, host: Record<string, unknown>) => Promise<{ ok: boolean, error?: string, line?: number, out?: string[] }>, notesOf: (text: string, drum: unknown) => Array<{ n: number, s: number, l?: number, v?: number, g?: number, a?: number }>, MAX_STEPS_LIVE: number }} SplRunner */
/** @type {SplRunner | null} */
let splHost = null;
/** @param {SplRunner | null} api */
const setSpl = api => { splHost = api || null; };
const getSpl = () => splHost || window.S88Ops?._spl || null;
const needSpl = async () => {
  if (!getSpl() && window.S88Later?.need) await window.S88Later.need('S88Spl');
  const api = getSpl();
  if (!api) throw Error('SPL runtime not registered');
  return api;
};
/** @param {string} src @param {{ lib: (name: string) => any, graph?: MicroGraph }} o */
const run = async (src, o) => {
  const spl = await needSpl();
  const built = /** @type {Built[]} */ ([]), other = /** @type {string[]} */ ([]), notesOf = /** @type {Record<number, any>} */ ({});
  let t = 1, tool = 0, reason = ''; const whole = /** @type {Map<Built, { id: string, fx: string[] }>} */ (new Map());
  /** @type {Built | null} */ let b = null;
  const track = (/** @type {number} */ i) => notesOf[i] = notesOf[i] || { name: 'TRACK ' + (i + 1), patch: {}, inserts: [], len: 16, notes: [], mode: 0 };
  const open = (/** @type {MicroGraph} */ graph) => { b = { t, graph, name: 'VOICE ' + (built.length + 1), op: null, patch: {}, inserts: [], len: 16, notes: [] }; built.push(b); };
  if (o.graph) { tool = 5; open(o.graph); }
  const compiled = (/** @type {Built} */ x) => x.entry || (x.entry = entry(x.graph, x.name, x.about));
  // the song the script reads back
  const song = () => ({ micro: built.map(compiled), bpm: 120, tracks: Array.from({ length: 16 }, (_, i) => { const n = track(i);
    return { name: n.name, mode: n.mode, inserts: n.inserts.map((/** @type {string} */ type) => ({ type, rack: 1 })), patch: n.patch, patterns: [{ len: n.len, notes: n.notes }] }; }) });
  /** @type {Record<string, (a: any) => unknown>} */
  const on = {
    'track.select': a => { t = a.t | 0; track(t); },
    'track.mode': a => { track(t).mode = a.v; },
    'track.rename': a => { track(a.t != null ? a.t | 0 : t).name = String(a.value); },
    'design.tool': a => { tool = a.value | 0; return tool === 5; },
    'design.new': () => { if (tool !== 5) return false; open(blank()); },
    'design.rename': a => { if (!b) return false; b.name = String(a.value).toUpperCase().slice(0, 24).trimEnd(); if (a.about != null) b.about = String(a.about).toUpperCase().slice(0, 160); },
    'design.use': a => {
      if (!b) return false;
      const e = compiled(b);
      if (e.error) { reason = e.error; return false; }
      if (a.live && (!e.wave || e.wave.code.length > MC().MAXLIVE)) { reason = 'Longer than a voice runs'; return false; }
      b.t = t; b.op = { live: a.live ? 1 : 0, a: 1, d: 400, s: 100, r: 300 }; },
    'op.select': () => {},
    'op.live': () => { if (!b || !b.op) return false; if (compiled(b).wave.code.length > MC().MAXLIVE) { reason = 'Longer than a voice runs'; return false; } b.op.live = 1; },
    'env.value': a => { if (!b || !b.op) return false; b.op[a.key] = +a.value; },
    'patch.value': a => { track(t).patch[a.key] = +a.value; },
    'insert.add': a => { track(a.t != null ? a.t | 0 : t).inserts.push(String(a.type)); },
    'insert.remove': a => { track(a.t != null ? a.t | 0 : t).inserts.splice(a.slot | 0, 1); },
    'pattern.length': a => { track(t).len = clamp(a.value | 0, 1, 256); },
    'note.add': a => { track(t).notes.push(...spl.notesOf(a.notes, track(t).mode === 3 ? [] : null).map((/** @type {any} */ n) => ({ n: n.n, s: n.s, l: n.l || 1, v: n.v || 100, ...(n.g ? { g: 1 } : {}), ...(n.a ? { a: 1 } : {}) }))); },
    // the patch
    'design.add': (/** @type {any} */ a) => { const g = b && b.graph, NTs = MC().NODES; if (!g) return false;
      if (!NTs[a.type] || a.type === 'IN' || a.type === 'OUT') { reason = 'No such node'; return false; }
      if (a.id != null && (!/^[A-Za-z0-9_.]{1,40}$/.test(String(a.id)) || nodeOf(g, a.id))) { reason = a.id + (nodeOf(g, a.id) ? ' exists' : ' is no name for a node'); return false; }
      add(g, NTs, a); },
    'design.model': a => { if (!b) return false; reason = window.S88RackNet.add(b.graph, a); return !reason; },
    'design.ride': a => { if (!b) return false; reason = P().ride(b.graph, a); return !reason; },
    'design.look': a => { if (!b) return false; addLook(b.graph, a); },
    'design.move': a => { const n = b && nodeOf(b.graph, a.id); if (!n) return false; n.x = clamp(a.x | 0, 0, 2000); n.y = clamp(a.y | 0, 0, 2000); },
    'design.removeNode': a => { if (!b || !nodeOf(b.graph, a.id)) return false; remove(b.graph, a.id); },
    'design.formula': a => { const n = b && nodeOf(b.graph, a.id); if (!n || n.type !== 'EXPR') return false; const bad = MC().formula(String(a.value)).error; if (bad) { reason = bad; return false; } /** @type {any} */ (n).f = String(a.value).trim().slice(0, 200); },
    'design.param': a => { const n = b && nodeOf(b.graph, a.id); if (!b || !n || !MC().NODES[n.type].params.some((/** @type {any} */ q) => q[0] === a.name)) { reason = n ? n.type + ' has no ' + a.name : 'No node ' + a.id; return false; } param(b.graph, MC().NODES, a); },
    'design.wire': a => { const NTs = MC().NODES, f = b && nodeOf(b.graph, a.from), to = b && nodeOf(b.graph, a.to);
      if (!b || !f || !to || f === to && !a.cord || !NTs[f.type].outs[a.out] || !NTs[to.type].ins[a.in]) { reason = 'No such jack'; return false; } wire(b.graph, NTs, a); },
    'design.whole': a => { if (!b || !W().get(a.id)) { reason = 'There is no whole instrument called ' + a.id; return false; } whole.set(b, { id: String(a.id), fx: Array.isArray(a.fx) ? a.fx.map(String) : [] }); },
    'design.juice': a => { if (!b) return false; /** @type {any} */ (b.graph).juice = juiceOf({ juice: a.amount }); },
    'design.matrix': () => { if (!b) return false; X().start(b.graph); },
    'design.side': a => !!b && X().side(b.graph, a), 'design.slider': a => { reason = 'No such slider'; return !!b && X().slider(b.graph, a); }, 'design.link': a => !!b && X().link(b.graph, a),
    'design.case': a => { if (!b) return false; K().start(b.graph, a); }, 'design.place': a => !!b && K().place(b.graph, a), 'design.own': a => { if (!b) return false; reason = K().keep(b.graph, String(a.value)); return !reason; },
    'design.cube': a => { if (!b) return false; reason = 'A cube has eight corners, of nodes that are here'; return C8().read(b.graph, a.value); },
    'design.dial': a => { if (!b) return false; const q = K().setDial(b.graph, a); if (q !== true) reason = String(q); return q === true; },
    'design.unwire': a => { if (!b || !nodeOf(b.graph, a.to)) return false; unwire(b.graph, MC().NODES, a); },
    'design.knob': a => { if (!b) return false; const k = (b.graph.knobs || KNOBS).slice(0, 4); k[clamp(a.k | 0, 0, 3)] = String(a.value).toUpperCase().slice(0, 10); b.graph.knobs = k; },
    'design.setting': a => { if (!b) return false; const d = (b.graph.defaults || [0, 50, 50, 50]).slice(0, 4); d[clamp(a.k | 0, 0, 3)] = clamp(Math.round(a.value), 0, 100); b.graph.defaults = d; },
    'design.control': a => { if (!b) return false; /** @type {any} */ const c = b.graph.controls = b.graph.controls || {}; c[a.k] = { label: a.label, group: a.group || '', scale: a.scale || 'linear', low: a.low ?? 0, high: a.high ?? 100, unit: a.unit || '', tip: a.tip || '', order: c[a.k]?.order ?? Object.keys(c).length }; },
  };
  const result = await spl.run(src, { song, here: () => ({ track: t }), steps: spl.MAX_STEPS_LIVE, lib: o.lib,
    has: () => true, check: () => [], whyNot: () => reason,
    exec: (/** @type {string} */ id, /** @type {any} */ a) => { reason = '';
      if (!on[id]) { other.push(id); return true; }
      if (b && /^design\./.test(id) && id !== 'design.use') delete b.entry;
      return on[id](a) !== false; } });
  for (const x of built) { const n = track(x.t); Object.assign(x, { patch: n.patch, inserts: n.inserts, len: n.len, notes: n.notes, trackName: n.name, mode: n.mode }); const id = whole.get(x), no = id ? W().wrap(x, id.id, id.fx) : ''; if (no) return { ok: false, error: no, line: 0, out: [], built: [], other, song }; if (id) delete x.entry; K().fix(x.graph); compiled(x); }
  return { ok: result.ok, error: result.error || '', line: result.line || 0, out: result.out || [], built, other, song };
};
/** a module of the catalogue (ui/spl/racks.json: { lib, fn, title, args }) made on graph G by its own SPL function: a new
 * graph with it, on ROW, its name numbered when the rack has one @param {MicroGraph} g @param {any} def @param {number} row @param {(name: string) => any} lib */
const addModule = async (g, def, row, lib) => {
  if (def.heavy && FX().heavy(g) >= FX().MOST) return { ok: false, error: FX().FULL + '.' }; // (os/core/rack-fx.js)
  const have = new Set(g.nodes.map(n => n.mod)), base = def.title.replace(/^(CABINET|MATRIX|EURO|WEST(?= \d{3} ))\s+/, '').slice(0, 16); let name = base;
  for (let k = 2; have.has(name); ++k) name = base.slice(0, 16 - String(k).length - 1) + ' ' + k;
  const g2 = clone(g), style = (/^(west|cabinet)/.exec(def.lib) || ['east'])[0], want = '[' + (def.args || []).join(', ') + ']';
  const r = await run('use ' + JSON.stringify(def.lib) + '\nlet r = {name: "", x: 200, row: ' + (row | 0) + ', style: ' + JSON.stringify(style) + ', role: "", keys: "in", out: "out"}\nlet a = ' + want + '\n' +
    def.fn + '(r, ' + JSON.stringify(name) + (def.args || []).map((/** @type {any} */ _, /** @type {number} */ i) => ', a[' + i + ']').join('') + ')\n', { lib: (/** @type {string} */ q) => (def.src && q === def.lib ? def.src : lib(q)), graph: g2 });
  if (r.ok && def.src && g2.case) K().keep(r.built[0].graph, def.src);
  return r.ok ? { ok: true, graph: r.built[0].graph, name, inserts: r.built[0].inserts } : { ok: false, error: r.error };
};

// ======================================================================= in the song
/** AUX OUT K (0 to 3) of the rack on track T sent TO a bus (1..; the number after the last makes one), or 0, its main output:
 * one undo step's ops (docs/RACKS.md, Other outputs) @param {Song} song @param {number} t @param {number} k @param {number} to @returns {Op[]} */
const auxOps = (song, t, k, to) => {
  const O = window.S88Ops, m = window.S88, gs = song.buses || [], out = [0, 1, 2, 3].map(i => i === k ? to : (song.tracks[t].auxOut || [])[i] || 0);
  return [...(to === gs.length + 1 && to <= m.MAX_BUSES ? [O.set(['buses'], gs.concat([m.newBus(gs.length)]))] : []), O.set(['tracks', t, 'auxOut'], out)];
};
/** Losing a module, wiring its input or releasing its last target retires an instrument's knob.
 * @param {any} graph @returns {any} */
function retire(graph) {
  if (!graph.instrument) return graph;
  const moves = (graph.moves || []).filter((/** @type {any} */ m) =>
    P().movable(graph, m.node, m.param).ok);
  const live = new Set(moves.map((/** @type {any} */ m) => m.slot));
  const slots = graph.instrument.slots.filter((/** @type {any} */ s) => live.has(s.slot));
  const next = { ...graph, moves };
  if (slots.length) next.instrument = { ...graph.instrument, slots };
  else delete next.instrument;
  return next;
}
/** Give a voice its own table reference. Only the design owns the display name.
 * @param {any} song @param {any} entry @param {Op[]} ops @param {any} [old] */
function install(song, entry, ops, old) {
  const i = old?.design ?? song.micro?.length ?? 0;
  const k = old?.table ?? song.tables?.length ?? 0;
  if (i >= 64 || k >= 64) return '';
  const other = (song.tables || []).filter((/** @type {any} */ _, /** @type {number} */ j) =>
    j !== k);
  const taken = new Set(D().romTables().concat(other).map((/** @type {any} */ x) => x.name));
  // (the same instrument put back keeps its reference; another one in its place brings its own name)
  const same = old && entry.graph.instrument && song.micro[i].name === entry.name;
  const base = same ? song.tables[k].name : entry.name;
  let name = base;
  for (let n = 2; taken.has(name); ++n) name = base.slice(0, 20) + ' ' + n;
  const table = { name, frames: print(entry) || [], design: i };
  const O = window.S88Ops;
  /** @param {string} key @param {number} index @param {any} value */
  function put(key, index, value) {
    if (!song[key]) return O.set([key], [value]);
    return old ? O.set([key, index], value) : O.insert([key], index, value);
  }
  ops.push(put('micro', i, entry), put('tables', k, table));
  return name;
}
// Cells belong to the destination strip. Reuse the rack's places on a
// reload so its existing joins survive. A preset cannot claim another
// effect's cell (or its routing) by bringing a cell from the source track.
/** @param {{ inserts?: Insert[] }} tr @param {Insert[]} own */
const rackInserts = (tr, own) => {
  const active = (tr.inserts || []).filter(q => q && q.type !== 'OFF');
  const old = active.filter(q => q.rack === 1);
  const reload = old.length === own.length && old.every((q, i) => q.type === own[i]?.type);
  return own.map((q, i) => {
    const x = { ...q };
    delete x.cell;
    if (reload && old[i]?.cell != null) x.cell = old[i]?.cell;
    return x;
  }).concat(active.filter(q => q.rack !== 1));
};
// For reuse, exclude just the patch being replaced. For collection the
// preview already contains the new patch. Room hosts can hold nested voices.
/** @param {Song} song @param {{table:number, design:number}} old @param {number} [replacing] */
function referenced(song, old, replacing) {
  const table = song.tables?.[old.table];
  if (!table || song.tables?.some((x,i) => i !== old.table && x.design === old.design)) return true;
  const name = table.name, design = song.micro?.[old.design]?.name;
  /** @param {unknown} value @returns {boolean} */
  function uses(value) {
    if (!value || typeof value !== 'object') return false;
    if ('table' in value && value.table === name) return true;
    if ('design' in value && (value.design === old.design ||
        typeof value.design === 'string' && value.design.toUpperCase() === design)) return true;
    if ('net' in value && typeof value.net === 'string' && value.net.includes('"design"')) {
      try { if (uses(JSON.parse(value.net))) return true; }
      catch { return true; }
    }
    if ('type' in value && value.type === 'USER' && 'prog' in value && value.prog === old.design) return true;
    return Object.values(value).some(uses);
  }
  return song.tracks.some((tr,i) => uses(i === replacing ? { ...tr, patch:null } : tr)) ||
    uses(song.buses) || uses(song.mix) || uses(song.tapeTable) ||
    !!song.micro?.some((program,i) => i !== old.design && uses(program.graph));
}

/** what puts a built rack on track T of SONG: its design, its set, operator A playing it LIVE, its inserts, and its
 * notes when KEEP is off. One undo step's ops @param {Song} song @param {number} t @param {Built} x @param {{ notes?: boolean, effects?: Insert[] }} [o] @returns {Op[]} */
const mountOps = (song, t, x, o = {}) => {
  const O = window.S88Ops, S = /** @type {any} */ (song), tr = S.tracks[t];
  const ops = /** @type {Op[]} */ ([]);
  const old = rackAt(song,t), alone = old && !referenced(song,old,t);
  // (an instrument that is one voice has it written on it: another program of it may be several, rack.program)
  if (x.mode === 1 && x.entry && x.entry.graph && W().list(x.entry.graph).length) { const e = clone(x.entry); for (const q of W().list(e.graph)) q.node.mono = 1; x = { ...x, entry: e, graph: e.graph }; }
  const name = install(song, x.entry, ops, alone ? old : null);
  if (!name) return [];
  const e = /** @type {MicroProg} */ (x.entry);
  const patch = D().initPatch(), op = patch.ops[0];
  Object.assign(op, { type: 'TABLE', table: name, live: x.op && x.op.live ? 1 : 0, morph: D().newMorph() });
  if (MC().readsShape(e.graph)) op.pos = Math.round((e.defaults[0] || 0) * 127 / 100);
  op.env = Object.assign({}, op.env, x.op ? { a: x.op.a, d: x.op.d, s: x.op.s, r: x.op.r } : {});
  // (a rack has its own filters: the track's, which bends a wave as loud as a rack's, stays off until it is asked for)
  Object.assign(patch, { name, filter: 0 }, x.patch); follow(patch, op, null, x.graph);
  ops.push(O.replaceSound(['tracks', t, 'patch'], patch));
  if (tr.host) ops.push(O.set(['tracks', t, 'host'], null)); // (a studio that was its instrument: os/core/hosts.js)
  // (a script that says MONO makes the track so; one with circuits of its own to keep says which, and a POLY one makes it that)
  const says = x.mode === 1 ? 1 : x.patch && x.patch.voices ? 0 : null;
  if (says != null ? tr.mode !== says : tr.mode !== 0 && tr.mode !== 1 && tr.mode !== 2) ops.push(O.set(['tracks', t, 'mode'], says || 0));
  // (the room and the repeats a cabinet brings, marked as its own; the track's other effects stay after them)
  const list = rackInserts(tr, o.effects ?? x.inserts.map(type => M().insert({ type, rack: 1 })));
  if (JSON.stringify(list) !== JSON.stringify(tr.inserts || [])) {
    if (list.length <= 15) {
      const grid = M().gridOf(tr, list);
      ops.push(O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins));
    } else ops.push(O.set(['tracks', t, 'inserts'], list));
  }
  // (one with no springs and no repeats of its own stands in a little of the song's room)
  if (!list.length && !W().list(x.graph).some((/** @type {any} */ q) => q.node.fx) && (tr.sends || []).every((/** @type {number} */ v) => !v) && (song.buses || []).length) ops.push(O.set(['tracks', t, 'sends', Math.max(0, window.S88App.busHolding(song, 'space'))], ROOM));
  if (o.notes && tr.patterns && tr.patterns[0]) ops.push(O.set(['tracks', t, 'patterns', 0, 'len'], x.len), O.set(['tracks', t, 'patterns', 0, 'notes'], clone(x.notes)));
  return ops;
};
/** the patch made to follow what graph G asks of it (S88RackPasses.wants), and no longer what WAS did: its operator's point
 * as KNOBs 1 to 3, and how the key is played on the twelve @param {any} patch @param {any} op @param {any} was @param {any} g */
const follow = (patch, op, was, g) => {
  const a = P().wants(was), b = P().wants(g), dst = (/** @type {any} */ r) => 'RACK ' + (r.slot + 1), src = (/** @type {any} */ r) => M().MOD_SRCS.indexOf(r.src); if (!was && g && g.moves && g.moves.length) patch.rack = P().stand(g, patch.rack); if (JSON.stringify(a) === JSON.stringify(b)) return false;
  if (b.cube) { patch.rackCube = 1; if (!a.cube) for (const [i, k] of ['pos', 'posY', 'posZ'].entries()) if (g.cube) op[k] = (g.cube.at || [0, 0, 0])[i];
    if (!a.cube && g.cube && g.cube.path) { patch.paths = [C8().path(g.cube.path.corners, M()._internal.SYNC_BEATS.indexOf(g.cube.path.beats))].concat(patch.paths || []).slice(0, 4); op.drive = 1; } } else if (a.cube) patch.rackCube = 0;
  const mod = [], connected = new Set();
  for (const route of patch.mod || []) {
    if (!route?.amt) continue;
    const old = a.routes.find((/** @type {any} */ q) =>
      route.src === src(q) && route.dst === dst(q));
    if (!old) { mod.push(route); continue; }
    const live = b.routes.find((/** @type {any} */ q) => q.src === old.src);
    if (!live) continue;
    connected.add(live.src);
    mod.push({ ...route, dst: dst(live) });
  }
  for (const r of b.routes) if (!connected.has(r.src)) {
    mod.push(M().route({ src: src(r), dst: dst(r), amt: 100 }));
  }
  while (mod.length < 6) mod.push(M().route({})); // (six at least, as every sound has)
  patch.mod = mod;
  if (b.routes.length) { const rack = Array.from({ length: 12 }, (_, i) => (patch.rack || [])[i] ?? 50); for (const r of b.routes) rack[r.slot] = 0; patch.rack = rack; }
  return true;
};
/** what sets track T to a design a script puts on operator K: the twelve and the point where its graph has them, as mountOps does; nothing
 * when it plays that design already @param {Song} song @param {number} t @param {number} k @param {number} prog */
const useOps = (song, t, k, prog) => {
  const O = window.S88Ops, S = /** @type {any} */ (song), g = S.micro[prog] && S.micro[prog].graph, at = rackAt(song, t); if (!g || (at && at.design === prog)) return [];
  const was = S.tracks[t].patch, patch = clone(was), op = patch.ops[k]; follow(patch, op, null, g);
  return [...['rack', 'rackCube', 'mod', 'paths'].map(f => [patch, was, f, ['tracks', t, 'patch', f]]), ...['pos', 'posY', 'posZ', 'drive'].map(f => [op, was.ops[k], f, ['tracks', t, 'patch', 'ops', k, f]])]
    .filter(([a, b, f]) => a[f] !== undefined && JSON.stringify(a[f]) !== JSON.stringify(b[f])).map(([a, , f, path]) => O.set(/** @type {any} */ (path), a[f]));
};
/** the rack track T plays: { design, table, op }, or null @param {Song} song @param {number} t */
const rackAt = (song, t) => {
  const S = /** @type {any} */ (song), tr = S && S.tracks && S.tracks[t]; if (!tr || !tr.patch) return null;
  for (let k = 0; k < (tr.patch.ops || []).length; ++k) { const o = tr.patch.ops[k]; if (!o || o.type !== 'TABLE') continue;
    const table = (S.tables || []).findIndex((/** @type {any} */ q) => q.name === o.table), design = table >= 0 ? S.tables[table].design : -1, p = design != null && design >= 0 && (S.micro || [])[design];
    if (p && p.tool === 'VOICE' && p.graph && p.graph.nodes.some((/** @type {any} */ n) => n.mod)) return { design, table, op: k }; }
  return null;
};
/** what writes an edited patch back: the design compiled (at the same loudness for a knob), and its set printed again
 * @param {Song} song @param {{ design: number, table: number }} at @param {MicroGraph} g @param {{ gain?: boolean, quick?: boolean }} [o] */
const editOps = (song, at, g, o = {}) => {
  g = retire(g);
  const O = window.S88Ops, S = /** @type {any} */ (song), p = S.micro[at.design], e = entry(g, p.name, p.about, o.gain ? p.gain : undefined), ops = /** @type {Op[]} */ ([]);
  if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops };
  if (e.wave.code.length > MC().MAXLIVE) return { error: 'Longer than a voice runs: ' + e.wave.code.length + ' of ' + MC().MAXLIVE + ' instructions', ops };
  ops.push(O.set(['micro', at.design], e));
  if (JSON.stringify(P().wants(p.graph)) !== JSON.stringify(P().wants(g))) S.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => { const x = rackAt(song, t); if (!x || x.design !== at.design) return; const patch = clone(tr.patch); if (follow(patch, patch.ops[x.op], p.graph, g)) ops.push(O.set(['tracks', t, 'patch'], patch)); });
  if (!o.quick) { const f = print(e); if (f) ops.push(O.set(['tables', at.table, 'frames'], f)); }
  return { error: '', ops, entry: e };
};

window.S88Racks = { referenced, install, retire, follow, auxOps, JUICE, juiceOf, rackOf, dial,
  lookParse, lookOf, namedPairs, faceNames, newId, add, addLook, remove, param,
  wire, unwire, removeModule, moveModule, blank, entry, print, run, addModule,
  mountOps, rackInserts, useOps, rackAt, editOps, setSpl,
  named, moduleIn, wayOf, setIn, along, hear, why, cordOf, sameJack, clash, cablesAt, takes, grab, plug };
})();
