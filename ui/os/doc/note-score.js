// NOTES FROM ANOTHER PROGRAM, and notes for one: a score is what a MIDI file (midi-file.js) and a MusicXML file (musicxml.js)
// both say, and this turns a score into a song and a song into a score. No screen and no files. Defines window.S88Score.
// A score, its times in quarter notes from the start:
//   { name, tempos: [{t, bpm}], meters: [{t, num, den}], keys: [{t, fifths, minor, mode?}], marks: [{t, text}], bars?: [{t, len, full}], end, left: [text],
//     parts: [{ id, name, program (0..127, -1 not said), drums, into? (the id of the part whose instrument it plays),
//       level?, pan?, sends?: [a, b, c] (each 0..127), moves?: {LEVEL: [[t, v 0..127]], PAN ...}, notes: [{t, d, n, v, w? (its syllable), b?, p? (bend in
//       semitones and pressure, [t, v, t, v ...] from its start), j? (how it is begun: score-marks.js), how? (4 plucked, 8 muted)}],
//       swell?: [[t, v]] the loudness printed under held notes, solo?: [t] where it is asked to come out }],
//     printed? (a page for a player to shape, not a performance: the song gets a score player), doubles?: [t] its double bars }
//     (a drum part's n is a General MIDI drum key)
//   toSong(score, {patches, kits, into?})   { song, report }: a new song, or the song `into` with the parts added
//   fromSong(song, {from, to, grown})       a score of it, from a sixteenth to a sixteenth, as the patterns are written
//   soundOf(program), programOf(track), guess(name), drumKeys(track), keyOf(fifths, minor, mode), fifthsOf(key, scale)
//
// WHAT THE SONG'S FORMAT ROUNDS (docs/STELLATE88.md 1). A section is whole bars of sixteen sixteenths, so a cut falls only where a bar line of
// the music is on such a line. A tempo starts on a sixteenth, 256 of them at most, 20 to 300 BPM. A song has one time signature and one
// key. A note has any place (its step, and a hundredth of a step or finer), and is 256 steps long at most; a lane has a value a step.
// 16 tracks, 64 patterns a track of 256 steps each, 64 scenes, 16 pads a kit.
(function (root) {
'use strict';
const X = /** @type {any} */ ({}), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100, r4 = (/** @type {number} */ x) => Math.round(x * 1e4) / 1e4, clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const many = (/** @type {number} */ n, /** @type {string} */ one, /** @type {string} */ more = one + 's') => n + ' ' + (n === 1 ? one : more);
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3], MAX = 16, COLORS = ['ORANGE', 'SKY', 'YELLOW', 'GREEN', 'PINK', 'TEAL', 'PURPLE', 'RED'];

// ======================================================================= sounds: General MIDI's 128 programs, from the single table (gm-table.js)
const Tune = root.S88TuningLine || require('../music/tuning-line.js');
const GMTable = root.S88GmTable || (typeof require === 'function' ? require('./gm-table.js') : null);
const GM = GMTable ? GMTable.entries : [];
X.GM = GM;
// what an instrument is called -> its program, the closest names first
const WORDS = /** @type {[RegExp, number][]} */ ([[/drum ?(set|kit)|percussion|^drums?$|schlagzeug|batter/i, 128], [/harpsi|cembalo|clavecin/i, 6], [/clav(i|\b)/i, 7], [/celest/i, 8], [/glocken/i, 9], [/music box/i, 10], [/vibra(ph|harp)|\bvibes/i, 11], [/marimba/i, 12], [/xylo/i, 13], [/tubular|chimes/i, 14], [/dulcimer|zither|santur/i, 15],
  [/honky/i, 3], [/fm piano|electric piano 2|\bdx/i, 5], [/tine|electric piano|\be\.? ?p(iano)?\.?( \d+)?$|rhodes|wurli|reed piano/i, 4], [/electric grand/i, 2], [/upright piano|bright/i, 1], [/piano|klavier|keys|flygel/i, 0],
  [/bandoneon|tango/i, 23], [/accordion|akkordeon/i, 21], [/harmonica|mouth organ/i, 22], [/harmonium|reed organ|melodica/i, 20], [/church organ|pipe organ|^organ$/i, 19], [/rock organ|gospel/i, 18], [/percussive organ|jazz organ/i, 17], [/organ/i, 16],
  [/bass guitar|electric bass|finger(ed)? bass|e-?bass/i, 33], [/double bass|contrabass(?!oon)|string bass|kontrabass/i, 43], [/upright|acoustic bass|walking bass/i, 32], [/pick(ed)? bass/i, 34], [/fretless/i, 35], [/slap/i, 36], [/synth bass|acid|303|squelch/i, 38], [/bass clarinet/i, 71], [/contrabassoon|bassoon|fagott/i, 70], [/bass drum/i, 128],
  [/muted guitar/i, 28], [/overdriv|crunch/i, 29], [/distort|driven|fuzz/i, 30], [/jazz guitar/i, 26], [/clean guitar|electric guitar/i, 27], [/steel guitar|acoustic guitar|twelve-string/i, 25], [/guitar|gitar|lute|ukulele/i, 24], [/mandolin/i, 25], [/banjo/i, 105], [/shamisen/i, 106], [/koto/i, 107], [/kalimba|mbira/i, 108], [/sitar/i, 104], [/bagpipe/i, 109],
  [/fiddle/i, 110], [/erhu/i, 110], [/viola/i, 41], [/violin|violino|geige/i, 40], [/cello|violonc/i, 42], [/pizz/i, 45], [/tremolo str/i, 44], [/harp\b|harfe/i, 46], [/timpan|kettle|pauken/i, 47], [/synth str|string machine/i, 50], [/slow str/i, 49], [/string|quartet|ensemble/i, 48], [/orchestra hit/i, 55],
  [/ooh/i, 53], [/choir|chorus|soprano(?! (sax|rec|clar))|\balto$|\balto,|tenor$|tenor,|bariton$|baritone$|voice|vocal|sung|sing|cantor|chant|gesang/i, 52], [/muted trump/i, 59], [/trumpet|cornet|flugel|trompete/i, 56], [/trombone|posaune/i, 57], [/tuba|euphonium/i, 58], [/horn section|horns|brass/i, 61], [/english horn|cor anglais/i, 69], [/\bhorn|corno/i, 60],
  [/soprano sax/i, 64], [/alto sax/i, 65], [/baritone sax|bari sax/i, 67], [/sax/i, 66], [/oboe/i, 68], [/clarinet|klarinette/i, 71], [/piccolo/i, 72], [/pan ?(flute|pipe)/i, 75], [/shakuhachi/i, 77], [/flute|fl(ö|oe)te/i, 73], [/recorder|blockfl/i, 74], [/whistle/i, 78], [/ocarina/i, 79], [/shehnai|shanai/i, 111],
  [/steel (pan|drum)/i, 114], [/agogo/i, 113], [/woodblock|log drum/i, 115], [/taiko/i, 116], [/bell|crotale/i, 112], [/square lead|chip|pulse/i, 80], [/lead/i, 81], [/warm|pad\b/i, 89], [/bass\b/i, 33], [/arp|poly|synth/i, 90]]);
/** the program a name sounds like, 128 for drums, -1 for none @param {string} name */
X.guess = name => { const g = GM.findIndex(x => x.name.toLowerCase() === String(name).trim().toLowerCase()); if (g >= 0) return g; for (const [re, p] of WORDS) if (re.test(String(name || ''))) return p; return -1; };
// Separate parts of a keyboard score. Keep a written staff link, and never match across
// programs, drum kits, ports, banks or numbered players. MIDI often just calls both tracks
// "Piano" (or gives neither a name). Require two complementary registers in the same passage
// before treating such a pair as staves. A pair of MusicXML parts needs explicit hand names.
/** @param {any[]} parts @param {boolean} [midi] */
X.linkHands = (parts, midi = false) => {
  const owners = new Set(parts.map(p => p.into).filter(Boolean)), groups = new Map();
  for (const p of parts) {
    if (p.drums || p.into || owners.has(p.id) || !p.notes.length) continue;
    const name = String(p.name || '').toLowerCase().replace(/[._:-]+/g, ' ').trim();
    if (/\b(pedals?|manual|great|swell|choir|player|primo|secondo)\b/.test(name)) continue;
    const hand = /\b(right(?: ?hand)?|r ?h|r|upper(?: ?staff)?|treble|left(?: ?hand)?|l ?h|l|lower(?: ?staff)?|bass)\b/.exec(name);
    const side = !hand ? 0 : /^(r|upper|treble)/.test(hand[0]) ? 1 : -1;
    const label = hand ? name.replace(hand[0], '').trim() : name;
    const guess = X.guess(label), program = p.program >= 0 ? p.program : guess >= 0 ? guess : 0;
    if (!(program <= 9 || program >= 11 && program <= 13 || program >= 15 && program <= 21 || program === 23 || program === 46)) continue;
    const number = /^(part|track) ?\d+$/.test(label) ? '' : label.match(/(?:^| )(\d+|i{1,3}|iv|a|b|one|two)$/)?.[1] || '';
    const key = [program, p.port || 0, p.bank || 0, label === number ? '' : number].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ p, side, label, guess });
  }
  for (const group of groups.values()) {
    const high = group.filter((/** @type {any} */ x) => x.side > 0), low = group.filter((/** @type {any} */ x) => x.side < 0);
    if (high.length === 1 && low.length === 1) {
      low[0].p.into = high[0].p.id;
      continue;
    }
    if (!midi || group.length !== 2 || high.length > 1 || low.length > 1) continue;
    const [a, b] = group;
    const plain = (/** @type {any} */ x) => /^(one|two|part ?\d*|track ?\d*|)$/.test(x.label);
    if (!a.side && !b.side && a.label !== b.label && !(plain(a) && plain(b))) continue;
    if (![a, b].every(x => x.side || x.guess >= 0 || plain(x))) continue;
    const range = (/** @type {any} */ x) => {
      let sum = 0, start = Infinity, end = 0;
      for (const n of x.p.notes) { sum += n.n; start = Math.min(start, n.t); end = Math.max(end, n.t + n.d); }
      return { mean: sum / x.p.notes.length, start, end };
    };
    const u = range(a), v = range(b);
    if (Math.abs(u.mean - v.mean) < 9 || u.end <= v.start || v.end <= u.start) continue;
    const [right, left] = u.mean > v.mean ? [a, b] : [b, a];
    if (right.side >= 0 && left.side <= 0) left.p.into = right.p.id;
  }
};

