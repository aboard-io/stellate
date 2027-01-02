// WHAT A PAGE USED TO WORK OUT, and a command does now: a script, a rehearsal and every page do the same thing, and are
// refused in the same words.
'use strict';
/** @typedef {{ s: number, n: number, l: number, v: number }} Note
 * @typedef {{ len: number, name: string, notes: Note[], spans?: { name: string }[], lanes: { dst: string, vals: number[], steps?: number }[] }} Pattern
 * @typedef {{ mode: number, free?: unknown, arm?: number, patterns: Pattern[], inserts: object[], patch: { ops?: { type: string }[] }, clips: { name: string, at: number }[] }} Track
 * @typedef {{ id: string, name: string, swing: number, tracks: Track[], mix: object, io: { hwInsert: object } }} Song
 * @typedef {{ inserts: { type: string, cell: number }[], joins: { from: number, to: number }[] }} Grid
 * @typedef {{ song: Song, transport: { quant?: number | undefined, mode: string }, locate(at: object): void, mic: { start(...a: unknown[]): Promise<unknown> }, samples: ({ group?: string } | null)[], refusedSong?: string, io: { pingHardware: (send: number, back: number) => Promise<object> },
 *   note(n: object): Note, insert(o: object): object, gridOf(x: object): Grid }} Model
 * @typedef {{ M: Model, errors: string[], calls: unknown[][], wait(ms: number): void, frames(): void, statusPatch?: object | null }} Harness
 * @typedef {{ (ok: unknown, why?: string): void, strictEqual(a: unknown, b: unknown, why?: string): void, deepStrictEqual(a: unknown, b: unknown, why?: string): void, match(s: string, r: RegExp, why?: string): void }} Assert
 * @typedef {{ list: { p: number, span: number }[], from: number }} Cell
 * @typedef {{ S88C: { exec(id: string, args?: object, o?: object): unknown, can(id: string, args: object): boolean, whyNot(id: string, args: object): string },
 *   S88App: { patternIndex(t: number): number, U: { track: number }, barLoop: { on(): boolean, range(): { from: number, to: number } }, inserts(tr?: Track): object[], hasKey(it?: object): boolean,
 *     feel: { now(): { curves: Record<string, { bar: number, val: number }[]> } } }, S88Doc: { history: unknown[] }, S88L: { api(name: string): Promise<{ name: string }[]> },
 *   S88Cells: { of(s: Song, t: number): Cell[], at(s: Song, t: number, bar: number): Cell, steps(tr?: Track): number },
 *   S88SongPack: { decodeSongHash(hash: string): Promise<Song> }, S88L10n: { lang(): string, setLang(code: string): void },
 *   S88MusicLabels: { noteSystem(): string, setNoteSystem(names: string): void } }} Page */
