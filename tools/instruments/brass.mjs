import { shell, brassPath, brassFit } from '../../parts/tube/part.mjs';
import { bell } from '../../parts/bell/part.mjs';
import { cup } from '../../parts/mouthpiece/part.mjs';
import { lips } from '../../parts/lips/part.mjs';
import { covers, ventLoss } from '../../parts/hole/part.mjs';
import { block, controls } from '../../parts/valve/part.mjs';
import { bag } from '../../parts/bag/part.mjs';
import { cm, point, material, baseOf } from './core.mjs';

export const models = { trumpet: 0, flugelhorn: 1, trombone: 2, horn: 3, tuba: 4, cornett: 5 };

export const optional = ['thumb', 'number', 'length', 'curve', 'turns', 'bows', 'rise', 'rotor', 'inlet', 'outlet'];

function airPath(parts, { ordered, children, roots }) {
  if (roots.length !== 1) throw Error('Unjoined parts');
  const bell = ordered.find(k => parts[k].type === 'bell');
  const main = new Set();
  // A bare bore may have side holes and a feed but no flared end.
  const last = bell || ordered.findLast(k => parts[k].type === 'tube' &&
    parts[parts[k].after]?.type !== 'bag') || ordered.at(-1);
  for (let k = last; k; k = parts[k].after) main.add(k);
  const list = [...main].reverse().map(k => parts[k]);
  const branches = ordered.filter(k => !main.has(k)).map(k => parts[k]);
  const all = list.concat(branches);
  const feed = all.find(p => p.type === 'bag');
  // A drone is one path from its stock to a free end. Count the
  // lengths of joined sections once per path, not one reed per tube.
  const drones = [];
  for (const id of ordered) {
    if (main.has(id) || parts[id].type !== 'tube' ||
        children.get(id)?.some(k => parts[k].type === 'tube')) continue;
    let length = 0, p = parts[id];
    while (p?.type === 'tube' && !list.includes(p)) {
      length += p.length ?? p.lead;
      p = parts[p.after];
    }
    drones.push({ ...parts[id], length });
  }
  const valves = all.filter(p => p.type === 'valve');
  if (valves.length > 4) throw Error('Too many valves');
  const route = list.filter(p => p.type === 'tube');
  const holes = all.filter(p => p.type === 'hole');
  const slide = all.find(p => p.type === 'slide');
  const lip = all.find(p => p.type === 'lips'), mouth = all.find(p => p.type === 'mouthpiece');
  return { list, route, feed, drones, valves, holes, slide, lip, mouth, flare: parts[bell] };
}

