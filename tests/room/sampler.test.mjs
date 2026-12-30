// SPDX-License-Identifier: MIT
// Locale-aware number formatting & parsing in room-sampler.js and daw-clips.js (L1).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

/** @param {string} p */
const read = p => fs.readFileSync(new URL('../../ui/' + p, import.meta.url), 'utf8');

/** @typedef {{ id: string; format: (v: number) => string; parse: (s: string) => number }} SamplerRange */

/** @param {string} lang */
function bootSampler(lang) {
  /** @type {SamplerRange[]} */
  const ranges = [];
  const noopEl = () => ({
    style: {}, dataset: {}, children: [],
    append() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {},
    addEventListener() {}, querySelectorAll: () => [],
    getContext: () => null,
  });
  const ctx = vm.createContext({
    console,
    document: { documentElement: {} },
    localStorage: { getItem: (/** @type {string} */ k) => k === 's88.lang' ? lang : null, setItem() {} },
    URLSearchParams,
    navigator: { languages: [lang] },
    ResizeObserver: class { observe() {} disconnect() {} },
    addEventListener() {}, removeEventListener() {},
  });
  ctx.window = ctx;
  for (const f of ['lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js', 'music-labels.js', 'kit/typed.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  /** @type {{ setLang(code: string): void }} */
  const l10n = Object(Reflect.get(ctx, 'S88L10n'));
  l10n.setLang(lang);
  ctx.S88 = {
    song: {
      tracks: [{
        name: 'Sampler', mode: 0,
        patch: {
          ops: [{ type: 'SAMPLE', name: 'k' }],
          sampler: {
            regions: [{
              sample: 's1', lokey: 0, hikey: 127, lovel: 0, hivel: 127, pitch_keycenter: 60,
              loop_mode: 'loop_continuous', loop_start: 100, loop_end: 5000,
              loop_crossfade: 0.0001, volume: -3.4, pan: 0, ampeg_release: 1.234,
            }],
          },
        },
      }],
      samples: { s1: { id: 's1', rate: 48000, data: new Float32Array(48000) } },
    },
    samples: { s1: { id: 's1', rate: 48000, data: new Float32Array(48000) } },
  };
  ctx.S88SFZ = {
    note: (/** @type {string} */ s) => Number(s) || 60,
    region: (/** @type {object} */ r) => r,
    samples: () => [{ id: 's1', rate: 48000, data: new Float32Array(48000) }],
  };
  ctx.S88Inst = {};
  ctx.S88C = {};
  ctx.S88Rooms = { made: {} };
  ctx.S88Plain = {
    h: () => noopEl(),
    range: (/** @type {SamplerRange} */ o) => { ranges.push(o); return noopEl(); },
    choice: () => noopEl(),
    menu: () => null,
  };
  vm.runInContext(read('room-sampler.js'), ctx, { filename: 'room-sampler.js' });
  const box = noopEl();
  /** @type {{ made: { sampler(b: object, g: object): void } }} */
  const rooms = Object(Reflect.get(ctx, 'S88Rooms'));
  rooms.made.sampler(box, { U: { t: 0 }, act() {}, undo() {} });
  /** @type {Record<string, SamplerRange>} */
  const byId = Object.fromEntries(ranges.map(r => [r.id, r]));
  return { ranges: byId, units: Reflect.get(ctx, 'S88Units'), typed: Reflect.get(ctx, 'S88Typed'), l10n };
}

/** @param {Record<string, SamplerRange>} ranges @param {string} k */
const getRange = (ranges, k) => {
  const r = ranges[k];
  assert.ok(r, 'missing range ' + k);
  return r;
};

// English: preserves 0.1 ms, 1.234 s, and -3.4 dB precision
{
  const { ranges } = bootSampler('en');
  const fade = getRange(ranges, 'loop_crossfade');
  const rel = getRange(ranges, 'ampeg_release');
  const vol = getRange(ranges, 'volume');
  assert.match(fade.format(0.0001), /0\.1\b.*ms/, '0.1 ms must not round to 0');
  assert.match(rel.format(1.234), /1\.234\b/, '1.234 s must not round to 1.2');
  assert.match(vol.format(-3.4), /3\.4\b.*dB/, '-3.4 dB must keep 0.1 dB precision');
  assert.ok(Math.abs(fade.parse('0.1 ms') - 0.0001) < 1e-9);
  assert.ok(Math.abs(rel.parse('1.234 s') - 1.234) < 1e-9);
}

// Russian: comma decimal separator formatted and parsed back accurately
{
  const { ranges } = bootSampler('ru');
  const fade = getRange(ranges, 'loop_crossfade');
  const rel = getRange(ranges, 'ampeg_release');
  const vol = getRange(ranges, 'volume');
  const fadeStr = fade.format(0.0001);
  assert.ok(fadeStr.includes('0,1'), 'Russian 0.1 ms must use comma: ' + fadeStr);
  assert.ok(Math.abs(fade.parse(fadeStr) - 0.0001) < 1e-9, 'Russian ms roundtrip failed: ' + fadeStr);
  const relStr = rel.format(1.234);
  assert.ok(relStr.includes('1,234'), 'Russian 1.234 s must keep precision: ' + relStr);
  assert.ok(Math.abs(rel.parse(relStr) - 1.234) < 1e-9);
  assert.ok(Math.abs(vol.parse('-3,4') - (-3.4)) < 1e-9, 'Russian decimal volume parse failed');
  assert.ok(Math.abs(rel.parse('1,2') - 1.2) < 1e-9, 'Russian 1,2 must parse as 1.2, not 1');
}

// Arabic: Eastern Arabic digits and bidi isolates formatted and parsed back without NaN
{
  const { ranges } = bootSampler('ar');
  const fade = getRange(ranges, 'loop_crossfade');
  const vol = getRange(ranges, 'volume');
  const pan = getRange(ranges, 'pan');
  const fadeStr = fade.format(0.0001);
  assert.ok(/٠/.test(fadeStr) && /١/.test(fadeStr), 'Arabic 0.1 ms must use Arabic-Indic digits: ' + fadeStr);
  const parsedFade = fade.parse(fadeStr);
  assert.ok(Number.isFinite(parsedFade) && Math.abs(parsedFade - 0.0001) < 1e-9, 'Arabic ms roundtrip gave ' + parsedFade);
  const parsedVol = vol.parse(vol.format(-3.4));
  assert.ok(Number.isFinite(parsedVol) && Math.abs(parsedVol - (-3.4)) < 1e-9, 'Arabic volume roundtrip gave ' + parsedVol);
  const parsedPan = pan.parse('١٢');
  assert.equal(parsedPan, 12, 'Arabic digits must parse as 12, not NaN');
}

// daw-clips.js U.ms / U.db precision (step 0.1)
{
  const ctx = vm.createContext({
    console, document: { documentElement: {} },
    localStorage: { getItem: () => 'en', setItem() {} },
    URLSearchParams, navigator: { languages: ['en'] },
  });
  ctx.window = ctx;
  for (const f of ['lib/l10n/fluent.js', 'lib/l10n/catalog.js', 'lib/l10n/catalog-en.js', 'lib/l10n/index.js', 'music-labels.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  /** @type {{ ms(v: number, o?: { upTo?: number }): string }} */
  const units = Object(Reflect.get(ctx, 'S88Units'));
  assert.match(units.ms(0.1, { upTo: 1 }), /0\.1\b/, 'S88Units.ms with upTo:1 keeps 0.1 ms');
  const clipsSrc = read('daw-clips.js');
  assert.match(clipsSrc, /S88Units\.ms\(v,\s*\{\s*upTo:\s*1\s*\}\)/, 'daw-clips.js must preserve 0.1 ms precision');
  assert.match(clipsSrc, /S88Units\.db\(v,\s*\{\s*upTo:\s*1,\s*sign:\s*true\s*\}\)/, 'daw-clips.js must preserve 0.1 dB precision');
}

console.log('ok   room-sampler & daw-clips: step precision and locale parsing (en, ru, ar)');
