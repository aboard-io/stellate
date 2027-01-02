// STELLATE 88 core: A WHOLE INSTRUMENT IN A RACK (docs/RACKS.md, Whole instruments). A synth with a face of its own stands in a
// rack as one module: its own engine beside the rack's program (rack-net.js), its own face (ui/rack-whole.js), and a few jacks.
// Another module put in the rack stands beside it, and nothing about it changes. There is one kind of module for all of them:
//   a model    the engine plays it whole (the walnut, the field case): MODEL { unit: "walnut" }
//   a track    a drum machine: its kit, its beat and its strips (rack-tracks.js). MODEL { unit: "track", whole: "boom" }. A jack that
//              strikes each of its drums, and one that gives it, stand in for PITCH and GATE
//   a patch    it is built of the rack's own parts: MODEL { unit: "rack", whole: "fm6", inner: { nodes, wires }, gain }. Its patch
//              runs as a program of its own in a slot of its own, so what else is in the rack takes none of its room
// Every one of them has PITCH (1 is an octave) and GATE, which the engine gives any unit (Graph.cpp, plays). A node of a patch
// inside is named through its instrument: "fm6>op2.ph" is op2.ph of the module whose nodes start "fm6.". Knobs, lanes, controllers
// and undo know it by that name. A jack of a patch is a MODEL IN with INTO, the place inside that it moves; it is wired inside only
// while a cord is in it (jacks, below, which rack-passes.js calls), so an empty jack costs nothing and changes nothing.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
/** @param {object} o @returns {S88RacksTypedApi} */ const racksOf = o => Reflect.get(o, 'S88Racks');
const R = () => racksOf(root);
/** @returns {S88RackPassesTypedApi} */ const P = () => Reflect.get(root, 'S88RackPasses');
/** @returns {S88RackNetTypedApi} */ const N = () => Reflect.get(root, 'S88RackNet');
/** @returns {S88MicroApi} */ const MC = () => Reflect.get(root, 'S88Micro');
/** @returns {S88RackCaseTypedApi} */ const K = () => Reflect.get(root, 'S88RackCase');
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @param {string} a @param {string} b @returns {[string, string]} */
const pair = (a, b) => [a, b];

