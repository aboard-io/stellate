// The real Arrange rows and buttons on a small DOM. Capture the lists before
// rasterization so a test can compare even a fraction of a pixel.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { boot } from './headless.js';
import { Node } from './lab-dom.mjs';
import * as picture from '../ui/daw-picture.js';

const H = boot();
await H.ready;
const need = createRequire(import.meta.url);
class Element extends Node {
  isConnected = true;
  scrollLeft = 0;
  scrollTop = 0;
  matches() { return false; }
  getBoundingClientRect() { return {}; }
  querySelectorAll(/** @type {string} */ q) {
    const key = q.match(/^\[data-k="([^"]+)"\]$/);
    if (key) return super.querySelectorAll('*').filter(e => e.dataset.k === key[1]);
    return super.querySelectorAll(q.replaceAll(', ', ','));
  }
}
const make = (/** @type {string} */ tag) => new Element(tag);
const fonts = Object.assign(new EventTarget(), { status: 'loaded' });
const forced = Object.assign(new EventTarget(), { matches: false });
let measured = 10;
Object.assign(globalThis, {
  document: { fonts, getElementsByClassName: () => [], createElement: make },
  S88Frames: { alone: Object }, S88Hold: { rests() {}, over() {} },
  S88SynthIcons: { of: () => ({}) }, S88DawClips: { picture: {} },
  matchMedia: (/** @type {string} */ q) =>
    q.includes('forced-colors') ? forced : { matches: false },
  getComputedStyle: () => ({ getPropertyValue: String })
});
for (const file of ['music-labels', 'kit/plain', 'daw-hands', 'daw-tracks', 'chord-flow', 'daw-rows'])
  need('../ui/' + file + '.js');

/** @typedef {Parameters<typeof picture.lanes>[0]} View */
/** @typedef {Parameters<typeof picture.lanes>[2][number]} Row */
/** @typedef {ReturnType<typeof picture.lanes>} Marks */
/** @typedef {{show(x:number,y:number,scene:Parameters<ReturnType<typeof picture.open>['show']>[2]):void}} Pen */
/** @typedef {{arrange(box:object):Element[], zoom(box:object):void, rest(box:object):void, close(box:object):void}} Tracks */
/** @typedef {{ bars:number, repeat?:number }} Section */
/** @typedef {{ name:string, prog?:string }} Scene */
/** @typedef {Parameters<typeof picture.track>[0]} Clips */
/** @typedef {{ mode:number, kit?:object[], patterns:Clips[number]['list'][number]['pat'][] }} Track */
/** @typedef {{ sections:Section[], tracks:Track[], progs:{id:string,chords:{beats:number}[]}[] }} Song */
/** @typedef {{ startsOf(s:Song):number[], bars(q:Section):number, steps(tr:Track):number,
 * clips(s:Song,t:number):Clips }} Cells */
/** @typedef {{ S88DawTracks:(g:object)=>Tracks, S88DawRows:(g:object)=>object,
 * S88Plain:object, S88:{song:Song}, S88Cells:Cells,
 * S88Doc:{load(s:Song):boolean, undo():void, dispatch(ops:object[]):void},
 * S88Edits:{sceneOf(s:Song,k:number):Scene} }} Page */
/** @param {unknown} value @returns {asserts value is Page} */
function check(value) {
  assert(value && typeof value === 'object' && 'S88DawTracks' in value);
}
/** @type {unknown} */
const page = window;
check(page);
const { S88: M, S88Doc: doc, S88Cells: cells } = page;
Object.assign(page.S88Plain, { slider: () => make('div') });

