// TWO VOICES ON ONE STAVE (ui/os/doc/musicxml.js voices, ui/os/doc/score-engrave.js): the upper has its stems up and the lower its
// stems down, notes struck together are shared out between them, heads a second apart stand side by side, a beam keeps clear of
// the other voice's heads and a rest of everybody's. Known bars first, then the ink itself measured: many made bars, and songs
// from ui/songs.   node tests/notation-voices.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
for (const f of ['note-score', 'score-marks', 'musicxml', 'score-engrave', 'score-window']) require('../ui/os/doc/' + f + '.js');
const Song = Reflect.get(globalThis, 'S88Score'), Eng = Reflect.get(globalThis, 'S88ScoreEngrave'), Win = Reflect.get(globalThis, 'S88ScoreWindow');
const ok = (/** @type {string} */ t) => console.log('ok   ' + t);

// ======================================================================= the ink of a drawing
const source = readFileSync(new URL('../ui/os/doc/score-engrave.js', import.meta.url), 'utf8');
/** @type {Record<string, { b: number[] }>} */
const GLYPHS = JSON.parse(/const SMUFL = (\{.*\});/.exec(source)?.[1] ?? '').g;
/** @typedef {{ x0: number, x1: number, y0: number, y1: number }} Box */
/** @typedef {Box & { bar: number, staff: number, voice: number, beat: number, name: string, pitch: number }} Mark */
/** @typedef {{ bar: number, staff: number, voice: number, pts: number[][] }} Beam */
const attr = (/** @type {string} */ s, /** @type {string} */ k) => +(new RegExp('\\b' + k + '="([^"]*)"').exec(s)?.[1] ?? NaN);
/** every notehead, stem, beam, rest and accidental that an SVG has @param {string} svg */
function ink(svg) {
  /** @type {{ heads: Mark[], rests: Mark[], signs: Mark[], stems: Mark[], beams: Beam[] }} */
  const out = { heads: [], rests: [], signs: [], stems: [], beams: [] };
  const of = (/** @type {string} */ s, /** @type {number} */ up) => ({ bar: attr(s, 'data-bar'), staff: attr(s, 'data-staff') + up, voice: attr(s, 'data-voice') });
  for (const m of svg.matchAll(/<g class="score-(note|rest)[^"]*" ([^>]*)>([\s\S]*?)<\/g>/g)) {
    const [, kind, tag = '', body = ''] = m, who = of(tag, kind === 'rest' ? 1 : 0);
    for (const u of body.matchAll(/<use href="#[^"]*-(\w+)" transform="translate\((\S+) (\S+)\) scale\((\S+) /g)) {
      const name = u[1] || '', b = GLYPHS[name]?.b, k = +(u[4] || 0) * 250, x = +(u[2] || 0), y = +(u[3] || 0);
      if (!b || name === 'augmentationDot') continue;
      const [l = 0, d = 0, r = 0, t = 0] = b;
      const list = name.startsWith('notehead') ? out.heads : name.startsWith('rest') ? out.rests : out.signs;
      list.push({ ...who, beat: attr(tag, 'data-beat'), pitch: attr(tag, 'data-pitch'), name, x0: x + l * k, x1: x + r * k, y0: y - t * k, y1: y - d * k });
    }
  }
  for (const [s] of svg.matchAll(/<line class="score-stem"[^>]*>/g)) {
    const x = attr(s, 'x1'), w = attr(s, 'stroke-width') / 2, y = [attr(s, 'y1'), attr(s, 'y2')];
    out.stems.push({ ...of(s, 0), beat: 0, pitch: 0, name: 'stem', x0: x - w, x1: x + w, y0: Math.min(...y), y1: Math.max(...y) });
  }
  for (const [s] of svg.matchAll(/<polygon class="score-beam"[^>]*>/g)) {
    const pts = (/points="([^"]*)"/.exec(s)?.[1] || '').split(' ').map(p => p.split(',').map(Number));
    out.beams.push({ ...of(s, 0), pts });
  }
  return out;
}
const SP = 6;
/** do two boxes share ink, more than a touch? */
const meet = (/** @type {Box} */ a, /** @type {Box} */ b, dx = SP * 0.15, dy = SP * 0.08) =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > dx && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > dy;
/** the part of a beam over a box, or null @returns {Box | null} */
function beamOver(/** @type {Beam} */ m, /** @type {Box} */ b) {
  const [p = [], q = [], r = [], s = []] = m.pts, [ax = 0, ay = 0] = p, [bx = 0, by = 0] = q, cy = r[1] || 0, dy = s[1] || 0;
  const x0 = Math.max(ax, b.x0), x1 = Math.min(bx, b.x1); if (x1 <= x0) return null;
  const at = (/** @type {number} */ x, /** @type {number} */ l, /** @type {number} */ z) => l + (z - l) * (x - ax) / Math.max(1e-6, bx - ax);
  const ys = [at(x0, ay, by), at(x1, ay, by), at(x0, dy, cy), at(x1, dy, cy)];
  return { x0, x1, y0: Math.min(...ys), y1: Math.max(...ys) };
}
/** what stands on what: how many of each, and the first few by name @param {string} svg */
function clashes(svg) {
  const { heads, rests, signs, stems, beams } = ink(svg), n = { beam: 0, stem: 0, rest: 0, head: 0, sign: 0 };
  /** @type {string[]} */
  const said = [];
  const say = (/** @type {keyof typeof n} */ k, /** @type {{ bar: number, voice: number }} */ a, /** @type {Mark} */ b) => { ++n[k]; if (said.length < 6) said.push(`${k} of voice ${a.voice} on ${b.name} ${b.pitch} of voice ${b.voice}, bar ${b.bar + 1} beat ${b.beat}`); };
  /** @type {Map<string, Mark[]>} */
  const by = new Map();
  const key = (/** @type {{ bar: number, staff: number }} */ x) => x.bar + '/' + x.staff;
  for (const h of heads) { const l = by.get(key(h)); if (l) l.push(h); else by.set(key(h), [h]); }
  const near = (/** @type {{ bar: number, staff: number }} */ x) => by.get(key(x)) || [];
  const same = (/** @type {Box} */ a, /** @type {Box} */ b) => Math.abs(a.x0 - b.x0) < 0.05 && Math.abs(a.y0 - b.y0) < 0.05;
  for (const m of beams) for (const h of near(m)) if (h.voice !== m.voice) { const o = beamOver(m, h); if (o && meet(o, h)) say('beam', m, h); }
  // (one head may belong to both voices, a stem on each side of it)
  for (const s of stems) for (const h of near(s)) if (h.voice !== s.voice && meet(s, h, SP * 0.06) && !near(s).some(q => q.voice === s.voice && same(q, h))) say('stem', s, h);
  for (const r of rests) for (const h of near(r)) if (meet(r, h, SP * 0.05, SP * 0.05)) say('rest', r, h);
  for (const l of by.values()) l.forEach((h, i) => { for (const q of l.slice(i + 1)) if (!(q.voice !== h.voice && same(h, q) && h.name === q.name) && meet(h, q)) say('head', h, q); });
  for (const s of signs) for (const h of near(s)) if (meet(s, h)) say('sign', s, h);
  return { n, said, all: n.beam + n.stem + n.rest + n.head + n.sign, heads: heads.length, rests: rests.length };
}