/** @type {WholeJack} */ const LEVEL = { name: 'LEVEL', into: 'out', how: 'times' };
/** @param {string} into @returns {WholeJack} */
const cut = (into, name = 'CUTOFF') => ({ name, into, how: 'oct' });
/** @param {string} name @param {string} into @returns {WholeJack} */
const add = (name, into, by = 1) => ({ name, into, by, how: 'add' });
/** @param {string} name @param {string} p @returns {WholeJack} */
const port = (name, p) => ({ name, port: p });
/** @type {[string, string][]} */ const STEREO = [['left', 'OUT L'], ['right', 'OUT R']];
/** a page of the Synth Book's drawings that is a rack of parts (ui/synthbook-pages.js): its patch, its face the drawing @param {string} id @param {string} title @param {string} rack @param {WholeJack[]} jacks @returns {WholeSpec} */
const drawn = (id, title, rack, jacks) => ({ id, title, rack, page: id, w: 1180, h: 770, rows: 2, jacks: [...jacks, LEVEL], outs: [] });
/** a drum machine (os/core/drum-machines.js): KIT is its own in the library @param {string} id @param {string} title @param {string} kit @param {number} w @param {number} h @returns {WholeSpec} */
const machine = (id, title, kit, w, h) => {
  const voices = () => {
    const dm = Reflect.get(root, 'S88DrumMachines');
    /** @type {[string, string][] | undefined} */ const vs = dm?.defs?.[id]?.voices;
    return (vs || []).map(v => v[1]);
  };
  return {
    id, title, kit, rack: '', unit: 'track', machine: id, w, h, rows: 2,
    get jacks() { return voices().map((v, k) => port(v, 'strike' + (k + 1))); },
    get outs() { return [...voices().map((v, k) => pair('pad' + (k + 1), v)), ...STEREO]; },
  };
};
/** @type {WholeSpec[]} */
const ALL = [
  machine('boom', 'Boom Machine', 'Boom machine kit', 1200, 748), machine('club', 'Club Machine', 'Club machine kit', 1200, 768),
  machine('mayfly', 'Mayfly', 'Mayfly machine kit', 1200, 868), machine('sideboard', 'Sideboard', 'Sideboard machine kit', 1200, 862), machine('jacquard', 'Jacquard', 'Jacquard machine kit', 1200, 724), machine('glass', 'Looking Glass', 'Glass machine kit', 1200, 862), machine('cascade', 'Cascade', 'Cascade machine kit', 1200, 862), machine('crate', 'Milk Crate', 'Dust crate kit', 1200, 876),
  { id: 'fieldcase', title: 'Field Case', rack: 'field-case', unit: 'fieldcase', w: 1262, h: 716, rows: 2, own: true, jacks: [], outs: [] },
  { id: 'walnut', title: 'Walnut', rack: 'mono3', unit: 'walnut', w: 1290, h: 832, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('EMPHASIS', 'emphasis'), port('LEVEL', 'volume'), port('EXT IN', 'in')], outs: [['out', 'OUT'], ['osc3', 'OSC 3']] },
  { id: 'quintet', title: 'Quintet', rack: 'quintet', unit: 'quintet', w: 1290, h: 634, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('RESO', 'resonance'), port('WHEEL', 'wheel'), port('LEVEL', 'volume')], outs: [...STEREO, ['osc_b', 'OSC B']] },
  { id: 'orrery', title: 'Orrery', rack: 'orrery', unit: 'orrery', w: 1290, h: 886, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('RESO', 'resonance'), port('FM', 'fm'), port('WHEEL', 'wheel'), port('LEVEL', 'volume')], outs: STEREO },
  { id: 'fever', title: 'Fever', rack: 'fever', unit: 'fever', w: 1290, h: 1036, rows: 2, jacks: [port('CLOCK', 'clock_in'), port('RESET', 'reset_in'), port('HEAT', 'heat'), port('CUTOFF', 'cutoff1'), port('WAVE', 'wave1'), port('LEVEL', 'volume')], outs: [...STEREO, ['step', 'STEP']] },
  { id: 'chandelier', title: 'Chandelier', rack: 'chandelier', unit: 'chandelier', w: 1180, h: 724, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('EMPHASIS', 'emphasis'), port('WHEEL', 'wheel'), port('LEVEL', 'level')], outs: [...STEREO, ['osc3', 'OSC 3']] },
  { id: 'promenade', title: 'Promenade', rack: 'promenade', unit: 'promenade', w: 1180, h: 724, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('RESO', 'resonance'), port('LATE', 'late'), port('LEVEL', 'volume')], outs: STEREO },
  { id: 'turnstile', title: 'Turnstile', rack: 'turnstile', unit: 'turnstile', w: 1180, h: 724, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('EMPHASIS', 'emphasis'), port('WHEEL', 'wheel'), port('LEVEL', 'volume')], outs: [['out', 'OUT'], ['osc4', 'OSC 4']] },
  { id: 'vespers', title: 'Vespers', rack: 'vespers', unit: 'vespers', w: 1180, h: 724, rows: 2, jacks: [port('MIC', 'mic'), port('TONE', 'tone'), port('SPEAK', 'speak'), port('LEVEL', 'volume')], outs: STEREO },
  { id: 'silverfish', title: 'Silverfish', rack: 'silverfish', unit: 'silverfish', w: 900, h: 432, rows: 1, jacks: [port('CUTOFF', 'cutoff'), port('RESO', 'resonance'), port('ACCENT', 'accent'), port('LEVEL', 'volume')], outs: [['out', 'OUT']] },
  { id: 'wavecube', title: 'Wave cube', rack: 'wave-cube', unit: 'wavecube', lab: 'waves', w: 990, h: 600, rows: 2, jacks: [port('X', 'x'), port('Y', 'y'), port('Z', 'z'), port('LEVEL', 'volume')], outs: [['out', 'OUT']] },
  // the monosynths (docs/CLONES.md)
  { id: 'snapper', title: 'Snapper', rack: 'snapper', unit: 'snapper', w: 1180, h: 636, rows: 2, jacks: [port('LOW CUT', 'hp_cutoff'), port('HIGH CUT', 'lp_cutoff'), port('PEAKS', 'lp_peak'), port('LEVEL', 'volume'), port('EXT IN', 'in')], outs: [['out', 'OUT'], ['high', 'BETWEEN'], ['env', 'ENV'], ['lfo', 'SLOW']] },
  { id: 'basement', title: 'Basement', rack: 'basement', unit: 'basement', w: 1180, h: 636, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('PEAK', 'resonance'), port('WIDTH', 'width'), port('LEVEL', 'volume'), port('EXT IN', 'in')], outs: [['out', 'OUT'], ['sub', 'SUB'], ['env', 'ENV'], ['lfo', 'SLOW']] },
  { id: 'cricket', title: 'Cricket', rack: 'cricket', unit: 'cricket', w: 1180, h: 724, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('PEAK', 'peak'), port('BATTERY', 'battery'), port('LEVEL', 'volume'), port('EXT IN', 'in')], outs: [['out', 'OUT'], ['env1', 'ENV 1'], ['env2', 'ENV 2'], ['lfo', 'SLOW']] },
  { id: 'tandem', title: 'Tandem', rack: 'tandem', unit: 'tandem', w: 1180, h: 724, rows: 2, jacks: [port('CUTOFF', 'cutoff'), port('PEAK', 'resonance'), port('TUNE 2', 'freq2'), port('LEVEL', 'volume'), port('EXT IN', 'in')], outs: [['out', 'OUT'], ['env', 'ENV'], ['lfo', 'SLOW'], ['step', 'THROW']] },
  { id: 'taproot', title: 'Taproot', rack: 'taproot', unit: 'taproot', w: 1180, h: 724, rows: 2, jacks: [port('CLOCK', 'clock_in'), port('RESET', 'reset_in'), port('CUTOFF', 'cutoff'), port('TUNE 2', 'freq2'), port('ROOT 1', 'root1'), port('RAIN', 'rain'), port('LEVEL', 'volume')], outs: [['out', 'OUT L'], ['out_r', 'OUT R'], ['clock_out', 'CLOCK'], ['pitch_a', 'ROW 1'], ['pitch_b', 'ROW 2'], ['beat1', 'RING 1'], ['beat2', 'RING 2'], ['beat3', 'RING 3'], ['beat4', 'RING 4']] },
  { id: 'triphammer', title: 'Triphammer', rack: 'triphammer', unit: 'triphammer', w: 1180, h: 724, rows: 2, jacks: [port('CLOCK', 'clock_in'), port('RESET', 'reset_in'), port('CUTOFF', 'cutoff'), port('BENT', 'fm'), port('SIZE', 'size'), port('LEVEL', 'volume')], outs: [['out', 'OUT'], ['iron', 'ANVIL'], ['clock_out', 'CLOCK'], ['struck', 'STRUCK'], ['step_pitch', 'STEP'], ['blow', 'BLOW'], ['pitch_blow', 'FALL']] },
  { id: 'telltale', title: 'Telltale', rack: 'telltale', unit: 'telltale', w: 1180, h: 724, rows: 2, jacks: [port('CLOCK', 'clock_in'), port('RESET', 'reset_in'), port('CUTOFF', 'cutoff'), port('WIDTH', 'width'), port('RETELL', 'retell'), port('LEVEL', 'volume')], outs: [['out', 'OUT'], ['clock_out', 'CLOCK'], ['round', 'ROUND'], ['step_pitch', 'STEP'], ['gate_out', 'GATE'], ['accent_out', 'ACCENT'], ['echo_pitch', 'ECHO'], ['echo_gate', 'ECHO G'], ['env_out', 'ENV'], ['lfo', 'LFO']] },
  { id: 'bellwether', title: 'Bellwether', rack: 'bellwether', unit: 'bellwether', w: 1180, h: 636, rows: 2, jacks: [port('CROSS', 'cross'), port('FM IN', 'fm_in'), port('FOLD', 'timbre'), port('INDEX', 'index'), port('LEVEL', 'volume')], outs: [['out', 'OUT'], ['free', 'FREE'], ['locked', 'LOCKED']] },
  { id: 'roundelay', title: 'Roundelay', rack: 'roundelay', unit: 'roundelay', w: 1180, h: 636, rows: 2, jacks: [port('ROUND', 'round'), port('SPIN', 'spin'), port('LEVEL', 'volume')], outs: [...STEREO, ['one', 'ONE'], ['two', 'TWO'], ['three', 'THREE']] },
  { id: 'brigade', title: 'Brigade', rack: 'brigade', unit: 'brigade', w: 1180, h: 636, rows: 2, jacks: [port('IN', 'in'), port('BOW', 'bow'), port('PLACE', 'place'), port('LEVEL', 'volume')], outs: [...STEREO, ['line', 'RING'], ['behind', 'SECOND']] },
  { id: 'spindrift', title: 'Spindrift', rack: 'spindrift', unit: 'spindrift', w: 1180, h: 636, rows: 2, jacks: [port('IN', 'in'), port('BREATH', 'breath'), port('GRIP', 'grip'), port('SECOND', 'second'), port('LEVEL', 'volume')], outs: [...STEREO, ['first', 'FIRST'], ['other', 'OTHER']] },
  { id: 'dronelab', title: 'Drone Lab', rack: 'drone-lab', unit: 'dronelab', lab: 'drone', w: 1320, h: 1154, rows: 3, jacks: [port('CUBE X', 'x'), port('CUBE Y', 'y'), port('CUBE Z', 'z'), port('FEEDBACK', 'feedback'), port('DRIVE', 'drive'), port('SPACE', 'space'), port('LEVEL', 'level')], outs: STEREO },
  { id: 'machinebuilder', title: 'Machine Builder', rack: 'machine-builder', unit: 'fourthhand', lab: 'builder', alone: 1, w: 1180, h: 772, rows: 2, jacks: [port('CRANK', 'crank'), port('WOOD', 'wood'), port('LEVEL', 'level')], outs: [['pitch', 'TONGUE'], ['gate', 'PLUCK'], ['drum', 'BLOW'], ...STEREO] },
  { id: 'eightyfive', title: 'STELLATE 85', rack: 'stellate-85', unit: 'eightyfive', lab: 's85', alone: 1, w: 1000, h: 880, rows: 2, jacks: [port('LEVEL', 'level')], outs: [['chip', 'CHIP'], ['fm', 'FM'], ['speech', 'SPEECH'], ['drums', 'DRUMS'], ...STEREO] },
  { id: 'sextant', title: 'Sextant', rack: 'sextant', unit: 'sextant', lab: 'sextant', w: 1180, h: 636, rows: 2, jacks: [port('PHASE', 'phase'), port('BRIGHT', 'bright'), port('FEEDBACK', 'feedback'), port('METAL', 'metal'), port('TIME', 'time'), port('WHEEL', 'wheel'), port('LEVEL', 'level')], outs: [['sound', 'OUT'], ...[1, 2, 3, 4, 5, 6].map(k => pair('op' + k, 'OP ' + k))] },
  drawn('fm6', '6 Operator FM', 'sb-fm6', [add('BRIGHT', 'panel.index/v', 1.6), add('FEEDBACK', 'op6.fb/amt', .5)]),
  drawn('phase', 'Phase Distortion', 'sb-phase', [add('BRIGHT', 'dcw.amt/amt', 1.1), add('RING', 'ring.mix/x')]),
  drawn('wavetable', 'Wavetable + Filter', 'sb-wavetable', [add('WAVE', 'waveposition.at/v', 5), cut('vcf.cut/b'), add('RESO', 'vcf.ladder/res')]),
  drawn('vector', '4 Corner Vector', 'sb-vector', [cut('vcf.cut/b'), add('RESO', 'vcf.ladder/res')]),
  drawn('additive', '16 Harmonic Additive', 'sb-additive', []),
  drawn('chorus6', '6 Voice + Chorus', 'sb-chorus6', [add('PWM', 'pwm.g/amt', .46), cut('vcf.cut/b'), add('RESO', 'vcf.ladder/res')]),
  drawn('ensemble', 'String Ensemble', 'sb-ensemble', []),
  drawn('modular3', '3 Oscillator Modular', 'sb-modular3', [cut('904alowpass.cut/b'), add('REGEN', '904alowpass.ladder/res')]),
  drawn('pinmatrix', 'Pin Matrix Synth', 'sb-pinmatrix', [cut('filter.cut/b'), add('RESO', 'filter.ladder/res'), add('ACROSS', 'joystick.x/v'), add('UP', 'joystick.y/v')]),
  drawn('tonewheel', 'Tonewheel', 'sb-tonewheel', [add('CLICK', 'keyclick.level/amt', 2)]),
  drawn('tapekeys', 'Tape Keyboard', 'sb-tapekeys', [cut('head.hz/hz', 'TONE')]),
  drawn('radiophonic', 'Radiophonic Bench', 'sb-radiophonic', [add('RING', 'ringmodulator.depth/x'), add('SHIFT', 'shifter.by/v', 400)]),
  drawn('ondes', 'Ring and Ribbon', 'sb-ondes', [add('TOUCH', 'touche.press/v'), cut('timbre.cut/b')]),
  drawn('theremin', 'Theremin', 'sb-theremin', [add('VIBRATO', 'vibrato.depth/amt', .12), add('TONE', 'valve.warm/x')]),
  drawn('sampler', 'Light-Pen Sampler', 'sb-sampler', [cut('converter.clock/hz', 'CLOCK'), cut('lpf.cut/b')]),
  { id: 'west', title: 'West Distributor', rack: 'west-distributor', page: 'west-distributor', lab: 'west', w: 1160, h: 772, rows: 2, jacks: [LEVEL], outs: [] },
];
/** whether W has controls of its own beside its unit's inputs (rack.face) @param {WholeSpec} w */
const faced = w => !!(w.page || w.lab);
/** what knows the face of W: the controls it has (faceOf) and what they turn (turned) @param {WholeSpec} w @returns {WholeLabHandler | null} */
const lab = w => {
  if (w.lab === 'waves') return WAVES;
  const rl = Reflect.get(root, 'S88RackLabs');
  if (rl && typeof rl.of === 'function' && rl.of(w)) return rl.of(w);
  if (w.lab === 'west') return Reflect.get(root, 'S88WestLab') || null;
  return Reflect.get(root, 'S88SynthbookLab') || null;
};
/** the wave cube's: which waves are in it. It reads any set a TABLE operator does, the factory's, the song's own and its recorded cubes */
const WAVES = {
  /** @param {Song} song */
  sets: song => root.S88D.tableSets(song).map(q => ({
    name: q.name, sides: (q.dims || [8]).filter(n => n > 1).length,
    group: 'wave-family-' + String(root.S88Library.waveGroup(q.name, q.cat)).toLowerCase(),
  })),
  /** the one that X reads. A set that is gone is the first there is, as the engine has it @param {WholeRef} x @param {Song} [song] */
  now: (x, song = root.S88.song) => {
    const all = WAVES.sets(song), cfg = x.node.config, name = cfg ? Reflect.get(cfg, 'set') : undefined;
    return (all.find(q => q.name === name) || all[0] || { name: '' }).name;
  },
  /** @param {WholeRef} x @returns {WholeMenuItem[]} */
  menu: x => [{
    key: 'waves', say: 'rack-cube-waves', value: WAVES.now(x),
    choices: WAVES.sets(root.S88.song).sort((a, b) => a.group.localeCompare(b.group)).map(q => [q.name, q.name, q.group]),
  }],
  /** @param {Song} song @param {number} _t @param {RackAt} at @param {WholeRef} x @param {object} set @param {boolean} [quick] */
  turned: (song, _t, at, x, set, quick) => {
    const name = set ? Reflect.get(set, 'waves') : undefined;
    if (typeof name !== 'string' || !WAVES.sets(song).some(q => q.name === name)) return { error: 'There are no waves called ' + String(name), ops: [] };
    if (WAVES.now(x, song) === name) return { error: '', ops: [] };
    const src = song.micro?.[at.design]?.graph;
    if (!src) return { error: 'No design', ops: [] };
    const g = clone(src), n = g.nodes.find(q => q.id === x.node.id);
    if (!n) return { error: 'No node', ops: [] };
    n.config = { ...(n.config || {}), set: name };
    return R().editOps(song, at, g, quick === undefined ? {} : { quick });
  },
};
/** set WAS of a song is called NAME now: the ops, for the cubes that read it @param {Song} song @param {string} was @param {string} name @returns {Op[]} */
const renamed = (song, was, name) => (song.micro || []).flatMap((e, k) => ((e && e.graph && e.graph.nodes) || []).flatMap((n, i) => (n.unit === 'wavecube' && n.config && Reflect.get(n.config, 'set') === was ? [root.S88Ops.set(['micro', k, 'graph', 'nodes', i, 'config'], { ...n.config, set: name })] : [])));
/** what X ({ whole, node }) can do that is not on its face: [{ key, say: its words, value and choices, or set: the one thing it does, or run: a command }].
 * KEY is a control for rack.face @param {WholeRef | null | undefined} x @returns {WholeMenuItem[]} */
