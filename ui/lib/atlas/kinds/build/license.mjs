// Reads LICENSE and COPYING files: identifies standard license, copyright holder, and year. MIT
import { clean, clip, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** @typedef {{ id: string, title: string, allows: string, requires: string }} LicenseInfo */

/** Match canonical phrases of well-known open-source licenses; returns null if unsure.
 * @param {string} norm
 * @returns {LicenseInfo | null} */
function detectLicense(norm) {
  if (norm.includes('permission is hereby granted, free of charge')
    && norm.includes('in the software without restriction')) {
    return {
      id: 'MIT',
      title: 'MIT License',
      allows: 'Commercial use, modify, distribute, private use',
      requires: 'Keep license and copyright notice'
    };
  }
  if (norm.includes('apache license') && norm.includes('version 2.0')) {
    return {
      id: 'Apache-2.0',
      title: 'Apache License 2.0',
      allows: 'Commercial use, modify, distribute, patent use',
      requires: 'Keep notice, state changes'
    };
  }
  if (norm.includes('redistribution and use in source and binary forms')) {
    if (norm.includes('neither the name of') || norm.includes('nor the names of its contributors')) {
      return {
        id: 'BSD-3-Clause',
        title: 'BSD 3-Clause License',
        allows: 'Commercial use, modify, distribute, private use',
        requires: 'Keep notice, no endorsement using holder name'
      };
    }
    return {
      id: 'BSD-2-Clause',
      title: 'BSD 2-Clause License',
      allows: 'Commercial use, modify, distribute, private use',
      requires: 'Keep license and copyright notice'
    };
  }
  if (norm.includes('permission to use, copy, modify, and/or distribute this software for any purpose')) {
    return {
      id: 'ISC',
      title: 'ISC License',
      allows: 'Commercial use, modify, distribute, private use',
      requires: 'Keep license and copyright notice'
    };
  }
  if (norm.includes('gnu affero general public license') && norm.includes('version 3')) {
    return {
      id: 'AGPL-3.0',
      title: 'GNU AGPL v3.0',
      allows: 'Commercial use, modify, distribute',
      requires: 'Share source including network use, same license'
    };
  }
  if (norm.includes('gnu lesser general public license')) {
    const v = norm.includes('version 3') ? '3.0' : norm.includes('version 2.1') ? '2.1' : '';
    return {
      id: v ? `LGPL-${v}` : 'LGPL',
      title: v ? `GNU LGPL v${v}` : 'GNU LGPL',
      allows: 'Commercial use, modify, distribute',
      requires: 'Share library changes under same license'
    };
  }
  if (norm.includes('gnu general public license')) {
    const v = norm.includes('version 3') ? '3.0' : norm.includes('version 2') ? '2.0' : '';
    return {
      id: v ? `GPL-${v}` : 'GPL',
      title: v ? `GNU GPL v${v}` : 'GNU GPL',
      allows: 'Commercial use, modify, distribute',
      requires: 'Share source under same license'
    };
  }
  if (norm.includes('mozilla public license') && norm.includes('version 2.0')) {
    return {
      id: 'MPL-2.0',
      title: 'Mozilla Public License 2.0',
      allows: 'Commercial use, modify, distribute, patent use',
      requires: 'Share modified files under MPL 2.0'
    };
  }
  if (norm.includes('this is free and unencumbered software released into the public domain')) {
    return {
      id: 'Unlicense',
      title: 'The Unlicense',
      allows: 'Public domain dedication, no restrictions',
      requires: 'No conditions'
    };
  }
  if (norm.includes('creative commons') && norm.includes('cc0 1.0')) {
    return {
      id: 'CC0-1.0',
      title: 'Creative Commons Zero 1.0',
      allows: 'Public domain dedication, no restrictions',
      requires: 'No conditions'
    };
  }
  if (norm.includes('boost software license') && norm.includes('version 1.0')) {
    return {
      id: 'BSL-1.0',
      title: 'Boost Software License 1.0',
      allows: 'Commercial use, modify, distribute',
      requires: 'Keep notice in source copies'
    };
  }
  if (norm.includes('this software is provided \'as-is\', without any express or implied warranty')
    && norm.includes('altered source versions must be plainly marked')) {
    return {
      id: 'Zlib',
      title: 'zlib License',
      allows: 'Commercial use, modify, distribute',
      requires: 'Do not misrepresent origin, mark altered source'
    };
  }
  return null;
}

/** Extract copyright year(s) and holder(s) from license text.
 * @param {string} text
 * @returns {Array<{ year: string, holder: string }>} */
function extractCopyrights(text) {
  /** @type {Array<{ year: string, holder: string }>} */
  const out = [];
  /** @type {Set<string>} */
  const seen = new Set();
  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = clean(raw.replace(/^[*#>\s]+/, ''));
    if (!/copyright/i.test(line)) continue;
    const cpPat = 'copyright(?:\\s+(?:\\(c\\)|\\u00a9))?\\s*,?\\s*'
      + '((?:19|20)\\d{2}(?:\\s*[-,]\\s*(?:(?:19|20)\\d{2}|present))*)[\\s,]*(.+)?';
    const m = /** @type {Match<1> | null} */ (new RegExp(cpPat, 'i').exec(line));
    if (!m) continue;
    const year = clean(m[1]).replace(/\s*-\s*/g, ' to ');
    const holder = clean((m[2] || '')
      .replace(/\.\s*all rights reserved\.?$/i, '')
      .replace(/all rights reserved\.?$/i, '')
      .replace(/<[^>]+>/g, '')
      .replace(/[.,;]+$/, ''));
    if (!holder || /^\[?yyyy\]?/i.test(holder) || /^\[?name of copyright/i.test(holder)) continue;
    const key = year + '|' + holder.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ year, holder: clip(holder, 64) });
    }
  }
  return out;
}

/** @type {Read} */
export function read({ text, name }) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 5) return null;

  const norm = clean(text).toLowerCase();
  const detected = detectLicense(norm);
  const holders = extractCopyrights(text);

  /** @type {Fact[]} */
  const facts = [];
  if (detected) facts.push(['SPDX', detected.id]);
  const [first] = holders;
  if (first && holders.length === 1) {
    facts.push(['Holder', first.holder]);
    facts.push(['Year', first.year]);
  } else if (first) {
    facts.push(['Holders', count(holders.length, 'holder')]);
    facts.push(['Years', first.year]);
  }
  facts.push(['Length', count(words.length, 'word')]);

  /** @type {Part[]} */
  const parts = [];
  if (detected) {
    parts.push({
      name: 'Summary',
      facts: [
        ['Allows', detected.allows],
        ['Requires', detected.requires]
      ]
    });
  }
  if (holders.length > 1) {
    const rows = holders.map(h => [h.year, h.holder]);
    parts.push({ name: 'Copyright holders', table: { names: ['Year', 'Holder'], rows } });
  }
  if (!detected) {
    const opening = text
      .split(/\r?\n\s*\r?\n/)
      .map(p => clean(p))
      .find(p => p.length > 20);
    if (opening) parts.push({ name: 'Opening', text: clip(opening, 260) });
  }

  return { name: detected ? detected.title : name, facts, parts };
}
