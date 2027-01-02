// THE PEG BOARD (docs/CLASSICS.md): a keyboard and a sequencer that are one thing. Every key is the foot of a long wooden
// bar, and every bar has a hole for each step, the first at the top. A peg in a hole is that key at that time. The light
// comes down the board as the pattern plays, and a bar whose peg it meets goes down as if pressed.
//
//   a hole pressed          a peg, and pulled down the bar before it is let go, held for as many steps
//   a peg                   dragged across: another key; down or up: longer or shorter; pressed and let go: taken out
//   the two buttons a step has at its end: its accent (a taller peg), and a slide into the next (a cord from peg to peg)
//
// What is on it is the track's pattern, one note at a time, read and written by ui/kit/classic-line.js.
(function (root) {
'use strict';
const LN = () => root.S88ClassicLine, PT = () => root.S88Parts, M = () => root.S88, BLACK = [1, 3, 6, 8, 10], lows = {};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), px = v => String(Math.round(v * 100) / 100), BARS = 49, TOP = 36, FOOT = 84;
/** the lowest bar: where it was put, or the octave the pattern's notes are in */
function lowest(o, pat) {
  if (lows[o.track] != null) return lows[o.track]; const ns = pat.notes.map(q => q.n); if (!ns.length) return o.low;
  const lo = Math.min(...ns), hi = Math.max(...ns); let at = o.low; while (at > 12 && lo < at) at -= 12; while (at < 60 && hi > at + BARS - 1) at += 12; return at;
}
const shift = (track, o, by) => { lows[track] = clamp(lowest(o, LN().pattern(track).pat) + by, 12, 60); };
const middle = (o, low, i, n) => [(clamp(n, low, low + BARS - 1) - low + 0.5) * o.col, (i + 0.5) * o.row];

/** the pegs, their rods and their cords, over the holes */
function pegs(o, steps, from, low) {
  const { PER, nameOf, state } = LN(); let ink = '', cords = '', out = '', last = o.low + 12;
  for (let r = 0; r < PER; ++r) {
    const i = from + r, s = steps[i]; if (!s) continue; const note = s.t === 'note'; if (note) last = s.n;
    const [x, y] = middle(o, low, r, note ? s.n : last), cap = s.a ? o.caps.accent : o.caps.note, away = note && (s.n < low || s.n >= low + BARS);
    if (note) {
      let k = 1; while (r + k < PER && steps[i + k] && steps[i + k].t === 'hold') ++k; if (k > 1) { const d = `M${px(x)},${px(y)}V${px(y + (k - 1) * o.row + 3)}`; ink += `<path class="cl-rod" d="${d}"/><path class="cl-rod-top" d="${d}"/>`; }
      const next = steps[i + k]; if (next && next.t === 'note' && next.g && r + k < PER) { const [x1, y1] = middle(o, low, r + k, next.n), y0 = y + (k - 1) * o.row, d = `M${px(x)},${px(y0)}C${px(x)},${px((y0 + y1) / 2 + 4)} ${px(x1)},${px((y0 + y1) / 2 + 4)} ${px(x1)},${px(y1)}`; cords += `<path class="cl-cord" d="${d}"/><path class="cl-cord-top" d="${d}"/>`; }
    }
    out += `<div class="cl-peg is-${s.t}${s.a && note ? ' is-tall' : ''}${away ? ' is-out' : ''}" data-cl-pitch="${i}" role="slider" tabindex="${i === (state.at || 0) || r === 0 ? 0 : -1}" aria-label="Step ${i + 1} pitch" aria-valuemin="0" aria-valuemax="127" aria-valuenow="${note ? s.n : last}" aria-valuetext="${note ? nameOf(s.n) : s.t}" style="left:${px(x - 21)}px;top:${px(y - 21)}px;--cap:${cap};--pt-at:${PT().ink('cl-peg', cap)}"></div>`;
  }
  return `<svg aria-hidden="true">${ink}${cords}</svg>${out}`;
}

/** o: {track, pegs: true, x, y, col, row, low, caps: {note, accent, off, on}, light, dark: the bars' woods} */
function lane(o) {
  const { state, PER, button, word, row, pattern, read, nameOf } = LN(), { tr, p, pat } = pattern(o.track), steps = read(pat), pages = Math.ceil(pat.len / PER); state.page = clamp(state.page, 0, pages - 1);
  const from = state.page * PER, low = lowest(o, pat), w = BARS * o.col, h = PER * o.row, ink = [], out = []; o.lowest = low;
  let bars = '', feet = '';
  for (let k = 0; k < BARS; ++k) {
    const n = low + k, dark = BLACK.includes(n % 12), cap = dark ? o.dark : o.light;
    bars += `<div class="cl-bar ${PT().metal('wood')}" style="left:${px(k * o.col + 0.5)}px;width:${px(o.col - 1)}px;height:${px(h + 6)}px;${PT().plate(cap, n * 3, 'wood')}"></div>`;
    feet += `<button type="button" class="cl-foot" data-rk-key="${n}" tabindex="${k ? -1 : 0}" aria-label="${nameOf(n)}" style="left:${px(k * o.col)}px;width:${px(o.col)}px;--cap:${dark ? o.darkFoot : o.lightFoot};--pt-at:${PT().ink('cl-bar', dark ? o.darkFoot : o.lightFoot)}"></button>`;
    if (n % 12 === 0) ink.push(`<g style="--pt-ink:#4a2b14">${word(nameOf(n), (k + 0.5) * o.col, TOP + h + FOOT - 12, { size: 4.6 })}</g>`);
  }
  for (let r = 0; r < PER; ++r) {
    const i = from + r, s = steps[i], y = TOP + (r + 0.5) * o.row; if (!s) continue; const next = steps[(i + 1) % steps.length];
    ink.push(word(String(i + 1), -23, y + 1.9, { anchor: 'end', size: r % 4 ? 4 : 5.2 }));
    out.push(`<i class="pt-lamp cl-run" data-cl-lamp="${i}" style="left:-18px;top:${px(y - 5)}px;${PT().lamp('#ff8a1a')}" aria-hidden="true"></i><i class="cl-sweep" data-cl-lamp="${i}" style="left:0;top:${px(y - o.row / 2)}px;width:${w}px;height:${o.row}px" aria-hidden="true"></i>`);
    out.push(button({ x: w + 8, y: y - 9, cls: 'cl-dot', attr: `data-cl-a="${i}"`, press: s.a, on: s.a, off: s.t !== 'note', cap: s.a ? o.caps.accent : o.caps.off, name: `Step ${i + 1} accent` }));
    out.push(button({ x: w + 36, y: y, cls: 'cl-dot', attr: `data-cl-g="${(i + 1) % steps.length}"`, press: next.g, on: next.g, off: next.t !== 'note' || s.t === 'rest', cap: next.g ? o.caps.on : o.caps.off, name: `Slide from step ${i + 1} into ${(i + 1) % steps.length + 1}` }));
  }
  ink.push(word('ACCENT', w + 20, TOP + h + 34, { size: 4.6, turn: -90 }), word('SLIDE', w + 48, TOP + h + 34, { size: 4.6, turn: -90 }));
  row({ o, tr, p, pat, from, pages, yB: 0, ink, out });
  const lines = [4, 8, 12].map(r => `<path class="cl-bars-line" d="M0,${r * o.row}H${w}"/>`).join('');
  return `<div class="cl-lane cl-board" style="left:${o.x}px;top:${o.y}px;width:${w}px;height:${TOP + h + FOOT}px" role="group" aria-label="The peg board">`
    + `<div style="position:absolute;left:0;top:${TOP}px;width:${w}px;height:${h}px">${bars}<div class="cl-holes" data-cl-holes style="left:0;top:0;width:${w}px;height:${h}px;--col:${o.col}px;--row:${o.row}px"></div><svg class="pt-ink" aria-hidden="true">${lines}</svg></div>`
    + `<div class="cl-keys cl-feet" role="group" aria-label="Keys" style="left:0;top:${TOP + h}px;width:${w}px">${feet}</div>${out.join('')}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg>`
    + `<div class="cl-pegs" style="left:0;top:${TOP}px;width:${w}px;height:${h}px">${pegs(o, steps, from, low)}</div></div>`;
}

/** STEPS with a peg at I, on key N, held for K of them; what stood on those goes. LONG: how long the peg was that was there */
function peg(steps, i, n, k, long = 1) {
  const out = steps.map(s => ({ ...s })), was = steps[i].t === 'note' ? steps[i] : { a: 0, g: 0, was: null };
  for (let j = i + 1; j < steps.length && j < i + long; ++j) out[j] = { t: 'rest', n: 0, a: 0, g: 0, was: null };
  out[i] = { ...was, t: 'note', n }; for (let j = i + 1; j < Math.min(steps.length, i + k); ++j) out[j] = { t: 'hold', n: 0, a: 0, g: 0, was: null };
  for (let j = i + k; j < steps.length && out[j].t === 'hold'; ++j) out[j] = { t: 'rest', n: 0, a: 0, g: 0, was: null }; // (a hold with nothing before it)
  return out;
}
const long = (steps, i) => { let k = 1; while (steps[i + k] && steps[i + k].t === 'hold') ++k; return k; };
let heard = null; const key = (t, n, on) => root.S88C.exec('keys.hear', { t, notes: [n], vel: 96, on });
/** the key under a peg, heard while the peg is in the hand; not over a pattern that plays, nor while the keys are writing */
function sound(track, n) {
  if (heard && heard.n === n) return; if (heard) key(heard.track, heard.n, false); heard = null; if (n == null || LN().playing() || LN().state.write) return; if (key(track, n, true) !== false) heard = { track, n };
}
function bind(box, o, { put, redraw }) {
  const { pattern, read, state, PER } = LN(), holes = box.querySelector('[data-cl-holes]'), layer = box.querySelector('.cl-pegs'), low = o.lowest; let grips = 0;
  const now = () => read(pattern(o.track).pat), show = steps => root.S88Type.at(box, () => { layer.innerHTML = pegs(o, steps, state.page * PER, low); });
  const cell = ev => { const r = holes.getBoundingClientRect(), k = r.width / (BARS * o.col); return { n: low + clamp(Math.floor((ev.clientX - r.left) / k / o.col), 0, BARS - 1), r: Math.floor((ev.clientY - r.top) / k / o.row) }; };
  holes.addEventListener('pointerdown', ev => {
    if (ev.button) return; const from = state.page * PER, at = cell(ev), i = from + clamp(at.r, 0, PER - 1), first = now(); if (!first[i]) return; ev.preventDefault(); ev.stopPropagation();
    const s = first[i], grabbed = s.t === 'note' && Math.abs(s.n - at.n) < 1, len = grabbed ? long(first, i) : 1, merge = `pegs ${o.track} ${++grips} ${i}`; let moved = false, last = grabbed ? '' : at.n + ' 1'; layer.classList.add('is-dragging');
    if (!grabbed) { const next = peg(first, i, at.n, 1, s.t === 'note' ? long(first, i) : 1); put(next, 'PEG', merge); show(now()); } sound(o.track, at.n);
    const move = e => { if (e.pointerId !== ev.pointerId) return; const c = cell(e), k = clamp(len + c.r - at.r, 1, Math.min(PER - at.r, first.length - i)), key = c.n + ' ' + k; if (key === last || !moved && c.n === at.n && c.r === at.r) return; moved = true; last = key; put(peg(first, i, c.n, k, s.t === 'note' ? long(first, i) : 1), 'PEG', merge); show(now()); sound(o.track, c.n); };
    const up = e => { if (e.pointerId !== ev.pointerId) return; for (const [t, fn] of ends) document.removeEventListener(t, fn); layer.classList.remove('is-dragging'); sound(o.track, null); if (grabbed && !moved && e.type === 'pointerup') out(i); redraw(); }, ends = [['pointermove', move], ['pointerup', up], ['pointercancel', up]];
    for (const [t, fn] of ends) document.addEventListener(t, fn);
  });
  /** a peg taken out, and what it held */
  const out = i => { const steps = now(), k = long(steps, i); put(steps.map((s, j) => (j >= i && j < i + k ? { t: 'rest', n: 0, a: 0, g: 0, was: null } : s)), 'PEG OUT'); };
  layer.addEventListener('keydown', ev => {
    const el = ev.target.closest('[data-cl-pitch]'); if (!el || ev.metaKey || ev.ctrlKey || ev.altKey) return; const i = +el.dataset.clPitch, steps = now(), s = steps[i], n = +el.getAttribute('aria-valuenow'), across = { ArrowRight: 1, ArrowLeft: -1, PageUp: 12, PageDown: -12 }[ev.key], down = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    const to = k => { const q = box.querySelector(`[data-cl-pitch="${k}"]`); if (q) q.focus({ preventScroll: true }); };
    if (down) to(i + down); else if (across) { put(peg(steps, i, clamp(n + (s.t === 'note' ? across : 0), 0, 127), s.t === 'note' ? long(steps, i) : 1), 'PEG', `pegs ${o.track} key ${i}`); redraw(); }
    else if (ev.key === 'Enter' || ev.key === ' ') { if (s.t === 'note') out(i); else put(peg(steps, i, n, 1), 'PEG'); redraw(); } else return;
    ev.preventDefault(); ev.stopPropagation();
  });
}
root.S88ClassicPegs = { lane, bind, shift, peg, lows };
})(typeof window !== 'undefined' ? window : globalThis);
