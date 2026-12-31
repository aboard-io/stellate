// What a host saves with its session is the song without what is only heard: a rack that is looked at, a value or a pattern that is
// tried. The page tells the plug-in (ui/bridge.js, ownSong); a plug-in that is written here keeps it as src/stellate88/Studio.cpp does.
//   node tests/doc-own.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = new URL('../ui/', import.meta.url);
const all = JSON.parse(readFileSync(new URL('os/packages.json', ui), 'utf8')).packages;
const files = n => { const p = all.find(q => q.name === n); return p.files.map(f => p.dir === '..' ? f : `os/${p.dir}/${f}`); };
/** the studios, and what they stand on */ const HOSTS = files('core').filter(f => /\/(lab-s85|hosts|host-studios|rack-tracks|racks|net-units|rack-net|rack-whole|micro)\.js$/.test(f));
const copy = x => JSON.parse(JSON.stringify(x)), wait = ms => new Promise(done => setTimeout(done, ms));

// ---- the plug-in: DOC is heard, OWN is what is saved where it is another, and TOLD is all that it was told, in turn
let doc = null, own = null, whole = null, wholeOf = '', restored = 0, songVersion = 4, told = [];
const saved = () => own || doc;
const put = (song, path, value) => {
  let o = song;
  for (const k of path.slice(0, -1)) o = o[k];
  if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = copy(value);
};
const edits = list => { for (const [path, v] of list) put(doc, path, v); return true; };
const CALLS = {
  settings: () => ({ songVersion: 5, mode: 'PATTERN', rec: false, metro: false, quant: 100, sampleRate: 48000 }),
  setSong: text => { doc = JSON.parse(text); return true; }, replaceSong: text => CALLS.setSong(text),
  setValues: edits, editSong: edits,
  ownSong: text => { own = text === null ? null : JSON.parse(text); return true; },
  backToOwn: () => { if (!own) return false; doc = own; own = null; return true; },
  pageSong: (text, seen) => { if (seen !== songVersion) return false; whole = text; wholeOf = JSON.stringify(saved()); return true; },
  getPageSong: () => {
    const now = JSON.stringify(saved());
    return Buffer.from(whole ? `{"song":${whole}${now === wholeOf ? '' : ',"sent":' + wholeOf}}` : 'null').toString('base64');
  },
  getSong: () => Buffer.from(JSON.stringify(doc)).toString('base64'),
};
let wholeFlag = -1;
const events = new Map();
const juce = {
  addEventListener: (name, f) => events.set(name, f),
  emitEvent(_, { params: [cmd, ...args], resultId }) {
    if (cmd === 'setSong' || cmd === 'replaceSong') wholeFlag = args[1];
    const result = CALLS[cmd]?.(...copy(args)) ?? null;
    if (['setSong', 'replaceSong', 'setValues', 'editSong', 'ownSong', 'backToOwn'].includes(cmd)) told.push([cmd, saved()?.tracks.length]);
    setTimeout(() => events.get('__juce__complete')({ promiseId: resultId, result }));
  },
};
/** a page on it, which begins with SONG if the plug-in has none @param {any} [song] */
async function page(song) {
  const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone, performance, TextEncoder, TextDecoder, atob, btoa,
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }), __JUCE__: { backend: juce } };
  ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of [...files('engine').filter(f => f !== 'web-backend.js'), 'os/host/host.js', ...files('music'), ...files('doc'), 'stellate-85-voices.js', ...HOSTS]) {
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

check(wholeFlag === 1, 'the initial open is explicit');
for (const opening of [true, false]) {
  wholeFlag = -1;
  Doc.load({...M.song, seed: 42}, {undoable: true, opening});
  if (!opening) M.replaceSoon();
  await now();
  check(wholeFlag === +opening, opening ? 'open the same title' : 'an explicit whole-song edit keeps the performance at the bar');
  wholeFlag = -1;
  M.replaceSoon(); Doc.undo(); await now();
  check(wholeFlag === 0, 'undoing a whole song keeps the performance');
}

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
doc = { ...copy(saved()), name: 'HOST' }; own = whole = null; ++restored; await status(ctx); await now();
check(M.song.name === 'HOST' && M.song.tracks.length === 3 && !Doc.looked(), 'the page has the song that the host opened');
check(doc.name === 'HOST' && saved().tracks.length === 3 && own === null, 'and so has the plug-in');

// ---- a status from before the last song, which comes after the engine has said that it has the new one
{
  const params = v => { const l = Array.from({ length: M.NUM_PARAMS }, (_, i) => M.paramGet(M.song, i)); l[0] = v; return l; }, tell = v => events.get('s88status')(JSON.stringify({ ...state(ctx), params: params(v) }));
  const was = M.paramGet(M.song, 0); level(0, 33); await now(); const set = M.paramGet(M.song, 0);
  tell(was); check(set !== was && M.paramGet(M.song, 0) === set, 'an old value that comes late is not put in the song');
  tell(set); tell(was); check(M.paramGet(M.song, 0) === was, 'one that a host moves after that is');
  Doc.undo(); await now();
}

// ---- the window is closed while something is looked at, and opened again
Doc.look('RACK', newTrack, () => false); await now();
check(doc.tracks.length === 4 && saved().tracks.length === 3, 'a rack is looked at, and the window is closed');
const next = await page();
check(next.S88.song.name === 'HOST' && next.S88.song.tracks.length === 3 && doc.tracks.length === 3 && own === null, 'the new window has the song without it');

// ---- the page's own song goes with it: what the engine is never sent, and a studio that it has as several tracks
{
  const { S88: M, S88Doc: Doc, S88Ops: O } = next, note = { s: 4, n: 45, l: 1, v: 90, p: 100, c: 0, r: 1, o: 0 };
  Doc.dispatch([O.set(['labs'], { drone: { root: 40 } }), O.set(['tracks', 1, 'kindWas'], { AUDIO: { mode: 5, clips: [] } })], { label: 'LAB' });
  const H = next.S88Hosts;
  Doc.dispatch(H.mountOps(M.song, 0, 's85', { state: { ...H.get('s85').fresh(), part: 'ALL' } }), { label: 'STUDIO' });
  await status(next); M.commit(); await wait(900);
  check(whole && JSON.parse(whole).labs?.drone.root === 40 && !doc.labs, 'the plug-in is given the whole song, and plays the other');
  check(M.song.tracks.length === 3 && doc.tracks.length === 5, 'where the studio is the three tracks that play it');
  // the session is saved, a note and a level come after, with the window closed; and it is opened again
  const session = copy({ doc: saved(), whole, wholeOf });
  session.doc.tracks[1].patterns[0].notes.push(note); session.doc.tracks[1].level = 12;
  ({ doc, whole, wholeOf } = copy(session)); own = null;
  const later = await page(), s = later.S88.song;
  check(s.labs?.drone.root === 40 && !!s.tracks[1].kindWas?.AUDIO, 'opened again, the labs and the other kinds are there');
  check(s.tracks[0].host?.id === 's85' && s.tracks.length === 3 && s.tracks[1].level === 12 && s.tracks[1].patterns[0].notes.some(n => n.s === 4 && n.n === 45), 'and the studio is one track, with the note and the level that came after elsewhere');
  // and with the window open: the host gives it back
  await status(later);
  later.S88Doc.dispatch([O.set(['labs'], { drone: { root: 50 } })], { label: 'LAB' });
  ({ doc, whole, wholeOf } = copy(session)); own = null; ++restored; await status(later);
  check(later.S88.song.labs?.drone.root === 40 && later.S88.song.tracks.length === 3, 'and with the window open it is the session that counts');
}

console.log(failures ? failures + ' failed' : 'The host saves the song and nothing else');
process.exit(failures ? 1 : 0);
