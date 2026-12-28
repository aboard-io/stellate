// Load the browser catalogue and both wear displays, with no engine or DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const w = vm.createContext({ URLSearchParams, Intl, S88: {}, S88C: {}, S88Plain: {},
  S88Units: { percent: n => Math.round(n) + '%' } });
w.window = w;
for (const f of ['lib/l10n/fluent', 'lib/l10n/catalog', 'lib/l10n/catalog-en', 'lib/l10n/index',
  'table/things', 'table/solid', 'os/core/tabletop', 'table/piano-roll', 'room/hud/panel'])
  vm.runInContext(readFileSync(new URL('../../ui/' + f + '.js', import.meta.url), 'utf8'), w);

const T = w.S88Tabletop;
test('the shipped English catalogue names the horns, dents and bag control', () => {
  for (const id of ['tablething-trumpet-title', 'tablething-bagpipe-trumpet-title',
    'tablething-start-trumpet', 'tabletop-worn-dent', 'tabletop-worn-joint'])
    assert.notEqual(w.S88L10n.t(id), id);
  assert.match(T.dial(T.kind('bagpipe-trumpet'), 'BREATH').hint, /bag/);
});

test('the Wear tab and Keep scars use the same live damage, independent of fingers', () => {
  for (const k of T.THINGS.filter(k => k.native === 'trumpet')) {
    const t = { kind: k.id, slot: 0, set: {} }, told = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
    const worn = () => ({ told, more: [] });
    const roll = w.S88PianoRoll.make({ worn });
    const status = () => w.S88HudPanel.specFor(k, t, T, { worn }).groups
      .flatMap(g => g.items).find(i => i.type === 'status').shown;
    assert.equal(roll.ruin(t), '');
    assert.equal(status(), 'Nothing is broken.');
    told.splice(5, 7, 4, .5, 80, .75, 24, .25, 42);
    assert.equal(status(), 'Crushed\nDent 80% at 50%\nDent 24% at 75%\nDent 42% at 25%');
    assert.equal(roll.ruin(t), status().replaceAll('\n', ','));
    told.fill(0, 0, 3);
    told[5] = 3;
    assert.match(status(), /^Broken joint/);
  }
});
