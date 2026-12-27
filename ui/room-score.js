// THE SCORE, as a room: the whole song as one long line of notation, big, that goes by as it plays. The bar that sounds is lit, softly,
// and so are its notes. Only what can be seen is engraved, some bars at a time (ui/os/music/score-window.js), and what has gone by is
// let go, so a long piece costs what a short one does. The clefs stay where they are at the left. Over the staves are the song's chords;
// by the notes of a keyboard are the printed fingers or, where there are none, fingers worked out here, which are paler.
// A note is pressed to hear and choose it; the arrows move it by the key's steps and in time. A bar pressed is where it plays from.
// A sound's own notes are also text, ABC, which can be written or pasted.
// Every change is a command: sel.*, pattern.put, song.meter, section.fitMeter. Fills S88Rooms.made.score.
/* global window, document, Blob, URL, requestAnimationFrame, cancelAnimationFrame, setTimeout, performance, ResizeObserver */
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, choice } = P, S = () => M.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let K = 0; // how large the staves are: 0, as large as the paper is high
const LEAST = 0.7, MOST = 3.4, STEP = 1.2, AHEAD = 0.75; // (so many times the paper's width is engraved on each side of what is seen)
const sees = { chords: true, fingers: true };
const KEYS = /piano|grand|upright|keys?\b|clav|harpsi|celesta|organ|tine|reed|\bep\b|hand/i;
const minor = () => /MIN/i.test(String(S().scale || '')), meter = () => { const m = S().meter || {}, num = m.num || 4, den = m.den || 4; return { num, den, label: num + '/' + den, steps: Math.max(1, Math.round(num * 16 / den)) }; };
const LETTER = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6], degree = n => Math.floor(n / 12) * 7 + LETTER[n % 12]; // (a black key lies between two letters: either may be written)
/** how many half spaces under a staff's top line a pitch is written */
const under = (n, clef) => clef === 'perc' ? (window.S88Abc.DRUM_MAP[n] || { hs: 4 }).hs : 8 - (degree(n) - degree(clef === 'bass' ? 43 : 64));
/** the staff a sound's notes leave least: treble is E4 to F5, bass G2 to A3 */
const clefOf = tr => { if (tr.mode === 3) return 'perc'; let up = 0, down = 0; for (const p of tr.patterns) for (const n of p.notes) { up += Math.max(0, 64 - n.n, n.n - 77); down += Math.max(0, 43 - n.n, n.n - 57); } return down < up ? 'bass' : 'treble'; };

