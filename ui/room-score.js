// THE SCORE, as a room and full-screen Notation view: direct MusicXML-aligned SVG engraving (os/doc/score-engrave.js +
// os/doc/score-window.js), direct note/rest/marking/repeat/ending editing (os/app/notation.js), right-click composer phrase
// variations (os/music/phrase-vary.js), and .svg / .musicxml / .mxl export & import. Zero ABC / abc2svg.
// Fills S88Rooms.made.score.
/* global window, document, Blob, URL, requestAnimationFrame, cancelAnimationFrame, setTimeout, performance, ResizeObserver */
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, D = window.S88Doc, { h, choice } = P;
const S = () => M.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let K = 0; // zoom scale; 0 = fit paper height
const LEAST = 0.7, MOST = 3.4, STEP = 1.2, AHEAD = 0.75;
const sees = { chords: true, fingers: true };
const KEYS = /piano|grand|upright|keys?\b|clav|harpsi|celesta|organ|tine|reed|\bep\b|hand/i;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];
const STEP_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const DURS = [
  ['whole', 16, 'score-dur-whole'],
  ['half', 8, 'score-dur-half'],
  ['quarter', 4, 'score-dur-quarter'],
  ['eighth', 2, 'score-dur-eighth'],
  ['16th', 1, 'score-dur-16th'],
  ['32nd', 0.5, 'score-dur-32nd'],
];
const ACCS = [
  [null, 'Auto', 'score-acc-auto'],
  [0, '=', 'score-acc-natural'],
  [1, '#', 'score-acc-sharp'],
  [-1, 'b', 'score-acc-flat'],
  [2, '##', 'score-acc-dbl-sharp'],
  [-2, 'bb', 'score-acc-dbl-flat'],
];
const DYNS = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz'];
const ARTS = ['staccato', 'accent', 'tenuto', 'marcato', 'fermata', 'pizz', 'arco', 'none'];
const ORNS = ['trill-mark', 'turn', 'mordent', 'none'];
const KEY_FIFTHS = [
  [-7, 'Cb'], [-6, 'Gb'], [-5, 'Db'], [-4, 'Ab'], [-3, 'Eb'], [-2, 'Bb'], [-1, 'F'],
  [0, 'C'], [1, 'G'], [2, 'D'], [3, 'A'], [4, 'E'], [5, 'B'], [6, 'F#'], [7, 'C#'],
];

const meter = () => {
  const m = S().meter || {}, num = m.num || 4, den = m.den || 4;
  return { num, den, label: num + '/' + den, steps: Math.max(1, Math.round(num * 16 / den)) };
};
const rateOf = tr => 1 / (DIVS[tr?.div ?? 1] || 1);
const clefOf = tr => {
  if (!tr) return 'treble';
  if (tr.mode === 3) return 'percussion';
  const scClef = S().score?.clefs?.['t' + S().tracks.indexOf(tr)]?.[0];
  if (scClef) {
    if (scClef.sign === 'F') return 'bass';
    if (scClef.sign === 'C') return scClef.line === 4 ? 'tenor' : 'alto';
    if (scClef.sign === 'percussion') return 'percussion';
    if (scClef.octaveChange === -1) return 'treble-8';
    return 'treble';
  }
  let up = 0, down = 0;
  for (const p of tr.patterns || []) for (const n of p.notes || []) {
    up += Math.max(0, 64 - n.n, n.n - 77);
    down += Math.max(0, 43 - n.n, n.n - 57);
  }
  return down < up ? 'bass' : 'treble';
};

