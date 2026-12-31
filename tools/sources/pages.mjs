// Generate per-instrument provenance/source Markdown pages under ui/docs/sources/<id>.md
// plus ui/docs/sources/index.md for every instrument in kits/instrument-kit/instruments.json.
//   node tools/sources/pages.mjs --write
//   node tools/sources/pages.mjs --check
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = join(root, 'ui/docs/sources');

/** @param {string} rel */
const read = rel => readFileSync(join(root, rel), 'utf8');
/** @param {unknown} v */
const esc = v => String(v ?? '').replaceAll('|', '&#124;').replaceAll('\n', ' ');
/** @param {string} label @param {string} url */
const link = (label, url) => (typeof url === 'string' && url.startsWith('http') ? `[${esc(label)}](${url})` : esc(label));

/** @param {string} id */
function titleOf(id) {
  if (id === 'tap-shoes') return 'Tap shoes';
  return id.split('-').map(w => (w === 'gm' ? 'GM' : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}

/**
 * @typedef {{
 *   id: string;
 *   title: string;
 *   page?: string;
 *   doi?: string;
 *   maker?: string;
 *   license?: string;
 *   verdict?: string;
 *   note?: string;
 * }} SourceEntry
 * @typedef {{
 *   id: string;
 *   instrument?: string;
 *   via?: string;
 *   verdict?: string;
 *   learned?: string;
 *   tool?: string;
 *   sources?: string[];
 *   direct?: string[];
 *   redo?: string[];
 *   output?: string[];
 *   evidence?: string[];
 * }} SourceUse
 * @typedef {{
 *   id: string;
 *   needed?: string;
 *   replacements?: string[];
 * }} SourceRedo
 * @typedef {{ sources: SourceEntry[]; uses: SourceUse[]; redo: SourceRedo[] }} SourceLedger
 */

// Keep product names in the source register. The instrument pages describe the material.
const equipmentSources = new Map([
  ['gb', 'Bundled sampler files'],
  ['greg', 'Electric piano recordings'],
  ['martin', 'Steel-string guitar recordings'],
]);

/** @returns {SourceLedger} */
export function loadLedger() {
  const usesData = JSON.parse(read('tools/sources/uses.json'));
  return {
    sources: JSON.parse(read('tools/sources/sources.json')),
    uses: usesData.uses,
    redo: usesData.redo,
  };
}

/** @returns {string[]} */
export function instrumentIds() {
  return JSON.parse(read('kits/instrument-kit/instruments.json'));
}

/**
 * @param {SourceUse} use
 * @param {Map<string, SourceUse>} usesById
 * @returns {SourceUse[]}
 */
function viaChain(use, usesById) {
  /** @type {SourceUse[]} */
  const out = [];
  const seen = new Set([use.id]);
  let cur = use.via;
  while (cur && !seen.has(cur) && usesById.has(cur)) {
    seen.add(cur);
    const next = usesById.get(cur);
    if (!next) break;
    out.push(next);
    cur = next.via;
  }
  return out;
}

/**
 * @param {string} id
 * @param {SourceLedger} data
 * @param {Map<string, SourceEntry>} srcById
 * @param {Map<string, SourceUse>} usesById
 * @param {Map<string, SourceRedo>} redoById
 * @returns {string}
 */
function renderInstrumentPage(id, data, srcById, usesById, redoById) {
  const use = usesById.get('spl-' + id) || data.uses.find(u => u.instrument === `ui/spl/instruments/${id}.spl`);
  const title = titleOf(id);
  const lines = [
    `# ${title} — Sources`,
    '',
    `[All instrument sources](index.md) · Instrument ID: \`${id}\``,
    '',
  ];
  if (!use) {
    lines.push('No provenance entry found in `tools/sources/uses.json` for this instrument.');
    return lines.join('\n') + '\n';
  }
  const chain = viaChain(use, usesById);
  const sourceIds = [...new Set([
    ...(use.sources || []),
    ...(use.direct || []),
    ...chain.flatMap(u => [...(u.sources || []), ...(u.direct || [])]),
  ])];
  const srcRows = sourceIds.map(sid => srcById.get(sid)).filter(/** @returns {s is SourceEntry} */ s => !!s);

  lines.push(
    `- **Verdict:** \`${use.verdict}\``,
    `- **What was learned:** ${esc(use.learned)}`,
    `- **Tool / pipeline:** \`${esc(use.tool)}\``,
  );
  if (use.via) lines.push(`- **Inherited from:** \`${chain.map(u => u.id).join('` → `')}\``);
  if (use.instrument) lines.push(`- **Definition:** \`${use.instrument}\``);
  lines.push('');

  lines.push('## Sources and licenses', '');
  if (!srcRows.length) {
    lines.push(use.verdict === 'unknown' ? 'The recording source is undocumented.'
      : 'Synthesis / physical model alone — no external recording identified in this row.', '');
  } else {
    lines.push('| ID | Source | Maker | License | Verdict | Notes |', '| --- | --- | --- | --- | --- | --- |');
    for (const s of srcRows) {
      const title = equipmentSources.get(s.id) || s.title;
      const maker = s.id === 'gb' ? 'See source register' : s.maker;
      const ref = link(title, s.page || '') + (s.doi && s.doi !== 'unknown' ? ` (DOI: \`${esc(s.doi)}\`)` : '');
      lines.push(`| \`${s.id}\` | ${ref} | ${esc(maker)} | ${esc(s.license)} | \`${esc(s.verdict)}\` | ${esc(s.note)} |`);
    }
    lines.push('');
  }

  if (use.redo?.length) {
    lines.push('## Rebuild / replacement status', '');
    for (const rid of use.redo) {
      const r = redoById.get(rid);
      if (r) {
        const repl = (r.replacements || []).map((/** @type {string} */ sid) => {
          const s = srcById.get(sid);
          return s ? `${link(sid, s.page || '')} (${esc(s.license)})` : sid;
        }).join(', ');
        lines.push(`- **${esc(rid)}:** ${esc(r.needed)}${repl ? ` Open replacements: ${repl}.` : ''}`);
      } else {
        lines.push(`- **${esc(rid)}**`);
      }
    }
    lines.push('');
  }

  lines.push('## Outputs', '');
  for (const out of use.output || []) lines.push(`- \`${out}\``);
  lines.push('', '## Evidence', '');
  for (const ev of use.evidence || []) lines.push(`- \`${ev}\``);
  lines.push(
    '',
    '## Shared layer note',
    '',
    'Shared player and gesture measurements (`touch`, `gestures`, `wind-player`, `guess`) apply across instruments even when an individual body fit is clean. See [Sound sources index](index.md) and `docs/SOUND-SOURCES.md` for full repository provenance.',
    '',
    'Generated by `node tools/sources/pages.mjs --write` from `tools/sources/sources.json`, `tools/sources/uses.json`, and `kits/instrument-kit/instruments.json`.',
  );
  return lines.join('\n') + '\n';
}

/**
 * @param {SourceLedger} [data]
 * @param {string[]} [ids]
 * @returns {Map<string, string>} map of relative filename under ui/docs/sources/ -> Markdown content
 */
export function generatePages(data = loadLedger(), ids = instrumentIds()) {
  const srcById = new Map(data.sources.map(s => [s.id, s]));
  const usesById = new Map(data.uses.map(u => [u.id, u]));
  const redoById = new Map(data.redo.map(r => [r.id, r]));
  /** @type {Map<string, string>} */
  const pages = new Map();

  /** @type {Record<string, { id: string, title: string, sources: string, learned: string }[]>} */
  const byVerdict = { clean: [], 'own terms': [], unknown: [], 'must be redone': [] };

  for (const id of ids) {
    pages.set(`${id}.md`, renderInstrumentPage(id, data, srcById, usesById, redoById));
    const use = usesById.get('spl-' + id) || data.uses.find(u => u.instrument === `ui/spl/instruments/${id}.spl`);
    const v = use?.verdict || 'unknown';
    (byVerdict[v] ||= []).push({
      id,
      title: titleOf(id),
      sources: (use?.sources || []).join(', ') || 'none',
      learned: use?.learned || 'No entry',
    });
  }

  const index = [
    '# Instrument Sources',
    '',
    `Generated by \`node tools/sources/pages.mjs --write\` for all ${ids.length} modeled instruments listed in \`kits/instrument-kit/instruments.json\`.`,
    '',
    'Each page summarizes the provenance verdict, recorded sources, licenses, pipeline tools, outputs, and evidence recorded in `tools/sources/sources.json` and `tools/sources/uses.json`.',
    '',
    '| Verdict | Count |',
    '| --- | --- |',
  ];
  for (const v of ['clean', 'own terms', 'unknown', 'must be redone']) {
    index.push(`| \`${v}\` | ${(byVerdict[v] || []).length} |`);
  }
  for (const v of ['clean', 'own terms', 'unknown', 'must be redone']) {
    const rows = (byVerdict[v] || []).sort((a, b) => a.id.localeCompare(b.id));
    if (!rows.length) continue;
    index.push('', `## ${v}`, '', '| Instrument | Sources | What was learned |', '| --- | --- | --- |');
    for (const r of rows) {
      index.push(`| [${esc(r.title)}](${r.id}.md) | ${esc(r.sources)} | ${esc(r.learned)} |`);
    }
  }
  index.push('');
  pages.set('index.md', index.join('\n'));
  return pages;
}

/**
 * @param {SourceLedger} [data]
 * @param {string[]} [ids]
 * @returns {string[]}
 */
export function checkPages(data = loadLedger(), ids = instrumentIds()) {
  const expected = generatePages(data, ids);
  const errors = [];
  if (!existsSync(outDir)) {
    return ['missing ui/docs/sources/ directory; run node tools/sources/pages.mjs --write'];
  }
  for (const [name, content] of expected.entries()) {
    const full = join(outDir, name);
    if (!existsSync(full)) errors.push(`missing ui/docs/sources/${name}`);
    else if (readFileSync(full, 'utf8') !== content) errors.push(`stale ui/docs/sources/${name}`);
  }
  for (const existing of readdirSync(outDir)) {
    if (existing.endsWith('.md') && !expected.has(existing)) {
      errors.push(`unexpected extra file ui/docs/sources/${existing}`);
    }
  }
  return errors;
}

/**
 * @param {SourceLedger} [data]
 * @param {string[]} [ids]
 */
export function writePages(data = loadLedger(), ids = instrumentIds()) {
  const pages = generatePages(data, ids);
  mkdirSync(outDir, { recursive: true });
  for (const [name, content] of pages.entries()) {
    writeFileSync(join(outDir, name), content);
  }
  return pages.size;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const data = loadLedger();
  const ids = instrumentIds();
  if (process.argv.includes('--write')) {
    const n = writePages(data, ids);
    console.log(`wrote ${n} source pages (${ids.length} instruments + index) to ui/docs/sources/`);
  } else {
    const errors = checkPages(data, ids);
    console.log(`${ids.length} instruments checked, ${errors.length} source page problems`);
    for (const err of errors) console.error(err);
    if (errors.length) process.exitCode = 1;
  }
}
