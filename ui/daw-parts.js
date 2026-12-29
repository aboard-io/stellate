// THE DAW PAGE'S INSTRUMENT AND CHANNEL (ui/daw.js, docs/DAW.md). A modelled instrument is drawn as it stands in the room, with
// where it is played, its microphones and every setting its model has. A channel of the mix has its EQ, gate and compressor
// beside its fader: a lit button is in the sound. What is here is modules and sections for ui/daw-grid.js, which lays them out.
// Defines window.S88DawParts: a function of the page's own helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, O = window.S88Ops, P = window.S88Plain, MP = window.S88ModelPictures, SH = window.S88ModelShapes, SI = window.S88SynthIcons;
const { h, icon, choice, fader, slider } = P, knob = window.S88Controls.control, S = () => M.song;

window.S88DawParts = g => {
const { U, nice, color, tint, edit, act, set, say, paint, K, fxPic, panText, playing, hearSoon } = g;
/** a button that lights while what it does is on. c: the lamp's colour */
const lamp = (text, on, c, o) => h('button', Object.assign({ type: 'button', class: 'lamp', 'aria-pressed': String(!!on), style: { '--l': c } }, o), text);
const LIGHT = { mute: '#ff6a55', solo: '#ffd023', in: '#4fe08a' };
const muteSolo = t => { const tr = S().tracks[t], n = nice(tr.name); return h('span', { class: 'ms' }, lamp(msg('parts-m'), tr.mute, LIGHT.mute, { 'aria-label': msg('parts-mute-button', { value: n }), onclick: () => act('track.mute', { t }) }), lamp(msg('parts-s'), tr.solo, LIGHT.solo, { 'aria-label': msg('parts-solo-button', { value: n }), onclick: () => act('track.solo', { t }) })); };

// ======================================================================= a modelled instrument
const mountPictures = () => MP.host({ song: S, command: (id, args, o) => { if (o.quiet) P.dragging = true; const ok = window.S88C.exec(id, args, { at: o.at, label: o.label, merge: o.merge }); if (!playing()) hearSoon(U.t); return ok; }, render: () => { P.dragging = false; paint(); } });
const svg = (t, side) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('class', 'mp ' + (side ? 'mp-far' : 'mp-near')); e.setAttribute('data-mp', String(t)); e.setAttribute('role', 'group'); if (side) e.setAttribute('data-mp-side', ''); return e; };
const shapeOf = tr => tr.mode !== 3 && tr.mode !== 4 && tr.patch && !tr.patch.instrument ? SH.of(M.layers(tr.patch)[0]) : null;
/** the layers of a sound that are models with settings of their own */
const modelled = tr => tr.patch.instrument ? [] : M.layers(tr.patch).map((op, k) => ({ op, k })).filter(({ op }) => op.type !== 'OFF' && op.type !== 'TABLE' && op.level > 0 && M.kindFields(op).length);
/** an instrument as it stands, and its microphones, as modules (ui/daw-grid.js). Its settings are its layer's, in ui/daw.js */
function instrument(t) {
  const tr = S().tracks[t], s = shapeOf(tr); if (!s) return []; mountPictures(); const p = tr.patch, on = !!p.micPair, Q = ['tracks', t, 'patch'];
  // (off, there are no microphones: not in the picture, and with no settings: the instrument has the room)
  const face = w => h('div', { class: 'pics' }, svg(t), on && w > 420 && svg(t, true));
  const pickups = [msg('parts-omni'), msg('parts-cardioid'), msg('parts-figure-8')].map((name, k) => [k, name]);
  const distance = { id: 'mic' + t, label: msg('parts-distance-of-the-microphones'), value: p.micHeight ?? 32, max: 100, color: color(t),
    format: v => Units.metres((12 + v * 0.9) / 100), set: set(Q.concat('micHeight'), 'MICROPHONES'), done: paint };
  // (the distance is said beside its name, and as it is moved)
  const says = h('output', { class: 'micfar' }, distance.format(distance.value)), put = distance.set;
  distance.set = (v, id) => { put(v, id); says.textContent = distance.format(v); };
  const pair = () => h('div', { class: 'micset' },
    choice(msg('parts-pickup'), pickups, p.micPattern ?? 1, v => edit([O.set(Q.concat('micPattern'), v)], 'MICROPHONES')),
    h('b', null, msg('parts-distance'), ' ', says), slider(distance), s.heard ? h('p', null, msg('parts-this-one-is-heard-through-a')) : null);
  const down = lamp(msg('parts-on'), true, LIGHT.in, { 'aria-label': msg('parts-microphones'), 'data-k': 'mics', onclick: () => MP.mics(t) });
  const up = h('button', { type: 'button', class: 'pl-b', 'data-k': 'mics', onclick: () => MP.mics(t) }, msg('parts-put-up-two-microphones'));
  return [{ id: 'instrument', name: s.name, cls: 'inst', acts: on ? [] : [up], actsW: on ? 0 : 190, sections: [{ body: face, w: [4, 5, 9] }] },
    ...(on ? [{ id: 'mics', name: msg('parts-microphones'), actsW: 44, acts: [down], sections: [{ w: [3, 3, 3], body: pair, fits: true }] }] : [])];
}

