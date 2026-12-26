// What still sings with SUNG, and what would be THE SINGERS', hers or his (docs/SINGER.md, "The switch"): the presets, the songs
// that have words, and the genres whose lead is a singer, each with the notes it sings and who would sing them.
//   node tools/sing/engine/uses.mjs             the lists, in short
//   node tools/sing/engine/uses.mjs --all       every genre by name
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../', import.meta.url), ui = f => fileURLToPath(new URL('ui/' + f, root));
const require = createRequire(import.meta.url), json = f => JSON.parse(readFileSync(ui(f), 'utf8'));
globalThis.window ??= {};
require(ui('model.js'));
const band = require(ui('stellate.js')), all = process.argv.includes('--all');
band.setGenres(json('genres.json'));
band.usePresets({ patches: json('presets/patches.json'), kits: json('presets/kits.json') });

const SUNG = 5, TYPES = ['a bass', 'a tenor', 'an alto', 'a soprano'], M = globalThis.window.S88;
const singers = (patch, engines = [SUNG]) => (patch?.ops ?? []).filter(o => o?.type === 'VOICE' && engines.includes(o.engine ?? 3));
// one person, not a choir, singing and not speaking
const whose = o => (o.choir ?? 1) > 1 || [8, 9].includes(o.style) || (o.voiceType ?? 1) > 3 ? '' : M.singsLow(o) ? '   -> his' : '   -> hers';
const kind = o => ((o.choir ?? 1) > 1 || o.harmony ? 'a choir' : [8, 9].includes(o.style) ? 'speech' : TYPES[o.voiceType ?? 1] ?? 'a character');
const count = list => Object.entries(list.reduce((n, x) => ({ ...n, [x]: (n[x] ?? 0) + 1 }), {})).map(([x, n]) => `${n} ${x}`).join(', ');
const name = n => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);

console.log('PRESETS');
for (const p of json('presets/patches.json')) for (const o of singers(p.patch ?? p)) console.log(`  ${p.name.padEnd(28)}${kind(o)}${whose(o)}`);

console.log('\nSONGS');
for (const f of readdirSync(ui('songs')).filter(f => f.endsWith('.json') && f !== 'index.json')) {
  const song = json('songs/' + f);
  for (const t of song.tracks ?? []) {
    const o = singers(t.patch)[0], notes = (t.patterns ?? []).flatMap(p => p.notes ?? []);
    if (!o || !notes.length) continue;
    const pitches = notes.map(n => n.n).sort((a, b) => a - b);
    console.log(`  ${f.padEnd(26)}${String(t.name).padEnd(16)}${kind(o).padEnd(12)}${name(pitches[0])} to ${name(pitches.at(-1))}${notes.some(n => n.w) || t.lyric ? '' : '   no words'}${whose(o) && (M.isHis(o.voiceType ?? 1, pitches) ? '   -> his' : '   -> hers')}`);
  }
}

console.log('\nGENRES whose lead is one singer');
const rows = [], file = json('genres.json'), patches = Object.fromEntries(json('presets/patches.json').map(p => [p.name, p]));
for (const g of Array.isArray(file) ? file : file.genres) {
  const preset = patches[band.soundFor(g, 3)], o = singers(preset?.patch ?? preset, [SUNG, M.SINGER_DEFAULTS.engine])[0];
  if (!o) continue;
  const style = band.vocalStyleFor(g), cast = { ...o, ...(style && !style.keep ? { ...style.op, ...style.sing } : {}) };
  const range = style && !style.keep && style.range ? style.range : null;
  const said = style?.delivery === 'RAP' || [8, 9].includes(cast.style) ? 'speech' : kind(cast);
  const alone = said !== 'a choir' && !/duet|trio|quartet|choir/.test(preset?.name ?? '');
  const by = alone && { woman: 'hers', man: 'his' }[style?.by] || 'nobody\'s yet';
  rows.push({ g: g.name, said, range, by });
}
const now = by => M.sungIsNew(by === 'his') ? 'THE SINGER' : 'the old voice';
console.log(`  today hers are sung by ${now('hers')}, his by ${now('his')}`);
console.log(`  ${rows.length} genres: ${count(rows.map(r => r.said))}. ${count(rows.map(r => r.by))}`);
for (const said of [...new Set(rows.map(r => r.said))]) {
  const of = rows.filter(r => r.said === said), names = of.map(r => r.g + (r.range ? ` (${name(r.range[0])}-${name(r.range[1])})` : ''));
  console.log(`  ${said}: ${all ? names.join(', ') : names.slice(0, 12).join(', ') + (of.length > 12 ? ', ...' : '')}`);
  console.log(`    ${count(of.map(r => r.by))}`);
}
