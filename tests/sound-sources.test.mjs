// Verifies docs/SOUND-SOURCES.md is current, linked in docs/handbook/contents.md,
// covers every shipped sound, cites open-source tools, and contains no private paths or names.
//   node --test tests/sound-sources.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildSoundSources, checkSoundSources } from '../tools/sound-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** @param {string} rel */
const read = rel => readFileSync(path.join(ROOT, rel), 'utf8');

/** @param {string} dir @returns {string[]} */
function walkSpl(dir) {
  /** @type {string[]} */
  const out = [];
  for (const ent of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${ent.name}`;
    if (ent.isDirectory()) out.push(...walkSpl(rel));
    else if (ent.isFile() && ent.name.endsWith('.spl')) out.push(rel);
  }
  return out;
}

test('docs/SOUND-SOURCES.md is current and --check passes', () => {
  const res = checkSoundSources();
  assert.deepEqual(res.errors, []);
  assert.equal(res.ok, true);
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/sound-sources.mjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /sound-sources: ok/);
});

test('docs/handbook/contents.md links to SOUND-SOURCES.md and existing anchors stay valid', () => {
  const contents = read('docs/handbook/contents.md');
  assert.ok(contents.includes('(../SOUND-SOURCES.md)'), 'docs/handbook/contents.md must link to ../SOUND-SOURCES.md');
  const page = read('docs/SOUND-SOURCES.md');
  assert.ok(page.includes('\n## Plucked strings\n'), 'keeps #plucked-strings anchor');
  assert.ok(page.includes('\n## Source register\n'), 'keeps #source-register anchor');
  // Open list must be the final top-level section.
  const headings = [...page.matchAll(/^## (.+)$/gm)].map(m => m[1]);
  assert.equal(headings.at(-1), 'Open list');
});

test('every shipped sound has a row with a valid method label', () => {
  const page = read('docs/SOUND-SOURCES.md');
  const { rows } = buildSoundSources();
  const validMethods = new Set([
    'physics',
    'physics fitted to recordings',
    'network for performance',
    'network openly',
    'samples',
  ]);
  for (const r of rows) {
    assert.ok(validMethods.has(r.method), `invalid method for ${r.id}: ${r.method}`);
    assert.ok(page.includes(`| ${r.label} | ${r.method} |`), `missing row in page for ${r.id} (${r.label})`);
  }

  // 1. Every GM program (0..127) and GM Drum Kit (128).
  const loadCjs = createRequire(import.meta.url);
  /** @param {unknown} v @returns {v is { entries: { prog: number; name: string }[]; DRUMS: { prog: number; name: string } }} */
  const isGmTable = v => typeof v === 'object' && v !== null
    && 'entries' in v && Array.isArray(v.entries)
    && 'DRUMS' in v && typeof v.DRUMS === 'object' && v.DRUMS !== null;
  const gm = loadCjs('../ui/os/doc/gm-table.js');
  assert.ok(isGmTable(gm));
  for (const e of [...gm.entries, gm.DRUMS]) {
    assert.ok(page.includes(`GM ${e.prog}`), `missing GM ${e.prog} (${e.name})`);
  }

  // 2. Every GM drum kit note (35..81).
  for (let note = 35; note <= 81; note++) {
    assert.ok(page.includes(`(GM kit ${note})`), `missing GM kit note ${note}`);
  }

  // 3. Every modeled instrument in kits/instrument-kit/instruments.json and every ui/spl/instruments/**/*.spl.
  /** @type {string[]} */
  const kitIds = JSON.parse(read('kits/instrument-kit/instruments.json'));
  for (const id of kitIds) {
    assert.ok(page.includes(`\`${id}\``), `missing kit instrument ${id}`);
  }
  for (const file of walkSpl('ui/spl/instruments')) {
    const slug = path.basename(file, '.spl');
    assert.ok(page.includes(`\`${slug}\``), `missing SPL instrument ${file}`);
  }

  // 4. Every audio/network card in ui/cards/*.bin with its required method.
  const cards = readdirSync(path.join(ROOT, 'ui/cards')).filter(f => f.endsWith('.bin')).sort();
  for (const file of cards) {
    const expected = file === 'gm.bin' || file === 'archive.bin'
      ? 'samples'
      : file === 'neural9-morph.bin'
        ? 'network openly'
        : 'network for performance';
    assert.ok(
      page.includes(`(\`${file}\`) | ${expected} |`),
      `missing or misclassified card ${file} (expected ${expected})`
    );
  }

  // 5. Sample ROM, Wavetable ROM, every ROM fit (fitted_models.json), and every shipped recording.
  assert.ok(page.includes('(`samples.wav`) | samples |'));
  assert.ok(page.includes('(`tables.wav`) | samples |'));
  /** @type {{ models: { id: number }[] }} */
  const fitted = JSON.parse(read('tools/model_lab/fitted_models.json'));
  for (const m of fitted.models) {
    assert.ok(page.includes(`(ROM fit ${m.id})`), `missing ROM fit ${m.id}`);
  }
  /** @type {{ window: { S88Recordings?: { list?: { file: string }[] } } }} */
  const recCtx = { window: {} };
  vm.runInNewContext(read('ui/os/doc/recordings.js'), recCtx, { filename: 'ui/os/doc/recordings.js' });
  for (const rec of recCtx.window.S88Recordings?.list ?? []) {
    assert.ok(page.includes(`(\`${rec.file}\`) | samples |`), `missing recording ${rec.file}`);
  }
});

test('open list contains every non-clean shipped sound and open-source tools are cited', () => {
  const page = read('docs/SOUND-SOURCES.md');
  const { openItems, notRecorded } = buildSoundSources();
  const openSection = page.split('\n## Open list\n')[1] ?? '';
  assert.ok(openSection.length > 0, 'missing Open list section');
  for (const item of openItems) {
    assert.ok(openSection.includes(`| ${item.label} |`), `Open list missing ${item.id} (${item.label})`);
  }
  assert.ok(notRecorded.length > 0, 'expected unrecorded fields to be reported');
  assert.ok(page.includes('not recorded'), 'expected "not recorded" markers for missing register facts');

  // Every non-recording open-source tool in credits.json is pointed to.
  /** @type {{ entries: { name: string; home: string; recording?: boolean }[] }} */
  const credits = JSON.parse(read('credits.json'));
  const toolsSection = (page.split('\n## Open-source tools and libraries\n')[1] ?? '').split('\n## ')[0] ?? '';
  for (const entry of credits.entries.filter(e => !e.recording)) {
    assert.ok(toolsSection.includes(entry.home), `missing tool link ${entry.name} (${entry.home})`);
  }
});

test('docs/SOUND-SOURCES.md contains no private paths or personal names', () => {
  const page = read('docs/SOUND-SOURCES.md');
  for (const forbidden of [
    /\/Users\//,
    /\/home\//,
    /~\//,
    /\/Library\//,
    /stellate-ref/i,
    /STELLATE_REF/,
    /\bPaul Ford\b/i,
  ]) {
    assert.doesNotMatch(page, forbidden, `forbidden pattern ${forbidden} found in docs/SOUND-SOURCES.md`);
  }
});
