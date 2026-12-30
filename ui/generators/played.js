// STELLATE 88: how a part is played. The other generators write what is played: a figure of four bars that comes round for as
// long as its section lasts. A player does not play it the same each time, and this is what a hand does with it:
//   repeats    the second time, the fourth and the eighth something small is different, and the last leads into what follows. A tune
//              answers itself the second time and ends somewhere else the fourth
//   dynamics   accents where the style puts them, a phrase that goes somewhere, a last note softer, a wind that breathes
//   strums     a hand crosses the strings, down strokes from the bass and up strokes from the top; a harp rolls
//   room       lighter where the tune moves, and an answer where it rests
// A genre says how (`played: {repeats: {drums: "exact", chords: "varied"}}`), for everybody in a word or player by player. Where
// it says nothing the kind of record does (KINDS below). What a machine or a tradition keeps to the letter is "exact".
// Notes in and notes out, nothing by chance: the same seed plays the same, and every change is a note of the song.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88GeneratorsApi} */
const { dice } = root.S88Generators || require('./core.js');
/** @type {S88EnsembleApi} */
const Ensemble = root.S88Ensemble || require('./ensemble.js');
/** @param {number} a @param {number} n @returns {number} */
const mod = (a, n) => ((a % n) + n) % n;
/** @param {number} x @param {number} a @param {number} b @returns {number} */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** @param {number[]} l @returns {number} */
const sum = l => l.reduce((a, b) => a + b, 0);
/** @param {number[]} l @returns {number} */
const mean = l => sum(l) / (l.length || 1);

// ---- the words of a genre's `played`
const REPEATS = { exact: 'Copied note for note', close: 'A small change at the end of a phrase', varied: 'A small change each time, a larger one at the end of a phrase', free: 'Something new each time' };
const DYNAMICS = { level: 'Every note as loud as it is written', gentle: 'A little accent and shape', shaped: 'Phrases that grow and fall', wide: 'From very soft to loud' };
const ACCENTS = { first: 'The first beat, then the middle of the bar', backbeat: 'The second beat and the fourth', offbeat: 'Between the beats', swing: 'The second and fourth beats, and the notes that come before a beat', even: 'No beat more than another' };
const STRUMS = { block: 'All at once', strummed: 'Down from the bass, up from the top', rolled: 'One string after another, from the lowest', hands: 'The fingers of a hand, the top note a little louder', section: 'Several players, not quite together' };
const ROOM = { none: 'Takes no notice of the tune', leaves: 'Lighter while the tune moves', answers: 'And a reply where it rests' };
/** @type {Record<string, number>} */
const HOW = { exact: 0, close: 1, varied: 2, free: 3 };
/** @type {Record<string, number>} */
const WIDE = { level: 0, gentle: 0.55, shaped: 1, wide: 1.5 };

// ---- what a kind of record does unless the genre says otherwise. A word for everybody, or by player. A drummer with a kit has
// fills and ghosts of his own already (stellate.js), so here he changes little
/** @typedef {string | Record<string, string>} SeatWord */
/** @typedef {{ repeats: SeatWord; dynamics: SeatWord; accents: SeatWord; room: SeatWord }} KindSpec */
/** @param {SeatWord} repeats @param {SeatWord} dynamics @param {SeatWord} accents @param {SeatWord} room @returns {KindSpec} */
const K = (repeats, dynamics, accents, room) => ({ repeats, dynamics, accents, room });
const SEQUENCED = { all: 'exact', lead: 'close', counter: 'close', rhythm: 'close' }, FLAT = { all: 'level', lead: 'gentle', voice: 'gentle', counter: 'gentle', rhythm: 'gentle' };
const BAND = { all: 'varied', drums: 'close', lead: 'close' };
/** @type {Record<string, KindSpec>} */
const KINDS = {
  // (a sequencer plays them, and that is the sound: a drum machine's, a bass box's, a tracker's, a minimalist's)
  techno: K(SEQUENCED, FLAT, 'even', 'none'), trance: K(SEQUENCED, FLAT, 'even', 'none'), chip: K('exact', 'level', 'even', 'none'), minimalism: K('exact', 'gentle', 'even', 'none'),
  synthwave: K(SEQUENCED, FLAT, 'first', 'none'), house: K({ ...SEQUENCED, chords: 'close', percussion: 'close' }, { ...FLAT, chords: 'gentle' }, 'offbeat', 'none'), breakbeat: K(SEQUENCED, FLAT, 'even', 'none'),
  synthpop: K({ ...SEQUENCED, chords: 'close' }, { ...FLAT, chords: 'gentle' }, 'backbeat', 'none'), 'dance-pop': K({ all: 'close', drums: 'exact' }, { all: 'gentle', drums: 'level' }, 'backbeat', 'leaves'),
  // (a loop is the instrument here: the same two bars are the point, and only the end of eight is touched)
  'hip-hop': K({ all: 'close', drums: 'exact', bass: 'exact' }, { all: 'gentle', drums: 'level' }, 'backbeat', 'none'), trap: K({ all: 'close', drums: 'exact', bass: 'exact' }, FLAT, 'even', 'none'), chill: K({ all: 'close', drums: 'exact' }, 'gentle', 'backbeat', 'leaves'),
  dub: K({ all: 'close' }, 'gentle', 'offbeat', 'leaves'), ambient: K('close', 'shaped', 'even', 'none'),
  reggae: K({ ...BAND, chords: 'close' }, 'gentle', 'offbeat', 'answers'),
  funk: K(BAND, 'shaped', 'first', 'answers'), soul: K(BAND, 'shaped', 'backbeat', 'answers'), gospel: K(BAND, 'wide', 'backbeat', 'answers'), blues: K({ ...BAND, lead: 'exact', voice: 'exact', counter: 'exact' }, 'wide', 'backbeat', 'answers'),
  // (blues: a line, the same line again, and an answer to it: the second is the first)
  jazz: K({ ...BAND, chords: 'free' }, 'shaped', 'swing', 'answers'), vintage: K(BAND, 'shaped', 'swing', 'answers'),
  pop: K(BAND, 'shaped', 'backbeat', 'leaves'), rock: K(BAND, 'shaped', 'backbeat', 'leaves'), 'hard-rock': K({ ...BAND, chords: 'close' }, 'gentle', 'backbeat', 'leaves'), punk: K({ ...BAND, chords: 'close' }, 'gentle', 'backbeat', 'none'),
  grunge: K(BAND, 'shaped', 'backbeat', 'none'), goth: K({ ...BAND, bass: 'close' }, 'gentle', 'backbeat', 'none'), metal: K({ all: 'close' }, 'gentle', 'first', 'none'), 'extreme-metal': K({ all: 'close' }, 'gentle', 'first', 'none'),
  shoegaze: K('close', 'gentle', 'backbeat', 'none'), 'post-rock': K(BAND, 'wide', 'first', 'none'), psychedelic: K(BAND, 'shaped', 'backbeat', 'none'),
  latin: K({ ...BAND, percussion: 'close' }, 'shaped', 'offbeat', 'answers'), folk: K(BAND, 'shaped', 'first', 'answers'), world: K({ ...BAND, chords: 'varied' }, 'shaped', 'first', 'leaves'),
  // (written music: the figure is the composer's, and what the player adds is how loud)
  classical: K('close', 'wide', 'first', 'leaves'), orchestral: K('close', 'wide', 'first', 'leaves'), opera: K('close', 'wide', 'first', 'leaves'), choral: K('exact', 'shaped', 'first', 'none'), early: K({ all: 'close', drums: 'close' }, 'shaped', 'first', 'leaves'), chant: K('exact', 'gentle', 'even', 'none'),
};
const PLAIN = K(BAND, 'shaped', 'first', 'leaves');
const DRONES = /tanpura|tambura|sympathetic|chikari|\bdrone\b|\bloop\b|\bpedal note\b/i;
/** @param {unknown} v @param {string} seat @returns {string | undefined} */
const say = (v, seat) => {
  if (v == null) return undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    const rec = /** @type {Record<string, unknown>} */ (v);
    const hit = rec[seat] ?? rec['all'];
    return typeof hit === 'string' ? hit : undefined;
  }
  return undefined;
};
/** how one player of a genre plays: {repeats, dynamics, accents, strums, room} in words. own is the genre's `played`, who the
 * player's name on the track, modal: a raga or a maqam, whose phrases are its own
 * @type {S88PlayedApi['hands']}
 */
