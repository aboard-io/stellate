import { globSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parser } from './markdown.mjs';

// Keep the language parsers responsible for symbols. Named passages explain
// behavior that spans several declarations, such as an export or timing rule.
const roots = [
  'src/**/*.{c,cpp,h,hpp,inc}', 'tools/**/*.{c,cpp,mjs}', 'kits/**/*.{mjs,ts}',
  'ui/os/**/*.js', 'ui/lib/{plain,surface,music,audio-visuals,ops}/**/*.{ts,mjs}',
  'ui/spl/libraries/*.spl', 'ui/*.js', '{instruments,parts}/**/*.{spl,cpp,h,mjs}',
];

export function readExcerpts(source, text) {
  const excerpts = [];
  let current;
  const lines = text.split(/\r?\n/);
  for (const [i, line] of lines.entries()) {
    const match = /^\s*(\/\*\*?|\/\/[/!]?|\*|#)(?: |$)(.*)$/.exec(line);
    if (!match || line.trim().startsWith('*/')) {
      if (current && line.trim()) throw new Error(source + ':' + (i + 1) + ' expected a comment or @endhandbook');
      if (current) current.lines.push('');
      continue;
    }
    const content = match[2];
    const tag = /^@handbook\s+([a-z][a-z0-9-]*)\s*$/.exec(content);
    if (tag) {
      if (current) throw new Error(source + ': nested @handbook');
      current = { id: 'excerpt-' + tag[1], source, line: i + 2, lines: [] };
    } else if (content.trim() === '@endhandbook') {
      if (!current) throw new Error(source + ': unexpected @endhandbook');
      const { id, line, lines } = current;
      const markdown = lines.join('\n').trim();
      if (!markdown || parser.parse(markdown, {}).some(t => t.type === 'heading_open' ||
          (t.type === 'fence' && t.info.trim() === 'include'))) {
        throw new Error(source + ': expected a self-contained passage for ' + id);
      }
      excerpts.push({ id, source, markdown, line });
      current = undefined;
    } else if (current) current.lines.push(content);
  }
  if (current) throw new Error(source + ': missing @endhandbook for ' + current.id);
  return excerpts;
}

export function excerpts(root) {
  const result = [];
  for (const file of globSync(roots, { cwd: root }).sort()) {
    const text = readFileSync(join(root, file), 'utf8');
    if (text.includes('@handbook ')) result.push(...readExcerpts(file.split(sep).join('/'), text));
  }
  return result;
}
