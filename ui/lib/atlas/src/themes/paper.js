// @ts-check
// PAPER: a quiet sheet. The ground is warm, the colors of kinds are washes, and only what is open has an edge. It is used
// when no theme is named. MIT
import { defineTheme } from '../look/theme.js';

const BLUE = '#1846c7', VIOLET = '#7b2cbf', GREEN = '#0b6b3a', RUST = '#a33d00', GREY = '#5b5a54', TEAL = '#0f5f7a';

export default defineTheme({
  name: 'paper',
  color: {
    ground: '#f4f3ee', surface: '#ffffff', well: '#e8e6de', track: '#d3dadd', line: '#d4d1c7',
    ink: '#1c1e21', soft: '#4a4a44', edge: '#555550', focus: '#1d5bff',
    accent: '#0f3abb', good: '#03562c', warn: '#713c00', bad: '#8a1c1c', live: '#ff7a1a', mark: '#fff1ca',
    on: { kind: '#ffffff' },
    code: { name: '#113bbc', keyword: '#6d16af', string: '#00572c', number: '#832f00', comment: '#4c4b44',
      method: '#005069', plain: '#4c4b45' },
    given: 'keep',
    kinds: {
      function: BLUE, def: BLUE, section: BLUE, heading: BLUE,
      class: VIOLET, rule: VIOLET, type: VIOLET, 'code-block': VIOLET, object: VIOLET,
      const: GREEN, test: GREEN, list: GREEN, command: RUST, table: RUST, method: TEAL,
      call: GREY, text: GREY, quote: GREY, value: GREY, record: GREY, range: GREY, block: GREY,
    },
    series: ['#7fa6d6', '#e29a72', '#cdb565', '#86bf98', '#c2a9dc', '#d2899f', '#84c7cc', '#bdcb6c'],
    own: {
      'lens-low': { value: '#eef0ef', role: 'fill' }, 'lens-high': { value: '#c2410c', role: 'fill' },
      nothing: { value: '#c9cfd0', role: 'fill' },
    },
  },
  type: {
    text: '"Avenir Next", system-ui, sans-serif',
    code: 'ui-monospace, "SF Mono", Menlo, monospace',
    steps: [11, 12, 14, 17, 21, 26], line: 1.4,
    weight: { heading: 700, opens: 600, leaf: 500, note: 400 }, case: { heading: 'none' }, tracking: { heading: 0 }, cut: true,
  },
  space: { pad: 8, target: 44 },
  shape: { corner: 4, edge: 1, lift: 0.13 },
  open: { at: 200 },
  motion: { fly: 1, open: 1 },
  rules: [
    { set: { fill: 'kind', tint: 1, over: 'ground', edge: 'kind', edgeTint: 0.6 } },
    { kind: ['folder', 'file'], set: { tint: 0.42 } },
    { kind: 'part', set: { over: 'surface', tint: 0.13 } },
    { kind: 'bundle', set: { tint: 0.12 } },
    { state: 'open', set: { tint: 0.16 } },
    { depth: 0, state: 'open', set: { tint: 0 } },
    { kind: 'file', state: 'open', set: { fill: 'surface', tint: 1, edgeWidth: 2, edgeTint: 0.85 } },
    { kind: 'part', state: 'open', set: { tint: 0.035, edgeTint: 0.4 } },
    { state: 'chosen', set: { edge: 'ink', edgeTint: 1, edgeWidth: 3 } },
  ],
  modes: {
    // (for whoever asks for more contrast: white, black, and a line round everything)
    contrast: {
      color: { ground: '#ffffff', well: '#ececec', track: '#d6d6d6', line: '#5c5c5c', ink: '#000000', soft: '#262626',
        edge: '#1a1a1a', focus: '#0037d6', accent: '#0222a5', good: '#00411f', warn: '#572c00', bad: '#760009',
        code: { name: '#0321a4', keyword: '#55008e', string: '#02401f', number: '#652000', comment: '#383731',
          method: '#003c50', plain: '#383732' } },
      rules: [
        { set: { edge: 'ink', edgeTint: 1, edgeWidth: 1 } },
        { state: 'open', set: { edgeWidth: 2 } },
        { state: 'chosen', set: { edgeWidth: 4 } },
      ],
    },
    dark: {
      color: {
        ground: '#000000', surface: '#15171a', well: '#222426', track: '#333638', line: '#494949',
        ink: '#ffffff', soft: '#cccccc', edge: '#aaaaaa', focus: '#80caff',
        accent: '#9dbcff', good: '#8fdcae', warn: '#ffc27a', bad: '#ffb4a9', mark: '#372700',
        on: { kind: '#1c1e21' },
        code: { name: '#a1b4e8', keyword: '#c9a9e5', string: '#9cc3af', number: '#dab097', comment: '#c4c4c1',
          method: '#9ebec9', plain: '#bcbcba' },
      },
      rules: [
        { kind: 'part', set: { tint: 0.34 } },
        { kind: 'part', state: 'open', set: { tint: 0.12 } },
      ],
    },
  },
});
