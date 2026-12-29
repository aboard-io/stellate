// A song with an empty track for the Room. Both the guest and the scripted
// rehearsals use the public command graph, without mounting a WebGL page.
'use strict';
const { sit } = require('./session.cjs');

async function table(bpm = 100) {
  const b = await sit(), A = window.S88App, T = window.S88Tabletop;
  const run = async (id, args = {}) => {
    const result = await b.run(id, args);
    if (process.env.LOG) process.stderr.write(id + ' ' + JSON.stringify(args) + '\n');
    if (!result.ok) throw Error(id + ': ' + result.why);
  };
  await run('song.bpm', { value: bpm });
  await run('track.add', { mode: 0 });
  A.U.track = b.song().tracks.length - 1;
  b.log.length = 0;
  return { ...b, run, table: () => A.tabletop(), tape: () => b.song().tapeTable, called: t => T.called(A.tabletop(), t) };
}
module.exports = { table };
