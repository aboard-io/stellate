'use strict';
// The Fourth Hand's commands (ui/os/app/lab-fourth.js, ui/os/core/lab-fourth.js, ui/os/core/fourth-plate.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Fourth: F, S88FourthPlate: P, S88LabStore: Store, S88Schema: Schema } = window;
  const run = (id, a = {}) => { assert(C.when('fourth.' + id, a), id + ' ' + JSON.stringify(a) + ': ' + C.whyNot('fourth.' + id, a)); return C.exec('fourth.' + id, a); }, no = (id, a = {}) => !C.when('fourth.' + id, a), now = t => Store.state('fourth', t);
  const of = (kind, k = 0, t = undefined) => now(t).parts.filter(p => p.kind === kind)[k], same = (a, b, say) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), say);
  const rate = (id, out = false) => { const V = F.plate(now()), v = V.parts.get(id), r = V.arbors[out ? v.out : v.arbor].rate; return r && r.n + '/' + r.d; };
  const empty = () => run('use', { value: 'empty' });
  return {
    'fourth: what stands ready is whole, fits its plate and is driven, and has one music box at most'() {
      for (const p of F.START) {
        run('use', { value: p.id }); assert.deepEqual(F.read(now()), now()); assert.deepEqual(Schema.validate(M.song), []);
        for (const q of now().parts) { assert.equal(F.inWay(now(), q.id), '', p.id + ' ' + q.id); assert(rate(q.id), p.id + ': ' + q.id + ' is driven'); }
        assert(Number.isFinite(F.bars(now()))); assert(now().parts.filter(q => q.kind === 'box').length < 2);
      }
      const used = new Set(F.START.flatMap(p => F.start(p.id).parts.map(q => q.kind))); assert.deepEqual(F.KINDS.filter(k => !used.has(k)), ['cross'], 'the others are each in a start');
    },
    'fourth: the box is written as a pattern is; it says when it is changed, and goes back'() {
      run('use', { value: 'tune' }); const box = of('box'), was = box.notes; assert(!F.changed(box)); assert(no('back'));
      run('notes', { part: box.id, value: [{ s: 0, n: 60, l: 2, v: 100 }, { s: 40, n: 62, l: 1, v: 90 }, { s: 4, n: 64, l: 1, v: 90, o: 20 }] });
      assert(F.changed(of('box'))); assert.deepEqual(of('box').notes.map(n => [n.s, n.n]), [[0, 60], [4, 64]], 'what is past the turn is not there');
      assert(Math.abs(P.spec(now(), () => ({})).box.pins[1][0] - 4.2 / 32) < 1e-6); run('back'); assert(!F.changed(of('box'))); assert.deepEqual(of('box').notes, was); doc.undo(); assert(F.changed(of('box')));
      assert(no('notes', { part: box.id, value: [{ s: 0 }] }), 'a note has a key'); assert(no('notes', { part: 2, value: [] }), 'a gear has none'); assert(no('add', { kind: 'box', by: 2, at: 90 }), 'one box');
      run('bare'); assert(no('bare')); 
    },
    'fourth: a hammer and a bellows by their steps, and what stands under a hammer'() {
      run('use', { value: 'beat' }); const h = of('hammer'), n = h.notes.length;
      run('step', { part: h.id, step: 5, v: 50 }); assert.equal(of('hammer').notes.length, n + 1); assert.equal(of('hammer').notes.find(x => x.s === 5).v, 50);
      run('step', { part: h.id, step: 5, v: 0 }); assert.equal(of('hammer').notes.length, n); assert(no('step', { part: h.id, step: 16, v: 9 }));
      for (const k of Object.keys(F.SOUNDS)) { if (of('hammer').what !== k) run('sound', { part: h.id, value: k }); assert.equal(of('hammer').what, k); assert.equal(F.inWay(now(), h.id), ''); } assert(no('sound', { part: h.id, value: 'gong' }));
      run('use', { value: 'breath' }); const b = of('bellows'); run('step', { part: b.id, step: 48, v: 60, l: 8 }); same(of('bellows').notes.at(-1), { s: 48, l: 8, v: 60 });
    },
    'fourth: a part meshes with what it is set against, stands on what it is set on, and what it drove stands still when it goes'() {
      empty(); run('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }); run('add', { kind: 'box', teeth: 20, by: 2, at: 30 });
      assert.deepEqual([rate(2), rate(3)], ['1/24', '1/20']); const V = F.plate(now()); assert.deepEqual([1, 2, 3].map(i => V.arbors[V.parts.get(i).arbor].dir), [1, -1, 1], 'each turns against the last');
      const a = V.parts.get(2), b = V.parts.get(3); assert(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 22) < 1e-9, 'as far apart as their teeth say'); run('add', { kind: 'gear', teeth: 16, on: 3 }); assert.equal(rate(4), '1/20', 'on one arbor they are one');
      assert(no('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }), 'two cannot stand in one place'); assert(no('place', { part: 2, by: 4, at: 0 }), 'nor drive what drives it'); assert(no('place', { part: 2, x: 1, y: 50 }), 'nor hang over the edge'); assert(no('add', { kind: 'gear', by: 77 })); assert(no('add', { kind: 'snail' }));
      run('place', { part: 2, by: 1, at: 55 }); assert.notEqual(F.plate(now()).parts.get(3).x, b.x, 'what it drives goes with it'); doc.undo(); const was = JSON.stringify(now());
      run('take', { part: 2 }); assert.equal(now().parts.length, 2); assert.equal(rate(3), null, 'nothing drives it'); const c = F.plate(now()).parts.get(3); assert(Math.hypot(c.x - b.x, c.y - b.y) < 0.02, 'it stands where it stood'); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'fourth: every place that the hand is given is one where it fits'() {
      for (const id of ['empty', 'lullaby', 'beat', 'apart']) {
        run('use', { value: id });
        for (const kind of F.KINDS) for (const [x, y] of [[40, 50], [70, 30], [90, 95], [200, 56]]) {
          const p = F.part(kind, now().next), f = P.fit(now(), p, x, y); if (!f) continue;
          assert.equal(P.room(P.set(now(), f.part), p.id), null, id + ' ' + kind); if ((P.LIMIT[kind] || 99) <= now().parts.filter(q => q.kind === kind).length) continue;
          const at = Object.fromEntries(['by', 'on', 'at', 'x', 'y', 'to', 'far'].filter(k => f.part[k] != null).map(k => [k, f.part[k]])); assert(C.can('fourth.add', { kind, teeth: p.teeth, ...at, mesh: true }), id + ' ' + kind + ' can be added there');
        }
      }
    },
    'fourth: an adder adds, a chain carries the turn, a clutch lets one in four through, ovals come round with it, a cross steps'() {
      run('use', { value: 'apart' }); const ad = of('adder').id; assert.equal(rate(ad, true), '31/480', 'half of 1/16 and 1/15'); run('chain', { part: ad }); assert.equal(rate(ad, true), '1/32', 'one of them alone is half');
      run('chain', { part: ad, from: 1 }); assert.equal(of('adder').chain, 1); assert(no('chain', { part: ad, from: of('box').id }), 'not from what it drives');
      empty(); run('add', { kind: 'chain', by: 1, at: 40, far: 60, to: 0 }); assert.equal(rate(2, true), '1/16'); run('add', { kind: 'clutch', by: 2, at: 0 }); assert.equal(rate(3, true), '1/64');
      const V = F.plate(now()), at = s => P.turns(V, s)[V.parts.get(3).out]; assert.deepEqual([0, 16, 32, 48, 56, 64, 112, 128].map(s => +at(s).toFixed(6)), [0, 0, 0, 0, 0.5, 1, 1, 2], 'three turns stood, and the fourth let through');
      C.exec('fourth.set', { control: 'g3.of', value: 2 }); same([of('clutch').hold, of('clutch').from], [1, 1]); assert.equal(rate(3, true), '1/32');
      empty(); run('add', { kind: 'oval', by: 1, at: 40, to: 0 }); C.exec('fourth.set', { control: 'g2.lean', value: 40 }); const O = F.plate(now()), oval = s => P.turns(O, s)[O.parts.get(2).out]; assert.equal(+oval(16).toFixed(6), 1); assert(Math.abs(oval(4) - 0.25) > 0.05, 'pushed on within the turn: ' + oval(4));
      empty(); run('add', { kind: 'cross', by: 1, at: 60, to: 0 }); assert.equal(rate(2, true), '1/64');
    },
    'fourth: teeth cut only where there is room; a drag is one step; any junk is a machine'() {
      run('use', { value: 'three' }); const h = of('hammer', 1), notes = h.notes; C.exec('fourth.set', { control: 'g' + h.id + '.teeth', value: 11 }); assert.deepEqual(of('hammer', 1).notes, notes); assert.equal(rate(h.id), '1/11'); assert(no('set', { control: 'g4.teeth', value: 64 }), 'too large for its place');
      const was = JSON.stringify(now()); for (const value of [1, 5, 9]) C.exec('fourth.set', { control: 'comb.stiff', value }, { merge: 'drag' }); assert.equal(now().comb.stiff, 9); doc.undo(); assert.equal(JSON.stringify(now()), was);
      C.exec('fourth.choose', { control: 'lock', value: 'CHORD' }); assert.equal(now().lock, 'CHORD'); assert.equal(JSON.parse(F.spec(now())).lock, 'CHORD');
      const junk = { parts: [null, 4, { kind: 'box', teeth: 1e9, by: 9, len: -3, notes: [null, 4, { s: 'x', n: -3 }, { s: 0, n: 1e9, v: 0, l: -1 }] }, { id: 3, on: 3 }, { id: 4, by: 5 }, { id: 5, by: 4 }, { id: 6, kind: 'adder', chain: 6 }, { kind: 'clutch', of: 1e9, hold: 1e9 }], comb: 'x', felt: NaN };
      for (const s of [null, 7, junk, { parts: Array.from({ length: 60 }, () => ({ kind: 'box' })) }, { parts: Array.from({ length: 60 }, () => ({ kind: 'gear' })) }]) { const q = F.read(s); assert.deepEqual(F.read(q), q); assert(q.parts.length <= P.LIMIT.parts); JSON.parse(F.spec(q)); assert(q.parts.filter(p => p.kind === 'box').length < 2); }
    },
    'fourth: a place that is no number is refused, on the lab and on a track'() {
      run('use', { value: 'tune' }); const was = JSON.stringify(now()), part = of('box').id;
      for (const bad of [NaN, Infinity, -Infinity]) { assert(no('place', { part, x: bad, y: 4 })); assert(no('step', { part: of('hammer').id, step: bad })); assert(no('notes', { part, value: [{ s: bad, n: 60 }] })); } assert.equal(JSON.stringify(now()), was);
      const Q = window.S88Hosts.get ? window.S88Hosts.get('fourth') : window.S88Hosts.HOSTS.fourth, s = JSON.parse(JSON.stringify(F.start('tune'))); for (const [k, v] of [['comb.gap', 9], ['drive.fly', -5], ['drive.weight', 1e9], ['felt', NaN]]) Q.set(s, k, v); assert.deepEqual([s.comb.gap, s.drive.fly, s.drive.weight, s.felt], [0.3, 0, 8, 5]);
    },
    'fourth: what a page did to its copy is done by the commands, in one step'() {
      run('use', { value: 'tune' }); const page = Store.page('fourth', { moved() {} }), was = JSON.stringify(now()), s = page.now(), h = s.parts.filter(p => p.kind === 'hammer');
      s.parts.find(p => p.kind === 'box').notes[3].v = 40; h[0].notes.pop(); h[1].to = 120; s.drive.fly = 12;
      const acts = page.push(s); page.stop(); assert.deepEqual(acts.map(a => a[0]).sort(), ['notes', 'notes', 'place', 'set']); assert.deepEqual(now(), s); doc.undo(); assert.equal(JSON.stringify(now()), was);
    },
    'fourth: a part plays a track; the track moved, it goes with it; the track gone, it has its own sound again'() {
      run('use', { value: 'beat' }); const h = of('hammer').id, n = M.song.tracks.length; C.exec('track.add', { mode: 0 }); C.exec('track.add', { mode: 3 }); assert.equal(M.song.tracks.length, n + 2);
      run('plays', { part: of('box').id, track: n }); run('plays', { part: h, track: n + 1 }); assert.equal(of('box').voice, n); assert.equal(of('hammer').note, 36, 'a kit is struck on its first pad');
      const spec = JSON.parse(F.spec(now())); assert.equal(spec.box.to, n); assert.equal(spec.cams[0].drum, 1); same(F.voices(now(), M.song).sort((a, b) => a - b), [n, n + 1]);
      C.exec('track.move', { from: n, to: 0 }); assert.equal(of('box').voice, 0, 'it goes with its track'); doc.undo(); assert.equal(of('box').voice, n);
      C.exec('track.remove', { t: n }, { confirmed: true }); assert.equal(of('box').voice, undefined); assert.equal(of('hammer').voice, n); doc.undo(); assert.equal(of('box').voice, n); run('plays', { part: h }); assert.equal(of('hammer').voice, undefined); assert(no('plays', { part: h, track: 77 }));
    },
    'fourth: kept as a track\'s instrument, it holds the crank; its settings are the track\'s, and its box is the track\'s pattern'() {
      run('use', { value: 'beat' }); const n = M.song.tracks.length; run('keep'); const tr = () => M.song.tracks[n]; assert.equal(tr().host.id, 'fourth'); assert.deepEqual(Schema.validate(M.song), []); assert(M.song.scenes.every(x => x.pats[n] === 0), 'it turns in every scene');
      const given = () => { const g = window.S88Hosts.expand(M.song), on = g.tracks.find(t => (t.inserts || []).some(i => i.fourth)); assert(on.patterns.some(p => p && p.notes.some(q => q.n === 0)), 'its crank is held'); return JSON.parse(on.inserts.find(i => i.fourth).fourth); };
      assert.equal(given().box.pins.length, of('box').notes.length); assert.deepEqual(tr().patterns[0].notes.map(q => q.n), of('box').notes.map(q => q.n));
      // (written in the note editor: the pattern is what is read)
      const notes = tr().patterns[0].notes.slice(0, 2); doc.dispatch([window.S88Ops.set(['tracks', n, 'patterns', 0, 'notes'], notes)], { label: 'X' }); assert.equal(of('box', 0, n).notes.length, 2); assert(F.changed(of('box', 0, n))); assert.equal(given().box.pins.length, 2);
      run('back', { t: n }); assert.equal(tr().patterns[0].notes.length, of('box').notes.length); assert(!F.changed(of('box', 0, n))); doc.undo(); assert.equal(tr().patterns[0].notes.length, 2, 'one step'); doc.undo();
      assert(no('plays', { part: of('box').id, track: n, t: n }), 'not itself'); C.exec('fourth.set', { control: 'drive.fly', value: 77, t: n }); assert.equal(tr().host.state.drive.fly, 77); assert.notEqual(now().drive.fly, 77);
      C.exec('fourth.take', { part: 6, t: n }); assert.equal(tr().host.state.parts.length, now().parts.length - 1); doc.undo(); doc.undo(); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
    'fourth: another setting leaves the pattern as it is, however long, and what the box cannot take stays in it'() {
      run('use', { value: 'tune' });
      const n = M.song.tracks.length, O = window.S88Ops, pat = () => M.song.tracks[n].patterns[0], at = ['tracks', n, 'patterns', 0];
      run('keep');
      const all = [{ s: 0, n: 60 }, { s: 75, n: 64, p: 40 }, { s: 90, n: 67 }].map(x => M.note(x)), many = Array.from({ length: 140 }, (_, k) => M.note({ s: k % 96, n: 40 + k % 40 }));
      doc.dispatch([O.set([...at, 'len'], 96), O.set([...at, 'notes'], all)], { label: 'X' });
      assert.deepEqual([of('box', 0, n).len, of('box', 0, n).notes.map(q => q.s)], [96, [0, 75, 90]], 'a box has as many steps as a pattern');
      C.exec('fourth.choose', { control: 'lock', value: 'CHORD', t: n }); C.exec('fourth.set', { control: 'felt', value: 9, t: n });
      assert.equal(pat().len, 96); assert.deepEqual(pat().notes, all, 'nothing of it was written');
      // (one note put in: the others keep what the editor gave them)
      run('notes', { part: of('box', 0, n).id, value: [...of('box', 0, n).notes, { s: 8, n: 62, l: 1, v: 90 }], len: 96, t: n });
      assert.equal(pat().notes.find(x => x.s === 75).p, 40); assert.equal(pat().notes.length, 4);
      doc.dispatch([O.set([...at, 'notes'], many)], { label: 'X' });
      assert.equal(of('box', 0, n).notes.length, F.PINS); run('notes', { part: of('box', 0, n).id, value: of('box', 0, n).notes.slice(1), len: 96, t: n });
      assert.equal(pat().notes.length, many.length - 1, 'those it had no pin for are still there');
      while (M.song.tracks.length > n) doc.undo();
    },
    'fourth: a wheel that would turn faster than the engine turns is refused, and stands where a song has one'() {
      empty();
      run('add', { kind: 'gear', teeth: 8, by: 1, at: 40 });
      const slow = now(), parts = [{ id: 2, kind: 'gear', teeth: 64, x: 60, y: 60 }];
      // (eight to one, three times over, on a chain of arbors: what is on the plate need not fit it to be counted)
      for (let k = 0; k < 3; ++k) parts.push({ id: 3 + 2 * k, kind: 'gear', teeth: 8, by: 2 + 2 * k, at: 0 }, { id: 4 + 2 * k, kind: 'gear', teeth: 64, on: 3 + 2 * k });
      const s = F.read({ ...slow, parts: [{ id: 20, kind: 'gear', teeth: 8, by: 1, at: 10 }, { ...parts[0], x: undefined, y: undefined, on: 20 }, ...parts.slice(1)] }), V = F.plate(s);
      assert(V.arbors.some(a => a.fast)); assert(V.arbors.every(a => !a.rate || a.rate.n / a.rate.d <= 1 + 1e-9), 'none is turned faster than once a sixteenth');
      assert(P.room(s, 20)); 
    },
    'fourth: a tap in the palette finds a place at once'() {
      // (what a tap on a phone does, where the plate is seen near its corner. It was 3 s on one plate and 12 on another)
      const ms = () => Number(process.hrtime.bigint()) / 1e6;
      for (const id of ['lullaby', 'beat']) for (const kind of F.KINDS) {
        const s = F.start(id); if ((P.LIMIT[kind] || 99) <= s.parts.filter(q => q.kind === kind).length) continue;
        const p = F.part(kind, s.next), t = ms(), f = P.drop(s, p, 48, 45), took = ms() - t;
        assert(f && f.how !== 'free', id + ' ' + kind + ' meshes'); assert.equal(P.room(P.set(s, f.part), p.id), null); assert(took < 250, kind + ' took ' + took.toFixed(0) + ' ms');
      }
    },
    async 'fourth: written as notes, as late and as loud as it plays, what is struck on a track of its own'() {
      run('use', { value: 'beat' }); C.exec('fourth.choose', { control: 'lock', value: 'OFF' }); const n = M.song.tracks.length, call = M.call, asked = [];
      // [at, meant, how, which, pin, lane, kind]: a pluck, a miss, a pluck a little late, a blow, its rattle, and one after the end
      M.call = async (...a) => { asked.push(a); const from = a[2] + 0.5; return [0.02, 0, 0.2, 0, 0, 4, 2, 0.02, 0, 0.01, 0, 1, 12, 3, 3.21, 3, 0.1, 0, 2, 3, 2, 4.05, 4, 400, 0, 2, 49, 4, 4.1, 4, 120, 0, 2, 49, 5, 8.05, 8, 40, 1, 2, 49, 4, 15.9, 16, 0.2, 0, 0, 4, 2].map((v, i) => (i % 7 < 2 ? v + from : v)); };
      try { await run('print'); } finally { M.call = call; }
      const low = of('box').low, got = t => M.song.tracks[t].patterns[0].notes.map(q => [q.s, q.o || 0, q.n]); assert.equal(asked[0][0], 'fourthHits'); assert.deepEqual(got(n), [[0, 2, low + 4], [3, 21, low + 3]]); assert.equal(M.song.tracks[n + 1].mode, 3); assert.deepEqual(got(n + 1), [[4, 5, 0], [8, 5, 1]], 'a kick, and a snare, each on a pad of its own');
      assert.deepEqual(Schema.validate(M.song), []); doc.undo(); assert.equal(M.song.tracks.length, n, 'one step');
    },
    async 'fourth: a script builds it'() {
      const r = await window.S88Spl.run('fourth.use value="empty"\nfourth.add kind="gear" teeth=24 by=1 at=42\nfourth.add kind="box" teeth=15 by=2 at=45\nfourth.notes part=3 length=15 value=[{s: 3, n: 67, l: 2, v: 90}]\nfourth.set control="g3.low" value=36', A.splHost); assert(r.ok, r.line + ': ' + r.error);
      assert.equal(of('box').teeth, 15); assert.equal(of('box').notes[0].n, 67); assert.equal(of('box').low, 36); assert.equal(rate(3), '1/15');
    },
  };
};
