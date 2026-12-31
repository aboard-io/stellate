// What the typed command line says is what happened: lab names the place whose effects changed and says when nothing did, every line
// of several is run or refused aloud, every address it prints is one that opens, and the history keeps an unfinished line.
// node tests/repl-answers.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const load = createRequire(import.meta.url), H = Object(load('./headless')).boot();
await H.ready;
for (const f of ['repl-line', 'repl-engine', 'spl-next']) load('../ui/' + f + '.js');
const W = Object.fromEntries(['S88', 'S88Doc', 'S88Ops', 'S88App', 'S88C', 'S88Repl', 'S88ReplLine', 'S88SoundKinds'].map(k => [k, Reflect.get(globalThis, k)])), M = W.S88, Doc = W.S88Doc, O = W.S88Ops, A = W.S88App, C = W.S88C;
/** @type {string[]} */
const went = [];
let track = 0, section = 0;
const host = {
  song: () => M.song, activeTrack: () => track, setActiveTrack: (/** @type {number} */ t) => { track = t; }, selectedSec: () => section, setSelectedSec: (/** @type {number} */ k) => { section = k; },
  activePat: (/** @type {number} */ t) => M.song.tracks[t].cur || 0, setActivePat() {}, isPlaying: () => false, togglePlay: () => { went.push('play'); }, setTab: (/** @type {string} */ id) => { went.push('tab ' + id); }, clearLog() {}, presets: () => [],
  undo: () => Doc.undo(), redo: () => Doc.redo(), dispatch: (/** @type {object[]} */ ops, /** @type {string} */ label) => Doc.dispatch(ops, { label }), lastDocError: () => Doc.errors.at(-1) || '',
  historyLen: () => Doc.history.length, collapseHistory: (/** @type {number} */ from, /** @type {string} */ label) => Doc.collapse(from, label), go: (/** @type {string} */ id) => { went.push(id); }, kinds: () => W.S88SoundKinds,
};
let repl = W.S88Repl.create(host);
/** @param {string} line */
const run = async line => {
  /** @type {string[]} */
  const out = [];
  /** @type {string[]} */
  const err = [];
  const r = await repl.run(line, (/** @type {string} */ kind, /** @type {unknown} */ x) => { (kind === 'err' ? err : kind === 'out' ? out : []).push(String(x && typeof x === 'object' ? Reflect.get(x, 'text') : x)); });
  return { out: out.join('\n'), err: err.join('\n'), prefill: r.prefill };
};
const first = JSON.stringify(M.song);
/** the song it began with, with these changes @param {(s: { band?: object, buses: object[], tracks: { name: string, inserts: object[] }[], mix: { inserts: object[] } }) => void} [edit] */
const fresh = edit => { const s = JSON.parse(first); edit?.(s); assert.notEqual(Doc.load(s), false); track = 0; went.length = 0; repl = W.S88Repl.create(host); };
let count = 0;
/** @param {string} name @param {() => Promise<void>} fn */
const check = async (name, fn) => { fresh(); await fn(); ++count; console.log('ok   ' + name); };

