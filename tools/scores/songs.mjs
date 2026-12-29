// SPDX-License-Identifier: MIT
import { SONGS, SONG_TUNES } from './clean-rules.mjs';
import { ftsFold } from './text.mjs';

const titles = new Map(), tunes = new Map();
for (const [shelf, rows] of Object.entries(SONGS)) {
  rows.forEach((names, index) => {
    const song = { shelf, rank: index + 1, name: names[0] };
    for (const name of names) titles.set(ftsFold(name), song);
    const tune = SONG_TUNES[names[0]];
    if (tune) tunes.set(ftsFold(tune), song);
  });
}

// Catalogue suffixes, parenthesized settings and trailing credits are common.
// Don't promote a piece merely quoting a song somewhere in its title.
export function familiarSong(title, subtitle = '', tuneContext = false) {
  const name = ftsFold(title.replace(/\s*(?:\(|\s[-–—]\s|\b(?:(?:BWV|H)\.?\s*\d|a [234]$)).*$/i, ''));
  const direct = titles.get(name);
  if (direct) return direct;
  const sub = ftsFold(subtitle);
  const tune = tunes.get(sub.replace(/^(?:hymn )?tune /, ''));
  if (tune) return tune;
  if (tuneContext || /^(?:hymn )?tune /.test(name)) return tunes.get(name.replace(/^(?:hymn )?tune /, ''));
}
