// THE DAW PAGE'S ROWS over and under the sounds (ui/daw.js, docs/DAW.md): the chords, the transitions, the feel, the tempo, the
// video, and a sound's own changes over the song (automation). Each row is {id, h, head, row}: what stands at the left and what
// runs along the bars. Which are shown is kept in this browser. Also what plays the automation, and the drawer's Video.
// Defines window.S88DawRows: a function of the page's own helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, AU = window.S88Automation, P = window.S88Plain;
const { h, icon, knob, choice, slider, menu, closeMenu } = P, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song, KEY = 's88_daw_lanes_asked', GREY = '#4d5358';

window.S88DawRows = g => {
const { U, nice, color, tint, edit, act, say, secName, secStart, secBars, sceneAt, chordName, hearChord, bars, playing, paint, card, wideOf } = g;
// What the song has is seen: its chords, transitions, tempo changes, the feel that was drawn, its film. What it has not is in the menu
// Lanes, and stays once it is asked for. One that is put away comes back with another song, or the next time the page is opened, so that
// nothing of a song ever looks lost
const HAS = {
  chords: () => S().progs.length > 0,
  trans: () => S().sections.some(q => q.transition?.mode),
  feel: () => !!feel?.base && feel.made !== feel.was,
  tempo: () => (S().tempo || []).length > 0 || !!S().swell,
  video: () => !!S().film || !!S().optics?.raster?.on,
};
let asked = new Set(), away = { of: '', rows: new Set() };
try { asked = new Set(JSON.parse(localStorage.getItem(KEY))); } catch { /* (none kept) */ }
const put = () => { if (away.of !== songKey()) away = { of: songKey(), rows: new Set() }; return away.rows; };
const isOn = id => !put().has(id) && (asked.has(id) || HAS[id]());
let mv = null; const moves = () => mv || (mv = window.S88DawMoves({ ...g, X: api }));
function show(id, v = !isOn(id)) {
  if (v) { put().delete(id); asked.add(id); } else { asked.delete(id); if (HAS[id]()) put().add(id); }
  try { localStorage.setItem(KEY, JSON.stringify([...asked])); } catch { /* (not kept) */ }
  paint();
}
const ROWS = [['chords', () => msg('rows-chords')], ['trans', () => msg('rows-transitions')], ['feel', () => msg('rows-feel')], ['tempo', () => msg('rows-tempo')], ['video', () => msg('rows-video')]];
const name = (words, ...kids) => h('div', { class: 'rh' }, words && h('b', null, words), kids);
/** what puts a lane away, last in its head. A song's own lanes are hidden, and are in the menu Lanes; one of automation is taken out, and Undo
 *  brings it back */
const cross = (label, go, k) => h('button', { type: 'button', class: 'pl-b pl-q lane-x', 'data-k': k, 'aria-label': label, title: label, onclick: go }, icon('close', 13));
const hide = id => cross(msg('rows-hide-lane', { name: ROWS.find(q => q[0] === id)[1]() }), () => show(id, false), 'hide.' + id);

// ======================================================================= a line with points, along the bars
/** o: {w, h, color, label, points: [{bar, val}], level: where it lies while it has none, text(val), step, set(points, dragId), done(), min: the fewest points} */
function curve(o) {
  const n = bars(), el = h('div', { class: 'curve', style: { width: o.w + 'px', height: o.h + 'px', '--c': o.color } }), pic = h('span'), X = b => b / n * o.w, Y = v => 7 + (1 - clamp(v, 0, 1)) * (o.h - 14), step = o.step || (o.w / n < 18 ? 1 : 0.25);
  let pts = o.points.map(p => ({ ...p })).sort((a, b) => a.bar - b.bar), dots = []; el.append(pic);
  const line = () => { const a = pts.length ? pts : [{ bar: 0, val: o.level ?? 0.5 }]; let d = `M0 ${Y(a[0].val)}` + a.map((p, i) => (i && a[i - 1].to === 'HOLD' ? `L${X(p.bar).toFixed(1)} ${Y(a[i - 1].val).toFixed(1)}` : '') + `L${X(p.bar).toFixed(1)} ${Y(p.val).toFixed(1)}`).join('') + `L${o.w} ${Y(a[a.length - 1].val)}`;
    if (o.at && pts.length) { const m = Math.min(400, Math.ceil(o.w / 4)); d = 'M' + Array.from({ length: m + 1 }, (_, i) => `${(i / m * o.w).toFixed(1)} ${Y(o.at(pts, i / m * n)).toFixed(1)}`).join('L'); }
    pic.innerHTML = `<svg width="${o.w}" height="${o.h}" aria-hidden="true"><path d="${d}L${o.w} ${o.h}L0 ${o.h}Z" fill="${o.color}" opacity=".16"></path><path d="${d}" fill="none" stroke="${o.color}" stroke-width="2.500" stroke-linejoin="round" ${pts.length ? '' : 'stroke-dasharray="4 5" opacity=".6"'}></path></svg>`; };
  const where = i => { const p = pts[i], e = dots[i]; e.style.left = X(p.bar) + 'px'; e.style.top = Y(p.val) + 'px'; e.setAttribute('aria-label', msg('rows-bar', { label: o.label, bar: +(p.bar + 1).toFixed(2), value: o.text(p.val) })); };
  // two points at one bar are a step in the line (where o.steps): each goes up and down alone, and along with the other
  const pair = i => o.steps ? [i - 1, i + 1].find(q => pts[q]?.bar === pts[i].bar) ?? i : i;
  const put = (i, b, v, id) => {
    const p = pts[i], j = pair(i), from = pts[Math.min(i, j) - 1], to = pts[Math.max(i, j) + 1];
    // (no nearer to a neighbour than a step, but where it is nearer already it may stay)
    const lo = from ? Math.min(p.bar, from.bar + step) : 0, hi = to ? Math.max(p.bar, to.bar - step) : n;
    if (Math.abs(b - p.bar) >= step / 2) pts[j].bar = p.bar = clamp(Math.round(b / step) * step, lo, hi);
    p.val = o.past ? v : clamp(v, 0, 1); where(i); if (j !== i) where(j); line(); o.set(pts.map(q => ({ ...q })), id);
  };
  const drop = i => { if (pts.length <= (o.min || 0)) return; pts.splice(i, 1); o.set(pts.map(q => ({ ...q })), 'drop' + performance.now()); o.done(); };
  const hold = (ev, i) => {
    ev.preventDefault();
    ev.stopPropagation();
    const id = 'pt' + performance.now(), e = dots[i], r = el.getBoundingClientRect(), tip = h('span', { class: 'tip' });
    const x0 = ev.clientX, y0 = ev.clientY;
    let moved = false;
    const move = q => {
      if (!moved && Math.hypot(q.clientX - x0, q.clientY - y0) < 3) return;
      moved = true;
      const v = 1 - ((q.clientY - r.top) * o.h / r.height - 7) / (o.h - 14);
      put(i, (q.clientX - r.left) / r.width * n, o.past && (v < 0 || v > 1) ? o.past(v, o.h - 14) : v, id);
      tip.textContent = o.text(pts[i].val); low();
    };
    const low = () => tip.classList.toggle('under', !!o.past && Y(pts[i].val) < 22); // (a point at the top: its number under it, not behind the bars)
    const end = () => { tip.remove(); o.done(); };
    if (!window.S88Hold.start(ev, { move, end, cancel: end })) return;
    e.append(tip);
    tip.textContent = o.text(pts[i].val); low();
  };
  const dot = i => { const e = h('button', { type: 'button', class: 'dotp', 'data-k': o.label + i, title: msg('rows-drag-to-move-press-twice-to', { value: o.text(pts[i].val) }), onpointerdown: ev => { if (!ev.button) hold(ev, dots.indexOf(e)); }, ondblclick: ev => { ev.stopPropagation(); drop(dots.indexOf(e)); },
    onkeydown: ev => { const k = dots.indexOf(e), d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[ev.key]; if (d) { ev.preventDefault(); P.dragging = true; put(k, pts[k].bar + d[0], pts[k].val + d[1], 'keys' + o.label + k); P.dragging = false; } else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); drop(k); } }, onblur: () => {} }); return e; };
  const all = () => { dots.forEach(e => e.remove()); dots = []; pts.forEach((_, i) => { const e = dot(i); dots.push(e); el.append(e); where(i); }); line(); };
  el.addEventListener('pointerdown', ev => { if (ev.button || ev.target.closest('.dotp') || ev.pointerType === 'touch') return; add(ev); });
  el.addEventListener('click', ev => { if (ev.pointerType === 'touch' && !ev.target.closest('.dotp')) { add(ev); o.done(); } });
  const add = ev => { const r = el.getBoundingClientRect(), b = clamp(Math.round((ev.clientX - r.left) / r.width * n / step) * step, 0, n), v = clamp(1 - ((ev.clientY - r.top) * o.h / r.height - 7) / (o.h - 14), 0, 1); let i = pts.findIndex(p => Math.abs(p.bar - b) < step * 0.6); if (i < 0) { i = pts.findIndex(p => p.bar > b); if (i < 0) i = pts.length; pts.splice(i, 0, { bar: b, val: v }); } else pts[i].val = v; all(); o.set(pts.map(q => ({ ...q })), 'add' + performance.now()); if (ev.type === 'pointerdown') hold(ev, i); };
  // (where a bar and a value stand in it, for what looks from outside: a rehearsal's hand, tools/compose/song-desk.cjs)
  el.at = { point: (bar, val) => ({ x: X(bar), y: Y(val) }), points: () => pts.map(q => ({ ...q })) };
  all(); return el;
}

