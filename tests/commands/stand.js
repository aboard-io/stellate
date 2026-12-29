'use strict';
// A band in a room: tracks that each play one thing on the Table (ui/os/app/stand.js, docs/ROOM.md)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Tabletop: T, S88Hosts: Hosts } = window;
  const run = (id, a = {}) => C.exec(id, a), now = () => A.tabletop(), song = () => JSON.stringify(M.song), valid = () => assert.deepEqual(window.S88Schema.validate(M.song), []);
  const sent = () => Hosts.expand(M.song), stands = () => sent().tracks.map(x => x.stands ?? -1);
  return {
    'stand: furnishing a room preserves the player and the rack follows a slot'() {
      run('room.use', { t: 0, preset: 'plate-room' });
      const played = now().chosen;
      run('room.set', { slot: 4, key: 'STRIP', value: 25 });
      assert.equal(T.value(T.at(now(), 4), 'STRIP'), 25);
      run('room.add', { kind: 'baffle', x: 210, y: 100 });
      assert.equal(now().chosen, played);
      run('room.add', { kind: 'rack', x: 290, y: 100 });
      assert.equal(now().chosen, played);
      valid();
      doc.undo(); doc.undo(); doc.undo();
      assert.equal(T.value(T.at(now(), 4), 'STRIP'), 0);
      doc.undo();
    },
    'stand: a track goes into the room with its notes, its effects and its own sound kept, one undo'() {
      const was = song(), n = M.song.tracks.length, t = 1, tr = JSON.parse(JSON.stringify(M.song.tracks[t]));
      run('stand.put', { t, kind: 'trombone' }); assert.equal(M.song.tracks.length, n + 1, 'the room has a track'); valid();
      const q = M.song.tracks[t]; assert.deepEqual([q.patch, q.patterns, q.inserts, q.name].map(x => JSON.stringify(x)), [tr.patch, tr.patterns, tr.inserts, tr.name].map(x => JSON.stringify(x)));
      assert(now().room); const slot = A.standOf(t).slot; assert.equal(T.at(now(), slot).kind, 'trombone'); assert.deepEqual(A.standBy(slot), [t]); assert(!now().strings.length, 'nothing leads it past its microphone');
      const e = sent().tracks[t]; assert.equal(e.stands, slot); assert.equal(JSON.stringify(e.patterns.map(p => p.notes)), JSON.stringify(tr.patterns.map(p => p.notes)));
      doc.undo(); assert.equal(song(), was, 'one step'); doc.redo();
      run('stand.leave', { t }); assert.equal(JSON.stringify(M.song.tracks[t].patch), JSON.stringify(tr.patch)); assert(!M.song.tracks[t].host); assert(T.at(now(), slot), 'the trombone stays, and listens');
      const many = now().things.length; run('stand.put', { t: 2, kind: 'trombone' }); assert.equal(now().things.length, many, 'one that nobody plays is taken first'); assert.equal(A.standOf(2).slot, slot);
    },
    'stand: another player comes with a track of its own, and all of it is one undo'() {
      const was = song(), n = M.song.tracks.length; run('stand.add', { kind: 'cello' }); assert.equal(M.song.tracks.length, n + 2); valid(); assert.equal(A.standOf(n + 1).name, T.kind('cello').title); assert.equal(stands()[n + 1], A.standOf(n + 1).slot);
      run('stand.add', { kind: 'piano' }); assert.equal(M.song.tracks.length, n + 3, 'the room is there already'); doc.undo(); doc.undo(); assert.equal(song(), was);
      while (M.song.tracks.length < A.maxTracks()) C.exec('track.add', {}); assert(!C.can('stand.add', { kind: 'cello' })); assert(C.whyNot('stand.add', { kind: 'cello' }));
    },
    'stand: who plays a thing is said and changed; nobody, and it only listens'() {
      const n = M.song.tracks.length; run('stand.add', { kind: 'trombone' }); const slot = A.standOf(n + 1).slot, was = song();
      run('stand.by', { slot, track: 1 }); assert.deepEqual(A.standBy(slot), [1]); assert(!M.song.tracks[n + 1].host); valid(); doc.undo(); assert.equal(song(), was);
      run('stand.by', { slot }); assert.deepEqual(A.standBy(slot), []); assert(stands().every(s => s < 0)); assert(T.at(now(), slot));
      run('stand.by', { slot, fresh: true }); assert.equal(M.song.tracks.length, n + 3); assert.deepEqual(A.standBy(slot), [n + 2]); valid(); doc.undo(); assert.equal(M.song.tracks.length, n + 2);
      assert(!C.can('stand.by', { slot, track: n }), 'the room plays nothing in itself'); assert(C.whyNot('stand.by', { slot, track: n })); assert(!C.can('stand.by', { slot: 'Trumpet', track: 1 }));
    },
    'stand: what is taken off the Table removes its player track; room.off gives players their own sound back, in one step'() {
      const n = M.song.tracks.length; run('stand.put', { t: 1, kind: 'trombone' }); const slot = A.standOf(1).slot, was = song();
      run('room.take', { slot }); assert.equal(M.song.tracks.length, n, 'removing in Room removes the track'); doc.undo(); assert.equal(song(), was); run('room.off'); assert(!M.song.tracks[1].host); doc.undo(); assert.equal(song(), was);
      // (the room's track thrown away: until it is back they play their own)
      C.exec('track.remove', { t: n }, { confirmed: true }); assert.equal(M.song.tracks.length, n); assert.deepEqual(stands().filter(s => s >= 0), []); assert.equal(JSON.stringify(sent().tracks[1].patch.ops), JSON.stringify(M.song.tracks[1].patch.ops));
    },
    'stand: a copy of a player gets a body like it, of its own'() {
      run('stand.put', { t: 1, kind: 'piano' }); C.exec('track.duplicate', { t: 1 });
      const e = sent().tracks, [a, b] = [A.standOf(1), A.standOf(2)];
      assert.equal(e[1].stands, a.slot); assert.equal(e[2].stands, b.slot); assert.notEqual(a.slot, b.slot);
      assert.equal(T.at(now(), b.slot).kind, 'piano'); assert(e[2].playsInto == null);
    },
    'stand: of a drum kit the snare plays the snare'() {
      const n = M.song.tracks.length; C.exec('track.add', { mode: 3 }); C.exec('stand.put', { t: n }); assert.equal(T.at(now(), A.standOf(n).slot).kind, 'snare');
      const kit = M.song.tracks[n].kit.map(p => ({ ...p })); kit[0].name = 'KICK'; kit[1].name = 'SNARE 1'; const s = { ...M.song, tracks: M.song.tracks.map((x, k) => (k === n ? { ...x, kit, patterns: [{ ...x.patterns[0], notes: [M.note({ s: 0, n: 0 }), M.note({ s: 4, n: 1 })] }] } : x)) };
      assert.deepEqual(Hosts.expand(s, false).tracks[n].patterns[0].notes.map(q => [q.s, q.n]), [[4, 37]]);
    },
    'stand: the room has a size, walls and one slider; a table without one is as it was'() {
      run('room.use', { t: 1 }); assert(!now().room); assert(!('room' in JSON.parse(T.spec(now())))); run('stand.add', { kind: 'piano' });
      run('room.size', { w: 2400, walls: 'STONE', mix: 80 }); assert.deepEqual({ ...now().room }, { w: 2400, d: 600, h: 300, walls: 'STONE', mix: 80 }); run('room.size', { w: 9e9, walls: 'JELLY' }); assert.equal(now().room.w, 4000); assert.equal(now().room.walls, 'WOOD'); valid();
      run('room.size', { off: true }); assert(!now().room);
    },
    'room: an untouched song takes its name and is tidied, a written one stays as it is'() {
      const O = window.S88Ops; C.exec('song.load', { song: M.initSong(2), fresh: true }); const bare = song();
      run('room.use', { t: 0, preset: 'pile' }); valid();
      assert.equal(M.song.name, 'Cellos into a piano'); assert(!M.song.tracks.some(t => t.name === 'BASS'));
      run('room.use', { t: 0, preset: 'drums' }); assert.equal(M.song.name, 'Clockwork drum machine', 'the next room, the next title');
      doc.undo(); doc.undo(); assert.equal(song(), bare, 'one step each');
      const last = M.song.tracks.length - 1, notes = [M.note({ s: 0, n: 60, l: 1, v: 90 })];
      doc.dispatch([O.set(['tracks', last, 'patterns', 0, 'notes'], notes)], { label: 'x' }); const name = M.song.name;
      run('room.use', { t: 0, preset: 'drums' }); assert.equal(M.song.name, name); assert.equal(M.song.tracks.length, last + 1, 'what is written stays, with all beside it');
    },
    'room: a starter that somebody has changed is kept, and so is a player with an effect of its own'() {
      const O = window.S88Ops, fresh = () => C.exec('song.load', { song: M.initSong(2), fresh: true }), set = op => doc.dispatch([op], { label: 'x' });
      for (const [path, value] of [['level', 33], ['lyric', 'la la'], ['patch', M.patch({ name: 'MINE', cut: 20 })]]) {
        fresh(); set(O.set(['tracks', 1, path], value)); run('room.use', { t: 0, preset: 'pile' });
        assert.deepEqual(M.song.tracks[1]?.[path], value, path + JSON.stringify([M.song.name, M.song.tracks.map(t => [t.name, t.lyric])])); assert.equal(M.song.name, 'NEW SONG');
      }
      fresh(); run('room.use', { t: 0, preset: 'cello-everything' }); const k = M.song.tracks.length - 1;
      set(O.set(['tracks', k, 'inserts'], [{ type: 'FUZZLAB', p: [50, 50, 50, 50], mix: 100 }])); run('room.use', { t: 0, preset: 'drums' });
      assert.equal(M.song.tracks.length, 2, 'the one with an effect stays');
    },
    'room: a long piece in several scenes goes, scenes and all, when another room is chosen'() {
      C.exec('song.load', { song: M.initSong(2), fresh: true }); run('room.use', { t: 0, preset: 'cello-everything' }); valid();
      assert(M.song.scenes.length > 1); assert(M.song.tracks.length > 4);
      run('room.use', { t: 0, preset: 'drums' }); valid(); assert.deepEqual([M.song.tracks.length, M.song.scenes.length, M.song.sections.length], [1, 1, 1]);
      run('room.use', { t: 0, preset: 'cello-everything' }); run('room.use', { t: 0, preset: 'cello-bricks' }); valid();
      assert.equal(new Set(M.song.scenes.map(x => x.id)).size, M.song.scenes.length);
    },
    'stand: a start with players brings their tracks, once, and one undo takes them all'() {
      for (const p of T.START.filter(q => q.players)) {
        const was = song(), n = M.song.tracks.length; run('room.use', { t: 0, preset: p.id }); assert.equal(M.song.tracks.length, n + p.players.length); valid();
        p.players.forEach((q, k) => { assert.equal(A.standOf(n + k).slot, q.slot); assert.equal(M.song.tracks[n + k].patterns.reduce((m, x) => m + x.notes.length, 0), q.notes.length, p.id); }); assert(M.song.scenes.every(s => s.pats.slice(n).every(x => x === 0))); doc.undo(); assert.equal(song(), was);
      }
      const n = M.song.tracks.length, mine = JSON.stringify(M.song.tracks.slice(1).map(x => x.patterns)); run('room.use', { t: 0, preset: 'trio-room' }); const was = song(); run('room.use', { t: 0, preset: 'everybody' });
      assert.equal(M.song.tracks.length, n + 6, 'the trio has gone'); assert.equal(JSON.stringify(M.song.tracks.slice(1, n).map(x => x.patterns)), mine); valid(); doc.undo(); assert.equal(song(), was, 'one step');
      C.exec('track.mute', { t: n }); doc.dispatch([window.S88Ops.set(['tracks', n, 'patterns', 0, 'notes'], [])], { label: 'x' }); run('room.use', { t: 0, preset: 'everybody' }); assert.equal(M.song.tracks.length, n + 7, 'one that was written on stays');
      assert(T.START.filter(q => q.players).length >= 2);
    },
    async 'stand: a synth is its track\'s own rack in the room, heard from a loudspeaker; the rack is not touched'() {
      const read = f => require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/racks', f + '.spl'), 'utf8');
      assert(!C.can('stand.put', { t: 1, kind: 'synth' }), 'no rack, no synth'); assert(C.whyNot('stand.put', { t: 1, kind: 'synth' }));
      const r = await A.splRun(read('taproot')); assert(r.ok, r.error); const t = M.song.tracks.findIndex((_, k) => Hosts.at(M.song, k)?.kind === 'rack'), was = song(), rack = JSON.stringify(M.song.tracks[t].patch), n = M.song.tracks.length;
      run('stand.put', { t, kind: 'synth' }); valid(); assert.equal(M.song.tracks.length, n + 1, 'the room'); assert(!M.song.tracks[t].host); assert.equal(JSON.stringify(M.song.tracks[t].patch), rack);
      const slot = A.standOf(t).slot, x = T.at(now(), slot); assert.equal(x.kind, 'synth'); assert.deepEqual(A.standBy(slot), [t]); assert.equal(sent().tracks[t].stands, slot); assert.equal(Hosts.at(M.song, t).kind, 'rack', 'its knobs are its own still');
      assert.equal(x.box.length, 3); assert(x.box[0] > 100 && x.box[0] < 140); assert(!C.can('stand.put', { t, kind: 'synth' }), 'it stands there already'); assert(JSON.parse(T.spec(now())).things.some(q => q.box && q.horn));
      doc.undo(); assert.equal(song(), was, 'one step'); doc.redo();
      const there = song(); run('stand.speaker', { slot, x: 200, y: -50, turn: 90 }); valid(); assert.deepEqual([...T.at(now(), slot).horn].map(Math.round), [Math.round(200 - x.x), Math.round(-50 - x.y), 90]); doc.undo(); assert.equal(song(), there);
      const key = Hosts.main(M.song, t)[0]; run('track.knobs', { t, set: { [key.key]: key.min } }); assert.equal(Hosts.main(M.song, t)[0].value, key.min); doc.undo(); assert.equal(song(), there);
      run('stand.leave', { t }); assert(A.standBy(slot).length === 0); assert.equal(sent().tracks[t].stands ?? -1, -1); assert(T.at(now(), slot), 'its case stays'); doc.undo();
      run('stand.by', { slot }); assert.deepEqual(A.standBy(slot), []); run('stand.by', { slot, track: t }); assert.deepEqual(A.standBy(slot), [t]); valid();
      C.exec('track.duplicate', { t }); assert.notEqual(M.song.tracks[t + 1].stands, slot, 'a copy gets its own place'); doc.undo(); const beforeTake = M.song.tracks.length; run('room.take', { slot }); assert.equal(M.song.tracks.length, beforeTake - 1); valid(); doc.undo(); assert.equal(JSON.stringify(M.song.tracks[t].patch), rack); valid();
    },
    async 'stand: who goes from a synth to another instrument stands at one thing, and with the room everybody has gone from it'() {
      const r = await A.splRun(require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/racks/taproot.spl'), 'utf8')); assert(r.ok, r.error); const t = M.song.tracks.findIndex((_, k) => Hosts.at(M.song, k)?.kind === 'rack'); run('stand.put', { t, kind: 'synth' });
      const both = song(); run('stand.put', { t, kind: 'trombone' }); assert.equal(M.song.tracks[t].host.id, 'stand'); assert(M.song.tracks[t].stands == null, 'and not at the synth as well'); valid(); run('stand.leave', { t }); assert(!A.standOf(t), 'it has left'); doc.undo(); doc.undo(); assert.equal(song(), both);
      run('stand.add', { kind: 'piano' }); const n = M.song.tracks.findIndex(x => x.host?.id === T.ID); run('track.remove', { t: n }); assert(M.song.tracks.every(x => x.stands == null && x.host?.id !== 'stand'), 'nobody stands in a room that is not there'); valid();
      run('stand.add', { kind: 'trombone' }); assert.equal(A.standBy(now().things[0].slot).length, 1, 'and nobody comes back into another'); valid();
    },
  };
};
