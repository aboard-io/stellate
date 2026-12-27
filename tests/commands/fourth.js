'use strict';
// The Fourth Hand's commands (ui/os/app/lab-fourth.js, ui/os/core/lab-fourth.js, ui/os/core/fourth-plate.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Fourth: F, S88FourthPlate: P, S88LabStore: Store, S88Schema: Schema } = window;
  const run = (id, a = {}) => C.exec('fourth.' + id, a), now = () => Store.state('fourth'), of = (kind, k = 0) => now().parts.filter(p => p.kind === kind)[k], rate = id => { const V = F.plate(now()), r = V.arbors[V.parts.get(id).arbor].rate; return r && r.n + '/' + r.d; };
  return {
    'fourth: what stands ready is whole, fits its plate and comes round; pins put in, moved and taken out, a step of undo for each'() {
      for (const p of F.START) { run('use', { value: p.id }); assert.deepEqual(F.read(now()), now()); assert.deepEqual(Schema.validate(M.song), []); for (const q of now().parts) { assert.equal(F.inWay(now(), q.id), '', p.id + ' ' + q.id); assert(rate(q.id), p.id + ': ' + q.id + ' is driven'); } assert(Number.isFinite(F.bars(now()))); }
      run('use', { value: 'tune' }); const d = of('pins').id, n = of('pins').pins.length;
      run('pin', { part: d, turn: 0.25, tongue: 3, high: 0.25 }); const pin = of('pins').pins.at(-1); assert.equal(of('pins').pins.length, n + 1); assert.equal(F.speaks(of('pins'), pin), 0.25);
      run('move', { part: d, pin: pin.id, turn: 0.3, tongue: 9 }); const is = of('pins').pins.at(-1); assert.equal(is.tongue, 9); assert(Math.abs(is.turn - 0.3) < 1e-6);
      doc.undo(); assert.deepEqual(of('pins').pins.at(-1), pin); run('unpin', { part: d, pin: pin.id }); assert.equal(of('pins').pins.length, n); doc.undo(); assert.equal(of('pins').pins.length, n + 1);
      assert(!C.can('fourth.unpin', { part: d, pin: 999 })); assert(!C.can('fourth.pin', { part: 2, turn: 0 }), 'a gear has no pins'); run('bare'); assert(!C.can('fourth.bare')); assert(!C.can('fourth.print'));
    },
    'fourth: a part meshes with what it is set against, stands on what it is set on, and what it drove stands still when it goes'() {
      run('use', { value: 'empty' }); run('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }); run('add', { kind: 'pins', teeth: 20, by: 2, at: 60 }); assert.deepEqual([rate(2), rate(3)], ['1/24', '1/20']); const V = F.plate(now()); assert.deepEqual([1, 2, 3].map(i => V.arbors[V.parts.get(i).arbor].dir), [1, -1, 1], 'each turns against the last');
      const a = V.parts.get(2), b = V.parts.get(3); assert(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 22) < 1e-9, 'as far apart as their teeth say'); run('add', { kind: 'gear', teeth: 16, on: 3 }); assert.equal(rate(4), '1/20', 'on one arbor they are one');
      assert(!C.can('fourth.add', { kind: 'gear', teeth: 24, by: 1, at: 40 }), 'two cannot stand in one place'); assert(!C.can('fourth.place', { part: 2, by: 4, at: 0 }), 'nor drive what drives it'); assert(!C.can('fourth.place', { part: 2, x: 1, y: 50 }), 'nor hang over the edge'); assert(!C.can('fourth.add', { kind: 'gear', by: 77 })); assert(!C.can('fourth.add', { kind: 'wheel' }));
      const x = b.x; run('place', { part: 2, by: 1, at: 55 }); assert.notEqual(F.plate(now()).parts.get(3).x, x, 'what it drives goes with it'); doc.undo(); const was = JSON.stringify(now());
      run('take', { part: 2 }); assert.equal(now().parts.length, 2); assert.equal(rate(3), null, 'nothing drives it'); const c = F.plate(now()).parts.get(3); assert(Math.hypot(c.x - b.x, c.y - b.y) < 0.02, 'it stands where it stood'); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'fourth: every place that the hand is given is one where it fits'() {
      for (const id of ['empty', 'lullaby', 'beat', 'apart']) { run('use', { value: id }); for (const kind of F.KINDS) for (const [x, y] of [[40, 50], [70, 30], [90, 95], [56, 56]]) { const p = F.part(kind, now().next), f = P.fit(now(), p, x, y); if (!f) continue; const s = P.set(now(), f.part); assert.equal(P.room(s, p.id), null, id + ' ' + kind); assert((P.LIMIT[kind] || 99) <= now().parts.filter(q => q.kind === kind).length || C.can('fourth.add', { kind, teeth: p.teeth, ...Object.fromEntries(['by', 'on', 'at', 'x', 'y', 'to'].filter(k => f.part[k] != null).map(k => [k, f.part[k]])), mesh: true }), id + ' ' + kind + ' can be added there'); } }
    },
    'fourth: a cross steps, a snail has its stairs, an adder adds; steps cut, moved and filled'() {
      run('use', { value: 'lullaby' }); const cam = of('cam'), n = cam.falls.length; run('step', { part: cam.id, turn: 0.5, high: 0.2 }); const f = of('cam').falls.at(-1); assert.equal(of('cam').falls.length, n + 1); run('restep', { part: cam.id, step: f.id, turn: 0.6 }); assert(Math.abs(F.speaks(of('cam'), of('cam').falls.at(-1)) - 0.6) < 1e-6); run('unstep', { part: cam.id, step: f.id }); assert.equal(of('cam').falls.length, n);
      run('sound', { part: cam.id, value: 'block' }); assert.equal(of('cam').what, 'block'); assert(!C.can('fourth.sound', { part: cam.id, value: 'gong' })); const sn = of('snail').id; run('stairs', { part: sn, value: '0 3, -2 40' }); assert.deepEqual(of('snail').stairs, [0, 3, -2, 12]); assert(!C.can('fourth.stairs', { part: sn, value: '4' })); assert(!C.can('fourth.stairs', { part: sn, value: 'up down' }));
      run('use', { value: 'apart' }); const ad = of('adder').id, V = () => { const v = F.plate(now()); return v.arbors[v.parts.get(ad).out].rate; }; assert.deepEqual(V(), { n: 31, d: 480 }, 'half of 1/16 and 1/15'); run('chain', { part: ad }); assert.deepEqual(V(), { n: 1, d: 32 }, 'one of them alone is half'); run('chain', { part: ad, from: 1 }); assert.equal(of('adder').chain, 1); assert(!C.can('fourth.chain', { part: ad, from: of('pins', 1).id }), 'not from what it drives');
    },
    'fourth: teeth cut only where there is room; a drag is one step; any junk is a machine'() {
      run('use', { value: 'three' }); const d = of('pins', 1), turns = d.pins.map(p => p.turn); C.exec('fourth.set', { control: 'g' + d.id + '.teeth', value: 11 }); assert.deepEqual(of('pins', 1).pins.map(p => p.turn), turns); assert.equal(rate(d.id), '1/11'); assert(!C.can('fourth.set', { control: 'g4.teeth', value: 64 }), 'too large for its place'); assert.equal(F.find(now(), 4).teeth, 32);
      const was = JSON.stringify(now()); for (const value of [1, 5, 9]) C.exec('fourth.set', { control: 'comb.stiff', value }, { merge: 'drag' }); assert.equal(now().comb.stiff, 9); doc.undo(); assert.equal(JSON.stringify(now()), was);
      C.exec('fourth.choose', { control: 'scale', value: 'MAJOR' }); assert.equal(now().scale, 'MAJOR'); assert.deepEqual(F.notes(now(), { low: 60 }).slice(0, 8), [60, 62, 64, 65, 67, 69, 71, 72]);
      for (const s of [null, 7, { parts: [null, 4, { kind: 'pins', teeth: 1e9, by: 9, pins: [null, 4, { id: 2, turn: 'x', high: -3 }, { id: 2, turn: -0.25 }] }, { id: 3, on: 3 }, { id: 4, by: 5 }, { id: 5, by: 4 }, { id: 6, kind: 'adder', chain: 6 }], comb: 'x', felt: NaN }, { parts: Array.from({ length: 60 }, () => ({ kind: 'pins' })) }]) { const q = F.read(s); assert.deepEqual(F.read(q), q); assert(q.parts.length <= 16); JSON.parse(F.spec(q)); for (const w of q.parts) if (w.pins) assert.equal(new Set(w.pins.map(p => p.id)).size, w.pins.length); }
    },
    'fourth: a place that is no number is refused, on the lab and on a track'() {
      run('use', { value: 'tune' }); const was = JSON.stringify(now()), part = of('pins').id, p = of('pins').pins[0].id;
      for (const turn of [NaN, Infinity, -Infinity]) { assert(!C.can('fourth.pin', { part, turn }), 'pin ' + turn); assert(!C.can('fourth.move', { part, pin: p, turn }), 'move ' + turn); assert(!C.can('fourth.place', { part, x: turn, y: 4 })); }
      for (const more of [{ high: NaN }, { tongue: Infinity }]) assert(!C.can('fourth.move', { part, pin: p, ...more }), JSON.stringify(more)); assert.equal(JSON.stringify(now()), was);
      const H = window.S88Hosts.get ? window.S88Hosts.get('fourth') : window.S88Hosts.HOSTS.fourth, s = F.start('tune'); for (const [k, v] of [['comb.gap', 9], ['drive.fly', -5], ['drive.weight', 1e9], ['felt', NaN]]) H.set(s, k, v); assert.deepEqual([s.comb.gap, s.drive.fly, s.drive.weight, s.felt], [0.3, 0, 4, 0]);
    },
    'fourth: what a page did to its copy is done by the commands, in one step'() {
      run('use', { value: 'tune' }); const page = Store.page('fourth', { moved() {} }), was = JSON.stringify(now()), s = page.now(), l = s.parts.filter(p => p.kind === 'pins');
      l[0].pins[3].turn = 0.4; l[0].pins[3].high = 0.3; s.drive.fly = 12; l[1].pins.splice(1, 1); l[1].at = 75;
      const acts = page.push(s); page.stop(); assert.deepEqual(acts.map(a => a[0]).sort(), ['move', 'place', 'set', 'unpin']); assert.deepEqual(now(), s); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'fourth: kept as a track\'s instrument, it holds the crank; its settings are the track\'s'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length; run('keep'); const tr = M.song.tracks[n]; assert.equal(tr.host.id, 'fourth'); assert.deepEqual(Schema.validate(M.song), []); assert(M.song.scenes.every(x => x.pats[n] === 0), 'it turns in every scene');
      const g = window.S88Hosts.expand(M.song), on = g.tracks.find(t => (t.inserts || []).some(i => i.fourth)); assert(on, 'the engine is given it'); assert(on.patterns.some(p => p && p.notes.some(q => q.n === 0)), 'and its crank is held');
      C.exec('fourth.set', { control: 'drive.fly', value: 77, t: n }); assert.equal(M.song.tracks[n].host.state.drive.fly, 77); assert.notEqual(now().drive.fly, 77); C.exec('fourth.take', { part: 6, t: n }); assert.equal(M.song.tracks[n].host.state.parts.length, now().parts.length - 1);
      doc.undo(); doc.undo(); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
    async 'fourth: written as notes, as late and as loud as it plays, what is struck on a track of its own'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length, call = M.call, asked = [], keys = F.notes(now(), of('pins'));
      // [at, meant, how, disc or cam, pin, lane, kind]: a pluck, a miss, a pluck a little late, a blow, its rattle, and one after the end
      M.call = async (...a) => { asked.push(a); return [0.02, 0, 0.2, 0, 0, 4, 2, 0.02, 0, 0.01, 0, 1, 12, 3, 3.21, 3, 0.1, 0, 2, 3, 2, 4.05, 4, 400, 0, 2, 25, 4, 4.1, 4, 120, 0, 2, 25, 5, 8.05, 8, 40, 0, 2, 25, 4, 15.9, 16, 0.2, 0, 0, 4, 2]; };
      try { await run('print'); } finally { M.call = call; }
      assert.equal(asked[0][0], 'fourthHits'); assert.deepEqual(M.song.tracks[n].patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[0, 2, keys[4]], [3, 21, keys[3]]]); assert.equal(M.song.tracks[n + 1].mode, 3); assert.deepEqual(M.song.tracks[n + 1].patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[4, 5, 36], [8, 5, 36]]);
      assert.deepEqual(Schema.validate(M.song), []); doc.undo(); assert.equal(M.song.tracks.length, n, 'one step');
    },
    async 'fourth: a script builds it'() {
      const r = await window.S88Spl.run('fourth.use value="empty"\nfourth.add kind="gear" teeth=24 by=1 at=42\nfourth.add kind="pins" teeth=15 by=2 at=80\nfourth.bare part=3\nfourth.pin part=3 turn=0.2 tongue=7 high=0.3\nfourth.set control="g3.low" value=48', A.splHost); assert(r.ok, r.error && r.error.message);
      assert.equal(of('pins').teeth, 15); assert.equal(of('pins').pins[0].tongue, 7); assert.equal(of('pins').low, 48); assert.equal(rate(3), '1/15');
    },
  };
};
