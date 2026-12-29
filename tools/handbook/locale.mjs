import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from '@fluent/syntax';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { parser, headings } from './markdown.mjs';

export function readerLocale(root, tag) {
  if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(tag)) throw new Error('Invalid locale ' + tag);
  const manifest = JSON.parse(readFileSync(path.join(root, 'ui/locales', tag, 'manifest.json')));
  const resources = new Map();
  for (const lang of new Set(['en', tag])) {
    const file = path.join(root, 'docs/handbook/locales', lang, 'reader.ftl');
    if (!existsSync(file)) continue;
    const bundle = new FluentBundle(lang);
    const text = readFileSync(file, 'utf8');
    if (parse(text).body.some(entry => entry.type === 'Junk')) throw new Error('Invalid Fluent syntax: ' + file);
    const resource = new FluentResource(text);
    const errors = bundle.addResource(resource);
    for (const { id } of resource.body) {
      if (lang !== 'en' && !resources.has(id)) throw new Error('Unknown reader label ' + id);
      resources.set(id, bundle.formatPattern(bundle.getMessage(id).value, null, errors));
    }
    if (errors.length) throw new AggregateError(errors, file);
  }
  return { tag, dir: manifest.dir, font: manifest.font, labels: Object.fromEntries(resources) };
}

// Compare parsed structure so translators can move an inline code span within
// a sentence, but cannot change code, link destinations or the heading tree.
function structure(text) {
  return parser.parse(text, {}).map(token => [
    token.type, token.tag,
    token.type === 'fence' || token.type === 'code_block' ? [token.info, token.content] : null,
    token.children?.flatMap(child => {
      if (child.type === 'code_inline') return [child.content];
      if (child.type === 'link_open') return [child.attrGet('href')];
      if (child.type === 'image') return [child.attrGet('src')];
      return [];
    }).sort(),
  ]);
}

/** A unit is a whole Markdown block. Paragraphs can reflow in translation.
 * Section IDs stay tied to the English source, never the translated heading.
 */
export function localize(page, translations = {}) {
  const lines = page.markdown.split('\n');
  const tokens = parser.parse(page.markdown, {});
  const sections = headings(tokens);
  const messages = Object.create(null);
  let section = 'intro', number = 0;
  const slugs = new Map(sections.map(h => [h.line, h.slug]));
  const edits = [];
  for (const token of tokens) {
    if (token.level || !token.map || ['code_block', 'fence', 'hr'].includes(token.type)) continue;
    const [start, end] = token.map;
    const source = lines.slice(start, end).join('\n').trimEnd();
    if (token.type === 'heading_open') {
      section = slugs.get(start);
      number = 0;
    }
    if (!source || source.startsWith('<!--') || /^#+ `[^`]+`$/.test(source)) continue;
    // Preserve generated identifiers and source line links across rebuilds.
    if (token.type === 'heading_open' && /^(C|C\+\+|SPL|Microcode)$/.test(page.group)
        && /^#+ [\w:~.]+$/.test(source)) continue;
    if (/^\[Line \d+\]\(repo:/.test(source)) continue;
    const key = section + '.' + number++;
    messages[key] = { source, translation: '' };
    const item = translations[key];
    if (!item?.translation) continue;
    if (item.source !== source) throw new Error(page.id + ': stale translation ' + key);
    if (JSON.stringify(structure(source)) !== JSON.stringify(structure(item.translation))) {
      throw new Error(page.id + ': changed Markdown structure, code or link in ' + key);
    }
    edits.push({ start, end, text: item.translation });
  }
  for (const key of Object.keys(translations)) {
    if (!messages[key]) throw new Error(page.id + ': obsolete translation ' + key);
  }
  for (const { start, end, text } of edits.reverse()) lines.splice(start, end - start, text);
  return { messages, markdown: lines.join('\n'), sections };
}
