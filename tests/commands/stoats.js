'use strict';
// Stoats (docs/STOATS.md): the rules with no screen, a beat and its paths both ways, the levels, and what an edit leaves.
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: doc, S88App: A, S88: M, S88Game: G, S88Schema: S } = window, St = A.stoats;
  const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
  const dice = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 0x2C1B3C6D) + 0x6D2B79F5 | 0, (seed >>> 0) / 4294967296);
  const drums = () => M.song.tracks.findIndex(t => t.mode === 3);
  // the book of patterns, as the room reads it
  const fs = require('node:fs'), path = require('node:path'), at = path.join(__dirname, '../../ui/stoats'), index = JSON.parse(fs.readFileSync(path.join(at, 'index.json'), 'utf8'));
  const families = index.families.map(id => JSON.parse(fs.readFileSync(path.join(at, id + '.json'), 'utf8')));
  const learn = () => St.learn(JSON.stringify({ kits: index.kits, families }));
  const act = (id, a) => { const r = C.act(id, a); assert(r !== false && !r?.error, id + ' ' + JSON.stringify(a) + ' ' + C.whyNot?.(id, a)); };
  return {
    'stoats: a row sounds as it is called, and every drum of the book is in the library'() {
      learn(); const words = { kick: 'Kick', snare: 'Snare', clap: 'Clap', hat: 'Hat', open: 'Open hat', rim: 'Rim', bell: 'Bell', tom: 'Tom' }, order = ['kick', 'snare', 'clap', 'hat', 'open', 'tom', 'rim', 'bell'];
      const kinds = [[/crash/i, /CRASH/], [/\bride\b/i, /RIDE/], [/tambourine/i, /TAMB/], [/\bclaps?\b/i, /CLAP|SNAP/], [/cowbell/i, /COWBELL|BELL$/], [/\bbell\b/i, /BELL|AGOGO/], [/maracas/i, /MARACAS/], [/shaker/i, /SHAKER/], [/scrape/i, /GUIRO/], [/conga|open tone/i, /CONGA|TUMBA|DJEMBE/], [/triangle/i, /TRIANGLE/], [/bongo/i, /BONGO|CONGA/], [/high bongo/i, /BONGO/], [/clave/i, /CLAVE/], [/woodblock/i, /WOODBLOCK/]];
      for (const f of families) for (const p of f.patterns) { const kit = St.kitNamed(p.kit || f.kit, p.sounds); assert(kit, p.id + ' has no kit');
        for (const k of Object.keys(p.drums)) { const name = p.names?.[k] || words[k], pad = kit[order.indexOf(k)].name; for (const [said, is] of kinds) if (said.test(name)) { assert(is.test(pad), p.id + ': ' + name + ' is a ' + pad); break; } } }
    },
    'stoats: every level can be played, and starts unfinished'() {
      const g = St.game(null); assert(g.levels.length >= 12);
      for (const l of g.levels.filter(l => !l.book)) {
        for (const [who, row] of Object.entries({ ...l.goal })) { assert(g.actors.some(a => a.id === who)); const cells = G.row(g, row); assert.equal(G.text(g, cells), row, l.id + ' ' + who); }
        const lens = Object.values(l.goal).map(r => G.row(g, r)); assert(lens.every(c => c.length === 16 || c.at(-1)?.tile === 'burrow'), l.id);
        act('stoats.level', { id: l.id }); const { t, p } = St.place();
        const n = St.near(M.song, l, t, p); assert(!n.done, l.id + ' starts finished');
        for (const [who, row] of Object.entries(l.goal)) act('stoats.row', { t, p, pad: St.padOf(M.song.tracks[t], who), row });
        act('stoats.shuffle', { t, value: l.set.shuffle || 0 });
        const done = St.near(M.song, l, t, p); assert(done.done, l.id + ' cannot be finished ' + JSON.stringify(done));
        assert.equal(done.right, done.of);
      }
    },
    'stoats: a level and a beat are each other, both ways'() {
      const g = St.game(null);
      for (const l of g.levels.filter(l => !l.book)) {
        act('stoats.level', { id: l.id, again: true }); const { t, p } = St.place(), tr = M.song.tracks[t], rows = St.startOf(l);
        const v = St.view(M.song, t, p);
        for (const [who, row] of Object.entries(rows)) assert.equal(St.text(v.lines.find(q => q.pad === St.padOf(tr, who))), row, l.id + ' ' + who);
        const back = St.beat(tr, Object.fromEntries(v.lines.filter(q => q.hits).map(q => [q.who, St.text(q)])));
        same(back.notes, St.beat(tr, rows).notes);
      }
    },
    'stoats: what the world cannot draw stays on the note, and is told'() {
      const t = drums(), p = M.song.tracks[t].cur || 0, keep = { s: 2, n: 1, l: 1, v: 100, p: 100, c: 2, r: 1, o: 13, g: 0, a: 0, f: 12 };
      doc.dispatch([window.S88Ops.set(['tracks', t, 'patterns', p, 'notes'], [keep])]);
      assert.deepEqual([...St.view(M.song, t, p).lines.find(q => q.pad === 1).extra[2]], ['c2', 'f']);
      act('stoats.put', { t, p, cells: [[1, 2, 'X3?25']] });
      const n = M.song.tracks[t].patterns[p].notes[0]; assert.equal(n.o, 13); assert.equal(n.c, 2); assert.equal(n.f, 12); assert.equal(n.r, 3); assert.equal(n.p, 25); assert(n.v >= 112);
      act('stoats.put', { t, p, cells: [[1, 2, 'X']] }); assert.equal(M.song.tracks[t].patterns[p].notes[0].v, n.v); // (a size it has already is left alone)
    },
    'stoats: a path cut short hides its end and gives it back'() {
      const t = drums(), p = M.song.tracks[t].cur || 0; act('stoats.row', { t, p, pad: 0, row: 'x..xx...x..xx...' });
      act('stoats.put', { t, p, cells: [[0, 3, '|']] }); let q = St.view(M.song, t, p).lines.find(l => l.pad === 0); assert.equal(St.text(q), 'x..|');
      act('stoats.put', { t, p, cells: [[0, 3, '.']] }); q = St.view(M.song, t, p).lines.find(l => l.pad === 0); assert.equal(St.text(q).slice(0, 16), 'x..xx...x..xx...');
    },
    'stoats: anything done to it leaves a good song, and Undo gives the old one back exactly'() {
      const r = dice(88), ids = ['stoats.put', 'stoats.row', 'stoats.shuffle', 'stoats.level', 'stoats.keep'], was = [JSON.stringify(M.song)], did = [];
      act('stoats.level', { id: 'four' }); was.push(JSON.stringify(M.song));
      for (let i = 0; i < 400 && did.length < 180; ++i) {
        const id = ids[Math.floor(r() * ids.length)], c = C.ctx(), a = C.get(id).gen(c, r); if (!a) continue;
        if (C.whyNot(id, a)) continue;
        const before = JSON.stringify(M.song); C.act(id, a); const now = JSON.stringify(M.song);
        if (now !== before) { was.push(now); did.push([id, a]); }
        const errs = S.validate(M.song); assert.equal(errs.length, 0, id + ' ' + JSON.stringify(a) + ': ' + errs[0]);
        for (const tr of M.song.tracks) if (tr.mode === 3) for (const pat of tr.patterns) for (const n of pat.notes) assert(n.n >= 0 && n.n < M.padsOf(tr) && n.v >= 1 && n.v <= 127 && n.p >= 0 && n.p <= 100 && n.r >= 1 && n.r <= 8, id + JSON.stringify([a, n, tr.name]));
      }
      assert(did.length > 150, did.length + ' edits');
      for (let i = was.length - 2; i >= 0; --i) { act('edit.undo'); assert.equal(JSON.stringify(M.song) === was[i], true, 'undo ' + (was.length - i) + ' of ' + was.length + ' ' + JSON.stringify(did[i - 1])); }
    },
    'stoats: the same pace always gives the same strikes, each on its own path'() {
      const g = St.game(null), l = g.levels.find(x => x.id === 'polymeter'), w = G.world(g, Object.entries(l.goal).map(([id, r]) => ({ id, cells: G.row(g, r) })));
      const play = () => Array.from({ length: 84 }, (_, i) => G.meet(w, i).map(m => m.id + m.at + m.there).join());
      same(play(), play());
      for (let i = 0; i < 84; ++i) { const hat = G.meet(w, i).find(m => m.id === 'tick'); assert.equal(!!hat, i % 3 !== 1); assert.equal(!!G.meet(w, i).find(m => m.id === 'nettie'), [0, 3, 5].includes(i % 7)); }
    },
    'stoats: Keep puts the beat in one part of the song, and the next level leaves it alone'() {
      act('stoats.level', { id: 'clave' }); act('stoats.keep', {}); const k = A.playingScene(), t = M.song.tracks.findIndex(x => x.name === 'SON CLAVE'), was = JSON.stringify(M.song.tracks[t]);
      M.song.scenes.forEach((sc, i) => { assert.equal(sc.pats[t], i === k ? 0 : -1); assert.equal(sc.pats[St.place().t], -1); });
      act('stoats.level', { id: 'halftime' }); assert.equal(JSON.stringify(M.song.tracks[t]), was);
    },
    'stoats: every pattern of the book opens bare, with its drums in their places, and can be built'() {
      const n = learn(), g = St.game(null), book = g.levels.filter(l => l.book); assert.equal(n, book.length); assert(n >= 200, n + ' patterns');
      assert.equal(new Set(g.levels.map(l => l.name.slice(0, 16))).size, g.levels.length, 'two patterns would share a place in the song');
      for (const l of book) {
        act('stoats.level', { id: l.id }); const { t, p } = St.place(), tr = M.song.tracks[t], pat = tr.patterns[p];
        assert.equal(pat.notes.length, 0, l.id); assert.equal(tr.shuffle || 0, 0, l.id); assert.equal(tr.div ?? 1, l.div, l.id); assert.equal(pat.len, l.len, l.id);
        assert(l.len % l.bar === 0 && l.len / l.bar <= 2, l.id + ' ' + l.len + ' in bars of ' + l.bar); assert.equal(l.groups.reduce((a, b) => a + b), l.bar, l.id);
        const near = St.near(M.song, l, t, p); assert.equal(near.right, 0); assert(near.of > 1 && !near.done, l.id);
        for (const [who, row] of Object.entries(l.goal)) { assert(St.padOf(tr, who) >= 0 && St.who(tr, St.padOf(tr, who)) === who, l.id + ' ' + who); act('stoats.row', { t, p, pad: St.padOf(tr, who), row }); }
        if (l.set.shuffle) act('stoats.shuffle', { t, value: l.set.shuffle });
        const done = St.near(M.song, l, t, p); assert(done.done, l.id + ' cannot be built ' + JSON.stringify(done));
        assert.equal(S.validate(M.song).length, 0, l.id);
      }
      const { t } = St.place(); assert(M.song.tracks[t].patterns.length <= window.S88Edits.PATTERNS_MAX);
    },
    'stoats: a pattern left bare gives up its place, and one that is begun is kept'() {
      learn(); act('stoats.level', { id: 'backbeat' }); const t = St.place().t, n = () => M.song.tracks[t].patterns.length, was = n();
      act('stoats.level', { id: 'hh-boom-bap' }); act('stoats.level', { id: 'hh-sleepy' }); assert.equal(n(), was + 1);
      act('stoats.put', { ...St.place(), cells: [[0, 0, 'x']] }); act('stoats.level', { id: 'hh-boom-bap' }); assert.equal(n(), was + 2);
      act('stoats.level', { id: 'hh-sleepy' }); assert.equal(M.song.tracks[t].patterns[St.place().p].notes.length, 1);
    },
    'stoats: a pattern is heard whole, one drum at a time, slowly, and then there is silence'() {
      learn(); act('stoats.level', { id: 'odd-seven', again: true }); const l = St.level(), { t, p } = St.place(), was = JSON.stringify(M.song), hear = how => { St.listen(true, true, how); return M.previewPattern(M.song); };
      const twice = hear({ rounds: 2 }), pat = twice.tracks[t].patterns[p], one = St.beat(M.song.tracks[t], l.goal).notes;
      assert.equal(pat.len, l.len * 3); assert.equal(pat.notes.length, one.length * 2); assert(pat.notes.every(q => q.s < l.len * 2)); same([twice.meter, twice.bpm], [l.meter, l.set.tempo]);
      const kick = hear({ rounds: 2, only: 'maud', slow: true }); assert(kick.tracks[t].patterns[p].notes.every(q => q.n === 0) && kick.tracks[t].patterns[p].notes.length > 0); assert.equal(kick.bpm, Math.round(l.set.tempo * 0.6));
      St.listen(true, false); assert.equal(M.previewPattern(M.song).tracks[t].patterns[p].notes.length, 0); St.listen(false); assert.equal(JSON.stringify(M.song), was);
    },
    'stoats: the level is played alone, as it should be or as it is, and stopped'() {
      learn(); act('stoats.level', { id: 'own' }); assert.equal(C.exec('stoats.hear', {}), false); act('stoats.level', { id: 'odd-seven', again: true });
      const l = St.level(), { t, p } = St.place(), was = JSON.stringify(M.song), now = () => M.previewPattern(M.song).tracks[t].patterns[p].notes.length, calls = f => { H.calls.length = 0; f(); return H.calls.map(x => x[0]); };
      assert(calls(() => act('stoats.hear', { goal: true })).includes('play')); assert.equal(now(), St.beat(M.song.tracks[t], l.goal).notes.length * 2);
      H.statusPatch = { transport: { playing: true, posSteps: 0, bpm: 120, mode: 'SONG' } }; H.frames();
      assert(calls(() => act('stoats.hear', { slow: true })).includes('play')); assert.equal(now(), 0); assert.equal(M.previewPattern(M.song).bpm, Math.round(l.set.tempo * 0.6));
      H.frames(); assert(!calls(() => act('stoats.hear', { slow: false })).some(x => x === 'play' || x === 'stop'), 'it goes on'); assert.equal(M.previewPattern(M.song).bpm, l.set.tempo);
      assert(calls(() => act('stoats.hear', { on: false })).includes('stop')); assert.equal(C.exec('stoats.hear', { goal: true, only: 'nobody' }), false);
      H.statusPatch = null; H.frames(); St.listen(false); assert.equal(JSON.stringify(M.song), was);
    },
    'stoats: a pattern put in the song keeps its steps, its swing and its kit'() {
      learn(); act('stoats.level', { id: 'shuffle-boogie', again: true }); const { t, p } = St.place(), l = St.level();
      for (const [who, row] of Object.entries(l.goal)) act('stoats.row', { t, p, pad: St.padOf(M.song.tracks[t], who), row });
      act('stoats.keep', {}); const k = M.song.tracks.find(x => x.name === l.name.slice(0, 16)); assert.equal(k.div, 3); assert.equal(k.patterns[0].len, l.len); assert.equal(k.patterns[0].notes.length, M.song.tracks[t].patterns[p].notes.length);
      act('stoats.level', { id: 'backbeat' }); assert.equal(M.song.tracks[t].div, 1); assert.equal(k.div, 3);
    },
    async 'stoats: a mole comes up exactly when the engine plays the note'() {
      act('stoats.level', { id: 'maybe', again: true }); const { t, p } = St.place(), l = St.level();
      for (const [who, row] of Object.entries(l.goal)) act('stoats.row', { t, p, pad: St.padOf(M.song.tracks[t], who), row });
      const pat = M.song.tracks[t].patterns[p], got = H.eng('render', [t, p, 32]).map(n => n.s + ':' + n.n).sort(), want = [];
      for (let bar = 0; bar < 32; ++bar) pat.notes.forEach((n, i) => { if (St.sounds(M.song, t, p, i, { bar, j: n.s, lap: bar })) want.push(bar * 16 + n.s + ':' + n.n); });
      assert(want.length < 32 * pat.notes.length); same(want.sort(), got);
    },
  };
};
