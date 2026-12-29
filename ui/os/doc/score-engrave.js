// DIRECT VECTOR / SVG SCORE ENGRAVER (docs/STELLATE88.md; ui/os/doc/score-engrave.js).
// Pure JS module (zero DOM, direct MusicXML-aligned vector engraving): produces classical SVG strings,
// pinned clef/key/meter signatures, hit-test metadata, and pure coordinate geometry directly from ScoreDoc
// (S88Score / S88MusicXml) or windowed staff slices (S88ScoreWindow). Defines window.S88ScoreEngrave.
(function (root) {
'use strict';
const MX = () => root.S88MusicXml || (typeof require === 'function' ? require('./musicxml.js') : null);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const esc = (/** @type {any} */ s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (/** @type {number} */ n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
const f2 = (/** @type {number} */ n) => (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '');

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const STEP_SEMI = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const ACC_NAME = /** @type {Record<number, string>} */ ({ '-2': 'bb', '-1': 'b', 0: '=', 1: '#', 2: '##' });

// Standard 5-line percussion mapping for GM MIDI keys (35..87) and 0-based kit pad indices (0..15)
const DRUM_GM = /** @type {Record<number, [string, number, string]>} */ ({
  35: ['E', 4, ''], 36: ['F', 4, ''], 37: ['C', 5, 'x'], 38: ['C', 5, ''], 39: ['C', 5, 'x'], 40: ['C', 5, ''],
  41: ['G', 4, ''], 42: ['G', 5, 'x'], 43: ['A', 4, ''], 44: ['D', 4, 'x'], 45: ['B', 4, ''], 46: ['G', 5, 'circle-x'],
  47: ['D', 5, ''], 48: ['E', 5, ''], 49: ['A', 5, 'x'], 50: ['F', 5, ''], 51: ['F', 5, 'x'], 52: ['A', 5, 'x'],
  53: ['F', 5, 'diamond'], 54: ['E', 5, 'triangle'], 55: ['A', 5, 'x'], 56: ['E', 5, 'triangle'], 57: ['B', 5, 'x'],
  59: ['F', 5, 'x'], 60: ['E', 5, ''], 61: ['D', 5, ''], 62: ['C', 5, 'x'], 63: ['C', 5, ''], 64: ['A', 4, ''],
});
const DRUM_PAD = /** @type {[string, number, string][]} */ ([
  ['F', 4, ''], ['C', 5, ''], ['E', 5, 'x'], ['G', 5, 'x'],
  ['G', 5, 'circle-x'], ['A', 4, ''], ['C', 5, 'x'], ['A', 5, 'diamond'],
  ['D', 5, ''], ['B', 4, ''], ['G', 4, ''], ['F', 5, 'x'],
  ['E', 4, ''], ['D', 4, 'x'], ['E', 5, 'triangle'], ['B', 5, 'x'],
]);
const drumPos = (/** @type {number} */ n) => {
  if (n >= 0 && n < 24) return DRUM_PAD[n % DRUM_PAD.length];
  return DRUM_GM[n] || ['C', 5, n >= 49 ? 'x' : ''];
};

// ======================================================================= Pitch, Clef & Key Geometry
/** Diatonic index where C4 = 0, D4 = 1, ..., B4 = 6, C5 = 7 */
const diatonicAbs = (/** @type {string} */ step, /** @type {number} */ octave) => (octave - 4) * 7 + Math.max(0, LETTERS.indexOf(step));
const diatonicToStepOct = (/** @type {number} */ d) => {
  const oct = Math.floor(d / 7) + 4, idx = ((d % 7) + 7) % 7;
  return { step: LETTERS[idx], octave: oct };
};

/** Normalize a clef specifier into { sign, line, octaveChange } */
function normClef(/** @type {any} */ c) {
  if (c && typeof c === 'object') {
    const sign = c.sign === 'perc' ? 'percussion' : (c.sign || 'G');
    const line = c.line || (sign === 'F' ? 4 : sign === 'C' ? 3 : sign === 'percussion' ? 3 : 2);
    return { sign, line, octaveChange: c.octaveChange || 0 };
  }
  const s = String(c || 'treble').toLowerCase();
  if (s === 'bass' || s === 'f') return { sign: 'F', line: 4, octaveChange: 0 };
  if (s === 'alto') return { sign: 'C', line: 3, octaveChange: 0 };
  if (s === 'tenor') return { sign: 'C', line: 4, octaveChange: 0 };
  if (s === 'perc' || s === 'percussion') return { sign: 'percussion', line: 3, octaveChange: 0 };
  if (s === 'treble-8' || s === 'treble8vb') return { sign: 'G', line: 2, octaveChange: -1 };
  if (s === 'treble+8' || s === 'treble8va') return { sign: 'G', line: 2, octaveChange: 1 };
  return { sign: 'G', line: 2, octaveChange: 0 };
}

/** Diatonic pitch of the top line (line 5) and middle line (line 3) for a clef */
function clefRange(/** @type {{ sign: string, line: number, octaveChange?: number }} */ cl) {
  let anchor = 4; // G4
  if (cl.sign === 'F') anchor = -4; // F3
  else if (cl.sign === 'C') anchor = 0; // C4
  else if (cl.sign === 'percussion') return { topD: 10, midD: 6, botD: 2 };
  const topD = anchor + (5 - cl.line) * 2;
  return { topD, midD: topD - 4, botD: topD - 8 };
}

function keyAccMap(/** @type {number} */ fifths) {
  /** @type {Record<string, number>} */
  const map = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) for (let i = 0; i < Math.min(7, fifths); ++i) map[SHARP_ORDER[i]] = 1;
  else if (fifths < 0) for (let i = 0; i < Math.min(7, -fifths); ++i) map[FLAT_ORDER[i]] = -1;
  return map;
}

/** Key signature diatonic staff positions inside the 5-line staff for any clef */
function keySigPositions(/** @type {number} */ fifths, /** @type {{ sign: string, line: number }} */ cl) {
  if (!fifths || cl.sign === 'percussion') return [];
  const { topD, botD } = clefRange(cl);
  const baseSharp = [10, 7, 11, 8, 5, 9, 6]; // F5 C5 G5 D5 A4 E5 B4
  const baseFlat = [6, 9, 5, 8, 4, 7, 3];   // B4 E5 A4 D5 G4 C5 F4
  const shift = cl.sign === 'F' ? -14 : cl.sign === 'C' ? (cl.line === 4 ? -5 : -7) : 0;
  const src = fifths > 0 ? baseSharp : baseFlat, n = Math.min(7, Math.abs(fifths)), alt = fifths > 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < n; ++i) {
    let d = src[i] + shift;
    while (d > topD + 1) d -= 7;
    while (d < botD - 1) d += 7;
    out.push({ d, alter: alt, step: (fifths > 0 ? SHARP_ORDER : FLAT_ORDER)[i] });
  }
  return out;
}

/** Spell sounding MIDI note into written { step, alter, octave, cautionary, courtesy } */
function spellPitch(/** @type {number} */ midi, /** @type {number} */ fifths, /** @type {boolean} */ minor, /** @type {any} */ spOverride, /** @type {number} */ octShift = 0) {
  const m = clamp(Math.round(midi - 12 * (octShift || 0)), 0, 127);
  if (spOverride && typeof spOverride === 'object' && spOverride.step && STEP_SEMI[spOverride.step] != null) {
    const oct = spOverride.octave ?? 4, alt = spOverride.alter || 0;
    if ((oct + 1) * 12 + STEP_SEMI[spOverride.step] + alt === m) {
      return { step: spOverride.step, alter: alt, octave: oct, cautionary: !!spOverride.cautionary, courtesy: !!spOverride.courtesy };
    }
  }
  if (typeof spOverride === 'number' && spOverride !== 0 && spOverride >= -2 && spOverride <= 2) {
    for (const st of LETTERS) {
      const semi = m - spOverride - STEP_SEMI[st];
      if (semi % 12 === 0) {
        const oct = semi / 12 - 1;
        if (oct >= -1 && oct <= 9) return { step: st, alter: spOverride, octave: oct, cautionary: false, courtesy: false };
      }
    }
  }
  const mx = MX();
  const w = mx ? mx.spell(m, fifths, minor) : { step: 'C', alter: 0, octave: Math.floor(m / 12) - 1 };
  return { ...w, cautionary: false, courtesy: false };
}

// ======================================================================= Vector Music Glyphs (Pure SVG)
function drawTrebleClef(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ sp, /** @type {number} */ octChange, /** @type {string} */ col) {
  const s = sp / 6, gY = topY + 3 * sp;
  const p = (/** @type {number} */ dx, /** @type {number} */ dy) => `${f1(cx + dx * s)},${f1(gY + dy * s)}`;
  const path = [
    `M${p(-1.2, 9.2)}`,
    `C${p(-4.2, 9.2)} ${p(-4.8, 6.2)} ${p(-2.5, 5.2)}`,
    `C${p(-0.6, 4.4)} ${p(1.0, 6.0)} ${p(0.5, 7.6)}`,
    `C${p(0.2, 8.6)} ${p(-1.1, 9.0)} ${p(-1.9, 8.2)}`,
    `M${p(0.7, 8.6)}`,
    `L${p(-1.4, -17.5)}`,
    `C${p(-1.7, -20.8)} ${p(2.6, -21.8)} ${p(3.6, -17.8)}`,
    `C${p(4.5, -14.2)} ${p(-0.8, -9.0)} ${p(-4.9, -4.1)}`,
    `C${p(-8.0, -0.3)} ${p(-6.9, 5.3)} ${p(-1.4, 5.6)}`,
    `C${p(3.8, 5.9)} ${p(5.6, 1.7)} ${p(3.6, -2.0)}`,
    `C${p(1.9, -5.0)} ${p(-2.6, -4.5)} ${p(-3.3, -1.2)}`,
    `C${p(-3.8, 1.1)} ${p(-1.9, 3.0)} ${p(0.3, 2.5)}`,
  ].join(' ');
  let out = `<path d="${path}" fill="none" stroke="${col}" stroke-width="${f2(1.35 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (octChange) {
    const oy = octChange > 0 ? topY - 2.6 * sp : topY + 6.4 * sp;
    out += `<text x="${f1(cx)}" y="${f1(oy)}" fill="${col}" font-family="Georgia,serif" font-size="${f1(1.55 * sp)}" font-style="italic" font-weight="700" text-anchor="middle">8</text>`;
  }
  return out;
}

function drawBassClef(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ sp, /** @type {number} */ octChange, /** @type {string} */ col) {
  const s = sp / 6, fY = topY + sp;
  const p = (/** @type {number} */ dx, /** @type {number} */ dy) => `${f1(cx + dx * s)},${f1(fY + dy * s)}`;
  const d = `M${p(-4.1, -0.2)}C${p(-4.2, -4.2)} ${p(0.9, -6.3)} ${p(4.3, -3.9)}C${p(7.4, -1.5)} ${p(7.1, 4.9)} ${p(2.5, 9.4)}C${p(-0.9, 12.6)} ${p(-4.0, 14.5)} ${p(-5.8, 15.1)}`;
  let out = `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(1.55 * s)}" stroke-linecap="round"/>`
    + `<circle cx="${f1(cx - 3.9 * s)}" cy="${f1(fY - 0.1 * s)}" r="${f2(1.7 * s)}" fill="${col}"/>`
    + `<circle cx="${f1(cx + 8.0 * s)}" cy="${f1(fY - 2.6 * s)}" r="${f2(1.15 * s)}" fill="${col}"/>`
    + `<circle cx="${f1(cx + 8.0 * s)}" cy="${f1(fY + 3.2 * s)}" r="${f2(1.15 * s)}" fill="${col}"/>`;
  if (octChange) {
    const oy = octChange > 0 ? topY - 1.6 * sp : topY + 5.6 * sp;
    out += `<text x="${f1(cx)}" y="${f1(oy)}" fill="${col}" font-family="Georgia,serif" font-size="${f1(1.55 * sp)}" font-style="italic" font-weight="700" text-anchor="middle">8</text>`;
  }
  return out;
}

function drawCClef(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ sp, /** @type {number} */ line, /** @type {string} */ col) {
  const botY = topY + 4 * sp, midY = topY + (5 - (line || 3)) * sp, x0 = cx - sp * 0.7;
  return `<line x1="${f1(x0)}" y1="${f1(topY)}" x2="${f1(x0)}" y2="${f1(botY)}" stroke="${col}" stroke-width="${f2(sp * 0.42)}"/>`
    + `<line x1="${f1(x0 + sp * 0.48)}" y1="${f1(topY)}" x2="${f1(x0 + sp * 0.48)}" y2="${f1(botY)}" stroke="${col}" stroke-width="${f2(sp * 0.14)}"/>`
    + `<path d="M${f1(x0 + sp * 0.65)} ${f1(midY)}C${f1(x0 + sp * 1.1)} ${f1(midY - sp * 0.4)} ${f1(x0 + sp * 1.8)} ${f1(topY + sp * 0.1)} ${f1(x0 + sp * 1.8)} ${f1(topY + sp * 0.9)}C${f1(x0 + sp * 1.8)} ${f1(topY + sp * 1.6)} ${f1(x0 + sp * 1.1)} ${f1(midY - sp * 0.2)} ${f1(x0 + sp * 0.8)} ${f1(midY)}C${f1(x0 + sp * 1.1)} ${f1(midY + sp * 0.2)} ${f1(x0 + sp * 1.8)} ${f1(botY - sp * 1.6)} ${f1(x0 + sp * 1.8)} ${f1(botY - sp * 0.9)}C${f1(x0 + sp * 1.8)} ${f1(botY - sp * 0.1)} ${f1(x0 + sp * 1.1)} ${f1(midY + sp * 0.4)} ${f1(x0 + sp * 0.65)} ${f1(midY)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.24)}" stroke-linecap="round"/>`;
}

function drawPercClef(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ sp, /** @type {string} */ col) {
  const y0 = topY + sp, y1 = topY + 3 * sp, w = sp * 0.34;
  return `<rect x="${f1(cx - sp * 0.55)}" y="${f1(y0)}" width="${f1(w)}" height="${f1(y1 - y0)}" fill="${col}"/>`
    + `<rect x="${f1(cx + sp * 0.2)}" y="${f1(y0)}" width="${f1(w)}" height="${f1(y1 - y0)}" fill="${col}"/>`;
}

function drawClef(/** @type {{ sign: string, line: number, octaveChange?: number }} */ cl, /** @type {number} */ cx, /** @type {number} */ topY, /** @type {number} */ sp, /** @type {string} */ col) {
  if (cl.sign === 'F') return drawBassClef(cx, topY, sp, cl.octaveChange || 0, col);
  if (cl.sign === 'C') return drawCClef(cx, topY, sp, cl.line, col);
  if (cl.sign === 'percussion') return drawPercClef(cx, topY, sp, col);
  return drawTrebleClef(cx, topY, sp, cl.octaveChange || 0, col);
}

/** Draw an accidental glyph centered at (x, y). Supports -2..2 and optional cautionary parens. */
function drawAccidental(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ alter, /** @type {number} */ sp, /** @type {string} */ col, /** @type {boolean} */ caut = false) {
  let g = '';
  const h = sp * 1.18, w = sp * 0.42;
  if (alter === 1) {
    // Sharp
    const xL = x - w * 0.55, xR = x + w * 0.55;
    g = `<line x1="${f1(xL)}" y1="${f1(y - h)}" x2="${f1(xL)}" y2="${f1(y + h * 1.05)}" stroke="${col}" stroke-width="${f2(sp * 0.14)}"/>`
      + `<line x1="${f1(xR)}" y1="${f1(y - h * 1.05)}" x2="${f1(xR)}" y2="${f1(y + h)}" stroke="${col}" stroke-width="${f2(sp * 0.14)}"/>`
      + `<line x1="${f1(x - w * 1.05)}" y1="${f1(y - sp * 0.25)}" x2="${f1(x + w * 1.05)}" y2="${f1(y - sp * 0.48)}" stroke="${col}" stroke-width="${f2(sp * 0.34)}"/>`
      + `<line x1="${f1(x - w * 1.05)}" y1="${f1(y + sp * 0.48)}" x2="${f1(x + w * 1.05)}" y2="${f1(y + sp * 0.25)}" stroke="${col}" stroke-width="${f2(sp * 0.34)}"/>`;
  } else if (alter === -1) {
    // Flat
    const sx = x - w * 0.55;
    g = `<line x1="${f1(sx)}" y1="${f1(y - sp * 1.55)}" x2="${f1(sx)}" y2="${f1(y + sp * 0.55)}" stroke="${col}" stroke-width="${f2(sp * 0.16)}"/>`
      + `<path d="M${f1(sx)} ${f1(y - sp * 0.12)}C${f1(sx + sp * 0.72)} ${f1(y - sp * 0.58)} ${f1(sx + sp * 0.85)} ${f1(y + sp * 0.25)} ${f1(sx)} ${f1(y + sp * 0.55)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.22)}" stroke-linecap="round"/>`;
  } else if (alter === 0) {
    // Natural
    const xL = x - w * 0.5, xR = x + w * 0.5;
    g = `<line x1="${f1(xL)}" y1="${f1(y - sp * 1.25)}" x2="${f1(xL)}" y2="${f1(y + sp * 0.45)}" stroke="${col}" stroke-width="${f2(sp * 0.14)}"/>`
      + `<line x1="${f1(xR)}" y1="${f1(y - sp * 0.45)}" x2="${f1(xR)}" y2="${f1(y + sp * 1.25)}" stroke="${col}" stroke-width="${f2(sp * 0.14)}"/>`
      + `<line x1="${f1(xL)}" y1="${f1(y - sp * 0.22)}" x2="${f1(xR)}" y2="${f1(y - sp * 0.46)}" stroke="${col}" stroke-width="${f2(sp * 0.3)}"/>`
      + `<line x1="${f1(xL)}" y1="${f1(y + sp * 0.46)}" x2="${f1(xR)}" y2="${f1(y + sp * 0.22)}" stroke="${col}" stroke-width="${f2(sp * 0.3)}"/>`;
  } else if (alter === 2) {
    // Double sharp
    const r = sp * 0.36;
    g = `<path d="M${f1(x - r)} ${f1(y - r)}L${f1(x + r)} ${f1(y + r)}M${f1(x + r)} ${f1(y - r)}L${f1(x - r)} ${f1(y + r)}" stroke="${col}" stroke-width="${f2(sp * 0.2)}"/>`
      + `<rect x="${f1(x - r * 1.15)}" y="${f1(y - r * 1.15)}" width="${f1(r * 0.55)}" height="${f1(r * 0.55)}" fill="${col}"/>`
      + `<rect x="${f1(x + r * 0.6)}" y="${f1(y - r * 1.15)}" width="${f1(r * 0.55)}" height="${f1(r * 0.55)}" fill="${col}"/>`
      + `<rect x="${f1(x - r * 1.15)}" y="${f1(y + r * 0.6)}" width="${f1(r * 0.55)}" height="${f1(r * 0.55)}" fill="${col}"/>`
      + `<rect x="${f1(x + r * 0.6)}" y="${f1(y + r * 0.6)}" width="${f1(r * 0.55)}" height="${f1(r * 0.55)}" fill="${col}"/>`;
  } else if (alter === -2) {
    // Double flat
    g = drawAccidental(x - sp * 0.34, y, -1, sp, col, false) + drawAccidental(x + sp * 0.32, y, -1, sp, col, false);
  }
  if (caut) {
    const px = sp * 0.72, py = sp * 0.85;
    g += `<path d="M${f1(x - px)} ${f1(y - py)}Q${f1(x - px - sp * 0.36)} ${f1(y)} ${f1(x - px)} ${f1(y + py)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.12)}"/>`
      + `<path d="M${f1(x + px)} ${f1(y - py)}Q${f1(x + px + sp * 0.36)} ${f1(y)} ${f1(x + px)} ${f1(y + py)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.12)}"/>`;
  }
  return g;
}

/** Draw a notehead at (cx, cy). type: 'whole'|'half'|'quarter'|...; head: ''|'x'|'circle-x'|'diamond'|'triangle' */
function drawNotehead(/** @type {number} */ cx, /** @type {number} */ cy, /** @type {string} */ type, /** @type {string} */ head, /** @type {number} */ sp, /** @type {string} */ col, /** @type {number} */ k = 1) {
  const rx = sp * 0.58 * k, ry = sp * 0.41 * k;
  if (head === 'x' || head === 'circle-x') {
    const dx = rx * 0.8, dy = ry * 1.05;
    let s = `<path d="M${f1(cx - dx)} ${f1(cy - dy)}L${f1(cx + dx)} ${f1(cy + dy)}M${f1(cx + dx)} ${f1(cy - dy)}L${f1(cx - dx)} ${f1(cy + dy)}" stroke="${col}" stroke-width="${f2(sp * 0.24 * k)}" stroke-linecap="round"/>`;
    if (head === 'circle-x') s += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rx * 1.15)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.16 * k)}"/>`;
    return s;
  }
  if (head === 'diamond') {
    const w = rx * 1.05, h = ry * 1.25;
    return `<polygon points="${f1(cx)},${f1(cy - h)} ${f1(cx + w)},${f1(cy)} ${f1(cx)},${f1(cy + h)} ${f1(cx - w)},${f1(cy)}" fill="${type === 'whole' || type === 'half' ? 'none' : col}" stroke="${col}" stroke-width="${f2(sp * 0.18 * k)}"/>`;
  }
  if (head === 'triangle') {
    const w = rx * 1.0, h = ry * 1.15;
    return `<polygon points="${f1(cx)},${f1(cy - h)} ${f1(cx + w)},${f1(cy + h)} ${f1(cx - w)},${f1(cy + h)}" fill="${type === 'whole' || type === 'half' ? 'none' : col}" stroke="${col}" stroke-width="${f2(sp * 0.18 * k)}"/>`;
  }
  if (type === 'whole') {
    return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx * 1.18)}" ry="${f1(ry * 1.06)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.24 * k)}"/>`;
  }
  if (type === 'half') {
    return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(-22 ${f1(cx)} ${f1(cy)})" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.24 * k)}"/>`;
  }
  return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(-22 ${f1(cx)} ${f1(cy)})" fill="${col}" stroke="${col}" stroke-width="${f2(sp * 0.1 * k)}"/>`;
}

