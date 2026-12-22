// Read what a studio, a picture, a course or a genre says of itself, and hear a genre's groove without the engine.
// ui/kit/shelf-pictures.js draws the Library's pictures from it; ui/kit/genre-picks.js plays from it.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const DEGREE_SEMI = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SEMI = [0, 2, 3, 5, 7, 8, 10];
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

const _cache = {
  genres: null,
  genresPromise: null,
  text: Object.create(null),
  json: Object.create(null),
  tut: Object.create(null),
};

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

root.S88SysPreviews = { parseStudioSpl, parsePictureSpl, parseCourseSpl, parseGenreRecord, loadGenresCatalog, auditionGenre, stopAudition };
})(typeof window !== 'undefined' ? window : globalThis);
