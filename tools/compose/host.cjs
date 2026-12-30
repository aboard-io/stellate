'use strict';

// The headless app installs its globals at boot. Keep that contract local to these desks.
/** @param {unknown} value @returns {value is DeskHost} */
function booted(value) {
  return !!value && typeof value === 'object' && 'S88' in value && 'S88App' in value && 'S88Host' in value;
}

function deskHost() {
  if (!booted(window)) throw Error('The headless app has not started');
  return window;
}
module.exports = { deskHost };
