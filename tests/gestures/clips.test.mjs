// The buttons on the song rows use S88DawHands.hears (daw-tracks.js and daw-marks.js).
// The same two bars as notes and as a recording. At 120 bpm a bar is 96,000 frames.
import assert from 'node:assert/strict';
import { pairs } from '../../ui/lib/command-graph/index.js';
import { begin } from '../../tools/compose/session.cjs';
import { glass, history, walk } from './glass.mjs';

const { M, C } = await begin(), D = window.S88Doc, A = window.S88App, K = window.S88Clips, t = 2;
await C.run('song.init');
C.exec('track.select', { t }); A.U.page = 'notes';
C.exec('note.add', { notes: [{ s: 2, n: 60, l: 2 }] });
C.exec('cell.clear', { t: 3, at: 0 });
C.exec('cell.trim', { t, at: 0, from: 2, to: 4 });
const notes = JSON.stringify(M.song), audio = JSON.parse(notes);
const bar = 96000, take = { id: 77, kind: 'AUDIO', name: 'Take', rate: 48000, frames: 4 * bar };
M.takes = [take];
Object.assign(audio, { bpm: 120, tempo: [], swell: 0 });
Object.assign(audio.tracks[t], { mode: 4, clips: [{ media: take.id, at: 32, lock: 0, from: bar, len: 2 * bar }] });
const songs = { notes, audio: JSON.stringify(audio) };
const media = { rate: () => take.rate, len: () => take.frames };
function clips(/** @type {number} */ i) {
  const track = M.song.tracks[i];
  if (!track) throw Error('Missing test track');
  return track.clips;
}
const clipSpans = (/** @type {number} */ i) => clips(i).map(c => ({ from: c.at / 16, to: K.geo(c, media, K.clock(M.song, M.tempoMap(M.song))).end / 16, name: take.name }));

const rows = pairs({ kind: ['notes', 'audio'], on: ['body', 'left', 'right'], by: ['touch', 'mouse', 'pen'],
  snap: [1, 'auto', 0], alt: [false, true], scale: [1, 1.5] });
