// THE WORDS OF THE CONSOLE, WORKED OUT (the prompt of the Script room, ui/repl-engine.js; a document's cells, ui/song-runner.js): what
// a line's word changes in a song, and what it answers. Each word is a command of its own, word.up (repl-words.js, repl-looks.js): it
// takes what was typed after it, and works on the part the console is in, which is a path of its own over what is in front:
// `in bass s 2 m 1-4` is that track, that section and those measures. Nothing is written here: a desk is made over the song, its words
// put their changes on it, and the command gives them back, one step of undo.
//   A.desk(song)        the song as it is being changed (song()), the changes (ops), the lines it answers with (answer)
(function () {
'use strict';
const A = window.S88App, M = window.S88, O = window.S88Ops, E = window.S88Edits, PH = window.S88Phrase, U = window.S88State.U, W = U.words;
const C = window.S88C, Host = window.S88Host, msg = window.S88L10n.t;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** @type {Record<string, string>} */ const FLAT_MAP = { DB: 'C#', EB: 'D#', GB: 'F#', AB: 'G#', BB: 'A#' };
/** the scales known by their name alone: any other is read by its notes or the name it has (S88Scale) */
const SCALE_NAMES = ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'LOCRIAN', 'HARMONIC MINOR', 'MELODIC MINOR'];
/** a key by its name, -1 when there is none @param {unknown} tok */
const keyIdx = tok => { const u = String(tok || '').toUpperCase(); return KEY_NAMES.indexOf(FLAT_MAP[u] || u); };

/** how many letters apart two words are @param {unknown} a @param {unknown} b */
function levenshtein(a, b) {
  const s = String(a || '').toLowerCase();
  const t = String(b || '').toLowerCase();
  const m = s.length, n = t.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = s[i - 1] === t[j - 1] ? prev[j - 1] : Math.min(prev[j - 1], prev[j], cur[j - 1]) + 1;
    }
    prev = cur;
  }
  return prev[n];
}

