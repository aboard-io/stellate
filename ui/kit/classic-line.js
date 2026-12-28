// A LINE OF STEPS ON A CLASSIC'S PANEL (docs/CLASSICS.md): the track's own pattern as one note at a time. There is no other
// sequencer: what is set here is notes, in the piano roll a moment later, and the other way round.
//
//   L.read(pattern)              [{t: 'note' | 'hold' | 'rest', n, a, g, was}], a step each
//   L.write(steps, notes)        the notes of STEPS; what is not one of them (a chord's other notes) stays as it was
//   L.flow(steps, i, t, spare)   step I made a note, a hold or a rest and the pitches after it moved along, as on a machine
//                                that keeps its pitches in one list and its times in another. {steps, spare}
//   L.roll(steps, what, by)      its 'pitch' or its 'time' moved round by BY steps, the other left where it is
//   L.lane(o), L.bind(el, o)     sixteen of them drawn, and their hands
// A note is held 58 hundredths of its step; one that is slid from, until the next begins.
(function (root) {
'use strict';
const GATE = 0.58, clone = x => JSON.parse(JSON.stringify(x)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], nameOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);

function read(p) {
  const out = Array.from({ length: p.len }, () => ({ t: 'rest', n: 0, a: 0, g: 0, was: null }));
  for (const q of [...p.notes].sort((a, b) => a.s - b.s || a.n - b.n)) { if (q.s >= p.len) continue; out[q.s] = { t: 'note', n: q.n, a: q.a ? 1 : 0, g: q.g ? 1 : 0, was: q }; }
  let end = 0; for (let i = 0; i < p.len; ++i) { const s = out[i]; if (s.t === 'note') end = i + s.was.l; else if (i < end - 0.01) s.t = 'hold'; }
  out.forEach((s, i) => { if (s.t === 'note') { const k = Math.max(1, Math.round(s.was.l)), q = out[(i + k) % p.len]; s.tied = Math.abs(s.was.l - k) < 0.01 && q.t === 'note' && !!q.g; } });
  return out;
}
function write(steps, notes, note = o => o) {
  // (one note of a step is the line's, the one read() takes; others under it stay while the step is a note)
  const line = new Map(); for (const q of [...(notes || [])].sort((a, b) => a.s - b.s || a.n - b.n)) line.set(q.s, q);
  const out = (notes || []).filter(q => q.s >= steps.length || (line.get(q.s) !== q && steps[q.s].t === 'note'));
  steps.forEach((s, i) => {
    if (s.t !== 'note') return; let k = 1; while (i + k < steps.length && steps[i + k].t === 'hold') ++k;
    const next = steps[(i + k) % steps.length], slid = next.t === 'note' && next.g && steps.length > 1, was = s.was;
    const l = slid ? k : was && k === 1 && was.l <= 1 && !s.tied ? was.l : k - 1 + GATE;
    out.push(Object.assign(was ? clone(was) : note({ s: i, n: s.n, l, v: 96 }), { s: i, n: s.n, l, a: s.a ? 1 : 0, g: s.g ? 1 : 0 }));
  });
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}
const pitchOf = s => ({ tied: s.tied, n: s.n, a: s.a, g: s.g, was: s.was });
/** PITCHES put in turn on the steps that are notes; what is left over */
function pour(steps, pitches) {
  const list = pitches.slice(), all = list.length ? list : [{ n: 36, a: 0, g: 0, was: null }]; let k = 0;
  const out = steps.map(s => { if (s.t !== 'note') return { t: s.t, n: 0, a: 0, g: 0, was: null }; const p = all[k % all.length]; ++k; return { t: 'note', ...p, was: k > all.length ? null : p.was }; });
  return { steps: out, spare: all.slice(k) };
}
function flow(steps, i, t, spare = []) {
  const pitches = steps.filter(s => s.t === 'note').map(pitchOf).concat(spare); return pour(steps.map((s, k) => (k === i ? { ...s, t } : s)), pitches);
}
function roll(steps, what, by) {
  const n = steps.length, at = (list, i) => list[((i - by) % list.length + list.length) % list.length];
  if (what === 'time') return pour(steps.map((_, i) => at(steps, i)), steps.filter(s => s.t === 'note').map(pitchOf)).steps;
  const p = steps.filter(s => s.t === 'note').map(pitchOf); return n && p.length ? pour(steps, p.map((_, i) => at(p, i))).steps : steps;
}
/** a step set by itself, the others left as they are */
function set(steps, i, change) {
  return steps.map((s, k) => { if (k !== i) return s; const q = { ...s, ...change }; if (q.t === 'note' && s.t !== 'note') { let n = change.n; for (let j = 1; n == null && j <= steps.length; ++j) { const b = steps[(i - j + steps.length) % steps.length]; if (b.t === 'note') n = b.n; } q.n = n == null ? 36 : n; } else if (q.t !== 'note') Object.assign(q, { n: 0, a: 0, g: 0, was: null }); return q; });
}

// ======================================================================= the lane
const PT = () => root.S88Parts, HW = () => root.S88HwControls, M = () => root.S88, T = () => root.S88Type;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), px = v => String(Math.round(v * 100) / 100);
const PER = 16;
/** a command on the pattern shown here */
const exec = (t, id, args, how) => root.S88C.exec(id, args, { ...how, at: { track: t, pattern: pattern(t).p } });
/** what is set on a panel and is no part of the song: the page of a long pattern, FLOW, writing from the keys */
const state = { page: 0, flow: false, write: false, at: 0, spare: [], wrote: null, held: [], seen: null, drawn: '' };
const pattern = t => { const tr = M().song.tracks[t], p = clamp(tr.cur || 0, 0, tr.patterns.length - 1); return { p, tr, pat: tr.patterns[p] }; };
const button = (o) => { const x = o.x, y = o.y; return `<button type="button" class="cl-btn${o.on ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}" ${o.attr}${o.press == null ? '' : ` aria-pressed="${!!o.press}"`} aria-label="${esc(o.name)}" title="${esc(o.tip || o.name)}"${o.off ? ' disabled' : ''} style="left:${px(x)}px;top:${px(y)}px;--cap:${o.cap};--pt-at:${PT().ink('cl-button', o.cap)}"></button>`; };
const word = (t, x, y, o = {}) => PT().print(t, { x, y, size: o.size || 4.6, track: 0.2, anchor: o.anchor || 'middle', ...o });

