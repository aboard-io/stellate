// ADVANCE NOTICE (docs/ADVANCE-NOTICE.md): the shadow that a hit throws ahead of itself. Printed on a track of its own
// beside the drums, which stay as they are, so solo gives the shadow alone. S88App.notice is what the room shows.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const { sheets: Desk } = A;
const icon = 'fx:VERBLAB', TYPE = 'ADVANCE NOTICE', PAGE = null;

const table = {
  early: { lo: 1 / 16, hi: 4, def: .5, step: 1 / 16 },
  damage: { lo: 0, hi: 100, def: 55, step: 1 },
  water: { lo: 0, hi: 100, def: 35, step: 1 },
  tone: { lo: 0, hi: 100, def: 50, step: 1 },
  soft: { lo: 0, hi: 100, def: 40, step: 1 },
  level: { lo: 0, hi: 100, def: 50, step: 1 },
};
const keys = Object.keys(table);
const store = Desk.settings('notice', table);
const presets = {
  best: { early: .5, damage: 55, water: 35, tone: 50, soft: 40, level: 50 },
  breath: { early: 1, damage: 40, water: 10, tone: 66, soft: 25, level: 58 },
  draught: { early: 2, damage: 30, water: 60, tone: 34, soft: 0, level: 62 },
  puddle: { early: .25, damage: 80, water: 100, tone: 58, soft: 70, level: 50 },
  rumour: { early: 4, damage: 100, water: 80, tone: 42, soft: 0, level: 56 },
};

/** on: what is being tried. dry, wet: the two sounds. heard: both, shadow or dry */
const wall = { on: null, wet: null, heard: 'both', busy: '', error: '', rev: 0 };
const turn = () => { ++wall.rev; };
async function during(what, run) {
  wall.busy = what;
  wall.error = '';
  turn();
  try { return await run(); } catch (e) {
    wall.error = String(e?.message || e);
    window.S88Host.say(wall.error);
    return false;
  } finally { wall.busy = ''; turn(); }
}
const { total } = Desk;
const whole = (v, lo, hi) => v === undefined || Number.isInteger(v) && v >= lo && v <= hi;

/** the settings for a stretch that begins at bar FROM (from 0): a value every quarter of a bar for each that a lane moves */
function moving(song, from, sheet, bars) {
  const moves = { every: sheet.left.length / bars / 4 };
  for (const k of keys) if (store.moved(song, k))
    moves[k] = Array.from({ length: bars * 4 }, (_, q) => store.at(song, from + q / 4)[k]);
  return { ...store.at(song, from), moves };
}
const layers = () => wall.on ? [
  { sheet: wall.on.sheet, gain: wall.heard === 'shadow' ? 0 : 1 },
  ...wall.wet ? [{ sheet: wall.wet, gain: wall.heard === 'dry' ? 0 : 1 }] : [],
] : [];
const sounding = () => { const now = Desk.at(); return now?.name === 'notice' ? now : null; };

