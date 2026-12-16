// STELLATE 88 core: THE GM CARD (docs/STELLATE88.md 58): a 1991 card of samples, the 128 General MIDI programs and
// the GM drum kit (a free General MIDI set: ui/CREDITS.txt), put in and taken out as the song asks (song.machine.gm: the
// engine package's syncCards fetches it, ui/bridge.js), and a track's sound made one of its programs by number and
// name. No drawing: HI-RES draws the slot on MEMORY and the menu on SOUND; LO-RES its rows on MEMORY and SOUND.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, Host = window.S88Host;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const DRUMS = 128; // (the drum kit, after the 128 programs)

/** @returns {any} the card as the engine says it is (its programs, its drum kit), or null when it is out */
A.gmCard = () => (M.cardIn && M.cardIn('GM') ? M.cards.GM : null);
const wanted = (/** @type {CommandCtx} */ c) => !!(c.s.machine && c.s.machine.gm);
/** the program a sound plays (0..127, 128 the drum kit), from its operator A's samples; -1 when it is none of the card's
 * @param {Partial<Patch> | null | undefined} p */
A.gmProgramOf = p => {
  const o = p && p.ops && p.ops[0], g = o && o.type === 'SAMPLE' && typeof o.sample === 'string' ? o.sample : '';
  if (g === 'GM DRUMS') return DRUMS;
  const m = /^GM (\d{3}) /.exec(g);
  return m ? +m[1] - 1 : -1;
};
/** a program's name as the menu says it: '001 ACOUSTIC GRAND PIANO', 'DRUMS: STANDARD KIT' @param {number} p */
A.gmLabel = p => { const g = A.gmCard(); if (!g) return ''; if (p === DRUMS) return 'DRUMS: ' + ((g.drums || {}).name || 'STANDARD KIT'); const pr = (g.programs || [])[p]; return pr ? String(p + 1).padStart(3, '0') + ' ' + pr.name : ''; };
/** the families, eight programs each, as the card lists them: [{name, programs: [p ...]}] */
A.gmFamilies = () => { const g = A.gmCard(), out = /** @type {{ name: string, programs: number[] }[]} */ ([]); if (!g) return out;
  for (const pr of g.programs || []) { let f = out[out.length - 1]; if (!f || f.name !== pr.family) out.push(f = { name: pr.family, programs: [] }); f.programs.push(pr.p); }
  return out; };
/** the sound a track is given for program p (as Studio::gmPatch writes it for a MIDI program change): its operator A the
 * program's samples with the card's envelope, the others off, no filter, nothing routed; the rest of the sound kept
 * @param {number} p @param {Partial<Patch>} from @returns {Patch | null} */
A.gmPatch = (p, from) => {
  const g = A.gmCard(), pr = g && (p === DRUMS ? g.drums : (g.programs || [])[p]); if (!pr) return null;
  const was = M.patch(O.clone(from || {}));
  const op = M.op({ type: 'SAMPLE', sample: pr.group, rrMode: 0, slice: -1, start: 0, rev: 0, keytrack: 1, level: 100, vel: 70, unison: 1, pan: 0, ratio: 3, fine: 0, env: Object.assign({}, pr.env) });
  return M.patch(Object.assign(was, { name: (p === DRUMS ? 'GM DRUMS' : 'GM ' + pr.name).slice(0, 24), filter: 0, drive: 0, grit: 0, fenv: 0, bits: 16, rate: 0, crush: 0, age: 0,
    glide: 0, level: 90, gain: 0, panMode: 0, ops: [op, M.op({}), M.op({}), M.op({})], mod: [] }));
};
// the menu's choices: every program and the kit, after a line for a sound that is none of them
const choices = () => [{ label: 'NOT ONE OF THE CARD\'S', value: -1 }].concat(Array.from({ length: 129 }, (_, p) => ({ label: A.gmLabel(p), value: p })));

C.defs('global', [
  { id: 'machine.gm', args: {}, label: 'THE GM CARD', noIcon: 'a card: its label', on: wanted,
    tip: c => wanted(c) ? 'THE GM CARD is in: the 128 General MIDI sounds and a drum kit' : 'Put THE GM CARD in: the 128 General MIDI sounds and a drum kit',
    gen: () => ({}), run: c => {
      const on = !wanted(c);
      Host.say(on ? 'THE GM CARD: 128 SOUNDS AND A DRUM KIT' : 'THE GM CARD IS OUT: ITS SOUNDS ARE SILENT');
      return [O.set(['machine'], Object.assign({}, c.s.machine || {}, { gm: on ? 1 : 0 }))];
    } },
]);
C.defs('sound', [
  { id: 'sound.gm', args: { value: 'int' }, label: 'GM SOUND', short: 'GM', noIcon: 'a choice', requires: ['track', '!drum'],
    when: (c, a) => !!A.gmCard() && c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value <= DRUMS)),
    whyNot: c => !A.gmCard() ? (wanted(c) ? 'THE GM CARD is going in' : 'Put THE GM CARD in first (MEMORY)') : 'One of the card\'s 128 sounds, or its drum kit',
    needs: c => (A.gmCard() || wanted(c) ? null : ['machine.gm', {}]),
    tip: c => { const p = A.gmProgramOf(c.tr.patch); return p >= 0 ? 'Plays ' + A.gmLabel(p) + ' from THE GM CARD' : 'Play one of THE GM CARD\'s sounds, by number'; },
    get: c => A.gmProgramOf(c.tr.patch), opts: choices, gen: (c, r) => ({ value: rnd(r, DRUMS + 1) }),
    run: (c, a) => { const pa = A.gmPatch(a.value, c.tr.patch); if (!pa) return []; Host.say(c.tr.name + ': ' + A.gmLabel(a.value)); return [O.set(['tracks', c.t, 'patch'], pa)]; } },
]);

