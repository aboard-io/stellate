// Exhaustive Node tests for S88Instruments (ui/instrument-tree.js), track.instrument (ui/os/app/track-instrument.js),
// l10n strings, brand-free metadata, search accuracy & speed, track identification after control edits, and build/PICTURES.tsv.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UI = path.join(ROOT, 'ui');

// ======================================================================= 1. LAZY LOAD & MINIMAL FETCH TEST (isolated VM)
{
  /** @type {string[]} */
  const fetched = [];
  /** @type {{ fetch: (rel: string) => Promise<{ ok: boolean, status: number, json: () => Promise<unknown>, text: () => Promise<string> }>, S88L10n: { t: (k: string) => string }, S88InstrumentPhotos: string[], S88Instruments?: TestS88InstrumentsApi, window?: unknown, globalThis?: unknown }} */
  const sandbox = {
    fetch: async rel => {
      fetched.push(String(rel));
      const p = path.join(UI, String(rel));
      const text = fs.readFileSync(p, 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
    },
    S88L10n: { t: k => k },
    S88InstrumentPhotos: ['upright-piano'],
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(UI, 'instrument-tree.js'), 'utf8'), sandbox, { filename: 'ui/instrument-tree.js' });

  const lazyInst = sandbox.S88Instruments;
  assert.ok(lazyInst, 'S88Instruments exported onto sandbox');
  assert.equal(fetched.length, 0, 'loading instrument-tree.js must fetch nothing at start');
  assert.equal(lazyInst.all().length, 0, 'all() is empty before ready()');
  assert.equal(lazyInst.families().length, 0, 'families() is empty before ready()');

  await lazyInst.ready();
  assert.equal(lazyInst.get('upright-piano')?.picture, 'kit/shelf/inst-upright-piano.webp');
  assert.equal(lazyInst.get('electric-grand')?.picture, null);
  assert.deepEqual(
    fetched.slice().sort(),
    ['presets/library.json', 'samples.json', 'spl/racks.json'],
    'ready() must fetch ONLY library.json, racks.json, and samples.json (never patches.json or kits.json)'
  );
  assert.ok(!fetched.some(f => f.includes('patches.json') || f.includes('kits.json')), 'must never fetch patches.json or kits.json in ready()');
  console.log('PASS 1: lazy startup and minimal ready() reads');
}

// ======================================================================= 2. BOOT HEADLESS APP & READY CATALOG
/** @param {unknown} w @returns {w is TestWindowExtras} */
function hasBooted(w) {
  return !!w && typeof w === 'object' && 'S88Instruments' in w && 'S88C' in w && 'S88' in w;
}
const { boot } = require('./headless.js');
const H = await boot().ready;
/** @type {unknown} */
const rawWin = globalThis;
if (!hasBooted(rawWin)) throw new Error('headless window globals booted');
const W = rawWin;
const C = W.S88C;
const M = W.S88;
const O = W.S88Ops;
const Inst = W.S88Instruments;

await Inst.ready();
const families = Inst.families();
const allEntries = Inst.all();

// ======================================================================= 3. TAXONOMY, PICTURES & BRAND-FREE CHECKS
/** @type {readonly [string, string][]} */
const EXPECTED_FAMILIES = [
  ['keyboards', 'Keyboards'],
  ['guitars', 'Guitars and plucked strings'],
  ['basses', 'Basses'],
  ['strings', 'Bowed strings'],
  ['woodwinds', 'Woodwinds'],
  ['brass', 'Brass'],
  ['organs', 'Free reeds and organs'],
  ['mallets', 'Mallets and bells'],
  ['drums', 'Drums and percussion'],
  ['voices', 'Voices'],
  ['synths', 'Synthesizers'],
  ['textures', 'Textures and sound effects'],
  ['samples', 'Samples'],
];

