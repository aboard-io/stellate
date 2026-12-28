// STELLATE 88 core: FILES, the songs, the disk and the presets (docs/STELLATE88.md 12 and 23) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const P = window.S88PNG;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const Doc = window.S88Doc;
const clamp = Host.clamp;
const A = window.S88App;
// the tabs, by U.files.tab (0, the old NEW SONG tab, is the disk box too: its first disk is the empty song)
/** @type {(FilesTab | null)[]} */
const TABS = [null, { label: S88L10n.t('ui-files-disk-box-label'), icon: 'open', tip: S88L10n.t('ui-files-start-a-song-open-one-you-tip') }, { label: S88L10n.t('ui-files-presets-label'), icon: 'star', tip: S88L10n.t('ui-files-browse-and-load-presets-tip') }, { label: S88L10n.t('ui-files-init-label'), icon: 'init', tip: S88L10n.t('ui-files-init-any-part-of-the-song-tip') }];
// a tab, by its number (when says it is one)
const tabOf = () => U.files.tab === 2 || U.files.tab === 3 ? U.files.tab : 1;
// the kinds of preset: [key, name, icon]
/** @type {[string, string, string][]} */
const KINDS = [['patches', 'SOUNDS', 'pSound'], ['kits', 'KITS', 'mDRUMS'], ['fx', 'EFFECTS', 'pMix'], ['inserts', 'INSERTS', 'link'], ['mangles', 'MANGLES', 'pMangle'], ['grooves', 'GROOVES', 'pPattern'], ['library', 'LIBRARY', 'pPattern'], ['voices', 'VOICES', 'oVOICE']];
/** @type {Record<string, string | null>} */
const FOR = { patches: null, kits: 'kit', fx: 'fx', inserts: 'insert', mangles: 'mangles', grooves: 'grooves', library: 'library', voices: 'voice' };
/** @type {Map<string, HTMLImageElement>} */
const images = new Map();
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// a demo's facts for its disk (its genre, read from the song once; the index has its tempo)
/** @type {Map<string | undefined, DiskFacts>} */
const demoFacts = new Map();
/** @param {DiskItem} it @returns {DiskFacts} */
function factsOf(it) {
  if (it.kind !== 'demo') return { bpm: 120 };
  if (!demoFacts.has(it.file)) { demoFacts.set(it.file, { bpm: it.bpm }); L.fetchJSON('songs/' + it.file).then(v => { const j = /** @type {RawSong | null} */ (v); if (j) { const g = j.band && ((j.band.moreLike && j.band.moreLike.to) || j.band.genre) || ''; demoFacts.set(it.file, { bpm: j.bpm || it.bpm, genre: g, family: g ? P.familyOf(g, M) : '' }); } }, () => {}); }
  return /** @type {DiskFacts} */ (demoFacts.get(it.file));
}
// every preset of a kind, the factory's and yours
const allOf = (/** @type {string} */ kind) => /** @type {PresetRec[]} */ (kind === 'library' ? A.patternLibrary() : L.loadPresets(kind) || []).map(p => window.S88Drawers.also(p, { src: 'ROM' })).concat((L.user[kind] || []).map(u => { try { return Object.assign({ src: 'USER', cat: 'USER' }, typeof u.json === 'string' ? JSON.parse(u.json) : u.json, { name: u.name }); } catch (e) { return null; } }).filter(Boolean));
const catOf = (/** @type {PresetRec} */ p) => (/^(Drums|Grooves|Mangles|Operators)$/.test(p.cat || '') && p.group) || p.cat || (p.mode != null ? D.MODE_NAME(p.mode) : p.modes ? p.modes.map(D.MODE_NAME).join('/') : 'OTHER');
// (the search: part of a name, a genre's or its family's; THE LIBRARY's patterns are found by any genre that plays them)
const found = (/** @type {PresetRec} */ p, /** @type {string} */ q) => !q || [p.name, p.genre, p.family].concat(/** @type {string[]} */ (p.genres || [])).concat(/** @type {any} */ (p).group, /** @type {any} */ (p).was || []).some(x => typeof x === 'string' && x.toUpperCase().includes(q));
// (THE LIBRARY's feel: STRAIGHT, SWUNG, IN 3, or its tempo, SLOW, MID, FAST)
const feels = (/** @type {PresetRec} */ p, /** @type {string} */ f) => !f || f === 'ALL' || p.feel === f || p.tempo === f;
const shownPresets = () => { const all = allOf(U.files.kind), q = U.files.q || '', f = U.files.kind === 'library' ? U.files.feel : 'ALL'; return all.filter(p => (U.files.cat === 'ALL' || catOf(p) === U.files.cat) && found(p, q) && feels(p, f)); };
// the disks, in their order: the empty song, yours (as the disk box lists them), the demos (the INIT template is the
// empty song's disk already), then the extras: a song that needs what is not in the machine until it is put in (THE GM
// CARD's, 9 MB fetched then), listed apart and asked about before it opens
const diskItems = () => /** @type {DiskItem[]} */ ([{ kind: 'new', name: 'EMPTY SONG', sub: 'NEW' }])
  .concat((U.files.songs || []).map(/** @returns {DiskItem} */ s => ({ kind: 'saved', name: s.name, png: s.png, sub: s.modified ? new Date(s.modified).toISOString().slice(0, 10) : 'SAVED' })))
  .concat(songsListed().map(/** @returns {DiskItem} */ t => Object.assign({ kind: /** @type {'demo'} */ ('demo'), name: t.name, file: t.file, bpm: t.bpm, sub: t.needs ? 'NEEDS ' + t.needs : 'DEMO' }, t.needs ? { needs: String(t.needs) } : {})));