await check('lab says what was put on and where, and the song has it', async () => {
  const name = M.song.tracks[0].name;
  let r = await run('lab verblab ir=jazz-club mix=30');
  assert.equal(r.err, ''); assert(r.out.includes(name) && r.out.includes('30'), r.out);
  const put = M.song.tracks[0].inserts.find((/** @type {{ type: string }} */ x) => x.type === 'VERBLAB');
  assert(put); assert.equal(put.mix, 30);
  r = await run('lab delaylab mix=20 main');
  assert.equal(r.err, ''); assert.match(r.out, /DELAYLAB: on the main mix, mix 20%/); assert.equal(M.song.mix.inserts.at(-1).type, 'DELAYLAB');
});
await check('a shared effect that changes in place of the main mix is named', async () => {
  fresh(s => { s.buses = [{ ...(s.buses[0] || {}), name: 'Hall', inserts: [M.insert({ type: 'VERBLAB' })] }]; s.mix = { ...s.mix, inserts: [] }; });
  assert.equal(M.song.buses[0].inserts[0]?.type, 'VERBLAB');
  const was = JSON.stringify(M.song.buses), r = await run('lab verblab ir=jazz-club mix=30 main');
  assert.equal(r.err, '');
  assert.equal(/bus Hall/.test(r.out), JSON.stringify(M.song.buses) !== was, r.out);
  assert.equal(/main mix/.test(r.out), M.song.mix.inserts.length > 0, r.out);
});
await check('what lab cannot do is an error, and changes nothing', async () => {
  for (const line of ['lab verblab mix=abc', 'lab verblab ir=', 'lab verblab ir=nowhere', 'lab limitlab ir=jazz-club', 'lab limitlab loud', 'lab nolab', 'lab limitlab mix=']) {
    const was = JSON.stringify(M.song), r = await run(line);
    assert(r.err, line); assert.equal(r.out, '', line); assert.equal(r.prefill, line); assert.equal(JSON.stringify(M.song), was, line);
  }
  // (as many effects as a track holds)
  for (let i = 0, n = -1; i < 80 && n !== M.song.tracks[0].inserts.length; ++i) { n = M.song.tracks[0].inserts.length; Doc.dispatch([O.set(['tracks', 0, 'inserts'], [...M.song.tracks[0].inserts, M.insert({ type: 'FUZZLAB' })])], { label: 'X' }); }
  let r = await run('lab limitlab');
  assert.match(r.err, /holds 15 effects/); assert.equal(r.out, '');
  // (and a song that says no, whatever its reason)
  fresh();
  const dispatch = host.dispatch;
  host.dispatch = () => false;
  try { r = await run('lab limitlab'); } finally { host.dispatch = dispatch; }
  assert(r.err); assert.equal(r.out, '');
});
await check('lab voice opens the panel of a track that sings, and says so when none does; lab canvas opens Canvas', async () => {
  const sings = A.W.sings;
  try {
    A.W.sings = (/** @type {unknown} */ t) => t === M.song.tracks[1];
    let r = await run('lab voice');
    assert.equal(r.err, ''); assert.equal(track, 1); assert.deepEqual(went, ['tab sound']); assert(r.out.includes(M.song.tracks[1].name));
    A.W.sings = () => false; went.length = 0;
    r = await run('lab voice');
    assert.match(r.err, /No track sings/); assert.deepEqual(went, []);
  } finally { A.W.sings = sings; }
  await run('lab canvas'); assert.deepEqual(went, ['lab:handwriting']);
});

await check('each line of several is run or refused aloud', async () => {
  const other = M.song.bpm === 91 ? 92 : 91;
  let r = await run('bpm ' + other + '\nmute 1\nplay');
  assert.equal(r.err, ''); assert.equal(M.song.bpm, other); assert(M.song.tracks[0].mute); assert.deepEqual(went, ['play']);
  r = await run('bpm 100\r\nwobble 3\r\n\r\nbpm 101');
  assert.match(r.err, /wobble/); assert.equal(M.song.bpm, 101);
  r = await run('bpm 102\nbpm fast'); assert.match(r.err, /^bpm fast: /);
  // SPL keeps its blocks, its lists over several lines and its names
  r = await run('let n = 3\nfor i in 0..n\n  say i\nend\nlet all = [1,\n  2]\nsay len(all)'); assert.equal(r.err, ''); assert.equal(r.out, '0\n1\n2\n2');
  r = await run('def twice(x)\n  return x * 2\nend\nsay twice(4)\nbpm 97'); assert.equal(r.err, ''); assert.match(r.out, /^8\n/); assert.equal(M.song.bpm, 97);
  r = await run('bpm 98\nsay 1\nsay nowhere'); assert.match(r.err, /^Line 3: /); assert.equal(M.song.bpm, 98);
  r = await run('say 1\nfor i in 0..2\n  say i'); assert(r.err, 'a block with no end');
  r = await run('song.bpm value=90\nsong.swing value=60'); assert.equal(r.err, ''); assert.equal(M.song.bpm, 90); assert.equal(M.song.swing, 60);
});