// ======================================================================= a channel of the mix
const db = v => Units.db(M.eqDb(v), { places: 1, sign: true }), hz = v => Units.hz(v);
const full = e => Object.assign({}, A.EQ_DEF, M.EQ_MORE(), e), inEq = e => !!e && e.on !== 0;
const curve = (e, c, w, H) => { const g = M.eqCurve(full(e)), y = d => (H / 2 - Math.max(-18, Math.min(18, d)) / 18 * (H / 2 - 3)).toFixed(1), X = f => (Math.log(f / 20) / Math.log(1000) * w).toFixed(1); let d = ''; for (let i = 0; i <= 80; ++i) { const f = 20 * 1000 ** (i / 80); d += (i ? 'L' : 'M') + X(f) + ' ' + y(g(f)); }
  return h('span', { class: 'eqpic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}">${[100, 1000, 10000].map(f => `<path d="M${X(f)} 0V${H}" stroke="#d9dede"/><text x="${+X(f) + (f > 9000 ? -3 : 3)}" y="${H - 4}" text-anchor="${f > 9000 ? 'end' : 'start'}">${f < 1000 ? f : f / 1000 + 'k'}</text>`).join('')}<path d="M0 ${H / 2}H${w}" stroke="#c4cbcb"/><path d="${d}L${w} ${H / 2}L0 ${H / 2}Z" fill="${c}" opacity=".16"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/></svg>` }); };
/** where: {get: the EQ now, put(eq, label, merge id), at: where in the song, id, color} */
const trackEq = t => ({ get: () => S().tracks[t].eq, put: (e, l, id) => edit([O.set(['tracks', t, 'eq'], e)], l, id), at: ['tracks', t, 'eq'], id: 't' + t, color: color(t), of: nice(S().tracks[t].name) });
const songEq = () => ({ get: () => (S().mix || {}).eq, put: (e, l, id) => edit([S().mix ? O.set(['mix', 'eq'], e) : O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), { eq: e }))], l, id), at: ['mix', 'eq'], id: 'song', color: '#4d5358', of: msg('parts-the-whole-song') });
/** the same switch as every effect's */
const eqSwitch = (w, on, key) => { const b = window.S88Plain.tools({ id: '', name: msg('parts-eq'), on, power: () => w.put(Object.assign(full(w.get()), { on: on ? 0 : 1 }), 'EQ') })[0]; b.dataset.k = key; return b; };
const eqLamp = (w, text = 'EQ') => lamp(text, inEq(w.get()), LIGHT.in, { 'aria-label': msg('parts-eq-of', { of: w.of }), onclick: () => { const e = w.get(); w.put(Object.assign(full(e), { on: inEq(e) ? 0 : 1 }), 'EQ'); if (!e && U.tab === 'mix') { U.open.add(w.id); paint(); } } });
const BANDS = window.S88L10n.table(() => ([[msg('parts-low'), 'low', db], [msg('parts-low-at'), 'lowF', v => hz(M.eqLowHz(v))], [msg('parts-high'), 'high', db], [msg('parts-high-at'), 'highF', v => hz(M.eqHighHz(v))],
  [msg('parts-middle'), 'mid', db], [msg('parts-middle-at'), 'midF', v => hz(M.eqMidHz(v))], [msg('parts-its-focus'), 'midQ', v => Units.number(M.eqQ(v), { places: 1 })], [msg('parts-low-cut'), 'cut', v => v < 1 ? msg('parts-off') : hz(M.eqLowHz(v))],
  [msg('parts-upper'), 'mid2', db], [msg('parts-upper-at'), 'mid2F', v => hz(M.eqMidHz(v))], [msg('parts-its-focus'), 'mid2Q', v => Units.number(M.eqQ(v), { places: 1 })], [msg('parts-high-cut'), 'top', v => v < 1 ? msg('parts-off') : hz(M.eqTopHz(v))]]));
