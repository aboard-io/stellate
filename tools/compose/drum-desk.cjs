// THE DRUM GRID WITH NO PAGE, and a hand to work it. The rows, the sizes, the presses, the menu of a row and the lane of loudness are
// the page's own code (ui/daw-note-space.js, ui/daw-note-hands.js, ui/daw-note-drums.js), in the window that the editor has on a desk
// of 1440 by 900, or, with PHONE=1, on a phone. The hand is the command-graph package's. What is only pressed stands about where the
// page has it. The song is a new one, as the page makes it: a kit of eight, and two empty bars.
//   const d = await drumDesk(); d.hit(0, 0); d.row(3, 'notes-fill-every-2-steps'); d.loud([[0, 90], [8, 120]])
'use strict';
const { deskHost } = require('./host.cjs');
const { begin } = require('./session.cjs');
const PHONE = !!process.env.PHONE, ROLL = PHONE ? { x: 128, y: 330, w: 262, h: 330 } : { x: 325, y: 700, w: 1097, h: +(process.env.HIGH || 235) };
const HEADS = PHONE ? 128 : 150, LOUD = 58, BAR = PHONE ? 280 : 636, TOOL = { select: 1, draw: 0, brush: 3, eraser: 4, loudness: 7 };
const KIT = { kick: 0, snare: 1, clap: 2, hat: 3, open: 4, tom: 5, rim: 6, crash: 7 };

