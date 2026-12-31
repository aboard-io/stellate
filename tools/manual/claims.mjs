// node tools/manual/claims.mjs [--list] [chapter.md ...]
// Prose has no grammar for references. Fail on checkable claims and print
// ambiguous ones separately, with their locations, for the next reading.
import { globSync, readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import keymaps from '../../ui/keymaps.js';
import { facts, json, root } from './facts.mjs';
import { missing, screens } from './steps.mjs';
import { labels } from './labels.mjs';

const read = path => readFileSync(resolve(root, path), 'utf8');
const guide = 'docs/handbook/';
export function chapters() {
  const notes = [...read(guide + 'contents.md').matchAll(/\]\(\.\.\/([^#)]+\.md)(?:#[^)]*)?\)/g)];
  return new Set([...globSync(['ui/docs/*.md', 'ui/docs/ref/*.md', 'docs/KITS.md', guide + '*.md'], { cwd: root }), ...notes.map(m => 'docs/' + m[1])]);
}
const combo = s => s.toLowerCase().replace(/command|control|ctrl/g, 'cmd').replace(/return/g, 'enter')
  .replace(/escape/g, 'esc').split(/[-+]/).sort().join('+');
const numbers = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const number = s => numbers.includes(s.toLowerCase()) ? numbers.indexOf(s.toLowerCase()) : Number(s.replaceAll(',', ''));
const amount = '(\\d+(?:,\\d{3})*|' + numbers.join('|') + ')';

export async function checker() {
  const { commands, tables, M, w, schema, repl } = await facts();
  await import('../../ui/kit/genre-picks.js');
  const short = new Set(repl.map(r => r.cmd));
  const ids = new Set(commands.map(c => c.id));
  const ranges = new Map(commands.filter(c => c.range).map(c => [c.id,c.range]));
  const hybrids = new Set(globSync('ui/spl/instruments/hybrids/*.spl', { cwd: root })
    .map(path => path.split('/').at(-1).slice(0,-4)));
  const argumentsOf = new Map(commands.filter(c => c.spl).map(c => [c.id, new Set(c.args.map(([key]) => key))]));
  const families = new Set(commands.map(c => c.id.split('.')[0]));
  const keys = new Set([...commands.flatMap(c => c.keys || []), ...Object.values(keymaps.PRESETS.stellate)].map(combo));
  const menus = new Set();
  for (const [id, path] of Object.entries(json('ui/os/menus.json'))) {
    if (!ids.has(id)) continue;
    const parts = path.split(' > ');
    while (parts.length) { menus.add(parts.join(' > ')); parts.pop(); }
  }
  const shelves = json('ui/library-index.json');
  const presets = Map.groupBy(json('ui/presets/library.json').items, p => p.kind);
  const models = Object.values(M.KINDS);
  // The browsing pane adds the manual after the sound and command shelves.
  const shelfNames = new Set([...read('ui/library-source.js').matchAll(/\bshelf\('([a-z]+)'/g)].map(m => m[1]));
  const dock = read('ui/daw-dock.js').match(/const list = \[(.+?)\]\.filter\(Boolean\)/)[1];
  const tabs = [...dock.matchAll(/(phone && )?\['(\w+)',/g)];
  const gm = w.S88GmTable;
  // The site is published separately. The manual describes the products in the app.
  const owners = Object.entries(json('products/products.json').products);
  const counts = {
    products: owners.filter(([id,p]) => id !== 'site' && p.kind === 'product').length,
    'shared parts': owners.filter(([,p]) => p.kind === 'shared').length,
    'general midi programs': gm.entries.length,
    shelves: shelfNames.size, singers: M.SINGERS.length, 'effect labs': tables.inserts.items.filter(i => i.name.endsWith('LAB')).length,
    genres: json('ui/genres.json').genres.length, 'genre groups': w.S88GenrePicks.SHELVES.length,
    'room bodies': new Set(json('ui/table/gm-room.json').things).size, 'model families': models.length,
    'operator models': models.reduce((sum, k) => sum + k.models.length, 0),
    'hand percussion models': M.KINDS.HAND.models.length, 'wild models': M.KINDS.WILD.models.length,
    'filter models': tables.filters.items.filter(i => i.name !== 'OFF').length,
    'insert types': tables.inserts.items.length, 'drum models': tables.drums.items.length,
    'chord qualities': tables.chords.items.length, 'lfo shapes': tables.lfo.items.length,
    'oscillator waves': tables.waves.items.length, 'operator algorithms': tables.algorithms.items.length,
    'drum kits': presets.get('kits').length, 'room slots': w.S88Tabletop.MOST,
    ...Object.fromEntries(['tunings','scales','mangles','articulations'].map(k => [k, tables[k].items.length])),
    ...Object.fromEntries(['racks','studios','songs','pictures','wipes','tutorials'].map(k => [k, shelves[k].length])),
  };
  const totals = new RegExp('\\b' + amount + ' (?:unique |different )?(' + Object.keys(counts).join('|') + ')\\b', 'gi');
  const { song: { fields: song }, section: { fields: section }, track: { fields: track },
    pattern: { fields: pattern }, note: { fields: note } } = schema;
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
    ...Object.fromEntries(w.S88Limits.FIELDS.map(f => [f.key, f.hi])),
    tempo: M.BPM_MAX, 'points in a drawn envelope': M.MSEG_MAX, 'frames in a wave cube': M.MAX_TABLE_FRAMES,
    'frames in a recorded wave cube': M.MAX_CARD_FRAMES, 'operators in a sound': w.S88Limits.FIELDS.find(f => f.key === 'slots').hi,
    buses: M.MAX_BUSES, routes: M.MAX_ROUTES, 'pads on a drum track': M.MAX_PADS,
    'extra sounds on a track': M.MAX_SOUNDS, 'mangles in an operator': M.MAX_OP_MANGLES, 'controls of an insert': M.INSERT_CAPACITY };
  const types = new Set(tables.inserts.items.map(i => i.name));
  const bodies = new Set(w.S88Tabletop.THINGS.map(t => t.id));

  return (file, text) => {
    const errors = [], review = [];
    const ref = file.startsWith('ui/docs/ref/');
    const manual = !ref && file.startsWith('ui/docs/');
    const page = file.split('/').at(-1);
    const strict = manual || file.startsWith(guide);
    const lab = M.labBank[page.slice(0, -3).toUpperCase()];
    if (strict || ref) {
      if (manual && !screens[page]) errors.push('1 missing screen for ' + page);
      errors.push(...missing(text, ref ? 'ref/' + page : page, menus));
    }
    const listed = new Set(), aliases = new Set();
    let fence = '', n = 0, shelfTable = false;
    const issue = (s, hard = true) => (hard ? errors : review).push(n + ' ' + s);
    const expect = (what, value, actual) => {
      if (number(value) !== actual) issue(what + ': found ' + value + ', expected ' + actual);
    };
    for (const raw of text.split('\n')) {
      ++n;
      if (/^\s*(?:```|~~~)/.test(raw)) { fence = fence ? '' : raw.trim(); continue; }
      if (/^\x60{3}repl\b/.test(fence)) {
        const word = /^([a-zA-Z][\w.]*|=)(?:\s|$)/.exec(raw)?.[1];
        const alias = /^alias (\w+)=/.exec(raw);
        if (alias) aliases.add(alias[1]);
        if (word && !short.has(word) && !ids.has(word) && !aliases.has(word)) issue('console command ' + word, manual);
        continue;
      }
      if (fence && !/^\x60{3}spl\b/.test(fence)) continue;
      if (/^\s*<!--/.test(raw)) continue;
      const line = raw.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1');
      if (page === 'library.md') {
        if (line === 'Table: The shelves') shelfTable = true;
        if (shelfTable && line.startsWith('## ')) shelfTable = false;
        const row = shelfTable && /^\| \*\*([^*]+)\*\* \|/.exec(line);
        if (row) {
          const key = row[1].toLowerCase();
          if (!shelfNames.has(key) || listed.has(key)) issue('unknown or duplicate shelf ' + row[1]);
          listed.add(key);
        }
      }
      if (lab) {
        const row = /^\| (Repair|Warm|Move|Space|Break) \| ([^|]+) \|/.exec(line);
        if (row && !lab.some(p => p.name === row[2] && p.folder === row[1].toLowerCase())) issue('preset ' + row[1] + ' > ' + row[2]);
        for (const [,name,folder] of line.matchAll(/\*\*([^*]+)\*\* (?:under|in) \*\*([^*]+)\*\*/g)) {
          const item = lab.find(p => p.name === name);
          if (item && folder.toLowerCase() !== item.folder) issue(name + ' belongs in ' + item.folder);
        }
      }
      const command = /^\s*([a-z]\w*(?:\.\w+)+)(?=\s|$)/.exec(line);
      if (fence && command && !/^\s*[\w.]+\s*=/.test(line)) {
        const id = command[1];
        if (!ids.has(id)) issue('command ' + id, strict || ref || families.has(id.split('.')[0]));
        // Only the first named argument is unambiguous without parsing expressions.
        const first = /^\s+(\w+)\s*=(?!=)/.exec(line.slice(command[0].length));
        const args = argumentsOf.get(id);
        if (args && first && !args.has(first[1])) issue(id + ' argument ' + first[1], strict);
      }
      for (const [,type] of line.matchAll(/\b(?:insert\.add|insert\.type|bus\.add|drone\.insert)\b[^`]*?\btype="([^"]+)"/g))
        if (!types.has(type)) issue('insert ' + type);
      for (const [,name] of line.matchAll(/\bsound\.builtHybrid\s+name="([^"]+)"/g))
        if (!hybrids.has(name)) issue('hybrid instrument ' + name);
      if (fence) continue;
      for (const [,id,args] of line.matchAll(/`([a-z]\w*(?:\.\w+)+)(\s+[^`]*)?`/g)) {
        if (ids.has(id)) {
          const first = /^\s+(\w+)=(?!=)/.exec(args || '');
          const known = argumentsOf.get(id);
          if (first && known && !known.has(first[1])) issue(id + ' argument ' + first[1], strict);
          continue;
        }
        if (/\.(?:js|mjs|json|spl|md|wav|zip|cpp|html|h|txt|css)$/.test(id)) continue;
        if (id.startsWith('song.')) {
          const [,field,...more] = id.split('.');
          if (Object.hasOwn(schema.song.fields,field)) {
            if (more.length) issue('nested field ' + id,false);
            continue;
          }
          if (manual || ref) { issue('command or song field ' + id); continue; }
        }
        const explicit = /\w+=|^ REFUSED\b/.test(args || '') || /\bcommand `/i.test(line);
        if (/^(name\.name|command\.id)$/.test(id)) continue;
        if (!explicit && /start with|commands/.test(line) && commands.some(c => c.id.startsWith(id))) continue;
        issue('command or field ' + id, explicit || (manual && families.has(id.split('.')[0]) && !/^(song|note|here)\./.test(id) && !/\bform\./.test(line)));
      }
      const plain = line.replace(/`[^`]*`/g, ' ').replace(/\*\*/g, '');
      if (!strict && !ref) for (const [,label] of line.matchAll(/\*\*([^*]+)\*\*/g))
        if (!labels.has(label) && /\b(press|click|choose|open|tap|select|drag|set) /i.test(line)) issue('control or term ' + label, false);
      const menuText = line.replace(/\*\*([^*]+ [>→] [^*]+)\*\*/g, '"$1"').replace(/\*\*/g, '').replace(/`help /g, '`');
      for (const [,path] of menuText.matchAll(/(?:^|\b(?:[Cc]hoose|[Oo]pen|[Ss]elect|[Uu]nder|menu|help) |[`“"])([A-Z][\w …&-]*(?: [>→] [\w…&-]+(?: [\w…&-]+)*)+)/g)) {
        const name = path.replace(/^(?:Open|Choose|Select|Under) /, '').replace(/→/g, '>').trim();
        if (!menus.has(name)) issue('menu ' + name, strict || menus.has(name.split(' > ')[0]));
      }
      for (const [key] of plain.matchAll(/\b(?:(?:Command|Cmd|Control|Ctrl|Alt|Shift)[-+])+(?:[A-Z]\w*|\d)\b|(?<=\b[Pp]ress |\b[Hh]it |^\| )(?:(?:F\d+|[A-Z](?! and )|Space|Enter|Tab|Return|Delete|Escape)\b)/g)) {
        if (!keys.has(combo(key))) issue('local key ' + key, strict && !/^(?:Shift[-+])?(?:Tab|F6)$|^(?:Control|Command)-(?:Space|Return)$/.test(key));
      }
      for (const m of plain.matchAll(totals)) {
        const noun = m[2].toLowerCase(), value = number(m[1]);
        if (value === counts[noun]) continue;
        const before = plain.slice(0,m.index);
        if (/more than $/i.test(before) && value < counts[noun]) continue;
        const collection = (manual && noun === 'singers' && /\bthe $/i.test(before)) || /\b(?:(?:library|catalog|shelf) (?:has|lists|includes|contains|groups)|there are|comes with|ships with) $/i.test(before);
        issue(m[0] + ' (catalog ' + counts[noun] + ')', strict && !['songs','pictures','singers'].includes(noun) || collection || page === 'ROOM.md'
          || (file === 'docs/machine/voices.md' && noun === 'drum models')
          || (file === 'docs/STELLATE88.md' && noun === 'effect labs'));
      }
      if (page === 'phone.md' || page === 'studio-window.md') {
        const count = /\b(\w+) tabs\b/i.exec(plain);
        if (count && Number.isFinite(number(count[1])))
          expect('dock tabs', count[1], tabs.filter(t => page === 'phone.md' || !t[1]).length);
      }
      if (page === 'GM-MODELS.md') {
        const programs = /physical model for (\d+) programs and a synth patch for (\d+)/.exec(plain);
        if (programs) {
          const modeled = gm.entries.filter(p => p.source === 'model').length;
          expect('physical models', programs[1], modeled);
          expect('synth patches', programs[2], gm.entries.length - modeled);
        }
        const zones = /kit with (\d+) zones/.exec(plain);
        if (zones) expect('drum zones',zones[1],[...read('ui/' + gm.DRUMS.script).matchAll(/^zone\(/gm)].length);
      }
      const groups = /(\d+) genres in (\d+) groups/.exec(plain);
      if (groups) expect('genre groups', groups[2], counts['genre groups']);
      const wild = /WILD has (\d+) models/.exec(plain);
      if (wild) expect('WILD models', wild[1], counts['wild models']);
      const filters = /each of the (\d+) models/.exec(plain);
      if (filters && page === 'filters.md') expect('filter models', filters[1], counts['filter models']);
      for (const [,v,what] of plain.matchAll(/\b(\d+) (tracks|buses|pads)\b/gi))
        if (number(v) > (what === 'pads' ? M.MAX_PADS : limits[what.toLowerCase()])) issue('limit ' + v + ' ' + what, manual);
      if (page === 'voices.md') {
        const row = /^\| `(voice\.\w+)` \| (\d+) to (\d+)/.exec(line);
        const range = row && ranges.get(row[1]);
        if (range) {
          expect(row[1] + ' minimum', row[2], range.min);
          expect(row[1] + ' maximum', row[3], range.max);
        }
      }
      if (page === 'limits.md') {
        const cost = /^\| ([A-Z0-9]+(?: for each singer)?(?:, [A-Z0-9]+)*) \| (\d+) \|/.exec(line);
        if (cost) {
          for (const op of cost[1].replace(' for each singer','').split(', '))
            if (Object.hasOwn(M.OP_COST,op)) expect(op, cost[2], M.OP_COST[op]);
          continue;
        }
        const row = /^\| `?([\w ]+)`? \| (?:[\d,.]+ to )?(\d+(?:,\d{3})*)\b/.exec(line);
        if (row) {
          const high = limits[row[1].toLowerCase()];
          if (high !== undefined) expect(row[1], row[2], high);
          else issue('limit ' + row[1] + ' ' + row[2], false);
        }
      }
      if (page === 'PRESET-LIBRARY.md') {
        const row = /^\| (\w+)(?: \([^)]+\))? \| (\d+) \|/.exec(raw);
        if (row && presets.has(row[1])) expect(row[1], row[2], presets.get(row[1]).length);
      }
      if (file === 'docs/ROOM.md') {
        const row = /^\| ([^|]+) \| (\d*) \| (.+) \|/.exec(raw);
        if (row) {
          const kinds = [...row[1].matchAll(/`([A-Z0-9]+)`/g)].map(m => m[1]);
          const group = /(\d+) `M.KINDS`/.exec(row[1]);
          if (group) expect('families', group[1], kinds.length);
          if (kinds.some(k => !Object.hasOwn(M.KINDS,k))) issue('unknown model family ' + row[1]);
          else if (kinds.length) expect(kinds.join(', '),row[2],kinds.reduce((sum,k) => sum + M.KINDS[k].models.length,0));
          for (const b of row[3].split(', ')) if (!bodies.has(b)) issue('body ' + b);
        }
        for (const [,v,groups] of raw.matchAll(/(\d+) models across (\d+) families/g)) {
          expect('models', v, counts['operator models']); expect('families', groups, models.length);
        }
        const slots = /Room holds (\d+) things/.exec(raw);
        if (slots) expect('Room slots',slots[1],counts['room slots']);
      }
      if (strict && /\b(?:up to |holds |has )(?:3|three) inserts|\b320\s*(?:by|×|x)\s*200\b|\bNEURON room\b|\bred CLIP\b/i.test(plain)) issue('check retired feature: ' + plain.slice(0,90));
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
    const { errors, review } = check(file,read(file));
    bad += errors.length; unsure += review.length;
    for (const error of errors) console.log(file + ':' + error);
    if (process.argv.includes('--list')) for (const item of review) console.log('? ' + file + ':' + item);
  }
  console.log([...files].length + ' chapters, ' + bad + ' errors, ' + unsure + ' undecided (node tools/manual/claims.mjs --list)');
  process.exit(bad ? 1 : 0);
}
