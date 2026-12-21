// STELLATE 88 — Browser Previews & Audition Engine (ui/sys-previews.js)
// Pure parsers, crisp 1px minimal-design visual previews for every module type
// (genres, studios, racks, labs, tutorials, courses, learn rooms, songs, micro-FX,
// video pictures, aging chains, manual chapters, and SYS->SYSTEM IDE source cards),
// plus lightweight Web Audio audition.
// Exports window.S88SysPreviews. Pure functions are 100% unit-testable in Node.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const DEGREE_SEMI = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SEMI = [0, 2, 3, 5, 7, 8, 10];
const SCALE_STEPS = {
  MAJOR: [0, 2, 4, 5, 7, 9, 11],
  ION: [0, 2, 4, 5, 7, 9, 11],
  MINOR: [0, 2, 3, 5, 7, 8, 10],
  AEO: [0, 2, 3, 5, 7, 8, 10],
  DORIAN: [0, 2, 3, 5, 7, 9, 10],
  DOR: [0, 2, 3, 5, 7, 9, 10],
  PHR: [0, 1, 3, 5, 7, 8, 10],
  LYDIAN: [0, 2, 4, 6, 7, 9, 11],
  LYD: [0, 2, 4, 6, 7, 9, 11],
  MIXOLYDIAN: [0, 2, 4, 5, 7, 9, 10],
  MIX: [0, 2, 4, 5, 7, 9, 10],
  LOC: [0, 1, 3, 5, 6, 8, 10],
  PEN: [0, 3, 5, 7, 10],
};

const DRUM_COLORS = {
  K: '#E52521', // kick: red
  B: '#E52521',
  S: '#FFB800', // snare/clap: amber
  C: '#FFB800',
  H: '#00C2FF', // closed hat: cyan
  O: '#00A859', // open hat: green
  R: '#8B5CF6', // ride/tom: violet
  T: '#8B5CF6',
};

const DRUM_LABELS = { K: 'KIK', S: 'SNR', C: 'CLP', H: 'CHH', O: 'OHH', R: 'RID', T: 'TOM', B: 'BAS' };

const FALLBACK_DRUMS = {
  house: { K: 'x...x...x...x...', C: '....x.......x...', O: '..x...x...x...x.', H: '.x.x.x.x.x.x.x.x' },
  'acid-house': { K: 'x...x...x...x...', S: '....x.......x...', H: 'x.xxx.xxx.xxx.xx', O: '..x...x...x...x.' },
  'boom-bap': { K: 'x..x....x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' },
  dub: { K: '........x.......', S: '........x.......', H: '..x...x...x...x.', C: 'x...x...x...x...' },
  dnb: { K: 'x.........x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.', O: '......x.......x.' },
  electro: { K: 'x.....x...x.....', S: '....x.......x...', H: 'x.xxx.xxx.xxx.xx' },
  techno: { K: 'x...x...x...x...', H: '..x...x...x...x.', O: '....x.......x...', C: '......x.......x.' },
  jazz: { K: 'x.......x.....x.', R: 'x..xx.x..xx.x.x.', H: '....x.......x...' },
  funk: { K: 'x..x..x...x.....', S: '....x..x....x..x', H: 'xxxxxxxxxxxxxxxx' },
  ambient: { K: 'x...............', H: '....x.......x...' },
  synthwave: { K: 'x...x...x...x...', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' },
  lofi: { K: 'x.....x.x.......', S: '....x..x....x...', H: 'x.x.x.x.x.x.x.x.' },
};

const AGING_PROFILES = {
  tape:     { color: '#E52521', curve: 'M 4 36 C 28 36, 78 36, 118 42 T 196 66', gauges: [['SPEED', 78], ['WOW', 44], ['HISS', 36], ['DRIVE', 68], ['FB', 28]] },
  film:     { color: '#FFB800', curve: 'M 4 50 C 26 42, 66 32, 120 34 T 196 60', gauges: [['SPEED', 62], ['WOW', 62], ['HISS', 48], ['DRIVE', 54], ['FB', 18]] },
  disc:     { color: '#1D5BFF', curve: 'M 4 30 C 30 34, 80 36, 130 40 T 196 58', gauges: [['SPEED', 88], ['WOW', 28], ['HISS', 56], ['DRIVE', 42], ['FB', 12]] },
  digital:  { color: '#00C2FF', curve: 'M 4 36 L 60 36 L 60 44 L 110 44 L 110 52 L 155 52 L 155 64 L 196 64', gauges: [['SPEED', 50], ['WOW', 10], ['HISS', 22], ['DRIVE', 80], ['FB', 20]] },
  machines: { color: '#00A859', curve: 'M 4 44 C 36 30, 82 32, 124 38 T 196 52', gauges: [['SPEED', 72], ['WOW', 18], ['HISS', 24], ['DRIVE', 74], ['FB', 34]] },
  motion:   { color: '#8B5CF6', curve: 'M 4 38 Q 40 26, 76 38 T 148 40 T 196 46', gauges: [['SPEED', 58], ['WOW', 82], ['HISS', 20], ['DRIVE', 36], ['FB', 46]] },
  room:     { color: '#F07C00', curve: 'M 4 34 C 46 32, 110 38, 196 54', gauges: [['SPEED', 40], ['WOW', 14], ['HISS', 30], ['DRIVE', 24], ['FB', 68]] },
};

const _cache = {
  genres: null,
  genresPromise: null,
  text: Object.create(null),
  json: Object.create(null),
  tut: Object.create(null),
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function nibToHex(n) {
  const v = clamp(Math.round(Number(n) || 0), 0, 15) * 17;
  return v.toString(16).padStart(2, '0');
}

function palette4ToHex(r, g, b) {
  return '#' + nibToHex(r) + nibToHex(g) + nibToHex(b);
}

function keyName(k) {
  if (typeof k === 'string' && /[A-G]/i.test(k)) return k.toUpperCase();
  const n = Number(k);
  if (Number.isFinite(n)) return NOTE_NAMES[((Math.round(n) % 12) + 12) % 12];
  return 'C';
}

function renderMiniKnob(label, value, min, max, skin, unit) {
  const valNum = Number.isFinite(Number(value)) ? Number(value) : min;
  const valTxt = (unit ? String(Math.round(valNum * 10) / 10) + unit : String(Math.round(valNum * 10) / 10));
  if (root.S88HwControls && root.S88HwControls.renderKnobHtml) {
    return root.S88HwControls.renderKnobHtml({
      skin: skin || 'master',
      size: 'sm',
      min,
      max,
      step: Math.max(0.01, (max - min) / 100),
      value: valNum,
      def: valNum,
      label: String(label || '').toUpperCase().slice(0, 8),
      valueText: valTxt.slice(0, 7),
    });
  }
  const u = clamp((valNum - min) / Math.max(0.0001, max - min), 0, 1);
  const deg = (-135 + u * 270).toFixed(1);
  return `<div class="sys-prev-knob-fb" title="${esc(label)}: ${esc(valTxt)}">
    <span class="sys-prev-knob-lbl">${esc(String(label || '').toUpperCase().slice(0, 8))}</span>
    <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="var(--rec)" stroke="var(--ink)" stroke-width="1.2"/>
      <g transform="rotate(${deg} 18 18)"><line x1="18" y1="16" x2="18" y2="6" stroke="#E52521" stroke-width="2"/></g>
    </svg>
    <span class="sys-prev-knob-val">${esc(valTxt.slice(0, 7))}</span>
  </div>`;
}

const SKIN_FACEPLATE_BG = {
  master: '#E6E0D0',
  dfam: '#1A1C20',
  subh: '#0F213D',
  m32: '#25211D',
  acid303: '#C8CED6',
  tr808: '#1E1F23',
};

function skinForStudio(id) {
  const s = String(id || '').toLowerCase();
  if (/acid|303/.test(s)) return 'acid303';
  if (/808|drum|break/.test(s)) return 'tr808';
  if (/west|buchla|sub|poly/.test(s)) return 'subh';
  if (/east|moog|ladder|mono/.test(s)) return 'm32';
  if (/dfam|perc|industrial|tool-/.test(s)) return 'dfam';
  return 'master';
}

// ============================================================================
// PURE TESTABLE PARSERS
// ============================================================================
function parseHeaderTags(text) {
  const out = { title: '', icon: '', about: '', gallery: '' };
  const lines = String(text || '').split(/\r?\n/).slice(0, 18);
  for (const ln of lines) {
    const m = ln.match(/^\s*#\s*@(title|icon|about|gallery)\s+(.+?)\s*$/i);
    if (m) out[m[1].toLowerCase()] = m[2];
  }
  return out;
}

function parseStudioSpl(text) {
  const src = String(text || '');
  const hdr = parseHeaderTags(src);
  const surfaceM = src.match(/\bsurface\s*:\s*"([^"]+)"/);
  const tempoM = src.match(/\btempo\s*:\s*(\d+)/);
  const stepsM = src.match(/\bsteps\s*:\s*(true|false)/);
  const titleM = src.match(/\btitle\s*:\s*"([^"]+)"/);
  const keysM = src.match(/\bkeys\s*:\s*\[([^\]]+)\]/);
  const keys = keysM
    ? keysM[1].split(',').map(x => Number(x.trim())).filter(n => Number.isFinite(n))
    : [];

  const knobs = [];
  const knobRe = /knobrange\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  let km;
  while ((km = knobRe.exec(src)) && knobs.length < 8) {
    knobs.push({
      mod: km[1],
      param: km[2],
      label: km[3],
      lo: Number(km[4]),
      hi: Number(km[5]),
    });
  }

  const cables = [];
  const cableRe = /cable\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g;
  let cm;
  while ((cm = cableRe.exec(src)) && cables.length < 12) {
    cables.push([cm[1], cm[2]]);
  }

  const lessons = [];
  const stepRe = /step\(\s*"([^"]+)"/g;
  let sm;
  while ((sm = stepRe.exec(src)) && lessons.length < 12) {
    lessons.push({ title: sm[1] });
  }

  return {
    title: hdr.title || (titleM ? titleM[1] : ''),
    icon: hdr.icon,
    about: hdr.about,
    surface: surfaceM ? surfaceM[1] : 'studio',
    tempo: tempoM ? Number(tempoM[1]) : 0,
    steps: stepsM ? stepsM[1] === 'true' : false,
    keys,
    knobs,
    cables,
    lessons,
  };
}