/** @type {DeskSession | null} */
let app = null;
async function drumDesk() {
  const b = app ||= await begin(), { C, M, H } = b, window = deskHost(), A = window.S88App, E = window.S88Edits, O = window.S88Ops, S = () => M.song, R = () => A.U.roll;
  window.S88Plain ||= {};
  for (const f of ['daw-note-space', 'daw-note-hands', 'daw-note-drums', 'kit/hold']) require(`../../ui/${f}.js`);
  const Kit = window.S88DawNoteDrums, Space = window.S88DawNoteSpace;
  // a new song (ui/daw.js blank): a kit of eight, two empty bars, one part of eight
  const s = window.S88Schema.readSong(M.initSong(4)), kits = window.S88L.loadPresets('kits'), kit = kits.find(k => k.name === 'Room kit, sampled')?.kit;
  if (!kit || !s.tracks[0] || !s.scenes[0]) throw Error('Missing drum setup');
  s.name = 'NEW SONG'; s.bpm = 110;
  Object.assign(s.tracks[0], { name: 'DRUMS', mode: 3, follow: 'OFF', kit: kit.slice(0, 8).map((p, k) => M.patch({ note: 36 + k, ...O.clone(p) })) });
  s.tracks.forEach(tr => { tr.patterns = [{ name: 'A', len: 32, notes: [], mangles: [], lanes: [] }]; });
  s.scenes[0].name = 'VERSE'; s.scenes[0].pats = [0, 0, 0, 0]; s.sections = [{ scene: s.scenes[0].id, bars: 8 }];
  A.setSong({ ...s, id: M.newId() }, s.name, { label: 'OPEN' });
  Object.assign(A.U, { track: 0, page: 'notes' }); R().tool = 0; R().snap = 1; R().sel = []; R().fold = 0; delete R().editCell;
  const hand = C.hand, U = { k: 0, t: 0, len: 0, pad: 0 }, handsOf = window.S88DawNoteHands({ U });
  for (const x of hand.things) hand.put(x, { box: () => ({ x: 0, y: 0, w: 0, h: 0 }) })();
  const tr = () => {
    const track = S().tracks[U.t];
    if (!track) throw Error('Missing drum track');
    return track;
  }, pi = () => E.sceneOf(S(), U.k)?.pats[U.t] ?? -1, pat = () => {
    const pattern = tr().patterns[pi()];
    if (!pattern) throw Error('Missing drum pattern');
    return pattern;
  }, bar = 16;
  const aim = () => { A.U.track = U.t; A.U.page = 'notes'; if (pi() >= 0) R().editCell = { k: U.k, t: U.t, p: pi(), existing: true }; };
  const exec = (/** @type {string} */ id, args = {}, o = {}) => { aim(); return C.exec(id, args, { confirmed: true, ...o }); };
  /** @type {(id:string, args?:object, merge?:string, label?:string) => unknown} */
  const run = (id, args, merge, label) => exec(id, args, { ...(merge && { merge }), ...(label && { label }) });
  let left = 0, top = 0, count = 0;
  /** @type {DrumSpace} */ let space;
  /** @type {ReturnType<typeof handsOf>} */ let hands;
  /** @type {{id:string, chosen:number[], last:DeskStroke|null}} */ let inLane;
  const names = tr().kit.map(p => p.name.toLowerCase()), rows = () => Space.rowsOf({ notes: pat().notes, drum: true, pads: names.length, fold: R().fold | 0, pad: U.pad, inKey: () => true }).rows;
  const grid = () => E.gridLength(pat(), true), fit = () => Kit.fit({ drum: true, touch: PHONE, room: ROLL.h, free: ROLL.w, grid: grid(), bar, rows: rows().length });
  const sw = () => Math.max(ROLL.w / grid(), R().zoom.drum?.x || fit().x), RH = () => R().zoom.drum?.y || fit().y, sel = () => R().selKey === U.t + ':' + pi() ? R().sel : [];
  /** the editor as the page makes it after each change */
  function open() {
    space = window.S88DawNoteSpace({ pat, drum: true, grid: grid(), rows, sw, RH, sel, run, hear() {}, draw() {} });
    const where = (/** @type {DeskPointer} */ e) => space.place(e.clientX - ROLL.x + left, e.clientY - ROLL.y + top), pick = (/** @type {number[]} */ idxs) => run('sel.set', { idxs });
    hands = handsOf({ cv: { style: {} }, drum: true, tr: tr(), pat, sel, grid: grid(), rows: rows(), rowOf: space.rowOf, x: space.x, sw, RH, len: (/** @type {number} */ n) => E.padLength(pat(), n), bar: () => bar, snap: () => +R().snap || 0, tool: () => R().tool, run, hear() {},
      where, hit: space.hit, under: space.under, other: () => false, lock: (/** @type {unknown} */ _q, /** @type {number} */ n) => ({ n }), drag: space.drag, lasso: (/** @type {DeskPointer} */ ev, /** @type {number[]} */ was, /** @type {boolean} */ still) => space.lasso(ev, where, pick, was, still), louder: space.louder, key: [U.k, U.t, pi()].join('.'), pitches: (/** @type {number} */ n) => [n] });
  }
  const scroll = (/** @type {number} */ x, /** @type {number} */ y) => { left = Math.max(0, Math.min(grid() * sw() - ROLL.w, left + x)); top = Math.max(0, Math.min(rows().length * RH() - ROLL.h, top + y)); };
  hand.put('notes', {
    box: () => ROLL, scroll,
    point: (/** @type {{s:number,n:number}} */ { s: q, n }) => { open(); const p = space.point(q, n); return p && { x: p.x - left + sw() / 2, y: p.y - top }; },
    place: p => { const q = space.place(p.x + left, p.y + top); return { s: Math.floor(q.s), n: q.n }; },
    down(e) { open(); space.hold({}); const q = space.place(e.x + left, e.y + top); hands.down({ ...e, touch: PHONE }, q, space.hit(q), PHONE); },
    move: e => space.off?.move?.(e), up: e => { space.letGo()?.(e); },
  });
  // the lane under it, on the same steps
  hand.put('loudness', {
    box: () => ({ x: ROLL.x, y: ROLL.y + ROLL.h, w: ROLL.w, h: LOUD }), scroll: x => scroll(x, 0),
    point: (/** @type {DeskStroke} */ { s: q, v }) => ({ x: (q + 0.5) * sw() - left, y: 4 + (1 - Kit.highOf({ v })) * (LOUD - 8) }),
    down(e) { inLane = { id: 'lo' + (++count), chosen: sel().slice(), last: null }; this.move?.(e); },
    move(e) { const a = { s: (e.x + left) / sw(), v: Kit.laneAt(e.y, LOUD) }, to = Kit.stroke(pat().notes, a, inLane.last || a, inLane.chosen, U.pad); if (to.length) run('notes.set', { to }, inLane.id); inLane.last = a; },
  });
  /** the names of the rows, and the dots beside each */
  hand.put('rows', {
    box: () => ({ x: ROLL.x - HEADS, y: ROLL.y, w: HEADS, h: ROLL.h }), scroll: (_x, y) => scroll(0, y),
    point: (/** @type {{n:number,menu?:number}} */ { n, menu }) => { const r = rows().indexOf(n); return r < 0 ? null : { x: menu ? HEADS - 16 : 50, y: (r + 0.5) * RH() - top }; },
    down(e) { const n = rows()[Math.floor((e.y + top) / RH())]; if (n == null) return; if (e.x < HEADS - 32) run('drum.pad', { pad: n, tap: true }); U.pad = n; A.U.pad = n; },
  });
  /** @type {(name:string,x:number,y:number,does?:()=>void,wide?:number)=>string} */
  const button = (name, x, y, does, wide = 42) => { hand.put(name, { box: () => ({ x, y, w: wide, h: 36 }), down: () => does?.() }); return name; };
  /** @type {(name:string,x:number,y:number,does?:()=>void)=>unknown} */
  const press = (name, x, y, does) => hand.press(button(name, x, y, does));
  /** a bar that is dragged to a value */
  /** @type {(name:string,x:number,y:number,from:number,to:number,put:(x:number,id:string)=>void,wide?:number)=>unknown} */
  const slide = (name, x, y, from, to, put, wide = 180) => { const id = 'slide' + (++count); hand.put(name, { box: () => ({ x, y, w: wide, h: 34 }), point: (/** @type {number} */ v) => ({ x: Math.max(1, Math.min(wide - 1, v * wide)), y: 17 }), down() {}, move: e => put(e.x / wide, id) }); return hand.drag(name, from, to); };
  /** one of a menu, which stands beside the thing that was pressed */
  /** @type {(menu:string,x:number,y:number,i:number,name:string,does:()=>void)=>unknown} */
  const choose = (menu, x, y, i, name, does) => press(menu + ' > ' + name, x, y + 44 + i * 36, does);
  const d = {
    ...b, opened: false, H, KIT, Kit, names, hand, U, pat, run, sel, press, slide, bar,
    has: (/** @type {number} */ s0, /** @type {number} */ n) => pat().notes.some(q => q.s === s0 && q.n === n), at: (/** @type {number} */ s0, /** @type {number} */ n) => pat().notes.find(q => q.s === s0 && q.n === n),
    of: (/** @type {number} */ n, from = 0, to = 1e9) => pat().notes.filter(q => q.n === n && q.s >= from && q.s < to).map(q => q.s - from).sort((x, y) => x - y),
    tool(/** @type {keyof typeof TOOL} */ id) { return R().tool === TOOL[id] ? null : press('tool ' + id, ROLL.x + Object.keys(TOOL).indexOf(id) * 44, BAR, () => run('roll.' + id)); },
    key: (/** @type {string} */ keys, /** @type {string} */ id, /** @type {object | undefined} */ args = undefined) => hand.saw({ hand: 'key', on: 'keyboard', by: keys }, () => run(id, args)),
    typed: (/** @type {string} */ text) => hand.saw({ hand: 'type', on: 'keyboard', by: text }, () => {}),
    /** a step of a drum is pressed: it is hit, or, where it was, it is not */
    hit(/** @type {number} */ s0, /** @type {number} */ n) { d.tool('draw'); hand.reach('notes', { s: s0, n }); return hand.press('notes', { s: s0, n }); },
    /** a run of hits along a row, in one stroke of the brush */
    brush(/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ n) { d.tool('brush'); hand.reach('notes', { s: from, n }); hand.reach('notes', { s: to, n }); return hand.drag('notes', { s: from, n }, { s: to, n }); },
    /** a drum is chosen by its name */
    pad(/** @type {number} */ n) { if (U.pad === n) return null; hand.reach('rows', { n }); return hand.press('rows', { n }); },
    /** the menu of a row is opened, if it is not open yet */
    menu(/** @type {number} */ n) { if (hand.log.at(-1)?.on.startsWith('over ' + n)) return; hand.reach('rows', { n }); hand.press('rows', { n, menu: 1 }); },
    /** what the menu of a row has */
    offers: (/** @type {number} */ n) => Kit.row(n, { beat: 4, bar, cycle: false, notes: pat().notes, len: E.padLength(pat(), n), song: S(), t: U.t }).filter(q => q !== '-'),
    offered: (/** @type {number} */ n, /** @type {string} */ word, args = {}) => d.offers(n).some(q => q.word === word && Object.entries(args).every(([k, v]) => q.args[k] === v)),
    row(/** @type {number} */ n, /** @type {string} */ word, args = {}) {
      d.menu(n);
      const l = d.offers(n), i = l.findIndex(q => q.word === word && Object.entries(args).every(([k, v]) => q.args[k] === v)), r = rows().indexOf(n) * RH() - top;
      return choose('row', ROLL.x - 10, Math.min(500, ROLL.y + r) + (Kit.over ? 70 : 0), i, word, () => { const item = l[i]; if (!item) throw Error('Missing menu item'); return run(item.command, item.args); });
    },
    /** the loudness of the chosen drum's hits, drawn in the lane: [[step, loudness], ...] */
    loud(/** @type {[number, number][]} */ l) { const p = l.map(([q, v]) => ({ s: q, v })); for (const q of p) hand.reach('loudness', q); return p.length < 2 ? hand.press('loudness', p[0]) : hand.drag('loudness', p[0], p.at(-1), undefined, p.slice(1, -1)); },
    /** the menu of the pattern's length, in bars */
    length(/** @type {number} */ n) { const l = Kit.lengths({ bar, drum: true, pat: pat() }), i = l.findIndex(q => q.bars === n); press('Length', ROLL.x + 420, BAR); return choose('Length', ROLL.x + 420, BAR, i, n + ' bars', () => { const item = l[i]; if (!item) throw Error('Missing menu item'); return run(item.command, item.args); }); },
    /** the swing stands in the menu of the tempo, which stays while it is dragged */
    swing(/** @type {number} */ v) { if (hand.log.at(-1)?.on !== 'Swing') press('Tempo', 560, 8); const f = (/** @type {number} */ x) => (x - 50) / 25; return slide('Swing', 560, 130, f(S().swing || 50), f(v), (x, id) => run('song.swing', { value: Math.round(50 + x * 25) }, id)); },
    /** how loud one drum is: its row under the kit, above the notes */
    level(/** @type {number} */ n, /** @type {number} */ v) {
      if (Kit.over) { d.menu(n); const q = Kit.over(n)[0], f = A.padStrip(tr(), n).level / 100; return slide(`over ${n}: level`, ROLL.x, 540, f, v / 100, (x, id) => run(q.command, { t: U.t, ...q.args, value: Math.round(x * 100) }, id)); }
      if (!d.opened) { press('Drums of the kit', 40, 130, () => { d.opened = true; }); }
      const now = A.padStrip(tr(), n).level;
      return slide('level of ' + names[n], 60, 180 + n * 42, now / 100, v / 100, (x, id) => run('pad.level', { t: U.t, pad: n, value: Math.round(x * 100) }, id));
    },
    /** another sound for one drum: from the shelf of sounds, which is another place (ui/browse.js usePart) */
    sound(/** @type {number} */ n, /** @type {string} */ find) {
      if (Kit.over) { d.menu(n); const q = Kit.over(n)[1]; return press(`over ${n}: next sound`, ROLL.x + 190, 580, () => run(q.command, { ...q.args, by: 1 })); }
      d.pad(n); press('Sounds', 1380, 60); press('Search', 1100, 110); d.typed(find);
      const k = kits.find(q => q.name !== 'Room kit, sampled' && /sampled/.test(q.name))?.kit[n];
      if (!k) throw Error('Missing sampled pad');
      press('a sound of it', 1100, 210); press('Use it', 1300, 210, () => C.exec('sound.put', { sound: { patch: O.clone(k) }, name: k.name }, { at: { track: U.t, pad: n } }));
      return press('Notes', 420, 600);
    },
    undo: () => d.key('cmd+z', 'edit.undo'),
    settle() { aim(); A.U.pad = U.pad; },
  };
  aim();
  return d;
}
module.exports = { drumDesk, KIT };
