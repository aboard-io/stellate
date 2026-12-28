// SPDX-License-Identifier: MIT
// Shared text, composer, key, tune, musical-identity and CSV helpers for the PDMX score batch and server.
// All text from the collection is treated strictly as data, never executed.
import fs from 'node:fs';

// Windows-1252 code points mapped back to bytes 0x80..0x9F for detecting double-encoded UTF-8.
const CP1252 = new Map([
  [0x20AC, 0x80], [0x201A, 0x82], [0x0192, 0x83], [0x201E, 0x84], [0x2026, 0x85], [0x2020, 0x86],
  [0x2021, 0x87], [0x02C6, 0x88], [0x2030, 0x89], [0x0160, 0x8A], [0x2039, 0x8B], [0x0152, 0x8C],
  [0x017D, 0x8E], [0x2018, 0x91], [0x2019, 0x92], [0x201C, 0x93], [0x201D, 0x94], [0x2022, 0x95],
  [0x2013, 0x96], [0x2014, 0x97], [0x02DC, 0x98], [0x2122, 0x99], [0x0161, 0x9A], [0x203A, 0x9B],
  [0x0153, 0x9C], [0x017E, 0x9E], [0x0178, 0x9F],
]);
const UTF8_FATAL = new TextDecoder('utf-8', { fatal: true });
// Valid 2-byte UTF-8 lead bytes for real scripts (Latin-1/Ext-A, Greek, Cyrillic, Hebrew, Arabic).
// Excludes e.g. 0xC9 ('É') so genuine "É…" is never mistaken for UTF-8.
const LEAD2 = new Set([0xC2, 0xC3, 0xC4, 0xC5, 0xC6, 0xC7, 0xC8, 0xCE, 0xCF, 0xD0, 0xD1, 0xD2, 0xD3, 0xD7, 0xD8, 0xD9]);

/** Map a single char code to its Latin-1 / CP1252 byte, or -1 if outside those encodings. @param {number} c */
function toByte(c) {
  if (c <= 0xFF) return c;
  return CP1252.get(c) ?? -1;
}

/** Undo double-encoded UTF-8 (Latin-1/CP1252-decoded UTF-8) where certain, leaving genuine text untouched.
 * @param {string} s */
export function fixMojibake(s) {
  if (!s || !/[^\x00-\x7f]/.test(s)) return s;
  let cur = s;
  for (let pass = 0; pass < 2; ++pass) {
    // Process contiguous runs of Latin-1/CP1252 characters so mixed real-Unicode strings also get fixed.
    let changed = false;
    let out = '';
    for (let i = 0; i < cur.length;) {
      if (toByte(cur.charCodeAt(i)) < 0) { out += cur[i++]; continue; }
      let j = i;
      while (j < cur.length && toByte(cur.charCodeAt(j)) >= 0) ++j;
      const seg = cur.slice(i, j);
      i = j;
      let hasHigh = false;
      const bytes = new Uint8Array(seg.length);
      for (let k = 0; k < seg.length; ++k) {
        const b = toByte(seg.charCodeAt(k));
        bytes[k] = b;
        if (b >= 0xC2) hasHigh = true;
      }
      if (!hasHigh) { out += seg; continue; }
      // Check that every multi-byte UTF-8 sequence in bytes uses a plausible lead byte.
      let ok = true, multi = 0;
      for (let k = 0; k < bytes.length;) {
        const b = bytes[k];
        if (b < 0x80) { ++k; continue; }
        if (b >= 0xC2 && b <= 0xDF) {
          if (!LEAD2.has(b) || k + 1 >= bytes.length || (bytes[k + 1] & 0xC0) !== 0x80) { ok = false; break; }
          ++multi; k += 2;
        } else if (b >= 0xE0 && b <= 0xEF) {
          if (k + 2 >= bytes.length || (bytes[k + 1] & 0xC0) !== 0x80 || (bytes[k + 2] & 0xC0) !== 0x80) { ok = false; break; }
          ++multi; k += 3;
        } else if (b >= 0xF0 && b <= 0xF4) {
          if (k + 3 >= bytes.length || (bytes[k + 1] & 0xC0) !== 0x80 || (bytes[k + 2] & 0xC0) !== 0x80 || (bytes[k + 3] & 0xC0) !== 0x80) { ok = false; break; }
          ++multi; k += 4;
        } else { ok = false; break; }
      }
      if (!ok || !multi) { out += seg; continue; }
      try {
        const dec = UTF8_FATAL.decode(bytes);
        if (dec.length < seg.length && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffd]/.test(dec)) {
          out += dec;
          changed = true;
          continue;
        }
      } catch {}
      out += seg;
    }
    cur = out;
    if (!changed) break;
  }
  return cur;
}