function hands(own, kind, seat, sound = '', who = '', modal = false) {
  // (a drone is there to be the same: a tanpura's four strings go round for as long as the piece)
  const S = seat === 'drone' || DRONES.test(sound + ' ' + who) ? K('exact', 'gentle', 'even', 'none') : KINDS[kind] || PLAIN;
  /** @param {'repeats' | 'dynamics' | 'accents' | 'room'} k @returns {string | undefined} */
  const get = k => say(own?.[k], seat) ?? say(S[k], seat);
  return { repeats: modal && ['lead', 'voice', 'counter'].includes(seat) && !say(own?.['repeats'], seat) ? 'exact' : get('repeats') || 'exact', dynamics: get('dynamics') || 'level', accents: get('accents') || 'first', strums: say(own?.['strums'], seat) || strummed(sound), room: get('room') || 'none' };
}

// ---- what is kept
/** the ways of a player beside the four that take their notes from another's: changed, they would leave him (company.js) */
const FOLLOWS = new Set(['unison', 'thirds', 'sixths', 'skeleton', 'running', 'fifths', 'alto', 'tenor', 'varied', 'refrain', 'answers', 'counter', 'stabs', 'kettledrums']);
/** and those the others find their place by */
const TIME = new Set(['timeline', 'clave', 'bells', 'gongs', 'shaker', 'tambourine', 'claps']);
const SUNG = /sung$|spoken|\byell\b/i, SEQUENCER = /sequenc|arpegg|\b303\b/i;
/** why a part keeps the notes it has, or '' where a hand may change them.
 * @type {S88PlayedApi['kept']}
 */
function kept(o) {
  if (o.written || o.way === 'as written') return 'written';
  if (SUNG.test(o.sound || '')) return 'sung';                                // (a verse is the same tune with other words, and a voice taken off its notes squeals)
  if (o.practice === 'INTERLOCK' || o.practice === 'HETEROPHONY' && o.m === 2) return 'interlocking';
  if (o.practice === 'DRONE' && o.m === 1) return 'drone';
  if (!o.m && o.cycle || (o.way ? TIME.has(o.way) : false)) return 'time';
  if (o.way && FOLLOWS.has(o.way)) return 'follows';
  if (o.loop) return 'loop';
  if (o.way === 'arpeggiator' || o.m && SEQUENCER.test((o.who || '') + ' ' + (o.sound || ''))) return 'sequenced';
  return o.strokes ? 'strokes' : '';
}
/** whether bar b may have other notes than it has. c.still: the bars of a part that are kept where the rest is not
 * @param {S88PlayedContext} c @param {number} b @returns {boolean}
 */
const loose = (c, b) => !c.kept && !c.still?.has(b);

// ---- the hand a sound has
const FRETTED = /guitar|banjo|mandolin|ukulele|cavaquinho|charango|\btres\b|bouzouki|twelve-string|\bsaz\b|resonator|vihuela/i, HARPS = /\b(harp|koto|guzheng|qanun|dulcimer|kalimba|guqin|lute|theorbo|oud|pipa)\b/i;
const KEYS = /piano|harpsichord|\bclav\b|celesta|vibraphone|marimba|glockenspiel|music box/i, MANY = /section|quartet|ensemble|brass, |slow strings|tremolo strings|horn, model|trumpet, model|trombone, model|clarinet, model|oboe, model|sax, model|flute, model|violin, model|viola, model|cello, model/i;
/** @param {string} sound @returns {string} */
const strummed = sound => SUNG.test(sound) || /synth|pad\b|guitar wall|swelled|gliding/i.test(sound) ? 'block' : FRETTED.test(sound) ? 'strummed' : HARPS.test(sound) ? 'rolled' : KEYS.test(sound) ? 'hands' : MANY.test(sound) ? 'section' : 'block';
/** played with breath, and so with places to take it */
const BLOWN = /sax|flute|piccolo|trumpet|clarinet|oboe|bassoon|recorder|whistle|shakuhachi|\bney\b|kaval|quena|ocarina|pan pipes|trombone|tuba|horn|cornett|harmonica|melodica|duduk|suona|shehnai/i;
/** who may tie a note to the next: saxes, horns, bows and the end-blown flutes pass from one to the other cleanly. A trombone
 * smears a tie, and a flute, a clarinet, an oboe or a whistle goes sharp after one, so they tongue each note */
const TIES = /sax|trumpet|flugelhorn|french horn|cornett|harmonica|kaval|\bney\b|bassoon|violin|viola\b|cello|viol\b|sarangi|fiddle/i;
/** the strings of what is strummed, low to high as it is held, and how many of them a hand takes
 * @type {ReadonlyArray<readonly [RegExp, readonly number[], number]>}
 */
const NECKS = [[/ukulele/i, [67, 60, 64, 69], 4], [/cavaquinho/i, [62, 67, 71, 74], 4], [/charango/i, [67, 72, 76, 69, 76], 5], [/banjo/i, [50, 55, 59, 62], 4], [/mandolin/i, [55, 62, 69, 76], 3], [/tres/i, [55, 60, 64], 3], [/bouzouki|saz/i, [48, 53, 57, 62], 3],
  [/(steel|nylon) guitar|twelve/i, [40, 45, 50, 55, 59, 64], 5], [/electric guitar|clean guitar|muted guitar|wah guitar|resonator/i, [40, 45, 50, 55, 59, 64], 4]];

// ---- bars
/** @typedef {{ s: number; notes: GenEventNote[] }} Stroke */
/** @param {GenEventNote} x @param {Record<string, unknown>} o @returns {GenEventNote} */
const copy = (x, o) => Object.assign({}, x, o);
/** @param {GenEventNote[]} l @returns {GenEventNote[]} */
const sorted = l => l.sort((a, b) => a.s - b.s || (a.o || 0) - (b.o || 0) || a.n - b.n);
/** a bar's strokes: [{s, notes: low to high}]
 * @param {GenEventNote[]} l @returns {Stroke[]}
 */
const strokes = l => {
  /** @type {Map<number, GenEventNote[]>} */
  const m = new Map();
  for (const x of l) { let bucket = m.get(x.s); if (!bucket) { bucket = []; m.set(x.s, bucket); } bucket.push(x); }
  return [...m].sort((a, b) => a[0] - b[0]).map(([s, notes]) => ({ s, notes: notes.sort((a, b) => a.n - b.n) }));
};
/** @param {Stroke} h @returns {number} */
const loud = h => Math.max(...h.notes.map(x => x.v));
/** one key sounds once at a time: a note stops where the same one is struck again
 * @type {S88PlayedApi['oneKey']}
 */
const oneKey = (bars, N) => {
  /** @type {Map<number, number>} */
  const next = new Map();
  for (let b = bars.length - 1; b >= 0; --b) for (const x of [...(bars[b] || [])].sort((p, q) => q.s - p.s)) {
    const t = b * N + x.s, was = next.get(x.n);
    if (was !== undefined && was > t && t + x.l > was) x.l = was - t;
    if (was === undefined || was > t) next.set(x.n, t);
  }
  return bars;
};
/** the strokes before a new one stop where it starts
 * @param {GenEventNote[]} l @param {number} s
 */
const cut = (l, s) => l.forEach(x => { if (x.s < s && x.s + x.l > s) x.l = s - x.s; });
/** @param {S88PlayedContext} c @param {number} n @returns {boolean} */
const onScale = (c, n) => (c.now ?? []).includes(mod(n - c.key, 12));
/** @param {S88PlayedContext} c @param {number} n @param {number} by @returns {number} */
const step = (c, n, by) => { const d = Math.sign(by); let k = Math.abs(by), guard = 0; while (k && ++guard < 40) { n += d; if (onScale(c, n)) --k; } return n; };
/** @param {S88PlayedContext} c @param {number} n @returns {boolean} */
const inside = (c, n) => n >= c.range[0] && n <= c.range[1];
/** the nearest note of the chord to n, not n itself where other is set
 * @param {S88PlayedContext} c @param {number} n @param {number} b @param {number} s @param {boolean} [other] @returns {number}
 */
const chordal = (c, n, b, s, other) => { const pc = c.chord(b, s); if (!pc.length) return n; for (let d = other ? 1 : 0; d < 9; ++d) for (const q of [n - d, n + d]) if (pc.includes(mod(q, 12)) && inside(c, q)) return q; return n; };
/** whether the harmony is the same at two steps of a bar: what is copied from the one to the other is then in its chord
 * @param {S88PlayedContext} c @param {number} b @param {number} x @param {number} y @returns {boolean}
 */
const alike = (c, b, x, y) => c.chord(b, x).join() === c.chord(b, y).join();
/** a stroke of these pitches at s, like one that is there
 * @param {GenEventNote[]} row @param {GenEventNote} like @param {number} s @param {number} l @param {number[]} ns @param {number} v
 */
