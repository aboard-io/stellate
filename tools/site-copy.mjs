// The app and static site use the same English fallback, keyed by the library address.
import { readFileSync } from 'node:fs';
import { FluentResource, FluentBundle } from '@fluent/bundle';
const source = readFileSync(new URL('../ui/locales/en/library-cards.ftl',import.meta.url),'utf8');
const en = new FluentBundle('en');
const errors = en.addResource(new FluentResource(source));
if (errors.length) throw errors[0];
/** @param {string} id */
export function cardKey(id) {
  return 'catalog-card-'+id.replace(/\/in$/,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
}
/** Check the whole directory before writing any files.
 * @param {string[]} ids */
export function requireCards(ids) {
  const missing = [...new Set(ids.map(id => id.replace(/\/in$/, '')))]
    .filter(id => !en.getMessage(cardKey(id))?.value);
  if (missing.length) throw Error('Add descriptions to library-cards.ftl for:\n' + missing.join('\n'));
}
/** @param {string} id */
export function cardCopy(id) {
  const pattern = en.getMessage(cardKey(id))?.value;
  if (!pattern) throw Error('Add a description for '+id+' to library-cards.ftl');
  return en.formatPattern(pattern);
}
