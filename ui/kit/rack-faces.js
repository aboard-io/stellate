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
//   F.lamps(module, graph)  [{of, kind, col, at: [{node, port}], by, set, stage}]: see THE LAMPS below
//
// A face: { cap, caps: [[names, cap]], big: names, sort: [[names, 'knob' | 'slider']], cols: [[[title, names, what is printed
// under it]]], lamps: [[jacks, kind]], jacks: [[names, colour]], tips: [[names, colour]], signs: [[names, sign]] }
(function (root) {
'use strict';
const C = { blue: '#1f62c4', red: '#d8332a', orange: '#ee6a1f', yellow: '#e3b21c', green: '#1f8a5c', white: '#f1f1ee', black: '#17181b', silver: '#d3d6da', violet: '#8f78d8', sky: '#3f97dc', nickel: '#b9bcc2', grey: '#8b9098' };
// A lamp's colour says what it reports, on every panel alike, and it is the colour of the cord that would carry it: a sound's
// level red, a voltage amber, a pulse blue. A voltage below nought is green; a mix past full scale burns white
const LAMP = { audio: '#ff4636', cv: '#ffae1f', pulse: '#4a9dff', minus: '#35d98a', clip: '#fff1e6' };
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
  [/^960/, { cap: 'skirt', sort: [[/^[ABC]\d/, 'knob']], tips: [[/^RUN/, C.red], [/^PLAY/, C.black]], lamps: [[/^STAGE/, 'stage'], [/^RUN$/, 'set']] }],
  [/^962/, { cap: 'bar', lamps: [[/^STAGE/, 'stage']], cols: [[['SHIFT', /^(STAGES|SHIFT|RESET)$/], ['TRIGGER OUTPUTS', /^STAGE \d/]], [['SIGNAL', ALL]]] }],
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
  [/^245/, { cap: 'mini', caps: [[/STAGES/, 'bar']], sort: [[/^[ABC]\d/, 'knob']], lamps: [[/^STAGE \d/, 'stage']] }],
  [/^246/, { cap: 'mini', caps: [[/STAGES/, 'bar']], sort: [[/^[AB]\d/, 'knob']], lamps: [[/^STAGE \d/, 'stage']] }],
  [/^248/, { cap: 'mini', caps: [[/STAGES/, 'bar']], tips: [[/SLOPE/, C.white], [/STOP|ONCE/, C.red]], lamps: [[/^STAGE \d/, 'stage']] }],
  [/^258/, { cap: 'black', big: /^FREQ/, cols: [[['OSCILLATOR A', /A$/, 'saw']], [['OSCILLATOR B', ALL, 'square']]] }],
  [/^259/, { cap: 'dial', big: /^(MOD )?FREQ$/, caps: [[/SYMM|ORDER|DRIFT/, 'mini']], signs: osc, cols: [[['MODULATION OSC', /^MOD /]], [['MOD INDEX', /INDEX|^[FA]M/]], [['PRINCIPAL OSC', /^(FREQ|PITCH|DRIFT|SINE|FINAL)$/]], [['TIMBRE', /TIMBRE/], ['HARMONICS', ALL]]] }],
  [/^261/, { cap: 'dial', big: /^(MOD )?FREQ$/, caps: [[/ORDER|WAVE/, 'mini']], signs: osc, cols: [[['MODULATION OSC', /^MOD /]], [['PRINCIPAL OSC', /^(FREQ|PITCH|FM|SINE|FINAL)/]], [['HARMONICS', ALL]]] }],
  [/^256/, { cap: 'mini', caps: [[/OFFSET/, 'dial']], sort: [[ALL, 'knob']] }],
  [/^257/, { cap: 'black', lamps: [[/^OUT/, 'volt']], cols: [[['1: A + B + OFFSET', /1[AB]?$/]], [['2: A + B + OFFSET', ALL]]] }],
  [/^266/, { cap: 'mini', caps: [[/STATES/, 'mini']], sort: [[/LEVEL/, 'knob']], signs: [[/NOISE/, 'noise'], [/STORED/, 'hump'], [/QUANT/, 'comb'], [/FLUCT/, 'wander']],
    lamps: [[/^FLUCT/, 'volt'], [/^(STORED|QUANTISED)$/, 'volt']], cols: [[['NOISE SOURCE', /LEVEL|NOISE/], ['SAMPLE AND HOLD', /SAMPLE|HELD/]], [['FLUCTUATING', /RATE|FLUCT/]], [['STORED, QUANTISED', ALL]]] }],
  [/^277/, { cap: 'dial' }], [/^280/, { cap: 'dial', sort: [[ALL, 'knob']], signs: [[/^OUT/, 'env']] }],
  [/^281/, { cap: 'dial', sort: [[/ATTACK|DECAY/, 'knob']], tips: [[/^MODE/, C.red], [/^QUAD/, C.yellow]], lamps: [[/^PEAK/, 'pulse'], [/^OUT/, 'volt']] }],
  [/^285/, { cap: 'navy', big: FREQ }],
  [/^291 FILTER PAIR/, { cap: 'dial', tips: [[ALL, C.blue]], cols: [[['FILTER 1', /1$/, 'band']], [['FILTER 2', ALL, 'band']]] }],
  [/^291/, { cap: 'dial', big: FREQ, signs: [[/LOW/, 'low'], [/HIGH/, 'high'], [/BAND/, 'band']] }],
  [/^292/, { cap: 'dial', sort: [[/FALL/, 'knob']], tips: [[ALL, C.blue]], lamps: [[/^CV/, 'open']] }],
  [/^295/, {}], [/^296/, {}],
  [/^207/, {}], [/^227/, { cap: 'pale', big: /MASTER/, caps: [[/MASTER/, 'navy']], sort: [[ALL, 'knob']] }],
  [/^230/, { cap: 'dial', sort: [[/DECAY/, 'knob']], lamps: [[/^PULSE/, 'pulse']] }],
  [/^212/, { cap: 'mini', sort: [[/ATTACK|DECAY|FALL/, 'knob']] }], [/^218/, { cap: 'mini' }],
  // ---- the hundred's (drawn by ui/kit/hundred-panel.js). CARRIES: what goes by a jack, where its name alone does not say
  [/^140 /, { cap: 'black', big: /TEMPO/, lamps: [[/^PULSES$/, 'pulse']], carries: [[/CV/, 'cv'], [ALL, 'pulse']] }],
  [/^165 /, { cap: 'yellow', carries: [[/NOISE/, 'audio'], [/PULSE/, 'pulse'], [ALL, 'cv']] }],
  [/^180 /, { cap: 'black', carries: [[/PULSE/, 'pulse'], [ALL, 'cv']] }],
  [/^158 /, { cap: 'black', big: /^FREQ/, carries: [[/^(PITCH|WAVE)/, 'cv'], [ALL, 'audio']] }],
  [/^111 /, { cap: 'red', carries: [[/^BY/, 'cv']] }],
  [/^110 /, { lamps: [[/^CV/, 'open']], carries: [[/^(CV|LEVEL)/, 'cv'], [ALL, 'audio']] }],
  [/^106 /, { cap: 'navy', carries: [[ALL, 'audio']] }],
  [/^123 /, { cap: 'black', sort: [[ALL, 'knob']], lamps: [[/^STAGE \d/, 'stage']], carries: [[/^ROW/, 'cv'], [ALL, 'pulse']] }],
  [/^112 /, { cap: 'black', carries: [[/PRESSURE/, 'cv'], [ALL, 'pulse']] }],
  // ---- the suitcase's: a colour a job, on its sliders and its switches alike
  [/^208 SEQ/, { cap: 'bar', tint: C.blue, lamps: [[/^STAGE \d/, 'stage']] }],
  [/^208 PULSER/, { tint: C.yellow, lamps: [[/^PULSE$/, 'pulse']], jacks: [[/^RAMP/, C.yellow]] }],
  [/^208 ENV/, { tint: C.orange, lamps: [[/^OUT/, 'volt']], jacks: [[/^OUT/, C.orange]], signs: [[/^OUT/, 'env']] }],
  [/^208 RANDOM/, { cap: 'pale', lamps: [[/^RANDOM$/, 'volt']], jacks: [[/^(RANDOM|WANDER)$/, C.white]] }],
  [/^208 OSC/, { cap: 'red', signs: osc, sort: [[/^(MOD FREQ|FM INDEX|AM INDEX|FREQ|TIMBRE)$/, 'slider']], tips: [[/^MOD|INDEX/, C.green], [ALL, C.red]], cols: [[['MODULATION OSC', /^MOD|INDEX|^[FA]M/]], [['COMPLEX OSC', ALL]]] }],
  [/^208 GATES/, { tint: '#26282d', sort: [[/OFFSET/, 'slider']], lamps: [[/^CV/, 'open']], cols: [[['GATE 1', /1$/]], [['GATE 2', ALL]]] }],
  [/^208 DET/, { cap: 'navy', sort: [[/DECAY/, 'knob']] }],
];
// ---- SWITCHBACK's (its panels' names are other cabinets' as well, so they are a list of their own). A jack is round for a voltage or a sound and
// square for a pulse, and its color what it carries: here CARRIES says it of every one
const PULSES = /^(GATE|STRIKE|TRIG|END|CYCLE|COUPLER|STEP|HOLD$|TOP$|CLOCK|RESET|PULSE|STAGE|START|FALLS|POST|COUNT IN|BACK$|OVER|UNDER|FIRST$|BY \d|BOTH|EITHER|ONE$|NEITHER|FLIP|TURN$|THROW|PING|SYNC)/, HEARD = /^(WAVE|WHITE|PINK|RED|SINE|SAW|TRI|TIMBRE|LOW|BAND|HIGH|NOTCH|MIXED|LATE|ODD|EVEN|ALL|OUT|IN|LIN|LEFT|RIGHT|TILTED|CARRIER|TURNS|MIRRORS|SQUEEZE)/;
/** @typedef {[RegExp, string]} Carry */
const moves = (/** @type {Carry[]} */ ...own) => ({ carries: [...own, [/CV|^SYNC/, 'cv'], [PULSES, 'pulse'], [ALL, 'cv']] }), sounds = (/** @type {Carry[]} */ ...own) => ({ carries: [...own, [/CV|^EXP|^LIN \d/, 'cv'], [PULSES, 'pulse'], [HEARD, 'audio'], [ALL, 'cv']] });
const SWITCHBACK = [
  [/^KEYS/, { ...moves(), lamps: [[/^GATE/, 'pulse'], [/^(HARD|PRESS)/, 'volt']] }],
  [/^TOUCH/, { ...moves([/^ALL$/, 'cv']), sort: [[/RATE|COUNT/, 'knob']], lamps: [[/^STAGE \d/, 'stage']] }],
  [/^THE RIDE/, { ...moves(), big: /GRAVITY/, sort: [[/GRAVITY|DRAG|CHAIN/, 'knob']], lamps: [[/^POST \d/, 'pulse']] }],
  [/^TWO SLOPES/, { ...moves([/^WAVE/, 'audio']), signs: [[/^WAVE/, 'tri'], [/^OUT/, 'env']], lamps: [[/^OUT/, 'volt'], [/^END/, 'pulse']], cols: [[['', /A$/]], [['', ALL]]] }],
  [/^SMOOTH/, { ...moves(), lamps: [[/^(SMOOTH|STEPPED)/, 'volt']], cols: [[['', /^(RATE|IN|RATE CV|HOLD|SMOOTH|CYCLE)$/]], [['', ALL]]] }],
  [/^NOISE/, { ...moves([/^(WHITE|PINK|RED)$/, 'audio']), lamps: [[/WANDER|CAUGHT/, 'volt']] }],
  [/^LONG/, { ...moves(), sort: [[/TIMES|SUSTAIN/, 'knob']], signs: [[/^OUT/, 'env']], lamps: [[/^OUT/, 'volt'], [/^TOP/, 'pulse']] }],
  [/^COMPARE/, { ...moves(), lamps: [[/^OVER/, 'pulse'], [/^STAIR/, 'volt']] }], [/^DIVIDE/, { ...moves([/^IN$/, 'pulse']), lamps: [[/^BY/, 'pulse']] }], [/^LOGIC/, { ...moves([ALL, 'pulse']), lamps: [[/BOTH|EITHER|ONE|NEITHER|FLIP/, 'pulse']] }],
  [/^PEAK|^HAND/, { ...moves([/^(FIRST|SECOND|THIRD)$/, 'cv']), lamps: [[/PEAK|MIDDLE|TROUGH|FIRST|SECOND|THIRD/, 'volt']] }], [/^SWITCHES|^NEAREST|^PROCESSOR/, { ...moves() }],
  [/OSC/, { ...sounds(), big: /^(FREQ|TIMBRE)$/, signs: osc }], [/^Q FILTER/, { ...sounds(), big: /^FREQ$/, signs: [[/LOW/, 'low'], [/BAND/, 'band'], [/HIGH/, 'high']] }], [/^SLOPE F/, { ...sounds(), big: /^FREQ$/ }],
  [/^TEN/, { ...sounds() }], [/^BALANCE/, { ...sounds(), big: ALL }], [/^FOUR/, { ...sounds(), sort: [[ALL, 'knob']], lamps: [[/^(LIN|EXP)/, 'open']], cols: [1, 2, 3, 4].map(n => [['', n === 4 ? ALL : new RegExp(n + '$')]]) }], [ALL, sounds()],
];
// a brushed panel wears a colour for what it does: along its top, and on its knobs and sliders
const JOBS = /** @type {[RegExp, string][]} */ ([[/^(1004|1023|1045)/, '#1f5fcc'], [/^(1006|1047)/, '#d3322a'], [/^1005/, '#c2660a'], [/^(1003|1033|1046)/, '#1d8a4e'], [/^(1027|1050)/, '#e08a00'], [/^(1016|1036)/, '#7a3fc4']]);
const job = m => (JOBS.find(x => x[0].test(names(m))) || [0, '#30343b'])[1];
// a rendered cap (ui/kit/parts.js) says what it moves, and two that go together share a colour (WIDTH and PULSE). What none of these names has the module's own
const HUES = /** @type {[RegExp, string][]} */ ([[/^FINE|^LEVEL|^GAIN/, 'white'], [/^(TUNE|RATE|FREQ|CUTOFF|TRANSPOSE)/, 'blue'], [/^WIDTH|^PAN|^SAW PULSE/, 'yellow'], [/^PWM|^RES|^DRIVE/, 'orange'], [/^FM|AMT|^MODULATE/, 'violet'],
  [/^SINE|^LAG|^SPEED|^RELEASE/, 'sky'], [/^TRI|^SUSTAIN/, 'green'], [/^SQUARE|^IN \d/, 'silver'], [/^SAW|^ATTACK/, 'red'], [/^PULSE|^DECAY/, 'yellow'], [/^A\d/, 'red'], [/^B\d/, 'yellow'], [/^[CD]\d/, 'sky']]);
const hue = (m, name) => { const x = HUES.find(q => q[0].test(name)); return x ? C[x[1]] : job(m); };
const EMPTY = {}, base = { cabinet: { cap: 'skirt' }, east: { cap: 'skirt' }, west: { cap: 'dial' }, hundred: { cap: 'black' }, switchback: { cap: 'pale' } };
const names = m => (typeof m === 'string' ? m : (m && m.name) || '');
const styleOf = m => ((/^(west|cabinet|hundred|switchback)/.exec((m && (m.face || m.like)) || '') || ['east'])[0]);
const of = m => { const f = (styleOf(m) === 'switchback' ? SWITCHBACK : FACES).find(x => x[0].test(names(m))); return f ? f[1] : EMPTY; };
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
  if (styleOf(m) === 'switchback') { const c = carries(m, j); return c === 'audio' ? '#ece7da' : c === 'pulse' ? '#d8372a' : '#2b62c9'; }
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
// What each is of. A kind says how what is read becomes light (ui/kit/rack-lamps.js):
//   level   how loud a sound is. CLIP: a mix, which burns white past full scale
//   volt    a voltage: as bright as it is far from nought, amber above it and green below
//   open    how far a gate or an amplifier is open; cut, the same of a filter, by its cutoff
//   pulse   a gate or a clock's pulse: on while it is high, and never too short to be seen
//   stage   the stage a sequencer is on; key, a key is down; set, a switch, lit only while a note sounds
const FILTERS = /^(LADDER|SVF|DIODE|POLES|LOWPASS|HIGHPASS|BANDPASS|BUTTER|ELLIPTIC|PHASER)$/, STEPPED = /^(AND|OR|GREATER|STAGE|GATE|PICK)$/, SLOW = /^(ROW|STEPS|SH|DRIFT|FUNC|LFO|QUANT|VELOCITY|NUMBER|KNOB|SLEW|SMOOTH|FOLLOW)$/;
const HELD = /HOLD|^S AND H|^OFFSETS|^RANDOM$|^1050/; // (what they hold, or move, is a voltage)
const LFOS = /LFO|LOW FREQ|VIBRATO|^GEN [AB]|JOYSTICK|^DIAL|TRAPEZOID$|CRESCENDO|CAPSTAN|^PWM|WAVE POSITION|PINCH/, VOLTS = /^(CONTROL|RANDOM|SEQUENCE)$/;
const MIXES = /MIX|^CP3|^207|^227|^106|^VECTOR|^REGISTERS|^TRACKS|^OUT(PUT)?( \d)?$|^AUX OUT|^MATRIX/, FX = /ECHO|PHASER|DRIVE|SPRING|DELAY|FOLDER|^FOLD|^277|^285|SHIFT|TANK|BUCKETS|THREE (BANDS|PEAKS)|COMB|^905|PREAMP|DIFFUSEURS|^HEAD|WOOD|BODY/;
/** what leaves by jack J, whose node is of TYPE: 'audio', 'cv' or 'pulse' */
function sort(m, j, type) {
  const said = said_(m, j); if (said) return said;
  if (HELD.test(m.name) && carries(m, j) !== 'pulse' && !STEPPED.test(type) && type !== 'NOISE') return 'cv';
  if (LFOS.test(m.name) || m.euro != null && VOLTS.test(m.euro)) return STEPPED.test(type) || PULSE.test(j.name) && !/RANDOM/.test(j.name) ? 'pulse' : 'cv';
  return STEPPED.test(type) ? 'pulse' : SLOW.test(type) ? 'cv' : type === 'VCO' && !PULSE.test(j.name) ? 'audio' : carries(m, j) === 'pulse' && type === 'VCO' ? 'audio' : carries(m, j);
}
const digits = s => (/(\d+)$/.exec(s) || [])[1] || '';
/**
 * The lamps of M, a module of S88Racks.rackOf in GRAPH: [{of, kind, col, at, by, ...}].
 * AT is the outputs it follows, the strongest of them: [{node, port}]. BY is the jack it stands beside, null for the head.
 */
function lamps(m, graph) {
  const nodes = (graph && graph.nodes) || [], wires = (graph && graph.wires) || [], node = id => nodes.find(n => n.id === id) || { type: '', p: {} };
  const mine = new Set(m.nodes || []), type = j => node(j.node).type, f = of(m), list = [];
  const add = (kind, name, at, by, more) => list.push({ of: name, kind, col: LAMP[{ level: 'audio', volt: 'cv', open: 'cv', cut: 'cv', stage: 'pulse', key: 'pulse', set: 'pulse' }[kind] || 'pulse'], at, by: by || null, stage: 0, ...more });
  /** what comes to input I of node ID: the output it is cabled to; [] when nothing is */
  const from = (id, i) => { const ins = (root.S88Micro && root.S88Micro.NODES[node(id).type] || { ins: [] }).ins, w = wires.find(q => q.to === id && (q.in === i || ins[i] && q.in === ins[i][0])); if (!w) return []; const outs = (root.S88Micro.NODES[node(w.from).type] || { outs: [] }).outs, port = typeof w.out === 'number' ? w.out : Math.max(0, outs.findIndex(o => o[0] === w.out)); return [{ node: w.from, port }]; };
  const real = m.jacks.filter(j => j.kind !== 'j'), outs = real.filter(j => j.dir === 'out'), ins = real.filter(j => j.dir === 'in'), spot = j => ({ node: j.node, port: j.port });
  const LIGHT = { audio: 'level', cv: 'volt', pulse: 'pulse' };
  // ---- the switches, and the stages: a lamp each
  for (const [re, kind] of f.lamps || []) if (kind === 'set') for (const k of m.knobs) if (re.test(k.name)) add('set', k.name, [], null, { set: k.value >= 0.5 });
  const stages = outs.filter(j => /^(STAGE|GATE) \d+$/.test(j.name)), run = nodes.find(n => mine.has(n.id) && n.type === 'STEPS'), rows = m.knobs.filter(k => /^A ?\d+$/.test(k.name)).length, rest = outs.filter(j => !stages.includes(j));
  if (stages.length > 2) for (const j of stages) { // (by where its sequencer is: a stage's own jack is nothing until a cord is in it)
    const at = type(j) === 'STAGE' ? from(j.node, 0) : [], own = Number((node(j.node).p || {}).stage), stage = Number(digits(j.name));
    add('stage', 'STAGE ' + stage, at.length ? at : [spot(j)], j, { stage, step: at.length ? own || stage : 0 });
  }
  else if (run && rows > 2) for (let k = 1; k <= rows; ++k) add('stage', 'STAGE ' + k, [{ node: run.id, port: 0 }], null, { stage: k, step: k });
  const staged = list.some(l => l.kind === 'stage');
  if (staged) { const j = rest.find(q => sort(m, q, type(q)) === 'pulse'); if (j && !/^(245|246|248|208|123)/.test(m.name)) add('pulse', j.name, [spot(j)], j); return list; }
  // ---- what the panels of the photographs have
  for (const [re, kind] of f.lamps || []) {
    if (kind === 'set' || kind === 'stage') continue;
    for (const j of kind === 'open' ? ins : outs) if (re.test(j.name)) add(kind, j.name, [{ node: j.node, port: kind === 'open' ? 0 : j.port }], j);
  }
  if (list.length) return list;
  // ---- a keyboard: a key is down, whether or not its gate is cabled
  if (/^KEYS/.test(m.name) && !outs.some(j => /GATE/.test(j.name))) { add('key', 'KEY', [], outs[0]); return list; }
  const gate = outs.find(j => /^GATE/.test(j.name)); if (/^KEY|KEYBOARD|TOUCH|^218|^112|^95[16]/.test(m.name) && gate) { add('key', 'KEY', [], gate); const p = outs.find(j => /PRESSURE|VELOCITY/.test(j.name)); if (p) add('volt', p.name, [spot(p)], p); return list; }
  // ---- a mix: its channels, after their levels, and what leaves it
  if (/^OUT$/.test(m.name) && !outs.length) { add('level', 'OUT', ins.flatMap(j => from(j.node, j.port)), ins[0], { clip: true }); return list; }
  if (MIXES.test(m.name) && !/^POLE/.test(m.name)) {
    const ch = ins.filter(j => !/CV|PAN/.test(j.name) && sort(m, j, '') === 'audio'), numbered = ch.filter(j => /^(IN|CH) \d+$/.test(j.name)), after = numbered.length > 2 && numbered.length < 9 && numbered.every(j => type(j) === 'GAIN');
    if (after) for (const j of numbered) add('level', j.name, [{ node: j.node, port: 0 }], j, { clip: true });
    if (outs.length && outs.length < 3) { const same = outs.length === 2 && /INV/.test(outs[1].name) ? outs.slice(0, 1) : outs; for (const j of same) { const cv = sort(m, j, type(j)) === 'cv'; add(cv ? 'volt' : 'level', j.name, [spot(j)], j, { clip: !cv }); } }
    else if (outs.length) { const cv = sort(m, outs[0], type(outs[0])) === 'cv'; add(cv ? 'volt' : 'level', 'OUT', outs.map(spot), null, { clip: !cv }); }
    else for (const [i, side] of [ch.filter((_, k) => !(k % 2)), ch.filter((_, k) => k % 2)].entries()) if (side.length && ch.length > 2 || side.length) add('level', ch.length === 2 ? side[0].name : ['LEFT', 'RIGHT'][i], side.flatMap(j => from(j.node, j.port)), ch.length === 2 ? side[0] : null, { clip: true });
    if (list.length) return list;
  }
  // ---- a filter's opening, or an amplifier's: what it is told, after its own knob and amounts
  const doors = [], fixed = /FIXED|BANK|ENV/.test(m.name);
  for (const n of nodes) if (mine.has(n.id)) {
    if (n.type === 'LPG') doors.push(['open', from(n.id, 1)]);
    else if (!fixed && FILTERS.test(n.type) && /FILT|^29[1]|^904|LADDER|DIODE|POLE|LPF|HPF|PASS|TIMBRE|^10(06|47)/.test(m.name)) doors.push(['cut', from(n.id, 1)]);
  }
  if (!doors.length && !fixed && /VCA|GATE|AMP|^902|SWELL|TOUCHE|LOUDNESS|VOLUME|^OUTPUT/.test(m.name)) for (const n of nodes) if (mine.has(n.id) && n.type === 'MULT') doors.push(['open', from(n.id, 1)]);
  const known = doors.filter((d, i) => d[1].length && doors.findIndex(q => q[1].length && q[1][0].node === d[1][0].node && q[1][0].port === d[1][0].port) === i), cvs = ins.filter(j => /CV|ACCENT/.test(j.name) && !/RES|Q |MORPH/.test(j.name));
  if (known.length) {
    const few = known.slice(0, 2), sound = outs.filter(j => sort(m, j, type(j)) === 'audio');
    few.forEach(([kind, at], i) => { const by = few.length > 1 ? cvs.find(j => digits(j.name) === String(i + 1)) || cvs[i] : cvs[0]; add(kind, few.length > 1 ? 'OPEN ' + (i + 1) : 'OPEN', at, by); });
    if (few.length < 2 && sound.length) add('level', sound.length > 1 ? 'SIGNAL' : sound[0].name, sound.map(spot), sound.length > 1 ? null : sound[0]);
    else if (few.length > 1) sound.slice(0, 2).forEach(j => add('level', j.name, [spot(j)], j));
    return list;
  }
  // ---- an effect: the sound that comes in, and the sound that goes out
  const heard = ins.filter(j => /^(IN|PUSH|L|R|IN [LR1]|CARRIER|A)$/.test(j.name) && (m.fx || sort(m, j, '') === 'audio'));
  if ((m.fx || m.euro === 'EFFECT' || FX.test(m.name)) && heard.length && outs.length) {
    add('level', heard.length > 1 ? 'IN' : heard[0].name, heard.flatMap(j => from(j.node, j.port)), heard[0], { name: 'IN' });
    const out = outs.filter(j => sort(m, j, type(j)) === 'audio'), all = out.length ? out : outs; add('level', all.length > 1 ? 'OUT' : all[0].name, all.map(spot), all.length > 1 ? null : all[0]); return list;
  }
  // ---- anything else: what leaves it, a lamp for each output of one or two, and one for each kind of many
  if (!outs.length) { const all = ins.length ? ins : []; if (all.length) add('level', 'IN', all.flatMap(j => from(j.node, j.port)), all.length === 1 ? all[0] : null); if (all.length) return list;
    // (knobs alone, wired inside: what they send)
    const sent = wires.filter(w => mine.has(w.from) && !mine.has(w.to)).flatMap(w => from(w.to, w.in)); if (sent.length) add('volt', 'VOLTAGE', sent); return list; }
  if (outs.length < 3 && !/INV/.test(outs[outs.length - 1].name)) for (const j of outs) add(LIGHT[sort(m, j, type(j))], j.name, [spot(j)], j);
  else for (const s of ['audio', 'cv', 'pulse']) {
    const some = outs.filter(j => sort(m, j, type(j)) === s && !/INV/.test(j.name)); if (!some.length || list.length > 1) continue;
    add(LIGHT[s], some.length === 1 ? some[0].name : { audio: 'SIGNAL', cv: 'VOLTAGE', pulse: 'PULSE' }[s], some.map(spot), some.length === 1 ? some[0] : null);
  }
  if (!list.length) add('level', 'SIGNAL', outs.map(spot), null);
  return list;
}
root.S88RackFaces = { job, hue, of, dial, size, tint, capOf, jack, carries, says: said_, signOf, SIGNS, short, lamps, LAMP, sort, styleOf, COLOURS: C };
})(typeof window !== 'undefined' ? window : globalThis);