const strike = (row, like, s, l, ns, v) => { cut(row, s); for (const n of ns) row.push(copy(like, { s, n, l, v: clamp(Math.round(v), 1, 126), g: undefined, a: undefined, hush: undefined })); };
/** @param {GenEventNote[]} row @returns {GenEventNote[]} */
const tidy = row => row.map(x => { const y = { ...x }; for (const k of /** @type {const} */ (['g', 'a', 'hush'])) if (y[k] === undefined) delete y[k]; return y; });

// ---- 1. a part that comes round again
/** how large a change bar k of a section has room for: 0 none, 1 small, 2 the end of four bars, 3 the end of eight or of the section
 * @param {number} k @param {number} bars @returns {number}
 */
const due = (k, bars) => k === bars - 1 && bars > 2 || k % 8 === 7 ? 3 : k % 4 === 3 ? 2 : k % 2 ? 1 : 0;
/** what a figure is, whatever chord it is on: where it strikes, how many notes, and which way its top goes
 * @param {GenEventNote[]} row @returns {string}
 */
const figure = row => {
  /** @type {number | null} */
  let was = null;
  return strokes(row).map(h => { const top = h.notes.at(-1)?.n ?? 0, way = was == null ? '' : Math.sign(top - was); was = top; return h.s + '.' + h.notes.length + '.' + way; }).join();
};
/** @typedef {{ c: S88PlayedContext; b: number; k: number; next: GenEventNote[] | null; late: boolean }} MoveAt */
/** @typedef {(row: GenEventNote[], at: MoveAt) => GenEventNote[] | null} MoveFn */
/** the bars again, as a player plays them again.
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {number} how @returns {GenEventNote[][]}
 */
function again(bars, c, how) {
  if (!how) return bars;
  /** @type {Map<string, number>} */
  const met = new Map();
  const roll = dice(c.seed + ' again ' + c.seat), turn = Math.floor(roll() * 12);
  /** @type {Record<string, MoveFn[][]>} */
  const moves = c.drums ? HITS : CHORDS;
  let count = 0;
  for (const s of c.secs) {
    if (s.inner) continue;
    c.now = c.scale(s); const pass = s.nth || 0;
    for (let k = 0; k < s.bars; ++k) {
      const b = s.start + k, row = bars[b]; if (!row?.length || !loose(c, b)) continue;
      const sig = c.drums ? row.map(x => x.s + '.' + x.n).sort().join() : figure(row), n = met.get(sig) || 0; met.set(sig, n + 1);
      const heldBar = !c.drums && c.seat !== 'bass' && !c.low && new Set(row.map(x => x.s)).size < 2; if (!n || heldBar && row.length < 3) continue;   // (the first time it is heard as it is written)
      // the first two bars of a section say it plainly; the third time a section comes back there is more to say
      let size = due(k, s.bars) + how - 2 + (pass > 1 && k % 2 ? 1 : 0); if (how === 1 && size < 1) continue; if (k === 0 || size < 1) continue;
      size = Math.min(3, size);
      if (heldBar) { const to = n % 2 ? inverted(row.map(x => ({ ...x })), c, 0) : null; if (to) bars[b] = sorted(tidy(to)); continue; }   // (a chord held for the bar comes back in another position)
      const kind = c.drums ? 'drums' : c.seat === 'bass' || c.low ? 'bass' : strokes(row).some(h => h.notes.length > 1) ? 'chords' : 'line';
      const list = c.how === 'section' ? SECTION : (moves[kind]?.[size] ?? []);
      const nextBar = bars[b + 1];
      /** @type {MoveAt} */
      const at = { c, b, k, next: nextBar?.length && k + 1 < s.bars ? nextBar : null, late: s.start + s.bars - 1 === b };
      for (let i = 0; i < list.length; ++i) { const fn = list[(turn + count + i) % list.length]; const to = fn?.(row.map(x => ({ ...x })), at); if (to) { bars[b] = sorted(tidy(to)); break; } }
      if (size === 3 && c.how !== 'section') { const more = moves[kind]?.[1] ?? []; const cur = bars[b] ?? row; const to = more[(turn + count) % more.length]?.(cur.map(x => ({ ...x })), at); if (to && how > 1) bars[b] = sorted(tidy(to)); }
      ++count;
    }
  }
  return bars;
}
/** an eighth in steps, and where a step lies in its beat: how many eighths in, and how many the beat has
 * @param {S88PlayedContext} c @returns {number}
 */
const half = c => c.BT === 3 ? 1 : 2;
/** @param {S88PlayedContext} c @param {number} s @returns {{ in: number; of: number }} */
const place = (c, s) => { let i = c.starts.length - 1; while (i && (c.starts[i] ?? 0) > s) --i; const st = c.starts[i] ?? 0; return { in: (s - st) / half(c), of: ((c.starts[i + 1] ?? c.N) - st) / half(c) }; };
/** @param {S88PlayedContext} c @param {number} s @returns {boolean} */
const isBeat = (c, s) => c.starts.includes(s) || (c.BT !== 2 && s % c.BT === 0);
/** the last beat of a bar in two notes, each [where, how long], the second an eighth: null where it is too short for them
 * @param {S88PlayedContext} c @returns {[[number, number], [number, number]] | null}
 */
const leadIn = c => { const at = c.starts.at(-1), end = c.N - half(c); return at !== undefined && end > at ? [[at, end - at], [end, half(c)]] : null; };
/** the weakest stroke that is not on a beat, or null
 * @param {S88PlayedContext} c @param {Stroke[]} hits @returns {Stroke | null}
 */
const weakest = (c, hits) => hits.filter(h => h.s && !isBeat(c, h.s)).sort((a, b) => loud(a) - loud(b) || b.s - a.s)[0] || null;
/** an empty place just before a stroke: [the place, that stroke]
 * @param {S88PlayedContext} c @param {Stroke[]} hits @param {number} [from] @param {number} [by] @returns {[number, Stroke] | null}
 */
function before(c, hits, from = 0, by = half(c)) { const taken = new Set(hits.map(h => h.s)); for (const h of [...hits].reverse()) { const s = h.s - by; if (s > from && !taken.has(s) && !hits.some(q => q.s > s && q.s < h.s)) return [s, h]; } return null; }

/** all that a section of players may do: it reads its part
 * @type {MoveFn[]}
 */
const SECTION = [(row, { c }) => inverted(row, c, c.N / 2), (row, { c, b }) => held2(row, c, b), (row, { c }) => inverted(row, c, 0)];
/** the stroke before the last held until it, where the chord stays
 * @param {GenEventNote[]} row @param {S88PlayedContext} c @param {number} b @returns {GenEventNote[] | null}
 */
