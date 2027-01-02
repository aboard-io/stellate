#!/usr/bin/env node
// Count occurrences, not messages. Include the previous file after a rotation.
import fs from 'node:fs';
import { open } from './store.mjs';

/** @typedef {import('./store.mjs').Row} Row */
const store = open();
/** @type {Row[]} */ const rows = [];
for (const file of [store.last, store.log]) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    try {
      const row = JSON.parse(line);
      if (row?.kind && Number.isSafeInteger(row.count)) rows.push(row);
    } catch { /* a cut off line */ }
  }
}

/** @param {string} title @param {(row: Row) => string[]} key */
function group(title, key) {
  const counts = new Map();
  for (const row of rows) {
    for (const name of key(row)) counts.set(name, (counts.get(name) || 0) + row.count);
  }
  console.log(title);
  for (const [name, count] of [...counts].sort((a, b) => b[1] - a[1]))
    console.log(String(count).padStart(7), name);
}
group('Release', r => [r.release || 'unknown']);
group('Kind', r => [r.kind]);
group('In the second before (may overlap)', r => {
  const names = [];
  const soon = (/** @type {unknown} */ s) => typeof s === 'number' && s <= 1;
  if (soon(r.scroll)) names.push(r.scrolling ? 'scrolling' : 'scrolled');
  if (soon(r.press)) names.push('press');
  if (soon(r.songAgo)) names.push('song change');
  if (soon(r.commandAgo)) names.push('command ' + r.command);
  if (r.call) names.push('engine ' + r.call);
  if (typeof r.stall === 'number' && r.stall >= 50) names.push('page held up 50 ms or more');
  return names.length ? names : ['no recent activity'];
});
group('Age of page', r => [r.ms < 60000 ? 'under 1 min' : r.ms < 300000 ? '1 to 5 min'
  : r.ms < 900000 ? '5 to 15 min' : '15 min or more']);
