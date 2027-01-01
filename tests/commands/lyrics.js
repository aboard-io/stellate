// The words of a song by its sections (ui/os/app/words.js), and the choir that sings them (ui/os/app/voice.js). The pages that show them: tests/browser/lyrics.mjs.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, E = window.S88Edits, W = A.W, T = {};
  const eq = assert.deepStrictEqual;
  /** a song of one singer: sections, each the number of its pattern; patterns, each a list of notes */
  const sing = (sections, patterns, op = {}) => {
    const s = Object.assign(M.newSong(), { v: window.S88Schema.VERSION }), note = n => M.note({ l: 2, n: 67, v: 100, ...n });
    s.tracks = [M.newTrack(0, { name: 'SINGER', patch: M.patch({ ops: [M.op({ type: 'VOICE', engine: 6, voiceType: 2, choir: 1, ...op })] }) })];
    s.tracks[0].patterns = patterns.map((notes, i) => ({ ...E.newPattern('ABCDEFG'[i], 16), notes: notes.map(note) }));
    s.scenes = patterns.map((_, i) => ({ id: 's' + i, name: 'PART ' + i, pats: [i] }));
    s.sections = sections.map(i => ({ scene: 's' + i, bars: 1 }));
    window.S88Doc.load(s);
    aim(0);
  };
  const aim = (t, p = 0) => { A.U.track = t; A.U.roll.editCell = { k: 0, t, p, existing: true }; A.U.page = 'notes'; };
  const run = (id, a) => assert(C.exec(id, a), id + ' ' + C.whyNot(id, a));
  const words = (p, t = 0) => M.song.tracks[t].patterns[p].notes.map(n => n.w || '');
  const four = [0, 4, 8, 12].map(s => ({ s })), chord = [{ s: 0, n: 72 }, { s: 0, n: 67 }, { s: 0, n: 64 }, { s: 4, n: 71 }];
  const syl = text => text.split(' ').map(w => ({ w }));
  const put = (k, text, more) => run('words.section', { k, text, syl: text ? syl(text) : [], ...more });
  const at = k => W.sections(M.song, 0)[k];

  T['lyrics: a section starts at its first note, whatever the one before did'] = () => {
    sing([0, 1], [four, four.slice(1)]);
    put(0, 'one two');
    eq(words(0), ['one', 'two', '', '']); eq(words(1), ['', '', '']);
    eq([at(0).over, at(0).silent, at(0).left], [2, false, '']);
    put(1, 'three four five');
    eq(words(1), ['three', 'four', 'five']); eq(words(0), ['one', 'two', '', '']);
  };
  T['lyrics: too few hold or are silent, and too many are kept'] = () => {
    sing([0], [four]);
    put(0, 'one two', { silent: true }); eq(words(0), ['one', 'two', '_', '_']); eq([at(0).text, at(0).over, at(0).silent], ['one two', 2, true]);
    put(0, 'one'); eq(words(0), ['one', '_', '_', '_'], 'silent stays as it was chosen');
    put(0, 'one', { silent: false }); eq(words(0), ['one', '', '', '']);
    put(0, 'a b c d e- f'); eq(words(0), ['a', 'b', 'c', 'd']); eq([at(0).text, at(0).left], ['a b c d e-f', 'e-f']);
    put(0, 'a b'); eq(at(0).left, '');
    put(0, ''); eq(words(0), ['', '', '', '']);
  };
  T['lyrics: sections with the same notes share the words, until one has its own'] = () => {
    sing([0, 1, 0], [four, four]);
    put(2, 'la li lo lu'); eq(at(0).text, 'la li lo lu'); eq(W.sharing(M.song, 0, 0), [0, 2]);
    run('cell.copyNotes', { k: 2, t: 0, open: false }); put(2, 'da di do du');
    eq([at(0).text, at(2).text], ['la li lo lu', 'da di do du']); eq(W.sharing(M.song, 0, at(2).p), [2]);
  };
  T['lyrics: a whole lyric is a verse a section'] = () => {
    sing([0, 1, 0], [four, four]);
    C.exec('track.lyric', { value: 'la la' });
    run('words.flow', { text: '[Verse]\none two\nthree\n\n[Chorus]\nfour\n\nfive', syl: [syl('one two three'), syl('four'), syl('five')] });
    eq(words(0), ['one', 'two', 'three', '']); eq(words(1), ['four', '', '', '']);
    eq(at(2).text, 'five', 'the first tune comes again with other words: it has notes of its own then'); eq(at(0).text, 'one two three');
    sing([0, 1, 0, 1], [four, four]);
    run('words.flow', { text: 'a\n\nb\n\nc\n\nb' }); eq([0, 1, 2, 3].map(k => at(k).text), ['a', 'b', 'c', 'b']); eq(M.song.tracks[0].patterns.length, 3, 'the same words share the notes');
    sing([0, 1], [four, four]); run('words.flow', { text: 'one\n\ntwo\n\nthree' }); eq(at(1).text, 'two three', 'a verse too many goes on in the last');
    assert.strictEqual(M.song.tracks[0].lyric || '', '');
    eq(W.verses('one\ntwo'), ['one', 'two']);
    run('words.flow', { text: '' }); eq([...words(0), ...words(1)].join(''), '');
  };
  T['lyrics: a word is held over one note more, and the last word is kept'] = () => {
    sing([0], [four]); put(0, 'a b c d');
    run('words.shift', { i: 1 }); eq(words(0), ['a', 'b', '-', 'c']); eq(at(0).left, 'd');
    run('words.shift', { i: 1, by: -1 }); eq(words(0), ['a', 'b', 'c', 'd']); eq(at(0).left, '');
    assert.strictEqual(C.whyNot('words.shift', { i: 1, by: -1 }), 'This syllable is not held');
  };
  T['lyrics: words where there are no notes get a tune, and another'] = () => {
    sing([0, 1], [four, []]);
    run('words.tune', { k: 1, text: 'river run\nriver stay' });
    const tune = () => M.song.tracks[0].patterns[1].notes.map(n => [n.s, n.n]), one = tune();
    eq(one[0][0], 0, 'from the start of the section'); assert(one.every(([, n]) => M.inScale(n, M.song))); assert(at(1).text.startsWith('ri'));
    run('words.tune', { k: 1 }); assert.notDeepStrictEqual(tune(), one); const text = at(1).text;
    window.S88Doc.dispatch([window.S88Ops.set(['tracks', 0, 'patterns', 1, 'notes', 0, 'n'], tune()[0][1] + 12)]); assert(!C.can('words.tune', { k: 1 }), 'a tune that was changed is not written over'); eq(at(1).text, text);
    assert.strictEqual(C.whyNot('words.tune', { k: 0, text: 'no' }), 'This section has a tune already');
  };
  T['lyrics: no word moves when a note comes, goes or moves'] = () => {
    sing([0], [four]); put(0, 'a b c d');
    run('note.add', { notes: [{ s: 6, n: 60, l: 1 }] }); eq(at(0).text, 'a b - c d');
    run('notes.erase', { idxs: [4] }); eq(at(0).text, 'a b c d');
    run('note.edit', { i: 1, s: 5 }); eq(at(0).text, 'a b c d');
    run('notes.erase', { idxs: [1] }); eq(at(0).text, 'a c d');
    run('note.split', { i: 0, at: 1 }); eq(at(0).text, 'a - c d', 'a note cut in two says its word once');
  };
  T['lyrics: a chord keeps its word when its top note goes'] = () => {
    sing([0], [chord]); put(0, 'hey you'); eq(words(0), ['hey', '', '', 'you']);
    run('notes.erase', { idxs: [0] }); eq(words(0), ['hey', '', 'you']);
  };

  const op = (t = 0) => M.song.tracks[t].patch.ops[0], choir = () => M.choirOf(op()).map(m => [m.sings, m.voice]);
  T['choir: each who joins has a part of their own, and a voice'] = () => {
    sing([0], [four], { singer: 0 }); eq(choir(), [[1, 0]]);
    run('voice.member.add'); eq(choir(), [[1, 0], [3, 0]]);
    run('voice.member.add'); run('voice.member.add'); eq(choir(), [[1, 0], [3, 0], [5, 0], [-8, 3]], 'the octave under is a tenor');
    run('voice.member', { i: 1, sings: -4, voice: 2 }); eq(choir()[1], [-4, 2]); eq(op().choir, 4);
    assert(!C.can('voice.member', { i: 4, sings: 3 })); assert(!C.can('voice.member', { i: 0, voice: 6 })); assert(!C.can('voice.member', { i: 0, sings: 0 }));
    run('voice.member.remove', { i: 1 }); eq(choir(), [[1, 0], [5, 0], [-8, 3]], 'the others keep their parts');
    for (let i = 0; i < 5; i++) run('voice.member.add');
    eq(op().choir, 8); assert(!C.can('voice.member.add', {})); window.S88Doc.undo(); eq(op().choir, 7);
  };
  T['choir: the last one left is the singer, in their own voice'] = () => {
    sing([0], [four], { singer: 0 }); run('voice.member.add', { sings: -8, voice: 5 }); run('voice.member.remove', { i: 0 });
    eq([op().choir, op().singer, op().voiceType, op().members], [1, 5, 0, undefined]); assert(!C.can('voice.member.remove', { i: 0 }));
  };
  T['choir: whoever had the voice of the lead changes with it'] = () => {
    sing([0], [four], { singer: 0 }); run('voice.member.add', { sings: 3 }); run('voice.member.add', { sings: -8, voice: 4 });
    run('voice.singer', { value: 1 }); eq(choir(), [[1, 1], [3, 1], [-8, 4]]);
  };
  T['choir: the older engines sing up to four, and have one voice'] = () => {
    sing([0], [four], { engine: 5 }); for (const n of [3, 5, -8]) run('voice.member.add', { sings: n });
    eq(choir().map(x => x[0]), [1, 3, 5, -8]); assert(!C.can('voice.member.add', {}));
  };
  T['choir: a group from before its members had parts is the same group'] = () => {
    const was = o => M.choirOf(M.op({ type: 'VOICE', engine: 6, singer: 0, ...o })).map(m => [m.sings, m.voice]);
    eq(was({ choir: 3, harmony: 3 }), [[5, 0], [3, 0], [1, 0]]); eq(was({ choir: 2, mixed: 1 }), [[1, 0], [1, 4]]);
    assert(!('harmony' in M.op({ type: 'VOICE', harmony: 0 })));
  };
  T['lyrics: a note keeps its word when the splitter gives its sounds too, and sounds typed in slashes stay sounds'] = () => {
    sing([0], [four]);
    run('words.section', { k: 0, text: 'river', syl: [{ w: 'ri-', ph: 'R IH1', src: 'D' }, { w: 'ver', ph: 'V ER0', src: 'D' }, { w: '/HH AY1/', ph: 'HH AY1' }, { ph: 'OW1' }] });
    eq(M.song.tracks[0].patterns[0].notes.map(n => [n.w, n.ph]), [['ri-', undefined], ['ver', undefined], [undefined, 'HH AY1'], [undefined, 'OW1']]);
  };
  T['lyrics: other words at once are a second track'] = () => {
    sing([0], [four]); put(0, 'a b c d'); run('words.track');
    eq(M.song.tracks.map(x => x.name), ['SINGER', 'SINGER 2']); eq(M.song.tracks[1].patterns.map(p => [p.len, p.notes.length]), [[16, 0]]); assert.strictEqual(op(1).type, 'VOICE');
  };
  return T;
};