function parsePictureSpl(text) {
  const src = String(text || '');
  const hdr = parseHeaderTags(src);
  const barsM = src.match(/\bbars\s*=\s*(\d+)/);
  const bgM = src.match(/motion\.bg\s+value\s*=\s*(\d+)/);
  const capM = src.match(/caption\(\s*"([^"]+)"/);

  const sliders = [];
  const slRe = /slider\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  let slm;
  while ((slm = slRe.exec(src)) && sliders.length < 8) {
    sliders.push({ id: slm[1], label: slm[2], lo: Number(slm[3]), hi: Number(slm[4]), def: Number(slm[5]) });
  }

  const palette = [];
  const palBlock = src.match(/palette\s*=\s*\[([\s\S]*?)\]\s*(?:\n\s*[a-z_]|$)/i);
  const palSrc = palBlock ? palBlock[1] : src;
  const palRe = /\[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]/g;
  let pm;
  while ((pm = palRe.exec(palSrc)) && palette.length < 16) {
    const r = Number(pm[2]), g = Number(pm[3]), b = Number(pm[4]);
    palette.push({ idx: Number(pm[1]), r, g, b, hex: palette4ToHex(r, g, b) });
  }

  const shapes = [];
  const shapeRe = /\b(box|disc|ring|line|paper)\s*\(\s*([^)]+)\)/g;
  let shm;
  while ((shm = shapeRe.exec(src)) && shapes.length < 24) {
    const kind = shm[1];
    const nums = shm[2].split(',').map(s => Number(s.trim())).filter(n => Number.isFinite(n));
    shapes.push({ kind, nums });
  }

  return {
    title: hdr.title,
    gallery: hdr.gallery,
    icon: hdr.icon,
    about: hdr.about,
    bars: barsM ? Number(barsM[1]) : 2,
    bg: bgM ? Number(bgM[1]) : 1,
    caption: capM ? capM[1] : '',
    sliders,
    palette,
    shapes,
  };
}

