// SPDX-License-Identifier: MIT
// Unicode doc-search: Arabic, Chinese, Russian, accented Latin, and English indexing, search, and highlighting.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../ui/doc-search.js');
/** @typedef {{ find(q: string): { count: number; list: Array<{ at: number }> }; passage(at: number, q: string): Array<[string, boolean]> }} DocSearchEngine */
/** @typedef {{ make(index: unknown[], sections: unknown[]): DocSearchEngine; words(s: string): Array<[string, number]> }} DocSearchApi */
/** @type {DocSearchApi} */
const { make, words } = Object(Reflect.get(globalThis, 'S88DocSearch'));

const index = [
  { name: 'reverb-en', title: 'Reverb', part: 'studio' },
  { name: 'reverb-ar', title: 'الصدى والتأخير', part: 'studio' },
  { name: 'reverb-zh', title: '混响与延迟', part: 'studio' },
  { name: 'reverb-ru', title: 'Реверберация', part: 'studio' },
];
const sections = [
  [0, 'decay', 'Decay time', 'Adjust the reverb decay time and café resonance.'],
  [1, 'ar-delay', 'تأخير الصوت', 'اضبط زمن التأخير والصدى في الغرفة الصوتية بدقة.'],
  [2, 'zh-reverb', '房间混响设置', '调整混响时间与衰减参数来控制空间感。'],
  [3, 'ru-reverb', 'Время реверберации', 'Настройте время реверберации и затухание в комнате.'],
];

const engine = make(index, sections);

// Arabic exact search + diacritic/hamza folding + passage highlighting
const ar = engine.find('تأخير');
assert.ok(ar.count >= 1 && ar.list[0]?.at === 1, 'Arabic search must match Arabic section');
const arPlain = engine.find('تاخير');
assert.ok(arPlain.count >= 1 && arPlain.list[0]?.at === 1, 'Arabic search without hamza must match');
const arPass = engine.passage(1, 'التأخير');
assert.ok(arPass.some(([txt, mark]) => mark && txt.includes('التأخير')), 'Arabic passage must highlight matched token');

// Chinese (CJK) search without spaces + passage highlighting
const zh = engine.find('混响');
assert.ok(zh.count >= 1 && zh.list[0]?.at === 2, 'Chinese search must match Chinese section');
const zhMid = engine.find('衰减');
assert.ok(zhMid.count >= 1 && zhMid.list[0]?.at === 2, 'Mid-sentence Chinese word must match');
const zhPass = engine.passage(2, '衰减');
assert.ok(zhPass.some(([txt, mark]) => mark && txt === '衰减'), 'Chinese passage must highlight exact substring');

// Russian (Cyrillic) search + case folding + passage highlighting
const ru = engine.find('реверберации');
assert.ok(ru.count >= 1 && ru.list[0]?.at === 3, 'Russian search must match Russian section');
const ruCap = engine.find('ЗАТУХАНИЕ');
assert.ok(ruCap.count >= 1 && ruCap.list[0]?.at === 3, 'Uppercase Russian search must match');
const ruPass = engine.passage(3, 'затухание');
assert.ok(ruPass.some(([txt, mark]) => mark && txt === 'затухание'), 'Russian passage must highlight matched word');

// English & accented Latin stay intact
const en = engine.find('cafe');
assert.ok(en.count >= 1 && en.list[0]?.at === 0, 'Accented Latin folding must still match');
assert.ok(words('note.add').some(([w]) => w === 'note.add') && words('note.add').some(([w]) => w === 'add'));

console.log('ok   doc-search: Arabic, Chinese, Russian, accented Latin, and English index/search/highlight');
