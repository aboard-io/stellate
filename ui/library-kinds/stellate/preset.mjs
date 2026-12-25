// Preset banks, including drum pads, patch sound sources and the chains they play through. MIT
import { script } from './spl.mjs';
import { args, count, join, json, list, sheet, table, title, word } from './common.mjs';

const padNames = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];

/** The preset constructors in the SPL banks have several short forms.
 * @param {any} call @param {Record<string,any>} lets */
function preset(call, lets) {
  const [first, place, group, , , about, patch] = args(call);
  switch (call?.call) {
    case 'machine':
      return {name: first, about: place, kit: typeof group?.says === 'string' ? lets[group.says] : []};
    case 'sound':
    case 'joined':
      return {name: first, group, about, patch};
    case 'wild_op':
      return {name: first, about: place, source: 'Wild'};
    case 'built_op':
    case 'built':
    case 'plucked':
    case 'six':
    case 'four':
      return {name: first, group: place?.group, about: place?.about,
        source: call.call === 'four' ? 'FM4' : call.call === 'six' ? 'FM6' : title(call.call)};
    default:
      return first;
  }
}

/** @param {any} op */
function operator(op) {
  if (op?.type === 'OFF') return '';
  return word(op?.sample) || word(op?.table) || word(op?.type) || title(op?.call);
}

/** @param {any} entry */
function sound(entry) {
  if (entry.source) return entry.source;
  if (entry.op) return operator(entry.op);
  if (entry.sound) return join([entry.sound.patch || entry.sound.kit, ...list(entry.inserts)], ' → ');
  if (entry.mangles) return join(list(entry.mangles).map(m => m?.type), ' → ');
  if (entry.bpm) return count(entry.bpm, 'bpm');
  return entry.fx?.type || entry.insert?.type || join(list(entry.patch?.ops).map(operator), ' + ');
}

/** @param {any} entry */
function drums(entry) {
  const labels = list(entry.pads);
  return join(list(entry.kit).map((pad, i) =>
    word(pad?.name) || word(args(pad)[0]) || word(labels[i]) || operator(list(pad?.ops)[0]) || padNames[i]));
}

/** @param {any[]} tree */
function shelves(tree) {
  const rows = tree.flatMap(s => list(s?.families).map(f => [s.shelf, f?.name, join(list(f?.groups))]));
  return sheet('Preset library', '', [], [table('Shelves', ['Shelf', 'Family', 'Groups'], rows)]);
}

/** @param {import('./common.mjs').File} file */
export function read({text, name, path}) {
  const stem = title(name.split('.')[0]);
  const source = name.endsWith('.spl') ? script(text) : null;
  const data = source ? source.lets : json(text);
  if (Array.isArray(data?.tree)) return shelves(data.tree);
  if (Array.isArray(data?.runs)) {
    let n = 0;
    const rows = list(data.runs).flatMap(run => list(run?.[2]).map(label => [label, ++n, run[1]]));
    return sheet('General MIDI', '', [], [table('Programs', ['Sound', 'Number', 'Group'], rows, [1])]);
  }
  const bank = source ? source.commands.filter(c => c.word === 'push' && c.args[0]?.says === 'presets')
    .map(c => preset(c.args[1], data)) : list(data);
  const entries = bank.filter(p => word(p?.name));
  if (!entries.length) return null;
  const kits = entries.some(p => Array.isArray(p.kit));
  const rows = entries.map(p => [p.name, p.about || p.hint, kits ? drums(p) : sound(p), p.group]);
  const base = path.includes('/kits/') ? 'kits' : path.includes('/patches/') ? 'patches' : '';
  const label = base ? join([stem, base], ' ') : stem;
  return sheet(label, '', [], [
    table(kits ? 'Kits' : 'Presets', ['Name', 'Sound', kits ? 'Pads' : 'Made with', 'Group'], rows)
  ]);
}
