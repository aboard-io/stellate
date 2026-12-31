// The Labs replaced these menu entries in fbf13f76d. The compiler still
// accepts their programs. Keep testing the source embedded in each port.
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../ui/micro/', import.meta.url);
/** @param {string} name */
export const program = name => JSON.parse(readFileSync(new URL(name + '.json', dir), 'utf8'));
/** @param {boolean} insert */
export function programs(insert) {
  const all = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => program(f.slice(0, -5)));
  return Object.fromEntries(all.filter(p => /^# @insert /m.test(p.spl) === insert).map(p => [p.name, p]));
}
