// A cross section. The current, the shells and the beds of kelp are one print.
// Nothing swims until the sound puts it there.
(function (root) {
'use strict';
const ink = '#071639', milk = '#fff7dc', gold = '#ffbe3d';
const tau = Math.PI * 2;
const paths = new Map();

function path(g, color, d, width = 0) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const p = paths.get(d);
  if (width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(p);
  } else {
    g.fillStyle = color;
    g.fill(p);
  }
}

function oval(g, color, x, y, w, h = w, line = 0) {
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, tau);
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = color;
    g.stroke();
  } else {
    g.fillStyle = color;
    g.fill();
  }
}

function kelp(g, x, y, height, color, flip) {
  g.save();
  g.translate(x, y);
  g.scale(flip * height / 200, height / 200);
  path(g, color, 'M0 0 Q-23 -44 3 -97 T5 -200 Q40 -163 14 -98 T22 0Z');
  for (let i = 0; i < 6; ++i) {
    g.save();
    const u = i / 6;
    g.translate(6 - 11 * Math.sin(u * tau), -14 - i * 24);
    g.scale((i % 2 ? -1 : 1) * (1 - u * .6), 1 - u * .55);
    path(g, color, 'M-4 7 C-2 -43 34 -33 45 -82 C62 -27 14 -21 -4 7');
    g.restore();
  }
  g.restore();
}

function bed(g, w, h) {
  const gradient = g.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#24b7ed');
  gradient.addColorStop(.28, '#1664c2');
  gradient.addColorStop(.7, '#112e84');
  gradient.addColorStop(1, '#071337');
  g.fillStyle = gradient;
  g.fillRect(0, 0, w, h);

  // Refracted light and the little lentils of light on the underside of the water.
  g.save();
  g.scale(w / 1000, h / 600);
  path(g, '#b0faff16', 'M112 28H310L64 476H-260Z M406 28H444L234 383Z M740 28H978L364 566Z');
  path(g, '#d6ffff10', 'M135 28H206L44 225Z M610 28H836L154 560Z M966 28H1000V160L641 357Z');
  path(g, '#a5ecff', 'M0 0H1000V24Q900 34 784 25T528 29T268 25T0 30Z');
  path(g, '#e0faff', 'M0 10Q72 27 233 12Q116 36 0 22Z M290 19Q410 31 596 15Q420 40 290 19');
  path(g, '#dbfcff', 'M682 16Q754 22 949 13Q803 32 682 16Z');
  g.restore();
  let seed = 88;
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < w / 15; ++i) {
    const x = roll() * w, y = (.047 + roll() * .058) * h;
    oval(g, '#befbff60', x, y, 3 + roll() * 30, 1.1);
  }
  for (let i = 0; i < w * h / 2000; ++i) {
    const y = roll() * h;
    oval(g, '#fff9df52', roll() * w, y, .3 + roll() * 1.15);
  }
  // Receding banks and curling blades frame the clear water in the middle.
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side < 0 ? w : 0, h);
    g.scale(side, 1);
    for (let k = 0; k < 11; ++k) {
      const x = k / 11;
      kelp(g, w * x * .28, 18, (.3 + roll() * .46) * (1 - x) * h, '#12296566', 1);
    }
    oval(g, '#0c225b', w * .13, 10, w * .47, h * .12);
    for (let k = 0; k < 8; ++k) {
      const x = roll();
      kelp(g, w * x * .2, 12, (.27 + roll() * .29) * (1 - x) * h,
        k % 2 ? '#0b1e51' : '#12559c', k % 3 ? 1 : -1);
    }
    oval(g, ink, 0, 0, .62 * w, .087 * h);
    for (let k = 0; k < 46; ++k) {
      const x = roll(), y = (.9 + x * x * .1 + .12 * roll()) * h;
      oval(g, k % 3 ? '#183366' : '#265091', x * w * .51, y - h, 1 + 8 * roll(), 1 + roll());
    }
    g.restore();
  }
}

// Pearl's upper valve. Each rib grows out of the hinge.
function shell(g) {
  for (let i = -4; i <= 4; ++i) {
    g.save();
    g.rotate(i * .262);
    g.scale(.94, 1.08 - Math.abs(i) * .055);
    path(g, '#d37819', 'M0 4Q-32 -79 -19 -99C-10 -114 10 -114 19 -99Q32 -79 0 4');
    path(g, gold, 'M0 0Q-26 -85 -16 -101Q-2 -116 15 -101Q23 -83 0 0');
    path(g, '#ffe994', 'M-8 -42Q-20 -107 -2 -105Q6 -105 8 -101Q-10 -103 -8 -42');
    g.restore();
  }
  path(g, '#fd9e25', 'M-88 -36Q0 -127 88 -36L72 5H-72Z');
  path(g, '#713e24', 'M-91 -21Q-6 -124 90 -23Q42 10 0 11Q-44 10 -91 -21');
  path(g, '#301f31', 'M-76 -10Q-6 -108 79 -12L54 12H-54Z');
}