// ======================================================================= known bars
/** @typedef {{ t: number, d: number, n: number, vc?: number }} Note */
/** @typedef {{ num: number, den: number, fifths: number }} Bar */
/** @typedef {{ name: string, drums?: boolean, notes: Note[] }} Part */
/** @typedef {{ bars: { beatOffset: number, lenBeats: number, num?: number, den?: number, fifths?: number, minor?: boolean }[], parts: Part[] }} Doc */
const bar4 = { num: 4, den: 4, fifths: 0 };
/** @param {Note[]} notes @param {Bar[]} [bars] */
const draw = (notes, bars = [bar4]) => {
  const doc = { name: 'Two voices', bars, parts: [{ id: 'P1', name: 'Piano', staves: 1, notes }] };
  /** @type {{ svg: string }} */
  const { svg } = Eng.engrave(doc, { space: SP, wrapWidth: 900, showInitialSigInBody: false });
  return svg;
};
const n = (/** @type {number} */ t, /** @type {number} */ d, /** @type {number} */ key, more = {}) => ({ t, d, n: key, ...more });
/** which way the stem of a note goes, -1 up @param {ReturnType<typeof ink>} g @param {number} beat @param {number} pitch @param {number} bar */
const way = (g, beat, pitch, bar) => {
  const h = g.heads.find(q => q.pitch === pitch && q.bar === bar && Math.abs(q.beat - bar * 4 - beat) < 0.01); assert.ok(h, 'a head for ' + pitch);
  const s = g.stems.filter(q => q.bar === h.bar && q.voice === h.voice && q.x0 > h.x0 - 1 && q.x1 < h.x1 + 1 && q.y0 < h.y1 && q.y1 > h.y0); assert.equal(s.length, 1, 'one stem for ' + pitch);
  const [stem] = s; assert.ok(stem);
  return stem.y1 - h.y1 > h.y0 - stem.y0 ? 1 : -1;
};