function parseCourseSpl(text) {
  const src = String(text || '');
  const titleM = src.match(/course\(\s*"([^"]+)"\s*\)/);
  const bpmM = src.match(/song\.bpm\s+value\s*=\s*(\d+)/);
  const scaleM = src.match(/song\.scale\s+value\s*=\s*"([^"]+)"/);
  const phases = [];
  let cur = null;
  for (const ln of src.split(/\r?\n/)) {
    const ph = ln.match(/^\s*phase\(\s*"([^"]+)"\s*\)/);
    if (ph) {
      cur = { title: ph[1], focus: '', task: '', check: '', cards: 0 };
      phases.push(cur);
      continue;
    }
    if (!cur) continue;
    const foc = ln.match(/^\s*#\s*@focus\s+(.+)$/);
    if (foc) cur.focus = foc[1].trim();
    else if (/^\s*card\(/.test(ln)) cur.cards++;
    else {
      const tsk = ln.match(/^\s*task\(\s*"([^"]+)"/);
      if (tsk && !cur.task) cur.task = tsk[1];
      const chk = ln.match(/^\s*check\(\s*"([^"]+)"/);
      if (chk && !cur.check) cur.check = chk[1];
    }
  }
  return {
    title: titleM ? titleM[1] : '',
    bpm: bpmM ? Number(bpmM[1]) : 0,
    scale: scaleM ? scaleM[1] : '',
    phases,
  };
}

function parseGenreRecord(raw) {
  const g = raw || {};
  const idSlug = String(g.id || g.name || 'genre').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const drums = (g.drums && typeof g.drums === 'object' && Object.keys(g.drums).length)
    ? g.drums
    : (FALLBACK_DRUMS[idSlug] || FALLBACK_DRUMS.house);
  const meterStr = String(g.meter || '44');
  const meter = meterStr.length === 2 ? (meterStr[0] + '/' + meterStr[1]) : meterStr;
  const mode = String(g.mode || g.scale || 'MINOR').toUpperCase();
  const key = keyName(g.key != null ? g.key : 0);
  const family = String(g.family || 'STYLE').toUpperCase();
  const tradition = String(g.tradition || '').toUpperCase();
  const sounds = Array.isArray(g.sounds) ? g.sounds : [];
  const who = Array.isArray(g.who) ? g.who : [];
  const cycles = Array.isArray(g.cycles) ? g.cycles : [];
  const cycleNames = Array.isArray(g.cycleNames) ? g.cycleNames : [];
  const themes = Array.isArray(g.themes) ? g.themes : [];
  const kin = Array.isArray(g.kin) ? g.kin : [];
  const year = g.year ? String(g.year) : '';
  const place = g.place ? String(g.place) : '';
  const about = g.about || [
    year || place ? [place, year].filter(Boolean).join(', ') : '',
    tradition && tradition !== family ? tradition : family,
    who.length ? who.join(' · ') : '',
  ].filter(Boolean).join(' — ');
  return {
    id: g.id || idSlug,
    name: String(g.name || 'GENRE').toUpperCase(),
    family,
    tradition,
    bpm: Number(g.bpm || 120),
    swing: Number(g.swing || 0),
    key,
    meter,
    mode,
    plan: String(g.plan || '').toUpperCase(),
    secbars: Number(g.secbars || 0),
    year,
    place,
    drums,
    cycles,
    cycleNames,
    themes,
    sounds,
    who,
    kin,
    about,
  };
}

// ============================================================================
// PREVIEW BUILDERS (Pure HTML strings — 1px flat minimal-design)
// ============================================================================
function chipHtml(label, val, tone) {
  return `<span class="sys-prev-chip${tone ? ' ' + tone : ''}">${label ? `<span class="sys-prev-chip-k">${esc(label)}</span>` : ''}<span class="sys-prev-chip-v">${esc(val)}</span></span>`;
}

function renderThemeContourSvg(themes) {
  const list = Array.isArray(themes) ? themes.filter(Boolean) : [];
  if (!list.length) return '';
  const theme = String(list[0]);
  const tokens = theme.match(/[1-8][-+]*|\./g) || [];
  if (!tokens.length) return '';
  const w = 260, h = 44, pad = 6;
  const n = Math.max(8, tokens.length);
  const dx = (w - pad * 2) / n;
  const bars = [];
  const pts = [];
  tokens.forEach((tk, i) => {
    if (tk === '.') return;
    const deg = clamp(Number(tk[0]) || 1, 1, 8);
    const x = pad + i * dx;
    const y = h - pad - ((deg - 1) / 7) * (h - pad * 2 - 4) - 2;
    const col = deg === 1 ? '#E52521' : (deg === 5 ? '#1D5BFF' : '#00A859');
    bars.push(`<rect x="${x.toFixed(1)}" y="${(y - 3).toFixed(1)}" width="${Math.max(4, dx - 2).toFixed(1)}" height="6" fill="${col}"/>`);
    pts.push(`${(x + Math.max(4, dx - 2) / 2).toFixed(1)},${y.toFixed(1)}`);
  });
  return `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">MELODIC CONTOUR · ${esc(theme)}</div>
      <svg class="sys-prev-svg" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" aria-hidden="true">
        <text x="2" y="${h - pad + 2}" font-size="7" font-family="monospace" fill="var(--ink)" opacity="0.55">1</text>
        <text x="2" y="${Math.round(h / 2) + 2}" font-size="7" font-family="monospace" fill="var(--ink)" opacity="0.55">5</text>
        <text x="2" y="${pad + 5}" font-size="7" font-family="monospace" fill="var(--ink)" opacity="0.55">8</text>
        <line x1="${pad + 6}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--ink)" stroke-width="1" opacity="0.25"/>
        <line x1="${pad + 6}" y1="${Math.round(h / 2)}" x2="${w - pad}" y2="${Math.round(h / 2)}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2,3" opacity="0.2"/>
        ${pts.length > 1 ? `<polyline points="${pts.join(' ')}" fill="none" stroke="var(--ink)" stroke-width="1.2" opacity="0.6"/>` : ''}
        ${bars.join('')}
      </svg>
    </div>`;
}

function renderDrumGridHtml(drums) {
  const keys = Object.keys(drums || {});
  if (!keys.length) return '';
  const ordered = ['K', 'B', 'S', 'C', 'H', 'O', 'R', 'T'].filter(k => drums[k]).concat(keys.filter(k => !'KBSCHORT'.includes(k)));
  const rows = ordered.slice(0, 6).map(k => {
    const pat = String(drums[k] || '').slice(0, 16).padEnd(16, '.');
    const col = DRUM_COLORS[k] || '#1D5BFF';
    const cells = pat.split('').map((ch, i) => {
      const on = ch !== '.' && ch !== ' ' && ch !== '-';
      const beat = i % 4 === 0 ? ' beat' : '';
      return `<span class="sys-prev-step${beat}${on ? ' on' : ''}"${on ? ` style="background:${col};border-color:${col}"` : ''}></span>`;
    }).join('');
    return `<div class="sys-prev-drow"><span class="sys-prev-dkey">${esc(DRUM_LABELS[k] || k)}</span><div class="sys-prev-dsteps">${cells}</div></div>`;
  }).join('');
  return `<div class="sys-prev-sub"><div class="sys-prev-lbl">16-STEP GROOVE MATRIX</div><div class="sys-prev-dgrid">${rows}</div></div>`;
}

function romanDegree(deg, isMinor) {
  const romansMaj = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  const romansMin = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
  const arr = isMinor ? romansMin : romansMaj;
  const idx = ((Math.round(Number(deg) || 0) % 7) + 7) % 7;
  return arr[idx];
}

function renderGenrePreviewHtml(rawGenre, isPlaying) {
  const g = parseGenreRecord(rawGenre);
  const isMinor = /MIN|AEO|DOR|PHR/.test(g.mode);
  const chips = [
    chipHtml('BPM', g.bpm, 't-red'),
    g.swing ? chipHtml('SWG', g.swing + '%', 't-amber') : '',
    chipHtml('KEY', g.key + ' ' + g.mode, 't-blue'),
    chipHtml('MTR', g.meter),
    g.year ? chipHtml('YR', g.year) : '',
    g.place ? chipHtml('', g.place) : '',
  ].filter(Boolean).join('');

  const cyclesHtml = g.cycles.length ? `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">CHORD CYCLES</div>
      <div class="sys-prev-chips">${g.cycles.slice(0, 3).map((cyc, i) => {
        const nm = g.cycleNames[i] ? (g.cycleNames[i] + ': ') : '';
        const txt = Array.isArray(cyc) ? cyc.map(d => romanDegree(d, isMinor)).join('–') : String(cyc);
        return chipHtml(nm.trim(), txt);
      }).join('')}</div>
    </div>` : '';

  const soundsHtml = g.sounds.length ? `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">ENSEMBLE PALETTE</div>
      <div class="sys-prev-chips">${g.sounds.slice(0, 6).map(s => {
        const parts = String(s).split(':');
        return chipHtml(parts.length > 1 ? parts[0] : '', parts.length > 1 ? parts[1] : s);
      }).join('')}</div>
    </div>` : '';

  const kinHtml = g.kin.length ? `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">RELATED KIN</div>
      <div class="sys-prev-chips">${g.kin.slice(0, 10).map(k =>
        `<button type="button" class="sys-prev-kin" data-sys-prev-kin="${esc(k)}">${esc(k)}</button>`
      ).join('')}</div>
    </div>` : '';

  return `
    <div class="sys-prev-box" data-prev-kind="genre">
      <div class="sys-prev-hdr">
        <span class="sys-prev-title">GENRE PREVIEW · ${esc(g.family)}</span>
        <button type="button" class="p-btn ${isPlaying ? 't-red' : 't-green'}" data-sys-prev-audio="genre">${isPlaying ? '■ STOP' : '▶ AUDITION GROOVE'}</button>
      </div>
      <div class="sys-prev-chips">${chips}</div>
      ${renderDrumGridHtml(g.drums)}
      ${renderThemeContourSvg(g.themes)}
      ${cyclesHtml}
      ${soundsHtml}
      ${kinHtml}
    </div>`;
}

function renderPatchSvg(cables) {
  const list = Array.isArray(cables) ? cables.slice(0, 5) : [];
  if (!list.length) {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 56" width="100%" height="56" aria-hidden="true">
      <rect x="8" y="14" width="56" height="28" fill="none" stroke="var(--ink)" stroke-width="1"/>
      <text x="36" y="32" text-anchor="middle" font-size="9" font-family="monospace" fill="var(--ink)">OSC</text>
      <line x1="64" y1="28" x2="108" y2="28" stroke="#E52521" stroke-width="1.5"/>
      <rect x="108" y="14" width="60" height="28" fill="none" stroke="var(--ink)" stroke-width="1"/>
      <text x="138" y="32" text-anchor="middle" font-size="9" font-family="monospace" fill="var(--ink)">FILTER</text>
      <line x1="168" y1="28" x2="212" y2="28" stroke="#1D5BFF" stroke-width="1.5"/>
      <rect x="212" y="14" width="56" height="28" fill="none" stroke="var(--ink)" stroke-width="1"/>
      <text x="240" y="32" text-anchor="middle" font-size="9" font-family="monospace" fill="var(--ink)">OUT</text>
    </svg>`;
  }
  const colors = ['#E52521', '#1D5BFF', '#00A859', '#FFB800', '#8B5CF6'];
  const h = 18 + list.length * 16;
  const rows = list.map((pair, i) => {
    const y = 14 + i * 16;
    const col = colors[i % colors.length];
    return `
      <circle cx="96" cy="${y}" r="3" fill="${col}"/>
      <text x="88" y="${y + 3}" text-anchor="end" font-size="8.5" font-family="monospace" fill="var(--ink)">${esc(String(pair[0]).slice(0, 14))}</text>
      <line x1="99" y1="${y}" x2="181" y2="${y}" stroke="${col}" stroke-width="1.5"/>
      <circle cx="184" cy="${y}" r="3" fill="${col}"/>
      <text x="192" y="${y + 3}" text-anchor="start" font-size="8.5" font-family="monospace" fill="var(--ink)">${esc(String(pair[1]).slice(0, 14))}</text>`;
  }).join('');
  return `<svg class="sys-prev-svg" viewBox="0 0 280 ${h}" width="100%" height="${h}" aria-hidden="true">${rows}</svg>`;
}

function renderStudioPreviewHtml(item, parsed) {
  const p = parsed || parseStudioSpl('');
  const skin = skinForStudio(item && item.id);
  const chips = [
    chipHtml('SRF', String(p.surface || 'STUDIO').toUpperCase(), 't-blue'),
    p.tempo ? chipHtml('BPM', p.tempo, 't-red') : '',
    p.steps ? chipHtml('SEQ', 'STEPS', 't-green') : '',
    p.keys && p.keys.length ? chipHtml('KEYS', p.keys.length) : '',
    p.lessons && p.lessons.length ? chipHtml('STEPS', p.lessons.length, 't-amber') : '',
  ].filter(Boolean).join('');

  const knobsHtml = (p.knobs && p.knobs.length) ? `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">FRONT-PANEL CONTROLS</div>
      <div class="sys-prev-knobs hw-skin-${skin}" style="background:${SKIN_FACEPLATE_BG[skin] || 'var(--bg)'}">${p.knobs.slice(0, 6).map(k => {
        const mid = (k.lo + k.hi) * 0.45;
        return renderMiniKnob(k.label, mid, k.lo, k.hi, skin, '');
      }).join('')}</div>
    </div>` : '';

  const lessonsHtml = (p.lessons && p.lessons.length) ? `
    <div class="sys-prev-sub">
      <div class="sys-prev-lbl">GUIDED PATCH OUTLINE</div>
      <ol class="sys-prev-olist">${p.lessons.slice(0, 6).map(ls => `<li>${esc(ls.title)}</li>`).join('')}</ol>
    </div>` : '';

  return `
    <div class="sys-prev-box" data-prev-kind="studio">
      <div class="sys-prev-hdr"><span class="sys-prev-title">STUDIO SCHEMATIC</span></div>
      <div class="sys-prev-chips">${chips}</div>
      ${knobsHtml}
      <div class="sys-prev-sub">
        <div class="sys-prev-lbl">SIGNAL &amp; PATCH PATH</div>
        ${renderPatchSvg(p.cables)}
      </div>
      ${lessonsHtml}
    </div>`;
}

function renderLabSvg(id) {
  const s = String(id || '').toLowerCase();
  if (s === 'drone') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <path d="M 8 38 Q 43 10, 78 38 T 148 38 T 218 38 T 272 38" fill="none" stroke="#E52521" stroke-width="1.5"/>
      <path d="M 8 38 Q 36 62, 64 38 T 120 38 T 176 38 T 232 38 T 272 38" fill="none" stroke="#1D5BFF" stroke-width="1.2"/>
      <path d="M 8 38 Q 52 18, 96 38 T 184 38 T 272 38" fill="none" stroke="#FFB800" stroke-width="1.2"/>
      <circle cx="96" cy="38" r="4" fill="#E52521"/><circle cx="184" cy="38" r="4" fill="#1D5BFF"/>
    </svg>`;
  }
  if (s === 'visuals' || s === 'plasma' || s === 'tunnel' || s === 'kaleido') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <polygon points="140,8 202,68 78,68" fill="none" stroke="#00C2FF" stroke-width="1.5"/>
      <polygon points="140,18 184,60 96,60" fill="none" stroke="#E52521" stroke-width="1.2"/>
      <circle cx="140" cy="46" r="10" fill="#FFB800"/>
      <line x1="20" y1="38" x2="260" y2="38" stroke="var(--ink)" stroke-width="1" opacity="0.2"/>
    </svg>`;
  }
  if (s === 'solar' || s === 'orbit' || s === 'gravity') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <ellipse cx="140" cy="38" rx="108" ry="26" fill="none" stroke="var(--ink)" stroke-width="1" opacity="0.4"/>
      <ellipse cx="140" cy="38" rx="68" ry="18" fill="none" stroke="#1D5BFF" stroke-width="1"/>
      <circle cx="140" cy="38" r="9" fill="#FFB800" stroke="var(--ink)" stroke-width="1"/>
      <circle cx="72" cy="38" r="4" fill="#E52521"/><circle cx="242" cy="32" r="5" fill="#00C2FF"/>
      <circle cx="188" cy="52" r="3.5" fill="#00A859"/>
    </svg>`;
  }
  if (s === 'life' || s === 'garden') {
    const cells = [];
    const on = new Set(['2,1','3,2','1,3','2,3','3,3','7,2','8,2','9,2','12,1','12,2','12,3','14,2','15,3','16,1']);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 20; c++) {
      const k = c + ',' + r;
      const fill = on.has(k) ? ((c + r) % 2 ? '#00A859' : '#FFB800') : 'none';
      cells.push(`<rect x="${18 + c * 12}" y="${8 + r * 12}" width="10" height="10" fill="${fill}" stroke="var(--ink)" stroke-width="0.7" opacity="${on.has(k) ? '1' : '0.25'}"/>`);
    }
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">${cells.join('')}</svg>`;
  }
  if (s === 'subway') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <polyline points="20,58 90,58 128,22 258,22" fill="none" stroke="#E52521" stroke-width="3"/>
      <polyline points="20,24 100,24 140,54 258,54" fill="none" stroke="#1D5BFF" stroke-width="3"/>
      <polyline points="60,12 140,38 220,64" fill="none" stroke="#00A859" stroke-width="2.5"/>
      <circle cx="90" cy="58" r="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5"/>
      <circle cx="140" cy="38" r="5" fill="#FFB800" stroke="var(--ink)" stroke-width="1.5"/>
      <circle cx="212" cy="22" r="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5"/>
    </svg>`;
  }
  if (s === 'eurorack' || s === 'racks' || s === 'cab55') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <rect x="10" y="8" width="260" height="60" fill="none" stroke="var(--ink)" stroke-width="1.2"/>
      <rect x="18" y="14" width="56" height="48" fill="#1A1C20"/><rect x="80" y="14" width="56" height="48" fill="#0F213D"/>
      <rect x="142" y="14" width="56" height="48" fill="#25211D"/><rect x="204" y="14" width="58" height="48" fill="#E6E0D0" stroke="var(--ink)" stroke-width="1"/>
      <circle cx="32" cy="28" r="6" fill="none" stroke="#E52521" stroke-width="1.5"/><circle cx="58" cy="28" r="6" fill="none" stroke="#FFB800" stroke-width="1.5"/>
      <circle cx="96" cy="28" r="6" fill="none" stroke="#00C2FF" stroke-width="1.5"/><circle cx="122" cy="28" r="6" fill="none" stroke="#FFB800" stroke-width="1.5"/>
      <path d="M 34 50 C 58 68, 128 68, 160 48" fill="none" stroke="#E52521" stroke-width="1.5"/>
      <path d="M 102 48 C 138 66, 198 66, 224 46" fill="none" stroke="#00C2FF" stroke-width="1.5"/>
    </svg>`;
  }
  if (s === 'components') {
    return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
      <rect x="12" y="10" width="58" height="24" fill="#FFB800" stroke="var(--ink)" stroke-width="1"/>
      <rect x="78" y="10" width="58" height="24" fill="#1D5BFF" stroke="var(--ink)" stroke-width="1"/>
      <rect x="144" y="10" width="58" height="24" fill="#00A859" stroke="var(--ink)" stroke-width="1"/>
      <rect x="210" y="10" width="58" height="24" fill="#E52521" stroke="var(--ink)" stroke-width="1"/>
      <circle cx="42" cy="54" r="12" fill="none" stroke="var(--ink)" stroke-width="1.5"/><line x1="42" y1="54" x2="50" y2="46" stroke="#E52521" stroke-width="2"/>
      <rect x="82" y="44" width="186" height="20" fill="none" stroke="var(--ink)" stroke-width="1"/>
      <polyline points="90,60 112,48 134,56 156,48 178,58 200,48 222,56 260,50" fill="none" stroke="#1D5BFF" stroke-width="1.5"/>
    </svg>`;
  }
  // Default Bauhaus harmonic geometry for bandstand & extra labs
  return `<svg class="sys-prev-svg" viewBox="0 0 280 76" width="100%" height="76" aria-hidden="true">
    <rect x="14" y="14" width="44" height="48" fill="none" stroke="var(--ink)" stroke-width="1.2"/>
    <circle cx="36" cy="38" r="12" fill="#FFB800"/>
    <line x1="76" y1="58" x2="262" y2="58" stroke="var(--ink)" stroke-width="1"/>
    <rect x="86" y="26" width="18" height="32" fill="#E52521"/>
    <rect x="118" y="18" width="18" height="40" fill="#1D5BFF"/>
    <rect x="150" y="34" width="18" height="24" fill="#00A859"/>
    <rect x="182" y="22" width="18" height="36" fill="#8B5CF6"/>
    <rect x="214" y="30" width="18" height="28" fill="#00C2FF"/>
  </svg>`;
}

function renderLabPreviewHtml(item) {
  const id = item ? item.id : 'lab';
  const tags = [chipHtml('TYPE', (item && item.badge) || 'LAB', 't-amber')];
  if (id === 'eurorack') {
    tags.push(chipHtml('MODS', '6 RACKS', 't-red'), chipHtml('PATCH', 'VIRTUAL BAY', 't-cyan'));
  } else if (id === 'components') {
    tags.push(chipHtml('UI', '7 PRIMS', 't-blue'), chipHtml('ICONS', '32', 't-green'));
  } else {
    tags.push(chipHtml('MODE', 'LIVE INTERACTIVE', 't-green'));
  }
  return `
    <div class="sys-prev-box" data-prev-kind="lab">
      <div class="sys-prev-hdr"><span class="sys-prev-title">INTERACTIVE LAB PREVIEW</span></div>
      <div class="sys-prev-chips">${tags.join('')}</div>
      ${renderLabSvg(id)}
    </div>`;
}

function renderTutorialPreviewHtml(item, tutData, activeStep) {
  const steps = (tutData && Array.isArray(tutData.steps)) ? tutData.steps : [];
  const idx = clamp(Number(activeStep || 0), 0, Math.max(0, steps.length - 1));
  if (!steps.length) {
    return `
      <div class="sys-prev-box" data-prev-kind="tutorial">
        <div class="sys-prev-hdr"><span class="sys-prev-title">TUTORIAL PREVIEW</span></div>
        <div class="sys-prev-note">Step-by-step interactive song walkthrough. Click <strong>▶ OPEN / RUN</strong> to start.</div>
      </div>`;
  }
  const cur = steps[idx];
  const pills = steps.map((s, i) =>
    `<button type="button" class="sys-prev-step-pill${i === idx ? ' active' : ''}" data-sys-prev-tut-step="${i}">${i + 1}</button>`
  ).join('');
  return `
    <div class="sys-prev-box" data-prev-kind="tutorial">
      <div class="sys-prev-hdr">
        <span class="sys-prev-title">WALKTHROUGH · ${steps.length} STEPS</span>
      </div>
      <div class="sys-prev-step-pills">${pills}</div>
      <div class="sys-prev-tut-card">
        <div class="sys-prev-lbl">${(() => {
          const rawT = String(cur.title || '').trim();
          const isGeneric = !rawT || /^step\s*\d+$/i.test(rawT);
          return isGeneric ? ('STEP ' + (idx + 1) + ' OF ' + steps.length) : ('STEP ' + (idx + 1) + ': ' + esc(rawT));
        })()}</div>
        <div class="sys-prev-prose">${esc(cur.say || cur.text || cur.body || '')}</div>
        ${cur.code ? `<pre class="sys-prev-code">${esc(String(cur.code).split('\n').slice(0, 6).join('\n'))}</pre>` : ''}
      </div>
    </div>`;
}

function renderCoursePreviewHtml(item, parsed) {
  const p = parsed || parseCourseSpl('');
  const chips = [
    p.phases.length ? chipHtml('PHASES', p.phases.length, 't-blue') : '',
    p.bpm ? chipHtml('BPM', p.bpm, 't-red') : '',
    p.scale ? chipHtml('SCALE', p.scale, 't-green') : '',
  ].filter(Boolean).join('');
  const listHtml = p.phases.length ? `
    <ol class="sys-prev-olist">
      ${p.phases.slice(0, 8).map(ph => `<li><strong>${esc(ph.title)}</strong>${ph.focus ? ` <span class="sys-prev-dim">— ${esc(ph.focus)}</span>` : ''}</li>`).join('')}
    </ol>` : '<div class="sys-prev-note">Guided SPL course with live checks and model answers.</div>';
  const first = p.phases[0];
  return `
    <div class="sys-prev-box" data-prev-kind="course">
      <div class="sys-prev-hdr"><span class="sys-prev-title">COURSE SYLLABUS</span></div>
      ${chips ? `<div class="sys-prev-chips">${chips}</div>` : ''}
      ${listHtml}
      ${first && first.task ? `<div class="sys-prev-sub"><div class="sys-prev-lbl">FIRST TASK</div><div class="sys-prev-prose">${esc(first.task)}</div></div>` : ''}
    </div>`;
}

function renderLearnRoomPreviewHtml(item) {
  const kind = item ? (item.kind === 'learn_studio' ? item.id : item.kind) : '';
  if (kind === 'fux') {
    return `
      <div class="sys-prev-box" data-prev-kind="learn_room">
        <div class="sys-prev-hdr"><span class="sys-prev-title">SPECIES COUNTERPOINT</span></div>
        <div class="sys-prev-chips">${chipHtml('SPECIES', '1–4', 't-amber')}${chipHtml('VOICES', 'CF + LINE', 't-blue')}</div>
        <svg class="sys-prev-svg" viewBox="0 0 280 72" width="100%" height="72" aria-hidden="true">
          ${[16,24,32,40,48].map(y => `<line x1="10" y1="${y}" x2="270" y2="${y}" stroke="var(--ink)" stroke-width="0.8" opacity="0.35"/>`).join('')}
          ${[48,40,32,40,24,32,40,48].map((y,i) => `<rect x="${20 + i*30}" y="${y - 3}" width="22" height="6" fill="none" stroke="var(--ink)" stroke-width="1.3"/>`).join('')}
          ${[24,20,16,20,12,16,20,16].map((y,i) => `<rect x="${20 + i*30}" y="${y - 3}" width="22" height="6" fill="#1D5BFF"/>`).join('')}
        </svg>
      </div>`;
  }
  if (kind === 'cof') {
    const cx = 140, cy = 44, r = 34;
    const keys = ['C','G','D','A','E','B','F#','Db','Ab','Eb','Bb','F'];
    const dots = keys.map((k, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const tx = cx + Math.cos(a) * (r + 11), ty = cy + Math.sin(a) * (r + 11) + 3;
      const col = i === 0 ? '#E52521' : (i === 1 || i === 11 ? '#1D5BFF' : 'var(--ink)');
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${col}"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="8" font-family="monospace" fill="var(--ink)">${k}</text>`;
    }).join('');
    return `
      <div class="sys-prev-box" data-prev-kind="learn_room">
        <div class="sys-prev-hdr"><span class="sys-prev-title">CIRCLE OF FIFTHS &amp; TONNETZ</span></div>
        <svg class="sys-prev-svg" viewBox="0 0 280 90" width="100%" height="90" aria-hidden="true">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink)" stroke-width="1" opacity="0.45"/>
          <polygon points="${cx},${cy-r} ${cx+r*0.5},${cy-r*0.866} ${cx-r*0.5},${cy-r*0.866}" fill="#FFB800" fill-opacity="0.28" stroke="#FFB800" stroke-width="1.2"/>
          ${dots}
        </svg>
      </div>`;
  }
  if (kind === 'ear') {
    return `
      <div class="sys-prev-box" data-prev-kind="learn_room">
        <div class="sys-prev-hdr">
          <span class="sys-prev-title">EAR TRAINING INTERVALS</span>
          <button type="button" class="p-btn t-cyan" data-sys-prev-audio="interval">▶ PLAY INTERVAL</button>
        </div>
        <div class="sys-prev-chips">${['m2','M2','m3','M3','P4','TT','P5','P8'].map(iv => chipHtml('', iv)).join('')}</div>
      </div>`;
  }
  if (kind === 'chords') {
    return `
      <div class="sys-prev-box" data-prev-kind="learn_room">
        <div class="sys-prev-hdr">
          <span class="sys-prev-title">DIATONIC PROGRESSION</span>
          <button type="button" class="p-btn t-green" data-sys-prev-audio="chords">▶ AUDITION CHORDS</button>
        </div>
        <div class="sys-prev-chord-row">
          ${[['I','C maj','#E52521'],['vi','A min','#1D5BFF'],['IV','F maj','#00A859'],['V','G maj','#FFB800']].map(([r,n,c]) =>
            `<div class="sys-prev-chord" style="border-top:3px solid ${c}"><strong>${r}</strong><span>${n}</span></div>`
          ).join('')}
        </div>
      </div>`;
  }
  // form
  return `
    <div class="sys-prev-box" data-prev-kind="learn_room">
      <div class="sys-prev-hdr"><span class="sys-prev-title">SONG FORM &amp; ENERGY ARC</span></div>
      <div class="sys-prev-form-row">
        ${[['INTRO',1,'#00C2FF'],['VERSE',2,'#1D5BFF'],['CHORUS',2,'#E52521'],['BRIDGE',1,'#8B5CF6'],['OUTRO',1,'#00A859']].map(([l,f,c]) =>
          `<div class="sys-prev-form-seg" style="flex:${f};border-bottom:3px solid ${c}">${l}</div>`
        ).join('')}
      </div>
      <svg class="sys-prev-svg" viewBox="0 0 280 42" width="100%" height="42" aria-hidden="true">
        <polyline points="8,36 48,26 112,24 164,8 214,22 272,36" fill="none" stroke="#E52521" stroke-width="1.8"/>
      </svg>
    </div>`;
}

