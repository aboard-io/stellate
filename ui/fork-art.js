// The fork, and the window it lies against (docs/FORK.md). A tine is as long as it is set, and the steam is the rubbing
// itself: nothing here is there to look busy. Defines S88ForkArt.
(function (root) {
'use strict';
const TINE = 13, GAP = 11, NECK = 178, PX = 2.05; // (a tine of 60 mm is 123 px of the drawing's own)
const WIDTH = 4 * TINE + 3 * GAP, TALL = 470;
const xOf = k => k * (TINE + GAP);
/** a fork of the lengths MM, tines up. Its place (0, 0) is the left of its first tine, at the foot of the tines */
function fork(mm, id) {
  const tips = mm.map(v => NECK - v * PX), n = v => v.toFixed(1);
  let d = `M0 ${NECK}`;
  tips.forEach((y, k) => {
    const x = xOf(k), r = TINE / 2;
    d += `L${x} ${n(y + 13)}Q${x + 1} ${n(y)} ${x + r} ${n(y)}Q${x + TINE - 1} ${n(y)} ${x + TINE} ${n(y + 13)}L${x + TINE} ${NECK}`;
    if (k < 3) d += `A${GAP / 2} ${GAP / 2} 0 0 0 ${x + TINE + GAP} ${NECK}`;
  });
  const c = WIDTH / 2, W = WIDTH;
  d += `C${W} ${NECK + 44} ${c + 10} ${NECK + 52} ${c + 7} ${NECK + 86}L${c + 6} ${NECK + 150}`;
  d += `C${c + 8} ${NECK + 210} ${c + 15} ${NECK + 236} ${c + 14} ${NECK + 268}A14 15 0 0 1 ${c - 14} ${NECK + 268}`;
  d += `C${c - 15} ${NECK + 236} ${c - 8} ${NECK + 210} ${c - 6} ${NECK + 150}L${c - 7} ${NECK + 86}C${c - 10} ${NECK + 52} 0 ${NECK + 44} 0 ${NECK}Z`;
  const shine = tips.map((y, k) => `M${xOf(k) + 3.6} ${n(y + 14)}V${NECK - 2}`).join('')
    + `M5 ${NECK + 6}C7 ${NECK + 40} ${c - 5} ${NECK + 52} ${c - 3.4} ${NECK + 88}V${NECK + 150}C${c - 5} ${NECK + 212} ${c - 10} ${NECK + 238} ${c - 9} ${NECK + 264}`;
  return `<svg viewBox="-6 0 ${W + 12} ${TALL}" width="${W + 12}" height="${TALL}" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".12"><stop offset="0" stop-color="#f7f9fb"/><stop offset=".34" stop-color="#b9c4cd"/>
<stop offset=".55" stop-color="#e9eef2"/><stop offset=".78" stop-color="#8b99a6"/><stop offset="1" stop-color="#66737f"/></linearGradient></defs>
<path class="fk-metal" d="${d}" fill="url(#${id})" stroke="#4b5964" stroke-width="1.2" stroke-linejoin="round"/>
<path d="${shine}" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" opacity=".85"/></svg>`;
}
const lot = k => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
/** what is outside: a garden in the evening. Drawn once */
function garden(el, w, h, dpr) {
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const g = el.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#16324a');
  sky.addColorStop(.5, '#2f5f73');
  sky.addColorStop(.72, '#c98a5b');
  sky.addColorStop(1, '#2b3a35');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let row = 0; row < 3; row++) {
    const y = h * (.70 + row * .09);
    g.fillStyle = ['#38564f', '#24403b', '#142823'][row];
    g.beginPath();
    g.moveTo(0, h);
    for (let i = 0; i <= 14; i++) {
      const x = w * i / 14, r = w * (.05 + .05 * lot(i + row * 31));
      g.lineTo(x, y);
      g.arc(x, y - h * .03 * lot(i * 3 + row), r, Math.PI, 0);
    }
    g.lineTo(w, h);
    g.fill();
  }
  g.fillStyle = 'rgba(255,214,140,.85)';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w * lot(i + 7), h * (.66 + .1 * lot(i + 70)), 2.2, 0, 7); g.fill(); }
}
/** steam on the inside of the glass, as thick as it can be, with the drops that ran down it */
function steam(el, w, h, dpr) {
  el.width = Math.round(w * dpr / 2);
  el.height = Math.round(h * dpr / 2);
  const g = el.getContext('2d');
  g.setTransform(dpr / 2, 0, 0, dpr / 2, 0, 0);
  g.fillStyle = 'rgba(214,226,231,.86)';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    const x = w * lot(i), y = h * lot(i + 100), r = 60 + 120 * lot(i + 200), c = g.createRadialGradient(x, y, 0, x, y, r);
    c.addColorStop(0, `rgba(${i % 2 ? '255,255,255' : '176,196,204'},.22)`);
    c.addColorStop(1, 'rgba(210,224,230,0)');
    g.fillStyle = c;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'destination-out';
  g.lineCap = 'round';
  for (let i = 0; i < Math.max(7, w / 62); i++) {
    const x = w * lot(i + 300), y = h * .8 * lot(i + 400), l = h * (.06 + .26 * lot(i + 500));
    g.strokeStyle = 'rgba(0,0,0,.42)';
    g.lineWidth = 1.5 + 2 * lot(i + 600);
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + 4, y + l / 3, x - 4, y + l * .6, x + 1, y + l);
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.beginPath();
    g.ellipse(x + 1, y + l, 3, 4.4, 0, 0, 7);
    g.fill();
  }
}
root.S88ForkArt = { fork, garden, steam, WIDTH, TALL, NECK, PX, TINE, xOf };
})(window);
