// NEURON, as a room: a sound designed from up to four voices. They stand at the corners of a square and one point between them
// blends them; the voice that is open shows its wave cube, its instrument or its two sounds, with its main knobs; under it is
// all that moves, on one line of time, and a list of what moves what. It is any sound of the song: one with a single layer has
// one voice, and more can be added. The place to begin is a recipe. docs/SURFACE.md.
// Fills S88Rooms.made.neuron. Its modules are laid out by the editor's grid (ui/daw-grid.js), any setting comes from the
// song's schema (ui/daw-settings.js), and each change is a command, so a drag is one step of undo.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, O = window.S88Ops, A = window.S88App, P = window.S88Plain, CT = window.S88Controls, SI = window.S88SynthIcons, Lib = window.S88Library, L = window.S88L, { h, icon } = P;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song, deep = (o, p) => p.reduce((x, k) => x == null ? x : x[k], o);
const HUE = ['#c64e1c', '#1b7d90', '#7350bd', '#a26c00'], AXIS = ['#c64e1c', '#27855a', '#3566bf'], LFO = [2, 3, 12, 13], PATHS = 16; // (LFO, PATHS: where the four waves and the paths are among the sources)
/** how one voice works on another: what it is called, by its number in the song */
const WAYS = window.S88L10n.table(() => ([
  msg('neuron-ways-not-at-all'),
  msg('neuron-ways-bends'),
  msg('neuron-ways-rings-with'),
  msg('neuron-ways-takes-away-from'),
  msg('neuron-ways-sets-going'),
  msg('neuron-ways-folds'),
  msg('neuron-ways-leads')
])), WAYTIP = window.S88L10n.table(() => ([
  '',
  msg('neuron-waytip-the-one-is-the-phase-of'),
  msg('neuron-waytip-the-two-are-multiplied'),
  msg('neuron-waytip-what-they-share-goes'),
  msg('neuron-waytip-the-one-strikes-or-blows-the'),
  msg('neuron-waytip-the-one-folds-the-other-over'),
  msg('neuron-waytip-the-other-is-as-loud-as')
]));
const BEATS = [0, 1 / 8, 1 / 6, 1 / 4, 3 / 8, 1 / 3, 1 / 2, 3 / 4, 2 / 3, 1, 1.5, 4 / 3, 2, 3, 4, 8, 12, 16, 32, 64, 128], LEG = [0, 16, 8, 4, 2, 1, .5, .25, .125, 2 / 3, 1 / 3, 1 / 6, .75]; // (a wave's times and a path's, in beats)
/** a neural voice's own settings: where the song keeps them, what they are called */
const NEURAL = window.S88L10n.table(() => ([
  ['level', msg('neuron-neural-level'), 100],
  ['posZ', msg('neuron-neural-drive'), 127],
  ['snap', msg('neuron-neural-strike'), 100],
  ['cons', msg('neuron-neural-bright'), 100],
  ['breath', msg('neuron-neural-space'), 100],
  ['damp', msg('neuron-neural-copies'), 100]
]));
const ENGINE = window.S88L10n.table(() => ([
  msg('neuron-engine-instruments'),
  msg('neuron-engine-analog'),
  msg('neuron-engine-fm'),
  msg('neuron-engine-waves-and-phase'),
  msg('neuron-engine-grains'),
  msg('neuron-engine-strings'),
  msg('neuron-engine-bells'),
  msg('neuron-engine-singers'),
  msg('neuron-engine-folder-and-gate'),
  msg('neuron-engine-recordings'),
  msg('neuron-engine-organ'),
  msg('neuron-engine-wave-cubes')
]));

