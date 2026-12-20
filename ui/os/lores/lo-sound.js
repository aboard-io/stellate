// STELLATE 88: LO-RES SOUND (spec 13.6, 13.7; HI-RES's SOUND, a finger's way). SOUND: the sound's name, presets, INIT,
// SAVE (a user preset), the track's kind; on a drum track its eight pads and a drum sound for the pad. OPERATOR: one operator at a time
// (A B C D): a TABLE operator's cube first (LO.cube, docs/HIG.md 13), then its kind, its main control, its level,
// everything else as bars, its envelope drawn and its four times.
// ALGORITHM: the twelve, a tile each. VOICE: glide, the filter, the DAC, age. Everything is the selected track's sound
// (on a drum track, the selected pad's).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
const OPN = ['A', 'B', 'C', 'D'];
const SL = () => V.soundLo;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const wide = (/** @type {LoRow} */ rw) => rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw;

// the choices of the fields that take a name from a list
const opList = (/** @type {Partial<Operator> | null | undefined} */ op, /** @type {string} */ key) => {
  const t = /** @type {string} */ ((op || {}).type);
  if (key === 'wave') return M.KINDS[t] ? M.KINDS[t].models : t === 'PD' ? D.PD_SHAPES : t === 'PLUCK' ? D.PLUCK_EXC : t === 'DRUM' ? D.DRUMS : D.WAVES;
  if (key === 'ratio') return D.RATIOS.map(v => 'x ' + v);
  if (key === 'rrMode') return M.RRMODES || ['ONE SAMPLE'];
  if (key === 'voiceType') return D.VOICE_TYPES;
  if (key === 'harmony') return D.HARMONY;
  return null;
};
LO.opts['op.value'] = a => (opList(V.patch().ops[a.k], a.key) || []).slice();
LO.opts['op.slice'] = a => V.sliceOpts(V.patch().ops[a.k]);
LO.opts['op.morphMode'] = () => V.morph.MODES.slice();
LO.opts['op.morphAxis'] = a => V.morph.AXES.map((n, i) => n + ' ' + V.morph.axisName(V.patch().ops[a.k] || {}, i));
LO.EXCLUDE = Object.assign(LO.EXCLUDE || {}, { 'op.morph': 'MORPH (op.morphMode) is the toggle here: AUTO is automorph on, OFF off', 'op.face': 'HI-RES\'s TABLE card shows TONE or MORPH; LO-RES lists both, one under the other' });
const PLIST = /** @type {Record<string, () => any[]>} */ ({ glideMode: () => D.GLIDE_MODES, filter: () => D.filterOpts(), panMode: () => M.PANMODES || ['CENTRE'], rate: () => D.DAC_RATES, law: () => D.DAC_LAWS });
LO.opts['machine.dac'] = () => D.DAC_MODES.slice();
LO.gets['machine.dac'] = () => Math.max(0, D.DAC_MODES.indexOf((M.song.machine || {}).dac || 'CLEAN'));
LO.opts['track.dac'] = () => ['SONG: ' + ((M.song.machine || {}).dac || 'CLEAN')].concat(D.DAC_MODES);
LO.gets['track.dac'] = () => Math.max(0, ['SONG'].concat(D.DAC_MODES).indexOf((M.song.tracks[U.track] || {}).dac || 'SONG'));
LO.opts['song.tuning'] = () => V.tuningOpts(M.song.tuning).map(o => o.label);
LO.gets['song.tuning'] = () => V.tuningAt(M.song.tuning);
LO.opts['track.tuning'] = () => V.tuningOpts((M.song.tracks[U.track] || {}).tuning, /** @type {TuningOpt} */ ({ label: 'SONG: ' + ((M.song.tuning || {}).name || 'EQUAL') })).map(o => o.label);
LO.gets['track.tuning'] = () => { const t = (M.song.tracks[U.track] || {}).tuning; return t ? V.tuningAt(t) : 0; };
LO.opts['patch.value'] = a => (PLIST[a.key] ? PLIST[a.key]() : []).slice();
LO.opts['op.table'] = () => D.tableSets(M.song).map(s => s.name);
LO.gets['op.table'] = a => Math.max(0, D.tableSets(M.song).findIndex(s => s.name === (V.patch().ops[a.k] || {}).table));

// a field of the operator, a bar (or a choice when it names one)
const fmtOf = (/** @type {Record<string, SoundField>} */ T, /** @type {string} */ key) => (T[key] || [])[4] || undefined;
/** @param {number} k @param {string} key @param {string | null} [label] */
const opRow = (k, key, label) => { const op = V.patch().ops[k], F = SL().OPF[key] || [key.toUpperCase()];
  if (opList(op, key)) return { pick: 'op.value', args: { k, key }, label: label || F[0] };
  return { bar: 'op.value', args: { k, key }, label: label || F[0], col: 'op' + (op.type || 'OFF'), o: fmtOf(SL().OPF, key) ? { fmt: fmtOf(SL().OPF, key) } : {} }; };
