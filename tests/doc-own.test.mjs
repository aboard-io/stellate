// What a host saves with its session is the song without what is only heard: a rack that is looked at, a value or a pattern that is
// tried. The page tells the plug-in (ui/bridge.js, ownSong); a plug-in that is written here keeps it as src/stellate88/Studio.cpp does.
//   node tests/doc-own.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = new URL('../ui/', import.meta.url);
const all = JSON.parse(readFileSync(new URL('os/packages.json', ui), 'utf8')).packages;
const files = n => { const p = all.find(q => q.name === n); return p.files.map(f => p.dir === '..' ? f : `os/${p.dir}/${f}`); };
const copy = x => JSON.parse(JSON.stringify(x)), wait = ms => new Promise(done => setTimeout(done, ms));

// ---- the plug-in: DOC is heard, OWN is what is saved where it is another, and TOLD is all that it was told, in turn
let doc = null, own = null, restored = 0, songVersion = 4, told = [];
const saved = () => own || doc;
const put = (song, path, value) => {
  let o = song;
  for (const k of path.slice(0, -1)) o = o[k];
  if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = copy(value);
};
const edits = list => { for (const [path, v] of list) put(doc, path, v); return true; };
const CALLS = {
  settings: () => ({ songVersion: 4, mode: 'PATTERN', rec: false, metro: false, quant: 100, sampleRate: 48000 }),
  setSong: text => { doc = JSON.parse(text); return true; }, replaceSong: text => CALLS.setSong(text),
  setValues: edits, editSong: edits,
  ownSong: text => { own = text === null ? null : JSON.parse(text); return true; },
  backToOwn: () => { if (!own) return false; doc = own; own = null; return true; },
  getSong: () => Buffer.from(JSON.stringify(doc)).toString('base64'),
};
const events = new Map();
const juce = {
  addEventListener: (name, f) => events.set(name, f),
  emitEvent(_, { params: [cmd, ...args], resultId }) {
    const result = CALLS[cmd]?.(...copy(args)) ?? null;
    if (['setSong', 'replaceSong', 'setValues', 'editSong', 'ownSong', 'backToOwn'].includes(cmd)) told.push([cmd, saved()?.tracks.length]);
    setTimeout(() => events.get('__juce__complete')({ promiseId: resultId, result }));
  },
};
/** a page on it, which begins with SONG if the plug-in has none @param {any} [song] */
async function page(song) {
  const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, performance, TextEncoder, TextDecoder, atob, btoa,
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }), __JUCE__: { backend: juce } };
  ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of [...files('engine').filter(f => f !== 'web-backend.js'), 'os/host/host.js', ...files('music'), ...files('doc')]) {
    vm.runInContext(readFileSync(new URL(f, ui), 'utf8'), ctx, { filename: f });
  }
  const { S88: M, S88Doc: Doc, S88Ops: O } = ctx;
  // (as ui/os/app/shell.js does)
  Object.assign(M, { standing: Doc.standing, follow: O.follow, whos: Doc.whos, onEngineSong: (x, label) => Doc.engineSong(x, label), onHostSong: x => Doc.load(x) });
  await Promise.race([M.ready.catch(() => {}), wait(300)]);
  if (song) { Doc.load(song(ctx)); await wait(120); }
  return ctx;
}
const status = async ctx => { events.get('s88status')(JSON.stringify(state(ctx))); await wait(120); };
const state = ({ S88: M }) => ({ tracks: 8, meters: Array(9).fill(0), activity: [], pool: [], transport: {}, speechNow: { f1: 500, f2: 1500 }, playStep: [], cur: M.song.tracks.map(t => t.cur), queued: [],
  params: [], voices: [], songVersion, samplesVersion: 0, restored });