function renderSongPreviewHtml(item, songJson, isPlaying) {
  const s = songJson || (item && item.raw) || {};
  const tracks = Array.isArray(s.tracks) ? s.tracks : [];
  const sections = Array.isArray(s.sections) ? s.sections : [];
  const totalBars = sections.reduce((acc, sc) => acc + Number(sc.bars || 4), 0) || Number(s.bars || 0);
  const chips = [
    chipHtml('BPM', s.bpm || 120, 't-red'),
    s.swing ? chipHtml('SWG', s.swing + '%') : '',
    s.scale ? chipHtml('KEY', keyName(s.key || 0) + ' ' + s.scale, 't-blue') : '',
    tracks.length ? chipHtml('TRK', tracks.length, 't-green') : '',
    totalBars ? chipHtml('BARS', totalBars) : '',
  ].filter(Boolean).join('');

  const colorMap = { RED: '#E52521', BLUE: '#1D5BFF', GREEN: '#00A859', AMBER: '#FFB800', VIOLET: '#8B5CF6', CYAN: '#00C2FF', ORANGE: '#F07C00' };
  const rollRows = tracks.slice(0, 6).map((tr, ti) => {
    const col = colorMap[String(tr.color || '').toUpperCase()] || ['#E52521','#1D5BFF','#00A859','#FFB800','#8B5CF6','#00C2FF'][ti % 6];
    const pats = Array.isArray(tr.patterns) ? tr.patterns : [];
    const active = pats[Math.max(0, Number(tr.cur || 0))] || pats[0];
    const notes = active && Array.isArray(active.notes) ? active.notes : [];
    const len = Math.max(16, Number((active && active.len) || 16));
    const yBase = 8 + ti * 13;
    const rects = notes.slice(0, 48).map(nt => {
      const x = 62 + (clamp(Number(nt.s || 0), 0, len - 1) / len) * 210;
      const w = Math.max(3, (Number(nt.l || 1) / len) * 210 - 1);
      return `<rect x="${x.toFixed(1)}" y="${yBase}" width="${w.toFixed(1)}" height="8" fill="${col}"/>`;
    }).join('');
    return `<text x="4" y="${yBase + 7}" font-size="7.5" font-family="monospace" fill="var(--ink)">${esc(String(tr.name || ('TRK ' + (ti + 1))).slice(0, 8))}</text>
      <rect x="62" y="${yBase}" width="210" height="8" fill="none" stroke="var(--ink)" stroke-width="0.6" opacity="0.2"/>${rects}`;
  }).join('');

  const svgH = Math.max(24, tracks.slice(0, 6).length * 13 + 12);
  return `
    <div class="sys-prev-box" data-prev-kind="song">
      <div class="sys-prev-hdr">
        <span class="sys-prev-title">ARRANGEMENT PREVIEW</span>
        <button type="button" class="p-btn ${isPlaying ? 't-red' : 't-green'}" data-sys-prev-audio="song">${isPlaying ? '■ STOP' : '▶ AUDITION SONG'}</button>
      </div>
      <div class="sys-prev-chips">${chips}</div>
      ${tracks.length ? `<svg class="sys-prev-svg" viewBox="0 0 280 ${svgH}" width="100%" height="${svgH}" aria-hidden="true">${rollRows}</svg>` : '<div class="sys-prev-note">Loading track notes preview…</div>'}
    </div>`;
}

