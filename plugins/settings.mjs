// What the settings of the plug-ins are called, and which there are. The settings themselves come from the app's own descriptions: a
// rack's or a drum machine's panel (S88Hosts.panelParams, S88DrumMachines.params), the song's schema (S88Schema, S88Settings), the Drone
// Lab's controls (S88DroneVoices.control). plugins/bake.mjs makes a host's parameter of each. Here are
// the words a description leaves to its picture (which module a knob is in, what a switch's places are called), what EVERY plug-in has, by
// its place, and LEFT: what is not published, and why. tests/plugin-settings.test.mjs holds one against the other.
/** @typedef {[string,string,string,(string[]|undefined)?]} RackSetting */
/** @typedef {{unit?:string,names?:string[],min?:number,max?:number,show?:[number,number],none?:string}} PatchOptions */
/** @typedef {[string,string,string,PatchOptions?]} PatchSetting */
/** @typedef {[PlugPath,string,string,number[]|string[],(string[]|'keys')?]} WestSetting */
/** @typedef {(v:number)=>number} Conversion */
const ON = ['Off', 'On'];
/** @template T @param {number} count @param {(i:number)=>T|T[]} f @returns {T[]} */
const n = (count, f) => Array.from({ length: count }, (_, i) => i+1).flatMap(f);
/** @param {number} count @param {(i:number)=>RackSetting[]} f */
const rackRows = (count,f) => n(count,f);

