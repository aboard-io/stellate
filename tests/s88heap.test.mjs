// The engine's memory: every shipped song opened and played in turn in one engine, its sounds given by the piece, as in a
// page left open. Its heap stays under LIMIT and never grows, what a song made goes with it, and none goes without anything. Then a
// song that needs more: the memory grows for it, once, between two blocks, and all of it is there. Then more than the most there may
// be (src/stellate88/Heap.h): it is refused in words, and what plays goes on.
// S88_ENGINE=a folder: the engine built there (S88_ENGINE_DIR of wasm/build.sh), else the page's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

/** MB, its own data and stack in it */
const LIMIT = 64;
const ui = path.resolve(import.meta.dirname, '../ui'), dir = path.resolve(process.env.S88_ENGINE || ui);
const names = fs.readdirSync(path.join(ui, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json');

/** an engine with the lists of the banks, its sounds given by the piece @param {import('node:test').TestContext} t @param {number} [most] MB */
async function open(t, most) {
  const E = createRequire(import.meta.url)(path.join(dir, 's88engine.js')), m = await E({ wasmBinary: fs.readFileSync(path.join(dir, 's88engine.wasm')), print() {}, printErr() {} });
  if (!m._s88_heap || !E.pieces) return t.skip('this engine is older than s88_heap');
  if (most) m._s88_heap_top(most * 1048576);
  const P = E.pieces(m), files = {};
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  const raw = (c, ...x) => { const a = str(c), b = str(JSON.stringify(x)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  const cards = new Set();
  const read = (f, at, n) => {
    if (files[f]) return files[f].subarray(at, at+n);
    if (!fs.existsSync(path.join(ui,f))) return null;
    if (f.startsWith('cards/')) cards.add(f);
    return fs.readFileSync(path.join(ui,f));
  };
  m._s88_init(48000, 128);
  for (const [kind, name] of [['library', 'samples'], ['tables', 'tables']]) {
    const wav = fs.readFileSync(path.join(ui, name + '.wav')), { at, bytes } = E.wavData(wav);
    files[name] = wav.subarray(at, at + bytes); P.list(kind, fs.readFileSync(path.join(ui, name + '.json'), 'utf8'), bytes);
  }
  return { m, cards, call: (c, ...x) => P.run(read, () => raw(c, ...x)), feed: () => P.feed(read) };
}

test('every song in turn, and again, inside the limit', async t => {
  const e = await open(t); if (!e) return;
  const { m, call } = e;
  const used = () => m._s88_heap(1) / 1048576, top = () => m._s88_heap(0) / 1048576, was = {};
  for (const pass of [0, 1]) for (const f of names) {
    assert.equal(call('setSong', fs.readFileSync(path.join(ui, 'songs', f), 'utf8')), true, f + ' is refused'); call('transport', { mode: 'SONG' }); call('play');
    for (let i = 0; i < 2 * 375; i++) m._s88_process(128);
    assert.deepEqual(JSON.parse(m.UTF8ToString(m._s88_status(0))).left || [], [], f + ' goes without something');
    call('stop');
    assert.ok(top() <= LIMIT, `${f}: ${top().toFixed(1)} MB, over ${LIMIT}`);
    if (pass) assert.ok(used() < was[f] + 12, `${f} uses ${used().toFixed(1)} MB, and ${was[f].toFixed(1)} the first time`);
    else was[f] = used();
  }
  assert.equal(m._s88_heap(3), LIMIT * 1048576, 'none of them needs more memory than there is');
  // (12: recent sounds kept for an undo, 5 MB, and a line for each track that a singer has sung on)
  t.diagnostic(`${top().toFixed(1)} MB at most`);
});

const text = fs.readFileSync(path.join(ui, 'songs', 'river.json'), 'utf8'), river = () => JSON.parse(text);
/** two seconds of it: how loud, and what it goes without @param {NonNullable<Awaited<ReturnType<typeof open>>>} e */
const hear = ({ m, feed }) => {
  let sum = 0, st = /** @type {any} */ ({});
  const said = new Set();
  for (let i = 0; i < 750; i++) {
    const size = m.HEAPU8.length;
    m._s88_process(128);
    assert.equal(m.HEAPU8.length, size, 'a block being made never takes memory');
    const l = m._s88_out_left() >> 2;
    for (let k = 0; k < 128; k++) sum += m.HEAPF32[l + k] ** 2;
    if (i % 12 === 0) { st = JSON.parse(m.UTF8ToString(m._s88_status(0))); for (const x of st.left || []) said.add(x.say); feed(); }
  }
  assert.ok(Math.sqrt(sum / 96000) > 0.02 && st.transport.playing, 'it plays on');
  return { left: (st.left || []).map(x => x.say), said: [...said], grown: st.grown || 0 };
};
/** Verblab as a convolver (ui/spl/effects: its space is a printed room) */
const CHAMBER = { type: 'VERBLAB', on: 1, mix: 40, p: [32, 35, 6, 77, 1000 / 11, 50, 35, 0, 96] };
/** so many convolvers more, about 5 MB each, as far as the tracks have places for them */
const convolvers = n => {
  const s = river(), places = [0, 1, 2].flatMap(k => s.tracks.filter(tr => (tr.inserts || []).length <= k));
  for (const tr of places.slice(0, n)) (tr.inserts ||= []).push(structuredClone(CHAMBER));
  return JSON.stringify(s);
};

test('River and three Labs on Keys stay within 64 MB until Hold is needed', async t => {
  const e = await open(t); if (!e) return;
  const { m, call } = e, s = river();
  assert.equal(call('setSong',text),true);
  call('transport',{mode:'SONG'}); call('play');
  assert.equal(hear(e).grown,0);
  t.diagnostic([...e.cards].join(' '));
  assert.ok([...e.cards].some(f=>f.startsWith('cards/singer-')));
  const {default:M}=await import('../ui/model.js');
  const k = s.tracks.findIndex(tr=>tr.name==='KEYS'), row = s.tracks[k];
  const used = () => m._s88_heap(1);
  const initial = used();
  for (const [type,cell] of [['FILTERLAB',0],['VERBLAB',1],['DELAYLAB',6]]) {
    (row.inserts ||= []).push(M.insert({type,cell}));
    if (cell===1) row.joins=[{from:0,to:1,kind:'all',level:100,split:50}];
    assert.equal(call('editSong',[[['tracks',k,'inserts'],row.inserts],
      [['tracks',k,'joins'],row.joins||[]]]),true);
    assert.deepEqual(hear(e),{left:[],said:[],grown:0});
  }
  row.joins.push({from:6,to:1,kind:'all',level:100,split:50});
  assert.equal(call('editSong',[[['tracks',k,'joins'],row.joins]]),true);
  assert.deepEqual(hear(e),{left:[],said:[],grown:0});
  const added=used()-initial;
  t.diagnostic('three Labs added '+added+' bytes');
  assert.ok(added<4.6*1048576);
  assert.equal(m.HEAPU8.length,LIMIT*1048576);
  const before=used();
  assert.equal(call('editSong',[[['tracks',k,'inserts',2,'send'],3]]),true);
  hear(e); // retire the previous snapshot before measuring the buffer
  const held=used()-before;
  t.diagnostic('Hold added '+held+' bytes');
  assert.ok(held>760000 && held<1100000);
});

test('a song that needs more memory gets it, and nothing is said to be missing', async t => {
  const e = await open(t); if (!e) return;
  const { m, call } = e;
  assert.equal(call('setSong', text), true); call('play');
  assert.deepEqual(hear(e), { left: [], said: [], grown: 0 });
  assert.equal(call('setSong', convolvers(10)), true);
  const more = hear(e), size = m._s88_heap(3) / 1048576;
  assert.deepEqual([more.left, more.said], [[], []]);
  assert.ok(size > LIMIT && size < 100 && more.grown === size && m.HEAPU8.length === size * 1048576, `${size} MB, and the page is told ${more.grown}`);
  assert.equal(call('setSong', text), true);
  assert.deepEqual(hear(e).left, []);
  assert.equal(call('setSong', convolvers(10)), true); // (the same again takes no more)
  assert.deepEqual(hear(e), more);
  assert.equal(m._s88_heap(3) / 1048576, size);
});

test('a new engine has all of a large song from its first note, as an export needs it', async t => {
  const e = await open(t); if (!e) return;
  assert.equal(e.call('setSong', convolvers(14)), true);
  e.call('play'); e.m._s88_process(128); e.m._s88_status(0);
  const st = JSON.parse(e.m.UTF8ToString(e.m._s88_status(0)));
  assert.ok(!st.left && st.grown > LIMIT, JSON.stringify([st.left, st.grown]));
});

test('what does not fit in the most there may be is refused while the song plays on', async t => {
  const e = await open(t, LIMIT); if (!e) return;
  const { m, call } = e, size = m.HEAPU8.length;
  assert.equal(size, LIMIT * 1048576, 'its memory is the limit from the start');
  assert.equal(call('setSong', text), true); call('play');
  assert.deepEqual(hear(e).left, []);
  assert.equal(call('setSong', convolvers(32)), true, 'more convolvers than there is room for');
  const left = hear(e).left;
  assert.ok(left.length > 0 && left.every(x => /^There is no memory left for the VERBLAB on .+\. The song plays without it\.$/.test(x)), left.join(' '));
  // (one that can be read into the memory, and not made; then one that there is no room for at all)
  for (const times of [40, 400]) {
    const big = river();
    for (const tr of big.tracks) if (tr.patterns?.length) tr.patterns = Array.from({ length: times * 8 }, (_, i) => tr.patterns[i % tr.patterns.length]);
    let said; try { said = call('setSong', JSON.stringify(big)); } catch (x) { said = { error: String(x) }; }
    assert.ok(said === false || said?.error, `a song ${times} times as long is refused`);
    hear(e);
  }
  assert.equal(call('setSong', text), true); // (and with a song that fits, all of it is there again)
  assert.deepEqual(hear(e).left, []);
  assert.equal(m.HEAPU8.length, size, 'it never grew');
});
