// A TRACK THAT PLAYS ANOTHER'S INSTRUMENT (track.playsInto; ui/daw-tracks.js midiInto): nothing that would do nothing is offered on it,
// here, on the Map and in the menus of automation; what is frozen has its notes; and the page and the engine agree on when a link holds.
//   S88_ENGINE_DIR=build/all node tests/midi-track.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), ui = fileURLToPath(new URL('../ui/', import.meta.url));
const H = require('./headless.js').boot();
await H.ready;
const { S88: M, S88App: A, S88Doc: D, S88C: C, S88Ops: O, S88Edits: E } = window;
for (const f of ['export-core', 'song-automation', 'export-page']) require(`../ui/${f}.js`);
const X = window.S88Export, at = resolve(process.env.S88_ENGINE_DIR || ui, 's88engine'), factory = require(at + '.js'), roms = { wasm: readFileSync(at + '.wasm') };
const ok = s => console.log('ok   ' + s);

/** how loud the song is, or what one of its tracks gives to a take */
async function peak(song, printTrack) {
  const engine = await X.openEngine(factory, roms, 48000);
  const r = await X.render(engine, { ...window.S88ExportPage.plan(song, { rate: 48000, format: '32f', tail: 0 }), printTrack });
  return new Float32Array(await new Blob(r.files[0].parts.slice(1)).arrayBuffer()).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
}
const NOTE = [{ s: 0, n: 60, l: 4, v: 100 }], KEYS = 1, PAD = 2, OTHER = 3;
/** four tracks of notes, and only PAD has any; then two kits */
function fresh(...ops) {
  const s = A.INIT.song();
  s.sections = s.sections.slice(0, 1); s.sections[0].bars = 1;
  s.tracks = [['LOW', 1], ['KEYS', 2], ['PAD', 3], ['OTHER', 6], ['KIT', 0], ['MORE', 4]].map(([name, from], t) => ({ ...s.tracks[from], name, patterns: [{ ...s.tracks[from].patterns[0], notes: t === PAD ? NOTE : [] }] }));
  D.load(s);
  if (ops.length) D.dispatch(ops);
}
const into = (t, to) => O.set(['tracks', t, 'playsInto'], to);