// ---- Universal BUILT v2 browser: all 128 GM programs + 47-zone GM Drum Kit + 7 Surreal Hybrids (no sample ROM needed)
const BUILT_GM_NAMES = [
  'ACOUSTIC GRAND PIANO','BRIGHT ACOUSTIC PIANO','ELECTRIC GRAND PIANO','HONKY-TONK PIANO','ELECTRIC PIANO 1','ELECTRIC PIANO 2','HARPSICHORD','CLAVINET',
  'CELESTA','GLOCKENSPIEL','MUSIC BOX','VIBRAPHONE','MARIMBA','XYLOPHONE','TUBULAR BELLS','DULCIMER',
  'DRAWBAR ORGAN','PERCUSSIVE ORGAN','ROCK ORGAN','CHURCH ORGAN','REED ORGAN','ACCORDION','HARMONICA','TANGO ACCORDION',
  'ACOUSTIC GUITAR NYLON','ACOUSTIC GUITAR STEEL','ELECTRIC GUITAR JAZZ','ELECTRIC GUITAR CLEAN','ELECTRIC GUITAR MUTED','OVERDRIVEN GUITAR','DISTORTION GUITAR','GUITAR HARMONICS',
  'ACOUSTIC BASS','ELECTRIC BASS FINGER','ELECTRIC BASS PICK','FRETLESS BASS','SLAP BASS 1','SLAP BASS 2','SYNTH BASS 1','SYNTH BASS 2',
  'VIOLIN','VIOLA','CELLO','CONTRABASS','TREMOLO STRINGS','PIZZICATO STRINGS','ORCHESTRAL HARP','TIMPANI',
  'STRING ENSEMBLE 1','STRING ENSEMBLE 2','SYNTH STRINGS 1','SYNTH STRINGS 2','CHOIR AAHS','VOICE OOHS','SYNTH CHOIR','ORCHESTRA HIT',
  'TRUMPET','TROMBONE','TUBA','MUTED TRUMPET','FRENCH HORN','BRASS SECTION','SYNTH BRASS 1','SYNTH BRASS 2',
  'SOPRANO SAX','ALTO SAX','TENOR SAX','BARITONE SAX','OBOE','ENGLISH HORN','BASSOON','CLARINET',
  'PICCOLO','FLUTE','RECORDER','PAN FLUTE','BLOWN BOTTLE','SHAKUHACHI','WHISTLE','OCARINA',
  'LEAD 1 SQUARE','LEAD 2 SAWTOOTH','LEAD 3 CALLIOPE','LEAD 4 CHIFF','LEAD 5 CHARANG','LEAD 6 VOICE','LEAD 7 FIFTHS','LEAD 8 BASS + LEAD',
  'PAD 1 NEW AGE','PAD 2 WARM','PAD 3 POLYSYNTH','PAD 4 CHOIR','PAD 5 BOWED','PAD 6 METALLIC','PAD 7 HALO','PAD 8 SWEEP',
  'FX 1 RAIN','FX 2 SOUNDTRACK','FX 3 CRYSTAL','FX 4 ATMOSPHERE','FX 5 BRIGHTNESS','FX 6 GOBLINS','FX 7 ECHOES','FX 8 SCI-FI',
  'SITAR','BANJO','SHAMISEN','KOTO','KALIMBA','BAGPIPE','FIDDLE','SHANAI',
  'TINKLE BELL','AGOGO','STEEL DRUMS','WOODBLOCK','TAIKO DRUM','MELODIC TOM','SYNTH DRUM','REVERSE CYMBAL',
  'GUITAR FRET NOISE','BREATH NOISE','SEASHORE','BIRD TWEET','TELEPHONE RING','HELICOPTER','APPLAUSE','GUNSHOT',
];
const BUILT_GM_FAMILIES = [
  'PIANO','CHROMATIC PERCUSSION','ORGAN','GUITAR','BASS','STRINGS','ENSEMBLE','BRASS',
  'REED','PIPE','SYNTH LEAD','SYNTH PAD','SYNTH EFFECTS','ETHNIC','PERCUSSIVE','SOUND EFFECTS',
];
const BUILT_HYBRIDS = [
  { id: 'supersaw-board', label: 'SUPERSAW SOUNDBOARD' },
  { id: 'talking-acid', label: 'TALKING ACID' },
  { id: 'bowed-fm-bell', label: 'BOWED FM BELL' },
  { id: 'sub-organ-brass', label: 'SUB ORGAN BRASS' },
  { id: 'glass-choir-pluck', label: 'GLASS CHOIR PLUCK' },
  { id: 'magnetic-rain-plate', label: 'MAGNETIC RAIN PLATE' },
  { id: 'neural-reed-synth', label: 'NEURAL REED SYNTH' },
];
/** @type {Map<string, any>} */
const builtCache = new Map();
A.builtGmFamilies = () => BUILT_GM_FAMILIES.map((name, i) => ({ name, programs: Array.from({ length: 8 }, (_, j) => i * 8 + j) }));
A.builtGmLabel = p => p === DRUMS ? 'DRUMS: 47-ZONE GM KIT (BUILT)' : (BUILT_GM_NAMES[p] ? String(p + 1).padStart(3, '0') + ' ' + BUILT_GM_NAMES[p] : '');
A.builtHybrids = () => BUILT_HYBRIDS.slice();
/** compile a BUILT v2 instrument from SPL source, capturing design.instrument without mutating the song @param {string} key @param {() => Promise<string>} getSrc */
async function compileBuiltSpl(key, getSrc) {
  if (builtCache.has(key)) return builtCache.get(key);
  const src = await getSrc();
  /** @type {any} */ let got = null;
  const host = {
    song: () => M.song,
    here: () => ({}),
    lib: A.splHost.lib,
    has: (/** @type {string} */ id) => id === 'design.instrument',
    check: () => [],
    whyNot: () => '',
    exec: (/** @type {string} */ _id, /** @type {any} */ args) => { got = typeof args.inst === 'string' ? JSON.parse(args.inst) : args.inst; },
  };
  await window.S88Spl.run(src, host);
  if (got) builtCache.set(key, got);
  return got;
}
/** apply a BUILT v2 instrument to operator A of the selected track @param {CommandCtx} c @param {any} inst @param {string} title */
async function applyBuiltToTrack(c, inst, title) {
  if (!inst) { Host.say('Could not build ' + title); return false; }
  const ok = await C.exec('design.instrument', { inst, k: 0 });
  if (ok === false) return false;
  const tr = A.tr();
  const base = tr.mode === 3 && tr.kit ? ['tracks', c.t, 'kit', Math.min(c.U.pad, tr.kit.length - 1)] : ['tracks', c.t, 'patch'];
  const ops = [O.set(base.concat('name'), title.slice(0, 24))];
  for (let k = 1; k < 4; ++k) ops.push(O.set(base.concat('ops', k, 'type'), 'OFF'));
  return ops;
}
C.defs('sound', [
  { id: 'sound.builtGm', args: { value: 'int' }, label: 'UNIVERSAL GM', short: 'UGM', icon: 'T_BUILT', requires: ['track', '!drum'],
    when: (c, a) => c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value <= DRUMS)),
    whyNot: () => 'Choose a synth track and program 0..128',
    tip: 'Load a General MIDI 128 program or 47-zone GM Drum Kit on Universal BUILT v2 (zero sample RAM)',
    gen: (c, r) => ({ value: rnd(r, DRUMS + 1) }),
    run: async (c, a) => {
      const p = Math.max(0, Math.min(DRUMS, a.value | 0));
      const inst = await compileBuiltSpl('gm:' + p, async () => p === DRUMS
        ? await window.S88L.fetchText('spl/instruments/gm-drums.spl')
        : 'use "gm-bank"\ndesign.instrument inst=json(gm(' + p + '))\n');
      return applyBuiltToTrack(c, inst, p === DRUMS ? 'GM DRUMS BUILT' : (BUILT_GM_NAMES[p] || ('GM ' + (p + 1))));
    } },
  { id: 'sound.builtHybrid', args: { name: 'str' }, label: 'SURREAL HYBRID', short: 'HYB', icon: 'T_BUILT', requires: ['track', '!drum'],
    when: (c, a) => c.tr.mode !== 4 && (!a.name || BUILT_HYBRIDS.some(h => h.id === a.name)),
    whyNot: () => 'Choose a synth track and one of the seven surreal hybrid instruments',
    tip: 'Load a surreal electro-acoustic BUILT v2 hybrid instrument on operator A',
    gen: (c, r) => ({ name: BUILT_HYBRIDS[rnd(r, BUILT_HYBRIDS.length)].id }),
    run: async (c, a) => {
      const h = BUILT_HYBRIDS.find(x => x.id === a.name) || BUILT_HYBRIDS[0];
      const inst = await compileBuiltSpl('hyb:' + h.id, () => window.S88L.fetchText('spl/instruments/hybrids/' + h.id + '.spl'));
      return applyBuiltToTrack(c, inst, h.label);
    } },
]);
})();
