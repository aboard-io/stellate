// THE TEN MOVING PICTURES: each drawn for one moment, from its settings and a time alone, so that a film can begin anywhere and
// comes out the same each time it is made. A thing of the song's video that is a MOVING picture is drawn here (ui/video-engine.js).
// Defines window.S88MovingPictures: { PICTURES, PALETTES, SETTINGS, timeAt(o, sec), draw(g, w, h, v), paint(g, w, h, o, sec) }
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PICTURES = [
  { id: 'plasma', name: 'Plasma', icon: 'vidWaves' },
  { id: 'munch', name: 'Munching squares', icon: 'grid16' },
  { id: 'tunnel', name: 'Tunnel', icon: 'shBox' },
  { id: 'kaleido', name: 'Kaleidoscope', icon: 'vidDiamond' },
  { id: 'orbit', name: 'Orbits', icon: 'vidGlobe' },
  { id: 'bloom', name: 'Bloom', icon: 'vidFlower' },
  { id: 'spiral', name: 'Spiral', icon: 'vidSpiral' },
  { id: 'pendwave', name: 'Pendulums', icon: 'bullseye' },
  { id: 'lava', name: 'Lava', icon: 'vidLava' },
  { id: 'scope', name: 'Bars', icon: 'eqBands' },
];

const PALETTES = {
  STELLATE: ['#0E141A', '#1D5BFF', '#00A859', '#FFB800', '#FF4B4B', '#F4F1EA'],
  RAINBOW: ['#080814', '#FF2E63', '#FF9F1C', '#FFE600', '#00F5D4', '#4361EE'],
  PHOSPHOR: ['#041208', '#0A3317', '#136B30', '#1FD655', '#7BFF9E', '#E6FFEC'],
  HEAT: ['#14050B', '#4A0E2E', '#9E1B32', '#E85D04', '#FFBA08', '#FFF3B0'],
  MONO: ['#0B0D10', '#2B313A', '#55606E', '#8C97A4', '#C5CDD6', '#F8FAFC'],
  VAPOR: ['#120428', '#3A0CA3', '#7209B7', '#F72585', '#4CC9F0', '#F4F1EA'],
};

