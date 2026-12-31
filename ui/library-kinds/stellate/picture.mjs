// Motion drawings with four bits per palette channel. MIT
import { script } from './spl.mjs';
import { command, count, join, list, names, sheet, word } from './common.mjs';
import { controls } from './graph.mjs';
import { panel } from './panel.mjs';

const shapes = new Map([
  ['box', 'Box'], ['disc', 'Disc'], ['paper', 'Polygon'], ['strap', 'Strip'], ['bands', 'Bands'],
  ['ribbons', 'Ribbons'], ['fittedheadline', 'Headline'], ['fittedline', 'Text'], ['lettering', 'Letters']
]);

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
  const motion = command(s, 'motion.new')?.sets;
  if (!motion) return null;
  const lines = new Set();
  for (const {word: id, args, sets} of s.commands) {
    if (shapes.has(id)) lines.add(shapes.get(id));
    if (id === 'caption') lines.add(join(['Caption', args[0]], ' · '));
    if (id === 'motion.add') {
      lines.add(join([sets.kind, sets.chart, sets.text], ' · '));
    }
  }
  return sheet(s.meta.title || motion.name, s.meta.about, [
    ['Gallery', s.meta.gallery], ['Loop', count(motion.bars, 'bars')]
  ], [
    palette(motion.palette), panel(s), controls(s), names('Drawing', [...lines])
  ]);
}
