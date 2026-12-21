// STELLATE 88 — Visual Motif Builders & Multi-Track Section Developer
// Powers the 6-step Pro Motif Composer (Bass/Melody piano roll with harmonic
// shading, Bass ghost reference, live pitch-contour polyline, click-drag length
// painting, 8-pad x 16-step Drum matrix, Arc/Recipe developer with SVG preview),
// and Step-by-Step Compose candidate thumbnails.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const PAD_COLORS = ['#FF4B4B', '#FFB800', '#00B4D8', '#1D5BFF', '#3B82F6', '#A78BFA', '#00A859', '#F97316'];
const ROLE_COLORS = { drums: '#FF4B4B', bass: '#FFB800', keys: '#00A859', lead: '#1D5BFF' };
const ROLE_LABELS = { drums: 'DRUMS', bass: 'BASS', keys: 'KEYS', lead: 'LEAD' };
const ARC_FALLBACK = [
  { id: 'classic', name: 'Classic Arc', desc: 'Intro tease → Verse → Octave Chorus → Inverted Bridge → Outro', sections: [{ name: 'INTRO', bars: 4, on: { drums: true, bass: false, keys: true, lead: true }, rec: { drums: 'sparse', bass: 'anchor', keys: 'sparse_keys', lead: 'sparse' } }, { name: 'VERSE', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'fill4', bass: 'orig', keys: 'pad', lead: 'develop' } }, { name: 'CHORUS', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'driving', bass: 'driving', keys: 'arp', lead: 'lift_8va' } }, { name: 'BRIDGE', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'halftime', bass: 'halftime', keys: 'shimmer', lead: 'invert_ans' } }, { name: 'OUTRO', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: { drums: 'outro_thin', bass: 'fade_out', keys: 'sparse_keys', lead: 'liquid' } }] },
];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function mod12(n) { return ((n % 12) + 12) % 12; }
function midiName(m) {
  const n = Math.round(Number(m) || 60);
  return NOTE_NAMES[mod12(n)] + (Math.floor(n / 12) - 1);
}

// ============================================================================
// PURE TESTABLE HELPERS
// ============================================================================
function buildPitchRows(role, keyPc, scaleSteps, chordRoot, chordTones, scaleOnly) {
  const lo = role === 'bass' ? 36 : 60; // C2..C4 or C4..C6
  const hi = role === 'bass' ? 60 : 84;
  const kp = mod12(Number(keyPc) || 0);
  const steps = Array.isArray(scaleSteps) && scaleSteps.length ? scaleSteps : [0, 2, 4, 5, 7, 9, 11];
  const scaleSet = new Set(steps.map(s => mod12(kp + Number(s))));
  const cr = chordRoot != null ? mod12(Number(chordRoot)) : kp;
  const ctArr = Array.isArray(chordTones) && chordTones.length ? chordTones : [0, 4, 7];
  const ctSet = new Set(ctArr.map(t => {
    const v = Number(t);
    // Support either relative intervals (0,4,7) or absolute pitch classes
    return (ctArr[0] === 0 && v < 12) ? mod12(cr + v) : mod12(v);
  }));
  ctSet.add(cr);

  const rows = [];
  for (let m = hi; m >= lo; m--) {
    const pc = mod12(m);
    const isScale = scaleSet.has(pc);
    if (scaleOnly && !isScale) continue;
    rows.push({
      midi: m,
      label: midiName(m),
      pc,
      isRoot: pc === cr,
      isChordTone: ctSet.has(pc),
      isScale,
      isBlack: BLACK_PCS.has(pc),
    });
  }
  return rows;
}

