// SPDX-License-Identifier: MIT
// Music labels, canvas layout, phonemes and keymaps. Fluent tests live in l10n.test.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Labels = require(path.join(ROOT, 'ui', 'music-labels.js'));
const Keymaps = require(path.join(ROOT, 'ui', 'keymaps.js'));
const Ph = require(path.join(ROOT, 'ui', 'os', 'core', 'phonemes-i18n.js'));

Labels.setNoteSystem('cde');
assert.deepEqual([0, 2, 4, 9, 10, 11].map(pc => Labels.noteName(pc)), ['C', 'D', 'E', 'A', 'A#', 'B']);
Labels.setNoteSystem('solfege');
assert.deepEqual([0, 2, 4, 9, 11].map(pc => Labels.noteName(pc)), ['Do', 'Re', 'Mi', 'La', 'Si']);
assert.equal(Labels.noteName(60), 'Do4');
Labels.setNoteSystem('german');
assert.deepEqual([0, 1, 9, 10, 11].map(pc => Labels.noteName(pc)), ['C', 'Cis', 'A', 'B', 'H']);
Labels.setNoteSystem('cde');
console.log('ok   3 note-naming systems');

// ------------------------------------------------------------------ 3. CJK canvas line wrapping
const mono = s => [...s].reduce((w, ch) => w + (Labels.hasCJK(ch) ? 20 : 10), 0);
assert.equal(Labels.hasCJK('さくら'), true);
assert.equal(Labels.hasCJK('Grand Piano'), false);

const jaWrapped = Labels.wrapLines('桜の歌が静かに聞こえる夜', 100, 4, mono, 'ja');
assert(jaWrapped.length >= 2, 'Japanese wraps across multiple lines: ' + JSON.stringify(jaWrapped));
assert(jaWrapped.every(l => mono(l) <= 100), 'Every Japanese line fits maxWidth: ' + JSON.stringify(jaWrapped));

const zhWrapped = Labels.wrapLines('合成器音色与混音总线', 100, 4, mono, 'zh');
assert(zhWrapped.length >= 2 && zhWrapped.every(l => mono(l) <= 100), 'Chinese wraps cleanly: ' + JSON.stringify(zhWrapped));

const koWrapped = Labels.wrapLines('아름다운피아노선율과리듬', 100, 4, mono, 'ko');
assert(koWrapped.length >= 2 && koWrapped.every(l => mono(l) <= 100), 'Korean wraps cleanly: ' + JSON.stringify(koWrapped));

const enWrapped = Labels.wrapLines('Grand Piano Hall Reverb', 120, 4, mono, 'en');
assert(enWrapped.length >= 2 && enWrapped[0] === 'Grand Piano', 'Latin preserves word boundaries: ' + JSON.stringify(enWrapped));
console.log('ok   CJK-aware canvas wrapping (ja, zh, ko, en)');

// ------------------------------------------------------------------ 4. Cyclic meter groupings & unmetered mode
const m322 = Labels.meterInfo({ num: 7, den: 8, groups: [3, 2, 2] }, 14);
assert.equal(m322.unmetered, false);
assert.equal(m322.shortLabel, '3+2+2/8');
assert.deepEqual(m322.accents.map(a => a.step), [0, 6, 10]);
assert.equal(m322.accents[0].kind, 'sam');

const teental = Labels.meterInfo({ num: 16, den: 4, groups: [4, 4, 4, 4], cycleName: 'Teental' }, 16);
assert.deepEqual(teental.accents.map(a => a.kind), ['sam', 'tali', 'khali', 'tali']);
assert.deepEqual(teental.accents.map(a => a.step), [0, 4, 8, 12]);

const tresillo = Labels.meterInfo({ num: 8, den: 8, groups: [3, 3, 2] }, 16);
assert.deepEqual(tresillo.accents.map(a => a.step), [0, 6, 12]);

const free = Labels.meterInfo({ num: 4, den: 4, unmetered: 1 }, 16);
assert.equal(free.unmetered, true);
assert.equal(free.accents.length, 0);
console.log('ok   cyclic meter groupings (aksak, teental, tresillo) & unmetered mode');

// ------------------------------------------------------------------ 5. Microtonal piano roll labels
const eq12 = { name: 'EQUAL', scale: [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200], keyed: 1 };
assert.equal(Labels.microtonalLabel(60, eq12, 0), null, '12-TET returns null');

const edo24 = { name: '24 EQUAL', scale: Array.from({ length: 24 }, (_, i) => (i + 1) * 50), root: 60 };
const q1 = Labels.microtonalLabel(61, edo24, 0);
assert(q1 && q1.offset === 50 && q1.accidental === '\uD834\uDF32', '24-EDO +50c half-sharp: ' + JSON.stringify(q1));
assert.equal(q1.degree, 2);

const rast = { name: 'RAST', scale: [200, 350, 500, 700, 900, 1050, 1200], root: 60 };
const r3 = Labels.microtonalLabel(62, rast, 0); // 350c -> nearest 400c (E) -50c half-flat
assert(r3 && r3.offset === -50 && r3.accidental === '\uD834\uDF33', 'Rast 350c half-flat: ' + JSON.stringify(r3));

const slendro = { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], root: 60 };
const s2 = Labels.microtonalLabel(61, slendro, 0);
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
assert.deepEqual(Keymaps.PRESET_NAMES, ['stellate', 'pencil', 'classic']);
Keymaps.setPreset('stellate');
assert.equal(Keymaps.match({ key: ' ', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.toggle');
assert.equal(Keymaps.match({ key: '/', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'view.find');

Keymaps.setPreset('pencil');
assert.equal(Keymaps.match({ key: 'c', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.loop');
assert.equal(Keymaps.match({ key: 'x', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'view.mixer');
for (const [name, set] of Object.entries(Keymaps.PRESETS)) {
  const keys = Object.values(set).filter(Boolean);
  assert.equal(new Set(keys).size, keys.length, name + ' has one key for two things');
}

Keymaps.setPreset('classic');
assert.equal(Keymaps.match({ key: 'Tab', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'view.toggleMap');
assert.equal(Keymaps.match({ key: 'l', metaKey: true, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.loop');
assert.equal(Keymaps.match({ key: 'F9', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }), 'transport.record');

Keymaps.override('transport.loop', 'ctrl+shift+k');
assert.equal(Keymaps.match({ key: 'k', metaKey: false, ctrlKey: true, shiftKey: true, altKey: false }), 'transport.loop');
Keymaps.clearOverrides();
Keymaps.setPreset('stellate');
console.log('ok   S88Keymaps (stellate, pencil, classic) & overrides');

console.log('i18n.test: all passed');
