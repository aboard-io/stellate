// STELLATE 88: MODULAR, the oscillator that is a rack. Choosing it on an operator builds a rack (a script in
// ui/spl/racks, its modules from ui/spl/libraries/modular) as a VOICE design and plays it on that operator LIVE, so
// every knob and cable is heard as it moves. Its faceplate is on SOUND; op.rack (os/app/sound.js) opens the rack.
//
// A rack file builds its rack, then `play(r, hold)` puts it on an operator; what follows is its own demonstration (a
// pattern to hear it by), and its `track.select` says where that demonstration plays. MODULAR runs the file up to
// play, on the track and operator you are on, and does play's part itself.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, U = window.S88State.U, L = window.S88L, Host = window.S88Host;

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
C.defs('modular', [
  { id: 'op.modular', args: { k: 'int', name: 'str' }, label: (c, a) => { const r = A.modularRacks().find(x => x.id === a.name); return r ? r.title : 'MODULAR'; }, icon: 'T_OSC',
    tip: (c, a) => { const r = A.modularRacks().find(x => x.id === a.name); return 'Make operator ' + 'ABCD'[a.k | 0] + ' a modular synth' + (r ? ': ' + r.title + (r.about ? '. ' + r.about : '') : ''); },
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
      await C.exec('design.use', {}); await C.exec('op.live', { k });
      for (const [key, value] of /** @type {[string, number][]} */ ([['a', 1], ['s', 100], ['r', b.hold]])) await C.exec('env.value', { k, key, where: 'op', value });
      return null; } },
  { id: 'design.module', args: { lib: 'str', fn: 'str' }, label: (c, a) => { const m = moduleOf(a); return m ? m.title : 'A MODULE'; }, icon: 'plus',
    tip: (c, a) => { const m = moduleOf(a); return m ? m.title + ': ' + m.about : 'Add a module to the rack'; },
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
})();
