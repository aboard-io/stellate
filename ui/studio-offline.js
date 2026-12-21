// The Studio offline: the service worker (sw.js) keeps every file, at a site of its own. Not in the plugin, and not in a
// frame, whose page keeps its own. docs/IPHONE.md, "The home-screen way".
(function () {
'use strict';
const M = window.S88, build = document.documentElement.dataset.build;

/** Ask for the offline copy once the page is up: the install fetches the whole catalogue, so the sounds go first. */
async function installOffline() {
  const workers = navigator.serviceWorker;
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (window.__JUCE__ || window.top !== window || !workers || !(location.protocol === 'https:' || local)) return;
  if (build !== 'dev') {
    // A newer release has taken over: this page is still the old one until it is opened again. The song is kept.
    workers.addEventListener('message', e => {
      if (e.source !== workers.controller || !e.data || e.data.type !== 'stellate.build' || e.data.version === build) return;
      document.title = 'STELLATE 88 · Update ready';
      /** @type {any} */ (window).S88SplHome.toast('Update ready. Reload to use it.');
    });
    const ask = () => workers.controller && workers.controller.postMessage('stellate.build');
    workers.addEventListener('controllerchange', ask);
    ask();
  }
  try {
    await M.ready;
    if (window.S88Web && window.S88Web.banks) await window.S88Web.banks();
    await workers.register('sw.js?editor=1', { updateViaCache: 'none' });
  } catch (e) {
    console.info('STELLATE 88: no offline copy here (' + (e && e.message || e) + ')');
  }
}

installOffline();
})();
