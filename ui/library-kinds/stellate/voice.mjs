// A voice on the design board, its controls and the path to the output. MIT
import { script } from './spl.mjs';
import { command, join, list, sheet } from './common.mjs';
import { connections, controls } from './graph.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const name = command(s, 'design.rename')?.sets.value;
  if (!name) return null;
  const nodes = [];
  const wires = [];
  for (const {word, sets, deep} of s.commands) {
    if (deep) continue;
    if (word === 'design.add') nodes.push([sets.id, sets.type]);
    if (word === 'design.wire') wires.push([sets.from, sets.out, sets.to, sets.in]);
  }
  return sheet(s.meta.title || name, s.meta.about || s.title, [
    ['Harmonics', join(list(s.lets.harmonics))]
  ], [controls(s), connections(nodes, wires)]);
}
