// SPDX-License-Identifier: MIT
// Collection-aware catalogue extraction, piece-keying, opening-tune matching and work grouping.
// Rule: two rows are versions of one piece only if they are the same piece.
import { authorities, reconcile } from './identity.mjs';
import { GENERIC_WORK_TITLES } from './clean-rules.mjs';
import { ftsFold, parseIntervals } from './text.mjs';

// ===================================================================== Roman numerals & helpers
const UNICODE_ROMAN = /** @type {Record<string, string>} */ ({
  'Ⅰ': 'I', 'Ⅱ': 'II', 'Ⅲ': 'III', 'Ⅳ': 'IV', 'Ⅴ': 'V', 'Ⅵ': 'VI',
  'Ⅶ': 'VII', 'Ⅷ': 'VIII', 'Ⅸ': 'IX', 'Ⅹ': 'X', 'Ⅺ': 'XI', 'Ⅻ': 'XII',
  'ⅰ': 'i', 'ⅱ': 'ii', 'ⅲ': 'iii', 'ⅳ': 'iv', 'ⅴ': 'v', 'ⅵ': 'vi',
  'ⅶ': 'vii', 'ⅷ': 'viii', 'ⅸ': 'ix', 'ⅹ': 'x', 'ⅺ': 'xi', 'ⅻ': 'xii',
});

/** Normalize Unicode Roman numerals (Ⅰ..Ⅻ) to ASCII. @param {string} s */
function normRomanChars(s) {
  return s ? s.replace(/[Ⅰ-Ⅻⅰ-ⅻ]/g, ch => UNICODE_ROMAN[ch] || ch) : '';
}

const ROMAN_VAL = /** @type {Record<string, number>} */ ({ I: 1, V: 5, X: 10, L: 50, C: 100 });
const VALID_ROMAN_RE = /^M{0,1}(?:C[MD]|D?C{0,3})(?:X[CL]|L?X{0,3})(?:I[XV]|V?I{0,3})$/;

/** Convert a valid Roman numeral (I..LXXXIX) to integer, or 0 if invalid. @param {string} r */
export function romanToInt(r) {
  const up = String(r || '').toUpperCase();
  if (!up || !VALID_ROMAN_RE.test(up)) return 0;
  let sum = 0;
  for (let i = 0; i < up.length; ++i) {
    const cur = ROMAN_VAL[up[i]] || 0, nxt = ROMAN_VAL[up[i + 1]] || 0;
    sum += cur < nxt ? -cur : cur;
  }
  return sum > 0 && sum <= 99 ? sum : 0;
}

/** Natural sort key helper (zero-pads numbers). @param {string} s */
function natKey(s) {
  return ftsFold(s).replace(/\d+/g, d => d.padStart(6, '0'));
}

// ===================================================================== catalogue extraction
const CAT_RE = /\b(BWV|HWV|RV|KV|K\.?\s*V\.?|K|MWV|SWV|TWV|WAB|BuxWV|WoO|Hob|Sz|Wq|TrV|Op|Opus|Anh|D|S|L|Z|P|M|H|FP)[.,]?\s*(?:([IVX]{1,5})\s*[:./-]\s*)?(\d{1,4}[a-z]?)(?:\s*(?:[,;:]?\s*(?:No|Nr|Nº|N°|№|N\s*o|Number)\.?\s*|[/:\-]|N(?=\d))\s*(\d{1,3}[a-z]?))?(?:\s*(?:,?\s*(?:No|Nr)\.?\s*|[/:\-])\s*(\d{1,3}))?/i;
const CAT_STRONG_PREFIX = /^(?:bwv|hwv|rv|kv|mwv|swv|twv|wab|buxwv|woo|hob|sz|wq|trv|op|opus|anh)$/i;
const CAT_AMBIG_PREFIX_RE = /\b(K|D|S|L|Z|P)\.\s*(\d{1,4}[a-z]?)(?:\s*(?:[,;:]?\s*(?:No|Nr|Nº|N°|№|N\s*o|Number)\.?\s*|[/:\-]|N(?=\d))\s*(\d{1,3}[a-z]?))?/;
const MULTI_MVT_WORK_TITLE_RE = /\b(?:symphon(?:y|ie)|sonat(?:a|e|ina)|concert(?:o|)|konzert|quartet|quintet|trio|suite|partita|mass|messe|overture|serenade|divertimento|sinfonia|octet|septet|sextet|duo|duet)\b/i;

/** Normalise a catalogue prefix string. @param {string} rawPfx */
function normCatPrefix(rawPfx) {
  const p = String(rawPfx).replace(/[.,]$/, '').replace(/\s+/g, '');
  if (/^opus$/i.test(p) || /^op$/i.test(p)) return 'Op.';
  if (/^k\.?v$/i.test(p) || /^k$/i.test(p)) return 'K.';
  if (/^hob$/i.test(p)) return 'Hob.';
  if (/^sz$/i.test(p)) return 'Sz.';
  if (/^woo$/i.test(p)) return 'WoO';
  if (/^buxwv$/i.test(p)) return 'BuxWV';
  if (/^anh$/i.test(p)) return 'Anh.';
  if (p.length === 1) return p.toUpperCase() + '.';
  return p.toUpperCase();
}

/** Check whether a matched second number is actually a catalogue range (e.g. HWV 348-350, BWV 825-830).
 * @param {string} matchedText @param {string} pfx @param {number} n1 @param {number} n2 */
function isCatalogueRange(matchedText, pfx, n1, n2) {
  if (!n2) return false;
  if (!/-\s*\d/.test(matchedText)) return false;
  if (n2 >= n1 && n1 >= 10) return true;
  if (pfx !== 'Op.' && n2 > n1) return true;
  return false;
}

/** Format catalogue label & sort key from structured catalogue + optional book/piece number.
 * @param {{ pfx: string, roman: string, n1raw: string, n1: number, n1s: string, n2raw?: string, n2?: number, n2s?: string, n3?: number, book?: number }} c
 * @param {string} title @param {string} [pieceName] */
export function formatCatalogueAndSort(c, title, pieceName = '') {
  const book = c.book || 0;
  const n2 = c.n2 || 0;
  const n2raw = c.n2raw || (n2 ? String(n2) + (c.n2s || '') : '');
  const n2s = c.n2s || (n2raw ? n2raw.replace(/^\d+/, '') : '');
  const n3 = c.n3 || 0;

  let label = c.pfx + ' ' + (c.roman ? c.roman + ':' : '') + c.n1raw;
  if (book) label += ' Bk. ' + book;
  if (n2raw) {
    if (book || /^Op\.$/i.test(c.pfx) || c.explicitNo) label += ' No. ' + n2raw;
    else label += '/' + n2raw;
  }
  if (n3) label += '.' + n3;

  const pfxNorm = c.pfx.toLowerCase().replace(/\./g, '');
  const rank = pfxNorm === 'woo' ? '2' : pfxNorm === 'anh' ? '3' : '1';
  const romanNum = c.roman ? romanToInt(c.roman) : 0;
  const n2Sort = n2 ? String(n2).padStart(4, '0') + (n2s || ' ') : (pieceName ? '9999 ' : '0000 ');
  const catSort = `0:${rank}:${pfxNorm}:${String(romanNum).padStart(3, '0')}:${String(c.n1).padStart(6, '0')}${c.n1s || ' '}:${String(book).padStart(3, '0')}:${n2Sort}:${String(n3).padStart(4, '0')}:${pieceName ? natKey(pieceName) : ''}:${natKey(title)}`;
  const baseCatKey = pfxNorm + ' ' + (c.roman ? c.roman.toLowerCase() + ' ' : '') + c.n1raw.toLowerCase();
  const catKey = baseCatKey + (book ? ' bk ' + book : '') + (n2raw ? ' no ' + n2raw.toLowerCase() : '');
  return { catalogue: label, catKey, baseCatKey, catSort };
}

/** Extract catalogue number (Op., BWV, K., RV, Hob., Sz., etc.) and natural sort key.
 * Preserves base catalogue while reading sub-numbers from both title and subtitle.
 * @param {string} title @param {string} subtitle @param {string} composerRaw @param {string} composer */