const toggle = (/** @type {number} */ k, /** @type {string} */ key, /** @type {string} */ label) => { const op = V.patch().ops[k]; return B('op.value', { k, key, value: op[key] ? 0 : 1 }, label, null, { on: !!op[key], col: 'select' }); };
/** @param {string} key @param {string} [label] */
const pRow = (key, label) => PLIST[key] ? { pick: 'patch.value', args: { key }, label: label || SL().PF[key][0] } : { bar: 'patch.value', args: { key }, label: label || SL().PF[key][0], col: 'amber', o: fmtOf(SL().PF, key) ? { fmt: fmtOf(SL().PF, key) } : {} };
/** @type {S88LoApi['soundEnvRows']} */
const envRows = (where, k, e) => {
  const seg = where === 'op' || where === 'menv', A = window.S88App, ps = A.msegPts(/** @type {Env} */ (e)), a = { where, k };
  if (seg && ps.length) return msegRows(a, /** @type {Env} */ (e), ps);
  return /** @type {LoRow[]} */ ([
    { h: 34, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => K.envelopeGraph(x,y,w,h,e) },
    { row: ['a', 'd'].map(key => ({ bar: 'env.value', args: { where, k, key }, label: { a: 'ATTACK', d: 'DECAY' }[key], col: 't3', o: { fmt: SL().ENVF[key][4] } })) },
    { row: ['s', 'r'].map(key => ({ bar: 'env.value', args: { where, k, key }, label: { s: 'SUSTAIN', r: 'RELEASE' }[key], col: 't3', o: { fmt: SL().ENVF[key][4] } })) },
  ]).concat(seg ? [{ row: [B('env.mseg', a, 'MSEG', null, { col: 'select' })] }] : []);
};
// an MSEG (section 64): its points drawn, a button a point (the one picked lit), the picked point's time, level and curve,
// then the loop, the sustain and loop points, invert, add and remove
/** @param {{ where: string, k: number }} a @param {Env} e @param {number[][]} ps @returns {LoRow[]} */
const msegRows = (a, e, ps) => {
  const A = window.S88App, n = ps.length, pk = A.msegPick(a, n), tot = ps.reduce((s, p) => s + Math.max(0, p[0]), 0) + Math.max(100, e.r || 0);
  const P = (/** @type {string} */ key, /** @type {string} */ label, /** @type {number} */ min, /** @type {number} */ max) => ({ bar: 'env.point', args: Object.assign({ i: pk, key }, a), label, col: 't3', o: { min, max, fmt: key === 't' ? SL().ENVF.a[4] : undefined } });
  return [
    { h: 34, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { G.well(x, y, w, h, 'well'); const top = y + 3, bot = y + h - 3, sy = (/** @type {number} */ l) => Math.round(bot - (bot - top) * (e.inv ? 100 - l : l) / 100);
      let t = 0; const pts = [[x + 2, sy(0)]]; ps.forEach(p => { t += Math.max(0, p[0]); pts.push([Math.round(x + 2 + t / tot * (w - 5)), sy(p[1])]); }); pts.push([x + w - 3, sy(0)]);
      G.poly(pts, 'wellHi', 1); pts.slice(1, -1).forEach((p, i) => { const s = i === pk ? 5 : 3; G.fill(p[0] - (s >> 1), p[1] - (s >> 1), s, s, i === pk ? 'ink' : 'wellHi'); }); } },
    { row: ps.map((p, i) => B('env.pick', Object.assign({ i }, a), String(i + 1), null, { col: 'select' })) },
    P('t', 'TIME', 0, 30000), P('l', 'LEVEL', 0, 100), P('c', 'CURVE', -100, 100),
    { pick: 'env.loop', args: a, label: 'LOOP' },
    { row: [B('env.sus', a, 'SUS', null, { col: 'select' }), B('env.ls', a, 'START', null, { col: 'select' }), B('env.le', a, 'END', null, { col: 'select' }), B('env.invert', a, 'INVERT', null, { col: 'select' })] },
    { row: [B('env.add', a, 'ADD', 'plus'), B('env.remove', a, 'REMOVE', 'trash'), B('env.mseg', a, 'MSEG', null, { col: 'select' })] },
  ];
};
LO.opts['env.loop'] = () => window.S88App.MSEG_LOOPS.slice();
LO.gets['env.loop'] = a => { const e = a.where === 'menv' ? V.patch().menv : (V.patch().ops[a.k] || {}).env; return Math.max(0, window.S88App.MSEG_LOOPS.indexOf((e && e.loop) || 'NONE')); };
LO.opts['track.para'] = () => window.S88App.PARA_MODES.slice();
LO.gets['track.para'] = () => Math.max(0, window.S88App.PARA_MODES.indexOf((V.tr() || {}).para || 'OFF'));
LO.opts['track.paraTrig'] = () => window.S88App.PARA_TRIGS.slice();
LO.gets['track.paraTrig'] = () => Math.max(0, window.S88App.PARA_TRIGS.indexOf((V.tr() || {}).paraTrig || 'ANY'));
LO.soundEnvRows = envRows; // (MOD's envelope is the same rows)

// ======================================================================= SOUND
/** @param {Rect} r @param {LoPage} p */
function main(r, p) {
  const b = LO.header(r, p), drum = V.drum(), pt = V.patch(), tr = V.tr();
  const rows = /** @type {any[]} */ ([
    { field: 'sound.name', max: 14 },
    { row: [B('lo.sheet', { kind: 'soundPresets' }, drum ? 'KITS' : 'PRESETS', 'star'), B('sound.init', {}, 'INIT', 'init'), B('sound.keep', {}, 'SAVE', 'save')] },
    { row: [B('lo.sheet', { kind: 'sounds' }, 'TRACK SOUNDS ' + ((tr.sounds || []).length + 1), 'pSound')] },
    { head: tr.name + ' · TRACK KIND' },
    { row: [0, 1, 2, 3].map(v => ({ btn: { cmd: 'track.mode', args: { v }, col: 'amber', ink: 'ink' } })) }, // (no label of its own: the command's POLY, MONO, DRUMS, AUDIO)
  ]);
  if (drum) {
    rows.push({ head: 'PADS' });
    for (let h = 0; h < 2; ++h) rows.push({ row: [0, 1, 2, 3].map(j => { const i = h * 4 + j; return B('sound.pad', { pad: i }, (i + 1) + ' ' + ((/** @type {any[]} */ (tr.kit)[i] || {}).name || ''), null, { on: U.pad === i, col: G.TRACK[U.track % 8], ink: 'ink' }); }) });
    rows.push({ row: [B('lo.sheet', { kind: 'padSounds' }, 'A DRUM SOUND FOR PAD ' + (U.pad + 1), 'oDRUM')] });
  }
  rows.push({ text: 'SOUND ' + (pt.name || '') + (drum ? ', PAD ' + (U.pad + 1) : '') + '. ' + (pt.ops || []).filter(o => o && o.type !== 'OFF').length + ' OPERATORS', col: 'g5' });
  LO.form('lo.snd', b, rows.map(wide));
}
const presetSheet = (/** @type {PresetContext} */ cx) => () => { const pk = V.presetPicker(cx), /** @type {LoItem[]} */ items = []; let cat = /** @type {string | null} */ (null);
  if (pk.for === 'patch') items.push({ label: 'INIT', icon: 'init', cmd: 'sound.init' });
  pk.items.forEach(it => { if (it.cat !== cat) { items.push({ head: it.cat || 'PRESETS' }); cat = it.cat; } items.push({ label: pk.for === 'pad' ? ((it.rec.patch && it.rec.patch.name) || it.name) : it.name, hint: it.src === 'USER' ? 'USER' : '', cmd: 'preset.load', args: Object.assign({ name: it.name }, cx) }); });
  if (pk.for === 'patch') gmSheet(items);
  return { title: pk.title || 'PRESETS', items }; };
