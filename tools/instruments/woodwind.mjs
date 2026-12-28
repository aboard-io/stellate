import { folded } from '../../parts/tube/boot.mjs';
import { cm, fitted, groups, material, speed } from './core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export const enums = { role: ['tone', 'register'] };
export const optional = ['length', 'outlet', 'rings', 'flare', 'bell', 'seat', 'crown', 'fold', 'bocal', 'lift'];

// A vent's leverage depends on its area and distance from the mouth.
const vents = ports => ports.reduce((sum, p) => sum + p.diameter**2 / p.at, 0);

export function reference(g) {
  const [{ of, bore, outlet = bore, wall, length: span }] = g.all('tube');
  const [player] = [...g.all('reed'), ...g.all('jet')];
  const ports = [...g.all('hole'), ...g.all('pad')];
  return { of, bore, outlet, wall, span, player: player.of, length: player.length, width: player.width,
    thickness: player.wall, vent: vents(ports), low: 60, masks: ports.map((_, i) => 2**i), grips: [] };
}

function mouth(shop, p, top, radius) {
  const { box, block, shaft } = shop;
  if (p.type === 'jet') {
    if (p.crown) {
      const d = radius*1.16;
      shaft(p.of, [0,top-p.crown,0], d, p.crown);
      shaft(p.of, [0,top-.002,0], d*1.1, .002);
      box(p.of, [0,top-p.crown/2,0], [2.2*d,p.crown,2.2*d]);
    }
    const at = [0, top - p.at, radius + p.wall];
    const size = [p.width, p.length, p.wall];
    block(p.of, at, size);
    shaft('ebony', [0, at[1], radius + p.wall], p.length*.35, p.wall, 'z');
    box(p.of, at, size);
    return;
  }
  if (![1, 2].includes(p.blades)) throw Error('One or two blades');
  top -= p.seat || 0;
  const pair = p.blades === 2, bottom = pair ? top + p.staple : top - p.length;
  if (pair) shaft('brass', [0, top, 0], p.width*.45, p.staple, 'y');
  for (const side of pair ? [-1, 1] : [-1]) {
    const z = side * (pair ? p.wall*.65 : radius);
    block(p.of, [0, bottom + p.length/2, z], [p.width, p.length, p.wall],
      { channel: 0, pivot: [0, cm(bottom), cm(z)], roll: -side * .008 });
  }
  const height = pair ? p.length + p.staple : p.length;
  box(p.of, [0, bottom + p.length - height/2, pair ? 0 : -radius],
    [p.width, height, pair ? p.width : p.wall]);
}

