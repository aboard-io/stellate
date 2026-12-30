import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import MiniSearch from 'minisearch';
import { expand, parser, render } from '../../tools/handbook/markdown.mjs';
import { localize, readerLocale } from '../../tools/handbook/locale.mjs';
import { find, options } from '../../tools/handbook/reader/search.mjs';
import { readJson, optionalAsset } from '../../kits/shared/assets.mjs';

const root = join(import.meta.dirname, '../..');
/** @param {string} path */
const read = path => readFileSync(join(root, path), 'utf8');
/** @param {string} path */
const built = path => read('build/handbook/' + path);
const manifest = JSON.parse(read('kits/manifest.json'));
/** @param {string[]} args */
const run = args => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 30000 });
const fences = name => parser.parse(read(name), {}).filter(t => t.type === 'fence' && t.info === 'js')
  .map(t => t.content);
const snippet = name => fences(name).join('\n');

test('each guide has an executable example, and the getting started examples give the documented result', () => {
  for (const kit of manifest.kits) {
    const blocks = fences(kit.skill);
    assert.ok(blocks.length, kit.id);
    for (const js of blocks) run(['--input-type=module', '-e', js]);
  }
  const example = id => run(['--input-type=module', '-e', snippet('docs/handbook/' + id + '.md')]);
  assert.match(example('start'), /'D4', 'F#4', 'A4'/);
  assert.match(example('studio'), /Chicago House Studio[\s\S]*song.init/);
});

test('transclusion handles nested examples, cycles and missing headings', () => {
  const section = { id: 'a', title: 'A', markdown: '# A\n## Hello\nA paragraph\n## Goodbye\nStop' };
  const guide = { id: 'b', markdown: '# B\n```include\na#hello\n```' };
  const pages = new Map([['a', section], ['b', guide]]);
  const result = expand(guide, pages);
  assert.match(result, /A paragraph/);
  assert.doesNotMatch(result, /Stop/);
  assert.throws(() => expand({ id: 'x', markdown: '```include\na#bad\n```' }, pages), /missing heading/);
  assert.throws(() => expand({ id: 'x', markdown: '```include\nbad\n```' }, pages), /unknown include/);
  assert.equal(expand({ id: 'x', markdown: '~~~~\n' + guide.markdown + '\n~~~~' }, pages), '~~~~\n' + guide.markdown + '\n~~~~');
  section.markdown = '```include\nb\n```';
  assert.throws(() => expand(guide, pages), /Circular/);
});

test('translations preserve anchors, code, links and fallback text', () => {
  const ar = readerLocale(root, 'ar');
  assert.equal(ar.dir, 'rtl');
  assert.notEqual(ar.labels.search, readerLocale(root, 'en').labels.search);
  assert.equal(readerLocale(root, 'fr').labels.search, readerLocale(root, 'en').labels.search);
  const source = 'docs/handbook/start.md';
  const page = { id: 'start', source, markdown: read(source) };
  const data = JSON.parse(read('docs/handbook/locales/ar/start.json'));
  const { messages, markdown, sections } = localize(page, data);
  const files = new Map([['docs/handbook/contents.md', 'contents']]);
  const { html } = render({ ...page, markdown, anchors: sections }, files);
  assert.match(html, /id="quickstart">البدء/);
  assert.match(html, /href="#\/contents"/);
  assert.ok(markdown.includes('## Change the key'));
  assert.ok(markdown.includes(snippet('docs/handbook/start.md').split('\n')[0]));
  for (const [key, word] of [['import-a-kit.1', 'node'], ['where-next.1', '#/studio']]) {
    if (!key || !word) continue;
    const source = messages[key].source;
    assert.throws(() => localize(page, { [key]: { source, translation: source.replace(word, 'changed') } }), /changed Markdown/);
  }
  data['quickstart.1'].source = 'older text';
  assert.throws(() => localize(page, data), /stale translation/);
  assert.throws(() => localize(page, { deleted: {} }), /obsolete translation/);
});

test('search segments Chinese, normalizes Unicode and ranks exact headings', () => {
  const index = new MiniSearch(options);
  index.add({ id: 'a', title: 'Audio', body: '音频处理', heading: 'café' });
  assert.equal(find(index, '处理')[0].id, 'a');
  assert.equal(find(index, 'cafe\u0301')[0].id, 'a');
});