const menu = x => { const L = x && faced(x.whole) ? lab(x.whole) : null; return x && L ? L.menu(x) : []; };
const get = (/** @type {unknown} */ id) => ALL.find(w => w.id === id) || null;
/** the whole instrument a MODEL node is, or null: a patch's own word first, else its unit's @param {MicroNode | null | undefined} n */
const kind = n => (n && n.type === 'MODEL' ? n.whole ? get(n.whole) : ALL.find(w => w.unit === n.unit) || null : null);
/** the whole instruments of a graph: [{ whole, node, name }] @param {MicroGraph | null | undefined} g @returns {WholeRef[]} */
const list = g => ((g && g.nodes) || []).flatMap(n => { const whole = kind(n); return whole ? [{ whole, node: n, name: n.mod || '' }] : []; });
/** the one that module NAME is, or null @param {MicroGraph | null | undefined} g @param {string} name */
const at = (g, name) => list(g).find(x => x.name === name) || null;
const headOf = (/** @type {MicroNode} */ n) => n.id.slice(0, n.id.lastIndexOf('.'));

// ---- a node inside one, by its name through it
const SEP = '>';
/** [the MODEL it is inside, its own name there], or null @param {MicroGraph} g @param {unknown} id @returns {[MicroNode, string] | null} */
const split = (g, id) => { const s = String(id), i = s.indexOf(SEP); if (i < 0) return null; const n = g.nodes.find(q => q.id === s.slice(0, i) + '.model'); return n && n.inner ? [n, s.slice(i + 1)] : null; };
/** the node called ID, wherever in the rack it is @param {MicroGraph} g @param {unknown} id @returns {MicroNode | null} */
const nodeOf = (g, id) => { const hit = split(g, id), nodes = hit && hit[0].inner ? hit[0].inner.nodes : g.nodes; return nodes.find(n => n.id === (hit ? hit[1] : id)) || null; };
/** where a node that a drawing or a script calls ID is: itself, or inside a whole that has one of that name @param {MicroGraph} g @param {string} id @param {string} [name] the module it must be in */
const find = (g, id, name) => { if (!name && g.nodes.some(n => n.id === id)) return id; for (const x of list(g)) if ((!name || x.name === name) && x.node.inner && x.node.inner.nodes.some(n => n.id === id)) return headOf(x.node) + SEP + id; return ''; };
/** its knobs, as rackOf lists a module's: named by the part they are on @param {MicroNode} n a MODEL @returns {RackKnobExt[]} */
const knobs = n => {
  const inn = n.inner; if (!inn) return [];
  const { moves: _m, ...flat } = inn; void _m;
  const types = new Map(inn.nodes.map(q => [q.id, q.type]));
  return R().rackOf(flat).modules.flatMap(m => m.knobs.map(k => {
    const t = types.get(k.node);
    return { ...k, name: m.name + ' ' + k.name, own: k.name, node: headOf(n) + SEP + k.node, ...(t ? { type: t } : {}), part: m.name };
  }));
};

