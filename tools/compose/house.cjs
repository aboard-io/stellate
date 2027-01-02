// THE APP WITH NO PAGE, for the players beside this file who do not write notes: its library, its start page, its lessons. What is
// here is only what a browser would give: elements, a screen of a size, a hand and a keyboard. What is found, offered, drawn and
// answered is the app's own code, run as it is.
//   const a = await house(); a.fresh(); a.library.search('echo'); a.weigh()
'use strict';
const { begin } = require('./session.cjs');
const fs = require('node:fs'), path = require('node:path');
const UI = path.join(__dirname, '../../ui'), need = (/** @type {string} */ f) => require(path.join(UI, f));
/** @param {unknown} w @returns {w is HouseHost} */
const booted = w => !!w && typeof w === 'object' && 'S88App' in w && 'S88Edits' in w;
/** what the app's scripts have left in the window */
function page() { if (!booted(window)) throw Error('The app is not running'); return window; }
/** a phone held upright, in rows of the library: 844 px less its bar, its search and the keyboard */ const SCREEN = 9;
/** seconds: a motion of a finger, a key of a phone, a row read, and a wait to see what came */
const COST = { motion: 1.1, key: 0.3, row: 0.25, look: 0.8 };

async function house() {
  const b = await begin();
  /** @type {string[]} */ const said = [];
  const { C, M } = b, W = page(), A = W.S88App, hand = C.hand;
  for (const f of ['lib/l10n', 'doc-search', 'library-families', 'sound-kinds', 'audition', 'daw-blank', 'find-words', 'browse-hear', 'browse', 'library-preview']) need(f);
  // (the library asks for scripts of the page by an element. Here an element is a file read)
  const loader = { createElement: () => ({}), body: { append(/** @type {{ src: string, onload(): void }} */ s) { need(s.src); s.onload(); } } };
  const U = { t: 0, k: 0, pad: 0 }, nice = String;
  /** @type {HousePage} */ const g = {
    U, nice, say: t => { said.push(String(t)); }, playing: () => false, play() {}, heardNow() {}, hearSoon() {}, paint() {},
    edit: (ops, label) => A.editBy(ops, label), track: () => M.song.tracks[U.t],
    padsOf: tr => (tr.kit || []).map(p => p.name), secName: () => 'the part',
    patAt: (k, t) => W.S88Edits.sceneOf(M.song, k)?.pats[t] ?? -1,
    blankSong: () => W.S88DawBlank(), entered: '',
    openSong(song, name) { U.t = U.k = 0; const copy = { ...song, id: M.newId() }; return A.setSong(copy, name || song.name, { label: 'OPEN' }) !== false; },
    enter(id) { g.entered = id; },
  };
  const was = Reflect.get(globalThis, 'document');
  Reflect.set(globalThis, 'document', loader);
  const library = W.S88Browse(g);
  await library.ready();
  const read = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(UI, 'docs', f), 'utf8'));
  const manual = W.S88DocSearch.make(read('index.json'), read('search.json'));
  const a = {
    ...b, A, g, hand, library, said, need, loader, SCREEN,
    /** the manual, as the library lists it */
    chapters: (/** @type {string} */ q) => manual.find(q, { limit: 60 }).list.map(x => ({ id: 'manual.' + x.n, name: x.head, says: x.title })),
    /** the first song of somebody who has none, with the first track in front, as the page opens it */
    fresh() { g.openSong(g.blankSong()); said.length = 0; hand.clear(); a.keys = a.rows = a.looks = 0; },
    keys: 0, rows: 0, looks: 0,
    /** a list as a phone shows it, to be pressed by the number of a row. ROW pixels each @param {string} name @param {() => number} many @param {(i: number) => void} does */
    list(name, many, does) {
      const ROW = 44, box = { x: 0, y: 150, w: 390, h: SCREEN * ROW }; let top = 0;
      hand.put(name, { box: () => box, point: i => (i >= 0 && i < many() ? { x: 195, y: (i + 0.5) * ROW - top } : null), down: e => does(Math.floor((e.y + top) / ROW)),
        scroll(_, y) { top = Math.max(0, Math.min(many() * ROW - box.h, top + y)); } });
      return { home() { top = 0; } };
    },
    /** @param {string} name @param {(() => void) | null} [does] */
    button(name, does, x = 195, y = 700) { hand.put(name, { box: () => ({ x, y, w: 90, h: 40 }), down: () => does?.() }); return hand.press(name); },
    type(/** @type {string} */ words) { a.keys += words.length; },
    weigh() {
      const l = hand.log, motions = l.length, seconds = motions * COST.motion + a.keys * COST.key + a.rows * COST.row + a.looks * COST.look;
      return { motions, scrolls: l.filter(m => m.hand === 'scroll').length, keys: a.keys, rows: a.rows, seconds, refused: said.length };
    },
    leave() { Reflect.set(globalThis, 'document', was); },
  };
  return a;
}
/** @param {string} t */
const say = t => process.stdout.write(t + '\n');
module.exports = { house, page, need, say, SCREEN };