// ---- a rack's inputs: [input, module, name, choices]
const FEET = ['Low', '32 ft', '16 ft', '8 ft', '4 ft', '2 ft'], WAVES = ['Triangle', 'Triangle and saw', 'Saw', 'Square', 'Wide pulse', 'Narrow pulse'];
const MOVERS = ['None', ...n(5, i => 'Envelope ' + i), ...n(5, i => 'LFO ' + i), 'Vibrato', ...n(4, i => 'Ramp ' + i), ...n(3, i => 'Track ' + i), 'Lag', 'Key', 'Touch', 'Pressure', 'Wheel', 'Bend', 'Dice', 'Voice'];
const MOVED = ['Nothing', 'Pitch', 'Pitch 1', 'Pitch 2', 'Width 1', 'Width 2', 'Level 1', 'Level 2', 'Noise', 'FM', 'Cutoff', 'Resonance', 'Drive', 'Loudness', 'Pan', 'Detune', 'Glide', 'Vibrato', ...n(5, i => `LFO ${i} speed`), ...n(5, i => `LFO ${i} depth`), ...n(5, i => `Envelope ${i} time`), ...n(5, i => `Envelope ${i} depth`), 'Lag'];
const SHAPES = ['Low, 24 dB', 'Low, 18 dB', 'Low, 12 dB', 'Low, 6 dB', 'High, 18 dB', 'High, 12 dB', 'High, 6 dB', 'Band, 12 dB', 'Band, 6 dB', 'Notch', 'Phase', 'High 12 and low 6', 'High 18 and low 6', 'Notch and low 6', 'Phase and low 6', 'Two poles, low', 'Two poles, notch', 'Two poles, high', 'Two poles, band'];
/** @param {string} g @param {string} w @param {[string,string][]} k @returns {RackSetting[]} */
const contour = (g, w, k) => k.map(([key, word]) => [key, g, w + ' ' + word]);
/** @type {Record<string,RackSetting[]>} */
export const RACKS = {
  silverfish: [],
  walnut: [
    ...rackRows(3, i => [[`wave${i}`, 'Oscillator ' + i, `Oscillator ${i} wave`, i === 3 ? WAVES.map((w, k) => (k === 1 ? 'Falling saw' : w)) : WAVES], [`range${i}`, 'Oscillator ' + i, `Oscillator ${i} octave`, FEET], i === 1 ? ['tune', 'Oscillator 1', 'Tune'] : [`freq${i}`, 'Oscillator ' + i, `Oscillator ${i} tune`], [`on${i}`, 'Oscillator ' + i, `Oscillator ${i} on`, ON], ...(i === 3 ? rackRows(1, () => [['free3', 'Oscillator 3', 'Oscillator 3 free', ON]]) : [])]),
    ['pink', 'Noise', 'Pink noise', ON], ['noise_on', 'Noise', 'Noise on', ON], ['external', 'Feedback', 'External'], ['feedback_on', 'Feedback', 'Feedback on', ON],
    ['keys', 'Filter', 'Filter follows keys', ['0', '1/3', '2/3', '1']], ['attack', 'Filter', 'Filter attack'], ['sustain', 'Filter', 'Filter sustain'],
    ...contour('Loudness', 'Loudness', [['loud_attack', 'attack'], ['loud_decay', 'decay'], ['loud_sustain', 'sustain']]), ['let_go', 'Loudness', 'Let go', ON],
    ['mod_mix', 'Wheel', 'Wheel mix, oscillator 3 to noise'], ['osc_mod', 'Wheel', 'Wheel moves pitch', ON], ['filter_mod', 'Wheel', 'Wheel moves filter', ON], ['volume', 'Out', 'Volume'],
  ],
  quintet: [
    ['saw_a', 'Oscillator A', 'Saw A', ON], ['pulse_a', 'Oscillator A', 'Pulse A', ON], ['sync_a', 'Oscillator A', 'Sync A', ON],
    ['freq_b', 'Oscillator B', 'Frequency B'], ['fine', 'Oscillator B', 'Fine tune B'], ['saw_b', 'Oscillator B', 'Saw B', ON], ['tri_b', 'Oscillator B', 'Triangle B', ON], ['pulse_b', 'Oscillator B', 'Pulse B', ON], ['width_b', 'Oscillator B', 'Width B'], ['low_b', 'Oscillator B', 'Slow B', ON], ['keyed_b', 'Oscillator B', 'B follows keys', ON],
    ['mix_a', 'Mix', 'Oscillator A'], ['noise', 'Mix', 'Noise'],
    ['chip', 'Filter', 'Filter chip', ['Clean', 'Round', 'Sweep', 'Band']], ['shape', 'Filter', 'Filter shape'], ['follow', 'Filter', 'Filter follows keys', ['0', '1/2', '1']], ...contour('Filter', 'Filter', [['attack', 'attack'], ['decay', 'decay'], ['sustain', 'sustain'], ['let_go', 'release']]),
    ...contour('Loudness', 'Loudness', [['loud_attack', 'attack'], ['loud_decay', 'decay'], ['loud_sustain', 'sustain'], ['loud_let_go', 'release']]), ['release', 'Loudness', 'Release on', ON],
    ['poly_freq_a', 'Bending A', 'Bends pitch of A', ON], ['poly_width_a', 'Bending A', 'Bends width of A', ON], ['poly_filter', 'Bending A', 'Bends filter', ON],
    ['lfo_saw', 'Wheel', 'LFO saw', ON], ['lfo_tri', 'Wheel', 'LFO triangle', ON], ['lfo_square', 'Wheel', 'LFO square', ON], ['wheel_mix', 'Wheel', 'Wheel mix, LFO to noise'], ['wheel_freq_a', 'Wheel', 'Wheel moves pitch of A', ON], ['wheel_width_a', 'Wheel', 'Wheel moves width of A', ON], ['wheel_freq_b', 'Wheel', 'Wheel moves pitch of B', ON], ['wheel_width_b', 'Wheel', 'Wheel moves width of B', ON], ['wheel_filter', 'Wheel', 'Wheel moves filter', ON],
    ['unison', 'Five voices', 'Unison', ON], ['spread', 'Five voices', 'Unlike'], ['wide', 'Five voices', 'Apart'], ['volume', 'Out', 'Volume'], ['tune', 'Out', 'Tune'],
  ],
  fieldcase: [
    ['gain', 'Preamp', 'Preamp gain'], ['follow', 'Preamp', 'Follower'], ['ring_a', 'Ring modulator', 'Ring input 1'], ['ring_b', 'Ring modulator', 'Ring input 2'], ['ring_dc', 'Ring modulator', 'Ring passes DC', ON],
    ['fine1', 'Oscillator 1', 'Oscillator 1 fine'], ['fm1_env', 'Oscillator 1', 'Oscillator 1 envelope'], ['fm1_sine', 'Oscillator 1', 'Oscillator 1 sine'], ['low1', 'Oscillator 1', 'Oscillator 1 low', ON],
    ['fine2', 'Oscillator 2', 'Oscillator 2 fine'], ['width2', 'Oscillator 2', 'Oscillator 2 width'], ['fm2_sh', 'Oscillator 2', 'Oscillator 2 sample and hold'], ['fm2_env', 'Oscillator 2', 'Oscillator 2 envelope'], ['fm2_square', 'Oscillator 2', 'Oscillator 2 square'], ['pwm2', 'Oscillator 2', 'Oscillator 2 noise on width'], ['low2', 'Oscillator 2', 'Oscillator 2 low', ON],
    ['fine3', 'Oscillator 3', 'Oscillator 3 fine'], ['width3', 'Oscillator 3', 'Oscillator 3 width'], ['fm3_noise', 'Oscillator 3', 'Oscillator 3 noise'], ['fm3_env', 'Oscillator 3', 'Oscillator 3 envelope'], ['fm3_sine', 'Oscillator 3', 'Oscillator 3 sine'], ['low3', 'Oscillator 3', 'Oscillator 3 low', ON],
    ['fine_cutoff', 'Filter', 'Fine cutoff'], ...[['ring', 'ring'], ['square', 'oscillator 1'], ['pulse', 'oscillator 2'], ['saw', 'oscillator 3'], ['noise', 'noise']].map(/** @returns {RackSetting} */ ([k, w]) => ['vcf_' + k, 'Filter', 'Filter takes ' + w]), ['early', 'Filter', 'Early filter', ON],
    ...contour('Envelopes', 'Envelope', [['attack', 'attack'], ['decay', 'decay'], ['sustain', 'sustain'], ['let_go', 'release']]), ['rise', 'Envelopes', 'Second attack'], ['fall', 'Envelopes', 'Second release'], ['clocked', 'Envelopes', 'Clock opens envelopes', ON], ['start', 'Envelopes', 'Start', ON],
    ['initial', 'Amplifier', 'Amplifier open'], ['vca_vcf', 'Amplifier', 'Amplifier takes filter'], ['vca_ring', 'Amplifier', 'Amplifier takes ring'], ['vca_ar', 'Amplifier', 'Amplifier second envelope'], ['vca_env', 'Amplifier', 'Amplifier envelope'],
    ['mix_vcf', 'Mixer', 'Mixer takes filter'], ['mix_vca', 'Mixer', 'Mixer takes amplifier'], ['pan', 'Mixer', 'Pan'], ['spring_l', 'Mixer', 'Spring left'], ['spring_r', 'Mixer', 'Spring right'],
    ['colour', 'Noise and hold', 'Noise colour'], ['noise', 'Noise and hold', 'Noise'], ['inv_a', 'Noise and hold', 'Inverter 1, volts'], ['inv_b', 'Noise and hold', 'Inverter 1, keys'], ['inv_e', 'Noise and hold', 'Inverter 2, volts'], ['sample', 'Noise and hold', 'Sampled level'],
    ['glide', 'Keys', 'Glide'], ['tune', 'Keys', 'Tune'], ['interval', 'Keys', 'Volts an octave'],
  ],
  orrery: [
    ...rackRows(2, i => [[`freq${i}`, 'Oscillator ' + i, `Oscillator ${i} pitch`], [`fine${i}`, 'Oscillator ' + i, `Oscillator ${i} fine`], ...[['tri', 'triangle'], ['saw', 'saw'], ['pulse', 'pulse']].map(/** @returns {RackSetting} */ ([k, w]) => [String(k) + i, 'Oscillator ' + i, `Oscillator ${i} ${w}`, ON]), [`width${i}`, 'Oscillator ' + i, `Oscillator ${i} width`], [`vol${i}`, 'Oscillator ' + i, `Oscillator ${i} level`]]),
    ['noise', 'Between them', 'Noise'], ['sync_1', 'Between them', 'Sync', ON], ['fm_to', 'Between them', 'FM moves filter', ON], ['stack', 'Between them', 'Stacked voices', ['1', '2', '3', '4', '5', '6']], ['glide', 'Between them', 'Glide'],
    ['chip', 'Filter', 'Filter chip', ['Its own', 'Clean', 'Round']], ['drive', 'Filter', 'Drive'], ['follow', 'Filter', 'Filter follows keys'], ['touch', 'Touch', 'Touch, louder'], ['touch_cut', 'Touch', 'Touch, brighter'], ['spread', 'Twelve voices', 'Unlike'], ['tune', 'Out', 'Tune'], ['volume', 'Out', 'Volume'],
    ...rackRows(5, i => [['delay', 'delay'], ['attack', 'attack'], ['decay', 'decay'], ['sustain', 'sustain'], ['release', 'release'], ['depth', 'depth'], ['loop', 'loop', ON]].map(/** @returns {RackSetting} */ ([k, w, c]) => [`env${i}_${k}`, 'Envelope ' + i, `Envelope ${i} ${w}`, Array.isArray(c) ? c : undefined])),
    ...rackRows(5, i => [[`lfo${i}_rate`, 'LFO ' + i, `LFO ${i} speed`], [`lfo${i}_wave`, 'LFO ' + i, `LFO ${i} wave`, ['Triangle', 'Rising', 'Falling', 'Square', 'Steps', 'Drift']], [`lfo${i}_start`, 'LFO ' + i, `LFO ${i} at each key`, ['Free', 'Again', 'Once']], [`lfo${i}_depth`, 'LFO ' + i, `LFO ${i} depth`]]),
    ['vib_rate', 'Vibrato', 'Vibrato speed'], ['vib', 'Vibrato', 'Vibrato depth'], ...rackRows(4, i => [[`ramp${i}`, 'Ramps', `Ramp ${i} time`]]),
    ...rackRows(3, i => [[`track${i}_from`, 'Track ' + i, `Track ${i} bends`, MOVERS], ...['low', 'low middle', 'middle', 'high middle', 'high'].map(/** @returns {RackSetting} */ (w, k) => [`track${i}_${k + 1}`, 'Track ' + i, `Track ${i} ${w}`])]), ['lag_from', 'Lag', 'Lag slows', MOVERS], ['lag_time', 'Lag', 'Lag time'],
    ...rackRows(20, i => [[`m${i}_from`, 'Route ' + i, `Route ${i} from`, MOVERS], [`m${i}_to`, 'Route ' + i, `Route ${i} to`, MOVED], [`m${i}_amount`, 'Route ' + i, `Route ${i} amount`]]),
  ],
  hundred: [
    ['140clock.run.b', 'Clock', 'Clock', ['Stopped', 'Running']], ['140clock.length.v', 'Clock', 'Gate length'], ['165random.driftby.amt', 'Random', 'Drift'], ['165random.rangeby.amt', 'Random', 'Range'], ['180envelope.f.mode', 'Envelope', 'Envelope mode', ['Once', 'Cycle', 'Hold']],
    ['106mixer.master.v', 'Mixer', 'Master'], ...rackRows(4, i => [[`106mixer.g${i}.amt`, 'Mixer', 'Level ' + i], [`106mixer.p${i}.pan`, 'Mixer', 'Pan ' + i]]), ['123sequencer.seq.count', 'Sequencer', 'Stages'], ...['A', 'B', 'C'].flatMap(r => rackRows(8, i => [[`123sequencer.${r.toLowerCase()}.v${i}`, 'Sequencer row ' + r, `Row ${r} stage ${i}`]])), ['112touch.base.v', 'Touch', 'Base key'],
  ],
};
// ---- the ones a host shows first (a slot of the panel is a knob a sound can be told to move): what they are, where the panel's word is not enough
/** @type {Record<string,Record<number,string[]>>} */
export const FIRST = { orrery: { 4: SHAPES } };
export { ON };

