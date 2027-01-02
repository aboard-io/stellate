// English control names used in manual instructions, including labels assembled at runtime.
import { readdirSync, readFileSync } from 'node:fs';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { machine } from './machine.mjs';

/** the menus a chapter may send a reader to, and what each is opened for */
const MENUS = { song: { small: true }, view: {}, time: { meter: true, key: true, metro: true, start: true, fresh: true }, track: { t: 0 }, section: { k: 0 } };

const root = new URL('../../ui/', import.meta.url);
/** @param {string} path */
const read = path => readFileSync(new URL(path, root), 'utf8');
/** @type {Set<string>} */
export const labels = new Set();
/** @type {Map<string, string[]>} */
const ids = new Map();
/** @param {string} name @param {RegExp} pattern */
export const screenLabels = (name, pattern) => ids.get(name)?.some(id => pattern.test(id));
// Preserve the originating control for labels assembled by menus and counters too.
/** @param {string} id @param {string} value */
function add(id, value) {
  labels.add(value);
  const list = ids.get(value);
  if (list) list.push(id);
  else ids.set(value, [id]);
}
const en = new FluentBundle('en', { useIsolating: false });
for (const name of readdirSync(new URL('locales/en/', root)).filter(f => f.endsWith('.ftl')).sort()) {
  const resource = new FluentResource(read('locales/en/' + name));
  en.addResource(resource);
  for (const { id, value } of resource.body) if (typeof value === 'string') add(id, value);
}

/** @param {string} id @param {Record<string, string | number>} [args] @returns {string} */
const textOf = (id, args) => {
  const m = en.getMessage(id);
  return m && m.value ? en.formatPattern(m.value, args) : '';
};

// The FILE page of STELLATE 85 prints the rack menu in capitals.
for (const id of ['rack-85-keys', 'rack-85-plays', 'rack-85-song', 'rack-85-patterns'])
  labels.add(textOf(id).toUpperCase());
// Menus add an ellipsis to the label of a button.
for (const id of ['app-tempo', 'app-key-and-scale', 'keep-playing', 'midi-to', 'chords-add-after', 'app-delete', 'dev-save-preset', 'voice-tuning']) add(id, textOf(id) + '…');
// Some steps quote the fixed part before a track name or a meter reading.
for (const id of ['finder-put-on', 'midi-knobs-stop-following', 'tuning-the-key', 'track-automation-of', 'app-use-on', 'note-files-add-instead', 'ref-peak']) {
  const first = en.getMessage(id)?.value;
  if (Array.isArray(first) && typeof first[0] === 'string') add(id, first[0].trim().replace(/\($/, '').trim());
}
for (const axis of ['Y', 'Z']) labels.add(textOf('wave-add-row', { axis }));
labels.add(textOf('copier-percent', { value: 141 }));
for (const id of ['mixing-bus', 'io-out-number', 'notes-pattern-bars']) {
  for (const n of [1, 2, 3, 4]) add(id, textOf(id, { index: n, count: n }));
}
for (let n = 1; n <= 16; ++n) add('labs-tapcolour-label', textOf('labs-tapcolour-label', { n }));
for (const count of [1, 16]) add('count-bars', textOf('count-bars', { count }));
// Buttons drawn with a sign in place of a translated word.
for (const sign of ['+', '−', '×2', '◀', '▶', '↻', '↺']) labels.add(sign);
const listenAgain = textOf('sung-listen-again').split(' — ')[0];
if (listenAgain) labels.add(listenAgain);

// Submenu paths derived from the actual UI menus (song menu and Notation File menu).
/** @type {Map<string, string>} */
export const songSubmenus = new Map();
/** @type {Set<string>} */
export const uiMenus = new Set();
{
  const { C, w } = await machine();
  // (the copies kept of a song are the browser's: here there are none, and the row is there all the same)
  if (!('S88KeptSong' in w)) Object.assign(w, { S88KeptSong: { getSnapshots: async () => [] } });
  /** @typedef {{ name: string, rows?: MenuSaid[] }} MenuSaid */
  /** @param {MenuSaid[]} rows @param {string} over the menus it is under @param {boolean} song */
  const take = (rows, over, song) => {
    for (const { name, rows: under } of rows) {
      const full = over ? over + ' > ' + name : name;
      labels.add(name);
      if (over) { uiMenus.add(full); if (song) songSubmenus.set(name, full); }
      if (Array.isArray(under)) take(under, full, song);
    }
  };
  for (const [name, at] of Object.entries(MENUS)) take((await C.exec('view.menu', { name, at })).rows, '', name === 'song');
  const scoreSrc = read('room-score.js');
  const scoreFile = /function fileMenu\([^)]*\)\s*\{[\s\S]*?\],\s*\{\s*label:\s*msg\('([^']+)'\)\s*\}/.exec(scoreSrc);
  const scoreParentKey = scoreFile?.[1];
  if (scoreFile && scoreParentKey) {
    const parent = textOf(scoreParentKey);
    if (parent) {
      for (const childMatch of scoreFile[0].matchAll(/label:\s*msg\('([^']+)'\)/g)) {
        const childKey = childMatch[1];
        if (!childKey || childKey === scoreParentKey) continue;
        const child = textOf(childKey);
        if (child) uiMenus.add(parent + ' > ' + child);
      }
    }
  }
}

// Top-bar views derived from ui/daw-bar.js VIEWS.
/** @type {string[]} */
export const topViews = [];
{
  const barSrc = read('daw-bar.js');
  const match = /const VIEWS = \(\) => \[([^\n]+)\];/.exec(barSrc);
  const listText = match?.[1];
  if (listText) {
    for (const viewMatch of listText.matchAll(/msg\('([^']+)'\)/g)) {
      const key = viewMatch[1];
      if (!key) continue;
      const name = textOf(key);
      if (name) topViews.push(name);
    }
  }
}
