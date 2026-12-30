// npm run docs:generate [-- --all] or npm run docs:check
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';

const check = process.argv.includes('--check');
const all = process.argv.includes('--all');
const manifest = 'docs/handbook/generated.json';
const outputs = {};
function run(tool, files, ...args) {
  const script = 'tools/' + tool + '.mjs';
  outputs[script] = files;
  if (check) args.push('--check');
  console.log('node', script, ...args);
  const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(script + ' failed while preparing ' + files.join(', ') + '.');
    process.exit(1);
  }
}

// The outlines take much longer to trace than to read. Check both sides of
// the bake, including the geometry used by tests/table/drawn.mjs.
function digest(paths) {
  const hash = createHash('sha256');
  for (const path of [...new Set(globSync(paths))].sort()) {
    hash.update(path + '\0').update(readFileSync(path));
  }
  return hash.digest('hex');
}
const art = 'tools/model-lab-art.mjs';
const drawings = ['ui/art/instruments/*.svg'];
if (!check || all) run('model-lab-art', drawings);
else outputs[art] = drawings;
const inputHash = digest([
  art, 'tools/model-lab-parts.mjs', 'tools/model-lab-voices.json', 'tools/instrument.mjs',
  'tools/instruments/*.mjs', 'tools/synthbook/shapes.mjs', 'tests/table/drawn.mjs',
  'instruments/**/*.{mjs,json,spl}', 'parts/**/*.{mjs,js,spl}', 'ui/table/*.js',
  'ui/table/things/*/look.js', 'ui/table/things/piano/case.bin', 'ui/room/*.js',
  'ui/os/core/tabletop.js', 'ui/kit/{display,lettering}.js', 'ui/tape-*.js', 'ui/{library,model}.js',
]);
const outputHash = digest(drawings);
if (check) {
  for (const path of [manifest, 'tools/manual/data/results.json']) {
    if (!existsSync(path)) {
      console.error(path + ' is missing. Run npm run docs:generate.');
      process.exit(1);
    }
  }
  const old = JSON.parse(readFileSync(manifest, 'utf8'));
  if (old.inputHash !== inputHash || old.outputHash !== outputHash) {
    console.error('Instrument ' + (old.inputHash !== inputHash ? 'geometry or drawing code' : 'SVGs') +
      ' changed. Run npm run docs:generate to redraw the panels and refresh ' + manifest + '.');
    process.exit(1);
  }
}
run('spl_catalog', ['ui/library-index.json'], '--docs');
run('spl_schema', ['kits/spl-kit/spec.json', 'docs/llm/SPL-LLM-GUIDE.md']);
run('spl_commands', ['ui/spl/commands.json']);
run('handbook/assets', ['kits/effect-kit/faces.json', 'docs/INSTRUMENT-COVERAGE.md', 'docs/SCORE-CREDITS.md']);
run('sound-sources', ['docs/SOUND-SOURCES.md']);
run('manual/format', ['ui/docs/song-format.md']);
run('manual/ref', ['ui/docs/ref/*.md', 'tools/manual/data/results.json'], ...(all ? ['--all'] : []));
run('docs_index', ['ui/docs/ref/index-*.md', 'ui/docs/index.json', 'ui/docs/search.json', 'ui/docs/libraries.json']);
if (check) outputs['tools/handbook/build.mjs'] = ['build/handbook/'];
else run('handbook/build', ['build/handbook/']);
const text = JSON.stringify({ generator: 'tools/handbook/generate.mjs', outputs, inputHash, outputHash }, null, 2) + '\n';
if (check) {
  if (!existsSync(manifest) || readFileSync(manifest, 'utf8') !== text) {
    console.error(manifest + ' is missing or stale. Run npm run docs:generate.');
    process.exit(1);
  }
  console.log('The checked-in documentation is current.');
} else writeFileSync(manifest, text);