// ---- a modelled instrument's sound: [place in the patch, group, name, { more }]. Ranges and choices are the schema's (S88Settings.how)
/** @param {string} g @param {string} w @returns {[string,string,string][]} */
const T4 = (g, w) => [['a', 'attack'], ['d', 'decay'], ['s', 'sustain'], ['r', 'release']].map(([k, x]) => [String(k), g, w + ' ' + x]);
/** @type {PatchSetting[]} */
export const PATCH = [
  ['ops.0.vel', 'Touch', 'Touch', { unit: '%' }], ['ops.0.fine', 'Touch', 'Fine tune', { min: -100, max: 100, unit: 'cents' }], ['ops.0.keytrack', 'Touch', 'Pitch follows keys', { max: 1, names: ON }],
  ['player', 'Player and body', 'Player', { unit: '%' }], ['handling', 'Player and body', 'Contact noise', { unit: '%' }], ['board', 'Player and body', 'Soundboard', { unit: '%' }], ['sympathy', 'Player and body', 'Open strings', { unit: '%' }], ['hammerNoise', 'Player and body', 'Hammer noise', { unit: '%' }],
  ['micPair', 'Microphones', 'Microphones'], ['micPattern', 'Microphones', 'Microphone pattern', { names: ['Round', 'Heart', 'Figure of eight'] }], ['micHeight', 'Microphones', 'Microphone distance', { show: [12, 102], unit: 'cm' }], ['micLX', 'Microphones', 'Left microphone across', { unit: '%' }], ['micLY', 'Microphones', 'Left microphone along', { unit: '%' }], ['micRX', 'Microphones', 'Right microphone across', { unit: '%' }], ['micRY', 'Microphones', 'Right microphone along', { unit: '%' }],
  ...T4('Envelope', 'Loudness').map(/** @returns {PatchSetting} */ ([k, g, w]) => ['ops.0.env.' + k, g, w, k === 's' ? { unit: '%' } : {}]),
  ['filter', 'Filter', 'Filter type'], ['res', 'Filter', 'Resonance', { show: [0, 100], unit: '%' }], ['fshape', 'Filter', 'Filter shape', { show: [0, 100], unit: '%' }], ['keytrack', 'Filter', 'Filter follows keys', { unit: '%' }], ['fenv', 'Filter', 'Filter envelope', { show: [-100, 100], unit: '%' }], ...T4('Filter', 'Filter').map(/** @returns {PatchSetting} */ ([k, g, w]) => ['menv.' + k, g, w, k === 's' ? { unit: '%' } : {}]), ['ops.0.bend', 'Filter', 'Pitch envelope', { unit: '%' }],
  ['filter2', 'Second filter', 'Second filter type'], ['cut2', 'Second filter', 'Second cutoff', { show: [0, 100], unit: '%' }], ['res2', 'Second filter', 'Second resonance', { show: [0, 100], unit: '%' }], ['fshape2', 'Second filter', 'Second filter shape', { show: [0, 100], unit: '%' }], ['fenv2', 'Second filter', 'Second filter envelope', { show: [-100, 100], unit: '%' }], ['push', 'Second filter', 'Push into drive', { unit: 'dB' }],
  ['drive', 'Drive and wear', 'Drive', { show: [0, 100], unit: '%' }], ['grit', 'Drive and wear', 'Grit', { show: [0, 100], unit: '%' }], ['crush', 'Drive and wear', 'Crush', { unit: '%' }], ['bits', 'Drive and wear', 'Bits', { unit: 'bits' }], ['rate', 'Drive and wear', 'Converter speed', { names: ['Full', '32 kHz', '22 kHz', '11 kHz'] }], ['law', 'Drive and wear', 'Converter word', { names: ['Linear', 'Companded'] }], ['age', 'Drive and wear', 'Age', { show: [0, 100], unit: '%' }], ['slop', 'Drive and wear', 'Unlike', { unit: '%' }],
  ['glide', 'Notes', 'Glide'], ['glideMode', 'Notes', 'When it glides'], ['voices', 'Notes', 'Most notes at once', { none: 'All' }], ['priority', 'Notes', 'Which key wins'], ['again', 'Notes', 'Starts again'], ['keep', 'Notes', 'Keeps its charge'], ['width', 'Notes', 'Width', { unit: '%' }], ['panMode', 'Notes', 'Spread'],
];
/** an LFO that some preset uses, and how far a route goes */
/** @type {[string,string,{unit?:string,names?:'divs'}?][]} */
export const LFO = [['rate', 'speed'], ['div', 'in time', { names: 'divs' }], ['shape', 'shape'], ['delay', 'delay'], ['depth', 'depth', { unit: '%' }], ['phase', 'phase', { unit: '\u00b0' }], ['glide', 'smoothness', { unit: '%' }], ['retrig', 'starts again'], ['uni', 'one way']];