const PLAYS = new Map(); GM.forEach((x, p) => { for (const s of [x.sound, x.light]) if (!PLAYS.has(s.toLowerCase())) PLAYS.set(s.toLowerCase(), p); });
/** the program nearest a track's sound: 0..127, or 128 for drums by their keys @param {any} tr */
X.programOf = tr => {
  if (tr.mode === 3) return 128;
  const p = tr.patch || {};
  if (GMTable) { const got = GMTable.programOf(p); if (got >= 0) return got; }
  const own = String(p.name || ''), hit = PLAYS.get(own.toLowerCase()); if (hit !== undefined) return hit;
  for (const w of [own, tr.name]) { const g = X.guess(w); if (g >= 0 && g < 128) return g; }
  return tr.role === 'BASS' ? 38 : tr.role === 'PAD' ? 89 : tr.mode === 1 ? 81 : 90;
};
/** the library's sound for a program @param {number} p @param {boolean} [light] */
X.soundOf = (p, light) => GMTable ? GMTable.soundOf(p, light) : (light ? GM[clamp(p, 0, 127)].light : GM[clamp(p, 0, 127)].sound);

// ---- drums: General MIDI's drum keys, each with a name and the recording that plays it
const DRUM = /** @type {Record<number, [string, string]>} */ ({ 27: ['High Q', 'STD RIM'], 28: ['Slap', 'SLAPSTICK'], 31: ['Sticks', 'STD RIM'], 32: ['Square click', 'STD RIM'], 33: ['Metronome click', 'STD RIM'], 34: ['Metronome bell', 'HAND BELL'], 35: ['Kick 2', 'STD KICK'], 36: ['Kick', 'STD KICK'], 37: ['Side stick', 'STD RIM'], 38: ['Snare', 'STD SNARE'], 39: ['Clap', 'STD CLAP'], 40: ['Snare 2', 'STD SNARE'],
  41: ['Low floor tom', 'STD TOM LO'], 42: ['Hat', 'STD HAT'], 43: ['High floor tom', 'STD TOM LO'], 44: ['Pedal hat', 'STD PEDAL HAT'], 45: ['Low tom', 'STD TOM MID'], 46: ['Open hat', 'STD OPEN HAT'], 47: ['Low mid tom', 'STD TOM MID'], 48: ['High mid tom', 'STD TOM HI'], 49: ['Crash', 'STD CRASH'], 50: ['High tom', 'STD TOM HI'], 51: ['Ride', 'STD RIDE'], 52: ['China', 'STD CRASH'], 53: ['Ride bell', 'STD RIDE'], 54: ['Tambourine', 'TAMBOURINE'], 55: ['Splash', 'STD CRASH'], 56: ['Cowbell', 'STD COWBELL'], 57: ['Crash 2', 'STD CRASH'], 58: ['Vibraslap', 'VIBRASLAP'], 59: ['Ride 2', 'STD RIDE'],
  60: ['High bongo', 'BONGO'], 61: ['Low bongo', 'BONGO'], 62: ['Muted conga', 'CONGA SLAP'], 63: ['High conga', 'QUINTO'], 64: ['Low conga', 'TUMBA'], 65: ['High timbale', 'STD TOM HI'], 66: ['Low timbale', 'STD TOM MID'], 67: ['High agogo', 'AGOGO'], 68: ['Low agogo', 'AGOGO'], 69: ['Cabasa', 'CABASA'], 70: ['Maracas', 'SHAKER'], 71: ['Short whistle', 'TOY WHISTLE'], 72: ['Long whistle', 'TOY WHISTLE'], 73: ['Short guiro', 'GUIRO'], 74: ['Long guiro', 'GUIRO'], 75: ['Claves', 'CLAVES'], 76: ['High woodblock', 'WOODBLOCK'], 77: ['Low woodblock', 'WOODBLOCK'], 78: ['Muted cuica', 'CONGA SLAP'], 79: ['Open cuica', 'CONGA'], 80: ['Muted triangle', 'TRIANGLE'], 81: ['Triangle', 'TRIANGLE'], 82: ['Shaker', 'BIG SHAKER'], 83: ['Sleigh bell', 'SLEIGH BELLS'], 84: ['Bell tree', 'BELL TREE'], 85: ['Castanets', 'CLAVES'], 86: ['Muted surdo', 'FRAME DRUM'], 87: ['Open surdo', 'FRAME DRUM'] });