/** o: {track, x, y, w, low (the lowest note), octaves, col, h (a slot's), caps: {note, accent, off, on}, side} */
function lane(o) {
  if (o.pegs) return root.S88ClassicPegs.lane(o);
  const { tr, p, pat } = pattern(o.track), steps = read(pat), pages = Math.ceil(pat.len / PER); state.page = clamp(state.page, 0, pages - 1);
  const from = state.page * PER, col = o.col, h = o.h, hi = o.low + 12 * o.octaves, yS = 15, yA = yS + h + 11, yG = yA + 27, yT = yG + 27, yB = yT + 34, ink = [], out = [];
  for (let c = 0; c < PER; ++c) {
    const i = from + c, s = steps[i], x = c * col, mid = x + col / 2; if (!s) continue;
    const beat = c % 4 === 0; if (beat && c) ink.push(`<path class="cl-beat" d="M${px(x)},${yS - 6}V${yA + 22}"/>`);
    out.push(`<i class="pt-lamp cl-run" data-cl-lamp="${i}" style="left:${px(mid - 5)}px;top:-1px;${PT().lamp('#ff2a1a')}" aria-hidden="true"></i>`);
    out.push(HW().renderSliderHtml({ part: true, label: s.t === 'note' ? nameOf(s.n) : s.t === 'hold' ? '-' : '', name: `Step ${i + 1} pitch`, min: o.low, max: hi, step: 1, value: s.t === 'note' ? clamp(s.n, o.low, hi) : s.t === 'hold' ? before(steps, i, o.low) : o.low, def: o.low, valueText: s.t === 'note' ? nameOf(s.n) : s.t, marks: o.octaves, cap: s.t !== 'note' ? o.caps.rest : s.a ? o.caps.accent : o.caps.note, w: col, h, at: [x, yS], attrs: { 'data-cl-pitch': i }, cls: 'cl-pitch is-' + s.t }));
    const next = steps[(i + 1) % steps.length];
    out.push(button({ x: mid - 12, y: yA, attr: `data-cl-a="${i}"`, press: s.a, on: s.a, off: s.t !== 'note', cap: s.a ? o.caps.accent : o.caps.off, name: `Step ${i + 1} accent` }));
    out.push(button({ x: x + col - 12, y: yG, attr: `data-cl-g="${(i + 1) % steps.length}"`, press: next.g, on: next.g, off: next.t !== 'note' || s.t === 'rest', cap: next.g ? o.caps.on : o.caps.off, name: `Slide from step ${i + 1} into ${(i + 1) % steps.length + 1}` }));
    out.push(button({ x: mid - 12, y: yT, attr: `data-cl-t="${i}"`, cls: 'is-' + s.t, on: s.t === 'note', cap: s.t === 'note' ? o.caps.note : o.caps.off, name: `Step ${i + 1} time: ${s.t}`, tip: S88L10n.t('ui-classic-line-step-value-t-press-for-a-tip', { value: String(i + 1), t: String(s.t), value2: String(after(steps, i)) }) }));
    ink.push(`<path class="cl-mark" d="${s.t === 'note' ? `M${px(mid)},${yT + 9}V${yT + 15}` : s.t === 'hold' ? `M${px(mid - 3)},${yT + 12}H${px(mid + 3)}` : `M${px(mid)},${yT + 12}V${yT + 12.1}`}"/>`);
    ink.push(word(String(i + 1), mid, yT + 31, { size: 4.2 }));
  }
  for (const [t, y] of [['PITCH', yS + h / 2], ['ACCENT', yA + 14], ['SLIDE', yG + 14], ['TIME', yT + 14]]) ink.push(word(t, -9, y, { anchor: 'end', size: 4.8 }));
  row({ o, tr, p, pat, from, pages, yB, ink, out });
  state.drawn = JSON.stringify([p, tr.patterns.length, pat.len, pat.name]);
  return `<div class="cl-lane" style="left:${o.x}px;top:${o.y}px;width:${PER * col}px;height:${yB + 26}px" role="group" aria-label="The pattern's steps"><svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg>${out.join('')}</div>`;
}
/** the row of buttons that goes with the steps: which pattern, moving it, WRITE, CLEAR, how long */
function row({ o, tr, p, pat, from, pages, yB, ink, out }) {
  let x = 0; const small = (attr, label, name, more = {}) => {
    const way = /([-+]|left|right|up|down)"$/.exec(attr); if (way) ink.push(`<path class="cl-way" d="${/-|left/.test(way[1]) ? `M${px(x + 13.8)},${yB + 8.6}l-3.6,3.4l3.6,3.4` : way[1] === 'up' ? `M${px(x + 8.6)},${yB + 13.8}l3.4,-3.6l3.4,3.6` : way[1] === 'down' ? `M${px(x + 8.6)},${yB + 10.2}l3.4,3.6l3.4,-3.6` : `M${px(x + 10.2)},${yB + 8.6}l3.6,3.4l-3.6,3.4`}"/>`); if (/new/.test(attr)) ink.push(`<path class="cl-way" d="M${px(x + 12)},${yB + 8.4}v7.2m-3.6,-3.6h7.2"/>`);
    const w = T().draw(label, { size: 4.8, track: 0.2 }).w; out.push(button({ x, y: yB, attr, name, cap: more.press ? o.caps.on : o.caps.off, ...more })); ink.push(word(label, x + 26, yB + 14, { anchor: 'start', size: 4.8 })); x += 26 + w + 13; };
  small('data-cl-do="pat-"', '', S88L10n.t('ui-classic-line-the-pattern-before-notice'), { off: p < 1 }); x -= 13; ink.push(word(tr.patterns.length > 1 ? `${pat.name} ${p + 1}/${tr.patterns.length}` : pat.name, x + 21, yB + 14, { size: 5.4 })); x += 42;
  small(p < tr.patterns.length - 1 ? 'data-cl-do="pat+"' : 'data-cl-do="new"', '', p < tr.patterns.length - 1 ? S88L10n.t('ui-classic-line-the-next-pattern-notice') : 'A new pattern'); x += 4;
  if (o.pegs) {
    small('data-cl-do="left"', '', S88L10n.t('ui-classic-line-every-peg-a-semitone-down-notice')); x -= 14; small('data-cl-do="right"', '', S88L10n.t('ui-classic-line-every-peg-a-semitone-up-notice')); x -= 14; small('data-cl-do="up"', '', S88L10n.t('ui-classic-line-every-peg-a-step-earlier-notice')); x -= 14; small('data-cl-do="down"', S88L10n.t('ui-classic-line-pegs-label'), S88L10n.t('ui-classic-line-every-peg-a-step-later-notice'));
    small('data-cl-do="oct-"', '', S88L10n.t('ui-classic-line-the-bars-an-octave-lower-notice'), { off: o.lowest <= 12 }); x -= 14; small('data-cl-do="oct+"', S88L10n.t('ui-classic-line-octave-label'), S88L10n.t('ui-classic-line-the-bars-an-octave-higher-notice'), { off: o.lowest >= 60 });
  } else {
  small('data-cl-do="flow"', S88L10n.t('ui-classic-line-flow-label'), 'Flow', { press: state.flow, tip: S88L10n.t('ui-classic-line-the-pitches-are-one-list-and-tip') });
  small('data-cl-do="pitch-"', '', S88L10n.t('ui-classic-line-the-pitches-one-place-earlier-notice')); x -= 14; small('data-cl-do="pitch+"', S88L10n.t('ui-classic-line-pitch-label'), S88L10n.t('ui-classic-line-the-pitches-one-place-later-notice'));
  small('data-cl-do="time-"', '', S88L10n.t('ui-classic-line-the-times-one-step-earlier-notice')); x -= 14; small('data-cl-do="time+"', S88L10n.t('ui-classic-line-time-label'), S88L10n.t('ui-classic-line-the-times-one-step-later-notice'));
  }
  small('data-cl-do="write"', S88L10n.t('ui-classic-line-write-label'), 'Write', { press: state.write, tip: S88L10n.t('ui-classic-line-each-key-you-play-is-the-tip') });
  small('data-cl-do="clear"', S88L10n.t('ui-classic-line-clear-label'), S88L10n.t('ui-classic-line-clear-the-pattern-notice'));
  small('data-cl-do="len"', S88L10n.t('ui-classic-line-len-steps-label', { len: String(pat.len) }), pat.len + ' steps', { tip: S88L10n.t('ui-classic-line-press-for-the-next-of-8-tip') });
  if (pages > 1) small('data-cl-do="page"', `${from + 1}-${Math.min(pat.len, from + PER)}`, `Steps ${from + 1} to ${Math.min(pat.len, from + PER)}`, { tip: S88L10n.t('ui-classic-line-the-next-sixteen-tip') });
}
/** what a press of its TIME makes of a step (there is nothing to hold after a rest) */
const after = (steps, i) => (steps[i].t === 'rest' ? 'note' : steps[i].t === 'note' && i && steps[i - 1].t !== 'rest' ? 'hold' : 'rest');
const before = (steps, i, low) => { for (let j = i; j >= 0; --j) if (steps[j].t === 'note') return Math.max(low, steps[j].n); return low; };
const LENGTHS = [8, 12, 16, 24, 32, 48, 64];

