// How well "sounds like this one" finds its neighbours (ui/alike.js), over the whole library, in numbers:
//   node tools/judge_alike.mjs            of ten found, how many are of the same kind, against chance and against the names;
//                                         the same instrument in another library; strangers; what it gets wrong
//   node tools/judge_alike.mjs --played   also plays changed copies of some presets: each must find the one it came from
// A kind here is what the library files a sound under (its family, and its group), or what a drum is called. That is what
// people named, not what they heard: a flute that sounds like a sine wave counts as a miss.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ui = new URL('../ui/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, ui)));

const DRUMS = [['open hat', /OPEN/], ['hat', /HAT/], ['kick', /KICK/], ['snare', /SNARE/], ['clap', /CLAP/], ['tom', /TOM/], ['rim', /RIM|SIDE STICK/],
  ['cymbal', /RIDE|CRASH|^CYMBAL|BOX CYMBAL/], ['cowbell', /COWBELL|AGOGO/], ['shaken', /SHAKER|MARACAS|CABASA|TAMB|RIQ|SLEIGH/],
  ['hand drum', /CONGA|BONGO|DJEMBE|DAYAN|BAYAN|DARBUKA|QUINTO|TUMBA|CAJON|FRAME DRUM/], ['block', /WOODBLOCK|CLAVES|LOG DRUM/]];
export const drumOf = name => (DRUMS.find(([, r]) => r.test(name.toUpperCase())) || [''])[0];

/** every sound that can be judged: { id, name, sort, family, group } */
export function labelled(Alike, library = json('presets/library.json'), kits = json('presets/kits.json')) {
  const out = [];
  const kit = new Map(library.items.filter(i => i.kind === 'kits').map(i => [i.id.slice(5), kits.find(k => k.name === i.name)]));
  for (const id of Alike.ids()) {
    const { sort } = Alike.of(id);
    if (sort === 'kit') continue;
    const [, k, n] = /^pad:(.+)\/(\d+)$/.exec(id) || [];
    const item = k ? null : library.items.find(i => i.id === id), name = k ? kit.get(k).kit[n].name : item.name;
    const drum = sort === 'hit' ? drumOf(name) : '';
    if (drum) out.push({ id, name, sort, family: drum, group: drum, from: k || id.split(':')[0] });
    else if (sort === 'note' && ['patches', 'gm', 'models', 'programs'].includes(item.kind)) out.push({ id, name, sort, family: item.family, group: item.group, from: item.kind });
  }
  return out;
}
const bare = name => name.toLowerCase().replace(/,.*| [12]$/g, '').replace(/^(acoustic|orchestral|std|room|power|elec|jazz|brush|orch|boom) /, '');
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** of the first ten, the part of the same kind; where there are fewer than ten to find, of as many */
export function judge(Alike, all = labelled(Alike)) {
  const at = new Map(all.map(x => [x.id, Alike.of(x.id)]));
  const out = { note: { family: [], group: [], names: [], chance: [] }, hit: { family: [], names: [], chance: [] } }, twins = [], far = [], misses = [];
  for (const x of all) {
    const others = all.filter(y => y !== x && y.sort === x.sort), like = others.map(y => [Alike.between(at.get(x.id), at.get(y.id)), y]).sort((a, b) => a[0] - b[0]);
    const part = (l, k) => { const most = Math.min(10, others.filter(y => y[k] === x[k]).length); return most ? l.slice(0, 10).filter(y => y[k] === x[k]).length / most : null; };
    const put = (l, v) => v != null && l.push(v), o = out[x.sort], found = like.map(l => l[1]);
    put(o.family, part(found, 'family'));
    if (o.group) put(o.group, part(found, 'group'));
    // (its name's words, looked for in the other names: more words first. What shares no word is not found)
    const words = bare(x.name).split(/\s+/);
    const named = others.map(y => [words.filter(w => y.name.toLowerCase().split(/[\s,]+/).includes(w)).length, y]).filter(n => n[0]).sort((a, b) => b[0] - a[0]).map(n => n[1]);
    put(o.names, part(named, 'family'));
    o.chance.push(others.filter(y => y.family === x.family).length / others.length);
    const seen = part(found, 'family');
    if (seen === 0) misses.push(x.name + ' (' + x.family + ') -> ' + found.slice(0, 3).map(y => y.name).join('; '));
    const twin = found.findIndex(y => y.from !== x.from && bare(y.name) === bare(x.name));
    if (x.sort === 'note' && twin >= 0) twins.push([twin + 1, x.id, found[twin].id]);
    far.push([mean(like.slice(0, 10).map(l => l[0])), mean(like.map(l => l[0]))]);
  }
  const numbers = {};
  for (const s of ['note', 'hit']) for (const k in out[s]) numbers[s + ' ' + k] = mean(out[s][k]);
  const ranks = twins.map(t => t[0]).sort((a, b) => a - b);
  return { numbers, twins, misses, ranks, near: mean(far.map(f => f[0])), usual: mean(far.map(f => f[1])), n: all.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  globalThis.window = globalThis;
  await import(new URL('alike.js', ui));
  const Alike = globalThis.S88Alike;
  Alike.use(json('presets/alike.json'));
  const r = judge(Alike), pc = v => (v * 100).toFixed(1) + '%';
  console.log(r.n + ' sounds with a kind');
  for (const [k, v] of Object.entries(r.numbers)) console.log('  ' + k.padEnd(14) + pc(v));
  console.log('the ten nearest are at ' + r.near.toFixed(2) + ', any two of a sort at ' + r.usual.toFixed(2));
  const q = p => r.ranks[Math.floor(p * r.ranks.length)];
  console.log(r.ranks.length + ' with a namesake in another library: it is at place ' + q(0.25) + ', ' + q(0.5) + ', ' + q(0.75) + ' (quarter, half, three quarters); in the first ten for ' + pc(r.ranks.filter(v => v <= 10).length / r.ranks.length));
  if (process.argv.includes('--misses')) console.log(r.misses.length + ' with none of their kind in ten:\n  ' + r.misses.join('\n  ') + '\n' + r.twins.filter(t => t[0] > 60).map(t => t.join(' ')).join('\n'));
}
