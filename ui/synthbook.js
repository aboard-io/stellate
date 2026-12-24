// SYNTHBOOK — 22-Page Hand-Drawn Synthesizer Notebook Shell (1920–1990)
// Renders the Table of Contents index, Chapter navigation, embedded Model D &
// West Distributor pages, and all 20 declarative pages via S88Sketch.compilePage()
// backed by real native SPL racks running on s88_engine. The page draws and runs commands: the page it is open at and its controls are
// the song's (song.labs.synthbook: ui/os/core/lab-synthbook.js), its commands ui/os/app/lab-synthbook.js, its sound a rack on a track
// (ui/os/core/rack-player.js). Where there are no commands to put it there, a plain Web Audio note stands in.
// Exports window.S88Synthbook = { mount, stop, runtime, goTo }.
(function (root) {
'use strict';

const PG = () => root.S88SynthbookPages;
const SK = () => root.S88Sketch;
const Store = root.S88LabStore, Lab = root.S88SynthbookLab, Player = () => root.S88RackPlayer.of('synthbook');
const commanded = () => !!(root.S88C && root.S88C.get('synthbook.play') && root.S88 && root.S88.song);

const runtime = {
  box: null,
  host: null,
  pageId: 'toc', // 'toc' or page.id
  pageState: null,
  hold: null, // the page's hold on the lab in the song, and its copy of the state
  state: null,
  splLabel: '',
  statusMsg: 'Turn any page to play its hand-drawn SPL synth.',
  raf: 0,
  lastTs: 0,
  stepTimer: 0,
  stepIdx: 0,
  riffTimer: 0,
  riffIdx: 0,
  power: false,
  vu: 0,
  time: 0,
  audioCtx: null,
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

/** the lab's state for the open page, as the drawing takes it */
function initPageState(page) {
  const sp = page && page.spec || {};
  const at = runtime.state.sheets[page.id], get = k => at[k];
  const params = {}, rockers = {}, xys = {}, matrices = {}, bars = {}, steps = {};
  [...(sp.knobs || []), ...(sp.sliders || [])].forEach(k => { params[k.id] = get(k.id); });
  (sp.rockers || []).forEach(k => { rockers[k.id] = !!get(k.id); });
  (sp.xys || []).forEach(k => { xys[k.id] = { x: get(k.id + '.x'), y: get(k.id + '.y') }; });
  (sp.matrices || []).forEach(k => { const m = matrices[k.id] = {}; for (let r = 0; r < k.rows; r++) for (let c = 0; c < k.cols; c++) if (get(`${k.id}.${r + 1}.${c + 1}`)) m[`${r}:${c}`] = true; });
  (sp.bars || []).forEach(k => { bars[k.id] = Array.from({ length: k.count || 16 }, (_, i) => get(`${k.id}.${i + 1}`)); });
  (sp.steps || []).forEach(k => { steps[k.id] = Array.from({ length: k.count || 16 }, (_, i) => !!get(`${k.id}.${i + 1}`)); });
  return { params, rockers, xys, matrices, bars, steps };
}

// Gentle Web Audio fallback only when outside S88 runtime
function fallbackBeep(midi, durMs) {
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC) return;
  if (!runtime.audioCtx) runtime.audioCtx = new AC();
  if (runtime.audioCtx.state === 'suspended') runtime.audioCtx.resume().catch(() => {});
  const t = runtime.audioCtx.currentTime;
  const o = runtime.audioCtx.createOscillator();
  const g = runtime.audioCtx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), t);
  const f = runtime.audioCtx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1600, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.11, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (durMs || 340) / 1000);
  o.connect(f); f.connect(g); g.connect(runtime.audioCtx.destination);
  o.start(t); o.stop(t + (durMs || 340) / 1000 + 0.05);
}

function playNote(midi, vel) {
  runtime.activeMidi = midi;
  runtime.vu = Math.min(1, runtime.vu + 0.52);
  if (commanded()) sound('note', { value: midi, vel: vel || 104 });
  else fallbackBeep(midi, 320);
}

function releaseNote() {
  if (commanded()) Player().off();
}

/** one of its sound's commands: the first of a page puts its rack on a track */
function sound(name, args) {
  const C = root.S88C, page = currentPage(), said = e => { runtime.statusMsg = String((e && e.message) || e); runtime.power = Player().on; updateBar(); };
  const r = C.exec('synthbook.' + name, args || {});
  if (r === false) { if (name !== 'stop') said(C.whyNot('synthbook.' + name, args || {})); }
  else if (r && r.then) r.then(() => { const t = Lab.track(); if (t >= 0 && page && page.id === runtime.pageId) { runtime.splLabel = `SPL: ${page.rackPath} · track ${t + 1}`; runtime.statusMsg = page.about || ''; } updateBar(); }).catch(said);
}

