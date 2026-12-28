// THE KEEPER OF WHAT IS SAID OF THE PAGE (docs/FEEDBACK.md): one folder, STELLATE_FEEDBACK, or ~/stellate-feedback. It holds
//   events.jsonl    one line for each thing done. A line is only ever added, so many servers and worktrees can share the file
//   songs/          the songs that were open, as SPL, each once, by what is in it
// The servers put keeper() before their files, and it answers at /feedback:
//   GET             every comment. ?song=NAME gives one of the songs
//   POST            a new comment
//   PATCH           other words for one, or another state
// Only the page itself may write: another site's page is refused. What is written is kept as text, and none of it is run.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';

const Notes = createRequire(import.meta.url)('../../ui/feedback-notes.js');
/** the largest request: the largest song, with what JSON adds to it, and the words */
export const MOST = 600000;
export const folder = () => process.env.STELLATE_FEEDBACK || path.join(homedir(), 'stellate-feedback');
const SONG = /^[0-9a-f]{16}$/;

/** @param {string} dir */
export function open(dir = folder()) {
  const file = path.join(dir, 'events.jsonl'), songs = path.join(dir, 'songs');
  let kept = { stamp: '', notes: /** @type {any[]} */ ([]) };
  const make = () => fs.mkdirSync(songs, { recursive: true, mode: 0o700 });

  /** a song, written once however many comments have it. Its name is a sum of what is in it */
  function keepSong(spl) {
    const name = createHash('sha256').update(spl).digest('hex').slice(0, 16), at = path.join(songs, name + '.spl');
    if (fs.existsSync(at)) return name;
    // (written beside it and then given its name, so that nobody reads half of it)
    const half = at + '.' + process.pid + '.' + Notes.id();
    fs.writeFileSync(half, spl, { mode: 0o600 });
    fs.renameSync(half, at);
    return name;
  }
  /** one line in one write at the end of the file, so that lines of two writers never mix */
  function append(event) {
    make();
    const e = structuredClone(event);
    if (e.song?.spl) { e.song.file = keepSong(e.song.spl); delete e.song.spl; }
    const at = fs.openSync(file, 'a+', 0o600);
    try {
      // (a line that was cut short, by a machine that stopped, must not take this one with it)
      const { size } = fs.fstatSync(at), last = Buffer.alloc(1);
      if (size) fs.readSync(at, last, 0, 1, size - 1);
      const line = Buffer.from((size && last[0] !== 10 ? '\n' : '') + JSON.stringify(e) + '\n');
      if (fs.writeSync(at, line) !== line.length) throw new Error('The comment was not written whole');
    } finally { fs.closeSync(at); }
    return e;
  }
  /** what all the lines add up to. A line that cannot be read is passed over */
  function notes() {
    let now;
    try { now = fs.statSync(file); } catch { return []; }
    const stamp = [now.ino, now.size, now.mtimeMs].join();
    if (stamp === kept.stamp) return kept.notes;
    const events = fs.readFileSync(file, 'utf8').split('\n').flatMap(line => {
      try { return line ? [JSON.parse(line)] : []; } catch { return []; }
    });
    kept = { stamp, notes: Notes.add(events) };
    return kept.notes;
  }
  const log = path.join(dir, 'glitches.jsonl'), last = path.join(dir, 'glitches.last.jsonl');
  function glitches(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 200) return false;
    const clean = rows.map(glitch);
    if (clean.includes(null)) return false;
    make();
    const data = Buffer.from(clean.map(r => JSON.stringify(r) + '\n').join(''));
    const size = fs.statSync(log, { throwIfNoEntry: false })?.size || 0;
    if (size + data.length > 5000000) fs.renameSync(log, last);
    fs.appendFileSync(log, data, { mode: 0o600 });
    return true;
  }
  return {
    dir, file, append, notes, glitches, log, last,
    get: id => notes().find(n => n.id === id) || null,
    song: name => SONG.test(name) && fs.existsSync(path.join(songs, name + '.spl')) ? fs.readFileSync(path.join(songs, name + '.spl'), 'utf8') : null,
  };
}

// Only readings and short names. No extra fields, arguments or song data.
function glitch(r) {
  if (!['gap', 'dry', 'slow', 'silence', 'jump', 'stood'].includes(r?.kind)
      || !Number.isSafeInteger(r.count) || r.count < 1 || !Number.isFinite(r.amount)
      || !Number.isFinite(r.ms) || !Number.isFinite(Date.parse(r.time))) return null;
  const row = { kind: r.kind, time: new Date(r.time).toISOString(), scrolling: r.scrolling === true };
  for (const key of ['ms', 'count', 'amount', 'blocks', 'callMs', 'bar', 'press', 'scroll',
    'commandAgo', 'songAgo', 'stall', 'avg', 'peak', 'heap'])
    row[key] = Number.isFinite(r[key]) ? r[key] : null;
  for (const key of ['release', 'browser', 'size', 'view', 'command', 'call'])
    row[key] = typeof r[key] === 'string' ? r[key].slice(0, 160).replace(/[\x00-\x1f\x7f-\x9f]/g, '') : '';
  return row;
}

