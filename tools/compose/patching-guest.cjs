// A GUEST AT THE RACK: an empty case is on the track, and their steps are played in it.
//   node tools/compose/patching-guest.cjs --sheet        node tools/compose/patching-guest.cjs STEPS.json
'use strict';
const { rack } = require('./rack-desk.cjs'), { guests } = require('./guests.cjs');
guests({
  ids: ['rack.read', 'rack.module', 'rack.wire', 'rack.unwire', 'rack.param', 'rack.remove', 'rack.why', 'edit.undo'],
  skip: ['node', 'out', 'in', 'cord', 'cords', 'lifted', 'corner', 'def', 'effect', 'row', 'before', 'spot', 'even', 'quick'],
  async begin() { const d = await rack(); await d.begin(); window.S88App.U.track = d.state.t; return d; },
  intro(d) {
    const K = window.S88RackCase, on = new Map(); for (const m of K.shelves(d.graph(), { all: window.S88App.splModules, song: d.song() })) { const k = K.groupOf(m); if (/^(SOURCE|FILTER|SHAPE|CONTROL|SEQUENCE|RANDOM|UTILITY)$/.test(k)) on.set(k, [...on.get(k) || [], K.titleOf(m)]); }
    return `An empty case, with a key held on it. In it now: ${d.cables().join(' | ')}\nModules there are:\n${[...on].map(([k, l]) => `  ${k}: ${l.join(', ')}`).join('\n')}\n\nCommands:`;
  },
  end: d => { const h = window.S88Racks.hear(d.graph(), { secs: 2 }); return [...d.cables(), `loudness ${h ? h.peak.toFixed(2) : 'none'}, movement ${h ? h.moves.toFixed(2) : 'none'}`]; },
});
