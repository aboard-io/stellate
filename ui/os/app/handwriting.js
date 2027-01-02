// S88App.hand (docs/HANDWRITING.md): what was written on a blackboard, kept as strokes with their times, and made into
// the four lines that ui/spl/sketches/handwriting.spl reads. The room and a script use the same commands. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const { prog: PROGRAM, controls } = /** @type {any} */ (A).sketches.handwriting;

// A board is 60 cm wide on every screen, and 1000 units. A stroke is a flat list: x, y, press (0 to 100) and the time
// in ms since the chalk first touched the board, for each point.
const WIDE = 1000, CM = 60 / WIDE, HIGH = 1600;
const POINTS = 6000, STROKES = 400, LONG = 120000;
const PAUSE = 600, JOIN = 12, AFTER = 120; // ms: the longest rest kept, the shortest, and the breath before it begins again
const LENGTHS = [1, 2, 4, 8, 16, 32], SIXTEENTH = 4;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const icon = 'pencil';

// ---------------------------------------------------------------- the settings, in their own units
const KEYS = PROGRAM.knobs.map(k => k.toLowerCase());
const LIVE = ['onward', 'live', 'pen', 'pace', 'place']; // (the room moves these while a hand is at the board)
const SETTINGS = KEYS.filter(k => !LIVE.includes(k));
const at = key => KEYS.indexOf(key);

/** a setting as the engine keeps it, 0 to 100, from its own unit */
function knobOf(key, value) {
  const { scale, low, high } = controls[at(key)];
  if (scale === 'exp') return 100 * Math.log(value / low) / Math.log(high / low);
  if (scale === 'steps') return 100 * clamp((value - low + .5) / (high - low + .99), 0, 1);
  if (scale === 'switch') return value ? 100 : 0;
  return 100 * (value - low) / (high - low);
}
/** and back */
function valueOf(key, knob) {
  const { scale, low, high } = controls[at(key)], x = knob / 100;
  if (scale === 'exp') return low * (high / low) ** x;
  if (scale === 'steps') return low + Math.floor(x * (high - low + .99));
  if (scale === 'switch') return +(x >= .5);
  if (scale === 'choice') return low + Math.floor(x * (high - low) + .5);
  return low + (high - low) * x;
}
const settings = slot => Object.fromEntries(KEYS.map((k, i) => [k, valueOf(k, slot?.p?.[i] ?? PROGRAM.defaults[i])]));

// ---------------------------------------------------------------- strokes on a line of time
const startOf = q => q[3], endOf = q => q[q.length - 1];
/** the strokes with long thoughts cut out: { rows: [{ q, from, to }] in ms, long } */
function timeline(strokes) {
  const rows = [];
  let now = 0, last = null;
  for (const q of strokes) {
    if (last) now += clamp(startOf(q) - endOf(last), JOIN, PAUSE);
    const from = now;
    now += Math.max(JOIN, endOf(q) - startOf(q));
    rows.push({ q, from, to: now });
    last = q;
  }
  return { rows, long: now + AFTER };
}
/** the whole beats that writing is nearest to, by ratio */
function beatsFor(strokes, bpm) {
  const beats = timeline(strokes).long * bpm / 60000;
  const far = n => Math.abs(Math.log(n / beats));
  return LENGTHS.reduce((a, b) => far(b) < far(a) ? b : a);
}

/** the hand at a moment of a stroke: { x, y, press, speed } in units, 0 to 100 and cm/s */
function sample(q, ms) {
  const n = q.length / 4, t = q[3] + ms;
  let i = 0;
  while (i < n - 2 && q[i * 4 + 7] <= t) i++;
  const j = Math.min(i + 1, n - 1), a = i * 4, b = j * 4;
  const d = q[b + 3] - q[a + 3], f = d > 0 ? clamp((t - q[a + 3]) / d, 0, 1) : 0;
  const mix = k => q[a + k] + (q[b + k] - q[a + k]) * f;
  return { x: mix(0), y: mix(1), press: mix(2) };
}
/** cm/s at a moment, over 24 ms: a screen that sends few points and one that sends many say the same */
function speed(q, ms) {
  const long = endOf(q) - startOf(q), lo = clamp(ms - 12, 0, long), hi = clamp(ms + 12, 0, long);
  if (hi <= lo) return 0;
  const a = sample(q, lo), b = sample(q, hi);
  return Math.hypot(b.x - a.x, b.y - a.y) * CM / (hi - lo) * 1000;
}

