// STELLATE 85's sound and song, with no screen in it (docs/STELLATE-85.md). Four tracks: CHIP, FM, SPEECH and DRUMS. A sound is
// eight digits 0..F, one a control (DRUMS: one a pad), so a sound can be read out, typed and compared. This file turns digits into the
// engine's own patches (CHIP, section 63; FM operators; the singer's RESON throat; a kit of CHIP pads), a piece into a song the engine plays,
// and a piece into four ordinary tracks (KEEP). ui/stellate-85.js is its page. Defines window.S88S85.
//   a piece      { v: 1, name, bpm, tracks: [{ code, level 0..15, mute }] x 4, pats: [{ len, notes: [[chip], [fm], [speech], [drums]] }], chain: [pattern ...] }
//   a note       { s: step, n: key (DRUMS: pad 0..7), l: steps, a: 1 loud, w: its syllable (SPEECH) }
'use strict';
(function (root) {
const D = {};
const M = () => root.S88;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const HEX = '0123456789ABCDEF';
D.HEX = HEX;
D.LENS = [16, 32, 48, 64];
D.MAX_PATS = 16; D.MAX_CHAIN = 64; D.NAME_MAX = 20;

// ---------------------------------------------------------------- the tables the digits choose from
// CHIP's waves: a chip voice, its first width (0..3), and for a drawn wave the four that WIDTH steps through, dull to bright
const levels = f => Array.from({ length: 32 }, (_, i) => clamp(Math.round(7.5 + 7.5 * f(i / 32)), 0, 15));
const sum = (...a) => t => { let y = 0, m = 0; for (const [k, g] of a) { y += g * Math.sin(2 * Math.PI * k * t); m += Math.abs(g); } return y / (m * 0.8); };
const four = f => [0, 1, 2, 3].map(k => levels(t => clamp(f(t, k), -1, 1)));
const WAVES = [
  ['THIN PULSE', 1, 0], ['QUARTER PULSE', 1, 1], ['SQUARE', 1, 2], ['TRIANGLE', 2, 0],
  ['SAW', 3, 3, four((t, k) => k === 3 ? 1 - 2 * t : sum(...Array.from({ length: 1 + 2 * k }, (_, i) => [i + 1, 1 / (i + 1)]))(t))],
  ['SINE', 3, 0, four((t, k) => Math.sin(2 * Math.PI * t) * (1 + k * 0.7))],
  ['ORGAN', 3, 1, four((t, k) => sum([1, 1], [2, 0.7], [4, 0.25 * k], [8, 0.2 * k])(t))],
  ['HOLLOW', 3, 1, four((t, k) => sum([1, 1], [3, 0.3 + 0.2 * k], [5, 0.2 * k], [7, 0.12 * k])(t))],
  ['BELL', 3, 2, four((t, k) => sum([1, 1], [3, 0.2 * k], [7, 0.5], [11, 0.2 * k])(t))],
  ['REED', 3, 2, four((t, k) => (t < 0.18 + 0.1 * k ? Math.sin(Math.PI * t / (0.18 + 0.1 * k)) * 2 - 1 : -1 + 0.5 * Math.abs(Math.sin(2 * Math.PI * (2 + k) * t))))],
  ['GLASS', 3, 1, four((t, k) => sum([2, 1], [5, 0.5], [9, 0.25 * k])(t))],
  ['MOUTH', 3, 0, four((t, k) => sum([1, 0.6], [2 + 2 * k, 1], [3 + 2 * k, 0.7])(t))],
  ['STAIRS', 3, 1, four((t, k) => Math.floor(t * (3 + k)) / (2 + k) * 2 - 1)],
  ['BUZZ', 5, 0], ['HISS', 4, 0], ['METAL', 4, 0],
];
// a table's values, each held so many ticks (60 a second), from where it goes round
const held = (list, ticks) => list.flatMap(v => Array(ticks).fill(v));
const ARPS = [['OFF', []], ['OCTAVE', [0, 12], 3], ['FIFTH', [0, 7], 3], ['MAJOR', [0, 4, 7], 2], ['MINOR', [0, 3, 7], 2], ['MAJOR 7', [0, 4, 7, 11], 2], ['MINOR 7', [0, 3, 7, 10], 2], ['SUS', [0, 5, 7], 2],
  ['DIMINISHED', [0, 3, 6, 9], 2], ['BIG MAJOR', [0, 4, 7, 12, 16, 12, 7, 4], 2], ['BIG MINOR', [0, 3, 7, 12, 15, 12, 7, 3], 2], ['TWO OCTAVES', [0, 12, 24, 12], 2], ['FLICK UP', [12, 0], 2, -1], ['FLICK DOWN', [-12, 0], 3, -1], ['SLOW MAJOR', [0, 4, 7], 6], ['SLOW MINOR', [0, 3, 7], 6]];
const WIDTHS = [['HOLD', [0]], ['SNAP', [2, 1, 0], 2, -1], ['OPEN', [0, 1, 2, 3], 6, -1], ['CLOSE', [3, 2, 1, 0], 6, -1], ['SWAY', [0, 1, 2, 1], 12], ['SWEEP', [0, 1, 2, 3, 2, 1], 8], ['FAST SWEEP', [0, 1, 2, 3, 2, 1], 3], ['BUBBLE', [0, 2], 3],
  ['FLUTTER', [0, 1], 1], ['TRILL', [0, 3], 2], ['TAP', [3, 0], 1, -1], ['TWO TAPS', [2, 0, 2, 0], 4, -1], ['CLIMB', [0, 1, 2, 3], 4], ['FALL', [3, 2, 1, 0], 4], ['LATE SWAY', [0, 0, 0, 0, 1, 2, 1], 8, 'tail'], ['SHUFFLE', [0, 2, 1, 3, 1, 0, 3, 2], 5]];
const vib = (cents, n) => Array.from({ length: n }, (_, i) => Math.round(cents * Math.sin(2 * Math.PI * i / n)));
// MOVE: cents from the note a tick, and the point it goes round from (null: the last value stays)
const MOVES = [['STILL', [0]], ['VIBRATO', vib(18, 10), 0], ['WIDE VIBRATO', vib(45, 10), 0], ['LATE VIBRATO', Array(20).fill(0).concat(vib(28, 10)), 20], ['TREMBLE', vib(30, 4), 0], ['SIREN', vib(250, 40), 0], ['SCOOP', [-200, -150, -100, -50, 0]], ['LEAP', [-1200, -800, -400, 0]],
  ['DROP', [1200, 700, 300, 100, 0]], ['LONG DROP', Array.from({ length: 40 }, (_, i) => -60 * i)], ['KICK', Array.from({ length: 24 }, (_, i) => Math.round(2400 * Math.exp(-i / 3.5)))], ['ZAP', Array.from({ length: 16 }, (_, i) => 3600 - 300 * i)], ['RISE', Array.from({ length: 48 }, (_, i) => 25 * i)], ['WARBLE', [100, -100], 0], ['SIGH', Array.from({ length: 36 }, (_, i) => i < 20 ? 0 : -12 * (i - 20))], ['SOUR', [22]]];
const RELEASE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 11, 12, 12, 13];
// FM: whole or half ratios (an index in M.RATIOS), [carrier, modulator] a pair; two pairs are four operators; STACK is a row
const R = r => M().RATIOS.indexOf(r);
const RATIOS = [['1:1', 1, 1], ['1:2', 1, 2], ['1:3', 1, 3], ['1:4', 1, 4], ['2:1', 2, 1], ['1:7', 1, 7], ['1:11', 1, 11], ['1:14', 1, 14], ['1:1 + 1:1', 1, 1, 1, 1], ['1:1 + 2:1', 1, 1, 2, 1], ['1:1 + 1:14', 1, 1, 1, 14], ['1:2 + 3:1', 1, 2, 3, 1], ['1:3.5 + 2:7', 1, 3.5, 2, 7], ['0.5:1 + 1:3', 0.5, 1, 1, 3], ['1:1:2:3 STACK', 1, 1, 2, 3, 1], ['1:2.5 + 4:9', 1, 2.5, 4, 9]];
const DEPTH = [0, 10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 72, 80, 90, 102, 116];
const MS = [2, 5, 9, 15, 24, 36, 55, 80, 120, 170, 240, 340, 480, 700, 1000, 1500];
const FALL = [30, 50, 75, 110, 160, 230, 320, 450, 620, 850, 1200, 1700, 2400, 3400, 4800, 7000];
// SPEECH: a voice of the engine's and its throat
const VOICES = [['ROBOT', 4], ['MAN', 1], ['WOMAN', 2], ['CHILD', 6], ['GIANT', 9], ['MOUSE', 10], ['WHISPER', 5], ['ELDER', 7], ['MONK', 12], ['HIGH', 3], ['LOW', 0], ['GOBLIN', 15], ['GHOST', 13], ['DIVA', 11], ['SHOUTER', 21], ['BEAST', 32]];
// TUNE: how the voice takes its note. [style 8 FLAT talk, 9 TALK, 1 sings; scoop, slide, vibrato]
const TUNES = [['FLAT TALK', 8, 0, 0, 0], ['TALK', 9, 0, 0, 0], ['STEPPED', 1, 0, 0, 0], ['SLIDING', 1, 0, 60, 0], ['LONG SLIDE', 1, 0, 100, 0], ['SCOOP', 1, 50, 30, 0], ['DEEP SCOOP', 1, 100, 40, 0], ['SING', 1, 15, 40, 25], ['SING WIDE', 1, 20, 50, 50], ['OPERA', 1, 30, 60, 80], ['WAVER', 1, 0, 0, 100], ['STEPS, WAVER', 1, 0, 0, 40],
  ['OCTAVES', 1, 0, 0, 0, 1], ['FIFTHS', 1, 0, 0, 0, 2], ['CHOIR', 1, 15, 40, 25, 0], ['CROWD TALK', 9, 0, 0, 0, 0]];

// DRUMS: eight pads of CHIP voices. A digit is one of four kinds and one of four lengths (ms). A kind: [name, key, tone (an
// index in WAVES, or -1), its level, the noise's level, its ratio to the key, its colour (0 hiss, 1 metal), cents a tick, bursts]
const fall = (from, n, by) => Array.from({ length: n }, (_, i) => Math.round(from * Math.exp(-i / by))).concat(0), slide = (n, by) => Array.from({ length: n }, (_, i) => -by * i);
const PADS = [
  ['KICK', [90, 160, 280, 480], [['THUD', 33, 3, 100, 0, 1, 0, fall(2600, 14, 2.5)], ['KNOCK', 36, 2, 90, 25, 8, 0, fall(3000, 10, 1.8)], ['BOOM', 29, 5, 100, 0, 1, 0, fall(3400, 24, 4)], ['CRUNCH', 33, 3, 100, 60, 4, 0, fall(2400, 14, 3)]]],
  ['SNARE', [70, 120, 200, 340], [['CRACK', 54, 3, 80, 85, 4, 0, fall(900, 8, 2)], ['FIZZ', 60, -1, 0, 100, 3, 0, [0]], ['WOOD', 57, 2, 60, 65, 4, 0, fall(700, 6, 1.5)], ['STEEL', 60, 3, 60, 85, 5, 1, fall(500, 8, 2)]]],
  ['CLAP', [90, 150, 240, 400], [['HANDS', 60, -1, 0, 100, 4, 0, [0], 3], ['TIGHT', 76, -1, 0, 100, 4, 0, [0], 2], ['CROWD', 60, -1, 0, 100, 3, 0, [0], 5], ['SNAP', 84, 2, 45, 85, 4, 0, fall(1200, 4, 1), 1]]],
  ['HAT', [25, 45, 75, 120], [['TICK', 96, -1, 0, 100, 8, 0, [0]], ['TIN', 84, -1, 0, 100, 6, 1, [0]], ['SHAKE', 90, -1, 0, 100, 6, 0, [0], 2], ['BIT', 103, 1, 80, 30, 4, 0, [0, 700]]]],
  ['OPEN HAT', [150, 260, 420, 700], [['TICK', 96, -1, 0, 100, 8, 0, [0]], ['TIN', 84, -1, 0, 100, 6, 1, [0]], ['SHAKE', 90, -1, 0, 100, 6, 0, [0], 3], ['BIT', 103, 1, 60, 60, 4, 0, [0, 700, 300, 1100]]]],
  ['TOM', [130, 220, 360, 600], [['LOW', 41, 3, 100, 12, 8, 0, slide(30, 22)], ['MIDDLE', 48, 3, 100, 12, 8, 0, slide(30, 22)], ['HIGH', 55, 3, 100, 12, 8, 0, slide(30, 22)], ['SQUARE', 48, 2, 90, 0, 1, 0, slide(30, 40)]]],
  ['CRASH', [500, 900, 1500, 2600], [['WASH', 72, -1, 0, 100, 4, 0, [0]], ['STEEL', 79, -1, 0, 100, 5, 1, [0]], ['SPLASH', 96, -1, 0, 100, 8, 0, [0], 2], ['ROCKET', 60, -1, 0, 100, 4, 0, [0].concat(slide(30, 60))]]],
  ['BLIP', [40, 80, 160, 320], [['BLOCK', 84, 2, 100, 0, 1, 0, fall(500, 3, 1)], ['BELL', 80, 1, 100, 0, 1, 0, [0, 700]], ['LASER', 96, 2, 90, 0, 1, 0, slide(24, 200)], ['COIN', 83, 2, 100, 0, 1, 0, [0, 0, 0, 0, 500]]]],
];
D.PADS = PADS.map(p => p[0]);

const amount = i => String(i);
const named = list => i => list[i][0];
const ms = v => v < 1000 ? Math.round(v) + ' ms' : (v / 1000).toFixed(1) + ' s';
const ticks = list => i => ms(list[i] * 1000 / 60);
/** the four tracks: their voices, keys, and the eight controls behind the eight digits */
D.TRACKS = [
  { id: 'chip', name: 'CHIP', voices: 4, lo: 24, hi: 95, controls: [['WAVE', named(WAVES)], ['WIDTH', named(WIDTHS)], ['ARP', named(ARPS)], ['MOVE', named(MOVES)], ['ATTACK', i => ms(MS[i])], ['DECAY', i => ms(FALL[i])], ['SUSTAIN', amount], ['RELEASE', i => ms(FALL[i])]] },
  { id: 'fm', name: 'FM', voices: 4, lo: 24, hi: 95, controls: [['RATIO', named(RATIOS)], ['DEPTH', amount], ['BITE', i => ms(FALL[i])], ['FEEDBACK', amount], ['ATTACK', i => ms(MS[i])], ['DECAY', i => ms(FALL[i])], ['SUSTAIN', amount], ['RELEASE', i => ms(FALL[i])]] },
  { id: 'speech', name: 'SPEECH', voices: 2, lo: 36, hi: 83, controls: [['VOICE', named(VOICES)], ['SIZE', i => Math.round(60 + 5.34 * i) + ' %'], ['SPEED', i => Math.round(60 + 10 * i) + ' %'], ['TUNE', named(TUNES)], ['BREATH', amount], ['GROWL', amount], ['BUZZ', amount], ['RELEASE', ticks(RELEASE)]] },
  { id: 'drums', name: 'DRUMS', voices: 4, lo: 0, hi: 7, controls: PADS.map(([name, lens, kinds]) => [name, i => kinds[i >> 2][0] + ' ' + ms(lens[i & 3])]) },
];

// ---------------------------------------------------------------- the sounds that come with it
D.SOUNDS = [
  [['LEAD', '14031873'], ['BASS', '200006A2'], ['CHORDS', '13001971'], ['MINOR ARP', '10A00992'], ['MAJOR ARP', '10900992'], ['PLUCK', '01000703'], ['ORGAN', '600020F2'], ['FLUTE', '500348C4'], ['BELL', '81000B08'], ['REED', '94022AA3'], ['MOUTH', 'B50239B3'], ['BUZZ BASS', 'D0000983'], ['LASER', '200B0702'], ['DRUM', '300A0602'], ['SIREN', '24053AA6'], ['GAME', '27C00813'], ['SHIMMER', 'A5106BA9'], ['METAL', 'F0000704']],
  [['BASS', '06502954'], ['ELECTRIC KEYS', 'A4702B46'], ['BELL', 'C7D01D0C'], ['BRASS', '08C46AA5'], ['CLAV', '27404803'], ['MALLET', '35300A06'], ['ORGAN', '93F000F4'], ['GLASS PAD', 'B5E0AEBC'], ['SOLID BASS', 'D7612A73'], ['LEAD', '15E646C6'], ['GONG', 'FAE22F0E'], ['KICK', '0B000500'], ['WOOD', '54100602'], ['GROWL', 'E9C839A5'], ['HARP', '92601C09']],
  [['ROBOT', '08400084'], ['ANNOUNCER', '18810003'], ['TALKER', '27810003'], ['SINGER', '27470005'], ['GIANT', '4F200233'], ['MOUSE', '50820002'], ['WHISPER', '6881F004'], ['GHOST', 'C9378007'], ['MONK', '8B240126'], ['GOBLIN', 'B2814843'], ['OPERA', 'D8490007'], ['BEAST', 'FE210C65'], ['OCTAVE ROBOT', '084C0084'], ['CHOIR', '274E0008'], ['ALARM', '34A60042']],
  [['PLAIN KIT', '11111111'], ['BIG KIT', '3B2222A1'], ['SMALL KIT', '04400404'], ['TIN KIT', '58455559'], ['BIT KIT', '490CC0DE'], ['CRUNCH', 'DD95552E'], ['DEEP', '9A11069D'], ['PAPER', '05489488'], ['WOOD SHOP', '4849980B'], ['ARCADE', '6E4DDEDD'], ['CROWD', '229116A5'], ['SPACE', 'BF7A6BFB']],
].map(list => list.map(([name, code]) => ({ name, code: code.replace(/ /g, '') })));
D.isCode = c => /^[0-9A-F]{8}$/.test(c);
D.digits = code => [...(D.isCode(code) ? code : '00000000')].map(c => HEX.indexOf(c));
D.withDigit = (code, i, v) => code.slice(0, i) + HEX[clamp(Math.round(v), 0, 15)] + code.slice(i + 1);
D.soundName = (t, code) => (D.SOUNDS[t].find(s => s.code === code) || { name: '' }).name;
/** a sound by its name on that track, or its digits */
D.codeOf = (t, x) => { const s = String(x || '').toUpperCase().trim(), hit = D.SOUNDS[t].find(q => q.name === s); return hit ? hit.code : D.isCode(s.replace(/[ -]/g, '')) ? s.replace(/[ -]/g, '') : D.SOUNDS[t][0].code; };

// ---------------------------------------------------------------- digits to the engine's patches
const macro = (v, loop, rel) => { const o = { v: v.slice(0, 64) }; if (loop != null && loop >= 0) o.loop = loop; if (rel != null && rel >= 0) o.rel = rel; return o; };
const table = ([, list, n = 1, loop = 0]) => { const v = held(list, n); return macro(v, loop === 'tail' ? 4 * n : loop); };
// the singer's 4-bit volume: full while the key is down, then off, a value a tick
const letGo = r => { const off = RELEASE[r], v = [15]; for (let i = 1; i <= off; ++i) v.push(Math.round(15 * (1 - i / (off + 1)))); v.push(0); return macro(v, -1, 0); };
// an operator's level: at most twelve steps down to where it holds (section 64's points, each held, then dropped)
function steps(a, d, s, r, n = 11) {
  const top = 100, floor = Math.max(1, s), pts = [[a, top, 0]];
  for (let i = 1; i <= n; ++i) pts.push([d / n, i === n ? s : Math.round(1000 * top * Math.pow(floor / top, i / n)) / 1000, -100]);
  return { a, d, s, r, pts, sus: n, ls: -1, le: -1, loop: 'NONE', inv: 0 };
}
const BASE = { filter: 0, cut: 127, res: 0, slop: 0, width: 0, bits: 8, law: 0, accent: 50 };
function chipPatch(q, name) {
  const m = M(), [, voice, first, waves] = WAVES[q[0]], w = WIDTHS[q[1]], sus = Math.round(q[6] / 15 * 100);
  const duty = Object.assign([], w); duty[1] = w[1].map(x => (x + first) & 3);
  const chip = { rate: 1, sync: 6, clock: 1, mix: 0, blep: 0, voice: [voice, 4, 0, 0], buzz: 0, ratio: 1, sq: 50, semi: 0, wram: waves || [levels(t => Math.sin(2 * Math.PI * t))],
    vol: { v: [] }, duty: table(duty), noise: { v: [] }, pitch: Object.assign(macro(MOVES[q[3]][1], MOVES[q[3]][2]), { mode: 1 }), arp: ARPS[q[2]][1].length ? table(ARPS[q[2]]) : { v: [] } };
  if (q[0] === 15) chip.noise = { v: [2] };
  if (voice === 5) chip.duty = macro(held([0, 1, 2, 3].map(x => w[1][x % w[1].length] & 3), w[2] || 1), w[3] == null ? 0 : -1);
  return m.patch({ ...BASE, name, algo: 11, rate: 1, level: 90, gain: D.TRIM.chip[q[0]], chip,
    ops: [m.op({ type: 'OSC', wave: 0, ratio: R(1), level: 100, vel: 0, env: steps(MS[q[4]], FALL[q[5]], sus, FALL[q[7]]) })] });
}
/** pad k of a kit: a tone, a noise, or both, that falls and is gone; the two hats cut each other off */
function padPatch(k, digit) {
  const m = M(), [pad, lens, kinds] = PADS[k], kind = digit >> 2, [name, note, tone, tl, nl, ratio, metal, cents, bursts = 1] = kinds[kind], d = lens[digit & 3], [, voice, w, waves] = WAVES[Math.max(0, tone)];
  const env = len => { const e = steps(0, len, 0, 30, bursts > 1 ? 7 : 11); for (let i = 1; i < bursts; ++i) e.pts.unshift([0, 100, 0], [10, 10, 0]); e.sus = e.pts.length - 1; return e; };
  const chip = { rate: 1, sync: 6, clock: 1, mix: 0, blep: 0, voice: [voice, 4, 0, 0], buzz: 0, ratio: 1, sq: 50, semi: 0, wram: waves || [levels(t => Math.sin(2 * Math.PI * t))],
    vol: { v: [] }, duty: { v: [w] }, noise: metal ? { v: [2] } : { v: [] }, pitch: Object.assign(macro(cents), { mode: 1 }), arp: { v: [] } };
  return m.patch({ ...BASE, name: pad + ' ' + name, note, choke: k === 3 || k === 4 ? 1 : 0, algo: 11, rate: 1, level: Math.min(127, Math.round(90 * Math.pow(10, D.TRIM.drums[k][kind] / 20))), chip, // (a pad's own level: the engine takes a patch's gain for a whole track only)
    ops: [m.op(tl ? { type: 'OSC', wave: 0, ratio: R(1), level: tl, vel: 0, env: env(d) } : { type: 'OFF' }), m.op(nl ? { type: 'OSC', wave: 0, ratio: R(ratio), level: nl, vel: 0, env: env(tl ? d * 0.7 : d) } : { type: 'OFF' })] });
}
/** a kit's eight patches */
D.kit = code => D.digits(code).map((v, k) => padPatch(k, v));
function fmPatch(q, name) {
  const m = M(), [, c1, m1, c2, m2, stack] = RATIOS[q[0]], sus = Math.round(q[6] / 15 * 100), d = DEPTH[q[1]], bite = FALL[q[2]];
  const carrier = steps(MS[q[4]], FALL[q[5]], sus, FALL[q[7]]), mod = steps(0, bite, 25, FALL[q[7]]);
  const op = (ratio, level, env, fb = 0) => m.op({ type: 'FM', ratio: R(ratio), level, vel: 0, fb, env });
  const fb = Math.round(q[3] / 15 * 90), off = m.op({ type: 'OFF' });
  const ops = stack ? [op(m2, d * 0.7, mod, fb), op(c2, d * 0.7, mod), op(m1, d, mod), op(c1, 100, carrier)]
    : [op(m1, d, mod, fb), op(c1, c2 ? 80 : 100, carrier), c2 ? op(m2, d * 0.8, mod) : off, c2 ? op(c2, 70, carrier) : off];
  return m.patch({ ...BASE, name, algo: stack ? 0 : 2, rate: 2, level: 90, gain: D.TRIM.fm[q[0]], ops });
}
function speechPatch(q, name) {
  const m = M(), [, style, scoop, legato, vibrato, harmony] = TUNES[q[3]], choir = harmony != null ? 2 : 1;
  const env = { a: 2, d: 100, s: 100, r: 60 + RELEASE[q[7]] * 1000 / 60 };
  return m.patch({ ...BASE, name, algo: 11, rate: 3, level: 100, gain: D.TRIM.speech[q[0]], glide: legato ? legato : 0, glideMode: legato ? 1 : 0,
    speech: { rate: 60 + 10 * q[2], size: Math.round(60 + 5.34 * q[1]), vib: vibrato, glide: legato },
    chip: { rate: 1, sync: 6, clock: 0, mix: 0, voice: [0, 0, 0, 0], vol: letGo(q[7]), arp: { v: [] }, pitch: { v: [] }, duty: { v: [] }, noise: { v: [] } },
    ops: [m.op({ type: 'VOICE', engine: 0, voiceType: VOICES[q[0]][1], style, choir, harmony: harmony || 0, level: 100, vel: 0, breath: q[4] / 15 * 100, growl: q[5] / 15 * 100, rd: 1.6 - q[6] / 15 * 1.3, effort: 45 + q[6] * 2,
      scoop, overshoot: 0, legato, vibDelay: vibrato > 90 ? 0 : 200, vibRate: 6, diction: 100, scatter: harmony === 0 ? 40 : 0, spread: harmony === 0 ? 30 : 0, stage: 0, env })] });
}
// the loudness of each wave, ratio and voice, evened (dB; measured with a K-weighted meter on a held note)
D.TRIM = { chip: [-5.2, -7.4, -8.5, -4, -4.1, -5.2, -2.6, -3.2, -3, -4.3, -4.3, -2.6, -6, -1.8, -10, -5.1], fm: [-2.2, -6.5, -5.4, -5.7, -4.7, -6.4, -6.7, -6.5, -5.5, -5.1, -5.9, -7.7, -6.4, -6.1, -4.1, -6.2],
  speech: [-10.1, -7.7, -6.8, -7.8, -6.2, -10.7, 0, -8.2, -7.8, -8.1, -7.2, -8.2, -7.3, -9, -10.7, -9.3],
  drums: [[3, 0.8, 3.2, -1.8], [-3.7, -0.5, -2.4, -3.7], [-1.1, -1, -1.1, -3.7], [-5.7, -5.7, -6, -7], [-7.1, -8.6, -7.1, -10.1], [0.3, 0.2, 0, 0], [-4.1, -6.4, -4.2, -4.5], [-3.3, -6.7, -3.3, -3.5]] }; // (DRUMS: by peak, each pad at its place in a kit)
D.patch = (t, code, name) => [chipPatch, fmPatch, speechPatch][t](D.digits(code), String(name || D.soundName(t, code) || code).slice(0, 24));

// ---------------------------------------------------------------- a piece
D.blankPattern = (len = 16) => ({ len, notes: [[], [], [], []] });
D.blank = () => ({ v: 1, name: 'NEW PIECE', bpm: 120, tracks: [0, 1, 2, 3].map(t => ({ code: D.SOUNDS[t][0].code, level: 12, mute: 0 })), pats: [D.blankPattern()], chain: [0] });
const whole = (v, lo, hi, def) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(Math.round(+v), lo, hi) : def;
/** any object made a whole piece: what a song or a script holds may be older, or wrong */
D.clean = x => {
  const p = D.blank(); if (!x || typeof x !== 'object') return p;
  p.name = String(x.name || p.name).toUpperCase().slice(0, D.NAME_MAX); p.bpm = whole(x.bpm, 40, 240, 120);
  p.tracks = p.tracks.map((d, t) => { const q = (x.tracks || [])[t] || {}; return { code: D.codeOf(t, q.code), level: whole(q.level, 0, 15, 12), mute: q.mute ? 1 : 0 }; });
  const pats = (Array.isArray(x.pats) ? x.pats : []).slice(0, D.MAX_PATS).map(q => {
    const len = D.LENS.includes(+(q && q.len)) ? +q.len : 16, out = D.blankPattern(len);
    const all = [0, 1, 2, 3].map(t => (Array.isArray(q && q.notes && q.notes[t]) ? q.notes[t] : []).filter(n => n && typeof n === 'object'));
    // (a piece from before DRUMS had its hits, h, on CHIP: a kick, a snare, a crash or a hat, by the key)
    all[3] = all[3].concat(all[0].filter(n => n.h).map(n => ({ ...n, n: n.n < 50 ? 0 : n.n < 75 ? 1 : n.n < 90 ? 6 : 3 }))); all[0] = all[0].filter(n => !n.h);
    out.notes = all.map((list, t) => D.fit(t, list, len));
    return out; });
  if (pats.length) p.pats = pats;
  const chain = (Array.isArray(x.chain) ? x.chain : []).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < p.pats.length).slice(0, D.MAX_CHAIN);
  p.chain = chain.length ? chain : [0];
  return p;
};
/** notes a track can hold: inside its keys and the pattern, one a key at a time, no more at once than it has voices */
D.fit = (t, notes, len) => {
  const T = D.TRACKS[t], out = [];
  for (const q of notes) {
    const s = whole(q.s, 0, 255, -1), n = whole(q.n, 0, 127, -1); if (s < 0 || s >= len || n < T.lo || n > T.hi) continue;
    const o = { s, n, l: t === 3 ? 1 : clamp(whole(q.l, 1, 256, 1), 1, len - s) }; if (q.a) o.a = 1;
    if (t === 2 && typeof q.w === 'string' && q.w.trim()) o.w = q.w.trim().slice(0, 24);
    if (D.room(t, out, o)) out.push(o);
  }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
};
const meets = (a, b) => a.s < b.s + b.l && b.s < a.s + a.l;
D.meets = meets;
/** may note o join these? not on a key already down there, nor past the track's voices at any step */
D.room = (t, notes, o) => {
  if (notes.some(q => q !== o && q.n === o.n && meets(q, o))) return false;
  const near = notes.filter(q => q !== o && meets(q, o));
  for (let s = o.s; s < o.s + o.l; ++s) if (near.filter(q => q.s <= s && s < q.s + q.l).length >= D.TRACKS[t].voices) return false;
  return true;
};
D.empty = p => p.notes.every(n => !n.length);
D.letter = i => 'ABCDEFGHIJKLMNOP'[i];
/** the steps a chain lasts, and where each entry starts */
D.starts = p => { let at = 0; return p.chain.map(i => { const s = at; at += p.pats[i].len; return s; }); };