const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' };
/** whether it is the page itself that asks, and not a page of another site in the same browser */
function own(q, writes) {
  const from = q.headers.origin, site = q.headers['sec-fetch-site'];
  if (site && !['same-origin', 'none'].includes(site)) return false;
  if (!from) return !writes;
  try { return new URL(from).host === q.headers.host; } catch { return false; }
}
/** the body, or null when it is more than MOST */
const body = q => new Promise((done, fail) => {
  const parts = [];
  let size = 0;
  if (Number(q.headers['content-length']) > MOST) { q.resume(); return done(null); }
  q.on('data', d => { size += d.length; if (size <= MOST) parts.push(d); });
  q.on('end', () => done(size > MOST ? null : Buffer.concat(parts).toString('utf8')));
  q.on('error', fail);
});
/** which commit the page came from, where it is served from a repository */
const commitOf = root => new Promise(done => {
  if (!root) return done('');
  execFile('git', ['-C', root, 'rev-parse', '--short=10', 'HEAD'], { timeout: 2000 }, (error, out) => done(error ? '' : out.trim()));
});

/** the address a request asks for, or null when it is none. "//?song" is "/?song": with two strokes it would name another server
 * @param {{ url?: string }} q */
export function address(q) {
  try { return new URL((q.url || '/').replace(/^\/+/, '/'), 'http://x'); } catch { return null; }
}

/** what a server does with a request for /feedback. True when it was one, and has been answered
 * @param {{ root?: string, dir?: string }} [o] root: the folder that is served */
export function keeper({ root = '', dir } = {}) {
  const store = open(dir);
  let release;
  return async function feedback(q, r) {
    const url = address(q);
    if (url?.pathname !== '/feedback') { r.setHeader('X-Stellate-Feedback', 'kept'); return false; } // (so the page knows whom to ask: ui/feedback-keep.js)
    const say = (code, value) => {
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      r.writeHead(code, { ...HEAD, 'Content-Type': (typeof value === 'string' ? 'text/plain' : 'application/json') + '; charset=utf-8' });
      r.end(q.method === 'HEAD' ? '' : text);
      return true;
    };
    try {
      const writes = q.method === 'POST' || q.method === 'PATCH';
      if (!writes && q.method !== 'GET' && q.method !== 'HEAD') { r.setHeader('Allow', 'GET, POST, PATCH'); return say(405, 'GET, POST or PATCH'); }
      if (!own(q, writes)) return say(403, 'Only the page itself may do this');
      if (!writes) {
        const name = url.searchParams.get('song');
        if (name === null) return say(200, { keeper: 'stellate-feedback', notes: store.notes() });
        return say(...(store.song(name) === null ? [404, 'There is no such song'] : [200, store.song(name)]));
      }
      if (!/^application\/json\b/i.test(q.headers['content-type'] || '')) return say(415, 'Send application/json');
      const text = await body(q);
      if (text === null) return say(413, 'That is too large');
      if (url.searchParams.has('glitches')) {
        let rows;
        try { rows = JSON.parse(text); } catch { return say(400, 'Expected JSON'); }
        if (root && Array.isArray(rows) && rows.some(r => r?.release === 'not built')) {
          const commit = await (release ||= commitOf(root));
          if (commit) for (const r of rows) if (r?.release === 'not built') r.release = commit;
        }
        if (q.method !== 'POST' || !store.glitches(rows)) return say(400, 'Invalid audio log');
        return say(201, { ok: true });
      }
      let event;
      try { event = Notes.clean(JSON.parse(text)); } catch { event = null; }
      if (!event || event.do !== (q.method === 'POST' ? 'add' : 'change')) return say(400, 'That is not a comment');
      if (q.method === 'PATCH' && !store.get(event.id)) return say(404, 'There is no such comment');
      if (q.method === 'POST') {
        const commit = await commitOf(root);
        if (commit) event.served = { folder: root, commit };
      }
      store.append(event);
      return say(q.method === 'POST' ? 201 : 200, { ok: true, id: event.id });
    } catch (error) {
      console.error('feedback:', error);
      if (!r.headersSent) return say(500, 'It could not be kept');
      return true;
    }
  };
}