// ---- the West Distributor's: [place, group, name, range, choices]
/** @returns {WestSetting[]} */
export function west() {
  const V = [0, 1, 2, 3], say = (/** @type {number} */ c) => 'Channel ' + (c + 1), IN = [['sine', 'fold', 'FM'], ['wave A', 'wave B', 'ring'], ['strike', 'ping', 'resonance'], ['noise', 'low wave', 'stored note']], OUT = ['A', 'B', 'C', 'D', 'E'];
  return [
    ...V.flatMap(/** @returns {WestSetting[]} */ c => [...(IN[c] || []).flatMap(/** @returns {WestSetting[]} */ (w, k) => (c === 0 && k > 0 ? [] : [[['mixer', c, k], say(c), say(c) + ' ' + w, [0, 1]]])), ...(IN[c] || []).map(/** @returns {WestSetting} */ (w, k) => [['inputMute', c, k], say(c), `${say(c)} ${w} muted`, [0, 1], ON]),
      [['compass', c, 'x'], say(c), say(c) + ' across', [-1, 1]], [['compass', c, 'y'], say(c), say(c) + ' along', [-1, 1]], ...OUT.map(/** @returns {WestSetting} */ (o, k) => [['vsKnobs', c, k], say(c), `${say(c)} dial ${o}`, [0, 1]]), ...OUT.map(/** @returns {WestSetting} */ (o, k) => [['matrixBias', c, k], say(c), `${say(c)} always to ${o}`, [0, 1]])]),
    [['rootMidi'], 'Notes', 'Root key', [24, 72], 'keys'], [['scale'], 'Notes', 'Scale', ['PENT', 'JUST', 'DOR', 'LYD', 'CHR'], ['Pentatonic', 'Just', 'Dorian', 'Lydian', 'Chromatic']], [['running'], 'Notes', 'Dials turn', [0, 1], ON],
  ];
}

