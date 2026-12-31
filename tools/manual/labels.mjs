// English control names used in manual instructions, including labels assembled at runtime.
import { globSync, readFileSync } from 'node:fs';
import { FluentBundle, FluentResource } from '@fluent/bundle';

const root = new URL('../../ui/', import.meta.url);
/** @param {string} path */
const read = path => readFileSync(new URL(path, root), 'utf8');
export const labels = new Set();
const ids = new Map();
export const screenLabels = (name, pattern) => ids.get(name)?.some(id => pattern.test(id));
// Preserve the originating control for labels assembled by menus and counters too.
/** @param {string} id @param {string} value */
function add(id, value) {
  labels.add(value);
  if (!ids.has(value)) ids.set(value, []);
  ids.get(value).push(id);
}
const en = new FluentBundle('en', { useIsolating: false });
for (const path of globSync('locales/en/*.ftl', { cwd: root })) {
  const resource = new FluentResource(read(path));
  en.addResource(resource);
  for (const { id, value } of resource.body) if (typeof value === 'string') add(id, value);
}

// The FILE page of STELLATE 85 prints the rack menu in capitals.
for (const id of ['rack-85-keys', 'rack-85-plays', 'rack-85-song', 'rack-85-patterns'])
  labels.add(en.getMessage(id).value.toUpperCase());
// Menus add an ellipsis to the label of a button.
for (const id of ['app-tempo', 'app-key-and-scale', 'keep-playing', 'midi-to', 'chords-add-after', 'app-delete']) add(id, en.formatPattern(en.getMessage(id).value) + '…');
// Some steps quote the fixed part before a track name or a meter reading.
for (const id of ['finder-put-on', 'midi-knobs-stop-following', 'tuning-the-key', 'track-automation-of', 'app-use-on', 'note-files-add-instead', 'ref-peak']) {
  add(id, en.getMessage(id).value[0].trim().replace(/\($/, '').trim());
}
for (const axis of ['Y', 'Z']) labels.add(en.formatPattern(en.getMessage('wave-add-row').value, { axis }));
labels.add(en.formatPattern(en.getMessage('copier-percent').value, { value: 141 }));
for (const id of ['mixing-bus', 'io-out-number', 'notes-pattern-bars']) {
  for (const n of [1, 2, 3, 4]) add(id, en.formatPattern(en.getMessage(id).value, { index: n, count: n }));
}
for (let n = 1; n <= 16; ++n) add('labs-tapcolour-label', en.formatPattern(en.getMessage('labs-tapcolour-label').value, { n }));
for (const count of [1, 16]) add('count-bars', en.formatPattern(en.getMessage('count-bars').value, { count }));
// Buttons drawn with a sign in place of a translated word.
for (const sign of ['+', '−', '×2', '◀', '▶', '↻', '↺']) labels.add(sign);
labels.add(en.getMessage('sung-listen-again').value.split(' — ')[0]);
