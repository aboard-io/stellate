// What Advance Notice is drawn with: a yard with the sun low on the right, and a drummer. Time runs from left to right in
// beats. Up from the ground stands what is played; down from it lies what the shadow plays, both from the sound itself. The
// drummer's own shadow is as long as the sound's: his hat's shadow lies where it begins. Defines S88AdvanceNoticeArt:
//   outline(sheet, cols)        the loudest of each column, 0..1 (a square root, so a breath is seen beside a hit)
//   layout(w, h, beats)         x(beat), beat(x), ground, tall
//   main(hits)                  the hit the drummer stands at: loud, and with room before it
//   draw(g, w, h, scene)
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const TAU = 2 * Math.PI;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DARK = '#2a2038', SHADE = 'rgba(44,30,92,.62)';

function outline(sheet, cols) {
  const out = new Float32Array(cols), n = sheet.left.length;
  for (let c = 0; c < cols; ++c) {
    let p = 0;
    for (let i = Math.floor(c * n / cols); i < (c + 1) * n / cols; ++i) p = Math.max(p, Math.abs(sheet.left[i] || 0), Math.abs(sheet.right[i] || 0));
    out[c] = Math.sqrt(Math.min(1, p));
  }
  return out;
}
function layout(w, h, beats) {
  const side = 14, span = w - 2 * side, ground = Math.round(h * .6);
  return { side, span, ground, tall: Math.min(h * .4, 230), foot: h - 24,
    x: beat => side + span * beat / beats, beat: x => (x - side) * beats / span };
}
function main(hits) {
  let best = -1, most = 0;
  hits.forEach((q, k) => {
    const room = q.at - (k ? hits[k - 1].at : 0), worth = q.loud * Math.sqrt(room);
    if (worth > most) { most = worth; best = k; }
  });
  return best;
}

/** The drummer in a yard 100 high, the drum at 0 and the feet to the right of it, as lists of points [x, up].
 * arm: 0 the stick on the skin, 1 as high as it goes */
