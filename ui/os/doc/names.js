// STELLATE 88 song kernel: what a new scene is called (docs/STELLATE88.md section 11, "Scene names"). A scene the
// machine makes (the v2 migration, + SCENE, + SECTION) is named for what it does in the song: INTRO, VERSE, BUILD,
// CHORUS (DROP, PEAK), BREAK, BREAKDOWN, FILL, OUTRO or LOOP, from how many tracks play in it, how full their patterns
// are, whether the drums play, and where it sits. src/stellate88/Song3.cpp (sceneNames) is the same algorithm, integer
// arithmetic only, so the screen and the engine name a migrated song alike. Pure; defines window.S88Names (and
// module.exports in node).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} x @returns {x is object} */
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
/** @param {unknown} o @param {string} k @returns {unknown} */
const prop = (o, k) => (isObj(o) ? Object.getOwnPropertyDescriptor(o, k)?.value : undefined);
/** @param {unknown} x @param {number} d @returns {number} */
const int = (x, d) => typeof x === 'boolean' ? +x : typeof x === 'number' && isFinite(x) ? (x < 0 ? -Math.round(-x) : Math.round(x)) : d; // (Json::integer)

/** a scene's music: n tracks playing notes, fill (their notes per step, x64, floored per track and summed), drums
 * @type {S88NamesApi['measure']} */
const measure = (song, sc) => {
  const tracks = Array.isArray(song.tracks) ? song.tracks : [];
  const rawPats = prop(sc, 'pats');
  const pats = Array.isArray(rawPats) ? rawPats : [];
  let n = 0, fill = 0, drums = false;
  pats.forEach((pj, t) => {
    const p = int(pj, -1), tr = tracks[t];
    const patterns = prop(tr, 'patterns');
    if (p < 0 || !Array.isArray(patterns)) return;
    const q = patterns[p];
    if (!isObj(q)) return;
    const rawNotes = prop(q, 'notes');
    const notes = Array.isArray(rawNotes) ? rawNotes.length : 0;
    if (!notes) return;
    ++n; fill += Math.floor(notes * 64 / Math.max(1, int(prop(q, 'len'), 16)));
    if (int(prop(tr, 'mode'), 0) === 3) drums = true;
  });
  return { n, fill, drums };
};

/** the densest part's word: the band's form says the genre's (a DANCE plan has DROPs, a SONG plan CHORUSes, any other
 * form, an ARC, a HEAD, a chant, a PEAK); a song without one has a CHORUS
 * @type {S88NamesApi['peakWord']} */
const peakWord = song => {
  const rawForm = prop(song.band, 'form');
  const form = Array.isArray(rawForm) ? rawForm : [];
  const rolesList = form.map(f => { const r = prop(f, 'role'); return typeof r === 'string' ? r : ''; });
  return rolesList.includes('DROP') ? 'DROP' : rolesList.includes('CHORUS') ? 'CHORUS' : form.length ? 'PEAK' : 'CHORUS';
};

/** @typedef {{ scene: string, bars?: unknown, repeat?: unknown }} RawSectionEntry */
/** @param {unknown} x @returns {x is RawSectionEntry} */
const isSectionEntry = x => isObj(x) && typeof prop(x, 'scene') === 'string';

/** the role of every section, and of each scene not in the song (by its music alone)
 * @type {S88NamesApi['roles']} */