// ---- its patch, as its own slot plays it
/** the graph inside N, with the rack's moves that are in it, and its jacks that have a cord @param {MicroGraph} g the rack @param {MicroNode} n its MODEL @returns {MicroGraph} */
const inner = (g, n) => {
  const inn = n.inner || { nodes: [], wires: [] };
  const head = headOf(n) + SEP, mine = (g.moves || []).map(m => (m.node.startsWith(head) ? { ...m, node: m.node.slice(head.length) } : { ...m, node: '' })), full = new Set(g.wires.map(w => w.to));
  /** @type {RackInnerJack[]} */
  const jacks = g.nodes.filter(q => q.type === 'MODEL IN' && q.mod === n.mod && q.into && full.has(q.id)).map(q => ({ port: +(q.port || '').slice(3) - 1, into: q.into || '', by: q.by == null ? 1 : q.by, how: q.how || 'add' }));
  return { ...inn, ...(mine.length ? { moves: mine } : {}), ...(jacks.length ? { jacks } : {}) };
};
/** @type {Map<string, MicroProg>} */ const made = new Map();
/** that patch compiled: a design as the song keeps one, as loud as it was when it was put here @param {MicroGraph} g @param {MicroNode} n @returns {MicroProg} */
const entry = (g, n) => {
  const q = inner(g, n), key = String(n.gain) + JSON.stringify(q);
  const hit = made.get(key); if (hit) { made.delete(key); made.set(key, hit); return hit; }
  const e = R().entry(q, n.mod || '', '', n.gain || 1);
  if (!e.error && (!e.wave || e.wave.code.length > MC().MAXLIVE)) e.error = (n.mod || '') + ' is longer than a voice runs';
  made.set(key, e);
  if (made.size > 24) { const first = made.keys().next().value; if (first !== undefined) made.delete(first); }
  return e;
};
/** @type {WeakMap<object, MicroProg>} */ const plain = new WeakMap();
/** design E as the engine plays it: when all that is heard of its rack is one instrument built of parts, that instrument's own patch
 * by itself, a voice of the track as any rack is and at that cost. What else stands in the rack is no part of it @param {MicroProg} e @returns {MicroProg} */
