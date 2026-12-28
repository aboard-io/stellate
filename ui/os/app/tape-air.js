// STELLATE 88 core: THE AIR round the Tape Table (docs/TAPE-TABLE.md). Loudspeakers that play what its heads hear, and
// microphones that put it back on the tape at a record head: song.tapeTable.air (src/stellate88/TapeAir.h). No drawing.
(function () {
'use strict';
const A = /** @type {any} */ (window.S88App), C = window.S88C, O = window.S88Ops, table = A.tapeKit.table;
const SPEAKERS = 4, MICS = 2, FAR = 40000, HIGH = { speaker: 52, mic: 46 }; // (how high each stands on its stand)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10, round = (/** @type {number} */ v) => ((v % 360) + 360) % 360;
const open = (/** @type {CommandCtx} */ c) => !!table(c.s), aired = (/** @type {CommandCtx} */ c) => !!table(c.s)?.air;
const NOAIR = S88L10n.t('ui-tape-air-put-a-loudspeaker-or-a-microphone-reason'), pct = C.fmt.pct, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const NOTHING = { amp: 0, hear: 50, speakers: [], mics: [] };
/** @param {'speakers' | 'mics'} list */
const has = list => (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!table(c.s)?.air?.[list]?.[a.k];
const kinds = /** @type {const} */ ([['speaker', 'speakers', S88L10n.t('ui-tape-air-a-loudspeaker-label'), SPEAKERS, S88L10n.t('ui-tape-air-there-is-room-for-four-loudspeakers-reason')], ['mic', 'mics', S88L10n.t('ui-tape-air-a-microphone-label'), MICS, S88L10n.t('ui-tape-air-there-is-room-for-two-microphones-reason')]]);
const place = (/** @type {any} */ a, /** @type {string} */ id, /** @type {any[]} */ l) => ({ x: r1(clamp(a.x ?? (id === 'mic' ? 60 : -200 + 130 * l.length), -FAR, FAR)), y: r1(clamp(a.y ?? (id === 'mic' ? 210 - 40 * l.length : 150), -FAR, FAR)) });
const airValue = (/** @type {string} */ key, /** @type {string} */ label, /** @type {string} */ tip) => ({ id: 'tapeAir.' + key, args: { value: 'num' }, label, noIcon: 'a value', tip, when: aired, whyNot: NOAIR, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ value: rnd(r, 100) }), value: { path: () => ['tapeTable', 'air', key], fmt: pct } });

C.defs('tapeAir', [
  ...kinds.flatMap(([id, list, one, most, full]) => [
    { id: 'tapeAir.' + id, args: { x: 'num?', y: 'num?', turn: 'num?' }, label: id === 'mic' ? S88L10n.t('ui-tape-air-add-microphone-label') : S88L10n.t('ui-tape-air-add-loudspeaker-label'), icon: 'plus', tip: id === 'speaker' ? S88L10n.t('ui-tape-air-a-loudspeaker-that-plays-what-the-tip') : S88L10n.t('ui-tape-air-a-microphone-what-it-hears-goes-tip'), writes: ['tapeTable'], when: (/** @type {CommandCtx} */ c) => open(c) && (table(c.s).air?.[list] || []).length < most, whyNot: full, gen: (/** @type {CommandCtx} */ _c, /** @type {() => number} */ r) => ({ x: rnd(r, 600) - 300, y: rnd(r, 300) }),
      run: (/** @type {CommandCtx} */ c, /** @type {any} */ a) => { const air = { ...NOTHING, ...table(c.s).air }, l = air[list]; return [O.set(['tapeTable', 'air'], { ...air, [list]: [...l, { ...place(a, id, l), z: HIGH[id], level: 50, ...(id === 'speaker' ? { turn: round(a.turn ?? 0) } : {}) }] })]; } },
    { id: `tapeAir.${id}Move`, args: { k: 'int', x: 'num', y: 'num' }, label: id === 'mic' ? S88L10n.t('ui-tape-air-move-microphone-label') : S88L10n.t('ui-tape-air-move-loudspeaker-label'), noIcon: 'a drag', tip: S88L10n.t('ui-tape-air-carry-one-somewhere-else-nearer-is-tip', { one: String(one) }), writes: ['tapeTable'], when: has(list), whyNot: S88L10n.t('ui-tape-air-choose-one-why-1', { one: String(one) }), gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, x: rnd(r, 600) - 300, y: rnd(r, 300) } : null),
      run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeTable', 'air', list, a.k], { ...table(c.s).air[list][a.k], x: r1(clamp(a.x, -FAR, FAR)), y: r1(clamp(a.y, -FAR, FAR)) })] },
    { id: `tapeAir.${id}Level`, args: { k: 'int', value: 'num' }, label: S88L10n.t('ui-tape-air-level-label'), noIcon: 'a value', tip: id === 'speaker' ? S88L10n.t('ui-tape-air-how-loud-the-loudspeaker-is-tip') : S88L10n.t('ui-tape-air-how-much-the-microphone-is-turned-tip'), when: has(list), whyNot: S88L10n.t('ui-tape-air-choose-one-why-1', { one: String(one) }), gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => (has(list)(c, { k: 0 }) ? { k: 0, value: rnd(r, 100) } : null), value: { path: (/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a) => ['tapeTable', 'air', list, a.k, 'level'], fmt: pct } },
    { id: `tapeAir.${id}Take`, args: { k: 'int' }, label: S88L10n.t('ui-tape-air-take-away-label'), icon: 'trash', tip: S88L10n.t('ui-tape-air-take-one-away-tip', { one: String(one) }), writes: ['tapeTable'], when: has(list), whyNot: S88L10n.t('ui-tape-air-choose-one-why-1', { one: String(one) }), gen: (/** @type {CommandCtx} */ c) => (has(list)(c, { k: 0 }) ? { k: 0 } : null),
      run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => [O.set(['tapeTable', 'air', list], table(c.s).air[list].filter((/** @type {any} */ _x, /** @type {number} */ k) => k !== a.k))] },
  ]),
  { id: 'tapeAir.speakerTurn', args: { k: 'int', value: 'num' }, copyKeys: 'ltw', noIcon: 'a value', when: has('speakers'), gen: (c, r) => (has('speakers')(c, { k: 0 }) ? { k: 0, value: rnd(r, 360) } : null), value: { path: (_c, a) => ['tapeTable', 'air', 'speakers', a.k, 'turn'], fmt: (/** @type {number} */ v) => Math.round(v) + '\u00b0' } },
  airValue('amp', S88L10n.t('ui-tape-air-amplifier-label'), S88L10n.t('ui-tape-air-how-much-of-what-the-microphones-tip')),
  airValue('hear', S88L10n.t('ui-tape-air-microphones-label'), S88L10n.t('ui-tape-air-how-loud-the-microphones-are-to-tip')),
].map((/** @type {any} */ c) => c));
})();
