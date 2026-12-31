#!/usr/bin/env node
// Generate docs/SOUND-SOURCES.md from the repository's sound, network, recording, and credits registers.
//   node tools/sound-sources.mjs          writes docs/SOUND-SOURCES.md and prints counts + missing facts
//   node tools/sound-sources.mjs --check  fails if docs/SOUND-SOURCES.md is missing or stale
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_REL = 'docs/SOUND-SOURCES.md';

/**
 * @typedef {{
 *   id: string;
 *   title: string;
 *   maker: string;
 *   year: string;
 *   page: string;
 *   doi: string;
 *   license: string;
 *   licenseAt: string;
 *   note: string;
 *   folders: string[];
 *   verdict: string;
 *   terms_read?: boolean;
 *   files: number;
 *   bytes: number | null;
 *   [field: string]: string | number | boolean | string[] | null | undefined;
 * }} SourceEntry
 * @typedef {{
 *   id: string;
 *   name: string;
 *   tool: string;
 *   learned: string;
 *   group: string;
 *   sources: string[];
 *   direct?: string[];
 *   evidence: string[];
 *   output: string[];
 *   verdict: string;
 *   via?: string;
 *   instrument?: string;
 *   redo?: string[];
 *   replacements?: string[];
 *   needed?: string;
 *   allowCommercial?: string;
 * }} UseEntry
 * @typedef {{
 *   id: string;
 *   needed: string;
 *   replacements: string[];
 * }} RedoEntry
 * @typedef {{ sources: SourceEntry[]; uses: UseEntry[]; redo: RedoEntry[] }} SourceLedger
 * @typedef {{
 *   prog: number;
 *   name: string;
 *   label: string;
 *   family: string;
 *   cat: string;
 *   group: string;
 *   source: string;
 *   preset: string;
 * }} GmEntry
 * @typedef {{
 *   id: string;
 *   name: string;
 *   does: string;
 *   author: string;
 *   license: string;
 *   home: string;
 *   in: string[];
 *   group?: string;
 *   recording?: boolean;
 * }} CreditEntry
 * @typedef {{
 *   id: number;
 *   name: string;
 *   title: string;
 *   file: string;
 *   by: string;
 *   source: string;
 *   licence: string;
 * }} RecordingEntry
 * @typedef {'physics' | 'physics fitted to recordings' | 'network for performance' | 'network openly' | 'samples'} SoundMethod
 * @typedef {{
 *   id: string;
 *   family: string;
 *   label: string;
 *   method: SoundMethod;
 *   sources: string[];
 *   verdict: string;
 *   learned: string;
 *   redo: string[];
 *   customSource?: { title: string; maker: string; year: string; license: string; page: string };
 * }} SoundRow
 * @typedef {{
 *   id: string;
 *   title: string;
 *   missing: string[];
 * }} MissingFact
 * @typedef {{
 *   markdown: string;
 *   rows: SoundRow[];
 *   openItems: SoundRow[];
 *   notRecorded: MissingFact[];
 *   counts: {
 *     sounds: number;
 *     cited: number;
 *     uncited: number;
 *     physicsOnly: number;
 *     clean: number;
 *     mustBeRedone: number;
 *     unknown: number;
 *     ownTerms: number;
 *   };
 * }} SoundSourcesReport
 */

/** @param {string} rel */
const readText = rel => readFileSync(path.join(ROOT, rel), 'utf8');

/** @param {unknown} v */
const esc = v => String(v ?? '').replaceAll('|', '&#124;').replaceAll('\n', ' ').trim();

/** @param {string | undefined} v */
const isMissing = v => !v || !v.trim() || /^unknown\b/i.test(v.trim()) || /^n\.d\.$/i.test(v.trim());

/** @param {string | undefined} url */
const isHttp = url => typeof url === 'string' && /^https?:\/\//.test(url.trim());

/** @returns {SourceLedger} */
export function loadSourceLedger() {
  /** @type {SourceEntry[]} */
  const sources = JSON.parse(readText('tools/sources/sources.json'));
  /** @type {{ uses: UseEntry[]; redo: RedoEntry[] }} */
  const usesData = JSON.parse(readText('tools/sources/uses.json'));
  return { sources, uses: usesData.uses, redo: usesData.redo };
}

