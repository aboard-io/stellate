// STELLATE 88 — Visual Motif Builders & Multi-Track Section Developer
// Draws the steps of MOTIF (a one-bar roll for the bass and the melody with the chord's rows shaded, the drum steps,
// the song's sections and what each part does in them) and the pictures of COMPOSE's candidates. The windows round them
// are ui/spl/libraries/ui-compose.spl; the look is ui/kit/compose.css.
//
// Each mount* is called after every render of the Studio. It draws only when something it shows has changed, and then
// keeps the keyboard where it was and the grid where it was scrolled.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const PAD_COLORS = ['#FF4B4B', '#FFB800', '#00B4D8', '#1D5BFF', '#3B82F6', '#A78BFA', '#00A859', '#F97316'];
const ROLE_COLORS = { drums: '#FF4B4B', bass: '#FFB800', keys: '#00A859', lead: '#1D5BFF' };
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
  const bg = o.bg || 'var(--screen-bg)';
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
    grid += `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${h}" stroke="var(--mut)" stroke-width="1.5"></line>`;
  }
  for (let bt = 1; bt < bars * 4; bt++) {
    if (bt % 4 === 0) continue;
    const x = (bt / (bars * 4)) * w;
    grid += `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${h}" stroke="var(--line)" stroke-width="1"></line>`;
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
      body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${nw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${tr.col}" stroke="var(--ink)" stroke-width="0.5"></rect>`;
      if (!tr.isDrum) pts.push(`${(x + Math.min(nw, 4) * 0.5).toFixed(1)},${(y + rh * 0.5).toFixed(1)}`);
    }
    if (!tr.isDrum && pts.length > 1 && o.contour !== false) {
      body += `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--ink)" stroke-opacity="0.35" stroke-width="1"></polyline>`;
    }
  });

  if (!body) {
    body = `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="var(--line)" stroke-dasharray="4 4"></line>`; // (nothing yet)
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="mb-prev-svg" preserveAspectRatio="none" style="background:${bg}">${grid}${body}</svg>`;
}

// ============================================================================
// DRAWING WITHOUT LOSING THE HAND
// ============================================================================
const WAS = ['data-mb-dur', 'data-mb-scale', 'data-mb-start', 'data-mb-seed', 'data-mb-clear', 'data-mb-aud', 'data-mb-svg', 'data-mb-half', 'data-dm-start', 'data-dm-seed', 'data-dm-clear', 'data-dm-aud', 'data-dm-cell', 'data-td-arc', 'data-td-sec', 'data-td-tog', 'data-td-rec', 'data-td-play'];
/** draw html into the stage if `shows` (all it is drawn from) is new. true: drawn, so wire it */
function redraw(el, shows, html) {
  const sig = JSON.stringify(shows);
  if (el._mbSig === sig && el.firstElementChild) return false;
  const kind = String(shows.kind), same = el._mbKind === kind, box = el.querySelector('.mb-grid-scroll');
  const left = same && box ? box.scrollLeft : 0, at = document.activeElement;
  let back = '';
  if (at && el.contains(at)) for (const k of WAS) if (at.hasAttribute(k)) { back = '[' + k + '="' + at.getAttribute(k) + '"]'; break; }
  el._mbSig = sig; el._mbKind = kind;
  el.innerHTML = html(Math.max(280, el.clientWidth || 0));
  const now = el.querySelector('.mb-grid-scroll');
  if (now) now.scrollLeft = left;
  const to = back && el.querySelector(back);
  for (const g of el.querySelectorAll('.k-rove')) if (root.S88Kit) root.S88Kit.rove(g, to && g.contains(to) ? to : undefined);
  if (to) to.focus({ preventScroll: true });
  return true;
}
const on = (el, attr, run, type = 'click') => el.querySelectorAll('[' + attr + ']').forEach(b => b.addEventListener(type, () => run(b.getAttribute(attr), b)));
const btn = (label, attr, value, o = {}) => `<button type="button" class="p-btn${o.on ? ' active t-' + (o.tone || 'blue') : ''}" ${attr}="${esc(value)}"${o.tip ? ` title="${esc(o.tip)}" aria-label="${esc(o.tip)}"` : ''}${o.press ? ` aria-pressed="${!!o.on}"` : ''}>${esc(label)}</button>`;
const group = (name, inside) => `<div class="k-group k-rove" role="toolbar" aria-label="${esc(name)}"><span class="k-group-lbl">${esc(name)}</span><div class="k-group-row">${inside}</div></div>`;
const seg = (name, list, value, attr) => `<div class="k-group"><span class="k-group-lbl">${esc(name)}</span><div class="k-seg k-rove" role="radiogroup" aria-label="${esc(name)}">${list.map(([v, lbl, tip]) => `<button type="button" role="radio" class="k-seg-btn${v === value ? ' active' : ''}" aria-checked="${v === value}" ${attr}="${esc(v)}"${tip ? ` title="${esc(tip)}"` : ''}>${esc(lbl)}</button>`).join('')}</div></div>`;
/** a narrow screen shows two beats of the bar; these go to the first or the last two */
const halves = narrow => (narrow ? `<div class="k-group mb-halves"><span class="k-group-lbl">Beats</span><div class="k-group-row">${btn('1-2', 'data-mb-half', '0', { tip: 'Beats 1 and 2' })}${btn('3-4', 'data-mb-half', '1', { tip: 'Beats 3 and 4' })}</div></div>` : '');
const wireHalves = el => on(el, 'data-mb-half', v => { const b = el.querySelector('.mb-grid-scroll'); if (b) b.scrollTo({ left: v === '1' ? b.scrollWidth : 0, behavior: root.S88Kit && root.S88Kit.reduced() ? 'auto' : 'smooth' }); });

/** a chord's numeral as it is read: a small numeral is the minor chord, so IIm7 and iim7 are ii7 */
const roman = name => String(name || '').replace(/^([b#]*)([IViv]+)(m(?!aj))?/, (_, acc, n, m) => acc + (m ? n.toLowerCase() : n));
/** a progression as [[its chord in this key, its numeral]]; a chord held over bars is told once, unless `every` */
function chordWords(chords, song, every) {
  const H = root.S88Chords, out = [];
  for (const ch of chords || []) {
    if (!H || !H.name) break;
    const numeral = H.name(ch, song), names = H.rootNames ? H.rootNames(song) : NOTE_NAMES, rest = numeral.slice(String(ch.root || ch.deg || 'I').length);
    const letter = (ch.root || names[mod12(H.rootPc(ch, song))]) + rest;
    if (every || !out.length || out[out.length - 1][0] !== letter) out.push([letter, ch.root ? '' : roman(String(ch.deg || 'I') + (/^m(?!aj)/.test(rest) ? 'm' : ''))]);
  }
  return out.slice(0, 8);
}

/** a candidate of COMPOSE, drawn as what is being chosen: the drums as steps, one part's notes, or the song's shape */
function renderCandidateSvg(cand, step) {
  const pv = cand.preview || {}, layers = pv.layers || [], names = (pv.chordNames || []).slice(0, 4);
  const chords = names.length ? '<span class="cw-cand-chords">' + names.map(n => '<b>' + esc(roman(n) || '-') + '</b>').join('') + '</span>' : '';
  const size = { width: 240, height: 64 };
  if (step === 1) {
    const d = layers.find(l => l.isDrums);
    if (!d) return renderMiniPreviewSvg([], size);
    const lanes = [...new Set(d.notes.map(n => n.n))].sort((a, b) => b - a), rh = 72 / Math.max(1, lanes.length), cw = 240 / 32; // (two bars)
    let out = '';
    for (let i = 0; i < 32; i += 4) out += `<path d="M${i * cw} 0V72" stroke="var(${i % 16 ? '--line' : '--mut'})"/>`;
    for (const n of d.notes) if (n.s < 32) out += `<rect x="${(n.s * cw + 0.7).toFixed(1)}" y="${(lanes.indexOf(n.n) * rh + 1).toFixed(1)}" width="${cw - 1.4}" height="${(rh - 2).toFixed(1)}" fill="${n.n === 0 ? '#E52521' : n.n < 3 ? '#D98A00' : n.n < 5 ? '#0099CC' : '#7B2CBF'}"/>`;
    return `<svg viewBox="0 0 240 72" preserveAspectRatio="none" class="mb-prev-svg">${out}</svg>`;
  }
  if (step === 5) {
    const s = cand.song || {}, secs = s.sections || [], bars = c => (c.bars || 4) * (c.repeat || 1), all = secs.reduce((a, c) => a + bars(c), 0) || 1;
    let x = 0;
    const out = secs.map(c => {
      const sc = (s.scenes || []).find(z => z.id === c.scene), parts = sc ? (sc.pats || []).filter(p => p != null && p >= 0).length : 0, w = bars(c) / all * 240, h = Math.max(4, 60 * parts / Math.max(1, (s.tracks || []).length));
      const r = `<rect x="${(x + 0.5).toFixed(1)}" y="${(64 - h).toFixed(1)}" width="${Math.max(1, w - 1).toFixed(1)}" height="${h.toFixed(1)}" fill="var(--blue)"/>`;
      x += w; return r;
    }).join('');
    return `<svg viewBox="0 0 240 64" preserveAspectRatio="none" class="mb-prev-svg">${out}</svg>`; // (a block a section, as high as the parts that play)
  }
  const one = step >= 2 ? layers.find(l => l.ti === cand.focusTrack) : null, role = ['', '', 'bass', 'keys', 'lead'][step];
  const pic = one ? renderMiniPreviewSvg({ notes: one.notes, len: (pv.nBars || 4) * 16, role }, { ...size, contour: false }) : renderMiniPreviewSvg({ layers, nBars: pv.nBars || 4 }, { ...size, contour: false });
  return (step === 0 || step === 3 ? chords : '') + pic;
}

// ============================================================================
// 1. ONE BAR OF NOTES (BASS, MELODY)
// ============================================================================
function mountMotifGrid(container, opts) {
  if (!container) return;
  const o = opts || {};
  const role = o.role === 'bass' ? 'bass' : 'lead';
  const notes = Array.isArray(o.notes) ? o.notes : [];
  const ghostNotes = role === 'lead' && Array.isArray(o.ghostNotes) ? o.ghostNotes : [];
  const chords = Array.isArray(o.chords) ? o.chords : (o.chordLabels || []).map(l => [l, '']);
  const dur = clamp(Number(o.noteDur) || 2, 1, 8);
  const scaleOnly = o.scaleOnly !== false;
  // the rows, and one for any note that lies outside them: a note is never there and unseen
  const rows = buildPitchRows(role, o.keyPc, o.scaleSteps, o.chordRoot, o.chordTones, scaleOnly);
  const all = new Set(rows.map(r => r.midi)), any = buildPitchRows(role, o.keyPc, o.scaleSteps, o.chordRoot, o.chordTones, false);
  for (const n of notes) if (typeof n.n === 'number' && !all.has(n.n)) {
    all.add(n.n);
    const like = any.find(r => r.pc === mod12(n.n));
    rows.push({ ...like, midi: n.n, label: midiName(n.n) });
  }
  rows.sort((a, b) => b.midi - a.midi);
  const rowMap = new Map(rows.map((r, i) => [r.midi, i]));
  const coarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches), narrow = (container.clientWidth || 999) < 640;
  const cols = 16, railW = 52, rowH = coarse ? 30 : 24;
  const colW = Math.floor(Math.max(28, ((container.clientWidth || 800) - railW - 4) / (narrow ? 8 : 16)));
  const gridW = cols * colW, gridH = rows.length * rowH;
  const cur = container._mbCur && container._mbCur.role === role && rowMap.has(container._mbCur.midi) ? container._mbCur
    : (container._mbCur = { role, s: 0, midi: (rows.filter(r => r.isRoot).pop() || rows[rows.length - 1]).midi });
  const contour = computeContourSegments(notes, rowMap, colW, rowH, o.chordTones, o.chordRoot);

  const drawn = redraw(container, { kind: role, notes, ghostNotes, chords, dur, rows: rows.map(r => r.midi + (r.isRoot ? 'r' : r.isChordTone ? 'c' : '')), colW, rowH }, () => {
    let bg = '';
    rows.forEach((r, i) => {
      bg += `<rect x="0" y="${i * rowH}" width="${gridW}" height="${rowH}" class="mb-row${r.isRoot ? ' is-root' : r.isChordTone ? ' is-ct' : r.isBlack ? ' is-blk' : ''}"></rect><path d="M0 ${(i + 1) * rowH - 0.5}H${gridW}" class="mb-ln"></path>`;
    });
    for (let c = 0; c <= cols; c++) bg += `<path d="M${c * colW + (c ? -0.5 : 0.5)} 0V${gridH}" class="${c % 4 ? 'mb-ln' : 'mb-beat'}"></path>`;
    const ghosts = ghostNotes.map(n => `<rect x="${(n.s || 0) * colW + 1}" y="${gridH - 6}" width="${Math.max(6, (n.l || 1) * colW - 2)}" height="5" fill="#FFB800"></rect>`).join(''); // (the bass, for its rhythm)
    const col = role === 'bass' ? '#FFB800' : 'var(--blue)', ink = role === 'bass' ? '#111' : '#fff';
    const blocks = contour.annotated.map(n => {
      const x = (n.s || 0) * colW + 1, w = Math.max(colW - 2, (n.l || 1) * colW - 2), y = n.rIdx * rowH + 1;
      return `<g class="mb-note" data-mb-ns="${n.s}" data-mb-nn="${n.n}"><rect x="${x}" y="${y}" width="${w}" height="${rowH - 3}" fill="${col}" stroke="var(--ink)"></rect><text x="${x + 5}" y="${y + rowH / 2 + 2.5}" fill="${ink}">${esc(midiName(n.n))}</text></g>`;
    }).join('');
    const line = notes.length > 1 ? `<polyline points="${contour.pointsStr}" class="mb-contour"></polyline>` : '';
    const rail = rows.map(r => `<button type="button" class="mb-key${r.isRoot ? ' is-root' : r.isChordTone ? ' is-ct' : r.isBlack ? ' is-blk' : ''}" style="height:${rowH}px" data-mb-aud="${r.midi}" aria-label="Hear ${esc(r.label)}">${r.isRoot ? '<span aria-hidden="true" class="mb-r">R</span>' : ''}<span>${esc(r.label)}</span></button>`).join('');
    const starts = [['arp', 'ARP', 'The chord, a note at a time'], ['step', 'STEPS', 'Up the scale by step'], ['hook', 'HOOK', 'A short phrase that repeats'], ['riff', 'RIFF', 'A rhythm on few notes'], ['chord', 'CHORD', 'The chord\'s notes, long']];
    return `<div class="mb-wrap">
      <div class="mb-toolbar">
        ${seg('Note length', [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2']], dur, 'data-mb-dur')}
        <div class="k-group"><span class="k-group-lbl">Rows</span><div class="k-group-row">${btn('SCALE ONLY', 'data-mb-scale', '1', { on: scaleOnly, press: true, tip: 'Scale only: leave out the rows that are not in the key' })}</div></div>
        ${group('Start from', btn('THE GENRE', 'data-mb-seed', '1', { tip: 'The genre\'s own ' + (role === 'bass' ? 'bass' : 'melody') }) + starts.map(([v, l, t]) => btn(l, 'data-mb-start', v, { tip: t })).join(''))}
        ${notes.length ? `<div class="mb-clear">${btn('CLEAR', 'data-mb-clear', '1', { tip: 'Take every note away' })}</div>` : ''}
        ${halves(narrow)}
      </div>
      <div class="mb-chord-strip" role="img" aria-label="The chords: ${esc(chords.map(c => c[0]).join(', '))}"><span class="mb-chord-lbl">You write bar 1. It follows the chords:</span>${chords.map((c, i) => `<span class="cw-chord${i ? '' : ' is-now'}"><b>${esc(c[0])}</b><span>${esc(c[1])}</span></span>`).join('')}</div>
      <div class="mb-grid-scroll"><div class="mb-grid-inner" style="width:${railW + gridW}px">
        <div class="mb-head-row"><div class="mb-key-corner" style="width:${railW}px"></div>${[1, 2, 3, 4].map(b => `<span class="mb-step-hdr" style="width:${colW * 4}px">${b}</span>`).join('')}</div>
        <div class="mb-body-row">
          <div class="mb-key-rail k-rove" role="toolbar" aria-label="Hear a note" style="width:${railW}px">${rail}</div>
          <svg class="mb-svg" data-mb-svg="1" tabindex="0" role="application" aria-label="${role === 'bass' ? 'Bass' : 'Melody'}, one bar of 16 steps, ${notes.length} notes. Arrows move. Enter puts a note or takes it away. Shift with left or right sets its length." viewBox="0 0 ${gridW} ${gridH}" width="${gridW}" height="${gridH}">${bg}${ghosts}${line}${blocks}<rect class="mb-cur" width="${colW - 2}" height="${rowH - 3}"></rect></svg>
        </div>
      </div></div>
      <p class="mb-hint">Press a square to put a note, drag right to make it longer, press the note to take it away. <span class="mb-key-of is-root">R</span> the chord's root <span class="mb-key-of is-ct"></span> its other notes${ghostNotes.length ? ' <span class="mb-key-of is-bass"></span> the bass' : ''}</p>
    </div>`;
  });
  if (!drawn) return;

  on(container, 'data-mb-dur', v => o.onSetDur && o.onSetDur(Number(v)));
  on(container, 'data-mb-scale', () => o.onToggleScale && o.onToggleScale());
  on(container, 'data-mb-start', v => o.onStarter && o.onStarter(v));
  on(container, 'data-mb-seed', () => o.onSeed && o.onSeed());
  on(container, 'data-mb-clear', () => o.onClear && o.onClear());
  on(container, 'data-mb-aud', v => o.onAudition && o.onAudition(Number(v)));
  wireHalves(container);

  const svg = container.querySelector('[data-mb-svg]'), mark = svg.querySelector('.mb-cur');
  const noteAt = (midi, s) => notes.find(n => n.n === midi && s >= n.s && s < n.s + (n.l || 1));
  const place = () => { mark.setAttribute('x', String(cur.s * colW + 1)); mark.setAttribute('y', String(rowMap.get(cur.midi) * rowH + 1)); };
  place();
  svg.addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const hit = noteAt(cur.midi, cur.s), i = rowMap.get(cur.midi);
    if (ev.shiftKey && hit && /^Arrow(Left|Right)$/.test(ev.key)) {
      const l = clamp((hit.l || 1) + (ev.key === 'ArrowRight' ? 1 : -1), 1, cols - hit.s);
      if (o.onSetNote && l !== hit.l) { cur.s = hit.s; o.onSetNote(hit.n, hit.s, l); }
      if (root.S88Kit) root.S88Kit.announce(l + ' steps long');
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      if (ev.repeat) return;
      if (o.onToggleNote) o.onToggleNote(cur.midi, cur.s, Math.min(dur, cols - cur.s));
      if (root.S88Kit) root.S88Kit.announce(midiName(cur.midi) + (hit ? ' taken away' : ' on step ' + (cur.s + 1)));
    } else if (/^Arrow|^Home$|^End$/.test(ev.key)) {
      if (ev.key === 'ArrowRight') cur.s = Math.min(cols - 1, cur.s + 1);
      else if (ev.key === 'ArrowLeft') cur.s = Math.max(0, cur.s - 1);
      else if (ev.key === 'Home') cur.s = 0;
      else if (ev.key === 'End') cur.s = cols - 1;
      else { cur.midi = rows[clamp(i + (ev.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1)].midi; if (o.onAudition) o.onAudition(cur.midi); }
      place();
      const box = container.querySelector('.mb-grid-scroll'), x = cur.s * colW, room = box.clientWidth - railW;
      if (x < box.scrollLeft) box.scrollLeft = x; else if (x + colW > box.scrollLeft + room) box.scrollLeft = x + colW - room;
      if (root.S88Kit) root.S88Kit.announce(midiName(cur.midi) + ', step ' + (cur.s + 1) + (noteAt(cur.midi, cur.s) ? ', a note' : ''));
    } else return;
    ev.preventDefault(); ev.stopPropagation();
  });

  let start = null, unlock = null, shadow = null;
  const cell = ev => {
    const r = svg.getBoundingClientRect();
    const s = clamp(Math.floor((ev.clientX - r.left) / Math.max(1, r.width) * cols), 0, cols - 1), ri = clamp(Math.floor((ev.clientY - r.top) / Math.max(1, r.height) * rows.length), 0, rows.length - 1);
    return { s, ri, midi: rows[ri].midi };
  };
  svg.addEventListener('pointerdown', ev => {
    if (ev.button) return;
    ev.preventDefault(); ev.stopPropagation();
    const c = cell(ev);
    cur.s = c.s; cur.midi = c.midi; place();
    svg.focus({ preventScroll: true, focusVisible: false });
    if (noteAt(c.midi, c.s)) { if (o.onToggleNote) o.onToggleNote(c.midi, c.s, dur); return; }
    start = c;
    if (root.S88DragLock) unlock = root.S88DragLock.acquire();
    try { svg.setPointerCapture(ev.pointerId); } catch (_) { /* gone already */ }
    if (o.onAudition) o.onAudition(c.midi);
    shadow = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [k, v] of Object.entries({ x: c.s * colW + 1, y: c.ri * rowH + 1, width: Math.min(dur, cols - c.s) * colW - 2, height: rowH - 3, fill: role === 'bass' ? '#FFB800' : 'var(--blue)', opacity: 0.6 })) shadow.setAttribute(k, String(v));
    svg.appendChild(shadow);
  });
  svg.addEventListener('pointermove', ev => { if (start && shadow) shadow.setAttribute('width', String(clamp(cell(ev).s - start.s + 1, 1, cols - start.s) * colW - 2)); });
  const finish = ev => {
    if (!start) return;
    const from = start, pulled = cell(ev).s - from.s;
    start = null;
    if (shadow) { shadow.remove(); shadow = null; }
    if (unlock) { unlock(); unlock = null; }
    if (ev.type === 'pointercancel') return;
    const len = pulled >= 1 ? clamp(pulled + 1, 1, cols - from.s) : clamp(dur, 1, cols - from.s);
    if (o.onSetNote) o.onSetNote(from.midi, from.s, len);
    else if (o.onToggleNote) o.onToggleNote(from.midi, from.s, len);
  };
  svg.addEventListener('pointerup', finish);
  svg.addEventListener('pointercancel', finish);
}

// ============================================================================
// 2. ONE BAR OF DRUMS
// ============================================================================
/** what every pad's name starts with says nothing: CLUB KICK, CLUB SNARE are KICK, SNARE */
function padWords(names) {
  const first = String(names[0] || '').split(' ')[0];
  const same = names.length > 1 && names.every(n => String(n).startsWith(first + ' '));
  return names.map(n => String(same ? String(n).slice(first.length + 1) : n).toUpperCase());
}
function mountDrumGrid(container, opts) {
  if (!container) return;
  const o = opts || {};
  const pads = padWords(Array.isArray(o.padNames) && o.padNames.length ? o.padNames.slice(0, 16) : ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL']);
  const notes = Array.isArray(o.notes) ? o.notes : [], lit = new Set(notes.map(n => (Number(n.n) | 0) + ':' + (Number(n.s) | 0)));
  const narrow = (container.clientWidth || 999) < 640, nameW = narrow ? 76 : 110, cellW = Math.max(28, Math.floor(((container.clientWidth || 800) - nameW - 4) / (narrow ? 8 : 16)));
  const drawn = redraw(container, { kind: 'drums', pads, notes, cellW }, () => {
    const starts = [['four', 'FOUR', 'Bass drum on every beat'], ['backbeat', 'BACKBEAT', 'Snare on 2 and 4'], ['sync', 'OFFBEAT', 'Hits between the beats'], ['break', 'BREAK', 'A broken beat'], ['minimal', 'SPARSE', 'Few hits']];
    const lane = (name, pi) => `<button type="button" class="mb-drum-pad" data-dm-aud="${pi}" aria-label="Hear ${esc(name)}" style="--lane:${PAD_COLORS[pi % 8]}">${esc(name)}</button>` + Array.from({ length: 16 }, (_, s) => {
      const hit = lit.has(pi + ':' + s);
      return `<button type="button" class="mb-drum-cell${hit ? ' is-on' : ''}${Math.floor(s / 4) % 2 ? ' is-odd' : ''}" style="--lane:${PAD_COLORS[pi % 8]}" data-dm-cell="${pi}:${s}" aria-pressed="${hit}" aria-label="${esc(name)}, step ${s + 1}"></button>`;
    }).join('');
    return `<div class="mb-wrap">
      <div class="mb-toolbar">
        ${group('Start from', btn('THE GENRE', 'data-dm-seed', '1', { tip: 'The genre\'s own drums' }) + starts.map(([v, l, t]) => btn(l, 'data-dm-start', v, { tip: t })).join(''))}
        ${notes.length ? `<div class="mb-clear">${btn('CLEAR', 'data-dm-clear', '1', { tip: 'Take every hit away' })}</div>` : ''}
        ${halves(narrow)}
      </div>
      <div class="mb-grid-scroll"><div class="mb-drums" style="grid-template-columns:${nameW}px repeat(16, minmax(${cellW}px, 1fr))">
        <div class="mb-drum-hdr"><span class="mb-drum-corner"></span>${[1, 2, 3, 4].map(b => `<span class="mb-step-hdr">${b}</span>`).join('')}</div>
        <div class="mb-drum-rows k-rove" role="toolbar" aria-label="Drum steps">${pads.map(lane).join('')}</div>
      </div></div>
    </div>`;
  });
  if (!drawn) return;
  on(container, 'data-dm-start', v => o.onStarter && o.onStarter(v));
  on(container, 'data-dm-seed', () => o.onSeed && o.onSeed());
  on(container, 'data-dm-clear', () => o.onClear && o.onClear());
  on(container, 'data-dm-aud', v => o.onAudition && o.onAudition(Number(v)));
  on(container, 'data-dm-cell', v => { const [pi, s] = v.split(':').map(Number); if (o.onToggleNote) o.onToggleNote(pi, s, 1); });
  wireHalves(container);
}

// ============================================================================
// 3. THE SONG'S SECTIONS, AND WHAT EACH PART DOES IN THEM
// ============================================================================
const ROLES = ['drums', 'bass', 'keys', 'lead'];
const ROLE_NAMES = { drums: 'Drums', bass: 'Bass', keys: 'Keys', lead: 'Melody' };
const title = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
/** a form as blocks: a section as wide as it is long, a lane lit for each part that plays */
function formSvg(sections, w = 240, h = 28) {
  const all = sections.reduce((a, s) => a + (s.bars || 4), 0) || 1, rh = h / 4;
  let x = 0;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="mb-form-svg" aria-hidden="true">` + sections.map(s => {
    const sw = (s.bars || 4) / all * w, x0 = x; x += sw;
    return ROLES.map((r, i) => (s.on && s.on[r] ? `<rect x="${(x0 + 1).toFixed(1)}" y="${i * rh + 0.5}" width="${(sw - 2).toFixed(1)}" height="${rh - 1}" fill="${ROLE_COLORS[r]}"></rect>` : '')).join('');
  }).join('') + '</svg>';
}
function mountTransformDev(container, opts) {
  if (!container) return;
  const o = opts || {};
  const arcs = Array.isArray(o.arcs) && o.arcs.length ? o.arcs : ARC_FALLBACK, arcId = o.arcId || arcs[0].id;
  const sections = Array.isArray(o.sections) ? o.sections : [], sel = clamp(Number(o.selSec) || 0, 0, Math.max(0, sections.length - 1));
  const sec = sections[sel] || { name: 'VERSE', bars: 4, on: {}, rec: {} }, recipes = o.recipes || {};
  const drawn = redraw(container, { kind: 'sections', arcId, sections, sel, preview: o.secPreview }, () => {
    const arcCards = arcs.map(a => `<button type="button" role="radio" aria-checked="${a.id === arcId}" class="mb-arc-card${a.id === arcId ? ' active' : ''}" data-td-arc="${esc(a.id)}"><b>${esc(a.name)}</b>${formSvg(a.sections || [])}<span>${esc((a.sections || []).map(x => title(x.name)).join(', '))}</span></button>`).join('');
    const strip = sections.map((s, i) => `<button type="button" role="radio" aria-checked="${i === sel}" class="mb-sec-card${i === sel ? ' active' : ''}" style="flex-grow:${s.bars || 4}" data-td-sec="${i}"><b>${esc(title(s.name))}</b><span>${s.bars || 4} bars</span>${formSvg([s], 60, 24)}</button>`).join('');
    const parts = ROLES.map(r => {
      const plays = !!(sec.on && sec.on[r]), id = (sec.rec && sec.rec[r]) || 'orig', list = Array.isArray(recipes[r]) ? recipes[r] : [{ id: 'orig', name: 'As written', desc: '' }], cur = list.find(x => x.id === id) || list[0];
      return `<div class="mb-part${plays ? '' : ' is-off'}" style="--part:${ROLE_COLORS[r]}"><div class="mb-part-row"><b>${ROLE_NAMES[r]}</b>${btn(plays ? 'PLAYS' : 'RESTS', 'data-td-tog', r, { on: plays, press: true, tip: ROLE_NAMES[r] + (plays ? ' plays' : ' rests') + ' in ' + title(sec.name) })}
        <select class="p-field" data-td-rec="${r}" aria-label="What the ${ROLE_NAMES[r].toLowerCase()} does"${plays ? '' : ' disabled'}>${list.map(x => `<option value="${esc(x.id)}"${x.id === cur.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <p>${plays ? esc(cur.desc || '') : 'Silent in this section'}</p></div>`;
    }).join('');
    return `<div class="mb-wrap">
      <h3 class="cw-h" id="mb-h-arc">Shape of the song</h3>
      <div class="mb-arc-grid k-rove" role="radiogroup" aria-labelledby="mb-h-arc">${arcCards}</div>
      <h3 class="cw-h" id="mb-h-sec">Sections</h3>
      <div class="mb-sec-strip k-rove" role="radiogroup" aria-labelledby="mb-h-sec">${strip}</div>
      <div class="cw-part-head"><h3 class="cw-h">${esc(title(sec.name))}</h3>${btn('HEAR IT', 'data-td-play', sel, { tip: 'Play from ' + title(sec.name) })}</div>
      ${renderMiniPreviewSvg(o.secPreview, { width: 720, height: 96, contour: false })}
      <div class="mb-parts">${parts}</div>
    </div>`;
  });
  if (!drawn) return;
  on(container, 'data-td-arc', v => v !== arcId && o.onSetArc && o.onSetArc(v));
  on(container, 'data-td-sec', v => Number(v) !== sel && o.onSelectSec && o.onSelectSec(Number(v)));
  on(container, 'data-td-tog', v => o.onToggleRole && o.onToggleRole(sel, v));
  on(container, 'data-td-rec', (v, b) => o.onSetRecipe && o.onSetRecipe(sel, v, b.value), 'change');
  on(container, 'data-td-play', v => o.onPlaySec && o.onPlaySec(Number(v)));
}

// ============================================================================
// 4. WHAT WAS MADE (its actions are at the window's foot)
// ============================================================================
function mountFinishSummary(container, opts) {
  if (!container) return;
  const o = opts || {}, m = o.motifs || {}, secs = Array.isArray(o.sections) ? o.sections : [];
  const say = (n, one, many) => (n ? n + ' ' + (n === 1 ? one : many) : 'Written for you, as you left it empty');
  redraw(container, { kind: 'finish', m, secs }, () => `<div class="mb-wrap">
      <h3 class="cw-h">Your song</h3>
      <div class="mb-sec-strip">${secs.map(s => `<div class="mb-sec-card" style="flex-grow:${s.bars || 4}"><b>${esc(title(s.name))}</b><span>${s.bars || 4} bars</span>${formSvg([s], 60, 24)}</div>`).join('')}</div>
      <h3 class="cw-h">Made from</h3>
      <div class="mb-summary-grid">${[['bass', 'notes'], ['lead', 'notes'], ['drums', 'hits']].map(([r, w]) => { const l = m[r] || []; return `<div class="mb-made"><b>${ROLE_NAMES[r]}</b><span>${say(l.length, w.slice(0, -1), w)}</span>${l.length ? renderMiniPreviewSvg(l, { width: 240, height: 64, role: r, isDrum: r === 'drums', contour: false }) : ''}</div>`; }).join('')}</div>
    </div>`);
}

root.S88MotifBuilder = {
  buildPitchRows,
  computeContourSegments,
  renderMiniPreviewSvg,
  renderCandidateSvg,
  chordWords,
  roman,
  padWords,
  mountMotifGrid,
  mountDrumGrid,
  mountTransformDev,
  mountFinishSummary,
};
})(typeof window !== 'undefined' ? window : globalThis);
