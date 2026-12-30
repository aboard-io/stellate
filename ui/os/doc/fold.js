// STELLATE 88 song kernel: the fold-down (docs/STELLATE88.md section 22). The engine has thirty-two tracks; a song saved
// with more is folded into that many as it loads, so its music is kept where it can be:
//   PADS     a drum track whose pads fit in another drum track's free pads plays from there (its patterns merged
//            into that track's, its level put into the pads' trims);
//   SOUND    a track that rests wherever another (of the same mode) plays moves onto that track as a sound: its
//            patterns join that track's, its sound becomes one of that track's, and each section switches with a sound change;
//   DROPPED  else the track that plays the fewest bars goes.
// What happened is song.fold: [{ name, how, into }]. Pure and deterministic; a song of that many or fewer comes back
// as it is. src/stellate88/Fold.cpp does the same for the engine (tests/ui/kernel.js checks they agree).
// Defines window.S88Fold (and module.exports in node).
(function (root) {
'use strict';
const MAX = 32, MAX_PATS = 64, MAX_SOUNDS = 15;
/** @type {<T>(x: T) => T} */
const clone = x => JSON.parse(JSON.stringify(x));
/** @type {(a: number, b: number) => number} */
const gcd = (a, b) => b ? gcd(b, a % b) : a;
/** @param {number} a @param {number} b */
const lcm = (a, b) => a / gcd(a, b) * b;
/** @param {number} lb @param {number} la */
const dB = (lb, la) => 20 * Math.log10(Math.max(0.1, lb) / Math.max(0.1, la));
/** @param {number} x */
const round1 = x => Math.round(x * 10) / 10;
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/** @type {S88FoldApi['fold']} */
function fold(song, most = MAX) {
  if (!song || !Array.isArray(song.tracks) || song.tracks.length <= most) return song;
  const s = clone(song);
  /** @type {Track[]} */
  const tracks = Array.isArray(s.tracks) ? s.tracks : (s.tracks = []);
  /** @type {Scene[]} */
  const scenes = Array.isArray(s.scenes) ? s.scenes : (s.scenes = []);
  /** @type {Section[]} */
  const sections = Array.isArray(s.sections) ? s.sections : (s.sections = []);
  /** @type {FoldReport[]} */ const report = [];
  /** @param {string} id */
  const sceneIdx = id => scenes.findIndex(x => x.id === id);
  // the scenes the song plays (a song without sections: every scene)
  const used = () => { const u = new Set(sections.map(x => sceneIdx(x.scene)).filter(k => k >= 0)); return sections.length ? u : new Set(scenes.map((_, k) => k)); };
  /** @param {number} t @param {number} k @returns {number} */
  const pat = (t, k) => { const sc = scenes[k], p = sc && Array.isArray(sc.pats) ? sc.pats[t] : -1; return p != null && p >= 0 && tracks[t]?.patterns[p] ? p : -1; };
  /** @param {Pattern | undefined} p */
  const sounds = p => !!p && ((p.notes || []).length > 0 || (p.mangles || []).length > 0 || (p.subs || []).length > 0);
  /** @param {number} t @param {number} k */
  const plays = (t, k) => { const p = pat(t, k); return p >= 0 && sounds(tracks[t]?.patterns[p]); };
  /** @param {number} t @returns {number} */
  const level = t => tracks[t]?.level != null ? tracks[t].level : 80;
  /** @param {number} t @returns {Sound[]} */
  const soundsOf = t => { const list = tracks[t]?.sounds; return Array.isArray(list) ? list : []; };
  /** @param {Section} x @param {number} t @returns {number} */
  const pcOf = (x, t) => { const v = Array.isArray(x.pc) ? x.pc[t] : undefined; return v != null ? v : -1; };
  // a track's sound in each section, chased from the start (sound 0 there)
  /** @param {number} t @returns {number[]} */
  const chase = t => { let now = 0; return sections.map(x => { const v = pcOf(x, t); if (v >= 0) now = v; return now; }); };
  /** @param {Patch} p @param {number} d @returns {Patch} */
  const trim = (p, d) => { p.gain = round1(clamp((p.gain || 0) + d, -24, 24)); return p; };
  // (a kit's length and the pad a note plays: as M.padsOf and M.padOf; two tracks fold only without other sounds, so the
  // track's own kit is the longest)
  /** @param {number} t */
  const kitLen = t => Math.max(8, Math.min(16, (tracks[t]?.kit || []).length));
  /** @param {number} n @param {number} len */
  const padOf = (n, len) => ((n % len) + len) % len;
  /** @param {number} t @returns {number[]} */
  const padsOf = t => { const len = kitLen(t); /** @type {Set<number>} */ const u = new Set(); for (const p of tracks[t]?.patterns || []) { for (const x of p.notes || []) u.add(padOf(x.n, len)); for (const v of (p.subs || [])) for (const vr of v.vars || []) for (const x of vr.notes || []) u.add(padOf(x.n, len)); } return [...u].sort((a, b) => a - b); };
  /** @param {number} b */
  const remove = b => {
    tracks.splice(b, 1);
    scenes.forEach(sc => { if (Array.isArray(sc.pats)) sc.pats.splice(b, 1); });
    sections.forEach(x => {
      if (Array.isArray(x.pc)) { x.pc.splice(b, 1); while (x.pc.length && (x.pc[x.pc.length - 1] ?? 0) < 0) x.pc.pop(); if (!x.pc.length) delete x.pc; }
      if (Array.isArray(x.vowel)) { x.vowel.splice(b, 1); while (x.vowel.length && !x.vowel[x.vowel.length - 1]) x.vowel.pop(); if (!x.vowel.length) delete x.vowel; }
    });
    /** @type {{ target?: number } | null | undefined} */
    const remix = s.remix;
    if (remix && remix.target != null) { if (remix.target === b) remix.target = -1; else if (remix.target > b) remix.target--; }
    /** @type {{ members?: number[]; added?: { track: number }[] } | null | undefined} */
    const band = s.band;
    if (band) {
      if (Array.isArray(band.members)) band.members = band.members.map(t => t === b ? -1 : t > b ? t - 1 : t);
      if (Array.isArray(band.added)) band.added = band.added.filter(x => x.track !== b).map(x => Object.assign({}, x, { track: x.track > b ? x.track - 1 : x.track }));
    }
  };
  /** @param {Section} x @param {number} t @param {number} v */
  const setPc = (x, t, v) => { const pc = Array.isArray(x.pc) ? x.pc : (x.pc = []); while (pc.length <= t) pc.push(-1); pc[t] = v; while (pc.length && (pc[pc.length - 1] ?? 0) < 0) pc.pop(); if (!pc.length) delete x.pc; };

  // ---- PADS: drum track b into drum track a's free pads
  /** @param {number} a @param {number} b */
  function padsPlan(a, b) {
    const A = tracks[a], B = tracks[b];
    if (!A || !B) return null;
    if (A.mode !== 3 || B.mode !== 3 || (A.div || 1) !== (B.div || 1) || soundsOf(a).length || soundsOf(b).length) return null;
    // (a mangle that is off comes along, its NOTE moved to the pad; one that plays would write onto the wrong pads)
    if (B.patterns.some(p => (p.mangles || []).some(m => m.on !== 0) || (p.lanes || []).length || (p.subs || []).length)) return null;
    const pa = padsOf(a), pb = padsOf(b), free = Array.from({ length: kitLen(a) }, (_, k) => k).filter(k => !pa.includes(k));
    if (pb.length > free.length) return null;
    /** @type {Record<number, number>} */ const map = {}; pb.forEach((k, i) => { const slot = free[i]; if (slot !== undefined) map[k] = slot; });
    const U = used();
    /** @type {[number, number][]} */ const combos = [];
    let n = A.patterns.length;
    /** @type {Map<string, number>} */ const seen = new Map();
    for (let k = 0; k < scenes.length; ++k) {
      const qb = pat(b, k); if (qb < 0) continue;
      const qa = pat(a, k), key = qa + ',' + qb;
      if (seen.has(key)) continue;
      if (qa >= 0) {
        const P = A.patterns[qa], Pb = B.patterns[qb];
        if (!P || !Pb) return null;
        const L = lcm(P.len, Pb.len);
        const ok = L <= 64 && !(P.mangles || []).length && !(P.lanes || []).length && (!(P.subs || []).length || L === P.len);
        if (!ok) { if (U.has(k)) return null; seen.set(key, -2); continue; } // (a scene the song never plays: b rests there)
      }
      seen.set(key, n++); combos.push([qa, qb]);
    }
    if (n > MAX_PATS) return null;
    return { map, seen, combos };
  }
  /** @param {number} a @param {number} b @param {NonNullable<ReturnType<typeof padsPlan>>} plan */
  function padsMerge(a, b, plan) {
    const A = tracks[a], B = tracks[b];
    if (!A || !B) return;
    const d = dB(level(b), level(a));
    const chokes = new Set((A.kit || []).map(p => p.choke || 0).filter(c => c > 0));
    const kitA = A.kit || (A.kit = []), kitB = B.kit || [], lenB = kitLen(b);
    /** @param {number} c */
    const nextChoke = c => { let k = c; while (chokes.has(k) && k < 16) k++; return k; };
    /** @type {Record<number, number>} */ const chokeMap = {};
    for (const [from, to] of Object.entries(plan.map)) {
      const src = kitB[+from];
      if (!src) continue;
      const p = trim(clone(src), d);
      if (p.choke > 0) {
        const mapped = chokeMap[p.choke];
        if (mapped == null) { const next = nextChoke(p.choke); chokeMap[p.choke] = next; chokes.add(next); p.choke = next; }
        else p.choke = mapped;
      }
      kitA[to] = p;
    }
    /** @param {Note} x @returns {Note} */
    const remap = x => Object.assign({}, x, { n: plan.map[padOf(x.n, lenB)] ?? x.n });
    /** @param {Pattern} q */
    const alone = q => { delete q.spans; delete q.srcs; delete q.made; }; // (the clips a pattern was written for are not in it any more: cells.js)
    /** @param {Pattern} q */
    const remapMangles = q => { (q.mangles || []).forEach(m => { if (m.p && typeof m.p.note === 'number') { const k = padOf(m.p.note, lenB); if (plan.map[k] != null) m.p.note = plan.map[k]; } }); };
    for (const [qa, qb] of plan.combos) {
      const P = B.patterns[qb]; // (a combo always has b's pattern: qb >= 0)
      if (!P) continue;
      if (qa < 0) { const q = clone(P); q.notes = q.notes.map(remap); remapMangles(q); alone(q); q.name = String(q.name || 'B').slice(0, 24); A.patterns.push(q); continue; }
      const Pa = A.patterns[qa];
      if (!Pa) continue;
      const Q = clone(Pa), L = lcm(Q.len, P.len);
      /** @param {Note[]} notes @param {number} len */
      const tile = (notes, len) => { /** @type {Note[]} */ const out = []; for (let o = 0; o < L; o += len) for (const x of notes) out.push(Object.assign({}, x, { s: x.s + o })); return out; };
      Q.notes = tile(Q.notes, Q.len).concat(tile(P.notes.map(remap), P.len)).sort((x, y) => x.s - y.s || x.n - y.n);
      Q.len = L; alone(Q); Q.name = (String(Q.name || 'A').slice(0, 11) + '+' + String(P.name || 'B').slice(0, 12)).slice(0, 24);
      A.patterns.push(Q);
    }
    scenes.forEach((sc, k) => {
      const qb = pat(b, k); if (qb < 0) return;
      const v = plan.seen.get(pat(a, k) + ',' + qb);
      if (v != null && v >= 0) sc.pats[a] = v;
    });
    report.push({ name: B.name, how: 'PADS', into: A.name });
    remove(b);
  }

  // ---- SOUND: track b onto track a, its sound one of a's, a sound change per section
  // strict: the same mode; else POLY and MONO may share (the track keeps its own)
  /** @param {number} a @param {number} b @param {boolean} strict */
  function soundFits(a, b, strict) {
    const A = tracks[a], B = tracks[b];
    if (!A || !B) return false;
    const modeOk = (A.mode === B.mode || (!strict && A.mode !== 3 && B.mode !== 3)) && A.mode !== 4 && B.mode !== 4; // (an AUDIO track is never a sound)
    if (!modeOk || (A.div || 1) !== (B.div || 1) || (A.follow || 'DEGREE') !== (B.follow || 'DEGREE') || (A.clock || 'RESET') !== (B.clock || 'RESET')) return false;
    if (A.lyric && B.lyric && A.lyric !== B.lyric) return false;
    if (A.patterns.length + B.patterns.length > MAX_PATS || soundsOf(a).length + 1 + soundsOf(b).length > MAX_SOUNDS) return false;
    for (const k of used()) if (plays(a, k) && plays(b, k)) return false;
    return true;
  }
  /** @param {number} a @param {number} b */
  function soundMerge(a, b) {
    const A = tracks[a], B = tracks[b];
    if (!A || !B) return;
    const d = dB(level(b), level(a));
    const ca = chase(a), cb = chase(b), playsA = sections.map(x => plays(a, sceneIdx(x.scene))), playsB = sections.map(x => plays(b, sceneIdx(x.scene)));
    const snds = Array.isArray(A.sounds) ? A.sounds : (A.sounds = []);
    const base = snds.length + 1;
    /** @type {Sound} */ const own = { name: String(B.name || 'TRACK').slice(0, 24) };
    if (B.mode === 3) { own.kit = (B.kit || []).map(p => trim(clone(p), d)); if (B.patch) own.patch = trim(clone(B.patch), d); }
    else if (B.patch) own.patch = trim(clone(B.patch), d);
    else own.patch = null;
    snds.push(own);
    soundsOf(b).forEach(g => { const x = clone(g); if (x.patch) trim(x.patch, d); if (x.kit) x.kit.forEach(p => trim(p, d)); snds.push(x); });
    const off = A.patterns.length;
    B.patterns.forEach(p => A.patterns.push(clone(p)));
    scenes.forEach((sc, k) => { const qb = pat(b, k); if (qb >= 0 && pat(a, k) < 0) sc.pats[a] = off + qb; });
    if (B.lyric && !A.lyric) A.lyric = B.lyric;
    let now = 0;
    sections.forEach((x, si) => {
      const want = playsB[si] && !playsA[si] ? base + (cb[si] ?? 0) : playsA[si] ? (ca[si] ?? 0) : null;
      if (want != null && want !== now) { setPc(x, a, want); now = want; } else setPc(x, a, -1);
    });
    report.push({ name: B.name, how: 'SOUND', into: A.name, sound: base });
    remove(b);
  }

  // ---- DROPPED: the track that plays the fewest bars
  function drop() {
    const bars = tracks.map((_, t) => sections.reduce((acc, x) => acc + (plays(t, sceneIdx(x.scene)) ? (x.bars || 1) * (x.repeat || 1) : 0), 0));
    let b = tracks.length - 1;
    for (let t = tracks.length - 1; t >= 0; --t) if ((bars[t] ?? 0) < (bars[b] ?? 0)) b = t;
    const victim = tracks[b];
    if (!victim) return;
    report.push({ name: victim.name, how: 'DROPPED', into: '' });
    remove(b);
  }

  while (tracks.length > most) {
    const n = tracks.length;
    let done = false;
    for (let b = n - 1; b >= 0 && !done; --b) for (let a = 0; a < n && !done; ++a) {
      if (a === b) continue;
      const plan = padsPlan(a, b);
      if (plan) { padsMerge(a, b, plan); done = true; }
    }
    for (const strict of [true, false])
      for (let b = n - 1; b >= 0 && !done; --b) for (let a = 0; a < n && !done; ++a) {
        if (a !== b && soundFits(a, b, strict)) { soundMerge(a, b); done = true; }
      }
    if (!done) drop();
  }
  tracks.forEach(t => { if ((t.cur || 0) >= t.patterns.length) t.cur = 0; });
  s.fold = (Array.isArray(song.fold) ? song.fold : []).concat(report);
  return s;
}
const F = { fold, MAX };
root.S88Fold = F;
if (typeof module !== 'undefined' && module.exports) module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
