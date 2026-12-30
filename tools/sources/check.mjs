// Offline audit. Never execute a fitter or open the recordings.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkPages, writePages } from './pages.mjs';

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
 */

const root = fileURLToPath(new URL('../../', import.meta.url));
/** @param {string} file */
const read = file => readFileSync(join(root, file), 'utf8');
/** @returns {SourceLedger} */
export function ledger() {
  return { sources: JSON.parse(read('tools/sources/sources.json')), ...JSON.parse(read('tools/sources/uses.json')) };
}

/** @param {string} dir @returns {Generator<string>} */
function* files(dir) {
  for (const item of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = dir + '/' + item.name;
    if (item.isDirectory()) {
      if (rel !== 'tools/sources' && !item.name.startsWith('.')) yield* files(rel);
    } else if (item.isFile()) yield rel;
  }
}

/** @param {unknown} s @returns {s is string} */
const present = s => typeof s === 'string' && s.trim().length > 0;
/**
 * @template {{ id: string }} T
 * @param {T[]} list
 * @param {string} label
 * @param {string[]} errors
 * @returns {Map<string, T>}
 */
const indexed = (list, label, errors) => {
  /** @type {Map<string, T>} */
  const map = new Map();
  for (const item of list) {
    if (!present(item.id) || map.has(item.id)) errors.push(label + ' missing or duplicate id ' + item.id);
    map.set(item.id, item);
  }
  return map;
};

