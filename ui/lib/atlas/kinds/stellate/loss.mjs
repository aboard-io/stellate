// The Loss Studio panels, with their starting positions and the labels on each scale. MIT
import { join, json, list, sheet, table } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const panel = json(text);
  if (!Array.isArray(panel?.panel)) return null;
  const controls = list(panel.panel).map(c => {
    const at = list(c?.values).indexOf(c?.initial);
    const options = list(c?.options);
    return [c?.label, options[at] ?? c?.initial, c?.tip, join(options)];
  });
  return sheet(panel.title, panel.about, [], [
    table('Controls', ['Name', 'Start', 'What it does', 'Choices'], controls)
  ]);
}
