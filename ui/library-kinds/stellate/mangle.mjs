// A note maker or changer, its starting knobs and any cables drawn on the board. MIT
import { script } from './spl.mjs';
import { command, join, sheet, table } from './common.mjs';
import { connections } from './graph.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const patched = command(s, 'mangle_new');
  const start = patched || command(s, 'mangle');
  if (!start?.args.length) return null;
  const [name, mode, description] = start.args;
  const makes = patched ? mode === true : mode === 'makes';
  const settings = [];
  const nodes = [];
  const wires = [];
  let about = description;
  for (const {word, args, sets} of s.commands) {
    if (word === 'about') about = args[0];
    if (word === 'knob') settings.push(...Object.entries(sets));
    if (word === 'mangle_knob' && typeof args[1] === 'string' && !/^K[1-4]$/.test(args[1])) {
      settings.push([args[1], args[2]]);
    }
    if (word === 'mangle_node') nodes.push(args);
    if (word === 'mangle_wire') wires.push([args[0], '', args[1], args[2]]);
  }
  const outputs = new Map([
    ['note','Pitch'], ['vel','Velocity'], ['shift','Time'], ['len','Length'], ['copies','Copies']
  ]);
  const targets = new Set(wires.filter(row => row[2] === 'out').map(row => row[3]));
  if (!patched) {
    for (const line of text.split('\n')) {
      const assignment = /^\s*(note|vel|shift|len|copies)\s*=(?!=)\s*[^\s#]/i.exec(line);
      if (assignment) targets.add(assignment[1].toLowerCase());
    }
  }
  return sheet(name, about, [
    ['Use', makes ? 'Make notes' : 'Change notes'], ['Sets', join([...targets].map(k => outputs.get(k)))]
  ], [
    table('Knobs', ['Name', 'Start'], settings, [1]), connections(nodes, wires)
  ]);
}