/** Strip control characters (after undoing certain double-encoded UTF-8) and collapse whitespace.
 * @param {unknown} v */
export function cleanText(v) {
  if (v == null) return '';
  const fixed = fixMojibake(String(v));
  const s = fixed.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim();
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

const UMLAUT = /** @type {Record<string, string>} */ ({ ä: 'ae', ö: 'oe', ü: 'ue' });

/** Return search variants for a single raw word (adds German ae/oe/ue digraph when word has ä/ö/ü).
 * @param {string} rawWord */
export function umlautVariants(rawWord) {
  const w = cleanText(rawWord).normalize('NFC').toLowerCase();
  const base = ftsFold(w).replace(/\s+/g, '');
  if (!base) return [];
  if (!/[äöü]/.test(w)) return [base];
  const alt = ftsFold(w.replace(/[äöü]/g, c => UMLAUT[c] || c)).replace(/\s+/g, '');
  return alt && alt !== base ? [base, alt] : [base];
}

/** Folded text for FTS5 indexing with German umlaut digraph aliases (e.g. "Für Elise" -> "fur elise fuer").
 * @param {unknown} v */
export function ftsIndexText(v) {
  const clean = cleanText(v).normalize('NFC').toLowerCase();
  const base = ftsFold(clean);
  if (!base || !/[äöü]/.test(clean)) return base;
  const seen = new Set(base.split(/\s+/));
  const extra = /** @type {string[]} */ ([]);
  for (const raw of clean.split(/[^\p{L}\p{N}]+/u)) {
    if (!raw || !/[äöü]/.test(raw)) continue;
    const alt = ftsFold(raw.replace(/[äöü]/g, c => UMLAUT[c] || c)).replace(/\s+/g, '');
    if (alt && !seen.has(alt)) { seen.add(alt); extra.push(alt); }
  }
  return extra.length ? base + ' ' + extra.join(' ') : base;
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
  ['George Frideric Handel', ['george frideric handel', 'georg friedrich handel', 'georg friedrich haendel', 'georg fridrich handel', 'george frederick handel', 'george frederic handel', 'g f handel', 'g f haendel', 'gf handel', 'handel', 'haendel', 'handel george f', 'handel george frederick', 'handel george frideric', 'handel georg friedrich', 'handel g f']],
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
  ['Heinrich Schütz', ['heinrich schutz', 'heinrich schuetz', 'h schutz', 'schutz', 'schuetz']],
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
  ['Friedrich Burgmüller', ['friedrich burgmuller', 'friedrich burgmueller', 'johann friedrich franz burgmuller', 'f burgmuller', 'burgmuller', 'burgmueller']],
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

/** Split an embedded arranger clause from a composer or lyricist string (e.g. "J.S. Bacharr. A. Smith").
 * @param {string} s */
function splitArranger(s) {
  const from = /^(?:arr\.|arranged)\s+from\s+(.+?)(?:\s+by\s+(.+))?$/i.exec(s);
  if (from) return { main: from[1].trim(), arr: (from[2] || '').trim() };
  const m = /(?:(?:^|\s|(?<=[a-zA-Z0-9)]))(?:arr\.(?:\s+by)?|harm\.\s+by|bearb\.(?:\s+von)?)|(?:^|\s)(?:arranged(?:\s+for[^:]*?)?\s+by|transcribed\s+by|adapted(?:\s+for[^:]*?)?\s+by|transcription\s+by|setting\s+by))\s*[:\-]?\s*(.+)$/i.exec(s);
  if (!m) return { main: s, arr: '' };
  return { main: s.slice(0, m.index).trim(), arr: m[1].trim() };
}

/** Split a trailing or glued opus/catalogue number off a person name (e.g. "F. ChopinOp.9 No.1", "W. A. MozartKV 576").
 * @param {string} s */
function splitOpus(s) {
  const m = /^(.{3,}?)(?:\s+|(?<=[a-z]))((?:op\.?\s*\d+[a-z]?(?:\s*[.,]?\s*n(?:o|r)?\.?\s*\d+)?|k\.?\s*v\.?\s*\d+[a-z]?|k\.\s*\d+[a-z]?|bwv\.?\s*\d+[a-z]?|rv\.?\s*\d+|hob\.?\s*[ivx\d:]+|woo\.?\s*\d+|mwv\.?\s*[a-z]?\s*\d+).*)$/i.exec(s);
  if (!m) return { name: s, opus: '' };
  return { name: m[1].trim(), opus: m[2].trim() };
}

/** Clean a person's name: strip dates/opus/prefixes, fix Last, First and ALL CAPS.
 * @param {string} raw */
function tidyPerson(raw) {
  let s = cleanText(raw);
  if (!s) return '';
  s = s.replace(/^(?:composer|arranger)\s*[:\-]\s*/i, '');
  s = s.replace(/^(?:arr\.(?:\s+by)?|arranged(?:\s+for[^:]*?)?\s+by|adapted(?:\s+for[^:]*?)?\s+by|bearb\.(?:\s+von)?|setting\s+by)\s*[:\-]?\s*/i, '');
  s = s.replace(/^(?:music|composed|written|originally|melody|melodie)\s+(?:by|nach)\s+/i, '');
  s = s.replace(/^(?:harmonisatie|harmonized\s+by|transcribed\s+by)\s*[:\-]?\s*/i, '');
  s = s.replace(/^(?:by|after)\s+/i, '');
  // Strip trailing mojibake bytes (e.g. "Yohei Kato åè æå¹³")
  s = s.replace(/\s+[åæçèéêëìíîïðñòóôõöøùúûü¹²³¤¥¦§¨©ª«¬®¯°±´µ¶·¸º»¼½¾¿\s]{4,}$/, '');
  // Strip parenthesised or trailing dates/years and opus numbers.
  s = s.replace(/\(\s*(?:c\.?|ca\.?|b\.?|d\.?|fl\.?)?\s*\d{3,4}(?:\s*[-–—\/ ]*\s*(?:\d{2,4}|present))?\s*\)/gi, ' ');
  s = s.replace(/\(\s*\d{6,8}\s*\)/g, ' ');
  s = splitOpus(s).name;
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
  const key = ftsFold(s);
  if (CANON.has(key)) return CANON.get(key);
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

/** Tidy composer and arranger from raw fields (CSV + XML, including explicit arranger in lyricist credit).
 * @param {{ composer?: string, artist?: string, arranger?: string, lyricist?: string }} src */
export function tidyCredits(src) {
  const rawC = cleanText(src.composer), rawA = cleanText(src.arranger), artist = cleanText(src.artist), lyricist = cleanText(src.lyricist);
  const split = splitArranger(rawC);
  const op = splitOpus(split.main);
  let composer = tidyPerson(op.name);
  if (!composer && artist && !/^misc\b/i.test(artist)) composer = tidyPerson(artist);
  else if (!composer && /^misc\s+traditional$/i.test(artist)) composer = 'Traditional';
  let arrangerRaw = rawA || split.arr;
  if (!arrangerRaw && lyricist) {
    const lSplit = splitArranger(lyricist);
    if (lSplit.arr) arrangerRaw = lyricist;
  }
  const arranger = tidyPerson(arrangerRaw);
  return {
    composerRaw: rawC || (artist && !/^misc\b/i.test(artist) ? artist : ''),
    composer,
    arrangerRaw,
    arranger,
    opus: op.opus,
  };
}

// ===================================================================== titles & distinguishing subtitles
const HASH_NAME = /^Qm[1-9A-HJ-NP-Za-km-z]{30,}$/;
const BOILERPLATE = /(?:https?:\/\/|www\.|copyright|©|\ball rights reserved\b|musescore\.com|creative commons|page\s+\d+|^\d+$)/i;
const DETAIL_HINT = /\b(?:no\.?|nr\.?|op\.?|bwv|k\.?|kv|hob|mwv|woo|d\.|mvt|mov|part|book|heft|act|scene|allegro|andante|adagio|presto|largo|moderato|vivace|scherzo|menuet|minuet|finale|prelude|fugue|nocturne|etude|valse|waltz|sonata|concerto|variation|major|minor|dur|moll|[a-g][#b♯♭])\b/i;

/** Whether candidate text adds distinguishing information beyond existing title/subtitle/composer.
 * @param {string} cand @param {string[]} existing @param {string[]} ignoreNames */
function addsDetail(cand, existing, ignoreNames) {
  if (!cand || cand.length > 120 || BOILERPLATE.test(cand)) return false;
  const cf = ftsFold(cand);
  if (!cf) return false;
  for (const nm of ignoreNames) if (nm && cf === ftsFold(nm)) return false;
  const exFold = existing.map(ftsFold).filter(Boolean);
  for (const e of exFold) if (e === cf || e.includes(cf)) return false;
  const exWords = new Set(exFold.join(' ').split(/\s+/).filter(Boolean));
  for (const nm of ignoreNames) if (nm) for (const w of ftsFold(nm).split(/\s+/)) exWords.add(w);
  const newWords = cf.split(/\s+/).filter(w => w && w.length > 1 && !exWords.has(w) || /^\d+$/.test(w) && !exWords.has(w));
  return newWords.length > 0;
}

/** Pick clean title and distinguishing subtitle from CSV, XML metadata and filename.
 * Keeps extra work/movement numbers (e.g. "Nocturne, Op. 9, No. 2" when CSV says "Nocturnes Op.9") in subtitle.
 * @param {{ csvSongName?: string, csvTitle?: string, csvSubtitle?: string, xmlMeta?: any, scName?: string, relPath?: string, id?: string, composer?: string, composerRaw?: string, composerOpus?: string }} s */
export function pickTitleSubtitle(s) {
  const xm = s.xmlMeta || {};
  const songName = cleanText(s.csvSongName);
  const csvTitle = cleanText(s.csvTitle);
  const csvSub = cleanText(s.csvSubtitle);
  const xmlTitle = cleanText(xm.title);
  const xmlWork = cleanText(xm.workTitle);
  const xmlWorkNum = cleanText(xm.workNumber);
  const xmlMov = cleanText(xm.movTitle);
  const xmlMovNum = cleanText(xm.movNumber);
  const xmlSub = cleanText(xm.subtitle);
  const scName = cleanText(s.scName);
  const opus = cleanText(s.composerOpus);
  const rawBase = s.relPath ? cleanText(String(s.relPath).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ')) : '';
  const fileBase = rawBase && !HASH_NAME.test(rawBase) && rawBase !== s.id ? rawBase : '';

  const garbled = (/** @type {string} */ t) => /[âÃ][\s\u0080-\u00bf]|\ufffd/.test(t);
  const pickClean = (/** @type {string[]} */ list) => list.find(x => x && !garbled(x)) || list.find(Boolean) || '';

  const title = pickClean([songName, xmlTitle, csvTitle, scName, fileBase]) || String(s.id || '');
  let subtitle = pickClean([xmlSub, csvSub]);
  if (subtitle && ftsFold(subtitle) === ftsFold(title)) subtitle = '';

  // Priority-ordered sources that often distinguish pieces sharing a generic CSV song_name.
  const extras = [
    xmlMov,
    xmlMovNum ? (/^\d+$/.test(xmlMovNum) ? 'No. ' + xmlMovNum : xmlMovNum) : '',
    xmlWorkNum,
    xmlWork,
    xmlTitle,
    csvTitle,
    opus,
    fileBase,
  ];
  // Also inspect XML credit-words for distinguishing opus/number/movement lines.
  const creds = Array.isArray(xm.creditWords) ? xm.creditWords.map(cleanText).filter(Boolean) : [];
  for (const c of creds) {
    if (c.length <= 100 && DETAIL_HINT.test(c) && !BOILERPLATE.test(c)) extras.push(c);
  }

  const ignore = [s.composer || '', s.composerRaw || ''];
  for (const cand of extras) {
    if (!cand || garbled(cand)) continue;
    if (!addsDetail(cand, [title, subtitle], ignore)) continue;
    if (!subtitle) {
      subtitle = cand;
    } else if (/\d/.test(cand) && !/\d/.test(subtitle) && (subtitle.length + cand.length + 3) <= 140) {
      subtitle += ' — ' + cand;
    }
    if (subtitle && /\d/.test(subtitle)) break;
  }
  return { title, subtitle: subtitle.slice(0, 140) };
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

/** Normalise a scale/mode name. @param {string} scale */
function normMode(scale) {
  const m = cleanText(scale || 'major').toLowerCase();
  if (!m || m === 'ionian' || /^maj/.test(m)) return 'major';
  if (m === 'aeolian' || m === 'm' || /^min/.test(m)) return 'minor';
  return m;
}

/** Human key label from song.key and song.scale. @param {number} key @param {string} scale */
export function keyLabel(key, scale) {
  const name = KEY_NAMES[((key | 0) % 12 + 12) % 12];
  return name + ' ' + normMode(scale);
}

/** Structured key info for indexing (pitch class 0..11 + normalised mode + human label).
 * @param {number} key @param {string} scale */
export function keyInfo(key, scale) {
  const pc = ((key | 0) % 12 + 12) % 12;
  const mode = normMode(scale);
  return { pc, mode, label: KEY_NAMES[pc] + ' ' + mode };
}

/** Parse a user key query like "C", "Cm", "F# minor", "Gb min", "Bb major", "D dorian" -> { pc, mode }.
 * @param {string} raw */
export function parseKeyQuery(raw) {
  const s = cleanText(raw)
    .replace(/[♯＃]/g, '#')
    .replace(/[♭ｂ]/g, 'b')
    .replace(/\bsharp\b/gi, '#')
    .replace(/\bflat\b/gi, 'b');
  if (!s) return null;
  const modeOnly = /^(maj(?:or)?|min(?:or)?|ionian|dorian|phrygian|lydian|mixolydian|aeolian|locrian)$/i.exec(s);
  if (modeOnly) return { pc: -1, mode: normMode(modeOnly[1]) };
  const m = /^([a-g])\s*([#b])?\s*(?:(m)(?:in(?:or)?)?|(maj(?:or)?|ionian|dorian|phrygian|lydian|mixolydian|aeolian|locrian))?$/i.exec(s);
  if (!m) return null;
  const pc = PC[(m[1] + (m[2] || '')).toLowerCase()];
  if (pc == null) return null;
  const mode = m[3] ? 'minor' : m[4] ? normMode(m[4]) : '';
  return { pc, mode };
}

// ===================================================================== melody intervals & musical identity
const intTok = (/** @type {number} */ d) => (d > 0 ? 'u' + d : d < 0 ? 'd' + (-d) : 's0');

/** First 12/24 semitone intervals and middle anchor of the top melodic line of a score (key-invariant).
 * @param {{ parts?: { drums?: boolean, notes?: { t: number, n: number }[] }[] }} sc */
export function tuneFromScore(sc) {
  const melodic = (sc.parts || []).filter(p => !p.drums && p.notes && p.notes.length >= 2);
  if (!melodic.length) return { tune: '', tokens: '', open: '', mid: '' };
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
    if (lastT >= 0 && x.t - lastT < 0.02) continue;
    pitches.push(x.n);
    lastT = x.t;
  }
  if (pitches.length < 2) return { tune: '', tokens: '', open: '', mid: '' };
  const openIvs = /** @type {number[]} */ ([]);
  for (let i = 1; i < pitches.length && openIvs.length < 24; ++i) openIvs.push(pitches[i] - pitches[i - 1]);
  const ivs12 = openIvs.slice(0, 12);
  const midIvs = /** @type {number[]} */ ([]);
  if (pitches.length >= 26) {
    const start = Math.floor(pitches.length * 0.4);
    for (let i = start + 1; i < pitches.length && midIvs.length < 12; ++i) midIvs.push(pitches[i] - pitches[i - 1]);
  }
  return {
    tune: ivs12.join(' '),
    tokens: ivs12.map(intTok).join(' '),
    open: openIvs.join(' '),
    mid: midIvs.join(' '),
  };
}

/** Parse a tune query: note names ("C D E C", "e5 d#5 e5 b4") or intervals ("+2 +2 -4"), capped at 12 intervals.
 * @param {string} raw */
export function parseTuneQuery(raw) {
  const s = cleanText(raw).replace(/[♯＃]/g, '#').replace(/[♭ｂ]/g, 'b');
  if (!s) return null;
  const toks = s.split(/[\s,]+/).filter(Boolean);
  if (!toks.length || toks.length > 64) return null;
  if (toks.every(t => /^[+-]?\d{1,2}$/.test(t))) {
    const ivs = toks.map(Number).filter(n => Math.abs(n) <= 48).slice(0, 12);
    if (!ivs.length) return null;
    return { intervals: ivs, tokens: ivs.map(intTok).join(' ') };
  }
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
  for (let i = 1; i < notes.length && ivs.length < 12; ++i) {
    const cur = notes[i];
    let p;
    if (cur.oct != null) {
      p = cur.pc + (cur.oct + 1) * 12;
    } else {
      let d = ((cur.pc - (prev % 12)) + 12) % 12;
      if (d > 6) d -= 12;
      p = prev + d;
    }
    ivs.push(p - prev);
    prev = p;
  }
  return { intervals: ivs, tokens: ivs.map(intTok).join(' ') };
}

/** Parse a space-separated interval string to numbers. @param {string} s */
export function parseIntervals(s) {
  if (!s) return [];
  return s.split(' ').map(Number);
}

/** Whether an interval sequence has enough melodic variety to identify a piece (rejects 0 0 0 0 ...).
 * @param {number[]} ivs */
export function isDistinctiveTune(ivs) {
  if (ivs.length < 6) return false;
  const uniq = new Set(ivs);
  if (uniq.size < 3) return false;
  let zeros = 0;
  for (const x of ivs) if (x === 0) ++zeros;
  return zeros * 4 <= ivs.length * 3;
}

/** Best shifted alignment overlap (0..1) of two interval arrays over small offsets (-maxShift..+maxShift).
 * @param {number[]} a @param {number[]} b @param {number} [maxShift] */
function seqOverlap(a, b, maxShift = 2) {
  const minLen = Math.min(a.length, b.length);
  if (!minLen) return 0;
  let best = 0;
  for (let sh = -maxShift; sh <= maxShift; ++sh) {
    let matches = 0, compared = 0;
    for (let i = 0; i < a.length; ++i) {
      const j = i + sh;
      if (j < 0 || j >= b.length) continue;
      ++compared;
      if (a[i] === b[j]) ++matches;
    }
    if (compared >= Math.min(minLen, Math.max(3, minLen - Math.abs(sh)))) {
      const score = matches / compared;
      if (score > best) best = score;
    }
  }
  return best;
}

/** Whether two converted scores represent the same or nearly the same piece of music (for deduplication).
 * @param {{ openIvs: number[], midIvs: number[], bars: number, rawNotes: number, metre: string, titleFold: string }} a
 * @param {{ openIvs: number[], midIvs: number[], bars: number, rawNotes: number, metre: string, titleFold: string }} b
 * @param {boolean} sameCsvGroup */
export function isSameMusic(a, b, sameCsvGroup) {
  const minOpen = Math.min(a.openIvs.length, b.openIvs.length);
  const barRatio = Math.max(a.bars, b.bars) / Math.max(1, Math.min(a.bars, b.bars));
  const noteRatio = Math.max(a.rawNotes, b.rawNotes) / Math.max(1, Math.min(a.rawNotes, b.rawNotes));

  // Case 1: Empty or tiny tune (< 6 intervals): only fold within the same CSV group when prefix matches exactly.
  if (minOpen < 6) {
    if (!sameCsvGroup) return false;
    if (minOpen >= 3) {
      return seqOverlap(a.openIvs, b.openIvs, 0) === 1 && barRatio <= 4 && noteRatio <= 6;
    }
    return a.bars === b.bars && a.rawNotes === b.rawNotes && a.metre === b.metre && !!a.titleFold && a.titleFold === b.titleFold;
  }

  // Case 2: Both have >= 6 opening intervals.
  const sOpen = seqOverlap(a.openIvs, b.openIvs, 2);
  const distinctOpen = isDistinctiveTune(a.openIvs) && isDistinctiveTune(b.openIvs);

  if (!distinctOpen) {
    // Degenerate opening (e.g. "0 0 0 0 ..."): require distinctive matching middle section AND close length/notes.
    if (sOpen < 0.85) return false;
    if (!isDistinctiveTune(a.midIvs) || !isDistinctiveTune(b.midIvs)) return false;
    return seqOverlap(a.midIvs, b.midIvs, 3) >= 0.75 && barRatio <= 1.5 && noteRatio <= 2.0;
  }

  if (sOpen < 0.80) return false;

  // Check length & note content compatibility (allow wider ratio for arrangements in same CSV group).
  const maxBars = sameCsvGroup ? 2.5 : 2.1;
  const maxNotes = sameCsvGroup ? 3.5 : 2.4;
  if (barRatio > maxBars || noteRatio > maxNotes) {
    // Allow solo reduction vs full ensemble of the exact same piece when bars match closely and CSV agrees.
    if (!(sameCsvGroup && barRatio <= 1.25 && noteRatio <= 5.5 && sOpen >= 0.85)) return false;
  }

  // When both pieces have a middle anchor and very similar bar counts, guard against unrelated pieces sharing an opening motif.
  if (a.midIvs.length >= 8 && b.midIvs.length >= 8 && barRatio <= 1.15) {
    const sMid = seqOverlap(a.midIvs, b.midIvs, 3);
    if (sMid < 0.35 && sOpen < 0.92 && !(sameCsvGroup && sOpen >= 0.85)) return false;
  }
  return true;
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
