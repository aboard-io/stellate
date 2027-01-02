// STELLATE 88 core: the film of the song: its scenes, how each comes in, and the things in them, each edit a command, no drawing.
// Every song with sections has a film that follows the music: one scene for each section, worked out from the song by rules
// (ui/os/app/film-make.js) in the look that song.film has. What a hand changes is kept with the section (sections.*.picture), so is the
// change it comes in with (sections.*.entrance), and its order and lengths are the arrangement's (section.*).
// A film alone, put in by hand or by a script, keeps its own strip of scenes (song.film.scenes).
// i is the scene, from 0; id is a thing in it, or its place from the back. from: the film to begin with, when the song has none yet
// (what a page was showing). What draws it, and makes scenes and things to add, is ui/video-engine.js, which is not in the core.
(function () {
'use strict';
const Host = window.S88Host, C = window.S88C, O = window.S88Ops, E = window.S88Edits, A = window.S88App, M = window.S88, clamp = Host.clamp, copy = O.clone;
const msg = window.S88L10n.t;
const SHAPES = ['WIDE', 'TALL', 'SQUARE'], MOST = 512, THINGS = 256, BARS = 32, LAYERS = 4;
/** @typedef {any} Film a film: {master, scenes: [{id, name, bars, bg, trans, layers, objects}]} */
const linked = (/** @type {Song} */ s) => !(s.film && !s.film.linked && s.film.scenes) && s.sections.length > 0;
/** a plain scene, when nobody gives one @param {number} i @returns {any} */
const plain = i => ({ name: 'SCENE ' + (i + 1), bars: 4, bg: '#050914', trans: { mode: i ? 'CROSSFADE' : 'CUT', beats: i ? 2 : 1 }, objects: [] });
/** @param {Song} s @param {CommandArgs} a @returns {Film} */
const filmOf = (s, a) => (s.film && !s.film.linked && s.film.scenes ? s.film : { scenes: [plain(0)] });
const count = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => (linked(s) ? s.sections.length : filmOf(s, a).scenes.length);
/** the scene at i, as the song has it @param {Song} s @param {CommandArgs} a @param {number} [i] @returns {any} */
const shotAt = (s, a, i = a.i) => {
  if (!linked(s)) return filmOf(s, a).scenes[i];
  const sec = s.sections[i]; if (!sec) return undefined;
  const shot = A.film.over(A.film.made(s)[i], sec.picture); return sec.entrance ? { ...shot, trans: sec.entrance } : shot;
};
const things = (/** @type {any} */ shot) => (shot && shot.objects) || [];
/** where a thing is in its scene, or -1 @param {any} shot @param {any} id */
const placeOf = (shot, id) => (typeof id === 'number' ? (things(shot)[id] ? id : -1) : things(shot).findIndex((/** @type {any} */ o) => o.id === id));
/** a name nothing in these scenes has @param {any[]} shots @param {string} letter */
const fresh = (shots, letter) => { const used = new Set(shots.filter(Boolean).flatMap(x => [x.id, ...things(x).map((/** @type {any} */ o) => o.id)])); let n = 1; return () => { while (used.has(letter + n)) ++n; used.add(letter + n); return letter + n; }; };
const shots = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => (linked(s) ? s.sections.map((_, i) => shotAt(s, a, i)) : filmOf(s, a).scenes);
/** the scenes of a film given, each scene and thing with a name @param {any[]} list */
const named = list => { const sc = fresh(list, 's'), ob = fresh(list, 'o'); return list.map(x => ({ ...copy(x), id: x.id || sc(), objects: things(x).map((/** @type {any} */ o) => ({ ...copy(o), id: o.id || ob() })) })); };
/** the strip of a film alone made another @param {CommandCtx} c @param {CommandArgs} a @param {any[]} list */
const strip = (c, a, list) => [O.set(['film'], { ...copy(filmOf(c.s, a)), linked: false, scenes: list })];
/** a scene made another, where the song keeps it @param {CommandCtx} c @param {CommandArgs} a @param {any} n @param {any} [said] what a hand has said of it (film-make.js: mine) @returns {Op[]} */
const put = (c, a, n, said) => {
  if (O.equal(shotAt(c.s, a), n) && c.s.film && !(said && linked(c.s))) return [];
  if (!linked(c.s)) return strip(c, a, copy(filmOf(c.s, a).scenes).map((/** @type {any} */ x, /** @type {number} */ i) => (i === a.i ? n : x)));
  const was = c.s.sections[a.i].picture, picture = was?.objects ? n : A.film.mine(A.film.made(c.s)[a.i], n, was, said);
  return own(c.s).concat(O.equal(picture, was ?? null) ? [] : O.set(['sections', a.i, 'picture'], picture));
};
/** from its first change on the film is the song's own: the engine is not sent it (ui/bridge.js) @param {Song} s @returns {Op[]} */
const own = s => (s.film ? [] : [O.set(['film'], { linked: true })]);
/** what is in a scene made another list @param {CommandCtx} c @param {CommandArgs} a @param {(list: any[], at: number) => any} fn @param {string[]} [keys] the settings it sets */
const inScene = (c, a, fn, keys) => { const n = copy(shotAt(c.s, a)), l = n.objects || (n.objects = []); const at = placeOf(n, a.id), id = l[at]?.id; fn(l, at); return put(c, a, n, keys && { id, keys }); };
/** one place further forward (dir 1) or back (-1); past the last of its layer, on to the next layer @param {any} shot @param {any} id @param {number} dir */
const order = (shot, id, dir) => {
  const l = things(shot), at = placeOf(shot, id), o = l[at]; if (!o) return false;
  let to = at + dir; while (l[to] && l[to].layer !== o.layer) to += dir;
  if (l[to]) { l[at] = l[to]; l[to] = o; return true; }
  const layer = (o.layer || 0) - dir; if (layer < 0 || layer >= LAYERS) return false;
  l.splice(at, 1); o.layer = layer; if (dir > 0) l.unshift(o); else l.push(o);
  return true;
};
const merged = (/** @type {any} */ o, /** @type {any} */ set) => { const n = { ...o }; for (const k of Object.keys(set)) n[k] = (k === 'start' || k === 'end') && o[k] && set[k] ? { ...o[k], ...set[k] } : copy(set[k]); return n; };
/** another thing in the place of one: where it stands, its colour and how it comes and goes stay @param {any} o @param {any} thing */
const swapped = (o, thing) => {
  const n = copy(thing), fills = (/** @type {string} */ k) => k === 'PATTERN' || k === 'CLIP' || k === 'PHOTO', keep = ['id', 'visible', 'color', 'react', 'fadeIn', 'fadeOut', 'wipeIn', 'ease', 'layer', 'at', 'len', 'keys', 'fx', 'grade'];
  if (n.kind === o.kind || fills(n.kind) === fills(o.kind)) keep.push('start', 'end', 'blend');
  if (n.kind === o.kind) keep.push('speed', 'spin', 'style', 'text', 'font', 'clipLook', 'rate', 'rev', 'loop', 'fit');
  for (const k of keep) if (o[k] !== undefined) n[k] = copy(o[k]);
  n.patch = copy(o.patch || []); return n;
};
/** what gives a film of its own a second scene; one that follows the music has the song's parts @param {CommandCtx} c @returns {[string, CommandArgs] | null} */
const second = c => linked(c.s) ? null : ['film.add', { i: 0 }];
/** @type {(c: CommandCtx, a: CommandArgs) => boolean} */ const has = (c, a) => a.i >= 0 && a.i < count(c.s, a);
/** @type {(c: CommandCtx, a: CommandArgs) => boolean} */ const hasThing = (c, a) => has(c, a) && placeOf(shotAt(c.s, a), a.id) >= 0;
const WHY = 'The film has no such scene', MUSIC = 'This film follows the music: change the section instead';
/** @type {(c: CommandCtx, a: CommandArgs) => string} */ const alone = (c, a) => (linked(c.s) ? MUSIC : WHY);
/** what a hand has changed in one thing of a scene @param {any} p @param {string} id */
const byHand = (p, id) => !!p?.mine && (id in (p.mine.things || {}) || (p.mine.more || []).some((/** @type {any} */ o) => o.id === id));
/** that taken back @param {any} p @param {string} id */
const without = (p, id) => { const m = copy(p.mine); if (m.things) delete m.things[id]; if (m.more) m.more = m.more.filter((/** @type {any} */ o) => o.id !== id); if (m.order) m.order = m.order.filter((/** @type {any} */ k) => k !== id);
  for (const k of ['things', 'more', 'order']) if (m[k] && !Object.keys(m[k]).length) delete m[k]; return Object.keys(m).some(k => k !== 'order') ? { mine: m } : null; };
const base = { args: { i: 'int' }, writes: ['film', 'sections.*.picture'], when: has, whyNot: WHY, gen: () => ({ i: 0 }) };
const thing = { ...base, args: { i: 'int', id: 'any' }, when: hasThing, whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  if (!has(c, a)) return WHY;
  const l = things(shotAt(c.s, a)); return a.id == null || !l.length ? 'Choose a thing in the scene first' + (l.length ? ': ' + l.map((/** @type {any} */ o) => o.id).join(', ') : '') : `This scene has no ${a.id}. It has ${l.map((/** @type {any} */ o) => o.id).join(', ')}`;
}, needs: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a && has(c, a) && !things(shotAt(c.s, a)).length ? /** @type {[string, CommandArgs]} */ (['film.put', { i: a.i, thing: { kind: 'TEXT', name: 'Words', text: 'HELLO', layer: 0 } }]) : undefined,
  gen: (/** @type {CommandCtx} */ c) => (things(shotAt(c.s, {}, 0)).length ? { i: 0, id: 0 } : null) };
/** a change by a name that nothing has: a glitch has small letters, and its library knows it */
const noMode = (/** @type {any} */ m) => m != null && !A.filmStock.MODES.includes(m) && !/^[a-z]/.test(String(m));
const CHANGE = ['mode', 'beats', 'soft', 'border', 'bcol', 'angle', 'rev', 'amount', 'seed', 'set'], SCENE = ['name', 'bg', 'color', 'bars'];
const only = (/** @type {any} */ set, /** @type {string[]} */ list) => !!set && Object.keys(set).length > 0 && Object.keys(set).every(k => list.includes(k));

/** A glitch wipe's own settings, by name. The library of wipes is not in the core, so what each can be is not known here:
 * only that a song can keep it, a number or a word @param {any} set */
const wipeSet = set => set === undefined || (!!set && typeof set === 'object' && !Array.isArray(set) &&
  Object.values(set).every(v => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.length <= 32)));