const held2 = (row, c, b) => {
  const H = strokes(row), i = H.length > 1 ? H.length - 2 : -1; if (i < 0) return null;
  const hi = H[i], hi1 = H[i + 1]; if (!hi || !hi1) return null;
  const gap = hi1.s - hi.s, firstNote = hi.notes[0]; if (!firstNote || gap < 2 || firstNote.l >= gap || !alike(c, b, hi.s, hi1.s - 1)) return null;
  hi.notes.forEach(x => { x.l = gap; }); return row;
};
/** @type {Record<string, MoveFn[][]>} */
const CHORDS = {
  chords: [[], [
    // a ghost: the hand passes the strings on its way to the next stroke
    (row, { c, b }) => { const H = strokes(row), p = before(c, H, 0, half(c) === 2 && c.N / H.length <= 4 ? (c.fine ?? 1) : half(c)); if (!p) return null; const from = H.filter(h => h.s < p[0]).pop(); const like = from?.notes[0]; if (!from || !like || !alike(c, b, from.s, p[0])) return null; strike(row, like, p[0], 1, from.notes.slice(-2).map(x => x.n), loud(from) - 20); return row; },
    // a stroke only brushed: the hand goes on, for a stroke left out is a hole in the time
    (row, { c }) => { const H = strokes(row), w = H.length > 3 ? weakest(c, H.slice(1)) : null; if (!w) return null; w.notes.forEach(x => { x.v = Math.max(1, x.v - 12); }); return row; },
    // the same chord in another position, from the middle of the bar
    (row, { c }) => inverted(row, c, c.N / 2),
    // a short stroke held
    (row, { c, b }) => held2(row, c, b),
  ], [
    // two strokes where there was one, the second lighter
    (row, { c, b }) => { const H = strokes(row), h = H.filter(q => isBeat(c, q.s) && q.s >= c.N / 2 && !H.some(p => p.s > q.s && p.s <= q.s + half(c)) && q.s + half(c) < c.N)[0]; const like = h?.notes[0]; if (!h || !like || !alike(c, b, h.s, h.s + half(c))) return null; strike(row, like, h.s + half(c), Math.max(1, half(c) - (c.BT > 3 ? 1 : 0)), h.notes.slice(-3).map(x => x.n), loud(h) - 12); return row; },
    // the middle of the bar comes half a beat early
    (row, { c }) => { const H = strokes(row), mid = H.find(h => h.s === (c.starts.find(s => s >= c.N / 2) ?? -1)), to = mid ? mid.s - half(c) : -1; if (!mid || to <= 0 || H.some(h => h.s >= to && h.s < mid.s)) return null; cut(row, to); mid.notes.forEach(x => { x.s = to; x.l += half(c); x.v = Math.min(126, x.v + 6); }); return row; },
    (row, { c }) => inverted(row, c, 0),
  ], [
    // the next chord, before its bar
    (row, { c, next }) => { const to = next ? strokes(next)[0] : undefined, at = c.N - half(c); if (!to || to.s > c.BT) return null; const H = strokes(row), last = H.filter(h => h.s < at).pop(), like = last?.notes[0]; if (!last || !like || H.some(h => h.s > at)) return null;   // (a stroke may turn to the next chord: none is lost)
      const keptRow = row.filter(x => x.s < at); strike(keptRow, like, at, half(c), to.notes.map(x => x.n), loud(last) + 4); return keptRow; },
    // at a keyboard the top note walks to the next bar's
    (row, { c, next }) => { if (c.how !== 'hands') return null; const to = next ? strokes(next)[0] : undefined, two = leadIn(c), H = strokes(row); if (!to || !two) return null; const last = H.filter(h => h.s < two[1][0]).pop(), like = last?.notes[0], toTop = to.notes.at(-1), lastTop = last?.notes.at(-1); if (!last || !like || !toTop || !lastTop) return null; const goal = toTop.n, way = goal >= lastTop.n ? -1 : 1, ns = [step(c, goal, way * 2), step(c, goal, way)]; if (!ns.every(n => inside(c, n))) return null;
      const at = two[0][0], keptRow = row.filter(x => x.s < at || x.s === at && last.s === at); two.forEach(([s, l], i) => { const ni = ns[i]; if ((i || last.s < at) && ni !== undefined) strike(keptRow, like, s, l, [ni], loud(last) - 6 + 6 * i); }); return keptRow; },
  ]],
  // one note at a time: a broken chord, a riff, a montuno
  line: [[], [
    (row, { c, b }) => { const w = weakest(c, strokes(row).filter(h => h.s >= c.N / 2)); const x = w?.notes[0]; if (!x) return null; x.n = chordal(c, x.n, b, x.s, true); return row; },
    (row, { c }) => { const H = strokes(row), w = H.length > 4 ? weakest(c, H.slice(1)) : null; const x = w?.notes[0]; if (!x) return null; x.v = Math.max(1, x.v - 10); return row; },
    (row, { c, b }) => { const H = strokes(row), p = before(c, H, 0, c.fine ?? 1); if (!p) return null; const from = H.filter(h => h.s < p[0]).pop(), first = from?.notes[0]; if (!from || !first || !alike(c, b, from.s, p[0])) return null; strike(row, first, p[0], 1, [first.n], first.v - 24); return row; },
  ], [
    // the last notes the other way round
    (row, { c, b }) => { const l = strokes(row).filter(h => h.s >= c.N / 2).map(h => h.notes[0]).filter(/** @returns {x is GenEventNote} */ x => !!x); const l0 = l[0]; if (l.length < 3 || !l0 || new Set(l.map(x => x.n)).size < 2 || !l.every(x => alike(c, b, l0.s, x.s))) return null; const ns = l.map(x => x.n).reverse(); l.forEach((x, i) => { x.n = ns[i] ?? x.n; }); return row; },
    // thumb and finger together on a beat
    (row, { c, b }) => { const h = strokes(row).find(q => q.s && isBeat(c, q.s)), x = h?.notes[0]; if (!h || !x) return null; const n = [3, 4, 5, 7, 8, 9].map(d => x.n + d).find(q => c.chord(b, h.s).includes(mod(q, 12)) && inside(c, q)); if (!n) return null; row.push(copy(x, { n, v: Math.max(1, x.v - 18) })); return row; },
  ], [
    // steps that lead into the next bar's first note
    (row, { c, next }) => { const to = next ? strokes(next)[0] : undefined, two = leadIn(c), toFirst = to?.notes[0]; if (!to || !two || !toFirst || to.s > c.BT) return null; const H = strokes(row), at = two[0][0], was = H.filter(h => h.s < at).pop(), wasFirst = was?.notes[0]; if (!was || !wasFirst) return null; const goal = toFirst.n, way = goal >= wasFirst.n ? -1 : 1, ns = [step(c, goal, 2 * way), step(c, goal, way)]; if (!ns.every(n => inside(c, n))) return null;
      const keptRow = row.filter(x => x.s < at); two.forEach(([s, l], i) => { const ni = ns[i]; if (ni !== undefined) strike(keptRow, wasFirst, s, l, [ni], wasFirst.v + 4 * i); }); return keptRow; },
  ]],
  bass: [[], [
    (row, { c, b }) => { const H = strokes(row); if (H.length < 2) return null; const p = before(c, H, 0, c.BT === 4 ? (c.fine ?? 1) : half(c)); const pFirst = p?.[1].notes[0]; if (!p || !pFirst || !alike(c, b, p[0], p[1].s)) return null; strike(row, pFirst, p[0], 1, [pFirst.n], loud(p[1]) - 28); return row; },
    (row, { c, b }) => { const H = strokes(row), w = H.length > 3 ? weakest(c, H.slice(1)) : null; if (!w) return null; const was = H[H.indexOf(w) - 1]?.notes[0], wFirst = w.notes[0]; if (!was || !wFirst || !alike(c, b, was.s, w.s)) return null; was.l = Math.max(was.l, w.s + wFirst.l - was.s); return row.filter(x => x.s !== w.s); },
    (row, { c, b }) => { const H = strokes(row), h = H.length > 1 ? H.at(-1) : undefined, x = h?.notes[0]; if (!x) return null; const roomLen = c.N - x.s; if (roomLen < 2 || x.l >= roomLen || !alike(c, b, x.s, c.N - 1)) return null; x.l = roomLen; return row; },
  ], [
    // up an octave, or the fifth, on a stroke that is not the first
    (row, { c }) => { const h = strokes(row).filter(q => q.s >= c.N / 2).pop(), x = h?.notes[0]; if (!x) return null; const up = [12, -12].map(d => x.n + d).find(n => inside(c, n) && n <= 60); if (up == null) return null; x.n = up; return row; },
    (row, { c, b }) => { const h = strokes(row).filter(q => q.s && q.s < c.N).pop(), x = h?.notes[0]; if (!h || !x) return null; const n = [-5, 7].map(d => x.n + d).find(q => inside(c, q) && c.chord(b, h.s).includes(mod(q, 12))); if (n == null) return null; x.n = n; return row; },
  ], [
    // a step under or over the next root, or two on the way to it
    (row, { c, next }) => { const to = next ? strokes(next)[0] : undefined, two = leadIn(c), toFirst = to?.notes[0]; if (!to || !two || !toFirst || to.s >= c.BT) return null; const H = strokes(row), at = two[0][0], goal = toFirst.n, was = H.filter(h => h.s < at).pop(), wasFirst = was?.notes[0]; if (!was || !wasFirst) return null; const way = wasFirst.n <= goal ? -1 : 1, ns = [step(c, goal, 2 * way), step(c, goal, way)]; if (!ns.every(n => inside(c, n))) return null;
      const keptRow = row.filter(x => x.s < at); two.forEach(([s, l], i) => { const ni = ns[i]; if (ni !== undefined) strike(keptRow, wasFirst, s, l, [ni], loud(was) - 6 + 6 * i); }); return keptRow; },
    (row, { c, next }) => { const to = next ? strokes(next)[0] : undefined, toFirst = to?.notes[0]; if (!to || !toFirst || to.s) return null; const H = strokes(row), last = H.at(-1), lastFirst = last?.notes[0], at = c.N - half(c); if (!last || !lastFirst) return null; const near = step(c, toFirst.n, lastFirst.n <= toFirst.n ? -1 : 1); if (!inside(c, near) || H.length < 2 || last.s > at) return null; const keptRow = row.filter(x => x.s < at); if (!keptRow.length) return null; strike(keptRow, lastFirst, at, half(c), [near], loud(last) - 2); return keptRow; },
  ]],
};
// ---- hands and sticks. Bars of drums: n is the lane
/** the lanes of a bar, the softest first
 * @param {GenEventNote[]} row @returns {number[]}
 */
