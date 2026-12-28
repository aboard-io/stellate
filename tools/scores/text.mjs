// SPDX-License-Identifier: MIT
// Shared text, composer, key, tune and CSV helpers for the PDMX score batch and server.
// All text from the collection is treated strictly as data, never executed.
import fs from 'node:fs';

/** Strip control characters and collapse whitespace; map NA/null placeholders to empty.
 * @param {unknown} v */
export function cleanText(v) {
  if (v == null) return '';
  const s = String(v).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:na|n\/a|null|none)$/i.test(s) ? '' : s;
}

const SPECIAL = /** @type {Record<string, string>} */ ({
  ß: 'ss', ø: 'o', ł: 'l', æ: 'ae', œ: 'oe', đ: 'd', ð: 'd', þ: 'th',
});

/** Fold accents and case for search and comparison. @param {unknown} v */
export function fold(v) {
  const s = cleanText(v).toLowerCase();
  if (!s) return '';
  return s.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ßøłæœđðþ]/g, c => SPECIAL[c] || c);
}

/** Folded text suitable for FTS5 indexing (preserves words across scripts, folds Latin diacritics).
 * @param {unknown} v */
export function ftsFold(v) {
  return fold(v).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// ===================================================================== composer tidying
const PARTICLES = new Set(['van', 'von', 'de', 'di', 'da', 'du', 'del', 'della', 'des', 'la', 'le', 'der', 'den', 'zu', 'al', 'el', 'y', 'e']);
const PLACEHOLDER = /^(?:composer|artist|misc(?:\s+tunes)?|various(?:\s+artists)?|unknown\s+composer|n\/a|none|untitled)$/i;
const ANON = /^(?:anon\.?|anonymous|unattributed|unknown|urheber\s+unbekannt.*|anonym(?:e|us)?)$/i;
const TRAD = /^(?:trad\.?|traditional|tradicional|traditionell|traditionnel|folk|misc\s+traditional|volkslied|popular)$/i;

/** Canonical spelling table: folded aliases -> single canonical composer name. */
const CANON_LIST = /** @type {[string, string[]][]} */ ([
  ['Johann Sebastian Bach', ['johann sebastian bach', 'j s bach', 'js bach', 'bach', 'joh seb bach', 'jean sebastien bach', 'j sebastian bach', 'johann s bach', 'bach johann sebastian', 'bach j s', 'bach js']],
  ['Carl Philipp Emanuel Bach', ['carl philipp emanuel bach', 'c p e bach', 'cpe bach', 'karl philipp emanuel bach', 'bach carl philipp emanuel', 'bach c p e']],
  ['Johann Christian Bach', ['johann christian bach', 'j c bach', 'jc bach', 'bach johann christian', 'bach j c']],
  ['Wilhelm Friedemann Bach', ['wilhelm friedemann bach', 'w f bach', 'wf bach', 'bach wilhelm friedemann']],
  ['Wolfgang Amadeus Mozart', ['wolfgang amadeus mozart', 'w a mozart', 'wa mozart', 'mozart', 'wolfgang a mozart', 'w mozart', 'mozart wolfgang amadeus', 'mozart w a', 'mozart wa']],
  ['Leopold Mozart', ['leopold mozart', 'l mozart', 'mozart leopold']],
  ['Ludwig van Beethoven', ['ludwig van beethoven', 'l van beethoven', 'l v beethoven', 'lv beethoven', 'beethoven', 'ludvig van beethoven', 'ludwig von beethoven', 'beethoven ludwig van', 'beethoven l van', 'beethoven l v']],
  ['Frédéric Chopin', ['frederic chopin', 'frederick chopin', 'frederic francois chopin', 'fryderyk chopin', 'fryderyk franciszek chopin', 'f chopin', 'f f chopin', 'fr chopin', 'chopin', 'chopin frederic', 'chopin f']],
  ['George Frideric Handel', ['george frideric handel', 'georg friedrich handel', 'georg fridrich handel', 'george frederick handel', 'george frederic handel', 'g f handel', 'gf handel', 'handel', 'handel george f', 'handel george frederick', 'handel george frideric', 'handel georg friedrich', 'handel g f']],
  ['Franz Schubert', ['franz schubert', 'franz peter schubert', 'f schubert', 'f p schubert', 'schubert', 'schubert franz']],
  ['Joseph Haydn', ['joseph haydn', 'franz joseph haydn', 'j haydn', 'f j haydn', 'haydn', 'haydn joseph', 'haydn franz joseph']],
  ['Michael Haydn', ['michael haydn', 'johann michael haydn', 'j michael haydn', 'm haydn']],
  ['Antonio Vivaldi', ['antonio vivaldi', 'antonio lucio vivaldi', 'a vivaldi', 'vivaldi', 'vivaldi antonio', 'vivaldi antonio lucio']],
  ['Johannes Brahms', ['johannes brahms', 'j brahms', 'brahms', 'brahms johannes']],
  ['Pyotr Ilyich Tchaikovsky', ['pyotr ilyich tchaikovsky', 'peter ilyich tchaikovsky', 'peter illyich tchaikovsky', 'peter tchaikovsky', 'pyotr tchaikovsky', 'p i tchaikovsky', 'pi tchaikovsky', 'p tchaikovsky', 'peter i tchaikovsky', 'tchaikovsky', 'tschaikowsky', 'p i tschaikowsky', 'chaikovsky', 'tchaikovsky pyotr ilyich']],
  ['Claude Debussy', ['claude debussy', 'claude achille debussy', 'c debussy', 'debussy', 'debussy claude']],
  ['Maurice Ravel', ['maurice ravel', 'm ravel', 'ravel', 'ravel maurice']],
  ['Franz Liszt', ['franz liszt', 'ferenc liszt', 'f liszt', 'liszt', 'liszt franz']],
  ['Robert Schumann', ['robert schumann', 'r schumann', 'schumann', 'schumann robert']],
  ['Clara Schumann', ['clara schumann', 'clara wieck', 'clara wieck schumann', 'c schumann']],
  ['Felix Mendelssohn', ['felix mendelssohn', 'felix mendelssohn bartholdy', 'f mendelssohn', 'mendelssohn', 'mendelssohn bartholdy', 'mendelssohn felix']],
  ['Fanny Mendelssohn', ['fanny mendelssohn', 'fanny hensel', 'fanny mendelssohn hensel']],
  ['Antonín Dvořák', ['antonin dvorak', 'anton dvorak', 'a dvorak', 'dvorak', 'dvorak antonin']],
  ['Sergei Rachmaninoff', ['sergei rachmaninoff', 'sergei rachmaninov', 'sergey rachmaninoff', 'sergey rachmaninov', 'serguei rachmaninov', 'sergeij rachmaninov', 's rachmaninoff', 's rachmaninov', 'rachmaninoff', 'rachmaninov', 'rachmaninoff sergei']],
  ['Erik Satie', ['erik satie', 'eric satie', 'e satie', 'satie', 'satie erik']],
  ['Domenico Scarlatti', ['domenico scarlatti', 'd scarlatti', 'scarlatti', 'scarlatti domenico']],
  ['Alessandro Scarlatti', ['alessandro scarlatti', 'a scarlatti']],
  ['Henry Purcell', ['henry purcell', 'h purcell', 'purcell', 'purcell henry']],
  ['William Byrd', ['william byrd', 'w byrd', 'byrd', 'byrd william']],
  ['John Dowland', ['john dowland', 'j dowland', 'dowland', 'dowland john']],
  ['Claudio Monteverdi', ['claudio monteverdi', 'c monteverdi', 'monteverdi']],
  ['Giovanni Pierluigi da Palestrina', ['giovanni pierluigi da palestrina', 'palestrina', 'g p da palestrina']],
  ['Georg Philipp Telemann', ['georg philipp telemann', 'g p telemann', 'gp telemann', 'telemann', 'telemann georg philipp']],
  ['Arcangelo Corelli', ['arcangelo corelli', 'a corelli', 'corelli']],
  ['François Couperin', ['francois couperin', 'f couperin', 'couperin']],
  ['Jean-Philippe Rameau', ['jean philippe rameau', 'j p rameau', 'rameau']],
  ['Jean-Baptiste Lully', ['jean baptiste lully', 'j b lully', 'lully']],
  ['Johann Pachelbel', ['johann pachelbel', 'j pachelbel', 'pachelbel']],
  ['Dieterich Buxtehude', ['dieterich buxtehude', 'dietrich buxtehude', 'd buxtehude', 'buxtehude']],
  ['Heinrich Schütz', ['heinrich schutz', 'h schutz', 'schutz']],
  ['Girolamo Frescobaldi', ['girolamo frescobaldi', 'g frescobaldi', 'frescobaldi']],
  ['Michael Praetorius', ['michael praetorius', 'm praetorius', 'praetorius']],
  ['Tielman Susato', ['tielman susato', 'tylman susato', 'susato']],
  ['Josquin des Prez', ['josquin des prez', 'josquin despres', 'josquin']],
  ['Tomás Luis de Victoria', ['tomas luis de victoria', 't l de victoria', 'victoria']],
  ['Orlando di Lasso', ['orlando di lasso', 'orlando lasso', 'orlande de lassus', 'lassus', 'lasso']],
  ['Thomas Tallis', ['thomas tallis', 't tallis', 'tallis']],
  ['Orlando Gibbons', ['orlando gibbons', 'o gibbons', 'gibbons']],
  ['Thomas Morley', ['thomas morley', 't morley', 'morley']],
  ['Luca Marenzio', ['luca marenzio', 'marenzio']],
  ['Niccolò Paganini', ['niccolo paganini', 'nicolo paganini', 'n paganini', 'paganini']],
  ['Gioachino Rossini', ['gioachino rossini', 'gioacchino rossini', 'g rossini', 'rossini']],
  ['Giuseppe Verdi', ['giuseppe verdi', 'g verdi', 'verdi']],
  ['Giacomo Puccini', ['giacomo puccini', 'g puccini', 'puccini']],
  ['Vincenzo Bellini', ['vincenzo bellini', 'v bellini', 'bellini']],
  ['Gaetano Donizetti', ['gaetano donizetti', 'g donizetti', 'donizetti']],
  ['Luigi Boccherini', ['luigi boccherini', 'l boccherini', 'boccherini']],
  ['Muzio Clementi', ['muzio clementi', 'm clementi', 'clementi']],
  ['Carl Czerny', ['carl czerny', 'karl czerny', 'c czerny', 'czerny']],
  ['Friedrich Kuhlau', ['friedrich kuhlau', 'f kuhlau', 'kuhlau']],
  ['Anton Diabelli', ['anton diabelli', 'a diabelli', 'diabelli']],
  ['Friedrich Burgmüller', ['friedrich burgmuller', 'johann friedrich franz burgmuller', 'f burgmuller', 'burgmuller']],
  ['Edvard Grieg', ['edvard grieg', 'e grieg', 'grieg']],
  ['Jean Sibelius', ['jean sibelius', 'j sibelius', 'sibelius']],
  ['Camille Saint-Saëns', ['camille saint saens', 'c saint saens', 'saint saens']],
  ['Gabriel Fauré', ['gabriel faure', 'g faure', 'faure']],
  ['Georges Bizet', ['georges bizet', 'g bizet', 'bizet']],
  ['Hector Berlioz', ['hector berlioz', 'h berlioz', 'berlioz']],
  ['César Franck', ['cesar franck', 'c franck', 'franck']],
  ['Charles Gounod', ['charles gounod', 'c gounod', 'gounod']],
  ['Jacques Offenbach', ['jacques offenbach', 'j offenbach', 'offenbach']],
  ['Jules Massenet', ['jules massenet', 'j massenet', 'massenet']],
  ['Edward Elgar', ['edward elgar', 'e elgar', 'elgar']],
  ['Gustav Holst', ['gustav holst', 'g holst', 'holst']],
  ['Ralph Vaughan Williams', ['ralph vaughan williams', 'r vaughan williams', 'vaughan williams']],
  ['Arthur Sullivan', ['arthur sullivan', 'arthur seymour sullivan', 'a sullivan', 'sullivan']],
  ['Gustav Mahler', ['gustav mahler', 'g mahler', 'mahler']],
  ['Anton Bruckner', ['anton bruckner', 'a bruckner', 'bruckner']],
  ['Johann Strauss II', ['johann strauss ii', 'johann strauss jr', 'johann strauss', 'j strauss', 'j strauss ii', 'strauss']],
  ['Richard Strauss', ['richard strauss', 'r strauss']],
  ['Richard Wagner', ['richard wagner', 'r wagner', 'wagner']],
  ['Carl Maria von Weber', ['carl maria von weber', 'c m von weber', 'weber']],
  ['Christoph Willibald Gluck', ['christoph willibald gluck', 'c w gluck', 'gluck']],
  ['Béla Bartók', ['bela bartok', 'b bartok', 'bartok']],
  ['Igor Stravinsky', ['igor stravinsky', 'i stravinsky', 'stravinsky']],
  ['Sergei Prokofiev', ['sergei prokofiev', 'sergey prokofiev', 's prokofiev', 'prokofiev']],
  ['Dmitri Shostakovich', ['dmitri shostakovich', 'dmitry shostakovich', 'd shostakovich', 'shostakovich']],
  ['Modest Mussorgsky', ['modest mussorgsky', 'modest petrovich mussorgsky', 'm mussorgsky', 'mussorgsky']],
  ['Nikolai Rimsky-Korsakov', ['nikolai rimsky korsakov', 'n rimsky korsakov', 'rimsky korsakov']],
  ['Alexander Borodin', ['alexander borodin', 'a borodin', 'borodin']],
  ['Alexander Scriabin', ['alexander scriabin', 'aleksandr scriabin', 'a scriabin', 'scriabin']],
  ['Isaac Albéniz', ['isaac albeniz', 'i albeniz', 'albeniz']],
  ['Enrique Granados', ['enrique granados', 'e granados', 'granados']],
  ['Francisco Tárrega', ['francisco tarrega', 'f tarrega', 'tarrega']],
  ['Fernando Sor', ['fernando sor', 'f sor', 'sor']],
  ['Matteo Carcassi', ['matteo carcassi', 'm carcassi', 'carcassi']],
  ['Mauro Giuliani', ['mauro giuliani', 'm giuliani', 'giuliani']],
  ['Ferdinando Carulli', ['ferdinando carulli', 'f carulli', 'carulli']],
  ['Scott Joplin', ['scott joplin', 's joplin', 'joplin']],
  ['John Philip Sousa', ['john philip sousa', 'j p sousa', 'sousa']],
  ['George Gershwin', ['george gershwin', 'g gershwin', 'gershwin']],
  ['Stephen Foster', ['stephen foster', 'stephen collins foster', 's foster', 'foster']],
  ['William James Kirkpatrick', ['william james kirkpatrick', 'william j kirkpatrick', 'w j kirkpatrick', 'wm j kirkpatrick']],
  ['Charles Hutchinson Gabriel', ['charles hutchinson gabriel', 'charles h gabriel', 'chas h gabriel', 'c h gabriel']],
  ['John Robson Sweney', ['john robson sweney', 'john r sweney', 'j r sweney']],
  ['William Howard Doane', ['william howard doane', 'william h doane', 'w h doane']],
  ['Joseph Barnby', ['joseph barnby', 'j barnby']],
  ['Robert Lowry', ['robert lowry', 'r lowry']],
  ['Lowell Mason', ['lowell mason', 'l mason']],
  ['William Marshall', ['william marshall', 'w marshall']],
  ['Niel Gow', ['niel gow', 'neil gow']],
  ['Nathaniel Gow', ['nathaniel gow']],
  ['James Scott Skinner', ['j scott skinner', 'james scott skinner', 'j s skinner']],
  ['Turlough O’Carolan', ['o carolan', 'ocarolan', 'turlough o carolan', 'turlough carolan', 'carolan']],
  ['Joseph Lincoln Hall', ['joseph lincoln hall', 'j lincoln hall']],
  ['Ira David Sankey', ['ira david sankey', 'ira d sankey']],
  ['Daniel Brink Towner', ['daniel brink towner', 'd b towner', 'daniel b towner']],
  ['Bentley DeForest Ackley', ['bentley deforest ackley', 'b d ackley']],
  ['Lelia Naylor Morris', ['lelia naylor morris', 'mrs c h morris', 'mrs c h naylor morris']],
  ['William Batchelder Bradbury', ['william batchelder bradbury', 'william b bradbury', 'w b bradbury']],
  ['George Coles Stebbins', ['george coles stebbins', 'geo c stebbins', 'george c stebbins', 'g c stebbins']],
  ['Edmund Simon Lorenz', ['edmund simon lorenz', 'e s lorenz']],
  ['Ira Bishop Wilson', ['ira bishop wilson', 'ira b wilson']],
  ['Isaac Hickman Meredith', ['isaac hickman meredith', 'i h meredith']],
  ['Hubert Platt Main', ['hubert platt main', 'hubert p main', 'h p main']],
  ['Edwin Othello Excell', ['edwin othello excell', 'e o excell']],
  ['George Frederick Root', ['george frederick root', 'g f root', 'geo f root']],
  ['James Milton Black', ['james milton black', 'james m black', 'j m black']],
  ['William Augustine Ogden', ['william augustine ogden', 'w a ogden']],
  ['Henry Lake Gilmour', ['henry lake gilmour', 'h l gilmour']],
  ['George Crawford Hugg', ['george crawford hugg', 'geo c hugg', 'george c hugg']],
  ['Hart Pease Danks', ['hart pease danks', 'h p danks']],
  ['Yohei Kato', ['yohei kato', 'yohei kato ae aea']],
  ['Claude Goudimel', ['claude goudimel', 'harmonisatie claude goudimel']],
  ['Francis O’Neill', ['chief f o neill', 'chief f o neillmoderate', 'francis o neill']],
]);

const CANON = new Map();
for (const [canon, aliases] of CANON_LIST) {
  CANON.set(ftsFold(canon), canon);
  for (const a of aliases) CANON.set(ftsFold(a), canon);
}

/** Split an embedded arranger clause from a composer string (e.g. "J.S. Bacharr. A. Smith").
 * @param {string} s */
function splitArranger(s) {
  // Handle "Arranged from Mozart by Lowell Mason"
  const from = /^(?:arr\.|arranged)\s+from\s+(.+?)(?:\s+by\s+(.+))?$/i.exec(s);
  if (from) return { main: from[1].trim(), arr: (from[2] || '').trim() };
  // Require "arr." with a dot (even if glued, e.g. "Bacharr. Smith") or full word with boundary.
  const m = /(?:(?:^|\s|(?<=[a-zA-Z0-9)]))(?:arr\.(?:\s+by)?|harm\.\s+by)|(?:^|\s)(?:arranged(?:\s+for[^:]*?)?\s+by|transcribed\s+by|adapted(?:\s+for[^:]*?)?\s+by|transcription\s+by))\s*[:\-]?\s*(.+)$/i.exec(s);
  if (!m) return { main: s, arr: '' };
  return { main: s.slice(0, m.index).trim(), arr: m[1].trim() };
}

