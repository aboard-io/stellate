// The modules in a rack, patch cords and shared matrix lines, and the settings on the panel. MIT
import { script } from './spl.mjs';
import { args, command, count, join, list, sheet, table, title, word } from './common.mjs';

const knobs = new Map([
  ['oscillator', ['Tune']], ['vco_free', ['Tune']], ['adsr', ['Attack', 'Decay', 'Sustain']],
  ['env', ['Attack', 'Decay', 'Sustain']], ['lfo', ['Rate', 'Depth']], ['lfo2', ['Rate', 'Depth']],
  ['samplehold', ['Slew', 'Depth']], ['func', ['Rise', 'Fall']]
]);

/** @param {any} value @param {Map<string,string>} labels @returns {string} */
function socket(value, labels) {
  if (value?.call === 'jack') return join([socket(args(value)[0], labels), args(value)[1]], ' · ');
  if (value?.call === 'cabnode') return join(args(value), ' · ');
  const ref = value?.says ?? value;
  if (typeof ref !== 'string' || !/^[\w .-]+$/.test(ref)) return '';
  const [id, ...path] = ref.split('.');
  return join([labels.get(id) || id, ...path], ' · ');
}

/** Also used within one modular library function. @param {import('./spl.mjs').Command[]} commands */
export function board(commands) {
  const modules = [];
  const cables = [];
  const settings = [];
  const lines = [];
  const labels = new Map();
  const port = (/** @type {any} */ v) => socket(v, labels);
  for (const {word: id, args: a, bind} of commands) {
    const [first, second, third, fourth] = a;
    if (bind && ['rack','eurorack'].includes(id)) {
      labels.set(bind, 'Rack');
    } else if (first?.call === 'rack') {
      const name = title(id);
      modules.push([name]);
      if (second && typeof second === 'object') {
        for (const [k, v] of Object.entries(second)) {
          if (Number.isFinite(v)) settings.push([title(k), v]);
        }
      }
      for (const row of list(third).filter(Array.isArray)) cables.push(row.slice(0, 3));
    } else if (bind && first?.says && typeof second === 'string') {
      const node = id === 'node';
      const label = node ? join([port(first), second], ' · ') : second;
      labels.set(bind, label);
      const kind = ['adsr','lfo','vco','vcf','vca'].includes(id) ? id.toUpperCase() : title(id);
      modules.push([label, node ? third : kind]);
      knobs.get(id)?.forEach((key, i) => {
        const value = a[i + 2];
        if (!Number.isFinite(value)) return;
        const shown = key === 'Attack' || key === 'Decay' ? count(value, 'ms') : value;
        settings.push([join([label, key], ' · '), shown]);
      });
    } else if (bind && first?.says === 'r') {
      labels.set(bind, title(id));
      modules.push([title(id)]);
    }
    if (id === 'patch') cables.push([port(first), port(second)]);
    if (id === 'wire') cables.push([port(first), join([port(second), third], ' · ')]);
    if (id === 'cords') {
      for (const pair of list(first)) cables.push([port(pair?.[0]), port(pair?.[1])]);
    }
    if (id === 'sound' || id === 'control') {
      lines.push([join([title(id), first], ' '), join(list(second).map(port))]);
    }
    if (id === 'turn' && Number.isFinite(fourth)) {
      settings.push([join([first, second, third === 'v' ? '' : third], ' · '), fourth]);
    }
    if (id === 'set' && Number.isFinite(third)) {
      settings.push([join([port(first), second === 'v' ? '' : second], ' · '), third]);
    }
    if (id === 'dialed' && Number.isFinite(third)) {
      settings.push([join([port(first), second], ' · '), join([third, fourth], ' ')]);
    }
  }
  return [
    table('Modules', ['Name', 'Kind'], modules),
    table('Cables', ['From', 'To', 'Amount'], cables.filter(row => word(row[1])), [2]),
    table('Matrix', ['Line', 'Jacks'], lines.filter(row => row[1])),
    table('Knobs', ['Name', 'Setting'], settings, [1])
  ];
}

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const rack = s.commands.find(c => ['rack','eurorack'].includes(c.word) || c.args[0]?.call === 'rack');
  if (!rack) return null;
  const name = rack.args[0]?.call ? args(rack.args[0])[0] : rack.args[0];
  const library = s.uses[0];
  const boxes = s.commands.filter(c => c.word === 'box').map(c => c.args[1]);
  return sheet(s.meta.title || name, s.meta.about, [
    ['Library', library, library && 'ui/spl/libraries/modular/' + library + '.spl'],
    ['Boxes', join(boxes)], ['Pattern', count(command(s, 'pattern.length')?.sets.value, 'steps')]
  ], board(s.commands.filter(c => !c.deep || rack.deep === c.deep)));
}
