import test from 'node:test';
import assert from 'node:assert/strict';
import words from '../ui/lib/l10n/index.js';
globalThis.window = globalThis;
globalThis.S88L10n = words;
await import('../ui/goodnight-ink.js');
await import('../ui/weather-art.js');
await import('../ui/weather.js');
const { quiet, bulletin, describe } = S88Weather;
const rain = { ...quiet, issue: 1, cloud: 0.8, wind: 0.4, drop: 0.6, fall: 0.4 };

test('the print and the written account disagree by exactly one boot', () => {
  assert.match(bulletin(rain), /Left boot/);
  assert.match(describe(rain), /lands on the right/);
  const change = { ...rain, issue: 2, forecast: 1 };
  assert.match(bulletin(change), /Right boot/);
  assert.match(describe(change), /lands on the left/);
  assert.match(describe(change), /pans right/);
  assert.match(describe({ ...quiet, fog: 0.8 }), /Fog/);
  assert.match(bulletin({ ...quiet, fog: 0.8 }), /Visibility excellent/);
  const flash = { ...rain, seconds: 2 };
  assert.match(describe(flash), /Thunder in 2 s/);
  assert.match(bulletin(flash), /last of it/);
  assert.match(describe({ ...flash, hat: 0.2 }), /octave down/);
});

function print(scene, width, still) {
  const paths = [];
  let saves = 0;
  const g = new Proxy({}, { get: (target, key) => target[key] ?? ((...args) => {
    if (key === 'save') ++saves;
    if (key === 'restore') --saves;
    for (const v of args) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    paths.push([key, ...args]);
  }) });
  S88WeatherArt.draw(g, width, 640, 2, scene, still);
  assert.equal(saves, 0);
  return JSON.stringify(paths);
}

test('the drop falls in time, or holds still in a reduced motion print', () => {
  for (const width of [390, 1280]) {
    const later = { ...rain, fall: 0.9 };
    const normal = print(rain, width, false);
    assert.ok(normal !== print(later, width, false));
    assert.ok(print(rain, width, true) === print(later, width, true));
    for (const detail of [{ hat: 0.5 }, { seconds: 1 }, { forecast: 1 },
      { splash: 0.7, landed: 1 }, { fog: 0.6 }, { wind: -0.8 }]) {
      assert.ok(normal !== print({ ...rain, ...detail }, width, false));
    }
  }
});
