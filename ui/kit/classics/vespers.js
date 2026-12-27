// VESPERS' panel (ui/kit/classic-panel.js, classic-hands.js): slate, and ten tall shutters with the light behind them. Each is a band of the sound, low
// on the left. How far its slats are turned is how much of that band is let out, as the engine says; the light is how loud it is. What is in
// MIC turns them; with nothing there they stand where the hand has pulled each cord, or CHANT says its vowels. (docs/CLASSICS.md)
(function (root) {
'use strict';
const msg = (id, a) => root.S88L10n.t(id, a), CH = () => root.S88ClassicHands;
const W = 1180, H = 708, SLATE = '#3d3a4f', DARK = '#1b1925', BONE = '#ddd5e4', GOLD = '#e0b45e', INK = 'rgba(236, 230, 244, 0.95)', R = 432, TENS = [[0, '0'], [0.5, '5'], [1, '10']];
const knob = (k, x, y, label, more) => ({ k, x, y: R + y, r: 18, model: 'knurl', cap: BONE, point: DARK, label, w: 72, nums: TENS, ...more }), fade = (k, x, word, cap = GOLD) => ({ k, x, y: R + 6, as: 'fader', w: 32, h: 118, cap, label: '', word }), free = { nums: undefined };
const controls = [
  fade('strings16', 56, '16'), fade('strings8', 96, '8'), fade('strings4', 136, '4'), fade('men', 194, 'MEN', BONE), fade('women', 236, 'WOMEN', BONE), fade('through', 294, 'SHUTTERS', '#8f7fc0'),
  knob('tone', 374, -26, 'TONE', free), knob('attack', 374, 48, 'ATTACK', free), knob('let_go', 446, 48, 'LET GO', free), knob('ensemble', 446, -26, 'ENSEMBLE'), knob('ensemble_rate', 518, -26, 'ITS SPEED', free),
  knob('vibrato', 598, -26, 'VIBRATO'), knob('vibrato_rate', 672, -26, 'SPEED', free), knob('vibrato_wait', 634, 48, 'WAIT'),
  knob('speak', 760, -26, 'MIC'), knob('lag', 760, 48, 'WEIGHT', free), knob('chant', 834, -26, 'CHANT'), knob('chant_rate', 834, 48, 'VOWELS', free), knob('breath', 908, -26, 'BREATH'),
  knob('tune', 1004, 10, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), knob('volume', 1096, 6, 'VOLUME', { r: 28, w: 94 }),
];
const PROGRAMS = 'vespers compline matins both chant mumble slats glass reeds tide disco bell drone sermon fault canticle'.split(' ').map(n => (n === 'vespers' ? n : 'vespers-' + n));
const head = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.8, track: 0.3 }) + P.line(x0, y + 7, x1, y + 7);
// ---- the wall, 1152 by 250
const STAGE = [14, 84, 1152, 250], HZ = [200, 290, 425, 620, 905, 1300, 1900, 2800, 4100, 6000], SLATS = 9, TOP = 48, FOOT = 206, TALL = (FOOT - TOP) / SLATS, winX = i => 76 + 111 * i, WIDE = 64, CORD = 146;
// (the shapes a throat makes, in ten bands: what the engine chants)
const VOWELS = { AH: [0.3, 0.45, 0.6, 1, 0.95, 0.8, 0.25, 0.45, 0.25, 0.1], OH: [0.45, 0.7, 1, 0.8, 0.6, 0.25, 0.12, 0.25, 0.12, 0.05], OO: [0.8, 1, 0.6, 0.35, 0.3, 0.12, 0.1, 0.12, 0.06, 0.03], EE: [0.7, 1, 0.4, 0.12, 0.1, 0.2, 0.75, 0.95, 0.6, 0.3] };
const arch = (w, top) => `M${-w / 2},${FOOT}V${top}C${-w / 2},${top - 18} ${-w / 4},${top - 30} 0,${top - 38}C${w / 4},${top - 30} ${w / 2},${top - 18} ${w / 2},${top}V${FOOT}Z`;
const picture = () => HZ.map((hz, i) => `<g data-vs="${i}" transform="translate(${winX(i)},0)"><path class="vs-stone" d="${arch(WIDE + 16, TOP)}"/><path fill="#0d0c12" d="${arch(WIDE, TOP)}"/><path class="vs-light" d="${arch(WIDE, TOP)}"/>${Array.from({ length: SLATS }, () => `<rect class="vs-slat" x="${-WIDE / 2}" width="${WIDE}"/>`).join('')}<path class="vs-cord" d="M46,${FOOT - CORD}V${FOOT}"/>${CH().bead('data-vs-cord')}<text y="230">${hz}</text></g>`).join('');
function alive(box, track, face) {
  const T = root.S88True, h = CH().of(box, track, face), pace = T.pace(box), U = T.units(() => (T.sounds(track) ? { t: track } : null)), put = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); }, lamp = box.querySelector('[data-vs-mic]');
  const win = [...box.querySelectorAll('[data-vs]')].map((g, i) => ({ k: 'shutter' + (i + 1), light: g.querySelector('.vs-light'), slats: [...g.querySelectorAll('.vs-slat')], cord: g.querySelector('[data-vs-cord]'), was: '' })), grips = win.map((w, i) => h.grip(w.cord, { y: { k: w.k, per: 1 / CORD, step: 0.01, key: 0.05 }, name: msg('panel-shutter', { hz: HZ[i] }), says: () => msg('panel-tenths', { n: (h.val[w.k] * 10).toFixed(1) }), home: { [w.k]: 0 } })); let mic = null;
  const draw = (w, open, light) => { const v = Math.max(0, Math.min(1, open)), key = v.toFixed(3) + '|' + light.toFixed(2); if (key === w.was) return; w.was = key; const thick = TALL * (1 - 0.86 * v); w.slats.forEach((s, j) => put(s, { y: (TOP + TALL * (j + 0.5) - thick / 2).toFixed(2), height: thick.toFixed(2) })); put(w.light, { opacity: (0.1 + 0.9 * light).toFixed(2) }); };
  const said = on => { if (on === mic) return; mic = on; lamp.classList.toggle('is-lit', on); lamp.title = msg(on ? 'panel-mic' : 'panel-mic-none'); };
  const stand = () => { win.forEach(w => put(w.cord, { transform: `translate(46,${FOOT - CORD * h.val[w.k]})` })); grips.forEach(g => g.tell()); };
  box.addEventListener('click', ev => { const b = ev.target.closest('[data-ch-act]'); if (!b) return; ev.stopPropagation(); const v = VOWELS[b.dataset.chAct]; h.put({ ...Object.fromEntries(v.map((x, i) => ['shutter' + (i + 1), x])), ...(h.val.through > 0 ? {} : { through: 0.8 }) }, msg('panel-vowel', { vowel: b.dataset.chAct })); });
  stand(); said(false);
  const see = () => {
    const moved = h.look(); if (moved) stand(); if (!pace.due(root.performance.now(), moved)) return; const s = T.sounds(track) ? U.said(face.name) || U.said('vespers') : null;
    if (!s || s.length < 14) { win.forEach(w => draw(w, h.val[w.k], 0)); return; }
    said(s[3] > 0); const light = Math.min(1, s[2] * 1.6) * (h.val.through > 0 ? 1 : 0.25); win.forEach((w, i) => draw(w, s[4 + i], light));
  };
  see.pause = U.stop; return see;
}
root.S88Classics.define('vespers', { face: 'guide', w: W, h: H, ink: INK, controls, tick: alive,
  body: P => P.plate(0, 0, W, H, DARK, 'satin', 2, 'cl-body') + P.plate(14, 14, W - 28, 62, DARK, 'satin', 4, 'cl-inset') + P.plate(14, 344, W - 28, 186, SLATE, 'satin', 5, 'cl-raised') + P.plate(14, 540, W - 28, 156, '#14121b', 'satin', 7, 'cl-inset') + P.plate(176, 550, 986, 136, '#08070c', 'satin', 3, 'cl-inset')
    + CH().stage('vespers', STAGE, picture()) + Object.keys(VOWELS).map((v, i) => CH().act(v, v, msg('panel-vowel', { vowel: v }), [420 + 62 * i, 26, 54, 36])).join(''),
  over: P => P.jewel(700, 44, ' data-vs-mic', '#ff5a3c'),
  print: P => P.word('VESPERS', 40, 53, { size: 17, track: 0.42, wide: 1.1, pen: 2, anchor: 'start' }) + P.word('MIC', 700, 70, { size: 4.6 }) + head(P, 'STRINGS', 34, 156, 364) + head(P, 'CHOIRS', 172, 258, 364) + P.line(272, 371, 318, 371) + head(P, 'HOW IT COMES', 338, 554, 364) + head(P, 'VIBRATO', 566, 706, 364) + head(P, 'THE SHUTTERS', 724, 944, 364) + head(P, 'OUT', 968, 1146, 364)
    + controls.filter(c => c.word).map(c => P.word(c.word, c.x, c.y + c.h / 2 + 11, c.word.length > 4 ? { size: 4.4, track: 0.1 } : {})).join('') + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 890 + 32 * i, 67, { size: 4.6 })).join('') + P.word('BANK', 862, 67, { size: 4.6 }) + P.word('PITCH', 88, 676),
  programs: { x: 790, first: 890, by: 32, y: 50, cap: BONE, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 88, y: 614, back: true, name: 'pitch wheel', cap: BONE }],
  keys: { x: 196, y: 559, low: 24, high: 96, white: '#efe9f3', black: '#1b1925' },
});
})(typeof window !== 'undefined' ? window : globalThis);
