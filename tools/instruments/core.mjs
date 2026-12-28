// Metres and kilograms inside the shop. Room meshes use centimetres.
import { readFileSync } from 'node:fs';
import { shell } from '../../parts/tube/part.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const { materials } = JSON.parse(read('ui/table/materials.json'));
const defaults = {};
const value = s => s.includes(',') ? s.split(',').map(Number) : isNaN(+s) ? s : +s;
export const fields = words => Object.fromEntries(words.map(word => {
  const [name, v, extra] = word.split('=');
  if (!name || !v || extra != null) throw Error('Expected field=value, got ' + word);
  return [name, value(v)];
}));
export const cm = v => +((100 * v).toFixed(5));
export const point = a => a.map(cm);
export const material = name => {
  const m = materials[name];
  if (!Object.hasOwn(materials, name)) throw Error('Unknown material ' + name);
  return m.like ? materials[m.like] : m;
};

export const baseOf = type => defaults[type] ||= fields(read('parts/' + type + '/part.spl').trim().split(/\s+/));

export function workshop() {
  const draw = [], solids = [];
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
    if (![x, y, z, w, h, d].every(Number.isFinite) || Math.min(w, h, d) <= 0)
      throw Error('Bad solid of ' + of);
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
    const bore = p.inlet ?? p.bore;
    add(p.finish, zero, { line: points.map(point), radius: cm(p.bore / 2 + p.wall),
      inlet: p.inlet && cm(bore / 2 + p.wall) }, motion);
    weigh(p.of, shell((p.bore + bore) / 2, p.wall, length));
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
  // Finish a group with one call to box or bounds.
  function block(of, at, size, motion) {
    add(of, at, { size: point(size) }, motion);
    weigh(of, size.reduce((a, b) => a * b));
  }
  function shaft(of, at, r, l, axis, motion) {
    rod(of, at, r, l, axis, motion);
    weigh(of, Math.PI * r * r * l);
  }
  return { block, shaft, draw, solids, extent, get grams() { return grams; },
    add, rod, lathe, pipe, weigh, box, plank, post, bounds, cm, point };
}

// One fitted voice may serve many speaking parts. Their reference
// ratios are one. A frame supplies the same channels to every view.
export function fitted(type, model, tables, outlets, voices, frame) {
  const wear = Object.fromEntries(voices.map(v =>
    [v.part, { channel: v.channel, note: v.note, loss: 1 }]));
  return { type, model, tables, outlets: outlets.map(point), voices, frame, wear };
}

export function fittedHeader(name, { type, model, tables }) {
  return ['#pragma once', 'namespace s88::parts {', 'struct ' + name + ' {',
    '    static constexpr auto type = "' + type + '";',
    '    static constexpr int model = ' + model + ';',
    ...Object.entries(tables).map(([key, a]) =>
      '    static constexpr double ' + key + '[] = { ' + a.join(', ') + ' };'),
    '};', '}', ''].join('\n');
}

export function groups(rows, size, draw) {
  for (let i = 0; i < rows.length; i += size) draw(rows.slice(i, i + size));
}

export const speed = (of, ref) => {
  const a = material(of), b = material(ref);
  return Math.sqrt((a.along / a.density) / (b.along / b.density));
};
