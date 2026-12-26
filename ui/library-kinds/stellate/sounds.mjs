// The sound cards, sample ranges and wavetable banks built into the machine. MIT
import { count, join, json, list, range, sheet, table, word } from './common.mjs';

/** @param {any[]} samples */
function groups(samples) {
  const sounds = new Map();
  for (const s of samples) {
    if (!word(s?.group)) continue;
    if (!sounds.has(s.group)) sounds.set(s.group, {name: s.group, cat: s.cat, n: 0, lo: s.lo, hi: s.hi});
    const g = sounds.get(s.group);
    ++g.n;
    if (Number.isFinite(s.lo) && Number.isFinite(g.lo)) g.lo = Math.min(g.lo, s.lo);
    if (Number.isFinite(s.hi) && Number.isFinite(g.hi)) g.hi = Math.max(g.hi, s.hi);
  }
  return table('Sounds', ['Sound', 'Family', 'Samples', 'MIDI keys'],
    Array.from(sounds.values(), g => [g.name, g.cat, g.n, range(g.lo, g.hi)]), [2]);
}

/** @param {import('./common.mjs').File} file */
export function read({text, name}) {
  const data = json(text);
  if (name === 'tables.json') {
    const rows = list(data).map(t => [t?.name, t?.cat, t?.frames]);
    return sheet('Wavetables', '', [], [table('Waves', ['Name', 'Group', 'Frames'], rows, [2])]);
  }
  if (name === 'samples.json') return sheet('Samples', '', [], [groups(list(data))]);
  if (!data?.card) return null;
  const programs = list(data.programs).map(p => [p?.name, p?.family, p?.p]);
  const shelves = list(data.cats).map(c => [c?.cat, c?.sub, join(list(c?.groups))]);
  return sheet(data.name, '', [
    ['Year', data.year], ['Samples', list(data.samples).length], ['Rate', count(data.rate, 'Hz')],
    ['Format', data.data?.format]
  ], [
    table('Programs', ['Sound', 'Family', 'Number'], programs, [2]),
    table('Archive', ['Group', 'Set', 'Sounds'], shelves)
  ]);
}
