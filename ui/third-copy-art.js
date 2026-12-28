// What Third Copy is drawn with: the sheet, the glass with its two rulers, and the lamp. The marks on a sheet are the
// sound's own spectrum. The rulers are the axes: beats along the bottom and kHz up the side, both even, so a sheet lies on
// the glass at its true size. Defines S88ThirdCopyArt { sheet, layout, glass }.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const ROOT2 = Math.SQRT2;
const PAPER = [249, 246, 238], TONER = [30, 28, 33];

/** the marks as a canvas of their own size. dark: 0 to 255, from the top left */
function sheet(dark, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'), image = g.createImageData(w, h), px = image.data;
  for (let i = 0; i < w * h; ++i) {
    const a = (dark[i] / 255) ** .85;
    for (let k = 0; k < 3; ++k) px[4 * i + k] = PAPER[k] + (TONER[k] - PAPER[k]) * a;
    px[4 * i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return c;
}

/** where a sheet SIZE times the original lies on a glass of W by H */
function layout(w, h, size) {
  const left = 36, foot = 26, pad = 10, over = Math.max(ROOT2, size);
  const wide = w - left - pad, tall = h - foot - pad;
  const unit = Math.min(wide / over, tall * ROOT2 / over);
  return { left, foot, pad, over, unit, bottom: h - foot, w: unit * size, h: unit * size / ROOT2,
    beat: beats => left + beats * unit, wide, tall };
}

function ruler(g, w, h, L, beats) {
  g.fillStyle = '#e9e3d2';
  g.fillRect(0, h - L.foot, w, L.foot);
  g.fillRect(0, 0, L.left, h);
  g.strokeStyle = g.fillStyle = '#4a463d';
  g.lineWidth = 1;
  g.font = '600 11px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.beginPath();
  const step = L.unit / beats, every = step * 4 < 26 ? 4 : 1;
  for (let q = 0; L.left + q * step / 4 <= w; ++q) {
    const x = Math.round(L.left + q * step / 4) + .5, long = q % 4 ? 4 : 8;
    if (step < 18 && q % 4) continue;
    g.moveTo(x, h - L.foot);
    g.lineTo(x, h - L.foot + long);
    if (q % (4 * every) === 0 && x < w - 16) g.fillText(String(q / 4), x + (q ? 0 : 5), h - 9);
  }
  const khz = L.unit / ROOT2 / 12;
  for (let k = 0; L.bottom - k * khz >= 0; ++k) {
    const y = Math.round(L.bottom - k * khz) + .5, big = k % 4 === 0;
    g.moveTo(L.left, y);
    g.lineTo(L.left - (big ? 9 : 5), y);
    if (big && k && y > 26) g.fillText(k + 'k', 13, y);
  }
  g.stroke();
  g.save();
  g.font = '500 11px system-ui, sans-serif';
  g.textAlign = 'end';
  g.fillText(msg('copier-beats'), w - 5, h - 9);
  g.textAlign = 'start';
  g.fillText(S88L10n.t('ui-third-copy-art-hz-label'), 5, 12);
  g.restore();
}
/** the sizes that paper comes in, scratched on the edge of the glass */
function corners(g, L, w) {
  g.strokeStyle = 'rgba(214,236,226,.5)';
  g.fillStyle = 'rgba(214,236,226,.75)';
  g.font = '600 11px system-ui, sans-serif';
  g.textAlign = 'end';
  g.textBaseline = 'top';
  g.lineWidth = 1.5;
  for (const [name, size] of [['A5', 1 / ROOT2], ['A4', 1], ['A3', ROOT2]]) {
    const x = L.left + L.unit * size, y = L.bottom - L.unit * size / ROOT2;
    if (x > w || y < -1) continue;
    g.beginPath();
    g.moveTo(x - 12, y + 1);
    g.lineTo(x - 1, y + 1);
    g.lineTo(x - 1, y + 12);
    g.stroke();
    g.fillText(name, x - 5, y + 5);
  }
}

/** s: { page a canvas, size, beats of the original, turn in degrees, playing 0..1 or null, lamp 0..1 or null, still } */
function glass(g, w, h, s) {
  const L = layout(w, h, s.size || 1);
  g.fillStyle = '#17231f';
  g.fillRect(0, 0, w, h);
  const deep = g.createLinearGradient(0, 0, w, h);
  deep.addColorStop(0, 'rgba(120,170,150,.20)');
  deep.addColorStop(.45, 'rgba(60,90,80,.05)');
  deep.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = deep;
  g.fillRect(L.left, 0, w, L.bottom);
  corners(g, L, w);
  if (s.page) {
    g.save();
    g.beginPath();
    g.rect(L.left, 0, w - L.left, L.bottom);
    g.clip();
    g.translate(L.left + L.w / 2, L.bottom - L.h / 2);
    g.rotate((s.turn || 0) * Math.PI / 180);
    g.shadowColor = 'rgba(0,0,0,.55)';
    g.shadowBlur = 14;
    g.shadowOffsetY = 3;
    g.fillStyle = '#f9f6ee';
    g.fillRect(-L.w / 2, -L.h / 2, L.w, L.h);
    g.shadowColor = 'transparent';
    g.imageSmoothingQuality = 'high';
    g.drawImage(s.page, -L.w / 2, -L.h / 2, L.w, L.h);
    if (s.playing != null) {
      // Where it is played is lit from under the glass.
      const x = -L.w / 2 + s.playing * L.w;
      const light = g.createLinearGradient(x - 26, 0, x + 3, 0);
      light.addColorStop(0, 'rgba(88,214,141,0)');
      light.addColorStop(1, 'rgba(88,214,141,.55)');
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = light;
      g.fillRect(Math.max(-L.w / 2, x - 26), -L.h / 2, Math.min(28, x + L.w / 2 + 2), L.h);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#138a4c';
      g.fillRect(x - 1, -L.h / 2, 2, L.h);
    }
    g.restore();
  }
  if (s.lamp != null) {
    const x = L.left + s.lamp * (w - L.left), wide = Math.max(40, w * .11);
    const glow = g.createLinearGradient(x - wide, 0, x + wide, 0);
    glow.addColorStop(0, 'rgba(190,255,214,0)');
    glow.addColorStop(.46, 'rgba(214,255,228,.62)');
    glow.addColorStop(.5, 'rgba(255,255,255,1)');
    glow.addColorStop(.54, 'rgba(214,255,228,.62)');
    glow.addColorStop(1, 'rgba(190,255,214,0)');
    g.save();
    g.beginPath();
    g.rect(L.left, 0, w - L.left, L.bottom);
    g.clip();
    g.fillStyle = glow;
    g.fillRect(x - wide, 0, 2 * wide, L.bottom);
    g.restore();
  }
  ruler(g, w, h, L, s.beats || 4);
  // (the corner that every sheet is pushed into)
  g.fillStyle = '#b3402a';
  g.beginPath();
  g.moveTo(L.left, L.bottom);
  g.lineTo(L.left - 13, L.bottom + 4);
  g.lineTo(L.left - 4, L.bottom + 13);
  g.fill();
}
root.S88ThirdCopyArt = { sheet, layout, glass };
})(window);
