// Reads log files: time span, counts by log level as bars, and the last errors. MIT
import { clamp01, clean, clip, compactTable, count, formatDuration, isNames, parseJson } from '../shared/util.mjs';

/** @import { Bar, Fact, Fields, Match, Part, Read } from '../shared/util.mjs' */

const MAX_LINES = 40000;
const MAX_ERRORS = 15;

/** Normalize raw level tokens to canonical names.
 * @param {string} raw
 * @returns {string} */
function normLevel(raw) {
  const up = raw.toUpperCase();
  if (up === 'FATAL' || up === 'CRIT' || up === 'CRITICAL' || up === 'EMERG' || up === 'ALERT') {
    return 'Fatal';
  }
  if (up === 'ERROR' || up === 'ERR' || up === 'SEVERE') return 'Error';
  if (up === 'WARN' || up === 'WARNING') return 'Warn';
  if (up === 'INFO' || up === 'NOTICE') return 'Info';
  if (up === 'DEBUG' || up === 'DBG') return 'Debug';
  if (up === 'TRACE' || up === 'VERBOSE') return 'Trace';
  return '';
}

/** Extract a timestamp string and optional epoch ms from a log line.
 * @param {string} line
 * @returns {{ label: string, ms: number | null, rest: string }} */
function parseTime(line) {
  const iso = /** @type {Match<1> | null} */ (/^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})(?:[.,]\d+)?(Z|[+-]\d{2}:?\d{2})?\s*/.exec(line));
  if (iso) {
    const label = iso[1].replace('T', ' ');
    const ms = Date.parse(iso[1].replace(' ', 'T') + (iso[2] || 'Z'));
    return { label, ms: Number.isFinite(ms) ? ms : null, rest: line.slice(iso[0].length) };
  }
  const sys = /** @type {Match<1> | null} */ (/^([A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\s+/.exec(line));
  if (sys) {
    return { label: clean(sys[1]), ms: null, rest: line.slice(sys[0].length) };
  }
  const bracket = /** @type {Match<1> | null} */ (/^\[(\d{2}\/[A-Z][a-z]{2}\/\d{4}:\d{2}:\d{2}:\d{2})[^\]]*\]\s*/.exec(line));
  if (bracket) {
    return { label: bracket[1], ms: null, rest: line.slice(bracket[0].length) };
  }
  const hms = /** @type {Match<1> | null} */ (/^\[?(\d{2}:\d{2}:\d{2})(?:[.,]\d+)?\]?\s+/.exec(line));
  if (hms) {
    return { label: hms[1], ms: null, rest: line.slice(hms[0].length) };
  }
  return { label: '', ms: null, rest: line };
}

/** Parse one JSON-formatted log line if it looks like one.
 * @param {string} line
 * @returns {{ time: string, ms: number | null, level: string, msg: string } | null} */
function parseJsonLine(line) {
  if (!line.startsWith('{') || !line.endsWith('}')) return null;
  const got = parseJson(line);
  if (!isNames(got)) return null;
  /** @type {Fields<'time' | 'timestamp' | 'ts' | 'level' | 'severity' | 'lvl' | 'msg' | 'message' | 'error' | 'err'>} */
  const obj = got;
  const rawTime = obj.time || obj.timestamp || obj.ts || obj['@timestamp'] || '';
  const timeStr = typeof rawTime === 'string' ? rawTime.replace('T', ' ').replace(/\.\d+Z?$/, '') : '';
  const ms = typeof rawTime === 'number' ? rawTime
    : typeof rawTime === 'string' ? Date.parse(rawTime) : NaN;
  const rawLvl = obj.level || obj.severity || obj.lvl || '';
  const level = typeof rawLvl === 'string' ? normLevel(rawLvl) : '';
  const rawMsg = obj.msg || obj.message || obj.error || obj.err || '';
  const msg = typeof rawMsg === 'string' ? clean(rawMsg) : '';
  if (!timeStr && !level && !msg) return null;
  return { time: timeStr, ms: Number.isFinite(ms) ? ms : null, level, msg };
}