test('an optional asset may be absent, but malformed JSON and transport failures surface', async () => {
  const missing = new URL('./missing-file.json', import.meta.url);
  assert.equal(await optionalAsset(missing, readJson), null);
  await assert.rejects(optionalAsset(new URL(import.meta.url), readJson), /Invalid JSON.*reader.test.mjs/);
  const fail = status => async () => { throw Object.assign(new Error('unavailable'), { status }); };
  assert.equal(await optionalAsset(missing, fail(404), 42), 42);
  await assert.rejects(optionalAsset(missing, fail(503)), /unavailable/);
});

test('generated handbook covers every kit and links every public declaration to real source', () => {
  const api = JSON.parse(built('api.json'));
  const anchors = JSON.parse(built('anchors.json'));
  assert.deepEqual(Object.keys(api), manifest.kits.map(kit => kit.id));
  for (const [id, symbols] of Object.entries(api)) {
    const page = built('pages/' + id + '.md');
    for (const entry of symbols) {
      assert.ok(entry.text.trim(), id + '.' + entry.name);
      assert.ok(page.includes('### `' + entry.name + '`'));
      if (entry.value) assert.match(entry.source, /\.m?js#L\d+$/);
      for (const ref of [entry.declaration, entry.value && entry.source].filter(Boolean)) {
        const [file, line] = ref.split('#L');
        assert.ok(existsSync(join(root, file)) && Number(line) > 0, ref);
      }
    }
    assert.equal(new Set(anchors[id]).size, anchors[id].length);
  }
  assert.match(built('pages/signal.md'), /```spl\nuse "dsp"/);
  assert.match(built('pages/signal.md'), /void s88_init/);
  assert.match(built('pages/start.md'), /function midiToName/);
});

test('CLI search returns a section that can be read independently', () => {
  const cli = 'tools/handbook/query.mjs';
  const [hit] = JSON.parse(run([cli, '--json', '--limit', '1', 'templateToSpl']));
  assert.equal(hit.ref, 'room-kit#templatetospl');
  assert.match(run([cli, '--read', hit.ref]), /function templateToSpl/);
});

test('the manual groups chapters by product and preserves the headings used by search', () => {
  const index = JSON.parse(built('index.json'));
  const { labels, tag, dir } = JSON.parse(built('locale.json'));
  for (const file of ['index.html', 'source.html'])
    assert.ok(built(file).includes('<html lang="' + tag + '" dir="' + dir + '">'));
  const manual = index.filter(p => p.group === 'Manual');
  for (const { name, part } of JSON.parse(read('ui/docs/index.json'))) {
    const chapter = manual.find(page => page.source.endsWith('/' + name + '.md'));
    assert.ok(chapter, name);
    assert.equal(chapter.part, labels['part-' + part], name);
  }
  const anchors = JSON.parse(built('anchors.json'));
  assert.ok(anchors['manual-looplab'].includes('preset-folders'));
  assert.ok(anchors['manual-score'].includes('write-on-the-staff'));
  assert.doesNotMatch(built('pages/manual-ref-cmd-notation.html'), /&lt;!--|Generated by/);
  assert.ok(!manual.some(p => p.source.endsWith('cmd-fourth.md')));
});

test('translated generator labels keep English anchors and repository links', () => {
  const { labels } = readerLocale(root, 'ar');
  const page = { group: 'Kits', markdown: '# Demo\n\n## Exports\n\n[Declaration](repo:demo.ts#L9)' };
  const result = localize(page, {}, labels);
  assert.equal(result.sections[1].slug, 'exports');
  assert.ok(result.markdown.includes('## ' + labels.exports));
  assert.ok(result.markdown.includes('[' + labels.declaration + '](repo:demo.ts#L9)'));
  const chip = localize({ group: 'Microcode', markdown: '## Source\n\n```spl\n## Source\n```' }, {}, labels);
  assert.ok(chip.markdown.startsWith('## ' + labels['listing-source']));
  assert.ok(chip.markdown.endsWith('```spl\n## Source\n```'));
});
