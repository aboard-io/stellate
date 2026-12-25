'use strict';
// The Fourth Hand's commands (ui/os/app/lab-fourth.js, ui/os/core/lab-fourth.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Fourth: F, S88LabStore: Store, S88Schema: Schema } = window;
  const run = (id, a = {}) => C.exec('fourth.' + id, a), now = () => Store.state('fourth');
  return {
    'fourth: three starts, each whole; pins put in, moved and taken out, a step of undo for each'() {
      for (const p of F.START) { run('use', { value: p.id }); assert.deepEqual(F.read(now()), now()); assert.deepEqual(Schema.validate(M.song), []); }
      run('use', { value: 'tune' }); const n = now().wheels[0].pins.length;
      run('pin', { wheel: 1, at: 5, tongue: 3, high: 0.25 }); const pin = now().wheels[0].pins.at(-1); assert.equal(now().wheels[0].pins.length, n + 1); assert.equal(F.speaks(now().wheels[0], pin), 5);
      run('move', { wheel: 1, pin: pin.id, at: 6.5, drum: true }); const is = now().wheels[0].pins.at(-1); assert.equal(is.drum, 1); assert(!('tongue' in is)); assert(Math.abs(F.speaks(now().wheels[0], is) - 6.5) < 1e-4);
      doc.undo(); assert.deepEqual(now().wheels[0].pins.at(-1), pin); run('unpin', { wheel: 1, pin: pin.id }); assert.equal(now().wheels[0].pins.length, n); doc.undo(); assert.equal(now().wheels[0].pins.length, n + 1);
      assert(!C.can('fourth.unpin', { wheel: 1, pin: 999 })); assert(!C.can('fourth.pin', { wheel: 3, at: 0 })); run('bare'); assert(!C.can('fourth.bare')); assert(!C.can('fourth.print'));
    },
    'fourth: a wheel keeps its pins when its teeth change; a drag is one step; any junk is a machine'() {
      run('use', { value: 'three' }); const turns = now().wheels[1].pins.map(p => p.turn); C.exec('fourth.set', { control: 'wheel2.teeth', value: 15 }); assert.deepEqual(now().wheels[1].pins.map(p => p.turn), turns); assert.equal(F.bars(now()), 15);
      const was = JSON.stringify(now()); for (const value of [1, 5, 9]) C.exec('fourth.set', { control: 'comb.stiff', value }, { merge: 'drag' }); assert.equal(now().comb.stiff, 9); doc.undo(); assert.equal(JSON.stringify(now()), was);
      C.exec('fourth.set', { control: 'comb.held', value: 1 }); assert.equal(now().comb.held, 1);
      for (const s of [null, 7, { wheels: [null, { teeth: 1e9, pins: [null, 4, { id: 2, turn: 'x', high: -3 }, { id: 2, turn: -0.25, drum: 1 }] }], comb: 'x', low: NaN }]) { const q = F.read(s); assert.deepEqual(F.read(q), q); assert.equal(new Set(q.wheels[1].pins.map(p => p.id)).size, q.wheels[1].pins.length); }
    },
    'fourth: a place that is no number is refused, on the lab and on a track'() {
      run('use', { value: 'tune' }); const was = JSON.stringify(now()), p = now().wheels[0].pins[0].id;
      for (const at of [NaN, Infinity, -Infinity]) { assert(!C.can('fourth.pin', { wheel: 1, at }), 'pin ' + at); assert(!C.can('fourth.move', { wheel: 1, pin: p, at }), 'move ' + at); }
      for (const more of [{ high: NaN }, { tongue: Infinity }]) assert(!C.can('fourth.move', { wheel: 1, pin: p, ...more }), JSON.stringify(more)); assert.equal(JSON.stringify(now()), was);
      const H = window.S88Hosts.get ? window.S88Hosts.get('fourth') : window.S88Hosts.HOSTS.fourth, s = F.start('tune'); for (const [k, v] of [['comb.gap', 9], ['drive.fly', -5], ['low', 1e9], ['felt', NaN]]) H.set(s, k, v); assert.deepEqual([s.comb.gap, s.drive.fly, s.low, s.felt], [0.3, 0, 84, 0]);
    },
    'fourth: what a page did to its copy is done by the commands, in one step'() {
      run('use', { value: 'tune' }); const page = Store.page('fourth', { moved() {} }), was = JSON.stringify(now()), s = page.now();
      s.wheels[0].pins[3].turn = 0.4; s.wheels[0].pins[3].high = 0.3; s.drive.fly = 12; s.wheels[1].pins.splice(1, 1);
      const acts = page.push(s); page.stop(); assert.deepEqual(acts.map(a => a[0]).sort(), ['move', 'set', 'unpin']); assert.deepEqual(now(), s); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'fourth: kept as a track\'s instrument, it holds the crank; its settings are the track\'s'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length; run('keep'); const tr = M.song.tracks[n]; assert.equal(tr.host.id, 'fourth'); assert.deepEqual(Schema.validate(M.song), []); assert(M.song.scenes.every(x => x.pats[n] === 0), 'it turns in every scene');
      const g = window.S88Hosts.expand(M.song), on = g.tracks.find(t => (t.inserts || []).some(i => i.fourth)); assert(on, 'the engine is given it'); assert(on.patterns.some(p => p && p.notes.some(q => q.n === 0)), 'and its crank is held');
      C.exec('fourth.set', { control: 'drive.fly', value: 77, t: n }); assert.equal(M.song.tracks[n].host.state.drive.fly, 77); assert.notEqual(now().drive.fly, 77);
      doc.undo(); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
    async 'fourth: written as notes, as late and as loud as it plays, the hammer on a track of its own'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length, call = M.call, asked = [];
      // [at, meant, how, wheel, pin, lane, kind]: a pluck, a miss, a pluck a little late, a blow, its rattle, and one after the end
      M.call = async (...a) => { asked.push(a); return [0.02, 0, 0.2, 1, 0, 4, 2, 0.02, 0, 0.01, 1, 1, 12, 3, 3.21, 3, 0.1, 1, 2, 3, 2, 4.05, 4, 400, 0, 2, 25, 4, 4.1, 4, 120, 0, 2, 25, 5, 8.05, 8, 40, 0, 2, 25, 4, 15.9, 16, 0.2, 1, 0, 4, 2]; };
      try { await run('print'); } finally { M.call = call; }
      assert.equal(asked[0][0], 'fourthHits'); assert.deepEqual(M.song.tracks[n].patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[0, 2, 52], [3, 21, 51]]); assert.equal(M.song.tracks[n + 1].mode, 3); assert.deepEqual(M.song.tracks[n + 1].patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[4, 5, 36], [8, 5, 36]]);
      assert.deepEqual(Schema.validate(M.song), []); doc.undo(); assert.equal(M.song.tracks.length, n, 'one step');
    },
    async 'fourth: a script builds it'() {
      const r = await window.S88Spl.run('fourth.use value="tune"\nfourth.bare\nfourth.set control="wheel2.teeth" value=15\nfourth.pin wheel=2 at=3 tongue=7 high=0.3\nfourth.pin wheel=1 at=0 drum=true', A.splHost); assert(r.ok, r.error && r.error.message);
      assert.equal(now().wheels[1].teeth, 15); assert.equal(now().wheels[1].pins[0].tongue, 7); assert.equal(now().wheels[0].pins[0].drum, 1);
    },
  };
};
