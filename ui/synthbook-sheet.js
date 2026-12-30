// A DRAWN SYNTHESIZER THAT WORKS: a page of the Synth Book (ui/synthbook-pages.js, drawn by ui/kit/sketch-paper.js) with its controls
// under the hand. The book's notebook (ui/synthbook.js) shows one alone, and a rack shows it as the face of a whole instrument
// (ui/rack-whole.js). It holds no state and plays nothing: each says what a turn and a key do.
//   svg(page, state), stateOf(page, sheet), bind(svg, page, state, hand), show(svg, page, state, now)
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const Lab = root.S88SynthbookLab;
const f1 = n => (Math.round(n * 10) / 10).toString();

/** the controls of a page, as the drawing takes them: AT, its sheet by the names os/core/lab-synthbook.js gives them */
function stateOf(page, at) {
  const sp = page && page.spec || {};
  const get = k => at[k];
  const params = {}, rockers = {}, xys = {}, matrices = {}, bars = {}, steps = {};
  if (sp.ribbon) params[sp.ribbon.id] = get(sp.ribbon.id);
  [...(sp.knobs || []), ...(sp.sliders || [])].forEach(k => { params[k.id] = get(k.id); });
  (sp.rockers || []).forEach(k => { rockers[k.id] = !!get(k.id); });
  (sp.xys || []).forEach(k => { xys[k.id] = { x: get(k.id + '.x'), y: get(k.id + '.y') }; });
  (sp.matrices || []).forEach(k => { const m = matrices[k.id] = {}; for (let r = 0; r < k.rows; r++) for (let c = 0; c < k.cols; c++) if (get(`${k.id}.${r + 1}.${c + 1}`)) m[`${r}:${c}`] = true; });
  (sp.bars || []).forEach(k => { bars[k.id] = Array.from({ length: k.count || 16 }, (_, i) => get(`${k.id}.${i + 1}`)); });
  (sp.steps || []).forEach(k => { steps[k.id] = Array.from({ length: k.count || 16 }, (_, i) => !!get(`${k.id}.${i + 1}`)); });
  return { params, rockers, xys, matrices, bars, steps };
}

/** the drawing as SVG text, its controls as STATE has them; MORE of its spec put over its own */
const svg = (page, state, more) => root.S88Sketch.compilePage({ ...page.spec, title: page.title, year: page.year, subtitle: page.subtitle, chapter: page.num, accent: page.accent, ...more }, state);

