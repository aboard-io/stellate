// Physical instruments: saved models, parts joined by name (instruments/NAME/NAME.spl), things of the Room
// (instruments/NAME/room/thing.spl), and parts, joins and controls in SPL. MIT
import { script } from './spl.mjs';
import { args, bars, count, join, json, list, range, sheet, table, title, word } from './common.mjs';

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
  const spec = source.lets.instrument_spec;
  if (spec) return { instrument: source.meta.title || title(spec.id), about: source.meta.about, parts, kind: title(spec.family), plays: spec.preview,
    settings: list(spec.controls).map(c => [title(c?.key), c?.def, join([c?.min, c?.max], ' to ')]) };
  if (!instrument && !['gm_program', 'physical_instrument'].includes(source.lets.i?.call)) return null;
  return { instrument: source.meta.title || instrument, about: source.meta.about, parts, play, zones,
    joins, radiate, controls, lanes, program: source.lets.prog };
}

/** the lines of a file that say something, each as its words: a name, "what is said" or key=value
 * @param {string} text */
const said = text => text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  .map(l => (l.match(/"[^"]*"|\S+/g) || []).map(w => w.replace(/^"|"$/g, '')));

/** A list of parts, each joined to one before it @param {string} text @param {string} name */
function parts(text, name) {
  const rows = [], joined = [], facts = [];
  for (const [kind, id, ...rest] of said(text)) {
    const set = rest.filter(w => w.includes('=')), of = set.find(w => w.startsWith('of='));
    if (kind === 'use') facts.push(['Begins as', title(id)]);
    else if (kind === 'fit') facts.push(['Family', title(id)], ['Model', title(rest[0])]);
    else if (kind === 'holder') facts.push(['Held', title(id)]);
    else if (kind === 'set' || kind === 'remove') rows.push([id, title(kind), '', set.join(', ')]);
    else {
      rows.push([id, kind, of?.slice(3), set.filter(w => w !== of).map(w => w.replace('=', ' ')).join(', ')]);
      for (let i = 0; i < rest.length - 1; ++i)
        if (['after', 'from', 'over', 'to'].includes(rest[i] || '')) joined.push([id, title(rest[i]), rest[i + 1]]);
    }
  }
  return facts.length || rows.length ? sheet(title(name), '', facts, [
    table('Parts', ['Part', 'Kind', 'Made of', 'Settings'], rows),
    table('Connections', ['From', 'How', 'To'], joined)
  ]) : null;
}

/** An instrument as it stands in the Room @param {string} text */
function thing(text) {
  const lines = said(text), of = (/** @type {string} */ w) => lines.filter(l => l[0] === w);
  const rest = new Map(of('knob').map(l => [l[1], l[3]]));
  const meta = (/** @type {string} */ w) => new RegExp('^# @' + w + ' (.*)$', 'm').exec(text)?.[1] || '';
  return sheet(meta('title') || title(of('thing')[0]?.[1]), meta('about'), [
    ['Instrument', title(of('instrument')[0]?.[1])], ['Comes out', join(of('out').map(l => l[1]))]
  ], [
    table('Controls', ['Knob', 'At rest', 'What it does'], of('control').map(l => [l[2], rest.get(l[1]), l.at(-1)]), [1]),
    table('When', ['It is', 'What happens'], of('when').map(l => [title(l[1]), l[2]]))
  ]);
}

/** @param {import('./common.mjs').File} file */
export function read({text, name, path}) {
  const at = /^instruments\/([^/]+)\/(room\/)?[^/]+\.spl$/.exec(path || '');
  if (at) return at[2] ? thing(text) : parts(text, at[1] || name);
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
    ['Release', count(play?.release, 's')], ['Program', data.program], ['Made with', data.kind], ['First key', data.plays]
  ], [
    table('Settings', ['Setting', 'At rest', 'From'], list(data.settings), [1]),
    table('Parts', ['Part', 'Kind'], list(data.parts).map(p => [p?.id, p?.kind])),
    table('Connections', ['From', 'How', 'To'], paths),
    bars('Knobs', settings),
    table('Controls', ['Knob', 'What it does', 'Moves'], controls.map(c =>
      [c?.name, c?.tip, c?.dial || join(list(c?.moves).map(target))])),
    table('Shapes', ['Name', 'Part', 'In order'], lanes),
    table('Drums', ['Sound', 'Key', 'Pitch'], list(data.zones).filter(Array.isArray), [1, 2])
  ]);
}