const played = e => {
  if (!e || !e.graph || e.graph.cube || !e.wave || !list(e.graph).some(x => x.node.inner)) return e;
  const hit = plain.get(e); if (hit) return hit;
  const n = lone(e), q = n ? entry(e.graph, n) : null;
  const to = q && !q.error ? { ...q, name: e.name, ...(e.about !== undefined ? { about: e.about } : {}) } : e;
  plain.set(e, to); return to;
};
/** the one instrument of parts that is all that is heard of design E, as it was written and with no cord in it: its MODEL, or null @param {MicroProg} e @returns {MicroNode | null} */
const lone = e => {
  const g = e.graph; if (!g) return null;
  const p = N().parts(P().prepare(g, true)), m = p.voice.models[0];
  return m && !p.error && !p.own && p.voice.empty && p.voice.models.length === 1 && p.voice.heard.has(m.mod) && !m.n.hand && !m.n.trim && !g.nodes.some(n => n.type === 'MODEL IN' && n.mod === m.mod && g.wires.some(w => w.to === n.id)) ? m.n : null;
};
/** why a whole of the rack cannot be played, or '' @param {MicroGraph} g */
const wrong = g => { for (const x of list(g)) if (x.node.inner) { const e = entry(g, x.node); if (e.error) return String(e.error); } return ''; };
/** the jacks of a patch in a slot, wired to the places they move (rack-passes.js, after the knobs' moves): what each brings is added to
 * what is there, turns it by octaves (up to four each way), or, a level, stands in the place of 1 @param {MicroGraph} g */
const jacks = g => {
  let k = 0;
  const node = (/** @type {string} */ type, /** @type {Record<string, number>} */ p = {}) => { const id = '_w' + k++; g.nodes.push({ id, type, x: 0, y: 0, p }); return id; };
  const wire = (/** @type {string} */ from, /** @type {string} */ to, /** @type {string | number} */ i, /** @type {string | number} */ out = 0) => g.wires.push({ from, out, to, in: i });
  for (const j of g.jacks || []) {
    const src = node('RECEIVE', { port: j.port });
    if (j.into === 'out') { // (LEVEL: both sides of what comes out)
      const out = g.nodes.find(n => n.type === 'OUT'); if (!out) continue;
      for (const w of g.wires.filter(q => q.to === out.id)) { const m = node('MULT'); g.wires.splice(g.wires.indexOf(w), 1, { ...w, to: m, in: 0 }); wire(src, m, 1); wire(m, out.id, w.in); }
      continue;
    }
    const i = j.into.lastIndexOf('/'), id = j.into.slice(0, i), param = j.into.slice(i + 1), n = g.nodes.find(q => q.id === id); if (!n) continue;
    const T = MC().NODES[n.type]; if (!T) continue;
    const ctl = node('CONTROL'); wire(src, ctl, 0);
    let by = ctl;
    if (j.how === 'oct') { const half = node('Cx', { b: .5 }), mid = node('C+', { b: .5 }), up = node('KNOB', { knob: 0, lo: 1 / 16, hi: 16, curve: 1 }); wire(ctl, half, 0); wire(half, mid, 0); wire(mid, up, 0); by = up; }
    else if (j.by !== 1) { by = node('Cx', { b: j.by }); wire(ctl, by, 0); }
    const sum = node(j.how === 'oct' ? 'Cx' : 'C+'), at = T.ins.findIndex(q => q[0] === param); wire(by, sum, 1);
    if (at < 0) { // (a number, or the knob that is in its place: what it goes to hears the sum)
      g.wires = g.wires.map(w => (w.from === id ? { ...w, from: sum } : w)); // (the song's own are not written on)
      wire(id, sum, 0); continue;
    }
    const had = g.wires.findIndex(w => w.to === id && P().inPort(n, w.in) === at);
    const pd = T.params.find(q => q[0] === param), own = n.p && n.p[param] != null ? +n.p[param] : pd ? +pd[1] : 0;
    const hadW = had >= 0 ? g.wires[had] : undefined;
    if (hadW) g.wires.splice(had, 1, { ...hadW, to: sum, in: 0 }); else { const v = node('NUMBER', { v: own }); wire(v, sum, 0); }
    wire(sum, id, at);
  }
  delete g.jacks;
};

