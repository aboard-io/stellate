// The sound banks in parts (tools/targets/banks.mjs): the page reads out of them just what is in the WAVs, asks for no more
// than a song uses, and draws the same wavetables.
import S88L10n from '../ui/lib/l10n/index.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { banks, PART } from '../tools/targets/banks.mjs';
const ui = new URL('../ui/', import.meta.url), read = f => fs.readFileSync(new URL(f, ui)), { files, parts } = banks(read), made = new Map(files);

/** the page's model, with the build's parts or without, and a server that sends ranges or does not */
function page(cut, ranges = true) {
  const asked = [], src = read('model.js').toString('utf8'), mark = '(null); /* @ROM */'; assert.ok(src.includes(mark));
  const fetch = async (url, o = {}) => {
    asked.push(url); const f = url.replace(/\?.*/, ''), data = made.get(f) || read(f), range = /bytes=(\d+)-(\d+)/.exec(o.headers?.Range || '');
    if (range && ranges) { const a = +range[1], z = Math.min(+range[2] + 1, data.length); return new Response(data.subarray(a, z), { status: 206, headers: { 'Content-Range': `bytes ${a}-${z - 1}/${data.length}` } }); }
    return new Response(data);
  };
  const w = { S88Web: {}, console, fetch, Response, Blob, DecompressionStream, setTimeout, clearTimeout, performance, atob, btoa, addEventListener() {}, document: undefined, navigator: {}, location: { search: '', hash: '' } };
  w.window = w; vm.createContext(Object.assign(w, { S88L10n })); vm.runInContext(cut ? src.replace(mark, '(' + JSON.stringify(parts) + ');') : src, w);
  return { M: w.S88, asked };
}
const same = (a, b, why) => assert.ok(Buffer.from(a).equals(Buffer.from(b)), why);
const wav = { samples: read('samples.wav'), tables: read('tables.wav') }, pictures = {};
for (const [how, cut, ranges] of [['parts', true, true], ['ranges', false, true], ['a plain server', false, false]]) {
  const { M, asked } = page(cut, ranges);
  for (const name of ['samples', 'tables']) {
    asked.length = 0; const b = await M.bank(name), { at, bytes } = parts[name]; assert.equal(b.bytes, bytes, how);
    for (const [from, n] of [[0, 2], [PART - at - 6, 12], [PART * 3 + 100, PART * 2], [bytes - 10, 10], [12345 * 2, 77000]]) same(await b.read(from, n), wav[name].subarray(at + from, at + from + n), how + ' ' + name + ' at ' + from);
    if (ranges) assert.ok(asked.length < 16, how + ': ' + asked.length + ' asked for');
    const all = await b.whole(); same(await all.blob.arrayBuffer(), wav[name], how + ': all of ' + name); assert.equal(all.at, at);
  }
  asked.length = 0; await M.loadTables(); pictures[how] = JSON.stringify(M.TABLE_ROM.map(t => [t.name, t.dims, t.frames.length, Array.from(t.frames[t.frames.length - 1].subarray(0, 9)), t.frames.reduce((a, f) => a + f.reduce((p, q) => p + q * q, 0), 0)]));
  if (cut) assert.deepEqual(asked.filter(f => f.startsWith('banks/')).length, 1, 'the pictures are one file');
}
assert.equal(pictures.parts, pictures.ranges); assert.equal(pictures.parts, pictures['a plain server']);
{ // one recording costs its own parts
  const { M, asked } = page(true); await M.loadLibrary(); asked.length = 0; const s = M.samples.find(x => x.len > 30000 && x.len < 60000), d = await M.sampleData(s);
  assert.equal(d.length, s.len); assert.ok(asked.length <= 2, 'one recording: ' + asked);
}
console.log('ok   the banks in ' + files.length + ' parts, ' + (files.reduce((a, f) => a + f[1].length, 0) / 1e6).toFixed(1) + ' MB: read as the WAVs are, by parts, by ranges and from a plain server');