export function compile(parts, ref, graph, shop) {
  const g = airPath(parts, graph);
  const contact = { height:1.46 };
  if (shop.hold('brass',contact)) shop.post = () => {};
  const buttons = shop.buttons = [];
  const { rod, lathe, weigh, box, post, draw } = shop;
  const { lip, mouth, route, feed, drones, holes } = g;
  const t = route[0] || baseOf('tube'), back = route.at(-1) || t;
  const flare = g.flare, rim = flare?.rim ?? back.bore / 2;
  const steps = [2, 1, 3, ref.model === 3 ? -5 : 5];
  const normal = ref.valve ? steps.map(n => +(ref.valve * (2 ** (n / 12) - 1)).toFixed(5))
    : baseOf('valve').add;
  const flow = g.valves.map((v, i) => {
    const number = v.number ?? i + 1, k = number - 1;
    const length = v.length ?? (Array.isArray(v.add) ? v.add[k] : v.add) ?? Math.abs(normal[k]);
    const radius = Array.isArray(v.bend) ? v.bend[k] : v.bend;
    return { ...v, number, length, radius, bypass: steps[k] < 0 };
  });
  const valves = [...flow].sort((a, b) => a.number - b.number);
  if (valves.some((v, i) => v.number !== i + 1)) throw Error('Number valves from one');
  function player(high) {
    const [x, y, z] = high, chest = x - .065;
    if (lip) {
      post(chest + .03, z, y);
      weigh('rubber', shell(.036, .003, .055));
      rod('rubber', [chest, y, z], .021, .055, 'x');
      for (let i = 0; i < 6; i++)
        rod('copper', [chest + i * .009, y, z], .024, .004, 'x');
      lips(shop, lip, high);
      box('rubber', [x - .032, y, z], [.07, .048, .048]);
    }
    if (feed) {
      const at = lip ? chest : x;
      post(at - feed.length * .58, z, y - feed.radius * .9);
      bag(shop, feed, drones, [at, y, z]);
    }
    return mouth ? cup(shop, mouth, high) : 0;
  }
  shop.player = player;
  shop.valves = (mid, y, tube, bank) => block(shop, back, mid, y, tube, bank);
  const list = g.list.map(p => p.type === 'valve' ? flow[g.valves.indexOf(p)] : p);
  const { line, open, length, angle = 0, axis = 'x' } = brassPath(shop, { ...g, list, valves: flow, t, back });
  const at = line.at(-1), way = axis === 'y' ? [0, 1, 0] : [Math.cos(angle), Math.sin(angle), 0];
  const end = at.map((v, i) => v + way[i] * length);
  let mass = 0;
  if (flare) {
    const shape = bell(flare, back.outlet ? { ...back, bore: back.outlet } : back, length);
    lathe(flare.finish, at, shape.rings, undefined, undefined, axis);
    if (angle) draw.at(-1).angle = angle;
    const centre = end.map((v, i) => (v + at[i]) / 2);
    box(flare.of, centre, way.map(v => Math.abs(v) * length + 2 * rim * Math.sqrt(1 - v*v)));
    weigh(flare.of, shape.volume);
    mass = shape.volume * material(flare.of).density * 1000;
  }
  // The centreline is sampled for impact positions only. Facet count
  // never sets the tuning.
  let distance = 0;
  const stations = line.map((v, i) => {
    if (i) distance += Math.hypot(...v.map((x, j) => x - line[i-1][j]));
    return distance;
  });
  if (!(open > 0) || !Number.isFinite(distance)) throw Error('Invalid air path');
  const start = (open - length) / open;
  const path = line.map((v, i) => [...point(v), +(stations[i] / (distance || 1) * start).toFixed(7)]);
  if (length) path.push([...point(end), 1]);
  covers(shop, holes, path, t, start);
  if (holes.length && t.thumb) {
    const i = path.findIndex(v=>v[3]>=t.thumb);
    const a=path[i-1], b=path[i], u=(t.thumb-a[3])/(b[3]-a[3]);
    const [x,y]=a.map((v,j)=>(v+u*(b[j]-v))/100);
    rod('ebony',[x,y,-t.wall-(t.bore+(t.outlet-t.bore)*t.thumb/start)/2-.0003],.0037,.001,'z');
    draw.at(-1).piece=draw.find(q=>q.line).piece;
  }
  const metal = material(flare?.of || back.of);
  const volume = feed ? Math.PI * feed.radius ** 2 * feed.length : 0;
  const cupFit = { ...baseOf('mouthpiece'), ...ref };
  const ratios = { open, rim, volume, bore: t.bore, start,
    ...brassFit(t,back,ref,metal,rim,open),
    pop: mouth ? mouth.throat / cupFit.throat * (cupFit.cup / mouth.cup) *
      Math.sqrt(cupFit.depth / mouth.depth) : 1,
    width: lip ? lip.width / (ref.width || baseOf('lips').width) : 1,
    mass: mass || shop.grams };
  ratios.loss *= ventLoss(holes,ref.vent);
  const motions = {
    upper: { dial: 'LIPS', rest: 100, factor: -.0022, told: 3, gain: .25, move: [0, 1, 0] },
    lower: { dial: 'LIPS', rest: 100, factor: -.0022, told: 3, gain: .25, move: [0, -1, 0] },
    slide: { dial: 'LENGTH', rest: 100, factor: cm(open) / 200, gain: 0, move: [1, 0, 0] },
    bag: { told: 4, raw: true, gain: .42, bias: -.28, scale: [0, 0, 1] }
  };
  const handles = controls(shop, valves, motions);
  const pull = draw.find(q => q.motion === 'slide' && q.line)?.line;
  if (pull) handles.push({ dial: 'LENGTH', at: pull[Math.floor(pull.length / 2)],
    by: [cm(open) * .03, 0, 0], motion: 'slide', shape: 'pull' });
  if (lip) handles.push({ dial: 'LIPS', at: path[0].slice(0, 3), by: [0, 3, 0] });
  const strap = draw.find(q => q.motion === 'bag' && q.colour);
  if (strap) {
    const [x, y, z] = strap.at, [[r, a], [, b]] = strap.rings;
    handles.push({ dial: 'BREATH', at: [x + (a+b)/2, y, z + r], by: [0, -2*r, 0],
      motion: { ...motions.bag, move: [0, 0, r] } });
  }
  const wear = { joint: { slot: 5 }, dent: { slot: 6, count: 3, at: 35, depth: 40 } };
  if (shop.support) {
    shop.support.grip = line[0];
    shop.support.width = Math.max(t.bore+2*t.wall,back.bore+2*back.wall,...valves.map(v=>v.casing+2*t.wall));
    if (holes.length) {
      const [x,y,z] = line[Math.floor(line.length*.22)];
      shop.support.seat = [x,y-t.wall-t.bore/2-.0045,z];
      shop.support.tip = -12;
    } else shop.support.candidates = draw.flatMap(q => {
      if (q.motion) return [];
      if (q.line) return q.line.map(([x,y,z]) => [x,y-q.radius,z]);
      return q.axis === 'y' && q.rod?.[1] > 2 ? [q.at] : [];
    }).map(p => p.map(v => v/100));
  }
  return { group: 'wreckhorn', motions, handles, wear, ratios, path, draw, buttons: buttons.map(point), open: cm(open),
    travels: valves.map(p => cm(p.travel)), travel: cm(valves[0]?.travel || 0),
    mouth: { at: point(end), r: cm(rim), way, wide: 45 },
    holes: holes.length, metal: metal.is === 'metal',
    shortNormal: normal.slice(0, 3).map(v => v * (1 + normal[3] / (ref.valve || open))),
    shortAdd: steps[3] < 0 && valves.length === 4 ?
      valves.slice(0, 3).map(v => v.length * (open - valves[3].length) / open) : [],
    adds: valves.map((p, i) => Math.sign(steps[i]) * p.length), steps, normal,
    model: ref.model, reference: ref.length || 0, player: !!lip, drones: drones.map(d => d.length) };
}

