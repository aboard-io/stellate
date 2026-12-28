// STELLATE 88 core: LIFE LAB's commands. It is in the song as song.labs.life; what can be done to it, and how it plays, is
// ui/os/core/lab-life.js. What it keeps is a LIFE SUB, whose own commands are sub.life and the rest of sub.*. No drawing: the page is
// ui/life-lab.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, P = W.S88LifePlay, X = W.S88Automata; if (!P) return;
/** @typedef {() => number} Rnd */
const n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k), st = () => Store.state('life'), where = (/** @type {any} */ c, /** @type {any} */ a) => A.labTrack(a.t, c.t), NO = S88L10n.t('ui-lab-life-no-such-track-or-it-takes-reason'), AS = ['SUB', 'NOTES'], as = (/** @type {any} */ a) => String(a.as || 'SUB').toUpperCase();
A.labCommands('life', { what: S88L10n.t('ui-lab-life-life-lab-notice') }, [
  { id: 'life.rule', act: 'rule', args: { value: 'str?' }, copyKeys: 'lt', noIcon: 'its picture', choices: () => X.RULES.map((/** @type {any} */ r) => ({ label: r.name, value: r.rule })), get: () => st().life.rule, gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: X.RULES[n(r, X.RULES.length)].rule }) },
  { id: 'life.shape', act: 'shape', args: { value: 'str?' }, label: S88L10n.t('ui-lab-life-start-from-label'), noIcon: 'its picture', tip: S88L10n.t('ui-lab-life-the-first-picture-by-its-shape-tip'), choices: () => X.shapesFor(st().life.rule).map((/** @type {any} */ s) => ({ label: s.name, value: s.id })), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => { const l = X.shapesFor(st().life.rule); return { value: l[n(r, l.length)].id }; } },
  { id: 'life.cells', act: 'cells', args: { cells: 'list?' }, label: S88L10n.t('ui-lab-life-first-picture-label'), noIcon: 'for scripts', tip: S88L10n.t('ui-lab-life-the-first-picture-cell-by-cell-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ cells: Array.from({ length: 6 }, () => n(r, 16) + 256 * n(r, 8)) }) },
  { id: 'life.cell', act: 'cell', args: { step: 'int', row: 'int', on: 'bool?' }, label: S88L10n.t('ui-lab-life-draw-a-cell-label'), icon: 'pencil', tip: S88L10n.t('ui-lab-life-a-cell-of-the-first-picture-tip'), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ step: 1 + n(r, 8), row: 1 + n(r, 8) }) },
  { id: 'life.grow', act: 'grow', args: {}, copyKeys: 'lt', icon: 'right', run: () => Store.ops('life', 'grow', { from: P.gen() }).ops },
  { id: 'life.play', args: { t: 'int?' }, copyKeys: 'lt', icon: 'play', on: () => P.on, writes: [], when: (/** @type {any} */ c, /** @type {any} */ a) => where(c, a) >= 0, whyNot: NO, gen: () => ({}), run: (/** @type {any} */ c, /** @type {any} */ a) => { P.start(where(c, a)); return null; } },
  { id: 'life.stop', args: {}, copyKeys: 'ltw', icon: 'stop', when: () => P.on, writes: ['labs'], gen: () => ({}), run: () => { const gen = P.stop(); return gen === st().gen ? null : Store.ops('life', 'set', { control: 'picture', value: gen }).ops; } },
  { id: 'life.keep', args: { t: 'int?', as: 'str?' }, copyKeys: 'lt', icon: 'sub', writes: ['tracks'], when: (/** @type {any} */ c, /** @type {any} */ a) => where(c, a) >= 0 && AS.includes(as(a)), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => (where(c, a) < 0 ? NO : S88L10n.t('command-life-keep-why-1', { value: String(AS.join(' or ')) })), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ as: AS[n(r, 2)] }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const s = st(), name = X.nameOf(s.life.rule); return as(a) === 'SUB' ? A.labNotes(where(c, a), name, [], s.len, { subs: [P.box(s)] }) : A.labNotes(where(c, a), name, P.notes(s, P.gen()), s.len); } },
]);
})();
