// AN ICON FOR EACH KIND OF SYNTH, as one line drawing (24 x 24, ui/kit/plain.js icon): what makes the sound, not what the track
// is called. A curve is the sound's own, worked out. The Studio's coloured ones (T_FM ... in tools/icons/svg) are made from these
// by tools/icons/synths.mjs. A physical model has one for its family, so a violin and a bell differ. Which source counts is ui/sound-kinds.js mainOp, the loudest.
//   S88SynthIcons.of(track)        {id, name}: icon(id) draws it, name says it
//   S88SynthIcons.ofPatch(patch)   the same for a sound
//   S88SynthIcons.ofOp(op)         the same for one source of a sound
(function (root) {
'use strict';
const P = root.S88Plain;
const TAU = Math.PI * 2, f1 = (/** @type {number} */ v) => +v.toFixed(1);
/** a line through what F gives for 0 to 1: the sound's own curve, not a sketch of one */
const plot = (/** @type {(t: number) => number[]} */ F, n = 36) => Array.from({ length: n + 1 }, (_, i) => F(i / n)).map(([x, y], i) => (i ? 'L' : 'M') + f1(x) + ' ' + f1(y)).join('');
const wave = (/** @type {(t: number) => number} */ F, x0 = 2.5, x1 = 21.5, y = 12, a = 7, n = 36) => plot(t => [x0 + t * (x1 - x0), y - F(t) * a], n);
const ring = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => `M${f1(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, r = 1) => `M${f1(x + r)} ${y}h${f1(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${f1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${f1(2 * r - w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${f1(2 * r - h)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const bump = (/** @type {number} */ t, /** @type {number} */ c, /** @type {number} */ w) => Math.exp(-(((t - c) / w) ** 2));
const formant = (/** @type {number} */ t) => bump(t, 0.2, 0.1) + 0.72 * bump(t, 0.52, 0.09) + 0.45 * bump(t, 0.81, 0.08);
const ridge = (/** @type {number} */ y, /** @type {number} */ k) => wave(t => bump(t, 0.28 + k * 0.05, 0.1) + 0.6 * bump(t, 0.62 + k * 0.05, 0.08), 2.5, 21.5, y, 6.5);
/** the butterfly of a chaotic weather model, a few turns of it */
const butterfly = () => { let x = 1, y = 3, z = 14; const at = []; for (let i = 0; i < 2600; ++i) { const h = 0.0025, a = 10 * (y - x), b = x * (28 - z) - y, c = x * y - 8 / 3 * z; x += a * h; y += b * h; z += c * h; if (i >= 900 && i % 8 === 0) at.push([12 + x * 0.52, 23.5 - z * 0.5]); } return at.map(([u, v], i) => (i ? 'L' : 'M') + f1(u) + ' ' + f1(v)).join(''); };
const fiddle = 'M12 8c-2.900 0-4.600 1.200-4.600 3.100 0 1.700 1.500 1.800 1.500 3.100S6.500 15.800 6.500 18.200c0 2.200 2.300 3.500 5.500 3.500s5.500-1.300 5.500-3.500c0-2.400-2.400-2.700-2.400-4s1.500-1.400 1.500-3.100C16.600 9.200 14.900 8 12 8z', guitar = 'M12 9.300c-2.700 0-4.300 1.100-4.300 2.900 0 1.300.7 1.700.2 2.600-.5.800-1.900 1.300-1.900 3.400C6 20.500 8.500 21.700 12 21.700s6-1.200 6-3.500c0-2.100-1.400-2.600-1.900-3.400-.5-.9.200-1.300.2-2.600 0-1.800-1.600-2.900-4.300-2.900z';
const bell = 'M12 3c-3.600 0-5.300 2.600-5.300 6.100 0 4.400-1.300 5.700-2.700 7.400h16c-1.400-1.700-2.700-3-2.700-7.400C17.300 5.600 15.600 3 12 3z', drum = 'M3 9.500v7c0 2.200 4 3.800 9 3.800s9-1.600 9-3.800v-7', head = 'M3 9.500c0-2.100 4-3.700 9-3.700s9 1.600 9 3.700-4 3.700-9 3.700-9-1.600-9-3.700z', horn = 'M14 10c2.800 0 4.900-1.500 7.200-4.200v12.400C18.900 15.500 16.800 14 14 14z', goblet = 'M4.500 5.500c.6 5 4.500 5.500 4.500 9.500 0 2.500-1.300 4.500-1.300 6.200h8.600c0-1.700-1.300-3.700-1.300-6.200 0-4 3.900-4.500 4.500-9.500';
/** type: [what it is called, its lines, what is tinted, what is solid] @type {Record<string, [string, string, string?, string?]>} */
const T = {
  OSC: ['Oscillator', wave(t => Math.sin(t * TAU)), wave(t => Math.sin(t * TAU)) + 'V12H2.500z'],
  FM: ['FM', wave(t => Math.sin(t * TAU * 3.5 + 2.6 * Math.sin(t * TAU - 0.5)), 2.5, 21.5, 12, 7.5, 96)],
  FM4: ['Four-operator FM', 'M7 8v8M9 6.200l6 0M17 8v8', '', ''], FM6: ['Six-operator FM', '', '', ''],
  TABLE: ['Wave cube', 'M12 2.500l8.500 4.800v9.400L12 21.500l-8.500-4.800V7.300zM3.500 7.300L12 12l8.500-4.700M12 12v9.500', 'M12 2.500l8.500 4.800L12 12 3.500 7.300z'],
  PD: ['Phase distortion', wave(t => Math.sin(TAU * (t < 0.16 ? t / 0.32 : 0.5 + (t - 0.16) / 1.68))), wave(t => Math.sin(TAU * (t < 0.16 ? t / 0.32 : 0.5 + (t - 0.16) / 1.68))) + 'V12H2.500z'],
  PLUCK: ['Plucked string', 'M3 12L8.500 5.500 21 12', 'M3 12L8.500 5.500 21 12 8.500 18.500z', ring(3, 12, 1.5) + ring(21, 12, 1.5) + ring(8.5, 5.5, 1.5)],
  SAMPLE: ['Recording', box(2.5, 5, 19, 14, 2) + ring(8, 11, 2) + ring(16, 11, 2) + 'M7 19l1.200-3h7.600l1.200 3', box(2.5, 5, 19, 14, 2)],
  VOICE: ['Voice', box(8.7, 2.5, 6.6, 11.5, 3.3) + 'M5.200 11.200a6.800 6.800 0 0 0 13.600 0M12 18v3.500M8.500 21.500h7', box(8.7, 2.5, 6.6, 11.5, 3.3)],
  DRUM: ['Drum', drum + head, head], KIT: ['Drum kit', ring(12, 15.5, 6) + 'M2 7.500l6-1.500M5 6.700V21M22 7.500l-6-1.500M19 6.700V21', ring(12, 15.5, 6), ring(12, 15.5, 1.7)],
  PHYS: ['Physical model', 'M8.700 3v7.500a3.300 3.300 0 0 0 6.600 0V3M12 13.800v7.700M5 4.500c-1.300 2-1.300 4.500 0 6.500M19 4.500c1.300 2 1.300 4.500 0 6.500'],
  BOW: ['Bowed string', fiddle + 'M12 14.500V2.500M10.300 3.800h3.400M10.200 17.800h3.600', fiddle], GUITAR: ['Guitar', guitar + 'M12 14V2.500M10.500 2.500h3M9.800 19.200h4.400' + ring(12, 15.2, 1.4), guitar],
  ORGAN: ['Organ', box(3, 9.5, 3.6, 11.5, 0.8) + box(10.2, 3, 3.6, 18, 0.8) + box(17.4, 9.5, 3.6, 11.5, 0.8) + 'M6.600 21V6.500h3.600M13.800 6.500h3.600V21M3 16.500h3.600M10.200 16.500h3.600M17.400 16.500h3.600', box(3, 9.5, 3.6, 11.5, 0.8) + box(10.2, 3, 3.6, 18, 0.8) + box(17.4, 9.5, 3.6, 11.5, 0.8)],
  SQUEEZE: ['Free reed', box(2.5, 4.5, 4.2, 15, 1.2) + box(17.3, 4.5, 4.2, 15, 1.2) + 'M6.700 6l1.800 1.500 1.800-1.500 1.700 1.500L13.700 6l1.800 1.500L17.300 6M6.700 18l1.800-1.500 1.800 1.500 1.700-1.500 1.700 1.500 1.800-1.500 1.800 1.500M8.500 7.500v9M12 7.500v9M15.500 7.500v9', box(2.5, 4.5, 4.2, 15, 1.2) + box(17.3, 4.5, 4.2, 15, 1.2)],
  BELL: ['Bell', bell + 'M9.700 19.300a2.400 2.400 0 0 0 4.600 0', bell], HAND: ['Hand drum', goblet + 'M4.500 5.500c0-1.500 3.300-2.700 7.500-2.700s7.500 1.200 7.500 2.700S16.200 8.200 12 8.200 4.500 7 4.500 5.500z', goblet + 'z'],
  ADD: ['Additive', 'M2.500 21.500h19', '', [18, 9, 6, 4.5, 3.6].map((h, i) => box(3.3 + i * 3.8, 19.5 - h * 0.92, 2, f1(h * 0.92), 0.8)).join('')],
  SPECTRA: ['Spectrum', ridge(12.5, 2) + ridge(20, 0), ridge(12.5, 2) + 'z' + ridge(20, 0) + 'z'],
  VECTOR: ['Vector', 'M12 2.500L21.500 12 12 21.500 2.500 12z', 'M12 2.500L21.500 12 12 21.500 2.500 12z', ring(14.6, 9.8, 2.2)],
  SPLICE: ['Splice', 'M2.500 16V8h4.300v8H11M12 3v2.500M12 8v2.500M12 13.500V16M12 18.500V21' + wave(t => Math.sin(t * TAU), 13, 21.5, 12, 4.5, 20)],
  SHAPER: ['Waveshaper', wave(t => Math.tanh((t - 0.5) * 7), 3, 21, 12, 8.5), 'M3 11.600h18v.8H3zM11.600 3h.8v18h-.8z'],
  FORMANT: ['Formant', wave(formant, 2.5, 21.5, 20, 16, 48), wave(formant, 2.5, 21.5, 20, 16, 48) + 'z'], CHAOS: ['Chaos', butterfly()],
  PIANO: ['Piano', box(2.5, 4, 19, 16, 2) + 'M8.800 14v6M15.200 14v6', box(2.5, 4, 19, 16, 2), 'M6.900 4h3.800v10H6.900zM13.300 4h3.800v10h-3.800z'],
  WIND: ['Wind', 'M5.500 3h3.200c1.300 0 2.300 1 2.300 2.300v10.200a2.700 2.700 0 0 0 5.400 0V11.500L14.800 8h7l-1.500 3.500v4a6.700 6.700 0 0 1-13.400 0V6.500H5.500z', 'M5.500 3h3.200c1.300 0 2.300 1 2.300 2.300v10.200a2.700 2.700 0 0 0 5.400 0V11.500L14.800 8h7l-1.500 3.500v4a6.700 6.700 0 0 1-13.400 0V6.500H5.500z', ring(8.9, 9.5, 0.8) + ring(8.9, 12.2, 0.8) + ring(8.9, 14.9, 0.8)],
  FLUTE: ['Flute', 'M3.400 17.800L17.800 3.400a2 2 0 0 1 2.800 2.800L6.200 20.600a2 2 0 0 1-2.800-2.800z', 'M3.400 17.800L17.800 3.400a2 2 0 0 1 2.800 2.800L6.200 20.600a2 2 0 0 1-2.800-2.800z', ring(17, 7, 1.2) + ring(12.6, 11.4, 0.9) + ring(10.2, 13.8, 0.9) + ring(7.8, 16.2, 0.9)],
  BRASS: ['Brass', 'M2.500 10H14M14 14H7.500a2 2 0 0 1 0-4M2.500 8.700v2.600M8.700 10V6M11.200 10V6M13.700 10V6' + horn, horn],
  BUILT: ['Built instrument', ring(5.5, 12, 3) + 'M8.500 12h2.500' + box(11, 4, 10.5, 16, 2.5) + wave(t => Math.sin(t * TAU) * (1 - t * 0.5), 13.2, 19.3, 12, 3, 16), box(11, 4, 10.5, 16, 2.5), ring(5.5, 12, 1.1)],
  STRUCK: ['Struck bar', box(2.5, 9, 3.6, 12, 1.2) + box(7.9, 10.2, 3.6, 9.6, 1.2) + box(13.3, 11.4, 3.6, 7.2, 1.2) + 'M20.300 4.800l-5.800 3.900', box(2.5, 9, 3.6, 12, 1.2) + box(7.9, 10.2, 3.6, 9.6, 1.2) + box(13.3, 11.4, 3.6, 7.2, 1.2), ring(13.6, 7.2, 2)],
  NET: ['Joined parts', 'M7 6.200l9.800 1.600M6.200 7.800l1.600 8.700M9.800 18l5.700-.6M18.300 10l-.5 4.700M7.300 7.500l8.600 7.700', '', ring(5.5, 5.8, 2.6) + ring(18.6, 8, 2) + ring(17.4, 17, 2.8) + ring(8, 18.300, 2)],
  WILD: ['Shouts and machines', 'M3 9.500h4.500l9-5v15l-9-5H3zM7 14.500l1.200 5.500h2.600l-1-4.200M19.500 9.500c1.200 1.600 1.200 3.400 0 5', 'M3 9.500h4.500l9-5v15l-9-5H3z'],
  RACK: ['Rack', box(2.5, 3, 19, 18, 2) + 'M9 3v18M15 3v18M5.800 16.500c.5-7 11.500-1 12.400-8.500', box(9, 3, 6, 18, 0.1), ring(5.8, 17, 1.4) + ring(18.2, 7.5, 1.4) + ring(5.8, 7, 1) + ring(18.2, 16.5, 1)],
  STUDIO: ['Studio', 'M5 3v18M12 3v18M19 3v18', '', box(2.6, 13.5, 4.8, 3.6, 1.2) + box(9.6, 6, 4.8, 3.6, 1.2) + box(16.6, 10.5, 4.8, 3.6, 1.2)],
  AUDIO: ['Recordings', 'M3 10.500v3M6.600 7v10M10.200 9.500v5M13.800 3.500v17M17.400 7.500v9M21 10.500v3'],
};
{ // (FM's operators: rings that shape, solid ones that are heard)
  const op = (/** @type {number[][]} */ l, r = 2.3) => l.map(([x, y]) => ring(x, y, r)).join('');
  T.FM4[1] = 'M6.500 8.300v7.400M17.500 8.300v7.400M8.800 6h6.400' + op([[6.5, 6], [17.5, 6]]); T.FM4[3] = op([[6.5, 18], [17.5, 18]], 2.4);
  T.FM6[1] = 'M4.800 7.500v9M12 7.500v9M19.200 7.500v9' + op([[4.8, 5.5], [12, 5.5], [19.2, 5.5]], 2); T.FM6[3] = op([[4.8, 18.5], [12, 18.5], [19.2, 18.5]], 2.1);
}
/** the models of a type that are another instrument to look at @type {Record<string, Record<string, string[]>>} */
const FAMILY = {
  PHYS: { BOW: ['BOWED', 'SCANNED', 'VIOLIN', 'VIOLA', 'CELLO', 'ARCO BASS', 'VIOLINS', 'VIOLAS', 'CELLOS', 'BASSES', 'PIZZ VIOLINS', 'PIZZ VIOLAS', 'PIZZ CELLOS', 'PIZZ BASSES', 'VIOL', 'SARANGI', 'JINGHU', 'ERHU'], ORGAN: ['REED ORGAN', 'TONEWHEEL', 'PIPE ORGAN'], SQUEEZE: ['ACCORDION', 'HARMONICA', 'MELODICA', 'SHO', 'KHAEN'], WIND: ['REED'], FLUTE: ['JET', 'TUBE'],
    BELL: ['BELL', 'DISC', 'TRIANGLE', 'COWBELL'], STRUCK: ['BAR', 'MALLET', 'CLAVES', 'WOODBLOCK'], HAND: ['CONGA', 'BONGO', 'DAYAN', 'BAYAN', 'DJEMBE', 'FRAME DRUM', 'SHAKER', 'TAMBOURINE', 'TIMPANI', 'DARBUKA', 'CAJON'] },
  STRUCK: { PIANO: ['TINE', 'REED', 'PLUCKED REED', 'CLAV', 'HARPSICHORD', 'STAGE GRAND', 'CELESTA', 'UPRIGHT', 'GRAND'], BELL: ['CROTALES', 'CHIMES'] },
  WIND: { FLUTE: ['FLUTE', 'PICCOLO', 'RECORDER', 'PAN PIPES', 'SHAKUHACHI', 'OCARINA', 'BOTTLE', 'WHISTLE', 'NEY', 'KAVAL', 'QUENA', 'TIN WHISTLE'] },
};
if (P) for (const [k, [, lines, tint, solid]] of Object.entries(T)) P.ICONS['synth:' + k] = { lines, tint, solid };
const it = (/** @type {string} */ k) => ({ id: 'synth:' + k, name: T[k][0] });
/** @param {any} op */
function ofOp(op) {
  if (!op || !T[op.type]) return it('OSC');
  const by = FAMILY[op.type], model = by && root.S88.KINDS[op.type].models[op.wave || 0];
  return it((Object.entries(by || {}).find(([, l]) => l.includes(model)) || [op.type])[0]);
}
/** @param {any} p */
const ofPatch = p => { if (p?.instrument) return ofOp(root.S88.INSTRUMENTS[p.instrument.id]); const k = root.S88SoundKinds.mainOp(p); return k < 0 ? it('OSC') : ofOp(p.ops[k]); };
/** whether a rack, a drawn synth or a drum machine with a panel plays it. (What could not be one is seen without the files that know them) @param {any} tr */
const racked = tr => { const s = root.S88 && root.S88.song, t = s ? s.tracks.indexOf(tr) : -1; if (t < 0) return false; if (tr.mode === 3) return tr.kit.some((/** @type {any} */ q) => q?.ops?.[0]?.type === 'DRUM') && !!root.S88DrumMachines?.of(tr); return !tr.host || tr.host.id === 'rack' ? !!s.micro?.length && root.S88Racks?.rackAt(s, t) != null : false; };
/** @param {any} tr */
const of = tr => tr.mode === 4 ? it('AUDIO') : racked(tr) ? it('RACK') : tr.mode === 3 ? it('KIT') : tr.host ? it('STUDIO') : (tr.patch && (tr.patch.rack || []).length && (tr.patch.ops || []).some((/** @type {any} */ o) => o.type === 'BUILT')) ? it('RACK') : ofPatch(tr.patch);
root.S88SynthIcons = { of, ofPatch, ofOp, all: T };
})(window);
