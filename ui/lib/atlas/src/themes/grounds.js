// @ts-check
// WHITE AND BLACK: paper on another ground, for those who asked for one of the two by name. MIT
import { defineTheme } from '../look/theme.js';
import { default as paper } from './paper.js';

const { color = {}, rules = [] } = paper, night = paper.modes?.dark, dark = { rules: night?.rules ?? [], color: { ...night?.color, ...(color.kinds && { kinds: color.kinds }) } };
const white = defineTheme({ name: 'white', from: 'paper',
  color: { ground: '#ffffff', surface: '#ffffff', well: '#f1f1ef', soft: '#4a4a44', edge: '#555550',
    line: '#d4d1c7', track: '#d3dadd', mark: '#fff1ca' },
  modes: { dark: { color: dark.color } } });
/** dark by itself, and paper when it is asked to be light */
const black = defineTheme({ name: 'black', from: 'paper', color: dark.color, rules: dark.rules,
  modes: { light: { color, rules } } });
export { white, black };
