// Fixed lists: the parameters an automation lane can move, and the built-in tunings.

export const AUTO_PARAMS = [
  { id: 'cutoff', label: 'Cutoff', lo: 0, hi: 127, paramKey: 'cutoff', cat: 'Filter', icon: '🎛', cc: 'CC 74', padPath: ['filter', 'cutoff'] },
  { id: 'res', label: 'Resonance', lo: 0, hi: 127, paramKey: 'res', cat: 'Filter', icon: '〜', cc: 'CC 71', padPath: ['filter', 'res'] },
  { id: 'drive', label: 'Drive', lo: 0, hi: 100, paramKey: 'drive', cat: 'Filter', icon: '🔥', cc: 'CC 18', padPath: ['drive'] },
  { id: 'grit', label: 'Grit', lo: 0, hi: 100, paramKey: 'grit', cat: 'Filter', icon: '▒', cc: 'CC 19', padPath: ['grit'] },
  { id: 'level', label: 'Level', lo: 0, hi: 100, paramKey: 'level', cat: 'Mix', icon: '🎚', cc: 'CC 7', padPath: ['gain'] },
  { id: 'pan', label: 'Pan', lo: -100, hi: 100, paramKey: 'pan', cat: 'Mix', icon: '↔', cc: 'CC 10', padPath: ['pan'] },
  { id: 'width', label: 'Width', lo: 0, hi: 100, paramKey: 'width', cat: 'Mix', icon: '⇔', cc: 'CC 93', padPath: ['width'] },
  { id: 'decay', label: 'Decay', lo: 0, hi: 127, paramKey: 'decay', cat: 'Tone', icon: '📉', cc: 'CC 75', padPath: ['env', 'd'] },
  { id: 'pitch', label: 'Tune / Pitch', lo: -24, hi: 24, paramKey: 'pitch', cat: 'Tone', icon: '♪', cc: 'CC 24', padPath: ['tune'] },
  { id: 'eqLow', label: 'EQ Low', lo: 0, hi: 127, paramKey: 'eqLow', cat: 'Tone', icon: '▁', cc: 'CC 20' },
  { id: 'eqMid', label: 'EQ Mid', lo: 0, hi: 127, paramKey: 'eqMid', cat: 'Tone', icon: '▄', cc: 'CC 21' },
  { id: 'eqHigh', label: 'EQ High', lo: 0, hi: 127, paramKey: 'eqHigh', cat: 'Tone', icon: '█', cc: 'CC 22' },
  { id: 'sendA', label: 'Send A (Rev)', lo: 0, hi: 100, paramKey: 'send0', cat: 'FX Sends', icon: '⚡', cc: 'CC 91' },
  { id: 'sendB', label: 'Send B (Dly)', lo: 0, hi: 100, paramKey: 'send1', cat: 'FX Sends', icon: '◎', cc: 'CC 92' },
  { id: 'sendC', label: 'Send C (Aux)', lo: 0, hi: 100, paramKey: 'send2', cat: 'FX Sends', icon: '✦', cc: 'CC 94' },
  // Physical Modeling & 3D Wavecube Expression Lanes
  { id: 'n9_matter', label: 'Pos / Stops / Cube X',      lo: 0, hi: 127, paramKey: 'posY', cat: 'Expression', icon: '◆', cc: 'CC 23', opPath: ['ops', 0, 'posY'], padPath: ['ops', 0, 'posY'] },
  { id: 'n9_drive',  label: 'Bow / Snare / Cube Y',      lo: 0, hi: 127, paramKey: 'posZ', cat: 'Expression', icon: '◈', cc: 'CC 25', opPath: ['ops', 0, 'posZ'], padPath: ['ops', 0, 'posZ'] },
  { id: 'n9_unison', label: 'Open / Vibrato / Cube Z',   lo: 0, hi: 100, paramKey: 'damp', cat: 'Expression', icon: '◎', cc: 'CC 26', opPath: ['ops', 0, 'damp'], padPath: ['ops', 0, 'damp'] },
  { id: 'n9_strike', label: 'Stick / Chiff / Attack',    lo: 0, hi: 100, paramKey: 'snap', cat: 'Expression', icon: '⚡', cc: 'CC 27', opPath: ['ops', 0, 'snap'], padPath: ['ops', 0, 'snap'] },
  { id: 'n9_bright', label: 'Swell / Brightness',        lo: 0, hi: 100, paramKey: 'cons', cat: 'Expression', icon: '☀', cc: 'CC 11', opPath: ['ops', 0, 'cons'], padPath: ['ops', 0, 'cons'] },
  { id: 'n9_space',  label: 'Room / Hall / Leslie',      lo: 0, hi: 100, paramKey: 'breath', cat: 'Expression', icon: '∿', cc: 'CC 28', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

// Unified Built-in Tunings (13 temperaments & world scales, no external file needed)
export const BUILT_IN_TUNINGS = (() => {
  const tw = (name, c) => ({ name, t: { name, scale: c.slice(1).concat(1200), keyed: 1 } });
  const edo = n => ({ name: n + ' EQUAL', t: { name: n + ' EQUAL', scale: Array.from({ length: n }, (_, i) => Math.round(1200 * (i + 1) / n * 1000) / 1000), root: 60 } });
  return [
    { name: 'EQUAL', t: null },
    tw('JUST', [0, 111.731, 203.91, 315.641, 386.314, 498.045, 590.224, 701.955, 813.686, 884.359, 1017.596, 1088.269]),
    tw('PYTHAGOREAN', [0, 113.685, 203.91, 294.135, 407.82, 498.045, 611.73, 701.955, 792.18, 905.865, 996.09, 1109.775]),
    tw('MEANTONE', [0, 76.049, 193.157, 310.265, 386.314, 503.422, 579.471, 696.578, 772.627, 889.735, 1006.843, 1082.892]),
    edo(19),
    edo(24),
    tw('RAST', [0, 100, 200, 300, 350, 500, 600, 700, 800, 900, 1000, 1050]),
    tw('BAYATI', [0, 100, 150, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('SHUR', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('HOMAYUN', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('CHAHARGAH', [0, 150, 200, 300, 400, 500, 600, 700, 850, 900, 1000, 1100]),
    { name: 'SLENDRO', t: { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], map: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5], size: 12, octave: 5, keyed: 1 } },
    { name: 'PELOG', t: { name: 'PELOG', scale: [120, 270, 540, 670, 785, 950, 1200], map: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], size: 12, octave: 7, keyed: 1 } },
  ];
})();
