// Players keep inside their instruments: no seat whose sound has a range (B.RANGES) plays outside it, in any genre. And a
// kit whose pads are not a drum set's (a tabla, a gamelan) sounds only the strokes its genre writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('../ui/stellate.js'), { genres } = require('../ui/genres.json');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });

// the four's seats that go outside on purpose. A lead or a choir among the four sings in its style's register (B.castRange)
const MEANT = {
  'NU METAL chords': 'a guitar tuned down', 'STONER ROCK chords': 'a guitar tuned down',
  'NEWS THEME bass': 'a lead synth played low', 'SYNTHPOP bass': 'a lead synth played low',
  'ELECTROPOP bass': 'a lead synth played low', 'EPICHYBRID bass': 'a lead synth played low',
  'SON JAROCHO bass': 'a leona, which is a low guitar', 'MUGHAM bass': 'an oud for a lower drone',
  'JIAHU lead': 'a bone flute, smaller than a shakuhachi', 'BACHATA chords': 'a requinto, above a guitar',
  'YAYUE chords': 'a guqin and a se: a koto played low',
};
const LANES = 'KSCHOTRB', SEATS = ['drums', 'bass', 'chords', 'lead'], met = new Set();
let read = 0, struck = 0;

/** the pads a genre writes for its own kit: the groove, what follows it, what is always there, what a section has */
function strokes(g) {
  const l = new Set();
  const sections = (g.sections || []).map(s => s.own?.groove), beats = (g.beats || []).map(b => b.drums || b);
  for (const o of [g.drums, g.always, ...(g.then || []), ...beats, ...sections])
    for (const k in o || {}) if (k.length === 1 && LANES.includes(k)) l.add(LANES.indexOf(k));
  const { stomp, claps, cross } = g.dials || {};   // (a dial that is asked for a foot, hands or a bell)
  for (const [v, k] of [[stomp, 0], [claps, 2], [cross, 7]]) if (v) l.add(k);
  return l;
}

/** where THE SINGER sings a part that is one person's, whatever the sound is called: his range or hers (docs/SINGER.md) */
const hers = (g, sound) => { const by = /^(Lead singer|Soprano|Cantor), sung$/.test(sound) && B.vocalStyleFor(B.genre(g.name), sound)?.by; return by === 'man' ? [38, 58] : by ? [55, 76] : null; };

for (const g of genres) {
  const song = B.build(null, { genre: g.name, seed: 1 });
  const four = song.band.members.map((t, m) => ({ track: t, seat: SEATS[m], main: true }));
  for (const { track, seat, main } of [...four, ...(song.band.added || [])]) {
    const t = song.tracks[track], r = t && (hers(g, t.sound) || B.RANGES[t.sound]), what = g.name + ' ' + seat;
    if (!r || t.mode === 3 || (main && /, sung$/.test(t.sound))) continue;
    // (one model stands for every size of a saron: an octave asked for is the next size)
    const m = SEATS.indexOf(seat), x = (g.extras || []).find(x => x.name.toLowerCase() === seat);
    const by = B.SIZES.has(t.sound) ? 12 * ((main ? g.octaves?.[m] : x?.octave) || 0) : 0;
    const out = B.flatten(song, track).flat().filter(n => n && (n.n < r[0] + by || n.n > r[1] + by));
    read++;
    if (MEANT[what]) { if (out.length) met.add(what); continue; }
    assert.equal(out.length, 0, `${what}: ${t.sound} has ${r.join(' to ')}, and plays ${out[0]?.n}`);
  }
  if (B.drumSet(g) || g.theory?.rhythm || song.band.members[0] < 0) continue;
  const own = strokes(g), hits = B.flatten(song, song.band.members[0]).flat().filter(Boolean), stray = hits.find(n => !own.has(n.n));
  struck++;
  assert.ok(!stray, `${g.name} strikes ${song.tracks[song.band.members[0]].kit[stray?.n]?.name}, which it does not write`);
}
assert.deepEqual(Object.keys(MEANT).filter(k => !met.has(k)), [], 'these keep inside now: take them off the list');
assert.ok(read > 1200 && struck > 40, `seats ${read}, kits ${struck}`);
console.log(`ok   ${read} seats in range, ${struck} kits with their own strokes`);