// ---------------------------------------------------------------- the words
// onsets in order (a chord is one), each { s, notes }
D.onsets = notes => { const by = new Map(); for (const q of notes) by.set(q.s, (by.get(q.s) || []).concat(q)); return [...by.keys()].sort((a, b) => a - b).map(s => ({ s, notes: by.get(s) })); };
const wordOf = g => (g.notes.find(q => q.w) || {}).w || '';
/** the line under the notes, as typed: syllables of one word joined by hyphens */
D.line = notes => D.onsets(notes).map(g => wordOf(g) || '-').join(' ').replace(/(\S)- (?=[^-])/g, '$1-').replace(/( -)+$/, '');
/** syllables (each may end in a hyphen; '-' holds the vowel, '_' breathes) laid on the notes, one a note or chord */
D.setWords = (notes, syl) => { const out = notes.map(q => { const o = { ...q }; delete o.w; return o; }); D.onsets(out).forEach((g, i) => { if (syl[i]) g.notes.forEach(q => { q.w = syl[i].slice(0, 24); }); }); return out; };
/** typed text cut where the writer cut it: at spaces and hyphens */
D.tokens = text => String(text || '').trim().split(/\s+/).filter(Boolean).flatMap(w => /^(-+|_|\/.*\/)$/.test(w) ? [w[0] === '-' ? '-' : w] : w.split(/(?<=[^-]-)(?=[^-])/));