// THE GM CARD (section 58): its programs by family and its kit, after the presets; put in from here when out
const gmSheet = (/** @type {LoItem[]} */ items) => {
  const A = window.S88App;
  if (!A.gmCard()) { items.push({ head: 'THE GM CARD' }, { label: 'PUT THE GM CARD IN', cmd: 'machine.gm' }); return; }
  if (!C.when('sound.gm', {})) return; // (a track that cannot play one, an AUDIO track's: none listed)
  for (const f of A.gmFamilies()) { items.push({ head: 'GM ' + f.name }); for (const p of f.programs) items.push({ label: A.gmLabel(p), cmd: 'sound.gm', args: { value: p } }); }
  items.push({ head: 'GM DRUMS' }, { label: A.gmLabel(128), cmd: 'sound.gm', args: { value: 128 } });
};
LO.SHEETS.soundPresets = () => presetSheet(V.drum() ? { for: 'kit' } : { for: 'patch' })();
LO.SHEETS.padSounds = () => presetSheet({ for: 'pad', pad: U.pad })();

// a TABLE operator's cube: HI-RES SOUND's own (V.opCubeDesc), SLICES only: the view is CUBE's to turn (docs/HIG.md 13:
// one view strip a page, the cube's page)
/** @param {Partial<Operator>} op @param {number} k @returns {CubeDesc} */
const cubeOf = (op, k) => Object.assign(V.opCubeDesc(/** @type {Operator} */ (op), k), { views: /** @type {CubeViewName[]} */ (['slices']) });

// (57.9) OPERATOR SOUNDS for the operator shown: the kind's own and the ones kept (KEEP), each loaded into it alone
LO.SHEETS.opSounds = () => { const k = U.op | 0, pk = window.S88App.presetPicker({ for: 'op', op: k }); let cat = '';
  /** @type {LoItem[]} */ const items = [];
  for (const it of pk.items) { if (it.cat !== cat) { cat = it.cat; items.push({ head: cat }); } items.push({ label: it.name, cmd: 'preset.load', args: { for: 'op', name: it.name, op: k } }); }
  return { title: 'OPERATOR SOUNDS', items }; };
