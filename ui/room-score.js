// Notation reads the song as written. Only the systems in and near the
// viewport have SVGs. All changes pass through the song commands.
// Fills S88Rooms.made.score.
/* global window, document, Blob, URL, requestAnimationFrame, cancelAnimationFrame, setTimeout, performance, ResizeObserver */
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, choice } = P;
/** a note held while it is moved; let go with no loudness @param {number} t @param {number} n @param {number} vel */
const sound = (t, n, vel) => C.exec('keys.hear', { t, notes: [n], on: vel > 0, vel });
const S = () => M.song, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

let K = 0; // zoom scale; 0 = default size
const LEAST = 0.7, MOST = 3.4, STEP = 1.2;
/** @type {{song:string,t:number}|null} */
let partChoice = null;
const sees = { chords: true, fingers: true };
const KEYS = /piano|grand|upright|keys?\b|clav|harpsi|celesta|organ|tine|reed|\bep\b|hand/i;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];
const DURS = [
  ['whole', 16, 'score-dur-whole'],
  ['half', 8, 'score-dur-half'],
  ['quarter', 4, 'score-dur-quarter'],
  ['eighth', 2, 'score-dur-eighth'],
  ['16th', 1, 'score-dur-16th'],
  ['32nd', 0.5, 'score-dur-32nd'],
];
const ACCS = [
  [null, '', 'score-acc-auto'],
  [0, '=', 'score-acc-natural'],
  [1, '#', 'score-acc-sharp'],
  [-1, 'b', 'score-acc-flat'],
  [2, '##', 'score-acc-dbl-sharp'],
  [-2, 'bb', 'score-acc-dbl-flat'],
];
const DYNS = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz'];
const ARTS = ['staccato', 'accent', 'tenuto', 'marcato', 'fermata', 'pizz', 'arco', 'none'];
const ORNS = ['trill-mark', 'turn', 'mordent', 'none'];
/** @type {[number,string][]} */
const KEY_FIFTHS = [
  [-7, 'Cb'], [-6, 'Gb'], [-5, 'Db'], [-4, 'Ab'], [-3, 'Eb'], [-2, 'Bb'], [-1, 'F'],
  [0, 'C'], [1, 'G'], [2, 'D'], [3, 'A'], [4, 'E'], [5, 'B'], [6, 'F#'], [7, 'C#'],
];
const FONT_KEY = 's88.score.font';
const savedFont = () => { try { return (typeof localStorage !== 'undefined' && localStorage.getItem(FONT_KEY)) || 'bravura'; } catch (e) { return 'bravura'; } };
let preference = 0;
const saveFont = (/** @type {ScoreFontId} */ id) => { try { if (typeof localStorage !== 'undefined') localStorage.setItem(FONT_KEY, id); } catch (e) { /* private mode */ } };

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
    'os/doc/lock.js',
    'os/doc/heard.js',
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
  const { U, nice } = g;
  const writes = t => S().tracks[t] && S().tracks[t].mode !== 4;
  // Share the downloaded outlines, but keep the rendered font and pending choice per room.
  const saved = savedFont();
  const initial = Engrave.FONTS.find(f => f.id === saved)?.id ?? 'bravura';
  /** @type {ScoreFontId} */
  let font = Engrave.hasFont(initial) ? initial : 'bravura';
  let request = 0;
  if (el.dataset) el.dataset.font = font;
  const pickFont = async (/** @type {ScoreFontId} */ id, restore = false) => {
    const ticket = ++request, choice = restore ? preference : ++preference;
    if (!restore) saveFont(id);
    try {
      if (!Engrave.hasFont(id)) await Engrave.prepareFont(id);
    } catch (error) {
      if (ticket !== request) return;
      const reason = msg('score-font-fallback', { font: id, error: String(error) });
      if (typeof g.say === 'function') g.say(reason);
      else console.warn(reason);
      id = 'bravura';
      if (choice === preference) saveFont(id);
    }
    if (ticket !== request) return;
    if (choice === preference) Engrave.setFont(id);
    if (font === id) return;
    font = id;
    if (el.dataset) el.dataset.font = font;
    ghostEl.replaceChildren();
    paint();
  };

  const st = {
    all: false,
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

  let raf = 0, lighted = -1, doc = null, staves = [], total = 0;
  /** @typedef {NonNullable<ReturnType<typeof Engrave.measureWindow>>} Measures */
  /** @typedef {ScoreRenderOptions & Measures & {
   *   y:number, scale:number, barOffset:number, barCount:number, start:number,
   *   el?:HTMLElement|null, got?:EngravedScore|null,
   *   lit?:{e:Element, a:number, b:number, is?:boolean}[]|null
   * }} System */
  /** @type {System[]} */
  let chunks = [];
  /** @type {System[]} */
  let systemAt = [];
  const mounted = new Set();
  let clock = [];
  /** @type {number[]} */
  let barStartSteps = [];
  /** @type {number[]} */
  let barLenSteps = [];

  // ---- Selection & Command Helpers
  const aim = o => {
    if (!o || o.t == null) return;
    U.t = o.t;
    if (o.k != null) U.k = o.k;
    A.U.track = o.t;
    if (o.p != null && o.p >= 0) A.U.roll.editCell = { k: o.k ?? U.k, t: o.t, p: o.p, existing: true };
  };
  let gesture=0;
  Not.restore = sel => {
    const notes=sel.notes.map(x=>{
      const map=Not.timeline(S()), b=map.bar(x.bar);
      const hit=map.hits(x.t,x.bar).find(h=>h.i===x.i && h.p===x.p && (x.step==null || Math.abs(x.step-h.step)<.001));
      return {...x,k:hit?.k,attack:hit?.step,patS:x.s,s:b.start+(hit?.step??b.at)-b.at};
    });
    st.phrase=notes.length?{...sel,notes}:null;
    st.at=notes.length?{...notes[0],off:notes[0].s}:null;
    if (st.at) aim(st.at);
  };
  // ---- What is written is what is heard: a track that follows the chords keeps other keys in its patterns
  function heardAt(index=0) {
    const ref=Not.getSelection().notes[index];
    if (!ref) return null;
    const {t,p,i,bar}=ref, x=S().tracks[t]?.patterns[p]?.notes[i];
    if (!x) return null;
    const step=ref.step??Not.timeline(S()).hits(t,bar).find(h=>h.i===i && h.p===p)?.step;
    return step==null ? x.n : Not.sounding(S(),t,step,x,ref.hit);
  }
  const run = (id, args, merge) => C.exec(id, args || {}, merge ? { merge } : {});
  const chosen = () => {
    const a = st.at, sel = A.U.roll.sel || [], p = a && S().tracks[a.t] && S().tracks[a.t].patterns[a.p];
    return p && A.U.roll.selKey === a.t + ':' + a.p && sel.length >= 1 && p.notes[sel[0]]
      ? { ...a, bar: a.bar ?? barIndexAtStep(a.off ?? 0), i: sel[0], idxs: sel.slice(), note: p.notes[sel[0]] }
      : null;
  };
  const barOfNote = o => o?.bar ?? st.at?.bar ?? (o?.off != null ? barIndexAtStep(o.off) : (o?.s != null ? barIndexAtStep(o.s) : 0));
  const noteEdit = (o, patch, merge) => {
    if (o.group) {
      const result=run('notation.note.edit',{heard:true,...patch},merge);
      if (result!==false) Not.restore(Not.getSelection());
      return result;
    }
    const bar = barOfNote(o);
    const result = run('notation.note.edit',
      { heard:true, t: o.t, p: o.p, idxs: o.idxs, bar, ...patch }, merge);
    const notes = Not.getSelection().notes;
    if (result !== false && notes.length && st.at) {
      st.at.p = o.p = notes[0].p;
      o.idxs = notes.map(n => n.i);
      aim(st.at);
    }
    return result;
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
      A.U.roll.sel = idxs;
      A.U.roll.selKey = first.t + ':' + first.p;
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
        notes: selNotes.map(x => ({ t: x.t, p: x.p, i: x.i, step: x.attack, ...x.hit && {hit:x.hit}, s: x.patS ?? x.s ?? 0, n: x.key ?? x.n, bar: x.bar ?? 0, vc: x.vc || 1 })),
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
      hear(o.t, chosen() ? heardNow() : o.n, o.v);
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
    if (st.tie) q += 4;
    return q;
  }

  function moveSelection(ds, dn, unit='key') {
    const o = chosen();
    if (!o) return;
    aim(o);
    const tr = S().tracks[o.t], q = 16 / g.perBar(tr), bar = barOfNote(o);
    const group = (st.phrase?.notes.length || 0) > 1;
    const move = { ...(ds ? { ds } : {}), ...(dn ? { dn, unit } : {}) };
    const args = group ? move : { t: o.t, p: o.p, idxs: o.idxs, ...(bar != null ? { bar } : {}), ...move };
    if (C.can('notation.note.edit', args)) {
      if (noteEdit({ ...o, group }, args)===false) return;
      if (st.at && !group) { // (a group's place is read back from the song)
        st.at.off += ds * q;
        if (ds) st.at.bar = barIndexAtStep(st.at.off);
        aim(st.at);
      }
      const nowC = chosen();
      if (nowC && dn) hear(nowC.t, heardNow(), nowC.note.v);
      g.paint();
      return;
    }
  }

  /** the pitch of the chosen note, as it sounds */
  const heardNow = () => heardAt() ?? chosen()?.note.n;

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
  const defaultSize = () => paper.clientWidth < 600 ? 1.38 : 1.65;
  const scale = () => K || defaultSize();
  /** @typedef {{bar:number, staff:number, offset:number, y:number}} Anchor */
  /** @type {ReturnType<typeof beginZoom> | null} */
  let zoom = null;
  let timer = 0, frame = 0, touching = false;
  const factor = () => zoom?.ratio ?? 1;

  function beginZoom() {
    const { left, top } = paper.getBoundingClientRect();
    return { left, top, scroll: paper.scrollTop, size: scale(),
      ratio: 1, dx: 0, dy: 0, x: 0, y: 0 };
  }

  function cancelReflow() {
    if (timer) window.clearTimeout(timer);
    if (frame) cancelAnimationFrame(frame);
    timer = frame = 0;
  }

  function stopZoom() {
    cancelReflow();
    zoom = null;
    roll.style.transform = '';
  }

  /** @param {number} times @param {number} [x] @param {number} [y]
   * @param {number} [x0] @param {number} [y0] */
  function resize(times, x, y, x0 = x, y0 = y) {
    if (!wrap) return;
    cancelReflow();
    const z = zoom ??= beginZoom();
    own = performance.now();
    const size = defaultSize();
    const wanted = times ? clamp(scale() * times, LEAST, MOST) : size;
    const next = Math.abs(wanted - size) < 1e-12 ? size : wanted;
    K = times ? next : 0;
    const by = next / (z.size * z.ratio);
    // Turning the wheel or pressing a key mid-drag must not move the
    // staff away from the held note.
    if (dragOp?.kind === 'pitch') {
      x = x0 = dragOp.clientX;
      y = y0 = dragOp.clientY;
    }
    z.x = x == null ? paper.clientWidth / 2 : x - z.left;
    z.y = y == null ? paper.clientHeight / 2 : y - z.top;
    const px = x0 == null ? z.x : x0 - z.left;
    const py = y0 == null ? z.y : y0 - z.top;
    z.dx = z.x - (px - z.dx) * by;
    z.dy = z.y + z.scroll - (py + z.scroll - z.dy) * by;
    z.ratio = next / z.size;
    transform(z);
    updateZoomButtons();
    if (!touching) timer = window.setTimeout(settle, 160);
  }

  function transform(/** @type {ReturnType<typeof beginZoom>} */ z) {
    roll.style.transform = `translate(${z.dx}px,${z.dy}px) scale(${z.ratio})`;
  }

  /** @param {ReturnType<typeof beginZoom>} z */
  function anchorAt(z) {
    const x = (z.x - z.dx) / z.ratio;
    const y = scoreY(z.y);
    let best = Infinity;
    /** @type {Anchor|null} */
    let anchor = null;
    for (const c of mounted) {
      const distance = Math.max(c.y - y, y - c.y - c.height, 0);
      if (distance >= best) continue;
      best = distance;
      const staff = c.got.geom.staffAtY(y - c.y);
      anchor = { bar: c.got.geom.barAtX(x).barIndex, staff: staff.staffIdx,
        offset: (y - c.y - staff.topY) / c.scale, y: z.y };
    }
    if (best > paper.clientHeight * .45) {
      const c = atOrBefore(chunks, y, 'y');
      if (c) return { bar: c.barOffset, staff: 0, y: z.y,
        offset: (y - c.y - c.tops[0]) / c.scale };
    }
    return anchor;
  }

  function settle() {
    cancelReflow();
    if (!zoom || !wrap || touching || dragOp) return;
    if (zoom.size === scale() && !zoom.dx && !zoom.dy) {
      stopZoom();
      look();
      return;
    }
    const anchor = anchorAt(zoom);
    if (!anchor) { stopZoom(); return; }
    const plan = wrap(false, anchor);
    function slice() {
      frame = 0;
      if (dragOp) return;
      const until = performance.now() + 5;
      do {
        const step = plan.next();
        if (step.done) {
          if (!step.value) { stopZoom(); look(); }
          else refresh();
          return;
        }
      } while (performance.now() < until);
      frame = requestAnimationFrame(slice);
    }
    frame = requestAnimationFrame(slice);
  }

  // ---- DOM Skeleton
  const paper = h('div', { class: 'paper', tabindex: 0, role: 'application', 'data-scroll': 'score' });
  const bar = h('div', { class: 'rbar' });
  const mid = h('div', { class: 'mid fill' }, paper);
  const status = h('span', { class: 'pl-sr', 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' } });
  el.append(bar, mid, status);

  const now = h('div', { class: 'sc-now' });
  const roll = h('div', { class: 'sc-roll' });
  const sheet = h('div', { class: 'sc-sheet' }, roll);
  const ghostEl = h('div', { class: 'sc-ghost' });
  const marqueeEl = h('div', { class: 'sc-marquee', hidden: true });
  const put = (/** @type {HTMLElement} */ box, /** @type {string} */ svg) => {
    box.innerHTML = svg;
    return box.firstElementChild;
  };

  function barIndexAtStep(s) {
    for (let i = 0; i < barStartSteps.length; ++i) {
      if (s < barStartSteps[i] + barLenSteps[i] - 1e-4) return i;
    }
    return Math.max(0, barStartSteps.length - 1);
  }

  /** @type {((all:boolean, anchor:Anchor|null, print?:System[]) => Generator<void, boolean>) | null} */
  let wrap = null;

  /** Build ScoreDoc via S88Score.fromSong(S(), { preserveRepeats: true }) and partition into virtualized bar chunks */
  function lay(/** @type {boolean} */ tryAll) {
    wrap = null;
    const m = meter(), s = S(), scaleName = s.scale || 'MAJOR';
    chunks = []; systemAt = []; clock = []; mounted.clear();
    barStartSteps = []; barLenSteps = [];

    if (![...st.on].some(writes)) {
      doc = null; staves = []; total = 0;
      return;
    }

    doc = Score.fromSong(s, { preserveRepeats: true, includeMuted: true });
    if (!doc.bars.length) {
      doc.bars = [{ beatOffset: 0, lenBeats: m.steps / 4, number: '1', sectionIdx: 0 }];
    }
    const docBars = doc.bars || [];
    const map=Not.timeline(s);
    barStartSteps=docBars.map((_,i)=>map.bar(i).start);
    barLenSteps=docBars.map((_,i)=>map.bar(i).len);
    total=map.bar(docBars.length).start;

    // Map selected tracks to staves (respecting two-hand playsInto or automatic piano split)
    let selectedTracks = [...st.on].filter(writes).sort((a, b) => a - b);
    if (st.all) {
      const written = selectedTracks.filter(t =>
        doc.parts.some(p => p.trackIdx === t && p.notes?.length) ||
        doc.rests?.some(r => r.part === t));
      if (tryAll && written.length < 2) return false;
      if (written.length) selectedTracks = written;
      // Keep linked multi-voice fugue/canon staves strictly in S -> A -> T -> B order
      const satbOrder = new Map();
      for (const lk of s.transformLinks || []) {
        (lk?.targetTracks || []).forEach((ti, idx) => { if (!satbOrder.has(ti)) satbOrder.set(ti, idx); });
      }
      if (satbOrder.size) {
        selectedTracks.sort((a, b) => {
          const oa = satbOrder.has(a) ? satbOrder.get(a) : 100 + a;
          const ob = satbOrder.has(b) ? satbOrder.get(b) : 100 + b;
          return oa - ob;
        });
      }
    }
    const activeParts = selectedTracks.map(t => {
      const part = (doc.parts || []).find(p => p.trackIdx === t);
      const tr = s.tracks[t];
      const pm = map.pm;
      const notes = (part?.notes || []).map(x => {
        const bi = x.barIndex ?? Math.floor(x.t * 4 / m.steps);
        const s0 = barStartSteps[bi] != null ? barStartSteps[bi] + (x.t * 4 - (docBars[bi]?.beatOffset ?? bi * (m.num * 4 / m.den)) * 4) : x.t * 4;
        const pBar = pm?.barToPlayed?.[bi]?.[0] ?? bi;
        const secK = x.sectionIdx ?? docBars[bi]?.sectionIdx ?? 0;
        const out = {
          ...x, t,
          s: Math.max(0, s0),
          l: Math.max(0.1, x.d * 4),
          patS: x.step,
          i: x.noteIdx ?? 0,
          k: secK,
          p: x.patternIdx ?? g.patAt(clamp(secK, 0, Math.max(0, s.sections.length - 1)), t),
          bar: bi,
          playedBar: pBar,
        };
        out.dy = x.dynamics?.[0];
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
    const isVocalPart = (/** @type {number} */ t) => /^(soprano|alto|tenor|bass)$/i.test(String(s.tracks[t]?.name || '').trim()) ||
      (s.transformLinks || []).some(lk => lk && (lk.sourceTrack === t || (lk.targetTracks || []).includes(t)));
    const keyed = (/** @type {{ t: number }} */ p) => {
      const tr = s.tracks[p.t];
      return !!tr && !isVocalPart(p.t) && KEYS.test(tr.name + ' ' + (tr.patch?.name || ''));
    };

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
      const lower = new Set(each[1].notes);
      const upper = new Map();
      for (const n of each[0].notes) {
        if (!upper.has(n.bar)) upper.set(n.bar, []);
        upper.get(n.bar).push(n);
      }
      for (const [n, q] of [...said]) {
        if (q !== '>' && lower.has(n)) {
          said.delete(n);
          const top = upper.get(n.bar)?.find(x => x.s >= n.s - .1);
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
        transpose: p.part?.transpose,
        partId: 't' + p.t,
        staffNum: p.staffNum || 1,
        clef: p.clef,
        drums: p.isDrums,
        below: left,
        brace: !!p.brace,
        guess,
        printed,
        first: p,
        longest: p.notes.reduce((v, n) => Math.max(v, n.l), 0),
        notes: p.notes.map((n, j) => ({ ...n, fi: f ? f[j] : n.fi, dy: n.dy || said.get(n) || '' })),
      };
    });

    if (!total || !staves.length) {
      total = 0;
      return;
    }

    // Estimate the space needed at each onset, shared across players.
    // Only the systems in or near the viewport need the full engraving.
    const columns = docBars.map(() => new Map());
    const plain = docBars.map(b => !b.repeat && !b.clefChanges?.length);
    for (const sf of staves) for (const n of sf.notes) {
      const col = columns[n.bar];
      if (!col) continue;
      if (n.w || n.extender || n.l < 4 || n.vc > 1 || n.fi || n.sp) plain[n.bar] = false;
      const tick = Math.round(n.s * 6);
      col.set(tick, Math.max(col.get(tick) || 28, (n.w?.length || 0) * 7 + 10));
    }
    const widths = columns.map(col => Math.max(105,
      38 + [...col.values()].reduce((a, b) => a + b, 0)));
    let num = m.num, den = m.den, fifths = Score.fifthsOf(s.key || 0, scaleName);
    const meta = docBars.map((b, i) => {
      const showMeter = !i || b.num && (b.num !== num || b.den !== den);
      num = b.num || num;
      den = b.den || den;
      fifths = b.fifths ?? fifths;
      return { ...b, num, den, fifths, showMeter,
        ending: Array.isArray(b.ending) ? {
          numbers: b.ending, type: b.endingStop || (b.endingStart ? 'start' : 'continue'),
        } : b.ending };
    });
    const passes = new Map();
    clock = map.pm.playOrder.map((b, i) => {
      const pass = (passes.get(b) || 0) + 1;
      passes.set(b, pass);
      return { b, pass, at: map.starts[i] };
    });
    for (const q of clock) if (passes.get(q.b) === 1) q.pass = 0;
    const hint = staves.every(sf => !sf.notes.length)
      ? h('p', { class: 'rnone' }, msg('score-no-notes-in-this-part-write')) : null;
    if (hint) roll.append(hint);
    const firstY = 16 + (hint ? hint.offsetHeight + 12 : 0);
    wrap = function* (all, anchor, print) {
      const w = width(), height = paper.clientHeight;
      // A pitch edit may repaint under a held pointer. Keep the original
      // layout scale beneath the transform until that drag is released.
      const k = !anchor && !print && zoom ? zoom.size : scale();
      const lines = print ?? [], index = [];
      const clefs = staves.map(sf => sf.clef);
      const header = (/** @type {number} */ fifths) => 84 + Math.abs(fifths) * 9;
      const compact = (/** @type {number} */ i) => 17 + Math.max(2, columns[i].size) * 16;
      let y = firstY;
      for (let b = 0; b < meta.length;) {
        const start = barStartSteps[b] ?? 0, first = meta[b];
        let need = header(first.fifths), end = b;
        do { need += widths[end++]; }
        while (end < meta.length && (need + widths[end]) * k <= w);
        // Two simple measures can share a line at phone size. Keep the
        // staff size and allow at least two spaces per onset after the key.
        if (w < 600 && end === b + 1 && end < meta.length &&
            plain[b] && plain[end] && !meta[end].showMeter &&
            first.fifths === meta[end].fifths &&
            columns[b].size <= 4 && columns[end].size <= 4) {
          const pair = header(first.fifths) + compact(b) + compact(end);
          if (pair * k <= w) { need = pair; ++end; }
        }
        if (end + 1 === meta.length && end - b > 2 &&
            (widths[end - 1] + widths[end] + 84) * k <= w) {
          need -= widths[--end];
        }
        const size = Math.min(k, Math.max(.85, w / need));
        const opts = {
          start, steps: (barStartSteps[end] ?? total) - start,
          barSteps: m.steps, barOffset: b, barCount: end - b,
          barMeta: meta.slice(b, end), num: first.num, den: first.den,
          fifths: first.fifths, minor: first.minor ?? Score.minorish(scaleName),
          showMeter: first.showMeter, last: end === meta.length,
          systemWidth: w, scale: size, y, font, clefs: clefs.slice(),
          chordNames: sees.chords ? named(start, barStartSteps[end] ?? total) : [],
          musicFont: true, fingers: sees.fingers, chords: sees.chords,
        };
        const old = systemAt[b];
        const sameBars = old?.barOffset === b && old.barCount === end - b;
        // Only joined stems can change vertical spacing with justification.
        let measured;
        if (old && matches(old, opts)) measured = old;
        else if (sameBars && !old.beamed) measured = scaled(old, size);
        else measured = Engrave.measureWindow(systemStaves(opts), opts);
        if (!measured) return false;
        const { height: high, gapAfter, tops, beamed } = measured;
        const c = { ...opts, height: high, gapAfter, tops, beamed };
        yield;
        for (const bar of c.barMeta) for (const cc of bar.clefChanges || []) {
          staves.forEach((sf, i) => {
            if (cc.partId === sf.partId && (cc.staff || 1) === sf.staffNum) clefs[i] = cc;
          });
        }
        lines.push(c);
        if (!b && all && c.y + c.height > height) return false;
        for (let i = b; i < end; ++i) index[i] = c;
        // Leave more white space between systems than between staves.
        y += c.height + c.gapAfter;
        b = end;
      }
      if (print) return true;
      let scroll = 0;
      if (anchor) {
        const line = index[anchor.bar];
        if (!line) return false;
        const staffY = line.tops[anchor.staff] ?? 0;
        const top = line.y + staffY + anchor.offset * line.scale - anchor.y;
        scroll = clamp(top, 0, Math.max(0, Math.ceil(y) - height));
        yield* replaceWindow(lines, index, scroll, height, hint);
      }
      roll.style.height = Math.ceil(y) + 'px';
      if (anchor) paper.scrollTop = scroll;
      chunks = lines;
      systemAt = index;
      return true;
    };
    return finish(wrap(tryAll, null));
  }

  function finish(/** @type {Generator<void, boolean>} */ plan) {
    let step = plan.next();
    while (!step.done) step = plan.next();
    return step.value;
  }

  /** @param {System[]} lines @param {System[]} index @param {number} top
   * @param {number} height @param {HTMLElement|null} hint */
  function* replaceWindow(lines, index, top, height, hint) {
    const visible = [];
    for (const c of nearby(lines, index, top, height)) {
      const old = systemAt[c.barOffset];
      if (old?.el && matches(old, c)) {
        Object.assign(c, { el: old.el, got: old.got, lit: old.lit });
      } else {
        prepare(c);
        yield;
      }
      visible.push(c);
    }
    yield;
    stopZoom();
    ghostEl.replaceChildren();
    mounted.clear();
    roll.replaceChildren(now, ghostEl, marqueeEl);
    if (hint) roll.append(hint);
    for (const c of visible) mount(c);
  }

  /** @param {System} old @param {ScoreRenderOptions} next */
  function matches(old, next) {
    return old.barOffset === next.barOffset && old.barCount === next.barCount &&
      old.scale === next.scale && old.systemWidth === next.systemWidth;
  }

  /** @param {System} old @param {number} size */
  function scaled(old, size) {
    const ratio = size / old.scale;
    return { height: old.height * ratio, gapAfter: old.gapAfter * ratio,
      tops: old.tops.map(y => y * ratio), beamed: false };
  }

  const width = () => Math.max(200, paper.clientWidth);
  function atOrBefore(list, value, key) {
    let lo = 0, hi = list.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid][key] <= value) lo = mid;
      else hi = mid;
    }
    return list[lo];
  }

  function staffSlice(sf, c) {
    const notes = sf.notes;
    let lo = 0, hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].s + sf.longest <= c.start) lo = mid + 1;
      else hi = mid;
    }
    const visible = [];
    for (let i = lo; i < notes.length && notes[i].s < c.start + c.steps; ++i) {
      if (notes[i].s + notes[i].l > c.start) visible.push(notes[i]);
    }
    const explicitRests = (doc.rests || []).filter(r =>
      (r.part == null || r.part === sf.t) && (r.staff || 1) === sf.staffNum &&
      r.bar >= c.barOffset && r.bar < c.barOffset + c.barCount
    ).map(r => ({ ...r, t: (barStartSteps[r.bar] - c.start) / 4 + r.at }));
    return { ...sf, notes: visible, explicitRests, name: nice(S().tracks[sf.t].name) };
  }

  function systemStaves(c) {
    return staves.map((sf, i) => ({ ...staffSlice(sf, c), clef: c.clefs[i] }));
  }

  function prepare(/** @type {System} */ c) {
    const got = Win.engrave(systemStaves(c), c);
    if (!got) return;
    c.got = got;
    const ink = h('div', { class: 'ink' });
    put(ink, got.svg);
    c.el = h('div', { class: 'sc-bars', 'data-bar': c.barOffset,
      style: { top: c.y + 'px', height: c.height + 'px' } }, ink);
    c.el.classList.toggle('guess', staves.some(sf => sf.guess));
    c.lit = [...ink.querySelectorAll('.score-note')].map(e =>
      ({ e, a: Number(e.getAttribute('data-s0')), b: Number(e.getAttribute('data-s1')) }));
  }

  function mount(/** @type {System} */ c) {
    if (!c.el) return;
    c.el.style.top = c.y + 'px';
    roll.append(c.el);
    mounted.add(c);
  }

  /** @param {System[]} lines @param {System[]} index
   * @param {number} top @param {number} height */
  function* nearby(lines, index, top, height) {
    const first = atOrBefore(lines, top - height * .45, 'y');
    if (!first) return;
    for (let b = first.barOffset; b < index.length;) {
      const c = index[b];
      if (!c || c.y > top + height * 1.45) break;
      yield c;
      b += c.barCount;
    }
  }

  function look() {
    if (!zoom) mountWindow(paper.scrollTop, paper.clientHeight);
  }

  function mountWindow(/** @type {number} */ top, /** @type {number} */ height) {
    const wanted = new Set(nearby(chunks, systemAt, top, height));
    for (const c of mounted) if (!wanted.has(c)) {
      c.el.remove();
      c.el = c.got = c.lit = null;
      mounted.delete(c);
    }
    for (const c of wanted) if (!mounted.has(c)) {
      prepare(c);
      mount(c);
    }
    refresh();
  }

  function refresh() {
    lighted = -1;
    ring(true);
    drawSelBars();
  }

  const scoreY = (/** @type {number} */ y) =>
    (paper.scrollTop + y - (zoom?.dy ?? 0)) / factor();
  const visibleBar = () => atOrBefore(chunks, scoreY(12), 'y')?.barOffset || 0;
  function reveal(c) {
    if (!c) return;
    const margin = clamp(paper.clientHeight - c.height, 0, 12);
    paper.scrollTop = Math.max(0, c.y - margin);
    look();
  }

  let said = null;
  function named(a, b) {
    if (!said) {
      said = [];
      let at = 0, was = '';
      const s = S(), spans = new Map();
      doc.bars.forEach((b, i) => {
        const start = spans.get(b.sectionIdx)?.start ?? barStartSteps[i];
        spans.set(b.sectionIdx, { start, end: barStartSteps[i] + barLenSteps[i] });
      });
      s.sections.forEach((q, k) => {
        const span = spans.get(k);
        if (!span && doc.playOrder?.length) return;
        const secStart = span?.start ?? at, secEnd = span?.end ?? at + g.secBars(q) * 16;
        const id = window.S88Edits.sceneOf(s, k)?.prog;
        const l = (s.progs || []).find(p => p.id === id)?.chords || [];
        let x = secStart;
        for (let i = 0; l.length && x < secEnd; ++i) {
          const c = l[i % l.length], name = window.S88ChordWhy.name(c, s);
          if (name !== was) said.push({ s: x, name, index: said.length });
          was = name;
          x += Math.max(0.25, c.beats * 4);
        }
        at = secEnd;
      });
    }
    if (!said.length) return [];
    const first = atOrBefore(said, a, 's');
    const out = [];
    for (let i = first.index; i < said.length && said[i].s < b; ++i) {
      const chord = said[i];
      if (chord.s >= a) out.push(chord);
    }
    return out;
  }

  function heldStaff() {
    if (dragOp?.kind !== 'pitch' || !dragOp.tgt) return;
    const c = systemAt[dragOp.bar];
    const staff = c?.tops[dragOp.tgt.staffIdx];
    return c && staff != null ? c.y + staff : undefined;
  }

  function engrave() {
    const held = zoom ? heldStaff() : undefined;
    if (zoom && held != null) cancelReflow();
    else stopZoom();
    const anchor = visibleBar();
    const delta = paper.scrollTop - (systemAt[anchor]?.y || 0);
    const atTop = !paper.scrollTop || !systemAt[anchor];
    said = null;
    roll.replaceChildren(now, ghostEl, marqueeEl);
    paper.replaceChildren(sheet);
    // Only try All once, after the toolbar has taken its share of the
    // page. Stop at the first system if the score is too tall.
    const initial = opening && paper.clientHeight > 0 && paper.clientWidth > 0;
    if (initial) opening = false;
    if (lay(initial && st.all) === false) {
      st.all = false;
      st.on = new Set(writes(U.t) ? groupOf(U.t) : []);
      draw();
      return;
    }
    if (zoom && wrap) {
      // Ledger lines and new onsets can move even the original staff.
      const staff = heldStaff();
      if (held != null && staff != null) zoom.dy += (held - staff) * zoom.ratio;
      transform(zoom);
      paper.scrollTop = zoom.scroll;
      mountWindow(scoreY(0), paper.clientHeight / factor());
    } else {
      if (zoom) stopZoom();
      paper.scrollTop = atTop ? 0 : (systemAt[anchor]?.y || 0) + delta;
      look();
    }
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
    const c = systemAt[n.bar], i = staves.findIndex(q => q.t === o.t && q.first.notes.includes(n));
    if (st.at) { st.at.off = n.s; st.at.k = n.k; st.at.bar = n.bar ?? barIndexAtStep(n.s); }
    if (!c || !c.got || !c.el || i < 0) {
      if (!still && c) reveal(c);
      return;
    }
    const inkEl = c.el.querySelector('.ink');
    const localBar = clamp((n.bar ?? barIndexAtStep(n.s)) - c.barOffset, 0, Math.max(0, c.barCount - 1));
    const ny = c.got.geom ? c.got.geom.pitchToY(i, n.n, n.sp, localBar) : c.got.staves[i] - 12 * c.scale;
    const nx = c.got.geom.stepToX(n.s - c.start);
    inkEl.append(h('i', { class: 'ring', style: { left: nx + 'px', top: ny + 'px' } }));
    for (const x of Not.getSelection().notes)
      systemAt[x.bar]?.el?.querySelectorAll(`.score-note[data-track="${x.t}"][data-note="${x.i}"][data-bar="${x.bar}"]`)
        .forEach(el=>el.classList.add('sel'));
  }

  function drawSelBars() {
    roll.querySelectorAll('.sc-selbar').forEach(e => e.remove());
    if (!st.phrase || !chunks.length || !total) return;
    const b0 = clamp(st.phrase.fromBar, 0, barStartSteps.length - 1);
    const b1 = clamp(st.phrase.toBar, b0, barStartSteps.length - 1);
    for (const c of mounted) {
      const bars = c.got.bars.filter(b => b.barIndex >= b0 && b.barIndex <= b1);
      if (!bars.length) continue;
      const left = bars[0].x0, w = bars.at(-1).x1 - left;
      c.el.prepend(h('div', { class: 'sc-selbar',
        style: { left: left + 'px', width: w + 'px' } }));
    }
  }

  const tell = () => {
    const o = chosen();
    if (o) status.textContent = msg('score-position', {
      bar: o.bar + 1, step: Math.round((o.off - barStartSteps[o.bar]) * 100) / 100 + 1,
      note: S().tracks[o.t].mode === 3 ? g.padsOf(S().tracks[o.t])[o.note.n] : M.noteName(heardNow()),
    });
  };

  // ---- Direct Staff Hit-Testing & Geometry
  function chunkAtClient(clientX, clientY) {
    for (const c of mounted) {
      if (!c.el || !c.got) continue;
      const r = c.el.getBoundingClientRect();
      if (clientY >= r.top && clientY < r.bottom && clientX >= r.left && clientX <= r.right) {
        const ink = c.el.querySelector('.ink'), ir = ink.getBoundingClientRect();
        const ratio = factor(), lx = (clientX - ir.left) / ratio;
        if (lx > c.got.bars.at(-1).x1) return null;
        return { c, lx, ly: (clientY - ir.top) / ratio, ratio };
      }
    }
    return null;
  }

  function staffTargetAt(clientX, clientY) {
    const hit = chunkAtClient(clientX, clientY);
    if (!hit || !hit.c.got?.geom) return null;
    const { c, lx, ly } = hit, geom = c.got.geom;
    const barBox = geom.barAtX(lx) || c.got.bars?.[0];
    const staffBox = geom.staffAtY(ly) || c.got.staffBoxes?.[0];
    if (!barBox || !staffBox) return null;
    const sf = staves[staffBox.staffIdx] || staves[0];
    const localBi = clamp(barBox.barIndex - c.barOffset, 0, Math.max(0, c.barCount - 1));
    const gridSteps = Math.min(inputDurationSixteenths(), 4);
    const gridBeats = gridSteps / 4;
    const rawBeat = geom.xToBeat(lx);
    const beatInBar = clamp(Math.floor((rawBeat - barBox.beat0 + gridBeats * 0.25) / gridBeats) * gridBeats, 0, Math.max(0, (Math.ceil(barBox.lenBeats / gridBeats) - 1) * gridBeats));
    const qBeat = barBox.beat0 + beatInBar;
    const pitch = geom.yToPitch(staffBox.staffIdx, ly, localBi);
    let midi = pitch.midi;
    if (!sf.drums && st.acc != null) {
      midi = clamp(pitch.midi - pitch.alter + st.acc, 0, 127);
    }
    if (sf.drums) {
      const keys = sf.first.part?.keys || Score.drumKeys(S().tracks[sf.t]);
      const dist = i => Math.abs(geom.pitchToY(staffBox.staffIdx, keys[i]) - ly);
      midi = keys.reduce((best, _, i) => dist(i) < dist(best) ? i : best, 0);
    }
    const gx = geom.beatToX(qBeat);
    const gy = sf.drums
      ? geom.pitchToY(staffBox.staffIdx, sf.first.part?.keys?.[midi] ?? midi)
      : geom.pitchToY(staffBox.staffIdx, midi, st.acc, localBi);
    return {
      c, ratio: hit.ratio,
      barIdx: barBox.barIndex,
      localBi,
      staffIdx: staffBox.staffIdx,
      staffBox,
      staff: sf.staffNum,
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
    const x = tgt.gx, y = tgt.c.y + tgt.gy, sp = tgt.staffBox.space;
    let extra = '';
    if (st.tool === 'note') {
      const topY = tgt.staffBox.topY, botY = tgt.staffBox.botY;
      for (let ly = topY - sp; ly >= tgt.gy - 1; ly -= sp) {
        const wy = tgt.c.y + ly;
        extra += `<line x1="${x - sp}" y1="${wy}" x2="${x + sp}" y2="${wy}" stroke="#0b62d6" stroke-width="1"/>`;
      }
      for (let ly = botY + sp; ly <= tgt.gy + 1; ly += sp) {
        const wy = tgt.c.y + ly;
        extra += `<line x1="${x - sp}" y1="${wy}" x2="${x + sp}" y2="${wy}" stroke="#0b62d6" stroke-width="1"/>`;
      }
      extra += Engrave.ghostMark('note', st.dur, x, y, sp, '#0b62d6', font);
    } else {
      extra += Engrave.ghostMark('rest', st.dur, x, y, sp, '#0b62d6', font);
    }
    const w = Math.max(40, width()), ht = Math.max(80, parseFloat(roll.style.height) || 160);
    ghostEl.innerHTML = `<svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" style="opacity:.45">${extra}</svg>`;
  }

  // ---- Pointer Interactions (Click, Drag Pitch/Beat, Marquee Phrase Select)
  let dragOp = null;
  // One index can sound several times even within a single measure.
  function nearestHead(t,i,bar,s) {
    const matches=listOf(t).filter(n=>n.i===i && (bar==null || n.bar===bar));
    return matches.reduce((a,b)=>!a || Math.abs(b.s-s)<Math.abs(a.s-s)?b:a,null);
  }
  function noteFromEl(elNote, c, yInk) {
    const s = +elNote.dataset.s0;
    const tAttr = elNote.dataset.track != null ? +elNote.dataset.track : null;
    const iAttr = elNote.dataset.note != null ? +elNote.dataset.note : null;
    const bAttr = elNote.dataset.bar != null ? +elNote.dataset.bar : null;
    if (tAttr != null && iAttr != null) {
      const match=nearestHead(tAttr,iAttr,bAttr,s);
      if (match) return { ...match, t: tAttr };
    }
    const hsY = (i, n) => c.got?.geom ? c.got.geom.pitchToY(i, n, null, 0) : c.got.staves[i] - 12 * c.scale;
    const all = staves.flatMap((q, i) => q.first.notes.filter(n => n.s <= s + 0.6 && n.s + n.l > s - 0.1).map(n => ({ n, t: q.t, far: Math.abs(hsY(i, n.n) - yInk) + Math.abs(n.s - s) * 3 })));
    return all.length ? { ...all.reduce((a, b) => (b.far < a.far ? b : a)).n, t: all.reduce((a, b) => (b.far < a.far ? b : a)).t } : null;
  }

  function marqueePoint(/** @type {PointerEvent} */ ev) {
    const r = roll.getBoundingClientRect();
    return {
      x: clamp((ev.clientX - r.left) / factor(), 0, width()),
      y: clamp((ev.clientY - r.top) / factor(), 0, parseFloat(roll.style.height) || 200),
    };
  }

  paper.addEventListener('pointermove', ev => {
    if (touching) return;
    if (!dragOp) { showGhost(ev); return; }
    if (dragOp.kind === 'marquee') {
      const { x: x1, y: y1 } = marqueePoint(ev);
      dragOp.x1 = x1; dragOp.y1 = y1;
      const lx = Math.min(dragOp.x0, x1), ly = Math.min(dragOp.y0, y1), lw = Math.abs(x1 - dragOp.x0), lh = Math.abs(y1 - dragOp.y0);
      marqueeEl.hidden = lw < 4 && lh < 4;
      marqueeEl.style.left = lx + 'px'; marqueeEl.style.top = ly + 'px';
      marqueeEl.style.width = lw + 'px'; marqueeEl.style.height = lh + 'px';
      return;
    }
    if (dragOp.kind === 'pitch' && dragOp.tgt) {
      dragOp.clientX = ev.clientX;
      dragOp.clientY = ev.clientY;
      const dy = ev.clientY - dragOp.startY, dx = ev.clientX - dragOp.startX;
      if (!dragOp.moved && Math.hypot(dx, dy) < 5) return;
      dragOp.moved = true;
      // A zoom or a note edit can move or replace the ink since pointerdown.
      const c = systemAt[dragOp.bar];
      const ink = c?.el?.querySelector('.ink');
      const geom = c?.got?.geom;
      if (!ink || !geom) return;
      const ly = (ev.clientY - ink.getBoundingClientRect().top) / factor();
      const np = geom.yToPitch(dragOp.tgt.staffIdx,
        ly + (dragOp.grip ?? 0), dragOp.bar - c.barOffset);
      const nextMidi = dragOp.tgt.drums
        ? clamp(dragOp.baseMidi - Math.round(dy / (6 * dragOp.tgt.ratio)),
          0, M.padsOf(S().tracks[dragOp.t]) - 1)
        : np.midi;
      const cursor=dragOp.cursor??dragOp.baseMidi, changed=nextMidi!==cursor;
      if (changed) {
        const dn=nextMidi-dragOp.curMidi;
        // A chord tone may have jumped ahead of the pointer. Wait for
        // the pointer to catch up before moving in that direction again.
        if (dn*(nextMidi-cursor)>0 &&
            noteEdit(dragOp,{dn,...(st.acc!=null?{sp:st.acc}:{})},dragOp.mergeId)===false) return;
        dragOp.cursor=nextMidi;
      }
      const previousDs=dragOp.curDs;
      const dSteps = Math.round(dx / Math.max(12, 18 * scale())) * (st.tuplet ? 2 / 3 : 1);
      if (Math.abs(dSteps - dragOp.curDs) > .01) {
        const delta = dSteps - dragOp.curDs;
        const ds=dragOp.group ? delta*rateOf(S().tracks[st.at.t])/rateOf(S().tracks[dragOp.t]) : delta;
        if (noteEdit(dragOp,{ds},dragOp.mergeId)===false) return;
        dragOp.curDs = dSteps;
        if (st.at && !dragOp.group) {
          st.at.off += delta / rateOf(S().tracks[dragOp.t]);
          dragOp.bar = st.at.bar = barIndexAtStep(st.at.off);
        }
      }
      if (changed || previousDs!==dragOp.curDs) {
        const pitch=heardAt(dragOp.index);
        if (pitch!=null && pitch!==dragOp.sounding) {
          if (dragOp.sounding!=null) sound(dragOp.t,dragOp.sounding,0);
          dragOp.sounding=dragOp.curMidi=pitch;
          sound(dragOp.t,pitch,96);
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
      const pad = 4 / hit.ratio;
      if (hit.lx >= ht.x - pad && hit.lx <= ht.x + ht.w + pad && hit.ly >= ht.y - pad && hit.ly <= ht.y + ht.h + pad) {
        const d = Math.hypot(hit.lx - ht.cx, hit.ly - ht.cy);
        if (d < bestDist) { best = ht; bestDist = d; }
      }
    }
    if (!best) return null;
    const match=nearestHead(best.trackIdx,best.noteIdx,best.barIndex,hit.c.start+4*best.beat);
    if (match) return { o: { ...match, t: best.trackIdx }, el: null };
    const sf = staves[best.staffIdx] || staves.find(q => q.t === best.trackIdx);
    if (!sf) return null;
    const inBar = sf.first.notes.filter(n => (n.bar ?? barIndexAtStep(n.s)) === best.barIndex);
    if (!inBar.length) return null;
    const nearest = inBar.reduce((a, b) => (Math.abs(a.n - (best.pitch ?? a.n)) <= Math.abs(b.n - (best.pitch ?? b.n)) ? a : b));
    return { o: { ...nearest, t: sf.t }, el: null };
  }

  paper.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !total || touching || ev.isPrimary === false) return;
    // The paper survives edits that replace the touched SVG.
    if (ev.pointerType === 'touch') paper.setPointerCapture?.(ev.pointerId);
    const hit = chunkAtClient(ev.clientX, ev.clientY);
    const noteHit = noteHitAt(ev, hit);
    const restEl = ev.target.closest?.('.score-rest');

    if (st.tool === 'erase') {
      if (noteHit?.o) {
        const o = noteHit.o;
        if (o.p >= 0 && o.i != null) {
          if (run('notation.erase',{t:o.t,p:o.p,bar:o.bar,idxs:[o.i]})!==false) clearSel();
        }
      } else if (restEl?.dataset.explicit && hit) {
        const b = +restEl.dataset.bar;
        const sf = staves[+restEl.dataset.staff];
        const box = hit.c.got.bars[b - hit.c.barOffset];
        if (sf && box) run('notation.erase', { t: sf.t, staff:sf.staffNum, fromBar: b,
          step: (+restEl.dataset.beat - box.beat0) * 4,
          vc: +restEl.dataset.voice, rests: true, marks: false });
      }
      return;
    }

    if (st.tool === 'rest') {
      const tgt = staffTargetAt(ev.clientX, ev.clientY);
      if (!tgt) return;
      const tr = S().tracks[tgt.t], l = inputDurationSixteenths() * rateOf(tr);
      run('notation.note.put', { t: tgt.t, staff:tgt.staff, bar: tgt.barIdx, step: tgt.stepInBar, l, vc: st.voice, rest: true });
      return;
    }

    if (st.tool === 'note') {
      const tgt = staffTargetAt(ev.clientX, ev.clientY);
      if (!tgt) return;
      paper.focus({ preventScroll: true });
      const tr = S().tracks[tgt.t], l = inputDurationSixteenths() * rateOf(tr);
      const putArgs = {
        t: tgt.t, staff:tgt.staff,
        bar: tgt.barIdx,
        step: tgt.stepInBar,
        heard:true, n:tgt.midi,
        l,
        vc: st.voice,
        ...(st.acc ? { sp: st.acc } : {}),
        ...(st.tuplet ? { tup: [3, 2] } : {}),
      };
      const mergeId = 'score.put.' + ++gesture;
      // The command can synchronously notify the room before it returns.
      const held = { kind: 'pitch', tgt, bar: tgt.barIdx,
        clientX: ev.clientX, clientY: ev.clientY };
      dragOp = held;
      const res = run('notation.note.put', putArgs, mergeId);
      dragOp = null;
      if (res !== false) {
        const curSel = Not?.getSelection?.();
        const first = curSel?.notes?.[0];
        if (first) {
          const pitch=heardAt();
          sound(tgt.t,pitch,100);
          syncSelection([{ ...first, attack:first.step, patS:first.s, k: doc.bars[tgt.barIdx]?.sectionIdx ?? 0, s: barStartSteps[tgt.barIdx] + tgt.stepInBar, bar: tgt.barIdx }], tgt.barIdx, tgt.barIdx, [tgt.t]);
          dragOp = {
            ...held,
            t: first.t,
            p: first.p,
            idxs: [first.i],
            baseMidi: tgt.midi,
            curMidi: pitch,
            curDs: 0,
            startX: ev.clientX,
            startY: ev.clientY,
            moved: false,
            sounding: pitch,
            mergeId,
          };
        }
      }
      if (!dragOp) resumeZoom();
      return;
    }

    // Select tool
    if (hit && noteHit?.o) {
      const o = noteHit.o;
      paper.focus({ preventScroll: true });
        const group=st.phrase?.notes;
        const index=group?.findIndex(n=>
          n.t===o.t && n.p===o.p && n.i===o.i && n.bar===o.bar && n.attack===o.attack);
        const held=group?.length>1 && index>=0;
        if (!held || ev.shiftKey) take(o, ev.shiftKey);
        if (!ev.shiftKey) {
          const tgt = staffTargetAt(ev.clientX, ev.clientY);
          dragOp = {
            kind: 'pitch',
            clientX: ev.clientX, clientY: ev.clientY,
            t: o.t,
            p: o.p,
            bar: o.bar ?? st.at?.bar ?? tgt?.barIdx,
            group: held, index: held?index:0,
            click: held ? o : null,
            idxs: [o.i],
            tgt,
            grip: tgt && !tgt.drums
              ? hit.c.got.geom.pitchToY(tgt.staffIdx, o.n, o.sp, tgt.localBi) - hit.ly
              : 0,
            baseMidi: o.n,
            curMidi: o.n,
            curDs: 0,
            startX: ev.clientX,
            startY: ev.clientY,
            moved: false,
            sounding: null,
            mergeId: 'score.drag.' + ++gesture,
          };
        }
        return;
    }

    // Empty background in Select tool: start marquee drag (or locate on short click)
    const { x: x0, y: y0 } = marqueePoint(ev);
    dragOp = { kind: 'marquee', x0, y0, x1: x0, y1: y0, clientX: ev.clientX, clientY: ev.clientY, shift: ev.shiftKey };
  });

  function resumeZoom() {
    if (zoom && !frame && !timer) settle();
  }

  const onPointerUp = ev => {
    if (!dragOp) return;
    const op = dragOp;
    dragOp = null;
    resumeZoom();
    marqueeEl.hidden = true;
    if (op.sounding != null) sound(op.t, op.sounding, 0);
    if (ev.type === 'pointercancel') return;
    if (op.click && !op.moved && ev.type==='pointerup') take(op.click);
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
            const at = clock.find(q => q.b === tgt.barIdx)?.at ?? 0;
            C.exec('transport.locate', { bar: at / 16 });
          }
        }
        return;
      }
      // Marquee select notes inside rectangle
      const lx0 = Math.min(op.x0, op.x1), lx1 = Math.max(op.x0, op.x1);
      const ly0 = Math.min(op.y0, op.y1), ly1 = Math.max(op.y0, op.y1);
      const barAt = (x, y) => {
        const c = atOrBefore(chunks, y, 'y');
        return c.got?.geom.barAtX(x)?.barIndex ?? c.barOffset;
      };
      const a = barAt(op.x0, op.y0), z = barAt(op.x1, op.y1);
      const b0 = Math.min(a, z), b1 = Math.max(a, z);
      const picked = [];
      for (const c of mounted) {
        if (!c.el || !c.got?.hits) continue;
        const inkTop = c.y;
        for (const ht of c.got.hits) {
          if (ht.kind !== 'note') continue;
          const gx = ht.cx, gy = inkTop + ht.cy;
          if (gx >= lx0 && gx <= lx1 && gy >= ly0 && gy <= ly1) {
            const found=nearestHead(ht.trackIdx,ht.noteIdx,ht.barIndex,c.start+4*ht.beat);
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
  window.addEventListener('pointercancel', onPointerUp);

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
    const barIdx = tgt ? tgt.barIdx : visibleBar();
    const trk = tgt ? tgt.t : (writes(U.t) ? U.t : ([...st.on].find(writes) ?? 0));
    syncSelection([], barIdx, barIdx, [trk]);
    return { tracks: [trk], fromBar: barIdx, toBar: barIdx };
  }

  // ---- Transformation Toolkit Drawer (replaces legacy score-vary-* list; live engraved preview before accept)
  /** @type {{ tracks: number[]; fromBar?: number; toBar?: number } | null} */
  let txCtx = null;
  let txOpen = false;
  const txHost = h('div', { class: 'rcard sc-tx', 'data-k': 'score-tx-panel', hidden: true });

  /** @returns {{ tracks: number[]; fromBar?: number; toBar?: number }} */
  function resolveTransformCtx() {
    /** @type {{ tracks: number[]; fromBar: number; toBar: number; notes?: { t: number; p: number; i: number }[] } | null} */
    const phrase = st.phrase;
    if (phrase && phrase.fromBar <= phrase.toBar) {
      return {
        tracks: phrase.tracks.length ? phrase.tracks : [activeTrackIndex()],
        fromBar: phrase.fromBar,
        toBar: phrase.toBar,
      };
    }
    return { tracks: [activeTrackIndex()] };
  }

  function keepAllStaves() {
    opening = false;
    whose = JSON.stringify([S().id, S().name, S().tracks.map(tr => tr.name)]);
    partChoice = { song: whose, t: -1 };
    st.all = true;
    st.on = new Set(players());
  }

  function closeTransform(restoreTrial = true) {
    txOpen = false;
    txHost.hidden = true;
    txHost.replaceChildren();
    if (restoreTrial && window.S88Doc?.tried) {
      window.S88Doc.tried();
      engrave();
      if (typeof g.paint === 'function') g.paint();
    }
    draw();
  }

  /** @param {{ tracks: number[]; fromBar?: number; toBar?: number }} [ctx] */
  function openTransform(ctx) {
    txCtx = ctx || resolveTransformCtx();
    const t = txCtx.tracks[0] ?? activeTrackIndex();
    /** @type {{ notes?: { t: number; p: number; i: number }[] } | null} */
    const phrase = st.phrase;
    const address = A.transforms.scoreSelection(S(), t, {
      ...txCtx, ...(phrase?.notes ? { notes: phrase.notes } : {}),
    });
    if (!address) return;
    const { p, ...range } = address;
    txOpen = true;
    txHost.hidden = false;
    if (!txHost.parentNode) mid.prepend(txHost);
    const Grid = window.S88TransformGrid;
    const Doc = window.S88Doc;
    if (!Grid) return;
    const link = A.transforms.activeLinkFor(S(), t, p);
    const attached = link || S().tracks[t]?.patterns[p]?.transform;
    const input = A.transforms.previewInput(S(), t, p, range);
    const baseSnapshot = input.notes;
    const isAttached = !!attached?.live;
    /** @type {TransformGridHandle | null} */
    let gridHandle = null;
    gridHandle = Grid.mount(txHost, {
      program: attached?.program || A.transforms.current,
      attached: isAttached,
      hearOriginal: isAttached ? !!A.transforms.isOriginal(t, p, link?.id) : false,
      sourceNotes: baseSnapshot,
      context: input.context,
      previewOnMount: baseSnapshot.length > 0 && !isAttached,
      onPlay() {
        const isPlaying = typeof g.playing === 'function' ? g.playing() : false;
        if (C?.exec) C.exec(isPlaying ? 'transport.stop' : 'transport.play');
      },
      onHearOriginal(original) {
        if (isAttached) {
          run('transform.audition', { t, p, id: link?.id, original });
          engrave();
        } else if (baseSnapshot.length) {
          if (original) {
            if (Doc?.tried) Doc.tried();
            engrave();
          } else {
            const built = A.transforms.preview({
              program: gridHandle?.getProgram?.() || A.transforms.current,
              t, p, ...range,
              live: true,
              separateVoices: true,
            });
            if (built.ops.length) {
              if (built.multiVoice) keepAllStaves();
              engrave();
            }
          }
        }
      },
      onPreview(_result, prog) {
        if (!baseSnapshot.length) return;
        const built = A.transforms.preview({
          program: prog,
          t, p, ...range,
          live: true,
          separateVoices: true,
        });
        if (built.ops.length) {
          if (built.multiVoice) keepAllStaves();
          engrave();
        }
      },
      onApply(prog) {
        if (!baseSnapshot.length) return;
        if (Doc?.tried) Doc.tried();
        const res = run('transform.apply', {
          program: prog,
          t, p, ...range,
          live: true,
          separateVoices: true,
        });
        if (res !== false) {
          const voices = res?.check?.stats?.voices || 1;
          if (voices > 1) keepAllStaves();
          closeTransform(false);
          if (typeof g.paint === 'function') g.paint();
        }
      },
      onWriteOut() {
        if (Doc?.tried) Doc.tried();
        if (run('transform.writeOut', { t, p, id: link?.id }) !== false && typeof g.say === 'function') {
          g.say(msg('tx-wrote-notes'));
        }
        closeTransform(false);
        if (typeof g.paint === 'function') g.paint();
      },
      onRemove() {
        if (Doc?.tried) Doc.tried();
        const res = run('transform.remove', { t, p, id: link?.id });
        if (res === true) {
          closeTransform(false);
          if (typeof g.paint === 'function') g.paint();
        }
      },
      onClose() { closeTransform(true); },
    });
    draw();
  }

  // the one change made without opening the toolkit
  /** @param {{ tracks: number[]; fromBar?: number; toBar?: number }} ctx */
  function repeatPhrase(ctx) {
    const { tracks, fromBar, toBar } = ctx;
    const res = run('notation.vary', { heard: true, kind: 'repeat', mode: 'after', tracks, fromBar, toBar });
    if (res === false) return;
    const sel = Not?.getSelection?.();
    if (sel) Not.restore?.(sel);
    if (typeof g.paint === 'function') g.paint();
  }

  paper.addEventListener('contextmenu', ev => {
    if (!total) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ctx = resolveContextPhrase(ev);
    const items = [
      { head: msg('tx-title') },
      { label: msg('tx-open'), go: () => openTransform(ctx) },
      { label: msg('score-vary-repeat'), go: () => repeatPhrase(ctx) },
      '-',
      { head: msg('score-bars-actions') },
      { label: msg('score-repeat-wrap'), go: () => run('notation.repeat.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, times: 2 }) },
      { label: msg('score-ending-1'), go: () => run('notation.ending.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, passes: [1] }) },
      { label: msg('score-ending-2'), go: () => run('notation.ending.set', { fromBar: ctx.fromBar, toBar: ctx.toBar, passes: [2] }) },
      { label: msg('score-bar-insert'), go: () => run('notation.bar.insert', { at: ctx.toBar + 1, count: 1 }) },
      { label: msg('score-bar-remove'), bad: true, off: !C.when('notation.bar.remove', { at: ctx.fromBar, count: 1 }), go: () => run('notation.bar.remove', { at: ctx.fromBar, count: 1 }) },
    ];
    P.menu(paper, items, { label: msg('tx-title') });
  });

  // ---- Menus for Attributes, Markings, Repeats, Note Options, Save, Import
  const activeBarIndex = () => st.at?.bar ?? st.phrase?.fromBar ?? visibleBar();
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
    const mate = window.S88Edits.playsInto(s,t)>=0 ? t :
      s.tracks.findIndex((_,i)=>window.S88Edits.playsInto(s,i)===t);
    const paired=mate>=0;
    const otherPitched = s.tracks.findIndex((x, i) =>
      i !== t && x.mode !== 3 && x.mode !== 4 && window.S88Edits.playsInto(s, i) < 0);
    /** @type {Array<[string, string]>} */
    const clefs = [['treble', 'score-clef-treble'], ['bass', 'score-clef-bass'], ['alto', 'score-clef-alto'], ['tenor', 'score-clef-tenor'], ['percussion', 'score-clef-perc'], ['treble-8', 'score-clef-treble-8']];
    P.menu(at, [
      { head: msg('score-metre') },
      h('div', { class: 'sc-pop' }, [
        ['beats', 'num', 'score-beats-in-a-bar', Array.from({ length: 32 }, (_, i) => i + 1)],
        ['unit', 'den', 'score-what-note-a-beat-is', [1, 2, 4, 8, 16]],
      ].map(([key, field, label, list]) => h('label', null, msg(label),
        h('select', { class: 'pl-pick', 'data-k': key, onchange: e => {
          run('song.meter', { [field]: +e.target.value });
          g.paint();
        } }, list.map(v => h('option', { selected: v === meter()[field] }, String(v))))))),
      s.sections.length && h('label', { class: 'sc-pop' }, msg('score-part'),
        h('select', { class: 'pl-pick', 'data-k': 'part',
          onchange: e => { U.k = e.target.selectedIndex; go(U.k); P.closeMenu(); } },
        s.sections.map((_, i) => h('option', { selected: i === U.k }, (i + 1) + ' ' + g.secName(i))))),
      s.sections.length && { label: msg('score-fit-notes'),
        off: !C.can('section.fitMeter', { k: U.k }),
        go: () => run('section.fitMeter', { k: U.k }) },
      '-',
      { head: msg('score-font') },
      ...Engrave.FONTS.map(f => {
        /** @type {Record<string, string>} */
        const FONT_KEY = { bravura: 'score-font-bravura', petaluma: 'score-font-petaluma', leland: 'score-font-leland', sebastian: 'score-font-sebastian', leipzig: 'score-font-leipzig' };
        const fk = Object.hasOwn(FONT_KEY, f.id) ? FONT_KEY[f.id] : '';
        return { label: fk ? msg(fk) : f.id, on: font === f.id, go: () => pickFont(f.id) };
      }),
      '-',
      { head: msg('score-key-sig') },
      ...KEY_FIFTHS.map(([f, nm]) => ({ label: nm + ' (' + (f >= 0 ? '+' + f : f) + ')', on: f === fNow, go: () => run('notation.attr.set', { t, fifths: f }) })),
      '-',
      { head: msg('score-tempo-bpm') },
      h('div', { class: 'sc-pop' },
        P.range({ id: 'sc-bpm', label: msg('score-tempo-bpm'), min: M.BPM_MIN, max: M.BPM_MAX, step: 1, value: s.bpm || 120, format: v => Math.round(v) + ' BPM', set: (v, drag) => run('notation.attr.set', { t, bpm: v }, drag), done: () => g.paint() })
      ),
      '-',
      { head: msg('score-clef') },
      ...clefs.map(([cl, key]) => ({
        label: msg(key),
        on: clefOf(tr) === cl,
        go: () => run('notation.attr.set', { t, bar: 0, clef: cl }),
      })),
      '-',
      { head: msg('score-staff-setup') },
      paired
        ? { label: msg('score-unpair-hands'), go: () => run('notation.attr.set', { t:mate, playsInto: -1 }) }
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
      ...ARTS.map(art => ({ label: art === 'none' ? msg('score-clear-art') : art, off: !o, go: () => editMark({ art }) })),
      '-',
      { head: msg('score-ornament') },
      ...ORNS.map(orn => ({ label: orn === 'none' ? msg('score-clear-orn') : orn, off: !o, go: () => editMark({ orn }) })),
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
        run('notation.jump.set', {kind:'all',bar:b0,clear:true});
      } },
    ], { label: msg('score-repeats') });
  }

  // ---- Files
  // The scrolling view holds only nearby systems. Print every system, with its own
  // SVG definitions, and release the extra nodes as soon as the dialog closes.
  /** @type {HTMLElement|null} */
  let printed = null;
  function beforePrint() {
    if (printed || !el.isConnected || !el.getClientRects().length) return;
    const pages = h('div', { class: 'sc-print' });
    // Print can arrive between glide frames. Lay out the requested size
    // independently so the pending screen reflow keeps its scroll anchor.
    let lines = chunks;
    if (zoom && wrap) {
      lines = [];
      if (!finish(wrap(false, null, lines))) return;
    }
    for (const c of lines) {
      const got = Win.engrave(systemStaves(c), c);
      if (got) {
        const line = h('div');
        put(line, got.svg);
        pages.append(line);
      }
    }
    if (pages.children.length) {
      printed = pages;
      document.body.append(pages);
    }
  }
  function afterPrint() {
    printed?.remove();
    printed = null;
  }
  window.addEventListener('beforeprint', beforePrint);
  window.addEventListener('afterprint', afterPrint);

  function saveSvg() {
    if (!doc || !doc.parts?.length) return;
    const parts = doc.parts.filter(p => staves.some(sf => sf.t === p.trackIdx));
    const svg = Engrave.svgFile({ ...doc, parts }, {
      font, width: 960, chords: sees.chords, fingers: sees.fingers,
      chordNames: sees.chords ? named(0, total) : [],
    });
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
  const players = () => S().tracks.map((_, t) => t).filter(writes);
  const groupOf = t => {
    const E = window.S88Edits;
    const owner = E.playsInto(S(), t);
    const head = owner >= 0 ? owner : t;
    const hands = E.handsOf(S(), head).filter(writes);
    if (hands.length && !S().tracks[head].patterns.some(p => p.notes.length)) return hands;
    return [head, ...hands].filter(writes);
  };

  function choosePart(t) {
    clearSel();
    opening = false;
    partChoice = { song: whose, t };
    st.all = t === -1;
    st.on = new Set(st.all ? players() : groupOf(t));
    if (!st.all) U.t = A.U.track = t;
    st.draft = null;
    draw();
    g.paint();
  }

  function button(key, label, go, more = {}) {
    return h('button', { type: 'button', class: 'pl-b', 'data-k': key,
      onclick: e => go(e.currentTarget), ...more }, label);
  }

  function fileMenu(at) {
    P.menu(at, [
      { label: msg('score-import'), go: importScoreFile },
      { label: msg('score-musicxml-view'), on: st.text, check: true,
        go: () => { st.text = !st.text; st.draft = null; draw(); } },
      '-',
      { label: msg('score-a-picture'), go: saveSvg },
      { label: msg('score-musicxml'), go: () => exportXml('written') },
      { label: msg('score-mxl'), go: () => exportXml('mxl') },
    ], { label: msg('score-file') });
  }

  function draw() {
    paper.setAttribute('aria-label', msg('score-score-press-a-note-to-choose'));
    const act = document.activeElement;
    const was = act && bar.contains(act) ? act.getAttribute('data-k') : null;
    const menu = { 'aria-haspopup': 'menu' };
    const all = button('staff-all', msg('notes-all'), () => choosePart(-1),
      { 'aria-pressed': String(!!st.all) });
    const player = h('select', { class: 'pl-pick', 'aria-label': msg('score-sounds'),
      'data-k': 'player', onchange: e => choosePart(+e.target.value) },
      st.all && h('option', { selected: true, disabled: true }, msg('score-sounds')),
      players().map(t => h('option', { value: String(t), selected: !st.all && U.t === t },
        nice(S().tracks[t].name))));
    const who = h('div', { class: 'who' }, all, player);
    /** @type {Array<[string, string]>} */
    const tools = [['select', 'score-tool-select'], ['note', 'score-tool-note'], ['rest', 'score-tool-rest'], ['erase', 'score-tool-erase']];
    const toolChoice = choice(msg('score-tool'),
      tools.map(([id, key]) => [id, msg(key)]), st.tool,
      v => { st.tool = v; ghostEl.replaceChildren(); draw(); });
    toolChoice.classList.add('sc-tools');
    [...toolChoice.children].forEach((btn, i) => { btn.dataset.k = 'tool-' + tools[i]?.[0]; });

    const values = h('select', { class: 'pl-pick', 'data-k': 'duration',
      'aria-label': msg('score-duration'), onchange: e => { st.dur = e.target.value; } },
      DURS.map(([id, steps, key]) => h('option', { value: id, selected: st.dur === id,
        'aria-label': msg(key) }, steps === 16 ? '1' : '1/' + 16 / steps)));
    const detail = [st.dot && '·', st.tuplet && '3:2', st.tie && '⌒',
      st.acc != null && ACCS.find(a => a[0] === st.acc)?.[1]].filter(Boolean).join(' ');
    const options = button('note-opts', detail || msg('score-note-opts'),
      openNoteOptsMenu, { ...menu, 'aria-label': msg('score-note-opts') });
    const toggles = ['chords', 'fingers'].map(id => ({
      id, label: msg(id === 'chords' ? 'score-chords' : 'score-fingering'),
      check: true, on: sees[id], go: () => { sees[id] = !sees[id]; draw(); },
    }));
    const zoomTools = () => [
      { id: 'smaller', label: msg('score-smaller'), sign: '−', off: !smaller(),
        go: () => resize(1 / STEP) },
      { id: 'larger', label: msg('score-larger'), sign: '+', off: !larger(),
        go: () => resize(STEP) },
    ];
    const menus = [
      ['attr-menu', msg('score-attrs'), openAttrMenu],
      ['mark-menu', msg('score-marks'), openMarksMenu],
      ['repeat-menu', msg('score-repeats'), openRepeatsMenu],
      ['file', msg('score-file'), fileMenu],
    ];
    const txBtn = button('score-transform', msg('tx-open'), () => {
      if (txOpen) closeTransform(true);
      else openTransform();
    }, { 'aria-pressed': String(txOpen) });
    if (paper.clientWidth < 1120) {
      const more = button('more', msg('app-more'), at => P.menu(at, [
        { label: msg('score-note-opts') + (detail ? ' ' + detail : ''),
          sub: true, go: () => openNoteOptsMenu(at) },
        '-', ...toggles, ...zoomTools(), '-',
        ...menus.map(([, label, open]) => ({ label, sub: true, go: () => open(at) })),
      ], { label: msg('app-more') }), menu);
      bar.replaceChildren(who, txBtn, values, more, toolChoice);
    } else {
      const page = h('div', { class: 'sc-grp' },
        toggles.map(q => button(q.id, q.label, q.go, { 'aria-pressed': String(q.on) })),
        zoomTools().map(q => button(q.id, q.sign, q.go, { title: q.label,
          'aria-label': q.label, 'aria-disabled': String(q.off) })));
      bar.replaceChildren(who, toolChoice, txBtn, h('div', { class: 'sc-grp' }, values, options),
        page, h('div', { class: 'sc-grp' }, menus.map(q => button(...q, menu))));
    }
    if (was) {
      const e = bar.querySelector(`[data-k="${CSS.escape(was)}"]`);
      if (e) e.focus({ preventScroll: true });
    }
    const typing = act && act.matches && act.matches('.r-score textarea');
    if (typing && st.text) {
      act.setAttribute('aria-label', msg('score-musicxml-source'));
    } else {
      const old = mid.querySelector('.text');
      if (old) old.remove();
      if (st.text) mid.append(textBox());
    }
    engrave();
    updateZoomButtons();
  }

  function updateZoomButtons() {
    for (const [kid, can] of [['larger', larger()], ['smaller', smaller()]]) {
      bar.querySelector(`[data-k=${kid}]`)?.setAttribute('aria-disabled', String(!can));
    }
  }

  // Song edits replace the affected branches. Avoid walking every note
  // on unrelated repaints, and include velocity, mute and patch changes.
  let previous = [];
  const changed = () => {
    const s = S();
    const lang = window.S88L10n.lang();
    if (lang !== previous[0]) {
      if (chosen()) tell();
      else status.textContent = '';
    }
    const next = [lang, window.S88Doc.loads, s.transformLinks, s.meter, s.key, s.scale,
      s.bpm, s.tempo, s.score, s.progs, s.scenes, s.sections, s.tracks,
      paper.clientWidth, paper.clientHeight,
      whose, st.all, U.t, font];
    const dirty = next.some((q, i) => q !== previous[i]);
    previous = next;
    return dirty;
  };

  let whose = '', opening = false;
  const paint = () => {
    const song = JSON.stringify([S().id, S().name, S().tracks.map(t => t.name)]);
    if (!writes(U.t)) U.t = players()[0] ?? 0;
    U.k = clamp(U.k, 0, Math.max(0, S().sections.length - 1));
    if (song !== whose) {
      if (whose) {
        st.at = st.phrase = st.draft = null;
        chunks = [];
      }
      whose = song;
      const choice = partChoice?.song === song ? partChoice.t : null;
      opening = choice == null;
      if (choice != null && writes(choice)) U.t = choice;
      st.all = choice === -1 || opening && players().length > 1;
    }

    if (st.at && !S().tracks[st.at.t]?.patterns[st.at.p]) st.at = null;
    if (st.at && !A.U.roll.editCell && A.U.roll.selKey === st.at.t + ':' + st.at.p && A.U.roll.sel?.length) {
      A.U.roll.editCell = { k: st.at.k ?? U.k, t: st.at.t, p: st.at.p, existing: true };
    }
    if (!changed()) return;
    st.on = new Set(st.all ? players() : writes(U.t) ? groupOf(U.t) : []);
    draw();
  };

  const hands = [
    window.S88Pinch.on(paper, { can: times => (times > 1 ? larger() : smaller()), by: resize }),
    window.S88Pinch.keys(el, { step: way => resize(STEP ** way), all: () => resize(0) }),
  ];

  function open() {
    const n = S().sections.length, k0 = clamp(U.k, 0, Math.max(0, n - 1));
    const order = Array.from({ length: n }, (_, i) => (k0 + i) % n);
    const all = players();
    const has = (k, t) => { const p = g.patAt(k, t); return p >= 0 && !!S().tracks[t]?.patterns[p]?.notes.length; };
    const mine = writes(U.t) ? order.find(k => has(k, U.t)) : undefined;
    const k = mine ?? order.find(q => all.some(t => has(q, t)));
    const t = mine != null ? U.t : k != null ? all.find(q => has(k, q))
      : writes(U.t) ? U.t : all[0];
    if (k != null) U.k = k;
    if (t != null) U.t = t;
  }

  const go = k => reveal(systemAt[doc?.bars.findIndex(b => b.sectionIdx === k)]);
  let own = -Infinity, was = -1, playing = false;
  for (const e of ['wheel', 'pointerdown', 'touchmove']) {
    paper.addEventListener(e, () => { own = performance.now(); }, { passive: true });
  }
  paper.addEventListener('scroll', () => {
    if (!zoom) { look(); return; }
    if (paper.scrollTop === zoom.scroll) return;
    zoom.scroll = paper.scrollTop;
    settle();
  }, { passive: true });
  // Touch events stay with the original targets, even after a selection,
  // scroll or repaint removes them from the paper.
  /** @type {Set<EventTarget>} */
  const fingers = new Set();
  function releaseTouches() {
    touching = false;
    for (const target of fingers) {
      target.removeEventListener('touchend', lift);
      target.removeEventListener('touchcancel', lift);
    }
    fingers.clear();
  }
  function lift(/** @type {{type:string, touches?:TouchList}} */ e) {
    if (!touching) return;
    if (e?.type !== 'touchcancel' && (e?.touches?.length ?? 0) >= 2) return;
    releaseTouches();
    if (zoom) settle();
  }
  function cancelDrag() {
    if (dragOp?.sounding != null) sound(dragOp.t, dragOp.sounding, 0);
    dragOp = null;
    marqueeEl.hidden = true;
  }
  function blur() {
    cancelDrag();
    releaseTouches();
    resumeZoom();
  }
  paper.addEventListener('touchstart', e => {
    releaseTouches();
    if (e.touches.length < 2) { resumeZoom(); return; }
    touching = true;
    cancelReflow();
    cancelDrag();
    for (const touch of e.touches) {
      const target = touch.target;
      if (!target || target === paper || fingers.has(target)) continue;
      fingers.add(target);
      target.addEventListener('touchend', lift);
      target.addEventListener('touchcancel', lift);
    }
  }, { passive: true });
  paper.addEventListener('touchend', lift);
  paper.addEventListener('touchcancel', lift);
  window.addEventListener('blur', blur);
  window.addEventListener('touchend', lift);
  window.addEventListener('touchcancel', lift);

  let pendingSeek = false;
  function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (!total || !clock.length) return;
    const on = g.playing();
    const step = (on ? g.barNow() : A.U.arrange.stopBar ?? 0) * 16;
    if (!on && !playing && step === was && lighted !== -1 && (zoom || !pendingSeek)) return;
    const { b, pass, at } = atOrBefore(clock, step, 'at');
    const c = systemAt[b];
    if (!c) return;
    const seek = !on && was >= 0 && step !== was;
    // During playback, ignore normal advances while the hand owns the view.
    if (zoom && was >= 0 && (seek || step < was || step - was > 1)) pendingSeek = true;
    if (!zoom && (pendingSeek || seek || on && ts - own > 2500) &&
        (c.y < paper.scrollTop - 1 || c.y + c.height > paper.scrollTop + paper.clientHeight) &&
        Math.abs(c.y - paper.scrollTop) > 1) reveal(c);
    if (!zoom) pendingSeek = false;
    const box = c.got?.bars[b - c.barOffset];
    now.hidden = !box;
    if (!box) lighted = -2;
    if (box && b !== lighted) {
      Object.assign(now.style, { left: box.x0 + 'px', top: c.y + 'px',
        width: box.x1 - box.x0 + 'px', height: c.height + 'px' });
      now.dataset.bar = String(b + 1);
      lighted = b;
    }
    if (pass && on) now.dataset.pass = String(pass);
    else delete now.dataset.pass;
    const s = barStartSteps[b] + step - at;
    for (const sys of mounted) for (const q of sys.lit) {
      const is = on && sys === c && s >= q.a && s < q.b;
      if (is !== !!q.is) { q.is = is; q.e.classList.toggle('lit', is); }
    }
    was = step;
    playing = on;
  }

  const watch = new ResizeObserver(() => paint());
  // One part opens where it begins to play, a full score where one was.
  const stood = U.k;
  void pickFont(initial, true);
  open();
  paint();
  if (st.all) U.k = stood;
  if (U.k) go(clamp(U.k, 0, Math.max(0, S().sections.length - 1)));
  watch.observe(paper);
  raf = requestAnimationFrame(tick);

  return {
    paint,
    close: () => {
      stopZoom();
      ++request;
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      afterPrint();
      cancelAnimationFrame(raf);
      window.removeEventListener('blur', blur);
      window.removeEventListener('touchend', lift);
      window.removeEventListener('touchcancel', lift);
      releaseTouches();
      cancelDrag();
      watch.disconnect();
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      delete Not.restore;
      for (const stop of hands) stop();
      P.closeMenu();
    },
    keys: ev => {
      if (ev.target.closest?.('textarea, select, input, .pl-pop')) return false;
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
      if (document.activeElement === paper && ev.key === 'Enter') {
        ev.preventDefault();
        const b = visibleBar(), t = activeTrackIndex(), n = S().tracks[t]?.mode === 3 ? 0 : 60;
        const first = listOf(t).find(q => q.bar >= b);
        if (st.tool === 'select' && first) take(first);
        else if (writes(t) && st.tool !== 'erase') {
          run('notation.note.put', { t, bar: b, step: 0, n, heard:true, vc: st.voice,
            rest: st.tool === 'rest', l: inputDurationSixteenths() * rateOf(S().tracks[t]) });
          const note = Not.getSelection()?.notes[0];
          if (note) take({ ...note, s: barStartSteps[b], k: doc.bars[b].sectionIdx });
        }
        return true;
      }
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

      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        const d = ev.key === 'ArrowUp' ? 1 : -1;
        ev.preventDefault();
        if (ev.altKey) {
          if (ev.shiftKey) toggleEnharmonic();
          else moveSelection(0, d);
        } else {
          moveSelection(0,d,ev.shiftKey?'octave':'degree');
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
        if (run('notation.erase',{})!==false) clearSel();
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
