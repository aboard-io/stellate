// The stable TypeScript 5 compiler API supplies symbol resolution. The repo's tsc
// uses the separate TypeScript 7 CLI, whose root module no longer exports it.
import ts from 'typescript-api';
import path from 'node:path';
import { readFileSync } from 'node:fs';

/** Follow aliases and star exports, including the ones that cross kit boundaries. */
function exportsOf(program, entry) {
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  const module = source && checker.getSymbolAtLocation(source);
  if (!module) throw new Error('No module found at ' + entry);
  const result = new Map();
  for (const symbol of checker.getExportsOfModule(module)) {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    result.set(symbol.name, { target, alias: symbol });
  }
  return result;
}

function location(root, node) {
  const file = node.getSourceFile();
  const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  return path.relative(root, file.fileName).split(path.sep).join('/') + '#L' + line;
}

function describe(checker, symbol) {
  if (!symbol) return '';
  const text = ts.displayPartsToString(symbol.getDocumentationComment(checker));
  const tags = symbol.getJsDocTags(checker)
    .filter(tag => ['param', 'returns', 'throws', 'deprecated', 'example', 'remarks'].includes(tag.name))
    .map(tag => {
      const value = ts.displayPartsToString(tag.text).trim();
      if (!value) return '';
      if (tag.name === 'example') return value.includes('```') ? value : '```js\n' + value + '\n```';
      return '- **' + tag.name + '** ' + value;
    });
  return [text, tags.filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
}

function signature(node, name) {
  if (ts.isVariableDeclaration(node)) return 'const ' + name + node.getText().slice(node.name.getWidth()) + ';';
  const text = node.getText().replace(/^export (declare )?/, '');
  return node.name ? text.replace(node.name.getText(), name) : text;
}

/** One symbol table for the API reference, inspector and runtime parity checks. */
export function createApi(root, kits, { implementations = false } = {}) {
  const options = {
    target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowJs: true, noEmit: true, types: [],
  };
  const paths = key => kits.map(kit => path.resolve(root, kit[key]));
  const declarations = ts.createProgram(paths('types'), options);
  // For implementation links prefer the actual .js over a sibling .d.ts.
  // Default TS resolution would point both links at the same declaration.
  const host = ts.createCompilerHost(options);
  host.fileExists = file => !file.endsWith('.d.ts') && ts.sys.fileExists(file);
  const runtime = implementations && ts.createProgram(paths('entry'), options, host);

  return kit => {
    const types = exportsOf(declarations, path.resolve(root, kit.types));
    const js = runtime && exportsOf(runtime, path.resolve(root, kit.entry));
    return [...types].map(([name, { target: symbol, alias }]) => {
      if (!symbol.declarations?.length) throw new Error('Unresolved export ' + kit.id + '.' + name);
      const entry = { name, value: Boolean(symbol.flags & ts.SymbolFlags.Value) };
      if (!runtime) return entry;
      const implementation = js.get(name)?.target;
      return {
        ...entry,
        type: symbol.declarations.map(node => signature(node, name)).join('\n'),
        declaration: location(root, symbol.declarations[0]),
        source: implementation?.declarations?.length && location(root, implementation.declarations[0]),
        text: describe(declarations.getTypeChecker(), alias)
          || describe(declarations.getTypeChecker(), symbol)
          || describe(runtime.getTypeChecker(), implementation),
      };
    }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  };
}

export function apiPages(root, kits) {
  const api = createApi(root, kits, { implementations: true });
  return kits.map(kit => {
    const symbols = api(kit);
    const source = kit.skill.replace(/^\.\//, '');
    const guide = readFileSync(path.join(root, source), 'utf8').trim()
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').replace(/^# .*\n/, '').trim();
    const lines = ['# ' + kit.name, guide];
    for (const [value, label] of [[true, 'Exports'], [false, 'Types']]) {
      const entries = symbols.filter(item => item.value === value);
      if (!entries.length) continue;
      lines.push('## ' + label);
      for (const item of entries) {
        const links = [item.source && item.source !== item.declaration && '[Implementation](repo:' + item.source + ')',
          '[Declaration](repo:' + item.declaration + ')'].filter(Boolean);
        lines.push('### `' + item.name + '`', item.text, '```ts\n' + item.type + '\n```', links.join(' · '));
      }
    }
    if (kit.uses.length) lines.push('## Related kits', kit.uses.map(id => '[' + id + '](#/' + id + ')').join(' · '));
    return { id: kit.id, group: 'Kits', title: kit.name, source, markdown: lines.filter(Boolean).join('\n\n'), symbols };
  });
}
