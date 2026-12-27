// RACKS AS INSTRUMENTS, with no page: what a person does with a plug-in, press by press. Each press is what the page has for it (the
// name in quotes is on the control) and the command it gives; the end of each job is looked at in the song.
//   node tools/compose/racks.cjs
'use strict';
const { begin } = require('./session.cjs'), w = s => process.stdout.write(s + '\n');
(async () => {
  const { C, M } = await begin(), A = window.S88App, P = window.S88RackPresets, H = window.S88Hosts, Doc = window.S88Doc, W = window.S88Wholes; await P.ready();
  const run = (id, args) => C.exec(id, args, { confirmed: true }), last = () => M.song.tracks.length - 1, is = t => P.of(M.song, t), graph = t => M.song.micro[H.at(M.song, t).design].graph;
  const knobs = t => H.params(M.song, t).filter(p => !p.why && p.max > p.min), turn = (t, i) => () => { const p = knobs(t)[i]; return run('track.knob', { t, key: p.key, value: p.value > (p.min + p.max) / 2 ? p.min : p.max }); };
  const job = async (name, presses, good) => {
    const undo = Doc.history.length; let n = 0, keys = 0;
    for (const [words, does, typed] of presses) { ++n; keys += typed || 0; if (does && await does() === false) { w(`${name}: stuck at ${words}: ${A.rackError || C.whyNot(...(does.of || ['']))}`); process.exit(1); } }
    w(`${name.padEnd(46)}${String(n).padStart(3)} presses${keys ? `, ${keys} keys` : ''}${' '.repeat(keys ? 0 : 9)}  ${String(Doc.history.length - undo).padStart(2)} undos   ${good() ? 'done' : 'NOT DONE'}\n    ${presses.map(p => p[0]).join(' > ')}`);
  };
  const first = M.song.tracks.length;
  await job('A synth on a new track', [['"+ Add track"'], ['"Rack or synth"', () => run('instrument.add', { id: 'rack:sb-juno60' })], ['the synth’s picture', () => run('instrument.load', { id: 'rack:orrery', t: first })]], () => is(first)?.of === 'orrery');
  await job('Another of its presets', [['the arrow beside its name', () => run('instrument.step', { by: 1, t: first })]], () => is(first).id !== 'rack:orrery');
  await job('Three knobs turned on its panel', [0, 1, 2].map(i => ['a knob, dragged', turn(first, i)]), () => is(first).changed);
  await job('Kept as my own', [['"Save as…"'], ['a name and Return', () => run('instrument.saveAs', { name: 'Night bells', t: first }), 12]], () => is(first).mine && !is(first).changed);
  await job('The same on another track', [['its name under the synth, dragged below the tracks', () => run('instrument.add', { id: 'mine:instruments/Night bells' })]], () => is(last()).name === 'Night bells' && last() === first + 1);
  await job('Its own copy: one knob, saved over', [['a knob, dragged', turn(first + 1, 0)], ['"Save"', () => run('instrument.save', { t: first + 1 })]], () => !is(last()).changed && is(first).changed !== undefined);
  await job('An LFO on a knob that nothing moved', [['an LFO, dragged onto the knob', () => { const d = A.destAt('tracks.' + first + '.host:' + knobs(first).find(p => p.slot < 0).key); A.U.track = first; return run('mod.wire', { src: 2, dst: d.id, amt: 25, key: d.key }); }]], () => M.song.tracks[first].patch.mod.some(m => m && m.amt));
  let jack = null;
  await job('The case opened, a module in it, patched, kept', [
    ['the panel made large'], ['"Open the case"', () => { A.U.track = last(); return run('rack.open', {}); }], ['"Modules"'],
    ['an oscillator', () => { const m = A.splModules.find(q => q.lib === 'east' && q.fn === 'oscillator'), had = new Set(graph(last()).nodes.map(n => n.id)); const r = run('rack.module', { def: { lib: 'east', fn: 'oscillator', title: m.title, args: m.args } }); return Promise.resolve(r).then(x => { jack = graph(last()).nodes.filter(n => !had.has(n.id)); return x; }); }],
    ['its output, dragged to a jack of the synth', () => { const rack = window.S88Racks.rackOf(graph(last())), to = rack.modules.find(m => W.list(graph(last())).some(x => x.name === m.name)), from = rack.modules.find(m => m !== to && jack.some(n => (m.nodes || []).includes(n.id) || m.jacks.some(j => j.node === n.id))), out = from.jacks.find(j => j.dir === 'out'), into = to.jacks.find(j => j.dir === 'in' && !j.wired); return run('rack.wire', { from: out.node, out: out.port ?? out.i ?? 0, to: into.node, in: into.port ?? into.i ?? 0 }); }],
    ['"Save as…"'], ['a name and Return', () => run('instrument.saveAs', { name: 'Night case', t: last() }), 11]], () => !!graph(last()).case && is(last()).name === 'Night case' && is(last()).of === 'orrery');
  for (const n of ['Night bells', 'Night case']) H.forget(n);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