/** @type {{v:View, main:Marks, head:Marks, rows:Row[]}} */
let frame;
let built = 0, open = 0;
Object.assign(page, { S88DawPicture: {
  ...picture,
  track(/** @type {Parameters<typeof picture.track>} */ ...args) {
    ++built;
    return picture.track(...args);
  },
  open() {
    assert.equal(++open, 1);
    /** @type {Pen} */
    const capture = {
      show(x, y, s) {
        assert(s);
        const v = { from: x, top: y, w: s.room, h: s.high, ppb: s.ppb };
        frame = { v, rows: s.rows, main: picture.lanes(v, s.colors, s.rows, s.meter, s.starts, s.fit),
          head: picture.ruler({ ...v, h: s.head, top: 0 }, s.colors, s.ruler) };
        s.beside(x, v.w);
      }
    };
    return { ...capture, close() { --open; }, paint() {} };
  }
} });
const U = { zoom: 1, k: 0, t: 0, from: 0, shut: true };
const starts = () => cells.startsOf(M.song);
const sceneAt = (/** @type {number} */ k) => page.S88Edits.sceneOf(M.song, k);
const g = {
  U, nice: String, tint: String, color: String, trackSaid: String, sceneAt,
  secBars: cells.bars, secName: (/** @type {number} */ k) => sceneAt(k).name,
  starts, secStart: (/** @type {number} */ k) => starts()[k],
  bars: () => starts().at(-1), barWide: () => U.zoom, zoomFor: () => 1,
  marks: { has: (/** @type {number} */ t) => M.song.tracks[t]?.mode === 4, ruler() {}, clips: () => [], free() {} },
  moves: { lanes: () => [] }, playing: () => false, where: () => 0, set() {},
  keep: (/** @type {()=>void} */ f) => f(), holdName() {}, paint() {},
  fitted: String, wideOf: () => measured, chordName: () => 'C'
};
const tr = page.S88DawTracks({ ...g, X: page.S88DawRows(g) });
const box = { clientWidth: 1000, clientHeight: 850 };
/** @param {string} id @returns {Song} */
const load = id => JSON.parse(readFileSync('ui/songs/' + id + '.json', 'utf8'));

/** @typedef {{ x:number, y:number, w:number, h:number }} Rect */
/** Straight cuts square off the inside corners of adjoining clips and parts.
 * @param {Marks} list @param {string} id */
function boxes(list, id) {
  /** @type {Rect[]} */
  const all = [];
  let cut;
  for (const q of list) {
    if (q.op === 'clip') cut = q;
    if (q.op === 'unclip') cut = undefined;
    if (q.op !== 'rect' || q.id !== id) continue;
    const { x, y, w, h } = cut || q;
    all.push({ x, y, w, h });
  }
  return all;
}
/** @param {Rect[]} actual @param {Rect[]} expected @param {string} kind */
function same(actual, expected, kind) {
  const order = (/** @type {Rect} */ a, /** @type {Rect} */ b) => a.y - b.y || a.x - b.x;
  actual.sort(order);
  expected.sort(order);
  assert.equal(actual.length, expected.length, kind);
  expected.forEach((q, i) => {
    const a = actual[i];
    assert(a);
    for (const field of Object.keys(q)) {
      assert(Math.abs(Reflect.get(a, field) - Reflect.get(q, field)) <= .5,
        kind + ' ' + i + ' ' + JSON.stringify({ a, q }));
    }
  });
}

/** Independently expand the song in steps. Union the visible ink of each
 * pitch after clipping it to its piece. @param {View} v @param {number} rh */
