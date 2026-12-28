// Compile the part list for the Room. Metres until the Room boundary.
// Part defaults are the reference dimensions for the fitted sound.
import { readFileSync } from 'node:fs';
import { shell } from '../parts/tube/part.mjs';
import { bell } from '../parts/bell/part.mjs';
import { cup } from '../parts/mouthpiece/part.mjs';
import { lips } from '../parts/lips/part.mjs';
import { valve } from '../parts/valve/part.mjs';
import { bag } from '../parts/bag/part.mjs';
import { folded } from '../parts/tube/fold.mjs';
import { routed } from '../parts/tube/route.mjs';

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

const models = ['trumpet', 'flugelhorn', 'trombone', 'horn', 'tuba', 'cornett'];
const fit = Symbol('fitted dimensions');
const baseOf = type => defaults[type] ||= fields(read('parts/' + type + '/part.spl').trim().split(/\s+/));

export function readParts(name, seen = new Set()) {
  if (seen.has(name) || !/^[a-z-]+$/.test(name)) throw Error('Invalid use ' + name);
  seen.add(name);
  return parseParts(read('instruments/' + name + '/' + name + '.spl'), seen);
}

export function parseParts(text, seen = new Set()) {
  const parts = {};
  for (const line of text.split('\n')) {
    const [type, id, ...set] = line.trim().split(/\s+/);
    if (!type || type.startsWith('#')) continue;
    if (type === 'use') { Object.assign(parts, readParts(id, seen)); continue; }
    if (type === 'fit') {
      if (!models.includes(id)) throw Error(line);
      const ref = fields(set);
      if (!Object.values(ref).every(v => Number.isFinite(v) && v > 0)) throw Error(line);
      parts[fit] = { ...ref, model: models.indexOf(id) };
      continue;
    }
    if (!/^[a-z]+$/.test(type) || !id || parts[id]) throw Error(line);
    const joint = ['after', 'feeds'].includes(set[0]) ? set.splice(0, 2) : [];
    if (joint.length === 1 || set.some(s => !s.includes('='))) throw Error(line);
    const base = baseOf(type), p = { ...base, ...fields(set) };
    for (const [k, v] of Object.entries(p)) {
      if (!(k in base || ['number', 'length', 'curve', 'turns', 'bows', 'rise', 'rotor'].includes(k)))
        throw Error(line);
      if (typeof v === 'string') material(v);
      else if (![v].flat().every(q => Number.isFinite(q) && q > 0)) throw Error(line);
    }
    if (p.finish && p.of !== base.of && !set.some(k => k.startsWith('finish='))) p.finish = p.of;
    parts[id] = { ...p, type, ...(joint.length && { [joint[0]]: joint[1] }) };
  }
  return parts;
}