// The bar that was sent in: D6 over B4, then C6 B5 over C5, then A5 over F4, after a bar whose second line is a low one.
{
  const at = (/** @type {number} */ b) => [n(b, 1, 86), n(b, 1, 71), n(b + 1, 0.5, 84), n(b + 1.5, 0.5, 83), n(b + 1, 1, 72), n(b + 2, 2, 81), n(b + 2, 2, 65)];
  const low = [n(0, 4, 74), n(1, 1, 60), n(2, 1, 60), n(3, 1, 60)];
  /** @type {[string, Note[], Bar[], number][]} */
  const both = [['alone', at(0), [bar4], 0], ['after another', [...low, ...at(4)], [bar4, bar4], 1]];
  /** @type {[number, number, number][]} */
  const pairs = [[0, 86, 71], [1, 84, 72], [2, 81, 65]];
  for (const [what, notes, bars, b] of both) {
    const svg = draw(notes, bars), g = ink(svg);
    assert.deepEqual(clashes(svg).said, [], what);
    for (const [beat, up, down] of pairs) {
      assert.equal(way(g, beat, up, b), -1, `${what}: ${up} has its stem up`);
      assert.equal(way(g, beat, down, b), 1, `${what}: ${down} has its stem down`);
    }
    assert.equal(g.rests.filter(r => r.bar === b).length, 0, what + ': nobody rests in it');
  }
  ok('the bar that was sent in: two voices, each with its own stems, and no rests');
}

