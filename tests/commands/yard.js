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
    async 'yard: dropped balls keep their number and their end, with an LFO on their planet'() {
      await fresh(); const w = World.make(Store.get('yard').read({ things: [{ id: 1, kind: 'planet', x: 80, y: 60, turn: 1, hits: 8, steps: 8, drops: 1 }], lfos: [{ to: '1.note', rate: 4, depth: 50, shape: 0 }] })); let most = 0; while (w.beat < 24) { w.step(); most = Math.max(most, w.poses().length); } const l = w.poses(); assert(l.length > 4 && most <= 13, 'there were ' + most); assert.equal(l.filter(q => q.kind === 'loose').length, l.length - 1); w.free();
    },
    async 'yard: an LFO taken away leaves its thing where it is set'() {
      await fresh(); const read = Store.get('yard').read, o = { things: [{ id: 1, kind: 'string', x: 80, y: 40, long: 30, tilt: 10 }, { id: 2, kind: 'planet', x: 40, y: 60 }] }, w = World.make(read({ ...o, lfos: [{ to: '1.y', rate: 4, depth: 60, shape: 0 }, { to: '1.tilt', rate: 4, depth: 60, shape: 0 }, { to: '2.x', rate: 4, depth: 60, shape: 0 }] })); while (w.beat < 1) w.step(); const far = w.poses(); assert(Math.abs(far[0].y - 4) > 0.5 && Math.abs(far[1].at[0] - 4) > 0.5, 'it was moved');
      w.change(read(o)); for (let i = 0; i < 3; ++i) w.step(); const [line, planet] = w.poses(); assert(Math.abs(line.y - 4) < 0.01, 'y ' + line.y); assert(Math.abs(line.a - 10 * Math.PI / 180) < 0.01, 'tilt ' + line.a); assert(Math.abs(planet.at[0] - 4) < 0.01); w.free();
    },
    async 'yard: it goes round a loop of one bar with the song, and on'() {
      await fresh(); C.exec('yard.use', { value: 'rings' }); C.exec('yard.set', { control: 'follow', value: 1 }); const real = Object.getOwnPropertyDescriptor(M, 'transport'); let pos = 0; const bpm = 120; Object.defineProperty(M, 'transport', { configurable: true, value: { playing: true, bpm, get posSteps() { return pos; } } });
      try { await P.start(); for (let k = 0; k < 1500; ++k) { pos += 8 / 60000 * bpm * 4; if (pos >= 16) pos -= 16; await live(8); } assert(P.beat > 21 && P.beat < 25, 'after 24 beats of the song it is at ' + P.beat); const off = ((P.beat - pos / 4) % 4 + 4) % 4; assert(Math.min(off, 4 - off) < 0.2, 'off its bar by ' + off); } finally { P.stop(); if (real) Object.defineProperty(M, 'transport', real); else delete M.transport; }
    },
    async 'yard: another song has none of what was played in the one before'() {
      await fresh(); C.exec('yard.use', { value: 'rings' }); const make = World.make; let w = null; World.make = x => (w = make(x)); try { await P.start(); } finally { World.make = make; } await live(3000); assert.equal(w.out.length, 0, 'what was read is not kept in the world too'); P.stop(); assert(P.played().events.length > 3); const song = JSON.parse(JSON.stringify(M.song)); Doc.load(song); assert.equal(P.played(), null); await fresh();
    },
    async 'yard: one engine however many ask, none after a stop, and it sleeps when the sound does'() {
      await fresh(); const web = window.S88Web, AC = window.AudioContext, made = []; let wait = () => {}; const heard = new Set(), ac = { state: 'running', currentTime: 0, destination: {}, createGain: () => ({ gain: { setTargetAtTime() {} }, connect() {}, disconnect() {} }), addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) };
      window.AudioContext = function () {}; window.S88Web = { ...web, context: () => ac, engine: async () => { const e = { context: ac, on: false, gone: false, said: [], node: { connect() { e.on = true; } }, call: async (...a) => { e.said.push(a); return true; }, dispose() { e.gone = true; } }; made.push(e); await new Promise(ok => { wait = ok; }); return e; } };
      const until = async f => { for (let i = 0; i < 400 && !f(); ++i) { await new Promise(ok => setImmediate(ok)); await live(8); } assert(f(), 'it came'); };
      try {
        C.exec('yard.use', { value: 'harp' }); const first = P.start(); await until(() => made.length); P.stop(); wait(); assert.equal(await first, false); await until(() => made[0].gone); assert.equal(made[0].on, false, 'stopped before it was there: never heard');
        const ids = st().things.filter(t => t.kind === 'string').map(t => t.id), a = P.strum(ids[0]), b = P.strum(ids[1]); await until(() => made.length > 1); wait(); await Promise.all([a, b]); assert.equal(made.length, 2, 'two strums, one engine'); assert.equal(made[1].said.filter(q => q[0] === 'noteOn').length, 2);
        C.exec('yard.use', { value: 'rings' }); await P.start(); await live(1500); const on = () => made[1].said.filter(q => q[0] === 'noteOn').length, n = on(), beat = P.beat; assert(n > 3); ac.state = 'suspended'; await live(40); const at = P.beat, off = made[1].said.length; await live(4000); assert.equal(P.beat, at, 'asleep'); assert.equal(made[1].said.length, off, 'nothing is sent to it'); assert(at >= beat);
        ac.state = 'running'; for (const f of [...heard]) f(); await live(500); assert(P.beat > at && P.beat < at + 3, 'on from where it was: ' + (P.beat - at)); assert.equal(heard.size, 0);
      } finally { P.stop(); window.S88Web = web; if (AC) window.AudioContext = AC; else delete window.AudioContext; await live(25000); }
    },
    async 'yard: a near miss is soft, and no more notes are held than it is set to'() {
      await fresh(); const s = { ...st(), near: 40, most: 2 }, go = (l, o = {}) => { const k = World.shaper(); return l.map((q, i) => k({ ...s, ...o }, { len: 1, v: 100, d: i, ...q }, 500)?.v ?? 0); };
      assert.deepEqual(go([{ at: 0 }, { at: 0.05 }]), [100, 40]); assert.deepEqual(go([{ at: 0 }, { at: 0 }]), [100, 100], 'together'); assert.deepEqual(go([{ at: 0 }, { at: 0.1 }]), [100, 100], 'apart'); assert.deepEqual(go([{ at: 0 }, { at: 0.05 }], { near: 0 }), [100, 100], 'off'); assert.deepEqual(go([{ at: 0, grid: true }, { at: 0.02, grid: true }]), [100, 100], 'two planets on one place');
      assert.deepEqual(go([{ at: 0 }, { at: 0.5 }, { at: 0.75 }, { at: 1 }]), [100, 100, 0, 100]); assert.deepEqual(go([{ at: 0 }, { at: 0.2 }, { at: 0.25, hand: true }]), [100, 100, 100], 'a hand is always heard');
      assert.deepEqual(go([{ at: 0 }, { at: 0.03 }, { at: 0.06 }], { most: 8 }), [100, 40, 0], 'a third so close is left out'); assert.deepEqual(go([{ at: 0 }, { at: 0 }, { at: 0 }], { most: 8 }), [100, 100, 100], 'a chord is not');
      // (a rattle is one note, however long; a planet's own marks are not a rattle, and a hand's strokes are not)
      const roll = o => go([0, 0.3, 0.6, 0.9, 1.3].map(at => ({ at, d: 4, ...o })), { most: 8 }); assert.deepEqual(roll({}), [100, 0, 0, 0, 100]); assert.deepEqual(roll({ grid: true, id: 1 }), Array(5).fill(100)); assert.deepEqual(roll({ hand: true }), Array(5).fill(100));
      // (heard so, and written so)
      C.exec('yard.use', { value: 'rings' }); const n = () => A.yard.plan(melodic(), { fresh: true }).notes.length, many = n(); C.exec('yard.set', { control: 'most', value: 1 }); assert(n() < many / 1.5, n() + ' of ' + many); const l = await heard(() => P.start(), 4000); P.stop(); l.forEach((q, i) => assert(!i || q[0] - l[i - 1][0] >= 0.39, 'one at a time'));
    },
    async 'yard: no start stutters: runs of one note, and thirds in a near miss, counted before and after'() {
      await fresh(); const count = (l, ms, near) => { let n = 0; const by = new Map(); l.forEach((q, i) => { const o = by.get(q.d); by.set(q.d, q); if (o && !(o.grid && q.grid && o.id === q.id) && (q.at - o.at) * ms < 180) ++n; const c = l.slice(Math.max(0, i - 8), i).filter(x => (q.at - x.at) * ms < near && (q.at - x.at) * ms > 6 && !(q.grid && x.grid)); if (c.some(x => (x.at - c[0].at) * ms > 6 && !(x.grid && c[0].grid))) ++n; }); return n; }; const was = {}, is = {};
      const go = s => { const ms = 60000 / s.tempo, k = World.shaper(), raw = World.tape(s, 64).map(q => ({ ...q, at: q.b })); return [count(raw, ms, s.near), count(raw.map(q => k(s, q, ms)).filter(Boolean), ms, s.near)]; };
      for (const p of Y.presets) [was[p.id], is[p.id]] = go(Store.change('yard', st(), 'use', { value: p.id }).state); assert.equal(Object.keys(is).length, 12); for (const id in is) assert.equal(is[id], 0, id + ' stutters ' + is[id] + ' times, ' + was[id] + ' before'); assert(Object.values(was).some(n => n > 5), 'there is something to mend: ' + JSON.stringify(was));
    },
    async 'yard: the best start is first; no start of these waits long, and the harp and the dawn have a low part that comes back, and a change'() {
      await fresh(); assert.equal(st().preset, 'rings');
      const wait = id => { const s = Store.change('yard', st(), 'use', { value: id }).state, at = [0, ...World.tape(s, 64).map(q => q.b), 64]; return Math.max(...at.slice(1).map((b, i) => b - at[i])) * 60 / s.tempo; }; for (const id of ['landing', 'dawn', 'dusk', 'bloom', 'shaken', 'harp']) assert(wait(id) <= 1.25, id + ' waits ' + wait(id).toFixed(2) + ' s'); assert(World.tape(Store.change('yard', st(), 'use', { value: 'landing' }).state, 4)[0].b < 0.5, 'it starts at once');
      for (const id of ['harp', 'dawn']) { const s = Store.change('yard', st(), 'use', { value: id }).state, l = World.tape(s, 64), at = [0, ...l.map(q => q.b), 64]; const gap = Math.max(...at.slice(1).map((b, i) => b - at[i])) * 60 / s.tempo; assert(gap <= 1.5, id + ' waits ' + gap.toFixed(2) + ' s');
        const low = l.filter(q => q.d < 0), of = (a, b) => [...new Set(low.filter(q => q.b >= a && q.b < b).map(q => q.d))].join(); for (let b = 0; b < 64; b += 8) assert(of(b, b + 8), id + ': nothing low at ' + b); assert.notEqual(of(2, 15), of(18, 31), id + ' changes'); }
    },
    async 'yard: a hand pulls and throws, and nothing is written by it'() {
      await fresh(); C.exec('yard.empty', {}); C.exec('yard.add', { kind: 'ball', x: 40, y: 50 }); C.exec('yard.add', { kind: 'string', x: 120, y: 30, long: 60 }); const [ball, line] = st().things, song = JSON.stringify(M.song); await P.start(); P.hold(String(ball.id), 12, 8); const l = await heard(async () => {}, 600), at = P.poses().find(q => q.id === ball.id); assert(Math.abs(at.x - 12) < 0.3 && Math.abs(at.y - 8) < 0.4); P.drop();
      const down = await heard(async () => {}, 1600); assert(down.length > l.length, 'it falls on the string'); assert.equal(JSON.stringify(M.song), song); const n = P.poses().length; C.exec('yard.take', { id: line.id }); await live(16); assert.equal(P.poses().length, n - 1); P.stop();
    },
  };
};