function renderRepertoirePreviewHtml(item, text) {
  const src = String(text || '');
  const bpmM = src.match(/song\.bpm\s+value\s*=\s*(\d+)/);
  const scaleM = src.match(/song\.scale\s+value\s*=\s*"([^"]+)"/);
  const voices = (src.match(/track\.rename|preset\.load/g) || []).length;
  const excerpt = src.split(/\r?\n/).filter(ln => ln.trim() && !/^\s*#/.test(ln)).slice(0, 8).join('\n');
  return `
    <div class="sys-prev-box" data-prev-kind="repertoire">
      <div class="sys-prev-hdr"><span class="sys-prev-title">SPL SCORE EXCERPT</span></div>
      <div class="sys-prev-chips">
        ${bpmM ? chipHtml('BPM', bpmM[1], 't-red') : ''}
        ${scaleM ? chipHtml('SCALE', scaleM[1], 't-blue') : ''}
        ${voices ? chipHtml('VOICES', Math.ceil(voices / 2), 't-green') : ''}
      </div>
      <pre class="sys-prev-code">${esc(excerpt || 'Double-click to run SPL composition into the timeline.')}</pre>
    </div>`;
}

function renderMicroPreviewHtml(item, microJson) {
  const m = microJson || {};
  const knobs = Array.isArray(m.knobs) ? m.knobs : [];
  const defaults = Array.isArray(m.defaults) ? m.defaults : [];
  const ops = Array.isArray(m.code) ? m.code.length : 0;
  const chips = [
    chipHtml('MC', m.mc != null ? m.mc : '—', 't-cyan'),
    ops ? chipHtml('OPS', ops, 't-amber') : '',
    Array.isArray(m.lines) ? chipHtml('LINES', m.lines.length) : '',
  ].filter(Boolean).join('');
  return `
    <div class="sys-prev-box" data-prev-kind="micro">
      <div class="sys-prev-hdr"><span class="sys-prev-title">DSP-88 MICRO-FX FACEPLATE</span></div>
      <div class="sys-prev-chips">${chips}</div>
      ${knobs.length ? `<div class="sys-prev-knobs hw-skin-master">${knobs.slice(0, 6).map((k, i) =>
        renderMiniKnob(k, defaults[i] != null ? defaults[i] : 50, 0, 127, 'master', '')
      ).join('')}</div>` : ''}
      <svg class="sys-prev-svg" viewBox="0 0 280 46" width="100%" height="46" aria-hidden="true">
        <line x1="10" y1="23" x2="270" y2="23" stroke="var(--ink)" stroke-width="0.7" opacity="0.25"/>
        <path d="M 10 23 Q 52 6, 94 23 T 178 23 T 270 23" fill="none" stroke="#00C2FF" stroke-width="1.6"/>
        <path d="M 10 23 C 58 22, 108 8, 140 8 S 222 38, 270 23" fill="none" stroke="#E52521" stroke-width="1.2" opacity="0.75"/>
      </svg>
    </div>`;
}

