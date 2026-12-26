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

  // The PPG's place in its table, and the CZ's bent clock, from their knobs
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

  // Mellotron 8-sec tape meter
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
  return { put, bars };
}

/** its controls under the hand: HAND is { turn(set), note(midi, velocity), off(), say(text) } */
function bind(svg, page, st, hand) {
  const turn = hand.turn, playNote = hand.note, releaseNote = hand.off;

  svg.setAttribute('role', 'group');
  svg.style.setProperty('--grip', page.accent);
  const { put, bars } = plotted(svg, page, st, turn);
  svg.addEventListener('pointerdown', e => {
    if (e.button || e.isPrimary === false) return;
    const knob = e.target.closest('.sb-knob');
    if (knob) {
      e.preventDefault();
      const id = knob.dataset.sbKnob;
      const y0 = e.clientY, v0 = st.params[id] != null ? st.params[id] : 0.5;
      knob.setPointerCapture(e.pointerId);
      const move = ev => {
        const v = Math.max(0, Math.min(1, v0 + (y0 - ev.clientY) / 120));
        put({ [id]: v });
      };
      const up = () => {
        knob.removeEventListener('pointermove', move);
        knob.removeEventListener('pointerup', up);
        knob.removeEventListener('pointercancel', up);
      };
      knob.addEventListener('pointercancel', up);
      knob.addEventListener('pointermove', move);
      knob.addEventListener('pointerup', up);
      return;
    }

    const sl = e.target.closest('.sb-slider');
    if (sl) {
      e.preventDefault();
      const id = sl.dataset.sbSlider;
      const yTop = Number(sl.dataset.y), h = Number(sl.dataset.h), db = sl.dataset.drawbar === '1';
      sl.setPointerCapture(e.pointerId);
      const update = ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        const raw = Math.max(0, Math.min(1, (loc.y - yTop) / h));
        const v = db ? raw : (1 - raw);
        put({ [id]: v });
      };
      update(e);
      const up = () => { sl.removeEventListener('pointermove', update); sl.removeEventListener('pointerup', up); };
      sl.addEventListener('pointermove', update);
      sl.addEventListener('pointerup', up);
      return;
    }

    const rk = e.target.closest('.sb-rocker');
    if (rk) {
      const id = rk.dataset.sbRocker;
      st.rockers[id] = !st.rockers[id]; turn({ [id]: +st.rockers[id] });
      rk.classList.toggle('is-on', st.rockers[id]);
      rk.setAttribute('aria-checked', String(st.rockers[id]));
      const bar = rk.querySelector('.sb-rocker-bar');
      const body = rk.querySelector('.sb-rocker-body');
      if (bar && body) {
        const by = Number(body.getAttribute('y')), bh = Number(body.getAttribute('height'));
        const ny = st.rockers[id] ? by + 7 : by + bh - 7;
        bar.setAttribute('y1', f1(ny)); bar.setAttribute('y2', f1(ny));
      }
      return;
    }

    const xy = e.target.closest('.sb-xy');
    if (xy) {
      e.preventDefault();
      const id = xy.dataset.sbXy;
      const x0 = Number(xy.dataset.x), y0 = Number(xy.dataset.y), w = Number(xy.dataset.w), h = Number(xy.dataset.h);
      const puck = xy.querySelector('[data-sb-xy-puck]');
      xy.setPointerCapture(e.pointerId);
      const move = ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        const nx = Math.max(0, Math.min(1, (loc.x - x0) / w));
        const ny = Math.max(0, Math.min(1, 1 - (loc.y - y0) / h));
        st.xys[id] = { x: nx, y: ny }; turn({ [id + '.x']: nx, [id + '.y']: ny });
        if (puck) { puck.setAttribute('cx', f1(x0 + nx * w)); puck.setAttribute('cy', f1(y0 + (1 - ny) * h)); }
      };
      move(e);
      const up = () => { xy.removeEventListener('pointermove', move); xy.removeEventListener('pointerup', up); };
      xy.addEventListener('pointermove', move);
      xy.addEventListener('pointerup', up);
      return;
    }

    const pin = e.target.closest('.sb-pin');
    if (pin) {
      const [id, r, c] = pin.dataset.sbPin.split(':');
      const k = `${r}:${c}`, most = (page.spec.matrices.find(m => m.id === id) || {}).most;
      if (most && !st.matrices[id][k] && Object.values(st.matrices[id]).filter(Boolean).length >= most) { hand.say(`All ${most} routes are in use. Take a pin out first.`); return; }
      st.matrices[id][k] = !st.matrices[id][k]; turn({ [`${id}.${+r + 1}.${+c + 1}`]: +st.matrices[id][k] });
      pin.classList.toggle('is-on', st.matrices[id][k]);
      return;
    }

    // the bars are drawn across: the one under the pointer, and any it passed over since the last move
    const partial = e.target.closest('[data-grip^="harm."]');
    const bar = partial ? [...bars.keys()][+partial.dataset.grip.slice(5) - 1] : e.target.closest('.sb-bar');
    if (bar) {
      e.preventDefault();
      const id = bar.dataset.sbBar.split(':')[0], all = [...svg.querySelectorAll('.sb-bar')].filter(el => el.dataset.sbBar.startsWith(id + ':'));
      const box = page.spec.bars.find(b => b.id === id), yTop = Number(bar.dataset.y), h = Number(bar.dataset.h);
      const where = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const loc = pt.matrixTransform(svg.getScreenCTM().inverse()); return { i: Math.max(0, Math.min(all.length - 1, Math.floor((loc.x - box.x) / box.w * all.length))), v: Math.max(0, Math.min(1, 1 - (loc.y - yTop) / h)) }; };
      let last = where(e), active;
      const mark = root.S88Doc?.mark?.();
      svg.setPointerCapture(e.pointerId);
      const draw = ev => {
        if (ev.pointerId !== e.pointerId) return;
        const to = where(ev), set = {}, n = Math.abs(to.i - last.i);
        active?.announce(false);
        for (let k = n ? 1 : 0; k <= n; k++) {
          const i = last.i + Math.sign(to.i - last.i) * k, v = n ? last.v + (to.v - last.v) * k / n : to.v; st.bars[id][i] = set[`${id}.${i + 1}`] = v;
          const fill = all[i].querySelector('.sb-bar-fill');
          const tall = id === 'harm' ? v * h : Math.max(4, v * (box.h - 14));
          fill.setAttribute('y', f1(box.y + box.h - 6 - tall));
          fill.setAttribute('height', f1(tall));
          bars.get(all[i])?.();
        }
        active = bars.get(all[to.i]);
        active?.announce(true);
        last = to; turn(set);
      };
      draw(e);
      const up = ev => {
        if (ev.pointerId !== e.pointerId) return;
        active?.announce(false);
        root.S88Doc?.gather?.(mark);
        svg.removeEventListener('pointermove', draw); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up); };
      svg.addEventListener('pointermove', draw); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      return;
    }

    const step = e.target.closest('.sb-step');
    if (step) {
      const [id, idxS] = step.dataset.sbStep.split(':');
      const i = Number(idxS);
      st.steps[id][i] = !st.steps[id][i]; turn({ [`${id}.${i + 1}`]: +st.steps[id][i] });
      step.classList.toggle('is-on', st.steps[id][i]);
      const rect = step.querySelector('rect');
      const led = step.querySelector('.sb-step-led');
      if (rect) rect.setAttribute('fill-opacity', st.steps[id][i] ? '0.86' : '0.24');
      if (led) led.setAttribute('fill', st.steps[id][i] ? '#ff2a1c' : '#3a332a');
      return;
    }

    const rb = e.target.closest('.sb-ribbon');
    if (rb) {
      const x0 = Number(rb.dataset.x), w = Number(rb.dataset.w), lo = Number(rb.dataset.low);
      const ring = rb.querySelector('[data-sb-ribbon-ring]'), id = page.spec.ribbon.id;
      e.preventDefault();
      rb.setPointerCapture(e.pointerId);
      // (the lowest note held, and the ring where the finger is: every pitch between two keys is there)
      const slide = ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        const t = Math.max(0, Math.min(1, (loc.x - x0) / w));
        if (ring) ring.setAttribute('cx', f1(x0 + t * w));
        turn({ [id]: t });
      };
      slide(e); playNote(lo, 108);
      const up = () => { rb.removeEventListener('pointermove', slide); rb.removeEventListener('pointerup', up); rb.removeEventListener('pointercancel', up); releaseNote(); };
      rb.addEventListener('pointermove', slide);
      rb.addEventListener('pointerup', up);
      rb.addEventListener('pointercancel', up);
      return;
    }

    const key = e.target.closest('[data-sb-midi]');
    if (key) {
      e.preventDefault();
      const midi = Number(key.dataset.sbMidi);
      key.classList.add('is-down');
      if (page.spec.ribbon && st.params[page.spec.ribbon.id]) { st.params[page.spec.ribbon.id] = 0; turn({ [page.spec.ribbon.id]: 0 }); const ring = svg.querySelector('[data-sb-ribbon-ring]'); if (ring) ring.setAttribute('cx', f1(page.spec.ribbon.x)); } // (at the keys the ring is at rest)
      playNote(midi, 108);
      const up = () => { key.classList.remove('is-down'); releaseNote(); root.removeEventListener('pointerup', up); };
      root.addEventListener('pointerup', up);
    }
  });
}

root.S88Sheet = { stateOf, svg, bind, show };
})(typeof window !== 'undefined' ? window : globalThis);