function computeContourSegments(notes, rowMap, colW, rowH, chordTones, chordRoot) {
  const sorted = (Array.isArray(notes) ? notes : [])
    .filter(n => n && typeof n.n === 'number' && rowMap.has(n.n))
    .slice()
    .sort((a, b) => (a.s || 0) - (b.s || 0) || (a.n || 0) - (b.n || 0));

  const cr = chordRoot != null ? mod12(Number(chordRoot)) : 0;
  const ctSet = new Set((Array.isArray(chordTones) && chordTones.length ? chordTones : [0, 4, 7]).map(t => {
    const v = Number(t);
    return (Array.isArray(chordTones) && chordTones[0] === 0 && v < 12) ? mod12(cr + v) : mod12(v);
  }));
  ctSet.add(cr);

  let peakIdx = -1;
  let peakPitch = -Infinity;
  const points = [];
  const annotated = [];

  for (let i = 0; i < sorted.length; i++) {
    const n = sorted[i];
    const rIdx = rowMap.get(n.n);
    const x = ((n.s || 0) + Math.min(n.l || 1, 2) * 0.5) * colW;
    const y = (rIdx + 0.5) * rowH;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    const isStrong = ((n.s || 0) % 4) === 0;
    const onChord = ctSet.has(mod12(n.n));
    if (n.n > peakPitch) { peakPitch = n.n; peakIdx = i; }
    annotated.push(Object.assign({}, n, { rIdx, x, y, isStrong, onChord, isPeak: false }));
  }
  if (peakIdx >= 0) annotated[peakIdx].isPeak = true;
  return { pointsStr: points.join(' '), annotated, peakIdx, peakPitch };
}