function expected(v, rh) {
  /** @type {Rect[]} */
  const parts = [];
  /** @type {Rect[]} */
  const chords = [];
  /** @type {Rect[]} */
  const clips = [];
  /** @type {Rect[]} */
  const notes = [];
  const x = (/** @type {number} */ bar) => bar * v.ppb - v.from;
  /** @param {Rect[]} list @param {Rect} r */
  function add(list, r) {
    if (r.w > 0 && r.x < v.w && r.x + r.w > 0 &&
      (list === parts || r.y < v.h && r.y + r.h > 0)) list.push(r);
  }
  const s = M.song, at = starts();
  for (const [k, section] of s.sections.entries()) {
    const start = at[k] ?? 0, end = start + cells.bars(section);
    const joined = k + 1 < s.sections.length && g.secName(k) === g.secName(k + 1);
    add(parts, { x: x(start), y: 40, w: (end - start) * v.ppb - Number(!joined), h: rh === 60 ? 24 : 42 });
    const pr = s.progs.find(q => q.id === sceneAt(k).prog) || s.progs[0];
    if (!pr?.chords.length) continue;
    for (let a = start, i = 0; a < end - 1e-6; ++i) {
      const b = Math.min(end, a + (pr.chords[i % pr.chords.length]?.beats || 4) / 4);
      const w = (b - a) * v.ppb;
      add(chords, { x: x(a), y: 2 - v.top, w: w >= 6 ? w - 1 : w, h: 31 });
      a = b;
    }
  }
  for (const [t, track] of s.tracks.entries()) {
    const y = 36 + t * rh - v.top, spb = cells.steps(track), px = v.ppb / spb;
    const all = cells.clips(s, t);
    for (const [i, q] of all.entries()) {
      const next = all[i + 1], a = q.list[0], b = next?.list[0];
      const run = next && a && b && q.list.length === 1 && next.list.length === 1 &&
        q.to === next.from && a.k !== b.k && a.p === b.p && !a.phase && !b.phase;
      const right = x(q.to / spb) - (run ? 0 : 1);
      add(clips, { x: x(q.from / spb), y: y + 2, w: right - x(q.from / spb), h: rh - 5 });
      for (const d of q.list) {
        const p = d.pat, pitches = p.notes.map(n => n.n);
        const hi = Math.max(...pitches), lo = Math.min(...pitches), drums = track.mode === 3;
        const lines = drums ? Math.max(8, track.kit?.length || 0) : hi - lo < 11 ? 13 : hi - lo + 1;
        const dy = (rh - 27) / lines, h = Math.max(1.6, Math.min(5, dy * .8));
        /** @type {Rect[]} */
        const strokes = [];
        for (let o = d.from - d.phase; o < d.to; o += p.len) for (const n of p.notes) {
          const start = (o + n.s) * px + 1 - v.from;
          const width = Math.max(1.4, drums ? Math.min(.8 * px, 5) : (n.l ?? 1) * px - 1);
          const left = Math.max(start, x(d.from / spb));
          const end = Math.min(start + width, x(d.to / spb), right);
          const line = drums ? n.n : (hi - lo < 11 ? (hi + lo) / 2 + 6 : hi) - n.n;
          add(strokes, { x: left, y: y + 21 + (line + .5) * dy - h / 2, w: end - left, h });
        }
        /** @type {Rect | undefined} */
        let last;
        for (const r of strokes.sort((a, b) => a.y - b.y || a.x - b.x)) {
          if (last && r.y === last.y && r.x - (last.x + last.w) <= .5)
            last.w = Math.max(last.w, r.x + r.w - last.x);
          else notes.push(last = r);
        }
      }
    }
  }
  return { parts, chords, clips, notes };
}

/** Test the actual CSS bar expressions and data keys on the buttons.
 * @param {Element} surface */
