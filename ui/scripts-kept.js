// The Scripts shelf, shared by the editor, the console and the graph.
// The text is the whole script. Shortcuts point to names.
(function (root) {
'use strict';
const MINE = 's88.scripts', KEYS = 's88.script-keys', DRAFT = 's88.script-drafts';
const memory = new Map(); // a session without a browser
/** @param {string} k @returns {Record<string, string>} */
const read = k => {
  try { return JSON.parse((root.document ? root.localStorage.getItem(k) : memory.get(k)) || '{}') || {}; }
  catch { return {}; }
};
/** @param {string} k @param {Record<string, string>} v @returns {boolean} */
const write = (k, v) => {
  try {
    if (root.document) root.localStorage.setItem(k, JSON.stringify(v));
    else memory.set(k, JSON.stringify(v));
    return true;
  } catch { return false; }
};
const refresh = () => root.S88Scripts?.onChange?.();
/** @param {string} n */
const forgetDraft = n => {
  const drafts = read(DRAFT), id = 'spl:mine/' + n;
  if (Object.hasOwn(drafts, id)) { delete drafts[id]; write(DRAFT, drafts); }
};
root.S88Scripts = {
  /** edits are being recorded (ui/os/app/console-macros.js says so) */
  recording: false,
  read, write,
  all: () => Object.keys(read(MINE)).sort(),
  has(/** @type {string} */ n) { return Object.hasOwn(read(MINE), n); },
  find(/** @type {string} */ n) {
    const d = read(MINE);
    if (Object.hasOwn(d, n)) return n;
    const low = String(n || '').toLowerCase();
    return Object.keys(d).find(k => k.toLowerCase() === low);
  },
  get(n) { const d = read(MINE); return Object.hasOwn(d, n) ? d[n] : undefined; },
  keep(n, src) {
    if (!write(MINE, { ...read(MINE), [n]: src })) return false;
    forgetDraft(n);
    refresh();
    return true;
  },
  key(n) { const d = read(KEYS); return Object.keys(d).find(k => d[k] === n); },
  bound(k) { const d = read(KEYS); return Object.hasOwn(d, k) ? d[k] : undefined; },
  bind(n, k) {
    const d = read(KEYS);
    for (const key of Object.keys(d)) if (d[key] === n) delete d[key];
    if (k) d[k] = n;
    return write(KEYS, d);
  },
  drop(n) {
    const d = read(MINE);
    delete d[n];
    if (!write(MINE, d)) return false;
    forgetDraft(n);
    this.bind(n, '');
    refresh();
    return true;
  },
};
})(window);
