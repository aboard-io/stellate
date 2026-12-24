// Unit tests for Global Reach foundation:
//   - 100% key parity & placeholder parity across all 9 locales
//   - S88I18n regional note names, direction, fallback
//   - CJK canvas wrapping (Intl.Segmenter + fallback)
//   - Non-Western cyclic meter groupings & unmetered mode
//   - Microtonal piano roll key labels (𝄲 / 𝄳 / cents / degree)
//   - Multilingual singing G2P (EN, LA, JA, ES, KO, FR, DE, IT, PT, IPA)
//   - S88Keymaps presets (Stellate, Logic, Ableton) & overrides
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES_DIR = path.join(ROOT, 'ui', 'locales');

const I18n = require(path.join(ROOT, 'ui', 'i18n.js'));
const Keymaps = require(path.join(ROOT, 'ui', 'keymaps.js'));
const Ph = require(path.join(ROOT, 'ui', 'os', 'core', 'phonemes-i18n.js'));

// ------------------------------------------------------------------ 1. Locale parity (9 locales)
const EXPECTED_LANGS = ['en', 'ja', 'es', 'zh', 'ko', 'de', 'fr', 'ar', 'pt'];
assert.deepEqual(I18n.SUPPORTED, EXPECTED_LANGS, '9 supported locales');

const dicts = {};
for (const code of EXPECTED_LANGS) {
  const file = path.join(LOCALES_DIR, code + '.json');
  assert(fs.existsSync(file), 'missing locale file: ' + code);
  const raw = fs.readFileSync(file, 'utf8');
  dicts[code] = JSON.parse(raw);
  I18n.register(code, dicts[code]);
}

const enKeys = Object.keys(dicts.en).sort();
assert(enKeys.length >= 150, 'comprehensive key set: ' + enKeys.length);

const varsOf = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

for (const code of EXPECTED_LANGS) {
  const keys = Object.keys(dicts[code]).sort();
  const missing = enKeys.filter(k => !keys.includes(k));
  const extra = keys.filter(k => !enKeys.includes(k));
  assert.deepEqual(missing, [], code + ' missing keys: ' + missing.join(', '));
  assert.deepEqual(extra, [], code + ' extra keys: ' + extra.join(', '));
  for (const k of enKeys) {
    assert(typeof dicts[code][k] === 'string' && dicts[code][k].trim().length > 0, code + '.' + k + ' must be non-empty string');
    assert.deepEqual(varsOf(dicts[code][k]), varsOf(dicts.en[k]), code + '.' + k + ' placeholder mismatch');
  }
}
console.log('ok   9 locales, ' + enKeys.length + ' keys each, 100% key & placeholder parity');

// ------------------------------------------------------------------ 2. Direction, translation fallback, regional note names
assert.equal(I18n.dir('ar'), 'rtl');
for (const code of EXPECTED_LANGS.filter(c => c !== 'ar')) {
  assert.equal(I18n.dir(code), 'ltr', code + ' must be ltr');
}

await I18n.setLang('ja');
assert.equal(I18n.lang(), 'ja');
assert.equal(I18n.t('app.library'), 'ライブラリ');
assert.equal(I18n.t('app.useOn', { name: 'Bass' }), 'Bass に適用');
assert.equal(I18n.t('does.not.exist'), 'does.not.exist');

await I18n.setLang('ar');
assert.equal(I18n.dir(), 'rtl');
assert.equal(I18n.t('app.play'), 'تشغيل');

await I18n.setLang('en');
assert.equal(I18n.dir(), 'ltr');
assert.equal(I18n.t('app.play'), 'Play');

I18n.setNoteSystem('cde');
assert.deepEqual([0, 2, 4, 9, 10, 11].map(pc => I18n.noteName(pc)), ['C', 'D', 'E', 'A', 'A#', 'B']);
I18n.setNoteSystem('solfege');
assert.deepEqual([0, 2, 4, 9, 11].map(pc => I18n.noteName(pc)), ['Do', 'Re', 'Mi', 'La', 'Si']);
assert.equal(I18n.noteName(60), 'Do4');
I18n.setNoteSystem('german');
assert.deepEqual([0, 1, 9, 10, 11].map(pc => I18n.noteName(pc)), ['C', 'Cis', 'A', 'B', 'H']);
I18n.setNoteSystem('cde');
console.log('ok   direction, interpolation, fallback & 3 note-naming systems');

