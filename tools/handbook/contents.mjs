import { posix } from 'node:path';
import { parser } from './markdown.mjs';

// The links a reader sees also describe the reading order. Derive labels after
// localization so the sidebar, the search results and the chapter agree.
export function readingOrder(pages, manual, labels) {
  const contents = pages.get('contents');
  const pending = new Map([...pages.values()].filter(page => page.group === 'Engineering' || page.group === 'Manual')
    .map(page => [page.source, page]));
  const order = [];
  function take(/** @type {string} */ source, /** @type {string | undefined} */ part, /** @type {string} */ title) {
    const chapter = pending.get(source);
    if (!chapter || !part || !title) throw new Error('Missing or duplicate chapter in contents: ' + source);
    pending.delete(source);
    order.push({ ...chapter, part, title });
  }
  let part;
  const tokens = parser.parse(contents.markdown, {});
  for (const [i, token] of tokens.entries()) {
    if (token.type === 'heading_open' && token.tag === 'h2') part = tokens[i + 1].content;
    if (token.type !== 'inline' || token.level !== 3) continue;
    const children = token.children;
    if (children[0]?.type !== 'link_open' || children.at(-1)?.type !== 'link_close') continue;
    const href = children[0].attrGet('href');
    take(posix.join(posix.dirname(contents.source), href), part, children.map(t => t.content).join(''));
  }
  const paths = new Map([...pending.keys()].filter(file => file.startsWith('ui/docs/'))
    .map(file => [posix.basename(file, '.md'), file]));
  for (const { name, part } of manual) {
    const source = paths.get(name);
    const label = labels['part-' + part];
    if (!source) throw new Error('Missing manual chapter ' + name + '. Check ui/docs/book.json and run npm run manual.');
    if (!label) throw new Error('Add part-' + part + ' to docs/handbook/locales/en/reader.ftl.');
    take(source, label, pending.get(source)?.title);
  }
  if (pending.size) throw new Error('Add a chapter link in docs/handbook/contents.md or list the manual page in ui/docs/book.json: ' + [...pending.keys()].join(', '));
  return order;
}
