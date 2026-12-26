// THE SYNTH BOOK'S ROOM. It has two views of the same things: the book itself, a record for each sound that has one, drawn by
// ui/synthbook/page.js (docs/SYNTH-BOOK.md), and the notebook here: 22 drawings of synthesizers from 1920 to 1990, whose
// controls work. The notebook draws and runs commands: the drawing it is open at and its controls are the song's
// (song.labs.synthbook: ui/os/core/lab-synthbook.js, which sets the drawing's rack by them as they move), its commands
// ui/os/app/lab-synthbook.js, its sound a rack on a track (ui/os/core/rack-player.js). The scope and the VU show that sound.
// Where the engine cannot play it, it is silent.
// Exports window.S88Synthbook = { mount, stop, runtime, goTo }.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const PG = () => root.S88SynthbookPages;
const SK = () => root.S88Sketch;
const Store = root.S88LabStore, Lab = root.S88SynthbookLab, Player = () => root.S88RackPlayer.of('synthbook');
const commanded = () => !!(root.S88C && root.S88C.get('synthbook.play') && root.S88 && root.S88.song);

const runtime = {
  box: null,
  host: null,
  pageId: 'book', // the book, 'toc' (the notebook's index) or a drawing's id
  pageState: null,
  hold: null, // the page's hold on the lab in the song, and its copy of the state
  state: null,
  statusMsg: 'Turn any page to play its hand-drawn SPL synth.',
  raf: 0,
  lastTs: 0,
  stepIdx: 0,
  power: false,
  vu: 0,
  pace: null, // when to draw, the needle, and the two measurements they follow (ui/kit/true-lamps.js)
  needle: null,
  level: null,
  scope: null,
  activeMidi: 60,
  activeKeyEl: null,
};

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function f1(n) {
  return (Math.round(n * 10) / 10).toString();
}

function currentPage() {
  return (PG().PAGES || []).find(p => p.id === runtime.pageId) || null;
}

/** a hand on a control, by the name the lab gives it: one drag is one step */
function turn(set) {
  Object.assign(runtime.state.sheets[runtime.pageId], set);
  runtime.hold.push(runtime.state);
}