/** the songs the machine comes with, as the lists show them: the demos, then the extras (the INIT template left out) */
const songsListed = () => { const all = L.loadSongIndex().filter(t => t.kind !== 'template'); return all.filter(t => !t.needs).concat(all.filter(t => !!t.needs)); };
/** what a song the machine comes with needs that may not be in (THE GM CARD), or '' @param {string | undefined} file */
const needsOf = file => { const t = L.loadSongIndex().find(x => x.file === file); return t && t.needs && !(String(t.needs) === 'THE GM CARD' && M.cardIn && M.cardIn('GM')) ? String(t.needs) : ''; };
/** @returns {FilesInit[]} */
const INITS = () => {
  const s = M.song, t = U.track, tr = A.tr(), T = ['tracks', t];
  return [
    [S88L10n.t('ui-files-song-label'), 'newdoc', S88L10n.t('ui-files-everything-an-empty-song-tip'), () => { A.setSong(bare()); }],
    [S88L10n.t('ui-files-track-label'), 'mPOLY', S88L10n.t('ui-files-this-track-an-init-sound-one-tip'), () => { const n = A.INIT.track(t); n.name = tr.name; n.midiCh = tr.midiCh; return (s.sections || []).map((x, k) => Array.isArray(x.pc) && x.pc[t] > 0 ? O.set(['sections', k, 'pc', t], -1) : null).filter(Boolean) // (its programs go: no section changes to one)
      .concat(s.scenes.map((sc, k) => sc.pats && sc.pats[t] > 0 ? O.set(['scenes', k, 'pats', t], 0) : null).filter(Boolean), [O.set(T, n)]); }],
    [S88L10n.t('ui-files-pattern-label'), 'pPattern', S88L10n.t('ui-files-this-pattern-no-notes-the-lane-tip'), () => window.S88Edits.clearPattern(s, t, tr.cur || 0)],
    [S88L10n.t('ui-files-all-patterns-label'), 'pPattern', S88L10n.t('ui-files-every-pattern-of-this-track-one-tip'), () => s.scenes.map((sc, k) => sc.pats && sc.pats[t] > 0 ? O.set(['scenes', k, 'pats', t], 0) : null).filter(Boolean).concat([O.set(T.concat('cur'), 0), O.set(T.concat('patterns'), [A.INIT.pattern('A', 16)])])],
    [S88L10n.t('ui-files-sound-label'), 'pSound', S88L10n.t('ui-files-this-track-s-sound-or-the-tip'), () => tr.mode === 3 ? [O.set(T.concat('kit', U.pad), Object.assign(A.INIT.patch(), { name: 'PAD ' + (U.pad + 1), note: 36 + U.pad }))] : [O.set(T.concat('patch'), A.INIT.patch())]],
    [S88L10n.t('ui-files-kit-label'), 'mDRUMS', S88L10n.t('ui-files-eight-plain-pads-tip'), () => [O.set(T.concat('kit'), A.INIT.kit())]],
    [S88L10n.t('ui-files-operator-label'), 'oOSC', S88L10n.t('ui-files-one-operator-of-the-sound-tip'), () => { const pt = A.patch(); const path = tr.mode === 3 ? T.concat('kit', U.pad) : T.concat('patch'); return pt && pt.ops[U.op] ? [O.set(path.concat('ops', U.op), D.initOp())] : []; }],
    [S88L10n.t('ui-files-effects-label'), 'pMix', S88L10n.t('ui-files-every-send-effect-off-tip'), () => [O.set(['fx'], (s.fx || []).map(() => A.INIT.fx()))]],
    [S88L10n.t('ui-files-insert-label'), 'link', S88L10n.t('ui-files-this-track-s-inserts-off-tip'), () => A.insertOps(t, () => [])],
    [S88L10n.t('ui-files-mangles-label'), 'pMangle', S88L10n.t('ui-files-no-mangles-on-this-track-tip'), () => [O.set(T.concat('mangles'), [])]],
    [S88L10n.t('ui-files-arrangement-label'), 'pSong', S88L10n.t('ui-files-the-song-one-section-the-first-tip'), () => [O.set(['sections'], [{ scene: s.scenes[0].id, bars: 8 }])]],
    [S88L10n.t('ui-files-scenes-label'), 'scene', S88L10n.t('ui-files-one-scene-what-the-tracks-play-tip'), () => [O.set(['sections'], [{ scene: 's1', bars: 8 }]), O.set([S88L10n.t('ui-files-cur-scene-label')], 0), O.set(['scenes'], [{ id: 's1', name: 'LOOP', color: 't0', pats: s.tracks.map(t => t.cur) }])]],
    [S88L10n.t('ui-files-mix-label'), 'pMix', S88L10n.t('ui-files-every-level-80-centred-no-sends-tip'), () => s.tracks.flatMap((q, i) => [O.set(['tracks', i, 'level'], 80), O.set(['tracks', i, 'pan'], 0), O.set(['tracks', i, 'sends'], (q.sends || [0, 0, 0]).map(() => 0))])],
    [S88L10n.t('ui-files-tables-label'), 'pTable', S88L10n.t('ui-files-no-drawn-wavetables-tip'), () => [O.set(['tables'], [])]],
  ];
};
const replace = (/** @type {string} */ label) => ({ title: S88L10n.t('ui-files-new-song-title'), text: (/** @type {CommandCtx} */ c) => S88L10n.t('ui-files-replace-name-with-label-save-first-text', { name: String(c.s.name), label: String(label) }), ok: S88L10n.t('ui-files-replace-ok') });
/** an empty song: no chords either. Pitched tracks move with them, so a sequence that nobody wrote would move every note from its second chord on */
const bare = () => { const s = window.S88Ops.clone(A.INIT.song()); s.progs = [{ id: 'p1', name: 'CHORDS', chords: [] }]; s.prog = { text: '', bars: 2 }; return s; };
C.defs('files', [
  { id: 'song.put', args: { value: 'obj' }, copyKeys: 'lLt', icon: 'open', gen: () => ({ value: { name: 'MINE', tracks: [{ name: 'BASS' }] } }),
    whyNot: (c, a) => { try { window.S88SongSpl.build(a.value); return ''; } catch (e) { return /** @type {Error} */ (e).message; } },
    when: (c, a) => { if (!a.value) return true; try { window.S88SongSpl.build(a.value); return true; } catch (e) { return false; } },
    run: (c, a) => A.setSong(window.S88SongSpl.build(a.value)) },
  { id: 'song.init', words: ['new song', 'clear', 'start over', 'blank'], args: {}, copyKeys: 'lLt', icon: 'newdoc', confirm: replace(S88L10n.t('ui-files-an-empty-song-label')), gen: () => ({}), run: () => { A.setSong(bare()); Host.say(S88L10n.t('ui-files-new-song-name-notice', { name: String(M.song.name) })); } },
  { id: 'disk.open', args: { file: 'str?', kind: 'str', name: 'str' }, copyKeys: 'l', icon: 'open', tip: (c, a) => S88L10n.t('command-disk-open-tip', { name: String(a.name) }), when: (c, a) => !!a.name,
    confirm: { title: (c, a) => S88L10n.t('ui-files-open-name-title', { name: String(a.name) }), text: (c, a) => S88L10n.t('ui-files-value-replace-name-with-name2-save-text', { value: String(a.kind === 'demo' && needsOf(a.file) ? a.name + ' needs ' + needsOf(a.file) + ': opening it puts the card in, 9 MB fetched now. ' : ''), name: String(c.s.name), name2: String(a.name) }), ok: S88L10n.t('ui-files-open-ok') },
    gen: (c, r) => { const it = diskItems().filter(d => d.kind !== 'new'); const x = it[rnd(r, it.length)]; return x ? { kind: x.kind, name: x.name, file: x.file } : null; },
    run: async (c, a) => {
      if (a.kind === 'demo') { const j = await L.fetchJSON('songs/' + a.file); if (!j) return Host.say(S88L10n.t('ui-files-couldn-t-load-name-notice', { name: String(a.name) })); if (!A.setSong(j)) return false; }
      else { const b = await L.api('loadSong', a.name).catch(() => null); if (!b) return Host.say(S88L10n.t('ui-files-couldn-t-read-name-notice', { name: String(a.name) })); const s = await L.songFromPNG(P.fromB64(b)); if (!s) return Host.say(S88L10n.t('ui-files-name-has-no-song-in-it-notice', { name: String(a.name) })); if (!A.setSong(s, null, { label: S88L10n.t('ui-files-open-label') })) return false; }
      Host.say(S88L10n.t('ui-files-opened-name-notice', { name: String(M.song.name) }));
    } },
  { id: 'preset.delete', args: { kind: 'str', name: 'str' }, copyKeys: 'l', icon: 'trash', tip: (c, a) => S88L10n.t('command-preset-delete-tip', { name: String(a.name) }), when: (c, a) => !!a.name, needs: () => KINDS.some(([k]) => (L.user[k] || []).length) ? null : ['sound.keep', { value: 'MINE' }], confirm: { title: S88L10n.t('ui-files-delete-preset-title'), text: (c, a) => S88L10n.t('ui-files-delete-name-text', { name: String(a.name) }), ok: S88L10n.t('ui-files-delete-ok') },
    gen: (c, r) => { const all = KINDS.flatMap(([k]) => (L.user[k] || []).map(u => ({ kind: k, name: u.name }))); return all.length ? all[rnd(r, all.length)] : null; }, run: (c, a) => L.api('deletePreset', a.kind, a.name).then(() => L.refreshUser(a.kind)) },
  { id: 'init.part', args: { i: 'int' }, label: (c, a) => S88L10n.t('command-init-part-label', { value: String(((INITS()[a.i] || [])[0] || '')) }), icon: (c, a) => (INITS()[a.i] || [])[1] || 'init', tip: (c, a) => (INITS()[a.i] || [])[2] || '', when: (c, a) => !!INITS()[a.i],
    confirm: { title: (c, a) => S88L10n.t('ui-files-init-value-title', { value: String(INITS()[a.i][0]) }), text: (c, a) => INITS()[a.i][2] + '.', ok: S88L10n.t('ui-files-init-ok') }, gen: (c, r) => ({ i: rnd(r, 14) }),
    run: (c, a) => { const [label, , , act] = INITS()[a.i]; const ops = act(); Host.say(S88L10n.t('ui-files-init-label-notice', { label: String(label) })); return ops; } },
  { id: 'disk.delete', args: { name: 'str' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => !!a.name, confirm: { title: (c, a) => S88L10n.t('ui-files-delete-name-title', { name: String(a.name) }), text: (c, a) => S88L10n.t('ui-files-delete-the-saved-song-name-text', { name: String(a.name) }), ok: S88L10n.t('ui-files-delete-ok') },
    gen: (c, r) => { const it = (U.files.songs || []); const x = it[rnd(r, it.length)]; return x ? { name: x.name } : null; }, run: (c, a) => L.api('deleteSong', a.name).then(A.filesRefresh) },
]);
// the shelves: a group a run of rows (the empty song and yours, then the demos), its name on its first shelf
/** @param {DiskItem[]} items @param {number} cols */
function shelves(items, cols) {
  /** @type {[string, DiskItem[]][]} */
  const groups = [['YOUR SONGS', items.filter(d => d.kind !== 'demo')], ['DEMOS', items.filter(d => d.kind === 'demo' && !d.needs)], ['EXTRAS', items.filter(d => d.kind === 'demo' && !!d.needs)]];
  /** @type {{ name: string, items: DiskItem[] }[]} */
  const rows = [];
  groups.forEach(([name, list]) => { for (let i = 0; i < list.length; i += cols) rows.push({ name: i ? '' : name, items: list.slice(i, i + cols) }); });
  return rows;
}
const loadArgs = (/** @type {string} */ kind, /** @type {{ name: string }} */ p) => Object.assign({ for: FOR[kind] || (A.drum() ? 'pad' : 'patch'), name: p.name }, kind === 'patches' && A.drum() ? { pad: U.pad } : {});
function load(/** @type {string} */ kind, /** @type {{ name: string }} */ p) { C.exec('preset.load', loadArgs(kind, p)); }
// what the page's drawing reads
// the songs on the disk, asked again (A.filesDirty: a save since)
A.filesRefresh = () => { const F = U.files; if (F.loading) return; F.loading = true; L.api('listSongs').then(l => { F.songs = Array.isArray(l) ? l.map((/** @type {SongEntry} */ x) => ({ name: x.name, modified: x.modified, png: x.png })) : []; F.loading = false; A.filesDirty = false; }, () => { F.songs = []; F.loading = false; }); };

A.filesParts = { TABS, tabOf, KINDS, images, rnd, factsOf, allOf, catOf, shownPresets, diskItems, songsListed, INITS, shelves, loadArgs, load };
})();
