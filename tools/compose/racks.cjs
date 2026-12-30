// RACKS AS INSTRUMENTS, with no page: what a person does with a plug-in, press by press. Each press is what the page has for it (the
// name in quotes is on the control) and the command it gives; the end of each job is looked at in the song.
//   node tools/compose/racks.cjs
'use strict';
/**
 * @typedef {{id:string}} RackNode
 * @typedef {{nodes:RackNode[],case?:object}} RackGraph
 * @typedef {{node:string,dir:string,wired:boolean,port?:number,i?:number}} Jack
 * @typedef {{name:string,nodes?:string[],jacks:Jack[]}} RackModule
 * @typedef {{key:string,slot:number,why?:string,min:number,max:number,value:number}} Knob
 * @typedef {[string, ((()=>unknown) & {of?:[string,object?]})?, number?]} Press
 * @typedef {{
 * S88App:{U:{track:number},rackError?:string,destAt(key:string):{id:string,key:string},splModules:{lib:string,fn:string,title:string,args:object}[]},
 * S88RackPresets:{ready():Promise<void>,of(s:DeskSong,t:number):{id:string,name:string,of?:string,mine?:boolean,changed?:boolean}},
 * S88Hosts:{at(s:DeskSong,t:number):{design:number},params(s:DeskSong,t:number):Knob[],forget(n:string):void},
 * S88Doc:{history:unknown[]},S88Wholes:{list(g:RackGraph):{name:string}[]},S88Racks:{rackOf(g:RackGraph):{modules:RackModule[]}}
 * }} RackDesk
 */
/** @param {Window} w @returns {w is Window & RackDesk} */
function loaded(w) { return 'S88App' in w && 'S88RackPresets' in w && 'S88Hosts' in w && 'S88Doc' in w && 'S88Wholes' in w && 'S88Racks' in w; }
/** @param {DeskSong} s @returns {s is DeskSong & {micro:{graph:RackGraph}[]}} */
function hasGraphs(s) { return 'micro' in s && Array.isArray(s.micro); }
/** @template T @param {T|undefined} value @returns {T} */
function required(value) { if (value === undefined) throw Error('Missing rack control'); return value; }
const { begin } = require('./session.cjs'), w = (/** @type {string} */ s) => process.stdout.write(s + '\n');
(async () => {
  const { C, M } = await begin(); if (!loaded(window)) throw Error("Rack tools unavailable");
  const desk = window, A = desk.S88App, P = desk.S88RackPresets, H = desk.S88Hosts, Doc = desk.S88Doc, W = desk.S88Wholes; await P.ready();
  const run = (/** @type {string} */ id, /** @type {object} */ args) => C.exec(id, args, { confirmed: true }), last = () => M.song.tracks.length - 1, is = (/** @type {number} */ t) => P.of(M.song, t), graph = (/** @type {number} */ t) => { if (!hasGraphs(M.song)) throw Error("No rack graphs"); return required(M.song.micro[H.at(M.song, t).design]).graph; };
  const knobs = (/** @type {number} */ t) => H.params(M.song, t).filter(p => !p.why && p.max > p.min), turn = (/** @type {number} */ t, /** @type {number} */ i) => () => { const p = required(knobs(t)[i]); return run('track.knob', { t, key: p.key, value: p.value > (p.min + p.max) / 2 ? p.min : p.max }); };
  const job = async (/** @type {string} */ name, /** @type {Press[]} */ presses, /** @type {()=>unknown} */ good) => {
    const undo = Doc.history.length; let n = 0, keys = 0;
    for (const [words, does, typed] of presses) { ++n; keys += typed || 0; if (does && await does() === false) { w(`${name}: stuck at ${words}: ${A.rackError || C.whyNot(...(does.of || ['']))}`); process.exit(1); } }
    w(`${name.padEnd(46)}${String(n).padStart(3)} presses${keys ? `, ${keys} keys` : ''}${' '.repeat(keys ? 0 : 9)}  ${String(Doc.history.length - undo).padStart(2)} undos   ${good() ? 'done' : 'NOT DONE'}\n    ${presses.map(p => p[0]).join(' > ')}`);
  };
  const first = M.song.tracks.length;
  await job('A synth on a new track', [['"+ Add track"'], ['"Rack or synth"', () => run('instrument.add', { id: 'rack:sb-chorus6' })], ['the synth’s picture', () => run('instrument.load', { id: 'rack:orrery', t: first })]], () => is(first)?.of === 'orrery');
  await job('Another of its presets', [['the arrow beside its name', () => run('instrument.step', { by: 1, t: first })]], () => is(first).id !== 'rack:orrery');
  await job('Three knobs turned on its panel', [0, 1, 2].map(i => ['a knob, dragged', turn(first, i)]), () => is(first).changed);
  await job('Kept as my own', [['"Save as…"'], ['a name and Return', () => run('instrument.saveAs', { name: 'Night bells', t: first }), 12]], () => is(first).mine && !is(first).changed);
  await job('The same on another track', [['its name under the synth, dragged below the tracks', () => run('instrument.add', { id: 'mine:instruments/Night bells' })]], () => is(last()).name === 'Night bells' && last() === first + 1);
  await job('Its own copy: one knob, saved over', [['a knob, dragged', turn(first + 1, 0)], ['"Save"', () => run('instrument.save', { t: first + 1 })]], () => !is(last()).changed && is(first).changed !== undefined);
  await job('An LFO on a knob that nothing moved', [['an LFO, dragged onto the knob', () => { const d = A.destAt('tracks.' + first + '.host:' + required(knobs(first).find(p => p.slot < 0)).key); A.U.track = first; return run('mod.wire', { src: 2, dst: d.id, amt: 25, key: d.key }); }]], () => required(M.song.tracks[first]).patch.mod.some(m => m && "amt" in m && m.amt));
  /** @type {RackNode[]} */ let jack = [];
  await job('The case opened, a module in it, patched, kept', [
    ['the panel made large'], ['"Open the case"', () => { A.U.track = last(); return run('rack.open', {}); }], ['"Modules"'],
    ['an oscillator', () => { const m = required(A.splModules.find(q => q.lib === 'east' && q.fn === 'oscillator')), had = new Set(graph(last()).nodes.map(n => n.id)); const r = run('rack.module', { def: { lib: 'east', fn: 'oscillator', title: m.title, args: m.args } }); return Promise.resolve(r).then(x => { jack = graph(last()).nodes.filter(n => !had.has(n.id)); return x; }); }],
    ['its output, dragged to a jack of the synth', () => { const rack = desk.S88Racks.rackOf(graph(last())), to = required(rack.modules.find(m => W.list(graph(last())).some(x => x.name === m.name))), from = required(rack.modules.find(m => m !== to && jack.some(n => (m.nodes || []).includes(n.id) || m.jacks.some(j => j.node === n.id)))), out = required(from.jacks.find(j => j.dir === 'out')), into = required(to.jacks.find(j => j.dir === 'in' && !j.wired)); return run('rack.wire', { from: out.node, out: out.port ?? out.i ?? 0, to: into.node, in: into.port ?? into.i ?? 0 }); }],
    ['"Save as…"'], ['a name and Return', () => run('instrument.saveAs', { name: 'Night case', t: last() }), 11]], () => !!graph(last()).case && is(last()).name === 'Night case' && is(last()).of === 'orrery');
  for (const n of ['Night bells', 'Night case']) H.forget(n);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
