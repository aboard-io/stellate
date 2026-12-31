// THE CHOIR (docs/SINGER.md): a card of the Voice Lab (ui/daw-singer.js, styled by ui/kit/voice-lab.css). Whoever sings stands in
// a row, each with the part they sing; whoever is chosen there gets a voice, by its face, and a part of the note over or under the tune.
//   S88DawChoir.face(k)     the picture of singer k (M.SINGERS), high to low: hair, beard and shoulders
//   S88DawChoir.body(q)     what is on the card
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, { h, icon } = W.S88Plain;
const FACES = [
  // Soprano: hair over the shoulders
  '<path d="M7.6 14V8.2a4.4 4.4 0 0 1 8.8 0V14"/><path d="M9.4 7.6c2 .3 4-.4 5-1.8"/><path d="M6.4 21c0-3.2 2-4.9 5.6-4.9s5.6 1.7 5.6 4.9"/>',
  // Mezzo-soprano: a bob, turned out
  '<path d="M6.4 11.6c1.2-.2 1.6-1 1.6-2.2V8a4 4 0 0 1 8 0v1.4c0 1.2.4 2 1.6 2.2"/><path d="M9.7 12.3c1.4 1.3 3.2 1.3 4.6 0"/><path d="M6 21c0-3.3 2.2-5 6-5s6 1.7 6 5"/>',
  // Contralto: a bun
  '<circle cx="12" cy="3" r="1.5"/><circle cx="12" cy="8.7" r="3.7"/><path d="M8.6 7.6c2.2.5 4.6.5 6.8 0"/><path d="M5.7 21c0-3.4 2.3-5.2 6.3-5.2s6.3 1.8 6.3 5.2"/>',
  // Tenor: short hair, brushed over
  '<circle cx="12" cy="8.5" r="3.7"/><path d="M8.3 7.8c.2-2.8 2-4.3 4.3-4.3 2 0 3.2 1.3 3.2 3.3-2.2.8-4.8.6-6-.8"/><path d="M5.2 21c0-3.5 2.5-5.3 6.8-5.3s6.8 1.8 6.8 5.3"/>',
  // Baritone: a moustache
  '<circle cx="12" cy="8.5" r="3.9"/><path d="M8.4 6.9c1.4-2.4 5.8-2.4 7.2 0"/><path d="M9.8 10.3c.7-1 1.6-1 2.2-.2.6-.8 1.5-.8 2.2.2" stroke-width="2"/><path d="M4.4 21c0-3.6 2.8-5.4 7.6-5.4s7.6 1.8 7.6 5.4"/>',
  // Bass: a full beard
  '<path d="M7.9 8.2a4.1 4.1 0 0 1 8.2 0"/><path d="M7.9 8.2c0 4.2 1.6 6.4 4.1 6.4s4.1-2.2 4.1-6.4c-1 1.3-2.3 1.5-4.1 1.5s-3.1-.2-4.1-1.5z" fill="currentColor"/><path d="M3.6 21c0-3.3 2.6-5 6-5.3M20.4 21c0-3.3-2.6-5-6-5.3"/>',
];
/** @param {number} k @param {number} [size] */
const face = (k, size = 24) => h('span', { class: 'vp-ico', 'aria-hidden': 'true',
  html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${FACES[k] ?? FACES[3]}</svg>` });

/** a part by its size, and whether it is over or under the tune */
const size = (/** @type {number} */ n) => n === 1 ? msg('choir-unison') : n === 8 ? msg('choir-octave') : msg('choir-nth', { size: n });
const partName = (/** @type {number} */ sings) => sings === 1 ? size(1) : msg(sings < 0 ? 'choir-part-below' : 'choir-part-above', { part: size(Math.abs(sings)) });
const PARTS = [3, 4, 5, 6, 7, 8];

/** who is chosen, a track @type {Map<number, number>} */
const chosen = new Map();
const body = (/** @type {ChoirCard} */ { t, k, o, singer, names, act, button, done }) => {
  const all = M.choirOf(o), at = Math.min(chosen.get(t) ?? 0, all.length - 1), me = all[at], group = all.length > 1;
  const choose = (/** @type {number} */ i) => { chosen.set(t, i); done(false); };
  const set = (/** @type {CommandArgs} */ a) => { act('voice.member', { k, i: at, ...a }); done(true); };
  const row = h('div', { class: 'ch-row', role: 'group', 'aria-label': msg('choir-title') },
    all.map((m, i) => h('button', { type: 'button', class: 'pl-b ch-one', 'data-k': 'choir.' + t + '.' + i, 'aria-pressed': String(group && i === at),
      'aria-label': msg('choir-member', { voice: singer ? names[m.voice] : String(i + 1), part: partName(m.sings) }), onclick: () => choose(i) },
      face(singer ? m.voice : 3, 30), singer && h('b', null, names[m.voice]), h('span', null, partName(m.sings)))),
    all.length < (singer ? 8 : 4) && button('choir.add.' + t, [icon('plus', 18), h('span', null, msg('choir-add'))], msg('choir-add'),
      () => { act('voice.member.add', { k }); chosen.set(t, all.length); done(true); }, { class: 'pl-b ch-one ch-more' }));
  if (!group || !me) return row;
  const part = (/** @type {number} */ n) => h('button', { type: 'button', role: 'radio', class: 'pl-b', 'data-k': 'choir.part.' + n, 'aria-checked': String(me.sings === n),
    'aria-label': partName(n), onclick: () => { if (me.sings !== n) set({ sings: n }); } }, size(Math.abs(n)));
  return [row,
    singer && h('div', { class: 'ch-voices', role: 'radiogroup', 'aria-label': msg('vocal-voice') }, names.map((name, v) =>
      h('button', { type: 'button', role: 'radio', class: 'pl-b', 'data-k': 'choir.voice.' + v, 'aria-checked': String(me.voice === v),
        onclick: () => { if (me.voice !== v) set({ voice: v }); } }, face(v), h('span', null, name)))),
    h('div', { class: 'ch-parts', role: 'radiogroup', 'aria-label': msg('choir-part'), title: msg('choir-chord-help') },
      h('b', null, msg('choir-above')), h('div', null, PARTS.map(part)),
      h('b'), h('div', { class: 'ch-tune' }, part(1)),
      h('b', null, msg('choir-below')), h('div', null, PARTS.map(n => part(-n)))),
    button('choir.remove.' + t, [icon('close', 14), h('span', null, msg('choir-remove'))], msg('choir-remove'), () => { act('voice.member.remove', { k, i: at }); done(true); }, { class: 'pl-b vl-split-btn' })];
};
W.S88DawChoir = { face, body, partName };
})();