assert.equal(families.length, 13, 'must have exactly 13 families');
for (let i = 0; i < EXPECTED_FAMILIES.length; i++) {
  const pair = EXPECTED_FAMILIES[i];
  const fam = families[i];
  assert.ok(pair && fam, `family ${i} exists`);
  const [expId, expName] = pair;
  assert.equal(fam.id, expId, `family ${i} id`);
  assert.equal(fam.name, expName, `family ${i} localized name`);
  assert.ok(fam.color && /^#[0-9a-f]{6}$/i.test(fam.color), `family ${expId} hex color`);
  assert.ok(fam.kinds.length >= 3 && fam.kinds.length <= 9, `family ${expId} must have 3..9 kinds, got ${fam.kinds.length}`);
  if (fam.picture !== null) {
    assert.ok(fs.existsSync(path.join(UI, fam.picture)), `family ${expId} picture must exist: ${fam.picture}`);
  }
  for (const k of fam.kinds) {
    assert.ok(k.entries.length >= 2, `kind ${expId}/${k.id} should have >= 2 entries, got ${k.entries.length}`);
  }
}

for (const e of allEntries) {
  assert.equal(Inst.get(e.id)?.id, e.id, `get(${e.id})`);
  assert.ok(e.sounds.length > 0, `entry ${e.id} must have >= 1 sound`);
  if (e.picture !== null) {
    assert.ok(e.picture.startsWith('kit/shelf/') && e.picture.endsWith('.webp'), `entry ${e.id} picture must be kit/shelf/*.webp: ${e.picture}`);
    assert.ok(fs.existsSync(path.join(UI, e.picture)), `entry ${e.id} picture missing on disk: ${e.picture}`);
  }
}

// Match the compact forms used in paths and patch addresses as well as panel lettering.
// Underscores separate words in engine constants and kit IDs.
const BRAND_RE = /(?<![a-z0-9])(rhodes|wurli(?:tzer)?|wurly|clavinet|pianet|hohner|hammond|leslie|farfisa|mellotron|chamberlin|moog|minimoog|memorymoog|buchla|serge|ems|vcs[- _]?3|roland|juno(?:[- _]?(?:6|60|106))?|jupiter(?:[- _]?8)?|tb[- _]?303|tr[- _]?(?:606|707|727|808|909)|808|909|303|linn(?:drum)?|oberheim|prophet(?:[- _]?(?:5|10|vs))?|sequential|yamaha|dx[- _]?7|cs[- _]?80|casio|cz[- _]?101|korg|ppg|fairlight|synclavier|kawai|fender|gibson|stratocaster|telecaster|rickenbacker|dobro|steinway|b[oö]sendorfer|zildjian|sabian|ludwig|nintendo|gameboy|commodore|atari|sega|solina|eminent|arp[- _]?2600|(?:s88)?model[- _]?d(?:dsp)?|system[- _]?55|matrix[- _]?12|k[-_]?5|akai|mpc(?:60|2000)?|simmons|sds-v|cr-?78|sh-?101|ms-?20|behringer|\x61rturia|novation|waldorf|elektron|ensoniq|kurzweil|octatrack|ableton(?:2)?|garageband|bitwig|cubase|reaper|logic pro|pro tools|fl studio|studio one|audacity|reason studios|kontakt|serum|native instruments|izotope|fabfilter|omnisphere|sylenth1|melodyne|auto[- _]?tune|daleks?|doctor who|tardis|star wars|star trek|r2-?d2|darth(?: vader)?|droid|futurama|mtv|s88livedevices|s88move(?:donor)?|export-(?:live|move)-about|synthi|s950|sp-?1200|emulator ii|polysix|subharmonicon|jp-?8000|vp-?330|cakewalk|bandlab|steinberg|dexed|massive x|big muff|cry baby|mu-tron|dectalk|galactus|lightsaber|protools|pro[- ]?one|sdd-?320|tx81z|lexicon 224|rmx16|cp-?70|ym(?:2151|2414|2612|3812)|dx-?(?:5|9|11|21|27|100)|tx-?(?:7|802|816)|opz|fm8|halion|traktor|maschine|volca|jx-?8p|minilogue|minibrute|microbrute|brownface|aum)(?![a-z0-9])/i;

// Source IDs, book titles, authors and licenses must match the originals. These files
// credit recordings and score editions, or reproduce original license text.
const credits = new Set([
  'ui/CREDITS.txt', 'ui/licenses.txt', 'ui/docs/credits.md', 'ui/notebook/SOURCES.md',
  'ui/docs/sources/index.md', 'ui/docs/sources/concert-grand.md', 'ui/docs/sources/dulcimer.md',
  'ui/docs/sources/electric-grand.md', 'ui/docs/sources/fretless-bass.md', 'ui/docs/sources/guitar-harmonics.md',
  'ui/docs/sources/harmonica.md', 'ui/docs/sources/koto.md', 'ui/docs/sources/muted-guitar.md',
  'ui/docs/sources/popped-bass.md', 'ui/docs/sources/sitar.md', 'ui/docs/sources/slap-bass.md',
  'ui/docs/sources/tine-piano.md',
  'ui/os/export/README.md', // inventory of the original donor files
]);
/** @param {string} file @param {string} text */
function branding(file, text) {
  // Names in citations, a Jamaican studio, players and tunes. In the export
  // code only the actual MIME type and the original donor paths are reserved.
  if (file === 'tests/als-export.test.mjs') text = text.replace('<Ableton ', ''); // literal XML root
  if (file.startsWith('plugins/')) text = text.replace(/\bSteinberg(?=::|;)/g, ''); // VST SDK namespace
  if (file === 'kits/composition-kit/SKILL.md') text = text.replaceAll('https://tuning.ableton.com/arabic-maqam/', '');
  if (file === 'kits/composition-kit/maqam.mjs') text = text.replace("Sami Abu Shumays' Ableton Bayati", '');
  // Old NET identifiers are read only to translate them to generic labels.
  if (file === 'src/stellate88/Kinds.cpp') text = text.replace('strcmp(label, "DOBRO")', '').replace('strcmp(label, "CLAVINET")', '');
  if (file === 'ui/kit/fx-labs.js') text = text.replace('return k-5;', ''); // subtract the first EQ index
  if (file === 'tests/spl.test.mjs') text = text.replace(/\bK5\b/g, ''); // knob in a 16-knob effect
  if (file === 'tests/scores-sets.test.mjs') text = text.replace('Beethoven, Ludwig van', '');
  if (file === 'tests/scores-clean.test.mjs') text = text.replace('Chorale from Jupiter', '');
  if (file === 'tests/alike.test.mjs') text = text.replace('Native instruments own their decay', '');
  if (file.startsWith('tools/als/')) text = text.replace(/\.\.\/ableton\/donor/g, '');
  const cleaned = (file === 'ui/spl/next.json' ? text.replace(/"(?:303|808|909)(?="| ,)/g, '') : text)
    .replace(/\b(?:Steinberg Media Technologies GmbH|Floyd and Steinberg|the cakewalk|Ludwig van Beethoven|Roland Goretzki|Roland Hayes|Serge Gainsbourg|Leslie Cheung|Lou Rhodes|808 State|The Reaper's Song|Star Wars \(Main Title\), John Williams|Treasure Isle and Studio One|Simmons SDS-V|L\. Gibson)\b/gi, '')
    .replace(/application\/vnd\.bitwig\.dawproject|tools\/ableton\/donor\/(?:Generic\.als|Ableton2\.als|Answers2?\.als|README\.md)|Ableton2\.als/g, '')
    // Sequential describes order here. K5 is also knob five and the BPM register.
    .replace(/\bsequential(?= —| (?:voltage|controller|switch|recording|play|bundled|order|consistency|reads)|\n# switch|[.,;]| [=?]|\))/gi, '')
    .replace(/P_K5|K4 SR, K5 BPM|"K5","K6"|k4, k5, k6|(['"])K4\1,?\s*\1K5\1|let k5 = (?:choice|xypad)\(\\?"k5\\?"|k5\.(?:x|y|value)\b/g, '')
    .replace(/_Ludwig_van\/|A studio One of the small instruments|piece-info\.cgi\?id=909|Mutopia-2017\/11\/06-909|"303": "257-rolling-wave"/g, '')
    .replace(/\bsegA\b|\bems\[|\bgibson(?=":)/g, '')
    // Tape seeds, drawing coordinates, numeric parameters and embedded audio.
    .replace(/"101",\s*"303",\s*"808",\s*"1234"/g, '')
    .replace(/(?<![a-z0-9_'"`\s-])-?(?:303|808|909)(?=[.,;\])}\s]|$)/gi, '')
    .replace(/(?<=[,([{:=.\d]\s{1,12})-?(?:303|808|909)(?=[.,;\])}\s]|$)/g, '')
    .replace(/C 808 160,| 303 91\)|\.seed: was 1, now 303/g, '')
    .replace(/[a-z0-9+/=]{90,}/gi, ' ');
  const m = BRAND_RE.exec(cleaned);
  if (m) assert.fail(file + ': ' + cleaned.slice(Math.max(0, m.index - 35), m.index + 45));
}
for (const root of ['ui', 'apps', 'kits', 'site', 'src/stellate88', 'src/vse88', 'tools', 'tests', 'plugins', 'targets', 'cmake']) {
  for (const name of fs.readdirSync(path.join(ROOT, root), { recursive: true })) {
    const file = root + '/' + name;
    // Preserve the original project donors and their source paths.
    if (/^tools\/ableton(?:\/donor(?:\/(?:Generic\.als|Ableton2\.als|Answers2?\.als|README\.md))?)?$/.test(file)) continue;
    assert.ok(!BRAND_RE.test(file) && !/^ui\/os\/export\/(?:live-devices|move(?:-donor)?)\.js$/.test(file), file);
    // Development-only sources include recording paths, fitting notes and input catalogs.
    // Read the shipping controller and export tools as well as the UI.
    if (root === 'tools' && !/^tools\/(?:portable|als)\//.test(file)) continue;
    // These three tests themselves contain the forbidden-name patterns.
    if (['tests/instrument-tree.test.mjs', 'tests/room/hud.test.mjs', 'tests/stoats-book.test.mjs'].includes(file)) continue;
    // Bundled third-party libraries are distributed with their original notices.
    if (credits.has(file) || /^(?:ui\/(?:vendor|lib\/(?:excalibur|rapier))\/)/.test(file)) continue;
    if (!/\.(?:[cm]?js|ts|css|html|md|txt|json|spl|ftl|cpp|h|inc|svg|cmake|swift|mm|hpp|cc|c|sh)$/.test(file)) continue;
    branding(file, fs.readFileSync(path.join(ROOT, file), 'utf8'));
  }
}

const ftlText = fs.readFileSync(path.join(UI, 'locales/en/instrument-tree.ftl'), 'utf8');
assert.ok(!BRAND_RE.test(ftlText), `brand name found in instrument-tree.ftl: ${ftlText.match(BRAND_RE)?.[0]}`);
for (const e of allEntries) {
  const fields = [e.id, e.name, e.about, e.from || '', ...e.words].join(' | ');
  const m = fields.match(BRAND_RE);
  assert.ok(!m, `brand name "${m?.[0]}" found in entry ${e.id}: ${fields}`);
}
console.log(`PASS 2: taxonomy (${families.length} families, ${allEntries.length} entries), pictures, and brand-free audit`);

// ======================================================================= 4. COMPLETE 1-TO-1 SOURCE COVERAGE
/** @type {{ items: Array<{ id: string, kind: string, name: string, ref?: string | number }> }} */
const libJson = JSON.parse(fs.readFileSync(path.join(UI, 'presets/library.json'), 'utf8'));
/** @type {Array<{ name: string, patch?: { algo?: number, instrument?: { id?: string } } }>} */
const patchesJson = JSON.parse(fs.readFileSync(path.join(UI, 'presets/patches.json'), 'utf8'));
/** @type {Array<{ name: string }>} */
const kitsJson = JSON.parse(fs.readFileSync(path.join(UI, 'presets/kits.json'), 'utf8'));
/** @type {{ racks: Array<{ id: string }> }} */
const racksJson = JSON.parse(fs.readFileSync(path.join(UI, 'spl/racks.json'), 'utf8'));
/** @type {Array<unknown>} */
const tablesJson = JSON.parse(fs.readFileSync(path.join(UI, 'tables.json'), 'utf8'));
/** @type {Array<{ group?: string, name?: string }>} */
const samplesJson = JSON.parse(fs.readFileSync(path.join(UI, 'samples.json'), 'utf8'));

/** @type {Map<string, number>} */
const forCounts = new Map();
for (const e of allEntries) {
  for (const s of e.sounds) {
    forCounts.set(s.for, (forCounts.get(s.for) || 0) + 1);
  }
}
const dups = [...forCounts.entries()].filter(([, n]) => n !== 1);
assert.deepEqual(dups, [], `duplicate sound refs across entries: ${JSON.stringify(dups)}`);

/** @type {string[]} */
const missing = [];
/** @param {string} source @param {string} ref */
const checkRef = (source, ref) => {
  if (forCounts.get(ref) !== 1) missing.push(`${source}:${ref}`);
};

const libPatches = libJson.items.filter(x => x.kind === 'patches');
assert.equal(libPatches.length, patchesJson.length, 'library.json patches count matches patches.json');
for (const p of libPatches) checkRef('patches', p.id);
const instKitCount = patchesJson.filter(p => p.patch?.instrument?.id).length;
assert.equal(instKitCount, 170, 'All InstrumentKit patches accounted for');

const libKits = libJson.items.filter(x => x.kind === 'kits');
assert.equal(libKits.length, kitsJson.length, 'library.json kits count matches kits.json');
for (const k of libKits) checkRef('kits', k.id);
for (const dmId of Object.keys(W.S88DrumMachines.defs)) {
  assert.ok(Inst.get(dmId + '-machine'), `drum machine ${dmId} has entry`);
}

for (const r of racksJson.racks) checkRef('racks', 'racks:' + r.id);

const libWaves = libJson.items.filter(x => x.kind === 'waves');
assert.equal(libWaves.length, tablesJson.length, 'library.json waves count matches tables.json');
for (const w of libWaves) checkRef('waves', w.id);

const libGm = libJson.items.filter(x => x.kind === 'gm');
assert.equal(libGm.length, 128, '128 GM programs');
for (const g of libGm) checkRef('gm', g.id);
checkRef('gm', 'gm:drums');

const libDrones = libJson.items.filter(x => x.kind === 'drones');
for (const d of libDrones) checkRef('drones', d.id);
for (const d of W.S88DroneVoices.PRESETS) {
  const libMatch = libDrones.find(x => x.ref === d.id);
  checkRef('drones-core', libMatch ? libMatch.id : 'drones:' + d.id);
}

const libPrograms = libJson.items.filter(x => x.kind === 'programs');
assert.deepEqual(libPrograms, [], 'NEURON authoring is retired');
assert.match(fs.readFileSync(path.join(UI, 'spl/presets/programs/programs.spl'), 'utf8'), /let presets = \[\]/);
assert.equal(allEntries.length, 282);
const declared = fs.readdirSync(path.join(UI, 'spl/instruments/families')).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4)).sort();
assert.deepEqual(declared, ['analog', 'cubic', 'drums', 'fm', 'rack', 'sampler', 'voice']);
for (const id of declared) checkRef('families', 'family:' + id);
assert.deepEqual([...forCounts.keys()].filter(k => k.startsWith('programs:')), []);

const skSrc = fs.readFileSync(path.join(UI, 'sound-kinds.js'), 'utf8');
/** @type {{ S88L10n: { t: (k: string) => string }, S88SoundKinds?: { VOICES?: readonly { id: string }[] }, window?: unknown, globalThis?: unknown }} */
const skBox = { S88L10n: { t: k => k } };
skBox.window = skBox;
skBox.globalThis = skBox;
vm.runInNewContext(skSrc, skBox);
const skVoices = skBox.S88SoundKinds?.VOICES || [];
assert.equal(skVoices.length, 13, '13 voice engines');
for (const v of skVoices) checkRef('voices', v.id);

const gmSrc = fs.readFileSync(path.join(UI, 'os/app/gm.js'), 'utf8');
const hybBlock = gmSrc.match(/BUILT_HYBRIDS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(hybBlock && hybBlock[1], 'BUILT_HYBRIDS found in gm.js');
const hybIds = [...hybBlock[1].matchAll(/id:\s*'([^']+)'/g)].map(m => m[1] || '');
assert.deepEqual(hybIds.sort(), ['bowed-fm-bell', 'magnetic-rain-plate', 'sub-organ-brass', 'supersaw-board', 'talking-acid']);
assert.deepEqual([...forCounts.keys()].filter(k => k.startsWith('hybrid:')).sort(), hybIds.map(id => 'hybrid:' + id));
for (const id of hybIds) checkRef('hybrid', 'hybrid:' + id);

for (const id of ['acid', 'pulse', 'drum-and-bass', 'dub-cartridge', 'synth-drop-lab']) {
  checkRef('studio', 'studio:' + id);
}
// These control or write other parts. None supplies its own instrument.
const tools = {
  chords: 'writes chord parts', melody: 'writes a melody', 'tonnetz-lattice': 'explores chord relationships',
  'harmony-lab': 'arranges harmony', 'perform-desk': 'controls scenes and the mix',
};
for (const [id, reason] of Object.entries(tools)) {
  assert.ok(!forCounts.has('studio:' + id), id + ' ' + reason);
  assert.equal(Inst.get('studio-' + id), null);
}
const homes = new Map(allEntries.flatMap(e => e.sounds.map(s => /** @type {const} */ ([s.for, e]))));
for (const [ref, kind] of Object.entries({
  'family:fm': 'synth-labs', 'family:analog': 'synth-labs', 'family:cubic': 'wave-cubes',
  'family:rack': 'modular-cabinets', 'family:drums': 'drum-machines', 'family:sampler': 'samplers', 'family:voice': 'solo-voices',
  'studio:acid': 'song-studios', 'racks:sb-sampler': 'samplers', 'room:bagpipe-trumpet': 'room-curiosities',
  'patches:woodblock-model': 'hand-percussion', 'patches:bowed-bar-built': 'barred-mallets',
  'recordings:harp': 'sample-strings', 'recordings:marimba': 'sample-percussion',
})) assert.equal(homes.get(ref)?.kind, kind, ref);
for (const id of ['shout-into-a-piano','mallet-into-sine','press-hit','comb-over-anything','kick-shouts','person-into-bird'])
  assert.equal(homes.get('patches:' + id)?.family, 'textures', id);
for (const [ref, id] of Object.entries({
  'patches:digital-bass-6-op': 'fm-and-digital-bass', 'patches:bird-on-a-cello': 'birds-and-creatures',
  'patches:reed-flute-built': 'reed-flute', 'patches:plucked-string-built': 'plucked-string',
  'recordings:harmonica': 'sample-free-reeds', 'recordings:didgeridoo': 'sample-didgeridoo',
  'recordings:wine-glass': 'sample-fx-objects', 'recordings:orch-hit': 'sample-orchestra-hits',
  'recordings:timpani': 'sample-timpani',
})) assert.equal(homes.get(ref)?.id, id, ref);

const sampleGroups = new Set(samplesJson.map(s => s.group || s.name || ''));
const libRecs = libJson.items.filter(x => x.kind === 'recordings');
assert.equal(libRecs.length, sampleGroups.size, 'library.json recordings count matches samples.json groups');
for (const r of libRecs) checkRef('recordings', r.id);

const standSrc = fs.readFileSync(path.join(UI, 'os/app/stand.js'), 'utf8');
const playedM = standSrc.match(/PLAYED\s*=\s*\[\.\.\.new Set\(\[([^\]]+)\]/s);
assert.ok(playedM && playedM[1], 'PLAYED found in stand.js');
const playedIds = new Set((playedM[1].match(/'([^']+)'/g) || []).map(s => s.slice(1, -1)));
const playableThings = W.S88TableThings.filter(th => playedIds.has(th.id) || th.shelf === 'instruments' || th.shelf === 'singers' || !!th.keys);
assert.equal(playableThings.length,147);
for (const th of playableThings) {
  // These two props require another sound source and have no stand player.
  if (th.id === 'the-drop' || th.id === 'tapper') {
    assert.ok(!playedIds.has(th.id) && !th.keys);
    assert.equal(forCounts.has('room:' + th.id),false);
  } else checkRef('room', 'room:' + th.id);
}

assert.deepEqual(missing, [], `missing source items: ${missing.join(', ')}`);

assert.equal(libPatches.length, 549);
for (const [name, family] of Object.entries({
  santur:'guitars', gayageum:'guitars', haegeum:'strings', gyil:'mallets', janggu:'drums',
})) {
  const ref = 'patches:' + name + '-model';
  assert.equal(allEntries.find(e => e.sounds.some(sound => sound.for === ref))?.family, family, name);
}
assert.deepEqual([...forCounts.keys()].filter(ref => ref.startsWith('patches:')).sort(), libPatches.map(p => p.id).sort());
for (const id of ['answered-piano', 'touch-matrix', 'touch-coupled']) assert.ok(!homes.has('patches:' + id));
const voice = Inst.get('lab-voice');
assert.ok(voice?.picture);
assert.equal(voice.family, 'voices');
assert.equal(voice.name, 'Singing voice');
assert.match(voice.about, /vowel/);
assert.equal(Inst.find('voice lab')[0]?.entry.id, voice.id);

const origUserPatches = W.S88L.user.patches.slice();
const origUserKits = W.S88L.user.kits.slice();
W.S88L.user.patches.push({ name: 'My Warm Pad', json: { patch: M.patch({ name: 'My Warm Pad' }) } });
W.S88L.user.kits.push({ name: 'My Custom Kit', json: { kit: [M.patch({ name: 'Kick' })] } });
const myPatchHits = Inst.find('My Warm Pad');
const myKitHits = Inst.find('My Custom Kit');
assert.equal(myPatchHits[0]?.entry.name, 'My Warm Pad', 'personal saved patch appears in catalog');
assert.equal(myKitHits[0]?.entry.name, 'My Custom Kit', 'personal saved kit appears in catalog');
const famsWithSaved = Inst.families();
const samplesFam = famsWithSaved.find(f => f.id === 'samples');
assert.ok(samplesFam && samplesFam.kinds.some(k => k.id === 'saved-sounds'), 'saved-sounds kind appears when user has saved sounds');
W.S88L.user.patches = origUserPatches;
W.S88L.user.kits = origUserKits;

console.log(`PASS 3: 100% source coverage (${forCounts.size} unique sounds, 0 missing, 0 duplicates, + personal saves)`);

// ======================================================================= 5. 60 SEARCH QUERIES + < 5 MS TIMING
/** @type {readonly [string, string, string?][]} */
const QUERIES_60 = [
  // Core prompt-mandated queries
  ['fiddle', 'fiddle'],
  ['uke', 'ukulele'],
  ['kick', 'kick-drum'],
  ['choir', 'choir'],
  ['organ', 'pipe-organ'],
  ['mouth organ', 'harmonica'],
  ['analog drum machine sub kick', 'boom-machine'],
  ['long boom kick', 'boom-machine'],
  ['booming bass drum', 'boom-machine'],
  ['cello 42', 'cello', 'gm:cello'],
  // Accents & capitals
  ['Bandone\u00f3n', 'bandoneon'],
  ['Fl\u00fcgelhorn', 'flugelhorn'],
  ['SH\u014c', 'sho-and-khaen'],
  ['G\u00fciro', 'scrapers-and-shakers'],
  ['MARIMBA', 'marimba'],
  // One-letter slips (insert, delete, substitute, adjacent swap)
  ['celo', 'cello'],
  ['viloin', 'violin'],
  ['trunpet', 'trumpet'],
  ['marimbe', 'marimba'],
  ['acordion', 'accordion'],
  ['sakuhachi', 'shakuhachi'],
  ['ukelele', 'ukulele'],
  ['clarinnet', 'clarinet'],
  ['trombne', 'trombone'],
  ['xylopone', 'xylophone'],
  // General MIDI numbers
  ['gm 1', 'grand-piano', 'gm:acoustic-grand'],
  ['gm 43', 'cello', 'gm:cello'],
  ['gm 57', 'trumpet', 'gm:trumpet'],
  ['gm 74', 'flute', 'gm:flute'],
  ['gm 105', 'sitar', 'gm:sitar'],
  // Origins & cultural names
  ['japanese floor zither', 'koto'],
  ['trinidad', 'steel-pan'],
  ['argentina', 'bandoneon'],
  ['hawaii', 'ukulele'],
  ['scotland', 'bagpipe'],
  ['gamelan', 'gamelan-bars'],
  // Alternate names & materials
  ['thumb piano', 'kalimba'],
  ['squeezebox', 'accordion'],
  ['blues harp', 'harmonica'],
  ['cor anglais', 'english-horn'],
  ['viola da gamba', 'bass-viol'],
  ['orchestra bells', 'glockenspiel'],
  ['penny whistle', 'tin-whistle'],
  ['vibes', 'vibraphone'],
  ['pizz', 'pizzicato-strings'],
  // Keyboards, guitars, basses, brass, drums
  ['grand piano', 'grand-piano'],
  ['harpsichord', 'harpsichord'],
  ['tine electric piano', 'tine-piano'],
  ['nylon guitar', 'nylon-guitar'],
  ['fretless bass', 'fretless-bass'],
  ['acid bass', 'acid-bass'],
  ['french horn', 'french-horn'],
  ['snare drum', 'snare-drum'],
  ['tabla', 'tabla-and-indian-drums'],
  // Voices, synths, racks, cubes, textures, samples
  ['solo singer', 'solo-singer'],
  ['vocoder', 'vocoder-and-robot-choir'],
  ['quintet', 'rack-quintet'],
  ['theremin', 'rack-theremin'],
  ['drone lab', 'drone-lab'],
  ['piano samples', 'sample-pianos'],
];
assert.equal(QUERIES_60.length, 60, 'must run exactly 60 search queries');

Inst.find('cello');

let maxMs = 0;
let slowestQuery = '';
for (const [q, expectedId, expectedFor] of QUERIES_60) {
  const t0 = performance.now();
  const res = Inst.find(q);
  const dt = performance.now() - t0;
  if (dt > maxMs) { maxMs = dt; slowestQuery = q; }
  const first = res[0];
  assert.ok(first, `find("${q}") returned no hits`);
  assert.equal(first.entry.id, expectedId, `find("${q}") first hit was "${first.entry.id}", expected "${expectedId}" (top 3: ${res.slice(0, 3).map(x => x.entry.id).join(', ')})`);
  if (expectedFor) {
    assert.ok(typeof first.sound === 'number', `find("${q}") expected sound index for ${expectedFor}`);
    assert.equal(first.entry.sounds[first.sound]?.for, expectedFor, `find("${q}") sound ref`);
  }
  assert.ok(dt < 5, `find("${q}") took ${dt.toFixed(2)} ms (must be < 5 ms)`);
}
console.log(`PASS 4: 60 search queries matched #1 (max ${maxMs.toFixed(2)} ms on "${slowestQuery}", limit < 5 ms)`);

// A catalog reference must load the actual sound, including its original routing.
{
  H.reset();
  assert.notEqual(await C.exec('track.instrument', { t: 0, id: 'lab-voice' }), false);
  assert.equal(M.song.tracks[0]?.patch.ops?.[0]?.type, 'VOICE');
  const before = JSON.stringify(M.song);
  const byName = new Map(patchesJson.map(p => [p.name, p.patch]));
  let routed = 0;
  for (const item of libPatches) {
    const entry = homes.get(item.id), patch = byName.get(item.name);
    assert.ok(entry && patch, item.id);
    const sound = entry.sounds.findIndex(s => s.for === item.id);
    assert.notEqual(await C.exec('track.instrument', { t: 0, id: entry.id, sound }), false, item.id);
    /** @type {TestTrack | undefined} */
    const track = M.song.tracks[0];
    assert.ok(track, item.id);
    assert.equal(track.preset?.id, item.id);
    assert.equal(Inst.of(track)?.sound, sound, item.id);
    assert.equal(Inst.of(track)?.entry.id, entry.id, item.id);
    if (patch.algo != null && patch.algo !== 11) {
      assert.equal(Reflect.get(track.patch, 'algo'), patch.algo, item.id);
      routed++;
    }
    assert.notEqual(await C.exec('edit.undo', {}), false, item.id);
    assert.equal(JSON.stringify(M.song), before, item.id);
  }
  assert.equal(routed, 29);
  console.log('Loaded and undid all ' + libPatches.length + ' patches including ' + routed + ' routed sounds');
}

// ======================================================================= 6. of(track) AFTER MOVED CONTROLS
{
  H.reset();
  /** Mutate track 0 in a fresh cloned song and reload it cleanly through S88Doc.
   * @param {(tr: TestTrack) => void} fn */
  const mutateT0 = fn => {
    const next = O.clone(M.song);
    const tr = next.tracks[0];
    assert.ok(tr, 'track 0 exists');
    fn(tr);
    W.S88Doc.load(next);
    const out = M.song.tracks[0];
    assert.ok(out, 'reloaded track 0 exists');
    return out;
  };

  // 6a. InstrumentKit model (Cello) with controls & patch name changed + track.preset cleared
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'cello', sound: 0 }) !== false);
  const trA = mutateT0(tr => {
    tr.patch.cut = 42;
    tr.patch.res = 77;
    tr.patch.drive = 35;
    if (tr.patch.ops && tr.patch.ops[0]?.env) tr.patch.ops[0].env.a = 180;
    tr.patch.name = 'MY EDITED CELLO';
    tr.preset = null;
  });
  assert.equal(Inst.of(trA)?.entry.id, 'cello', 'of() detects InstrumentKit Cello after moving controls & renaming');

  // 6b. Drum machine (Boom) after moving pad tuning, tone, decay, level + clearing preset
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'boom-machine', sound: 0 }) !== false);
  const trB = mutateT0(tr => {
    const pad0 = tr.kit && tr.kit[0];
    if (pad0 && pad0.ops && pad0.ops[0]) {
      pad0.ops[0].fine = 180;
      pad0.ops[0].pos = 95;
      if (pad0.ops[0].env) pad0.ops[0].env.d = 1200;
    }
    tr.name = 'EDITED BEATS';
    tr.preset = null;
  });
  assert.equal(Inst.of(trB)?.entry.id, 'boom-machine', 'of() detects Boom drum machine after moving pad knobs');

  // 6c. Multi-preset synth rack (Quintet) after turning knobs + clearing preset
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'rack-quintet', sound: 0 }) !== false);
  const trC = mutateT0(tr => {
    tr.patch.cut = 55;
    tr.patch.res = 60;
    tr.preset = null;
  });
  assert.equal(Inst.of(trC)?.entry.id, 'rack-quintet', 'of() detects Quintet rack after moving knobs');

  // 6d. Wave cube (Analog wave cube) after moving X/Y/Z, filter, and renaming + clearing preset
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'wave-cube-analog', sound: 0 }) !== false);
  const trD = mutateT0(tr => {
    if (tr.patch.ops && tr.patch.ops[0]) {
      tr.patch.ops[0].pos = 12;
      tr.patch.ops[0].posY = 110;
      tr.patch.ops[0].posZ = 99;
    }
    tr.patch.cut = 64;
    tr.patch.name = 'TWEAKED CUBE';
    tr.preset = null;
  });
  assert.equal(Inst.of(trD)?.entry.id, 'wave-cube-analog', 'of() detects wave cube after moving X/Y/Z & filter');

  // 6e. Voice engine (VOX-ML choir) after moving breath, diction, filter + clearing preset
  const choirEntry = Inst.get('choir');
  assert.ok(choirEntry, 'choir entry');
  const voxChoirIdx = choirEntry.sounds.findIndex(s => s.for === 'voices:vox-ml-choir');
  assert.ok(voxChoirIdx >= 0);
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'choir', sound: voxChoirIdx }) !== false);
  const trE = mutateT0(tr => {
    if (tr.patch.ops && tr.patch.ops[0]) {
      tr.patch.ops[0].breath = 85;
      tr.patch.ops[0].diction = 25;
    }
    tr.patch.name = 'CUSTOM CHOIR';
    tr.preset = null;
  });
  assert.equal(Inst.of(trE)?.entry.id, 'choir', 'of() detects voice engine choir after moving controls');

  // 6f. Drone Lab after moving drone state knobs + clearing preset
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'drone-lab', sound: 1 }) !== false);
  const trF = mutateT0(tr => {
    if (tr.host && tr.host.state) {
      tr.host.state.drive = 88;
      tr.host.state.space = 92;
    }
    tr.preset = null;
  });
  assert.equal(Inst.of(trF)?.entry.id, 'drone-lab', 'of() detects Drone Lab after moving drone controls');

  // 6g. General MIDI patch (GM Cello) after moving cutoff & env (keeping preset)
  const celloEntry = Inst.get('cello');
  assert.ok(celloEntry, 'cello entry');
  const gmCelloIdx = celloEntry.sounds.findIndex(s => s.for === 'gm:cello');
  assert.ok(gmCelloIdx >= 0);
  assert.ok(await C.exec('track.instrument', { t: 0, id: 'cello', sound: gmCelloIdx }) !== false);
  const trG = mutateT0(tr => {
    tr.patch.cut = 50;
    tr.patch.res = 40;
  });
  const gmHit = Inst.of(trG);
  assert.equal(gmHit?.entry.id, 'cello', 'of() detects GM Cello after moving filter');
  assert.equal(gmHit?.sound, gmCelloIdx, 'of() preserves exact GM Cello sound index');

  console.log('PASS 5: of(track) accurate across 7 instrument classes after moved controls');
}

