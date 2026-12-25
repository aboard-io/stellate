// A folded jumper, eight octaves from seam to seam. The light, the
// tailor and the holes are the only things that need fresh ink.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const ink = '#17161b', floss = '#f7f2e9', orange = '#ff934e';
const tau = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));

function layout(w, h) {
  const u = Math.min(w/375, h/475, 1.8);
  const hem = Math.max(w*.09, 42*u), span = w - hem*2;
  const x = hz => hem + span * clamp(Math.log2(hz/62.5)/8);
  const hz = px => Math.max(63, Math.round(62.5 * 2 ** (8 * clamp((px-hem)/span))));
  return { u, hem, span, x, hz };
}

function oval(g, x, y, a, b, colour, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, a, b, angle, 0, tau);
  g.fillStyle = colour;
  g.fill();
}

function stroke(g, colour, width) {
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
}

// (the letters of the page)
const type = () => root.getComputedStyle?.(document.body).fontFamily || 'sans-serif';

const paths = new Map();
const glows = new WeakMap();

function path(g, d, fill, edge, width = 1) {
  let p = paths.get(d);
  if (!p) { p = new Path2D(d); paths.set(d, p); }
  if (fill) { g.fillStyle = fill; g.fill(p); }
  if (edge) { g.lineWidth = width; g.strokeStyle = edge; g.stroke(p); }
}

function jumper(g, w, h) {
  const { u, hem, span, x } = layout(w, h);
  g.fillStyle = '#1b191f';
  g.fillRect(0, 0, w, h);
  const top = .29*h, bottom = .81*h, mid = w/2, neck = Math.min(span*.24, 108*u);
  // Two sloping shoulders. The sleeves fold under the waist.
  g.save();
  g.beginPath();
  g.moveTo(mid-neck, top);
  g.lineTo(mid+neck, top);
  for (const dir of [1, -1]) {
    const side = mid + dir*(span/2+18*u);
    const edge = mid + dir*(mid+10);
    if (dir > 0) {
      g.lineTo(side, top+.075*h);
      g.lineTo(edge, top+.19*h);
      g.lineTo(edge, bottom-.06*h);
      g.lineTo(side, bottom-.095*h);
      g.lineTo(side, bottom);
    } else {
      g.lineTo(side, bottom);
      g.lineTo(side, bottom-.095*h);
      g.lineTo(edge, bottom-.06*h);
      g.lineTo(edge, top+.19*h);
      g.lineTo(side, top+.075*h);
    }
  }
  g.closePath();
  g.clip();
  g.fillStyle = '#3d3b45';
  g.fillRect(0, top, w, h);
  g.lineCap = 'round';
  const step = span / (48 * Math.max(1, Math.round(span/48/(6*u))));
  for (let c = -Math.ceil(hem/step); c < (w-hem)/step; ++c) {
    const px = hem + c*step;
    const body = Math.abs(px-mid) < span/2 + 15*u;
    for (let j = 0; j < (bottom-top)/step; ++j) {
      const y = top + j*step;
      const rib = y > bottom-.054*h;
      const fleck = (c*31 + j*73 + c*j*7) & 15;
      for (const side of [-1, 1]) {
        const bright = body && (!rib || c%2 === 0);
        const shade = bright ? 82 + fleck + 8*side : 68 + fleck;
        oval(g, px+side*.22*step, y, .18*step, .57*step,
          'rgb('+shade+','+(shade-2)+','+(shade+10)+')', side*.39);
      }
    }
  }
  for (const side of [-1,1]) {
    const seam = mid + side*(span/2 + 16*u);
    g.beginPath();
    g.moveTo(seam, top);
    g.lineTo(seam, bottom);
    stroke(g, '#292730', 3*u);
  }
  g.restore();
  // Ribbed crew neck with the laundry label sewn inside.
  g.save();
  g.translate(mid, top);
  oval(g, 0, 0, neck+11*u, 33*u, '#74717d');
  for (let i = 0; i < 56; ++i) {
    const a = i*tau/56;
    g.beginPath();
    g.moveTo(Math.cos(a)*neck*.8, Math.sin(a)*14*u);
    g.lineTo(Math.cos(a)*(neck+10*u), Math.sin(a)*32*u);
    stroke(g, '#45434e', 3*u);
  }
  oval(g, 0, -5*u, neck-3*u, 22*u, '#28262d');
  g.scale(u, u);
  g.rotate(-.045);
  g.fillStyle = floss;
  g.fillRect(-37, -16, 74, 31);
  g.setLineDash([2, 2]);
  g.strokeStyle = '#716d75';
  g.lineWidth = .7;
  g.strokeRect(-34, -14, 68, 27);
  g.textAlign = 'center';
  g.fillStyle = ink;
  g.font = 'bold 12px Georgia';
  g.fillText(msg('moth-label'), 0, -1, 64);
  g.font = '600 9px ' + type();
  g.fillText(msg('moth-care'), 0, 10, 63);
  g.restore();
  g.fillStyle = '#d7d3de';
  g.font = Math.max(11, 10*u)+'px ' + type();
  g.textAlign = 'center';
  for (let i = 0; i <= 8; ++i) {
    const px = hem + span*i/8;
    g.fillRect(px-.5, bottom-5, 1, 10);
    if (w < 610 && i%2) continue;
    const hz = 62.5 * 2**i;
    g.fillText(hz >= 1000 ? msg('moth-thousand', { value:hz/1000 }) : String(Math.round(hz)), x(hz), bottom+18*u);
  }
}