// ---------------------------------------------------------------- the engine's song
const VOLUME = i => i ? Math.round(100 * Math.pow(10, -(15 - i) * 1.5 / 20)) : 0; // (16 steps, a decibel and a half each)
D.volumeOf = VOLUME;
const engineNote = (t, q) => M().note(Object.assign({ s: q.s, n: q.n, l: q.l, v: 100 }, q.a ? { a: 1 } : {}, t === 2 && q.w ? { w: q.w } : {}));
/** the piece's four as ordinary tracks, at place `base` of a song: every pattern, the 8-bit converter */
D.tracks = (p, E, base = 0) => D.TRACKS.map((T, t) => {
  const m = M(), x = p.tracks[t], tr = m.newTrack(base + t, { name: T.name + ' 85', follow: 'OFF', ...(t === 3 ? { mode: 3, kit: D.kit(x.code) } : { mode: 0, patch: D.patch(t, x.code) }) });
  tr.dac = '8-BIT'; tr.level = VOLUME(x.level); tr.mute = x.mute ? 1 : 0; tr.pan = 0; tr.sends = [0, 0, 0]; tr.inserts = []; tr.color = ['SKY', 'YELLOW', 'PINK', 'GREEN'][t]; tr.cur = 0;
  if (t === 2) tr.lang = 'EN';
  tr.patterns = p.pats.map((q, i) => { const o = m.newPattern(D.letter(i), q.len); o.notes = q.notes[t].map(n => engineNote(t, n)); return E ? E.pattern3(o) : o; });
  return tr;
});
/** the piece alone, a scene a pattern and a section a place in the chain */
D.song = (p, E, only) => {
  const m = M(), g = m.initSong(4), pats = p.pats;
  const scene = (i, k) => ({ id: 's' + (k + 1), name: 'PATTERN ' + D.letter(i), color: 't' + (i % 8), pats: [i, i, i, i] });
  const scenes = pats.map((_, i) => scene(i, i)), chain = only == null ? p.chain : [only];
  return Object.assign(g, { name: p.name, bpm: p.bpm, swing: 50, scale: 'CHROMATIC', fx: g.fx.map(f => Object.assign(f, { type: 'OFF', ret: 0 })), tracks: D.tracks(p, E), scenes, curScene: chain[0],
    sections: chain.map(i => ({ scene: 's' + (i + 1), bars: pats[i].len / 16, repeat: 1 })), master: 85,
    mix: Object.assign(m.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, consoleOn: 0, monoBass: 0, limiter: 1, ceiling: -1 }) });
};
/** a new main song of it */
D.newSong = (p, E) => { const g = D.song(p, E); g.id = M().newId(); return g; };
/** ops that add its tracks to the open song (one undo step), or { error }. The scene shown plays pattern `at`; the others leave them silent */
D.keep = (p, song, O, E, at = 0) => {
  const max = M().MAX_TRACKS || 8, n = song.tracks.length;
  if (n + 4 > max) return { full: true, error: S88L10n.t('ui-stellate-85-voices-it-needs-four-free-tracks-your-error', { value: String((max - n)) }) };
  const ops = D.tracks(p, E, n).map((tr, k) => { tr.cur = at; tr.midiCh = Math.min(16, n + k + 1); return O.insert(['tracks'], n + k, tr); });
  song.scenes.forEach((sc, k) => { const on = k === (song.curScene || 0) ? at : -1; ops.push(O.set(['scenes', k, 'pats'], Array.from({ length: n }, (_, t) => sc.pats[t] ?? -1).concat([on, on, on, on]))); });
  return { ops };
};

if (typeof module !== 'undefined' && module.exports) module.exports = D;
root.S88S85 = D;
})(typeof window !== 'undefined' ? window : globalThis);