/** what the program reads: press, speed (cm in one time round), place and the way to the ruler, each over one turn */
function table(strokes, beats) {
  if (!strokes.length) return { frames: 4, data: Array(8).fill(0) };
  const { rows, long } = timeline(strokes), n = long > 4000 ? 2048 : 1024;
  const press = Array(n).fill(0), pace = Array(n).fill(0), place = Array(n).fill(0), ruler = Array(n).fill(0);
  const grid = 1 / (beats * SIXTEENTH);
  rows.forEach(({ q, from, to }, i) => {
    // (never in the first cell: read round from the last one, it would sound before the beat)
    const a = Math.max(1, Math.round(from / long * n)), b = Math.max(a + 2, Math.round(to / long * n));
    const near = Math.min(Math.round(from / long / grid) * grid, 1 - grid);
    const next = Math.round((rows[i + 1]?.from ?? long) / long * n);
    for (let k = a; k < next && k < n; k++) {
      const s = sample(q, Math.min(k / n * long, to) - from);
      place[k] = Math.round(s.x / WIDE * 100);
      if (k >= b) continue;
      press[k] = Math.round(Math.max(3, s.press));
      pace[k] = Math.round(speed(q, k / n * long - from) * long / 1000);
    }
    // (the ruler moves the whole stroke, and the rest around it. Read where it lands, not where it was)
    const move = near - from / long;
    const lo = Math.max(0, i ? Math.round(((rows[i - 1].to + from) / 2 / long + move) * n) : 0);
    for (let k = lo; k < n; k++) ruler[k] = Math.round(Math.min(-move, (n - 1 - k) / n) * 10000);
  });
  return { frames: 4, data: [...press, ...pace, ...place, ...ruler] };
}

// ---------------------------------------------------------------- where the chalk lands: the law of the program, again
// One stick and slip. Flat, the stick slides. Steep, it is pushed until it jumps: by distance, or in time with the song.
const MANY = [0, 2, 3, 4, 6, 8];
/** one time round, as marks, in turns. on: [{ from, to, a, b }], when it is on the board, and where in the writing that is;
 *  hits: [{ at, press, dot }], when it lands: a dot is a landing in the middle of a stroke */
function marks(tab, set, beats) {
  const n = tab.data.length / 4, steps = 8192, on = [], hits = [];
  if (n < 8) return { on, hits };
  const read = (row, x) => {
    const y = (x - Math.floor(x)) * n, i = Math.floor(y), a = tab.data[row * n + i];
    return a + (tab.data[row * n + (i + 1) % n] - a) * (y - i);
  };
  const steep = clamp((set.angle - 50) / 30, 0, 1), many = MANY[set.dots];
  let hop = 0, down = false, touched = false;
  for (let k = 0; k < steps; k++) {
    const u = k / steps, x = u + read(3, u) * .0001 * set.ruler / 100;
    const press = clamp(read(0, x) * .01 * set.weight / 100, 0, 1.5), pace = read(1, x);
    const touching = press > .02;
    if (!touching) hop = 0;
    else if (many) hop = (u * beats * many) % 1;
    else hop = (hop + pace / (.8 + 1.2 * press + .8 * steep) / steps) % 1;
    const lands = touching && (steep <= 0 || (hop < 1 - .62 * steep && pace > 0));
    if (lands && !down) {
      hits.push({ at: u, press, dot: touched });
      on.push({ from: u, to: u, a: x, b: x });
    }
    if (lands) Object.assign(on[on.length - 1], { to: u + 1 / steps, b: x + 1 / steps });
    down = lands;
    touched = touching;
  }
  return { on, hits };
}
/** where the hand is, one time round: the stroke and the place in it, for the picture. null: it is off the board */
function handAt(strokes, u, tab, ruler) {
  const { rows, long } = timeline(strokes), n = tab.data.length / 4;
  const x = u + tab.data[n * 3 + Math.floor(u * n) % n] * .0001 * ruler / 100, ms = (x - Math.floor(x)) * long;
  const i = rows.findIndex(r => ms >= r.from && ms <= r.to);
  return i < 0 ? null : { i, ms: ms - rows[i].from, ...sample(rows[i].q, ms - rows[i].from) };
}