// ======================================================================= 7. track.instrument: 10 VERY DIFFERENT CHANGES, 1 UNDO EACH, BYTE-IDENTICAL AFTER UNDO
{
  H.reset();
  const s = O.clone(M.song);
  const tr0 = s.tracks[0];
  assert.ok(tr0 && tr0.patterns[0], 'track 0 and pattern 0 exist');
  tr0.patterns[0].notes = [
    M.note({ s: 0, n: 60, l: 4, v: 100 }),
    M.note({ s: 4, n: 64, l: 4, v: 92 }),
    M.note({ s: 8, n: 67, l: 4, v: 110 }),
    M.note({ s: 12, n: 72, l: 4, v: 96 }),
  ];
  const grid = M.gridOf(tr0, [
    M.insert({ type: 'FUZZLAB', mix: 45 }),
    M.insert({ type: 'DELAYLAB', mix: 25 }),
  ]);
  tr0.inserts = grid.inserts;
  tr0.joins = grid.joins;
  tr0.level = 63;
  tr0.pan = -28;
  tr0.mute = 0;
  tr0.solo = 1;
  tr0.out = 0;
  tr0.width = 140;
  tr0.depth = 35;
  tr0.phase = 1;
  tr0.sends = [45, 22, 10];
  tr0.sendPre = [1, 0, 1];
  s.automation = [
    { id: 'a_lvl', name: 'LEVEL', on: 1, mode: 'override', target: { track: 0, param: 'level' }, points: [{ bar: 0, val: 0.5 }, { bar: 4, val: 0.8 }] },
    { id: 'a_send', name: 'SEND', on: 1, mode: 'override', target: { track: 0, param: 'send0' }, points: [{ bar: 0, val: 0.2 }, { bar: 4, val: 0.7 }] },
    { id: 'a_cut', name: 'CUTOFF', on: 1, mode: 'override', target: { track: 0, param: 'cutoff' }, points: [{ bar: 0, val: 0.3 }, { bar: 4, val: 0.9 }] },
    { id: 'a_other', name: 'OTHER', on: 1, mode: 'override', target: { track: 1, param: 'level' }, points: [{ bar: 0, val: 0.6 }, { bar: 4, val: 0.6 }] },
  ];
  W.S88Doc.load(s);

  const celloEntry = Inst.get('cello');
  const soloEntry = Inst.get('solo-singer');
  assert.ok(celloEntry && soloEntry, 'cello and solo-singer entries');
  const gmCelloIdx = celloEntry.sounds.findIndex(x => x.for === 'gm:cello');
  const voxTenorIdx = soloEntry.sounds.findIndex(x => x.for === 'voices:vox-ml-tenor');

  /** @type {readonly [string, { t: number, id: string, sound: number }][]} */
  const TEN_CHANGES = [
    ['InstrumentKit model (Cello)', { t: 0, id: 'cello', sound: 0 }],
    ['Drum machine (Boom)', { t: 0, id: 'boom-machine', sound: 0 }],
    ['Multi-preset synth rack (Quintet)', { t: 0, id: 'rack-quintet', sound: 0 }],
    ['Wave cube (Analog wave cube)', { t: 0, id: 'wave-cube-analog', sound: 0 }],
    ['General MIDI program (GM Cello)', { t: 0, id: 'cello', sound: gmCelloIdx }],
    ['Drone Lab preset', { t: 0, id: 'drone-lab', sound: 2 }],
    ['Voice engine (VOX-ML tenor)', { t: 0, id: 'solo-singer', sound: voxTenorIdx }],
    ['Surreal hybrid (Sub organ brass)', { t: 0, id: 'sub-organ-brass', sound: 0 }],
    ['Song studio (Pulse studio)', { t: 0, id: 'studio-pulse', sound: 0 }],
    ['Sampled recording (Piano samples)', { t: 0, id: 'sample-pianos', sound: 0 }],
  ];
  assert.equal(TEN_CHANGES.length, 10, 'exactly 10 very different changes');

  /** @param {TestTrack} tr */
  const keptSnapshot = tr => JSON.stringify({
    patterns: tr.patterns,
    inserts: tr.inserts,
    joins: tr.joins,
    level: tr.level,
    pan: tr.pan,
    mute: tr.mute,
    solo: tr.solo,
    out: tr.out,
    width: tr.width,
    depth: tr.depth,
    phase: tr.phase,
    sends: tr.sends,
    sendPre: tr.sendPre,
  });

  for (const [label, args] of TEN_CHANGES) {
    const beforeSongJson = JSON.stringify(M.song);
    const t0Before = M.song.tracks[0];
    assert.ok(t0Before, 'track 0 before');
    const beforeKept = keptSnapshot(t0Before);

    const ok = await C.exec('track.instrument', args);
    assert.ok(ok !== false, `track.instrument failed for ${label}`);

    /** @type {TestTrack | undefined} */
    const t0After = M.song.tracks[0];
    assert.ok(t0After, 'track 0 after');
    assert.equal(keptSnapshot(t0After), beforeKept, `preserved fields changed after ${label}`);

    const autoIds = new Set((M.song.automation || []).map(a => a.id));
    assert.ok(autoIds.has('a_lvl'), `level automation kept after ${label}`);
    assert.ok(autoIds.has('a_send'), `send automation kept after ${label}`);
    assert.ok(autoIds.has('a_other'), `other-track automation kept after ${label}`);

    const now = Inst.of(t0After);
    assert.equal(now?.entry.id, args.id, `of() entry after ${label}`);
    assert.equal(now?.sound, args.sound, `of() sound index after ${label}`);

    assert.ok(await C.exec('edit.undo', {}) !== false, `edit.undo failed after ${label}`);
    assert.equal(JSON.stringify(M.song), beforeSongJson, `song must be byte-identical after one Undo of ${label}`);
  }

  // Test whyNot refusal cases
  const ctx = C.ctx();
  const cmd = C.get('track.instrument');
  assert.ok(cmd && typeof cmd.whyNot === 'function', 'track.instrument command registered');
  assert.ok(cmd.whyNot(ctx, { t: 99, id: 'cello' }), 'whyNot on invalid track index');
  assert.ok(cmd.whyNot(ctx, { t: 0, id: '' }), 'whyNot on empty id');
  assert.ok(cmd.whyNot(ctx, { t: 0, id: 'nonexistent-instrument' }), 'whyNot on unknown id');
  assert.ok(cmd.whyNot(ctx, { t: 0, id: 'cello', sound: 999 }), 'whyNot on out-of-range sound');
  assert.equal(cmd.whyNot(ctx, { t: 0, id: 'cello', sound: 0 }), '', 'whyNot empty on valid call');

  console.log('PASS 6: track.instrument kept notes/effects/mixer/sends/automation across 10 diverse changes, 1 Undo each, byte-identical');
}