// ---- the Drone Lab's: what its LFOs can move (S88DroneVoices.control says all of it), and what a hand alone sets
/** @type {(d:{metres:Conversion,turnSecs:Conversion,ticks:Conversion})=>Record<string,[string,Conversion]>} */
export const LOGS = D => { const sec = (/** @type {number} */ v) => 1 / (0.02 * 2 ** (v / 127 * 12)); return { 'delay.time': ['s', v => 0.02 * 300 ** (v / 100)], fall: ['s', v => 0.02 * 300 ** (v / 100)], size: ['m', D.metres], period: ['s', D.turnSecs], rate: ['Hz', v => 1 / sec(v)], 'pulse.rate': ['/min', D.ticks], 'orbit.speed': ['x', v => 2 ** ((v - 50) / 12.5)] }; };
/** @type {[string,string][]} */
export const DRONE_FIRST = [['drive', 'Drive'], ['space', 'Space'], ['level', 'Level'], ['feed', 'Feedback'], ['glide', 'Glide'], ['spread', 'Spread'], ...n(4, /** @returns {[string,string][]} */ i => [[`v${i}.level`, 'Voice ' + i]]), ['orbit.speed', 'Orbit speed']];

// =============================================================================== what there is
/** the places of the numbers, switches and choices under X, as text @param {unknown} x @param {string} [at] @returns {string[]} */
export const leaves = (x, at = '') => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => leaves(v, at ? at + '.' + k : k)) : [at]);
/** what a parameter covers: the panel's name for it, or its places in the song */
/** @type {(p:PlugParam)=>string[]} */
export const covers = p => (p.key ? [p.key] : p.sets.map(s => [...(s.sub ? [] : s.path), ...(s.sub || [])].map(k => (k && typeof k === 'object' ? k.id : k)).join('.')));

