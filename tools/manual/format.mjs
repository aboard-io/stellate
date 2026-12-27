// The song format, from the schema: tools/manual/data/song-format.txt with each "@@ PATH ... @@end" made a table of the
// fields there, their types, ranges and defaults, and the meanings the lines give ("name = meaning", "name{type} = meaning",
// "+" adds to the type). A field without a meaning, and a meaning without a field, are told.
//   node tools/manual/format.mjs          write ui/docs/song-format.md
//   node tools/manual/format.mjs --check  say if it is old
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { machine } from './machine.mjs';

const here = dirname(fileURLToPath(import.meta.url)), PAGE = join(here, '../../ui/docs/song-format.md'), SOURCE = join(here, 'data/song-format.txt');
const obj = n => (n && n.t === 'or' ? n.alts.find(a => a.t === 'obj') || n : n);
const num = x => (x >= Number.MAX_SAFE_INTEGER ? 'any whole number' : Math.abs(x) >= 1e6 ? x.toLocaleString('en-GB') : String(x));
function type(n) {
  if (n.nullable) return type({ ...n, nullable: undefined }) + ', or `null`';
  switch (n.t) {
    case 'int': return n.bool ? '0 or 1' : n.min <= -Number.MAX_SAFE_INTEGER ? 'whole number' : n.min === n.max ? String(n.min) : `whole number, ${num(n.min)} to ${num(n.max)}`;
    case 'num': return `number, ${num(n.min)} to ${num(n.max)}`;
    case 'str': return `text, up to ${num(n.max)} characters`;
    case 'kind': return `one of ${n.list.length} names, or its notes over the root, "0 4 7 10"`;
    case 'enum': return n.list.length > 12 ? `one of ${n.list.length} names` : n.list.join(', ');
    case 'arr': {
      const c = n.min === n.max ? `list of ${num(n.max)}` : n.max >= 2147483647 ? 'list, no fixed length' : `list, ${num(n.min)} to ${num(n.max)}`, i = n.item;
      return c + (i.t === 'obj' ? ' objects' : i.t === 'arr' ? ' lists' : i.t === 'any' ? '' : ' of ' + type(i).replace(/^(whole )?number, /, '').replace(/^text, up to/, 'texts of up to'));
    }
    case 'obj': return n.open ? 'object, open' : 'object';
    case 'or': return n.alts.map(type).join(', or ');
    default: return 'any';
  }
}
function start(n, required) {
  if (required) return 'required';
  if (n.nullable || n.t === 'obj' || n.t === 'any') return 'none';
  if (n.t === 'arr') return !n.min ? 'empty' : n.item.t === 'obj' || n.item.t === 'arr' ? String(n.min) : Array(Math.min(n.min, 4)).fill(n.item.def).join(', ') + (n.min > 4 ? ' and so on' : '');
  const d = n.t === 'or' ? n.alts[0].def : n.def; return d === '' ? 'empty' : typeof d === 'string' ? '`' + d + '`' : String(d);
}
/** { text, miss: [field with no meaning, or meaning with no field] } */
export async function format() {
  const root = (await machine()).w.S88Schema.song, miss = [];
  const at = p => { let n = root; for (const k of p === 'song' ? [] : p.split('.')) { n = obj(n); n = k === '[]' ? n.item : n.fields[k]; if (!n) throw Error('no ' + p + ' in the schema'); } return obj(n); };
  const text = readFileSync(SOURCE, 'utf8').replace(/^@@ (\S*)([^\n]*)\n([\s\S]*?)^@@end$/gm, (_, p, rest, body) => {
    const n = at(p), known = new Map(), skip = ((/skip=(\S+)/.exec(rest) || [])[1] || '').split(',');
    for (const l of body.split('\n')) { const k = /^(\S+?)(?:\{(.*?)\})? = (.*)$/.exec(l); if (k) known.set(k[1], { about: k[3], type: k[2] }); }
    for (const k in n.fields) if (!known.has(k) && !skip.includes(k)) miss.push(p + '.' + k + ': ' + type(n.fields[k]));
    for (const k of known.keys()) if (!n.fields[k]) miss.push(p + '.' + k + ' is not in the schema');
    return ['| Field | Type and range | Default | Meaning |', '| --- | --- | --- | --- |', ...Object.keys(n.fields).filter(k => known.has(k)).map(k => {
      const w = known.get(k), f = n.fields[k], t = !w.type ? type(f) : w.type[0] === '+' ? type(f) + w.type.slice(1) : w.type;
      return `| \`${k}\` | ${t} | ${start(f, (n.req || []).includes(k))} | ${w.about} |`; })].join('\n');
  });
  return { text, miss };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { text, miss } = await format(), old = !existsSync(PAGE) || readFileSync(PAGE, 'utf8') !== text;
  for (const m of miss) console.log(m);
  if (old && process.argv.includes('--check')) console.log('song-format.md is old: npm run manual'); else if (old) { writeFileSync(PAGE, text); console.log('wrote ui/docs/song-format.md'); }
  process.exit(miss.length || (old && process.argv.includes('--check')) ? 1 : 0);
}
