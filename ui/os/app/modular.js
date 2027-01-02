// STELLATE 88: MODULAR, the oscillator that is a rack. Choosing it on an operator builds a rack (a script in
// ui/spl/racks, its modules from ui/spl/libraries/modular) as a VOICE design and plays it on that operator LIVE, so
// every knob and cable is heard as it moves. Its faceplate is on SOUND; op.rack (os/app/sound.js) opens the rack.
//
// A rack file builds its rack, then `play(r, hold)` puts it on an operator; what follows is its own demonstration (a
// pattern to hear it by), and its `track.select` says where that demonstration plays. MODULAR runs the file up to
// play, on the track and operator you are on, and does play's part itself.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, O = window.S88Ops, U = window.S88State.U, L = window.S88L, Host = window.S88Host;

/** the racks there are, from the catalog @returns {{ id: string, title: string, icon: string, about: string }[]} */
A.modularRacks = () => (A.splFiles.racks || []).map((/** @type {string} */ id) => {
  const m = A.splMetadata['racks/' + id] || {};
  return { id, title: String(m.title || id).toUpperCase(), icon: String(m.icon || 'T_OSC'), about: String(m.about || '') };
});
/** a rack file cut to its building: no demonstration, no track of its own @param {string} src */
A.modularBuild = src => {
  const at = src.search(/^play\(r, *(\d+)\)\s*$/m); if (at < 0) return null;
  const hold = +(/^play\(r, *(\d+)\)/m.exec(src.slice(at)) || [0, 600])[1];
  return { src: src.slice(0, at).replace(/^track\.select\b.*$/mg, ''), hold };
};
/** @typedef {{ lib: string, fn: string, title: string, args: number[], about: string }} ModuleDef */
/** a module the libraries offer (# @module over its def: the catalog's splModules) @param {CommandArgs} a @returns {ModuleDef | undefined} */
const moduleOf = a => (A.splModules || []).find((/** @type {ModuleDef} */ m) => m.lib === a.lib && m.fn === a.fn);
/** the VOICE design on DESIGN, to add a module to @param {CommandCtx} c */
const rackDesign = c => { const p = A.designProg(c.s); return p && p.tool === 'VOICE' ? p : null; };
A.modularModules = () => /** @type {ModuleDef[]} */ (A.splModules || []);
C.about({
  'rack.wire.from': { tip: 'An output by the words on its panel: OSCILLATOR SAW' }, 'rack.wire.to': { tip: 'An input: VCA IN 1. The cable that is there goes' }, 'rack.wire.add': { tip: 'True: beside the cable that is there, and both are heard' },
  'rack.unwire.at': { tip: 'An input: VCA IN 1' }, 'rack.param.name': { tip: 'A knob by the words on its panel: LADDER CUTOFF' }, 'rack.param.value': { tip: 'As the panel shows it' },
  'rack.module.name': { tip: 'Its name' }, 'rack.module.from': { tip: 'An output that goes into it' }, 'rack.module.to': { tip: 'An input it goes into. What went there goes through it' }, 'rack.module.instead': { tip: 'A module that it takes the place, the cables and the knobs of' },
  'rack.remove.name': { tip: 'Its name in the rack' }, 'rack.read.name': { tip: 'A module' },
});
C.defs('modular', [
  { id: 'op.modular', outside: 'it waits for the library', args: { k: 'int', name: 'str' }, label: (c, a) => { const r = A.modularRacks().find(x => x.id === a.name); return r ? r.title : 'MODULAR'; }, icon: 'T_OSC',
    tip: (c, a) => { const r = A.modularRacks().find(x => x.id === a.name); return 'Make operator ' + 'ABCD'[a.k | 0] + (r ? ' the modular synth ' + r.title : ' a modular synth'); },
    when: (c, a) => !!c.tr && Number.isInteger(a.k) && a.k >= 0 && a.k < 4 && A.modularRacks().some(r => r.id === a.name),
    whyNot: (c, a) => !c.tr ? 'No track' : 'No rack called ' + String(a.name || ''), gen: () => ({ k: 0, name: 'east' }),
    run: async (c, a) => {
      const src = await L.fetchText('spl/racks/' + a.name + '.spl'), b = src && A.modularBuild(src);
      if (!b) { Host.say('NO RACK ' + String(a.name).toUpperCase()); return null; }
      const t = U.track, k = a.k | 0;
      U.op = k;
      const r = await A.splRun(b.src);
      U.track = t; U.op = k;
      if (!r.ok) { Host.say(String(a.name).toUpperCase() + ', LINE ' + r.line + ': ' + r.error); return null; }
      await C.exec('design.use', {live:true});
      for (const [key, value] of /** @type {[string, number][]} */ ([['a', 1], ['s', 100], ['r', b.hold]])) await C.exec('env.value', { k, key, where: 'op', value });
      return null; } },
  { id: 'design.module', args: { lib: 'str', fn: 'str' }, label: (c, a) => { const m = moduleOf(a); return m ? m.title : 'A MODULE'; }, icon: 'plus',
    tip: (c, a) => { const m = moduleOf(a); return m ? 'Add ' + m.title + ' to the rack' : 'Add a module to the rack'; },
    when: (c, a) => !!moduleOf(a) && !!rackDesign(c), whyNot: (c, a) => !moduleOf(a) ? 'No such module' : 'Choose a VOICE design to add it to',
    gen: () => ({ lib: 'east', fn: 'oscillator' }),
    run: async (c, a) => {
      const m = /** @type {ModuleDef} */ (moduleOf(a)), d = /** @type {MicroProg} */ (rackDesign(c)), R = A.rackOf(d.graph, 'VOICE');
      // its name, numbered past those there (OSCILLATOR 2), in a column of its own right of the others
      const taken = new Set(R.modules.map(x => x.name)); let name = m.title, n = 1;
      while (taken.has(name)) name = m.title + ' ' + (++n);
      const x = d.graph.nodes.reduce((/** @type {number} */ w, /** @type {MicroNode} */ q) => Math.max(w, q.x || 0), 0) + 140;
      const face = R.modules.map(q => q.face).find(Boolean), style = face ? String(face).split(':')[0] : m.lib;
      const lit = (/** @type {string} */ v) => JSON.stringify(v);
      const src = 'use ' + lit(m.lib) + '\nlet r = {name: ' + lit(d.name) + ', x: ' + x + ', style: ' + lit(style) + ', role: "", keys: {id: "in", port: 0}, out: {id: "out", port: 0}}\n' +
        m.fn + '(r, ' + [lit(name), ...m.args.map(String)].join(', ') + ')\n';
      const r = await A.splRun(src);
      if (!r.ok) Host.say(name + ': ' + r.error); else Host.say(name + ' IN THE RACK: PATCH IT');
      return null; } },
]);

// ======================================================================= the rack a track plays (docs/RACKS.md)
// What the rack page does to a patch, by name, on the track in front: its knobs, cords, modules, case, matrix lines and corners. Each
// is compiled as it is written; what will not compile is refused, and A.rackError says why. A rack that is a cube has eight
// patches: CORNER (0 to 7, the first when not said) is the one changed. QUICK is a try while a hand is on it: nothing printed.
const RK = () => window.S88Racks, KS = () => window.S88RackCase, C8 = () => window.S88RackCube, MX = () => window.S88RackMatrix, NT = () => window.S88Micro.NODES, HS = () => window.S88Hosts, FX = () => window.S88RackFx, WH = () => window.S88Wholes, WT = () => window.S88RackTracks;
/** (AT is null when a drum machine is by itself on its track: the rack it would stand in, that the song has not yet)
 * @typedef {{ at: { design: number, table: number, op: number }, e: MicroProg, g: any }} RackHere */
/** @param {CommandCtx} c @returns {RackHere | null} */
const rackHere = c => (c.tr && RK() ? WT().rackOf(c.s, c.t) : null);
/** the design a rack is, or will be @param {CommandCtx} c @param {RackHere} h */
const designAt = (c, h) => (h.at ? h.at.design : (c.s.micro || []).length);
const msg = /** @type {any} */ (window).S88L10n.t;
const refuse = (/** @type {string} */ why, quiet = false) => { A.rackError = why; if (!quiet) Host.say(why); return false; };
/** the graph a change is made to: a cube's corner, or all of it @param {any} g @param {CommandArgs} a */
const cornerOf = (g, a) => O.clone(g.cube ? C8().view(g, a.corner || 0) : g);
/** @param {any} g @param {any} shown @param {CommandArgs} a */
const folded = (g, shown, a) => (g.cube ? C8().put(g, shown, a.corner || 0) : shown);
/** the ops of a CHANGE to the rack (false: it could not be made); WHOLE: to the cube itself, not a corner
 * @param {CommandCtx} c @param {CommandArgs} a @param {(g: any) => any} change @param {{ gain?: boolean, whole?: boolean }} [o] @returns {any} */