// ---- made
/** the MODEL of the one instrument of G that has an input for a sound, and nothing in it, or null @param {MicroGraph} g @returns {WholeRef | null} */
const earOf = g => { const l = list(g), x = l.length === 1 ? l[0] : null; return x && !g.cube && x.whole.jacks.some(j => j.port === 'in') && !g.nodes.some(n => n.type === 'KEY' || n.type === 'MODEL IN' && n.port === 'in' && g.wires.some(w => w.to === n.id)) ? x : null; };
/** the jacks every one has put on the module of MODEL N, and its own @param {MicroGraph} g @param {MicroNode} n @param {WholeSpec} w */
const plate = (g, n, w) => {
  if (w.machine) return;
  const id = headOf(n);
  const base = { ...(n.mod ? { mod: n.mod } : {}), ...(n.x != null ? { x: n.x } : {}), ...(n.y != null ? { y: n.y } : {}), ...(n.face ? { face: n.face } : {}), ...(n.row ? { row: n.row } : {}) };
  const has = (/** @type {string} */ q) => g.nodes.some(x => x.id === q);
  const into = (/** @type {string} */ part, /** @type {Partial<MicroNode>} */ o) => { if (!has(id + '.' + part)) g.nodes.push({ id: id + '.' + part, type: 'MODEL IN', ...base, p: { v: 0 }, ...o }); };
  if (!w.own) { into('i_pitch', { port: 'pitch', jin: { in: 'PITCH' } }); into('i_gate', { port: 'gate', jin: { in: 'GATE' } }); }
  // (a model's: those it is patched by are named as they are here)
  if (w.unit) for (const q of g.nodes) if (q.mod === n.mod) { const j = q.type === 'MODEL IN' ? w.jacks.find(x => x.port === q.port) : undefined, o = q.type === 'MODEL OUT' ? w.outs.find(x => x[0] === q.port) : undefined; if (j) q.jin = { in: j.name }; if (o) q.jout = { out: o[1] }; }
  let k = 0; for (const j of w.jacks) if (j.into) into('i_' + j.name.toLowerCase().replace(/\W/g, ''), { port: 'in.' + ++k, jin: { in: j.name }, into: j.into, ...(j.by != null && j.by !== 1 ? { by: j.by } : {}), ...(j.how && j.how !== 'add' ? { how: j.how } : {}) });
};
/** drum machine W put in rack G, both its sides to OUT where nothing is there yet: '' or why not @param {MicroGraph} g @param {WholeSpec} w */
const put = (g, w) => {
  const id = w.id, mod = w.title.toUpperCase(), base = { mod, x: 200, p: {} };
  let y = 60, out = g.nodes.find(n => n.type === 'OUT');
  if (!out) { out = { id: 'out', type: 'OUT', x: 480, y: 150 }; g.nodes.push(out); }
  /** @type {MicroNode[]} */
  const nodes = [
    { id: id + '.model', type: 'MODEL', ...base, y, unit: 'track', whole: id },
    ...w.jacks.map(j => ({ id: id + '.i_' + (j.port || ''), type: 'MODEL IN', ...base, y: y += 30, p: { v: 0 }, ...(j.port ? { port: j.port } : {}), jin: { in: j.name } })),
    ...w.outs.map(([p, label]) => ({ id: id + '.o_' + p, type: 'MODEL OUT', ...base, y: y += 30, port: p, jout: { out: label } })),
  ];
  g.nodes.splice(g.nodes.indexOf(out), 0, ...nodes);
  for (const [p, side] of [['left', 'L'], ['right', 'R']]) g.wires.push({ from: id + '.o_' + p, out: 'out', to: out.id, in: side || 'L', normal: 1 });
  return '';
};
/** a rack of parts, built, as the one instrument it is: the design's graph is what X has, and X is changed. A model's rack is one
 * already, and gets its PITCH and GATE. FX: the types of the effects that are its own @param {RackBuilt} x what S88Racks.run built @param {string} id @param {string[]} [fx] */
const wrap = (x, id, fx = []) => {
  const w = get(id), g = x.graph; if (!w) return 'There is no whole instrument called ' + id;
  if (w.unit) { for (const q of list(g)) if (q.whole === w) plate(g, q.node, w); return ''; }
  const e = R().entry(g, x.name, x.about); if (e.error || !e.wave) return String(e.error || 'It does not compile');
  const { moves, instrument, case: _c, ...flat } = g; void _c;
  const mod = String(x.name).toUpperCase().slice(0, 16).trim(), head = id + SEP;
  const own = fx.map(type => root.S88.insert({ type }));
  /** @type {MicroNode} */
  const n = { id: id + '.model', type: 'MODEL', mod, x: 200, y: 60, p: {}, unit: 'rack', whole: id, inner: flat, gain: +(e.gain ?? 1).toPrecision(6), ...(own.length ? { fx: own } : {}) };
  const L = w.lab ? lab(w) : null;
  if (L && L.ship && n.inner) { L.ship(n); n.inner = R().retire(n.inner); }
  /** @type {MicroGraph} */
  const next = {
    ...(g.knobs ? { knobs: g.knobs } : {}), ...(g.defaults ? { defaults: g.defaults } : {}), juice: 0,
    nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }, n], wires: [],
    ...(moves && moves.length ? { moves: moves.map(m => ({ ...m, node: head + m.node })) } : {}),
    ...(instrument ? { instrument } : {}),
  };
  plate(next, n, w); const wide = !!e.wave.wide || own.length > 0; // (its effects are in stereo)
  for (const [p, label] of wide ? [['sound', 'OUT L'], ['other', 'OUT R']] : [['sound', 'OUT']]) next.nodes.push({ id: id + '.o_' + p, type: 'MODEL OUT', mod, x: 200, y: 90, p: {}, port: p || 'sound', jout: { out: label || 'OUT' } });
  next.nodes.push({ id: 'out', type: 'OUT', x: 480, y: 150 });
  next.wires.push({ from: id + '.o_sound', out: 'out', to: 'out', in: 'L', normal: 1 });
  if (wide) next.wires.push({ from: id + '.o_other', out: 'out', to: 'out', in: 'R', normal: 1 });
  x.graph = next; return '';
};
/** whole instrument ID put into rack G, from the rack it ships as (BUILT). It waits to be patched, as any module does; a drum machine, which no key plays,
 * is heard at once, beside what is at OUT, until a cord takes it anywhere else (rack-passes.js, normals).
 * What its own rack had on the twelve knobs is on those that are free here. PATCH: the track's: { graph, name } @param {MicroGraph} g @param {RackBuilt} built @param {Patch | null} [patch] */
