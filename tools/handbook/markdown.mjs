import { manualLink } from './manual.mjs';
import MarkdownIt from 'markdown-it';
import Slugger from 'github-slugger';
import hljs from 'highlight.js/lib/common';
import path from 'node:path';

export const parser = new MarkdownIt({
  html: false,
  highlight(code, language) {
    if (!['js', 'ts', 'javascript', 'typescript', 'cpp', 'c', 'json', 'sh', 'bash'].includes(language)) return '';
    return hljs.highlight(code, { language, ignoreIllegals: true }).value;
  },
});

export function headings(tokens, original) {
  const slugger = new Slugger();
  const result = [];
  tokens.forEach((token, i) => {
    if (token.type !== 'heading_open') return;
    const text = tokens[i + 1].children.map(part => part.content).join('').trim();
    const slug = original?.[result.length]?.slug ?? slugger.slug(text || 'section');
    token.attrSet('id', slug);
    result.push({ text, slug, level: Number(token.tag[1]), line: token.map[0] });
  });
  return result;
}

/** Include only parsed, top-level directives. Preserve code samples byte for byte. */
export function expand(page, pages, trail = []) {
  if (trail.includes(page.id)) throw new Error('Circular include: ' + [...trail, page.id].join(' → '));
  const lines = page.markdown.split('\n');
  for (const token of parser.parse(page.markdown, {}).reverse()) {
    if (token.type !== 'fence' || token.level || token.info.trim() !== 'include') continue;
    const reference = token.content.trim();
    if (reference.startsWith('source:')) {
      const target = pages.get('excerpt-' + reference.slice(7));
      if (!target) throw new Error(page.source + ': unknown passage ' + reference);
      const link = '[`' + target.source + '`](repo:' + target.source + '#L' + target.line + ')';
      lines.splice(token.map[0], token.map[1] - token.map[0], target.markdown, '', link);
      continue;
    }
    const [id, slug, extra] = reference.split('#');
    const target = pages.get(id);
    if (!target || extra !== undefined) throw new Error(page.source + ': unknown include ' + reference);
    const text = expand(target, pages, [...trail, page.id]);
    const sections = headings(parser.parse(text, {}), target.anchors);
    const start = slug ? sections.find(h => h.slug === slug) : sections[0];
    if (!start) throw new Error(page.source + ': missing heading ' + reference);
    const end = slug && sections.find(h => h.line > start.line && h.level <= start.level);
    const excerpt = text.split('\n').slice(start.line + 1, end ? end.line : undefined).join('\n').trim();
    lines.splice(token.map[0], token.map[1] - token.map[0], excerpt, '', '[Read ' + target.title + '](#/' + id + (slug ? '/' + slug : '') + ')');
  }
  return lines.join('\n');
}

export const repository = 'https://github.com/aboard-io/stellate/blob/next/';

function route(href, page, files, sourceLink) {
  if (href.startsWith('#/')) return href;
  if (href.startsWith('repo:')) return sourceLink(href.slice(5));
  if (/^(?:[a-z]+:|\/\/)/i.test(href)) return href;
  const [file, fragment] = href.split('#');
  const source = path.posix.normalize(file?.startsWith('/') ? file.slice(1) : path.posix.join(path.posix.dirname(page.source), file));
  // The vendored Atlas overview refers to a chapter absent in this release.
  if (source === 'docs/ZUI-DENSITY.md' && !files.has(source)) return repository + 'ui/lib/atlas/density.js';
  const id = file ? files.get(source) : page.id;
  if (id?.startsWith('manual-') && fragment) return manualLink(id, fragment);
  if (id) return '#/' + id + (fragment ? '/' + fragment : '');
  return repository + source + (fragment ? '#' + fragment : '');
}

/** Keep the reader HTML and the search index on the same heading anchors. */
export function render(page, files, imageUrl = url => url, sourceLink = file => repository + file) {
  const tokens = parser.parse(page.markdown, {});
  const sections = headings(tokens, page.anchors);
  const links = [];
  for (const token of tokens) {
    for (const child of token.children ?? []) {
      if (child.type === 'link_open') {
        const href = route(child.attrGet('href'), page, files, sourceLink);
        child.attrSet('href', href);
        links.push(href);
      }
      if (child.type === 'image') {
        const src = route(child.attrGet('src'), page, files, sourceLink);
        child.attrSet('src', src.startsWith(repository) ? imageUrl(src.slice(repository.length)) : src);
        child.attrSet('loading', 'lazy');
      }
    }
  }
  const html = parser.renderer.render(tokens, parser.options, {})
    .replace(/<p>&lt;!-- [^<>]* --&gt;<\/p>\n/g, '');
  return { html, sections, links };
}