const rackEdit = (c, a, change, o = {}) => {
  const h = /** @type {RackHere} */ (rackHere(c)), g = o.whole ? O.clone(h.g) : cornerOf(h.g, a); A.rackError = '';
  if (change(g) === false) return false;
  const next = o.whole ? g : folded(h.g, g, a), full = FX().heavy(next) > FX().heavy(h.g) && FX().crowded(c.s, designAt(c, h), next);
  if (full) return refuse(full, !!a.quick);
  const r = WT().change(c.s, c.t, next, { gain: !!o.gain, quick: !!a.quick });
  return r.error ? refuse(r.error, !!a.quick) : r.ops;
};
/** @param {CommandCtx} c @returns {any[]} */
const mods = c => { const h = rackHere(c); return h ? RK().rackOf(h.g).modules : []; };
const named = (/** @type {CommandCtx} */ c, /** @type {unknown} */ name) => mods(c).some(m => m.name === name);
const RACK = { writes: ['micro', 'tables', 'tracks'], when: (/** @type {CommandCtx} */ c) => !!rackHere(c), whyNot: 'The track plays no rack', needs: (/** @type {CommandCtx} */ c) => /** @type {any} */ (c.drum || rackHere(c) ? null : ['op.modular', { k: 0, name: 'east' }]) };
/** the id of drum machine NAME of the rack, or '' */
/** the rack in hand as its panels are @param {CommandCtx} c @param {CommandArgs} a */
const panels = (c, a) => RK().rackOf(cornerOf(/** @type {RackHere} */ (rackHere(c)).g, a));
/** the knob that is meant, and by how much its panel's number is more than the patch's @param {CommandCtx} c @param {CommandArgs} a @returns {any} */
const knobOf = (c, a) => {
  const g = /** @type {RackHere} */ (rackHere(c)).g;
  if (a.node != null) { const n = WH().nodeOf(g, a.node); return n && NT()[n.type].params.some((/** @type {any[]} */ q) => q[0] === a.name) ? { node: a.node, param: a.name } : { why: 'The rack has no such knob' }; }
  const { m, rest } = RK().moduleIn(panels(c, a), a.name), k = m && m.knobs.find((/** @type {any} */ x) => x.name === rest);
  if (!k) return { why: !m ? `There is no module in ${a.name}. There is ${mods(c).filter(x => x.knobs.length).map(x => x.name).join(', ')}` : `${m.name} has no knob ${rest}. It has ${m.knobs.map((/** @type {any} */ x) => x.name).join(', ')}` };
  return { node: k.node, param: k.param, scale: RK().dial(k, WH().nodeOf(g, k.node).type, m.name).scale };
};
/** node KEY of the rack: its id, or the end of it @param {CommandCtx} c @param {unknown} key @returns {any} */
const nodeLike = (c, key) => { const g = /** @type {RackHere} */ (rackHere(c)).g, low = String(key).toLowerCase(); return WH().nodeOf(g, String(key)) || g.nodes.find((/** @type {any} */ n) => n.id.toLowerCase().endsWith(low)) || null; };
/** @param {CommandCtx} c @param {any} knobs */
const knobsNo = (c, knobs) => {
  if (!Array.isArray(knobs) || !knobs.length || !knobs.every(k => k && Number.isFinite(k.value))) return 'Give a list of { node, name, value }';
  const bad = knobs.find(k => { const n = nodeLike(c, k.node); return !n || !NT()[n.type].params.some((/** @type {any[]} */ q) => q[0] === k.name); }); return bad ? `The rack has no knob ${bad.name} on ${bad.node}` : '';
};
/** several knobs of the rack on the track of C, as ops (false: they could not be turned) @param {CommandCtx} c @param {{ node: string, name: string, value: number }[]} knobs @param {CommandArgs} [a] @returns {any} */
A.rackKnobs = (c, knobs, a = {}) => {
  const HS = window.S88Hosts, moves = /** @type {any[]} */ (/** @type {RackHere} */ (rackHere(c)).g.moves || []), rest = /** @type {any[]} */ ([]), ops = /** @type {any[]} */ ([]); let s = c.s;
  for (const k of knobs) { const id = nodeLike(c, k.node).id, ridden = moves.some(m => m.node === id && m.param === k.name), p = ridden ? HS.params(s, c.t).find((/** @type {any} */ x) => x.key === id + '.' + k.name) : null; if (!p) { rest.push({ id, name: k.name, value: k.value }); continue; } const x = HS.setOps(s, c.t, p.key, k.value * p.scale).ops || []; ops.push(...x); s = O.applyAll(s, x); }
  if (!rest.length) return ops; const r = rackEdit({ ...c, s, tr: s.tracks[c.t] }, a, g => { for (const k of rest) RK().param(g, NT(), k); }, { gain: true }); return r === false ? false : ops.concat(r);
};
/** the lab that a module of the rack is, as an insert has it, or none @param {CommandCtx} c @param {CommandArgs} a */
const labIn = (c, a) => FX().labSlot(cornerOf(/** @type {RackHere} */ (rackHere(c)).g, a), a.name);
/** @param {CommandCtx} c @param {CommandArgs} a */
const labNo = (c, a) => {
  const x = labIn(c, a), of = (/** @type {unknown} */ v) => Number.isFinite(v) && Number(v) >= 0 && Number(v) <= 100; if (!x) return `There is no lab called ${a.name} in the rack`;
  if (a.p == null && a.k == null && a.mix == null && !a.rows && !a.labClock) return 'Say which setting: p, k and value, mix, rows or labClock';
  return (a.p && !(a.p.length === x.p.length && a.p.every(of))) || (a.k != null && !(a.k >= 0 && a.k < x.p.length && of(a.value))) || (a.mix != null && !of(a.mix)) ? `${a.name} has ${x.p.length} settings, each from 0 to 100` : '';
};
/** the two ends that are meant @param {CommandCtx} c @param {CommandArgs} a @returns {any} */
const cordIn = (c, a) => {
  const T = NT(), g = /** @type {RackHere} */ (rackHere(c)).g;
  if (a.out != null && a.in != null) { const f = g.nodes.find((/** @type {any} */ n) => n.id === a.from), t = g.nodes.find((/** @type {any} */ n) => n.id === a.to); return f && t && T[f.type].outs[a.out] && T[t.type].ins[a.in] ? a : { why: 'The rack has no such jacks' }; }
  const r = panels(c, a), f = RK().named(r, a.from, 'out'), t = RK().named(r, a.to, 'in'); if (f.why || t.why) return { why: f.why || t.why };
  const no = RK().clash(f.jack, t.jack); if (no) return { why: no === 'joint' ? 'A square jack is a joint, and goes only into another' : 'That output carries many bands at once, and goes only into its like' };
  return { from: f.jack.node, out: f.jack.port, to: t.jack.node, in: t.jack.port, cord: f.module === t.module };
};
/** the cords to be pulled @param {CommandCtx} c @param {CommandArgs} a @returns {any} */
const pulled = (c, a) => {
  if (a.cords) return a; if (!a.at) return { why: 'Say which input, as its panel does: VCA IN 1' };
  const r = panels(c, a), t = RK().named(r, a.at, 'in'), l = t.why ? [] : RK().cablesAt(r, t.jack); return t.why || !l.length ? { why: t.why || `Nothing goes into ${t.module} ${t.jack.name}` } : { cords: l.map(RK().cordOf) };
};
/** a module by its name in the drawer @param {CommandCtx} c @param {string} name */
const titled = (c, name) => { const h = rackHere(c), l = h ? KS().seek(KS().shelves(h.g, { all: A.splModules || [], song: c.s }), name) : []; return l.length && KS().titleOf(l[0].d).toLowerCase().includes(name.trim().toLowerCase()) ? l[0].d : null; };
const heard = new WeakMap(), MOVES = 0.02; // (less than that is no movement one hears)
/** where the sound of a patch stops (kept: a patch is not listened to twice) @param {any} g */
const whySilent = g => { if (!heard.has(g)) heard.set(g, RK().why(g)); return heard.get(g); };
/** the same in one sentence @param {any} w @param {any} g */
const sayWhy = (w, g) => {
  if (!w) return msg('rack-why-sounds');
  if (w.kind === 'out') return msg('rack-why-out');
  if (w.kind === 'module') return msg('rack-why-module', { module: w.module });
  if (w.kind === 'cable') return msg('rack-why-cable', { module: w.module, part: w.part });
  if (w.kind === 'knob') return msg('rack-why-knob', { module: w.module, part: w.part, value: w.knob ? shownAt(w, g) : '' });
  return msg('rack-why-sounds');
};
const shownAt = (/** @type {any} */ w, /** @type {any} */ g) => { const d = RK().dial(w.knob, WH().nodeOf(g, w.knob.node).type, w.module), v = w.knob.value * d.scale; return `${Math.abs(v) < 10 ? Math.round(v * 100) / 100 : Math.round(v)}${/^[%x]$/.test(d.unit) ? '' : d.unit ? ' ' : ''}${d.unit}`; };
/** what would mend it @param {CommandCtx} c */
/** @type {(c: any) => any[]} */ const mend = c => {
  const h = rackHere(c), w = h && whySilent(h.g); if (!h || !w) return [];
  const r = RK().rackOf(h.g), why = sayWhy(w, h.g), full = (/** @type {any} */ m, /** @type {any} */ j) => `${m} ${j.name}`;
  if (w.kind === 'knob') { const d = RK().dial(w.knob, WH().nodeOf(h.g, w.knob.node).type, w.module), value = w.knob.def > w.knob.value ? w.knob.def * d.scale : (d.curve === 'log' ? Math.sqrt(d.min * d.max) : d.min + (d.max - d.min) * 0.7); return [{ command: 'rack.param', args: { name: `${w.module} ${w.part}`, value: Math.round(value * 100) / 100 }, why }]; }
  if (!w.jack) return [];
  // (what is there and goes nowhere, nearest the way out; for an input that only opens, an envelope or the key)
  const used = new Set(r.cables.map((/** @type {any} */ x) => x.a)), before = r.modules.filter((/** @type {any} */ m) => m.name !== w.module && m.name !== 'OUT' && m.name !== 'KEYS' && !used.has(m.name));
  const group = (/** @type {string} */ m) => h.g.case?.mods?.[m]?.group || '', opens = w.gate && !/^IN/.test(w.part) || /^(GATE|TRIG)/.test(w.part);
  const own = before.filter((/** @type {any} */ m) => (group(m.name) === 'CONTROL') === opens && RK().wayOf(m, 'out')).at(-1) || (opens ? null : r.modules.find((/** @type {any} */ m) => group(m.name) === 'SOURCE')), keys = r.modules.find((/** @type {any} */ m) => m.name === 'KEYS');
  const from = own ? full(own.name, RK().wayOf(own, 'out')) : opens && keys ? full('KEYS', keys.jacks.find((/** @type {any} */ j) => j.name === 'GATE') || keys.jacks[0]) : '';
  const to = `${w.module} ${w.part}`; return [{ command: 'rack.wire', args: { ...(from ? { from } : {}), to }, ...(from ? {} : { ask: ['from'] }), why }];
};
/** the same for a page: { why, mend }, or null when it sounds @param {number} t */
/** @type {any} */ (A).rackWhy = t => { const s = M.song, c = { ...C.ctx(), s, t, tr: s.tracks[t] }, h = rackHere(c), w = h && whySilent(h.g), m = w && mend(c)[0]; return w && h ? { why: sayWhy(w, h.g), mend: m && !m.ask ? [m.command, m.args] : null } : null; };
const machineOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const h = rackHere(c), x = h && WH().at(h.g, a.name); return x && x.whole.machine ? WH().headOf(x.node) : ''; };
/** a lab that stands in the rack (os/core/rack-lab.js), when the command is one of its own @param {CommandCtx} c @param {CommandArgs} a */
const labOf = (c, a) => { const h = rackHere(c), x = h && WH().at(h.g, a.name), lab = x && window.S88RackLabs && window.S88RackLabs.of(x.whole); return lab && String(a.run).startsWith(lab.id + '.') && lab.known(String(a.run).slice(lab.id.length + 1)) ? { lab, x } : null; };
const CORNER = { corner: 'int?' }, pick = (/** @type {() => number} */ r, /** @type {any[]} */ l) => l[Math.floor(r() * l.length)];
/** a rack of ui/spl/racks, run: what it built, or why not @param {string} id @returns {Promise<any>} */
const builtRack = async id => { if (!/^[a-z0-9-]+$/.test(id)) return 'No rack called ' + id; const src = await L.fetchText('spl/racks/' + id + '.spl'); if (!src) return 'No rack called ' + id; const b = await RK().run(src, { lib: (/** @type {string} */ n) => A.splHost.lib(n) }); return b.ok && b.built.length ? b.built[0] : b.error || id + ' made no voice'; };
A.builtRack = builtRack;
/** a whole instrument put in rack G (os/core/rack-whole.js) @param {any} g @param {any} whole */
const wholeInto = async (g, whole, patch = null) => { const b = whole.machine ? { graph: WT().bare(whole.id), inserts: [], patch: {}, mode: 3 } : await builtRack(whole.rack), x = typeof b === 'string' ? null : WH().join(g, b, patch); return x ? { ok: true, ...x, inserts: b.inserts, built: b } : { ok: false, error: typeof b === 'string' ? b : whole.title + ' could not be made' }; };
/** a module put in rack G is in no other's way: a jack of the rack that it goes to by itself, OUT's, keeps what was in it, and what was
 * there is heard until it is patched elsewhere (rack-passes.js, normals) @param {any} g @param {any} next */
