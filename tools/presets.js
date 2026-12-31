// The factory's presets from their scripts (docs/STELLATE88.md 54, step 6): each kind's presets are SPL,
// ui/spl/presets/KIND/*.spl, in the words of ui/spl/libraries/presets.spl (a preset written as what differs from its kind's
// default). Here each script is run (the language alone: no screen, no commands) and what it leaves in its list
// `presets` is written as data, ui/presets/KIND.json, which the screen and the engine's tools load. The loudness trims
// come from tools/levels.json (build/s88level presets --write measures them) and are put on here.
//   node tools/presets.js                  every kind, in ui/spl/presets/index.json's order: write ui/presets/*.json
//   node tools/presets.js --check          the same, written nowhere: fails unless each equals its file to the byte
//   node tools/presets.js KIND [NAME]      one kind's presets (or one preset, by name) printed as data
// With them goes ui/presets/library.json, the index of every kind and of the sounds kept elsewhere (tools/library.js), and
// the library's rules are checked (docs/PRESET-LIBRARY.md): a name, a place or a description that breaks one stops it.
// S88_PRESETS_SPL and S88_PRESETS_OUT move the scripts' folder and the files' (tests/presets.test.mjs, on a copy).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui');
const DIR = process.env.S88_PRESETS_SPL || path.join(UI, 'spl', 'presets'), OUT = process.env.S88_PRESETS_OUT || path.join(UI, 'presets');
const LIB = require('./library.js'), { named } = require('../ui/library.js');
// the kinds written to a file each, and the ones kept elsewhere, which are only listed (entry() in the library)
const KINDS = ['patches', 'kits', 'fx', 'inserts', 'chains', 'mangles', 'grooves', 'ops'], LISTED = ['programs', 'gm', 'drones', 'recipes'];
// the file as it has always been written: one preset a line
/** @param {unknown[]} list */
const text = list => JSON.stringify(list).replace(/\},\{"name"/g, '},\n{"name"');

