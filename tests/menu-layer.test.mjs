// A menu is seen in every view: nothing that fills the window lies over it, and no view gives it a layer of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const ui = new URL('../ui/', import.meta.url);
const read = (/** @type {string} */ path) => readFileSync(new URL(path, ui), 'utf8');
/** @param {string} text @param {RegExp} which */
const layers = (text, which) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, name = '']) => which.test(name.trim()))
  .flatMap(([, name = '', body = '']) => [...body.matchAll(/z-index:\s*(\d+)/g)].map(z => ({name: String(name).trim(), z: Number(z[1])})));

test('a menu lies over the views that fill the window, the windows and the dialogs', () => {
  const [menu] = layers(read('kit/plain.css'), /\.pl-pop$/);
  assert.ok(menu, 'a menu has a layer');
  const views = layers(read('surface.css'), /-inside /);
  assert.ok(views.length >= 3, 'Room, Canvas and Notation');
  const over = [...views, ...layers(read('kit/window.css'), /./), ...layers(read('room.css'), /popover-backdrop|raw-modal/)];
  for (const {name, z} of over) assert.ok(z < menu.z, name + ' ' + z + ' is under ' + menu.z);
  const [hint] = layers(read('kit/hint.css'), /./);
  assert.ok(hint && hint.z > menu.z, 'a hint can be read over a menu');
});

test('no view has a menu layer of its own', () => {
  const own = readdirSync(ui, {recursive: true}).map(String).filter(path => path.endsWith('.css')).filter(path => !/^(lib|docs)\//.test(path) && path !== 'kit/plain.css')
    .flatMap(path => layers(read(path), /-inside .*\.pl-pop$/).map(x => path + ' ' + x.name));
  assert.deepEqual(own, []);
});