window.S88Rooms.made.neuron = async (el, g) => {
  await window.S88Rooms.need('room-neuron.css');
  // (opened on a row of recordings, it shows the first that has voices: one that is played before a kit)
  if (S().tracks[g.U.t]?.mode === 4) { const has = (q, i) => q.mode !== 4 && (window.S88Hosts?.at(S(), i)?.kind ?? 'drums') === 'drums', l = S().tracks, i = l.findIndex((q, n) => q.mode !== 3 && has(q, n)), t = i >= 0 ? i : l.findIndex(has); if (t >= 0) g.U.t = t; }
  const top = h('div', { class: 'nv-strip' }), low = h('div', { class: 'nv-strip low' }), bar = h('div', { class: 'rbar pairs' }); el.append(bar, top, low);
  let k = 0, lane = 'env', seen = '', sheet = null, shown = -1, wire = {}, pickTab = 'recipes', gone = false, note = null, meta = null;

  // ======================================================================= the sound that is chosen
  const t = () => g.U.t, tr = () => S().tracks[t()], drum = () => tr().mode === 3, pad = () => g.U.pad, at = () => drum() ? ['tracks', t(), 'kit', pad()] : ['tracks', t(), 'patch'], patch = () => deep(S(), at()), op = (i = k) => (patch().ops || [])[i], opAt = (i = k) => at().concat('ops', i);
  const on = i => { const o = op(i); return !!o && !!o.type && o.type !== 'OFF'; }, live = () => [0, 1, 2, 3].filter(on), hear = () => { if (!g.playing()) g.hearSoon(t(), drum() ? pad() : undefined); };
  const act = (id, args, merge) => { A.U.track = t(); if (drum()) A.U.pad = pad(); return g.act(id, args || {}, merge); }, name = () => g.nice(drum() ? g.padsOf(tr())[pad()] : !patch().name || patch().name === 'INIT' ? tr().name : patch().name);
  const K = (label, key, o = {}) => g.K(label, opAt().concat(key), { hear, color: HUE[k], ...o }), signed = v => Units.number(v, { sign: true });
  /** the morph part of a voice, with its two sounds */
  const neural = o => { const d = o && o.type === 'BUILT' && o.inst && (o.inst.parts || []).find(p => p.kind === 'ddsp'); return d ? d.set : null; };
  const isCube = o => { const n = neural(o); return !!n && n.coreA === 11; }, cubeSet = o => o.type === 'TABLE' ? window.S88D.tableSets(S()).find(q => q.name === o.table) || M.TABLE_ROM[0] : isCube(o) ? M.TABLE_ROM[neural(o).cubeIdx || 0] : null;
  const bridge = async () => { if (!window.S88SplBridge) await window.S88Rooms.need('spl-bridge.js'); await window.S88SplBridge.ensureReady(); meta = window.S88SplBridge.meta; };
  const core = (c = 0, prog = 0) => {
    if (c === 0 && prog >= 128) {
      const model = meta && [...meta.physPresets, ...meta.drumCircuits, ...meta.acousticDrums].find(x => x.prog === prog);
      return g.nice(model ? model.name.replace(/^Model /, '') : msg('neuron-physical-model'));
    }
    const voice = meta && (meta.n9CoreVoices[c] || []).find(x => x.prog === prog);
    return g.nice(voice ? voice.name : (ENGINE[c] || '').replace(/s$/, ''));
  };
  /** what a neural voice's two sounds are called: a recording and a wave cube by their own names */
  const its = n => [[n.coreA, n.program, n.pcmA], [n.coreB, n.morphTarget, n.pcmB]].map(([c, prog, pcm]) => pcm >= 0 ? g.nice(((M.samples || [])[pcm] || { name: msg('neuron-a-recording') }).name) : c === 11 ? g.nice(M.TABLE_ROM[n.cubeIdx || 0].name) : core(c, prog));
  const says = o => { if (!o) return ''; const n = neural(o); if (o.type === 'TABLE') return g.nice(o.table); if (!n) return SI.ofOp(o).name; const [a, b] = its(n); return a === b || !(o.pos > 0) ? a : window.S88L10n.list([a, b]); };

  // ======================================================================= the blend
  /** how much of each voice there is at a point, as the engine has it (Synth.cpp): by its nearness to the voice's corner, among those that sound */
  const shares = (x, y) => { const e = [(1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y].map((v, i) => on(i) ? v : 0), n = e.reduce((a, b) => a + b, 0); return e.map((v, i) => n > 1e-4 ? v / n : on(i) ? 1 : 0); };
  const moving = () => (patch().mod || []).filter(r => r.src && r.amt && /^VEC [XY]$/.test(M.destId(r.dst)));
  function blend() {
    const q = tr(), many = live().length > 1 && !drum(), blended = !!q.vecOn && many; let v = [(q.vecX ?? 50) / 100, (q.vecY ?? 50) / 100];
    const tiles = [0, 1, 2, 3].map(i => on(i) ? h('button', { type: 'button', class: 'nv-v', style: { '--c': HUE[i] }, 'data-k': 'v' + i, title: says(op(i)), 'aria-pressed': String(k === i), 'aria-label': msg('neuron-voice', { index: (i + 1), value: says(op(i)) }), onclick: () => { k = i; g.paint(); } }, h('b', null, String(i + 1)), h('span', null, says(op(i))), h('small'), h('i')) : h('button', { type: 'button', class: 'nv-v none', 'data-k': 'v' + i, 'aria-label': msg('neuron-add-voice', { index: (i + 1) }), onclick: () => pick(i) }, icon('plus', 14), h('span', null, msg('neuron-voice-number', { index: (i + 1) }))));
    const puck = h('u', many ? { role: 'slider', tabindex: 0, 'aria-label': msg('neuron-blend-of-the-voices'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'data-k': 'blend' } : { hidden: true }), box = h('div', { class: 'nv-pad' + (many ? '' : ' off') + (blended ? '' : ' idle') }, h('span', { html: orbit() }), puck, !blended && h('p', null, drum() ? msg('neuron-a-drum-plays-its-voices-at') : many ? msg('neuron-each-at-its-own-level-press') : msg('neuron-add-a-voice-and-blend-the')));
    if (many) box.style.background = live().map(i => `radial-gradient(circle at ${i % 2 * 100}% ${i > 1 ? 100 : 0}%, color-mix(in srgb, ${HUE[i]} 62%, transparent), transparent 74%)`).join(', ') + ', #eef0f0';
    const show = b => { box.style.setProperty('--x', v[0]); box.style.setProperty('--y', v[1]); const e = shares(...v); tiles.forEach((x, i) => { if (!on(i)) return; const n = b ? e[i] : op(i).level / 100; x.style.setProperty('--n', clamp(n, 0, 1)); x.querySelector('small').textContent = b ? Units.percent(n * 100) : Units.number(n * 100); }); puck.setAttribute('aria-valuenow', Math.round(v[0] * 100)); puck.setAttribute('aria-valuetext', b ? window.S88L10n.list(live().map(i => msg('neuron-voice-level', { index: i + 1, level: Units.percent(e[i] * 100) }))) : msg('neuron-off')); };
    const put = (x, y, id) => { v = [clamp(x, 0, 1), clamp(y, 0, 1)]; box.classList.remove('idle'); const p = box.querySelector('p'); if (p) p.remove(); show(true); act('sound.blend', { x: Math.round(v[0] * 100), y: Math.round(v[1] * 100) }, id); };
    if (many) {
      box.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); puck.focus({ preventScroll: true }); box.setPointerCapture(e.pointerId); P.dragging = true; const id = 'blend' + performance.now(), go = m => { const r = box.getBoundingClientRect(); put((m.clientX - r.left - 18) / (r.width - 36), (m.clientY - r.top - 18) / (r.height - 36), id); }; go(e); if (!g.playing()) hold();
        const up = () => { box.removeEventListener('pointermove', go); P.dragging = false; lift(); g.paint(); }; box.addEventListener('pointermove', go); box.addEventListener('pointerup', up, { once: true }); box.addEventListener('pointercancel', up, { once: true }); });
      puck.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = e.shiftKey ? .1 : .02; put(v[0] + d[0] * n, v[1] + d[1] * n, 'blendkeys'); hear(); });
    }
    show(blended); return h('div', { class: 'nv-blend', role: 'group', 'aria-label': msg('neuron-the-voices') }, tiles[0], tiles[1], box, tiles[2], tiles[3]);
  }
  /** where waves carry the point, over sixteen seconds: a line on the square */
  function orbit() {
    const r = moving(); if (!r.length || !tr().vecOn) return ''; const go = (ax, s) => r.filter(q => M.destId(q.dst) === 'VEC ' + ax).reduce((n, q) => { const i = LFO.indexOf(q.src); return i < 0 ? n : n + wave(patch().lfo[i], s) * q.amt / 100; }, 0), per = Math.min(16, ...r.map(q => LFO.indexOf(q.src)).filter(i => i >= 0).map(i => 8 / turns(patch().lfo[i]))); let d = '';
    for (let i = 0; i <= 600; ++i) { const s = i / 600 * per; d += (d ? 'L' : 'M') + (clamp((tr().vecX ?? 50) / 100 + go('X', s), 0, 1) * 100).toFixed(1) + ' ' + (clamp((tr().vecY ?? 50) / 100 + go('Y', s), 0, 1) * 100).toFixed(1); }
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="#1c1e21" stroke-opacity=".45" stroke-width="2" vector-effect="non-scaling-stroke"></path></svg>`;
  }
  const hold = () => { lift(); M.start(); if (M.flush) M.flush(); note = [t(), g.homeNote(tr())]; M.noteOn(note[0], note[1], 95); }, lift = () => { if (note) M.noteOff(...note); note = null; };

  // ======================================================================= the voice that is open
  /** a voice's wave cube, solid: the set it reads, and its point */
  function cube() {
    const o = op(), n = isCube(o), set = cubeSet(o), keys = n ? ['posY', 'posZ', 'damp'] : ['pos', 'posY', 'posZ'], big = n ? [127, 127, 100] : [127, 127, 127], T = t(), i = k, D = opAt();
    return CT.cube({ id: 'cube' + k, label: msg('neuron-place-in', { name: g.nice(set.name) }), color: HUE[k], set, point: keys.map((q, a) => (o[q] ?? 0) / big[a] * 127), wave: ([x, y, z], p) => M.cubeAt(set, x, y, p, z), live: () => !n && !drum() && M.cubePos[T] ? M.cubePos[T][i] : null,
      set3: (v, id) => { g.edit(keys.map((q, a) => O.set(D.concat(q), Math.round(v[a] / 127 * big[a]))), 'PLACE IN THE CUBE', id); hear(); }, done: g.paint });
  }
  /** a plain wave, as it is */
  const shape = (o, w, ht) => { const c = h('canvas', { class: 'nv-shape', 'aria-hidden': 'true', style: { '--tint': g.tint(HUE[k]) } }), x = g.sized(c, w, ht); c.style.width = c.style.height = ''; x.strokeStyle = HUE[k]; x.lineWidth = 2.6; x.lineJoin = 'round'; x.beginPath(); const pw = clamp((o.pw ?? 50) / 100, .05, .95), kind = String(M.WAVES[o.wave || 0]); let seed = 3;
    for (let i = 0; i <= w; ++i) { const p = i / w * 3 % 1, y = /SQU|PULSE/.test(kind) ? p < pw ? 1 : -1 : /TRI/.test(kind) ? 1 - 4 * Math.abs(p - .5) : /SAW/.test(kind) ? 1 - 2 * p : M.isNoiseWave(o.wave | 0) ? ((seed = seed * 16807 % 2147483647) / 2147483647) * 2 - 1 : Math.sin(p * 6.2832); x.lineTo(i, ht / 2 - y * ht * .34); } x.stroke(); return c; };
  /** a recording, as loud as it is all along */
  const recording = (o, w, ht) => { const c = h('canvas', { class: 'nv-shape', 'aria-hidden': 'true', style: { '--tint': g.tint(HUE[k]) } }), x = g.sized(c, w, ht), smp = (M.samples || [])[M.sampleOf(o)], n = Math.max(1, Math.floor((w - 20) / 3)); c.style.width = c.style.height = ''; x.fillStyle = HUE[k];
    const draw = d => { let most = .01; const v = Array.from({ length: n }, (_, i) => { let m = 0; for (let a = Math.floor(i / n * d.length), z = Math.floor((i + 1) / n * d.length), j = a; j < z; j += Math.max(1, (z - a) >> 5)) m = Math.max(m, Math.abs(d[j])); most = Math.max(most, m); return m; }); v.forEach((m, i) => { const y = Math.max(2, m / most * ht * .8); x.fillRect(10 + i * 3, (ht - y) / 2, 2, y); }); };
    if (smp) smp.data ? draw(smp.data) : M.sampleData(smp).then(d => { if (d) draw(d); }, () => {}); return c; }; // (read from the file: drawn when it has come)
  /** the two sounds of a neural voice, and between them: across from one to the other, up its body */
  const morph = (o, n, D) => { const q = CT.pad({ id: 'morph' + k, label: msg('neuron-across-to-its-second-sound-up'), x: { label: msg('neuron-morph'), value: o.pos ?? 0, min: 0, max: 127 }, y: { label: msg('neuron-body'), value: o.posY ?? 64, min: 0, max: 127 }, set: (v, id) => { g.edit([O.set(D.concat('pos'), v[0]), O.set(D.concat('posY'), v[1])], 'MORPH', id); hear(); }, done: g.paint }); q.style.width = '100%'; q.querySelector('.way').style.cssText += ';flex:1;height:auto'; q.style.flex = '1'; q.style.minHeight = '0';
    return h('div', { class: 'nv-morph' }, q, h('div', null, its(n).map((name, i) => [name, ['first', 'second'][i]]).map(([name, w]) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'sound' + w, 'aria-label': msg('neuron-change-its-sound', { part: w, sound: name }), title: msg('neuron-change-its-sound-hint', { part: w }), onclick: () => pick(k, w) }, h('span', null, name))))); };
  function voice() {
    const o = op(); if (!on(k)) return []; const n = neural(o), set = cubeSet(o), D = opAt(), MS = window.S88ModelShapes, drawn = !n && MS && MS.of(o), base = [K(msg('neuron-level'), 'level'), K(msg('neuron-fine-tune'), 'fine', { min: -100, max: 100, def: 0, mid: true, format: v => Units.cents(v) }), K(msg('neuron-touch'), 'vel', { def: 50, about: msg('neuron-how-much-playing-harder-changes-it') })]; let sec;
    if (n) { const list = NEURAL.filter(([q]) => !set || q !== 'posZ' && q !== 'damp').map(([q, w, max]) => K(w, q, { max, def: 50 })); list.splice(1, 0, K(msg('neuron-tune'), 'coarse', { min: -48, max: 48, def: 0, mid: true, format: signed })); sec = set ? { w: [3, 4, 7], body: cube, list } : { w: [3, 3, 5], body: () => morph(o, n, D), list }; }
    else if (set) sec = { w: [3, 4, 7], body: cube, list: [...CT.cubeChoices(k, o.table, g.nice, (id, args) => { act(id, args); hear(); g.paint(); }, false), ...base, K(msg('neuron-copies-apart'), 'detune', { def: 0 }), K(msg('neuron-place'), 'pan', { min: -100, max: 100, def: 0, mid: true, shape: 'dial', format: g.panText })] };
    else { const own = (M.KINDS[o.type] && M.kindFields(o) || []).map(([q, w, tip]) => K(g.nice(w), q, { max: /^pos/.test(q) || q === 'dens' ? 127 : 100, def: 50, about: tip })), draws = drawn ? (w, ht) => h('div', { class: 'nv-draw', html: `<svg viewBox="0 0 ${Math.round(w)} ${Math.round(ht)}" class="mp" aria-hidden="true">${window.S88ModelPictures.draw(o, patch(), Math.round(w), Math.round(ht), { dry: true, bare: true, still: true })}</svg>` }) : o.type === 'OSC' ? (w, ht) => shape(o, w, ht) : o.type === 'SAMPLE' ? (w, ht) => recording(o, w, ht) : null;
      if (o.type === 'OSC') own.push(K(msg('neuron-copies-apart'), 'detune', { def: 0 }), K(msg('neuron-octave-below'), 'sub', { def: 0 }));
      if (o.type === 'VOICE' && o.engine === 6) {
        const { singer } = window.S88Settings.layer(o).says;
        own.push(g.G.one(D.concat('singer'), g.G.OPF.fields.singer, HUE[k], singer));
      }
      if (o.type === 'VOICE') own.push(
        K(msg('neuron-breath'), 'breath', { def:o.engine === 6 ? M.singerRest(o.singer).breath : 0 }),
        K(msg('neuron-effort'), 'effort', { def:50 }),
        K(msg('neuron-vowel'), 'vowel', { min:-64, max:63, def:0, mid:true }));
      sec = { ...(draws ? { w:[2,3,5], body:draws } : {}), list:[base[0], ...own, ...base.slice(1)] };
    }
    return [{ id: 'nv' + k, name: msg('neuron-voice-number', { index: (k + 1) }), title: h('h3', { title: says(o) }, h('span', null, msg('neuron-voice', { index: (k + 1), value: says(o) }))), actsW: 130, most: 2, acts: [h('button', { type: 'button', class: 'pl-b', 'data-k': 'change', onclick: () => pick(k) }, msg('neuron-change')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'drop', 'aria-label': msg('neuron-take-voice-out', { index: (k + 1) }), title: msg('neuron-take-it-out'), disabled: live().length < 2, onclick: () => { const i = k; k = live().find(q => q !== i); act('sound.voice', { k: i }); hear(); } }, icon('bin', 15))], sections: [sec], more: have => g.D.parts(g.G.layer(D, HUE[k], k), have) }];
  }
  const filter = () => { const PP = at(), c = g.color(t()), q = (w, key, o) => g.K(w, PP.concat(key), { hear, color: c, ...o }), f = M.FILTERS.indexOf(patch().filter), x = f >= 0 ? f : patch().filter | 0, E = (n, o) => g.G.every(PP, g.G.PF, c, n, o); return { id: 'nvf', name: msg('neuron-all-voices'), most: 2, sections: [{ list: [q(msg('neuron-bright'), 'cut', { max: 127, def: 110, about: msg('neuron-how-much-of-the-top-you') }), M.filterUses(x, 'res') && q(msg('neuron-edge'), 'res', { max: 127, def: 10 }), q(msg('neuron-sweep'), 'fenv', { min: -127, max: 127, def: 0, mid: true, about: msg('neuron-opens-or-shuts-as-each-note') }), q(msg('neuron-drive'), 'drive', { max: 127, def: 0 }), q(msg('neuron-width'), 'width', { def: 30 }), q(msg('neuron-follow'), 'keytrack', { def: 30, about: msg('neuron-high-notes-are-brighter') })] }], more: have => g.D.parts([...g.G.filters(PP, c).filter(x => x && !/shape/i.test(x.name || '')), ...E(msg('neuron-colour'), { only: g.G.COL, lists: { rate: M.DAC_RATES } }), ...E(msg('neuron-how-it-plays'), { only: ['algo', 'glide', 'glideMode', 'voices', 'priority', 'again', 'level', 'panMode'] })], have) }; };

  // ======================================================================= what moves, on one line of time
  const nice = ms => [240, 400, 600, 1000, 1600, 2400, 4000, 6000, 8000, 12000, 16000, 24000, 32000, 64000, 128000].find(n => n >= ms) || 128000, beat = () => 60000 / S().bpm;
  const noise = n => { const x = Math.sin(n * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, turns = l => l.div ? 1000 / (BEATS[l.div] * beat()) : 0.02 * 2 ** (clamp(l.rate, -64, 127) / 127 * 12);
  /** a wave SEC seconds into a note, -1 to 1. What is chance in the engine is chance here too, not the same */
  const wave = (l, sec) => { if (!l) return 0; const c = sec * turns(l) + (l.phase || 0) / 360, n = Math.floor(c), p = c - n; let y = l.shape === 6 || l.shape === 12 ? noise(n) : l.shape === 7 ? noise(n) + (noise(n + 1) - noise(n)) * p * p * (3 - 2 * p) : M.lfoShapeAt(l.shape, p, { steps: l.steps, glide: l.glide, depth: 100 }); if (l.uni) y = (y + 1) / 2; return y * (l.depth ?? 100) / 100 * (l.delay ? clamp(sec * 1000 / l.delay, 0, 1) : 1); };
  const legs = p => { let n = 0; return p.places.map((q, i) => (n += i ? q.sync ? LEG[q.sync] * beat() : q.time || 0 : 0)); };
  const routes = src => (patch().mod || []).filter(r => src(r.src) && r.amt).map(r => destSays(M.destId(r.dst)));
  function lanes() {
    const p = patch(), idle = msg('neuron-moves-nothing-yet'), out = [{ id: 'env', kind: 'env', name: msg('neuron-loudness'), of: msg('neuron-voice-number', { index: (k + 1) }), at: opAt().concat('env'), e: op().env || {}, where: 'op', c: HUE[k] }], sw = routes(s => s === 1); if (p.fenv) sw.unshift(msg('neuron-word-bright'));
    if (sw.length || lane === 'menv') out.push({ id: 'menv', kind: 'env', name: msg('neuron-sweep'), of: sw.join(', ') || idle, at: at().concat('menv'), e: p.menv || { a: 5, d: 300, s: 0, r: 300 }, where: 'menv', c: '#c02a45' });
    (p.lfo || []).forEach((l, i) => { const w = routes(s => s === LFO[i]); if (w.length || lane === 'lfo' + i) out.push({ id: 'lfo' + i, kind: 'wave', i, l, name: msg('neuron-wave', { index: (i + 1) }), of: w.join(', ') || idle, c: '#a26c00' }); });
    (p.paths || []).forEach((q, i) => { const w = routes(s => s >= PATHS + 3 * i && s < PATHS + 3 * i + 3), d = (p.ops || []).findIndex(o => (o.drive | 0) === i + 1); out.push({ id: 'path' + i, kind: 'path', i, q, name: msg('neuron-path', { index: (i + 1) }), of: d >= 0 ? msg('neuron-voice-cube', { index: (d + 1) }) : w.join(', ') || idle, c: '#3566bf' }); });
    if (!out.some(l => l.id === lane)) lane = 'env'; return out;
  }
  const span = l => l.kind === 'env' ? nice(l.e.pts && l.e.pts.length ? l.e.pts.reduce((n, q) => n + q[0], 0) * 1.05 : ((l.e.a || 0) + (l.e.d || 0) + Math.max(100, l.e.r || 0)) * 1.1) : l.kind === 'wave' ? nice(3000 / turns(l.l)) : nice((legs(l.q).pop() || 0) * 1.05 + 100);
  const offAt = (e, T) => clamp(Math.min(T * .74, T - (e.r || 0) * 1.03), (e.a || 0) + (e.d || 0), T);
  /** the places a hand can take in a lane: [ms, 0 to 1, what a pull does, its colour] */
  function grips(l, T) {
    if (l.kind === 'env') { const e = l.e, put = (env, id) => act('env.put', { where: l.where, k, env }, id), off = offAt(e, T);
      if (e.pts && e.pts.length) { let n = 0; return e.pts.map((q, i) => { const from = n; n += q[0]; return [n, q[1] / 100, (ms, v, id) => put({ pts: e.pts.map((x, j) => j === i ? [clamp(Math.round(ms - from), 0, 30000), Math.round(v * 100), x[2] || 0] : x) }, id)]; }); }
      return [[e.a || 0, 1, (ms, v, id) => put({ a: clamp(Math.round(ms), 0, 20000) }, id)], [(e.a || 0) + (e.d || 0), (e.s || 0) / 100, (ms, v, id) => put({ d: clamp(Math.round(ms - (e.a || 0)), 0, 30000), s: Math.round(v * 100) }, id)], [off + (e.r || 0), 0, (ms, v, id) => put({ r: clamp(Math.round(ms - off), 0, 30000) }, id)]]; }
    if (l.kind === 'path') { const w = legs(l.q); return l.q.places.flatMap((q, i) => ['x', 'y', 'z'].map((a, n) => [w[i], q[a] / 127, (ms, v, id) => { act('path.place', { n: l.i, i, key: a, value: Math.round(v * 127) }, id); if (i && !q.sync) act('path.place', { n: l.i, i, key: 'time', value: clamp(Math.round(ms - w[i - 1]), 0, 60000) }, id); }, AXIS[n]])); }
    return [[T / 2, .5 + (l.l.depth ?? 100) / 200, (ms, v, id) => act('lfo.depth', { k: l.i, value: Math.round(clamp((v - .5) * 2, 0, 1) * 100) }, id)]];
  }
  function draw(c, l, T, held) {
    const w = c.clientWidth, ht = c.clientHeight; if (!w || !ht) return; const x = g.sized(c, w, ht), m = 9, X = ms => m + ms / T * (w - 2 * m), Y = v => ht - m - v * (ht - 2 * m), line = f => { x.strokeStyle = l.c; x.lineWidth = 2.2; x.lineJoin = 'round'; x.beginPath(); for (let i = X(0); i <= X(T) + .5; i += 1) x.lineTo(i, Y(f((i - m) / (w - 2 * m) * T))); x.stroke(); }, tall = ht > 70; c.style.width = c.style.height = '';
    x.strokeStyle = 'rgba(28,30,33,.09)'; x.lineWidth = 1; for (let i = 0; i <= 8; ++i) { const a = Math.round(X(T * i / 8)) + .5; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, ht); x.stroke(); } x.font = '600 11px "Avenir Next", system-ui, sans-serif';
    if (l.kind === 'env') { const e = l.e, pts = e.pts && e.pts.length ? e.pts : null, fall = (v0, v1, q) => v1 + (v0 - v1) * Math.exp(-q * 4.6), off = offAt(e, T); let f;
      if (pts) f = ms => { let n = 0, from = 0; for (const q of pts) { if (ms < n + q[0]) { const u = (ms - n) / Math.max(1, q[0]); return from + (q[1] / 100 - from) * u ** 2 ** ((q[2] || 0) / 33); } n += q[0]; from = q[1] / 100; } return from; };
      else { const a = e.a || 0, s = (e.s || 0) / 100, down = q => q < a ? q / Math.max(1, a) : fall(1, s, (q - a) / Math.max(1, e.d || 1)); f = ms => ms <= off ? down(ms) : fall(down(off), 0, (ms - off) / Math.max(1, e.r || 1)); }
      line(f); x.lineTo(X(T), Y(0)); x.lineTo(X(0), Y(0)); x.closePath(); x.globalAlpha = .14; x.fillStyle = l.c; x.fill(); x.globalAlpha = 1; if (!pts && tall) { x.setLineDash([2, 3]); x.strokeStyle = 'rgba(28,30,33,.4)'; x.beginPath(); x.moveTo(X(off), 4); x.lineTo(X(off), ht - 4); x.stroke(); x.setLineDash([]); x.fillStyle = '#555a60'; x.textAlign = 'right'; x.fillText(msg('neuron-key-let-go'), X(off) - 5, ht - 15); } }
    else if (l.kind === 'wave') { if (T / 1000 * turns(l.l) > w / 4) { const d = (l.l.depth ?? 100) / 200; x.fillStyle = l.c; x.globalAlpha = .4; x.fillRect(X(0), Y(.5 + d), X(T) - X(0), Y(.5 - d) - Y(.5 + d)); x.globalAlpha = 1; } else line(ms => .5 + wave(l.l, ms / 1000) / 2); }
    else { const when = legs(l.q), pl = l.q.places; ['x', 'y', 'z'].forEach((a, n) => { x.strokeStyle = AXIS[n]; x.lineWidth = 2; x.beginPath(); pl.forEach((q, i) => { const v = X(when[i]), y = Y(q[a] / 127); if (i && q.smooth) { const m1 = (X(when[i - 1]) + v) / 2; x.bezierCurveTo(m1, Y(pl[i - 1][a] / 127), m1, y, v, y); } else x.lineTo(v, y); }); x.stroke(); }); if (tall) ['X', 'Y', 'Z'].forEach((s, n) => { x.fillStyle = AXIS[n]; x.fillText(s, w - 44 + n * 13, 13); }); }
    if (lane === l.id) grips(l, T).forEach((q, i) => { x.fillStyle = '#fff'; x.strokeStyle = q[3] || l.c; x.lineWidth = held === i ? 4 : 2.6; x.beginPath(); x.arc(X(Math.min(T, q[0])), Y(clamp(q[1], 0, 1)), l.kind === 'path' ? 4.5 : 6, 0, 7); x.fill(); x.stroke(); });
  }
  function movement() {
    const all = lanes(), T = span(all.find(l => l.id === lane)), rows = all.map(l => { const c = h('canvas', { 'aria-hidden': 'true' }), open = () => { lane = l.id; g.paint(); };
      c.addEventListener('pointerdown', e => { if (e.button || lane !== l.id) return; e.preventDefault(); const r = c.getBoundingClientRect(), W = r.width - 18, H = r.height - 18, hands = grips(l, T), near = hands.map((q, i) => [Math.hypot(9 + Math.min(T, q[0]) / T * W - (e.clientX - r.left), r.height - 9 - q[1] * H - (e.clientY - r.top)), i]).sort((a, b) => a[0] - b[0])[0]; if (!near || near[0] > 30) return; c.setPointerCapture(e.pointerId); P.dragging = true; const id = 'lane' + performance.now(), pull = hands[near[1]][2]; let went = false;
        const go = m => { went = true; pull(clamp((m.clientX - r.left - 9) / W, 0, 1) * T, clamp((r.height - 9 - (m.clientY - r.top)) / H, 0, 1), id); const now = lanes().find(q => q.id === l.id); if (now) draw(c, now, T, near[1]); }, up = () => { c.removeEventListener('pointermove', go); P.dragging = false; if (went) { g.paint(); hear(); } }; c.addEventListener('pointermove', go); c.addEventListener('pointerup', up, { once: true }); c.addEventListener('pointercancel', up, { once: true }); });
      c.addEventListener('click', () => { if (lane !== l.id) open(); }); requestAnimationFrame(() => draw(c, l, T)); return h('div', { class: 'nv-lane' + (lane === l.id ? ' on' : ''), style: { '--c': l.c } }, h('button', { type: 'button', 'data-k': 'lane' + l.id, 'aria-pressed': String(lane === l.id), onclick: open }, h('b', null, l.name), h('small', { title: l.of }, l.of)), h('div', null, c)); });
    return h('div', { class: 'nv-time' }, h('div', { class: 'nv-lanes' }, rows), h('div', { class: 'nv-rule', 'aria-hidden': 'true' }, [0, .25, .5, .75, 1].map(f => h('span', null, T <= 1000 ? msg('neuron-ms', { value: Math.round(T * f) }) : msg('neuron-time-seconds', { value: +(T * f / 1000).toFixed(2) })))));
  }
  const fld = (b, label) => h('div', { class: 'fld' }, b, label && h('b', null, label)), toggle = (label, is, go) => fld(h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!is), 'aria-label': label, 'data-k': 'sw' + label, onclick: go }, h('i')), label), button = (words, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': words, ...o, onclick: go }, words);
  /** the settings of the lane that is open */
  function settings() {
    const l = lanes().find(q => q.id === lane), F = g.G.OPF.fields.env;
    if (l.kind === 'env') { const where = l.where, one = (q, label) => g.G.one(l.at.concat(q), F.fields[q], l.c, { label }), filt = where === 'menv' && g.K(msg('neuron-opens-the-filter'), at().concat('fenv'), { min: -127, max: 127, def: 0, mid: true, hear });
      // (its kind, and its points where it is made of them, are in its window: ui/kit/envelope-box.js)
      return { id: 'nvs-env', name: l.name, most: 5, sections: [{ list: [one('a', msg('neuron-attack')), one('d', msg('neuron-decay')), one('s', msg('neuron-hold')), one('r', msg('neuron-release')), filt] }] }; }
    if (l.kind === 'wave') { const D = at().concat('lfo', l.i), W = { k: l.i }; return { id: 'nvs-lfo', name: l.name, sections: [{ list: [g.G.pick(msg('neuron-shape'), M.LFO_SHAPES, l.l.shape, v => { act('lfo.shape', { ...W, value: v }); hear(); }), g.G.pick(msg('neuron-in-time'), M.LFO_DIVS, l.l.div || 0, v => { act('lfo.sync', { ...W, value: v }); hear(); }), !l.l.div && g.K(msg('neuron-speed'), D.concat('rate'), { min: Math.min(0, l.l.rate), max: 127, hear, format: v => { const n = turns({ rate: v }); return n < 1 ? Units.seconds(1 / n) : msg('unit-hz', { value: Units.number(n, { places: 1 }) }); } }), g.K(msg('neuron-amount'), D.concat('depth'), { hear }), toggle(msg('neuron-with-each-note'), l.l.retrig, () => { act('lfo.retrig', W); hear(); })] }], more: have => g.D.parts(g.G.every(D, g.G.PF.fields.lfo.item, l.c, msg('neuron-all-of-it')), have) }; }
    const n = l.i, pl = l.q.places, D = at().concat('paths', n), d = (patch().ops || []).findIndex(o => (o.drive | 0) === n + 1), mine = d >= 0 ? op(d) : op(), eased = pl.every((q, i) => !i || q.smooth);
    return { id: 'nvs-path', name: l.name, actsW: 34, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('neuron-take-the-path-away'), title: msg('neuron-take-the-path-away'), 'data-k': 'droppath', onclick: () => { lane = 'env'; act('path.remove', { n }); hear(); } }, icon('bin', 15))], sections: [{ list: [
      fld(button(msg('neuron-add-this-place'), () => { act('path.addPlace', { n, x: mine.pos || 0, y: mine.posY || 0, z: mine.posZ || 0, time: 500 }); hear(); }, { disabled: pl.length >= M.PATH_MAX, title: msg('neuron-where-the-voice-s-point-stands') }), msg('neuron-count-places', { count: pl.length })), fld(button(msg('neuron-another-walk'), () => { if (d >= 0 && op(d).type === 'TABLE') act('cube.wander', { k: d }); else act('path.set', { n, places: walk(mine), loop: 0 }); hear(); }), ''), fld(button(msg('neuron-take-the-last'), () => { act('path.removePlace', { n, i: pl.length - 1 }); hear(); }, { disabled: pl.length < 2 }), ''),
      toggle(msg('neuron-goes-round'), l.q.loop >= 0, () => { act('path.point', { n, key: 'loop', value: l.q.loop >= 0 ? -1 : 0 }); hear(); }), toggle(msg('neuron-smooth'), eased, () => { g.edit([O.set(D.concat('places'), pl.map(q => ({ ...q, smooth: eased ? 0 : 1 })))], 'SMOOTH'); hear(); })] }],
      more: () => pl.flatMap((q, i) => g.D.parts(g.G.every(D.concat('places', i), g.G.PF.fields.paths.item.fields.places.item, l.c, msg('neuron-place-number', { index: i + 1 }), { skip: i ? [] : ['time', 'sync', 'smooth'] }), []).map(s => ({ ...s, name: msg('neuron-place-number', { index: (i + 1) }) }))) };
  }
  /** a slow walk round a point and home again */
  const walk = o => { const home = [o.pos ?? 64, o.posY ?? 64, o.posZ ?? 64], p = home.slice(), out = [{ x: home[0], y: home[1], z: home[2], time: 0, smooth: 1 }]; for (let i = 0; i < 5; ++i) { for (let a = 0; a < 3; ++a) p[a] = clamp(Math.round(p[a] + (Math.random() - .5) * 90 + (home[a] - p[a]) * .25), 0, 127); out.push({ x: p[0], y: p[1], z: p[2], time: 900, smooth: 1 }); } return out.concat({ ...out[0], time: 900 }); };
  /** a path through the open voice's cube, or, where it has none, over what it has most of */
  function addPath() {
    const p = patch(), n = (p.paths || []).length, o = op(), was = lane; lane = 'path' + n; if (o.type === 'TABLE' && !drum()) { if (!act('cube.wander', { k })) lane = was; return hear(); }
    const mod = (p.mod || []).map(r => ({ ...r })), X = 'OP ' + 'ABCD'[k], to = isCube(o) ? [X + ' TABLE Y', X + ' TABLE Z', X + ' DAMP'] : neural(o) ? [X + ' TABLE X', X + ' TABLE Y'] : o.type === 'TABLE' ? ['X', 'Y', 'Z'].map(a => X + ' TABLE ' + a) : live().length > 1 && !drum() ? ['VEC X', 'VEC Y'] : ['CUTOFF'];
    to.forEach((dst, a) => { const r = { src: PATHS + 3 * n + a, dst, amt: 50, via: 0 }, i = mod.findIndex(q => !q.src); if (i < 0) mod.push(r); else mod[i] = r; }); if (mod.length > 12) { lane = was; return g.say(msg('neuron-this-sound-has-all-the-movement')); }
    g.edit([O.set(at().concat('paths'), (p.paths || []).concat(M.path({ places: walk({}).map(q => M.place(q)), loop: 0 }))), O.set(at().concat('mod'), mod)], 'ADD A PATH'); hear();
  }

  // ======================================================================= what moves what
  const SRCS = window.S88L10n.table(() => ({
  'MOD ENV': msg('neuron-srcs-sweep'),
  'GLOBAL LFO': msg('neuron-srcs-the-song-s-wave'),
  VELOCITY: msg('neuron-srcs-how-hard-you-play'),
  KEY: msg('neuron-srcs-how-high-you-play'),
  RANDOM: msg('neuron-srcs-chance-each-note'),
  'AMP ENV': msg('neuron-srcs-loudness'),
  LANE: msg('neuron-srcs-a-line-in-the-song'),
  SINGER: msg('neuron-srcs-the-singer'),
  'RELEASE VEL': msg('neuron-srcs-how-fast-you-let-go'),
  SLIDE: msg('neuron-srcs-slide-on-the-key'),
  BEND: msg('neuron-srcs-pitch-bend')
}));
  const srcSays = s => { const n = M.MOD_SRCS[s] || '', p = /^PATH (\d) (\w)/.exec(n), i = LFO.indexOf(s); return i >= 0 ? msg('neuron-wave', { index: i + 1 }) : p ? msg('neuron-path-across', { index: +p[1], axis: p[2] }) : SRCS[n] || g.nice(n); };
  const WORD = window.S88L10n.table(() => ({
  PITCH: msg('neuron-word-pitch'),
  CUTOFF: msg('neuron-word-bright'),
  RESONANCE: msg('neuron-word-edge'),
  DRIVE: msg('neuron-word-drive'),
  'VOICE VOLUME': msg('neuron-word-loudness'),
  'VOICE PAN': msg('neuron-word-place'),
  'VEC X': msg('neuron-word-blend-across'),
  'VEC Y': msg('neuron-word-blend-down'),
  'PULSE WIDTH': msg('neuron-word-pulse-width'),
  'FM AMOUNT': msg('neuron-word-fm-amount'),
  'TABLE X': msg('neuron-word-every-cube-x'),
  'TABLE Y': msg('neuron-word-every-cube-y'),
  'TABLE Z': msg('neuron-word-every-cube-z')
}));
  /** what a route moves, in words: a voice's setting by the name it has there */
  function destSays(id) {
    const m = /^OP ([A-D]) (.*)$/.exec(id), w = /^LFO (\d) RATE$/.exec(id); if (WORD[id]) return WORD[id]; if (w) return msg('neuron-wave-speed', { index: +w[1] }); if (!m) return g.nice(id); const i = 'ABCD'.indexOf(m[1]), o = op(i), n = neural(o), ofVoice = setting => msg('neuron-voice-setting', { index: i + 1, setting }), from = /^FROM (\w)/.exec(m[2]); if (from) return ofVoice(msg('neuron-from-voice', { index: 'ABCD'.indexOf(from[1]) + 1 }));
    const own = isCube(o) ? { 'TABLE Y': msg('neuron-to-cube-x'), 'TABLE Z': msg('neuron-to-cube-y'), DAMP: msg('neuron-to-cube-z') } : n ? { 'TABLE X': msg('neuron-to-morph'), 'TABLE Y': msg('neuron-to-body'), 'TABLE Z': msg('neuron-to-drive'), DAMP: msg('neuron-to-copies') } : { 'TABLE X': msg('neuron-to-cube-x'), 'TABLE Y': msg('neuron-to-cube-y'), 'TABLE Z': msg('neuron-to-cube-z') }; const other = n ? { SNAP: msg('neuron-to-strike'), CONSONANTS: msg('neuron-to-bright'), BREATH: msg('neuron-to-space') } : {}, any = { PAN: msg('neuron-to-place'), FINE: msg('neuron-to-fine-tune'), DETUNE: msg('neuron-to-copies-apart'), PW: msg('neuron-to-pulse-width') };
    return ofVoice(own[m[2]] || other[m[2]] || any[m[2]] || g.nice(m[2]).toLowerCase());
  }
  function matrix() {
    const p = patch(), wide = g.U.open.has('nvm'), rows = [], bin = (label, go) => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('neuron-take-away', { label }), title: msg('neuron-take-it-away'), onclick: go }, icon('close', 13)), slide = (id, label, value, put) => CT.control({ id, k: 'amt', label, about: label, value, min: -100, max: 100, def: 0, mid: true, shape: 'slider', hue: 'move', step: Math.abs(value) < 5 && value % 1 ? .1 : 1, format: v => Units.number(v, { upTo: 1, sign: true }), set: (v, d) => { put(+v.toFixed(1), d); hear(); }, done: g.paint });
    (p.mod || []).forEach((r, i) => { const id = M.destId(r.dst); if (!r.src || id === 'OFF') return; const label = srcSays(r.src) + ' \u2192 ' + destSays(id); rows.push(h('div', { class: 'nv-route', role: 'group', 'aria-label': msg('neuron-moves', { source: srcSays(r.src), target: destSays(id) }) }, slide('amt' + i, label, r.amt, (v, d) => act('mod.amt', { k: i, value: v }, d + 'amt' + i)), wide && h('select', { class: 'pl-pick', 'aria-label': msg('neuron-how-much-of-it-is-let'), title: msg('neuron-how-much-of-it-is-let'), onchange: e => act('mod.via', { k: i, value: e.target.selectedIndex }) }, M.MOD_SRCS.map((n, s) => h('option', { selected: (r.via | 0) === s }, s ? msg('neuron-by', { value: srcSays(s).toLowerCase() }) : msg('neuron-always')))), bin(label, () => { act('mod.remove', { k: i }); hear(); }))); });
    for (const [q, feed] of [...(p.n9Mat || []).map(q => [q, false]), ...(p.n9Input || []).map(q => [q, true])]) { if (!q[2]) continue; const cmd = feed ? 'sound.feed' : 'sound.join', a = { from: q[0], to: q[1], mode: q[2] }, who = feed ? g.nice((S().tracks[q[0]] || { name: msg('neuron-a-sound') }).name) : msg('neuron-voice-number', { index: q[0] + 1 }), label = msg('neuron-route', { who, mode: q[2], index: q[1] + 1 }); rows.push(h('div', { class: 'nv-route', role: 'group', 'aria-label': label }, slide('join' + feed + q[0] + q[1], label, q[3], (v, d) => act(cmd, { ...a, amt: v }, d + label)), bin(label, () => { act(cmd, { ...a, mode: 0, amt: 0 }); hear(); }))); }
    return { id: 'nvm', name: msg('neuron-what-moves-what'), actsW: 76, acts: [h('button', { type: 'button', class: 'pl-b', 'data-k': 'addroute', onclick: () => { wire = {}; open('wire'); } }, icon('plus', 13), msg('neuron-add'))], sections: [{ w: wide ? [5, 6, 8] : [3, 4, 5], body: () => h('div', { class: 'nv-routes' }, rows.length ? rows : h('p', null, msg('neuron-nothing-yet-add-what-moves-and'))) }], more: () => [] };
  }

  // ======================================================================= the sheets: a voice or a recipe chosen, and two things joined
  let back = null; const open = what => { back = document.activeElement && document.activeElement.dataset.k; sheet = what; over(); const f = el.querySelector('.nv-sheet button[aria-pressed=true], .nv-sheet button'); if (f) f.focus({ preventScroll: true }); }, close = () => { const e = el.querySelector('.nv-sheet'); if (!e) return false; e.remove(); sheet = null; g.paint(); const b = back && el.querySelector(`[data-k="${CSS.escape(back)}"]`) || bar.querySelector('button'); if (b) b.focus({ preventScroll: true }); return true; };
  let slot = -1, part = '', cat = null, chosen = null;
  /** choose what a voice is. i: which, or -1 for the whole sound; w: 'first' or 'second', one of a neural voice's two sounds */
  async function pick(i, w = '') { slot = i; part = w; chosen = null; if (i < 0) pickTab = 'recipes'; else if (w && !['recipes', 'engines'].includes(pickTab)) pickTab = 'engines'; open('pick'); try { await bridge(); cat = await lists(); } catch (e) { g.say(msg('neuron-the-voices-did-not-load', { error: e.message })); return; } if (!gone && sheet === 'pick') over(); }
  async function lists() {
    await Promise.all([L.presetsReady('ops'), Lib.ready()]); const by = (l, of) => { const m = new Map(); l.forEach(x => { const n = of(x) || msg('shelves-others'); m.set(n, (m.get(n) || []).concat(x)); }); return [...m]; }, all = Lib.items(), ops = L.loadPresets('ops') || [];
    // The two parts of a NEURON voice address the factory bank by number.
    const engines = c => c === 11 ? M.TABLE_ROM.map((s, cube) =>
      (meta.n9CoreVoices[c] || []).find(v => v.cube === cube) || { name: g.nice(s.name), cube, prog: 0, matter: 64, drive: 64 }) : meta.n9CoreVoices[c] || [];
    const models = [...meta.physPresets, ...meta.acousticDrums].map(v => ({
      name: v.name, about: v.sub, r: { ...v, ca: 0, cb: 0, pa: v.prog, pb: v.prog, morph: 0 }
    }));
    /** @type {Record<string, string>} */
    const FAM = { analog: 'wave-family-analog', organ: 'wave-family-organ', piano: 'wave-family-piano', vowels: 'wave-family-vowels', digital: 'wave-family-digital', fm: 'wave-family-fm', harmonics: 'wave-family-harmonics', noise: 'wave-family-noise', guitar: 'wave-family-guitar', bass: 'wave-family-bass', winds: 'wave-family-winds', brass: 'wave-family-brass', strings: 'wave-family-strings', bells: 'wave-family-bells', recordings: 'wave-family-recordings', lfo: 'wave-family-lfo', song: 'wave-family-song' };
    return { recipes: by(all.filter(i => i.kind === 'recipes').map(i => ({ name: i.name, group: i.group, about: i.about, r: meta.n9Recipes.find(q => q.name === i.ref) })).filter(i => i.r), i => i.group), engines: [[msg('neuron-physical-models'), models], ...ENGINE.map((n, c) => [n, engines(c).map(v => ({ name: v.name, about: v.sub, r: { ...v, ca: c, cb: c, pa: v.prog, pb: v.prog, morph: 0, uni: 50, strike: 40, bright: 58, space: 40 } }))]).filter(x => x[1].length)],
      waves: by(window.S88D.tableSets(S()).map(s => { const grp = Lib.waveGroup(s.name, s.cat).toLowerCase(); const fk = Object.hasOwn(FAM, grp) ? FAM[grp] : ''; return { name: g.nice(s.name), table: s.name, group: fk ? msg(fk) : Lib.waveGroup(s.name, s.cat) }; }), s => s.group), layers: by(all.filter(i => i.kind === 'ops').map(i => { const x = Lib.named(ops, i.name); return x && x.op ? { name: i.name, group: i.group, about: i.about, op: x.op } : null; }).filter(Boolean), i => i.group) };
  }
  const cook = r => window.S88Browse.recipeOp(r);
  let putNow = 0;
  async function put(x) {
    const T = t(), i = slot, had = i >= 0 && on(i) ? op(i) : null, cubed = had && had.type === 'TABLE', now = performance.now(); let o; putNow = now;
    try { if (part && had) { const n = neural(had), its = { core: x.r.ca, prog: x.r.pa, cube: x.r.cube, pcm: x.r.pcm }, A9 = { core: n.pcmA >= 0 ? 9 : n.coreA, prog: n.program, cube: n.cubeIdx, pcm: n.pcmA }, B9 = { core: n.pcmB >= 0 ? 9 : n.coreB, prog: n.morphTarget, cube: n.cubeIdx, pcm: n.pcmB }; o = { ...had, inst: part === 'first' ? await window.S88SplBridge.neural9Of(its, B9) : await window.S88SplBridge.neural9Of(A9, its), pos: part === 'second' && !(had.pos > 0) ? 64 : had.pos }; } else o = x.r ? await cook(x.r) : x.table ? M.op({ ...(cubed ? had : { type: 'TABLE', level: 100, pos: 64, posY: 64, posZ: 64, env: had && had.env || { a: 8, d: 900, s: 80, r: 350 } }), table: x.table }) : M.op(O.clone(x.op)); } catch (e) { return g.say(msg('neuron-that-did-not-load', { error: e.message })); }
    if (gone || t() !== T || putNow !== now) return; // (another was pressed while this one was made)
    if (i < 0) { k = 0; if (!act('sound.put', { sound: { patch: M.patch({ name: x.name.slice(0, 24), algo: 11, cut: 127, ops: [o] }) } })) return; } else { o.level = had ? had.level : Math.min(o.level, 80); k = i; if (!act('sound.voice', { k: i, op: o })) return; }
    if (!g.playing()) {
      if (M.flush) await M.flush();
      await window.S88Web?.settled?.();
      if (!gone && t() === T && putNow === now && !g.playing()) g.heard(T, drum() ? pad() : g.homeNote(tr()), 100, 800);
    }
  }
  const tile = (label, is, go, about) => h('button', { type: 'button', class: 'pl-b', 'aria-pressed': String(!!is), title: about || null, onclick: go }, h('span', null, label)), set = (name, l) => h('section', { class: 'nv-set', role: 'group', 'aria-label': name }, h('h4', null, name), h('div', null, l)), done = () => h('button', { type: 'button', class: 'pl-b', 'data-k': 'done', onclick: close }, msg('app-done'));
  const over = () => { const old = el.querySelector('.nv-sheet'); if (!sheet) { if (old) old.remove(); return; } const e = sheet === 'pick' ? pickSheet() : wireSheet(), seen = old ? [...old.querySelectorAll('.nv-all, .nv-two > section')].map(q => q.scrollTop) : []; if (old) old.replaceWith(e); else el.append(e); [...e.querySelectorAll('.nv-all, .nv-two > section')].forEach((q, i) => { q.scrollTop = seen[i] || 0; }); };
  function pickSheet() {
    const whole = slot < 0, title = whole ? msg('neuron-start-from-a-recipe') : part ? msg('neuron-voice-part', { index: (slot + 1), part }) : on(slot) ? msg('neuron-change-voice', { index: (slot + 1) }) : msg('neuron-add-voice', { index: (slot + 1) }), tabs = whole ? null : part ? [['engines', msg('neuron-engines')], ['recipes', msg('neuron-recipes')]] : [['recipes', msg('neuron-recipes')], ['waves', msg('neuron-wave-cubes')], ['engines', msg('neuron-engines')], ['layers', msg('neuron-layers')]];
    const go = (x, b) => { chosen = x; b.closest('.nv-all').querySelectorAll('[aria-pressed=true]').forEach(q => q.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); put(x); }, now = op(slot);
    return h('section', { class: 'nv-sheet', role: 'dialog', 'aria-label': title }, h('header', null, h('h2', null, title), tabs && P.choice(msg('neuron-what'), tabs, pickTab, v => { pickTab = v; over(); }), h('span', { class: 'sp' }), done()), h('div', { class: 'nv-all' }, cat ? cat[pickTab].map(([n, l]) => set(g.nice(n), l.map(x => tile(g.nice(x.name), chosen ? chosen === x : !whole && x.table && now && now.type === 'TABLE' && now.table === x.table, e => go(x, e.currentTarget), x.about)))) : h('p', { class: 'rwait', role: 'status' }, msg('neuron-getting-them-ready'))));
  }
  let everything = false;
  const OWN = { TABLE: ['TABLE X', 'TABLE Y', 'TABLE Z', 'DETUNE'], OSC: ['PW', 'DETUNE', 'SUB'], SAMPLE: ['SAMPLE START'], VOICE: ['VOWEL', 'BREATH'] };
  function wireSheet() {
    const paths = (patch().paths || []).length, voices = live(), cap = s => s.replace(/^./, c => c.toUpperCase()), src = (s, more) => tile(srcSays(s), wire.src === s, () => { wire = { ...wire, src: s, from: null }; join(); }, more), who = (from, label, feed) => tile(label, wire.from === from && !!wire.feed === !!feed, () => { wire = { from, feed }; join(); });
    const dst = (id, label) => tile(typeof label === 'string' ? label : cap(destSays(id).replace(/^Voice \d, /, '')), wire.dst === id, () => { wire = { src: wire.src, dst: id }; join(); }), keys = i => { const o = op(i); return ['LEVEL', 'PITCH', 'FINE', 'PAN', ...(isCube(o) ? ['TABLE Y', 'TABLE Z', 'DAMP', 'SNAP', 'CONSONANTS', 'BREATH'] : neural(o) ? ['TABLE X', 'TABLE Y', 'TABLE Z', 'DAMP', 'SNAP', 'CONSONANTS', 'BREATH'] : OWN[o.type] || ['TABLE X', 'TABLE Y', 'TABLE Z', 'DAMP', 'SNAP'])].map(q => 'OP ' + 'ABCD'[i] + ' ' + q).filter(q => M.destOf(q)); };
    const joining = wire.from != null, right = joining ? voices.filter(i => wire.feed || i !== wire.from).map(i => set(msg('neuron-voice-setting', { index: i + 1, setting: says(op(i)) }), WAYS.slice(1).map((w, m) => tile(w, false, () => { if (act(wire.feed ? 'sound.feed' : 'sound.join', { from: wire.from, to: i, mode: m + 1, amt: 40 })) finish(); }, WAYTIP[m + 1]))))
      : [set(msg('neuron-all-of-it'), ['PITCH', 'CUTOFF', 'RESONANCE', 'DRIVE', 'VOICE VOLUME', 'VOICE PAN', ...(voices.length > 1 && !drum() ? ['VEC X', 'VEC Y'] : [])].map(q => dst(q))), ...voices.map(i => set(msg('neuron-voice-setting', { index: i + 1, setting: says(op(i)) }), keys(i).map(q => dst(q)))), set(msg('neuron-the-waves'), [1, 2, 3, 4].map(i => dst('LFO ' + i + ' RATE', msg('neuron-wave-speed', { index: i })))), ...(everything ? M.MOD_GROUPS.map(q => set(/^OP /.test(q.name) ? msg('neuron-voice-everything', { index: 'ABCD'.indexOf(q.name[3]) + 1 }) : g.nice(q.name), q.dsts.filter(id => A.destShown(id, t())).map(id => dst(id, g.nice(M.destShort(id)))))) : [h('button', { type: 'button', class: 'pl-b', style: { 'align-self': 'flex-start' }, onclick: () => { everything = true; over(); } }, msg('app-more'), icon('down', 13))])];
    return h('section', { class: 'nv-sheet', role: 'dialog', 'aria-label': msg('neuron-what-moves-what') }, h('header', null, h('h2', null, msg('neuron-what-moves-what')), h('span', { role: 'status' }, joining ? msg('neuron-now-which-voice-and-how') : wire.src ? msg('neuron-choosing-target', { source: srcSays(wire.src) }) : wire.dst ? msg('neuron-is-moved-by', { target: destSays(wire.dst) }) : msg('neuron-choose-one-from-each-side')), h('span', { class: 'sp' }), done()), h('div', { class: 'nv-two' },
      h('section', { 'aria-label': msg('neuron-this') }, h('h3', null, msg('neuron-this')), set(msg('neuron-by-itself'), [...LFO.map((s, i) => { const w = routes(q => q === LFO[i]); return src(s, w.length ? msg('neuron-moves-these', { targets: window.S88L10n.list(w) }) : msg('neuron-free')); }), src(1), src(9), src(8), ...Array.from({ length: paths * 3 }, (_, n) => src(PATHS + n))]), set(msg('neuron-by-playing'), [5, 6, 7, 15, 14, 28, 29].map(s => src(s))), !drum() && voices.length > 1 && set(msg('neuron-another-voice'), voices.map(i => who(i, msg('neuron-voice-number', { index: i + 1 })))), S().tracks.length > 1 && set(msg('neuron-another-sound'), S().tracks.map((q, i) => i !== t() && who(i, g.nice(q.name), true)).filter(Boolean))),
      h('section', { 'aria-label': joining ? msg('neuron-does-this-to') : msg('neuron-moves-that') }, h('h3', null, joining ? msg('neuron-does-this-to') : msg('neuron-moves-that')), right)));
  }
  const finish = () => { if (wire.src != null) { const i = LFO.indexOf(wire.src); lane = i >= 0 ? 'lfo' + i : wire.src === 1 ? 'menv' : lane; } wire = {}; close(); hear(); };
  function join() { if (wire.src && wire.dst) { if (act('mod.wire', { src: wire.src, dst: wire.dst, amt: wire.dst === 'PITCH' ? 2 : 35 })) return finish(); g.say(msg('neuron-this-sound-has-all-the-movement')); } const f = document.activeElement, say = f && f.textContent, side = f && f.closest('section[aria-label=This]'); over(); const b = [...el.querySelectorAll('.nv-sheet .nv-set button')].find(q => q.textContent === say && !!q.closest('section[aria-label=This]') === !!side); if (b) b.focus({ preventScroll: true }); }

  // ======================================================================= the room, drawn
  /** modules in rows, each row so high that a cube is well seen, and as many rows as they need: the room goes down, never to the side */
  const rows = (e, l) => { e.style.height = '612px'; g.D.lay(e, l, { wraps: true }); e.style.height = ''; };
  function paint() {
    if (gone) return; A.U.track = t(); const q = tr(), host = window.S88Hosts && window.S88Hosts.at(S(), t()), who = t() + (drum() ? '.' + pad() : ''); if (who !== shown) { shown = who; lane = 'env'; k = 0; if (sheet) { sheet = null; over(); } }
    const b = (words, key, go) => h('button', { type: 'button', class: 'pl-b', 'data-k': key, onclick: go }, words), odd = q.mode === 4 ? msg('neuron-this-row-plays-recordings-which-have') : host && host.kind !== 'drums' ? msg('neuron-has-its-own-face', { name: g.nice(host.name) }) : '';
    bar.replaceChildren(...[h('h2', null, q.mode === 4 || odd ? g.nice(q.name) : name()), drum() && h('select', { class: 'pl-pick', 'aria-label': msg('neuron-pad'), 'data-k': 'padpick', onchange: e => { g.U.pad = e.target.selectedIndex; g.paint(); hear(); } }, g.padsOf(q).map((n, i) => h('option', { selected: i === pad() }, n))), q.mode !== 4 && b(msg('neuron-start-from-a-recipe'), 'recipe', () => pick(-1)), h('span', { class: 'sp' }), !odd && b(msg('neuron-hear-it'), 'hearit', () => g.heard(t(), drum() ? pad() : g.homeNote(q), 100, 900)), !odd && b(msg('neuron-keep-as-my-own'), 'keep', e => g.ask(e.currentTarget, msg('neuron-keep-it-as'), name().slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })))].filter(Boolean));
    window.S88Rooms.pairs(bar); const strips = [top, low], down = el.scrollTop, back = () => { el.scrollTop = down; }, sy = ['.nv-lanes', '.nv-routes'].map(s => (low.querySelector(s) || {}).scrollTop || 0); strips.forEach(e => { e.className = 'nv-strip' + (e === low ? ' low' : ''); e.removeAttribute('style'); e.replaceChildren(); }); low.hidden = !!odd;
    if (odd) { top.append(h('div', { class: 'rnone' }, h('p', null, odd), host && b(msg('neuron-open-it'), 'face', () => g.enter('room:face')), q.mode === 4 && b(msg('rooms-recording'), 'recording', () => g.enter('room:recording')))); return; }
    if (!on(k)) k = live()[0] ?? 0; const none = !live().length; low.hidden = none; if (none) return rows(top, [{ id: 'nvb', name: msg('neuron-voices'), sections: [{ w: [4, 5, 7], body: blend }] }]);
    const many = live().length > 1 && !drum(), lamp = (words, key, is, title, go) => h('button', { type: 'button', class: 'pl-b lamp', 'data-k': key, style: { '--l': '#ffd023' }, 'aria-pressed': String(!!is), title, onclick: go }, words);
    rows(top, [{ id: 'nvb', name: msg('neuron-blend'), actsW: 130, acts: many ? [lamp(msg('neuron-goes-round'), 'round', moving().length, msg('neuron-two-waves-carry-the-point-round'), () => { const free = [0, 1, 2, 3].find(i => !routes(s => s === LFO[i]).length); if (act('sound.round') && moving().length) lane = 'lfo' + free; g.paint(); hear(); }), lamp(msg('neuron-on'), 'blended', q.vecOn, msg('neuron-blend-off'), () => { act('sound.blended'); hear(); })] : [], sections: [{ w: [4, 4, 99], body: blend }] }, filter(), ...voice()]);
    const add = (words, go, o) => { const e = button(words, go, o); e.prepend(icon('plus', 13)); return e; };
    rows(low, [{ id: 'nvt', name: msg('neuron-movement'), actsW: 150, acts: [add(msg('neuron-add-wave'), () => { const i = [0, 1, 2, 3].find(n => !routes(s => s === LFO[n]).length); if (i == null) return g.say(msg('neuron-all-four-waves-are-in-use')); wire = { src: LFO[i] }; open('wire'); }, { title: msg('neuron-a-wave-and-what-it-moves') }), add(msg('neuron-add-path'), addPath, { disabled: (patch().paths || []).length >= M.NUM_PATHS, title: msg('neuron-a-walk-through-the-cube-or') })], sections: [{ w: [5, 7, 99], body: movement }] }, settings(), matrix()]);
    back(); ['.nv-lanes', '.nv-routes'].forEach((s, i) => { const e = low.querySelector(s); if (e) e.scrollTop = sy[i]; }); if (seen !== lane) { const e = low.querySelector('.nv-lane.on'); if (e) { const b = e.parentElement; b.scrollTop = Math.max(0, e.offsetTop - b.offsetTop - b.clientHeight + e.offsetHeight); } seen = lane; }
  }
  let size = ''; const ro = new ResizeObserver(() => { const n = el.clientWidth + 'x' + el.clientHeight; if (size && n !== size && !P.dragging && !gone) g.keep(paint); size = n; }); ro.observe(el);
  bridge().then(() => { if (!gone && !P.dragging) g.paint(); }).catch(() => { /* its names stay plain */ });
  return { paint, close: () => { gone = true; ro.disconnect(); lift(); }, keys: e => e.key === 'Escape' && !!sheet && close() };
};
})();
