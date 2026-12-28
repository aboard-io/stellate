#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Use the same opening windows on either side of a rebuild.
import { controls } from './controls.mjs';
import { DatabaseSync } from 'node:sqlite';
import { matches, openings, similarity, splLines } from './fingerprint.mjs';

const db = new DatabaseSync(process.argv[2], { readOnly: true });
const rows = db.prepare(`SELECT id, work, subtitle, composer, composer_raw, title_raw, title,
  tune, tune_mid, tune_open, catalogue, work_best FROM scores
  WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0
  ORDER BY rowid`).all();
const works = new Map(), people = new Map(), exact = new Map();
function add(map, key, value) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
}
for (const r of rows) {
  add(works, r.work, r);
  if (r.composer && !['Traditional', 'Anonymous'].includes(r.composer))
    add(people, r.composer, r.work);
  if (r.tune_open.split(' ').length >= 9) add(exact, r.tune_open, r.work);
}
const splits = [], joins = [];
const streams = rows.map(openings);
matches(streams, (i, j, score, weight) => {
  const a = rows[i], b = rows[j];
  if (a.work !== b.work && a.tune_open !== b.tune_open && score >= 15)
    splits.push({ a, b, score, weight });
});
const groups = [...works.values()].filter(g => g.size > 1).map(g => {
  const list = [...g], a = list.find(x => x.work_best) || list[0];
  const aliases = new Set(list.map(x => x.title_raw));
  for (const b of list) if (a !== b) {
    const score = Math.max(0, ...openings(a).flatMap(x => openings(b).map(y => similarity(x, y))));
    const risk = (a.title_raw !== b.title_raw ? 3 : 0)
      + (a.composer_raw !== b.composer_raw ? 2 : 0) - score;
    joins.push({ a, b, score, risk });
  }
  return { title: a.title, composer: a.composer, count: g.size, aliases: aliases.size };
});
console.log({ visible: rows.length, works: works.size, composers: people.size,
  single: [...people.values()].filter(s => s.size === 1).length,
  // Also reproduce the historical 20-character threshold for comparison.
  exactSplitOpenings: [...exact.values()].filter(s => s.size > 1).length,
  longExact: [...exact].filter(([s, ids]) => s.length >= 20 && ids.size > 1).length,
  nearSplitPairs: splits.length, joins: joins.length });
console.log(controls(rows));
const show = r => (r.title_raw || r.title).slice(0, 44) + '/' + (r.composer_raw || r.composer).slice(0, 26);
function pairs(list, n = 8) {
  for (const { a, b, score } of list.slice(0, n))
    console.log(score, show(a), '↔', show(b));
}
for (const key of ['count', 'aliases']) {
  console.log('Largest by', key);
  console.table(groups.sort((a, b) => b[key] - a[key]).slice(0, 6));
}
console.log('Doubtful splits');
pairs(splits.sort((a, b) => b.score - a.score || b.weight - a.weight));
console.log('Doubtful joins');
pairs([...joins].sort((a, b) => b.risk - a.risk));
if (process.argv.includes('--sample')) {
  let seed = 8801;
  for (let i = joins.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [joins[i], joins[j]] = [joins[j], joins[i]];
  }
  const read = db.prepare('SELECT spl FROM score_spl WHERE id=?');
  const parts = r => [...openings(r), ...splLines(read.get(r.id)?.spl)];
  for (const [index, { a, b }] of joins.slice(0, 200).entries()) {
    const aa = parts(a), bb = parts(b);
    const score = Math.max(0, ...aa.flatMap(x => bb.map(y => similarity(x, y))));
    const label = r => (r.title_raw || r.title).slice(0, 32) +
      '/' + (r.composer_raw || r.composer).slice(0, 19);
    const other = label(a) === label(b) ? '=' : label(b);
    console.log(index + 1, score, label(a), other,
      a.subtitle === b.subtitle ? '' : a.subtitle.slice(0, 20) + '/' + b.subtitle.slice(0, 20));
  }
}
db.close();