/** what moves on it: NOW is { on: it is played, vu: 0 to 1, wave: samples, or null, held: the key down since { at }, step: of its row, or -1 } */
function show(svg, page, st, now) {
  const pwr = now.on ? 1 : 0;

  // Live wires & knob halos
  svg.querySelectorAll('.sb-wire-live').forEach(el => {
    el.style.opacity = (pwr * (0.45 + 0.50 * now.vu)).toFixed(2);
  });
  svg.querySelectorAll('.sb-knob-glow').forEach(el => {
    el.style.opacity = (pwr * (0.28 + 0.58 * now.vu)).toFixed(2);
  });

  // Scope: what is heard, from where it next climbs through nothing
  const sc = svg.querySelector('[data-sb-plot="scope"]');
  if (sc) {
    const x = Number(sc.dataset.x), y = Number(sc.dataset.y), w = Number(sc.dataset.w), h = Number(sc.dataset.h);
    const heard = now.wave, n = 180;
    let from = 0, d = '', top = 0.05;
    if (heard) { for (let i = 1; i < heard.length / 2; i++) if (heard[i - 1] <= 0 && heard[i] > 0) { from = i; break; } for (let i = 0; i < 1000; i++) top = Math.max(top, Math.abs(heard[from + i] || 0)); }
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), v = heard ? (heard[from + Math.round(t * 1000)] || 0) / top : 0;
      d += (i === 0 ? 'M ' : 'L ') + f1(x + 6 + t * (w - 12)) + ' ' + f1(y + h * 0.5 - v * h * 0.4) + ' ';
    }
    sc.setAttribute('d', d);
  }

  // The wavetable's place in its table, and phase distortion's bent clock, from their knobs
  const ws = svg.querySelector('[data-sb-plot="wavestack"]');
  if (ws && st) {
    const x = Number(ws.dataset.x), y = Number(ws.dataset.y), w = Number(ws.dataset.w), h = Number(ws.dataset.h), at = st.params.index;
    let d = '';
    for (let i = 0; i < 60; i++) { const a = i / 59, s = Math.sin(a * Math.PI * 2) * (1 - at) + Math.sin(a * Math.PI * 2 * (1 + Math.round(at * 6))) * at; d += (i ? 'L ' : 'M ') + f1(x + 14 + at * 32 + a * (w - 58)) + ' ' + f1(y + h - 16 - at * (h - 28) - s * 9) + ' '; }
    ws.setAttribute('d', d);
  }
  const pw = svg.querySelector('[data-sb-plot="phasewarp"]');
  if (pw && st) {
    const x = Number(pw.dataset.x), y = Number(pw.dataset.y), w = Number(pw.dataset.w), h = Number(pw.dataset.h), knee = 0.5 - 0.48 * Math.min(1, st.params.dcw * 1.1 * st.params.st1);
    pw.setAttribute('d', `M ${x + 8} ${y + h - 8} L ${f1(x + 8 + knee * (w - 16))} ${f1(y + h * 0.5)} L ${x + w - 8} ${y + 8}`);
  }

  // VU needle
  const vu = svg.querySelector('[data-sb-plot="vu"]');
  if (vu) {
    const cx = Number(vu.dataset.cx), by = Number(vu.dataset.by), len = Number(vu.dataset.len);
    const ang = (-40 + Math.min(1, now.vu) * 80 - 90) * Math.PI / 180;
    vu.setAttribute('x2', f1(cx + Math.cos(ang) * len));
    vu.setAttribute('y2', f1(by + Math.sin(ang) * len));
    vu.setAttribute('stroke', pwr ? '#c82e18' : '#16130f');
  }

  // The 8-sec tape meter
  const tm = svg.querySelector('[data-sb-plot="tapemeter"]');
  if (tm) {
    const w = Number(tm.dataset.w);
    const held = now.held, pos = held ? Math.min(1, (Date.now() - held.at) / 8000) : 0; // (a key held: its strip runs, and stops at its end)
    tm.setAttribute('width', f1(pos * w));
  }

  // Playhead highlight on step rows
  if (page && page.notes) {
    const n = 16 / ((page.spec.steps[0].count) || 16);
    svg.querySelectorAll('.sb-step').forEach(el => {
      const idx = Number(el.dataset.sbStep.split(':')[1]);
      el.classList.toggle('is-playhead', pwr === 1 && now.step >= 0 && idx === Math.floor(now.step / n));
    });
  }
}

