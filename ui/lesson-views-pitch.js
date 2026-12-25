// THE PITCH LESSONS' INSTRUMENT (ui/lesson-room.js draws the lesson round it; what it does is ui/os/app/pitch-room.js): the notes of a
// scale as a ring, one turn an octave, with a free note to slide round it; a string with a finger on it; the beating of two notes
// drawn as their waves add up; and the row as bars to play. The digits play the bars. Its looks: ui/kit/lesson-pitch.css.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const NS = 'http://www.w3.org/2000/svg', C = 200, R = 140, TAU = 2 * Math.PI;
const s = (/** @type {string} */ tag, /** @type {any} */ o, /** @type {any[]} */ ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, String(v)); e.append(...kids.flat().filter(x => x != null)); return e; };
const xy = (/** @type {number} */ r, /** @type {number} */ f) => { const a = (f - 0.25) * TAU; return [C + r * Math.cos(a), C + r * Math.sin(a)]; }, F = (/** @type {number[]} */ q) => q.map(n => n.toFixed(1)).join(' ');
const short = (/** @type {string} */ n) => String(n).replace(/^([A-G])b$/, '$1♭').replace(/ ?sharp/g, '♯').replace(/ ?flat ?(\d)/g, '♭$1').replace(/ ?flat/g, '♭').replace(/#/g, '♯');
const one = (/** @type {number} */ v) => String(Math.round(v * 10) / 10);
/** a note's name in its row. One that has none is counted on past the end */
const nameOf = (/** @type {any} */ n, /** @type {number} */ d) => { const m = n.steps.length; return n.names[((d % m) + m) % m] || String(d + 1); };
const KEYS = '1234567890-=';

/** the ring: the piano's twelve places faint outside it, each note a dot, and how far it is to the next @param {any} n @param {{ gaps: boolean, marks: number[], label: string }} o */
function ring(n, o) {
  const e = s('svg', { viewBox: '0 0 400 400', class: 'pt-svg', role: 'img', 'aria-label': o.label }), per = n.period, at = (/** @type {number} */ c) => (((c % per) + per) % per) / per, many = n.steps.length, oct = Math.abs(per - 1200) < 1, l = n.steps, big = many > 14;
  e.append(s('circle', { cx: C, cy: C, r: R, class: 'pt-turn' }));
  if (oct) for (let i = 0; i < 12; ++i) e.append(s('path', { d: `M${F(xy(R + 7, i / 12))}L${F(xy(R + 14, i / 12))}`, class: 'pt-key' }));
  for (const c of o.marks) e.append(s('path', { d: `M${F(xy(R - 13, at(c)))}L${F(xy(R + 13, at(c)))}`, class: 'pt-aim' }));
  if (n.path) { const p = n.stack.map((/** @type {any} */ q) => xy(R - (n.path.length > 9 ? 10 : 12), at(q.cents))); if (n.path.length) e.append(s('path', { d: 'M' + p.map(F).join('L'), class: 'pt-path' })); }
  if (o.gaps && many > 2 && many <= 13) l.forEach((/** @type {number} */ c, /** @type {number} */ i) => { const to = i + 1 < many ? l[i + 1] : per, d = to - c; if (d / per < 0.035) return; const [x, y] = xy(R - 34, (c + d / 2) / per); e.append(s('text', { x, y, class: 'pt-gap' }, String(Math.round(d)))); });
  // (a chord, or two notes held: the lines between them)
  const held = n.held.concat(n.move == null ? [] : [n.move]); if (!n.path && held.length > 1) e.append(s('path', { d: 'M' + held.map((/** @type {number} */ c) => F(xy(R, at(c)))).join('L') + (held.length > 2 ? 'Z' : ''), class: 'pt-chord', 'data-chord': 1 }));
  const dots = l.map((/** @type {number} */ c, /** @type {number} */ i) => { const [x, y] = xy(R, at(c)), on = s('circle', { cx: x, cy: y, r: big ? 5 : 10, class: 'pt-dot' + (i === n.home ? ' is-home' : '') }); if (i === n.home) e.append(s('circle', { cx: x, cy: y, r: big ? 9 : 16, class: 'pt-home' })); e.append(on);
    const near = l.some((/** @type {number} */ q, /** @type {number} */ k) => k < i && Math.min(Math.abs(q - c), per - Math.abs(q - c)) / per < 0.03);
    if (!big) { const [tx, ty] = xy(near ? R + 40 : R + 23, at(c)), side = tx > C + 45 ? 'start' : tx < C - 45 ? 'end' : 'middle'; e.append(s('text', { x: tx, y: side === 'middle' ? ty + (ty < C ? -5 : 5) : ty, style: 'text-anchor:' + side, class: 'pt-name' }, short(n.names[i] || String(i + 1)))); } return on; });
  const held2 = n.held.map((/** @type {number} */ c) => { const [x, y] = xy(R, at(c)); return s('circle', { cx: x, cy: y, r: 14, class: 'pt-held' }); }); if (!big || n.move != null) e.append(...held2);
  const hand = s('circle', { r: 15, class: 'pt-hand' }), mid = s('text', { x: C, y: C - 6, class: 'pt-mid' }), sub = s('text', { x: C, y: C + 24, class: 'pt-sub' }), tie = /** @type {any} */ (e.querySelector('[data-chord]')); if (n.move != null) e.append(hand); e.append(mid, sub);
  return { e, at, tick(/** @type {any} */ now, /** @type {string} */ a, /** @type {string} */ b) {
    dots.forEach((/** @type {any} */ d, /** @type {number} */ i) => { const on = [...now.lit].some((/** @type {number} */ k) => ((k % many) + many) % many === i); if (d._on !== on) { d._on = on; d.classList.toggle('is-lit', on); d.setAttribute('r', on ? big ? 9 : 14 : big ? 5 : 10); } });
    if (now.move != null && /** @type {any} */ (hand)._at !== now.move) { /** @type {any} */ (hand)._at = now.move; const [x, y] = xy(R, at(now.move)); hand.setAttribute('cx', x.toFixed(1)); hand.setAttribute('cy', y.toFixed(1)); if (tie) tie.setAttribute('d', 'M' + now.held.concat(now.move).map((/** @type {number} */ c) => F(xy(R, at(c)))).join('L') + (now.held.length > 1 ? 'Z' : '')); }
    if (mid.textContent !== a) mid.textContent = a; if (sub.textContent !== b) sub.textContent = b;
  } };
}

/** how two notes add up over two seconds: every swelling is a beat @param {number} rate a second */
function wave(rate) {
  const w = 600, h = 56, half = h / 2, top = [], low = []; for (let x = 0; x <= w; x += 2) { const t = x / w * 2, a = rate < 0.12 ? 1 : 0.12 + 0.88 * Math.abs(Math.cos(Math.PI * rate * t)); top.push([x, half - a * 24]); low.push([x, half + a * 24]); }
  return s('svg', { viewBox: `0 0 ${w} ${h}`, class: 'pt-wave', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: 'M' + top.concat(low.reverse()).map(F).join('L') + 'Z' }), s('path', { d: `M${w / 2} 0V${h}`, class: 'pt-sec' }));
}

