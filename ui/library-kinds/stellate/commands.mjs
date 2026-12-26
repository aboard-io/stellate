// Commands on each page of the machine, the arguments they take and the help for each. MIT
import { join, json, list, sheet, table, title } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const commands = json(text);
  if (!commands || Array.isArray(commands)) return null;
  const pages = new Map();
  for (const [id, c] of Object.entries(commands)) {
    if (!Array.isArray(c?.args) || !c.label) continue;
    const page = title(c.page) || 'Other commands';
    if (!pages.has(page)) pages.set(page, []);
    pages.get(page).push([id, c.tip || c.label, join(list(c.args).map(a => a?.name))]);
  }
  return sheet('Commands', '', [], Array.from(pages, ([name, rows]) =>
    table(name, ['Command', 'Use', 'Arguments'], rows)));
}