// The command is also the script entry point. No UI protections are assumed here.
{
  H.reset();
  const original = O.clone(M.song);
  const track = original.tracks[0];
  assert.ok(track);
  const comp = { id:'comp', lanes:[{media:1}], parts:[{lane:0,q:0}] };
  Object.assign(track, { mode: 4, clips: [{ media: 1 }], comps: [comp] });
  assert.ok(W.S88Doc.load(original));
  const audio = JSON.stringify(M.song);
  /** @type {string[]} */ const notices = [];
  const say = W.S88Host.say;
  W.S88Host.say = text => notices.push(text);
  const pick = (/** @type {string} */ id, sound = 0) => C.exec('track.instrument', { t: 0, id, sound });
  assert.equal(await pick('cello'), false);
  assert.match(notices.pop() || '', /audio clips/i);
  assert.equal(JSON.stringify(M.song), audio);

  /** @param {string} id @param {() => void} check @param {number} [sound] */
  async function change(id, check, sound = 0) {
    notices.length = 0;
    const before = JSON.stringify(M.song);
    assert.notEqual(await pick(id, sound), false);
    assert.equal(notices.length, 1);
    check();
    assert.notEqual(await C.exec('edit.undo', {}), false);
    assert.equal(JSON.stringify(M.song), before);
  }
  H.reset();
  await pick('lab-analog');
  const s = O.clone(M.song), tr = s.tracks[0];
  assert.ok(tr);
  tr.patch.chip = { rate: 1 };
  tr.stands = 34;
  tr.midiKnobs = { 7: 'level', 8: 'patch.instrument.controls.hammer', 9: 'patch.cut' };
  s.automation = ['level','cutoff','grit','pitch','decay','n9_drive','model:hammer','host:gone'].map(param =>
    ({ id:param, name:param, on:1, mode:'override', target:{ track:0, param }, points:[{ bar:0, val:0.2 }] }));
  W.S88Doc.load(s);
  for (const id of ['boom-machine','studio-pulse','cello']) await change(id, () => {
    const next = M.song.tracks[0];
    assert.equal(next?.stands, -1);
    assert.ok(!next?.patch?.chip);
    assert.deepEqual(next?.midiKnobs, { 7:'level' });
    assert.deepEqual(M.song.automation?.map(l => l.id), ['level']);
    assert.match(notices[0] || '', /7 automation lanes.*2 MIDI knobs.*chip macros.*had no match/i);
  });
  await pick('cello');
  const bowed = O.clone(M.song), cello = bowed.tracks[0];
  assert.ok(cello);
  cello.midiKnobs = { 1: 'patch.instrument.controls.pressure', 2: 'patch.instrument.controls.hammer' };
  bowed.automation = ['model:pressure','model:hammer','model:missing'].map(param =>
    ({ id:param, name:param, on:1, mode:'override', target:{track:0,param}, points:[{bar:0,val:0.2}] }));
  W.S88Doc.load(bowed);
  await change('violin', () => {
    assert.deepEqual(M.song.tracks[0]?.midiKnobs, { 1:'patch.instrument.controls.pressure' });
    assert.deepEqual(M.song.automation?.map(l => l.id), ['model:pressure']);
    assert.equal(notices[0]?.replace(/[\u2068\u2069]/g, ''), '2 automation lanes and 1 MIDI knob had no match');
  });
  Object.assign(cello, {extPlugins:[{slot:0, isInstrument:1, pluginId:'lead'}]});
  bowed.automation.push({ id:'plug', name:'plug', on:1, mode:'override', target:{track:0,param:'plugin:0:1'}, points:[] });
  W.S88Doc.load(bowed);
  await change('cello', () => {
    assert.deepEqual(Reflect.get(M.song.tracks[0] || {}, 'extPlugins'), []);
    assert.match(notices[0] || '', /hosted instrument settings/);
    assert.ok(!M.song.automation?.some(l => l.id === 'plug'));
  });
  await pick('boom-machine');
  const drums = O.clone(M.song), pad = drums.tracks[0]?.kit?.[0];
  assert.ok(pad);
  pad.cut = 13;
  pad.strip = { level: 27 };
  drums.automation = ['pitch','decay'].map(param => ({ id:param, name:param, on:1, mode:'override',
    target:{track:0,param,pad:0}, points:[{bar:0,val:0.2}] }));
  W.S88Doc.load(drums);
  for (const id of ['boom-machine','cello']) await change(id, () => {
    assert.match(notices[0] || '', /pad settings/i);
    assert.deepEqual(M.song.automation?.map(l => l.id), id === 'cello' ? [] : ['pitch','decay']);
    const kit = M.song.tracks[0]?.kit;
    if (id === 'cello') assert.ok(!kit);
    else assert.notEqual(kit?.[0]?.strip?.level, 27);
  }, id === 'cello' ? 0 : 1);
  await pick('drone-lab', 1);
  const drone = O.clone(M.song), host = drone.tracks[0]?.host;
  const key = W.S88Hosts.params(drone, 0)[0]?.key;
  assert.ok(host && key);
  host.cc = { 10:key, 11:'missing' };
  drone.automation = [{ id:'live', name:'live', on:1, mode:'override', target:{track:0,param:'host:' + key}, points:[] }];
  W.S88Doc.load(drone);
  await change('drone-lab', () => {
    assert.deepEqual(M.song.tracks[0]?.host?.cc, {10:key});
    assert.deepEqual(M.song.automation, drone.automation);
    assert.match(notices[0] || '', /1 MIDI knob had no match/);
  }, 2);
  await pick('rack-quintet');
  const rack = O.clone(M.song), n = rack.micro?.length || 0;
  assert.ok(n > 0);
  await change('cello', () => {
    assert.equal(M.song.micro?.length, n - 1);
    assert.equal(M.song.tables?.length, (rack.tables?.length || 0) - 1);
  });
  const other = rack.tracks[1], source = rack.tracks[0];
  assert.ok(other && source);
  other.patch = O.clone(source.patch);
  W.S88Doc.load(rack);
  await change('cello', () => assert.deepEqual(M.song.micro, rack.micro));
  W.S88Host.say = say;
  const bare = { ...source, preset: null };
  const match = Inst.of(bare);
  assert.ok(match);
  assert.equal(Inst.of(bare), match);
  bare.patch = M.patch({ name:'INIT' });
  assert.notEqual(Inst.of(bare), match);
  const saved = W.S88Hosts.saved();
  assert.equal(W.S88Hosts.saved(), saved);
  assert.ok(H.winH.s88instruments);
  H.winH.s88instruments({ type: 's88instruments' });
  assert.notEqual(W.S88Hosts.saved(), saved);
}