// ======================================================================= the chords and the transitions
const HUES = ['#3566bf', '#27855a', '#b8740a', '#7350bd', '#cf5522', '#1b7d90', '#b83e80'], DEG = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const F = window.S88ChordFlow(g);
/** every chord along the song: { k: its part, i: which of the part's chords, n: which along it (they may go round), c, at, long } in bars, and whether the part ends before it does (cut) */
function chordsAlong() {
  const s = S(), out = [];
  s.sections.forEach((q, k) => {
    const id = (sceneAt(k) || {}).prog, list = F.shown(s.progs.find(p => p.id === id) || s.progs[0]), len = secBars(q) * 4, from = secStart(k);
    if (!list.some(c => c.beats > 0)) return;
    const whole = list.reduce((a, c) => a + (c.beats || 4), 0), starts = F.starts(list);
    for (let n = 0; ; ++n) {
      const i = n % list.length, c = list[i], b = Math.floor(n / list.length) * whole + starts[i], long = Math.min(c.beats || 4, len - b);
      if (long < 1e-6) return;
      out.push({ k, i, n, c, at: from + b / 4, long: long / 4, cut: long < (c.beats || 4) - 1e-6 });
    }
  });
  return out;
}
const hueOf = c => HUES[Math.max(0, DEG.indexOf(window.S88Chords.numeral(c, S()).replace(/^[b#]+/, '').toUpperCase()))];
/** where on the song the chosen chord is, of a progression that goes round: { k, lap, mark }, until something else there is chosen */
let held = null;
/** What a chord is called, the longest first: all of it, without the note under it, and its root with a short sign */
function chordNames(c) {
  const tones = M.chordTones(c.q || 'MAJ') || [0, 4, 7], has = v => tones.includes(v), small = has(3) && !has(4), bare = { ...c, inv: 0, bass: undefined, voicing: undefined };
  const short = chordName({ ...bare, q: 'MAJ' }) + (small ? has(6) && !has(7) ? has(10) ? '\u00f8' : '\u00b0' : 'm' : has(4) && has(8) && !has(7) ? '+' : '');
  return [...new Set([chordName(c), chordName(bare), short])];
}
const NARROW = 14, REACH = 4.5, FONT = 12; // (px: the narrowest chord that is a thing of its own, how near to a line it is taken, and the size of a name)
/** THE CHORDS, each on its bars and as long as it lasts, at every size. One picture has their colours, with the lines of the bars through
 *  it that the tracks have, so a chord of a pixel costs nothing; those with room for a name are things of their own to a keyboard and a
 *  screen reader. The row itself hears the hand: near a line that line is taken, and else the chord. What it does: ui/chord-flow.js */
function chordRow(W, ppb) {
  const high = coarse() ? 45 : 36, row = h('div', { class: 'xrow chords', 'data-k': 'chords', role: 'group', 'aria-label': msg('rows-chords'), style: { width: W + 'px', height: high + 'px' } });
  const cv = h('canvas', { 'aria-hidden': 'true' }), names = h('div', { class: 'chd-names' }), mark = h('i', { class: 'chd-mark', hidden: true }), grips = [0, 1].map(e => h('i', { class: 'chd-grip', 'data-end': String(e), hidden: true }));
  // (takes a chord out: it is on the one under the pointer, or on the one that is chosen, wherever there is room for it beside the name)
  const gone = h('button', { type: 'button', class: 'chd-x', 'data-k': 'chd-x', tabindex: -1, hidden: true, onclick: e => { e.stopPropagation(); const x = all[+gone.dataset.n]; if (!x) return; const { k, i } = x; if (F.of(k).list.length > 1) hold(x); F.remove(k, i); F.tell(F.of(k)); paint(); } }, icon('close', 14));
  for (const kind of ['pointerdown', 'dblclick']) gone.addEventListener(kind, e => e.stopPropagation());
  const cross = x => {
    const touch = coarse(), wide = touch ? 44 : 20, edge = touch ? 26 : 7, w = x ? x.long * ppb : 0; gone.hidden = !x || w < wide + edge + (touch ? 34 : 24); if (gone.hidden) return;
    const label = msg('fxface-remove', { name: wordsOf(x.c)[0][0] }); gone.dataset.n = String(x.no); gone.title = label; gone.setAttribute('aria-label', label); gone.classList.toggle('on', x.on);
    gone.style.left = x.at * ppb + w - edge - wide + 'px'; gone.style.setProperty('--c', hueOf(x.c));
  };
  row.append(cv, names, mark, ...grips, gone);
  let all = [], view = null, over = null, lit = null, took = { far: false }, pressed = null;
  const words = new Map(); // (one of a progression that goes round has its names once)
  const wordsOf = c => { let l = words.get(c); if (!l) words.set(c, l = chordNames(c).map(q => [q, wideOf(q, FONT)])); return l; };
  const lap = x => Math.floor(x.n / F.of(x.k).list.length), hold = x => { held = { k: x.k, lap: lap(x), mark: U.mark }; };
  const editing = () => U.tab === 'chords' && !U.shut; let first = F.of(U.k), chosen = F.at(first);
  const isOn = x => x.k === U.k && x.i === chosen && (held && held.mark === U.mark && held.k === x.k ? lap(x) === held.lap : editing() && x.n < first.list.length);
  const paint1 = c => {
    for (const x of all) {
      const a = x.at * ppb, w = x.long * ppb, end = a + w;
      if (end < view.from || a > view.from + view.long) continue;
      const wide = w >= 6 ? w - 1 : w, hue = hueOf(x.c), r = w >= NARROW ? 3 : 0;
      c.beginPath(); c.roundRect(a, 2, wide, high - 5, r); c.save(); c.clip();
      c.fillStyle = '#fff'; c.fillRect(a, 0, wide, high);
      c.fillStyle = hue; c.globalAlpha = x.on ? 1 : 0.24; c.fillRect(a, 0, wide, high);
      // (its edge. Of many narrow ones, side by side, the edges would be all that is seen)
      c.globalAlpha = w < NARROW ? 0.3 : 1; c.fillRect(a, 0, Math.min(w < NARROW ? 1 : 3, wide), high);
      if (x.cut && w >= 6) { c.fillStyle = '#b3260a'; c.fillRect(end - 4, 0, 3, high); }
      c.restore();
    }
  };
  const draw = (from = view?.from ?? 0, long = view?.long ?? W) => {
    view = { from, long };
    const c = g.TR.paper(cv, from, long, ppb, high, false, paint1);
    c.fillStyle = 'rgba(28,30,33,.55)';
    for (let k = 1; k < S().sections.length; ++k) c.fillRect(Math.round(secStart(k) * ppb) - 1, 0, 1, high - 1);
    label();
  };
  /** those in sight with a name on them, and the one that the keyboard is at */
  const told = new Map(); // (the names that stand there, each with what it says: a zoom only moves those that say the same)
  const label = () => {
    const stop = all.find(x => x.on) || all.find(x => x.k === U.k && x.i === chosen) || all[0], seen = x => (x.at + x.long) * ppb > view.from && x.at * ppb < view.from + view.long;
    const at = names.contains(document.activeElement) ? document.activeElement.dataset.k : ''; // (the page goes along under the keyboard: it stays where it was)
    const now = all.filter(x => x === stop || x.long * ppb >= NARROW && seen(x)).map(x => {
      const w = x.long * ppb, name = wordsOf(x.c).find(([, wide]) => wide + 6 <= w)?.[0] || '', full = wordsOf(x.c)[0][0];
      const id = 'ch' + x.k + '.' + x.n, says = [name, full, secName(x.k), x.on, x === stop, x.no, x.at, x.long, hueOf(x.c)].join('|');
      if (told.get(id)?.says === says) return told.get(id).el;
      const el = h('button', { type: 'button', class: 'chd' + (x.on ? ' on' : ''), 'data-k': id, 'data-n': String(x.no),
        'aria-label': msg('rows-in', { name: full, part: secName(x.k) }), 'aria-pressed': String(x.on), tabindex: x === stop ? 0 : -1,
        style: { left: `calc(var(--bar) * ${x.at})`, width: `calc(var(--bar) * ${x.long})`, '--c': hueOf(x.c) } }, name);
      told.set(id, { says, el });
      return el;
    });
    P.fill(names, now);
    if (at) names.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true });
  };
  const lay = () => {
    all = chordsAlong(); first = F.of(U.k); chosen = F.at(first); all.forEach((x, no) => { x.no = no; x.on = isOn(x); });
    // (a finger has the two lines of the chord that is chosen to take hold of, each as wide as a finger and out of the chord's own way)
    const on = coarse() && all.find(x => x.on);
    grips.forEach((e, end) => {
      const line = on && (end ? on : all.find(x => x.k === on.k && x.n === on.n - 1)); e.hidden = !line; if (!line) return;
      const x = (line.at + line.long) * ppb, inside = Math.min(18, on.long * ppb / 4), left = clamp(end ? x - inside : x - 44 + inside, 0, W - 44);
      e.style.left = left + 'px'; e.style.setProperty('--at', x - left + 'px'); e.dataset.n = String(line.no);
    });
    cross(all.find(x => x.on));
  };
  const off = () => { over = null; lit?.remove(); lit = null; mark.hidden = true; cross(all.find(x => x.on)); };
  const redraw = () => { off(); lay(); if (view) draw(); };
  row.redraw = redraw;
  // ---- the hand
  const xOf = e => { const r = row.getBoundingClientRect(); return (e.clientX - r.left) / (r.width / W || 1); };
  /** what is under it: { x: the chord, line: the one that ends at the line it is near to } */
  const hit = e => {
    const own = e.target.closest?.('.chd'); if (own && !e.clientX && !e.clientY) return { x: all[+own.dataset.n], line: null, beat: null };
    const px = xOf(e), bar = px / ppb; let n = all.findIndex(q => bar < q.at + q.long); if (n < 0) n = all.length - 1;
    const x = all[n]; if (!x || px < x.at * ppb - 1 || px > (x.at + x.long) * ppb + REACH) return null; // (a part with no chords)
    const before = all[n - 1], end = (x.at + x.long) * ppb - px, start = px - x.at * ppb, near = Math.min(start, end) <= REACH && (end <= start || !before || before.k !== x.k ? end <= REACH ? x : null : before);
    return { x, line: near || null, beat: (bar - secStart(x.k)) * 4 };
  };
  const viewOf = x => ({
    wide: () => ppb / 4 * (row.getBoundingClientRect().width / W || 1), tell: true, keep: x.keep, along: () => row.closest('.surface')?.scrollLeft || 0,
    beat: px => (xOf({ clientX: px }) / ppb - secStart(x.k)) * 4 - lap(x) * F.of(x.k).total,
    redraw: () => document.querySelector('.xrow.chords')?.redraw?.(), stands: b => stands(b == null ? null : secStart(x.k) + b / 4),
  });
  /** a line through every track where the change will be, and the place in words */
  const guide = h('div', { class: 'guide chd-guide', 'aria-hidden': 'true', style: { '--under': high + 3 + 'px' } });
  const stands = bar => {
    if (bar == null) return guide.remove();
    guide.style.left = `calc(var(--bar) * ${bar})`; guide.dataset.said = placeSaid(bar); guide.style.top = row.offsetTop + 'px';
    if (!guide.parentNode) row.closest('.lane').append(guide);
  };
  const press = e => {
    if (e.button) return;
    const q = pressed = hit(e); if (!q) return;
    const { x, line } = q, grip = e.target.closest?.('.chd-grip'), of = grip ? all[+grip.dataset.n] : e.pointerType === 'touch' ? null : line;
    if (of) { e.preventDefault(); took = F.edge(e, of.k, of.i, viewOf(grip ? { ...of, keep: true } : of), lap(of)); } else took = F.body(e, x.k, x.i, viewOf(x));
  };
  // (a line of the chosen chord is the finger's at once. Anywhere else it may only be passing over, on its way along the song.
  // A handle that is held still is held, and no question: the menu is on the chord)
  for (const e of grips) { e.addEventListener('pointerdown', ev => { ev.stopPropagation(); press(ev); }); e.addEventListener('contextmenu', ev => { ev.preventDefault(); ev.stopPropagation(); }); }
  window.S88Hold.over(row, press);
  let asked = null;
  for (const kind of ['pointerdown', 'contextmenu']) row.addEventListener(kind, e => { asked = hit(e); }, true);
  const focus = (k, round, i) => requestAnimationFrame(() => requestAnimationFrame(() => { const e = document.querySelector(`[data-k="ch${k}.${round * F.of(k).list.length + i}"]`); e?.focus({ preventScroll: true }); e?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }));
  const choose = (x, quiet) => { hold(x); F.pick(x.k, x.i, quiet); };
  const open = x => { hold(x); openChord(x.k, x.i); };
  window.S88Hold.rests(row, () => { const q = asked; if (!q) return; const { x, beat } = q; choose(x, true); F.actions(names.querySelector(`[data-n="${x.no}"]`) || row, x.k, x.i, () => open(x), beat == null ? null : splitAt(x, beat)); });
  /** the place on the grid that is nearest to a beat of the part, inside the chord, as a beat of the progression */
  const splitAt = (x, beat) => { const from = (x.at - secStart(x.k)) * 4 + 0.25, to = from + x.long * 4 - 0.5; return to < from ? null : (F.near(x.k, beat, ppb / 4, {}, { from, to }) ?? window.S88Chords.beat((from + to) / 2)) - lap(x) * F.of(x.k).total; };
  row.addEventListener('click', e => {
    if (took.far || e.target.closest('.chd-grip') && !pressed) return;
    const q = hit(e);
    if (!q) { const bar = xOf(e) / ppb, k = S().sections.findLastIndex((_, j) => secStart(j) <= bar); if (k >= 0) { U.k = k; U.tab = 'chords'; U.shut = false; paint(); } return; }
    const { x, beat } = q, touch = coarse();
    // (twice: it is two of the same from there on. A finger chooses, and opens what is chosen, as it does with a clip)
    if (e.detail === 2 && !touch) { hold(x); F.split(x.k, x.i, splitAt(x, beat)); return; }
    if (touch && e.detail && !x.on) choose(x); else open(x);
    if (!touch) focus(x.k, lap(x), x.i);
  });
  row.addEventListener('keydown', e => {
    const own = e.target.closest('.chd'), x = own && all[+own.dataset.n]; if (!x) return;
    // (Left and Right go on into the next round and the next part)
    const to = !e.altKey && !e.shiftKey && !e.metaKey && !e.ctrlKey && all[x.no + ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || NaN)];
    if (to) { e.preventDefault(); e.stopPropagation(); choose(to); focus(to.k, lap(to), to.i); return; }
    const round = lap(x); F.keys(e, x.k, x.i, { enter: () => open(x), focus: i => { hold(x); focus(x.k, round, i); }, tell: true });
  });
  // ---- what the pointer is over: the chord, or the line, and what it is called
  row.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || P.dragging) return;
    const q = hit(e), id = q && q.x.no + (q.line ? 'e' + q.line.no : ''); if (!q || id === over) return;
    off(); over = id;
    const { x, line } = q; cross(x);
    const w = x.long * ppb, edge = line && w >= NARROW, turn = line ? null : F.turnOf(F.of(x.k), x.i), left = edge ? (line.at + line.long) * ppb - REACH : x.at * ppb;
    // (each is a thing of its own to the page's hint, which says the whole of a name)
    row.append(lit = h('i', { class: 'chd-lit' + (line ? ' line' : ''), title: edge ? msg('harmony-edge') : [wordsOf(x.c)[0][0], turn?.brief, x.cut && msg('chords-cut', { part: secName(x.k) })].filter(Boolean).join(', '),
      style: { left: left + 'px', width: (edge ? REACH * 2 : Math.max(1, w - 1)) + 'px' } }));
    mark.hidden = !line; if (line) mark.style.left = (line.at + line.long) * ppb + 'px';
    row.style.cursor = line ? 'ew-resize' : '';
  });
  row.addEventListener('pointerleave', () => { if (!P.dragging) off(); });
  lay();
  /** as wide as the song is now. What is drawn on it is drawn next, by draw */
  const resize = (/** @type {number} */ wide, /** @type {number} */ perBar) => {
    [W, ppb] = [wide, perBar];
    row.style.width = W + 'px';
    off();
    lay();
  };
  return { id: 'chords', h: high, head: name(msg('rows-chords'), hide('chords')), row, draw, resize };
}
/** @typedef {{ row: HTMLElement, resize(wide: number, perBar: number): void }} Chords */
/** @param {number} W @param {number} ppb @param {(id: string, make: () => Chords) => Chords} keep */
function chordsKept(W, ppb, keep) {
  let fresh = false;
  const row = keep('chords', () => { fresh = true; return chordRow(W, ppb); });
  if (!fresh) row.resize(W, ppb);
  return row;
}
/** a place in the song as the clock has it: its bar and its beat, and the part of a beat that is left over: 12.3\u2153 */
function placeSaid(at) {
  const m = window.S88Piece.metre(S()), n = Math.round(at * 192) / 12, bar = Math.floor(n / m.bar + 1e-6), rest = n - bar * m.bar, beat = Math.floor(rest / m.one + 1e-6), part = Math.round((rest - beat * m.one) / m.one * 12);
  return bar + 1 + '.' + (beat + 1) + (part ? { 3: '\u00bc', 4: '\u2153', 6: '\u00bd', 8: '\u2154', 9: '\u00be' }[part] || '+' : '');
}
/** the chord editor under the song, at this chord */
const openChord = (k, i) => { U.tab = 'chords'; U.shut = false; F.pick(k, i); };
const LEN = ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS', '4 BARS'], LEN_SAY = ['\u00bc', '\u00bd', '1', '2', '4'], TR = window.S88L10n.table(() => ([
  [msg('rows-tr-rises'), ['DROPIFY', 'BUILD', 'SPEED UP', 'TAKEOFF', 'RATCHET', 'PICKUP']],
  [msg('rows-tr-falls-away'), ['FILTER DROP', 'ECHO OUT', 'VAPOUR', 'SLOWDOWN', 'BRAKE', 'BREATH']],
  [msg('rows-tr-cuts-up'), ['STUTTER', 'CHOPPER', 'GATE', 'SHUFFLE', 'SPLICER', 'TRIPWIRE']],
  [msg('rows-tr-turns'), ['REVERSE', 'BACKSPIN', 'SCRATCH', 'HALF TIME', 'DOUBLE TIME', 'BOUNCE']]
]));
const lenBars = tr => tr.beat != null && tr.beats ? tr.beats / 4 : M.REMIX_BARS[Math.max(0, M.REMIX_LENGTHS.indexOf(tr.length || '1 BAR'))];
/** a row of things to press: a finger wants more of it than a mouse */
const coarse = () => matchMedia('(pointer: coarse)').matches, pressHigh = () => coarse() ? 44 : 28;
/** how wide words are, in a row's small type */
let pen = null;
const wordsWide = text => {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = '600 12.5px ' + getComputedStyle(document.body).fontFamily;
  return pen.measureText(text).width;
};
/** where a transition's name goes: in its block, before it, before it on two lines, or, with room for neither, only where it is asked for */
function nameAt(words, block, before) {
  const wide = wordsWide(words);
  if (wide + 12 <= block) return '';
  if (wide + 6 <= before) return 'out';
  return Math.max(...words.split(' ').map(wordsWide)) * 0.88 + 6 <= before ? 'out two' : 'where';
}
function transRow(W, ppb) {
  const high = pressHigh();
  const s = S(), row = h('div', { class: 'xrow', style: { width: W + 'px', height: high + 'px' } });
  s.sections.forEach((x, k) => { const tr = x.transition, end = (secStart(k) + secBars(x)) * ppb, full = secBars(x) * ppb, w = tr && tr.mode ? clamp(lenBars(tr) * ppb, 26, full) : Math.min(30, full), more = Math.max(0, Math.min(high, full) - w + 2), nm = tr && tr.mode ? nice(tr.mode === 'SPL' ? tr.title || msg('rows-script') : tr.mode) : '';
    row.append(h('button', { type: 'button', class: 'trn' + (nm ? '' : ' none1'), 'data-k': 'tn' + k, title: nm || msg('rows-add-a-transition'), 'aria-label': nm ? msg('rows-out-of', { name: nm, part: secName(k) }) : msg('rows-add-a-transition-at-the-end', { part: secName(k) }), style: { left: end - w + 1 + 'px', width: w - 2 + 'px', '--more': more + 'px' }, onclick: e => transMenu(e.currentTarget, k) }, nm ? h('span', { class: nameAt(nm, w, full - w) }, nm) : '+')); });
  return { id: 'trans', h: high, head: name(msg('rows-transitions'), hide('trans')), row };
}
function transMenu(el, k) {
  const at = ['sections', k, 'transition'], now = () => (S().sections[k] || {}).transition, into = k + 1 < S().sections.length ? secName(k + 1) : '';
  const hear = () => { const t = now(), end = secStart(k) + secBars(S().sections[k]); U.loop = false; M.start(); if (M.flush) M.flush(); A.transport({ type: 'LOCATE', bar: Math.max(0, Math.floor(end - (t ? lenBars(t) : 1) - 1)) }); };
  const box = h('div', { style: { width: 'min(400px, 88vw)', padding: '4px 8px 8px' } });
  const fill = () => { const t = now(); box.replaceChildren(...TR.flatMap(([g1, l]) => [h('h4', { style: { margin: '7px 3px 3px' } }, g1), h('div', { class: 'chips' }, l.map(m => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-pressed': String(!!t && t.mode === m), onclick: () => { act('section.transition', { k, mode: m }); fill(); if (!playing()) hear(); } }, nice(m))))]),
    t && t.mode ? h('div', { style: { display: 'grid', gap: '8px', 'margin-top': '12px' } }, h('div', { style: { display: 'flex', 'align-items': 'center', 'justify-content': 'space-between', gap: '8px' } }, h('b', null, msg('rows-bars')), choice(msg('rows-transition-length'), LEN.map((l, i) => [l, LEN_SAY[i]]), t.length, l => { act('section.txLength', { k, value: M.REMIX_LENGTHS.indexOf(l) }); fill(); })),
      h('div', null, h('b', null, msg('rows-amount')), slider({ id: 'tr.amount', label: msg('rows-amount'), value: t.amount ?? 50, max: 100, set: (v, id) => edit([O.set(at.concat('amount'), v)], 'AMOUNT', id) })), h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { type: 'button', class: 'pl-b', onclick: hear }, msg('rows-hear-it')), h('button', { type: 'button', class: 'pl-b', onclick: () => { closeMenu(); act('section.transition', { k, mode: '' }); } }, msg('app-remove')))) : ''); };
  fill(); menu(el, [{ head: msg('rows-a-transition', { end: into ? 'no' : 'yes', part: into }) }, box], { label: msg('rows-transition') });
}

// ======================================================================= the feel: six curves that rewrite the parts, and the tempo
const GQ = () => window.S88GenreQual; let feel = null;
/** the curves and the song as it was before them. A song changed some other way since is a new start, its curves flat */
const feelNow = () => { const sig = JSON.stringify([S().tracks, S().scenes, S().swing]), n = bars(); if (!feel || (sig !== feel.made && sig !== feel.was) || feel.bars !== n) feel = { base: null, was: sig, made: sig, bars: n, curves: GQ().makePresetCurves('flat', n) }; else if (sig === feel.was && feel.made !== feel.was) { feel.curves = GQ().makePresetCurves('flat', n); feel.made = sig; } return feel; };
function applyFeel(label) { const s = S(), f = feel; if (!f.base) f.base = O.clone({ key: s.key || 0, scale: s.scale || 'MAJOR', swing: s.swing ?? 50, sections: s.sections, scenes: s.scenes, tracks: s.tracks }); const r = GQ().transformSong(O.clone(f.base), f.curves);
  if (edit([O.set(['tracks'], r.tracks), O.set(['scenes'], r.scenes), O.set(['swing'], r.swing)], label)) f.made = JSON.stringify([S().tracks, S().scenes, S().swing]); paint(); }
function feelRow(W) {
  if (!GQ()) return null; const f = feelNow(), Q = GQ().QUALITIES, q = Q.find(x => x.id === (U.feel || 'energy')), half = v => { const d = Math.round((v - 0.5) * 200); return d ? Units.percent(d, { sign: true }) : msg('rows-as-written'); };
  const head = name('', h('button', { type: 'button', class: 'pl-b pl-q pickq', 'data-k': 'feel', onclick: e => menu(e.currentTarget, [...Q.map(x => ({ label: x.name, on: x.id === q.id, go: () => { U.feel = x.id; paint(); } })), '-', { head: msg('rows-shape-them-all') }, ...[['build', msg('rows-slow-build')], ['drop', msg('rows-build-and-drop')], ['wave', msg('rows-waves')], ['climax', msg('rows-one-peak')], ['flat', msg('rows-as-written')]].map(([id, w]) => ({ label: w, go: () => { feel.curves = GQ().makePresetCurves(id, bars()); applyFeel('FEEL'); } }))], { label: msg('rows-feel') }) }, q.name, icon('down', 13)), hide('feel'));
  const dark = { groove: '#a87400', warmth: '#27855a', energy: '#cf3a1c', space: '#1b7d90' }[q.id] || q.col;
  return { id: 'feel', h: 58, head, row: curve({ w: W, h: 58, color: dark, label: q.name, points: f.curves[q.id], text: half, min: 2, set: p => { feel.curves = { ...feel.curves, [q.id]: GQ().cleanPoints(p, bars()) }; }, done: () => applyFeel(q.name.toUpperCase()) }) };
}
const TEMPO_TO = window.S88L10n.table(() => ({
  HOLD: msg('rows-tempo_to-holds-then-jumps'),
  LINE: msg('rows-tempo_to-moves-evenly'),
  LATE: msg('rows-tempo_to-moves-late'),
  EARLY: msg('rows-tempo_to-moves-early')
}));
function tempoMenu(el) { const t = S().tempo || [], sw = S().swell || 0; menu(el, [...t.slice(0, -1).flatMap((p, index) => t[index + 1].bar === p.bar ? [] : [{ head: msg('rows-after-bar', { value: ((p.bar || 0) + 1) }) }, ...Object.keys(TEMPO_TO).map(to => ({ label: TEMPO_TO[to], on: (p.to || 'LINE') === to, go: () => act('tempo.shape', { index, to }) }))]),
  { head: msg('rows-each-bar') }, ...[[0, msg('rows-steady')], [6, msg('rows-starts-faster')], [-6, msg('rows-starts-slower')]].map(([value, label]) => ({ label, on: Math.sign(sw) === Math.sign(value), go: () => act('song.swell', { value }) }))], { label: msg('rows-tempo') }); }
/** the tempos that a picture of them reaches over: what the points need, and a little more */
function tempoSpan() {
  const all = (S().tempo || []).map(p => p.bpm).concat(S().bpm), least = Math.min(...all), most = Math.max(...all), room = Math.max(4, most * 0.15);
  return [Math.max(M.BPM_MIN, least - room), Math.min(M.BPM_MAX, most + room)];
}
function tempoRow(W) {
  const t = S().tempo || [], [lo, hi] = tempoSpan(), near = b => M.bpmIn(b < 10 ? Math.round(b * 10) / 10 : Math.round(b)), at = v => lo + v * (hi - lo);
  // (above the line's top and below its foot a point goes on: an octave of tempo every 40 px)
  const past = (v, h) => (M.bpmIn(v > 1 ? hi * 2 ** ((v - 1) * h / 40) : lo * 2 ** (v * h / 40)) - lo) / (hi - lo);
  return { id: 'tempo', h: 46, head: h('div', { class: 'rh' }, h('b', null, msg('rows-tempo')), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-haspopup': 'menu', 'aria-label': msg('rows-options-for-the-tempo'), onclick: e => tempoMenu(e.currentTarget) }, icon('more', 15)), hide('tempo')), row: curve({ w: W, h: 46, color: GREY, steps: true, label: msg('rows-tempo'), past, points: t.map(p => { const val = (p.bpm - lo) / (hi - lo); return { ...p, val, was: val }; }), text: v => Units.bpm(t.find(p => Math.abs(p.bpm - at(v)) < 1e-6)?.bpm ?? near(at(v))), set: (p, id) => act('tempo.points', { points: p.map(({ val, was, ...q }) => ({ to: 'LINE', ...q, bpm: val === was ? q.bpm : near(at(val)) })) }, id), done: paint }) };
}

// ======================================================================= a sound's own changes over the song
const WHAT = window.S88L10n.table(() => ({
  level: [msg('rows-what-level'), 0, 100],
  pan: [msg('rows-what-place'), -100, 100],
  depth: [msg('stage-depth'), 0, 100],
  cutoff: [msg('rows-what-bright'), 0, 127],
  res: [msg('rows-what-edge'), 0, 127],
  drive: [msg('rows-what-drive'), 0, 100],
  decay: [msg('rows-what-length'), 0, 100],
  eqLow: [msg('rows-what-low'), 0, 127],
  eqMid: [msg('rows-what-middle'), 0, 127],
  eqHigh: [msg('rows-what-high'), 0, 127]
}));
/** the send that a setting is, by the number of its bus, or -1 */
const sendOf = id => { const m = /^(?:bus_)?send([A-P])$/.exec(id); return m ? m[1].charCodeAt(0) - 65 : -1; };
const sendIds = () => (S().buses || []).map((_, k) => 'send' + 'ABCDEFGHIJKLMNOP'[k]);
/** what can be moved on a track, in the order it is offered */
const ofTrack = t => { const [level, pan, depth, ...rest] = Object.keys(WHAT); return [level, pan, ...(A.stage.stands({ t }) ? [depth] : []), ...sendIds(), ...rest]; };
/** and on one drum of a kit */
const ofDrum = at => ['level', 'pan', ...(!at || A.stage.stands(at) ? ['depth'] : []), ...sendIds(), 'pitch', 'cutoff', 'decay', 'drive', 'grit'];
const drumName = (t, pad) => g.padsOf(S().tracks[t])[pad] || msg('daw-pad-number', { index: pad + 1 });
/** what a lane moves. Under its own drum the drum's name is not said again */
const sayLane = (l, alone) => {
  if (l.target.param.startsWith('grid:')) {
    const {track,pad}=l.target, tr=S().tracks[track];
    return gridLabel(pad>=0?tr?.kit?.[pad]?.strip:tr,l.target.param);
  }
  const t = l.target.track | 0, what = l.target.param === 'pitch' && l.target.pad >= 0 ? msg('daw-tune') : sayWhat(l.target.param, t);
  return l.target.pad >= 0 && !alone ? msg('rows-lane-of', { name: drumName(t, l.target.pad), what }) : what;
};
function modelControls(t) {
  const id = S().tracks[t]?.patch?.instrument?.id;
  return id ? window.S88InstrumentSpecs[id]?.controls || [] : [];
}
const sayWhat = (id, t) => {
  if (id.startsWith('model:')) {
    const item = modelControls(t).find(c => c.key === id.slice(6));
    return item ? window.S88L10n.fromKey(item.label) : nice(id.slice(6));
  }
  if (id.startsWith('host:')) return HO().knob(S(), t, id.slice(5))?.name || id.slice(5);
  const to = sendOf(id);
  if (to >= 0) return msg('rows-send-to', { effect: g.busName('bus' + to) });
  return WHAT[id]?.[0] || nice(AU.params.find(p => p.id === id)?.label || id);
};
const lanes = () => S().automation || [], own = l => l && l.target && !l.target.module;
/** the bus or the master that a line moves (U.bus), or null: it is a track's */
const overOf = l => !l?.target?.module ? null : l.target.module === 'bus' ? 'bus' + (l.target.k | 0) : 'master';
/** what can be moved on a bus: as the song says it, its name, and its ends */
/** @param {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} strip */
function gridSettings(strip) {
  /** @type {[string, string, number, number][]} */
  const out=[];
  const {inserts,joins}=M.gridOf(strip);
  /** @param {number} c */
  const name=c=>g.fxName(inserts.find(x=>x?.type!=='OFF' && x?.cell===c));
  for (const j of joins) {
    const route=j.to<0?msg('labgrid-dry'):(j.from<0?msg('labgrid-in'):name(j.from))+' → '+name(j.to);
    /** @param {string} id @param {string} label */
    const add=(id,label)=>out.push(['grid:'+id+':'+j.from+':'+j.to,route+' · '+label,0,100]);
    add('level',msg('daw-level'));
    if (['lows','highs','loud','quiet'].includes(j.kind)) add('split',msg('labgrid-split'));
  }
  for (const x of inserts) if (['VERBLAB','DELAYLAB'].includes(x?.type))
    out.push(['grid:send:'+x.cell,g.fxName(x)+' · '+msg('labgrid-send'),0,3]);
  return out;
}
/** @param {{ inserts?: Insert[]; joins?: LabJoin[] } | null | undefined} strip @param {string} param */
const gridLabel=(strip,param)=>gridSettings(strip).find(q=>q[0]===param)?.[1] || msg('labgrid-none');
/** @param {number} t @param {number} [pad] */
function gridLanes(t,pad=-1) {
  const tr=S().tracks[t], strip=pad<0?tr:tr?.kit?.[pad]?.strip;
  return gridSettings(strip).filter(([param])=>!api.own(t,pad).some(l=>l.target.param===param))
    .map(([param,label,lo,hi])=>({label,go:()=>{
      if (act('auto.add',{track:t,pad,param,label:label.slice(0,24),lo,hi,points:[]})) opened(t,pad);
    }}));
}
const ofBus = k => [...gridSettings(S().buses[k]),['bus_level', msg('rows-what-level'), 0, 100], ['bus_pan', msg('rows-what-place'), -100, 100], ...(A.stage.stands({ g: k }) ? [['bus_depth', msg('stage-depth'), 0, 100]] : []), ...(S().buses || []).flatMap((_, to) =>
  to !== k && !A.busReaches(S(), to, k) ? [['bus_send' + 'ABCDEFGHIJKLMNOP'[to], msg('rows-send-to', { effect: g.busName('bus' + to) }), 0, 100]] : [])];
/** @type {Record<string, string>} */
const STAGE_LANES = { size: 'stage-lane-size', walls: 'stage-lane-walls', ear: 'stage-lane-ear', mix: 'stage-lane-mix', level: 'stage-lane-level' };
/** and on the whole song: how loud it is, and the stage's room */
const ofSong = () => [...gridSettings(S().mix),['master', msg('rows-what-level'), 0, 100], ...(A.stage.on() ? A.stage.KEYS.map(k => ['stage_' + k, msg(STAGE_LANES[k] || 'stage-lane-level'), 0, 100]) : [])];
/** what a line of a bus or of the master moves there */
const sayOver = l => l.target.param.startsWith('grid:') ?
  gridLabel(l.target.module==='bus'?S().buses[l.target.k]:S().mix,l.target.param) :
  l.target.module === 'bus' ? ofBus(l.target.k | 0).find(q => q[0] === l.target.param)?.[1] || sayWhat(l.target.param, 0)
  : l.target.param === 'master' ? msg('rows-what-level') : l.target.param.startsWith('stage_') ? msg(STAGE_LANES[l.target.param.slice(6)] || 'stage-lane-level') : nice(l.target.label || l.label || l.target.param);
/** what has just been added under a track is seen, from wherever it was added */
function opened(t, pad) {
  (U.lanes ||= new Set()).add(laneKey(t, pad));
  if (pad >= 0) (U.kits ||= new Set()).add(t);
  paint();
}
/** a track's own lanes, or those of one of its drums: which of them are shown is kept by this (U.lanes) */
const laneKey = (t, pad) => pad >= 0 ? t + '.' + pad : t;
/** 0 to 1: how a setting stands by itself, which a line that has no points yet lies at */
function drumNow(t, pad, param) {
  const { at, lo, hi } = AU.pads[param], drum = S().tracks[t].kit[pad];
  const strip = Object.assign(M.PAD_STRIP_DEFAULTS(), drum.strip);
  const loud = M.layers(drum).filter(q => q.env && q.type !== 'OFF' && q.level > 0).sort((a, b) => b.env.d - a.env.d)[0];
  const now = param === 'decay' ? Math.cbrt((loud ? loud.env.d : 100) / 8000) * 100 : O.get({ ...drum, strip }, at) ?? 0;
  return clamp((now - lo) / (hi - lo), 0, 1);
}
function standsAt(l) {
  const t = l.target.track | 0, { param, pad } = l.target;
  const { lo = 0, hi = 127 } = param.startsWith('model:') ? AU.goes(S(), l) || {} : l.target;
  if (param.startsWith('grid:')) {
    const place=AU.goes(S(),l);
    if (!place || !place.path || typeof place.hi !== 'number') return 0;
    const v=O.get(S(),place.path);
    return (typeof v === 'number' ? v : 0)/place.hi;
  }
  if (pad >= 0) return drumNow(t, pad, param);
  const host = param.startsWith('host:') && A.knobAt('tracks.' + t + '.' + param);
  if (host) return host.value;
  const to = l.target.module ? -1 : sendOf(param), q = M.PARAMS.findIndex(p => p.id === rampId(l.target.module ? -1 : t, param));
  const now = l.target.module || param === 'depth' || param.startsWith('model:') ? O.get(S(), AU.goes(S(), l)?.path || []) : to >= 0 ? S().tracks[t].sends?.[to] || 0 : q >= 0 ? M.paramGet(S(), q) : 50;
  return clamp(((typeof now === 'number' ? now : 0) - lo) / (hi - lo), 0, 1);
}
function addDrumLane(t, pad, param) {
  const { lo, hi } = AU.pads[param], drum = S().tracks[t].kit[pad];
  const what = param === 'pitch' ? msg('daw-tune') : sayWhat(param, t), name = drumName(t, pad);
  if (act('auto.add', { track: t, pad, param, label: msg('rows-lane-of', { name, what }).slice(0, 24), name: (drum.name + ' ' + param).toUpperCase(),
    lo, hi, points: [] })) {
    opened(t, pad);
    say(msg('rows-automation-hint', { scope: 'track', name, setting: what.toLowerCase() }));
  }
}
function drumMenu(el, t, pad) {
  const free = ofDrum({ t, pad }).filter(id => !api.own(t, pad).some(l => l.target.param === id));
  return menu(el, [{ head: msg('rows-change-over-the-song', { name: drumName(t, pad) }) },
    ...gridLanes(t,pad),...free.map(id => ({ label: id === 'pitch' ? msg('daw-tune') : sayWhat(id, t), go: () => addDrumLane(t, pad, id) }))], { label: msg('rows-automation') });
}
function addLane(t, param) {
  const host = param.startsWith('host:') && A.knobAt('tracks.' + t + '.' + param);
  const control = modelControls(t).find(c => 'model:' + c.key === param);
  const w = control ? [control.label, control.min, control.max] : host ? [host.name, 0, 100] : sendOf(param) >= 0 ? ['', 0, 100] : WHAT[param] || [param, 0, 127], { name } = S().tracks[t];
  if (act('auto.add', { track: t, param, label: host ? '' : sayWhat(param, t).slice(0, 24), name: (name + ' ' + param).toUpperCase(), lo: w[1], hi: w[2], points: [] })) {
    opened(t);
    say(msg('rows-automation-hint', { scope: 'track', name: nice(name), setting: sayWhat(param, t).toLowerCase() }));
  }
}
/** a line over the song for a bus or the master (ID as U.bus has it) */
function addOver(id, param) {
  const k = id === 'master' ? -1 : Number(id.slice(3));
  const [, what, lo, hi] = (k < 0 ? ofSong() : ofBus(k)).find(q => q[0] === param), name = g.busName(id);
  if (act('auto.add', { param, module: k < 0 ? 'master' : 'bus', ...(k < 0 ? {} : { g: k }), label: what.slice(0, 24), name: (name + ' ' + what).toUpperCase(), lo, hi, points: [] })) {
    U.songLanesOff = false;
    paint();
    say(msg('rows-automation-hint', { scope: 'track', name, setting: what.toLowerCase() }));
  }
}
/** what can still have a line on a bus or the master: [its id in the song, its name] */
const freeOver = id => (id === 'master' ? ofSong() : ofBus(Number(id.slice(3)))).filter(([p]) => !lanes().some(l => overOf(l) === id && l.target.param === p));
const overMenu = (el, id) => menu(el, [{ head: msg('rows-change-over-the-song', { name: g.busName(id) }) }, ...freeOver(id).map(([p, label]) => ({ label, go: () => addOver(id, p) }))], { label: msg('rows-automation') });
/** the line over the song for the setting at a place in it: { on: it has one, go: shows it, or draws the first }, or null */
function laneFor(at) {
  const over = /^(?:(master|stage\.\w+)|buses\.(\d+)\.(?:(level|pan|depth)|sends\.(\d+)))$/.exec(at || '');
  if (over) {
    const id = over[1] ? 'master' : 'bus' + over[2], param = over[1]?.replace('.', '_') || 'bus_' + (over[3] || 'send' + 'ABCDEFGHIJKLMNOP'[over[4]]), on = lanes().some(l => overOf(l) === id && l.target.param === param);
    return { on, go: () => { if (on) { U.songLanesOff = false; paint(); } else addOver(id, param); } };
  }
  const m = /^tracks\.(\d+)\.(?:kit\.(\d+)\.)?(.+)$/.exec(at || '');
  if (!m) return null;
  const t = +m[1], pad = m[2] == null ? -1 : +m[2];
  if (g.TR.midiInto(t) >= 0) return null;
  const id = pad >= 0 ? ofDrum().find(k => AU.pads[k].at.join('.') === m[3])
    : m[3].startsWith('patch.instrument.controls.') && A.knobAt(at) ? 'model:' + m[3].split('.').pop()
    : /^sends\.\d+$/.test(m[3]) ? sendIds()[m[3].slice(6)] : m[3] === 'depth' ? 'depth' : Object.keys(WHAT).find(k => M.PARAMS.find(p => p.id === rampId(t, k))?.at?.join('.') === m[3]) || (m[3].startsWith('host:') && A.knobAt(at) && (A.knobAt(at).main || A.destAt(at)) ? m[3] : '');
  if (!id) return null;
  const on = api.own(t, pad).some(l => l.target.param === id);
  return { on, go: () => { if (on) opened(t, pad); else if (pad >= 0) addDrumLane(t, pad, id); else addLane(t, id); } };
}
function laneMenu(el, t, pad) {
  // (what moves the sound of a track that plays another's instrument is on that one)
  if (g.TR.midiInto(t) >= 0) return laneMenu(el, g.TR.midiInto(t));
  if (pad >= 0) return drumMenu(el, t, pad);
  const entries = [...modelControls(t).map(c => 'model:' + c.key), ...HO().main(S(), t).map(p => 'host:' + p.key), ...ofTrack(t)];
  const rows = entries.filter(id => !api.own(t, -1).some(l => l.target.param === id)).map(id => ({ label: sayWhat(id, t), go: () => addLane(t, id) }));
  rows.push(...gridLanes(t));
  if (S().tracks[t].mode === 3) rows.push('-', { head: msg('rows-one-drum') }, ...g.padsOf(S().tracks[t]).map((name, k) => ({ label: name, sign: window.S88DrumIcons.of(S().tracks[t].kit[k]), go: () => drumMenu(el, t, k) })));
  if (S().tracks[t].mode < 3) rows.push('-', {
    label: msg('rows-a-wave-that-keeps-it-moving'), go: () => {
      moves().addWave(el.isConnected ? el : document.querySelector(`.surface [data-k="tr${t}.lanes"]`) || document.querySelector('[data-k=rows]'), t);
    }
  });
  return menu(el, [{ head: msg('rows-change-over-the-song', { name: nice(S().tracks[t].name) }) },
    ...rows], { label: msg('rows-automation') });
}
function laneRow(l, W, tall = 48, alone = false) {
  const over = overOf(l), t = l.target.track | 0, c = !over ? color(t) : over === 'master' ? GREY : g.busColor(l.target.k | 0);
  const target = l.target.param.startsWith('model:') ? AU.goes(S(), l) : l.target;
  const lo = target?.lo ?? 0, hi = target?.hi ?? 127;
  // (drawn before its track played another's instrument: it is kept, and moves nothing meanwhile)
  const into = over ? -1 : g.TR.midiInto(t), idle = !target ? msg("rows-off") : into >= 0 && msg('midi-lane-idle', { to: nice(S().tracks[into].name) }), off = l.on === 0 || l.on === false;
  const model = target && l.target.param.startsWith('model:') && window.S88InstrumentSpecs[S().tracks[t].patch.instrument.id];
  const item = model && model.controls.find(c => c.key === l.target.param.slice(6));
  const format = item && window.S88ModelLab.reading(model, item, msg);
  const text = v => { const x = lo + v * (hi - lo), drum = l.target.pad >= 0;
    if (format) return format(Math.round(x));
    return /^(level|master|bus_level)$/.test(l.target.param) ? window.S88DawTracks.dbText(x) :
    drum && l.target.param === 'pitch' ? M.noteName(Math.round(x)) : drum && l.target.param === 'decay' ? Units.ms((x / 100) ** 3 * 8000) : /^(bus_)?pan$/.test(l.target.param) ? g.panText(x) : l.target.param === 'cutoff' || /^eq/.test(l.target.param) ? Units.percent(v * 100) : Units.number(x); };
  const what = over ? sayOver(l) : sayLane(l, alone), said = over ? msg('rows-lane-of', { name: g.busName(over), what }) : what;
  const shapes = [['RISE', msg('rows-a-rise')], ['FALL', msg('rows-a-fall')],
    ['SWELL', msg('rows-up-and-back')], ['DROP', msg('rows-builds-then-drops')],
    ['WAVE', msg('rows-two-waves')]];
  const partName = () => secName(U.k).replace(/ \d+$/, '');
  const options = e => menu(e.currentTarget, [
    { label: off ? msg('rows-turn-it-on') : msg('rows-turn-it-off'),
      go: () => act('auto.toggle', { id: l.id }) },
    { label: msg('rows-make-it-flat'), go: () => {
      const v = l.points[0]?.val ?? standsAt(l);
      const points = AU.clean([{ bar: 0, val: v }, { bar: bars(), val: v }]);
      act('auto.points', { id: l.id, points });
    } },
    ...(window.S88C.when('auto.repeat', { id: l.id, k: U.k }) ? [{ label: msg('rows-same-in-each', { name: partName() }), go: () => act('auto.repeat', { id: l.id, k: U.k }) }] : []),
    { head: msg('rows-draw-part-as', { name: partName() }) },
    ...shapes.map(([kind, label]) => ({ label, go: () => act('auto.preset', { id: l.id, kind, k: U.k }) })),
    '-', { label: msg('app-remove'), bad: true, go: () => act('auto.remove', { id: l.id }) }
  ]);
  const head = h('div', { class: 'rh' + (over ? '' : ' sub') + (off || idle ? ' off' : ''), title: idle || null }, h('b', null, said), idle && h('small', null, msg('rows-off')),
    h('button', { type: 'button', class: 'pl-b pl-q',
      'aria-haspopup': 'menu', 'aria-label': msg('rows-options-for-this-lane'), 'data-k': 'lane.' + l.id, onclick: options }, icon('more', 15)),
    cross(msg('fxface-remove', { name: said }), () => act('auto.remove', { id: l.id }), 'lanex.' + l.id));
  const label = over ? said :
    msg('rows-lane-of', { name: alone ? drumName(t, l.target.pad) : nice(S().tracks[t].name), what });
  const row = curve({ w: W, h: tall, color: c, label, points: l.points || [], level: l.points?.length ? 0 : standsAt(l), text, min: 1,
    at: (points, b) => AU.eval({ ...l, points }, b) ?? 0.5,
    set: (p, id) => act('auto.points', { id: l.id, points: AU.clean(p) }, id), done: paint });
  row.dataset.lane = l.id;
  if (off || idle) row.style.opacity = 0.4;
  return { id: l.id, h: tall, head, row };
}
const rampId = (t, param) => t < 0 ? param : 't' + (t + 1) + '_' + param;
// played: by the engine (src/stellate88/Lanes.h), which says where each lane is. The song stays as a hand set it, but for the knobs of a track's
// instrument, which are this page's to turn: they go back when the song stops
/** @type {Map<string, { value: number, t: number, key: string, base: number }>} */
const hand = new Map();
const turned = new Map(), HO = () => window.S88Hosts;
/** each frame of a song that plays */
function run(bar) {
  const live = new Set();
  for (const l of lanes()) {
    if (!AU.on(l) || !String(l.target.param).startsWith('host:') || A.printedLane(l)) continue;
    live.add(l.id);
    knobRun(l, bar);
  }
  for (const [id, was] of [...hand]) if (!live.has(id)) { hand.delete(id); turned.delete(id); putBack(was); }
}
/** a knob of the track's instrument, as finely as it steps and no oftener than the engine hears of an edit */
function knobRun(l, bar) {
  const t = l.target.track | 0, key = String(l.target.param).slice(5), p = S().tracks[t] && HO().params(S(), t).find(x => x.key === key);
  if (!p) return;
  if (!hand.has(l.id)) hand.set(l.id, { value: p.value, t, key, base: HO().toNorm(p, p.value) });
  const its = hand.get(l.id);
  if (its.taken) return;
  const v = AU.place(l, bar, its.base), now = performance.now(), was = turned.get(l.id) || {}, still = was.last === v;
  was.last = v;
  turned.set(l.id, was);
  if (v == null || v === was.at || now - (was.when || 0) < 50 || (was.at != null && !still && Math.abs(v - was.at) < HO().LANE_STEP)) return;
  was.at = v; was.when = now;
  window.S88C.exec('track.knob', { t, key, value: HO().fromNorm(p, v) }, { played: true });
}
function putBack({ t, key, value, taken }) {
  if (!taken && S().tracks[t]) window.S88C.exec('track.knob', { t, key, value }, { played: true });
}
const forget = () => { hand.clear(); turned.clear(); };
function rest() { const all = [...hand.values()]; forget(); all.forEach(putBack); }
/** where the lanes are, as the song plays: [place in the song, value] */
function* played() {
  const at = M.status?.transport?.autos, made = M.lanesPlayed;
  if (!at || !made || at.length !== made.length) return;
  for (let i = 0; i < made.length; ++i) if (at[i] != null) yield [made[i].at, at[i]];
}
/** SONG as it is without what the lanes have turned. All else in it is the same objects */
function rested(song) {
  let s = song;
  for (const { t, key, value, taken } of hand.values()) if (!taken && s.tracks[t]) s = O.applyAll(s, HO().setOps(s, t, key, value).ops);
  return s;
}
A.songAtRest = () => hand.size ? rested(S()) : S();
window.S88Doc.atRest = song => hand.size ? rested(song) : song;
/** a hand on a knob that a lane turns has it until the song stops */
window.S88Doc.listeners.push((why, ops, recorded, more) => {
  if (!hand.size || more?.played) return;
  if (why === 'load') return forget();
  for (const its of hand.values()) {
    if (its.taken || !(recorded || ops || []).some(op => op.path?.[0] === 'micro' || op.path?.[0] === 'tracks' && op.path[1] === its.t && op.path[2] !== 'patterns')) continue;
    const p = S().tracks[its.t] && HO().params(S(), its.t).find(x => x.key === its.key), was = [...hand].find(([, x]) => x === its)[0], put = turned.get(was)?.at;
    if (p && put != null && Math.abs(HO().toNorm(p, p.value) - put) > 2 * HO().LANE_STEP) its.taken = true;
  }
});

// ======================================================================= the video: its row, and its place in the drawer. Loaded when first shown
let vid = 0, proj = null, vkey = ''; const V = { vid_sel_scene: 0, vid_sel_obj: '', vid_part: '', vid_dialog: '', zoom_row: 'video', vid_sync_playhead: true }, rt = {}, VE = () => window.S88VideoEngine, VP = () => window.S88VideoPictures, VA = o => window.S88Video.act(o);
const songKey = () => String(S().id || '') + '|' + S().name;
/** the song's film, as it is worked out from the song or kept in it */
const project = () => { if (!rt.proj || vkey !== songKey()) { const same = rt.proj && vkey.split('|')[0] === String(S().id || ''); vkey = songKey(); if (!same) rt.proj = VE().filmProject(S()) || VE().createDefaultProject(); } VE().setShape(rt.proj.shape || 'WIDE'); return rt.proj; };
let videoComing = Promise.resolve();
function needVideo() { if (vid === 2) return true; if (!vid) { vid = 1; videoComing = (async () => { try { await window.S88Later?.sure(); for (const f of ['kit/icons.js', 'kit/video-icons.js', 'kit/kit.js', 'video-gpu.js', 'video-fx.js', 'lib/glitch/jpeg.js', 'lib/glitch/motion.js', 'lib/glitch/effects.js', 'lib/glitch/wipes.js', 'video-glitch.js', 'os/app/solid-lib.js', 'kit/video-pictures.js', 'kit/video.js']) if (window.S88Later?.waits(f)) window.S88Later.need(f); else await new Promise((ok, no) => { const e = document.createElement('script'); e.src = f; e.onload = ok; e.onerror = () => no(new Error(f)); document.body.append(e); });
  let started = false; const chip = () => { const X = window.S88Vse; if (!X || started) return; started = true; X.load().then(() => { if (X.ready()) X.start(30, true); }).catch(() => { started = false; }); }; window.ensureVseStarted = chip; chip();
  VE().plugIn();
  window.S88Video.host({ ui: V, runtime: rt, project, save: () => {}, render: paint, paint: () => {}, playing, song: S, Doc, O, load: chip }); vid = 2; paint(); } catch (e) { vid = 0; asked.delete('video'); put().add('video'); say(msg('rows-the-video-did-not-load')); paint(); } })(); } return false; }
/** once the video is here: what a lab prints goes in it */
const videoReady = () => { needVideo(); return videoComing; };
const vBars = sc => Math.max(1, sc.bars || 4);
function videoRow(W, ppb) {
  const row = h('div', { class: 'xrow vid', style: { width: W + 'px', height: '58px' } }), head = name(msg('rows-video'), hide('video')); if (!needVideo()) { row.append(h('p', { class: 'wait' }, msg('rows-loading-the-video'))); return { id: 'video', h: 58, head, row }; }
  let b = 0; project().scenes.forEach((sc, i) => { const x = b * ppb, w = vBars(sc) * ppb; b += vBars(sc); if (x >= W) return; const wd = Math.min(w, W - x), pick = () => { VA({ do: 'video_pick', scene: i }); U.tab = 'video'; U.shut = false; paint(); };
    row.append(h('button', { type: 'button', class: 'vsc', 'data-k': 'vs' + i, 'aria-pressed': String(V.vid_sel_scene === i), 'aria-label': msg('rows-video-scene', { index: (i + 1), name: nice(sc.name) }), title: nice(sc.name), style: { left: x + 1 + 'px', width: wd - 2 + 'px' }, onclick: pick }, VP().img({ k: 'scene', i }), wd > 150 && h('span', null, nice(sc.name))), h('i', { class: 'grip', title: msg('rows-drag-to-change-its-length'), style: { left: x + wd - 7 + 'px' }, onpointerdown: ev => stretch(ev, vBars(sc), ppb, n => VA({ do: 'video_scene_bars', scene: i, bars: n }), 32) })); });
  return { id: 'video', h: 58, head, row };
}
/** an edge dragged along the bars: done(bars) when it is let go */
function stretch(ev, n0, ppb, done, most = 64) {
  if (ev.button) return;
  ev.preventDefault();
  ev.stopPropagation();
  const e = ev.currentTarget, x0 = ev.clientX, left = parseFloat(e.style.left), tip = h('span', { class: 'tip' });
  let n = n0;
  const words = () => { tip.textContent = msg('count-bars', { count: n }); };
  const move = q => {
    n = clamp(n0 + Math.round((q.clientX - x0) / ppb), 1, most);
    e.style.left = left + (n - n0) * ppb + 'px';
    words();
  };
  if (!window.S88Hold.start(ev, { move, end() { if (n !== n0) done(n); paint(); }, cancel: paint })) return;
  e.append(tip);
  e.classList.add('hot');
  words();
}
function changeMenu(el, i) { const by = {}; for (const c of VP().changes()) (by[c.group] = by[c.group] || []).push(c); const now = (project().scenes[i].trans || {}).mode; menu(el, Object.entries(by).flatMap(([k, l]) => [{ head: k }, ...l.map(c => ({ label: c.label, on: c.id === now, go: () => { V.vid_sel_scene = i; VA({ do: 'video_change', mode: c.id }); } }))]), { label: msg('rows-how-it-comes-in') }); }
async function thingMenu(el, act) { const list = await VP().things(), by = {}; for (const c of list) { const k = c.group.startsWith('Solids') ? msg('rows-solids') : c.group; (by[k] = by[k] || []).push(c); } menu(el, Object.entries(by).map(([k, l]) => ({ label: k, sub: true, go: () => menu(el, [{ head: k }, ...l.map(c => ({ label: c.label, go: () => act(c.id) }))]) })), { label: msg('rows-what-to-add') }); }
/** what a thing moves with (all of the sound, the kick, a track's notes, a line of the song), and what of it moves */
function movesWith(o) {
  const F = A.film, kick = F.kickOf(S()), r = o.patch?.[0], lines = (S().automation || []).filter(l => l.target), tracks = S().tracks;
  const now = r ? r.signal === 'LINE' ? 'l' + r.lane : r.pad != null && r.pad === kick.pad && r.track === kick.track ? 'kick' : 't' + r.track : o.react !== 'OFF' ? 'sound' : '';
  const from = [['', msg('rows-no-notes')], ['sound', msg('video-with-all-sound')], ...(kick.pad != null ? [['kick', msg('video-with-the-kick')]] : []), ...tracks.map((t, k) => ['t' + k, t.name]), ...lines.map(l => ['l' + l.id, msg('video-with-a-line', { name: nice(l.name) })])];
  const hows = [['SCALE', 'SCALE', msg('rows-react-size')], ['GLOW', 'GLOW', msg('video-how-glow')], ['TURN', 'SPIN', msg('video-how-turn')], ['GATE', 'OPAC', msg('rows-react-fade')], ...(now[0] === 'l' ? [['OPEN', '', msg('video-how-opens')]] : [])], how = r ? r.port : (hows.find(q => q[1] === o.react) || hows[0])[0];
  const set = (to, port) => {
    const q = to === 'kick' ? { ...kick, amount: 25 } : to[0] === 't' ? { track: +to.slice(1), signal: 'FALL', amount: 40 } : to[0] === 'l' ? { track: lines.find(l => l.id === to.slice(1))?.target.track ?? 0, lane: to.slice(1), signal: 'LINE', amount: 80 } : null;
    window.S88Video.set(o.id, { patch: q ? [{ ...q, port: port || (to[0] === 'l' ? 'OPEN' : 'SCALE'), ...(r && to === now ? { amount: r.amount } : {}) }] : [], react: to === 'sound' ? (hows.find(x => x[0] === port) || hows[0])[1] || 'SCALE' : 'OFF' }, 'MOVES WITH');
  };
  const pick = (key, label, items, v, done) => [h('b', null, label), h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': 'v.' + key, onchange: e => done(e.target.value) }, items.map(([k, t]) => h('option', { value: k, selected: k === v }, t)))];
  return [...pick('moves', msg('video-moves-with'), from, now, v => set(v)), ...(now ? pick('how', msg('video-how'), hows.map(q => [q[0], q[2]]), how, v => set(now, v)) : [])];
}
/** the video, its scene, what is in it, and the thing that is chosen, as modules */
function videoMods() {
  if (!needVideo()) return [{ el: h('p', { class: 'none' }, msg('rows-loading-the-video')), w: [4, 6, 99] }]; const p = project(), i = clamp(V.vid_sel_scene, 0, p.scenes.length - 1), sc = p.scenes[i], o = sc.objects.find(x => x.id === V.vid_sel_obj), stage = h('canvas', { class: 'stage', width: VE().sizeOf(p.shape)[0], height: VE().sizeOf(p.shape)[1], style: { 'aspect-ratio': VE().W + ' / ' + VE().H }, role: 'img', 'aria-label': msg('rows-the-video'), title: msg('rows-press-twice-for-the-full-screen'), ondblclick: e => e.currentTarget.requestFullscreen && e.currentTarget.requestFullscreen() });
  const F = A.film, follows = F.linked(S()), film = S().film || {}, look = film.look || (follows ? F.fits(S()).look.id : ''), btn = (label, press, more = {}) => h('button', { type: 'button', class: 'pl-b', onclick: press, ...more }, label), field = (key, label, v, done) => [h('b', null, label), h('input', { class: 'pl-in', 'aria-label': label, 'data-k': 'v.' + key, value: v, onchange: e => done(e.target.value) })];
  const first = p.scenes[0].objects.find(x => x.id === 'title'), lastWords = p.scenes.at(-1).objects.find(x => x.id === 'last'), shapes = { WIDE: msg('video-shape-wide'), TALL: msg('video-shape-tall'), SQUARE: msg('video-shape-square') };
  // the film as a whole: its look, its shape and its words
  const c0 = { id: 'vfilm', name: msg('video-the-film'), sections: [{ w: [4, 4, 5], body: h('div', { class: 'vset' },
    h('b',null,msg('rows-effect')), btn(msg('rows-glitch'),()=>window.S88PictureBay.open(),{style:{minHeight:'44px'}}),
    ...(follows ? [h('b', null, msg('video-look')), h('select', { class: 'pl-pick', 'data-k': 'v.look', 'aria-label': msg('video-look'), title: film.look ? '' : msg('video-look-because', { why: F.fits(S()).why }), onchange: e => VA({ do: 'video_look', look: e.target.value }) }, F.LOOKS.map(l => h('option', { value: l.id, selected: l.id === look, title: l.why }, l.name))),
      ...field('title', msg('video-title'), film.title ?? first?.text ?? '', v => VA({ do: 'video_words', title: v })), ...field('end', msg('video-last-words'), film.end ?? lastWords?.text ?? '', v => VA({ do: 'video_words', end: v }))] : []),
    h('b', null, msg('video-shape')), choice(msg('video-shape'), Object.entries(shapes), film.shape || 'WIDE', v => VA({ do: 'video_shape', shape: v })),
    h('span', { class: 'vb' }, follows ? btn(msg('video-other-pictures'), rewrite, { 'data-k': 'v.again' }) : btn(msg('rows-follow-music-scenes'), () => VA({ do: 'video_link' })))) }] };
  const c1 = { id: 'vscene', name: nice(sc.name), sections: [{ w: [4, 4, 5], body: h('div', { class: 'vset' }, sc.why && h('p', { class: 'vwhy' }, sc.why), h('b', null, msg('rows-bars')), choice(msg('rows-scene-length'), [2, 4, 8, 16].map(n => [n, n]), vBars(sc), n => VA({ do: 'video_scene_bars', scene: i, bars: n })), h('b', null, msg('rows-comes-in-by')), btn(VP().changeName((sc.trans || {}).mode || 'CUT'), e => changeMenu(e.currentTarget, i)),
    h('span', { class: 'vb' }, btn(msg('rows-add'), () => VA({ do: 'video_scene_add' })), btn(msg('rows-copy'), () => VA({ do: 'video_scene_copy', scene: i })), btn(msg('app-remove'), () => VA({ do: 'video_scene_remove', scene: i }), { disabled: p.scenes.length < 2 }), follows && btn(msg('video-as-it-was-made'), () => VA({ do: 'video_reset' }), { 'data-k': 'v.reset', disabled: !window.S88C.when('film.reset', { i }) }))) }] };
  const c2 = { id: 'vthings', name: msg('rows-in-this-scene'), sections: [{ w: [3, 3, 99], body: h('div', { class: 'vside' }, h('div', { class: 'vthings' }, sc.objects.map(x => h('div', { class: 'vth' }, h('button', { type: 'button', class: 'vpick', 'data-k': 'vt' + x.id, 'aria-pressed': String(x === o), onclick: () => VA({ do: 'video_pick', scene: i, id: x.id }) }, VP().img({ k: 'thing', i, id: x.id }), h('span', null, nice(x.name))), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-pressed': String(x.visible !== false), 'aria-label': msg('rows-show', { name: nice(x.name) }), onclick: () => VA({ do: 'video_thing_show', id: x.id }) }, x.visible !== false ? msg('rows-on') : msg('rows-off')), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('rows-remove', { name: nice(x.name) }), onclick: () => VA({ do: 'video_thing_remove', id: x.id }) }, icon('close', 14))))), h('button', { type: 'button', class: 'pl-b', onclick: e => thingMenu(e.currentTarget, id => VA({ do: 'video_add', id })) }, icon('plus', 14), msg('rows-add-something'))) }] };
  const l = [{ el: stage, w: [5, 6, 7] }, c0, c1, c2]; if (o) { const f = (label, field, max, min = 0) => { let v = Number(o[field]) || 0; const put = () => VA({ do: 'video_thing_set', id: o.id, field, value: v }); return knob({ id: 'v.' + field, label, value: v, min, max, color: GREY, set: (n, id) => { v = n; if (/^(key|def)/.test(id)) put(); }, done: () => { if (v !== o[field]) put(); } }); };
    l.push({ id: 'vthing', name: nice(o.name), sections: [{ w: [3, 3, 3], body: h('div', { class: 'vset' }, o.text != null && o.kind === 'TEXT' && h('input', { class: 'pl-in', style: { 'grid-column': '1 / 3' }, 'aria-label': msg('rows-the-words'), value: o.text, onchange: e => VA({ do: 'video_thing_set', id: o.id, field: 'text', value: e.target.value }) }), ...movesWith(o)), list: [typeof o.speed === 'number' && f(msg('rows-speed'), 'speed', Math.max(200, o.speed)), typeof o.spin === 'number' && f(msg('rows-spin'), 'spin', Math.max(100, o.spin), -100)] }] }); }
  return l;
}
const rewrite = () => VA({ do: 'video_look' });
let frames = 0;
let previewStamp;
/** while a film is made (ui/room-export.js) the pictures' clock is the film's: on, the stage waits */
const film = { on: false };
function drawFrame(bar) { if (film.on || vid !== 2 || U.shut || U.tab !== 'video') return; const c = document.querySelector('.stage'); if (!c) return;
  const stamp = [c,S(),V.vid_sel_scene,V.vid_beat,window.S88VideoPlay?.revision];
  const moving = playing() || rt.previewTrans?.active && performance.now() - rt.previewTrans.startMs < rt.previewTrans.durMs;
  if (!moving && previewStamp && stamp.every((v,i)=>v===previewStamp[i]) && ++frames % 60) return;
  previewStamp = moving ? null : stamp;
  const p = project(), i = clamp(V.vid_sel_scene, 0, p.scenes.length - 1), run1 = playing(), b = run1 ? bar : p.scenes.slice(0, i).reduce((a, x) => a + vBars(x), 0);
  const m = M.tempoMap(S()), beats = vBars(p.scenes[i]) * 4;
  VE().renderFrame(p, { secs: x => m ? m.at(x * 16) : x * 240 / (S().bpm || 120), selScene: i, selObjId: '', scrubFrac: clamp((V.vid_beat || 0) / beats, 0, 0.9999), syncPlayhead: true, playing: run1, songBar: b, previewTrans: rt.previewTrans && rt.previewTrans.active && performance.now() - rt.previewTrans.startMs < rt.previewTrans.durMs ? Object.assign(rt.previewTrans, { progress: (performance.now() - rt.previewTrans.startMs) / rt.previewTrans.durMs }) : null, lyrics: window.S88Video.lyrics(S(), b), audio: { cv: window.S88NewSchool.clock(S(), b), level: clamp(M.masterMeter || 0, 0, 1), scope: null, bins: null, bpm: S().bpm } }, c, null); }

// ======================================================================= what the page asks for
/** the feel that is drawn, if one is, and the tempo with its changes, as lines: [{ bar, val: 0 to 1, to }] */
const feelLine = () => HAS.feel() ? { points: feel.curves[U.feel || 'energy'] || [] } : null;
const tempoLine = () => {
  const { tempo, bpm } = S(), t = tempo || [], [lo, hi] = tempoSpan();
  return { name: Units.bpm(bpm), points: t.map(p => ({ ...p, val: (p.bpm - lo) / (hi - lo) })) };
};
const api = { chordsAlong, feelLine, tempoLine, scenes: () => vid === 2 ? project().scenes.map(q => ({ name: nice(q.name), bars: vBars(q) })) : [], hueOf, transMenu, curve, stretch, laneRow, sayWhat, sayLane, laneKey,
  /** the lines of a track: all of them, or with a pad those of that drum, or with -1 those that are no drum's */
  own: (t, pad) => lanes().filter(l => own(l) && (l.target.track | 0) === t && (pad == null || (l.target.pad ?? -1) === pad)),
  run, rest, played, videoMods, videoReady, drawFrame,
  film, laneMenu, laneFor, opened, show, isOn,
  songLanes: (width, ppb) => [transRow(width, ppb), feelRow(width), tempoRow(width)].filter(Boolean),
  /** The rows over the sounds, at this width. keep: gives a row that is there already, and makes one only when there is none for this
   *  song as it is (ui/daw-tracks.js kept). A row that can take another width stays through a zoom */
  top: (/** @type {number} */ W, /** @type {number} */ ppb, /** @type {boolean} */ all, keep = (/** @type {string} */ _, /** @type {() => Chords} */ make) => make()) => [(all || isOn('chords')) && S().progs.length && chordsKept(W, ppb, keep), (all || isOn('trans')) && transRow(W, ppb), (all || isOn('feel')) && feelRow(W), (all || isOn('tempo')) && tempoRow(W), (all || isOn('video')) && videoRow(W, ppb), ...(U.songLanesOff ? [] : lanes().filter(overOf).map(l => laneRow(l, W)))].filter(Boolean),
  under(t, W, pad = -1) {
    const mine = this.own(t, pad).map(l => laneRow(l, W, 48, pad >= 0));
    return pad >= 0 ? mine : mine.concat(moves().lanes(t).filter(q => q.kind === 'wave').map(q => moves().row(t, q, W)));
  },
  menu: (el, more = []) => menu(el, [{ head: msg('rows-show-along-the-song') }, ...ROWS.map(([id, w]) => ({ label: w(), on: isOn(id), go: () => show(id) })), { head: msg('rows-automation') }, ...[...(S().buses || []).map((_, k) => 'bus' + k), 'master'].map(id => ({ label: g.busName(id), off: !freeOver(id).length, go: () => overMenu(el, id) })), '-',
    { label: msg('rows-all-automation'), on: A.lanesSeen.any(), go: () => window.S88C.exec('auto.show') }, ...more], { label: msg('rows-rows') }) };
return api;
};
})();