// The shadow is worked out again when a setting moves. While one is on its
// way only the last move is remembered.
let working = null, again = false, last = '';
function cast() {
  const q = wall.on;
  if (!q) return Promise.resolve();
  if (working) { again = true; return working; }
  const how = moving(M.song, q.bar - 1, q.sheet, q.bars), said = q.id + JSON.stringify(how);
  if (said === last) return Promise.resolve();
  working = Desk.work({ tool: 'shadow', sheet: q.sheet, how, page: PAGE }).then(({ sheet }) => {
    if (wall.on !== q) return;
    last = said;
    wall.wet = sheet;
    turn();
    if (sounding()) Desk.change(layers());
  }).finally(() => { working = null; }).then(() => {
    if (!again && wall.on === q) return;
    again = false;
    return cast();
  });
  return working;
}
let ids = 0;
function put(q) {
  if (sounding()) Desk.stop();
  Object.assign(wall, { on: { ...q, id: ++ids }, wet: null });
  turn();
  return cast();
}
function listenError(c, a) {
  if (wall.busy) return msg('notice-busy');
  const bar = a.bar ?? 1, bars = a.bars ?? 1;
  return c.s.tracks[a.t ?? c.t] && whole(bar, 1, 9999) && whole(bars, 1, 4) && bar + bars - 1 <= total(c.s) ? '' : msg('notice-no-bar');
}
function listen(c, a) {
  const t = a.t ?? c.t, bar = a.bar ?? 1, bars = a.bars ?? 1, song = c.s;
  return during('listen', async () => {
    const sheet = await Desk.piece(song, t, bar, bars);
    if (Desk.loud(sheet) < 1e-4) throw new Error(msg('notice-nothing', { track: song.tracks[t].name, bar }));
    await put({ t, bar, bars, track: song.tracks[t].name, sheet });
    return null;
  });
}
/** A rimshot made here, for a song that has no drums yet: two notes of wood and a click, on the third beat of a bar */
function rimshot() {
  const rate = 48000, n = 2 * rate, x = new Float32Array(n);
  let roll = 9;
  for (let i = 0; i < 12000; ++i) {
    const t = i / rate;
    roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0;
    x[rate + i] = .5 * Math.exp(-t * 60) * Math.sin(2 * Math.PI * 1720 * t + .3) + .35 * Math.exp(-t * 45) * Math.sin(2 * Math.PI * 540 * t + 1)
      + .5 * Math.exp(-t * 160) * (roll / 2147483648 - 1);
  }
  return { left: x, right: x.slice(), rate, bpm: 120, step: .125 };
}

// ------------------------------------------------------------ in the song
function printError(c, a) {
  if (wall.busy) return msg('notice-busy');
  const from = a.from ?? 1, to = a.to ?? total(c.s);
  if (!c.s.tracks[a.t ?? c.t] || !whole(from, 1, 9999) || !whole(to, from, total(c.s))) return msg('notice-no-bar');
  return c.s.tracks.length >= A.maxTracks() ? msg('notice-full') : '';
}
function print(c, a) {
  const song = c.s, t = a.t ?? c.t, from = a.from ?? 1, to = a.to ?? total(song), bars = to - from + 1;
  return during('print', async () => {
    const sheet = await Desk.piece(song, t, from, bars);
    const done = await Desk.work({ tool: 'shadow', sheet, how: moving(song, from - 1, sheet, bars), page: PAGE });
    if (Desk.loud(done.sheet) < 1e-5) throw new Error(msg('notice-no-hits', { track: song.tracks[t].name }));
    const now = M.song, name = msg('notice-track', { track: song.tracks[t].name.slice(0, 14) });
    if (now.tracks[t] !== song.tracks[t] || now.tracks.length !== song.tracks.length) throw new Error(msg('notice-changed'));
    const id = await Desk.save(name, { ...done.sheet, bpm: song.bpm || 120 });
    const ops = id > 0 && Desk.beside(M.song, t, name, { media: id, at: (from - 1) * 16, lock: 0, bpm: song.bpm || 120 });
    if (!ops) throw new Error(msg('notice-full'));
    return ops;
  });
}
// Live, it is an insert that waits for the hit and holds the rest of the song back by as much (src/stellate88/AdvanceNotice.cpp).
const slots = tr => tr ? A.inserts(tr) : [];
const knows = () => M.INSERT_TYPES.some(x => x.name === TYPE);
function liveError(c, a) {
  const tr = c.s.tracks[a.t ?? c.t], list = slots(tr);
  if (!tr) return msg('notice-no-bar');
  if (!knows()) return msg('notice-no-engine');
  if (!list.some(x => x?.type === TYPE) && A.insertFree(list) >= 15) return 'The grid holds 15 effects.';
  return '';
}
function live(c, a) {
  const how = store.read(c.s), t = a.t ?? c.t;
  return A.insertOps(t, list => {
    const at = list.findIndex(x => x?.type === TYPE), x = M.insert({ type: TYPE });
    if (at >= 0) x.cell = list[at]?.cell;
    x.p = [Math.round(how.early * 16), how.damage, how.water, how.tone, how.soft, how.level].map(Math.round);
    list[at < 0 ? A.insertFree(list) : at] = x;
    return list;
  });
}