/** the controls of a page, as the drawing takes them: the lab's state of the open page, unless another sheet is given */
function initPageState(page, at = runtime.state.sheets[page.id]) {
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

function playNote(midi, vel) {
  runtime.activeMidi = midi;
  if (commanded()) sound('note', { value: midi, vel: vel || 104 });
}

function releaseNote() {
  if (commanded()) Player().off();
}

/** one of its sound's commands: the first of a page puts its rack on a track */
function sound(name, args) {
  const C = root.S88C, page = currentPage(), said = e => { runtime.statusMsg = String((e && e.message) || e); runtime.power = Player().on; updateBar(); };
  const r = C.exec('synthbook.' + name, args || {});
  if (r === false) { if (name !== 'stop') said(C.whyNot('synthbook.' + name, args || {})); }
  else if (r && r.then) r.then(() => { const t = Lab.track(); if (t >= 0 && page && page.id === runtime.pageId) { runtime.statusMsg = page.about || ''; } updateBar(); }).catch(said);
}

function power(on) {
  runtime.power = on; runtime.stepIdx = -1;
  if (commanded()) sound(on ? 'play' : 'stop');
  updateBar();
}

function stopEmbedded() {
  if (runtime.level) { runtime.level.stop(); runtime.scope.stop(); runtime.level = runtime.scope = null; }
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  const P = Player(); if (P) { P.changed = null; if (P.on) P.stop(); }
  if (root.S88ModelD && runtime.pageId === 'model-d') root.S88ModelD.stop();
  if (root.S88WestDistributor && runtime.pageId === 'west-distributor') root.S88WestDistributor.stop();
}

function renderNavHtml() {
  const { CHAPTERS, PAGES } = PG();
  const cur = currentPage(), at = cur ? PAGES.findIndex(p => p.id === cur.id) : -1;
  const tabs = CHAPTERS.map(ch => {
    const on = cur && cur.chapter === ch.id;
    return `<button type="button" class="k-seg-btn${on ? ' active' : ''}" data-sb-chapter="${ch.id}">${ch.title}</button>`;
  }).join('');
  const opts = `<option value="toc"${!cur ? ' selected' : ''}>All ${PAGES.length}</option>` + PAGES.map(p =>
    `<option value="${p.id}"${cur && cur.id === p.id ? ' selected' : ''}>${p.num}. ${esc(p.title)} (${p.year})</option>`).join('');
  return `<nav class="paper-bar" aria-label="Synthbook navigation">
    <button type="button" class="p-btn" data-sb-book>${esc(msg('synthbook-to-book'))}</button>
    <div class="k-seg"><button type="button" class="k-seg-btn${!cur ? ' active' : ''}" data-sb-goto="toc">Index</button>${tabs}</div>
    <button type="button" class="p-btn" data-sb-nav="prev" aria-label="Page before">←</button>
    <select class="p-field" data-sb-select aria-label="Jump to page">${opts}</select>
    <button type="button" class="p-btn" data-sb-nav="next" aria-label="Next page">→</button>
    ${cur ? `<span class="paper-say">${at + 1} of ${PAGES.length}</span>` : ''}
  </nav>`;
}

function renderTocHtml() {
  const { CHAPTERS, PAGES } = PG();
  const cols = CHAPTERS.map(ch => {
    const items = PAGES.filter(p => p.chapter === ch.id).map(p =>
      `<button type="button" class="sb-toc-item" data-sb-goto="${p.id}">
        <span>${p.num}. ${esc(p.title)}</span>
        <span class="sb-toc-yr">${esc(p.year)}</span>
      </button>`
    ).join('');
    return `<div class="sb-toc-ch"><div class="sb-toc-ch-h">${ch.num}. ${ch.title}<br>${ch.years}</div>${items}</div>`;
  }).join('');
  return `<div class="sb-toc">
    <div class="sb-toc-head">
      <div class="sb-toc-title">Synthbook</div>
      <div class="sb-toc-sub">22 hand-drawn architectures · 1920 Prehistory → 1988 Sampling</div>
    </div>
    <div class="sb-toc-grid">${cols}</div>
    <div class="sb-toc-foot">Every page plays. Turn to one, then pull drawbars, drop VCS3 pins, program TR-808 steps, or draw waveforms with the light pen.</div>
  </div>`;
}

const riffName = page => page.notes ? 'Sequence' : runtime.state.riff ? msg('instrument-riff-on') : msg('instrument-riff');

function renderControlsHtml(page) {
  if (!page || page.customMount) return '';
  const b = (act, name, on) => `<button type="button" class="p-btn${on ? ' active' : ''}" data-sb-act="${act}">${name}</button>`;
  return `<div class="paper-bar">
    ${b('power', runtime.power ? msg('instrument-power-on') : msg('instrument-power-off'), runtime.power)}
    ${b('riff', riffName(page), runtime.state.riff)}${b('edit-spl', 'Script')}
    <span class="paper-say" data-sb-status>${esc(runtime.statusMsg)}</span>
  </div>`;
}

function updateBar() {
  if (!runtime.box) return;
  const pwr = runtime.box.querySelector('[data-sb-act="power"]');
  if (pwr) { pwr.classList.toggle('active', runtime.power); pwr.textContent = runtime.power ? msg('instrument-power-on') : msg('instrument-power-off'); }
  const rf = runtime.box.querySelector('[data-sb-act="riff"]'), page = currentPage();
  if (rf && page) { rf.classList.toggle('active', !!runtime.state.riff); rf.textContent = riffName(page); }
  const st = runtime.box.querySelector('[data-sb-status]');
  if (st) st.textContent = runtime.statusMsg;
}

function updateLiveVisuals() {
  if (!runtime.box) return;
  const svg = runtime.box.querySelector('.sb-svg');
  if (!svg) return;
  const page = currentPage();
  const st = runtime.pageState;
  const pwr = runtime.power || (commanded() && Player().held) ? 1 : 0;

  // Live wires & knob halos
  svg.querySelectorAll('.sb-wire-live').forEach(el => {
    el.style.opacity = (pwr * (0.45 + 0.50 * runtime.vu)).toFixed(2);
  });
  svg.querySelectorAll('.sb-knob-glow').forEach(el => {
    el.style.opacity = (pwr * (0.28 + 0.58 * runtime.vu)).toFixed(2);
  });

  // Scope: what is heard, from where it next climbs through nothing
  const sc = svg.querySelector('[data-sb-plot="scope"]');
  if (sc) {
    const x = Number(sc.dataset.x), y = Number(sc.dataset.y), w = Number(sc.dataset.w), h = Number(sc.dataset.h);
    const heard = runtime.wave, n = 180;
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
    const ang = (-40 + Math.min(1, runtime.vu) * 80 - 90) * Math.PI / 180;
    vu.setAttribute('x2', f1(cx + Math.cos(ang) * len));
    vu.setAttribute('y2', f1(by + Math.sin(ang) * len));
    vu.setAttribute('stroke', pwr ? '#c82e18' : '#16130f');
  }

  // Mellotron 8-sec tape meter
  const tm = svg.querySelector('[data-sb-plot="tapemeter"]');
  if (tm) {
    const w = Number(tm.dataset.w);
    const held = commanded() && Player().held, pos = held ? Math.min(1, (Date.now() - held.at) / 8000) : 0; // (a key held: its strip runs, and stops at its end)
    tm.setAttribute('width', f1(pos * w));
  }

  // Playhead highlight on step rows
  if (page && page.notes) {
    const n = 16 / ((page.spec.steps[0].count) || 16);
    svg.querySelectorAll('.sb-step').forEach(el => {
      const idx = Number(el.dataset.sbStep.split(':')[1]);
      el.classList.toggle('is-playhead', pwr === 1 && runtime.stepIdx >= 0 && idx === Math.floor(runtime.stepIdx / n));
    });
  }
}

/** what is heard, for the scope and the needle: the page's own player, and the track it is on */
function listen(secs) {
  const T = root.S88True, P = commanded() ? Player() : null; let level = 0;
  if (P) { const t = Lab.track(); runtime.wave = P.wave(t >= 0 && T.sounds(t) ? runtime.scope.samples() : null); level = Math.max(T.rms(P.own()), runtime.level.rms()); }
  runtime.vu = T.still() ? runtime.needle.at(T.loud(level)) : runtime.needle.to(T.loud(level), secs);
}

function tick(ts) {
  if (!runtime.box || !currentPage()) return;
  const page = currentPage();
  if (!page || page.customMount) return;
  const dt = runtime.lastTs ? Math.min(0.08, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  runtime.stepIdx = commanded() && Player().step >= 0 ? Player().step % 16 : -1; // (the lab's player goes round by itself)
  const secs = runtime.pace.due(ts); if (secs) { listen(secs); updateLiveVisuals(); }
  runtime.raf = root.requestAnimationFrame(tick);
}

// The same turn from the plot or its control, without replacing the sheet.
function plotted(svg, page, st) {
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

function bindDeclarativeEvents(box, page) {
  const svg = box.querySelector('.sb-svg');
  if (!svg) return;
  const st = runtime.pageState;

  svg.setAttribute('role', 'group');
  svg.style.setProperty('--grip', page.accent);
  const { put, bars } = plotted(svg, page, st);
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
      if (most && !st.matrices[id][k] && Object.values(st.matrices[id]).filter(Boolean).length >= most) { runtime.statusMsg = `All ${most} routes are in use. Take a pin out first.`; updateBar(); return; }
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
      runtime.activeKeyEl = key;
      if (page.spec.ribbon && st.params[page.spec.ribbon.id]) { st.params[page.spec.ribbon.id] = 0; turn({ [page.spec.ribbon.id]: 0 }); const ring = svg.querySelector('[data-sb-ribbon-ring]'); if (ring) ring.setAttribute('cx', f1(page.spec.ribbon.x)); } // (at the keys the ring is at rest)
      playNote(midi, 108);
      const up = () => { key.classList.remove('is-down'); releaseNote(); root.removeEventListener('pointerup', up); };
      root.addEventListener('pointerup', up);
    }
  });
}

