// @ts-check
// NEWSPAPER: rules and columns, and no boxes. A line in the color of the kind is over each thing, thick over what is large
// and thin over what is small, and the words are as black as ink. MIT
import { defineTheme } from '../look/theme.js';

export default defineTheme({
  name: 'newspaper', from: 'paper',
  color: {
    ground: '#f4f0e6', surface: '#fcfaf4', well: '#e7e0cf', track: '#d9d0bb', line: '#cbc1aa',
    ink: '#16130e', soft: '#453f34', edge: '#5e5648', focus: '#881b1b', accent: '#881b1b', live: '#c8501e',
    mark: '#f6dcce', good: '#005329', warn: '#6c3a04', bad: '#8a1c1c',
    code: { name: '#0d36b7', keyword: '#690caa', string: '#02522a', number: '#7e2e04', comment: '#484740', method: '#054d65',
      plain: '#484741' },
    own: { nothing: { value: '#5e5648', role: 'fill' } },
    given: 'series',
    series: ['#881b1b', '#23466b', '#8a6410', '#2f6b43', '#7a3f86', '#3d3a35', '#0f7280', '#c36231'],
  },
  type: {
    text: 'Georgia, "Times New Roman", serif', code: '"Courier New", Courier, monospace',
    steps: [11, 12, 14, 18, 24, 32],
    weight: { heading: 700, opens: 700, leaf: 400, note: 400 },
  },
  shape: { corner: 0, edge: 0, lift: 0.1 },
  rules: [
    { set: { fill: 'ground', tint: 1, edge: 'kind', rule: 'top', ruleWidth: 1 } },
    { depth: 1, set: { ruleWidth: 4 } },
    { kind: 'bundle', set: { fill: 'well', rule: 'none' } },
    { kind: 'part', set: { fill: 'surface', over: 'surface' } },
    { state: 'open', set: { fill: 'ground', tint: 1 } },
    { kind: ['file', 'part'], state: 'open', set: { fill: 'surface', edgeWidth: 0 } },
    { state: 'pointed', set: { fill: 'well' } },
    { state: 'chosen', set: { edge: 'ink', edgeWidth: 2 } },
  ],
  modes: { dark: { color: {
    ground: '#14120e', surface: '#1e1b16', well: '#2e2a21', track: '#3d382d', line: '#4a4436',
    ink: '#f6f0e2', soft: '#cfc6b3', edge: '#a89f8c', focus: '#ffb4a8', accent: '#ffb4a8', live: '#ff8a4c',
    mark: '#3d2413', good: '#a5d9b0', warn: '#f0c27e', bad: '#ffb4a8',
    code: { name: '#a3b6ea', keyword: '#d3b2e8', string: '#a6cfae', number: '#e8b896', comment: '#c9c2b2', method: '#9fcbd0',
      plain: '#cbc4b4' },
    own: { nothing: { value: '#a89f8c', role: 'fill' } },
    series: ['#ef8a7c', '#8db9ea', '#d9b85c', '#8ed0a2', '#c495d2', '#b9b2a2', '#6cc5cf', '#e99f65'],
  } } },
});
