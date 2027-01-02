// STELLATE 88 core: THE GM CARD (docs/STELLATE88.md 58): a 1991 card of samples, the 128 General MIDI programs and
// the GM drum kit (a free General MIDI set: ui/CREDITS.txt), put in and taken out as the song asks (song.machine.gm: the
// engine package's syncCards fetches it, ui/bridge.js), and a track's sound made one of its programs by number and
// name. No drawing.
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
  const o = M.layers(p)[0], g = o && o.type === 'SAMPLE' && typeof o.sample === 'string' ? o.sample : '';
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
    run: (c, a) => { const pa = A.gmPatch(a.value, c.tr.patch); if (!pa) return []; const ops = [O.replaceSound(['tracks', c.t, 'patch'], pa), ...(c.tr.host ? [O.set(['tracks', c.t, 'host'], null)] : [])]; return A.sayOnEdit(ops, c.tr.name + ': ' + A.gmLabel(a.value)); } },
]);

// ---- Universal GM browser: routes all 128 GM programs through the single GM table (S88GmTable), plus 47-zone GM Drum Kit & 7 Surreal Hybrids
const BUILT_HYBRIDS = [
  { id: 'supersaw-board', label: 'SUPERSAW SOUNDBOARD' },
  { id: 'talking-acid', label: 'TALKING ACID' },
  { id: 'bowed-fm-bell', label: 'BOWED FM BELL' },
  { id: 'sub-organ-brass', label: 'SUB ORGAN BRASS' },
  { id: 'magnetic-rain-plate', label: 'MAGNETIC RAIN PLATE' },
];
/** @type {Map<string, any>} */
const builtCache = new Map();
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
    exec: (/** @type {string} */ _id, /** @type {any} */ args) => { got = args.inst; },
  };
  await window.S88Spl.run(src, host);
  if (got) builtCache.set(key, got);
  return got;
}
/** apply a BUILT v2 instrument as a sound replacement on the selected track @param {CommandCtx} c @param {unknown} inst @param {string} title */
async function applyBuiltToTrack(c, inst, title) {
  if (!inst) { Host.say('Could not build ' + title); return false; }
  const issue = A.builtIssue && A.builtIssue(inst);
  if (issue) { Host.say(issue); return false; }
  const copy = JSON.parse(JSON.stringify(inst));
  delete copy.slots;
  /** @type {{ ok?: boolean, error?: string, slots?: number } | null} */ let r = null;
  try { r = await window.S88L.api('builtCheck', copy); } catch (e) { r = null; }
  if (r && r.ok === false) { Host.say(String(r.error || 'The instrument cannot be built')); return false; }
  if (r && r.slots) copy.slots = r.slots | 0;
  const tr = A.tr(), kit = tr.mode === 3 ? tr.kit : null;
  const base = kit ? ['tracks', c.t, 'kit', Math.min(c.U.pad, kit.length - 1)] : ['tracks', c.t, 'patch'];
  const op = M.op({ ...M.opTypeDefaults('BUILT'), type: 'BUILT', inst: copy });
  const keys = M.BUILT_KEYS || [];
  (copy.controls || []).slice(0, 7).forEach((/** @type {unknown} */ _ct, /** @type {number} */ i) => { const key = keys[i]; if (key) Reflect.set(op, key, i < 3 ? 64 : 50); });
  const patch = M.patch({ name: title.slice(0, 24), ops: [op, M.op({}), M.op({}), M.op({})] });
  const ops = [O.replaceSound(base, patch), ...(!kit && tr.host ? [O.set(['tracks', c.t, 'host'], null)] : [])];
  return A.sayOnEdit(ops, title);
}
C.defs('sound', [
  { id: 'sound.builtGm', outside: 'it waits for the library', args: { value: 'int' }, label: 'UNIVERSAL GM', short: 'UGM', icon: 'T_BUILT', requires: ['track', '!drum'],
    when: (c, a) => c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value <= DRUMS)),
    whyNot: () => 'Choose a synth track and program 0..128',
    tip: 'Play a General MIDI sound or the drum kit',
    gen: (c, r) => ({ value: rnd(r, DRUMS + 1) }),
    run: async (c, a) => {
      const p = Math.max(0, Math.min(DRUMS, a.value | 0));
      const T = window.S88GmTable;
      await window.S88L.presetsReady('patches');
      const pa = T.patch(p, { patches: window.S88L.loadPresets('patches') });
      if (!pa) return [];
      const ops = [O.replaceSound(['tracks', c.t, 'patch'], pa), ...(c.tr.host ? [O.set(['tracks', c.t, 'host'], null)] : [])];
      return A.sayOnEdit(ops, c.tr.name + ': ' + T.nameOf(p));
    } },
  { id: 'sound.builtHybrid', outside: 'it waits for the library', args: { name: 'str' }, label: 'SURREAL HYBRID', short: 'HYB', icon: 'T_BUILT', requires: ['track', '!drum'],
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
