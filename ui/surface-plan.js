// THE PLAN OF THE PROGRAM: which place is beside which, for the Map and for the Song view (docs/SHELLS.md). It is the one source
// of that, so the two cannot drift apart. Across, a track goes as its sound flows: its name, its clips on the bars, its sound, its
// effects, its channel, and then what all tracks share: the shared effects and the master. Down come the song, the studios, the
// library and the manual. Nothing here goes by size. Numbers in, numbers out: no page. Defines window.S88SurfacePlan.
(function (root) {
'use strict';

/** what a sound goes through, in this order, from left to right. Their names are in ui/locales */
const STAGES = ['song', 'sound', 'effects', 'mix', 'shared', 'master'];
/** the stages that each track has for itself. The others stand once, as high as all the tracks */
const OWN = ['song', 'sound', 'effects', 'mix'];
/** what the program is made of, from the top down */
const BANDS = ['song', 'studios', 'library', 'manual'];
/** The shares of the bands are those of a song with so many tracks. One with fewer has a lower band, and what is under it comes up */
const LEAST_ROWS = 6;

/** How wide each stage is on the map, as shares of it, and how high each band is.
 * grid: how many things stand side by side in each band under the song, where that is not left to their shape.
 * lane: the least height of a row over the tracks, as a share of the song's, so that its name can be read however many tracks
 * there are */
const MAP = {
  wide: { across: { names: 10, song: 46, sound: 10, effects: 14, mix: 7, shared: 7, master: 6 },
    down: { song: 66.4, studios: 12.8, library: 11, manual: 9.8 }, lane: .026 },
};
/** A phone has the same order, and all of it is higher than the window: one goes down it as down a page. So here the bands are
 * parts of a hundred of the window, a row of tracks (each) is as high as a thumb however many there are, and the names of the
 * bands stand over what is in them (head), which has the whole width. Upright, the names and the bars take more of it, and a
 * stage is as wide as its name */
MAP.tall = { across: { names: 16, song: 23, sound: 11, effects: 11.2, mix: 6.6, shared: 20, master: 12.2 },
  down: { studios: 44, library: 27, manual: 32 }, grid: { studios: 4, library: 4, manual: 4 }, lane: 3.4, each: 6.6, head: 4 };
/** on its side, the names of the bands are at their left as in a wide window */
MAP.low = { across: MAP.wide.across, down: { studios: 66, library: 26, manual: 40 }, grid: { studios: 5, library: 8, manual: 6 },
  lane: 7, each: 13 };
/** which plan a window has, by its size in px */
const shapeOf = box => box.w < box.h ? MAP.tall : box.h < 480 ? MAP.low : MAP.wide;
/** the lanes over the tracks, on the same bars: the parts of the song, its chords, what is done to all of it, and its film */
const LANES = ['song', 'chords', 'moves', 'video'];

/** The things of a band in a grid, in their order, for N of them: ACROSS side by side, or as many as make each about three wide
 * for two high. [x, y, w, h] */
function grid(n, box, across = 0) {
  let best = across ? { across, w: box.w / across, h: box.h / Math.ceil(n / across) } : null;
  if (best) return cells(n, box, best);
  for (let rows = 1; rows <= Math.min(n, 12); ++rows) {
    const across = Math.ceil(n / rows), w = box.w / across, h = box.h / rows, off = Math.abs(Math.log(w / h / 1.5));
    if (!best || off < best.off) best = { off, across, w, h };
  }
  return cells(n, box, best);
}
const cells = (n, box, { across, w, h }) => Array.from({ length: n }, (_, i) =>
  [box.x + i % across * w, box.y + Math.floor(i / across) * h, w, h]);
/** one after another along a length, by their shares: { name: [from, long] } */
function along(shares, long) {
  const all = Object.values(shares).reduce((a, b) => a + b, 0), out = {};
  let at = 0;
  for (const [name, share] of Object.entries(shares)) {
    out[name] = [at, share / all * long];
    at += share / all * long;
  }
  return out;
}

/** Where the bands are in BOX, from the top down, for a song with so many rows of tracks, and TOP rows over them */
function bands(box, shape, rows, top) { return along(shares(shape, rows, top), box.h); }
function shares({ down, lane, each }, rows, top) {
  const over = (top + 1) * .5;
  return { song: each ? lane * (top + 1) + each * Math.max(1, rows) : down.song * Math.min(1, (rows + over) / (LEAST_ROWS + over)),
    studios: down.studios, library: down.library, manual: down.manual };
}
/** how many windows high all of it is */
const windows = (shape, rows, top) => shape.each ? Object.values(shares(shape, rows, top)).reduce((a, b) => a + b, 0) / 100 : 1;

/** The song in its band. rows: how many tracks. top: how many rows stand over the tracks (sections, chords ...).
 * It gives the columns, the row over them with the names of the stages, the rows on the bars, and those of the tracks */
function song(box, { rows, top = 1, shape }) {
  const across = along(shape.across, box.w), many = Math.max(1, rows);
  // (a row over the tracks is half as high as a track's, and the names of the stages have one of their own)
  const low = shape.each ? box.h * shape.lane / (shape.lane * (top + 1) + shape.each * many)
    : Math.max(box.h / (many * 2 + top + 1), box.h * shape.lane);
  const each = (box.h - low * (top + 1)) / many;
  return { across, stages: [0, low], each,
    over: Array.from({ length: top }, (_, i) => [low * (i + 1), low]),
    rows: Array.from({ length: rows }, (_, i) => [low * (top + 1) + each * i, each]),
    tracks: [low * (top + 1), each * many] };
}
/** what is in a track's row: its notes, with what moves it under them on the same bars, and then its stages. box: the row */
function track(box, across, moved = false) {
  const x = name => across[name][0], w = name => across[name][1], high = moved ? box.h * .7 : box.h;
  return {
    names: { x: x('names'), y: 0, w: w('names'), h: box.h },
    notes: { x: x('song'), y: 0, w: w('song'), h: high },
    lines: { x: x('song'), y: high, w: w('song'), h: box.h - high },
    ...Object.fromEntries(['sound', 'effects', 'mix'].map(name => [name, { x: x(name), y: 0, w: w(name), h: box.h }])),
  };
}

/** How wide the columns of the Song view are, in px. The bars have what is left, and scroll in that by themselves, so that every
 * other stage stays in sight. Where there is no room for all of them, one looks at the bars or at the stages (sides) */
const SONG = { names: 200, sound: 104, effects: 156, mix: 84, shared: 100, master: 72 };
const SMALL = { names: 104, sound: 62, effects: 86, mix: 40, shared: 52, master: 46 };
/** the least that the bars are any use in */ const LEAST_BARS = 420;
/** what is seen of the stages beside the bars, where they do not fit */ const EDGE = 34;
function columns(width) {
  const { names, ...stages } = width < 640 ? SMALL : SONG, sum = Object.values(stages).reduce((a, b) => a + b, 0);
  const fits = width - names - sum >= LEAST_BARS, song = fits ? width - names - sum : width - names - EDGE;
  return { names, song, ...stages, fits, all: names + song + sum };
}

root.S88SurfacePlan = { STAGES, OWN, BANDS, LANES, LEAST_ROWS, bands, windows, song, track, columns, grid, along, shapeOf };
})(typeof window === 'undefined' ? globalThis : window);