// ---------------------------------------------------------------- SPL, headless
const ctx = vm.createContext({ window: {}, console });
vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/spl.js'), 'utf8'), ctx);
const Spl = ctx.window.S88Spl;
const host = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '',
  lib: (/** @type {string} */ n) => { const f = path.join(UI, 'spl', 'libraries', n + '.spl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; } };
/** a script run; its top-level names @param {string} src @param {string} where */
async function runSpl(src, where) {
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await Spl.run(src, host, sess);
  if (!r.ok) throw new Error(where + ':' + r.line + ': ' + r.error);
  return { vars: sess.vars, steps: r.steps };
}

// ---------------------------------------------------------------- scripts to data
/** @param {string} [only] */
async function build(only) {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), out = {};
  for (const kind of KINDS.concat(LISTED)) {
    if (only && kind !== only) continue;
    const list = []; out[kind] = list;
    for (const f of index[kind]) {
      const file = path.join(DIR, kind, f + '.spl'), where = path.relative(ROOT, file);
      const { vars } = await runSpl(fs.readFileSync(file, 'utf8'), where);
      const got = vars.get('presets'); if (!Array.isArray(got)) throw new Error(where + ': no list called presets');
      for (const p of got) { if (!p || typeof p.name !== 'string') throw new Error(where + ': a preset without a name'); list.push(JSON.parse(JSON.stringify(p))); }
    }
    const seen = new Set(); for (const p of list) { if (seen.has(p.name)) throw new Error(kind + ': ' + p.name + ' twice'); seen.add(p.name); }
  }
  if (out.patches) {
    // Some families still compose their layers in SPL. Only fold an exact
    // match to a registered voice, so a changed layer cannot disappear.
    const assert = require('node:assert/strict');
    /** @type {Record<string, {patch:{name:string},voice:object,second?:object,extra?:object[],family:string,defaults:object}>} */
    const voices = require('./model-lab-voices.json');
    const byName = new Map(Object.entries(voices).map(([id, v]) => [v.patch.name, id]));
    for (const entry of out.patches) {
      const id = byName.get(entry.name), p = entry.patch;
      if (!id || p.instrument) continue;
      const v = voices[id];
      if (!v) throw Error(entry.name);
      const layers = p.ops.filter((/** @type {{type:string}} */ o) => o.type !== 'OFF');
      assert.deepEqual(layers, [v.voice, v.second, ...(v.extra || [])].filter(Boolean), entry.name);
      if (p.algo !== 11) throw Error(entry.name);
      delete p.ops;
      delete p.algo;
      p.instrument = { family: v.family, id, controls: v.defaults };
    }
    if (out.patches[0].name !== 'Init') throw new Error('patches: Init goes first');
    // a route's amount is -100..100, and names its destination
    for (const p of out.patches) for (const m of p.patch.mod) { if (Math.abs(m.amt) > 100) throw new Error(p.name + ': a route amount of ' + m.amt); if (typeof m.dst !== 'string') throw new Error(p.name + ': a route with a numeric dst'); }
  }
  // MXA-88: each preset's loudness trim (tools/levels.json)
  const ML = require('./mix_levels.js');
  if (out.patches) ML.applyPresetLevels('patches', out.patches);
  if (out.kits) ML.applyPresetLevels('kits', out.kits);
  if (out.inserts) ML.applyPresetLevels('inserts', out.inserts); // (spec 74: the library inserts' trims)
  return out;
}

(async () => {
  const argv = process.argv.slice(2), rest = argv.filter(a => !a.startsWith('--'));
  const t0 = Date.now();
  if (rest[0]) {
    if (!KINDS.concat(LISTED).includes(rest[0])) throw new Error('no kind ' + rest[0] + ' (' + KINDS.concat(LISTED).join(', ') + ')');
    const list = (await build(rest[0]))[rest[0]], one = rest[1] ? named(list, rest[1]) : null;
    if (rest[1] && !one) throw new Error('no ' + rest[0] + ' preset ' + rest[1]);
    process.stdout.write(JSON.stringify(one || list, null, 1) + '\n'); process.exit(0);
  }
  const out = await build(), bad = [];
  const tree = (await runSpl(fs.readFileSync(path.join(DIR, 'tree.spl'), 'utf8'), 'ui/spl/presets/tree.spl')).vars, word = n => JSON.parse(JSON.stringify(tree.get(n)));
  const lib = LIB.build(out, { tree: word('tree'), phrases: word('phrases'), makers: word('makers') }, KINDS), faults = LIB.check(out, lib);
  if (faults.length) throw new Error('the library\'s rules (docs/PRESET-LIBRARY.md):\n  ' + faults.join('\n  '));
  for (const kind of KINDS.concat('library')) {
    const t = kind === 'library' ? LIB.text(lib) : text(out[kind]), f = path.join(OUT, kind + '.json'), had = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (t === had) continue;
    if (argv.includes('--check')) {
      const a = t.split('\n'), b = had.split('\n'), i = a.findIndex((l, k) => l !== b[k]);
      bad.push('ui/presets/' + kind + '.json is not what its scripts make: line ' + (i + 1) + '\n  scripts: ' + String(a[i]).slice(0, 120) + '\n  file:    ' + String(b[i]).slice(0, 120));
    } else { fs.writeFileSync(f, t); bad.push('wrote ui/presets/' + kind + '.json'); }
  }
  if (!argv.includes('--check')) (await import('./drawers.mjs')).drawers(true); // (what the page reads of them)
  const n = KINDS.reduce((s, k) => s + out[k].length, 0);
  if (argv.includes('--check')) {
    if (bad.length) { process.stderr.write(bad.join('\n') + '\n'); process.exit(1); }
    process.stderr.write(n + ' presets from their scripts equal ui/presets (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
  }
  process.stderr.write((bad.length ? bad.join('\n') + '\n' : 'ui/presets is as the scripts make it\n') + n + ' presets (' + (Date.now() - t0) + ' ms)\n'); process.exit(0);
})().catch(e => { process.stderr.write(String(e && e.message || e) + '\n'); process.exit(2); });