export function extractCatalogue(title, subtitle, composerRaw, composer) {
  const cf = ftsFold(composer);
  const tryMatch = (/** @type {string} */ src) => {
    if (!src) return null;
    // Dotted item numbers are common in guitar studies. Keep them out
    // of the parent opus, just like an explicit No. or slash.
    const hit = CAT_RE.exec(src.replace(/\b(op(?:us)?\.?\s*\d+)\.(\d+)\b/i, '$1 No. $2'));
    if (!hit) return null;
    const pfxRaw = hit[1].replace(/\s+/g, '');
    if (CAT_STRONG_PREFIX.test(pfxRaw)) return hit;
    const amb = CAT_AMBIG_PREFIX_RE.exec(src);
    if (!amb) return null;
    const l = amb[1].toUpperCase();
    const ok = (l === 'K' && /mozart|scarlatti/.test(cf))
      || (l === 'D' && /schubert/.test(cf))
      || (l === 'S' && /liszt/.test(cf))
      || (l === 'L' && /scarlatti|debussy/.test(cf))
      || (l === 'Z' && /purcell/.test(cf))
      || (l === 'P' && /pachelbel/.test(cf));
    if (!ok) return null;
    return /** @type {RegExpExecArray} */ (/** @type {unknown} */ ([amb[0], amb[1], undefined, amb[2], amb[3], undefined]));
  };

  let m = null;
  let fromTitle = false;
  const tHit = tryMatch(title);
  if (tHit) { m = tHit; fromTitle = true; }
  else {
    m = tryMatch(subtitle) || tryMatch(composerRaw);
  }
  if (!m) {
    return {
      catalogue: '', catKey: '', baseCatKey: '', catSort: '1:' + natKey(title),
      parsed: null, titleHasSubNum: false,
    };
  }

  const pfx = normCatPrefix(m[1]);
  const roman = m[2] ? String(m[2]).toUpperCase() : '';
  const n1raw = String(m[3] || '');
  const n1 = parseInt(n1raw, 10) || 0;
  const n1s = n1raw.replace(/^\d+/, '');
  let n2raw = String(m[4] || '');
  let n2 = n2raw ? (parseInt(n2raw, 10) || 0) : 0;
  let n3 = m[5] ? (parseInt(String(m[5]), 10) || 0) : 0;

  if (n2 && (isCatalogueRange(m[0], pfx, n1, n2) || (n2 > 150 && !/(?:no|nr|nº|n°|№|number|#)/i.test(m[0])))) {
    n2raw = '';
    n2 = 0;
    n3 = 0;
  }
  // If title had base catalogue without sub-number, check if subtitle has the SAME catalogue WITH a sub-number.
  let titleHasSubNum = fromTitle && !!n2raw;
  if (fromTitle && !n2raw && subtitle) {
    const sHit = tryMatch(subtitle);
    if (sHit) {
      const spfx = normCatPrefix(sHit[1]);
      const sn1 = parseInt(String(sHit[3] || ''), 10) || 0;
      const sn2raw = String(sHit[4] || '');
      const sn2 = sn2raw ? (parseInt(sn2raw, 10) || 0) : 0;
      if (spfx === pfx && sn1 === n1 && sn2 && !isCatalogueRange(sHit[0], spfx, sn1, sn2)) {
        n2raw = sn2raw;
        n2 = sn2;
      }
    }
  }

  const n2s = n2raw ? n2raw.replace(/^\d+/, '') : '';
  const parsed = { pfx, roman, n1raw, n1, n1s, n2raw, n2, n2s, n3, book: 0, explicitNo: /^Op\.$/i.test(pfx) || /(?:no|nr|nº|n°|№|number|#|n\d)/i.test(m[0]) };
  const fmt = formatCatalogueAndSort(parsed, title);
  return { ...fmt, parsed, titleHasSubNum };
}

// ===================================================================== core work title
const TITLE_BOOK_RE = /\s+(?:livre|book|bk|vol(?:ume)?|heft|cahier)\s*\.?\s*(\d{1,2}|[ivx]{1,4})$/i;

/** Compute a normalised core title for grouping multiple settings of the same work.
 * Keeps distinguishing numbers (CT 467, No. 040, Paddy Fahey's 2, P. 37) and ensemble nouns (String Quartet).
 * @param {string} title */
export function coreWorkTitle(title) {
  let raw = String(title || '').replace(/\s*\[\d+\]\s*$/, '');
  let s = ftsFold(raw);
  s = s.replace(/^(?:the|a|an|le|la|les|der|die|das)\s+/, '');
  // Strip ONLY explicit arrangement/version tails, never structural title nouns like "quartet" or "piano sonata".
  s = s.replace(/\s+(?:arr(?:anged)?\s+(?:by|for)|transcribed\s+(?:by|for)|transcription\s+(?:by|for)|edited\s+by|easy\s+(?:piano|guitar|version|arrangement)|simple\s+arrangement|(?:piano|guitar|vocal|organ|choral|band)\s+arrangement|remix)\b.*$/, '').trim();
  s = s.replace(/\s+(?:satb|ttbb|ssaa|ssa|sab|(?:piano|guitar|violin|flute|trombone|trumpet|cello|(?:tenor|alto|soprano|baritone)\s+sax)\s+solo)$/, '').trim();
  s = s.replace(/\s+(?:version|ver)\s*\d*$/, '').trim();
  return s;
}

/** Extract trailing Book/Livre/Vol number from a collection title (e.g. "Préludes Livre 2" -> { base: "preludes", book: 2 }).
 * @param {string} core */
function splitTitleBook(core) {
  const m = TITLE_BOOK_RE.exec(core);
  if (!m) return { base: core, book: 0 };
  const tok = m[1];
  const book = /^\d+$/.test(tok) ? parseInt(tok, 10) : romanToInt(tok);
  if (book < 1 || book > 12) return { base: core, book: 0 };
  const base = core.slice(0, m.index).trim();
  if (base.length < 4) return { base: core, book: 0 };
  return { base, book };
}

// ===================================================================== piece number & piece name extraction
const MASK_URL_RE = /(?:https?|fttp):\/\/\S+|www\.\S+/gi;
const MASK_YEAR_RE = /\b(?:1[4-9]\d{2}|20[0-2]\d)\b/g;
const MASK_METER_RE = /\b\d{1,2}\s*\/\s*(?:2|4|8|16|32)\b/g;
const MASK_VER_RE = /\b(?:musescore\s*\d+|v(?:er(?:sion)?)?[._\s]*\d+(?:\.\d+)*|draft\s*\d+|take\s*\d+|mix\s*\d+(?:\.\d+)*|(?:1st|2nd|3rd|\d+th)\s+version|\d+\s+follower)\b/gi;
const MASK_SCORING_NUM_RE = /\b(?:(?:for|in|a|à)\s+)?\d{1,2}\s+(?:hands?|parts?|voices?|voci|pianos?|violins?|violas?|cellos?|flutes?|guitars?|trombones?|trumpets?|horns?|clarinets?|recorders?|players?|fingers?|strings?|flats?|sharps?|voix)\b|\b(?:piano|guitar|violin|organ)\s+\d\s+hands?\b|\b\d+v,?\s*\d+c\b|\b\d+(?:st|nd|rd|th)\s+(?:century|ed\.?)\b/gi;
const MASK_PARENT_WORK_NUM_RE = /\b(?:symphon(?:y|ie)|sym\.?|sonat(?:a|e|ina)|concert(?:o|)|konzert|quartet|quintet|trio|suite|partita|mass|messe|overture|serenade|divertimento|sinfonia)\s+(?:no|nr|nº|n°|№|n|#)\.?\s*(?:\d{1,2}|[IVX]{1,4})\b|\b\d{1,2}(?:st|nd|rd|th|a)\s+(?:symphon(?:y|ie)|sinfonia|sonat(?:a|e)|concert(?:o|)|quartet|suite|partita)\b/gi;
const MASK_DATE_ORD_RE = /\b\d{1,2}(?:st|nd|rd|th|de|er)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;

const MULTI_RANGE_RE = /\b(?:(?:no\.?s?|nr\.?|mvt\.?|mov(?:t|ement)?s?|dances?|etudes?|études?|preludes?|préludes?|songs?|pieces?)\s*\d+\s*(?:to|[-–—]|,|&)\s*\d+|mvt\.?\s*[ivx]+\s*[-–—]\s*[ivx]+|first\s+movement.*second\s+movement|all\s+\d+\s+(?:movements?|etudes?|études?|preludes?|préludes?|songs?|variations?|pieces?))\b/i;

const BOOK_RE = /\b(?:book|bk|vol(?:ume)?|livre|heft|cahier)\s*\.?\s*(\d{1,2}|[IVX]{1,4})\b/i;
const CAT_SUB_NUM_RE = /\b(?:Op(?:us)?|BWV|HWV|RV|KV|K\.?\s*V|K|MWV|SWV|TWV|WAB|BuxWV|WoO|Hob|Sz|Wq|TrV|Anh|D|S|L|Z|P)[.,]?\s*\d{1,4}[a-z]?(?:\s*[,;:]\s*|\s+)(?:(?:No|Nr|Nº|N°|№|N\s*o|Number)\.?\s*|#\s*)(\d{1,3}[a-z]?|[IVXL]{1,5})\b/i;
const CAT_GLUED_NUM_RE = /\b(?:HWV|BWV|Op|D|K|Sz|RV)\s*\d{1,4}\s*(?:N(\d{1,3}[a-z]?)|\/\s*(\d{1,3}[a-z]?)|(?:\s+([IVXL]{1,5}))(?:\s|$|[,.;:\-—]))/i;
const MVT_NUM_RE = /\b(?:mov(?:ement|t|mnt)?|mvt|mvmt|satz)\s*[.:-]?\s*(\d{1,2}|[IVX]{1,4})\b/i;
const ORD_MVT_RE = /\b(1st|2nd|3rd|4th|5th|6th|7th|8th|first|second|third|fourth|fifth|sixth)\s+(?:mov(?:ement|t|mnt)?|mvt|mvmt)\b/i;
const EXPLICIT_NO_RE = /(?:^|[\s,;:(\[—–\-/])(?:No|Nr|Nº|N°|№|N\s+o|Number)\s*\.?\s*(\d{1,3}[a-z]?|[IVXL]{1,5})\b/i;
const HASH_NO_RE = /(?:^|[\s,;:(\[—–\-/])#\s*(\d{1,3}[a-z]?)\b/;
const ITEM_TYPE_NUM_RE = /\b(?:etude|étude|prelude|prélude|präludium|caprice|capriccio|lied|song|gesang|chanson|mélodie|melodie|valse|waltz|walzer|mazurka|polonaise|nocturne|impromptu|bagatelle|intermezzo|romance|study|lesson|piece|stück|variation|variatio|var\.|contrapunctus|fugue|fuga|canon|canone|invention|chorale|choral|aria|chorus|dance|tanz|air|tune|hymn|march|marsch|marche|minuet|menuet|menuett|scene)\s*\.?\s*(\d{1,3}[a-z]?|[IVXL]{1,5})\b/i;

const ORD_MAP = /** @type {Record<string, number>} */ ({
  '1st': 1, first: 1, '2nd': 2, second: 2, '3rd': 3, third: 3,
  '4th': 4, fourth: 4, '5th': 5, fifth: 5, '6th': 6, sixth: 6, '7th': 7, '8th': 8,
});

const ENGLISH_I_VERBS = new Set([
  'am', 'have', 'will', 'can', 'could', 'would', 'should', 'like', 'love', 'want', 'char',
  'wish', 'know', 'see', 'hear', 'think', 'feel', 'was', 'had', 'do', 'did', 'dont', 'cant',
  'wont', 'need', 'pray', 'sing', 'give', 'come', 'go', 'went', 'saw', 'met', 'got', 'found',
  'made', 'took', 'stand', 'walk', 'sit', 'cry', 'die', 'live', 'weep', 'sleep', 'dream',
  'reccommend', 'recommend', 'advise', 'believe', 'just', 'still', 'never', 'always', 'only',
]);

/** Parse a number or Roman token into { num, suffix } or null. @param {string} tok */
function parsePieceToken(tok) {
  if (!tok) return null;
  const s = normRomanChars(tok.trim());
  const d = /^0*(\d{1,3})([a-z])?$/i.exec(s);
  if (d) {
    const num = parseInt(d[1], 10);
    if (num >= 1 && num <= 250) return { num, suffix: (d[2] || '').toLowerCase() };
    return null;
  }
  const r = romanToInt(s);
  if (r >= 1 && r <= 60) return { num: r, suffix: '' };
  return null;
}

/** Mask non-piece numeric patterns (URLs, years, scoring counts, software versions, parent work numbers).
 * @param {string} s */
function maskNonPieceNumbers(s) {
  return normRomanChars(String(s || ''))
    .replace(MASK_URL_RE, ' ')
    .replace(MASK_YEAR_RE, ' ')
    .replace(MASK_DATE_ORD_RE, ' ')
    .replace(MASK_METER_RE, ' ')
    .replace(MASK_VER_RE, ' ')
    .replace(MASK_SCORING_NUM_RE, ' ')
    .replace(MASK_PARENT_WORK_NUM_RE, ' ');
}

/** Extract { book, num, suffix, isMultiRange } from title and subtitle.
 * @param {string} title @param {string} subtitle @param {any} catInfo @param {string} [msPrefix] */
export function extractPieceNum(title, subtitle, catInfo, msPrefix = '') {
  const tRaw = normRomanChars(title || '');
  const sRaw = normRomanChars(subtitle || '');
  const isMultiRange = MULTI_RANGE_RE.test(sRaw) || MULTI_RANGE_RE.test(tRaw);

  const tMask = maskNonPieceNumbers(tRaw);
  const sMask = maskNonPieceNumbers(sRaw);

  // Extract book/volume/livre number (prefer subtitle if present, else title)
  let book = 0;
  for (const src of [sMask, tMask]) {
    const bm = BOOK_RE.exec(src);
    if (bm) {
      const b = /^\d+$/.test(bm[1]) ? parseInt(bm[1], 10) : romanToInt(bm[1]);
      if (b >= 1 && b <= 12) { book = b; break; }
    }
  }

  if (isMultiRange) return { book, num: 0, suffix: '', isMultiRange: true };

  // When the title names a single multi-movement work with its own opus sub-number (e.g. "Piano Sonata No. 14 Op. 27 No. 2"),
  // never re-extract that title's Op. 27 No. 2 as movement 2 — only look in subtitle for movement numbers!
  const titleIsMultiMvtSub = !!(catInfo?.titleHasSubNum && MULTI_MVT_WORK_TITLE_RE.test(tRaw));

  // 1. If catalogue extraction found a sub-number (<= 150) and title is NOT a multi-movement single work
  if (catInfo?.parsed?.n2 && catInfo.parsed.n2 <= 150 && !titleIsMultiMvtSub) {
    return { book, num: catInfo.parsed.n2, suffix: catInfo.parsed.n2s || '', isMultiRange: false };
  }

  // 2. Explicit Catalogue + Sub-number in subtitle (skipping if it merely repeats a multi-movement work's own Op. X No. Y)
  if (!titleIsMultiMvtSub) {
    for (const src of [sMask, tMask]) {
      const cm = CAT_SUB_NUM_RE.exec(src);
      if (cm) {
        const p = parsePieceToken(cm[1]);
        if (p) return { book, ...p, isMultiRange: false };
      }
      const gm = CAT_GLUED_NUM_RE.exec(src);
      if (gm) {
        const tok = gm[1] || gm[2] || gm[3];
        const p = parsePieceToken(tok);
        if (p) return { book, ...p, isMultiRange: false };
      }
    }
  }

  // 3. Explicit movement number in subtitle (or title)
  for (const src of [sMask, tMask]) {
    const mm = MVT_NUM_RE.exec(src);
    if (mm) {
      const p = parsePieceToken(mm[1]);
      if (p) return { book, ...p, isMultiRange: false };
    }
    const om = ORD_MVT_RE.exec(src);
    if (om) {
      const n = ORD_MAP[om[1].toLowerCase()];
      if (n) return { book, num: n, suffix: '', isMultiRange: false };
    }
  }

  // 4. Explicit No. / Nr. / Nº / N° / № / Number / # in subtitle (then title, unless titleIsMultiMvtSub)
  for (const src of (titleIsMultiMvtSub ? [sMask] : [sMask, tMask])) {
    const nm = EXPLICIT_NO_RE.exec(src);
    if (nm) {
      const p = parsePieceToken(nm[1]);
      if (p && !(titleIsMultiMvtSub && p.num === catInfo?.parsed?.n2)) return { book, ...p, isMultiRange: false };
    }
    const hm = HASH_NO_RE.exec(src);
    if (hm) {
      const p = parsePieceToken(hm[1]);
      if (p) return { book, ...p, isMultiRange: false };
    }
  }

  // 5. Piece-type + number (e.g. "Caprice 24", "Etude 18", "Lied VI", "Contrapunctus IX", "Variation 1")
  for (const src of [sMask, tMask]) {
    const tm = ITEM_TYPE_NUM_RE.exec(src);
    if (tm) {
      const p = parsePieceToken(tm[1]);
      if (p) return { book, ...p, isMultiRange: false };
    }
  }

  // 6. Segment-start number or Roman numeral in subtitle ("29. Chorus", "24a. Aria", "VII — ...", "XII. Fossiles", "6B Belle", "1: Magnificat", "3b")
  if (sMask) {
    const segs = sMask.split(/\s*[—–]\s*|\s+-\s+|;\s*/).map(x => x.trim()).filter(Boolean);
    for (const seg of segs) {
      // "29. Chorus", "24b. Aria", "34.", "13. Ich hab..."
      const dotM = /^0*(\d{1,3})([a-z])?\.(?:\s|$)/i.exec(seg);
      if (dotM) {
        const p = parsePieceToken(dotM[1] + (dotM[2] || ''));
        if (p) return { book, ...p, isMultiRange: false };
      }
      // "1: Magnificat", "9: ..."
      const colM = /^0*(\d{1,3})([a-z])?:\s+\S/i.exec(seg);
      if (colM) {
        const p = parsePieceToken(colM[1] + (colM[2] || ''));
        if (p) return { book, ...p, isMultiRange: false };
      }
      // "6B Belle in the Castle"
      const alnumM = /^0*(\d{1,2})([A-Z])\s+[A-ZÀ-ÖØ-Þ]/.exec(seg);
      if (alnumM) {
        const p = parsePieceToken(alnumM[1] + alnumM[2]);
        if (p) return { book, ...p, isMultiRange: false };
      }
      // Standalone short number segment ("3b", "04")
      const bareM = /^0*(\d{1,3})([a-z])?$/i.exec(seg);
      if (bareM) {
        const p = parsePieceToken(bareM[1] + (bareM[2] || ''));
        if (p) return { book, ...p, isMultiRange: false };
      }
      // Roman numeral at segment start: "XII. Fossiles", "VII", "IX: Cum Sancto", "II Pines..."
      const romPunct = /^([IVXL]{1,5})(?:[.:](?:\s|$)|$)/.exec(seg);
      if (romPunct) {
        const r = romanToInt(romPunct[1]);
        if (r) return { book, num: r, suffix: '', isMultiRange: false };
      }
      const romSpace = /^([IVXL]{1,5})\s+([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'-]+)/.exec(seg);
      if (romSpace) {
        const r = romanToInt(romSpace[1]);
        const nextLow = ftsFold(romSpace[2]);
        if (r && (romSpace[1] !== 'I' || !ENGLISH_I_VERBS.has(nextLow))) {
          return { book, num: r, suffix: '', isMultiRange: false };
        }
      }
      // Embedded "1: " or "01 " after catalogue/collection prefix inside segment (e.g. "Mahler - Kindertotenlieder 1: ...", "BWV243 01 Magnificat")
      const embCol = /\b(\d{1,2}):\s+["'«A-ZÀ-ÖØ-Þ]/.exec(seg);
      if (embCol) {
        const p = parsePieceToken(embCol[1]);
        if (p) return { book, ...p, isMultiRange: false };
      }
      const embPad = /\b(?:BWV|HWV|Op|D|K|Sz)\.?\s*\d+[a-z]?\s+0?(\d{1,2})\s+[A-ZÀ-ÖØ-Þ]/i.exec(seg);
      if (embPad) {
        const p = parsePieceToken(embPad[1]);
        if (p) return { book, ...p, isMultiRange: false };
      }
    }
    // Trailing small integer after plural collection word ("8 Poetic Waltzes 5")
    const trailM = /\b(?:waltzes|valses|etudes|études|preludes|préludes|studies|lieder|songs|airs|pieces|dances|caprices|nocturnes|mazurkas|lessons|variations)\s+(\d{1,2})\s*$/i.exec(sMask);
    if (trailM) {
      const p = parsePieceToken(trailM[1]);
      if (p) return { book, ...p, isMultiRange: false };
    }
  }

  // 7. Shared manuscript code prefix inside a single manuscript group (e.g. C.Cd.075, HS.Wdb.040)
  if (msPrefix) {
    const esc = msPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const msRe = new RegExp(`\\b${esc}\\.?0*(\\d{1,4})([a-z])?\\b`, 'i');
    const mm = msRe.exec(sRaw) || msRe.exec(tRaw);
    if (mm) {
      const num = parseInt(mm[1], 10);
      if (num >= 1 && num <= 999) return { book, num, suffix: (mm[2] || '').toLowerCase(), isMultiRange: false };
    }
  }

  return { book, num: 0, suffix: '', isMultiRange: false };
}

/** Detect if a group shares a single manuscript code prefix across >= 2 distinct numbers (e.g. C.Cd.075, C.Cd.095).
 * @param {any[]} rows */
function detectSharedMsPrefix(rows) {
  /** @type {Map<string, Set<string>>} */
  const byPfx = new Map();
  const CODE_RE = /\b([A-Z][A-Za-z0-9]*(?:\.[A-Za-z]{1,4})+)\.0*(\d{1,4}[a-z]?)\b/g;
  for (const it of rows) {
    const hay = (it.title || '') + ' ' + (it.subtitle || '');
    for (const m of hay.matchAll(CODE_RE)) {
      const pfx = m[1], num = m[2];
      let set = byPfx.get(pfx);
      if (!set) { set = new Set(); byPfx.set(pfx, set); }
      set.add(num);
    }
  }
  let best = '', bestN = 0;
  for (const [pfx, set] of byPfx) {
    if (set.size >= 2 && set.size > bestN) { best = pfx; bestN = set.size; }
  }
  // Require majority of rows in the group to carry this same manuscript prefix (never triggers on Flowers of Edinburgh!).
  if (best && bestN >= Math.max(2, Math.ceil(rows.length * 0.4))) return best;
  return '';
}

// ===================================================================== piece name cleaning (Rule 1)
const GENERIC_PIECE_NAMES = new Set([
  '', 'the', 'a', 'an', 'le', 'la', 'les', 'der', 'die', 'das', 'of', 'in', 'on', 'by', 'for', 'with',
  'aria', 'aria da capo', 'original aria', 'recitative', 'recitativo', 'recitativo secco',
  'secco', 'accompagnato', 'recitative and chorus', 'recitativo and chorus', 'recitatief en aria',
  'chorus', 'chorale', 'choral', 'duet', 'duetto', 'trio', 'quartet', 'quintet', 'sextet',
  'song', 'lied', 'lieder', 'piece', 'etude', 'etudes', 'prelude', 'preludes', 'caprice',
  'caprices', 'study', 'studies', 'lesson', 'lessons', 'movement', 'mvt', 'movt', 'mvmt',
  'version', 'arrangement', 'arranged', 'arreglo', 'excerpt', 'selections', 'medley', 'mix', 'remix',
  'title', 'subtitle', 'titre du morceau', 'score', 'full score', 'part', 'parts', 'set',
  'soprano', 'alto', 'tenor', 'bass', 'voice', 'vocal', 'choir', 'strings', 'band', 'orchestra',
  'piano', 'guitar', 'violin', 'viola', 'flute', 'organ', 'clarinet', 'trumpet', 'trombone',
  'horn', 'tuba', 'harp', 'recorder', 'sax', 'saxophone', 'percussion', 'marimba', 'kalimba', 'woodwind',
  'hornpipe', 'jig', 'reel', 'folk song', 'english folk song', 'traditional music', 'melody', 'tune', 'hymn',
  'from', 'uit', 'aus', 'complete', 'wip', 'draft', 'easy', 'simple', 'hard', 'beginner',
  'book', 'livre', 'vol', 'volume', 'part i', 'part ii', 'part iii', 'part one', 'part two',
  'seconda parte', 'prima parte', 'first', 'second', 'third', 'fourth', 'fifth',
  'bagatelle', 'nocturne', 'ballade', 'impromptu', 'sonata', 'symphony', 'concerto', 'suite', 'partita',
  'a l usage des commencants', 'after hungarian folksongs', 'after slovakian folksongs',
  'based on hugarian folk tunes', 'based on hungarian folk tunes', 'based on slovakian folk tunes',
  'for the young', 'for children', 'this one', 'game comp', 'ragtime', 'boogie', 'jazz piano',
  'piano solo', 'piano duet', 'guitar duet', 'violin solo', 'violino solo', 'alto sax',
  'brass ensemble', 'brass quintet', 'brass sextet', 'string quartet', 'woodwind quintet',
  'trombone quintet', 'trombone quartet', 'sax quartet', 'saxophone quartet', 'jazz combo',
  'full concert band', 'concert band', 'recorder score', 'chord reduction', 'piano version',
  'thysius lute book', 'de gruijtters carillon book', 'balmer manuscript', 'wandembrille manuscript',
  'joe buchanan s scottish tome', 'william clarke of feltwell',
  'cantus', 'altus', 'bassus', 'superius', 'contratenor', 'discantus', 'quinta pars', 'sexta pars',
  'quintus', 'sextus', 'primus', 'secundus', 'basso continuo', 'continuo', 'cantus i', 'cantus ii',
  'anonymous', 'accompaniment', 'accompaniment only', 'rag time', 'rag time two step', 'two step',
  'drum and bugle corps', 'theme piano', 'riff',
]);

const PIECE_FILLER_WORDS = new Set([
  'the', 'a', 'an', 'le', 'la', 'les', 'der', 'die', 'das', 'of', 'in', 'on', 'at', 'by', 'for',
  'with', 'to', 'and', 'or', 'de', 'du', 'des', 'et', 'und', 'mit', 'en', 'el', 'il', 'from', 'uit', 'aus',
  'major', 'minor', 'maj', 'min', 'dur', 'moll', 'majeur', 'mineur', 'flat', 'sharp',
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'bb', 'eb', 'ab', 'db', 'gb', 'cb', 'fs', 'cs', 'gs', 'ds', 'as',
  'arr', 'arranged', 'arrangement', 'arreglo', 'modified', 'transcribed', 'transcription', 'version', 'ver',
  'easy', 'simple', 'hard', 'solo', 'duet', 'trio', 'quartet', 'quintet', 'sextet', 'ensemble',
  'piano', 'guitar', 'violin', 'viola', 'flute', 'organ', 'clarinet', 'trumpet', 'trombone', 'horn',
  'tuba', 'harp', 'recorder', 'sax', 'saxophone', 'woodwind', 'brass', 'strings', 'band', 'orchestra',
  'kalimba', 'marimba', 'percussion', 'choir', 'choral', 'voice', 'vocal', 'satb', 'ttbb', 'ssaa',
  'hornpipe', 'jig', 'reel', 'strathspey', 'polka', 'waltz', 'march', 'air', 'tune', 'traditional', 'music',
  'variation', 'variations', 'set', 'bad', 'abc', 'example',
]);

/** Whether two short words are equal or within 1 edit (catches typos like cannon/canon, christmis/christmas, bonny/bonnie).
 * @param {string} a @param {string} b */
function nearWord(a, b) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 2) return false;
  if (a[0] !== b[0]) return false;
  // Simple edit distance <= 1 (or <= 2 for length >= 6 with prefix match)
  let i = 0, j = 0, diffs = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { ++i; ++j; continue; }
    ++diffs;
    if (diffs > 1) return false;
    if (a.length > b.length) ++i;
    else if (b.length > a.length) ++j;
    else { ++i; ++j; }
  }
  diffs += (a.length - i) + (b.length - j);
  return diffs <= 1 || (a.length >= 5 && b.length >= 5 && a.slice(0, 4) === b.slice(0, 4) && diffs <= 2);
}

const STRIP_BOILERPLATE_RE = /(?:(?:https?|fttp):\/\/\S+|www\.\S+|more\s+(?:handel|bach|musescore).*$|for\s+more\s+(?:handel|bach).*$|i\s+(?:reccommend|recommend|advise)\s+against.*$|uploaded\s+with\s+musescore.*$|from\s+musescore\s*\d.*$|please\s+read\s+["']?about\s+this\s+score.*$|edition\s+may\s+be\s+freely.*$|reformatted\s+by.*$|sequenced\s+by.*$|this\s+was\s+uploaded.*$|used\s+every\s+year.*$|not\s+used\s+in\s+\d{4}.*$|bach\s+interpolated.*$|originally\s+composed\s+for.*$|substuted\s+in.*$|written\s+with\s+(?:\w+\s+)?(?:flats?|sharps?)|\{[^}]*\}|\b(?:wip|draft\s*\d*|corrected|chord\s+reduction|this\s+one!?|titre\s+du\s+morceau|5000\s+follower\s+special|professional\s+production\s+full\s+score|performance\s*\+?\s*full\s+score|full\s+score|bad\s+abc\s+example)\b)/gi;

const STRIP_ARR_SCORING_RE = /\b(?:(?:piano|guitar|organ|choral|vocal|string|band|orchestra|brass|woodwind|flute|violin|cello|sax(?:ophone)?|marimba)\s+(?:arrangement|transcription|reduction|version|solo|duet|trio|quartet|quintet|sextet|ensemble|score|part)|(?:arr(?:anged|\.)?|transcribed|transcription|adapted|edited|harmonized|harmonised|bearbeitung|arreglo|reharmonization|simple\s+reharmonization|setting|modified|performed|played)(?:\s+and\s+\w+)?\s+(?:by|for|von|de|in|per|pour)\b[^—–;|]*|(?:arr\.|arreglo)\s+[^—–;|]*|(?:for|für|pour|per|para)\s+(?:solo\s+|the\s+most\s+ridiculous\s+)?(?:piano|pianos|guitar|guitars|violin|violins|viola|violas|cello|cellos|flute|flutes|clarinet|clarinets|oboe|bassoon|trumpet|trumpets|trombone|trombones|horn|horns|tuba|harp|organ|harpsichord|voice|voices|soprano|alto|tenor|bass|choir|chorus|strings|string\s+quartet|string\s+ensemble|brass\s+quintet|brass\s+sextet|woodwind\s+quintet|band|concert\s+band|orchestra|symphony\s+orchestra|marimba\s+quartet|sax(?:ophone)?\s+quartet|recorder|recorders|percussion|two|three|four|2|3|4|5|6|d\s+clarinet|the\s+evangelist|evangelista)[^—–;|]*|\b(?:piano\s+[234]\s+hands?|for\s+[234]\s+hands?|\d+\s+hands?|\d+\s+parts?|\d+\s+fingers?|a\s+\d\s+voci|satb|ttbb|ssaa|ssa|sab|atbb|aatb|operakor)\b)/gi;

const STRIP_KEY_RE = /\b(?:(?:in|en|im)\s+)?(?:[a-g](?:[#b♯♭]|[- ]?(?:sharp|flat))?\s*[- ]?\s*(?:major|minor|maj\.?|min\.?|dur|moll|majeur|mineur|mayor|menor)|(?:do|re|mi|fa|sol|la|si)\s+(?:majeur|mineur|mayor|menor|maggiore|minore))\b/gi;

const STRIP_CAT_RE = /\b(?:Op(?:us)?|BWV|HWV|RV|KV|K\.?\s*V|K|MWV|SWV|TWV|WAB|BuxWV|WoO|Hob|Sz|Wq|TrV|Anh|D|S|L|Z|P)[.,]?\s*(?:[IVX]{1,4}\s*[:./-]\s*)?\d{1,4}[a-z]?(?:\s*[,;:]?\s*(?:No|Nr|Nº|N°|№|N\s*o|Number|N)\.?\s*\d{1,3}[a-z]?)?(?:\s*\/\s*\d{1,3})?|\bNBA\s*#\s*\d+[a-z+]*|\bOld\s*#\s*\d+/gi;

/** Extract a clean, distinguishing piece name from subtitle (and differing title) inside a collection.
 * Strips composer, collection title, catalogue, key, scoring, arranger and boilerplate words.
 * @param {string} title @param {string} subtitle @param {string} composer @param {string} dominantTitle */
export function cleanPieceName(title, subtitle, composer, dominantTitle) {
  const domFold = ftsFold(dominantTitle || '');
  const titleFold = ftsFold(title || '');
  // If this row's own title differs substantially from the collection's dominant title (e.g. "Spanish Dance (Chocolate)" in Nutcracker), prefer it!
  let raw = subtitle || '';
  if (titleFold && domFold && titleFold !== domFold && !domFold.includes(titleFold) && !titleFold.includes(domFold)) {
    raw = title + (raw ? ' — ' + raw : '');
  }
  if (!raw) return '';

  // Check for quoted nickname/piece name first (e.g. "\"Cello\" — Étude Op. 25 No. 7", "«Suffocation»", "\"Thirds\"")
  let s = normRomanChars(raw);
  s = s.replace(STRIP_BOILERPLATE_RE, ' ');
  s = s.replace(STRIP_CAT_RE, ' ');
  s = s.replace(STRIP_ARR_SCORING_RE, ' ');
  s = s.replace(STRIP_KEY_RE, ' ');
  s = s.replace(MASK_YEAR_RE, ' ');
  s = s.replace(MASK_METER_RE, ' ');
  s = s.replace(MASK_VER_RE, ' ');
  s = s.replace(MASK_PARENT_WORK_NUM_RE, ' ');
  // Strip book/number/movement markers
  s = s.replace(BOOK_RE, ' ');
  s = s.replace(MVT_NUM_RE, ' ');
  s = s.replace(ORD_MVT_RE, ' ');
  s = s.replace(/\b(?:No|Nr|Nº|N°|№|Number)\s*\.?\s*(?:\d{1,3}[a-z]?|[IVXL]{1,5})\b/gi, ' ');
  s = s.replace(/#\s*\d{1,3}[a-z]?\b/g, ' ');
  s = s.replace(/\b(?:from|uit|aus)\s+(?:the\s+)?(?:ballet|opera|oratorio|suite|motet|cycle)?\s*/gi, ' ');
  // Strip leading/segment-start numbers & Roman numerals
  s = s.replace(/(?:^|[—–\-;]\s*)(?:0*\d{1,3}[a-z]?\.|[IVXL]{1,5}[.:]?)(?=\s|$)/g, ' ');
  // Strip tune-book / manuscript codes like HS.Wdb.040, C.Cd.075, VWMLa.082
  s = s.replace(/\b[A-Z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+\b/g, ' ');

  // Fold and remove composer name tokens and dominant collection title phrase/tokens
  let folded = ftsFold(s);
  if (!folded) return '';

  // Strip full dominant collection title (and common English/German/French equivalents like "album for the young" / "saint john passion")
  const stripPhrase = (/** @type {string} */ hay, /** @type {string} */ phrase) => {
    const pf = ftsFold(phrase).replace(/\b(?:op|bwv|hwv|rv|kv|sz|woo|no|nr|d|k|z|p)\s*\d+[a-z]?\b/g, '').replace(/\s+/g, ' ').trim();
    if (pf.length < 4) return hay;
    const esc = pf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return hay.replace(new RegExp(`\\b${esc}\\b`, 'g'), ' ').replace(/\s+/g, ' ').trim();
  };
  if (domFold) folded = stripPhrase(folded, domFold);
  // Also strip common translated/abbreviated collection names
  folded = folded.replace(/\b(?:album\s+for\s+the\s+young|ablum\s+for\s+the\s+young|saint\s+john\s+passion|christmas\s+oratorio|oratorio\s+di\s+natale|the\s+nutcracker\s+suite|nutcracker\s+suite|the\s+nutcracker|nutcracker|the\s+four\s+seasons|four\s+seasons|the\s+art\s+of\s+fugue|musical\s+offering|the\s+planets|planets|the\s+pines\s+of\s+rome|pines\s+of\s+rome|douze\s+etudes|poetic\s+waltzes|carnavall?\s+des\s+animaux|le\s+carnaval\s+des\s+animaux|messiah|for\s+children|after\s+(?:hungarian|slovakian)\s+folksongs|based\s+on\s+hu[ng]*arian\s+folk\s+tunes|a\s+l\s+usage\s+des\s+commencants|practical\s+manual\s+of\s+harmony|swan\s+lake|winterreise|schwanengesang|dichterliebe|kindertotenlieder|holberg\s+suite|the\s+seasons)\b/g, ' ').replace(/\s+/g, ' ').trim();

  // Strip composer full name and surname
  const compBase = (composer || '').replace(/^Attributed to\s+/i, '');
  const compWords = ftsFold(compBase).split(/\s+/).filter(w => w.length >= 3);
  if (compWords.length) {
    const compSet = new Set(compWords);
    // Also common spelling variants of surname (e.g. haendel, tschaikowsky)
    const sur = compWords[compWords.length - 1];
    if (sur === 'handel') compSet.add('haendel');
    if (sur === 'tchaikovsky') compSet.add('tschaikowsky');
    if (sur === 'pachelbel') { compSet.add('pachabel'); compSet.add('pacelbel'); }
    folded = folded.split(/\s+/).filter(w => !compSet.has(w)).join(' ').trim();
  }

  // Strip leading/trailing filler words & isolated single letters/numbers
  folded = folded.replace(/^(?:the|a|an|le|la|les|der|die|das|from|of|by|for|in|at|on|to|de|du|des|et|und|and|ou|or|mit|en|el|il)\s+/g, '');
  folded = folded.replace(/\s+(?:the|a|an|from|of|by|for|in|at|on|to|de|du|des|et|und|and|mit|en)$/g, '');
  // Deduplicate repeated identical halves ("dear delightful women dear delightful women" -> "dear delightful women")
  const toks = folded.split(/\s+/).filter(Boolean);
  if (toks.length >= 2 && toks.length % 2 === 0) {
    const half = toks.length / 2;
    if (toks.slice(0, half).join(' ') === toks.slice(half).join(' ')) {
      folded = toks.slice(0, half).join(' ');
    }
  }
  // Remove standalone leading/trailing numbers or bare voice/form words at edges
  folded = folded.replace(/^(?:soprano|alto|tenor|bass|original)\s+(?:aria|recitative|recitativo|chorus|chorale)\s*/i, '').trim();
  folded = folded.replace(/\s+(?:aria|recitative|recitativo|chorus|chorale|duet|song|bass|soprano|alto|tenor)$/i, '').trim();
  folded = folded.replace(/^(?:etude|prelude|caprice|nocturne|waltz|valse|march|marsch)\s*$/, '').trim();
  // Remove bare single-letter keys ("eb", "c", "g") or pure digits
  if (!folded || folded.length < 2 || /^\d+$/.test(folded) || /^[a-g][b#]?$/.test(folded)) return '';
  if (GENERIC_PIECE_NAMES.has(folded)) return '';
  // Also reject pure Roman numeral remnants
  if (romanToInt(folded) > 0 && folded.length <= 4) return '';
  // Reject if every remaining content word is already in domTitle (or within 1 char typo) or a filler/scoring/key word!
  const domWords = domFold ? domFold.split(/\s+/).filter(w => w.length >= 2) : [];
  if (domWords.length) {
    const remWords = folded.split(/\s+/).filter(Boolean);
    const hasNovel = remWords.some(w => {
      if (PIECE_FILLER_WORDS.has(w) || /^\d+$/.test(w) || w.length <= 1) return false;
      return !domWords.some(dw => nearWord(w, dw));
    });
    if (!hasNovel) return '';
  }
  return folded.slice(0, 64).trim();
}

// ===================================================================== tune opening similarity (Rule 2)
/** Extract collapsed non-zero interval sequence (transposition & repeated-note invariant).
 * @param {string} tuneOpen @param {string} tune */
export function nonZeroOpenIvs(tuneOpen, tune) {
  const raw = parseIntervals(tuneOpen || tune || '');
  const nz = /** @type {number[]} */ ([]);
  for (let i = 0; i < raw.length && nz.length < 18; ++i) {
    const d = raw[i];
    if (Number.isFinite(d) && d !== 0) nz.push(d);
  }
  return nz;
}

/** Whether a non-zero opening interval sequence is distinctive enough to identify a piece.
 * Rejects repeated-note-only lines, trills (1 -1 1 -1), and plain diatonic scales (uniq < 3).
 * @param {number[]} nz */
export function isDistinctiveOpen(nz) {
  if (nz.length < 5) return false;
  const win = nz.slice(0, 12);
  const counts = new Map();
  let maxC = 0;
  for (const x of win) {
    const c = (counts.get(x) || 0) + 1;
    counts.set(x, c);
    if (c > maxC) maxC = c;
  }
  if (counts.size < 3) return false;
  if (maxC * 100 > win.length * 65 && counts.size < 4) return false;
  return true;
}

/** Small bounded Levenshtein edit distance between two short integer arrays (length <= 12).
 * @param {number[]} a @param {number[]} b @param {number} maxEdits */
export function boundedEditDist(a, b, maxEdits) {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > maxEdits) return maxEdits + 1;
  let prev = new Int8Array(m + 1);
  let cur = new Int8Array(m + 1);
  for (let j = 0; j <= m; ++j) prev[j] = j;
  for (let i = 1; i <= n; ++i) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= m; ++j) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > maxEdits) return maxEdits + 1;
    const tmp = prev; prev = cur; cur = tmp;
  }
  return prev[m];
}

/** Whether two rows' opening tunes begin alike (allowing transposition, a pickup up to 3 notes,
 * repeated notes, and minor arrangement/ornament differences).
 * @param {number[]} nzA @param {number[]} nzB */
export function tunesBeginAlike(nzA, nzB) {
  if (!isDistinctiveOpen(nzA) || !isDistinctiveOpen(nzB)) return false;
  const offsets = [[0, 0], [1, 0], [0, 1], [2, 0], [0, 2], [3, 0], [0, 3]];
  for (const [oA, oB] of offsets) {
    const lenA = Math.min(12, nzA.length - oA);
    const lenB = Math.min(12, nzB.length - oB);
    const L = Math.min(lenA, lenB);
    if (L < 5) continue;
    const shifted = oA > 0 || oB > 0;
    let eq = 0;
    for (let k = 0; k < L; ++k) if (nzA[oA + k] === nzB[oB + k]) ++eq;
    if (L >= 8 && eq / L >= 0.78) return true;
    if (L >= 6 && eq / L >= 0.83 && (!shifted || eq >= 6)) return true;
    if (L === 5 && eq === 5 && !shifted) {
      const u = new Set(nzA.slice(oA, oA + 5));
      if (u.size >= 4) return true;
    }
    if (L >= 7) {
      const sA = nzA.slice(oA, oA + L);
      const sB = nzB.slice(oB, oB + L);
      const maxEd = L >= 9 ? 2 : 1;
      const d = boundedEditDist(sA, sB, maxEd);
      if (d <= maxEd && (L - d) / L >= 0.80) return true;
    }
  }
  return false;
}

// ===================================================================== collection evidence & whole-cycle rules (Rules 3 & 4)
const COLLECTION_TITLE_RE = /\b(?:etudes|études|preludes|préludes|präludien|caprices|variations|variationen|partite|lieder|gesänge|gesange|songs|airs|dances|tänze|taenze|walzer|waltzes|valses|mazurkas|nocturnes|polonaises|impromptus|bagatelles|intermezzi|studies|lessons|pieces|stücke|stuecke|poems|trios|duets|canons|inventions|sinfonias|sonatas|sonatinas|suites|partitas|symphonies|concertos|chorales|madrigals|motets|ballet|opera|oratorio|passion|johannespassion|matthäuspassion|mass|messe|requiem|cantata|magnificat|suite|partita|symphony|symphonie|sonata|sonate|concerto|quartet|quintet|album|book|livre|heft|manuscript|manual|m[ée]thode|collection|cycle|carnaval|seasons|stagioni|planets|pictures|exhibition|kunst\s+der\s+fuge|art\s+of\s+fugue|musikalisches\s+opfer|musical\s+offering|water\s+music|nutcracker|swan\s+lake|messiah|winterreise|müllerin|mullerin|schwanengesang|dichterliebe|kindertotenlieder|for\s+children|mikrokosmos|balkan\s+princess|beauty\s+and\s+the\s+beast|weihnachtsoratorium|christmas\s+oratorio|clavier|wohltemperierte|well\s+tempered|gloria|stabat\s+mater|te\s+deum|goldberg|pini\s+di\s+roma|holberg|bergamasque|symra|clairi[èe]res|sol\s*fa|undertale)\b/i;

const WHOLE_EXPLICIT_RE = /\b(?:complete|entire|full\s+(?:cycle|opera|ballet|oratorio|suite|symphony|sonata|concerto|work|set)|all\s+\d+\s+(?:movements?|etudes?|études?|preludes?|préludes?|songs?|variations?|pieces?)|mvt\.?\s*i\s*[-–—]\s*(?:iii|iv|v|vi)|mov(?:t|ement)?s?\s*1\s*[-–—]\s*[2-9]|(?:dances?|etudes?|études?|preludes?|préludes?|songs?|pieces?|no\.?s?)\s*\d+\s*(?:to|[-–—])\s*\d+|first\s+movement.*second\s+movement|tableaux\s+d'une\s+exposition|selections\s+from\s+the)\b/i;

const SINGLE_PIECE_SUB_RE = /\b(?:aria|chorus|recitative|recitativo|chorale|overture|finale|waltz|valse|march|scherzo|adagio|allegro|andante|presto|largo|courante|sarabande|gigue|allemande|bourr[ée]e|gavotte|minuet|menuet|rigaudon|passpied|prelude|prélude|fugue|fuga|nocturne|etude|étude|caprice|lied|duet|trio|variation|contrapunctus)\b/i;

/** Decide whether a base group is a collection (multi-piece work) vs a single piece in many arrangements.
 * Evidence rule (at least one must hold on the non-duplicate visible rows):
 *   E1: >= 2 distinct piece numbers whose rows do not share an opening tune, AND either numbered rows
 *       cover >= 25% of the group (or >= 2 rows in small groups <= 8), OR >= 3 distinct tune-incompatible
 *       numbered pieces while the largest single-tune cluster covers < 60% of tune-bearing rows.
 *   E2: >= 2 distinct cleaned piece names whose opening tunes do not match, AND (>= 30% of rows are
 *       named/numbered OR (>= 3 distinct non-matching names AND collection-like title)).
 *   E3: Collection/multi-movement title keyword AND >= 2 incompatible distinctive opening tunes
 *       with the largest single-tune cluster covering < 60% of tune-bearing rows.
 *   E4: Contains a whole-cycle outlier (>= 400 bars, >= 4000 notes, >= 3.5x median bars) plus
 *       at least one smaller piece with a different tune or explicit movement/piece label.
 * @param {any[]} visRows @param {string} domTitle */
export function evaluateCollectionEvidence(visRows, domTitle) {
  if (visRows.length < 2) return { isCollection: false, reason: '' };

  // Pre-cluster tune-bearing rows to check whether the group is dominated by one single tune (e.g. Flowers of Edinburgh, Canon in D)
  const tuneRows = visRows.filter(x => isDistinctiveOpen(x.nzOpen));
  /** @type {any[][]} */
  const tuneClusters = [];
  if (tuneRows.length >= 2 && tuneRows.length <= 200) {
    for (const x of tuneRows) {
      let placed = false;
      for (const cl of tuneClusters) {
        if (tunesBeginAlike(x.nzOpen, cl[0].nzOpen)) { cl.push(x); placed = true; break; }
      }
      if (!placed) tuneClusters.push([x]);
    }
  }
  const largestTuneShare = tuneRows.length >= 2 && tuneClusters.length
    ? Math.max(...tuneClusters.map(c => c.length)) / tuneRows.length
    : 0;

  // E1: >= 2 distinct tune-incompatible piece numbers with sufficient group support
  /** @type {Map<string, any[]>} */
  const byNum = new Map();
  let numberedCount = 0;
  for (const x of visRows) {
    if (x.pieceNumKey) {
      ++numberedCount;
      let list = byNum.get(x.pieceNumKey);
      if (!list) { list = []; byNum.set(x.pieceNumKey, list); }
      list.push(x);
    }
  }
  if (byNum.size >= 2) {
    // Count numbered keys that do NOT share the same opening tune (rules out "[1]" vs "[2]" variants of one folk tune)
    const numGroups = [...byNum.values()];
    /** @type {any[][]} */
    const numTuneClusters = [];
    for (const grp of numGroups) {
      let merged = false;
      for (const cl of numTuneClusters) {
        if (grp.some(a => cl.some(b => tunesBeginAlike(a.nzOpen, b.nzOpen)))) {
          cl.push(...grp);
          merged = true;
          break;
        }
      }
      if (!merged) numTuneClusters.push([...grp]);
    }
    const distinctNumTunes = numTuneClusters.length;
    const numShare = numberedCount / visRows.length;
    if (distinctNumTunes >= 2 && (
      numShare >= 0.25
      || (visRows.length <= 8 && numberedCount >= 2)
      || (distinctNumTunes >= 3 && largestTuneShare < 0.60)
    )) {
      return { isCollection: true, reason: 'E1:numbers' };
    }
  }

  const titleSuggestsCol = COLLECTION_TITLE_RE.test(domTitle || '')
    || visRows.some(x => /\bfrom\s+(?:the\s+)?(?:ballet|opera|oratorio|suite|cycle|album|book|livre)\b/i.test(x.it.subtitle || ''));

  // E2: >= 2 distinct cleaned piece names that do not share the same opening tune
  const byName = new Map();
  let namedOrNumCount = 0;
  for (const x of visRows) {
    if (x.pieceNumKey || x.pieceName) ++namedOrNumCount;
    if (x.pieceName) {
      let list = byName.get(x.pieceName);
      if (!list) { list = []; byName.set(x.pieceName, list); }
      list.push(x);
    }
  }
  if (byName.size >= 2) {
    const reps = [...byName.values()];
    /** @type {any[][]} */
    const clusters = [];
    for (const grp of reps) {
      let merged = false;
      for (const cl of clusters) {
        if (grp.some(a => cl.some(b => tunesBeginAlike(a.nzOpen, b.nzOpen)))) {
          cl.push(...grp);
          merged = true;
          break;
        }
      }
      if (!merged) clusters.push([...grp]);
    }
    const distinctTuneNames = clusters.length;
    const share = namedOrNumCount / visRows.length;
    if (titleSuggestsCol) {
      if (distinctTuneNames >= 2 && (share >= 0.30 || distinctTuneNames >= 3)) {
        return { isCollection: true, reason: 'E2:names+title' };
      }
    } else {
      // Without a collection keyword in title, require strong multi-piece evidence so single songs with descriptive subtitles never split.
      if (distinctTuneNames >= 3 && share >= 0.50 && largestTuneShare < 0.45) {
        return { isCollection: true, reason: 'E2:names' };
      }
    }
  }

  // E3: Collection title + diverse tunes (largest tune cluster < 60% of tune-bearing rows)
  if (titleSuggestsCol && tuneRows.length >= 2 && tuneClusters.length >= 2 && largestTuneShare < 0.60) {
    return { isCollection: true, reason: 'E3:title+tunes' };
  }

  // E4: Whole-cycle length outlier alongside smaller piece(s) with different tune or label
  const barsSorted = visRows.map(x => x.it.r.bars || 0).sort((a, b) => a - b);
  const notesSorted = visRows.map(x => x.it.r.notes || 0).sort((a, b) => a - b);
  const p25Bars = Math.max(1, barsSorted[Math.floor((barsSorted.length - 1) * 0.25)]);
  const p25Notes = Math.max(1, notesSorted[Math.floor((notesSorted.length - 1) * 0.25)]);
  const hasWhole = visRows.some(x =>
    (x.it.r.bars >= 400 && x.it.r.notes >= 4000 && x.it.r.bars >= p25Bars * 3.5 && x.it.r.notes >= p25Notes * 2.5)
    || (x.it.r.bars >= 200 && (WHOLE_EXPLICIT_RE.test(x.it.subtitle || '') || x.pInfo.isMultiRange))
  );
  if (hasWhole) {
    const hasDiffSmall = visRows.some(x =>
      x.it.r.bars < p25Bars * 2.5 && (x.pieceNumKey || x.pieceName || tuneRows.some(y => y !== x && y.it.r.bars >= 400 && !tunesBeginAlike(x.nzOpen, y.nzOpen)))
    );
    if (hasDiffSmall) return { isCollection: true, reason: 'E4:whole-cycle' };
  }

  return { isCollection: false, reason: '' };
}

/** Decide which rows inside a confirmed collection are whole-cycle / complete-work files (Rule 4).
 * Never flags a row with an explicit piece number > 1 (e.g. Symphony No. 9 Mvt. 2 Scherzo = 1484b).
 * @param {any[]} entries @param {any[]} visEntries */
function markWholeCycleRows(entries, visEntries) {
  const refSet = visEntries.length ? visEntries : entries;
  const barsList = refSet.map(x => x.it.r.bars || 0).sort((a, b) => a - b);
  const notesList = refSet.map(x => x.it.r.notes || 0).sort((a, b) => a - b);
  // Use lower-half median so even a 2-row group [70b, 919b] sees refBars = 70b
  const idx = Math.floor((barsList.length - 1) * 0.4);
  const refBars = Math.max(1, barsList[idx]);
  const refNotes = Math.max(1, notesList[idx]);

  for (const x of entries) {
    const bars = x.it.r.bars || 0;
    const notes = x.it.r.notes || 0;
    const sub = x.it.subtitle || '';
    const num = x.pInfo.num || 0;
    // Explicit non-first piece/movement number -> never reclassified as whole cycle
    if (num > 1 && !x.pInfo.isMultiRange) { x.isWhole = false; continue; }
    // Explicit multi-range or "Complete / Selections / First Movement - Second Movement"
    if (bars >= 200 && (x.pInfo.isMultiRange || WHOLE_EXPLICIT_RE.test(sub))) {
      x.isWhole = true;
      continue;
    }
    const singleWord = SINGLE_PIECE_SUB_RE.test(sub);
    // Extreme outlier (even if subtitle picked up "No. 1", e.g. Chopin Op. 25 919b!)
    if (bars >= 700 && notes >= 7000 && bars >= refBars * 4.5 && notes >= refNotes * 3.0) {
      x.isWhole = true;
      continue;
    }
    // Clear whole-work outlier with no piece number (e.g. Beethoven Op. 55/67, Bach suites/partitas, Goldberg, Holberg)
    if (num === 0 && !singleWord) {
      if (bars >= 380 && notes >= 3500 && bars >= refBars * 3.2 && notes >= refNotes * 2.2) {
        x.isWhole = true;
        continue;
      }
      if (bars >= 1000 && notes >= 12000 && bars >= refBars * 2.3 && notes >= refNotes * 1.8) {
        x.isWhole = true;
        continue;
      }
    }
    x.isWhole = false;
  }
}

// ===================================================================== main Pass 5: assignWorks
/** Build a compact, safe work key <= 135 chars. @param {string} base @param {string} tail */
function joinWorkKey(base, tail) {
  const full = tail ? base + '|' + tail : base;
  return full.length <= 135 ? full : full.slice(0, 135).replace(/[|:\s]+$/, '');
}

/** Assign `work`, `catalogue`, `cat_sort` (and `work_versions` / `work_best` for full & public-only)
 * to all `items` from clean.mjs Pass 1-4.
 * @param {any[]} items */
export function assignWorks(items, db, classify) {
  authorities(items);
  // 1. Identify popular traditional/anonymous titles (>= 3 non-named rows) for blank/Traditional/Anonymous folding ONLY.
  const tradTitleCounts = new Map();
  for (const it of items) {
    if (it.hidden || it.r.duplicate_of) continue;
    if (!it.comp || it.comp === 'Traditional' || it.comp === 'Anonymous') {
      const core = coreWorkTitle(it.title);
      if (core && core.length >= 4 && !GENERIC_WORK_TITLES.has(core) && !core.startsWith('bezeichnung standardisiert')) {
        tradTitleCounts.set(core, (tradTitleCounts.get(core) || 0) + 1);
      }
    }
  }
  const sharedTradWorks = new Set([...tradTitleCounts.entries()].filter(([, n]) => n >= 3).map(([k]) => k));

  // 2. Compute base work group key for each row (before collection splitting).
  /** @type {Map<string, any[]>} */
  const baseGroups = new Map();
  for (const it of items) {
    const core = coreWorkTitle(it.title);
    const compBase = it.comp.replace(/^Attributed to\s+/i, '');
    const cf = ftsFold(compBase);
    const isGeneric = !core || core.length < 4 || GENERIC_WORK_TITLES.has(core) || core.startsWith('bezeichnung standardisiert');
    const isNamed = !!compBase && compBase !== 'Traditional' && compBase !== 'Anonymous';

    let baseWork = '';
    if (isNamed) {
      if (it.catInfo?.baseCatKey) {
        // Multi-movement single work with explicit opus sub-number in title (e.g. Piano Sonata Op. 27 No. 2) keeps its sub-number in baseWork.
        const useFullCat = it.catInfo.titleHasSubNum && MULTI_MVT_WORK_TITLE_RE.test(it.title || '');
        baseWork = cf + '|' + (useFullCat ? it.catInfo.catKey : it.catInfo.baseCatKey);
      } else if (!isGeneric) {
        const tb = splitTitleBook(core);
        baseWork = cf + '|' + tb.base;
      } else {
        baseWork = 'id:' + it.r.id;
      }
    } else if (!isGeneric && (sharedTradWorks.has(core) || core.length >= 4)) {
      baseWork = 'trad:' + core;
    } else {
      baseWork = 'id:' + it.r.id;
    }

    it.work = baseWork;
    if (!it.blocked && !it.original && !baseWork.startsWith('id:')) {
      let g = baseGroups.get(baseWork);
      if (!g) { g = []; baseGroups.set(baseWork, g); }
      g.push(it);
    }
  }

  // 3. Evaluate each multi-row base group for collection evidence and split into distinct pieces!
  let collectionsDetected = 0;
  let tuneJoins = 0;
  let wholeCyclesFound = 0;

  for (const [baseWork, groupItems] of baseGroups) {
    // Non-duplicate visible rows drive the collection decision (includes licence_conflict rows so Winterreise etc. split properly!).
    const visItems = groupItems.filter(it => !it.hidden && !it.r.duplicate_of);
    if (visItems.length < 2) {
      // Single visible row: if it has a catalogue + sub-number, catInfo already formatted catalogue & catSort!
      continue;
    }

    // Dominant title in this group (most frequent non-empty title among visible rows)
    const titleFreq = new Map();
    for (const it of visItems) {
      if (it.title) titleFreq.set(it.title, (titleFreq.get(it.title) || 0) + 1);
    }
    let domTitle = '';
    let domCnt = -1;
    for (const [t, c] of titleFreq) {
      if (c > domCnt) { domCnt = c; domTitle = t; }
    }

    const msPrefix = detectSharedMsPrefix(visItems);

    const entries = groupItems.map((it, idx) => {
      const pInfo = extractPieceNum(it.title, it.subtitle, it.catInfo, msPrefix);
      const pieceNumKey = pInfo.num ? ((pInfo.book ? 'b' + pInfo.book + ':' : '') + pInfo.num + pInfo.suffix) : '';
      const pieceName = cleanPieceName(it.title, it.subtitle, it.comp, domTitle);
      const nzOpen = nonZeroOpenIvs(it.r.tune_open, it.r.tune);
      const midIvs = parseIntervals(it.r.tune_mid || '');
      return {
        idx, it, pInfo, pieceNumKey, pieceName, nzOpen, midIvs,
        isWhole: false,
      };
    });
    const visEntries = entries.filter(x => !x.it.hidden && !x.it.r.duplicate_of);

    const ev = evaluateCollectionEvidence(visEntries, domTitle);
    if (!ev.isCollection) continue;
    ++collectionsDetected;
    for (const e of entries) {
      e.it.set = baseWork;
      e.it.number = e.pieceNumKey;
    }

    // Step 3a: Flag whole-cycle files (Rule 4)
    markWholeCycleRows(entries, visEntries);

    // Clear collection-wide repeated subtitles that appear on >= 3 unnumbered entries with >= 3 distinct tunes
    // (e.g. a shared header subtitle like "Buxtehude - Aria: La Capricciosa" or "60 Lessons").
    /** @type {Map<string, any[]>} */
    const unnumByName = new Map();
    for (const e of entries) {
      if (e.isWhole || e.pieceNumKey || !e.pieceName) continue;
      let list = unnumByName.get(e.pieceName);
      if (!list) { list = []; unnumByName.set(e.pieceName, list); }
      list.push(e);
    }
    for (const list of unnumByName.values()) {
      if (list.length < 3) continue;
      const withTune = list.filter(e => isDistinctiveOpen(e.nzOpen));
      /** @type {any[][]} */
      const cls = [];
      for (const e of withTune) {
        let ok = false;
        for (const c of cls) if (tunesBeginAlike(e.nzOpen, c[0].nzOpen)) { c.push(e); ok = true; break; }
        if (!ok) cls.push([e]);
      }
      if (cls.length >= 3) {
        for (const e of list) e.pieceName = '';
      }
    }

    // Step 3b: Union-Find across non-whole entries in this collection
    const n = entries.length;
    const parent = new Int32Array(n);
    /** @type {(string | null)[]} */
    const compNum = new Array(n); // explicit pieceNumKey owned by component root (if any)
    /** @type {( { book: number, num: number, suffix: string } | null)[]} */
    const compPInfo = new Array(n);
    for (let i = 0; i < n; ++i) {
      parent[i] = i;
      if (!entries[i].isWhole && entries[i].pieceNumKey) {
        compNum[i] = entries[i].pieceNumKey;
        compPInfo[i] = { book: entries[i].pInfo.book, num: entries[i].pInfo.num, suffix: entries[i].pInfo.suffix };
      } else {
        compNum[i] = null;
        compPInfo[i] = null;
      }
    }
    const find = (/** @type {number} */ x) => {
      while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
      return x;
    };
    const numsCompatible = (/** @type {{ book: number, num: number, suffix: string } | null} */ a, /** @type {{ book: number, num: number, suffix: string } | null} */ b) => {
      if (!a || !b) return true;
      if (a.num !== b.num || a.suffix !== b.suffix) return false;
      if (a.book && b.book && a.book !== b.book) return false;
      return true;
    };
    const mergePInfo = (/** @type {{ book: number, num: number, suffix: string } | null} */ a, /** @type {{ book: number, num: number, suffix: string } | null} */ b) => {
      if (!a) return b;
      if (!b) return a;
      return { book: a.book || b.book, num: a.num, suffix: a.suffix };
    };
    const tryUnion = (/** @type {number} */ i, /** @type {number} */ j) => {
      const ri = find(i), rj = find(j);
      if (ri === rj) return false;
      if (!numsCompatible(compPInfo[ri], compPInfo[rj])) return false;
      const root = ri < rj ? ri : rj;
      const other = ri < rj ? rj : ri;
      parent[other] = root;
      const mp = mergePInfo(compPInfo[root], compPInfo[other]);
      compPInfo[root] = mp;
      compNum[root] = mp ? ((mp.book ? 'b' + mp.book + ':' : '') + mp.num + mp.suffix) : null;
      return true;
    };

    // Union exact same pieceNumKey (ignoring whole rows)
    /** @type {Map<string, number>} */
    const firstByNum = new Map();
    for (let i = 0; i < n; ++i) {
      if (entries[i].isWhole || !entries[i].pieceNumKey) continue;
      const k = entries[i].pieceNumKey;
      const prev = firstByNum.get(k);
      if (prev !== undefined) tryUnion(prev, i);
      else firstByNum.set(k, i);
    }

    // Union exact same (book, pieceName) when pieceName is non-empty AND does not conflict across explicit numbers
    /** @type {Map<string, number[]>} */
    const byPieceName = new Map();
    for (let i = 0; i < n; ++i) {
      if (entries[i].isWhole || !entries[i].pieceName) continue;
      const k = (entries[i].pInfo.book ? 'b' + entries[i].pInfo.book + ':' : '') + entries[i].pieceName;
      let list = byPieceName.get(k);
      if (!list) { list = []; byPieceName.set(k, list); }
      list.push(i);
    }
    for (const idxs of byPieceName.values()) {
      if (idxs.length < 2) continue;
      const distinctNums = new Set(idxs.map(i => entries[i].pieceNumKey).filter(Boolean));
      if (distinctNums.size <= 1) {
        for (let k = 1; k < idxs.length; ++k) tryUnion(idxs[0], idxs[k]);
      }
    }

    // Step 3c: Join keys & unkeyed rows inside this collection when their opening tunes match (Rule 2!)
    // Cap pairwise scan for huge degenerate groups (in practice max collection is ~60 rows).
    const tuneEntries = entries.filter(e => !e.isWhole && isDistinctiveOpen(e.nzOpen));
    if (tuneEntries.length >= 2 && tuneEntries.length <= 200) {
      for (let a = 0; a < tuneEntries.length; ++a) {
        const ea = tuneEntries[a];
        for (let b = a + 1; b < tuneEntries.length; ++b) {
          const eb = tuneEntries[b];
          if (find(ea.idx) === find(eb.idx)) continue;
          if (!numsCompatible(compPInfo[find(ea.idx)], compPInfo[find(eb.idx)])) continue;
          const bA = Math.max(1, ea.it.r.bars || 0), bB = Math.max(1, eb.it.r.bars || 0);
          const barRatio = Math.max(bA, bB) / Math.min(bA, bB);
          const bothUnkeyed = !ea.pieceNumKey && !ea.pieceName && !eb.pieceNumKey && !eb.pieceName;
          const maxRatio = bothUnkeyed ? 2.2 : 3.5;
          if (barRatio > maxRatio) continue;
          if (tunesBeginAlike(ea.nzOpen, eb.nzOpen)) {
            if (tryUnion(ea.idx, eb.idx)) ++tuneJoins;
          }
        }
      }
    }

    // Step 3d: Group entries by final component and assign work key, catalogue & cat_sort!
    /** @type {Map<number, any[]>} */
    const byComp = new Map();
    const wholeRows = /** @type {any[]} */ ([]);
    for (let i = 0; i < n; ++i) {
      if (entries[i].isWhole) { wholeRows.push(entries[i]); continue; }
      const r = find(i);
      let list = byComp.get(r);
      if (!list) { list = []; byComp.set(r, list); }
      list.push(entries[i]);
    }

    // Whole-cycle rows stand together as `baseWork|whole` (Rule 4), sorting before No. 1
    if (wholeRows.length) {
      ++wholeCyclesFound;
      for (const e of wholeRows) {
        const it = e.it;
        it.work = joinWorkKey(baseWork, 'whole');
        if (it.catInfo?.parsed) {
          const fmt = formatCatalogueAndSort({ ...it.catInfo.parsed, book: 0, n2raw: '', n2: 0, n2s: '', n3: 0 }, it.title);
          it.catalogue = fmt.catalogue;
          it.catSort = fmt.catSort;
        } else {
          it.catSort = `1:${natKey(domTitle)}:000:0000 :whole:${natKey(it.title)}`;
        }
      }
    }

    // Non-whole components
    for (const [root, members] of byComp) {
      const pInfo = compPInfo[root];
      // Find best pieceName among members (preferring the most frequent non-empty cleaned pieceName)
      const nameCounts = new Map();
      for (const e of members) {
        if (e.pieceName) nameCounts.set(e.pieceName, (nameCounts.get(e.pieceName) || 0) + 1);
      }
      let bestName = '', bestNameCnt = 0;
      for (const [nm, c] of nameCounts) {
        if (c > bestNameCnt || (c === bestNameCnt && nm < bestName)) { bestName = nm; bestNameCnt = c; }
      }
      // Best book (if any member has book)
      let bestBook = pInfo?.book || 0;
      if (!bestBook) {
        for (const e of members) if (e.pInfo.book) { bestBook = e.pInfo.book; break; }
      }

      if (pInfo && pInfo.num) {
        // Numbered piece (including any name-only or unnumbered rows joined to it by tune!)
        const tail = (pInfo.book ? 'b' + pInfo.book + ':' : '') + 'no ' + pInfo.num + pInfo.suffix;
        const wk = joinWorkKey(baseWork, tail);
        for (const e of members) {
          const it = e.it;
          it.work = wk;
          if (it.catInfo?.parsed) {
            const multiMvt = it.catInfo.titleHasSubNum && MULTI_MVT_WORK_TITLE_RE.test(it.title || '');
            if (multiMvt) {
              // Keep Op. 27 No. 2 as catalogue, put movement number into n3 for cat_sort!
              const fmt = formatCatalogueAndSort({ ...it.catInfo.parsed, n3: pInfo.num }, it.title, bestName);
              it.catalogue = fmt.catalogue;
              it.catSort = fmt.catSort;
            } else {
              const fmt = formatCatalogueAndSort({
                ...it.catInfo.parsed,
                book: pInfo.book || 0,
                n2raw: String(pInfo.num) + pInfo.suffix,
                n2: pInfo.num,
                n2s: pInfo.suffix,
                explicitNo: true,
              }, it.title, bestName);
              it.catalogue = fmt.catalogue;
              it.catSort = fmt.catSort;
            }
          } else {
            const bkS = String(pInfo.book || 0).padStart(3, '0');
            const nS = String(pInfo.num).padStart(4, '0') + (pInfo.suffix || ' ');
            it.catSort = `1:${natKey(domTitle)}:${bkS}:${nS}:${bestName ? natKey(bestName) : ''}:${natKey(it.title)}`;
          }
        }
      } else if (bestName) {
        // Named piece without number
        const tail = (bestBook ? 'b' + bestBook + ':' : '') + 'p:' + bestName;
        const wk = joinWorkKey(baseWork, tail);
        for (const e of members) {
          const it = e.it;
          it.work = wk;
          if (it.catInfo?.parsed) {
            const fmt = formatCatalogueAndSort({ ...it.catInfo.parsed, book: bestBook, n2raw: '', n2: 0, n2s: '' }, it.title, bestName);
            it.catalogue = fmt.catalogue;
            it.catSort = fmt.catSort;
          } else {
            const bkS = String(bestBook).padStart(3, '0');
            it.catSort = `1:${natKey(domTitle)}:${bkS}:9999 :${natKey(bestName)}:${natKey(it.title)}`;
          }
        }
      } else if (members.length >= 2) {
        // Unnumbered, unnamed rows that matched each other by opening tune -> grouped together!
        const minId = members.map(e => e.it.r.id).sort()[0];
        const wk = joinWorkKey(baseWork, 'u:' + minId);
        for (const e of members) {
          const it = e.it;
          it.work = wk;
          if (it.catInfo?.parsed) {
            const fmt = formatCatalogueAndSort({ ...it.catInfo.parsed, book: bestBook, n2raw: '', n2: 0, n2s: '' }, it.title, 'z:' + minId);
            it.catalogue = fmt.catalogue;
            it.catSort = fmt.catSort;
          } else {
            it.catSort = `1:${natKey(domTitle)}:${String(bestBook).padStart(3, '0')}:9999 :z:${minId}:${natKey(it.title)}`;
          }
        }
      } else {
        // Rule 3: Row of a collection with neither number, name nor matching tune STANDS ALONE!
        const e = members[0];
        const it = e.it;
        it.work = joinWorkKey(baseWork, 'id:' + it.r.id);
        if (it.catInfo?.parsed) {
          const fmt = formatCatalogueAndSort({ ...it.catInfo.parsed, book: bestBook, n2raw: '', n2: 0, n2s: '' }, it.title, 'z:' + it.r.id);
          it.catalogue = fmt.catalogue;
          it.catSort = fmt.catSort;
        } else {
          it.catSort = `1:${natKey(domTitle)}:${String(bestBook).padStart(3, '0')}:9999 :z:${it.r.id}:${natKey(it.title)}`;
        }
      }
    }
  }

  reconcile(items, db);
  if (classify) for (const it of items) classify(it);

  // 4. Compute best representative & version counts per `work` for visible canonical clean rows (full and public-only).
  /** @param {boolean} pubOnly */
  const markWorkBest = pubOnly => {
    /** @type {Map<string, any[]>} */
    const byWork = new Map();
    for (const it of items) {
      if (it.r.duplicate_of || it.hidden || it.r.licence_conflict) continue;
      if (pubOnly && it.living) continue;
      let list = byWork.get(it.work);
      if (!list) { list = []; byWork.set(it.work, list); }
      list.push(it);
    }
    for (const list of byWork.values()) {
      list.sort((a, b) => (b.quality - a.quality) || (b.r.rating - a.r.rating) || (b.r.views - a.r.views) || (b.r.notes - a.r.notes) || (a.r.rowid - b.r.rowid));
      const n = list.length;
      for (let k = 0; k < n; ++k) {
        if (pubOnly) { list[k].workVersionsPub = n; list[k].workBestPub = k === 0 ? 1 : 0; }
        else { list[k].workVersions = n; list[k].workBest = k === 0 ? 1 : 0; }
      }
    }
    for (const it of items) {
      if (it.r.duplicate_of || it.hidden || it.r.licence_conflict) {
        if (pubOnly) { it.workVersionsPub = 1; it.workBestPub = it.living ? 0 : 1; }
        else { it.workVersions = 1; it.workBest = 1; }
      } else if (pubOnly && it.living) {
        it.workVersionsPub = 0;
        it.workBestPub = 0;
      }
    }
  };
  markWorkBest(false);
  markWorkBest(true);

  return { collectionsDetected, tuneJoins, wholeCyclesFound };
}
