// Reads vCard (.vcf / .vcard) contact files: one contact's details or an address book table. MIT
import { before, clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Unfold vCard continuation lines.
 * @param {string} text
 * @returns {string[]} */
function unfoldLines(text) {
  const raw = text.split(/\r?\n/);
  /** @type {string[]} */
  const out = [];
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length) {
      out[out.length - 1] += line.slice(1);
    } else {
      out.push(line);
    }
  }
  return out;
}

/** Extract a human type label (Work, Home, Cell) from vCard property parameters.
 * @param {string} params
 * @param {string} fallback
 * @returns {string} */
function paramLabel(params, fallback) {
  const m = /** @type {Match<1> | null} */ (/TYPE=([^;:]+)/i.exec(params));
  const raw = m ? before(m[1], ',').trim().toLowerCase() : '';
  if (!raw || raw === 'voice' || raw === 'internet' || raw === 'pref') return fallback;
  const word = raw === 'cell' ? 'Mobile' : raw.charAt(0).toUpperCase() + raw.slice(1);
  return `${word} ${fallback.toLowerCase()}`;
}

/** Unescape vCard text values.
 * @param {string} s
 * @returns {string} */
function unescapeVcard(s) {
  return clean(s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1'));
}

/** @type {Read} */
export function read({ text, name }) {
  if (!/BEGIN:VCARD/i.test(text)) return null;
  const lines = unfoldLines(text);

  /** @typedef {{
   *   fn: string, org: string, title: string, version: string, bday: string, url: string, note: string,
   *   emails: Array<[string, string]>, phones: Array<[string, string]>, addrs: Array<[string, string]>
   * }} Card */
  /** @type {Card[]} */
  const cards = [];
  /** @type {Card | null} */
  let cur = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const left = trimmed.slice(0, colon);
    const val = trimmed.slice(colon + 1);
    const semi = left.indexOf(';');
    const rawKey = (semi >= 0 ? left.slice(0, semi) : left).toUpperCase();
    const key = rawKey.includes('.') ? rawKey.slice(rawKey.lastIndexOf('.') + 1) : rawKey;
    const params = semi >= 0 ? left.slice(semi + 1) : '';

    if (key === 'BEGIN' && val.trim().toUpperCase() === 'VCARD') {
      cur = {
        fn: '', org: '', title: '', version: '', bday: '', url: '', note: '',
        emails: [], phones: [], addrs: []
      };
      continue;
    }
    if (key === 'END' && val.trim().toUpperCase() === 'VCARD') {
      if (cur && (cur.fn || cur.emails.length || cur.phones.length || cur.org)) {
        cards.push(cur);
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    if (key === 'FN') cur.fn = unescapeVcard(val);
    else if (key === 'N' && !cur.fn) {
      const parts = val.split(';').map(unescapeVcard).filter(Boolean);
      if (parts.length >= 2) cur.fn = `${parts[1]} ${parts[0]}`;
      else if (parts[0]) cur.fn = parts[0];
    } else if (key === 'ORG') {
      cur.org = val.split(';').map(unescapeVcard).filter(Boolean).join(', ');
    } else if (key === 'TITLE') cur.title = unescapeVcard(val);
    else if (key === 'VERSION') cur.version = clean(val);
    else if (key === 'BDAY') cur.bday = clean(val);
    else if (key === 'URL') cur.url = clean(val);
    else if (key === 'NOTE') cur.note = unescapeVcard(val);
    else if (key === 'EMAIL' && clean(val)) {
      cur.emails.push([paramLabel(params, 'Email'), clean(val)]);
    } else if (key === 'TEL' && clean(val)) {
      cur.phones.push([paramLabel(params, 'Phone'), clean(val)]);
    } else if (key === 'ADR') {
      const addr = val.split(';').map(unescapeVcard).filter(Boolean).join(', ');
      if (addr) cur.addrs.push([paramLabel(params, 'Address'), clip(addr, 72)]);
    }
  }

  if (!cards.length) return null;

  const [c, another] = cards;
  if (c && !another) {
    /** @type {Fact[]} */
    const facts = [];
    if (c.title) facts.push(['Role', c.title]);
    if (c.org) facts.push(['Organization', c.org]);
    if (c.bday) facts.push(['Birthday', c.bday]);
    if (c.url) facts.push(['Website', clip(c.url, 56)]);
    if (c.version) facts.push(['vCard', c.version]);

    /** @type {Array<[string, string]>} */
    const details = [...c.emails, ...c.phones, ...c.addrs];
    /** @type {Part[]} */
    const parts = [];
    if (details.length) parts.push({ name: 'Details', facts: details });
    if (c.note) parts.push({ name: 'Note', text: clip(c.note, 260) });
    return { name: c.fn || name, facts, parts };
  }

  const orgs = new Set(cards.map(c => c.org).filter(Boolean));
  const withEmail = cards.filter(c => c.emails.length > 0).length;
  const withPhone = cards.filter(c => c.phones.length > 0).length;

  /** @type {Fact[]} */
  const facts = [['Contacts', count(cards.length, 'contact')]];
  if (orgs.size) facts.push(['Organizations', count(orgs.size, 'organization')]);
  if (withEmail) facts.push(['With email', count(withEmail, 'contact')]);
  if (withPhone) facts.push(['With phone', count(withPhone, 'contact')]);

  const rows = cards.map(c => [
    clip(c.fn || '(unnamed)', 36),
    clip(c.org, 32),
    c.emails[0] ? c.emails[0][1] : '',
    c.phones[0] ? c.phones[0][1] : ''
  ]);
  const tbl = compactTable(['Name', 'Organization', 'Email', 'Phone'], rows);
  return { name, facts, parts: tbl ? [{ name: 'Contacts', table: tbl }] : [] };
}
