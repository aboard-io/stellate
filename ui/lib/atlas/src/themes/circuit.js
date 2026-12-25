// @ts-check
// CIRCUIT: a green board. Every thing is a chip on it, edged in the color of its kind, and in copper when it has none.
// In a light window it is the drawing of the board. MIT
import { defineTheme } from '../look/theme.js';

export default defineTheme({
  name: 'circuit', from: 'black',
  color: {
    ground: '#06281c', surface: '#0a3425', well: '#0f4633', track: '#1b5a43', line: '#1f5e47',
    ink: '#effff6', soft: '#bfe5d3', edge: '#7fae98', focus: '#ffd75e', accent: '#ffd75e', live: '#ff8a3c', mark: '#493c00',
    good: '#8ff0b0', warn: '#ffcf70', bad: '#fdc3b8',
    code: { name: '#8be0ff', keyword: '#d7c9fd', string: '#a6f0a0', number: '#ffc58f', comment: '#b2d9c7', method: '#7fe6d8',
      plain: '#c4dccf' },
    given: 'series',
    series: ['#ffd75e', '#6fd3ff', '#ff9f8a', '#bca7f4', '#8fe58a', '#f7a8dc', '#69e9d8', '#d9c4a0'],
    own: { nothing: { value: '#d99a4e', role: 'fill' } },
  },
  type: {
    text: '"DIN Alternate", "Avenir Next Condensed", "Roboto Condensed", system-ui, sans-serif',
    weight: { heading: 700, opens: 700, leaf: 700, note: 400 },
  },
  shape: { corner: 2, edge: 1, lift: 0.2 },
  rules: [
    { set: { fill: 'kind', tint: 0.12, over: 'surface', edge: 'kind', edgeTint: 0.6, edgeWidth: 1 } },
    { kind: 'folder', set: { tint: 0.09, edgeTint: 1 } },
    { depth: 1, set: { edgeWidth: 2 } },
    { kind: 'bundle', set: { tint: 0.08, edgeWidth: 0 } },
    { kind: 'part', set: { tint: 0.16, edgeWidth: 0 } },
    { state: 'open', set: { fill: 'surface', tint: 1 } },
    { depth: 0, state: 'open', set: { fill: 'ground' } },
    { kind: 'folder', state: 'open', depth: [2, 9], set: { fill: 'well' } },
    { kind: 'file', state: 'open', set: { fill: 'ground', edge: 'kind', edgeTint: 0.8, edgeWidth: 2 } },
    { kind: 'part', state: 'open', set: { fill: 'kind', tint: 0.06, over: 'ground' } },
    { state: 'chosen', set: { edge: 'accent', edgeTint: 1, edgeWidth: 3 } },
  ],
  modes: { light: { color: {
    ground: '#e9f3ed', surface: '#ffffff', well: '#d6e8de', track: '#c1d9cc', line: '#b7d1c4',
    ink: '#06281c', soft: '#2b4f3f', edge: '#4d7463', focus: '#7a4a00', accent: '#6a4000', live: '#ef6c1a', mark: '#fff0a8',
    good: '#00542b', warn: '#6a4000', bad: '#8a1c1c',
    code: { name: '#00496b', keyword: '#4a2f9c', string: '#145214', number: '#7a2f00', comment: '#374e42', method: '#004f4a',
      plain: '#374e42' },
    series: ['#b07a00', '#0077a8', '#c2452b', '#6f52c4', '#23801e', '#b23a86', '#178d7f', '#7d6a4a'],
    own: { nothing: { value: '#9a6120', role: 'fill' } },
  } } },
});