X.drumName = (/** @type {number} */ k) => (DRUM[k] || ['Drum ' + k])[0];
const DRUM_WORDS = /** @type {[RegExp, number[]][]} */ ([[/side ?stick|\brim|cross ?stick/, [37, 31]], [/kick|bass drum|\bbd\b/, [36, 35]], [/brush snare/, [40, 38]], [/snare|\bsd\b/, [38, 40]], [/clap/, [39]], [/pedal/, [44]], [/open( hat)?$|open h/, [46]], [/hat|\bhh\b/, [42, 44]], [/floor tom/, [41, 43]], [/low tom/, [45, 41, 43]], [/mid tom/, [47, 48]], [/(high|hi) tom/, [50, 48]], [/tom\b/, [45, 47, 50, 48, 43, 41]], [/ride bell/, [53]], [/ride/, [51, 59]], [/china/, [52]], [/splash/, [55]], [/sleigh/, [83]], [/bell tree/, [84]], [/finger cymb/, [81, 80]], [/crash|cymbal/, [49, 57, 55]], [/gong/, [52, 57]], [/cowbell/, [56]],
  [/tamb|riq/, [54]], [/shaker/, [82, 70]], [/maracas/, [70]], [/cabasa/, [69]], [/claves/, [75]], [/tumba|low conga/, [64]], [/(high|hi) conga|quinto/, [63]], [/conga|djembe/, [63, 64, 62]], [/bongo/, [60, 61]], [/timbale/, [65, 66]], [/agogo/, [67, 68]], [/log drum|low woodblock/, [77, 76]], [/woodblock/, [76, 77]], [/triangle/, [81, 80]], [/guiro/, [73, 74]], [/vibraslap/, [58]], [/whistle/, [72, 71]], [/castanet/, [85]], [/frame drum|bayan|surdo|cajon/, [87, 86]], [/darbuka tek|dayan/, [62, 60]], [/darbuka/, [61, 64]], [/bell/, [56, 53]], [/blip|click/, [33, 32]]]);
/** the drum key each pad of a track is written on, no two alike @param {any} tr @returns {number[]} */
X.drumKeys = tr => {
  const used = new Set(), pads = (tr.kit || []).map((/** @type {any} */ p) => String(p && p.name || '').toLowerCase()), out = /** @type {number[]} */ (Array(Math.max(8, pads.length)).fill(-1)), take = (/** @type {number} */ i, /** @type {number} */ k) => { out[i] = k; used.add(k); };
  pads.forEach((/** @type {string} */ n, /** @type {number} */ i) => {
    const own = Object.keys(DRUM).find(k => DRUM[+k][0].toLowerCase() === n);
    if (own && !used.has(+own)) { take(i, +own); return; }
    const dm = /^drum (\d+)$/.exec(n);
    if (dm && +dm[1] >= 0 && +dm[1] <= 127 && !used.has(+dm[1])) take(i, +dm[1]);
  });
  pads.forEach((/** @type {string} */ n, /** @type {number} */ i) => { if (out[i] >= 0) return; const w = DRUM_WORDS.find(([re]) => re.test(n)), k = w && w[1].find(q => !used.has(q)); if (k) take(i, k); });
  const spare = [36, 38, 39, 42, 46, 45, 37, 56, ...Object.keys(DRUM).map(Number).reverse()]; out.forEach((k, i) => { if (k < 0) take(i, spare[i] && !used.has(spare[i]) ? spare[i] : /** @type {number} */ (spare.find(q => !used.has(q)))); });
  return out;
};
const FAMILY = [[36, 35], [38, 40], [37, 31, 32, 33, 27], [39, 28], [42, 44], [46], [41, 43, 45, 47, 48, 50, 65, 66], [49, 57, 52, 55], [51, 59, 53], [56, 67, 68, 34], [54, 83], [70, 82, 69], [60, 61], [63, 64, 62, 78, 79], [75, 76, 77, 85], [80, 81, 84], [86, 87], [73, 74, 58], [71, 72]];
const near = (/** @type {number} */ k) => { const i = FAMILY.findIndex(f => f.includes(k)); return i < 0 ? 99 : i; };
const LACK = new Set(['POWER TOM LO', 'POWER TOM HI', 'ELEC TOM LO', 'ELEC TOM HI', 'BOOM TOM LO', 'BOOM TOM HI', 'BOOM PEDAL HAT', 'ORCH TOM LO', 'ORCH TOM HI', 'ORCH PEDAL HAT', 'ORCH CRASH']), SETS = /** @type {Record<number, string>} */ ({ 8: 'ROOM', 16: 'POWER', 24: 'ELEC', 25: 'BOOM', 32: 'JAZZ', 40: 'BRUSH', 48: 'ORCH' });
/** a kit of the pads some drum keys need: { kit, at: Map key -> pad, joined: [[key, the key whose pad plays it]] } @param {number[]} keys most used first @param {any} pad a sampled pad to copy @param {number} [set] the kit's program */
X.kitFor = (keys, pad, set = 0) => {
  const kept = keys.slice(0, 16), at = new Map(), joined = /** @type {number[][]} */ ([]), own = SETS[set] || 'STD', order = kept.slice().sort((a, b) => near(a) - near(b) || a - b); order.forEach((k, i) => at.set(k, i));
  for (const k of keys.slice(16)) { const to = order.find(q => near(q) === near(k)) ?? order.reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a); at.set(k, at.get(to)); joined.push([k, to]); }
  const kit = order.map(k => { const p = clone(pad), std = (DRUM[k] || ['', 'STD RIM'])[1], got = std.replace(/^STD/, own); p.name = X.drumName(k).slice(0, 24); p.note = k; p.choke = [42, 44, 46].includes(k) ? 1 : 0; p.ops[0].sample = LACK.has(got) ? std : got; return p; });
  return { kit, at, joined };
};

// ======================================================================= keys
const MODE_AT = /** @type {Record<string, number>} */ ({ MAJOR: 0, LYDIAN: 5, MIXOLYDIAN: 7, DORIAN: 2, MINOR: 9, PHRYGIAN: 4, 'PENTA MAJOR': 0, 'PENTA MINOR': 9, 'HARMONIC MIN': 9, BLUES: 9 });
/** a signature as the song's key and scale @param {number} fifths @param {boolean} minor @param {string} [mode] */
X.keyOf = (fifths, minor, mode) => { let scale = String(mode || (minor ? 'minor' : 'major')).toUpperCase(); if (scale === 'IONIAN') scale = 'MAJOR'; if (scale === 'AEOLIAN' || !(scale in MODE_AT)) scale = minor || scale === 'AEOLIAN' ? 'MINOR' : 'MAJOR'; return { key: (((fifths * 7 + MODE_AT[scale]) % 12) + 12) % 12, scale }; };
/** the song's key as a signature: sharps, or flats under 0 @param {number} key @param {string} scale */
X.fifthsOf = (key, scale) => { const major = ((key - (MODE_AT[scale] ?? (/HIJAZ|SHUR|HOMAYUN|PELOG/.test(scale) ? 9 : 0))) % 12 + 12) % 12, f = major * 7 % 12; return f > 6 ? f - 12 : f; };
X.minorish = (/** @type {string} */ scale) => (MODE_AT[scale] ?? (/HIJAZ|SHUR|HOMAYUN|PELOG/.test(scale) ? 9 : 0)) === 9 || scale === 'DORIAN' || scale === 'PHRYGIAN';
/** the likeliest key of some notes, for a file that says none (how long each pitch sounds, against what each key favours) @param {any[]} parts */
X.findKey = parts => {
  const w = Array(12).fill(0); for (const p of parts) if (!p.drums) for (const n of p.notes) w[n.n % 12] += Math.min(4, n.d);
  const P = [[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]], mean = (/** @type {number[]} */ a) => a.reduce((x, y) => x + y, 0) / 12; let best = { s: -2, key: 0, scale: 'MAJOR' };
  P.forEach((pr, m) => { const pm = mean(pr), wm = mean(w); for (let k = 0; k < 12; ++k) { let a = 0, b = 0, c = 0; for (let i = 0; i < 12; ++i) { const x = pr[i] - pm, y = w[(i + k) % 12] - wm; a += x * y; b += x * x; c += y * y; } const s = a / Math.sqrt(b * c || 1); if (s > best.s + 1e-9) best = { s, key: k, scale: m ? 'MINOR' : 'MAJOR' }; } });
  return { key: best.key, scale: best.scale };
};