function renderPicturePreviewHtml(item, parsed) {
  const p = parsed || parsePictureSpl('');
  const pal = p.palette && p.palette.length ? p.palette : [
    { idx: 1, hex: '#110022' }, { idx: 2, hex: '#7722AA' }, { idx: 3, hex: '#EE22AA' }, { idx: 4, hex: '#00DDEE' },
  ];
  const bg = (pal.find(c => c.idx === p.bg) || pal[0] || { hex: '#111111' }).hex;
  const fgPal = pal.filter(c => c.idx !== p.bg && c.hex !== bg);
  const activePal = fgPal.length ? fgPal : pal;
  const swatches = pal.map(c => `<span class="sys-prev-swatch" style="background:${c.hex}" title="#${c.idx} ${c.hex}"></span>`).join('');
  const els = [];
  if (p.shapes && p.shapes.length) {
    p.shapes.slice(0, 16).forEach((sh, i) => {
      const col = (activePal[i % activePal.length] || { hex: '#00DDEE' }).hex;
      const n = sh.nums;
      if (sh.kind === 'box' && n.length >= 4 && n[0] >= 0 && n[1] >= 0 && n[2] > 0 && n[3] > 0 && n[2] <= 320 && n[3] <= 180) {
        els.push(`<rect x="${(n[0] - n[2] / 2).toFixed(1)}" y="${(n[1] - n[3] / 2).toFixed(1)}" width="${n[2].toFixed(1)}" height="${n[3].toFixed(1)}" fill="${col}" opacity="0.82"/>`);
      } else if (sh.kind === 'disc' && n.length >= 3 && n[0] > 0 && n[1] > 0 && n[0] < 320 && n[1] < 180 && n[2] > 0) {
        els.push(`<ellipse cx="${n[0].toFixed(1)}" cy="${n[1].toFixed(1)}" rx="${Math.max(4, n[2]).toFixed(1)}" ry="${Math.max(4, n[3] || n[2]).toFixed(1)}" fill="${col}" opacity="0.9"/>`);
      } else if (sh.kind === 'ring' && n.length >= 3 && n[0] > 0 && n[1] > 0 && n[0] < 320 && n[1] < 180 && n[2] > 0) {
        els.push(`<ellipse cx="${n[0].toFixed(1)}" cy="${n[1].toFixed(1)}" rx="${Math.max(6, n[2]).toFixed(1)}" ry="${Math.max(6, n[3] || n[2]).toFixed(1)}" fill="none" stroke="${col}" stroke-width="2.5"/>`);
      } else if (sh.kind === 'line' && n.length >= 4) {
        els.push(`<line x1="${n[0]}" y1="${n[1]}" x2="${n[2]}" y2="${n[3]}" stroke="${col}" stroke-width="2"/>`);
      }
    });
  }
  if (els.length < 3) {
    // Rich palette-driven geometric stage motif when source draws via loop/variable expressions
    const seedTxt = String((item && item.id) || p.title || 'scene');
    let h = 0;
    for (let i = 0; i < seedTxt.length; i++) h = (h * 31 + seedTxt.charCodeAt(i)) | 0;
    const isPrism = /prism|beam|laser|fan|club|light/i.test(seedTxt + ' ' + (p.title || ''));
    if (isPrism) {
      [58, 262].forEach((ox, si) => {
        for (let k = 0; k < 5; k++) {
          const ang = (si === 0 ? -1 : 1) * (8 + k * 14);
          const dx = Math.tan(ang * Math.PI / 180) * 190;
          const col = (activePal[(k + si) % activePal.length] || { hex: '#00DDEE' }).hex;
          els.push(`<polygon points="${ox},166 ${(ox + dx - 6).toFixed(1)},0 ${(ox + dx + 6).toFixed(1)},0" fill="${col}" opacity="0.52"/>`);
        }
        els.push(`<circle cx="${ox}" cy="166" r="9" fill="${(activePal[activePal.length - 1] || { hex: '#FFFFFF' }).hex}"/>`);
      });
    } else {
      activePal.slice(0, 6).forEach((c, i) => {
        const x = 18 + i * 48 + (Math.abs(h + i * 7) % 10);
        const bh = 42 + (Math.abs(h + i * 19) % 88);
        els.push(`<rect x="${x}" y="${164 - bh}" width="36" height="${bh}" fill="${c.hex}" opacity="0.78"/>`);
      });
      els.push(`<circle cx="${100 + (Math.abs(h) % 120)}" cy="72" r="28" fill="none" stroke="${(activePal[activePal.length - 1] || { hex: '#FFFFFF' }).hex}" stroke-width="2.5"/>`);
      els.push(`<line x1="0" y1="138" x2="320" y2="138" stroke="${(activePal[0] || { hex: '#00DDEE' }).hex}" stroke-width="1.5" opacity="0.65"/>`);
    }
  }
  if (p.caption) {
    els.push(`<text x="160" y="168" text-anchor="middle" font-size="14" font-weight="900" font-family="monospace" fill="#FFFFFF" opacity="0.95">${esc(p.caption)}</text>`);
  }
  return `
    <div class="sys-prev-box" data-prev-kind="picture">
      <div class="sys-prev-hdr">
        <span class="sys-prev-title">VSE-88 SCENE · ${esc(p.gallery || 'MOTION')}</span>
        <span class="sys-prev-dim">${p.bars || 2} BARS</span>
      </div>
      <svg class="sys-prev-svg sys-prev-pic" viewBox="0 0 320 180" width="100%" height="140" style="background:${esc(bg)}" aria-hidden="true">${els.join('')}</svg>
      <div class="sys-prev-swatches">${swatches}</div>
      ${p.sliders && p.sliders.length ? `<div class="sys-prev-chips">${p.sliders.map(sl => chipHtml(sl.label, sl.lo + '–' + sl.hi)).join('')}</div>` : ''}
    </div>`;
}