/** the change a scene comes in with, and what is set over it @param {any} was @param {any} set */
const changed = (was, set) => {
  const n = { ...copy(was), ...copy(set) };
  // Another wipe has other settings: those of the last one do not go on to it.
  const own = { ...(n.mode === was.mode ? was.set : null), ...set.set };
  if (Object.keys(own).length) n.set = own; else delete n.set;
  return n;
};
/** how many beats a scene has @param {Song} s @param {CommandArgs} a */
const beatsOf = (s, a) => {
  const sec = linked(s) && s.sections[a.i];
  return Math.max(1, sec ? sec.bars * (sec.repeat || 1) : (shotAt(s, a) || {}).bars || 4) * 4;
};
A.film = { SHAPES, linked, order, shotAt: (s, i) => (typeof i === 'number' ? shotAt(s, {}, i) : shotAt(s, i)), placeOf, put: (/** @type {Song} */ s, /** @type {number} */ i, /** @type {any} */ n) => put(/** @type {any} */ ({ s }), { i }, n), putAll: (/** @type {any} */ c, /** @type {any} */ a, /** @type {any} */ n) => put(c, a, n, { all: true }), inScene, hasThing, beatsOf, fresh, shots, thing };

// ======================================================================= the films themselves, and their sound
const MOVIES = ['mp4', 'm4v', 'mov', 'webm'];
const clipOf = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => { const shot = shotAt(s, a); return things(shot)[placeOf(shot, a.id)]; };
let reading = false;
/** the sound of a clip, as it starts and for as long as it is seen, on a track of its own @param {CommandCtx} c @param {CommandArgs} a @returns {Promise<Op[]>} */
async function soundOf(c, a) {
  const F = window.S88Footage, song = c.s.id, was = JSON.stringify(clipOf(c.s, a)), o = JSON.parse(was), film = F.film(o.clip), name = film.card?.name || msg('video-room-film');
  /** @type {(why: string) => Op[]} */
  const no = why => { Host.say(why); return []; };
  reading = true;
  try {
    Host.say(msg('video-room-reading-sound'));
    const blob = await F.blobOf(o.clip); if (!blob) return no(msg('video-room-film-not-here'));
    const media = await A.keepSound(new File([blob], name + '.mp4', { type: blob.type || 'video/mp4' })), s = M.song;
    if (s.id !== song) return [];
    if (JSON.stringify(clipOf(s, a)) !== was) return no(msg('video-room-clip-changed'));
    if (s.tracks.length >= A.maxTracks()) return no(msg('video-room-remove-a-track'));
    const bpm = s.bpm || 120, clock = M.tempoMap ? M.tempoMap(s) : null, secsAt = (/** @type {number} */ step) => (clock ? clock.at(step) : step * 15 / bpm), stepAt = (/** @type {number} */ secs) => (clock ? clock.step(secs) : secs * bpm / 15);
    let beats = 0; for (let i = 0; i < a.i; ++i) beats += beatsOf(s, { i });
    const w = A.film.span(o, beatsOf(s, a)), start = (beats + w.at) * 4, turns = o.loop === 'LOOP' || o.loop === 'PING';
    // Pulled out past its film's beginning, a clip that does not go round shows the first picture until it starts.
    const early = turns ? 0 : Math.max(0, -((o.fit > 0 ? o.skipB : o.skip) || 0)), at = !early ? start : o.fit > 0 ? start + early * 4 : stepAt(secsAt(start) + early / (o.rate || 1));
    const first = F.clipTime(o, film.secs, 0, 0); if (!first) return no(msg('video-room-no-such-part'));
    // A part saved for a longer film ends where this one does. What goes round is heard once, at its own speed
    const rev = first.dir < 0, left = rev ? first.at - (o.from || 0) : Math.min(o.to || film.secs, film.secs) - first.at, secs = Math.min(secsAt(start + w.len * 4) - secsAt(at), left);
    if (!(secs > 0.05)) return no(msg('video-room-part-too-short'));
    const rate = (M.takes || []).find((/** @type {{ id: number }} */ t) => t.id === media)?.rate || 48000;
    const clip = window.S88Clips.tidy({ media, at, rev: rev ? 1 : 0, lock: 0, bpm, name, from: Math.round((rev ? first.at - secs : first.at) * rate), len: Math.round(secs * rate) });
    return A.sayOnEdit(window.S88Cells.fitted(s, E.addTrack(s, { name: name.slice(0, 24), mode: 4, clips: [clip] }), Host.say), msg('video-room-sound-added'));
  } catch (e) { return no(msg('video-room-sound-failed', { error: e instanceof Error ? e.message : String(e) })); } finally { reading = false; }
}
/** films kept in this browser, the person's own @param {CommandCtx} _c @param {CommandArgs} a */
async function bring(_c, a) {
  /** @type {any[]} */
  const films = [];
  /** @type {string[]} */
  const unkept = [], failed = [];
  const given = await window.S88L.allHanded(a, MOVIES); if (!given.length) return null;
  for (const f of given) try {
    Host.say(msg('video-room-reading', { name: f.name })); const card = await window.S88Footage.add(f, f.name); films.push(copy(card)); if (card.session) unkept.push(card.name);
  } catch { failed.push(f.name); }
  if (unkept.length) Host.say(msg('video-room-not-kept', { count: unkept.length, name: unkept[0] }));
  if (failed.length) Host.say(msg('video-room-not-opened', { name: failed[0], more: failed.length - 1 }));
  return films.length ? { films } : false;
}
const filmName = (/** @type {CommandArgs} */ a) => window.S88Footage.card(a.ref)?.name || a.ref, inUse = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => window.S88Footage.idsOf(s).includes(a.ref.slice(4)), NO_FILM = 'There is no such film of yours here';
/** @param {CommandCtx} _c @param {CommandArgs} a */
async function forget(_c, a) {
  const F = window.S88Footage; if (!(await F.mine()).some((/** @type {{ id: string }} */ x) => 'own:' + x.id === a.ref)) { Host.say(NO_FILM); return false; }
  await F.remove(a.ref); return true;
}