const lanesOf = row => [...new Set(row.map(x => x.n))].map(n => /** @type {[number, number]} */ ([n, mean(row.filter(x => x.n === n).map(x => x.v))])).sort((a, b) => a[1] - b[1]).map(x => x[0]);
/** @param {S88PlayedContext} c @param {number} n @param {number} s @returns {boolean} */
const allowed = (c, n, s) => { const lane = 'KSCHOTRB'[n]; return !(lane && c.never?.[lane]?.includes(s)); };
/** @param {S88PlayedContext} c @param {GenEventNote[]} row @param {number} by @returns {number[]} */
const open = (c, row, by) => { const taken = new Set(row.map(x => x.s)); return Array.from({ length: c.N }, (_, s) => s).filter(s => s % by === 0 && s && !taken.has(s)); };
/** @param {S88PlayedContext} c @param {GenEventNote[]} row @param {number} s @param {number} n @param {number} v @returns {boolean} */
const put = (c, row, s, n, v) => { if (s < 0 || s >= c.N || s % (c.fine ?? 1) || !lightly(c, row).includes(n) || !allowed(c, n, s) || row.some(x => x.s === s && x.n === n)) return false; row.push({ s, n, l: 1, v: clamp(Math.round(v), 1, 126), p: 100, c: 0, r: 1, o: row.find(x => x.s === s)?.o || 0 }); return true; };
/** the drums a hand may add a stroke to, of those the bar has: a kit's snare and hat, a hand drum's skins. Never a low drum the bass goes
 * by, a cymbal or a bell
 * @param {S88PlayedContext} c @param {GenEventNote[]} row @returns {number[]}
 */
const lightly = (c, row) => lanesOf(row).filter(n => c.kit ? n === 1 || n === 3 : ![0, 4, 7].includes(n) && (c.skin || ![2, 6].includes(n)));
/** @type {Record<string, MoveFn[][]>} */
const HITS = { drums: [[], [
    (row, { c, k }) => { const free = open(c, row, c.fine ?? 1), l = lightly(c, row), l0 = l[0]; if (!free.length || l0 === undefined) return null; const s = free[(k * 7 + free.length - 1) % free.length]; return s !== undefined && put(c, row, s, l0, (c.kit ? 30 : 44) + k % 3 * 3) ? row : null; },
    // a weak stroke only touched: none is left out
    (row, { c, k }) => { const l = lightly(c, row), weak = row.filter(x => x.s && !isBeat(c, x.s) && l.includes(x.n)).sort((a, b) => a.v - b.v); if (weak.length < 2) return null; const x = weak[k % Math.min(3, weak.length)]; if (!x) return null; x.v = Math.max(1, x.v - 16); return row; },
    (row, { c, k }) => { const fine = c.fine ?? 1, l = lightly(c, row), free = open(c, row, fine).filter(s => row.some(x => x.s === s + fine)), lane = l[Math.min(1, l.length - 1)], s = free[k % free.length]; if (lane === undefined || s === undefined) return null; return put(c, row, s, lane, c.kit ? 32 : 50) ? row : null; },
  ], [
    // a stroke answered by two light ones
    (row, { c }) => { const l = lightly(c, row), l0 = l[0], l1 = l[Math.min(1, l.length - 1)], lastStart = c.starts.at(-1); if (l0 === undefined || l1 === undefined || lastStart === undefined) return null; const at = lastStart + (c.BT > 3 ? 1 : 0); const a = put(c, row, at + 1, l0, c.kit ? 34 : 54), b = put(c, row, Math.min(c.N - 1, at + 2), l1, c.kit ? 38 : 62); return a || b ? row : null; },
    (row, { c }) => { const l = lightly(c, row), x = row.filter(y => y.s >= c.N / 2 && !isBeat(c, y.s) && !c.kit && l.includes(y.n)).sort((a, b) => b.v - a.v)[0]; if (!x || (x.r || 1) > 1 || c.BT < 4) return null; x.r = 2; return row; },
  ], [
    // it fills the last beat, growing to the first of the next bar. A kit has its own fills
    (row, { c }) => { if (c.kit) return null; const l = lightly(c, row), from = c.starts.at(-1); if (!l.length || from === undefined) return null; const len = c.N - from; let any = false; for (let i = 0; i < len; ++i) { const lane = l[Math.min(l.length - 1, i * l.length / len | 0)]; if (lane !== undefined && put(c, row, from + i, lane, 56 + 40 * i / len)) any = true; } return any ? row : null; },
    (row, { c }) => { if (c.kit) return null; const l = lightly(c, row), lastStart = c.starts.at(-1), lastLane = l.at(-1); if (lastLane === undefined || lastStart === undefined) return null; const two = c.N - lastStart; let any = false; for (let s = c.N - 2 * two + half(c) / 2; s < c.N; s += half(c)) if (put(c, row, Math.floor(s), lastLane, 50 + 40 * s / c.N)) any = true; return any ? row : null; },
  ]] };
/** the chord with its lowest note on top, or its highest below, from a step on
 * @param {GenEventNote[]} row @param {S88PlayedContext} c @param {number} from @returns {GenEventNote[] | null}
 */
function inverted(row, c, from) {
  const low = Math.min(...row.map(x => x.n)); if (c.how === 'strummed' && low < 55 || new Set(row.map(x => mod(x.n, 12))).size < 3) return null;   // (a guitar keeps its bottom, and a power chord is what it is)
  const H = strokes(row).filter(h => h.s >= from && h.notes.length > 1 && h.notes.length < 6); if (!H.length) return null;
  const up = H.every(h => { const first = h.notes[0], last = h.notes.at(-1); return !!first && !!last && inside(c, first.n + 12) && first.n + 12 - last.n < 9; });
  const down = !up && H.every(h => { const last = h.notes.at(-1); return !!last && inside(c, last.n - 12) && !h.notes.some(x => x.n === last.n - 12); });
  if (!up && !down) return null;
  for (const h of H) { const x = up ? h.notes[0] : h.notes.at(-1); if (!x) continue; const n = x.n + (up ? 12 : -12); if (h.notes.some(y => y !== x && y.n === n)) continue; x.n = n; if (up) x.v = Math.max(1, x.v - 8); }   // (what comes to the top is not to jump out)
  return row;
}

// ---- a tune that comes round again
/** a line again, phrase by phrase: the second time it answers itself with another last note, the fourth it goes somewhere else to
 * end, and between them a step fills a leap. A chorus is a hook: only its fourth time is different
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {number} how @returns {GenEventNote[][]}
 */
