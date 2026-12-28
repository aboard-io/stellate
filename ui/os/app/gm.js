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
  const o = p && p.ops && p.ops[0], g = o && o.type === 'SAMPLE' && typeof o.sample === 'string' ? o.sample : '';
  if (g === 'GM DRUMS') return DRUMS;
  const m = /^GM (\d{3}) /.exec(g);
  return m ? +m[1] - 1 : -1;
};
/** a program's name as the menu says it: '001 ACOUSTIC GRAND PIANO', 'DRUMS: STANDARD KIT' @param {number} p */
A.gmLabel = p => { const g = A.gmCard(); if (!g) return ''; if (p === DRUMS) return 'DRUMS: ' + ((g.drums || {}).name || S88L10n.t('ui-gm-standard-kit-reason')); const pr = (g.programs || [])[p]; return pr ? String(p + 1).padStart(3, '0') + ' ' + pr.name : ''; };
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
const choices = () => [{ label: S88L10n.t('ui-gm-not-one-of-the-card-s-label'), value: -1 }].concat(Array.from({ length: 129 }, (_, p) => ({ label: A.gmLabel(p), value: p })));

C.defs('global', [
  { id: 'machine.gm', args: {}, copyKeys: 'l', noIcon: 'a card: its label', on: wanted,
    tip: c => wanted(c) ? S88L10n.t('command-machine-gm-tip') : S88L10n.t('command-machine-gm-tip-2'),
    gen: () => ({}), run: c => {
      const on = !wanted(c);
      Host.say(on ? S88L10n.t('ui-gm-the-gm-card-128-sounds-and-notice') : S88L10n.t('ui-gm-the-gm-card-is-out-its-notice'));
      return [O.set(['machine'], Object.assign({}, c.s.machine || {}, { gm: on ? 1 : 0 }))];
    } },
]);
C.defs('sound', [
  { id: 'sound.gm', args: { value: 'int' }, copyKeys: 'ls', noIcon: 'a choice', requires: ['track', '!drum'],
    when: (c, a) => !!A.gmCard() && c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value <= DRUMS)),
    whyNot: c => !A.gmCard() ? (wanted(c) ? S88L10n.t('command-sound-gm-why-1') : S88L10n.t('command-sound-gm-why-2')) : S88L10n.t('command-sound-gm-why-3'),
    needs: c => (A.gmCard() || wanted(c) ? null : ['machine.gm', {}]),
    tip: c => { const p = A.gmProgramOf(c.tr.patch); return p >= 0 ? S88L10n.t('command-sound-gm-tip', { value: String(A.gmLabel(p)) }) : S88L10n.t('command-sound-gm-tip-2'); },
    get: c => A.gmProgramOf(c.tr.patch), opts: choices, gen: (c, r) => ({ value: rnd(r, DRUMS + 1) }),
    run: (c, a) => { const pa = A.gmPatch(a.value, c.tr.patch); if (!pa) return []; Host.say(c.tr.name + ': ' + A.gmLabel(a.value)); return [O.set(['tracks', c.t, 'patch'], pa)]; } },
]);

// ---- Universal GM browser: routes all 128 GM programs through the single GM table (S88GmTable), plus 47-zone GM Drum Kit & 7 Surreal Hybrids
const BUILT_HYBRIDS = [
  { id: 'supersaw-board', label: S88L10n.t('ui-gm-supersaw-soundboard-label') },
  { id: 'talking-acid', label: S88L10n.t('ui-gm-talking-acid-label') },
  { id: 'bowed-fm-bell', label: S88L10n.t('ui-gm-bowed-fm-bell-label') },
  { id: 'sub-organ-brass', label: S88L10n.t('ui-gm-sub-organ-brass-label') },
  { id: 'glass-choir-pluck', label: S88L10n.t('ui-gm-glass-choir-pluck-label') },
  { id: 'magnetic-rain-plate', label: S88L10n.t('ui-gm-magnetic-rain-plate-label') },
  { id: 'neural-reed-synth', label: S88L10n.t('ui-gm-neural-reed-synth-label') },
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
/** apply a BUILT v2 instrument to operator A of the selected track @param {CommandCtx} c @param {any} inst @param {string} title */
async function applyBuiltToTrack(c, inst, title) {
  if (!inst) { Host.say(S88L10n.t('ui-gm-could-not-build-title-notice', { title: String(title) })); return false; }
  const ok = await C.exec('design.instrument', { inst, k: 0 });
  if (ok === false) return false;
  const tr = A.tr();
  const base = tr.mode === 3 && tr.kit ? ['tracks', c.t, 'kit', Math.min(c.U.pad, tr.kit.length - 1)] : ['tracks', c.t, 'patch'];
  const ops = [O.set(base.concat('name'), title.slice(0, 24))];
  for (let k = 1; k < 4; ++k) ops.push(O.set(base.concat('ops', k, 'type'), 'OFF'));
  return ops;
}
C.defs('sound', [
  { id: 'sound.builtGm', args: { value: 'int' }, copyKeys: 'lst', icon: 'T_BUILT', requires: ['track', '!drum'],
    when: (c, a) => c.tr.mode !== 4 && (a.value == null || (a.value >= 0 && a.value <= DRUMS)),
    whyNot: () => S88L10n.t('command-sound-built-gm-why-1'),

    gen: (c, r) => ({ value: rnd(r, DRUMS + 1) }),
    run: async (c, a) => {
      const p = Math.max(0, Math.min(DRUMS, a.value | 0));
      if (p === DRUMS) {
        const inst = await compileBuiltSpl('gm:128', async () => await window.S88L.fetchText('spl/instruments/gm-drums.spl'));
        return applyBuiltToTrack(c, inst, 'GM DRUMS BUILT');
      }
      const T = window.S88GmTable;
      await window.S88L.presetsReady('patches');
      const pa = T.patch(p, { patches: window.S88L.loadPresets('patches'), from: c.tr.patch });
      if (!pa) return [];
      Host.say(c.tr.name + ': ' + T.nameOf(p));
      return [O.set(['tracks', c.t, 'patch'], pa)];
    } },
  { id: 'sound.builtHybrid', args: { name: 'str' }, copyKeys: 'lst', icon: 'T_BUILT', requires: ['track', '!drum'],
    when: (c, a) => c.tr.mode !== 4 && (!a.name || BUILT_HYBRIDS.some(h => h.id === a.name)),
    whyNot: () => S88L10n.t('command-sound-built-hybrid-why-1'),

    gen: (c, r) => ({ name: BUILT_HYBRIDS[rnd(r, BUILT_HYBRIDS.length)].id }),
    run: async (c, a) => {
      const h = BUILT_HYBRIDS.find(x => x.id === a.name) || BUILT_HYBRIDS[0];
      const inst = await compileBuiltSpl('hyb:' + h.id, () => window.S88L.fetchText('spl/instruments/hybrids/' + h.id + '.spl'));
      return applyBuiltToTrack(c, inst, h.label);
    } },
]);
})();
