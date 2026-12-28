// Compile the part list for the Room. Metres until the Room boundary.
// Part defaults are the reference dimensions for the fitted sound.
import { readFileSync } from 'node:fs';
import { bend, shell } from '../parts/tube/part.mjs';
import { bell } from '../parts/bell/part.mjs';
import { cup } from '../parts/mouthpiece/part.mjs';
import { lips } from '../parts/lips/part.mjs';
import { valve } from '../parts/valve/part.mjs';
import { bag } from '../parts/bag/part.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { materials } = JSON.parse(read('ui/table/materials.json'));
const defaults = {};
const value = s => s.includes(',') ? s.split(',').map(Number) : isNaN(+s) ? s : +s;
const fields = words => Object.fromEntries(words.map(word => {
  const [name, v] = word.split('=');
  return [name, value(v)];
}));
const cm = v => +((100 * v).toFixed(5));
const point = a => a.map(cm);
const material = name => {
  const m = materials[name];
  if (!m) throw Error('Unknown material ' + name);
  return m.like ? materials[m.like] : m;
};

export function readParts(name, seen = new Set()) {
  if (seen.has(name) || !/^[a-z-]+$/.test(name)) throw Error('Invalid use ' + name);
  seen.add(name);
  const parts = {};
  for (const line of read('instruments/' + name + '/' + name + '.spl').split('\n')) {
    const [type, id, joint, end, ...set] = line.trim().split(/\s+/);
    if (!type || type.startsWith('#')) continue;
    if (type === 'use') { Object.assign(parts, readParts(id, seen)); continue; }
    if (!/^[a-z]+$/.test(type) || !id || parts[id]) throw Error(line);
    const base = defaults[type] ||= fields(read('parts/' + type + '/part.spl').trim().split(/\s+/));
    if (joint && (!['after', 'feeds'].includes(joint) || !parts[end])) throw Error(line);
    const p = { ...base, ...fields(set) };
    for (const [k, v] of Object.entries(p)) {
      if (!(k in base || k === 'number' || k === 'length')) throw Error(line);
      if (typeof v === 'string') material(v);
      else if (![v].flat().every(q => Number.isFinite(q) && q > 0)) throw Error(line);
    }
    if (p.finish && p.of !== base.of && !set.some(k => k.startsWith('finish=')))
      p.finish = p.of;
    parts[id] = { ...p, type, [joint || 'source']: end };
  }
  return parts;
}

