// The instruments of three lessons (ui/lesson-room.js draws the lesson round them): the DJ decks, the tape and the drum
// and bass break. Their sound and their rules are the commands' (ui/os/app/dj.js, tape.js, dnb.js); this reads them every
// frame, draws what changed, and gives them hands: a finger, a mouse, the arrow keys.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const views = root.S88LessonRoom.views;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
/** a line of the commands' as a sentence: the decks keep their letters */
const words = (/** @type {any} */ s) => { const t = String(s || '').replace(/^✓ /, '').toLowerCase().replace(/\brec head\b/g, 'record head').replace('bright line', 'heavy line').replace(/\b(deck|on|low|play|than|to) ([ab])\b/g, (_, w, x) => w + ' ' + x.toUpperCase())
  .replace(/\bb\b/g, 'B').replace(/\ba's\b/g, "A's"); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
/** @type {Record<string, string>} */ let hues = {}; let huesAt = -1e9;
/** a colour of the theme, for a canvas */
const hue = (/** @type {string} */ n) => { if (performance.now() - huesAt > 500) { hues = {}; huesAt = performance.now(); } return hues[n] || (hues[n] = root.getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim()); };

/** a slider or a knob told its value each frame. o: { name, lo, hi, step, def, get, set, txt(v), opts, unit } */
const control = (/** @type {any} */ c, /** @type {any} */ o) => {
  const f = c.h('div.ld-ctl'), spec = () => { const v = clamp(o.get(), o.lo, o.hi); return { control: o.knob ? 'knob' : 'slider', lbl: o.name, lo: o.lo, hi: o.hi, step: o.step || 1, val: v, def: o.def || 0, unit: o.unit || '', fmt: 1, txt: o.txt(v), opts: Object.assign({ vertical: false }, o.opts) }; };
  // (a hold ends with its step: a fader still in the hand as the next step is set out must not undo it)
  let mine = -1; for (const k of ['pointerdown', 'keydown', 'wheel']) f.addEventListener(k, () => { mine = c.U.room.step; }, { capture: true, passive: true });
  root.S88HwControls.attachControl(f, spec(), { update: (/** @type {number} */ v) => { if (mine === c.U.room.step) o.set(v); }, format: o.txt });
  // (told by what it shows, not by what it was last told: a hand may have moved it since, just before it was hidden)
  f.tell = () => { const s = spec(); if (!f.classList.contains('is-dragging') && (Number(f.getAttribute('aria-valuenow')) !== s.val || f.getAttribute('aria-valuetext') !== s.txt)) f.updateInfoSpec(s); };
  return f;
};
/** the browser starts sound at a touch, and the touches here are on this page, not the instrument's hidden one */
const waker = (/** @type {any} */ c) => { const on = () => c.M.start(), kinds = ['pointerdown', 'pointerup', 'keydown']; on(); for (const k of kinds) root.addEventListener(k, on, true); return () => { for (const k of kinds) root.removeEventListener(k, on, true); }; };
/** shown or not, said once */
const shown = (/** @type {any} */ el, /** @type {boolean} */ on) => { if (el.hidden === on) el.hidden = !on; };
const lit = (/** @type {any} */ el, /** @type {string} */ cls, /** @type {boolean} */ on) => { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };

// ---- dj: both records' beats on one time scale, a deck each side with what this step needs, and the crossfader
const AB = ['A', 'B'], DECK = ['blue', 'orange'];
views.dj = c => {
  const { h, A, U, ex, live, kit } = c, dj = A.dj, sleep = waker(c), off = dj.EQ_MIN;
  const db = (/** @type {number} */ v) => v <= off ? 'off' : (v > 0 ? '+' : '') + Math.round(v) + ' dB', pct = (/** @type {number} */ v) => (v > 0 ? '+' : '') + v.toFixed(2) + '%';
  /** a record is dropped on the beat: the button acts as it is pressed, not as it is let go (a key only clicks) */
  const press = (/** @type {any} */ b, /** @type {() => void} */ act) => { let was = false; b.addEventListener('pointerdown', (/** @type {any} */ e) => { if (e.button || b.disabled) return; was = true; act(); }); b.addEventListener('pointercancel', () => { was = false; }); b.addEventListener('click', () => { if (!was) act(); was = false; }); return b; };
  let asked = false;
  const beats = h('canvas.ld-beats', { role: 'img', 'aria-label': msg('lesson-decks-the-beats-of-both-records-a') });
  const hint = h('p.ld-hint', null);
  const decks = [0, 1].map(k => {
    const name = h('span.ld-record', null), tempo = h('span.ld-tempo', null), where = h('span.ld-where', null), all = h('canvas.ld-whole', { role: 'img', 'aria-label': msg('lesson-decks-whole-of', { deck: AB[k] }) });
    const again = () => k === 1 && !U.room.finished && dj.deck(1).playing; // (the record coming in: back to its start, to drop it again)
    const play = press(kit.button('', () => {}, { name: 'Play deck ' + AB[k] }), () => ex(again() ? 'dj.cue' : 'dj.play', { deck: k }));
    const nudge = kit.group(msg('lesson-decks-push'), kit.button(msg('lesson-decks-back'), () => ex('dj.nudge', { deck: k, dir: -1 }), { icon: 'left', name: 'Push ' + AB[k] + ' back' }), kit.button(msg('lesson-decks-ahead'), () => ex('dj.nudge', { deck: k, dir: 1 }), { icon: 'right', name: 'Push ' + AB[k] + ' ahead' }));
    const slide = (/** @type {any} */ o) => control(c, Object.assign(o, { opts: Object.assign({ name: o.name + ', deck ' + AB[k], accent: 'var(--' + DECK[k] + ')' }, o.opts) }));
    const eq = (/** @type {string} */ band, /** @type {string} */ label) => slide({ name: label, lo: off, hi: dj.EQ_MAX, def: 0, get: () => dj.deck(k).eq[band], set: (/** @type {number} */ v) => ex('dj.eq', { deck: k, band, value: v }), txt: db, opts: { bipolar: false } });
    const parts = /** @type {Record<string, any>} */ ({ play, nudge, pitch: slide({ name: 'Pitch', lo: -8, hi: 8, step: 0.05, get: () => dj.deck(k).pitch, set: (/** @type {number} */ v) => ex('dj.pitch', { deck: k, value: v }), txt: pct }), hi: eq('hi', 'High'), mid: eq('mid', 'Mid'), low: eq('low', 'Low') });
    all.addEventListener('pointerdown', (/** @type {any} */ e) => { if (!U.room.finished) return; const r = all.getBoundingClientRect(); ex('dj.seek', { deck: k, at: clamp((e.clientX - r.left) / r.width, 0, 1) }); });
    all.addEventListener('keydown', (/** @type {any} */ e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 8, PageDown: -8 }[e.key]; if (!by || !U.room.finished) return; e.preventDefault(); e.stopPropagation(); const d = dj.deck(k), n = d.secs * d.bpm / 240; ex('dj.seek', { deck: k, at: clamp((d.beat / 4 + by) / n, 0, 0.999) }); });
    const el = h('section.ld-deck', { 'aria-label': msg('lesson-decks-deck', { deck: AB[k] }), style: '--ld: var(--' + DECK[k] + ')' }, h('div.ld-deck-top', null, h('b.ld-letter', null, AB[k]), name, where, tempo), all, h('div.ld-hands', null, parts.play, parts.nudge), h('div.ld-slides', null, parts.pitch, parts.hi, parts.mid, parts.low));
    return { k, el, name, tempo, where, all, parts };
  });
  const xf = control(c, { name: 'Crossfader', lo: 0, hi: 100, get: () => dj.xf(), set: (/** @type {number} */ v) => ex('dj.xfade', { value: v }), txt: (/** @type {number} */ v) => v <= 0 ? 'A only' : v >= 100 ? 'B only' : v === 50 ? 'both' : Math.round(v) + '% B', opts: { size: 'lg', name: 'Crossfader, from A to B' } });
  const cross = h('div.ld-cross', null, h('b.ld-letter', { 'aria-hidden': 'true', style: '--ld: var(--blue)' }, 'A'), xf, h('b.ld-letter', { 'aria-hidden': 'true', style: '--ld: var(--orange)' }, 'B'));
  const mark = h('span.ld-off-at', null), apart = h('span.ld-off-say', null), offset = h('div.ld-off', null, h('span', null, msg('lesson-decks-beat-of-b')), h('div.ld-off-bar', { 'aria-hidden': 'true' }, mark), apart);
  const pair = h('div.ld-decks', null, ...decks.map(d => d.el));

  /** both records close, round now: a line a beat, the bar's first heavy. Matched, the lines stand one over the other */
  const drawBeats = () => {
    const f = kit.fit(beats); if (!f) return; const { g, w, h: H } = f, a = dj.deck(0), pps = w / ((w < 500 ? 4 : 8) * 60 / Math.max(60, a.tempo || 120)), rh = H / 2;
    g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
    for (let k = 0; k < 2; ++k) {
      const d = dj.deck(k), y = k * rh, mid = y + rh / 2, per = d.tempo / 60; if (d.state !== 'READY') continue;
      g.fillStyle = hue(DECK[k]);
      for (let x = 0; x < w; x += 2) { const i = Math.floor((d.beat + (x - w / 2) / pps * per) * d.fineRate), v = (d.fine[i] || 0) * (rh / 2 - 5); if (v > 0.5) g.fillRect(x, mid - v, 2, v * 2); }
      for (let b = Math.ceil(d.beat - w / 2 / pps * per); ; ++b) { const x = w / 2 + (b - d.beat) / per * pps; if (x > w) break; if (b < 0) continue; const one = b % 4 === 0; g.fillStyle = hue(one ? 'ink' : 'mut'); g.fillRect(Math.round(x) - (one ? 1.5 : 0.5), y + 2, one ? 3 : 1, rh - 4); }
    }
    g.fillStyle = hue('line'); g.fillRect(0, rh - 0.5, w, 1);
    g.fillStyle = hue('red'); g.fillRect(w / 2 - 1, 0, 2, H);
    g.font = '700 14px ' + hue('sans'); g.textBaseline = 'top';
    for (let k = 0; k < 2; ++k) { g.fillStyle = hue('screen-bg'); g.fillRect(3, k * rh + 3, 18, 18); g.fillStyle = hue('ink'); g.fillText(AB[k], 7, k * rh + 5); }
  };
  const drawWhole = (/** @type {any} */ cvs, /** @type {any} */ d, /** @type {number} */ k) => {
    const f = kit.fit(cvs); if (!f) return; const { g, w, h: H } = f, n = d.peaks.length, at = d.secs ? d.pos / d.secs : 0;
    g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
    if (d.state !== 'READY') { g.fillStyle = hue(DECK[k]); g.fillRect(0, H - 6, w * d.progress, 6); return; }
    for (let x = 0; x < w; ++x) { const v = Math.max(0.5, (d.peaks[Math.floor(x / w * n)] || 0) * (H / 2 - 2)); g.fillStyle = hue(x / w < at ? 'mut' : DECK[k]); g.fillRect(x, H / 2 - v, 1, v * 2); }
    g.fillStyle = hue('red'); g.fillRect(Math.round(w * at) - 1, 0, 2, H);
  };

  return { el: h('div.ld.ld-dj', null, beats, hint, offset, pair, cross),
    // (asked for while the records load: it starts when they are in)
    play: () => { if (!dj.ready()) { asked = !asked; return; }
      const on = U.room.phase === 'show' ? [0] : [0, 1].filter(k => dj.deck(k).playing); // (what is being shown stops as one)
      for (const k of on.length ? on : [0]) ex('dj.play', { deck: k });
    }, playing: () => asked || dj.deck(0).playing || dj.deck(1).playing,
    paint() {
      const r = A.roomDj(), fin = !!U.room.finished, busy = U.room.phase === 'show', has = (/** @type {string} */ id) => fin || r.controls.includes(id);
      if (asked && r.ready) { asked = false; if (!dj.deck(0).playing) ex('dj.play', { deck: 0 }); }
      drawBeats();
      live(hint, r.ready + r.hint + busy + fin, () => { hint.textContent = !r.ready ? msg('lesson-decks-loading-the-records') : busy || fin ? '' : words(r.hint); hint.classList.toggle('is-ok', r.ok); });
      for (const { k, name, tempo, where, all, parts } of decks) {
        const d = dj.deck(k), ready = d.state === 'READY';
        live(name, d.name, () => { const t = d.name.toLowerCase(); name.textContent = t ? t[0].toUpperCase() + t.slice(1) : ''; });
        const t = ready ? d.tempo.toFixed(1) + ' bpm' : Math.round(d.progress * 100) + '%'; live(tempo, t, () => { tempo.textContent = t; });
        const p = ready ? 'Bar ' + (Math.floor(d.beat / 4) + 1) + ', beat ' + (Math.floor(d.beat) % 4 + 1) : ''; live(where, p, () => { where.textContent = p; });
        live(all, [ready ? Math.round(d.pos * 10) : d.progress, all.clientWidth, d.state, hue('ink')].join(), () => drawWhole(all, d, k));
        live(all.parentElement, String(fin), () => { all.classList.toggle('is-live', fin); if (fin) { all.tabIndex = 0; all.setAttribute('role', 'slider'); all.setAttribute('aria-label', msg('lesson-decks-place-in', { deck: AB[k] })); } else { all.removeAttribute('tabindex'); all.setAttribute('role', 'img'); } });
        if (fin) live(all.nextSibling, p, () => { all.setAttribute('aria-valuenow', String(Math.floor(d.beat / 4) + 1)); all.setAttribute('aria-valuetext', p); });
        for (const [id, el] of Object.entries(parts)) { shown(el, has(id + k)); if (el.tell && !el.hidden) el.tell(); }
        const back = k === 1 && !fin && d.playing; live(parts.play, d.playing + ':' + back + ready, () => { parts.play.disabled = !ready; parts.play.set(back ? 'Back to the start' : d.playing ? 'Stop ' + AB[k] : 'Play ' + AB[k], back ? 'left' : d.playing ? 'stop' : 'play'); parts.play.setAttribute('aria-label', back ? msg('lesson-decks-deck-b-back-to-its-start') : (d.playing ? msg('lesson-decks-stop', { deck: AB[k] }) : msg('lesson-decks-play', { deck: AB[k] }))); });
      }
      shown(cross, has('xf')); if (!cross.hidden) xf.tell();
      shown(offset, has('nudge1'));
      if (!offset.hidden) {
        const a = dj.apart(), both = dj.deck(0).playing && dj.deck(1).playing, ms = Math.round(a.ms), on = both && Math.abs(a.beat) <= 0.05, say = !both ? 'not playing' : on ? 'on the beat' : Math.abs(ms) + ' ms ' + (ms < 0 ? 'behind' : 'ahead');
        live(apart, say, () => { apart.textContent = say; }); live(mark, both ? String(Math.round(a.beat * 200)) : '', () => { mark.style.left = both ? 50 + a.beat * 100 + '%' : '50%'; }); lit(offset, 'is-ok', on);
      }
      if (pair.inert !== busy) { pair.inert = busy; cross.inert = busy; }
    }, close: sleep };
};

// ---- tape: the machine with the tape running past its heads, the whole tape flat under it to cut, move and loop, and
// the knobs this step is about
views.tape = c => {
  const { h, A, U, ex, live, kit } = c, T = A.tape, sleep = waker(c), WAVE = ['blue', 'orange'];
  /** what a finger has hold of @type {any} */ let hold = null;
  let spin = 0, spun = 0; /** what the keyboard has begun: a loop's start, a piece picked up @type {any} */ let begun = null;
  const secs = (/** @type {number} */ s) => root.S88Units.seconds(s, { places: 2 });

  // the machine: a reel each side, the tape between them close, the play head in the middle and the record head after it
  const machine = h('canvas.ld-machine', { role: 'img', 'aria-label': msg('lesson-decks-the-tape-machine-two-reels-the') });
  const shape = (/** @type {number} */ w, /** @type {number} */ H) => { const R = Math.min(H / 2 - 4, w * 0.12), x0 = 2 * R + 14, x1 = w - x0; return { R, cy: H / 2, x0, x1, mid: (x0 + x1) / 2, pps: (x1 - x0) / 2 }; };
  const heads = () => { const r = machine.getBoundingClientRect(), s = shape(r.width, r.height); return Object.assign(s, { r, rec: s.mid + T.state().gap * s.pps }); };
  machine.addEventListener('pointerdown', (/** @type {any} */ e) => {
    if (e.button || U.room.phase === 'show') return; const s = heads(), x = e.clientX - s.r.left, y = e.clientY - s.r.top;
    const reel = x < 2 * s.R + 8 ? s.R + 4 : x > s.r.width - 2 * s.R - 8 ? s.r.width - s.R - 4 : 0;
    if (reel) hold = { kind: 'reel', cx: reel, a: Math.atan2(y - s.cy, x - reel), turn: 0 }; else if (Math.abs(x - s.rec) < 24 && !gap.hidden) hold = { kind: 'gap', dx: x - s.rec }; else return;
    machine.setPointerCapture(e.pointerId); e.preventDefault();
  });
  machine.addEventListener('pointermove', (/** @type {any} */ e) => {
    const s = heads(), x = e.clientX - s.r.left, y = e.clientY - s.r.top;
    if (!hold) { const on = x < 2 * s.R + 8 || x > s.r.width - 2 * s.R - 8 ? 'grab' : Math.abs(x - s.rec) < 24 && !gap.hidden ? 'ew-resize' : 'default'; if (machine.style.cursor !== on) machine.style.cursor = on; return; }
    if (hold.kind === 'gap') { ex('tape.gap', { value: clamp((x - hold.dx - s.mid) / s.pps, T.GAP_MIN, T.GAP_MAX) }); return; }
    if (hold.kind !== 'reel') return;
    const a = Math.atan2(y - s.cy, x - hold.cx); let d = a - hold.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; hold.a = a; hold.turn += d; spin += d;
    if (Math.abs(hold.turn) > 0.6) { ex('tape.reel', { dir: hold.turn > 0 ? 1 : -1 }); hold.turn = 0; }
  });
  for (const k of ['pointerup', 'pointercancel']) machine.addEventListener(k, () => { hold = null; });
  const drawMachine = () => {
    const f = kit.fit(machine); if (!f) return; const { g, w, h: H } = f, st = T.state(), s = T.strip(0), q = shape(w, H), t = performance.now() / 1000;
    if (st.playing && !(hold && hold.kind === 'reel')) spin += Math.min(0.1, t - spun) * st.speed * (st.rev ? -1 : 1) * 2.2; spun = t;
    g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
    const full = clamp(s.pos / Math.max(1, s.len), 0, 1), disc = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ col) => { g.fillStyle = hue(col); g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, 7); g.fill(); };
    for (const [cx, wound] of [[q.R + 4, full], [w - q.R - 4, 1 - full]]) {
      disc(cx, q.cy, q.R, 'ink'); disc(cx, q.cy, q.R - 2, 'rec'); disc(cx, q.cy, q.R * (0.36 + 0.5 * wound), 'mut'); disc(cx, q.cy, q.R * 0.32, 'surf');
      for (let k = 0; k < 3; ++k) { const a = spin + k * Math.PI * 2 / 3; disc(cx + Math.cos(a) * q.R * 0.2, q.cy + Math.sin(a) * q.R * 0.2, q.R * 0.07, 'ink'); }
    }
    const th = Math.min(64, H - 66), y = q.cy - th / 2, [a, b] = s.loop || [0, s.len], L = Math.max(1, b - a);
    g.fillStyle = hue('rec'); g.fillRect(q.x0, y, q.x1 - q.x0, th); g.fillStyle = hue('blue');
    for (let x = q.x0; x < q.x1; x += 2) { const p = a + (((s.pos + (x - q.mid) / q.pps * T.RATE - a) % L) + L) % L, v = (s.peaks[Math.floor(p / s.len * s.peaks.length)] || 0) * (th / 2 - 3); if (v > 0.5) g.fillRect(x, q.cy - v, 2, v * 2); }
    // (the splices slant, as the blade cuts them)
    g.lineWidth = 2; g.strokeStyle = hue('red'); for (const p of [...s.cuts, ...(s.loop ? [a] : [])]) for (let k = -4; k <= 4; ++k) { const x = q.mid + (p + k * L - s.pos) / T.RATE * q.pps; if (x > q.x0 + 5 && x < q.x1 - 5 && (!k || s.loop || L === s.len)) { g.beginPath(); g.moveTo(x - 4, y + th); g.lineTo(x + 4, y); g.stroke(); } }
    const rx = q.mid + st.gap * q.pps, head = (/** @type {number} */ x, /** @type {string} */ name, /** @type {string} */ col, /** @type {CanvasTextAlign} */ al) => { g.fillStyle = hue(col); g.fillRect(x - 2, y - 8, 4, th + 16); g.fillRect(x - 9, y - 12, 18, 6); g.fillStyle = hue('ink'); g.textAlign = al; g.fillText(name, x + (al === 'right' ? 9 : al === 'left' ? -9 : 0), y - 18); };
    g.font = '600 12px ' + hue('sans'); g.textBaseline = 'alphabetic';
    head(q.mid, 'Play', 'ink', 'right'); if (st.fb > 0 || !gap.hidden) head(rx, 'Record', 'red', 'left');
    if (st.fb > 0) { g.fillStyle = hue('red'); g.fillRect(q.mid, y + th + 11, rx - q.mid, 2); g.fillStyle = hue('ink'); g.textAlign = 'center'; g.fillText(msg('lesson-decks-echo', { time: secs(st.gap / Math.max(0.1, st.speed)) }), (q.mid + rx) / 2, y + th + 25); }
    g.textAlign = 'left';
  };

  // a tape laid flat. The tool says what a hand on it does: cut it, move a piece, or pick a loop
  const PAD = 20; // (room over and under the tape, to see a piece lifted off it)
  const flat = (/** @type {number} */ k) => {
    const say = h('p.ld-read', { role: 'status' }), tool = () => k ? 'loop' : T.state().tool, on = () => usable && U.room.phase !== 'show';
    const pieceAt = (/** @type {number} */ x) => { const s = T.strip(k); return Math.max(0, s.pieces.findIndex((/** @type {number[]} */ p) => x * s.len >= p[0] && x * s.len < p[1])); };
    const tell = (/** @type {string} */ t) => { say.textContent = t; }, time = (/** @type {number} */ x) => secs(x * T.strip(k).secs);
    const cvs = kit.stage({ name: k ? 'The second tape. Arrow keys move along it, Enter starts and ends a loop' : 'The whole tape. Arrow keys move along it, Enter uses the tool, Delete takes a piece out', cls: 'ld-flat', grid: [48, 1],
      press: (/** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ e) => { begun = null; if (on() && tool()) hold = { kind: 'tape', k, tool: tool(), i: pieceAt(x), x0: x, x, cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 }; },
      drag: (/** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ e) => { if (hold && hold.k === k) Object.assign(hold, { x, dx: e.clientX - hold.cx, dy: e.clientY - hold.cy, moved: hold.moved || Math.hypot(e.clientX - hold.cx, e.clientY - hold.cy) > 5 }); },
      up: () => {
        const q = hold; hold = null; if (!q || q.kind !== 'tape' || !on()) return;
        if (q.tool === 'loop') ex('tape.loop', q.moved ? { strip: k, from: q.x0, to: q.x } : { strip: k, from: 0, to: 1 });
        else if (q.tool === 'move') { if (q.moved) ex('tape.move', { strip: k, i: q.i, to: dropAt(T.strip(k), q.i, q.x - q.x0) }); }
        else if (!q.moved) ex('tape.cut', { strip: k, at: q.x0 }); else if (Math.abs(q.dy) > 26) ex('tape.out', { strip: k, i: q.i });
      },
      move: (/** @type {number} */ x) => { const s = T.strip(k); tell(time(x) + (tool() !== 'loop' && s.pieces.length > 1 ? ', piece ' + (pieceAt(x) + 1) + ' of ' + s.pieces.length : '')); },
      key: (/** @type {number} */ x) => {
        if (!on() || !tool()) return;
        if (tool() === 'cut') { ex('tape.cut', { strip: k, at: x }); tell('Cut at ' + time(x)); return; }
        if (tool() === 'loop') { if (begun && begun.k === k) { ex('tape.loop', { strip: k, from: begun.x, to: x }); tell('Loop from ' + time(Math.min(begun.x, x)) + ' to ' + time(Math.max(begun.x, x))); begun = null; } else { begun = { k, x }; tell('The loop starts at ' + time(x) + '. Move along and press Enter to end it'); } return; }
        if (begun && begun.k === k) { ex('tape.move', { strip: k, i: begun.i, to: pieceAt(x) }); tell('Spliced in at place ' + (pieceAt(x) + 1)); begun = null; } else { begun = { k, x, i: pieceAt(x) }; tell('Piece ' + (begun.i + 1) + ' picked up. Move along and press Enter to put it down'); }
      } });
    cvs.addEventListener('keydown', (/** @type {any} */ e) => {
      if (e.key === 'Escape' && begun) { begun = null; tell('Put back'); } else if ((e.key === 'Delete' || e.key === 'Backspace') && !k && on() && tool() && T.strip(0).pieces.length > 1) { const i = pieceAt(cvs.cursor.x); ex('tape.out', { strip: 0, i }); tell('Piece ' + (i + 1) + ' taken out'); } else return;
      e.preventDefault(); e.stopPropagation();
    });
    const draw = () => {
      const f = kit.fit(cvs); if (!f) return; const { g, w, h: H } = f, s = T.strip(k), y = PAD, th = H - 2 * PAD, fx = (/** @type {number} */ p) => p / s.len * w, q = hold && hold.kind === 'tape' && hold.k === k && hold.moved ? hold : null, wave = hue(WAVE[k]);
      g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
      const piece = (/** @type {number[]} */ p, /** @type {number} */ i, /** @type {number} */ dx, /** @type {number} */ dy) => {
        const x0 = fx(p[0]), pw = fx(p[1]) - x0; g.fillStyle = hue(i % 2 ? 'line' : 'rec'); g.fillRect(x0 + dx, y + dy, pw, th);
        for (let x = 0; x < pw; ++x) { const j = Math.floor((p[0] / s.len + x / w) * s.peaks.length), v = (s.peaks[j] || 0) * (th / 2 - 2), o = s.over ? s.over[j] * (th / 2 - 2) : 0; if (v > 0.5) { g.fillStyle = wave; g.fillRect(x0 + dx + x, y + dy + th / 2 - v, 1, v * 2); } if (o > 0.5) { g.fillStyle = hue('orange'); g.fillRect(x0 + dx + x, y + dy + th / 2 - o, 1, o * 2); } }
      };
      const away = q && q.tool !== 'loop' && s.pieces.length > 1 ? q.i : -1;
      s.pieces.forEach((/** @type {number[]} */ p, /** @type {number} */ i) => { if (i !== away) piece(p, i, 0, 0); });
      g.lineWidth = 2; g.strokeStyle = hue('red'); for (const p of s.cuts) { g.beginPath(); g.moveTo(fx(p) - 5, y + th + 3); g.lineTo(fx(p) + 5, y - 3); g.stroke(); }
      if (away >= 0) {
        const p = s.pieces[away], out = q.tool === 'cut' && Math.abs(q.dy) > 26, dx = q.dx, dy = q.tool === 'cut' ? clamp(q.dy, -PAD, PAD) : 0; piece(p, away, dx, dy);
        g.strokeStyle = hue(out ? 'red' : 'ink'); g.strokeRect(fx(p[0]) + dx, y + dy, fx(p[1]) - fx(p[0]), th);
        if (q.tool === 'move') { const to = dropAt(s, away, q.x - q.x0), at = to <= away ? s.pieces[to][0] : s.pieces[to][1]; g.fillStyle = hue('green'); g.fillRect(clamp(fx(at) - 3, 0, w - 6), 0, 6, H); }
      }
      const lp = q && q.tool === 'loop' ? [Math.min(q.x0, q.x) * w, Math.max(q.x0, q.x) * w] : begun && begun.k === k && tool() === 'loop' ? [Math.min(begun.x, cvs.cursor.x) * w, Math.max(begun.x, cvs.cursor.x) * w] : s.loop ? [fx(s.loop[0]), fx(s.loop[1])] : null;
      if (lp) { // (its ends joined over the top)
        g.fillStyle = hue('screen-bg'); g.globalAlpha = 0.6; g.fillRect(0, y, lp[0], th); g.fillRect(lp[1], y, w - lp[1], th); g.globalAlpha = 1;
        g.strokeStyle = hue('green'); g.lineWidth = 3; g.strokeRect(lp[0] + 1.5, y - 5, Math.max(2, lp[1] - lp[0] - 3), th + 10);
        g.fillStyle = hue('ink'); g.font = '600 12px ' + hue('sans'); g.textBaseline = 'middle'; g.fillText(secs((lp[1] - lp[0]) / w * s.secs), clamp(lp[0], 2, w - 50), H - 7);
      }
      if (s.on && (!k || s.loop)) { g.fillStyle = hue('ink'); g.fillRect(fx(s.pos) - 1, 2, 2, H - 4); }
      if (k && !lp) { g.fillStyle = hue('ink'); g.font = '600 14px ' + hue('sans'); g.textBaseline = 'middle'; g.textAlign = 'center'; const t = 'Drag along here', tw = g.measureText(t).width; g.fillStyle = hue('screen-bg'); g.fillRect(w / 2 - tw / 2 - 8, H / 2 - 13, tw + 16, 26); g.fillStyle = hue('ink'); g.fillText(t, w / 2, H / 2); g.textAlign = 'left'; }
      if (cvs.at) { const x = cvs.at.x * w; g.fillStyle = hue('screen-bg'); g.fillRect(x - 4, 0, 8, H); g.fillStyle = hue('blue'); g.fillRect(x - 2, 0, 4, H); }
    };
    return { cvs, say, draw };
  };
  /** where a piece moved by dx (of the whole) goes: past each piece whose middle its own has passed */
  const dropAt = (/** @type {any} */ s, /** @type {number} */ i, /** @type {number} */ dx) => {
    const mid = (/** @type {number[]} */ p) => (p[0] + p[1]) / 2, at = mid(s.pieces[i]) + dx * s.len; let to = i;
    while (to < s.pieces.length - 1 && dx > 0 && at > mid(s.pieces[to + 1])) to++; while (to > 0 && dx < 0 && at < mid(s.pieces[to - 1])) to--; return to;
  };

  let usable = false;
  const a = flat(0), b = flat(1), hint = h('p.ld-hint', null);
  const tools = kit.seg('What a hand on the tape does', [['cut', 'Cut', '', 'Click the tape to cut it. Drag a piece off to take it out'], ['move', 'Move', '', 'Drag a piece along the tape to another place'], ['loop', 'Loop', '', 'Drag along the tape to loop that stretch. A click ends the loop']], '', (/** @type {string} */ v) => { begun = null; ex('tape.tool', { tool: v }); });
  const bench = h('div.ld-bench', null, tools, kit.button(msg('lesson-decks-new-tape'), () => ex('tape.fresh'), { title: msg('lesson-decks-the-phrase-as-it-was-recorded') }), a.say);
  const drift = h('canvas.ld-drift', { role: 'img', 'aria-label': msg('lesson-decks-when-each-loop-starts-over-the') }), together = h('p.lv-note', null);
  const second = h('div.ld-second', null, h('div.ld-bench', null, h('h4.lv-lbl', null, msg('lesson-decks-second-tape')), b.say), b.cvs, drift, together);
  const pc = (/** @type {number} */ v) => Math.round(v * 100) + '%';
  const speed = control(c, { name: 'Speed', lo: T.SPEED_MIN, hi: T.SPEED_MAX, step: 0.01, def: 1, get: () => T.state().speed, set: (/** @type {number} */ v) => ex('tape.speed', { value: v }), txt: (/** @type {number} */ v) => v === 1 ? 'as made' : v.toFixed(2) + '×', opts: { curve: 'log' } });
  const gap = control(c, { name: 'Head gap', lo: T.GAP_MIN, hi: T.GAP_MAX, step: 0.01, def: 0.3, get: () => T.state().gap, set: (/** @type {number} */ v) => ex('tape.gap', { value: v }), txt: secs });
  const feedback = control(c, { name: 'Feedback', lo: 0, hi: T.FB_MAX, step: 0.01, get: () => T.state().fb, set: (/** @type {number} */ v) => ex('tape.feedback', { value: v }), txt: pc });
  const wear = control(c, { name: 'Wear', lo: 0, hi: 1, step: 0.01, get: () => T.state().wear, set: (/** @type {number} */ v) => ex('tape.wear', { value: v }), txt: pc });
  const reverse = kit.button(msg('lesson-decks-reverse'), () => ex('tape.reverse'), { icon: 'clipReverse', pressed: false }), record = kit.button(msg('lesson-decks-record-a-pass'), () => ex('tape.record'), { icon: 'rec', title: msg('lesson-decks-the-tape-as-it-plays-now') });
  const parts = /** @type {Record<string, any>} */ ({ speed, gap, feedback, wear, reverse, record });
  const acts = h('div.ld-hands', null, reverse, record), hands = h('div.ld-panel', null, h('div.ld-slides', null, speed, gap, feedback, wear), acts);

  const drawDrift = (/** @type {any} */ d) => {
    const f = kit.fit(drift); if (!f) return; const { g, w, h: H } = f, st = T.state(), span = clamp(d.meet ? d.meet * 1.15 : 12, 6, 30), pps = w / span, len = [d.la, d.lb];
    g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
    const first = [0, 1].map(k => { const s = T.strip(k), [p, q] = s.loop || [0, s.len], at = (s.pos - p) / Math.max(1, q - p); return (st.rev ? at : 1 - at) * len[k]; });
    for (let t = first[0]; t < span; t += len[0]) { const r = (((t - first[1]) % len[1]) + len[1]) % len[1]; if (r < 0.03 || len[1] - r < 0.03) { g.fillStyle = hue('green'); g.fillRect(t * pps - 3, 0, 8, H); } }
    for (let k = 0; k < 2; ++k) { g.fillStyle = hue(WAVE[k]); for (let t = first[k]; t < span; t += len[k]) g.fillRect(t * pps, k * H / 2 + 2, 2, H / 2 - 4); }
  };

  return { el: h('div.ld.ld-tape', null, machine, hint, bench, h('div.ld-first', null, a.cvs), second, hands), play: 'tape.play', playing: () => T.state().playing,
    paint() {
      const r = A.roomTape(), st = T.state(), s = c.step(), fin = !!U.room.finished, busy = U.room.phase === 'show', has = (/** @type {string} */ id) => fin || r.controls.includes(id);
      usable = has('tools') || !!(s && s.set && s.set.tool); // (a step that only listens or turns a knob: the tape is to look at)
      for (const [id, el] of Object.entries(parts)) { shown(el, has(id)); if (el.tell && !el.hidden) el.tell(); }
      shown(hands, Object.keys(parts).some(has)); shown(acts, has('reverse') || has('record')); shown(bench, usable);
      if (hands.inert !== busy) { hands.inert = busy; bench.inert = busy; }
      live(reverse, String(st.rev), () => reverse.set(st.rev ? 'Backwards' : 'Reverse', 'clipReverse', st.rev));
      live(tools, st.tool, () => tools.set(st.tool));
      live(hint, r.hint + busy + fin, () => { hint.textContent = busy || fin ? '' : words(r.hint); hint.hidden = !hint.textContent; hint.classList.toggle('is-ok', r.ok); });
      if (a.cvs.tabIndex !== (usable ? 0 : -1)) a.cvs.tabIndex = usable ? 0 : -1; lit(a.cvs, 'is-look', !usable);
      if (begun && (begun.step !== undefined ? begun.step : (begun.step = U.room.step)) !== U.room.step) begun = null;
      shown(second, T.strip(1).on);
      drawMachine(); a.draw();
      if (!second.hidden) { b.draw(); const two = !!T.strip(1).loop, d = T.drift(); shown(drift, two); shown(together, two); if (two) { drawDrift(d); const t = 'Loops of ' + secs(d.la) + ' and ' + secs(d.lb) + '. ' + (d.meet ? 'They start together every ' + d.meet.toFixed(1) + ' seconds.' : 'They never quite start together.'); live(together, t, () => { together.textContent = t; }); } }
    }, close: sleep };
};