function straight(shop, b, player, h) {
  const { lathe, weigh, box } = shop;
  const top = h + b.length, outlet = b.outlet ?? b.bore;
  const bell = b.bell ?? 0, flare = b.flare ?? outlet;
  if (bell >= b.length) throw Error('Bell longer than bore');
  const inside = y => y < bell ? flare + (outlet-flare)*y/bell :
    outlet + (b.bore-outlet)*(y-bell)/(b.length-bell);
  const radius = y => inside(y)/2 + b.wall;
  const stations = bell ? [0, bell, b.length] : [0, b.length];
  const outer = stations.map(y => [radius(y), y]);
  lathe(b.finish, [0, h, 0], [...outer, ...stations.reverse().map(y => [inside(y)/2, y]),
    outer[0]], null, null, 'y');
  weigh(b.of, shell((outlet+b.bore)/2, b.wall, b.length-bell) +
    shell((flare+outlet)/2, b.wall, bell));
  for (const f of [b.rings ?? []].flat()) {
    if (f > 1) throw Error('Ring outside bore');
    const y = f*b.length, r = radius(y);
    lathe(b.sleeve, [0, h+y, 0], [[r,0],[r+.001,0],[r+.001,.003],[r,.003]], null, null, 'y');
    weigh(b.sleeve, shell(2*r,.001,.003));
  }
  const width = 2 * Math.max(...outer.map(([r]) => r)) + .002;
  box(b.of, [0, h + b.length/2, 0], [width, b.length, width]);
  mouth(shop, player, top, radius(b.length));

  return { end: [0,h,0], port: at => ({ x: 0, y: top-at, r: radius(b.length-at) }) };
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), [b] = g.all('tube'), [player] = [...g.all('reed'), ...g.all('jet')];
  if (parts[b.after] !== stand || parts[player.after] !== b) throw Error('Join stand, bore and player');
  const { plank, block, shaft } = shop;
  const h = stand.height, outlet = b.outlet ?? b.bore;
  plank(stand.of, [0, h/2, 0], [stand.width, h, stand.depth]);
  let place = p => p;
  if (stand.lift) {
    for (const side of [-1,1]) {
      const x = side*stand.width*.42;
      plank(stand.of, [x,h+stand.lift/2,0], [.012,stand.lift,.018]);
    }
    place = shop.across(b.length/2, h+stand.lift+b.bore/2+b.wall);
  }
  const path = b.fold ? folded(shop, b, player, h) :
    straight(shop, b, player, stand.lift ? 0 : h);
  const ports = [...g.all('hole'), ...g.all('pad')];
  groups(ports, 6, group => {
    const ends = [];
    for (const p of group) {
      if (parts[p.after] !== b || p.at <= 0 || p.at >= b.length) throw Error('Port outside bore');
      const a = (p.angle || 0) * Math.PI / 180;
      const { x, y, r } = path.port(p.at);
      const pos = d => [x + Math.sin(a)*d, y, Math.cos(a)*d];
      const pad = pos(r + .007), hinge = pos(r + .002);
      hinge[1] += .014;
      const channel = ports.indexOf(p) + 1;
      const motion = { channel, pivot: [0, cm(hinge[1]), cm(r + .002)], roll: .39 };
      // Turn each assembly outwards about the bore, including its pivot.
      const begin = shop.draw.length;
      shaft('ebony', [0, y, r - .002], p.diameter/2, .003, 'z');
      shaft(p.type === 'hole' ? 'rubber' : p.of, [0, y, r + .006], p.diameter*.62, .003, 'z', motion);
      const lever = p.lever ?? 'nickelSilver';
      if (p.type === 'pad')
        shaft(lever, [0, y, r+.009], p.diameter*.69, .0014, 'z', motion);
      shaft(lever, [-.005, y + .014, r + .002], .0025, .01, 'x');
      block(lever, [0, y + .007, r + .006], [.003, .016, .002], motion);
      shaft(lever, [0, y + .014, r - .002], .0016, .009, 'z');
      for (const q of shop.draw.slice(begin)) {
        q.turn = -a;
        if (x) q.offset = cm(x);
      }
      ends.push(hinge, pad);
    }
    shop.bounds('nickelSilver', ends, .01);
  });
  const tables = { holes: ports.map(p => p.at), diameters: ports.map(p => p.diameter),
    registerKey: ports.map(p => +(p.role === 'register')) };
  const ref = fit.data;
  if (!ports.length || ref.masks?.length !== ports.length || !Number.isInteger(ref.low) ||
      !(ref.grips?.length >= 12) || ![...ref.grips, ...ref.masks].every(Number.isInteger)) throw Error('Check port masks and range');
  const controls = {
    pos: ((b.bore/ref.bore) * (outlet/ref.outlet) * (vents(ports)/ref.vent)) ** .125,
    breath: (material(b.of).loss/material(ref.of).loss * ref.wall/b.wall) ** .5,
    posY: (player.width/ref.width) ** .5,
    damp: player.type === 'jet' ? player.length/ref.length :
      speed(player.of, ref.player) * player.wall/ref.thickness * (ref.length/player.length)**2
  };
  return fitted(fit.type, fit.model, tables, [place(path.end)],
    [{ note: 0, part: player.after, ratio: ref.span / b.length, channel: 0, controls }],
    (note, force) => {
      let i = note - ref.low;
      while (i < 0) i += 12;
      while (i >= ref.grips.length) i -= 12;
      return [force, ...ref.masks.map(mask => force && +(!!(ref.grips[i] & mask)))];
    });
}
