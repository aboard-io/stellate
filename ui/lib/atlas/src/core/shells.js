// @ts-check
// THE THREE SHELLS that come with the library. They are only data, over one tree and one state. A product may write its own,
// or use one of these and never load the others. MIT
import { defineShell } from './shell.js';

const map = defineShell({
  name: 'map',
  about: 'One zooming map. An opened place grows from where it stands, and has all of the window under the bar.',
  area: ['bar', 'main'],
  columns: ['*'],
  rows: ['auto', '*'],
  regions: { bar: { view: 'bar', head: false }, main: { shows: '', view: 'map' } },
  layers: {
    lock: { over: 'main', size: 'all', from: 'place' },
    dialog: { over: 'window', size: 'body', shade: true, outside: 'close' },
  },
  routes: [{ is: 'form', to: 'dialog' }, { to: 'lock' }],
});

const classic = defineShell({
  name: 'classic',
  about: 'A bar, a list of all there is, and what is open beside it. Tools stand beside it, and forms over it.',
  area: ['bar  bar', 'side main'],
  columns: [272, '*'],
  rows: ['auto', '*'],
  regions: {
    bar: { view: 'bar', head: false },
    side: { shows: '', view: 'list', drag: true, folds: true, key: 'L' },
    main: { shows: '' },
  },
  layers: {
    pane: { over: 'main', size: 'half', side: 'end', holds: 2 },
    dialog: { over: 'window', size: 'body', shade: true, outside: 'close' },
  },
  routes: [{ is: 'form', to: 'dialog' }, { is: 'tool', to: 'pane' }, { to: 'main' }],
  narrow: [{ under: 860, fold: ['side'] }],
});

const phone = defineShell({
  name: 'phone',
  about: 'A list, and one place at a time over it, under one bar.',
  area: ['bar', 'main'],
  columns: ['*'],
  rows: ['auto', '*'],
  regions: { bar: { view: 'bar', head: false }, main: { shows: '', view: 'list' } },
  layers: {
    screen: { over: 'main', size: 'all', from: 'end' },
    sheet: { over: 'window', size: 'body', shade: true, outside: 'close' },
  },
  routes: [{ is: 'form', to: 'sheet' }, { to: 'screen' }],
});
export { classic, map, phone };
