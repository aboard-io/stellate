// A GUEST AT THE TABLE: a song with an empty table, and their steps are played at it.
//   node tools/compose/table-guest.cjs --sheet        node tools/compose/table-guest.cjs STEPS.json
'use strict';
const { table } = require('./table-desk.cjs'), { guests } = require('./guests.cjs');
guests({
  ids: ['room.use', 'room.read', 'room.add', 'room.bring', 'room.take', 'room.move', 'room.set', 'room.tie', 'room.untie', 'room.pattern', 'room.inTime', 'room.tape.use', 'room.tape.bars', 'room.tape.lock', 'song.bpm', 'edit.undo'],
  skip: ['t', 'fromEnd', 'toEnd', 'notes'],
  async begin() { const d = await table(); await d.begin(); d.quiet('song.bpm', { value: 96 }); window.S88App.U.track = d.state.t; return d; },
  intro: () => { const T = window.S88Tabletop, says = l => l.map(p => `${p.id} (${p.name || p.title})`).join(', ');
    return `A song at 96 bpm, and no table in it yet. Whole tables, for preset: ${says(T.START)}\nThings, for kind: ${says(T.THINGS)}\nLayouts of the tape, for room.tape.use: ${says(window.S88App.tapeTables)}\nPlaces are in centimetres from the middle.\n\nCommands:`; },
  end: async d => { const r = await d.C.run('room.read', {}); return Object.entries(r.gave || { none: r.why }).map(([k, v]) => `${k}: ${[v].flat().join(' | ')}`); },
});