/** what a hand shapes: [setting, lowest, highest, where it starts]. across and down: where its middle is */
const SETTINGS = [['speed', 0, 100, 55], ['slant', 0, 100, 50], ['bend', 0, 100, 50], ['along', 0, 100, 0], ['px', 5, 95, 50], ['py', 5, 95, 50]];
/** a picture's own time after so many seconds. along: pushed on from there */
const timeAt = (o, sec) => sec * 60 * (0.015 + (o.speed ?? 55) / 100 * 0.055) + (o.along || 0) / 100 * 6;
function draw(ctx, w, h, v) {
  const pal = PALETTES[v.palette] || PALETTES.STELLATE;
  // (every picture is laid out on 640 across: a larger one has more pixels, not more in it)
  const a = (v.slant / 100) * 2.5 + 0.25;
  const b = (v.bend / 100) * 2.5 + 0.25;
  const t = v.t;
  const ox = (v.px - 0.5) * 2;
  const oy = (v.py - 0.5) * 2;

  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, w, h);

  if (v.pic === 'plasma' || v.pic === 'munch' || v.pic === 'lava') {
    const step = v.pic === 'munch' ? 10 : 12;
    const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let idx = 0;
        if (v.pic === 'munch') {
          idx = ((Math.floor(c * a) ^ Math.floor(r * b)) + Math.floor(t * 24)) % pal.length;
        } else if (v.pic === 'lava') {
          const val = Math.sin((c / cols) * 8 * a + t) + Math.cos((r / rows) * 7 * b - t * 0.8) + Math.sin(((c - cols * v.px) * 0.2 + (r - rows * v.py) * 0.2) + t * 1.2);
          idx = clamp(Math.floor(((val + 3) / 6) * pal.length), 0, pal.length - 1);
        } else {
          const val = Math.sin(c * 0.14 * a + t + ox * 2) + Math.sin(r * 0.16 * b - t) + Math.sin((c + r) * 0.09 + t * 0.7 + oy * 2) + Math.sin(Math.hypot(c - cols * v.px, r - rows * v.py) * 0.18 - t * 1.4);
          idx = clamp(Math.floor(((val + 4) / 8) * pal.length), 0, pal.length - 1);
        }
        ctx.fillStyle = pal[Math.abs(idx) % pal.length];
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
  } else if (v.pic === 'tunnel') {
    const cx = w * v.px, cy = h * v.py;
    for (let i = 16; i >= 1; i--) {
      const z = ((i + t * 3) % 16) / 16;
      const rw = w * z * 1.15, rh = h * z * 1.15;
      ctx.strokeStyle = pal[(i + Math.floor(t * 2)) % pal.length];
      ctx.lineWidth = Math.max(1.5, z * 9 * (0.6 + a * 0.3));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(z * b * 0.8 + t * 0.2);
      ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
  } else if (v.pic === 'kaleido') {
    const cx = w / 2, cy = h / 2;
    const slices = Math.max(4, Math.round(4 + a * 6));
    for (let s = 0; s < slices; s++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((s / slices) * Math.PI * 2 + t * 0.35);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = pal[(k + s) % (pal.length - 1) + 1];
        const rx = Math.cos(t * 1.1 + k * b) * 70 + 85;
        const ry = Math.sin(t * 0.8 + k * 1.3) * 35;
        ctx.fillRect(rx - 14, ry - 10, 28 * (0.6 + oy * 0.3), 18);
      }
      ctx.restore();
    }
  } else if (v.pic === 'orbit') {
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < 6; i++) {
      const rx = 50 + i * 38 * (0.7 + a * 0.2);
      const ry = 28 + i * 20 * (0.7 + b * 0.2);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, t * 0.15 * (i % 2 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();
      const ang = t * (0.8 + i * 0.25);
      ctx.fillStyle = pal[pal.length - 1];
      ctx.fillRect(cx + Math.cos(ang) * rx - 5, cy + Math.sin(ang) * ry - 5, 10, 10);
    }
  } else if (v.pic === 'bloom') {
    const cx = w * v.px, cy = h * v.py;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + t * 0.3;
      const rad = 40 + (Math.sin(t * 2 + i * b) * 0.5 + 0.5) * 120 * (0.5 + a * 0.3);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      ctx.stroke();
    }
  } else if (v.pic === 'spiral') {
    const cx = w / 2, cy = h / 2;
    ctx.lineWidth = 3;
    for (let arm = 0; arm < 4; arm++) {
      ctx.strokeStyle = pal[(arm % (pal.length - 1)) + 1];
      ctx.beginPath();
      for (let i = 0; i < 140; i++) {
        const ang = i * 0.16 * a + t * 1.4 + (arm * Math.PI) / 2;
        const r = i * 1.9 * (0.5 + b * 0.25);
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r * 0.72;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (v.pic === 'pendwave') {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w;
      const y = h / 2 + Math.sin(t * (1.2 + i * 0.11 * a)) * (h * 0.38);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.fillRect(x - 10, y - 10, 20, 20);
    }
  } else {
    // (bars)
    const cols = 32;
    const bw = w / cols;
    for (let i = 0; i < cols; i++) {
      const mag = Math.abs(Math.sin(i * 0.35 * a + t * 2.4) * Math.cos(i * 0.15 * b - t * 1.1));
      const bh = mag * (h - 24);
      ctx.fillStyle = pal[(Math.floor(mag * (pal.length - 1))) + 1] || pal[pal.length - 1];
      ctx.fillRect(i * bw + 2, h - bh, bw - 4, bh);
    }
  }
}

/** the picture of a thing, over w by h, at a second of its own */
function paint(g, w, h, o, sec) {
  const k = w / 640;
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.scale(k, k);
  draw(g, 640, h / k, { pic: o.pic, palette: o.palette, slant: o.slant ?? 50, bend: o.bend ?? 50, px: (o.px ?? 50) / 100, py: (o.py ?? 50) / 100, t: timeAt(o, sec) });
  g.restore();
}
root.S88MovingPictures = { PICTURES, PALETTES, SETTINGS, timeAt, draw, paint };
})(typeof window !== 'undefined' ? window : globalThis);
