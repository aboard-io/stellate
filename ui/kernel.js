// Scripts have a silent command page. A lesson already has a room, so its
// own document and commands run there, on a guest of the page's audio context.
(function (root) {
'use strict';
const START_MS = 30000;
/** @param {string} src */
function load(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
}

// Keep the editable song and the bridge in the room. Only reads of the
// shared catalogue may go to the page's command handler.
/** @param {any} web @param {any} guest @param {Set<Function>} status @param {AbortSignal} signal */
function instrument(web, guest, status, signal) {
  const M = root.S88;
  /** @type {Promise<void> | undefined} */ let samples, man;
  return {
    start: web.start, context: web.context, offline: web.offline,
    ready: async () => {}, output: () => guest.node,
    /** @param {string} name @param {Function} fn */
    addEventListener(name, fn) { if (name === 's88status') status.add(fn); },
    /** @param {string} name @param {Function} fn */
    removeEventListener(name, fn) { if (name === 's88status') status.delete(fn); },
    /** @param {string} cmd @param {unknown[]} args */
    async call(cmd, ...args) {
      if (signal.aborted) return null;
      if (cmd === 'listSongs' || cmd === 'listPresets') return web.call(cmd, ...args);
      if (cmd === 'settings') {
        const settings = await guest.call(cmd, args[0] || null);
        return settings && { ...settings, sampleRate: guest.context.sampleRate };
      }
      if (['setSong', 'replaceSong', 'editSong', 'setValues'].includes(cmd)) {
        const tracks = M.song?.tracks || [];
        // The same sampled voices as a library preview, including wind and brass.
        if (!samples && (tracks.some(t => t.mode === 3 || M.needsBanks(t.patch) || M.singerOn(t))
          || (M.song && root.parent.S88Audition?.sampled?.(M.song)))) {
          samples = guest.samples();
        }
        if (!man && tracks.some(t => M.singerOn(t) === 'man')) man = guest.singerMan();
      }
      if (samples) await samples;
      if (man) await man;
      return guest.call(cmd, ...args);
    }
  };
}

function lesson() {
  const up = root.parent, web = up.S88Web;
  const life = new AbortController();
  const { signal } = life;
  const close = () => {
    life.abort();
    root.removeEventListener('pagehide', close);
  };
  root.addEventListener('pagehide', close);
  const failed = () => {
    if (!signal.aborted) up.dispatchEvent(new up.CustomEvent('s88soundfailed', { detail: 'lesson' }));
  };
  const begin = async () => {
    if (up === root) throw new Error(root.S88L10n.t('app-sound-failed'));
    const { packages } = await (await fetch('os/packages.json', { signal })).json();
    // room.html normally aliases the page's commands. Never install a lesson's
    // undo history, transport or command handlers on those shared objects.
    for (const pkg of packages) {
      if (!pkg.lazy) for (const name of pkg.exports) delete root[name];
    }
    delete root.__JUCE__;
    document.body.dataset.studio = '1';
    // (its own commands wait until they are used, as the page's do: their text is the page's)
    await load('later.js');
    const files = root.S88Later.list({ packages });
    root.S88Later.open({ files });
    await load('model.js');
    signal.throwIfAborted();
    if (web?.engine) {
      const status = new Set();
      const guest = await web.engine({
        signal,
        status: (/** @type {any} */ s) => {
          const json = JSON.stringify(s);
          for (const f of status) f(json);
        },
        failed
      });
      if (signal.aborted) { guest.dispose(); signal.throwIfAborted(); }
      guest.node.connect(guest.context.destination);
      // The screen can read the page's waveforms. Only a sampled voice
      // needs a copy in the guest, before its first notes are sent.
      const M = root.S88;
      await up.S88.loadTables(); // (the page has them only when it is at rest)
      signal.throwIfAborted();
      M.samples = up.S88.samples.map((/** @type {any} */ x) => ({ ...x }));
      M.TABLE_ROM = up.S88.TABLE_ROM.slice();
      M.libraryLoaded = true;
      root.S88Web = instrument(web, guest, status, signal);
    } else {
      // Native hosts have no guest API. Keep their browser instrument in
      // this visible room too, without starting the sample banks.
      document.body.dataset.script = '1';
      await load('sound-carry.js');
      await load('status.js');
      await load('web-backend.js');
    }
    await load('song-automation.js');
    await load('bridge.js');
    await Promise.all(files.filter(f => !root.S88Later.waits(f)).map(load));
    signal.throwIfAborted();
    // A demo song would request a drum bank before the lesson was known.
    root.S88.song = root.S88Schema.migrate(root.S88.initSong(1));
    await root.S88App.ready();
    return root;
  };
  const timer = setTimeout(() => { failed(); close(); }, START_MS);
  const ready = Promise.race([begin(), new Promise((_, no) => {
    signal.addEventListener('abort', () => no(new Error(root.S88L10n.t('app-sound-failed'))));
  })]).finally(() => clearTimeout(timer));
  ready.catch(() => { failed(); close(); });
  return { ready, close };
}

/** @param {{ sound?: boolean }} [o] */
const open = (o = {}) => {
  if (o.sound) return lesson();
  const f = document.createElement('iframe');
  f.src = 'script.html'; f.title = 'Song scripts'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.allow = 'autoplay; microphone; midi';
  f.style.cssText = 'position:fixed;left:-3000px;top:0;width:640px;height:400px;border:0;visibility:hidden';
  let gone = false;
  const close = () => { if (gone) return; gone = true; const w = /** @type {any} */ (f.contentWindow); try { if (w && w.S88) w.S88.stop(); } catch (e) { /* (it is going away) */ } f.remove(); };
  /** @type {Promise<any>} */ const ready = new Promise((resolve, reject) => {
    const until = Date.now() + START_MS, stop = (/** @type {string} */ why) => { close(); reject(new Error(why)); };
    const look = () => {
      if (gone) return reject(new Error('It was closed'));
      const w = /** @type {any} */ (f.contentWindow);
      if (w && w.S88ScriptError && root.S88Later?.old) { close(); reject(root.S88Later.newer()); }
      else if (w && w.S88ScriptError) stop('It did not start: ' + w.S88ScriptError);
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
