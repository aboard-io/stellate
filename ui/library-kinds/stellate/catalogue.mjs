// The song, score, rack and script lists, and the shelves in the main library. MIT
import { join, json, list, sheet, table, title, word } from './common.mjs';

/** @param {string} label @param {any[]} entries */
function shelf(label, entries) {
  const rows = entries.map(e => {
    const about = Array.isArray(e?.about) ? e.about[0] : word(e?.about).replace(/^@(?:title|about) /, '');
    return [e?.title || e?.name, about, e?.composer, e?.length, e?.bpm, e?.tracks, e?.bars];
  });
  return table(label, ['Name', 'About', 'By', 'Time', 'BPM', 'Tracks', 'Bars'], rows, [3, 4, 5, 6]);
}

/** @param {import('./common.mjs').File} file */
export function read({text, name, path}) {
  const data = json(text);
  if (!data) return null;
  if (Array.isArray(data)) {
    if (path.includes('/clips/') || path.includes('/photos/')) {
      const label = path.includes('/clips/') ? 'Clips' : 'Photos';
      const rows = data.map(e => [e?.name, e?.title, e?.cat, e?.frames, e?.fps, e?.year, e?.licence]);
      return sheet(label, '', [], [
        table('Pictures', ['Name', 'Subject', 'Group', 'Frames', 'FPS', 'Year', 'Use'], rows, [3, 4, 5])
      ]);
    }
    const scores = path.includes('scores/');
    return sheet(scores ? 'Scores' : 'Songs', '', [], [shelf('Music', data)]);
  }
  if (name === 'racks.json') {
    return sheet('Racks', '', [], [
      shelf('Racks', list(data.racks)),
      table('Modules', ['Name', 'Library', 'Use'], list(data.modules).map(m => [m?.title, m?.lib, m?.about]))
    ]);
  }
  if (name === 'genres.json') {
    const rows = list(data.genres).map(g => [g?.name, g?.tradition, g?.bpm, g?.plan, g?.place, g?.year]);
    return sheet('Genres', '', [], [
      table('Music', ['Genre', 'Group', 'BPM', 'Form', 'Place', 'Year'], rows, [2, 5]),
      table('Studies', ['Title', 'By', 'Sound'], list(data.studies).map(s =>
        [s?.title, s?.author, s?.instrument]))
    ]);
  }
  if (name === 'index.json') {
    const presets = path.includes('presets/');
    const rows = Object.entries(presets ? data : data.groups || {}).map(([key, values]) =>
      [title(key), join(list(values).map(title))]).filter(row => row[1]);
    return sheet(presets ? 'Presets' : 'Genres', '', [], [
      table('Groups', ['Group', presets ? 'Banks' : 'Genres'], rows)
    ]);
  }
  const groups = ['songs','effects','mangles','clip-mangles','lessons','examples','panels','studios',
    'racks','pictures','courses','instruments','voices','tutorials','repertoire','micro','loss',
    'transitions','wipes','manual'];
  return sheet(name === 'scripts.json' ? 'Scripts' : 'Library', '', [],
    groups.map(k => shelf(title(k), list(data[k]))));
}
