// STELLATE 88 core: THE RACKS (docs/RACKS.md; docs/STELLATE88.md 49.1, 49.12), with no screen and no commands. A rack is a
// voice design's patch (S88Micro's graph) whose nodes say which module they belong to and which of their sockets and
// settings are on its faceplate. Here: the patch read as modules, jacks, knobs and cables; its edits, one for each way a
// patch changes; its compiled entry for the song; and a rack's script (ui/spl/racks) run on a song of its own, so
// a cabinet of hundreds of nodes is built, compiled once and given whole. DESIGN's commands (os/app/design.js) and the
// Studio's rack page (ui/rack-studio.js) both use it, so the two never read a rack two ways.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const MC = () => window.S88Micro, D = () => window.S88D, M = () => window.S88, C8 = () => window.S88RackCube;
/** @returns {S88RackMatrixTypedApi} */ const X = () => Reflect.get(root, 'S88RackMatrix');
/** @returns {S88RackCaseTypedApi} */ const K = () => Reflect.get(root, 'S88RackCase');
/** @returns {S88RackPassesTypedApi} */ const P = () => Reflect.get(root, 'S88RackPasses');
/** @returns {S88RackFxTypedApi | undefined} */ const FX = () => Reflect.get(root, 'S88RackFx');
/** @returns {S88WholesTypedApi | undefined} */ const W = () => Reflect.get(root, 'S88Wholes');
/** @returns {S88RackNetTypedApi | undefined} */ const N = () => Reflect.get(root, 'S88RackNet');
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @typedef {Record<string, MicroNodeType>} Types */

/** @type {(g: MicroGraph | null | undefined, NTs?: Types, voice?: boolean) => { modules: RackModuleExt[], cables: RackCableExt[] }} */
const rackOf = (g, NTs = MC().NODES, voice = true) => {
  /** @type {RackModuleExt[]} */ const modules = [];
  /** @type {RackCableExt[]} */ const cables = [];
  if (!g) return { modules, cables };
  /** @type {Map<string, RackModuleExt>} */ const at = new Map();
  const by = new Map(g.nodes.map(n => [n.id, n]));
  const up = (/** @type {unknown} */ x) => String(x).toUpperCase();
  const nameOf = (/** @type {MicroNode} */ n) => n.mod || (n.type === 'IN' ? (voice ? 'KEYS' : 'IN') : n.type === 'OUT' ? 'OUT' : up(n.id));
  const modOf = (/** @type {MicroNode} */ n) => { const nm = nameOf(n); let m = modules.find(x => x.name === nm); if (!m) { m = { name: nm, nodes: [], jacks: [], knobs: [] }; modules.push(m); } at.set(n.id, m); return m; };
  /** a module's jack for a node's socket: the one there, or made (named as the socket, or as the faceplate names it) */
  const jack = (/** @type {MicroNode} */ n, /** @type {'in' | 'out'} */ dir, /** @type {number} */ port, as = '') => {
    const m = at.get(n.id) || modOf(n), have = m.jacks.find(j => j.node === n.id && j.dir === dir && j.port === port); if (have) return have;
    const T = NTs[n.type], q = T ? (dir === 'in' ? T.ins : T.outs)[port] : undefined;
    let name = as || (voice && n.type === 'IN' && port === 0 ? 'PHASE' : up(q ? q[0] : port)), k = 1;
    const base = name; while (m.jacks.some(j => j.name === name && j.dir === dir)) name = base + ' ' + (++k);
    /** @type {RackJackT} */ const j = { name, dir, node: n.id, port, kind: String(q ? q[1] : 'a'), wired: false }; m.jacks.push(j); return j;
  };
  const fxApi = FX(), wh = W();
  for (const n of g.nodes) {
    const T = NTs[n.type]; if (!T) continue;
    const m = modOf(n), own = !n.mod, fx = fxApi && fxApi.dials(g, n);
    // (an effect: its panel's sections, its dials and where its knobs start are its description's)
    if (fxApi && n.type === 'MODEL' && fxApi.isFx(n.unit)) m.fx = n;
    m.nodes.push(n.id); if (n.face && !m.face) m.face = n.face; if (n.row && m.row == null) m.row = n.row;
    T.ins.forEach((q, i) => { const as = n.jin && n.jin[String(q[0])]; if (as || own) jack(n, 'in', i, as || ''); });
    T.outs.forEach((q, i) => { const as = n.jout && n.jout[String(q[0])]; if (as || (own && !(voice && n.type === 'IN' && i > 0))) jack(n, 'out', i, as || ''); });
    for (const q of T.params || []) {
      const pName = String(q[0]), as = n.knobs && n.knobs[pName];
      if (as || (own && n.type !== 'IN' && n.type !== 'OUT')) {
        const fxDial = fx?.[pName], nodeDial = n.dial?.[pName];
        m.knobs.push({
          name: as || up(pName), node: n.id, param: pName,
          value: n.p && n.p[pName] != null ? +n.p[pName] : +q[1],
          min: +q[2], max: +q[3], def: fxDial && fxDial.def != null ? +fxDial.def : +q[1],
          ...(fxDial || nodeDial ? { dial: { ...fxDial, ...nodeDial } } : {}),
        });
      }
    }
    if (n.inner && wh) m.knobs.push(...wh.knobs(n)); // (a whole instrument's: the knobs of the parts it is built of)
  }
  for (const w of g.wires) {
    const a = by.get(w.from), b = by.get(w.to), ta = a && NTs[a.type], tb = b && NTs[b.type];
    if (!a || !b || !ta || !tb) continue;
    const oi = typeof w.out === 'number' ? w.out : ta.outs.findIndex(q => q[0] === w.out), ii = typeof w.in === 'number' ? w.in : tb.ins.findIndex(q => q[0] === w.in);
    const outSpec = ta.outs[oi], inSpec = tb.ins[ii];
    if (oi < 0 || ii < 0 || !outSpec || !inSpec) continue;
    const ma = at.get(a.id), mb = at.get(b.id); if (!ma || !mb) continue;
    if (ma === mb && !w.cord && !(a.type === 'MODEL OUT' && b.type === 'MODEL IN')) { const j = mb.jacks.find(x => x.node === b.id && x.dir === 'in' && x.port === ii); if (j) j.wired = true; continue; } // (a cable inside the module: behind the faceplate; one from a model to itself is a cord on it, and so is one a hand put there)
    // (between two modules' nodes neither of whose faceplates names that socket: behind the panels, as the 962 reads its
    // 960 or a 921B its driver's DRIFT, so not a jack and not a cable)
    if (a.mod && b.mod && !(a.jout && a.jout[String(outSpec[0])]) && !(b.jin && b.jin[String(inSpec[0])])) continue;
    const from = jack(a, 'out', oi), to = jack(b, 'in', ii); from.wired = to.wired = true;
    cables.push({ from, to, a: ma.name, b: mb.name, kind: from.kind });
  }
  const o = modules.findIndex(m => m.name === 'OUT' && m.nodes.some(id => (by.get(id) || { type: '' }).type === 'OUT'));
  if (o >= 0) { const [outMod] = modules.splice(o, 1); if (outMod) modules.push(outMod); } // (OUT at the end of the rails)
  return { modules, cables };
};
// THE RACKS' colourways (49.12): a look a rack wears, as its SPL declared it (racks.spl's style: design.look), each
// one of LOOK_KEYS (METAL what a panel is made of: brushed, satin or wrinkle; CASE the colour of the case it stands in; PAINT own: each module has
// its own plate); a colour as #rgb or #rrggbb, KNOB silver (a silver cap on a black skirt, a chicken-head
// pointer for a switch), caps (a coloured cap by the knob's job) or plain, JACK ring (quarter-inch, silver) or banana
// (coloured by the signal: CV, PULSE, small black AUDIO)
const LOOK_KEYS = ['metal', 'case', 'paint', 'plate', 'ink', 'head', 'rail', 'knob', 'skirt', 'cap', 'pointer', 'jack', 'ring', 'out', 'outInk', 'pitch', 'timbre', 'time', 'level', 'cv', 'pulse', 'audio'];
/** @type {(spec: unknown) => Record<string, string>} */
const lookParse = spec => {
  /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) {
    if (!LOOK_KEYS.includes(k) || !v) continue;
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) || /^[a-z]{1,8}$/.test(v)) o[k] = v.toLowerCase();
  }
  return o;
};
// (a rack that declares none: its style's first look, as racks.spl declares it)
/** @type {Record<string, Record<string, string>>} */
const LOOK_BASE = {
  cabinet: { name: 'BLACK', style: 'cabinet', metal: 'satin', plate: '#17181b', ink: '#f1f1ea', rail: '#0c0c0d', case: '#5e3b24', skirt: '#17181b', cap: '#f1f1ee' },
  east: { name: 'BLACK', style: 'east', metal: 'wrinkle', plate: '#24272b', ink: '#f0e8d2', rail: '#0c0c0d', case: '#2a2c31', skirt: '#17181b', cap: '#e8dcc0' },
  west: { name: 'ALUMINIUM', style: 'west', metal: 'brushed', plate: '#dcdee1', ink: '#17489c', rail: '#0c0c0d', case: '#9a673c', skirt: '#17181b', cap: '#f1f1ee' },
};
/** the look a rack wears for a module's STYLE: the one picked (g.look) if it is of that style, else the style's first
 * @type {(g: MicroGraph | null | undefined, style?: string) => Record<string, string>} */