// ---- the two views
/** a drawing as SVG text, as the song has its controls: to look at only. The two pages of their own have none */
function sketch(id) {
  const page = PG().PAGES.find(p => p.id === id);
  if (!page || page.customMount) return '';
  const { title, year, subtitle, num: chapter, accent } = page;
  return SK().compilePage({ ...page.spec, title, year, subtitle, chapter, accent }, initPageState(page, root.S88SynthbookLab.sheetOf(page)));
}
const Book = () => root.S88SynthbookPage, Desk = () => root.S88SynthbookDesk;
/** the book, at the record on the desk or at its contents */
function book() {
  stopEmbedded();
  runtime.pageId = 'book';
  return Book().mount(runtime.box, { drawing: id => goTo(id || 'toc'), sketch });
}
/** from a drawing to its record, or to the contents */
async function toBook() {
  const page = currentPage(), r = page && await Desk().find('page:' + page.id);
  if (r) await Desk().open(r.id);
  else Desk().close();
  if (runtime.box) book();
}
/** a record opened by a command while a drawing is up */
const opened = () => { if (runtime.box && runtime.pageId !== 'book' && Desk().record) book(); };

function goTo(pageId) {
  stopEmbedded();
  Book().stop();
  runtime.pageId = pageId || 'toc';
  if (pageId && pageId !== 'toc' && runtime.hold && runtime.state.page !== pageId) runtime.hold.run('open', { value: pageId });
  runtime.power = false;
  runtime.vu = 0;
  runtime.stepIdx = 0;
  render();
}