/** @param {SourceLedger} data @returns {string[]} */
export function validate({ sources, uses, redo }) {
  /** @type {string[]} */
  const errors = [];
  const src = indexed(sources, 'source', errors);
  const rows = indexed(uses, 'use', errors);
  const jobs = indexed(redo, 'redo', errors);
  /** @param {string} id @param {Map<string, unknown>} map @param {string} from */
  const need = (id, map, from) => {
    if (!map.has(id)) errors.push(from + ' missing id ' + id);
  };
  for (const s of sources) {
    for (const key of ['title','maker','year','page','doi','license','licenseAt','note']) {
      if (!present(s[key])) errors.push(s.id + ' missing ' + key);
    }
    if (!Array.isArray(s.folders) || !['open','own terms','unknown','not open'].includes(s.verdict))
      errors.push(s.id + ' invalid source');
    if (s.verdict === 'open' && /^unknown/i.test(s.license)) errors.push(s.id + ' unknown license marked open');
  }
  /** @type {Map<string, number>} */
  const lengths = new Map();
  /** @type {Set<string>} */
  const outputs = new Set();
  /** @type {Set<string>} */
  const instruments = new Set();
  for (const u of uses) {
    if (![u.name,u.tool,u.learned,u.group].every(present) || !Array.isArray(u.sources) ||
        !u.evidence?.length || !u.output?.length || !['clean','own terms','unknown','must be redone'].includes(u.verdict))
      errors.push(u.id + ' incomplete use');
    if (u.via) need(u.via, rows, u.id);
    for (const ref of u.evidence || []) {
      if (/^[a-f0-9]{7,40}$/.test(ref)) continue;
      const match = ref.match(/^(.+):(\d+)$/);
      if (!match || !match[1] || !match[2] || !existsSync(join(root, match[1]))) {
        errors.push(u.id + ' missing evidence ' + ref);
        continue;
      }
      const [, relPath, line] = match;
      let len = lengths.get(relPath);
      if (len === undefined) { len = read(relPath).trimEnd().split('\n').length; lengths.set(relPath, len); }
      if (+line < 1 || +line > len) errors.push(u.id + ' bad line ' + ref);
    }
    for (const s of [...(u.sources || []), ...(u.direct || [])]) {
      need(s, src, u.id);
      const permitted = u.verdict === 'own terms' && s === 'phil' &&
        src.get(s)?.verdict === 'own terms' && src.get(s)?.terms_read === true;
      if (['clean','own terms'].includes(u.verdict) && !permitted && src.get(s)?.verdict !== 'open') errors.push(u.id + ' unapproved source ' + s);
    }
    for (const f of u.output || []) {
      if (!existsSync(join(root, f))) errors.push(u.id + ' missing output ' + f);
      if (!u.via) outputs.add(f);
    }
    if (u.instrument) {
      if (instruments.has(u.instrument) || !existsSync(join(root, u.instrument)))
        errors.push(u.id + ' duplicate or absent instrument ' + u.instrument);
      instruments.add(u.instrument);
    }
    if (u.verdict === 'must be redone' && (!u.redo?.length || !u.replacements?.length)) errors.push(u.id + ' missing redo');
    for (const id of u.redo || []) need(id, jobs, u.id);
    if (u.allowCommercial && (u.group !== 'Evaluation' || !['listen','judge'].includes(u.allowCommercial)))
      errors.push(u.id + ' invalid commercial exception');
  }
  for (const row of [...redo, ...uses]) {
    if (jobs.has(row.id) && (!present(row.needed) || !row.replacements?.length)) errors.push(row.id + ' incomplete redo');
    for (const id of row.replacements || []) {
      const s = src.get(id);
      if (s?.verdict !== 'open' || !s.files) errors.push(row.id + ' needs open local replacement ' + id);
    }
  }
  for (const f of files('ui/spl/instruments')) {
    if (f.endsWith('.spl') && !instruments.has(f)) errors.push('missing instrument ' + f);
  }
  for (let n = 0; n <= 128; n++) need('gm-' + n, rows, 'GM');
  for (let n = 35; n <= 81; n++) need('drum-' + n, rows, 'kit');
  /** @type {{ models: { id: number }[] }} */
  const fitted = JSON.parse(read('tools/model_lab/fitted_models.json'));
  for (const model of fitted.models)
    need('phys-' + model.id, rows, 'ROM fits');
  for (const id of ['SHOUT','SYRINX','MACHINE','gestures','guess','touch','sung','choir']) need(id, rows, 'shared');
  const required = ['ui/fit-references.js','ui/samples.wav','ui/tables.wav','src/stellate88/GestureFit.h',
    'tools/sing/plan/lengths.json','tools/sing/phrasing/habits.json','tools/sing/learned/height-men.json',
    'tools/sing/learned/height-women.json','tools/fit/radiation.json','tools/model_lab/fitted_models.json',
    ...['VoxRealDurs.h','VoxV3Bands.h','SungData.h','SungCons.h','TuttiRecord.inc','SingerHabits.inc',
      'AcousticFitTables.h','FitTables.h','WoodTables.h','RadiationTables.h','StruckTables.h','StruckKeysTables.inc',
      'GuitarTables.h','PianoProfiles.h'].map(f => 'src/stellate88/' + f)];
  for (const dir of ['ui','tools','instruments']) for (const f of files(dir)) {
    // Rack topology, drawer indexes and a piano mesh contain no audio or weights.
    if (f === 'ui/os/core/rack-net.js' || f === 'ui/table/things/piano/case.bin' ||
        /^ui\/drawers\/(genres|kits|ops|patches|studies)\.bin$/.test(f)) continue;
    if (/\.(?:bin|onnx|pt|pth|npz|safetensors|tflite|weights|npy)$|(?:-net\.js|weights\.(?:json|js)|\/fit\.json)$|\/fitted\/.*\.json$/i.test(f))
      required.push(f);
  }
  for (const f of required) if (!outputs.has(f)) errors.push('missing artifact ' + f);
  /** @type {Map<string, { count: number; size: number }>} */
  const totals = new Map();
  /** @type {Set<string>} */
  const paths = new Set();
  for (const line of read('tools/sources/files.tsv').trimEnd().split('\n').slice(1)) {
    const [id = '', bytes = '', hash = '', relPath = ''] = line.split('\t');
    need(id, src, relPath);
    if (!/^\d+$/.test(bytes) || !/^[a-f0-9]{64}$/.test(hash) || !relPath || paths.has(relPath))
      errors.push('bad inventory entry ' + relPath);
    paths.add(relPath);
    const t = totals.get(id) || { count: 0, size: 0 };
    t.count++; t.size += Number(bytes); totals.set(id, t);
  }
  for (const s of sources) {
    const t = totals.get(s.id);
    if ((t?.size ?? null) !== s.bytes || (t?.count ?? 0) !== s.files) errors.push('inventory mismatch ' + s.id);
  }
  return errors;
}