/** @param {unknown} v @returns {v is { entries: GmEntry[]; DRUMS: GmEntry }} */
function isGmTable(v) {
  return typeof v === 'object' && v !== null
    && 'entries' in v && Array.isArray(v.entries)
    && 'DRUMS' in v && typeof v.DRUMS === 'object' && v.DRUMS !== null;
}

/** @returns {{ entries: GmEntry[]; DRUMS: GmEntry }} */
function loadGmTable() {
  const loadCjs = createRequire(import.meta.url);
  const loaded = loadCjs('../ui/os/doc/gm-table.js');
  if (!isGmTable(loaded)) throw new Error('Invalid ui/os/doc/gm-table.js export');
  return loaded;
}

/** @returns {Map<string, string>} */
function loadPresetInstrumentMap() {
  /** @type {{ name: string; patch?: { instrument?: { id?: string } } }[]} */
  const patches = JSON.parse(readText('ui/presets/patches.json'));
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const p of patches) {
    const instId = p.patch?.instrument?.id;
    if (p.name && instId) map.set(p.name, instId);
  }
  return map;
}

/** @returns {RecordingEntry[]} */
function loadShippedRecordings() {
  /** @type {{ window: { S88Recordings?: { list?: RecordingEntry[] } } }} */
  const ctx = { window: {} };
  vm.runInNewContext(readText('ui/os/doc/recordings.js'), ctx, { filename: 'ui/os/doc/recordings.js' });
  return ctx.window.S88Recordings?.list ?? [];
}

/** @returns {CreditEntry[]} */
function loadOpenSourceTools() {
  /** @type {{ entries?: CreditEntry[] }} */
  const data = JSON.parse(readText('credits.json'));
  return (data.entries ?? []).filter(e => !e.recording);
}

/** @returns {Map<string, 'network for performance' | 'network openly'>} */
function loadNetworkRegister() {
  const text = readText('docs/NETWORKS.md');
  /** @type {Map<string, 'network for performance' | 'network openly'>} */
  const map = new Map();
  for (const line of text.split('\n')) {
    const m = /^\|\s*(Voice|Neural instrument)\s*\|\s*([^\s|]+\.bin)\s*\|/.exec(line);
    if (m && m[1] && m[2]) {
      map.set(m[2], m[1] === 'Voice' ? 'network for performance' : 'network openly');
    }
  }
  return map;
}

/** @returns {Set<string>} */
function loadUnopenGuessSources() {
  /** @type {{ sources?: { id: string; open?: boolean; verdict?: string }[] }} */
  const data = JSON.parse(readText('tools/fit/guess-sources.json'));
  return new Set((data.sources ?? []).filter(s => s.open === false || s.verdict !== 'open').map(s => s.id));
}

/** @returns {string[]} */
function loadPlayerNetSources() {
  /** @type {{ sources?: { id: string }[] }} */
  const data = JSON.parse(readText('tools/playernet_train/sources.json'));
  return (data.sources ?? []).map(s => s.id);
}

/** @param {string} by @returns {{ maker: string; year: string }} */
function parseMakerYear(by) {
  const m = /^(.*?)\s*\((\d{4})\)\s*$/.exec(by.trim());
  if (m && m[1] && m[2]) return { maker: m[1].trim(), year: m[2] };
  return { maker: by.trim(), year: '' };
}

/** @param {SourceEntry | { title: string; maker: string; year: string; license: string; page: string }} s */
function formatSourceCitation(s) {
  const title = isMissing(s.title) ? 'not recorded' : esc(s.title);
  const maker = isMissing(s.maker) ? 'maker: not recorded' : esc(s.maker);
  const year = isMissing(s.year) ? 'year: not recorded' : esc(s.year);
  const license = isMissing(s.license) ? 'license: not recorded' : esc(s.license);
  if (isHttp(s.page)) {
    return `[${title}](${s.page.trim()}) (${maker}, ${year}, ${license})`;
  }
  return `${title} (${maker}, ${year}, ${license}, link: not recorded)`;
}

/** @param {SourceEntry} s @returns {string[]} */
function missingFieldsOf(s) {
  /** @type {string[]} */
  const out = [];
  if (isMissing(s.title)) out.push('title');
  if (isMissing(s.maker)) out.push('maker');
  if (isMissing(s.year)) out.push('year');
  if (isMissing(s.license)) out.push('license');
  if (!isHttp(s.page)) out.push('link');
  return out;
}

