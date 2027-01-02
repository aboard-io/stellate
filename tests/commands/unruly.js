'use strict';
// The four unruly sequencers (docs/UNRULY.md): what they play is the same for the same state, in the scale, inside its bars, and is moved by the hand.
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88LabStore: Store, S88SeqKit: K } = window, U = A.unruly, st = id => Store.state(id), melodic = () => M.song.tracks.findIndex(t => t.mode === 0), kit = () => M.song.tracks.findIndex(t => t.mode === 3);
  const fresh = () => { for (const id of U.IDS) if (Store.raw(id)) C.exec(id + '.clear', {}); };
  const all = f => { for (const id of U.IDS) for (const p of Store.get(id).presets) f(id, Store.change(id, st(id), 'use', { value: p.id }).state, p.id); };
  return {
    'unruly: each plays the same again, in the scale, in its bars, and never the same bar all through'() {
      fresh(); for (const t of [melodic(), M.song.tracks.findIndex(x => x.mode === 1), kit()]) { if (t < 0) continue; const e = U.env(t); all((id, s, p) => {
        const a = K.play(id, e, { state: s }), name = id + ' ' + p; K.play(id, e, { state: { ...s, seed: s.seed + 1 } }); assert.deepEqual(K.play(id, e, { state: Store.clone(s) }), a, name); assert(a.notes.length >= 6, name + ' plays ' + a.notes.length); assert.equal(a.lane.length, a.len); assert(a.len <= 256);
        for (const q of a.notes) { assert(Number.isInteger(q.s) && q.s >= 0 && q.s + q.l <= a.len + 1e-6 && q.l > 0 && q.v >= 1 && q.v <= 127, name + JSON.stringify(q)); if (e.pads) assert(q.n >= 0 && q.n < e.pads); else assert(M.inScale(q.n, M.song, M.song.tracks[t]), name + ' ' + q.n); }
        if (e.mono) for (let i = 1; i < a.notes.length; ++i) assert(a.notes[i].s >= a.notes[i - 1].s + a.notes[i - 1].l - 1e-6, name + ' is one at a time');
        const bars = Array.from({ length: a.len / e.span }, (_, b) => JSON.stringify(a.notes.filter(q => Math.floor(q.s / e.span) === b).map(q => [q.s % e.span, q.n]))); assert(new Set(bars).size > 1, name + ' says one bar over and over');
      }); }
    },
    'unruly: any bar can be asked for, and is what it would have come to'() {
      fresh(); const e = U.env(melodic()); all((id, s, p) => { if (id === 'proof') return; const long = K.play(id, e, { state: { ...s, bars: 8 }, from: 0 }), late = K.play(id, e, { state: { ...s, bars: 4 }, from: 4 }), of = l => l.map(q => [q.s, q.n]); assert.deepEqual(of(late.notes), of(long.notes.filter(q => q.s >= 4 * e.span)).map(([s0, n]) => [s0 - 4 * e.span, n]), id + ' ' + p); });
    },
    'unruly: other metres'() {
      fresh(); const base = U.env(melodic()); for (const [span, beat] of [[12, 4], [14, 2], [20, 4], [6, 2]]) all((id, s, p) => { const r = K.play(id, { ...base, span, beat }, { state: s }); assert(r.notes.length > 3, id + ' ' + p + ' in ' + span); assert.equal(r.len % span, 0); });
    },
    'unruly: random states are read whole, and nothing breaks'() {
      let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, e = U.env(melodic()); for (const id of U.IDS) for (let k = 0; k < 40; ++k) { const l = Store.get(id), s = l.read({ ...l.presets[k % 4].make(), ...Object.fromEntries(l.keys().map(key => { const x = l.setting({}, key); return [key, Math.floor(x.lo - 1 + r() * (x.hi - x.lo + 3))]; })), from: Math.floor(r() * 40) }); assert.deepEqual(l.read(Store.clone(s)), s, id); K.play(id, e, { state: s }); }
      for (const id of U.IDS) for (const junk of [null, 3, [], { frogs: 7, rocks: [null], cast: ['x'], chart: [], axiom: {}, said: [4] }]) K.play(id, e, { state: Store.get(id).read(junk) });
    },
    'frogs: neighbours take turns, strangers do not mind, a heron quietens them'() {
      const e = K.PLAIN, frogs = (d, more) => Store.get('frogs').read({ seed: 5, bars: 8, calls: 2, apart: 90, reach: 40, breath: 16, loose: 10, frogs: [{ x: 50 - d, y: 50, note: 7 }, { x: 50 + d, y: 50, note: 9 }], ...more }), gap = s => { const r = K.play('frogs', e, { state: s }), a = r.notes.filter(q => q.n === 72 && q.s > 32).map(q => q.s), b = r.notes.filter(q => q.n !== 72 && q.s > 32).map(q => q.s); return a.map(x => Math.min(...b.map(y => Math.abs(x - y)))).reduce((x, y) => x + y, 0) / a.length; };
      let near = 0, far = 0; for (let k = 0; k < 12; ++k) { near += gap(frogs(8, { seed: k })); far += gap(frogs(50, { seed: k, apart: 0 })); } assert(near / 12 > 3.3, 'near ones are ' + near / 12 + ' steps apart, of 4'); assert(far < near);
      const s = frogs(8, { breath: 16 }), quiet = { ...s, herons: [{ bar: 4, x: 50, y: 50 }] }, count = x => K.play('frogs', e, { state: x }).notes.filter(q => q.s >= 64 && q.s < 96).length; assert.equal(count(quiet), 0); assert(count(s) > 4);
    },
    'tide: more at high water, a low rock goes under, a wave sent is heard'() {
      const e = K.PLAIN, s = Store.get('tide').read({ seed: 3, bars: 8, waves: 4, day: 8, moon: 0, swell: 30, slant: 50, rocks: [{ x: 20, y: 50, note: 0 }, { x: 60, y: 50, note: 7 }] }), r = K.play('tide', e, { state: s }), when = n => r.notes.filter(q => q.n === n).map(q => q.s / 16), low = when(60), high = when(72); assert(low.length && high.length); assert(Math.min(...low.map(x => Math.abs(x - 4))) > Math.min(...high.map(x => Math.abs(x - 4)))); assert(high.every(x => x > 1.5 && x < 6.5), 'the high one near high water: ' + high);
      const wave = K.play('tide', e, { state: { ...s, surges: [{ bar: 0, step: 9 }] } }); assert(wave.notes.length > r.notes.length || wave.notes.some(q => !r.notes.some(x => x.s === q.s && x.v === q.v)));
    },
    'purl: a cable comes home, a dropped stitch rests until it is picked up, there and back is backwards'() {
      const e = K.PLAIN, s = Store.get('purl').read({ bars: 4, gauge: 4, cast: [0, 2, 4, 7], chart: ['ckkk'] }), rows = x => { const r = K.play('purl', e, { state: x }); return [0, 1, 2, 3].map(k => r.notes.filter(q => q.s >> 4 === k).map(q => K.degree(e, q.n, 60)).join(' ')); };
      assert.deepEqual(rows(s), ['2 0 4 7', '0 2 4 7', '2 0 4 7', '0 2 4 7']); assert.deepEqual(rows({ ...s, chart: ['kkkk'], flat: 1 }), ['0 2 4 7', '7 4 2 0', '0 2 4 7', '7 4 2 0']); assert.deepEqual(rows({ ...s, chart: ['k'], ladders: [{ c: 1, from: 1, to: 3 }] }), ['0 2 4 7', '0 4 7', '0 4 7', '0 2 4 7']);
    },
    'proof: a line struck out changes with all that rests on it, and nothing else'() {
      const e = K.PLAIN, s = Store.get('proof').read({ ...Store.get('proof').presets[0].make(), bars: 16 }), lines = x => K.play('proof', e, { state: x }).film.lines, a = lines(s); assert.equal(a.at(-1).why, 'shown'); assert.equal(a.at(-1).notes.at(-1).d % 7, 0);
      for (let k = 1; k < 15; ++k) { const b = lines(Store.change('proof', s, 'strike', { line: k + 1 }).state), rests = new Set([k]); for (const q of b) if (q.on.some(x => rests.has(x)) && q.line !== k) rests.add(q.line); for (const q of a) if (q.on.some(x => rests.has(x))) rests.add(q.line); for (let i = 0; i < 16; ++i) if (!rests.has(i)) assert.deepEqual(b[i].notes, a[i].notes, 'line ' + (i + 1) + ' has nothing to do with ' + (k + 1)); }
      const said = Store.change('proof', s, 'because', { line: 3, why: 'converse' }).state, c = lines(Store.change('proof', said, 'rest', { line: 3, on: 1 }).state); assert.deepEqual(c[2].notes.map(q => q.d), a[0].notes.map(q => q.d).reverse()); assert(Store.change('proof', s, 'strike', { line: 1 }).no); assert(Store.change('proof', s, 'rest', { line: 3, on: 9 }).no);
    },
    'unruly: kept as a pattern, with a lane, in one step; and heard without being written'() {
      fresh(); const t = melodic(), n = M.song.tracks[t].patterns.length, depth = window.S88Doc.history.length, was = JSON.stringify(M.song.tracks[t].patterns); for (const id of U.IDS) {
        C.exec(id + '.keep', { t, to: 'CUTOFF' }); const p = M.song.tracks[t].patterns.at(-1), r = U.plan(id, t); assert.equal(M.song.tracks[t].patterns.length, n + 1, id); assert.deepEqual(p.notes.map(q => [q.s, q.n, q.l, q.v]), r.notes.map(q => [q.s, q.n, q.l, q.v])); assert.equal(p.len, r.len); assert.equal(p.lanes[0].dst, 'CUTOFF'); assert.deepEqual(p.lanes[0].vals, r.lane); window.S88Doc.undo(); assert.equal(window.S88Doc.history.length, depth); assert.equal(JSON.stringify(M.song.tracks[t].patterns), was);
        U.listen(id, t); const heard = M.previewPattern(M.song); assert.notEqual(heard, M.song); assert.equal(heard.tracks[t].patterns[0].notes.length, r.notes.length); assert.equal(JSON.stringify(M.song.tracks[t].patterns), was); U.listen(); assert.equal(M.previewPattern(M.song), M.song);
        assert.match(C.whyNot(id + '.keep', { t, to: 'NOTHING' }), /NOTHING/);
      }
    },
    'unruly: heard while the scene goes round, it goes on to its next bars, and is gone when the song stops'() {
      fresh(); const t = melodic(), was = JSON.stringify([M.song.tracks[t].patterns, M.song.labs]), at = (playing, step) => { const now = Array(M.song.tracks.length).fill(-1); now[t] = step; H.statusPatch = { transport: { playing, posSteps: step, bpm: 120, mode: 'PATTERN' }, playStep: now }; H.frames(); };
      for (const id of U.IDS) {
        H.calls.length = 0; C.exec(id + '.hear', { t }); assert(H.calls.some(x => x[0] === 'play'), JSON.stringify(H.calls)); assert(U.holds(id)); at(true, 0); assert.equal(U.now.half, 0);
        at(true, U.halfOf(id, U.env(t)) * U.env(t).span); assert.equal(U.now.half, 1, id); C.exec(id + '.hear', { goes: false }); assert.deepEqual([U.now.t, U.now.half, U.now.goes], [t, 0, false]); C.exec(id + '.hear', { to: 'CUTOFF' }); assert.equal(M.previewPattern(M.song).tracks[t].patterns[0].lanes.at(-1).dst, 'CUTOFF');
        assert.equal(C.exec(id + '.hear', { to: 'NOTHING' }), false); C.exec(id + '.hear', { on: false }); assert(!U.holds(id)); at(false, 0);
        C.exec(id + '.hear', { t }); at(true, 0); at(false, 0); assert(!U.holds(id), 'the song was stopped'); assert.equal(M.previewPattern(M.song), M.song);
      }
      H.statusPatch = undefined; H.frames(); assert.equal(JSON.stringify([M.song.tracks[t].patterns, M.song.labs]), was);
    },
    'unruly: going on, the ring has the bars that come next, half by half'() {
      fresh(); const t = melodic(), e = U.env(t); for (const id of U.IDS) for (const bars of [2, 4, 16]) {
        C.exec(id + '.set', { control: 'bars', value: bars }); const h = U.halfOf(id, e), of = (r, a, n) => r.notes.filter(q => q.s >= a && q.s < a + n).map(q => [q.s - a, q.n, q.v]), H = h * e.span; for (let half = 0; half < 5; ++half) { const r = U.ring(id, e, half), next = U.ring(id, e, half + 1); assert.equal(r.len, 2 * H); assert.equal(r.lane.length, r.len); const other = (half + 1) % 2; assert.deepEqual(of(next, other * H, H), of(r, other * H, H), id + ': what was to come has come'); for (let b = 0; b < h; ++b) { const w = U.barAt(id, e, half * h + b); assert.deepEqual(of(r, ((half % 2) * h + b) * e.span, e.span), of(w.r, w.at * e.span, e.span)); } }
      } fresh();
    },
    'unruly: the tune of a track is cast on, and is an axiom'() {
      fresh(); const t = M.song.tracks.findIndex(x => x.mode < 2 && x.patterns[x.cur ?? 0]?.notes.some(q => q.s < 16)), first = (C.exec('purl.cast', { t }), st('purl').cast.length); assert(first >= 2 && first <= 16); C.exec('proof.axiom', { t }); assert(st('proof').axiom.length >= 1); fresh();
    },
  };
};