function verify(surface) {
  const { v, main, head } = frame, rh = box.clientWidth < 640 ? 72 : 60;
  const want = expected(v, rh);
  same(boxes(head, 'part'), want.parts, 'parts');
  const loop = boxes(head, 'loop');
  if (v.from === 0) {
    assert.equal(loop.length, 1);
    assert.equal(loop[0]?.x, 0);
    assert(head.some(q => q.op === 'text' && q.y === 31 && q.text === '1' && q.x === 5));
  }
  for (const q of head) if (q.op === 'text' && q.y === 31)
    assert(Math.abs(q.x - ((Number(q.text) - 1) * v.ppb + 5 - v.from)) <= .5);
  same(boxes(main, 'chord'), want.chords, 'chords');
  same(boxes(main, 'clip'), want.clips, 'clips');
  same(boxes(main, 'note'), want.notes, 'notes');
  const lane = surface.querySelector('.lane');
  assert(lane);
  const ppb = parseFloat(Reflect.get(lane.style, '--bar'));
  assert.equal(ppb, v.ppb);
  const rows = lane.querySelectorAll('.track');
  for (const r of want.clips) {
    const t = Math.round((r.y + v.top - 38) / rh), row = rows[t], track = M.song.tracks[t];
    assert(row && track);
    const at = r.x + v.from + r.w / 2;
    const hit = row.querySelectorAll('.cell').find(button => {
      const size = (/** @type {string} */ key) =>
        ppb * parseFloat(Reflect.get(button.style, key).split('* ')[1]);
      return at >= size('left') && at < size('left') + Math.max(4, size('width') - 1);
    });
    const clips = cells.clips(M.song, t);
    const step = at / ppb * cells.steps(track);
    const i = clips.findIndex(q => q.from <= step && step < q.to), k = clips[i]?.list[0]?.k;
    const n = clips.slice(0, i).filter(q => q.list[0]?.k === k).length;
    assert.equal(hit?.tag, 'button');
    assert.equal(hit?.dataset.k, 'c' + k + '.' + t + (n ? '.' + n : ''));
  }
}
function draw() {
  const [surface] = tr.arrange(box);
  assert(surface);
  return surface;
}
function fresh() {
  draw();
  const was = frame;
  tr.close(box);
  draw();
  assert.deepEqual(frame.main, was.main);
  assert.deepEqual(frame.head, was.head);
}
/** @param {string} name */
function exercise(name) {
  const s = load(name === 'river' ? name : 'trance-gate');
  if (name === 'dense') {
    const p = s.tracks[1]?.patterns[0];
    assert(p);
    p.notes = Array.from({ length: 4096 }, (_, i) =>
      ({ s: i % 64, n: 32 + Math.floor(i / 64), l: 1, v: 96 }));
  }
  assert(doc.load(s), name + ' loaded');
  U.from = 0;
  fresh();
  const before = built;
  for (const width of [390, 1100, 1600]) {
    box.clientWidth = width;
    box.clientHeight = width === 1100 ? 362 : 850;
    const surface = draw();
    const button = surface.querySelector('.cell');
    assert(button);
    for (const scale of [5.25, 21, 107.625, 190]) for (const from of [0, 3.125, 19.75]) {
      U.zoom = scale;
      U.from = from;
      surface.scrollTop = from === 0 ? 0 : 108;
      const lane = surface.querySelector('.lane');
      assert(lane);
      const was = Reflect.get(lane.style, '--bar');
      tr.zoom(box);
      assert.equal(Reflect.get(lane.style, '--bar'), was);
      const moving = frame;
      Reflect.get(button, 'getBoundingClientRect')();
      assert(!lane.classList.contains('zooming'));
      verify(surface);
      assert.deepEqual(frame.main, moving.main);
      assert.deepEqual(frame.head, moving.head);
    }
  }
  const visible = frame;
  tr.rest(box);
  assert.equal(open, 0);
  draw();
  assert.deepEqual(frame.main, visible.main);
  assert.deepEqual(frame.head, visible.head);
  assert.equal(built, before, 'zooming and scrolling reuse all patterns');
  if (name === 'dense') {
    assert.equal(M.song.tracks[1]?.patterns[0]?.notes.length, 4096);
    U.zoom = 5;
    U.from = 0;
    draw();
    assert(boxes(frame.main, 'note').length < 4096);
  }
  U.zoom = 18;
  U.from = 0;
  draw().scrollTop = 0;
  draw();
  const old = frame.main;
  const piece = cells.clips(M.song, 0).flatMap(c => c.list).find(d => d.pat.notes.length);
  assert(piece);
  doc.dispatch([{ op: 'set', path: ['tracks', 0, 'patterns', piece.p, 'notes'], value: [] }]);
  draw();
  assert.notDeepEqual(old, frame.main);
  assert.equal(built, before + 1, 'only one new track');
  fresh();
  doc.undo();
  fresh();
  assert.deepEqual(frame.main, old);
  console.log(name, '36 views, buttons, edit, undo and rebuild OK');
}
for (const name of ['trance-gate', 'river', 'dense']) exercise(name);
// The actual button stays under the hand. No redraw or second dispatch
// should be needed to give the browser the right touch-action.
function controls() {
  const surface = draw(), lane = surface.querySelector('.lane');
  const button = surface.querySelector('.cell'), part = surface.querySelector('.sec');
  assert(lane && button && part);
  for (const kind of ['touchend', 'pointerdown', 'contextmenu']) {
    U.zoom += 10;
    tr.zoom(box);
    /** @type {typeof frame} */
    const moving = frame;
    assert.equal(Reflect.get(lane.querySelector('.ruler')?.style || {}, '--bar'), U.zoom + 'px');
    const wide = Math.round(U.zoom * (g.bars() || 0));
    assert.equal(Reflect.get(lane.querySelector('.chords')?.style || {}, 'width'), wide + 'px');
    const row = lane.querySelector('.track');
    assert(row);
    assert.equal(Reflect.get(row.style, '--bar'), `calc((100% - 54px) / ${g.bars()})`);
    const hear = H.winH[kind];
    assert(hear);
    hear({ type: kind, target: button, touches: [] });
    assert(!lane.classList.contains('zooming'));
    assert.equal(surface.querySelector('.cell'), button);
    assert.equal(surface.querySelector('.sec'), part);
    assert.equal(frame, moving);
  }
  for (measured of [15, 19]) {
    const was = frame;
    fonts.dispatchEvent(new Event('loadingdone'));
    assert.notEqual(frame.head, was.head);
    assert.equal(frame.rows[0]?.chords?.[0]?.words[0]?.[1], measured);
  }
  const beforeColors = frame;
  forced.matches = true;
  forced.dispatchEvent(new Event('change'));
  assert.notEqual(frame.head, beforeColors.head);
  assert.notEqual(frame.main, beforeColors.main);
}
// Another paint can end a glide before the delayed toolbar update.
function limits() {
  U.zoom = 2;
  const surface = draw(), cell = surface.querySelector('.cell');
  const disabled = () => ['narrow', 'fit', 'wide'].map(key =>
    surface.querySelector(`[data-k="${key}"]`)?.getAttribute('aria-disabled'));
  const middle = ['false', 'false', 'false'];
  assert.deepEqual(disabled(), middle);
  for (const edge of [1, 12]) {
    U.zoom = edge;
    tr.zoom(box);
    assert(cell);
    Reflect.get(cell, 'getBoundingClientRect')();
    assert.deepEqual(disabled(), edge === 1 ?
      ['true', 'true', 'false'] : ['false', 'false', 'true']);
    U.zoom = 2;
    tr.zoom(box);
    draw();
    assert.deepEqual(disabled(), middle);
  }
}
limits();
controls();
tr.close(box);