// ======================================================================= OPERATOR: one at a time
/** @param {Rect} r @param {LoPage} p */
function operator(r, p) {
  const b = LO.header(r, p), pt = V.patch(), k = clamp(U.op | 0, 0, 3), op = pt.ops[k] || {}, t = op.type || 'OFF', A = D.ALGOS[pt.algo] || D.ALGOS[0], heard = A.out.includes(k);
  const rows = /** @type {any[]} */ ([
    { row: [0, 1, 2, 3].map(j => B('op.select', { k: j }, OPN[j] + ' ' + ((pt.ops[j] || {}).type || 'OFF'), null, { on: k === j, col: 'op' + ((pt.ops[j] || {}).type || 'OFF'), ink: 'ink' })) },
    { row: [B('lo.sheet', { kind: 'opKind', k }, 'KIND ' + t, 'T_' + t, { w: '2fr' }), B('op.init', { k }, '', 'init', { w: 30 }), B('op.copy', { k }, '', 'dup', { w: 30 })] },
  ]);
  const layers = M.opLayers ? M.opLayers(pt, V.tr().mode) : [], lifted = layers.find(l => l.op === k), cx = window.S88C.ctx();
  // its two tabs (docs/STELLATE88.md 30): SOUND, and MANGLE (its own chain), as HI-RES's card has them. A view, so on
  // the first screen: one button at the end of the operators' row, its picture (lit: a chain, or its chain shown; a
  // tap: SOUND again), where a row of its own would push the cube's paths off the screen
  const mg = op.mangles || [], tab = V.opTabOf ? V.opTabOf(cx, k) : 'SOUND';
  if (V.opChainOk && V.opChainOk(cx, k)) rows[0].row.push(B('op.tab', { k, tab: tab === 'MANGLE' ? 'SOUND' : 'MANGLE' }, '', 'T_MANGLE',
    { on: tab === 'MANGLE' || !!mg.length, col: 'op' + t, ink: 'ink', w: 30, tip: tab === 'MANGLE' ? 'Its mangles. Tap for its sound' : mg.length ? 'Its ' + mg.length + ' mangles of the notes' : 'Its own mangles of the notes' }));
  // (docs/HIG.md 13) a TABLE operator is a place in its set: its cube is its face, first, its paths under it
  const cube = t === 'TABLE' && !op.live && tab !== 'MANGLE' ? cubeOf(op, k) : null;
  if (cube) { const kind = rows.pop(); LO.cube('lo.op.k', cube, { h: b.h - 2 * LO.ROW - 3 * LO.GAP, mark: LO.markPath(k), after: [LO.pathRow(k, 'lo.op.k', cube.col || 'opTABLE')] }).forEach(x => rows.push(x)); rows.push(kind); }
  rows.push({ text: t === 'OFF' ? 'OFF' : lifted ? 'A LAYER: IT PLAYS ITS OWN MANGLES OF THE NOTES' : heard ? 'YOU HEAR IT' : 'MODULATOR', col: 'g5' });
  if (tab === 'MANGLE') { // its chain: the rows NOTES's MANGLES view shows a pattern's, on this operator's
    if (mg.length < (M.MAX_OP_MANGLES || 2)) rows.push(B('lo.sheet', { kind: 'mangleAdd', op: k }, 'ADD A MANGLE', 'plus'));
    LO.mangleRows(mg, { op: k }, 'lo.op.mp.').forEach(x => rows.push(x));
  } else if (t !== 'OFF') {
    // the main control
    if (t === 'TABLE') rows.push({ row: /** @type {any[]} */ ([{ pick: 'op.table', args: { k }, label: 'SET', w: '2fr' }]).concat(C.when('op.live', { k }) ? [B('op.live', { k }, 'LIVE', 'play', { tip: 'Play its voice design per voice' })] : [], [B('op.toTable', { k }, 'CUBE', 'opentable', { tip: 'Open CUBE: the set every way, its frames and the automorph' })]) });
    else if (t === 'SAMPLE') rows.push(B('lo.sheet', { kind: 'opSample', k }, 'SAMPLE ' + D.sampleLabel(op), 'oSAMPLE'));
    else if (t === 'VOICE') rows.push({ row: (LO.VOICE_VIEWS || []).map(vw => B('lo.view', { page: 'sound', v: vw.key }, vw.name, 'pVoice')) });
    else if (t === 'FM') rows.push(op.fixed ? opRow(k, 'hz', 'HZ') : opRow(k, 'ratio', 'RATIO'));
    else if (t === 'OSC') rows.push(B('lo.sheet', { kind: 'opWave', k }, 'WAVE ' + D.waveName(op.wave | 0), 'T_OSC'));
    else rows.push(opRow(k, 'wave', M.KINDS[t] ? 'MODEL' : t === 'PLUCK' ? 'PLUCK' : t === 'DRUM' ? 'DRUM' : t === 'PD' ? 'SHAPE' : 'WAVE'));
    rows.push(opRow(k, 'level'));
    // everything else, by kind
    // RATIO, or HZ when FIXED (FM's is the main control); FIXED PITCH switches between them, both ways (section 31)
    const ratio = () => t === 'FM' ? [] : op.fixed ? [opRow(k, 'hz')] : [opRow(k, 'ratio', 'RATIO')];
    const wv = op.wave | 0, noise = t === 'OSC' && M.isNoiseWave(wv), clocked = [6, 7, 36, 37, 38].includes(wv);
    const oscMore = noise ? ['pos'].concat(wv === M.W.VELVET || wv === M.W.CRACKLE ? ['dens'] : []) : ([3, 5, 11, 12].includes(wv) ? ['pw'] : M.WAVE_SHAPES[wv] ? ['pos'] : []).concat(['fb', 'sub']);
    const more = { OSC: oscMore, FM: ['fb', 'pos', 'bend'], TABLE: [], PD: ['pos'], PLUCK: ['pos', 'damp'], SAMPLE: ['rrMode', 'start'], VOICE: [], DRUM: ['pos', 'snap'] }[t] || [];
    if (t === 'OSC' && wv === M.W.ADDITIVE) rows.push({ h: 44, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.partialsBox(op, k, x, y, w, h, 'opOSC') });
    const live = t === 'TABLE' && op.live ? window.S88App.liveDesignOf(k) : null;
    const controls = live?.graph?.controls;
    if (controls) {
      for (const { k: n, heading } of V.faceRows(controls, [0, ...V.voiceKnobs(k)])) {
        if (heading) rows.push({ head: heading });
        if (!controls[n]) rows.push(opRow(k, 'pos', live?.knobs?.[0] || 'SHAPE'));
        else rows.push(n ? LO.faceRow(controls[n], 'op.rackKnob', { k, n }, 100, 50, 'opTABLE')
          : LO.faceRow(controls[n], 'op.value', { k, key: 'pos' }, 127, 0, 'opTABLE'));
      }
    }
    more.forEach(key => rows.push(opRow(k, key, t === 'PD' && key === 'pos' ? 'DCW' : (t === 'DRUM' || t === 'PLUCK') && key === 'pos' ? (t === 'DRUM' ? 'TONE' : 'BRIGHT') : t === 'FM' && key === 'pos' ? 'SHAPE' : t === 'OSC' && key === 'pos' ? (noise ? 'TONE' : 'SHAPE') : null)));
    // (spec 57) a kind's fields, from the engine's table (M.KINDS)
    const rsy = window.S88App.isResynth(/** @type {any} */ (op)); // (57.8: ADD on RESYNTH, what it kept and ANALYSE)
    if (rsy) rows.push(B('op.resynth', { k }, /** @type {any} */ (op).rs ? 'ANALYSE AGAIN' : 'ANALYSE: KEEP ITS PARTIALS', 'T_ADD'));
    if (M.KINDS[t]) { // (57.9) the radar as a picture of the shape (the fields' own bars below take the finger) and KEEP, which keeps it as an operator sound
      const sp = V.kindSpokes(/** @type {Operator} */ (op), k);
      rows.push({ row: [B('lo.sheet', { kind: 'opSounds' }, 'SOUNDS', 'star', { w: '2fr' }), B('op.keep', { k }, 'KEEP', 'save')] });
      if (sp.length >= 3) rows.push({ h: 88, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { if (K.radarFits(sp, w, h)) K.radar('lo.radar' + k, x, y, w, h, sp, { col: /** @type {Colour} */ ('op' + t), still: true }); } });
    }
    M.kindFields(op).forEach(q => rows.push(q[0] === 'fm' ? B('lo.view', { page: 'sound', v: 'fm' }, 'EDIT ' + (window.S88Fm.name(t, V.fmVoice(/** @type {Operator} */ (op))) || q[1]), 'T_' + t) : q[0] === 'partials' ? { h: 44, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => (rsy ? V.rsBox : V.partialsBox)(/** @type {any} */ (op), k, x, y, w, h, 'op' + t) } : q[0] === 'sample' ? B('lo.sheet', { kind: 'opSample', k }, q[1] + ' ' + D.sampleLabel(op), 'oSAMPLE') : q[0] === 'table' ? { pick: 'op.table', args: { k }, label: 'SET' } : opRow(k, q[0], q[1])));
    const pitched = /** @type {any[]} */ (['FM', 'TABLE', 'PD', 'PLUCK']).includes(t) || !!M.KINDS[t] || (t === 'OSC' && (!noise || clocked));
    if (pitched) { ratio().forEach(x => rows.push(x)); rows.push(opRow(k, 'fine')); }
    if (t === 'SAMPLE') { // (section 31) COARSE beside FINE; ROOT; a chop's slice
      rows.push(opRow(k, 'coarse'));
      rows.push({ bar: 'op.value', args: { k, key: 'root' }, label: 'ROOT', col: 'opSAMPLE', o: { get: () => V.sampleRoot(op), fmt: M.noteName, def: -1, min: -1, max: 127 } });
      if ((op.slices || []).length) rows.push({ pick: 'op.slice', args: { k }, label: 'SLICE' });
    }
    if (t === 'DRUM' || t === 'SAMPLE') rows.push(opRow(k, 'fine', t === 'DRUM' ? 'TUNE' : 'FINE'));
    if (pitched || t === 'SAMPLE') rows.push(opRow(k, 'pmod', 'PITCH MOD'));
    const tg = /** @type {any[]} */ ([]);
    if (pitched) tg.push(toggle(k, 'fixed', 'FIXED PITCH'));
    if (t === 'SAMPLE') tg.push(toggle(k, 'rev', 'REVERSE'), toggle(k, 'keytrack', 'KEYS'));
    if (tg.length) rows.push({ row: tg });
    if (window.S88App.opUnison(op)) { // (spec 57.1, 57.2: CHORUS tunes the unison by a ratio; a kind's model that takes a unison has one)
      rows.push(opRow(k, 'unison', 'UNISON')); rows.push(opRow(k, 'detune', 'SPREAD'));
      rows.push({ bar: 'op.chorus', args: { k }, label: 'CHORUS', col: 'op' + t, o: {} });
    }
    rows.push(opRow(k, 'pan')); rows.push(opRow(k, 'vel', 'VELOCITY'));
    if (t === 'TABLE' && !controls) { // X, Y and Z by number, named for the cube's axes, what moves each in the label (14.8); MORPH: OFF, ENV or AUTO
      const d = V.morph.dims(op), many = d[1] > 1 || d[2] > 1, drv = V.morph.drivers(pt, k);
      rows.push(/** @type {any} */ ({ fold: 'lo.op.k', head: 'THE CUBE BY NUMBER, MORPH' }));
      (many ? [0, 1, 2] : [0]).forEach(a => rows.push(opRow(k, ['pos', 'posY', 'posZ'][a], (many ? V.morph.axisName(op, a) : 'X') + (drv[a] ? ' · ' + drv[a] : ''))));
      rows.push({ pick: 'op.morphMode', args: { k }, label: 'MORPH' });
    }
    rows.push({ head: 'ITS ENVELOPE' });
    envRows('op', k, op.env || {}).forEach(x => rows.push(x));
    if (t === 'TABLE' && !controls && V.morph.mode(op) === 1) { // MORPH as an envelope: its depth and axis, and its own A D S R
      rows.push({ head: 'MORPH ENVELOPE' });
      rows.push({ row: [{ bar: 'op.morphDepth', args: { k }, label: 'DEPTH', col: 'opTABLE', o: { min: -100, max: 100, def: 100, fmt: K.signed } }, { pick: 'op.morphAxis', args: { k }, label: 'AXIS' }] });
      envRows('morph', k, V.morph.envOf(op).env).forEach(x => rows.push(x));
    }
  }
  LO.form('lo.op', b, rows.map(wide).concat(t === 'OFF' ? [] : LO.audRows())); // (AUDITION last: LOOP and the keys)
}
// the track's sounds (section 22, the song's sounds): add this sound as one, bring one to the front to edit it, remove one
LO.SHEETS.sounds = () => { const tr = V.tr();
  return { title: tr.name + ' · TRACK SOUNDS', items: [{ label: 'ADD A TRACK SOUND', icon: 'plus', cmd: 'sound.add', args: {} }].concat(...(tr.sounds || []).map((g, i) => [
    { label: 'EDIT SOUND ' + (i + 2) + ' · ' + g.name, icon: 'pSound', cmd: 'sound.edit', args: { p: i + 1 } }, { label: 'REMOVE SOUND ' + (i + 2) + ' · ' + g.name, icon: 'trash', cmd: 'sound.remove', args: { p: i + 1 } }])) }; };