// ---------------------------------------------------------------- things worth starting from
// Written by rule, so that there is something to hear before there is something to say. A hand is never quite even:
// the wobble is counted from the stroke's own number, and is the same every time.
const wobble = k => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
function line(from, to, start, ms, press, bend = 0) {
  const q = [], n = Math.max(2, Math.round(ms / 12));
  for (let i = 0; i <= n; i++) {
    const f = i / n, ease = f * f * (3 - 2 * f);
    q.push(Math.round(from[0] + (to[0] - from[0]) * ease), Math.round(from[1] + (to[1] - from[1]) * ease + bend * Math.sin(f * Math.PI)),
      Math.round(press * (.8 + .2 * Math.sin(f * Math.PI))), Math.round(start + ms * f));
  }
  return q;
}
const dab = (x, y, start, press) => [x, y, press, start, x + 2, y + 3, press, start + 24];
const EXAMPLES = {
  // back and forth, four to the beat, leaning on the beat
  shaker: () => Array.from({ length: 16 }, (_, k) => {
    const out = k % 2, x = 180 + k * 40, press = [88, 42, 62, 46][k % 4];
    const y = [330 + 14 * wobble(k), 520 + 14 * wobble(k + 40)];
    return line([x, y[out]], [x + 30, y[1 - out]], Math.round(k * 125 + 5 * wobble(k + 9)), 86, press);
  }),
  // short ticks, louder between the beats, and one long one before it goes round
  tops: () => Array.from({ length: 16 }, (_, k) => k).filter(k => k % 4 !== 1 && k !== 15).map(k => {
    const open = k === 14, x = 120 + k * 50, y = 420 + 30 * wobble(k);
    return line([x, y], [x + (open ? 70 : 18), y - (open ? 130 : 46)], k * 125, open ? 104 : 46, k % 4 === 2 ? 80 : 46);
  }),
  // one ruled line. The stick does the rest
  dotted: () => [Array.from({ length: 81 }, (_, i) => [80 + Math.round(i * 10.5), 430 + Math.round(4 * wobble(i >> 3)), 62, Math.round(i * 23.4)]).flat()],
  // a marker, turning over and over
  bird: () => [0, 1, 2, 3, 4].map(k => {
    const start = [0, 180, 360, 1000, 1240][k], x = 200 + k * 130;
    return line([x, 450], [x + 90, 440], start, k === 4 ? 420 : 130, 60 + 6 * k, -170);
  }),
  // a word nobody can read, which is the usual sort
  word: () => {
    const loops = Array.from({ length: 65 }, (_, i) => {
      const f = i / 64, a = f * Math.PI * 9;
      return [Math.round(130 + 560 * f + 46 * Math.cos(a)), Math.round(460 - 95 * Math.sin(a) * (1 - .5 * f)), Math.round(58 + 18 * Math.sin(a)), Math.round(f * 1050)];
    }).flat();
    return [loops, dab(352, 270, 1240, 88), dab(540, 262, 1420, 88), line([770, 330], [400, 610], 1580, 640, 74, 30)];
  },
};
const PRESETS = {
  paper: { example: 'shaker', set: { tool: 1, board: 1, angle: 38, taps: 30, ruler: 40, beats: 4, level: -2 } },
  chalk: { example: 'word', set: {} },
  shaker: { example: 'shaker', set: { tool: 1, board: 1, taps: 22, ruler: 60, beats: 4, level: -3 } },
  tops: { example: 'tops', set: { tool: 1, board: 1, taps: 45, ruler: 100, beats: 4, size: .7 } },
  dotted: { example: 'dotted', set: { angle: 72, dots: 3, taps: 85, beats: 4 } },
  bird: { example: 'bird', set: { tool: 2, board: 2, squeal: 72, taps: 25, beats: 4, level: -8 } },
};

// ---------------------------------------------------------------- the board on a track
const progs = s => s.micro || [];
const isBoard = (s, x) => x?.type === 'USER' && !!progs(s)[x.prog]?.hand;
const slotOf = (s, t) => s.tracks[t] ? A.inserts(s.tracks[t]).findIndex(x => isBoard(s, x)) : -1;
const boards = s => s.tracks.flatMap((_, t) => slotOf(s, t) < 0 ? [] : [t]);
/** the board a command means: the track's own, the one in hand, or the first there is. slot -1: that track has none */
function find(c, a) {
  const all = boards(c.s), t = a.t ?? (all.includes(c.t) ? c.t : all[0] ?? -1);
  return board(c.s, t);
}
function board(s, t) {
  const slot = t >= 0 ? slotOf(s, t) : -1, x = slot < 0 ? null : A.inserts(s.tracks[t])[slot];
  const prog = x ? progs(s)[x.prog] : null;
  return { t, slot, x, prog, strokes: prog?.hand.strokes ?? [], set: settings(x) };
}
const full = s => s.tracks.length >= A.maxTracks();
/** why a board cannot be put there, or '' */
function noRoom(c, a, fresh) {
  const s = c.s, at = fresh ? { t: -1, slot: -1 } : find(c, a);
  if (at.slot >= 0) return '';
  if (a.t != null && !s.tracks[a.t]) return msg('hand-no-track');
  if (progs(s).length >= 64) return msg('hand-no-design');
  if (at.t < 0) return full(s) ? msg('hand-no-tracks') : '';
  if (A.insertFree(A.inserts(s.tracks[at.t])) >= 15) return 'The grid holds 15 effects.';
  return '';
}
const handMeta = (strokes, meta) => ({
  strokes,
  ...(meta?.at != null ? { at: meta.at } : {}),
  ...(meta?.y != null ? { y: meta.y } : {}),
});
const programOf = (strokes, beats, meta) => ({ ...O.clone(PROGRAM), tables: [table(strokes, beats)], hand: handMeta(strokes, meta) });
const withSettings = (p, set) => KEYS.map((k, i) => set[k] == null ? p?.[i] ?? PROGRAM.defaults[i] : Math.round(knobOf(k, set[k]) * 1000) / 1000);
const nextName = (s, base = 'BOARD') => {
  const stem = String(base || 'BOARD').replace(/\s+\d+$/, '').trim() || 'BOARD';
  const names = s.tracks.map(tr => tr.name);
  let k = 1;
  while (names.includes(stem + (k > 1 ? ' ' + k : ''))) k++;
  return (stem + (k > 1 ? ' ' + k : '')).slice(0, 24);
};