function renderMiniPreviewSvg(previewData, opts) {
  const o = opts || {};
  const w = Number(o.width) || 320;
  const h = Number(o.height) || 68;
  const bg = o.bg || '#141920';
  const totalSteps = Number(o.totalSteps) || 16;

  // Accept multiple preview formats:
  // 1. Array of notes [{s,n,l}] (single motif or guide candidate)
  // 2. Object { tracks: [{ role, name, notes, len, isDrum }], len } (pro_sec_preview)
  // 3. Object { notes: [...], len, isDrum }
  let tracks = [];
  let maxLen = totalSteps;

  if (Array.isArray(previewData)) {
    tracks = [{ role: o.role || 'lead', notes: previewData, isDrum: !!o.isDrum, col: o.color || ROLE_COLORS[o.role || 'lead'] || '#FFB800' }];
    maxLen = Math.max(16, ...previewData.map(n => (Number(n.s) || 0) + (Number(n.l) || 1)));
  } else if (previewData && typeof previewData === 'object') {
    if (Array.isArray(previewData.layers)) {
      const palette = ['#FF4B4B', '#FFB800', '#00A859', '#1D5BFF', '#A78BFA', '#38BDF8'];
      tracks = previewData.layers.map((ly, idx) => ({
        role: ly.isDrums ? 'drums' : (idx === 1 ? 'bass' : (idx === 2 ? 'keys' : 'lead')),
        notes: Array.isArray(ly.notes) ? ly.notes : [],
        isDrum: !!ly.isDrums,
        col: palette[(ly.ti != null ? ly.ti : idx) % palette.length],
      }));
      maxLen = Math.max(16, (Number(previewData.nBars) || 4) * 16);
    } else if (Array.isArray(previewData.tracks)) {
      tracks = previewData.tracks.map(t => ({
        role: t.role || 'lead',
        name: t.name || '',
        notes: Array.isArray(t.notes) ? t.notes : [],
        isDrum: !!t.isDrum || t.role === 'drums',
        col: t.color || ROLE_COLORS[t.role] || '#FFB800',
      }));
      maxLen = Math.max(16, Number(previewData.len) || Number(previewData.totalSteps) || 64);
    } else if (Array.isArray(previewData.notes)) {
      tracks = [{ role: previewData.role || o.role || 'lead', notes: previewData.notes, isDrum: !!(previewData.isDrum || o.isDrum), col: o.color || ROLE_COLORS[previewData.role || o.role || 'lead'] || '#FFB800' }];
      maxLen = Math.max(16, Number(previewData.len) || 16);
    } else if (Array.isArray(previewData.bars) || Array.isArray(previewData.chords)) {
      const chs = previewData.chords || previewData.bars || [];
      const cw = w / Math.max(1, chs.length);
      const rects = chs.map((ch, i) => `<rect x="${(i * cw + 2).toFixed(1)}" y="14" width="${Math.max(4, cw - 4).toFixed(1)}" height="${h - 28}" fill="#FFB800" stroke="#111" stroke-width="1.5"></rect><text x="${(i * cw + cw / 2).toFixed(1)}" y="${(h / 2 + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#111">${esc(typeof ch === 'string' ? ch : (ch.name || ch.label || 'I'))}</text>`).join('');
      return `<svg viewBox="0 0 ${w} ${h}" class="mb-prev-svg" style="background:${bg}">${rects}</svg>`;
    }
  }

  // Beat/bar gridlines
  let grid = '';
  const stepCount = Math.min(64, maxLen);
  const bars = Math.max(1, Math.round(stepCount / 16));
  for (let b = 1; b < bars; b++) {
    const x = (b / bars) * w;
    grid += `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${h}" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"></line>`;
  }
  for (let bt = 1; bt < bars * 4; bt++) {
    if (bt % 4 === 0) continue;
    const x = (bt / (bars * 4)) * w;
    grid += `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${h}" stroke="rgba(255,255,255,0.08)" stroke-width="1"></line>`;
  }

  let body = '';
  const laneH = h / Math.max(1, tracks.length);
  tracks.forEach((tr, ti) => {
    const y0 = ti * laneH;
    const ns = tr.notes;
    if (!ns.length) return;
    let lo = Infinity, hi = -Infinity;
    for (const n of ns) {
      const p = Number(n.n) || 0;
      if (p < lo) lo = p;
      if (p > hi) hi = p;
    }
    if (!Number.isFinite(lo)) { lo = 0; hi = 12; }
    const span = Math.max(tr.isDrum ? 7 : 12, hi - lo);
    const padY = 4;
    const usable = Math.max(8, laneH - padY * 2);
    const pts = [];
    for (const n of ns) {
      const s = Number(n.s) || 0;
      if (s >= maxLen) continue;
      const l = Math.max(0.8, Number(n.l) || 1);
      const x = (s / maxLen) * w;
      const nw = Math.max(3, (l / maxLen) * w - 1);
      const norm = tr.isDrum ? (1 - clamp((Number(n.n) || 0) / 7, 0, 1)) : (1 - clamp(((Number(n.n) || 60) - lo) / span, 0, 1));
      const rh = clamp(usable / (tr.isDrum ? 7 : 8), 3, 9);
      const y = y0 + padY + norm * (usable - rh);
      body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${nw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${tr.col}" stroke="#111" stroke-width="0.7"></rect>`;
      if (!tr.isDrum) pts.push(`${(x + Math.min(nw, 4) * 0.5).toFixed(1)},${(y + rh * 0.5).toFixed(1)}`);
    }
    if (!tr.isDrum && pts.length > 1 && o.contour !== false) {
      body += `<polyline points="${pts.join(' ')}" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="1.2"></polyline>`;
    }
  });

  if (!body) {
    body = `<text x="${w / 2}" y="${h / 2 + 4}" text-anchor="middle" fill="rgba(255,255,255,0.4)" font-family="monospace" font-size="10">EMPTY — CLICK GRID TO COMPOSE</text>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="mb-prev-svg" preserveAspectRatio="none" style="background:${bg}">${grid}${body}</svg>`;
}

// ============================================================================
// 1. INTERACTIVE VISUAL PIANO-ROLL MOTIF GRID (BASS & MELODY)
// ============================================================================
function mountMotifGrid(container, opts) {
  if (!container) return;
  const o = opts || {};
  const role = o.role === 'bass' ? 'bass' : 'lead';
  const notes = Array.isArray(o.notes) ? o.notes : [];
  const ghostNotes = Array.isArray(o.ghostNotes) ? o.ghostNotes : [];
  const chordLabels = Array.isArray(o.chordLabels) && o.chordLabels.length ? o.chordLabels : ['I', 'IV', 'V', 'I'];
  const dur = clamp(Number(o.noteDur) || 2, 1, 8);
  const scaleOnly = o.scaleOnly !== false;
  const rows = buildPitchRows(role, o.keyPc, o.scaleSteps, o.chordRoot, o.chordTones, scaleOnly);
  const rowMap = new Map();
  rows.forEach((r, idx) => rowMap.set(r.midi, idx));

  const cols = 16;
  const colW = 46;
  const rowH = role === 'bass' ? 24 : 22;
  const gridW = cols * colW;
  const gridH = rows.length * rowH;

  const contour = computeContourSegments(notes, rowMap, colW, rowH, o.chordTones, o.chordRoot);

  // Chord bar strip
  const barStrip = chordLabels.slice(0, 4).map((lbl, bi) =>
    `<div class="mb-chord-pill${bi === 0 ? ' is-bar1' : ''}"><span class="mb-bar-num">BAR ${bi + 1}</span><span>${esc(lbl)}</span></div>`
  ).join('');

  // Toolbar
  const durBtns = [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2']].map(([v, lbl]) =>
    `<button type="button" class="p-btn ${dur === v ? 'active t-blue' : ''}" data-mb-dur="${v}">${lbl}</button>`
  ).join('');
  const starterBtns = [['ARP', 'arp'], ['STEP', 'step'], ['HOOK', 'hook'], ['RIFF', 'riff'], ['CHORD', 'chord']].map(([lbl, st]) =>
    `<button type="button" class="p-btn t-violet" data-mb-start="${st}">${lbl}</button>`
  ).join('');

  // Key rail
  const keyRail = rows.map(r => {
    const cls = `mb-key${r.isRoot ? ' is-root' : (r.isChordTone ? ' is-ct' : (r.isBlack ? ' is-blk' : ''))}`;
    return `<button type="button" class="${cls}" style="height:${rowH}px" data-mb-aud="${r.midi}">
      ${r.isRoot ? '<span class="mb-r-badge">R</span>' : (r.isChordTone ? '<span class="mb-ct-dot"></span>' : '')}
      <span>${esc(r.label)}</span>
    </button>`;
  }).join('');

  // Background grid SVG
  let bgRects = '';
  rows.forEach((r, ri) => {
    const y = ri * rowH;
    const fill = r.isRoot ? '#3D3112' : (r.isChordTone ? '#192F45' : (r.isBlack ? '#12161C' : '#181E27'));
    bgRects += `<rect x="0" y="${y}" width="${gridW}" height="${rowH}" fill="${fill}"></rect>`;
    bgRects += `<line x1="0" y1="${y + rowH}" x2="${gridW}" y2="${y + rowH}" stroke="rgba(255,255,255,0.08)" stroke-width="1"></line>`;
  });
  for (let c = 0; c <= cols; c++) {
    const x = c * colW;
    const isBeat = c % 4 === 0;
    bgRects += `<line x1="${x}" y1="0" x2="${x}" y2="${gridH}" stroke="${isBeat ? 'rgba(255,184,0,0.45)' : 'rgba(255,255,255,0.1)'}" stroke-width="${isBeat ? 2 : 1}"></line>`;
  }

  // Faint ghost overlay of Bass motif when editing Melody
  let ghostEls = '';
  if (role === 'lead' && ghostNotes.length) {
    for (const gn of ghostNotes) {
      const gx = (gn.s || 0) * colW + 2;
      const gw = Math.max(8, (gn.l || 1) * colW - 4);
      ghostEls += `<rect x="${gx}" y="${gridH - 12}" width="${gw}" height="8" fill="rgba(255,184,0,0.28)" stroke="rgba(255,184,0,0.55)" stroke-width="1"></rect>`;
    }
  }

  // Placed note blocks + peak frame + strong-beat chord-tone dot
  const noteColor = role === 'bass' ? '#FFB800' : '#1D5BFF';
  const noteTextCol = role === 'bass' ? '#111' : '#FFF';
  let noteEls = '';
  for (const n of contour.annotated) {
    const nx = (n.s || 0) * colW + 2;
    const nw = Math.max(colW - 4, (n.l || 1) * colW - 4);
    const ny = n.rIdx * rowH + 2;
    const nh = rowH - 4;
    const dotCol = n.isStrong ? (n.onChord ? '#00E676' : '#FF4B4B') : '';
    noteEls += `<g class="mb-note" data-mb-ns="${n.s}" data-mb-nn="${n.n}">
      <rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" fill="${noteColor}" stroke="${n.isPeak ? '#00E676' : '#111'}" stroke-width="${n.isPeak ? 2.5 : 2}"></rect>
      ${dotCol ? `<circle cx="${nx + 8}" cy="${ny + nh / 2}" r="3.5" fill="${dotCol}" stroke="#111" stroke-width="1"></circle>` : ''}
      <text x="${nx + (dotCol ? 15 : 6)}" y="${ny + nh / 2 + 3.5}" font-family="monospace" font-size="10" font-weight="800" fill="${noteTextCol}">${esc(midiName(n.n))}</text>
      ${n.isPeak ? `<text x="${nx + nw - 3}" y="${ny + 9}" text-anchor="end" font-family="monospace" font-size="8" font-weight="900" fill="#00E676">PK</text>` : ''}
    </g>`;
  }

  const contourLine = contour.pointsStr && notes.length > 1
    ? `<polyline points="${contour.pointsStr}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2" pointer-events="none"></polyline>`
    : '';

  const beatHdr = Array.from({ length: 16 }, (_, i) =>
    `<span class="mb-step-hdr${i % 4 === 0 ? ' is-beat' : ''}" style="width:${colW}px">${i % 4 === 0 ? (i / 4 + 1) : (i % 4 === 2 ? '&amp;' : '·')}</span>`
  ).join('');

  container.innerHTML = `
    <div class="mb-wrap">
      <div class="mb-chord-strip">${barStrip}</div>
      <div class="mb-toolbar">
        <div class="raw-cluster">
          <span class="sr-mono">LEN:</span>${durBtns}
          <button type="button" class="p-btn ${scaleOnly ? 'active t-cyan' : ''}" data-mb-scale="1">SCALE ONLY</button>
        </div>
        <div class="raw-cluster">
          ${starterBtns}
          <button type="button" class="p-btn t-green" data-mb-seed="1">SEED FROM GENRE</button>
          <button type="button" class="p-btn t-red" data-mb-clear="1">CLEAR</button>
        </div>
      </div>
      <div class="mb-grid-scroll">
        <div class="mb-grid-inner">
          <div class="mb-head-row">
            <div class="mb-key-corner">${role === 'bass' ? 'BASS' : 'MELODY'}</div>
            <div class="mb-steps-hdr" style="width:${gridW}px">${beatHdr}</div>
          </div>
          <div class="mb-body-row">
            <div class="mb-key-rail">${keyRail}</div>
            <svg class="mb-svg" data-mb-svg="1" viewBox="0 0 ${gridW} ${gridH}" width="${gridW}" height="${gridH}">
              ${bgRects}
              ${ghostEls}
              ${contourLine}
              ${noteEls}
            </svg>
          </div>
        </div>
      </div>
      <div class="mb-hint">Click empty cell to place (${dur}/16) · Drag right to stretch note length · Click note to remove · <span style="color:#00A859">●</span> Chord tone on beat · <span style="color:#FFB800">R</span> Chord root</div>
    </div>`;

  // Wire controls
  container.querySelectorAll('[data-mb-dur]').forEach(b => b.addEventListener('click', () => o.onSetDur && o.onSetDur(Number(b.getAttribute('data-mb-dur')))));
  container.querySelectorAll('[data-mb-scale]').forEach(b => b.addEventListener('click', () => o.onToggleScale && o.onToggleScale()));
  container.querySelectorAll('[data-mb-start]').forEach(b => b.addEventListener('click', () => o.onStarter && o.onStarter(b.getAttribute('data-mb-start'))));
  container.querySelectorAll('[data-mb-seed]').forEach(b => b.addEventListener('click', () => o.onSeed && o.onSeed()));
  container.querySelectorAll('[data-mb-clear]').forEach(b => b.addEventListener('click', () => o.onClear && o.onClear()));
  container.querySelectorAll('[data-mb-aud]').forEach(b => b.addEventListener('click', () => o.onAudition && o.onAudition(Number(b.getAttribute('data-mb-aud')))));

  // Click/drag painting on SVG grid
  const svg = container.querySelector('[data-mb-svg]');
  if (svg) {
    let dragStart = null;
    let lockTok = 0;
    let ghostEl = null;
    const cellFromEv = ev => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / Math.max(1, r.width)) * gridW;
      const sy = ((ev.clientY - r.top) / Math.max(1, r.height)) * gridH;
      const s = clamp(Math.floor(sx / colW), 0, cols - 1);
      const ri = clamp(Math.floor(sy / rowH), 0, rows.length - 1);
      return { s, ri, midi: rows[ri].midi };
    };
    svg.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const c = cellFromEv(ev);
      // If clicking an existing note, remove it right away
      const hit = notes.find(n => n.n === c.midi && c.s >= n.s && c.s < n.s + (n.l || 1));
      if (hit) {
        if (o.onToggleNote) o.onToggleNote(c.midi, c.s, dur);
        return;
      }
      dragStart = c;
      if (root.S88DragLock) lockTok = root.S88DragLock.acquire();
      try { svg.setPointerCapture(ev.pointerId); } catch (_) {}
      if (o.onAudition) o.onAudition(c.midi);
      ghostEl = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      ghostEl.setAttribute('x', String(c.s * colW + 2));
      ghostEl.setAttribute('y', String(c.ri * rowH + 2));
      ghostEl.setAttribute('width', String(Math.min(dur, cols - c.s) * colW - 4));
      ghostEl.setAttribute('height', String(rowH - 4));
      ghostEl.setAttribute('fill', noteColor);
      ghostEl.setAttribute('opacity', '0.6');
      ghostEl.setAttribute('stroke', '#FFF');
      ghostEl.setAttribute('stroke-width', '2');
      svg.appendChild(ghostEl);
    });
    svg.addEventListener('pointermove', ev => {
      if (!dragStart || !ghostEl) return;
      const c = cellFromEv(ev);
      const len = clamp(c.s - dragStart.s + 1, 1, cols - dragStart.s);
      ghostEl.setAttribute('width', String(Math.max(len, 1) * colW - 4));
    });
    const finish = ev => {
      if (!dragStart) return;
      const c = cellFromEv(ev);
      const dragged = c.s - dragStart.s;
      const finalLen = dragged >= 1 ? clamp(dragged + 1, 1, cols - dragStart.s) : clamp(dur, 1, cols - dragStart.s);
      const ds = dragStart;
      dragStart = null;
      if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      if (lockTok && root.S88DragLock) { root.S88DragLock.release(lockTok); lockTok = 0; }
      if (o.onSetNote) o.onSetNote(ds.midi, ds.s, finalLen);
      else if (o.onToggleNote) o.onToggleNote(ds.midi, ds.s, finalLen);
    };
    svg.addEventListener('pointerup', finish);
    svg.addEventListener('pointercancel', finish);
  }
}

