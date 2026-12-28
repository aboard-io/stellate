import { cm, fitted, groups } from './core.mjs';
import { shell } from '../../parts/tube/part.mjs';

export const models = { clarinet: 8 };
export const enums = { role: ['tone', 'register'] };
export const optional = ['length'];

// Single attacks, following the Room clarinet's GRIP and HIGH.
// Six holes, thumb and register, then the levers in playing order.
function fingers(note) {
  const low = [127|4096,127|8192,127|16384,127,127|32768,63,31,47,15,15|2048,
    7,7|1024,3,1,2,0,512,256,256|128];
  const high = [61,29|32768,45|32768,13|32768,13|2048|32768,5|32768,21|32768];
  let d = note - 50;
  while (d < 0) d += 12;
  while (d > 39) d -= 12;
  return d >= 33 ? high[d-33] | 128 : d >= 19 ? low[d-19] | 129 : low[d];
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), [b] = g.all('tube'), [reed] = g.all('reed');
  if (parts[b.after] !== stand || parts[reed.after] !== b) throw Error('Join stand, bore and reed');
  const { plank, lathe, block, box, weigh, shaft } = shop;
  const h = stand.height, top = h + b.length, r = b.bore / 2 + b.wall;
  plank(stand.of, [0, h/2, 0], [stand.width, h, stand.depth]);
  lathe(b.finish, [0, h, 0], [[.036, 0], [.023, .028], [r, .104],
    [r, b.length - .073], [.009, b.length], [.003, b.length],
    [b.bore/2, b.length - .073], [b.bore/2, .104], [.029, 0], [.036, 0]], null, null, 'y');
  weigh(b.of, shell(b.bore, b.wall, b.length) + shell(.03, b.wall, .05));
  for (const at of [.005, .104, .309, .521, .587])
    shaft('nickelSilver', [0, h + at, 0], at < .01 ? .035 : r + .001, .003, 'y');
  box(b.of, [0, h + b.length/2, 0], [.072, b.length, .072]);
  block(reed.of, [0, top - reed.length/2, -.012], [reed.width, reed.length, reed.wall],
    { channel: 0, pivot: [0, cm(top - reed.length), -1.2], roll: .036 });
  box(reed.of, [0, top - reed.length/2, -.012], [reed.width, reed.length, reed.wall]);

  const ports = [...g.all('hole'), ...g.all('pad')];
  groups(ports, 6, group => {
    const ends = [];
    for (const p of group) {
      if (parts[p.after] !== b || p.at >= b.length) throw Error('Port outside bore');
      const a = (p.angle || 0) * Math.PI / 180, y = top - p.at;
      const pos = d => [Math.sin(a)*d, y, Math.cos(a)*d];
      const pad = pos(r + .007), hinge = pos(r + .002);
      hinge[1] += .014;
      const channel = ports.indexOf(p) + 1;
      const motion = { channel, pivot: [0, cm(hinge[1]), cm(r + .002)], roll: .39 };
      // Turn each assembly outwards about the bore, including its pivot.
      const begin = shop.draw.length;
      shaft('ebony', [0, y, r - .002], p.diameter/2, .003, 'z');
      shaft(p.type === 'hole' ? 'rubber' : p.of, [0, y, r + .006], p.diameter*.62, .003, 'z', motion);
      const lever = p.lever ?? 'nickelSilver';
      shaft(lever, [-.005, y + .014, r + .002], .0025, .01, 'x');
      block(lever, [0, y + .007, r + .006], [.003, .016, .002], motion);
      shaft(lever, [0, y + .014, r - .002], .0016, .009, 'z');
      for (const q of shop.draw.slice(begin)) q.turn = -a;
      ends.push(hinge, pad);
    }
    shop.bounds('nickelSilver', ends, .01);
  });
  const tables = { holes: ports.map(p => p.at), diameters: ports.map(p => p.diameter),
    registerKey: ports.map(p => +(p.role === 'register')) };
  return fitted('WIND', fit.model, tables, [[0, h, 0]],
    [{ note: 0, part: reed.after, ratio: fit.length / b.length, channel: 0 }],
    (note, force) => {
      const down = fingers(note);
      const keys = [2,4,8,16,32,64,128,1,256,512,1024,2048,2,8,1,
        4096,8192,16384,32768,16,32,64,16|32];
      return [force, ...ports.map((p, i) => force && +(!!(down & keys[i])))];
    });
}
