// STELLATE 88 core: FILES, the songs, the disk and the presets (docs/STELLATE88.md 12 and 23) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host, { t } = window.S88L10n;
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
const TABS = [null, { label: 'DISK BOX', icon: 'open', tip: 'Start a song, open one you saved or a demo' }, { label: 'PRESETS', icon: 'star', tip: 'Browse and load presets' }, { label: 'INIT', icon: 'init', tip: 'Init any part of the song' }];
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
  if (!demoFacts.has(it.file)) { demoFacts.set(it.file, { bpm: it.bpm }); L.fetchJSON('songs/' + it.file).then(v => { const j = /** @type {RawSong | null} */ (v); if (j) { const g = j.band && ((j.band.moreLike && j.band.moreLike.to) || j.band.genre) || ''; demoFacts.set(it.file, { bpm: j.bpm || it.bpm || 120, genre: g, family: g ? P.familyOf(g, M) : '' }); } }, () => {}); }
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
    ['SONG', 'newdoc', 'Everything: an empty song', () => { A.setSong(bare(), null, { label: 'NEW SONG' }); }],
    ['TRACK', 'mPOLY', 'This track: an INIT sound, one empty pattern, no mangles', () => { const n = A.INIT.track(t); n.name = tr.name; n.midiCh = tr.midiCh; return (s.sections || []).flatMap((x, k) => [Array.isArray(x.pc) && x.pc[t] > 0 ? O.set(['sections', k, 'pc', t], -1) : null, Array.isArray(x.vowel) && x.vowel[t] ? O.set(['sections', k, 'vowel', t], '') : null]).filter(Boolean) // (its programs and section vowels go)
      .concat(s.scenes.map((sc, k) => sc.pats && sc.pats[t] > 0 ? O.set(['scenes', k, 'pats', t], 0) : null).filter(Boolean), [O.replaceSound(T, n)]); }],
    ['PATTERN', 'pPattern', 'This pattern: no notes, the lane cleared', () => window.S88Edits.clearPattern(s, t, tr.cur || 0)],
    ['ALL PATTERNS', 'pPattern', 'Every pattern of this track: one empty pattern', () => s.scenes.map((sc, k) => sc.pats && sc.pats[t] > 0 ? O.set(['scenes', k, 'pats', t], 0) : null).filter(Boolean).concat([O.set(T.concat('cur'), 0), O.set(T.concat('patterns'), [A.INIT.pattern('A', 16)])])],
    ['SOUND', 'pSound', 'This track\'s sound (or the selected pad)', () => tr.mode === 3 ? [O.replaceSound(T.concat('kit', U.pad), Object.assign(A.INIT.patch(), { name: 'PAD ' + (U.pad + 1), note: 36 + U.pad }))] : [O.replaceSound(T.concat('patch'), A.INIT.patch()), ...(tr.host ? [O.set(T.concat('host'), null)] : [])]],
    ['KIT', 'mDRUMS', 'Eight plain pads', () => [O.replaceSound(T.concat('kit'), A.INIT.kit())]],
    ['OPERATOR', 'oOSC', 'One operator of the sound', () => { const pt = A.patch(); const path = tr.mode === 3 ? T.concat('kit', U.pad) : T.concat('patch'); return pt?.ops?.[U.op] ? [O.set(path.concat('ops', U.op), D.initOp())] : []; }],
    ['BUSES', 'pMix', 'No buses: every track plays into the master', () => (s.buses || []).length ? A.busesWent(s, [], () => -1) : []],
    ['INSERT', 'link', 'This track\'s inserts off', () => A.insertOps(t, () => [])],
    ['MANGLES', 'pMangle', 'No mangles on this track', () => [O.set(T.concat('mangles'), [])]],
    ['ARRANGEMENT', 'pSong', 'The song one section: the first scene, eight bars', () => [O.set(['sections'], [{ scene: s.scenes[0].id, bars: 8 }])]],
    ['SCENES', 'scene', 'One scene (what the tracks play now), the song one section of it', () => [O.set(['sections'], [{ scene: 's1', bars: 8 }]), O.set(['curScene'], 0), O.set(['scenes'], [{ id: 's1', name: 'LOOP', color: 't0', pats: s.tracks.map(t => t.cur) }])]],
    ['MIX', 'pMix', 'Every level 80, centred, no sends', () => s.tracks.flatMap((q, i) => [O.set(['tracks', i, 'level'], 80), O.set(['tracks', i, 'pan'], 0), O.set(['tracks', i, 'sends'], (q.sends || [0, 0, 0]).map(() => 0))])],
    ['Wave cubes', 'pTable', 'No drawn wave cubes', () => [O.set(['tables'], [])]],
  ];
};
const replace = (/** @type {string} */ label) => ({ title: 'NEW SONG', text: (/** @type {CommandCtx} */ c) => 'Replace ' + c.s.name + ' with ' + label + '? Save first if you want to keep it.', ok: 'REPLACE' });
/** an empty song: no chords either. Pitched tracks move with them, so a sequence that nobody wrote would move every note from its second chord on */
const bare = () => { const s = window.S88Ops.clone(A.INIT.song()); s.progs = [{ id: 'p1', name: 'CHORDS', chords: [] }]; s.prog = { text: '', bars: 2 }; return s; };
C.defs('files', [
  { id: 'song.put', args: { value: 'obj' }, label: 'PUT SONG', short: 'PUT SONG', icon: 'open', tip: 'The whole song from a script: its tempo, tracks, scenes and sounds (os/doc/song-spl.js)', gen: () => ({ value: { name: 'MINE', tracks: [{ name: 'BASS' }] } }),
    whyNot: (c, a) => { try { window.S88SongSpl.build(a.value); return ''; } catch (e) { return /** @type {Error} */ (e).message; } },
    when: (c, a) => { if (!a.value) return true; try { window.S88SongSpl.build(a.value); return true; } catch (e) { return false; } },
    run: (_c, a) => {
      const song = window.S88SongSpl.build(a.value);
      return A.setSong(song);
    } },
  { id: 'song.init', words: ['new song', 'clear', 'start over', 'blank'], args: {}, label: 'EMPTY SONG', short: 'EMPTY SONG', icon: 'newdoc', tip: 'Start an empty song at 120 BPM', confirm: replace('an empty song'), gen: () => ({}), run: () => { A.setSong(bare(), null, { label: 'NEW SONG' }); Host.say('New song: ' + M.song.name); } },
  { id: 'song.save', outside: 'it keeps something on this computer', args: { as: 'bool?', name: 'str?' }, words: ['keep', 'save as'], label: (_c, a) => a.as || a.name ? 'SAVE SONG AS' : 'SAVE SONG', icon: 'save', tip: 'Keep the song with your songs, in its own entry. With as, or another name, in a new one',
    when: () => M.refusedSong === undefined, whyNot: 'This song could not be read. Choose Save original in Songs', gen: () => ({}),
    run: async (c, a) => {
      const name = (a.name || '').trim();
      if (name && name !== c.s.name) C.exec('song.name', { value: name });
      try { return await L.saveSong({ as: !!(a.as || name) }); }
      catch (e) { Host.say(t('files-it-couldn-t-be-saved', { error: e instanceof Error ? e.message : String(e) })); return false; }
    } },
  { id: 'song.versions', writes: [], args: {}, words: ['earlier', 'history', 'backup', 'recover'], label: 'EARLIER VERSIONS', icon: 'open', tip: 'The songs as they were earlier, which are kept by themselves, the newest first', when: () => !!window.S88KeptSong, whyNot: 'No earlier versions are kept here', gen: () => ({}),
    run: async () => ({ versions: (await window.S88KeptSong.getSnapshots()).map(x => ({ ts: x.ts, name: x.name, id: x.song.id })) }) },
  { id: 'song.restore', args: { ts: 'num' }, label: 'OPEN AN EARLIER VERSION', noIcon: 'one of a list', tip: 'Open the song as it was at a time that song.versions gives. Undo brings back the one that was open', when: () => !!window.S88KeptSong, whyNot: 'No earlier versions are kept here', gen: () => null, walk: 'a version kept earlier',
    run: async (_c, a) => {
      const was = (await window.S88KeptSong.getSnapshots()).find(x => x.ts === a.ts);
      if (!was) { Host.say('There is no version from that time'); return false; }
      return A.setSong(was.song, L.entryOf(was.song.id || '')?.name, { label: 'OPEN' });
    } },
  { id: 'song.link', outside: 'it waits for a song to be made', args: {}, words: ['share', 'url', 'address'], label: 'LINK TO THE SONG', icon: 'link', tip: 'The song as a web address. Opening it opens the song',
    when: () => !!(window.S88SongPack || window.S88Rooms), whyNot: 'Nothing here can pack a song into an address', gen: () => ({}),
    run: async () => {
      if (!window.S88SongPack) await window.S88Rooms?.need('song-pack.js');
      let url = '';
      try { ({ url } = await window.S88SongPack.encodeSongUrl(L.linkSong(Doc.own()))); }
      catch (e) { Host.say(t('files-this-song-won-t-go-in', { error: e instanceof Error ? e.message : String(e) })); return false; }
      if (url.length <= 60000) return url;
      Host.say(L.hasMappedSamples(M.song) ? t('files-link-no-sampler') : t('files-this-song-is-too-long-for'));
      return false;
    } },
  { id: 'disk.open', whyNot: 'Name a project', outside: 'it reads a file', args: { file: 'str?', kind: 'str', name: 'str' }, label: 'OPEN A DISK', icon: 'open', tip: (c, a) => 'Open ' + a.name, when: (c, a) => !!a.name,
    confirm: { title: (c, a) => 'OPEN ' + a.name, text: (c, a) => (a.kind === 'demo' && needsOf(a.file) ? a.name + ' needs ' + needsOf(a.file) + ': opening it puts the card in, 9 MB fetched now. ' : '') + 'Replace ' + c.s.name + ' with ' + a.name + '? Save first if you want to keep it.', ok: 'OPEN' },
    gen: (c, r) => { const it = diskItems().filter(d => d.kind !== 'new'); const x = it[rnd(r, it.length)]; return x ? { kind: x.kind, name: x.name, file: x.file } : null; },
    run: async (c, a) => {
      if (a.kind === 'demo') { const j = await L.fetchJSON('songs/' + a.file); if (!j) return Host.say("Couldn't load " + a.name); if (!A.setSong(j, null, { label: 'OPEN' })) return false; }
      else {
        const b = await L.api('loadSong', a.name).catch(() => null);
        if (!b) return Host.say("Couldn't read " + a.name);
        try {
          const s = await L.songFromPNG(P.fromB64(b));
          if (!s) return Host.say(a.name + ' has no song in it');
          if (!A.setSong(s, null, { label: 'OPEN' })) return false;
        } catch (e) {
          Host.say(e instanceof Error ? e.message : String(e));
          return false;
        }
      }
      Host.say('Opened ' + M.song.name);
    } },
  { id: 'preset.remove', outside: 'the preset is thrown away from where it was kept', whyNot: 'Name a preset', args: { kind: 'str', name: 'str' }, label: 'DELETE A PRESET', icon: 'trash', tip: (c, a) => 'Delete your preset' + (a.name ? ' ' + a.name : ''), when: (c, a) => !!a.name, needs: () => KINDS.some(([k]) => (L.user[k] || []).length) ? null : ['sound.keep', { value: 'MINE' }], confirm: { title: 'DELETE PRESET', text: (c, a) => 'Delete ' + a.name + '?', ok: 'DELETE' },
    gen: (c, r) => { const all = KINDS.flatMap(([k]) => (L.user[k] || []).map(u => ({ kind: k, name: u.name }))); return all.length ? all[rnd(r, all.length)] : null; }, run: (c, a) => L.api('deletePreset', a.kind, a.name).then(() => L.refreshUser(a.kind)) },
  { id: 'init.part', whyNot: 'There is no such part to reset', args: { i: 'int' }, label: (c, a) => 'INIT ' + ((INITS()[a.i] || [])[0] || ''), icon: (c, a) => (INITS()[a.i] || [])[1] || 'init', tip: (c, a) => (INITS()[a.i] || [])[2] || '', when: (c, a) => !!INITS()[a.i],
    confirm: { title: (c, a) => 'INIT ' + (INITS()[a.i] || ['A PART'])[0], text: (c, a) => { const x = (INITS()[a.i] || [])[2] || 'This part'; return 'It becomes this. ' + x + '. What is there now goes, and UNDO brings it back'; }, ok: 'INIT' }, gen: (c, r) => ({ i: rnd(r, 14) }),
    run: (c, a) => { const [label, , , act] = INITS()[a.i]; const ops = act(); Host.say('Init ' + label); return ops; } },
  { id: 'disk.remove', whyNot: 'Name a project', args: { name: 'str' }, label: 'THROW A DISK AWAY', icon: 'trash', tip: 'Throw this disk away', when: (c, a) => !!a.name, confirm: { title: (c, a) => 'DELETE ' + a.name, text: (c, a) => 'Delete the saved song ' + a.name + '?', ok: 'DELETE' },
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