const lookOf = (g, style) => {
  const ls = (g && g.looks) || [], st = style || (ls[0] && ls[0].style) || '';
  const mine = ls.filter(l => !st || l.style === st), pick = mine.find(l => l.name === (g && g.look)) || mine[0];
  return pick || LOOK_BASE[st] || { name: '', style: st };
};

// ======================================================================= a knob in its own units
// A node's setting has the node's reach (a sum's is anything at all); a faceplate's knob has the module's: seconds from a
// millisecond to ten, a filter's cutoff in harmonics of the key, a sequencer's stage in semitones. What the knob is
// follows from its name on the panel and the setting under it. SCALE: what is shown is the number times it. KIND: a
// knob; a slider where the eye compares (stages, bands, a mixer's levels, an envelope's times); a switch of two; a
// choice of a few named places. The reach is widened to hold a number the patch already has.
/** @param {RackKnobExt} k @param {string} type @param {string} [moduleName] @returns {RackDial} */
const dial = (k, type, moduleName = '') => {
  const n = k.name, v = k.value, M0 = moduleName, seq = /^(960|245|246|208 SEQ)/.test(M0);
  /** @param {Partial<RackDial>} o @returns {RackDial} */
  const as = o => {
    /** @type {RackDial} */
    const d = { kind: 'knob', min: 0, max: 1, step: 0.01, scale: 1, curve: 'lin', unit: '', ...o }, s = v * d.scale;
    if (d.kind === 'knob' || d.kind === 'slider') { if (s > d.max) d.max = Math.ceil(s); if (s < d.min) d.min = d.curve === 'log' ? s : Math.floor(s); }
    return d;
  };
  const own = k.dial && k.dial.high != null ? K().dial(k.dial) : X().dial(n, type, M0); if (own) return as(own);
  const secs = (/** @type {number} */ scale) => as({ kind: 'slider', min: 1, max: 10000, step: 1, scale, curve: 'log', unit: 'ms' });
  const pct = (/** @type {Partial<RackDial>} */ o = {}) => as({ max: 100, step: 1, scale: 100, unit: '%', ...o });
  if (type === 'MODEL') { const names = window.S88NetUnits.library.map(q => q.name); return as({ kind: 'choice', max: names.length - 1, step: 1, names }); }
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
/** @param {unknown} spec @returns {[string, string][]} */
const namedPairs = spec => (spec && typeof spec === 'object' ? Object.entries(spec).map(([k, v]) => [k, String(v ?? '').trim()])
  : String(spec || '').split(',').map(p => { const [k, v] = p.split('='); return [(k || '').trim(), (v || '').trim()]; }));
// a node's sockets or settings named on its module's faceplate (those the node has; a name 10 long)
const faceNames = (/** @type {unknown} */ spec, /** @type {string[]} */ have) => {
  /** @type {Record<string, string>} */ const o = {};
  for (const [k, v] of namedPairs(spec)) { if (k && have.includes(k)) o[k] = String(v || k).toUpperCase().slice(0, 10); }
  return Object.keys(o).length ? o : null;
};
const nodeOf = (/** @type {MicroGraph} */ g, /** @type {unknown} */ id) => { const wh = W(); return wh ? wh.nodeOf(g, id) : g.nodes.find(n => n.id === id) || null; };
const newId = (/** @type {MicroGraph} */ g, /** @type {string} */ type) => { const base = type.toLowerCase().replace(/[^a-z]/g, '') || 'n'; let k = 1; while (g.nodes.some(n => n.id === base + k)) ++k; return base + k; };
/** a node added, with its module, jacks and knobs when a module's function made it (design.add's arguments) @param {MicroGraph} g @param {Types} NTs @param {object} a @returns {MicroNode} */
const add = (g, NTs, a) => {
  const type = String(Reflect.get(a, 'type') || ''), rawId = Reflect.get(a, 'id');
  const id = rawId != null ? String(rawId) : newId(g, type), T = NTs[type];
  const ax = Reflect.get(a, 'x'), ay = Reflect.get(a, 'y');
  /** @type {MicroNode} */
  const n = Object.assign({ id, type, x: ax != null ? Number(ax) : 200 + (g.nodes.length % 5) * 20, y: ay != null ? Number(ay) : 60 + (g.nodes.length % 7) * 30, p: {} }, type === 'EXPR' ? { f: 'A' } : {});
  const amod = Reflect.get(a, 'mod'), aface = Reflect.get(a, 'face'), arow = Number(Reflect.get(a, 'row')) | 0;
  if (amod) n.mod = String(amod).toUpperCase().slice(0, 16);
  if (aface && /^[a-z]{0,8}(:[a-z]{1,8})?$/.test(String(aface))) n.face = String(aface);
  if (arow > 0) n.row = Math.min(32, arow); // (the cabinet's row its module is on, after the first: racks.spl's row)
  if (T) {
    const ji = faceNames(Reflect.get(a, 'ins'), T.ins.map(q => String(q[0]))), jo = faceNames(Reflect.get(a, 'outs'), T.outs.map(q => String(q[0]))), kn = faceNames(Reflect.get(a, 'knobs'), (T.params || []).map(q => String(q[0])));
    if (ji) n.jin = ji; if (jo) n.jout = jo; if (kn) n.knobs = kn;
  }
  const aunit = Reflect.get(a, 'unit'), aport = Reflect.get(a, 'port'), acfg = Reflect.get(a, 'config');
  if (aunit) n.unit = String(aunit).slice(0, 40);
  if (aport) n.port = String(aport).slice(0, 24);
  if (acfg && typeof acfg === 'object') n.config = clone(acfg); // (a model's: os/core/rack-net.js)
  g.nodes.push(n); return n;
};
/** @param {MicroGraph} g @param {object} a */
const addLook = (g, a) => {
  const look = lookParse(Reflect.get(a, 'value')), name = String(Reflect.get(a, 'name')).toUpperCase();
  g.looks = (g.looks || []).filter(l => l.name !== name).concat([Object.assign(look, { name, style: String(Reflect.get(a, 'style')) })]).slice(-8);
  if (Reflect.get(a, 'wear')) g.look = name;
};
/** @param {MicroGraph} g @param {unknown} id */
const remove = (g, id) => { g.nodes = g.nodes.filter(n => n.id !== id); g.wires = g.wires.filter(w => w.from !== id && w.to !== id); };
/** @param {MicroGraph} g @param {Types} NTs @param {object} a */
const param = (g, NTs, a) => {
  const id = Reflect.get(a, 'id'), name = String(Reflect.get(a, 'name') || ''), val = Number(Reflect.get(a, 'value'));
  const n = nodeOf(g, id), T = n ? NTs[n.type] : undefined, q = T?.params.find(x => x[0] === name); if (!n || !q) return;
  n.p = { ...n.p, [name]: n.slider ? clamp(Math.round(val), n.slider[1], n.slider[2]) : clamp(val, q[2], q[3]) };
};
/** a cable into a socket, in place of what was there; with ADD, beside it, and the two are added (micro.js, summed). A joint takes several. What another
 * jack gives OUT by itself (NORMAL) is no cable, and stays until that jack is patched elsewhere @param {MicroGraph} g @param {Types} NTs @param {object} a */
const wire = (g, NTs, a) => {
  const aTo = String(Reflect.get(a, 'to') || ''), aFrom = String(Reflect.get(a, 'from') || '');
  const aIn = Number(Reflect.get(a, 'in')), aOut = Number(Reflect.get(a, 'out'));
  const t = nodeOf(g, aTo), f = nodeOf(g, aFrom); if (!t || !f) return;
  const inSlot = NTs[t.type]?.ins[aIn], outSlot = NTs[f.type]?.outs[aOut]; if (!inSlot || !outSlot) return;
  const inName = inSlot[0], outName = outSlot[0], aAdd = Reflect.get(a, 'add'), aCord = Reflect.get(a, 'cord'), aNorm = Reflect.get(a, 'normal');
  const other = (/** @type {MicroWire} */ w) => !!w.normal && t.type === 'OUT' && !(w.from === aFrom && (w.out === aOut || w.out === outName));
  g.wires = g.wires.filter(w => !(w.to === aTo && (w.in === aIn || w.in === inName) && !other(w) && (aAdd ? w.from === aFrom && (w.out === aOut || w.out === outName) : t.type !== 'JOINT IN' || w.from === aFrom)));
  g.wires.push({ from: aFrom, out: outName, to: aTo, in: inName, ...(aCord ? { cord: 1 } : {}), ...(aNorm ? { normal: 1 } : {}) });
};
/** @param {MicroGraph} g @param {Types} NTs @param {object} a */
const unwire = (g, NTs, a) => {
  const aTo = Reflect.get(a, 'to'), aIn = Number(Reflect.get(a, 'in')), aFrom = Reflect.get(a, 'from'), aOut = Reflect.get(a, 'out');
  const t = nodeOf(g, aTo), nm = t ? (NTs[t.type]?.ins[aIn] || [])[0] : '';
  g.wires = g.wires.filter(w => {
    const f = nodeOf(g, w.from), outNm = aOut != null && f ? NTs[f.type]?.outs[Number(aOut)]?.[0] : undefined;
    return !(w.to === aTo && (w.in === aIn || w.in === nm) && (aFrom == null || w.from === aFrom) && (aOut == null || w.out === aOut || w.out === outNm));
  });
};
/** a module and every cable of it out of the rack @param {MicroGraph} g @param {string} name */
const removeModule = (g, name) => {
  const ids = new Set(g.nodes.filter(n => n.mod === name).map(n => n.id));
  g.nodes = g.nodes.filter(n => !ids.has(n.id));
  g.wires = g.wires.filter(w => !ids.has(w.from) && !ids.has(w.to));
  X().prune(g); K().prune(g);
  if (g.cube) C8().read(g, { corners: g.cube.corners, ...(g.cube.cords ? { cords: g.cube.cords.map(l => l.filter(w => !ids.has(w.from) && !ids.has(w.to))) } : {}) });
  return ids.size > 0;
};
/** a module set down on ROW (0 the top) before the module BEFORE, or at the row's end @param {MicroGraph} g @param {string} name @param {number} row @param {string} [before] */
const moveModule = (g, name, row, before) => {
  const mine = g.nodes.filter(n => n.mod === name); if (!mine.length || before === name) return false;
  for (const n of mine) { if (row > 0) n.row = Math.min(32, row); else delete n.row; }
  const rest = g.nodes.filter(n => n.mod !== name); let at = before ? rest.findIndex(n => n.mod === before) : -1;
  if (at < 0) { at = rest.length; for (let i = rest.length; i-- > 0;) { const r = rest[i]; if (r && r.mod && (r.row || 0) === row) { at = i + 1; break; } } }
  g.nodes = rest.slice(0, at).concat(mine, rest.slice(at)); return true;
};

// ======================================================================= a cable in hand
// What a press or a letting go on a jack comes to, for whoever holds the cable: the page (ui/rack-studio.js), a command, a
// rehearsal. An END is { module, jack }; HELD is an end, with the cable that was LIFTED out of another jack to be moved
const cordOf = (/** @type {RackCableExt} */ c) => ({ to: c.to.node, in: c.to.port, from: c.from.node, out: c.from.port });
const sameCord = (/** @type {RackCord} */ a, /** @type {RackCord} */ b) => a.to === b.to && a.in === b.in && a.from === b.from && a.out === b.out;
const sameJack = (/** @type {RackJackT} */ a, /** @type {RackJackT} */ b) => a.dir === b.dir && a.node === b.node && a.port === b.port;
/** why no cable goes between two jacks: 'outs', 'ins', 'joint', 'bands', or '' @param {RackJackT} a @param {RackJackT} b */
const clash = (a, b) => a.dir === b.dir ? a.dir + 's' : (a.kind === 'j') !== (b.kind === 'j') ? 'joint' : ['s', 'v'].some(k => (a.kind === k) !== (b.kind === k)) ? 'bands' : '';
/** the cables at a jack @param {{ cables: RackCableExt[] }} rack @param {RackJackT} j */
const cablesAt = (rack, j) => rack.cables.filter(c => sameJack(j.dir === 'out' ? c.from : c.to, j));
/** a jack that a cable in hand could go into, and has not @param {{ cables: RackCableExt[] }} rack @param {RackJackT} a @param {RackJackT} b */
const takes = (rack, a, b) => !clash(a, b) && !cablesAt(rack, a).some(c => sameJack(a.dir === 'out' ? c.to : c.from, b));
/** what taking hold of a jack takes: the last cable in an input by its plug, else a new one. TAIL: this cable @param {{ cables: RackCableExt[] }} rack @param {RackEnd} end @param {RackCableExt} [tail] @returns {RackEnd} */
const grab = (rack, end, tail) => {
  const c = tail || (end.jack.dir === 'in' ? cablesAt(rack, end.jack).pop() : undefined), far = end.jack.dir === 'out';
  return c ? { module: far ? c.b : c.a, jack: far ? c.to : c.from, lifted: cordOf(c) } : { module: end.module, jack: end.jack };
};
/** a cable in hand put into a jack: { why }, { back: true } when it goes where it was, or { from, to, args } for rack.wire. It goes beside
 * the cables that are in the input; what a module does behind its panel gives way @param {{ cables: RackCableExt[] }} rack @param {RackEnd} held @param {RackEnd} end */
const plug = (rack, held, end) => {
  const l = held.lifted; if (sameJack(held.jack, end.jack) || l && end.jack.dir === 'in' && l.to === end.jack.node && l.in === end.jack.port) return { back: true };
  const why = clash(held.jack, end.jack), [from, to] = held.jack.dir === 'out' ? [held, end] : [end, held]; if (why) return { why };
  return { from, to, args: { from: from.jack.node, out: from.jack.port, to: to.jack.node, in: to.jack.port, add: cablesAt(rack, to.jack).some(c => !l || !sameCord(l, cordOf(c))), cord: from.module === to.module, ...(l ? { lifted: l } : {}) } };
};

// ======================================================================= the design the song keeps
const KNOBS = ['SHAPE', 'K2', 'K3', 'K4'];
/** a new voice: a sine at the key @returns {MicroGraph} */
const blank = () => ({ knobs: KNOBS.slice(), defaults: [0, 50, 50, 50], nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }, { id: 's', type: 'SINE', x: 250, y: 150 }, { id: 'out', type: 'OUT', x: 480, y: 150 }],
  wires: [{ from: 'in', out: 'L', to: 's', in: 'in' }, { from: 's', out: 'out', to: 'out', in: 'L' }] });
