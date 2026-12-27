'use strict';
// The Yard (docs/YARD.md): it plays by itself, whatever the song does, the same from the same start, and is kept as an ordinary pattern.
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88LabStore: Store, S88Doc: Doc } = window, Y = window.S88Yard, World = window.S88YardWorld, P = window.S88YardPlayer, st = () => Store.state('yard'), melodic = () => M.song.tracks.findIndex(t => t.mode === 0);
  // (node says of the module that it had to find out that it is one. It is untouched, and the page loads it as one)
  const fresh = async () => { await World.ready(); await new Promise(ok => setImmediate(ok)); for (let i = H.errors.length; i--;) if (/MODULE_TYPELESS/.test(H.errors[i])) H.errors.splice(i, 1); P.stop(); if (Store.raw('yard')) C.exec('yard.clear', {}); };
  /** the clock moved on by so many ms, in small steps, as a page lives them */
  const live = async ms => { for (let t = 0; t < ms; t += 8) { H.wait ? await H.wait(8) : await H.tick(1); } };
  const heard = async (go, ms) => { const l = [], f = q => l.push([+q.b.toFixed(3), q.n, q.v]); P.heard.add(f); try { await go(); await live(ms); } finally { P.heard.delete(f); } return l; };
  return {
    async 'yard: every start plays, and the same start gives the same notes twice'() {
      await fresh(); for (const p of Y.presets) { const s = Store.change('yard', st(), 'use', { value: p.id }).state, run = () => { const w = World.make(s); while (w.beat < 24) w.step(); const l = w.out.map(q => [q.b, q.d, q.v]); w.free(); return l; }, a = run(); assert(a.length >= 5, p.id + ' plays ' + a.length); assert.deepEqual(run(), a, p.id); assert.deepEqual(Store.get('yard').read(Store.clone(s)), s, p.id + ' is read whole'); }
    },
    async 'yard: it plays with the song stopped, and the song is not touched'() {
      await fresh(); const T = JSON.stringify(M.transport), song = JSON.stringify(M.song), n = (await live(1500), H.calls.length), l = await heard(() => P.start(), 4000);
      assert(P.on); assert(l.length > 2, 'it played ' + l.length); assert.equal(M.transport.playing, false); P.stop(); const did = new Set(H.calls.slice(n).map(q => q[0])); assert(did.has('noteOn')); for (const no of ['play', 'stop', 'transport', 'setSong', 'locate', 'panic']) assert(!did.has(no), no); assert.equal(JSON.stringify(M.transport), T); assert.equal(JSON.stringify(M.song), song);
      // (and it stops nothing that plays)
      M.play(); H.frames(2); const m = H.calls.length; assert.equal(M.transport.playing, true); await P.start(); await live(1500); P.stop(); assert.equal(M.transport.playing, true); for (const q of H.calls.slice(m)) assert(!['play', 'stop', 'transport', 'setSong'].includes(q[0]), q[0]); M.stop(); H.frames(2);
      const quiet = await heard(async () => {}, 1500); assert.equal(quiet.length, 0, 'stopped, it is silent');
    },
    async 'yard: played twice by the clock it is the same, and it comes to rest by itself'() {
      await fresh(); C.exec('yard.use', { value: 'landing' }); const a = await heard(() => P.start(), 5000); P.stop(); const b = await heard(() => P.start(), 5000); P.stop(); assert(a.length > 4); assert.deepEqual(b, a);
      C.exec('yard.empty', {}); C.exec('yard.add', { kind: 'ball', x: 80, y: 20, note: 0 }); C.exec('yard.set', { control: 'bounce', value: 20 }); await P.start(); await live(9000); assert.equal(P.on, false, 'nothing moves, so it has stopped');
    },
    async 'yard: a planet keeps its beats, and an LFO moves what it is put on'() {
      await fresh(); C.exec('yard.empty', {}); C.exec('yard.add', { kind: 'planet', x: 80, y: 50, turn: 4, hits: 3, steps: 8, note: 2 }); const id = st().things[0].id, at = s => World.tape(s, 256).map(q => q.b), l = at(st()); assert.equal(l.length, 192); l.forEach((b, i) => { const want = Math.floor(i / 3) * 4 + [0, 1.5, 3][i % 3]; assert(b - want >= 0 && b - want < 0.02, i + ' at ' + b); });
      C.exec('yard.sway', { to: id + '.note', rate: 8, depth: 40 }); C.exec('yard.sway', { to: 'len', rate: 6, depth: 50 }); const w = World.tape(st(), 32); assert(new Set(w.map(q => q.d)).size > 3); assert(new Set(w.map(q => q.len)).size > 3); for (const to of Y.swayed(st())) World.tape(Store.change('yard', { ...st(), lfos: [] }, 'sway', { to, rate: 2, depth: 100 }).state, 6);
    },
    async 'yard: a planet drops balls, a swing shakes a garden'() {
      await fresh(); const of = (id, beats) => { const s = Store.change('yard', st(), 'use', { value: id }).state, kind = new Map(s.things.map(t => [t.id, t.kind])); return World.tape(s, beats).map(q => kind.get(q.id)); }; assert(of('moon', 32).includes('string'), 'its balls reach the strings'); const l = of('shaken', 32); assert(l.includes('flower') && l.includes('swing'));
    },
    async 'yard: following, it begins on the bar of the song and stays with it'() {
      await fresh(); C.exec('yard.use', { value: 'rings' }); C.exec('yard.set', { control: 'follow', value: 1 }); const real = Object.getOwnPropertyDescriptor(M, 'transport'); let pos = 5; const bpm = M.song.bpm;
      Object.defineProperty(M, 'transport', { configurable: true, value: { playing: true, bpm, get posSteps() { return pos; } } }); const at = [], f = () => at.push(pos); P.heard.add(f);
      try { await P.start(); for (let k = 0; k < 900; ++k) { pos += 8 / 60000 * bpm * 4; if (pos >= 64) pos -= 64; await live(8); } } finally { P.heard.delete(f); P.stop(); if (real) Object.defineProperty(M, 'transport', real); else delete M.transport; }
      assert(at.length > 20); assert(at[0] >= 16 && at[0] < 16.4, 'the first at step ' + at[0]); for (const x of at) { const off = Math.min(...[2, 4 / 3].map(g => Math.abs(x / g - Math.round(x / g)) * g)); assert(off < 0.45 || Math.abs(x - Math.round(x)) < 0.45, 'at ' + x); }
    },
    async 'yard: what it has played is an ordinary pattern, one step back, on the notes of a lock'() {
      await fresh(); const t = melodic(), n = M.song.tracks[t].patterns.length; C.exec('yard.use', { value: 'dawn' }); C.exec('yard.set', { control: 'track', value: t }); const l = await heard(() => P.start(), 12000); P.stop(); const depth = Doc.history.length, was = JSON.stringify(M.song.tracks[t]); assert.equal(C.whyNot('yard.keep', { t }), ''); C.exec('yard.keep', { t }); const p = M.song.tracks[t].patterns.at(-1);
      assert.equal(M.song.tracks[t].patterns.length, n + 1); assert(p.notes.length && p.notes.length <= l.length); for (const q of p.notes) { assert(Number.isInteger(q.s) && q.s < p.len); assert(M.inScale(q.n, M.song, M.song.tracks[t])); assert(l.some(x => x[1] === q.n && x[2] === q.v), 'a note it played'); } Doc.undo(); assert.equal(Doc.history.length, depth); assert.equal(JSON.stringify(M.song.tracks[t]), was);
      C.exec('yard.set', { control: 'track', value: -1 }); C.exec('yard.lock', { to: 'own/PENTATONIC' }); if (st().lock?.steps) { const { lock } = P.env(-1), got = new Set(Array.from({ length: 48 }, (_, i) => (lock(0, 48 + i).n - (M.song.key || 0) + 120) % 12)); assert(got.size <= 5, 'the lock is the app\'s'); }
    },
    async 'yard: it stands on a track with no page open, and steps off'() {
      await fresh(); const t = melodic(), was = JSON.stringify(M.song.tracks[t].patterns); C.exec('yard.use', { value: 'rings' }); C.exec('yard.set', { control: 'track', value: t }); C.exec('yard.set', { control: 'stand', value: 1 }); await H.tick(4); A.yardStand.look(); assert(A.yardStand.holds()); M.previewPattern(M.song); await live(4000);
      const sent = M.previewPattern(M.song); assert.notEqual(sent, M.song, 'it is what the engine is sent'); assert(sent.tracks[t].patterns[0].notes.length > 8); assert.deepEqual(sent.tracks[t].patterns[0].notes.map(q => [q.s, q.n]), A.yard.plan(t, { fresh: true }).notes.map(q => [q.s, q.n])); assert(sent.scenes.every(c => c.pats[t] >= 0)); assert.equal(JSON.stringify(M.song.tracks[t].patterns), was);
      // (a file made of the song has it too)
      const out = A.yardStand.out(Doc.own()); assert.deepEqual(out.tracks[t].patterns[0].notes, sent.tracks[t].patterns[0].notes); const files = [], real = window.S88Host.download; window.S88Host.download = (n, b) => files.push(b.length); try { await A.noteFile.save({ midi: 'written' }); C.exec('yard.empty', {}); await A.noteFile.save({ midi: 'written' }); Doc.undo(); } finally { window.S88Host.download = real; } assert(files[0] > files[1] + 100, 'the notes are in the file: ' + files);
      C.exec('yard.set', { control: 'stand', value: 0 }); assert(!A.yardStand.holds()); assert.equal(M.previewPattern(M.song), M.song); await fresh();
    },
    async 'yard: its own voice is at the pitch of the lock, and not at the key beside it'() {
      await fresh(); const T = window.S88TuningLine, song = M.song; await live(50); C.exec('yard.lock', { to: 'key' }); if (!song.tuning) assert.equal(P.pitches(st()).tuning, null, 'plain keys need no table');
      // (five equal steps to the octave: no key but the first is on one)
      const steps = [0, 240, 480, 720, 960], s = { ...st(), lock: { to: 'five', pull: 100, steps, period: 1200 } }, r = P.pitches(s); assert(r.fixed); for (let k = 30; k < 90; ++k) { const at = T.pitchOf({ key: 0, tuning: r.tuning }, null, k) * 100, off = ((at - (song.key || 0) * 100) % 240 + 240) % 240; assert(Math.min(off, 240 - off) < 0.1, k + ' is ' + off + ' off'); assert(Math.abs(at - k * 100) <= 121 || song.tuning); }
    },
    async 'yard: a hand pulls and throws, and nothing is written by it'() {
      await fresh(); C.exec('yard.empty', {}); C.exec('yard.add', { kind: 'ball', x: 40, y: 50 }); C.exec('yard.add', { kind: 'string', x: 120, y: 30, long: 60 }); const [ball, line] = st().things, song = JSON.stringify(M.song); await P.start(); P.hold(String(ball.id), 12, 8); const l = await heard(async () => {}, 600), at = P.poses().find(q => q.id === ball.id); assert(Math.abs(at.x - 12) < 0.3 && Math.abs(at.y - 8) < 0.4); P.drop();
      const down = await heard(async () => {}, 1600); assert(down.length > l.length, 'it falls on the string'); assert.equal(JSON.stringify(M.song), song); const n = P.poses().length; C.exec('yard.take', { id: line.id }); await live(16); assert.equal(P.poses().length, n - 1); P.stop();
    },
  };
};