function render() {
  const box = runtime.box;
  if (!box) return;
  const page = currentPage();

  if (!page) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet">${renderTocHtml()}</div></div>`;
    return;
  }

  if (page.customMount === 'model-d' && root.S88ModelD) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88ModelD.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }
  if (page.customMount === 'west-distributor' && root.S88WestDistributor) {
    box.innerHTML = `<div class="paper">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88WestDistributor.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }

  runtime.pageState = initPageState(page);
  runtime.statusMsg = page.about || '';
  const P = Player();
  if (P) P.changed = () => { if (P.say) runtime.statusMsg = P.say; if (runtime.power !== P.on || P.say) { runtime.power = P.on; updateBar(); } };

  const pageSpec = {
    ...page.spec,
    title: page.title,
    year: page.year,
    subtitle: page.subtitle,
    chapter: page.num,
    accent: page.accent,
  };
  box.innerHTML = `<div class="paper">${renderNavHtml()}${renderControlsHtml(page)}<div class="sb-sheet">${SK().compilePage(pageSpec, runtime.pageState)}</div></div>`;
  bindDeclarativeEvents(box, page);
  const T = root.S88True;
  if (runtime.level) { runtime.level.stop(); runtime.scope.stop(); }
  runtime.wave = null; runtime.vu = 0; runtime.pace = T.pace(box); runtime.needle = T.needle(); { const own = () => { const t = commanded() ? Lab.track() : -1; return t >= 0 && T.sounds(t) ? { t } : null; }; runtime.level = T.level(own); runtime.scope = T.wave(own); }
  updateLiveVisuals();
  runtime.lastTs = 0;
  runtime.raf = root.requestAnimationFrame(tick);
}

function bindRootEvents(box) {
  box.addEventListener('click', e => {
    const g = e.target.closest('[data-sb-goto]');
    if (g) { goTo(g.dataset.sbGoto); return; }

    if (e.target.closest('[data-sb-book]')) { toBook(); return; }

    const ch = e.target.closest('[data-sb-chapter]');
    if (ch) {
      const first = PG().PAGES.find(p => p.chapter === ch.dataset.sbChapter);
      if (first) goTo(first.id);
      return;
    }

    const nav = e.target.closest('[data-sb-nav]');
    if (nav) {
      const list = PG().PAGES;
      const curIdx = list.findIndex(p => p.id === runtime.pageId);
      if (nav.dataset.sbNav === 'prev') goTo(curIdx <= 0 ? 'toc' : list[curIdx - 1].id);
      else goTo(curIdx < 0 ? list[0].id : (curIdx >= list.length - 1 ? 'toc' : list[curIdx + 1].id));
      return;
    }

    const act = e.target.closest('[data-sb-act]');
    if (act) {
      const page = currentPage();
      if (act.dataset.sbAct === 'power') {
        power(!runtime.power);
      } else if (act.dataset.sbAct === 'riff') {
        runtime.state.riff = runtime.state.riff ? 0 : 1;
        runtime.hold.push(runtime.state);
        if (runtime.power && commanded()) power(true);
        updateBar();
      } else if (act.dataset.sbAct === 'edit-spl' && page && runtime.host && runtime.host.openInIde) {
        runtime.host.openInIde(page.rackPath, page.title, page.rackPath.split('/')[1]);
      }
    }
  });

  box.addEventListener('change', e => {
    const sel = e.target.closest('[data-sb-select]');
    if (sel) goTo(sel.value);
  });
}

function mount(container, host) {
  stop();
  runtime.box = container;
  runtime.host = host || null;
  // (the lab changed by a script or an undo: the page is drawn again where that shows)
  runtime.hold = Store.page('synthbook', { moved: s => {
    const was = runtime.state; runtime.state = s; if (!was || !runtime.box) return;
    if (s.page !== was.page && s.page !== runtime.pageId) goTo(s.page);
    else if (!currentPage()) return;
    else if (!Store.same(s.sheets[runtime.pageId], was.sheets[runtime.pageId])) { const on = runtime.power; if (runtime.raf) root.cancelAnimationFrame(runtime.raf); render(); runtime.power = on; updateBar(); }
    else updateBar();
  } });
  runtime.state = runtime.hold.now();
  if (!container._sbBound) {
    container._sbBound = true;
    bindRootEvents(container);
  }
  Desk().listeners.add(opened);
  book();
  // (a record is said by its id, a drawing after page., and the notebook's index as it is called)
  root.S88Rooms?.stand({
    view: () => runtime.pageId === 'book' ? Desk().record?.id || '' : runtime.pageId === 'toc' ? 'toc' : 'page.' + runtime.pageId,
    go(v) {
      if (v === 'toc') goTo('toc'); else if (v.startsWith('page.')) goTo(v.slice(5)); else Desk().open(v).then(() => { if (runtime.pageId !== 'book') book(); }, console.warn);
    },
  });
}

function stop() {
  stopEmbedded();
  Book()?.stop(); // (another room of the labs loads this file and not the book, and stops it all the same)
  Desk()?.listeners.delete(opened);
  runtime.power = false;
  if (runtime.hold) { runtime.hold.stop(); runtime.hold = null; }
  runtime.box = null;
}

root.S88Synthbook = { mount, stop, goTo, runtime };
})(typeof window !== 'undefined' ? window : globalThis);
