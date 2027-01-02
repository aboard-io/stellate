// STELLATE 88 core: the library by command (library.find, hear, use, forget), and the way around the page (go.*): the commands, no drawing.
// Everything there is has one id (S88Library's; a genre's, a song's, a studio's are the page's: ui/browse.js). A page gives A.shelves,
// what finds and plays it all, and A.nav, what moves it. With no page the sounds' own index is searched (ui/library.js), and
// a preset is loaded by preset.load; what needs the page's files to be made says so. What becomes of the song when an effect, a groove or
// a sound of your own is used is library-use.js, page or no page. (go.to, by an address, is in shell.js)
(function () {
'use strict';
const Host = window.S88Host, C = window.S88C, A = window.S88App, Lib = window.S88Library, M = window.S88, O = window.S88Ops, Alike = window.S88Alike;
const fold = (/** @type {any} */ s) => String(s == null ? '' : s).trim().toLowerCase();
const LIB = /** @type {Record<string, string>} */ ({ Instruments: 'sounds', Kits: 'sounds', Effects: 'effects', Phrases: 'parts', Parts: 'parts' });
const FOR = /** @type {Record<string, string>} */ ({ patches: 'patch', kits: 'kit' });
/** Instruments kept as SPL also work without the browser's catalog. */
const personal = () => [
  ...window.S88Scripts.all().map(name => ({
    id: 'spl:mine/' + name, name, shelf: 'scripts', family: 'Yours',
    about: '', hear: false, use: true, open: false, script: name
  })),
  ...['patches', 'kits'].flatMap(kind => (window.S88L.user[kind] || []).flatMap((/** @type {any} */ u) => {
    let w; try { w = typeof u.json === 'string' ? JSON.parse(u.json) : u.json; } catch { return []; }
    return w?.patch || w?.kit ? [{ id: 'mine:' + kind + '/' + u.name, name: u.name, shelf: 'sounds', family: 'Yours', about: '', hear: false, use: true, open: false, kept: { sound: w.kit ? { kit: w.kit } : { patch: w.patch } } }] : [];
  })),
  ...window.S88Hosts.saved().map((/** @type {any} */ saved) => ({
  id: 'mine:instruments/' + saved.name, name: saved.name, shelf: 'sounds',
  family: saved.family || 'Yours', about: '', hear: false, use: true, open: false, saved
}))];
/** the index alone, where there is no page @type {NonNullable<S88AppApi['shelves']>} */
const plain = {
  ready: () => Promise.all([Lib.ready(), ...['patches', 'kits'].map(k => window.S88L.refreshUser(k).catch(() => {}))]),
  get: (/** @type {string} */ id) => {
    const i = Lib.items().find((/** @type {any} */ x) => x.id === id || x.kind === 'wear' && 'aging:' + x.ref === id);
    const p = /^pad:/.test(id) && Lib.pad(id, window.S88L.loadPresets('kits') || []);
    if (p) return { id, name: p.name, shelf: 'sounds', family: 'Drum kits', about: '', hear: false, use: true, open: false, hit: p.patch };
    return i ? of(i) : personal().find((/** @type {any} */ x) => x.id === id) || null;
  },
  search: (/** @type {string} */ words, /** @type {string=} */ shelf) => {
    const mine = personal().filter((/** @type {any} */ x) => fold(words).split(/\s+/)
      .every(w => fold(x.name + ' ' + x.family).includes(w)));
    return mine.concat(Lib.search(words, {}).map(of))
      .filter((/** @type {any} */ e) => !shelf || e.shelf === shelf);
  },
  hear: async (/** @type {any} */ e, /** @type {(() => Promise<any>) | null} */ own = null, gain = 1) => {
    const mine = hearing;
    try {
      const song = own ? await own() : e.make ? (await e.make()).song : null;
      return !!song && mine === hearing && await hearSong({ song, id: e.id, gain, ms: 5200, over: true });
    } catch (x) { Host.say(String(x instanceof Error && x.message || x)); return false; }
  },
  sample: async (/** @type {any} */ e) => { throw new Error(e.name + ' is made by the page'); },
  point: () => {}, auto: true, stop: () => {}, get on() { return A.beside.on; },
  use: async (/** @type {any} */ e, /** @type {number} */ t, /** @type {{pad?: number, clip?: number}} */ at = {}) => {
    if (e.script) {
      C.front({ track: t });
      return C.exec('macro.run', { name: e.script });
    }
    if (e.hit) return M.song.tracks[t].mode === 4 ? false
      : C.exec('sound.put', { sound: { patch: O.clone(e.hit) }, name: e.name.toUpperCase() }, { at: { track: t, ...(at.pad != null ? { pad: at.pad } : {}) } }) !== false;
    if (at.pad != null || at.clip != null) { Host.say(e.name + ' is made by the page'); return false; }
    if (e.saved) {
      const { data, error } = await window.S88Hosts.read(e.saved.src);
      if (error) { Host.say(error); return false; }
      return C.exec('instrument.put', { t, data }) !== false;
    }
    const i = e.item, to = FOR[i.kind], tr = M.song.tracks[t];
    if (i.kind === 'racks') return await C.exec('instrument.load', { id: 'rack:' + i.ref, t }) !== false;
    if (A.libraryUse.whole[i.kind]) { if (tr.mode > 2) { Host.say(window.S88L10n.t('browse-not-the-drums')); return false; } return C.exec('sound.put', { sound: A.libraryUse.whole[i.kind](i), name: i.name.toUpperCase(), card: i.kind === 'gm' }, { at: { track: t } }) !== false; }
    if (!to) { Host.say(i.name + ' is made by the page'); return false; }
    if ((i.kind === 'kits' && tr.mode !== 3) || (i.kind === 'patches' && tr.mode === 3)) { Host.say(i.kind === 'kits' ? 'A kit goes on the drums. Choose them first' : 'Choose a sound other than the drums first'); return false; }
    return C.exec('preset.load', { for: to, name: i.name, t }) !== false; },
};
const of = (/** @type {any} */ i) => ({ id: i.id, name: i.name, shelf: LIB[i.shelf] || 'parts', family: i.family, about: i.about || '', hear: false, use: !!FOR[i.kind] || i.kind === 'racks' || !!A.libraryUse.whole[i.kind] || A.libraryUse.can({ item: i }), open: false, item: i });
const shelves = () => A.shelves || plain;
/** which of several of one name is meant for a track: what plays notes and not a recording, and the app's own first. Undefined: that is not clear */
const forTrack = (/** @type {any[]} */ l) => {
  const kind = (/** @type {any} */ x) => ['patches', 'kits', 'gm'].indexOf(x.id.split(':')[0]), rest = l.filter(x => x.use && !/^recordings:/.test(x.id));
  return rest.length && rest.every(x => kind(x) >= 0) ? rest.sort((a, b) => kind(a) - kind(b))[0] : undefined;
};
/** what an id, or a name in any case, is: null, said, when it is nothing, or when several share the name. onTrack: it is to be put on one */
const known = async (/** @type {any} */ w, onTrack = false) => {
  const s = shelves(); await s.ready(); const e = s.get(String(w)); if (e) return e;
  const near = s.search(String(w)), l = near.filter((/** @type {any} */ x) => fold(x.name) === fold(w)); if (l.length === 1) return l[0];
  // A factory sound can be added after a personal instrument was saved.
  const mine = l.find((/** @type {any} */ x) => x.saved);
  if (mine) return mine;
  const fits = onTrack && forTrack(l);
  if (fits) return fits;
  Host.say(l.length ? l.length + ' things are called ' + w + '. Give the id of one: ' + l.slice(0, 4).map((/** @type {any} */ x) => x.id).join(', ') : 'Nothing is called ' + w + (near.length ? '. Like it: ' + near.slice(0, 4).map((/** @type {any} */ x) => x.id).join(', ') : '')); return null; };
const told = (/** @type {any} */ e) => ({ id: e.id, address: '#' + e.id + (e.open ? '/in' : ''), name: e.name, shelf: e.shelf, family: e.family, about: e.about || '', hear: !!e.hear, use: !!e.use, open: !!e.open });
/** a list found: said, for a script or a line typed, and given back */
const list = (/** @type {any[]} */ l, /** @type {number} */ max) => {
  const items = l.slice(0, max);
  const names = items.slice(0, 5).map(x => x.name).join(', ') + (l.length > 5 ? '…' : '');
  Host.say(A.nav?.found?.(l.length, names) ?? (l.length ? l.length + ' found: ' + names : 'Nothing found'));
  return { n: l.length, items };
};
/** the ways asked for, as words with spaces or commas between them */
const ways = (/** @type {any} */ a) => String(a.toward || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
const unknownWay = (/** @type {any} */ a) => {
  const w = ways(a).find(x => !Alike.WAYS[x]);
  return w ? w + ' is not a way to go. There are ' + Object.keys(Alike.WAYS).join(', ')
    : a.kind && !Alike.KINDS.includes(a.kind) ? a.kind + ' is not a kind. There are ' + Alike.KINDS.join(', ') : '';
};
/** what is like NAME: said with how each differs, and given back */
const alike = (/** @type {string} */ name, /** @type {any[]} */ items) => {
  Host.say(items.length ? items.length + ' like ' + name + ': ' + items.slice(0, 5).map(x => x.name + (x.words ? ' (' + x.words + ')' : '')).join('; ') : 'Nothing is like ' + name + ' in that way');
  return { of: name, n: items.length, items };
};
const asOk = (/** @type {any} */ a) => !a.as || ['patch', 'kit', 'insert', 'send'].filter(k => a.as[k] && typeof a.as[k] === 'object').length === 1;
// ---- a given song, heard beside the open one (song.hear). On: the id of what is, and the pages are told when it changes
/** @type {Set<(on: string) => void>} */ const watching = new Set();
let hearing = 0, begun = 0, /** @type {ReturnType<typeof setTimeout> | undefined} */ over;
/** what ends it, where the song's own engine plays it @type {(() => void) | null} */ let ending = null;
const beside = A.beside = { on: '', /** what is there of it: its song, and whether it plays */ song: null, still: /** @type {boolean} */ (false), watch: f => { watching.add(f); return () => { watching.delete(f); }; },
  // (a plug-in has one engine, and what is heard beside the song is played by that one: END is what gives it back)
  lend: (id, end) => { off()(); shelves().stop(); ending = end; now(id); },
  done: id => { if (beside.on === id) hush(); },
  // a sound that the host plays by itself (Host.sound), under that name until it has ended. o may still be on its way
  sound: async (id, o) => {
    const end = () => { void Host.sound(null); }, over = () => { if (ending === end) beside.done(id); };
    if (beside.on === id && ending) ending = end; else beside.lend(id, end);
    const it = await Promise.resolve(o).catch(e => { if (ending === end) Host.say(String(e instanceof Error && e.message || e)); return null; }); if (ending !== end) return false;
    const ok = !!it && await Host.sound(it, over); if (!ok) over();
    return ok;
  } };
const now = (/** @type {string} */ id) => { clearTimeout(over); if (beside.on === id) return; beside.on = id; if (!id) { beside.song = null; beside.still = false; } for (const f of watching) f(id); };
/** what is heard is let go of, and the call that comes back stops it */
const off = () => { ++hearing; A.audition.letUp(); const end = ending, on = beside.on; ending = null; return () => { if (!on) return; if (end) end(); else void Host.hear(null); }; };
const hush = () => { const stop = off(); if (beside.on) now(''); stop(); };
const hearSong = async (/** @type {any} */ a) => {
  const mine = ++hearing, id = a.id || 'song:' + ++begun;
  // (two songs at once are neither of them heard)
  if (!a.over && !a.still && A.playing()) A.transport('STOP');
  shelves().stop();
  if (ending) { ending(); ending = null; }
  now(id);
  beside.song = a.song; beside.still = !!a.still;
  let ok = false;
  try { ok = await Host.hear({ id, song: a.song, media: a.media || [], at: a.at || 0, gain: a.gain ?? 1, ...(a.section != null ? { section: a.section } : {}), ...(a.still ? { still: true } : {}) }); }
  catch (e) { if (mine === hearing) Host.say(String(e instanceof Error && e.message || e)); }
  if (mine !== hearing) return false;
  if (!ok) now('');
  else if (a.ms > 0) over = setTimeout(() => { if (mine === hearing) hush(); }, a.ms);
  return ok;
};
// ---- what library.hear is given by the kind of thing, and not by what the library calls it: effect:REVERB, instrument:grand-piano
const byKind = (/** @type {any} */ a) => /^(effect|instrument):(.+)$/.exec(String(a.id || ''))?.slice(1) || null;
const effects = () => [...new Set([...M.offeredInserts(true), ...M.offeredInserts(false)].map(x => x.name)), ...Object.keys(/** @type {any} */ (window).S88Micro?.OWN || {})];
/** why it cannot be heard, or '' @param {CommandCtx} c @param {any} a */
const notHeard = (c, a) => {
  const [kind, name] = byKind(a) || [], t = a.t ?? c.t, tr = c.s.tracks[t];
  if (!kind) return A.shelves ? '' : noPage;
  if (!tr) return 'There is no such track';
  if (kind === 'instrument') { const all = window.S88Instruments; return !all?.all().length || all.get(String(name)) ? '' : 'There is no instrument called ' + name; } // (the list comes when one is first asked for)
  if (!effects().includes(String(name))) return 'There is no effect called ' + name;
  return a.g != null && a.g !== -1 && !c.s.buses?.[a.g] ? 'There is no such bus' : a.pad != null && !tr.kit?.[a.pad] ? 'There is no such drum' : '';
};
/** an instrument as the track would have it, and what it is asked to play: what the track plays, or a phrase where that is nothing @param {CommandCtx} c @param {any} a @param {string} name */
const instrument = (c, a, name) => {
  const t = a.t ?? c.t, k = a.k ?? A.U.arrange.at;
  return { id: `instrument:${t}:${name}:${a.sound ?? 0}`, name, shelf: 'sounds', hear: true, make: async () => {
    // The same ops as when it is chosen, with the song of one track as what there is. Only track.instrument writes in the document.
    const ops = async (/** @type {any} */ s) => {
      const tr = s.tracks[0], ctx = { ...C.ctx(), s, t: 0, tr, p: 0, pat: tr.patterns[0], drum: tr.mode === 3, mono: tr.mode === 1 || tr.mode === 2 }, want = { t: 0, id: name, ...(a.sound != null ? { sound: a.sound } : {}) };
      const r = await C.get('track.instrument')?.run?.(/** @type {any} */ (ctx), want);
      if (!Array.isArray(r)) throw new Error(C.whyNot('track.instrument', { ...want, t }) || 'That instrument could not be made');
      return r;
    };
    const own = A.audition.alone(t, k);
    if (own) return { song: O.applyAll(own, await ops(own)), loop: own.tracks[0].patterns[0].len };
    const put = await ops(A.audition.sample(() => [], { notes: [] }));
    await Lib.ready().catch(() => {});
    const home = a.phrase === 'bass' ? 36 : 60, phrase = Lib.phrase({ phrase: a.phrase || 'line', home }) || { notes: [[0, home, 6, 96], [8, home + 7, 3, 84], [12, home, 9, 90]] };
    return { song: A.audition.inKey(A.audition.sample(() => put, phrase)) };
  } };
};
/** the song that a thing is heard in, with other settings, notes or tempo than the library's own @param {any} e @param {any} a */
const asAsked = async (e, a) => {
  const s = O.applyAll(await shelves().sample(e), a.settings || []), tr = s.tracks[0], p = tr.patterns[0];
  if (a.notes) {
    const of = tr.mode === 3 ? (/** @type {number} */ n) => (n < tr.kit.length ? n : 0) : (/** @type {number} */ n) => n;
    p.notes = (a.notes.length ? a.notes : [[0, 60, 12, 100]]).map((/** @type {any} */ x) => M.note(Array.isArray(x) ? { s: x[0], n: of(x[1]), l: x[2], v: x[3] } : { ...O.clone(x), n: of(x.n) }));
    p.len = 32;
  }
  if (a.bpm) s.bpm = a.bpm;
  return a.gain != null ? A.audition.plain(s) : s;
};
const noPage = 'This needs the page', page = 'It moves the page', seen = () => !!A.nav;
const go = (/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ icon, /** @type {string} */ tip, /** @type {any} */ run, /** @type {any} */ args = {}, /** @type {any} */ gen = () => ({})) => ({ id, args, label, icon, tip, screen: page, when: seen, whyNot: noPage, writes: [], gen, run });

C.defs('files', [
  { id: 'library.find', outside: 'it waits for the library', args: { text: 'str', shelf: 'str?', max: 'int?' }, label: 'FIND', icon: 'magnifier', writes: [], tip: 'Everything called that, best first: sounds, effects, songs, genres, studios, lessons and scripts', gen: () => ({ text: 'bass' }),
    run: async (c, a) => { const s = shelves(); await s.ready(); const l = s.search(a.text, a.shelf || undefined); return list(l.map(told), Math.max(1, a.max || 20)); } },
  { id: 'library.hear', outside: 'it is heard, on an engine of its own', args: { id: 'str', point: 'bool?', t: 'int?', k: 'int?', pad: 'int?', g: 'int?', bus: 'bool?', part: 'int?', sound: 'int?', phrase: 'str?', notes: 'list?', bpm: 'num?', settings: 'list?', gain: 'num?' }, label: 'HEAR IT', icon: 'speaker', writes: [], when: (c, a) => !notHeard(c, a), whyNot: notHeard,
    tip: 'Hear a sound, an effect, a song or a genre, and leave the song as it is. The one that is playing stops. point: as when the pointer rests on it, which stops nothing. instrument:ID and effect:NAME are heard as the track t would have them: an effect also on one drum (pad), a bus (g, -1 the whole song) or a new bus (bus). notes, bpm and settings (edits of its one track) are what it plays and how, and with a gain nothing on its way out depends on how loud it is',
    examples: [{ say: 'hear a sound of the library', args: { id: 'patches:poly-synth' } }, { say: 'hear a reverb on the track', args: { id: 'effect:VERBLAB' } }], next: () => [{ command: 'library.hush', args: {}, why: 'Stop hearing it' }], gen: () => ({ id: 'patches:poly-synth' }),
    run: async (c, a) => {
      const [kind, name] = byKind(a) || [];
      if (kind === 'effect') return hearSong({ ...A.audition.withEffect(String(name), { ...a, t: a.t ?? c.t }), id: a.id, ms: 8000 });
      const e = kind ? instrument(c, a, String(name)) : await known(a.id);
      if (!e) return false;
      if (!e.hear) { if (!a.point) Host.say(e.name + ' has nothing to hear'); return false; }
      hush();
      const s = shelves(), other = a.settings || a.notes || a.bpm || a.gain != null;
      if (a.point) await s.point(e); else await s.hear(e, other ? () => asAsked(e, a) : null, a.gain ?? 1);
      return s.on === e.id; } },
  { id: 'library.point', args: { on: 'bool?' }, label: 'AUTO-PREVIEW', icon: 'speaker', screen: 'It is how the page behaves', writes: [], when: () => !!A.shelves, whyNot: noPage, tip: 'Whether a thing of the library is heard as the pointer or the arrow keys come to its name, on or off', gen: () => ({}),
    run: (c, a) => { const s = shelves(); s.auto = a.on ?? !s.auto; Host.say(s.auto ? 'Auto-preview is on' : 'Auto-preview is off'); } },
  { id: 'song.hear', outside: 'it is heard, on an engine of its own', args: { song: 'obj', id: 'str?', at: 'num?', section: 'int?', still: 'bool?', ms: 'num?', gain: 'num?', media: 'list?', over: 'bool?' }, label: 'HEAR A SONG', icon: 'speaker', writes: [], goes: true, words: ['audition', 'preview', 'listen'],
    tip: 'Hear a given song, and leave the open one as it is, which stops. It goes on until library.hush, or for ms. With the id of what is heard it goes on, changed. over: the open song plays on under it. at: from that bar; section: from that section, also while it goes on. still: it is there and does not play, for keys.hear to play on', when: (c, a) => Array.isArray(a.song?.tracks) && a.song.tracks.length > 0, whyNot: 'Give it a song, with a track at least', gen: c => ({ song: O.clone(c.s), ms: 400 }),
    run: (c, a) => hearSong(a) },
  { id: 'library.hush', args: {}, label: 'STOP HEARING', icon: 'stop', writes: [], tip: 'Stop what is heard beside the song: a thing of the library, or a given song', gen: () => ({}), run: () => { hush(); shelves().stop(); } },
  { id: 'library.use', outside: 'it waits for the library', args: { id: 'str', t: 'int?', pad: 'int?', clip: 'int?', add: 'bool?', as: 'obj?' }, label: (c, a) => { const e = a.id && A.shelves?.get(a.id); return e ? 'Use ' + e.name : 'USE IT'; }, icon: 'star', writes: ['tracks', 'scenes', 'buses', 'micro', 'tables', 'machine', 'swing', 'bpm'], tip: 'Put a sound, a kit or an effect on a track, a drum on a pad of it, or a recording in the place of a clip. A song or a genre is opened as the song', when: (c, a) => (a.t == null || !!c.s.tracks[a.t]) && asOk(a), whyNot: (c, a) => asOk(a) ? 'There is no such track' : 'as has one of patch, kit, insert or send', gen: () => ({ id: 'patches:poly-synth', t: 1 }),
    examples: [{ say: 'Put a kit on the drums', args: { id: 'kits:boom-kit', t: 0 } }, { say: 'A groove for the part in front', args: { id: 'grooves:drum-and-bass' } }],
    run: async (c, a) => {
      // Register a click on an already listed entry before the library can close.
      const t = a.t == null ? c.t : a.t, part = window.S88State.U.arrange.at | 0, e = A.shelves?.get(a.id) || await known(a.id, a.clip == null && a.pad == null);
      if (!e) return false;
      if (!e.use) {
        Host.say(e.open ? e.name + ' is a place. Go to #' + e.id + '/in'
          : e.name + ' cannot be put on a track');
        return false;
      }
      if (a.as) {
        try { const r = A.libraryUse.made(e, a.as, t, a.add); return Array.isArray(r) ? A.sayOnEdit(r, () => { if (a.add) A.selectTrack(M.song.tracks.length - 1); }) : r; }
        catch (x) { Host.say(x instanceof Error ? x.message : String(x)); return false; }
      }
      if (a.pad != null || a.clip != null || a.add || !A.libraryUse.can(e)) return await shelves().use(e, t, { pad: a.pad, clip: a.clip, add: a.add }) !== false;
      shelves().stop();
      const current = A.libraryUse.turn();
      try {
        const w = await A.libraryUse.put(e, t, part, current); if (!w || !current()) return false;
        return A.sayOnEdit(w.ops, () => { Host.say(w.said); if (w.hear) A.shelves?.heard?.(t, w.hear > 1); });
      } catch (x) { if (current()) Host.say(x instanceof Error ? x.message : String(x)); return false; }
    } },
  { id: 'library.alike', outside: 'it waits for the library', args: { id: 'str?', t: 'int?', pad: 'int?', clip: 'int?', toward: 'str?', kind: 'str?', max: 'int?' }, label: 'SOUNDS LIKE THIS', icon: 'alike', writes: [],
    tip: 'The sounds of the library that are most like one: like id, or like what a track, a pad or a clip plays. toward: brighter, darker, shorter, longer, rougher, smoother, lower or higher',
    when: (c, a) => (a.t == null || !!c.s.tracks[a.t]) && !unknownWay(a), whyNot: (c, a) => unknownWay(a) || 'There is no such track', gen: () => ({ id: 'patches:poly-synth', toward: 'brighter' }),
    run: async (c, a) => {
      const toward = ways(a), most = Math.max(1, a.max || 20), t = a.t == null ? c.t : a.t;
      if (A.shelves?.alike) {
        const r = await A.shelves.alike(a.id ? { id: a.id, toward, kind: a.kind, max: a.max } : { t, pad: a.pad, clip: a.clip, toward, kind: a.kind, max: a.max });
        return r || false; // (its list is on the page, and says so itself)
      }
      if (!a.id) { Host.say('What a track plays is listened to by the page. Give the id of a sound of the library'); return false; }
      const e = await known(a.id); if (!e) return false;
      await Alike.ready();
      const from = Alike.of(e.id); if (!from) { Host.say(e.name + ' is not a sound that has others like it'); return false; }
      await window.S88L.presetsReady('kits');
      return alike(e.name, Alike.nearest(from, { toward, kind: a.kind, most, not: e.id })
        .map((/** @type {any} */ r) => ({ id: r.id, name: plain.get(r.id)?.name || r.id, far: r.far, words: r.words.map((/** @type {any} */ w) => w[0]).join(', ') })));
    } },
  { id: 'library.forget', outside: 'it is kept on this computer, not in the song', args: { id: 'str' }, label: 'THROW IT AWAY', icon: 'trash', danger: true, writes: [], when: (c, a) => A.libraryUse.mine(a.id), whyNot: 'Only what you have kept can be thrown away', tip: 'Throw away a sound, a kit, an instrument, a song or a script that you have kept. Its id is as library.find gives it, like mine:kits/SNAP',
    confirm: { title: 'THROW IT AWAY', text: (c, a) => 'Throw ' + (A.shelves?.get(a.id) || { name: a.id }).name + ' away for good?', ok: 'THROW AWAY' }, noGen: 'what is kept is a person\'s own', run: async (c, a) => { shelves().stop(); if (!await A.libraryUse.forget(a.id)) return false; await A.shelves?.again?.(); } },
]);
// An empty song has nothing to go on from. A beat with its bass line is the shortest way to something that plays
C.hints('library', c => {
  const s = c.s, t = s.tracks.findIndex(tr => tr.mode === 3), has = s.tracks.some(tr => tr.clips?.length || tr.patterns.some(p => p.notes.length));
  return t < 0 || has ? [] : [{ command: 'library.use', args: { id: 'grooves:four-on-the-floor', t }, why: 'A beat and its bass line' }];
});
C.defs('ui', [
  go('go.map', 'MAP', 'vidGlobe', 'Everything there is, on one map to zoom', () => A.nav.view(true)),
  go('go.song', 'SONG', 'pSong', 'The song’s own page, with its editor and its library', () => { A.nav.view(false); }),
  { ...go('go.looplab', 'LOOP WITH LOOPLAB', 'studioTape', 'Open the track looper in the effects grid', () => A.nav.open('room:looplab/in')),
    words: ['loop', 'looper'] },
  go('go.shell', 'SHELL', 'pTable', 'How the page is laid out: classic (Arrange), notation (Score), canvas, phone, or map',
    (/** @type {any} */ c, /** @type {any} */ a) => A.nav.shell(a.name), { name: 'str' }, () => ({ name: 'classic' })),
  go('go.side', 'LIST OF PLACES', 'pTable', 'The list of places at the side, out or away', (/** @type {any} */ c, /** @type {any} */ a) => A.nav.side(a.on), { on: 'bool?' }, () => ({})),
  go('go.place', 'GO TO A PLACE', 'pTable', 'Open a place by its id, as go.places gives them: t0.notes, mix, room:score/in',
    (/** @type {any} */ c, /** @type {any} */ a) => { const r = A.nav.open(a.id); return r && r.then ? r.then((/** @type {any} */ x) => x !== false) : r !== false; }, { id: 'str' }, () => ({ id: 'mix' })),
  go('go.close', 'CLOSE', 'left', 'Close the place that is in front', () => A.nav.close()),
  go('go.back', 'BACK', 'left', 'Close what is open, or go out one', () => { A.nav.back(); }),
  go('go.all', 'EVERYTHING', 'vidGlobe', 'All of it in the window', () => A.nav.all()),
  go('go.zoom', 'ZOOM', 'magnifier', 'Nearer, over 1, or further, under 1: 2 is twice as near', (/** @type {any} */ c, /** @type {any} */ a) => A.nav.zoom(a.by), { by: 'num' }, () => ({ by: 1.5 })),
  go('song.zoom', 'WIDTH OF THE BARS', 'magnifier', 'The bars of the song wider, over 1, or narrower, under 1: 2 is twice as wide, and 0 shows the whole song',
    (/** @type {any} */ c, /** @type {any} */ a) => A.nav.bars(a.by), { by: 'num' }, () => ({ by: 1.6 })),
  go('go.places', 'PLACES', 'magnifier', 'The places of the song with those words in them, and their ids',
    (/** @type {any} */ c, /** @type {any} */ a) => {
      // The editor already has its list. Atlas may need to read a chapter.
      const places = A.nav.places(a.text || '');
      const show = (/** @type {any[]} */ items) =>
        list(items.map(x => ({ address: '#' + x.id, ...x })), 40);
      return Array.isArray(places) ? show(places) : Promise.resolve(places).then(show);
    }, { text: 'str?' }, () => ({ text: 'bass' })),
  go('go.where', 'WHERE', 'magnifier', 'What the page is looking at', () => { const w = A.nav.where(); Host.say((w.name || w.at || 'Everything') + (w.open ? ', open' : '') + ', on the ' + w.view); return w; }),
]);
})();