const join = (g, built, patch) => {
  const x = list(built.graph)[0], out = clone(g), ids = new Set(out.nodes.map(n => n.id)), mods = new Set(out.nodes.map(n => n.mod)); if (!x) return null;
  let head = headOf(x.node), name = x.name; const was = head;
  for (let k = 2; ids.has(head + '.model'); ++k) head = was + k;
  for (let k = 2; mods.has(name); ++k) name = x.name.slice(0, 16 - String(k).length - 1) + ' ' + k;
  const mine = built.graph.nodes.filter(n => n.mod === x.name), own = new Set(mine.map(n => n.id)), to = (/** @type {string} */ id) => head + id.slice(was.length);
  out.nodes.push(...clone(mine).map(n => { const { row: _r, ...rest } = n; void _r; return { ...rest, id: to(n.id), mod: name }; }));
  out.wires.push(...built.graph.wires.filter(w => own.has(w.from) && own.has(w.to)).map(w => ({ ...w, from: to(w.from), to: to(w.to) })));
  const end = x.whole.machine ? out.nodes.find(n => n.type === 'OUT') : undefined;
  if (end) for (const w of built.graph.wires) if (w.normal && own.has(w.from)) out.wires.push({ ...w, from: to(w.from), to: end.id });
  const putNode = out.nodes.find(n => n.id === head + '.model'); if (putNode && !x.whole.machine) fit(putNode, built, patch);
  const used = new Set((out.moves || []).map(m => m.slot).concat(P().wants(out).routes.map(r => r.slot)));
  const free = Array.from({ length: P().SLOTS }, (_, i) => i).filter(i => !used.has(i));
  const at0 = (/** @type {string} */ id) => (id.startsWith(was + SEP) ? head + id.slice(was.length) : own.has(id) ? to(id) : '');
  const moves = clone(built.graph.moves || []).map(m => ({ ...m, node: at0(m.node) })).filter(m => m.node);
  const asked = [...new Set(moves.map(m => m.slot))];
  /** @type {Map<number, number | undefined>} */ const place = new Map(asked.map(k => [k, free.includes(k) ? k : undefined]));
  for (const k of asked) if (place.get(k) == null) place.set(k, free.find(i => ![...place.values()].includes(i)));
  /** @type {RackMove[]} */ const given = [];
  for (const m of moves) { const s = place.get(m.slot); if (s != null) given.push({ ...m, slot: s }); }
  if (given.length) out.moves = (out.moves || []).concat(given);
  return { graph: clone(out), name };
};
/** module NAME taken apart: the parts it is built of, each a module, in its place in the rack. '' or why not @param {MicroGraph} g @param {string} name */
const apart = (g, name) => {
  const x = at(g, name); if (!x) return 'The rack has no ' + name; if (!x.node.inner) return name + ' is one circuit. It has no modules to take apart.';
  const n = x.node, head = headOf(n), q = clone(x.node.inner), ins = q.nodes.filter(k => k.type === 'IN'), outs = q.nodes.filter(k => k.type === 'OUT'), end = new Set(ins.concat(outs).map(k => k.id)), IN = g.nodes.find(k => k.type === 'IN');
  const taken = new Set(g.nodes.map(k => k.id)), mods = new Set(g.nodes.map(k => k.mod));
  /** @type {Map<string, string>} */ const ids = new Map();
  /** @type {Map<string, string>} */ const names = new Map();
  for (const k of q.nodes) { if (end.has(k.id)) continue; let id = k.id; for (let i = 2; taken.has(id); ++i) id = k.id + '_' + i; ids.set(k.id, id); taken.add(id); if (k.mod && !names.has(k.mod)) { let m = k.mod; for (let i = 2; mods.has(m); ++i) m = k.mod.slice(0, 14) + ' ' + i; names.set(k.mod, m); mods.add(m); } }
  const out0 = outs[0], portOf = (/** @type {MicroWire} */ w) => (out0 && P().inPort(out0, w.in) === 1 ? 'other' : 'sound');
  const feeds = q.wires.filter(w => end.has(w.to)), mine = new Set(g.nodes.filter(k => k.mod === name).map(k => k.id)), away = g.wires.filter(w => mine.has(w.from) && !mine.has(w.to));
  g.nodes = g.nodes.filter(k => !mine.has(k.id)); g.wires = g.wires.filter(w => !mine.has(w.from) && !mine.has(w.to));
  const putNodes = q.nodes.filter(k => ids.has(k.id)).map(k => { const nid = ids.get(k.id) || k.id, nmod = k.mod ? names.get(k.mod) : undefined; return { ...k, id: nid, ...(nmod ? { mod: nmod } : {}) }; });
  const last = g.nodes.findIndex(k => k.type === 'OUT');
  if (last >= 0) g.nodes.splice(last, 0, ...putNodes); else g.nodes.push(...putNodes);
  const inId = IN ? IN.id : 'in';
  for (const w of q.wires) if (!end.has(w.to)) g.wires.push({ ...w, from: ids.get(w.from) || inId, to: ids.get(w.to) || w.to });
  for (const a of away) { const p = a.from.endsWith('.o_other') ? 'other' : 'sound', f = feeds.find(w => portOf(w) === p) || feeds[0]; if (f) g.wires.push({ ...a, from: ids.get(f.from) || inId, out: f.out }); }
  if (g.moves) g.moves = g.moves.flatMap(m => { if (!m.node.startsWith(head + SEP)) return [m]; const to = ids.get(m.node.slice(head.length + 1)); return to ? [{ ...m, node: to }] : []; });
  if (g.case) { const cm = { ...g.case.mods }; delete cm[name]; g.case = { ...g.case, mods: cm }; } else if (q.looks) { g.looks = q.looks; if (q.look) g.look = q.look; }
  if (!g.nodes.some(k => k.type === 'MODEL')) { if (q.juice !== undefined) g.juice = q.juice; else delete g.juice; }
  return '';
};