let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const small = ({ S88: M, S88Ops: O, S88Edits: E }) => {
  M.newSong();
  let s = O.clone(M.song);
  while (s.tracks.length > 2) s = O.applyAll(s, E.removeTrack(s, s.tracks.length - 1));
  return s;
};
const ctx = await page(small), { S88: M, S88Doc: Doc, S88Ops: O, S88Edits: E } = ctx;
const level = (t, value, more) => Doc.dispatch([O.set(['tracks', t, 'level'], value)], { label: 'LEVEL', ...more });
const newTrack = () => Doc.dispatch(E.addTrack(M.song), { label: 'NEW TRACK' });
const look = () => Doc.look('RACK', newTrack, () => M.song.tracks.length > 2);
const now = async () => { M.commit(); await wait(120); };

await now();
check(doc.tracks.length === 2 && own === null, 'with nothing looked at, the plug-in has the song and no other');

told = [];
look(); await now();
check(doc.tracks.length === 3 && saved().tracks.length === 2, 'a rack that is looked at is heard and not saved');
check(told[0][0] === 'ownSong' && told.every(([, n]) => n === 2), 'and at no moment would it have been');

told = [];
Doc.lookDone(); await now();
check(doc.tracks.length === 2 && own === null, 'the rack is closed: they are one song again');
check(told.every(([, n]) => n === 2), 'and at no moment would the rack have been saved');

look(); await now(); doc.tracks[0].patterns[0].notes.push({ s: 0, n: 40, l: 1, v: 100, p: 100, c: 0, r: 1, o: 0 });
await status(ctx); ++songVersion; await status(ctx);
const played = () => saved().tracks[0].patterns[0].notes.some(n => n.s === 0 && n.n === 40 && n.v === 100);
check(played(), 'a note that is recorded meanwhile is saved');
check(own === null && saved().tracks.length === 3, 'and keeps the rack, as all that is done to the song does');
Doc.undo(); await now();
check(doc.tracks.length === 3 && saved().tracks.length === 2 && !played(), 'undone, the rack is only looked at again');

look(); await now(); level(0, 41); await now();
check(own === null && saved().tracks.length === 3 && saved().tracks[0].level === 41, 'what is done to the song keeps the rack: it is saved');

told = [];
level(0, 60, { trial: true }); await now();
check(doc.tracks[0].level === 60 && saved().tracks[0].level === 41, 'a value that is only tried is not saved');
level(0, 70, { trial: true }); await now();
check(doc.tracks[0].level === 70 && told.filter(([cmd]) => cmd === 'ownSong').length === 1, 'and as it moves the song is not told again');
Doc.tried(); await now();
check(doc.tracks[0].level === 41 && own === null, 'it is let go');

M.previewPattern = song => ({ ...song, name: 'PREVIEW' }); await now();
check(doc.name === 'PREVIEW' && saved().name !== 'PREVIEW', 'a pattern that is heard first is not saved');
M.previewPattern = song => song; await now();
check(doc.name !== 'PREVIEW' && own === null, 'nor when it stops');

// ---- the host opens another session while something is looked at
Doc.dispatch([O.set(['name'], 'MINE')], { label: 'NAME' }); Doc.look('RACK', newTrack, () => false); await now(); await status(ctx);
check(saved().tracks.length === 3 && doc.tracks.length === 4, 'a rack is looked at');
doc = { ...copy(saved()), name: 'HOST' }; own = null; ++restored; await status(ctx); await now();
check(M.song.name === 'HOST' && M.song.tracks.length === 3 && !Doc.looked(), 'the page has the song that the host opened');
check(doc.name === 'HOST' && saved().tracks.length === 3 && own === null, 'and so has the plug-in');

// ---- the window is closed while something is looked at, and opened again
Doc.look('RACK', newTrack, () => false); await now();
check(doc.tracks.length === 4 && saved().tracks.length === 3, 'a rack is looked at, and the window is closed');
const next = await page();
check(next.S88.song.name === 'HOST' && next.S88.song.tracks.length === 3 && doc.tracks.length === 3 && own === null, 'the new window has the song without it');

console.log(failures ? failures + ' failed' : 'The host saves the song and nothing else');
process.exit(failures ? 1 : 0);
