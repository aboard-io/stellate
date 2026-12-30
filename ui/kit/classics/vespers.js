// VESPERS' panel (ui/kit/classic-lay.js, classic-hands.js): slate, and in it ten tubes of gas, each a band of the sound, low on the left (ui/kit/display.js,
// docs/DISPLAYS.md). How far up a tube glows is how much of that band is let out, as the engine says; how brightly it glows is how loud it all
// is. What is in MIC moves them; with nothing there they stand where the hand has put them, or CHANT says its vowels. The first pull of one
// brings the bands in, if their LEVEL is down, and takes them out of the CHANT, or it would not be heard. (docs/CLASSICS.md)
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {string} id @param {Record<string, string | number>} [a] */
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, SLATE = '#3d3a4f', DARK = '#1b1925', BONE = '#ddd5e4', GOLD = '#e0b45e', INK = 'rgba(236, 230, 244, 0.95)';
/** @param {Array<[string, string]>} l @param {Record<string, unknown>} [more] @returns {ClassicControlSpec[]} */
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 122, cap: GOLD, ...more }]);
const PROGRAMS = 'vespers compline matins both chant mumble slats glass reeds tide disco bell drone sermon fault canticle'.split(' ').map(n => (n === 'vespers' ? n : 'vespers-' + n));
// ---- the tubes. A desk has the ten in a row, a phone two rows of five; WIDE and TALL are a tube's, SIDE how far from its middle its handle stands, SAYS where its pitch is written
const HZ = [200, 290, 425, 620, 905, 1300, 1900, 2800, 4100, 6000], DP = () => root.S88Display;
/** @typedef {{ SEEN: [number, number, number, number]; WIDE: number; TALL: number; SIDE: number; SAYS: number; at(i: number): [number, number] }} VespersLay */
/** @type {VespersLay} */
const desk = { SEEN: [13, 11, 1114, 222], WIDE: 44, TALL: 190, SIDE: 38, SAYS: 213, at: i => [52 + 110 * i, 6] };
/** @type {VespersLay} */
const phone = { SEEN: [13, 14, 354, 248], WIDE: 30, TALL: 102, SIDE: 30, SAYS: 117, at: i => [26 + 71 * (i % 5), i < 5 ? 3 : 126] };
// (the shapes a throat makes, in ten bands: what the engine chants)
/** @type {Record<string, number[]>} */
const VOWELS = { AH: [0.3, 0.45, 0.6, 1, 0.95, 0.8, 0.25, 0.45, 0.25, 0.1], OH: [0.45, 0.7, 1, 0.8, 0.6, 0.25, 0.12, 0.25, 0.12, 0.05], OO: [0.8, 1, 0.6, 0.35, 0.3, 0.12, 0.1, 0.12, 0.06, 0.03], EE: [0.7, 1, 0.4, 0.12, 0.1, 0.2, 0.75, 0.95, 0.6, 0.3] };
/** @param {VespersLay} D */
const picture = D => HZ.map((hz, i) => { const [x, y] = D.at(i); return `<g data-vs="${i}" transform="translate(${D.SEEN[0] + x},${D.SEEN[1] + y})"><g data-vs-cord><circle class="ch-reach" r="22"/>${DP().ring('v', 10, 'ch-bead')}</g><text x="0" y="${D.SAYS}">${hz}</text></g>`; }).join('');
/** @param {ClassicPartsKit} P @param {VespersLay} D @param {ClassicLayoutG} G */
const board = (P, D, G) => { const [x, y, w, h] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + x, G.box[1] + y, w, h]); return P.plate(at[0] - 2, at[1] - 2, w + 4, h + 4, '#17151c', 'paint', 0, 'vs-board') + DP().screen(at, ' data-vs-tubes') + DP().shine(at, 'is-flat') + DP().house('window', at); };
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand | undefined} hand @param {ClassicLayoutG} G @returns {ClassicTickReturn} */
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, { low, high } = DP().gas(D.WIDE, D.TALL), GOES = low - high, T = root.S88True, h = CH().of(box, track, face, hand), U = T.units(() => (T.sounds(track) ? { t: track } : null)), lamp = /** @type {HTMLElement | null} */ (box.querySelector('[data-vs-mic]')), through = () => ({ ...((h.val.through ?? 0) > 0 ? {} : { through: 0.8 }), ...((h.val.chant ?? 0) > 0 ? { chant: 0 } : {}) });
  const [, , w, tall] = D.SEEN, lit = DP().view(box.querySelector('[data-vs-tubes]'), 'neon', { w, h: tall, wide: D.WIDE, tall: D.TALL, at: HZ.map((_, i) => D.at(i)) });
  const bands = [...box.querySelectorAll('[data-vs-cord]')].map((cord, i) => ({ k: 'shutter' + (i + 1), cord })), grips = bands.map((q, i) => h.grip(q.cord, { y: { k: q.k, per: 1 / GOES, step: 0.01, key: 0.05 }, also: through, name: msg('panel-shutter', { hz: HZ[i] ?? 0 }), says: () => msg('panel-tenths', { n: ((h.val[q.k] ?? 0) * 10).toFixed(1) }), home: { [q.k]: 0 } }));
  /** @type {boolean | null} */ let mic = null; let count = 0;
  /** @param {boolean} on */
  const said = on => { if (on === mic) return; mic = on; if (lamp) { lamp.classList.toggle('is-lit', on); lamp.title = msg(on ? 'panel-mic' : 'panel-mic-none'); } };
  const stand = () => { ++count; bands.forEach(q => q.cord.setAttribute('transform', `translate(${D.SIDE},${(low - GOES * (h.val[q.k] ?? 0)).toFixed(1)})`)); grips.forEach(g => g.tell()); };
  box.addEventListener('click', ev => { const b = ev.target instanceof Element ? /** @type {HTMLElement | null} */ (ev.target.closest('[data-ch-act]')) : null; if (!b || !b.dataset.chAct) return; ev.stopPropagation(); const v = VOWELS[b.dataset.chAct]; if (!v) return; h.put({ ...Object.fromEntries(v.map((x, i) => ['shutter' + (i + 1), x])), ...through() }, msg('panel-vowel', { vowel: b.dataset.chAct })); });
  stand(); said(false);
  const see = () => {
    if (h.look()) stand(); const s = T.sounds(track) ? U.said(face.name) || U.said('vespers') : null, on = !!s && s.length >= 14; said(on && (s[3] ?? 0) > 0);
    // (at rest a tube only just glows, as far up as it is set; and so it does where nothing goes through the bands)
    const light = on ? 0.16 + 0.84 * Math.min(1, (s[2] ?? 0) * 1.7) * ((h.val.through ?? 0) > 0 ? 1 : 0.6) : 0.16;
    // (with nobody at a key: where the hand has them, and the vowel that CHANT begins with, by how much there is of each)
    const c = h.val.chant ?? 0, ah = VOWELS.AH ?? [], rest = (/** @type {{ k: string }} */ q, /** @type {number} */ i) => Math.sqrt((1 - c) * (h.val[q.k] ?? 0) ** 2 + c * (ah[i] ?? 0) ** 2);
    lit.tick(count + ' ' + on, on, cells => bands.forEach((q, i) => { cells[2 * i] = on ? (s[4 + i] ?? 0) : rest(q, i); cells[2 * i + 1] = light; }), box.querySelector('.ch-grip.is-held') != null);
  };
  see.pause = () => { U.stop(); lit.pause(); }; return see;
}
root.S88ClassicLay.define('vespers', { name: 'VESPERS', face: 'guide', ink: INK, knob: BONE, point: DARK, wheel: BONE, key: BONE, lit: GOLD, made: true, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    strings: ['STRINGS', fades([['strings16', '16'], ['strings8', '8'], ['strings4', '4']])], choirs: ['CHOIRS', fades([['men', 'MEN'], ['women', 'WOMEN']], { cap: BONE, w: 54 })],
    shutters: ['BANDS', [['through', 'LEVEL', { as: 'fader', h: 122, w: 74, cap: '#f08a5c' }], ['speak', 'MIC'], ['lag', 'SMOOTH'], ['breath', 'BREATH']]], chant: ['CHANT', [['chant', 'CHANT'], ['chant_rate', 'SPEED']]],
    comes: ['SHAPE AND ENSEMBLE', [['attack', 'ATTACK'], ['let_go', 'RELEASE'], ['tone', 'TONE'], ['ensemble', 'ENSEMBLE'], ['ensemble_rate', 'SPEED']]],
    vibrato: ['VIBRATO', [['vibrato', 'DEPTH'], ['vibrato_rate', 'SPEED'], ['vibrato_wait', 'DELAY']]],
    out: ['OUT', [['tune', 'TUNE'], ['volume', 'VOLUME', { r: 21 }]]], wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 1140, 246], areas: [[20, 312, 1140, 270, ['strings choirs shutters chant', 'comes vibrato out']], [24, 594, 112, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#efe9f3', black: '#1b1925' } },
  phone: { h: 276, room: 44, order: ['strings choirs', 'shutters', 'chant out', 'comes', 'vibrato wheels'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, G.phone ? SLATE : DARK, 'paint', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 304, G.w - 24, 282, SLATE, 'paint', 5, 'cl-raised') + P.plate(138, 592, 1024, 128, '#08070c', 'satin', 3, 'cl-inset'))
    + board(P, G.phone ? phone : desk, G) + CH().stage('vespers', G.box, picture(G.phone ? phone : desk)) + Object.keys(VOWELS).map((v, i) => CH().act(v, v, msg('panel-vowel', { vowel: v }), G.phone ? [10 + 76 * i, G.room ?? 0, 70, 44] : [560 + 62 * i, 7, 56, 36])).join(''),
  over: (P, _face, _o, G) => (G.phone ? P.jewel(350, (G.room ?? 0) + 14, ' data-vs-mic', '#ff5a3c') : P.jewel(850, 18, ' data-vs-mic', '#ff5a3c')),
  print: (P, _face, G) => P.word('MIC', ...(G.phone ? /** @type {[number, number]} */ ([350, (G.room ?? 0) + 40]) : /** @type {[number, number]} */ ([850, 42])), { size: G.phone ? 10.2 : 9.2 }) });
})(typeof window !== 'undefined' ? window : globalThis);