/** @param {Song} song0 */
A.desk = (song0, dry) => {
  const { style, unit } = W;
  let draft = song0;
  /** @type {Op[]} */ const ops = [];
  const song = () => draft;
  const write = (/** @type {Op[]} */ l) => { draft = O.applyAll(draft, l); ops.push(...l); };
  // what it answers: its lines, each said or wrong; the lines offered next, by number; one to go on writing; what it was about
  /** @type {WordsAnswer} */ const answer = { lines: [], links: [], prefill: null, adjust: null };
  const push = (/** @type {'out' | 'err'} */ kind, /** @type {unknown} */ text) => { answer.lines.push([kind, text && typeof text === 'object' ? /** @type {ReplLine} */ (text) : String(text)]); };
  /** @param {[string, string][]} list */
  const setLinks = list => { answer.links = list; };
  /** @param {{ kind: string, track?: number }} adjust @param {string | null} [prefill] */
  const about = (adjust, prefill = null) => { answer.adjust = adjust; answer.prefill = prefill; };
  /** the notes that were just written, heard once: the first sixteen of them @param {number} t @param {Note[]} ns */
  const hear = (t, ns) => { if (!dry && !window.S88C.engine.trying) A.hearPattern(t, { notes: (ns || []).slice(0, 16), len: 16 }); };

  /** @param {string} kind */
  function entryOf(kind) {
    for (let i = W.path.length - 1; i >= 0; i--) if (W.path[i].kind === kind) return W.path[i];
    return null;
  }

  /** @param {string} kind */
  function hasCtx(kind) {
    return !!entryOf(kind);
  }

  /** @param {string} kind */
  function atOf(kind) {
    const e = entryOf(kind);
    return e && typeof e.i === 'number' ? e.i : -1;
  }

  function measuresCtx() {
    const e = entryOf('measures');
    return e ? { from: e.from, to: e.to } : null;
  }

  function formatMeasures(m) {
    if (!m) return '';
    return 'M' + (m.from === m.to ? m.from : (m.from + '-' + m.to));
  }

  function barStepsOf(s) {
    const raw = s && s.meter && typeof s.meter === 'object' ? s.meter : null;
    const num = clamp(Math.round(Number(raw && raw.num) || 4), 1, 32);
    const allowedDen = [1, 2, 4, 8, 16];
    const rawDen = Math.round(Number(raw && raw.den) || 4);
    const den = allowedDen.includes(rawDen) ? rawDen : 4;
    return Math.max(1, Math.round(num * (16 / den)));
  }

  function trackIdx() {
    const s = song();
    if (!s || !s.tracks || !s.tracks.length) return -1;
    const t = atOf('track');
    return clamp(t >= 0 ? t : U.track, 0, s.tracks.length - 1);
  }

  function secIdx() {
    const s = song();
    if (!s || !s.sections || !s.sections.length) return 0;
    const k = atOf('section');
    return clamp(k >= 0 ? k : U.arrange.at, 0, s.sections.length - 1);
  }

  function patIdx(ti) {
    const s = song();
    const tr = s && s.tracks && s.tracks[ti];
    if (!tr || !tr.patterns || !tr.patterns.length) return -1;
    const p = atOf('pattern');
    if (p >= 0 && p < tr.patterns.length) return p;
    const sec = atOf('section');
    if (sec >= 0 && E && typeof E.sceneOf === 'function' && s.sections && s.sections[sec]) {
      const sc = E.sceneOf(s, sec);
      if (sc && Array.isArray(sc.pats) && sc.pats[ti] != null) {
        const sp = sc.pats[ti];
        if (sp >= 0 && sp < tr.patterns.length) return sp;
        if (sp < 0) return -1;
      }
    }
    // (the section in front: the pattern it plays there, and none where the track rests)
    const plays = E.sceneOf(s, secIdx())?.pats?.[ti];
    return plays == null ? 0 : plays < 0 ? -1 : clamp(plays, 0, tr.patterns.length - 1);
  }

  // why a track has no pattern to write in: it rests in this section, and where it plays
  function restsHere(w) {
    const k = w.s.sections.findIndex((x, i) => { const sc = E.sceneOf(w.s, i); return sc && sc.pats[w.ti] >= 0; });
    return (w.tr.name || 'This track') + ' rests in section ' + (w.activeSec + 1) + '. To write it a part there: in s ' + (w.activeSec + 1) + (k >= 0 ? '. It plays in section ' + (k + 1) : '');
  }
  function where() {
    const s = song();
    const ti = trackIdx();
    if (ti < 0) return null;
    const tr = s.tracks[ti];
    const pi = patIdx(ti);
    const pat = pi >= 0 ? tr.patterns[pi] : null;
    const explicitSec = hasCtx('section') ? atOf('section') : null;
    return {
      s,
      ti,
      tr,
      pi,
      pat,
      drum: tr.mode === 3,
      sec: explicitSec,
      activeSec: secIdx(),
      measures: measuresCtx(),
      barSteps: barStepsOf(s),
    };
  }

  function prompt() {
    const s = song();
    const w = where();
    const parts = [String((s && s.name) || 'STELLATE').toUpperCase()];
    if (W.path.length > 0 && w) {
      if (w.tr) parts.push(String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase());
      if (hasCtx('section')) parts.push('S' + (atOf('section') + 1));
      if (hasCtx('pattern') && w.pat) parts.push('P:' + String(w.pat.name || ('P' + w.pi)).toUpperCase());
      if (hasCtx('measures')) parts.push(formatMeasures(measuresCtx()));
      return parts.join(' / ') + ' ›';
    }
    if (w && w.tr) parts.push(String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase());
    if (w && w.pat) parts.push(String(w.pat.name || ('P' + w.pi)).toUpperCase());
    return parts.join(' / ') + ' ›';
  }

  function isSubsequence(q, name) {
    let qi = 0;
    let first = -1;
    let last = -1;
    for (let ni = 0; ni < name.length && qi < q.length; ni++) {
      if (name[ni] === q[qi]) {
        if (first < 0) first = ni;
        last = ni;
        qi++;
      }
    }
    if (qi !== q.length) return null;
    return { startsAtZero: first === 0, span: last - first + 1 };
  }

  const ROLE_SYNONYMS = [
    {
      tokens: ['d', 'dr', 'drm', 'drum', 'drums', 'kit', 'perc', 'percussion', 'beat', 'beats', 'rhythm', 'kick', 'snare', 'hat'],
      match: (t, nm) => t.mode === 3 || /drum|kit|perc|beat|boom|club/i.test(nm),
    },
    {
      tokens: ['b', 'bs', 'bas', 'bass', 'sub', 'subkick', 'low'],
      match: (t, nm) => /bass|sub/i.test(nm),
    },
    {
      tokens: ['v', 'vx', 'vox', 'voc', 'vocal', 'vocals', 'voice', 'sing', 'singer', 'choir', 'speech'],
      match: (t, nm) => t.mode === 4 || /vox|voc|voice|sing|choir|speech/i.test(nm),
    },
    {
      tokens: ['l', 'ld', 'lead', 'mel', 'melody', 'solo', 'synth', 'arp'],
      match: (t, nm) => /lead|mel|synth|arp/i.test(nm),
    },
    {
      tokens: ['k', 'ky', 'key', 'keys', 'piano', 'ep', 'organ', 'pad', 'chord', 'chords', 'str', 'strings'],
      match: (t, nm) => /key|piano|ep|organ|pad|chord|str/i.test(nm),
    },
  ];

  function findTrack(tok) {
    const s = song();
    if (!s || !s.tracks || !s.tracks.length || tok == null) return -1;
    const q = String(tok).trim().toLowerCase();
    if (!q) return -1;
    // 2. Direct index: 1, 2, t1, tr2, trk3, track4
    const numM = q.match(/^(?:(?:t|tr|trk|track)\s*)?(\d+)$/);
    if (numM) {
      const i = Number(numM[1]) - 1;
      return i >= 0 && i < s.tracks.length ? i : -1;
    }
    const items = s.tracks.map((t, i) => ({
      i,
      t,
      nm: String((t && t.name) || '').trim().toLowerCase(),
      words: String((t && t.name) || '').trim().toLowerCase().split(/[\s_\-/]+/).filter(Boolean),
    }));
    // 3. Exact name match
    const exact = items.find(x => x.nm === q);
    if (exact) return exact.i;
    // 4. Full-name prefix match (prefer shorter name, then earlier index)
    const prefixes = items.filter(x => x.nm.startsWith(q))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (prefixes.length) return prefixes[0].i;
    // 5. Word-start prefix match
    const wordPre = items.filter(x => x.words.some(wd => wd.startsWith(q)))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (wordPre.length) return wordPre[0].i;
    // 5b. Built-in band member role fallback (e.g. `in b` finds `UPRIGHT` on a Jazz song)
    const mem = s.band && Array.isArray(s.band.members) ? s.band.members : null;
    if (mem) {
      const roleMap = { d: 0, dr: 0, drum: 0, drums: 0, kit: 0, b: 1, bs: 1, bass: 1, c: 2, ch: 2, chord: 2, chords: 2, k: 2, key: 2, keys: 2, l: 3, ld: 3, lead: 3 };
      if (Object.hasOwn(roleMap, q)) {
        const mi = mem[roleMap[q]];
        if (Number.isInteger(mi) && mi >= 0 && mi < s.tracks.length) return mi;
      }
    }
    // 6. Role / mode synonym fallback
    for (const grp of ROLE_SYNONYMS) {
      if (grp.tokens.includes(q)) {
        const hit = items.find(x => grp.match(x.t, x.nm));
        if (hit) return hit.i;
      }
    }
    // 7. Substring match
    const subs = items.filter(x => x.nm.includes(q))
      .sort((a, b) => a.nm.length - b.nm.length || a.i - b.i);
    if (subs.length) return subs[0].i;
    // 8. Ordered subsequence match
    const subseqs = [];
    for (const x of items) {
      const sc = isSubsequence(q, x.nm);
      if (sc) subseqs.push({ i: x.i, startsAtZero: sc.startsAtZero ? 0 : 1, span: sc.span, len: x.nm.length });
    }
    if (subseqs.length) {
      subseqs.sort((a, b) => a.startsAtZero - b.startsAtZero || a.span - b.span || a.len - b.len || a.i - b.i);
      return subseqs[0].i;
    }
    // 9. Levenshtein typo tolerance
    if (q.length >= 3) {
      const maxD = q.length <= 4 ? 1 : 2;
      let bestIdx = -1;
      let bestD = maxD + 1;
      for (const x of items) {
        let d = levenshtein(q, x.nm);
        for (const wd of x.words) {
          const dw = levenshtein(q, wd);
          if (dw < d) d = dw;
        }
        if (d < bestD) { bestD = d; bestIdx = x.i; }
      }
      if (bestIdx >= 0) return bestIdx;
    }
    return -1;
  }

  function scaleOf(s) {
    const nm = String((s && s.scale) || 'MAJOR').toUpperCase();
    return M.scaleSteps?.(nm) || nm;
  }

  // a note's length in steps, to a hundredth (one gated short sounds for part of a step)
  const noteLen = l => Math.round((l || 1) * 100) / 100;
  const wholeSteps = ns => ns.map(x => Object.assign({}, x, { l: Math.max(1, Math.round(x.l || 1)) }));
  /** notes as a pattern of this track holds them: on drums, each on a pad that is there */
  function cleanNotes(notes, tr) {
    const drum = tr?.mode === 3;
    return (notes || []).map(n => Object.assign({}, n, {
      s: clamp(Math.round(n.s || 0), 0, 255),
      n: drum ? M.padOf(tr, n.n || 0) : clamp(Math.round(n.n || 0), 0, 127),
      l: clamp(noteLen(n.l), 0.05, 256),
      v: clamp(Math.round(n.v != null ? n.v : 100), 1, 127),
    })).sort((a, b) => a.s - b.s || a.n - b.n);
  }

  function unrollNotesToLen(notes, curLen, targetLen) {
    const src = (notes || []).map(x => Object.assign({}, x));
    const stepLen = Math.max(1, Math.round(curLen || 16));
    if (!src.length || stepLen >= targetLen) return src;
    const out = [];
    for (let off = 0; off < targetLen; off += stepLen) {
      for (const nt of src) {
        const ns = Math.round(nt.s || 0) + off;
        if (ns >= targetLen) continue;
        const maxL = Math.max(1, targetLen - ns);
        out.push(Object.assign({}, nt, {
          s: ns,
          l: clamp(noteLen(nt.l), 0.05, maxL),
        }));
      }
    }
    return out;
  }

  function isPatternSharedOutsideSection(s, k, ti, pi) {
    if (!E || !s || !Array.isArray(s.sections)) return false;
    if (typeof E.sceneSections === 'function' && E.sceneSections(s, k).length > 1) return true;
    for (let j = 0; j < s.sections.length; j++) {
      if (j === k) continue;
      const sc = E.sceneOf(s, j);
      if (sc && Array.isArray(sc.pats) && sc.pats[ti] === pi) return true;
    }
    return false;
  }

  function resolveScopedTargets(w) {
    const s = w && w.s;
    if (!s || !w.tr) return { error: 'No active track.' };
    const barSteps = w.barSteps || barStepsOf(s);
    const secs = Array.isArray(s.sections) ? s.sections : [];
    // Case 1: Explicit section in W.path
    if (w.sec != null && secs[w.sec]) {
      const k = w.sec;
      const sec = secs[k];
      const secBars = Math.max(1, Math.round(sec.bars || 4));
      if (w.measures) {
        if (w.measures.from > secBars) {
          return { error: 'Section ' + (k + 1) + ' only has ' + secBars + ' measures.' };
        }
        const fromBar = clamp(w.measures.from, 1, secBars);
        const toBar = clamp(w.measures.to, fromBar, secBars);
        const stepLo = (fromBar - 1) * barSteps;
        const stepHi = Math.min(256, toBar * barSteps);
        if (stepHi <= stepLo) return { error: 'Measure range is outside 256-step pattern limit.' };
        return { targets: [{ secIdx: k, stepLo, stepHi, secBars, isMeasureScoped: true, mustIsolate: true }] };
      }
      return { targets: [{ secIdx: k, stepLo: 0, stepHi: null, secBars, isMeasureScoped: false, mustIsolate: true }] };
    }
    // Case 2: Song-level measures without explicit section
    if (w.measures) {
      const targets = [];
      let curBar = 1;
      for (let k = 0; k < secs.length; k++) {
        const sec = secs[k];
        const secBars = Math.max(1, Math.round(sec.bars || 4));
        const span = secBars * Math.max(1, Math.round(sec.repeat || 1));
        const secStart = curBar;
        const secEnd = curBar + span - 1;
        const ovLo = Math.max(w.measures.from, secStart);
        const ovHi = Math.min(w.measures.to, secEnd);
        if (ovLo <= ovHi) {
          const localFrom = clamp(ovLo - secStart + 1, 1, secBars);
          const localTo = clamp(ovHi - secStart + 1, localFrom, secBars);
          const stepLo = (localFrom - 1) * barSteps;
          const stepHi = Math.min(256, localTo * barSteps);
          if (stepHi > stepLo) {
            targets.push({ secIdx: k, stepLo, stepHi, secBars, isMeasureScoped: true, mustIsolate: true });
          }
        }
        curBar += span;
      }
      if (!targets.length) {
        return { error: 'Measures ' + w.measures.from + '-' + w.measures.to + ' exceed song length (' + Math.max(0, curBar - 1) + ' measures).' };
      }
      return { targets };
    }
    // Case 3: Track / pattern / root (no section, no measures)
    if (!w.pat) return { error: restsHere(w) };
    return {
      targets: [{
        secIdx: null,
        patIdx: w.pi,
        stepLo: 0,
        stepHi: null,
        secBars: Math.max(1, Math.ceil((w.pat.len || 16) / barSteps)),
        isMeasureScoped: false,
        mustIsolate: false,
      }],
    };
  }

  function makeBlankPattern(tr, len) {
    const names = new Set((tr.patterns || []).map(p => p.name));
    let name = 'A';
    for (let n = 1; n <= 99; n++) {
      const cand = 'P' + n;
      if (!names.has(cand)) { name = cand; break; }
    }
    return { name, len: clamp(Math.round(len || 16), 1, 256), notes: [], lanes: [], mangles: [] };
  }

  /** @param {ReplWhere} w @param {(part: ReplPart) => { notes?: Note[], len?: number, clipLen?: boolean, error?: string }} editFn @returns {ReplEdited} */
  function applyScopedEdit(w, editFn) {
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { ok: false, error: resolved.error };
    let d = w.s;
    const allOps = [];
    let lastPi = w.pi;
    let totalNotes = 0;
    const touchedNotes = [];
    let forkedCount = 0;
    let sawError = '';
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null && E && typeof E.sceneOf === 'function') {
        const sc = E.sceneOf(d, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
      }
      if (tg.mustIsolate && tg.secIdx != null && E) {
        const trCur = d.tracks[w.ti];
        if (pi == null || pi < 0 || !trCur.patterns[pi]) {
          const maxP = E.PATTERNS_MAX || 64;
          if (trCur.patterns.length >= maxP) {
            return { ok: false, error: 'Cannot isolate section (pattern limit reached).' };
          }
          const newPi = trCur.patterns.length;
          const blank = makeBlankPattern(trCur, Math.min(256, Math.max(16, w.barSteps || 16)));
          const assign = E.setCell(d, tg.secIdx, w.ti, newPi, E.sceneSections(d, tg.secIdx).length > 1);
          if (!assign.length) return { ok: false, error: 'Cannot isolate section (scene limit reached).' };
          const allocOps = [O.insert(['tracks', w.ti, 'patterns'], newPi, blank)].concat(assign, [O.set(['tracks', w.ti, 'cur'], newPi)]);
          d = O.applyAll(d, allocOps);
          allOps.push(...allocOps);
          pi = newPi;
          forkedCount++;
        } else if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const forkOps = E.copyCell(d, tg.secIdx, w.ti);
          if (!forkOps.length) return { ok: false, error: 'Cannot isolate section (pattern or scene limit reached).' };
          d = O.applyAll(d, forkOps);
          allOps.push(...forkOps);
          const scAfter = E.sceneOf(d, tg.secIdx);
          pi = scAfter ? scAfter.pats[w.ti] : pi;
          forkedCount++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: 'No active pattern.' };
      const barSteps = w.barSteps || barStepsOf(d);
      const stepLo = tg.stepLo;
      const stepHi = tg.stepHi != null ? tg.stepHi : clamp(pat.len || 16, 1, 256);
      const workLen = tg.isMeasureScoped
        ? clamp(Math.max(pat.len || barSteps, Math.min(256, tg.secBars * barSteps), stepHi), 1, 256)
        : clamp(pat.len || 16, 1, 256);
      const baseNotes = tg.isMeasureScoped
        ? unrollNotesToLen(pat.notes || [], pat.len || barSteps, workLen)
        : (pat.notes || []).map(x => Object.assign({}, x));
      const inside = tg.isMeasureScoped ? baseNotes.filter(x => x.s >= stepLo && x.s < stepHi) : baseNotes;
      const outside = tg.isMeasureScoped ? baseNotes.filter(x => x.s < stepLo || x.s >= stepHi) : [];
      const res = editFn({
        song: d,
        ti: w.ti,
        pi,
        pat,
        inside,
        outside,
        stepLo,
        stepHi,
        workLen,
        isMeasureScoped: tg.isMeasureScoped,
        barSteps,
      });
      if (res && res.error) { sawError = res.error; continue; }
      let nextInside = (res && Array.isArray(res.notes)) ? res.notes : [];
      if (tg.isMeasureScoped) {
        nextInside = nextInside
          .filter(x => Math.round(x.s || 0) >= stepLo && Math.round(x.s || 0) < stepHi)
          .map(x => {
            const ns = Math.round(x.s || 0);
            return res && res.clipLen
              ? Object.assign({}, x, { s: ns, l: clamp(noteLen(x.l), 0.05, Math.max(1, stepHi - ns)) })
              : Object.assign({}, x, { s: ns });
          });
      }
      const finalNotes = cleanNotes(outside.concat(nextInside), d.tracks[w.ti]);
      const finalLen = clamp(Math.round(res && res.len != null ? res.len : workLen), 1, 256);
      const noteOp = O.set(['tracks', w.ti, 'patterns', pi, 'notes'], finalNotes);
      d = O.applyAll(d, [noteOp]);
      allOps.push(noteOp);
      if (finalLen !== pat.len) {
        const lenOps = (E && E.setPatternLength)
          ? E.setPatternLength(d, w.ti, pi, finalLen)
          : [O.set(['tracks', w.ti, 'patterns', pi, 'len'], finalLen)];
        d = O.applyAll(d, lenOps);
        allOps.push(...lenOps);
      }
      lastPi = pi;
      totalNotes += nextInside.length;
      touchedNotes.push(...nextInside);
    }
    if (!allOps.length) return { ok: false, error: sawError || 'Nothing to modify in active scope.' };
    write(allOps);
    return { ok: true, count: totalNotes, notes: touchedNotes, forked: forkedCount, pi: lastPi };
  }

  /** @param {ReplWhere} w @returns {ReplScoped} */
  function readScopedNotes(w) {
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { error: resolved.error };
    const s = w.s;
    const barSteps = w.barSteps || barStepsOf(s);
    const out = [];
    let offset = 0;
    let firstPat = w.pat;
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null && E && typeof E.sceneOf === 'function') {
        const sc = E.sceneOf(s, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
      }
      const pat = (pi != null && pi >= 0) ? w.tr.patterns[pi] : null;
      if (pat && !firstPat) firstPat = pat;
      const stepLo = tg.stepLo;
      const stepHi = tg.stepHi != null ? tg.stepHi : Math.max(16, (pat && pat.len) || 16);
      if (pat) {
        const workLen = tg.isMeasureScoped
          ? clamp(Math.max(pat.len || barSteps, Math.min(256, tg.secBars * barSteps), stepHi), 1, 256)
          : Math.max(16, pat.len || 16);
        const base = tg.isMeasureScoped
          ? unrollNotesToLen(pat.notes || [], pat.len || barSteps, workLen)
          : (pat.notes || []);
        const slice = tg.isMeasureScoped ? base.filter(x => x.s >= stepLo && x.s < stepHi) : base;
        for (const x of slice) {
          out.push(Object.assign({}, x, { s: (x.s - stepLo) + offset }));
        }
      }
      offset += Math.max(1, stepHi - stepLo);
    }
    return { notes: out.sort((a, b) => a.s - b.s || a.n - b.n), steps: Math.max(16, offset), pat: firstPat };
  }

  function writeNotes(w, notes) {
    if (!w) return false;
    const res = applyScopedEdit(w, ctx => {
      const barSteps = ctx.barSteps || 16;
      if (ctx.isMeasureScoped) {
        const shifted = (notes || []).map(x => Object.assign({}, x, { s: Math.round(x.s || 0) + ctx.stepLo }));
        return { notes: shifted, len: ctx.workLen, clipLen: true };
      }
      const clean = cleanNotes(notes || [], w.tr);
      const maxEnd = clean.reduce((m, x) => Math.max(m, x.s + x.l), barSteps);
      const len = Math.min(256, Math.max(ctx.pat.len || barSteps, Math.ceil(maxEnd / barSteps) * barSteps));
      return { notes: clean, len };
    });
    return res.ok;
  }

  function formatScope(w) {
    if (!w || !w.tr) return '—';
    const parts = [String(w.tr.name || ('T' + (w.ti + 1))).toUpperCase()];
    if (w.sec != null) parts.push('S' + (w.sec + 1));
    if (w.measures) parts.push(formatMeasures(w.measures));
    else if (w.pat) parts.push(String(w.pat.name || ('P' + w.pi)).toUpperCase());
    return parts.join(' · ');
  }

  function describeCtxEntry(entry) {
    if (!entry) return '';
    if (entry.kind === 'track') {
      const tr = song() && song().tracks && song().tracks[entry.i];
      return 'track ' + (tr ? (tr.name || ('T' + (entry.i + 1))) : (entry.i + 1));
    }
    if (entry.kind === 'section') return 'section ' + (entry.i + 1);
    if (entry.kind === 'pattern') return 'pattern ' + entry.i;
    if (entry.kind === 'measures') return 'measures ' + (entry.from === entry.to ? entry.from : (entry.from + '-' + entry.to));
    return entry.kind;
  }

  function parseMeasureRange(tokens, idx) {
    const t0 = String(tokens[idx] || '');
    if (!t0) return null;
    const mPair = t0.match(/^(\d+)\s*(?:-|\.\.|:)\s*(\d+)$/);
    if (mPair) {
      let a = Number(mPair[1]), b = Number(mPair[2]);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b < 1) return null;
      if (a > b) [a, b] = [b, a];
      return { from: Math.round(a), to: Math.round(b), consumed: 1 };
    }
    if (/^\d+$/.test(t0)) {
      const a = Number(t0);
      if (a < 1) return null;
      const t1 = String(tokens[idx + 1] || '').toLowerCase();
      const t2 = String(tokens[idx + 2] || '');
      if ((t1 === 'to' || t1 === '-' || t1 === '..') && /^\d+$/.test(t2)) {
        let b = Number(t2);
        if (b < 1) return null;
        return a <= b ? { from: a, to: b, consumed: 3 } : { from: b, to: a, consumed: 3 };
      }
      return { from: a, to: a, consumed: 1 };
    }
    return null;
  }

  function parseInArgs(rawArgs) {
    const res = { trackTokens: [], sec: null, measures: null, patTok: null, root: false };
    if (rawArgs.length === 1 && /^(?:\/|root|top)$/i.test(rawArgs[0])) {
      res.root = true;
      return res;
    }
    let sawClause = false;
    for (let i = 0; i < rawArgs.length; i++) {
      const tok = String(rawArgs[i] || '');
      const low = tok.toLowerCase();
      const next = String(rawArgs[i + 1] || '');
      // Section clause: section 1, sec 1, s 1
      if ((low === 'section' || low === 'sec' || low === 's') && /^\d+$/.test(next)) {
        res.sec = Number(next) - 1;
        sawClause = true;
        i += 1;
        continue;
      }
      // Compact section: s1, s4, sec2, section3
      const mSec = low.match(/^(?:section|sec|s)(\d+)$/);
      if (mSec && (sawClause || res.trackTokens.length > 0 || rawArgs.length > 1 || low.length > 1)) {
        res.sec = Number(mSec[1]) - 1;
        sawClause = true;
        continue;
      }
      // Measures clause: measures 1-4, measure 2, meas 1-4, bars 1-4, bar 2, m 1-4
      // NOTE: bare 'b' is intentionally NOT treated as a measure keyword so `in b m 1-4` resolves b=BASS.
      if (low === 'measures' || low === 'measure' || low === 'meas' || low === 'bars' || low === 'bar' || low === 'm') {
        const rng = parseMeasureRange(rawArgs, i + 1);
        if (rng) {
          res.measures = { from: rng.from, to: rng.to };
          sawClause = true;
          i += rng.consumed;
          continue;
        }
      }
      // Compact measures: m1-4, m2, bars1-4, measure2
      const mMeas = low.match(/^(?:measures?|meas|bars?|m)(\d+(?:(?:-|\.\.|:)\d+)?)$/);
      if (mMeas) {
        const rng = parseMeasureRange([mMeas[1]], 0);
        if (rng) {
          res.measures = { from: rng.from, to: rng.to };
          sawClause = true;
          continue;
        }
      }
      // Pattern clause: pattern 1, pat A, p 2 (only when an arg follows)
      if ((low === 'pattern' || low === 'pat' || low === 'p') && i + 1 < rawArgs.length && !(i === 0 && rawArgs.length === 1)) {
        res.patTok = rawArgs[i + 1];
        sawClause = true;
        i += 1;
        continue;
      }
      const mPat = low.match(/^(?:pattern|pat)(\d+)$/);
      if (mPat) {
        res.patTok = mPat[1];
        sawClause = true;
        continue;
      }
      // Optional track keyword
      if ((low === 'track' || low === 'trk' || low === 'tr') && !sawClause && !res.trackTokens.length) {
        continue;
      }
      if (!sawClause) {
        res.trackTokens.push(tok);
      }
    }
    return res;
  }

  function formatPat(w) {
    if (!w) return '~';
    const sc = readScopedNotes(w);
    if (sc.error) return '~';
    const ns = wholeSteps(sc.notes || []).map(x => ({ s: x.s, n: x.n, l: x.l }));
    if (!ns.length) return '~';
    if (w.drum) return ns.map(x => 'PAD ' + (x.n + 1) + '@' + x.s).join(' ');
    const opts = { key: w.s.key || 0, from: 0, steps: Math.max(16, sc.steps || 16), scale: scaleOf(w.s) };
    if (style === 'tracker') return PH.writeTracker(ns, opts);
    return PH.write(ns, { ...opts, ...(unit ? { unit } : {}), ...(style === 'intervals' ? { mode: /** @type {const} */ ('interval') } : {}) });
  }

  // Edit the patterns in scope beyond their notes. fn(d, pi, lo, hi, base, total) gives ops (or {error}); a pattern another
  // section shares is copied first, and one shorter than the measures asked for is written out to reach them.
  /** @param {ReplWhere} w @param {(d: Song, pi: number, lo: number, hi: number, base: number, total: number) => Op[] | { error: string }} fn @returns {ReplEdited} */
  function editScopedPatterns(w, fn) {
    const resolved = resolveScopedTargets(w);
    if (resolved.error) return { ok: false, error: resolved.error };
    let d = w.s, forked = 0, lastPi = w.pi, base = 0;
    const all = [];
    const put = ops => { d = O.applyAll(d, ops); all.push(...ops); };
    const plan = [];
    for (const tg of resolved.targets) {
      let pi = tg.patIdx;
      if (tg.secIdx != null) {
        const sc = E.sceneOf(d, tg.secIdx);
        pi = sc && Array.isArray(sc.pats) ? sc.pats[w.ti] : -1;
        if (pi == null || pi < 0 || !d.tracks[w.ti].patterns[pi]) return { ok: false, error: 'Section ' + (tg.secIdx + 1) + ' has no pattern on this track yet. Write some notes first.' };
        if (isPatternSharedOutsideSection(d, tg.secIdx, w.ti, pi)) {
          const ops = E.copyCell(d, tg.secIdx, w.ti);
          if (!ops.length) return { ok: false, error: 'Cannot isolate section (pattern or scene limit reached).' };
          put(ops);
          pi = E.sceneOf(d, tg.secIdx).pats[w.ti];
          forked++;
        }
      }
      const pat = d.tracks[w.ti].patterns[pi];
      if (!pat) return { ok: false, error: 'No active pattern.' };
      const lo = tg.stepLo, hi = tg.stepHi != null ? tg.stepHi : pat.len;
      if (hi > pat.len) {
        if ((pat.subs || []).length) return { ok: false, error: 'This pattern is ' + pat.len + ' steps with a SUB in it, shorter than the measures asked for. Set its length first: len ' + hi };
        const at = ['tracks', w.ti, 'patterns', pi], len = pat.len;
        const notes = cleanNotes(unrollNotesToLen(pat.notes, len, hi)), lanes = pat.lanes || [];
        put(E.setPatternLength(d, w.ti, pi, hi).concat([O.set(at.concat('notes'), notes)]));
        lanes.forEach((l, j) => {
          if (!l.steps && l.play !== 'ONCE') put([O.set(at.concat('lanes', j), Object.assign({}, l, { vals: Array.from({ length: hi }, (_, i) => l.vals[i % len]), handles: [] }))]);
        });
      }
      plan.push({ pi, lo, hi });
      lastPi = pi;
    }
    const total = plan.reduce((a, x) => a + x.hi - x.lo, 0);
    for (const x of plan) {
      const ops = fn(d, x.pi, x.lo, x.hi, base, total);
      if (ops && !Array.isArray(ops)) return { ok: false, error: ops.error };
      put(ops || []);
      base += x.hi - x.lo;
    }
    if (!all.length) return { ok: true, forked: 0, total, plan, same: true };
    write(all);
    return { ok: true, forked, total, plan };
  }

  // fn(notes, total) has the scope's notes from step 0, on through every section it covers, and gives { notes } (or
  // { error }); len: a new length for a whole pattern
  /** @param {ReplWhere} w @param {(notes: Note[], steps: number) => any} fn @param {number} [len] @returns {ReplEdited} */
  function reshape(w, fn, len) {
    const sc = readScopedNotes(w), resolved = resolveScopedTargets(w);
    if (sc.error || resolved.error) return { ok: false, error: sc.error || resolved.error };
    const cut = resolved.targets[0].isMeasureScoped;
    const total = cut ? resolved.targets.reduce((a, x) => a + x.stepHi - x.stepLo, 0) : len || (sc.pat ? sc.pat.len : Math.max(16, w.barSteps));
    const made = fn(sc.notes.map(x => Object.assign({}, x, { v: x.v != null ? x.v : 100, l: x.l || 1 })), total);
    if (made.error) return { ok: false, error: made.error };
    let base = 0;
    const res = applyScopedEdit(w, ctx => {
      const from = base, to = cut ? base + ctx.stepHi - ctx.stepLo : Infinity;
      if (cut) base = to;
      return { notes: made.notes.filter(x => x.s >= from && x.s < to).map(x => Object.assign({}, x, { s: x.s - from + ctx.stepLo })), len: cut ? ctx.workLen : total };
    });
    return res.ok ? Object.assign(res, { made, total }) : res;
  }

  return { song, ops, dry: !!dry, write, answer, push, setLinks, about, hear, entryOf, hasCtx, atOf, trackIdx, secIdx, restsHere, where, prompt, findTrack, scaleOf, noteLen, wholeSteps, cleanNotes, isPatternSharedOutsideSection, applyScopedEdit, readScopedNotes, writeNotes, formatScope, describeCtxEntry, parseInArgs, formatPat, editScopedPatterns, reshape };
};
A.replNames = { KEY_NAMES, SCALE_NAMES, keyIdx, clamp, levenshtein };

