// A two-colour sea, a shipping forecaster and her equipment.
// All lengths are in the print's units. Ida's heels are at zero.
(function (root) {
'use strict';
const { C, INK, PAPER, pen, hash, blend } = root.S88GoodnightInk;
const navy = '#23425a', boot = '#df4225', yolk = '#ffbc35', sea = '#7eb6b2';

function shore(p, half, top, bottom, fog) {
  const { g } = p;
  function band(y, end, colour) {
    g.fillStyle = colour;
    g.fillRect(-half, y, half * 2, end - y);
  }
  const horizon = -40;
  band(top, bottom, PAPER);
  band(top, -112, '#b8d8d5');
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
  const rock = half * 0.73;
  p.dot(-rock, -92, 19, 19, '#f3b546');
  g.save();
  g.globalAlpha = 1 - Math.min(1, fog * 1.6);
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    p.shape([[54,-39],[75,-46],[96,-47],[half,-67],[half+20,-32]],
      '#91a699', { line: 0, off: 0 });
    p.shape([[63,-39],[rock,-52],[half,-47],[half+8,-35]],
      '#4c797a', { line: 0 });
    g.restore();
  }
  g.translate(rock, -52);
  p.shape([[-6,1],[-3,-26],[3,-26],[6,1]], C.cream, { raw: true, line: 1 });
  p.fill([[-5,-8],[-4,-15],[4,-15],[5,-8]], boot);
  p.shape([[-3,-26],[-3,-32],[3,-32],[3,-26]], yolk, { raw: true });
  p.line([[-6,-26],[6,-26]], 2.6);
  p.shape([[-5,-32],[0,-36],[5,-32]], boot, { raw: true });
  p.hatch([[0,-36,0,-40],[-2,-24,-2,-21],[1,-6,1,-3]]);
  g.restore();
  if (fog > 0.03) {
    g.save();
    g.globalAlpha = fog;
    for (let k = 0; k < 4; ++k)
      p.oval(0, -54 - k*12, half*1.2, 10, C.white, { line: 0, off: 0 });
    g.restore();
  }
  band(horizon, bottom, sea);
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
  if (s.seconds && !s.hat && (still || s.elapsed < 0.19)) {
    p.shape([[-47,y],[-67,y+32],[-56,y+29],[-72,y+63],
      [-39,y+20],[-53,y+22],[-36,y]], '#ffcf36', { raw: true });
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
  const lift = still ? Number(s.hat > 0) : Math.sin(Math.PI*s.hat);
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
    const look = s.drop ? -2.3 : 1.6;
    p.dot(x+look, s.hat ? -7 : -5, 2, 3);
    p.dot(x+look+0.6, s.hat ? -8 : -6, 0.7, 0.7, C.white);
    p.line([[x-5,-13],[x-1,-15],[x+3,-14]], 1.6);
  }
  p.shape([[0,6],[8,2],[19,4],[32,3],[35,6],[30,10],[17,14],
    [4,12],[-2,9]], '#f6a128', { line: 1.8 });
  p.line([[1,8],[13,10],[26,8],[34,6]], 1.3);
  p.dot(13,5,1.6,0.8);
  // A peaked cap, with the smallest possible anchor.
  g.translate(-4 - 10*lift, -19 - 23*lift);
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
  umbrella(p, s.splash && !still ? -s.landed : d);
}

function water(p, s, y, still) {
  if (s.drop) {
    const t = still ? 0.63 : s.fall;
    const x = -44*s.forecast, at = y + (Math.abs(y)-12)*t*t;
    const w = 2 + 3*s.drop;
    p.shape([[x,at-3*w],[x+w,at],[x,at+w],[x-w,at]], '#3882ac');
    p.dot(x-1,at-1,0.9,1.6,C.white);
  }
  if (s.splash && !still) {
    for (const d of [-1,1]) for (let i = 0; i < 3; i++) {
      const t = 1-s.splash, x = s.landed*44 + d*(7+i*5)*t;
      p.oval(x,-12-(18-i*4)*4*t*(1-t),1.6,2.8,'#4297b5',{ turn: d*t });
    }
  }
}

function draw(g, width, height, scale, s, still = false) {
  const u = Math.min(width / 218, height / 320);
  const base = height*0.81;
  g.setTransform(u*scale,0,0,u*scale,width*scale/2,base*scale);
  const p = pen(g);
  p.unit(u);
  const y = -height*0.48/u;
  shore(p, width/(2*u)+1, -base/u-1, (height-base)/u+1, s.fog);
  cloud(p, s, y, still);
  ida(p, s, still);
  water(p, s, y, still);
}
root.S88WeatherArt = { draw };
})(window);