const beside = (g, next) => {
  const T = NT(), had = new Set(g.nodes.map((/** @type {any} */ n) => n.id)), by = new Map(next.nodes.map((/** @type {any} */ n) => [n.id, n])), at = (/** @type {any} */ w) => typeof w.in === 'number' ? w.in : T[by.get(w.to).type].ins.findIndex((/** @type {any[]} */ q) => q[0] === w.in);
  const was = O.clone(g.wires).filter((/** @type {any} */ w) => by.has(w.to)), more = next.wires.filter((/** @type {any} */ w) => !had.has(w.from) || !had.has(w.to)), met = was.filter((/** @type {any} */ w) => more.some((/** @type {any} */ x) => x.to === w.to));
  for (const w of met) if (more.some((/** @type {any} */ x) => x.to === w.to && !x.normal)) w.normal = 1;
  // (a side alone is heard on both: now that the other has something, it needs a cord of its own)
  for (const id of new Set(met.map((/** @type {any} */ w) => w.to))) for (const k of [0, 1]) if (by.get(id).type === 'OUT' && more.some((/** @type {any} */ w) => w.to === id && at(w) === 1 - k) && !was.some((/** @type {any} */ w) => w.to === id && at(w) === 1 - k))
    was.push(...met.filter((/** @type {any} */ w) => w.to === id && at(w) === k).map((/** @type {any} */ w) => ({ ...w, in: T.OUT.ins[1 - k][0] })));
  next.wires = was.concat(more);
};
/** the words for an instrument whose own way with the keys is not the track's, which it follows beside another */
const asTrack = (/** @type {string} */ name, /** @type {any} */ b, /** @type {any} */ tr) => { if ((b.mode === 1) !== (tr.mode === 1) && (b.mode === 1 || b.patch.voices)) Host.say(name + (tr.mode === 1 ? ' plays one note at a time here, as its track does' : ' plays several notes at once here, as its track does')); };
/** how far a knob goes, in its node's own numbers: what VARY may do with it (nothing, to a level, a pitch or a count of beats) @param {any} g @param {any} n @param {string} p */
const reachOf = (g, n, p) => {
  const label = n.knobs[p]; if (/^(LEVEL|MASTER|VOLUME|SMOOTH|TUNE|TRANSPOSE|PITCH|FINE|OCTAVE|BEATS|STEPS|CV|STEP|ROOT)/.test(label)) return null;
  const T = NT()[n.type].params.find((/** @type {any[]} */ q) => q[0] === p), d = RK().dial({ name: label, node: n.id, param: p, value: n.p[p] ?? T[1], min: T[2], max: T[3], ...(n.dial && n.dial[p] ? { dial: n.dial[p] } : {}) }, n.type, n.mod);
  return d.kind === 'switch' || d.kind === 'choice' || d.names || d.step >= 1 && d.max - d.min < 17 ? null : { lo: Math.max(T[2], d.min / d.scale), hi: Math.min(T[3], d.max / d.scale), log: d.curve !== 'lin' };
};
C.defs('modular', [
  // EVEN: as loud as it was, so that a knob that is a level is heard as one
  // (a jack or a knob by the names on the panels, "VCA IN 1": what a person says. By node and port: what a page has in its hand)
  { id: 'rack.param', ...RACK, args: { node: 'str?', name: 'str', value: 'num', even: 'bool?', quick: 'bool?', ...CORNER }, label: 'A KNOB OF THE RACK', noIcon: 'drawn', tip: 'Turn a knob or a switch of the rack',
    words: ['turn', 'knob', 'set'], examples: [{ say: 'the filter lower', args: { name: 'LADDER CUTOFF', value: 2 } }],
    when: (c, a) => !!rackHere(c) && !knobOf(c, a).why, whyNot: (c, a) => rackHere(c) ? knobOf(c, a).why || '' : 'The track plays no rack',
    gen: (c, r) => { const k = pick(r, mods(c).flatMap(m => m.knobs)); return k ? { node: k.node, name: k.param, value: k.min + (k.max - k.min) * r(), even: true } : null; },
    run: (c, a) => { const k = knobOf(c, a); return rackEdit(c, a, g => { RK().param(g, NT(), { id: k.node, name: k.param, value: a.value / (k.scale || 1) }); }, { gain: a.even }); } },
  // (a knob a macro of the track rides is set there; the rest are in the patch, and go in together)
  { id: 'rack.knobs', ...RACK, args: { knobs: 'list', quick: 'bool?', ...CORNER }, label: 'KNOBS OF THE RACK', noIcon: 'a script', tip: 'Turn several knobs of the rack in one step. Each is { node, name, value }: the node is its id or the end of it, and the value what the patch keeps',
    examples: [{ say: 'the filter low and sharp', args: { knobs: [{ node: 'cutoff', name: 'v', value: 400 }, { node: 'emphasis', name: 'v', value: 0.8 }] } }], when: (c, a) => !!rackHere(c) && !knobsNo(c, a.knobs), whyNot: (c, a) => (rackHere(c) ? knobsNo(c, a.knobs) : 'The track plays no rack'),
    gen: (c, r) => { const k = pick(r, mods(c).flatMap(m => m.knobs)); return k ? { knobs: [{ node: k.node, name: k.param, value: k.min + (k.max - k.min) * r() }] } : null; }, run: (c, a) => A.rackKnobs(c, a.knobs, a) },
  { id: 'rack.lab', ...RACK, args: { name: 'str', p: 'list?', k: 'int?', value: 'num?', mix: 'num?', rows: 'list?', labClock: 'list?', quick: 'bool?', ...CORNER }, label: 'A LAB IN THE RACK', noIcon: 'drawn', tip: 'Set an effect of the labs that is a module of the rack: all its settings (p), or setting k, its mix, its rows of steps or its clocks',
    examples: [{ say: 'The lab half wet', args: { name: 'FILTERLAB', mix: 50 } }], when: (c, a) => !!rackHere(c) && !labNo(c, a), whyNot: (c, a) => (rackHere(c) ? labNo(c, a) : 'The track plays no rack'), needs: () => null, gen: (c, r) => { const m = pick(r, mods(c).filter(x => labIn(c, { name: x.name }))); return m ? { name: m.name, mix: Math.floor(r() * 101) } : null; },
    run: (c, a) => rackEdit(c, a, g => (FX().labSlot(g, a.name, a) ? undefined : refuse(msg('labs-full'), !!a.quick))) },
  { id: 'rack.juice', ...RACK, args: { value: 'num', quick: 'bool?', ...CORNER }, label: 'JUICE', noIcon: 'a slider', tip: 'What a real rack does to a sound: drive, fuller bass, oscillators that drift. 0 is none', gen: (c, r) => rackHere(c) ? { value: Math.floor(r() * 101) } : null,
    run: (c, a) => rackEdit(c, a, g => { g.juice = Math.max(0, Math.min(100, a.value)); }, { gain: true }) },
  // LIFTED: the cord as it was, when an end of it is moved. ADD: beside the cords in the jack. CORD: drawn, though both ends are one module's
  { id: 'rack.wire', ...RACK, args: { from: 'str', out: 'int?', to: 'str', in: 'int?', add: 'bool?', cord: 'bool?', lifted: 'obj?', ...CORNER }, label: 'PATCH A CORD', noIcon: 'drawn', tip: 'A cord from an output into an input',
    words: ['patch', 'connect', 'plug', 'cable'], examples: [{ say: 'the oscillator into the filter', args: { from: 'OSCILLATOR SAW', to: 'LADDER IN' } }],
    when: (c, a) => !!rackHere(c) && !cordIn(c, a).why, whyNot: (c, a) => rackHere(c) ? cordIn(c, a).why || '' : 'The track plays no rack',
    gen: (c, r) => { const j = mods(c).flatMap(m => m.jacks).filter((/** @type {any} */ x) => !x.kind || x.kind === 'a'), o = pick(r, j.filter(x => x.dir === 'out')), i = pick(r, j.filter(x => x.dir === 'in')); return o && i ? { from: o.node, out: o.port, to: i.node, in: i.port } : null; },
    run: (c, a) => { const w = cordIn(c, a); return rackEdit(c, a, g => { if (a.lifted) RK().unwire(g, NT(), a.lifted); RK().wire(g, NT(), { from: w.from, out: w.out, to: w.to, in: w.in, ...(a.add ? { add: 1 } : {}), ...(a.cord || w.cord ? { cord: 1 } : {}) }); }); } },
  { id: 'rack.unwire', ...RACK, args: { cords: 'list?', at: 'str?', ...CORNER }, label: 'PULL A CORD OUT', noIcon: 'drawn', tip: 'Take cords out of the rack: each { to, in, from, out }, or all in one input', words: ['unplug', 'disconnect'],
    examples: [{ say: 'what is in the first input of the VCA', args: { at: 'VCA IN 1' } }], when: (c, a) => !!rackHere(c) && !pulled(c, a).why, whyNot: (c, a) => rackHere(c) ? pulled(c, a).why || '' : 'The track plays no rack',
    gen: (c, r) => { const x = rackHere(c) && pick(r, RK().rackOf(/** @type {RackHere} */ (rackHere(c)).g).cables); return x ? { cords: [RK().cordOf(x)] } : null; },
    run: (c, a) => { const l = pulled(c, a).cords; return rackEdit(c, a, g => { for (const x of l) RK().unwire(g, NT(), x); }); } },
  { id: 'rack.read', ...RACK, writes: [], args: { name: 'str?' }, label: 'READ THE RACK', noIcon: 'words', tip: 'The modules and the cables between them; with a name, the jacks and the knobs of that module', goes: true, walk: 'it only reads', words: ['show', 'list', 'jacks', 'knobs', 'cables', 'patch'],
    examples: [{ say: 'what the filter has', args: { name: 'LADDER' } }], when: (c, a) => !!rackHere(c) && (!a.name || !!RK().moduleIn(panels(c, a), a.name).m), whyNot: (c, a) => rackHere(c) ? `There is no module ${a.name}. There is ${mods(c).map(m => m.name).join(', ')}` : 'The track plays no rack', gen: () => ({}),
    run: (c, a) => { const r = panels(c, a), m = a.name && RK().moduleIn(r, a.name).m, names = (/** @type {string} */ dir) => m.jacks.filter((/** @type {any} */ j) => j.dir === dir).map((/** @type {any} */ j) => j.name).join(', ');
      return /** @type {any} */ (m ? { in: names('in'), out: names('out'), knobs: m.knobs.map((/** @type {any} */ k) => `${k.name} ${shownAt({ knob: k, module: m.name }, /** @type {RackHere} */ (rackHere(c)).g)}`).join(', ') }
        : { modules: r.modules.map(x => x.name).join(', '), cables: r.cables.map(x => `${x.a} ${x.from.name} > ${x.b} ${x.to.name}`) }); } },
  { id: 'rack.why', ...RACK, writes: [], args: {}, label: 'WHY IS IT SILENT?', icon: 'ear', tip: 'Follow the cables back from the way out, and say where the sound stops', goes: true, words: ['no sound', 'silent', 'quiet', 'broken', 'nothing', 'hear'], gen: () => null, walk: 'it only listens',
    next: c => mend(c), run: c => { const h = /** @type {RackHere} */ (rackHere(c)), w = whySilent(h.g); const o = w ? null : RK().hear(h.g, { secs: 2 }); Host.say(o ? msg(o.moves > MOVES ? 'rack-why-moves' : 'rack-why-still') : sayWhy(w, h.g)); const m = mend(c)[0]; return /** @type {any} */ (w ? { module: w.module, part: w.part, ...(m && !m.ask ? { mend: [m.command, m.args] } : {}) } : { sounds: true }); } },
  // a module of the library (racks.json says which there are), or one written here (its SRC). SPOT: { row, x } in a case; else ROW, before BEFORE
  // EFFECT instead: an effect by its name, "HALL", as a module (os/core/rack-fx.js)
  { id: 'rack.module', outside: 'it waits for the library', ...RACK, args: { name: 'str?', def: 'obj?', effect: 'str?', from: 'str?', to: 'str?', instead: 'str?', row: 'int?', before: 'str?', spot: 'obj?', ...CORNER }, label: (c, a) => 'ADD ' + String(a.name || a.effect || (a.def || {}).title || 'A MODULE').toUpperCase(), icon: 'plus', tip: 'Add a module to the rack. It waits to be patched, or goes into the cord at TO, or in the place of another',
    words: ['module', 'insert', 'replace', 'swap'], examples: [{ say: 'a filter before the VCA', args: { name: 'LADDER', to: 'VCA IN 1' } }, { say: 'another filter in its place', args: { name: 'DIODE FILTER', instead: 'LADDER' } }],
    whyNot: (c, a) => !rackHere(c) ? 'The track plays no rack' : a.name ? `There is no module called ${a.name}` : 'Say which module, by its name',
    when: (c, a) => !!rackHere(c) && (!!a.name && !!titled(c, a.name) || !!a.effect || !!a.def && (!!WH().get(a.def.whole) || !!a.def.lib && !!a.def.fn)), gen: c => rackHere(c) ? { def: { lib: 'east', fn: 'oscillator', title: 'OSCILLATOR', args: ((A.splModules || []).find((/** @type {ModuleDef} */ m) => m.lib === 'east' && m.fn === 'oscillator') || { args: [] }).args } } : null,
    run: async (c, a) => {
      if (a.name) a = { ...a, def: titled(c, a.name) };
      const h = /** @type {RackHere} */ (rackHere(c)), t = c.t; A.rackError = '';
      const title = 'EURO ' + String(a.effect).toUpperCase(), fx = a.effect && FX().defs(M.song).find((/** @type {any} */ d) => d.title === title);
      if (a.effect && !fx) return refuse('There is no effect called ' + a.effect);
      const whole = a.def && WH().get(a.def.whole), here = cornerOf(h.g, a); if (whole && !here.case && !WH().list(here).length && here.nodes.some((/** @type {any} */ n) => n.mod)) return refuse('This cabinet takes its own modules. Put ' + whole.title + ' in a case'); WH().cased(here); // (beside a whole instrument: both stand in a case, and it stays as it is)
      const r = whole ? await wholeInto(here, whole, M.song.tracks[t].patch) : await RK().addModule(here, { title: 'MODULE', args: [], ...(fx || a.def) }, a.row || 0, (/** @type {string} */ n) => A.splHost.lib(n)); if (!r.ok) return refuse(r.error);
      const lone = WH().list(here)[0]; if (lone && r.inserts.length) return refuse((a.def.title || 'This module') + ' puts its effect on the whole track, ' + lone.name + ' too. Take EURO ' + r.inserts[0] + ', which hears only what is patched to it.');
      const now = M.song.tracks[t] && WT().rackOf(M.song, t); if (!now || (h.at ? now.e !== h.e : now.at || WT().front(M.song, t) !== WT().front(c.s, t))) return refuse('The rack has changed. Try it again');
      if (whole && !r.graph.case) WH().cased(r.graph);
      beside(here, r.graph);
      if (a.from || a.to || a.instead) { const no = RK().setIn(r.graph, r.name, a); if (no) return refuse(no); }
      if (whole && r.graph.case) r.graph.case = { ...r.graph.case, hp: Math.max(r.graph.case.hp, WH().size(whole).hp) }; // (a case never cuts an instrument off)
      if (r.graph.case) { const c0 = r.graph.case, last = () => Math.max(...KS().places(r.graph).list.map((/** @type {any} */ q) => q.row + (q.rows || 1))); if (c0.grow || whole) while (last() > r.graph.case.rows && r.graph.case.rows < 6) r.graph.case = { ...r.graph.case, rows: r.graph.case.rows + 1 };
        const m = (!a.spot || KS().move(r.graph, r.name, a.spot.row, a.spot.x)) && KS().places(r.graph).list.find((/** @type {any} */ q) => q.name === r.name); if (!m || m.row + (m.rows || 1) > r.graph.case.rows) return refuse('No room for ' + r.name + ' there. Take a module out, or choose a larger case.'); KS().fix(r.graph); }
      else if (a.row != null) RK().moveModule(r.graph, r.name, a.row, a.before);
      const next = folded(h.g, r.graph, a), full = FX().crowded(M.song, designAt({ ...c, s: M.song }, h), next); if (full) return refuse(full + '.');
      const e = WT().change(M.song, t, next); if (e.error) return refuse(e.error);
      if (whole && whole.machine) { // (its kit, as it left the shop, and no beat yet)
        await L.presetsReady('kits'); const kit = L.presetNamed('kits', whole.kit); if (!kit) return refuse(whole.title + ' has no kit'); const id = WH().headOf(WH().at(r.graph, r.name).node), s = O.applyAll(M.song, e.ops);
        e.ops.push(O.set(['tracks', t, 'units'], { ...(s.tracks[t].units || {}), [id]: WT().fresh(kit.kit) })); const why = WT().full(O.applyAll(M.song, e.ops)); return why ? refuse(why) : e.ops;
      }
      if (whole) { const why = WT().full(O.applyAll(M.song, e.ops)); if (why) return refuse(why); }
      const has = WT().holder(O.applyAll(M.song, e.ops), t); if (has) Host.say(msg('rack-tracks-keys', { name: has.mod }));
      // (springs or repeats the module brings: the machine's insert on the track, when it has none)
      const list = (M.song.tracks[t].inserts || []).filter((/** @type {any} */ q) => q && q.type !== 'OFF'), more = r.inserts.filter((/** @type {string} */ x) => !list.some((/** @type {any} */ q) => q.type === x)).map((/** @type {string} */ type) => M.insert({ type, rack: 1 }));
      if (whole) { // (its knobs stand where they stood; how the track takes its keys is the track's, for all that is on it)
        const tr = O.applyAll(M.song, e.ops).tracks[t], had = new Set((h.g.moves || []).map((/** @type {any} */ m) => m.slot)), stood = window.S88RackPasses.stand(r.graph, tr.patch.rack, m => !had.has(m.slot));
        if (r.graph.moves && JSON.stringify(stood) !== JSON.stringify(tr.patch.rack || [])) e.ops.push(O.set(['tracks', t, 'patch', 'rack'], stood));
        asTrack(r.name, r.built, tr); }
      if (list.length + more.length > 15) return refuse('The grid holds 15 effects.');
      return more.length ? e.ops.concat(A.insertOps(t, () => more.concat(list), M.song)) : e.ops; } },
  { id: 'rack.remove', ...RACK, args: { name: 'str', ...CORNER }, label: (c, a) => 'REMOVE ' + (a.name || 'A MODULE'), icon: 'trash', tip: 'Take a module out of the rack, and every cord of it', when: (c, a) => named(c, a.name), whyNot: c => rackHere(c) ? 'The rack has no such module' : 'The track plays no rack',
    gen: (c, r) => { const m = pick(r, mods(c).filter(x => x.face)); return m ? { name: m.name } : null; }, run: (c, a) => rackEdit(c, a, g => RK().removeModule(g, a.name)) },
  // the parts a whole instrument is built of, each a module in its place (os/core/rack-whole.js)
  { id: 'rack.apart', ...RACK, args: { name: 'str', ...CORNER }, label: 'TAKE IT APART', noIcon: 'its label', tip: 'Put the modules this instrument is built of in its place', when: (c, a) => { const h = rackHere(c), x = h && WH().at(h.g, a.name); return !!x && !!x.node.inner; }, whyNot: c => rackHere(c) ? 'It is one circuit, with no modules to take apart' : 'The track plays no rack', needs: () => null,
    gen: c => { const h = rackHere(c), x = h && WH().list(h.g).find((/** @type {any} */ q) => q.node.inner); return x ? { name: x.name } : null; }, run: (c, a) => { let why = '', fx = /** @type {any[]} */ ([]); const r = rackEdit(c, a, g => { const x = WH().at(g, a.name); fx = O.clone((x && x.node.fx) || []); why = WH().apart(g, a.name); if (why) return false; KS().fix(g); }); if (why) return refuse(why);
      // (its own effects have no module to be in: they are the track's)
      const had = (c.tr.inserts || []).filter((/** @type {any} */ q) => q && q.type !== 'OFF'), next = fx.concat(had);
      return r && fx.length ? r.concat(next.length <= 15 ? A.insertOps(c.t, () => next, c.s) : [O.set(['tracks', c.t, 'inserts'], next)]) : r; } },
  // the controls of a drawn face, by the names the drawing gives them (os/core/lab-synthbook.js): { bright: 0.5 }. What each sets is beside the drawing
  { id: 'rack.face', ...RACK, args: { name: 'str', set: 'obj', quick: 'bool?' }, label: (c, a) => String(a.name || 'ITS CONTROLS'), noIcon: 'drawn', tip: 'Turn the controls of an instrument\'s own face', when: (c, a) => { const h = rackHere(c), x = h && WH().at(h.g, a.name); return !!x && WH().faced(x.whole) && !!WH().lab(x.whole); }, whyNot: 'The rack has no such instrument', needs: () => null,
    gen: () => null, run: (c, a) => { const h = /** @type {RackHere} */ (rackHere(c)); A.rackError = ''; const x = WH().at(h.g, a.name), r = WH().lab(x.whole).turned(c.s, c.t, h.at, x, a.set, !!a.quick); return r.error ? refuse(r.error, !!a.quick) : r.ops; } },
  { id: 'rack.tune', ...RACK, args: { name: 'str' }, label: 'ITS TUNE IN A PATTERN', icon: 'down', tip: 'The tune of an instrument\'s own page, or its steps, as a new pattern of the track', when: (c, a) => { const h = rackHere(c), x = h && WH().at(h.g, a.name); return !!x && !!x.whole.page && !x.whole.lab && !!window.S88SynthbookLab && !!window.S88SynthbookLab.tuneAt(x); }, whyNot: 'The rack has no such instrument, or it has no tune', needs: () => null,
    gen: () => null, run: (c, a) => { const x = WH().at(/** @type {RackHere} */ (rackHere(c)).g, a.name), q = window.S88SynthbookLab.tuneAt(x); return /** @type {any} */ (A).labNotes(c.t, x.name, q.notes, q.len); } },
  // a drum machine in the rack is a track (os/core/rack-tracks.js): any command of a track or its pattern, done to that one. A lab in it
  // (os/core/rack-lab.js) takes its own: name="DRONE LAB" run="drone.connect" args={lfo: 1, to: "v1.x"}
  { id: 'rack.inside', ...RACK, writes: ['micro', 'tables', 'tracks', 'scenes'], args: { name: 'str', run: 'str', args: 'obj?' }, label: (c, a) => String(a.name || 'INSIDE A MACHINE'), noIcon: 'drawn', tip: 'A command done to a drum machine that stands in the rack, or to the Drone Lab: a step, a knob, a kit, an effect', when: (c, a) => !!labOf(c, a) || !!machineOf(c, a) && !!C.get(a.run) && a.run !== 'rack.inside', whyNot: (c, a) => machineOf(c, a) ? 'There is no command ' + a.run : WH().at((rackHere(c) || { g: { nodes: [] } }).g, a.name) ? a.run + ' cannot be done to ' + a.name + ' in a rack' : 'The rack has no such instrument', needs: () => null, gen: () => null,
    run: (c, a, o) => {
      const own = labOf(c, a); if (own) { const h = /** @type {RackHere} */ (rackHere(c)); A.rackError = ''; const r = own.lab.act(c.s, h.at, own.x, a.run.slice(own.lab.id.length + 1), a.args || {}); return r.error ? refuse(r.error) : r.ops; }
      const id = machineOf(c, a), was = M.song, spec = /** @type {any} */ (C.get(a.run)), args = a.args || {}; let r = /** @type {any} */ (null); A.rackError = ''; const bad = C.checkArgs(a.run, args); if (bad.length) return refuse(bad.join('; '));
      M.song = WT().seen(was, c.t, id); try { const x = C.ctx(); if (spec.when && !spec.when(x, args)) return refuse(typeof spec.whyNot === 'function' ? spec.whyNot(x, args) : spec.whyNot || a.run + ' cannot be done to ' + a.name); r = spec.value ? C.setValue(spec, x, args) : spec.run(x, args, o); } finally { M.song = was; }
      if (r && typeof r.then === 'function') return refuse(a.run + ' cannot be done to ' + a.name + ' in a rack'); if (!Array.isArray(r)) return r;
      try { return WT().back(was, c.t, id, r); } catch (e) { return refuse(/** @type {Error} */ (e).message); } } },
  { id: 'rack.keys', ...RACK, args: { name: 'str?' }, label: (c, a) => msg('rack-tracks-give', { name: a.name || 'x' }), noIcon: 'its label', tip: 'What the keys and the piano roll of the track play: a drum machine in its rack, or, with no name, the other modules', when: (c, a) => { const h = rackHere(c); return !!h && !!h.at && WT().has(h.g) && (a.name ? !!machineOf(c, a) : h.g.nodes.some((/** @type {any} */ n) => n.mod && !WT().isTrack(n))) && WT().front(c.s, c.t) !== (a.name ? machineOf(c, a) : WT().RACK); }, whyNot: 'It has the keys already, or the rack has nothing of that name', needs: () => null, gen: () => null,
    run: (c, a) => WT().keys(c.s, c.t, a.name ? machineOf(c, a) : WT().RACK) },
  // another of an instrument's own programs, put in it where it stands: its knobs, and what is patched to it stays
  { id: 'rack.program', ...RACK, args: { name: 'str', id: 'str' }, label: (c, a) => String(a.id || 'A PROGRAM').replace(/-/g, ' ').toUpperCase(), noIcon: 'its keys', tip: 'Another of the instrument\'s own programs', when: (c, a) => { const h = rackHere(c); return !!h && !!WH().at(h.g, a.name) && !!a.id; }, whyNot: 'The rack has no such instrument', needs: () => null, gen: () => null,
    run: async (c, a) => {
      const h = /** @type {RackHere} */ (rackHere(c)), t = c.t; A.rackError = ''; const b = await builtRack(a.id); if (typeof b === 'string') return refuse(b); const now = rackHere({ ...c, s: M.song, t, tr: M.song.tracks[t] }); if (!now || now.e !== h.e) return refuse('The rack has changed. Try it again');
      const g = O.clone(now.g), why = WH().program(g, a.name, b.graph); if (why) return refuse(why); WH().at(g, a.name).node.program = a.id;
      // (an instrument alone on its track sets how the track plays, as when it is put there. One of several leaves the track as it is, and is as loud beside the others as it is alone)
      const x = WH().at(g, a.name), head = WH().headOf(x.node), alone = WH().list(g).length === 1, tr = M.song.tracks[t], mono = !!x.node.mono; if (b.mode === 1) x.node.mono = 1; else delete x.node.mono; if (!alone) WH().fit(x.node, b, tr.patch); else { delete x.node.hand; delete x.node.trim; }
      const e = RK().editOps(M.song, now.at, g); if (e.error) return refuse(e.error); const patch = O.clone(O.applyAll(M.song, e.ops).tracks[t].patch), first = window.S88D.initPatch(); patch.rack = window.S88RackPasses.stand(g, patch.rack, m => m.node.startsWith(head + '.') || m.node.startsWith(head + WH().SEP));
      if (alone) for (const k of ['gain', 'glide', 'glideMode', 'voices', 'keep', 'priority', 'again']) { const v = b.patch[k] ?? first[k]; if (v == null) delete patch[k]; else patch[k] = v; } else asTrack(a.name, b, tr);
      if (alone && b.op) Object.assign(patch.ops[now.at.op].env, { a: b.op.a, d: b.op.d, s: b.op.s, r: b.op.r });
      const mode = !alone || tr.mode > 1 ? tr.mode : b.mode === 1 ? 1 : mono || b.patch.voices ? 0 : tr.mode;
      return e.ops.concat([O.set(['tracks', t, 'patch'], patch)], mode === tr.mode ? [] : [O.set(['tracks', t, 'mode'], mode)]); } },
  // X: a place in a case, in HP
  { id: 'rack.move', ...RACK, args: { name: 'str', row: 'int', before: 'str?', x: 'int?', ...CORNER }, label: (c, a) => 'MOVE ' + (a.name || 'A MODULE'), noIcon: 'drawn', tip: 'Move a module along its row, or to another', when: (c, a) => named(c, a.name), whyNot: c => rackHere(c) ? 'The rack has no such module' : 'The track plays no rack',
    gen: (c, r) => { const h = rackHere(c), m = pick(r, mods(c).filter(x => x.face)); return m && h && !h.g.case ? { name: m.name, row: Math.floor(r() * 3) } : null; }, run: (c, a) => rackEdit(c, a, g => g.case && a.x != null ? KS().move(g, a.name, a.row, a.x) : RK().moveModule(g, a.name, a.row, a.before)) },
  { id: 'rack.look', ...RACK, args: { name: 'str', ...CORNER }, label: (c, a) => 'COLOUR ' + (a.name || ''), noIcon: 'a choice', tip: 'The colour of the rack\'s panels', when: (c, a) => { const h = rackHere(c); return !!h && (h.g.looks || []).some((/** @type {any} */ l) => l.name === a.name); }, whyNot: 'The rack has no such colour',
    gen: (c, r) => { const h = rackHere(c), l = h && pick(r, h.g.looks || []); return l ? { name: l.name } : null; }, run: (c, a) => rackEdit(c, a, g => { g.look = a.name; }) },
  { id: 'rack.case', ...RACK, args: { size: 'obj', ...CORNER }, label: 'CASE', noIcon: 'a choice', tip: 'The size of the rack\'s case: { rows, hp, depth }', gen: (c, r) => rackHere(c) ? { size: O.clone(pick(r, KS().CASES)) } : null, run: (c, a) => rackEdit(c, a, g => { KS().start(g, a.size); }) },
  // a drawn instrument is closed, as a plug-in is. Opened, it stands whole in a case with room beside it, and every jack of it is there to patch
  { id: 'rack.open', ...RACK, args: {}, label: () => msg('rack-open'), noIcon: 'its label', tip: () => msg('rack-open-tip'), when: c => { const h = rackHere(c); return !!h && !h.g.case && WH().list(h.g).length > 0; }, whyNot: c => (rackHere(c) ? msg('rack-open-is') : 'The track plays no rack'), needs: () => null,
    gen: () => ({}), run: c => rackEdit(c, {}, g => { WH().cased(g); }, { whole: true }) },
  { id: 'rack.slider', ...RACK, args: { id: 'str', dir: 'str', port: 'int', side: 'str', line: 'int', ...CORNER }, label: (c, a) => a.line ? 'TO LINE ' + a.line : 'OFF THE LINES', noIcon: 'drawn', tip: 'A matrix slider moved to a line, or to 0, off', when: c => !!(rackHere(c) || { g: {} }).g.matrix, whyNot: 'Only a matrix rack has lines', needs: () => null,
    gen: () => null, run: (c, a) => rackEdit(c, a, g => MX().slider(g, { id: a.id, dir: a.dir, port: a.port, side: a.side, line: a.line })) },
  { id: 'rack.link', ...RACK, args: { row: 'int', side: 'str', line: 'int', on: 'bool', ...CORNER }, label: (c, a) => (a.on ? 'LINK' : 'PART') + ' LINE' + (a.line == null ? '' : ' ' + a.line), noIcon: 'drawn', tip: 'Join a matrix line to the row below, or part them', when: c => !!(rackHere(c) || { g: {} }).g.matrix, whyNot: 'Only a matrix rack has lines', needs: () => null,
    gen: () => null, run: (c, a) => rackEdit(c, a, g => MX().link(g, { row: a.row, side: a.side, line: a.line, on: a.on })) },
  // a sequencer goes to stage K at the next pulse and stays there
  { id: 'rack.stage', ...RACK, args: { node: 'str', k: 'int', quick: 'bool?', ...CORNER }, label: (c, a) => 'STAGE' + (a.k == null ? '' : ' ' + a.k), noIcon: 'drawn', tip: 'Hold the sequencer on one stage', when: (c, a) => { const h = rackHere(c); return !!h && a.k > 0 && a.k < 9 && h.g.nodes.some((/** @type {any} */ n) => n.id === a.node && n.type === 'STEPS'); }, whyNot: 'The rack has no such sequencer', needs: () => null,
    gen: (c, r) => { const h = rackHere(c), n = h && h.g.nodes.find((/** @type {any} */ q) => q.type === 'STEPS'); return n ? { node: n.id, k: 1 + Math.floor(r() * 8) } : null; },
    run: (c, a) => rackEdit(c, a, g => { const n = g.nodes.find((/** @type {any} */ q) => q.id === a.node), put = (/** @type {string} */ name, /** @type {number} */ value) => RK().param(g, NT(), { id: a.node, name, value }); for (let i = 1; i <= 8; ++i) put('play' + i, i === a.k ? 1 : 0);
      if (a.k > (n.p && n.p.count != null ? n.p.count : 8)) put('count', 8); }, { gain: true }) }, // (one past the last it goes round can still be heard)
  { id: 'rack.patch', ...RACK, args: { entry: 'obj' }, label: 'THE RACK\'S PATCH', noIcon: 'a script', tip: 'Put a whole patch in the rack: a design as the song keeps it', when: (c, a) => !!(rackHere(c) || {}).at && !!a.entry && a.entry.tool === 'VOICE' && !!a.entry.graph, whyNot: c => rackHere(c) ? 'That is not a voice design' : 'The track plays no rack',
    gen: c => { const h = rackHere(c); return h ? { entry: O.clone(h.e) } : null; }, run: (c, a) => { const h = /** @type {RackHere} */ (rackHere(c)); return h.e === a.entry ? [] : [O.set(['micro', h.at.design], a.entry)]; } },
  { id: 'rack.aux', ...RACK, writes: ['buses', 'tracks'], args: { k: 'int', to: 'int' }, label: (c, a) => 'AUX OUTPUT ' + ((a.k | 0) + 1), noIcon: 'a choice', tip: 'Where an AUX OUT of the rack goes: 0 its main output, or a bus', when: (c, a) => !!rackHere(c) && a.k >= 0 && a.k < 4 && a.to >= 0 && a.to <= Math.min((c.s.buses || []).length + 1, M.MAX_BUSES), whyNot: c => rackHere(c) ? 'No such output, or no such bus' : 'The track plays no rack',
    gen: (c, r) => rackHere(c) ? { k: Math.floor(r() * 4), to: Math.floor(r() * ((c.s.buses || []).length + 1)) } : null, run: (c, a) => RK().auxOps(c.s, c.t, a.k, a.to) },
  { id: 'rack.effect', ...RACK, args: { t: 'int' }, label: 'RACK AS EFFECT', noIcon: 'a choice', tip: 'Hang the rack on a track as an effect. Its TRACK IN hears that track',
    when: (c, a) => { const h = rackHere(c), x = c.s.tracks[a.t]; return !!h && !!x && h.g.nodes.some((/** @type {any} */ n) => n.type === 'KEY') && A.insertFree(x.inserts || []) < 15; },
    whyNot: (c, a) => { const h = rackHere(c), x = c.s.tracks[a.t]; return !h ? 'The track plays no rack' : !h.g.nodes.some((/** @type {any} */ n) => n.type === 'KEY') ? 'A rack with a TRACK IN module can hang on a track as an effect' : !x ? 'No such track' : 'The grid holds 15 effects.'; }, needs: () => null,
    gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }),
    run: (c, a) => {
      const h = /** @type {RackHere} */ (rackHere(c)), full = FX().crowded(c.s, h.at.design, h.g, a.t); if (full) return refuse(full + '.');
      return A.insertOps(a.t, list => { list[A.insertFree(list)] = HS().effectOf(c.s, h.at.design); return list; }, c.s); } },
  // eight patches of the rack, one a corner of a cube, mixed by where the point stands (docs/RACK-CUBE.md)
  { id: 'rack.cube', ...RACK, args: {}, label: 'CUBE', noIcon: 'its label', tip: 'Eight patches of this rack, one on each corner of a cube', when: c => { const h = rackHere(c); return !!h && !h.g.cube && !WT().has(h.g); }, whyNot: c => rackHere(c) ? (WT().has(/** @type {RackHere} */ (rackHere(c)).g) ? 'A drum machine has one patch, not eight' : 'The rack is a cube already') : 'The track plays no rack', gen: () => ({}), run: c => rackEdit(c, {}, g => { C8().start(g); }, { whole: true }) },
  { id: 'rack.flat', ...RACK, args: CORNER, label: 'ONE PATCH', noIcon: 'its label', tip: 'Keep only one corner of the cube', when: c => !!(rackHere(c) || { g: {} }).g.cube, whyNot: 'Only a rack that is a cube', needs: c => rackHere(c) && C.when('rack.cube', {}) ? ['rack.cube', {}] : null, gen: (c, r) => ({ corner: Math.floor(r() * 8) }),
    run: (c, a) => rackEdit(c, a, g => { const out = C8().flat(g, a.corner || 0); delete g.cube; Object.assign(g, out); }, { whole: true }) },
  { id: 'rack.copy', ...RACK, args: { from: 'int', to: 'int' }, label: 'COPY CORNER', noIcon: 'a choice', tip: 'Copy one corner of the cube to another', when: (c, a) => !!(rackHere(c) || { g: {} }).g.cube && a.from !== a.to && [a.from, a.to].every(k => k >= 0 && k < 8), whyNot: 'Two corners of a rack that is a cube, 0 to 7', needs: c => rackHere(c) && C.when('rack.cube', {}) ? ['rack.cube', {}] : null,
    gen: (c, r) => { const from = Math.floor(r() * 8); return { from, to: (from + 1 + Math.floor(r() * 7)) % 8 }; }, run: (c, a) => rackEdit(c, a, g => { C8().copy(g, a.from, a.to); }, { whole: true }) },
  // as many of its knobs as the voice has room to mix: all, then fewer
  { id: 'rack.vary', ...RACK, args: { amount: 'num?', ...CORNER }, label: (c, a) => 'VARY CORNER ' + ((a.corner || 0) + 1), noIcon: 'its label', tip: 'Move the knobs of one corner at random, by up to a third of their reach', when: c => !!(rackHere(c) || { g: {} }).g.cube, whyNot: 'Only a rack that is a cube', needs: c => rackHere(c) && C.when('rack.cube', {}) ? ['rack.cube', {}] : null, gen: (c, r) => ({ corner: Math.floor(r() * 8) }),
    run: (c, a) => {
      const h = /** @type {RackHere} */ (rackHere(c)), all = new Map(); A.rackError = '';
      for (const part of [1, 0.6, 0.35, 0.2, 0.1, 0.05]) {
        const some = new Map(), out = /** @type {any} */ (C8().vary(h.g, a.corner || 0, a.amount || 0.35, (n, p) => { const key = n.id + '.' + p; if (!all.has(key)) all.set(key, reachOf(h.g, n, p)); if (!some.has(key)) some.set(key, C.dice() < part); return some.get(key) ? all.get(key) : null; }));
        const r = RK().editOps(c.s, h.at, out); if (!r.error) return r.ops;
      }
      return refuse('This voice has no room for more knobs that differ.'); } },
]);