// ---- dnb: the break cut into slices, a grid to put them back on, a roll for each bass part, and the switch in blocks
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']; // (flats: it is in F minor)
views.dnb = c => {
  const { h, A, C, U, M, spec, ex, live, kit } = c, D = A.dnb, sleep = waker(c), sl = D.slices(), HALF = 2, ROLLING = 1;
  const check = () => (c.step() || {}).check || {}, busy = () => U.room.phase === 'show', shows = (/** @type {string} */ id) => busy() && (U.room.focus || []).includes(id);
  const playing = (/** @type {number} */ t) => { const p = A.playStep(t); return p == null ? -1 : Math.floor(p); };
  const current = () => M.status && M.status.cur ? M.status.cur[0] : M.song.tracks[0].cur;

  // the slices: each its piece of the wave, on two lines where the page is narrow
  const wave = h('div.ld-slices.k-rove', { role: 'radiogroup', 'aria-label': msg('lesson-decks-the-break-cut-into-slices') });
  const cuts = sl.map((/** @type {any} */ s, /** @type {number} */ k) => {
    const n = (sl[k + 1] ? sl[k + 1].at : 16) - s.at, cvs = h('canvas', { 'aria-hidden': 'true' });
    const b = h('button.ld-slice.is-' + s.kind, { role: 'radio', 'aria-checked': 'false', 'data-slice': k, 'aria-label': msg('lesson-decks-slice', { name: s.name, sound: s.label }), title: msg('lesson-decks-hear-it-and-choose-it'), style: `--at:${s.at + 1};--at8:${s.at % 8 + 1};--n:${n}`, onclick: () => ex('dnb.slice', { k }) }, h('span.ld-slice-name', null, h('b', null, s.name), h('span', null, s.label)), cvs);
    wave.append(b); return { b, cvs, at: s.at, n };
  });
  const paintWave = () => {
    const pk = D.peaks(), full = pk.some((/** @type {number} */ v) => v > 0), at = D.view() === 'break' ? playing(0) % 16 : -1, sel = D.sel();
    cuts.forEach((/** @type {any} */ q, /** @type {number} */ k) => {
      live(q.b, String(k === sel), () => { q.b.setAttribute('aria-checked', String(k === sel)); if (!wave.contains(document.activeElement)) q.b.tabIndex = k === sel ? 0 : -1; });
      lit(q.b, 'is-now', at >= q.at && at < q.at + q.n); lit(q.b, 'is-shown', shows('SLICE ' + k));
      live(q.cvs, [full, q.cvs.clientWidth, hue('ink')].join(), () => { const f = kit.fit(q.cvs); if (!f) return; const { g, w, h: H } = f; g.clearRect(0, 0, w, H); g.fillStyle = root.getComputedStyle(q.b).getPropertyValue('--kind-ink').trim() || hue('ink');
        for (let x = 0; x < w; ++x) { const v = Math.max(0.5, (pk[Math.floor((q.at + x / w * q.n) / 16 * pk.length)] || 0) * (H / 2 - 1)); g.fillRect(x, H / 2 - v, 1, v * 2); } });
    });
  };

  /** a pattern's cells, a bar or two; read: only to look at */
  const cells = (/** @type {() => number} */ pat, /** @type {number} */ bars, /** @type {string} */ name, /** @type {boolean} */ read) => {
    const all = Array.from({ length: bars * 16 }, (_, s) => h(read ? 'span.ld-cell' : 'button.ld-cell', read ? null : { 'data-cell': s, onclick: () => ex('dnb.put', { s }) }));
    const rows = Array.from({ length: bars }, (_, r) => h('div.ld-bar', null, ...(read ? [] : [h('span.ld-bar-name', null, msg('lesson-decks-bar-number', { index: r + 1 }))]), h('div.ld-cells', null, ...all.slice(r * 16, r * 16 + 16))));
    const el = h('div.ld-grid' + (read ? '.is-read' : '.k-rove'), { role: read ? 'img' : 'toolbar', 'aria-label': name }, ...rows);
    return { el, paint() {
      const p = pat(), q = D.pattern(p), len = q ? q.len || 16 : 16, now = playing(0), at = now >= 0 && current() === p ? now % len : -1, k = check(), aim = read || busy() ? [] : k.dnb === 'cells' ? k.at : k.dnb === 'half' ? [0, 8] : k.dnb === 'fill' ? [28, 29, 30, 31] : [];
      if (bars > 1) shown(rows[1], len > 16);
      all.forEach((b, s) => {
        const v = s < len ? D.cell(p, s) : -1, x = sl[v];
        live(b, v + ':' + aim.includes(s), () => { b.textContent = x ? x.name : String(s % 16 + 1); b.className = 'ld-cell' + (x ? ' is-' + x.kind : '') + (aim.includes(s) ? ' is-aim' : '') + (s % 4 ? '' : ' is-beat'); if (!read) b.setAttribute('aria-label', (len > 16 ? 'Bar ' + (Math.floor(s / 16) + 1) + ', cell ' : 'CELL ') + (s % 16 + 1) + ': ' + (x ? x.label : 'empty')); });
        lit(b, 'is-now', s === at); if (!read) lit(b, 'is-shown', shows('CELL ' + s));
      });
    } };
  };
  const grid = cells(() => D.gridPat(), 2, 'The grid: put the chosen slice in a cell, or take it out', false), chosen = h('p.lv-note', null);
  const pitch = control(c, { name: 'Pitch', lo: -12, hi: 12, step: 1, get: () => D.pitch(), set: (/** @type {number} */ v) => ex('dnb.pitch', { value: v }), txt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' st', opts: { size: 'lg', name: 'Pitch of the break, in semitones' } });
  const gridBox = h('div.lv-stack', null, chosen, grid.el, pitch);

  // the roll: two bars, or one at a time where the page is narrow; the break above it, to play against
  const rollName = h('h4.lv-lbl', null), names = h('div.ld-notes', { 'aria-hidden': 'true' }), over = h('canvas.ld-over', { role: 'img', 'aria-label': msg('lesson-decks-the-break-its-snares-marked') }), rollSay = h('p.ld-read', { role: 'status' });
  let bar = 0, len = 2; /** @type {any} */ let drag = null;
  const span = () => (roll.clientWidth && roll.clientWidth < 560 ? 16 : 32), from = () => (span() === 16 ? bar * 16 : 0);
  const place = (/** @type {number} */ x, /** @type {number} */ y) => { const r = D.roll(); return { s: from() + clamp(Math.floor(x * span()), 0, span() - 1), n: r.rows[clamp(r.rows.length - 1 - Math.floor(y * r.rows.length), 0, r.rows.length - 1)] }; };
  const noteName = (/** @type {number} */ n) => NAMES[n % 12] + (Math.floor(n / 12) - 1);
  const roll = kit.stage({ name: 'The notes. Arrow keys move, Enter puts a note in or takes it out', cls: 'ld-roll', grid: [32, 8],
    press: (/** @type {number} */ x, /** @type {number} */ y) => { if (busy() || !D.roll()) return; const p = place(x, y); drag = { s: p.s, n: p.n, to: p.s }; },
    drag: (/** @type {number} */ x) => { if (drag) drag.to = place(x, 0).s; },
    up: () => { const d = drag; drag = null; if (d && !busy()) ex('dnb.note', { s: Math.min(d.s, d.to), n: d.n, l: d.to === d.s ? len : Math.abs(d.to - d.s) + 1 }); },
    move: (/** @type {number} */ x, /** @type {number} */ y) => { if (!D.roll()) return; const p = place(x, y); rollSay.textContent = msg('lesson-decks-cell', { note: noteName(p.n), bar: Math.floor(p.s / 16) + 1, cell: p.s % 16 + 1 }); },
    key: (/** @type {number} */ x, /** @type {number} */ y) => { if (busy() || !D.roll()) return; const p = place(x, y); ex('dnb.note', { s: p.s, n: p.n, l: len }); } });
  const barPick = kit.seg('Bar', [[0, 'Bar 1'], [1, 'Bar 2']], 0, (/** @type {number} */ v) => { bar = v; }), length = kit.stepper('steps a tapped note lasts', 2, 1, 16, (/** @type {number} */ n) => { len = n; });
  const PART = ['', 'green', 'blue', 'violet'];
  const drawRoll = () => {
    const r = D.roll(), f = kit.fit(roll), o = kit.fit(over); if (!r || !f || !o) return;
    const { g, w, h: H } = f, n = span(), s0 = from(), cw = w / n, rh = H / r.rows.length, snares = D.snareCells(), at = playing(r.t), pat = D.pattern(ROLLING), pl = pat ? pat.len || 16 : 16;
    g.fillStyle = hue('screen-bg'); g.fillRect(0, 0, w, H);
    for (let i = 0; i < n; ++i) { const s = s0 + i; if (r.t === 2 && snares.includes(s)) { g.globalAlpha = 0.28; g.fillStyle = hue('red'); g.fillRect(i * cw, 0, cw, H); g.globalAlpha = 1; } if (s === at % 32 && at >= 0) { g.fillStyle = hue('line'); g.fillRect(i * cw, 0, cw, H); } }
    r.rows.forEach((/** @type {number} */ x, /** @type {number} */ i) => { if (x % 12 === 5) { g.globalAlpha = 0.5; g.fillStyle = hue('rec'); g.fillRect(0, (r.rows.length - 1 - i) * rh, w, rh); g.globalAlpha = 1; } });
    for (let i = 0; i <= n; ++i) { g.fillStyle = hue(i % 16 === 0 ? 'ink' : i % 4 === 0 ? 'mut' : 'line'); g.fillRect(i * cw - 0.5, 0, 1, H); }
    g.fillStyle = hue('line'); for (let i = 1; i < r.rows.length; ++i) g.fillRect(0, i * rh - 0.5, w, 1);
    const box = (/** @type {number} */ s, /** @type {number} */ note, /** @type {number} */ l) => { const i = r.rows.indexOf(note), x0 = Math.max(0, s - s0), x1 = Math.min(n, s + l - s0); return i < 0 || x1 <= x0 ? null : [x0 * cw + 1.5, (r.rows.length - 1 - i) * rh + 3, (x1 - x0) * cw - 3, rh - 6]; };
    for (const q of r.q ? r.q.notes : []) { const b = box(q.s, q.n, q.l || 1); if (b) { g.fillStyle = hue(PART[r.t] || 'blue'); g.fillRect(b[0], b[1], b[2], b[3]); } }
    if (drag) { const b = box(Math.min(drag.s, drag.to), drag.n, Math.abs(drag.to - drag.s) + 1); if (b) { g.strokeStyle = hue('ink'); g.lineWidth = 3; g.strokeRect(b[0], b[1], b[2], b[3]); } }
    if (roll.at) { const p = place(roll.at.x, roll.at.y), b = box(p.s, p.n, 1); if (b) { g.strokeStyle = hue('screen-bg'); g.lineWidth = 6; g.strokeRect(b[0], b[1], b[2], b[3]); g.strokeStyle = hue('ink'); g.lineWidth = 3; g.strokeRect(b[0], b[1], b[2], b[3]); } }
    const q = o.g; q.fillStyle = hue('screen-bg'); q.fillRect(0, 0, o.w, o.h); q.font = '700 12px ' + hue('sans'); q.textAlign = 'center'; q.textBaseline = 'middle';
    for (let i = 0; i < n; ++i) { const s = s0 + i, x = sl[D.cell(ROLLING, s % pl)], sn = snares.includes(s); if (sn) { q.fillStyle = hue('red'); q.fillRect(i * cw + 0.5, 0, cw - 1, o.h); } if (x) { q.fillStyle = sn ? '#fff' : hue('ink'); q.fillText(x.name, (i + 0.5) * cw, o.h / 2); } }
  };
  /** the reese's knobs, in per cent of their travel, as the lesson counts them */
  const knobs = h('div.ld-knobs', { role: 'group', 'aria-label': msg('lesson-decks-the-reese') }), turn = (spec.knobs || []).map((/** @type {any} */ b) => {
    const now = () => A.roomKnob(b.module, b.knob), at = () => { const k = now(); return k ? Math.round(A.roomTravel(b, k).at(k.value) * 100) : 0; };
    const f = control(c, { knob: true, name: b.label, lo: 0, hi: 100, def: at(), get: at, txt: (/** @type {number} */ v) => Math.round(v) + '%', opts: { size: 'lg', accent: 'var(--blue)' },
      set: (/** @type {number} */ v) => { const k = now(); if (!k) return; Object.assign(U.design, { tool: 5, prog: U.room.prog }); ex('design.param', { id: k.node, name: k.param, value: A.roomTravel(b, k).to(v / 100) }); } }); // (the design the commands turn: the reese's)
    knobs.append(f); return { f, b };
  });
  const rollBox = h('div.ld-rollbox', null, knobs, h('div.ld-roll-top', null, rollName, barPick, h('div.ld-len', null, h('span', null, msg('lesson-decks-note-length')), length)), h('div.ld-rollgrid', null, h('span.ld-over-name', null, msg('lesson-decks-break')), over, names, roll), rollSay);

  // the switch: eight blocks of two bars, and the two patterns they are made of
  const blocks = Array.from({ length: 8 }, (_, i) => h('button.ld-block', { 'data-block': i, onclick: () => ex('dnb.block', { i }) }, h('b', null), h('span', null, msg('lesson-decks-two-bars', { first: i * 2 + 1, last: i * 2 + 2 }))));
  const rolls = cells(() => ROLLING, 1, 'The rolling pattern', true), halves = cells(() => HALF, 1, 'The half-time pattern', true);
  const switchBox = h('div.lv-stack', null, h('div.ld-blocks.k-rove', { role: 'toolbar', 'aria-label': msg('lesson-decks-sixteen-bars-two-to-a-block') }, ...blocks), h('div.ld-pair', null, h('div', null, h('h4.lv-lbl', null, msg('lesson-decks-roll')), rolls.el), h('div', null, h('h4.lv-lbl', null, msg('lesson-decks-half')), halves.el)));
  const hint = h('p.ld-hint', null);

  return { el: h('div.ld.ld-dnb', null, hint, wave, gridBox, rollBox, switchBox), close: sleep, paint() {
    const v = D.view(), k = check(), r = D.roll(), on = v === 'grid' || v === 'half', say = busy() || U.room.finished ? '' : words(A.roomDnbHint());
    live(hint, say, () => { hint.textContent = say; }); shown(hint, !!say);
    shown(wave, on || v === 'break'); lit(wave, 'is-big', v === 'break'); shown(gridBox, on); shown(rollBox, !!r); shown(switchBox, v === 'switch');
    for (const x of [wave, gridBox, rollBox, switchBox]) if (x.inert !== busy()) x.inert = busy();
    if (!wave.hidden) paintWave();
    if (on) {
      grid.paint(); const s = sl[D.sel()], t = s ? 'SLICE ' + s.name + ', ' + s.label.toLowerCase() + ', goes in the cell you choose.' : ''; live(chosen, t, () => { chosen.textContent = t; });
      shown(pitch, v === 'half' || k.dnb === 'pitch'); if (!pitch.hidden) pitch.tell();
    }
    if (r) {
      live(rollName, r.name, () => { const t = String(r.name).toLowerCase(); rollName.textContent = t[0].toUpperCase() + t.slice(1); });
      live(names, r.rows.join(), () => names.replaceChildren(...r.rows.slice().reverse().map((/** @type {number} */ n) => h('span' + (n % 12 === 5 ? '.is-root' : ''), null, noteName(n)))));
      shown(barPick, span() === 16); drawRoll();
      shown(knobs, !!k.knob); if (k.knob) for (const { f, b } of turn) { f.tell(); lit(f, 'is-aim', b.module === String(k.knob[0]).toUpperCase() && b.knob === String(k.knob[1]).toUpperCase()); }
    }
    if (v === 'switch') {
      const p = D.plan(), now = playing(0), at = now >= 0 && current() === 3 ? Math.floor(now / 32) : -1;
      blocks.forEach((b, i) => { live(b, p[i], () => { b.firstElementChild.textContent = p[i] === 'H' ? msg('lesson-decks-half') : msg('lesson-decks-roll'); b.classList.toggle('is-half', p[i] === 'H'); b.setAttribute('aria-label', (p[i] === 'H' ? msg('lesson-decks-bars-half', { first: i * 2 + 1, last: i * 2 + 2 }) : msg('lesson-decks-bars-rolling', { first: i * 2 + 1, last: i * 2 + 2 }))); }); lit(b, 'is-now', i === at); });
      rolls.paint(); halves.paint();
    }
  } };
};
})(window);
