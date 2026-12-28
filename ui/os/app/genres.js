// STELLATE 88 core: COMPOSE's genre list and its commands (docs/STELLATE88.md 34) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const Doc = window.S88Doc;
const A = window.S88App;
const { bandApi, clamp, ROLES, FAM_COL, AMOUNTS, recCache, bandOf, aboutOf, select, amount, LENGTHS, bandMembers, bandLength, buildOpts, lastStep, COLS, yearOf, yearText, era, shownOf, names, line, tell, smartMixBuilt, serial, mixIn, undo, pickArgs } = A.bandParts;
// ======================================================================= the genres: from the band, or ui/genres.json
// (the list's state: one object, so the page's drawing and the core's commands share it)
/** @type {GenreList} */
const GS = { G0: null, famList: [], famIdx: {}, byName: new Map(), fileGenres: null };
const Drawers = window.S88Drawers; // (what a list shows of a genre is at hand. The rest of it, some 3 KB, is unpacked when it is asked for)
Drawers.labels('genres').then((/** @type {GenreRow[]} */ a) => { if (a.length) { GS.fileGenres = a; GS.G0 = null; } }).catch(() => {});
/** what each seat plays, as the band casts it: found out when it is asked for, once */
const cast = /** @type {PropertyDescriptor & ThisType<GenreRow>} */ ({ configurable: true, enumerable: true, set(value) { Object.defineProperty(this, 'sounds', { value, configurable: true, enumerable: true, writable: true }); },
  get() {
    const band = bandApi(), g = /** @type {BandGenre} */ (band.genre(this.name)), sounds = (band.castOf?.(g)?.sounds || g.sounds || []).slice();
    if (!Object.keys(g.drums || {}).length) sounds[0] = '';
    if (band.chantKind?.(this.name) === 'plain') sounds[1] = '';
    this.sounds = sounds; return sounds;
  } });