// ---- 1: a frozen track is a recording: nothing new can play on it, and it says so
{
  fresh();
  A.printTake = async () => 7;
  assert.ok(await C.exec('track.freeze', { t: KEYS }));
  assert.match(E.whyNotInto(M.song, PAD, KEYS), /KEYS is frozen/);
  assert.ok(!C.when('track.playsInto', { t: PAD, value: KEYS + 1 }));
  assert.match(C.whyNot('track.playsInto', { t: PAD, value: KEYS + 1 }), /KEYS is frozen/);
  assert.deepEqual(E.playInto(M.song, PAD, KEYS), []);
  C.exec('track.unfreeze', { t: KEYS });
  assert.ok(C.when('track.playsInto', { t: PAD, value: KEYS + 1 }));
  // (one that played on it already is in the take, and still says where it plays)
  D.dispatch([into(PAD, KEYS)]);
  assert.ok(await C.exec('track.freeze', { t: KEYS }));
  assert.equal(E.playsInto(M.song, PAD), KEYS); assert.equal(E.whyNotInto(M.song, PAD, KEYS), '');
  ok('a frozen track takes no new notes, and says why');
}
// ---- 2: the notes are in the take of the instrument, and nothing else can be printed
{
  fresh(into(PAD, KEYS));
  const own = await peak(A.printSource(M.song, PAD), PAD), its = await peak(A.printSource(M.song, KEYS), KEYS);
  assert.equal(own, 0, 'the track has no sound of its own'); assert.ok(its > .001, 'its notes are in the take of the instrument: ' + its);
  let printed = 0;
  A.printTake = async () => { ++printed; return 8; };
  for (const id of ['track.freeze', 'track.bounceInPlace']) {
    const was = M.song;
    assert.ok(!C.when(id, { t: PAD })); assert.match(C.whyNot(id, { t: PAD }), /PAD plays KEYS/);
    assert.ok(!await C.exec(id, { t: PAD })); assert.equal(M.song, was);
  }
  assert.equal(printed, 0);
  // (the take of the instrument beside it: what is in it is not heard twice)
  assert.ok(await C.exec('track.bounceInPlace', { t: KEYS }));
  const heard = M.song.tracks.filter(tr => !tr.mute).map(tr => tr.name);
  assert.ok(!heard.includes('KEYS') && !heard.includes('PAD') && heard.includes('KEYS audio'), heard.join());
  D.undo(); assert.ok(!M.song.tracks[PAD].mute, 'one step of Undo');
  // (given another's instrument, a frozen track is no recording any more)
  fresh(); assert.ok(await C.exec('track.freeze', { t: PAD })); C.exec('track.playsInto', { t: PAD, value: KEYS + 1 });
  assert.ok(!M.song.tracks[PAD].freeze && E.playsInto(M.song, PAD) === KEYS);
  ok('only the instrument is frozen or bounced, with the notes of all that play it');
}
// ---- 3: the page and the engine have one rule
{
  // the page says who has an instrument of its own: in the engine each of those can be heard alone, and no other
  const links = async why => { for (const t of [KEYS, PAD, OTHER]) {
    const alone = { ...M.song, tracks: M.song.tracks.map((tr, k) => ({ ...tr, patterns: tr.patterns.map(p => ({ ...p, notes: k === t ? NOTE : [] })) })) };
    assert.equal(await peak(alone, t) > 0, E.playsInto(M.song, t) < 0, why + ': ' + M.song.tracks[t].name);
  } };
  fresh(into(PAD, KEYS)); await links('a link');
  fresh(into(KEYS, OTHER), O.set(['limits'], { tracks: 3 }));
  assert.equal(E.playsInto(M.song, KEYS), -1); assert.deepEqual(E.handsOf(M.song, OTHER), []);
  assert.ok(await peak({ ...M.song, tracks: M.song.tracks.map((tr, k) => k === KEYS ? { ...tr, patterns: tr.patterns.map(p => ({ ...p, notes: NOTE })) } : tr) }, KEYS) > 0, 'the engine plays its own too');
  assert.ok(!C.when('track.playsInto', { t: PAD, value: OTHER + 1 })); assert.match(C.whyNot('track.playsInto', { t: PAD, value: OTHER + 1 }), /OTHER is past/);
  // (the song keeps the link, as a text too, for when there is room again)
  const text = window.S88SongSpl.write(M.song); assert.match(text, /playsInto/);
  D.dispatch([O.set(['limits'], { tracks: 4 })]); assert.equal(E.playsInto(M.song, KEYS), OTHER); await links('with room for four');
  fresh(into(KEYS, PAD), into(PAD, OTHER)); assert.equal(E.playsInto(M.song, KEYS), -1); await links('no chain');
  ok('a link holds on the page when it holds in the engine');
}

// ======================================================================= the page's own code, with no page: elements are only what they were made of
const el = (tag, o, ...kids) => ({ tag, ...o, kids: kids.flat(9).filter(Boolean), style: {}, dataset: {}, contains: () => false, remove() {}, append(...k) { this.kids.push(...k.flat(9)); }, replaceChildren(...k) { this.kids = k.flat(9).filter(Boolean); }, querySelectorAll: () => [] });
const said = e => typeof e === 'string' ? [e] : (e?.kids || []).flatMap(said), midiInto = t => E.playsInto(M.song, t);
let menu = null;
const plain = { h: el, icon: n => 'icon ' + n, fader: o => 'fader ' + o.label, slider: o => 'send ' + o.id, menu: (_, items) => { menu = items.filter(Boolean); }, closeMenu() {}, range: o => 'range ' + o.id };
const TR = { midiInto, midiTo: (t, id) => 'MIDI to ' + M.song.tracks[midiInto(t)].name, mute: t => 'M' + t, solo: t => 'S' + t, volume: id => 'volume ' + id, place: id => 'pan ' + id, meter: t => 'meter ' + t };
/** a file of the page, in a window that has the song's own things and these */
const page = (name, file, more) => {
  const w = new Proxy({ S88Plain: plain, matchMedia: () => ({ matches: false }), addEventListener() {}, setTimeout, localStorage: { getItem: () => null, setItem() {} }, ...more }, { get: (o, k) => k in o ? o[k] : globalThis[k], has: () => true });
  w.window = w;
  new Function('window', 'document', 'matchMedia', 'addEventListener', 'localStorage', readFileSync(join(ui, file), 'utf8'))(w, { styleSheets: [], activeElement: null, addEventListener() {} }, w.matchMedia, w.addEventListener, w.localStorage);
  return w[name];
};
const Looks = { toLevel: x => x, toUp: x => x, dbText: String, INK: '#000' };