/** the instrument called NAME set as OTHER, a rack of the same one, has it: its knobs, and what moves them. What is patched to it stays. '' or why not @param {MicroGraph} g @param {string} name @param {MicroGraph} other */
const program = (g, name, other) => {
  const x = at(g, name), y = list(other)[0]; if (!x || !y || x.whole !== y.whole) return 'That is not a program of ' + name;
  const a = headOf(x.node), b = headOf(y.node), here = (/** @type {string} */ id) => a + id.slice(b.length);
  if (y.node.inner) { x.node.inner = clone(y.node.inner); if (y.node.gain !== undefined) x.node.gain = y.node.gain; else delete x.node.gain; delete x.node.sheet; }
  if (y.node.fx) x.node.fx = clone(y.node.fx); else delete x.node.fx;
  for (const n of g.nodes) if (n.mod === name && n.type !== 'MODEL') { const q = other.nodes.find(k => here(k.id) === n.id); if (q) n.p = clone(q.p || {}); }
  // (cords from the instrument to itself are part of a program: a field case's)
  const mine = new Set(g.nodes.filter(n => n.mod === name).map(n => n.id)), own = new Set(other.nodes.filter(n => n.mod === y.name).map(n => n.id));
  const loops = clone(other.wires.filter(w => own.has(w.from) && own.has(w.to))).map(w => ({ ...w, from: here(w.from), to: here(w.to) })), into = new Set(g.wires.filter(w => !mine.has(w.from)).map(w => w.to));
  g.wires = g.wires.filter(w => !(mine.has(w.from) && mine.has(w.to))).concat(loops.filter(w => !into.has(w.to)));
  const at0 = (/** @type {RackMove} */ m) => m.node.startsWith(a + '.') || m.node.startsWith(a + SEP), took = new Set((g.moves || []).filter(m => !at0(m)).map(m => m.slot));
  if (g.moves || other.moves) g.moves = (g.moves || []).filter(m => !at0(m)).concat(clone(other.moves || []).filter(m => !took.has(m.slot)).map(m => ({ ...m, node: here(m.node) })));
  return '';
};

// ---- how it stands in a case (rack-case.js): so many rows high, its face as tall as they are, in proportion, and its jacks at its edge
const RAIL = 14, EDGE = 4, EAR = 2, PAIR = 7; // (an instrument with patch points of its own has only its name there; a drum machine has two rows of jacks)
const tall = (/** @type {number} */ rows) => { const c = K(); return rows * c.H + (rows - 1) * RAIL; };
/** { rows, hp, w, h, k: how far the face is scaled, plate: how wide the jacks are, in px } @param {WholeSpec} w @returns {WholeSize} */
const size = w => { const c = K(), h = tall(w.rows), k = h / w.h, face = Math.ceil(w.w * k / c.HP), side = w.own ? EAR : w.machine ? PAIR : EDGE; return { rows: w.rows, hp: face + side, h, k, w: (face + side) * c.HP, plate: side * c.HP, face: face * c.HP }; };
/** a case for the wholes of G, when a module is put beside one: as many rows as the instrument, and wide enough for something beside it.
 * It grows a row when it is full @param {MicroGraph} g */
const cased = g => { if (g.case) return; const s = list(g).map(x => size(x.whole)); if (!s.length) return; const wide = Math.max(...s.map(q => q.hp)); K().start(g, { rows: Math.max(...s.map(q => q.rows)), hp: wide <= 96 ? 104 : wide <= 114 ? 126 : wide + 12, depth: 100, plus: 5000, minus: 5000, five: 5000 }); const c = Reflect.get(g, 'case'); if (c && typeof c === 'object') Reflect.set(c, 'grow', 1); };
/** the effects NODE has of its own, a string ensemble's chorus: they are in its way out and not on the track, so they are on nothing
 * else and go with it. Each as an insert is written @param {MicroNode} node @returns {Insert[]} */
const effects = node => (node.fx || []).filter(q => q && q.type !== 'OFF' && q.on !== 0);
/** those of the instrument that design E is played as by itself (played, above): the engine has them on the track, where they are the same to the sample @param {MicroProg | null | undefined} e @returns {Insert[]} */
const tail = e => { const n = !e || played(e) === e ? null : lone(e); return (n && n.fx) || []; };
/** NODE plays as BUILT, a rack of its own from the shelf, was written to, whatever track it is on: how long it holds a note, how a soft one is
 * quieter, and how loud it is beside a track that is PATCH's gain @param {MicroNode} node @param {RackBuilt} built @param {Patch | null} [patch] */
const fit = (node, built, patch) => {
  if (built.mode === 1) node.mono = 1; else delete node.mono;
  const o = built.op, by = Math.pow(10, (((built.patch || {}).gain || 0) - ((patch || {}).gain || 0)) / 20);
  delete node.hand; delete node.trim;
  if (node.inner && o) node.hand = { a: o.a, d: o.d, s: o.s, r: o.r, vel: 50 };
  if (Math.abs(by - 1) > 1e-4) node.trim = +by.toPrecision(6);
};
/** the wholes of a rack kept before they had jacks: each given its plate, and its wires to OUT heard until they are patched elsewhere, as
 * those put in a rack now are. Nothing it sounds like changes. G has all that already: G itself @param {MicroGraph} g @returns {MicroGraph} */
const adopt = g => {
  if (list(g).every(x => x.whole.own || x.whole.machine || g.nodes.some(n => n.mod === x.name && n.type === 'MODEL IN' && n.port === 'gate'))) return g;
  g = clone(g);
  for (const x of list(g)) {
    plate(g, x.node, x.whole);
    const by = new Map(g.nodes.map(n => [n.id, n]));
    const away = g.wires.filter(w => by.get(w.from)?.mod === x.name && by.get(w.from)?.type === 'MODEL OUT' && by.get(w.to)?.mod !== x.name);
    if (away.length && away.every(w => by.get(w.to)?.type === 'OUT' && !w.normal)) for (const w of away) w.normal = 1;
  }
  return g;
};
const api = { earOf, ALL, SEP, adopt, lab, faced, renamed, waves: WAVES, menu, get, kind, list, at, headOf, split, nodeOf, find, knobs, inner, entry, played, effects, tail, fit, wrong, jacks, plate, put, wrap, join, apart, program, size, cased };
root.S88Wholes = api;
})();