const PERFORMANCE_NET_IDS = new Set([
  'vox-ml',
  'singer-soprano',
  'singer-mezzo-soprano',
  'singer-contralto',
  'singer-tenor',
  'singer-baritone',
  'singer-bass',
]);

const SAMPLE_USE_IDS = new Set(['gm', 'archive', 'samples', 'tables']);

/** @param {UseEntry} u @returns {SoundMethod} */
function methodOf(u) {
  if (u.id === 'spl-melodica') return 'physics fitted to recordings';
  if (PERFORMANCE_NET_IDS.has(u.id)) return 'network for performance';
  if (u.id === 'neural9-morph') return 'network openly';
  if (SAMPLE_USE_IDS.has(u.id)) return 'samples';
  if (u.sources.length > 0) return 'physics fitted to recordings';
  return 'physics';
}

const FAMILY_ORDER = [
  'Keys and organs',
  'Mallets and bells',
  'Plucked strings',
  'Bowed strings',
  'Brass',
  'Reeds and pipes',
  'Voice and singing',
  'Drums and percussion',
  'Synths, hybrids, and sound effects',
  'Sample banks and shipped recordings',
  'Shared player and gesture layers',
];

/** @param {GmEntry} e @returns {string} */
function familyOfGm(e) {
  const p = e.prog;
  if (p === 128 || p === 47 || p === 116 || p === 117 || p === 119) return 'Drums and percussion';
  if ((p >= 0 && p <= 7) || (p >= 16 && p <= 23)) return 'Keys and organs';
  if ((p >= 8 && p <= 14) || p === 108 || (p >= 112 && p <= 115)) return 'Mallets and bells';
  if (p === 15 || (p >= 24 && p <= 37) || p === 46 || (p >= 104 && p <= 107)) return 'Plucked strings';
  if ((p >= 40 && p <= 45) || p === 48 || p === 49 || p === 110) return 'Bowed strings';
  if (p >= 56 && p <= 61) return 'Brass';
  if ((p >= 64 && p <= 79) || p === 109 || p === 111) return 'Reeds and pipes';
  if (p === 52 || p === 53) return 'Voice and singing';
  return 'Synths, hybrids, and sound effects';
}

/** @param {UseEntry} u @returns {string} */
function familyOfSpl(u) {
  const id = u.id;
  const model = u.via || '';
  if (model.startsWith('pluck-') || id === 'spl-jaw-harp') return 'Plucked strings';
  if (['cello', 'violin', 'viola', 'double-bass', 'strings'].includes(model)) return 'Bowed strings';
  if (['trumpet', 'trombone'].includes(model)) return 'Brass';
  if (['key-reed', 'key-pluckreed', 'drawbar-organ'].includes(model)) return 'Keys and organs';
  if (['key-marimba', 'skin-saron'].includes(model)) return 'Mallets and bells';
  if (['bass-clarinet', 'contrabassoon', 'alto-sax', 'tenor-sax', 'shakuhachi', 'recorder', 'oboe', 'harmonica'].includes(model)
      || id === 'spl-melodica') return 'Reeds and pipes';
  if (model.startsWith('skin-') || model === 'HAND' || [
    'spl-bell-plate', 'spl-steel-disc', 'spl-cuica', 'spl-janggu', 'spl-dhol', 'spl-mridangam',
    'spl-kendang', 'spl-pakhawaj', 'spl-tabla'
  ].includes(id)) return 'Drums and percussion';
  if (['spl-upright-piano', 'spl-clavi', 'spl-flutepiano'].includes(id)) return 'Keys and organs';
  if (['spl-bowed-bar', 'spl-bowed-plate'].includes(id)) return 'Mallets and bells';
  if (['spl-pickup-string', 'spl-plucked-string', 'spl-prepared-string', 'spl-struck-string', 'spl-wind-harp'].includes(id)) {
    return 'Plucked strings';
  }
  if (['spl-cornett', 'spl-flugelhorn', 'spl-tromborgan'].includes(id)) return 'Brass';
  if (['spl-reed-pipe', 'spl-reed-tract', 'spl-sax-tract', 'spl-saxoflute', 'spl-slap-tube'].includes(id)) {
    return 'Reeds and pipes';
  }
  if (['spl-hammered-voice', 'spl-family-voice'].includes(id)) return 'Voice and singing';
  if (id === 'spl-family-drums') return 'Drums and percussion';
  return 'Synths, hybrids, and sound effects';
}

