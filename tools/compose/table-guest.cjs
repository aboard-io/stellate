// A GUEST AT THE TABLE: a song with an empty table, and their steps are played at it.
//   node tools/compose/table-guest.cjs --sheet        node tools/compose/table-guest.cjs STEPS.json
'use strict';
const { table } = require('./table-desk.cjs'), { guests } = require('./guests.cjs');
guests({
  ids: ['tabletop.use', 'tabletop.read', 'tabletop.add', 'tabletop.bring', 'tabletop.take', 'tabletop.move', 'tabletop.set', 'tabletop.tie', 'tabletop.untie', 'tabletop.pattern', 'tabletop.inTime', 'tapeTable.use', 'tapeTable.bars', 'tapeTable.lock', 'song.bpm', 'edit.undo'],
  skip: ['t', 'fromEnd', 'toEnd', 'notes'],
  async begin() { const d = await table(); await d.begin(); d.quiet('song.bpm', { value: 96 }); window.S88App.U.track = d.state.t; return d; },
  intro: () => { const T = window.S88Tabletop, says = l => l.map(p => `${p.id} (${p.name || p.title})`).join(', ');
    return `A song at 96 bpm, and no table in it yet. Whole tables, for preset: ${says(T.START)}\nThings, for kind: ${says(T.THINGS)}\nLayouts of the tape, for tapeTable.use: ${says(window.S88App.tapeTables)}\nPlaces are in centimetres from the middle.\n\nCommands:`; },
  end: async d => { const r = await d.C.run('tabletop.read', {}); return Object.entries(r.gave || { none: r.why }).map(([k, v]) => `${k}: ${[v].flat().join(' | ')}`); },
});