// ============================================================================
// 2. INTERACTIVE VISUAL 8-PAD × 16-STEP DRUM GROOVE MATRIX
// ============================================================================
function mountDrumGrid(container, opts) {
  if (!container) return;
  const o = opts || {};
  const pads = Array.isArray(o.padNames) && o.padNames.length ? o.padNames.slice(0, 8) : ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
  const notes = Array.isArray(o.notes) ? o.notes : [];
  const activeSet = new Set(notes.map(n => (Number(n.n) | 0) + ':' + (Number(n.s) | 0)));

  const starterBtns = [['FOUR', 'four'], ['BACKBEAT', 'backbeat'], ['SYNC', 'sync'], ['BREAK', 'break'], ['MINIMAL', 'minimal']].map(([lbl, st]) =>
    `<button type="button" class="p-btn t-violet" data-dm-start="${st}">${lbl}</button>`
  ).join('');

  const rowsHtml = pads.map((nm, pi) => {
    const col = PAD_COLORS[pi % PAD_COLORS.length];
    const cells = Array.from({ length: 16 }, (_, s) => {
      const on = activeSet.has(pi + ':' + s);
      const style = on ? `style="background:${col};border-color:#111"` : '';
      return `<button type="button" class="mb-drum-cell${on ? ' is-on' : ''}${s % 4 === 0 ? ' is-beat' : ''}" ${style} data-dm-cell="${pi}:${s}"></button>`;
    }).join('');
    return `<div class="mb-drum-row">
      <button type="button" class="mb-drum-pad" style="border-left:6px solid ${col}" data-dm-aud="${pi}">${esc(String(nm).slice(0, 8).toUpperCase())}</button>
      <div class="mb-drum-cells">${cells}</div>
    </div>`;
  }).join('');

  container.innerHTML = `
    <div class="mb-wrap">
      <div class="mb-toolbar">
        <div class="raw-cluster">${starterBtns}</div>
        <div class="raw-cluster">
          <button type="button" class="p-btn t-green" data-dm-seed="1">SEED FROM GENRE</button>
          <button type="button" class="p-btn t-red" data-dm-clear="1">CLEAR</button>
        </div>
      </div>
      <div class="mb-drum-matrix">
        <div class="mb-drum-hdr">
          <span class="mb-drum-pad-hdr">PAD</span>
          <div class="mb-drum-cells">${Array.from({ length: 16 }, (_, i) => `<span class="mb-dstep-num${i % 4 === 0 ? ' is-beat' : ''}">${i + 1}</span>`).join('')}</div>
        </div>
        ${rowsHtml}
      </div>
    </div>`;

  container.querySelectorAll('[data-dm-start]').forEach(b => b.addEventListener('click', () => o.onStarter && o.onStarter(b.getAttribute('data-dm-start'))));
  container.querySelectorAll('[data-dm-seed]').forEach(b => b.addEventListener('click', () => o.onSeed && o.onSeed()));
  container.querySelectorAll('[data-dm-clear]').forEach(b => b.addEventListener('click', () => o.onClear && o.onClear()));
  container.querySelectorAll('[data-dm-aud]').forEach(b => b.addEventListener('click', () => o.onAudition && o.onAudition(Number(b.getAttribute('data-dm-aud')))));
  container.querySelectorAll('[data-dm-cell]').forEach(b => b.addEventListener('click', () => {
    const [pi, s] = b.getAttribute('data-dm-cell').split(':').map(Number);
    if (o.onToggleNote) o.onToggleNote(pi, s, 1);
  }));
}

