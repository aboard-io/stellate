import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import MiniSearch from 'minisearch';
import { readingOrder } from './contents.mjs';
import { excerpts } from './excerpts.mjs';
import { apiPages } from './api.mjs';
import { expand, render } from './markdown.mjs';
import { localize, readerLocale } from './locale.mjs';
import { options } from './reader/search.mjs';
import { manualAnchors } from './manual.mjs';
import { nativePages } from './native.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const destination = path.join(root, 'build/handbook');
mkdirSync(path.dirname(destination), { recursive: true });
const out = mkdtempSync(destination + '-');
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
const read = file => readFileSync(path.join(root, file), 'utf8');
const write = (name, data) => writeFileSync(path.join(out, name), data);
const tag = process.argv.includes('--locale') ? process.argv[process.argv.indexOf('--locale') + 1] : 'en';
const locale = readerLocale(root, tag);
const manifest = JSON.parse(read('kits/manifest.json'));

function chapter(source, group, id) {
  const markdown = read(source).replace(/\r\n?/g, '\n');
  const title = markdown.match(/^# (.+)$/m)?.[1]?.replace(/[\x60*]/g, '') ?? path.basename(source, '.md');
  return { id, source, title, group, markdown };
}

function library() {
  const chapters = [];
  for (const [dir, group, prefix] of [
    ['ui/docs', 'Manual', 'manual'], ['docs', 'Engineering', 'notes'],
    ['ui/lib', 'Libraries', 'lib'], ['ui/os', 'Libraries', 'os'], ['ui/spl', 'Libraries', 'scripts'],
    ['instruments', 'Libraries', 'instruments'],
  ]) {
    for (const file of readdirSync(path.join(root, dir), { recursive: true }).sort()) {
      const name = file.split(path.sep).join('/');
      if (!name.endsWith('.md') || name.startsWith('handbook/') || name === 'KITS.md') continue;
      const slug = name.slice(0, -3).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const isSource = dir === 'ui/docs' && name.startsWith('sources/');
      chapters.push(chapter(dir + '/' + name, isSource ? 'Libraries' : group, (isSource ? 'sources' : prefix) + '-' + slug));
    }
  }
  return chapters;
}

function* passages(page, sections) {
  const lines = page.markdown.split('\n');
  const starts = sections.filter(h => h.level <= 4);
  if (starts[0]?.line !== 0) starts.unshift({ line: 0, slug: '', text: page.title });
  for (const [i, section] of starts.entries()) {
    const body = lines.slice(section.line, starts[i + 1]?.line).join('\n');
    const excerpt = body.replace(/^#+ .*\n?/, '').replace(/<!--.*?-->/gs, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[\x60*|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 145);
    yield {
      id: page.id + '/' + section.slug, page: page.id, title: page.title, group: page.group, part: page.part,
      heading: section.text, slug: section.slug, body, excerpt, line: section.line + 1,
    };
  }
}

function catalog() {
  const rows = manifest.kits.map(kit =>
    '| [' + kit.name + '](#/' + kit.id + ') | ' + kit.about + ' | ' + kit.env.join(', ') + ' |');
  return {
    id: 'catalog', title: 'Kit directory', group: 'Guides', source: 'kits/manifest.json',
    markdown: ['# Kit directory', '', 'Choose the smallest kit that fits the task. Open its page for an example, signatures and source locations.', '',
      '| Kit | Use it to | Runs in |', '| --- | --- | --- |', ...rows].join('\n'),
  };
}

const guides = ['start', 'contents', 'studio', 'signal', 'agents', 'standard', 'writing', 'credits']
  .map(id => chapter('docs/handbook/' + id + '.md', 'Guides', id));
guides.splice(1, 0, catalog(), chapter('docs/KITS.md', 'Guides', 'architecture'));

const api = apiPages(root, manifest.kits);
const references = await nativePages(root);
const pages = [...guides, ...api, ...library(), ...references, ...excerpts(root)];
const byId = new Map();
const files = new Map();
for (const page of pages) {
  if (!/^[a-z0-9-]+$/.test(page.id) || byId.has(page.id)) throw new Error('Invalid or duplicate page: ' + page.id);
  if (!existsSync(path.join(root, page.source.split('#')[0]))) throw new Error('Unknown source: ' + page.source);
  byId.set(page.id, page);
  if (page.group) files.set(page.source, page.id);
}

mkdirSync(path.join(out, 'pages'), { recursive: true });
cpSync(path.join(import.meta.dirname, 'reader'), out, { recursive: true });
for (const file of ['index.html', 'source.html']) {
  const template = readFileSync(path.join(out, file), 'utf8');
  write(file, template.replace('<html>', `<html lang="${locale.tag}" dir="${locale.dir}">`));
}
write('minisearch.mjs', read('node_modules/minisearch/dist/es/index.js'));
write('minisearch-license.txt', read('node_modules/minisearch/LICENSE.txt'));
write('locale.json', JSON.stringify(locale));
mkdirSync(path.join(out, 'messages'), { recursive: true });
const coverage = {};
const localized = new Map();
const localeDir = path.join(root, 'docs/handbook/locales', tag);
if (existsSync(localeDir)) {
  for (const file of readdirSync(localeDir)) {
    if (file.endsWith('.json') && !byId.has(file.slice(0, -5))) throw new Error('Unknown translation file: ' + file);
  }
}
for (const page of pages) {
  const file = 'docs/handbook/locales/' + tag + '/' + page.id + '.json';
  const translations = existsSync(path.join(root, file)) ? JSON.parse(read(file)) : {};
  const result = localize(page, translations, locale.labels);
  if (page.group === 'Manual') manualAnchors(page, result.sections);
  coverage[page.id] = {
    blocks: Object.keys(result.messages).length,
    translated: Object.values(translations).filter(item => item.translation).length,
  };
  write('messages/' + page.id + '.json', JSON.stringify(result.messages, null, 2) + '\n');
  const title = result.markdown !== page.markdown ? result.markdown.match(/^# (.+)$/m)?.[1] : null;
  localized.set(page.id, { ...page, title: title || page.title, markdown: result.markdown, anchors: result.sections });
}
write('coverage.json', JSON.stringify({ tag, pages: coverage }, null, 2));

// Keep local illustrations available without an Internet connection.
const copied = new Set();
function imageUrl(file) {
  const source = path.resolve(root, decodeURIComponent(file));
  if (!source.startsWith(root + path.sep) || !/\.(png|jpe?g|gif|svg|webp)$/i.test(source) || !existsSync(source)) {
    return 'https://raw.githubusercontent.com/aboard-io/stellate/next/' + file;
  }
  const dest = 'images/' + path.relative(root, source);
  if (!copied.has(dest)) cpSync(source, path.join(out, dest));
  copied.add(dest);
  return dest;
}

// Snapshot the files we actually indexed. Line numbers should keep working
// before a change is pushed and after the upstream branch moves on.
const sources = new Map();
const owned = new Set(pages.map(page => page.source));
for (const page of api) {
  for (const symbol of page.symbols) {
    owned.add(symbol.declaration.split('#')[0]);
    if (symbol.source) owned.add(symbol.source.split('#')[0]);
  }
}
function sourceLink(reference) {
  const [file, line] = reference.split('#L');
  if (!owned.has(file)) throw new Error('Unindexed source: ' + file);
  if (!sources.has(file)) {
    const text = read(file);
    const lines = text.split('\n');
    sources.set(file, lines.length);
    const target = path.join(out, 'sources', file + '.txt');
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  if (line && !(Number(line) > 0 && Number(line) <= sources.get(file))) throw new Error('Invalid line: ' + reference);
  return 'source.html?file=' + encodeURIComponent(file) + (line ? '#L' + line : '');
}
write('LICENSE.txt', read('LICENSE'));
const search = new MiniSearch(options);
const index = [];
const book = [];
const links = [];
const anchors = new Map();
const ordered = readingOrder(localized, JSON.parse(read('ui/docs/index.json')), locale.labels);
const chapters = [...guides, ...ordered.filter(p => p.group === 'Manual'), ...api,
  ...ordered.filter(p => p.group === 'Engineering'), ...pages.filter(p => p.group === 'Libraries'), ...references];
for (const chapter of chapters) {
  const page = chapter.part ? chapter : localized.get(chapter.id);
  const { id, group, source, title } = page;
  if (/^(?:`{3,}|~{3,}) *include\s*$/m.test(page.markdown)) {
    page.markdown = expand(page, localized);
    page.anchors = render({ ...page, anchors: null, markdown: expand(byId.get(id), byId) }, files).sections;
  }
  const rendered = render(page, files, imageUrl, sourceLink);
  anchors.set(id, new Set(rendered.sections.map(h => h.slug)));
  for (const href of rendered.links) {
    if (href.startsWith('#/')) links.push([id, href]);
  }
  search.addAll([...passages(page, rendered.sections)]);
  index.push({ id, group, part: page.part, title, source, view: sourceLink(source) });
  write('pages/' + id + '.html', rendered.html);
  write('pages/' + id + '.md', page.markdown + '\n');
  book.push('<!-- ' + source + ' -->\n' + page.markdown);
}
for (const [from, href] of links) {
  const [, id, anchor] = decodeURIComponent(href).split('/');
  if (!anchors.has(id) || (anchor && !anchors.get(id).has(anchor))) throw new Error(from + ': broken link ' + href);
}
write('anchors.json', JSON.stringify(Object.fromEntries([...anchors].map(([id, slugs]) => [id, [...slugs]]))));
write('index.json', JSON.stringify(index));
write('api.json', JSON.stringify(Object.fromEntries(api.map(page => [page.id, page.symbols])), null, 2));
write('search.json', JSON.stringify(search));
write('llms.txt', ['# Stellate SDK', '', '> Read the quickstart first. Fetch one Markdown page at a time. Source paths are relative to the checkout.', '',
  ...index.flatMap((p, i) => [
    ...(p.group !== index[i - 1]?.group ? ['\n## ' + p.group + '\n'] : []),
    ...(p.part && p.part !== index[i - 1]?.part ? ['\n### ' + p.part + '\n'] : []),
    '- [' + p.title + '](pages/' + p.id + '.md)',
  ])].join('\n') + '\n');
write('llms-full.txt', book.join('\n\n---\n\n') + '\n');
// Publish a complete build. Reusing the directory would ship deleted chapters,
// translations and source snapshots on the next build.
const previous = out + '-previous';
if (existsSync(destination)) renameSync(destination, previous);
try {
  renameSync(out, destination);
} catch (error) {
  if (existsSync(previous)) renameSync(previous, destination);
  throw error;
}
rmSync(previous, { recursive: true, force: true });
console.log('Generated ' + index.length + ' pages and ' + search.documentCount + ' searchable sections in build/handbook.');
