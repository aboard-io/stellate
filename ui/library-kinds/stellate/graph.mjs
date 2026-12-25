// Read the named sockets of effects, voices and patched mangles. MIT
import { bars, join, list, range, table, word } from './common.mjs';

/** @param {any[][]} nodes @param {any[][]} wires */
export function connections(nodes, wires) {
  const parts = new Map(nodes.filter(Array.isArray).map(([id, type, , , p]) => [id, p?.fx || type]));
  const socket = (/** @type {any} */ id, /** @type {any} */ jack) => {
    const type = word(parts.get(id));
    const label = type.toLowerCase() === word(id).toLowerCase() ? type : join([type, id], ' ');
    return join([label, jack], ' · ');
  };
  return table('Signal path', ['From', 'To'], wires.filter(Array.isArray)
    .map(([a, out, b, input]) => [socket(a, out), socket(b, input)]).filter(row => row[1]));
}

/** The insert starts at 50 when no defaults are given (os/app/mix.js). @param {any} patch */
export function dsp(patch) {
  const nodes = list(patch.nodes).filter(Array.isArray);
  const wires = list(patch.wires).filter(Array.isArray);
  const knobs = list(patch.knobs).slice(0, 16);
  const defaults = list(patch.defaults);
  const destinations = new Map();
  const types = new Map(nodes.map(([id, type]) => [id, type]));
  for (const [from, , to, port] of wires) {
    if (!destinations.has(from)) destinations.set(from, []);
    destinations.get(from).push([to, port]);
  }
  const levels = [];
  const controls = [];
  // Use the same transfer curve as knobRange in os/core/micro.js. A socket may name its unit.
  for (const [id, type, , , p] of nodes) {
    if (type !== 'KNOB' || !Number.isInteger(p?.knob)) continue;
    const label = knobs[p.knob];
    const value = defaults[p.knob] ?? 50;
    if (!word(label) || !Number.isFinite(value)) continue;
    const t = value / 100;
    const low = p.lo ?? 0;
    const high = p.hi ?? 1;
    if (!Number.isFinite(low) || !Number.isFinite(high)) continue;
    const exp = Number.isFinite(p.curve) && p.curve >= 0.5 && low > 0 && high > 0;
    const amount = exp ? low * (high / low) ** t : low + t * (high - low);
    if (!Number.isFinite(amount)) continue;
    /** @type {any[][]} */
    const ends = destinations.get(id) || [];
    const ports = new Set(ends.map(row => row[1]));
    const unit = ports.size !== 1 ? '' : ports.has('hz') ? ' Hz' : ports.has('secs') ? ' s' : '';
    const feeds = ends.map(([to, port]) => join([types.get(to), to, port], ' '));
    levels.push([label, t, Number(amount.toPrecision(5)) + unit]);
    controls.push([label, range(low, high) + unit, join(feeds)]);
  }
  return [
    bars('Knobs', levels),
    table('Controls', ['Knob', 'Range', 'Feeds'], controls),
    connections(nodes, wires)
  ];
}

/** @param {import('./spl.mjs').Script} source */
export function controls(source) {
  const rows = source.commands.filter(c => c.word === 'design.control').map(({sets: s}) =>
    [s.label, s.tip, s.scale === 'switch' ? 'On or off' : join([range(s.low, s.high), s.unit], ' ')]);
  return table('Controls', ['Name', 'What it does', 'Scale'], rows);
}
