import { posix } from 'node:path';
import { parser } from './markdown.mjs';

// The links a reader sees also describe the reading order. Derive labels after
// localization so the sidebar, the search results and the chapter agree.
export function readingOrder(pages, manual) {
  const contents = pages.get('contents');
  const pending = new Map([...pages.values()].filter(page => page.group === 'Engineering' || page.group === 'Manual')
    .map(page => [page.source, page]));
  const order = [];
  function take(source, part, title) {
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
  for (const { name, group } of manual) {
    const source = paths.get(name);
    take(source, group, pending.get(source)?.title);
  }
  if (pending.size) throw new Error('Chapter absent from contents: ' + [...pending.keys()].join(', '));
  return order;
}