// The same turn from the plot or its control, without replacing the sheet.
function plotted(svg, page, st, turn) {
  const HW = root.S88HwControls, get = k => st.params[k];
  function show(k) {
    // A cutoff relative to the played note has no fixed frequency.
    const wire = Lab.wiresOf(page).find(w => w.control === k);
    if (wire?.curve === 'log') {
      const v = HW.valueAt(get(k), wire.lo, wire.hi, wire.curve);
      if (wire.place.endsWith('.i_cutoff/v')) return HW.formatValue(v, { unit: 'Hz' });
      if (k === 'atk' || k === 'dec') return HW.formatValue(v, { unit: 'ms' });
      if (/^st[024]$/.test(k)) return HW.formatValue(1000 * v, { unit: 'ms' });
    }
    return root.S88Units.percent(Math.round(get(k) * 100));
  }
  const redraw = [], curves = [], bars = new Map();
  function put(set) {
    Object.assign(st.params, set);
    turn(set);
    for (const [id, v] of Object.entries(set)) {
      const knob = svg.querySelector('[data-sb-knob="' + id + '"]');
      if (knob) {
        const { cx, cy, r } = knob.dataset;
        const rad = (-225 + v * 270) * Math.PI / 180;
        const ln = knob.querySelector('.sb-knob-ptr');
        for (const [n, length] of [[1, .24], [2, .88]]) {
          ln.setAttribute('x' + n, f1(+cx + Math.cos(rad) * r * length));
          ln.setAttribute('y' + n, f1(+cy + Math.sin(rad) * r * length));
        }
      }
      const sl = svg.querySelector('[data-sb-slider="' + id + '"]');
      if (sl) {
        const u = sl.dataset.drawbar === '1' ? v : 1 - v;
        sl.querySelector('.sb-slider-cap').setAttribute('y', f1(+sl.dataset.y + u * (sl.dataset.h - 14)));
      }
    }
    for (const draw of redraw) draw();
  }
  for (const { kind, x, y, w, h } of page.spec.plots || []) {
    const path = svg.querySelector('[data-sb-plot="' + kind + '"]');
    if (kind === 'filter' || kind === 'envelope') {
      const keys = kind === 'envelope' ? ['atk', 'dec', 'sus'] :
        ['cutoff', 'res', 'regen'].filter(k => k in st.params);
      curves.push({ keys, path, box: [x + 8, y + 9, w - 16, h - 17] });
    }
    if (kind === 'wavestack') {
      redraw.push(HW.plotGrip(svg, {
        id: 'index', name: msg('plot-index'),
        point: () => [x + 14 + get('index') * 32, HW.axis(y + h - 16, y + 12)],
        read: () => [get('index')], write: index => put({ index }), text: () => show('index'),
      }));
    }
    if (kind === 'stages') {
      // Each time gets its own horizontal span. The level can reach zero
      // without losing the point or crossing another stage.
      const level = HW.axis(y + h - 6, y + 6), points = [];
      for (let i = 0; i < 3; i++) {
        const time = 'st' + 2 * i, loud = 'st' + (2 * i + 1);
        const across = HW.axis(x + (i + .18) * w / 3, x + (i + .94) * w / 3);
        points.push(() => [across.at(get(time)), level.at(get(loud))].join(' '));
        redraw.push(HW.plotGrip(svg, {
          id: time, name: msg('plot-stage', { index: i + 1 }),
          point: () => [across, level], read: () => [get(time), get(loud)],
          write: (t, v) => put({ [time]: t, [loud]: v }),
          text: () => show(time) + ' · ' + show(loud),
        }));
      }
      redraw.push(() => path.setAttribute('d', 'M' + x + ' ' + level.at(0) + ' L' + points.map(f => f()).join(' L')));
    }
  }
  if (curves.length) redraw.push(HW.curves(svg, curves, get, put, show));
  for (const box of page.spec.bars || []) {
    if (box.id !== 'harm') continue;
    const level = HW.axis(box.y + box.h - 6, box.y + 6);
    const nodes = [...svg.querySelectorAll('.sb-bar')];
    nodes.forEach((bar, i) => {
      const id = 'harm.' + (i + 1), read = () => st.bars.harm[i];
      const fill = bar.querySelector('.sb-bar-fill');
      function draw(v) {
        fill.setAttribute('y', f1(level.at(v)));
        fill.setAttribute('height', f1(level.at(0) - level.at(v)));
      }
      const place = HW.plotGrip(svg, {
        id, name: msg('plot-partial', { index: i + 1 }), sweep: true,
        point: () => [box.x + (i + .5) * box.w / nodes.length, level],
        read: () => [read()], text: () => root.S88Units.percent(Math.round(read() * 100)),
        write(v) {
          st.bars.harm[i] = v;
          turn({ [id]: v });
          draw(v);
        },
      });
      draw(read());
      bars.set(bar, place);
    });
  }
  for (const draw of redraw) draw();
  return { put, bars, show };
}

/** its controls under the hand: HAND is { turn(set, grip, held), done(), note(midi, velocity), off(), say(text) }. A GRIP is one press of a finger
 * or one control under the arrow keys: all it moves is one step back, and done() is its end. Gives what ends it all: a page that is
 * drawn again under a finger leaves no note sounding */
