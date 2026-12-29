'use strict';
// Machine Builder commands (ui/os/app/machine-builder.js, ui/os/core/machine-builder.js, ui/os/core/machine-plate.js)
module.exports = (H, assert) => {
  const { S88C: C, S88: M, S88Doc: doc, S88MachineBuilder: F, S88MachinePlate: P, S88LabStore: Store, S88Schema: Schema } = window;
  const run = (id, a = {}) => { assert(C.when('builder.' + id, a), id + ' ' + JSON.stringify(a) + ': ' + C.whyNot('builder.' + id, a)); return C.exec('builder.' + id, a); }, no = (id, a = {}) => !C.when('builder.' + id, a), now = t => Store.state('builder', t);
  const of = (kind, k = 0, t = undefined) => now(t).parts.filter(p => p.kind === kind)[k], same = (a, b, say) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), say);
  const rate = (id, out = false) => { const V = F.plate(now()), v = V.parts.get(id), r = V.arbors[out ? v.out : v.arbor].rate; return r && r.n + '/' + r.d; };
  const empty = () => run('use', { value: 'empty' });
  return {
    'builder: every mechanism and Room clockwork machine is whole, fits its plate, and is driven'() {
      for (const p of F.START) {
        run('use', { value: p.id }); assert.deepEqual(F.read(now()), now()); assert.deepEqual(Schema.validate(M.song), []);
        for (const q of now().parts) { assert.equal(F.inWay(now(), q.id), '', p.id + ' ' + q.id); assert(rate(q.id), p.id + ': ' + q.id + ' is driven'); }
        assert(Number.isFinite(F.bars(now()))); assert(now().parts.filter(q => q.kind === 'box').length < 2);
      }
      const used = new Set(F.START.flatMap(p => F.start(p.id).parts.map(q => q.kind))); assert.deepEqual(F.KINDS.filter(k => !used.has(k)), [], 'each kind is in a start');
      for (const cw of F.CLOCKWORK) assert(F.START.some(p => p.id === cw), 'Room clockwork machine ported: ' + cw);
    },
    'builder: the box is written as a pattern is; it says when it is changed, and goes back'() {
      run('use', { value: 'tune' }); const box = of('box'), was = box.notes; assert(!F.changed(box)); assert(no('back'));
      run('notes', { part: box.id, value: [{ s: 0, n: 60, l: 2, v: 100 }, { s: 40, n: 62, l: 1, v: 90 }, { s: 4, n: 64, l: 1, v: 90, o: 20 }] });
      assert(F.changed(of('box'))); assert.deepEqual(of('box').notes.map(n => [n.s, n.n]), [[0, 60], [4, 64]], 'what is past the turn is not there');
      assert(Math.abs(P.spec(now(), () => ({})).box.pins[1][0] - 4.2 / 32) < 1e-6); run('back'); assert(!F.changed(of('box'))); assert.deepEqual(of('box').notes, was); doc.undo(); assert(F.changed(of('box')));
      assert(no('notes', { part: box.id, value: [{ s: 0 }] }), 'a note has a key'); assert(no('notes', { part: 2, value: [] }), 'a gear has none'); assert(no('add', { kind: 'box', by: 2, at: 90 }), 'one box');
      run('bare'); assert(no('bare'));
    },
    'builder: a hammer and a bellows by their steps, and what stands under a hammer'() {
      run('use', { value: 'beat' }); const h = of('hammer'), n = h.notes.length;
      run('step', { part: h.id, step: 5, v: 50 }); assert.equal(of('hammer').notes.length, n + 1); assert.equal(of('hammer').notes.find(x => x.s === 5).v, 50);
      run('step', { part: h.id, step: 5, v: 0 }); assert.equal(of('hammer').notes.length, n); assert(no('step', { part: h.id, step: 16, v: 9 }));
      for (const k of Object.keys(F.SOUNDS)) { if (of('hammer').what !== k) run('sound', { part: h.id, value: k }); assert.equal(of('hammer').what, k); assert.equal(F.inWay(now(), h.id), ''); } assert(no('sound', { part: h.id, value: 'gong' }));
      run('use', { value: 'breath' }); const b = of('bellows'); run('step', { part: b.id, step: 48, v: 60, l: 8 }); same(of('bellows').notes.at(-1), { s: 48, l: 8, v: 60 });
    },
    'builder: a part meshes with what it is set against, stands on what it is set on, and what it drove stands still when it goes'() {
      empty(); run('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }); run('add', { kind: 'box', teeth: 20, by: 2, at: 30 });
      assert.deepEqual([rate(2), rate(3)], ['1/24', '1/20']); const V = F.plate(now()); assert.deepEqual([1, 2, 3].map(i => V.arbors[V.parts.get(i).arbor].dir), [1, -1, 1], 'each turns against the last');
      const a = V.parts.get(2), b = V.parts.get(3); assert(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 22) < 1e-9, 'as far apart as their teeth say'); run('add', { kind: 'gear', teeth: 16, on: 3 }); assert.equal(rate(4), '1/20', 'on one arbor they are one');
      assert(no('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }), 'two cannot stand in one place'); assert(no('place', { part: 2, by: 4, at: 0 }), 'nor drive what drives it'); assert(no('place', { part: 2, x: 1, y: 50 }), 'nor hang over the edge'); assert(no('add', { kind: 'gear', by: 77 })); assert(no('add', { kind: 'snail' }));
      run('place', { part: 2, by: 1, at: 55 }); assert.notEqual(F.plate(now()).parts.get(3).x, b.x, 'what it drives goes with it'); doc.undo(); const was = JSON.stringify(now());
      run('take', { part: 2 }); assert.equal(now().parts.length, 2); assert.equal(rate(3), null, 'nothing drives it'); const c = F.plate(now()).parts.get(3); assert(Math.hypot(c.x - b.x, c.y - b.y) < 0.02, 'it stands where it stood'); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'builder: save, reopen, and place in the Room'() {
      run('use', { value: 'pegwheel' });
      const h = of('hammer');
      run('sound', { part: h.id, value: 'bell' });
      run('save', { name: 'Bell Wheel' });
      assert(now().saved['bell-wheel'], 'saved by slug');
      run('use', { value: 'empty' });
      assert.equal(now().parts.length, 0);
      run('use', { value: 'bell-wheel' });
      assert.equal(of('hammer').what, 'bell', 'reopened saved machine keeps edits');
      run('toRoom');
      const bt = M.song.tracks.find(tr => tr.host?.id === 'builder');
      assert(bt, 'builder track created');
      assert(bt.stands >= 0, 'builder track seated in Room');
      assert.deepEqual(Schema.validate(M.song), []);
    },
    'builder: a part plays a track; the track moved, it goes with it; the track gone, it has its own sound again'() {
      run('use', { value: 'beat' }); const h = of('hammer').id, n = M.song.tracks.length; C.exec('track.add', { mode: 0 }); C.exec('track.add', { mode: 3 }); assert.equal(M.song.tracks.length, n + 2);
      run('plays', { part: of('box').id, track: n }); run('plays', { part: h, track: n + 1 }); assert.equal(of('box').voice, n); assert.equal(of('hammer').note, 36, 'a kit is struck on its first pad');
      const spec = JSON.parse(F.spec(now())); assert.equal(spec.box.to, n); assert.equal(spec.cams[0].drum, 1); same(F.voices(now(), M.song).sort((a, b) => a - b), [n, n + 1]);
      C.exec('track.move', { from: n, to: 0 }); assert.equal(of('box').voice, 0, 'it goes with its track'); doc.undo(); assert.equal(of('box').voice, n);
      C.exec('track.remove', { t: n }, { confirmed: true }); assert.equal(of('box').voice, undefined); assert.equal(of('hammer').voice, n); doc.undo(); assert.equal(of('box').voice, n); run('plays', { part: h }); assert.equal(of('hammer').voice, undefined); assert(no('plays', { part: h, track: 77 }));
    },
    'builder: kept as a track instrument, it holds the crank and syncs its box with pattern 0'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length; run('keep'); const tr = () => M.song.tracks[n]; assert.equal(tr().host.id, 'builder'); assert.deepEqual(Schema.validate(M.song), []); assert(M.song.scenes.every(x => x.pats[n] === 0), 'it turns in every scene');
      const given = () => { const g = window.S88Hosts.expand(M.song), on = g.tracks.find(t => (t.inserts || []).some(i => i.fourth)); assert(on.patterns.some(p => p && p.notes.some(q => q.n === 0)), 'its crank is held'); return JSON.parse(on.inserts.find(i => i.fourth).fourth); };
      assert.equal(given().box.pins.length, of('box').notes.length); assert.deepEqual(tr().patterns[0].notes.map(q => q.n), of('box').notes.map(q => q.n));
      const notes = tr().patterns[0].notes.slice(0, 2); doc.dispatch([window.S88Ops.set(['tracks', n, 'patterns', 0, 'notes'], notes)], { label: 'X' }); assert.equal(of('box', 0, n).notes.length, 2); assert(F.changed(of('box', 0, n))); assert.equal(given().box.pins.length, 2);
      run('back', { t: n }); assert.equal(tr().patterns[0].notes.length, of('box').notes.length); assert(!F.changed(of('box', 0, n))); doc.undo(); assert.equal(tr().patterns[0].notes.length, 2, 'one step'); doc.undo();
      assert(no('plays', { part: of('box').id, track: n, t: n }), 'not itself'); C.exec('builder.set', { control: 'drive.fly', value: 77, t: n }); assert.equal(tr().host.state.drive.fly, 77); assert.notEqual(now().drive.fly, 77);
      C.exec('builder.take', { part: 6, t: n }); assert.equal(tr().host.state.parts.length, now().parts.length - 1); doc.undo(); doc.undo(); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
  };
};