const ROOM = 14, JUICE = 50;
/** how far from perfect a rack's parts are (src/stellate88/Juice.h): as it is set, or as one ships @param {{ juice?: unknown }} g */
const juiceOf = g => (g.juice == null ? JUICE : Math.max(0, Math.min(100, Number(g.juice) || 0)));
/** has a voice a right side: something of its own in OUT's R @param {MicroGraph} g */
const wideOf = g => { if (MC().auxWide(g)) return true; const out = g.nodes.find(n => n.type === 'OUT'), w = out && g.wires.find(x => x.to === out.id && (x.in === 'R' || x.in === 1)), a = w && g.nodes.find(n => n.id === w.from); return !!a && a.type !== 'IN' && g.wires.some(x => x.to === out.id && (x.in === 'L' || x.in === 0)); }; // (R alone is one signal, played on both sides)
/** a voice (section 49, VOICE DESIGN) as the song keeps it: its patch, and its DSP-88 program as `wave`, to print or to play
 * LIVE; no insert's program (code empty: an insert pointed at it plays dry). GAIN: how loud to play it LIVE, when it is
 * known already (a knob turned under a held note must not make the machine turn everything else down)
 * @param {MicroGraph} g @param {string} name @param {string} [about] @param {number} [gain] @returns {MicroProg} */