export function assemble(parts) {
  // The existing brass model has one inlet and three valves in series.
  const chain = ['lips', 'mouthpiece', 'tube', 'valve', 'valve', 'valve', 'tube', 'bell'];
  const list = [], ids = new Set();
  for (const type of chain) {
    const one = Object.keys(parts).filter(k => parts[k].type === type &&
      parts[k].after === list.at(-1));
    if (one.length !== 1) throw Error('Expected one ' + type + ' after ' + list.at(-1));
    list.push(one[0]); ids.add(one[0]);
  }
  const [lip, mouth, t, third, second, first, back, flare] = list.map(id => parts[id]);
  const valves = [first, second, third];
  const bagId = Object.keys(parts).find(id => parts[id].feeds === list[0]);
  const feed = parts[bagId];
  const drones = feed ? Object.values(parts).filter(p => p.after === bagId) : [];
  if (feed && (feed.type !== 'bag' || drones.length !== 2 ||
      drones.some(d => d.type !== 'tube' || !d.length)) ||
      ids.size + (feed ? 3 : 0) !== Object.keys(parts).length) throw Error('Unjoined parts');

  const draw = [], solids = [], path = [], buttons = [];
  const extent = [0, 0, 0];
  let grams = 0;
  const weigh = (of, volume) => { grams += 1000 * material(of).density * volume; };
  // Each drawn member belongs to the next collision shape. Zero is the shoe.
  function add(of, at, shape, motion, colour) {
    material(of);
    draw.push({ of, at: point(at), ...shape, motion, colour, piece: solids.length - 1 });
  }
  function box(of, [x, y, z], [w, h, d]) {
    material(of);
    extent[0] = Math.max(extent[0], cm(2 * Math.abs(x) + w));
    extent[1] = Math.max(extent[1], cm(2 * Math.abs(z) + d));
    extent[2] = Math.max(extent[2], cm(y + h / 2));
    solids.push('solid box ' + point([x, z, y - h / 2, w, d, h]).join(' ') + ' of ' + of);
  }
  function rod(of, at, r, l, axis = 'y', motion, colour) {
    add(of, at, { rod: [cm(r), cm(l)], axis }, motion, colour);
  }
  function lathe(of, at, rings, motion, colour) {
    add(of, at, { rings: rings.map(point), axis: 'x' }, motion, colour);
  }
  const zero = [0, 0, 0];
  function pipe(p, points, length, motion) {
    add(p.finish, zero, { line: points.map(point), radius: cm(p.bore / 2 + p.wall) }, motion);
    weigh(p.of, shell(p.bore, p.wall, length));
  }
  function plank(of, at, size) {
    add(of, at, { size: point(size) });
    box(of, at, size);
    weigh(of, size.reduce((a, b) => a * b));
  }

  const y = .245, rail = y + .152, origin = -.225;
  const shop = { rod, lathe, pipe, weigh, rail, buttons, box };
  const x = m => origin + m, mid = x(second.centre);
  const h = Math.sqrt(4 * t.bend ** 2 - t.offset ** 2);
  const front = y + h, z = t.offset, high = [origin, front, z];
  const rim = flare.rim, bore = t.bore / 2 + t.wall;
  const length = flare.span - 2 * Math.PI * back.bend;
  const end = x(back.tail) + length;
  const inlet = mid + 1.5 * second.spacing;
  const outlet = mid - 1.5 * second.spacing;

  plank('walnut', [mid - .065, .009, 0], [.425, .018, .196]);
  function post(a, b, top) {
    const r = .007;
    rod('iron', [a, .018, b], r, top - .018);
    rod('brass', [a, .018, b], .017, .018);
    rod('brass', [a, top - .023, b], .01, .023);
    box('iron', [a, top / 2 + .009, b], [.034, top - .018, .034]);
    weigh('iron', shell(2 * r, .001, top));
  }
  post(mid, -.05, rail);
  post(origin - .035, z, front);
  plank('iron', [mid, rail, -.023], [.081, .014, .07]);
  plank('walnut', [mid, y - first.height / 2, -.025], [.08, .014, .06]);
  const chest = origin - .065;
  weigh('rubber', shell(.036, .003, .055));
  rod('rubber', [chest, front, z], .021, .055, 'x');
  for (let i = 0; i < 6; i++)
    rod('copper', [chest + i * .009, front, z], .024, .004, 'x');
  lips(shop, lip, high);
  box('rubber', [origin - .032, front, z], [.07, .048, .048]);
  if (feed) bag(shop, feed, drones, [chest, front, z]);

  const joint = cup(shop, mouth, high);
  const a = x(t.lead), b = x(back.tail);
  const tilt = Math.asin(z / (2 * t.bend));
  const bow = bend(a, front, z, t.bend, 1, Math.PI + tilt);
  const crook = bend(b, y, 0, back.bend, -1, -tilt);
  const from = t.lead + Math.PI * t.bend;
  const turn = from + a - b;
  const start = turn + Math.PI * back.bend;
  const open = +(start + length).toFixed(9);
  const sleeve = t.slide;
  if (!(a - sleeve > inlet && outlet > b && t.slide >= open * .03))
    throw Error('The main slide must fit between the block and the bend');
  lathe(t.finish, [x(joint), front, z], [[t.start / 2 + t.wall, 0],
    [bore, t.lead - joint - sleeve]]);
  weigh(t.of, shell((t.start + t.bore) / 2, t.wall, t.lead - joint - sleeve));
  weigh(t.sleeve, 2 * shell(2*bore, t.ferrule/2 - bore, sleeve));
  rod(t.sleeve, [a - sleeve, front, z], t.ferrule / 2, sleeve, 'x');
  rod(t.sleeve, [a - sleeve, y, 0], t.ferrule / 2, sleeve, 'x');
  box(t.of, [(a + x(joint)) / 2, front, z], [a - x(joint), 2 * bore, 2 * bore]);
  for (const side of [-1, 1]) {
    const u = mid + side * .066;
    weigh(t.sleeve, Math.PI * (t.brace / 2) ** 2 * (h + 2*z));
    rod(t.sleeve, [u, y, 0], t.brace / 2, h);
    rod(t.sleeve, [u, front, -z], t.brace / 2, 2 * z, 'z');
    box(t.sleeve, [u, y + h / 2, 0], [t.brace, h, 2 * z]);
  }
  pipe(t, [[a - sleeve, front, z], ...bow, [a - sleeve, y, 0]],
    2 * sleeve + Math.PI * t.bend, 'slide');
  box(t.of, [a + t.bend / 2, y + h / 2, z / 2],
    [t.bend + 2 * bore, h + 2 * bore, z + 2 * bore]);
  pipe(t, [[inlet, y, 0], [a - sleeve, y, 0]], a - sleeve - inlet);
  box(t.of, [(a + inlet) / 2, y, 0], [a - inlet, 2 * bore, 2 * bore]);
  for (const [i, p] of valves.entries()) {
    if (p.number !== i + 1) throw Error('Valve order');
    valve(shop, p, t, mid + (i - 1) * second.spacing, y);
  }
  pipe(back, [[outlet, y, 0], ...crook], outlet - b + Math.PI * back.bend);
  box(back.of, [(outlet + b) / 2, y, 0], [outlet - b, 2 * bore, 2 * bore]);
  box(back.of, [b - back.bend / 2, y + h / 2, -z / 2],
    [back.bend + 2 * bore, h + 2 * bore, z + 2 * bore]);
  const bellShape = bell(flare, back, length);
  lathe(flare.finish, [b, front, -z], bellShape.rings);
  weigh(flare.of, bellShape.volume);
  const split = length * .76;
  box(flare.of, [b + split / 2, front, -z], [split, .032, .032]);
  box(flare.of, [(b + split + end) / 2, front, -z], [length - split, 2 * rim, 2 * rim]);

  // Analytic distances, independent of the number of facets.
  const station = (pos, s) => path.push([...point(pos), +(s / open).toFixed(7)]);
  station(high, 0);
  bow.forEach((v, i) => station(v, t.lead + i * Math.PI * t.bend / (bow.length - 1)));
  crook.forEach((v, i) => station(v, turn + i * Math.PI * back.bend / (crook.length - 1)));
  station([end, front, -z], open);

  const spl = ['stands ' + extent.map(v => Math.ceil(v)).join(' '),
    'weighs ' + Math.round(grams), solids.shift(), 'body wreckhorn breaks x',
    ...solids.map(s => s + ' piece wreckhorn')].join('\n');
  const metal = material(flare.of), brass = material(defaults.bell.of);
  const speed = Math.sqrt(metal.along / metal.density * brass.density / brass.along);
  const volume = feed ? Math.PI * feed.radius ** 2 * feed.length : 0;
  const ratios = { open, rim, volume, bore: t.bore, start: start / open,
    loss: defaults.tube.bore / t.bore, pop: mouth.throat / defaults.mouthpiece.throat *
      defaults.mouthpiece.cup / mouth.cup, width: lip.width / defaults.lips.width,
    ring: speed * back.wall / defaults.tube.wall, mass: bellShape.volume * metal.density * 1000,
    wall: t.wall / defaults.tube.wall, stiffness: material(t.of).along / brass.along };
  return { spl, ratios, path, draw, buttons: buttons.map(point), open: cm(open),
    travel: cm(first.travel), mouth: { at: path.at(-1).slice(0, 3), r: cm(rim),
      way: [1, 0, 0], wide: 45 }, adds: valves.map((p, i) => p.add[i]),
    normal: defaults.valve.add, drones: drones.map(d => d.length) };
}

export function header(name, spec) {
  const number = v => String(+v.toPrecision(10));
  const array = a => '{ ' + a.map(number).join(', ') + ' }';
  const values = Object.entries(spec.ratios).map(([k, v]) =>
    '    static constexpr double ' + k + ' = ' + number(v) + ';');
  return [
    '// Generated by tools/table-things.mjs from the joined parts.',
    '#pragma once', 'namespace s88::parts {', 'struct ' + name + ' {',
    ...values,
    '    static constexpr double add[] = ' + array(spec.adds) + ';',
    '    static constexpr double normal[] = ' + array(spec.normal) + ';',
    '    static constexpr double drone[2] = ' + array(spec.drones) + ';',
    '    static constexpr double path[][4] = {',
    ...spec.path.map(p => '        ' + array(p) + ','),
    '    };', '};', '}', ''
  ].join('\n');
}