function button(g, x, y, u, s) {
  g.save();
  g.translate(x, y);
  g.scale(u, u);
  let glow = glows.get(g);
  if (!glow) {
    glow = g.createRadialGradient(0, 0, 19, 0, 0, 96);
    glow.addColorStop(0, '#ffdac774');
    glow.addColorStop(1, '#ffdac700');
    glows.set(g, glow);
  }
  g.globalAlpha = s.held ? 1 : .25 + .75*s.awake;
  g.fillStyle = glow;
  g.fillRect(-96, -96, 192, 192);
  g.globalAlpha = 1;
  g.fillStyle = '#b3adb9';
  g.fillRect(-1.5, -y/u, 3, y/u);
  g.fillStyle = orange;
  g.fillRect(-10, -34, 20, 15);
  oval(g, 0, 0, 29, 29, s.held ? orange : '#bcb7c3');
  oval(g, 0, -1, 27, 27, floss);
  oval(g, 0, -1, 22, 22, '#ddd9df');
  oval(g, 0, 1, 21, 21, s.awake > .1 || s.held ? 'white' : '#eeeae5');
  for (const a of [-7,7]) for (const b of [-7,7]) oval(g, a, b, 3.5, 3.5, ink);
  g.restore();
}

function kit(g, x, y, scale, s, still) {
  const asleep = s.awake < .08 && !s.held;
  const beat = still || asleep ? 0 : s.wing;
  const eating = !still && s.chew > .32;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.rotate(.075 * beat);
  oval(g, 0, 14, 13, 30, ink);
  for (let i = 0; i < 3; ++i) oval(g, 0, 20+i*7, 12-i*2, 3, orange);
  for (const d of [-1,1]) {
    g.save();
    g.scale(d, 1);
    // Feathered antenna and a pair of enormous dressmaking shears for feet.
    path(g, 'M8 -19 Q19 -49 39 -52 M8 18 L17 37 L23 37 M6 19 L7 42 L12 42',
      null, ink, 3);
    for (let i = 0; i < 7; ++i) {
      const a = i/7;
      oval(g, 18+21*a, -39-14*a+3*a*a, 2, 8-4*a, floss, .23+a*.59);
    }
    g.scale(asleep ? .44 : .83 + beat*.12 + s.wild*.18, 1);
    g.rotate(asleep ? .48 : -.08*beat);
    path(g, 'M6 0 Q64 3 50 32 Q46 40 39 36 Q36 45 29 38 Q13 33 6 0', orange, ink, 2);
    path(g, 'M17 7 Q27 29 43 27', null, ink, 5);
    path(g, 'M8 -10 Q34 -41 76 -38 Q85 -35 70 -2 Q59 18 46 17 Q22 15 8 -10',
      '#ffab69', ink, 2.5);
    path(g, 'M60 -36 Q64 -25 45 -17 Q58 -4 35 10 L46 17 Q62 16 71 -3 L79 -27 Q79 -40 60 -36',
      '#37343c');
    path(g, 'M54 -33 Q55 -23 38 -18 Q50 -6 31 5', null, floss, 4);
    oval(g, 61, -14, 6, 8, orange, .4);
    oval(g, 60, -15, 3, 4, floss);
    oval(g, 31, -15, 4, 5, ink, .8);
    g.restore();
  }
  // Ruff, spectacles and a single tooth.
  for (let i = 0; i < 13; ++i)
    oval(g, 18*Math.cos(i*tau/13), 3+14*Math.sin(i*tau/13), 7, 7, floss);
  oval(g, 0, -10, 24, 23, orange);
  for (const d of [-1,1]) {
    oval(g, 11*d, -10, 13, 14, ink);
    oval(g, 11*d, -10, 11, 12, 'white');
    if (asleep && (d < 0 || s.bites)) {
      g.beginPath();
      g.arc(11*d, -13, 7, .3, Math.PI-.3);
      stroke(g, ink, 2.5);
    } else {
      const px = d*9 + Math.sign(s.lamp-s.flight)*2;
      oval(g, px, eating || asleep ? -4 : -14, 4+s.wild, 5, ink);
      oval(g, px-1, eating || asleep ? -6 : -16, 1.5, 1.5, floss);
    }
    oval(g, d*13, -26-s.wild*3, 7, 2, ink, d*-.24);
  }
  if (eating) {
    oval(g, 0, 7, 8, 7, ink);
    g.fillStyle = 'white';
    g.fillRect(-3, 1, 6, 6);
    path(g, 'M0 9 Q15 14 3 20 T6 35', null, '#aaa6b4', 2);
  } else path(g, 'M-5 5 Q0 10 6 4', null, ink, 2);
  g.restore();
}

