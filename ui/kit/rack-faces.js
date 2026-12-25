// The panels of SYS > RACK, module by module: what kind of cap a knob has and how large it is, which controls are knobs and
// which are sliders, the lamps and their colours, the colour of a jack by what it carries, the sections and the small signs
// printed on the metal. Read from photographs (docs/RACK-FACES-SOURCES.txt); nothing here changes a sound.
// ui/rack-studio.js draws with it, ui/kit/rack.js draws its pictures with it, ui/kit/rack-lamps.js lights the lamps.
// Which rendered part each cap is, family by family, is ui/kit/rack-dress.js's.
//
//   F.of(module)            the module's face (below), its style's own for a module with none
//   F.dial(module, knob, d) the control's dial with the sort of control the real panel has
//   F.size                  a knob's size
//   F.job / F.hue          the colour of what a brushed panel does; of a control's rendered cap, by what it moves
//   F.jack / F.signOf       a jack's colour; the sign beside it, as a path 14 by 9
//   F.lamps(module)         [{of, at: {node, port}, set, col, kind, stage}]: at, the output it follows; set, a switch's state
//
// A face: { cap, caps: [[names, cap]], big: names, sort: [[names, 'knob' | 'slider']], cols: [[[title, names, what is printed
// under it]]], lamps: [[jacks, colour, kind]], jacks: [[names, colour]], tips: [[names, colour]], signs: [[names, sign]] }
(function (root) {
'use strict';
const C = { blue: '#1f62c4', red: '#d8332a', orange: '#ee6a1f', yellow: '#e3b21c', green: '#1f8a5c', white: '#f1f1ee', black: '#17181b', silver: '#d3d6da', violet: '#8f78d8', sky: '#3f97dc', nickel: '#b9bcc2', grey: '#8b9098' };
const LAMP = { red: '#ff3b30', amber: '#ffb21a', white: '#fff3c4', yellow: '#ffe14a' };
// a cap: body, its rim, the top over it (its radius a part of the body's), the pointer; shape 'bar' a selector's
const CAPS = {
  skirt: { body: '#08090a', rim: '#70747c', top: C.silver, r: 0.56, ptr: '#ffffff' },                 // black skirt, spun silver top
  bar: { body: '#08090a', rim: '#70747c', top: C.silver, r: 0.34, ptr: '#ffffff', shape: 'bar' },      // a selector: a bar pointer
  dial: { body: C.blue, rim: '#123f86', top: C.silver, r: 0.54, ptr: '#ffffff' },                      // blue skirted dial, silver top
  mini: { body: '#e6e8eb', rim: C.blue, edge: 3, ptr: '#111111', whole: true },                        // small silver, blue ring, black line
  black: { body: C.black, rim: '#000000', top: '#2c2e33', r: 0.66, ptr: '#ffffff' },                   // large plain black
  red: { body: C.black, rim: '#000000', top: C.red, r: 0.68, ptr: '#ffffff', over: true },
  green: { body: C.black, rim: '#000000', top: C.green, r: 0.68, ptr: '#ffffff', over: true },
  navy: { body: C.black, rim: '#000000', top: '#2f6fc0', r: 0.68, ptr: '#ffffff', over: true },
  pale: { body: C.black, rim: '#000000', top: '#e8e8e4', r: 0.68, ptr: '#111111', over: true },
  orange: { body: C.black, rim: '#000000', top: C.orange, r: 0.68, ptr: '#111111', over: true },
  yellow: { body: C.black, rim: '#000000', top: C.yellow, r: 0.68, ptr: '#111111', over: true },
  violet: { body: C.black, rim: '#000000', top: C.violet, r: 0.68, ptr: '#111111', over: true },
};
// a Eurorack module's knobs say their own size and cap (design.dial size, cap: docs/EURORACK.md); one that does not wears
// the cap of the drawer's group it is in
const GROUP = { VOICE: 'skirt', SOURCE: 'skirt', FILTER: 'navy', SHAPE: 'pale', EFFECT: 'pale', CONTROL: 'green', SEQUENCE: 'orange', RANDOM: 'violet', MODEL: 'red', UTILITY: 'black', YOURS: 'yellow' };
for (const k of Object.keys(CAPS)) CAPS[k].key = k;

const FREQ = /^FREQUENCY$|^SHIFT$/, ALL = /./;
const osc = [[/SAW/, 'saw'], [/SINE/, 'sine'], [/^(PULSE|SQUARE|MOD SQR)$/, 'square'], [/TRI/, 'tri']];
const FACES = [
  // ---- the east cabinet's
  [/^960/, { cap: 'skirt', sort: [[/^[ABC]\d/, 'knob']], tips: [[/^RUN/, C.red], [/^PLAY/, C.black]], lamps: [[/^STAGE/, LAMP.white, 'stage'], [/^RUN$/, LAMP.white, 'set']] }],
  [/^962/, { cap: 'bar', lamps: [[/^STAGE/, LAMP.white, 'gate']], cols: [[['SHIFT', /^(STAGES|SHIFT|RESET)$/], ['TRIGGER OUTPUTS', /^STAGE \d/]], [['SIGNAL', ALL]]] }],
  [/^961/, { sort: [[/LENGTH/, 'knob']], cols: [[['AUDIO IN', /THRESHOLD|^IN$/], ['TRIGGER', ALL]]] }],
  [/^993/, { tips: [[/^FROM/, C.white], [/ TO V/, C.green]] }],
  [/^911A/, { sort: [[/DELAY/, 'knob']], tips: [[ALL, C.red]] }],
  [/^911 /, { sort: [[ALL, 'knob']], signs: [[/^OUT$/, 'env']] }],
  [/^921A/, { big: FREQ, cols: [[['FREQUENCY', /^(FREQ|DRIFT)/]], [['WIDTH', ALL]]] }],
  [/^921B/, { big: FREQ, caps: [[/RANGE/, 'bar']], signs: osc, cols: [[['FREQUENCY', /^(RANGE|FREQ)/], ['MODULATE', /^(FM|LIN|SYNC|WIDTH)/]], [['OUTPUTS', ALL]]] }],
  [/^921/, { big: FREQ, caps: [[/RANGE/, 'bar']], signs: osc, cols: [[['FREQUENCY', /^(RANGE|FREQ|DRIFT)/]], [['WIDTH', /^WIDTH/], ['MODULATE', /^(FM|LIN|SYNC)/]], [['OUTPUTS', ALL]]] }],
  [/^901/, { big: /RATE/, signs: osc }],
  [/^902/, { big: /^GAIN$/, sort: [[/LEVEL/, 'knob']], cols: [[['', /^(GAIN|RESPONSE|LEVEL)$/]], [['SIGNAL IN', /^IN \d/], ['CONTROL IN', /^CV/], ['SIGNAL OUT', ALL]]] }],
  [/^903/, { sort: [[ALL, 'knob']], signs: [[/WHITE|PINK/, 'noise']] }],
  [/^904A/, { big: /^CUTOFF$/, cols: [[['CONTROL VOLTAGE', /^CUTOFF$/], ['SIGNAL', /^(IN|OUT)$/]], [['REGENERATION', /REGEN|DRIVE/], ['CONTROL INPUTS', ALL]]], signs: [[/^OUT$/, 'low']] }],
  [/^904B/, { big: /^CUTOFF$/, cols: [[['CONTROL VOLTAGE', /^CUTOFF$/], ['SIGNAL', /^(IN|OUT)$/], ['CONTROL INPUTS', ALL]]], signs: [[/^OUT$/, 'high']] }],
  [/^904C/, { cols: [[['CENTER FREQUENCY', /FREQUENCY|^CV/], ['BAND WIDTH', /WIDTH/], ['FILTERS', /UPPER|LOWER/]], [['SIGNAL', ALL]]], signs: [[/^OUT$/, 'band']] }],
  [/^905/, { big: /CHIRP/ }], [/^(907|914)/, { sort: [[ALL, 'knob']] }],
  [/^912/, { sort: [[ALL, 'knob']], signs: [[/^ENV/, 'env']] }], [/^95[16]/, {}], [/^984/, {}], [/^994/, {}], [/^995/, { sort: [[ALL, 'knob']] }],
  [/^CP3/, { sort: [[ALL, 'knob']] }], [/^1630/, { big: /^SHIFT$/ }],
  // ---- the west cabinet's
  [/^245/, { cap: 'mini', caps: [[/STAGES/, 'bar']], sort: [[/^[ABC]\d/, 'knob']], lamps: [[/^STAGE \d/, LAMP.red, 'stage']] }],
  [/^246/, { cap: 'mini', caps: [[/STAGES/, 'bar']], sort: [[/^[AB]\d/, 'knob']], lamps: [[/^STAGE \d/, LAMP.red, 'stage']] }],
  [/^248/, { cap: 'mini', caps: [[/STAGES/, 'bar']], tips: [[/SLOPE/, C.white], [/STOP|ONCE/, C.red]], lamps: [[/^STAGE \d/, LAMP.red, 'stage']] }],
  [/^258/, { cap: 'black', big: /^FREQ/, cols: [[['OSCILLATOR A', /A$/, 'saw']], [['OSCILLATOR B', ALL, 'square']]] }],
  [/^259/, { cap: 'dial', big: /^(MOD )?FREQ$/, caps: [[/SYMM|ORDER|DRIFT/, 'mini']], signs: osc, cols: [[['MODULATION OSC', /^MOD /]], [['MOD INDEX', /INDEX|^[FA]M/]], [['PRINCIPAL OSC', /^(FREQ|PITCH|DRIFT|SINE|FINAL)$/]], [['TIMBRE', /TIMBRE/], ['HARMONICS', ALL]]] }],
  [/^261/, { cap: 'dial', big: /^(MOD )?FREQ$/, caps: [[/ORDER|WAVE/, 'mini']], signs: osc, cols: [[['MODULATION OSC', /^MOD /]], [['PRINCIPAL OSC', /^(FREQ|PITCH|FM|SINE|FINAL)/]], [['HARMONICS', ALL]]] }],
  [/^256/, { cap: 'mini', caps: [[/OFFSET/, 'dial']], sort: [[ALL, 'knob']] }],
  [/^257/, { cap: 'black', lamps: [[/^OUT/, LAMP.red, 'level']], cols: [[['1: A + B + OFFSET', /1[AB]?$/]], [['2: A + B + OFFSET', ALL]]] }],
  [/^266/, { cap: 'mini', caps: [[/STATES/, 'mini']], sort: [[/LEVEL/, 'knob']], signs: [[/NOISE/, 'noise'], [/STORED/, 'hump'], [/QUANT/, 'comb'], [/FLUCT/, 'wander']],
    lamps: [[/^FLUCT/, LAMP.red, 'level'], [/^(STORED|QUANTISED)$/, LAMP.red, 'level']], cols: [[['NOISE SOURCE', /LEVEL|NOISE/], ['SAMPLE AND HOLD', /SAMPLE|HELD/]], [['FLUCTUATING', /RATE|FLUCT/]], [['STORED, QUANTISED', ALL]]] }],
  [/^277/, { cap: 'dial' }], [/^280/, { cap: 'dial', sort: [[ALL, 'knob']], signs: [[/^OUT/, 'env']] }],
  [/^281/, { cap: 'dial', sort: [[/ATTACK|DECAY/, 'knob']], tips: [[/^MODE/, C.red], [/^QUAD/, C.yellow]], lamps: [[/^PEAK/, LAMP.amber, 'pulse'], [/^OUT/, LAMP.red, 'level']] }],
  [/^285/, { cap: 'navy', big: FREQ }],
  [/^291 FILTER PAIR/, { cap: 'dial', tips: [[ALL, C.blue]], cols: [[['FILTER 1', /1$/, 'band']], [['FILTER 2', ALL, 'band']]] }],
  [/^291/, { cap: 'dial', big: FREQ, signs: [[/LOW/, 'low'], [/HIGH/, 'high'], [/BAND/, 'band']] }],
  [/^292/, { cap: 'dial', sort: [[/FALL/, 'knob']], tips: [[ALL, C.blue]], lamps: [[/^MODE/, LAMP.red, 'mode']] }],
  [/^295/, {}], [/^296/, { lamps: [[/^IN$/, LAMP.red, 'level']] }],
  [/^207/, { lamps: [[/^OUT$/, LAMP.red, 'level']] }], [/^227/, { cap: 'pale', big: /MASTER/, caps: [[/MASTER/, 'navy']], sort: [[ALL, 'knob']] }],
  [/^230/, { cap: 'dial', sort: [[/DECAY/, 'knob']], lamps: [[/^PULSE/, LAMP.red, 'pulse']] }],
  [/^212/, { cap: 'mini', sort: [[/ATTACK|DECAY|FALL/, 'knob']] }], [/^218/, { cap: 'mini' }],
  // ---- the hundred's (drawn by ui/kit/hundred-panel.js). CARRIES: what goes by a jack, where its name alone does not say
  [/^140 /, { cap: 'black', big: /TEMPO/, lamps: [[/^PULSES$/, LAMP.red, 'pulse']], carries: [[/CV/, 'cv'], [ALL, 'pulse']] }],
  [/^165 /, { cap: 'yellow', carries: [[/NOISE/, 'audio'], [/PULSE/, 'pulse'], [ALL, 'cv']] }],
  [/^180 /, { cap: 'black', carries: [[/PULSE/, 'pulse'], [ALL, 'cv']] }],
  [/^158 /, { cap: 'black', big: /^FREQ/, carries: [[/^(PITCH|WAVE)/, 'cv'], [ALL, 'audio']] }],
  [/^111 /, { cap: 'red', carries: [[/^BY/, 'cv']] }],
  [/^110 /, { lamps: [[/^CV/, LAMP.red, 'open']], carries: [[/^(CV|LEVEL)/, 'cv'], [ALL, 'audio']] }],
  [/^106 /, { cap: 'navy', carries: [[ALL, 'audio']] }],
  [/^123 /, { cap: 'black', sort: [[ALL, 'knob']], lamps: [[/^STAGE \d/, LAMP.red, 'stage']], carries: [[/^ROW/, 'cv'], [ALL, 'pulse']] }],
  [/^112 /, { cap: 'black', carries: [[/PRESSURE/, 'cv'], [ALL, 'pulse']] }],
  // ---- the suitcase's: a colour a job, on its sliders and its switches alike
  [/^208 SEQ/, { cap: 'bar', tint: C.blue, lamps: [[/^STAGE \d/, LAMP.amber, 'stage']] }],
  [/^208 PULSER/, { tint: C.yellow, lamps: [[/^PULSE$/, LAMP.amber, 'pulse']], jacks: [[/^RAMP/, C.yellow]] }],
  [/^208 ENV/, { tint: C.orange, lamps: [[/^OUT/, LAMP.amber, 'level']], jacks: [[/^OUT/, C.orange]], signs: [[/^OUT/, 'env']] }],
  [/^208 RANDOM/, { cap: 'pale', lamps: [[/^RANDOM$/, LAMP.yellow, 'level']], jacks: [[/^(RANDOM|WANDER)$/, C.white]] }],
  [/^208 OSC/, { cap: 'red', signs: osc, sort: [[/^(MOD FREQ|FM INDEX|AM INDEX|FREQ|TIMBRE)$/, 'slider']], tips: [[/^MOD|INDEX/, C.green], [ALL, C.red]], cols: [[['MODULATION OSC', /^MOD|INDEX|^[FA]M/]], [['COMPLEX OSC', ALL]]] }],
  [/^208 GATES/, { tint: '#26282d', sort: [[/OFFSET/, 'slider']], lamps: [[/^CV/, LAMP.yellow, 'open']], cols: [[['GATE 1', /1$/]], [['GATE 2', ALL]]] }],
  [/^208 DET/, { cap: 'navy', sort: [[/DECAY/, 'knob']] }],
];
// a brushed panel wears a colour for what it does: along its top, and on its knobs and sliders
const JOBS = /** @type {[RegExp, string][]} */ ([[/^(1004|1023|1045)/, '#1f5fcc'], [/^(1006|1047)/, '#d3322a'], [/^1005/, '#c2660a'], [/^(1003|1033|1046)/, '#1d8a4e'], [/^(1027|1050)/, '#e08a00'], [/^(1016|1036)/, '#7a3fc4']]);
const job = m => (JOBS.find(x => x[0].test(names(m))) || [0, '#30343b'])[1];
// a rendered cap (ui/kit/parts.js) says what it moves, and two that go together share a colour (WIDTH and PULSE). What none of these names has the module's own
const HUES = /** @type {[RegExp, string][]} */ ([[/^FINE|^LEVEL|^GAIN/, 'white'], [/^(TUNE|RATE|FREQ|CUTOFF|TRANSPOSE)/, 'blue'], [/^WIDTH|^PAN|^SAW PULSE/, 'yellow'], [/^PWM|^RES|^DRIVE/, 'orange'], [/^FM|AMT|^MODULATE/, 'violet'],
  [/^SINE|^LAG|^SPEED|^RELEASE/, 'sky'], [/^TRI|^SUSTAIN/, 'green'], [/^SQUARE|^IN \d/, 'silver'], [/^SAW|^ATTACK/, 'red'], [/^PULSE|^DECAY/, 'yellow'], [/^A\d/, 'red'], [/^B\d/, 'yellow'], [/^[CD]\d/, 'sky']]);
const hue = (m, name) => { const x = HUES.find(q => q[0].test(name)); return x ? C[x[1]] : job(m); };
const EMPTY = {}, base = { cabinet: { cap: 'skirt' }, east: { cap: 'skirt' }, west: { cap: 'dial' }, hundred: { cap: 'black' } };
const names = m => (typeof m === 'string' ? m : (m && m.name) || '');
const styleOf = m => ((/^(west|cabinet|hundred)/.exec((m && (m.face || m.like)) || '') || ['east'])[0]);
const of = m => { const f = FACES.find(x => x[0].test(names(m))); return f ? f[1] : EMPTY; };
const pick = (list, name) => { const x = list && list.find(q => q[0].test(name)); return x ? x[1] : null; };
const euro = m => !!m && m.euro != null, said = (m, name) => ((m.knobs || []).find(k => k.name === name) || {}).dial || {};
const capOf = (m, name) => { if (euro(m)) return CAPS[said(m, name).cap || GROUP[m.euro] || (m.face ? base[styleOf(m)].cap : 'skirt')]; const f = of(m); return CAPS[pick(f.caps, name) || f.cap || base[styleOf(m)].cap]; };
const tint = (m, name) => { if (euro(m)) { const c = capOf(m, name); return c === CAPS.skirt || c === CAPS.black || c === CAPS.bar ? '#26282d' : c.shape || c === CAPS.dial ? c.body : c.top || c.body; } const f = of(m); return pick(f.tips, name) || f.tint || (styleOf(m) === 'west' ? C.blue : C.white); };

function dial(m, k, d) {
  if (euro(m) || d.kind !== 'knob' && d.kind !== 'slider') return d;
  const want = pick(of(m).sort, k.name); return want && want !== d.kind ? Object.assign({}, d, { kind: want }) : d;
}
const size = (m, name) => (euro(m) ? said(m, name).size || 'sm' : of(m).big && of(m).big.test(name) ? 'lg' : 'sm');

// ======================================================================= what a jack carries, and its colour
const PULSE = /TRIG|GATE|PULSE|^STAGE|CLOCK|SHIFT$|RESET|START|ADVANCE|STOP|PEAK|^T OUT|^END$/, VOLT = /CV|^ROW|PITCH|FREQ|^ENV|PRESSURE|WIDTH|STEPPED|FLUCT|STORED|QUANT|HELD|RANDOM|WANDER|INV$|INV \d|RAMP|VEL|INDEX|TIMBRE|SMOOTH/;
const CVS = /ENV|281|280|248|911|SEQ|ATTENUATOR|256|257|FUNC|CV MIX/;
/** what a panel says of its own jack, or null */
const said_ = (m, j) => pick(of(m).carries, j.name);
const carries = (m, j) => said_(m, j) || (m.fx ? (/\.i_/.test(j.node) ? 'cv' : 'audio') : '') || (/^(NOISE|WHITE|PINK|COLOR)$/.test(j.name) ? 'audio' : PULSE.test(j.name) && !/^(1630|285)/.test(m.name) ? 'pulse' : VOLT.test(j.name) || CVS.test(m.name) ? 'cv' : 'audio');
function jack(m, j) {
  const mine = pick(of(m).jacks, j.name); if (mine) return mine;
  if (styleOf(m) === 'hundred') return { audio: C.nickel, pulse: C.red, cv: '#26282c' }[carries(m, j)];
  if (styleOf(m) !== 'west' && !euro(m)) return C.nickel;
  const kind = carries(m, j); if (kind === 'audio') return C.nickel;
  if (j.dir === 'in') return kind === 'pulse' ? C.orange : '#33363c';
  return kind === 'pulse' ? C.red : /FLUCT|STORED|RANDOM|WANDER|HELD|INV|ROW B/.test(j.name) ? C.violet : C.sky;
}

// ======================================================================= the marks
const SIGNS = {
  saw: 'M1,8L7,1V8L13,1V8', square: 'M1,8V1H5V8H9V1H13', sine: 'M1,4.5C3,-1.5 5,-1.5 7,4.5S11,10.5 13,4.5', tri: 'M1,8L4,1L7,8L10,1L13,8', env: 'M1,8L4,1L6,4H10L13,8',
  noise: 'M1,5L2,2L3.5,8L5,1L6.5,6L8,2L9.5,8L11,3L13,6', hump: 'M1,8C2,1 3,1 4,1H10C11,1 12,1 13,8', comb: 'M1,8H13M2,8V6M4.5,8V3M7,8V1M9.5,8V3M12,8V6', wander: 'M1,6C3,2 4,2 6,5S9,9 13,2',
  low: 'M1,2H7C10,2 10,8 13,8', high: 'M1,8C4,8 4,2 7,2H13', band: 'M1,8C5,8 4,1 7,1S9,8 13,8',
};
const signOf = (m, name) => SIGNS[pick(of(m).signs, name)] || '';

/** a scale's number, short enough to print: .001, .5, 440, 2k */
function short(v, unit) {
  if (unit === 'ms') return short(v / 1000, '');
  const a = Math.abs(v); if (a >= 1000) return Number((v / 1000).toFixed(a >= 10000 ? 0 : 1)) + 'k';
  const s = String(Number(v.toFixed(a >= 10 ? 0 : a >= 1 ? 1 : a >= 0.1 ? 2 : 3))); return s.replace(/^(-?)0\./, '$1.');
}

// ======================================================================= the lamps
/** M a module of S88Racks.rackOf */
function lamps(m) {
  const out = [], f = of(m); if (!f.lamps) return out;
  for (const [re, col, kind] of f.lamps) {
    if (kind === 'set' || kind === 'mode') { for (const k of m.knobs) if (re.test(k.name)) {
      if (kind === 'set') out.push({ of: k.name, set: k.value >= 0.5, col, kind });
      else { const v = Math.round(k.value); out.push({ of: k.name, set: v !== 2, col, kind, part: 'level' }, { of: k.name, set: v !== 1, col, kind, part: 'tone' }); } }
      continue; }
    for (const j of m.jacks) { if (!re.test(j.name) || (j.dir === 'in') !== (kind === 'open' || /^(IN)$/.test(j.name))) continue;
      const audio = j.dir === 'in' && kind !== 'open';
      // (a gate's lamp follows what opens it: the sum its CV jack goes into; a lamp of a sound's size cannot be followed)
      out.push({ of: j.name, at: audio ? null : { node: j.node, port: j.dir === 'in' ? 0 : j.port }, col, kind, stage: kind === 'stage' ? Number(/\d+$/.exec(j.name)[0]) : 0 }); }
  }
  return out;
}
root.S88RackFaces = { job, hue, of, dial, size, tint, capOf, jack, carries, says: said_, signOf, SIGNS, short, lamps, styleOf, COLOURS: C };
})(typeof window !== 'undefined' ? window : globalThis);