function power(on) {
  runtime.power = on; runtime.stepIdx = -1; runtime.riffIdx = 0; runtime.riffTimer = 0; runtime.stepTimer = 0;
  if (commanded()) sound(on ? 'play' : 'stop');
  updateBar();
}

function stopEmbedded() {
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  const P = Player(); if (P) { P.changed = null; if (P.on) P.stop(); }
  if (root.S88ModelD && runtime.pageId === 'model-d') root.S88ModelD.stop();
  if (root.S88WestDistributor && runtime.pageId === 'west-distributor') root.S88WestDistributor.stop();
}

function renderNavHtml() {
  const { CHAPTERS, PAGES } = PG();
  const cur = currentPage();
  const curIdx = cur ? PAGES.findIndex(p => p.id === cur.id) : -1;
  const chTabs = CHAPTERS.map(ch => {
    const active = cur && cur.chapter === ch.id;
    return `<button type="button" class="sb-btn${active ? ' is-active' : ''}" data-sb-chapter="${ch.id}">${ch.num}. ${ch.title}</button>`;
  }).join('');
  const opts = `<option value="toc"${!cur ? ' selected' : ''}>INDEX (ALL 22)</option>` + PAGES.map(p =>
    `<option value="${p.id}"${cur && cur.id === p.id ? ' selected' : ''}>${p.num}. ${esc(p.title)} (${p.year})</option>`
  ).join('');
  return `<nav class="sb-nav" aria-label="Synthbook navigation">
    <div class="sb-nav-group">
      <button type="button" class="sb-btn${!cur ? ' is-active' : ''}" data-sb-goto="toc">INDEX</button>
      ${chTabs}
    </div>
    <div class="sb-nav-group">
      <button type="button" class="sb-btn" data-sb-nav="prev">← PREV</button>
      <select class="sb-select" data-sb-select aria-label="Jump to page">${opts}</select>
      <button type="button" class="sb-btn" data-sb-nav="next">NEXT →</button>
      <span class="sb-pagenum">${cur ? `p.${curIdx + 1}/${PAGES.length}` : `${PAGES.length} pp.`}</span>
    </div>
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
      <div class="sb-toc-title">SYNTHBOOK</div>
      <div class="sb-toc-sub">22 hand-drawn architectures · 1920 Prehistory → 1988 Sampling · Native SPL</div>
    </div>
    <div class="sb-toc-grid">${cols}</div>
    <div class="sb-toc-foot"><strong>NOTE (white-out):</strong> Every page runs a real <code>.spl</code> rack on <code>s88_engine</code> — click any synth above to flip the notebook open, pull drawbars, drop VCS3 pins, program TR-808 steps, or draw waveforms with the light-pen.</div>
  </div>`;
}

const riffName = page => (page.isDrum ? 'SEQ' : 'RIFF') + (runtime.state.riff ? ' ON' : '');

function renderControlsHtml(page) {
  if (!page || page.customMount) return '';
  return `<div class="sb-controls">
    <div class="sb-nav-group">
      <button type="button" class="sb-btn sb-btn--power${runtime.power ? ' is-active' : ''}" data-sb-act="power">${runtime.power ? '● POWER ON' : '○ POWER'}</button>
      <button type="button" class="sb-btn${runtime.state.riff ? ' is-active' : ''}" data-sb-act="riff">${riffName(page)}</button>
      <button type="button" class="sb-btn" data-sb-act="edit-spl">EDIT SPL</button>
    </div>
    <div class="sb-nav-group">
      <span class="sb-pagenum" data-sb-spl-badge>${esc(runtime.splLabel || `SPL: ${page.rackPath}`)}</span>
      <span class="sb-status" data-sb-status>${esc(runtime.statusMsg)}</span>
    </div>
  </div>`;
}

function updateBar() {
  if (!runtime.box) return;
  const pwr = runtime.box.querySelector('[data-sb-act="power"]');
  if (pwr) { pwr.classList.toggle('is-active', runtime.power); pwr.textContent = runtime.power ? '● POWER ON' : '○ POWER'; }
  const rf = runtime.box.querySelector('[data-sb-act="riff"]'), page = currentPage();
  if (rf && page) { rf.classList.toggle('is-active', !!runtime.state.riff); rf.textContent = riffName(page); }
  const b = runtime.box.querySelector('[data-sb-spl-badge]');
  if (b) b.textContent = runtime.splLabel;
  const st = runtime.box.querySelector('[data-sb-status]');
  if (st) st.textContent = runtime.statusMsg;
}