/** the ops that leave a board as NEXT says: { strokes, set, name, meta }. A board that is not there yet is put up first; one that two
 *  tracks share becomes this track's own before it is written on. An empty board is off, and costs nothing */
function put(s, was, next) {
  const strokes = next.strokes ?? was.strokes, p = withSettings(was.x?.p, next.set || {});
  const beats = valueOf('beats', p[at('beats')]), ops = [];
  const meta = { at: next.meta?.at ?? was.prog?.hand?.at, y: next.meta?.y ?? was.prog?.hand?.y };
  const wrote = strokes !== was.strokes || beats !== was.set.beats || !was.prog || next.meta != null;
  const shared = was.prog && s.tracks.some((tr, t) => A.inserts(tr).some((x, k) =>
    x.type === 'USER' && x.prog === was.x.prog && !(t === was.t && k === was.slot)));
  let prog = was.x?.prog;
  if (wrote) {
    if (!was.prog || shared) prog = progs(s).length;
    const value = programOf(strokes, beats, meta);
    ops.push(prog < progs(s).length ? O.set(['micro', prog], value)
      : s.micro ? O.insert(['micro'], prog, value) : O.set(['micro'], [value]));
  }
  const x = { ...(was.x || M.insert({ type: 'USER' })), prog, p, mix: was.x?.mix ?? 100,
    on: strokes.length ? strokes === was.strokes ? was.x?.on ?? 1 : 1 : 0 };
  if (was.t >= 0) {
    if (O.equal(x, was.x)) return ops;
    return ops.concat(A.insertOps(was.t, list => {
      list[was.slot < 0 ? A.insertFree(list) : was.slot] = x;
      return list;
    }));
  }
  // its own track, that plays nothing but the board
  const add = E.addTrack(s, { name: nextName(s, next.name || 'BOARD'), mode: 1, level: 90 });
  Object.assign(/** @type {any} */ (add[0]).items[0], M.gridOf(null, [x]));
  return ops.concat(add);
}
/** erase any stroke coming within RADIUS (in board units 0..1000/1600) of any segment in PATH */
function rubBoard(strokes, path, radius = 44) {
  const r2 = radius * radius;
  const nearPt = (x, y) => path.some(([a, b], i) => {
    const [c, d] = path[i + 1] || [a, b], ux = c - a, uy = d - b, uu = ux * ux + uy * uy;
    const f = uu ? clamp(((x - a) * ux + (y - b) * uy) / uu, 0, 1) : 0;
    return (x - a - f * ux) ** 2 + (y - b - f * uy) ** 2 <= r2;
  });
  return strokes.filter(q => {
    for (let i = 0; i < q.length; i += 4) {
      if (nearPt(q[i], q[i + 1])) return false;
      if (i + 4 < q.length) {
        const mx = (q[i] + q[i + 4]) / 2, my = (q[i + 1] + q[i + 5]) / 2;
        if (nearPt(mx, my)) return false;
      }
    }
    return true;
  });
}

// ---------------------------------------------------------------- what may be asked
function badStrokes(list) {
  if (!Array.isArray(list) || !list.length || list.length > STROKES) return true;
  let last = 0;
  return list.some(q => {
    if (!Array.isArray(q) || q.length < 8 || q.length % 4) return true;
    return q.some((v, i) => {
      if (!Number.isInteger(v)) return true;
      const k = i % 4;
      if (k === 3) { const back = v < last; last = v; return back || v > LONG; }
      return v < 0 || v > [WIDE, HIGH, 100][k];
    });
  });
}
const count = list => list.reduce((n, q) => n + q.length / 4, 0);
function writeError(c, a) {
  if (badStrokes(a.strokes)) return msg('hand-bad-strokes');
  const { strokes } = a.fresh ? { strokes: [] } : find(c, a);
  if (count(strokes) + count(a.strokes) > POINTS || strokes.length + a.strokes.length > STROKES) return msg('hand-covered');
  return noRoom(c, a, a.fresh);
}
function setError(c, a) {
  if (find(c, a).slot < 0) return msg('hand-missing');
  if (!SETTINGS.includes(a.key)) return msg('hand-bad-key', { keys: SETTINGS.join(', ') });
  const { scale, low, high } = controls[at(a.key)], whole = scale === 'choice' || scale === 'steps';
  return Number.isFinite(a.value) && a.value >= low && a.value <= high && (!whole || Number.isInteger(a.value))
    ? '' : msg('hand-bad-value', { low, high });
}
/** the board as it is heard: the song's, or the one that is held up for trying; the one on track T, or the last */
const held = t => { const song = M.previewPattern(M.song), all = boards(song); return board(song, all.includes(t) ? t : all.at(-1) ?? -1); };
const feelError = a => {
  const keys = ['on', ...KEYS], bad = !a.values || !Object.keys(a.values).length || Object.entries(a.values).some(([k, v]) => !keys.includes(k) || !Number.isFinite(v));
  return bad ? msg('hand-bad-key', { keys: keys.join(', ') }) : held(a.t).slot < 0 ? msg('hand-missing') : '';
};
const written = (c, a) => {
  const b = find(c, a);
  return b.slot < 0 ? msg('hand-missing') : b.strokes.length ? '' : msg('hand-blank');
};