/** @returns {GenreRow[]} */
function genres() {
  const band = bandApi();
  /** @type {GenreRow[]} */
  let list = !band.stub ? band.genres() : (GS.fileGenres || band.genres());
  if (!list.length && GS.fileGenres) list = GS.fileGenres;
  if (GS.G0 && GS.G0.src === list && GS.G0.n === list.length && GS.G0.f === GS.fileGenres) return GS.G0.list;
  const file = new Map((GS.fileGenres || []).map(g => [String(g.name).toUpperCase(), g]));
  const out = list.map(g => {
    const f = /** @type {Partial<GenreRow>} */ (file.get(String(g.name).toUpperCase()) || {});
    /** @type {GenreRow} */
    const rec = Object.assign(Drawers.also(f, {}), g);
    rec.family = String(rec.tradition || g.family || f.family || g.plan || 'OTHER').toUpperCase();
    rec.name = String(g.name).toUpperCase();
    rec.parent = rec.tradition ? null : f.parent || g.parent || null;
    rec.mode = g.mode || f.mode;
    if (!band.stub && band.castOf) {
      rec.scale = band.scaleOfGenre?.(rec.name) || '';
      rec.melody = band.SCALE_NAME?.[/** @type {string} */ (g.subj)] || band.scaleLabel?.(/** @type {string} */ (g.subj)) || '';
      Object.defineProperty(rec, 'sounds', cast);
    }
    return rec;
  });
  for (const s of band.studies || []) {
    if (out.some(g => g.name === s.name)) continue;
    const meta = Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(s)).filter(([k]) => k !== 'parts' && k !== 'melody'));
    const related = out.find(g => g.name === s.related);
    if (related) (related.references ||= []).push(s.name);
    // (whose hands play it is in its notes, looked at when one asks)
    out.push(/** @type {GenreRow} */ (/** @type {any} */ (Object.assign(Object.defineProperties({ get hands() { return Object.values(s.parts).some(p => p.notes.some(n => n[3] === 1)); } }, meta), { study: true, scale: band.SCALE_NAME?.[s.mode], sounds: ['', '', '', s.instrument],
      tags: [s.title, s.author, s.related || '', 'REPERTOIRE', 'SCORE'], swing: 0 }))));
  }
  GS.famList = [...new Set(out.map(g => g.family))].sort(); GS.famIdx = {}; GS.famList.forEach((f, i) => { GS.famIdx[f] = i; });
  GS.byName = new Map(out.map(g => [g.name, g])); recCache.clear();
  GS.G0 = { src: list, n: list.length, list: out, f: GS.fileGenres };
  return out;
}
/** @type {(name: string) => GenreRow | null} */
const genreRec = name => {
  const had = recCache.get(name); if (had) return had;
  const band = bandApi(); /** @type {GenreRow | null} */ let r = null;
  if (!band.stub) { try { r = band.genre(name); } catch (e) { r = null; } }
  if (!r || !GS.G0) genres();
  const references = GS.byName.get(name)?.references;
  if (r && references) r = { ...r, references };
  r = r || GS.byName.get(name) || null; if (r) { recCache.set(name, r); if (recCache.size > 32) recCache.delete(/** @type {string} */ (recCache.keys().next().value)); } return r;
};
/** a piece to study, and no genre @param {string} name */
const isStudy = name => { genres(); return !!GS.byName.get(name)?.study; };
const famCol = (/** @type {string} */ f) => FAM_COL[(GS.famIdx[f] || 0) % FAM_COL.length];
// a whole new song for the genre at a seed (its own tracks and sounds, effects, tempo, scenes and chords)
/** @param {string} name @param {number} seed @param {ReturnType<typeof buildOpts> | null} options @param {number} [staff] @returns {Promise<SongData>} */
async function makeSong(name, seed, options, staff) {
  await Promise.all(['genres', 'patches', 'kits'].concat(isStudy(name) ? 'studies' : []).map(Drawers.ready));
  const band = bandApi();
  const study = band.studies?.find(s => s.name === name);
  if (study && band.openStudy && isStudy(name)) return band.openStudy(study, seed, staff);
  // a blank song of just the band (drums, bass, keys, lead) for the composer to fill: nothing of the old one stays
  const blank = A.INIT.song(); blank.tracks = [blank.tracks[0], blank.tracks[1], blank.tracks[2], blank.tracks[5]].map((t, i) => Object.assign(t, { name: ROLES[i], midiCh: i + 1 }));
  blank.scenes[0].pats = [0, 0, 0, 0];
  const fresh = window.S88Schema.toV2(window.S88Schema.migrate(blank));
  // Resolve the form before replacing the song. A broken rule must leave the music intact.
  const gr = !band.stub && typeof A.genreRules === 'function' ? await A.genreRules(band.genre(name), seed) : null;
  if (gr?.error) throw new Error((gr.line ? 'Line ' + gr.line + ': ' : '') + gr.error);
  const rules = gr || undefined;
  /** @type {SongData | null} */
  let out = band.stub ? null : await band.build(fresh, Object.assign({ genre: name, seed, rules }, options || {}));
  if (!out) out = stubBuild(name, seed);
  /** @type {SongData} */
  let song = typeof out === 'string' ? JSON.parse(out) : out;
  song.band = Object.assign({}, song.band || {}, { genre: name, seed });
  return smartMixBuilt(song, name);
}
/** @param {SongData} before @param {SongData} after */
function compare(before, after) {
  const a = before.band, b = after.band, api = bandApi();
  if (!a?.form || !b?.form || a.genre !== b.genre || a.seed === b.seed ||
      !a.harm || !b.harm || !api.seedProfile || !api.seedDifference) return null;
  return api.seedDifference(api.seedProfile(/** @type {BandBuiltSong} */ (before)), api.seedProfile(/** @type {BandBuiltSong} */ (after)));
}
// Only compare consecutive builds. Editing the song breaks that chain.
/** @param {SongData} before @param {SongData} after */
function seedMessage(before, after) {
  const a = before.band, b = after.band;
  if (!b || lastStep() !== 'NEW ' + b.genre + ' SONG') return '';
  const diff = compare(before, after);
  if (!diff) return '';
  const parts = /** @type {string[]} */ ([]);
  /** @param {string} label @param {{changed:number, compared:number}} v */
  const show = (label, v) => {
    if (!v.compared) return;
    const p = Math.round(100 * v.changed / v.compared);
    parts.push(label + ' ' + (v.changed && !p ? '<1' : p) + '%');
  };
  if (diff.drums.compared) show('drums', diff.drums);
  else show('rhythm', diff.rhythm);
  show('chords', diff.harmony);
  show(S88L10n.t('ui-genres-lead-shape-label'), diff.shape);
  return 'Seed ' + b.seed + ' vs ' + a.seed + ' · bars changed · ' + parts.join(', ');
}
// NEW SONG: the genre's song at the seed replaces this one (one undo step) and plays from the top. o.play false: just
// made (tools); o.arrange: then ARRANGE (a double-click)
/** @param {string} name @param {{ play?: boolean, arrange?: boolean, staff?: number }} [o] */
function newSong(name, o = {}) {
  // Snapshot controls at the click. Several ANOTHER requests can be in
  // the queue while the first mix or score file is still loading.
  const seed = U.band.seed, options = buildOpts(), hold = U.band.hold;
  const game = U.band.dice && name === U.band.genre && genreRec(name)?.score;
  return serial(async () => {
    try {
      const band = bandApi();
      let song;
      if (game) {
        const g = band.genre(name);
        if (!band.rollScore || !g || !/^[a-z0-9-]+$/.test(game)) throw Error(S88L10n.t('ui-genres-check-the-historical-score-error'));
        const data = /** @type {BandDiceScore} */ (await L.fetchJSON('scores/' + game + '.json'));
        song = band.rollScore(g, data, seed, hold);
      } else song = await makeSong(name, seed, options, o.staff);
      const comparison = game ? '' : seedMessage(M.song, song);
      if (o.play !== false && A.chart().state !== 'STOPPED') A.transport('STOP');
      if (!A.setSong(song, null, { label: S88L10n.t('ui-genres-new-name-song-label', { name: String(name) }), quiet: true })) throw Error(A.songNo);
      U.arrange.at = 0;
      if (o.play !== false) { if (M.flush) M.flush(); if (M.locate) M.locate({ bar: 0 }); A.transport('PLAY'); }
      if (o.arrange) A.toArrange();
      if (game) {
        const parts = /** @type {BandScoreRun} */ (song.band?.score).seeds;
        tell(S88L10n.t('ui-genres-dice-game-a-seed-value-b-notice', { value: String(parts[0]), value2: String(parts[1]) }));
      } else if (song.band?.study) {
        const part = o.staff == null ? '' : o.staff ? ' · Left hand' : ' · Right hand';
        tell(S88L10n.t('ui-genres-value-take-seed-bpm-bpm-another-notice', { value: String(song.band.study.title + part), seed: String(seed), bpm: String(song.bpm) }));
      } else tell(comparison || line('New ' + name + ' song, seed ' + seed + ': ', [M.song.bpm + ' BPM', ((M.song.key != null && M.NOTE_NAMES[M.song.key]) || '') + ' ' + M.song.scale, M.song.tracks.length + ' tracks']));
    } catch (e) { tell(S88L10n.t('ui-genres-couldn-t-make-it-message-notice', { message: String(/** @type {Error} */ (e).message) })); }
  });
}
A.bandMake = (/** @type {string} */ name, /** @type {number} */ seed, lesson = false) => {
  const options = lesson ? null : buildOpts();
  return serial(() => makeSong(name, seed, options));
};
// Gallery browsing runs only the players hook. Each result belongs to one
// immutable genre record and seed, so a late reply cannot replace a newer cast.
/** @type {WeakMap<GenreRow, {seed: number, cast: BandLineup}>} */
const lineups = new WeakMap();
/** @param {GenreRow} rec @returns {BandLineup} */
function lineup(rec) {
  const seed = U.band.seed, cached = lineups.get(rec);
  if (cached && cached.seed === seed) return cached.cast;
  const sounds = bandOf(rec);
  /** @type {BandLineup} */
  const cast = { players: ROLES.map((name, role) => ({ name, role, sound: sounds[role] || '' })), notice: '' };
  lineups.set(rec, { seed, cast });
  if (rec.code && !bandApi().stub) {
    cast.notice = S88L10n.t('ui-genres-reading-the-score-notice');
    cast.ready = A.genreRules(/** @type {BandGenre} */ (rec), seed, true).then(rules => {
      cast.notice = rules?.error || '';
      for (const guest of rules?.players || []) {
        const role = ROLES.indexOf(guest.role.toUpperCase());
        cast.players.push({ name: guest.name, role, sound: guest.sound || sounds[role] || '' });
      }
    }).catch(e => { cast.notice = String(e.message || e); });
  }
  return cast;
}
A.band = { compare, lineup, genres, shownOf, COLS, famCol, genreRec, isStudy, select, ROLES, AMOUNTS, amount, aboutOf, bandOf, lastStep, LENGTHS, bandMembers, bandLength, yearText: (/** @type {GenreRow} */ g) => yearText(g) };
const known = (/** @type {string | null | undefined} */ n) => !!n && !!genres().find(g => g.name === n);
C.defs('band', [
  { id: 'band.hand', args: { staff: 'int' }, label: (c, a) => a.staff ? S88L10n.t('command-band-hand-label') : S88L10n.t('command-band-hand-label-2'), icon: 'play',
    when: (c, a) => !!U.band.genre && !!genreRec(U.band.genre)?.hands && (a.staff === 0 || a.staff === 1),
    needs: () => ['band.pick', { name: 'MAZURKA' }], gen: () => ({ staff: 1 }),
    copyKeys: 't',
    run: (c, a) => newSong(/** @type {string} */ (U.band.genre), { staff: a.staff }).then(() => null) },
  { id: 'band.dice', args: {}, copyKeys: 'lt', icon: 'dice', on: () => !!U.band.dice,
    when: () => !!U.band.genre && !!genreRec(U.band.genre)?.score, whyNot: () => S88L10n.t('command-band-dice-why-1'),

    needs: () => ['band.pick', { name: 'WALTZ' }], gen: () => ({}),
    run: () => { U.band.dice = !U.band.dice; delete U.band.hold; } },
  { id: 'band.hold', args: { part: 'int' }, copyKeys: 'lt', icon: 'link',
    when: (c, a) => !!U.band.dice && (a.part === 0 || a.part === 1) && M.song.band?.genre === U.band.genre && !!M.song.band?.score?.seeds,
    whyNot: () => S88L10n.t('command-band-hold-why-1'), on: (c, a) => U.band.hold?.part === a.part,

    gen: () => ({ part: 0 }),
    run: (c, a) => { if (U.band.hold?.part === a.part) delete U.band.hold;
      else U.band.hold = { part: a.part, seed: M.song.band.score.seeds[a.part] }; } },
  { id: 'band.pick', args: { name: 'str' }, copyKeys: 'lt', icon: 'star', when: (c, a) => known(a.name), gen: pickArgs,
    run: (c, a) => { select(a.name); } },
  { id: 'band.play', args: { name: 'str' }, label: (c, a) => S88L10n.t('command-band-play-label', { value: String((a.name || '')) }), icon: 'play', when: (c, a) => known(a.name),
    tip: (c, a) => S88L10n.t('command-band-play-tip', { value: String((a.name || 'genre')) }), gen: pickArgs,
    run: (c, a) => { select(a.name); return newSong(a.name, { arrange: true }).then(() => null); } },
  { id: 'band.newSong', args: { genre: 'str' }, label: (c, a) => S88L10n.t('command-band-new-song-label', { value: String((a.genre || '')) }), icon: 'play', when: (c, a) => known(a.genre),
    tip: (c, a) => S88L10n.t('command-band-new-song-tip', { value: String((a.genre || '')) }),
    gen: (c, r) => { const x = pickArgs(c, r); return x ? { genre: x.name } : null; }, run: (c, a) => newSong(a.genre).then(() => null) },
  { id: 'band.another', args: {}, copyKeys: 'l', icon: 'dice', when: () => known(U.band.genre), tip: () => S88L10n.t('command-band-another-tip', { value: String((U.band.genre || '')), value2: String((U.band.seed % 9999 + 1)) }),
    gen: () => ({}), run: () => { U.band.seed = U.band.seed % 9999 + 1; return newSong(/** @type {string} */ (U.band.genre)).then(() => null); } },
  { id: 'band.mixIn', args: { genre: 'str' }, label: (c, a) => S88L10n.t('command-band-mix-in-label', { value: String((a.genre || '')) }), icon: 'star', when: (c, a) => known(a.genre) && !isStudy(a.genre),
    whyNot: () => S88L10n.t('command-band-mix-in-why-1'),
    tip: (c, a) => S88L10n.t('command-band-mix-in-tip', { value: String(amount()), value2: String((a.genre || S88L10n.t('ui-genres-the-genre-tip'))) }),
    gen: (c, r) => { const x = pickArgs(c, r); return x ? { genre: x.name } : null; }, run: (c, a) => mixIn(a.genre).then(() => null) },
  { id: 'band.undo', args: {}, copyKeys: 'l', icon: 'undo', when: () => !!lastStep(), whyNot: () => S88L10n.t('command-band-undo-why-1'), needs: () => known(U.band.genre) ? ['band.newSong', { genre: U.band.genre }] : null,
    tip: () => lastStep() ? S88L10n.t('command-band-undo-tip', { value: String(lastStep()) }) : S88L10n.t('command-band-undo-tip-2'), gen: () => ({}), run: () => { undo(); } },
]);
// without the composer: the genre's tempo, key and chords on an empty song
/** @param {string} name @param {number} seed @returns {SongData} */
function stubBuild(name, seed) {
  const rec = genreRec(name) || /** @type {Partial<GenreRow>} */ ({}), s = A.INIT.song();
  s.name = name.slice(0, 20); s.bpm = rec.bpm || 120; s.swing = rec.swing ? clamp(50 + rec.swing, 50, 75) : 50; s.key = rec.key || 0;
  s.band = { genre: name, seed };
  return s;
}
// what the page's drawing reads
A.genreParts = { GS, genres, genreRec, famCol };
})();
