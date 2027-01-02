// WHERE THE AUDIO LOG IS KEPT (docs/FAULTS.md): one folder, STELLATE_LOG, or ~/stellate-feedback, its name from when comments were
// kept there too. The servers of this repository put keeper() before their files, and it takes what ui/glitches.js sends to /audio-log:
//   glitches.jsonl        one line for each report
//   glitches.last.jsonl   the 5 MB before it
// Only the page itself may write: another site's page is refused.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/** @typedef {import('node:http').IncomingMessage} Asked */
/** @typedef {import('node:http').ServerResponse} Answer */
/** @typedef {Record<string, string | number | boolean | null> & { kind: string, count: number, ms: number, release: string, scrolling: boolean }} Row */

/** the largest request */
export const MOST = 600000;
export const folder = () => process.env.STELLATE_LOG || path.join(homedir(), 'stellate-feedback');

/** @param {string} dir */
export function open(dir = folder()) {
  const log = path.join(dir, 'glitches.jsonl'), last = path.join(dir, 'glitches.last.jsonl');
  /** @param {unknown} rows */
  function glitches(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 200) return false;
    const clean = rows.map(glitch);
    if (clean.includes(null)) return false;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const data = Buffer.from(clean.map(r => JSON.stringify(r) + '\n').join(''));
    const size = fs.statSync(log, { throwIfNoEntry: false })?.size || 0;
    if (size + data.length > 5000000) fs.renameSync(log, last);
    fs.appendFileSync(log, data, { mode: 0o600 });
    return true;
  }
  return { dir, glitches, log, last };
}

// Only readings and short names. No extra fields, arguments or song data.
/** @param {unknown} from @returns {Row | null} */
function glitch(from) {
  if (!from || typeof from !== 'object') return null;
  const of = (/** @type {string} */ key) => Reflect.get(from, key), kind = of('kind'), count = of('count'), ms = of('ms'), time = of('time');
  const num = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v) ? v : null;
  if (typeof kind !== 'string' || !['gap', 'dry', 'slow', 'silence', 'jump', 'stood'].includes(kind)
      || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1 || num(of('amount')) === null
      || typeof ms !== 'number' || !Number.isFinite(ms) || typeof time !== 'string' || !Number.isFinite(Date.parse(time))) return null;
  /** @type {Row} */
  const row = { kind, time: new Date(time).toISOString(), scrolling: of('scrolling') === true, ms, count, release: '' };
  for (const key of ['amount', 'blocks', 'callMs', 'bar', 'press', 'scroll',
    'commandAgo', 'songAgo', 'stall', 'avg', 'peak', 'heap'])
    row[key] = num(of(key));
  for (const key of ['release', 'browser', 'size', 'view', 'command', 'call'])
    row[key] = text(of(key));
  return row;
}

/** @param {unknown} v */
const text = v => typeof v === 'string' ? v.slice(0, 160).replace(/[\x00-\x1f\x7f-\x9f]/g, '') : '';
const head = (/** @type {string | string[] | undefined} */ v) => Array.isArray(v) ? v[0] : v;

const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' };
/** whether it is the page itself that asks, and not a page of another site in the same browser
 * @param {Asked} q */
function own(q) {
  const from = head(q.headers.origin), site = head(q.headers['sec-fetch-site']);
  if (site && !['same-origin', 'none'].includes(site)) return false;
  if (!from) return false;
  try { return new URL(from).host === q.headers.host; } catch { return false; }
}
/** the body, or null when it is more than MOST
 * @param {Asked} q @returns {Promise<string | null>} */
const body = q => new Promise((done, fail) => {
  /** @type {Uint8Array[]} */ const parts = [];
  let size = 0;
  if (Number(q.headers['content-length']) > MOST) { q.resume(); return done(null); }
  q.on('data', d => { const part = Buffer.from(d); size += part.length; if (size <= MOST) parts.push(part); });
  q.on('end', () => done(size > MOST ? null : Buffer.concat(parts).toString('utf8')));
  q.on('error', fail);
});
/** which commit the page came from, where it is served from a repository
 * @param {string} root @returns {Promise<string>} */
const commitOf = root => new Promise(done => {
  if (!root) return done('');
  execFile('git', ['-C', root, 'rev-parse', '--short=10', 'HEAD'], { timeout: 2000 }, (error, out) => done(error ? '' : out.trim()));
});

/** the address a request asks for, or null when it is none. "//?demo" is "/?demo": with two strokes it would name another server
 * @param {{ url?: string }} q */
export function address(q) {
  try { return new URL((q.url || '/').replace(/^\/+/, '/'), 'http://x'); } catch { return null; }
}

/** what a server does with a request for /audio-log. True when it was one, and has been answered
 * @param {{ root?: string, dir?: string | undefined }} [o] root: the folder that is served */
export function keeper({ root = '', dir } = {}) {
  const store = open(dir);
  /** @type {Promise<string> | undefined} */ let release;
  return async function audioLog(/** @type {Asked} */ q, /** @type {Answer} */ r) {
    if (address(q)?.pathname !== '/audio-log') { r.setHeader('X-Stellate-Log', 'kept'); return false; } // (so the page knows whom to tell: ui/glitches.js)
    const say = (/** @type {number} */ code, /** @type {string} */ value) => {
      r.writeHead(code, { ...HEAD, 'Content-Type': 'text/plain; charset=utf-8' });
      r.end(value);
      return true;
    };
    try {
      if (q.method !== 'POST') { r.setHeader('Allow', 'POST'); return say(405, 'POST'); }
      if (!own(q)) return say(403, 'Only the page itself may do this');
      if (!/^application\/json\b/i.test(head(q.headers['content-type']) || '')) return say(415, 'Send application/json');
      const sent = await body(q);
      if (sent === null) return say(413, 'That is too large');
      /** @type {unknown} */ let rows;
      try { rows = JSON.parse(sent); } catch { return say(400, 'Expected JSON'); }
      if (root && Array.isArray(rows) && rows.some(r => r?.release === 'not built')) {
        const commit = await (release ||= commitOf(root));
        if (commit) for (const r of rows) if (r?.release === 'not built') r.release = commit;
      }
      return store.glitches(rows) ? say(201, 'Kept') : say(400, 'Invalid audio log');
    } catch (error) {
      console.error('audio log:', error);
      if (!r.headersSent) return say(500, 'It could not be kept');
      return true;
    }
  };
}
