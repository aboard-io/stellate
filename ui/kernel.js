// The song's commands on a page of their own (ui/script.html), hidden: no screen, a song of its own, so nothing done there
// changes the open song. One page runs every script (ui/song-runner.js); a lesson or a loop opens one of its own,
// plays it, and closes it when it is left. Defines window.S88Kernel.
//   const k = S88Kernel.open({ sound: true }); const w = await k.ready;     w.S88App, w.S88C.exec, w.S88 (the song)
//   k.close()
(function (root) {
'use strict';
const START_MS = 30000;
/** sound: it will be played, so the samples and tables stream in too @param {{ sound?: boolean }} [o] */
const open = (o = {}) => {
  const f = document.createElement('iframe');
  f.src = 'script.html' + (o.sound ? '?sound' : ''); f.title = 'Song scripts'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.allow = 'autoplay; microphone; midi';
  f.style.cssText = 'position:fixed;left:-3000px;top:0;width:640px;height:400px;border:0;visibility:hidden';
  let gone = false;
  const close = () => { if (gone) return; gone = true; const w = /** @type {any} */ (f.contentWindow); try { if (w && w.S88) w.S88.stop(); } catch (e) { /* (it is going away) */ } f.remove(); };
  /** @type {Promise<any>} */ const ready = new Promise((resolve, reject) => {
    const until = Date.now() + START_MS, stop = (/** @type {string} */ why) => { close(); reject(new Error(why)); };
    const look = () => {
      if (gone) return reject(new Error('It was closed'));
      const w = /** @type {any} */ (f.contentWindow);
      if (w && w.S88ScriptError) stop('It did not start: ' + w.S88ScriptError);
      else if (w && w.S88ScriptReady) resolve(w);
      else if (Date.now() > until) stop('It did not start in ' + START_MS / 1000 + ' seconds');
      else setTimeout(look, 30);
    };
    document.body.appendChild(f); look();
  });
  ready.catch(() => {});
  return { ready, close, frame: f };
};
root.S88Kernel = { open };
})(window);