// ---- a word as a command
/** what a word answers is said, and kept (U.words.answer) for the console that asked, which prints it itself (typed)
 * @param {ReplDesk} d @param {ExecOpts & { typed?: boolean }} [how] @returns {CommandResult} */
const told = (d, how) => {
  const { answer } = d, wrong = answer.lines.some(l => l[0] === 'err'), text = answer.lines.filter(l => wrong ? l[0] === 'err' : true).map(l => typeof l[1] === 'string' ? l[1] : l[1].text).join('\n');
  W.answer = answer;
  if (text) { if (how?.typed) C.engine.said(text); else if (wrong || !text.includes('\n') || !A.consoleList?.(text)) Host.say(text); }
  return wrong ? false : d.ops.length ? d.ops : /** @type {any} */ ({ said: text });
};
// (help lists every command, and asks each whether it can be done: itself too)
let trying = false;
/** words as commands, word.up and its like. on: what does their work at a desk; about: what the console shows beside its answer
 * @template T @param {(desk: ReplDesk) => T} on @param {ReplWord<T>[]} list */
A.replWords = (on, list) => C.defs('global', list.map(({ word, cat, syntax, example, about, does, ...own }) => {
  const takes = /[<[]/.test(syntax), text = example.slice(word.length).trim();
  const asks = (/** @type {ReplDesk} */ d, /** @type {CommandArgs} */ a) => {
    const line = String(a.text ?? '').trim();
    if (about) d.about(about === 'phrase' || about === 'track' ? { kind: about, track: d.trackIdx() } : { kind: about });
    return does(on(d), line, line ? line.split(/\s+/) : []);
  };
  // what it would answer, with nothing done and nothing kept: so it is offered only when it can be, and says why not
  const would = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
    const was = { ...W, path: [...W.path], typed: [...W.typed] }, d = A.desk(c.s, true);
    try { asks(d, a); return d.answer; } finally { Object.assign(W, was); }
  };
  const wrong = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
    if (own.outside || trying) return '';
    trying = true; try { return would(c, a).lines.filter(l => l[0] === 'err').map(l => typeof l[1] === 'string' ? l[1] : l[1].text).join('\n'); } finally { trying = false; }
  };
  return {
    id: 'word.' + word, line: { word, cat, syntax, example }, label: word.toUpperCase(), noIcon: 'a word typed in the console', tip: msg('repl-cmd-' + word),
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !wrong(c, a), whyNot: wrong, would,
    args: /** @type {Record<string, string>} */ (takes ? { text: 'str?' } : {}), gen: () => takes && text ? { text } : {}, ...(takes && text ? { examples: [{ say: example, args: { text } }] } : {}), ...own,
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {ExecOpts & { typed?: boolean }} */ how) => {
      const d = A.desk(c.s), wait = asks(d, a);
      return wait instanceof Promise ? wait.then(() => told(d, how)) : told(d, how);
    },
  };
}));
})();