// ======================================================================= 8. build/PICTURES.tsv COMPLETENESS CHECK
{
  const { S, photographs } = await import('../tools/shelf_catalog.mjs');
  /** @param {unknown} value @returns {value is {pictured(e: (typeof allEntries)[number]):boolean, thumb(e: (typeof allEntries)[number]):string}} */
  const shelf = value => !!value && typeof value === 'object' && 'pictured' in value && 'thumb' in value;
  assert.ok(shelf(S));
  const shots = photographs();
  const sheet = path.join(ROOT, 'build/PICTURES.tsv');
  const source = fs.readFileSync(path.join(ROOT, 'tools/instrument-pictures.tsv'), 'utf8');
  if (fs.existsSync(sheet)) assert.equal(fs.readFileSync(sheet, 'utf8'), source);
  const tsv = source.trim().split('\n');
  const firstLine = tsv[0] || '';
  assert.deepEqual(firstLine.split('\t'), ['id', 'name', 'family', 'method', 'model'], 'PICTURES.tsv header');
  const rows = tsv.slice(1).map(l => l.split('\t'));
  const planned = allEntries.filter(e => !e.picture || e.picture.startsWith('kit/shelf/inst-') &&
    (!patchesJson.some(p => p.patch?.instrument?.id === e.id) || rows.some(r => r[0] === e.id)));
  assert.equal(rows.length, 196);
  assert.deepEqual(rows.map(r => r[0]).sort(), planned.map(e => e.id).sort());
  const models = new Set(patchesJson.map(p => p.patch?.instrument?.id).filter(Boolean));
  for (const id of models) assert.equal(shots.get('inst-' + id), 'room/model-panel/' + id);
  assert.equal([...shots.keys()].filter(k => k.startsWith('inst-')).length, new Set([...models, ...rows.map(r => r[0])]).size);
  for (const row of rows) {
    const id = row[0] || '';
    assert.equal(row[1], Inst.get(id)?.name);
    assert.equal(row[2], Inst.get(id)?.family);
    const method = row[3] || '';
    const model = row[4] || '';
    const e = Inst.get(id);
    assert.ok(e);
    const key = 'inst-' + id, file = 'kit/shelf/' + key + '.webp';
    const exists = fs.existsSync(path.join(UI, file));
    assert.equal(e.picture, exists ? file : null);
    assert.equal(S.pictured(e), exists);
    assert.equal(S.thumb(e), key);
    assert.notEqual(method, 'none');
    if (!models.has(id)) assert.ok(shots.get(key)?.startsWith('room/' + method + '/'), key);
    if (method === 'room-model') {
      for (const m of model.split(',')) {
        assert.ok(fs.existsSync(path.join(UI, 'table/things', m, 'thing.spl')), `PICTURES.tsv ${id} room model missing: ${m}`);
      }
    }
  }
  console.log(`PASS 7: build/PICTURES.tsv verified (${rows.length} entries)`);
}

console.log('\nALL INSTRUMENT CATALOG TESTS PASSED!');
process.exit(0);