/** @type {Read} */
export function read({ text, name }) {
  const rawLines = text.split(/\r?\n/);
  let totalLines = 0;
  let firstTime = '';
  let lastTime = '';
  let firstMs = NaN;
  let lastMs = NaN;
  /** @type {Map<string, number>} */
  const levels = new Map();
  /** @type {Array<[string, string, string]>} */
  const errors = [];

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;
    totalLines += 1;
    if (totalLines > MAX_LINES) break;

    const jl = parseJsonLine(line);
    if (jl) {
      if (jl.time) {
        if (!firstTime) firstTime = jl.time;
        lastTime = jl.time;
      }
      if (jl.ms !== null) {
        if (Number.isNaN(firstMs)) firstMs = jl.ms;
        lastMs = jl.ms;
      }
      if (jl.level) {
        levels.set(jl.level, (levels.get(jl.level) || 0) + 1);
        if (jl.level === 'Error' || jl.level === 'Fatal') {
          errors.push([jl.time, jl.level, clip(jl.msg || line, 80)]);
        }
      }
      continue;
    }

    const t = parseTime(line);
    if (t.label) {
      if (!firstTime) firstTime = t.label;
      lastTime = t.label;
    }
    if (t.ms !== null) {
      if (Number.isNaN(firstMs)) firstMs = t.ms;
      lastMs = t.ms;
    }
    const lvlNames = 'FATAL|CRIT(?:ICAL)?|EMERG|ALERT|ERR(?:OR)?|SEVERE'
      + '|WARN(?:ING)?|INFO|NOTICE|DEBUG|DBG|TRACE|VERBOSE';
    const lvlMatch = /** @type {Match<1 | 2> | null} */ (new RegExp(`^\\[?(${lvlNames})\\]?[:\\s-]+(.*)$`, 'i').exec(t.rest));
    if (lvlMatch) {
      const level = normLevel(lvlMatch[1]);
      if (level) {
        levels.set(level, (levels.get(level) || 0) + 1);
        if (level === 'Error' || level === 'Fatal') {
          errors.push([t.label, level, clip(clean(lvlMatch[2]), 80)]);
        }
      }
    } else if (/\b(?:ERROR|FATAL|EXCEPTION|PANIC)\b/.test(t.rest)) {
      levels.set('Error', (levels.get('Error') || 0) + 1);
      errors.push([t.label, 'Error', clip(clean(t.rest), 80)]);
    }
  }

  if (!totalLines || (!firstTime && !levels.size)) return null;

  const errTotal = (levels.get('Error') || 0) + (levels.get('Fatal') || 0);
  const warnTotal = levels.get('Warn') || 0;

  /** @type {Fact[]} */
  const facts = [['Lines', count(totalLines, 'line')]];
  if (firstTime && lastTime) {
    facts.push(['Span', firstTime === lastTime ? firstTime : `${firstTime} to ${lastTime}`]);
  }
  if (!Number.isNaN(firstMs) && !Number.isNaN(lastMs) && lastMs > firstMs) {
    const dur = formatDuration((lastMs - firstMs) / 1000);
    if (dur) facts.push(['Duration', dur]);
  }
  if (errTotal > 0) facts.push(['Errors', count(errTotal, 'error')]);
  if (warnTotal > 0) facts.push(['Warnings', count(warnTotal, 'warning')]);

  /** @type {Part[]} */
  const parts = [];
  const sorted = [...levels.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted[0]) {
    const top = sorted[0][1];
    /** @type {Bar[]} */
    const bars = sorted.map(([lvl, n]) => [lvl, clamp01(n / top), count(n, 'line')]);
    parts.push({ name: 'Levels', bars });
  }
  if (errors.length) {
    const recent = errors.slice(-MAX_ERRORS);
    const tbl = compactTable(['Time', 'Level', 'Message'], recent);
    if (tbl) {
      parts.push({
        name: errors.length > MAX_ERRORS ? `Last ${MAX_ERRORS} errors` : 'Errors',
        table: tbl
      });
    }
  }

  return { name, facts, parts };
}
