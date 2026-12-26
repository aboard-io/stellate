// @ts-check
// STORYBOOK: large round letters on crayon colors. Every thing is a flat patch of the color of its kind with wide corners,
// and there is no line but round what is chosen. MIT
import { defineTheme } from '../look/theme.js';

export default defineTheme({
  name: 'storybook', from: 'paper',
  color: {
    ground: '#fdf1d8', surface: '#fffbf2', well: '#f8e3b8', track: '#efd49d', line: '#e8cd97',
    ink: '#2b1d3a', soft: '#443352', edge: '#7a6290', focus: '#a3221a', accent: '#911a15', live: '#ff7b3d',
    mark: '#ffe9c2',
    code: { name: '#113bbc', keyword: '#6c13ad', string: '#00562b', number: '#832f00', comment: '#4b4a43', method: '#005069',
      plain: '#4b4a44' },
    own: { nothing: { value: '#f3dfb4', role: 'fill' } },
    given: 'series',
    series: ['#ffb28f', '#a9cdf7', '#c3e07f', '#fee59f', '#dcabe3', '#8fdcc8', '#f09db2', '#d9c3a5'],
  },
  type: {
    text: '"Chalkboard SE", "Comic Neue", ui-rounded, system-ui, sans-serif',
    steps: [14, 15, 17, 21, 26, 33],
    weight: { heading: 700, opens: 700, leaf: 400, note: 400 },
  },
  space: { pad: 14 },
  shape: { corner: 16, edge: 2, lift: 0.16 },
  open: { at: 240 },
  motion: { fly: 1.4 },
  rules: [
    { set: { fill: 'kind', tint: 1, edgeWidth: 0 } },
    { kind: 'folder', set: { tint: 1 } },
    { kind: 'file', set: { tint: 0.75 } },
    { kind: 'part', set: { tint: 0.22 } },
    { kind: 'bundle', set: { tint: 0.3 } },
    { state: 'open', set: { tint: 0.3 } },
    { depth: 0, state: 'open', set: { tint: 0 } },
    { kind: 'file', state: 'open', set: { fill: 'surface', tint: 1, edgeWidth: 0 } },
    { kind: 'part', state: 'open', set: { fill: 'kind', tint: 0.08 } },
    { state: 'chosen', set: { edge: 'ink', edgeWidth: 3 } },
  ],
  modes: { dark: { color: {
    ground: '#1d1430', surface: '#291e40', well: '#3a2c59', track: '#4b3b70', line: '#4b3b70',
    ink: '#fff4dc', soft: '#dccff0', edge: '#a994c4', focus: '#ffd166', accent: '#ffd166', live: '#ff8a4c', mark: '#4a3600',
    good: '#a5e8b8', warn: '#ffd08a', bad: '#ffbdb0',
    code: { name: '#b3cbff', keyword: '#e3bfff', string: '#b0e6bd', number: '#ffc79a', comment: '#d3c8e2', method: '#a3e4e6',
      plain: '#ddd5e6' },
    own: { nothing: { value: '#46386a', role: 'fill' } },
    series: ['#7a3216', '#274d85', '#354c09', '#6b5000', '#6a3474', '#085447', '#88314b', '#584734'],
  }, rules: [
    // (a little of a warm color on this ground is a grey, so what is open goes by its depth here)
    { state: 'open', set: { fill: 'surface', tint: 1 } },
    { depth: 0, state: 'open', set: { fill: 'ground' } },
    { depth: [2, 9], state: 'open', set: { fill: 'well', tint: 0.6 } },
    { kind: 'file', state: 'open', set: { fill: 'ground', tint: 1 } },
    { kind: 'part', state: 'open', set: { fill: 'surface', tint: 1 } },
  ] } },
});