const LOOK = { low: 'tone', mid: 'tone', high: 'tone', lowF: 'plain', midF: 'plain', highF: 'plain', midQ: 'plain', cut: 'plain', mid2: 'tone', mid2F: 'plain', mid2Q: 'plain', top: 'plain' };
const band = (w, [label, f, format]) => knob({ id: w.id + '.eq.' + f, song: w.at && w.at.concat(f).join('.'), k: 'eq' + f, label, min: 0, max: 127, def: full(null)[f], mid: format === db, value: full(w.get())[f], hue: LOOK[f], shape: 'cap', color: w.color, format, about: { midQ: msg('parts-how-narrow-the-middle-band-is'), mid2: msg('parts-a-second-middle-band'), mid2Q: msg('parts-how-narrow-the-upper-band-is'), cut: msg('parts-takes-away-everything-under-it'), top: msg('parts-takes-away-everything-over-it') }[f],
  set: (v, id) => { const e = w.get(); if (e && inEq(e)) edit([O.set(w.at.concat(f), v)], 'EQ', id + f); else w.put(Object.assign(full(e), { on: 1, [f]: v }), 'EQ', id + f); }, done: paint });
/** the EQ as a section: what it does, drawn, and every band */
const eqSection = (w, room = [2, 3, 4]) => { const e = w.get(); return { name: msg('parts-eq'), of: w.of, off: !inEq(e), list: BANDS.map(b => band(w, b)) }; };
const DYN = () => [[msg('parts-gate'), 'NOISE GATE'], [msg('parts-compressor-short'), 'COMPRESSOR']], find = (t, type) => (S().tracks[t].inserts || []).findIndex(x => x && x.type === 'LIMITLAB' && Math.round(x.p[9]*.07)===(type==='COMPRESSOR'?2:1));
/** a gate or a compressor put in, or taken out and kept. A gate goes first, and a compressor after it */
const dynLamp = (t, [text, type]) => { const i = find(t, type), x = i >= 0 && S().tracks[t].inserts[i]; return lamp(text, x && x.on !== 0, LIGHT.in, { 'aria-label': nice(type) + ', ' + nice(S().tracks[t].name), onclick: () => {
  if (x) return act('insert.bypass', { t, slot: i }); const have = (S().tracks[t].inserts || []).filter(q => q && q.type !== 'OFF');
  const n = window.S88App.insertFree(S().tracks[t].inserts), to = type === 'COMPRESSOR' && have[0] && find(t,'NOISE GATE')===0 ? 1 : 0, m = 'dyn+' + performance.now();
  if (act('insert.add', { t, type:'LIMITLAB' }, m)) {
    act('insert.lab',{t,slot:n,type:'LIMITLAB',p:M.labPart('LIMITLAB',type==='COMPRESSOR'?1:0)},m);
    if (to < n) act('insert.move', { t, slot: n, to }, m); U.open.add('t' + t); paint(); } } }); };