function renderAgingPreviewHtml(item) {
  const id = String((item && item.id) || 'tape').toLowerCase();
  const prof = AGING_PROFILES[id] || AGING_PROFILES.tape;
  const gauges = prof.gauges.map(([k, v]) => `
    <div class="sys-prev-gauge">
      <span class="sys-prev-gkey">${esc(k)}</span>
      <div class="sys-prev-gbar"><div class="sys-prev-gfill" style="width:${clamp(v, 0, 100)}%;background:${prof.color}"></div></div>
      <span class="sys-prev-gval">${v}</span>
    </div>`).join('');
  return `
    <div class="sys-prev-box" data-prev-kind="aging">
      <div class="sys-prev-hdr"><span class="sys-prev-title">FREQUENCY &amp; LOSS PROFILE</span></div>
      <svg class="sys-prev-svg" viewBox="0 0 200 72" width="100%" height="66" aria-hidden="true">
        <line x1="4" y1="36" x2="196" y2="36" stroke="var(--ink)" stroke-width="0.7" opacity="0.2"/>
        <path d="${prof.curve}" fill="none" stroke="${prof.color}" stroke-width="2.2"/>
      </svg>
      <div class="sys-prev-gauges">${gauges}</div>
    </div>`;
}

function renderManualPreviewHtml(item, manualJson) {
  const m = manualJson || {};
  const lead = m.lead || '';
  const firstPara = Array.isArray(m.about) && m.about[0] ? String(m.about[0]) : '';
  const areas = Array.isArray(m.areas) ? m.areas : [];
  const howto = Array.isArray(m.howto) ? m.howto : [];
  return `
    <div class="sys-prev-box" data-prev-kind="manual">
      <div class="sys-prev-hdr"><span class="sys-prev-title">CHAPTER EXCERPT</span></div>
      ${lead ? `<div class="sys-prev-lead">${esc(lead)}</div>` : ''}
      ${firstPara ? `<div class="sys-prev-prose">${esc(firstPara.slice(0, 260))}${firstPara.length > 260 ? '…' : ''}</div>` : ''}
      ${(areas.length || howto.length) ? `<div class="sys-prev-chips">
        ${areas.slice(0, 4).map(a => chipHtml('AREA', a.name || a.title || a)).join('')}
        ${howto.slice(0, 3).map(h => chipHtml('HOWTO', h.title || h)).join('')}
      </div>` : ''}
    </div>`;
}

function renderSampleCdPreviewHtml(item) {
  return `
    <div class="sys-prev-box" data-prev-kind="sample_cd">
      <div class="sys-prev-hdr"><span class="sys-prev-title">SAMPLE CD ARCHIVE</span></div>
      <svg class="sys-prev-svg" viewBox="0 0 280 56" width="100%" height="56" aria-hidden="true">
        <circle cx="34" cy="28" r="20" fill="none" stroke="var(--ink)" stroke-width="1.2"/>
        <circle cx="34" cy="28" r="6" fill="none" stroke="#FFB800" stroke-width="2"/>
        <polyline points="68,28 84,14 96,42 110,18 122,38 136,12 152,44 168,22 186,36 204,16 224,40 244,24 268,28" fill="none" stroke="#1D5BFF" stroke-width="1.5"/>
      </svg>
    </div>`;
}

function renderSourcePreviewHtml(cat, code, meta) {
  const c = String(cat || '').toLowerCase();
  const text = String(code || '');
  if (c === 'studios' || c === 'racks') {
    const parsed = parseStudioSpl(text);
    return renderStudioPreviewHtml({ id: (meta && meta.id) || c }, parsed);
  }
  if (c === 'pictures') {
    return renderPicturePreviewHtml({ id: (meta && meta.id) || 'pic' }, parsePictureSpl(text));
  }
  if (c === 'courses') {
    return renderCoursePreviewHtml({ id: (meta && meta.id) || 'course' }, parseCourseSpl(text));
  }
  if (c === 'repertoire') {
    return renderRepertoirePreviewHtml({ id: (meta && meta.id) || 'rep' }, text);
  }
  if (c === 'songs' && text.trim().startsWith('{')) {
    try { return renderSongPreviewHtml({ id: 'song' }, JSON.parse(text), false); } catch (_) { return ''; }
  }
  if (c === 'tutorials') {
    return renderTutorialPreviewHtml({ id: (meta && meta.id) || 'tut' }, { steps: [] }, 0);
  }
  return '';
}

// ============================================================================
// LIGHTWEIGHT WEB AUDIO AUDITION ENGINE (zero WASM dependency)
// ============================================================================
const _aud = { ctx: null, timer: null, uid: '', onState: null };

function getAudioCtx() {
  const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  if (!_aud.ctx) _aud.ctx = new AC();
  if (_aud.ctx.state === 'suspended') _aud.ctx.resume().catch(() => {});
  return _aud.ctx;
}

function stopAudition() {
  if (_aud.timer) { clearTimeout(_aud.timer); _aud.timer = null; }
  const cb = _aud.onState;
  _aud.uid = '';
  _aud.onState = null;
  if (cb) cb(false);
}

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function playTone(ctx, t, freq, dur, type, gainVal) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainVal || 0.08, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.04, dur));
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + Math.max(0.05, dur + 0.02));
}

function playKick(ctx, t) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(0.28, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.2);
}

function playNoiseHit(ctx, t, dur, freq, gainVal) {
  const len = Math.max(128, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gainVal, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt); filt.connect(g); g.connect(ctx.destination);
  src.start(t); src.stop(t + dur + 0.01);
}

function auditionGenre(rawGenre, uid, onState) {
  const wasSame = _aud.uid === uid && _aud.timer;
  stopAudition();
  if (wasSame) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const g = parseGenreRecord(rawGenre);
  const stepDur = 60 / clamp(g.bpm || 120, 48, 220) / 4;
  const t0 = ctx.currentTime + 0.04;
  const drums = g.drums || {};
  const isMinor = /MIN|AEO|DOR|PHR/.test(g.mode);
  const rootMidi = 48 + Math.max(0, NOTE_NAMES.indexOf(g.key));
  const semis = isMinor ? MINOR_SEMI : DEGREE_SEMI;

  for (let i = 0; i < 16; i++) {
    const t = t0 + i * stepDur;
    if (drums.K && drums.K[i] && drums.K[i] !== '.') playKick(ctx, t);
    if ((drums.S && drums.S[i] && drums.S[i] !== '.') || (drums.C && drums.C[i] && drums.C[i] !== '.')) playNoiseHit(ctx, t, 0.09, 1400, 0.09);
    if (drums.H && drums.H[i] && drums.H[i] !== '.') playNoiseHit(ctx, t, 0.03, 7200, 0.04);
    if (drums.O && drums.O[i] && drums.O[i] !== '.') playNoiseHit(ctx, t, 0.12, 6000, 0.05);
    if (i % 4 === 0) {
      const deg = (g.cycles[0] && g.cycles[0][Math.floor(i / 4)]) || 0;
      const base = rootMidi + semis[((deg % 7) + 7) % 7];
      playTone(ctx, t, midiToHz(base - 12), stepDur * 3.5, 'sawtooth', 0.05);
      playTone(ctx, t, midiToHz(base + 12), stepDur * 1.4, 'triangle', 0.04);
    }
  }
  _aud.uid = uid;
  _aud.onState = onState;
  if (onState) onState(true);
  _aud.timer = setTimeout(stopAudition, Math.ceil(stepDur * 16 * 1000) + 120);
}

function auditionSong(songJson, uid, onState) {
  const wasSame = _aud.uid === uid && _aud.timer;
  stopAudition();
  if (wasSame) return;
  const ctx = getAudioCtx();
  if (!ctx || !songJson || !Array.isArray(songJson.tracks)) return;
  const bpm = clamp(Number(songJson.bpm || 120), 48, 220);
  const stepDur = 60 / bpm / 4;
  const t0 = ctx.currentTime + 0.04;
  songJson.tracks.slice(0, 6).forEach((tr, ti) => {
    const pats = Array.isArray(tr.patterns) ? tr.patterns : [];
    const active = pats[Math.max(0, Number(tr.cur || 0))] || pats[0];
    const notes = active && Array.isArray(active.notes) ? active.notes : [];
    notes.slice(0, 32).forEach(nt => {
      const s = Number(nt.s || 0);
      if (s >= 16) return;
      const t = t0 + s * stepDur;
      if (Number(tr.mode) === 3) {
        if ((nt.n || 36) <= 37) playKick(ctx, t);
        else playNoiseHit(ctx, t, 0.04, 6500, 0.04);
      } else {
        playTone(ctx, t, midiToHz(Number(nt.n || 60)), Math.max(0.08, Number(nt.l || 1) * stepDur), ti % 2 ? 'sawtooth' : 'triangle', 0.045);
      }
    });
  });
  _aud.uid = uid;
  _aud.onState = onState;
  if (onState) onState(true);
  _aud.timer = setTimeout(stopAudition, Math.ceil(stepDur * 16 * 1000) + 120);
}