// =============================================================================== what is not published, and why. First the kind or the plug-in, then which
/** @type {[string,RegExp,string][]} */
export const LEFT = [
  ['west', /^leads\./, 'the cords: a patch, kept in the state'],
  ['west', /^(preset|power|version)$/, 'which patch it began from, and whether it plays: a note and Stop say that'],
  ['drone', /^(preset|stops\.|travel|secs|weight)/, 'where the drone travels to, and how slowly it changes: a movement of its own that would fight a host\'s'],
  ['drone', /^(ties|wires|routes|arrange)\b/, 'the lines of the circle, the way through the effects and what each LFO moves: a patch, kept in the state'],
  ['drone', /^inserts\.\d+\.(type|gear|id|mode)$/, 'which effect is in a place: a patch, kept in the state'],
  ['drone', /^lfos\.\d+\.(wheel|over|under)$/, 'a wheel connection and its gear ratio replace the LFO clock together and stay with the patch'],
  ['drone', /^lfos\.\d+\.table$/, 'which drawing an LFO follows: a drawn curve, kept in the state'],
  ['model', /^(name|algo|ops\.0\.type|ops\.0\.wave|ops\.[1-3]\.|mod\.\d+\.(src|dst|via)|paths|material|opLinks|trackIn|drv|chip|speech|rack|strip)/, 'what the instrument is and how it is joined: the preset\'s, kept in the state'],
  ['model', /^(level|gain|ops\.0\.level)$/, 'the presets\' loudness made alike: Level is the setting'],
  ['model', /^(note|choke|accent)$/, 'for a drum pad or a written accent: a host\'s notes have neither'],
  ['model', /^lfo\.\d\.(steps|table|pos|posY|posZ|sync)/, 'a drawn curve, kept in the state'],
  ['stellate-winds', /^mode$/, 'a wind blows one note at a time (plugins/catalog.json: without)'],
  ['drums', /^TIME\./, 'the machine\'s own clock: a host plays the notes'],
  ['hundred', /^(165random\.rangeby\.amt|112touch\.base\.v)$/, 'no cord comes from them in any preset, so they move nothing'],
];
