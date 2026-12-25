// A two-colour sea, a shipping forecaster and her equipment.
// All lengths are in the print's units. Ida's heels are at zero.
(function (root) {
'use strict';
const { C, INK, PAPER, pen, hash, blend } = root.S88GoodnightInk;
const navy = '#23425a', boot = '#df4225', yolk = '#ffbc35', sea = '#7eb6b2';

function band(g, half, y, end, colour) {
  g.fillStyle = colour;
  g.fillRect(-half, y, half * 2, end - y);
}

function shoreSky(p, half, top, bottom) {
  const { g } = p;
  band(g, half, top, bottom, PAPER);
  band(g, half, top, -112, '#b8d8d5');
  // The blue plate runs out of ink just short of the horizon.
  g.fillStyle = '#b8d8d5';
  for (let y = -112; y < -55; y += 2) {
    const r = (-55 - y) / 26;
    g.beginPath();
    for (let x = -half + y % 4; x < half; x += 4) {
      g.moveTo(x-r, y);
      g.lineTo(x, y-r);
      g.lineTo(x+r, y);
      g.lineTo(x, y+r);
    }
    g.fill();
  }
  p.dot(-half * 0.73, -92, 19, 19, '#f3b546');
}

function shoreHills(p, half) {
  const { g } = p;
  const rock = half * 0.73;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    p.shape([[54,-39],[75,-46],[96,-47],[half,-67],[half+20,-32]],
      '#91a699', { line: 0, off: 0 });
    p.shape([[63,-39],[rock,-52],[half,-47],[half+8,-35]],
      '#4c797a', { line: 0 });
    g.restore();
  }
  g.save();
  g.translate(rock, -52);
  p.shape([[-6,1],[-3,-26],[3,-26],[6,1]], C.cream, { raw: true, line: 1 });
  p.fill([[-5,-8],[-4,-15],[4,-15],[5,-8]], boot);
  p.shape([[-3,-26],[-3,-32],[3,-32],[3,-26]], yolk, { raw: true });
  p.line([[-6,-26],[6,-26]], 2.6);
  p.shape([[-5,-32],[0,-36],[5,-32]], boot, { raw: true });
  p.hatch([[0,-36,0,-40],[-2,-24,-2,-21],[1,-6,1,-3]]);
  g.restore();
}

function shoreFog(p, half, fog) {
  if (fog <= 0.03) return;
  const { g } = p;
  g.save();
  g.globalAlpha = fog;
  for (let k = 0; k < 4; ++k)
    p.oval(0, -54 - k*12, half*1.2, 10, C.white, { line: 0, off: 0 });
  g.restore();
}

function shoreSea(p, half, bottom) {
  const { g } = p;
  const horizon = -40;
  band(g, half, horizon, bottom, sea);
  p.line([[-half,-40],[0,-40],[half,-40]], 1.4, { ink: navy });
  for (let i = 0; i < 82; ++i) {
    const x = (2*hash(i, 4)-1)*half, y = -38 + hash(i, 5)*(bottom+38);
    const w = 3 + 13*hash(i, 8);
    p.line([[x-w,y],[x,y-1],[x+w,y]], 1.5, { ink: i%4 ? C.cream : '#497b80' });
  }
  for (const x of [-56, 53]) {
    p.shape([[x-7,7],[x+8,8],[x+7,47],[x-7,45]], C.bark, { raw: true });
    p.hatch([[x-4,14,x-3,38],[x+4,25,x+4,41],[x-2,14,x,27]]);
    p.oval(x, 47, 16, 2, sea, { ink: C.cream, line: 1.3, off: 0 });
  }
  p.shape([[-75,4],[75,4],[75,15],[-75,15]], C.bark, { raw: true });
  p.shape([[-59,-9],[59,-9],[75,5],[-75,5]], '#e4ad6d', { raw: true });
  for (let i = -3; i <= 3; i++) {
    p.line([[i*17,-9],[i*21,5],[i*21,15]], 1.25, { raw: true });
    p.dot(i*21+4, 10, 1.2);
  }
  p.oval(0, -1, 52, 3.8, '#965333', { line: 0 });
}

let cachedShore = null;
function makeLayer(width, height, scale, u, base, render) {
  const canvas = root.document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(u * scale, 0, 0, u * scale, width * scale / 2, base * scale);
  const p = pen(ctx);
  p.unit(u);
  render(p);
  return canvas;
}

function shore(p, width, height, scale, u, base, fog) {
  const { g } = p;
  const half = width / (2 * u) + 1, top = -base / u - 1, bottom = (height - base) / u + 1;
  const alpha = 1 - Math.min(1, fog * 1.6);
  if (typeof root.document?.createElement === 'function') {
    const key = width + '|' + height + '|' + scale;
    if (!cachedShore || cachedShore.key !== key) {
      cachedShore = {
        key,
        sky: makeLayer(width, height, scale, u, base, lp => shoreSky(lp, half, top, bottom)),
        hills: makeLayer(width, height, scale, u, base, lp => shoreHills(lp, half)),
        sea: makeLayer(width, height, scale, u, base, lp => shoreSea(lp, half, bottom)),
      };
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(cachedShore.sky, 0, 0);
    if (alpha > 0) {
      g.save();
      g.globalAlpha = alpha;
      g.drawImage(cachedShore.hills, 0, 0);
      g.restore();
    }
    g.setTransform(u * scale, 0, 0, u * scale, width * scale / 2, base * scale);
    shoreFog(p, half, fog);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(cachedShore.sea, 0, 0);
    g.setTransform(u * scale, 0, 0, u * scale, width * scale / 2, base * scale);
    return;
  }
  shoreSky(p, half, top, bottom);
  g.save();
  g.globalAlpha = alpha;
  shoreHills(p, half);
  g.restore();
  shoreFog(p, half, fog);
  shoreSea(p, half, bottom);
}

function cloud(p, s, y, still) {
  const { g } = p;
  g.save();
  g.translate(0, y);
  const size = 0.84 + s.cloud * 0.22;
  g.scale(size, size);
  const shape = p.shape([[-60,1],[-73,-5],[-71,-17],[-59,-21],[-53,-32],
    [-40,-35],[-31,-31],[-22,-44],[-5,-48],[9,-44],[18,-31],[31,-35],
    [45,-30],[49,-21],[62,-22],[72,-13],[69,-3],[51,1],[6,3]],
    blend(C.white, '#617889', s.cloud), { line: 2.2 });
  p.inside(shape, () => {
    p.shape([[-80,-14],[-55,-7],[-41,-10],[-26,-6],[1,-12],[19,-7],
      [36,-10],[61,-6],[80,-18],[76,12],[-76,12]],
    blend('#ceddd9', '#35485b', s.cloud), { line: 0, off: 0 });
  });
  p.line([[-44,-20],[-39,-24],[-32,-24],[-27,-21]], 1.3);
  p.line([[18,-31],[19,-27],[18,-24]]);
  p.line([[-23,-34],[-18,-39],[-10,-42]], 2.6, { ink: C.white });
  p.hatch([[42,-13,45,-16],[47,-13,50,-16],[52,-13,55,-16]]);
  g.restore();
  if (s.seconds && !s.hat && (still || s.elapsed < 0.52)) {
    // Leave the drop a clear path down the other edge.
    g.save();
    g.translate(0, y);
    g.scale(s.bolt || -s.forecast, 1);
    p.shape([[-52,-3],[-76,35],[-60,31],[-82,73],
      [-36,19],[-54,22],[-30,-3]], '#ffcc38', { raw: true, line: 2.4 });
    p.fill([[-49,0],[-69,30],[-56,26],[-59,26],[-40,0]], C.cream);
    p.hatch([[-84,36,-92,40],[-78,22,-88,19],[-53,49,-48,56]], 2);
    g.restore();
  }
}

function wellington(p, side) {
  const { g } = p;
  g.save();
  g.scale(side, 1);
  p.rope([[11,-33],[17,-24],[22,-15]], 6, yolk);
  p.shape([[14,-21],[30,-22],[32,-13],[44,-13],[52,-9],[52,-3],
    [46,0],[16,0],[13,-5]], boot, { line: 2.1 });
  p.shape([[13,-22],[30,-23],[31,-19],[13,-18]], '#f46a39', { raw: true });
  p.line([[15,-2],[30,-1],[47,-2],[52,-4]], 3);
  p.line([[39,-11],[45,-10],[47,-8]], 2, { ink: C.white });
  g.restore();
}

function umbrella(p, side) {
  const { g } = p;
  g.save();
  g.scale(side, 1);
  p.rope([[19,-56],[23,-41],[35,-32]], 14, navy);
  p.line([[42,-57],[42,-26],[39,-24],[36,-27]], 3.2);
  p.oval(36,-32,7,5,C.cream);
  p.line([[34,-31],[37,-30],[40,-31]], 1.2);
  p.shape([[18,-38],[23,-47],[32,-52],[42,-54],[52,-52],[61,-46],[66,-38],
    [58,-40],[54,-37],[47,-40],[42,-37],[35,-40],[30,-37],[24,-40]],
    '#ffbe31', { line: 1.8 });
  for (const d of [-1, 1])
    p.line([[42,-54],[42+d*9,-48],[42+d*12,-38]], 1.1);
  p.dot(42,-55,2);
  g.restore();
}

function scarf(p, wind) {
  const { g } = p;
  const d = Math.abs(wind);
  g.save();
  g.scale(wind < 0 ? -1 : 1, 1);
  const end = 27 + d*58, y = -43 - d*32;
  const tail = p.limb([[6,-66],[22,-62-d*13],[end*0.74,y-3],[end,y]],
    9, 11, boot);
  p.inside(tail, () => {
    for (let x = 18; x < end+5; x += 9)
      p.line([[x-4,-83],[x+4,-38]], 3.5, { ink: C.cream });
  });
  for (let i = -2; i <= 2; ++i)
    p.line([[end+4,y+i*1.7],[end+9,y+i*2.2+2]], 1.3);
  g.restore();
}

function ida(p, s, still) {
  const { g } = p, d = s.forecast;
  const lift = !s.hat ? 0 : still ? 1 : 0.82 + 0.18*Math.sin(Math.PI*s.hat);
  const glance = !still && !lift && s.landed;
  wellington(p, -1);
  wellington(p, 1);
  scarf(p, still ? Math.sign(s.wind)*0.4 : s.wind);
  g.save();
  g.scale(d, 1);
  // One wing tucked behind the back, with the tips showing.
  p.oval(-20,-43,12,16,navy,{ turn: 0.28 });
  p.shape([[-26,-37],[-37,-35],[-35,-31],[-38,-25],[-26,-26]], C.white);
  p.oval(0,-37,26,20,C.cream);
  p.shape([[-14,-67],[-23,-56],[-28,-32],[-20,-26],[3,-25],[24,-29],
    [23,-49],[15,-64]], navy, { line: 2.2 });
  p.line([[-5,-62],[2,-46],[1,-25]], 1.6);
  for (const x of [-5, 8]) for (const y of [-47,-36])
    p.oval(x,y,2.2,2.3,yolk,{ line: 1 });
  p.line([[-24,-42],[-17,-39],[-11,-41]], 1.5, { ink: C.cream });
  p.limb([[-15,-65],[0,-61],[15,-64]], 9, 9, boot);
  p.hatch([[-8,-66,-6,-59],[-4,-65,-3,-58],[9,-65,7,-59]], 1.9, PAPER);
  g.save();
  g.translate(0,-85);
  g.rotate(-0.09 - lift*0.22);
  p.shape([[-21,-4],[-19,-15],[-9,-21],[5,-22],[16,-16],[20,-3],
    [18,11],[8,19],[-9,20],[-22,13],[-27,5],[-23,6],[-26,0]], C.white,
  { line: 2.2 });
  p.oval(-12,8,5,3,'#edaa89',{ line: 0 });
  for (const x of [-2, 11]) {
    p.oval(x,-3,5.6,8,C.white,{ line: 1.5 });
    const look = glance ? 2*d*s.landed : s.drop ? -2.3 : 1.6;
    const eye = lift ? -7 : glance ? 1 : -5;
    p.dot(x+look, eye, 2, 3);
    p.dot(x+look+0.6, eye-1, 0.7, 0.7, C.white);
    p.line([[x-5,-13],[x-1,-15],[x+3,-14]], 1.6);
  }
  p.shape([[0,6],[8,2],[19,4],[32,3],[35,6],[30,10],[17,14],
    [4,12],[-2,9]], '#f6a128', { line: 1.8 });
  p.line([[1,8],[13,10],[26,8],[34,6]], 1.3);
  p.dot(13,5,1.6,0.8);
  // A peaked cap, with the smallest possible anchor.
  g.translate(-4 - 5*lift, -19 - 26*lift);
  g.rotate(-0.13 - 0.36*lift);
  p.shape([[-15,2],[-22,-6],[-18,-12],[-2,-14],[15,-11],[20,-5],[14,1]],
    C.cream, { line: 2 });
  p.shape([[-16,-2],[14,-2],[16,3],[-15,4]], navy, { raw: true });
  p.shape([[0,3],[16,1],[26,4],[21,6],[5,6]], INK);
  p.oval(2,-4,6,6,navy);
  p.dot(2,-7,1,1,yolk);
  p.hatch([[2,-6,2,-1],[-1,-3,2,-1],[2,-1,5,-3]], 1.6, yolk);
  g.restore();
  g.restore();
  umbrella(p, d);
}

const blue = '#389aca', foam = '#a6e5ed';
const radius = weight => 5 + 8*Math.sqrt(weight);

function water(p, s, y, still) {
  const { g } = p;
  if (s.drop) {
    const t = still ? 0.63 : s.fall;
    const x = 44*(s.target || -s.forecast);
    const w = radius(s.drop);
    const bottom = y + w + (-12-y-w)*t*t;
    g.save();
    g.translate(x, bottom);
    p.shape([[0,-3.2*w],[0.8*w,-1.7*w],[w,-w],[0.7*w,-0.25*w],
      [0,0],[-0.7*w,-0.25*w],[-w,-w],[-0.8*w,-1.7*w]],
      blue, { line: 2 });
    p.line([[-0.3*w,-1.9*w],[-0.57*w,-1.2*w],[-0.5*w,-0.8*w]],
      0.38*w, { ink: C.white });
    p.dot(0.38*w,-0.54*w,0.22*w,0.15*w,foam);
    g.restore();
  }
  if (!s.splash || still) return;

  // Flatten against the toe, then throw a crown out over the water.
  const t = 1-s.splash, arc = 4*t*(1-t);
  const size = radius(s.impact ?? s.drop)/9;
  g.save();
  g.translate(44*s.landed, -11);
  g.scale(size*s.landed, size);
  p.oval(0,0,12+5*arc,2+4*s.splash,blue,{ line: 1.5 });
  const h = 4+12*arc;
  p.shape([[-10,0],[-16,-h*0.7],[-6,-h*0.4],[-2,-h],
    [4,-h*0.45],[18,-h],[11,0],[0,2]], foam, { line: 1.4 });
  p.line([[-9,-2],[0,0],[10,-2]], 2.5, { ink: C.white });
  for (const [dx,dy] of [[-15,13],[11,24],[29,15]]) {
    const x = dx*(0.55+t*0.75), y = -5-dy*arc;
    p.oval(x,y,2.5,4,blue,{ turn: dx/30, line: 1.2 });
    p.dot(x-0.6,y-1,0.9,1.2,C.white);
  }
  g.restore();
}

function layout(width, height) {
  return { u: Math.min(width / 218, height / 320), base: height*0.81 };
}

function draw(g, width, height, scale, s, still = false) {
  const { u, base } = layout(width, height);
  g.setTransform(u*scale,0,0,u*scale,width*scale/2,base*scale);
  const p = pen(g);
  p.unit(u);
  const y = -height*0.48/u;
  shore(p, width, height, scale, u, base, s.fog);
  cloud(p, s, y, still);
  ida(p, s, still);
  water(p, s, y, still);
}
root.S88WeatherArt = { draw, layout };
})(window);
