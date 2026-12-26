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

// ======================================================================= the sheet: coloured chalks
// (a track's colour, as chalk on slate, and as a crayon on paper)
const CHALKS = [
  ['#f4c65c', '#fa9f70', '#7fdca4', '#74d3e4', '#94b8ff', '#c6a9fa', '#fb9fce', '#f98d88'],
  ['#a66808', '#c64e1c', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'],
];
const colour = (t, paper) => CHALKS[paper ? 1 : 0][t % 8];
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
/** a colour with the pits of the board in it. side: laid on its side it takes only the tops of the grain */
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

root.S88HandArt = { ground, pen, stick, canvas, colour, sheet, crayon };
})(window);