/** Clean a person's name: strip dates/opus/prefixes, fix Last, First and ALL CAPS.
 * @param {string} raw */
function tidyPerson(raw) {
  let s = cleanText(raw);
  if (!s) return '';
  s = s.replace(/^(?:music|composed|written|originally|melody|melodie)\s+(?:by|nach)\s+/i, '');
  s = s.replace(/^(?:harmonisatie|harmonized\s+by|transcribed\s+by)\s*[:\-]?\s*/i, '');
  s = s.replace(/^(?:by|after)\s+/i, '');
  // Strip trailing mojibake bytes (e.g. "Yohei Kato åè æå¹³")
  s = s.replace(/\s+[åæçèéêëìíîïðñòóôõöøùúûü¹²³¤¥¦§¨©ª«¬®¯°±´µ¶·¸º»¼½¾¿\s]{4,}$/, '');
  // Strip parenthesised or trailing dates/years and opus numbers.
  s = s.replace(/\(\s*(?:c\.?|ca\.?|b\.?|d\.?|fl\.?)?\s*\d{3,4}(?:\s*[-–—\/ ]*\s*(?:\d{2,4}|present))?\s*\)/gi, ' ');
  s = s.replace(/\(\s*\d{6,8}\s*\)/g, ' ');
  s = s.replace(/(?:\bop\.?\s*\d+[a-z]?(?:\s*n(?:o|r)?\.?\s*\d+)?|\b(?:bwv|rv|hob|woo)\b\.?\s*\d+.*)$/i, ' ');
  s = s.replace(/\s*\d{4}\s*[-–—]+\s*\d{2,4}\s*$/g, ' ');
  s = s.replace(/(?<=[a-zA-Z])\d{4}\s*[-–—]\s*\d{4}/g, ' ');
  s = s.replace(/\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}$/i, ' ');
  s = s.replace(/\s+\d{4}$/g, ' ');
  s = s.replace(/[?]+$/g, '').replace(/[.,;:/\-–—]+$/, '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (ANON.test(s)) return 'Anonymous';
  if (TRAD.test(s)) return 'Traditional';
  if (PLACEHOLDER.test(s)) return '';
  // Invert "Last, First" (single comma, no "&" or "and")
  const comma = /^([^,&]+),\s*([^,&]+)$/.exec(s);
  if (comma && !/\b(?:jr|sr|ii|iii|iv)\.?$/i.test(comma[2].trim())) {
    s = comma[2].trim() + ' ' + comma[1].trim();
  }
  // Space initials like "J.S.Bach" -> "J. S. Bach"
  s = s.replace(/\b([A-Z])\.(?=[A-Z])/g, '$1. ').replace(/\s+/g, ' ').trim();
  // Lookup canonical composer spelling
  const key = ftsFold(s);
  if (CANON.has(key)) return CANON.get(key);
  // Title-case ALL CAPS or trailing ALL CAPS surnames (e.g. "Frédéric CHOPIN")
  if (/^[A-ZÀ-ÖØ-Þ\s.'-]+$/.test(s) && s.length > 3) {
    s = s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    s = s.replace(/\b([A-Z][a-z]+)\b/g, w => PARTICLES.has(w.toLowerCase()) ? w.toLowerCase() : w);
  } else {
    s = s.replace(/\b([A-ZÀ-ÖØ-Þ]{3,})\b/g, w => w[0] + w.slice(1).toLowerCase());
  }
  const key2 = ftsFold(s);
  if (CANON.has(key2)) return CANON.get(key2);
  return s;
}

/** Tidy composer and arranger from raw fields (CSV + XML).
 * @param {{ composer?: string, artist?: string, arranger?: string }} src */
export function tidyCredits(src) {
  const rawC = cleanText(src.composer), rawA = cleanText(src.arranger), artist = cleanText(src.artist);
  const split = splitArranger(rawC);
  let composer = tidyPerson(split.main);
  if (!composer && artist && !/^misc\b/i.test(artist)) composer = tidyPerson(artist);
  else if (!composer && /^misc\s+traditional$/i.test(artist)) composer = 'Traditional';
  const arrangerRaw = rawA || split.arr;
  const arranger = tidyPerson(arrangerRaw);
  return {
    composerRaw: rawC || (artist && !/^misc\b/i.test(artist) ? artist : ''),
    composer,
    arrangerRaw,
    arranger,
  };
}

// ===================================================================== genres, tags, licence
const GENRE_NAME = /** @type {Record<string, string>} */ ({
  rbfunksoul: 'R&B / Funk / Soul', religiousmusic: 'Religious', worldmusic: 'World',
  hiphop: 'Hip-hop', newage: 'New age', reggaeska: 'Reggae / Ska',
  classical: 'Classical', folk: 'Folk', soundtrack: 'Soundtrack', rock: 'Rock',
  pop: 'Pop', jazz: 'Jazz', electronic: 'Electronic', metal: 'Metal',
  experimental: 'Experimental', country: 'Country', comedy: 'Comedy',
  disco: 'Disco', blues: 'Blues', darkwave: 'Darkwave',
});

/** @param {string} raw */
export function tidyGenres(raw) {
  const s = cleanText(raw);
  if (!s) return '';
  return [...new Set(s.split(/[-,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean)
    .map(g => GENRE_NAME[g] || g[0].toUpperCase() + g.slice(1)))].join(', ');
}

/** @param {string} tags @param {string} [groups] */
export function tidyTags(tags, groups = '') {
  const items = [cleanText(tags), cleanText(groups)].filter(Boolean)
    .flatMap(s => s.split(/[-,;]+/).map(x => x.trim()).filter(x => x.length > 1));
  return [...new Set(items)].slice(0, 32).join(', ');
}

/** @param {string} raw */
export function licenceLabel(raw) {
  const s = cleanText(raw).toLowerCase();
  if (s === 'publicdomain' || s === 'public domain') return 'Public Domain';
  if (s === 'cc-zero' || s === 'cc0' || s === 'cc0 1.0') return 'CC0 1.0';
  return cleanText(raw) || 'Public Domain';
}

// ===================================================================== keys
const KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const PC = /** @type {Record<string, number>} */ ({
  c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, fb: 4, 'e#': 5, f: 5,
  'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11, cb: 11,
});

/** Human key label from song.key and song.scale. @param {number} key @param {string} scale */
export function keyLabel(key, scale) {
  const name = KEY_NAMES[((key | 0) % 12 + 12) % 12];
  const mode = cleanText(scale || 'major').toLowerCase();
  return name + ' ' + mode;
}

/** Parse a user key query like "C", "Cm", "F# minor", "Bb major", "D dorian" -> folded match prefix.
 * @param {string} raw */
export function parseKeyQuery(raw) {
  const s = cleanText(raw).replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!s) return null;
  const m = /^([a-g][#b]?)\s*(?:(m)(?:in(?:or)?)?|(maj(?:or)?|dorian|phrygian|lydian|mixolydian|aeolian))?$/i.exec(s);
  if (!m) return { exact: false, text: fold(s) };
  const pc = PC[m[1].toLowerCase()];
  if (pc == null) return null;
  const tonic = KEY_NAMES[pc].toLowerCase();
  if (!m[2] && !m[3]) return { exact: false, tonic };
  const mode = m[2] ? 'minor' : /^maj/i.test(m[3]) ? 'major' : m[3].toLowerCase() === 'aeolian' ? 'minor' : m[3].toLowerCase();
  return { exact: true, text: tonic + ' ' + mode };
}

// ===================================================================== melody intervals (first 12 of the top line)
const intTok = (/** @type {number} */ d) => (d > 0 ? 'u' + d : d < 0 ? 'd' + (-d) : 's0');

/** First twelve semitone intervals of the top melodic line of a score (works in any key).
 * @param {{ parts?: { drums?: boolean, notes?: { t: number, n: number }[] }[] }} sc */
export function tuneFromScore(sc) {
  const melodic = (sc.parts || []).filter(p => !p.drums && p.notes && p.notes.length >= 2);
  if (!melodic.length) return { tune: '', tokens: '' };
  // Highest melodic part by average pitch of its first 32 notes.
  let top = melodic[0], best = -1;
  for (const p of melodic) {
    const sample = p.notes.slice(0, 32);
    const mean = sample.reduce((a, x) => a + x.n, 0) / sample.length;
    if (mean > best + 0.5) { best = mean; top = p; }
  }
  const sorted = top.notes.slice().sort((a, b) => a.t - b.t || b.n - a.n);
  // One top pitch per distinct onset (chords within 0.02 quarter notes collapse to the highest note).
  const pitches = /** @type {number[]} */ ([]);
  let lastT = -1;
  for (const x of sorted) {
    if (pitches.length >= 13) break;
    if (lastT >= 0 && x.t - lastT < 0.02) continue;
    pitches.push(x.n);
    lastT = x.t;
  }
  if (pitches.length < 2) return { tune: '', tokens: '' };
  const ivs = /** @type {number[]} */ ([]);
  for (let i = 1; i < pitches.length && ivs.length < 12; ++i) ivs.push(pitches[i] - pitches[i - 1]);
  return { tune: ivs.join(' '), tokens: ivs.map(intTok).join(' ') };
}

/** Parse a tune query: either note names ("C D E C", "e5 d#5 e5 b4") or intervals ("+2 +2 -4").
 * @param {string} raw */
export function parseTuneQuery(raw) {
  const s = cleanText(raw).replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!s) return null;
  const toks = s.split(/[\s,]+/).filter(Boolean);
  if (!toks.length || toks.length > 24) return null;
  // Direct interval list: numbers like "+2", "-4", "0", "5"
  if (toks.every(t => /^[+-]?\d{1,2}$/.test(t))) {
    const ivs = toks.map(Number).filter(n => Math.abs(n) <= 48);
    if (!ivs.length) return null;
    return { intervals: ivs, tokens: ivs.map(intTok).join(' ') };
  }
  // Note names, with optional octave: C, C#, Eb4, F#5 ...
  const notes = /** @type {{ pc: number, oct: number | null }[]} */ ([]);
  for (const t of toks) {
    const m = /^([a-g][#b]?)(-?\d)?$/i.exec(t);
    if (!m) return null;
    const pc = PC[m[1].toLowerCase()];
    if (pc == null) return null;
    notes.push({ pc, oct: m[2] != null ? Number(m[2]) : null });
  }
  if (notes.length < 2) return null;
  const ivs = /** @type {number[]} */ ([]);
  let prev = notes[0].oct != null ? notes[0].pc + (notes[0].oct + 1) * 12 : 60 + notes[0].pc;
  for (let i = 1; i < notes.length; ++i) {
    const cur = notes[i];
    let p;
    if (cur.oct != null) {
      p = cur.pc + (cur.oct + 1) * 12;
    } else {
      // Nearest pitch class (-6..+5 semitones) when octaves are omitted.
      let d = ((cur.pc - (prev % 12)) + 12) % 12;
      if (d > 6) d -= 12;
      p = prev + d;
    }
    ivs.push(p - prev);
    prev = p;
  }
  return { intervals: ivs, tokens: ivs.map(intTok).join(' ') };
}

// ===================================================================== RFC 4180 CSV reader
/** Stream-parse a CSV file yielding objects keyed by the header row.
 * @param {string} file @param {(row: Record<string, string>, index: number) => void} onRow */
export function readCsv(file, onRow) {
  const text = fs.readFileSync(file, 'utf8');
  let header = /** @type {string[] | null} */ (null), row = /** @type {string[]} */ ([]), cur = '', inQ = false, n = 0;
  const emit = () => {
    row.push(cur); cur = '';
    if (!header) { header = row.map(h => h.replace(/^\uFEFF/, '').trim()); row = []; return; }
    if (row.length === 1 && row[0] === '') { row = []; return; }
    if (row.length === header.length) {
      const rec = /** @type {Record<string, string>} */ ({});
      for (let k = 0; k < header.length; ++k) rec[header[k]] = row[k];
      onRow(rec, n++);
    }
    row = [];
  };
  for (let i = 0; i < text.length; ++i) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; ++i; }
      else if (c === '"') inQ = false;
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\r') { if (text[i + 1] === '\n') ++i; emit(); }
    else if (c === '\n') emit();
    else cur += c;
  }
  if (cur.length || row.length) emit();
  return n;
}
