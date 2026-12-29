// Flat Lab panels in the 3D Room, standing at the console's height and slope
// (y = 74..106 cm, tilted toward a standing person, zero controls on the floor).
// Renders the exact flat Labs' faces (alabaster surface, family --f accent,
// S88Labs SVG icons, white live plot card, preset cards, section colors, LFO
// chips) sharp when near, with physical 3D knobs/switches on top.
(function (W) {
'use strict';
const D = W.S88RoomDesk, M = W.S88;
/** @param {number} i */
const letter = i => String.fromCharCode(65 + i);
const fields = new Map();

// Exact flat Lab family colors from ui/kit/fx-face.css (--f)
const FAMILY_COLOR = {
  drive: '#c02a45',
  eq: '#3a63cc',
  filter: '#3a63cc',
  dynamics: '#a26c00',
  delay: '#0f8193',
  echo: '#0f8193',
  space: '#7d4cc2',
  modulation: '#22875a',
  movement: '#22875a',
  pitch: '#bd3783',
  beat: '#22875a',
  grains: '#22875a',
};
const WHOLE_COLOR = '#a26c00';
const OUTPUT_COLOR = '#22875a';
const MOTION_COLOR = '#0b7fc4';
const SURFACE_HEX = '#f4f3ef';
const CARD_HEX = '#ffffff';
const INK_HEX = '#111418';
const SOFT_HEX = '#262d34';
const LINE_HEX = '#aeb7bc';

// Console-height sloped panel pose: top z=-33 sits at y=101.2 cm,
// bottom z=+33 sits at y=76.8 cm (console front rail y=74, top y=105).
const LAB_POSE = { y: 89, z: 0, roll: 0.38 };
const FACE_W = 60, FACE_H = 66; // cm on sloped face (x: -30..30, z: -33..33)

// Compact live bridge emblem along the console-height top crest (y ~ 102..107 cm,
// never towering above the console) that responds to channel signal and stops in silence/bypass.
/**
 * @typedef {(t: number, v: number) => number} LabLiveNum
 * @typedef {{ shape: string, mat: string, c: string, x: number | LabLiveNum, z: number | LabLiveNum, y: number, size: number[], turn: number | LabLiveNum, glow: number | LabLiveNum }} LabHeadPart
 * @param {string} kind
 * @param {number[]} values
 * @param {string} accent
 */
function apparatus(kind, values, accent) {
  /** @type {LabHeadPart[]} */
  const fixed = [];
  /** @type {LabHeadPart[]} */
  const live = [];
  const steel = '#6b7378', dark = '#252b2f', rim = '#d6d4cc';
  /** @param {number} k */
  const level = k => (values[k] || 0) / 100;
  /**
   * @param {string} shape
   * @param {string} mat
   * @param {string} c
   * @param {number | LabLiveNum} x
   * @param {number | LabLiveNum} z
   * @param {number} y
   * @param {number[]} size
   * @param {number | LabLiveNum} [turn]
   * @param {number | LabLiveNum} [glow]
   */
  const part = (shape, mat, c, x, z, y, size, turn = 0, glow = 0) => {
    const q = { shape, mat, c, x, z, y, size, turn, glow };
    (typeof x === 'function' || typeof z === 'function' ||
      typeof turn === 'function' || typeof glow === 'function' ? live : fixed).push(q);
  };
  /**
   * @param {number | LabLiveNum} x
   * @param {number | LabLiveNum} z
   * @param {number} w
   * @param {number} h
   * @param {string} c
   * @param {number} [y]
   * @param {number | LabLiveNum} [angle]
   * @param {number | LabLiveNum} [glow]
   */
  const strip = (x, z, w, h, c, y = 0.25, angle = 0, glow = 0) =>
    part('tile', 'enamel', c, x, z, y, [w, 1, h], angle, glow);
  /**
   * @param {number | LabLiveNum} x
   * @param {number | LabLiveNum} z
   * @param {number} r
   * @param {string} c
   * @param {number} [y]
   * @param {number | LabLiveNum} [glow]
   */
  const jewel = (x, z, r, c, y = 0.3, glow = 0) =>
    part('screw', 'lacquer', c, x, z, y, [r, 0.7, r], 0, glow);
  /** @param {number} v */
  const glow = v => 0.08 + v * (0.55 + 0.37 * level(0));
  /** @type {(bpm?: number) => number} */
  let rate = () => 1.2 + level(0) * 4;

  // Each lab family gets a distinct, low-profile animated bridge indicator (<= 4 cm tall on the crest).
  switch (kind) {
    case 'delay':
      for (const s of [-1, 1]) {
        part('screw', 'metal', steel, s * 10, 0, 0.2, [3.2, 1.1, 3.2]);
        for (let j = 0; j < 3; ++j) {
          const a = j * 2 * Math.PI / 3;
          strip(t => s * 10 + 1.8 * Math.sin(a + t), t => -1.8 * Math.cos(a + t), 0.55, 1.5, accent, 0.75, t => a + t, glow);
        }
      }
      rate = () => 5.5 - 4.8 * level(0);
      break;
    case 'space':
      for (let j = -7; j <= 7; ++j)
        strip(j * 2.2, (t, v) => v * 1.1 * Math.sin(t + j * 0.55), 0.7, 2.4, accent, 0.4, 0.2, glow);
      rate = () => 9 - 6.5 * level(0);
      break;
    case 'drive':
      for (let j = 0; j < 4; ++j) {
        const x = (j - 1.5) * 9;
        part('rim', 'metal', dark, x, 0, 0.1, [5.6, 1.4, 3.4]);
        jewel(x, 0, 1.35, accent, 0.85, v => 0.08 + v * (0.4 + 0.5 * level(0)) * (values[9 + j * 7] ? 1 : 0.35));
      }
      break;
    case 'filter':
      for (let j = 0; j < 9; ++j) {
        const x = (j - 4) * 3.6;
        strip(x, 0, 2.4, 3.0, dark, 0.22);
        strip(x, (t, v) => 1.0 - v * 2.0 / (1 + Math.exp(j - (1.5 + 5.5 * level(0) + 1.5 * Math.sin(t)))), 2.1, 0.85, accent, 0.36, 0, glow);
      }
      break;
    case 'dynamics':
      strip(0, 0, 18, 3.2, '#f5f2ea', 0.25, 0, 0.12);
      strip((_t, v) => -7 + Math.min(14, v * (14 - 4 * level(0))), 0, 0.65, 2.8, accent, 0.45, 0, glow);
      break;
    case 'eq':
      for (let i = 0; i < 8; ++i) {
        const x = (i - 3.5) * 4.2, k = 9 + 10 * i;
        strip(x, 0, 3.2, 3.0, dark, 0.22);
        strip(x, 0, 2.6, 2.2, accent, 0.36, 0, v => v * (0.4 + 0.6 * level(1)) + (values[k] ? 0.3 * level(k + 3) : 0));
      }
      break;
    case 'modulation':
      for (const s of [-1, 1]) {
        part('screw', 'metal', dark, s * 8, 0, 0.2, [2.6, 0.9, 2.6]);
        strip(t => s * 8 + 1.5 * Math.sin(s * t), t => -1.5 * Math.cos(s * t), 0.6, 1.4, accent, 0.7, t => s * t, glow);
      }
      rate = () => 0.4 + 4.5 * level(0);
      break;
    case 'pitch':
      part('screw', 'metal', steel, 0, 0, 0.2, [3.0, 1.0, 3.0]);
      for (let j = 0; j < 5; ++j) {
        const a = j * 2 * Math.PI / 5;
        strip(t => 1.7 * Math.sin(a + t), t => -1.7 * Math.cos(a + t), 0.5, 1.3, accent, 0.75, t => a + t, glow);
      }
      rate = () => 2.8 * 3 ** (level(0) - 0.5);
      break;
    case 'beat':
      for (let i = 0; i < 8; ++i) {
        const x = (i - 3.5) * 4.4;
        part('rim', 'metal', rim, x, 0, 0.2, [3.2, 1.0, 2.6]);
        jewel(x, 0, 0.95, accent, 0.72, (v, t) => v && Math.floor(t) % 8 === i ? 1 : 0.06);
      }
      rate = bpm => (bpm || 120) / 60 * 2 ** Math.round(level(0) * 3);
      break;
  }
  return { fixed, live, rate };
}

// Draw an SVG snippet from S88Labs.shape(...).look(w, h).html onto a 2D canvas rect.
function drawPlotSvg(ctx, html, rx, ry, rw, rh, accent, small) {
  if (!html) return;
  const sw = small ? 128 : 460, sh = small ? 48 : 230;
  const X = v => rx + (v / sw) * rw;
  const Y = v => ry + (v / sh) * rh;
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [, tag, attrs, text] of html.matchAll(/<(path|circle|rect|text)\b([^>]*)>([^<]*)/g)) {
    const q = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)));
    const cls = q.class || '';
    const op = q.opacity != null ? Number(q.opacity) : 1;
    if (tag === 'text') {
      if (small) continue;
      ctx.fillStyle = SOFT_HEX;
      ctx.globalAlpha = Math.min(1, Math.max(0.85, op));
      ctx.font = `700 ${Math.max(12, Math.round(rh * 0.125))}px "Avenir Next", Avenir, system-ui, sans-serif`;
      ctx.textAlign = q['text-anchor'] === 'end' ? 'right' : q['text-anchor'] === 'middle' ? 'center' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, X(+q.x), Y(+q.y));
      continue;
    }
    ctx.globalAlpha = Math.min(1, op);
    if (tag === 'rect') {
      ctx.fillStyle = cls.includes('fs-does') ? accent : cls.includes('fs-came') ? '#cdd3d5' : '#e6e9e9';
      if (cls.includes('fs-does')) ctx.globalAlpha = cls.includes('strong') ? 0.45 : 0.16;
      ctx.fillRect(X(+q.x), Y(+q.y), (+q.width / sw) * rw, (+q.height / sh) * rh);
      continue;
    }
    if (tag === 'circle') {
      ctx.beginPath();
      ctx.arc(X(+q.cx), Y(+q.cy), Math.max(1.5, (+q.r / sw) * rw), 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, rw * 0.004);
      ctx.stroke();
      continue;
    }
    if (tag !== 'path' || !q.d) continue;
    const isGrid = cls.includes('fs-grid') || cls.includes('fs-floor') || cls.includes('fs-note');
    const isIn = cls.includes('fs-in');
    const isDoes = cls.includes('fs-does') || cls.includes('fs-came') || cls.includes('fs-reach');
    const isOut = cls.includes('fs-out') || cls.includes('fs-stem') || cls.includes('lab-live');
    const isBeat = cls.includes('fs-beat') || cls.includes('fs-limit');
    ctx.beginPath();
    let x = 0, y = 0;
    for (const [, cmd, a, b] of q.d.matchAll(/([MLHhVvZz])\s*(-?[\d.]+)?(?:[ ,]+(-?[\d.]+))?/g)) {
      if (cmd === 'Z' || cmd === 'z') { ctx.closePath(); continue; }
      const u = +a, v = b != null ? +b : 0;
      const nx = cmd === 'h' ? x + u : cmd === 'H' ? u : (cmd === 'v' || cmd === 'V') ? x : u;
      const ny = cmd === 'v' ? y + u : cmd === 'V' ? u : (cmd === 'h' || cmd === 'H') ? y : v;
      if (cmd === 'M') ctx.moveTo(X(nx), Y(ny));
      else ctx.lineTo(X(nx), Y(ny));
      x = nx; y = ny;
    }
    if (isDoes) {
      ctx.fillStyle = cls.includes('fs-came') ? '#cdd3d5' : cls.includes('fs-reach') ? INK_HEX : accent;
      ctx.globalAlpha = cls.includes('strong') ? 0.42 : 0.16;
      ctx.fill();
    } else {
      ctx.setLineDash(isGrid ? [3, 4] : isBeat ? [5, 5] : []);
      ctx.strokeStyle = isOut ? accent : isIn ? '#a2a9ad' : isBeat ? INK_HEX : isGrid ? '#dfe3e3' : accent;
      ctx.lineWidth = small ? Math.max(1.2, rh * 0.05)
        : isOut ? Math.max(2, rh * (cls.includes('thin') ? 0.015 : 0.024))
        : isGrid ? 1 : Math.max(1.2, rh * 0.012);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

// Draw a 16x16 SVG glyph path from S88Labs.glyphs cleanly onto a 2D canvas.
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} d
 * @param {number} cx
 * @param {number} cy
 * @param {number} size
 * @param {string} color
 */
