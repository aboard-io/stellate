// STELLATE 88 core: THE MENUS. What each menu of the page holds, as data: a row is a command and its arguments, a choice, or a smaller
// menu. Nothing is drawn here: ui/menu-rows.js draws it, view.menu tells it to a script, and node checks it
// (tests/menu-rows.test.mjs). The five rules are in docs/HIG.md: eight rows to a menu and the rest under a name; the same order in
// all of them (open or edit, add, change, move, share, delete); what is done, what is chosen and where one goes stay apart; each
// thing has one home; and a long choice has a field to find in.
// Defines window.S88Menus.
//   add(name, rows)     rows: (at) => what the menu holds for the thing AT
//   of(name, at)        the rows, in words, with what each can do now
//   run(row, value)     does a row
// A row that is given:  '-' | { run, args, label | name } | { rows: [...] | () => [...], label | name } | { part, label | name }
//   label: its message, or name: its words. on: chosen. bad: it deletes. ask: a command's value is typed, under this message.
//   off: why it cannot be done, where that is not the command's to say. at: the track the command is for. choice: a list of values, which
//   may be long. k: its name for the page, where that is not the command's. part: a thing of the page's own, such as a field
(function () {
'use strict';
const C = window.S88C, M = window.S88, A = window.S88App, E = window.S88Edits;
/** @param {string} id @param {{ [name: string]: string | number }} [a] @returns {string} */
const t = (id, a) => window.S88L10n.t(id, a);
/** @typedef {S88MenuSpec} Spec */ /** @typedef {S88MenuAt} At */ /** @typedef {S88MenuGiven} Given */
const S = () => M.song;
/** @type {Map<string, (at: At) => Given[]>} */
const all = new Map();
/** @typedef {S88MenuRow | '-'} Line */
/** a line between two things, never first, last or twice @param {Line[]} rows @returns {Line[]} */
function tidy(rows) {
  /** @type {Line[]} */
  const out = [];
  for (const r of rows) if (r !== '-' || out.length && out.at(-1) !== '-') out.push(r);
  if (out.at(-1) === '-') out.pop();
  return out;
}
/** @param {Given[]} rows @returns {Line[]} */
const read = rows => {
  /** @type {Line[]} */
  const out = [];
  for (const r of rows) if (r) out.push(r === '-' ? '-' : row(r));
  return tidy(out);
};
/** @param {Spec} r @returns {S88MenuRow} */
function row(r) {
  const name = r.name ?? t(r.label || 'control-menu', r.words), base = { k: r.k || r.run || r.label || name, name, bad: !!r.bad, choice: !!r.choice };
  if (r.part) return { ...base, part: r.part };
  const { rows, run, args = {} } = r;
  if (rows) {
    const kids = () => { const l = typeof rows === 'function' ? rows() : rows; return 'then' in l ? l.then(read) : read(l); };
    return { ...base, on: r.on, off: r.off || false, rows: kids };
  }
  if (!run) throw new Error(name + ' does nothing');
  const off = r.off !== undefined ? r.off : C.when(run, args) ? false : C.whyNot(run, args) || true;
  return { ...base, run, args, on: r.on, check: !!r.check, off, at: r.at, ask: r.ask, value: r.value, max: r.max, pair: r.pair };
}
/** @param {string} name @param {At} [at] */
const of = (name, at = {}) => { const rows = all.get(name); if (!rows) throw new Error('No menu is called ' + name); return read(rows(at)); };
/** @param {S88MenuRow} r @param {unknown} [value] */
const run = (r, value) => r.run ? C.exec(r.run, value === undefined ? r.args : { ...r.args, value }, r.at ? { at: r.at } : undefined) : false;
/** @param {string} name @param {(at: At) => Given[]} rows */
const add = (name, rows) => { all.set(name, rows); };
const nice = (/** @type {string} */ s) => window.S88Settings.nice(s);

// ======================================================================= the song
const ROOM = (/** @type {string} */ id, /** @type {string} */ label) => ({ run: 'go.place', args: { id: id + '/in' }, label, k: id });
/** the versions that are kept, those of each song under its name */
async function versions() {
  const list = await window.S88KeptSong.getSnapshots();
  if (!list.length) return [{ run: 'song.versions', label: 'song-menu-earlier-none', off: true }];
  const names = [...new Set(list.map(x => nice(x.name)))], when = (/** @type {number} */ ts) => window.S88L10n.date?.(ts, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  /** @type {(name: string) => Spec[]} */
  const of1 = name => list.filter(x => nice(x.name) === name).map(x => ({ run: 'song.restore', args: { ts: x.ts }, name: when(x.ts) || x.name }));
  return names.length === 1 && names[0] ? of1(names[0]) : names.map(name => ({ name, choice: true, rows: of1(name) }));
}
const KEYS = [['stellate', 'song-menu-keymap-stellate'], ['classic', 'song-menu-keymap-classic'], ['pencil', 'song-menu-keymap-pencil']];
/** at: small, the bar of a phone, which has no room for Undo; lent: a room with music of its own has the bar; keymap, and whether keys
 *  of it were changed */
add('song', at => {
  const refused = M.refusedSong !== undefined, L = window.S88L10n, labels = window.S88MusicLabels;
  return [
    at.small && { run: 'edit.undo', label: 'app-undo', pair: 1, ...at.lent && { off: !at.lent.canUndo() } },
    at.small && !at.lent && { run: 'edit.redo', label: 'app-redo', pair: 2 },
    { label: 'visual-new', rows: [
      { run: 'page.blank', label: 'song-menu-new-song' }, { run: 'page.piece', label: 'song-menu-new-piece' }, ROOM('room:compose', 'song-menu-write-new-song'), '-',
      ROOM('lab:playground', 'pg-title'), ROOM('lab:genre-studio', 'gs-title')] },
    { label: 'app-open', rows: [
      { run: 'page.songs', label: 'song-menu-open' }, { run: 'page.file', label: 'song-menu-open-file' }, window.S88KeptSong?.hasOriginals && { run: 'page.original', label: 'files-save-original' },
      window.S88KeptSong && { label: 'song-menu-earlier', choice: true, rows: versions }] },
    '-',
    ...refused ? [{ run: 'page.original', label: 'files-save-original' }] : [{ run: 'song.keep', label: 'song-menu-save' }, { run: 'song.saveAs', label: 'song-menu-save-as' }],
    { run: 'song.name', label: 'song-menu-rename', ask: 'files-song-name', value: nice(S().name), max: 20 },
    '-',
    { label: 'song-menu-share', rows: [
      { run: 'bounce.run', args: { what: 'song' }, off: false, label: 'bounce-song-run' }, { run: 'page.bounce', label: 'bounce-options' }, ROOM('room:export', 'song-menu-export'), '-',
      !refused && { run: 'page.disk', label: 'song-menu-save-disk' }, { run: 'song.link', label: 'song-menu-copy-link', off: false }] },
    { label: 'builder-settings', rows: [
      { run: 'page.midi', label: 'msetup-menu' }, '-',
      { label: 'song-menu-language', choice: true, rows: Object.entries(L.languages || {}).map(([lang, x]) => ({ run: 'app.language', args: { lang }, name: x.name, on: L.lang?.() === lang })) },
      labels && { label: 'song-menu-note-naming', rows: labels.NOTE_SYSTEMS.map(names => ({ run: 'app.noteNames', args: { names }, name: labels.NOTE_SYSTEM_LABELS[names], on: labels.noteSystem() === names })) },
      { label: 'song-menu-shortcuts', rows: [...KEYS.map(([name, label]) => ({ run: 'page.keys', args: { name }, label, on: at.keymap === name })), '-', at.keysChanged && { run: 'page.keys', args: {}, label: 'song-menu-reset-shortcuts' }] },
      '-', { run: 'help.credits', label: 'song-menu-open-source' }] },
  ];
});
/** the ways to look at the song, and the two editors of it that are not in the dock of every screen. at: view, the one it is in */
const VIEWS = [['classic', 'app-arrange'], ['notation', 'app-notation'], ['room', 'app-room'], ['canvas', 'app-canvas'], ['map', 'app-map']];
add('view', at => [...VIEWS.map(([name, label]) => ({ run: 'go.shell', args: { name }, label, k: name, on: at.view === name })), '-',
  { run: 'go.place', args: { id: 'chords' }, label: 'tabs-chords', k: 'chords' }, { run: 'go.place', args: { id: 'video' }, label: 'tabs-video', k: 'video' }]);
/** under the tempo: all that says how the song goes by. at: meter, key, metro, start: what the bar has no room for; fresh, something was
 *  played that can be kept */
add('time', at => [{ part: 'tempo', label: 'app-tempo' }, '-',
  at.meter && { label: 'meter-title', choice: true, rows: of1('meter') }, at.key && { label: 'app-key-and-scale', rows: of1('key') },
  at.metro && { run: 'transport.metro', label: 'bar-metronome', check: true, on: !!M.transport?.metro }, at.start && { run: 'transport.locate', args: { bar: 0 }, label: 'app-back-to-start' }, '-',
  { run: 'midi.tapPad', label: A.capture.pad() == null ? 'tap-learn' : 'tap-forget' },
  at.fresh && { run: 'page.keep', label: 'keep-playing' }]);
/** a menu as the smaller one of another @param {string} name @param {At} [at] @returns {() => Given[]} */
const of1 = (name, at = {}) => () => all.get(name)?.(at) || [];

// ======================================================================= its time signature, its key and its scale
add('meter', () => {
  const now = S().meter || { num: 4, den: 4 }, list = window.S88MusicLabels?.METER_PRESETS || [];
  /** @typedef {S88MusicLabelsApi['METER_PRESETS'][number]} Preset */
  const same = (/** @type {Preset} */ p) => p.unmetered ? !!now.unmetered : !now.unmetered && now.num === p.num && now.den === p.den
    && JSON.stringify(now.groups || []) === JSON.stringify(p.groups || []) && (now.cycleName || '') === (p.cycleName || '');
  const of = (/** @type {Preset} */ p) => ({ run: 'song.meter', args: { num: p.num, den: p.den, groups: p.groups || [], unmetered: p.unmetered ? 1 : 0, cycleName: p.cycleName || '' }, name: p.label(), on: same(p) });
  const kind = (/** @type {string} */ k) => list.filter(p => (p.kind || '') === k).map(of), some = (/** @type {string} */ k, /** @type {string} */ label) => { const rows = kind(k); return rows.length > 0 && { label, rows, on: rows.some(x => x.on) }; };
  return [...kind(''), '-', some('uneven', 'meter-uneven'), some('tala', 'meter-talas'), ...kind('free'), '-', { run: 'page.theory', args: { kind: 'rhythm' }, label: 'theory-more-rhythms' }];
});
const plain = (/** @type {string} */ x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const FAMILIES = ['modes', 'blues', 'melodic', 'harmonic', 'harmonic-major', 'double', 'bebop', 'symmetric', 'colour', 'thaat', 'melakarta', 'more'];
/** every scale there is a name for, by its family or by where it is from: [{ name, list: [{ name, text }] }] */
function scales(/** @type {boolean} */ world) {
  const R = window.S88Scale;
  if (!world) { const own = Object.fromEntries(R.groups().map(g => [g.id, g.list]));
    return FAMILIES.filter(id => own[id]?.length).map(id => ({ name: t('scale-family-' + id), list: (own[id] || []).map((x, k) => ({ name: id === 'melakarta' ? k + 1 + ' ' + x.name : x.name, text: x.name })) })); }
  const from = window.S88World.all('scale').filter(x => x.steps?.length && x.region), named = new Map(R.all().map(k => [plain(k.name), k.steps.join()]));
  return [...new Set(from.map(x => x.region))].sort().map(r => ({ name: String(r), list: from.filter(x => x.region === r).map(x => {
    // (one of that name that is another scale says where it is from)
    const other = named.get(plain(x.name));
    return { name: other !== undefined && other !== x.steps?.map(c => c / 100).join() ? x.name + ' (' + r + ')' : x.name, text: x.id };
  }) }));
}
/** the scale the song is in, and whether X is that one */
const inScale = () => { const here = window.S88Scale.name(S().scale || 'MAJOR', S()), id = window.S88World.now(S()).scale?.id, world = id && !/^scale\/named\//.test(id); return (/** @type {{ text: string }} */ x) => world ? x.text === id : x.text === here; };
add('key', () => {
  const on = inScale(), use = (/** @type {{ name: string, text: string }} */ x) => ({ run: 'scale.write', args: { text: x.text }, name: x.name, on: on(x) });
  const first = ['MAJOR', 'MINOR', 'DORIAN', 'MIXOLYDIAN'], known = scales(false).flatMap(f => f.list);
  const by = (/** @type {boolean} */ world) => scales(world).map(f => ({ name: f.name, choice: true, on: f.list.some(on), rows: f.list.map(use) }));
  return [
    { label: 'app-key', choice: true, rows: window.S88Chords.rootNames(S()).map((/** @type {string} */ name, /** @type {number} */ key) => ({ run: 'song.modulate', args: { key, scale: S().scale || 'MAJOR' }, name, on: (S().key || 0) === key })) },
    '-', ...first.flatMap(n => known.filter(x => x.text.toUpperCase() === n).slice(0, 1)).map(use), '-',
    { label: 'scale-by-family', choice: true, rows: () => [...by(false), '-', { part: 'scale', label: 'scale-written' }] },
    { label: 'scale-by-region', choice: true, rows: () => [...by(true), '-', { run: 'page.theory', args: { kind: 'scale' }, label: 'theory-shelf' }] },
    { part: 'tuning', label: 'tuning-from' },
  ];
});

// ======================================================================= one value of several. ensemble, a setting of the Playground's: at: id its name, picks and now.
// effect.sounds, what an effect can be set to: at: where the effect is, type, and sounds: each its name, its settings p and whether it is the one now
add('ensemble', at => (at.picks || []).map(x => ({ run: 'playground.ensemble', args: { [at.id || 'mode']: x.value }, name: x.label, k: 'ensemble.' + x.value, on: x.value === at.now })));
add('effect.sounds', at => (at.sounds || []).map((x, i) => ({ run: 'insert.lab', args: { ...at.where, type: at.type, p: x.p }, name: x.name, k: 'sound.' + i, on: x.on })));

// ======================================================================= a chord. at: p its sequence, i its place, k the part; editor, whether it can be opened; beat, where it was pressed
const LEAST = window.S88Chords.LEAST;
/** the change after a chord a beat later or sooner, or less where there is no room for a beat. Never so far that a chord is gone */
function lineBy(/** @type {Chord[]} */ list, /** @type {number} */ i, /** @type {number} */ d) {
  const H = window.S88Chords, { line } = H.around(list, i), by = [1, 0.5, 0.25].find(n => H.moveLine(list, i, H.beat(line + d * n))?.length === list.length);
  return by ? { at: H.beat(line + d * by) } : null;
}
add('chord', at => {
  const { p = 0, i = 0, k = 0 } = at, list = S().progs[p]?.chords || [], ch = list[i];
  if (!ch) return [];
  const one = { p, i }, beats = ch.beats || 4, Why = window.S88ChordWhy, more = lineBy(list, i, 1), less = lineBy(list, i, -1);
  const parts = S().sections.filter(x => { const at = S().progs.findIndex(q => q.id === S().scenes[E.sceneIndex(S(), x.scene)]?.prog); return Math.max(0, at) === p; }).length, cut = at.beat != null && C.when('chord.split', { ...one, at: at.beat }) ? { ...one, at: at.beat } : one;
  return [
    { run: 'chord.hear', args: one, label: 'chords-hear' }, at.editor && { run: 'go.place', args: { id: 'chords' }, label: 'chords-edit', k: 'edit' }, { part: 'line', label: 'chords-line' },
    { label: 'daw-add', rows: [
      { label: 'chords-add-after', rows: () => Why.offers(list, S(), i, { turns: !!at.turns }).map(f => ({ run: 'chord.add', args: { ...one, chord: { ...f.chord, beats } }, name: f.name })) },
      { run: 'chord.duplicate', args: one, label: 'chords-copy' }, { run: 'chord.split', args: cut, label: 'chords-split' },
      parts > 1 && { run: 'scene.newProg', args: { k: sceneAt(k), open: false }, label: 'harmony-different-chords-for', k: 'own', off: false }] },
    { label: 'daw-move', rows: [{ run: 'chord.move', args: { ...one, to: i - 1 }, label: 'chords-earlier', k: 'earlier', off: !i }, { run: 'chord.move', args: { ...one, to: i + 1 }, label: 'chords-later', k: 'later', off: i === list.length - 1 }] },
    { label: 'daw-length', rows: [
      { run: 'chord.line', args: { ...one, ...more }, label: 'chords-longer', k: 'longer', off: !more }, { run: 'chord.line', args: { ...one, ...less }, label: 'chords-shorter', k: 'shorter', off: !less }, '-',
      { run: 'chord.beats', args: { ...one, beats: beats + 1 }, label: 'chords-put-beat', k: 'put', off: beats + 1 > 64 }, { run: 'chord.beats', args: { ...one, beats: beats - 1 }, label: 'chords-take-beat', k: 'take', off: beats < 1 + LEAST }] },
    { label: 'chords-invert', rows: [{ run: 'chord.invert', args: { ...one, d: 1 }, label: 'chords-turn-up', k: 'up' }, { run: 'chord.invert', args: { ...one, d: -1 }, label: 'chords-turn-down', k: 'down' }] },
    '-', { label: 'app-delete', bad: true, off: list.length < 2, rows: [{ run: 'chord.remove', args: { ...one, fill: true }, label: 'app-delete', k: 'remove', bad: true }, { run: 'chord.remove', args: one, label: 'chords-close-up', k: 'close', bad: true }] },
  ];
});

// ======================================================================= a part of the song. at: k
const PARTS = ['part-intro', 'part-verse', 'part-chorus', 'part-bridge', 'part-break', 'part-drop', 'part-outro'];
/** @type {{ [vowel: string]: string }} */
const VOWELS = { ah: 'voice-vowel-ah', eh: 'voice-vowel-eh', ee: 'voice-vowel-ee', oh: 'voice-vowel-oh', oo: 'voice-vowel-oo' };
/** the place among the scenes of what a part plays @param {number} k */
const sceneAt = k => E.sceneIndex(S(), S().sections[k]?.scene ?? '');
add('section', at => {
  const s = S(), { k = 0 } = at, x = s.sections[k], i = sceneAt(k), sc = s.scenes[i];
  if (!x || !sc) return [];
  const said = nice(sc.name || ''), base = said.replace(/ \d+$/, '');
  // (one that is several scenes, Build 1/1 and 1/2, is made longer as a whole)
  const [a, b] = E.runOf(s, k), whole = b > a, bars = s.sections.slice(a, b + 1).reduce((n, y) => n + y.bars, 0);
  const long = whole ? [bars / 2, bars, bars * 1.5, bars * 2].filter(n => n % 1 === 0 && n > b - a) : [1, 2, 4, 8, 16];
  const track = s.tracks[window.S88Doc ? A.U.track : 0], sung = track && A.W?.sings(track), now = sung && M.vowelAt(s, A.U.track, k), half = Math.floor(x.bars / 2);
  return [
    { label: 'daw-name', rows: [...PARTS.map(id => { const v = t(id), taken = s.scenes.some((q, n) => n !== i && nice(q.name || '') === v);
      return { run: 'scene.rename', args: { i, value: taken ? window.S88Names.copyName(s, v) : v }, name: v, k: id, on: base === v }; }), { run: 'scene.rename', args: { i }, label: 'daw-rename', k: 'rename', ask: 'daw-name', value: said, max: 16 }] },
    { label: 'daw-length', rows: long.map(n => ({ run: 'section.bars', args: { k, bars: n, ...whole && { whole } }, label: 'count-bars', words: { count: n }, k: 'bars' + n, on: n === bars, off: false })) },
    sung && { label: 'voice-sing-as', rows: M.VOWELS.map(v => ({ run: 'section.vowel', args: { k, t: A.U.track, value: v === A.W.vowel(track) ? '' : v }, label: VOWELS[v.toLowerCase()] || '', on: v === now, off: false })) },
    '-',
    { label: 'daw-add', rows: [{ run: 'section.copy', args: { k }, label: 'daw-copy-to-vary' }, { run: 'section.ghost', args: { k }, label: 'daw-repeat-it' }, x.bars > 1 && { run: 'section.split', args: { k, at: half }, label: 'chords-split', k: 'split' }] },
    { label: 'daw-move', rows: [{ run: 'section.move', args: { k, to: k - 1 }, label: 'daw-move-earlier', k: 'earlier', off: !k }, { run: 'section.move', args: { k, to: k + 1 }, label: 'daw-move-later', k: 'later', off: k >= s.sections.length - 1 }] },
    '-', { run: 'go.place', args: { id: 'chords' }, label: 'daw-chords', k: 'chords' }, { run: 'section.transition', args: { k, mode: '' }, label: 'daw-transition', off: false },
    '-', { run: 'section.remove', args: { k }, label: 'app-delete', bad: true, off: s.sections.length < 2 },
  ];
});

// ======================================================================= a track. at: t; rooms: [{ id, name }], the pages its instrument has
add('track', at => {
  const s = S(), { t: n = 0 } = at, tr = s.tracks[n], one = { t: n };
  if (!tr) return [];
  const into = E.playsInto(s, n), own = into < 0, full = s.tracks.length >= A.maxTracks(), bench = window.S88Bench?.item(one);
  const stand = own && tr.mode !== 4 && tr.host?.id !== 'tabletop', alike = own && !!A.shelves?.alike && (tr.mode !== 4 || !!tr.clips?.length);
  /** @type {Given[]} */
  const kept = [
      !!tr.freeze && { run: 'track.unfreeze', args: one, label: 'print-thaw' }, (!tr.freeze || !!tr.freeze.stale) && { run: 'track.freeze', args: one, label: tr.freeze ? 'print-refreeze' : 'print-freeze', off: false }, '-',
      { run: 'bounce.run', args: one, label: 'bounce-run', off: false }, { run: 'page.bounce', args: one, label: 'bounce-options' }, !!tr.bounce && C.when('bounce.unbounce', one) && { run: 'bounce.unbounce', args: one, label: 'bounce-unbounce' }];
  const midi = { label: 'midi-to', choice: true, rows: of1('track.midi', one) };
  /** @type {Given[]} */
  const sound = [
    ...(at.rooms || []).map(r => ({ run: 'go.place', args: { id: r.id + '/in' }, name: r.name, k: r.id, off: false })),
    bench && { run: 'scope.open', args: one, name: bench.label, off: false },
    alike && { run: 'library.alike', args: { ...one, ...tr.mode === 4 ? { clip: 0 } : {} }, label: tr.mode === 3 ? 'alike-kits-like-this' : 'alike-sounds-like-this', off: false }, '-',
    midi, stand && { label: 'stand-in', choice: true, rows: of1('track.stand', one) }, { label: 'daw-microphone', choice: true, rows: of1('track.mic', one) }];
  return [
    ...own ? [
      { run: 'page.sounds', args: one, label: tr.mode === 3 ? 'daw-replace-kit' : 'daw-change-the-sound-item' },
      { label: 'tabs-sound', rows: sound },
      { run: 'page.lanes', args: one, label: 'daw-change-over-the-song' },
    ] : [{ run: 'page.sounds', args: { t: into }, label: 'midi-open', words: { name: nice(s.tracks[into]?.name || '') }, k: 'into' }, midi],
    '-', { run: 'track.duplicate', args: one, label: 'daw-duplicate', off: full }, { run: 'track.rename', args: one, label: 'daw-rename', ask: 'daw-name', value: nice(tr.name), max: 16 },
    { label: 'daw-move', rows: [{ run: 'track.move', args: { from: n, to: n - 1 }, label: 'daw-move-up', k: 'up', off: !n }, { run: 'track.move', args: { from: n, to: n + 1 }, label: 'daw-move-down', k: 'down', off: n >= s.tracks.length - 1 }] },
    own && { label: 'bounce-run', k: 'print', rows: kept },
    '-', { run: 'track.remove', args: one, label: 'app-delete', bad: true, off: s.tracks.length < 2 },
  ];
});
/** whose instrument a track of notes plays */
add('track.midi', ({ t: n = 0 }) => {
  const s = S(), O = window.S88Ops, into = E.playsInto(s, n), ice = (/** @type {number} */ k) => k !== into && !!s.tracks[k]?.freeze;
  const why = (/** @type {number} */ k) => E.whyNotInto(ice(k) ? O.applyAll(s, [O.set(['tracks', k, 'freeze'], undefined)]) : s, n, k); // (a frozen one is only a recording until it is unfrozen: it says so)
  return [{ run: 'track.playsInto', args: { t: n, value: 0 }, label: 'midi-own', on: into < 0, off: false }, '-',
    ...s.tracks.map((_, k) => k).filter(k => k !== n && !why(k)).map(k => ({ run: 'track.playsInto', args: { t: n, value: k + 1 }, name: nice(s.tracks[k]?.name || ''), on: into === k, off: ice(k) && t('print-frozen') })), '-',
    into >= 0 && { run: 'page.sounds', args: { t: into }, label: 'midi-open', words: { name: nice(s.tracks[into]?.name || '') }, k: 'into' }];
});
/** what a track stands at in the room (docs/ROOM.md) */
add('track.stand', ({ t: n = 0 }) => {
  const at = A.standOf(n), like = A.standLike(n), kinds = A.standKinds(), first = at ? kinds : [...kinds.filter(k => k.value === like), ...kinds.filter(k => k.value !== like)]; // (what is most like its sound is first)
  return [C.when('stand.all', {}) && { run: 'stand.all', label: 'stand-all' }, at && { run: 'page.sounds', args: { t: n }, label: 'stand-open' }, at && { run: 'stand.leave', args: { t: n }, label: 'stand-leave' }, '-',
    ...first.map(k => ({ run: 'stand.put', args: { t: n, kind: k.value }, name: k.label, on: at ? at.name === k.label : undefined }))];
});
add('track.mic', ({ t: n = 0 }) => { const own = S().tracks[n]?.mic; return [{ run: 'track.mic', args: { t: n, value: 'OFF' }, label: A.consoleNow() ? 'daw-the-console-s' : 'daw-none', on: !own, off: false }, '-',
  ...A.mics().map(m => ({ run: 'track.mic', args: { t: n, value: m.name }, name: nice(m.name), on: own?.name === m.name, off: false }))]; });

// ======================================================================= a clip. at: t, from and to in bars; i, which recording, or null for notes; cut, where Split cuts; drawn, whether it was drawn by hand
add('clip', at => {
  const { t: n = 0, i, from = 0, to = 0 } = at, notes = i == null, one = notes ? { t: n, at: from } : { t: n, k: i }, id = (/** @type {string} */ what, /** @type {string} */ rec) => notes ? 'cell.' + what : 'clip.' + rec;
  const loop = { from: Math.floor(from + 1e-6), to: Math.ceil(to - 1e-6) };
  return [
    { run: 'go.place', args: { id: 't' + n + '.notes' }, label: 'track-open-clip', k: 'open', off: false }, { run: 'transport.loopBars', args: loop, label: 'track-loop-clip' }, '-',
    { run: id('repeat', 'duplicate'), args: one, label: 'hands-double', k: 'double', off: false }, { run: id('split', 'split'), args: { ...one, at: at.cut ?? from }, label: 'hands-split', k: 'split', off: at.cut == null },
    { run: id('rename', 'set'), args: one, label: 'daw-rename', k: 'rename', ask: 'daw-name', value: at.name, off: false },
    notes && { label: 'daw-change', rows: [
      { run: 'go.place', args: { id: 'transforms' }, label: 'tx-title', k: 'transforms', off: false }, { run: 'cell.copyNotes', args: { k: at.k ?? 0, t: n }, label: 'daw-make-this-one-different', k: 'apart', off: false },
      at.drawn && { run: 'go.place', args: { id: 'lab:handwriting/in' }, label: 'sheet-open-drawing', k: 'drawing', off: false }] },
    { label: 'hands-copy', rows: [{ run: id('copy', 'copy'), args: one, label: 'hands-copy', k: 'copy', off: false }, { run: id('clear', 'remove'), args: one, label: 'hands-cut', k: 'cut', off: false }] },
    '-', { run: id('clear', 'remove'), args: one, label: 'app-delete', k: 'remove', bad: true, off: false },
  ];
});
/** several of them. at: list, [track, bar] of each; from, to */
add('clips', ({ list = [], from = 0, to = 0 }) => [{ run: 'transport.loopBars', args: { from: Math.floor(from + 1e-6), to: Math.ceil(to - 1e-6) }, label: 'track-loop-clip' }, '-',
  { run: 'cell.copyAll', args: { list }, label: 'hands-copy', k: 'copy', off: false }, { run: 'cell.clearAll', args: { list }, label: 'hands-cut', k: 'cut', off: false },
  { run: 'cell.moveAll', args: { list, by: to - from, copy: true }, label: 'hands-double', k: 'double', off: false }, '-', { run: 'cell.clearAll', args: { list }, label: 'app-delete', k: 'remove', bad: true, off: false }]);

// ======================================================================= the rows over the tracks. at: shown(id), over: [{ id, name, free: [[setting, name]] }], lanes, snaps: [[value, message]], snap
const ROWS = [['chords', 'rows-chords'], ['trans', 'rows-transitions'], ['feel', 'rows-feel'], ['tempo', 'rows-tempo'], ['video', 'rows-video']];
add('rows', at => {
  const lines = at.over || [];
  const over = (/** @type {typeof lines[number]} */ x) => ({ name: x.name, k: x.id, off: !x.free.length, choice: true, rows: x.free.map(([param, name]) => ({ run: 'auto.add', args: { module: x.id === 'master' ? 'master' : 'bus', ...x.id !== 'master' && { g: Number(x.id.slice(3)) }, param }, name, off: false })) });
  return [
    { label: 'rows-of-the-song', rows: ROWS.map(([id, label]) => ({ run: 'page.row', args: { id }, label, k: id, check: true, on: !!at.shown?.(String(id)) })) },
    lines.length > 1 && { label: 'rows-buses', choice: true, rows: lines.filter(x => x.id !== 'master').map(over) }, ...lines.filter(x => x.id === 'master').map(over),
    { run: 'auto.show', label: 'rows-all-automation', check: true, on: !!at.lanes }, '-',
    at.snaps && { label: 'notes-snap', rows: of1('snap', at) },
  ];
});
/** what clips keep to as they are dragged. at: snaps: [[value, message]], snap */
add('snap', at => (at.snaps || []).map(([value, label]) => ({ run: 'page.snap', args: { value }, label, k: label, on: value === at.snap })));

// ======================================================================= a control, and what moves it. at: place, its address; route, where one of those goes; typed, back, lay: what the control does itself; cc, its controller, or -1; line: { on }; more, rows of its own
/** the movers of a control, in their three groups @param {S88MoverTo} to @returns {Given[]} */
function movers(to) {
  const V = window.S88Movers;
  if (!V) return [];
  const own = V.LFOS.findIndex((_, i) => to.id.startsWith('LFO ' + (i + 1))), at = { track: to.t, ...to.pad >= 0 && { pad: to.pad } };
  /** @param {number} src @returns {Spec} */
  const mover = src => { const has = V.route(to, src), on = !!has; return { run: on ? 'mod.remove' : 'mod.wire', args: has ? { k: has.k } : V.wiring(to, src), at, name: V.name(src), k: 'src' + src, check: true, on, off: false }; };
  const some = (/** @type {number[]} */ list, /** @type {string} */ label) => { const rows = list.map(mover); return rows.length ? { label, rows, on: rows.some(r => r.on) } : null; };
  // (an LFO does not move its own speed or amount)
  return [some(V.LFOS.filter(src => own < 0 || V.lfo(src) !== own), 'moving-lfos'), some(V.ENVELOPES, 'moving-envelopes'), some(V.PLAYED, 'moving-played')];
}
add('control', at => {
  const { route, place, cc = -1, line } = at;
  return [
    at.typed && { part: 'typed', label: 'midi-knobs-type-a-value' }, at.back && { part: 'back', label: 'midi-knobs-put-it-back' }, at.lay && { part: 'lay', label: 'midi-knobs-lay-out-its-settings' }, ...(at.more || []), '-',
    ...route ? movers(route) : [], line && { run: line.on ? 'auto.show' : 'auto.add', label: 'midi-knobs-its-line', k: 'line', on: line.on, off: false }, '-',
    !!place && cc < 0 && { run: 'page.learn', args: { at: place }, label: 'midi-knobs-follow-a-controller' },
    !!place && cc >= 0 && { label: 'midi-knobs-midi', on: true, rows: [{ run: 'page.learn', args: { at: place }, label: 'midi-knobs-follow-another-controller' }, { run: 'midi.learn', args: { at: place, cc: -1 }, label: 'midi-knobs-stop-following', words: { index: cc } }] },
  ];
});

/** a menu as a script reads it @param {(S88MenuRow | '-')[]} rows @returns {Promise<S88MenuTold[]>} */
const told = rows => Promise.all(rows.filter(r => r !== '-').map(async r => ({ name: r.name, ...r.run && { command: r.run, args: r.args || {} }, ...r.on != null && { on: !!r.on }, ...r.off && { off: r.off }, ...r.rows && { rows: await told(await r.rows()) } })));
C.defs('ui', [{ id: 'view.menu', outside: 'it waits for the library', args: { name: 'str', at: 'obj?' }, label: 'WHAT IS IN A MENU', noIcon: 'it answers', writes: [], words: ['menu', 'rows'], tip: 'The rows of a menu of the page, and the command of each. With no such menu, the names of those there are',
  gen: () => ({ name: 'song' }), run: async (_c, a) => all.has(a.name) ? { menu: a.name, rows: await told(of(a.name, a.at)) } : { menus: [...all.keys()] } }]);
window.S88Menus = { add, of, run, names: () => [...all.keys()], scales };
})();
