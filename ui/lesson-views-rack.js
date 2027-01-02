// The rack lessons' instrument (ui/lesson-room.js draws the lesson round it): the rack itself, its panels and cables as
// SYS > RACK draws them (ui/rack-studio.js), the few knobs the lesson chose drawn large, and the step sequencer or the
// drum grid where the lesson has one. The song is the lesson's own, so every change is one of its commands (design.wire,
// design.unwire, design.param, step.*, drum.hit).
// What the step asks for is marked; while it is shown, what the demonstration touches is lit.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], noteName = (/** @type {number} */ n) => NOTES[n % 12] + (Math.floor(n / 12) - 1);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const KEYS = [-2, 0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], DRUMS = [{ pad: 0, get label() { return msg('lesson-rack-kick'); } }, { pad: 1, get label() { return msg('lesson-rack-snare'); } }, { pad: 3, get label() { return msg('lesson-rack-hat'); } }];
const ON_LINE = ['hits', 'notes', 'pitches', 'slides', 'accents', 'changed']; // (the checks done on the sequencer)
const TURN = 50; // ms between two settings of a knob being turned: each compiles the patch
/** a check's parts: itself, or all of its list @param {any} q @returns {any[]} */
const partsOf = q => (!q ? [] : q.all ? q.all.flatMap(partsOf) : [q]);
/** a class on an element, touched only when it changes @param {Element} el @param {string} cls @param {boolean} on */
const mark = (el, cls, on) => { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };

