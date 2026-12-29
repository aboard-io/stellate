// Gregor and Menci's tree-sitter-wasms packages the upstream Tree-sitter
// C and C++ grammars (MIT) for use without a compiler.
// https://github.com/tree-sitter/tree-sitter · https://github.com/Gregoor/tree-sitter-wasms
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Language, Parser } from 'web-tree-sitter';
import { splPages } from './spl.mjs';

const types = new Set(['class_specifier', 'struct_specifier', 'enum_specifier', 'union_specifier']);
const functions = new Set(['function_definition', 'declaration', 'field_declaration']);

/** Read adjacent Doxygen blocks and ordinary line comments. A blank line ends a block. */
function description(lines, row) {
  const parts = [];
  if (lines[row - 1]?.trimEnd().endsWith('*/')) {
    for (let i = row - 1; i >= 0; --i) {
      const text = lines[i].trim();
      if (text.startsWith('/**') || text.startsWith('/*!')) {
        parts.unshift(text.slice(3));
        break;
      }
      if (!text.startsWith('*')) return '';
      parts.unshift(text === '*/' ? '' : text.slice(1));
    }
  } else {
    for (let i = row - 1; i >= 0 && lines[i].trimStart().startsWith('//'); --i) {
      parts.unshift(lines[i].trim().replace(/^\/\/[/!]?/, ''));
    }
  }
  return parts.filter(line => !/^\s*@(?:end)?handbook\b/.test(line)).map(line => line.trim()
    .replace(/\*\/$/, '')
    .replace(/^@brief\s+/, '')
    .replace(/^@param\s+(\w+)\s+/, '\n- `$1` — ')
    .replace(/^@returns?\s+/, '\n\n**Returns** ')).join('\n').trim();
}

// Skip bodies and initializers so local functions and lambdas cannot become API entries.
function declarations(scope, lines, prefix = '', visible = true) {
  const result = [];
  for (const node of scope.namedChildren) {
    const { type } = node;
    if (type === 'access_specifier') {
      visible = node.text === 'public';
      continue;
    }
    if (!visible) continue;
    const name = node.childForFieldName('name')?.text;
    const body = node.childForFieldName('body');
    if (type === 'namespace_definition' && body) {
      if (name) result.push(...declarations(body, lines, prefix + name + '::'));
      continue;
    }
    if (type === 'template_declaration' || type === 'linkage_specification' ||
        type === 'declaration_list' || type.startsWith('preproc_if') || type === 'preproc_else' || type === 'preproc_elif') {
      result.push(...declarations(node, lines, prefix));
      continue;
    }
    if (!types.has(type) && !functions.has(type) && type !== 'alias_declaration') continue;
    const start = node.parent.type === 'template_declaration' ? node.parent : node;
    const line = start.startPosition.row;
    const after = node.nextNamedSibling;
    const trailing = after?.type === 'comment' && after.startPosition.row === node.endPosition.row
      ? after.text.replace(/^\/\/[/!<]*\s*/, '') : '';
    const details = description(lines, line) || trailing;
    if (type === 'alias_declaration' && name && !node.hasError) {
      result.push({ title: prefix + name, details, line, signature: start.text.trim().replace(/;$/, '') });
      continue;
    }
    if (types.has(type)) {
      if (!name || !body) continue;
      const title = prefix + name;
      const members = type === 'enum_specifier'
        ? body.namedChildren.filter(n => n.type === 'enumerator').map(n => n.text).join(', ') : '';
      // Preserve scoped enums, base classes and template parameters.
      const header = start.text.slice(0, body.startIndex - start.startIndex).trim().replace(/\s+/g, ' ');
      result.push({ title, details, line, signature: header + (members ? ' { ' + members + ' }' : '') });
      if (!members) result.push(...declarations(body, lines, title + '::', type !== 'class_specifier'));
      continue;
    }
    // Syntax recovery can fold an entire class into a return type. Prefer
    // skipping such a signature to publishing an implementation as a prototype.
    if (node.childForFieldName('type')?.hasError) continue;
    let fn = node.childForFieldName('declarator');
    while (fn && fn.type !== 'function_declarator') fn = fn.childForFieldName('declarator');
    const label = fn?.childForFieldName('declarator')?.text;
    if (!label || label.startsWith('(')) continue;
    const end = type === 'field_declaration' || type === 'declaration' ? node.endIndex : fn.endIndex;
    const signature = start.text.slice(0, end - start.startIndex).replace(/;$/, '').replace(/\s+/g, ' ');
    result.push({ title: prefix + label, details, line, signature });
  }
  return result;
}

function nativePage(root, parser, { source, id, title, group, macro }) {
  const text = readFileSync(join(root, source), 'utf8').replaceAll('\r\n', '\n');
  const lines = text.split('\n');
  // The ABI attributes expand to extern "C" plus Emscripten annotations. Strip
  // just the marker at line start, preserving row numbers for source links.
  const input = macro ? lines.map(s => s.startsWith(macro) ? s.slice(macro.length) : s).join('\n') : text;
  const tree = parser.parse(input);
  try {
    const symbols = declarations(tree.rootNode, lines).filter(s => !macro || lines[s.line].startsWith(macro));
    if (!symbols.length) return null;
    const first = lines.findIndex(line => !line.startsWith('//'));
    const intro = first > 0 && first < symbols[0].line ? description(lines, first) : '';
    const blocks = symbols.map(({ title, details, line, signature }) => [
      '## ' + title,
      '```' + (group === 'C' ? 'c' : 'cpp') + '\n' + signature + ';\n```',
      details,
      '[Line ' + (line + 1) + '](repo:' + source + '#L' + (line + 1) + ')',
    ].filter(Boolean).join('\n\n'));
    return { id, title, group, source, markdown: ['# ' + title, intro, ...blocks].filter(Boolean).join('\n\n') };
  } finally {
    tree.delete();
  }
}

/**
 * Build a source map of first-party header declarations and the exported C ABI.
 * This is a syntax index. Both sides of conditional builds may appear.
 * @param {string} root Absolute path of the Stellate checkout.
 */
export async function nativePages(root) {
  await Parser.init();
  const grammar = name => Language.load(fileURLToPath(import.meta.resolve('tree-sitter-wasms/out/tree-sitter-' + name + '.wasm')));
  const parser = new Parser();
  try {
    parser.setLanguage(await grammar('c'));
    const pages = [nativePage(root, parser, {
      id: 'c-table-hulls', source: 'tools/table-hulls.c', group: 'C', title: 'Table collision hulls',
    })];
    parser.setLanguage(await grammar('cpp'));
    pages.push(nativePage(root, parser, {
      id: 'c-wasm-api', source: 'src/stellate88/WasmApi.cpp', group: 'C', title: 'Audio engine C API', macro: 'S88_API ',
    }), nativePage(root, parser, {
      id: 'c-vse-api', source: 'src/vse88/VseApi.cpp', group: 'C', title: 'Video engine C API', macro: 'VSE_API ',
    }));
    const files = readdirSync(join(root, 'src'), { recursive: true }).sort();
    for (const file of files) {
      if (!/\.(h|hpp)$/.test(file)) continue;
      const source = posix.join('src', file.replaceAll('\\', '/'));
      const id = 'cpp-' + file.slice(0, file.lastIndexOf('.')).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const page = nativePage(root, parser, { source, id, group: 'C++', title: basename(file) });
      if (page) pages.push(page);
    }
    if (pages.includes(null)) throw Error('Missing C API declarations');
    return [...pages, ...splPages(root)];
  } finally {
    parser.delete();
  }
}
