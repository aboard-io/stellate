// A page of the Stellate manual, its controls and the jobs it walks through. MIT
import { json, list, names, sheet, table, word } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text, name}) {
  const page = json(text);
  if (name === 'icons.json') {
    return sheet('Icons', '', [], list(page).map(group =>
      table(word(group?.title) || 'Icons', ['Icon', 'Picture'],
        list(group?.icons).map(i => [i?.name, i?.is]))));
  }
  if (!page?.key) return null;
  return sheet(page.title, page.lead, [], [
    table('On the page', ['Name', 'Where', 'What it does'], list(page.areas)
      .map(a => [a?.name, a?.where, a?.text])),
    ...list(page.howto).map(job => names(word(job?.title) || 'Steps', list(job?.steps))),
    names('About', list(page.about))
  ]);
}