root.S88LessonRoom.views.rack = (/** @type {any} */ c) => {
  const { h, A, C, U, M, w, live, kit, spec } = c, RS = () => root.S88RackStudio, HW = () => root.S88HwControls;
  const showing = () => U.room.phase === 'show', upper = (/** @type {any} */ s) => String(s).toUpperCase();
  /** a command on the lesson's track (the step commands go to the track chosen) */
  const onTrack = (/** @type {string} */ id, /** @type {any} */ a) => { if (U.track !== U.room.track) C.exec('track.select', { t: U.room.track }); C.exec(id, a); };

  // ======================================================================= the rack
  /** @type {any} */ let now = null; // { rack, types, lamps }: the panels on the page
  /** @type {any} */ let graph = null, shape = '', scale = 1, ready = false;
  const box = h('div.rk-case', null), size = h('div.rk-size', null, box), view = h('div.rk-view', { role: 'group', 'aria-label': msg('lesson-rack-rack') }, size);
  const word = h('span', { role: 'status' }), pullOut = kit.button(msg('lesson-rack-take-it-out'), () => drop(true)), letGo = kit.button(msg('app-cancel'), () => drop(false)), holding = h('div.lrk-hand', null, word, pullOut, letGo);
  const page = h('div.rk-page.lrk-rack', null, view), jackKeys = root.S88RackKit.jacks(page, { module: '[data-rk-module]', jack: '[data-rk-jack]', id: (/** @type {any} */ x) => x.dataset.rkJack || x.dataset.rkModule });
  RS().ready().then(() => { ready = true; }, (/** @type {Error} */ e) => c.say(String(e.message || e)));

  const jackEl = (/** @type {any} */ j) => (j ? box.querySelector(`[data-rk-jack="${CSS.escape(j.dir + '|' + j.node + '|' + j.port)}"]`) : null);
  const knobEl = (/** @type {any} */ k) => (k ? box.querySelector(`[data-rk-node="${CSS.escape(k.node)}"][data-rk-param="${CSS.escape(k.param)}"]`) : null);
  /** "LADDER CUTOFF" as a module and its part, by the names on the panels @param {string} name @param {(m: any) => any[]} list */
  const named = (name, list) => { const up = upper(name); for (const m of now ? now.rack.modules : []) if (up.startsWith(m.name + ' ')) { const x = list(m).find(q => q.name === up.slice(m.name.length + 1)); if (x) return x; } return null; };
  const jack = (/** @type {string} */ name, /** @type {string} */ dir) => named(name, m => m.jacks.filter((/** @type {any} */ j) => j.dir === dir)), knob = (/** @type {string} */ module, /** @type {string} */ name) => named(module + ' ' + name, m => m.knobs);
  const cableInto = (/** @type {any} */ j) => (j ? now.rack.cables.find((/** @type {any} */ x) => x.to.node === j.node && x.to.port === j.port) : null);
  const dial = (/** @type {any} */ m, /** @type {any} */ k) => RS().dialFor(m, k, now.types);

  // ---- a knob turned: the last place of each, set no oftener than the patch can be compiled, and when it is let go
  const turns = new Map(); let turnedAt = 0, gesture = 0, turned = ''; // (gesture: what one undo takes back)
  const flush = () => { turnedAt = performance.now(); for (const [key, a] of turns) { turns.delete(key); C.exec('design.param', a, { merge: 'turn' + gesture }); } };
  const turn = (/** @type {any} */ k, /** @type {number} */ value, /** @type {boolean} */ done) => { turns.set(k.node + '|' + k.param, { id: k.node, name: k.param, value }); const key = k.node + '|' + k.param; if (key !== turned || performance.now() - turnedAt > 700) gesture++; turned = key; if (done) flush(); };
  const inHand = (/** @type {Element} */ el, /** @type {any} */ k) => el.classList.contains('is-dragging') || turns.has(k.node + '|' + k.param);

  function build() {
    const focus = root.S88RackKit.keep(box, /^data-rk/), p = RS().panels(graph); now = p; box.className = 'rk-case ' + p.box.cls; box.style.setProperty('--case', p.box.style.replace(/^--case:|;$/g, '')); box.innerHTML = p.html + '<svg class="rk-cables" aria-hidden="true"></svg>';
    for (const b of box.querySelectorAll('.rk-title')) b.replaceWith(h('div.rk-title', null, b.textContent)); // (the modules stay where they are here)
    HW().bindControls(box, (/** @type {any} */ el, /** @type {number} */ v, /** @type {any} */ { done }) => { const [m, k] = knobAt(el), d = dial(m, k); turn(k, v / d.scale, done); return RS().reading(v, d); });
    jackKeys.rove(); focus(); root.S88Parts.show(box); place();
  }
  const knobAt = (/** @type {any} */ el) => { for (const m of now.rack.modules) for (const k of m.knobs) if (k.node === el.dataset.rkNode && k.param === el.dataset.rkParam) return [m, k]; return []; };
  /** the same panels, the patch changed: what is on them told, nothing made again */
  function refresh() {
    for (const m of now.rack.modules) {
      for (const k of m.knobs) { const el = knobEl(k); if (!el || inHand(el, k)) continue;
        if (el.classList.contains('rk-sw')) { const on = k.value >= 0.5; mark(el, 'is-on', on); el.setAttribute('aria-pressed', String(on)); continue; }
        const d = dial(m, k), v = k.value * d.scale; if (Math.abs(Number(el.getAttribute('aria-valuenow')) - v) > 1e-6) HW().updateKnobElement(el, v, RS().reading(v, d)); }
      for (const j of m.jacks) { const el = jackEl(j); if (el) { mark(el, 'is-wired', j.wired); el.setAttribute('aria-label', RS().sayJack(now.rack, m, j)); } }
    }
  }
  const hang = () => { RS().hangIn(page, now.rack, scale, hand && hand.lifted ? { lifted: { to: hand.lifted.node, in: hand.lifted.port } } : null); for (const el of box.querySelectorAll('.is-held')) el.classList.remove('is-held'); if (hand) jackEl(hand.j)?.classList.add('is-held'); };
  function place() {
    if (!now || !view.clientWidth) return; const wide = box.offsetWidth;
    scale = root.matchMedia('(pointer: coarse)').matches ? 1 : clamp(Math.min(view.clientWidth / wide, (root.innerHeight - 500) / 400), 0.8, 1); // (a row of modules whole, under the step and over the buttons)
    box.style.transform = scale === 1 ? '' : `scale(${scale})`; size.style.width = wide * scale + 'px'; size.style.height = box.offsetHeight * scale + 'px'; hang();
  }
  const sizes = new ResizeObserver(() => root.requestAnimationFrame(place)); sizes.observe(view);
  /** the song's patch, when it is another than the one drawn */
  function patch() {
    const g = ready && A.roomRack(); if (!g || g === graph) return;
    graph = g; const rack = root.S88Racks.rackOf(g), was = shape; hand = null; tell();
    shape = JSON.stringify([U.room.prog, g.look, rack.modules.map((/** @type {any} */ m) => [m.name, m.row, m.jacks.map((/** @type {any} */ j) => j.dir + j.name), m.knobs.map((/** @type {any} */ k) => k.name)])]);
    if (shape !== was) { build(); return; }
    now.rack = rack; refresh(); hang();
  }

  // ---- a cable in the hand: dragged, or picked up with a click (or Enter) and put down with another
  /** @type {any} */ let hand = null; // { m, j, lifted: the input it was pulled from }
  const tell = (text = '') => { word.textContent = text || msg('lesson-rack-drag-a-cable-between-two-jacks'); pullOut.hidden = !(hand && hand.lifted); letGo.hidden = !hand; };
  const at = (/** @type {any} */ b) => { const [dir, node, port] = b.dataset.rkJack.split('|'), m = now.rack.modules.find((/** @type {any} */ x) => x.name === b.dataset.rkMod); return { m, j: m.jacks.find((/** @type {any} */ j) => j.dir === dir && j.node === node && j.port === Number(port)) }; };
  const same = (/** @type {any} */ a, /** @type {any} */ b) => !!a && !!b && a.dir === b.dir && a.node === b.node && a.port === b.port;
  function take(/** @type {any} */ x) {
    const wire = x.j.dir === 'in' && cableInto(x.j);
    hand = wire ? { m: now.rack.modules.find((/** @type {any} */ m) => m.name === wire.a), j: wire.from, lifted: x.j } : { ...x, lifted: null };
    tell(wire ? 'The cable from ' + wire.a + ' ' + wire.from.name + ' is in your hand. Choose another input, or take it out.' : x.m.name + ' ' + x.j.name + ' is in your hand. Choose the ' + (x.j.dir === 'out' ? 'input it goes to.' : 'output it comes from.')); hang();
  }
  /** let go of the cable; OUT: it was plugged in, and stays out */
  function drop(/** @type {boolean} */ out) { const was = hand; hand = null; tell(); if (was && out && was.lifted) C.exec('design.unwire', { to: was.lifted.node, in: was.lifted.port }); else if (now) hang(); }
  function put(/** @type {any} */ x) {
    const was = hand; hand = null;
    if (same(was.j, x.j) || same(was.lifted, x.j)) { tell(); hang(); return; }
    if (was.j.dir === x.j.dir) { tell('A cable goes from an output to an input. Both of those are ' + (x.j.dir === 'out' ? 'outputs.' : 'inputs.')); hang(); return; }
    const [a, b] = was.j.dir === 'out' ? [was.j, x.j] : [x.j, was.j]; tell();
    if (a.node === b.node) { hang(); return; }
    const from = w.S88Doc.history.length; if (was.lifted) C.exec('design.unwire', { to: was.lifted.node, in: was.lifted.port });
    C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port });
    const made = M.song.micro[U.room.prog];
    if (made && made.error) { while (w.S88Doc.history.length > from && w.S88Doc.canUndo()) if (C.exec('edit.undo', {}) === false) break; patch(); tell(/loop/i.test(made.error) ? 'That cable makes a loop, and a voice has no delay to run it through. It was not put in.' : 'That cable cannot go there.'); }
  }
  const middle = (/** @type {any} */ el) => { const r = el.querySelector('i').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  /** the loose end, at a place on the screen */
  function loose(/** @type {{ x: number, y: number }} */ p) {
    const line = box.querySelector('.rk-loose'), src = hand && jackEl(hand.j); if (!line || !src) return;
    const o = box.getBoundingClientRect(), on = (/** @type {any} */ q) => ({ x: (q.x - o.left) / scale, y: (q.y - o.top) / scale }), a = on(middle(src)), b = on(p); line.setAttribute('d', (hand.j.dir === 'in' ? RS().cablePath(b, a) : RS().cablePath(a, b)).d);
  }
  const over = (/** @type {PointerEvent} */ e) => { const x = document.elementFromPoint(e.clientX, e.clientY); return /** @type {any} */ (x && box.contains(x) && x.closest('[data-rk-jack]')); };
  let pressed = false; // (the click that follows a press is the same press; one with none before it is Enter or Space)
  page.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => {
    const b = /** @type {any} */ (ev.target).closest('[data-rk-jack]'); pressed = true; if (!b || ev.button > 0) return;
    ev.preventDefault(); b.focus({ preventScroll: true });
    if (hand) { put(at(b)); return; }
    take(at(b)); let moved = false; const mine = hand, x0 = ev.clientX, y0 = ev.clientY;
    const move = (/** @type {PointerEvent} */ e) => {
      if (hand !== mine) { stop(); return; }
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > 5) moved = true;
      if (moved && e.buttons && !over(e)) { const r = view.getBoundingClientRect(), edge = 12, by = (/** @type {number} */ p, /** @type {number} */ lo, /** @type {number} */ hi) => (p < lo + edge ? -14 : p > hi - edge ? 14 : 0); view.scrollBy(by(e.clientX, r.left, r.right), by(e.clientY, r.top, r.bottom)); } // (to a jack out of sight; one that is reached stays where it is)
      loose({ x: e.clientX, y: e.clientY });
    };
    const up = (/** @type {PointerEvent} */ e) => {
      document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      if (hand !== mine) { stop(); return; } if (e.type === 'pointercancel') { stop(); drop(false); return; }
      if (!moved) return; // (a click: it stays in the hand)
      stop(); const to = over(e); if (to) put(at(to)); else drop(true);
    };
    const stop = () => document.removeEventListener('pointermove', move);
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  });
  page.addEventListener('click', (/** @type {MouseEvent} */ ev) => {
    const t = /** @type {any} */ (ev.target), b = t.closest('[data-rk-jack]'), sw = t.closest('.rk-sw');
    if (b && !pressed) { if (hand) put(at(b)); else take(at(b)); }
    else if (sw) { const k = knobAt(sw)[1]; turn(k, k.value >= 0.5 ? 0 : 1, true); }
  });
  page.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    pressed = false;
    const b = /** @type {any} */ (ev.target).closest('[data-rk-jack]');
    if (ev.key === 'Escape' && hand) drop(false);
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && b) { const j = at(b).j; for (const x of now.rack.cables.filter((/** @type {any} */ q) => same(q.from, j) || same(q.to, j))) C.exec('design.unwire', { to: x.to.node, in: x.to.port }); }
    else return;
    ev.preventDefault(); ev.stopPropagation();
  });
  page.addEventListener('focusin', (/** @type {FocusEvent} */ ev) => { const b = /** @type {any} */ (ev.target).closest('[data-rk-jack]'); if (b && hand) loose(middle(b)); });

  // ---- its lamps, by what the patch does in the note that sounds (ui/kit/rack-signals.js); the Studio's own follow its song
  // (on the sound's own clock, and dark when none of its voices sounds: ui/kit/true-lamps.js)
  /** @returns {{note:number, t0:number, off:number, step:number, graph:unknown, from:number[][],
   *   read:{to(t:number, gate:number):Float64Array} | null}} */
  function light(note = 0, t0 = 0) {
    return { note, t0, off: 0, step: 0, graph: null, from: [], read: null };
  }
  let lit = light();
  const T = root.S88True.of(w, M), pace = root.S88True.pace(() => view);
  function lamps() {
    const live1 = now ? now.lamps : []; if (!live1.length || !view.offsetParent) return;
    const t = T.clock(), sounds = T.sounds(U.room.track), held = (M.status && M.status.heldNotes && M.status.heldNotes[U.room.track]) || [], note = A.playing() ? held[held.length - 1] || 0 : 0, step = A.playStep(U.room.track) || 0;
    if (note && (note !== lit.note || lit.off || step < lit.step)) lit = light(note, t); else if (!note && lit.note && !lit.off) lit.off = t;
    lit.step = step; if (!lit.note) return;
    if (lit.graph !== graph) { const at = /** @type {any[]} */ ([]); Object.assign(lit, { graph, from: live1.map((/** @type {any} */ l) => l.at.map((/** @type {any} */ p) => at.push(p) - 1)) }); lit.read = root.S88RackSignals.reader(graph, at, { note: lit.note }); }
    if (!lit.read) return;
    const dark = sounds === false; if (!dark && !pace.due(performance.now())) return;
    const L = root.S88RackLooks, v = lit.read.to(t - lit.t0, lit.off ? 0 : 1), got = { lo: 0, hi: 0, last: 0 }, how = { f0: 440 * 2 ** ((lit.note - 69) / 12) };
    live1.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
      const el = box.querySelector(`[data-rkf="${CSS.escape(l.id)}"]`); if (!el) return;
      const known = l.kind === 'key' || l.kind === 'set' || l.kind !== 'level' && L.reckon(lit.read, v, lit.from[i], got);
      const x = dark || !known ? 0 : l.kind === 'key' ? (lit.off ? 0 : 1) : l.kind === 'set' ? (l.set ? 1 : 0) : L.light(l, got, how);
      root.S88RackLamps.show(l, el, el.S88lamp || (el.S88lamp = { shown: 0, lit: '' }), x, !dark && !known && l.at.length > 0);
    });
    if (dark && lit.off) lit = light();
  }

  // ======================================================================= the lesson's own knobs, large
  const KN = /** @type {any[]} */ (spec.knobs || []).map(b => ({ b, el: h('div.lrk-knob', null), on: false }));
  const deckName = h('h4.lv-lbl', null, msg('lesson-rack-knobs')), deck = h('div.lrk-knobs', { role: 'group', 'aria-label': msg('lesson-rack-knobs') }, deckName, h('div.lrk-dials.rg-lines', null, ...KN.map(x => x.el)));
  deck.hidden = !KN.length;
  function dials() {
    if (!now) return;
    live(deckName, String(U.room.prog), () => { const q = (spec.parts || []).find((/** @type {any} */ p) => U.room.progs && U.room.progs[p.track] === U.room.prog); deckName.textContent = q && spec.parts.length > 1 ? msg('lesson-rack-knobs-of', { name: q.label }) : msg('lesson-rack-knobs'); });
    for (const x of KN) {
      const k = knob(x.b.module, x.b.knob); x.k = k; x.el.hidden = !k; if (!k || inHand(x.el, k)) continue;
      live(x.el, U.room.prog + ':' + k.value, () => {
        const tr = A.roomTravel(x.b, k), pc = (/** @type {number} */ v) => Math.round(tr.at(v) * 100), v = pc(k.value);
        const s = { control: x.b.slider ? 'slider' : 'knob', lbl: x.b.label, lo: 0, hi: 100, step: 1, val: v, def: pc(k.def), unit: '%', txt: v + '%', opts: { size: x.b.slider ? 'md' : 'lg', length: 68, name: x.b.label + ', ' + x.b.module + ' ' + x.b.knob } };
        if (x.on) { x.el.updateInfoSpec(s); return; }
        x.on = true; HW().attachControl(x.el, s, { update: (/** @type {number} */ q, /** @type {boolean} */ moving) => turn(x.k, A.roomTravel(x.b, x.k).to(q / 100), !moving) });
      });
    }
  }

  // ======================================================================= the sequencer, or the drum grid
  const parts = /** @type {any[]} */ (spec.parts || []), part = parts.length > 1 ? kit.seg('Part', parts.map(q => [String(q.track), q.label]), String(U.room.track), (/** @type {string} */ v) => { flush(); C.exec('studio.part', { t: Number(v) }); }) : null;
  const grid = h('div.lrk-grid', null), pitchName = h('span.lrk-pitch', null), pitches = h('div.lrk-pitches', { role: 'group', 'aria-label': msg('lesson-rack-pitches') });
  const roll = kit.button(msg('lesson-rack-roll-a-line'), () => { if (U.track !== U.room.track) C.exec('track.select', { t: U.room.track }); C.exec('studio.roll'); }, { icon: 'dice', title: msg('lesson-rack-a-new-line-in-the-style') });
  const pitchBar = h('div.lrk-pitchbar', null, pitchName, pitches, roll), seq = h('div.lrk-seq', { role: 'group', 'aria-label': msg('lesson-rack-steps') }, part, grid, pitchBar); seq.hidden = !spec.steps;
  const root0 = spec.root || 36, keys = /** @type {number[]} */ (spec.keys || KEYS).map(d => root0 + d);
  /** @type {any[]} */ let cols = []; let drum = false;
  const noteAt = (/** @type {number} */ s) => { const p = A.roomPattern(); return p ? p.notes.find((/** @type {any} */ q) => q.s === s) : null; };
  const pick = (/** @type {number} */ s) => C.exec('studio.pick', { s });
  const tap = (/** @type {number} */ s) => { if (!noteAt(s) || U.room.sel === s) onTrack('step.gate', { s }); pick(s); }; // (an empty step gets a note, a note is chosen, the chosen one is a rest)
  const accent = (/** @type {number} */ s) => { onTrack('step.accent', { s }); const q = noteAt(s); if (q) C.exec('step.velocity', { s, v: q.a ? 127 : 92 }); };
  const nudge = (/** @type {number} */ s, /** @type {number} */ way) => { const q = noteAt(s); if (!q) return; const next = way > 0 ? keys.find(n => n > q.n) : [...keys].reverse().find(n => n < q.n); pick(s); onTrack('step.pitch', { s, n: clamp(next == null ? q.n + way : next, 24, 84) }); };
  /** rows of buttons the arrows go along (and up and down, in the drum grid): one Tab stop a row, or one in all */
  function walk(/** @type {any[][]} */ rows, /** @type {boolean} */ down) {
    rows.forEach((r, y) => r.forEach((b, x) => { b.tabIndex = x || (down && y) ? -1 : 0; b.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], Home: [-x, 0], End: [r.length - 1 - x, 0], ...(down ? { ArrowUp: [0, -1], ArrowDown: [0, 1] } : {}) }[e.key], to = d && rows[y + d[1]] && rows[y + d[1]][x + d[0]]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); if (!to) return; for (const q of down ? rows.flat() : r) q.tabIndex = -1; to.tabIndex = 0; to.focus();
    }); }));
  }
  function lines(/** @type {number} */ len) {
    const beat = (/** @type {number} */ s) => (s % 4 ? '' : '.is-beat'), all = [...Array(len).keys()]; mark(grid, 'is-drums', drum); pitchBar.hidden = drum;
    if (drum) { // (two halves of eight: side by side, or one under the other on a phone)
      const rows = /** @type {any[]} */ (spec.drums || DRUMS), cells = rows.map(r => all.map(s => h('button.lrk-hit' + beat(s), { type: 'button', 'data-hit': r.pad + ':' + s, 'aria-label': msg('lesson-rack-hit', { name: r.label, step: s + 1 }), onclick: () => onTrack('drum.hit', { pad: r.pad, s }) })));
      const halves = []; for (let k = 0; k < len; k += 8) halves.push(h('div.lrk-half', null, h('span', null), ...all.slice(k, k + 8).map(s => h('span.lrk-n', { 'data-n': s, 'aria-hidden': 'true' }, String(s + 1))), ...rows.flatMap((r, y) => [h('span.lrk-drum', null, r.label), ...cells[y].slice(k, k + 8)])));
      grid.replaceChildren(...halves); walk(cells, true);
      cols = all.map(s => ({ s, els: [grid.querySelector(`[data-n="${s}"]`), ...cells.map(r => r[s])], hits: rows.map((r, y) => ({ pad: r.pad, el: cells[y][s] })) })); return;
    }
    cols = all.map(s => {
      const note = h('button.lrk-note', { type: 'button', 'data-step': s, onclick: () => tap(s) }), sl = h('button.lrk-sw', { type: 'button', 'data-slide': s, title: msg('lesson-rack-slide-into-this-step-from-the'), 'aria-label': msg('lesson-rack-slide-into', { step: s + 1 }), onclick: () => onTrack('step.slide', { s }) }, msg('lesson-rack-sl')), ac = h('button.lrk-sw.is-ac', { type: 'button', 'data-accent': s, title: msg('lesson-rack-accent-harder-and-brighter'), 'aria-label': msg('lesson-rack-accent-step', { step: s + 1 }), onclick: () => accent(s) }, msg('lesson-rack-ac'));
      note.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { const up = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (up) nudge(s, up); else if ((e.key === 'Delete' || e.key === 'Backspace') && noteAt(s)) onTrack('step.gate', { s }); else return; e.preventDefault(); e.stopPropagation(); });
      const el = h('div.lrk-step' + beat(s), null, h('span.lrk-n', { 'aria-hidden': 'true' }, String(s + 1)), note, sl, ac); return { s, els: [el], el, note, sl, ac };
    });
    grid.replaceChildren(...cols.map(x => x.el)); for (const k of ['note', 'sl', 'ac']) walk([cols.map(x => x[k])], false);
  }
  pitches.replaceChildren(...keys.map(n => h('button.lrk-key' + ((n - root0) % 12 ? '' : '.is-root'), { type: 'button', 'data-pitch': n, onclick: () => onTrack('step.pitch', { s: U.room.sel, n }) }, noteName(n)))); walk([[...pitches.children]], false);
  function sequencer() {
    const p = spec.steps && A.roomPattern(); if (!p) return;
    const t = U.room.track, len = Math.min(16, p.len || 16), sel = U.room.sel, asked = showing() || U.room.finished ? null : (partsOf((c.step() || {}).check).find(q => q.hits) || {}).hits, lit1 = showing() ? U.room.focus : [];
    drum = M.song.tracks[t].mode === 3; if (part) live(part, String(t), () => part.set(String(t)));
    live(grid, [drum, len].join(), () => lines(len));
    const ps = A.playStep(t), play = ps == null ? -1 : Math.floor(ps) % (p.len || 16);
    for (const x of cols) {
      for (const el of x.els) { mark(el, 'is-now', x.s === play); mark(el, 'is-shown', lit1.includes('STEP ' + x.s)); }
      if (drum) { for (const q of x.hits) { const on = p.notes.some((/** @type {any} */ n) => n.s === x.s && n.n === q.pad), ask = !!asked && asked[0] === q.pad && asked[1].includes(x.s) && !on; live(q.el, on + ':' + ask, () => { q.el.setAttribute('aria-pressed', String(on)); q.el.classList.toggle('is-asked', ask); }); } continue; }
      const n = p.notes.find((/** @type {any} */ q) => q.s === x.s);
      live(x.el, [n ? n.n : '', n && n.g, n && n.a, sel === x.s].join(), () => {
        x.note.textContent = n ? noteName(n.n) : '–'; mark(x.note, 'is-on', !!n); mark(x.note, 'is-sel', sel === x.s); x.note.setAttribute('aria-pressed', String(sel === x.s));
        x.note.setAttribute('aria-label', (n ? msg('lesson-rack-step', { step: x.s + 1, note: noteName(n.n), slide: n.g ? 'yes' : 'no', accent: n.a ? 'yes' : 'no' }) : msg('lesson-rack-step-rest', { step: x.s + 1 }))); x.note.title = !n ? msg('lesson-rack-put-a-note-here') : sel === x.s ? msg('lesson-rack-take-the-note-out') : msg('lesson-rack-choose-this-note-then-its-pitch');
        for (const [b, on] of [[x.sl, n && n.g], [x.ac, n && n.a]]) { b.disabled = !n; b.setAttribute('aria-pressed', String(!!on)); }
      });
    }
    if (drum) return;
    const chosen = sel >= 0 ? noteAt(sel) : null;
    live(pitchBar, sel + ':' + (chosen ? chosen.n : ''), () => { pitchName.textContent = sel < 0 ? msg('lesson-rack-choose-a-step-to-set-its') : msg('lesson-rack-pitch-of-step', { step: sel + 1 }); for (const b of pitches.children) { b.disabled = sel < 0; b.setAttribute('aria-pressed', String(!!chosen && chosen.n === Number(b.dataset.pitch))); } });
  }

  // ======================================================================= what the step asks for, and what is being shown
  const find = h('div.lrk-find', { role: 'group', 'aria-label': msg('lesson-rack-what-this-step-needs') });
  const go = (/** @type {any} */ el) => { if (!el) return; el.scrollIntoView({ block: 'center', inline: 'center', behavior: root.S88Kit.reduced() ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); el.classList.remove('is-found'); void el.offsetWidth; el.classList.add('is-found'); };
  const to = (/** @type {string} */ name, /** @type {() => any} */ el, big = false) => h('button.lrk-to' + (big ? '.is-big' : ''), { type: 'button', title: msg('lesson-rack-go-to', { name }), onclick: () => go(el()) }, name);
  const bigOf = (/** @type {any[]} */ q) => KN.find(x => upper(x.b.module) === upper(q[0]) && upper(x.b.knob) === upper(q[1]));
  function wanted() {
    if (!now) return;
    const all = U.room.finished ? [] : partsOf((c.step() || {}).check), focus = showing() ? U.room.focus : [];
    const done = (/** @type {any} */ q) => { const wire = cableInto(jack(q.cable ? q.cable[1] : q.free, 'in')); return q.cable ? !!wire && same(wire.from, jack(q.cable[0], 'out')) : !wire; }, on = all.map(q => (q.cable || q.free ? done(q) : false));
    live(find, [U.room.step, U.room.finished, shape.length, on].join('|'), () => {
      const rows = all.flatMap((q, i) => {
        if (q.cable) return [h('span.lrk-want' + (on[i] ? '.is-done' : ''), null, to(q.cable[0], () => jackEl(jack(q.cable[0], 'out'))), h('span', null, on[i] ? msg('lesson-rack-is-patched-to') : msg('lesson-rack-to')), to(q.cable[1], () => jackEl(jack(q.cable[1], 'in'))))];
        if (q.free) return [h('span.lrk-want' + (on[i] ? '.is-done' : ''), null, h('span', null, on[i] ? msg('lesson-rack-free') : msg('lesson-rack-take-out')), to(q.free, () => jackEl(jack(q.free, 'in'))))];
        if (!q.knob || all.findIndex((/** @type {any} */ x) => x.knob && x.knob.join() === q.knob.join()) < i) return []; const big = bigOf(q.knob);
        return [h('span.lrk-want' + (big ? '.is-big' : ''), null, to(big ? big.b.label : q.knob.join(' '), () => (big ? big.el : knobEl(knob(q.knob[0], q.knob[1])))))];
      });
      find.replaceChildren(...(rows.length ? [h('span.lrk-find-lbl', null, msg('lesson-rack-find')), ...rows] : [])); find.hidden = !rows.length;
    });
    live(view, U.room.step + ':' + U.room.phase, () => { // (a new step: the first thing it asks for, brought into the rack's window, the page left where it is)
      const q = all.find((/** @type {any} */ x) => x.cable || x.free || (x.knob && !bigOf(x.knob))), el1 = q && (q.knob ? knobEl(knob(q.knob[0], q.knob[1])) : jackEl(q.cable ? jack(q.cable[0], 'out') : jack(q.free, 'in'))); if (!el1) return;
      const a = el1.getBoundingClientRect(), r = view.getBoundingClientRect(); if (a.left > r.left && a.right < r.right && a.top > r.top && a.bottom < r.bottom) return;
      view.scrollBy({ left: (a.left + a.right - r.left - r.right) / 2, top: (a.top + a.bottom - r.top - r.bottom) / 2 });
    });
    live(box, [find._live, U.room.phase, focus.join('|')].join('#'), () => {
      for (const el of page.querySelectorAll('.is-asked, .is-shown')) el.classList.remove('is-asked', 'is-shown');
      all.forEach((q, i) => { if (on[i] || showing()) return; for (const el of [q.cable && jackEl(jack(q.cable[0], 'out')), jackEl(jack((q.cable && q.cable[1]) || q.free || '', 'in')), q.knob && knobEl(knob(q.knob[0], q.knob[1]))]) if (el) el.classList.add('is-asked'); });
      const lit2 = focus.map((/** @type {string} */ f) => jackEl(jack(f, 'out')) && focus.indexOf(f) === 0 && focus.length > 1 ? jackEl(jack(f, 'out')) : jackEl(jack(f, 'in')) || knobEl(named(f, m => m.knobs))).filter(Boolean);
      for (const el of lit2) el.classList.add('is-shown');
      for (const x of KN) { mark(x.el, 'is-asked', !showing() && all.some(q => q.knob && bigOf(q.knob) === x)); mark(x.el, 'is-shown', focus.some((/** @type {string} */ f) => upper(f) === upper(x.b.module + ' ' + x.b.knob))); }
      const see = KN.find(x => x.el.classList.contains('is-shown'))?.el || lit2[lit2.length - 1]; if (see) see.scrollIntoView({ block: 'nearest', inline: 'center' }); // (watched where it happens)
    });
  }

  // ---- undo, and the lesson from its start
  const undo = kit.button(msg('app-undo'), () => { flush(); C.exec('edit.undo'); }, { icon: 'undo' }), fresh = kit.button(msg('lesson-rack-start-fresh'), () => { flush(); C.exec('studio.fresh'); }, { title: msg('lesson-rack-set-the-rack-up-again-as') });
  const kept = h('span.lv-note', null), foot = h('div.lrk-tools', null, undo, fresh, kept);
  const first = /** @type {any[]} */ (spec.lesson || []).some(s => partsOf(s.check).some(q => ON_LINE.some(k => q[k] != null)));
  const line = spec.steps && first, rackBox = h('section.lrk-rackbox', { 'aria-label': msg('lesson-rack-rack') }, line ? holding : null, page); // (what to do with a cable, by the rack)
  const el = h('div.lrk' + (line ? '.is-line' : ''), null, h('div.lrk-in', null, h('div.lrk-top', null, find, line ? null : holding), rackBox, deck, seq, foot));
  tell();
  return { el,
    paint() {
      if (!U.room.id) return; // (being set up again)
      if (turns.size && performance.now() - turnedAt > TURN) flush();
      patch(); dials(); sequencer(); wanted(); lamps();
      const busy = showing(); for (const x of [page, deck, seq, foot, find, holding]) if (x.inert !== busy) x.inert = busy;
      const none = !w.S88Doc.canUndo(); if (undo.disabled !== none) undo.disabled = none;
      live(kept, String(U.room.take), () => { kept.textContent = U.room.take ? msg('lesson-rack-this-is-how-you-left-it') : ''; });
    },
    close() { sizes.disconnect(); turns.clear(); hand = null; } };
};
})(window);
