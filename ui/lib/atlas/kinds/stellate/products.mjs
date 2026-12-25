// The products in ownership order, what each does and which others it uses. MIT
import { join, json, list, sheet, table } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const data = json(text);
  if (!data?.products) return null;
  const product = (/** @type {any} */ key) => typeof key === 'string' ? data.products[key] : null;
  const rows = list(data.order).map(key => product(key)).filter(p => p?.does);
  const group = (/** @type {string} */ kind) => rows.filter(p => p.kind === kind)
    .map(p => [p.name, p.does, join(list(p.uses).map(k => product(k)?.name))]);
  return sheet('Stellate 88', '', [], [
    table('Products', ['Name', 'What it does', 'Uses'], group('product')),
    table('Shared work', ['Name', 'What it does', 'Uses'], group('shared'))
  ]);
}
