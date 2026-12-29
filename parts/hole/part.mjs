import { cm, groups } from '../../tools/instruments/core.mjs';

// Relative areas per distance from the mouth. Brass positions are
// fractions of the path, woodwind positions are in metres.
export const vents = ports => ports.reduce((sum,p) => sum + p.diameter**2/p.at, 0);

export function ventLoss(ports, stock) {
  return stock && ports.length ? (stock/vents(ports))**.125 : 1;
}

function cover(shop,p,{ x,y,r },drive,piece) {
  const { shaft,block } = shop;
  const a = (p.angle || 0) * Math.PI / 180;
  const pos = d => [x + Math.sin(a)*d, y, Math.cos(a)*d];
  const pad = pos(r + .007), hinge = pos(r + .004);
  hinge[1] += .014;
  // Lay out the pad flat on the chimney. Open from that stop.
  const motion = { ...drive, pivot: [0, cm(hinge[1]), cm(r + .004)], bias: -1, roll: .29 };
  // Turn each assembly outwards about the bore, including its pivot.
  const begin = shop.draw.length;
  shaft(p.type === 'hole' ? p.of : 'ebony', [0, y, r - .001], p.diameter/2, .003, 'z');
  shaft(p.type === 'hole' ? 'rubber' : p.of, [0, y, r + .002], p.diameter*.62, .003, 'z', motion);
  const lever = p.lever ?? 'nickelSilver';
  if (p.type === 'pad')
    shaft(lever, [0, y, r+.005], p.diameter*.69, .0014, 'z', motion);
  shaft(lever, [-.005, y + .014, r + .004], .0025, .01, 'x');
  block(lever, [0, y + .007, r + .006], [.003, .016, .002], motion);
  shaft(lever, [0, y + .014, r - .002], .0016, .009, 'z');
  for (const q of shop.draw.slice(begin)) {
    if (piece != null) q.piece = piece;
    q.turn = -a;
    if (x) q.offset = cm(x);
  }
  return [hinge,pad];
}

export function portsOn(shop,parts,b,path,ports,ref) {
  groups(ports,6,group => {
    const ends = [];
    for (const p of group) {
      if (parts[p.after] !== b || p.at <= 0 || p.at >= b.length) throw Error('Port outside bore');
      ends.push(...cover(shop,p,path.port(p.at),{ channel: ports.indexOf(p)+1 }));
    }
    shop.bounds('nickelSilver', ends, .01);
  });
  const rows = new Map();
  for (const p of ports) if (p.type==='pad') {
    const seat = path.port(p.at), key = [seat.x,p.angle||0].join('/');
    if (!rows.has(key)) rows.set(key,[]);
    rows.get(key).push({...seat,p});
  }
  for (const row of rows.values()) {
    const {p,x}=row[0], metal=p.lever ?? 'nickelSilver';
    const lo=Math.min(...row.map(s=>s.y)), hi=Math.max(...row.map(s=>s.y))+.014;
    const r=Math.max(...row.map(s=>s.r))+.006;
    const start=shop.draw.length;
    const axle = b.fold ? .0023 : metal==='silver' ? .0014 : .0016;
    for (const side of [-1,1]) {
      // If another row runs down this flank, carry each bank on
      // its outer shaft. An inner shaft would block the other cups.
      const crowded = [...rows.values()].some(other => {
        const angle = (other[0].p.angle || 0)-(p.angle || 0);
        return other[0].x===x && angle*side>0 && Math.abs(angle)<=90 &&
          Math.min(...other.map(s=>s.y))<hi && Math.max(...other.map(s=>s.y))+.014>lo;
      });
      if (crowded) continue;
      const clearance = Math.max(...row.map(s=>s.p.diameter*.69))+axle+.001;
      const u=side*Math.max(clearance,.009+Math.abs(Math.sin((p.angle||0)*Math.PI/180))*.005);
      shop.shaft(metal,[u,lo,r],axle,hi-lo);
      for (const s of row) {
        shop.shaft(metal,[u,s.y+.014,s.r],axle*1.3,r-s.r,'z');
        shop.shaft(metal,[Math.min(0,u),s.y+.014,r],axle,Math.abs(u),'x');
        shop.shaft(metal,[u,s.y,r],axle+.0006,.012);
      }
    }
    for (const q of shop.draw.slice(start)) {
      q.offset=cm(x); q.turn=-(p.angle||0)*Math.PI/180;
    }
    shop.bounds(metal,[[x,lo,0],[x,hi,0]],r+.005);
  }
  const tables = { holes: ports.map(p => p.at), diameters: ports.map(p => p.diameter),
    registerKey: ports.map(p => +(p.role === 'register')) };
  if (!ports.length || ref.masks?.length !== ports.length || !Number.isInteger(ref.low) ||
      !(ref.grips?.length >= 12) || ![...ref.grips, ...ref.masks].every(Number.isInteger)) throw Error('Check port masks and range');
  return { tables, vent: vents(ports)/ref.vent, frame(note,force) {
    let i = note-ref.low;
    while (i < 0) i += 12;
    while (i >= ref.grips.length) i -= 12;
    return [force,...ref.masks.map(mask => force && +(!!(ref.grips[i] & mask)))];
  } };
}

// The hole and its hinged finger stay on their parent when it breaks.
export function covers(shop, holes, path, t, start) {
  const { draw } = shop;
  const body = draw.find(q => q.line && q.line.length > 2) || draw.find(q => q.line);
  for (const [index, hole] of holes.entries()) {
    if (!(hole.at > 0 && hole.at < 1)) throw Error('Hole outside the bore');
    const i = path.findIndex(v => v[3] >= hole.at);
    const a = path[i-1], b = path[i], f = (hole.at - a[3]) / (b[3] - a[3]);
    const place = a.slice(0, 3).map((v, j) => (v + f * (b[j] - v)) / 100);
    const depth = t.wall + (t.bore + ((t.outlet ?? t.bore) - t.bore) * hole.at / start) / 2;
    cover(shop,hole,{ x:place[0], y:place[1], r:depth },{ told:13, threshold:index+1 },body.piece);
  }
}
