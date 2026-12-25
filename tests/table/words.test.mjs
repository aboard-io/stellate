import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { load } from '../../tools/table-things.mjs';
import L from '../../ui/lib/l10n/index.js';

const read = file => readFileSync('ui/' + file, 'utf8');
const ctx = vm.createContext({ S88L10n: L });
for (const path of ['table/things.js', 'table/solid.js', 'os/core/tabletop.js'])
  vm.runInContext(read(path), ctx);
const T = ctx.S88Tabletop;
assert.equal(T.kind('harp').title, 'Harp');
L.setLang('en-XA', false);
const translated = (value, english) => assert.equal(value, L.stretch(english, false));
for (const k of T.THINGS) {
  const { thing } = load(k.id);
  for (const key of ['title', 'about']) translated(k[key], thing[key]);
  for (const key in k.when) translated(k.when[key], thing.when[key]);
  for (const key of ['ins', 'outs']) k[key].forEach((v, i) => translated(v, thing[key][i]));
  k.groups.forEach(([v], i) => translated(v, thing.groups[i][0]));
  k.dials.forEach((d, i) => {
    const raw = thing.dials[i];
    for (const key of ['name', 'hint', 'unit']) if (raw[key]) translated(d[key], raw[key]);
    d.marks?.forEach(([at], j) => translated(T.shown(d, at), raw.marks[j][1]));
  });
  k.presets.forEach(([name, set, label], i) => {
    assert.equal(name, thing.presets[i][0]);
    translated(label, name);
    const s = T.state({ things: [{ slot: 0, kind: k.id }] });
    assert.deepEqual(T.acts.preset(s, { slot: 0, name }).things[0].set, set);
  });
}
translated(T.START.find(p => p.id === 'harp-window').name, "A harp in the fan's wind");
L.setLang('en', false);
assert.equal(T.kind('harp').title, 'Harp');