// ------------------------------------------------------------------ 3. CJK canvas line wrapping
const mono = s => [...s].reduce((w, ch) => w + (I18n.hasCJK(ch) ? 20 : 10), 0);
assert.equal(I18n.hasCJK('さくら'), true);
assert.equal(I18n.hasCJK('Grand Piano'), false);

const jaWrapped = I18n.wrapLines('桜の歌が静かに聞こえる夜', 100, 4, mono, 'ja');
assert(jaWrapped.length >= 2, 'Japanese wraps across multiple lines: ' + JSON.stringify(jaWrapped));
assert(jaWrapped.every(l => mono(l) <= 100), 'Every Japanese line fits maxWidth: ' + JSON.stringify(jaWrapped));

const zhWrapped = I18n.wrapLines('合成器音色与混音总线', 100, 4, mono, 'zh');
assert(zhWrapped.length >= 2 && zhWrapped.every(l => mono(l) <= 100), 'Chinese wraps cleanly: ' + JSON.stringify(zhWrapped));

const koWrapped = I18n.wrapLines('아름다운피아노선율과리듬', 100, 4, mono, 'ko');
assert(koWrapped.length >= 2 && koWrapped.every(l => mono(l) <= 100), 'Korean wraps cleanly: ' + JSON.stringify(koWrapped));

const enWrapped = I18n.wrapLines('Grand Piano Hall Reverb', 120, 4, mono, 'en');
assert(enWrapped.length >= 2 && enWrapped[0] === 'Grand Piano', 'Latin preserves word boundaries: ' + JSON.stringify(enWrapped));
console.log('ok   CJK-aware canvas wrapping (ja, zh, ko, en)');

// ------------------------------------------------------------------ 4. Cyclic meter groupings & unmetered mode
const m322 = I18n.meterInfo({ num: 7, den: 8, groups: [3, 2, 2] }, 14);
assert.equal(m322.unmetered, false);
assert.equal(m322.shortLabel, '3+2+2/8');
assert.deepEqual(m322.accents.map(a => a.step), [0, 6, 10]);
assert.equal(m322.accents[0].kind, 'sam');

const teental = I18n.meterInfo({ num: 16, den: 4, groups: [4, 4, 4, 4], cycleName: 'Teental' }, 16);
assert.deepEqual(teental.accents.map(a => a.kind), ['sam', 'tali', 'khali', 'tali']);
assert.deepEqual(teental.accents.map(a => a.step), [0, 4, 8, 12]);

const tresillo = I18n.meterInfo({ num: 8, den: 8, groups: [3, 3, 2] }, 16);
assert.deepEqual(tresillo.accents.map(a => a.step), [0, 6, 12]);

const free = I18n.meterInfo({ num: 4, den: 4, unmetered: 1 }, 16);
assert.equal(free.unmetered, true);
assert.equal(free.accents.length, 0);
console.log('ok   cyclic meter groupings (aksak, teental, tresillo) & unmetered mode');

// ------------------------------------------------------------------ 5. Microtonal piano roll labels
const eq12 = { name: 'EQUAL', scale: [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200], keyed: 1 };
assert.equal(I18n.microtonalLabel(60, eq12, 0), null, '12-TET returns null');

const edo24 = { name: '24 EQUAL', scale: Array.from({ length: 24 }, (_, i) => (i + 1) * 50), root: 60 };
const q1 = I18n.microtonalLabel(61, edo24, 0);
assert(q1 && q1.offset === 50 && q1.accidental === '\uD834\uDF32', '24-EDO +50c half-sharp: ' + JSON.stringify(q1));
assert.equal(q1.degree, 2);

const rast = { name: 'RAST', scale: [200, 350, 500, 700, 900, 1050, 1200], root: 60 };
const r3 = I18n.microtonalLabel(62, rast, 0); // 350c -> nearest 400c (E) -50c half-flat
assert(r3 && r3.offset === -50 && r3.accidental === '\uD834\uDF33', 'Rast 350c half-flat: ' + JSON.stringify(r3));

const slendro = { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], root: 60 };
const s2 = I18n.microtonalLabel(61, slendro, 0);
assert(s2 && s2.cents === 240 && s2.degree === 2 && s2.offset === 40, 'Slendro 240c: ' + JSON.stringify(s2));
console.log('ok   microtonal piano roll key labels (12-TET, 24-EDO, Rast, Slendro)');

