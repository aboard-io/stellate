// A DRUM MACHINE'S STEPS ON ITS PANEL (docs/CLASSICS.md): sixteen buttons for the voice in hand, and a window with all of its
// voices. As on a line machine's panel (classic-line.js) there is no other sequencer: a step is a note of the track's own
// pattern, in the piano roll a moment later, and the other way round.
//
//   R.read(pattern, voices)            for each voice, its steps: null, or {a: accent, r: how often it is struck, was: the note}
//   R.lane(o), R.bind(el, o), R.tick   drawn, and their hands. O says which machine: { track, unit, name, machine }. UNIT is its id
//                                      in the rack on that track (ui/os/core/rack-tracks.js), so two of a kind in one rack
//                                      are two: each has its beat, its kit, and its voice, page and accents in hand
//   R.run(o, id, args), R.face(o)      a command done to that one, and what CL.html is given of it
(function (root) {
'use strict';
const PT = () => root.S88Parts, HW = () => root.S88HwControls, M = () => root.S88, H = () => root.S88Hosts, DM = () => root.S88DrumMachines, CL = () => root.S88Classics;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), px = v => String(Math.round(v * 100) / 100), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PER = 16, ACCENT = -1, LENGTHS = [8, 12, 16, 24, 32, 48, 64], padOf = (n, voices) => ((n % voices) + voices) % voices, KEY = 36; // (in a pattern a note is its pad's number; a key counts from 36)

function read(pat, voices) {
  const out = Array.from({ length: voices }, () => Array(pat.len).fill(null));
  for (const q of pat.notes) if (q.s < pat.len) out[padOf(q.n, voices)][q.s] = { a: q.a ? 1 : 0, r: q.r || 1, was: q };
  return out;
}
const accented = (pat, s) => { const here = pat.notes.filter(q => q.s === s); return here.length > 0 && here.every(q => q.a); };
// ======================================================================= the steps, drawn
/** what is set on a panel and is no part of the song: the voice in hand, the page, accents on steps with nothing on them yet. Each machine's own */
const states = new Map(), stateOf = o => { const k = o.track + '|' + (o.unit || ''); let q = states.get(k); if (!q) states.set(k, q = { voice: 0, page: 0, mode: 'hit', struck: null, wait: new Set(), seen: null, drawn: '' }); return q; };
/** accents that wait for a hit wait in the pattern they were put in, and in no other */
const waits = o => { const s = stateOf(o), p = pattern(o).p; if (s.of !== p) { s.of = p; s.wait.clear(); } };
/** the page with STEP on it: sixteen steps, and which eight of them on a phone's card */
const turnTo = (state, step) => { state.page = Math.floor(step / PER); state.half = step % PER >> 3; };
const RT = () => root.S88RackTracks, inner = o => !!o.unit && !o.tr && o.unit !== RT().front(M().song, o.track);
/** the machine's own track, as it is anywhere */
const trackOf = o => o.tr || (o.unit ? RT().seen(M().song, o.track, o.unit) : M().song).tracks[o.track];
const pattern = o => { const tr = trackOf(o), p = clamp(tr.cur || 0, 0, tr.patterns.length - 1); return { tr, p, pat: tr.patterns[p] }; };
/** the same beat, whatever else of the track has changed */
const still = (a, b) => a === b || !!a && !!b && a.notes === b.notes && a.lanes === b.lanes && a.len === b.len && a.name === b.name;
/** a command on the machine, and on the pattern shown here. Which pattern plays, and how long it is, is everybody's in the rack */
const run = (o, id, args, how) => { const at = { at: { track: o.track, pattern: pattern(o).p } }; return inner(o) && !/^pattern\./.test(id) ? root.S88C.exec('rack.inside', { name: o.name, run: id, args }, { ...how, ...at }) : root.S88C.exec(id, args, { ...how, ...at }); };
const word = (t, x, y, o = {}) => root.S88ClassicLine.word(t, x, y, o), button = o => root.S88ClassicLine.button(o);
// ---- what a press does to a step: the hit itself, its accent, how likely it is, how often it is struck, its own tune (ui/os/app/drum-steps.js)
const MODES = ['hit', 'accent', 'chance', 'roll', 'tune'], msg = (k, a) => root.S88L10n.t(k, a), modeWord = m => msg('drum-mode-' + m), tuneOf = (pat, k, s) => (k < 0 ? 0 : root.S88App.drumSteps.tuneOf(pat, k, s)), signed = v => (v > 0 ? '+' : '') + v;
/** what a step has besides its hit, in words for its name and in signs for its key */
const extras = (pat, k, i, q) => { if (!q) return []; const t = tuneOf(pat, k, i), n = q.was; return [n.f ? 'FLAM' : '', q.r > 1 ? '×' + q.r : '', n.p < 100 ? n.p + '%' : '', t ? signed(t) : ''].filter(Boolean); };
/** o: {track, machine, order (the voices as the panel has them), x, y, left, col, row, colours: [four], ink: {on, accent, off, beat}, caps: {on, off}, shape} */
function lane(o) {
  waits(o);
  if (o.fold) return root.S88DrumBench.steps(o);
  const state = stateOf(o), { tr, p, pat } = pattern(o), V = o.machine.voices, n = M().padsOf(tr), all = read(pat, n), pages = Math.ceil(pat.len / PER), ink = [], out = [], over = [], glass = []; state.page = clamp(state.page, 0, pages - 1); if (state.voice >= V.length) state.voice = 0;
  const from = state.page * PER, col = o.col, L = o.left, row = o.row, order = o.order, wT = 14, wH = order.length * row + 6, yL = wT + wH + 12, yS = yL + 16;
  // the window: every voice of these sixteen steps
  let marks = '';
  order.forEach((k, r) => {
    const y = wT + 3 + r * row, on = k === state.voice; if (on) marks += `<rect x="${L - 34}" y="${px(y)}" width="${PER * col + 38}" height="${row}" class="cl-row"/>`;
    glass.push(word(V[k][1], L - 10, y + row / 2 + 1.8, { anchor: 'end', size: 4.4 }));
    for (let c = 0; c < PER && from + c < pat.len; ++c) { const s = all[k][from + c], x = L + c * col, w = col - 5; marks += `<rect x="${px(x + 2.5)}" y="${px(y + 1.4)}" width="${px(s && s.a ? w : s ? w * 0.72 : 2.4)}" height="${px(row - 2.8)}" rx="1" class="${s ? s.a ? 'is-hard' : 'is-on' : 'is-off'}${c % 4 ? '' : ' is-beat'}"/>`; }
  });
  out.push(`<div class="cl-plate cl-inset cl-window ${PT().metal('satin')}" style="left:${L - 36}px;top:${wT}px;width:${PER * col + 42}px;height:${wH}px;${PT().plate(o.glass || '#131417', 4, 'satin')}"></div>`);
  out.push(`<svg class="cl-map" data-cl-map aria-hidden="true" style="top:0;left:0;width:${L + PER * col + 6}px;height:${wT + wH}px;clip-path:inset(0 0 0 ${L - 36}px)"><rect class="cl-head" data-cl-head x="0" y="${wT + 1}" width="${col}" height="${wH - 2}" visibility="hidden"/>${marks}</svg>`);
  // the sixteen
  const V0 = state.voice === ACCENT ? null : V[state.voice], mine = V0 ? all[state.voice] : null, name = V0 ? V0[0] : 'ACCENT';
  for (let c = 0; c < PER; ++c) {
    const i = from + c, x = L + c * col, mid = x + col / 2, there = i < pat.len, on = there && (mine ? !!mine[i] : accented(pat, i) || state.wait.has(i)), hard = !!(mine && mine[i] && mine[i].a), cap = o.colours[Math.floor(c / 4) % 4];
    out.push(`<i class="pt-lamp cl-run${on ? ' is-lit' : ''}" data-cl-lamp="${i}" data-on="${on ? 1 : 0}" style="left:${px(mid - 5)}px;top:${yL}px;--v:${on ? 0.8 : 0};${PT().lamp('#ff2a1a')}" aria-hidden="true"></i>`);
    out.push(`<button type="button" class="cl-pad${o.tile ? ' is-tile' : ''}${on ? ' is-on' : ''}" data-cl-step="${i}" aria-pressed="${on}" aria-label="${esc([`${name} step ${i + 1}`, hard ? 'accented' : '', ...(mine ? extras(pat, state.voice, i, mine[i]) : [])].filter(Boolean).join(', '))}"${there ? '' : ' disabled'} style="left:${px(mid - (o.tile ? 29 : 17))}px;top:${yS + (o.tile ? 2 : 0)}px;--cap:${cap};--pt-at:${PT().ink(o.tile ? 'cl-tile' : 'cl-pad', cap)}"></button>`);
    if (mine) { const l = extras(pat, state.voice, i, mine[i]); l.forEach((t, j) => over.push(word(t, mid, yS + 25 + (j - (l.length - 1) / 2) * 7.4, { size: l.length > 2 ? 3.8 : 4.4 }))); }
    ink.push(word(String(i + 1), mid, yS + 56, { size: 5 }));
  }
  if (from + PER > pat.len) ink.push(`<path class="cl-end" d="M${L + (pat.len - from) * col},${yL}V${yS + 50}"/>`);
  // the pattern, down the left
  const small = (x, y, attr, label, what, more = {}) => { const way = /pat([-+])"$/.exec(attr); if (way) ink.push(`<path class="cl-way" d="${way[1] === '-' ? `M${x + 13.8},${y + 8.6}l-3.6,3.4l3.6,3.4` : `M${x + 10.2},${y + 8.6}l3.6,3.4l-3.6,3.4`}"/>`); if (/new/.test(attr)) ink.push(`<path class="cl-way" d="M${x + 12},${y + 8.4}v7.2m-3.6,-3.6h7.2"/>`);
    out.push(button({ x, y, attr, name: what, cap: o.caps.off, ...more })); if (label) ink.push(word(label, x + 28, y + 14, { anchor: 'start', size: 5 })); };
  const X = 14; ink.push(word('PATTERN', X, wT + 10, { anchor: 'start', size: 4.6 })); small(X - 4, wT + 16, 'data-cl-do="pat-"', '', 'The pattern before', { off: p < 1 }); ink.push(word(tr.patterns.length > 1 ? `${pat.name} ${p + 1}/${tr.patterns.length}` : pat.name, X + 46, wT + 30, { size: 6 }));
  small(X + 72, wT + 16, p < tr.patterns.length - 1 ? 'data-cl-do="pat+"' : 'data-cl-do="new"', '', p < tr.patterns.length - 1 ? 'The next pattern' : 'A new pattern');
  small(X - 4, wT + 50, 'data-cl-do="len"', pat.len + ' STEPS', pat.len + ' steps', { tip: 'Press for the next of 8, 12, 16, 24, 32, 48 and 64' });
  small(X - 4, wT + 78, 'data-cl-do="page"', `${from + 1}-${Math.min(pat.len, from + PER)}`, `Steps ${from + 1} to ${Math.min(pat.len, from + PER)}`, { tip: 'The next sixteen', off: pages < 2 });
  small(X - 4, wT + 106, 'data-cl-do="clear"', 'CLEAR', 'Clear ' + name, { tip: 'Clears ' + name + ' from the pattern' });
  if (o.flam) small(X - 4, wT + 134, 'data-cl-do="flam"', 'FLAM', 'Flam', { press: !!state.flam, on: !!state.flam, cap: state.flam ? o.caps.on : o.caps.off, tip: 'A step pressed now is struck twice, FLAM apart' });
  MODES.forEach((m, i) => small(X + 104, wT + 2 + i * 27, `data-cl-mode="${m}"`, modeWord(m).toUpperCase(), modeWord(m), { press: state.mode === m, on: state.mode === m, cap: state.mode === m ? o.caps.on : o.caps.off, tip: msg('drum-mode-' + m + '-tip') }));
  ink.push(word(name, L - 44, yS + 24, { anchor: 'end', size: 7 })); ink.push(word('STEPS', L - 44, yS + 36, { anchor: 'end', size: 4.6 }));
  const lit = `--on:${o.ink.on};--hard:${o.ink.accent};--off:${o.ink.off};`;
  return `<div class="cl-lane cl-drums" style="left:${o.x}px;top:${o.y}px;width:${L + PER * col + 10}px;height:${yS + 62}px;${lit}" role="group" aria-label="The pattern's steps">${out.join('')}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg><svg class="pt-ink cl-glass" aria-hidden="true">${glass.join('')}</svg>${over.length ? `<svg class="pt-ink cl-over" aria-hidden="true">${over.join('')}</svg>` : ''}</div>`;
}
const playing = () => !!(M().status && M().status.transport && M().status.transport.playing);
const strike = (o, k, vel = 100) => { stateOf(o).struck = { k, at: performance.now(), v: vel }; if (M().start) M().start(); const n = KEY + k, t = o.track, own = f => (inner(o) ? RT().aim(t, o.unit, f) : f()); own(() => M().noteOn(t, n, vel)); setTimeout(() => own(() => M().noteOff(t, n)), 60); };

function bind(el, o) {
  const box = el.querySelector('.cl-lane'); if (!box) return; const state = stateOf(o), map = box.querySelector('[data-cl-map]');
  const redraw = () => root.S88Type.at(box, again), again = () => { const a = document.activeElement, keep = a && box.contains(a) ? [...a.attributes].filter(x => /^data-(cl|db)-/.test(x.name)).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('') : '', n = document.createElement('div'); state.seen = pattern(o).pat; n.innerHTML = lane(o); el.querySelector('.cl-lane').replaceWith(n.firstChild); bind(el, o); voices(el, o);
    if (keep) { const b = el.querySelector('.cl-lane ' + keep); if (b) b.focus({ preventScroll: true }); } };
  o.redraw = state.redraw = redraw; state.seen = pattern(o).pat;
  const set = (k, s, on, merge) => {
    const { tr, pat } = pattern(o);
    if (k === ACCENT) { if (on) state.wait.add(s); else state.wait.delete(s); if (pat.notes.some(q => q.s === s)) { state.wait.delete(s); run(o, 'drum.accentStep', { s, on }, { label: 'ACCENT', merge }); } return; }
    const more = state.wait.has(s) ? { a: 1 } : {}; if (on) state.wait.delete(s); if (state.flam && on) more.f = DM().flamOf(tr); if (on && !more.a && accented(pat, s)) more.a = 1; run(o, 'drum.hit', { pad: k, s, on, ...more }, { label: o.machine.voices[k][0], merge }); if (on && !playing()) strike(o, k, more.a ? 120 : 96);
  };
  const isOn = (k, s) => { const { tr, pat } = pattern(o); return k === ACCENT ? accented(pat, s) || state.wait.has(s) : (x => !!x && (!state.flam || !!x.was.f))(read(pat, M().padsOf(tr))[k][s]); }; // (with FLAM in hand a step is on when it is a flam)
  /** a hole of a card says which drum's it is (ui/kit/drum-bench.js) */
  const own = b => { if (b.dataset.clPad != null) state.voice = +b.dataset.clPad; };
  // a press turns a step; drawn across, the others are made as the first was. All one step back
  const card = !!(o.bench && o.bench.card); let drag = null; const paint = (k, s) => { if (!drag || drag.done.has(k + ':' + s) || s >= pattern(o).pat.len) return; drag.done.add(k + ':' + s); if (isOn(k, s) === drag.on) return; set(k, s, drag.on, drag.merge); const b = box.querySelector(`[data-cl-step="${s}"]${card ? `[data-cl-pad="${k}"]` : ''}`); if (b) b.classList.toggle('is-on', drag.on); /* (seen at once) */ };
  const cell = ev => { const r = map.getBoundingClientRect(), k = r.width / parseFloat(map.style.width), x = (ev.clientX - r.left) / k - o.left, y = (ev.clientY - r.top) / k - 17, c = Math.floor(x / o.col), v = Math.floor(y / o.row); return v < 0 || v >= o.order.length ? null : { k: o.order[v], s: c >= 0 && c < PER ? state.page * PER + c : -1 }; };
  const begin = (ev, k, s, where) => {
    if (ev.button) return; ev.preventDefault(); const wait = new Set(state.wait), up = () => { drag = null; redraw(); };
    // (the finger that began it, and no other; Escape or a second finger, and none of it has been: ui/kit/hold.js)
    if (!root.S88Hold.start(ev, { move: e => { const at = where(e); if (at) paint(at.k, at.s); }, end: up, cancel: () => { state.wait = wait; up(); } })) return;
    drag = { on: !isOn(k, s), done: new Set(), merge: 'drums ' + o.track + ' ' + (o.unit || '') + ' ' + Date.now() }; paint(k, s);
  };
  /** the step under a hand. (Off the window, behind a synth in the room, the browser finds nothing: then by where each lies) */
  const stepAt = e => { const q = document.elementFromPoint(e.clientX, e.clientY); return q ? q.closest('[data-cl-step]') : !box.closest('.rs-stage') ? null : [...box.querySelectorAll('[data-cl-step]')].find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }); };
  const press = ev => {
    const b = ev.target.closest('[data-cl-step]');
    if (b && !b.disabled) { own(b); b.focus({ preventScroll: true }); if (ev.altKey) { ev.preventDefault(); one(+b.dataset.clStep); return; } if (other()) { if (!ev.button) { ev.preventDefault(); work(+b.dataset.clStep, ev); } return; } begin(ev, state.voice, +b.dataset.clStep, e => { const d = stepAt(e); return d && { k: d.dataset.clPad == null ? state.voice : +d.dataset.clPad, s: +d.dataset.clStep }; }); return; }
    if (map && map.contains(ev.target)) { const at = cell(ev); if (!at) return; if (at.s < 0 || at.s >= pattern(o).pat.len) { pick(at.k); return; } state.voice = at.k; begin(ev, at.k, at.s, e => { const q = cell(e); return q && q.s >= 0 ? q : null; }); }
  };
  // (a finger that goes up or down over a bench's steps scrolls the page; across, or when it has rested, it draws. TUNE is pulled up and down, so there it has the step at once)
  if (o.fold && state.mode !== 'tune') root.S88Hold.over(box, press, ev => { if (ev.target.closest('[data-cl-step]')) { press({ ...tapOf(ev), pointerType: 'touch' }); root.S88Hold.finish(ev); } });
  else { box.addEventListener('pointerdown', press); if (o.fold) box.addEventListener('touchstart', ev => { if (ev.target.closest('[data-cl-step]')) ev.preventDefault(); }, { passive: false }); }
  const tapOf = ev => ({ pointerId: ev.pointerId, button: 0, clientX: ev.clientX, clientY: ev.clientY, target: ev.target, preventDefault() {} });
  /** a press while one of the other hands is in hand: a hit is put in where there is none, and all of it is one step back */
  const work = (s, ev) => {
    const k = state.voice, had = isHit(k, s), merge = 'step ' + o.track + ' ' + (o.unit || '') + ' ' + Date.now(), now = () => read(pattern(o).pat, M().padsOf(pattern(o).tr))[k][s];
    // (TUNE is pulled: held before the hit is made, so that what is taken back is both)
    const hand = { move: null, over: redraw }; if (state.mode === 'tune' && ev && !root.S88Hold.start(ev, { move: e => hand.move && hand.move(e), end: () => { hand.over(); if (!playing()) strike(o, k); }, cancel: () => hand.over() })) return;
    if (!had) set(k, s, true, merge); const n = now(); if (!n) return;
    const put = more => run(o, 'drum.step', { pad: k, s, ...more }, { label: modeWord(state.mode), merge });
    if (state.mode === 'accent') { if (had || !n.a) run(o, 'drum.accent', { pad: k, s }, { label: 'ACCENT', merge }); }
    else if (state.mode === 'chance') put({ p: [75, 50, 25].find(p => p < n.was.p) || 100 });
    else if (state.mode === 'roll') put({ r: n.r % 4 + 1 });
    else if (state.mode === 'tune' && ev) { // (pulled: seven px a semitone, and what it is said over the key)
      const pad = ev.target.closest('[data-cl-step]'), was = tuneOf(pattern(o).pat, k, s), y = ev.clientY, z = pad.getBoundingClientRect().height / pad.offsetHeight, say = document.createElement('b'); let at = was;
      say.className = 'cl-said'; say.style.left = pad.offsetLeft + pad.offsetWidth / 2 + 'px'; say.style.top = pad.offsetTop + 'px'; say.textContent = signed(was); box.append(say);
      hand.over = () => { say.remove(); redraw(); }; hand.move = e => { const v = clamp(was + Math.round((y - e.clientY) / z / 7), -24, 24); if (v === at) return; at = v; say.textContent = signed(v); run(o, 'drum.tune', { pad: k, s, semis: v }, { label: modeWord('tune'), merge }); }; return;
    }
    redraw();
  };
  const isHit = (k, s) => !!read(pattern(o).pat, M().padsOf(pattern(o).tr))[k][s], other = () => state.mode !== 'hit' && state.voice !== ACCENT;
  /** one voice's step accented by itself */
  const one = s => { const { tr, pat } = pattern(o), k = state.voice, now = k !== ACCENT && read(pat, M().padsOf(tr))[k][s]; if (!now) return; run(o, 'drum.accent', { pad: k, s }, { label: 'ACCENT' }); redraw(); };
  const pick = o.pick = k => { state.voice = k; if (k !== ACCENT && !playing()) strike(o, k); redraw(); };
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if (d.clStep != null) { if (ev.detail === 0) { own(b); const s = +d.clStep; if (other()) { work(s); return; } set(state.voice, s, !isOn(state.voice, s)); redraw(); } return; }
    if (d.clMode) { state.mode = d.clMode; redraw(); return; }
    const { tr, p, pat } = pattern(o), go = i => { run(o, 'pattern.launch', { i }); state.wait.clear(); turnTo(state, 0); };
    switch (d.clDo) {
      case 'pat-': go(p - 1); break; case 'pat+': go(p + 1); break;
      case 'new': { const n = tr.patterns.length; if (run(o, 'pattern.new', {}) !== false) go(n); break; }
      case 'len': run(o, 'pattern.length', { value: LENGTHS.find(n => n > pat.len) || LENGTHS[0] }); break;
      case 'page': turnTo(state, (state.page + 1) % Math.ceil(pat.len / PER) * PER); break;
      case 'flam': state.flam = !state.flam; break;
      case 'clear': { state.wait.clear(); const k = state.voice; if (k !== ACCENT) run(o, 'drum.clear', { pad: k }, { label: 'CLEAR' }); else if (pat.notes.length) run(o, 'notes.set', { to: pat.notes.map((_, i) => [i, { a: 0 }]) }, { label: 'CLEAR' }); break; }
      default: return;
    }
    redraw();
  });
  box.addEventListener('keydown', ev => {
    const b = ev.target.closest('[data-cl-step]'); if (!b || ev.metaKey || ev.ctrlKey || ev.altKey) return; const s = +b.dataset.clStep, card = b.dataset.clPad != null; own(b);
    if (ev.key === 'a') one(s); else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { const q = box.querySelector(`[data-cl-step="${s + (ev.key === 'ArrowRight' ? 1 : -1)}"]${card ? `[data-cl-pad="${state.voice}"]` : ''}`); if (q && !q.disabled) q.focus({ preventScroll: true }); }
    else if (state.mode === 'tune' && state.voice !== ACCENT && /^Arrow(Up|Down)$/.test(ev.key)) { const k = state.voice; run(o, 'drum.tune', { pad: k, s, semis: clamp(tuneOf(pattern(o).pat, k, s) + (ev.key === 'ArrowUp' ? 1 : -1), -24, 24) }, { label: modeWord('tune'), merge: 'tune ' + o.track + ' ' + (o.unit || '') + ' ' + k + ' ' + s }); redraw(); }
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { const all = card ? o.order : [ACCENT, ...o.order], i = all.indexOf(state.voice); state.voice = all[(i + (ev.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; redraw(); if (card) el.querySelector(`[data-cl-step="${s}"][data-cl-pad="${state.voice}"]`).focus({ preventScroll: true }); } else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);
}
/** which voice is in hand, on its button */
const voices = (el, o) => el.querySelectorAll('[data-cl-voice]').forEach(b => { const on = +b.dataset.clVoice === stateOf(o).voice; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
function tick(el, o) {
  const state = stateOf(o), { tr, pat } = pattern(o), m = DM().of(tr); if (!m || m.id !== o.machine.id) return; /* (another machine's kit is on the track, and its face is on its way) */
  const own = inner(o) ? RT().where(o.track, o.unit) : -1, lane = own >= 0 ? own : o.track, at = playing() && M().playSteps ? /* (one with no cord out goes round with its rack, unheard) */ Math.floor(M().playSteps[lane]) : -1, step = at >= 0 ? at % pat.len : -1;
  if (!still(pat, state.seen) && !root.S88Hold.held && !el.querySelector('.cl-drums:active')) { if (state.seen) state.wait.clear(); /* (another beat: what waited for a hit was the last one's) */ state.seen = pat; o.redraw(); }
  const per = o.fold === 8 && o.bench.card ? 8 : PER, first = state.page * PER + (per === 8 && state.half ? 8 : 0);
  if (step >= 0 && Math.floor(step / per) * per !== first && !el.querySelector('.cl-lane').contains(document.activeElement) && !root.S88Hold.held && !el.querySelector('.cl-drums:active')) { turnTo(state, step); o.redraw(); }
  const box = el.querySelector('.cl-lane'); if (o.lit === step && o.box === box) return; o.lit = step; o.box = box; const head = box.querySelector('[data-cl-head]'), c = step - state.page * PER;
  if (head) { head.setAttribute('visibility', step >= 0 && c >= 0 && c < PER ? 'visible' : 'hidden'); head.setAttribute('x', o.left + c * o.col); }
  box.querySelectorAll('[data-cl-lamp]').forEach(l => { const on = (l.dataset.on === '1') !== (Number(l.dataset.clLamp) === step); l.classList.toggle('is-lit', on); l.style.setProperty('--v', on ? 0.8 : 0); }); // (the step that plays turns its lamp over)
}

// ======================================================================= what CL.html is given of a machine: its knobs, and what they say
const SAYS = { 'TIME.SHUFFLE': v => Math.round(50 + v * 2.5) + '%', 'TIME.FLAM': v => Math.round(10 + v * 2.8) + ' ms' };
const params = o => DM().params(trackOf(o)), knobs = o => params(o).map(p => ({ name: p.module + ' ' + p.label, node: p.module, param: p.label, value: p.value, p }));
const shown = { dial: k => ({ min: k.p.min, max: k.p.max, scale: 1, step: 0.1, unit: '', key: k.p.key }), reading: (v, q) => (SAYS[q.key] ? SAYS[q.key](v) : (Math.round(v * 10) / 10).toFixed(1)) };
/** a knob of it turned: O the machine's place */
const turn = (o, key, value) => run(o, 'track.knob', { t: o.track, key, value }, { label: key.replace('.', ' '), merge: 'drums ' + o.track + ' ' + (o.unit || '') + ' ' + key });
root.S88ClassicDrums = { turnTo, MODES, modeWord, extras, pattern, playing, PER, read, accented, lane, bind, tick, voices, stateOf, trackOf, params, knobs, shown, turn, run, ACCENT };
})(typeof window !== 'undefined' ? window : globalThis);
