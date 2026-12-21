// The video engine's programs running behind the video track, the clip art and photos it uses, and the small scope.

import { clamp, song } from './base.js';
import { ui } from './state.js';
import { on } from './actions.js';
import { saveUiStateSync } from './save.js';
import { scheduleRender } from './render.js';
import { ensureVideoProject } from './video.js';

const PAINT_PAL = (() => {
  const HUES = [[15, 0, 0], [15, 5, 0], [15, 9, 0], [15, 13, 0], [12, 15, 0], [5, 15, 0], [0, 15, 4], [0, 15, 11], [0, 12, 15], [0, 6, 15], [3, 0, 15], [9, 0, 15], [15, 0, 15], [15, 0, 8]];
  const p = [0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xFF0, 0x0FF, 0xF0F, 0xF80, 0x8F0, 0x08F, 0xF08, 0x80F, 0x0F8, 0x964, 0x888];
  for (let k = 0; k < 16; ++k) p.push(k * 0x111);
  for (const h of HUES) for (let k = 0; k < 16; ++k) {
    const g = h.map(v => k < 10 ? Math.round(v * (k + 1) / 10) : Math.round(v + (15 - v) * (k - 9) / 8));
    p.push((g[0] << 8) | (g[1] << 4) | g[2]);
  }
  return p;
})();

export const vizRuntime = {
  icons: new Map(),
  iconsLoaded: false,
  iconsLoading: false,
  photos: [],
  photosLoaded: false,
  photosLoading: false,
  vseStarted: false,
  vseLoading: false,
};

function ensureClipartLoaded() {
  if (vizRuntime.iconsLoaded || vizRuntime.iconsLoading) return;
  vizRuntime.iconsLoading = true;
  fetch('clipart/icons.json').then(r => r.ok ? r.json() : null).then(data => {
    if (data && Array.isArray(data.icons)) {
      for (const ic of data.icons) {
        if (!ic || !ic.id || !ic.px) continue;
        try {
          const bin = atob(ic.px);
          const rgba = new Uint8ClampedArray(16 * 16 * 4);
          for (let i = 0; i < Math.min(256, bin.length); ++i) {
            const idx = bin.charCodeAt(i);
            if (idx === 0) continue;
            const c = PAINT_PAL[idx] || 0;
            rgba[i * 4] = ((c >> 8) & 15) * 17;
            rgba[i * 4 + 1] = ((c >> 4) & 15) * 17;
            rgba[i * 4 + 2] = (c & 15) * 17;
            rgba[i * 4 + 3] = 255;
          }
          vizRuntime.icons.set(ic.id, new ImageData(rgba, 16, 16));
        } catch (e) {}
      }
      vizRuntime.iconsLoaded = true;
      stampClipartIcons();
    }
  }).catch(() => {});
}

export function stampClipartIcons() {
  if (!vizRuntime.iconsLoaded) { ensureClipartLoaded(); return; }
  document.querySelectorAll('canvas.track-art-icon[data-art-icon]').forEach(cvs => {
    const id = cvs.getAttribute('data-art-icon');
    const img = vizRuntime.icons.get(id) || vizRuntime.icons.get('synthesizer');
    if (!img) return;
    const g = cvs.getContext('2d');
    if (g) { g.clearRect(0, 0, 16, 16); g.putImageData(img, 0, 0); }
  });
}

export function ensureVizLoaded() {
  ensureClipartLoaded();
  if (!vizRuntime.photosLoaded && !vizRuntime.photosLoading) {
    vizRuntime.photosLoading = true;
    fetch('photos/index.json').then(r => r.ok ? r.json() : null).then(arr => {
      if (Array.isArray(arr)) {
        vizRuntime.photos = arr.map(x => ({ id: x.id, name: x.name, cat: x.cat || 'PHOTO', file: x.file }));
        vizRuntime.photosLoaded = true;
        scheduleRender();
      }
    }).catch(() => {});
  }
  if (!vizRuntime.clipsLoaded && !vizRuntime.clipsLoading) {
    vizRuntime.clipsLoading = true;
    fetch('clips/index.json').then(r => r.ok ? r.json() : null).then(arr => {
      if (Array.isArray(arr)) {
        vizRuntime.clips = arr.map(x => ({ id: x.id, name: x.name, file: x.file, fps: x.fps || 12 }));
        vizRuntime.clipsLoaded = true;
        scheduleRender();
      }
    }).catch(() => {});
  }
}

const GLOBE = 11, STARS = 4; // (generators, by number: src/vse88)

function applyVseSettings() {
  const X = window.S88Vse;
  if (!X || !X.ready() || !vizRuntime.vseStarted) return;
  const P = X.P, MS = X.MS;
  X.set(0, P.GEN, GLOBE);
  X.set(0, P.FADER, 255);
  X.set(0, P.SPEED, 52);
  X.set(0, P.BLEND, 0);
  X.set(0, P.SEED, 7);
  X.set(1, P.GEN, STARS);
  X.set(1, P.FADER, 96);
  X.set(1, P.SPEED, 36);
  X.set(1, P.BLEND, 0);
  X.set(2, P.FADER, 0);
  X.set(3, P.FADER, 0);
  X.master(MS.SCAN, 1);
  X.master(MS.TRAILS, 64);
  X.master(MS.PULSE, 3);
  const s = song();
  X.master(MS.TEMPO, Math.round(((s && s.bpm) || 120) * 100));
}

export function ensureVseStarted() {
  const X = window.S88Vse;
  if (!X || vizRuntime.vseStarted || vizRuntime.vseLoading) return;
  vizRuntime.vseLoading = true;
  X.load().then(() => {
    vizRuntime.vseLoading = false;
    if (!X.ready()) return;
    X.start(30, true);
    vizRuntime.vseStarted = true;
    applyVseSettings();
  }).catch(() => { vizRuntime.vseLoading = false; });
}

window.ensureVseStarted = ensureVseStarted;

export function drawMiniScope(samples) {
  const cvs = document.getElementById('mini-scope-cvs');
  if (!cvs) return;
  const g = cvs.getContext('2d');
  if (!g) return;
  const w = cvs.width, h = cvs.height;
  g.fillStyle = '#04121c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(76, 184, 196, 0.22)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, h * 0.5);
  g.lineTo(w, h * 0.5);
  g.stroke();
  g.strokeStyle = '#99ff66';
  g.lineWidth = 1.4;
  g.beginPath();
  if (samples && samples.length) {
    const step = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; ++x) {
      const v = clamp(samples[x * step] || 0, -1, 1);
      const y = h * 0.5 - v * (h * 0.44);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  } else {
    g.moveTo(0, h * 0.5);
    g.lineTo(w, h * 0.5);
  }
  g.stroke();
}

on({
  toggle_viz() {
    ui.viz_open = !ui.viz_open;
    if (ui.viz_open) {
      ensureVideoProject();
      ensureVizLoaded();
      ensureVseStarted();
    }
    saveUiStateSync();
    scheduleRender();
  },
});
