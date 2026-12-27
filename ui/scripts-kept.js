// The scripts kept as your own, in this browser: their names are listed with the library's (ui/browse.js), and the room of
// scripts (ui/room-script.js) reads and writes them. Defines S88Scripts: all(), get(name), keep(name, src), drop(name), and
// read(key), write(key, value) for what else is kept beside them.
(function (root) {
'use strict';
const MINE = 's88.scripts';
const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
root.S88Scripts = {
  read, write,
  all: () => Object.keys(read(MINE)).sort(),
  get: n => read(MINE)[n],
  keep(n, src) {
    const ok = write(MINE, { ...read(MINE), [n]: src }), p = root.S88Surface && root.S88Surface.page;
    if (ok && p) p.g.browse.again();
    return ok;
  },
  drop(n) { const d = read(MINE); delete d[n]; return write(MINE, d); },
};
})(window);