const HOLE = 'M0 -1 L.6 -.68 L.46 -.4 L1 -.3 L.7 .3 L.35 .48 L.4 .8 L0 1 L-.48 .67 L-.35 .4 L-1 .12 L-.6 -.6 Z';

function slit(g, x, y, width, height, depth, fray) {
  g.save();
  g.translate(x, y);
  g.scale(width*(.24+depth), height*Math.sqrt(depth));
  g.globalAlpha = Math.min(1, depth*5);
  // (a pale edge first: dark on dark wool, a hole would not be seen)
  const edge = 1.5 / Math.max(1, width*(.24+depth)), rim = 1.5 / Math.max(1, height*Math.sqrt(depth));
  g.save();
  g.scale(1+2*edge, 1+2*rim);
  path(g, HOLE, floss);
  g.restore();
  path(g, HOLE, '#0b0a0e');
  g.restore();
  g.save();
  g.translate(x, y);
  g.globalAlpha = Math.min(1, depth*4);
  g.lineWidth = 1.5;
  for (const d of [-1,1]) {
    for (let i = 0; i < 4; ++i) {
      const a = d*width*(.16+depth*.65), b = (i-1.5)*height*.4*Math.sqrt(depth);
      g.beginPath();
      g.moveTo(a, b);
      g.quadraticCurveTo(a*(1+fray), b+8*d, a*(1.2+fray), b-2*i);
      stroke(g, '#c6c1cd', 1);
    }
  }
  g.restore();
}

/** The strips of wool. The lowest are narrower than what the ear of the moth can tell apart, and some of them never get a
 * reading. A gap there would look like a hole, so it is filled from the strips on both sides of it. */
function woven(wool) {
  const out = Array.from(wool);
  for (let i = 1; i < 30 && i < out.length; ++i) {
    if (wool[i] > 0) continue;
    let a = i-1, b = i+1;
    while (a >= 0 && !(wool[a] > 0)) --a;
    while (b < wool.length && !(wool[b] > 0)) ++b;
    if (a < 0 || b >= wool.length || b-a > 9) continue;
    out[i] = wool[a] * (wool[b]/wool[a]) ** ((i-a)/(b-a));
  }
  return out;
}

function draw(g, w, h, s, still, paper, scale = 1) {
  const { u, x, hem, span } = layout(w, h), wool = woven(s.wool);
  const lamp = x(s.lamp);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const width = span/48;
  for (let i = 0; i < wool.length; ++i) {
    if (wool[i] < 1e-11) continue;
    const a = clamp((Math.log10(wool[i])+11)/10);
    // Expose another impression of the same wool. Even at full light
    // you can still follow one thread down to the hem.
    g.globalAlpha = a*a;
    const px = hem + (i-.5)*width, y = h*.385;
    if (paper) g.drawImage(paper, px*scale, y*scale, width*scale, h*.36*scale,
      px, y, width, h*.36);
  }
  g.restore();
  for (const [hz, depth] of s.holes)
    slit(g, x(hz), .68*h, Math.max(8*u, span*.012), h*.08, depth, s.fray);
  button(g, lamp, .135*h, u, s);
  const bob = still ? 0 : s.wing*s.awake*.016 + s.chew*.065;
  const at = x(s.flight);
  const fit = Math.min(u, Math.min(at, w-at)/(s.awake < .08 ? 48 : 93));
  kit(g, at, h*(.50+bob), fit, s, still);
}

function resize(canvas, w, h, ratio) {
  const paper = document.createElement('canvas');
  const scale = Math.min(2, ratio || 1);
  canvas.width = paper.width = Math.round(w*scale);
  canvas.height = paper.height = Math.round(h*scale);
  const back = paper.getContext('2d'), g = canvas.getContext('2d');
  back.scale(scale, scale);
  jumper(back, w, h);
  g.scale(scale, scale);
  return (s, still) => {
    g.drawImage(paper, 0, 0, w, h);
    draw(g, w, h, s, still, paper, scale);
  };
}
root.S88MothArt = { layout, resize, draw };
})(window);
