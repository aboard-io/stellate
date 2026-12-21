#!/usr/bin/env node
// The other way round from genres.js: a tool that improves the catalogue writes ui/genres.json (genre_sweep.mjs,
// genre_model_upgrade.mjs), and this brings the scripts it is made from, ui/spl/genres/*.spl, up to it. Only the lines
// whose data differ are rewritten, so a script's comments and its shared grooves stay. It fails on a difference in a
// field it does not know, which is then for a person to write.
//   node tools/genre_sync.mjs    then: node tools/genres.js --check
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..'), JSON_FILE = path.join(ROOT, 'ui/genres.json'), DIR = path.join(ROOT, 'ui/spl/genres');
const wanted = fs.readFileSync(JSON_FILE, 'utf8'), want = JSON.parse(wanted).genres;
let made;
try { execFileSync(process.execPath, [path.join(ROOT, 'tools/genres.js')], { stdio: 'ignore' }); made = new Map(JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')).genres.map(g => [g.name, g])); }
finally { fs.writeFileSync(JSON_FILE, wanted); }

const NUMERAL = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const shared = new Map([...fs.readFileSync(path.join(ROOT, 'ui/spl/libraries/grooves.spl'), 'utf8').matchAll(/all\["([^"]+)"\] = "([^"]+)"/g)].map(m => [m[1], m[2]]));
const slug = name => name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const list = a => '[' + a.map(x => JSON.stringify(x)).join(', ') + ']';
const change = (name, roots) => { const said = roots.map(r => NUMERAL[r]).join(' '); return !name ? `"${said}"` : shared.get(name) === said ? `cycle("${name}")` : `named("${name}", "${said}")`; };
// what a statement becomes, its comment and its place in the file kept
const put = (text, re, line) => { if (!re.test(text)) throw new Error('no line for ' + line); return text.replace(re, () => line); };

const WRITE = {
  themes: (t, g) => /^bassline\(/m.test(t)
    ? [['bassline', 0], ['comp', 1], ['tune', 2]].reduce((s, [word, i]) => put(s, new RegExp('^' + word + '\\(\\s*"[^"]*"\\)', 'm'), `${word}(${' '.repeat(8 - word.length)}"${g.themes[i]}")`), t)
    : put(t, /^themes\(.*$/m, `themes(${list(g.themes)})`),
  drums: (t, g) => {
    if (/^drums\(/m.test(t)) return put(t, /^drums\(.*$/m, `drums({${Object.entries(g.drums).map(([k, v]) => k + ': ' + JSON.stringify(v)).join(', ')}})`);
    const lanes = Object.entries(g.drums).map(([k, v]) => (new RegExp(`^lane\\("${k}", .*$`, 'm').exec(t)?.[0].includes(v) ? new RegExp(`^lane\\("${k}", .*$`, 'm').exec(t)[0] : `lane("${k}", "${v}")`));
    return put(t, /^lane\(.*\n(?:lane\(.*\n)*/m, lanes.join('\n') + '\n');
  },
  motion: (t, g) => t.replace(/^motion_insert\(.*\n/gm, '').replace(/^(?=key\()/m, () => (g.motion || []).map(m => `motion_insert(${m.m}, "${m.type}", ${m.low}, ${m.high})\n`).join('')),
  cycles: (t, g) => ['verse', 'chorus', 'bridge'].reduce((s, part, i) => put(s, new RegExp('^' + part + '\\(.*$', 'm'), `${part}(${change(g.cycleNames[i], g.cycles[i])})`), t),
  chord: (t, g) => put(t, /^harmony\("\w+"/m, `harmony("${g.chord}"`),
  kin: (t, g) => put(t, /^(placed\(.*?)(?:, \[[^\]]*\])?\)$/m, /^(placed\(.*?)(?:, \[[^\]]*\])?\)$/m.exec(t)[1] + `, ${list(g.kin)})`),
  place: (t, g) => put(t, /^began\([^,)]*(?:, "[^"]*")?/m, `${/^began\([^,)]*/m.exec(t)[0]}, "${g.place}"`),
};
WRITE.cycleNames = WRITE.cycles;

let files = 0; const left = [];
for (const g of want) {
  const was = made.get(g.name), fields = [...new Set([...Object.keys(g), ...Object.keys(was || {})])].filter(k => !same(g[k], was?.[k]));
  if (!was || !fields.length) { if (!was) left.push(g.name + ' has no script'); continue; }
  const file = path.join(DIR, slug(g.name) + '.spl'); let text = fs.readFileSync(file, 'utf8');
  for (const k of fields) { if (WRITE[k]) text = WRITE[k](text, g); else left.push(g.name + '.' + k); }
  fs.writeFileSync(file, text); ++files;
}
console.log(files + ' scripts brought up to ui/genres.json');
if (left.length) { console.error('not known here: ' + left.join(', ')); process.exit(1); }