// One voice in the bar: the middle line decides. Another in the next bar changes nothing here, and a rest stays in the middle.
{
  const g = ink(draw([n(0, 1, 65), n(1, 1, 79), n(3, 1, 65), n(4, 4, 76), n(4, 1, 60), n(5, 1, 62), n(6, 2, 64)], [bar4, bar4]));
  assert.deepEqual([way(g, 0, 65, 0), way(g, 1, 79, 0)], [-1, 1]);
  const [r] = g.rests; assert.ok(r && g.rests.length === 1);
  const alone = ink(draw([n(0, 1, 65), n(1, 1, 79), n(3, 1, 65)])).rests[0]; assert.ok(alone); assert.equal(Math.round(r.y0 - r.y1), Math.round(alone.y0 - alone.y1));
  const near = g.heads.find(h => h.pitch === 79), was = ink(draw([n(0, 1, 65), n(1, 1, 79), n(3, 1, 65)])).heads.find(h => h.pitch === 79); assert.ok(near && was);
  assert.ok(Math.abs((r.y0 - near.y0) - (alone.y0 - was.y0)) < 0.05, 'the rest stands where it does in a bar alone');
  ok('a bar with one voice in it is written as if there were no other');
}
// Voices that meet: a second side by side, the upper on the left; one key with one head; crossed, the lower one on the left.
{
  const vc = { vc: 2 }, svg = draw([n(0, 1, 72), n(0, 1, 71, vc), n(1, 1, 67), n(1, 1, 67, vc), n(2, 1, 64), n(2, 1, 71, vc), n(3, 1, 67, { vc: 1 }), n(3, 0.5, 67, vc), n(3.5, 0.5, 65, vc)]), g = ink(svg);
  assert.deepEqual(clashes(svg).said, []);
  const x = (/** @type {number} */ beat, /** @type {number} */ voice) => g.heads.find(h => h.beat === beat && h.voice === voice)?.x0 ?? NaN;
  assert.ok(x(0, 2) > x(0, 1) + SP, 'a second: the lower voice stands right');
  assert.equal(x(1, 2), x(1, 1), 'a unison has one head');
  assert.ok(x(2, 2) < x(2, 1) - SP * 0.9, 'crossed: the lower voice stands left');
  assert.equal(x(3, 2), x(3, 1), 'a quarter and an eighth share a head');
  assert.deepEqual([way(g, 2, 64, 0), way(g, 2, 71, 0)], [-1, 1], 'stems go by the voice');
  ok('a second, a unison and a crossing');
}
// Rests: together once, in the middle; one alone on its own side, no further than it has to.
{
  const vc = { vc: 2 }, g = ink(draw([n(1, 1, 76), n(3, 1, 74), n(1, 3, 60, vc)]));
  assert.deepEqual(g.rests.map(r => [r.beat, r.voice]), [[0, 1], [2, 1]]);
  const [both, one] = g.rests; assert.ok(both && one);
  assert.equal(Math.round((both.y0 - one.y0) / SP), 1, 'one space up for the upper voice');
  ok('rests');
}