function drawGlyph(ctx, d, cx, cy, size, color) {
  if (!d || typeof W.Path2D !== 'function') return;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 16, size / 16);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new W.Path2D(d));
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} r
 */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

function panel(song, lab) {
  const p = D.board('machine', 66, { ...LAB_POSE });
  p.surfaceHex = SURFACE_HEX;
  p.accentHex = '#3a63cc';
  p.plate(0, 0, FACE_W, FACE_H, SURFACE_HEX);
  if (!lab) return p;

  let { x } = lab;
  const { args, name } = lab, F = W.S88FxFace;
  if (!fields.has(x.type)) fields.set(x.type, F.sheetOf(x, song));
  const sheet = fields.get(x.type), { count, stride, mix, sources, kind } = sheet.lab;
  const accent = FAMILY_COLOR[sheet.family] || FAMILY_COLOR[kind] || '#3a63cc';
  p.accentHex = accent;
  p.family = sheet.family || kind;
  const values = sheet.params.map((q, k) => x.p[k] ?? q.def);
  const ctx = { sheet, x: () => x, full: () => values, host: { song: () => song } };
  const field = k => W.S88Labs.field(ctx, k);
  const value = (k, v) => F.valueOf(field(k), v ?? values[k], String);
  const face = { sheet, p: ctx.full, value, selected: () => 0, rows: () => M.rowsOf(x),
    bpm: () => song.bpm, bar: () => song.meter?.[0] || 4 };
  const address = args.t == null ? (args.g < 0 ? 'master' : 'bus' + args.g)
    : (args.pad == null ? String(args.t) : 'pad' + args.t + '.' + args.pad);
  const hot = () => D.level(address);
  const active = () => p.controls[0].live ?? p.controls[0].value;
  const glyphFor = k => {
    const g = W.S88Labs?.glyphs, fk = W.S88Labs?.fieldKey;
    if (!g || !fk) return '';
    const key = fk(ctx, field(k));
    return g[key] || '';
  };

  // Words (also read by focus.js: p.words[0][0] = Lab name, p.words[1][0] = track/slot)
  p.word(sheet.name, -18, -30.2, 2.0, 20);
  p.word(name + ' · ' + (args.slot + 1), -18, -27.4, 1.0, 20);

  // Power button (top-left, in flat Lab green)
  p.button(-25.8, -23.6, 1.35, OUTPUT_COLOR, W.S88L10n.t('desk-power'), 'insert.bypass', args, x.on !== 0,
    { hit: [2.2, 2.1], section: 'output' });
  // Output level meter along right side of plot card
  p.bars.push({ x: 27.2, z: -26.5, w: 1.2, h: 10.6, hot });
  const chosen = () => args.t != null ? +(args.t === W.S88C.ctx().t)
    : +(args.g === W.S88App.U.mix.sel?.g);
  p.lamps.push({ x: -18.5, z: -23.6, r: 0.72, c: [0.18, 0.75, 0.44], hot: chosen });

  /**
   * @param {number} k
   * @param {number} cx
   * @param {number} z
   * @param {number} r
   * @param {string} cap
   * @param {string} [part]
   * @param {number} [span]
   * @param {number[] | null} [hit]
   * @param {string} [section]
   */
  function dial(k, cx, z, r, cap, part = '', span = 10, hit = null, section = 'main') {
    const f = field(k), legend = f.label || f.id;
    p.knob(cx, z, r, cap, part + legend, 'insert.param', { ...args, k }, values[k], f.def,
      { legend, part, span, section, glyph: glyphFor(k), hit, format: v => value(k, v), step: 0.0001 });
  }

  // Row 2: 4 front settings (family color --f) + Mix (emerald output color)
  for (let i = 0; i < 4; ++i)
    dial(i, -23.5 + i * 11.75, -18.2, 1.42, accent, '', 10.8, [2.4, 2.0], 'main');
  p.knob(23.5, -18.2, 1.42, OUTPUT_COLOR, W.S88L10n.t('desk-mix'), 'insert.mix', args, x.mix, mix,
    { unit: '%', step: 1, section: 'output', glyph: W.S88Labs?.glyphs?.blend || '', hit: [2.4, 2.0] });

  // Row 3: 4 flat preset cards with miniature plots in family color --f
  const matches = a => x.mix === a.mix && a.p.every((v, k) => v === (x.p[k] ?? sheet.params[k].def))
    && a.labClock.every((v, i) => v === (x.labClock?.[i] || 0))
    && (!a.rows || M.rowsOf(x).every((v, i) => v === (a.rows[i] || '')));
  sheet.presets.slice(0, 4).forEach((preset, j) => {
    const next = sheet.params.map(q => preset.values[q.k] ?? q.def);
    const recall = { ...args, type: x.type, p: next, mix: preset.mix,
      labClock: preset.labClock || [0, 0, 0, 0], ...(kind === 'beat' && { rows: preset.rows || [] }) };
    const icon = W.S88Labs.shape({ ...face, small: true, p: () => next,
      mix: () => preset.mix, rows: () => M.rowsOf(recall) }).look(128, 48).html;
    p.button((j - 1.5) * 14.5, -9.4, 1.65, accent, preset.name, 'insert.lab', recall, matches(recall),
      { span: 13.0, action: true, icon, hit: [6.4, 1.85], section: 'preset' });
  });

  // Row 4: 5 routing / whole fields in flat Lab amber (#a26c00)
  for (let i = 0; i < 5; ++i)
    dial(i + 4, (i - 2) * 11.75, -5.0, 1.05, WHOLE_COLOR, '', 10.8, [2.2, 1.6], 'whole');

  // Row 5: Parts bank (z = +1.3 .. +25.1, 23.8 cm tall, 58 cm wide)
  // Place each part knob on the left of its column cell so its label sits cleanly beside it with zero overlap.
  const across = Math.min(count, 8), groups = Math.ceil(count / across);
  const bankTop = 1.3, bankH = 23.8;
  const gap = bankH / groups, headH = 1.65, dy = (gap - headH) / stride, width = 58 / across;
  p.bankMeta = { across, groups, bankTop, gap, width, count };
  for (let i = 0; i < count; ++i) {
    const cx = ((i % across + 0.5) / across - 0.5) * 58, k = 9 + i * stride;
    const z0 = bankTop + gap * Math.floor(i / across);
    p.lamps.push({ x: cx + Math.min(2.2, width * 0.34), z: z0 + 0.85, r: 0.42, c: [0.13, 0.53, 0.35],
      hot: () => active() && values[k] ? 0.18 + 0.82 * hot() : 0 });
    const kr = Math.min(dy * 0.31, width * 0.14, 0.82);
    const hw = Math.min(width * 0.28, Math.max(1.05, kr * 1.6));
    const hh = Math.min(dy * 0.49, Math.max(1.01, kr * 1.45));
    const kx = cx - width * 0.5 + hw + 0.18;
    const labelStart = kx + kr * 1.45;
    const labelSpan = Math.max(2.6, (cx + width * 0.5 - 0.35) - labelStart);
    for (let j = 0; j < stride; ++j)
      dial(k + j, kx, z0 + headH + (j + 0.5) * dy, kr,
        j ? accent : '#4b5563', letter(i) + ' ', labelSpan, [hw, hh], 'part');
  }

  // Row 6: 4 LFO / motion chips in flat Lab sky-blue (#0b7fc4), z = +25.5..+32.8
  p.chips = Array.from({ length: 4 }, (_, i) => {
    const cx = (i - 1.5) * 14.5, k = sources + i * 3;
    for (let j = 0; j < 3; ++j)
      dial(k + j, cx + 4.35 * (j - 1), 29.3, 0.84, MOTION_COLOR, '', 4.2, [2.05, 1.45], 'motion');
    return { cx, k, phase: 0 };
  });

  // Compact live apparatus strip in top bridge
  p.head = apparatus(kind, values, accent);
  /** @type {number | null} */
  let last = null;
  let turn = 0, revision = 0;
  /** @param {number} secs @param {boolean} still */
  p.tick = (secs, still) => {
    const v = still || !active() ? 0 : hot();
    const dt = v && last != null ? Math.min(0.08, Math.max(0, secs - last)) : 0;
    last = v ? secs : null;
    if (dt || p.level !== v) revision++;
    p.level = v;
    turn += dt * p.head.rate(song.bpm);
    p.turn = turn;
    for (const chip of p.chips) {
      const l = chip.wave;
      if (dt && l) chip.phase = l.mode === 4 ? (secs * song.bpm / 60 % 1) * 60 / song.bpm * l.hz % 1
        : (chip.phase + dt * l.hz) % 1;
    }
    return revision;
  };

  for (const q of p.controls) {
    if (!q.hit) {
      const half = Math.max(1.8, q.r * 1.24);
      q.hit = q.icon ? [6.4, 2.0] : [half, half];
    }
  }
  D.paths(p);

  let html = '', waves = '', faceVersion = 0;
  function plot() {
    for (const [i, chip] of p.chips.entries())
      chip.wave = W.S88Labs.oscillator(values, chip.k, x.labClock?.[i] || 0, song.bpm);
    const next = W.S88Labs.shape(face).look(460, 230, '').html;
    const shapes = p.chips.map(q => q.wave.shape).join();
    if (html === next && waves === shapes) return;
    html = next; waves = shapes;
    faceVersion++;
    for (const side of [p.trace, p.grid]) side?.update();
  }
  plot();

  // Sharp flat Lab face renderer (2D canvas -> PRINT texture on the sloped face).
  // Automatically renders higher resolution when near; zero repaints/uploads at rest.
  p.faceStamp = () => faceVersion + ':' + (active() ? 1 : 0) + ':' + x.mix + ':' + values.map(v => Math.round(v * 10)).join(',');
  /** @param {CanvasRenderingContext2D} c2d @param {number} Wpx @param {number} Hpx */
  p.paintFace = (c2d, Wpx, Hpx) => {
    /** @param {number} cm */
    const X = cm => (cm / FACE_W + 0.5) * Wpx;
    /** @param {number} cm */
    const Y = cm => (cm / FACE_H + 0.5) * Hpx;
    /** @param {number} cm */
    const Sx = cm => (cm / FACE_W) * Wpx;
    /** @param {number} cm */
    const Sy = cm => (cm / FACE_H) * Hpx;
    const isOn = !!active();

    // 1. Light alabaster surface (#fbfbfa) + family accent stripe along top
    c2d.fillStyle = SURFACE_HEX;
    c2d.fillRect(0, 0, Wpx, Hpx);
    c2d.fillStyle = accent;
    c2d.fillRect(0, 0, Wpx, Math.max(4, Sy(1.1)));

    // 2. Header left: family glyph + Lab name + channel/slot subtitle + On pill (>= 12 px on 360px phones)
    const famGlyph = W.S88Labs?.glyphs?.[kind + '-kind'] || W.S88Labs?.glyphs?.[kind] || W.S88Labs?.glyphs?.drive || '';
    drawGlyph(c2d, famGlyph, X(-26.8), Y(-30.0), Sy(3.0), accent);
    c2d.fillStyle = INK_HEX;
    c2d.font = `700 ${Math.round(Sy(2.85))}px "Avenir Next", Avenir, system-ui, sans-serif`;
    c2d.textAlign = 'left';
    c2d.textBaseline = 'middle';
    c2d.fillText(sheet.name, X(-24.2), Y(-30.0), Sx(19.6));
    c2d.fillStyle = SOFT_HEX;
    c2d.font = `600 ${Math.round(Sy(2.15))}px "Avenir Next", Avenir, system-ui, sans-serif`;
    c2d.fillText(name + ' · ' + (args.slot + 1), X(-24.2), Y(-26.8), Sx(19.6));
    c2d.fillStyle = isOn ? OUTPUT_COLOR : SOFT_HEX;
    c2d.font = `700 ${Math.round(Sy(2.15))}px "Avenir Next", Avenir, system-ui, sans-serif`;
    c2d.fillText(isOn ? 'ON' : 'OFF', X(-23.0), Y(-23.6));

    // 3. White live plot card (x: -4..+25.5, z: -31.8..-21.2) with soft shadow & family curve
    const px0 = X(-4.0), py0 = Y(-31.8), pw = Sx(29.5), ph = Sy(10.5);
    c2d.save();
    c2d.shadowColor = 'rgba(24,30,34,0.12)';
    c2d.shadowBlur = Math.max(4, Sy(0.55));
    c2d.shadowOffsetY = Math.max(1, Sy(0.18));
    roundRect(c2d, px0, py0, pw, ph, Math.max(4, Sy(0.7)));
    c2d.fillStyle = CARD_HEX;
    c2d.fill();
    c2d.restore();
    roundRect(c2d, px0, py0, pw, ph, Math.max(4, Sy(0.7)));
    c2d.strokeStyle = LINE_HEX;
    c2d.lineWidth = Math.max(1, Sy(0.12));
    c2d.stroke();
    c2d.save();
    if (!isOn) c2d.globalAlpha = 0.35;
    drawPlotSvg(c2d, html, px0 + Sx(0.8), py0 + Sy(0.5), pw - Sx(1.6), ph - Sy(1.0), accent, false);
    c2d.restore();

    // Crisp section divider lines
    c2d.strokeStyle = LINE_HEX;
    c2d.lineWidth = Math.max(1, Sy(0.12));
    for (const divZ of [-20.7, -11.6, -7.2, 1.0, 25.3]) {
      c2d.beginPath();
      c2d.moveTo(X(-28.8), Y(divZ));
      c2d.lineTo(X(28.8), Y(divZ));
      c2d.stroke();
    }

    // 4. Preset cards (4 crisp white cards with miniature family plots + >= 12 px titles)
    for (const q of p.controls) {
      if (!q.icon) continue;
      const on = !!q.value;
      const cx0 = X(q.x - 6.6), cy0 = Y(q.z - 1.9), cw = Sx(13.2), ch = Sy(3.8);
      roundRect(c2d, cx0, cy0, cw, ch, Math.max(3, Sy(0.45)));
      c2d.fillStyle = on ? '#edf4fa' : CARD_HEX;
      c2d.fill();
      c2d.strokeStyle = on ? accent : LINE_HEX;
      c2d.lineWidth = on ? Math.max(2, Sy(0.24)) : Math.max(1, Sy(0.12));
      c2d.stroke();
      drawPlotSvg(c2d, q.icon, cx0 + Sx(0.6), cy0 + Sy(0.15), cw - Sx(1.2), ch * 0.48, accent, true);
      c2d.fillStyle = on ? accent : INK_HEX;
      c2d.font = `700 ${Math.round(Sy(2.15))}px "Avenir Next", Avenir, system-ui, sans-serif`;
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.fillText(q.label, X(q.x), cy0 + ch * 0.76, cw - Sx(0.8));
    }

    // 5. Parts bank cards (subtle alternating light alabaster columns with crisp >= 12 px A/B/C headers)
    for (let i = 0; i < count; ++i) {
      const cx = ((i % across + 0.5) / across - 0.5) * 58;
      const z0 = bankTop + gap * Math.floor(i / across);
      const bx = X(cx - width / 2 + 0.25), by = Y(z0 + 0.14), bw = Sx(width - 0.5), bh = Sy(gap - 0.28);
      roundRect(c2d, bx, by, bw, bh, Math.max(2, Sy(0.35)));
      c2d.fillStyle = i % 2 ? '#eef1f2' : CARD_HEX;
      c2d.fill();
      c2d.strokeStyle = LINE_HEX;
      c2d.lineWidth = Math.max(1, Sy(0.1));
      c2d.stroke();
      c2d.fillStyle = accent;
      c2d.font = `700 ${Math.round(Sy(2.15))}px "Avenir Next", Avenir, system-ui, sans-serif`;
      c2d.textAlign = 'left';
      c2d.textBaseline = 'middle';
      c2d.fillText(letter(i), bx + Sx(0.5), Y(z0 + 0.92));
    }

    // 6. LFO / motion chips (4 soft sky-blue cards along bottom with wave curves & >= 12 px titles)
    for (const [i, chip] of p.chips.entries()) {
      const lx = X(chip.cx - 6.7), ly = Y(25.55), lw = Sx(13.4), lh = Sy(7.2);
      roundRect(c2d, lx, ly, lw, lh, Math.max(3, Sy(0.45)));
      c2d.fillStyle = '#edf6fc';
      c2d.fill();
      c2d.strokeStyle = 'rgba(11,127,196,0.42)';
      c2d.lineWidth = Math.max(1, Sy(0.12));
      c2d.stroke();
      c2d.fillStyle = MOTION_COLOR;
      c2d.font = `700 ${Math.round(Sy(2.15))}px "Avenir Next", Avenir, system-ui, sans-serif`;
      c2d.textAlign = 'left';
      c2d.textBaseline = 'middle';
      c2d.fillText('LFO ' + (i + 1), lx + Sx(0.55), Y(26.65));
      if (chip.wave && W.S88ModBar?.wave) {
        const d = W.S88ModBar.wave({ ...chip.wave, phase: 0 });
        c2d.save();
        c2d.strokeStyle = MOTION_COLOR;
        c2d.lineWidth = Math.max(1.5, Sy(0.18));
        c2d.lineCap = 'round';
        c2d.lineJoin = 'round';
        for (const pts of W.S88Display.strokes?.(d) || []) {
          c2d.beginPath();
          for (let j = 0; j < pts.length; j += 2) {
            const wx = X(chip.cx + 1.4 + (pts[j] - 18) * 4.8 / 18);
            const wy = Y(26.65 + (pts[j + 1] - 9) * 1.0 / 9);
            if (!j) c2d.moveTo(wx, wy); else c2d.lineTo(wx, wy);
          }
          c2d.stroke();
        }
        c2d.restore();
      }
    }

    // 7. Flat Lab control rings, icons, crisp high-contrast labels & value readouts (>= 12 px on 360px phones)
    for (const q of p.controls) {
      if (q.kind !== 'knob') continue;
      const u = Math.max(0, Math.min(1, ((q.live ?? q.value) - q.min) / (q.max - q.min || 1)));
      const secCol = q.section === 'whole' ? WHOLE_COLOR : q.section === 'output' ? OUTPUT_COLOR
        : q.section === 'motion' ? MOTION_COLOR : accent;
      const cx = X(q.x), cy = Y(q.z), rr = Sx(q.r * 1.32);
      // Flat arc track + active fill arc around the 3D knob
      const a0 = Math.PI * 0.72, a1 = Math.PI * 2.28, aNow = a0 + (a1 - a0) * u;
      c2d.lineCap = 'round';
      c2d.beginPath();
      c2d.arc(cx, cy, rr, a0, a1);
      c2d.strokeStyle = '#c5cdd1';
      c2d.lineWidth = Math.max(1.8, Sx(Math.min(0.30, q.r * 0.26)));
      c2d.stroke();
      c2d.beginPath();
      c2d.arc(cx, cy, rr, a0, aNow);
      c2d.strokeStyle = secCol;
      c2d.stroke();
      // Exact flat Lab SVG icon beside/above knob when room permits (main/whole/output knobs)
      const isMainOrWhole = q.section === 'main' || q.section === 'output' || q.section === 'whole';
      const isMotion = q.section === 'motion';
      const isPart = q.section === 'part';
      if (q.glyph && isMainOrWhole && q.r >= 0.85) {
        drawGlyph(c2d, q.glyph, X(q.x - q.r * 1.75), Y(q.z - q.r * 0.7), Sx(Math.min(1.85, q.r * 1.15)), secCol);
      }
      if (isPart) {
        // Side-by-side layout inside parts bank: crisp label sits to the right of its knob, never colliding with neighbors or LFOs
        const labelCm = Math.min(2.15, Math.max(1.55, dy * 0.74));
        const labelH = Math.max(10, Math.round(Sy(labelCm)));
        c2d.fillStyle = INK_HEX;
        c2d.font = `700 ${labelH}px "Avenir Next", Avenir, system-ui, sans-serif`;
        c2d.textAlign = 'left';
        c2d.textBaseline = 'middle';
        const lx = X(q.x + q.r * 1.45);
        const maxW = Sx(Math.max(2.4, q.span || 3.8));
        c2d.fillText(q.legend || q.label, lx, cy, maxW);
      } else {
        const labelCm = isMainOrWhole ? 2.18 : isMotion ? 2.05 : 2.0;
        const labelH = Math.max(10, Math.round(Sy(labelCm)));
        c2d.fillStyle = INK_HEX;
        c2d.font = `700 ${labelH}px "Avenir Next", Avenir, system-ui, sans-serif`;
        c2d.textAlign = 'center';
        c2d.textBaseline = 'top';
        const maxW = Sx(Math.max(3.2, (q.span || q.r * 3) - 0.2));
        const labelY = Y(q.z + q.r * (isMainOrWhole ? 1.24 : 1.15));
        c2d.fillText(q.legend || q.label, cx, labelY, maxW);
        // Current value readout for main/routing/output knobs (>= 12 px on 360px, dark ink against white)
        if (isMainOrWhole) {
          const valStr = q.format ? q.format(q.live ?? q.value) : (Math.round(q.live ?? q.value) + (q.unit || ''));
          const valH = Math.max(10, Math.round(Sy(2.15)));
          c2d.fillStyle = SOFT_HEX;
          c2d.font = `600 ${valH}px "Avenir Next", Avenir, system-ui, sans-serif`;
          c2d.fillText(valStr, cx, labelY + labelH * 1.02, maxW);
        }
      }
    }
  };

  // Vector trace & grid fallback (kept for Node tests and crisp miniature preview)
  function glass(grid) {
    const draw = () => {
      const a = W.S88SynthParts.print();
      phosphor(a, html, grid, 10.75, -26.2, 27.5, 9.6, 0.28);
      if (!grid) for (const { cx, wave } of p.chips) {
        const d = W.S88ModBar.wave({ ...wave, phase: 0 });
        const X = vx => cx + 0.8 + (vx - 18) * 5.0 / 18, Z = vz => 26.5 + (vz - 9) * 1.15 / 9;
        for (const pts of W.S88Display.strokes(d))
          for (let j = 2; j < pts.length; j += 2)
            a.line(X(pts[j - 2]), Z(pts[j - 1]), X(pts[j]), Z(pts[j + 1]), 0.14, 0.28);
      }
      return a;
    };
    return {
      id: (grid ? 'grid' : 'glass') + lab.insert,
      update() { if (this.buffer?.write) this.buffer.write(draw().v); },
      attach(buffer) {
        if (!buffer?.write) return;
        this.buffer = buffer;
        if (buffer.face && buffer.face !== this) this.update();
        buffer.face = this;
      },
      mesh() {
        const a = draw(), used = a.v.length / 8;
        while (a.i.length < 1280 * 6) a.rect(0, 0, 0, 0, 0.28);
        return Object.assign(a, { strokes: true, used });
      },
    };
  }
  p.trace = glass(false);
  p.grid = glass(true);

  p.refresh = (s, fx) => {
    let redraw = fx !== x || song.bpm !== s.bpm || song.meter !== s.meter;
    song = s; x = fx;
    for (const q of p.controls) {
      const { k } = q.args;
      if (k != null) {
        q.value = fx.p[k] ?? q.def;
        const v = q.live ?? q.value;
        if (values[k] !== v) { values[k] = v; redraw = true; }
      } else if (q.action) q.value = +matches(q.args);
      else q.value = q.command === 'insert.mix' ? fx.mix : +(fx.on !== 0);
    }
    if (redraw) { revision++; faceVersion++; plot(); }
  };
  return p;
}

