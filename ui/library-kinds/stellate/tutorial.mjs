// Tutorial cards, in the order the player sees the tasks and their recaps. MIT
import { script } from './spl.mjs';
import { join, list, sheet, word } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const t = script(text).lets.tutorial;
  if (!Array.isArray(t?.steps)) return null;
  const parts = list(t.steps).map(step => {
    const name = word(step?.goal);
    const text = join([step?.ask, step?.recap], ' ');
    return name && text ? {name, text} : null;
  });
  if (word(t.finish)) parts.push({name: 'Finish', text: word(t.finish)});
  return sheet(t.title, t.about, [], parts);
}
