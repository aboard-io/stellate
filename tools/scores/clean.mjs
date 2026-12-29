#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Repeatable metadata cleaning pass over a converted PDMX SQLite database.
//   node tools/scores/clean.mjs [IN_SQLITE] [--out OUT_SQLITE] [--report-joins FILE] [--reshelf]
// Never deletes rows, never alters score ids or score_spl BLOBs, and keeps raw columns intact.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  AUTHORITIES, AMBIGUOUS_SURNAMES, COLLECTORS, COMPOSER_TABLE, GENERIC_WORK_TITLES, GIVEN_NAMES,
  KEEP_ARTISTS, KEEP_MIXED, KEEP_UPPER, MINOR_DE, MINOR_EN, MINOR_FR, MINOR_IT_ES_PT,
  NOT_COMPOSER_WORDS, NOTHING_TITLES, SHELVES, SONG_CREDITS, TUNE_BOOK_PREFIXES,
} from './clean-rules.mjs';
import { buildSummary, ensureCleanColumns, ensureIndexes } from './db.mjs';
import { cleanText, fixMojibake, ftsFold, ftsIndexText, isDistinctiveTune, keyInfo, parseIntervals } from './text.mjs';
import { familiarSong } from './songs.mjs';
import { keyFromNotes } from './mode.mjs';
import { assignWorks } from './identity.mjs';
import { coreWorkTitle, extractCatalogue } from './works.mjs';
export { extractCatalogue } from './works.mjs';

// ===================================================================== lookup maps built from clean-rules.mjs
/** @type {Map<string, { name: string, death: number | null }>} */
const CANON_MAP = new Map();
/** @type {Map<string, number | null>} */
const DEATH_BY_CANON = new Map();
for (const [name, death, aliases] of COMPOSER_TABLE) {
  DEATH_BY_CANON.set(name, death);
  CANON_MAP.set(ftsFold(name), { name, death });
  for (const a of aliases) CANON_MAP.set(ftsFold(a), { name, death });
}

for (const [name, , death, aliases] of AUTHORITIES) {
  for (const a of aliases) CANON_MAP.set(ftsFold(a), { name, death });
}

// ===================================================================== broken text detection & repair
const MOJIBAKE_RE = /(?:Ð[À-ÿ\w]|Ñ[À-ÿ\w]|ÐÑ|ÐÐ|ã[ã¼ª¹¾²³º»½ç]|æ[µ-ÿ]{2}|å[ãæçèé]{2}|ç[³µ-ÿ]{2}|é[åæçèéêëìíîï¾]|à[ª-¿]{2}|Ø[³µ-ÿ\s]*Ù|Ù[ØÙ]|ØÙ|ë[íìî]{2}|ì[ëíî]{2}|Ã[¤©¶¼±]|â[™€œ]\s|ï¼|\ufffd)/;
const MOJIBAKE_RUN_RE = /[\u00c0-\u00ff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u2013-\u2026\u2122¹²³¤¥¦§¨©ª«¬®¯°±´µ¶·¸º»¼½¾¿\s]{3,}/g;

/** Whether a string still contains irrecoverable mojibake (UTF-8 decoded as Latin-1 with lost bytes).
 * @param {string} s */
export function isBrokenText(s) {
  if (!s) return false;
  return MOJIBAKE_RE.test(s);
}

/** Mend double-encoded UTF-8 where certain, and strip isolated broken parentheticals or trailing garbled runs.
 * @param {string} raw */