// Associate a library write with its recorded op. SPL may group several of these.
// Only restore a copy if it is still ours (another tab may have replaced it).
const keeps = new WeakMap();
/** @param {string} why @param {Op[]} recorded */
function replay(why, recorded) {
  for (const op of why === 'undo' ? recorded.slice().reverse() : recorded) {
    // (a rename is two: one name taken away, one put there)
    for (const r of [keeps.get(op) || []].flat()) {
      const [from, to] = why === 'undo' ? [r.item, r.before] : [r.before, r.item], name = (r.item || r.before).name;
      const current = HS().kept(name);
      if (current?.src === from?.src) HS().replace(name, to);
    }
  }
}
/** OPS done with CHANGES to the instruments kept in this browser, as one step: [{ before, item }], each null for none. False: neither was done */
A.keepWith = (ops, changes, options = {}) => {
  const { label, history, played, merge } = options, back = () => changes.forEach((/** @type {any} */ r) => HS().replace((r.item || r.before).name, r.before));
  for (const r of changes) if (HS().replace((r.item || r.before).name, r.item)) { back(); return refuse(msg('rack-make-full')); }
  if (!ops.length) return true;
  keeps.set(ops[0], changes);
  if (window.S88Doc.dispatch(ops, { label, merge, history: !played && history !== false })) return true;
  back(); return false;
};
A.cancelInstruments = recorded => {
  replay('undo', recorded);
  for (const op of recorded) keeps.delete(op);
};
window.S88Doc.listeners.push((why, ops, recorded) => {
  if (why === 'undo' || why === 'redo') replay(why, recorded);
  else if (recorded.length && keeps.has(ops[0])) {
    window.S88Doc.noted.add(recorded[0]);
    keeps.set(recorded[0], keeps.get(ops[0]));
  }
});
// ======================================================================= what a rack would do now
C.hints('modular', c => {
  const h = rackHere(c); if (!h || !h.g.case || WH().list(h.g).length || !C.help.asked.slice(-3).some((/** @type {any} */ q) => /^(rack|op\.modular)/.test(q.command))) return []; // (to somebody at the rack)
  const l = /** @type {any[]} */ (mend(c)), r = RK().rackOf(h.g), used = new Set(r.cables.flatMap((/** @type {any} */ x) => [x.a, x.b])), name = (/** @type {any} */ m) => m.name;
  const loose = r.modules.filter((/** @type {any} */ m) => !used.has(name(m)) && m.jacks.length && name(m) !== 'KEYS').at(-1); if (l.length) return l;
  const vca = r.modules.find((/** @type {any} */ m) => m.jacks.some((/** @type {any} */ j) => j.dir === 'in' && j.wired && /^IN/.test(j.name)) && h.g.case.mods?.[name(m)]?.group === 'SHAPE');
  const has = (/** @type {string} */ g) => r.modules.find((/** @type {any} */ m) => h.g.case.mods?.[name(m)]?.group === g), f = has('FILTER');
  if (loose) { // (what moves things goes to the filter, an envelope to the level)
    const osc = r.modules.find((/** @type {any} */ m) => m.jacks.some((/** @type {any} */ j) => j.dir === 'in' && j.name === 'V/OCT')), pitch = osc ? `${name(osc)} V/OCT` : '', cv = (/** @type {any} */ m) => m && m.jacks.some((/** @type {any} */ j) => j.dir === 'in' && j.name === 'CV 1') ? `${name(m)} CV 1` : '', to = /^ENVELOPE/.test(name(loose)) ? cv(vca) : /LFO/.test(name(loose)) ? cv(f || vca) : /^SEQUENCER/.test(name(loose)) ? pitch : '';
    return [{ command: 'rack.wire', args: { from: name(loose), ...(to && { to }) }, ...(to ? {} : { ask: ['to'] }), why: `${name(loose)} has no cable` }];
  }
  if (!f && vca) l.push({ command: 'rack.module', args: { name: 'LADDER', to: name(vca) }, why: 'A filter would give the tone a shape' });
  if (vca && !r.modules.some((/** @type {any} */ m) => /^ENVELOPE/.test(name(m)))) l.push({ command: 'rack.module', args: { name: 'ENVELOPE', to: `${name(vca)} CV 1` }, why: 'It starts and stops with the key. An envelope would shape each note' });
  if (f && !r.modules.some((/** @type {any} */ m) => /LFO/.test(name(m)))) l.push({ command: 'rack.module', args: { name: 'LFO', to: `${name(f)} CV 1` }, why: 'Nothing moves by itself' });
  return l;
});