function drawFlag(/** @type {number} */ sx, /** @type {number} */ tipY, /** @type {number} */ dir, /** @type {number} */ count, /** @type {number} */ sp, /** @type {string} */ col, /** @type {number} */ k = 1) {
  let out = '';
  for (let i = 0; i < count; ++i) {
    const y0 = tipY - dir * i * sp * 0.85 * k;
    const y1 = y0 - dir * sp * 1.45 * k, y2 = y0 - dir * sp * 2.55 * k;
    out += `<path d="M${f1(sx)} ${f1(y0)}C${f1(sx + sp * 1.15 * k)} ${f1(y0 - dir * sp * 0.7 * k)} ${f1(sx + sp * 1.25 * k)} ${f1(y1)} ${f1(sx + sp * 0.45 * k)} ${f1(y2)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.28 * k)}" stroke-linecap="round"/>`;
  }
  return out;
}

function drawRest(/** @type {number} */ cx, /** @type {number} */ topY, /** @type {string} */ type, /** @type {number} */ dots, /** @type {number} */ sp, /** @type {string} */ col, /** @type {number} */ vShift = 0) {
  const cy = topY + 2 * sp + vShift * sp;
  let g = '';
  if (type === 'whole') {
    const ry = topY + sp + vShift * sp;
    g = `<rect x="${f1(cx - sp * 0.65)}" y="${f1(ry)}" width="${f1(sp * 1.3)}" height="${f1(sp * 0.52)}" fill="${col}"/>`;
  } else if (type === 'half') {
    const ry = topY + 2 * sp - sp * 0.52 + vShift * sp;
    g = `<rect x="${f1(cx - sp * 0.65)}" y="${f1(ry)}" width="${f1(sp * 1.3)}" height="${f1(sp * 0.52)}" fill="${col}"/>`;
  } else if (type === 'quarter') {
    const d = `M${f1(cx - sp * 0.22)} ${f1(cy - sp * 1.35)}L${f1(cx + sp * 0.42)} ${f1(cy - sp * 0.55)}L${f1(cx - sp * 0.28)} ${f1(cy + sp * 0.15)}L${f1(cx + sp * 0.36)} ${f1(cy + sp * 0.85)}C${f1(cx - sp * 0.22)} ${f1(cy + sp * 0.72)} ${f1(cx - sp * 0.48)} ${f1(cy + sp * 1.15)} ${f1(cx + sp * 0.08)} ${f1(cy + sp * 1.55)}`;
    g = `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.28)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    const flags = type === '32nd' ? 3 : type === '16th' ? 2 : 1;
    const topR = cy - sp * 0.5 - (flags > 1 ? (flags - 1) * sp * 0.35 : 0);
    g = `<line x1="${f1(cx + sp * 0.34)}" y1="${f1(topR)}" x2="${f1(cx - sp * 0.26)}" y2="${f1(cy + sp * 1.2)}" stroke="${col}" stroke-width="${f2(sp * 0.18)}" stroke-linecap="round"/>`;
    for (let i = 0; i < flags; ++i) {
      const fy = topR + i * sp * 0.72, fx = cx + sp * 0.34 - i * sp * 0.18;
      g += `<circle cx="${f1(fx - sp * 0.38)}" cy="${f1(fy + sp * 0.12)}" r="${f2(sp * 0.24)}" fill="${col}"/>`
        + `<path d="M${f1(fx - sp * 0.35)} ${f1(fy + sp * 0.25)}Q${f1(fx - sp * 0.05)} ${f1(fy + sp * 0.3)} ${f1(fx)} ${f1(fy)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.16)}"/>`;
    }
  }
  for (let i = 0; i < dots; ++i) {
    g += `<circle cx="${f1(cx + sp * (0.95 + i * 0.52))}" cy="${f1(cy - sp * 0.5)}" r="${f2(sp * 0.17)}" fill="${col}"/>`;
  }
  return g;
}

function drawBrace(/** @type {number} */ x, /** @type {number} */ topY, /** @type {number} */ botY, /** @type {number} */ sp, /** @type {string} */ col) {
  const mid = (topY + botY) / 2, w = sp * 1.25;
  return `<path class="score-brace" d="M${f1(x)} ${f1(topY)}C${f1(x - w * 1.2)} ${f1(topY + (mid - topY) * 0.3)} ${f1(x + w * 0.2)} ${f1(mid - sp * 0.8)} ${f1(x - w * 1.05)} ${f1(mid)}C${f1(x + w * 0.2)} ${f1(mid + sp * 0.8)} ${f1(x - w * 1.2)} ${f1(botY - (botY - mid) * 0.3)} ${f1(x)} ${f1(botY)}C${f1(x - w * 0.75)} ${f1(botY - (botY - mid) * 0.3)} ${f1(x + w * 0.5)} ${f1(mid + sp * 0.7)} ${f1(x - w * 0.75)} ${f1(mid)}C${f1(x + w * 0.5)} ${f1(mid - sp * 0.7)} ${f1(x - w * 0.75)} ${f1(topY + (mid - topY) * 0.3)} ${f1(x)} ${f1(topY)}Z" fill="${col}"/>`;
}

function drawBracket(/** @type {number} */ x, /** @type {number} */ topY, /** @type {number} */ botY, /** @type {number} */ sp, /** @type {string} */ col) {
  const w = sp * 0.55;
  return `<path class="score-bracket" d="M${f1(x + sp * 0.7)} ${f1(topY - sp * 0.9)}Q${f1(x + sp * 0.2)} ${f1(topY - sp * 0.3)} ${f1(x)} ${f1(topY - sp * 0.2)}V${f1(botY + sp * 0.2)}Q${f1(x + sp * 0.2)} ${f1(botY + sp * 0.3)} ${f1(x + sp * 0.7)} ${f1(botY + sp * 0.9)}L${f1(x - w * 0.4)} ${f1(botY + sp * 0.35)}V${f1(topY - sp * 0.35)}Z" fill="${col}"/>`;
}

function drawSegno(/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ sp, /** @type {string} */ col) {
  const r = sp * 0.95;
  return `<path d="M${f1(cx + r * 0.55)} ${f1(cy - r * 0.8)}C${f1(cx + r * 0.2)} ${f1(cy - r * 1.1)} ${f1(cx - r * 0.6)} ${f1(cy - r * 0.7)} ${f1(cx - r * 0.45)} ${f1(cy - r * 0.25)}C${f1(cx - r * 0.3)} ${f1(cy + r * 0.15)} ${f1(cx + r * 0.5)} ${f1(cy + r * 0.1)} ${f1(cx + r * 0.45)} ${f1(cy + r * 0.6)}C${f1(cx + r * 0.4)} ${f1(cy + r * 1.05)} ${f1(cx - r * 0.4)} ${f1(cy + r * 1.0)} ${f1(cx - r * 0.65)} ${f1(cy + r * 0.65)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.22)}" stroke-linecap="round"/>`
    + `<line x1="${f1(cx - r * 0.75)}" y1="${f1(cy + r * 0.9)}" x2="${f1(cx + r * 0.75)}" y2="${f1(cy - r * 0.9)}" stroke="${col}" stroke-width="${f2(sp * 0.16)}"/>`
    + `<circle cx="${f1(cx - r * 0.68)}" cy="${f1(cy - r * 0.15)}" r="${f2(sp * 0.18)}" fill="${col}"/>`
    + `<circle cx="${f1(cx + r * 0.68)}" cy="${f1(cy + r * 0.15)}" r="${f2(sp * 0.18)}" fill="${col}"/>`;
}

function drawCoda(/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ sp, /** @type {string} */ col) {
  const rx = sp * 0.68, ry = sp * 0.9;
  return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${col}" stroke-width="${f2(sp * 0.22)}"/>`
    + `<line x1="${f1(cx)}" y1="${f1(cy - ry * 1.35)}" x2="${f1(cx)}" y2="${f1(cy + ry * 1.35)}" stroke="${col}" stroke-width="${f2(sp * 0.16)}"/>`
    + `<line x1="${f1(cx - rx * 1.4)}" y1="${f1(cy)}" x2="${f1(cx + rx * 1.4)}" y2="${f1(cy)}" stroke="${col}" stroke-width="${f2(sp * 0.16)}"/>`;
}

// ======================================================================= Velocity & ScoreDoc Normalization
const velToDyn = (/** @type {number} */ vel) => {
  const v = clamp(Math.round(Number(vel) || 100), 1, 127);
  return v < 36 ? 'pp' : v < 56 ? 'p' : v < 76 ? 'mp' : v < 96 ? 'mf' : v < 114 ? 'f' : 'ff';
};

/** Normalize either a full ScoreDoc or { staves, bars } window inputs into a unified engraving model */
function normalizeInput(/** @type {any} */ input, /** @type {any} */ opts = {}) {
  if (Array.isArray(input)) {
    // Windowed format from S88ScoreWindow.engrave(staves, bars)
    const o = opts || {};
    const startStep = o.start || 0, barSteps = Math.max(1, o.barSteps || 16), totalSteps = o.steps || barSteps;
    const numBars = o.barMeta?.length || Math.max(1, Math.ceil(totalSteps / barSteps));
    const num = o.num || 4, den = o.den || 4;
    const fifths = o.fifths || 0, minor = !!o.minor;
    let beat = 0, priorNum = num, priorDen = den, priorKey = fifths;
    const bars = Array.from({ length: numBars }, (_, bi) => {
      const bm = Array.isArray(o.barMeta) ? o.barMeta[bi] : null;
      const bNum = bm?.num || priorNum, bDen = bm?.den || priorDen;
      const lenB = bm?.lenBeats ?? (bNum * 4 / bDen);
      const meterChanged = bi > 0 && (bNum !== priorNum || bDen !== priorDen);
      const keyChanged = bi > 0 && bm?.fifths != null && bm.fifths !== priorKey;
      priorNum = bNum;
      priorDen = bDen;
      priorKey = bm?.fifths ?? priorKey;
      const beatOffset = beat;
      beat += lenB;
      return {
        barIndex: (o.barOffset || 0) + bi,
        number: bm?.number || String(Math.round(startStep / barSteps) + bi + 1),
        lenBeats: lenB,
        lenSteps: lenB * 4,
        beatOffset,
        stepOffset: startStep + beatOffset * 4,
        num: bNum, den: bDen,
        symbol: bm?.symbol || o.symbol || 'normal',
        fifths: priorKey,
        minor: bm?.minor ?? minor,
        meterChanged, keyChanged,
        clefChanges: bm?.clefChanges || [],
        repeat: bm?.repeat || (bi === 0 && o.repeat?.forward ? { forward: true } : bi === numBars - 1 && o.repeat?.backward ? o.repeat : null),
        ending: bm?.ending || null,
        nav: bm?.nav || null,
        barlineRight: bm?.barlineRight || (o.last && bi === numBars - 1 ? 'light-heavy' : null),
        rehearsal: bm?.rehearsal || '',
        tempos: bm?.tempos || [],
        compound: bDen === 8 && bNum % 3 === 0 && bNum > 3,
      };
    });
    const staves = input.map((st, si) => ({
      staffIdx: si,
      partId: st.partId || ('p' + si),
      trackIdx: st.trackIdx ?? st.t,
      staffNum: st.staffNum || 1,
      name: st.name || '',
      transpose: st.transpose,
      clef: normClef(st.drums ? 'percussion' : st.clef),
      drums: !!st.drums,
      below: !!st.below,
      brace: !!st.brace || (si > 0 && (st.below || st.hand === 'left') && input[si - 1]?.t === st.t),
      bracket: !!st.bracket,
      explicitRests: st.explicitRests || [],
      notes: (st.notes || []).filter((/** @type {any} */ q) => q.s < startStep + totalSteps - 0.05 && q.s + q.l > startStep + 0.05).map((/** @type {any} */ q) => ({
        ...q,
        t: (Math.max(startStep, q.s) - startStep) / 4,
        d: Math.max(0.03, Math.min(startStep + totalSteps, q.s + q.l) - Math.max(startStep, q.s)) / 4,
        over: q.s < startStep - 0.05,
        on: q.s + q.l > startStep + totalSteps + 0.3,
        origS0: q.s,
        origS1: q.s + q.l,
      })),
    }));
    return {
      isWindow: true,
      startStep,
      totalSteps,
      barSteps,
      bars,
      staves,
      groups: [],
      tempos: [],
      marks: [],
      name: '',
      stepUnit: true,
    };
  }

  // ScoreDoc format (from S88Score.fromSong or S88MusicXml.read(..., { structured: true }))
  const doc = input || {}, rawBars = Array.isArray(doc.bars) && doc.bars.length ? doc.bars : [];
  const m0 = doc.meters?.[0] || { num: 4, den: 4 }, k0 = doc.keys?.[0] || { fifths: 0, minor: false };
  let allBars = /** @type {any[]} */ ([]);
  if (rawBars.length) {
    let curB = 0, pNum = m0.num || 4, pDen = m0.den || 4, pF = k0.fifths || 0, pMin = !!k0.minor;
    allBars = rawBars.map((/** @type {any} */ b, /** @type {number} */ bi) => {
      const mChanged = (b.num != null && (b.num !== pNum || (b.den || pDen) !== pDen));
      const kChanged = (b.fifths != null && (b.fifths !== pF || !!b.minor !== pMin));
      if (b.num != null) { pNum = b.num; pDen = b.den || pDen; }
      if (b.fifths != null) { pF = b.fifths; pMin = !!b.minor; }
      const lenB = b.lenBeats ?? b.len ?? (pNum * 4 / pDen);
      const out = {
        barIndex: b.barIndex ?? bi,
        number: b.number || String(bi + 1),
        lenBeats: lenB,
        lenSteps: lenB * 4,
        beatOffset: b.beatOffset ?? b.t ?? curB,
        stepOffset: (b.beatOffset ?? b.t ?? curB) * 4,
        num: pNum, den: pDen,
        symbol: b.symbol || 'normal',
        fifths: pF, minor: pMin,
        meterChanged: bi > 0 && mChanged,
        keyChanged: bi > 0 && kChanged,
        clefChanges: b.clefChanges || [],
        repeat: b.repeat || null,
        ending: Array.isArray(b.ending)
          ? { numbers: b.ending, type: b.endingStop || 'start' }
          : b.ending || null,
        nav: b.nav || null,
        barlineRight: b.barlineRight || (bi === rawBars.length - 1 ? 'light-heavy' : null),
        rehearsal: b.rehearsal || '',
        tempos: b.tempos || [],
        compound: pDen === 8 && pNum % 3 === 0 && pNum > 3,
      };
      curB += lenB;
      return out;
    });
  } else {
    const lenB = (m0.num || 4) * 4 / (m0.den || 4);
    const n = Math.max(1, Math.ceil((doc.end || lenB) / lenB - 1e-6));
    allBars = Array.from({ length: n }, (_, bi) => ({
      barIndex: bi, number: String(bi + 1), lenBeats: lenB, lenSteps: lenB * 4, beatOffset: bi * lenB, stepOffset: bi * lenB * 4,
      num: m0.num || 4, den: m0.den || 4, symbol: 'normal', fifths: k0.fifths || 0, minor: !!k0.minor,
      meterChanged: false, keyChanged: false, clefChanges: [], repeat: null, ending: null, nav: null,
      barlineRight: bi === n - 1 ? 'light-heavy' : null, rehearsal: '', tempos: [],
      compound: (m0.den || 4) === 8 && (m0.num || 4) % 3 === 0 && (m0.num || 4) > 3,
    }));
  }
  const fromBar = clamp(opts.fromBar ?? 0, 0, Math.max(0, allBars.length - 1));
  const toBar = clamp(opts.toBar ?? allBars.length, fromBar + 1, allBars.length);
  for (const mk of doc.marks || []) {
    const bMatch = allBars.find((/** @type {any} */ b) => Math.abs(b.beatOffset - mk.t) < 0.1);
    if (bMatch && !bMatch.rehearsal && mk.text) bMatch.rehearsal = mk.text;
  }
  const bars = allBars.slice(fromBar, toBar);
  const winBeat0 = bars[0].beatOffset, winBeat1 = bars[bars.length - 1].beatOffset + bars[bars.length - 1].lenBeats;
  const winStep0 = winBeat0 * 4;

  // Map parts + multi-staves + groups
  const docGroups = Array.isArray(doc.groups) ? doc.groups : [];
  const docRests = Array.isArray(doc.rests) ? doc.rests : [];
  /** @type {any[]} */
  const staves = [];
  const partMap = new Map();
  for (const p of doc.parts || []) {
    const evs = p.events || p.notes || [];
    const sCount = Math.max(1, p.staves || 1);
    const idxs = [];
    for (let sn = 1; sn <= sCount; ++sn) {
      const clefObj = (p.clefs || []).find((/** @type {any} */ c) => c.staff === sn) || (p.drums ? { sign: 'percussion', line: 3 } : sn === 2 ? { sign: 'F', line: 4 } : { sign: 'G', line: 2 });
      const staffNotes = evs.filter((/** @type {any} */ x) => (x.staff || 1) === sn && !x.rest && x.n >= 0 && x.t < winBeat1 - 0.01 && x.t + x.d > winBeat0 + 0.01).map((/** @type {any} */ x) => ({
        ...x,
        t: Math.max(winBeat0, x.t) - winBeat0,
        d: Math.max(0.01, Math.min(winBeat1, x.t + x.d) - Math.max(winBeat0, x.t)),
        over: x.t < winBeat0 - 0.01,
        on: x.t + x.d > winBeat1 + 0.05,
        origS0: x.step != null ? x.step : x.t * 4,
        origS1: (x.step != null ? x.step : x.t * 4) + x.d * 4,
        s: x.t * 4, l: x.d * 4,
      }));
      const staffRests = evs.filter((/** @type {any} */ x) => (x.staff || 1) === sn && x.rest && x.t < winBeat1 - 0.01 && x.t + x.d > winBeat0 + 0.01)
        .map((/** @type {any} */ x) => ({
          ...x,
          t: Math.max(winBeat0, x.t) - winBeat0,
          d: Math.max(0.01, Math.min(winBeat1, x.t + x.d) - Math.max(winBeat0, x.t)),
          explicit: true,
        }))
        .concat(docRests.filter((/** @type {any} */ r) => (r.part == null || r.part === p.id || (p.trackIdx != null ? r.part === p.trackIdx : doc.parts[r.part] === p)) && (r.staff || 1) === sn && r.bar >= fromBar && r.bar < toBar)
          .map((/** @type {any} */ r) => {
            const bObj = allBars[r.bar], bOff = bObj?.beatOffset || 0, bLen = bObj?.lenBeats || 4;
            const rt = Math.max(winBeat0, bOff + (r.at || 0)) - winBeat0;
            const rd = Math.min(winBeat1 - winBeat0 - rt, r.d || bLen);
            return { t: rt, d: Math.max(0.01, rd), voice: clamp(r.voice || 1, 1, 4), staff: sn, rest: true, measureRest: !!r.measure || (rd >= bLen - 0.01 && (r.at || 0) <= 0.01), explicit: true };
          }));
      const brace = (sn > 1 && sCount > 1) || !!p.into;
      const si = staves.length;
      staves.push({
        staffIdx: si, partId: p.id, trackIdx: p.trackIdx ?? p.t, staffNum: sn, name: sn === 1 ? (p.name || '') : '',
        transpose: p.transpose,
        clef: normClef(p.drums ? 'percussion' : clefObj), drums: !!p.drums, below: sn > 1 || !!p.into || clefObj.sign === 'F',
        brace, bracket: false, notes: staffNotes, explicitRests: staffRests,
      });
      idxs.push(si);
    }
    partMap.set(p.id, idxs);
  }
  const groups = docGroups.map((/** @type {any} */ g) => {
    const staffIndices = (g.partIds || []).flatMap((/** @type {string} */ id) => partMap.get(id) || []);
    return { symbol: g.symbol || 'bracket', name: g.name || '', staffIndices };
  }).filter((/** @type {any} */ g) => g.staffIndices.length > 1);
  // Implicit brace for parts linked by `into` if not already in groups
  for (const p of doc.parts || []) {
    if (!p.into) continue;
    const owner = partMap.get(p.into) || [], child = partMap.get(p.id) || [];
    const merged = [...owner, ...child].sort((a, b) => a - b);
    if (merged.length > 1 && !groups.some((/** @type {any} */ g) => g.staffIndices.includes(merged[0]) && g.staffIndices.includes(merged[merged.length - 1]))) {
      groups.push({ symbol: 'brace', name: '', staffIndices: merged });
    }
  }
  for (const g of groups) {
    for (let k = 1; k < g.staffIndices.length; ++k) {
      const si = g.staffIndices[k];
      if (g.symbol === 'brace') staves[si].brace = true;
      else if (g.symbol === 'bracket') staves[si].bracket = true;
    }
  }
  return {
    isWindow: false,
    startStep: winStep0,
    totalSteps: (winBeat1 - winBeat0) * 4,
    barSteps: (bars[0]?.lenBeats || 4) * 4,
    bars,
    staves,
    groups,
    tempos: (doc.tempos || []).filter((/** @type {any} */ q) => q.t >= winBeat0 - 0.01 && q.t < winBeat1 - 0.01),
    marks: (doc.marks || []).filter((/** @type {any} */ q) => q.t >= winBeat0 - 0.01 && q.t < winBeat1 - 0.01),
    name: doc.name || '',
    stepUnit: opts.markUnit === 'step',
  };
}

// ======================================================================= Quantization, Beams & Layout
/** Prepare per-staff, per-bar, per-voice rhythmic items using S88MusicXml grid/lengths */
function prepareStaffVoices(/** @type {any} */ staff, /** @type {any[]} */ bars, /** @type {number} */ totalTicks) {
  const mx = MX(), DIV = mx ? mx.DIV : 24, barStarts = [];
  let acc = 0;
  for (const b of bars) { barStarts.push(acc); acc += Math.round(b.lenBeats * DIV); }
  const told = { moved: 0, held: 0 };
  const notes = staff.notes || [];
  const grid = mx ? mx.toGrid(notes, barStarts, acc || totalTicks, told) : { notes: [], beats: [0, acc], trip: [false], beatOf: () => 0 };

  // Attach original metadata back to grid notes (vc, sp, spell, articulations, ornaments, slur, harmony, origS0/1, step, noteIdx, etc.)
  const byOrig = new Map();
  for (const q of notes) {
    const k = Math.round(q.t * DIV) + '/' + q.n;
    if (!byOrig.has(k)) byOrig.set(k, []);
    byOrig.get(k).push(q);
  }
  for (const gn of grid.notes) {
    let orig = null;
    const exact = byOrig.get(Math.round(gn.a) + '/' + gn.n);
    if (exact?.length) orig = exact.shift();
    if (!orig) orig = notes.find((/** @type {any} */ q) => q.n === gn.n && Math.abs(q.t * DIV - gn.a) < 5);
    if (orig) {
      gn.vc = clamp(orig.vc || orig.voice || 1, 1, 4);
      gn.sp = orig.sp ?? orig.spell ?? null;
      gn.origS0 = orig.origS0; gn.origS1 = orig.origS1;
      gn.step = orig.step; gn.noteIdx = orig.noteIdx ?? orig.i; gn.trackIdx = orig.trackIdx;
      gn.fi = orig.fi || orig.technical?.fingering || gn.fi;
      gn.w = orig.w || orig.words?.[0] || gn.w;
      gn.extender = orig.extender || gn.extender;
      gn.articulations = orig.articulations; gn.ornaments = orig.ornaments; gn.slur = orig.slur;
      gn.technical = orig.technical; gn.harmony = orig.harmony; gn.grace = orig.grace;
      gn.dy = orig.dy || orig.dynamics?.[0] || gn.dy; gn.wedge = orig.wedge;
      gn.tuplet = orig.tuplet || (Array.isArray(orig.tup) ? { actual: orig.tup[0], normal: orig.tup[1] } : null);
      gn.bend = orig.b; gn.slide = orig.y;
    }
  }

  // Partition by explicit voice if present, otherwise use S88MusicXml.voices
  const explicitRests = (staff.explicitRests || []).map((/** @type {any} */ r) => ({
    a: Math.max(0, Math.round(r.t * DIV)),
    b: Math.max(1, Math.round((r.t + r.d) * DIV)),
    vc: clamp(r.voice || 1, 1, 4),
    measureRest: !!r.measureRest,
  })).filter((/** @type {any} */ r) => r.b > r.a).sort((/** @type {any} */ a, /** @type {any} */ b) => a.a - b.a || a.b - b.b);

  let voiceLines;
  const maxVc = Math.max(1, ...grid.notes.map((/** @type {any} */ x) => x.vc || 1), ...explicitRests.map((/** @type {any} */ r) => r.vc || 1));
  if (maxVc > 1) {
    /** @type {any[][]} */
    const byVc = [[], [], [], []];
    for (const x of grid.notes) byVc[clamp((x.vc || 1) - 1, 0, 3)].push(x);
    voiceLines = [];
    for (let vi = 0; vi < maxVc; ++vi) {
      if (!byVc[vi].length) { voiceLines.push([]); continue; }
      const sub = mx ? mx.voices(byVc[vi], told) : [byVc[vi]];
      for (const l of sub) voiceLines.push(l);
    }
  } else {
    const mean = (/** @type {any[]} */ l) => l.length ? l.reduce((a, c) => a + c.notes.reduce((/** @type {number} */ b, /** @type {any} */ y) => b + y.n, 0) / c.notes.length, 0) / l.length : 0;
    voiceLines = notes.length && mx ? mx.voices(grid.notes, told).sort((/** @type {any[]} */ a, /** @type {any[]} */ b) => mean(b) - mean(a)) : [[]];
  }

  // Expand each voice per bar into drawn segments (notes + implied/explicit rests)
  const voicesData = voiceLines.map((/** @type {any[]} */ line, /** @type {number} */ vi) => {
    const segs = /** @type {any[]} */ ([]);
    const vcRests = explicitRests.filter((/** @type {any} */ r) => r.vc === vi + 1);
    let at = 0;
    for (let bi = 0; bi < bars.length; ++bi) {
      const s0 = barStarts[bi], barTicks = Math.round(bars[bi].lenBeats * DIV), s1 = s0 + barTicks;
      const compound = bars[bi].compound;
      let q = s0;
      const emitGap = (/** @type {number} */ a, /** @type {number} */ z, /** @type {boolean} */ explicit) => {
        if (a >= z) return;
        if (a === s0 && z === s1) {
          if (vi === 0 || explicit) segs.push({ bi, vi, p: s0, d: barTicks, type: 'whole', dot: 0, trip: false, tup: '', rest: true, measureRest: true, explicit, c: null });
          return;
        }
        const parts = mx ? mx.lengths(grid, a, z, false, { s0, s1, bar: barTicks, compound }) : [{ p: a, d: z - a, type: 'quarter', dot: 0, trip: false, tup: '' }];
        for (const item of parts) segs.push({ ...item, bi, vi, rest: true, explicit, c: null });
      };
      const pushSegs = (/** @type {number} */ a, /** @type {number} */ z, /** @type {any} */ c) => {
        if (c) {
          const parts = mx ? mx.lengths(grid, a, z, true, { s0, s1, bar: barTicks, compound }) : [{ p: a, d: z - a, type: 'quarter', dot: 0, trip: false, tup: '' }];
          for (const item of parts) segs.push({ ...item, bi, vi, rest: false, c });
          return;
        }
        // Check for explicit rests inside [a, z) for this voice
        const hits = vcRests.filter((/** @type {any} */ r) => r.b > a && r.a < z);
        if (!hits.length) { emitGap(a, z, false); return; }
        let cur = a;
        for (const r of hits) {
          const ra = Math.max(cur, r.a), rb = Math.min(z, r.b);
          if (ra > cur) emitGap(cur, ra, false);
          if (rb > ra) {
            if (r.measureRest && ra === s0 && rb === s1) {
              segs.push({ bi, vi, p: s0, d: barTicks, type: 'whole', dot: 0, trip: false, tup: '', rest: true, measureRest: true, explicit: true, c: null });
            } else {
              emitGap(ra, rb, true);
            }
            cur = rb;
          }
        }
        if (cur < z) emitGap(cur, z, false);
      };
      while (q < s1) {
        const c = line[at];
        if (!c || c.a >= s1) { pushSegs(q, s1, null); break; }
        if (c.a > q) pushSegs(q, c.a, null);
        pushSegs(Math.max(c.a, s0), Math.min(c.b, s1), c);
        q = Math.min(s1, c.b);
        if (c.b > s1) break;
        ++at;
      }
    }
    return segs;
  });
  // Index once. Both column spacing and drawing use the same segments.
  const byBar = bars.map(() => voicesData.map(() => /** @type {any[]} */ ([])));
  for (const voice of voicesData) for (const seg of voice) byBar[seg.bi][seg.vi].push(seg);
  // An empty first voice says nothing in a bar where another one plays: its rest would stand on their notes.
  for (const bar of byBar)
    if (bar.slice(1).some(l => l.length)) bar[0] = bar[0].filter((/** @type {any} */ q) => !q.measureRest || q.explicit);
  const tr = staff.transpose;
  const shift = staff.drums ? 0 : (tr?.chromatic || 0) + 12 * (tr?.octaveChange || 0);
  let clef = staff.clef;
  const clefs = bars.map(b => {
    const change = b.clefChanges?.find((/** @type {any} */ c) =>
      (!c.partId || c.partId === staff.partId) && (c.staff || 1) === staff.staffNum);
    if (change && !staff.drums) clef = normClef(change);
    return clef;
  });
  // Accidental state belongs to the staff, in time order across voices.
  if (!staff.drums) byBar.forEach((voices, bi) => {
    const B = bars[bi], key = keyAccMap(B.fifths || 0), active = new Map();
    for (const seg of voices.flat().sort((a, b) => a.p - b.p)) {
      if (seg.rest) continue;
      for (const q of seg.c.notes) {
        const w = spellPitch(q.n - shift, B.fifths || 0, !!B.minor,
          q.sp, clefs[bi].octaveChange || 0);
        q.written = w;
        if (q.over || seg.p !== seg.c.a) continue;
        const id = w.step + w.octave;
        q.accidental = w.alter !== (active.get(id) ?? key[w.step]) ||
          w.cautionary || w.courtesy;
        active.set(id, w.alter);
      }
    }
  });
  return { barStarts, byBar, shift, clefs };
}

/** @param {any[]} stems @param {boolean} multiVoice @param {any[]} bars
 * @param {number[]} barStarts @param {number} DIV @param {number} sp */
function groupBeams(stems, multiVoice, bars, barStarts, DIV, sp) {
  let ci = 0;
  while (ci < stems.length) {
    const first = stems[ci];
    if (!first.isBeamable) { ++ci; continue; }
    // Group consecutive beamable notes in same bar & beat (or compound beat)
    const B = bars[first.bi], beatTicks = B.compound ? DIV * 1.5 : DIV * 4 / B.den;
    const beatIdx = Math.floor((first.p - barStarts[first.bi]) / beatTicks + 1e-6);
    let cj = ci;
    while (cj + 1 < stems.length) {
      const nxt = stems[cj + 1];
      const nxtBeat = Math.floor((nxt.p - barStarts[nxt.bi]) / beatTicks + 1e-6);
      if (!nxt.isBeamable || nxt.bi !== first.bi || nxtBeat !== beatIdx) break;
      if (nxt.p > stems[cj].p + stems[cj].d + 1) break; // rest gap breaks beam
      ++cj;
    }
    if (cj === ci) { ++ci; continue; }
    // Beamed group [ci .. cj]
    const grp = stems.slice(ci, cj + 1);
    const avgStemDir = multiVoice ? first.dir : (grp.reduce((a, q) => a + q.dir, 0) >= 0 ? 1 : -1);
    // Recompute stemStart/stemX cleanly with unified group direction
    for (const g of grp) {
      g.dir = avgStemDir;
      g.stemX = avgStemDir < 0 ? g.x + sp * 0.58 - 0.6 : g.x - sp * 0.58 + 0.6;
      g.stemStart = avgStemDir < 0 ? g.maxY : g.minY;
      g.idealTip = avgStemDir < 0 ? g.minY - sp * 3.1 : g.maxY + sp * 3.1;
    }
    const gA = grp[0], gZ = grp[grp.length - 1];
    const slope = clamp((gZ.idealTip - gA.idealTip) / Math.max(1, gZ.stemX - gA.stemX), -0.32, 0.32);
    let yA = gA.idealTip;
    for (const g of grp) {
      const beamYAt = yA + slope * (g.stemX - gA.stemX);
      const needed = avgStemDir < 0 ? Math.min(beamYAt, g.minY - sp * 2.75) : Math.max(beamYAt, g.maxY + sp * 2.75);
      if ((avgStemDir < 0 && needed < beamYAt) || (avgStemDir > 0 && needed > beamYAt)) yA += needed - beamYAt;
    }
    const beamAt = (/** @type {number} */ bx) => yA + slope * (bx - gA.stemX);
    for (const g of grp) {
      g.stemEnd = beamAt(g.stemX);
      g.joined = true;
    }
    first.beam = { grp, beamAt };
    ci = cj + 1;
  }
}

function chordText(/** @type {string} */ name) {
  return name.replace(/half-diminished/g, 'ø7').replace(/diminished-seventh/g, '°7')
    .replace(/dim(?:inished)?/gi, '°').replace(/^([A-G][#b]*)o(?=7|$|\/)/, '$1°')
    .replace(/#/g, '♯').replace(/([A-G])bb/g, '$1♭♭')
    .replace(/([A-G])b/g, '$1♭').replace(/b(?=\d)/g, '♭');
}

// ======================================================================= Main Engraver
/** @param {any} input @param {any} opts */
function layout(input, opts) {
  const DIV = MX()?.DIV || 24, k = opts.scale || 1, sp = opts.space || 6;
  const showFingers = opts.fingers !== false, showLyrics = opts.lyrics !== false;
  const showChords = opts.chords !== false && opts.showChords !== false;
  const showDyn = opts.dynamics !== false, showBarNums = opts.barNumbers !== false;
  const model = normalizeInput(input, opts);
  const { bars, staves } = model;
  if (!bars.length || !staves.length) return null;

  // Prepare voices per staff
  let totalTicks = 0;
  for (const b of bars) totalTicks += Math.round(b.lenBeats * DIV);
  const staffPrep = staves.map(st => ({ st, ...prepareStaffVoices(st, bars, totalTicks) }));
  const barStarts = staffPrep[0].barStarts;

  // Compute global tick columns & spacing per bar across ALL staves
  const chordNames = [];
  if (showChords) for (const q of opts.chordNames || []) {
    const tick = Math.round((q.s - model.startStep) * DIV / 4);
    chordNames.push({ tick, name: chordText(q.name) });
  }
  chordNames.sort((a, b) => a.tick - b.tick);
  let nextChord = 0;
  const barLayouts = [];
  let curX = 0;
  const padLeft0 = opts.showInitialSigInBody ? 0 : 10;
  if (!opts.wrapWidth) curX = padLeft0;

  for (let bi = 0; bi < bars.length; ++bi) {
    const B = bars[bi], s0 = barStarts[bi], barTicks = Math.round(B.lenBeats * DIV), s1 = s0 + barTicks;
    const ticks = new Set([s0, s1]);
    const names = new Map();
    while (nextChord < chordNames.length && chordNames[nextChord].tick < s1) {
      const { tick, name } = chordNames[nextChord++];
      if (tick >= s0) {
        ticks.add(tick);
        names.set(tick, name);
      }
    }
    const hasAccAt = new Map(), words = new Map();
    for (const spItem of staffPrep) {
      for (const vSegs of spItem.byBar[bi]) {
        for (const sg of vSegs) {
          ticks.add(sg.p);
          if (!sg.rest && sg.c) {
            if (showChords && spItem === staffPrep[0] && sg.p === sg.c.a) {
              const hm = sg.c.notes.find(q => q.harmony && !q.over)?.harmony;
              if (hm) {
                const suffix = hm.kind === 'minor' ? 'm' : hm.kind === 'major' ? '' : hm.kind || '';
                names.set(sg.p, chordText(hm.root + suffix + (hm.bass ? '/' + hm.bass : '')));
              }
            }
            // Check if any note in chord needs an accidental estimate for spacing
            const nCnt = sg.c.notes.length;
            if (showLyrics && sg.p === sg.c.a) for (const n of sg.c.notes) {
              if (n.w) words.set(sg.p, Math.max(words.get(sg.p) || 0, sp * (.7 + n.w.length * .56)));
            }
            if (nCnt > 1 || !spItem.st.drums) hasAccAt.set(sg.p, Math.max(hasAccAt.get(sg.p) || 0, nCnt > 1 ? 1.2 : 0.7));
          }
        }
      }
    }
    const sortedTicks = [...ticks].sort((a, b) => a - b);
    // Header width inside bar (left repeat, key/meter/clef change, or first-bar sig when in body)
    let headerW = 0;
    if (bi === 0 && opts.showInitialSigInBody) {
      headerW += sp * 5.2 + Math.abs(B.fifths || 0) * sp * 1.45 + sp * 4.5;
    } else {
      if (B.repeat?.forward) headerW += sp * 2.1;
      if (B.keyChanged) {
        const old = bars[bi - 1]?.fifths || 0;
        const count = old * B.fifths < 0 ? Math.abs(old - B.fifths)
          : Math.max(Math.abs(old), Math.abs(B.fifths));
        headerW += count * sp * 1.45 + sp;
      }
      if (B.meterChanged) headerW += sp * 3.4;
      if (B.clefChanges?.length) headerW += sp * 3.2;
    }
    const leftPad = headerW + sp * 2.2;
    const rightPad = (B.repeat?.backward ? sp * 2.2 : B.barlineRight === 'light-heavy' ? sp * 1.5 : sp * 1.1);

    const cols = /** @type {{ tick: number, x: number }[]} */ ([]);
    let lx = Math.max(leftPad, headerW + (words.get(s0) || 0));
    const onlyWholeRest = sortedTicks.length === 2 && !words.size;
    if (onlyWholeRest) {
      cols.push({ tick: s0, x: leftPad + sp * 4.2 });
      lx = leftPad + Math.max(sp * 9.5, B.lenBeats * sp * 2.4);
    } else {
      for (let ti = 0; ti < sortedTicks.length - 1; ++ti) {
        const tA = sortedTicks[ti], tB = sortedTicks[ti + 1], dtBeats = (tB - tA) / DIV;
        if (ti > 0 && hasAccAt.has(tA)) lx += sp * 1.25;
        cols.push({ tick: tA, x: lx });
        lx += Math.max(sp * (1.85 + 2.65 * Math.sqrt(Math.max(.0625, dtBeats))),
          (words.get(tA) || 0) + (words.get(tB) || 0),
          names.has(tA) ? sp * (1.4 * names.get(tA).length + .5) : 0);
      }
    }
    cols.push({ tick: s1, x: lx + rightPad });
    const w = lx + rightPad;
    barLayouts.push({ bi, B, s0, s1, w, x0: curX, x1: curX + w, headerW, leftPad, rightPad, cols, names, empty: onlyWholeRest });
    curX += w;
  }

  // Optional multi-system wrapping (for standalone SVG / renderPattern)
  const systems = /** @type {{ bars: typeof barLayouts, xOffset: number, scaleX: number, headerW: number, totalW: number }[]} */ ([]);
  if (opts.wrapWidth) {
    const maxW = opts.wrapWidth - 20;
    const sysHdrW = sp * 5.2 + Math.abs(bars[0].fifths || 0) * sp * 1.45 + sp * 4.2;
    let curSys = /** @type {typeof barLayouts} */ ([]), curSysW = sysHdrW;
    for (const bl of barLayouts) {
      if (!opts.systemWidth && curSys.length && curSysW + bl.w > maxW) {
        systems.push({ bars: curSys, xOffset: 10, scaleX: 1, headerW: sysHdrW, totalW: curSysW });
        curSys = []; curSysW = sysHdrW;
      }
      curSys.push(bl); curSysW += bl.w;
    }
    if (curSys.length) systems.push({ bars: curSys, xOffset: 10, scaleX: 1, headerW: sysHdrW, totalW: curSysW });
    // Balance the last two lines before stretching their columns.
    const prev = systems[systems.length - 2], last = systems[systems.length - 1];
    while (prev && prev.bars.length > 1) {
      const end = prev.bars[prev.bars.length - 1];
      if (last.totalW + end.w > maxW || prev.totalW - last.totalW <= end.w) break;
      prev.bars.pop();
      prev.totalW -= end.w;
      last.bars.unshift(end);
      last.totalW += end.w;
    }
    // Justify full systems
    systems.forEach((sys, si) => {
      const musicSum = sys.bars.reduce((a, b) => a + b.w, 0);
      const targetMusic = Math.max(1, maxW - sys.headerW);
      const final = opts.systemWidth ? opts.last : si === systems.length - 1;
      const short = final && sys.totalW < maxW * 2 / 3;
      const stretch = short ? 1 : targetMusic / Math.max(1, musicSum);
      let sx = sys.xOffset + sys.headerW;
      for (const bl of sys.bars) {
        bl.x0 = sx;
        bl.w *= stretch;
        bl.x1 = sx + bl.w;
        for (const c of bl.cols) c.x *= stretch;
        sx += bl.w;
      }
      sys.totalW = sx - sys.xOffset;
    });
  } else {
    systems.push({ bars: barLayouts, xOffset: 0, scaleX: 1, headerW: 0, totalW: curX });
  }

  const bodyWidth = opts.wrapWidth || Math.max(40, curX);

  const tickToX = (/** @type {number} */ tick, /** @type {number | undefined} */ barIdx = undefined) => {
    const picked = barIdx != null && barLayouts[barIdx] ? [barLayouts[barIdx]] : barLayouts;
    for (const bl of picked) {
      if (barIdx != null || tick < bl.s1 - 1e-6 || bl === barLayouts[barLayouts.length - 1]) {
        const cols = bl.cols;
        if (tick <= cols[0].tick + 1e-6) return bl.x0 + cols[0].x;
        for (let i = 1; i < cols.length; ++i) {
          if (tick <= cols[i].tick + 1e-6) {
            const t0 = cols[i - 1].tick, t1 = cols[i].tick, frac = (tick - t0) / Math.max(1e-6, t1 - t0);
            return bl.x0 + cols[i - 1].x + frac * (cols[i].x - cols[i - 1].x);
          }
        }
        return bl.x1;
      }
    }
    return 0;
  };

  // Measure in local staff coordinates first. The same segments, including
  // the final beam slopes, supply the SVG and the pointer geometry.
  const staffHeight = 4 * sp;
  let totalHeight = opts.wrapWidth && !opts.systemWidth ? 2 * sp : 0;
  const vertical = systems.map((sys, index) => {
    const names = sys.bars.flatMap(b => [...b.names]).sort((a, b) => a[0] - b[0]);
    const rows = staffPrep.map((prep, si) => {
      const st = prep.st, clef = prep.clefs[sys.bars[0].bi];
      const lines = prep.byBar[0].map((_, vi) =>
        sys.bars.flatMap(b => prep.byBar[b.bi][vi]));
      const multiVoice = lines.filter(v => v.some(sg => !sg.rest)).length > 1;
      let high = 0, low = staffHeight;
      let dyn = false, wedge = false, lyrics = false;
      const fingers = new Map();
      const stems = lines.map((line, vi) => {
        const placements = /** @type {any[]} */ ([]);
        for (const sg of line) {
          if (sg.rest) {
            if (multiVoice && !sg.measureRest) {
              if (vi % 2) low = Math.max(low, staffHeight + sp);
              else high = Math.min(high, -sp);
            }
            continue;
          }
          const { topD, midD } = clefRange(prep.clefs[sg.bi]);
          const notes = sg.c.notes.slice().sort((a, b) => a.n - b.n);
          const lead = notes[0], attack = sg.p === sg.c.a && !lead.over;
          const mapped = notes.map((/** @type {any} */ q) => {
            const [step, oct, head] = st.drums ? drumPos(q.n)
              : [q.written.step, q.written.octave, ''];
            const d = diatonicAbs(step, oct), y = (topD - d) * sp * .5;
            const accNeeded = attack && q.accidental;
            const edge = sp * (accNeeded ? 1.55 : .6);
            high = Math.min(high, y - edge);
            low = Math.max(low, y + edge);
            return { q, d, y, head, accNeeded, alter: q.written?.alter || 0,
              caut: q.written?.cautionary || q.written?.courtesy };
          });
          const avg = mapped.reduce((sum, m) => sum + m.d, 0) / mapped.length;
          const dir = multiVoice ? (vi % 2 ? 1 : -1) : (avg >= midD ? 1 : -1);
          const ys = mapped.map(m => m.y);
          const minY = Math.min(...ys), maxY = Math.max(...ys);
          const x = tickToX(sg.p, sg.bi);
          const isGrace = notes.some(q => q.grace), gScale = isGrace ? .68 : 1;
          sg.heads = { notes, mapped, dir, gScale };
          if (sg.type !== 'whole') {
            const { bi, p, d, type } = sg;
            placements.push({ bi, p, d, type, x, dir, minY, maxY, isGrace, gScale,
              isBeamable: !isGrace && type !== 'half' && type !== 'quarter',
              stemX: x - dir * (sp * .58 * gScale - .6),
              stemStart: dir < 0 ? maxY : minY,
              stemEnd: (dir < 0 ? minY : maxY) + dir * sp * 3.1 * gScale,
              tuplet: sg.tuplet || (sg.trip && { actual: 3, tup: sg.tup }),
            });
          }
          if (sg.p > sg.c.a || sg.p + sg.d < sg.c.b || lead.over || lead.on || lead.slur) {
            high = Math.min(high, minY - sp * 1.65);
            low = Math.max(low, maxY + sp * 1.65);
          }
          if (!attack) continue;
          for (const q of notes) {
            if (showFingers && !st.drums && q.fi) {
              if (!fingers.has(x)) fingers.set(x, []);
              fingers.get(x).push(q.fi);
            }
            if (showLyrics && !st.drums && (q.extender || (q.w?.trim() && !/^[*_]$/.test(q.w.trim())))) lyrics = true;
            if (showDyn && q.dy && q.dy !== '>') dyn = true;
            if (showDyn && q.wedge) wedge = true;
          }
          const arts = lead.articulations || [];
          if (arts.length || showDyn && lead.dy === '>') {
            const reach = sp * (.85 * Math.max(1, arts.length) + .85);
            if (dir < 0) low = Math.max(low, maxY + reach);
            else high = Math.min(high, minY - reach);
          }
          if (arts.includes('fermata') || lead.ornaments?.length ||
              lead.technical?.bow || lead.technical?.harmonic || lead.bend?.length) {
            high = Math.min(high, Math.min(0, minY) - sp * 3.2);
          }
        }
        groupBeams(placements, multiVoice, bars, barStarts, DIV, sp);
        for (const p of placements) {
          const tip = p.stemEnd + p.dir * sp * (p.tuplet ? 2.6 : .15);
          high = Math.min(high, tip);
          low = Math.max(low, tip);
        }
        return placements;
      });

      // Stack only the rows in use, keeping each baseline level.
      const depth = Math.max(0, ...Array.from(fingers.values(), f => f.length));
      const fingerY = st.below ? low + 2 * sp : high - .7 * sp;
      if (depth && st.below) low += (depth * 1.9 + .6) * sp;
      if (depth && !st.below) high -= (depth * 1.9 + .6) * sp;
      const wedgeY = low + 1.3 * sp;
      if (wedge) low += 2.2 * sp;
      const dynY = low + 1.95 * sp;
      if (dyn) low += 2.45 * sp;
      const lyricY = low + 1.9 * sp;
      if (lyrics) low += 2.45 * sp;

      const label = opts.wrapWidth && staves.length > 1 && st.name;
      const treble = clef.sign === 'G';
      const key = sys.bars[0].B.fifths;
      const labelY = -sp * (clef.octaveChange > 0 ? 4.6 : treble || key ? 2.1 : 1);
      const numberY = labelY - (label ? 2 * sp : 0);
      let top = label ? labelY - 1.5 * sp : treble || key ? -1.5 * sp : 0;
      if (!si && showBarNums && opts.embeddedBarNumbers) top = numberY - 1.5 * sp;
      if (clef.octaveChange > 0) top = Math.min(top, -4 * sp);
      const bottom = Math.max(low, sp * (clef.octaveChange < 0 ? 6.7 : treble ? 5.4 : 4.2));
      return { lines, multiVoice, stems, fingers, fingerY, wedgeY, dynY, lyricY,
        labelY, numberY, high, top: Math.min(top, high), bottom, y: 0 };
    });

    const first = rows[0];
    let above = first.high;
    const reserve = (/** @type {string} */ field, /** @type {number} */ spaces) => {
      if (sys.bars.some(b => b.B[field])) above -= spaces * sp;
      return above;
    };
    const repeatY = above - sp;
    if (sys.bars.some(b => b.B.repeat?.backward)) above -= 2.5 * sp;
    const endingY = reserve('ending', 2.6);
    const tempoY = above - sp;
    if (sys.bars.some(b => b.B.tempos?.length)) above -= 2.6 * sp;
    const navY = reserve('nav', 3.2) + 1.5 * sp;
    const rehearsalY = reserve('rehearsal', 3.2);
    const chordY = above - sp;
    if (names.length) above -= 2.95 * sp;
    first.top = Math.min(first.top, above);
    if (index) totalHeight += opts.systemGap ?? sp * 4;
    for (const [i, row] of rows.entries()) {
      const prev = rows[i - 1];
      if (prev) {
        row.y = prev.y + Math.max(staffHeight + (opts.gap || 0),
          prev.bottom - row.top + 1.65 * sp);
      } else {
        row.y = totalHeight + Math.max(opts.topPad || 0, sp * .65 - row.top);
      }
      totalHeight = row.y + Math.max(staffHeight + (opts.botPad || 0), row.bottom + sp * .65);
    }
    return { rows, names, chordY, endingY, tempoY, navY, repeatY, rehearsalY };
  });
  return { model, staffPrep, barStarts, totalTicks, barLayouts, systems, vertical,
    bodyWidth, totalHeight, staffHeight, tickToX, DIV, sp, k };
}

/** Engrave a ScoreDoc or a window of staves.
 * @param {any} input @param {any} [opts] */
function engrave(input, opts = {}) {
  const plan = layout(input, opts);
  if (!plan) return null;
  const { model, staffPrep, barStarts, totalTicks, barLayouts, systems, vertical,
    bodyWidth, totalHeight, staffHeight, tickToX, DIV, sp, k } = plan;
  const { bars, staves } = model;
  const fg = opts.fg || '#17191b', muted = opts.muted || '#525860';
  const accent = opts.accent || '#0b62d6';
  const showLyrics = opts.lyrics !== false, showDyn = opts.dynamics !== false;
  const showBarNums = opts.barNumbers !== false, includeSig = opts.includeSig !== false;
  const staffTopY = (/** @type {number} */ sys, /** @type {number} */ i) =>
    vertical[sys].rows[i].y;
  const topPad = staffTopY(0, 0);

  // Build SVG primitives
  const bodySvg = /** @type {string[]} */ ([]), hits = /** @type {any[]} */ ([]), tiesOut = /** @type {any[]} */ ([]), markPts = /** @type {[number, number][]} */ ([]);
  const barBoxes = /** @type {any[]} */ ([]), staffBoxes = /** @type {any[]} */ ([]);
  const selSet = new Set(Array.isArray(opts.sel) ? opts.sel : opts.sel instanceof Set ? opts.sel : []);

  // Populate staffBoxes (for system 0 / horizontal mode)
  staves.forEach((st, si) => {
    const tY = staffTopY(0, si), bY = tY + staffHeight;
    staffBoxes.push({
      staffIdx: si, partId: st.partId, trackIdx: st.trackIdx, staff: st.staffNum,
      clef: st.clef, drums: st.drums, below: st.below,
      topY: tY * k, botY: bY * k, space: sp * k,
      inkTop: (tY + vertical[0].rows[si].top) * k,
      inkBottom: (tY + vertical[0].rows[si].bottom) * k,
    });
  });

  // Render each system
  systems.forEach((sys, sysIdx) => {
    const sysTopStaffY = staffTopY(sysIdx, 0), sysBotStaffY = staffTopY(sysIdx, staves.length - 1) + staffHeight;

    const { rows, names, chordY, endingY, tempoY, navY, repeatY, rehearsalY } = vertical[sysIdx];
    // Leave room for the remaining symbols at the right edge. When
    // changes are close, move a name only far enough to clear its neighbor.
    const widths = names.map(([, text]) => .4 + .73 * text.length);
    let remaining = widths.reduce((sum, w) => sum + w, 0);
    const size = Math.min(1.95 * sp, (sys.totalW - sys.headerW) / Math.max(1, remaining));
    let left = sys.xOffset + sys.headerW;
    names.forEach(([tick, text], i) => {
      const limit = sys.xOffset + sys.totalW - remaining * size;
      // An empty bar's rest stands in its middle; the chord still belongs at the first beat.
      const bar = sys.bars.find(b => Math.abs(b.s0 - tick) < 1e-6);
      const x = clamp((bar?.empty ? bar.x0 + bar.leftPad : tickToX(tick)) - .45 * sp, left, limit);
      bodySvg.push(`<text class="chord" x="${f1(x)}" y="${f1(sysTopStaffY + chordY)}" ` +
        `fill="${fg}" font-family="system-ui,sans-serif" font-size="${f1(size)}" ` +
        `font-weight="700">${esc(text)}</text>`);
      remaining -= widths[i];
      left = x + widths[i] * size;
    });

    // Draw system staff lines
    for (let si = 0; si < staves.length; ++si) {
      const tY = staffTopY(sysIdx, si), xA = sys.xOffset, xB = sysIdx === 0 && !opts.wrapWidth ? bodyWidth : sys.xOffset + sys.totalW;
      let d = '';
      for (let li = 0; li < 5; ++li) d += `M${f1(xA)} ${f1(tY + li * sp)}H${f1(xB)}`;
      bodySvg.push(`<path class="slW" d="${d}" fill="none" stroke="${muted}" stroke-width="0.8"/>`);
    }

    // System header (in wrapWidth mode, draw brace/bracket + clef + key + time at start of each system)
    if (opts.wrapWidth) {
      const b0 = sys.bars[0].B;
      if (staves.length > 1) {
        if (model.groups.length) {
          for (const g of model.groups) {
            const gTop = staffTopY(sysIdx, Math.min(...g.staffIndices)), gBot = staffTopY(sysIdx, Math.max(...g.staffIndices)) + staffHeight;
            bodySvg.push(g.symbol === 'brace' ? drawBrace(sys.xOffset - 2, gTop, gBot, sp, fg) : drawBracket(sys.xOffset - 3, gTop, gBot, sp, fg));
          }
        } else {
          const hands = staves.length === 2 && staves[1].brace;
          bodySvg.push(hands
            ? drawBrace(sys.xOffset - 2, sysTopStaffY, sysBotStaffY, sp, fg)
            : drawBracket(sys.xOffset - 3, sysTopStaffY, sysBotStaffY, sp, fg));
        }
      }
      bodySvg.push(`<line x1="${f1(sys.xOffset)}" y1="${f1(sysTopStaffY)}" x2="${f1(sys.xOffset)}" y2="${f1(sysBotStaffY)}" stroke="${fg}" stroke-width="1.2"/>`);
      for (let si = 0; si < staves.length; ++si) {
        const st = staves[si], tY = staffTopY(sysIdx, si);
        const clef = staffPrep[si].clefs[sys.bars[0].bi], { topD } = clefRange(clef);
        if (staves.length > 1 && st.name) {
          const room = sys.headerW - sp;
          const fit = st.name.length * sp > room
            ? ` textLength="${f1(room)}" lengthAdjust="spacingAndGlyphs"` : '';
          bodySvg.push(`<text class="score-part-name" x="${f1(sys.xOffset + .4 * sp)}" ` +
            `y="${f1(tY + rows[si].labelY)}" fill="${muted}" font-family="system-ui,sans-serif" ` +
            `font-size="${f1(sp * 1.55)}" font-weight="600"${fit}>${esc(st.name)}</text>`);
        }
        let hx = sys.xOffset + sp * 2.2;
        // The editor loads the bundled music font. Standalone SVG files
        // keep vector clefs so they remain portable without a font install.
        if (opts.musicFont && !st.drums && !clef.octaveChange) {
          const glyph = clef.sign === 'F' ? '\ue062' : clef.sign === 'C' ? '\ue05c' : '\ue050';
          const cy = tY + sp * (5 - clef.line);
          bodySvg.push(`<text class="sc-clef" x="${f1(hx)}" y="${f1(cy)}" ` +
            `text-anchor="middle" font-size="${sp * 4}">${glyph}</text>`);
        } else bodySvg.push(drawClef(clef, hx, tY, sp, fg));
        hx += sp * 2.8;
        for (const kp of keySigPositions(st.drums ? 0 : b0.fifths || 0, clef)) {
          bodySvg.push(drawAccidental(hx, tY + (topD - kp.d) * sp * 0.5, kp.alter, sp, fg, false));
          hx += sp * 1.35;
        }
        if (sysIdx === 0 && (!opts.barOffset || opts.showMeter) || b0.meterChanged) {
          hx += sp * 0.8;
          if (b0.symbol === 'common' || b0.symbol === 'cut') {
            bodySvg.push(`<text x="${f1(hx)}" y="${f1(tY + 3.1 * sp)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(3.6 * sp)}" font-weight="700" text-anchor="middle">${b0.symbol === 'cut' ? '₵' : 'C'}</text>`);
          } else {
            bodySvg.push(`<text x="${f1(hx)}" y="${f1(tY + 1.85 * sp)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(2.6 * sp)}" font-weight="800" text-anchor="middle">${b0.num}</text>`
              + `<text x="${f1(hx)}" y="${f1(tY + 3.85 * sp)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(2.6 * sp)}" font-weight="800" text-anchor="middle">${b0.den}</text>`);
          }
        }
      }
    }

    // Track ending roof spans across bars in this system
    let endStart = /** @type {any} */ (null);
    const flushEnding = (/** @type {number} */ endX, /** @type {boolean} */ stopHook) => {
      if (!endStart) return;
      const ey = sysTopStaffY + endingY, eh = sp * 1.8, xA = endStart.x0, xB = endX;
      const lbl = endStart.numbers.map((/** @type {number} */ n) => n + '.').join(', ');
      let path = `M${f1(xA)} ${f1(ey + eh)}V${f1(ey)}H${f1(xB)}`;
      if (stopHook) path += `V${f1(ey + eh)}`;
      bodySvg.push(`<g class="score-ending" data-bar="${endStart.barIndex}" data-ending="${esc(lbl)}" pointer-events="bounding-box"><path d="${path}" fill="none" stroke="${fg}" stroke-width="1.2"/><text x="${f1(xA + sp * 0.55)}" y="${f1(ey + sp * 1.55)}" fill="${fg}" font-family="system-ui,sans-serif" font-size="${f1(sp * 1.65)}" font-weight="700">${esc(lbl)}</text></g>`);
      endStart = null;
    };

    // Draw bar headers, barlines, repeats, endings, navigation, rehearsal, tempo
    for (let li = 0; li < sys.bars.length; ++li) {
      const bl = sys.bars[li], B = bl.B, prevB = li > 0 ? sys.bars[li - 1].B : null;
      barBoxes.push({ barIndex: B.barIndex, number: B.number, x0: bl.x0 * k, x1: bl.x1 * k, beat0: B.beatOffset, lenBeats: B.lenBeats, num: B.num, den: B.den, fifths: B.fifths, minor: B.minor, repeat: B.repeat, ending: B.ending, nav: B.nav, rehearsal: B.rehearsal });

      if (showBarNums && opts.embeddedBarNumbers && (!opts.wrapWidth || !li)) {
        const x = opts.wrapWidth ? sys.xOffset + sp * 2.2 : bl.x0 + sp * 2;
        const y = sysTopStaffY + rows[0].numberY;
        bodySvg.push(`<text class="bn" x="${f1(x)}" y="${f1(y)}" fill="${muted}" ` +
          `text-anchor="middle" font-family="system-ui,sans-serif" ` +
          `font-size="${f1(sp * 1.6)}" font-weight="600">${esc(B.number)}</text>`);
      }

      // Rehearsal mark
      if (B.rehearsal) {
        const rx = bl.x0 + 4, ry = sysTopStaffY + rehearsalY;
        const rw = Math.max(sp * 2.8, B.rehearsal.length * sp * 1.3 + sp * 1.2);
        bodySvg.push(`<g class="score-rehearsal" data-bar="${B.barIndex}" pointer-events="bounding-box"><rect x="${f1(rx)}" y="${f1(ry)}" width="${f1(rw)}" height="${f1(sp * 2.5)}" rx="2" fill="none" stroke="${fg}" stroke-width="1.2"/><text x="${f1(rx + rw / 2)}" y="${f1(ry + sp * 1.85)}" fill="${fg}" font-family="system-ui,sans-serif" font-size="${f1(sp * 1.7)}" font-weight="700" text-anchor="middle">${esc(B.rehearsal)}</text></g>`);
      }

      // Navigation symbols (Segno, Coda, D.C., D.S., To Coda, Fine)
      if (B.nav) {
        const ny = sysTopStaffY + navY;
        let nx = bl.x0 + sp * 1.5;
        if (B.nav.segno) { bodySvg.push(`<g class="score-nav" data-bar="${B.barIndex}" data-nav="segno">${drawSegno(nx, ny, sp, fg)}</g>`); nx += sp * 3; }
        if (B.nav.coda) { bodySvg.push(`<g class="score-nav" data-bar="${B.barIndex}" data-nav="coda">${drawCoda(nx, ny, sp, fg)}</g>`); nx += sp * 3; }
        for (const [key, lbl] of [['dacapo', 'D.C.'], ['dalsegno', 'D.S.'], ['tocoda', 'To Coda'], ['fine', 'Fine']]) {
          if (B.nav[key]) {
            bodySvg.push(`<text class="score-nav" data-bar="${B.barIndex}" data-nav="${key}" x="${f1(bl.x1 - sp * 0.8)}" y="${f1(ny + sp * 0.4)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.8)}" font-style="italic" font-weight="700" text-anchor="end">${lbl}</text>`);
          }
        }
      }

      // Tempo marks in this bar
      for (const tp of B.tempos || []) {
        const tx = bl.x0 + sp * 1.8, ty = sysTopStaffY + tempoY;
        if (tp.text) bodySvg.push(`<text x="${f1(tx)}" y="${f1(ty)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.75)}" font-style="italic" font-weight="700">${esc(tp.text)}</text>`);
        else bodySvg.push(`<text x="${f1(tx)}" y="${f1(ty)}" fill="${fg}" font-family="system-ui,sans-serif" font-size="${f1(sp * 1.65)}" font-weight="700">\u2669 = ${Math.round(tp.bpm)}</text>`);
      }

      // Mid-bar key/meter/clef changes at start of bar
      if ((!opts.wrapWidth || li) && (B.keyChanged || B.meterChanged || B.clefChanges?.length)) {
        for (let si = 0; si < staves.length; ++si) {
          const st = staves[si], tY = staffTopY(sysIdx, si);
          const clef = staffPrep[si].clefs[bl.bi], { topD } = clefRange(clef);
          let hx = bl.x0 + (B.repeat?.forward ? sp * 2.5 : sp * 1.2);
          if (B.keyChanged && !st.drums) {
            const oldPos = keySigPositions(prevB ? prevB.fifths : 0, clef), newPos = keySigPositions(B.fifths || 0, clef);
            const kept = new Set(newPos.map(x => x.step + ':' + x.alter));
            for (const op of oldPos) {
              if (!kept.has(op.step + ':' + op.alter)) {
                bodySvg.push(drawAccidental(hx, tY + (topD - op.d) * sp * 0.5, 0, sp, fg, false));
                hx += sp * 1.25;
              }
            }
            for (const np of newPos) {
              bodySvg.push(drawAccidental(hx, tY + (topD - np.d) * sp * 0.5, np.alter, sp, fg, false));
              hx += sp * 1.3;
            }
          }
          if (B.meterChanged) {
            hx += sp * 0.6;
            bodySvg.push(`<text x="${f1(hx)}" y="${f1(tY + 1.85 * sp)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(2.5 * sp)}" font-weight="800" text-anchor="middle">${B.num}</text>`
              + `<text x="${f1(hx)}" y="${f1(tY + 3.85 * sp)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(2.5 * sp)}" font-weight="800" text-anchor="middle">${B.den}</text>`);
            hx += sp * 2.4;
          }
          const cc = (B.clefChanges || []).find((/** @type {any} */ c) => (!c.partId || c.partId === st.partId) && (c.staff || 1) === st.staffNum);
          if (cc) {
            const nc = normClef(cc);
            bodySvg.push(drawClef(nc, hx + sp * 1.1, tY, sp, fg));
          }
        }
      }

      // Left forward repeat barline
      if (B.repeat?.forward) {
        const rx = bl.x0 + 1;
        for (const [yA, yB] of barlineSpans(sysIdx, staves, model.groups, staffTopY, staffHeight)) {
          bodySvg.push(`<line x1="${f1(rx)}" y1="${f1(yA)}" x2="${f1(rx)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="${f2(sp * 0.45)}"/>`
            + `<line x1="${f1(rx + sp * 0.65)}" y1="${f1(yA)}" x2="${f1(rx + sp * 0.65)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="1"/>`);
        }
        for (let si = 0; si < staves.length; ++si) {
          const tY = staffTopY(sysIdx, si);
          bodySvg.push(`<circle cx="${f1(rx + sp * 1.35)}" cy="${f1(tY + 1.5 * sp)}" r="${f2(sp * 0.24)}" fill="${fg}"/><circle cx="${f1(rx + sp * 1.35)}" cy="${f1(tY + 2.5 * sp)}" r="${f2(sp * 0.24)}" fill="${fg}"/>`);
        }
      }

      // Volta ending span
      if (B.ending) {
        const nums = B.ending.numbers || [1];
        if (!endStart || JSON.stringify(endStart.numbers) !== JSON.stringify(nums)) {
          if (endStart) flushEnding(bl.x0, false);
          endStart = { barIndex: B.barIndex, numbers: nums, x0: bl.x0 + 2 };
        }
        if (B.ending.type === 'stop' || B.ending.type === 'discontinue' || li === sys.bars.length - 1) {
          flushEnding(bl.x1 - 2, B.ending.type === 'stop');
        }
      } else if (endStart) {
        flushEnding(bl.x0, false);
      }

      // Right barline (regular / double / final / backward repeat)
      const bx = bl.x1;
      const spans = barlineSpans(sysIdx, staves, model.groups, staffTopY, staffHeight);
      if (B.repeat?.backward) {
        for (const [yA, yB] of spans) {
          bodySvg.push(`<line x1="${f1(bx - sp * 0.65)}" y1="${f1(yA)}" x2="${f1(bx - sp * 0.65)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="1"/>`
            + `<line x1="${f1(bx)}" y1="${f1(yA)}" x2="${f1(bx)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="${f2(sp * 0.45)}"/>`);
        }
        for (let si = 0; si < staves.length; ++si) {
          const tY = staffTopY(sysIdx, si);
          bodySvg.push(`<circle cx="${f1(bx - sp * 1.35)}" cy="${f1(tY + 1.5 * sp)}" r="${f2(sp * 0.24)}" fill="${fg}"/><circle cx="${f1(bx - sp * 1.35)}" cy="${f1(tY + 2.5 * sp)}" r="${f2(sp * 0.24)}" fill="${fg}"/>`);
        }
        if ((B.repeat.times || 2) >= 2) {
          bodySvg.push(`<text class="score-repeat" data-bar="${B.barIndex}" ` +
            `data-times="${B.repeat.times || 2}" x="${f1(bx - sp * 0.3)}" ` +
            `y="${f1(sysTopStaffY + repeatY)}" fill="${fg}" font-family="system-ui,sans-serif" ` +
            `font-size="${f1(sp * 1.65)}" font-weight="700" ` +
            `text-anchor="end">\u00d7${B.repeat.times || 2}</text>`);
        }
      } else if (B.barlineRight === 'light-heavy') {
        for (const [yA, yB] of spans) {
          bodySvg.push(`<line x1="${f1(bx - sp * 0.65)}" y1="${f1(yA)}" x2="${f1(bx - sp * 0.65)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="1"/>`
            + `<line x1="${f1(bx)}" y1="${f1(yA)}" x2="${f1(bx)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="${f2(sp * 0.45)}"/>`);
        }
      } else if (B.barlineRight === 'light-light' || B.barlineRight === 'double') {
        for (const [yA, yB] of spans) {
          bodySvg.push(`<line x1="${f1(bx - sp * 0.45)}" y1="${f1(yA)}" x2="${f1(bx - sp * 0.45)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="1"/>`
            + `<line x1="${f1(bx)}" y1="${f1(yA)}" x2="${f1(bx)}" y2="${f1(yB)}" stroke="${fg}" stroke-width="1"/>`);
        }
      } else {
        for (const [yA, yB] of spans) {
          bodySvg.push(`<line x1="${f1(bx)}" y1="${f1(yA)}" x2="${f1(bx)}" y2="${f1(yB)}" stroke="${muted}" stroke-width="1"/>`);
        }
      }
    }

    // Draw musical content per staff inside this system
    for (let si = 0; si < staves.length; ++si) {
      const prep = staffPrep[si], st = prep.st, tY = staffTopY(sysIdx, si);
      const row = rows[si], { lines, multiVoice } = row;
      /** @type {any[]} */
      const openSlurs = []; // track active slurs in this staff/system
      /** @type {any[]} */
      const openWedges = []; // track crescendo/diminuendo hairpins
      const prevSegByNote = new Map(); // track tied note segments for drawing tie curves


      lines.forEach((sysSegs, vi) => {
        const chordPlacements = row.stems[vi];
        let lastDyn = '';
        /** @type {number | null} */
        let extX = null;
        /** @type {number | null} */
        let extEnd = null;
        const flushExt = (/** @type {number | null} */ endX) => {
          if (extX == null) return;
          const x2 = endX != null ? endX : extEnd;
          if (x2 != null && x2 > extX + sp * 0.4) {
            bodySvg.push(`<line class="score-extender" x1="${f1(extX)}" y1="${f1(tY + row.lyricY + 1)}" x2="${f1(x2)}" y2="${f1(tY + row.lyricY + 1)}" stroke="${fg}" stroke-width="0.95"/>`);
          }
          extX = null; extEnd = null;
        };

        for (let siSeg = 0; siSeg < sysSegs.length; ++siSeg) {
          const sg = sysSegs[siSeg], B = bars[sg.bi];
          const { topD, botD } = clefRange(prep.clefs[sg.bi]);
          const x = tickToX(sg.p, sg.bi);
          if (sg.rest) {
            const expAttr = sg.explicit ? ' data-explicit="1"' : '';
            if (sg.measureRest) {
              const bl = sys.bars.find(b => b.bi === sg.bi), rx = bl ? (bl.x0 + bl.x1) / 2 : x;
              bodySvg.push(`<g class="score-rest" data-bar="${B.barIndex}" data-staff="${si}" data-voice="${vi + 1}" data-beat="${f2(B.beatOffset)}" data-dur="${f2(B.lenBeats)}"${expAttr} pointer-events="bounding-box"><rect x="${f1(rx - sp)}" y="${f1(tY)}" width="${f1(sp * 2)}" height="${f1(staffHeight)}" fill="transparent" stroke="none" pointer-events="all"/>${drawRest(rx, tY, 'whole', 0, sp, fg, 0)}</g>`);
              hits.push({ kind: 'rest', x: (rx - sp) * k, y: tY * k, w: sp * 2 * k, h: staffHeight * k, cx: rx * k, cy: (tY + 2 * sp) * k, barIndex: B.barIndex, staffIdx: si, voice: vi + 1, beat: B.beatOffset, dur: B.lenBeats, ...(sg.explicit ? { explicit: true } : {}) });
            } else {
              const vShift = multiVoice ? (vi % 2 === 0 ? -1 : 1) : 0;
              bodySvg.push(`<g class="score-rest" data-bar="${B.barIndex}" data-staff="${si}" data-voice="${vi + 1}" data-beat="${f2(B.beatOffset + (sg.p - barStarts[sg.bi]) / DIV)}" data-dur="${f2(sg.d / DIV)}"${expAttr} pointer-events="bounding-box"><rect x="${f1(x - sp)}" y="${f1(tY + vShift * sp)}" width="${f1(sp * 2)}" height="${f1(staffHeight)}" fill="transparent" stroke="none" pointer-events="all"/>${drawRest(x, tY, sg.type, sg.dot, sp, fg, vShift)}</g>`);
              hits.push({ kind: 'rest', x: (x - sp) * k, y: (tY + vShift * sp) * k, w: sp * 2 * k, h: staffHeight * k, cx: x * k, cy: (tY + (2 + vShift) * sp) * k, barIndex: B.barIndex, staffIdx: si, voice: vi + 1, beat: B.beatOffset + (sg.p - barStarts[sg.bi]) / DIV, dur: sg.d / DIV, ...(sg.explicit ? { explicit: true } : {}) });
            }
            continue;
          }

          const c = sg.c, { notes: chordNotes, mapped, dir, gScale } = sg.heads;
          const stopT = sg.p > c.a || chordNotes[0].over, startT = sg.p + sg.d < c.b || chordNotes[0].on;
          const rx = sp * 0.58 * gScale;

          // Record time-map mark
          const markAt = model.stepUnit ? (model.startStep + sg.p / (DIV / 4)) : (B.beatOffset + (sg.p - barStarts[sg.bi]) / DIV);
          markPts.push([markAt, x * k]);

          // Boundary ties for S88ScoreWindow compatibility
          if (sg.p === 0 && chordNotes[0].over) {
            for (const q of chordNotes) if (q.over) tiesOut.push({ n: q.n, side: 'in', at: model.startStep, staff: si });
          }
          if (sg.p + sg.d >= totalTicks) {
            for (const q of chordNotes) if (q.on) tiesOut.push({ n: q.n, side: 'out', at: model.startStep + sg.p / (DIV / 4), staff: si });
          }

          // Second-interval horizontal chord head offsets
          let headOff = mapped.map(() => 0);
          if (mapped.length > 1) {
            if (dir < 0) {
              for (let i = 1; i < mapped.length; ++i) {
                if (mapped[i].d - mapped[i - 1].d <= 1 && headOff[i - 1] === 0) headOff[i] = rx * 1.9;
              }
            } else {
              for (let i = mapped.length - 2; i >= 0; --i) {
                if (mapped[i + 1].d - mapped[i].d <= 1 && headOff[i + 1] === 0) headOff[i] = -rx * 1.9;
              }
            }
          }

          // Accidental horizontal collision packing (sorted top-to-bottom)
          const accItems = mapped.filter(m => m.accNeeded).slice().sort((a, b) => a.d - b.d).reverse();
          /** @type {number[][]} */
          const accCols = [];
          const accPos = new Map();
          const minHeadX = Math.min(...headOff) - rx;
          for (const am of accItems) {
            let colIdx = 0;
            while (colIdx < accCols.length && accCols[colIdx].some(oy => Math.abs(oy - am.y) < sp * 2.15)) ++colIdx;
            if (!accCols[colIdx]) accCols[colIdx] = [];
            accCols[colIdx].push(am.y);
            accPos.set(am, x + minHeadX - sp * (0.95 + colIdx * 1.35));
          }

          const s0Val = chordNotes[0].origS0 ?? (model.startStep + c.a / (DIV / 4));
          const s1Val = chordNotes[0].origS1 ?? (model.startStep + c.b / (DIV / 4));
          // Draw chord noteheads + ledger lines + accidentals + dots inside .score-note
          const maxHeadOff = Math.max(...headOff);
          let minY = Infinity, maxY = -Infinity;
          mapped.forEach((m, mi) => {
            const q = m.q, nx = x + headOff[mi], ny = tY + m.y;
            minY = Math.min(minY, ny); maxY = Math.max(maxY, ny);
            const noteKey = `${st.partId}:${si}:${B.barIndex}:${q.step ?? sg.p}:${q.n}`;
            const isSel = selSet.has(noteKey) || (q.noteIdx != null && selSet.has(`${q.trackIdx}:${q.noteIdx}`));
            const beatVal = B.beatOffset + (sg.p - barStarts[sg.bi]) / DIV;
            const isPlay = opts.playBeat != null && opts.playBeat >= beatVal - 0.01 && opts.playBeat < beatVal + sg.d / DIV - 0.01;
            const colAttr = isPlay || isSel ? accent : 'currentColor';
            const cls = 'score-note' + (isSel ? ' sel' : '') + (isPlay ? ' lit' : '');
            // Note: keep `class="score-note" data-s0="..." data-s1="..."` adjacent when neither sel nor lit so legacy test regex matches!
            const dataAttrs = `data-s0="${f2(s0Val)}" data-s1="${f2(s1Val)}" data-bar="${B.barIndex}" data-staff="${si + 1}" data-voice="${vi + 1}" data-pitch="${q.n}" data-beat="${f2(beatVal)}" data-dur="${f2(sg.d / DIV)}"`
              + (q.step != null ? ` data-step="${q.step}"` : '') + (q.noteIdx != null ? ` data-note="${q.noteIdx}"` : '')
              + (q.trackIdx != null ? ` data-track="${q.trackIdx}"` : '') + (st.partId ? ` data-part="${esc(st.partId)}"` : '');

            let gInner = `<rect x="${f1(nx - rx - 2)}" y="${f1(ny - sp * 0.55)}" width="${f1(rx * 2 + 4)}" height="${f1(sp * 1.1)}" fill="transparent" stroke="none" pointer-events="all"/>`;
            // Ledger lines
            if (m.d > topD) {
              for (let ld = topD + 2; ld <= m.d; ld += 2) {
                const ly = tY + (topD - ld) * sp * 0.5;
                gInner += `<line x1="${f1(nx - rx - sp * 0.45)}" y1="${f1(ly)}" x2="${f1(nx + rx + sp * 0.45)}" y2="${f1(ly)}" stroke="${muted}" stroke-width="0.9"/>`;
              }
            } else if (m.d < botD) {
              for (let ld = botD - 2; ld >= m.d; ld -= 2) {
                const ly = tY + (topD - ld) * sp * 0.5;
                gInner += `<line x1="${f1(nx - rx - sp * 0.45)}" y1="${f1(ly)}" x2="${f1(nx + rx + sp * 0.45)}" y2="${f1(ly)}" stroke="${muted}" stroke-width="0.9"/>`;
              }
            }
            // Accidental
            if (m.accNeeded) gInner += drawAccidental(accPos.get(m), ny, m.alter, sp, colAttr, m.caut);
            // Notehead
            gInner += drawNotehead(nx, ny, sg.type, m.head, sp, colAttr, gScale);
            // Dots (avoid colliding with staff lines)
            for (let di = 0; di < (sg.dot || 0); ++di) {
              const dyDot = (Math.abs(m.d) % 2 === 0) ? -sp * 0.42 : 0;
              const dxDot = x + maxHeadOff + rx + sp * (0.55 + di * 0.55);
              gInner += `<circle cx="${f1(dxDot)}" cy="${f1(ny + dyDot)}" r="${f2(sp * 0.17 * gScale)}" fill="${colAttr}"/>`;
            }
            // Internal ties from previous segment of same note
            if (stopT) {
              const prev = prevSegByNote.get(q);
              if (prev) {
                const tieDir = mapped.length > 1 ? (mi < mapped.length / 2 ? 1 : -1) : -dir;
                const x1 = prev.x + rx * 0.5, x2 = nx - rx * 0.5, yMid = (prev.y + ny) / 2 + tieDir * sp * 1.1;
                bodySvg.push(`<path class="score-tie" d="M${f1(x1)} ${f1(prev.y + tieDir * sp * 0.35)}Q${f1((x1 + x2) / 2)} ${f1(yMid)} ${f1(x2)} ${f1(ny + tieDir * sp * 0.35)}" fill="none" stroke="${fg}" stroke-width="1.35"/>`);
              }
            }
            if (startT) prevSegByNote.set(q, { x: nx, y: ny });
            // At a line break each half of a tie belongs to its own staff.
            const first = sys.bars[0], last = sys.bars[sys.bars.length - 1];
            const incoming = sg.p === first.s0 && (q.over || c.a < sg.p);
            const outgoing = sg.p + sg.d === last.s1 && (q.on || c.b > last.s1);
            for (const side of [-1, 1]) {
              if (side < 0 ? !incoming : !outgoing) continue;
              const x1 = nx + side * rx, x2 = side < 0 ? first.x0 : last.x1 - 2;
              const y = ny - dir * sp * .6;
              const arc = `M${f1(x1)} ${f1(y)} Q${f1((x1+x2)/2)} ${f1(y-dir*sp)} ${f1(x2)} ${f1(y)}`;
              bodySvg.push(`<path class="score-tie" d="${arc}" fill="none" stroke="${fg}" stroke-width="1.2"/>`);
            }

            bodySvg.push(`<g class="${cls}" ${dataAttrs} pointer-events="bounding-box">${gInner}</g>`);
            hits.push({ kind: 'note', x: (nx - rx - 3) * k, y: (ny - sp * 0.55) * k, w: (rx * 2 + 6) * k, h: sp * 1.1 * k, cx: nx * k, cy: ny * k, barIndex: B.barIndex, staffIdx: si, partId: st.partId, trackIdx: q.trackIdx, step: q.step, noteIdx: q.noteIdx, voice: vi + 1, staff: st.staffNum, beat: beatVal, dur: sg.d / DIV, pitch: q.n });
          });

          // Dynamics & hairpins
          if (showDyn && !stopT) {
            const dy = chordNotes.find((/** @type {any} */ q) => q.dy)?.dy;
            if (dy === '>') {
              const ay = dir < 0 ? maxY + sp * 1.2 : minY - sp * 1.2;
              bodySvg.push(`<path d="M${f1(x - sp * 0.65)} ${f1(ay - sp * 0.35)}L${f1(x + sp * 0.65)} ${f1(ay)}L${f1(x - sp * 0.65)} ${f1(ay + sp * 0.35)}" fill="none" stroke="${fg}" stroke-width="1.3"/>`);
            } else if (dy && dy !== lastDyn) {
              lastDyn = dy;
              bodySvg.push(`<text class="score-dyn" x="${f1(x)}" y="${f1(tY + row.dynY)}" ` +
                `fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.95)}" ` +
                `font-style="italic" font-weight="700" text-anchor="middle">${esc(dy)}</text>`);
            }
            const wg = chordNotes.find((/** @type {any} */ q) => q.wedge)?.wedge;
            if (wg) {
              if (wg.type === 'crescendo' || wg.type === 'diminuendo') {
                openWedges.push({ type: wg.type, number: wg.number || 1, x });
              } else if (wg.type === 'stop') {
                const idx = openWedges.findIndex(w => w.number === (wg.number || 1));
                if (idx >= 0) {
                  const w0 = openWedges.splice(idx, 1)[0], wy = tY + row.wedgeY, spread = sp * 0.75;
                  if (w0.type === 'crescendo') {
                    bodySvg.push(`<path class="score-wedge" d="M${f1(x)} ${f1(wy - spread)}L${f1(w0.x)} ${f1(wy)}L${f1(x)} ${f1(wy + spread)}" fill="none" stroke="${fg}" stroke-width="1.2"/>`);
                  } else {
                    bodySvg.push(`<path class="score-wedge" d="M${f1(w0.x)} ${f1(wy - spread)}L${f1(x)} ${f1(wy)}L${f1(w0.x)} ${f1(wy + spread)}" fill="none" stroke="${fg}" stroke-width="1.2"/>`);
                  }
                }
              }
            }
          }

          // Articulations & ornaments & technical & bends
          if (!stopT) {
            const artList = chordNotes[0].articulations || [];
            const artY = dir < 0 ? maxY + sp * 0.95 : minY - sp * 0.95;
            let aOff = 0;
            for (const art of artList) {
              const ay = artY + (dir < 0 ? aOff : -aOff);
              if (art === 'staccato') bodySvg.push(`<circle cx="${f1(x)}" cy="${f1(ay)}" r="${f2(sp * 0.22)}" fill="${fg}"/>`);
              else if (art === 'staccatissimo') bodySvg.push(`<polygon points="${f1(x)},${f1(ay)} ${f1(x - sp * 0.25)},${f1(ay - dir * sp * 0.65)} ${f1(x + sp * 0.25)},${f1(ay - dir * sp * 0.65)}" fill="${fg}"/>`);
              else if (art === 'accent') bodySvg.push(`<path d="M${f1(x - sp * 0.6)} ${f1(ay - sp * 0.32)}L${f1(x + sp * 0.6)} ${f1(ay)}L${f1(x - sp * 0.6)} ${f1(ay + sp * 0.32)}" fill="none" stroke="${fg}" stroke-width="1.2"/>`);
              else if (art === 'strong-accent' || art === 'marcato') bodySvg.push(`<path d="M${f1(x - sp * 0.4)} ${f1(ay + sp * 0.35)}L${f1(x)} ${f1(ay - sp * 0.45)}L${f1(x + sp * 0.4)} ${f1(ay + sp * 0.35)}" fill="none" stroke="${fg}" stroke-width="1.3"/>`);
              else if (art === 'tenuto') bodySvg.push(`<line x1="${f1(x - sp * 0.6)}" y1="${f1(ay)}" x2="${f1(x + sp * 0.6)}" y2="${f1(ay)}" stroke="${fg}" stroke-width="1.3"/>`);
              else if (art === 'fermata') {
                const fy = Math.min(tY - sp * 1.2, minY - sp * 1.4);
                bodySvg.push(`<path d="M${f1(x - sp * 1.1)} ${f1(fy)}A${f1(sp * 1.1)} ${f1(sp * 0.95)} 0 0 1 ${f1(x + sp * 1.1)} ${f1(fy)}" fill="none" stroke="${fg}" stroke-width="1.2"/><circle cx="${f1(x)}" cy="${f1(fy - sp * 0.2)}" r="${f2(sp * 0.2)}" fill="${fg}"/>`);
              }
              aOff += sp * 0.85;
            }
            const tech = chordNotes[0].technical;
            if (tech?.bow) {
              const by = Math.min(tY - sp * 1.3, minY - sp * 1.5);
              if (tech.bow === 'up') bodySvg.push(`<path d="M${f1(x - sp * 0.45)} ${f1(by - sp * 0.7)}L${f1(x)} ${f1(by + sp * 0.25)}L${f1(x + sp * 0.45)} ${f1(by - sp * 0.7)}" fill="none" stroke="${fg}" stroke-width="1.2"/>`);
              else bodySvg.push(`<path d="M${f1(x - sp * 0.5)} ${f1(by + sp * 0.2)}V${f1(by - sp * 0.7)}H${f1(x + sp * 0.5)}V${f1(by + sp * 0.2)}" fill="none" stroke="${fg}" stroke-width="1.3"/>`);
            }
            if (tech?.harmonic) {
              bodySvg.push(`<circle cx="${f1(x)}" cy="${f1(Math.min(tY - sp * 1.2, minY - sp * 1.3))}" r="${f2(sp * 0.36)}" fill="none" stroke="${fg}" stroke-width="1.1"/>`);
            }
            const ornList = chordNotes[0].ornaments || [];
            for (const orn of ornList) {
              const oy = Math.min(tY - sp * 1.2, minY - sp * 1.5);
              const sym = orn === 'trill-mark' || orn === 'trill' ? 'tr' : orn === 'turn' ? '\u223d' : '\u223e';
              bodySvg.push(`<text x="${f1(x)}" y="${f1(oy)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.8)}" font-style="italic" font-weight="700" text-anchor="middle">${sym}</text>`);
            }
            const bendPts = chordNotes[0].bend;
            if (Array.isArray(bendPts) && bendPts.length >= 2) {
              const peak = Math.max(...bendPts.filter((_, idx) => idx % 2 === 1).map(Math.abs));
              if (peak > 0.1) {
                bodySvg.push(`<path d="M${f1(x + rx + 2)} ${f1(minY)}Q${f1(x + rx + sp * 1.2)} ${f1(minY)} ${f1(x + rx + sp * 1.2)} ${f1(minY - sp * 1.6)}" fill="none" stroke="${fg}" stroke-width="1.1"/><text x="${f1(x + rx + sp * 1.3)}" y="${f1(minY - sp * 1.9)}" fill="${fg}" font-family="system-ui,sans-serif" font-size="${f1(sp * 1.3)}" text-anchor="middle">${f1(peak)}</text>`);
              }
            }
          }

          // Lyrics beneath staff (including vocal extender lines)
          if (showLyrics && !stopT && !st.drums) {
            const word = chordNotes.map((/** @type {any} */ q) => (q.w || '').trim()).find(Boolean);
            const ext = chordNotes.map((/** @type {{ extender?: string }} */ q) => q.extender || '').find(Boolean);
            if (ext !== 'continue' && ext !== 'stop') flushExt(null);
            if (word && word !== '*' && word !== '_') {
              const lx = x;
              bodySvg.push(`<text class="score-lyric" x="${f1(lx)}" y="${f1(tY + row.lyricY)}" ` +
                `fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.85)}" ` +
                `text-anchor="middle">${esc(word)}</text>`);
            }
            if (ext === 'start') {
              const wHalf = word ? word.length * sp * 0.62 + sp * 0.55 : rx + sp * 0.35;
              extX = x + wHalf;
              extEnd = null;
            } else if (ext === 'continue' || ext === 'stop') {
              if (extX == null) {
                const bl0 = sys.bars.find(b => b.bi === sg.bi);
                extX = bl0 ? Math.min(x - rx, bl0.x0 + sp * 0.6) : x - rx;
              }
              extEnd = x + rx;
              if (ext === 'stop') flushExt(Math.max((extX ?? x) + sp * 1.2, extEnd ?? x));
            }
          }

          // Slurs tracking
          if (!stopT && chordNotes[0].slur?.length) {
            for (const sl of chordNotes[0].slur) {
              const num = sl.number || 1;
              if (sl.type === 'start') openSlurs.push({ number: num, x, y: dir < 0 ? maxY + sp * 0.7 : minY - sp * 0.7, dir: sl.placement === 'above' ? -1 : sl.placement === 'below' ? 1 : -dir });
              else if (sl.type === 'stop') {
                const idx = openSlurs.findIndex(o => o.number === num);
                if (idx >= 0) {
                  const sA = openSlurs.splice(idx, 1)[0], y2 = dir < 0 ? maxY + sp * 0.7 : minY - sp * 0.7;
                  const ym = (sA.y + y2) / 2 + sA.dir * sp * 1.7;
                  bodySvg.push(`<path class="score-slur" d="M${f1(sA.x)} ${f1(sA.y)}Q${f1((sA.x + x) / 2)} ${f1(ym)} ${f1(x)} ${f1(y2)}" fill="none" stroke="${fg}" stroke-width="1.45"/>`);
                }
              }
            }
          }
        }
        if (extX != null) {
          const lastBar = sys.bars[sys.bars.length - 1];
          const sysRight = (lastBar ? lastBar.x1 : extX) - sp * 0.4;
          flushExt(Math.max(extX + sp * 1.2, extEnd ?? sysRight, sysRight));
        }

        // Stem positions are relative to the staff until painting.
        for (const first of chordPlacements) {
          const stemEnd = tY + first.stemEnd;
          if (!first.joined) {
            // Standalone stem + optional flags + grace slash
            bodySvg.push(`<line x1="${f1(first.stemX)}" y1="${f1(tY + first.stemStart)}" ` +
              `x2="${f1(first.stemX)}" y2="${f1(stemEnd)}" stroke="${fg}" ` +
              `stroke-width="${f2(1.15 * first.gScale)}"/>`);
            const fCount = first.type === '32nd' ? 3 : first.type === '16th' ? 2 : first.type === 'eighth' ? 1 : 0;
            if (fCount) bodySvg.push(drawFlag(first.stemX, stemEnd, first.dir, fCount, sp, fg, first.gScale));
            if (first.isGrace) {
              bodySvg.push(`<line x1="${f1(first.stemX - sp * 0.5)}" ` +
                `y1="${f1(stemEnd + first.dir * sp * 0.6)}" x2="${f1(first.stemX + sp * 0.85)}" ` +
                `y2="${f1(stemEnd - first.dir * sp * 0.35)}" stroke="${fg}" stroke-width="1"/>`);
            }
            continue;
          }
          if (!first.beam) continue;
          const { grp } = first.beam, avgStemDir = first.dir;
          const gA = grp[0], gZ = grp[grp.length - 1];
          const beamAt = (/** @type {number} */ x) => tY + first.beam.beamAt(x);
          for (const g of grp) {
            const x = f1(g.stemX);
            const y = tY + (avgStemDir < 0 ? g.maxY : g.minY);
            bodySvg.push(`<line x1="${x}" y1="${f1(y)}" x2="${x}" ` +
              `y2="${f1(beamAt(g.stemX))}" stroke="${fg}" stroke-width="1.15"/>`);
          }
          const bThick = sp * 0.45, bGap = sp * 0.68;
          // Level 1 (8th) beam
          bodySvg.push(`<polygon points="${f1(gA.stemX - 0.4)},${f1(beamAt(gA.stemX))} ${f1(gZ.stemX + 0.4)},${f1(beamAt(gZ.stemX))} ${f1(gZ.stemX + 0.4)},${f1(beamAt(gZ.stemX) - avgStemDir * bThick)} ${f1(gA.stemX - 0.4)},${f1(beamAt(gA.stemX) - avgStemDir * bThick)}" fill="${fg}"/>`);
          // Level 2 (16th) & Level 3 (32nd) beams + broken fractional stubs
          for (const [lvl, maxTicks] of [[1, 6], [2, 3]]) {
            const yOff = -avgStemDir * lvl * bGap;
            let k0 = 0;
            while (k0 < grp.length) {
              if (grp[k0].d > maxTicks) { ++k0; continue; }
              let k1 = k0;
              while (k1 + 1 < grp.length && grp[k1 + 1].d <= maxTicks) ++k1;
              if (k1 > k0) {
                const x1 = grp[k0].stemX, x2 = grp[k1].stemX;
                bodySvg.push(`<polygon points="${f1(x1)},${f1(beamAt(x1) + yOff)} ${f1(x2)},${f1(beamAt(x2) + yOff)} ${f1(x2)},${f1(beamAt(x2) + yOff - avgStemDir * bThick)} ${f1(x1)},${f1(beamAt(x1) + yOff - avgStemDir * bThick)}" fill="${fg}"/>`);
              } else {
                const x1 = grp[k0].stemX, stub = (k0 === 0 ? 1 : -1) * sp * 1.45, x2 = x1 + stub;
                const xa = Math.min(x1, x2), xb = Math.max(x1, x2);
                bodySvg.push(`<polygon points="${f1(xa)},${f1(beamAt(xa) + yOff)} ${f1(xb)},${f1(beamAt(xb) + yOff)} ${f1(xb)},${f1(beamAt(xb) + yOff - avgStemDir * bThick)} ${f1(xa)},${f1(beamAt(xa) + yOff - avgStemDir * bThick)}" fill="${fg}"/>`);
              }
              k0 = k1 + 1;
            }
          }
        }

        // Tuplet brackets & ratio numbers
        let ti = 0;
        while (ti < chordPlacements.length) {
          const t0 = chordPlacements[ti];
          if (!t0.tuplet) { ++ti; continue; }
          let tj = ti;
          while (tj + 1 < chordPlacements.length && chordPlacements[tj + 1].tuplet && chordPlacements[tj + 1].bi === t0.bi && chordPlacements[tj + 1].tuplet.tup !== 'start') {
            ++tj;
            if (chordPlacements[tj].tuplet.tup === 'stop') break;
          }
          if (tj >= ti) {
            const tLast = chordPlacements[tj], dir = t0.dir;
            const tips = chordPlacements.slice(ti, tj + 1).map(q => q.stemEnd);
            const y0 = tY + (dir < 0 ? Math.min(...tips) - sp * 1.4 : Math.max(...tips) + sp * 1.7);
            const xA = t0.x - sp * 0.4, xB = tLast.x + sp * 0.4, midX = (xA + xB) / 2;
            const numStr = String(t0.tuplet.actual || 3);
            if (tj > ti) {
              bodySvg.push(`<path d="M${f1(xA)} ${f1(y0 - dir * sp * 0.6)}V${f1(y0)}H${f1(midX - sp * 0.9)}M${f1(midX + sp * 0.9)} ${f1(y0)}H${f1(xB)}V${f1(y0 - dir * sp * 0.6)}" fill="none" stroke="${fg}" stroke-width="0.95"/>`);
            }
            bodySvg.push(`<text x="${f1(midX)}" y="${f1(y0 + sp * 0.45)}" fill="${fg}" font-family="Georgia,serif" font-size="${f1(sp * 1.55)}" font-style="italic" font-weight="700" text-anchor="middle">${esc(numStr)}</text>`);
          }
          ti = tj + 1;
        }
      });
      for (const [x, fingers] of row.fingers) {
        fingers.sort((a, b) => a - b).forEach((f, i) => {
          const y = tY + row.fingerY + (st.below ? i : -i) * sp * 1.9;
          bodySvg.push(`<text class="score-finger" x="${f1(x)}" y="${f1(y)}" ` +
            `style="font-size:${f1(sp * 2.05)}px" text-anchor="middle">${esc(f)}</text>`);
        });
      }
    }
  });

  // Sort marks ascending by time/x
  markPts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const dedupMarks = /** @type {[number, number][]} */ ([]);
  for (const m of markPts) {
    const prev = dedupMarks[dedupMarks.length - 1];
    if (!prev || Math.abs(m[0] - prev[0]) > 1e-4) dedupMarks.push(m);
  }

  // Build pinned left `sig` SVG (clefs + key signature + staff line rules) for windowed horizontal mode
  let sigSvg = '', sigWidth = 0;
  if (includeSig) {
    const b0 = bars[0], maxAcc = Math.abs(b0.fifths || 0);
    const sigBaseW = sp * 4.6 + maxAcc * sp * 1.4 + sp * 0.6;
    sigWidth = sigBaseW;
    const sigParts = /** @type {string[]} */ ([]);
    if (staves.length > 1) {
      if (model.groups.length) {
        for (const g of model.groups) {
          const gTop = staffTopY(0, Math.min(...g.staffIndices)), gBot = staffTopY(0, Math.max(...g.staffIndices)) + staffHeight;
          sigParts.push(g.symbol === 'brace' ? drawBrace(sp * 1.4, gTop, gBot, sp, fg) : drawBracket(sp * 1.2, gTop, gBot, sp, fg));
        }
      } else {
        sigParts.push(drawBrace(sp * 1.4, staffTopY(0, 0), staffTopY(0, staves.length - 1) + staffHeight, sp, fg));
      }
    }
    const leftEdge = staves.length > 1 ? sp * 1.8 : 0.4;
    if (staves.length > 1) {
      sigParts.push(`<line x1="${f1(leftEdge)}" y1="${f1(staffTopY(0, 0))}" x2="${f1(leftEdge)}" y2="${f1(staffTopY(0, staves.length - 1) + staffHeight)}" stroke="${fg}" stroke-width="1"/>`);
    }
    for (let si = 0; si < staves.length; ++si) {
      const st = staves[si], tY = staffTopY(0, si), { topD } = clefRange(st.clef);
      let d = '';
      for (let li = 0; li < 5; ++li) d += `M${f1(leftEdge)} ${f1(tY + li * sp)}H${f1(sigBaseW + 1)}`;
      sigParts.push(`<path class="slW" d="${d}" fill="none" stroke="${muted}" stroke-width="0.8"/>`);
      sigParts.push(drawClef(st.clef, leftEdge + sp * 2.1, tY, sp, fg));
      let ax = leftEdge + sp * 4.5;
      for (const kp of keySigPositions(st.drums ? 0 : b0.fifths || 0, st.clef)) {
        sigParts.push(drawAccidental(ax, tY + (topD - kp.d) * sp * 0.5, kp.alter, sp, fg, false));
        ax += sp * 1.35;
      }
    }
    sigSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="score-sig-svg" width="${f1(sigBaseW * k)}" height="${f1(totalHeight * k)}" viewBox="0 0 ${f2(sigBaseW)} ${f2(totalHeight)}">${sigParts.join('')}</svg>`;
  }

  const styleTag = opts.css ? `<style>.score-note{cursor:pointer}.score-note:hover,.score-note.lit,.score-note.sel{color:#0b62d6}.score-finger{fill:#17191b;font-family:system-ui,sans-serif;font-weight:600}.bn{font-family:system-ui,sans-serif;font-weight:600}.chord{font-family:system-ui,sans-serif;font-weight:700}</style>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="score-line" width="${f1(bodyWidth * k)}" height="${f1(totalHeight * k)}" viewBox="0 0 ${f2(bodyWidth)} ${f2(totalHeight)}" style="color:${fg}">${styleTag}${bodySvg.join('')}</svg>`;

  // Pure coordinate geometry helpers
  const geom = {
    scale: k, space: sp * k, topPad: topPad * k, sigWidth: sigWidth * k, width: bodyWidth * k, height: totalHeight * k,
    pitchToY(/** @type {number} */ staffIdx, /** @type {number} */ midi, /** @type {any} */ spOv = null, /** @type {number} */ barIdx = 0) {
      const sb = staffBoxes[clamp(staffIdx, 0, staffBoxes.length - 1)];
      if (!sb) return 0;
      const B = bars[clamp(barIdx, 0, bars.length - 1)] || bars[0];
      const clef = staffPrep[sb.staffIdx].clefs[barIdx] || sb.clef;
      if (sb.drums) {
        const [step, oct] = drumPos(midi);
        const { topD } = clefRange(clef);
        return sb.topY + (topD - diatonicAbs(step, oct)) * sb.space * .5;
      }
      const w = spellPitch(midi - staffPrep[sb.staffIdx].shift, B.fifths || 0, !!B.minor, spOv, clef.octaveChange || 0);
      const d = diatonicAbs(w.step, w.octave), { topD } = clefRange(clef);
      return sb.topY + (topD - d) * sb.space * 0.5;
    },
    yToPitch(/** @type {number} */ staffIdx, /** @type {number} */ y, /** @type {number} */ barIdx = 0) {
      const sb = staffBoxes[clamp(staffIdx, 0, staffBoxes.length - 1)];
      if (!sb) return { midi: 60, step: 'C', alter: 0, octave: 4, diatonic: 0 };
      const clef = staffPrep[sb.staffIdx].clefs[barIdx] || sb.clef;
      const { topD } = clefRange(clef);
      const d = Math.round(topD - (y - sb.topY) / (sb.space * 0.5));
      const { step, octave } = diatonicToStepOct(d);
      const B = bars[clamp(barIdx, 0, bars.length - 1)] || bars[0];
      const alter = keyAccMap(B.fifths || 0)[step] || 0;
      const midi = clamp((octave + 1) * 12 + STEP_SEMI[step] + alter +
        staffPrep[sb.staffIdx].shift + 12 * (clef.octaveChange || 0), 0, 127);
      return { midi, step, alter, octave, diatonic: d };
    },
    beatToX(/** @type {number} */ beat) {
      const winBeat0 = bars[0].beatOffset;
      return tickToX((beat - winBeat0) * DIV) * k;
    },
    xToBeat(/** @type {number} */ x) {
      const bx = x / k;
      for (const bl of barLayouts) {
        if (bx <= bl.x1 || bl === barLayouts[barLayouts.length - 1]) {
          const cols = bl.cols;
          for (let i = 1; i < cols.length; ++i) {
            const x0 = bl.x0 + cols[i - 1].x, x1 = bl.x0 + cols[i].x;
            if (bx <= x1 || i === cols.length - 1) {
              const frac = clamp((bx - x0) / Math.max(1e-6, x1 - x0), 0, 1);
              return bl.B.beatOffset + ((cols[i - 1].tick - bl.s0) + frac * (cols[i].tick - cols[i - 1].tick)) / DIV;
            }
          }
          return bl.B.beatOffset;
        }
      }
      return bars[0].beatOffset;
    },
    stepToX(/** @type {number} */ step) { return this.beatToX(step / 4); },
    xToStep(/** @type {number} */ x) { return this.xToBeat(x) * 4; },
    barAtX(/** @type {number} */ x) { return barBoxes.find(b => x < b.x1) || barBoxes[barBoxes.length - 1] || null; },
    staffAtY(/** @type {number} */ y) {
      // Split the clear space between rows. A distant ledger line
      // still belongs to its own staff, even past the two staffs' midpoint.
      return staffBoxes.find((sb, i) => !staffBoxes[i + 1] ||
        y < (sb.inkBottom + staffBoxes[i + 1].inkTop) / 2);
    },
  };

  return {
    svg,
    sig: sigSvg,
    sigWidth: sigWidth * k,
    width: bodyWidth * k,
    height: totalHeight * k,
    staves: staffBoxes.map(sb => sb.botY),
    staffBoxes,
    bars: barBoxes,
    marks: dedupMarks,
    ties: tiesOut,
    hits,
    geom,
  };
}

function barlineSpans(/** @type {number} */ sysIdx, /** @type {any[]} */ staves, /** @type {any[]} */ groups, /** @type {(s: number, i: number) => number} */ staffTopY, /** @type {number} */ staffHeight) {
  const covered = new Set(), spans = /** @type {[number, number][]} */ ([]);
  for (const g of groups) {
    const a = Math.min(...g.staffIndices), b = Math.max(...g.staffIndices);
    for (let i = a; i <= b; ++i) covered.add(i);
    spans.push([staffTopY(sysIdx, a), staffTopY(sysIdx, b) + staffHeight]);
  }
  for (let i = 0; i < staves.length; ++i) if (!covered.has(i)) spans.push([staffTopY(sysIdx, i), staffTopY(sysIdx, i) + staffHeight]);
  return spans;
}

function systemOptions(/** @type {any} */ bars) {
  return { ...bars, wrapWidth: bars.systemWidth / (bars.scale || 1),
    includeSig: false, embeddedBarNumbers: true, markUnit: 'step' };
}

/** Compute the scroll offsets without creating offscreen SVGs or hit targets. */
function measureWindow(/** @type {any[]} */ staves, /** @type {any} */ bars) {
  const plan = layout(staves, systemOptions(bars));
  if (!plan) return null;
  return { height: plan.totalHeight * plan.k, gapAfter: plan.sp * plan.k * 3.2,
    tops: plan.vertical[0].rows.map(r => r.y * plan.k) };
}

function engraveWindow(/** @type {any[]} */ staves, /** @type {any} */ bars) {
  if (bars.systemWidth) return engrave(staves, systemOptions(bars));
  return engrave(staves, { ...bars, markUnit: 'step', includeSig: true, showInitialSigInBody: false, embeddedBarNumbers: false });
}

/** Render a single pattern from a song as standalone SVG (used by notes.svg, zero ABC) */
function renderPattern(/** @type {any} */ song, /** @type {number} */ t, /** @type {number} */ p, /** @type {any} */ opts = {}) {
  const tr = song?.tracks?.[t], pat = tr?.patterns?.[p];
  if (!tr || !pat) return null;
  const Sc = root.S88Score || (typeof require === 'function' ? require('./note-score.js') : null);
  const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3], D = DIVS[tr.div ?? 1] || 1;
  const m = song.meter || { num: 4, den: 4 }, num = m.num || 4, den = m.den || 4, barBeats = num * 4 / den, barSteps = barBeats * 4;
  const patBeats = Math.max(barBeats, (pat.len || 16) * D / 4), nBars = Math.max(1, Math.ceil(patBeats / barBeats));
  const scale = song.scale || 'MAJOR', fifths = Sc ? Sc.fifthsOf(song.key || 0, scale) : 0, minor = Sc ? Sc.minorish(scale) : /MIN/i.test(scale);
  const notes = (pat.notes || []).filter((/** @type {any} */ x) => x.s < pat.len).map((/** @type {any} */ x, /** @type {number} */ i) => ({
    t: (x.s + (x.o || 0) / 100) * D / 4, d: Math.max(0.0625, (x.l || 1) * D / 4), n: x.n, v: x.v ?? 100,
    voice: x.vc || 1, staff: 1, step: x.s, noteIdx: i, trackIdx: t,
    ...(x.w ? { w: x.w } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(x.sp ? { sp: x.sp } : {}),
  }));
  const mean = notes.length ? notes.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.n, 0) / notes.length : 60;
  const drums = tr.mode === 3;
  const clef = drums ? { staff: 1, sign: 'percussion', line: 3 } : mean < 57 ? { staff: 1, sign: 'F', line: 4 } : { staff: 1, sign: 'G', line: 2 };
  const bars = Array.from({ length: nBars }, (_, bi) => ({
    number: String(bi + 1), barIndex: bi, beatOffset: bi * barBeats, lenBeats: barBeats, num, den, fifths, minor,
    ...(bi === 0 && song.bpm ? { tempos: [{ at: 0, bpm: song.bpm }] } : {}),
  }));
  const doc = {
    version: '4.0', name: pat.name || tr.name || 'Pattern', bars, meters: [{ t: 0, num, den }], keys: [{ t: 0, fifths, minor }],
    parts: [{ id: 't' + t, trackIdx: t, name: tr.name || 'Track', drums, staves: 1, clefs: [clef], notes, events: notes }],
    end: nBars * barBeats,
  };
  return engrave(doc, { wrapWidth: opts.width || 840, scale: opts.scale || 1, css: true, includeSig: false, showInitialSigInBody: false, embeddedBarNumbers: true, ...opts });
}

/** Render a full ScoreDoc into a multi-system standalone SVG string suitable for download/export */
function svgFile(/** @type {any} */ scoreDoc, /** @type {any} */ opts = {}) {
  const res = engrave(scoreDoc, { wrapWidth: opts.width || 960, scale: opts.scale || 1, css: true, includeSig: false, showInitialSigInBody: false, embeddedBarNumbers: true, ...opts });
  return res ? res.svg : '';
}

const api = { engrave, engraveWindow, measureWindow, renderPattern, svgFile,
  spellPitch, clefRange, keySigPositions, normClef };
root.S88ScoreEngrave = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
