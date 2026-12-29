import { woodwind, windFit } from '../../parts/tube/part.mjs';
import { vents, portsOn } from '../../parts/hole/part.mjs';
import { mouth, drive } from '../../parts/reed/part.mjs';
import { fitted } from './core.mjs';

export const enums = { role: ['tone', 'register'] };
export const optional = ['length', 'outlet', 'rings', 'flare', 'bell', 'seat', 'crown', 'fold', 'bocal', 'lift'];

export function reference(g) {
  const [{ of, bore, outlet = bore, wall, length: span }] = g.all('tube');
  const [player] = [...g.all('reed'), ...g.all('jet')];
  const ports = [...g.all('hole'), ...g.all('pad')];
  return { of, bore, outlet, wall, span, player: player.of, length: player.length, width: player.width,
    thickness: player.wall, vent: vents(ports), low: 60, masks: ports.map((_, i) => 2**i), grips: [] };
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), [b] = g.all('tube'), [player] = [...g.all('reed'), ...g.all('jet')];
  if (parts[b.after] !== stand || parts[player.after] !== b) throw Error('Join stand, bore and player');
  const { plank } = shop;
  const h = stand.height;
  const mounted = shop.hold(b.fold ? 'across' : stand.lift ? 'flute' : 'reed',{ height:1.46 });
  if (!mounted) plank(stand.of, [0, h/2, 0], [stand.width, h, stand.depth]);
  let place = p => p;
  if (stand.lift) {
    for (const side of [-1,1]) {
      const x = side*stand.width*.42;
      if (!mounted) plank(stand.of, [x,h+stand.lift/2,0], [.012,stand.lift,.018]);
    }
    place = shop.across(b.length/2, h+stand.lift+b.bore/2+b.wall);
  }
  const path = woodwind(shop,b,player,stand.lift ? 0 : h);
  if (!b.fold) mouth(shop,player,path.top,path.radius);
  if (mounted && !b.fold) {
    const { y,r } = path.port(b.length*(stand.lift ? .22 : .56));
    const tip = path.top-(player.seat || 0)+(player.blades === 2 ? player.staple+player.length : 0);
    Object.assign(shop.support, { grip:place([0,tip,0]), seat:place([stand.lift ? -r : 0,y,0]),
      radius:stand.lift ? 0 : r, width:2*r });
  }
  const ports = portsOn(shop,parts,b,path,[...g.all('hole'), ...g.all('pad')],fit.data);
  const { ratio, ...air } = windFit(b,fit.data,ports.vent);
  const controls = { ...air, ...drive(player,fit.data) };
  return fitted(fit.type,fit.model,ports.tables,[place(path.end)],
    [{ note:0, part:player.after, ratio, channel:0, controls }],ports.frame);
}