function updateLiveVisuals() {
  if (!runtime.box) return;
  const svg = runtime.box.querySelector('.sb-svg');
  if (!svg) return;
  const page = currentPage();
  const st = runtime.pageState;
  const pwr = runtime.power ? 1 : 0;

  // Live wires & knob halos
  svg.querySelectorAll('.sb-wire-live').forEach(el => {
    el.style.opacity = (pwr * (0.45 + 0.50 * runtime.vu)).toFixed(2);
  });
  svg.querySelectorAll('.sb-knob-glow').forEach(el => {
    el.style.opacity = (pwr * (0.28 + 0.58 * runtime.vu)).toFixed(2);
  });

  // Scope
  const sc = svg.querySelector('[data-sb-plot="scope"]');
  if (sc) {
    const x = Number(sc.dataset.x), y = Number(sc.dataset.y), w = Number(sc.dataset.w), h = Number(sc.dataset.h);
    const n = 44;
    let d = '';
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const amp = pwr ? (0.24 + runtime.vu * 0.72) : 0.08;
      const v = Math.sin(t * Math.PI * 6 + runtime.time * 12) * 0.65 + Math.sin(t * Math.PI * 14 - runtime.time * 7) * 0.35;
      const px = x + 6 + t * (w - 12);
      const py = y + h * 0.5 - v * amp * (h * 0.36);
      d += (i === 0 ? 'M ' : 'L ') + f1(px) + ' ' + f1(py) + ' ';
    }
    sc.setAttribute('d', d);
  }

  // Filter plot
  const fl = svg.querySelector('[data-sb-plot="filter"]');
  if (fl && st) {
    const x = Number(fl.dataset.x), y = Number(fl.dataset.y), w = Number(fl.dataset.w), h = Number(fl.dataset.h);
    const cut = st.params.cutoff != null ? st.params.cutoff : (st.params.cut != null ? st.params.cut : 0.5);
    const res = st.params.res != null ? st.params.res : (st.params.regen != null ? st.params.regen : 0.4);
    let d = '';
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      const ratio = t / Math.max(0.08, 0.14 + cut * 0.74);
      const lp = 1 / Math.sqrt(1 + Math.pow(ratio, 8));
      const bump = Math.exp(-Math.pow((t - (0.14 + cut * 0.74)) / 0.06, 2)) * res * 0.55;
      const mag = Math.min(1, lp * 0.68 + bump);
      d += (i === 0 ? 'M ' : 'L ') + f1(x + 6 + t * (w - 12)) + ' ' + f1(y + h - 8 - mag * (h - 18)) + ' ';
    }
    fl.setAttribute('d', d);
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
    const x0 = Number(tm.dataset.x), w = Number(tm.dataset.w);
    const pos = pwr ? ((runtime.time * 0.125) % 1) : 0;
    tm.setAttribute('x', f1(x0 + pos * (w - 24)));
  }

  // Playhead highlight on step rows
  if (page && page.isDrum) {
    svg.querySelectorAll('.sb-step').forEach(el => {
      const idx = Number(el.dataset.sbStep.split(':')[1]);
      el.classList.toggle('is-playhead', pwr === 1 && idx === runtime.stepIdx);
    });
  }
}