function phosphor(a, html, grid, cx, cz, w, h, height, small = false) {
  const X = v => cx + w * (v / (small ? 128 : 460) - 0.5);
  const Z = v => cz + h * (v / (small ? 48 : 230) - 0.5);
  for (const [, tag, attrs, text] of html.matchAll(/<(path|circle|rect|text)\b([^>]*)>([^<]*)/g)) {
    const q = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)));
    if ((Number(q.opacity) < 0.5) !== grid) continue;
    const weight = small ? 0.11 : grid ? 0.09 : q.class?.includes('fs-out') ? 0.22 : 0.14;
    if (!small && tag === 'text') a.word(text, X(q.x), Z(q.y), 0.6, height, 'guide', 6);
    if (tag === 'rect') a.rect(X(+q.x + q.width / 2), Z(+q.y + q.height / 2),
      X(q.width) - X(0), Z(q.height) - Z(0), height);
    if (tag === 'circle') for (let i = 0; i < 24; ++i) {
      const point = j => [X(+q.cx + q.r * Math.sin(j * Math.PI / 12)), Z(+q.cy + q.r * Math.cos(j * Math.PI / 12))];
      a.line(...point(i), ...point(i + 1), 0.1, height);
    }
    if (tag !== 'path') continue;
    let x = 0, y = 0;
    for (const [, op, u, v] of q.d.matchAll(/([MLHhVv])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g)) {
      const nx = op === 'h' ? x + (+u) : /[vV]/.test(op) ? x : +u;
      const ny = op === 'v' ? y + (+u) : op === 'V' ? +u : v == null ? y : +v;
      if (op !== 'M') a.line(X(x), Z(y), X(nx), Z(ny), weight, height);
      x = nx; y = ny;
    }
  }
}

function icon(a, q) {
  phosphor(a, q.icon, false, q.x, q.z, 10.2, 2.2, 0.52, true);
}

W.S88RoomMachine = { panel, icon, LAB_POSE, FACE_W, FACE_H, FAMILY_COLOR };
})(window);