function retold(bars, c, how) {
  if (!how) return bars;
  /** @type {Map<string, number>} */
  const met = new Map();
  /** @param {Array<GenEventNote[] | undefined>} l @returns {string} */
  const sign = l => l.map(b => (b || []).map(x => x.s + '.' + x.n).join()).join('|');
  for (const s of c.secs) {
    if (s.inner) continue;
    // (the notes the tune is made of, a twelfth of it or more: a scale has others, and a blues or a pentatonic tune leaves them out for a reason)
    /** @type {Record<number, number>} */
    const long = {}; let whole = 0; for (const b of bars.slice(s.start, s.start + s.bars)) for (const x of b || []) { const d = mod(x.n - c.key, 12); long[d] = (long[d] || 0) + x.l; whole += x.l; }
    const own = c.scale(s).filter(d => (long[d] ?? 0) >= whole / 12); c.now = own.length > 3 ? own : c.scale(s); const hook = /CHORUS|REFRAIN|HOOK|DROP/.test(s.role || '');
    for (let k = 0; k < s.bars; k += 4) {
      const from = s.start + k, size = Math.min(4, s.bars - k), was = bars.slice(from, from + size), sig = sign(was); if (!was.some(b => b?.length) || !was.every((_, i) => loose(c, from + i))) continue;
      const n = met.get(sig) || 0, twice = !n && size === 4 && !!was[0]?.length && sign(was.slice(0, 2)) === sign(was.slice(2)); met.set(sig, n + 1);
      const time = n || (twice ? 1 : 0); if (!time || hook && time % 4 !== 3) continue;
      /** @type {Array<{ b: number; h: Stroke; x: GenEventNote }>} */
      const notes = [];
      was.forEach((b, i) => { bars[from + i] = (b || []).map(x => ({ ...x })); });
      for (let i = 0; i < size; ++i) for (const h of strokes(bars[from + i] || [])) { const top = h.notes.at(-1); if (top) notes.push({ b: from + i, h, x: top }); }
      const last = notes.at(-1); if (notes.length < 4 || !last || last.h.notes.length > 1) continue;
      const top = Math.max(...notes.map(e => e.x.n)), low = Math.min(...notes.map(e => e.x.n));
      /** @param {number} q @returns {boolean} */
      const fits = q => inside(c, q) && q <= top + 3 && q >= low - 3 && onScale(c, q);
      const beside = notes.at(-2);
      // where it ends: the next note of the chord, over it or under it by turns
      /** @param {number} way @returns {number | null} */
      const end = way => { for (let d = 2; d < 10; ++d) { const q = last.x.n + d * way; if (c.chord(last.b, last.x.s).includes(mod(q, 12)) && fits(q)) return q; } return null; };
      if (time % 4 === 3) {
        // the last bar a third higher, or lower where there is no room, and home by the chord
        const tail = notes.filter(e => e.b === last.b && e !== last), way = tail.every(e => fits(step(c, e.x.n, 2))) ? 1 : -1, to = end(way) ?? end(-way);
        if (tail.length && tail.every(e => e.h.notes.length === 1 && fits(step(c, e.x.n, 2 * way)))) tail.forEach(e => { const n = step(c, e.x.n, 2 * way), q = isBeat(c, e.x.s) ? chordal(c, n, e.b, e.x.s) : n; e.x.n = fits(q) ? q : n; });
        if (to != null) last.x.n = to;
      } else if (time % 2) {
        const way = time % 4 === 1 ? 1 : -1, to = end(way) ?? end(-way); if (to == null) continue;
        const near = step(c, to, to > last.x.n ? -1 : 1); last.x.n = to; if (beside && beside.h.notes.length === 1 && beside.x.l <= c.BT && !isBeat(c, beside.x.s) && fits(near)) beside.x.n = near;
      } else if (how > 1 || time > 1) {
        const idx = notes.findIndex((e, j) => { const nj = notes[j + 1]; return !!j && !!nj && e.h.notes.length === 1 && e.x.l >= c.BT && e.b === nj.b && nj.x.s === e.x.s + e.x.l && [3, 4].includes(Math.abs(nj.x.n - e.x.n)); });
        const ni = idx > 0 ? notes[idx] : undefined, ni1 = idx > 0 ? notes[idx + 1] : undefined;
        const pass = ni && ni1 ? step(c, ni.x.n, Math.sign(ni1.x.n - ni.x.n)) : null;   // (a scale with a gap there has none)
        if (ni && ni1 && pass != null && fits(pass) && pass > Math.min(ni.x.n, ni1.x.n) && pass < Math.max(ni.x.n, ni1.x.n) && ni.x.l > half(c)) {
          const h = half(c); bars[ni.b]?.push(copy(ni.x, { s: ni.x.s + ni.x.l - h, l: h, n: pass, v: Math.max(1, ni.x.v - 8), g: undefined, a: undefined })); ni.x.l -= h;
        } else {
          const e = notes.find((q, j) => j > 1 && q !== last && q.h.notes.length === 1 && !isBeat(c, q.x.s) && notes[j - 1]?.x.n === q.x.n && fits(step(c, q.x.n, 1)));
          if (e) e.x.n = step(c, e.x.n, 1);
        }
      }
      // and an instrument with time to spare walks into what follows
      const nextBar = bars[from + size];
      const next = nextBar?.length && k + size < s.bars ? strokes(nextBar)[0] : null, at = c.N - half(c), nextFirst = next?.notes[0];
      if (how > 1 && next && nextFirst && !next.s && last.b === from + size - 1 && last.x.s + last.x.l <= at && time % 2) { const q = step(c, nextFirst.n, last.x.n < nextFirst.n ? -1 : 1); if (fits(q)) bars[last.b]?.push(copy(last.x, { s: at, l: half(c), n: q, v: Math.max(1, last.x.v - 8), g: undefined, a: undefined })); }
      for (let i = 0; i < size; ++i) bars[from + i] = sorted(tidy(bars[from + i] || []));
    }
  }
  return bars;
}

// ---- 4. room for the tune
/** a player's level over the song, before and after: he steps back here and forward there, and is no quieter for it
 * @param {GenEventNote[][]} bars @returns {number}
 */
const levelOf = bars => mean(bars.flatMap(b => (b || []).map(x => x.v)));
/** @param {GenEventNote[][]} bars @param {number} was @returns {GenEventNote[][]} */
const restore = (bars, was) => { const by = was - levelOf(bars); if (Math.abs(by) > 0.4) for (const b of bars) for (const x of b || []) x.v = clamp(Math.round(x.v + by), 1, 126); return bars; };
/** an accompaniment that hears the tune. c.tune: its bars, c.reply: whether this player is the one who answers
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {string} how @returns {GenEventNote[][]}
 */
function room(bars, c, how) {
  if (how === 'none' || c.drums) return bars; const level = levelOf(bars);
  for (const s of c.secs) {
    if (s.inner || ['SOLO', 'BREAK', 'INTRO'].includes(s.role)) continue;
    const sung = Array.from({ length: s.bars }, (_, k) => c.tune[s.start + k]?.length || 0); if (!sung.some(Boolean)) continue;
    for (let k = 0; k < s.bars; ++k) {
      const b = s.start + k, row = bars[b], tune = c.tune[b] || []; if (!row?.length) continue;
      const H = strokes(row), chords = H.some(h => h.notes.length > 1);
      // while it moves: the weakest stroke of a busy half is only brushed, and the rest step back
      for (const from of [0, c.N / 2]) {
        const moves = new Set(tune.filter(x => x.s >= from && x.s < from + c.N / 2).map(x => x.s)).size, near = H.filter(h => h.s >= from && h.s < from + c.N / 2);
        if (moves * half(c) < c.N / 2 * 0.7) continue;
        const w = chords && c.seat !== 'bass' && near.length > 2 ? weakest(c, near) : null; w?.notes.forEach(x => { x.v = Math.max(1, x.v - 8); });
        near.forEach(h => h.notes.forEach(x => { x.v = Math.max(1, x.v - 5); }));
      }
      // where it rests: the end of what it said, in the player's own chord and register, at the end of two bars and no oftener
      if (how !== 'answers' || !c.reply || !loose(c, b) || k % 2 === 0 || !chords || c.BT < 3) continue;
      const end = Math.max(0, ...tune.map(x => x.s + x.l), ...(c.tune[b - 1] || []).map(x => x.s + x.l - c.N)),   // (a held note is not a rest, nor one held over the bar)
        start = Math.max(Math.ceil(end / c.BT) * c.BT, c.N / 2); if (c.N - start < c.BT) continue;
      const said = (tune.length ? tune : c.tune[b - 1] || []).slice().sort((x, y) => x.s - y.s).slice(-3); if (said.length < 2) continue;
      const mine = bars[b], like = mine?.[0]; if (!mine || !like) continue;
      const top = Math.max(...mine.map(x => x.n)), lift = Math.round((top - mean(said.map(x => x.n))) / 12) * 12, v = mean(mine.map(x => x.v)) + 8;
      const at = said.map((x, i) => { const prev = said[i - 1]; return i && prev ? Math.max(half(c), Math.min(x.s - prev.s, c.BT)) : 0; });
      let t = start;
      /** @type {Array<[number, number]>} */
      const replyNotes = [];
      said.forEach((x, i) => { t += at[i] ?? 0; if (t < c.N) replyNotes.push([t, chordal(c, clamp(x.n + lift, c.range[0], c.range[1]), b, t)]); });
      if (replyNotes.length < 2) continue;
      const r0 = replyNotes[0];
      if (r0 && replyNotes.every(r => r[1] === r0[1])) r0[1] = chordal(c, r0[1] + (k % 4 === 1 ? 3 : -3), b, r0[0], true);
      const keptRow = mine.filter(x => x.s < start); cut(keptRow, start);
      replyNotes.forEach(([st, n], i) => strike(keptRow, like, st, Math.max(1, (replyNotes[i + 1]?.[0] ?? c.N) - st), i === replyNotes.length - 1 && chords ? [n, chordal(c, n - 4, b, st, true)].filter((q, j, l) => l.indexOf(q) === j) : [n], v - 3 * i));
      bars[b] = sorted(tidy(keptRow));
    }
  }
  return restore(bars, level);
}

// ---- 2. how loud
/** how much an accent is worth at a step: -1 to 1
 * @param {S88PlayedContext} c @param {number} s @param {string} where @returns {number}
 */
