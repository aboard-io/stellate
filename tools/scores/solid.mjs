// SPDX-License-Identifier: MIT
// What the library shows: scores with a real name on them, that somebody liked or a known
// composer wrote, and one of each piece. The rest stays in the database, hidden.
import { COMPOSER_TABLE, GENERIC_WORK_TITLES, SONG_TUNES } from './clean-rules.mjs';
import { familiarSong } from './songs.mjs';
import { ftsFold } from './text.mjs';
import { coreWorkTitle, extractPieceNum } from './works.mjs';

const KNOWN = new Set(COMPOSER_TABLE.map(([name]) => name));
const NOBODY = new Set(['', 'Unknown composer', 'Anonymous']);
const DANCE = /^(?:the |an? |old )*(?:slow |quick |short |grand |double |single )*(?:air|andante|allegro|dance|gavotte|gigue|hornpipe|jig|march|mazurka|menuet|minuet|polka|quadrille|reel|retreat|schottische|slip jig|step|strathspey|troop|tune|two[- ]?step|waltz)s?(?: in)?(?: [a-g](?: ?(?:flat|sharp|major|minor))*)?(?: ?\d+| [ivx]+| ?[a-d])?$/i;
const JUNK = /illegible|untitled|unknown|unnamed|no title|\btest\b|\bdraft\b|\bwip\b|work in progress|my (?:first )?(?:song|score|piece)|for (?:mr|ms|mrs|my)\b|class ?work|homework|assignment|\bparts?\b|\bcopy\b|remix|mash.?up|medley|warm.?up|practi[cs]e|exercise|\?|!!|[_@#]|https?:/i;
const TOGETHER = /(?:preludes|études|etudes|variation|suite|partita|sonat|symphon|concert|book|songs|lieder|dances|pieces|inventions|nocturnes|waltzes|mass|requiem|opera)/i;

/** How much a score is worth showing beside another of the same piece. */
const worth = ({ r, arr, comp }) =>
  (r.n_ratings ? r.rating * Math.log2(2 + r.n_ratings) : 0) + Math.log2(1 + r.views) / 2 +
  2 * Math.log2(1 + r.notes) + (arr ? -3 : 0) + (KNOWN.has(comp) ? 1 : 0);

function solid(it, pieces) {
  const { r, title, comp } = it, liked = r.n_ratings >= 3 && r.rating >= 4.4;
  if (NOBODY.has(comp) || JUNK.test(title) || title.length < 3 || r.bars < 12 || r.notes < 40) return false;
  if (comp === 'Traditional') {
    if (DANCE.test(title) || /\p{Lu}\p{Ll}+[A-Z]$/u.test(title)) return false;
    return r.bars >= 16 && (liked || r.views >= (it.living ? 100 : 25));
  }
  // Tune books and hymnals hold thousands that nobody ever opened.
  const crowd = /^(?:Hymns|Dance tunes)$/.test(it.shelf) ? 25 : it.living ? 50 : 5;
  if (KNOWN.has(comp)) return (liked || r.views >= crowd) && (it.catalogue || !DANCE.test(title));
  if (GENERIC_WORK_TITLES.has(ftsFold(title)) || DANCE.test(title)) return false;
  // Somebody we do not know has to have written several, and people have to like this one.
  return pieces.get(comp) >= 3 && liked && r.n_ratings >= 5 &&
    /^\p{Lu}[\p{L}.'’-]+(?: [\p{L}.'’-]+){1,4}$/u.test(comp);
}

/** Hides what is not solid, then all but the best of each piece. */
export function keepSolid(items) {
  const open = items.filter(it => !it.hidden && !it.r.duplicate_of && !it.r.licence_conflict);
  const pieces = new Map(), best = new Map(), hide = (it, why) => { it.hidden = 1; it.hideReason = why; };
  for (const it of open) pieces.set(it.comp, (pieces.get(it.comp) || 0) + 1);
  for (const it of open) {
    if (!solid(it, pieces)) { hide(it, 'not solid'); continue; }
    const n = extractPieceNum(it.title, it.subtitle, it.catInfo);
    const number = n.num ? `${n.book}.${n.num}${n.suffix}` : '';
    const several = !number && TOGETHER.test(it.title) ? it.r.bars : '';
    const name = it.catalogue || ftsFold(coreWorkTitle(it.title)) || ftsFold(it.title);
    const key = [it.comp, name, number, it.movement || '', several].join('|');
    const other = best.get(key);
    if (!other) { best.set(key, it); continue; }
    const [good, rest] = worth(it) > worth(other) ? [it, other] : [other, it];
    best.set(key, good); hide(rest, 'another version');
  }
  return { before: open.length, after: best.size };
}

// Shelf changes must not re-open thousands of low-view scores by changing
// the crowd threshold. A reshelf starts from the existing solid decisions.
export function restoreSongs(items, checkScore) {
  const represented = new Set(), candidates = new Map();
  for (const it of items) {
    const { r, shelf, title, subtitle } = it;
    if ((shelf !== 'Hymns' && shelf !== 'Carols') || r.duplicate_of || r.licence_conflict) continue;
    const song = familiarSong(title, subtitle, true);
    if (song?.shelf !== shelf) continue;
    if (!it.hidden) {
      // The preliminary rights pass hasn't yet read the SPL heading.
      if (r.prior_living === 0 || (r.prior_living == null && !it.living && checkScore(it))) represented.add(song);
      continue;
    }
    if (!['not solid', 'another version'].includes(it.hideReason)
      || !['Public Domain', 'CC0 1.0'].includes(r.licence) || !r.notes_kept
      || r.raw_notes !== r.matched_notes || r.notes < 45 || r.bars < 12 || r.bars > 64
      || r.parts > 4 || it.arr || r.arranger_raw || NOBODY.has(it.comp) || it.comp === 'Traditional'
      || JUNK.test(title.replace(/\?$/, '')) || /\b(?:alto|bass|tenor|soprano|part|excerpt|intro|practice)\b/i.test(subtitle)) continue;
    if (!checkScore(it, song)) continue;
    // Prefer a setting explicitly naming the familiar tune.
    const tune = SONG_TUNES[song.name];
    const preferred = tune && ftsFold(subtitle).startsWith(ftsFold(tune));
    const other = candidates.get(song);
    if (!other || (preferred && !other.preferred) || (preferred === other.preferred && worth(it) > worth(other.it))) {
      candidates.set(song, { it, preferred });
    }
  }
  for (const [song, { it }] of candidates) {
    if (represented.has(song)) continue;
    it.hidden = 0;
    it.hideReason = '';
    it.reviewedSong = song;
  }
}