// Literal paths and known indirect readers. An exception only covers a named
// evaluation reader. A call from a fitter remains a separate violation.
/** @param {string} file @param {string} code @param {Pick<UseEntry, 'group' | 'tool' | 'allowCommercial'>[]} uses @returns {string[]} */
export function scan(file, code, uses) {
  /** @param {string} role */
  const allowed = role => uses.some(u => u.group === 'Evaluation' && u.tool === file && u.allowCommercial === role);
  /** @type {string[]} */
  const findings = [];
  const lines = code.split('\n');
  const training = /(?:fit|train|learn|calibrat)/i.test(file) || /\b(?:fit|train|learn)\s*\(/.test(code);
  const learnBlock = code.match(/export const LEARN\s*=\s*\[([\s\S]*?)\];/)?.[1];
  if (learnBlock && /\b(?:GB|LOGIC|JUDGE|MAC|solo|logic)\b/.test(learnBlock))
    findings.push(file + ' judge path in LEARN');
  lines.forEach((line, i) => {
    if (/^\s*(?:#|\/\/|\*)/.test(line)) return;
    /** @param {string} reason */
    const warn = reason => findings.push(file + ':' + (i+1) + ' ' + reason);
    if (/GarageBand[/\\]|Logic(?: Pro)?[/\\](?:EXS|Sampler)|Application Support[/\\]Logic|EXS Factory Samples|Sampler Files|Apple Loops|Jam Pack|Sample CDs?[/\\]|Kontakt (?:Factory|Library)|Spitfire Audio/i.test(line)) {
      if (file === 'tools/fit/guess_sources.mjs' && allowed('judge') && line.startsWith('export const MAC =')) return;
      if (file === 'tools/model_lab/heard.py' && allowed('listen') && /^(APPLE|LOGIC) = /.test(line)) return;
      if (!training && (allowed('judge') || allowed('listen'))) return;
      warn('commercial sample path');
    }
    const listeningTrial = file === 'tools/model_lab/listen_session.py' && allowed('listen') && line.includes('R = H.index(name)');
    if (/(?:\.library_(?:index|load)\s*\(|from (?:model_lab\.)?heard import .*library_)/.test(line) ||
        (training && !listeningTrial && /(?:from heard import|\b(?:heard|H)\.(?:index|load|notes|recordings)\()/.test(line)))
      warn('installed sampler reader reachable from fitting tools');
    if (/\b(?:learn|train|fit)\(.*(?:JUDGE|kept\(['"]judge)|\bLEARN\.push\(.*(?:JUDGE|GB|LOGIC)/.test(line))
      warn('judge material fed to training');
  });
  return findings;
}

/** @param {UseEntry[]} uses */
export function commercialPaths(uses) {
  /** @type {string[]} */
  const errors = [];
  for (const f of files('tools')) {
    if (/\.(?:py|[cm]?js|ts|sh|mm|cpp|cc|h|rs)$/.test(f)) errors.push(...scan(f, read(f), uses));
  }
  return errors;
}

/** @param {unknown} t */
const esc = t => String(t).replaceAll('|', '&#124;').replaceAll('\n', ' ');
/** @param {string} name @param {string} page */
const link = (name, page) => page.startsWith('http') ? '[' + esc(name) + '](' + page + ')' : esc(name);
/** @param {SourceLedger} data @returns {string} */
export function document({ sources, uses, redo }) {
  const byId = new Map(sources.map(s => [s.id,s]));
  /** @param {string[]} ids */
  const refs = ids => ids.map(id => {
    const s = byId.get(id);
    return s ? link(id, s.page) + ' (' + esc(s.license) + ')' : id;
  }).join(', ') || 'No recording identified';
  const lines = [
    '# Sound sources', '',
    'Generated by `node tools/sources/check.mjs --write` from the [sources](../tools/sources/sources.json) and [uses](../tools/sources/uses.json).',
    '', 'Read each row as a specific fit. Shared player and gesture settings apply across instruments, even those with clean body fits. General MIDI numbers start at zero. The optional GM sample card, BUILT graphs and neural cards have separate rows.',
    '', '**Clean** means the identified inputs meet the study rule or the row describes synthesis alone. **Own terms** identifies the authorized Philharmonia recordings, open to measure, not to redistribute. **Unknown** means evidence is missing. **Must be redone** includes indirect inputs and custom terms outside the approved list. This is a provenance decision. CC BY-SA requires share-alike. No recording rights are inferred from software licenses.',
    '', 'The 318-WAV study was followed by a second CD pass. The cello radiation file was removed in ee80a2239. The [open wind study](../tools/model_lab/open_winds.md) compares replacement settings for brass, saxophones and double reeds. The [current audit](../tools/model_lab/wind_round4.md) retains all 40 CD settings as open work. Closed material means commercial sample CDs or installed libraries. Its [test results](../tools/model_lab/wind_results.csv) separate recorded solo notes from estimates. All nine [historical pluck fits](../tools/pluck/pluck_round3.md) retain installed GarageBand inputs. Neither experimental refit supplies the current settings. The recording picker compares measured profiles from factory model renders and study recordings; its auto-choice thresholds in ui/fit-guess.js were tuned on 684 Mac library trials.',
    '', '## Rebuild order', '', 'Ranked by how much of the sound comes from the input, with dependent builds last. Commands are future steps after the stated gaps are filled.',
    '', '| Priority | Work | Open material on disk | Command or missing step |','|---|---|---|---|'];
  redo.forEach((r,i) => lines.push('| '+(i+1)+' | '+r.id+' | '+refs(r.replacements)+' | '+esc(r.needed)+' |'));
  lines.push('', '## Unresolved', '', [...new Set(uses.filter(u => u.verdict === 'unknown' && !u.via).map(u => u.name))].join(', ')+'.',
    '', 'The Apple listening catalog alone does not establish training. The historical pluck fitter called the sampler index and decoder. The current reader has neither call. Pan pipes, shakuhachi and bagpipe still lack a saved input manifest for their extra wind targets. Archive tags on local crowd and English horn files do not establish use or rights.',
    '', '## Reading the inventory', '', 'Paths in [file sizes and SHA-256](../tools/sources/files.tsv) start at `../stellate-ref`. Archives are hashed as stored. Folder contents include unused and held-out material. Historical training splits can differ. Zero files means no inventoried local original. See the source register for attribution and the JSON for folder names and DOIs.',
    '', 'The checker scans literal paths and known reader calls. It cannot identify arbitrary folders supplied at runtime. It writes this report before returning any path violations.');
  const groups = [...new Set(['Shared','Cards','Voice','Wild and hands','SPL','General MIDI','GM kit', ...uses.map(u => u.group)])];
  lines.push('', [...groups,'Source register'].map(g => '['+g+'](#'+g.toLowerCase().replaceAll(' ','-')+')').join(' · '));
  for (const group of groups) {
    lines.push('', '## '+group, '', '| Sound | What was learned | Sources and licenses | Verdict | Evidence |','|---|---|---|---|---|');
    for (const u of uses.filter(u => u.group === group)) {
      const evidence = u.evidence.map(e => {
        const m = e.match(/^(.+):(\d+)$/);
        return m ? '['+e+'](../'+m[1]+'#L'+m[2]+')' : '`'+e+'`';
      }).join(', ');
      const verdict = u.verdict + (u.redo ? ' (' + u.redo.join(', ') + ')' : '');
      lines.push('| '+esc(u.name)+' | '+esc(u.learned)+' | '+refs(u.sources)+' | '+verdict+' | '+evidence+' |');
    }
  }
  lines.push('', '## Source register', '', '| ID | Source | Maker | Year | Terms | Where stated | Verdict | Files |','|---|---|---|---|---|---|---|---|');
  for (const s of sources) lines.push('| '+[s.id,link(s.title,s.page),s.maker,s.year,s.license,s.licenseAt,s.verdict,s.files].map(esc).join(' | ')+' |');
  return lines.join('\n')+'\n';
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const data = ledger(), errors = validate(data);
  const doc = 'docs/SOUND-SOURCES.md';
  if (!errors.length) {
    const content = document(data);
    if (process.argv.includes('--write')) {
      writeFileSync(join(root,doc),content);
      writePages(data);
    } else {
      if (!existsSync(join(root,doc)) || read(doc) !== content) errors.push('stale report, run with --write');
      errors.push(...checkPages(data));
    }
  }
  errors.push(...commercialPaths(data.uses));
  console.log(data.sources.length + ' sources, ' + data.uses.length + ' uses, ' + errors.length + ' problems');
  for (const error of errors) console.error(error);
  if (errors.length) process.exitCode = 1;
}