function weight(c, s, where) {
  if (where === 'even') return 0;
  const beat = c.starts.indexOf(s), four = c.starts.length === 4, on = beat >= 0, at = on ? null : place(c, s), eighth = on || (!!at && Number.isInteger(at.in)), last = !on && !!at && at.in === at.of - 1;   // (the last eighth of a beat, of two or of three)
  if (where === 'backbeat' && four) return on ? (beat % 2 ? 1 : beat ? -0.1 : 0.3) : eighth ? -0.5 : -0.9;
  if (where === 'offbeat') return on ? (beat ? -0.5 : 0) : last ? 0.8 : -0.4;
  if (where === 'swing' && four) return on ? (beat % 2 ? 0.7 : -0.2) : last ? 0.5 : -0.5;
  return s === 0 ? 1 : on ? (beat * 2 === c.starts.length ? 0.4 : -0.2) : eighth ? -0.6 : -1;
}
// (four bars grow into the next four, and those rise and come home)
/** the bars with their loudness given by the beat, the phrase and the line. c.line: one note at a time, a tune or beside it
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {string} how @param {string} where @returns {GenEventNote[][]}
 */
function shaped(bars, c, how, where) {
  const by = (WIDE[how] || 0) * (FRETTED.test(c.sound) || HARPS.test(c.sound) ? 0.6 : SUNG.test(c.sound || '') ? 0 : 1); if (!by) return bars;   // (a plucked string falls away fast: a soft note among loud ones is soon lost. A singer's voice changes with the velocity and hardly his level, and he takes breath and joins vowels on his own: he is left as he is written)
  for (const s of c.secs) {
    const four = Math.min(4, s.bars);
    /** @param {number} v @param {number} w @returns {number} */
    const low = (v, w) => { const least = Math.min(58, w), most = Math.max(106, w); return v < least ? least - (least - v) * 0.45 : v > most ? most + (v - most) * 0.5 : v; };   // (only his own change is held back: what is written soft or loud stays so)
    const was = mean(bars.slice(s.start, s.start + s.bars).flatMap(l => (l || []).map(x => x.v)));
    /** @type {Map<GenEventNote, number>} */
    const wrote = new Map(bars.slice(s.start, s.start + s.bars).flatMap(l => (l || []).map(x => /** @type {[GenEventNote, number]} */ ([x, x.v]))));
    for (let k = 0; k < s.bars; ++k) for (const x of bars[s.start + k] || []) {
      const t = (k % four + x.s / c.N) / four, hill = Math.sin(Math.PI * Math.min(1, k % 8 < 4 ? t / 1.7 : t / 1.15) ** 1.2) * 2 - 1, second = k % 8 >= 4 ? 2 : -2, on = s.bars > 8 ? 4 * (k / s.bars) - 2 : 0;
      x.v += by * ((s.inner ? 0 : (c.drums ? 5 : c.line ? 3 : 5) * weight(c, x.s, where)) + (c.drums ? 5 : c.line ? 8 : 5) * hill + second + on);
    }
    if (c.line && !s.inner) spoken(bars, c, s, by);
    // (the player is as loud as he was: what has changed is which notes)
    const l = bars.slice(s.start, s.start + s.bars).flatMap(q => q || []), off = was - mean(l.map(x => x.v));
    l.forEach(x => { const w = wrote.get(x) ?? x.v; x.v += off; if (w < 64 && x.v < w) x.v = w - (w - x.v) * 0.35; if (!c.drums) x.v = Math.min(x.v, w + (w < 70 ? 8 : 12));   // (what is written soft is soft enough, and stays soft: a phrase grows out of what is under it, not over the top)
      x.v = clamp(Math.round(low(x.v, w)), Math.min(20, w), 127); });
  }
  return bars;
}
/** a line as it is spoken: phrases that rise with the tune and end softer, notes said again leaning on the next. And, where its
 * lengths are not kept as they are written, breath and ties
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {GenSection} s @param {number} by
 */
function spoken(bars, c, s, by) {
  /** @type {Array<{ x: GenEventNote; t: number; more: GenEventNote[] }>} */
  const all = [];
  for (let k = 0; k < s.bars; ++k) for (const x of sorted((bars[s.start + k] || []).slice())) if (all.at(-1)?.t !== k * c.N + x.s) all.push({ x, t: k * c.N + x.s, more: (bars[s.start + k] || []).filter(y => y !== x && y.s === x.s) });
  if (all.length < 3) return;
  /** @param {{ t: number }} e @returns {boolean} */
  const free = e => !c.exact && loose(c, s.start + Math.floor(e.t / c.N));
  const secs = c.ms / 1000, longest = Math.max(c.N, Math.min(2 * c.N, Math.round(4.5 / secs)));
  /** @type {Array<Array<{ x: GenEventNote; t: number; more: GenEventNote[] }>>} */
  const phrases = [[]];
  // where it ends: a rest, or for a wind the best place within a breath, the end of a bar or its longest note
  let from = 0;
  all.forEach((e, i) => {
    phrases.at(-1)?.push(e); const next = all[i + 1]; if (!next) return;
    const fromEntry = all[from]; if (!fromEntry) return;
    const gap = next.t - e.t - e.x.l, run = next.t - fromEntry.t, natural = gap >= half(c) || (run >= c.N && next.t % c.N === 0 && e.x.l >= c.BT);
    const forced = !!c.blown && run >= longest * 0.7 && (e.x.l >= half(c) && (next.t % c.N === 0 || next.t % c.BT === 0) || run >= longest * 1.4);
    if (natural || forced) { if (c.blown && free(e) && gap < 1 && e.x.l > 1) { const l = Math.max(1, e.x.l - Math.max(1, Math.round(0.16 / secs))); [e.x, ...e.more].forEach(x => { x.l = l; }); } phrases.push([]); from = i + 1; }
  });
  for (const p of phrases) {
    if (p.length < 2) continue;
    const ns = p.map(e => e.x.n), low = Math.min(...ns), wide = Math.max(1, Math.max(...ns) - low);
    let againCount = 0;   // (how many times this note has been said)
    p.forEach((e, i) => {
      const was = p[i - 1], next = p[i + 1], same = !!was && was.x.n === e.x.n, notesAt = [e.x, ...e.more]; let v = 9 * ((e.x.n - low) / wide - 0.45);
      againCount = same ? againCount + 1 : 0; if (same) { const q = againCount; v += next?.x.n === e.x.n ? -9 + 2 * Math.min(4, q) : -2; }   // (a note said again: back, and on towards the one that moves)
      if (!next) v -= 13; else if (i === 0 && e.x.l <= half(c) && e.x.s % c.BT) v -= 6;   // (the last falls, an upbeat is light)
      if (e.x.l >= c.BT && next) v += 4;
      notesAt.forEach(x => { x.v += by * v; });
      // the tongue and the bow: a step is tied to the one before it, a leap and a note said again are struck
      if (c.slurs && free(e) && next && next.t - e.t - e.x.l <= 0 && next.t - e.t >= 1 && !e.more.length && !next.more.length) {
        const diff = Math.abs(next.x.n - e.x.n), pair = e.x.s % c.BT === 0 && e.x.l < c.BT || e.x.l >= c.BT && i % 4 === 1;   // (two and two: the one on the beat, and the one after it)
        if (diff && diff <= 4 && pair) e.x.l = next.t - e.t + 1; else if (c.blown && e.x.l > 2 && diff > 4) e.x.l -= 1;
      }
    });
  }
}

// ---- 3. across the strings
/** more of the chord, as a hand holds it: a note to a string, the written top on top, the root underneath
 * @param {Stroke} h @param {S88PlayedContext} c @param {number} b @param {readonly number[]} neck @param {number} most @returns {number[] | null}
 */
function held(h, c, b, neck, most) {
  const pc = c.chord(b, h.s), topNote = h.notes.at(-1); if (pc.length < 3 || !topNote) return null;
  const T = topNote.n, rootPc = c.root(b, h.s);
  /** @type {{ cost: number; l: number[] } | null} */
  let best = null;
  for (let p = 0; p <= 9; ++p) {
    const fingers = neck.map(openStr => { const can = []; for (let f = p ? p : 0; f <= p + 4 && f < 15; ++f) can.push(openStr + f); if (p < 4) can.unshift(openStr); return can.find(n => pc.includes(mod(n, 12)) && n >= c.range[0] && n <= c.range[1]); });
    let l = fingers.filter(/** @returns {n is number} */ n => n != null).sort((x, y) => x - y).filter((n, i, q) => q.indexOf(n) === i && n <= T); if (l.length < 3) continue;
    l = l.slice(-most); while (neck.length > 5 && l.length > 3 && mod(l[0] ?? 0, 12) !== rootPc) l.shift();   // (a small instrument plays inversions)
    const lastN = l.at(-1) ?? T, firstN = l[0] ?? 0;
    const cost = Math.abs(lastN - T) * 1.2 + pc.filter(q => !l.some(n => mod(n, 12) === q)).length * 4 + (mod(firstN, 12) === rootPc ? 0 : 2) + (most - l.length) * 0.8 + p * 0.1;
    if (!best || cost < best.cost) best = { cost, l };
  }
  return best && best.cost < 12 ? best.l : null;
}
/** whole chords for a hand that strums, before the strings are left to ring
 * @type {S88PlayedApi['voiced']}
 */