const entry = (g, name, about, gain) => {
  const mc = MC(), r = mc.compile(g, name, false, true);
  /** @type {MicroProg} */
  const e = { mc: mc.VERSION, name: g.instrument ? name : String(name).toUpperCase().slice(0, 24),
    knobs: (g.knobs || KNOBS).slice(0, 4), tool: 'VOICE', graph: g, cost: r.cost, lines: [], init: [], code: [],
    defaults: (g.defaults || [0, 50, 50, 50]).slice(0, 4) };
  if (r.prog) e.wave = { mc: r.prog.mc, name: e.name, lines: r.prog.lines, init: r.prog.init, code: r.prog.code, ...(wideOf(g) ? { wide: 1 } : {}) }; // (wide: its right side is its own)
  if (about) e.about = about;
  if (g.nodes.some(n => n.mod)) e.juice = juiceOf(g);
  // (what runs by itself, whatever the keys do, is a program of its own: rack-net.js)
  const nets = N(), own = r.ok && nets && nets.has(g) ? nets.parts(P().prepare(g, true)).own : null, by_itself = own && !own.empty ? mc.compile(own.graph, name, false, true) : null;
  const wh = W(), inside = r.ok && wh ? wh.wrong(g) || (by_itself && !by_itself.ok ? by_itself.error : '') : '';
  const err = inside ? inside : !r.ok ? r.error : r.prog && r.prog.natives && r.prog.natives.length ? 'A VOICE CALLS NO MACHINE BLOCK' : '';
  const why = err || (e.wave && nets ? nets.over(e) : '');
  if (why) { e.error = why; e.cost = 0; delete e.wave; }
  // (52, LIVE: played as loud as the print. A rack no more than twice as loud as it is: its cords carry about 1, and one whose
  // filter is shut for the printed cycle was turned up by hundreds, into the engine's clamp)
  else if (e.wave) { const loud = mc.voiceGain(e.wave, mc.readsShape(g), (e.defaults || [0, 50, 50, 50]).slice(1), true); e.gain = gain || +(g.nodes.some(n => n.mod) ? Math.min(2, loud) : loud).toPrecision(6); }
  return e;
};
/** the wave cube printed from a voice: its frames as the song keeps them @param {MicroProg} e */
const print = e => e.wave && !e.error ? MC().voiceFrames(e.wave, MC().readsShape(e.graph), (e.defaults || [0, 50, 50, 50]).slice(1)).map(D().frameToB64) : null;

/** a jack by the names on the panels, "VCA IN 1"; of a module's name alone, the jack that is its way in or out. { why } when there is none
 * @param {{ modules: RackModuleExt[] }} rack @param {unknown} said @param {'in' | 'out'} dir @returns {{ module: string, jack: RackJackT, why?: undefined } | { why: string, module?: undefined, jack?: undefined }} */
const named = (rack, said, dir) => {
  const { m, rest } = moduleIn(rack, said), l = m ? m.jacks.filter(j => j.dir === dir) : [], jack = rest ? l.find(j => j.name === rest) : m && wayOf(m, dir);
  const no = !m ? `There is no module in ${said}. There is ${rack.modules.filter(x => x.jacks.length).map(x => x.name).join(', ')}` : !l.length ? `${m.name} has no ${dir}put` : `${m.name} has no ${dir}put ${rest}. It has ${l.map(j => j.name).join(', ')}`;
  return jack && m ? { module: m.name, jack } : { why: no };
};
/** the module a name begins with, and what is left of it @param {{ modules: RackModuleExt[] }} rack @param {unknown} said @returns {{ m: RackModuleExt | undefined, rest: string }} */
const moduleIn = (rack, said) => {
  const t = String(said ?? '').trim().toUpperCase().replace(/\s+/g, ' '), m = rack.modules.filter(x => t === x.name || t.startsWith(x.name + ' ')).sort((a, b) => b.name.length - a.name.length)[0];
  return { m, rest: m ? t.slice(m.name.length + 1) : t };
};
const WAYS = { in: [/^IN( L| 1)?$/, /^(GATE|TRIG|CLOCK)/, /^V\/OCT$/], out: [/^OUT( L| 1)?$/, /^LEFT$/] };
/** the jack that is a module's way in, or out @param {RackModuleExt} m @param {'in' | 'out'} dir */
const wayOf = (m, dir) => { const l = m.jacks.filter(j => j.dir === dir && !['j', 's', 'v'].includes(j.kind)); for (const re of WAYS[dir]) { const j = l.find(x => re.test(x.name)); if (j) return j; } return l[0]; };
/** does a module change what goes through it, or only give? */
const passes = (/** @type {RackModuleExt} */ m) => { const j = wayOf(m, 'in'); return !!j && WAYS.in.slice(0, 2).some(re => re.test(j.name)); };
/** a module put to work as it is added. FROM: an output that goes into it. TO: an input it goes into; what went there goes through it, if it lets anything
 * through. INSTEAD: the module whose cables and knobs it takes over, by their names, or its way in and out. Says why not, or ''
 * @param {MicroGraph} g @param {string} name @param {{ from?: string, to?: string, instead?: string }} a */
const setIn = (g, name, a) => {
  const NT = MC().NODES, rack = rackOf(g), me = rack.modules.find(m => m.name === name); if (!me) return '';
  const way = { in: wayOf(me, 'in'), out: wayOf(me, 'out') };
  const put = (/** @type {RackJackT | undefined} */ f, /** @type {RackJackT | undefined} */ t, addWire = false) => { if (f && t && !clash(f, t)) wire(g, NT, { from: f.node, out: f.port, to: t.node, in: t.port, ...(addWire ? { add: 1 } : {}) }); };
  if (a.instead) {
    const { m: was } = moduleIn(rack, a.instead); if (!was) return `There is no module ${a.instead}`;
    const like = (/** @type {RackJackT} */ j) => me.jacks.find(x => x.dir === j.dir && x.name === j.name) || (wayOf(was, j.dir) === j || j.dir === 'out' && !/GATE|TRIG/.test(j.name) ? way[j.dir] : undefined); // (a wave it has no such output for is still its sound)
    for (const c of rack.cables) if (c.b === was.name && c.a !== was.name) put(c.from, like(c.to), true); else if (c.a === was.name && c.b !== was.name) { put(like(c.from), c.to, true); unwire(g, NT, cordOf(c)); }
    for (const k of was.knobs) { const q = me.knobs.find(x => x.name === k.name); if (q) param(g, NT, { id: q.node, name: q.param, value: k.value }); }
    const at = g.case && K().places(g).list.find(q => q.name === was.name); removeModule(g, was.name); if (at) K().move(g, name, at.row, at.x);
    return '';
  }
  const all = { modules: rack.modules.filter(m => m !== me) }, f = a.from ? named(all, a.from, 'out') : null, t = a.to ? named(all, a.to, 'in') : null; // (not into itself)
  if (f?.why || t?.why) return f?.why || t?.why || '';
  if (f && !way.in || t && !way.out) return `${name} has no ${f && !way.in ? 'in' : 'out'}put`;
  if (f && f.jack) put(f.jack, way.in);
  if (t && t.jack) { const there = passes(me) ? cablesAt(rack, t.jack) : []; for (const c of there) { unwire(g, NT, cordOf(c)); if (!f) put(c.from, way.in, true); } put(way.out, t.jack, true); }
  // (an envelope nobody starts is no envelope: the key does)
  const key = rack.modules.find(m => m.name === 'KEYS')?.jacks.find(j => j.dir === 'out' && j.name === 'GATE'); if (t && !f && key && way.in?.name === 'GATE' && !cablesAt(rackOf(g), way.in).length) put(key, way.in);
  return '';
};

/** a module added with a cable in hand goes where that cable does, in the words of rack.module @param {{ modules: RackModuleExt[] }} rack @param {RackEnd} held */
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
const partials = (x, at) => Array.from({ length: CYCLE / 2 }, (_, k) => { let a = 0, b = 0; for (let i = 0; i < CYCLE; ++i) { const w = 2 * Math.PI * (k + 1) * i / CYCLE, xi = x[at + i] ?? 0; a += xi * Math.cos(w); b += xi * Math.sin(w); } return Math.hypot(a, b); });
/** @param {MicroGraph} g */
const stand = g => {
  const inId = g.nodes.find(n => n.type === 'IN')?.id || 'in';
  for (const o of g.nodes.filter(n => n.type === 'MODEL OUT')) {
    const ins = g.nodes.filter(n => n.mod === o.mod && n.type === 'MODEL IN' && /^IN\b/.test(Object.values(n.jin || {})[0] || '')).map(n => n.id);
    const from = ins.length ? g.wires.filter(w => ins.includes(w.to)) : [{ from: inId, out: 'L' }];
    g.wires = g.wires.flatMap(w => (w.from === o.id ? from.map(f => ({ ...w, from: f.from, out: f.out })) : [w]));
  }
};
/** peak: how loud. moves: how unlike each other its cycles are once it has started, nothing for a note that only stands there
 * @param {MicroGraph} g @param {{ jack?: RackJackT, note?: number, secs?: number, bpm?: number }} [o] @returns {{ peak: number, moves: number } | null} null: it does not compile */
