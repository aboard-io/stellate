// Metres and kilograms inside the shop. Room meshes use centimetres.
import { existsSync, readFileSync } from 'node:fs';
import { catalog } from '../materials.mjs';
import { shell, sweep } from '../../parts/tube/part.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const { materials } = catalog();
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

export function baseOf(type, family) {
  const path = 'parts/' + family + '/' + type + '/part.spl';
  const file = family && existsSync(new URL('../../' + path, import.meta.url)) ? path : 'parts/' + type + '/part.spl';
  return defaults[file] ||= fields(read(file).trim().split(/\s+/));
}

export function workshop(choice = 'auto') {
  // The compiler knows the player's contact and any temporary bench work.
  // The solid list supplies the outline and mass distribution automatically.
  let support;
  function hold(type, measures = {}) {
    if (choice === 'none') return false;
    support = { ...measures, type: choice === 'auto' ? type : choice };
    return true;
  }
  const draw = [], solids = [], boxes = [];
  const extent = [0, 0, 0];
  let grams = 0, weighed = 0;
  // Lay subsequent members on a horizontal support, mouth to the left.
  let mount;
  function across(x, y) {
    mount = { x: cm(x), y: cm(y), tip: Math.PI/2 };
    return ([u,v,w]) => [x-v, y+u, w];
  }
  const weigh = (of, volume) => { grams += 1000 * material(of).density * volume; };
  // Each drawn member belongs to the next collision shape. Zero is the shoe.
  function add(of, at, shape, motion, colour) {
    material(of);
    draw.push({ of, at: point(at), ...shape, motion, colour, mount, piece: solids.length - 1 });
  }
  function box(of, [x, y, z], [w, h, d]) {
    material(of);
    if (![x, y, z, w, h, d].every(Number.isFinite) || Math.min(w, h, d) <= 0)
      throw Error('Bad solid of ' + of);
    if (draw.at(-1)?.piece !== solids.length - 1) throw Error('Empty member');
    if (mount) {
      [x,y] = [mount.x/100-y, mount.y/100+x];
      [w,h] = [h,w];
    }
    extent[0] = Math.max(extent[0], cm(2 * Math.abs(x) + w));
    extent[1] = Math.max(extent[1], cm(2 * Math.abs(z) + d));
    extent[2] = Math.max(extent[2], cm(y + h / 2));
    boxes.push({ of, at: point([x,y,z]), size: point([w,h,d]), grams: grams - weighed });
    weighed = grams;
    solids.push('solid box ' + point([x, z, y - h / 2, w, d, h]).join(' ') + ' of ' + of);
  }
  function rod(of, at, r, l, axis = 'y', motion, colour) {
    add(of, at, { rod: [cm(r), cm(l)], axis }, motion, colour);
  }
  function lathe(of, at, rings, motion, colour, axis = 'x') {
    add(of, at, { rings: rings.map(point), axis }, motion, colour);
  }
  const zero = [0, 0, 0];
  function plank(of, at, size) {
    add(of, at, { size: point(size) });
    weigh(of, size.reduce((a, b) => a * b));
    box(of, at, size);
  }

  function post(a, b, top) {
    const r = .007;
    rod('iron', [a, .018, b], r, top - .018);
    rod('brass', [a, .018, b], .017, .018);
    rod('brass', [a, top - .023, b], .01, .023);
    weigh('iron', shell(2 * r, .001, top));
    box('iron', [a, top / 2 + .009, b], [.034, top - .018, .034]);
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
  return { hold, get support() { return support; }, target: choice === 'none' ? 0 : .70, across, block, shaft, draw, solids, boxes, extent, get grams() { return grams; },
    add, rod, lathe, pipe: (...args) => sweep({ add, weigh, cm, point }, ...args), weigh, box, plank, post, bounds, cm, point };
}

// One fitted voice may serve many speaking parts. Their reference
// ratios are one. A frame supplies the same channels to every view.
export function fitted(type, model, tables, outlets, voices, frame) {
  if (!voices.length || voices.some((v, i) => !Number.isInteger(v.note) || v.note < 0 || v.note > 127 ||
      (i && v.note <= voices[i-1].note))) throw Error('Order the speaking parts by ascending MIDI note');
  const wear = Object.fromEntries(voices.map(v =>
    [v.part, { channel: v.channel, note: v.note, loss: 1 }]));
  return { type, model, tables, outlets: outlets.map(point), voices, frame, wear };
}

export function fittedHeader(name, { type, model, tables, voices }, ops, hard = -1, layer, extra = {}) {
  const first = ops[0];
  const rows = ops.map((op, i) => {
    const { note, ratio } = voices[i];
    const row = [note, ratio, op.pos, op.posY, op.posZ, op.damp, op.snap, op.cons, op.breath, op.dens ?? 50];
    if (!row.every(Number.isFinite)) throw Error('Missing model control in ' + name);
    return row;
  });
  return ['// Generated by tools/table-things.mjs', '#pragma once', '#include "../Model.h"', ...(layer ? ['#include <tuple>'] : []),
    'namespace s88::parts {', 'struct ' + name + ' {',
    '    static constexpr int type = OP_' + type + ', model = ' + model + ';',
    ...(type === 'WILD' ? ['    static constexpr double sub = ' + (first.sub ?? 0) + ';'] : []),
    ...(extra.hook >= 0 ? ['    static constexpr int hookDial = ' + extra.hook + ';'] : []),
    ...(extra.turn >= 0 ? ['    static constexpr int turnDial = ' + extra.turn + ';'] : []),
    ...(layer ? ['    static constexpr float level = float(' + (layer.level/100) + ');',
      '    static constexpr int multiple = ' + layer.ratio + ';',
      '    static constexpr double cents = ' + layer.fine + ';'] : []),
    ...(type === 'NET' ? ['    static constexpr const char* net = ' +
      JSON.stringify(first.net ? JSON.stringify(first.net) : '') + ';'] : []),
    ...(type === 'BUILT' ? [
      '    static constexpr const char* inst = ' + JSON.stringify(first.inst ? JSON.stringify(first.inst) : '') + ';',
      '    static constexpr int hard = ' + hard + ';'
    ] : []),
    '    struct Voice { int note; double ratio, x, y, z, damp, snap, cons, breath, body; };',
    '    static constexpr Voice voices[] = {',
    ...rows.map(row => '        { ' + row.join(', ') + ' },'), '    };',
    '    static constexpr double env[] = { ' + ['a','d','s','r'].map(k => first.env[k]).join(', ') + ' };',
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