export function header(name, spec, thing) {
  const number = v => String(+v.toPrecision(10));
  const array = a => '{ ' + (a.length ? a : [0]).map(number).join(', ') + ' }';
  const values = Object.entries(spec.ratios).map(([k, v]) =>
    '    static constexpr double ' + k + ' = ' + number(v) + ';');
  const dial = key => thing.dials.findIndex(q => q.id === key);
  const keys = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'].slice(0, spec.adds.length).map(dial);
  if (keys.includes(-1)) throw Error('Missing valve dial');
  return [
    '// Generated by tools/table-things.mjs from the joined parts.',
    '#pragma once', '#include "Dials.h"', 'namespace s88::parts {', 'struct ' + name + ' {',
    '    using Dials = tabletop::dials::' + thing.id.replaceAll('-', '_') + ';',
    '    static constexpr int model = ' + spec.model + ';',
    '    static constexpr bool metal = ' + spec.metal + ';',
    '    static constexpr int holes = ' + spec.holes + ';',
    ...(spec.shortAdd.length ? ['    static constexpr double shortNormal[] = ' + array(spec.shortNormal) + ';'] : []),
    '    static constexpr double shortAdd[] = ' + array(spec.shortAdd) + ';',
    '    static constexpr bool player = ' + spec.player + ';',
    '    static constexpr double reference = ' + spec.reference + ';',
    '    static constexpr int valves = ' + keys.length + ', drones = ' + spec.drones.length + ';',
    '    static constexpr int keys[] = ' + array(keys) + ';',
    '    static constexpr int steps[] = ' + array(spec.steps) + ';',
    '    static constexpr int slide = ' + dial('LENGTH') + ';',
    ...values,
    '    static constexpr double add[] = ' + array(spec.adds) + ';',
    '    static constexpr double normal[] = ' + array(spec.normal) + ';',
    '    static constexpr double drone[] = ' + array(spec.drones) + ';',
    '    static constexpr double path[][4] = {',
    ...(spec.worldPath || spec.path).map(p => '        ' + array(p) + ','),
    '    };', '};', '}', ''
  ].join('\n');
}