// ------------------------------------------------------------------ 6. Multilingual G2P (PhonemeStream.h inventory)
const VALID_PH = new Set([
  'SIL', 'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW',
  'B', 'CH', 'D', 'DH', 'F', 'G', 'HH', 'JH', 'K', 'L', 'M', 'N', 'NG', 'P', 'R', 'S', 'SH', 'T',
  'TH', 'V', 'W', 'Y', 'Z', 'ZH', 'DX', 'RR', 'E', 'O', 'AX', 'Q',
]);
const checkInv = (list, label) => {
  assert(list.length > 0, label + ' produced no phonemes');
  for (const p of list) {
    const base = p.replace(/[012]$/, '');
    assert(VALID_PH.has(base), label + ' emitted unknown phoneme: ' + p);
  }
};

assert.deepEqual(Ph.g2p('さくら', 'JA').ph, ['S', 'AA2', 'K', 'UW2', 'DX', 'AA2']);
assert.deepEqual(Ph.g2p('sakura', 'JA').ph, Ph.g2p('さくら', 'JA').ph);
assert.equal(Ph.splitLyric('ラーメン', 'JA').map(s => s.w).join(' '), 'ra- - me- n');

const ko = Ph.g2p('안녕', 'KO');
assert.equal(ko.src, 'K');
assert.deepEqual(ko.ph, ['AA1', 'N', 'N', 'Y', 'AO1', 'NG']);
assert.equal(Ph.splitLyric('사랑해', 'KO').map(s => s.w).join(' '), '사- 랑- 해');

assert.deepEqual(Ph.g2p('corazón', 'ES').ph, ['K', 'O0', 'DX', 'AA0', 'S', 'O1', 'N']);
assert.deepEqual(Ph.g2p('llave', 'ES').ph, ['Y', 'AA1', 'B', 'E0']);
assert.deepEqual(Ph.g2p('chanson', 'FR').ph, ['SH', 'AA0', 'NG', 'S', 'AO1', 'NG']);
assert.deepEqual(Ph.g2p('beau', 'FR').ph, ['B', 'O1']);
assert.deepEqual(Ph.g2p('schön', 'DE').ph, ['SH', 'ER1', 'N']);
assert.deepEqual(Ph.g2p('liebe', 'DE').ph, ['L', 'IY1', 'B', 'AX']);
assert.deepEqual(Ph.g2p('giorno', 'IT').ph, ['JH', 'O1', 'DX', 'N', 'O0']);
assert.deepEqual(Ph.g2p('coração', 'PT').ph, ['K', 'O0', 'DX', 'AA0', 'S', 'AW1', 'NG']);
assert.deepEqual(Ph.g2p('/ˈsɪŋɪŋ/', 'IPA').ph, ['S', 'IH1', 'NG', 'IH0', 'NG']);
assert.deepEqual(Ph.g2p('/tʃaɪld/', 'IPA').ph, ['CH', 'AY1', 'L', 'D']);

for (const [w, l] of [['さくら', 'JA'], ['안녕', 'KO'], ['corazón', 'ES'], ['chanson', 'FR'], ['schön', 'DE'], ['giorno', 'IT'], ['coração', 'PT'], ['/ˈsɪŋɪŋ/', 'IPA']]) {
  checkInv(Ph.g2p(w, l).ph, l + ':' + w);
}
console.log('ok   multilingual G2P (JA, KO, ES, FR, DE, IT, PT, IPA) verified against PhonemeStream.h');

// ------------------------------------------------------------------ 7. Keymap presets & overrides
assert.deepEqual(Keymaps.PRESET_NAMES, ['stellate', 'logic', 'ableton']);
Keymaps.setPreset('stellate');
assert.equal(Keymaps.match({ key: ' ', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.toggle');
assert.equal(Keymaps.match({ key: '/', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'view.find');

Keymaps.setPreset('logic');
assert.equal(Keymaps.match({ key: 'c', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.loop');
assert.equal(Keymaps.match({ key: 'x', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'drawer.toggle');

Keymaps.setPreset('ableton');
assert.equal(Keymaps.match({ key: 'Tab', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'view.toggleMap');
assert.equal(Keymaps.match({ key: 'l', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.loop');
assert.equal(Keymaps.match({ key: 'F9', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.record');

Keymaps.override('transport.loop', 'ctrl+shift+k');
assert.equal(Keymaps.match({ key: 'k', metaKey: false, ctrlKey: true, shiftKey: true, altKey: false }), 'transport.loop');
Keymaps.clearOverrides();
Keymaps.setPreset('stellate');
console.log('ok   S88Keymaps (stellate, logic, ableton) & overrides');

console.log('i18n.test: all passed');