/** @param {UseEntry} u @returns {string} */
function familyOfExtraPhys(u) {
  if (u.group === 'Keys and bars') return 'Keys and organs';
  if (u.group === 'Plucked strings') return 'Plucked strings';
  if (u.group === 'Winds and bows') return 'Reeds and pipes';
  if (u.group === 'Struck skins') {
    if (u.id === 'skin-saron') return 'Mallets and bells';
    return 'Drums and percussion';
  }
  return 'Synths, hybrids, and sound effects';
}

/** @param {string} id */
function prettySkinName(id) {
  return id.replace(/^skin-/, '').replaceAll('_', ' ');
}

/** @param {SoundRow} row @param {Map<string, SourceEntry>} srcById @returns {string} */
function formatNotOpenCell(row, srcById) {
  if (row.verdict === 'clean') {
    const nonOpen = row.sources
      .map(id => srcById.get(id))
      .filter(/** @returns {s is SourceEntry} */ s => !!s && s.verdict !== 'open');
    if (!nonOpen.length) return 'None';
    return nonOpen.map(s => `${s.id} (${s.verdict})`).join('; ');
  }
  /** @type {string[]} */
  const parts = [];
  const notOpen = [];
  const unknown = [];
  const ownTerms = [];
  for (const sid of row.sources) {
    const s = srcById.get(sid);
    if (!s) {
      unknown.push(`${sid} (not recorded)`);
      continue;
    }
    if (s.verdict === 'not open') notOpen.push(s.id);
    else if (s.verdict === 'unknown') unknown.push(s.id);
    else if (s.verdict === 'own terms') ownTerms.push(s.id);
  }
  if (notOpen.length) parts.push(`Not open: ${notOpen.join(', ')}`);
  if (unknown.length) parts.push(`Not cited or license unknown: ${unknown.join(', ')}`);
  if (ownTerms.length) parts.push(`Own terms (open to measure, not open license): ${ownTerms.join(', ')}`);
  if (!parts.length) {
    if (row.verdict === 'unknown') {
      const reason = row.sources.length
        ? 'Individual setting sources not recorded'
        : 'Not cited (inherited tuning source not recorded)';
      parts.push(reason);
    } else {
      parts.push(row.verdict);
    }
  }
  if (row.redo.length) parts.push(`Rebuild: ${row.redo.join(', ')}`);
  return parts.join('; ');
}

/** @param {SoundRow} row @param {Map<string, SourceEntry>} srcById @returns {string} */
function formatSourcesCell(row, srcById) {
  if (row.customSource) return formatSourceCitation(row.customSource);
  // Shared profiles are identified by their ledger keys. The register holds the full citations.
  if (row.id.startsWith('spl-') && row.sources.length)
    return row.sources.map(id => '[`' + esc(id) + '`](#source-register)').join(', ');
  if (!row.sources.length) {
    return row.verdict === 'clean' ? 'None (synthesis only)' : 'not recorded';
  }
  return row.sources.map(sid => {
    const s = srcById.get(sid);
    return s ? formatSourceCitation(s) : `${esc(sid)} (not recorded)`;
  }).join('; ');
}

