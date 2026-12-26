// The genre guide and its two checks, for changes across seeds and for effects. MIT
import { join, sheet, table } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const [header, ...lines] = text.split(/\r?\n/);
  const keys = header.split('\t');
  if (keys[0] !== 'Genre') return null;
  const rows = lines.map(line => line.split('\t')).filter(row => row.length === keys.length && row[0])
    .map(row => row.map(cell => cell === '—' ? '' : cell));
  if (!rows.length) return null;
  const facts = [['Genres', rows.length]];
  if (keys[1] === 'Browse group' && keys[10] === 'BPM') {
    return sheet('Genres', '', facts, [
      table('Music', ['Genre', 'Group', 'BPM', 'Meter', 'Scale', 'Form'],
        rows.map(r => [r[0], r[1], r[10], r[7], r[11], r[6]]), [2]),
      table('Band', ['Genre', 'Kit', 'Low', 'Middle', 'Lead'], rows.map(r => [r[0], ...r.slice(13, 17)])),
      table('Origins', ['Genre', 'Place', 'Year'], rows.map(r => [r[0], r[3], r[4]]), [2])
    ]);
  }
  if (keys[3] === 'Forms' && keys[5] === 'drums %') {
    const issues = rows.filter(r => r[15] || r[16]).map(r => [r[0], r[15], r[16]]);
    return sheet('Genre seeds', '', facts, [
      table('Review', ['Genre', 'Missed seeds', 'Reason'], issues),
      table('How often the music changes', ['Genre', 'Drums %', 'Bass %', 'Lead %', 'Harmony %'],
        rows.map(r => [r[0], r[5], r[7], r[8], r[10]]), [1, 2, 3, 4]),
      table('Form and feel', ['Genre', 'Forms', 'Pairs', 'Rhythm %', 'Shape %', 'Texture %'],
        rows.map(r => [r[0], r[3], r[4], r[6], r[9], r[11]]), [1, 2, 3, 4, 5])
    ]);
  }
  if (keys[6] !== 'Active insert chains') return null;
  return sheet('Genre effects', '', facts, [
    table('Problems', ['Genre', 'Problem'], rows.filter(r => r[9]).map(r => [r[0], r[9]])),
    table('Sends', ['Genre', 'A', 'B', 'C', 'DSP', 'Seed'],
      rows.map(r => [r[0], r[3], r[4], r[5], r[8], r[2]]), [4, 5]),
    table('Inserts', ['Genre', 'Path', 'Pads'], rows.filter(r => r[6] || r[10])
      .map(r => [r[0], r[6], r[10]])),
    table('Movement', ['Genre', 'Lanes', 'Modulation'], rows.filter(r => join([r[7], r[11]]))
      .map(r => [r[0], r[7], r[11]]))
  ]);
}