// ---------------------------------------------------------------- out of it: hits, and a line of automation
const stepsOf = (tr, beats) => beats * SIXTEENTH / (M._internal.DIV_STEPS[tr.div ?? 1] || 1);
/** the pattern a command writes to: { t, p, tr, pat } */
function target(c, a, drums) {
  const fits = tr => tr && (!drums || tr.mode === 3) && tr.mode !== 4;
  const t = a.to ?? (fits(c.tr) ? c.t : c.s.tracks.findIndex(fits)), tr = c.s.tracks[t];
  const p = a.p ?? (t === c.t ? c.p : tr?.cur ?? 0);
  return { t, p, tr, pat: fits(tr) ? tr.patterns?.[p] : null };
}
const HAT = /HAT|SHAKER|MARACA|CABASA|TAMB/i;
const padOf = (tr, a) => a.pad ?? Math.max(0, tr.kit?.findIndex(q => HAT.test(q?.name || '')) ?? 0);
function notesError(c, a) {
  const why = written(c, a);
  if (why) return why;
  const { tr, pat } = target(c, a, true);
  if (!pat) return msg('hand-no-drums');
  return Number.isInteger(padOf(tr, a)) && padOf(tr, a) >= 0 && padOf(tr, a) < M.padsOf(tr) ? '' : msg('hand-bad-pad');
}
/** the landings as notes of a pattern of LEN steps: hits in one step are one note that rolls, each early or late as it was */
function notes(b, tr, len, pad) {
  const { hits } = marks(b.prog.tables[0], b.set, b.set.beats), steps = stepsOf(tr, b.set.beats), found = new Map();
  for (const h of hits) {
    const x = h.at * steps, s = Math.round(x), v = clamp(Math.round(26 + 78 * h.press + (h.dot ? 0 : 14)), 1, 127);
    const was = found.get(s);
    if (was) { was.r = Math.min(4, was.r + 1); was.v = Math.max(was.v, v); }
    else found.set(s, { o: Math.round((x - s) * 100), v, r: 1 });
  }
  const out = [];
  for (let from = 0; from < len; from += steps)
    for (const [s, q] of found)
      if (Math.round(from + s) < len) out.push(M.note({ s: Math.round(from + s), n: pad, l: 1, ...q }));
  return out;
}
const WHAT = ['height', 'press', 'speed', 'place'];
function laneError(c, a) {
  const why = written(c, a);
  if (why) return why;
  if (a.what != null && !WHAT.includes(a.what)) return msg('hand-bad-what', { list: WHAT.join(', ') });
  const { t, p, tr, pat } = target(c, a, false);
  if (!pat) return msg('hand-no-pattern');
  if (stepsOf(tr, find(c, a).set.beats) > 256) return msg('hand-too-long');
  const dst = a.dst ?? 'CUTOFF', cx = { ...c, t, p, tr, pat, drum: tr.mode === 3 };
  if (!A.laneDsts(cx).includes(dst)) return msg('hand-bad-dst', { dst });
  return pat.lanes.length < 32 || pat.lanes.some(l => l.dst === dst) ? '' : msg('hand-lanes-full');
}
/** the stroke as values, one a step: where the chalk is off the board, what it was at stays (press and speed fall to 0) */
function curve(b, what, steps) {
  const { strokes, set } = b, tab = b.prog.tables[0], n = tab.data.length / 4;
  const top = Math.max(1, ...tab.data.slice(n, 2 * n));
  let was = -1;
  const vals = Array.from({ length: steps }, (_, k) => {
    const u = (k + .5) / steps, h = handAt(strokes, u, tab, set.ruler);
    if (!h) return what === 'press' || what === 'speed' ? 0 : was;
    if (what === 'speed') return Math.round(127 * tab.data[n + Math.floor(u * n)] / top);
    const x = what === 'press' ? h.press / 100 : what === 'place' ? h.x / WIDE : 1 - h.y / HIGH;
    return was = clamp(Math.round(127 * x), 0, 127);
  });
  if (what === 'height') { // (the whole reach of the lane for the reach of the hand)
    const seen = vals.filter(v => v >= 0), lo = Math.min(...seen), hi = Math.max(...seen);
    if (hi > lo) return vals.map(v => v < 0 ? v : Math.round(127 * (v - lo) / (hi - lo)));
  }
  return vals;
}