// the rules of the song about racks (os/app/wakes.js asks them where there is one)
/** @type {any} */ (A).rackRules = [
// (a whole instrument in a song from before those had jacks has its plate as soon as it is read: S88Wholes.adopt)
(/** @type {any} */ was, /** @type {any} */ song) => {
  if (was?.micro === song.micro) return null;
  const old = (song.micro || []).flatMap((e, i) => { if (!e || !e.graph || e === was?.micro?.[i] || !Array.isArray(e.graph.nodes)) return []; const g = WH().adopt(e.graph); return g === e.graph ? [] : [O.set(['micro', i, 'graph'], g)]; });
  return old.length ? old : null;
},
// A machine that is in no rack any more takes its beats with it, and one there is no room for is refused, whatever put it there.
(/** @type {any} */ was, /** @type {any} */ song) => {
  if (was && was.tracks === song.tracks && was.micro === song.micro || !song.tracks || !RK()) return null;
  const stale = song.tracks.flatMap((tr, t) => { if (!(/** @type {any} */ (tr)).units || was && was.tracks[t] === tr && was.micro === song.micro) return []; const k = WT().kept(song, t); return WT().prune(song, t, k ? k.g : { nodes: [] }, !k); });
  // Initialising the patch or changing its last rack operator can take
  // the instrument off without going through sound.put.
  if (was) song.tracks.forEach((/** @type {Track} */ tr, /** @type {number} */ t) => {
    const before = was.tracks[t];
    if (!before || before.patch === tr.patch || before.inserts !== tr.inserts ||
        !tr.inserts?.some(HS().brought) || !RK().rackAt(was, t) || RK().rackAt(song, t)) return;
    const grid = M.gridOf(tr, tr.inserts.filter(x => !HS().brought(x)));
    stale.push(O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins));
  });
  if (stale.length) return stale; const why = was ? WT().full(song) : ''; return why && !WT().full(was) ? { no: why } : null;
},
// Whole graph edits and song imports also pass through the same face checks.
(/** @type {any} */ was, /** @type {any} */ song) => {
  if (was?.micro === song.micro) return null;
  const repairs = [];
  for (const [i, entry] of (song.micro || []).entries()) {
    if (entry === was?.micro?.[i] || !entry?.graph) continue;
    const error = HS().checkFace(entry.graph, entry.name);
    if (!error) continue;
    if (was) return { no: error };
    repairs.push(O.set(['micro', i, 'graph', 'instrument'], undefined));
  }
  return repairs.length ? repairs : null;
},
// Which preset a track began from is said of it whatever put the instrument there (os/core/rack-presets.js).
(/** @type {any} */ was, /** @type {any} */ song) => (RK() ? window.S88RackPresets.stamp(was, song) : null),
];
C.defs('modular', [
  { id: 'rack.instrument', ...RACK, noIcon: 'a form',
    args: { name: 'str', family: 'str', slots: 'list?', module: 'str?', replace: 'bool?' },
    label: () => msg('rack-make'), tip: () => msg('rack-make-tip'),
    whyNot: () => msg('rack-make-no-rack'), gen: () => null,
    run: (c, a, options = {}) => {
      A.rackError = '';
      const r = HS().make(c.s, c.t, a);
      if (r.error) return refuse(r.error);
      const { item } = r;
      const before = HS().kept(item.name);
      if (window.S88Library?.find(item.name)) return refuse(msg('rack-make-reserved'));
      if (before && !a.replace) return refuse(msg('rack-make-taken'));
      if (options.expect) return r.ops;
      return A.keepWith(r.ops, [{ before, item }], { label: msg('rack-make'), ...options });
    } },
]);