/** @param {SourceLedger} [ledgerData] @returns {SoundSourcesReport} */
export function buildSoundSources(ledgerData = loadSourceLedger()) {
  const { sources, uses, redo } = ledgerData;
  const srcById = new Map(sources.map(s => [s.id, s]));
  const usesById = new Map(uses.map(u => [u.id, u]));
  const gm = loadGmTable();
  const presetToInst = loadPresetInstrumentMap();
  const recordings = loadShippedRecordings();
  const tools = loadOpenSourceTools();
  const networkMethods = loadNetworkRegister();
  const unopenGuess = loadUnopenGuessSources();
  const playerNetIds = loadPlayerNetSources();
  if (!playerNetIds.length) throw new Error('tools/playernet_train/sources.json has no sources');
  if (!unopenGuess.size) throw new Error('tools/fit/guess-sources.json missing non-open status');

  /** @type {SoundRow[]} */
  const rows = [];
  /** @type {Set<string>} */
  const coveredSpl = new Set();
  /** @type {Set<string>} */
  const coveredVia = new Set();

  // 1. All 129 General MIDI entries (0..127 + 128 GM Drum Kit), merging 1:1 matching SPL IDs.
  for (const e of [...gm.entries, gm.DRUMS]) {
    const gu = usesById.get('gm-' + e.prog);
    if (!gu) continue;
    /** @type {string[]} */
    const aliases = [];
    const instId = e.prog === 128 ? 'gm-drums' : presetToInst.get(e.preset);
    if (instId) {
      const su = usesById.get('spl-' + instId);
      if (su && JSON.stringify(gu.sources) === JSON.stringify(su.sources) && gu.verdict === su.verdict) {
        aliases.push(`\`${instId}\``);
        coveredSpl.add(su.id);
      }
    }
    if (e.prog === 128 && usesById.has('spl-gm-kit')) {
      aliases.push('`gm-kit`');
      coveredSpl.add('spl-gm-kit');
    }
    if (e.prog === 47 && usesById.has('spl-kettle')) {
      aliases.push('`kettle`');
      coveredSpl.add('spl-kettle');
    }
    if (gu.via && ['TUTTI', 'CLAPS', 'SYRINX', 'MACHINE'].includes(gu.via)) {
      aliases.push(`\`${gu.via}\``);
    }
    if (gu.via) coveredVia.add(gu.via);
    const gmTag = e.prog === 128 ? 'GM 128' : `GM ${e.prog}`;
    const tagList = [gmTag, ...aliases].join(', ');
    rows.push({
      id: gu.id,
      family: familyOfGm(e),
      label: `${e.name} (${tagList})`,
      method: methodOf(gu),
      sources: gu.sources,
      verdict: gu.verdict,
      learned: gu.learned,
      redo: gu.redo ?? [],
    });
  }

  // 2. Remaining SPL instruments (ui/spl/instruments/**/*.spl not merged into a GM row).
  for (const u of uses.filter(x => x.group === 'SPL' && !coveredSpl.has(x.id))) {
    if (u.via) coveredVia.add(u.via);
    const slug = u.instrument ? path.basename(u.instrument, '.spl') : u.name;
    const label = u.name === slug ? `\`${slug}\` (SPL)` : `${u.name} (\`${slug}\`, SPL)`;
    rows.push({
      id: u.id,
      family: familyOfSpl(u),
      label,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 3. Neural voice cards, Neural 9 morph card, and sample cards.
  const cardFiles = new Map([
    ['gm', 'gm.bin'],
    ['archive', 'archive.bin'],
    ['neural9-morph', 'neural9-morph.bin'],
    ['vox-ml', 'vox-ml.bin'],
    ['singer-soprano', 'singer-soprano.bin'],
    ['singer-mezzo-soprano', 'singer-mezzo-soprano.bin'],
    ['singer-contralto', 'singer-contralto.bin'],
    ['singer-tenor', 'singer-tenor.bin'],
    ['singer-baritone', 'singer-baritone.bin'],
    ['singer-bass', 'singer-bass.bin'],
  ]);
  for (const u of uses.filter(x => x.group === 'Cards')) {
    const file = cardFiles.get(u.id);
    const netMethod = file ? networkMethods.get(file) : undefined;
    const method = netMethod ?? methodOf(u);
    const family = method === 'network for performance'
      ? 'Voice and singing'
      : method === 'network openly'
        ? 'Synths, hybrids, and sound effects'
        : 'Sample banks and shipped recordings';
    rows.push({
      id: u.id,
      family,
      label: file ? `${u.name} (\`${file}\`)` : u.name,
      method,
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 4. Sample ROM, Wavetable ROM, and shipped recordings (ui/os/doc/recordings.js).
  for (const u of uses.filter(x => x.group === 'ROM')) {
    const wav = u.output.find(o => o.endsWith('.wav'));
    rows.push({
      id: u.id,
      family: 'Sample banks and shipped recordings',
      label: wav ? `${u.name} (\`${path.basename(wav)}\`)` : u.name,
      method: 'samples',
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }
  for (const rec of recordings) {
    const { maker, year } = parseMakerYear(rec.by);
    rows.push({
      id: `recording-${rec.name}`,
      family: 'Sample banks and shipped recordings',
      label: `${rec.title} (\`${rec.file}\`)`,
      method: 'samples',
      sources: [],
      verdict: 'clean',
      learned: 'Shipped spoken recording.',
      redo: [],
      customSource: {
        title: rec.title,
        maker,
        year,
        license: rec.licence,
        page: rec.source,
      },
    });
  }

  // 5. Voice engines and tables (excluding choir already covered by GM 52 & 53).
  for (const u of uses.filter(x => x.group === 'Voice' && !coveredVia.has(x.id))) {
    rows.push({
      id: u.id,
      family: 'Voice and singing',
      label: u.name,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 6. Wild and hands operators not merged with GM (TUTTI, SYRINX, MACHINE, CLAPS are on GM rows).
  for (const u of uses.filter(x => x.group === 'Wild and hands' && !coveredVia.has(x.id))) {
    rows.push({
      id: u.id,
      family: 'Synths, hybrids, and sound effects',
      label: u.name,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 7. GM drum kit notes (35..81).
  for (const u of uses.filter(x => x.group === 'GM kit')) {
    const note = u.id.slice('drum-'.length);
    const shortName = u.name.replace(/^\d+\s+/, '');
    rows.push({
      id: u.id,
      family: 'Drums and percussion',
      label: `${shortName} (GM kit ${note})`,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 8. Additional physical model voices not already merged via GM or SPL.
  for (const u of uses.filter(x =>
    ['Keys and bars', 'Struck skins', 'Plucked strings', 'Winds and bows', 'Model'].includes(x.group)
    && !coveredVia.has(x.id)
  )) {
    const label = u.group === 'Struck skins'
      ? `${prettySkinName(u.id)} (struck skin, \`${u.id}\`)`
      : `${u.name} (\`${u.id}\`)`;
    rows.push({
      id: u.id,
      family: familyOfExtraPhys(u),
      label,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 9. ROM-fitted physical models (tools/model_lab/fitted_models.json).
  for (const u of uses.filter(x => x.group === 'ROM fits')) {
    const num = u.id.slice('phys-'.length);
    const shortName = u.name.replace(/^\d+\s+/, '');
    rows.push({
      id: u.id,
      family: 'Drums and percussion',
      label: `${shortName} (ROM fit ${num})`,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // 10. Shared player and gesture layers.
  for (const u of uses.filter(x => x.group === 'Shared')) {
    rows.push({
      id: u.id,
      family: 'Shared player and gesture layers',
      label: u.name,
      method: methodOf(u),
      sources: u.sources,
      verdict: u.verdict,
      learned: u.learned,
      redo: u.redo ?? [],
    });
  }

  // Counts and open list.
  const openItems = rows.filter(r => r.verdict !== 'clean');
  const mustBeRedone = rows.filter(r => r.verdict === 'must be redone').length;
  const unknown = rows.filter(r => r.verdict === 'unknown').length;
  const ownTerms = rows.filter(r => r.verdict === 'own terms').length;
  const clean = rows.filter(r => r.verdict === 'clean').length;
  const physicsOnly = rows.filter(r => r.method === 'physics' && r.verdict === 'clean').length;
  const cited = clean;
  const uncited = openItems.length;

  /** @type {MissingFact[]} */
  const notRecorded = [];
  for (const s of sources) {
    const missing = missingFieldsOf(s);
    if (missing.length) {
      notRecorded.push({ id: s.id, title: isMissing(s.title) ? 'not recorded' : s.title, missing });
    }
  }

  // Build Markdown.
  const lines = [
    '# Where each sound comes from',
    '',
    'Generated by `node tools/sound-sources.mjs` from `tools/sources/sources.json`, `tools/sources/uses.json`, `credits.json`, `ui/os/doc/gm-table.js`, `ui/presets/patches.json`, `ui/os/doc/recordings.js`, `tools/playernet_train/sources.json`, `tools/fit/guess-sources.json`, and `docs/NETWORKS.md`. Do not edit this file by hand.',
    '',
    'Each shipped sound is listed under its instrument family with how it makes sound, every recording or dataset it was fitted to or trained on, and anything not yet cited or not open. Where a register lacks a fact, the cell says **not recorded**. Shared player and gesture settings apply across families even when a single instrument fit is clean.',
    '',
    'How a sound is made:',
    '- **physics**: synthesis or physical model with no recording fit.',
    '- **physics fitted to recordings**: physical model or DSP table fitted to or measured from recordings.',
    '- **network for performance**: neural network for singing or speech performance (see [Where networks run](NETWORKS.md)).',
    '- **network openly**: legacy neural instrument card openly labeled neural (`neural9-morph.bin`).',
    '- **samples**: recorded PCM sample bank, wavetable bank, or shipped audio recording.',
    '',
    `Summary: **${rows.length}** shipped sound rows — **${cited}** clean (${physicsOnly} pure physics, ${cited - physicsOnly} open cited sources), **${uncited}** on the open list (${mustBeRedone} not open / must be redone, ${unknown} not cited or license unknown, ${ownTerms} own terms).`,
    '',
    [
      ...FAMILY_ORDER,
      'Open-source tools and libraries',
      'Source register',
      'Not recorded in registers',
      'Open list',
    ].map(h => `[${h}](#${h.toLowerCase().replace(/[^a-z0-9 -]+/g, '').replaceAll(' ', '-')})`).join(' · '),
  ];

  for (const family of FAMILY_ORDER) {
    const familyRows = rows.filter(r => r.family === family);
    if (!familyRows.length) continue;
    lines.push(
      '',
      `## ${family}`,
      '',
      '| Instrument | How its sound is made | Fitted to or trained on | Not yet cited or not open |',
      '| --- | --- | --- | --- |',
    );
    for (const r of familyRows) {
      lines.push(
        `| ${esc(r.label)} | ${r.method} | ${formatSourcesCell(r, srcById)} | ${esc(formatNotOpenCell(r, srcById))} |`
      );
    }
  }

  // Open-source tools and libraries from credits.json.
  lines.push(
    '',
    '## Open-source tools and libraries',
    '',
    'Generated from `credits.json`. Full license texts and media notices live in [Open source credits](handbook/credits.md), [Sound and media notices](../ui/CREDITS.txt), [Full license texts](../ui/licenses.txt), and [Score credits](SCORE-CREDITS.md).',
    '',
    '| Tool or library | License | Scope | Role |',
    '| --- | --- | --- | --- |',
  );
  for (const t of tools) {
    const name = isHttp(t.home) ? `[${esc(t.name)}](${t.home.trim()})` : esc(t.name);
    const lic = t.license ? esc(t.license) : (t.in.includes('ideas') ? 'Reference' : 'not recorded');
    const scope = esc(t.in.join(', '));
    lines.push(`| ${name} | ${lic} | ${scope} | ${esc(t.does)} |`);
  }

  // Source register (keeps #source-register anchor).
  lines.push(
    '',
    '## Source register',
    '',
    'Every recording and dataset source recorded in `tools/sources/sources.json` and `ui/os/doc/recordings.js`. Local study cache paths are omitted.',
    '',
    '| ID | Title | Maker | Year | License | Status |',
    '| --- | --- | --- | --- | --- | --- |',
  );
  for (const s of sources) {
    const title = isMissing(s.title) ? 'not recorded' : esc(s.title);
    const titleCell = isHttp(s.page) ? `[${title}](${s.page.trim()})` : `${title} (link: not recorded)`;
    const maker = isMissing(s.maker) ? 'not recorded' : esc(s.maker);
    const year = isMissing(s.year) ? 'not recorded' : esc(s.year);
    const lic = isMissing(s.license) ? 'not recorded' : esc(s.license);
    lines.push(`| \`${esc(s.id)}\` | ${titleCell} | ${maker} | ${year} | ${lic} | ${esc(s.verdict)} |`);
  }
  for (const rec of recordings) {
    const { maker, year } = parseMakerYear(rec.by);
    const titleCell = isHttp(rec.source) ? `[${esc(rec.title)}](${rec.source.trim()})` : `${esc(rec.title)} (link: not recorded)`;
    lines.push(`| \`recording-${esc(rec.name)}\` | ${titleCell} | ${maker ? esc(maker) : 'not recorded'} | ${year || 'not recorded'} | ${rec.licence ? esc(rec.licence) : 'not recorded'} | open |`);
  }

  // Not recorded in registers.
  lines.push(
    '',
    '## Not recorded in registers',
    '',
    `${notRecorded.length} source entries in \`tools/sources/sources.json\` lack one or more citation fields (title, maker, year, license, or link). Nothing was guessed or added from memory.`,
    '',
    '| Source ID | Title | Missing fields |',
    '| --- | --- | --- |',
  );
  for (const item of notRecorded) {
    lines.push(`| \`${esc(item.id)}\` | ${esc(item.title)} | ${item.missing.join(', ')} |`);
  }

  // Offline evaluation and history note (non-shipped).
  const offlineOpen = uses.filter(u => ['Evaluation', 'History'].includes(u.group) && u.verdict !== 'clean');

  // Open list (must be the final section).
  lines.push(
    '',
    '## Open list',
    '',
    `Every shipped sound or shared layer still trained on or fitted to material that is not open or not yet cited (**${openItems.length}** items total: ${mustBeRedone} must be redone, ${unknown} not cited or license unknown, ${ownTerms} own terms).`,
    '',
    '| Status | Family | Instrument | How its sound is made | Issue |',
    '| --- | --- | --- | --- | --- |',
  );
  const verdictOrder = ['must be redone', 'unknown', 'own terms'];
  for (const v of verdictOrder) {
    for (const r of openItems.filter(item => item.verdict === v)) {
      lines.push(`| ${esc(r.verdict)} | ${esc(r.family)} | ${esc(r.label)} | ${r.method} | ${esc(formatNotOpenCell(r, srcById))} |`);
    }
  }

  if (redo.length) {
    lines.push(
      '',
      '### Rebuild order',
      '',
      '| Priority | Work | Open replacements | Missing step |',
      '| --- | --- | --- | --- |',
    );
    redo.forEach((r, idx) => {
      const repl = r.replacements.map(id => {
        const s = srcById.get(id);
        return s && isHttp(s.page) ? `[${esc(id)}](${s.page.trim()}) (${esc(s.license)})` : esc(id);
      }).join(', ');
      lines.push(`| ${idx + 1} | ${esc(r.id)} | ${repl} | ${esc(r.needed)} |`);
    });
  }

  if (offlineOpen.length) {
    lines.push(
      '',
      '### Offline evaluation and archived history (not shipped)',
      '',
      offlineOpen.map(u => `- **${esc(u.name)}** (\`${esc(u.id)}\`, ${esc(u.group)}): ${esc(u.verdict)} — sources: ${u.sources.join(', ') || 'not recorded'}.`).join('\n'),
    );
  }

  const markdown = lines.join('\n') + '\n';
  return {
    markdown,
    rows,
    openItems,
    notRecorded,
    counts: {
      sounds: rows.length,
      cited,
      uncited,
      physicsOnly,
      clean,
      mustBeRedone,
      unknown,
      ownTerms,
    },
  };
}

/** @param {SourceLedger} [ledgerData] @returns {string} */
export function renderSoundSources(ledgerData) {
  return buildSoundSources(ledgerData).markdown;
}

/** @returns {{ ok: boolean; errors: string[]; report: SoundSourcesReport }} */
export function checkSoundSources() {
  const report = buildSoundSources();
  /** @type {string[]} */
  const errors = [];
  const full = path.join(ROOT, OUT_REL);
  if (!existsSync(full)) {
    errors.push(`${OUT_REL} is missing; run node tools/sound-sources.mjs`);
  } else if (readFileSync(full, 'utf8') !== report.markdown) {
    errors.push(`${OUT_REL} is stale; run node tools/sound-sources.mjs`);
  }
  return { ok: errors.length === 0, errors, report };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const check = process.argv.includes('--check');
  const report = buildSoundSources();
  const full = path.join(ROOT, OUT_REL);
  const { counts, notRecorded } = report;
  if (check) {
    const stale = !existsSync(full) || readFileSync(full, 'utf8') !== report.markdown;
    if (stale) {
      console.error(`${OUT_REL} is missing or stale. Run node tools/sound-sources.mjs`);
      process.exitCode = 1;
    } else {
      console.log(
        `sound-sources: ok (${counts.sounds} sounds, ${counts.cited} clean/cited, ${counts.uncited} open, ${notRecorded.length} sources with unrecorded fields)`
      );
    }
  } else {
    writeFileSync(full, report.markdown, 'utf8');
    console.log(
      `sound-sources: wrote ${OUT_REL} (${counts.sounds} sounds, ${counts.cited} clean/cited, ${counts.uncited} open)`
    );
    if (notRecorded.length) {
      console.log(`not recorded (${notRecorded.length} source entries):`);
      for (const item of notRecorded) {
        console.log(`  - ${item.id}: missing ${item.missing.join(', ')}`);
      }
    }
  }
}