// ======================================================================= a score as a song
/** a part's notes in order, none twice, none struck while the same key still sounds */
function tidy(/** @type {any} */ p, /** @type {any} */ told) {
  const out = /** @type {any[]} */ ([]), last = new Map();
  for (const x of p.notes.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t || a.n - b.n || b.d - a.d)) {
    const h = last.get(x.n);
    if (h && Math.abs(h.t - x.t) < 0.002) { h.d = Math.max(h.d, x.d); h.v = Math.max(h.v, x.v); if (!h.w && x.w) h.w = x.w; told.doubled++; continue; }
    if (h && h.t + h.d > x.t) h.d = x.t - h.t;
    const y = { ...x }; out.push(y); last.set(x.n, y);
  }
  return out;
}
/** down to so many parts: like ones joined first (same instrument, then group, family, category), then shortest left out */
function fit(/** @type {any[]} */ parts, /** @type {number} */ room, /** @type {any} */ told) {
  parts = parts.slice();
  const size = (/** @type {any} */ p) => p.notes.length;
  const progOf = (/** @type {any} */ p) => { const g = p.program >= 0 && p.program < 128 ? p.program : X.guess(p.name); return g >= 0 && g < 128 ? g : 0; };
  const keyAt = (/** @type {any} */ p, /** @type {number} */ level) => {
    if (p.drums) return 'drums';
    const pr = progOf(p), e = GM[pr];
    if (level === 0 || !e) return 'p:' + pr;
    return level === 1 ? 'g:' + e.group : level === 2 ? 'f:' + e.family : 'c:' + e.cat;
  };
  while (parts.length > room) {
    let best = null;
    for (let level = 0; level < 4 && !best; ++level) {
      for (let i = 0; i < parts.length; ++i) for (let j = i + 1; j < parts.length; ++j) {
        const a = parts[i], b = parts[j];
        if (!!a.drums !== !!b.drums || keyAt(a, level) !== keyAt(b, level)) continue;
        const c = size(a) + size(b); if (!best || c < best.c) best = { i, j, c };
      }
    }
    if (best) { const [b] = parts.splice(best.j, 1), a = parts[best.i]; parts[best.i] = { ...a, notes: a.notes.concat(b.notes) }; for (const p of parts) if (p.into === b.id) p.into = a.id; if (parts[best.i].into === a.id) delete parts[best.i].into; told.joined.push(b.name + ' is with ' + a.name); continue; }
    const k = parts.reduce((/** @type {number} */ m, /** @type {any} */ p, /** @type {number} */ i) => size(p) < size(parts[m]) ? i : m, 0), [out] = parts.splice(k, 1); told.out.push(out.name + ' (' + many(size(out), 'note') + ')'); for (const p of parts) if (p.into === out.id) delete p.into;
  }
  return parts;
}
/** the bars of a score that does not list them, from its time signatures. A first one that ends before the next starts is an upbeat */
function barsOf(/** @type {any} */ sc) {
  if (sc.bars && sc.bars.length) return sc.bars;
  const ms = sc.meters.length ? sc.meters : [{ t: 0, num: 4, den: 4 }], full = (/** @type {any} */ m) => m.num * 4 / m.den, at = (/** @type {number} */ t) => ms.filter((/** @type {any} */ m) => m.t <= t + 1e-6).pop() || ms[0], out = [];
  let t = 0; while (t < sc.end - 0.01 && out.length < 2e4) { const m = at(t), next = ms.find((/** @type {any} */ q) => q.t > t + 1e-6), len = next && next.t - t < full(m) - 1e-6 ? next.t - t : full(m), up = !out.length && next && Math.abs(next.t - len) < 1e-6 && len < full(next); out.push({ t, len, full: up ? full(next) : full(m) }); t += len; }
  return out;
}
/** where to cut, in sixteenths, [0 .. total]: on lines of sixteen that are bar lines, at the marks, about eight bars apart */
function cuts(/** @type {Set<number>} */ lines, /** @type {Set<number>} */ marks, /** @type {number} */ total, /** @type {number} */ bar, /** @type {number} */ most) {
  for (let want = 8; ; want *= 2) {
    const out = [0], aim = Math.min(most, Math.max(16, Math.round(want * bar / 16) * 16)); let c = 0;
    while (c < total) {
      let end = total; for (let q = c + 16; q < total; q += 16) if (marks.has(q)) { end = q; break; }
      if (end - c <= Math.min(most, aim * 1.25)) { c = end; out.push(c); continue; }
      let best = c + 16, cost = Infinity; for (let q = c + 16; q <= Math.min(end, c + most); q += 16) { const k = Math.abs(q - c - aim) + (lines.has(q) ? 0 : 1000) + (q < end && end - q < aim / 2 ? 24 : 0); if (k < cost) { best = q; cost = k; } }
      c = best; out.push(c);
    }
    if (out.length <= 61 || aim >= most) return out;
  }
}
/** the step a part is written on: sixteenths, unless its notes are thirty-seconds or triplets */
function divOf(/** @type {any[]} */ notes, /** @type {number} */ pad) {
  const off = (/** @type {number} */ D) => notes.reduce((a, x) => { const q = (x.t * 4 + pad) / D; return a + (Math.abs(q - Math.round(q)) > 0.02 ? 1 : 0); }, 0), plain = off(1); if (!plain) return 1;
  let best = 1, n = plain * 0.4; for (const d of [2, 3, 4]) { const k = off(DIVS[d]); if (k < n) { best = d; n = k; } } return best;
}
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** a window's notes as the shortest pattern that says them: one that goes round is written once */
function shortest(/** @type {any[]} */ notes, /** @type {number} */ len, /** @type {number} */ bar) {
  for (let n = Math.max(bar, 1); n < len; n += bar) { if (len % n || !Number.isInteger(n)) continue; const rounds = Array.from({ length: len / n }, () => /** @type {any[]} */ ([])); for (const x of notes) rounds[Math.floor(x.s / n)].push({ ...x, s: x.s % n }); if (rounds.every(r => same(r, rounds[0]))) return { len: n, notes: rounds[0] }; }
  return { len, notes };
}
const LANES = ['LEVEL', 'PAN', 'CUTOFF', 'RESONANCE', 'DECAY', 'SEND A', 'SEND B', 'SEND C'];
const STRINGS = [40, 41, 42, 43, 44, 45, 48, 49]; // (General MIDI's violin to its string sections)
// Who has a part with words, by its middle key. No man: he is good in a few genres only (ui/cast.json, `him`), so strings have his
// parts. The words stay on the notes, and a person who gives such a track the sound "Baritone, sung" hears him sing them.
const sungBy = (/** @type {number} */ mean) => mean > 68 ? 'Soprano, sung' : mean > 60 ? 'Contralto, sung' : mean > 51 ? 'Viola, model' : 'Cello, model';
const valueAt = (/** @type {number[][]} */ list, /** @type {number} */ t) => { let v = list[0][1]; for (const [a, b] of list) if (a <= t + 1e-6) v = b; else break; return v; };