function machine(c) {
  const touch = c.by === 'touch', body = c.on === 'body';
  const stop = { up: 'rest', cancel: 'rest', ...touch && { second: 'lost' } };
  return { start: 'rest', states: {
    rest: { down: 'pressed', pick: 'rest', ...touch && { unchosen: 'scrolling' } },
    pressed: { shake: 'pressed', go: 'dragging', ...stop },
    dragging: { go: 'dragging', back: 'home', ...!body && { stretch: 'extended' }, ...body && { toggleAlt: 'switched', wrong: 'blocked', ...c.kind === 'notes' && { across: 'other' } }, ...stop },
    home: { up: 'rest' }, ...!body && { extended: { up: 'rest' } },
    ...body && { switched: { up: 'rest' }, blocked: { up: 'rest', go: 'dragging' }, ...c.kind === 'notes' && { other: { up: 'rest' } } },
    ...touch && { scrolling: { swipe: 'scrolling', cancel: 'rest' }, lost: { swipe: 'lost', up: 'rest' } },
  } };
}
const peaks = new Float32Array(take.frames / 64 * 2);
let setting;
const g = glass(['ui/kit/plain.js', 'ui/kit/hold.js', 'ui/daw-hands.js', 'ui/daw-clips.js', 'ui/daw-marks.js'], {
  S88: M, S88App: A, S88Doc: D, S88C: C, S88Cells: window.S88Cells, S88Clips: K, S88Ops: window.S88Ops,
  S88L10n: window.S88L10n, S88Edits: window.S88Edits, S88Daw: { plug() {} },
  S88Takes: { PEAK: 64, info: () => take, picture: () => peaks },
  navigator: {}, matchMedia: () => ({ matches: setting.by === 'touch' }), localStorage: { getItem: () => JSON.stringify(setting.snap) },
});
const { win, doc, root } = g, { h } = win.S88Plain, ppb = 100;
const create = doc.createElement;
doc.createElement = tag => {
  const e = create(tag);
  if (tag === 'canvas') e.getContext = () => ({ fillRect() {} });
  return e;
};
function start(c) {
  setting = c;
  D.load(JSON.parse(songs[c.kind]));
  const past = history(M, D, () => C.exec('insert.add', { t: 1, type: 'FUZZLAB' }));
  const calls = [], says = [], U = { t, k: 0, ppb }, act = (id, args) => { calls.push(id); return C.exec(id, args); };
  const helpers = { U, clipSpans, nice: x => x, color: () => 'red', act, bars: () => 8, say: s => says.push(s), paint() {}, playing: () => true };
  const hand = win.S88DawHands(helpers), [clip] = hand.clips(t);
  helpers.TR = { hand };
  assert.deepEqual([clip.from, clip.to], [2, 4]);
  const tracks = [t, 3, 4].map(i => h('div', { class: 'track', 'data-t': i }));
  const left = h('div', { class: 'left' }), box = h('div', { class: 'surface' }, left, h('div', { class: 'lane' }, tracks));
  root.replaceChildren(box);
  left.offsetWidth = 100; box.scrollLeft = 0; box.box = { left: 0, top: 0, width: 1600, height: 600 };
  doc.elementsFromPoint = (x, y) => [tracks[Math.floor(y / 60) - 1]];
  const r = { c, hand, past, U, calls, says, box, tracks, p: g.hand(c.by), second: g.hand('touch'), y: 90, dest: 0 };
  r.press = chosen => {
    if (chosen) hand.choose(clip);
    const row = tracks[0];
    if (c.kind === 'audio') row.append(...win.S88DawMarks(helpers).clips(t, ppb, 60));
    else row.append(h('button', { class: 'cell full', 'aria-pressed': String(chosen), ...hand.hears(clip, () => { r.open = true; }, chosen) }));
    const el = r.el = row.firstChild;
    el.offsetWidth = 198;
    el.box = { left: 300 * c.scale, top: 60, width: el.offsetWidth * c.scale, height: 60 };
    const edge = c.by === 'touch' ? 14 : 6;
    r.x = el.box.left + (c.on === 'body' ? 99 : c.on === 'left' ? edge : 198 - edge) * c.scale;
    r.p.down(el, r.x, r.y, { altKey: c.alt });
  };
  return r;
}
// The body goes well clear of the original. Both ends go inward.
function go(r, dest = 0) {
  r.dest = dest;
  const dx = { body: 272, left: 72, right: -72 }[r.c.on];
  r.p.move(r.x + dx * r.c.scale, r.y + 60 * dest, { altKey: r.c.alt });
}
const does = {
  pick(r) {
    r.press(false);
    r.p.up();
    r.el.dispatchEvent(new win.Event('click', { detail: 1, clientX: r.x }));
    assert.equal(r.hand.chosen()?.from, 2);
  },
  down: r => r.press(true), unchosen: r => r.press(false), shake: r => r.p.move(r.x + 2, r.y),
  go: r => go(r), across: r => go(r, 1), wrong: r => go(r, 2),
  toggleAlt: r => r.p.move(r.p.x, r.p.y + 1, { altKey: !r.c.alt }),
  stretch: r => r.p.move(r.x + (r.c.on === 'left' ? -200 : 200) * r.c.scale, r.y),
  back: r => r.p.move(r.x, r.y, { altKey: r.c.alt }), swipe: r => r.p.move(r.x + 120, r.y),
  second: r => r.second.down(root, 100, 20), cancel: r => r.p.cancel(),
  up(r, { from }) {
    r.p.up(); r.second.up();
    // A click following the drag must not select the old place or open the clip.
    if (from !== 'lost') r.el.dispatchEvent(new win.Event('click', { detail: 1, clientX: r.p.x }));
  },
};
function expected(c, state) {
  if (state === 'extended') {
    // A recording can only grow as far as the take. A pattern repeats.
    const extra = c.kind === 'audio' ? 1 : 2;
    return c.on === 'left' ? [2 - extra, 4] : [2, 4 + extra];
  }
  const home = state === 'home';
  const by = home ? 0 : c.snap === 1 ? 1 : c.snap === 'auto' ? 0.75 : c.kind === 'notes' ? 0.75 : 0.72;
  return c.on === 'left' ? [2 + by, 4] : c.on === 'right' ? [2, 4 - by] : home ? [2, 4] : [4 + by, 6 + by];
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' instead of ' + b);
function look(r, { from, by, to }) {
  const { c, el, box, hand, calls } = r, body = c.on === 'body', copy = body && (to === 'switched' || from === 'switched' ? !c.alt : c.alt);
  const moving = ['dragging', 'switched', 'extended', 'home', 'blocked', 'other'].includes(to);
  const ghost = box.querySelector('.cellghost'), guide = box.querySelector('.guide');
  assert.equal(!!ghost, moving, 'clip preview'); assert.equal(!!guide, moving, 'guide');
  assert.equal(el.classList.contains('going'), moving && !copy);
  assert.equal(win.S88Plain.dragging, moving);
  assert.equal(win.S88Hold.held, moving || to === 'pressed');
  if (moving) {
    const [a, b] = expected(c, to);
    assert.ok(ghost.parentNode === r.tracks[r.dest], 'wrong row');
    near(parseFloat(ghost.style.left), a * ppb);
    near(parseFloat(ghost.style.width), (b - a) * ppb - 1);
    near(parseFloat(guide.style.left), (c.on === 'right' ? b : a) * ppb);
    assert.equal(ghost.classList.contains('no'), to === 'blocked');
    assert.equal(ghost.dataset.said.startsWith('+ '), copy);
  }
  if (to !== 'rest') { assert.deepEqual(calls, []); return r.past.unchanged(); }
  g.wait(1);
  const wrote = by === 'up' && ['dragging', 'switched', 'other', 'extended'].includes(from);
  const command = c.kind === 'audio' ? copy ? 'clip.add' : body ? 'clip.move' : 'clip.trim' : body ? 'cell.move' : 'cell.trim';
  assert.deepEqual(calls, wrote ? [command] : []);
  assert.equal(r.says.length, Number(from === 'blocked' && by === 'up'));
  if (by === 'pick') {
    assert.ok(!r.open);
    assert.equal(r.U.tab, c.by === 'touch' ? undefined : 'notes', 'first press shows the clip on a wide screen');
  } else if (from !== 'pressed') assert.ok(!r.open && !r.U.tab, 'drag opened the clip');
  if (wrote) {
    const [a, b] = expected(c, from), chosen = hand.chosen();
    assert.equal(chosen?.t, t + r.dest); near(chosen.from, a); near(chosen.to, b);
    const all = [...hand.clips(t), ...hand.clips(3)];
    assert.equal(all.length, copy ? 2 : 1);
    if (copy) assert.ok(all.some(q => q.t === t && q.from === 2 && q.to === 4), 'original lost');
    if (c.kind === 'audio') {
      const q = clips(t)[chosen.i];
      if (!q) throw Error("Missing selected clip");
      assert.equal(q.media, take.id); near(q.len, (b - a) * bar); near(q.from, (body ? 1 : a - 1) * bar);
    } else assert.ok(window.S88Cells.clips(M.song, chosen.t).some(q => q.from === a * 16 && q.list[0].pat.notes.some(n => n.n === 60)));
  }
  r.past.finish(wrote);
}
await walk('clips on song rows', rows, machine, start, does, look);
