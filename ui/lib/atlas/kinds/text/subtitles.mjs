// Reads SubRip (.srt) and WebVTT (.vtt) subtitle files: duration, speakers, and timed cues. MIT
import { clean, clip, compactTable, count, formatDuration } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Parse a subtitle timestamp (HH:MM:SS.mmm or MM:SS.mmm) into seconds.
 * @param {string} ts
 * @returns {number | null} */
function parseTimestamp(ts) {
  const m = /** @type {Match<2 | 3> | null} */ (/^(?:(\d+):)?(\d{2}):(\d{2})(?:[.,](\d{1,3}))?$/.exec(ts.trim()));
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = m[4] ? Number(m[4].padEnd(3, '0')) : 0;
  return h * 3600 + min * 60 + sec + ms / 1000;
}

/** Trim millisecond decimals for clean table display (00:01:23).
 * @param {string} ts
 * @returns {string} */
function shortTs(ts) {
  return ts.trim().replace(/[.,]\d+$/, '').replace(/^00:(\d{2}:\d{2})$/, '$1');
}

/** Strip VTT/HTML formatting tags and extract an optional <v Speaker> name.
 * @param {string} raw
 * @returns {{ speaker: string, text: string }} */
function cleanCueText(raw) {
  let speaker = '';
  const v = /** @type {Match<1> | null} */ (/<v(?:\.[^>\s]+)?\s+([^>]+)>/i.exec(raw));
  if (v) speaker = clean(v[1]);
  const text = clean(raw.replace(/<[^>]*>/g, ' '));
  return { speaker, text };
}

/** @type {Read} */
export function read({ text, name }) {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const lines = src.split(/\r?\n/);
  const firstLine = (lines[0] || '').trim();
  const isVtt = firstLine.startsWith('WEBVTT') || name.toLowerCase().endsWith('.vtt');
  const vttTitle = firstLine.startsWith('WEBVTT')
    ? clean(firstLine.slice(6).replace(/^\s*[-:]\s*/, '')) : '';

  /** @type {string[][]} */
  const cues = [];
  /** @type {Set<string>} */
  const speakers = new Set();
  let maxSec = 0;
  let words = 0;

  let i = 0;
  for (let raw = lines[i]; raw !== undefined; raw = lines[i]) {
    const line = raw.trim();
    if (isVtt && /^(?:NOTE|STYLE|REGION)\b/.test(line)) {
      while (lines[i]?.trim()) i += 1;
      i += 1;
      continue;
    }
    const tsPat = '((?:\\d+:)?\\d{2}:\\d{2}[.,]\\d{1,3})';
    const timeMatch = /** @type {Match<1 | 2> | null} */ (new RegExp(`^${tsPat}\\s*-->\\s*${tsPat}`).exec(line));
    if (!timeMatch) {
      i += 1;
      continue;
    }
    const startSec = parseTimestamp(timeMatch[1]);
    const endSec = parseTimestamp(timeMatch[2]);
    if (startSec === null || endSec === null) {
      i += 1;
      continue;
    }
    if (endSec > maxSec) maxSec = endSec;
    i += 1;
    /** @type {string[]} */
    const bodyLines = [];
    for (let said = lines[i]?.trim(); said; said = lines[i]?.trim()) {
      bodyLines.push(said);
      i += 1;
    }
    const cleaned = cleanCueText(bodyLines.join(' '));
    if (cleaned.speaker) speakers.add(cleaned.speaker);
    if (cleaned.text) words += cleaned.text.split(/\s+/).length;
    cues.push([shortTs(timeMatch[1]), shortTs(timeMatch[2]), cleaned.speaker, clip(cleaned.text, 80)]);
  }

  if (!cues.length) return null;

  /** @type {Fact[]} */
  const facts = [
    ['Format', isVtt ? 'WebVTT' : 'SubRip'],
    ['Cues', count(cues.length, 'cue')]
  ];
  if (maxSec > 0) facts.push(['Duration', formatDuration(maxSec)]);
  if (speakers.size) facts.push(['Speakers', count(speakers.size, 'speaker')]);
  if (words > 0) facts.push(['Words', count(words, 'word')]);

  const tbl = compactTable(['Start', 'End', 'Speaker', 'Text'], cues);
  /** @type {Part[]} */
  const parts = tbl ? [{ name: 'Cues', table: tbl }] : [];

  return { name: vttTitle || name, facts, parts };
}
