// A printed score of the app's own shelf (ui/spl/scores) as a song the engine plays: await score('bach-menuet-g').
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { createRequire } = require('module');
const UI = path.join(__dirname, '../../ui'), text = f => fs.readFileSync(path.join(UI, f), 'utf8');
let box = null;
function shelf() {
  if (box) return box.window;
  global.window ??= {}; require('../../ui/model.js');
  box = vm.createContext({ window: { S88: global.window.S88 }, console, require: createRequire(path.join(UI, 'os/doc/x.js')) }); box.window.window = box.window;
  for (const f of ['os/core/spl.js', 'os/music/tuning-line.js', 'os/music/world.js', 'generators/shelf.js', 'os/core/defs.js', 'os/doc/ops.js', 'os/doc/schema.js', 'os/doc/edits.js', 'os/doc/song-spl.js']) vm.runInContext(text(f), box, { filename: f });
  return box.window;
}
module.exports = async function score(id) {
  const W = shelf(); let song = null;
  const host = { song: () => ({}), has: () => true, check: () => [], whyNot: () => '', lib: () => null, exec: (cmd, a) => { if (cmd === 'song.put') song = a.value; return true; } };
  const r = await W.S88Spl.run(text('spl/scores/' + id + '.spl'), host, { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 });
  if (!r.ok || !song) throw Error(id + ': ' + (r.error || 'no song'));
  return JSON.parse(JSON.stringify(W.S88SongSpl.build(song)));
};