const hear = (g, { jack, note = 57, secs = 1, bpm = 120 } = {}) => {
  const h = { ...clone(g), juice: 0 }, outs = g.nodes.filter(n => n.type === 'OUT').map(n => n.id);
  if (jack && outs[0]) { h.wires = h.wires.filter(w => !outs.includes(w.to)); wire(h, MC().NODES, { from: jack.node, out: jack.port, to: outs[0], in: 0 }); }
  stand(h); const e = entry(h, 'EAR', '', 1); if (e.error || !e.wave) return null;
  const rate = 440 * 2 ** ((note - 69) / 12) * CYCLE, all = Math.floor(rate * secs / CYCLE), n = all * CYCLE, ph = new Float32Array(n).map((_, i) => i % CYCLE / CYCLE);
  const { L, R } = MC().machine(e.wave, CYCLE, { note, running: true }).run(ph, ph, [0, 50, 50, 50], bpm, 0, bpm / 15 / rate);
  let peak = 0; for (let i = 0; i < n; ++i) peak = Math.max(peak, Math.abs(L[i] ?? 0), Math.abs(R[i] ?? 0));
  if (peak < HEARD) return { peak, moves: 0 };
  // (its partials, not its shape: an oscillator that runs free slides along the cycle, and stands still)
  const x = Math.max(...L.map(Math.abs)) < HEARD ? R : L, from = Math.floor(all / 4), some = Array.from({ length: 24 }, (_, p) => partials(x, (from + Math.floor((all - from - 1) * p / 23)) * CYCLE));
  const some0 = some[0] || [], mean = some0.map((_, k) => some.reduce((s, c) => s + (c[k] ?? 0), 0) / some.length), size = (/** @type {number[][]} */ l) => Math.sqrt(l.flat().reduce((s, v) => s + v * v, 0));
  return { peak, moves: size(some.map(c => c.map((v, k) => v - (mean[k] ?? 0)))) / Math.max(1e-9, size(some)) };
};

// ---- why it is silent: from the way out back along the cables, listening at each jack, to the module where the sound stops. There a tone is
// put into each input, and each knob is turned, until one lets it through: so nothing here knows what any module does
/** @typedef {{ kind: 'out' | 'cable' | 'knob' | 'module', module: string, part: string, jack?: RackJackT | undefined, knob?: RackKnobExt, gate?: boolean }} Stop */
const QUIET = 0.01;
/** @param {MicroGraph} g @returns {Stop | null} null: it sounds */
const why = g => {
  const NT = MC().NODES, rack = rackOf(g), key = g.nodes.find(n => n.type === 'IN'), out = rack.modules.find(m => m.name === 'OUT');
  /** @type {Map<string, boolean>} */ const was = new Map();
  const level = (/** @type {MicroGraph} */ h, /** @type {RackJackT} */ jack) => hear(h, { jack, secs: 0.25 })?.peak || 0, loud = (/** @type {MicroGraph} */ h, /** @type {RackJackT} */ jack) => level(h, jack) > QUIET;
  const sounds = (/** @type {RackJackT} */ j) => { const k = j.node + ' ' + j.port; const hit = was.get(k); if (hit !== undefined) return hit; const v = loud(g, j); was.set(k, v); return v; };
  const into = (/** @type {RackJackT} */ j) => cablesAt(rack, j);
  /** the patch with a tone in these inputs, and nothing in those @param {RackJackT[]} on @param {RackJackT[]} [off] */
  const tone = (on, off = []) => { const h = clone(g); for (const j of off) unwire(h, NT, { to: j.node, in: j.port }); for (const j of on) if (key) wire(h, NT, { from: key.id, out: 0, to: j.node, in: j.port }); return h; };
  const turned = (/** @type {[RackKnobExt, number][]} */ l) => { const h = clone(g); for (const [k, v] of l) param(h, NT, { id: k.node, name: k.param, value: v }); return h; };
  /** @param {RackModuleExt} m @param {RackKnobExt} k @returns {[number, number, number]} */
  const places = (m, k) => { const d = dial(k, nodeOf(g, k.node)?.type || '', m.name), mid = d.curve === 'log' ? Math.sqrt(d.min * d.max) : (d.min + d.max) / 2; return [d.max / d.scale, mid / d.scale, d.min / d.scale]; };
  /** where the sound stops, on the way to this output @param {RackJackT} j @param {string} name @param {string[]} seen @returns {Stop} */
  const back = (j, name, seen) => {
    const m = rack.modules.find(x => x.name === name); if (!m) return { kind: 'module', module: name, part: '' };
    const ins = m.jacks.filter(x => x.dir === 'in' && !['j', 's', 'v'].includes(x.kind)), all = ins.filter(x => into(x).length);
    const live = all.filter(x => into(x).some(c => sounds(c.from))), dead = ins.filter(x => !live.includes(x));
    const opens = dead.filter(x => loud(tone([x]), j)), gates = opens.filter(x => live.length && !loud(tone([x], live), j));
    /** an input with no sound in it: it has no cable, or what its cable comes from is silent @param {RackJackT} x @returns {Stop} */
    const at = x => { const c = into(x)[0]; return c && !seen.includes(c.a) ? back(c.from, c.a, [...seen, name]) : { kind: 'cable', module: name, part: x.name, jack: x, gate: gates.includes(x) }; };
    if (gates[0]) return at(gates[0]);
    const kin = (/** @type {RackKnobExt} */ k) => live.concat(gates).some(x => k.name.startsWith(x.name.split(' ')[0] || '')) ? 1.5 : 1; // (a live input's own knob before the others)
    const knobs = live.length || !opens.length ? m.knobs.filter(k => k.param !== 'mode') : [], best = knobs.map(k => ({ k, up: kin(k) * Math.max(...places(m, k).map(v => level(turned([[k, v]]), j))) })).sort((a, b) => b.up - a.up)[0];
    if (best && best.up > QUIET) return { kind: 'knob', module: name, part: best.k.name, knob: best.k };
    // (shut by more than one: all of them up, and the first without which it stays shut)
    /** @type {[RackKnobExt, number][]} */ const up = knobs.map(k => [k, places(m, k)[0]]);
    const last = knobs.length > 1 && loud(turned(up), j) ? up.find(u => !loud(turned(up.filter(x => x !== u)), j)) : undefined;
    if (last) return { kind: 'knob', module: name, part: last[0].name, knob: last[0] };
    if (opens[0]) return at(opens.find(x => all.includes(x)) || opens[0]);
    const two = dead.flatMap((a, i) => dead.slice(i + 1).map(b => [a, b])).find(l => loud(tone(l), j));
    return two && two[0] ? at(two[0]) : { kind: 'module', module: name, part: '' };
  };
  const last = (out?.jacks || []).flatMap(into), first = last[0];
  if (!first) return { kind: 'out', module: 'OUT', part: out?.jacks[0]?.name || 'L', jack: out?.jacks[0] };
  return last.some(c => sounds(c.from)) ? null : back(first.from, first.a, []);
};

