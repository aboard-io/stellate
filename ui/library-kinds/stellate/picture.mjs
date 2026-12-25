// Motion drawings, title cards and pixel designs. Palette entries have four bits per channel. MIT
import { script } from './spl.mjs';
import { command, count, join, list, names, sheet, word } from './common.mjs';
import { controls } from './graph.mjs';
import { panel } from './panel.mjs';

const shapes = new Map([
  ['box', 'Box'], ['disc', 'Disc'], ['paper', 'Polygon'], ['strap', 'Strip'], ['bands', 'Bands'],
  ['ribbons', 'Ribbons'], ['fittedheadline', 'Headline'], ['fittedline', 'Text'], ['lettering', 'Letters']
]);

// Four stops of each named palette in ui/spl/libraries/palettes.spl, in ROM order.
const stops = [
  ['FIRE', '000 A00 F80 FF8'], ['ICE', '003 06C 8EF FFF'], ['ACID', '020 0F2 F0F 60A'],
  ['MONO', '000 444 AAA FFF'], ['SUNSET', '213 926 F73 FD6'], ['RAINBOW', 'F00 FF0 0F4 08F'],
  ['MIAMI', '205 F2A 2EE FFF'], ['EARTH', '210 652 9A4 EDA']
];

/** @param {any} id */
function namedPalette(id) {
  const row = Number.isInteger(id) ? stops[id - 1] : stops.find(([name]) => name === id);
  if (!row) return null;
  const colors = row[1].split(' ').map((hex, i) => [word(i + 1), '#' + hex.replace(/./g, '$&$&')]);
  return { name: row[0], colors };
}

/** @param {any} entries */
function palette(entries) {
  const colors = [];
  for (const row of list(entries)) {
    if (!Array.isArray(row) || row.length !== 4 || !Number.isInteger(row[0])) continue;
    const rgb = row.slice(1);
    if (rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 15)) {
      colors.push([word(row[0]), '#' + rgb.map(n => n.toString(16).repeat(2)).join('')]);
    }
  }
  return colors.length ? {name: 'Colors', colors} : null;
}

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const pixel = command(s, 'design.pixel')?.sets;
  const motion = command(s, 'motion.new')?.sets;
  const card = command(s, 'vid.title')?.sets;
  if (!pixel && !motion && !card) return null;
  const lines = new Set();
  for (const {word: id, args, sets} of s.commands) {
    if (shapes.has(id)) lines.add(shapes.get(id));
    if (id === 'caption') lines.add(join(['Caption', args[0]], ' · '));
    if (id === 'motion.add' || id === 'solid.add') {
      lines.add(join([sets.kind, sets.chart, sets.text], ' · '));
    }
  }
  const knobs = controls(s);
  const colors = namedPalette(pixel?.palette) || palette(motion?.palette);
  return sheet(s.meta.title || pixel?.name || card?.text, s.meta.about, [
    ['Gallery', s.meta.gallery], ['Loop', count(motion?.bars, 'bars')],
    ['Palette', !colors && pixel?.palette],
    ['Text', card?.text], ['Font', card?.font], ['Look', card?.look]
  ], [
    colors, panel(s), knobs || names('Knobs', list(pixel?.knobs)),
    names('Drawing', [...lines])
  ]);
}