// an OSC's waves, by family (section 31)
LO.SHEETS.opWave = sh => { const op = V.patch().ops[sh.k] || {}, /** @type {LoItem[]} */ items = [];
  (M.WAVE_FAMILIES || []).forEach(f => { items.push({ head: f.name }); f.waves.forEach(w => items.push({ label: M.WAVES[w], cmd: 'op.value', args: { k: sh.k, key: 'wave', value: w }, on: (op.wave | 0) === w })); });
  return { title: 'OPERATOR ' + OPN[sh.k] + ': A WAVE', items }; };
LO.SHEETS.opKind = sh => ({ title: 'OPERATOR ' + OPN[sh.k] + ' IS', items: D.OPTYPES.map(ty => ({ label: ty, icon: 'T_' + ty, hint: (M.OP_COST || {})[ty] ? M.OP_COST[ty] + (M.OP_COST[ty] === 1 ? ' SLOT' : ' SLOTS') : '', cmd: 'op.kind', args: { k: sh.k, type: ty }, on: ((V.patch().ops[sh.k] || {}).type || 'OFF') === ty })) });
LO.SHEETS.opSample = sh => { const gs = D.sampleGroups(), /** @type {LoItem[]} */ items = [], op = V.patch().ops[sh.k] || {};
  D.sampleCats().forEach(cat => { const l = gs.filter(g => g.cat === cat); if (!l.length) return; items.push({ head: cat }); l.forEach(g => items.push({ label: g.group, hint: g.zones > 1 ? g.zones + ' ZONES' : '', cmd: 'op.sample', args: { k: sh.k, group: g.group }, on: D.sampleLabel(op) === g.group })); });
  if (!(M.cardIn && M.cardIn('ARCHIVE'))) items.push({ head: 'THE ARCHIVE CARD' }, { label: 'PUT THE ARCHIVE CARD IN', cmd: 'machine.archive' }); // (section 76: its SPOKEN and DANCE samples)
  return { title: 'OPERATOR ' + OPN[sh.k] + ': A SAMPLE', items }; };

