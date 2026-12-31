// Deterministic multilingual singing G2P targeting Stellate's PhonemeStream.h inventory.
// Languages: EN, LA, JA (Hiragana/Katakana/Romaji), ES, KO (Hangul Jamo), FR, DE, IT, PT, IPA.
// Zero dependencies. Works in browser (window.S88PhonemesI18n) and Node (module.exports).
(function (/** @type {typeof globalThis} */ root) {
'use strict';

const LANGS = ['EN', 'LA', 'JA', 'ES', 'KO', 'FR', 'DE', 'IT', 'PT', 'IPA'];
const LANG_NAMES = ['ENGLISH', 'CHURCH LATIN', 'JAPANESE', 'SPANISH', 'KOREAN', 'FRENCH', 'GERMAN', 'ITALIAN', 'PORTUGUESE', 'IPA'];
const VOWELS = new Set(['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW', 'E', 'O', 'AX']);

/** @param {string} ph */
const isVowelPh = ph => VOWELS.has(ph.replace(/[012]$/, ''));
/** @param {string[]} arr @param {number} stressIdx @returns {string[]} */
const addStress = (arr, stressIdx) => {
  /** @type {number[]} */
  const syls = [];
  for (let i = 0; i < arr.length; i++) { const p = arr[i]; if (p && isVowelPh(p)) syls.push(i); }
  if (!syls.length) return arr.slice();
  const pick = Math.max(0, Math.min(syls.length - 1, stressIdx));
  const out = arr.slice();
  syls.forEach((pos, idx) => {
    const base = (out[pos] || '').replace(/[012]$/, '');
    out[pos] = base === 'AX' ? 'AX' : base + (idx === pick ? '1' : '0');
  });
  return out;
};

/** @param {unknown} s */
const stripAccents = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---- Japanese: kana -> romaji -> moras -> phonemes
const KANA_MAP = [
  'a', 'a', 'i', 'i', 'u', 'u', 'e', 'e', 'o', 'o', 'ka', 'ga', 'ki', 'gi', 'ku', 'gu', 'ke', 'ge', 'ko', 'go',
  'sa', 'za', 'shi', 'ji', 'su', 'zu', 'se', 'ze', 'so', 'zo', 'ta', 'da', 'chi', 'ji', 'Q', 'tsu', 'zu', 'te', 'de', 'to', 'do',
  'na', 'ni', 'nu', 'ne', 'no', 'ha', 'ba', 'pa', 'hi', 'bi', 'pi', 'fu', 'bu', 'pu', 'he', 'be', 'pe', 'ho', 'bo', 'po',
  'ma', 'mi', 'mu', 'me', 'mo', 'ya', 'ya', 'yu', 'yu', 'yo', 'yo', 'ra', 'ri', 'ru', 're', 'ro', 'wa', 'wa', 'i', 'e', 'wo', 'n', 'vu',
];
/** @type {Record<number, [string, boolean]>} */
const SMALL_KANA = { 0x3083: ['a', true], 0x3085: ['u', true], 0x3087: ['o', true], 0x3041: ['a', false], 0x3043: ['i', false], 0x3045: ['u', false], 0x3047: ['e', false], 0x3049: ['o', false] };
/** @type {Record<string, string>} */
const MACRONS = { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ee', ō: 'oo', Ā: 'aa', Ī: 'ii', Ū: 'uu', Ē: 'ee', Ō: 'oo' };

/** @param {unknown} input @returns {string} */
function kanaToRomaji(input) {
  let out = '';
  for (const ch of String(input || '')) {
    const mac = MACRONS[ch];
    if (mac) { out += mac; continue; }
    let cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (cp >= 0x30A1 && cp <= 0x30F6) cp -= 0x60;
    const sk = SMALL_KANA[cp];
    if (sk) {
      const [v, yo] = sk;
      if (out && /[a-z]$/.test(out)) {
        const last = out[out.length - 1] || '';
        if (yo) {
          if (last === 'i') {
            out = out.slice(0, -1);
            if (!/(sh|ch|j)$/.test(out)) out += 'y';
          }
          out += v;
        } else {
          if ('uieoa'.includes(last)) out = out.slice(0, -1);
          out += v;
        }
      } else out += v;
      continue;
    }
    if (cp === 0x30FC) { if (out) out += out[out.length - 1]; continue; }
    if (cp === 0x3063) { out += 'Q'; continue; }
    if (cp >= 0x3041 && cp <= 0x3094) {
      const k = KANA_MAP[cp - 0x3041] || '';
      out += k === 'Q' ? 'Q' : k;
      continue;
    }
    if (cp < 0x80) out += ch.toLowerCase();
  }
  let r = '';
  for (let i = 0; i < out.length; i++) {
    if (out[i] === 'Q') {
      if (i + 1 < out.length) r += out[i + 1] === 'c' ? 't' : (out[i + 1] || '');
      continue;
    }
    r += out[i] || '';
  }
  return r;
}

/** @type {Record<string, string>} */
const JA_VOWEL = { a: 'AA', i: 'IY', u: 'UW', e: 'E', o: 'O' };
/** @type {[string, string[]][]} */
const JA_ONSETS = [
  ['sh', ['SH']], ['ch', ['CH']], ['ts', ['T', 'S']], ['ky', ['K', 'Y']], ['gy', ['G', 'Y']], ['ny', ['N', 'Y']],
  ['hy', ['HH', 'Y']], ['by', ['B', 'Y']], ['py', ['P', 'Y']], ['my', ['M', 'Y']], ['ry', ['DX', 'Y']], ['jy', ['JH']],
  ['k', ['K']], ['g', ['G']], ['s', ['S']], ['z', ['Z']], ['j', ['JH']], ['t', ['T']], ['d', ['D']], ['n', ['N']],
  ['h', ['HH']], ['f', ['F']], ['b', ['B']], ['p', ['P']], ['m', ['M']], ['y', ['Y']], ['r', ['DX']], ['l', ['DX']],
  ['w', ['W']], ['v', ['V']], ['c', ['K']],
];

/** @param {unknown} word @returns {{ text: string, ph: string[], gem: boolean }[]} */
function jaMoras(word) {
  const s = kanaToRomaji(word);
  /** @type {{ text: string, ph: string[], gem: boolean }[]} */
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (!c || c === "'" || c === '-' || c === ' ') { i++; continue; }
    const jv = JA_VOWEL[c];
    if (jv) {
      const prev = out[out.length - 1];
      const prevLast = prev?.ph[prev.ph.length - 1];
      if (prev && prevLast && isVowelPh(prevLast) && !prev.gem) {
        const pv = prev.text.slice(-1);
        if (c === pv || (pv === 'o' && c === 'u') || (pv === 'e' && c === 'i')) {
          out.push({ text: '-', ph: [prevLast], gem: false });
          i++;
          continue;
        }
      }
      out.push({ text: c, ph: [jv + '2'], gem: false });
      i++;
      continue;
    }
    const nextCh = s[i + 1] || '';
    if (c === 'n' && (i + 1 >= s.length || (!JA_VOWEL[nextCh] && nextCh !== 'y') || nextCh === "'")) {
      const nx = nextCh === "'" ? (s[i + 2] || '') : nextCh;
      const ph = (nx === 'p' || nx === 'b' || nx === 'm') ? 'M' : (nx === 'k' || nx === 'g') ? 'NG' : 'N';
      out.push({ text: 'n', ph: [ph], gem: false });
      i += nextCh === "'" ? 2 : 1;
      continue;
    }
    if (i + 1 < s.length && nextCh === c && c !== 'n') {
      const prev = out[out.length - 1];
      if (prev) { prev.gem = true; prev.text += c; }
      i++;
      continue;
    }
    if (c === 't' && s.slice(i, i + 3) === 'tch') {
      const prev = out[out.length - 1];
      if (prev) { prev.gem = true; prev.text += 't'; }
      i++;
      continue;
    }
    let matched = false;
    for (const [k, phs] of JA_ONSETS) {
      const vowCh = s[i + k.length] || '', vowPh = JA_VOWEL[vowCh];
      if (s.startsWith(k, i) && i + k.length < s.length && vowPh) {
        out.push({ text: s.slice(i, i + k.length + 1), ph: phs.concat(vowPh + '2'), gem: false });
        i += k.length + 1;
        matched = true;
        break;
      }
    }
    if (!matched) i++;
  }
  for (let k = 0; k < out.length - 1; k++) {
    const cur = out[k], nxt = out[k + 1], firstPh = nxt?.ph[0];
    if (cur && cur.gem && firstPh && !isVowelPh(firstPh)) cur.ph.push(firstPh);
  }
  return out;
}

// ---- Korean Hangul Jamo decomposition (U+AC00..U+D7A3)
const KO_CHO = [['G'], ['K'], ['N'], ['D'], ['T'], ['DX'], ['M'], ['B'], ['P'], ['S'], ['S'], [], ['JH'], ['CH'], ['CH'], ['K'], ['T'], ['P'], ['HH']];
const KO_JUNG = [
  ['AA'], ['EH'], ['Y', 'AA'], ['Y', 'EH'], ['AO'], ['E'], ['Y', 'AO'], ['Y', 'E'],
  ['O'], ['W', 'AA'], ['W', 'EH'], ['W', 'E'], ['Y', 'O'], ['UW'], ['W', 'AO'], ['W', 'E'],
  ['W', 'IY'], ['Y', 'UW'], ['AX'], ['AX', 'IY'], ['IY'],
];
const KO_JONG = [
  [], ['K'], ['K'], ['K'], ['N'], ['N'], ['N'], ['T'], ['L'], ['K'], ['M'], ['L'], ['L'], ['L'],
  ['P'], ['L'], ['M'], ['P'], ['P'], ['T'], ['T'], ['NG'], ['T'], ['T'], ['K'], ['T'], ['P'], ['T'],
];

/** @param {string | number} ch */
function decomposeHangul(ch) {
  const cp = typeof ch === 'number' ? ch : String(ch).codePointAt(0);
  if (cp === undefined || cp < 0xAC00 || cp > 0xD7A3) return null;
  const s = cp - 0xAC00;
  const cho = Math.floor(s / 588);
  const jung = Math.floor((s % 588) / 28);
  const jong = s % 28;
  return { cho, jung, jong, ph: (KO_CHO[cho] || []).concat(KO_JUNG[jung] || [], KO_JONG[jong] || []) };
}

/** @param {unknown} word @returns {{ ph: string[], syls?: string[], src: string }} */
function g2pKo(word) {
  /** @type {{ text: string, ph: string[] }[]} */
  const syls = [];
  const raw = String(word || '');
  let hasHangul = false;
  for (const ch of raw) {
    const d = decomposeHangul(ch);
    if (d) {
      hasHangul = true;
      const ph = d.ph.map(p => isVowelPh(p) && p !== 'AX' ? p + '1' : p);
      syls.push({ text: ch, ph });
    }
  }
  if (hasHangul) return { ph: syls.flatMap(x => x.ph), syls: syls.map(x => x.text), src: 'K' };
  // Simple romanized fallback
  return g2pSimpleRomance(raw, 'K');
}

// ---- Spanish
const ES_ACUTE = new Set(['á', 'é', 'í', 'ó', 'ú']);
/** @type {Record<string, string>} */
const ES_VOW = { a: 'AA', e: 'E', i: 'IY', y: 'IY', o: 'O', u: 'UW' };
/** @param {unknown} word */
function g2pEs(word) {
  const raw = String(word || '').toLowerCase();
  const base = stripAccents(raw);
  /** @type {string[]} */
  const ph = [];
  let explicitStress = -1;
  let sylCount = 0;
  /** @param {string} c */
  const isV = c => 'aeiouy'.includes(c);
  const chars = Array.from(raw);
  for (let i = 0; i < chars.length;) {
    const c = chars[i] || '';
    const b = stripAccents(c);
    const n = i + 1 < chars.length ? stripAccents(chars[i + 1]) : '';
    const n2 = i + 2 < chars.length ? stripAccents(chars[i + 2]) : '';
    const prev = i > 0 ? stripAccents(chars[i - 1]) : '';
    if (b === 'c' && n === 'h') { ph.push('CH'); i += 2; continue; }
    if (b === 'l' && n === 'l') { ph.push('Y'); i += 2; continue; }
    if (b === 'r' && n === 'r') { ph.push('RR'); i += 2; continue; }
    if (b === 'q' && n === 'u') { ph.push('K'); i += 2; continue; }
    if (b === 'g' && n === 'u' && (n2 === 'e' || n2 === 'i')) { ph.push('G'); i += 2; continue; }
    if (c === 'ñ') { ph.push('N', 'Y'); i++; continue; }
    if (c === 'ü') { ph.push('W'); i++; continue; }
    if (isV(b) && !(b === 'y' && (isV(n) || i === 0))) {
      if (ES_ACUTE.has(c)) explicitStress = sylCount;
      sylCount++;
      ph.push(ES_VOW[b] || 'AA');
      i++;
      continue;
    }
    if (b === 'h') { i++; continue; }
    if (b === 'c') ph.push(n === 'e' || n === 'i' ? 'S' : 'K');
    else if (b === 'g') ph.push(n === 'e' || n === 'i' ? 'HH' : 'G');
    else if (b === 'j') ph.push('HH');
    else if (b === 'z') ph.push('S');
    else if (b === 'v' || b === 'b') ph.push('B');
    else if (b === 'r') ph.push(i === 0 || prev === 'n' || prev === 'l' || prev === 's' ? 'RR' : 'DX');
    else if (b === 'x') ph.push('K', 'S');
    else if (b === 'y') ph.push('Y');
    else if ('dtpklfmnsw'.includes(b)) ph.push(b.toUpperCase());
    i++;
  }
  const endsVowelNS = /[aeiouns]$/.test(base);
  const pick = explicitStress >= 0 ? explicitStress : (sylCount >= 2 && endsVowelNS ? sylCount - 2 : Math.max(0, sylCount - 1));
  return { ph: addStress(ph, pick), src: 'E' };
}

// ---- French
/** @type {Record<string, string>} */
const FR_VOW = { a: 'AA', e: 'AX', i: 'IY', y: 'IY', o: 'O', u: 'UW' };
/** @param {unknown} word */
function g2pFr(word) {
  const raw = String(word || '').toLowerCase();
  const base = stripAccents(raw);
  /** @type {string[]} */
  const ph = [];
  /** @param {string} c */
  const isV = c => 'aeiouyœæ'.includes(stripAccents(c));
  const chars = Array.from(raw);
  for (let i = 0; i < chars.length;) {
    const c = chars[i] || '';
    const b = stripAccents(c);
    const n = i + 1 < chars.length ? stripAccents(chars[i + 1]) : '';
    const n2 = i + 2 < chars.length ? stripAccents(chars[i + 2]) : '';
    const prev = i > 0 ? stripAccents(chars[i - 1]) : '';
    const end = i + 1 >= chars.length;
    const end2 = i + 2 >= chars.length;
    if (b === 'e' && n === 'a' && n2 === 'u') { ph.push('O'); i += 3; continue; }
    if ((b === 'o' || c === 'œ') && n === 'e' && n2 === 'u') { ph.push('ER'); i += 3; continue; }
    if (b === 'c' && n === 'h') { ph.push('SH'); i += 2; continue; }
    if (b === 'p' && n === 'h') { ph.push('F'); i += 2; continue; }
    if (b === 'g' && n === 'n') { ph.push('N', 'Y'); i += 2; continue; }
    if (b === 'q' && n === 'u') { ph.push('K'); i += 2; continue; }
    if (b === 'o' && n === 'u') { ph.push('UW'); i += 2; continue; }
    if (b === 'o' && n === 'i') { ph.push('W', 'AA'); i += 2; continue; }
    if (b === 'a' && n === 'u') { ph.push('O'); i += 2; continue; }
    if ((b === 'a' || b === 'e') && n === 'i' && !isV(n2)) { ph.push('EH'); i += 2; continue; }
    if ((b === 'e' && n === 'u') || c === 'œ') { ph.push('ER'); i += c === 'œ' ? 1 : 2; continue; }
    if (b === 'i' && n === 'l' && n2 === 'l' && isV(prev)) { ph.push('Y'); i += 3; continue; }
    // Nasal vowels before consonant or end of word
    if ((n === 'n' || n === 'm') && (end2 || (!isV(n2) && n2 !== n))) {
      if (b === 'a' || b === 'e') { ph.push('AA', 'NG'); i += 2; continue; }
      if (b === 'o') { ph.push('AO', 'NG'); i += 2; continue; }
      if (b === 'i' || b === 'u') { ph.push('AE', 'NG'); i += 2; continue; }
    }
    if (c === 'é') { ph.push('E'); i++; continue; }
    if (c === 'è' || c === 'ê' || c === 'ë') { ph.push('EH'); i++; continue; }
    if (c === 'ç') { ph.push('S'); i++; continue; }
    if (b === 'e' && end && ph.some(isVowelPh)) { i++; continue; } // silent final e
    if (end && 'stdpxz'.includes(b) && base.length > 1) { i++; continue; } // silent final consonant
    if (b === 'h') { i++; continue; }
    if (isV(b)) { ph.push(FR_VOW[b] || 'AX'); }
    else if (b === 'c') ph.push(n === 'e' || n === 'i' || n === 'y' ? 'S' : 'K');
    else if (b === 'g') ph.push(n === 'e' || n === 'i' || n === 'y' ? 'ZH' : 'G');
    else if (b === 'j') ph.push('ZH');
    else if (b === 's') ph.push(isV(prev) && isV(n) ? 'Z' : 'S');
    else if (b === 'x') ph.push('K', 'S');
    else if (b === 'r') ph.push('R');
    else if ('bdtpklfmnvwz'.includes(b)) ph.push(b.toUpperCase());
    i++;
  }
  const syls = ph.filter(isVowelPh).length;
  return { ph: addStress(ph, Math.max(0, syls - 1)), src: 'F' };
}

// ---- German
/** @param {unknown} word */
function g2pDe(word) {
  const raw = String(word || '').toLowerCase().replace(/ß/g, 'ss');
  /** @type {string[]} */
  const ph = [];
  /** @param {string} c */
  const isV = c => 'aeiouäöüy'.includes(c);
  const chars = Array.from(raw);
  const startsUnstressed = /^(be|ge|er|ver|zer|ent|emp).{2,}/.test(raw);
  for (let i = 0; i < chars.length;) {
    const c = chars[i] || '';
    const n = i + 1 < chars.length ? (chars[i + 1] || '') : '';
    const n2 = i + 2 < chars.length ? (chars[i + 2] || '') : '';
    const prev = i > 0 ? (chars[i - 1] || '') : '';
    const end = i + 1 >= chars.length;
    if (c === 's' && n === 'c' && n2 === 'h') { ph.push('SH'); i += 3; continue; }
    if (c === 'c' && n === 'h') { ph.push(prev === 'a' || prev === 'o' || prev === 'u' ? 'HH' : 'SH'); i += 2; continue; }
    if (c === 'e' && n === 'i' || c === 'a' && n === 'i' || c === 'e' && n === 'y' || c === 'a' && n === 'y') { ph.push('AY'); i += 2; continue; }
    if ((c === 'e' || c === 'ä') && n === 'u') { ph.push('OY'); i += 2; continue; }
    if (c === 'i' && n === 'e') { ph.push('IY'); i += 2; continue; }
    if (c === 'a' && n === 'u') { ph.push('AW'); i += 2; continue; }
    if (c === 'n' && n === 'g') { ph.push('NG'); i += 2; continue; }
    if (c === 'n' && n === 'k') { ph.push('NG', 'K'); i += 2; continue; }
    if (c === 'q' && n === 'u') { ph.push('K', 'V'); i += 2; continue; }
    if (c === 'p' && n === 'h') { ph.push('F'); i += 2; continue; }
    if (c === 't' && n === 'z') { ph.push('T', 'S'); i += 2; continue; }
    if (c === 's' && (n === 'p' || n === 't') && i === 0) { ph.push('SH'); i++; continue; }
    if (c === 'h' && isV(prev)) { i++; continue; } // lengthening h
    if (c === 'ä') ph.push('EH');
    else if (c === 'ö') ph.push('ER');
    else if (c === 'ü') ph.push('IY');
    else if (c === 'a') ph.push('AA');
    else if (c === 'e') ph.push(end ? 'AX' : 'E');
    else if (c === 'i' || c === 'y') ph.push('IY');
    else if (c === 'o') ph.push('O');
    else if (c === 'u') ph.push('UW');
    else if (c === 'w') ph.push('V');
    else if (c === 'v') ph.push('F');
    else if (c === 'j') ph.push('Y');
    else if (c === 'z') ph.push('T', 'S');
    else if (c === 's') ph.push(isV(n) ? 'Z' : 'S');
    else if (c === 'c') ph.push(n === 'e' || n === 'i' ? 'T' : 'K');
    else if (c === 'b') ph.push(end ? 'P' : 'B');
    else if (c === 'd') ph.push(end ? 'T' : 'D');
    else if (c === 'g') ph.push(end ? 'K' : 'G');
    else if (c === 'x') ph.push('K', 'S');
    else if (c === 'h') ph.push('HH');
    else if (c === 'r') ph.push(end ? 'AX' : 'R');
    else if ('fklmnpt'.includes(c)) ph.push(c.toUpperCase());
    if (n === c && !isV(c) && c !== 's') i++;
    i++;
  }
  const syls = ph.filter(isVowelPh).length;
  return { ph: addStress(ph, startsUnstressed && syls >= 2 ? 1 : 0), src: 'G' };
}

// ---- Italian
/** @type {Record<string, string>} */
const IT_VOW = { a: 'AA', e: 'E', i: 'IY', o: 'O', u: 'UW' };
/** @param {unknown} word */
function g2pIt(word) {
  const raw = String(word || '').toLowerCase();
  /** @type {string[]} */
  const ph = [];
  /** @param {string} c */
  const isV = c => 'aeiou'.includes(stripAccents(c));
  /** @param {string} c */
  const soft = c => 'ei'.includes(stripAccents(c));
  let explicitStress = -1;
  let sylCount = 0;
  const chars = Array.from(raw);
  for (let i = 0; i < chars.length;) {
    const c = chars[i] || '';
    const b = stripAccents(c);
    const n = i + 1 < chars.length ? stripAccents(chars[i + 1]) : '';
    const n2 = i + 2 < chars.length ? stripAccents(chars[i + 2]) : '';
    if (b === 'g' && n === 'l' && n2 === 'i') { ph.push('L', 'Y'); i += 3; continue; }
    if (b === 'g' && n === 'n') { ph.push('N', 'Y'); i += 2; continue; }
    if (b === 's' && n === 'c' && n2 === 'h') { ph.push('S', 'K'); i += 3; continue; }
    if (b === 's' && n === 'c' && soft(n2)) { ph.push('SH'); i += 2; continue; }
    if (b === 'c' && n === 'h') { ph.push('K'); i += 2; continue; }
    if (b === 'g' && n === 'h') { ph.push('G'); i += 2; continue; }
    if (b === 'q' && n === 'u') { ph.push('K', 'W'); i += 2; continue; }
    if (b === 'c' && n === 'i' && 'aou'.includes(n2)) { ph.push('CH'); i += 2; continue; }
    if (b === 'g' && n === 'i' && 'aou'.includes(n2)) { ph.push('JH'); i += 2; continue; }
    if (b === 'r' && n === 'r') { ph.push('RR'); i += 2; continue; }
    if (b === 'h') { i++; continue; }
    if (isV(b)) {
      if ('àèéìòóù'.includes(c)) explicitStress = sylCount;
      sylCount++;
      ph.push(c === 'è' ? 'EH' : c === 'ò' ? 'AO' : (IT_VOW[b] || 'AA'));
    } else if (b === 'c') ph.push(soft(n) ? 'CH' : 'K');
    else if (b === 'g') ph.push(soft(n) ? 'JH' : 'G');
    else if (b === 'z') ph.push('T', 'S');
    else if (b === 'r') ph.push('DX');
    else if ('bdfklmnpstvw'.includes(b)) ph.push(b.toUpperCase());
    if (n === b && !isV(b) && b !== 'r') i++;
    i++;
  }
  const pick = explicitStress >= 0 ? explicitStress : Math.max(0, sylCount - 2);
  return { ph: addStress(ph, pick), src: 'I' };
}

// ---- Portuguese
/** @param {unknown} word */
function g2pPt(word) {
  const raw = String(word || '').toLowerCase();
  const base = stripAccents(raw);
  /** @type {string[]} */
  const ph = [];
  /** @param {string} c */
  const isV = c => 'aeiou'.includes(stripAccents(c));
  let explicitStress = -1;
  let sylCount = 0;
  const chars = Array.from(raw);
  for (let i = 0; i < chars.length;) {
    const c = chars[i] || '';
    const b = stripAccents(c);
    const n = i + 1 < chars.length ? stripAccents(chars[i + 1]) : '';
    const n2 = i + 2 < chars.length ? stripAccents(chars[i + 2]) : '';
    const prev = i > 0 ? stripAccents(chars[i - 1]) : '';
    const end = i + 1 >= chars.length;
    const end2 = i + 2 >= chars.length;
    if (c === 'ã' && b === 'a' && n === 'o') { explicitStress = sylCount; sylCount++; ph.push('AW', 'NG'); i += 2; continue; }
    if (c === 'õ' && n === 'e') { explicitStress = sylCount; sylCount++; ph.push('OY', 'NG'); i += 2; continue; }
    if (c === 'ã' && n === 'e') { explicitStress = sylCount; sylCount++; ph.push('AY', 'NG'); i += 2; continue; }
    if (b === 'n' && n === 'h') { ph.push('N', 'Y'); i += 2; continue; }
    if (b === 'l' && n === 'h') { ph.push('L', 'Y'); i += 2; continue; }
    if (b === 'c' && n === 'h') { ph.push('SH'); i += 2; continue; }
    if (b === 'q' && n === 'u' && (n2 === 'e' || n2 === 'i')) { ph.push('K'); i += 2; continue; }
    if (b === 'g' && n === 'u' && (n2 === 'e' || n2 === 'i')) { ph.push('G'); i += 2; continue; }
    if (b === 'r' && n === 'r') { ph.push('HH'); i += 2; continue; }
    if (c === 'ã') { explicitStress = sylCount; sylCount++; ph.push('AA', 'NG'); i++; continue; }
    if (c === 'õ') { explicitStress = sylCount; sylCount++; ph.push('O', 'NG'); i++; continue; }
    if (c === 'ç') { ph.push('S'); i++; continue; }
    if (b === 'h') { i++; continue; }
    if (isV(b) && (n === 'm' || n === 'n') && (end2 || !isV(n2))) {
      if ('áâéêíóôú'.includes(c)) explicitStress = sylCount;
      sylCount++;
      ph.push(IT_VOW[b] || 'AA', 'NG');
      i += 2;
      continue;
    }
    if (isV(b)) {
      if ('áâàéêíóôú'.includes(c)) explicitStress = sylCount;
      sylCount++;
      if (end && !'áâéêíóôú'.includes(c) && sylCount > 1 && b === 'e') ph.push('IY');
      else if (end && !'áâéêíóôú'.includes(c) && sylCount > 1 && b === 'o') ph.push('UW');
      else ph.push(c === 'é' ? 'EH' : c === 'ó' ? 'AO' : (IT_VOW[b] || 'AA'));
    } else if (b === 'c') ph.push(n === 'e' || n === 'i' ? 'S' : 'K');
    else if (b === 'g') ph.push(n === 'e' || n === 'i' ? 'ZH' : 'G');
    else if (b === 'j') ph.push('ZH');
    else if (b === 'x') ph.push('SH');
    else if (b === 's') ph.push(isV(prev) && isV(n) ? 'Z' : 'S');
    else if (b === 'r') ph.push(i === 0 ? 'HH' : 'DX');
    else if (b === 'l') ph.push(!n || !isV(n) ? 'W' : 'L');
    else if ('bdfkmnpqtvwz'.includes(b)) ph.push(b.toUpperCase());
    i++;
  }
  const penult = /(a|e|o|as|es|os|em|ens)$/.test(base);
  const pick = explicitStress >= 0 ? explicitStress : (sylCount >= 2 && penult ? sylCount - 2 : Math.max(0, sylCount - 1));
  return { ph: addStress(ph, pick), src: 'P' };
}

/** @param {string} word @param {string} src */
function g2pSimpleRomance(word, src) {
  const r = g2pEs(word);
  return { ph: r.ph, src };
}

// ---- Raw IPA parser -> Stellate phoneme inventory
/** @type {[string, string][]} */
const IPA_TWO = [
  ['tʃ', 'CH'], ['dʒ', 'JH'], ['aɪ', 'AY'], ['aʊ', 'AW'], ['ɔɪ', 'OY'], ['eɪ', 'EY'], ['oʊ', 'OW'],
];
/** @type {Record<string, string>} */
const IPA_ONE = {
  i: 'IY', ɪ: 'IH', y: 'IY', e: 'E', ɛ: 'EH', æ: 'AE', a: 'AA', ɑ: 'AA', ɒ: 'AO', ɐ: 'AH',
  ʌ: 'AH', ɔ: 'AO', o: 'O', ʊ: 'UH', u: 'UW', ə: 'AX', ɜ: 'ER', ɝ: 'ER', ɚ: 'ER', ø: 'ER', œ: 'ER',
  p: 'P', b: 'B', t: 'T', d: 'D', k: 'K', g: 'G', ɡ: 'G', ʔ: 'Q', f: 'F', v: 'V', θ: 'TH', ð: 'DH',
  s: 'S', z: 'Z', ʃ: 'SH', ʒ: 'ZH', h: 'HH', x: 'HH', ç: 'HH', χ: 'HH', ħ: 'HH', m: 'M', n: 'N',
  ŋ: 'NG', ɲ: 'N Y', l: 'L', ɫ: 'L', ʎ: 'L Y', ɹ: 'R', r: 'R', ʁ: 'R', ɾ: 'DX', j: 'Y', w: 'W',
};

/** @param {unknown} input @returns {string[]} */
function parseIpa(input) {
  const s = String(input || '').replace(/^[\s/\[]+|[\s/\]]+$/g, '').replace(/\u0361|\u035c|\./g, '');
  /** @type {string[]} */
  const ph = [];
  let nextStress = 0;
  let stressIdx = -1;
  const chars = Array.from(s);
  for (let i = 0; i < chars.length;) {
    const ch = chars[i] || '';
    if (ch === 'ˈ') { nextStress = 1; i++; continue; }
    if (ch === 'ˌ') { nextStress = 2; i++; continue; }
    if (ch === 'ː' || ch === ':' || /\s/.test(ch)) { i++; continue; }
    const two = i + 1 < chars.length ? ch + (chars[i + 1] || '') : '';
    const m2 = IPA_TWO.find(([k]) => k === two);
    if (m2) {
      const p = m2[1];
      if (isVowelPh(p) && nextStress === 1 && stressIdx < 0) stressIdx = ph.filter(isVowelPh).length;
      ph.push(isVowelPh(p) ? p + (nextStress || 0) : p);
      if (isVowelPh(p)) nextStress = 0;
      i += 2;
      continue;
    }
    const m1 = IPA_ONE[ch];
    if (m1) {
      for (const p of m1.split(' ')) {
        if (isVowelPh(p) && nextStress === 1 && stressIdx < 0) stressIdx = ph.filter(isVowelPh).length;
        ph.push(isVowelPh(p) ? p + (nextStress || 0) : p);
        if (isVowelPh(p)) nextStress = 0;
      }
    }
    i++;
  }
  // If no explicit primary stress was marked, promote the sole/first vowel to primary stress
  if (stressIdx < 0) {
    for (let i = 0; i < ph.length; i++) {
      const p = ph[i];
      if (p && isVowelPh(p)) { ph[i] = p.replace(/[012]$/, '') + '1'; break; }
    }
  }
  return ph;
}

// ---- Latin (matches Words.cpp church Latin behavior)
/** @param {unknown} word */
function g2pLa(word) {
  const w = stripAccents(String(word || '').toLowerCase());
  /** @type {string[]} */
  const ph = [];
  /** @param {string} c */
  const isV = c => 'aeiouy'.includes(c);
  /** @param {number} i */
  const soft = i => {
    const c = w[i];
    return c === 'e' || c === 'i' || c === 'y' || (c === 'a' && w[i + 1] === 'e') || (c === 'o' && w[i + 1] === 'e');
  };
  for (let i = 0; i < w.length;) {
    const c = w[i] || '', n = w[i + 1] || '', n2 = w[i + 2] || '', prev = w[i - 1] || '';
    if ((c === 'a' || c === 'o') && n === 'e') { ph.push('E'); i += 2; continue; }
    if (c === 'a' && n === 'u') { ph.push('AW'); i += 2; continue; }
    if (c === 'i' && isV(n) && (i === 0 || isV(prev))) { ph.push('Y'); i++; continue; }
    if (c === 'u' && isV(n) && (prev === 'q' || (prev === 'g' && w[i - 2] === 'n'))) { ph.push('W'); i++; continue; }
    if (c === 'a') ph.push('AA');
    else if (c === 'e') ph.push('E');
    else if (c === 'i' || c === 'y') ph.push('IY');
    else if (c === 'o') ph.push('O');
    else if (c === 'u') ph.push('UW');
    else if (c === 'c') {
      if (n === 'c' && soft(i + 2)) { ph.push('T', 'CH'); i += 2; continue; }
      if (n === 'h') { ph.push('K'); i += 2; continue; }
      ph.push(soft(i + 1) ? 'CH' : 'K');
    } else if (c === 's') {
      if (n === 'c' && soft(i + 2)) { ph.push('SH'); i += 2; continue; }
      if (n === 's') { ph.push('S'); i += 2; continue; }
      ph.push(isV(prev) && isV(n) ? 'Z' : 'S');
    } else if (c === 'g') {
      if (n === 'n') { ph.push('N', 'Y'); i += 2; continue; }
      ph.push(soft(i + 1) ? 'JH' : 'G');
    } else if (c === 'h') { /* silent */ }
    else if (c === 'p' && n === 'h') { ph.push('F'); i += 2; continue; }
    else if (c === 't' && n === 'h') { ph.push('T'); i += 2; continue; }
    else if (c === 't' && n === 'i' && isV(n2) && !'stx'.includes(prev) && i > 0) ph.push('T', 'S');
    else if (c === 'q') { ph.push('K'); if (n === 'u') { ph.push('W'); i += 2; continue; } }
    else if (c === 'r') { ph.push('DX'); if (n === 'r') { i += 2; continue; } }
    else if (c === 'n') ph.push((n === 'c' || n === 'g' || n === 'q' || n === 'k') && !soft(i + 2) ? 'NG' : 'N');
    else if (c === 'x') ph.push(prev === 'e' && i === 1 && isV(n) ? 'G' : 'K', prev === 'e' && i === 1 && isV(n) ? 'Z' : 'S');
    else if (c === 'z') ph.push('D', 'Z');
    else if (c === 'j') ph.push('Y');
    else if ('bdfklmpvwt'.includes(c)) ph.push(c.toUpperCase());
    if (!isV(c) && n === c && c !== 'c' && c !== 's') i++;
    i++;
  }
  const syls = ph.filter(isVowelPh).length;
  return { ph: addStress(ph, Math.max(0, syls - 2)), src: 'L' };
}

/** @param {unknown} text */
function detectLang(text) {
  const s = String(text || '');
  if (/[\uac00-\ud7af\u1100-\u11ff]/.test(s)) return 'KO';
  if (/[\u3040-\u30ff]/.test(s)) return 'JA';
  if (/[ˈˌʃʒθðŋɾəɛɔɪʊæɑɐ]/.test(s)) return 'IPA';
  if (/[ñ¿¡]/.test(s)) return 'ES';
  if (/[ßäöü]/.test(s)) return 'DE';
  if (/[ãõ]/.test(s)) return 'PT';
  if (/[œêëèéçàâîïôùû]/.test(s)) return 'FR';
  return 'EN';
}

/** @param {unknown} word @param {unknown} [lang] */
function g2p(word, lang) {
  const code = LANGS.includes(String(lang || '').toUpperCase()) ? String(lang).toUpperCase() : 'EN';
  if (code === 'JA') {
    const ms = jaMoras(word);
    return { ph: ms.flatMap(m => m.ph), src: 'J', moras: ms };
  }
  if (code === 'KO') return g2pKo(word);
  if (code === 'ES') return g2pEs(word);
  if (code === 'FR') return g2pFr(word);
  if (code === 'DE') return g2pDe(word);
  if (code === 'IT') return g2pIt(word);
  if (code === 'PT') return g2pPt(word);
  if (code === 'LA') return g2pLa(word);
  if (code === 'IPA') return { ph: parseIpa(word), src: 'A' };
  // Minimal deterministic English fallback when engine WASM isn't available
  return { ph: g2pLa(word).ph, src: 'R' };
}

/**
 * Splits typed lyrics into note syllables ({ w, ph, src, word }).
 * Handles /ARPAbet/, IPA, Japanese moras, Korean Hangul syllables, and hyphenated Latin/Romance/Germanic text.
 * @param {unknown} text @param {unknown} [lang]
 */
function splitLyric(text, lang) {
  const code = LANGS.includes(String(lang || '').toUpperCase()) ? String(lang).toUpperCase() : 'EN';
  /** @type {{ w: string, ph: string, src: string, word: string }[]} */
  const out = [];
  const rawTokens = String(text || '').match(/\/[^/]*\/?|[^\s/]+/g) || [];
  for (const m of rawTokens) {
    if (m[0] === '/') {
      const inner = m.replace(/\//g, '').trim();
      if (!inner) continue;
      const ph = code === 'IPA' ? parseIpa(inner).join(' ') : inner.toUpperCase();
      if (ph) out.push({ w: '/' + ph + '/', ph, src: 'N', word: '' });
      continue;
    }
    const clean = m.replace(/^[,.;:!?"()]+|[,.;:!?"()]+$/g, '');
    if (!clean) continue;
    if (clean === '-' || clean === '_') { out.push({ w: clean, ph: '', src: clean, word: '' }); continue; }
    if (code === 'IPA') {
      const ph = parseIpa(clean).join(' ');
      out.push({ w: clean, ph, src: 'A', word: clean });
      continue;
    }
    const parts = clean.split('-').filter(Boolean);
    const cont = clean.endsWith('-');
    const whole = parts.join('');
    if (code === 'JA' && parts.length === 1) {
      const ms = jaMoras(whole);
      ms.forEach((x, i) => {
        const last = i + 1 === ms.length;
        out.push({ w: x.text === '-' ? '-' : x.text + (last && !cont ? '' : '-'), ph: x.ph.join(' '), src: 'J', word: whole });
      });
      continue;
    }
    if (code === 'KO' && parts.length === 1 && /[\uac00-\ud7af]/.test(whole)) {
      const chars = Array.from(whole);
      chars.forEach((ch, i) => {
        const last = i + 1 === chars.length;
        const d = decomposeHangul(ch);
        if (d) out.push({ w: ch + (last && !cont ? '' : '-'), ph: d.ph.map(p => isVowelPh(p) && p !== 'AX' ? p + '1' : p).join(' '), src: 'K', word: whole });
      });
      continue;
    }
    const res = g2p(whole, code);
    if (parts.length > 1) {
      parts.forEach((p, k) => {
        const pr = g2p(p, code);
        out.push({ w: p.toLowerCase() + (k < parts.length - 1 || cont ? '-' : ''), ph: pr.ph.join(' '), src: pr.src, word: whole.toLowerCase() });
      });
    } else {
      out.push({ w: whole.toLowerCase() + (cont ? '-' : ''), ph: res.ph.join(' '), src: res.src, word: whole.toLowerCase() });
    }
  }
  return out;
}

const api = {
  LANGS,
  LANG_NAMES,
  detectLang,
  g2p,
  splitLyric,
  decomposeHangul,
  kanaToRomaji,
  parseIpa,
  stripAccents,
};

/** @type {typeof globalThis & { S88PhonemesI18n?: typeof api }} */
const g = root;
g.S88PhonemesI18n = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