/** where there are drums: the track chosen if it has some, else the first that does. { t, bar }, or null */
const struck = (song, t) => Desk.somewhere(song, t, tr => tr.mode === 3);

A.notice = { table, presets, wall, store, cast, sounding, known: knows, struck, TYPE,
  rimshot: () => put({ t: -1, bar: 1, bars: 1, track: '', sheet: rimshot() }),
  reset() { if (sounding()) Desk.stop(); Object.assign(wall, { on: null, wet: null, heard: 'both', busy: '', error: '' }); last = ''; turn(); } };
window.S88Doc.listeners.push(why => { if (why === 'load') A.notice.reset(); else if (wall.on) cast().catch(() => {}); });

const setError = (c, a) => store.fits(a.key, a.value) ? '' : msg('notice-bad-value');
const HEARD = ['both', 'shadow', 'dry'];
const hearError = (c, a) => a.what !== undefined && !HEARD.includes(a.what) ? msg('notice-bad-value') : wall.on ? '' : msg('notice-empty');
const say = key => ({ icon, label: () => msg('notice-' + key), tip: () => msg('notice-' + key + '-help') });
const needs = () => wall.on ? null : ['notice.listen', {}];
C.defs('notice', [
  { id: 'notice.listen', outside: 'it waits for the sound engine', args: { t: 'int?', bar: 'int?', bars: 'int?' }, ...say('listen'),
    when: (c, a) => !listenError(c, a), whyNot: listenError, gen: () => null, run: listen },
  { id: 'notice.hear', args: { what: 'str?' }, ...say('hear'), needs,
    when: (c, a) => !hearError(c, a), whyNot: hearError, gen: () => null,
    run(c, a) {
      wall.heard = a.what ?? wall.heard;
      turn(); Desk.wake(); // (now, while the hand is down: a browser lets a sound begin then)
      const on = wall.on, play = () => { if (wall.on !== on) return; if (sounding()) Desk.change(layers()); else Desk.play('notice', layers()); };
      if (wall.wet && !working) return play();
      // (the shadow is on its way: it is heard when it has come)
      return cast().then(play, play);
    } },
  { id: 'notice.stop', args: {}, gen: () => null, ...say('stop'), when: () => !!sounding(), whyNot: 'Nothing is playing here', run() { Desk.stop(); } },
  { id: 'notice.print', outside: 'it waits for the sound engine', args: { t: 'int?', from: 'int?', to: 'int?' }, ...say('print'),
    when: (c, a) => !printError(c, a), whyNot: printError, gen: () => null, run: print },
  { id: 'notice.live', args: { t: 'int?' }, writes: ['tracks.*.inserts', 'tracks.*.joins', 'tracks.*.insert'], ...say('live'),
    when: (c, a) => !liveError(c, a), whyNot: liveError, gen: () => ({}), run: live },
  { id: 'notice.set', args: { key: 'str', value: 'num' }, writes: ['labs'], ...say('set'),
    when: (c, a) => !setError(c, a), whyNot: setError, gen: () => ({ key: 'early', value: 1 }),
    run: (c, a) => store.write(c.s, { [a.key]: a.value }) },
  { id: 'notice.use', args: { preset: 'str' }, writes: ['labs'], ...say('use'),
    when: (c, a) => Object.hasOwn(presets, a.preset),
    whyNot: (c, a) => Object.hasOwn(presets, a.preset) ? '' : msg('notice-bad-value'),
    gen: () => ({ preset: 'breath' }), run: (c, a) => store.write(c.s, presets[a.preset]) },
]);
})();