root.S88LessonRoom.views.pitch = (/** @type {any} */ c) => {
  const { h, A, U, live, ex, w } = c, Room = A.pitchRoom, shelf = w.S88World;
  const ringBox = h('div.pt-ring', null), string = h('div.pt-string', null), beat = h('div.pt-beats', null), picks = h('div.pt-row', { role: 'group', 'aria-label': msg('lesson-pitch-tunings') }), homes = h('div.pt-row', { role: 'group', 'aria-label': msg('lesson-pitch-home') }), acts = h('div.pt-row', null), chords = h('div.pt-chords', { role: 'group', 'aria-label': msg('lesson-pitch-chords') }), tells = h('div.pt-tells', null), dials = h('div.pt-set', null), bars = h('div.pt-bars', { role: 'group', 'aria-label': msg('lesson-pitch-bars') }), mine = h('div.pt-row.pt-mine', null), keep = h('div.pt-row', null);
  const hands = h('div.pt-hands', null, mine, chords, dials, bars), el = h('div.pt', null, ringBox, string, h('div.pt-side', null, picks, homes, acts, tells, beat, hands, keep));
  /** @type {any} */ let pic = null, line = null, dial = null; const hide = (/** @type {any} */ e, /** @type {boolean} */ on) => { if (e.hidden !== on) e.hidden = on; };
  /** draw a group again, and leave the hand where it was */
  const again = (/** @type {HTMLElement} */ box, /** @type {any[]} */ kids) => { const k = box.contains(document.activeElement) ? [...box.querySelectorAll('button')].indexOf(/** @type {any} */ (document.activeElement)) : -1; box.replaceChildren(...kids); if (k >= 0) { const b = box.querySelectorAll('button')[k]; if (b) b.focus(); } };
  const button = (/** @type {string} */ text, /** @type {() => void} */ go, /** @type {any} */ o = {}) => h('button.pt-b' + (o.cls || ''), { type: 'button', disabled: !!o.off, 'aria-pressed': o.on == null ? undefined : String(!!o.on), 'data-is': o.is, onclick: go }, text);
  const slider = (/** @type {string} */ name, /** @type {number[]} */ r, /** @type {number} */ by, /** @type {() => number} */ get, /** @type {(v: number) => void} */ put, /** @type {(v: number) => string} */ txt) => {
    const f = h('div.ln-dial', null), spec = () => { const v = Math.round(get() / by) * by; return { control: 'slider', lbl: '', lo: r[0], hi: r[1], step: by, val: v, def: r[0], txt: txt(v), opts: { name, vertical: false, length: Math.min(420, Math.max(220, (el.clientWidth || 340) - 40)) } }; };
    root.S88HwControls.attachControl(f, spec(), { update: (/** @type {number} */ v) => put(v), format: txt }); return { f, name, paint: () => { const q = spec(); live(f, q.val + q.txt, () => f.updateInfoSpec(q)); } };
  };
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !el.isConnected || U.room.phase === 'show') return; const on = /** @type {any} */ (e.target); if (on && on.closest && on.closest('input:not([type=range]), textarea, select, [contenteditable]')) return;
    const k = KEYS.indexOf(e.key); if (k < 0) return; const b = /** @type {any} */ ((bars.hidden ? chords : bars).querySelectorAll('button')[k]); if (!b || b.closest('[hidden]')) return; e.preventDefault(); b.click(); };
  document.addEventListener('keydown', key);
  // the free note, slid by its dot: round the ring, and never more than half a turn at once
  ringBox.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { const n = Room.now(); if (n.move == null || U.room.phase === 'show' || !pic) return; const q = pic.e.getBoundingClientRect(), k = 400 / q.width, x = (e.clientX - q.left) * k, y = (e.clientY - q.top) * k, [hx, hy] = xy(R, pic.at(n.move)); if (Math.hypot(x - hx, y - hy) > 38) return;
    e.preventDefault(); ringBox.setPointerCapture(e.pointerId); const go = (/** @type {PointerEvent} */ v) => { const now = Room.now(), b = pic.e.getBoundingClientRect(), f = (Math.atan2(v.clientY - b.top - b.height / 2, v.clientX - b.left - b.width / 2) / TAU + 1.25) % 1; let d = f * now.period - ((now.move % now.period) + now.period) % now.period; if (d > now.period / 2) d -= now.period; if (d < -now.period / 2) d += now.period; ex('tune.move', { cents: Math.round((now.move + d) * 2) / 2 }); };
    const end = () => { ringBox.removeEventListener('pointermove', go); ringBox.removeEventListener('pointerup', end); ringBox.removeEventListener('pointercancel', end); }; ringBox.addEventListener('pointermove', go); ringBox.addEventListener('pointerup', end); ringBox.addEventListener('pointercancel', end); });
  /** the string, its bridge on the right: the part that sounds shakes, and a light touch leaves it shaking in equal parts */
  const drawString = (/** @type {any} */ n, /** @type {any} */ st) => {
    const L = 20, W = 560, y = 74, part = st.touching ? 1 : n.string || 1, x0 = L + W * (1 - part), loops = n.touch || 1, e = s('svg', { viewBox: '0 0 600 150', class: 'pt-svg', role: 'img', 'aria-label': n.touch ? msg('lesson-pitch-string-parts', { n: loops }) : msg('lesson-pitch-string', { n: Math.round(part * 100) }) });
    e.append(s('path', { d: `M${L} 34V114M${L + W} 34V114`, class: 'pt-post' }));
    for (const q of st.guides || []) { const x = L + W * (1 - q[0] / q[1]); e.append(s('path', { d: `M${x} 118V126`, class: 'pt-tick' }), s('text', { x, y: 142, class: 'pt-tick-n' }, q[0] + '/' + q[1])); }
    if (x0 > L) e.append(s('path', { d: `M${L} ${y}H${x0}`, class: 'pt-rest' })); const seg = (L + W - x0) / loops, size = Math.max(10, 30 / Math.sqrt(loops));
    for (let k = 0; k < loops; ++k) { const a = x0 + seg * k, b = a + seg, m = (a + b) / 2; e.append(s('path', { d: `M${a} ${y}Q${m} ${y - size * 2} ${b} ${y}Q${m} ${y + size * 2} ${a} ${y}Z`, class: 'pt-shake' })); if (k) e.append(s('circle', { cx: a, cy: y, r: 5, class: 'pt-node' })); }
    if (st.touching ? n.string < 0.97 : part < 0.995) { const x = st.touching ? L + W * n.string : x0; e.append(s('path', { d: `M${x} ${y - 48}V${y - 8}`, class: 'pt-finger' }), s('circle', { cx: x, cy: y - 8, r: 9, class: 'pt-hand' })); }
    return e;
  };
  const reach = (/** @type {PointerEvent} */ e) => { const st = c.step() || {}; if (U.room.phase === 'show') return; const b = string.getBoundingClientRect(), f = Math.max(0, Math.min(1, ((e.clientX - b.left) / b.width * 600 - 20) / 560)); if (st.touching) ex('tune.touch', { at: f }); else ex('tune.finger', { at: Math.round((1 - f) * 1000) / 1000 }); };
  string.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (!(/** @type {any} */ (e.target)).closest('svg')) return; reach(e); if ((c.step() || {}).touching) return; string.setPointerCapture(e.pointerId); const end = () => { string.removeEventListener('pointermove', reach); string.removeEventListener('pointerup', end); string.removeEventListener('pointercancel', end); }; string.addEventListener('pointermove', reach); string.addEventListener('pointerup', end); string.addEventListener('pointercancel', end); });
  return { el, add: () => Room.made(), close: () => document.removeEventListener('keydown', key), paint() {
    const n = Room.now(), st = c.step() || {}, fin = !!U.room.finished, busy = U.room.phase === 'show', write = !!st.write && !fin, strung = n.string != null;
    hide(ringBox, strung); hide(string, !strung);
    if (strung) live(string, [n.string, n.touch, st.touching, JSON.stringify(st.guides)].join(), () => string.replaceChildren(drawString(n, st)));
    else {
      live(ringBox, [n.id, n.path, n.steps.join(), n.home, n.held.join(), n.move != null, U.room.step].join('|'), () => { pic = ring(n, { gaps: !!st.gaps, marks: st.marks || [], label: msg('lesson-pitch-ring', { name: n.name || n.names.map(short).join(' '), n: n.steps.length }) }); ringBox.replaceChildren(pic.e); });
      const last = n.stack[n.stack.length - 1], tell = st.far && n.path; pic.tick(n, n.move != null ? one(n.move - (n.held[0] || 0)) : tell ? (last.far > 0.05 ? '+' : last.far < -0.05 ? '−' : '') + one(Math.abs(last.far)) : '', n.move != null ? msg('lesson-pitch-cents') : tell ? Math.abs(last.far) < 0.35 ? msg('lesson-pitch-meets') : msg(last.far > 0 ? 'lesson-pitch-over' : 'lesson-pitch-under') : '');
    }
    // the beating
    const two = n.pairs.filter((/** @type {any} */ p) => p.beat && (n.move != null || n.chords.length > 0)), quiz = !!st.tell && !fin; hide(beat, !two.length || quiz || strung);
    live(beat, two.map((/** @type {any} */ p) => p.beat.rate.toFixed(1) + p.beat.of).join() + quiz, () => beat.replaceChildren(...two.map((/** @type {any} */ p) => { const r = p.beat.rate, [a, b] = p.beat.of; return h('div.pt-beat' + (r < 0.4 ? '.is-still' : ''), null, h('p.pt-of', null, h('b', null, r < 0.4 ? msg('lesson-pitch-still') : r > 14 ? msg('lesson-pitch-rough') : msg('lesson-pitch-beats', { n: one(r) })), h('span', null, msg('lesson-pitch-ratio', { a, b }))), wave(Math.min(r, 24))); })));
    // what this step lets you change
    const pick = !fin && st.pick || []; hide(picks, !pick.length); live(picks, pick.join() + n.id + busy, () => again(picks, pick.map((/** @type {string} */ id) => { const x = shelf.get(id); return button(x ? x.name : id, () => ex('tune.use', { id }), { on: id === n.id, off: busy, is: id }); })));
    const from = !fin && st.homes || []; hide(homes, !from.length); live(homes, from.join() + n.home + n.names.join() + busy, () => again(homes, [h('span.lv-lbl', null, msg('lesson-pitch-home')), ...from.map((/** @type {number} */ k) => button(short(n.names[k] || String(k + 1)), () => ex('tune.home', { k }), { on: k === n.home, off: busy, is: 'home' + k }))]));
    const stack = !fin && st.stack || ''; hide(acts, !stack && !(st.shifts && !fin)); live(acts, [stack, st.shifts, n.path, n.shift, busy, fin].join(), () => again(acts, [
      ...(stack ? [button(msg('lesson-pitch-up'), () => ex('tune.up'), { off: busy, is: 'up', cls: '.pt-main' }), ...(stack === 'both' ? [button(msg('lesson-pitch-down'), () => ex('tune.down'), { off: busy, is: 'down', cls: '.pt-main' })] : []), button(msg('lesson-pitch-less'), () => ex('tune.less'), { off: busy || !n.path, is: 'less' })] : []),
      ...(st.shifts ? [button(msg('lesson-pitch-lower'), () => ex('tune.shift', { by: -1 }), { off: busy || !n.shift, is: 'lower' }), button(msg('lesson-pitch-higher'), () => ex('tune.shift', { by: 1 }), { off: busy, is: 'higher' }), h('span.lv-note', null, msg('lesson-pitch-from', { name: short(n.names[n.shift] || String(n.shift + 1)) }))] : [])]));
    hide(tells, !quiz); live(tells, [quiz, n.hearing, n.told, n.missed, busy].join(), () => again(tells, [...[0, 1].map(k => h('div.pt-tell' + (n.hearing === k ? '.is-on' : ''), null, button(msg(k ? 'lesson-pitch-second' : 'lesson-pitch-first'), () => ex('tune.hear', { k }), { on: n.hearing === k, off: busy, is: 'hear' + k }), button(msg('lesson-pitch-this'), () => ex('tune.tell', { k }), { off: busy, is: 'tell' + k, cls: '.pt-main' }))), h('p.lv-note', { role: 'status' }, n.missed ? msg('lesson-pitch-other') : '')]));
    const some = !fin && !quiz && n.move == null && !st.size ? n.chords : []; hide(chords, !some.length); live(chords, some.map((/** @type {any} */ q) => q.name).join() + n.chord + busy + write, () => again(chords, some.map((/** @type {any} */ q, /** @type {number} */ k) => button(short(q.name), () => ex('tune.chord', { k }), { on: write ? undefined : k === n.chord, off: busy, is: 'chord' + k, cls: '.pt-ch' }))));
    // the bars, longer where they are lower
    const row = !fin && st.bars && !n.chords.length ? n.bars : []; hide(bars, !row.length);
    live(bars, [row.join(), n.names.join(), n.steps.join(), n.home, busy].join('|'), () => again(bars, row.map((/** @type {number} */ d, /** @type {number} */ i) => { const name = nameOf(n, d), b = h('button.pt-bar', { type: 'button', disabled: busy, 'data-bar': d, style: `--high:${(100 - 46 * i / Math.max(8, row.length)).toFixed(0)}%`, 'aria-label': name }, h('b', null, short(name)), row.length <= KEYS.length + 1 && KEYS[i] ? h('small', { 'aria-hidden': 'true' }, msg('lesson-pitch-key', { key: KEYS[i] })) : null);
      b.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => { if (e.button) return; b._p = Date.now(); ex('tune.play', { k: d }); }); b.addEventListener('click', () => { if (!b._p || Date.now() - b._p > 700) ex('tune.play', { k: d }); b._p = 0; }); return b; })));
    for (const b of /** @type {any} */ (bars.children)) { const on = n.lit.has(+b.dataset.bar); if (b._on !== on) { b._on = on; b.classList.toggle('is-lit', on); } }
    bars.classList.toggle('is-many', row.length > 9); bars.classList.toggle('is-most', row.length > 14); el.classList.toggle('is-tight', two.length > 0 && n.chords.length > 4); el.classList.toggle('is-full', write || quiz || row.length > 9 || two.length > 0);
    // your tune so far
    hide(mine, !write); live(mine, write + JSON.stringify(n.line) + n.names.join() + busy, () => again(mine, [h('div.pt-tune', { 'aria-label': msg('lesson-pitch-tune') }, ...(n.line.length ? n.line.map((/** @type {any} */ q) => { const ch = q.d.length > 1 && n.chords.find((/** @type {any} */ x) => x.notes.join() === q.d.join()); return h('span', null, short(ch ? ch.name : nameOf(n, q.d[0]))); }) : [h('em', null, msg('lesson-pitch-empty'))])), button(msg('lesson-pitch-less'), () => ex('tune.less'), { off: busy || !n.line.length, is: 'back' })]));
    // the one bar to slide
    const slide = fin || quiz ? '' : strung && !st.touching ? 'finger' : strung ? 'touch' : n.move != null ? 'move' : st.size ? 'size' : ''; hide(dials, !slide);
    live(dials, [U.room.step, slide, el.clientWidth < 500].join(), () => { let place = 0.4; dial = slide === 'finger' ? slider(msg('lesson-pitch-finger'), [20, 100], 0.5, () => (Room.now().string || 1) * 100, v => ex('tune.finger', { at: v / 100 }), v => msg('lesson-pitch-long', { n: one(v) }))
      : slide === 'touch' ? slider(msg('lesson-pitch-where'), [5, 95], 0.5, () => { const q = Room.now(); return q.touch || q.string < 0.96 ? q.string * 100 : place * 100; }, v => { place = v / 100; ex('tune.touch', { at: place }); }, v => msg('lesson-pitch-along', { n: one(v) }))
      : slide === 'move' ? slider(msg('lesson-pitch-note'), n.range, 0.5, () => Room.now().move, v => ex('tune.move', { cents: v }), v => msg('lesson-pitch-n-cents', { n: one(v - (n.held[0] || 0)) }))
      : slide === 'size' ? slider(msg('lesson-pitch-size'), [690, 706], 0.1, () => Room.now().fifth, v => ex('tune.size', { cents: v }), v => msg('lesson-pitch-n-cents', { n: one(v) })) : null;
      dials.replaceChildren(...(dial ? [h('p.lv-lbl', { 'aria-hidden': 'true' }, dial.name), dial.f] : [])); }); if (dial && slide) dial.paint();
    const give = fin || !!st.keep; hide(keep, !give); live(keep, String(give) + n.taken, () => { const b = c.kit.button(msg('lesson-pitch-add'), () => { c.add(); ex('tune.keep'); }, { main: true, icon: 'plus' }); keep.replaceChildren(b, h('span.lv-note', { role: 'status' }, n.taken ? msg('lesson-pitch-added') : '')); });
    const none = [mine, chords, dials, bars].every(q => q.hidden); hide(hands, none);
  } };
};
})(window);
