// THE DAW PAGE'S INSTRUMENT AND CHANNEL (ui/daw.js, docs/DAW.md). A modelled instrument is drawn as it stands in the room, with
// where it is played, its microphones and every setting its model has. A channel of the mix has its EQ, gate and compressor
// beside its fader: a lit button is in the sound. What is here is modules and sections for ui/daw-grid.js, which lays them out.
// Defines window.S88DawParts: a function of the page's own helpers (g).
(function () {
'use strict';
const M = window.S88, A = window.S88App, O = window.S88Ops, P = window.S88Plain, MP = window.S88ModelPictures, SH = window.S88ModelShapes, SI = window.S88SynthIcons;
const { h, icon, choice, fader, slider } = P, knob = window.S88Controls.control, S = () => M.song;

window.S88DawParts = g => {
const { U, nice, color, tint, edit, set, say, paint, K, panText, playing, hearSoon } = g;
/** a button that lights while what it does is on. c: the lamp's colour */
const lamp = (text, on, c, o) => h('button', Object.assign({ type: 'button', class: 'lamp', 'aria-pressed': String(!!on), style: { '--l': c } }, o), text);
const LIGHT = { mute: '#ff6a55', solo: '#ffd023', in: '#4fe08a' };
const muteSolo = t => { const tr = S().tracks[t], n = nice(tr.name); return h('span', { class: 'ms' }, lamp('M', tr.mute, LIGHT.mute, { 'aria-label': 'Mute ' + n, onclick: () => edit([O.set(['tracks', t, 'mute'], tr.mute ? 0 : 1)], 'MUTE') }), lamp('S', tr.solo, LIGHT.solo, { 'aria-label': 'Solo ' + n, onclick: () => edit([O.set(['tracks', t, 'solo'], tr.solo ? 0 : 1)], 'SOLO') })); };

// ======================================================================= a modelled instrument
MP.host({ song: S, O, dispatch: (ops, o, quiet) => { if (quiet) P.dragging = true; const ok = edit(ops, o.label, o.merge); if (!playing()) hearSoon(U.t); return ok; }, render: () => { P.dragging = false; paint(); } });
const svg = (t, side) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('class', 'mp ' + (side ? 'mp-far' : 'mp-near')); e.setAttribute('data-mp', String(t)); e.setAttribute('role', 'group'); if (side) e.setAttribute('data-mp-side', ''); return e; };
const shapeOf = tr => tr.mode !== 3 && tr.mode !== 4 && tr.patch && tr.patch.ops ? SH.of(tr.patch.ops[0]) : null;
/** the layers of a sound that are models with settings of their own */
const modelled = tr => (tr.patch.ops || []).map((op, k) => ({ op, k })).filter(({ op }) => op.type !== 'OFF' && op.type !== 'TABLE' && op.level > 0 && M.kindFields(op).length);
/** an instrument as it stands, and its microphones, as modules (ui/daw-grid.js). Its settings are its layer's, in ui/daw.js */
function instrument(t) {
  const tr = S().tracks[t], s = shapeOf(tr); if (!s) return []; const p = tr.patch, on = !!p.micPair, Q = ['tracks', t, 'patch'];
  return [{ id: 'instrument', name: s.name, cls: 'inst', sections: [{ body: w => h('div', { class: 'pics' }, svg(t), w > 420 && svg(t, true)), w: [4, 5, 9] }] },
    { id: 'mics', name: 'Microphones', actsW: 44, acts: [lamp(on ? 'On' : 'Off', on, LIGHT.in, { 'aria-label': 'Microphones', onclick: () => MP.mics(t) })], off: !on, sections: [{ w: [3, 3, 3], body: () => h('div', { class: 'micset' }, choice('Pickup', [[0, 'Omni'], [1, 'Cardioid'], [2, 'Figure 8']], p.micPattern ?? 1, v => edit([O.set(Q.concat('micPattern'), v)], 'MICROPHONES')),
      h('b', null, 'Distance'), slider({ id: 'mic' + t, label: 'Distance of the microphones', value: p.micHeight ?? 32, max: 100, color: color(t), format: v => Math.round(12 + v * 0.9) + ' cm', set: set(Q.concat('micHeight'), 'MICROPHONES'), done: paint }),
      h('p', null, s.heard ? 'This one is heard through a speaker. They stand in front of that.' : 'Drag L and R in the picture. Drag what plays it, too.')) }] }];
}

// ======================================================================= a channel of the mix
const db = v => { const d = M.eqDb(v); return (d > 0 ? '+' : '') + d.toFixed(1) + ' dB'; }, hz = v => v < 1000 ? Math.round(v) + ' Hz' : (v / 1000).toFixed(v < 9950 ? 1 : 0) + ' kHz';
/** the EQ's gain at a frequency, in dB: the analogue curves the engine's filters are matched to (src/stellate88/Eq.cpp) */
function gainAt(e, f) {
  const mag = (b, a, w) => ((b[0] - b[2] * w * w) ** 2 + (b[1] * w) ** 2) / ((a[0] - a[2] * w * w) ** 2 + (a[1] * w) ** 2), R = Math.SQRT2; let p = 1;
  const amp = v => 10 ** (M.eqDb(v) / 40), l = amp(e.low), m = amp(e.mid), t = amp(e.high), q = M.eqQ(e.midQ);
  p *= mag([l * l, l * Math.sqrt(l) * R, l], [1, Math.sqrt(l) * R, l], f / M.eqLowHz(e.lowF));
  p *= mag([1, m / q, 1], [1, 1 / (m * q), 1], f / M.eqMidHz(e.midF));
  p *= mag([t, t * Math.sqrt(t) * R, t * t], [t, Math.sqrt(t) * R, 1], f / M.eqHighHz(e.highF));
  if (e.cut > 0) p *= mag([0, 0, 1], [1, R, 1], f / M.eqLowHz(e.cut)); return 10 * Math.log10(Math.max(p, 1e-9));
}
const full = e => Object.assign({}, A.EQ_DEF, { cut: 0 }, e), inEq = e => !!e && e.on !== 0;
const curve = (e, c, w, H) => { const q = full(e), y = d => (H / 2 - Math.max(-18, Math.min(18, d)) / 18 * (H / 2 - 3)).toFixed(1), X = f => (Math.log(f / 20) / Math.log(1000) * w).toFixed(1); let d = ''; for (let i = 0; i <= 80; ++i) { const f = 20 * 1000 ** (i / 80); d += (i ? 'L' : 'M') + X(f) + ' ' + y(gainAt(q, f)); }
  return h('span', { class: 'eqpic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}">${[100, 1000, 10000].map(f => `<path d="M${X(f)} 0V${H}" stroke="#d9dede"/><text x="${+X(f) + (f > 9000 ? -3 : 3)}" y="${H - 4}" text-anchor="${f > 9000 ? 'end' : 'start'}">${f < 1000 ? f : f / 1000 + 'k'}</text>`).join('')}<path d="M0 ${H / 2}H${w}" stroke="#c4cbcb"/><path d="${d}L${w} ${H / 2}L0 ${H / 2}Z" fill="${c}" opacity=".16"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/></svg>` }); };
/** where: {get: the EQ now, put(eq, label, merge id), id, color} */
const trackEq = t => ({ get: () => S().tracks[t].eq, put: (e, l, id) => edit([O.set(['tracks', t, 'eq'], e)], l, id), id: 't' + t, color: color(t), of: nice(S().tracks[t].name) });
const songEq = () => ({ get: () => (S().mix || {}).eq, put: (e, l, id) => edit([S().mix ? O.set(['mix', 'eq'], e) : O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), { eq: e }))], l, id), id: 'song', color: '#4d5358', of: 'The whole song' });
const eqLamp = (w, text = 'EQ') => lamp(text, inEq(w.get()), LIGHT.in, { 'aria-label': 'EQ, ' + w.of, onclick: () => { const e = w.get(); w.put(Object.assign(full(e), { on: inEq(e) ? 0 : 1 }), 'EQ'); if (!e && U.tab === 'mix') { U.open.add(w.id); paint(); } } });
const BANDS = [['Low', 'low', db], ['Low at', 'lowF', v => hz(M.eqLowHz(v))], ['Middle', 'mid', db], ['Middle at', 'midF', v => hz(M.eqMidHz(v))], ['High', 'high', db], ['High at', 'highF', v => hz(M.eqHighHz(v))], ['Focus', 'midQ', v => M.eqQ(v).toFixed(1)], ['Low cut', 'cut', v => v < 1 ? 'Off' : hz(M.eqLowHz(v))]];
const LOOK = { low: 'tone', mid: 'tone', high: 'tone', lowF: 'plain', midF: 'plain', highF: 'plain', midQ: 'plain', cut: 'plain' };
const band = (w, [label, f, format]) => knob({ id: w.id + '.eq.' + f, k: 'eq' + f, label, min: 0, max: 127, def: full(null)[f], mid: format === db, value: full(w.get())[f], hue: LOOK[f], shape: 'cap', color: w.color, format, about: { midQ: 'How narrow the middle band is', cut: 'Takes away everything under it' }[f], set: (v, id) => w.put(Object.assign(full(w.get()), { on: 1, [f]: v }), 'EQ', id + f), done: paint });
/** the EQ as a section: what it does, drawn, and every band */
const eqSection = (w, room = [2, 3, 4]) => { const e = w.get(); return { name: 'EQ', of: w.of, off: !inEq(e), body: (a, b) => curve(e, w.color, Math.round(a), Math.round(b)), w: room, list: BANDS.map(b => band(w, b)) }; };
const DYN = [['Gate', 'NOISE GATE'], ['Comp', 'COMPRESSOR']], find = (t, type) => (S().tracks[t].inserts || []).findIndex(x => x && x.type === type);
/** a gate or a compressor put in, or taken out and kept. A gate goes first, and a compressor after it */
const dynLamp = (t, [text, type]) => { const i = find(t, type), x = i >= 0 && S().tracks[t].inserts[i]; return lamp(text, x && x.on !== 0, LIGHT.in, { 'aria-label': nice(type) + ', ' + nice(S().tracks[t].name), onclick: () => {
  if (x) return edit([O.set(['tracks', t, 'inserts', i, 'on'], x.on === 0 ? 1 : 0)], text.toUpperCase()); const have = (S().tracks[t].inserts || []).filter(q => q && q.type !== 'OFF'); if (have.length >= M.MAX_INSERTS) return say('This channel has all the effects it can hold');
  have.splice(type === 'COMPRESSOR' && have[0] && have[0].type === 'NOISE GATE' ? 1 : 0, 0, M.insert({ type })); if (edit([O.set(['tracks', t, 'inserts'], have)], text.toUpperCase())) { U.open.add('t' + t); paint(); } } }); };
const dynSection = (t, [, type]) => { const i = find(t, type); if (i < 0) return null; const at = ['tracks', t, 'inserts', i], T = M.INSERT_TYPES.find(y => y.name === type); return { name: nice(type), of: nice(S().tracks[t].name), off: S().tracks[t].inserts[i].on === 0, list: [...T.params.map((q, j) => K(nice(q.label), at.concat('p', j), { min: q.min, max: q.max, def: q.def, shape: 'cap' })), K('Amount', at.concat('mix'), { def: T.mix ?? 100, shape: 'cap', about: 'Under 100, some of the sound goes round it' })] }; };
/** a channel: its fader, its place and what is lit. With More, its EQ, gate and compressor beside them */
function channel(t) {
  const tr = S().tracks[t], n = nice(tr.name), c = color(t);
  return { id: 't' + t, name: n, cls: 'strip' + (U.t === t ? ' on' : ''), attrs: { style: { '--tint': tint(c), '--c': c } }, title: h('button', { type: 'button', class: 'nm', onclick: () => { U.t = t; U.tab = 'effects'; paint(); }, title: 'Its effects' }, n), sections: [{ w: [2, 2, 2], body: () => h('div', { class: 'ch' }, h('div', { class: 'fd', 'data-m': t }, fader({ id: 'fd' + t, label: n + ' level', value: tr.level, def: 80, color: c, set: set(['tracks', t, 'level'], 'LEVEL'), done: paint })),
    h('div', { class: 'rt' }, knob({ id: 'pan' + t, label: 'Place', size: 'small', shape: 'dial', min: -100, max: 100, def: 0, mid: true, value: tr.pan || 0, color: c, format: panText, set: set(['tracks', t, 'pan'], 'PLACE'), done: paint }), h('div', { class: 'lamps' }, eqLamp(trackEq(t)), DYN.map(d => dynLamp(t, d)), muteSolo(t)))) }],
    more: () => [eqSection(trackEq(t)), ...DYN.map(d => dynSection(t, d))].filter(Boolean) };
}
/** the whole song's own EQ and what holds it together, as sections */
const songSet = () => [eqSection(songEq()), { name: 'Desk', of: 'The whole song', list: [['Glue', 'glue', 'Presses the whole song together, 4 dB at most'], ['Desk drive', 'consoleDrive', 'Every channel pushed into the desk'], ['Tape', 'tape', 'The whole song onto tape']].map(([l, k, about]) => knob({ id: 'mix.' + k, k, label: l, shape: 'cap', value: (S().mix || {})[k] || 0, def: 0, max: 100, about, color: '#4d5358', set: (v, id) => edit([S().mix ? O.set(['mix', k], v) : O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), { [k]: v }))], l.toUpperCase(), id), done: paint })) }];
return { instrument, shapeOf, modelled, channel, songSet, songLamp: () => eqLamp(songEq()), eq: t => { const w = trackEq(t), on = inEq(w.get()); return { id: 'eq' + t, name: 'EQ', off: !on, actsW: 44, acts: [eqLamp(w, on ? 'On' : 'Off')], sections: [{ ...eqSection(w, [3, 4, 99]), off: false }] }; }, lamp, LIGHT };
};
})();
