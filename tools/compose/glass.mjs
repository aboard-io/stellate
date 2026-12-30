// The gesture harness installs constructors and scripts dynamically on the VM window.
import { glass } from '../../tests/gestures/glass.mjs';

/** @param {unknown} value @returns {value is GlassPage} */
function isPage(value) {
  if (!value || typeof value !== 'object' || !('win' in value) || !('doc' in value)
    || !('root' in value) || !('hand' in value) || typeof value.hand !== 'function') return false;
  const w = value.win;
  return !!w && typeof w === 'object' && 'document' in w && w.document === value.doc
    && 'Node' in w && typeof w.Node === 'function' && 'HTMLElement' in w && 'Event' in w;
}

/** @param {object} more */
export function deskGlass(more) {
  /** @type {unknown} */
  const page = glass([], more);
  if (!isPage(page)) throw Error('Missing gesture harness');
  return page;
}