function pearl(g, shut, gaze) {
  g.save();
  g.translate(0, -5);
  g.scale(1, 1 - .81 * shut);
  shell(g);
  g.restore();
  if (shut < .8) {
    g.save();
    g.scale(1, 1 - shut);
    oval(g, '#ffde94', 0, -27, 49, 45);
    oval(g, milk, -4, -31, 44, 41);
    oval(g, '#ffffff', -20, -57, 9, 4);
    // Her left eye follows admissions. Her right has never trusted the public.
    for (const side of [-1, 1]) {
      const x = side * 20;
      oval(g, '#fffef2', x, -38, 18);
      oval(g, ink, x + (side < 0 ? gaze * 8 : -3), -40, 5, 8);
      oval(g, ink, x, -38, 18, 18, 2.8);
      g.save();
      g.translate(x, -60);
      g.rotate(side * -.19);
      path(g, ink, 'M-10 0Q0 -3 10 0', 3);
      g.restore();
    }
    path(g, ink, 'M-3 -40Q0 -43 3 -40 M-38 -39L-48 -35 M38 -39L48 -35', 2.6);
    path(g, ink, 'M-8 -10Q0 -15 8 -11', 2.8);
    g.restore();
  }
  // The lower lip is always open for business.
  path(g, '#a9541e', 'M-101 -11Q0 9 101 -11Q67 45 0 42Q-63 44 -101 -11');
  path(g, gold, 'M-101 -11Q0 12 101 -11Q64 29 0 32Q-63 31 -101 -11');
  path(g, '#fff0ad', 'M-101 -11Q-54 -2 0 -5Q54 -2 101 -11Q94 5 72 1Q57 14 40 7Q22 18 0 11'
    + 'Q-21 18 -39 7Q-60 15 -72 1Q-94 6 -101 -11');
  path(g, '#db7f1a', 'M-70 5L-37 26L-58 10 M-38 11L-18 31L-26 13 M38 11L18 31L26 13 M70 5L37 26L58 10');
}

const body = 'M-27 0C-5 -28 31 -20 43 -1C28 22 -6 23 -27 0L-47 16Q-41 0 -47 -16Z';
function visitor(g, f, w, h, still, seat) {
  // On a narrow pane leave room above Pearl for what she has to say.
  const top = w <= 900 ? .21 : .092, bottom = w <= 900 ? .525 : .7;
  const depth = still ? .5 : f.depth;
  const x = w * (.5 + .47 * (still ? -.42 * f.side : f.x));
  const scale = Math.min(w / 535, h / 470, 1.42);
  const y = h * (still ? top + (.2 + (seat % 6) * .13) * (bottom - top)
    : top + depth * (bottom - top));
  const pulse = still ? 0 : f.pulse;
  const size = scale * (.4 + f.size * .88 + pulse * .12);
  g.save();
  g.translate(x, y);
  g.scale(f.side * size, size);
  g.rotate(.23 * (1 - depth));
  g.globalAlpha = .98 - depth * .48;
  path(g, '#86e9ff', 'M-10 -10L-19 -24L10 -15 M-10 12L-19 23L9 13');
  path(g, f.belly ? gold : '#e6fcff', body);
  path(g, f.belly ? '#ff9534' : '#87ceee', 'M-27 0Q6 9 43 -1C28 22 -6 23 -27 0');
  if (f.belly) {
    g.scale(-.36, .36);
    path(g, '#49332c', body);
  }
  g.restore();
  if (!f.rise) return;
  const u = still ? .5 : Math.min(1, f.rise);
  const bx = still ? x : w * (.5 + f.airX * .47);
  const start = still ? y : h * (top + f.airY * (bottom - top));
  const by = start + u * (h * .05 - start);
  const radius = (5 + 11 * (1 - u)) * scale;
  if (f.rise < 1) {
    oval(g, '#ecfeff', bx, by, radius, radius, 1.8);
    oval(g, '#fff', bx - radius * .38, by - radius * .44, radius * .19);
  } else {
    oval(g, milk, bx, h * .05, 16 * scale, 3 * scale, 2);
    for (const dx of [-8, 0, 8]) oval(g, milk, bx + dx, h * .05 - (dx ? 9 : 15), 2);
  }
}

function draw(g, w, h, scene, still) {
  const focus = scene.fish.find(f => f.belly) || scene.fish[0];
  let seat = 0;
  for (const f of scene.fish) visitor(g, f, w, h, still, seat++);
  const shut = still ? Number(!!scene.shut) : Math.min(1, scene.shut * 2);
  g.save();
  g.translate(w * .5, h * .89);
  const scale = Math.min(w / 430, h / 505, 1.8);
  g.scale(scale, scale);
  oval(g, '#060f28', 0, 39, 119, 10);
  pearl(g, shut, still ? 0 : focus?.x ?? 0);
  g.restore();
  if (scene.shut && !still) {
    const r = (1 - scene.shut) * Math.min(w, h) * .63;
    oval(g, '#ffeeba86', w / 2, h * .38, r, r, 2 * scene.shut);
  }
}

function resize(canvas, w, h, ratio) {
  const scale = Math.min(2, ratio || 1);
  const paper = document.createElement('canvas');
  paper.width = canvas.width = Math.round(w * scale);
  paper.height = canvas.height = Math.round(h * scale);
  const back = paper.getContext('2d'), g = canvas.getContext('2d');
  back.scale(scale, scale);
  bed(back, w, h);
  g.scale(scale, scale);
  return (scene, still) => {
    g.drawImage(paper, 0, 0, w, h);
    draw(g, w, h, scene, still);
  };
}
root.S88AquariumArt = { bed, draw, resize };
})(window);
