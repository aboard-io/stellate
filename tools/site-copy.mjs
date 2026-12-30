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
/** @param {string} id */
export function cardCopy(id) {
  const pattern = en.getMessage(cardKey(id))?.value;
  if (!pattern) throw Error('Add a description for '+id+' to library-cards.ftl');
  return en.formatPattern(pattern);
}