window.S88Rooms.made.score = async (el, g) => {
  await window.S88Rooms.need(
    'room-score.css',
    'os/doc/note-score.js',
    'os/doc/score-marks.js',
    'os/doc/zip.js',
    'os/doc/musicxml.js',
    'os/doc/score-engrave.js',
    'os/doc/score-window.js',
    'os/music/phrase-vary.js',
    'os/app/notation.js'
  );
  const Win = window.S88ScoreWindow, Score = window.S88Score, MX = window.S88MusicXml, Engrave = window.S88ScoreEngrave, Not = window.S88Notation;
  const { U, nice, color } = g;
  const writes = t => S().tracks[t] && S().tracks[t].mode !== 4;

  const st = {
    on: new Set([U.t]),
    tool: 'select', // 'select' | 'note' | 'rest' | 'erase'
    dur: 'quarter',
    dot: false,
    tie: false,
    tuplet: false,
    acc: null, // null | -2..2
    voice: 1,
    text: false,
    draft: null,
    wrong: '',
    at: null, // primary selected note { t, k, p, i, off, bar }
    phrase: null, // { tracks: number[], fromBar: number, toBar: number, notes: any[] }
  };

  let raf = 0, lighted = -1, shown = '', doc = null, chunks = [], staves = [], total = 0, gap = 40;
  let tall = { up: 0, down: 0, at: [] }, sigs = null;
  let barStartSteps = [], barLenSteps = [];

  // ---- Selection & Command Helpers
  const aim = o => {
    if (!o || o.t == null) return;
    U.t = o.t;
    if (o.k != null) U.k = o.k;
    A.U.track = o.t;
    if (o.p != null && o.p >= 0) A.U.roll.editCell = { k: o.k ?? U.k, t: o.t, p: o.p, existing: true };
  };
  const run = (id, args, merge) => C.exec(id, args || {}, merge ? { merge } : {});
  const chosen = () => {
    const a = st.at, sel = A.U.roll.sel || [], p = a && S().tracks[a.t] && S().tracks[a.t].patterns[a.p];
    return p && A.U.roll.selKey === a.t + ':' + a.p && sel.length >= 1 && p.notes[sel[0]]
      ? { ...a, bar: a.bar ?? barIndexAtStep(a.off ?? 0), i: sel[0], idxs: sel.slice(), note: p.notes[sel[0]] }
      : null;
  };
  const barOfNote = o => o?.bar ?? st.at?.bar ?? (o?.off != null ? barIndexAtStep(o.off) : (o?.s != null ? barIndexAtStep(o.s) : 0));
  const noteEdit = (o, patch, merge) => {
    const bar = barOfNote(o);
    return run('notation.note.edit', { t: o.t, p: o.p, idxs: o.idxs, ...(bar != null ? { bar } : {}), ...patch }, merge);
  };
  const hear = (t, n, v = 100) => g.heard(t, n, v);

  function syncSelection(selNotes, fromBar, toBar, tracks) {
    const trks = tracks && tracks.length ? tracks : (selNotes.length ? [...new Set(selNotes.map(x => x.t))] : [U.t]);
    st.phrase = (fromBar != null && toBar != null) ? { tracks: trks, fromBar, toBar, notes: selNotes.slice() } : null;
    if (selNotes.length) {
      const first = selNotes[0];
      st.at = { t: first.t, k: first.k ?? 0, p: first.p, off: first.s ?? 0, bar: first.bar ?? fromBar ?? 0 };
      aim(st.at);
      const idxs = [...new Set(selNotes.filter(x => x.t === first.t && x.p === first.p && x.i != null).map(x => x.i))];
      if (idxs.length) run('sel.set', { idxs });
    } else {
      st.at = null;
      A.U.roll.sel = [];
    }
    if (Not?.setSelection) {
      Not.setSelection({
        track: trks[0] ?? U.t,
        tracks: trks,
        fromBar: fromBar ?? 0,
        toBar: toBar ?? fromBar ?? 0,
        fromStep: barStartSteps[fromBar ?? 0] ?? (fromBar ?? 0) * meter().steps,
        toStep: barStartSteps[toBar ?? fromBar ?? 0] != null ? barStartSteps[toBar ?? fromBar ?? 0] + barLenSteps[toBar ?? fromBar ?? 0] : ((toBar ?? fromBar ?? 0) + 1) * meter().steps,
        notes: selNotes.map(x => ({ t: x.t, p: x.p, i: x.i, s: x.patS ?? x.s ?? 0, n: x.n, bar: x.bar ?? 0, vc: x.vc || 1 })),
      });
    }
    ring();
    drawSelBars();
    tell();
  }

  function clearSel() {
    st.at = null;
    st.phrase = null;
    A.U.roll.sel = [];
    Not?.clearSelection?.();
    ring();
    drawSelBars();
  }

  function take(o, extend = false) {
    if (!extend || !st.phrase) {
      syncSelection([o], o.bar ?? 0, o.bar ?? 0, [o.t]);
      hear(o.t, o.n, o.v);
      return;
    }
    const b0 = Math.min(st.phrase.fromBar, o.bar ?? 0), b1 = Math.max(st.phrase.toBar, o.bar ?? 0);
    const trks = [...new Set([...st.phrase.tracks, o.t])];
    const inRange = [];
    for (const sf of staves) {
      if (!trks.includes(sf.t)) continue;
      for (const nt of sf.first.notes) {
        const nb = nt.bar ?? barIndexAtStep(nt.s);
        if (nb >= b0 && nb <= b1) inRange.push({ ...nt, t: sf.t, bar: nb });
      }
    }
    syncSelection(inRange.length ? inRange : [o], b0, b1, trks);
    hear(o.t, o.n, o.v);
  }

  function inputDurationSixteenths() {
    const base = DURS.find(d => d[0] === st.dur)?.[1] || 4;
    let q = base;
    if (st.dot) q *= 1.5;
    if (st.tuplet) q *= 2 / 3;
    return q;
  }

  function moveSelection(ds, dn) {
    const o = chosen();
    if (!o) return;
    aim(o);
    const tr = S().tracks[o.t], q = 16 / g.perBar(tr), bar = barOfNote(o);
    const args = { t: o.t, p: o.p, idxs: o.idxs, ...(bar != null ? { bar } : {}), ...(ds ? { ds } : {}), ...(dn ? { dn } : {}) };
    if (C.can('notation.note.edit', args)) {
      run('notation.note.edit', args, 'score.move');
      if (st.at) {
        st.at.off += ds * q;
        if (ds) st.at.bar = barIndexAtStep(st.at.off);
        aim(st.at);
      }
      const nowC = chosen();
      if (nowC && dn) hear(nowC.t, nowC.note.n, nowC.note.v);
      g.paint();
      return;
    }
    if (!C.can('sel.move', { ds, dn, exact: true })) return;
    run('sel.move', { ds, dn, exact: true }, 'score.move');
    if (st.at) {
      st.at.off += ds * q;
      if (ds) st.at.bar = barIndexAtStep(st.at.off);
      aim(st.at);
    }
    const nowC = chosen();
    if (nowC && dn) hear(nowC.t, nowC.note.n, nowC.note.v);
    g.paint();
  }

  const diatonicStep = d => {
    const o = chosen();
    if (!o) return 0;
    if (S().tracks[o.t].mode === 3) return d;
    const tr = S().tracks[o.t], per = M.perOctave(S(), tr);
    for (let n = d; Math.abs(n) < per; n += d) {
      if (M.inScale(o.note.n + n, { ...S(), key: S().key || 0 }, tr)) return n;
    }
    return d;
  };

  function toggleEnharmonic() {
    const o = chosen();
    if (!o || S().tracks[o.t].mode === 3) return;
    const order = [0, 1, -1, 2, -2], cur = o.note.sp || 0;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    noteEdit(o, { sp: next });
    if (st.at) aim(st.at);
    g.paint();
  }

  // ---- Zoom & Viewport
  const larger = () => scale() < MOST - 0.01, smaller = () => scale() > LEAST + 0.01;
  const fitted = () => clamp((paper.clientHeight - 42) / Math.max(90, staves.length * 78 + (staves.length ? 30 : 0)), 1, clamp(paper.clientWidth / 270, 1.2, 2.1));
  const scale = () => K || fitted();
  function resize(times, x) {
    if (times === 1 || (times > 1 ? !larger() : !smaller())) return;
    const midX = x == null ? paper.clientWidth / 2 : x - paper.getBoundingClientRect().left;
    const at = timeAt(paper.scrollLeft + midX);
    reanchor = null;
    K = clamp(scale() * times, LEAST, MOST);
    draw();
    reanchor = null;
    paper.scrollLeft = xOf(at) - midX;
    look();
  }

  // ---- DOM Skeleton
  const paper = h('div', { class: 'paper', tabindex: 0, role: 'application', 'aria-label': msg('score-score-press-a-note-to-choose'), 'data-scroll': 'score' });
  const bar = h('div', { class: 'rbar pairs' });
  const mid = h('div', { class: 'mid fill' }, paper);
  const status = h('span', { class: 'pl-sr', 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' } });
  el.append(bar, mid, status);

  const now = h('div', { class: 'sc-now' });
  const roll = h('div', { class: 'sc-roll' });
  const pin = h('div', { class: 'sc-pin' });
  const ghostEl = h('div', { class: 'sc-ghost' });
  const marqueeEl = h('div', { class: 'sc-marquee', hidden: true });
  const put = (box, svg) => { box.innerHTML = svg; return box.firstElementChild; };

  function barIndexAtStep(s) {
    for (let i = 0; i < barStartSteps.length; ++i) {
      if (s < barStartSteps[i] + barLenSteps[i] - 1e-4) return i;
    }
    return Math.max(0, barStartSteps.length - 1);
  }

  function enrichNoteMarks(q, t, barIdx, step) {
    const tr = S().tracks[t], pat = q.patternIdx != null ? tr?.patterns?.[q.patternIdx] : null;
    const rawNt = pat && q.noteIdx != null ? pat.notes?.[q.noteIdx] : null;
    const arts = [], orns = [], slurs = [];
    if (rawNt?.a) arts.push('accent');
    if ((rawNt?.j & 3) === 3) arts.push('staccato');
    if ((rawNt?.j & 3) === 1) slurs.push({ number: 1, type: 'start' });
    const scMarks = S().score?.marks || [];
    for (const mk of scMarks) {
      if (mk.t != null && mk.t !== t) continue;
      if (mk.bar != null && mk.bar !== barIdx) continue;
      if (mk.step != null && step != null && Math.abs(mk.step - step) > 0.15) continue;
      if (mk.n != null && mk.n !== q.n) continue;
      if (mk.kind === 'art' && mk.value && mk.value !== 'none' && !arts.includes(mk.value)) arts.push(mk.value);
      else if (mk.kind === 'orn' && mk.value && mk.value !== 'none' && !orns.includes(mk.value)) orns.push(mk.value);
      else if (mk.kind === 'dy' && mk.value && mk.value !== 'none') q.dy = mk.value;
      else if (mk.kind === 'wedge' && mk.value && mk.value !== 'none') q.wedge = { type: mk.value === 'cresc' ? 'crescendo' : mk.value === 'dim' ? 'diminuendo' : mk.value, number: 1 };
      else if (mk.kind === 'slur' && mk.value && mk.value !== 'none') slurs.push({ number: 1, type: mk.value });
    }
    if (arts.length) q.articulations = arts;
    if (orns.length) q.ornaments = orns;
    if (slurs.length) q.slur = slurs;
  }

  /** Build ScoreDoc via S88Score.fromSong(S(), { preserveRepeats: true }) and partition into virtualized bar chunks */
  function lay() {
    const m = meter(), s = S(), scaleName = s.scale || 'MAJOR';
    chunks = []; sigs = null; gap = 40; tall = { up: 0, down: 0, at: [] };
    barStartSteps = []; barLenSteps = [];

    if (!s.sections?.length || ![...st.on].some(writes)) {
      doc = null; staves = []; total = 0;
      return;
    }

    doc = Score.fromSong(s, { preserveRepeats: true });
    const docBars = doc.bars || [];
    let curStep = 0;
    for (let bi = 0; bi < docBars.length; ++bi) {
      const b = docBars[bi], lenS = Math.max(1, Math.round((b.lenBeats ?? b.len ?? (m.num * 4 / m.den)) * 4));
      barStartSteps.push(curStep);
      barLenSteps.push(lenS);
      curStep += lenS;
    }
    total = curStep;

    // Map selected tracks to staves (respecting two-hand playsInto or automatic piano split)
    const selectedTracks = [...st.on].filter(writes).sort((a, b) => a - b);
    const activeParts = selectedTracks.map(t => {
      const part = (doc.parts || []).find(p => p.trackIdx === t);
      const tr = s.tracks[t];
      const pm = s.score?.playMap;
      const notes = (part?.notes || []).map(x => {
        const bi = x.barIndex ?? Math.floor(x.t * 4 / m.steps);
        const s0 = barStartSteps[bi] != null ? barStartSteps[bi] + (x.t * 4 - (docBars[bi]?.beatOffset ?? bi * (m.num * 4 / m.den)) * 4) : x.t * 4;
        const pBar = pm?.barToPlayed?.[bi]?.[0] ?? bi;
        let secK = docBars[bi]?.sectionIdx ?? 0;
        if (secK == null) secK = 0;
        const out = {
          ...x,
          s: Math.max(0, s0),
          l: Math.max(0.1, x.d * 4),
          patS: x.step,
          i: x.noteIdx ?? 0,
          k: secK,
          p: x.patternIdx ?? g.patAt(clamp(secK, 0, Math.max(0, s.sections.length - 1)), t),
          bar: bi,
          playedBar: pBar,
        };
        enrichNoteMarks(out, t, bi, x.step);
        return out;
      }).sort((a, b) => a.s - b.s || a.n - b.n);
      return {
        t,
        part,
        isDrums: tr.mode === 3,
        clef: clefOf(tr),
        into: part?.into || '',
        notes,
      };
    });

    const together = t => {
      const of = window.S88Edits.playsInto(s, t), head = of >= 0 ? of : t;
      const l = [head, ...window.S88Edits.handsOf(s, head)].filter(x => writes(x) && s.tracks[x].patterns.some(p => p.notes.length));
      return l.length ? l : [t];
    };
    const keyed = p => KEYS.test(s.tracks[p.t].name + ' ' + (s.tracks[p.t].patch?.name || ''));

    const each = activeParts.flatMap(p => {
      const split = !p.isDrums && keyed(p) && together(p.t).length === 1 && Win.halves(p.notes);
      if (split) {
        return [
          { ...p, clef: 'treble', notes: p.notes.filter((_, i) => !split[i]), hand: 'right', staffNum: 1 },
          { ...p, clef: 'bass', notes: p.notes.filter((_, i) => split[i]), hand: 'left', staffNum: 2, brace: true },
        ];
      }
      return [{ ...p, staffNum: 1, brace: !!p.into }];
    });

    // Dynamic marks from score or velocity inference
    const pair = each.length === 2 && (each[0].t === each[1].t || together(each[0].t).length === 2);
    const said = new Map();
    for (const l of pair ? [[...each[0].notes, ...each[1].notes].sort((a, b) => a.s - b.s)] : each.map(p => p.notes)) {
      Win.loud(l, m.steps).forEach((q, i) => { if (q) said.set(l[i], q); });
    }
    if (pair) {
      for (const [n, q] of [...said]) {
        if (q !== '>' && each[1].notes.includes(n)) {
          said.delete(n);
          const top = each[0].notes.find(x => x.s >= n.s - 0.1 && x.s < (Math.floor(n.s / m.steps + 1e-6) + 1) * m.steps);
          said.set(top || n, q);
        }
      }
    }

    staves = each.map((p, i) => {
      const left = p.hand ? p.hand === 'left' : (p.clef === 'bass' && activeParts.length > 1 && i > 0) || /left/i.test(s.tracks[p.t].name);
      const isKeys = !p.isDrums && ((activeParts.length === 2 && together(p.t).length === 2) || keyed(p));
      const printed = p.notes.some(n => n.fi);
      const guess = isKeys && !printed && sees.fingers;
      const f = guess ? Win.plain(p.notes, Win.fingers(p.notes, left), m.steps, left) : null;
      return {
        t: p.t,
        trackIdx: p.t,
        partId: 't' + p.t,
        staffNum: p.staffNum || 1,
        clef: p.clef,
        drums: p.isDrums,
        below: left,
        brace: !!p.brace,
        guess,
        printed,
        first: p,
        notes: p.notes.map((n, j) => ({ ...n, fi: f ? f[j] : n.fi, dy: n.dy || said.get(n) || '' })),
      };
    });

    if (!total || !staves.length) {
      total = 0;
      return;
    }

    const baseOpts = {
      barSteps: m.steps,
      num: m.num,
      den: m.den,
      fifths: Score.fifthsOf(s.key || 0, scaleName),
      minor: Score.minorish(scaleName),
      scale: scale(),
      fingers: sees.fingers,
    };
    const count = new Uint32Array(docBars.length + 1);
    for (const sf of staves) for (const n of sf.notes) ++count[clamp(n.bar ?? barIndexAtStep(n.s), 0, docBars.length)];

    let x = 0;
    for (let b = 0; b < docBars.length;) {
      let n = 0, sum = 0;
      while (n < 4 && b + n < docBars.length && (!n || sum + count[b + n] <= 44)) sum += count[b + n++];
      const chunkStart = barStartSteps[b];
      let chunkSteps = 0;
      const barMeta = [];
      for (let j = 0; j < n; ++j) {
        const bm = docBars[b + j];
        chunkSteps += barLenSteps[b + j];
        barMeta.push({
          number: bm.number || String(b + j + 1),
          lenBeats: bm.lenBeats ?? bm.len ?? (m.num * 4 / m.den),
          num: bm.num,
          den: bm.den,
          symbol: bm.symbol,
          fifths: bm.fifths,
          minor: bm.minor,
          clefChanges: bm.clefChanges,
          repeat: bm.repeat,
          ending: bm.ending ? { numbers: bm.ending, type: bm.endingStop || (bm.endingStart ? 'start' : 'continue') } : null,
          nav: bm.nav,
          barlineRight: bm.barlineRight,
          rehearsal: bm.rehearsal,
          tempos: bm.tempos,
        });
      }
      const c = {
        ...baseOpts,
        barOffset: b,
        barCount: n,
        barMeta,
        start: chunkStart,
        steps: chunkSteps,
        last: b + n >= docBars.length,
        x,
        w: 0,
        got: null,
        el: null,
        notes: null,
      };
      c.notes = near(c);
      c.w = Win.weigh(c.notes, c);
      x += c.w;
      chunks.push(c);
      b += n;
    }
  }

  const near = c => staves.map(s => {
    const l = s.notes, from = c.start - 64;
    let lo = 0, hi = l.length;
    while (lo < hi) { const q = (lo + hi) >> 1; if (l[q].s < from) lo = q + 1; else hi = q; }
    const out = [];
    for (let i = lo; i < l.length && l[i].s < c.start + c.steps + 16; ++i) {
      if (l[i].s + l[i].l > c.start) out.push(l[i]);
    }
    return { t: s.t, trackIdx: s.trackIdx, partId: s.partId, staffNum: s.staffNum, clef: s.clef, drums: s.drums, below: s.below, brace: s.brace, notes: out };
  });

  const width = () => { const c = chunks.at(-1); return c ? c.x + c.w : 0; };
  const chunkOf = s => {
    let lo = 0, hi = chunks.length - 1;
    while (lo < hi) { const q = (lo + hi + 1) >> 1; if (chunks[q].start <= s) lo = q; else hi = q - 1; }
    return chunks[lo];
  };
  const marksOf = c => (c.got && c.got.marks.length ? [...c.got.marks, [c.start + c.steps, c.w + c.got.marks[0][1]]] : [[c.start, 14], [c.start + c.steps, c.w + 14]]);
  const xOf = s => {
    const c = chunkOf(s);
    if (!c) return 0;
    const m = marksOf(c);
    if (s <= m[0][0]) return pinned() + c.x + m[0][1];
    for (let i = 1; i < m.length; ++i) {
      if (s <= m[i][0]) return pinned() + c.x + m[i - 1][1] + (s - m[i - 1][0]) / Math.max(1e-6, m[i][0] - m[i - 1][0]) * (m[i][1] - m[i - 1][1]);
    }
    return pinned() + c.x + c.w;
  };
  const timeAt = x => {
    x -= pinned();
    const c = chunks.find(q => x < q.x + q.w) || chunks.at(-1);
    if (!c) return 0;
    const m = marksOf(c);
    x -= c.x;
    if (x < m[0][1]) return c.start;
    for (let i = 1; i < m.length; ++i) {
      if (x < m[i][1]) return m[i - 1][0] + (x - m[i - 1][1]) / Math.max(1e-6, m[i][1] - m[i - 1][1]) * (m[i][0] - m[i - 1][0]);
    }
    return c.start + c.steps - 0.01;
  };
  const pinned = () => (sigs ? sigs.w : 0);

  let busy = 0, reanchor = null, anchoring = false;
  function look(most = 1) {
    if (!chunks.length) return false;
    const a = paper.scrollLeft - pinned(), w = paper.clientWidth, lo = a - w * AHEAD, hi = a + w * (1 + AHEAD), midX = a + w * 0.4;
    let todo = [];
    for (const c of chunks) {
      const on = c.x + c.w > lo && c.x < hi;
      if (on && !c.el) todo.push(c);
      else if (!on && c.el && (c.x + c.w < lo - w * 0.5 || c.x > hi + w * 0.5)) {
        c.el.remove(); c.el = null; c.lit = null;
        c.got = c.got && { marks: c.got.marks, staves: c.got.staves, bars: c.got.bars, staffBoxes: c.got.staffBoxes, geom: c.got.geom };
      }
    }
    const far = c => (c.x + c.w > a && c.x < a + w ? 0 : c.x >= a ? 1e6 : 2e6) + Math.abs(c.x + c.w / 2 - midX);
    todo.sort((p, q) => far(p) - far(q));
    for (const c of todo.slice(0, most)) if (!show(c)) return look(most);
    todo = todo.slice(most);
    if (todo.length && !busy) busy = setTimeout(() => { busy = 0; look(); }, 0);
    return todo.length > 0;
  }

  function show(c) {
    const got = Win.engrave(c.notes, { ...c, gap });
    if (!got) { c.el = h('div'); c.got = null; return true; }
    const ys = got.staves, k = c.scale, apart = ys.slice(1).map((y, i) => y - ys[i]), up = ys[0], down = got.height - ys.at(-1);
    const room = Math.max(gap, ...apart.map(q => q / k - 24));
    if (room > gap + 0.6) {
      gap = room;
      for (const q of chunks) { q.el?.remove(); q.el = null; }
      tall = { up: 0, down: 0, at: [] };
      sigs = null;
      return false;
    }
    if (!sigs) signs(c, got);
    if (up > tall.up + 0.5 || down > tall.down + 0.5) {
      tall.up = Math.max(tall.up, up);
      tall.down = Math.max(tall.down, down);
      tall.at = ys.map(y => y - ys[0]);
      high();
    }
    const was = c.w, held = c.x + pinned() + c.w <= paper.scrollLeft + 1;
    c.got = got; c.w = got.width;
    c.el = h('div', { class: 'sc-bars', style: { width: c.w + 'px' } });
    const e = h('div', { class: 'ink' });
    put(e, got.svg);
    c.el.append(e);
    c.up = up;
    place(c);

    // Bar numbers (.bn)
    for (let j = 0; j < c.barCount; ++j) {
      const bi = c.barOffset + j, bx = got.bars?.[j]?.x0 ?? (j === 0 ? 2 : edgeInChunk(c, barStartSteps[bi]));
      c.el.append(h('span', { class: 'bn', style: { left: (j === 0 ? 2 : bx - 14 * k) + 'px' } }, String(bi + 1)));
    }

    // Song chords (.chord)
    if (sees.chords) {
      let end = -99;
      const xFn = s => {
        const l = marksOf(c);
        for (let i = 1; i < l.length; ++i) if (s < l[i][0] - 1e-6) return l[i - 1][1] + Math.max(0, s - l[i - 1][0]) / Math.max(1e-6, l[i][0] - l[i - 1][0]) * (l[i][1] - l[i - 1][1]);
        return c.w;
      };
      for (const q of named(c.start, c.start + c.steps)) {
        const at = Math.max(xFn(q.s) - 4, end);
        if (at > c.w - 8) continue;
        const t = h('span', { class: 'chord', style: { left: at + 'px', 'font-size': clamp(11 * k, 13, 24) + 'px' } }, q.name);
        c.el.append(t);
        end = at + (q.name.length + 0.8) * clamp(11 * k, 13, 24) * 0.62;
      }
    }
    for (const q of got.ties) tie(c, q);
    c.el.classList.toggle('guess', staves.some(s => s.guess));
    roll.append(c.el);
    c.lit = [...e.querySelectorAll('.score-note')].map(n => ({ e: n, a: +n.dataset.s0, b: +n.dataset.s1 }));

    if (Math.abs(was - c.w) > 0.01) {
      let at = c.x + c.w;
      for (let i = chunks.indexOf(c) + 1; i < chunks.length; ++i) {
        chunks[i].x = at; at += chunks[i].w;
        if (chunks[i].el) chunks[i].el.style.left = chunks[i].x + 'px';
      }
      roll.style.width = width() + 'px';
      if (reanchor) paper.scrollLeft = Math.max(0, xOf(reanchor.at) - pinned() - reanchor.lead);
      else if (held) paper.scrollLeft += c.w - was;
    } else if (reanchor && !anchoring) {
      paper.scrollLeft = Math.max(0, xOf(reanchor.at) - pinned() - reanchor.lead);
    }
    lighted = -1;
    ring(true);
    drawSelBars();
    return true;
  }

  const edgeInChunk = (c, s) => {
    const l = marksOf(c);
    for (let i = 1; i < l.length; ++i) if (s <= l[i][0] + 1e-6) return l[i - 1][1] + Math.max(0, s - l[i - 1][0]) / Math.max(1e-6, l[i][0] - l[i - 1][0]) * (l[i][1] - l[i - 1][1]);
    return c.w;
  };
  const TOP = () => (sees.chords ? clamp(17 * scale(), 26, 40) : 16);
  const place = c => { c.el.style.left = c.x + 'px'; c.el.querySelector('.ink').style.top = TOP() + tall.up - c.up + 'px'; };
  function high() {
    const all = TOP() + tall.up + (tall.at.at(-1) || 0) + tall.down;
    roll.style.height = pin.style.height = all + 'px';
    for (const c of chunks) if (c.el && c.up != null) place(c);
    if (sigs) { sigs.e.style.top = TOP() + tall.up - sigs.up + 'px'; sigs.down(); }
  }
  function signs(c, got) {
    const e = h('div', { class: 'ink' }), m = meter(), k = c.scale;
    put(e, got.sig);
    const w = got.sigWidth + 22 * k;
    sigs = { e, w, up: got.staves[0] };
    pin.replaceChildren(
      e,
      ...got.staves.map((y) => h('span', { class: 'sc-metre', style: { left: got.sigWidth - 2 * k + 'px', top: 0, 'font-size': 18 * k + 'px', 'line-height': 12 * k + 'px', width: 20 * k + 'px' }, 'data-y': y }, String(m.num), h('br'), String(m.den))),
      ...got.staves.map(y => h('i', { class: 'rule', style: { left: got.sigWidth + 'px', width: 22 * k + 'px', height: 24 * k + 'px' }, 'data-y': y })),
      ...(staves.length > 1 ? staves.map((s, i) => s.first.hand === 'left' ? '' : h('b', { class: 'nm', style: { '--c': color(s.t) }, 'data-y': got.staves[i] - 40 * k }, nice(S().tracks[s.t].name))) : [])
    );
    pin.style.width = w + 'px';
    roll.style.left = w + 'px';
    const down = () => {
      for (const q of pin.querySelectorAll('[data-y]')) {
        q.style.top = TOP() + tall.up - sigs.up + +q.dataset.y - (q.classList.contains('nm') ? 0 : 24 * k) + 'px';
      }
    };
    sigs.down = down;
    down();
  }

  function tie(c, q) {
    const sf = staves[q.staff];
    if (!sf) return;
    const ny = c.got?.geom ? c.got.geom.pitchToY(q.staff, q.n, null, 0) : (c.got.staves[q.staff] - 12 * c.scale);
    const l = marksOf(c), at = l.find(z => Math.abs(z[0] - q.at) < 0.1)?.[1] ?? l[0][1];
    const out = q.side === 'out', a = out ? at + 7 * c.scale : 0, b = out ? c.w : at - 7 * c.scale;
    if (b - a < 3) return;
    const e = h('div', { class: 'tie', style: { left: a + 'px', width: b - a + 'px', height: 7 * c.scale + 'px' } });
    put(e, `<svg viewBox="0 0 100 10" preserveAspectRatio="none" width="100%" height="100%"><path d="${out ? 'M0 1Q40 10 100 10' : 'M0 10Q60 10 100 1'}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`);
    e.style.top = ny + 4 * c.scale + 'px';
    c.el.querySelector('.ink').append(e);
  }

  let said = null;
  function named(a, b) {
    if (!said) {
      said = [];
      let at = 0, was = '';
      const s = S(), mSteps = meter().steps;
      s.sections.forEach((q, k) => {
        let secStart = at, secEnd = at + g.secBars(q) * mSteps;
        if (doc?.bars?.length && barStartSteps.length === doc.bars.length) {
          const i0 = doc.bars.findIndex(bm => bm.sectionIdx === k);
          if (i0 >= 0) {
            let i1 = i0;
            while (i1 + 1 < doc.bars.length && doc.bars[i1 + 1].sectionIdx === k) ++i1;
            secStart = barStartSteps[i0];
            secEnd = barStartSteps[i1] + barLenSteps[i1];
          }
        }
        const id = window.S88Edits.sceneOf(s, k)?.prog, l = (s.progs || []).find(p => p.id === id)?.chords || [];
        let x = secStart;
        for (let i = 0; l.length && x < secEnd; ++i) {
          const c = l[i % l.length], name = window.S88ChordWhy.name(c, s);
          if (name !== was) said.push({ s: x, name });
          was = name;
          x += Math.max(0.25, c.beats * 4);
        }
        at = secEnd;
      });
    }
    return said.filter(q => q.s >= a && q.s < b);
  }

  function engrave() {
    const prevScroll = paper.scrollLeft;
    const at = chunks.length && prevScroll > 1 ? timeAt(prevScroll + pinned()) : null;
    const lead = at != null ? xOf(at) - pinned() - prevScroll : 0;
    reanchor = at != null ? { at, lead } : null;
    said = null;
    lay();
    clearTimeout(busy);
    busy = 0;
    roll.replaceChildren(now, ghostEl, marqueeEl);
    pin.replaceChildren();
    paper.classList.toggle('empty', !total);
    if (!total) {
      reanchor = null;
      paper.replaceChildren(h('p', { class: 'rnone' }, msg('score-no-notes-in-this-part-write')));
      return;
    }
    paper.replaceChildren(roll, pin);
    roll.style.width = width() + 'px';
    if (reanchor) {
      anchoring = true;
      paper.scrollLeft = Math.max(0, xOf(reanchor.at) - pinned() - reanchor.lead);
      look(6);
      paper.scrollLeft = Math.max(0, xOf(reanchor.at) - pinned() - reanchor.lead);
      look(6);
      anchoring = false;
      paper.scrollLeft = Math.max(0, xOf(reanchor.at) - pinned() - reanchor.lead);
    } else {
      paper.scrollLeft = 0;
      look(3);
    }
    look();
  }

  const listOf = t => {
    const l = staves.filter(s => s.t === t);
    return l.length > 1 ? l.flatMap(s => s.first.notes).sort((a, b) => a.s - b.s || a.n - b.n) : l[0]?.first.notes || [];
  };

  function ring(still) {
    roll.querySelectorAll('.ring').forEach(e => e.remove());
    roll.querySelectorAll('.score-note.sel').forEach(e => e.classList.remove('sel'));
    const o = chosen();
    if (!o) return;
    if (st.at && !A.U.roll.editCell) {
      A.U.roll.editCell = { k: st.at.k ?? U.k, t: st.at.t, p: st.at.p, existing: true };
    }
    const all = listOf(o.t).filter(n => n.i === o.i && n.p === o.p);
    if (!all.length) return;
    const n = all.reduce((a, b) => (Math.abs(b.s - o.off) < Math.abs(a.s - o.off) ? b : a));
    const c = chunkOf(n.s), i = staves.findIndex(q => q.t === o.t && q.first.notes.includes(n));
    if (st.at) { st.at.off = n.s; st.at.k = n.k; st.at.bar = n.bar ?? barIndexAtStep(n.s); }
    if (!c || !c.got || !c.el || i < 0) {
      if (!still && c) { reanchor = null; paper.scrollLeft = xOf(n.s) - paper.clientWidth * 0.4; look(); }
      return;
    }
    const inkEl = c.el.querySelector('.ink');
    const localBar = clamp((n.bar ?? barIndexAtStep(n.s)) - c.barOffset, 0, Math.max(0, c.barCount - 1));
    const ny = c.got.geom ? c.got.geom.pitchToY(i, n.n, n.sp, localBar) : c.got.staves[i] - 12 * c.scale;
    const nx = xOf(n.s) - pinned() - c.x + 4 * c.scale;
    inkEl.append(h('i', { class: 'ring', style: { left: nx + 'px', top: ny + 'px' } }));
    for (const idx of o.idxs || [o.i]) {
      inkEl.querySelectorAll(`.score-note[data-track="${o.t}"][data-note="${idx}"]`).forEach(elNote => elNote.classList.add('sel'));
    }
  }

  function drawSelBars() {
    roll.querySelectorAll('.sc-selbar').forEach(e => e.remove());
    if (!st.phrase || !chunks.length || !total) return;
    const b0 = clamp(st.phrase.fromBar, 0, barStartSteps.length - 1);
    const b1 = clamp(st.phrase.toBar, b0, barStartSteps.length - 1);
    const sA = barStartSteps[b0], sB = barStartSteps[b1] + barLenSteps[b1];
    const xA = b0 === 0 ? 0 : edge(sA), xB = sB >= total ? width() : edge(sB);
    if (xB > xA) roll.prepend(h('div', { class: 'sc-selbar', style: { left: xA + 'px', width: (xB - xA) + 'px' } }));
  }

  const tell = () => {
    const o = chosen();
    if (o) status.textContent = msg('score-step', { note: (S().tracks[o.t].mode === 3 ? g.padsOf(S().tracks[o.t])[o.note.n] : M.noteName(o.note.n)), step: (o.note.s + 1) });
  };

  // ---- Direct Staff Hit-Testing & Geometry
  function chunkAtClient(clientX, clientY) {
    for (const c of chunks) {
      if (!c.el || !c.got) continue;
      const r = c.el.getBoundingClientRect();
      if (clientX >= r.left - 2 && clientX <= r.right + 2) {
        const ink = c.el.querySelector('.ink'), ir = ink.getBoundingClientRect();
        return { c, ink, lx: clientX - ir.left, ly: clientY - ir.top, inkRect: ir };
      }
    }
    return null;
  }

  function staffTargetAt(clientX, clientY) {
    const hit = chunkAtClient(clientX, clientY);
    if (!hit || !hit.c.got?.geom) return null;
    const { c, lx, ly, inkRect } = hit, geom = c.got.geom;
    const barBox = geom.barAtX(lx) || c.got.bars?.[0];
    const staffBox = geom.staffAtY(ly) || c.got.staffBoxes?.[0];
    if (!barBox || !staffBox) return null;
    const sf = staves[staffBox.staffIdx] || staves[0];
    const localBi = clamp(barBox.barIndex - c.barOffset, 0, Math.max(0, c.barCount - 1));
    const gridSteps = clamp(inputDurationSixteenths(), 0.5, 4);
    const gridBeats = gridSteps / 4;
    const rawBeat = geom.xToBeat(lx);
    const beatInBar = clamp(Math.floor((rawBeat - barBox.beat0 + gridBeats * 0.25) / gridBeats) * gridBeats, 0, Math.max(0, barBox.lenBeats - gridBeats * 0.25));
    const qBeat = barBox.beat0 + beatInBar;
    const pitch = geom.yToPitch(staffBox.staffIdx, ly, localBi);
    let midi = pitch.midi;
    if (!sf.drums && st.acc != null) {
      midi = clamp((pitch.octave + 1) * 12 + STEP_SEMI[pitch.step] + st.acc, 0, 127);
    }
    if (sf.drums) {
      const pads = M.padsOf(S().tracks[sf.t]);
      midi = clamp(Math.round((staffBox.botY - ly) / Math.max(1, staffBox.space * 0.5)), 0, Math.max(0, pads - 1));
    }
    const gx = geom.beatToX(qBeat);
    const gy = sf.drums
      ? staffBox.topY + staffBox.space * 2
      : geom.pitchToY(staffBox.staffIdx, midi, st.acc, localBi);
    return {
      c,
      geom,
      inkRect,
      barIdx: barBox.barIndex,
      localBi,
      staffIdx: staffBox.staffIdx,
      staffBox,
      t: sf.t,
      drums: sf.drums,
      stepInBar: beatInBar * 4,
      midi,
      gx,
      gy,
    };
  }

  function showGhost(ev) {
    if ((st.tool !== 'note' && st.tool !== 'rest') || !total) {
      ghostEl.replaceChildren();
      return;
    }
    const tgt = staffTargetAt(ev.clientX, ev.clientY);
    if (!tgt) { ghostEl.replaceChildren(); return; }
    const x = tgt.c.x + tgt.gx, y = TOP() + tall.up - tgt.c.up + tgt.gy, sp = tgt.staffBox.space;
    let extra = '';
    if (st.tool === 'note') {
      const topY = tgt.staffBox.topY, botY = tgt.staffBox.botY;
      for (let ly = topY - sp; ly >= tgt.gy - 1; ly -= sp) {
        const wy = TOP() + tall.up - tgt.c.up + ly;
        extra += `<line x1="${x - sp}" y1="${wy}" x2="${x + sp}" y2="${wy}" stroke="#0b62d6" stroke-width="1"/>`;
      }
      for (let ly = botY + sp; ly <= tgt.gy + 1; ly += sp) {
        const wy = TOP() + tall.up - tgt.c.up + ly;
        extra += `<line x1="${x - sp}" y1="${wy}" x2="${x + sp}" y2="${wy}" stroke="#0b62d6" stroke-width="1"/>`;
      }
      const rx = sp * 0.58, ry = sp * 0.41;
      extra += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-22 ${x} ${y})" fill="${st.dur === 'whole' || st.dur === 'half' ? 'none' : '#0b62d6'}" stroke="#0b62d6" stroke-width="1.5"/>`;
    } else {
      extra += `<rect x="${x - sp * 0.5}" y="${y - sp * 0.3}" width="${sp}" height="${sp * 0.6}" fill="#0b62d6"/>`;
    }
    const w = Math.max(40, width()), ht = Math.max(80, parseFloat(roll.style.height) || 160);
    ghostEl.innerHTML = `<svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" style="opacity:.45">${extra}</svg>`;
  }

  // ---- Pointer Interactions (Click, Drag Pitch/Beat, Marquee Phrase Select)
  let dragOp = null;
  function noteFromEl(elNote, c, yInk) {
    const s = +elNote.dataset.s0;
    const tAttr = elNote.dataset.track != null ? +elNote.dataset.track : null;
    const iAttr = elNote.dataset.note != null ? +elNote.dataset.note : null;
    const bAttr = elNote.dataset.bar != null ? +elNote.dataset.bar : null;
    if (tAttr != null && iAttr != null) {
      const match = staves.flatMap(sf => sf.first.notes).find(n => n.t === tAttr && n.i === iAttr && (bAttr == null || n.bar === bAttr));
      if (match) return { ...match, t: tAttr };
    }
    const hsY = (i, n) => c.got?.geom ? c.got.geom.pitchToY(i, n, null, 0) : c.got.staves[i] - 12 * c.scale;
    const all = staves.flatMap((q, i) => q.first.notes.filter(n => n.s <= s + 0.6 && n.s + n.l > s - 0.1).map(n => ({ n, t: q.t, far: Math.abs(hsY(i, n.n) - yInk) + Math.abs(n.s - s) * 3 })));
    return all.length ? { ...all.reduce((a, b) => (b.far < a.far ? b : a)).n, t: all.reduce((a, b) => (b.far < a.far ? b : a)).t } : null;
  }

  paper.addEventListener('pointermove', ev => {
    if (!dragOp) { showGhost(ev); return; }
    if (dragOp.kind === 'marquee') {
      const r = roll.getBoundingClientRect();
      const x1 = clamp(ev.clientX - r.left, 0, width()), y1 = clamp(ev.clientY - r.top, 0, parseFloat(roll.style.height) || 200);
      dragOp.x1 = x1; dragOp.y1 = y1;
      const lx = Math.min(dragOp.x0, x1), ly = Math.min(dragOp.y0, y1), lw = Math.abs(x1 - dragOp.x0), lh = Math.abs(y1 - dragOp.y0);
      marqueeEl.hidden = lw < 4 && lh < 4;
      marqueeEl.style.left = lx + 'px'; marqueeEl.style.top = ly + 'px';
      marqueeEl.style.width = lw + 'px'; marqueeEl.style.height = lh + 'px';
      return;
    }
    if (dragOp.kind === 'pitch' && dragOp.tgt) {
      const dy = ev.clientY - dragOp.startY, dx = ev.clientX - dragOp.startX;
      if (!dragOp.moved && Math.hypot(dx, dy) < 5) return;
      dragOp.moved = true;
      const geom = dragOp.tgt.geom, inkRect = dragOp.tgt.inkRect;
      const ly = ev.clientY - inkRect.top;
      const np = geom.yToPitch(dragOp.tgt.staffIdx, ly, dragOp.tgt.localBi);
      const nextMidi = dragOp.tgt.drums ? clamp(dragOp.baseMidi - Math.round(dy / 6), 0, M.padsOf(S().tracks[dragOp.t]) - 1) : np.midi;
      if (nextMidi !== dragOp.curMidi) {
        if (dragOp.sounding != null) M.noteOff(dragOp.t, dragOp.sounding);
        dragOp.curMidi = nextMidi;
        dragOp.sounding = nextMidi;
        M.noteOn(dragOp.t, nextMidi, 96);
        noteEdit(dragOp, { n: nextMidi, ...(st.acc != null ? { sp: st.acc } : {}) }, dragOp.mergeId);
      }
      const dSteps = Math.round(dx / Math.max(12, 18 * scale())) * (st.tuplet ? 2 / 3 : 1);
      if (Math.abs(dSteps - dragOp.curDs) >= 1) {
        const delta = dSteps - dragOp.curDs;
        dragOp.curDs = dSteps;
        noteEdit(dragOp, { ds: delta }, dragOp.mergeId);
        if (st.at) {
          st.at.off += delta * rateOf(S().tracks[dragOp.t]);
          dragOp.bar = st.at.bar = barIndexAtStep(st.at.off);
        }
      }
    }
  });

  paper.addEventListener('pointerleave', () => { ghostEl.replaceChildren(); });

  function noteHitAt(ev, hit) {
    if (!hit) return null;
    const noteEl = ev.target?.closest?.('.score-note');
    if (noteEl) return { o: noteFromEl(noteEl, hit.c, hit.ly), el: noteEl };
    const hits = hit.c?.got?.hits;
    if (!hits || !hits.length) return null;
    let best = null, bestDist = Infinity;
    for (const ht of hits) {
      if (ht.kind !== 'note') continue;
      const pad = 4;
      if (hit.lx >= ht.x - pad && hit.lx <= ht.x + ht.w + pad && hit.ly >= ht.y - pad && hit.ly <= ht.y + ht.h + pad) {
        const d = Math.hypot(hit.lx - ht.cx, hit.ly - ht.cy);
        if (d < bestDist) { best = ht; bestDist = d; }
      }
    }
    if (!best) return null;
    const match = staves.flatMap(sf => sf.first.notes).find(n =>
      n.t === best.trackIdx && n.i === best.noteIdx && (best.barIndex == null || (n.bar ?? barIndexAtStep(n.s)) === best.barIndex)
    );
    if (match) return { o: { ...match, t: best.trackIdx }, el: null };
    const sf = staves[best.staffIdx] || staves.find(q => q.t === best.trackIdx);
    if (!sf) return null;
    const inBar = sf.first.notes.filter(n => (n.bar ?? barIndexAtStep(n.s)) === best.barIndex);
    if (!inBar.length) return null;
    const nearest = inBar.reduce((a, b) => (Math.abs(a.n - (best.pitch ?? a.n)) <= Math.abs(b.n - (best.pitch ?? b.n)) ? a : b));
    return { o: { ...nearest, t: sf.t }, el: null };
  }

  paper.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !total) return;
    const hit = chunkAtClient(ev.clientX, ev.clientY);
    const noteHit = noteHitAt(ev, hit);
    const restEl = ev.target.closest?.('.score-rest');

    if (st.tool === 'erase') {
      if (noteHit?.o) {
        const o = noteHit.o;
        if (o.p >= 0 && o.i != null) {
          run('notation.erase', { t: o.t, p: o.p, idxs: [o.i] });
          clearSel();
        }
      } else if (restEl) {
        const b = +restEl.dataset.bar;
        const sf = staves[+restEl.dataset.staff] || staves[0];
        if (Number.isInteger(b) && sf) run('notation.erase', { t: sf.t, fromBar: b, toBar: b, rests: true, marks: false });
      } else {
        const tgt = staffTargetAt(ev.clientX, ev.clientY);
        if (tgt) run('notation.erase', { t: tgt.t, fromBar: tgt.barIdx, toBar: tgt.barIdx, rests: true, marks: false });
      }
      return;
    }

    if (st.tool === 'rest') {
      const tgt = staffTargetAt(ev.clientX, ev.clientY);
      if (!tgt) return;
      const tr = S().tracks[tgt.t], l = inputDurationSixteenths() * rateOf(tr);
      run('notation.note.put', { t: tgt.t, bar: tgt.barIdx, step: tgt.stepInBar, l, vc: st.voice, rest: true });
      return;
    }

    if (st.tool === 'note') {
      const tgt = staffTargetAt(ev.clientX, ev.clientY);
      if (!tgt) return;
      paper.focus({ preventScroll: true });
      const tr = S().tracks[tgt.t], l = inputDurationSixteenths() * rateOf(tr);
      const putArgs = {
        t: tgt.t,
        bar: tgt.barIdx,
        step: tgt.stepInBar,
        n: tgt.midi,
        l,
        vc: st.voice,
        ...(st.acc ? { sp: st.acc } : {}),
        ...(st.tuplet ? { tup: [3, 2] } : {}),
      };
      M.noteOn(tgt.t, tgt.midi, 100);
      const res = run('notation.note.put', putArgs);
      if (res !== false) {
        const curSel = Not?.getSelection?.();
        const first = curSel?.notes?.[0];
        if (first) {
          syncSelection([{ ...first, k: 0, bar: tgt.barIdx }], tgt.barIdx, tgt.barIdx, [tgt.t]);
          dragOp = {
            kind: 'pitch',
            t: first.t,
            p: first.p,
            bar: tgt.barIdx,
            idxs: [first.i],
            tgt,
            baseMidi: tgt.midi,
            curMidi: tgt.midi,
            curDs: 0,
            startX: ev.clientX,
            startY: ev.clientY,
            moved: false,
            sounding: tgt.midi,
            mergeId: 'score.put.' + performance.now(),
          };
        } else {
          setTimeout(() => M.noteOff(tgt.t, tgt.midi), 180);
        }
      } else {
        setTimeout(() => M.noteOff(tgt.t, tgt.midi), 180);
      }
      return;
    }

    // Select tool
    if (noteHit?.o) {
      const o = noteHit.o;
      paper.focus({ preventScroll: true });
        take(o, ev.shiftKey);
        if (!ev.shiftKey) {
          const tgt = staffTargetAt(ev.clientX, ev.clientY);
          dragOp = {
            kind: 'pitch',
            t: o.t,
            p: o.p,
            bar: o.bar ?? st.at?.bar ?? tgt?.barIdx,
            idxs: chosen()?.idxs || [o.i],
            tgt,
            baseMidi: o.n,
            curMidi: o.n,
            curDs: 0,
            startX: ev.clientX,
            startY: ev.clientY,
            moved: false,
            sounding: null,
            mergeId: 'score.drag.' + performance.now(),
          };
        }
        return;
    }

    // Empty background in Select tool: start marquee drag (or locate on short click)
    const r = roll.getBoundingClientRect();
    const x0 = clamp(ev.clientX - r.left, 0, width()), y0 = clamp(ev.clientY - r.top, 0, parseFloat(roll.style.height) || 200);
    dragOp = { kind: 'marquee', x0, y0, x1: x0, y1: y0, clientX: ev.clientX, clientY: ev.clientY, shift: ev.shiftKey };
  });

  const onPointerUp = () => {
    if (!dragOp) return;
    const op = dragOp;
    dragOp = null;
    marqueeEl.hidden = true;
    if (op.sounding != null) M.noteOff(op.t, op.sounding);
    if (op.kind === 'marquee') {
      const dist = Math.hypot(op.x1 - op.x0, op.y1 - op.y0);
      if (dist < 6) {
        const tgt = staffTargetAt(op.clientX, op.clientY);
        if (tgt) {
          if (op.shift && st.phrase) {
            const b0 = Math.min(st.phrase.fromBar, tgt.barIdx), b1 = Math.max(st.phrase.toBar, tgt.barIdx);
            const inRange = [];
            for (const sf of staves) for (const nt of sf.first.notes) {
              const nb = nt.bar ?? barIndexAtStep(nt.s);
              if (nb >= b0 && nb <= b1) inRange.push({ ...nt, t: sf.t, bar: nb });
            }
            syncSelection(inRange, b0, b1, [...new Set(staves.map(sf => sf.t))]);
          } else {
            clearSel();
            const pm = S().score?.playMap;
            const pb = pm?.barToPlayed?.[tgt.barIdx]?.[0] ?? tgt.barIdx;
            C.exec('transport.locate', { bar: pb * meter().steps / 16 });
          }
        }
        return;
      }
      // Marquee select notes inside rectangle
      const lx0 = Math.min(op.x0, op.x1), lx1 = Math.max(op.x0, op.x1);
      const ly0 = Math.min(op.y0, op.y1), ly1 = Math.max(op.y0, op.y1);
      const sA = timeAt(lx0 + pinned()), sB = timeAt(lx1 + pinned());
      const b0 = barIndexAtStep(Math.min(sA, sB)), b1 = barIndexAtStep(Math.max(sA, sB));
      const picked = [];
      for (const c of chunks) {
        if (!c.el || !c.got?.hits) continue;
        const inkTop = TOP() + tall.up - c.up;
        for (const ht of c.got.hits) {
          if (ht.kind !== 'note') continue;
          const gx = c.x + ht.cx, gy = inkTop + ht.cy;
          if (gx >= lx0 && gx <= lx1 && gy >= ly0 && gy <= ly1) {
            const found = staves.flatMap(sf => sf.first.notes).find(n => n.t === ht.trackIdx && n.i === ht.noteIdx && (n.bar ?? barIndexAtStep(n.s)) === ht.barIndex);
            if (found) picked.push({ ...found, t: ht.trackIdx });
          }
        }
      }
      if (!picked.length) {
        for (const sf of staves) for (const nt of sf.first.notes) {
          const nb = nt.bar ?? barIndexAtStep(nt.s);
          if (nb >= b0 && nb <= b1) picked.push({ ...nt, t: sf.t, bar: nb });
        }
      }
      const trks = [...new Set((picked.length ? picked : staves).map(x => x.t))];
      syncSelection(picked, b0, b1, trks);
    }
  };
  window.addEventListener('pointerup', onPointerUp);

  // ---- Right-Click Phrase Variation Menu (R3)
  function resolveContextPhrase(ev) {
    if (st.phrase && st.phrase.fromBar <= st.phrase.toBar) {
      return {
        tracks: st.phrase.tracks.length ? st.phrase.tracks : [U.t],
        fromBar: st.phrase.fromBar,
        toBar: st.phrase.toBar,
      };
    }
    const hit = chunkAtClient(ev.clientX, ev.clientY);
    const noteHit = noteHitAt(ev, hit);
    if (noteHit?.o) {
      const o = noteHit.o;
      take(o, false);
      return { tracks: [o.t], fromBar: o.bar ?? barIndexAtStep(o.s), toBar: o.bar ?? barIndexAtStep(o.s) };
    }
    const tgt = staffTargetAt(ev.clientX, ev.clientY);
    const barIdx = tgt ? tgt.barIdx : barIndexAtStep(timeAt(paper.scrollLeft + paper.clientWidth * 0.3));
    const trk = tgt ? tgt.t : (writes(U.t) ? U.t : ([...st.on].find(writes) ?? 0));
    syncSelection([], barIdx, barIdx, [trk]);
    return { tracks: [trk], fromBar: barIdx, toBar: barIdx };
  }

  function varyPhrase(ctx, kind, extra = {}) {
    const res = run('notation.vary', {
      kind,
      tracks: ctx.tracks,
      fromBar: ctx.fromBar,
      toBar: ctx.toBar,
      mode: extra.mode || 'after',
      ...extra,
    });
    if (res !== false) {
      const nextSel = Not?.getSelection?.();
      if (nextSel) {
        syncSelection(nextSel.notes.map(n => ({ ...n, k: 0 })), nextSel.fromBar, nextSel.toBar, nextSel.tracks);
      }
      g.paint();
    }
  }

  const openTransposeMenu = (at, ctx) => P.menu(at, [
    { head: msg('score-vary-transpose') },
    ...[[2, '+2'], [3, '+3'], [4, '+4'], [5, '+5'], [7, '+7'], [12, '+12'], [-12, '-12']].map(([semi, lbl]) => ({
      label: msg('score-vary-transpose') + ' ' + lbl,
      go: () => varyPhrase(ctx, 'transpose', { semitones: semi }),
    })),
  ], { label: msg('score-vary-transpose') });

  const openSequenceMenu = (at, ctx) => P.menu(at, [
    { head: msg('score-vary-sequence') },
    ...[[1, '+1'], [2, '+2'], [-1, '-1'], [-2, '-2']].map(([by, lbl]) => ({
      label: msg('score-vary-sequence') + ' ' + lbl,
      go: () => varyPhrase(ctx, 'sequence', { steps: by }),
    })),
  ], { label: msg('score-vary-sequence') });

  const openEndingVaryMenu = (at, ctx) => P.menu(at, [
    { head: msg('score-vary-ending') },
    { label: msg('score-vary-ending'), go: () => varyPhrase(ctx, 'ending', { mode: 'ending' }) },
    { label: msg('score-vary-transpose') + ' +12', go: () => varyPhrase(ctx, 'ending', { mode: 'ending', subKind: 'transpose', semitones: 12 }) },
    { label: msg('score-vary-embellish'), go: () => varyPhrase(ctx, 'ending', { mode: 'ending', subKind: 'embellish' }) },
    { label: msg('score-vary-invert'), go: () => varyPhrase(ctx, 'ending', { mode: 'ending', subKind: 'invert' }) },
  ], { label: msg('score-vary-ending') });

  paper.addEventListener('contextmenu', ev => {
    if (!total) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ctx = resolveContextPhrase(ev);
    const items = [
      { head: msg('score-vary-after') },
      { label: msg('score-vary-repeat'), go: () => varyPhrase(ctx, 'repeat') },
      { label: msg('score-vary-transpose'), sub: true, go: () => openTransposeMenu(paper, ctx) },
      { label: msg('score-vary-sequence'), sub: true, go: () => openSequenceMenu(paper, ctx) },
      { label: msg('score-vary-invert'), go: () => varyPhrase(ctx, 'invert', { mode: 'diatonic' }) },
      { label: msg('score-vary-invert-chr'), go: () => varyPhrase(ctx, 'invert', { mode: 'chromatic' }) },
      { label: msg('score-vary-retro'), go: () => varyPhrase(ctx, 'retro') },
      { label: msg('score-vary-diminution'), go: () => varyPhrase(ctx, 'diminution', { tile: true }) },
      { label: msg('score-vary-augmentation'), go: () => varyPhrase(ctx, 'augmentation') },
      { label: msg('score-vary-embellish'), go: () => varyPhrase(ctx, 'embellish') },
      '-',
      { label: msg('score-vary-harmonize'), go: () => varyPhrase(ctx, 'harmonize', { by: 2 }) },
      { label: msg('score-vary-arpeggiate'), go: () => varyPhrase(ctx, 'arpeggiate') },
      { label: msg('score-vary-alberti'), go: () => varyPhrase(ctx, 'alberti') },
      { label: msg('score-vary-simplify'), go: () => varyPhrase(ctx, 'simplify') },
      { label: msg('score-vary-shape-cresc'), go: () => varyPhrase(ctx, 'shape', { contour: 'cresc' }) },
      { label: msg('score-vary-shape-dim'), go: () => varyPhrase(ctx, 'shape', { contour: 'dim' }) },
      { label: msg('score-vary-shape-stacc'), go: () => varyPhrase(ctx, 'shape', { contour: 'none', articulation: 'staccato' }) },
      { label: msg('score-vary-ending'), sub: true, go: () => openEndingVaryMenu(paper, ctx) },
      '-',
      { head: msg('score-bars-actions') },
      { label: msg('score-repeat-wrap'), go: () => run('notation.repeat.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, times: 2 }) },
      { label: msg('score-ending-1'), go: () => run('notation.ending.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, passes: [1] }) },
      { label: msg('score-ending-2'), go: () => run('notation.ending.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, passes: [2] }) },
      { label: msg('score-bar-insert'), go: () => run('notation.bar.insert', { at: ctx.toBar + 1, count: 1 }) },
      { label: msg('score-bar-remove'), bad: true, off: !C.when('notation.bar.remove', { at: ctx.fromBar, count: 1 }), go: () => run('notation.bar.remove', { at: ctx.fromBar, count: 1 }) },
    ];
    P.menu(paper, items, { label: msg('score-vary-menu') });
  });

  // ---- Menus for Attributes, Markings, Repeats, Note Options, Save, Import
  const activeBarIndex = () => st.at?.bar ?? st.phrase?.fromBar ?? barIndexAtStep(timeAt(paper.scrollLeft + pinned() + 20));
  const activeTrackIndex = () => writes(U.t) ? U.t : ([...st.on].find(writes) ?? 0);

  function openNoteOptsMenu(at) {
    P.menu(at, [
      { head: msg('score-duration') },
      ...DURS.map(([id, , key]) => ({ label: msg(key), on: st.dur === id, go: () => { st.dur = id; draw(); } })),
      '-',
      { label: msg('score-dot'), check: true, on: st.dot, go: () => { st.dot = !st.dot; draw(); } },
      { label: msg('score-tie'), check: true, on: st.tie, go: () => {
        const o = chosen();
        if (o) { noteEdit(o, { tie: 'start' }); if (st.at) aim(st.at); }
        else st.tie = !st.tie;
        draw();
      } },
      { label: msg('score-tuplet'), check: true, on: st.tuplet, go: () => { st.tuplet = !st.tuplet; draw(); } },
      '-',
      { head: msg('score-accidental') },
      ...ACCS.map(([val, , key]) => ({ label: msg(key), on: st.acc === val, go: () => {
        st.acc = val;
        const o = chosen();
        if (o && val != null) { noteEdit(o, { sp: val }); if (st.at) aim(st.at); }
        draw();
      } })),
    ], { label: msg('score-note-opts') });
  }

  function openAttrMenu(at) {
    const t = activeTrackIndex(), b = activeBarIndex(), s = S(), tr = s.tracks[t];
    if (!tr) return;
    const fNow = Score.fifthsOf(s.key || 0, s.scale || 'MAJOR');
    const paired = tr.playsInto >= 0, otherPitched = s.tracks.findIndex((x, i) => i !== t && x.mode !== 3 && x.mode !== 4 && x.playsInto < 0);
    P.menu(at, [
      { head: msg('score-key-sig') },
      ...KEY_FIFTHS.map(([f, nm]) => ({ label: nm + ' (' + (f >= 0 ? '+' + f : f) + ')', on: f === fNow, go: () => run('notation.attr.set', { t, fifths: f }) })),
      '-',
      { head: msg('score-tempo-bpm') },
      h('div', { class: 'sc-pop' },
        P.range({ id: 'sc-bpm', label: msg('score-tempo-bpm'), min: M.BPM_MIN, max: M.BPM_MAX, step: 1, value: s.bpm || 120, format: v => Math.round(v) + ' BPM', set: (v, drag) => run('notation.attr.set', { t, bpm: v }, drag), done: () => g.paint() })
      ),
      '-',
      { head: msg('score-clef') },
      ...['treble', 'bass', 'alto', 'tenor', 'percussion', 'treble-8'].map(cl => ({
        label: msg('score-clef-' + (cl === 'percussion' ? 'perc' : cl)),
        on: clefOf(tr) === cl,
        go: () => run('notation.attr.set', { t, bar: 0, clef: cl }),
      })),
      '-',
      { head: msg('score-staff-setup') },
      paired
        ? { label: msg('score-unpair-hands'), go: () => run('notation.attr.set', { t, playsInto: -1 }) }
        : { label: msg('score-two-hand'), off: otherPitched < 0 || !C.when('notation.attr.set', { t, playsInto: otherPitched }), go: () => run('notation.attr.set', { t, playsInto: otherPitched }) },
      { label: msg('score-rehearsal'), go: () => {
        const inp = h('input', { class: 'pl-in', value: doc?.bars?.[b]?.rehearsal || '', maxlength: 16, 'aria-label': msg('score-rehearsal') });
        const form = h('form', { class: 'sc-pop', onsubmit: ev => { ev.preventDefault(); P.closeMenu(); run('notation.attr.set', { t, bar: b, rehearsal: inp.value.trim() }); } },
          h('label', null, msg('score-rehearsal'), inp),
          h('button', { type: 'submit', class: 'pl-b' }, msg('app-ok'))
        );
        P.menu(at, [form], { label: msg('score-rehearsal') });
        inp.focus();
      } },
      { label: msg('score-bar-insert-before'), off: !C.when('notation.bar.insert', { at: b, count: 1 }), go: () => run('notation.bar.insert', { at: b, count: 1 }) },
      { label: msg('score-bar-insert'), off: !C.when('notation.bar.insert', { at: b + 1, count: 1 }), go: () => run('notation.bar.insert', { at: b + 1, count: 1 }) },
      { label: msg('score-bar-remove'), bad: true, off: !C.when('notation.bar.remove', { at: b, count: 1 }), go: () => run('notation.bar.remove', { at: b, count: 1 }) },
    ], { label: msg('score-attrs') });
  }

  function openMarksMenu(at) {
    const o = chosen();
    const editMark = patch => {
      if (!o) { g.say(msg('score-choose-a-sound-to-see-its')); return; }
      noteEdit(o, patch);
      if (st.at) aim(st.at);
    };
    P.menu(at, [
      { head: msg('score-dynamics') },
      ...DYNS.map(dy => ({ label: dy, off: !o, go: () => editMark({ dy }) })),
      { label: msg('score-cresc'), off: !o, go: () => editMark({ wedge: 'crescendo' }) },
      { label: msg('score-dim'), off: !o, go: () => editMark({ wedge: 'diminuendo' }) },
      '-',
      { head: msg('score-articulation') },
      ...ARTS.map(art => ({ label: art === 'none' ? 'Clear articulation' : art, off: !o, go: () => editMark({ art }) })),
      '-',
      { head: msg('score-ornament') },
      ...ORNS.map(orn => ({ label: orn === 'none' ? 'Clear ornament' : orn, off: !o, go: () => editMark({ orn }) })),
      '-',
      { head: msg('score-finger') },
      ...[1, 2, 3, 4, 5].map(fi => ({ label: msg('score-finger') + ' ' + fi, off: !o, go: () => editMark({ fi }) })),
      { label: msg('score-lyric'), off: !o, go: () => {
        if (!o) return;
        const inp = h('input', { class: 'pl-in', value: o.note.w || '', maxlength: 24, 'aria-label': msg('score-lyric') });
        const form = h('form', { class: 'sc-pop', onsubmit: ev => { ev.preventDefault(); P.closeMenu(); editMark({ w: inp.value.trim() }); } },
          h('label', null, msg('score-lyric'), inp),
          h('button', { type: 'submit', class: 'pl-b' }, msg('app-ok'))
        );
        P.menu(at, [form], { label: msg('score-lyric') });
        inp.focus();
      } },
    ], { label: msg('score-marks') });
  }

  function openRepeatsMenu(at) {
    const b0 = st.phrase?.fromBar ?? activeBarIndex(), b1 = st.phrase?.toBar ?? b0;
    const wMax = Math.max(0, barStartSteps.length - 1);
    const barEnd = clamp(b1, b0, wMax);
    P.menu(at, [
      { head: msg('score-repeat-wrap') },
      { label: msg('score-repeat-wrap') + ' \u00d72', off: !C.when('notation.repeat.set', { fromBar: b0, toBar: barEnd, times: 2 }), go: () => run('notation.repeat.set', { fromBar: b0, toBar: barEnd, times: 2 }) },
      { label: msg('score-repeat-wrap') + ' \u00d73', off: !C.when('notation.repeat.set', { fromBar: b0, toBar: barEnd, times: 3 }), go: () => run('notation.repeat.set', { fromBar: b0, toBar: barEnd, times: 3 }) },
      { label: msg('score-repeat-clear'), off: !C.when('notation.repeat.set', { fromBar: b0, toBar: barEnd, clear: true }), go: () => run('notation.repeat.set', { fromBar: b0, toBar: barEnd, clear: true }) },
      '-',
      { label: msg('score-ending-1'), off: !C.when('notation.ending.set', { fromBar: b0, toBar: barEnd, passes: [1] }), go: () => run('notation.ending.set', { fromBar: b0, toBar: barEnd, passes: [1] }) },
      { label: msg('score-ending-2'), off: !C.when('notation.ending.set', { fromBar: b0, toBar: barEnd, passes: [2] }), go: () => run('notation.ending.set', { fromBar: b0, toBar: barEnd, passes: [2] }) },
      { label: msg('score-ending-clear'), off: !C.when('notation.ending.set', { fromBar: b0, toBar: barEnd, clear: true }), go: () => run('notation.ending.set', { fromBar: b0, toBar: barEnd, clear: true }) },
      '-',
      { head: msg('score-repeats') },
      ...[['segno', 'score-nav-segno'], ['coda', 'score-nav-coda'], ['dacapo', 'score-nav-dacapo'], ['dalsegno', 'score-nav-dalsegno'], ['tocoda', 'score-nav-tocoda'], ['fine', 'score-nav-fine']].map(([kind, kId]) => ({
        label: msg(kId),
        off: !C.when('notation.jump.set', { kind, bar: b0 }),
        go: () => run('notation.jump.set', { kind, bar: b0 }),
      })),
      { label: msg('score-nav-clear'), go: () => {
        for (const j of S().score?.jumps || []) if (j.bar === b0) run('notation.jump.set', { kind: j.kind, bar: b0, clear: true });
      } },
    ], { label: msg('score-repeats') });
  }

  // ---- Save & Import & MusicXML Inspector (ZERO ABC!)
  function saveSvg() {
    if (!doc || !doc.parts?.length) return;
    const svg = Engrave.svgFile(doc, { width: 960 });
    if (!svg) return;
    const a = h('a', { href: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), download: nice(S().name || 'Score') + ' score.svg' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  }
  function exportXml(mode) {
    const opts = mode === 'mxl' ? { mix: false, musicxml: 'mxl', mxl: true } : { mix: false, musicxml: 'written' };
    window.S88ExportPage.ask(opts).then(
      r => g.say(r && r.error ? msg('score-not-saved', { error: r.error }) : msg('score-saved', { name: r.name })),
      x => g.say(msg('score-not-saved', { error: String(x?.message || x) }))
    );
  }
  function importScoreFile() {
    const inp = h('input', { type: 'file', accept: '.musicxml,.mxl,.xml,.mid,.midi' });
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      await window.S88Rooms.need('note-files.js').catch(() => {});
      if (window.S88NoteFiles) await window.S88NoteFiles.open(g, f);
    };
    inp.click();
  }

  function xmlText() {
    if (!S().sections?.length) return '';
    const sc = Score.fromSong(S(), { preserveRepeats: true });
    const hasNotes = (sc?.parts || []).some(p => (p.notes || p.events || []).some(n => !n.rest && n.n >= 0));
    if (!hasNotes) return '';
    return MX.write(sc).text;
  }
  function applyXmlText(src) {
    if (!src || !src.trim()) { st.wrong = msg('score-no-notes-read'); draw(); return; }
    C.exec('song.import', { text: src, name: (S().name || 'Score') + '.musicxml' }).then(
      () => { st.draft = null; st.wrong = ''; g.paint(); },
      e => { st.wrong = String(e?.message || e); draw(); }
    );
  }
  function textBox() {
    const area = h('textarea', { 'aria-label': msg('score-musicxml-source'), 'data-k': 'musicxml', spellcheck: 'false', oninput: e => { st.draft = e.target.value; } });
    area.value = st.draft ?? xmlText();
    area.addEventListener('keydown', e => e.stopPropagation());
    return h('div', { class: 'text rcard' },
      h('h3', null, msg('score-musicxml-view')),
      h('p', { role: st.wrong ? 'alert' : null }, st.wrong || msg('score-musicxml-source')),
      area,
      h('div', { class: 'go' },
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'apply-xml', onclick: () => { st.draft = area.value; applyXmlText(area.value); } }, msg('score-musicxml-apply')),
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'asitis', onclick: () => { st.draft = null; st.wrong = ''; draw(); } }, msg('score-as-it-was'))
      )
    );
  }

  // ---- Toolbar Rendering
  function draw() {
    const m = meter(), secs = S().sections, act = document.activeElement, was = act && bar.contains(act) ? act.dataset.k : null;
    const setM = a => { g.act('song.meter', a); g.paint(); };
    const k = clamp(U.k, 0, Math.max(0, secs.length - 1));
    const odd = S().tracks.some((tr, t) => {
      const p = g.patAt(k, t);
      return p >= 0 && writes(t) && (tr.patterns[p].len * 16 / g.perBar(tr)) % m.steps;
    });

    const toolChoice = h('div', { class: 'sc-tools' }, choice(msg('score-tool'), [
      ['select', msg('score-tool-select')],
      ['note', msg('score-tool-note')],
      ['rest', msg('score-tool-rest')],
      ['erase', msg('score-tool-erase')],
    ], st.tool, v => { st.tool = v; ghostEl.replaceChildren(); draw(); }));
    for (const btn of toolChoice.querySelectorAll('button')) {
      const val = btn.dataset.k?.split(':')[1];
      if (val) btn.dataset.k = 'tool-' + val;
    }

    const durShort = { whole: '1', half: '1/2', quarter: '1/4', eighth: '1/8', '16th': '1/16', '32nd': '1/32' };
    const noteBar = (st.tool === 'note' || st.tool === 'rest') && h('div', { class: 'sc-note-bar' },
      choice(msg('score-duration'), DURS.map(([id]) => [id, durShort[id]]), st.dur, v => { st.dur = v; draw(); }),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'note-opts', 'aria-haspopup': 'menu', onclick: e => openNoteOptsMenu(e.currentTarget) },
        (st.dot ? '.' : '') + (st.tuplet ? ' 3:2' : '') + (st.acc != null ? ' ' + ACCS.find(a => a[0] === st.acc)?.[1] : '') || msg('score-note-opts')
      )
    );

    const trackChips = h('div', { class: 'who whole', role: 'group', 'aria-label': msg('score-sounds') },
      S().tracks.map((tr, t) => writes(t) && h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'staff' + t,
        'aria-pressed': String(st.on.has(t)),
        style: { '--c': color(t) },
        onclick: () => {
          if (st.on.has(t)) {
            if (st.on.size < 2) return;
            st.on.delete(t);
            if (U.t === t) U.t = [...st.on][0];
          } else {
            st.on.add(t);
            U.t = t;
          }
          st.draft = null;
          g.paint();
          draw();
        },
      }, nice(tr.name))).filter(Boolean)
    );

    const partPick = secs.length > 0 && h('select', {
      class: 'pl-pick',
      'aria-label': msg('score-part'),
      'data-k': 'part',
      onchange: e => { U.k = e.target.selectedIndex; st.draft = null; g.paint(); go(U.k); if (st.text) draw(); },
    }, secs.map((_, i) => h('option', { selected: i === k }, (i + 1) + ' ' + g.secName(i))));

    const meterGroup = h('label', null, msg('score-metre'),
      h('select', { class: 'pl-pick sm', 'aria-label': msg('score-beats-in-a-bar'), 'data-k': 'beats', onchange: e => setM({ num: e.target.selectedIndex + 1 }) },
        Array.from({ length: 32 }, (_, i) => h('option', { selected: i + 1 === m.num }, String(i + 1)))
      ),
      h('select', { class: 'pl-pick sm', 'aria-label': msg('score-what-note-a-beat-is'), 'data-k': 'unit', onchange: e => setM({ den: [1, 2, 4, 8, 16][e.target.selectedIndex] }) },
        [1, 2, 4, 8, 16].map(d => h('option', { selected: d === m.den }, String(d)))
      )
    );

    const viewGrp = h('span', { class: 'size' },
      ...[['chords', msg('score-chords')], ['fingers', msg('score-fingering')]].map(([id, name]) =>
        h('button', {
          type: 'button',
          class: 'pl-b',
          'data-k': id,
          'aria-pressed': String(sees[id]),
          title: id === 'fingers' ? msg('score-fingering-tip') : msg('score-chords-tip'),
          onclick: () => { sees[id] = !sees[id]; draw(); },
        }, name)
      )
    );

    const zoomGrp = h('span', { class: 'size', role: 'group', 'aria-label': msg('score-size') },
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'smaller', title: msg('score-smaller'), 'aria-label': msg('score-smaller'), 'aria-disabled': String(!smaller()), onclick: () => resize(1 / STEP) }, '\u2212'),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'larger', title: msg('score-larger'), 'aria-label': msg('score-larger'), 'aria-disabled': String(!larger()), onclick: () => resize(STEP) }, '+')
    );

    const editMenus = h('div', { class: 'sc-grp', role: 'group', 'aria-label': msg('score-attrs') },
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'attr-menu', 'aria-haspopup': 'menu', onclick: e => openAttrMenu(e.currentTarget) }, msg('score-attrs')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'mark-menu', 'aria-haspopup': 'menu', onclick: e => openMarksMenu(e.currentTarget) }, msg('score-marks')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'repeat-menu', 'aria-haspopup': 'menu', onclick: e => openRepeatsMenu(e.currentTarget) }, msg('score-repeats'))
    );

    const fileGrp = h('div', { class: 'sc-grp', role: 'group', 'aria-label': msg('app-save') },
      odd && h('button', { type: 'button', class: 'pl-b', 'data-k': 'fit', title: msg('score-every-sound-in-this-part-gets'), onclick: () => { g.act('section.fitMeter', { k }); g.paint(); } }, msg('score-fit-notes')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'text', 'aria-pressed': String(st.text), onclick: () => { st.text = !st.text; st.draft = null; draw(); } }, msg('score-musicxml-view')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'open', onclick: importScoreFile }, msg('app-open')),
      h('button', {
        type: 'button',
        class: 'pl-b',
        'data-k': 'save',
        title: msg('score-save-the-score-as-a-file'),
        'aria-haspopup': 'menu',
        onclick: e => P.menu(e.currentTarget, [
          { label: msg('score-a-picture'), go: saveSvg },
          { label: msg('score-musicxml'), go: () => exportXml('written') },
          { label: msg('score-mxl'), go: () => exportXml('mxl') },
        ], { label: msg('app-save') }),
      }, msg('app-save'))
    );

    bar.replaceChildren(...[
      window.S88Rooms.title(msg('score-score')),
      trackChips,
      toolChoice,
      noteBar,
      h('span', { class: 'sp' }),
      partPick,
      meterGroup,
      editMenus,
      viewGrp,
      zoomGrp,
      fileGrp,
    ].filter(Boolean));
    window.S88Rooms.pairs(bar);

    if (was) {
      const e = bar.querySelector(`[data-k="${CSS.escape(was)}"]`);
      if (e) e.focus({ preventScroll: true });
    }
    const typing = act && act.matches && act.matches('.r-score textarea');
    if (!typing || !st.text) {
      const old = mid.querySelector('.text');
      if (old) old.remove();
      if (st.text) mid.append(textBox());
    }
    engrave();
    ring(true);
    for (const [kid, can] of [['larger', larger()], ['smaller', smaller()]]) {
      bar.querySelector(`[data-k=${kid}]`)?.setAttribute('aria-disabled', String(!can));
    }
  }

  const sig = () => JSON.stringify([
    S().meter, S().key, S().scale, S().bpm, S().tempo, S().score,
    paper.clientWidth, K ? 0 : paper.clientHeight,
    S().progs,
    S().scenes.map(q => [q.id, q.prog, q.pats]),
    S().sections.map(q => [q.scene, q.bars, q.repeat]),
    [...st.on].map(t => S().tracks[t] && [S().tracks[t].div, S().tracks[t].playsInto, S().tracks[t].patterns.map(p => [p.len, p.notes.map(n => [n.s, n.n, n.l, n.o, n.fi, n.vc, n.sp, n.tup, n.w, n.j, n.a])])]),
  ]);

  let whose = '';
  const paint = () => {
    const song = JSON.stringify([S().name, S().tracks.map(t => t.name)]);
    const firstWritable = () => { const i = S().tracks.findIndex((_, t) => writes(t)); return i >= 0 ? i : 0; };
    for (const t of [...st.on]) if (!writes(t)) st.on.delete(t);
    if (!writes(U.t)) U.t = firstWritable();
    U.k = clamp(U.k, 0, Math.max(0, S().sections.length - 1));
    if (song !== whose) {
      if (whose) {
        st.at = st.phrase = st.draft = null;
        chunks = []; shown = '';
        if (writes(U.t)) {
          const of = window.S88Edits.playsInto(S(), U.t), head = of >= 0 ? of : U.t;
          const l = [head, ...window.S88Edits.handsOf(S(), head)].filter(x => writes(x));
          st.on = new Set(l.length ? l : [U.t]);
        } else {
          st.on = new Set();
        }
      }
      whose = song;
    }
    if (writes(U.t) && (!st.on.has(U.t) || !st.on.size)) {
      const of = window.S88Edits.playsInto(S(), U.t), head = of >= 0 ? of : U.t;
      const l = [head, ...window.S88Edits.handsOf(S(), head)].filter(x => writes(x));
      st.on = new Set(l.length ? l : [U.t]);
    }
    for (const t of [...st.on]) if (!writes(t)) st.on.delete(t);
    if (st.at && !S().tracks[st.at.t]?.patterns[st.at.p]) st.at = null;
    if (st.at && !A.U.roll.editCell && A.U.roll.selKey === st.at.t + ':' + st.at.p && A.U.roll.sel?.length) {
      A.U.roll.editCell = { k: st.at.k ?? U.k, t: st.at.t, p: st.at.p, existing: true };
    }
    const k = sig();
    if (k === shown) return;
    shown = k;
    draw();
  };

  const hands = [
    window.S88Pinch.on(paper, { can: times => (times > 1 ? larger() : smaller()), by: (times, x) => resize(times, x) }),
    window.S88Pinch.keys(el, { step: way => resize(STEP ** way), all: () => { K = 0; draw(); } }),
  ];

  function open() {
    const n = S().sections.length, k0 = clamp(U.k, 0, Math.max(0, n - 1)), order = Array.from({ length: n }, (_, i) => (k0 + i) % n), all = S().tracks.map((_, t) => t).filter(writes);
    const has = (k, t) => { const p = g.patAt(k, t); return p >= 0 && !!S().tracks[t]?.patterns[p]?.notes.length; };
    const mine = writes(U.t) ? order.find(k => has(k, U.t)) : undefined;
    const k = mine ?? order.find(q => all.some(t => has(q, t))), t = mine != null ? U.t : k != null ? all.find(q => has(k, q)) : writes(U.t) ? U.t : all[0];
    if (k != null) U.k = k;
    if (t != null) {
      U.t = t;
      const of = window.S88Edits.playsInto(S(), t), head = of >= 0 ? of : t;
      const grp = [head, ...window.S88Edits.handsOf(S(), head)].filter(x => writes(x) && S().tracks[x].patterns.some(p => p.notes.length));
      st.on = new Set(grp.length ? grp : [t]);
    } else st.on = new Set();
  }

  const go = k => {
    reanchor = null;
    const bi = doc?.bars?.findIndex(bm => bm.sectionIdx === k);
    const step = bi != null && bi >= 0 && barStartSteps[bi] != null ? barStartSteps[bi] : g.secStart(k) * meter().steps;
    paper.scrollLeft = xOf(step) - pinned() - 14 * scale();
    look(3);
  };

  // ---- Playback Cursor Tracking (mapping linear played bar -> written repeat bar via playMap.playedToBar)
  let own = -1e9, last = 0, was = -1;
  for (const e of ['wheel', 'pointerdown', 'touchmove']) paper.addEventListener(e, () => { own = performance.now(); reanchor = null; }, { passive: true });
  paper.addEventListener('scroll', () => look(), { passive: true });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const edge = s => { const c = chunkOf(s); return !c ? 0 : s === c.start ? c.x : xOf(s) - pinned() - 13 * c.scale; };

  const tick = ts => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(100, ts - last);
    last = ts;
    if (!total || !paper.clientWidth || !barStartSteps.length) return;
    const on = g.playing(), m = meter();
    const rawBar = on ? g.barNow() : (A.U.arrange.stopBar ?? 0);
    const linearBar = Math.max(0, Math.floor(rawBar));
    const frac = Math.max(0, rawBar - linearBar);

    const pm = S().score?.playMap;
    let b = linearBar, pass = 0;
    if (pm?.playedToBar?.length) {
      const idx = clamp(linearBar, 0, pm.playedToBar.length - 1);
      b = clamp(pm.playedToBar[idx] ?? 0, 0, barStartSteps.length - 1);
      if (pm.barToPlayed?.[b]?.length > 1) {
        for (let k = 0; k <= idx; ++k) if (pm.playedToBar[k] === b) ++pass;
      }
    } else if (doc?.playOrder?.length && doc.playOrder.length > barStartSteps.length) {
      const idx = clamp(linearBar, 0, doc.playOrder.length - 1);
      b = clamp(doc.playOrder[idx] ?? 0, 0, barStartSteps.length - 1);
      for (let k = 0; k <= idx; ++k) if (doc.playOrder[k] === b) ++pass;
    } else {
      b = clamp(Math.floor((rawBar * 16) / m.steps), 0, barStartSteps.length - 1);
    }

    const s = clamp((barStartSteps[b] ?? 0) + frac * (barLenSteps[b] ?? m.steps), 0, total - 0.01);
    if (b !== lighted || on) {
      const bStart = barStartSteps[b] ?? 0, bEnd = bStart + (barLenSteps[b] ?? m.steps);
      const a = b ? edge(bStart) : 0, z = bEnd >= total ? width() : edge(bEnd);
      now.style.left = a + 'px';
      now.style.width = Math.max(8, z - a) + 'px';
      if (pass > 0 && on) now.dataset.pass = String(pass);
      else delete now.dataset.pass;
      if (b !== lighted) { now.dataset.bar = String(b + 1); lighted = b; }
    }
    for (const c of chunks) if (c.lit) for (const q of c.lit) {
      const is = on && s >= q.a && s < q.b;
      if (is !== !!q.is) { q.is = is; q.e.classList.toggle('lit', is); }
    }
    if (on ? ts - own < 2500 : s === was) { was = s; return; }
    reanchor = null;
    const x = xOf(s), w = paper.clientWidth, seen = x - paper.scrollLeft, third = pinned() + (w - pinned()) * 0.3;
    if (!on) { if (was >= 0 && (seen < pinned() || seen > w * 0.9)) { paper.scrollLeft = x - third; look(3); } was = s; return; }
    was = s;
    const far = x - third - at();
    if (calm.matches) { if (seen < pinned() || seen > w * 0.88) { to(x - pinned() - 14 * scale()); look(3); } return; }
    if (Math.abs(far) > w) { to(x - third); look(3); }
    else to(at() + far * (1 - Math.exp(-dt / 240)));
  };

  let rest = 0;
  const at = () => (Math.abs(rest - paper.scrollLeft) < 1.5 ? rest : paper.scrollLeft);
  const to = v => { rest = clamp(v, 0, Math.max(0, paper.scrollWidth - paper.clientWidth)); paper.scrollLeft = rest; };

  const watch = new ResizeObserver(() => paint());
  open();
  paint();
  if (U.k) go(clamp(U.k, 0, Math.max(0, S().sections.length - 1)));
  watch.observe(paper);
  raf = requestAnimationFrame(tick);

  return {
    paint,
    close: () => {
      cancelAnimationFrame(raf);
      clearTimeout(busy);
      watch.disconnect();
      window.removeEventListener('pointerup', onPointerUp);
      for (const stop of hands) stop();
      P.closeMenu();
    },
    keys: ev => {
      if (ev.target.closest && ev.target.closest('textarea, select, input')) return false;
      const cmd = ev.metaKey || ev.ctrlKey;
      if (cmd && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        run(ev.shiftKey ? 'edit.redo' : 'edit.undo');
        g.paint();
        return true;
      }
      if (ev.key === 'Escape') {
        if (document.querySelector('.pl-pop')) { P.closeMenu(); return true; }
        if ((A.U.roll.sel && A.U.roll.sel.length > 0) || st.phrase || st.tool !== 'select') {
          st.tool = 'select';
          clearSel();
          draw();
          return true;
        }
        return false; // let bare Escape close room:score for classic.mjs parity
      }
      if (cmd) return false;
      const o = chosen();
      const inPaper = paper.contains(document.activeElement) || el.contains(document.activeElement);
      if (!inPaper) return false;

      if (ev.key === 'r' || ev.key === 'R') {
        ev.preventDefault();
        if (o) { noteEdit(o, { rest: true }); if (st.at) aim(st.at); }
        else { st.tool = st.tool === 'rest' ? 'note' : 'rest'; draw(); }
        return true;
      }
      if (ev.key === 't' || ev.key === 'T') {
        ev.preventDefault();
        if (o) { noteEdit(o, { tie: 'start' }); if (st.at) aim(st.at); }
        else { st.tie = !st.tie; draw(); }
        return true;
      }
      if (!o || !paper.contains(document.activeElement)) return false;

      const oct = S().tracks[o.t].mode === 3 ? 0 : 12;
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        const d = ev.key === 'ArrowUp' ? 1 : -1;
        ev.preventDefault();
        if (ev.altKey) {
          if (ev.shiftKey) toggleEnharmonic();
          else moveSelection(0, d);
        } else {
          moveSelection(0, ev.shiftKey && oct ? d * oct : diatonicStep(d));
        }
        tell();
        return true;
      }
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        moveSelection(ev.key === 'ArrowLeft' ? -1 : 1, 0);
        tell();
        return true;
      }
      if (ev.key === 'Delete' || ev.key === 'Backspace') {
        ev.preventDefault();
        aim(o);
        if (C.can('notation.erase', { t: o.t, p: o.p, idxs: o.idxs })) run('notation.erase', { t: o.t, p: o.p, idxs: o.idxs });
        else run('sel.remove');
        clearSel();
        g.paint();
        return true;
      }
      if (ev.key === 'Tab') {
        const l = listOf(o.t), i = l.length ? l.findIndex(n => n.i === o.i && n.s === st.at.off) : -1;
        const nxt = i >= 0 ? l[i + (ev.shiftKey ? -1 : 1)] : null;
        if (!nxt) return false;
        ev.preventDefault();
        take(nxt);
        return true;
      }
      return false;
    },
  };
};
})();
