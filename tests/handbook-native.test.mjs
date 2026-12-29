import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';
import MarkdownIt from 'markdown-it';
import { nativePages } from '../tools/handbook/native.mjs';
import { headings } from '../tools/handbook/markdown.mjs';
import { readInstructions } from '../tools/instructions.mjs';
import { language } from '../tools/spl_tests.mjs';

const root = join(import.meta.dirname, '..');
const read = path => readFileSync(join(root, path), 'utf8');
const pages = await nativePages(root);
const index = new Map(pages.map(page => [page.id, page]));
const parser = new MarkdownIt();
const tokens = id => parser.parse(index.get(id).markdown, {});
const example = id => tokens(id).find(token => token.type === 'fence' && token.info === 'spl').content;

test('every page has one stable route and every generated link resolves', () => {
  assert.equal(index.size, pages.length);
  const routes = new Set();
  const links = new Set();
  for (const page of pages) {
    const route = '#/' + page.id;
    routes.add(route);
    assert.match(page.id, /^[a-z0-9-]+$/);
    assert.ok(page.markdown.startsWith('# ' + page.title));
    const parsed = tokens(page.id);
    for (const section of headings(parsed)) routes.add(route + '/' + section.slug);
    for (const token of parsed) {
      for (const child of token.children ?? []) {
        const href = child.attrGet('href');
        if (href?.startsWith('#/')) links.add(href);
      }
    }
  }
  for (const link of links) assert.ok(routes.has(link), link);
});

test('C and C++ entries retain Doxygen, provenance and public declarations', () => {
  const hull = index.get('c-table-hulls').markdown;
  assert.match(hull, /static b3HullData\* cook\(/);
  assert.match(hull, /\*\*Returns\*\* Largest gap/);
  assert.doesNotMatch(hull, /^\/$/m);
  for (const [id, macro] of [['c-wasm-api', 'S88_API'], ['c-vse-api', 'VSE_API']]) {
    const page = index.get(id);
    const exports = read(page.source).split('\n').filter(line => line.startsWith(macro + ' '));
    assert.equal(headings(tokens(id)).length - 1, exports.length);
  }
  assert.match(index.get('c-wasm-api').markdown, /Borrowed JSON text/);
  const engine = index.get('cpp-stellate88-engine');
  assert.match(engine.markdown, /## s88::Engine::process\n/);
  assert.match(engine.markdown, /Frames in this block/);
  const line = read(engine.source).split('\n').findIndex(s => s.includes('void process(float* mainL')) + 1;
  assert.ok(engine.markdown.includes('repo:' + engine.source + '#L' + line + ')'));
  const micro = index.get('cpp-stellate88-micro').markdown;
  assert.match(micro, /## s88::mc::Machine::load\n/);
  assert.doesNotMatch(micro, /## s88::mc::Machine::decode\n/);
});

test('the rhythm example embedded in SPL runs and prints the documented rotation', async () => {
  const lib = name => name === 'euclid' && read(index.get('spl-euclid').source);
  const result = await language().S88Spl.run(example('spl-euclid'), { lib });
  assert.ok(result.ok, result.error);
  assert.deepEqual([...result.out], ['X..X..X.', '[2, 5, 7]']);
});

test('the DSP example compiles and the instruction reference matches the chip', () => {
  const context = createContext({ window: {} });
  for (const module of ['micro', 'spl', 'spl-bands', 'spl-effect']) {
    runInContext(read('ui/os/core/' + module + '.js'), context);
  }
  const { S88Effect, S88Micro } = context.window;
  const lib = name => name === 'dsp' && read(index.get('spl-dsp').source);
  const { prog } = S88Effect.from(example('spl-dsp'), false, { lib });
  assert.ok(S88Micro.verify(prog).ok);
  assert.equal(headings(tokens('microcode-instructions')).length - 1, S88Micro.OPS.length);
  for (const { row, description } of readInstructions(root)) assert.ok(description, 'Undocumented opcode ' + row[0]);
  const echo = index.get('microcode-echo');
  assert.equal(example(echo.id).trimEnd(), JSON.parse(read(echo.source)).spl.trimEnd());
  assert.match(echo.markdown, /001 +KMULI/);
});
