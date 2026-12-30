// Reads .gitignore and similar ignore files: grouped patterns, directories, and exceptions. MIT
import { branch, clean, clip, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Part, Read } from '../shared/util.mjs' */

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  /** @type {Array<{ title: string, rules: Array<{ pattern: string, keep: boolean }> }>} */
  const groups = [];
  /** @type {{ title: string, rules: Array<{ pattern: string, keep: boolean }> }} */
  let cur = { title: '', rules: [] };
  let total = 0;
  let dirs = 0;
  let keeps = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const heading = clean(line.replace(/^#+\s*/, ''));
      if (heading && heading.length <= 72) {
        if (cur.rules.length) groups.push(cur);
        cur = { title: heading, rules: [] };
      }
      continue;
    }
    const keep = line.startsWith('!');
    const pattern = keep ? line.slice(1) : line;
    if (!pattern) continue;
    total += 1;
    if (pattern.endsWith('/')) dirs += 1;
    if (keep) keeps += 1;
    cur.rules.push({ pattern, keep });
  }
  if (cur.rules.length) groups.push(cur);
  if (!total) return null;

  const namedGroups = groups.filter(g => g.title);
  /** @type {Fact[]} */
  const facts = [['Rules', count(total, 'pattern')]];
  if (dirs > 0) facts.push(['Folders', count(dirs, 'folder')]);
  if (keeps > 0) facts.push(['Kept', count(keeps, 'exception')]);
  if (namedGroups.length > 1) facts.push(['Sections', count(namedGroups.length, 'section')]);

  /** @type {Part[]} */
  const parts = [];
  if (namedGroups.length > 0 && groups.length > 1) {
    /** @type {Branch[]} */
    const tree = [];
    for (const g of groups) {
      tree.push([0, clip(g.title || 'General', 64), count(g.rules.length, 'pattern')]);
      for (const r of g.rules) {
        tree.push(branch(1, r.pattern, r.keep ? 'kept' : ''));
      }
    }
    parts.push({ name: 'Patterns', tree });
  } else {
    const ignored = groups.flatMap(g => g.rules.filter(r => !r.keep).map(r => r.pattern));
    const kept = groups.flatMap(g => g.rules.filter(r => r.keep).map(r => r.pattern));
    if (ignored.length) parts.push({ name: 'Ignored', list: ignored });
    if (kept.length) parts.push({ name: 'Exceptions (kept)', list: kept });
  }

  return { name, facts, parts };
}
