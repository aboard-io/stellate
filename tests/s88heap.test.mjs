// The engine's memory: every shipped song opened and played in turn in one engine, its sounds given by the piece, as in a
// page left open. Its heap can grow up to the phone ceiling, what a song made goes with it, and none goes without anything. Then a
// song that needs more: the memory grows for it, once, between two blocks, and all of it is there. Then more than the most there may
// be (src/stellate88/Heap.h): it is refused in words, and what plays goes on.
// S88_ENGINE=a folder: the engine built there (S88_ENGINE_DIR of wasm/build.sh), else the page's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

/** MB, its own data and stack in it */
const LIMIT = 64;
const ui = path.resolve(import.meta.dirname, '../ui'), dir = path.resolve(process.env.S88_ENGINE_DIR || process.env.S88_ENGINE || ui);
const names = fs.readdirSync(path.join(ui, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json');

/** an engine with the lists of the banks, its sounds given by the piece @param {import('node:test').TestContext} t @param {number} [most] MB */
async function open(t, most, rate=48000) {
  const E = createRequire(import.meta.url)(path.join(dir, 's88engine.js')), m = await E({ wasmBinary: fs.readFileSync(path.join(dir, 's88engine.wasm')), print() {}, printErr() {} });
  if (!m._s88_heap || !E.pieces) return t.skip('this engine is older than s88_heap');
  if (most) m._s88_heap_top(most * 1048576);
  const P = E.pieces(m);
  /** @type {Record<string, Buffer>} */
  const files = {};
  /** @param {string} s */
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  /** @param {string} c @param {unknown[]} x */
  const raw = (c, ...x) => { const a = str(c), b = str(JSON.stringify(x)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  /** @type {Set<string>} */
  const cards = new Set();
  /** @param {string} f @param {number} at @param {number} n */
  const read = (f, at, n) => {
    if (files[f]) return files[f].subarray(at, at+n);
    if (!fs.existsSync(path.join(ui,f))) return null;
    if (f.startsWith('cards/')) cards.add(f);
    return fs.readFileSync(path.join(ui,f));
  };
  m._s88_init(rate, 128);
  for (const [kind, name] of /** @type {const} */ ([['library', 'samples'], ['tables', 'tables']])) {
    const wav = fs.readFileSync(path.join(ui, name + '.wav')), { at, bytes } = E.wavData(wav);
    files[name] = wav.subarray(at, at + bytes); P.list(kind, fs.readFileSync(path.join(ui, name + '.json'), 'utf8'), bytes);
  }
  return { m, cards, str, call: (/** @type {string} */ c, /** @type {unknown[]} */ ...x) => P.run(read, () => raw(c, ...x)), feed: () => P.feed(read) };
}

test('every song in turn, and again, within the phone heap', async t => {
  const phone = 128;
  const e = await open(t, phone); if (!e) return;
  const { m, call } = e;
  /** @type {Record<string, number>} */
  const was = {};
  const used = () => m._s88_heap(1) / 1048576, top = () => m._s88_heap(0) / 1048576;
  for (const pass of [0, 1]) for (const f of names) {
    assert.equal(call('setSong', fs.readFileSync(path.join(ui, 'songs', f), 'utf8')), true, f + ' is refused'); call('transport', { mode: 'SONG' }); call('play');
    const size = m.HEAPU8.length;
    for (let i = 0; i < 2 * 375; i++) m._s88_process(128);
    assert.equal(m.HEAPU8.length, size, f+' grew during rendering');
    assert.deepEqual(JSON.parse(m.UTF8ToString(m._s88_status(0))).left || [], [], f + ' goes without something');
    call('stop');
    assert.ok(top() <= phone, `${f}: ${top().toFixed(1)} MB, over ${phone}`);
    if (pass) {
      const prev = was[f] ?? 0;
      assert.ok(used() < prev + 12, `${f} uses ${used().toFixed(1)} MB, and ${prev.toFixed(1)} the first time`);
    } else was[f] = used();
  }
  const heap = m._s88_heap(3) / 1048576;
  assert.ok(heap <= phone);
  assert.equal(JSON.parse(m.UTF8ToString(m._s88_status(0))).grown || LIMIT, heap, 'growth is reported');
  // (12: recent sounds kept for an undo, 5 MB, and a line for each track that a singer has sung on)
  t.diagnostic(`${top().toFixed(1)} MB at most`);
});

const text = fs.readFileSync(path.join(ui, 'songs', 'river.json'), 'utf8'), river = () => JSON.parse(text);
/** @typedef {Exclude<Awaited<ReturnType<typeof open>>, void>} OpenEngine */
/** two seconds of it: how loud, and what it goes without @param {OpenEngine} e */
const hear = ({ m, feed }) => {
  let sum = 0, st = /** @type {any} */ ({});
  const said = new Set();
  for (let i = 0; i < 750; i++) {
    const size = m.HEAPU8.length;
    m._s88_process(128);
    assert.equal(m.HEAPU8.length, size, 'a block being made never takes memory');
    const l = m._s88_out_left() >> 2;
    for (let k = 0; k < 128; k++) sum += m.HEAPF32[l + k] ** 2;
    if (i % 12 === 0) { m._s88_tap_pack(-1); st = JSON.parse(m.UTF8ToString(m._s88_status(0))); for (const x of st.left || []) said.add(x.say); feed(); }
  }
  assert.ok(Math.sqrt(sum / 96000) > 0.02 && st.transport.playing, 'it plays on');
  return { left: (st.left || []).map((/** @type {{ say: string }} */ x) => x.say), said: [...said], grown: st.grown || 0 };
};
/** Verblab as a convolver (ui/spl/effects: its space is a printed room) */
const CHAMBER = { type: 'VERBLAB', on: 1, mix: 40, p: [32, 35, 6, 77, 1000 / 11, 50, 35, 0, 96] };
/** so many convolvers more, about 5 MB each, as far as the tracks have places for them @param {number} n */
const convolvers = n => {
  const s = river(), places = [0, 1, 2].flatMap(k => s.tracks.filter((/** @type {{ inserts?: unknown[] }} */ tr) => (tr.inserts || []).length <= k));
  for (const tr of places.slice(0, n)) (tr.inserts ||= []).push(structuredClone(CHAMBER));
  return JSON.stringify(s);
};

// Use the page's shipped-take path, substituting ffmpeg for Web Audio in node.
/** @param {OpenEngine} e */
async function recording({m,str,call}, channels=1) {
  /** @type {Float32Array[]} */
  const parts=[];
  /** @type {{ S88L10n: object; S88: { refreshTakes(): void }; S88Web: object; S88Takes?: { have(ids: number[]): Promise<void>; picture(id: number): unknown } }} */
  const win = { S88L10n:{}, S88:{ refreshTakes() {} }, S88Web:{
    takePart:true,
    /** @param {number} id @param {object} meta @param {Float32Array} x */
    takePut(id,meta,x) {
      parts.push(x);
      const j=str(JSON.stringify(meta)), p=m._malloc(x.byteLength);
      assert.ok(p);
      m.HEAPF32.set(x,p>>2);
      try { return m._s88_take_put(id,j,p,x.length/2); }
      finally { m._free(p); m._free(j); }
    }
  }};
  const page = {
    window: win,
    /** @param {string} file */
    fetch:file=>({ok:true,arrayBuffer:()=>fs.readFileSync(path.join(ui,file))}),
    OfflineAudioContext:class {
      /** @param {Buffer} input */
      async decodeAudioData(input) {
        const raw=execFileSync('ffmpeg',['-v','error','-i','pipe:0','-f','f32le','pipe:1'],{input,maxBuffer:8<<20});
        const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
        assert.ok(pcm.length>600000 && pcm.length<630000);
        return {length:pcm.length,numberOfChannels:channels,sampleRate:44100,getChannelData:(/** @type {number} */ c)=>c?pcm.slice():pcm};
      }
    }
  };
  for (const f of ['os/doc/recordings.js','takes.js'])
    runInNewContext(fs.readFileSync(path.join(ui,f),'utf8'),page);
  assert.ok(page.window.S88Takes);
  await page.window.S88Takes.have([900001]);
  assert.ok(page.window.S88Takes.picture(900001));
  assert.equal(call('audioList').find((/** @type {{ id: number }} */ t)=>t.id===900001).mono,1);
  return ()=>{
    for (const [k,x] of parts.entries()) {
      const p=m._s88_take_part(900001,k)>>2;
      assert.ok(p);
      assert.ok(x.every((v,i)=>Object.is(v,m.HEAPF32[p+i])),'exact stereo readback, part '+k);
    }
  };
}

test('a short mono take releases the unused end of its last part', async t => {
  const e=await open(t); if (!e) return;
  const {m,str}=e, meta=str('{"mono":1}'), p=m._malloc(24);
  try {
    m.HEAPF32.set([0,0,.25,.25,-.5,-.5],p>>2);
    const start=m._s88_heap(1);
    assert.equal(m._s88_take_put(1,meta,p,3),1);
    assert.ok(m._s88_heap(1)-start<65536,'three frames retained a 256 KiB part');
    const at=m._s88_take_part(1,0)>>2;
    assert.deepEqual([...m.HEAPF32.subarray(at,at+6)],[0,0,.25,.25,-.5,-.5]);
  } finally { m._free(p); m._free(meta); }
});

for (const rate of [44100,48000]) for (const mode of ['from the chooser','reopened','exported'])
test('River and three Labs at '+rate+' '+mode, async t => {
  const fresh=mode!=='from the chooser';
  const e=await open(t,undefined,rate); if (!e) return;
  const {m,call}=e, s=river();
  const {default:M}=await import('../ui/model.js');
  const k=s.tracks.findIndex((/** @type {{ name: string }} */ tr)=>tr.name==='KEYS'), row=s.tracks[k];
  const labs=['FILTERLAB','VERBLAB','DELAYLAB'].map((type,i)=>M.insert({type,cell:[0,1,6][i]}));
  const joins=[0,6].map(from=>({from,to:1,kind:'all',level:100,split:50}));
  if (fresh) Object.assign(row,{inserts:labs,joins});
  const used=()=>m._s88_heap(1);
  /** @type {(() => void) | undefined} */
  let readback;
  const take=async ()=>{
    const loaded=used();
    // Some decoders deliver a mono file as two identical buffers.
    readback=await recording(e,mode==='from the chooser'?2:1);
    assert.ok(used()-loaded>2300000 && used()-loaded<3000000,'one float per frame');
  };
  if (mode==='exported') await take(); // export-core carries in the audio before setSong
  assert.equal(call('setSong',JSON.stringify(s)),true);
  assert.equal([...e.cards].filter(f=>f.startsWith('cards/singer-')).length,2);
  if (mode!=='exported') await take();
  /** @param {number} slot @param {number} kind */
  const watch=(slot,kind)=>assert.ok(m._s88_tap_watch(0,k,slot,kind)>=0);
  const initial=used();
  watch(-1,2);
  assert.ok(used()-initial<400000,'only the first meter and spectrum');
  call('transport',{mode:'SONG'}); call('play');
  const check=()=>assert.deepEqual(hear(e),{left:[],said:[],grown:0});
  check();
  for (let i=0;i<labs.length;i++) {
    if (!fresh) assert.equal(call('editSong',[[['tracks',k,'inserts'],labs.slice(0,i+1)],
      [['tracks',k,'joins'],joins.slice(0,i?1:0)]]),true);
    watch(i,1);
    check();
  }
  if (!fresh) {
    assert.equal(call('editSong',[[['tracks',k,'joins'],joins]]),true);
    check();
    assert.ok(used()-initial<4.6*1048576);
  }
  t.diagnostic((used()/1048576).toFixed(2)+' MiB allocated');
  assert.equal(m.HEAPU8.length,LIMIT*1048576);
  if (fresh || rate!==48000) {
    assert.ok(readback);
    readback();
    assert.equal(m.HEAPU8.length,LIMIT*1048576);
    return;
  }
  const before=used();
  assert.equal(call('editSong',[[['tracks',k,'inserts',2,'send'],3]]),true);
  hear(e); // retire the previous snapshot before measuring the buffer
  const held=used()-before;
  t.diagnostic('Hold added '+held+' bytes');
  assert.ok(held>760000 && held<1100000);
});

test('the meter pool grows per watcher and reuses shared spectra', async t=>{
  const e=await open(t); if (!e) return;
  const {m}=e, used=()=>m._s88_heap(1);
  const start=used();
  /** @param {number} i */
  const spectrum=i=>m._s88_tap_watch(0,i,-1,2);
  const a=spectrum(0), first=used(), b=spectrum(0), shared=used(), c=spectrum(1);
  assert.ok(a>=0 && b>=0 && c>=0);
  assert.ok(first-start<400000);
  assert.ok(shared-first>50000 && shared-first<110000);
  assert.ok(used()-shared>shared-first+60000);
  for (let i=3;i<8;i++) assert.ok(spectrum(i)>=0);
  assert.equal(spectrum(8),-1);
  const full=used();
  m._s88_tap_stop_all();
  for (let i=0;i<8;i++) assert.ok(spectrum(i)>=0);
  assert.ok(used()-full<70000);
  assert.equal(m._s88_tap_pack(-1)>0,true);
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