function voiced(bars, c) {
  if (c.kept && c.kept !== 'strokes') return bars;   // (what is kept has the strings it has)
  const inner = new Set(c.secs.filter(s => s.inner).flatMap(s => Array.from({ length: s.bars }, (_, k) => s.start + k)));
  const neck = !c.driven ? NECKS.find(([is]) => is.test(c.sound)) : undefined; if (!neck || c.chord(0, 0).length < 3) return bars;
  /** @type {Map<string, number[] | null>} */
  const known = new Map();
  bars.forEach((row, b) => {
    if (!row?.length || inner.has(b)) return;
    for (const h of strokes(row)) {
      if (h.notes.length < 3) continue;
      const key = h.notes.map(x => x.n) + '/' + c.chord(b, h.s) + '/' + c.root(b, h.s);
      if (!known.has(key)) known.set(key, held(h, c, b, neck[1], neck[2]));
      const l = known.get(key), like = h.notes.at(-1);
      if (!l || !like || l.length < h.notes.length) continue;
      const v = like.v - Math.round(14 * Math.log10(l.length / h.notes.length) * 1.6);
      bars[b] = (bars[b] || []).filter(x => x.s !== h.s).concat(l.map(n => copy(like, { n, v: Math.max(1, v) })));
    }
    const barOut = bars[b];
    if (barOut) sorted(barOut);
  });
  return bars;
}
const LAND = 0.12;
/** each note ends before its string is struck again, by whatever hand, and before its key is
 * @param {GenEventNote[][]} bars @param {S88PlayedContext} c @param {string} how @returns {GenEventNote[][]}
 */
function stopping(bars, c, how) {
  const neck = how === 'strummed' ? [...(NECKS.find(([is]) => is.test(c.sound))?.[1] || Ensemble.strung(c.sound)?.[0] || [])] : [];
  /** @type {Map<string, Array<{ x: GenEventNote; at: number; t: number }>>} */
  const on = new Map();
  for (const mine of [bars, ...(c.others || [])]) mine.forEach((row, b) => {
    /** @type {Map<number, GenEventNote[]>} */
    const by = new Map();
    for (const x of row || []) { const s = c.struck?.get(x) ?? x.s; let bucket = by.get(s); if (!bucket) { bucket = []; by.set(s, bucket); } bucket.push(x); }   // (a long strum's last strings are written in the next step: they are of the stroke before)
    for (const [s, notes] of by) {
      const h = { s, notes: notes.sort((p, q) => p.n - q.n) };
      const at = neck.length ? Ensemble.fingered([neck, 24], h.notes.map(x => x.n), c.hand || 0) : [];
      h.notes.forEach((x, i) => {
        const e = { x, at: b * c.N + h.s, t: b * c.N + x.s + (x.o || 0) / 100 };
        const strAt = at[i];
        for (const id of ['key ' + x.n, ...(strAt == null ? [] : ['string ' + strAt])]) { let bucket = on.get(id); if (!bucket) { bucket = []; on.set(id, bucket); } bucket.push(e); }
      });
    }
  });
  for (const l of on.values()) {
    l.sort((a, b) => a.t - b.t);
    l.forEach((e, i) => {
      const next = l.slice(i + 1, i + 9).find(q => q.at > e.at && q.t > e.t); if (!next) return;   // (what is struck together is on strings of its own)
      const most = next.t - e.t - (next.x.n === e.x.n ? 0 : LAND); if (e.x.l > most) e.x.l = Math.max(0.1, Math.floor(most * 100) / 100);
    });
  }
  return bars;
}
/** the notes of each chord in the order and the strength a hand strikes them.
 * @type {S88PlayedApi['strummed']}
 */
function strummedBars(bars, c, how) {
  if (how === 'block' || SUNG.test(c.sound || '')) return bars; const level = levelOf(bars), isKept = !!c.kept && c.kept !== 'strokes';
  const struck = new Map();
  c.struck = struck; let next = c.N;   // (the step of the stroke after this one: a string never waits past it)
  /** @param {GenEventNote} x @param {number} ms @param {number} base */
  const late = (x, ms, base) => { let o = Math.round(base + ms / c.ms * 100); if (o > 48 && !isKept) { const on = Math.round(o / 100) || 1; if (x.s + on < next && x.l > on) { struck.set(x, x.s); x.s += on; x.l -= on; o -= 100 * on; } } x.o = clamp(o, -48, 48); };
  bars.forEach((row, b) => {
    if (!row?.length) return; const H = strokes(row), quick = half(c) === 2 && H.some(h => h.s % 2);
    /** @type {Set<GenEventNote>} */
    const gone = new Set();
    H.forEach((h, i) => {
      const n = h.notes.length, h0 = h.notes[0]; if (n < 2 || !h0) return;
      next = H[i + 1]?.s ?? c.N; const v = mean(h.notes.map(x => x.v)), hard = clamp((v - 50) / 60, 0, 1), base = Math.min(...h.notes.map(x => x.o || 0)), short = h0.l <= 1, r = dice(c.seed + ' hand ' + c.seat + ' ' + b % 8 + ' ' + h.s);
      if (how === 'strummed') {   // (a beat is a down stroke, in any metre)
        const { in: at, of } = place(c, h.s), up = !at ? false : !Number.isInteger(at) || !quick && (of === 3 ? at === 2 : at % 2 === 1), each = (15 - 7 * hard) * (up ? 0.75 : 1) * (short ? 0.7 : 1) * (1 + (c.dial || 0) / 60) * (0.88 + 0.24 * r()) * (n > 4 ? 0.85 : 1), l = up ? h.notes.slice().reverse() : h.notes;
        l.forEach((x, k) => { if (up && k >= 3 && n > 3 && !isKept) { gone.add(x); return; } late(x, k * each, base); x.v = clamp(Math.round(x.v + (up ? -4 - 2 * k : 5 - 7 * k / (n - 1))), 1, 126); });
      } else if (how === 'rolled') {
        const each = (h0.l >= c.BT ? 34 : short ? 9 : 18) * (1.15 - 0.4 * hard) * (0.9 + 0.2 * r()) * (1 + (c.dial || 0) / 100);
        h.notes.forEach((x, k) => { late(x, k * each, base); x.v = clamp(Math.round(x.v - 6 + 8 * k / (n - 1)), 1, 126); });
      } else if (how === 'hands') {
        h.notes.forEach((x, k) => { if (!c.dial) late(x, (n - 1 - k) * 3 + r() * 5, base); x.v = clamp(x.v + (k === n - 1 ? 4 : k ? -8 : -3), 1, 126); });
      } else if (how === 'section') h.notes.forEach((x, k) => { late(x, r() * 9, base); x.v = clamp(Math.round(x.v + (k === n - 1 ? 3 : -5) + 6 * (r() - 0.5)), 1, 126); });
    });
    if (gone.size) bars[b] = row.filter(x => !gone.has(x));
    const barOut = bars[b];
    if (barOut) sorted(barOut);
  });
  return stopping(restore(bars, level), c, how);
}

/** what a player does with what is written, all but the strings: the repeats, the room, the loudness.
 * @type {S88PlayedApi['play']}
 */
function play(bars, c, H) {
  c.fine ||= 1;   // (the smallest step it is played in: 2 where the eighths swing, which has no sixteenths)
  const tone = c.sound || '', how = c.kept ? 0 : HOW[H.repeats] || 0;
  // (what is copied note for note is copied length for length)
  Object.assign(c, { exact: !how, how: H.strums, blown: BLOWN.test(tone), slurs: !!c.line && !c.poly && (TIES.test(tone) || FRETTED.test(tone) && !/mandolin/i.test(tone) || /\b(oud|sitar)\b/i.test(tone)) });
  if (H.strums === 'section' || H.strums === 'strummed') c.reply = false;   // (a section reads its part, and a strumming hand does not stop to pick a reply)
  if (how && c.line) retold(bars, c, how);
  if (how && !c.line) { again(bars, c, H.strums === 'section' ? 1 : how); room(bars, c, H.room); }
  shaped(bars, c, H.dynamics, H.accents);
  return c.drums || c.exact ? bars : oneKey(bars, c.N);
}

const Played = { REPEATS, DYNAMICS, ACCENTS, STRUMS, ROOM, KINDS, hands, kept, play, voiced, strummed: strummedBars, oneKey, handOf: strummed, due };
root.S88Played = Played;
if (typeof module !== 'undefined' && module.exports) module.exports = Played;
})(typeof window !== 'undefined' ? window : globalThis);