const dynSection = (t, [, type]) => { const i = find(t, type); if (i < 0) return null; const at = ['tracks', t, 'inserts', i], T = M.INSERT_TYPES.find(y => y.name === 'LIMITLAB'); return { name: nice(type), of: nice(S().tracks[t].name), off: S().tracks[t].inserts[i].on === 0, w: [3, 3, 5], body: () => fxPic({ t, slot: i }, color(t)), list: [...T.params.slice(0,4).map((q, j) => K(nice(q.label), at.concat('p', j), { min: q.min, max: q.max, def: q.def, shape: 'cap' })), K(msg('parts-amount'), at.concat('mix'), { def: T.mix ?? 100, shape: 'cap', about: msg('parts-under-100-some-of-the-sound') })] }; };
/** how much of a sound goes to each bus */
const sentTo = t => {
  const R = window.S88DawMixing(g), list = R.sentTo({ t }).map(k => R.sendKnob({ t }, k));
  return list.length > 0 && { name: msg('mixer-sent-to'), of: nice(S().tracks[t].name), list };
};
/** how much is being held down now, in five lights: 1, 3, 6, 10 and 15 dB (ui/daw.js lights them). at: a channel, or bus */
const reduced = (at, title) => h('span', { class: 'gr', 'data-gr': at, title, role: 'img', 'aria-label': title }, [15, 10, 6, 3, 1].map(d => h('i', { 'data-db': d })));
/** a channel: its fader, its place and what is lit. With More, its EQ, gate and compressor beside them */
function channel(t) {
  const tr = S().tracks[t], n = nice(tr.name), c = color(t);
  // (notes only: where they go, and what they are muted by)
  if (g.TR.midiInto(t) >= 0) return { id: 't' + t, name: n, cls: 'strip', sections: [{ w: [2, 2, 2], body: () => h('div', { class: 'dvmidi' }, g.TR.midiTo(t, 'ch' + t), h('div', { class: 'lamps' }, muteSolo(t))) }] };
  return { id: 't' + t, name: n, cls: 'strip' + (U.t === t ? ' on' : ''), attrs: { style: { '--tint': tint(c), '--c': c } }, title: h('button', { type: 'button', class: 'nm', onclick: () => { U.t = t; U.tab = 'effects'; paint(); }, title: msg('parts-its-effects') }, n), sections: [{ w: [2, 2, 2], body: () => h('div', { class: 'ch' }, h('div', { class: 'fd', 'data-m': t }, fader({ id: 'fd' + t, song: 'tracks.' + t + '.level', label: msg('parts-level', { value: n }), value: tr.level, def: 80, color: c, set: set(['tracks', t, 'level'], 'LEVEL'), done: paint })),
    h('div', { class: 'rt' }, knob({ id: 'pan' + t, song: 'tracks.' + t + '.pan', label: msg('parts-place'), size: 'small', shape: 'dial', min: -100, max: 100, def: 0, mid: true, value: tr.pan || 0, color: c, format: panText, set: set(['tracks', t, 'pan'], 'PLACE'), done: paint }), h('div', { class: 'lamps' }, eqLamp(trackEq(t)), DYN().map(d => dynLamp(t, d)), muteSolo(t), reduced(t, msg('parts-reduction'))))) }],
    more: () => [sentTo(t), eqSection(trackEq(t)), ...DYN().map(d => dynSection(t, d))].filter(Boolean) };
}
/** the whole song's own EQ, its compressor and the desk, as sections */
const mixNow = () => Object.assign(M.MIX_DEFAULTS(), M.BUS_DEFAULTS(), S().mix), putMix = (k, v, label, id) => edit([S().mix ? O.set(['mix', k], v) : O.set(['mix'], Object.assign(M.MIX_DEFAULTS(), { [k]: v }))], label, id);
const mixKnob = ([label, k, about, o = {}]) => knob(Object.assign({ id: 'mix.' + k, k, label, shape: 'cap', value: mixNow()[k] || 0, def: M.BUS_DEFAULTS()[k] ?? 0, max: 100, about, color: '#4d5358', set: (v, id) => putMix(k, v, label.toUpperCase(), id), done: paint }, o));
const BUS = window.S88L10n.table(() => ([[msg('parts-threshold'), 'busThr', msg('parts-where-it-starts-to-press'), { min: -40, max: 0, format: v => Units.db(v) }], [msg('parts-ratio'), 'busRatio', msg('parts-how-hard-it-presses'), { min: 1.5, max: 10, step: 0.5, format: v => msg('parts-ratio-to-one', { ratio: Units.number(v, { upTo: 1 }) }) }], [msg('parts-attack'), 'busAtk', msg('parts-a-slow-one-lets-the-hits'), { min: 0.1, max: 30, step: 0.1, format: v => Units.ms(v, { upTo: 1 }) }],
  [msg('parts-release'), 'busRel', msg('parts-at-auto-it-follows-the-music'), { max: 1200, step: 50, format: v => v < 1 ? msg('parts-auto') : Units.ms(v) }], [msg('parts-make-up'), 'busMake', msg('parts-level-added-after-it'), { max: 15, step: 0.5, format: v => Units.db(+v, { places: 1, sign: true }) }], [msg('parts-amount'), 'busMix', msg('parts-under-100-some-of-the-song'), { format: v => Units.percent(v) }], [msg('parts-bass-ignored'), 'busHp', msg('parts-it-takes-no-notice-of-what'), { max: 300, step: 5, format: v => v < 1 ? msg('parts-off') : Units.hz(v) }]]));