window.S88Rooms.made.score = async (el, g) => {
  await window.S88Rooms.need('room-score.css', 'vendor/abc2svg-1.js', 'os/doc/note-score.js', 'os/doc/score-marks.js', 'os/doc/musicxml.js', 'os/music/score-window.js'); const Abc = window.S88Abc, Win = window.S88ScoreWindow, Score = window.S88Score;
  if (!Abc.onStyle) { const st = h('style'); document.head.append(st); Abc.onStyle = css => { st.textContent += css; }; }
  const { U, nice, color } = g, st = { on: new Set([U.t]), text: false, draft: null, wrong: '', at: null }, writes = t => S().tracks[t] && S().tracks[t].mode !== 4;
  let raf = 0, lighted = -1, shown = '', chunks = [], staves = [], total = 0, gap = 40, tall = { up: 0, down: 0, at: [] }, sigs = null;

  // ---- the notes of the song, each with the place it is written in
  const long = () => S().sections.reduce((n, q) => n + g.secBars(q) * 16, 0);
  function notes(t) {
    const tr = S().tracks[t], q = 16 / g.perBar(tr), out = [];
    S().sections.forEach((sec, k) => {
      const pi = g.patAt(k, t), p = pi >= 0 && tr.patterns[pi], at = g.secStart(k) * 16, len = g.secBars(sec) * 16; if (!p) return;
      for (let off = 0; off < len; off += Math.max(1, p.len * q)) p.notes.forEach((n, i) => {
        const s = (n.s + (n.o || 0) / 100) * q + off;
        if (n.s < p.len && s < len) out.push({ s: Math.max(0, at + s), n: n.n, l: Math.max(0.1, Math.min(n.l * q, len - s)), v: n.v, w: n.w || '', fi: n.fi || 0, i, k, p: pi });
      });
    });
    return out.sort((a, b) => a.s - b.s || a.n - b.n);
  }
  const parts = () => [...st.on].filter(writes).sort((a, b) => a - b).map(t => ({ t, notes: notes(t), isDrums: S().tracks[t].mode === 3, clef: clefOf(S().tracks[t]) }));
  /** the two hands of one instrument belong together @param {number} t */
  const together = t => { const s = S(), of = window.S88Edits.playsInto(s, t), head = of >= 0 ? of : t, l = [head, ...window.S88Edits.handsOf(s, head)].filter(x => writes(x) && s.tracks[x].patterns.some(p => p.notes.length)); return l.length ? l : [t]; };

  // ---- a note is chosen in its pattern, as the note editor chooses it, so both show the same one
  const aim = o => { U.t = o.t; U.k = o.k; A.U.track = o.t; A.U.roll.editCell = { k: o.k, t: o.t, p: o.p, existing: true }; }, run = (id, args, merge) => C.exec(id, args || {}, merge ? { merge } : {});
  const chosen = () => { const a = st.at, sel = A.U.roll.sel || [], p = a && S().tracks[a.t] && S().tracks[a.t].patterns[a.p]; return p && A.U.roll.selKey === a.t + ':' + a.p && sel.length === 1 && p.notes[sel[0]] ? { ...a, i: sel[0], note: p.notes[sel[0]] } : null; };
  const hear = o => g.heard(o.t, (o.note || o).n, (o.note || o).v);
  function take(o) { st.at = { t: o.t, k: o.k, p: o.p, off: o.s }; aim(o); run('sel.set', { idxs: [o.i] }); hear(o); ring(); tell(); }
  function move(ds, dn) { const o = chosen(); if (!o) return; aim(o); const q = 16 / g.perBar(S().tracks[o.t]); if (!C.can('sel.move', { ds, dn, exact: true })) return; run('sel.move', { ds, dn, exact: true }, 'score.move'); st.at.off += ds * q; const now = chosen(); if (now && dn) hear(now); g.paint(); }
  /** the next pitch of the key up or down */
  const step = d => { const o = chosen(); if (!o) return 0; if (S().tracks[o.t].mode === 3) return d; const tr = S().tracks[o.t], per = M.perOctave(S(), tr); for (let n = d; Math.abs(n) < per; n += d) if (M.inScale(o.note.n + n, { ...S(), key: S().key || 0 }, tr)) return n; return d; };

  // ---- how large it is: the bar at the middle stays where it is
  const larger = () => scale() < MOST - 0.01, smaller = () => scale() > LEAST + 0.01;
  /** as large as the paper is high, with a little air, but readable @returns {number} */
  const fitted = () => clamp((paper.clientHeight - 36) / Math.max(90, staves.length * 78 + (staves.length ? 26 : 0)), 1, clamp(paper.clientWidth / 270, 1.2, 2.1)), scale = () => K || fitted();
  function resize(times, x) {
    if (times === 1 || (times > 1 ? !larger() : !smaller())) return;
    const mid = x == null ? paper.clientWidth / 2 : x - paper.getBoundingClientRect().left, at = timeAt(paper.scrollLeft + mid);
    K = clamp(scale() * times, LEAST, MOST); draw(); paper.scrollLeft = xOf(at) - mid; look();
  }

  // ---- the paper
  const paper = h('div', { class: 'paper', tabindex: 0, role: 'application', 'aria-label': msg('score-score-press-a-note-to-choose'), 'data-scroll': 'score' });
  const bar = h('div', { class: 'rbar pairs' }), mid = h('div', { class: 'mid fill' }, paper), status = h('span', { class: 'pl-sr', 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' } }); el.append(bar, mid, status);
  const now = h('div', { class: 'sc-now' }), roll = h('div', { class: 'sc-roll' }), pin = h('div', { class: 'sc-pin' }); // (the bar that sounds, what goes by, and the clefs, which stay)
  const put = (box, svg) => { box.innerHTML = svg; return box.firstElementChild; }; // (the engraver's own drawing, made here from numbers)
  /** the song cut into stretches of a few bars, each as wide as it looks: nothing is engraved yet */
  function lay() {
    const m = meter(), all = parts(), end = long(), scaleName = S().scale || 'MAJOR'; total = Math.ceil(end / m.steps) * m.steps; chunks = []; sigs = null; gap = 40; tall = { up: 0, down: 0, at: [] };
    const keyed = p => KEYS.test(S().tracks[p.t].name + ' ' + (S().tracks[p.t].patch?.name || ''));
    // (a piano in one track has a staff for each hand)
    const each = all.flatMap(p => { const low = !p.isDrums && keyed(p) && together(p.t).length === 1 && Win.halves(p.notes); return low ? [{ ...p, clef: 'treble', notes: p.notes.filter((_, i) => !low[i]), hand: 'right' }, { ...p, clef: 'bass', notes: p.notes.filter((_, i) => low[i]), hand: 'left' }] : [p]; });
    // (how loud: two hands have it between them, once)
    const pair = each.length === 2 && (each[0].t === each[1].t || together(each[0].t).length === 2), said = new Map(); for (const l of pair ? [[...each[0].notes, ...each[1].notes].sort((a, b) => a.s - b.s)] : each.map(p => p.notes)) Win.loud(l, m.steps).forEach((q, i) => { if (q) said.set(l[i], q); });
    if (pair) for (const [n, q] of [...said]) if (q !== '>' && each[1].notes.includes(n)) { said.delete(n); const top = each[0].notes.find(x => x.s >= n.s - 0.1 && x.s < (Math.floor(n.s / m.steps + 1e-6) + 1) * m.steps); said.set(top || n, q); }
    staves = each.map((p, i) => {
      const left = p.hand ? p.hand === 'left' : p.clef === 'bass' && all.length > 1 && i > 0 || /left/i.test(S().tracks[p.t].name), keys = !p.isDrums && (all.length === 2 && together(p.t).length === 2 || keyed(p));
      const printed = p.notes.some(n => n.fi), guess = keys && !printed && sees.fingers, f = guess ? Win.plain(p.notes, Win.fingers(p.notes, left), m.steps, left) : null;
      return { t: p.t, clef: p.clef, drums: p.isDrums, below: left, guess, printed, first: p, notes: p.notes.map((n, j) => ({ ...n, fi: f ? f[j] : n.fi, dy: said.get(n) || '' })) };
    });
    if (!total || !staves.length || !staves.some(s => s.notes.length)) { total = 0; return; }
    const o = { barSteps: m.steps, num: m.num, den: m.den, fifths: Score.fifthsOf(S().key || 0, scaleName), minor: Score.minorish(scaleName), scale: scale(), fingers: sees.fingers };
    const count = new Uint32Array(total / m.steps + 1); for (const s of staves) for (const n of s.notes) ++count[Math.floor(n.s / m.steps)];
    let x = 0; for (let b = 0; b * m.steps < total;) {
      let n = 0, sum = 0; while (n < 4 && (b + n) * m.steps < total && (!n || sum + count[b + n] <= 44)) sum += count[b + n++];
      const c = { ...o, start: b * m.steps, steps: n * m.steps, last: (b + n) * m.steps >= total, x, w: 0, got: null, el: null, notes: null }; c.notes = near(c); c.w = Win.weigh(c.notes, c); x += c.w; chunks.push(c); b += n;
    }
  }
  /** a staff's notes that touch some bars, found without reading them all */
  const near = c => staves.map(s => { const l = s.notes, from = c.start - 64; let lo = 0, hi = l.length; while (lo < hi) { const q = (lo + hi) >> 1; if (l[q].s < from) lo = q + 1; else hi = q; } const out = []; for (let i = lo; i < l.length && l[i].s < c.start + c.steps + 16; ++i) if (l[i].s + l[i].l > c.start) out.push(l[i]); return { clef: s.clef, drums: s.drums, below: s.below, notes: out }; });
  const width = () => { const c = chunks.at(-1); return c ? c.x + c.w : 0; };
  /** the stretch that a time is in @param {number} s */
  const chunkOf = s => { let lo = 0, hi = chunks.length - 1; while (lo < hi) { const q = (lo + hi + 1) >> 1; if (chunks[q].start <= s) lo = q; else hi = q - 1; } return chunks[lo]; };
  const marksOf = c => (c.got && c.got.marks.length ? [...c.got.marks, [c.start + c.steps, c.w + c.got.marks[0][1]]] : [[c.start, 14], [c.start + c.steps, c.w + 14]]);
  /** where a time is along the line, and what time is at a place on it */
  const xOf = s => { const c = chunkOf(s); if (!c) return 0; const m = marksOf(c); if (s <= m[0][0]) return pinned() + c.x + m[0][1]; for (let i = 1; i < m.length; ++i) if (s <= m[i][0]) return pinned() + c.x + m[i - 1][1] + (s - m[i - 1][0]) / Math.max(1e-6, m[i][0] - m[i - 1][0]) * (m[i][1] - m[i - 1][1]); return pinned() + c.x + c.w; };
  const timeAt = x => { x -= pinned(); const c = chunks.find(q => x < q.x + q.w) || chunks.at(-1); if (!c) return 0; const m = marksOf(c); x -= c.x; if (x < m[0][1]) return c.start; for (let i = 1; i < m.length; ++i) if (x < m[i][1]) return m[i - 1][0] + (x - m[i - 1][1]) / Math.max(1e-6, m[i][1] - m[i - 1][1]) * (m[i][0] - m[i - 1][0]); return c.start + c.steps - 0.01; };
  const pinned = () => (sigs ? sigs.w : 0);
  /** what can be seen, and a little on each side, is engraved, one stretch at a turn; what is far off is let go. @returns {boolean} something is still to be done */
  let busy = 0;
  function look(most = 1) {
    if (!chunks.length) return false;
    const a = paper.scrollLeft - pinned(), w = paper.clientWidth, lo = a - w * AHEAD, hi = a + w * (1 + AHEAD), mid = a + w * 0.4; let todo = [];
    for (const c of chunks) {
      const on = c.x + c.w > lo && c.x < hi;
      if (on && !c.el) todo.push(c); else if (!on && c.el && (c.x + c.w < lo - w * 0.5 || c.x > hi + w * 0.5)) { c.el.remove(); c.el = null; c.lit = null; c.got = c.got && { marks: c.got.marks, staves: c.got.staves }; }
    }
    // (first what is seen, then what comes, then what was)
    const far = c => (c.x + c.w > a && c.x < a + w ? 0 : c.x >= a ? 1e6 : 2e6) + Math.abs(c.x + c.w / 2 - mid); todo.sort((p, q) => far(p) - far(q));
    for (const c of todo.slice(0, most)) if (!show(c)) return look(most); todo = todo.slice(most);
    if (todo.length && !busy) busy = setTimeout(() => { busy = 0; look(); }, 0);
    return todo.length > 0;
  }
  /** one stretch engraved and put in its place. @returns {boolean} false: it needs more room between the staves, so all begin again */
  function show(c) {
    const got = Win.engrave(c.notes, { ...c, gap }); if (!got) { c.el = h('div'); c.got = null; return true; }
    const ys = got.staves, k = c.scale, apart = ys.slice(1).map((y, i) => y - ys[i]), up = ys[0], down = got.height - ys.at(-1);
    const room = Math.max(gap, ...apart.map(q => q / k - 24)); if (room > gap + 0.6) { gap = room; for (const q of chunks) { q.el?.remove(); q.el = null; } tall = { up: 0, down: 0, at: [] }; sigs = null; return false; }
    if (!sigs) signs(c, got);
    if (up > tall.up + 0.5 || down > tall.down + 0.5) { tall.up = Math.max(tall.up, up); tall.down = Math.max(tall.down, down); tall.at = ys.map(y => y - ys[0]); high(); }
    const was = c.w, held = c.x + pinned() + c.w <= paper.scrollLeft + 1; c.got = got; c.w = got.width;
    c.el = h('div', { class: 'sc-bars', style: { width: c.w + 'px' } }); const e = h('div', { class: 'ink' }); put(e, got.svg); c.el.append(e); c.up = up; place(c);
    // the bars' numbers, the chords over them, and what is held over an edge
    const m = meter(), x = s => { const l = marksOf(c); for (let i = 1; i < l.length; ++i) if (s < l[i][0] - 1e-6) return l[i - 1][1] + Math.max(0, s - l[i - 1][0]) / Math.max(1e-6, l[i][0] - l[i - 1][0]) * (l[i][1] - l[i - 1][1]); return c.w; };
    for (let b = c.start; b < c.start + c.steps; b += m.steps) c.el.append(h('span', { class: 'bn', style: { left: (b === c.start ? 2 : x(b) - 14 * k) + 'px' } }, String(b / m.steps + 1)));
    if (sees.chords) { let end = -99; for (const q of named(c.start, c.start + c.steps)) { const at = Math.max(x(q.s) - 4, end); if (at > c.w - 8) continue; const t = h('span', { class: 'chord', style: { left: at + 'px', 'font-size': clamp(11 * k, 13, 24) + 'px' } }, q.name); c.el.append(t); end = at + (q.name.length + 0.8) * clamp(11 * k, 13, 24) * 0.62; } }
    for (const q of got.ties) tie(c, q);
    c.el.classList.toggle('guess', staves.some(s => s.guess)); roll.append(c.el);
    c.lit = [...e.querySelectorAll('.score-note')].map(n => ({ e: n, a: +n.dataset.s0, b: +n.dataset.s1 }));
    if (Math.abs(was - c.w) > 0.01) { let at = c.x + c.w; for (let i = chunks.indexOf(c) + 1; i < chunks.length; ++i) { chunks[i].x = at; at += chunks[i].w; if (chunks[i].el) chunks[i].el.style.left = chunks[i].x + 'px'; } roll.style.width = width() + 'px'; if (held) paper.scrollLeft += c.w - was; }
    lighted = -1; ring(true); return true;
  }
  const TOP = () => (sees.chords ? clamp(17 * scale(), 26, 40) : 16);
  const place = c => { c.el.style.left = c.x + 'px'; c.el.querySelector('.ink').style.top = TOP() + tall.up - c.up + 'px'; };
  /** the line is as high as its highest stretch */
  function high() { const all = TOP() + tall.up + (tall.at.at(-1) || 0) + tall.down; roll.style.height = pin.style.height = all + 'px'; for (const c of chunks) if (c.el && c.up != null) place(c); if (sigs) { sigs.e.style.top = TOP() + tall.up - sigs.up + 'px'; sigs.down(); } }
  /** the clefs, the key and the metre, once, at the left */
  function signs(c, got) {
    const e = h('div', { class: 'ink' }), m = meter(), k = c.scale; put(e, got.sig); const w = got.sigWidth + 22 * k; sigs = { e, w, up: got.staves[0] };
    pin.replaceChildren(e, ...got.staves.map((y, i) => h('span', { class: 'sc-metre', style: { left: got.sigWidth - 2 * k + 'px', top: 0, 'font-size': 18 * k + 'px', 'line-height': 12 * k + 'px', width: 20 * k + 'px' }, 'data-y': y }, String(m.num), h('br'), String(m.den))), ...got.staves.map(y => h('i', { class: 'rule', style: { left: got.sigWidth + 'px', width: 22 * k + 'px', height: 24 * k + 'px' }, 'data-y': y })), ...(staves.length > 1 ? staves.map((s, i) => s.first.hand === 'left' ? '' : h('b', { class: 'nm', style: { '--c': color(s.t) }, 'data-y': got.staves[i] - 40 * k }, nice(S().tracks[s.t].name))) : []));
    pin.style.width = w + 'px'; roll.style.left = w + 'px'; const down = () => { for (const q of pin.querySelectorAll('[data-y]')) q.style.top = TOP() + tall.up - sigs.up + +q.dataset.y - (q.classList.contains('nm') ? 0 : 24 * k) + 'px'; }; sigs.down = down; down();
  }
  /** half of a tie, where a stretch ends or begins inside a held note */
  function tie(c, q) {
    const y = c.got.staves[q.staff] + (under(q.n, staves[q.staff].clef) * 3 - 24) * c.scale, l = marksOf(c), at = l.find(z => Math.abs(z[0] - q.at) < 0.1)?.[1] ?? l[0][1], out = q.side === 'out', a = out ? at + 7 * c.scale : 0, b = out ? c.w : at - 7 * c.scale; if (b - a < 3) return;
    const e = h('div', { class: 'tie', style: { left: a + 'px', width: b - a + 'px', height: 7 * c.scale + 'px' } }); put(e, `<svg viewBox="0 0 100 10" preserveAspectRatio="none" width="100%" height="100%"><path d="${out ? 'M0 1Q40 10 100 10' : 'M0 10Q60 10 100 1'}" fill="none" stroke="currentColor" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`); e.style.top = y + 4 * c.scale + 'px'; c.el.querySelector('.ink').append(e);
  }
  /** the song's chords from one time to another, said where they change */
  let said = null;
  function named(a, b) {
    if (!said) { said = []; let at = 0, was = ''; const s = S(); s.sections.forEach((q, k) => { const end = at + g.secBars(q) * 16, id = window.S88Edits.sceneOf(s, k)?.prog, l = (s.progs || []).find(p => p.id === id)?.chords || []; let x = at; for (let i = 0; l.length && x < end; ++i) { const c = l[i % l.length], name = window.S88ChordWhy.name(c, s); if (name !== was) said.push({ s: x, name }); was = name; x += Math.max(0.25, c.beats * 4); } at = end; }); }
    return said.filter(q => q.s >= a && q.s < b);
  }
  function engrave() {
    const at = chunks.length ? timeAt(paper.scrollLeft + pinned()) : null; said = null; lay(); clearTimeout(busy); busy = 0; roll.replaceChildren(now); pin.replaceChildren(); paper.classList.toggle('empty', !total);
    if (!total) { paper.replaceChildren(h('p', { class: 'rnone' }, msg('score-no-notes-in-this-part-write'))); return; }
    paper.replaceChildren(roll, pin); roll.style.width = width() + 'px'; look(3); paper.scrollLeft = at == null ? 0 : xOf(at) - pinned() - 14 * scale(); look();
  }
  const hs = (c, i, n) => c.got.staves[i] + (under(n, staves[i].clef) * 3 - 24) * c.scale;
  /** the written notes of a staff @param {number} t */
  const listOf = t => { const l = staves.filter(s => s.t === t); return l.length > 1 ? l.flatMap(s => s.first.notes).sort((a, b) => a.s - b.s || a.n - b.n) : l[0]?.first.notes || []; };
  function press(ev) {
    const c = chunks.find(q => q.el && q.el.contains(ev.target)); if (!c || !c.got) return; const e = ev.target.closest('.score-note'), box = c.el.querySelector('.ink').getBoundingClientRect(), y = ev.clientY - box.top;
    if (!e) { const m = meter(), s = timeAt(ev.clientX - paper.getBoundingClientRect().left + paper.scrollLeft); C.exec('transport.locate', { bar: Math.floor(s / m.steps + 1e-6) * m.steps / 16 }); return; }
    const s = +e.dataset.s0, all = staves.flatMap((q, i) => q.first.notes.filter(n => n.s <= s + 0.6 && n.s + n.l > s - 0.1).map(n => ({ n, t: q.t, far: Math.abs(hs(c, i, n.n) - y) + Math.abs(n.s - s) * 3 })));
    if (all.length) { paper.focus({ preventScroll: true }); const best = all.reduce((a, b) => (b.far < a.far ? b : a)); take({ ...best.n, t: best.t }); }
  }
  paper.addEventListener('click', press);
  /** a ring round the note that is chosen @param {boolean} [still] it is only drawn again */
  function ring(still) {
    roll.querySelectorAll('.ring').forEach(e => e.remove()); const o = chosen(); if (!o) return; const all = listOf(o.t).filter(n => n.i === o.i && n.p === o.p); if (!all.length) return;
    const n = all.reduce((a, b) => (Math.abs(b.s - o.off) < Math.abs(a.s - o.off) ? b : a)), c = chunkOf(n.s), i = staves.findIndex(q => q.t === o.t && q.first.notes.includes(n)); st.at.off = n.s; st.at.k = n.k; if (!c || !c.got || !c.el || i < 0) { if (!still && c) { paper.scrollLeft = xOf(n.s) - paper.clientWidth * 0.4; look(); } return; }
    c.el.querySelector('.ink').append(h('i', { class: 'ring', style: { left: xOf(n.s) - pinned() - c.x + 4 * c.scale + 'px', top: hs(c, i, n.n) + 'px' } }));
  }
  const tell = () => { const o = chosen(); if (o) status.textContent = msg('score-step', { note: (S().tracks[o.t].mode === 3 ? g.padsOf(S().tracks[o.t])[o.note.n] : M.noteName(o.note.n)), step: (o.note.s + 1) }); };

  // ---- the text of the chosen sound's notes
  const mine = () => { const t = writes(U.t) ? U.t : [...st.on].find(writes), pi = t == null ? -1 : g.patAt(clamp(U.k, 0, S().sections.length - 1), t); return pi < 0 ? null : { t, k: U.k, p: pi, pat: S().tracks[t].patterns[pi] }; };
  const opts = (tr, m) => ({ title: nice(tr.name), key: S().key || 0, minor: minor(), bpm: S().bpm, meter: m.label, barSteps: m.steps, isDrums: tr.mode === 3, clef: clefOf(tr) });
  const words = () => { const o = mine(); return o ? Abc.patternToAbc(o.pat, opts(S().tracks[o.t], meter())) : ''; };
  function write() { const o = mine(); if (!o) return; let got = null; try { got = Abc.abcToPattern(st.draft); } catch (e) { got = null; } if (!got || !got.notes || !got.notes.length) { st.wrong = msg('score-no-notes-read'); draw(); return; }
    const p = JSON.parse(JSON.stringify(o.pat)), len = clamp(got.len || p.len, 1, 256); delete p.shaped; const pads = g.padsOf(S().tracks[o.t]).length, good = got.notes.filter(n => n.s < len && (S().tracks[o.t].mode !== 3 || n.n < pads)); if (!good.length) { st.wrong = msg('score-none-on-this-kit'); draw(); return; } aim(o); run('pattern.put', { pattern: { ...p, len, notes: good } }); st.draft = null; st.wrong = ''; g.say(msg('score-notes-written-in', { count: good.length })); g.paint(); }
  function textBox() { const o = mine(); if (!o) return h('div', { class: 'text rcard' }, h('p', null, msg('score-this-sound-has-no-notes-in'))); const area = h('textarea', { 'aria-label': msg('score-notes-as-abc'), 'data-k': 'abc', spellcheck: 'false', oninput: e => { st.draft = e.target.value; } }); area.value = st.draft ?? words(); area.addEventListener('keydown', e => e.stopPropagation());
    return h('div', { class: 'text rcard' }, [...st.on].filter(writes).length > 1 ? h('select', { class: 'pl-pick', 'aria-label': msg('score-whose-notes'), 'data-k': 'whose', onchange: e => { U.t = [...st.on].filter(writes).sort((a, b) => a - b)[e.target.selectedIndex]; st.draft = null; g.paint(); draw(); } }, [...st.on].filter(writes).sort((a, b) => a - b).map(t => h('option', { selected: t === o.t }, nice(S().tracks[t].name)))) : h('h3', null, nice(S().tracks[o.t].name)), h('p', { role: st.wrong ? 'alert' : null }, st.wrong || msg('score-abc-notation-change-it-or-paste')), area, h('div', { class: 'go' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'write', onclick: () => { st.draft = area.value; write(); } }, msg('score-write-it-in')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'asitis', onclick: () => { st.draft = null; st.wrong = ''; draw(); } }, msg('score-as-it-was')))); }
  /** what is shown, as one drawing on pages */
  function save() { const m = meter(), all = parts().filter(p => p.notes.length).map(p => ({ ...p, notes: p.notes.map(n => ({ ...n, s: Math.round(n.s), l: Math.max(1, Math.round(n.l)) })) })), key = Abc.keyNameOf(S().key || 0, minor()); if (!all.length) return; const text = ['X:1', 'T:' + nice(S().name || 'Score'), 'M:' + m.label, 'L:1/16', 'Q:1/4=' + Math.round(S().bpm), 'K:' + (all.some(p => p.isDrums) ? 'C' : key)]; all.forEach((p, i) => text.push(`V:${i + 1} name="${nice(S().tracks[p.t].name).replace(/"/g, '')}" clef=${p.clef}`));
    all.forEach((p, i) => text.push('V:' + (i + 1), ...(p.isDrums ? [] : ['K:' + key]), ...Abc.patternToAbc({ len: long(), notes: p.notes }, opts(S().tracks[p.t], m)).split('\n').filter(l => l.startsWith('%%') || l.trim() && !/^[XTMQLK]:/.test(l))));
    const a = h('a', { href: URL.createObjectURL(new Blob([Abc.svgFile(text.join('\n'))], { type: 'image/svg+xml' })), download: nice(S().name || 'Score') + ' score.svg' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }

  // ---- the page
  function draw() {
    const m = meter(), secs = S().sections, act = document.activeElement, was = act && bar.contains(act) ? act.dataset.k : null, set = a => { g.act('song.meter', a); g.paint(); }, k = clamp(U.k, 0, secs.length - 1), odd = S().tracks.some((tr, t) => { const p = g.patAt(k, t); return p >= 0 && writes(t) && (tr.patterns[p].len * 16 / g.perBar(tr)) % m.steps; });
    bar.replaceChildren(...[window.S88Rooms.title(msg('score-score')), h('div', { class: 'who whole', role: 'group', 'aria-label': msg('score-sounds') }, S().tracks.map((tr, t) => writes(t) && h('button', { type: 'button', class: 'pl-b', 'data-k': 'staff' + t, 'aria-pressed': String(st.on.has(t)), style: { '--c': color(t) }, onclick: () => { if (st.on.has(t)) { if (st.on.size < 2) return; /* (one is always shown) */ st.on.delete(t); if (U.t === t) U.t = [...st.on][0]; } else { st.on.add(t); U.t = t; } st.draft = null; g.paint(); draw(); } }, nice(tr.name))).filter(Boolean)), h('span', { class: 'sp' }),
      h('select', { class: 'pl-pick', 'aria-label': msg('score-part'), 'data-k': 'part', onchange: e => { U.k = e.target.selectedIndex; st.draft = null; g.paint(); go(U.k); if (st.text) draw(); } }, secs.map((_, i) => h('option', { selected: i === k }, (i + 1) + ' ' + g.secName(i)))),
      h('label', null, msg('score-metre'), h('select', { class: 'pl-pick sm', 'aria-label': msg('score-beats-in-a-bar'), 'data-k': 'beats', onchange: e => set({ num: e.target.selectedIndex + 1 }) }, Array.from({ length: 32 }, (_, i) => h('option', { selected: i + 1 === m.num }, String(i + 1)))), h('select', { class: 'pl-pick sm', 'aria-label': msg('score-what-note-a-beat-is'), 'data-k': 'unit', onchange: e => set({ den: [1, 2, 4, 8, 16][e.target.selectedIndex] }) }, [1, 2, 4, 8, 16].map(d => h('option', { selected: d === m.den }, String(d))))),
      h('span', { class: 'size' }, ...[['chords', msg('score-chords')], ['fingers', msg('score-fingering')]].map(([id, name]) => h('button', { type: 'button', class: 'pl-b', 'data-k': id, 'aria-pressed': String(sees[id]), title: id === 'fingers' ? msg('score-fingering-tip') : msg('score-chords-tip'), onclick: () => { sees[id] = !sees[id]; draw(); } }, name))),
      h('span', { class: 'size', role: 'group', 'aria-label': msg('score-size') },
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'smaller', title: msg('score-smaller'), 'aria-label': msg('score-smaller'), 'aria-disabled': String(!smaller()), onclick: () => resize(1 / STEP) }, '\u2212'),
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'larger', title: msg('score-larger'), 'aria-label': msg('score-larger'), 'aria-disabled': String(!larger()), onclick: () => resize(STEP) }, '+')),
      odd && h('button', { type: 'button', class: 'pl-b', 'data-k': 'fit', title: msg('score-every-sound-in-this-part-gets'), onclick: () => { g.act('section.fitMeter', { k }); g.paint(); } }, msg('score-fit-notes')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'text', 'aria-pressed': String(st.text), onclick: () => { st.text = !st.text; st.draft = null; draw(); } }, msg('score-text')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'save', title: msg('score-save-the-score-as-a-file'), 'aria-haspopup': 'menu', onclick: e => window.S88Plain.menu(e.currentTarget, [{ label: msg('score-a-picture'), go: save }, { label: msg('score-musicxml'), go: () => window.S88ExportPage.ask({ mix: false, musicxml: 'written' }).then(r => g.say(r && r.error ? msg('score-not-saved', { error: r.error }) : msg('score-saved', { name: r.name })), x => g.say(msg('score-not-saved', { error: String((x.message || x)) }))) }], { label: msg('app-save') }) }, msg('app-save'))].filter(Boolean));
    window.S88Rooms.pairs(bar);
    if (was) { const e = bar.querySelector(`[data-k="${CSS.escape(was)}"]`); if (e) e.focus({ preventScroll: true }); }
    const typing = act && act.matches && act.matches('.r-score textarea'); if (!typing || !st.text) { const old = mid.querySelector('.text'); if (old) old.remove(); if (st.text) mid.append(textBox()); }
    engrave(); ring(true); for (const [k, can] of [['larger', larger()], ['smaller', smaller()]]) bar.querySelector(`[data-k=${k}]`).setAttribute('aria-disabled', String(!can));
  }
  /** drawn again only when what it shows is another thing */
  const sig = () => JSON.stringify([S().meter, S().key, S().scale, paper.clientWidth, K ? 0 : paper.clientHeight, S().progs, S().scenes.map(q => [q.id, q.prog, q.pats]), S().sections.map(q => [q.scene, q.bars, q.repeat]), [...st.on].map(t => S().tracks[t] && S().tracks[t].patterns.map(p => [p.len, p.notes.map(n => [n.s, n.n, n.l, n.o, n.fi])]))]);
  let whose = ''; // (another song begins at its beginning, with its own parts)
  const paint = () => { const song = JSON.stringify([S().name, S().tracks.map(t => t.name)]); if (song !== whose) { if (whose && writes(U.t)) { st.on = new Set(together(U.t)); st.at = st.draft = null; chunks = []; shown = ''; } whose = song; } if (writes(U.t) && !st.on.has(U.t)) st.on = new Set(together(U.t)); const k = sig(); if (k === shown) return; shown = k; draw(); };
  const hands = [
    window.S88Pinch.on(paper, { can: times => (times > 1 ? larger() : smaller()), by: (times, x) => resize(times, x) }),
    window.S88Pinch.keys(el, { step: way => resize(STEP ** way), all: () => { K = 0; draw(); } }),
  ];
  /** it opens where there is something to read: the chosen sound's next part with notes or, where it has none, what plays from here on */
  function open() {
    const n = S().sections.length, k0 = clamp(U.k, 0, Math.max(0, n - 1)), order = Array.from({ length: n }, (_, i) => (k0 + i) % n), all = S().tracks.map((_, t) => t).filter(writes);
    const has = (k, t) => { const p = g.patAt(k, t); return p >= 0 && !!S().tracks[t].patterns[p]?.notes.length; }, mine = writes(U.t) ? order.find(k => has(k, U.t)) : undefined;
    const k = mine ?? order.find(q => all.some(t => has(q, t))), t = mine != null ? U.t : k != null ? all.find(q => has(k, q)) : writes(U.t) ? U.t : all[0];
    if (k != null) U.k = k; if (t != null) { U.t = t; st.on = new Set(together(t)); } else st.on = new Set();
  }
  /** the line goes to where a part begins */
  const go = k => { paper.scrollLeft = xOf(g.secStart(k) * 16) - pinned() - 14 * scale(); look(3); };
  // ---- as it plays: the bar that sounds stays a third of the way along, and the line goes by under it. A hand on the line has it to
  // itself, for a moment
  let own = -1e9, last = 0, was = -1;
  for (const e of ['wheel', 'pointerdown', 'touchmove']) paper.addEventListener(e, () => { own = performance.now(); }, { passive: true });
  paper.addEventListener('scroll', () => look(), { passive: true });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tick = ts => {
    raf = requestAnimationFrame(tick); const dt = Math.min(100, ts - last); last = ts; if (!total || !paper.clientWidth) return;
    const on = g.playing(), s = clamp((on ? g.barNow() : A.U.arrange.stopBar ?? 0) * 16, 0, total - 0.01), b = Math.floor(s / meter().steps), m = meter();
    if (b !== lighted || on) { const a = b ? edge(b * m.steps) : 0, z = (b + 1) * m.steps >= total ? width() : edge((b + 1) * m.steps); now.style.left = a + 'px'; now.style.width = z - a + 'px'; if (b !== lighted) { now.dataset.bar = b + 1; lighted = b; } }
    for (const c of chunks) if (c.lit) for (const q of c.lit) { const is = on && s >= q.a && s < q.b; if (is !== !!q.is) { q.is = is; q.e.classList.toggle('lit', is); } }
    if (on ? ts - own < 2500 : s === was) { was = s; return; }
    const x = xOf(s), w = paper.clientWidth, seen = x - paper.scrollLeft, third = pinned() + (w - pinned()) * 0.3;
    if (!on) { if (was >= 0 && (seen < pinned() || seen > w * 0.9)) { paper.scrollLeft = x - third; look(3); } was = s; return; }
    was = s; const far = x - third - at();
    if (calm.matches) { if (seen < pinned() || seen > w * 0.88) { to(x - pinned() - 14 * scale()); look(3); } return; }
    if (Math.abs(far) > w) { to(x - third); look(3); } else to(at() + far * (1 - Math.exp(-dt / 240)));
  };
  // (a page scrolls by whole pixels: the rest is kept, so that a slow line does not stop and start)
  let rest = 0; const at = () => (Math.abs(rest - paper.scrollLeft) < 1.5 ? rest : paper.scrollLeft), to = v => { rest = clamp(v, 0, Math.max(0, paper.scrollWidth - paper.clientWidth)); paper.scrollLeft = rest; };
  /** a bar's line, a little before its first note */
  const edge = s => { const c = chunkOf(s); return !c ? 0 : s === c.start ? c.x : xOf(s) - pinned() - 13 * c.scale; };
  const watch = new ResizeObserver(() => paint()); open(); paint(); if (U.k) go(clamp(U.k, 0, S().sections.length - 1)); watch.observe(paper); raf = requestAnimationFrame(tick);
  return { paint, close: () => { cancelAnimationFrame(raf); clearTimeout(busy); watch.disconnect(); for (const stop of hands) stop(); }, keys: ev => {
    if (ev.target.closest && ev.target.closest('textarea, select, input') || ev.metaKey || ev.ctrlKey) return false; const o = chosen(); if (!o || !paper.contains(document.activeElement)) return false; const oct = S().tracks[o.t].mode === 3 ? 0 : 12;
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { const d = ev.key === 'ArrowUp' ? 1 : -1; ev.preventDefault(); move(0, ev.shiftKey && oct ? d * oct : step(d)); tell(); return true; }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); move(ev.key === 'ArrowLeft' ? -1 : 1, 0); tell(); return true; }
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); aim(o); run('sel.remove'); g.paint(); return true; }
    if (ev.key === 'Tab') { const l = { notes: listOf(o.t) }, i = l.notes.length ? l.notes.findIndex(n => n.i === o.i && n.s === st.at.off) : -1, n = l && l.notes[i + (ev.shiftKey ? -1 : 1)]; if (i < 0 || !n) return false; ev.preventDefault(); take(n); return true; }
    return false; } };
};
})();