// ======================================================================= FM: an FM6 or FM4 operator's voice (spec 70)
// its name, algorithm and feedback, the diagram; one operator at a time (1..6): its level, pitch, wave, envelope and
// keyboard; then the LFO, and the files and MIDI. Every number is fm.value, a bar (or a choice)
LO.opts['fm.value'] = a => { const op = V.patch().ops[a.k]; return op && V.fmIs(op) ? (V.fmOpts(op.type, a.i) || []).slice() : []; };
LO.EXCLUDE = Object.assign(LO.EXCLUDE || {}, { 'fm.wide': 'LO-RES shows an FM operator\'s voice as a view of its own (FM)', 'fm.view': 'LO-RES lists an operator\'s envelope and its keys one under the other' });
/** @param {Rect} r @param {LoPage} p */
function fmView(r, p) {
  const b = LO.header(r, p), pt = V.patch(), cx = C.ctx(), k = V.fmK(cx), op = k >= 0 ? pt.ops[k] : null;
  if (!op || k < 0) { LO.form('lo.fm', b, [{ text: 'NO FM6 OR FM4 OPERATOR IN THIS SOUND', col: 'g5' }, B('op.kind', { k: U.op | 0, type: 'FM6' }, 'MAKE ' + OPN[U.op | 0] + ' AN FM6', 'T_FM6'), B('op.kind', { k: U.op | 0, type: 'FM4' }, 'MAKE ' + OPN[U.op | 0] + ' AN FM4', 'T_FM4'), B('fm.import', {}, 'LOAD BANK', 'folder'), B('lo.view', { page: 'sound', v: 'fmbank' }, 'BANK', 'folder')]); return; }
  const kind = op.type, fm = V.fmVoice(op), n = kind === 'FM6' ? 6 : 4, j = clamp(U.fmOp || 1, 1, n), g = (/** @type {string} */ key) => V.fmG(kind, key), a = (/** @type {string} */ key) => V.fmAt(kind, j, key);
  const alg = fm[g('ALG')], col = 'op' + kind;
  /** @param {number} i @param {string} [label] */
  const nr = (i, label) => i < 0 ? null : V.fmOpts(kind, i) ? { pick: 'fm.value', args: { k, i }, label: label || V.fmLabel(kind, i) } : { bar: 'fm.value', args: { k, i }, label: label || V.fmLabel(kind, i), col, o: { fmt: V.fmFmt(kind, i) } };
  const rows = /** @type {any[]} */ ([
    { row: [B('fm.name', { k }, window.S88Fm.name(kind, fm) || 'NO NAME', null, { w: '2fr' }), B('lo.view', { page: 'sound', v: 'op' }, OPN[k] + ' ' + kind, 'T_' + kind)] },
    nr(g('ALG')), nr(g('FB')),
    { h: 64, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => V.fmDiagram(kind, alg, x, y, w, h, j) },
    { row: Array.from({ length: n }, (_, i) => B('fm.op', { k, op: i + 1 }, String(i + 1), null, { on: j === i + 1, col: (window.S88Fm.ALGS[kind][alg] || { out: [] }).out.includes(i + 1) ? 'amber' : 'g12', ink: 'ink' })) },
    { head: 'OPERATOR ' + j + ' · ' + window.S88Fm.freq(kind, fm, j) },
    nr(a('LEVEL')), nr(a('MODE')), nr(a('COARSE')), nr(a('FINE')), nr(a('DETUNE')),
  ]);
  if (kind === 'FM6') { rows.push({ head: 'ITS ENVELOPE' }); ['R1', 'R2', 'R3', 'R4', 'L1', 'L2', 'L3', 'L4'].forEach(q => rows.push(nr(a(q)))); rows.push({ head: 'ITS KEYS' }); ['VEL', 'AMP MOD', 'RATE KEY', 'BREAK', 'L DEPTH', 'R DEPTH', 'L CURVE', 'R CURVE'].forEach(q => rows.push(nr(a(q)))); }
  else { rows.push(nr(a('WAVE')), nr(a('RANGE')), { head: 'ITS ENVELOPE' }); ['ATTACK', 'DECAY 1', 'D1 LEVEL', 'DECAY 2', 'RELEASE', 'EG SHIFT'].forEach(q => rows.push(nr(a(q)))); rows.push({ head: 'ITS KEYS' }); ['VEL', 'AMP MOD', 'RATE KEY', 'LEVEL KEY', 'EG BIAS'].forEach(q => rows.push(nr(a(q)))); }
  rows.push({ head: 'THE VOICE' });
  (kind === 'FM6' ? ['TRNSP', 'OKS', 'LFW', 'LFS', 'LFD', 'PMD', 'AMD', 'PMS', 'LKS'] : ['TRPS', 'REV', 'LFW', 'LFS', 'LFD', 'PMD', 'AMD', 'PMS', 'AMS', 'SY']).forEach(q => rows.push(nr(g(q))));
  if (kind === 'FM6') { rows.push({ head: 'PITCH ENVELOPE' }); for (let i = 0; i < 8; i++) rows.push(nr(126 + i)); }
  rows.push({ head: 'FILES AND MIDI' }, { row: [B('fm.export', { k }, 'SAVE', 'save'), B('fm.exportBank', { k }, 'BANK', 'save'), B('fm.import', {}, 'LOAD', 'folder')] },
    { row: [B('fm.send', { k }, 'SEND', 'play'), B('fm.listen', {}, 'LISTEN', 'rec', { on: !!U.fmListen, col: 'select' })] },
    B('lo.view', { page: 'sound', v: 'fmbank' }, 'BANK OF 32', 'folder'));
  LO.form('lo.fm', b, rows.map(wide).concat(LO.audRows()));
}

