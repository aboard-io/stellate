// Verifies every drawn synth in S88SynthbookPages.PAGES (all 37) has >= 6
// distinct playable presets returned by S88RackPresets.list(of), and every
// new SPL preset file under ui/spl/racks/ runs cleanly via S88Racks.run().
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('../', import.meta.url);
/** @param {string} f */
const readText = f => fs.readFileSync(new URL(f, root), 'utf8');

/** @typedef {{ id: string; rackPath: string; kit?: boolean }} SynthbookPage */
/** @typedef {{ id: string; name?: string }} RackPresetEntry */
/** @typedef {{ id: string; cabinet?: string; title?: string; about?: string; design?: string }} RackManifestEntry */
/** @typedef {{ PAGES: SynthbookPage[] }} SynthbookPagesApi */
/** @typedef {{ ready(): Promise<void>; keyOf(id: string): string; list(key: string): RackPresetEntry[] }} RackPresetsApi */
/** @typedef {{ run(src: string, opts: { lib: (name: string) => Promise<string | null> }): Promise<{ ok: boolean; built: unknown[]; error?: string }> }} RacksApi */
/** @typedef {{ ready: Promise<void> }} HeadlessHandle */

/** @type {HeadlessHandle} */
const H = Object(createRequire(import.meta.url)('./headless.js')).boot();
await H.ready;

/** @param {string} key @returns {unknown} */
const winGet = key => Reflect.get(globalThis.window, key);

// Load UI-only synthbook scripts if headless didn't load them.
if (!winGet('S88SynthbookPages')) {
  const req = createRequire(import.meta.url);
  for (const f of ['ui/synthbook-monos.js', 'ui/synthbook-drums.js', 'ui/synthbook-pages.js']) req('../' + f);
}
/** @type {SynthbookPagesApi} */
const S88SynthbookPages = Object(winGet('S88SynthbookPages'));
/** @type {RackPresetsApi} */
const S88RackPresets = Object(winGet('S88RackPresets'));
/** @type {RacksApi} */
const S88Racks = Object(winGet('S88Racks'));

const Pages = S88SynthbookPages.PAGES;
assert.equal(Pages.length, 37, `expected 37 drawn synths, got ${Pages.length}`);

// Ensure S88RackPresets has read ui/spl/racks.json and kits.
await S88RackPresets.ready();
/** @type {{ racks: RackManifestEntry[] }} */
const racksManifest = JSON.parse(readText('ui/spl/racks.json'));
const racksJson = racksManifest.racks;

// Map each drawn synth page to its S88RackPresets `of` key.
/** @param {SynthbookPage} p */
const ofKey = p => {
  if (p.kit) return p.id === 'tr808' ? 'boom' : p.id;
  const rid = p.rackPath.replace(/^spl\/racks\//, '').replace(/\.spl$/, '');
  return S88RackPresets.keyOf(rid);
};

for (const p of Pages) {
  const key = ofKey(p);
  assert.ok(key, `${p.id}: missing preset list key for ${p.rackPath}`);
  const list = S88RackPresets.list(key);
  assert.ok(list.length >= 6, `${p.id} (${key}): expected >= 6 presets, got ${list.length}`);
  assert.equal(new Set(list.map(x => x.id)).size, list.length, `${p.id}: duplicate preset ids`);
  assert.equal(new Set(list.map(x => x.name)).size, list.length, `${p.id}: duplicate preset names`);
}
console.log(`ok   all ${Pages.length} drawn synths have >= 6 distinct presets via S88RackPresets.list(of)`);

// Execute all 85 new preset SPL files for the 17 expanded drawn synths.
const EXPANDED = [
  'sb-theremin', 'sb-ondes', 'sb-tonewheel', 'sb-radiophonic', 'sb-system55',
  'west-distributor', 'sb-vcs3', 'model-d', 'sb-ensemble', 'sb-juno60',
  'sb-ppg', 'sb-dx7', 'sb-cz101', 'sb-vector', 'sb-additive', 'sb-mellotron', 'sb-sampler',
];
/** @param {string} name */
const lib = async name => {
  for (const dir of ['ui/spl/libraries/', 'ui/spl/libraries/modular/']) {
    const u = new URL(dir + name + '.spl', root);
    if (fs.existsSync(u)) return fs.readFileSync(u, 'utf8');
  }
  return null;
};
let ran = 0;
for (const cab of EXPANDED) {
  const entries = racksJson.filter(r => r.cabinet === cab);
  assert.ok(entries.length >= 6, `${cab}: expected >= 6 racks in ui/spl/racks.json, got ${entries.length}`);
  for (const e of entries) {
    assert.ok(e.title && e.about && e.design, `${e.id}: missing metadata in racks.json`);
    if (e.id === cab) continue; // base rack tested by synthbook.test.mjs
    const src = readText(`ui/spl/racks/${e.id}.spl`);
    const res = await S88Racks.run(src, { lib });
    assert.ok(res.ok && res.built.length >= 1, `${e.id}: failed to run (${res.error || 'no voice built'})`);
    ran++;
  }
}
console.log(`ok   all ${ran} new drawn-synth SPL presets compiled and built voices cleanly`);
process.exit(0);