module.exports = (/** @type {Harness} */ H, /** @type {Assert} */ assert) => {
  const W = require('../command-walk')(H), { M } = H;
  const of = (/** @type {string} */ name) => Reflect.get(globalThis, name);
  /** @type {Page} */ const page = Object.assign({}, { S88C: of('S88C'), S88App: of('S88App'), S88Doc: of('S88Doc'), S88L: of('S88L'), S88Cells: of('S88Cells'), S88SongPack: of('S88SongPack'), S88L10n: of('S88L10n'), S88MusicLabels: of('S88MusicLabels') });
  const { S88C: C, S88App: A, S88Doc: D, S88L: L, S88Cells: K } = page;
  const song = () => W.start(W.SONGS.wired?.());
  /** one step to take back, and no more @param {() => void} f */
  const oneStep = f => { const n = D.history.length; f(); assert.strictEqual(D.history.length, n + 1, 'one step'); };
  /** a part with these notes, in front @param {object[]} notes @param {number} [len] */
  const part = (notes, len = 16) => {
    song(); const t = M.song.tracks.findIndex((/** @type {Track} */ x) => x.mode < 3 && !x.free); C.exec('track.select', { t });
    assert(C.exec('pattern.put', { pattern: { len, notes: notes.map(n => M.note(n)) } }));
    const now = () => { const is = M.song.tracks[t]?.patterns[A.patternIndex(t)]; if (!is) throw new Error('no pattern'); return is; }; return { t, now };
  };
  /** an audio track with a clip @returns {number} */
  const recording = () => {
    song(); const t = M.song.tracks.findIndex((/** @type {Track} */ x) => x.mode < 3 && !x.free); C.exec('track.select', { t });
    assert(C.exec('track.mode', { v: 3 })); assert(C.exec('clip.add', { clip: { media: 1, at: 16, name: 'ONE' } })); return t;
  };
  return {
    'page: one track is ready to record, and the rest are not'() {
      song(); C.exec('io.track.arm', { t: 0, value: 1 }); C.exec('io.track.arm', { t: 1, value: 1 });
      const armed = () => M.song.tracks.flatMap((x, t) => x.arm ? [t] : []);
      assert.deepStrictEqual(armed(), [0, 1], 'several can be');
      oneStep(() => C.exec('io.track.arm', { t: 2, only: true })); assert.deepStrictEqual(armed(), [2]);
      C.exec('io.track.arm', { t: 2, only: true }); assert.deepStrictEqual(armed(), [], 'again, and none is');
    },
    'page: how far a recorded note is put on the steps'() {
      const was = M.transport.quant;
      try {
        C.exec('transport.quant', { value: 40 }); assert.strictEqual(M.transport.quant, 40);
        C.exec('transport.quant', { value: 400 }); assert.strictEqual(M.transport.quant, 100);
      } finally { M.transport.quant = was; }
    },
    'page: one bar of a part goes round'() {
      const p = part([{ s: 0, n: 60, l: 4 }, { s: 20, n: 64, l: 30 }, { s: 31, n: 67, l: 1 }], 32);
      oneStep(() => assert(C.exec('pattern.keepBar', { bar: 1 })));
      assert.strictEqual(p.now().len, 16);
      assert.deepStrictEqual(p.now().notes.map(n => [n.s, n.n, n.l]), [[4, 64, 12], [15, 67, 1]], 'none is longer than the bar');
      // (the curves drawn over it are cut to the same bar; one with a length of its own goes on as it is)
      const q = part([{ s: 20, n: 64, l: 2 }], 32), up = Array.from({ length: 32 }, (_, i) => i);
      assert(C.exec('pattern.put', { pattern: { ...q.now(), lanes: [{ dst: 'CUTOFF', vals: up }, { dst: 'PAN', vals: [5, 6, 7], steps: 3 }] } }));
      assert(C.exec('pattern.keepBar', { bar: 1 }));
      assert.deepStrictEqual(q.now().lanes.map(l => [...l.vals]), [up.slice(16), [5, 6, 7]]);
      assert(!C.can('pattern.keepBar', { bar: 0 })); assert.match(C.whyNot('pattern.keepBar', { bar: 0 }), /one bar/);
      part([{ s: 0, n: 60 }], 32); assert.match(C.whyNot('pattern.keepBar', { bar: 2 }), /2 bars/);
    },
    'page: the chosen notes get louder, softer, both, or all the same'() {
      const p = part([0, 4, 8].map(s => ({ s, n: 60 + s, v: 50 + s * 5 }))), v = () => p.now().notes.map(n => n.v);
      assert(!C.can('sel.shade', { shape: 'RISING' }), 'none is chosen'); C.exec('sel.all');
      /** @type {[{ shape: string, from?: number, to?: number }, number[]][]} */ const shades = [[{ shape: 'RISING' }, [40, 80, 120]], [{ shape: 'FALLING' }, [120, 80, 40]], [{ shape: 'SWELL' }, [40, 120, 40]], [{ shape: 'RISING', from: 10, to: 20 }, [10, 15, 20]], [{ shape: 'EVEN' }, [15, 15, 15]]];
      for (const [args, want] of shades) {
        oneStep(() => assert(C.exec('sel.shade', args))); assert.deepStrictEqual(v(), want, String(args.shape));
      }
      assert.match(C.whyNot('sel.shade', { shape: 'LOUD' }), /RISING/);
    },
    'page: a clip of notes has a name, and the one beside it keeps its own'() {
      const p = part([{ s: 0, n: 60 }]), bar = (K.of(M.song, p.t)[0]?.from ?? 0) / K.steps(M.song.tracks[p.t]);
      oneStep(() => assert(C.exec('cell.rename', { t: p.t, at: bar, value: 'A LONG NAME FOR A CLIP' })));
      const c = K.at(M.song, p.t, bar).list[0], is = c && M.song.tracks[p.t]?.patterns[c.p]; assert.strictEqual((c && is?.spans?.[c.span] || is)?.name, 'A LONG NAME FOR');
      assert.match(C.whyNot('cell.rename', { t: p.t, at: 9999, value: 'X' }), /clip/);
    },
    'page: a recording is copied, and put down at a bar'() {
      const t = recording(), clips = () => M.song.tracks[t]?.clips.map(x => [x.name, x.at]);
      assert(C.exec('clip.copy', { k: 0 })); oneStep(() => assert(C.exec('clip.paste', { at: 4 })));
      assert.deepStrictEqual(clips(), [['ONE', 16], ['ONE', 64]]);
      C.exec('track.select', { t: M.song.tracks.findIndex((/** @type {Track} */ x) => x.mode < 3) });
      assert.match(C.whyNot('clip.paste', { at: 4 }), /AUDIO|recording/);
    },
    'page: reverb, then delay, on the whole mix'() {
      song(); C.exec('grid.load', { g: -1, data: { inserts: [], joins: [] } });
      oneStep(() => assert(C.exec('mix.space'))); const { inserts, joins } = M.gridOf(M.song.mix), cell = (/** @type {string} */ k) => inserts.find(x => x.type === k)?.cell;
      assert(joins.some(j => j.from === cell('VERBLAB') && j.to === cell('DELAYLAB')));
      const was = M.song; assert(C.exec('mix.space')); assert(M.song === was, 'there already');
      C.exec('grid.load', { g: -1, data: { inserts: Array.from({ length: 15 }, (_, c) => M.insert({ type: 'LIMITLAB', cell: c, on: 0 })), joins: [] } });
      assert(!C.can('mix.space', {})); assert.match(C.whyNot('mix.space', {}), /room/i);
    },
    async 'page: the delay of gear outside is measured and kept'() {
      song(); const was = M.io.pingHardware; M.io.pingHardware = async () => ({ ok: true, latencySamples: 321.4 });
      try { assert.deepStrictEqual(await C.exec('io.hwInsert.ping', { sendBus: 1, returnBus: 0 }), { samples: 321, measured: true }); } finally { M.io.pingHardware = was; }
      assert.deepStrictEqual(M.song.io.hwInsert, { sendBus: 1, returnBus: 0, latencySamples: 321, calibrated: 1 });
    },
    async 'page: a song is saved in its own entry, or under another name'() {
      W.start(W.SONGS.empty?.()); C.exec('song.name', { value: 'FIRST' }); const names = async () => (await L.api('listSongs')).map(x => x.name);
      assert.strictEqual(await C.exec('song.save'), 'FIRST'); await C.exec('song.save'); assert.strictEqual((await names()).filter((/** @type {string} */ n) => n === 'FIRST').length, 1);
      assert.strictEqual(await C.exec('song.save', { name: 'SECOND' }), 'SECOND'); assert.strictEqual(M.song.name, 'SECOND');
      assert((await names()).includes('FIRST') && (await names()).includes('SECOND'));
      M.refusedSong = '{}'; try { assert(!C.can('song.save', {})); assert.match(C.whyNot('song.save', {}), /original/); } finally { delete M.refusedSong; }
    },
    async 'page: a song is an address, and the address is the song'() {
      song(); const url = String(await C.exec('song.link')); assert.match(url, /#s=1/);
      assert.strictEqual((await page.S88SongPack.decodeSongHash(url.slice(url.indexOf('#')))).tracks.length, M.song.tracks.length);
    },
    'page: notes sound for a moment, or until they are let go'() {
      song(); const from = H.calls.length, notes = () => H.calls.slice(from).filter(c => /^note(On|Off)$/.test(String(c[0]))).map(c => c.slice(0, 3));
      C.exec('keys.hear', { t: 1, notes: [60, 64], on: true }); assert.deepStrictEqual(notes(), [['noteOn', 1, 60], ['noteOn', 1, 64]]);
      H.wait(5000); assert.strictEqual(notes().length, 2, 'held');
      C.exec('keys.hear', { t: 1, notes: [60, 64], on: false }); assert.deepStrictEqual(notes().slice(2), [['noteOff', 1, 60], ['noteOff', 1, 64]]);
    },
    'page: a recording is made along the song, not in the part that goes round'() {
      const t = recording(), was = M.transport.mode, mic = M.mic.start; M.transport.mode = 'PATTERN'; M.mic.start = async () => 'cancelled';
      try { C.exec('audio.record', { from: 0 }, { at: { track: t } }); assert.strictEqual(M.transport.mode, 'SONG'); } finally { M.transport.mode = was; M.mic.start = mic; }
    },
    'page: a recording is the whole of a sound, or one layer of it'() {
      song(); const t = M.song.tracks.findIndex(x => x.mode < 3 && !x.free), group = M.samples.find(x => x?.group)?.group;
      const on = () => (M.song.tracks[t]?.patch.ops || []).filter(o => o.type !== 'OFF').length;
      oneStep(() => assert(C.exec('sample.use', { group, t })));
      const ops = M.song.tracks[t]?.patch.ops || [];
      C.exec('song.edit', { ops: [{ op: 'set', path: ['tracks', t, 'patch', 'ops'], value: ops.map((o, k) => k === 1 ? { ...ops[0] } : o) }], label: 'A LAYER' }); assert(on() > 1);
      oneStep(() => assert(C.exec('sample.use', { group, t, alone: true }))); assert.strictEqual(on(), 1);
    },
    'page: the language, and the names of the notes'() {
      const { lang, setLang } = page.S88L10n, words = page.S88MusicLabels, was = lang(), names = words.noteSystem();
      try {
        C.exec('app.language', { lang: 'ar' }); assert.strictEqual(lang(), 'ar'); assert.match(C.whyNot('app.language', { lang: 'xx' }), /en/);
        C.exec('app.noteNames', { names: 'solfege' }); assert.strictEqual(words.noteSystem(), 'solfege'); assert.match(C.whyNot('app.noteNames', { names: 'xx' }), /cde/);
      } finally { setLang(was); words.setNoteSystem(names); }
    },
    'page: some bars go round, and the switch brings the same ones back'() {
      song(); const { barLoop } = A, to = M.locate;
      /** @type {object[]} */
      const sent = [];
      M.locate = at => { sent.push(at); };
      const play = (/** @type {number} */ at, playing = true) => { H.statusPatch = { transport: { playing, posSteps: at, bpm: 120, mode: 'SONG' } }; H.frames(); };
      try {
        C.exec('transport.loopBars', { from: 1, to: 3 }); assert.deepStrictEqual(barLoop.range(), { from: 1, to: 3 });
        play(36); play(38); assert.deepStrictEqual(sent, [{ bar: 1, at: 3 }], 'it turns once, at the end of its last bar');
        C.exec('transport.loopTurn'); assert.strictEqual(barLoop.on(), false); play(17); play(39); assert.strictEqual(sent.length, 1, 'off, the song goes on');
        C.exec('transport.loopTurn'); assert.deepStrictEqual([barLoop.on(), barLoop.range()], [true, { from: 1, to: 3 }]);
        C.exec('transport.loopOff', { forget: true }); assert.strictEqual(barLoop.on(), false); assert.notDeepStrictEqual(barLoop.range(), { from: 1, to: 3 }); C.exec('transport.loopBars', { from: 1, to: 3 });
      } finally { C.exec('transport.loopOff'); play(0, false); H.statusPatch = null; M.locate = to; }
    },
    'page: the next track, and round to the first'() {
      song(); const n = M.song.tracks.length; C.exec('track.select', { t: n - 1 }); C.exec('track.step', { by: 1 }); assert.strictEqual(A.U.track, 0);
      C.exec('track.step', { by: -1 }); assert.strictEqual(A.U.track, n - 1);
    },
    'page: what listens to a track is told before it goes'() {
      song(); C.exec('song.edit', { ops: [{ op: 'set', path: ['tracks', 1, 'inserts'], value: [M.insert({ type: 'LIMITLAB', key: 0 })] }], label: 'KEY' });
      assert.deepStrictEqual(C.exec('track.keyedBy', { t: 0 }), { tracks: [1] }); assert.deepStrictEqual(C.exec('track.keyedBy', { t: 2 }), { tracks: [] });
    },
    'page: the feel is shaped from the song as it was, and flat brings it back'() {
      song(); const notes = () => JSON.stringify([M.song.tracks.map(t => t.patterns), M.song.swing]), was = notes();
      assert.match(C.whyNot('song.feel', { shape: 'no such' }), /build/); assert.match(C.whyNot('song.feel', { curve: 'nothing', points: [] }), /energy/);
      oneStep(() => assert(C.exec('song.feel', { shape: 'drop' }) !== false)); const drop = notes(); assert(drop !== was);
      C.exec('song.feel', { shape: 'build' }); C.exec('song.feel', { shape: 'drop' }); assert.strictEqual(notes(), drop, 'a shape does not add to the last one');
      C.exec('song.feel', { curve: 'energy', points: [{ bar: 0, val: 1 }, { bar: 8, val: 1 }] }); assert(notes() !== drop);
      assert.strictEqual(A.feel.now().curves['energy']?.[0]?.val, 1);
    },
    async 'page: an earlier version of the song comes back'() {
      song(); const old = JSON.parse(JSON.stringify(M.song)); old.name = 'AS IT WAS';
      const had = Reflect.get(globalThis, 'S88KeptSong'); Reflect.set(globalThis, 'S88KeptSong', { getSnapshots: async () => [{ ts: 77, name: 'AS IT WAS', song: old }] });
      try {
        assert.deepStrictEqual(await C.exec('song.versions'), { versions: [{ ts: 77, name: 'AS IT WAS', id: old.id }] });
        assert.strictEqual(await C.exec('song.restore', { ts: 1 }), false); assert(M.song.name !== 'AS IT WAS');
        await C.exec('song.restore', { ts: 77 }); assert.strictEqual(M.song.name, 'AS IT WAS'); C.exec('edit.undo'); assert(M.song.name !== 'AS IT WAS');
      } finally { Reflect.set(globalThis, 'S88KeptSong', had); }
      if (!had) assert.match(C.whyNot('song.versions', {}), /kept/i);
    },
    'page: an open is song.load: one step, an id of its own, its name, and the entry it is saved in'() {
      song(); const O = of('S88Ops'), was = O.clone(M.song), label = () => Reflect.get(D.history.at(-1) || {}, 'label');
      const other = { ...O.clone(was), id: 'from-a-file', name: 'FROM A FILE' };
      oneStep(() => assert.strictEqual(C.exec('song.load', { song: other, name: 'MINE', entry: 'KEPT AS' }), true));
      assert.strictEqual(M.song.name, 'MINE'); assert.strictEqual(label(), 'OPEN');
      assert(M.song.id && M.song.id !== 'from-a-file' && M.song.id !== was.id, 'a copy, with an id of its own');
      assert.strictEqual(of('S88L').entryOf(M.song.id)?.name, 'KEPT AS'); assert.strictEqual(other.name, 'FROM A FILE', 'what was given is as it was');
      C.exec('edit.undo'); assert.strictEqual(M.song.id, was.id); assert.strictEqual(M.song.name, was.name);
      assert.strictEqual(C.exec('song.load', { song: other }, { label: 'HOUSE' }), true); assert.strictEqual(M.song.name, 'FROM A FILE'); assert.strictEqual(label(), 'HOUSE');
      assert.strictEqual(of('S88L').entryOf(M.song.id), null, 'no entry unless it is told');
      const now = M.song; assert.strictEqual(C.exec('song.load', { song: { ...other, swing: 500 } }), false); assert.strictEqual(M.song, now, 'a song that is refused changes nothing');
      C.exec('song.load', { song: other, name: 'BEGUN', fresh: true }); assert.strictEqual(M.song.id, 'from-a-file'); assert.strictEqual(M.song.name, 'BEGUN'); assert.strictEqual(D.history.length, 0);
    },
  };
};