// Follow joins, independent of declaration order. The bell identifies
// the speaking path. Branches tap it at their parent, including the bag.
function graph(parts) {
  const ids = Object.keys(parts), children = new Map();
  for (const id of ids) {
    const p = parts[id], parent = p.after ?? p.feeds;
    if (parent && !parts[parent]) throw Error('Missing joint ' + parent);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(id);
  }
  const ordered = [];
  function visit(id) {
    ordered.push(id);
    for (const next of children.get(id) || []) visit(next);
  }
  if (children.get(undefined)?.length !== 1) throw Error('Unjoined parts');
  visit(children.get(undefined)[0]);
  if (ordered.length !== ids.length) throw Error('Cycle');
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

export function assemble(parts, ref = parts[fit]) {
  const g = graph(parts);
  const { lip, mouth, route, feed, drones, holes } = g;
  if (!ref) throw Error('Choose a fitted horn');
  const t = route[0] || baseOf('tube'), back = route.at(-1) || t;
  const flare = g.flare, rim = flare?.rim ?? back.bore / 2;
  const steps = [2, 1, 3, ref.model === 3 ? -5 : 5];
  const normal = ref.valve ? steps.map(n => +(ref.valve * (2 ** (n / 12) - 1)).toFixed(5))
    : baseOf('valve').add;
  const flow = g.valves.map((v, i) => {
    const number = v.number ?? i + 1, k = number - 1;
    const length = v.length ?? (Array.isArray(v.add) ? v.add[k] : v.add) ?? Math.abs(normal[k]);
    const radius = Array.isArray(v.bend) ? v.bend[k] : v.bend;
    return { ...v, number, length, radius };
  });
  const valves = [...flow].sort((a, b) => a.number - b.number);
  if (valves.some((v, i) => v.number !== i + 1)) throw Error('Number valves from one');
  const draw = [], solids = [], buttons = [];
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
    if (draw.at(-1)?.piece !== solids.length - 1) throw Error('Empty member');
    extent[0] = Math.max(extent[0], cm(2 * Math.abs(x) + w));
    extent[1] = Math.max(extent[1], cm(2 * Math.abs(z) + d));
    extent[2] = Math.max(extent[2], cm(y + h / 2));
    solids.push('solid box ' + point([x, z, y - h / 2, w, d, h]).join(' ') + ' of ' + of);
  }
  function rod(of, at, r, l, axis = 'y', motion, colour) {
    add(of, at, { rod: [cm(r), cm(l)], axis }, motion, colour);
  }
  function lathe(of, at, rings, motion, colour, axis = 'x') {
    add(of, at, { rings: rings.map(point), axis }, motion, colour);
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

  function post(a, b, top) {
    const r = .007;
    rod('iron', [a, .018, b], r, top - .018);
    rod('brass', [a, .018, b], .017, .018);
    rod('brass', [a, top - .023, b], .01, .023);
    box('iron', [a, top / 2 + .009, b], [.034, top - .018, .034]);
    weigh('iron', shell(2 * r, .001, top));
  }
  function bounds(of, points, r) {
    const axes = zero.map((_, i) => points.map(p => p[i]));
    const lo = axes.map(a => Math.min(...a)), hi = axes.map(a => Math.max(...a));
    box(of, hi.map((v, i) => (v + lo[i]) / 2), hi.map((v, i) => v - lo[i] + 2 * r));
  }
  const shop = { rod, lathe, pipe, weigh, buttons, box, plank, post, bounds, rail: 0 };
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
  function block(mid, y, tube, bank) {
    if (!bank.length) return 0;
    const spacing = bank[0].spacing;
    const span = spacing * (bank.length - 1);
    shop.rail = y + Math.max(...bank.map(p => p.height / 2 + p.travel + p.rise)) + .05;
    if (!bank[0].rotor) {
      const depth = back.bows ? .095 : .055;
      post(mid, -depth, shop.rail);
      plank('iron', [mid, shop.rail, .005 - depth / 2], [span + .033, .014, depth + .025]);
    }
    for (const [i, p] of bank.entries()) {
      const x = mid + i * spacing - span / 2;
      if (i) pipe(tube, [[x - spacing, y, 0], [x, y, 0]], spacing - p.casing);
      valve(shop, p, tube, x, y);
    }
    return span / 2;
  }
  Object.assign(shop, { player, block });
  const layout = route.length === 2 && !route.some(p => p.length) && flare ? folded : routed;
  const list = g.list.map(p => p.type === 'valve' ? flow[g.valves.indexOf(p)] : p);
  const { line, open, length, axis = 'x' } = layout(shop, { ...g, list, valves: flow, t, back });
  const at = line.at(-1), way = axis === 'y' ? [0, 1, 0] : [1, 0, 0];
  const end = at.map((v, i) => v + way[i] * length);
  let mass = 0;
  if (flare) {
    const shape = bell(flare, back, length);
    lathe(flare.finish, at, shape.rings, undefined, undefined, axis);
    const centre = end.map((v, i) => (v + at[i]) / 2);
    box(flare.of, centre, way.map(v => v ? length : 2 * rim));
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
  for (const hole of holes) {
    if (!(hole.at > 0 && hole.at < 1)) throw Error('Hole outside the bore');
    const i = path.findIndex(v => v[3] >= hole.at);
    const a = path[i-1], b = path[i], f = (hole.at - a[3]) / (b[3] - a[3]);
    const place = a.slice(0, 3).map((v, j) => (v + f * (b[j] - v)) / 100);
    rod(hole.of, place, hole.diameter / 2, t.bore / 2 + t.wall + .0005, 'z');
    box(hole.of, place, [hole.diameter, hole.diameter, t.bore + 2 * t.wall]);
  }
  const spl = ['stands ' + extent.map(v => Math.ceil(v)).join(' '),
    'weighs ' + Math.round(grams), solids.shift(), 'body wreckhorn breaks x',
    ...solids.map(s => s + ' piece wreckhorn')].join('\n');
  const metal = material(flare?.of || back.of), brass = material('brass');
  const speed = Math.sqrt(metal.along / metal.density * brass.density / brass.along);
  const volume = feed ? Math.PI * feed.radius ** 2 * feed.length : 0;
  const cupFit = { ...baseOf('mouthpiece'), ...ref };
  const ratios = { open, rim, volume, bore: t.bore, start,
    loss: (ref.bore || baseOf('tube').bore) / t.bore,
    pop: mouth ? mouth.throat / cupFit.throat * (cupFit.cup / mouth.cup) *
      Math.sqrt(cupFit.depth / mouth.depth) : 1,
    width: lip ? lip.width / (ref.width || baseOf('lips').width) : 1,
    ring: speed * back.wall / baseOf('tube').wall, mass: mass || grams,
    wall: t.wall / baseOf('tube').wall, stiffness: material(t.of).along / brass.along };
  return { spl, ratios, path, draw, buttons: buttons.map(point), open: cm(open),
    travels: valves.map(p => cm(p.travel)), travel: cm(valves[0]?.travel || 0),
    mouth: { at: point(end), r: cm(rim), way, wide: 45 },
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
    ...spec.path.map(p => '        ' + array(p) + ','),
    '    };', '};', '}', ''
  ].join('\n');
}