// ============================================================================
// 3. VISUAL SONG ARC & SECTION TRANSFORM DEVELOPER (STEP 5)
// ============================================================================
function mountTransformDev(container, opts) {
  if (!container) return;
  const o = opts || {};
  const arcs = Array.isArray(o.arcs) && o.arcs.length ? o.arcs : ARC_FALLBACK;
  const activeArc = o.arcId || arcs[0].id;
  const sections = Array.isArray(o.sections) ? o.sections : [];
  const selSec = clamp(Number(o.selSec) || 0, 0, Math.max(0, sections.length - 1));
  const curSec = sections[selSec] || { name: 'VERSE', bars: 4, on: { drums: true, bass: true, keys: true, lead: true }, rec: {} };
  const recipes = o.recipes || {};

  const arcCards = arcs.map(a => {
    const blocks = (a.sections || []).map((sc, i) => {
      const col = ['#FF4B4B', '#FFB800', '#00A859', '#1D5BFF', '#A78BFA', '#38BDF8'][i % 6];
      return `<span class="mb-arc-blk" style="background:${col}" title="${esc(sc.name)}"></span>`;
    }).join('');
    return `<button type="button" class="mb-arc-card${a.id === activeArc ? ' active' : ''}" data-td-arc="${esc(a.id)}">
      <div class="mb-arc-title">${esc(a.name)}</div>
      <div class="mb-arc-strip">${blocks}</div>
      <div class="mb-arc-desc">${esc(a.desc || '')}</div>
    </button>`;
  }).join('');

  const secStrip = sections.map((sc, i) => {
    const on = sc.on || {};
    const badges = ['drums', 'bass', 'keys', 'lead'].map(rl =>
      `<span class="mb-role-dot${on[rl] ? ' is-on' : ''}" style="${on[rl] ? 'background:' + ROLE_COLORS[rl] : ''}">${ROLE_LABELS[rl][0]}</span>`
    ).join('');
    return `<button type="button" class="mb-sec-card${i === selSec ? ' active' : ''}" data-td-sec="${i}">
      <span class="mb-sec-name">${i + 1}. ${esc(sc.name)} · ${sc.bars || 4}b</span>
      <span class="mb-role-dots">${badges}</span>
    </button>`;
  }).join('');

  const roleCards = ['drums', 'bass', 'keys', 'lead'].map(rl => {
    const on = !!(curSec.on && curSec.on[rl]);
    const recId = (curSec.rec && curSec.rec[rl]) || 'orig';
    const list = Array.isArray(recipes[rl]) ? recipes[rl] : [{ id: 'orig', name: 'Original', desc: 'Your motif as written' }];
    const pills = list.map(rc =>
      `<button type="button" class="p-btn mb-rec-pill${rc.id === recId ? ' active t-amber' : ''}" data-td-rec="${rl}:${esc(rc.id)}" title="${esc(rc.desc || '')}">${esc(rc.name)}</button>`
    ).join('');
    return `<div class="raw-card mb-role-card" style="border-top:5px solid ${ROLE_COLORS[rl]}">
      <div class="raw-bus-top">
        <span class="raw-card-title">${ROLE_LABELS[rl]}</span>
        <button type="button" class="p-btn ${on ? 'active t-green' : ''}" data-td-tog="${rl}">${on ? 'ON' : 'OFF'}</button>
      </div>
      <div class="raw-cluster">${pills}</div>
    </div>`;
  }).join('');

  container.innerHTML = `
    <div class="mb-wrap">
      <div class="raw-card-title">1. PICK A SONG ARC</div>
      <div class="mb-arc-grid">${arcCards}</div>
      <div class="raw-card-title">2. SELECT SECTION TO DEVELOP</div>
      <div class="mb-sec-strip">${secStrip}</div>
      <div class="raw-card">
        <div class="raw-bus-top">
          <span class="raw-card-title">LIVE TRANSFORM PREVIEW · ${esc(curSec.name)}</span>
          <button type="button" class="p-btn t-green" data-td-play="${selSec}">▶ PLAY SECTION</button>
        </div>
        ${renderMiniPreviewSvg(o.secPreview, { width: 720, height: 112 })}
      </div>
      <div class="sr-two-col">${roleCards}</div>
    </div>`;

  container.querySelectorAll('[data-td-arc]').forEach(b => b.addEventListener('click', () => o.onSetArc && o.onSetArc(b.getAttribute('data-td-arc'))));
  container.querySelectorAll('[data-td-sec]').forEach(b => b.addEventListener('click', () => o.onSelectSec && o.onSelectSec(Number(b.getAttribute('data-td-sec')))));
  container.querySelectorAll('[data-td-tog]').forEach(b => b.addEventListener('click', () => o.onToggleRole && o.onToggleRole(selSec, b.getAttribute('data-td-tog'))));
  container.querySelectorAll('[data-td-rec]').forEach(b => b.addEventListener('click', () => {
    const [rl, recId] = b.getAttribute('data-td-rec').split(':');
    if (o.onSetRecipe) o.onSetRecipe(selSec, rl, recId);
  }));
  container.querySelectorAll('[data-td-play]').forEach(b => b.addEventListener('click', () => o.onPlaySec && o.onPlaySec(Number(b.getAttribute('data-td-play')))));
}

