// Fails when the Map, the code, the docs and the ledger no longer say the same. Copy to the app's tests and edit the part below.
//   node --test test/sync.test.js              check
//   UPDATE=1 node --test test/sync.test.js     write docs/COMMANDS.md, and keep the new shape once its change is meant
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { checkup, createEngine, drift, mentions, ratchet, sheet } from 'command-graph';

// ---- edit this part
import { parts } from '../src/map.js';
const ROOT = path.resolve(import.meta.dirname, '..');
const CODE = { dirs: ['src'], ends: ['.js', '.ts', '.jsx', '.tsx', '.html'] };
const DOCS = { dirs: ['docs'], ends: ['.md'], files: ['README.md'] };
/** What this app knows of itself: always, trace, node, goals, answers, words, engine: { derive, world }. See WRITING-TESTS.md. */
const OPTIONS = { goals: [] };
/** Code that changes something without asking the Map. Fit it to the app: its store, its storage, its requests. */
const AROUND = /\b(?:setState|dispatch|localStorage\.setItem|fetch)\(/g;
// ---- end of what to edit

const SAVED = path.join(ROOT, 'test/map.saved.json'), SHEET = 'docs/COMMANDS.md', LEDGER = 'docs/MAP.md';
const UPDATE = process.env.UPDATE === '1';
const read = file => (fs.existsSync(path.join(ROOT, file)) ? fs.readFileSync(path.join(ROOT, file), 'utf8') : '');
const texts = ({ dirs, ends, files = [] }) => Object.fromEntries([
  ...dirs.filter(d => fs.existsSync(path.join(ROOT, d))).flatMap(d => fs.readdirSync(path.join(ROOT, d), { recursive: true }).map(f => path.join(d, f)).filter(f => ends.some(e => f.endsWith(e)))),
  ...files,
].map(f => [f, read(f)]));

const engine = createEngine({ ...OPTIONS.engine, parts });
const saved = fs.existsSync(SAVED) ? JSON.parse(fs.readFileSync(SAVED, 'utf8')) : null;
const report = checkup(parts, { ...OPTIONS, ...(saved && { saved: saved.outline }) });
const rows = [...read(LEDGER).matchAll(/^\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|/gm)].map(m => m.slice(1).map(c => c.trim())).filter(r => ['map', 'view', 'out', 'todo'].includes(r[2]));
const counts = {
  todo: rows.filter(r => r[2] === 'todo').length,
  around: Object.values(texts(CODE)).reduce((n, t) => n + [...t.matchAll(AROUND)].length, 0),
};
const reference = `# Commands\n\nWritten by test/sync.test.js from the Map. Change the Map, not this file.\n\n\`\`\`text\n${sheet(engine)}\n\`\`\`\n`;
if (UPDATE) {
  fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, SHEET), reference);
  // (these two only ever go down. To let one rise, edit the file by hand and say why)
  const kept = Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, ratchet(k, n, saved?.counts[k] ?? n).kept]));
  fs.writeFileSync(SAVED, JSON.stringify({ outline: report.outline, counts: kept }, null, 2) + '\n');
}

test('the Map has no bug', () => assert.deepEqual(report.findings.filter(f => f.level === 'bug'), []));

test('the shape of the app is the one that was agreed', () => {
  if (UPDATE) return;
  assert.ok(saved, 'Nothing is saved yet: run with UPDATE=1');
  const d = drift(saved.outline, report.outline);
  assert.ok(d.same, `If this is meant, run with UPDATE=1 and say why in the commit.\n${JSON.stringify(d, null, 2)}`);
});

test('the command reference is up to date', () => assert.equal(read(SHEET), reference, 'Run with UPDATE=1'));

test('docs and code name only commands that exist', () => {
  assert.deepEqual(mentions(engine, { ...texts(DOCS), ...texts(CODE), [SHEET]: reference }).unknown, []);
});

test('the ledger is filled in, and what is not ported only gets less', () => {
  assert.ok(rows.length, `${LEDGER} has no rows`);
  const ids = new Set([...engine.registry.commands.values()].map(q => q.id));
  for (const [what, where, state, note] of rows) {
    const file = where.replaceAll('`', '').split(':')[0];
    if (state !== 'out') assert.ok(fs.existsSync(path.join(ROOT, file)), `${what}: there is no ${file}`);
    if (state === 'map') assert.ok(ids.has(note.replaceAll('`', '')), `${what}: there is no command ${note}`);
    else assert.ok(note, `${what}: say why it is "${state}"`);
  }
  if (!UPDATE) for (const [k, n] of Object.entries(counts)) { const r = ratchet(k, n, saved?.counts[k] ?? n); assert.ok(r.ok, r.say); }
});