export function repairText(raw) {
  let s = cleanText(fixMojibake(String(raw || '')));
  if (!s) return '';
  if (!isBrokenText(s)) return s;
  // Strip parenthesised garbled runs when clean text exists outside them (e.g. "Broken Doll March (åãã...)").
  s = s.replace(/\s*\(([^()]{2,})\)/g, (m, inner) => isBrokenText(inner) ? '' : m).trim();
  // Strip trailing or leading mojibake runs if meaningful clean text remains.
  if (isBrokenText(s)) {
    const stripped = s.replace(MOJIBAKE_RUN_RE, seg => isBrokenText(seg) ? ' ' : seg).replace(/\s+/g, ' ').trim();
    const letters = stripped.replace(/[^A-Za-z0-9\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu, '');
    if (letters.length >= 3 && !isBrokenText(stripped)) s = stripped.replace(/^[\s\-–—:,/|]+|[\s\-–—:,/|]+$/g, '').trim();
  }
  return s;
}

// ===================================================================== date extraction
/** Parse birth, death, and work/copyright years from raw credit text before stripping dates.
 * @param {string} text */
export function parseYears(text) {
  let birth = /** @type {number | null} */ (null);
  let death = /** @type {number | null} */ (null);
  let workYear = /** @type {number | null} */ (null);
  if (!text) return { birth, death, workYear };
  // Span like (1668-1733), (1535?-1592), 1824 - 1896
  const span = /\b(?:c\.?|ca\.?)?\s*(\d{4})\??\s*[-–—\/]\s*(?:c\.?|ca\.?)?\s*(\d{4})\??\b/.exec(text);
  if (span) {
    const a = Number(span[1]), b = Number(span[2]);
    if (a >= 1100 && a <= 2026 && b >= a && b <= 2026) {
      if (b - a >= 15) { birth = a; death = b; } else { workYear = b; }
    }
  }
  // Concatenated 8-digit birth+death like (16781741)
  if (death == null) {
    const cat8 = /\(\s*(\d{4})(\d{4})\s*\)/.exec(text);
    if (cat8) {
      const a = Number(cat8[1]), b = Number(cat8[2]);
      if (a >= 1100 && a <= 2026 && b >= a + 15 && b <= 2026) { birth = a; death = b; }
    }
  }
  // Open-ended birth like (b. 1968) or (1968-)
  if (birth == null) {
    const bHit = /\b(?:b\.?|born)\s*(\d{4})\b|\(\s*(\d{4})\s*[-–—]\s*(?:present)?\s*\)/i.exec(text);
    if (bHit) {
      const y = Number(bHit[1] || bHit[2]);
      if (y >= 1100 && y <= 2026) birth = y;
    }
  }
  // Explicit death like (d. 1750)
  if (death == null) {
    const dHit = /\b(?:d\.?|died)\s*(\d{4})\b/i.exec(text);
    if (dHit) {
      const y = Number(dHit[1]);
      if (y >= 1100 && y <= 2026) death = y;
    }
  }
  // Single year (copyright, composition, publication, e.g. "1800", "2016", "(1968)")
  const allY = [...text.matchAll(/\b(1[4-9]\d{2}|20[0-2]\d)\b/g)].map(x => Number(x[1]));
  if (allY.length && birth == null && death == null) {
    workYear = Math.max(...allY);
  }
  return { birth, death, workYear };
}

// ===================================================================== tune-book code extraction
const TUNE_CODE_PREFIX_PAT = [...TUNE_BOOK_PREFIXES].sort((a, b) => b.length - a.length).join('|');
const TUNE_CODE_RE = new RegExp(`(?:\\s*[.,;/-]\\s*|\\s+|^)\\b((?:HS\\.dGJ|LHS\\.Th\\.\\d+|HS\\.\\d+\\.Vanpelt|HS\\.Wdb|Hs\\.Balmer|${TUNE_CODE_PREFIX_PAT})\\.[A-Za-z0-9.]+)\\b`, 'g');
const TUNE_CODE_ANY_RE = new RegExp(`\\b(?:HS\\.dGJ|LHS\\.Th\\.\\d+|HS\\.\\d+\\.Vanpelt|HS\\.Wdb|Hs\\.Balmer|${TUNE_CODE_PREFIX_PAT})\\.\\d{1,4}[a-z]?\\b`);

/** Extract tune-book manuscript codes (e.g. "ET.14", "JWDM.52", "VWMLa.054", "HS.dGJ.073") from a string.
 * @param {string} s */
export function extractTuneCodes(s) {
  if (!s) return { text: '', codes: /** @type {string[]} */ ([]) };
  const codes = /** @type {string[]} */ ([]);
  const cleaned = s.replace(TUNE_CODE_RE, (m, code) => {
    if (!/\d/.test(code)) return m;
    codes.push(code);
    return ' ';
  }).replace(/\s*[,;/\-]\s*$/, '').replace(/\s+/g, ' ').trim();
  return { text: cleaned, codes };
}

// ===================================================================== composer cleaning (Items 1, 2, 3)
const ANON_RE = /^(?:anon\.?|anonymous|unattributed|unknown|urheber\s+unbekannt.*|anonym(?:e|us)?|desconhecido|sconosciuto|anónimo|anonimo|onbekend|nieznany|unbekannt|\(unknown\)|\(anonim\)|anonim)$/i;
const TRAD_RE = /^(?:trad\.?|traditional(?:\s+(?:irish|scottish|english|welsh|american|french|german|italian|spanish|polish|russian|swedish|norwegian|japanese|chinese|folk|song|tune|air|melody|carol|hymn|spiritual))?|tradicional|traditionell|traditionnel|traditioneel|folk(?:\s+(?:song|tune|melody))?|misc\s+traditional|volkslied|volksweise|popular|african[- ]american\s+spiritual|negro\s+spiritual|irish\s+trad\.?|scottish\s+trad\.?|japanese\s+folk\s+song|english\s+folk\s+song|american\s+folk\s+song|traditional\s+air)$/i;
const KEY_ONLY_RE = /^['"]?[a-g](?:[#b♯♭î]|[- ]?(?:sharp|flat))?\s*(?:major|minor|maj\.?|min\.?|dur|moll)['"]?$/i;
const LEADING_KEY_RE = /^(?:[a-g](?:[#b♯♭î]|[- ]?(?:sharp|flat))?\s*(?:major|minor|maj\.?|min\.?)\s*)(?=[A-ZÀ-ÖØ-Þ])/i;
const GLUED_TEMPO_RE = /(?<=[a-z])(?:moderate|slowly|slow|fast|lively|tenderly|brightly|cheerfully|joyfully|reverently|vigorously|allegro|andante|adagio|largo|moderato|presto|vivace)$/i;
const EPITHET_RE = /\s+(?:bolognese|veneziano|romano|fiorentino|napoletano|veronese|modenese|cremonese|mantovano|padovano|senese|milanese|da\s+bologna)$/i;
const PARTICLES = new Set(['van', 'von', 'de', 'di', 'da', 'du', 'del', 'della', 'des', 'la', 'le', 'der', 'den', 'zu', 'al', 'el', 'y', 'e', 'd’', "d'"]);

/** Whether a string looks like a MuseScore / internet username handle rather than a composer name.
 * @param {string} s @param {string} rawOrig */
export function isHandle(s, rawOrig) {
  if (!s) return false;
  const low = s.toLowerCase();
  if (KEEP_ARTISTS.has(low) || CANON_MAP.has(ftsFold(s))) return false;
  if (!/\s/.test(s) && /[a-z]{2}[A-Z][a-z]/.test(s) && !/^(Mc|Mac|De|Le|Van)[A-Z]/.test(s)) return true;
  if (/[_@]/.test(s) || /^https?:|^www\./i.test(s)) return true;
  if (/^user\d+/i.test(s)) return true;
  // Single unspaced token mixing letters and digits (e.g. nom123456, rayhidalgo98, 2.0music); keep short uppercase codes like RJD2
  if (!/\s/.test(s) && /[a-z]/i.test(s) && /\d/.test(s) && (s.length >= 6 || /[a-z]/.test(s))) return true;
  // Single all-lowercase word >= 5 chars in original raw field with no spaces (e.g. katecuttill, thebig, infspr)
  if (!/\s/.test(s) && rawOrig && rawOrig === rawOrig.toLowerCase() && /^[a-z0-9.-]{5,}$/.test(s)) return true;
  return false;
}

/** Whether a cleaned string is clearly NOT a composer (key, number, punctuation, dance form, placeholder).
 * @param {string} s @param {string} rawOrig */
export function isNotComposer(s, rawOrig) {
  if (!s) return true;
  const trimmed = s.replace(/^['"‘’“”()\[\]]+|['"‘’“”()\[\]]+$/g, '').trim();
  if (!trimmed || trimmed.replace(/[^A-Za-z\p{L}]/gu, '').length <= 1) return true;
  if (/^[\d\s.,:/#\-?!+*=@&()\[\]]+$/.test(trimmed)) return true;
  if (!/\p{L}/u.test(trimmed)) return true;
  if (KEY_ONLY_RE.test(trimmed)) return true;
  const f = ftsFold(trimmed);
  if (!f || NOT_COMPOSER_WORDS.has(f)) return true;
  if (isBrokenText(trimmed)) return true;
  if (isHandle(trimmed, rawOrig)) return true;
  return false;
}

/** Clean a person string (strips URLs, dates, keys, opus, epithets, glued tempos, role prefixes).
 * @param {string} raw @param {string} [titleHint] */
export function cleanPersonCore(raw, titleHint = '') {
  let s = repairText(raw)
    .replace(/\s*\((arr\.|arranged|transcribed|edited|harm\.)([^()]*)\)$/i, ' $1$2')
    .replace(/^(?:words|lyrics?|text|performed by)\b.+?(?:music|melody|composed)\s*(?:by|:)\s*/i, '')
    .replace(/^(.+?)(?:\s+|\b)(?:lyrics?|words|text|performed)\s*:\s*.+$/i, '$1')
    .replace(/(?:revised\s+and\s+)?arranged\s*by\s*(?:the composer\b)?/ig, ' Arranged by ')
    .replace(/realizations?\s+by\s*|arr(?:gt|j)\s*:\s*/ig, ' Arranged by ')
    .replace(/\s*arranged by\s*$/i, '')
    .replace(/^(?:opb|after|as (?:sung|played) by|performed by|original artist|sung by|uploaded by|words by|lyrics? by|paroles de|text by)\b.*$/i, '')
    .replace(/^(?:words (?:and|&) music by|paroles et musique|compuesto por|musique|musica de)\s*:?\s*/i, '')
    .replace(/(?:arreglo|arreglado por|bearbeitet von|transcription by|arrangement by|arrg\.|transcr\.|harm\.|orch\.)\s*:?\s*/ig, ' Arranged by ')
    .replace(/(?:lyrics?|words|text|performed|sung)\s+(?:by|de)\s+.*$/i, '')
    .replace(/^(?:ce|this)\s+.+\s+(?:es|is)\s+.*$/i, '')
    .replace(/^(?:original )?composer\s*:?\s+/i, '')
    .replace(/^.*?original composer:\s*/i, '')
    .replace(/^(?:arrangement|transcription|transcriber)\s*:\s*/i, 'Arranged by ')
    .replace(/^(?:irish|english|scottish|welsh|french) traditional$/i, 'Traditional')
    .replace(/^(?:traditional (?!harmonized|arranged|arr\.)|traditionnel |traditioneel |oral tradition|no\.? ?\d+ .*\bms\b).*$/i, 'Traditional')
    .replace(/^(?:collected by|transcriere de)\s+/i, 'Arranged by ')
    .replace(/^music (?:and|&) lyrics by\s*/i, '')
    .replace(/^arr(?:angement)?\s*[:.]\s*/i, 'Arranged by ')
    .replace(/^(?:transcribed|arranged|composed and)$/i, '')
    .replace(/^lyrics? by\b.*$/i, '').trim();
  if (!s) return { name: '', attributed: false, arrangerOut: '', opus: '', collection: '' };
  let attributed = false, arrangerOut = '', opus = '', collection = '';

  // Strip URLs and promotional tails (e.g. "Full playthrough and more at https://...")
  s = s.replace(/(?:full\s+playthrough.*|if\s+you\s+want\s+to\s+donate.*|https?:\/\/\S+|www\.\S+)/gi, ' ').trim();

  // Manuscript / Dutch carillon / Thysius lute book / tune-book collection / folk informant special strings
  if (s.length > 85 && s.split(/\s+/).length >= 12) return { name: '', attributed: false, arrangerOut: '', opus: '', collection: '' };
  if (/handschrift.*thysius/i.test(s)) return { name: 'Anonymous', attributed: false, arrangerOut: '', opus: '', collection: 'Thysius Lute Book' };
  if (/vergaedert.*gr[uú]ijtters/i.test(s)) return { name: '', attributed: false, arrangerOut: 'Joannes de Gruijtters', opus: '', collection: 'De Gruijtters Carillon Book' };
  if (/toegeschreven\s+aan\s+wandembrille/i.test(s)) return { name: 'Gaspard Joseph Wandembrille', attributed: true, arrangerOut: '', opus: '', collection: '' };
  if (/^handschrift\s+balmer/i.test(s)) return { name: 'Anonymous', attributed: false, arrangerOut: '', opus: '', collection: 'Balmer Manuscript' };
  if (/joe\s+buchanan'?s\s+scottish\s+tome/i.test(s)) return { name: 'Traditional', attributed: false, arrangerOut: '', opus: '', collection: "Joe Buchanan's Scottish Tome" };
  if (/william\s+clarke\s+of\s+feltwell/i.test(s)) return { name: 'Traditional', attributed: false, arrangerOut: '', opus: '', collection: 'William Clarke of Feltwell' };
  if (/^(?:teton\s+sioux|skidi\s+and\s+chaui|chippewa|pawnee|ute\s+music|papago|mandan|hidatsa|menominee)\b/i.test(s)) {
    return { name: 'Traditional', attributed: false, arrangerOut: '', opus: '', collection: s };
  }
  if (/^(?:taken\s+down\s+from\b|in\s+hand\s+[a-z0-9]\b|hand\s+of\b)/i.test(s)
    || /\b(?:coll\.\s|transcr?ibed\s+to\s+abc\b|zongorára\s+és\s+kórusra)\b/i.test(s)
    || /\(c\.\s*\d{2}\)\s+[A-Z]/.test(s)) {
    return { name: 'Traditional', attributed: false, arrangerOut: '', opus: '', collection: '' };
  }
  if (/^['"(]?(?:old\s+(?:english|irish|scottish|welsh|french|german)|traditional\s+[\w\s-]{2,28})['")]?$/i.test(s)) {
    return { name: 'Traditional', attributed: false, arrangerOut: '', opus: '', collection: '' };
  }
  if (/^(?:anonymous|anon\.?)\b.*(?:first\s+publication|publication|manuscript|century|ms\.?|\d{4})/i.test(s)) {
    return { name: 'Anonymous', attributed: false, arrangerOut: '', opus: '', collection: '' };
  }
  if (/^(?:words|lyricists?|lyrics|text)\s*[:\-]/i.test(s) || /^ex\.\s*\d/i.test(s) || /\b(?:parish\s+choir|selection\s+of\s+tunes)\b/i.test(s)) {
    return { name: '', attributed: false, arrangerOut: '', opus: '', collection: '' };
  }

  // Strip CPDL "<Title> - <Composer>" or glued "<Title> <Composer>" prefix when matching the row's title
  if (titleHint) {
    const th = repairText(titleHint);
    if (th.length >= 4) {
      const dashIdx = s.search(/\s[-–—]\s/);
      if (dashIdx >= 4 && ftsFold(s.slice(0, dashIdx)) === ftsFold(th)) {
        s = s.slice(dashIdx).replace(/^\s[-–—]\s+/, '').trim();
      } else if (th.length >= 6 && s.length > th.length + 4 && s.toLowerCase().startsWith(th.toLowerCase() + ' ')) {
        const rest = s.slice(th.length + 1).trim();
        if (/^[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ.'-]+\s+[A-ZÀ-ÖØ-Þ]/.test(rest)) s = rest;
      }
    }
  }

  // Strip parenthesised leading hymn-tune names like "(St. Peter) Alexander Robert Reinagle 1836"
  s = s.replace(/^\([^)]{2,30}\)\s+(?=[A-ZÀ-ÖØ-Þ])/, '');

  // Attribution markers
  if (/^(?:attributed\s+to|attr\.?|naar\s+(?:een\s+)?origineel\s+van|after|nach)\s+/i.test(s) || /^\(\?\)\s*/.test(s) || /\(\?\)\s*$/.test(s)) {
    attributed = true;
    s = s.replace(/^(?:attributed\s+to|attr\.?|naar\s+(?:een\s+)?origineel\s+van|after|nach)\s+/i, '')
      .replace(/^\(\?\)\s*/, '').replace(/\s*\(\?\)\s*$/, '').trim();
  }

  // Entire string is an arranger/editor/collector/transcriber clause ("Arranged by W. B. Laybourn", "Arr. Rahil Lakhman")
  const wholeArr = /^(?:(?:collected\s+and\s+)?(?:arranged|arrnaged|arrang[ée?]\s+par|transcribed|edited|adapted|harmonized|harmonised|setting|notated|recorded|sung|donated|as\s+played)(?:\s+for\s+[^:]*?)?(?:\s+by)?\b|(?:arr|ed)\.(?:\s+by\b)?(?=\s|[:\-])|arranjo|adaptação|adaptacao|hand\s+of|in\s+hand\s+[a-z])\s*[:\-]?\s*(.+)$/i.exec(s);
  if (wholeArr) {
    const rest = wholeArr[1].trim();
    // Handle "Arranged from Mozart by Lowell Mason"
    const fromM = /^from\s+(.+?)(?:\s+by\s+(.+))?$/i.exec(rest);
    if (fromM) {
      s = fromM[1].trim();
      if (fromM[2]) arrangerOut = fromM[2].trim();
    } else {
      return { name: '', attributed: false, arrangerOut: rest, opus: '', collection: '' };
    }
  }

  // Split embedded arranger / editor / lyricist clauses ("Anton Bruckner Edited by Alexander Reuter", "Tchaikovsky (1840 - 1893)Arranged by ...")
  const emb = /(?:(?:^|\s|(?<=[a-zA-Z0-9)]))(?:arr[.:](?:\s+by)?|arrnaged\s+by|arregment\s+by|arrang[ée?]\s+par|ed\.(?:\s+by)?|harm\.\s+by|bearb\.(?:\s+von)?|(?:piano|guitar|organ|choral|vocal|string)\s+arrangement\s+by|arranged(?:\s+for[^:]*?)?\s+by|edited\s+by|transcribed\s+by|adapted(?:\s+for[^:]*?)?\s+by)|(?:^|\s)(?:herausgegeben\s+von|hrsg\.\s*(?:von)?|redigiert\s+von|transcription\s+by|setting\s+by|text\s*:|words\s*:|lyrics\s*:|lyricists?\s*:|arranjo\s*:|adaptação\s*:))\s*[:\-]?\s*(.+)$/i.exec(s);
  if (emb && emb.index > 1) {
    if (!/^(?:text|words|lyrics?|lyricist)\s*:/i.test(emb[0].trim())) arrangerOut = emb[1].trim();
    s = s.slice(0, emb.index).trim();
  }

  // Strip leading musical keys glued onto early American composers ("A MajorOliver Holden", "G Major Jeremiah Ingalls")
  s = s.replace(LEADING_KEY_RE, '').trim();

  // Strip leading role prefixes & punctuation
  s = s.replace(/^[-–—.,:;?'\s]+/, '');
  s = s.replace(/^(?:original\s+(?:music|artist)|composer|music|composed|written|originally|melody|melodie|tune|air|original|par|from)\s*(?:by|von|de|nach|:|-)\s*/i, '');
  s = s.replace(/^(?:original\s+artist|composer|music|composed|melody|melodie)\s*[:\-]\s*/i, '');
  s = s.replace(/^(?:harmonisatie|harmonized\s+by)\s*[:\-]?\s*/i, '');
  s = s.replace(/^(?:by|from|trad\.)\s+(?=[A-ZÀ-ÖØ-Þ])/i, '');

  // Strip glued archive/edition tags and glued trailing tempo/mood words
  s = s.replace(/\s*arch\.?\s*mus\.?.*$/i, '').trim();
  s = s.replace(/\s+\d+(?:st|nd|rd|th)\s+ed\.?(?:\s+\d{4})?\s*$/i, '').trim();
  s = s.replace(GLUED_TEMPO_RE, '').trim();
  s = s.replace(/\.+$/, '').trim();

  // Strip dates and year markers (including 8-digit "(16781741)", "(08/09/10)", "(1535?-1592)", "about 1695", "ca.")
  s = s.replace(/\(\s*\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\s*\)/g, ' ');
  s = s.replace(/\(\s*(?:c\.?|ca\.?|b\.?|d\.?|fl\.?|komponiert|composed|circa|about)?\s*\d{3,4}\??(?:\s*[-–—\/ ]*\s*(?:c\.?|ca\.?)?\s*(?:\d{2,4}\??|present))?\s*\)/gi, ' ');
  s = s.replace(/\(\s*\d{6,8}\s*\)/g, ' ');
  s = s.replace(/\s+(?:c\.?|ca\.?|circa|about|fl\.?|b\.?|d\.?)\s*\d{3,4}(?:\s*[-–—]\s*\d{2,4})?\s*$/gi, ' ');
  s = s.replace(/\s*\d{4}\??\s*[-–—]+\s*\d{2,4}\??\s*$/g, ' ');
  s = s.replace(/(?<=[a-zA-Z])\d{4}\s*[-–—]\s*\d{4}/g, ' ');
  s = s.replace(/\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{4}$/i, ' ');
  s = s.replace(/\s+\d{4}\??$/g, ' ');
  s = s.replace(/\s+(?:ca\.?|circa|fl\.?)\s*$/i, ' ');

  // Extract trailing or glued opus/catalogue numbers ("Bartók Béla Sz. 107", "F. ChopinOp.9 No.1", "W. A. MozartKV 576")
  const opM = /^(.{3,}?)(?:\s+|(?<=[a-z]))((?:op\.?\s*\d+[a-z]?(?:\s*[.,]?\s*n(?:o|r)?\.?\s*\d+)?|k\.?\s*v\.?\s*\d+[a-z]?|k\.\s*\d+[a-z]?|bwv\.?\s*\d+[a-z]?|rv\.?\s*\d+|hob\.?\s*[ivx\d:]+|woo\.?\s*\d+|mwv\.?\s*[a-z]?\s*\d+|sz\.?\s*\d+[a-z]?|hwv\.?\s*\d+|swv\.?\s*\d+|twv\.?\s*\d+|wab\.?\s*\d+).*)$/i.exec(s);
  if (opM) {
    s = opM[1].trim();
    opus = opM[2].trim();
  }

  // Strip trailing regional epithets when >= 2 words precede ("Adriano Banchieri Bolognese")
  if (s.split(/\s+/).length >= 3) s = s.replace(EPITHET_RE, '').trim();

  // Strip trailing punctuation
  s = s.replace(/[?]+$/g, '').replace(/[.,;:/\-–—]+$/, '').replace(/\s+/g, ' ').trim();
  if (!s) return { name: '', attributed, arrangerOut, opus, collection };

  if (ANON_RE.test(s)) return { name: 'Anonymous', attributed: false, arrangerOut, opus, collection };
  if (TRAD_RE.test(s)) return { name: 'Traditional', attributed: false, arrangerOut, opus, collection };

  // Collectors are never composers
  const cf0 = ftsFold(s);
  if (COLLECTORS.has(cf0)) {
    return { name: '', attributed: false, arrangerOut: arrangerOut || s, opus, collection };
  }

  // Invert "Last, First" (single comma, not Jr/Sr/II/III/IV)
  const comma = /^([^,&]+),\s*([^,&]+)$/.exec(s);
  if (comma && !/\b(?:jr|sr|ii|iii|iv)\.?$/i.test(comma[2].trim())) {
    s = comma[2].trim() + ' ' + comma[1].trim();
  }

  // Space initials like "J.S.Bach" or "W.B. Laybourn" -> "J. S. Bach", "W. B. Laybourn"
  s = s.replace(/\b([A-Z])\.(?=[A-Z])/g, '$1. ').replace(/\s+/g, ' ').trim();

  // Check curated canonical table directly
  const key1 = ftsFold(s);
  if (CANON_MAP.has(key1)) {
    return { name: CANON_MAP.get(key1).name, attributed, arrangerOut, opus, collection };
  }

  // Check unpunctuated "Surname Firstname [Middle]" against curated canonical table (e.g. "Couperin François", "Corrette Michel", "Bartók Béla").
  // Unlisted names are flipped in Pass 2 only when the reversed form is already established in the corpus.
  const words = s.split(/\s+/);
  if (words.length >= 2 && words.length <= 4) {
    const rev1 = words.slice(1).join(' ') + ' ' + words[0];
    const rk1 = ftsFold(rev1);
    if (CANON_MAP.has(rk1)) {
      return { name: CANON_MAP.get(rk1).name, attributed, arrangerOut, opus, collection };
    }
  }

  // Fix ALL CAPS or ALL CAPS surnames ("Frédéric CHOPIN" -> "Frédéric Chopin")
  if (/^[A-ZÀ-ÖØ-Þ\s.'-]+$/.test(s) && s.length > 3 && !KEEP_ARTISTS.has(s.toLowerCase())) {
    s = s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    s = s.replace(/\b([A-Z][a-z]+)\b/g, w => PARTICLES.has(w.toLowerCase()) ? w.toLowerCase() : w);
  } else {
    s = s.replace(/\b([A-ZÀ-ÖØ-Þ]{3,})\b/g, w => KEEP_ARTISTS.has(w.toLowerCase()) ? w : w[0] + w.slice(1).toLowerCase());
  }

  const key2 = ftsFold(s);
  if (CANON_MAP.has(key2)) {
    return { name: CANON_MAP.get(key2).name, attributed, arrangerOut, opus, collection };
  }
  if (COLLECTORS.has(key2)) {
    return { name: '', attributed: false, arrangerOut: arrangerOut || s, opus, collection };
  }
  return { name: s, attributed, arrangerOut, opus, collection };
}

// ===================================================================== language-aware title casing (Item 6)
/** Detect language lightly for title-casing custom. @param {string} s */
function detectLang(s) {
  const low = ' ' + s.toLowerCase() + ' ';
  if (/[äöüß]/.test(low) || /\b(?:der|die|das|und|von|für|ohne|lieder|walzer|marsch|präludium|fuge|frühlings|weihnacht)\b/.test(low)) return 'de';
  if (/[àâçéèêëîïôùûüœ]/.test(low) && /\b(?:le|la|les|de|du|des|et|sans|pour|chanson|valse|prélude|nocturne|romance)\b/.test(low)) return 'fr';
  if (/\b(?:della|degli|senza|canzone|sonata\s+per|sin\s+palabras|canción|cancion|para|sem\s+palavras|canção)\b/.test(low)) return 'it';
  return 'en';
}

/** Format a single word for title case, preserving acronyms, Roman numerals, keys, O'/Mc/Mac.
 * @param {string} tok @param {boolean} edge @param {Set<string>} minor @param {string} prevWord */
function caseWord(tok, edge, minor, prevWord) {
  const m = /^([^A-Za-z\p{L}]*)([A-Za-z\p{L}'’.-]+?)([^A-Za-z\p{L}]*)$/u.exec(tok);
  if (!m) return tok;
  const [, pre, core, post] = m;
  const up = core.toUpperCase(), low = core.toLowerCase();

  // Preserve known mixed-case tokens (WoO, Op, No, O'Carolan, ...)
  if (KEEP_MIXED[low]) return pre + KEEP_MIXED[low] + post;
  // Preserve acronyms & Roman numerals (only treat single "I" as Roman/pronoun uppercase; "V"/"X"/"D"/"K" carefully)
  if (KEEP_UPPER.has(up) && (up.length >= 2 || up === 'I' || /^(?:no|nr|op|book|part|act|suite|sonata|symphony|concerto|prelude|mvt|mov|vol|heft|livre|k|d)\.?$/i.test(prevWord))) {
    return pre + up + post;
  }
  // Musical keys like "in D minor", "in Eb major", "in F# minor"
  if (/^[a-g][#b♯♭]?$/i.test(core) && /^(?:in|en|im)$/i.test(prevWord)) {
    return pre + core[0].toUpperCase() + core.slice(1) + post;
  }
  if (/^(?:major|minor|dur|moll)$/i.test(core) && /^[a-g](?:[#b♯♭]|-flat|-sharp)?$/i.test(prevWord)) {
    return pre + (low === 'dur' || low === 'moll' ? core[0].toUpperCase() + low.slice(1) : low) + post;
  }
  // Hyphenated words: case each segment
  if (core.includes('-') && core.length > 2) {
    const parts = core.split('-').map((p, idx) => caseWord(p, edge && idx === 0, minor, idx === 0 ? prevWord : ''));
    return pre + parts.join('-') + post;
  }
  // Apostrophe prefixes (O'..., d'..., l'...)
  if (/^o['’][a-z]/i.test(core)) {
    return pre + "O'" + core[2].toUpperCase() + core.slice(3).toLowerCase() + post;
  }
  if (/^[dl]['’][a-z]/i.test(core)) {
    const pfx = edge ? core[0].toUpperCase() : core[0].toLowerCase();
    return pre + pfx + "'" + core[2].toUpperCase() + core.slice(3).toLowerCase() + post;
  }
  // Scottish Mc...
  if (/^mc[a-z]{2,}/i.test(core)) {
    return pre + 'Mc' + core[2].toUpperCase() + core.slice(3).toLowerCase() + post;
  }
  if (!edge && minor.has(low)) return pre + low + post;
  return pre + core[0].toUpperCase() + core.slice(1).toLowerCase() + post;
}

/** Fix trailing articles ("Rogue (The)" -> "The Rogue", "Flowers of Edinburgh, The" -> "The Flowers of Edinburgh")
 * and apply language-aware title case when ALL CAPS or all lowercase.
 * @param {string} raw */
export function formatTitle(raw) {
  let s = raw.trim();
  if (!s) return '';
  // Move trailing parenthesised or comma-separated article to the front.
  const trailParen = /^(.+?)\s*\(\s*(The|A|An|Le|La|Les|Der|Die|Das)\s*\)$/i.exec(s);
  if (trailParen) s = trailParen[2] + ' ' + trailParen[1].trim();
  else {
    const trailComma = /^(.+?),\s*(The|A|An|Le|La|Les)$/i.exec(s);
    if (trailComma) s = trailComma[2] + ' ' + trailComma[1].trim();
  }

  // Re-case only if ALL CAPS, all lowercase, or main title before (...) is ALL CAPS (e.g. "WHITE LADY SETT (tune 4)").
  const letters = s.replace(/[^\p{L}]/gu, '');
  if (!letters) return s;
  const mainLetters = s.replace(/\([^()]*\)/g, '').replace(/[^\p{L}]/gu, '');
  const isAllUpper = (letters.length > 2 && letters === letters.toUpperCase())
    || (mainLetters.length > 3 && mainLetters === mainLetters.toUpperCase());
  const isAllLower = letters.length > 2 && letters === letters.toLowerCase();
  if (!isAllUpper && !isAllLower) {
    // Still capitalise a lowercase first letter (e.g. "the tower" handled by isAllLower; "a Moment" -> "A Moment").
    if (/^[a-z]/.test(s) && !/^i(?:Phone|Pad|Pod)\b/.test(s)) {
      s = s[0].toUpperCase() + s.slice(1);
    }
    return s;
  }

  const lang = detectLang(s);
  const minor = lang === 'de' ? MINOR_DE : lang === 'fr' ? MINOR_FR : lang === 'it' ? MINOR_IT_ES_PT : MINOR_EN;
  const toks = s.split(/\s+/);
  const out = toks.map((t, i) => {
    const prev = i > 0 ? toks[i - 1].replace(/[^A-Za-z0-9#b♯♭-]/g, '') : '';
    const afterSep = i > 0 && /[:\-–—(/]$/.test(toks[i - 1]);
    return caseWord(t, i === 0 || i === toks.length - 1 || afterSep, minor, prev);
  });
  return out.join(' ');
}

// ===================================================================== shelf classification (13 shelves)
// "Choral" describes forces. A sacred subject, a holiday tag or a hymn
// composer alone says nothing about the form. Check contrary evidence first.
const LARGER_WORK = /\b(?:mass(?:es)?|miss[ae]|messe|requiem|kyrie|gloria|credo|sanctus|agnus dei|benedictus|dona nobis pacem|dies irae|offertor(?:y|ium)|introit(?:us)?|magnificat|te deum|stabat mater|passion|motets?|motett?e|cantatas?|kantate|oratorio|oratorium|weihnachtsoratorium|messiah|recitative|aria|duetto|chorus from|anthems?|movement|mvt|concert\w*|symph\w*|sonata|suite|overture|fantas\w*|fantais\w*|prelud\w*|vorspiel|choralvorspiel|fug\w*|toccata|partita|postlude|voluntary|improvisation|paraphrase|medley|variatio\w*|setting on|fragment\w*|organ solo|organ work|chorale from|r[eé]pons|hymn to|national|patriotic|temperance)\b/i;
const HYMN_FORM = /\b(?:hymnal|hymn tunes?|gospel (?:hymn|song)|chorales?|psalm tunes?|metrical psalm|psalmlied|psalter|doxology|congregational|sacred harp|shape notes?)\b/i;
const HYMN_METER_RE = /\b(?:\d{1,2}(?:\.\s*\d{1,2}){2,}|[LCS]\.?\s*M\.?D?|87\.87|76\.76|86\.86|77\.77)\b/;
const DEVOTIONAL = /\b(?:jesus|saviou?r|calvary|salvation|redeem(?:er|ed|ing)|jehovah|hallelujah|alleluia|lord|god|christ|christian|holy spirit|cross|sabbath|soul|heaven(?:ly)?|blessed|pray(?:er)?|sinner|faith|gospel|zion|pilgrims?|sharon|mercy|pentecost|gethsemane|risen|lamb of god|grace|thy|thee|thou|divine|sin|sinful|beulah|glory|eden[s']?|scripture|sacred|he arose|grave he lay|praise|lords|rock of ages|majesty|nearer still nearer|consider the lilies|valley and the shadow|still waters|lo he comes|tell me the old old story|the strife is o|behold i stand at the door|golden crown|mighty to save|reapers|sheep have gone astray|safely through another week|flee as a bird|lift up the trumpet)\b/i;
// Short, otherwise ambiguous tune names require the corresponding attribution.
const HISTORIC_TUNES = new Map([
  ['John Bacchus Dykes', /^(?:Horbury|St Andrew of Crete)$/i],
  ['Oliver Holden', /^(?:Idumea|Obedience|Shiloh)$/i],
  ['William Billings', /^Africa$/i],
  ['Alexander Robert Reinagle', /^St\.? Peter$/i],
]);
const FILM_GAME_RE = /\b(?:ost|soundtrack|anime|video\s*game|movie|film\s*score|tv\s*theme|opening\s*theme|ending\s*theme)\b/i;
const DANCE_FORM_RE = /\b(?:reel|jig|slip\s*jig|hornpipe|strathspey|polka|rant|schottische|quadrille|barn\s*dance|morris|country\s*dance|set\s*dance|highland|fling|clog|lancers|cotillion|contredanse|xiraldilla|mu[nñ]eira|fiddle|bagpipe|pipes|tin\s*whistle|irish\s*trad|scottish\s*trad|ceilidh|ceili|o'neill|playford)\b/i;
const BEGINNER_RE = /\b(?:beginner|beginners|easy\s*piano|easy\s*version|easy\s*arrangement|grade\s*[12]\b|suzuki|piano\s*adventures|faber|bastien|alfred'?s|john\s*thompson|schaum|elementary\s*stud|first\s*book|for\s*children|for\s*the\s*young|kinderst[uü]ck|kurze\s*[uü]bungen|anna\s*magdalena|method\s*book|first\s*lessons)\b/i;
const VOCAL_RE = /\b(?:satb|ttbb|ssaa|ssa\b|sab\b|choir|choral|a\s*cappella|barbershop|lied|lieder|ges[aä]nge|m[eé]lodie|aria|cantata|mass\b|messe|requiem|stabat\s*mater|te\s*deum|magnificat|jubilate|nunc\s*dimittis|anthem|madrigal|motet|part-?song|folk\s*song|ballad|chanson|canzone|canci[oó]n|national\s*anthem|himno|soprano|alto|tenor|baritone|voice|vocal)\b/i;
const ORCH_BAND_RE = /\b(?:symphon|concerto|overture|orchestra|concert\s*band|marching\s*band|brass\s*band|wind\s*ensemble|big\s*band|philharmonic|military\s*band|suite\s*for\s*band|full\s*score)\b/i;
const KEYBOARD_INST_RE = /^(?:grand\s*piano|bright\s*piano|piano|electric\s*piano|harpsichord|clavichord|church\s*organ|pipe\s*organ|reed\s*organ|drawbar\s*organ|percussive\s*organ|organ|celesta|accordion|bandoneon|carillon|honky-tonk|synth\s*pad|organ,\s*drawn)(?:,\s*(?:grand\s*piano|bright\s*piano|piano|electric\s*piano|harpsichord|clavichord|church\s*organ|pipe\s*organ|reed\s*organ|drawbar\s*organ|percussive\s*organ|organ|celesta|accordion|carillon))*$/i;
const PLUCKED_INST_RE = /\b(?:guitar|lute|ukulele|banjo|mandolin|harp|theorbo|vihuela|classical\s*guitar|acoustic\s*guitar|nylon|steel\s*guitar)\b/i;
const VOCAL_INST_RE = /\b(?:soprano|alto|tenor|bass\s*voice|choir|voice|vocal|sung|aahs|oohs|baritone|mezzo)\b/i;

const HYMN_COMPOSERS = new Set([
  'William James Kirkpatrick', 'Charles Hutchinson Gabriel', 'John Robson Sweney', 'William Howard Doane',
  'Ira David Sankey', 'Robert Lowry', 'Lowell Mason', 'Daniel Brink Towner', 'Joseph Lincoln Hall',
  'Adam Geibel', 'George Coles Stebbins', 'James McGranahan', 'John Bacchus Dykes', 'Haldor Lillenas',
  'Bentley DeForest Ackley', 'Joseph Barnby', 'Lelia Naylor Morris', 'C. Austin Miles',
  'William Batchelder Bradbury', 'Edmund Simon Lorenz', 'Hubert Platt Main', 'Thoro Harris',
  'Ira Bishop Wilson', 'Claude Goudimel', 'James Milton Black', 'Isaac Hickman Meredith',
  'Barney Elliott Warren', 'Robert Harkness', 'Philip Paul Bliss', 'Charles Wesley', 'Edwin Othello Excell',
  'Thomas Clark', 'George Frederick Root', 'J. Howard Entwisle', 'C. Harold Lowden', 'Asa Hull',
  'Samuel Sebastian Wesley', 'William Augustine Ogden', 'Isaac Watts', 'William Henry Monk', 'John Stainer',
  'William Henry Havergal', 'Henry Lake Gilmour', 'George Crawford Hugg', 'J. H. Tenney', 'Frank M. Davis',
  'Howard E. Smith', 'J. H. Hall', 'Henry Thomas Smart', 'Hart Pease Danks', 'Oliver Holden',
  'Jeremiah Ingalls', 'Samuel Babcock', 'Samuel Holyoke', 'Daniel Belknap', 'Hezekiah Moors',
  'Stephen Jenks', 'James P. Carrell', 'John Hatton', 'William Billings', 'Supply Belcher',
  'Justin Morgan', 'Scott Werdebaugh',
]);
const DANCE_COMPOSERS = new Set([
  'William Marshall', 'James Scott Skinner', 'Niel Gow', 'Nathaniel Gow', 'Turlough O’Carolan',
  'Alexander Walker', 'Robert Petrie', 'Robert Mackintosh', 'James Oswald', 'John Playford',
  'Carl Volti', 'John French', 'Paddy Fahey',
]);
const GUITAR_COMPOSERS = new Set([
  'Fernando Sor', 'Francisco Tárrega', 'Matteo Carcassi', 'Mauro Giuliani', 'Ferdinando Carulli',
  'Dionisio Aguado', 'Gaspar Sanz', 'Sylvius Leopold Weiss', 'Joaquín Rodrigo',
]);
const FILM_GAME_COMPOSERS = new Set([
  'Toby Fox', 'Koji Kondo', 'Joe Hisaishi', 'Nobuo Uematsu', 'John Williams', 'Hans Zimmer',
  'Howard Shore', 'Alan Menken', 'Ramin Djawadi', 'Hiroyuki Sawano', 'Yoko Shimomura',
  'ZUN', 'C418', 'Lena Raine', 'Christopher Larkin', 'Chris Hülsbeck', 'Ennio Morricone',
]);
const POP_JAZZ_COMPOSERS = new Set([
  'Scott Joplin', 'George Gershwin', 'James Scott', 'Joseph Lamb', 'Ariana Grande', 'Taylor Swift',
  'Billie Eilish', 'Adele', 'Coldplay', 'Ed Sheeran', 'Bruno Mars', 'Elton John', 'Billy Joel',
  'Stevie Wonder', 'Michael Jackson', 'The Beatles', 'Queen', 'ABBA', 'BTS', 'AJR', 'Kenshi Yonezu',
]);

const MONO_DANCE_RE = /\b(?:waltz|mazurka|march|quickstep|sett|kolo|galop|gallop|gan\s+ainm|fancy|delight|varsoviana|lancers|minuet|cotillion|country\s+dance|irish|scottish|celtic|highland|fiddle|pipe|pipers?|reel|jig|hornpipe|polka|polska|strathspey|rant|schottische|air|tune\s+\d|joe\s+buchanan|feltwell|o'mahony|o'carolan)\b/i;
const ETHNO_VOCAL_RE = /\b(?:teton\s+sioux|skidi\s+and\s+chaui|chippewa|pawnee|ute\s+music|papago|mandan|hidatsa|menominee)\b/i;
const CHAMBER_EXPLICIT_RE = /\b(?:sax(?:ophone)?\s*quartet|string\s*quartet|brass\s*quintet|woodwind\s*quintet|wind\s*quintet|piano\s*trio|piano\s*quartet|flute\s*duet|violin\s*duet|cello\s*duet|clarinet\s*quartet|trombone\s*quartet|string\s*trio|brass\s*quartet|chamber|duet|trio|quartet|quintet|sextet)\b/i;
const EXPLICIT_KB_RE = /\b(?:piano|klavier|organ|orgel|harpsichord|clavecin|cembalo|clavichord|accordion|carillon|sonata|sonatina|prelude|prélude|präludium|fugue|fuga|etude|étude|nocturne|impromptu|ballade|scherzo|rondo|bagatelle|intermezzo|inventio|partita|toccata|arabesque|polonaise|barcarolle|berceuse|fantasia|fantasy|variations|chaconne|passacaglia|keyboard)\b/i;

/** Assign one of the exact 13 shelves from evidence.
 * @param {any} row @param {{ hasTuneCode: boolean, collection: string, deathYear: number | null }} ctx */
export function classifyShelf(row, ctx) {
  const hay = [row.title, row.subtitle, row.tags, row.genres].filter(Boolean).join(' ');
  const genres = new Set((row.genres || '').split(',').map((/** @type {string} */ x) => x.trim().toLowerCase()).filter(Boolean));
  const inst = row.instruments || '';
  const instList = inst.split(',').map((/** @type {string} */ x) => x.trim()).filter(Boolean);
  const compBase = (row.composer || '').replace(/^Attributed to\s+/i, '');

  // 1–2. Singable settings, including keyboard reductions. A tune used as
  // material for another work doesn't transfer its shelf to that work.
  const text = [row.title, row.subtitle].join(' ').trim();
  const hymnWriter = HYMN_COMPOSERS.has(compBase);
  const sacred = genres.has('religious') || /\b(?:religious|sacred|hymns?|gospel|hymnal|worship|spiritual)\b/i.test(hay);
  const bwv = Number(/\bBWV\s*0*(\d+)/i.exec(hay)?.[1]);
  // Bach's separate chorales and sacred songs, not cantatas or organ works.
  const chorale = bwv >= 250 && bwv <= 507;
  const song = familiarSong(row.title, row.subtitle, sacred || hymnWriter || chorale);
  // Numbered bicinia/tricinia in long metre are polyphonic treatments.
  const polyphonic = row.metre === '4/2' && /\b[23]vv[-\d, ]*[ivxlcd]+\b/i.test(text);
  const strophic = hymnWriter && row.parts <= 3 && row.bars <= 100 && (song || DEVOTIONAL.test(text));
  if (!polyphonic && row.parts <= 4 && (row.bars <= 64 || strophic) && !LARGER_WORK.test(hay)
    && (!bwv || chorale) && !CHAMBER_EXPLICIT_RE.test(hay) && !ORCH_BAND_RE.test(hay)
    && !/\b(?:op(?:us)?\.?\s*\d+|\d+(?:st|nd|rd|th) violin|on (?:a |the )?(?:hymn|chorale)|organ (?:on|setting)|for organ)\b/i.test(text)) {
    if (song) return song.shelf;
    if (/\b(?:christmas|carol|no[eë]l|villancico|weihnachtslied)\b/i.test(text)
      && !DANCE_FORM_RE.test(hay) && (hymnWriter || !genres.has('classical')
        || /\b(?:carol|no[eë]l|villancico|christmas song|song of christmas)\b/i.test(text))) return 'Carols';

    if (chorale || HYMN_FORM.test(hay) || (hymnWriter && /^tune:/i.test(row.subtitle)) || HISTORIC_TUNES.get(compBase)?.test(row.title)
      || (HYMN_METER_RE.test(row.subtitle || '') && row.bars <= 40)
      || (row.bars <= 40 && /\bpsalm\s+\d+\b/i.test(text))
      || (row.bars <= 40 && /\bhymn\b/i.test(row.tags || '') && /\b(?:gospel|spiritual|hymnal)\b/i.test(hay))
      || (row.bars <= 40 && /^(?:a |the )?hymn\b/i.test(row.title))
      || ((hymnWriter || (sacred && row.bars <= 40)) && DEVOTIONAL.test(text))
      || (row.bars <= 32 && !genres.has('classical') && /\b(?:jesus|saviou?r|redeemer|calvary|salvation)\b/i.test(text))) return 'Hymns';
  }

  // 3. Film and games
  if (genres.has('soundtrack') || FILM_GAME_COMPOSERS.has(compBase) || FILM_GAME_RE.test(hay)) {
    return 'Film and games';
  }

  // 4. Pop and jazz
  if (POP_JAZZ_COMPOSERS.has(compBase)
    || [...genres].some(g => g === 'pop' || g === 'rock' || g === 'jazz' || g === 'hip-hop' || g === 'electronic' || g === 'metal' || g === 'disco' || g === 'blues' || g === 'country' || g === 'r&b / funk / soul' || g === 'reggae / ska' || g === 'darkwave')
    || /\b(?:ragtime|jazz|blues|swing|bossa\s*nova|rock|pop\s*song|hip-?hop|boogie)\b/i.test(hay)) {
    return 'Pop and jazz';
  }

  // 5a. Ethnographic vocal songs (Densmore Native American transcriptions, etc.)
  if (ETHNO_VOCAL_RE.test(hay) || ETHNO_VOCAL_RE.test(ctx.collection) || ETHNO_VOCAL_RE.test(row.composer || '')) return 'Songs and voices';

  // 5. Dance tunes (fiddle, pipes, traditional tune books)
  if (ctx.hasTuneCode || DANCE_COMPOSERS.has(compBase) || DANCE_FORM_RE.test(hay)
    || ctx.collection === "Joe Buchanan's Scottish Tome" || ctx.collection === 'William Clarke of Feltwell'
    || (genres.has('folk') && (row.parts <= 2 || row.composer === 'Traditional' || !row.composer) && !VOCAL_INST_RE.test(inst))
    || (row.parts === 1 && !VOCAL_INST_RE.test(inst) && !genres.has('classical')
      && (!compBase || compBase === 'Traditional' || compBase === 'Anonymous')
      && (MONO_DANCE_RE.test(hay) || (row.composer === 'Traditional' && !VOCAL_RE.test(hay))))) {
    return 'Dance tunes';
  }

  // 6. Beginner's pieces
  if (BEGINNER_RE.test(hay) || (compBase === 'Carl Czerny' || compBase === 'Friedrich Burgmüller' || compBase === 'Jean-Baptiste Duvernoy' || compBase === 'Shinichi Suzuki')) {
    return "Beginner's pieces";
  }

  // 7. Guitar and lute
  if (ctx.collection === 'Thysius Lute Book' || GUITAR_COMPOSERS.has(compBase)
    || (PLUCKED_INST_RE.test(inst) && instList.length <= 2 && row.parts <= 4)) {
    return 'Guitar and lute';
  }

  // 8. Early music (died <= 1720, Renaissance/early Baroque manuscripts, CPDL madrigals/motets)
  const knownDeath = DEATH_BY_CANON.has(compBase) ? DEATH_BY_CANON.get(compBase) : ctx.deathYear;
  if ((knownDeath != null && knownDeath <= 1720)
    || ctx.collection === 'De Gruijtters Carillon Book'
    || /\b(?:renaissance|medieval|madrigal|motet|ricercar|canzona|early\s*music|baroque\s*lute|cpdl)\b/i.test(hay)) {
    return 'Early music';
  }

  // 9. Songs and voices (vocal/choral music; skip when an explicit instrumental chamber ensemble is named without vocal parts)
  if (VOCAL_INST_RE.test(inst) || (VOCAL_RE.test(hay) && !CHAMBER_EXPLICIT_RE.test(hay))) {
    return 'Songs and voices';
  }

  // 10. Orchestra and band
  if (ORCH_BAND_RE.test(hay) || (row.parts >= 6 && instList.length >= 4)) {
    return 'Orchestra and band';
  }

  // 11. Chamber (small instrumental ensembles of 2+ distinct instruments or 3-5 parts)
  if ((instList.length >= 2 && row.parts <= 5)
    || (row.parts >= 3 && row.parts <= 5 && !KEYBOARD_INST_RE.test(inst))
    || CHAMBER_EXPLICIT_RE.test(hay)) {
    return 'Chamber';
  }

  // 12. Keyboard (solo piano / organ / harpsichord / accordion / carillon — require evidence for 1-part default Grand piano)
  if (inst && KEYBOARD_INST_RE.test(inst) && row.parts <= 4) {
    const isNonDefaultKb = !/^grand\s*piano$/i.test(inst.trim());
    const hasKbEvidence = row.parts >= 2 || isNonDefaultKb || genres.has('classical')
      || (compBase && compBase !== 'Traditional' && compBase !== 'Anonymous')
      || EXPLICIT_KB_RE.test(hay);
    if (hasKbEvidence) return 'Keyboard';
  }

  // 13. Honest fallback
  return 'Unsorted';
}

// ===================================================================== rights: `living` flag (post-1955, err on true!)
const HISTORICAL_ARRANGERS = new Set([
  'Joannes de Gruijtters', 'Cecil Sharp', 'Francis O’Neill', 'Lowell Mason', 'William Dressler',
  'George Barker', 'Franz Liszt', 'Ferruccio Busoni', 'Johann Sebastian Bach', 'Johannes Brahms',
  'Ludwig van Beethoven', 'Wolfgang Amadeus Mozart', 'Felix Mendelssohn', 'Robert Schumann',
]);

function readCredit(raw, title) {
  const cp = cleanPersonCore(raw, title);
  if (isNotComposer(cp.name, raw) || /^(?:musescore)$|untitled/i.test(cp.name) || /^(?:isaac watts|john newton|francis scott key|julia ward howe|christina (?:georgina )?rossetti)$/i.test(cp.name))
    cp.name = '';
  if (/^(?:opb|ft|feat|performer|artist|lyricist|uploader|vocals?)\b/i.test(raw)) cp.name = '';
  if (cp.arrangerOut) cp.arrangerOut = cleanPersonCore(cp.arrangerOut).name || cp.arrangerOut;
  if (/^(?:arranger|transcriber|editor|remixer|orchestrator)\s*:/i.test(raw)) {
    cp.name = '';
    cp.arrangerOut ||= raw.slice(raw.indexOf(':')+1).trim();
  }
  // A dedication, collector or source credit is not an authorship claim.
  if (/^(?:apologies to|inspired by|in (?:memory|honou?r) of|dedicated to|in the style of|compiled by|collected by|communicated by|as played by|submitted by|[\\üu]+berliefert durch)\b/i.test(raw))
    cp.name = '';
  cp.name = cp.name.replace(/\s+(?:reconstructed by|(?:first|second) [a-z]+ part (?:lost|missing)|[a-z]+ composer and|edited by|notated by|collected by)\b.*$/i,'');
  if (!CANON_MAP.has(ftsFold(cp.name)) && (/\d{2,}|[@_:]|https?|(?:transcri|arrangement|arranged|arreglo|bearbeitet|harmonization|arr\.)/i.test(cp.name) ||
      /^(?:after |opb\.|ft\.|lyrics?:|performed by|sung by|artist:|uploaded by)/i.test(raw))) cp.name = '';
  return cp;
}

// A public row needs positive historical evidence for the raw credit.
// Never use a name supplied by another version to clear it.
const maker = /attrib|arrj|medley|compilation|reconstruct|dedicated to|apologies to|inspired by|in the style of|mashup|arranger|arrang|arranjo|arreg|arrg?t?[.:]|Ðrr|transcri|transcr\.|transkri|transpos|bearb|edit|ed\.|hrsg|harmoni|harm\.|orch\.|orchestrat|adapt|revis|descant|remix|mash.?up|version|reali[sz]|notated|engrav|typeset|upload|reduc(?:tion|ed)|re-?set |parody|inverted|reversal|rewritten|digitized|sequenced|submitted|\b(?:by|arr|arrg|arrgt|ed|rev|tr|orq|accomp|modern|added|harm|counterpoint|trans|remake|cover|feat|ft|opb|new tune|my own)\b|©|@|https?:|www\./i;
function rights(it) {
  const { composer_raw: raw, arranger_raw: arr, title_raw, subtitle_raw } = it.r;
  if (it.hidden || it.r.duplicate_of || it.r.licence_conflict || !it.comp || !it.ownCredit) return 1;
  const credit = SONG_CREDITS.get(it.reviewedSong?.name);
  const reviewed = credit && raw === credit.raw && credit.deaths.every(y => y < 1956)
    && (!credit.subtitle || subtitle_raw === credit.subtitle);
  const text = [title_raw, reviewed && credit.subtitle ? '' : subtitle_raw, reviewed ? '' : raw,
    arr, it.header, it.r.tags, it.r.genres].join(' ');
  if (/(?:19(?:5[6-9]|[6-9]\d)|20\d\d)/.test(text) || maker.test(text) ||
      it.wasHandle || /[_@]|\p{L}\d{4}/u.test(raw) || isBrokenText(text) || /Å[¾a-z]/.test(text)) return 1;
  // Instrumentation, media and contributor tags can contradict a historical credit.
  if (/sax|drums?|percussion|trombone|tuba|trumpet|electric|synth/i.test(it.r.instruments) ||
      /orquestaci|recorderconsort|screwingaround|jazz|film|movie|soundtrack|videogame|youngcomposer|tutorial|popmusic|remake|\b(?:satb|ttbb|ssaa|duet|duo|solo|combo|sax|band|quartet|ensemble|choir|easy|beginner)\b/i.test(text) ||
      /\b(?:for|für|pour|para|per)\s+/i.test(subtitle_raw)) return 1;
  // SPL headings are truncated. Ignore generated IDs, but require actual words
  // from a descriptive heading in the submitted title, not just its subtitle.
  const header = it.header;
  if (header && !it.r.id.startsWith(header) && header !== '#') {
    const title = ftsFold(title_raw);
    const words = ftsFold(header).split(' ').filter(w => w.length >= 3 && !/^\d+$/.test(w));
    if (!words.some(w => title.includes(w))) return 1;
  }
  const historical = name => HISTORICAL_ARRANGERS.has(name) ||
    (DEATH_BY_CANON.get(name) || Infinity) < 1956;
  if (arr && !historical(CANON_MAP.get(ftsFold(arr))?.name || arr)) return 1;
  if (it.arr && !historical(it.arr)) return 1;
  if (reviewed) return 0;
  if (!raw || /^(?:traditional|trad\.?)$/i.test(raw) || /^['"]?(?:a )?(?:jig|reel|hornpipe)['"]?$/i.test(raw))
    return it.hasTuneCode || it.collection ? 0 : 1;
  if (/\d{4}\s*[-–—]\s*\)|\bb\.\s*1[89]\d\d/i.test(raw)) return 1;
  const bare = repairText(raw).replace(LEADING_KEY_RE, '')
    .replace(/^(?:attributed to|music by|composed by)\s+/i, '')
    .replace(/\b(?:sz|op|bwv|kv|woo)\.?\s*\d+\s*$/i, '')
    .replace(/\(?\d{4}(?:\s*[-–—]\s*\d{4})?\)?\s*$/, '').trim();
  if (!bare || /[&+\/;:]/.test(bare)) return 1;
  const named = CANON_MAP.get(ftsFold(bare));
  if (historical(it.ownCredit) && (named?.name === it.ownCredit ||
      ftsFold(bare).split(' ').reverse().join(' ') === ftsFold(it.ownCredit)))
    return /\s/.test(bare) || it.catKey ? 0 : 1;
  return 1;
}

// ===================================================================== main cleaning pipeline
/** Run the full deterministic cleaning pass: copies inFile -> outFile, cleans metadata, rebuilds FTS5 & indexes.
 * @param {string} inFile @param {string} outFile @param {{ quiet?: boolean, reportJoinsFile?: string, every?: boolean, reshelf?: boolean }} [o] */
export function cleanDatabase(inFile, outFile, o = {}) {
  const t0 = performance.now();
  const src = path.resolve(inFile);
  const dst = path.resolve(outFile);
  if (src !== dst) {
    fs.copyFileSync(src, dst);
    for (const suf of ['-wal', '-shm']) if (fs.existsSync(dst + suf)) fs.rmSync(dst + suf);
  }

  const db = new DatabaseSync(dst);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA temp_store = MEMORY; PRAGMA cache_size = -512000;');
  ensureCleanColumns(db);

  // Snapshot original title/subtitle ONCE so repeated runs are 100% identical/idempotent.
  const snapRow = /** @type {any} */ (db.prepare('SELECT value FROM meta WHERE key = ?').get('cleaned_raw_snap'));
  if (!snapRow) {
    db.exec("UPDATE scores SET title_raw = title, subtitle_raw = subtitle WHERE title_raw = '' AND subtitle_raw = ''");
    db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('cleaned_raw_snap', '1');
  }

  const sticky = db.prepare("SELECT 1 FROM meta WHERE key='works3'").get();
  if (o.reshelf && !sticky) throw new Error('Reshelving requires a cleaned library');
  const rows = /** @type {any[]} */ (db.prepare(`
    SELECT ${o.reshelf ? 'hidden AS prior_hidden, hide_reason AS prior_reason, living AS prior_living,' : ''}
      ${sticky ? "CASE WHEN work LIKE 'w:%' THEN work END AS prior, title AS prior_title," : ""}
      rowid, id, status, title_raw, subtitle_raw, composer_raw, arranger_raw, encoder,
      genres, tags, instruments, metre, bars, notes, seconds, parts, rating, views,
      licence, raw_notes, matched_notes, notes_kept, licence_conflict, duplicate_of, tune, tune_toks, tune_open, tune_mid, source_path,
      key_pc, key_mode
    FROM scores WHERE status = 'ok' ORDER BY id
  `).all());

  // ---- Pass 1: Per-row text repair, composer/arranger/date/collection extraction, title rescue & formatting
  /** @type {any[]} */
  const items = new Array(rows.length);
  /** @type {Map<string, { raw: string, to: string, rule: string, count: number }>} */
  const joinLog = new Map();
  const noteJoin = (/** @type {string} */ from, /** @type {string} */ to, /** @type {string} */ rule) => {
    if (!from || !to || from === to) return;
    const k = from + '\0' + to;
    const prev = joinLog.get(k);
    if (prev) prev.count++;
    else joinLog.set(k, { raw: from, to, rule, count: 1 });
  };

  for (let i = 0; i < rows.length; ++i) {
    const r = rows[i];
    const compRaw = r.composer_raw || '';
    const arrRaw = r.arranger_raw || '';
    const compYears = parseYears(compRaw);
    const arrYears = parseYears(arrRaw);

    // Clean composer & extract embedded arranger / attribution / opus / collection
    const cp = readCredit(compRaw, r.title_raw || '');
    let comp = cp.name;
    let attributed = cp.attributed;
    const ar = cleanPersonCore(arrRaw);
    let arr = ar.arrangerOut || ar.name || arrRaw || cp.arrangerOut;
    if (arrRaw && cp.arrangerOut && !ftsFold(arr).includes(ftsFold(cp.arrangerOut)) &&
        !ftsFold(cp.arrangerOut).includes(ftsFold(arr))) arr += ' & ' + cp.arrangerOut;
    const wasHandle = isHandle(compRaw, compRaw);
    // Track curated/rule joins for audit
    const origSimple = cleanText(compRaw);
    if (comp && comp !== 'Anonymous' && comp !== 'Traditional' && origSimple && origSimple !== comp) {
      noteJoin(origSimple, attributed ? 'Attributed to ' + comp : comp, 'rule-clean');
    }

    // Repair title & subtitle
    let title = repairText(r.title_raw);
    let subtitle = repairText(r.subtitle_raw);
    if (!arr) {
      const role = /(?:\barr\.|\barranged by|transcribed by|edited by|realizations? by|arr(?:gt|j)\s*:)\s*:?\s*([^—;|)]+)/i;
      const named = role.exec(subtitle) || role.exec(title);
      if (named && !/^(?:the composer|for |from )/i.test(named[1])) {
        const candidate = cleanPersonCore(named[1]).name;
        if (!isNotComposer(candidate, named[1]) && candidate !== comp) arr = candidate;
      }
    }
    const titleBroken = isBrokenText(r.title_raw) && isBrokenText(title);
    if (titleBroken) title = '';
    if (isBrokenText(subtitle)) subtitle = '';

    // Extract tune-book codes from title & subtitle
    const tcT = extractTuneCodes(title);
    const tcS = extractTuneCodes(subtitle);
    const allCodes = [...new Set([...tcT.codes, ...tcS.codes])];
    title = tcT.text;
    const EARLY_MS_CODE = /^(?:HS\.dGJ|LHS\.Th|HS\.Wdb|HS\.\d+\.Vanpelt)\./i;
    const hasEarlyMsCode = allCodes.some(c => EARLY_MS_CODE.test(c));
    const hasTuneCode = !hasEarlyMsCode && (allCodes.length > 0 || TUNE_CODE_ANY_RE.test(r.title_raw || '') || TUNE_CODE_ANY_RE.test(r.subtitle_raw || ''));

    let collection = cp.collection;
    if (!collection) {
      if (allCodes.some(c => /^HS\.dGJ\./i.test(c))) collection = 'De Gruijtters Carillon Book';
      else if (allCodes.some(c => /^LHS\.Th\./i.test(c))) collection = 'Thysius Lute Book';
      else if (allCodes.some(c => /^HS\.Wdb\./i.test(c))) collection = 'Wandembrille Manuscript';
      else if (allCodes.some(c => /^Hs\.Balmer/i.test(c))) collection = 'Balmer Manuscript';
    }

    // Rescue nothing-titles ("Title", "t", "Titel", "Untitled", "misc", hashes, template IDs, broken titles)
    const tLow = title.toLowerCase().trim();
    const isJunkTitle = !title || NOTHING_TITLES.has(tLow)
      || /^[0-9a-f]{32,40}$/i.test(tLow)
      || /^\[id\s+[\w-]+\]$/i.test(tLow)
      || (/^[a-z0-9]+_[a-z0-9_]+$/i.test(tLow) && /\d/.test(tLow));
    if (isJunkTitle) {
      let rescued = '';
      // Prefer cleaned subtitle text (rejecting arranger/instrumentation credit lines and placeholder subtitles)
      const subClean = tcS.text.replace(/^\[([^\]]+)\].*$/, '$1').replace(/^\(([^()]+)\)$/, '$1').trim();
      const subBad = !subClean || NOTHING_TITLES.has(subClean.toLowerCase()) || /^subtitle$/i.test(subClean)
        || isBrokenText(subClean) || subClean.length > 100
        || /^(?:arranged|arr\.?|transcribed|adapted|written|scored|edited|copyright|©|also\s+unsubtitled|into|score)\b/i.test(subClean);
      if (!subBad) {
        rescued = subClean;
        subtitle = allCodes.join(', ');
      } else if (collection) {
        const tagWord = (r.tags || '').split(',').map((/** @type {string} */ x) => x.trim()).find((/** @type {string} */ x) => x && !/^(?:classical|baroque|early|piano|carillon|lute|luithandschrift)/i.test(x));
        const num = allCodes[0] ? allCodes[0].split('.').pop() : '';
        rescued = tagWord ? `${formatTitle(tagWord)} (${collection})` : `${collection}${num ? ', No. ' + num : ''}`;
      }
      if (rescued) {
        title = rescued;
      } else {
        title = titleBroken || isJunkTitle ? '' : title;
      }
    }

    // Drop placeholder subtitles like "Title" or "Subtitle"
    if (subtitle && (NOTHING_TITLES.has(subtitle.toLowerCase().trim()) || /^subtitle$/i.test(subtitle.trim()))) {
      subtitle = '';
    }

    // Add extracted tune codes / collection / opus to subtitle cleanly (without duplicating title)
    const subParts = /** @type {string[]} */ ([]);
    if (subtitle && ftsFold(subtitle) !== ftsFold(title)) subParts.push(subtitle);
    if (collection && !ftsFold(title).includes(ftsFold(collection)) && !ftsFold(subtitle).includes(ftsFold(collection))) {
      subParts.push(collection);
    }
    for (const c of allCodes) {
      if (!subParts.join(' ').includes(c)) subParts.push(c);
    }
    if (cp.opus && !ftsFold(title).includes(ftsFold(cp.opus)) && !ftsFold(subParts.join(' ')).includes(ftsFold(cp.opus))) {
      subParts.push(cp.opus);
    }
    subtitle = subParts.join(' — ').slice(0, 140);

    // Move trailing articles & apply language-aware title case
    if (title) title = formatTitle(title);

    // If composer is still empty, check subtitle/title ONLY for certain known composer (never collectors/arrangers!)
    if (!comp) {
      for (const src of [r.subtitle_raw, r.title_raw]) {
        if (!src) continue;
        // Explicit "Composed by X" / "Music by X"
        const byM = /\b(?:composed|music|melody|melodie)\s+by\s+([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ.' -]{2,40})/i.exec(src);
        if (byM) {
          const cand = cleanPersonCore(byM[1]).name;
          if (cand && CANON_MAP.has(ftsFold(cand)) && !COLLECTORS.has(ftsFold(cand))) { comp = cand; break; }
        }

      }
    }

    // Check explicit Traditional evidence from tune-book codes or tags/text
    if (!comp) {
      const hay = [r.title_raw, r.subtitle_raw, r.tags, r.composer_raw].join(' ');
      if (hasTuneCode
        || /\b(?:traditional|trad\.|folksong|folk\s*song|irish\s*trad|scottish\s*trad|village\s*music\s*project|o'neill'?s|cecil\s*sharp|teton\s*sioux|skidi\s*and\s*chaui|spiritual)\b/i.test(hay)) {
        comp = 'Traditional';
      }
    }

    items[i] = {
      r, title, subtitle, comp, attributed, arr, wasHandle,
      ownCredit: cp.name || (hasTuneCode || collection ? comp : ''),
      compYears, arrYears, hasTuneCode, collection, titleBroken,
      hidden: 0, hideReason: '', shelf: 'Unsorted', living: 1,
      catalogue: '', catKey: '', catSort: '', work: '',
      workVersions: 1, workBest: 1, workVersionsPub: 1, workBestPub: 1,
    };
  }

  // ---- Pass 2: Corpus-wide safe composer spelling join (accent/hyphen + unambiguous initial + Surname First)
  /** @type {Map<string, Map<string, number>>} folded -> (spelling -> count) */
  const byFold = new Map();
  /** @type {Map<string, number>} exact spelling -> count */
  const exactCounts = new Map();
  for (const it of items) {
    if (!it.comp || it.comp === 'Anonymous' || it.comp === 'Traditional') continue;
    exactCounts.set(it.comp, (exactCounts.get(it.comp) || 0) + 1);
    const f = ftsFold(it.comp);
    let m = byFold.get(f);
    if (!m) { m = new Map(); byFold.set(f, m); }
    m.set(it.comp, (m.get(it.comp) || 0) + 1);
  }
  // Elect best spelling per folded key (prefer clean accented Latin spelling over plain ASCII, then highest count).
  /** @type {Map<string, string>} */
  const foldWinner = new Map();
  for (const [f, m] of byFold) {
    let best = '', bestScore = -1;
    for (const [sp, cnt] of m) {
      const hasAccent = /[À-ÖØ-öø-ÿĀ-ſ]/.test(sp) && !isBrokenText(sp) ? 1 : 0;
      const hasHyphen = /-/.test(sp) ? 1 : 0;
      const score = cnt + (hasAccent ? 100000 : 0) + (hasHyphen ? 0.5 : 0);
      if (score > bestScore) { bestScore = score; best = sp; }
    }
    foldWinner.set(f, best);
  }

  // Build unambiguous initials -> full-name map (e.g. "w j kirkpatrick" -> "William James Kirkpatrick")
  // Only maps when EXACTLY ONE full name shares that (initials + surname) signature!
  /** @type {Map<string, Set<string>>} */
  const initCandidates = new Map();
  for (const name of new Set(foldWinner.values())) {
    const parts = ftsFold(name).split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const sur = parts[parts.length - 1];
    if (parts.slice(0, -1).some(p => p.length === 1)) continue; // must be a full name, not itself initials
    const sig = parts.slice(0, -1).map(p => p[0]).join(' ') + ' ' + sur;
    let set = initCandidates.get(sig);
    if (!set) { set = new Set(); initCandidates.set(sig, set); }
    set.add(name);
  }
  /** @type {Map<string, string>} */
  const uniqueInit = new Map();
  for (const [sig, set] of initCandidates) {
    if (set.size === 1) {
      const target = [...set][0];
      const parts = sig.split(' ');
      const sur = parts[parts.length - 1];
      // For single-initial ("j bach"), refuse ambiguous surnames! Require >= 2 initials or non-ambiguous surname.
      if (parts.length >= 3 || !AMBIGUOUS_SURNAMES.has(sur)) {
        uniqueInit.set(sig, target);
      }
    }
  }

  // Apply corpus-wide composer joins
  for (const it of items) {
    if (!it.comp || it.comp === 'Anonymous' || it.comp === 'Traditional') continue;
    const before = it.comp;
    const f = ftsFold(it.comp);
    let target = foldWinner.get(f) || it.comp;
    if (target !== it.comp) noteJoin(it.comp, target, 'spelling-fold');
    it.comp = target;

    // Try unpunctuated "Surname First" against established winners
    const w = ftsFold(it.comp).split(/\s+/);
    if (w.length === 2 && GIVEN_NAMES.has(w[1]) && !GIVEN_NAMES.has(w[0])) {
      const flipped = foldWinner.get(w[1] + ' ' + w[0]);
      if (flipped && (exactCounts.get(flipped) || 0) >= (exactCounts.get(it.comp) || 0)) {
        noteJoin(it.comp, flipped, 'surname-first');
        it.comp = flipped;
      }
    }

    // Try unambiguous initial expansion ("A. B. Surname" -> "Alpha Beta Surname")
    const pw = ftsFold(it.comp).split(/\s+/);
    if (pw.length >= 2 && pw.slice(0, -1).every(p => p.length === 1)) {
      const sig = pw.join(' ');
      const full = uniqueInit.get(sig);
      if (full && full !== it.comp) {
        noteJoin(it.comp, full, 'unique-initials');
        it.comp = full;
      }
    }

    // Re-attach "Attributed to ..." cleanly
    if (it.attributed && it.comp && it.comp !== 'Anonymous' && it.comp !== 'Traditional') {
      it.comp = 'Attributed to ' + it.comp;
    }
    void before;
  }

  // ---- Pass 3: Traditional corroboration across shared tunes & work titles (Item 1)
  const tradTunes = new Set();
  const tradCoreTitles = new Set();
  const namedCoreTitles = new Map();
  const tradCore = (/** @type {string} */ t) => coreWorkTitle(t).replace(/\s+\d+$/, '').trim();
  for (const it of items) {
    const core = tradCore(it.title);
    if (it.comp === 'Traditional') {
      if (it.r.tune) {
        const ivs = parseIntervals(it.r.tune);
        if (isDistinctiveTune(ivs) && ivs.length >= 8) tradTunes.add(it.r.tune);
      }
      if (core && core.length >= 6 && !GENERIC_WORK_TITLES.has(core)) tradCoreTitles.add(core);
    } else if (it.comp && it.comp !== 'Anonymous' && core) {
      namedCoreTitles.set(core, (namedCoreTitles.get(core) || 0) + 1);
    }
  }
  let tradCorroborated = 0;
  for (const it of items) {
    if (it.comp) continue;
    const core = tradCore(it.title);
    const byTune = it.r.tune && tradTunes.has(it.r.tune);
    const byTitle = core && tradCoreTitles.has(core) && (namedCoreTitles.get(core) || 0) < 2;
    if (byTune || byTitle) {
      it.comp = 'Traditional';
      ++tradCorroborated;
    }
  }

  // ---- Pass 4: Scraps, hidden flag, catalogue, shelf, living flag
  const EXERCISE_RE = /^(?:[a-g](?:[#b♯♭])?\s*(?:major|minor|chromatic|pentatonic|blues|dorian|mixolydian)?\s*)?(?:scales?|arpeggios?|chromatic\s+scale|pentatonic\s+scale|warm[- ]?up|finger\s+exercise|blank|template|test(?:\s+\d+)?|chord\s+progression|cadence|ear\s+training|hanon\s+exercise|sight[- ]?reading\s+exercise)\b/i;

  for (const it of items) {
    const r = it.r;
    const tLow = it.title.toLowerCase().trim();
    if (!it.title || NOTHING_TITLES.has(tLow)) {
      it.hidden = 1;
      it.hideReason = it.titleBroken ? 'broken text' : 'no title';
    } else if (isBrokenText(it.title)) {
      it.hidden = 1;
      it.hideReason = 'broken text';
    } else if (r.notes < 8 || (r.bars < 4 && r.notes < 24 && r.seconds < 10)) {
      it.hidden = 1;
      it.hideReason = 'scrap';
    } else if (EXERCISE_RE.test(it.title) && r.bars <= 24) {
      it.hidden = 1;
      it.hideReason = 'exercise';
    }

    const cat = extractCatalogue(it.title, it.subtitle, r.composer_raw || '', it.comp);
    it.catInfo = cat;
    it.catalogue = cat.catalogue;
    it.catKey = cat.catKey;
    it.catSort = cat.catSort;
  }

  const classify = it => {
    const r = it.r;
    const compBase = it.comp.replace(/^Attributed to\s+/i, '');
    const deathYear = DEATH_BY_CANON.has(compBase) ? DEATH_BY_CANON.get(compBase) : it.compYears.death;
    it.shelf = classifyShelf({
      title: it.title, subtitle: it.subtitle, tags: r.tags, genres: r.genres,
      instruments: r.instruments, parts: r.parts, bars: r.bars, metre: r.metre, composer: it.comp,
    }, { hasTuneCode: it.hasTuneCode, collection: it.collection, deathYear });

    if (r.prior_living === 0 && (it.shelf === 'Hymns' || it.shelf === 'Carols')) {
      it.reviewedSong = familiarSong(it.title, it.subtitle, true);
    }
    it.living = rights(it);
  };

  // ---- Pass 5: Collection-aware work grouping (`work`, `work_versions`, `work_best`, and public-only equivalents)
  assignWorks(items, db, classify, o.every);

  // ---- Pass 6: Write back cleaned columns + rebuild FTS5 with flags + create indexes + cache summaries
  const upd = db.prepare(`
    UPDATE scores SET
      title = ?, subtitle = ?, composer = ?, composer_fold = ?, arranger = ?,
      hidden = ?, hide_reason = ?, work = ?, work_versions = ?, work_best = ?,
      work_versions_pub = ?, work_best_pub = ?, shelf = ?, catalogue = ?, cat_sort = ?, living = ?,
      movement = ?, alias = ?, level = ?, quality = ?, key_sig = ?, key_pc = ?, key_mode = ?
    WHERE rowid = ?
  `);
  const splOf = db.prepare('SELECT spl FROM score_spl WHERE id = ?');
  const insFts = db.prepare('INSERT INTO scores_fts(rowid, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, conflict) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insTune = db.prepare('INSERT INTO scores_tune_fts(rowid, tune_toks) VALUES (?, ?)');

  db.exec('BEGIN');
  try {
    db.function('fold_title', ftsFold);
    db.exec(`DELETE FROM scores_fts; DELETE FROM scores_tune_fts;
      UPDATE scores SET title='Score ' || substr(id,-6)
        WHERE status!='ok' AND title LIKE '%untitled%';`);
    // FTS inserts and page updates are sequential, independent of vote order.
    for (const it of items.sort((a,b)=>a.r.rowid-b.r.rowid)) {
      const r = it.r;
      const cf = ftsFold(it.comp);
      const key = keyFromNotes(r.key_pc, r.key_mode, /** @type {any} */ (splOf.get(r.id))?.spl);
      upd.run(
        it.title, it.subtitle, it.comp || 'Unknown composer', cf, it.arr,
        it.hidden, it.hideReason, it.work, it.workVersions, it.workBest,
        it.workVersionsPub, it.workBestPub, it.shelf, it.catalogue, it.catSort, it.living, it.movement || 0, it.alias || '', it.level || '', it.quality || 0,
        keyInfo(key.pc, key.mode).label, key.pc, key.mode,
        r.rowid
      );
      if (!r.duplicate_of) {
        const flags = [
          r.licence_conflict ? 'c1' : 'c0',
          it.hidden ? 'h1' : 'h0',
          it.living ? 'l1' : 'l0',
          it.workBest ? 'w1' : 'w0',
          it.workBestPub ? 'p1' : 'p0',
        ].join(' ');
        insFts.run(
          r.rowid,
          ftsIndexText([it.title, it.catalogue, it.alias].join(' ')), ftsIndexText(it.subtitle), ftsIndexText(it.comp),
          ftsIndexText(r.composer_raw), ftsIndexText(it.arr), ftsIndexText(r.genres),
          ftsIndexText(r.tags), ftsIndexText(r.instruments), flags
        );
        if (r.tune_toks) insTune.run(r.rowid, r.tune_toks);
      }
    }
    // FTS returns rowids. Keep the few fields needed to rank and count
    // matches together so broad searches need no random score reads.
    db.exec(`
      INSERT OR REPLACE INTO meta VALUES('works3','1');
      DROP TABLE IF EXISTS score_people;
      CREATE TABLE score_people(shelf TEXT, public INTEGER, name TEXT, count INTEGER, works INTEGER);
      INSERT INTO score_people
        SELECT CASE WHEN scope THEN shelf ELSE '' END AS section, public, composer,
          COUNT(*), COUNT(DISTINCT work)
        FROM scores CROSS JOIN (SELECT 0 AS public UNION ALL SELECT 1)
          CROSS JOIN (SELECT 0 AS scope UNION ALL SELECT 1)
        WHERE status='ok' AND hidden=0 AND licence_conflict=0 AND duplicate_of IS NULL
          AND (public=0 OR living=0) AND composer NOT IN ('', 'Anonymous', 'Traditional', 'Unknown composer')
        GROUP BY section, public, composer;
      CREATE INDEX people_order ON score_people(shelf, public, count DESC, name COLLATE NOCASE);
      DROP TABLE IF EXISTS score_hits;
      CREATE TABLE score_hits(rid INTEGER PRIMARY KEY, leader INTEGER, pos INTEGER,
        rating REAL, views INTEGER, visible INTEGER, living INTEGER,
        shelf TEXT, parts INTEGER, key_pc INTEGER, key_mode TEXT, title TEXT, title_order REAL);
      INSERT INTO score_hits
        SELECT rowid, first_value(rowid) OVER w, row_number() OVER w, rating, views,
          hidden=0 AND licence_conflict=0, living, shelf, parts, key_pc, key_mode, fold_title(title),
          dense_rank() OVER (ORDER BY fold_title(title)) * 1000 + movement - quality / 100
        FROM scores WHERE status='ok' AND duplicate_of IS NULL
        WINDOW w AS (PARTITION BY work ORDER BY quality DESC, rating DESC, views DESC, notes DESC, id);
      COMMIT;
    `);
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }

  ensureIndexes(db);
  db.exec("INSERT INTO scores_fts(scores_fts) VALUES('optimize');");
  db.exec("INSERT INTO scores_tune_fts(scores_tune_fts) VALUES('optimize');");

  const summary = buildSummary(db, { publicOnly: false });
  const summaryPub = buildSummary(db, { publicOnly: true });
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('summary', JSON.stringify(summary));
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('summary_pub', JSON.stringify(summaryPub));
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('cleaned', '1');
  db.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;');
  db.close();

  const joins = [...joinLog.values()];
  if (o.reportJoinsFile) {
    fs.writeFileSync(o.reportJoinsFile, JSON.stringify(joins, null, 2));
  }

  const secs = Math.round((performance.now() - t0) / 10) / 100;
  const stats = {
    outFile: dst,
    elapsedSec: secs,
    rows: items.length,
    tradCorroborated,
    joinsCount: joins.length,
    summary,
    summaryPub,
  };
  if (!o.quiet) {
    console.log(`Cleaned ${items.length} rows in ${secs}s -> ${dst}`);
    console.log('Visible (all):', summary.counts.available, 'works:', summary.counts.works, '| Visible (public-only):', summaryPub.counts.available, 'works:', summaryPub.counts.works);
    console.log('Hidden:', summary.counts.hidden, '| Living:', summary.counts.living, '| Distinct composers:', summary.counts.composers);
    console.log('Shelves (all):', summary.shelves.map((/** @type {any} */ s) => `${s.name}:${s.count}`).join(', '));
    console.log('Shelves (public):', summaryPub.shelves.map((/** @type {any} */ s) => `${s.name}:${s.count}`).join(', '));
  }
  return stats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  let inFile = '', outFile = '', reportJoinsFile = '';
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i] === '--out' && argv[i + 1]) outFile = argv[++i];
    else if (argv[i] === '--report-joins' && argv[i + 1]) reportJoinsFile = argv[++i];
    else if (!argv[i].startsWith('--') && !inFile) inFile = argv[i];
  }
  if (!inFile) {
    console.error('Usage: node tools/scores/clean.mjs IN_SQLITE [--out OUT_SQLITE] [--report-joins FILE] [--reshelf]');
    process.exit(2);
  }
  if (!outFile) {
    const dir = path.dirname(path.resolve(inFile));
    const base = path.basename(inFile, path.extname(inFile));
    outFile = path.join(dir, base + '.clean.sqlite');
  }
  cleanDatabase(inFile, outFile, { reportJoinsFile, reshelf: argv.includes('--reshelf') });
}