// ======================================================================= BANK: the bank page (spec 70.3)
// its name, LOAD and SAVE; the picked slot's HEAR, SEND, UP, DOWN, NAME, STORE; the 32 slots two a line; the
// performances that came with it, each its instruments' voices
/** @param {Rect} r @param {LoPage} p */
function fmBankView(r, p) {
  const b = LO.header(r, p), F = window.S88Fm, bk = V.fmBankNow(C.ctx()), sel = clamp(U.fmSlot | 0, 0, 31);
  const rows = /** @type {any[]} */ ([
    { text: bk.name + ' · ' + bk.kind + ' · 32', col: 'ink' },
    { row: [B('fm.import', {}, 'LOAD', 'folder'), B('fm.bankSave', {}, 'SAVE', 'save'), B('lo.view', { page: 'sound', v: 'fm' }, 'FM', 'T_' + bk.kind)] },
    { head: 'SLOT ' + (sel + 1) + ' · ' + (F.name(bk.kind, bk.voices[sel]) || 'NO NAME') },
    { row: [B('fm.slotHear', { i: sel }, 'HEAR', 'speaker'), B('fm.slotSend', { i: sel }, 'SEND', 'right'), B('fm.slotName', { i: sel }, 'NAME', 'rename')] },
    { row: [B('fm.slotMove', { i: sel, d: -1 }, 'UP', 'up'), B('fm.slotMove', { i: sel, d: 1 }, 'DOWN', 'down'), B('fm.slotStore', { i: sel }, 'STORE', 'save')] },
    { head: 'SLOTS' },
  ]);
  for (let i = 0; i < 32; i += 2) rows.push({ row: [i, i + 1].map(j => B('fm.slot', { i: j }, String(j + 1).padStart(2, '0') + ' ' + F.name(bk.kind, bk.voices[j]), null, { on: sel === j, col: 'select' })) });
  rows.push({ head: 'PERFORMANCES · ' + bk.perfs.length });
  bk.perfs.forEach(pf => {
    const names = Array.from({ length: F.PERF.INST }, (_, i) => F.inst(pf.data, i)).filter(q => q.NOTES > 0).map(q => !q['VOICE HI'] && q.VOICE < 32 ? F.name(bk.kind, bk.voices[q.VOICE]) : 'VOICE ' + (q['VOICE HI'] * 128 + q.VOICE + 1));
    rows.push({ text: (pf.name || 'PERFORMANCE') + ': ' + (names.join(', ') || 'NO INSTRUMENTS'), col: 'ink' });
  });
  LO.form('lo.fmb', b, rows.map(wide));
}

// ======================================================================= ALGORITHM: the twelve as tiles
/** @param {Rect} r @param {LoPage} p */
function algorithm(r, p) {
  const b = LO.header(r, p), pt = V.patch(), kinds = (pt.ops || []).map(o => (o && o.type) || 'OFF'), x = b.x + 2, w = b.w - 4;
  const played = D.algoPlayed(D.ALGOS[pt.algo] || D.ALGOS[0], M.opLayers ? M.opLayers(pt, V.tr().mode) : [], pt); // (a layer lifted out)
  K.elide('lo.alg.t', x + 2, b.y + 7, w - 4, (pt.algo + 1) + ' ' + (D.ALGO_TIP[pt.algo] || (D.ALGOS[pt.algo] || {}).name || ''), 'ink', 'small');
  const cs = K.cols(x, w, ['1fr', '1fr', '1fr', '1fr'], 2), th = 31, y0 = b.y + 14;
  D.ALGOS.forEach((al, i) => {
    const c = cs[i % 4], y = y0 + Math.floor(i / 4) * (th + 2), on = pt.algo === i, id = 'lo.alg.' + i;
    K.bevel3(c[0], y, c[1], th, K.isDrag(id), on ? 'white' : 'g12'); if (on) K.selFrame(c[0], y, c[1], th);
    G.algoArt(on ? played : al, c[0] + 18, y + 3, c[1] - 22, th - 6, { kinds: on ? kinds : null, ink: on ? 'ink' : 'g3' });
    K.label(id + '.n', c[0] + 3, y + 8, 16, String(i + 1), on ? 'ink' : 'g4', 'small');
    K.region(c[0], y, c[1], th, { id, cursor: 'finger', cmd: 'sound.algo', args: { value: i }, tip: C.tipOf('sound.algo', { value: i }), click: () => C.exec('sound.algo', { value: i }) });
  });
}

