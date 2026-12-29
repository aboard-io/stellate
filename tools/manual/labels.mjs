// English control names used in manual instructions, including labels assembled at runtime.
import { globSync, readFileSync } from 'node:fs';
import { FluentBundle, FluentResource } from '@fluent/bundle';

const root = new URL('../../ui/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
export const labels = new Set();
const en = new FluentBundle('en', { useIsolating: false });
for (const path of globSync('locales/en/*.ftl', { cwd: root })) {
  const resource = new FluentResource(read(path));
  en.addResource(resource);
  for (const { value } of resource.body) if (typeof value === 'string') labels.add(value);
}

// The bar adds an ellipsis when it moves these controls to the phone menu.
for (const id of ['app-tempo', 'app-key-and-scale']) labels.add(en.formatPattern(en.getMessage(id).value) + '…');
// Some steps quote the fixed part before a track name or a meter reading.
for (const id of ['track-automation-of', 'app-use-on', 'note-files-add-instead', 'ref-peak']) {
  labels.add(en.getMessage(id).value[0].trim());
}
for (const axis of ['Y', 'Z']) labels.add(en.formatPattern(en.getMessage('wave-add-row').value, { axis }));
labels.add(en.formatPattern(en.getMessage('copier-percent').value, { value: 141 }));
for (const id of ['playing-loop', 'mixing-bus', 'neuron-voice-number', 'io-out-number', 'notes-pattern-bars']) {
  for (const n of [1, 2, 3, 4]) labels.add(en.formatPattern(en.getMessage(id).value, { index: n, count: n }));
}