// ======================================================================= made bars
/** numbers that are the same each time */
const dice = (/** @type {number} */ seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** @param {number} seed @param {boolean} told are the voices numbered? @param {number} apart how many scale steps lie between them */
function made(seed, told, apart) {
  const r = dice(seed), pick = (/** @type {number[]} */ l) => l[Math.floor(r() * l.length)] ?? 1, meter = pick([44, 44, 34, 68, 24]), num = Math.floor(meter / 10), den = meter % 10, len = num * 4 / den, count = 3;
  /** @type {Note[]} */
  const notes = [];
  for (let b = 0; b < count; ++b) for (const v of [0, 1]) {
    let at = 0, step = (v ? 0 : apart) + Math.floor(r() * 3);
    if (r() < 0.12) continue; // (a bar that a voice has nothing in)
    while (at < len - 1e-6) {
      const d = Math.min(len - at, pick(den === 8 ? [1.5, 0.5, 1, 0.5] : [0.25, 0.5, 0.5, 1, 1, 2, 1.5, 0.75]));
      step = Math.max(-6, Math.min(16, step + Math.floor(r() * 5) - 2));
      if (r() > 0.14) for (const more of r() < 0.25 ? [0, v ? -2 : 2] : [0]) {
        const q = step + more, key = 60 + 12 * Math.floor(q / 7) + (SCALE[((q % 7) + 7) % 7] ?? 0) + (r() < 0.12 ? 1 : 0);
        notes.push(n(b * len + at, d, key, told ? { vc: v + 1 } : {}));
      }
      at += d;
    }
  }
  return { notes, bars: Array.from({ length: count }, () => ({ num, den, fifths: 0 })) };
}
const total = () => ({ beam: 0, stem: 0, rest: 0, head: 0, sign: 0 });
/** @type {(keyof ReturnType<typeof total>)[]} */
const KINDS = ['beam', 'stem', 'rest', 'head', 'sign'];
const add = (/** @type {ReturnType<typeof total>} */ a, /** @type {ReturnType<typeof total>} */ b) => { for (const k of KINDS) a[k] += b[k]; };
/** @type {string[]} */
const report = [];
/** @type {string[]} */
const first = [];
let bad = 0;
for (const told of [true, false]) for (const apart of [9, 5, 1]) {
  const sum = total(); let heads = 0, rests = 0;
  for (let i = 0; i < 400; ++i) {
    const x = made(i * 7 + apart, told, apart), c = clashes(draw(x.notes, x.bars)); add(sum, c.n); heads += c.heads; rests += c.rests; bad += c.all;
    if (c.all && first.length < 12) first.push(`seed ${i * 7 + apart} ${told ? 'numbered' : 'found'} ${apart}: ${c.said.join('; ')}`);
  }
  assert.ok(heads > 1e4 && rests > 1e3, 'there is something to look at');
  report.push(`1200 made bars, voices ${told ? 'numbered' : 'found'}, ${apart} steps apart, ${heads} heads and ${rests} rests: ${JSON.stringify(sum)}`);
}

// ======================================================================= songs
const SONGS = ['band-bossa', 'band-jazz', 'choir', 'fugue', 'hymn', 'canon-at-the-well', 'first-light', 'glass-house', 'low-water', 'river', 'six-in-a-room', 'to-be-shown', 'karaoke-mall', 'light-wheel'];
for (const way of ['page', 'room']) {
  const sum = total(); let heads = 0, rests = 0;
  for (const id of SONGS) {
    const song = JSON.parse(readFileSync(new URL('../ui/songs/' + id + '.json', import.meta.url), 'utf8'));
    /** @type {Doc} */
    const doc = Song.fromSong(song, { preserveRepeats: true, includeMuted: true });
    for (const part of doc.parts) {
      // (a page of the part as it is printed, and the staves of the Notation room, where a keyboard has two hands)
      const l = part.notes.map(q => ({ ...q, s: q.t * 4, l: q.d * 4 })).sort((a, b) => a.s - b.s || a.n - b.n);
      /** @type {boolean[] | null} */
      const hands = way === 'room' && !part.drums ? Win.halves(l) : null;
      const staves = hands ? [{ clef: 'treble', notes: l.filter((_, i) => !hands[i]) }, { clef: 'bass', notes: l.filter((_, i) => hands[i]) }] : [{ clef: part.drums ? 'percussion' : 'treble', drums: part.drums, notes: l }];
      const lines = doc.bars.flatMap((b, i) => {
        if (i % 4) return [];
        const some = doc.bars.slice(i, i + 4), steps = some.reduce((a, q) => a + q.lenBeats * 4, 0);
        return [{ start: b.beatOffset * 4, steps, barSteps: b.lenBeats * 4, num: b.num || 4, den: b.den || 4, fifths: b.fifths || 0, minor: !!b.minor, barMeta: some, space: SP }];
      });
      /** @type {({ svg: string } | null)[]} */
      const sums = way === 'page' ? [Eng.engrave({ ...doc, parts: [part] }, { space: SP, wrapWidth: 900 })] : lines.map(o => Eng.engrave(staves, o));
      for (const g of sums) if (g) {
        const c = clashes(g.svg); add(sum, c.n); heads += c.heads; rests += c.rests; bad += c.all;
        if (c.all && first.length < 24) first.push(`${id} ${part.name} ${way}: ${c.said.slice(0, 2).join('; ')}`);
      }
    }
  }
  assert.ok(heads > 1e4 && rests > 1e3, 'there is something to look at');
  report.push(`${SONGS.length} songs, as the ${way} has them, ${heads} heads and ${rests} rests: ${JSON.stringify(sum)}`);
}
console.log(report.join('\n'));
assert.equal(bad, 0, bad + ' on top of another:\n' + first.join('\n'));
ok('no beam, stem, rest, sign or head stands on a head');