// ---- 6: on the Map
{
  const sentTo = ({ t }) => M.song.buses.map((_, k) => k).filter(k => M.song.tracks[t].sends?.[k] > 0);
  const g = { TR, U: { t: 0 }, tick: 1, ways: () => ({ sentTo }), busName: id => id, busColor: () => '#123456', nice: x => x, color: () => '#123456', set: () => () => {}, paint() {}, playing: () => false, bars: () => 1 };
  const seen = () => { // every channel and row of effects, near enough for all that they have
    const things = page('S88SurfaceNear', 'surface-near.js', { S88DawTracks: Looks, S88SurfacePlan: { slots: () => ({ w: 200, gap: 4 }) } })(g), box = el('div');
    ++g.tick;
    things.put(box, { w: 9000, h: 9000, of: id => { const m = /^t(\d+)\.(strip|effects)$/.exec(id); return m && { x: m[2] === 'strip' ? 3000 : 100, y: 100 + m[1] * 400, w: 500, h: 300 }; } }, 0);
    return said(box);
  };
  fresh(); assert.ok(seen().includes('volume near.lv' + PAD) && seen().includes('pan near.pn' + PAD));
  fresh(into(PAD, KEYS), O.set(['tracks', PAD, 'inserts'], [{ type: 'DRIVE', mix: 80, p: [48, 64, 55, 64] }]));
  const all = seen();
  assert.ok(all.includes('MIDI to KEYS') && all.includes('M' + PAD) && all.includes('S' + PAD), all.join());
  assert.deepEqual(all.filter(x => new RegExp(`(near\\.(lv|pn|send|fx)|meter )${PAD}\\b`).test(x)), [], 'nothing of a channel that nothing goes through');
  assert.ok(all.includes('volume near.lv' + KEYS), 'the instrument has its own');

  const joins = () => page('S88SurfaceMap', 'surface-map.js', { S88DawTracks: Looks, S88SurfaceNear: () => ({}), S88SurfacePlan: { LANES: [], STAGES: [] } })(g, { pictures: {}, changed() {} }).flow.joins();
  const mine = joins().filter(j => j.from.startsWith(`t${PAD}.`));
  assert.deepEqual(mine, [], 'nothing of its own goes to the mix');
  assert.ok(joins().some(j => j.from === `t${KEYS}.strip` && j.to === 'master'));
  D.dispatch([into(PAD, undefined)]); assert.ok(joins().some(j => j.from === `t${PAD}.strip` && j.to === 'master'), 'its own again');
  ok('the Map has where the notes go, and none of the mixing');
}
// ---- 7: and what changes over the song
{
  const g = { TR, U: { t: 0 }, nice: x => x, color: () => '#123456', bars: () => 1, moves: { lanes: () => [] }, padsOf: tr => tr.kit.map((_, k) => 'drum ' + k), paint() {}, say() {}, act: (id, a) => C.exec(id, a) };
  const rows = page('S88DawRows', 'daw-rows.js', { S88ChordFlow: () => ({}) })(g);
  fresh(); rows.laneMenu(null, PAD); const own = menu.length; assert.ok(own > 5); assert.match(menu[0].head, /PAD/);
  assert.ok(rows.laneFor(`tracks.${PAD}.level`), 'a level can have a line');
  fresh(into(PAD, KEYS));
  assert.equal(rows.laneFor(`tracks.${PAD}.level`), null); assert.ok(rows.laneFor(`tracks.${KEYS}.level`));
  rows.laneMenu(null, PAD); assert.match(menu[0].head, /KEYS/, 'what moves it is on the instrument');
  assert.ok(!C.when('auto.add', { track: PAD, param: 'level' })); assert.match(C.whyNot('auto.add', { track: PAD, param: 'level' }), /PAD plays KEYS/);
  assert.ok(C.when('auto.add', { track: PAD, param: 'master', module: 'master' }), "the song's own line is not the track's");
  assert.ok(C.exec('auto.add', { track: KEYS, param: 'level' }) !== false && M.song.automation.length === 1);
  ok('no line of automation is offered where it would move nothing');
}
// ---- 4: a kit that is not played has no drums to show
{
  fresh(into(5, 4));
  assert.ok(C.when('track.drums', { t: 4 }) && !C.when('track.drums', { t: 5 })); assert.match(C.whyNot('track.drums', { t: 5 }), /MORE plays the drums of KIT/);
  ok('a kit that is not played shows no drums of its own');
}
assert.deepEqual(H.errors, []);
process.exit(0);
