// Reads robots.txt files: user-agent rules, allowed/disallowed paths, crawl delays, and sitemaps. MIT
import { clean, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Part, Read } from '../shared/util.mjs' */

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  /** @type {string[]} */
  let agents = [];
  let inRuleBlock = false;
  /** @type {Set<string>} */
  const allAgents = new Set();
  /** @type {string[][]} */
  const rules = [];
  /** @type {string[]} */
  const sitemaps = [];
  /** @type {string[]} */
  const delays = [];
  let allowCount = 0;
  let disallowCount = 0;

  for (const raw of lines) {
    const hash = raw.indexOf('#');
    const line = clean(hash >= 0 ? raw.slice(0, hash) : raw);
    if (!line) {
      inRuleBlock = false;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = clean(line.slice(0, colon)).toLowerCase();
    const val = clean(line.slice(colon + 1));

    if (key === 'user-agent') {
      if (!val) continue;
      if (inRuleBlock) {
        agents = [val];
        inRuleBlock = false;
      } else {
        agents.push(val);
      }
      allAgents.add(val);
      continue;
    }
    if (key === 'sitemap') {
      if (val && !sitemaps.includes(val)) sitemaps.push(val);
      continue;
    }
    if (key === 'disallow' || key === 'allow') {
      inRuleBlock = true;
      const who = agents.length ? agents.join(', ') : '*';
      if (key === 'disallow') {
        disallowCount += 1;
        rules.push([who, 'Disallow', val || '(allow all)']);
      } else {
        allowCount += 1;
        rules.push([who, 'Allow', val || '/']);
      }
      continue;
    }
    if (key === 'crawl-delay' && val) {
      inRuleBlock = true;
      const who = agents.length ? agents.join(', ') : '*';
      delays.push(`${who}: ${val}s`);
    }
  }

  if (!rules.length && !sitemaps.length && !allAgents.size) return null;

  /** @type {Fact[]} */
  const facts = [];
  if (allAgents.size) facts.push(['Agents', count(allAgents.size, 'agent')]);
  if (disallowCount) facts.push(['Disallowed', count(disallowCount, 'path')]);
  if (allowCount) facts.push(['Allowed', count(allowCount, 'path')]);
  if (sitemaps.length) facts.push(['Sitemaps', count(sitemaps.length, 'sitemap')]);
  if (delays.length) facts.push(['Crawl delay', delays.join(', ')]);

  /** @type {Part[]} */
  const parts = [];
  const tbl = compactTable(['Agent', 'Rule', 'Path'], rules);
  if (tbl) parts.push({ name: 'Rules', table: tbl });
  if (sitemaps.length) parts.push({ name: 'Sitemaps', list: sitemaps });

  return { name: name === 'robots.txt' ? 'Robots rules' : name, facts, parts };
}
