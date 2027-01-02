// node tools/manual/claims.mjs [--list] [chapter.md ...]
// Prose has no grammar for references. Fail on checkable claims and print
// ambiguous ones separately, with their locations, for the next reading.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import keymaps from '../../ui/keymaps.js';
import { facts, json, root } from './facts.mjs';
import { missing, screens } from './steps.mjs';
import { labels, songSubmenus, topViews, uiMenus } from './labels.mjs';

/** @param {string} path @returns {string} */
const read = path => readFileSync(resolve(root, path), 'utf8');
/** @param {string} dir @param {string} ext @returns {string[]} */
const filesIn = (dir, ext) => readdirSync(resolve(root, dir))
  .filter(name => name.endsWith(ext)).sort().map(name => dir + '/' + name);
const guide = 'docs/handbook/';
export function chapters() {
  const notes = [...read(guide + 'contents.md').matchAll(/\]\(\.\.\/([^#)]+\.md)(?:#[^)]*)?\)/g)];
  return new Set([
    ...filesIn('ui/docs', '.md'),
    ...filesIn('ui/docs/ref', '.md'),
    'docs/KITS.md',
    ...filesIn('docs/handbook', '.md'),
    ...notes.map(m => 'docs/' + (m[1] || '')),
  ]);
}
/** @param {string} s @returns {string} */
const combo = s => s.toLowerCase().replace(/command|control|ctrl/g, 'cmd').replace(/return/g, 'enter')
  .replace(/escape/g, 'esc').split(/[-+]/).sort().join('+');
const numbers = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
/** @param {string} s @returns {number} */
const number = s => numbers.includes(s.toLowerCase()) ? numbers.indexOf(s.toLowerCase()) : Number(s.replaceAll(',', ''));
const amount = '(\\d+(?:,\\d{3})*|' + numbers.join('|') + ')';

/**
 * @typedef {{ id: string, spl?: boolean, keys?: string[], range?: { min: number, max: number }, args: [string, unknown][] }} ClaimCommand
 * @typedef {{ name: string }} NamedItem
 * @typedef {{ kind: string, name?: string }} PresetItem
 * @typedef {{ name: string, folder: string }} LabPreset
 * @typedef {{ models: unknown[] }} ModelKind
 * @typedef {{ key: string, hi: number }} LimitField
 * @typedef {{ id: string }} TabletopThing
 * @typedef {{ source?: string }} GmEntry
 */

export async function checker() {
  const { commands, tables, M, w, schema, repl } = await facts();
  await import('../../ui/kit/genre-picks.js');
  /** @type {{ cmd: string }[]} */
  const replItems = repl;
  const short = new Set(replItems.map(r => r.cmd));
  /** @type {ClaimCommand[]} */
  const cmdList = commands;
  const ids = new Set(cmdList.map(c => c.id));
  /** @type {Map<string, { min: number, max: number }>} */
  const ranges = new Map();
  for (const c of cmdList) if (c.range) ranges.set(c.id, c.range);
  const hybrids = new Set(filesIn('ui/spl/instruments/hybrids', '.spl')
    .map(path => (path.split('/').at(-1) || '').slice(0, -4)));
  const argumentsOf = new Map(cmdList.filter(c => c.spl).map(c => [c.id, new Set(c.args.map(([key]) => key))]));
  const families = new Set(cmdList.map(c => c.id.split('.')[0] || ''));
  const keys = new Set([...cmdList.flatMap(c => c.keys || []), ...Object.values(keymaps.PRESETS.stellate)].map(combo));
  const menus = new Set(uiMenus);
  /** @type {Record<string, string>} */
  const menuJson = json('ui/os/menus.json');
  for (const [id, path] of Object.entries(menuJson)) {
    if (!ids.has(id)) continue;
    const parts = path.split(' > ');
    while (parts.length) { menus.add(parts.join(' > ')); parts.pop(); }
  }
  // Song-menu items that only exist inside a submenu (not standalone buttons elsewhere).
  /** @type {Set<string>} */
  const submenuOnly = new Set(['Save as disk', 'Compose…', 'Export…', 'New piano piece…', 'Bounce song', 'Bounce options…', 'Copy link']);
  /** @type {Map<string, RegExp>} */
  const submenuPatterns = new Map();
  for (const [child] of songSubmenus) {
    const escaped = child.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    submenuPatterns.set(child, new RegExp('\\*\\*' + escaped + '\\*\\*'));
  }
  /** @type {Record<string, unknown[]>} */
  const shelves = json('ui/library-index.json');
  /** @type {Map<string, PresetItem[]>} */
  const presets = new Map();
  /** @type {PresetItem[]} */
  const presetItems = json('ui/presets/library.json').items;
  for (const p of presetItems) {
    const list = presets.get(p.kind) || [];
    list.push(p);
    presets.set(p.kind, list);
  }
  /** @type {Record<string, ModelKind>} */
  const modelKinds = M.KINDS;
  const models = Object.values(modelKinds);
  // The browsing pane adds the manual after the sound and command shelves.
  const shelfNames = new Set([...read('ui/library-source.js').matchAll(/\bshelf\('([a-z]+)'/g)].map(m => m[1] || ''));
  const dock = read('ui/daw-dock.js').match(/const list = \[(.+?)\]\.filter\(Boolean\)/)?.[1] || '';
  const tabs = [...dock.matchAll(/(phone && )?\['(\w+)',/g)];
  const gm = w.S88GmTable;
  // The site is published separately. The manual describes the products in the app.
  /** @type {Record<string, { kind: string }>} */
  const productsMap = json('products/products.json').products;
  const owners = Object.entries(productsMap);
  /** @type {NamedItem[]} */
  const insertItems = tables.inserts.items;
  /** @type {NamedItem[]} */
  const filterItems = tables.filters.items;
  /** @type {Record<string, number>} */
  const counts = {
    products: owners.filter(([id, p]) => id !== 'site' && p.kind === 'product').length,
    'shared parts': owners.filter(([, p]) => p.kind === 'shared').length,
    'general midi programs': gm.entries.length,
    shelves: shelfNames.size, singers: M.SINGERS.length, 'effect labs': insertItems.filter(i => i.name.endsWith('LAB')).length,
    genres: json('ui/genres.json').genres.length, 'genre groups': w.S88GenrePicks.SHELVES.length,
    'room bodies': new Set(json('ui/table/gm-room.json').things).size, 'model families': models.length,
    'operator models': models.reduce((sum, k) => sum + k.models.length, 0),
    'hand percussion models': M.KINDS.HAND.models.length, 'wild models': M.KINDS.WILD.models.length,
    'filter models': filterItems.filter(i => i.name !== 'OFF').length,
    'insert types': insertItems.length, 'drum models': tables.drums.items.length,
    'chord qualities': tables.chords.items.length, 'lfo shapes': tables.lfo.items.length,
    'oscillator waves': tables.waves.items.length, 'operator algorithms': tables.algorithms.items.length,
    'drum kits': (presets.get('kits') || []).length, 'room slots': w.S88Tabletop.MOST,
    ...Object.fromEntries(['tunings', 'scales', 'mangles', 'articulations'].map(k => [k, tables[k].items.length])),
    ...Object.fromEntries(['racks', 'studios', 'songs', 'pictures', 'wipes', 'tutorials'].map(k => [k, (shelves[k] || []).length])),
  };
  const totals = new RegExp('\\b' + amount + ' (?:unique |different )?(' + Object.keys(counts).join('|') + ')\\b', 'gi');
  const { song: { fields: song }, section: { fields: section }, track: { fields: track },
    pattern: { fields: pattern }, note: { fields: note } } = schema;
  /** @type {LimitField[]} */
  const limitFields = w.S88Limits.FIELDS;
  /** @type {Record<string, number>} */
  const limits = {
    swing: song.swing.max, 'points in the tempo curve': song.tempo.max, scenes: song.scenes.max,
    'sections in the arrangement': song.sections.max, 'automation curves': song.automation.max,
    'bars in one pass of a section': section.bars.max, 'repeats of a section': section.repeat.max,
    'pattern or scene name': Math.min(pattern.name.max, schema.scene.fields.name.max),
    'patterns in a track': track.patterns.max, 'steps in a pattern': pattern.len.max,
    'notes in a pattern': pattern.notes.max, keys: note.n.max, velocity: note.v.max,
    'length of a note': note.l.max, 'repeats of a note': note.r.max, 'mangles in a pattern': pattern.mangles.max,
    'lanes in a pattern': pattern.lanes.max, 'subs in a pattern': pattern.subs.max, 'chord sequences': song.progs.max,
    'paths in the library of a song': song.paths.max, 'wave cubes drawn in a song': song.tables.max,
    'cubes recorded in a song': song.cubes.max, 'clips on an audio track': track.clips.max,
    'comps on an audio track': track.comps.max, 'key zones': song.zones.max, 'ports out': track.midiPort.max,
    'lyric of a track': track.lyric.max, 'syllable on a note': note.w.max, 'sounds of a syllable': note.ph.max,
    ...Object.fromEntries(limitFields.map(f => [f.key, f.hi])),
    tempo: M.BPM_MAX, 'points in a drawn envelope': M.MSEG_MAX, 'frames in a wave cube': M.MAX_TABLE_FRAMES,
    'frames in a recorded wave cube': M.MAX_CARD_FRAMES, 'operators in a sound': limitFields.find(f => f.key === 'slots')?.hi ?? 0,
    buses: M.MAX_BUSES, routes: M.MAX_ROUTES, 'pads on a drum track': M.MAX_PADS,
    'extra sounds on a track': M.MAX_SOUNDS, 'mangles in an operator': M.MAX_OP_MANGLES, 'controls of an insert': M.INSERT_CAPACITY,
  };
  const types = new Set(insertItems.map(i => i.name));
  /** @type {TabletopThing[]} */
  const tabletopThings = w.S88Tabletop.THINGS;
  const bodies = new Set(tabletopThings.map(t => t.id));
  /** @type {Record<string, RegExp | undefined>} */
  const screenMap = screens;
  /** @type {Record<string, LabPreset[] | undefined>} */
  const labBank = M.labBank;
  /** @type {Record<string, number>} */
  const opCost = M.OP_COST;

  /** @param {string} file @param {string} text @returns {{ errors: string[], review: string[] }} */
  return (file, text) => {
    /** @type {string[]} */
    const errors = [];
    /** @type {string[]} */
    const review = [];
    const ref = file.startsWith('ui/docs/ref/');
    const manual = !ref && file.startsWith('ui/docs/');
    const page = file.split('/').at(-1) || '';
    const strict = manual || file.startsWith(guide);
    const lab = labBank[page.slice(0, -3).toUpperCase()];
    if (strict || ref) {
      if (manual && !screenMap[page]) errors.push('1 missing screen for ' + page);
      errors.push(...missing(text, ref ? 'ref/' + page : page, menus));
    }
    /** @type {Set<string>} */
    const listed = new Set();
    /** @type {Set<string>} */
    const aliases = new Set();
    /** @type {Set<string>} */
    const seenViews = new Set();
    let fence = '', n = 0, shelfTable = false, songMenuTable = false;
    /** @param {string} s @param {boolean} [hard] */
    const issue = (s, hard = true) => (hard ? errors : review).push(n + ' ' + s);
    /** @param {string} what @param {string} value @param {number} actual */
    const expect = (what, value, actual) => {
      if (number(value) !== actual) issue(what + ': found ' + value + ', expected ' + actual);
    };
    for (const raw of text.split('\n')) {
      ++n;
      if (/^\s*(?:```|~~~)/.test(raw)) { fence = fence ? '' : raw.trim(); continue; }
      if (/^\x60{3}repl\b/.test(fence)) {
        const word = /^([a-zA-Z][\w.]*|=)(?:\s|$)/.exec(raw)?.[1];
        const alias = /^alias (\w+)=/.exec(raw);
        if (alias?.[1]) aliases.add(alias[1]);
        if (word && !short.has(word) && !ids.has(word) && !aliases.has(word)) issue('console command ' + word, manual);
        continue;
      }
      if (fence && !/^\x60{3}spl\b/.test(fence)) continue;
      if (/^\s*<!--/.test(raw)) continue;
      const line = raw.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1');
      if (page === 'files.md') {
        if (line === 'Table: The menu of the song') songMenuTable = true;
        else if (songMenuTable && (line.startsWith('## ') || line.startsWith('!['))) songMenuTable = false;
      }
      if (page === 'studio-window.md') {
        for (const view of topViews) if (line.includes('**' + view + '**')) seenViews.add(view);
      }
      if (page === 'library.md') {
        if (line === 'Table: The shelves') shelfTable = true;
        if (shelfTable && line.startsWith('## ')) shelfTable = false;
        const row = shelfTable ? /^\| \*\*([^*]+)\*\* \|/.exec(line) : null;
        if (row?.[1]) {
          const key = row[1].toLowerCase();
          if (!shelfNames.has(key) || listed.has(key)) issue('unknown or duplicate shelf ' + row[1]);
          listed.add(key);
        }
      }
      if (lab) {
        const row = /^\| (Repair|Warm|Move|Space|Break) \| ([^|]+) \|/.exec(line);
        const rowFolder = row?.[1], rowName = row?.[2];
        if (rowFolder && rowName && !lab.some(p => p.name === rowName && p.folder === rowFolder.toLowerCase())) issue('preset ' + rowFolder + ' > ' + rowName);
        for (const [, name, folder] of line.matchAll(/\*\*([^*]+)\*\* (?:under|in) \*\*([^*]+)\*\*/g)) {
          if (!name || !folder) continue;
          const item = lab.find(p => p.name === name);
          if (item && folder.toLowerCase() !== item.folder) issue(name + ' belongs in ' + item.folder);
        }
      }
      const command = /^\s*([a-z]\w*(?:\.\w+)+)(?=\s|$)/.exec(line);
      if (fence && command?.[1] && !/^\s*[\w.]+\s*=/.test(line)) {
        const id = command[1];
        if (!ids.has(id)) issue('command ' + id, strict || ref || families.has(id.split('.')[0] || ''));
        // Only the first named argument is unambiguous without parsing expressions.
        const first = /^\s+(\w+)\s*=(?!=)/.exec(line.slice(command[0].length));
        const args = argumentsOf.get(id);
        if (args && first?.[1] && !args.has(first[1])) issue(id + ' argument ' + first[1], strict);
      }
      for (const [, type] of line.matchAll(/\b(?:insert\.add|insert\.type|bus\.add|drone\.insert)\b[^`]*?\btype="([^"]+)"/g))
        if (type && !types.has(type)) issue('insert ' + type);
      for (const [, name] of line.matchAll(/\bsound\.builtHybrid\s+name="([^"]+)"/g))
        if (name && !hybrids.has(name)) issue('hybrid instrument ' + name);
      if (fence) continue;
      for (const [, id, args] of line.matchAll(/`([a-z]\w*(?:\.\w+)+)(\s+[^`]*)?`/g)) {
        if (!id) continue;
        if (ids.has(id)) {
          const first = /^\s+(\w+)=(?!=)/.exec(args || '');
          const known = argumentsOf.get(id);
          if (first?.[1] && known && !known.has(first[1])) issue(id + ' argument ' + first[1], strict);
          continue;
        }
        if (/\.(?:js|mjs|json|spl|md|wav|zip|cpp|html|h|txt|css)$/.test(id)) continue;
        if (id.startsWith('song.')) {
          const [, field, ...more] = id.split('.');
          if (field && Object.hasOwn(schema.song.fields, field)) {
            if (more.length) issue('nested field ' + id, false);
            continue;
          }
          if (manual || ref) { issue('command or song field ' + id); continue; }
        }
        const explicit = /\w+=|^ REFUSED\b/.test(args || '') || /\bcommand `/i.test(line);
        if (/^(name\.name|command\.id)$/.test(id)) continue;
        if (!explicit && /start with|commands/.test(line) && cmdList.some(c => c.id.startsWith(id))) continue;
        issue('command or field ' + id, explicit || (manual && families.has(id.split('.')[0] || '') && !/^(song|note|here)\./.test(id) && !/\bform\./.test(line)));
      }
      const plain = line.replace(/`[^`]*`/g, ' ').replace(/\*\*/g, '');
      if (!strict && !ref) for (const [, label] of line.matchAll(/\*\*([^*]+)\*\*/g))
        if (label && !labels.has(label) && /\b(press|click|choose|open|tap|select|drag|set) /i.test(line)) issue('control or term ' + label, false);
      const menuText = line.replace(/\*\*([^*]+ [>→] [^*]+)\*\*/g, '"$1"').replace(/\*\*/g, '').replace(/`help /g, '`');
      for (const [, path] of menuText.matchAll(/(?:^|\b(?:[Cc]hoose|[Oo]pen|[Ss]elect|[Uu]nder|menu|help) |[`“"])([A-Z][\w …&-]*(?: [>→] [\w…&-]+(?: [\w…&-]+)*)+)/g)) {
        if (!path) continue;
        // (Open is a menu of the song too: Open > File…)
        const whole = path.replace(/→/g, '>').trim(), name = menus.has(whole) ? whole : whole.replace(/^(?:Open|Choose|Select|Under) /, '');
        if (!menus.has(name)) issue('menu ' + name, strict || menus.has(name.split(' > ')[0] || ''));
      }
      for (const [key] of plain.matchAll(/\b(?:(?:Command|Cmd|Control|Ctrl|Alt|Shift)[-+])+(?:[A-Z]\w*|\d)\b|(?<=\b[Pp]ress |\b[Hh]it |^\| )(?:(?:F\d+|[A-Z](?! and )|Space|Enter|Tab|Return|Delete|Escape)\b)/g)) {
        if (!keys.has(combo(key))) issue('local key ' + key, strict && !/^(?:Shift[-+])?(?:Tab|F6|Return)$|^(?:Control|Command)-(?:Space|Return)$/.test(key));
      }
      for (const m of plain.matchAll(totals)) {
        const rawAmount = m[1], rawNoun = m[2];
        if (!rawAmount || !rawNoun) continue;
        const noun = rawNoun.toLowerCase(), value = number(rawAmount);
        const expected = counts[noun];
        if (expected === undefined || value === expected) continue;
        const before = plain.slice(0, m.index);
        if (/more than $/i.test(before) && value < expected) continue;
        const collection = (manual && noun === 'singers' && /\bthe $/i.test(before)) || /\b(?:(?:library|catalog|shelf) (?:has|lists|includes|contains|groups)|there are|comes with|ships with) $/i.test(before);
        issue(m[0] + ' (catalog ' + expected + ')', strict && !['songs', 'pictures', 'singers'].includes(noun) || collection || page === 'ROOM.md'
          || (file === 'docs/machine/voices.md' && noun === 'drum models')
          || (file === 'docs/STELLATE88.md' && noun === 'effect labs'));
      }
      if (page === 'phone.md' || page === 'studio-window.md') {
        const count = /\b(\w+) tabs\b/i.exec(plain);
        if (count?.[1] && Number.isFinite(number(count[1])))
          expect('dock tabs', count[1], tabs.filter(t => page === 'phone.md' || !t[1]).length);
      }
      if (page === 'GM-MODELS.md') {
        const programs = /physical model for (\d+) programs and a synth patch for (\d+)/.exec(plain);
        if (programs?.[1] && programs[2]) {
          /** @type {GmEntry[]} */
          const entries = gm.entries;
          const modeled = entries.filter(p => p.source === 'model').length;
          expect('physical models', programs[1], modeled);
          expect('synth patches', programs[2], entries.length - modeled);
        }
        const zones = /kit with (\d+) zones/.exec(plain);
        if (zones?.[1]) expect('drum zones', zones[1], [...read('ui/' + gm.DRUMS.script).matchAll(/^zone\(/gm)].length);
      }
      const groups = /(\d+) genres in (\d+) groups/.exec(plain);
      if (groups?.[2]) expect('genre groups', groups[2], counts['genre groups'] ?? 0);
      const wild = /WILD has (\d+) models/.exec(plain);
      if (wild?.[1]) expect('WILD models', wild[1], counts['wild models'] ?? 0);
      const filters = /each of the (\d+) models/.exec(plain);
      if (filters?.[1] && page === 'filters.md') expect('filter models', filters[1], counts['filter models'] ?? 0);
      for (const [, v, what] of plain.matchAll(/\b(\d+) (tracks|buses|pads)\b/gi)) {
        if (!v || !what) continue;
        const maxVal = what === 'pads' ? M.MAX_PADS : (limits[what.toLowerCase()] ?? Infinity);
        if (number(v) > maxVal) issue('limit ' + v + ' ' + what, manual);
      }
      if (page === 'voices.md') {
        const row = /^\| `(voice\.\w+)` \| (\d+) to (\d+)/.exec(line);
        const range = row?.[1] ? ranges.get(row[1]) : undefined;
        if (row?.[1] && row[2] && row[3] && range) {
          expect(row[1] + ' minimum', row[2], range.min);
          expect(row[1] + ' maximum', row[3], range.max);
        }
      }
      if (page === 'limits.md') {
        const cost = /^\| ([A-Z0-9]+(?: for each singer)?(?:, [A-Z0-9]+)*) \| (\d+) \|/.exec(line);
        if (cost?.[1] && cost[2]) {
          for (const op of cost[1].replace(' for each singer', '').split(', '))
            if (Object.hasOwn(opCost, op)) expect(op, cost[2], opCost[op] ?? 0);
          continue;
        }
        const row = /^\| `?([\w ]+)`? \| (?:[\d,.]+ to )?(\d+(?:,\d{3})*)\b/.exec(line);
        if (row?.[1] && row[2]) {
          const high = limits[row[1].toLowerCase()];
          if (high !== undefined) expect(row[1], row[2], high);
          else issue('limit ' + row[1] + ' ' + row[2], false);
        }
      }
      if (page === 'PRESET-LIBRARY.md') {
        const row = /^\| (\w+)(?: \([^)]+\))? \| (\d+) \|/.exec(raw);
        if (row?.[1] && row[2]) {
          const list = presets.get(row[1]);
          if (list) expect(row[1], row[2], list.length);
        }
      }
      if (file === 'docs/ROOM.md') {
        const row = /^\| ([^|]+) \| (\d*) \| (.+) \|/.exec(raw);
        if (row?.[1] && row[3]) {
          const kinds = [...row[1].matchAll(/`([A-Z0-9]+)`/g)].map(m => m[1] || '');
          const group = /(\d+) `M.KINDS`/.exec(row[1]);
          if (group?.[1]) expect('families', group[1], kinds.length);
          if (kinds.some(k => !Object.hasOwn(modelKinds, k))) issue('unknown model family ' + row[1]);
          else if (kinds.length && row[2]) expect(kinds.join(', '), row[2], kinds.reduce((sum, k) => sum + (modelKinds[k]?.models.length ?? 0), 0));
          for (const b of row[3].split(', ')) if (!bodies.has(b)) issue('body ' + b);
        }
        for (const [, v, gCount] of raw.matchAll(/(\d+) models across (\d+) families/g)) {
          if (!v || !gCount) continue;
          expect('models', v, counts['operator models'] ?? 0); expect('families', gCount, models.length);
        }
        const slots = /Room holds (\d+) things/.exec(raw);
        if (slots?.[1]) expect('Room slots', slots[1], counts['room slots'] ?? 0);
      }
      if (strict) {
        const songMenuCtx = songMenuTable || /\b(?:song menu|menu of the song)\b/i.test(plain);
        for (const [child, full] of songSubmenus) {
          const re = submenuPatterns.get(child);
          if (!re || !re.test(line)) continue;
          const parent = full.split(' > ')[0] || '';
          if (line.includes('**' + full + '**') || line.includes('**' + parent + '**')) continue;
          if (songMenuCtx || submenuOnly.has(child)) issue('submenu path: use ' + full);
        }
        if (/\*\*Song\*\* in the bar|\bSong view\b|\bScore room\b|\btab \*\*Notes\*\*/i.test(line))
          issue('retired view or tab name: ' + plain.slice(0, 90));
        if (/\*\*Open Model Lab\*\*|\*\*Edit sound…\*\* on a model track|\bUnder \*\*Add effect\*\*|\bthe transform lanes\b|\*\*Compressor\*\*[^.\n]*\*\*Dynamics\*\*/i.test(line))
          issue('retired UI path: ' + plain.slice(0, 90));
      }
      if (strict && /\b(?:up to |holds |has )(?:3|three) inserts|\b320\s*(?:by|×|x)\s*200\b|\bred CLIP\b/i.test(plain)) issue('check retired feature: ' + plain.slice(0, 90));
    }
    if (page === 'studio-window.md' && text.includes('Table: The bar')) {
      for (const view of topViews) if (!seenViews.has(view)) errors.push('1 missing top-bar view ' + view);
    }
    if (listed.size) for (const key of shelfNames) if (!listed.has(key)) issue('missing shelf ' + key);
    return { errors: [...new Set(errors)], review: [...new Set(review)] };
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = await checker(), args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const files = args.length ? args.map(p => relative(root, resolve(p))) : chapters();
  let bad = 0, unsure = 0;
  for (const file of files) {
    const { errors, review } = check(file, read(file));
    bad += errors.length; unsure += review.length;
    for (const error of errors) console.log(file + ':' + error);
    if (process.argv.includes('--list')) for (const item of review) console.log('? ' + file + ':' + item);
  }
  console.log([...files].length + ' chapters, ' + bad + ' errors, ' + unsure + ' undecided (node tools/manual/claims.mjs --list)');
  process.exit(bad ? 1 : 0);
}
