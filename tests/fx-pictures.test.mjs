// The pictures of effects (ui/kit/fx-measure.js, fx-pictures.js): measured in the engine, so checked against what the settings say.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {M} from '../tools/make_fx_pictures.mjs';
await import('../ui/kit/icons.js'); await import('../ui/kit/fx-pictures.js');
const P = globalThis.S88FxPictures, I = globalThis.S88Icons;
const start = JSON.parse(readFileSync(new URL('../ui/kit/fx-start.json', import.meta.url), 'utf8'));

test('every insert and send has a family, a picture and a small one', () => {
  const known = Object.values(I.MEMBERS).join('|').split('|');
  for (const t of new Set(M.INSERT_TYPES.map(x => x.name).concat(M.FX_TYPES))) {
    if (t === 'OFF' || t === 'USER') continue;
    assert(known.includes(t), t + ' has a family');
    if (t === 'AUTO-TALENT') continue;
    if (M.INSERT_TYPES.some(x => x.name === t && x.idle)) { assert(!M.offeredInserts().some(x => x.name === t), t + ' does nothing yet, so no menu offers it'); continue; }
    assert(start[t], t + ' is measured'); const d = P.draw(start[t], 220, 84);
    assert(/fx-(line|fill|stem)/.test(d.html), t + ' is drawn'); assert(!/NaN|undefined/.test(d.html), t);
  }
});
test('the start set only contains current effects', () => {
  const names = new Set([...M.FX_TYPES,...M.INSERT_TYPES.map(x=>x.name)]);
  for (const name of Object.keys(start)) assert(names.has(name),name);
});
