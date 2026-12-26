// STELLATE 88 song kernel: what a new scene is called (docs/STELLATE88.md section 11, "Scene names"). A scene the
// machine makes (the v2 migration, + SCENE, + SECTION) is named for what it does in the song: INTRO, VERSE, BUILD,
// CHORUS (DROP, PEAK), BREAK, BREAKDOWN, FILL, OUTRO or LOOP, from how many tracks play in it, how full their patterns
// are, whether the drums play, and where it sits. src/stellate88/Song3.cpp (sceneNames) is the same algorithm, integer
// arithmetic only, so the screen and the engine name a migrated song alike. Pure; defines window.S88Names (and
// module.exports in node).
(function (root) {
'use strict';
const N = /** @type {S88NamesApi} */ ({});
/** @param {any} x @returns {x is Record<string, any>} */
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
/** @param {any} x @param {number} d @returns {number} */
const int = (x, d) => typeof x === 'boolean' ? +x : typeof x === 'number' && isFinite(x) ? (x < 0 ? -Math.round(-x) : Math.round(x)) : d; // (Json::integer)

// a scene's music: n tracks playing notes, fill (their notes per step, x64, floored per track and summed), drums
N.measure = (song, sc) => {
  const tracks = Array.isArray(song.tracks) ? song.tracks : [], pats = isObj(sc) && Array.isArray(sc.pats) ? sc.pats : [];
  let n = 0, fill = 0, drums = false;
  pats.forEach((pj, t) => {
    const p = int(pj, -1), tr = tracks[t];
    if (p < 0 || !isObj(tr) || !Array.isArray(tr.patterns) || !isObj(tr.patterns[p])) return;
    const q = tr.patterns[p], notes = Array.isArray(q.notes) ? q.notes.length : 0;
    if (!notes) return;
    ++n; fill += Math.floor(notes * 64 / Math.max(1, int(q.len, 16)));
    if (int(tr.mode, 0) === 3) drums = true;
  });
  return { n, fill, drums };
};
// the densest part's word: the band's form says the genre's (a DANCE plan has DROPs, a SONG plan CHORUSes, any other
// form, an ARC, a HEAD, a chant, a PEAK); a song without one has a CHORUS
N.peakWord = song => {
  const form = isObj(song.band) && Array.isArray(song.band.form) ? song.band.form : [];
  const roles = form.map(f => isObj(f) && typeof f.role === 'string' ? f.role : '');
  return roles.includes('DROP') ? 'DROP' : roles.includes('CHORUS') ? 'CHORUS' : form.length ? 'PEAK' : 'CHORUS';
};
// the role of every section, and of each scene not in the song (by its music alone)
N.roles = (song, extra = []) => {
  const scenes = Array.isArray(song.scenes) ? song.scenes : [], secs = (Array.isArray(song.sections) ? song.sections : []).filter(x => isObj(x) && scenes.some(sc => isObj(sc) && sc.id === x.scene));
  /** @type {Map<string, SceneMeasure>} */ const byId = new Map(); scenes.forEach(sc => { if (isObj(sc) && !byId.has(sc.id)) byId.set(sc.id, N.measure(song, sc)); });
  const m = secs.map(x => /** @type {SceneMeasure} */ (byId.get(x.scene))), em = extra.map(id => byId.get(id) || { n: 0, fill: 0, drums: false });
  let maxN = 0, maxF = 0, anyDrums = false;
  for (const x of m.concat(em)) { maxN = Math.max(maxN, x.n); maxF = Math.max(maxF, x.fill); anyDrums = anyDrums || x.drums; }
  const peak = N.peakWord(song), distinct = new Set(secs.map(x => x.scene)).size;
  /** @param {number} k */
  const len = k => Math.max(1, int(secs[k].bars, 1)) * Math.max(1, int(secs[k].repeat, 1));
  const anyLong = secs.some((x, k) => len(k) > 1);
  /** @param {SceneMeasure} a @param {SceneMeasure} b */
  const less = (a, b) => a.n < b.n || (a.n === b.n && a.fill < b.fill);
  // the body: the middle section by (tracks, fill), the lower one of two; dense is above it, near the most tracks and
  // the fullest (a song as dense all through is all body)
  const order = m.slice().sort((a, b) => less(a, b) ? -1 : less(b, a) ? 1 : 0), mid = order.length ? order[(order.length - 1) >> 1] : { n: 0, fill: 0, drums: false };
  /** @param {SceneMeasure} x */
  const dense = x => x.n > 0 && x.n * 4 >= maxN * 3 && x.fill * 8 >= maxF * 7 && less(mid, x);
  /** @param {SceneMeasure} x */
  const sparse = x => x.n * 2 <= maxN;
  /** @param {SceneMeasure} x */
  const byMusic = x => maxN === 0 ? 'VERSE' : dense(x) ? peak : anyDrums && !x.drums ? 'BREAKDOWN' : sparse(x) ? 'BREAK' : 'VERSE';
  // the neighbours, a one-bar section (a fill) passed over when a longer one is there
  /** @param {number} k @param {number} d */
  const near = (k, d) => { let first = -1; for (let j = k + d; j >= 0 && j < secs.length; j += d) { if (first < 0) first = j; if (len(j) > 1) return j; } return first; };
  const sec = secs.map((x, k) => {
    const me = m[k], last = secs.length - 1, p = near(k, -1), nx = near(k, 1);
    if (distinct <= 1 && !extra.length) return 'LOOP';
    if (maxN === 0) return 'VERSE';
    if (k === 0 && nx >= 0 && less(me, m[nx])) return 'INTRO';
    if (k === last && p >= 0 && (sparse(me) || less(me, m[p]) || (len(k) === 1 && anyLong))) return 'OUTRO';
    if (k > 0 && len(k) === 1 && anyLong) return 'FILL';
    if (dense(me)) return peak;
    if (p >= 0 && nx >= 0 && less(m[p], me) && less(me, m[nx]) && (sparse(m[p]) || dense(m[nx]))) return 'BUILD';
    if (anyDrums && !me.drums) return 'BREAKDOWN';
    if (sparse(me)) return 'BREAK';
    return 'VERSE';
  });
  const alone = extra.map((id, i) => !secs.length && scenes.length <= 1 ? 'LOOP' : byMusic(em[i]));
  return { sec, secs, alone };
};
// names for the scenes ids (new ones, in the song already or not): each its first section's role (a scene in no section:
// its music's), a role taken numbered (VERSE, VERSE 2, ...), unique against every other scene's name, at most 16
// characters. ids in the order given; returns the names in that order.
N.sceneNames = (song, ids) => {
  const scenes = Array.isArray(song.scenes) ? song.scenes : [], want = new Set(ids);
  const R0 = N.roles(song, ids.filter(id => !(song.sections || []).some(x => isObj(x) && x.scene === id)));
  /** @type {Map<string, string>} */ const role = new Map();
  R0.secs.forEach((x, k) => { if (want.has(x.scene) && !role.has(x.scene)) role.set(x.scene, R0.sec[k]); });
  ids.filter(id => !role.has(id)).forEach((id, i) => role.set(id, R0.alone[i] || 'VERSE'));
  const used = new Set(scenes.filter(sc => isObj(sc) && !want.has(sc.id)).map(sc => typeof sc.name === 'string' ? sc.name : ''));
  return ids.map(id => {
    const base = role.get(id) || 'VERSE';
    let name = base;
    for (let i = 2; used.has(name); ++i) name = (base + ' ' + i).slice(0, 16);
    used.add(name);
    return name;
  });
};
// the name of one new scene: pats, placed as a section at `at` (bars long) or, at < 0, not in the song
N.nameFor = (song, pats, at = -1, bars = 4) => {
  const id = '\u0000new', scenes = (song.scenes || []).concat([{ id, pats }]);
  const sections = (song.sections || []).slice();
  if (at >= 0) sections.splice(Math.min(at, sections.length), 0, { scene: id, bars });
  return N.sceneNames(Object.assign({}, song, { scenes, sections }), [id])[0];
};
// a name made by hand or by an old machine that says nothing (SCENE 3, PART C, A)
N.generic = name => /^(SCENE \d+|PART [A-Z]|[A-Z])$/.test(String(name || '').trim());
// a copy of a scene: its name with the next number that is free (VERSE: VERSE 2, VERSE 2: VERSE 3). What a long part was cut into (VERSE/2)
// and the mark of one with pads of its own (VERSE *) are not in the copy's name
N.copyName = (song, name) => {
  const used = new Set((song.scenes || []).map(sc => sc.name)), own = String(name || 'SCENE').replace(/(\/\d+| \*)+$/, ''), at = +(/ (\d+)$/.exec(own) || [0, 1])[1];
  const base = own.replace(/ \d+$/, '').trim() || 'SCENE';
  // (24 letters is the most a name may have: the words give way, never the number)
  const numbered = (/** @type {number} */ i) => { const end = ' ' + i; return base.slice(0, 24 - end.length).trimEnd() + end; };
  let i = at + 1; while (used.has(numbered(i))) ++i;
  return numbered(i);
};

root.S88Names = N;
if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