function tick(ts) {
  if (!runtime.box || runtime.pageId === 'toc') return;
  const page = currentPage();
  if (!page || page.customMount) return;
  const dt = runtime.lastTs ? Math.min(0.08, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  runtime.time += dt;
  runtime.vu *= Math.exp(-dt * (runtime.power ? 3.5 : 8));

  if (commanded()) runtime.stepIdx = Player().step < 0 ? -1 : Player().step % 16; // (the lab's player goes round by itself)
  else if (runtime.power && runtime.state.riff) {
    if (page.isDrum) {
      runtime.stepTimer -= dt;
      if (runtime.stepTimer <= 0) {
        runtime.stepTimer = 0.135;
        runtime.stepIdx = (runtime.stepIdx + 1) % 16;
        const st = runtime.pageState.steps;
        const firstRow = Object.keys(st)[0];
        if (firstRow && st[firstRow][runtime.stepIdx]) {
          playNote(page.id === 'tb303' ? (36 + [0, 0, 12, 3, 0, 7, 10, 0][runtime.stepIdx % 8]) : 48, 112);
        }
      }
    } else if (page.riff && page.riff.length) {
      runtime.riffTimer -= dt;
      if (runtime.riffTimer <= 0) {
        runtime.riffTimer = 0.42;
        const midi = page.riff[runtime.riffIdx % page.riff.length];
        runtime.riffIdx++;
        playNote(midi, 104);
      }
    }
  }

  updateLiveVisuals();
  runtime.raf = root.requestAnimationFrame(tick);
}

function bindDeclarativeEvents(box, page) {
  const svg = box.querySelector('.sb-svg');
  if (!svg) return;
  const st = runtime.pageState;

  svg.addEventListener('pointerdown', e => {
    const knob = e.target.closest('.sb-knob');
    if (knob) {
      e.preventDefault();
      const id = knob.dataset.sbKnob;
      const cx = Number(knob.dataset.cx), cy = Number(knob.dataset.cy), r = Number(knob.dataset.r);
      const y0 = e.clientY, v0 = st.params[id] != null ? st.params[id] : 0.5;
      knob.setPointerCapture(e.pointerId);
      const move = ev => {
        const v = Math.max(0, Math.min(1, v0 + (y0 - ev.clientY) / 120));
        st.params[id] = v; turn({ [id]: v });
        const rad = (-135 + v * 270 - 90) * Math.PI / 180;
        const ln = knob.querySelector('.sb-knob-ptr');
        if (ln) {
          ln.setAttribute('x1', f1(cx + Math.cos(rad) * r * 0.24));
          ln.setAttribute('y1', f1(cy + Math.sin(rad) * r * 0.24));
          ln.setAttribute('x2', f1(cx + Math.cos(rad) * r * 0.88));
          ln.setAttribute('y2', f1(cy + Math.sin(rad) * r * 0.88));
        }
        runtime.vu = Math.max(runtime.vu, 0.35);
      };
      const up = () => { knob.removeEventListener('pointermove', move); knob.removeEventListener('pointerup', up); };
      knob.addEventListener('pointermove', move);
      knob.addEventListener('pointerup', up);
      return;
    }

    const sl = e.target.closest('.sb-slider');
    if (sl) {
      e.preventDefault();
      const id = sl.dataset.sbSlider;
      const yTop = Number(sl.dataset.y), h = Number(sl.dataset.h), db = sl.dataset.drawbar === '1';
      const cap = sl.querySelector('.sb-slider-cap');
      sl.setPointerCapture(e.pointerId);
      const update = ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        const raw = Math.max(0, Math.min(1, (loc.y - yTop) / h));
        const v = db ? raw : (1 - raw);
        st.params[id] = v; turn({ [id]: v });
        if (cap) cap.setAttribute('y', f1(db ? yTop + v * (h - 14) : yTop + (1 - v) * (h - 14)));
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
        if (page.id === 'theremin' && runtime.power) playNote(Math.round(52 + nx * 24), Math.round(50 + ny * 72));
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
      const k = `${r}:${c}`;
      st.matrices[id][k] = !st.matrices[id][k]; turn({ [`${id}.${+r + 1}.${+c + 1}`]: +st.matrices[id][k] });
      pin.classList.toggle('is-on', st.matrices[id][k]);
      return;
    }

    const bar = e.target.closest('.sb-bar');
    if (bar) {
      const [id, idxS] = bar.dataset.sbBar.split(':');
      const yTop = Number(bar.dataset.y), h = Number(bar.dataset.h);
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
      const v = Math.max(0.05, Math.min(1, 1 - (loc.y - yTop) / h));
      st.bars[id][Number(idxS)] = v; turn({ [`${id}.${Number(idxS) + 1}`]: v });
      const fill = bar.querySelector('.sb-bar-fill');
      if (fill) { fill.setAttribute('y', f1(yTop + h - v * h)); fill.setAttribute('height', f1(v * h)); }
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
      const x0 = Number(rb.dataset.x), w = Number(rb.dataset.w), lo = Number(rb.dataset.low), hi = Number(rb.dataset.high);
      const ring = rb.querySelector('[data-sb-ribbon-ring]');
      rb.setPointerCapture(e.pointerId);
      const slide = ev => {
        const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
        const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
        const t = Math.max(0, Math.min(1, (loc.x - x0) / w));
        if (ring) ring.setAttribute('cx', f1(x0 + t * w));
        if (!runtime.power) { runtime.power = true; updateBar(); }
        playNote(Math.round(lo + t * (hi - lo)), 108);
      };
      slide(e);
      const up = () => { rb.removeEventListener('pointermove', slide); rb.removeEventListener('pointerup', up); };
      rb.addEventListener('pointermove', slide);
      rb.addEventListener('pointerup', up);
      return;
    }

    const key = e.target.closest('[data-sb-midi]');
    if (key) {
      e.preventDefault();
      const midi = Number(key.dataset.sbMidi);
      key.classList.add('is-down');
      runtime.activeKeyEl = key;
      if (!runtime.power) { runtime.power = true; updateBar(); }
      playNote(midi, 108);
      const up = () => { key.classList.remove('is-down'); releaseNote(); root.removeEventListener('pointerup', up); };
      root.addEventListener('pointerup', up);
    }
  });
}

function goTo(pageId) {
  stopEmbedded();
  runtime.pageId = pageId || 'toc';
  if (pageId && pageId !== 'toc' && runtime.hold && runtime.state.page !== pageId) runtime.hold.run('open', { value: pageId });
  runtime.power = false;
  runtime.vu = 0;
  runtime.stepIdx = 0;
  runtime.stepTimer = 0;
  runtime.riffIdx = 0;
  runtime.riffTimer = 0;
  render();
}

function render() {
  const box = runtime.box;
  if (!box) return;
  const page = currentPage();

  if (!page) {
    box.innerHTML = `<div class="sb-root">${renderNavHtml()}<div class="sb-sheet">${renderTocHtml()}</div></div>`;
    return;
  }

  if (page.customMount === 'model-d' && root.S88ModelD) {
    box.innerHTML = `<div class="sb-root">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88ModelD.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }
  if (page.customMount === 'west-distributor' && root.S88WestDistributor) {
    box.innerHTML = `<div class="sb-root">${renderNavHtml()}<div class="sb-sheet is-embedded" data-sb-embed></div></div>`;
    root.S88WestDistributor.mount(box.querySelector('[data-sb-embed]'), runtime.host);
    return;
  }

  runtime.pageState = initPageState(page);
  runtime.splLabel = `SPL: ${page.rackPath}`;
  runtime.statusMsg = page.about || '';
  const P = Player(); let held = null;
  if (P) P.changed = () => { if (P.held && P.held !== held) runtime.vu = Math.min(1, runtime.vu + 0.52); held = P.held; if (runtime.power !== P.on) { runtime.power = P.on; updateBar(); } };

  const pageSpec = {
    ...page.spec,
    title: page.title,
    year: page.year,
    subtitle: page.subtitle,
    chapter: page.num,
    accent: page.accent,
  };
  box.innerHTML = `<div class="sb-root">${renderNavHtml()}<div class="sb-sheet">${SK().compilePage(pageSpec, runtime.pageState)}</div>${renderControlsHtml(page)}</div>`;
  bindDeclarativeEvents(box, page);
  updateLiveVisuals();
  runtime.lastTs = 0;
  runtime.raf = root.requestAnimationFrame(tick);
}

function bindRootEvents(box) {
  box.addEventListener('click', e => {
    const g = e.target.closest('[data-sb-goto]');
    if (g) { goTo(g.dataset.sbGoto); return; }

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
        runtime.host.openInIde(page.rackPath, page.title, 'racks');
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
    const was = runtime.state; runtime.state = s; if (!was || runtime.pageId === 'toc' || !runtime.box) return;
    if (s.page !== was.page && s.page !== runtime.pageId) goTo(s.page);
    else if (!Store.same(s.sheets[runtime.pageId], was.sheets[runtime.pageId])) { const on = runtime.power; if (runtime.raf) root.cancelAnimationFrame(runtime.raf); render(); runtime.power = on; updateBar(); }
    else updateBar();
  } });
  runtime.state = runtime.hold.now();
  if (!container._sbBound) {
    container._sbBound = true;
    bindRootEvents(container);
  }
  render();
}

function stop() {
  stopEmbedded();
  if (runtime.audioCtx) { try { runtime.audioCtx.close(); } catch {} runtime.audioCtx = null; }
  runtime.power = false;
  if (runtime.hold) { runtime.hold.stop(); runtime.hold = null; }
  runtime.box = null;
}

root.S88Synthbook = { mount, stop, goTo, runtime };
})(typeof window !== 'undefined' ? window : globalThis);