// ======================================================================= a rack's script, run
// Every command a rack file uses, on a song of its own: nothing the player has is touched until what it made is mounted.
// A script that does more (another track's kit) runs whole in SCRIPT on the machine; here it is noted in `other`.
/** @typedef {{ song: () => object, here: () => { track: number }, steps: number, lib: (name: string) => string | null | Promise<string | null>, has: () => boolean, check: () => string[], whyNot: () => string, exec: (id: string, a: object) => unknown }} SplRunHost */
/** @typedef {{ run: (src: string, host: SplRunHost) => Promise<{ ok: boolean, error?: string, line?: number, out?: string[] }>, notesOf: (notes: unknown[], drum: unknown[] | null) => { n: number, s: number, l?: number, v?: number, g?: number, a?: number }[], MAX_STEPS_LIVE: number }} SplRunner */
/** @type {SplRunner | null} */
let splHost = null;
/** @param {SplRunner | null} api */
const setSpl = api => { splHost = api || null; };
/** @returns {SplRunner | null} */
const getSpl = () => splHost || Reflect.get(window.S88Ops || {}, '_spl') || null;
const needSpl = async () => {
  const later = Reflect.get(root, 'S88Later');
  if (!getSpl() && later && typeof later.need === 'function') await later.need('S88Spl');
  const api = getSpl();
  if (!api) throw Error('SPL runtime not registered');
  return api;
};
/** @param {string} src @param {{ lib: (name: string) => string | null | Promise<string | null>, graph?: MicroGraph }} o */
const run = async (src, o) => {
  const spl = await needSpl();
  /** @type {RackBuilt[]} */ const built = [];
  /** @type {string[]} */ const other = [];
  /** @type {Record<number, { name: string, patch: Record<string, number>, inserts: string[], len: number, notes: Note[], mode: number }>} */ const notesOf = {};
  let t = 1, tool = 0, reason = '';
  /** @type {Map<RackBuilt, { id: string, fx: string[] }>} */ const whole = new Map();
  /** @type {RackBuilt | null} */ let b = null;
  const track = (/** @type {number} */ i) => (notesOf[i] = notesOf[i] || { name: 'TRACK ' + (i + 1), patch: {}, inserts: [], len: 16, notes: [], mode: 0 });
  const open = (/** @type {MicroGraph} */ graph) => { b = { t, graph, name: 'VOICE ' + (built.length + 1), op: null, patch: {}, inserts: [], len: 16, notes: [] }; built.push(b); };
  if (o.graph) { tool = 5; open(o.graph); }
  const compiled = (/** @type {RackBuilt} */ x) => x.entry || (x.entry = entry(x.graph, x.name, x.about));
  // the song the script reads back
  const song = () => ({ micro: built.map(compiled), bpm: 120, tracks: Array.from({ length: 16 }, (_, i) => { const n = track(i);
    return { name: n.name, mode: n.mode, inserts: n.inserts.map(type => ({ type, rack: 1 })), patch: n.patch, patterns: [{ len: n.len, notes: n.notes }] }; }) });
  /** @type {FaceControl['scale'][]} */ const SCALES = ['linear', 'exp', 'steps', 'choice', 'powers', 'switch'];
  const asScale = (/** @type {unknown} */ s) => { const hit = SCALES.find(q => q === s); return hit || 'linear'; };
  /** @type {Record<string, (a: object) => unknown>} */
  const on = {
    'track.select': a => { t = Number(Reflect.get(a, 't')) | 0; track(t); },
    'track.mode': a => { track(t).mode = Number(Reflect.get(a, 'v')) || 0; },
    'track.rename': a => { const at = Reflect.get(a, 't'); track(at != null ? Number(at) | 0 : t).name = String(Reflect.get(a, 'value')); },
    'design.tool': a => { tool = Number(Reflect.get(a, 'value')) | 0; return tool === 5; },
    'design.new': () => { if (tool !== 5) return false; open(blank()); return true; },
    'design.rename': a => { if (!b) return false; b.name = String(Reflect.get(a, 'value')).toUpperCase().slice(0, 24).trimEnd(); const ab = Reflect.get(a, 'about'); if (ab != null) b.about = String(ab).toUpperCase().slice(0, 160); return true; },
    'design.use': a => {
      if (!b) return false;
      const e = compiled(b);
      if (e.error) { reason = e.error; return false; }
      const live = Reflect.get(a, 'live');
      if (live && (!e.wave || e.wave.code.length > MC().MAXLIVE)) { reason = 'Longer than a voice runs'; return false; }
      b.t = t; b.op = { live: live ? 1 : 0, a: 1, d: 400, s: 100, r: 300 }; return true;
    },
    'op.select': () => {},
    'op.live': () => { if (!b || !b.op) return false; const w = compiled(b).wave; if (!w || w.code.length > MC().MAXLIVE) { reason = 'Longer than a voice runs'; return false; } b.op.live = 1; return true; },
    'env.value': a => { if (!b || !b.op) return false; Reflect.set(b.op, String(Reflect.get(a, 'key')), +Reflect.get(a, 'value')); return true; },
    'patch.value': a => { track(t).patch[String(Reflect.get(a, 'key'))] = +Reflect.get(a, 'value'); },
    'insert.add': a => { const at = Reflect.get(a, 't'); track(at != null ? Number(at) | 0 : t).inserts.push(String(Reflect.get(a, 'type'))); },
    'insert.remove': a => { const at = Reflect.get(a, 't'); track(at != null ? Number(at) | 0 : t).inserts.splice(Number(Reflect.get(a, 'slot')) | 0, 1); },
    'pattern.length': a => { track(t).len = clamp(Number(Reflect.get(a, 'value')) | 0, 1, 256); },
    'note.add': a => { const raw = Reflect.get(a, 'notes'); track(t).notes.push(...spl.notesOf(Array.isArray(raw) ? raw : [], track(t).mode === 3 ? [] : null).map(n => ({ n: n.n, s: n.s, l: n.l || 1, v: n.v || 100, ...(n.g ? { g: 1 } : {}), ...(n.a ? { a: 1 } : {}) }))); },
    // the patch
    'design.add': a => {
      const g = b && b.graph, NTs = MC().NODES, type = String(Reflect.get(a, 'type') || ''), id = Reflect.get(a, 'id');
      if (!g) return false;
      if (!NTs[type] || type === 'IN' || type === 'OUT') { reason = 'No such node'; return false; }
      if (id != null && (!/^[A-Za-z0-9_.]{1,40}$/.test(String(id)) || nodeOf(g, id))) { reason = String(id) + (nodeOf(g, id) ? ' exists' : ' is no name for a node'); return false; }
      add(g, NTs, a); return true;
    },
    'design.model': a => { const nets = N(); if (!b || !nets) return false; reason = nets.add(b.graph, a); return !reason; },
    'design.ride': a => { if (!b) return false; const nm = Reflect.get(a, 'name'); reason = P().ride(b.graph, { id: String(Reflect.get(a, 'id') || ''), ...(nm != null ? { name: String(nm) } : {}) }); return !reason; },
    'design.look': a => { if (!b) return false; addLook(b.graph, a); return true; },
    'design.move': a => { const n = b && nodeOf(b.graph, Reflect.get(a, 'id')); if (!n) return false; n.x = clamp(Number(Reflect.get(a, 'x')) | 0, 0, 2000); n.y = clamp(Number(Reflect.get(a, 'y')) | 0, 0, 2000); return true; },
    'design.removeNode': a => { const id = Reflect.get(a, 'id'); if (!b || !nodeOf(b.graph, id)) return false; remove(b.graph, id); return true; },
    'design.formula': a => { const n = b && nodeOf(b.graph, Reflect.get(a, 'id')); if (!n || n.type !== 'EXPR') return false; const val = String(Reflect.get(a, 'value')); const bad = MC().formula(val).error; if (bad) { reason = bad; return false; } n.f = val.trim().slice(0, 200); return true; },
    'design.param': a => {
      const id = Reflect.get(a, 'id'), nm = String(Reflect.get(a, 'name') || ''), n = b && nodeOf(b.graph, id), T = n ? MC().NODES[n.type] : undefined;
      if (!b || !n || !T || !T.params.some(q => q[0] === nm)) { reason = n ? n.type + ' has no ' + nm : 'No node ' + String(id); return false; }
      param(b.graph, MC().NODES, a); return true;
    },
    'design.wire': a => {
      const NTs = MC().NODES, f = b && nodeOf(b.graph, Reflect.get(a, 'from')), to = b && nodeOf(b.graph, Reflect.get(a, 'to'));
      const aOut = Number(Reflect.get(a, 'out')), aIn = Number(Reflect.get(a, 'in'));
      if (!b || !f || !to || f === to && !Reflect.get(a, 'cord') || !NTs[f.type]?.outs[aOut] || !NTs[to.type]?.ins[aIn]) { reason = 'No such jack'; return false; }
      wire(b.graph, NTs, a); return true;
    },
    'design.whole': a => {
      const wh = W(), id = Reflect.get(a, 'id'), fx = Reflect.get(a, 'fx');
      if (!b || !wh || !wh.get(id)) { reason = 'There is no whole instrument called ' + String(id); return false; }
      whole.set(b, { id: String(id), fx: Array.isArray(fx) ? fx.map(String) : [] }); return true;
    },
    'design.juice': a => { if (!b) return false; b.graph.juice = juiceOf({ juice: Reflect.get(a, 'amount') }); return true; },
    'design.matrix': () => { if (!b) return false; X().start(b.graph); return true; },
    'design.side': a => !!b && X().side(b.graph, a),
    'design.slider': a => { reason = 'No such slider'; return !!b && X().slider(b.graph, a); },
    'design.link': a => !!b && X().link(b.graph, a),
    'design.case': a => { if (!b) return false; K().start(b.graph, a); return true; },
    'design.place': a => !!b && K().place(b.graph, a),
    'design.own': a => { if (!b) return false; reason = K().keep(b.graph, String(Reflect.get(a, 'value'))); return !reason; },
    'design.cube': a => { if (!b) return false; reason = 'A cube has eight corners, of nodes that are here'; return C8().read(b.graph, Reflect.get(a, 'value')); },
    'design.dial': a => { if (!b) return false; const q = K().setDial(b.graph, a); if (q !== true) reason = String(q); return q === true; },
    'design.unwire': a => { if (!b || !nodeOf(b.graph, Reflect.get(a, 'to'))) return false; unwire(b.graph, MC().NODES, a); return true; },
    'design.knob': a => { if (!b) return false; const k = (b.graph.knobs || KNOBS).slice(0, 4); k[clamp(Number(Reflect.get(a, 'k')) | 0, 0, 3)] = String(Reflect.get(a, 'value')).toUpperCase().slice(0, 10); b.graph.knobs = k; return true; },
    'design.setting': a => { if (!b) return false; const d = (b.graph.defaults || [0, 50, 50, 50]).slice(0, 4); d[clamp(Number(Reflect.get(a, 'k')) | 0, 0, 3)] = clamp(Math.round(Number(Reflect.get(a, 'value'))), 0, 100); b.graph.defaults = d; return true; },
    'design.control': a => {
      if (!b) return false;
      const c = b.graph.controls = b.graph.controls || {}, k = Number(Reflect.get(a, 'k'));
      const low = Reflect.get(a, 'low'), high = Reflect.get(a, 'high');
      c[k] = {
        label: String(Reflect.get(a, 'label') || ''), group: String(Reflect.get(a, 'group') || ''),
        scale: asScale(Reflect.get(a, 'scale')), low: low != null ? Number(low) : 0, high: high != null ? Number(high) : 100,
        unit: String(Reflect.get(a, 'unit') || ''), tip: String(Reflect.get(a, 'tip') || ''),
        order: c[k]?.order ?? Object.keys(c).length,
      };
      return true;
    },
  };
  const result = await spl.run(src, {
    song, here: () => ({ track: t }), steps: spl.MAX_STEPS_LIVE, lib: o.lib,
    has: () => true, check: () => [], whyNot: () => reason,
    exec: (id, a) => {
      reason = '';
      const fn = on[id];
      if (!fn) { other.push(id); return true; }
      if (b && /^design\./.test(id) && id !== 'design.use') delete b.entry;
      return fn(a) !== false;
    },
  });
  const wh = W();
  for (const x of built) {
    const n = track(x.t);
    Object.assign(x, { patch: n.patch, inserts: n.inserts, len: n.len, notes: n.notes, trackName: n.name, mode: n.mode });
    const id = whole.get(x), no = id && wh ? wh.wrap(x, id.id, id.fx) : '';
    if (no) {
      /** @type {string[]} */
      const emptyOut = [];
      /** @type {RackBuilt[]} */
      const emptyBuilt = [];
      return { ok: false, error: no, line: 0, out: emptyOut, built: emptyBuilt, other, song };
    }
    if (id) delete x.entry;
    K().fix(x.graph); compiled(x);
  }
  return { ok: result.ok, error: result.error || '', line: result.line || 0, out: result.out || [], built, other, song };
};
/** a module of the catalogue (ui/spl/racks.json: { lib, fn, title, args }) made on graph G by its own SPL function: a new
 * graph with it, on ROW, its name numbered when the rack has one @param {MicroGraph} g @param {RackCatalogDef} def @param {number} row @param {(name: string) => string | null | Promise<string | null>} lib */
