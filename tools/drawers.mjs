// The drawers (ui/drawers.js): what a page reads of the genres, the sounds, the kits and the operators, made from
// ui/genres.json and ui/presets/*.json. tools/genres.js and tools/presets.js make them again when they write those.
//   node tools/drawers.mjs            write ui/drawers
//   node tools/drawers.mjs --check    fail unless they are what those files make
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const UI = path.resolve(import.meta.dirname, '../ui'), OUT = path.join(UI, 'drawers'), PACKET = 32 << 10;
const read = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(UI, f), 'utf8'));
const SOUND = ['name', 'cat', 'group', 'flat', 'level', 'note', 'home', 'lyric', 'phrase', 'card', 'pads'];
/** each drawer: its entries, and the fields that are written on it: what menus, maps, searches and the band's own lists read of every one.
 * own: its other fields are few, and each entry has them as its own. more: what else is written on it, found in all of them */
const DRAWERS = /** @type {Record<string, { from: () => any[], on: string[], own?: boolean, more?: (list: any[]) => Record<string, unknown> }>} */ ({
  genres: { from: () => read('genres.json').genres, on: ['name', 'folder', 'family', 'tradition', 'practice', 'tuning', 'score', 'bpm', 'swing', 'key', 'meter', 'mode', 'subj', 'plan', 'kit', 'who', 'drums', 'style', 'tag', 'voice', 'scale', 'tags', 'bpmLo', 'bpmHi', 'x', 'y', 'order', 'parent', 'year', 'place'],
    // (the scales with names of their own, which the band learns before it plays: ui/stellate.js learnScale)
    more: list => ({ scales: [...new Set(list.flatMap(g => [g.mode, g.subj, ...(g.sections || []).map((/** @type {any} */ s) => s.own?.scale)]).filter(id => typeof id === 'string' && id[0] === '='))] }) },
  studies: { from: () => read('genres.json').studies, on: ['name', 'title', 'author', 'edition', 'source', 'url', 'question', 'listen', 'answer', 'returnCue', 'cue', 'pickup', 'encoding', 'instrument', 'order', 'family', 'related', 'place', 'accents', 'mode', 'meter', 'year', 'room', 'bpm', 'key', 'melody'], own: true },
  patches: { from: () => read('presets/patches.json'), on: SOUND, own: true },
  kits: { from: () => read('presets/kits.json'), on: SOUND, own: true },
  ops: { from: () => read('presets/ops.json'), on: SOUND, own: true },
});

const ascii = (/** @type {string} */ s) => s.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
/** a field of every entry: [its values, which of them each entry has (-1: none; not there: each its own)]
 * @param {any[]} list @param {string} k */
function column(list, k) {
  const values = /** @type {string[]} */ ([]), seen = new Map();
  const at = list.map(e => { if (e[k] === undefined) return -1; const s = JSON.stringify(e[k]); if (!seen.has(s)) { seen.set(s, values.length); values.push(s); } return seen.get(s); });
  if (values.length < list.length * 0.8 || at.includes(-1)) return '[[' + values.join(',') + '],' + JSON.stringify(at) + ']';
  return '[[' + list.map(e => JSON.stringify(e[k])).join(',') + ']]';
}
/** @param {string} name @returns {{ index: string, bytes: Buffer, lines: string }} */
function make(name) {
  const { from, on, own, more } = DRAWERS[name], list = from(), packets = /** @type {number[][]} */ ([]), packed = /** @type {Buffer[]} */ ([]);
  const lines = list.map(e => ascii(JSON.stringify(e))); let some = /** @type {string[]} */ ([]), size = 0, at = 0;
  const close = () => { const t = Buffer.from(some.join('\n')), z = deflateRawSync(t, { level: 9 }); packets.push([at, z.length, t.length, some.length]); packed.push(z); at += z.length; some = []; size = 0; };
  for (const l of lines) { if (size && size + l.length > PACKET) close(); some.push(l); size += l.length + 1; }
  close();
  const all = [...new Set(list.flatMap(e => Object.keys(e)))], rest = all.filter(k => !on.includes(k)), orders = /** @type {string[]} */ ([]);
  const order = list.map(e => { const s = JSON.stringify(Object.keys(e)), i = orders.indexOf(s); return i < 0 ? orders.push(s) - 1 : i; });
  const stamp = crypto.createHash('sha256').update(JSON.stringify(on)).update(lines.join('\n')).digest('hex').slice(0, 12);
  const index = ascii(`{"about":"made by node tools/drawers.mjs","stamp":"${stamp}","n":${list.length},"own":${!!own},\n${more ? JSON.stringify(more(list)).slice(1, -1) + ',\n' : ''}"packets":${JSON.stringify(packets)},\n"rest":${JSON.stringify(rest)},\n`
    + (own ? `"orders":[${orders.join(',')}],"order":${JSON.stringify(order)},\n` : '')
    + `"columns":{\n${on.filter(k => all.includes(k)).map(k => JSON.stringify(k) + ':' + column(list, k)).join(',\n')}\n}}\n`);
  return { index, bytes: Buffer.concat(packed), lines: lines.join('\n') };
}
/** what a drawer on disk holds, whichever zlib packed it: its stamp and its entries' text @param {string} name */
function held(name) {
  try {
    const index = JSON.parse(fs.readFileSync(path.join(OUT, name + '.json'), 'utf8')), b = fs.readFileSync(path.join(OUT, name + '.bin'));
    return { stamp: index.stamp, columns: JSON.stringify({ ...index, packets: 0 }), lines: index.packets.map((/** @type {number[]} */ [at, n]) => inflateRawSync(b.subarray(at, at + n)).toString('latin1')).join('\n') };
  } catch { return { stamp: '', columns: '', lines: '' }; }
}
/** the drawers that are not what their files make; write: made again @param {boolean} [write] @returns {string[]} */
export function drawers(write) {
  const stale = [];
  for (const name of Object.keys(DRAWERS)) {
    const m = make(name), index = JSON.parse(m.index), had = held(name);
    if (had.stamp === index.stamp && had.lines === m.lines && had.columns === JSON.stringify({ ...index, packets: 0 })) continue;
    stale.push(name);
    if (write) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.json'), m.index); fs.writeFileSync(path.join(OUT, name + '.bin'), m.bytes); }
  }
  return stale;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'), stale = drawers(!check);
  if (check && stale.length) { console.error('ui/drawers is behind its files: ' + stale.join(', ') + ' (node tools/drawers.mjs)'); process.exit(1); }
  console.log(stale.length ? 'wrote ui/drawers: ' + stale.join(', ') : 'ui/drawers is as its files make it');
}