function auditionChords() {
  stopAudition();
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.03;
  [[60,64,67],[57,60,64],[53,57,60],[55,59,62]].forEach((ch, ci) => {
    ch.forEach(m => playTone(ctx, t0 + ci * 0.48, midiToHz(m), 0.44, 'triangle', 0.055));
  });
}

function auditionInterval() {
  stopAudition();
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.03;
  playTone(ctx, t0, midiToHz(60), 0.38, 'triangle', 0.09);
  playTone(ctx, t0 + 0.34, midiToHz(67), 0.48, 'triangle', 0.09);
}

// ============================================================================
// ASYNC CACHE + HYDRATION (with staleness guard)
// ============================================================================
function loadGenresCatalog() {
  if (_cache.genres) return Promise.resolve(_cache.genres);
  if (_cache.genresPromise) return _cache.genresPromise;
  _cache.genresPromise = fetch('genres.json')
    .then(r => r.json())
    .then(d => {
      _cache.genres = Array.isArray(d && d.genres) ? d.genres : [];
      return _cache.genres;
    })
    .catch(() => {
      _cache.genresPromise = null;
      return [];
    });
  return _cache.genresPromise;
}

function fetchTextOnce(url) {
  if (_cache.text[url] != null) return Promise.resolve(_cache.text[url]);
  return fetch(url).then(r => r.ok ? r.text() : '').then(t => {
    _cache.text[url] = t;
    return t;
  }).catch(() => '');
}

function fetchJsonOnce(url) {
  if (_cache.json[url] != null) return Promise.resolve(_cache.json[url]);
  return fetch(url).then(r => r.ok ? r.json() : null).then(j => {
    _cache.json[url] = j;
    return j;
  }).catch(() => null);
}

function bindPreviewInteractions(slotEl, item, state, onJumpKin) {
  const audioBtn = slotEl.querySelector('[data-sys-prev-audio]');
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      const mode = audioBtn.getAttribute('data-sys-prev-audio');
      const setBtn = playing => {
        if (!slotEl || slotEl.dataset.prevUid !== item.uid) return;
        const b = slotEl.querySelector('[data-sys-prev-audio]');
        if (!b) return;
        if (mode === 'genre') {
          b.textContent = playing ? '■ STOP' : '▶ AUDITION GROOVE';
          b.className = 'p-btn ' + (playing ? 't-red' : 't-green');
        } else if (mode === 'song') {
          b.textContent = playing ? '■ STOP' : '▶ AUDITION SONG';
          b.className = 'p-btn ' + (playing ? 't-red' : 't-green');
        }
      };
      if (mode === 'genre') auditionGenre(state.genre || item.raw || item, item.uid, setBtn);
      else if (mode === 'song') auditionSong(state.songJson || item.raw, item.uid, setBtn);
      else if (mode === 'chords') auditionChords();
      else if (mode === 'interval') auditionInterval();
    });
  }
  slotEl.querySelectorAll('[data-sys-prev-kin]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (onJumpKin) onJumpKin(btn.getAttribute('data-sys-prev-kin'));
    });
  });
  slotEl.querySelectorAll('[data-sys-prev-tut-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextIdx = Number(btn.getAttribute('data-sys-prev-tut-step'));
      slotEl.innerHTML = renderTutorialPreviewHtml(item, state.tutData, nextIdx);
      bindPreviewInteractions(slotEl, item, state, onJumpKin);
    });
  });
}

function hydrateInspectorPreview(slotEl, item, host, onJumpKin) {
  if (!slotEl || !item) return;
  const uid = item.uid;
  slotEl.dataset.prevUid = uid;
  const stillLive = () => slotEl.dataset.prevUid === uid;
  const paint = (html, state) => {
    if (!stillLive()) return;
    slotEl.innerHTML = html;
    bindPreviewInteractions(slotEl, item, state || {}, onJumpKin);
  };

  if (item.kind === 'genre' || item.kind === 'custom_genre') {
    const isPlaying = _aud.uid === uid && !!_aud.timer;
    paint(renderGenrePreviewHtml(item.raw || item, isPlaying), { genre: item.raw || item });
    return;
  }
  if (item.kind === 'lab' || item.kind === 'components' || item.kind === 'eurorack') {
    paint(renderLabPreviewHtml(item), {});
    return;
  }
  if (item.kind === 'fux' || item.kind === 'cof' || item.kind === 'ear' || item.kind === 'learn_studio') {
    paint(renderLearnRoomPreviewHtml(item), {});
    return;
  }
  if (item.kind === 'aging') {
    paint(renderAgingPreviewHtml(item), {});
    return;
  }
  if (item.kind === 'sample_cd') {
    paint(renderSampleCdPreviewHtml(item), {});
    return;
  }
  if (item.kind === 'studio' || item.kind === 'rack') {
    paint(renderStudioPreviewHtml(item, parseStudioSpl('')), {});
    if (item.path) {
      fetchTextOnce(item.path).then(txt => {
        if (txt) paint(renderStudioPreviewHtml(item, parseStudioSpl(txt)), {});
      });
    }
    return;
  }
  if (item.kind === 'picture') {
    paint(renderPicturePreviewHtml(item, parsePictureSpl('')), {});
    if (item.path) {
      fetchTextOnce(item.path).then(txt => {
        if (txt) paint(renderPicturePreviewHtml(item, parsePictureSpl(txt)), {});
      });
    }
    return;
  }
  if (item.kind === 'course') {
    paint(renderCoursePreviewHtml(item, parseCourseSpl('')), {});
    if (item.path) {
      fetchTextOnce(item.path).then(txt => {
        if (txt) paint(renderCoursePreviewHtml(item, parseCourseSpl(txt)), {});
      });
    }
    return;
  }
  if (item.kind === 'tutorial') {
    const cached = _cache.tut[item.id];
    if (cached) {
      paint(renderTutorialPreviewHtml(item, cached, 0), { tutData: cached });
      return;
    }
    paint(renderTutorialPreviewHtml(item, { steps: [] }, 0), { tutData: { steps: [] } });
    if (host && host.loadTutorialData) {
      host.loadTutorialData(item.id).then(data => {
        if (data) _cache.tut[item.id] = data;
        paint(renderTutorialPreviewHtml(item, data || { steps: [] }, 0), { tutData: data || { steps: [] } });
      }).catch(() => {});
    }
    return;
  }
  if (item.kind === 'song') {
    const isPlaying = _aud.uid === uid && !!_aud.timer;
    paint(renderSongPreviewHtml(item, item.raw, isPlaying), { songJson: item.raw });
    if (item.path) {
      fetchJsonOnce(item.path).then(json => {
        if (json) paint(renderSongPreviewHtml(item, json, _aud.uid === uid && !!_aud.timer), { songJson: json });
      });
    }
    return;
  }
  if (item.kind === 'repertoire') {
    paint(renderRepertoirePreviewHtml(item, ''), {});
    if (item.path) {
      fetchTextOnce(item.path).then(txt => {
        if (txt) paint(renderRepertoirePreviewHtml(item, txt), {});
      });
    }
    return;
  }
  if (item.kind === 'micro') {
    paint(renderMicroPreviewHtml(item, null), {});
    if (item.path) {
      fetchJsonOnce(item.path).then(json => {
        if (json) paint(renderMicroPreviewHtml(item, json), {});
      });
    }
    return;
  }
  if (item.kind === 'manual') {
    paint(renderManualPreviewHtml(item, null), {});
    if (item.path) {
      fetchJsonOnce(item.path).then(json => {
        if (json) paint(renderManualPreviewHtml(item, json), {});
      });
    }
  }
}

root.S88SysPreviews = {
  parseStudioSpl,
  parsePictureSpl,
  parseCourseSpl,
  parseGenreRecord,
  renderGenrePreviewHtml,
  renderStudioPreviewHtml,
  renderLabPreviewHtml,
  renderTutorialPreviewHtml,
  renderCoursePreviewHtml,
  renderLearnRoomPreviewHtml,
  renderSongPreviewHtml,
  renderRepertoirePreviewHtml,
  renderMicroPreviewHtml,
  renderPicturePreviewHtml,
  renderAgingPreviewHtml,
  renderManualPreviewHtml,
  renderSampleCdPreviewHtml,
  renderSourcePreviewHtml,
  loadGenresCatalog,
  auditionGenre,
  auditionSong,
  auditionChords,
  auditionInterval,
  stopAudition,
  hydrateInspectorPreview,
};
})(typeof window !== 'undefined' ? window : globalThis);