const addModule = async (g, def, row, lib) => {
  const fxApi = FX();
  if (def.heavy && fxApi && fxApi.heavy(g) >= fxApi.MOST) return { ok: false, error: fxApi.FULL + '.' }; // (os/core/rack-fx.js)
  const have = new Set(g.nodes.map(n => n.mod)), base = def.title.replace(/^(CABINET|MATRIX|EURO|WEST(?= \d{3} ))\s+/, '').slice(0, 16); let name = base;
  for (let k = 2; have.has(name); ++k) name = base.slice(0, 16 - String(k).length - 1) + ' ' + k;
  const g2 = clone(g), style = (/^(west|cabinet)/.exec(def.lib) || ['east'])[0], want = '[' + (def.args || []).join(', ') + ']';
  const r = await run('use ' + JSON.stringify(def.lib) + '\nlet r = {name: "", x: 200, row: ' + (row | 0) + ', style: ' + JSON.stringify(style) + ', role: "", keys: "in", out: "out"}\nlet a = ' + want + '\n' +
    def.fn + '(r, ' + JSON.stringify(name) + (def.args || []).map((_, i) => ', a[' + i + ']').join('') + ')\n', { lib: q => (def.src && q === def.lib ? def.src : lib(q)), graph: g2 });
  const first = r.built[0];
  if (r.ok && first && def.src && g2.case) K().keep(first.graph, def.src);
  return r.ok && first ? { ok: true, graph: first.graph, name, inserts: first.inserts } : { ok: false, error: r.error };
};

// ======================================================================= in the song
/** AUX OUT K (0 to 3) of the rack on track T sent TO a bus (1..; the number after the last makes one), or 0, its main output:
 * one undo step's ops (docs/RACKS.md, Other outputs) @param {Song} song @param {number} t @param {number} k @param {number} to @returns {Op[]} */
const auxOps = (song, t, k, to) => {
  const O = window.S88Ops, m = window.S88, gs = song.buses || [], tr = song.tracks[t];
  const out = [0, 1, 2, 3].map(i => (i === k ? to : (tr?.auxOut || [])[i] || 0));
  return [...(to === gs.length + 1 && to <= m.MAX_BUSES ? [O.set(['buses'], gs.concat([m.newBus(gs.length)]))] : []), O.set(['tracks', t, 'auxOut'], out)];
};
/** Losing a module, wiring its input or releasing its last target retires an instrument's knob.
 * @param {MicroGraph} graph @returns {MicroGraph} */
function retire(graph) {
  if (!graph.instrument) return graph;
  const moves = (graph.moves || []).filter(m => P().movable(graph, m.node, m.param).ok);
  const live = new Set(moves.map(m => m.slot));
  const slots = graph.instrument.slots.filter(s => live.has(s.slot));
  /** @type {MicroGraph} */ const next = { ...graph, moves };
  if (slots.length) next.instrument = { ...graph.instrument, slots };
  else delete next.instrument;
  return next;
}
/** Give a voice its own table reference. Only the design owns the display name.
 * @param {Song} song @param {MicroProg} entry @param {Op[]} ops @param {RackAt | null} [old] */
