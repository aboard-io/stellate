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
const M = () => root.S88, DM = () => root.S88DrumMachines;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PER = 16, ACCENT = -1, LENGTHS = [8, 12, 16, 24, 32, 48, 64], padOf = (n, voices) => ((n % voices) + voices) % voices, KEY = 36; // (in a pattern a note is its pad's number; a key counts from 36)

/** @param {Pattern} pat @param {number} voices @returns {(DrumStepHit | null)[][]} */
function read(pat, voices) {
  /** @type {(DrumStepHit | null)[][]} */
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
/** @param {string} t @param {number} x @param {number} y */
const word = (t, x, y, o = {}) => root.S88ClassicLine.word(t, x, y, o);
// ---- what a press does to a step: the hit itself, its accent, how likely it is, how often it is struck, its own tune (ui/os/app/drum-steps.js)
const MODES = ['hit', 'accent', 'chance', 'roll', 'tune'], msg = (k, a) => root.S88L10n.t(k, a), modeWord = m => msg('drum-mode-' + m), tuneOf = (pat, k, s) => (k < 0 ? 0 : root.S88App.drumSteps.tuneOf(pat, k, s)), signed = v => (v > 0 ? '+' : '') + v;
/** what a step has besides its hit, in words for its name and in signs for its key */
const extras = (pat, k, i, q) => { if (!q) return []; const t = tuneOf(pat, k, i), n = q.was; return [n.f ? 'FLAM' : '', q.r > 1 ? '×' + q.r : '', n.p < 100 ? n.p + '%' : '', t ? signed(t) : ''].filter(Boolean); };
// One layout in panel pixels for the rack, the solid caps and the hand.
// Two permanent rows keep pattern changes independent of the step editor.
/** @param {string} k @returns {string} */
const keyWord = k => msg('drum-key-' + k).toUpperCase();
/** @param {DrumMachineSpec} m @param {number} k @param {Partial<Track> | null} [tr] @returns {string} */
const voiceName = (m, k, tr) => {
  if (k < 0) return keyWord('accent');
  const name = m.voices[k]?.[0] ?? '';
  if (m.sampler) return name + ' ' + DM().called(m, tr, k); // (a sampler's pad is called what is on it)
  return root.S88L10n.fromSource('panel-' + name.toLowerCase().replace(/\W+/g, '-'), name).toUpperCase();
};
const mapBox = { x: 410, y: 71, w: 770, h: 264, left: 118, top: 38, col: 40 };
/** the map's title line, and the height of a voice's row under it: a machine of more than 14 voices has a lower title and smaller letters, so that their names stand apart */
const mapRows = o => { const many = o.order.length > 14, top = many ? 27 : mapBox.top, row = (mapBox.h - top - 2) / o.order.length; return { top, row, title: many ? 17 : 19, type: many ? 13 : 17.5 }; };
function layout(o, machine) {
  const keys = [];
  const add = (id, x, y, w, text, attr, tip, cap = '#ede7d7', h = 46) =>
    keys.push({ id, x, y, w, h, text, attr, tip, cap });
  const at = (i, r) => [57 + i * 99, 98 + r * 70];
  const action = (id, i, r, group = 'do') => {
    const [x, y] = at(i, r);
    add(id, x, y, 66, keyWord(id), 'data-cl-' + group + '="' + id + '"',
      msg('drum-key-' + id + '-tip'));
  };
  const pitch = 1168 / o.order.length;
  // (PADS: { x, y, w, h, dx, dy, per }: rows of large ones, over the steps, in the place of one row of small ones)
  const pads = o.bench?.pads, tr = machine.sampler ? trackOf(o) : null;
  if (pads) o.order.forEach((k, i) => add('voice.' + k, pads.x + i % pads.per * pads.dx, pads.y + Math.floor(i / pads.per) * pads.dy, pads.w, voiceName(machine, k, tr), 'data-cl-voice="' + k + '"', msg('drum-key-voice-tip'), pads.cap, pads.h));
  else o.order.forEach((k, i) => add('voice.' + k, 16 + (i + .5) * pitch, 28,
    Math.floor(pitch * .65), voiceName(machine, k), 'data-cl-voice="' + k + '"',
    msg('drum-key-voice-tip'), o.bench?.keys));
  action('start', 0, 0, 'run');
  action('stop', 1, 0, 'run');
  action('len', 2, 0);
  action('clear', 3, 0);
  action('prev', 0, 1);
  action('next', 1, 1);
  action('bank', 0, 3);
  action('copy', 1, 3);
  add('voice.-1', ...at(2, 1), 66, keyWord('accent'), 'data-cl-voice="-1"',
    msg('drum-key-accent-tip'), '#ffae56');
  if (o.flam) action('flam', 3, 1);
  MODES.forEach((m, i) => {
    const x = 51 + i*78, y = 238;
    add('mode.' + m, x, y, 52, modeWord(m).toUpperCase(), 'data-cl-mode="' + m + '"',
      msg('drum-mode-' + m + '-tip'), '#b7c3c9');
  });
  for (let i = 0; i < PER; i++) {
    const x = 124 + 69 * i, n = String(i + 1);
    add('step.' + i, x, 378, 46, n, '', msg('drum-mode-hit-tip'), o.colours?.[i >> 2]);
    add('pattern.' + i, x, 447, 46, n, '', msg('drum-key-pattern-tip'), '#b5c7d1');
  }
  return keys;
}
const bankName = n => 'ABCD'[n];
const queued = o => M().trackState?.[o.track]?.queued ?? -1;
const keyStatus = (o, tr, p, n) => n === queued(o) ? 'queued' : n === p ? 'current' :
  tr.patterns[n]?.notes.length ? 'full' : 'empty';
function lane(o) {
  waits(o);
  const state = stateOf(o), { tr, p, pat } = pattern(o);
  if (state.voice >= o.machine.voices.length) state.voice = 0;
  if (state.current !== p || state.bank == null) {
    state.current = p;
    state.copy = null;
    state.bank = p >> 4;
    state.manual = false;
    turnTo(state, 0);
  }
  state.page = clamp(state.page, 0, Math.ceil(pat.len / PER) - 1);
  if (o.fold === 8) return root.S88DrumBench.steps(o);
  const all = read(pat, M().padsOf(tr)), mine = all[state.voice], from = state.page * PER;
  const name = voiceName(o.machine, state.voice, tr), out = [];
  const selected = new Set(['voice.' + state.voice, 'mode.' + state.mode]);
  if (state.copy != null) selected.add('copy');
  if (state.flam) selected.add('flam');
  for (const key of layout(o, o.machine)) {
    const { id, x, y, w, h, cap } = key;
    let { attr, text, tip } = key, label = text, on = selected.has(id), status = '';
    let disabled = false;
    const i = +id.split('.')[1];
    if (id.startsWith('step.')) {
      const s = from + i;
      attr = 'data-cl-step="' + s + '"';
      disabled = s >= pat.len;
      on = mine ? !!mine[s] : accented(pat, s) || state.wait.has(s);
      label = [name, keyWord('steps'), s + 1, ...(mine ? extras(pat, state.voice, s, mine[s]) : [])].join(' ');
      tip = msg('drum-mode-' + state.mode + '-tip');
    } else if (id.startsWith('pattern.')) {
      const n = state.bank * PER + i;
      attr = 'data-cl-pattern="' + n + '"';
      on = n === p;
      status = keyStatus(o, tr, p, n);
      label = [keyWord('pattern'), bankName(state.bank) + text, tr.patterns[n]?.name, keyWord(status)].join(' ');
      if (state.copy != null) tip = msg('drum-key-copy-tip');
    } else if (id === 'prev' || id === 'next') disabled = pat.len <= PER;
    const style = 'left:' + (x-w/2) + 'px;top:' + (y-h/2) + 'px;width:' + w +
      'px;height:' + h + 'px;--cap:' + cap;
    const lines = text.split(' ');
    const ink = lines.map((line, j) => {
      const type = { size: 13, track: .08, pen: 1.6 };
      const width = root.S88Type.draw(line, type).w;
      const scale = Math.min(1, (w-6)/width);
      const y = h/2 + 5 + (j - (lines.length-1)/2)*16;
      return '<g transform="translate(' + w/2 + ' 0) scale(' + scale + ' 1)">' +
        word(line, 0, y, type) + '</g>';
    });
    out.push(`<button type="button" class="dr-key${on ? ' is-on' : ''}" ${attr}
      data-drum="${id}" data-status="${status}" style="${style}"
      aria-pressed="${on}" aria-label="${esc(label)}" title="${esc(tip)}"${disabled ? ' disabled' : ''}>
      <svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg></button>`);
  }
  const b = mapBox;
  out.push(`<canvas class="cl-map" data-cl-map width="${2*b.w}" height="${2*b.h}"
    style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"
    title="${esc(msg('drum-key-map-tip'))}" aria-label="${esc(msg('drum-key-map-tip'))}"></canvas>`);
  const titles = rowWords().map(([t, x, y]) => word(t, x, y, { size: 13, pen: 1.6, track: .06 }));
  return `<div class="cl-lane cl-drums" style="left:0;top:${o.y}px;width:1200px;height:476px"
    role="group" aria-label="${keyWord('steps')}">${out.join('')}
    <svg class="pt-ink" aria-hidden="true">${titles.join('')}</svg></div>`;
}
const rowWords = () => [[keyWord('steps'), 50, 384], [keyWord('pattern'), 50, 453]];

// A canvas travels to the Room's glass as well as the flat panel. Keep
// the row labels inside it so that hit testing uses the same rectangle.
function drawMap(canvas, o, step) {
  const b = mapBox, state = stateOf(o), { tr, p, pat } = pattern(o);
  const rows = read(pat, M().padsOf(tr)), from = state.page * PER;
  const { top, row, title, type } = mapRows(o), g = canvas.getContext('2d');
  const rect = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  g.setTransform(2, 0, 0, 2, 0, 0);
  rect('#102129', 0, 0, b.w, b.h);
  g.textBaseline = 'middle';
  g.font = `bold ${title}px sans-serif`;
  const header = [voiceName(o.machine, state.voice, tr), keyWord('pattern') + ' ' + bankName(p >> 4) + (p%16+1),
    keyWord('bank') + ' ' + bankName(state.bank), keyWord('len') + ' ' + pat.len,
    keyWord('page') + ' ' + (state.page+1) + '/' + Math.ceil(pat.len / PER)];
  header.forEach((t, i) => {
    g.fillStyle = i ? '#edf5e6' : '#ffc063';
    g.fillText(t, 9 + i*153, top / 2, 144);
  });
  g.font = `bold ${type}px sans-serif`;
  o.order.forEach((k, r) => {
    const y = top + row*r, on = k === state.voice;
    if (on) rect('#365260', 0, y, b.w, row);
    g.fillStyle = on ? '#ffcc78' : '#e2edeb';
    g.fillText(voiceName(o.machine, k, tr), 9, y + row/2, b.left - 16);
    for (let i = 0; i < PER && from+i < pat.len; i++) {
      const hit = rows[k][from+i], x = b.left + b.col*i;
      const color = hit ? hit.a ? '#ffad55' : '#7affd4' : i%4 ? '#294149' : '#48616a';
      rect(color, x+2, y+1, hit ? b.col-5 : 5, row-2);
      if (hit && (hit.r > 1 || hit.was.p < 100 || hit.was.f)) {
        g.fillStyle = '#102129';
        const value = hit.r > 1 ? '×' + hit.r : hit.was.p < 100 ? hit.was.p + '%' : 'F';
        g.fillText(value, x+4, y+row/2, b.col-9);
      }
      if (step === from+i) rect('#fff5c7', x, y, 2, row);
    }
  });
  canvas.dataset.dpFrames = String((+canvas.dataset.dpFrames || 0) + 1);
}
const playing = () => !!(M().status && M().status.transport && M().status.transport.playing);
const strike = (o, k, vel = 100) => { stateOf(o).struck = { k, at: performance.now(), v: vel }; if (M().start) M().start(); const n = KEY + k, t = o.track, own = f => (inner(o) ? RT().aim(t, o.unit, f) : f()); own(() => M().noteOn(t, n, vel)); setTimeout(() => own(() => M().noteOff(t, n)), 60); };

function bind(el, o) {
  const box = el.querySelector('.cl-lane'); if (!box) return; const state = stateOf(o), map = box.querySelector('[data-cl-map]');
  const redraw = () => root.S88Type.at(box, again), again = () => { const a = document.activeElement, keep = a && box.contains(a) ? [...a.attributes].filter(x => /^data-(cl|db)-/.test(x.name)).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('') : '', n = document.createElement('div'); state.seen = pattern(o).pat; n.innerHTML = lane(o); el.querySelector('.cl-lane').replaceWith(n.firstChild); bind(el, o); voices(el, o);
    if (keep) { const b = el.querySelector('.cl-lane ' + keep); if (b) b.focus({ preventScroll: true }); } };
  if (map) drawMap(map, o, o.lit ?? -1);
  o.queued = queued(o);
  o.patterns = M().song.tracks[o.track]?.patterns;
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
  const card = o.fold === 8 && o.bench.card; let drag = null; const paint = (k, s) => { if (!drag || drag.done.has(k + ':' + s) || s >= pattern(o).pat.len) return; drag.done.add(k + ':' + s); if (isOn(k, s) === drag.on) return; set(k, s, drag.on, drag.merge); const b = box.querySelector(`[data-cl-step="${s}"]${card ? `[data-cl-pad="${k}"]` : ''}`); if (b) b.classList.toggle('is-on', drag.on); /* (seen at once) */ };
  const cell = ev => {
    const r = map.getBoundingClientRect(), b = mapBox;
    const x = (ev.clientX-r.left)*b.w/r.width - b.left;
    const { top, row } = mapRows(o), y = (ev.clientY-r.top)*b.h/r.height - top;
    const c = Math.floor(x/b.col), v = Math.floor(y/row);
    if (v < 0 || v >= o.order.length) return null;
    return { k: o.order[v], s: c >= 0 && c < PER ? state.page*PER+c : -1 };
  };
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
  if (o.fold === 8 && state.mode !== 'tune') root.S88Hold.over(box, press, ev => { if (ev.target.closest('[data-cl-step]')) { press({ ...tapOf(ev), pointerType: 'touch' }); root.S88Hold.finish(ev); } });
  else { box.addEventListener('pointerdown', press); if (o.fold === 8) box.addEventListener('touchstart', ev => { if (ev.target.closest('[data-cl-step]')) ev.preventDefault(); }, { passive: false }); }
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
  o.pick = pick;
  function pick(k) {
    if (k === ACCENT) {
      if (state.voice !== ACCENT) state.lastVoice = state.voice;
      state.mode = 'hit';
    } else if (!playing()) strike(o, k);
    state.voice = k;
    redraw();
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset; if (d.clStep != null) { if (ev.detail === 0) { own(b); const s = +d.clStep; if (other()) { work(s); return; } set(state.voice, s, !isOn(state.voice, s)); redraw(); } return; }
    if (d.clMode) {
      state.mode = d.clMode;
      if (state.voice === ACCENT) state.voice = state.lastVoice ?? 0;
      redraw();
      return;
    }
    const { p, pat } = pattern(o);
    if (d.clPattern != null) {
      run(o, 'pattern.key', { i: +d.clPattern, ...(state.copy == null ? {} : { copy: state.copy }) });
      state.copy = null;
      redraw();
      return;
    }
    switch (d.clDo) {
      case 'bank': state.bank = (state.bank + 1) % 4; break;
      case 'copy': state.copy = state.copy == null ? p : null; break;
      case 'prev':
      case 'next': {
        const pages = Math.ceil(pat.len / PER);
        state.manual = playing();
        state.page = (state.page + (d.clDo === 'prev' ? -1 : 1) + pages) % pages;
        break;
      }
      case 'len': run(o, 'pattern.length', { value: LENGTHS.find(n => n > pat.len) || LENGTHS[0] }); break;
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
  if ((!still(pat, state.seen) || queued(o) !== o.queued ||
      o.patterns !== M().song.tracks[o.track]?.patterns || state.current !== (tr.cur || 0)) && !root.S88Hold.held && !el.querySelector('.cl-drums:active')) { if (state.seen) state.wait.clear(); /* (another beat: what waited for a hit was the last one's) */ state.seen = pat; o.redraw(); }
  const per = o.fold === 8 && o.bench.card ? 8 : PER, first = state.page * PER + (per === 8 && state.half ? 8 : 0);
  if (!playing()) state.manual = false;
  if (!state.manual && step >= 0 && Math.floor(step / per) * per !== first && !el.querySelector('.cl-lane').contains(document.activeElement) && !root.S88Hold.held && !el.querySelector('.cl-drums:active')) { turnTo(state, step); o.redraw(); }
  const box = el.querySelector('.cl-lane'); if (o.lit === step && o.box === box) return; o.lit = step; o.box = box; const map = box.querySelector('[data-cl-map]');
  if (map) {
    drawMap(map, o, step);
    for (const b of box.querySelectorAll('[data-cl-step]'))
      b.classList.toggle('is-playing', +b.dataset.clStep === step);
  }
  box.querySelectorAll('[data-cl-lamp]').forEach(l => { const on = (l.dataset.on === '1') !== (Number(l.dataset.clLamp) === step); l.classList.toggle('is-lit', on); l.style.setProperty('--v', on ? 0.8 : 0); }); // (the step that plays turns its lamp over)
}

// ======================================================================= what CL.html is given of a machine: its knobs, and what they say
const SAYS = { 'TIME.SHUFFLE': v => Math.round(50 + v * 2.5) + '%', 'TIME.FLAM': v => Math.round(10 + v * 2.8) + ' ms' };
const params = o => DM().params(trackOf(o)), knobs = o => params(o).map(p => ({ name: p.module + ' ' + p.label, node: p.module, param: p.label, value: p.value, p }));
const shown = { dial: k => ({ min: k.p.min, max: k.p.max, scale: 1, step: 0.1, unit: '', key: k.p.key }), reading: (v, q) => (SAYS[q.key] ? SAYS[q.key](v) : /^[AB]\d\./.test(q.key || '') && DM().said(q.key.slice(3), v) || (Math.round(v * 10) / 10).toFixed(1)) };
/** a knob of it turned: O the machine's place */
const turn = (o, key, value) => run(o, 'track.knob', { t: o.track, key, value }, { label: key.replace('.', ' '), merge: 'drums ' + o.track + ' ' + (o.unit || '') + ' ' + key });
root.S88ClassicDrums = { layout, voiceName, bankName, keyStatus, keyWord, mapBox, rowWords, drawMap, turnTo, MODES, modeWord, extras, pattern, playing, PER, read, accented, lane, bind, tick, voices, stateOf, trackOf, params, knobs, shown, turn, run, ACCENT };
})(typeof window !== 'undefined' ? window : globalThis);
