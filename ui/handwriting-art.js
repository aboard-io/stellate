// The board, and what is written on it (docs/HANDWRITING.md). It is given strokes and the places where the chalk is on
// the board, and draws nothing else: a gap in the sound is a gap in the line. Every speck is counted, not drawn by lot,
// so a board looks the same each time.
(function (root) {
'use strict';
const TAU = Math.PI * 2;
const lot = k => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };

// what it is written on, and what with
const BOARDS = [
  { ground: '#26332f', glow: '#33453f', edge: '#1a2421', soft: '' },
  { ground: '#ece5d3', glow: '#f7f2e4', edge: '#d8cfb8', soft: 'rgba(90,104,140,.16)' },
  { ground: '#10202d', glow: '#2c5063', edge: '#0a141d', soft: 'rgba(190,225,240,.10)' },
];
const INKS = [ // on a dark board, and on paper
  ['#f4f1e6', '#76808a'],
  ['#c9ced2', '#34363c'],
  ['#7df0d8', '#c2331b'],
];
const WIDTHS = [[4.4, 8.2], [1.5, 2.8], [4, 7.4]]; // px: on a phone, on a desk

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** the ground: smears of an old lesson on slate, ruled lines on paper, a window at night */
function ground(el, w, h, dpr, board) {
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const g = el.getContext('2d'), look = BOARDS[board];
  g.scale(dpr, dpr);
  const wash = g.createRadialGradient(w * .42, h * .3, 0, w * .42, h * .3, Math.hypot(w, h) * .75);
  wash.addColorStop(0, look.glow);
  wash.addColorStop(.6, look.ground);
  wash.addColorStop(1, look.edge);
  g.fillStyle = wash;
  g.fillRect(0, 0, w, h);
  if (board === 0) {
    // the sponge has been over it, in wide arcs, and left the streaks a sponge leaves
    g.lineWidth = 1.5;
    for (let k = 0; k < 11; k++) {
      const x = w * (lot(k) * 1.2 - .1), y = h * (lot(k + 50) * 1.3 - .1), r = Math.max(w, h) * (.5 + .5 * lot(k + 90));
      const a = -Math.PI * (.62 + .1 * lot(k + 20)), b = -Math.PI * (.38 - .1 * lot(k + 30));
      for (let i = 0; i < 46; i++) {
        const edge = Math.sin(i / 45 * Math.PI), at = a + .10 * lot(k * 50 + i), to = b - .10 * lot(k * 70 + i);
        g.strokeStyle = `rgba(226,234,224,${(.045 * edge * lot(k * 90 + i)).toFixed(4)})`;
        g.beginPath();
        g.arc(x, y + r + i * 1.9, r, at, to);
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(240,244,236,.10)';
    for (let k = 0; k < w * h / 1100; k++) g.fillRect(lot(k + .3) * w, lot(k + 7.7) * h, 1, 1);
  } else if (board === 1) {
    g.strokeStyle = look.soft;
    g.lineWidth = 1;
    for (let y = 58.5; y < h; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(196,72,60,.34)';
    g.beginPath(); g.moveTo(w * .1, 0); g.lineTo(w * .1, h); g.stroke();
  } else {
    // two panes of light from the room behind
    g.fillStyle = look.soft;
    for (const [a, b] of [[.08, .2], [.24, .29]]) {
      g.beginPath();
      g.moveTo(w * a + h * .5, 0); g.lineTo(w * b + h * .5, 0); g.lineTo(w * b - h * .1, h); g.lineTo(w * a - h * .1, h);
      g.fill();
    }
    for (let k = 0; k < 9; k++) { // the lights across the street
      const x = lot(k + 11) * w, y = h * (.56 + .4 * lot(k + 31)), r = 7 + 16 * lot(k + 41);
      g.fillStyle = `rgba(255,${190 + 40 * lot(k) | 0},120,${.05 + .07 * lot(k + 61)})`;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  }
}

/** an ink with the grain of its board in it: chalk misses the pits, a pencil more of them, a marker none */
function ink(g, tool, board, dpr) {
  const color = INKS[tool][board === 1 ? 1 : 0];
  if (tool === 2) return color;
  const size = 160, c = canvas(size, size), t = c.getContext('2d');
  t.fillStyle = color;
  t.fillRect(0, 0, size, size);
  t.globalCompositeOperation = 'destination-out';
  const pits = tool ? 5200 : 6400, grain = Math.max(1, dpr);
  for (let k = 0; k < pits; k++) {
    t.globalAlpha = .35 + .65 * lot(k + 5);
    const s = grain * (tool ? .8 : .6 + .9 * lot(k + 9) ** 3);
    t.fillRect(lot(k + .1) * size, lot(k + .2) * size, s, s);
  }
  return g.createPattern(c, 'repeat');
}

/** a pen for a canvas: line(x0, y0, x1, y1, press) and dab(x, y, press), in px */
function pen(g, { tool, board, dpr, width }) {
  const [thin, thick] = WIDTHS[tool], base = width < 700 ? thin : thick, fill = ink(g, tool, board, dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineCap = tool === 2 ? 'butt' : 'round';
  g.lineJoin = 'round';
  g.strokeStyle = fill;
  g.fillStyle = fill;
  const wide = press => base * (.55 + .75 * press / 100);
  return {
    line(x0, y0, x1, y1, press) {
      g.lineWidth = wide(press);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    },
    // (a landing is a knock: it leaves more behind than the line does)
    dab(x, y, press) {
      const r = wide(press) * (tool === 1 ? .62 : .74);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    },
  };
}

/** the stick in the hand, as SVG around its own tip. TILT 0 to 90 degrees: how steeply it is held */
function stick(tool) {
  const body = [
    `<path d="M1-1 5-7H70a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H9L2 4Z" fill="#f7f3e8" stroke="#8d846f" stroke-width=".9"/>
     <path d="M9 7 2 4 1-1 5-7 8-3Z" fill="#dcd6c6"/><path d="M9 3H74v1a3 3 0 0 1-3 3H9Z" fill="#d3cdbd"/>`,
    `<path d="M0 0 16-5V5Z" fill="#e4c79a"/><path d="M0 0 6-2V2Z" fill="#2c2c30"/>
     <path d="M16-5H104V5H16Z" fill="#d9a21c"/><path d="M16-1.600H104V1.800H16Z" fill="#f0bd3c"/>
     <path d="M104-5H112V5H104Z" fill="#b9bdc0"/><path d="M112-5h6a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-6Z" fill="#d9705f"/>`,
    `<path d="M0 0 7-4H12V4H7Z" fill="#27b79c"/><path d="M12-6 20-8V8L12 6Z" fill="#dfe5e6"/>
     <path d="M20-9H84a4 4 0 0 1 4 4V5a4 4 0 0 1-4 4H20Z" fill="#eef2f2"/>
     <path d="M20 3H88V5a4 4 0 0 1-4 4H20Z" fill="#c8d0d1"/><path d="M34-9H46V9H34Z" fill="#27b79c"/>`,
  ][tool];
  return `<svg viewBox="-6 -14 134 28" width="134" height="28" aria-hidden="true">${body}</svg>`;
}

// ======================================================================= the sheet: colored chalks
// (a track's color, as chalk on slate, and as a crayon on paper)
const CHALKS = [
  ['#f4c65c', '#fa9f70', '#7fdca4', '#74d3e4', '#94b8ff', '#c6a9fa', '#fb9fce', '#f98d88'],
  ['#a66808', '#c64e1c', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'],
];
const color = (t, paper) => CHALKS[paper ? 1 : 0][t % 8];
/** a sheet's own ground: the slate, or paper with no lines of its own, for the lock draws them */
function sheet(el, w, h, dpr, paper) {
  if (!paper) { ground(el, w, h, dpr, 0); return; }
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const g = el.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = '#f1ebdc';
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < w * h / 260; k++) {
    g.fillStyle = k % 2 ? 'rgba(120,96,60,.07)' : 'rgba(255,255,255,.5)';
    g.fillRect(lot(k + .3) * w, lot(k + 7.7) * h, 1 + 2 * lot(k + 3), 1);
  }
}
const grains = new Map();
/** a color with the pits of the board in it. side: laid on its side it takes only the tops of the grain */
function grain(g, color, side) {
  const key = color + (side ? '/' : '');
  let tile = grains.get(key);
  if (!tile) {
    const size = 192;
    tile = canvas(size, size);
    const t = tile.getContext('2d');
    t.fillStyle = color;
    t.fillRect(0, 0, size, size);
    t.globalCompositeOperation = 'destination-out';
    // (on its side it goes along in fine streaks)
    for (let k = 0; k < (side ? 5200 : 8000); k++) {
      t.globalAlpha = (side ? .2 : .3) + (side ? .5 : .7) * lot(k + 5);
      const s = .8 + (side ? .6 : 1.3) * lot(k + 9) ** 3;
      const x = lot(k + .1) * size, y = lot(k + .2) * size, w = side ? 3 + 15 * lot(k + 13) : s;
      t.fillRect(x, y, w, s); if (x + w > size) t.fillRect(x - size, y, w, s); // (no seam from one tile to the next)
    }
    grains.set(key, tile);
  }
  return g.createPattern(tile, 'repeat');
}
/** a chalk for the sheet, in px: line([[x, y, p], ...]), dab, tick, and wash (a band under the broad side) */
function crayon(g, color, scale = 1) {
  const fill = grain(g, color), broad = grain(g, color, true), wide = p => scale * (1.2 + 5.6 * (p / 127) ** 1.3);
  g.lineCap = g.lineJoin = 'round';
  return {
    line(l) {
      g.strokeStyle = fill;
      // (runs of about one thickness are one path: a long line is a few strokes and not a thousand)
      for (let i = 1; i < l.length;) {
        const w = wide(l[i][2]);
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(l[i - 1][0], l[i - 1][1]);
        while (i < l.length && Math.abs(wide(l[i][2]) - w) < .45) { g.lineTo(l[i][0], l[i][1]); i++; }
        if (i < l.length) { g.lineTo(l[i][0], l[i][1]); i++; }
        g.stroke();
      }
    },
    dab(x, y, p, k = 1) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, wide(p) * .85 * k + 1, wide(p) * .75 * k + 1, -.5, 0, TAU); g.fill(); },
    /** a hit: its length is its loudness */
    tick(x, y, p, room) { const h = room * (.16 + .7 * p / 127) / 2; g.strokeStyle = fill; g.lineWidth = scale * (2 + 3 * p / 127); g.beginPath(); g.moveTo(x + h * .16, y - h); g.lineTo(x - h * .16, y + h); g.stroke(); },
    /** top and foot: lists of [x, y] */
    wash(top, foot) { g.fillStyle = broad; g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); for (let i = foot.length - 1; i >= 0; i--) g.lineTo(foot[i][0], foot[i][1]); g.fill(); },
  };
}

/** draw a miniature piece of paper on the canvas desk, with its ruled lines, corner fold, title tab, and scaled strokes */
function paperCard(g, rect, { board = 1, strokes = [], title = root.S88L10n.t('hand-paper'), meta = '', active = false, dpr = 1, dark = true, color = '' } = {}) {
  const { x, y, w, h } = rect;
  if (w < 18 || h < 18) return null;
  const headH = Math.min(22, Math.max(16, h * 0.22));
  const fold = Math.min(12, Math.max(7, w * 0.08));
  const bg = board === 0 ? '#283632' : board === 2 ? '#122634' : '#f4eee0';
  const fg = board === 1 ? '#32353b' : '#f2efe4';
  const edge = active ? (color || '#f4c65c') : board === 1 ? 'rgba(60,48,30,.28)' : 'rgba(255,255,255,.22)';

  g.save();
  // soft drop shadow
  g.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(40,30,15,.26)';
  g.shadowBlur = active ? 14 : 9;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = active ? 5 : 3;

  // sheet polygon with subtle dog-ear corner
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w - fold, y);
  g.lineTo(x + w, y + fold);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.fillStyle = bg;
  g.fill();
  g.shadowColor = 'transparent';

  // clip interior for rulings and strokes
  g.save();
  g.clip();
  // header strip
  g.fillStyle = active ? (color || '#e2c574') : board === 1 ? 'rgba(130,110,75,.14)' : 'rgba(255,255,255,.09)';
  g.fillRect(x, y, w, headH);
  // subtle horizontal rules on cream paper
  if (board === 1) {
    g.strokeStyle = 'rgba(90,108,150,.18)';
    g.lineWidth = 1;
    for (let ly = y + headH + 10; ly < y + h - 4; ly += 12) {
      g.beginPath(); g.moveTo(x + 4, Math.round(ly) + .5); g.lineTo(x + w - 4, Math.round(ly) + .5); g.stroke();
    }
    if (w > 60) {
      g.strokeStyle = 'rgba(196,72,60,.28)';
      g.beginPath(); g.moveTo(x + Math.max(12, w * .12), y + headH); g.lineTo(x + Math.max(12, w * .12), y + h); g.stroke();
    }
  } else if (board === 2) {
    g.fillStyle = 'rgba(190,225,240,.08)';
    g.beginPath();
    g.moveTo(x + w * .18, y); g.lineTo(x + w * .38, y); g.lineTo(x + w * .14, y + h); g.lineTo(x - w * .06, y + h);
    g.fill();
  }
  let head = null;
  // miniature strokes scaled to sheet body
  if (strokes.length && h > headH + 10) {
    let maxY = 600;
    for (const q of strokes) for (let i = 1; i < q.length; i += 4) if (q[i] > maxY) maxY = q[i];
    const bodyH = h - headH - 8, bodyW = w - 12;
    const k = Math.min(bodyW / 1000, bodyH / Math.max(400, maxY));
    const ox = x + 6 + (bodyW - k * 1000) / 2, oy = y + headH + 4;
    g.strokeStyle = board === 1 ? '#36383e' : board === 2 ? '#7df0d8' : '#f4f1e6';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const q of strokes) {
      if (q.length < 8) continue;
      g.lineWidth = Math.max(1.1, Math.min(2.4, k * 28));
      g.beginPath();
      for (let i = 0; i < q.length; i += 4) {
        const px = ox + q[i] * k, py = oy + q[i + 1] * k;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    head = { ox, span: k * 1000, color: color || (board === 1 ? '#c2331b' : '#ffe082') };
  }
  // corner fold triangle
  g.fillStyle = board === 1 ? '#dfd6bf' : 'rgba(255,255,255,.16)';
  g.beginPath();
  g.moveTo(x + w - fold, y); g.lineTo(x + w - fold, y + fold); g.lineTo(x + w, y + fold);
  g.closePath(); g.fill();
  // title + meta
  g.font = '700 11px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = active ? '#24180c' : fg;
  const dupR = w >= 88 ? { x: x + w - fold - 18, y: y + 2, w: 16, h: headH - 4 } : null;
  const maxTitleW = Math.max(10, w - fold - (dupR ? 26 : 10));
  g.fillText(title, x + 6, y + headH / 2 + .5, maxTitleW);
  if (meta && w >= 120) {
    g.font = '600 10px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'right';
    g.globalAlpha = .72;
    g.fillText(meta, (dupR ? dupR.x - 4 : x + w - fold - 4), y + headH / 2 + .5);
    g.globalAlpha = 1;
  }
  if (dupR) {
    g.strokeStyle = active ? '#24180c' : fg;
    g.lineWidth = 1.25;
    g.globalAlpha = .8;
    const dx = dupR.x + 3, dy = dupR.y + (dupR.h - 10) / 2;
    g.strokeRect(dx + 3, dy, 7, 7);
    g.beginPath(); g.moveTo(dx + 1, dy + 3); g.lineTo(dx + 1, dy + 9); g.lineTo(dx + 7, dy + 9); g.stroke();
    g.globalAlpha = 1;
  }
  g.restore();

  // border outline
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w - fold, y);
  g.lineTo(x + w, y + fold);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.strokeStyle = edge;
  g.lineWidth = active ? 2 : 1;
  g.stroke();
  g.restore();
  return { headH, head, dup: w >= 88 ? { x: x + w - fold - 20, y: y, w: 20, h: headH } : null };
}
/** Draw a tactile pastel Chord Sticky Note with function mood badge, Roman numeral, and right-edge resize handle. */
function chordSticky(g, rect, { name = '', roman = '', mood = '', bg = '#f7e594', edge = '#c9aa3b', ink = '#32290a', tilt = 0, active = false, dark = true } = {}) {
  const { x, y, w, h } = rect;
  if (w < 14 || h < 14) return;
  const cx = x + w / 2, cy = y + h / 2;
  const fold = Math.min(8, Math.max(4, w * 0.1));
  g.save();
  g.translate(cx, cy);
  if (w >= 46) g.rotate(tilt * 0.65);
  const lx = -w / 2, ly = -h / 2;

  g.shadowColor = dark ? 'rgba(0,0,0,.42)' : 'rgba(40,30,15,.22)';
  g.shadowBlur = active ? 8 : 4;
  g.shadowOffsetY = active ? 3 : 2;
  g.beginPath();
  g.moveTo(lx, ly);
  g.lineTo(lx + w, ly);
  g.lineTo(lx + w, ly + h - fold);
  g.lineTo(lx + w - fold, ly + h);
  g.lineTo(lx, ly + h);
  g.closePath();
  g.fillStyle = bg;
  g.fill();
  g.shadowColor = 'transparent';

  // faint adhesive top strip
  g.fillStyle = 'rgba(0,0,0,.07)';
  g.fillRect(lx, ly, w, Math.min(5, h * 0.16));

  // dog-ear fold
  g.fillStyle = 'rgba(0,0,0,.13)';
  g.beginPath();
  g.moveTo(lx + w - fold, ly + h);
  g.lineTo(lx + w - fold, ly + h - fold);
  g.lineTo(lx + w, ly + h - fold);
  g.closePath();
  g.fill();

  // border
  g.strokeStyle = active ? '#1c1e21' : edge;
  g.lineWidth = active ? 2 : 1;
  g.stroke();

  // text: chord name + Roman numeral + mood
  g.fillStyle = ink;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const pad = w >= 42 ? 6 : 3;
  if (h >= 34 && w >= 48) {
    g.font = '800 12.5px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.fillText(name, lx + pad, ly + h * 0.36, w - pad * 2 - (w >= 88 ? 32 : 0));
    if (w >= 88 && roman) {
      g.font = '600 10.5px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
      g.globalAlpha = 0.72;
      g.textAlign = 'right';
      g.fillText(roman, lx + w - pad, ly + h * 0.36, 36);
      g.textAlign = 'left';
      g.globalAlpha = 1;
    }
    g.font = '700 10px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.globalAlpha = 0.8;
    const sub = (w < 88 && roman ? roman + ' · ' : '') + mood;
    g.fillText(sub, lx + pad, ly + h * 0.73, w - pad * 2 - fold * 0.5);
    g.globalAlpha = 1;
  } else {
    g.font = '800 11px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.fillText(name || roman, lx + pad, ly + h / 2 + 0.5, w - pad * 2);
  }
  // resize grip pill when hovered/active and wide enough
  if (active && w >= 36) {
    g.fillStyle = ink;
    g.globalAlpha = 0.55;
    g.beginPath(); g.roundRect(lx + w - 4, ly + h * 0.25, 3, h * 0.5, 1.5); g.fill();
    g.globalAlpha = 1;
  }
  g.restore();
}

/** Draw a Transition Sticky Note with translucent masking tape across the top, pinned at a section boundary. */
function txSticky(g, rect, { label = '', tag = '', len = '', bg = '#f9d68e', edge = '#be8424', ink = '#332104', empty = false, dark = true } = {}) {
  const { x, y, w, h } = rect;
  if (w < 14 || h < 12) return;
  g.save();
  if (empty) {
    g.fillStyle = dark ? 'rgba(245,233,210,.11)' : 'rgba(58,52,84,.08)';
    g.strokeStyle = dark ? 'rgba(245,233,210,.36)' : 'rgba(58,52,84,.3)';
    g.lineWidth = 1;
    g.setLineDash([3, 3]);
    g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.stroke();
    g.setLineDash([]);
    g.fillStyle = dark ? 'rgba(245,233,210,.82)' : 'rgba(58,52,84,.78)';
    g.font = '700 10px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('+', x + w / 2, y + h / 2 + 0.5);
    g.restore();
    return;
  }
  g.shadowColor = dark ? 'rgba(0,0,0,.45)' : 'rgba(40,30,15,.22)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.beginPath(); g.roundRect(x, y, w, h, 3);
  g.fillStyle = bg; g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke();

  // subtle piece of translucent masking tape across the top center
  const tw = Math.min(26, w * 0.5);
  g.fillStyle = 'rgba(255,252,240,.58)';
  g.fillRect(x + (w - tw) / 2, y - 3, tw, 6);

  g.fillStyle = ink;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = '800 10.5px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
  const showLen = len && w >= 66;
  const text = label.length > 1 && w >= 36 ? label : (tag || label);
  g.fillText(text, x + 5, y + h / 2 + 0.5, Math.max(8, w - (showLen ? 28 : 10)));
  if (showLen) {
    g.font = '700 9.5px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
    g.globalAlpha = 0.72;
    g.textAlign = 'right';
    g.fillText(len, x + w - 4, y + h / 2 + 0.5);
    g.globalAlpha = 1;
  }
  g.restore();
}



// Safari can reject capture, or release it before the finger lifts. Follow
// this pointer on the window until its actual up/cancel, even outside the card.
function followPointer(node, down, move, end) {
  const id = down.pointerId;
  const drag = e => { if (e.pointerId === id) move(e); };
  const finish = e => {
    if (e.type !== 'blur' && e.pointerId !== id) return;
    removeEventListener('pointermove', drag, true);
    removeEventListener('pointerup', finish, true);
    removeEventListener('pointercancel', finish, true);
    removeEventListener('blur', finish);
    end(e.type === 'blur' ? { type: 'pointercancel', pointerId: id } : e);
  };
  addEventListener('pointermove', drag, true);
  addEventListener('pointerup', finish, true);
  addEventListener('pointercancel', finish, true);
  addEventListener('blur', finish);
  try { node.setPointerCapture(id); } catch { /* window listeners still own the gesture */ }
}

root.S88HandArt = { followPointer, ground, pen, stick, canvas, color, sheet, crayon, paperCard, chordSticky, txSticky };
})(window);