const busLamp = (text = msg('parts-compressor-short')) => { const on = !!mixNow().bus; return lamp(text, on, LIGHT.in, { 'data-k': 'mix.bus', 'aria-label': msg('parts-compressor-the-whole-song'), onclick: () => putMix('bus', on ? 0 : 1, 'BUS COMPRESSOR') }); };
/** a switch of the whole song's mix */
const mixSwitch = (label, k) => {
  const on = !!mixNow()[k], flip = () => putMix(k, on ? 0 : 1, label.toUpperCase());
  const button = h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(on), 'aria-label': label, 'data-k': 'mix.' + k, onclick: flip }, h('i'));
  return h('div', { class: 'fld' }, button, h('b', null, label));
};
/** the last steps of the whole song: how loud and how wide it is, and what stops its peaks */
const outSection = () => {
  const now = mixNow(), hz = v => Units.hz(v), db = v => Units.db(v, { places: 1 });
  const list = [
    mixKnob([msg('parts-trim'), 'gain', msg('parts-trim-about'), { min: -24, max: 24, step: 0.5, mid: true, format: db }]),
    mixKnob([msg('parts-width'), 'width', msg('parts-width-about'), { max: 200, def: 100, mid: true, format: v => Units.percent(v) }]),
    mixSwitch(msg('parts-bass-in-the-middle'), 'monoBass'),
    now.monoBass && mixKnob([msg('parts-middle-below'), 'monoHz', msg('parts-middle-below-about'), { min: 40, max: 300, def: 120, step: 5, format: hz }]),
    mixSwitch(msg('parts-limiter'), 'limiter'),
    now.limiter && mixKnob([msg('parts-ceiling'), 'ceiling', msg('parts-ceiling-about'), { min: -12, max: 0, def: -1, step: 0.1, format: db }]),
    mixKnob([msg('parts-bits'), 'bits', msg('parts-bits-about'), { min: 4, max: 16, def: 16, format: v => Units.number(v) }]),
    mixSwitch(msg('parts-dither'), 'dither'),
  ];
  return { name: msg('parts-out'), of: msg('parts-the-whole-song'), list: list.filter(Boolean) };
};
const songSet = () => [eqSection(songEq()), { name: msg('parts-compressor'), of: msg('parts-the-whole-song'), off: !mixNow().bus, list: BUS.map(mixKnob) },
  { name: msg('parts-desk'), of: msg('parts-the-whole-song'), list: [[msg('parts-glue'), 'glue', msg('parts-presses-the-whole-song-together-4')], [msg('parts-desk-drive'), 'consoleDrive', msg('parts-every-channel-pushed-into-the-desk')], [msg('parts-tape'), 'tape', msg('parts-the-whole-song-onto-tape')]].map(mixKnob).concat(mixSwitch(msg('parts-desk-drive-is-on'), 'consoleOn'), mixSwitch(msg('parts-even-level'), 'comp')) }, outSection()];
return { mountPictures, instrument, shapeOf, modelled, channel, songSet, /** the switch of the first two of them */ songSwitch: (i, text) => i === 0 ? [eqLamp(songEq(), text)] : i === 1 ? [busLamp(text)] : [], songLamp: () => [eqLamp(songEq()), busLamp(), reduced('bus', msg('parts-what-the-compressor-takes-off-the'))], eq: t => { const w = trackEq(t), on = inEq(w.get()); return { id: 'eq' + t, name: msg('parts-eq'), off: !on, actsW: 34, acts: [eqSwitch(w, on, 'eq' + t + '.on')], sections: [{ ...eqSection(w, [3, 4, 99]), off: false }] }; }, lamp, LIGHT };
};
})();