const roles = (song, extra = []) => {
  const scenes = Array.isArray(song.scenes) ? song.scenes : [];
  /** @type {Set<string>} */
  const sceneIds = new Set();
  /** @type {Map<string, SceneMeasure>} */
  const byId = new Map();
  for (const sc of scenes) {
    const id = prop(sc, 'id');
    if (typeof id === 'string') {
      sceneIds.add(id);
      if (!byId.has(id)) byId.set(id, measure(song, sc));
    }
  }
  const rawSecs = Array.isArray(song.sections) ? song.sections : [];
  /** @type {RawSectionEntry[]} */
  const secs = rawSecs.filter(x => isSectionEntry(x) && sceneIds.has(x.scene));
  const empty = { n: 0, fill: 0, drums: false };
  const m = secs.map(x => byId.get(x.scene) ?? empty);
  const em = extra.map(id => byId.get(id) ?? empty);
  let maxN = 0, maxF = 0, anyDrums = false;
  for (const x of m.concat(em)) { maxN = Math.max(maxN, x.n); maxF = Math.max(maxF, x.fill); anyDrums = anyDrums || x.drums; }
  const peak = peakWord(song), distinct = new Set(secs.map(x => x.scene)).size;
  /** @param {number} k */
  const len = k => Math.max(1, int(secs[k]?.bars, 1)) * Math.max(1, int(secs[k]?.repeat, 1));
  const anyLong = secs.some((_, k) => len(k) > 1);
  /** @param {SceneMeasure} a @param {SceneMeasure} b */
  const less = (a, b) => a.n < b.n || (a.n === b.n && a.fill < b.fill);
  const order = m.slice().sort((a, b) => less(a, b) ? -1 : less(b, a) ? 1 : 0);
  const mid = order[(order.length - 1) >> 1] ?? empty;
  /** @param {SceneMeasure} x */
  const dense = x => x.n > 0 && x.n * 4 >= maxN * 3 && x.fill * 8 >= maxF * 7 && less(mid, x);
  /** @param {SceneMeasure} x */
  const sparse = x => x.n * 2 <= maxN;
  /** @param {SceneMeasure} x */
  const byMusic = x => maxN === 0 ? 'VERSE' : dense(x) ? peak : anyDrums && !x.drums ? 'BREAKDOWN' : sparse(x) ? 'BREAK' : 'VERSE';
  /** @param {number} k @param {number} d */
  const near = (k, d) => { let first = -1; for (let j = k + d; j >= 0 && j < secs.length; j += d) { if (first < 0) first = j; if (len(j) > 1) return j; } return first; };
  const sec = secs.map((_, k) => {
    const me = m[k] ?? empty, last = secs.length - 1, p = near(k, -1), nx = near(k, 1);
    const mp = p >= 0 ? (m[p] ?? empty) : empty, mnx = nx >= 0 ? (m[nx] ?? empty) : empty;
    if (distinct <= 1 && !extra.length) return 'LOOP';
    if (maxN === 0) return 'VERSE';
    if (k === 0 && nx >= 0 && less(me, mnx)) return 'INTRO';
    if (k === last && p >= 0 && (sparse(me) || less(me, mp) || (len(k) === 1 && anyLong))) return 'OUTRO';
    if (k > 0 && len(k) === 1 && anyLong) return 'FILL';
    if (dense(me)) return peak;
    if (p >= 0 && nx >= 0 && less(mp, me) && less(me, mnx) && (sparse(mp) || dense(mnx))) return 'BUILD';
    if (anyDrums && !me.drums) return 'BREAKDOWN';
    if (sparse(me)) return 'BREAK';
    return 'VERSE';
  });
  const alone = extra.map((_, i) => !secs.length && scenes.length <= 1 ? 'LOOP' : byMusic(em[i] ?? empty));
  return { sec, secs, alone };
};

/** @type {S88NamesApi['sceneNames']} */
const sceneNames = (song, ids) => {
  const scenes = Array.isArray(song.scenes) ? song.scenes : [], want = new Set(ids);
  const R0 = roles(song, ids.filter(id => !(song.sections || []).some(x => isObj(x) && prop(x, 'scene') === id)));
  /** @type {Map<string, string>} */ const role = new Map();
  R0.secs.forEach((x, k) => { if (want.has(x.scene) && !role.has(x.scene)) role.set(x.scene, R0.sec[k] ?? 'VERSE'); });
  ids.filter(id => !role.has(id)).forEach((id, i) => role.set(id, R0.alone[i] || 'VERSE'));
  const used = new Set(scenes.filter(sc => { const id = prop(sc, 'id'); return typeof id === 'string' && !want.has(id); }).map(sc => { const nm = prop(sc, 'name'); return typeof nm === 'string' ? nm : ''; }));
  return ids.map(id => {
    const base = role.get(id) || 'VERSE';
    let name = base;
    for (let i = 2; used.has(name); ++i) name = (base + ' ' + i).slice(0, 16);
    used.add(name);
    return name;
  });
};

/** @type {S88NamesApi['nameFor']} */
const nameFor = (song, pats, at = -1, bars = 4) => {
  const id = '\u0000new', scenes = (song.scenes || []).concat([{ id, pats }]);
  const sections = (song.sections || []).slice();
  if (at >= 0) sections.splice(Math.min(at, sections.length), 0, { scene: id, bars });
  return sceneNames(Object.assign({}, song, { scenes, sections }), [id])[0] ?? 'VERSE';
};

/** @type {S88NamesApi['generic']} */
const generic = name => /^(SCENE \d+|PART [A-Z]|[A-Z])$/.test(String(name || '').trim());

/** @type {S88NamesApi['copyName']} */
const copyName = (song, name) => {
  const used = new Set((song.scenes || []).map(sc => prop(sc, 'name')));
  const own = String(name || 'SCENE').replace(/(\/\d+| \*)+$/, '');
  const match = / (\d+)$/.exec(own);
  const at = match ? +(match[1] ?? 1) : 1;
  const base = own.replace(/ \d+$/, '').trim() || 'SCENE';
  const numbered = (/** @type {number} */ i) => { const end = ' ' + i; return base.slice(0, 24 - end.length).trimEnd() + end; };
  let i = at + 1; while (used.has(numbered(i))) ++i;
  return numbered(i);
};

/** @type {S88NamesApi} */
const N = { measure, peakWord, roles, sceneNames, nameFor, generic, copyName };
root.S88Names = N;
if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