// ======================================================================= VOICE: glide, filter, DAC
// THE FILTER is HI-RES's cube (docs/HIG.md 13, LO.cube): CUT across, RES up, ENV deep, in the track's colour, the
// response read at each corner of the face the point is on (a tap goes there, a hold adds it to the path the filter
// walks), REC and WANDER (filter.record, filter.wander: a path the filter walks); CUT, RES and ENV as bars under MORE
/** @param {Rect} r @param {LoPage} p */
function voice(r, p) {
  const b = LO.header(r, p), drum = V.drum(), fc = V.filterCube(V.patch()); // (HI-RES's, the envelope its path drawn; null: FILTER OFF)
  const filt = fc ? [...LO.cube('lo.vc.k', fc, { h: 96 }), pRow('filter'), ...(D.filterShape(V.patch().filter) ? [pRow('fshape', D.filterShape(V.patch().filter))] : []), pRow('drive'), pRow('keytrack', 'KEY TRACKING'),
    /** @type {any} */ ({ fold: 'lo.vc.f', head: 'CUT, RES AND ENV' }), pRow('cut', 'CUTOFF'), pRow('res', 'RESONANCE'), pRow('fenv', 'ENVELOPE')]
    : [{ h: 30, row: [/** @type {any} */ ({ art: D.filterArt(V.patch().filter, V.patch().cut, V.patch().res, V.patch().fshape) })] }, pRow('filter'), pRow('cut', 'CUTOFF'), pRow('res', 'RESONANCE'), ...(D.filterShape(V.patch().filter) ? [pRow('fshape', D.filterShape(V.patch().filter))] : []), pRow('fenv', 'ENVELOPE'), pRow('drive'), pRow('keytrack', 'KEY TRACKING')];
  LO.form('lo.vc', b, [
    { head: 'THE FILTER' }, ...filt, // (first: its cube is the view's face)
    { head: 'GLIDE AND ACCENT' }, pRow('glide'), pRow('glideMode', 'GLIDE WHEN'), pRow('accent'),
    { head: 'THE VOICE' }, pRow('level'), pRow('width'), pRow('panMode', 'SPREAD'), drum ? pRow('choke') : pRow('age'), pRow('slop', 'VOICE CARDS'),
    ...(drum ? [] : [pRow('player'), pRow('handling'), pRow('board', 'SOUNDBOARD'), pRow('sympathy', 'OPEN STRINGS'), pRow('hammerNoise', 'HAMMER NOISE')]),
    // set once a song: the converter, the paraphonic voice, the tuning, behind one MORE (HIG: a fold)
    /** @type {any} */ ({ fold: 'lo.dac', head: 'THE DAC' + (V.tr().mode === 0 ? ', PARAPHONIC' : '') + (drum ? '' : ', TUNING') }), pRow('bits'), pRow('rate'), pRow('law'), { pick: 'track.dac', label: 'DAC' }, { pick: 'machine.dac', label: 'SONG DAC' },
    { row: [B('machine.led', {}, 'LED FILTER', null, { col: 'amber', ink: 'ink' })] },
    ...(V.tr().mode === 0 ? [{ pick: 'track.para', label: 'PARAPHONIC' }, { pick: 'track.paraTrig', label: 'TRIGGER' }] : []),
    ...(drum ? [] : [{ pick: 'track.tuning', label: 'TUNING' }]),
  ]);
}

LO.add({ key: 'sound', name: 'SOUND', icon: 'pSound', tab: 'more', hi: 'sound', tip: 'Operators, algorithm, filter',
  views: [{ key: 'main', name: 'SOUND', covers: ['sound.name', 'sound.init', 'sound.keep', 'track.mode', 'sound.pad', 'preset.load', 'sound.gm', 'lo.sheet', 'sound.add', 'sound.edit', 'sound.remove'] },
    { key: 'op', name: 'OPERATOR', covers: ['op.*', 'cube.focus', 'env.value', 'lo.sheet', 'lo.card', 'mangle.*', 'aud.loop', 'aud.kind', 'cube.rec', 'cube.wander', 'cube.path', 'paths.record', 'path.addPlace', 'path.remove'] }, // (mangle.*: an operator's MANGLE tab)
    { key: 'algo', name: 'ALGO', covers: ['sound.algo'] },
    { key: 'fm', name: 'FM', linked: true, parent: 'op', covers: ['fm.*', 'op.kind', 'aud.loop', 'aud.kind'] }, // (spec 70: an FM6 or FM4 operator's voice)
    { key: 'fmbank', name: 'BANK', linked: true, parent: 'fm', covers: ['fm.slot', 'fm.slotHear', 'fm.slotSend', 'fm.slotMove', 'fm.slotName', 'fm.slotStore', 'fm.bankSave', 'fm.import'] }, // (70.3: the bank page)
    { key: 'voice', name: 'VOICE', covers: ['patch.value', 'machine.dac', 'machine.led', 'track.dac', 'track.tuning', 'track.para', 'track.paraTrig', 'filter.record', 'filter.wander'] },
    ...(LO.VOICE_VIEWS || [])], // (a VOICE operator's choir director: lo-voice.js)
  draw(r, p) { const v = LO.viewOf('sound'); if (v === 'op') operator(r, p); else if (v === 'algo') algorithm(r, p); else if (v === 'fm') fmView(r, p); else if (v === 'fmbank') fmBankView(r, p); else if (v === 'voice') voice(r, p); else if (LO.voiceView && LO.voiceView(r, p, v)) { /* the choir director's */ } else main(r, p); } });
LO.EXCLUDE['sound.builtGm'] = "HI-RES SOUND's menu of built GM programs: 129 names, a menu LO-RES has no page for yet";
LO.EXCLUDE['sound.builtHybrid'] = "HI-RES SOUND's menu of built hybrids: a menu LO-RES has no page for yet";
})();
