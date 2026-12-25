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

test('a short count leaves time to read both lines and hear the boot again', () => {
  const read = S88Weather.reader();
  const strike = { ...rain, seconds: 1, storm: 1 };
  assert.match(read(rain, 0), /Left boot/);
  assert.match(read(strike, 100), /Left boot/);
  const hat = { ...strike, hat: 0.8 };
  assert.match(read(hat, 1600), /last of it/);
  assert.match(read(rain, 3199), /last of it/);
  assert.match(read(rain, 3200), /Different noise/);
  assert.match(read(rain, 4799), /Different noise/);
  assert.match(read(rain, 4800), /Left boot/);
  const lines = [1, 2, 3, 4].map(storm => bulletin({ ...strike, storm }));
  assert.equal(new Set(lines).size, 4);
  assert.match(lines[3], /Signed, Ida/);
});

test('rain stays on course when the umbrella moves', () => {
  const moved = { ...rain, forecast: 1, target: 1 };
  assert.match(describe(moved), /bound for the right/);
  const wet = { ...moved, target: -1, splash: 0.5, landed: 1, impact: 0.8 };
  assert.match(describe(wet), /right boot gets wet.*lands on the left/);
  const frame = s => print(s, 390, false);
  assert.ok(frame(moved) !== frame({ ...moved, target: -1 }));
  assert.ok(frame(moved) !== frame({ ...moved, drop: 0.1 }));
  assert.ok(frame(wet) !== frame({ ...wet, impact: 0.1 }));
  assert.ok(frame(wet) !== frame({ ...wet, splash: 0.95 }));
  const glance = { ...wet, splash: 0 };
  assert.ok(frame(glance) !== frame({ ...glance, landed: 0 }));
});

test('lightning stays local and the hat clears the head for the whole return', () => {
  const bolt = { ...rain, seconds: 2, elapsed: 0.45 };
  const frame = s => print(s, 1280, false);
  assert.ok(frame(bolt) !== frame(rain));
  assert.ok(frame({ ...bolt, elapsed: 1 }) === frame(rain));
  for (const hat of [0.0001, 0.5, 1]) {
    const drawing = JSON.parse(frame({ ...bolt, hat }));
    assert.ok(drawing.some(([op, x, y]) => op === 'translate' && x < 0 && y < -39));
    assert.equal(drawing.filter(([op]) => op === 'fillRect').length, 3);
  }
  const still = s => print(s, 390, true);
  assert.ok(still(bolt) === still({ ...bolt, elapsed: 1.9 }));
  assert.ok(still({ ...bolt, hat: 0.01 }) === still({ ...bolt, hat: 1 }));
});

test('lightning stays on its latched side when the forecast moves', () => {
  const a = print({ ...rain, seconds: 2, elapsed: 0.2, forecast: -1, bolt: 1 }, 1280, false);
  const b = print({ ...rain, seconds: 2, elapsed: 0.2, forecast: 1, bolt: 1 }, 1280, false);
  const c = print({ ...rain, seconds: 2, elapsed: 0.2, forecast: 1, bolt: -1 }, 1280, false);
  assert.ok(b !== c);
  assert.ok(a !== c);
});

test('static shore layers cache offscreen and reuse drawImage until resize', () => {
  let created = 0, draws = 0;
  const makeCtx = () => new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      ++created;
      return { width: 0, height: 0, getContext: () => makeCtx() };
    },
  };
  try {
    const g = new Proxy({}, { get: (target, key) => target[key] ?? ((...args) => {
      if (key === 'drawImage') ++draws;
      for (const v of args) if (typeof v === 'number') assert.ok(Number.isFinite(v));
    }) });
    S88WeatherArt.draw(g, 390, 640, 2, rain, false);
    const first = created;
    assert.ok(first > 0 && draws > 0);
    S88WeatherArt.draw(g, 390, 640, 2, { ...rain, fall: 0.9, fog: 0.5 }, false);
    assert.equal(created, first);
    S88WeatherArt.draw(g, 412, 640, 2, rain, false);
    assert.ok(created > first || draws >= 4);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('screen reader announces user actions and throttled strikes without flooding', () => {
  assert.equal(typeof S88Weather.announcer, 'function');
  const speak = S88Weather.announcer();
  assert.match(speak(quiet, 0), /Ida/);
  assert.equal(speak(rain, 500), null);
  assert.equal(speak({ ...rain, drop: 0.9, splash: 0.5, landed: 1 }, 2500), null);
  assert.equal(speak({ ...rain, forecast: 1 }, 5000), null);
  assert.match(speak({ ...rain, manual: 1, forecast: 1 }, 5100), /lands on the left/);
  assert.match(speak({ ...rain, manual: 0, forecast: 1 }, 5200), /Ida/);
  const strike = { ...rain, seconds: 2, elapsed: 0.01 };
  assert.match(speak(strike, 6000), /Thunder in 2 s/);
  assert.equal(speak({ ...strike, elapsed: 0.01 }, 7000), null);
  assert.match(speak({ ...strike, hat: 0.2 }, 8000), /octave down/);
  assert.equal(speak({ ...strike, hat: 0.2 }, 9000), null);
  assert.match(speak({ ...strike, elapsed: 0.01 }, 11000), /Thunder in 2 s/);
});