// ============================================================================
// 4. VISUAL FINISH SUMMARY (STEP 6)
// ============================================================================
function mountFinishSummary(container, opts) {
  if (!container) return;
  const o = opts || {};
  const m = o.motifs || { bass: [], lead: [], drums: [] };
  const secs = Array.isArray(o.sections) ? o.sections : [];
  container.innerHTML = `
    <div class="mb-wrap">
      <div class="raw-card-title">YOUR COMPOSED MOTIFS</div>
      <div class="mb-summary-grid">
        <div class="raw-card"><div class="raw-card-title">BASS (${(m.bass || []).length})</div>${renderMiniPreviewSvg(m.bass || [], { width: 240, height: 68, role: 'bass' })}</div>
        <div class="raw-card"><div class="raw-card-title">MELODY (${(m.lead || []).length})</div>${renderMiniPreviewSvg(m.lead || [], { width: 240, height: 68, role: 'lead' })}</div>
        <div class="raw-card"><div class="raw-card-title">DRUMS (${(m.drums || []).length})</div>${renderMiniPreviewSvg(m.drums || [], { width: 240, height: 68, role: 'drums', isDrum: true })}</div>
      </div>
      <div class="raw-card">
        <div class="raw-card-title">ARRANGEMENT (${secs.length} SECTIONS)</div>
        <div class="raw-cluster">${secs.map((sc, i) => `<span class="sr-sec-chip">${i + 1}. ${esc(sc.name)} · ${sc.bars || 4}b</span>`).join('')}</div>
      </div>
      <div class="raw-cluster">
        <button type="button" class="p-btn t-green" data-mf-act="play">▶ PLAY FULL SONG</button>
        <button type="button" class="p-btn t-amber" data-mf-act="tf">TWEAK IN TRANSFORM LANES</button>
        <button type="button" class="p-btn t-blue" data-mf-act="arr">OPEN IN ARRANGE</button>
      </div>
    </div>`;
  container.querySelectorAll('[data-mf-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.getAttribute('data-mf-act');
    if (a === 'play' && o.onPlay) o.onPlay();
    else if (a === 'tf' && o.onOpenTransforms) o.onOpenTransforms();
    else if (a === 'arr' && o.onOpenArrange) o.onOpenArrange();
  }));
}

root.S88MotifBuilder = {
  buildPitchRows,
  computeContourSegments,
  renderMiniPreviewSvg,
  mountMotifGrid,
  mountDrumGrid,
  mountTransformDev,
  mountFinishSummary,
};
})(typeof window !== 'undefined' ? window : globalThis);