C.defs('vid', [
  { id: 'film.sound', outside: 'it reads the film', args: { i: 'int', id: 'any' }, writes: ['tracks', 'scenes', 'sections'], label: 'THE FILM\u2019S SOUND', short: 'SOUND', icon: 'speaker', tip: 'The sound of a clip, as a recording on a track of its own, where the clip is. It is heard at its own speed, once',
    examples: [{ say: 'put the sound of the first clip in the song', args: { i: 0, id: 0 } }], when: (c, a) => hasThing(c, a) && !reading && !!clipOf(c.s, a).clip && !/^(scope|synth):/.test(clipOf(c.s, a).clip) && c.s.tracks.length < A.maxTracks(),
    whyNot: (c, a) => !hasThing(c, a) ? thing.whyNot(c, a) : reading ? msg('video-room-reading-sound') : c.s.tracks.length >= A.maxTracks() ? msg('video-room-no-track-free') : 'Only a clip of a film has a sound', noGen: 'it needs a clip of a film', run: soundOf },
  { id: 'film.bring', outside: 'it is kept in this browser, and it may ask for a file', args: { file: 'str?', data: 'str?', name: 'str?', files: 'list?' }, writes: [], label: 'ADD A FILM OF YOURS', short: 'ADD FILM', icon: 'import', tip: 'Keep a film of yours in this browser, to be put in the song: an MP4, MOV or WebM. Its bytes in base 64 (data) and its name, or the key it is held by (file); several are a list of those (files). None: it asks for one. It gives each by its ref, which film.put takes',
    examples: [{ say: 'add this film of mine', args: { file: 'holiday' } }], when: (_c, a) => !window.S88L.notHanded(a), whyNot: (_c, a) => window.S88L.notHanded(a), noGen: 'it needs a film', run: bring },
  { id: 'film.forget', outside: 'the film goes from this browser for good', args: { ref: 'str' }, writes: [], label: 'REMOVE A FILM OF YOURS', short: 'REMOVE', icon: 'trash', tip: 'Take one of your own films out of this browser. It cannot be undone',
    confirm: { title: 'REMOVE A FILM', text: (_c, a) => msg('video-room-remove-film', { name: filmName(a) }) + '?', ok: 'REMOVE' }, examples: [{ say: 'throw that film of mine away', args: { ref: 'own:0123456789abcdef' } }],
    when: (c, a) => /^own:/.test(a.ref) && !inUse(c.s, a), whyNot: (c, a) => /^own:/.test(a.ref) && inUse(c.s, a) ? msg('video-room-film-in-use', { name: filmName(a) }) : NO_FILM, noGen: 'it cannot be undone', run: forget },
  // the film whole
  { id: 'film.load', args: { film: 'obj' }, writes: ['film'], label: 'PUT A FILM IN', short: 'FILM', icon: 'pVid', when: (c, a) => !!a.film && Array.isArray(a.film.scenes) && a.film.scenes.length > 0, whyNot: 'A film has a scene at least', tip: 'Put a whole film in the place of this one, with its own strip of scenes', gen: () => ({ film: { scenes: [plain(0), plain(1)] } }),
    run: (c, a) => [O.set(['film'], { ...copy(a.film), linked: false, scenes: named(a.film.scenes) })] },
  { id: 'film.link', args: { film: 'obj?' }, writes: ['film', 'sections'], label: 'FOLLOW THE PARTS', short: 'FOLLOW', icon: 'link', when: (c, a) => c.s.sections.length > 0 && (!linked(c.s) || !!a.film) && (!a.film || (a.film.scenes || []).length > 0), whyNot: c => c.s.sections.length ? 'The film follows the music already' : 'The song has no sections yet. Add a scene to it first', tip: 'Fit a film with a strip of its own to the music: a scene of it for each section',
    gen: c => linked(c.s) ? null : {}, run: (c, a) => {
      const s = c.s, film = a.film || filmOf(s, a), list = named(film.scenes);
      return [O.set(['film'], { linked: true, master: copy(film.master || {}) }), ...s.sections.flatMap((_, i) => { const shot = list[i % list.length]; return [O.set(['sections', i, 'picture'], copy(shot)), O.set(['sections', i, 'entrance'], copy(shot.trans || plain(i).trans))]; })];
    } },
  { id: 'film.look', args: { look: 'str?', seed: 'int?' }, writes: ['film', 'sections.*.picture', 'sections.*.entrance'], label: 'THE LOOK OF THE FILM', short: 'LOOK', icon: 'pVid', when: (c, a) => c.s.sections.length > 0 && (a.look == null || !!A.film.lookOf(a.look)), whyNot: c => c.s.sections.length ? 'There is no such look. There are ' + A.film.LOOKS.map((/** @type {any} */ l) => l.id).join(', ') : 'The song has no sections yet. Add a scene to it first',
    tip: 'Another look for the whole film: its pictures, colours and letters, part by part. The same look again, or none: other pictures in it. What you changed by hand stays', gen: (c, r) => ({ look: A.film.LOOKS[Math.floor(r() * A.film.LOOKS.length)].id }),
    run: (c, a) => {
      const f = linked(c.s) && c.s.film || {}, now = f.look || A.film.fits(c.s).look.id, look = a.look || now, seed = a.seed != null ? a.seed : look === now ? (f.seed || 0) + 1 : 0;
      // (a film that was put in whole has pictures of its own in each section: they make way)
      return [O.set(['film'], { ...f, linked: true, look, seed }), ...c.s.sections.flatMap((/** @type {any} */ x, i) => (x.picture?.objects ? [O.set(['sections', i, 'picture'], null), O.set(['sections', i, 'entrance'], null)] : []))];
    } },
  { id: 'film.words', args: { title: 'str?', end: 'str?' }, writes: ['film'], label: 'THE WORDS OF THE FILM', short: 'WORDS', icon: 'shText', when: (c, a) => linked(c.s) && (a.title != null || a.end != null), whyNot: c => linked(c.s) ? 'Say what it says at the start (title) or at the end (end)' : 'This is for a film that follows the music',
    tip: 'What stands over the start of the film and over its end. With nothing said it is the name of the song', gen: () => ({ title: 'HELLO', end: 'GOODBYE' }), run: (c, a) => [O.set(['film'], { linked: true, ...c.s.film, ...(a.title != null ? { title: a.title.slice(0, 80) } : {}), ...(a.end != null ? { end: a.end.slice(0, 80) } : {}) })] },
  { id: 'film.shape', args: { shape: 'str' }, writes: ['film'], label: 'THE SHAPE OF THE PICTURE', short: 'SHAPE', noIcon: 'its outline', when: (c, a) => SHAPES.includes(a.shape), whyNot: 'A film is WIDE, TALL or SQUARE', on: (c, a) => ((c.s.film || {}).shape || 'WIDE') === a.shape, tip: 'Wide for a screen, tall for a phone held upright, or square. Every picture and all the words fit themselves to it', gen: () => ({ shape: 'TALL' }),
    run: (c, a) => [O.set(['film'], { ...(c.s.film || (linked(c.s) ? { linked: true } : filmOf(c.s, a))), shape: a.shape })] },
  // its scenes
  { ...base, id: 'film.add', args: { ...base.args, scene: 'obj?' }, writes: ['film', 'scenes', 'sections', 'automation'], label: 'ADD SCENE', icon: 'plus', when: (c, a) => has(c, a) && (linked(c.s) ? E.sceneRoom(c.s) && c.s.sections.length < 512 : count(c.s, a) < MOST), whyNot: (c, a) => !has(c, a) ? WHY : linked(c.s) && !E.sceneRoom(c.s) ? E.SCENES_FULL : 'The film has ' + MOST + ' scenes at most', tip: 'A new scene after this one. A film that follows the music gets a section with it',
    run: (c, a) => {
      const all = shots(c.s, a), n = named([...all, a.scene ? { ...a.scene, id: '', objects: things(a.scene).map((/** @type {any} */ o) => ({ ...o, id: '' })) } : plain(all.length)]).pop();
      if (!linked(c.s)) { const l = copy(all); l.splice(a.i + 1, 0, n); return strip(c, a, l); }
      const ops = E.copySection(c.s, a.i); return ops.length ? ops.concat(O.set(['sections', a.i + 1, 'picture'], a.scene ? n : null)) : [];
    } },
  { ...base, id: 'film.duplicate', writes: ['film'], label: 'COPY SCENE', icon: 'dup', when: (c, a) => !linked(c.s) && has(c, a) && count(c.s, a) < MOST, whyNot: alone, tip: 'The same scene again, after this one',
    run: (c, a) => { const l = copy(filmOf(c.s, a).scenes), x = l[a.i], n = named([...l, { ...copy(x), id: '', name: window.S88Names.copyName({ scenes: l }, x.name), objects: things(x).map((/** @type {any} */ o) => ({ ...o, id: '' })) }]).pop(); l.splice(a.i + 1, 0, n); return strip(c, a, l); } },
  { ...base, id: 'film.remove', writes: ['film'], label: 'REMOVE SCENE', icon: 'trash', when: (c, a) => !linked(c.s) && has(c, a) && count(c.s, a) > 1, whyNot: (c, a) => !linked(c.s) && has(c, a) ? 'A film keeps one scene at least' : alone(c, a), needs: second, tip: 'Take a scene out of the film',
    run: (c, a) => strip(c, a, copy(filmOf(c.s, a).scenes).filter((/** @type {any} */ _, /** @type {number} */ i) => i !== a.i)) },
  { ...base, id: 'film.move', args: { ...base.args, to: 'int' }, writes: ['film'], label: 'MOVE SCENE', icon: 'hand', when: (c, a) => !linked(c.s) && has(c, a) && a.to >= 0 && a.to < count(c.s, a) && a.to !== a.i, whyNot: alone, needs: second, tip: 'Move a scene along the film', gen: () => ({ i: 0, to: 1 }),
    run: (c, a) => { const l = copy(filmOf(c.s, a).scenes), [x] = l.splice(a.i, 1); l.splice(a.to, 0, x); return strip(c, a, l); } },
  { ...base, id: 'film.set', args: { ...base.args, set: 'obj' }, writes: ['film', 'scenes', 'sections.*.picture'], label: 'EDIT SCENE', icon: 'pencil', when: (c, a) => has(c, a) && only(a.set, SCENE) && !(linked(c.s) && 'bars' in a.set), whyNot: (c, a) => !has(c, a) ? WHY : linked(c.s) && a.set && 'bars' in a.set ? MUSIC : 'A scene has ' + SCENE.join(', '), tip: 'A scene\'s name, its background (bg), its colour in the lists and how many bars it lasts. film.spread colours the pictures of every scene', gen: (c, r) => linked(c.s) ? { i: 0, set: { bg: '#141006' } } : { i: 0, set: { bars: 1 + Math.floor(r() * 8) } },
    run: (c, a) => {
      const { name, ...set } = a.set, n = { ...copy(shotAt(c.s, a)), ...set }, link = linked(c.s);
      if ('bars' in set) {
        n.bars = clamp(Math.round(Number(set.bars) || 1), 1, BARS);
        // Keep every clip and its keys inside the scene when its length shrinks.
        const all = n.bars * 4, least = A.film.LEAST || 1 / 16;
        n.objects = things(n).filter((/** @type {any} */ o) => (Number(o.at) || 0) < all - least + 1e-6).map((/** @type {any} */ o) => {
          const at = Math.max(0, Number(o.at) || 0);
          const len = o.len > 0 ? Math.min(o.len, all - at) : all - at;
          if (o.len > 0 && at + o.len > all) o.len = Math.round(len * 1e4) / 1e4;
          if (o.keys && o.keys.length && A.film.clipKeys) o.keys = A.film.clipKeys(o, o.keys, len);
          return o;
        });
      }
      if (name != null && !link) n.name = String(name).slice(0, 28);
      const ops = Object.keys(set).length || !link ? put(c, a, n) : [];
      return name != null && link ? ops.concat(O.set(['scenes', E.sceneIndex(c.s, c.s.sections[a.i].scene), 'name'], String(name).slice(0, 24))) : ops;
    } },
  { ...base, id: 'film.change', args: { ...base.args, set: 'obj' }, writes: ['film', 'sections.*.entrance'], label: 'HOW IT COMES IN', short: 'CHANGE', noIcon: 'its picture', when: (c, a) => has(c, a) && only(a.set, CHANGE) && wipeSet(a.set.set) && !noMode(a.set.mode), whyNot: (c, a) => !has(c, a) ? WHY : a.set && noMode(a.set.mode) ? `There is no change ${a.set.mode}. There are ${A.filmStock.MODES.join(', ')}` : only(a.set, CHANGE) ? 'A wipe\'s own settings (set) are numbers and words, by name' : 'A change has ' + CHANGE.join(', '), tip: 'The change a scene comes in with: its kind (mode), the beats it takes, its soft edge, its line (border, bcol), its angle, whether it goes backward (rev), and a glitch wipe\'s own settings (set)', gen: (c, r) => ({ i: 0, set: { mode: r() < 0.5 ? 'CROSSFADE' : 'CUT', beats: 1 + Math.floor(r() * 4) } }),
    run: (c, a) => { const x = shotAt(c.s, a), sec = linked(c.s) && c.s.sections[a.i], n = changed((sec && sec.entrance) || x.trans || plain(a.i).trans, a.set); return sec ? [...own(c.s), O.set(['sections', a.i, 'entrance'], n)] : put(c, a, { ...copy(x), trans: n }); } },
  { ...base, id: 'film.reset', args: { ...base.args, id: 'str?' }, writes: ['sections.*.picture', 'sections.*.entrance'], label: 'AS IT WAS MADE', short: 'AS MADE', icon: 'undo', when: (c, a) => linked(c.s) && has(c, a) && (a.id == null ? !!(c.s.sections[a.i].picture || c.s.sections[a.i].entrance) : byHand(c.s.sections[a.i].picture, a.id)), whyNot: (c, a) => !has(c, a) ? WHY : !linked(c.s) ? 'This is for a film that follows the music' : a.id == null ? 'You have changed nothing in this scene' : 'You have not changed ' + a.id + ' in this scene', tip: 'Take back all that you changed in this scene, or in one thing of it (id)', gen: () => ({ i: 0 }),
    run: (c, a) => a.id != null ? [O.set(['sections', a.i, 'picture'], without(c.s.sections[a.i].picture, a.id))] : [O.set(['sections', a.i, 'picture'], null), O.set(['sections', a.i, 'entrance'], null)] },
  { ...base, id: 'film.layer', args: { ...base.args, layer: 'int', on: 'bool?' }, label: 'SHOW A LAYER', short: 'LAYER', icon: 'layers', when: (c, a) => has(c, a) && a.layer >= 0 && a.layer < LAYERS, whyNot: (c, a) => has(c, a) ? 'A scene has four layers, 0 at the front' : WHY, on: (c, a) => !((((shotAt(c.s, a) || {}).layers || [])[a.layer] || {}).mute), tip: 'Show or hide everything on one of a scene\'s four layers', gen: (c, r) => ({ i: 0, layer: Math.floor(r() * LAYERS) }),
    run: (c, a) => { const n = copy(shotAt(c.s, a)); if (!n.layers || n.layers.length !== LAYERS) n.layers = [0, 1, 2, 3].map(() => ({})); const l = n.layers[a.layer]; l.mute = a.on == null ? !l.mute : !a.on; return put(c, a, n); } },
  // the things in a scene
  { ...base, id: 'film.put', args: { ...base.args, thing: 'obj' }, label: 'ADD TO THE SCENE', short: 'ADD', icon: 'plus', when: (c, a) => has(c, a) && !!a.thing && !!a.thing.kind && !A.filmStock.unknown(a.thing) && things(shotAt(c.s, a)).length < THINGS, whyNot: (c, a) => !has(c, a) ? WHY : a.thing && a.thing.kind ? A.filmStock.unknown(a.thing) || 'A scene holds ' + THINGS + ' things at most' : 'Say what kind of thing it is', tip: 'Put a thing in a scene, over the others of its layer: words, a photo, a clip, or a pattern (kind), and its settings', gen: () => ({ i: 0, thing: { kind: 'TEXT', name: 'Words', text: 'HELLO', layer: 0 } }),
    run: (c, a) => inScene(c, a, l => {
      const taken = !a.thing.id || shots(c.s, a).some(x => placeOf(x, String(a.thing.id)) >= 0);
      const item = { layer: 0, visible: true, ...copy(a.thing), id: taken ? fresh(shots(c.s, a), 'o')() : a.thing.id };
      const all = beatsOf(c.s, a), least = A.film.LEAST || 1 / 16;
      item.layer = clamp(Math.round(Number(item.layer) || 0), 0, LAYERS - 1);
      if (item.at != null) item.at = Math.round(clamp(Number(item.at) || 0, 0, Math.max(0, all - (item.len > 0 ? Math.min(all, item.len) : least))) * 1e4) / 1e4; // (all of it is in the scene)
      const at = item.at || 0;
      if (item.len != null && item.len > 0) item.len = Math.round(clamp(Number(item.len), least, all - at) * 1e4) / 1e4;
      if (item.keys && item.keys.length && A.film.clipKeys) item.keys = A.film.clipKeys(item, item.keys, item.len > 0 ? item.len : all - at);
      l.push(item);
    }) },
  { ...thing, id: 'film.thingDuplicate', label: 'COPY THING', icon: 'dup', tip: 'Another like it, a little to one side',
    run: (c, a) => inScene(c, a, (l, at) => { const n = copy(l[at]); n.id = fresh(shots(c.s, a), 'o')(); n.name = String(n.name || 'Thing').slice(0, 23) + ' Copy'; for (const q of [n.start, n.end]) if (q && q.w < 90) { q.x = clamp(q.x + 6, 0, 100); q.y = clamp(q.y + 6, 0, 100); } l.splice(at + 1, 0, n); }) },
  { ...thing, id: 'film.thingRemove', label: 'REMOVE THING', icon: 'trash', tip: 'Take a thing out of the scene', run: (c, a) => inScene(c, a, (l, at) => { l.splice(at, 1); }) },
  { ...thing, id: 'film.thingOrder', args: { ...thing.args, dir: 'int' }, label: (c, a) => (a.dir < 0 ? 'BACK' : 'FORWARD'), icon: (c, a) => (a.dir < 0 ? 'down' : 'up'), tip: 'Bring a thing over the others (1), or put it behind them (-1). Past the last of its layer it goes on to the next', gen: (c, r) => { const g = thing.gen(c); return g && { ...g, dir: r() < 0.5 ? 1 : -1 }; },
    run: (c, a) => { const n = copy(shotAt(c.s, a)); return order(n, a.id, a.dir < 0 ? -1 : 1) ? put(c, a, n) : []; } },
  { ...thing, id: 'film.thingShow', args: { ...thing.args, on: 'bool?' }, label: 'SHOW OR HIDE', noIcon: 'an eye', on: (c, a) => { const x = shotAt(c.s, a), o = things(x)[placeOf(x, a.id)]; return !!o && o.visible !== false; }, tip: 'Show a thing, or hide it', run: (c, a) => inScene(c, a, (l, at) => { l[at].visible = a.on == null ? l[at].visible === false : a.on; }) },
  { ...thing, id: 'film.thingSet', args: { ...thing.args, set: 'obj' }, label: 'EDIT THING', noIcon: 'settings', when: (c, a) => hasThing(c, a) && !!a.set && Object.keys(a.set).length > 0 && !('id' in a.set) && !A.filmStock.unknown(a.set), whyNot: (c, a) => (hasThing(c, a) && a.set && A.filmStock.unknown(a.set)) || (hasThing(c, a) ? 'Say which settings (set). A thing keeps its id' : thing.whyNot(c, a)), tip: 'Settings of a thing: where it is at the start and at the end (start, end: x, y, scale, rot, opacity), its color, blend, react, text, speed, fadeIn, fadeOut and the rest of its kind\'s', gen: (c, r) => { const g = thing.gen(c); return g && { ...g, set: { fadeIn: Math.floor(r() * 4) } }; },
    run: (c, a) => inScene(c, a, (l, at) => { l[at] = merged(l[at], a.set); }, Object.keys(a.set)) },
  { ...thing, id: 'film.thingSwap', args: { ...thing.args, thing: 'obj' }, label: 'CHANGE THING', icon: 'link', when: (c, a) => hasThing(c, a) && !!a.thing && !!a.thing.kind && !A.filmStock.unknown(a.thing), whyNot: (c, a) => !hasThing(c, a) ? thing.whyNot(c, a) : a.thing && a.thing.kind ? A.filmStock.unknown(a.thing) : 'Say what kind of thing it is', tip: 'Put another thing in the place of one. Where it stands, its colour and how it comes and goes stay', gen: c => { const g = thing.gen(c); return g && { ...g, thing: { kind: 'RING', name: 'Ring' } }; },
    run: (c, a) => inScene(c, a, (l, at) => { l[at] = swapped(l[at], a.thing); }) },
]);
})();