function bind(svg, page, st, hand) {
  let grip = 0, pressed = false, last = null, held = null; const open = new Set();
  const turn = set => hand.turn(set, grip, pressed), done = () => { if (hand.done) hand.done(); };
  const playNote = (n, v) => { if (held) held.classList.remove('is-down'); held = svg.querySelector(`[data-sb-midi="${n}"]`); if (held) held.classList.add('is-down'); hand.note(n, v); };
  const releaseNote = () => { if (held) held.classList.remove('is-down'); held = null; hand.off(); };

  svg.setAttribute('role', 'group');
  svg.style.setProperty('--grip', page.accent);
  /** one finger, from its press E to its end, wherever that is and whatever becomes of the drawing: MOVE each time it moves, then END, once */
  const follow = (e, move, end) => {
    const over = ev => { if (ev && ev.pointerId !== undefined && ev.pointerId !== e.pointerId) return; for (const [t, f] of ON) root.removeEventListener(t, f, true); open.delete(over); pressed = false; if (end) end(); done(); };
    const ON = [['pointermove', ev => { if (ev.pointerId === e.pointerId && move) move(ev); }], ['pointerup', over], ['pointercancel', over], ['pagehide', over], ['blur', ev => { if (ev.target === root) over(); }]];
    for (const [t, f] of ON) root.addEventListener(t, f, true); open.add(over);
  };
  const at = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const unit = v => Math.max(0, Math.min(1, v));
  svg.addEventListener('pointerdown', () => { ++grip; pressed = true; last = null; }, true);
  svg.addEventListener('keydown', ev => { pressed = false; if (last !== ev.target) { last = ev.target; ++grip; } }, true);
  const { put, bars, show } = plotted(svg, page, st, turn);
  const names = Lab.controls(page.id), nameOf = k => (names.get(k) || { name: k }).name;

  // ---- each of the drawing's controls: what it does, whatever moves it
  const rock = rk => {
    const id = rk.dataset.sbRocker, on = st.rockers[id] = !st.rockers[id]; turn({ [id]: +on });
    rk.classList.toggle('is-on', on); rk.setAttribute('aria-checked', String(on));
    const bar = rk.querySelector('.sb-rocker-bar'), body = rk.querySelector('.sb-rocker-body');
    if (bar && body) { const by = Number(body.getAttribute('y')), bh = Number(body.getAttribute('height')), ny = on ? by + 7 : by + bh - 7; bar.setAttribute('y1', f1(ny)); bar.setAttribute('y2', f1(ny)); }
    done();
  };
  const place = (xy, nx, ny) => {
    const id = xy.dataset.sbXy, puck = xy.querySelector('[data-sb-xy-puck]'), { x, y, w, h } = xy.dataset; nx = unit(nx); ny = unit(ny);
    st.xys[id] = { x: nx, y: ny }; turn({ [id + '.x']: nx, [id + '.y']: ny }); if (puck) { puck.setAttribute('cx', f1(+x + nx * w)); puck.setAttribute('cy', f1(+y + (1 - ny) * h)); } read(xy);
  };
  const plug = pin => {
    const [id, r, c] = pin.dataset.sbPin.split(':'), k = `${r}:${c}`, most = (page.spec.matrices.find(m => m.id === id) || {}).most;
    if (most && !st.matrices[id][k] && Object.values(st.matrices[id]).filter(Boolean).length >= most) { hand.say(msg('synthbook-routes-full', { most })); return; }
    st.matrices[id][k] = !st.matrices[id][k]; turn({ [`${id}.${+r + 1}.${+c + 1}`]: +st.matrices[id][k] }); pin.classList.toggle('is-on', st.matrices[id][k]); read(pin); done();
  };
  const press = step => {
    const [id, k] = step.dataset.sbStep.split(':'), i = Number(k), on = st.steps[id][i] = !st.steps[id][i]; turn({ [`${id}.${i + 1}`]: +on });
    step.classList.toggle('is-on', on); const rect = step.querySelector('rect'), led = step.querySelector('.sb-step-led');
    if (rect) rect.setAttribute('fill-opacity', on ? '0.86' : '0.24'); if (led) led.setAttribute('fill', on ? '#ff2a1c' : '#3a332a'); read(step); done();
  };
  const slide = (rb, t) => { const id = page.spec.ribbon.id, ring = rb.querySelector('[data-sb-ribbon-ring]'); st.params[id] = t; if (ring) ring.setAttribute('cx', f1(+rb.dataset.x + t * rb.dataset.w)); turn({ [id]: t }); read(rb); };
  /** the bars of bar's row, and one of them drawn at V */
  const row = bar => { const id = bar.dataset.sbBar.split(':')[0]; return { id, box: page.spec.bars.find(b => b.id === id), all: [...svg.querySelectorAll('.sb-bar')].filter(el => el.dataset.sbBar.startsWith(id + ':')) }; };
  const raise = ({ id, box, all }, i, v) => {
    const h = Number(all[i].dataset.h), fill = all[i].querySelector('.sb-bar-fill'), tall = id === 'harm' ? v * h : Math.max(4, v * (box.h - 14)); st.bars[id][i] = v;
    fill.setAttribute('y', f1(box.y + box.h - 6 - tall)); fill.setAttribute('height', f1(tall)); bars.get(all[i])?.(); if (id !== 'harm') read(all[i]);
  };
  const strike = key => { const rb = svg.querySelector('.sb-ribbon'); if (rb && st.params[page.spec.ribbon.id]) slide(rb, 0); playNote(Number(key.dataset.sbMidi), 108); }; // (at the keys the ring is at rest)

  svg.addEventListener('pointerdown', e => {
    if (e.button || e.isPrimary === false) return; const near = q => e.target.closest(q), hold = el => { e.preventDefault(); if (el.focus && el.hasAttribute('tabindex')) el.focus({ preventScroll: true, focusVisible: false }); try { svg.setPointerCapture(e.pointerId); } catch (_) { /* a pointer made by a script */ } };
    const knob = near('.sb-knob');
    if (knob) { hold(knob); const id = knob.dataset.sbKnob, y0 = e.clientY, v0 = st.params[id] != null ? st.params[id] : 0.5; follow(e, ev => { put({ [id]: unit(v0 + (y0 - ev.clientY) / 120) }); read(knob); }); return; }
    const sl = near('.sb-slider');
    if (sl) { hold(sl); const to = ev => { const raw = unit((at(ev).y - sl.dataset.y) / sl.dataset.h); put({ [sl.dataset.sbSlider]: sl.dataset.drawbar === '1' ? raw : 1 - raw }); read(sl); }; to(e); follow(e, to); return; }
    const rk = near('.sb-rocker'); if (rk) { rock(rk); return; }
    const xy = near('.sb-xy');
    if (xy) { hold(xy); const to = ev => { const q = at(ev), { x, y, w, h } = xy.dataset; place(xy, (q.x - x) / w, 1 - (q.y - y) / h); }; to(e); follow(e, to); return; }
    const pin = near('.sb-pin'); if (pin) { plug(pin); return; }
    // the bars are drawn across: the one under the pointer, and any it passed over since the last move
    const partial = near('[data-grip^="harm."]'), bar = partial ? [...bars.keys()][+partial.dataset.grip.slice(5) - 1] : near('.sb-bar');
    if (bar) {
      hold(bar); const r = row(bar), yTop = Number(bar.dataset.y), h = Number(bar.dataset.h), n0 = r.all.length;
      const where = ev => { const q = at(ev); return { i: Math.max(0, Math.min(n0 - 1, Math.floor((q.x - r.box.x) / r.box.w * n0))), v: unit(1 - (q.y - yTop) / h) }; };
      let last = where(e), active; const mark = root.S88Doc?.mark?.();
      const draw = ev => {
        const to = where(ev), set = {}, n = Math.abs(to.i - last.i); active?.announce(false);
        for (let k = n ? 1 : 0; k <= n; k++) { const i = last.i + Math.sign(to.i - last.i) * k, v = n ? last.v + (to.v - last.v) * k / n : to.v; set[`${r.id}.${i + 1}`] = v; raise(r, i, v); }
        active = bars.get(r.all[to.i]); active?.announce(true); last = to; turn(set);
      };
      draw(e); follow(e, draw, () => { active?.announce(false); done(); root.S88Doc?.gather?.(mark); }); return;
    }
    const step = near('.sb-step'); if (step) { press(step); return; }
    const rb = near('.sb-ribbon');
    // (the lowest note held, and the ring where the finger is: every pitch between two keys is there)
    if (rb) { hold(rb); const to = ev => slide(rb, unit((at(ev).x - rb.dataset.x) / rb.dataset.w)); to(e); playNote(Number(rb.dataset.low), 108); follow(e, to, releaseNote); return; }
    const key = near('[data-sb-midi]'); if (key) { hold(key); strike(key); follow(e, null, releaseNote); }
  });

  // ---- and with no pointer: each has its name, says where it stands, and moves by the arrow keys. A row of them is one stop on the way
  // through the page, and the arrows go along it
  const pc = v => root.S88Units.percent(Math.round(v * 100)), TONES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  /** what EL says of where it stands */
  function read(el) {
    const d = el.dataset, say = (v, text) => { el.setAttribute('aria-valuenow', Math.round(v * 100)); el.setAttribute('aria-valuetext', text || pc(v)); };
    if (d.sbKnob || d.sbSlider) say(st.params[d.sbKnob || d.sbSlider] ?? 0.5, show(d.sbKnob || d.sbSlider));
    else if (d.sbXy) { const q = st.xys[d.sbXy]; say(q.x, pc(q.x) + ', ' + pc(q.y)); }
    else if (d.sbBar) { const [id, k] = d.sbBar.split(':'); say(st.bars[id][+k]); }
    else if (d.sbRibbon) say(st.params[page.spec.ribbon.id] || 0);
    else if (d.sbPin) { const [id, r, c] = d.sbPin.split(':'); el.setAttribute('aria-checked', String(!!st.matrices[id][r + ':' + c])); }
    else if (d.sbStep) { const [id, k] = d.sbStep.split(':'); el.setAttribute('aria-checked', String(!!st.steps[id][+k])); }
  }
  const name = (el, role, label, first = true) => { el.setAttribute('role', role); el.setAttribute('aria-label', label); el.setAttribute('tabindex', first ? 0 : -1); if (role === 'slider') { el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100); } read(el); };
  const each = (q, f) => svg.querySelectorAll(q).forEach(f), dotted = text => text.split(':').map((k, i) => (i ? +k + 1 : k)).join('.');
  each('.sb-knob', el => name(el, 'slider', nameOf(el.dataset.sbKnob))); each('.sb-slider', el => name(el, 'slider', nameOf(el.dataset.sbSlider)));
  each('.sb-rocker', el => name(el, 'switch', nameOf(el.dataset.sbRocker))); each('.sb-xy', el => name(el, 'slider', el.dataset.sbXy.toUpperCase()));
  each('.sb-pin', el => name(el, 'checkbox', nameOf(dotted(el.dataset.sbPin)), /:0:0$/.test(el.dataset.sbPin)));
  each('.sb-bar', el => { if (!bars.has(el)) name(el, 'slider', nameOf(dotted(el.dataset.sbBar)), /:0$/.test(el.dataset.sbBar)); });
  each('.sb-step', el => name(el, 'checkbox', nameOf(dotted(el.dataset.sbStep)), /:0$/.test(el.dataset.sbStep)));
  each('.sb-ribbon', el => name(el, 'slider', nameOf(page.spec.ribbon.id)));
  { const all = [...svg.querySelectorAll('[data-sb-midi]')], low = Math.min(...all.map(k => +k.dataset.sbMidi)); for (const k of all) { const n = +k.dataset.sbMidi; name(k, 'button', TONES[n % 12] + (Math.floor(n / 12) - 1), n === low); } }
  const KEYED = '.sb-knob, .sb-slider, .sb-rocker, .sb-xy, .sb-pin, .sb-bar, .sb-step, .sb-ribbon, [data-sb-midi]';
  const go = (from, q) => { const to = svg.querySelector(q); if (to) { from.setAttribute('tabindex', -1); to.setAttribute('tabindex', 0); to.focus({ preventScroll: true }); } };
  let down = '';
  const lift = () => { if (down) { down = ''; releaseNote(); } };
  svg.addEventListener('keydown', ev => {
    const el = ev.target.closest && ev.target.closest(KEYED); if (!el || ev.metaKey || ev.ctrlKey || ev.altKey) return; const d = el.dataset, k = ev.key, act = k === ' ' || k === 'Enter';
    const x = { ArrowRight: 1, ArrowLeft: -1 }[k] || 0, y = { ArrowUp: 1, ArrowDown: -1 }[k] || 0, by = (x || y) * (ev.shiftKey ? 0.01 : 0.05) || { PageUp: 0.2, PageDown: -0.2 }[k] || 0, end = { Home: 0, End: 1 }[k];
    const to = v => (by ? unit(v + by) : end);
    const done_ = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (d.sbKnob || d.sbSlider) { const id = d.sbKnob || d.sbSlider, v = to(st.params[id] ?? 0.5); if (v == null) return; put({ [id]: v }); read(el); }
    else if (d.sbXy) { const q = st.xys[d.sbXy], n = ev.shiftKey ? 0.01 : 0.05; if (!x && !y) return; place(el, q.x + x * n, q.y + y * n); }
    else if (d.sbBar) { const r = row(el), i = r.all.indexOf(el); if (x) go(el, `[data-sb-bar="${r.id}:${i + x}"]`); else { const v = to(st.bars[r.id][i]); if (v == null) return; raise(r, i, v); turn({ [`${r.id}.${i + 1}`]: v }); } }
    else if (d.sbRibbon) { if (act) { if (!ev.repeat) { down = k; playNote(Number(d.low), 108); } } else { const v = to(st.params[page.spec.ribbon.id] || 0); if (v == null) return; slide(el, v); } }
    else if (d.sbRocker) { if (!act) return; if (!ev.repeat) rock(el); }
    else if (d.sbPin) { const [id, r, c] = d.sbPin.split(':'); if (act) { if (!ev.repeat) plug(el); } else if (x || y) go(el, `[data-sb-pin="${id}:${+r - y}:${+c + x}"]`); else return; }
    else if (d.sbStep) { const [id, i] = d.sbStep.split(':'); if (act) { if (!ev.repeat) press(el); } else if (x) go(el, `[data-sb-step="${id}:${+i + x}"]`); else return; }
    else if (d.sbMidi) { if (act) { if (!ev.repeat) { down = k; strike(el); } } else if (x || y) go(el, `[data-sb-midi="${+d.sbMidi + x + 12 * y}"]`); else return; }
    done_();
  });
  // (Space, as the kit has it for every control, and a screen reader's press come as a click with no pointer. A key pressed so has no end: a short note)
  svg.addEventListener('click', ev => {
    const el = !ev.detail && ev.target.closest && ev.target.closest(KEYED); if (!el) return; const d = el.dataset;
    if (d.sbRocker) rock(el); else if (d.sbPin) plug(el); else if (d.sbStep) press(el); else if (d.sbMidi) { strike(el); setTimeout(() => { if (held === el) releaseNote(); }, 500); }
  });
  svg.addEventListener('keyup', ev => { if (ev.key === down) { lift(); ev.preventDefault(); } }); svg.addEventListener('focusout', lift);
  return () => { for (const over of [...open]) over(); lift(); };
}

const sheet = { stateOf, svg, bind, show };
root.S88Sheet = sheet;
const wholes = Reflect.get(root, 'S88Wholes');
if (wholes && typeof wholes === 'object') Reflect.set(wholes, 'sheet', sheet);
})(typeof window !== 'undefined' ? window : globalThis);
