// SPDX-License-Identifier: MIT
// Catalogue labels and sort keys. Musical identity lives in identity.mjs.
import { ftsFold } from './text.mjs';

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

/** Normalize a catalogue prefix string. @param {string} rawPfx */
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
  const n1raw = String(m[3] || '').replace(/^0+(?=\d)/, '');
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

  n2raw = n2raw.replace(/^0+(?=\d)/, '');
  const n2s = n2raw ? n2raw.replace(/^\d+/, '') : '';
  const parsed = { pfx, roman, n1raw, n1, n1s, n2raw, n2, n2s, n3, book: 0, explicitNo: /^Op\.$/i.test(pfx) || /(?:no|nr|nº|n°|№|number|#|n\d)/i.test(m[0]) };
  const fmt = formatCatalogueAndSort(parsed, title);
  return { ...fmt, parsed, titleHasSubNum };
}

// ===================================================================== core work title
/** Compute a normalized core title for grouping multiple settings of the same work.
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

const MASK_URL_RE = /(?:https?|fttp):\/\/\S+|www\.\S+/gi;
const MASK_YEAR_RE = /\b(?:1[4-9]\d{2}|20[0-2]\d)\b/g;
const MASK_METER_RE = /\b\d{1,2}\s*\/\s*(?:2|4|8|16|32)\b/g;
const MASK_VER_RE = /\b(?:musescore\s*\d+|v(?:er(?:sion)?)?[._\s]*\d+(?:\.\d+)*|draft\s*\d+|take\s*\d+|mix\s*\d+(?:\.\d+)*|(?:1st|2nd|3rd|\d+th)\s+version|\d+\s+follower)\b/gi;
const MASK_SCORING_NUM_RE = /\b(?:(?:for|in|a|à)\s+)?\d{1,2}\s+(?:hands?|parts?|voices?|voci|pianos?|violins?|violas?|cellos?|flutes?|guitars?|trombones?|trumpets?|horns?|clarinets?|recorders?|players?|fingers?|strings?|flats?|sharps?|voix)\b|\b(?:piano|guitar|violin|organ)\s+\d\s+hands?\b|\b\d+v,?\s*\d+c\b|\b\d+(?:st|nd|rd|th)\s+(?:century|ed\.?)\b/gi;
const MASK_PARENT_WORK_NUM_RE = /\b(?:symphon(?:y|ie)|sym\.?|sonat(?:a|e|ina)|concert(?:o|)|konzert|quartet|quintet|trio|suite|partita|mass|messe|overture|serenade|divertimento|sinfonia)\s+(?:no|nr|nº|n°|№|n|#)\.?\s*(?:\d{1,2}|[IVX]{1,4})\b|\b\d{1,2}(?:st|nd|rd|th|a)\s+(?:symphon(?:y|ie)|sinfonia|sonat(?:a|e)|concert(?:o|)|quartet|suite|partita)\b/gi;
const MASK_DATE_ORD_RE = /\b\d{1,2}(?:st|nd|rd|th|de|er)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/gi;

const MULTI_RANGE_RE = /\b(?:(?:no\.?s?|nr\.?|mvt\.?|mov(?:t|ement)?s?|dances?|etudes?|études?|preludes?|préludes?|songs?|pieces?)\s*\d+\s*(?:to|[-–—]|,|&)\s*\d+|mvt\.?\s*[ivx]+\s*[-–—]\s*[ivx]+|first\s+movement.*second\s+movement|all\s+\d+\s+(?:movements?|etudes?|études?|preludes?|préludes?|songs?|variations?|pieces?))\b/i;

const BOOK_RE = /\b(?:book|bk|vol(?:ume)?|livre|heft|cahier)\s*\.?\s*(\d{1,2}|[IVX]{1,4})\b/i;
const EXPLICIT_NO_RE = /(?:^|[\s,;:(\[—–\-/])(?:No|Nr|Nº|N°|№|N\s+o|Number)\s*\.?\s*(\d{1,3}[a-z]?|[IVXL]{1,5})\b/i;
const HASH_NO_RE = /(?:^|[\s,;:(\[—–\-/])#\s*(\d{1,3}[a-z]?)\b/;
const ITEM_TYPE_NUM_RE = /\b(?:etude|étude|prelude|prélude|präludium|caprice|capriccio|lied|song|gesang|chanson|mélodie|melodie|valse|waltz|walzer|mazurka|polonaise|nocturne|impromptu|bagatelle|intermezzo|romance|study|lesson|piece|stück|variation|variatio|var\.|contrapunctus|fugue|fuga|canon|canone|invention|chorale|choral|aria|chorus|dance|tanz|air|tune|hymn|march|marsch|marche|minuet|menuet|menuett|scene)\s*\.?\s*(\d{1,3}[a-z]?|[IVXL]{1,5})\b/i;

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

// Item numbers within a set affect catalogue display and can veto a join.
// They never imply a movement or supply evidence that two scores match.
export function extractPieceNum(title, subtitle, catInfo) {
  const text = maskNonPieceNumbers(subtitle) + ' ' + maskNonPieceNumbers(title);
  const volume = BOOK_RE.exec(text)?.[1];
  const book = parseInt(volume) || romanToInt(volume);
  const empty = { book, num: 0, suffix: '' };
  if (MULTI_RANGE_RE.test(text) || catInfo?.titleHasSubNum && MULTI_MVT_WORK_TITLE_RE.test(title)) return empty;
  const cat = catInfo?.parsed;
  if (cat?.n2) return { book, num: cat.n2, suffix: cat.n2s };
  for (const re of [EXPLICIT_NO_RE, HASH_NO_RE, ITEM_TYPE_NUM_RE]) {
    const parsed = parsePieceToken(re.exec(text)?.[1]);
    if (parsed) return { book, ...parsed };
  }
  return empty;
}

export function numberPieces(items) {
  const sets = new Map();
  for (const it of items) {
    const cat = it.catInfo.parsed;
    if (!cat || it.hidden || it.r.duplicate_of || it.r.licence_conflict) continue;
    const key = it.comp + '|' + it.catInfo.baseCatKey;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(it);
  }
  for (const group of sets.values()) {
    const pieces = group.map(it => extractPieceNum(it.title, it.subtitle, it.catInfo));
    if (new Set(pieces.map(p => p.num).filter(Boolean)).size < 2) continue;
    const lengths = group.map(it => it.r.bars).sort((a,b) => a-b);
    const median = lengths[Math.floor((lengths.length-1)/2)];
    for (const [i,it] of group.entries()) {
      const {book,num,suffix} = pieces[i];
      const whole = it.complete || it.r.bars > 4 * median;
      it.number = !whole && num ? String(num) + suffix : '';
      const cat = { ...it.catInfo.parsed, book, n2: whole ? 0 : num, n2raw: it.number, n2s: suffix, explicitNo: true };
      const fmt = formatCatalogueAndSort(cat, it.title, whole || num ? '' : it.title);
      it.catalogue = fmt.catalogue;
      it.catSort = fmt.catSort;
    }
  }
}