function drummer(arm) {
  const lift = clamp(arm, 0, 1), elbow = [27 + 5 * lift, 50 + 9 * lift];
  const swing = Math.PI * (1.08 - .62 * lift), hand = [elbow[0] + 15 * Math.cos(swing), elbow[1] - 1 + 15 * Math.sin(swing) * (lift ? 1 : .4)];
  const tip = lift ? [hand[0] + 24 * Math.cos(swing + .06), hand[1] + 24 * Math.sin(swing + .06)] : [-3, 41.5];
  return {
    fill: [
      [[-15, 40], [15, 40], [15, 27], [-15, 27]], // the drum
      [[24, 45], [27, 65], [33, 71], [42, 71], [46, 62], [46, 38], [27, 38]], // the coat
      [[28, 40], [45, 40], [45, 26], [46, 2], [51, 0], [38, 0], [38, 25], [35, 26], [31, 3], [32, 0], [22, 0], [26, 4]], // the legs
      [[29, 86], [31, 94], [38, 99], [45, 94], [47, 86], [49, 84], [27, 84]], // the hat
    ],
    round: [[38, 80, 8.2], [38, 100, 3]], // the head, and the bobble
    line: [[[-9, 27], [9, 0]], [[9, 27], [-9, 0]], [[36, 66], elbow, hand]],
    stick: [hand, tip],
    scarf: [[31, 72], [44, 72], [45, 68], [30, 67]],
  };
}
/** one of him, through a rule that says where each point goes */
function figure(g, pose, to, look) {
  const path = pts => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = to(x, y); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); };
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = g.strokeStyle = look.ink;
  g.beginPath();
  // (one shape, so that a shadow is as dark where it crosses itself)
  for (const pts of pose.fill) {
    let area = 0;
    pts.forEach(([x, y], i) => { const [p, q] = pts[(i + 1) % pts.length]; area += x * q - p * y; });
    (area > 0 ? pts : pts.slice().reverse()).forEach(([x, y], i) => { const [a, b] = to(x, y); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
    g.closePath();
  }
  for (const [x, y, r] of pose.round) for (let i = 0; i <= 20; ++i) {
    const [a, b] = to(x + r * Math.cos(TAU * i / 20), y + r * Math.sin(TAU * i / 20));
    if (i) g.lineTo(a, b);
    else g.moveTo(a, b);
  }
  for (const [pts, r] of [...pose.line.map((l, i) => [l, i < 2 ? 1 : 3.2]), [pose.stick, 1.1]]) for (let i = 0; i + 1 < pts.length; ++i) {
    const [p, q] = [pts[i], pts[i + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * r, ny = (q[0] - p[0]) / d * r;
    [[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]].forEach(([x, y], j) => {
      const [a, b] = to(x, y);
      if (j) g.lineTo(a, b);
      else g.moveTo(a, b);
    });
    g.closePath();
  }
  g.fill('nonzero');
  if (!look.whole) return;
  g.fillStyle = '#e9a27c';
  g.beginPath();
  const [hx, hy] = to(37, 79), k = look.k;
  g.arc(hx, hy, 7 * k, 0, TAU);
  g.fill();
  g.fillStyle = DARK;
  path(pose.fill[3]);
  g.fill();
  g.beginPath();
  g.arc(hx - 3.6 * k, hy + .6 * k, 1.05 * k, 0, TAU);
  g.fill();
  g.fillStyle = '#e2572f';
  path(pose.scarf);
  g.fill();
  path([[-15, 40], [15, 40], [15, 36.5], [-15, 36.5]]);
  g.fillStyle = '#f4e3c6';
  g.fill();
}

/** scene: { beats, dry, wet (outlines), hits [{ beat, long }], main, early, at (beats) or null, hit, shade (0..1: how loud each is now),
 *   heard, held, still } */
function draw(g, w, h, s) {
  const L = layout(w, h, s.beats), { ground, tall } = L;
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#3b4470');
  sky.addColorStop(.55, '#b97486');
  sky.addColorStop(1, '#ffc78a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, ground);
  // The lower the sun, the longer the shadow.
  const low = clamp(Math.log2(s.early * 16) / 6, 0, 1), sun = { x: w - Math.max(34, w * .07), y: ground - tall * (1.02 - low * .94) }, r = Math.min(24, w * .05);
  const glow = g.createRadialGradient(sun.x, sun.y, r * .5, sun.x, sun.y, tall * 1.5);
  glow.addColorStop(0, 'rgba(255,238,190,.95)');
  glow.addColorStop(.14, 'rgba(255,214,140,.55)');
  glow.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, ground);
  g.fillStyle = '#fff3cf';
  g.beginPath();
  g.arc(sun.x, sun.y, r, 0, TAU);
  g.fill();
  const floor = g.createLinearGradient(0, ground, 0, h);
  floor.addColorStop(0, '#e9b583');
  floor.addColorStop(1, '#b98670');
  g.fillStyle = floor;
  g.fillRect(0, ground, w, h - ground);

  const shape = (list, up, high) => {
    g.beginPath();
    g.moveTo(L.side, ground);
    list.forEach((v, i) => g.lineTo(L.side + (i + .5) * L.span / list.length, ground + up * v * high));
    g.lineTo(L.side + L.span, ground);
    g.closePath();
  };
  if (s.dry) {
    shape(s.dry, -1, tall * .5);
    g.fillStyle = s.heard === 'shadow' ? 'rgba(90,52,74,.22)' : 'rgba(90,52,74,.62)';
    g.fill();
  }
  if (s.wet) {
    shape(s.wet, 1, (L.foot - ground) * 1.5);
    g.save();
    g.clip();
    g.fillStyle = s.heard === 'dry' ? 'rgba(44,30,92,.18)' : 'rgba(44,30,92,.5)';
    g.fillRect(0, ground, w, L.foot - ground);
    g.restore();
  }
  const q = s.hits[s.main];
  if (q) {
    // He stands behind his drum, and the drum is where the hit is.
    const k = tall / 104, x = L.x(q.beat), far = L.x(q.beat) - L.x(q.beat - q.long), deep = (L.foot - ground) * .84;
    const slant = far / 100;
    if (q.long && s.heard !== 'dry') {
      // The block: from where the shadow begins to the hit.
      const from = x - far, block = g.createLinearGradient(from, 0, x, 0);
      block.addColorStop(0, 'rgba(44,30,92,.13)');
      block.addColorStop(1, 'rgba(44,30,92,.30)');
      g.fillStyle = block;
      g.fillRect(from, ground, far, L.foot - ground);
      g.save();
      g.beginPath();
      g.rect(0, ground, w, L.foot - ground);
      g.clip();
      figure(g, drummer(1 - s.shade), (a, b) => [x + a * k * .5 - b * slant, ground + b / 104 * deep], { ink: SHADE });
      g.restore();
    }
    figure(g, drummer(1 - s.hit), (a, b) => [x + a * k, ground + 2 - b * k], { ink: DARK, whole: true, k });
    if (q.long && s.heard !== 'dry') {
      const from = x - far, y = ground + (L.foot - ground) * .5;
      g.fillStyle = '#fff';
      g.strokeStyle = 'rgba(44,30,92,.9)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(from, ground - 5);
      g.lineTo(from, L.foot);
      g.stroke();
      g.beginPath();
      g.arc(from, y, s.held ? 16 : 13, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(from + 3, y - 5);
      g.lineTo(from - 3, y);
      g.lineTo(from + 3, y + 5);
      g.stroke();
      g.font = '700 ' + (s.held ? 17 : 14) + 'px system-ui, sans-serif';
      const text = s.label, wide = g.measureText(text).width + 16, tx = clamp(from - wide / 2, 4, w - wide - 4), ty = ground - (s.held ? 74 : 34);
      g.fillStyle = 'rgba(255,250,240,.95)';
      g.beginPath();
      g.roundRect(tx, ty, wide, s.held ? 30 : 25, 7);
      g.fill();
      g.fillStyle = DARK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, tx + wide / 2, ty + (s.held ? 16 : 13));
    }
  }
  // the beats, along the bottom
  g.fillStyle = '#5b3d4b';
  g.fillRect(0, L.foot, w, h - L.foot);
  g.fillStyle = g.strokeStyle = '#ffe7cf';
  g.font = '600 12px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 1;
  g.beginPath();
  const each = L.span / s.beats, some = each < 30 ? 4 : 1;
  for (let b = 0; b <= s.beats; ++b) {
    const x = Math.round(L.x(b)) + .5;
    g.moveTo(x, L.foot);
    g.lineTo(x, L.foot + 5);
    if (b < s.beats && b % some === 0) g.fillText(String(b + 1), x + (b ? 0 : 4), L.foot + 14);
  }
  g.stroke();
  g.font = '500 11px system-ui, sans-serif';
  g.textAlign = 'end';
  g.fillText(msg('copier-beats'), w - 8, L.foot + 14);
  if (s.at != null) {
    g.fillStyle = 'rgba(255,255,255,.95)';
    g.fillRect(Math.round(L.x(s.at)) - 1, 0, 2, L.foot);
  }
}
root.S88AdvanceNoticeArt = { outline, layout, main, draw, drummer };
})(window);
