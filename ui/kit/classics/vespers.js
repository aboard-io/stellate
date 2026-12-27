// VESPERS' panel (ui/kit/classic-lay.js, classic-hands.js): slate, and ten tall shutters with the light behind them. Each is a band of the sound, low
// on the left. How far its slats are turned is how much of that band is let out, as the engine says; the light is how loud it is. What is in
// MIC turns them; with nothing there they stand where the hand has pulled each cord, or CHANT says its vowels. The first pull of a cord
// brings the shutters in, if SHUTTERS is down, and takes them out of the CHANT, or it would not be heard. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands, SLATE = '#3d3a4f', DARK = '#1b1925', BONE = '#ddd5e4', GOLD = '#e0b45e', INK = 'rgba(236, 230, 244, 0.95)';
const fades = (l, more) => l.map(([k, t]) => [k, t, { as: 'fader', h: 122, cap: GOLD, ...more }]);
const PROGRAMS = 'vespers compline matins both chant mumble slats glass reeds tide disco bell drone sermon fault canticle'.split(' ').map(n => (n === 'vespers' ? n : 'vespers-' + n));
// ---- the wall. A desk has the ten in a row, a phone in two rows of five; TOP to FOOT are the slats, CORD how far a cord goes
const HZ = [200, 290, 425, 620, 905, 1300, 1900, 2800, 4100, 6000], SLATS = 9, desk = { TOP: 46, FOOT: 204, WIDE: 60, SIDE: 46, CORD: 146, at: i => [58 + 110 * i, 0] }, phone = { TOP: 44, FOOT: 172, WIDE: 32, SIDE: 28, CORD: 116, at: i => [32 + 72.5 * (i % 5), i < 5 ? 0 : 208] };
// (the shapes a throat makes, in ten bands: what the engine chants)
const VOWELS = { AH: [0.3, 0.45, 0.6, 1, 0.95, 0.8, 0.25, 0.45, 0.25, 0.1], OH: [0.45, 0.7, 1, 0.8, 0.6, 0.25, 0.12, 0.25, 0.12, 0.05], OO: [0.8, 1, 0.6, 0.35, 0.3, 0.12, 0.1, 0.12, 0.06, 0.03], EE: [0.7, 1, 0.4, 0.12, 0.1, 0.2, 0.75, 0.95, 0.6, 0.3] };
const arch = (D, w, top) => `M${-w / 2},${D.FOOT}V${top}C${-w / 2},${top - 18} ${-w / 4},${top - 28} 0,${top - 36}C${w / 4},${top - 28} ${w / 2},${top - 18} ${w / 2},${top}V${D.FOOT}Z`;
const picture = D => HZ.map((hz, i) => `<g data-vs="${i}" transform="translate(${D.at(i)})"><path class="vs-stone" d="${arch(D, D.WIDE + (D === phone ? 10 : 16), D.TOP)}"/><path fill="#0d0c12" d="${arch(D, D.WIDE, D.TOP)}"/><path class="vs-light" d="${arch(D, D.WIDE, D.TOP)}"/>${Array.from({ length: SLATS }, () => `<rect class="vs-slat" x="${-D.WIDE / 2}" width="${D.WIDE}"/>`).join('')}<path class="vs-cord" d="M${D.SIDE},${D.FOOT - D.CORD}V${D.FOOT}"/>${CH().bead('data-vs-cord', 11, 'v')}<text x="${D === phone ? 6 : 0}" y="${D.FOOT + 24}">${hz}</text></g>`).join('');
function alive(box, track, face, hand, G) {
  const D = G.phone ? phone : desk, TALL = (D.FOOT - D.TOP) / SLATS, T = root.S88True, h = CH().of(box, track, face, hand), pace = T.pace(box), U = T.units(() => (T.sounds(track) ? { t: track } : null)), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, lamp = box.querySelector('[data-vs-mic]'), through = () => ({ ...(h.val.through > 0 ? {} : { through: 0.8 }), ...(h.val.chant > 0 ? { chant: 0 } : {}) });
  const win = [...box.querySelectorAll('[data-vs]')].map((g, i) => ({ k: 'shutter' + (i + 1), light: g.querySelector('.vs-light'), slats: [...g.querySelectorAll('.vs-slat')], cord: g.querySelector('[data-vs-cord]'), was: '' })), grips = win.map((w, i) => h.grip(w.cord, { y: { k: w.k, per: 1 / D.CORD, step: 0.01, key: 0.05 }, also: through, name: msg('panel-shutter', { hz: HZ[i] }), says: () => msg('panel-tenths', { n: (h.val[w.k] * 10).toFixed(1) }), home: { [w.k]: 0 } })); let mic = null;
  const draw = (w, open, light) => { const v = Math.max(0, Math.min(1, open)), key = v.toFixed(3) + '|' + light.toFixed(2); if (key === w.was) return; w.was = key; const thick = TALL * (1 - 0.86 * v); w.slats.forEach((s, j) => put(s, { y: (D.TOP + TALL * (j + 0.5) - thick / 2).toFixed(2), height: thick.toFixed(2) })); put(w.light, { opacity: (0.16 + 0.84 * light).toFixed(2) }); };
  const said = on => { if (on === mic) return; mic = on; lamp.classList.toggle('is-lit', on); lamp.title = msg(on ? 'panel-mic' : 'panel-mic-none'); };
  const stand = () => { win.forEach(w => put(w.cord, { transform: `translate(${D.SIDE},${D.FOOT - D.CORD * h.val[w.k]})` })); grips.forEach(g => g.tell()); };
  box.addEventListener('click', ev => { const b = ev.target.closest('[data-ch-act]'); if (!b) return; ev.stopPropagation(); const v = VOWELS[b.dataset.chAct]; h.put({ ...Object.fromEntries(v.map((x, i) => ['shutter' + (i + 1), x])), ...through() }, msg('panel-vowel', { vowel: b.dataset.chAct })); });
  stand(); said(false);
  const see = () => {
    const moved = h.look(); if (moved) stand(); if (!pace.due(root.performance.now(), moved)) return; const s = T.sounds(track) ? U.said(face.name) || U.said('vespers') : null;
    if (!s || s.length < 14) { win.forEach(w => draw(w, h.val[w.k], 0)); return; }
    said(s[3] > 0); const light = Math.min(1, s[2] * 1.6) * (h.val.through > 0 ? 1 : 0.25); win.forEach((w, i) => draw(w, s[4 + i], light));
  };
  see.pause = U.stop; return see;
}
root.S88ClassicLay.define('vespers', { name: 'VESPERS', face: 'guide', ink: INK, knob: BONE, point: DARK, wheel: BONE, key: BONE, lit: GOLD, list: PROGRAMS, per: 8, tick: alive,
  groups: {
    strings: ['STRINGS', fades([['strings16', '16'], ['strings8', '8'], ['strings4', '4']])], choirs: ['CHOIRS', fades([['men', 'MEN'], ['women', 'WOMEN']], { cap: BONE, w: 54 })],
    shutters: ['THE SHUTTERS', [['through', 'SHUTTERS', { as: 'fader', h: 122, w: 74, cap: '#b9a7ea' }], ['speak', 'MIC'], ['lag', 'WEIGHT'], ['breath', 'BREATH']]], chant: ['CHANT', [['chant', 'CHANT'], ['chant_rate', 'VOWELS']]],
    comes: ['HOW IT COMES', [['attack', 'ATTACK'], ['let_go', 'LET GO'], ['tone', 'TONE'], ['ensemble', 'ENSEMBLE'], ['ensemble_rate', 'ITS SPEED']]],
    vibrato: ['VIBRATO', [['vibrato', 'DEPTH'], ['vibrato_rate', 'SPEED'], ['vibrato_wait', 'WAIT']]],
    out: ['OUT', [['tune', 'TUNE'], ['volume', 'VOLUME', { r: 21 }]]], wheels: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 50, 1140, 246], areas: [[20, 312, 1140, 270, ['strings choirs shutters chant', 'comes vibrato out']], [24, 594, 112, 122, ['wheels']]], keys: { x: 144, y: 598, low: 24, high: 101, white: '#efe9f3', black: '#1b1925' } },
  phone: { h: 420, room: 44, order: ['strings choirs', 'shutters', 'chant out', 'comes', 'vibrato wheels'] },
  body: (P, face, G) => P.plate(0, 0, G.w, G.h, G.phone ? SLATE : DARK, 'satin', 2, 'cl-body') + (G.phone ? '' : P.plate(12, 304, G.w - 24, 282, SLATE, 'satin', 5, 'cl-raised') + P.plate(138, 592, 1024, 128, '#08070c', 'satin', 3, 'cl-inset'))
    + CH().stage('vespers', G.box, picture(G.phone ? phone : desk)) + Object.keys(VOWELS).map((v, i) => CH().act(v, v, msg('panel-vowel', { vowel: v }), G.phone ? [10 + 76 * i, G.room, 70, 44] : [560 + 62 * i, 7, 56, 36])).join(''),
  over: (P, face, o, G) => (G.phone ? P.jewel(350, G.room + 14, ' data-vs-mic', '#ff5a3c') : P.jewel(850, 18, ' data-vs-mic', '#ff5a3c')),
  print: (P, face, G) => P.word('MIC', ...(G.phone ? [350, G.room + 40] : [850, 42]), { size: G.phone ? 10.2 : 9.2 }) });
})(typeof window !== 'undefined' ? window : globalThis);