await check('every address the console prints is one that opens', async () => {
  const line = W.S88ReplLine, chapters = new Set(JSON.stringify(JSON.parse(readFileSync(new URL('../ui/docs/book.json', import.meta.url), 'utf8')).parts.flatMap((/** @type {{ chapters?: string[], groups?: { chapters?: string[] }[] }} */ p) => [...p.chapters || [], ...(p.groups || []).flatMap(q => q.chapters || [])])).match(/[a-z][a-z0-9-]*/g));
  const rooms = readFileSync(new URL('../ui/rooms.js', import.meta.url), 'utf8'), labs = readFileSync(new URL('../ui/studio-labs.js', import.meta.url), 'utf8');
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Set<string>} */
  const wrong = new Set();
  /** @param {string} text @param {boolean} [mine] */
  const read = (text, mine) => {
    for (const [at] of text.matchAll(line?.ADDRESS || /#(?:manual\.|\/docs\/|room:|lab:)[a-z0-9]+(?:[/_-][a-z0-9]+)*/gi)) {
      seen.add(at);
      const to = line?.place ? line.place(at) : { id: at.slice(1).replace('/docs/', 'manual.') };
      const good = to && (to.id.startsWith('manual.') ? chapters.has(to.id.slice(7)) && existsSync(new URL('../ui/docs/' + to.id.slice(7) + '.md', import.meta.url)) : to.id.startsWith('lab:') ? labs.includes("id: '" + to.id.slice(4) + "'") : new RegExp("['\\s{]" + to.id.slice(5) + "'?[:,]").test(rooms));
      if (!good && (mine || to)) wrong.add(at);
    }
  };
  for (const f of ['repl-engine.js', 'repl-line.js', 'room-script.js', 'locales/en/spl.ftl']) read(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8').replace(/^\s*(?:\/\/|\/?\*).*$/gm, ''), true);
  for (const f of ['genre-book.js', 'genre-intel.js', 'genre-spl.js', 'os/app/genre-intel-cmds.js']) read(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'));
  for (const topic of ['', 'genres', 'labs', 'tuning', 'notation', 'canvas', 'room', 'voice', 'transforms', 'shortcuts', 'docs', 'compose', 'mix', 'spl']) read((await run('help ' + topic)).out, true);
  for (const l of ['labs', 'labs ir', 'labs canvas', 'labs voice', 'intel', 'lab verblab', 'lab looplab main']) read((await run(l)).out, l !== 'labs voice');
  assert(seen.size > 9); assert.deepEqual([...wrong], []);
});

await check('the history gives back the line that was being written', async () => {
  await run('bpm 90'); await run('bpm 91');
  assert.equal(repl.histUp('= c4 e'), 'bpm 91'); assert.equal(repl.histUp('bpm 91'), 'bpm 90'); assert.equal(repl.histUp('bpm 90 5'), 'bpm 90 5');
  assert.equal(repl.histDown('bpm 90 5'), 'bpm 91'); assert.equal(repl.histDown('bpm 91'), '= c4 e'); assert.equal(repl.histDown('= c4 e'), '= c4 e');
  repl = W.S88Repl.create(host); assert.equal(repl.histUp('x'), 'x');
});

await check('a line is explained as it is read, in the console and in a script', async () => {
  await A.oneLine.ready();
  /** @param {string} text @param {string} token @returns {string} */
  const says = (text, token) => { const ex = A.oneLine.explain(text); assert(ex.ok, ex.error); const all = [...ex.header, ...ex.parts.flatMap((/** @type {{ tokens: object[] }} */ p) => p.tokens)], hit = all.find((/** @type {{ token: string }} */ x) => x.token === token); assert(hit, token); return hit.meaning; };
  const l = 'Am 126; bass:b4 bb5 -3 %2+-2 %4r t*4%5';
  assert.match(says(l, 'b4'), /by name/); assert.match(says(l, 'bb5'), /by name/); assert.match(says(l, '-3'), /^scale steps.*: -3$/);
  assert.match(says(l, '%2+-2'), /^every 2nd bar: move 2 scale steps down$/); assert.match(says(l, '%4r'), /^every 4th bar/); assert.match(says(l, 't*4%5'), /arithmetic/);
  const was = JSON.stringify(M.song), before = A.consoleList;
  /** @type {string[]} */
  const told = [];
  A.consoleList = (/** @type {string} */ x) => { told.push(x); return true; };
  try {
    const r = await run('song.lineExplain text="Am 126; bass:0 x8"');
    assert.equal(r.err, ''); assert.match(told.join('\n'), /tempo: 126/);
    assert.equal(JSON.stringify(M.song), was);
    const s = await A.splRun('song.lineExplain text="Am 90; bass:0 x8"'); assert(s.ok, s.error); assert.match(told.join('\n'), /tempo: 90/);
  } finally { A.consoleList = before; }
  assert(C.has?.('song.lineExplain') ?? true);
});
console.log(count + ' checks passed');
process.exit(0);