// ======================================================================= an instrument with a page of its own (os/core/hosts.js)
// A rack or a studio a track plays: twelve of its knobs are RACK 1 to 12, which a lane, an LFO or a controller moves; what a studio
// keeps is its state. T: the track.
const host = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const tr = c.s.tracks[a.t]; return (tr && /** @type {any} */ (tr).host) || null; };
const inst = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (c.s.tracks[a.t] && HS() ? HS().at(c.s, a.t) : null);
const knobIn = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => HS().knob(c.s, a.t, a.key);
const HOST = { when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!inst(c, a), whyNot: 'The track has no instrument with a page of its own', needs: () => null };
const hostTrack = (/** @type {CommandCtx} */ c, /** @type {(k: any) => boolean} */ f) => c.s.tracks.findIndex((_, i) => { const x = HS().at(c.s, i); return !!x && f(x); });
C.defs('modular', [
  { id: 'instrument.assign', ...HOST, args: { t: 'int', key: 'str' }, label: 'MOVE A KNOB', noIcon: 'a word', tip: 'Make a knob one of the twelve an LFO, a lane or a controller can move', when: (c, a) => !!inst(c, a) && !!knobIn(c, a) && !HS().assignOps(c.s, a.t, a.key).error,
    whyNot: (c, a) => !inst(c, a) ? HOST.whyNot : !knobIn(c, a) ? 'The instrument has no such knob' : HS().assignOps(c.s, a.t, a.key).error, gen: (c, r) => { const t = hostTrack(c, x => x.kind === 'rack'), p = t >= 0 && pick(r, HS().params(c.s, t).filter((/** @type {any} */ q) => !q.why && q.slot < 0)); return p ? { t, key: p.key } : null; }, run: (c, a) => HS().assignOps(c.s, a.t, a.key).ops },
  { id: 'instrument.release', ...HOST, args: { t: 'int', key: 'str' }, label: 'LEAVE A KNOB', noIcon: 'a word', tip: 'Take a knob off the twelve that can be moved', when: (c, a) => !!inst(c, a) && !!knobIn(c, a) && knobIn(c, a).slot >= 0, whyNot: 'That knob is not one of the twelve',
    gen: (c, r) => { const t = hostTrack(c, x => x.kind === 'rack'), p = t >= 0 && pick(r, HS().params(c.s, t).filter((/** @type {any} */ q) => q.slot >= 0)); return p ? { t, key: p.key } : null; }, run: (c, a) => HS().releaseOps(c.s, a.t, a.key).ops },
  { id: 'instrument.state', ...HOST, place: 'tracks.$t.host.state', placeArg: 'state', args: { t: 'int', state: 'obj' }, writes: ['tracks'], label: 'THE STUDIO\'S STATE', noIcon: 'a script', tip: 'Everything a studio on a track is set to', when: (c, a) => !!host(c, a) && (inst(c, a) || {}).kind === 'studio', whyNot: 'Only a studio on a track keeps a state',
    gen: c => { const t = hostTrack(c, x => x.kind === 'studio'); return t >= 0 ? { t, state: O.clone(host(c, { t }).state) } : null; }, run: (c, a) => O.equal(host(c, a).state, a.state) ? [] : HS().stateOps(c.s, a.t, a.state) },
  { id: 'instrument.notes', ...HOST, args: { t: 'int' }, label: (c, a) => 'NOTES ' + String(a.value || ''), noIcon: 'a choice', tip: 'What plays the studio: KEYS, the track\'s notes, or OWN, its own', when: (c, a) => !!host(c, a), value: { path: (c, a) => ['tracks', a.t, 'host', 'notes'], choices: () => ['KEYS', 'OWN'] },
    gen: (c, r) => { const t = hostTrack(c, x => x.kind === 'studio'); return t >= 0 ? { t, value: r() < 0.5 ? 'KEYS' : 'OWN' } : null; } },
  // CC under 0 takes the controller off
  { id: 'instrument.cc', ...HOST, writes: ['tracks'], args: { t: 'int', cc: 'int', key: 'str' }, label: 'MIDI KNOB', noIcon: 'a word', tip: 'A knob of a MIDI controller moves a knob of the instrument', when: (c, a) => !!inst(c, a) && !!knobIn(c, a) && a.cc < 128, whyNot: 'The instrument has no such knob',
    gen: (c, r) => { const t = hostTrack(c, () => true), p = t >= 0 && pick(r, HS().params(c.s, t)); return p ? { t, cc: Math.floor(r() * 128), key: p.key } : null; },
    run: (c, a) => { const h = host(c, a), key = knobIn(c, a).key;
      const cc = Object.fromEntries(Object.entries(h?.cc || {})
        .filter(([k, v]) => v !== key && k !== String(a.cc)));
      if (a.cc >= 0) cc[a.cc] = key;
      const rack = { id: 'rack', v: 1, name: '', notes: 'KEYS' };
      return [O.set(['tracks', a.t, 'host'], { ...O.clone(h || rack), cc })];
    } },
  // DATA: what an instrument's script says (S88Hosts.read), a rack's or a studio's
  { id: 'instrument.put', args: { t: 'int', data: 'obj' }, writes: ['tracks', 'micro', 'tables'], label: (c, a) => ('INSTRUMENT ' + String((a.data || {}).name || '')).trim(), noIcon: 'a script', tip: 'Put a saved instrument on a track', when: (c, a) => !!c.s.tracks[a.t] && !!a.data && !HS().presetOps(c.s, a.t, a.data).error, whyNot: (c, a) => !c.s.tracks[a.t] ? 'No track' : a.data ? HS().presetOps(c.s, a.t, a.data).error : 'There is no instrument there',
    gen: c => { const t = hostTrack(c, x => x.kind === 'studio'), h = t >= 0 && host(c, { t }); return h ? { t, data: O.clone(h) } : null; }, run: (c, a) => HS().presetOps(c.s, a.t, a.data).ops },
]);
})();
