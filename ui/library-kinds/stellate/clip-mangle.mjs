// How a clip changes speed, loops or flips, and the choices left to the player. MIT
import { script } from './spl.mjs';
import { command, count, sheet, word } from './common.mjs';
import { panel } from './panel.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const source = script(text);
  const edit = command(source, 'vid.mangle')?.sets;
  if (!edit) return null;
  const facts = [['Group', source.meta.section]];
  const switches = new Map([
    ['reverse', 'Reverse'], ['mirror', 'Mirror'], ['reset', 'Reset'], ['hold', 'Hold last frame'],
    ['alternate', 'Bounce'], ['flip', 'Swap sides'], ['bypass', 'Bypass']
  ]);
  for (const [id, label] of switches) {
    if ([0, 1].includes(edit[id])) facts.push([label, edit[id] ? 'Yes' : 'No']);
  }
  if (Number.isFinite(edit.rate)) facts.push(['Speed', word(edit.rate) + '%']);
  if (Number.isFinite(edit.crop)) facts.push(['Zoom', word(edit.crop) + '%']);
  facts.push(['Loop', count(edit.repeat, 'steps')], ['Stride', count(edit.stride, 'steps')]);
  return sheet(source.meta.title, source.meta.about, facts, [panel(source)]);
}