/** @param {any} score @param {{patches:any[], kits:any[], into?:any}} o */
X.toSong = (score, o) => {
  const M = root.S88, S = root.S88Schema, told = { doubled: 0, joined: /** @type {string[]} */ ([]), out: /** @type {string[]} */ ([]) }, left = (score.left || []).slice(), into = o.into || null;
  const list = score.parts.filter((/** @type {any} */ p) => p.notes.length); if (!list.length) throw new Error('There are no notes in it');
  const room = MAX - (into ? into.tracks.length : 0); if (room < 1) throw new Error('This song has 16 sounds already, the most there can be');
  let parts = fit(list, room, told).map(p => ({ ...p, notes: tidy(p, told) }));
  if (told.joined.length) left.push('A song has room for 16 sounds: ' + told.joined.join('; ')); if (told.out.length) left.push('Left out, for want of room: ' + told.out.join(', '));

  // ---- the sound of each, which says too whether a bow heeds how its notes are joined
  const Lib = (/** @type {any[]} */ l, /** @type {string} */ n) => l.find(x => x.name.toLowerCase() === n.toLowerCase()), heavy = parts.length > 7, Marks = root.S88ScoreMarks;
  for (const p of parts) {
    const known = p.program >= 0 && p.program < 128 ? p.program : X.guess(p.name), prog = known >= 0 && known < 128 ? known : 0;
    const mean = p.notes.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.n, 0) / p.notes.length, sung = !p.drums && p.notes.some((/** @type {any} */ x) => x.w) && [52, 53, 54, 85, 91].includes(prog);
    const sound = sung ? sungBy(mean) : X.soundOf(prog, heavy), rec = Lib(o.patches, sound) || o.patches.find(x => x.patch);
    // (a string player asked to pluck, or to put the mute on, is one who can: the light sounds are recordings of the bow)
    const hands = STRINGS.includes(prog) && p.notes.some((/** @type {any} */ x) => x.how);
    p.patch = p.drums ? null : sung || !GMTable ? clone(rec.patch) : GMTable.patch(prog, { patches: o.patches, light: heavy && !hands }); p.sound = p.patch && (sung ? rec.name : p.patch.name);
    if (sung && !/sung$/.test(sound)) left.push(p.name + ' is low, so ' + rec.name.split(',')[0].toLowerCase() + ' plays it. The words are kept: choose "Baritone, sung" to hear them');
    p.joins = Marks ? Marks.asked(p.notes, p.patch) : [];
  }

  // ---- the bars, and where the first falls: an upbeat starts part way into a bar, so the bar lines fall where the song's do
  const bars = barsOf(score), first = bars[0] || { len: 4, full: 4 }, up = bars.length > 1 && first.full > first.len + 1e-6 ? (first.full - first.len) * 4 : 0, pad = Math.abs(up - Math.round(up)) < 1e-6 ? Math.round(up) : 0;
  const ends = Math.max(...parts.flatMap(p => p.notes.map((/** @type {any} */ x) => x.t + x.d)), 0) * 4 + pad, lines = new Set(bars.map((/** @type {any} */ b) => Math.round((b.t * 4 + pad) * 100) / 100)), ms = score.meters.length ? score.meters : [{ t: 0, num: 4, den: 4 }];
  let total = Math.max(16, Math.ceil(Math.max(ends - 0.05, Math.min((score.end || 0) * 4 + pad, ends + 64) - 0.05) / 16) * 16);
  const whole = total; total = Math.min(total, 2e4 - 2e4 % 16); // (longer than any song can be: enough to know it)
  const main = ms.find((/** @type {any} */ m) => Math.abs(m.num * 4 / m.den - first.full) < 1e-6) || ms[0], barSteps = main.num * 16 / main.den;
  const sizes = ms.filter((/** @type {any} */ m, /** @type {number} */ i) => !(pad && i === 0 && m !== main)).map((/** @type {any} */ m) => m.num + '/' + m.den); if (new Set(sizes).size > 1) left.push('A song has one time signature: ' + main.num + '/' + main.den + ' is kept. The notes under ' + [...new Set(sizes)].filter(x => x !== main.num + '/' + main.den).join(', ') + ' are in their right places');
  if (new Set(score.keys.map((/** @type {any} */ k) => k.fifths + '/' + !!k.minor)).size > 1) left.push('A song has one key, the first: ' + many(score.keys.length - 1, 'key change') + ' left out. The notes are right');

  // ---- the windows, a section each. Into a song: its own sections, and more after them where the notes go on
  const divs = parts.map(p => divOf(p.notes, pad)), marks = new Map(); for (const m of score.marks || []) { const q = Math.round(m.t * 4 + pad); const at = m.t < 1e-6 ? 0 : q; if (!marks.has(at)) marks.set(at, m.text); }
  let most = Math.min(256, ...divs.map(d => Math.floor(256 * DIVS[d] / 16) * 16)); if (total / most > 60 && most < 256) { divs.fill(1); most = 256; }
  const win = /** @type {{a:number, b:number, name:string, k:number, part:number}[]} */ ([]);
  if (into) { let c = 0; into.sections.forEach((/** @type {any} */ sec, /** @type {number} */ k) => { for (let r = 0; r < (sec.repeat || 1); ++r) { const long = (sec.bars || 4) * 16; for (let q = 0; q < long; q += most) win.push({ a: c + q, b: c + Math.min(long, q + most), name: '', k, part: q || r ? 1 : 0 }); c += long; } }); if (total > c) { const more = cuts(new Set([...lines].map(q => q - c)), new Set([...marks.keys()].map(q => q - c)), total - c, barSteps, most); for (let i = 0; i + 1 < more.length; ++i) win.push({ a: c + more[i], b: c + more[i + 1], name: '', k: -1, part: 0 }); } }
  else { let at = cuts(lines, new Set(marks.keys()), total, barSteps, most); if (at.length > 65 && marks.size) at = cuts(lines, new Set(), total, barSteps, most); if (at.length > 65) { left.push('A song has 64 scenes of 16 bars at most: ' + many(Math.round((whole - at[64]) / 16), 'bar') + ' at the end left out'); at.length = 65; total = at[64]; } for (let i = 0; i + 1 < at.length; ++i) win.push({ a: at[i], b: at[i + 1], name: '', k: -1, part: 0 }); }
  const label = (/** @type {number} */ a, /** @type {number} */ b) => { const on = bars.map((/** @type {any} */ x, /** @type {number} */ i) => ({ i, a: x.t * 4 + pad, b: (x.t + x.len) * 4 + pad })).filter((/** @type {any} */ x) => x.b > a + 0.01 && x.a < b - 0.01), n0 = pad ? 0 : 1; return on.length ? 'BARS ' + (on[0].i + n0) + (on.length > 1 ? '-' + (on[on.length - 1].i + n0) : '') : 'END'; };
  for (const w of win) w.name = String(marks.get(w.a) || label(w.a, w.b)).slice(0, 24);
  const stray = [...marks.keys()].filter(q => q < total && !win.some(w => w.a === q)).length; if (stray && !into) left.push(many(stray, 'mark') + ' inside a section left out: a section starts on a line of four beats');

  // ---- the notes, in patterns; a pattern said once is used wherever it comes back
  let cut = 0, lost = 0; const pats = parts.map(() => /** @type {any[]} */ ([])), keysOf = parts.map(() => new Map()), grid = win.map(() => /** @type {number[]} */ ([]));
  parts.forEach((p, i) => {
    let D = DIVS[divs[i]]; const src = p.notes, moves = Object.entries(p.into ? {} : p.moves || {}).filter(([k, v]) => LANES.includes(k) && v.length > 1);
    const sets = p.drums ? (() => { const n = new Map(); for (const x of src) n.set(x.n, (n.get(x.n) || 0) + 1); return X.kitFor([...n].sort((a, b) => b[1] - a[1]).map(x => x[0]), ((o.kits.find(k => k.name === 'Standard kit, sampled') || o.kits[0]).kit[0]), p.program > 0 ? p.program : 0); })() : null; p.made = sets;
    if (sets && sets.joined.length) left.push(p.name + ': a kit has 16 pads, so ' + sets.joined.map((/** @type {number[]} */ [a, b]) => X.drumName(a) + ' plays on ' + X.drumName(b)).join(', '));
    let j = 0; win.forEach((w, k) => {
      const len = Math.round((w.b - w.a) / D), mine = []; while (j < src.length && src[j].t * 4 + pad < w.a - 1e-4) ++j;
      for (; j < src.length && src[j].t * 4 + pad < w.b - 1e-4; ++j) { const x = src[j], q = Math.max(0, (x.t * 4 + pad - w.a) / D), s = Math.min(len - 1, Math.max(0, Math.round(q))), off = r2((q - s) * 100), l = r4(x.d * 4 / D); if (l > 256) ++cut; const n = sets ? sets.at.get(x.n) : clamp(Math.round(x.n), 0, 127);
        const line = (/** @type {number[]} */ b, /** @type {number} */ lo) => { const at = Math.max(1, Math.ceil(b.length / 256)) * 2, z = []; for (let m = 0; m < b.length; m += at) z.push(r4(clamp(b[m] * 4 / D, 0, 1023)), r2(clamp(b[m + 1], lo, 127))); return z.slice(0, 256); }, e = { ...(x.b && x.b.length ? { b: line(x.b, -96) } : {}), ...(x.p && x.p.length ? { p: line(x.p, 0) } : {}) };
        mine.push({ s, n, l: clamp(l, 0.01, 256), v: clamp(Math.round(x.v), 1, 127), ...(off ? { o: off } : {}), ...(p.joins[j] ? { j: p.joins[j] } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(x.w ? { w: String(x.w).slice(0, 24) } : {}), ...(Object.keys(e).length ? { x: e } : {}) }); }
      if (mine.length > 4096) { lost += mine.length - 4096; mine.length = 4096; }
      if (sets) { const seen = new Set(); for (let m = mine.length - 1; m >= 0; --m) { const id = mine[m].s + '/' + mine[m].n + '/' + (mine[m].o || 0); if (seen.has(id)) mine.splice(m, 1); else seen.add(id); } }
      if (!mine.length) { grid[k][i] = -1; return; }
      const lanes = moves.flatMap(([dst, v]) => { const vals = Array.from({ length: len }, (_, s) => Math.round(clamp(valueAt(/** @type {number[][]} */ (v), (w.a + (s + 0.5) * D - pad) / 4), 0, 127))), start = dst === 'LEVEL' ? p.level : dst === 'PAN' ? p.pan : null; return start != null && vals.every(z => z === start) ? [] : [{ dst, vals, play: 'LOOP', on: 1 }]; });
      const pat = lanes.length ? { len, notes: mine } : shortest(mine, len, barSteps / D), id = JSON.stringify([pat.len, pat.notes, lanes]);
      if (!keysOf[i].has(id)) { keysOf[i].set(id, pats[i].length); pats[i].push({ name: w.name.replace(/^BARS /, ''), ...pat, ...(lanes.length ? { lanes } : {}) }); }
      grid[k][i] = keysOf[i].get(id); });
    if (pats[i].length > 64) { lost += pats[i].slice(64).reduce((a, q) => a + q.notes.length, 0); pats[i].length = 64; for (const g of grid) if (g[i] > 63) g[i] = -1; }
  });
  if (!pats.some(l => l.length)) throw new Error('Its notes start further on than a song can be long');
  if (cut) left.push(many(cut, 'note') + ' cut to 256 steps, the longest there is'); if (lost) left.push(many(lost, 'note') + ' left out: a sound has 64 patterns of 4096 notes at most');

  // ---- the tracks and their sounds
  const quiet = parts.length > 5 ? 72 : 80, seen = new Map(), report = { name: score.name || '', bars: bars.length, sections: win.length, notes: 0, parts: /** @type {any[]} */ ([]), left };
  const tracks = parts.map((p, i) => {
    let name = String(p.name || (p.drums ? 'Drums' : GM[Math.max(0, p.program)].name)).trim().slice(0, 21); const n = (seen.get(name.toLowerCase()) || 0) + 1; seen.set(name.toLowerCase(), n); if (n > 1) name += ' ' + n;
    const level = p.level == null ? quiet : clamp(Math.round(p.level / 1.27), 0, 100);
    report.notes += p.notes.length; report.parts.push({ name, sound: p.drums ? many(p.made.kit.length, 'pad') : p.sound, notes: p.notes.length });
    const base = { name, color: COLORS[(i + (into ? into.tracks.length : 0)) % 8], follow: 'OFF', div: divs[i], patterns: pats[i] };
    const to = p.into ? parts.findIndex(q => q.id === p.into) : -1;
    if (to >= 0 && to !== i && !p.drums && !parts[to].into && !parts[to].drums) return { ...base, mode: 'POLY', playsInto: to };
    const c = { ...base, level, pan: p.pan == null ? 0 : clamp(Math.round((p.pan - 64) / 63 * 100), -100, 100), sends: [0, 1, 2].map(k => p.sends && p.sends[k] != null ? clamp(Math.round(p.sends[k] / 1.27), 0, 100) : k === 2 ? p.drums ? 8 : 20 : 0) };
    return p.drums ? { ...c, mode: 'DRUMS', kit: p.made.kit } : { ...c, mode: 'POLY', patch: p.patch };
  });
  if (told.doubled) report.left.push(many(told.doubled, 'doubled note') + ' played once');

  // ---- the tempo: on a sixteenth, 256 of them at most, the smallest changes dropped first
  const tempo = /** @type {{bar:number, bpm:number, to:string}[]} */ ([]); // (HOLD: the engine then has it to the sixteenth, and not to the bar)
  let odd = 0; for (const x of score.tempos) { const bpm = r2((root.S88 || require('../../model.js')).bpmIn(x.bpm)); if (Math.abs(bpm - x.bpm) > 0.01) ++odd; const p = { bar: x.t < 1e-6 ? 0 : Math.round(x.t * 4 + pad) / 16, bpm, to: 'HOLD' }; if (p.bar * 16 >= total) continue; const l = tempo[tempo.length - 1]; if (l && l.bar === p.bar) tempo.pop(); const m = tempo[tempo.length - 1]; if (!m || m.bpm !== p.bpm) tempo.push(p); }
  const had = tempo.length; while (tempo.length > 256) { let k = 1, d = Infinity; for (let i = 1; i < tempo.length; ++i) { const e = Math.abs(tempo[i].bpm / tempo[i - 1].bpm - 1) * ((tempo[i + 1] || { bar: total / 16 }).bar - tempo[i].bar); if (e < d) { d = e; k = i; } } tempo.splice(k, 1); }
  if (had > 256) left.push('The tempo changes ' + had + ' times. A song has room for 256: the smallest are left out'); if (odd) left.push(many(odd, 'tempo') + ' brought to between ' + root.S88.BPM_MIN + ' and ' + root.S88.BPM_MAX + ' BPM');
  const bpm = tempo.length && tempo[0].bar === 0 ? tempo[0].bpm : 120, k0 = score.keys[0], own = k0 ? X.keyOf(k0.fifths, k0.minor, k0.mode) : X.findKey(parts); if (!k0 && !into) left.push('The file names no key. ' + ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'][own.key] + ' ' + own.scale.toLowerCase() + ' is a guess from its notes');

  /** what the score player goes by, for a page and not a performance: up to where the song ends */
  function playOf() {
    const lines = parts.map(p => ({ notes: p.drums ? [] : p.notes, solo: p.solo, swell: p.swell })); if (!lines.some(p => p.notes.length)) return null;
    const play = Marks.play(lines, { bars, doubles: score.doubles }, (/** @type {number} */ t) => r2(Math.min(total, t * 4 + pad))), ph = play.phrases;
    while (ph.length > 4 && ph[ph.length - 4] >= total) ph.splice(ph.length - 4, 2);
    return play;
  }

  // ---- the scenes: a section heard before is the same scene
  const chord = { deg: X.minorish(own.scale) ? 'i' : 'I', q: X.minorish(own.scale) ? 'MIN' : 'MAJ', inv: 0, beats: 16 };
  if (!into) {
    const scenes = /** @type {any[]} */ ([]), sections = /** @type {any[]} */ ([]), at = new Map();
    win.forEach((w, k) => { const id = grid[k].join() + (marks.has(w.a) ? '/' + marks.get(w.a) : ''); if (!at.has(id)) { at.set(id, 's' + (scenes.length + 1)); scenes.push({ id: at.get(id), name: w.name, color: COLORS[scenes.length % 8], pats: grid[k], prog: 'p1' }); } sections.push({ scene: at.get(id), bars: (w.b - w.a) / 16 }); });
    const play = Marks && score.printed ? playOf() : null;
    const song = root.S88SongSpl.build({ name: String(score.name || 'Imported').slice(0, 24), bpm, key: own.key, scale: own.scale, meter: { num: clamp(main.num, 1, 32), den: [1, 2, 4, 8, 16].includes(main.den) ? main.den : 4 }, ...(tempo.length > 1 ? { tempo } : {}), ...(play ? { play } : {}), swing: 50,
      fx: [{type: "DELAYLAB",
    p: [59.749375,40.5,85,0,0,67,0,0,0,100,15,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 1.5,ret: 50}, {type: "MODLAB",
    p: [57.679282,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 14.358,ret: 60}, {type: "VERBLAB",
    p: [53.899217,41.5,12,100,18.181818,50,30,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,88.37209,16,75,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 65}], progs: [{ id: 'p1', name: 'HOME', chords: [chord], home: chord }], tracks, scenes, sections });
    return { song, report };
  }
  // (a file's own reverb goes to the song's bus with one)
  const Q = root.S88SendsToBuses || require('./sends-to-buses.js'), hall = (into.buses || []).findIndex((/** @type {any} */ b) => Q.kindOf(b) === 'space');
  for (const t of tracks) if ('sends' in t) t.sends = Q.sent(t.sends, [-1, -1, hall], (into.buses || []).length);
  const song = clone(into), added = root.S88SongSpl.build({ name: 'x', buses: [], tracks }).tracks, T0 = song.tracks.length, free = () => { let n = song.scenes.length + 1; while (song.scenes.some((/** @type {any} */ x) => x.id === 's' + n)) ++n; return 's' + n; }, taken = new Map(), old = song.sections, sections = /** @type {any[]} */ ([]);
  for (const t of added) if (t.playsInto >= 0) t.playsInto += T0;
  song.scenes.forEach((/** @type {any} */ x) => { x.pats = Array.from({ length: T0 }, (_, t) => x.pats[t] ?? -1).concat(added.map(() => -1)); });
  const fresh = new Set(song.scenes.map((/** @type {any} */ x) => x.id));
  win.forEach((w, k) => {
    const from = w.k >= 0 ? old[w.k] : null, base = from ? from.scene : '', id = base + '/' + grid[k].join(); let to = taken.get(id);
    if (!to) { if (from && fresh.has(base)) { to = base; fresh.delete(base); song.scenes.find((/** @type {any} */ x) => x.id === base).pats.splice(T0, added.length, ...grid[k]); }
      else { to = free(); const src = from ? clone(song.scenes.find((/** @type {any} */ x) => x.id === base)) : { name: w.name, color: COLORS[song.scenes.length % 8], pats: Array(T0).fill(-1), ...(song.progs && song.progs[0] ? { prog: song.progs[0].id } : {}) }; song.scenes.push({ ...src, id: to, pats: src.pats.slice(0, T0).concat(grid[k]) }); }
      taken.set(id, to); }
    const sec = from ? clone(from) : {}, tail = win[k + 1] && win[k + 1].k === w.k && win[k + 1].part; if (tail || w.k < 0) delete sec.transition; if (w.part) { delete sec.picture; delete sec.entrance; }
    const was = sections[sections.length - 1]; if (was && w.part && was.scene === to && was.bars * 16 === w.b - w.a && !was.transition && (was.repeat || 1) < 64) { was.repeat = (was.repeat || 1) + 1; if (sec.transition) was.transition = sec.transition; return; }
    sections.push({ ...sec, scene: to, bars: (w.b - w.a) / 16, repeat: 1 });
  });
  if (song.scenes.length > 64) throw new Error('There is no room: with these parts the song would need ' + song.scenes.length + ' scenes, and 64 is the most');
  if (sections.length > 512) throw new Error('There is no room: the song would have more than 512 sections');
  song.sections = sections; song.tracks = song.tracks.concat(added);
  if (Math.abs(bpm - (into.bpm || 120)) > 0.5 || tempo.length > 1) left.push('This song’s own tempo is kept. The file’s is ' + bpm + ' BPM' + (tempo.length > 1 ? ', and changes' : ''));
  const done = S.migrate(song), bad = S.validate(done); if (bad.length) throw new Error('It does not fit in this song: ' + bad[0]);
  void M; return { song: done, report: { ...report, name: into.name, added: added.length } };
};

// ======================================================================= a song as a score
const LANE_CC = ['LEVEL', 'PAN', 'CUTOFF', 'RESONANCE', 'DECAY', 'SEND A', 'SEND B', 'SEND C'];
/** @param {any} song @param {{from?:number, to?:number, grown?:any}} [o] from, to: sixteenths */
X.fromSong = (song, o = {}) => {
  const barsIn = (/** @type {any} */ x) => (x.bars || 4) * (x.repeat || 1), all = (song.sections || []).reduce((/** @type {number} */ a, /** @type {any} */ x) => a + barsIn(x), 0) * 16, from = o.from || 0, to = o.to || all, left = /** @type {string[]} */ ([]), m = song.meter || {}, num = clamp(Math.round(m.num) || 4, 1, 32), den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  const parts = /** @type {any[]} */ ([]), into = /** @type {any[]} */ ([]);
  (song.tracks || []).forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    if (tr.mode === 4) { left.push((tr.name || 'Track ' + (t + 1)) + ' is a recording, and has no notes'); return; }
    if (tr.mute) { left.push((tr.name || 'Track ' + (t + 1)) + ' is muted'); return; }
    const sound = song.tracks[tr.playsInto] || tr;
    const D = DIVS[tr.div ?? 1] || 1, program = X.programOf(sound), drums = program === 128, keys = tr.mode === 3 ? X.drumKeys(tr) : null, notes = /** @type {any[]} */ ([]), moves = /** @type {Record<string, number[][]>} */ ({}); let at = 0;
    (song.sections || []).forEach((/** @type {any} */ sec, /** @type {number} */ k) => {
      const long = barsIn(sec) * 16, sc = (song.scenes || []).find((/** @type {any} */ x) => x.id === sec.scene), pi = sc && sc.pats ? sc.pats[t] : -1, p = pi != null && pi >= 0 ? (tr.patterns || [])[pi] : null, quiet = sc && sc.padMute && sc.padMute[t] || 0;
      if (p) {
        const len = Math.max(1, p.len || 16), steps = Math.round(long / D), first = tr.clock === 'FREE' ? Math.round(at / D) : 0, made = o.grown && o.grown[t] && o.grown[t][k], put = (/** @type {any} */ x, /** @type {number} */ s0) => {
          if (x.c === 4 || (keys && ((quiet | (tr.padMute || 0)) >> (x.n % keys.length) & 1))) return; const reps = Math.max(1, x.r || 1);
          for (let q = 0; q < reps; ++q) { const s = at + (s0 + (x.o || 0) / 100 + q / reps) * D, l = (reps > 1 ? Math.max(0.9 / reps, q + 1 < reps ? 0 : (x.l || 1) - q / reps) : x.l || 1) * D; if (s < from - 1e-6 && s0 * D + at < from || s >= to - 1e-6) continue; const s1 = Math.max(from, s), e = x.x || {}, rel = (/** @type {number[]} */ b) => b.map((v, i) => i % 2 ? v : v * D / 4);
            notes.push({ t: (s1 - from) / 4, d: Math.max(0.01, Math.min(s + l, to) - s1) / 4, n: keys ? keys[((Math.round(x.n) % keys.length) + keys.length) % keys.length] : clamp(Math.round(x.n), 0, 127), v: clamp(Math.round((x.v == null ? 100 : x.v) * (1 - q * 0.12)), 1, 127), ...(x.w && !q ? { w: x.w } : {}), ...(x.fi && !q ? { fi: x.fi } : {}), ...(x.j & 12 ? { how: x.j & 12 } : {}), ...(e.b && e.b.length ? { b: rel(e.b) } : {}), ...(e.p && e.p.length ? { p: rel(e.p) } : {}) }); } };
        // (each time it comes round: a track with a clock of its own, FREE, may be part way through as the section begins)
        for (let k = Math.floor(first / len), b = k * len - first; b < steps; ++k, b += len) for (const x of (made && made[k % made.length]) || p.notes || []) { const own = keys && (p.padSteps || [])[x.n] > 0 && p.padSteps[x.n] !== len; if (!own && x.s < len && b + x.s >= 0 && b + x.s < steps) put(x, b + x.s); }
        if (keys && p.padSteps) for (const x of p.notes || []) { const n = p.padSteps[x.n]; if (n > 0 && n !== len && x.s < n) for (let b = Math.floor(first / n) * n - first; b + x.s < steps; b += n) if (b + x.s >= 0) put(x, b + x.s); }
        for (const l of p.lanes || []) if (l.on !== 0 && LANE_CC.includes(l.dst) && l.vals && l.vals.length) { const list = moves[l.dst] = moves[l.dst] || []; for (let s = 0; s < steps; ++s) { const v = l.vals[(first + s) % l.vals.length], q = at + s * D; if (v >= 0 && q >= from - 1e-6 && q < to) list.push([(q - from) / 4, v]); } }
      }
      // (a section without the lane: the control goes back to where the sound has it)
      for (const dst of Object.keys(moves)) if (at >= from && at < to && !(p && (p.lanes || []).some((/** @type {any} */ l) => l.on !== 0 && l.dst === dst))) { const home = dst === 'LEVEL' ? (tr.level ?? 80) * 1.27 : dst === 'PAN' ? 64 + (tr.pan || 0) * 0.63 : null; if (home != null) moves[dst].push([(at - from) / 4, Math.round(home)]); }
      at += long;
    });
    for (const k of Object.keys(moves)) { const l = moves[k].sort((a, b) => a[0] - b[0]).filter((x, i, a) => !i || x[1] !== a[i - 1][1]); if (l.length) moves[k] = l; else delete moves[k]; }
    const own = sound.tuning && !drums ? Tune.moved(song, sound) : null; // (an instrument tuned by itself may stand elsewhere than the song)
    parts.push({ id: 't' + t, t, ...(own != null && Math.abs(own - Tune.moved(song, null)) > 1e-9 ? { tuned: own } : {}), name: tr.name || 'Track ' + (t + 1), program: drums ? 0 : program, drums, sound: tr.mode === 3 ? 'Drum kit' : (sound.patch && sound.patch.name) || '', level: Math.round((sound.level ?? 80) * 1.27), pan: Math.round(64 + (sound.pan || 0) * 0.63), sends: [0, 1, 2].map(k => Math.round(((sound.sends || [])[k] || 0) * 1.27)), moves, notes: tidy({ notes }, { doubled: 0 }), ...(keys ? { keys } : {}) });
    if (tr.playsInto >= 0) into.push([parts[parts.length - 1], 't' + tr.playsInto]);
  });
  // A band piano can be an empty instrument track. The right hand then heads the
  // staves on the page. Both hands still go out on their own MIDI tracks.
  for (const id of new Set(into.map(x => x[1]))) {
    const owner = parts.find(p => p.id === id);
    const hands = into.filter(x => x[1] === id).map(x => x[0]);
    const head = owner?.notes.length ? owner : hands.find(p => /right hand/i.test(p.name)) || hands[0];
    for (const p of hands) {
      if (owner) p.moves = owner.moves;
      if (p !== head) p.into = head.id;
    }
    if (owner && !owner.notes.length && hands.some(p => p.notes.length)) parts.splice(parts.indexOf(owner), 1);
  }
  // the tempo as it is said, where it steps; a curve, a step at a time
  const pts = (song.tempo || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.bar - b.bar), map = root.S88 && root.S88.tempoMap ? root.S88.tempoMap(song) : null, tempos = /** @type {any[]} */ ([]), steady = !song.swell && pts.every((/** @type {any} */ p) => (p.to || 'HOLD') === 'HOLD'), say = (/** @type {number} */ s, /** @type {number} */ bpm) => { const l = tempos[tempos.length - 1], t = Math.max(0, s - from) / 4; if (l && l.t === t) l.bpm = bpm; else if (!l || Math.abs(l.bpm - bpm) > 0.005) tempos.push({ t, bpm }); };
  if (!pts.length && !song.swell || !map) say(from, song.bpm || 120); else if (steady) { if (pts[0].bar > 0) say(from, song.bpm || 120); for (const p of pts) if (p.bar * 16 < to) say(Math.round(p.bar * 16), p.bpm); } else for (let s = from; s < to; ++s) say(s, 15 / Math.max(1e-6, map.at(s + 1) - map.at(s)));
  const scale = song.scale || 'MAJOR', marks = /** @type {any[]} */ ([]); { let a = 0, was = ''; for (const sec of song.sections || []) { const sc = (song.scenes || []).find((/** @type {any} */ x) => x.id === sec.scene), text = (sc && sc.name) || ''; if (a + barsIn(sec) * 16 > from && a < to && text && text + sec.scene !== was) marks.push({ t: Math.max(0, a - from) / 4, text }); was = text + sec.scene; a += barsIn(sec) * 16; } }
  const moved = Tune.moved(song, null);
  return { name: song.name || 'Untitled', tempos, meters: [{ t: 0, num, den }], keys: [{ t: 0, fifths: X.fifthsOf(song.key || 0, scale), minor: X.minorish(scale), scale, key: song.key || 0 }], marks, parts, end: (to - from) / 4, left,
    ...(Math.abs(moved) > 1e-9 ? { tuned: moved } : {}) }; // (tuned: how far its keys are moved from where the tuning alone has them, in semitones)
};
root.S88Score = X; if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
