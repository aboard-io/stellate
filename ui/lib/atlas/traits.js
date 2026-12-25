// @ts-check
// What the map can show before it hands a place to its editor (docs/ZUI.md, §5). MIT
(function (root) {
'use strict';
/** @typedef {import('./index').LockTraits} LockTraits */
/** @param {number} width @param {number} height @param {LockTraits['scroll']} scroll @param {LockTraits['zoom']} [zoom] @returns {LockTraits} */
const size = (width, height, scroll, zoom = 'none') => ({ width, height, scroll, zoom });
// Forms wrap. Only a surface with meaningful coordinates of its own gets a pinch.
const form = size(640, 520, 'y'), page = size(760, 680, 'y'), desk = size(1080, 640, 'both');
const grid = size(960, 600, 'both', 'both');
/** @param {string} far @param {string} near @param {LockTraits | null} [lock] */
const show = (far, near, lock = null) => ({ far, near, lock });
const api = {
  place: show('Door frame', 'Tool subject and current selection', desk),
  folder: show('Tabbed outline', 'Child marks, names and counts'),
  chapter: show('Folded page', 'Section headings and flowing text', page),
  script: show('Prompt chevron', 'Draft lines and diagnostics', size(960, 680, 'both')),
  command: show('Return hook', 'Arguments, availability and effect on selection', form),
  product: show('Package outline', 'Folders and size by component'),
  file: show('Dog ear', 'Line lengths, symbols and source text', size(960, 680, 'both')),
  symbol: show('Brace pair', 'Declaration and body lines'),
  asset: show('Corner crop', 'Image, dimensions or audio duration', grid),
  component: show('Nested boxes', 'Rendered state and owning file', desk)
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasTraits = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