function install(song, entry, ops, old) {
  const i = old?.design ?? song.micro?.length ?? 0;
  const k = old?.table ?? song.tables?.length ?? 0;
  if (i >= 64 || k >= 64) return '';
  const other = (song.tables || []).filter((_, j) => j !== k);
  const taken = new Set(D().romTables().map(x => x.name).concat(other.map(x => x.name)));
  // (the same instrument put back keeps its reference; another one in its place brings its own name)
  const oldMicro = song.micro?.[i], oldTable = song.tables?.[k];
  const same = !!(old && entry.graph?.instrument && oldMicro && oldMicro.name === entry.name);
  const base = same && oldTable ? oldTable.name : entry.name;
  let name = base;
  for (let n = 2; taken.has(name); ++n) name = base.slice(0, 20) + ' ' + n;
  const table = { name, frames: print(entry) || [], design: i };
  const O = window.S88Ops;
  /** @param {'micro' | 'tables'} key @param {number} index @param {object} value */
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
/** @param {Song} song @param {{ table: number, design: number }} old @param {number} [replacing] */
function referenced(song, old, replacing) {
  const table = song.tables?.[old.table];
  if (!table || song.tables?.some((x, i) => i !== old.table && x.design === old.design)) return true;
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
  return song.tracks.some((tr, i) => uses(i === replacing ? { ...tr, patch: null } : tr)) ||
    uses(song.buses) || uses(song.mix) || uses(song.video) || uses(song.tapeTable) ||
    !!song.micro?.some((program, i) => i !== old.design && uses(program.graph));
}

/** what puts a built rack on track T of SONG: its design, its set, operator A playing it LIVE, its inserts, and its
 * notes when KEEP is off. One undo step's ops @param {Song} song @param {number} t @param {RackBuilt} x @param {{ notes?: boolean, effects?: Insert[] }} [o] @returns {Op[]} */
const mountOps = (song, t, x, o = {}) => {
  const O = window.S88Ops, tr = song.tracks[t], wh = W(); if (!tr || !x.entry) return [];
  /** @type {Op[]} */ const ops = [];
  const old = rackAt(song, t), alone = old && !referenced(song, old, t);
  // (an instrument that is one voice has it written on it: another program of it may be several, rack.program)
  if (x.mode === 1 && x.entry.graph && wh && wh.list(x.entry.graph).length) {
    const e = clone(x.entry);
    if (e.graph) { for (const q of wh.list(e.graph)) q.node.mono = 1; x = { ...x, entry: e, graph: e.graph }; }
  }
  const e = x.entry; if (!e) return [];
  const name = install(song, e, ops, alone ? old : null);
  if (!name) return [];
  const patch = D().initPatch(), op = patch.ops?.[0];
  if (op) {
    Object.assign(op, { type: 'TABLE', table: name, live: x.op && x.op.live ? 1 : 0, morph: D().newMorph() });
    if (MC().readsShape(e.graph)) op.pos = Math.round(((e.defaults || [])[0] || 0) * 127 / 100);
    op.env = Object.assign({}, op.env, x.op ? { a: x.op.a, d: x.op.d, s: x.op.s, r: x.op.r } : {});
  }
  // (a rack has its own filters: the track's, which bends a wave as loud as a rack's, stays off until it is asked for)
  Object.assign(patch, { name, filter: 0 }, x.patch);
  if (op) follow(patch, op, null, x.graph);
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
  if (!list.length && !(wh && wh.list(x.graph).some(q => q.node.fx)) && (tr.sends || []).every(v => !v) && (song.buses || []).length) ops.push(O.set(['tracks', t, 'sends', Math.max(0, window.S88App.busHolding(song, 'space'))], ROOM));
  if (o.notes && tr.patterns && tr.patterns[0]) ops.push(O.set(['tracks', t, 'patterns', 0, 'len'], x.len), O.set(['tracks', t, 'patterns', 0, 'notes'], clone(x.notes)));
  return ops;
};
/** the patch made to follow what graph G asks of it (S88RackPasses.wants), and no longer what WAS did: its operator's point
 * as KNOBs 1 to 3, and how the key is played on the twelve @param {Patch} patch @param {Operator} op @param {MicroGraph | null | undefined} was @param {MicroGraph | null | undefined} g */
const follow = (patch, op, was, g) => {
  const a = P().wants(was), b = P().wants(g);
  const dst = (/** @type {{ slot: number }} */ r) => 'RACK ' + (r.slot + 1);
  const src = (/** @type {{ src: string }} */ r) => M().MOD_SRCS.indexOf(r.src);
  if (!was && g && g.moves && g.moves.length) patch.rack = P().stand(g, patch.rack);
  if (JSON.stringify(a) === JSON.stringify(b)) return false;
  if (b.cube) {
    patch.rackCube = 1;
    if (!a.cube && g && g.cube) {
      const at = g.cube.at || [0, 0, 0];
      op.pos = at[0] ?? 0; op.posY = at[1] ?? 0; op.posZ = at[2] ?? 0;
      if (g.cube.path) { patch.paths = [C8().path(g.cube.path.corners, M()._internal.SYNC_BEATS.indexOf(g.cube.path.beats))].concat(patch.paths || []).slice(0, 4); op.drive = 1; }
    }
  } else if (a.cube) patch.rackCube = 0;
  /** @type {Route[]} */ const mod = [];
  /** @type {Set<string>} */ const connected = new Set();
  for (const route of patch.mod || []) {
    if (!route?.amt) continue;
    const old = a.routes.find(q => route.src === src(q) && route.dst === dst(q));
    if (!old) { mod.push(route); continue; }
    const live = b.routes.find(q => q.src === old.src);
    if (!live) continue;
    connected.add(live.src);
    mod.push({ ...route, dst: dst(live) });
  }
  for (const r of b.routes) if (!connected.has(r.src)) mod.push(M().route({ src: src(r), dst: dst(r), amt: 100 }));
  while (mod.length < 6) mod.push(M().route({})); // (six at least, as every sound has)
  patch.mod = mod;
  if (b.routes.length) { const rack = Array.from({ length: 12 }, (_, i) => (patch.rack || [])[i] ?? 50); for (const r of b.routes) rack[r.slot] = 0; patch.rack = rack; }
  return true;
};
/** what sets track T to a design a script puts on operator K: the twelve and the point where its graph has them, as mountOps does; nothing
 * when it plays that design already @param {Song} song @param {number} t @param {number} k @param {number} prog @returns {Op[]} */
const useOps = (song, t, k, prog) => {
  const O = window.S88Ops, g = song.micro?.[prog]?.graph, at = rackAt(song, t), tr = song.tracks[t];
  if (!g || !tr || !tr.patch || (at && at.design === prog)) return [];
  const was = tr.patch, patch = clone(was), op = patch.ops?.[k], wasOp = was.ops?.[k];
  if (!op || !wasOp) return [];
  follow(patch, op, null, g);
  /** @type {Op[]} */ const out = [];
  for (const f of ['rack', 'rackCube', 'mod', 'paths']) {
    const v = Reflect.get(patch, f);
    if (v !== undefined && JSON.stringify(v) !== JSON.stringify(Reflect.get(was, f))) out.push(O.set(['tracks', t, 'patch', f], v));
  }
  for (const f of ['pos', 'posY', 'posZ', 'drive']) {
    const v = Reflect.get(op, f);
    if (v !== undefined && JSON.stringify(v) !== JSON.stringify(Reflect.get(wasOp, f))) out.push(O.set(['tracks', t, 'patch', 'ops', k, f], v));
  }
  return out;
};
/** the rack track T plays: { design, table, op }, or null @param {Song} song @param {number} t @returns {RackAt | null} */
const rackAt = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr || !tr.patch) return null;
  const ops = tr.patch.ops || [];
  for (let k = 0; k < ops.length; ++k) {
    const o = ops[k]; if (!o || o.type !== 'TABLE') continue;
    const table = (song.tables || []).findIndex(q => q.name === o.table);
    const design = table >= 0 ? (song.tables?.[table]?.design ?? -1) : -1;
    const p = design >= 0 ? (song.micro || [])[design] : undefined;
    if (p && p.tool === 'VOICE' && p.graph && p.graph.nodes.some(n => n.mod)) return { design, table, op: k };
  }
  return null;
};
/** what writes an edited patch back: the design compiled (at the same loudness for a knob), and its set printed again
 * @param {Song} song @param {{ design: number, table: number }} at @param {MicroGraph} g @param {{ gain?: boolean, quick?: boolean }} [o] */
const editOps = (song, at, g, o = {}) => {
  g = retire(g);
  const O = window.S88Ops, p = song.micro?.[at.design];
  /** @type {Op[]} */ const ops = [];
  if (!p) return { error: 'No design', ops };
  const e = entry(g, p.name, p.about, o.gain ? p.gain : undefined);
  if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops };
  if (e.wave.code.length > MC().MAXLIVE) return { error: 'Longer than a voice runs: ' + e.wave.code.length + ' of ' + MC().MAXLIVE + ' instructions', ops };
  ops.push(O.set(['micro', at.design], e));
  if (JSON.stringify(P().wants(p.graph)) !== JSON.stringify(P().wants(g))) song.tracks.forEach((tr, t) => {
    const x = rackAt(song, t); if (!x || x.design !== at.design) return;
    const patch = clone(tr.patch), op = patch.ops?.[x.op];
    if (op && follow(patch, op, p.graph, g)) ops.push(O.set(['tracks', t, 'patch'], patch));
  });
  if (!o.quick) { const f = print(e); if (f) ops.push(O.set(['tables', at.table, 'frames'], f)); }
  return { error: '', ops, entry: e };
};

const api = { referenced, install, retire, follow, auxOps, JUICE, juiceOf, rackOf, dial,
  lookParse, lookOf, namedPairs, faceNames, newId, add, addLook, remove, param,
  wire, unwire, removeModule, moveModule, blank, entry, print, run, addModule,
  mountOps, rackInserts, useOps, rackAt, editOps, setSpl,
  named, moduleIn, wayOf, setIn, along, hear, why, cordOf, sameJack, clash, cablesAt, takes, grab, plug };
Reflect.set(root, 'S88Racks', api);
})();
