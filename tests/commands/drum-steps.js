'use strict';
// A step of a drum machine (ui/os/app/drum-steps.js): its chance, its roll, its tune, and a whole beat put in; and the hundred
// beats of the machines of docs/CLONES.md, each written and read back.
require('../../ui/kit/drum-beats.js');
const fs = require('node:fs'), path = require('node:path');
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: doc, S88App: A, S88: M, S88DrumMachines: D } = window, B = globalThis.S88DrumBeats, kits = JSON.parse(fs.readFileSync(path.join(__dirname, '../../ui/presets/kits.json'), 'utf8'));
  // Since 6659c5514 even a fresh load checks every section against its tracks.
  const start = id => { const k = kits.find(x => x.name.toLowerCase() === (id === 'crate' ? 'dust crate kit' : id + ' machine kit')), s = JSON.parse(JSON.stringify(M.song)), t = M.newTrack(0, { name: 'BEAT', mode: 3, kit: k.kit.map(M.patch) }); s.tracks = [t]; s.scenes = s.scenes.map(x => ({ ...x, pats: [0] })); s.sections = []; assert(doc.load(s), doc.errors.at(-1)); A.U.track = 0; return D.of(M.song.tracks[0]); };
  const pat = () => M.song.tracks[0].patterns[0];
  return {
    'drum steps: a chance and a roll are the note\'s own, and each is one step back'() {
      start('mayfly'); C.exec('drum.hit', { pad: 3, s: 4, on: true }); const n = doc.history.length;
      C.exec('drum.step', { pad: 3, s: 4, p: 50 }); C.exec('drum.step', { pad: 3, s: 4, r: 3 }); assert.equal(pat().notes[0].p, 50); assert.equal(pat().notes[0].r, 3); assert.equal(doc.history.length, n + 2);
      doc.undo(); assert.equal(pat().notes[0].r, 1); assert.equal(C.can('drum.step', { pad: 3, s: 5, p: 50 }), false);
    },
    'drum steps: a tune is a lane of the pad\'s, and the lane goes when the last tune does'() {
      start('mayfly'); C.exec('drum.hit', { pad: 5, s: 2, on: true }); C.exec('drum.tune', { pad: 5, s: 2, semis: 7 }); const l = pat().lanes[0]; assert.equal(l.dst, 'PAD 6 TUNE'); assert.equal(l.vals.length, pat().len);
      for (let k = -24; k <= 24; ++k) assert.equal(A.drumSteps.toSemis(A.drumSteps.toLane(k)), k, 'semitone ' + k); assert.equal(A.drumSteps.tuneOf(pat(), 5, 2), 7); assert.equal(A.drumSteps.tuneOf(pat(), 5, 3), 0);
      C.exec('drum.tune', { pad: 5, s: 2, semis: 0 }); assert.equal(pat().lanes.length, 0);
    },
    'drum steps: every beat of every machine goes in as an ordinary pattern, and out with one undo'() {
      assert.equal(B.ids.length, 6); const said = new Set();
      for (const id of B.ids) { const m = start(id); assert(m && m.id === id, id + ' knows its kit'); const l = B.of(id); assert.equal(l.length, 20, id);
        for (const b of l) { assert(!said.has(b.name), b.name + ' is said twice'); said.add(b.name); const x = B.read(m, b), was = JSON.stringify(M.song), n = doc.history.length; assert(C.exec('drum.beat', x) !== false, b.name); assert.equal(pat().notes.length, x.hits.length); assert.equal(pat().len, x.len); assert(x.hits.length > 4, b.name); assert(doc.history.length <= n + 1); doc.undo(); assert.equal(JSON.stringify(M.song), was, b.name + ' undone'); } }
    },
    'drum steps: every machine has twelve kits, and every kit is its machine'() {
      start('mayfly');
      const by = {}; for (const k of kits) { const m = D.of({ mode: 3, kit: k.kit }); if (m) (by[m.id] ||= []).push(k.name); if (m && B.ids.includes(m.id)) assert(C.exec('sound.put', { sound: { kit: k.kit } }, { at: { track: 0 } }) !== false, k.name + ' goes on a track'); } for (const id of B.ids) assert.equal(by[id].length, id === 'crate' ? 18 : 12, id + ' ' + by[id]);
    },
    'drum steps: every knob of every machine turns, and says what it moved'() {
      for (const id of B.ids) { start(id); for (const p of D.params(M.song.tracks[0]).filter(x => x.pad >= 0)) for (const v of [0, 3.3, 10]) { const r = D.ops(M.song, 0, p.key, v); assert.equal(r.error, ''); const s = window.S88Ops.applyAll(M.song, r.ops), now = D.params(s.tracks[0]).find(x => x.key === p.key).value; assert(Math.abs(now - v) < .06, id + ' ' + p.key + ' ' + v + ' ' + now); } }
    },
  };
};
