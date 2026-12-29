import { readFileSync, existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import MiniSearch from 'minisearch';
import { find, options } from './reader/search.mjs';
import { headings, parser } from './markdown.mjs';

const root = new URL('../../build/handbook/', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const { values, positionals } = parseArgs({
  options: { json: { type: 'boolean' }, read: { type: 'string' }, limit: { type: 'string', default: '8' } },
  allowPositionals: true,
});

function main() {
  if (!existsSync(new URL('index.json', root))) throw new Error('Run npm run docs:build first.');
  const index = JSON.parse(read('index.json'));
  if (values.read) {
    const [id, slug] = values.read.split('#');
    const page = index.find(p => p.id === id);
    if (!page) throw new Error('Unknown page ' + id);
    const text = read('pages/' + id + '.md');
    const sections = headings(parser.parse(text, {}));
    // English slugs remain stable even when the visible heading changes.
    const anchors = JSON.parse(read('anchors.json'))[id];
    const start = slug ? sections[anchors.indexOf(slug)] : { line: 0, level: 0 };
    if (!start) throw new Error('Unknown section ' + slug);
    const end = sections.find(h => h.line > start.line && h.level <= start.level);
    const markdown = text.split('\n').slice(start.line, end?.line).join('\n').trim();
    return values.json ? { ...page, markdown } : markdown;
  }
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !positionals.length) {
    throw new Error('Usage: query.mjs <words> [--limit 1..100] [--json] | --read page[#section]');
  }
  const search = MiniSearch.loadJSON(read('search.json'), options);
  const hits = find(search, positionals.join(' '), limit).map(hit => ({
    ref: hit.page + (hit.slug ? '#' + hit.slug : ''), title: hit.title, heading: hit.heading,
    file: 'build/handbook/pages/' + hit.page + '.md', line: hit.line, excerpt: hit.excerpt,
  }));
  return values.json ? hits : hits.map(h => h.ref + '  ' + h.file + ':' + h.line + '\n' + h.excerpt).join('\n\n');
}

try {
  const result = main();
  console.log(values.json ? JSON.stringify(result, null, 2) : result);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
