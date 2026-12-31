// The same scan that indexes the app's lazy scripts sees assignments through
// aliases, but not writes inside callbacks that may never run.
import { scan } from '../tools/later.mjs';

/** @type {Map<string, ReturnType<typeof scan>>} */
const scanned = new Map();
/** @param {string} file */
function script(file) {
  const known = scanned.get(file);
  if (known) return known;
  const result = scan(file.replace(/^@/, '../plugins/ui/'));
  scanned.set(file, result);
  return result;
}

// A shared script may have branches for several products. A requirement
// without "for" applies to every page that includes the script.
/** @param {string} id @param {string} file */
function needs(id, file) {
  const names = [];
  for (const [, line] of script(file).text.matchAll(/^\s*\/\/ @needs (.+)$/gm)) {
    const [parts, pages] = String(line).trim().split(/\s+for\s+/);
    if (!pages || pages.split(/\s+/).includes(id)) names.push(...String(parts).split(/\s+/));
  }
  return names;
}

/** @param {string} id @param {string[]} files */
export function hosts(id, files) {
  const wanted = new Set(files.flatMap(file => needs(id, file)));
  const add = [];
  if (wanted.has('S88Plain.filterPlot')) add.push('os/core/filter-curves.js', 'surface-filter-plot.js');
  if (wanted.has('S88Plain.meters')) add.push('surface-meters.js');
  return add;
}

/** @param {string} id @param {string[]} files */
export function missingParts(id, files) {
  const made = new Set(files.flatMap(file => script(file).writes.map(([name]) => name)));
  return files.flatMap(file => needs(id, file)
    .filter(name => !made.has(name))
    .map(name => file + ' needs ' + name + ', and no script on the page supplies it'));
}