// ---------------------------------------------------------------- a board that is not in the song
/** SONG with a board put up as hand.use would, and its knobs set (valueOf's numbers). The song itself is not touched */
function tried(song, { knobs = {}, ...a } = {}) {
  let w = O.applyAll(song, /** @type {any} */ (C.get('hand.use')).run({ ...C.ctx(), s: song }, a) || []);
  const b = board(w, boards(w).at(-1) ?? -1);
  if (b.slot >= 0 && Object.keys(knobs).length) {
    const p = b.x.p.slice();
    for (const [key, value] of Object.entries(knobs)) p[KEYS.indexOf(key)] = Math.round(knobOf(key, value) * 1000) / 1000;
    w = O.apply(w, O.set(['tracks', b.t, 'inserts', b.slot, 'p'], p));
  }
  return w;
}
const knobsNo = a => { const k = Object.keys(a.knobs || {}).find(x => !KEYS.includes(x)); return k ? msg('hand-bad-knob', { name: k, list: KEYS.join(', ') }) : ''; };

// ---------------------------------------------------------------- the commands
const boardWrites = ['tracks', 'tracks.*.inserts', 'tracks.*.insert', 'micro', 'scenes.*.pats'];
const scrawl = r => {
  const x = Math.floor(100 + 600 * r()), y = Math.floor(200 + 400 * r());
  return [line([x, y], [x + 200, y + 60], 0, 300, 60)];
};
const useOf = (/** @type {any} */ { on: _on, knobs: _knobs, ...a }) => a;
C.defs('hand', [
  { id: 'hand.use', args: { preset: 'str?', t: 'int?', fresh: 'bool?', name: 'str?' }, writes: boardWrites, icon,
    label: () => msg('hand-use'), tip: () => msg('hand-use-tip'),
    when: (c, a) => (a.preset == null || Object.hasOwn(PRESETS, a.preset)) && !noRoom(c, a, a.fresh),
    whyNot: (c, a) => a.preset != null && !Object.hasOwn(PRESETS, a.preset)
      ? msg('hand-bad-preset', { list: Object.keys(PRESETS).join(', ') }) : noRoom(c, a, a.fresh),
    gen: (c, r) => ({ preset: Object.keys(PRESETS)[Math.floor(r() * 5)] }),
    run(c, a) {
      const was = a.fresh ? board(c.s, -1) : find(c, a), preset = PRESETS[a.preset];
      if (!preset) return was.slot >= 0 ? [] : put(c.s, was, { name: a.name });
      // (what somebody wrote stays, in the new sound. An empty board gets the example)
      const strokes = was.strokes.length ? was.strokes : EXAMPLES[preset.example]();
      const start = Object.fromEntries(SETTINGS.map(k => [k, valueOf(k, PROGRAM.defaults[at(k)])]));
      const beats = was.strokes.length ? was.set.beats : preset.set.beats ?? beatsFor(strokes, c.s.bpm);
      return put(c.s, was, { strokes, set: { ...start, ...preset.set, beats }, name: a.name });
    } },
  { id: 'hand.hear', args: { on: 'bool?', preset: 'str?', t: 'int?', fresh: 'bool?', name: 'str?', knobs: 'obj?' }, writes: [], icon, goes: true,
    label: () => msg('hand-hear'), tip: () => msg('hand-hear-tip'),
    examples: [{ say: 'let me hear a board before it is in the song', args: { fresh: true, preset: 'writing' } }],
    when: (c, a) => a.on === false || !knobsNo(a) && C.when('hand.use', useOf(a)), whyNot: (c, a) => knobsNo(a) || C.whyNot('hand.use', useOf(a)),
    gen: () => ({ on: false }),
    run(c, a) {
      if (a.on === false) { A.audition.hold('hand'); return null; }
      const tr = c.s.tracks[0], p = tr.cur ?? 0, how = { ...useOf(a), knobs: a.knobs };
      A.audition.hold('hand', { t: 0, p, pat: tr.patterns[p], stays: true, play: song => tried(song, how) });
      return null;
    } },
  { id: 'hand.write', args: { strokes: 'list', beats: 'int?', fresh: 'bool?', t: 'int?', name: 'str?' }, writes: boardWrites, icon,
    label: () => msg('hand-write'), tip: () => msg('hand-write-tip'),
    when: (c, a) => !writeError(c, a) && (a.beats == null || (a.beats >= 1 && a.beats <= 32)),
    whyNot: (c, a) => writeError(c, a) || msg('hand-bad-value', { low: 1, high: 32 }),
    gen: (c, r) => ({ strokes: scrawl(r) }),
    run(c, a) {
      const was = a.fresh ? board(c.s, -1) : find(c, a), old = was.strokes;
      // (more writing goes on where the last stroke ended, whatever clock its own times were read from)
      const end = old.length ? endOf(old[old.length - 1]) : 0, first = a.strokes[0][3];
      const move = old.length ? (first >= end ? 0 : end - first + 300) : -first;
      const strokes = old.concat(a.strokes.map(q => q.map((v, i) => i % 4 === 3 ? v + move : v)));
      return put(c.s, was, { strokes, set: { beats: a.beats ?? beatsFor(strokes, c.s.bpm) }, name: a.name });
    } },
  { id: 'hand.set', args: { key: 'str', value: 'num', t: 'int?' }, writes: boardWrites, icon,
    needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'chalk' }],
    label: () => msg('hand-set'), tip: () => msg('hand-set-tip'),
    when: (c, a) => !setError(c, a), whyNot: setError,
    gen: (c, r) => ({ key: 'angle', value: Math.floor(r() * 91) }),
    run: (c, a) => put(c.s, find(c, a), { set: { [a.key]: a.value } }) },
  { id: 'hand.feel', args: { values: 'obj', t: 'int?' }, writes: [], noIcon: 'a pen on the board', label: 'THE PEN ON THE BOARD', words: ['play', 'pen', 'press'],
    tip: 'What the hand does on a board now, heard and not written: live 100 takes the board in hand, pen is how hard it presses, place how far across it is, pace how fast. onward 100 reads what is written round and round while the song is still',
    when: (_c, a) => !feelError(a), whyNot: (_c, a) => feelError(a), needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'chalk' }], noGen: 'It is for a board that is there, while a hand is on it',
    examples: [{ say: 'the chalk pressed in the middle of the board', args: { values: { on: 1, live: 100, pen: 60, pace: 20, place: 50 } } }, { say: 'lifted', args: { values: { live: 0, pen: 0 } } }],
    run(_c, a) {
      const b = held(a.t), path = ['tracks', b.t, 'inserts', b.slot];
      if (a.values.live || a.values.onward) M.call('handOn', b.t); // (a song opened and not played yet keeps its effects hushed)
      M.call('setValues', Object.entries(a.values).map(([k, v]) => k === 'on' ? [[...path, 'on'], v] : [[...path, 'p', at(k)], v]));
    } },
  { id: 'hand.rub', args: { path: 'list', radius: 'num?', t: 'int?' }, writes: boardWrites, icon: 'eraser',
    needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'chalk' }],
    label: () => msg('hand-rub'), tip: () => msg('hand-rub-tip'),
    when: (c, a) => !written(c, a) && Array.isArray(a.path) && a.path.length > 0 && a.path.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)),
    whyNot: (c, a) => written(c, a) || msg('hand-bad-strokes'),
    gen: () => ({ path: [[200, 400]], radius: 44 }),
    run(c, a) {
      const was = find(c, a), left = rubBoard(was.strokes, a.path, a.radius ?? 44);
      if (left.length === was.strokes.length) return [];
      return put(c.s, was, { strokes: left });
    } },
  { id: 'hand.duplicate', args: { t: 'int?', at: 'num?', y: 'num?', name: 'str?' }, writes: boardWrites, icon: 'dup',
    needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'paper' }],
    label: () => msg('hand-duplicate'), tip: () => msg('hand-duplicate-tip'),
    when: c => c.s.tracks.length < A.maxTracks() && progs(c.s).length < 64 && boards(c.s).length > 0,
    whyNot: c => !boards(c.s).length ? msg('hand-missing') : full(c.s) ? msg('hand-no-tracks') : progs(c.s).length >= 64 ? msg('hand-no-design') : '',
    gen: () => ({}),
    run(c, a) {
      const was = find(c, a);
      if (was.slot < 0) return [];
      const srcTrack = c.s.tracks[was.t], strokes = O.clone(was.strokes), p = O.clone(was.x.p), prog = progs(c.s).length;
      const idx = boards(c.s).indexOf(was.t), oldAt = was.prog?.hand?.at ?? (idx * 16), oldY = was.prog?.hand?.y ?? .18;
      const meta = { at: a.at ?? (oldAt + was.set.beats * 4), y: a.y ?? Math.min(.72, oldY + .12) };
      const value = programOf(strokes, was.set.beats, meta);
      const ops = [c.s.micro ? O.insert(['micro'], prog, value) : O.set(['micro'], [value])];
      const x = { ...M.insert({ type: 'USER' }), ...O.clone(was.x), prog, p, mix: was.x.mix ?? 100, on: strokes.length ? (was.x.on ?? 1) : 0 };
      const add = E.addTrack(c.s, { name: nextName(c.s, a.name || srcTrack.name), mode: 1, level: srcTrack.level ?? 90 });
      Object.assign(/** @type {any} */ (add[0]).items[0], M.gridOf(null, [x]));
      return ops.concat(add);
    } },
  { id: 'hand.place', args: { at: 'num', y: 'num', t: 'int?' }, writes: ['micro'], icon: 'hand',
    needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'paper' }],
    label: () => msg('hand-place'), tip: () => msg('hand-place-tip'),
    when: (c, a) => find(c, a).slot >= 0 && Number.isFinite(a.at) && a.at >= 0 && Number.isFinite(a.y) && a.y >= 0 && a.y <= 1,
    whyNot: (c, a) => find(c, a).slot < 0 ? msg('hand-missing') : msg('hand-bad-value', { low: 0, high: 1 }),
    gen: (c, r) => ({ at: Math.floor(r() * 32), y: Math.round(r() * 70) / 100 }),
    run(c, a) {
      const was = find(c, a);
      return put(c.s, was, { meta: { at: Math.round(a.at * 4) / 4, y: Math.round(clamp(a.y, .02, .85) * 1000) / 1000 } });
    } },
  { id: 'hand.wipe', args: { t: 'int?' }, writes: boardWrites, icon: 'trash',
    needs: c => boards(c.s).length ? null : ['hand.use', { preset: 'chalk' }],
    label: () => msg('hand-wipe'), tip: () => msg('hand-wipe-tip'),
    when: (c, a) => !written(c, a), whyNot: written, gen: () => ({}),
    run: (c, a) => put(c.s, find(c, a), { strokes: [] }) },
  { id: 'hand.notes', args: { to: 'int?', pad: 'int?', p: 'int?', t: 'int?' }, writes: ['tracks.*.patterns'], icon: 'mDRUMS',
    label: () => msg('hand-notes'), tip: () => msg('hand-notes-tip'),
    when: (c, a) => !notesError(c, a), whyNot: notesError, gen: () => ({}),
    run(c, a) {
      const b = find(c, a), { t, p, tr, pat } = target(c, a, true), pad = padOf(tr, a), steps = Math.ceil(stepsOf(tr, b.set.beats));
      // (writing longer than the pattern: the pattern goes round until it is as long)
      const times = Math.min(Math.ceil(steps / pat.len), Math.max(1, Math.floor(256 / pat.len))), len = pat.len * times;
      const rest = pat.notes.filter(q => q.n !== pad), again = Array.from({ length: times }, (_, k) =>
        rest.filter(q => !k || q.s < pat.len).map(q => k ? { ...q, s: q.s + k * pat.len } : q)).flat();
      const path = ['tracks', t, 'patterns', p], ops = times > 1 ? E.setPatternLength(c.s, t, p, len) : [];
      if (pat.padSteps?.[pad]) ops.push(...E.setPadLength(c.s, t, p, pad, 0));
      ops.push(O.set([...path, 'notes'], again.concat(notes(b, tr, len, pad)).map(q => M.note(q))));
      return c.t === t && c.p === p ? A.selectAfterEdit(c, ops, []) : ops;
    } },
  { id: 'hand.lane', args: { dst: 'str?', what: 'str?', to: 'int?', p: 'int?', t: 'int?' }, writes: ['tracks.*.patterns'], icon: 'pPattern',
    label: () => msg('hand-lane'), tip: () => msg('hand-lane-tip'),
    when: (c, a) => !laneError(c, a), whyNot: laneError, gen: () => ({}),
    run(c, a) {
      const b = find(c, a), { t, p, tr, pat } = target(c, a, false), dst = a.dst ?? 'CUTOFF';
      const steps = Math.max(1, Math.round(stepsOf(tr, b.set.beats))), j = pat.lanes.findIndex(l => l.dst === dst);
      // (it goes round in its own length, as the board does, whatever the pattern's is)
      const lane = { dst, vals: curve(b, a.what ?? 'height', steps), steps, play: 'LOOP', on: 1, shape: 'GLIDE', intensity: 100 };
      const path = ['tracks', t, 'patterns', p, 'lanes'];
      return [j < 0 ? O.insert(path, pat.lanes.length, lane) : O.set([...path, j], lane)];
    } },
]);

Object.assign(A, { hand: { WIDE, HIGH, CM, PAUSE, KEYS, LIVE, SETTINGS, PRESETS: Object.keys(PRESETS), controls, table, timeline,
  marks, handAt, sample, speed, beatsFor, board, boards, find, settings, knobOf, valueOf, at, notes, target, padOf, curve, rubBoard, tried } });
})();