assert.equal(open, 0);
// Scroll past both edges of a long or tall song. A short move keeps the
// original drawing. The next one covers the viewport without growing.
for (const [room = 0, margin = 0] of [[252, 63], [1400, 72], [380, 90]]) {
  const length = 50000;
  let at = 0;
  for (const step of [13, -41]) {
    for (let x = step > 0 ? 0 : length - room; x >= 0 && x <= length - room; x += step) {
      const next = picture.span(x, room, length, margin, at);
      if (x === 13) assert.equal(next.at, 0);
      assert(next.at <= x && next.at + next.size >= x + room);
      assert(next.at >= 0 && next.at + next.size <= length);
      assert.equal(next.size, room + 2 * margin);
      at = next.at;
    }
  }
}

// A full song of repeated drum strokes collapses to one per pad. The
// highest velocity survives, and pad 36 cannot paint on the next track.
const pat = { len: 16, notes: Array.from({ length: 256 }, (_, i) =>
  ({ s: i % 16, n: Math.floor(i / 16), v: i % 16 === 7 ? 127 : 60 })) };
pat.notes.push({ s: 0, n: 36, v: 80 });
const piece = { from: 0, to: 4096, p: 0, k: 0, phase: 0, name: '', pat };
const music = picture.track([{ ...piece, list: [piece] }], 16, 16, String);
const pads = Array.from({ length: 16 }, (_, index) =>
  ({ music, y: (index + 1) * 60, h: 60, pad: { index, skip: [] } }));
const view = { from: 0, top: 0, ppb: 5, w: 1280, h: 1200 };
const colors = picture.palette(document.body);
const marks = picture.lanes(view, colors, [{ y: 0, h: 60, music }, ...pads],
  { bar: 16, beat: 4 }, [], String);
const notes = boxes(marks, 'note'), hits = boxes(marks, 'hit');
assert.equal(notes.length, 16);
assert(notes.every(q => q.y >= 2 && q.y + q.h <= 57 && q.x === 1 && q.w === 1278));
assert.equal(hits.length, 16);
assert(hits.every(q => q.h === 48 && q.x === 0 && q.w === 1280 + 1 - 5 / 16));
const chord = { at: 1, long: 5, cut: true, on: false, hue: '#abc123', words: [] };
const harmony = picture.lanes(view, colors, [{ y: 0, h: 36, chords: [chord] }],
  { bar: 16, beat: 4 }, [], String);
assert.deepEqual(harmony.filter(q => q.op === 'clip').map(q => [q.x, q.w]), [[5, 3], [26, 3]]);
assert(harmony.some(q => q.op === 'rect' && q.color === colors.hot && q.w === 24 && q.r === 3));
