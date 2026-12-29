// Reads iCalendar (.ics / .ical) files: calendar name, events sorted by date, and tasks. MIT
import { before, clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read, Words } from '../shared/util.mjs' */

/** Unfold RFC 5545 folded lines (CRLF or LF followed by space or tab).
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

/** Unescape iCalendar text values.
 * @param {string} s
 * @returns {string} */
function unescapeIcal(s) {
  return clean(s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1'));
}

/** Format an iCalendar DTSTART/DUE value into date, time, and sort key.
 * @param {string} raw
 * @returns {{ date: string, time: string, sort: string }} */
function parseIcalDate(raw) {
  const m = /** @type {Match<1 | 2 | 3> | null} */ (/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?/.exec(raw.trim()));
  if (!m) return { date: clean(raw), time: '', sort: raw };
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const time = m[4] ? `${m[4]}:${m[5]}${m[6] ? ' UTC' : ''}` : 'All day';
  const sort = `${m[1]}${m[2]}${m[3]}${m[4] || '00'}${m[5] || '00'}`;
  return { date, time, sort };
}

/** Summarize an RRULE string in plain words.
 * @param {string} rrule
 * @returns {string} */
function shortRepeat(rrule) {
  const m = /** @type {Match<1> | null} */ (/FREQ=([A-Z]+)/i.exec(rrule));
  if (!m) return '';
  const freq = m[1].toLowerCase();
  const labels = new Map([['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']]);
  return labels.get(freq) || freq;
}

/** @type {Read} */
export function read({ text, name }) {
  if (!/BEGIN:VCALENDAR/i.test(text)) return null;
  const lines = unfoldLines(text);
  let calName = '';
  let timezone = '';
  let block = '';
  /** @type {Words<'DTSTART' | 'DUE' | 'SUMMARY' | 'LOCATION' | 'RRULE' | 'STATUS'>} */
  let cur = {};

  /** @typedef {{ sort: string, date: string, time: string, summary: string, loc: string, rep: string }} Ev */
  /** @type {Ev[]} */
  const events = [];
  /** @type {Array<[string, string, string]>} */
  const todos = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const keyPart = trimmed.slice(0, colon);
    const val = trimmed.slice(colon + 1);
    const key = before(keyPart, ';').toUpperCase();

    if (key === 'BEGIN') {
      const kind = val.trim().toUpperCase();
      if (kind === 'VEVENT' || kind === 'VTODO') {
        block = kind;
        cur = {};
      }
      continue;
    }
    if (key === 'END') {
      const kind = val.trim().toUpperCase();
      if (kind === 'VEVENT' && block === 'VEVENT') {
        const dt = parseIcalDate(cur.DTSTART || '');
        const summary = cur.SUMMARY ? unescapeIcal(cur.SUMMARY) : '';
        if (summary || dt.date) {
          events.push({
            sort: dt.sort,
            date: dt.date,
            time: dt.time,
            summary: clip(summary || '(untitled)', 60),
            loc: cur.LOCATION ? clip(unescapeIcal(cur.LOCATION), 36) : '',
            rep: cur.RRULE ? shortRepeat(cur.RRULE) : ''
          });
        }
        block = '';
      } else if (kind === 'VTODO' && block === 'VTODO') {
        const dt = cur.DUE ? parseIcalDate(cur.DUE).date : '';
        const summary = cur.SUMMARY ? unescapeIcal(cur.SUMMARY) : '';
        if (summary) todos.push([dt, clip(summary, 60), clean(cur.STATUS || '')]);
        block = '';
      }
      continue;
    }
    if (!block) {
      if (key === 'X-WR-CALNAME' && !calName) calName = unescapeIcal(val);
      if ((key === 'X-WR-TIMEZONE' || key === 'TZID') && !timezone) timezone = clean(val);
      continue;
    }
    if (!cur[key]) cur[key] = val;
  }

  if (!events.length && !todos.length) return null;

  events.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
  const dates = events.map(e => e.date).filter(Boolean);

  /** @type {Fact[]} */
  const facts = [];
  if (events.length) facts.push(['Events', count(events.length, 'event')]);
  if (todos.length) facts.push(['Tasks', count(todos.length, 'task')]);
  const [from] = dates;
  const to = dates.at(-1);
  if (from && to) facts.push(['Span', from === to ? from : `${from} to ${to}`]);
  if (timezone) facts.push(['Time zone', timezone]);

  /** @type {Part[]} */
  const parts = [];
  if (events.length) {
    const rows = events.map(e => [e.date, e.time, e.summary, e.loc, e.rep]);
    const tbl = compactTable(['Date', 'Time', 'Event', 'Location', 'Repeat'], rows);
    if (tbl) parts.push({ name: 'Events', table: tbl });
  }
  if (todos.length) {
    const tbl = compactTable(['Due', 'Task', 'Status'], todos);
    if (tbl) parts.push({ name: 'Tasks', table: tbl });
  }

  return { name: calName || name, facts, parts };
}