/** its hands. EL holds the lane; O as it was drawn with, and AGAIN(html) to put the next one there */
function bind(el, o) {
  const box = el.querySelector('.cl-lane'); if (!box) return; const t = o.track;
  const put = (steps, label, merge) => { const { pat } = pattern(t), notes = write(steps, pat.notes, M().note); exec(t, 'notes.put', { notes }, { label, merge }); state.seen = pattern(t).pat; state.wrote = state.seen.notes; };
  const redraw = () => root.S88Type.at(box, again), again = () => { const keep = document.activeElement && box.contains(document.activeElement) ? [...document.activeElement.attributes].find(a => /^data-cl-/.test(a.name)) : null; const n = document.createElement('div'); n.innerHTML = lane(o); el.querySelector('.cl-lane').replaceWith(n.firstChild); bind(el, o); if (keep) { const b = el.querySelector(`[${keep.name}="${keep.value}"]`); if (b) b.focus({ preventScroll: true }); } };
  if (o.pegs) root.S88ClassicPegs.bind(box, o, { put, redraw });
  o.redraw = redraw; state.seen = pattern(t).pat;
  HW().bindControls(box, (el2, v, { done }) => {
    const i = Number(el2.dataset.clPitch), steps = read(pattern(t).pat), was = steps[i];
    if (was.t !== 'note' || was.n !== v) put(set(steps, i, { t: 'note', n: v }), S88L10n.t('ui-classic-line-pitch-value-label', { value: String((i + 1)) }), `line ${t} ${i}`);
    if (done) root.requestAnimationFrame(redraw); return nameOf(v);
  });
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, steps = read(pattern(t).pat);
    if (d.clA != null) put(set(steps, +d.clA, { a: steps[+d.clA].a ? 0 : 1 }), S88L10n.t('ui-classic-line-accent-label'));
    else if (d.clG != null) put(set(steps, +d.clG, { g: steps[+d.clG].g ? 0 : 1 }), S88L10n.t('ui-classic-line-slide-label'));
    else if (d.clT != null) timed(+d.clT, after(steps, +d.clT));
    else act(d.clDo); redraw();
  });
  box.addEventListener('keydown', ev => { // (on a step: its accent, slide, hold and rest without leaving it)
    const k = ev.target.closest('[data-cl-pitch]'); if (!k || ev.target !== k || ev.metaKey || ev.ctrlKey || ev.altKey) return; const i = +k.dataset.clPitch, steps = read(pattern(t).pat), s = steps[i];
    if (ev.key === 'a' && s.t === 'note') put(set(steps, i, { a: s.a ? 0 : 1 }), S88L10n.t('ui-classic-line-accent-label')); else if (ev.key === 's' && s.t === 'note') put(set(steps, i, { g: s.g ? 0 : 1 }), S88L10n.t('ui-classic-line-slide-label'));
    else if (ev.key === 'h') timed(i, 'hold'); else if (ev.key === 'Delete' || ev.key === 'Backspace') timed(i, 'rest'); else return;
    ev.preventDefault(); ev.stopImmediatePropagation(); redraw();
  }, true);
  function timed(i, to) {
    const { pat } = pattern(t), steps = read(pat); if (steps[i].t === to) return; if (pat.notes !== state.wrote) state.spare = [];
    if (!state.flow) { put(set(steps, i, { t: to }), S88L10n.t('ui-classic-line-time-label')); return; }
    const r = flow(steps, i, to, state.spare); state.spare = r.spare; put(r.steps, S88L10n.t('ui-classic-line-time-label'));
  }
  function act(what) {
    const { tr, p, pat } = pattern(t), steps = read(pat), go = i => { exec(t, 'pattern.launch', { i }); state.page = 0; };
    if (what === 'flow') state.flow = !state.flow; else if (what === 'write') { state.write = !state.write; state.at = 0; }
    else if (what === 'page') state.page = (state.page + 1) % Math.ceil(pat.len / PER);
    else if (/^(left|right)$/.test(what)) { const by = what === 'left' ? -1 : 1; if (steps.every(s => s.t !== 'note' || s.n + by >= 0 && s.n + by <= 127)) put(steps.map(s => (s.t === 'note' ? { ...s, n: s.n + by } : s)), S88L10n.t('ui-classic-line-pegs-label')); }
    else if (/^(up|down)$/.test(what)) { const n = steps.length, by = what === 'up' ? 1 : n - 1; put(steps.map((_, i) => steps[(i + by) % n]), S88L10n.t('ui-classic-line-pegs-label')); }
    else if (/^oct/.test(what)) root.S88ClassicPegs.shift(t, o, what === 'oct+' ? 12 : -12);
    else if (what === 'pat-') go(p - 1); else if (what === 'pat+') go(p + 1);
    else if (what === 'new') { const n = tr.patterns.length; if (exec(t, 'pattern.new', {}) !== false) go(n); }
    else if (what === 'len') exec(t, 'pattern.len', { value: LENGTHS.find(n => n > pat.len) || LENGTHS[0] });
    else if (what === 'clear') put(steps.map(s => ({ ...s, t: 'rest', was: null })), S88L10n.t('ui-classic-line-clear-label'));
    else { const [, k, way] = /^(pitch|time)([+-])$/.exec(what) || []; if (k) put(roll(steps, k, way === '+' ? 1 : -1), k.toUpperCase()); }
  }
  /** a key played while WRITE is on: FLOW walks the steps that are notes, and otherwise every step in turn */
  o.key = n => {
    const steps = read(pattern(t).pat), at = state.at % steps.length, i = state.flow ? steps.findIndex((s, k) => k >= at && s.t === 'note') : at, j = i < 0 ? steps.findIndex(s => s.t === 'note') : i; if (j < 0) return;
    put(set(steps, j, { t: 'note', n }), S88L10n.t('ui-classic-line-write-label')); state.at = j + 1; state.page = Math.floor(j / PER); redraw();
  };
}
const playing = () => !!(M().status && M().status.transport && M().status.transport.playing);
/** once a frame while the panel is shown: the step that plays, the pattern if it has changed, the keys while WRITE is on */
function tick(el, o) {
  const t = o.track; if (!M().song.tracks[t]) return; const { pat } = pattern(t), on = playing() && M().playSteps ? M().playSteps[t] : -1;
  if (pat !== state.seen && !el.querySelector('.cl-lane .is-dragging, .cl-lane .hw-entry')) { state.seen = pat; o.redraw(); }
  const step = on >= 0 ? Math.floor(on) % pat.len : state.write ? state.at % pat.len : -1; if (playing() && Math.floor(step / PER) !== state.page && pat.len > PER && step >= 0 && !el.querySelector('.is-dragging') && !box(el)) { state.page = Math.floor(step / PER); o.redraw(); }
  if (o.lit !== step || o.box !== el.querySelector('.cl-lane')) { o.lit = step; o.box = el.querySelector('.cl-lane'); el.querySelectorAll('[data-cl-lamp]').forEach(l => { const y = Number(l.dataset.clLamp) === step; l.classList.toggle('is-lit', y); l.style.setProperty('--v', y ? 1 : 0); }); }
  const held = (M().status && M().status.heldNotes && M().status.heldNotes[t]) || []; if (state.write && !playing()) for (const n of held) if (!state.held.includes(n)) o.key(n); state.held = [...held];
}
const box = el => el.querySelector('.cl-lane').contains(document.activeElement); // (a page is not turned under a hand)
root.S88ClassicLine = { read, write, flow, roll, set, lane, bind, tick, state, nameOf, button, word, row, pattern, playing, PER };
})(typeof window !== 'undefined' ? window : globalThis);
