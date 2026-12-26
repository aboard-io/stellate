// Physical instruments as saved models or as parts, joins and controls in SPL. MIT
import { script } from './spl.mjs';
import { args, bars, count, join, json, list, range, sheet, table, word } from './common.mjs';

/** @param {any} move */
function target(move) {
  if (move?.call === 'move') return join(args(move).slice(0, 2), ' ');
  if (move?.call === 'shape') return word(args(move)[0]);
  return word(move?.lane) || join([move?.part, move?.param], ' ');
}

/** @param {string} text */
function model(text) {
  const source = script(text);
  const parts = [];
  const joins = [];
  const radiate = [];
  const controls = [];
  const lanes = [];
  const zones = [];
  let instrument;
  let play;
  for (const {word: id, args: a, deep} of source.commands) {
    if (deep) continue;
    const [, x, y, z, data] = a;
    if (['instrument','kit','build'].includes(id)) instrument = a[0];
    if (id === 'build') {
      for (const part of list(x).flat()) parts.push({id: part?.call});
    }
    if (id === 'part' || id === 'tuned') parts.push({id: x, kind: y});
    if (id === 'excite') joins.push({excite: x, on: y});
    if (id === 'between') joins.push({excite: x, between: [y, z]});
    if (id === 'chest' || id === 'unison') joins.push({excite: x, junction: y});
    if (id === 'tie') joins.push({tie: [x, y]});
    if (id === 'bridge') joins.push({bridge: x, strings: y});
    if (id === 'radiate') radiate.push({from: x, to: y});
    if (id === 'play') play = {exciters: x, dampers: y, release: a[5]};
    if (id === 'control') controls.push({name: x, tip: y, value: z, moves: data});
    if (id === 'knob') controls.push({name: x, tip: y, dial: z});
    if (id === 'lane' || id === 'shapes') lanes.push({name: x, part: y, points: z});
    if (id === 'zone') zones.push([args(z)[0], x === y ? x : range(x, y), count(data, 'Hz')]);
  }
  if (!instrument && !['gm_program', 'universal_gm_instrument'].includes(source.lets.i?.call)) return null;
  return { instrument: source.meta.title || instrument, about: source.meta.about, parts, play, zones,
    joins, radiate, controls, lanes, program: source.lets.prog };
}

/** @param {import('./common.mjs').File} file */
export function read({text, name}) {
  const data = name.endsWith('.json') ? json(text) : model(text);
  if (!data?.instrument || !Array.isArray(data.parts)) return null;
  const paths = [];
  for (const j of list(data.joins)) {
    if (j?.tie) paths.push([j.tie[0], 'Tied to', j.tie[1]]);
    if (j?.bridge) paths.push([join(list(j.strings)), 'Bridge', j.bridge]);
    if (j?.excite) {
      const to = j.on || join(list(j.between || j.junction));
      paths.push([j.excite, j.between ? 'Between' : 'Drives', to]);
    }
  }
  for (const r of list(data.radiate)) paths.push([r?.from, 'Sounds through', r?.to]);
  const play = data.play;
  const controls = list(data.controls);
  const settings = controls.map(c => [c?.name, c?.value,
    Number.isFinite(c?.value) ? Number((100 * c.value).toFixed(2)) + '%' : '']);
  const lanes = list(data.lanes).map(l => [l?.name, l?.part, join(list(l?.points).map(p => p?.[1]))]);
  return sheet(data.instrument, data.about, [
    ['Played by', join(list(play?.exciters))], ['Damped by', join(list(play?.dampers))],
    ['Release', count(play?.release, 's')], ['Program', data.program]
  ], [
    table('Parts', ['Part', 'Kind'], list(data.parts).map(p => [p?.id, p?.kind])),
    table('Connections', ['From', 'How', 'To'], paths),
    bars('Knobs', settings),
    table('Controls', ['Knob', 'What it does', 'Moves'], controls.map(c =>
      [c?.name, c?.tip, c?.dial || join(list(c?.moves).map(target))])),
    table('Shapes', ['Name', 'Part', 'In order'], lanes),
    table('Drums', ['Sound', 'Key', 'Pitch'], list(data.zones).filter(Array.isArray), [1, 2])
  ]);
}
