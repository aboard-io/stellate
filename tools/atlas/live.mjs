// Live collaboration, agent activity, presence, worktrees, notes, reviews, and permissions
// for the STELLATE 88 system atlas (docs/ZUI.md §9 & §13, ui/lib/atlas/index.d.ts).
// Pure Node built-ins only; in-memory state backed by an append-only JSONL log under .atlas/.
// Presence is strictly ephemeral and never written to disk.
// MIT
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const VERBS = Object.freeze(['read', 'edit', 'test', 'run', 'wait', 'done', 'failed']);
export const VERB_SET = new Set(VERBS);
export const ROLES = Object.freeze(['owner', 'editor', 'guest', 'anonymous']);
export const MAX_NAME_LEN = 60;
export const MAX_WHAT_LEN = 200;
export const MAX_QUOTE_BYTES = 2048;
export const MAX_BODY_BYTES = 32 * 1024;
export const MAX_HTTP_BYTES = 64 * 1024;
export const JOIN_WINDOW_MS = 30_000;
export const PRESENCE_RATE_PER_SEC = 10;
export const PRESENCE_FLUSH_MS = 100;
const PRESENCE_TTL_MS = 60_000;
const RECENT_WORKTREE_MS = 10 * 60_000;
const MAX_NEWS = 2000;
const MAX_EVENT_LOG = 2000;
export const MAX_MISSED_ITEMS = 50;
const MAX_PEOPLE = 500;
const MAX_NOTES = 5000;
const MAX_PROPOSALS = 2000;
const MAX_REVIEWS = 5000;
const MAX_SSE_CLIENTS = 256;
const MAX_RATE_BUCKETS = 2048;
export const DEFAULT_WORKTREE_POLL_MS = 15_000;

const LOCALHOST_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const VALID_HOST = /^[a-z0-9.\[\]-]+(:\d{1,5})?$/i;
const LOOPBACK_ADDR = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PALETTE = [
  '#1d5bff', '#00a859', '#f06a00', '#7b2cbf', '#0099cc',
  '#c95b42', '#3b6ea5', '#a35d8a', '#4a8c6f', '#b8683c',
];

// Headers any reverse proxy adds; seeing any of them means the caller is NEVER the local owner.
const FORWARDING_HEADERS = [
  'forwarded',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
  'cf-connecting-ip',
  'true-client-ip',
  'via',
  'x-client-ip',
  'x-cluster-client-ip',
  'fastly-client-ip',
  'fly-client-ip',
];

/**
 * Single authorization table asked by can(who, verb, id) at every write.
 * 'own' permits the action only when the target row belongs to `who`.
 */
export const PERMISSIONS = Object.freeze({
  owner: Object.freeze({
    read: true,
    presence: true,
    note: true,
    'note.resolve': true,
    'note.reopen': true,
    'note.delete': true,
    doing: true,
    propose: true,
    review: true,
    invite: true,
  }),
  editor: Object.freeze({
    read: true,
    presence: true,
    note: true,
    'note.resolve': true,
    'note.reopen': true,
    'note.delete': 'own',
    doing: true,
    propose: true,
    review: true,
    invite: false,
  }),
  guest: Object.freeze({
    read: true,
    presence: true,
    note: true,
    'note.resolve': 'own',
    'note.reopen': 'own',
    'note.delete': 'own',
    doing: false,
    propose: false,
    review: false,
    invite: false,
  }),
  anonymous: Object.freeze({
    read: false,
    presence: false,
    note: false,
    'note.resolve': false,
    'note.reopen': false,
    'note.delete': false,
    doing: false,
    propose: false,
    review: false,
    invite: false,
  }),
});

export const PERMISSION_VERBS = Object.freeze(Object.keys(PERMISSIONS.owner));

// ------------------------------------------------------------------ text & validation helpers

/** Cut a UTF-8 string cleanly at `maxBytes` without splitting a surrogate pair. */
function sliceUtf8(str, maxBytes) {
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) return str;
  let lo = 0, hi = str.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (Buffer.byteLength(str.slice(0, mid), 'utf8') <= maxBytes) lo = mid;
    else hi = mid - 1;
  }
  let end = lo;
  // Avoid cutting between a high surrogate (0xD800..0xDBFF) and its low surrogate.
  if (end > 0) {
    const code = str.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  }
  return str.slice(0, end);
}

/** Strip dangerous HTML markup and control characters so stored user text is strictly plain text. */
function stripHtml(raw) {
  let s = raw
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|applet)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[^<>]*)?\/?>/g, '');
  // Remove NUL, disallowed C0/C1 control chars (keeping \n and \t), and BiDi override chars.
  s = s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '');
  return s;
}

/** Sanitize a single-line name/identifier label and cap at 60 characters. */
export function cleanName(raw, maxLen = MAX_NAME_LEN) {
  if (typeof raw !== 'string') return '';
  const s = stripHtml(raw).replace(/[\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || FORBIDDEN_KEYS.has(s)) return '';
  return s.length > maxLen ? s.slice(0, maxLen).trim() : s;
}

/** Sanitize a multi-line user text body (notes, reviews) and cap at 32 KB UTF-8. */
export function cleanText(raw, maxBytes = MAX_BODY_BYTES) {
  if (typeof raw !== 'string') return '';
  const s = stripHtml(raw).trim();
  return sliceUtf8(s, maxBytes);
}

/** Sanitize raw source text (for quotes and edit proposals): never execute, keep source chars intact. */
export function cleanSourceText(raw, maxBytes = MAX_BODY_BYTES) {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(/\r\n?/g, '\n').replace(/\x00/g, '');
  return sliceUtf8(s, maxBytes);
}

function cleanColor(raw) {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : undefined;
}

function colorFor(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; ++i) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function isSafeId(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 512) return false;
  if (FORBIDDEN_KEYS.has(raw)) return false;
  return !/[\x00-\x1f\x7f]/.test(raw);
}

const round4 = v => Math.round(v * 10000) / 10000;
const clamp01 = v => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/** Extract unique @handle mentions from plain note text. */
export function extractMentions(text) {
  if (typeof text !== 'string' || !text.includes('@')) return [];
  const out = new Set();
  const rx = /(?:^|[^\w.-])@([a-zA-Z0-9][a-zA-Z0-9._-]{0,59})/g;
  let m;
  while ((m = rx.exec(text))) out.add(m[1]);
  return [...out];
}

/** Return true if any proxy/forwarding header is present on the HTTP request. */
export function hasForwardingHeader(headers) {
  if (!headers || typeof headers !== 'object') return false;
  for (const h of FORWARDING_HEADERS) {
    if (headers[h] !== undefined && String(headers[h]).trim() !== '') return true;
  }
  return false;
}

/**
 * Validate Host, Origin, and Sec-Fetch-Site against DNS rebinding and cross-site requests.
 * Direct local requests must use a loopback Host (and loopback Origin if sent).
 * Proxied requests must have a valid Host and matching Origin on state-changing methods.
 */
export function checkOriginAndHost(req, opts = {}) {
  const headers = req.headers || {};
  const method = String(req.method || 'GET').toUpperCase();
  const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  const forwarded = hasForwardingHeader(headers);
  const addr = req.socket && req.socket.remoteAddress;
  const isLoopback = !addr || LOOPBACK_ADDR.has(addr);

  // Reject browsers explicitly marking a request as cross-site on writes.
  const fetchSite = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (isWrite && fetchSite === 'cross-site') {
    return { ok: false, status: 403, error: 'Cross-site request blocked', forwarded };
  }

  const host = String(headers.host || '').trim();
  const origin = headers.origin !== undefined ? String(headers.origin).trim() : undefined;

  if (!forwarded) {
    if (!isLoopback) return { ok: false, status: 403, error: 'Loopback required', forwarded: false };
    if (!host || !LOCALHOST_HOST.test(host)) {
      return { ok: false, status: 403, error: 'Invalid Host header', forwarded: false };
    }
    if (origin !== undefined && !LOCALHOST_ORIGIN.test(origin)) {
      return { ok: false, status: 403, error: 'Forbidden origin', forwarded: false };
    }
    return { ok: true, forwarded: false, host };
  }

  // Proxied request: validate effective Host and ensure Origin matches it on writes.
  const fwdHostRaw = String(headers['x-forwarded-host'] || '').split(',')[0].trim();
  const effHost = (fwdHostRaw || host).toLowerCase();
  if (!effHost || !VALID_HOST.test(effHost)) {
    return { ok: false, status: 403, error: 'Invalid forwarded Host', forwarded: true };
  }
  if (opts.allowedHosts && opts.allowedHosts.size && !opts.allowedHosts.has(effHost)) {
    return { ok: false, status: 403, error: 'Disallowed Host', forwarded: true };
  }
  if (origin !== undefined) {
    if (origin === 'null' || !origin) {
      return { ok: false, status: 403, error: 'Forbidden origin', forwarded: true };
    }
    let parsed;
    try { parsed = new URL(origin); } catch {
      return { ok: false, status: 403, error: 'Malformed Origin', forwarded: true };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, status: 403, error: 'Forbidden origin scheme', forwarded: true };
    }
    const allowedOrigins = opts.allowedOrigins;
    const originMatchesHost = parsed.host.toLowerCase() === effHost;
    const originAllowed = allowedOrigins && allowedOrigins.has(parsed.origin.toLowerCase());
    if (isWrite && !originMatchesHost && !originAllowed) {
      return { ok: false, status: 403, error: 'Cross-site origin mismatch', forwarded: true };
    }
  }
  return { ok: true, forwarded: true, host: effHost };
}

// ------------------------------------------------------------------ note quote re-anchoring

/** Compute 0-based line start character indices for fast flat-offset -> (block, offset) lookup. */
function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; ++i) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function posToBlockOffset(lineStarts, pos) {
  let lo = 0, hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return { block: lo, offset: pos - lineStarts[lo] };
}

/**
 * Re-locate a quoted substring in edited text, choosing the match nearest its old (block, offset).
 * Exact matches always win over whitespace-normalized matches.
 * @param {string} text
 * @param {string} quote
 * @param {number} oldBlock
 * @param {number} oldOffset
 */
export function reanchorQuote(text, quote, oldBlock = 0, oldOffset = 0) {
  if (!quote || typeof text !== 'string') return { found: false, block: oldBlock, offset: oldOffset };
  const lineStarts = buildLineStarts(text);
  const targetBlk = Number.isFinite(oldBlock) ? Math.max(0, oldBlock) : 0;
  const targetOff = Number.isFinite(oldOffset) ? Math.max(0, oldOffset) : 0;

  let best = null;
  let bestDLine = Infinity;
  let bestDOff = Infinity;

  let idx = text.indexOf(quote);
  while (idx !== -1) {
    const loc = posToBlockOffset(lineStarts, idx);
    const dLine = Math.abs(loc.block - targetBlk);
    const dOff = Math.abs(loc.offset - targetOff);
    if (dLine < bestDLine || (dLine === bestDLine && dOff < bestDOff)) {
      bestDLine = dLine;
      bestDOff = dOff;
      best = loc;
    }
    idx = text.indexOf(quote, idx + 1);
  }
  if (best) return { found: true, block: best.block, offset: best.offset };

  // Fallback for single-line quotes whose internal horizontal spacing changed.
  const normQuote = quote.replace(/[ \t]+/g, ' ').trim();
  if (normQuote && !normQuote.includes('\n')) {
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; ++i) {
      const line = lines[i];
      const normLine = line.replace(/[ \t]+/g, ' ');
      const at = normLine.indexOf(normQuote);
      if (at === -1) continue;
      // Map normalized start roughly back to raw column offset.
      const leadWs = line.length - line.trimStart().length;
      const off = Math.max(0, Math.min(line.length, at + (at === 0 ? leadWs : 0)));
      const dLine = Math.abs(i - targetBlk);
      const dOff = Math.abs(off - targetOff);
      if (dLine < bestDLine || (dLine === bestDLine && dOff < bestDOff)) {
        bestDLine = dLine;
        bestDOff = dOff;
        best = { block: i, offset: off };
      }
    }
    if (best) return { found: true, block: best.block, offset: best.offset };
  }

  return {
    found: false,
    block: Math.max(0, Math.min(lineStarts.length - 1, targetBlk)),
    offset: targetOff,
  };
}

// ------------------------------------------------------------------ git worktree parsers (metadata only)

/** Parse `git worktree list --porcelain` into [{ path, head, branch, bare, detached }]. */
export function parseWorktreeList(out) {
  const list = [];
  let cur = null;
  for (const rawLine of String(out || '').split('\n')) {
    const line = rawLine.trimEnd();
    if (!line) {
      if (cur && cur.path) list.push(cur);
      cur = null;
      continue;
    }
    if (line.startsWith('worktree ')) {
      if (cur && cur.path) list.push(cur);
      cur = { path: line.slice(9), head: '', branch: '', bare: false, detached: false };
    } else if (cur) {
      if (line.startsWith('HEAD ')) cur.head = line.slice(5);
      else if (line.startsWith('branch ')) cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
      else if (line === 'bare') cur.bare = true;
      else if (line === 'detached') cur.detached = true;
    }
  }
  if (cur && cur.path) list.push(cur);
  return list;
}

/** Parse `git diff --numstat` into Map<relPath, { added: number, deleted: number }>. */
export function parseNumstat(out) {
  const files = new Map();
  for (const rawLine of String(out || '').split('\n')) {
    if (!rawLine) continue;
    const parts = rawLine.split('\t');
    if (parts.length < 3) continue;
    const added = parts[0] === '-' ? 0 : (parseInt(parts[0], 10) || 0);
    const deleted = parts[1] === '-' ? 0 : (parseInt(parts[1], 10) || 0);
    const rel = parts.slice(2).join('\t').replace(/^"|"$/g, '');
    if (rel) files.set(rel, { added, deleted });
  }
  return files;
}

/**
 * Parse ONLY file paths and @@ hunk line ranges from `git diff -U0`.
 * Never stores or returns any +/- source content lines.
 */
export function parseDiffRanges(out) {
  /** @type {Map<string, Array<[number, number]>>} */
  const ranges = new Map();
  let curFile = '';
  for (const line of String(out || '').split('\n')) {
    if (line.startsWith('+++ b/')) {
      curFile = line.slice(6);
      if (!ranges.has(curFile)) ranges.set(curFile, []);
    } else if (line.startsWith('+++ /dev/null')) {
      curFile = '';
    } else if (curFile && line.startsWith('@@ ')) {
      const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
      if (!m) continue;
      const newStart = parseInt(m[1], 10) || 0;
      const newCount = m[2] === undefined ? 1 : (parseInt(m[2], 10) || 0);
      const from = newStart > 0 ? newStart - 1 : 0;
      const to = newCount > 0 ? from + newCount - 1 : from;
      ranges.get(curFile).push([from, to]);
    }
  }
  return ranges;
}

function execGit(args, cwd, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    execFile('git', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 1 << 23,
      timeout: timeoutMs,
    }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

// ------------------------------------------------------------------ live store factory

/**
 * Create the live state store, authorization gate, note anchor tracker, SSE hub, and worktree watcher.
 * @param {{
 *   index: any,
 *   dataDir?: string,
 *   persist?: boolean,
 *   now?: () => number,
 *   watchWorktrees?: boolean,
 *   worktreePollMs?: number,
 *   mainBranch?: string,
 *   allowedHosts?: string[],
 *   allowedOrigins?: string[],
 *   presenceTtlMs?: number,
 *   onLiveHeat?: (ev: { id: string, heat: number, what: string }) => void,
 * }} opts
 */
export function createLive(opts) {
  const index = opts.index;
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const persist = opts.persist !== false;
  const dataDir = opts.dataDir || path.join(index.root, '.atlas');
  const logPath = path.join(dataDir, 'live.jsonl');
  const presenceTtlMs = opts.presenceTtlMs ?? PRESENCE_TTL_MS;
  const allowedHosts = opts.allowedHosts ? new Set(opts.allowedHosts.map(s => s.toLowerCase())) : null;
  const allowedOrigins = opts.allowedOrigins ? new Set(opts.allowedOrigins.map(s => s.toLowerCase())) : null;
  const onLiveHeat = typeof opts.onLiveHeat === 'function' ? opts.onLiveHeat : null;

  /** @type {Map<string, { id: string, name: string, kind: 'agent' | 'person', color: string, role: 'owner' | 'editor' | 'guest', explicitName?: boolean }>} */
  const peopleMap = new Map();
  /** @type {Array<{ id: string, role: 'editor' | 'guest', hashBuf: Buffer }>} */
  const tokenEntries = [];
  /** @type {Array<any>} */
  const newsList = [];
  /** @type {Map<string, any>} */
  const presenceMap = new Map();
  /** @type {Set<string>} */
  const dirtyPresence = new Set();
  /** @type {Set<string>} */
  const leftPresence = new Set();
  /** @type {Map<string, any>} */
  const notesMap = new Map();
  /** @type {Map<string, string[]>} */
  const noteAncestors = new Map();
  /** @type {Map<string, any>} */
  const proposalsMap = new Map();
  /** @type {Map<string, number>} */
  const proposalSeq = new Map();
  /** @type {Map<string, any>} */
  const reviewsMap = new Map();
  /** @type {Map<string, { tokens: number, at: number }>} */
  const rateBuckets = new Map();
  /** @type {Set<{ res: any, who: string, connId: string, onBytes?: (n: number) => void }>} */
  const sseClients = new Set();
  /** @type {Map<string, Set<string>>} */
  const connToWho = new Map();
  /** @type {Array<{ seq: number, type: string, data: any, at: number }>} */
  const eventLog = [];
  /** @type {Map<string, fs.FSWatcher>} */
  const wtWatchers = new Map();
  /** @type {Set<string>} */
  const dirtyWorktrees = new Set();

  let seqCounter = 0;
  let eventSeq = 0;
  let lastPresenceFlushAt = -Infinity;
  let presenceTimer = null;
  let worktreeTimer = null;
  let worktreePolling = false;
  let closed = false;
  let sseBytesSent = 0;
  let presenceFlushes = 0;
  let detectedMainBranch = opts.mainBranch || '';
  /** @type {Map<string, any>} */
  const worktreeCache = new Map(); // wtPath -> { branch, workerId, numstatKey, files: Map<rel, { added, deleted, mtimeMs, ranges }> }
  const dummyHash = Buffer.alloc(32, 0);

  // Seed local owner identity.
  peopleMap.set('owner', {
    id: 'owner',
    name: 'owner',
    kind: 'person',
    color: PALETTE[0],
    role: 'owner',
    explicitName: true,
  });

  // ------------------------------------------------------------------ append-only JSONL persistence
  let logDirReady = false;
  function appendLog(record) {
    if (!persist) return;
    // Hard invariant: Presence must NEVER be written to disk.
    if (record.t === 'presence') return;
    try {
      if (!logDirReady) {
        fs.mkdirSync(dataDir, { recursive: true });
        logDirReady = true;
      }
      fs.appendFileSync(logPath, JSON.stringify(record) + '\n', 'utf8');
    } catch { /* ignore persistence errors on read-only fs */ }
  }

  function nextId(prefix) {
    return `${prefix}:${++seqCounter}`;
  }

  function loadLog() {
    if (!persist) return;
    let raw;
    try { raw = fs.readFileSync(logPath, 'utf8'); } catch { return; }
    for (const line of raw.split('\n')) {
      if (!line) continue;
      let rec;
      try { rec = JSON.parse(line); } catch { continue; } // Ignore partial/corrupted trailing line
      if (!rec || typeof rec !== 'object') continue;
      if (rec.t === 'person' && rec.person && isSafeId(rec.person.id)) {
        const p = rec.person;
        peopleMap.set(p.id, {
          id: p.id,
          name: p.name,
          kind: p.kind === 'agent' ? 'agent' : 'person',
          color: p.color || colorFor(p.id),
          role: p.role === 'owner' || p.role === 'editor' || p.role === 'guest' ? p.role : 'guest',
          explicitName: !!p.explicitName,
        });
        if (typeof rec.tokenHash === 'string' && /^[0-9a-f]{64}$/.test(rec.tokenHash) && (p.role === 'editor' || p.role === 'guest')) {
          setTokenHash(p.id, p.role, Buffer.from(rec.tokenHash, 'hex'));
        }
      } else if (rec.t === 'revoke' && typeof rec.id === 'string') {
        removeToken(rec.id);
        peopleMap.delete(rec.id);
      } else if (rec.t === 'doing' && rec.doing) {
        insertNews(rec.doing);
      } else if (rec.t === 'note' && rec.note && isSafeId(rec.note.id)) {
        notesMap.set(rec.note.id, rec.note);
        bumpSeqFromId(rec.note.id);
      } else if (rec.t === 'note.patch' && typeof rec.id === 'string' && notesMap.has(rec.id)) {
        const n = notesMap.get(rec.id);
        if (rec.patch) {
          if ('resolved_at' in rec.patch) {
            if (rec.patch.resolved_at) n.resolved_at = rec.patch.resolved_at;
            else delete n.resolved_at;
          }
          if (rec.patch.deleted_at) {
            n.deleted_at = rec.patch.deleted_at;
            n.text = '';
            delete n.quote;
          }
          if (rec.patch.on) n.on = rec.patch.on;
          if (rec.patch.moved_from) n.moved_from = rec.patch.moved_from;
          if (rec.patch.block !== undefined) n.block = rec.patch.block;
          if (rec.patch.offset !== undefined) n.offset = rec.patch.offset;
        }
      } else if (rec.t === 'proposal' && rec.proposal && isSafeId(rec.proposal.id)) {
        proposalsMap.set(rec.proposal.id, rec.proposal);
        bumpSeqFromId(rec.proposal.id);
        const cur = proposalSeq.get(rec.proposal.on) || 0;
        if (rec.proposal.seq > cur) proposalSeq.set(rec.proposal.on, rec.proposal.seq);
      } else if (rec.t === 'review' && rec.review && isSafeId(rec.review.id)) {
        reviewsMap.set(rec.review.id, rec.review);
        bumpSeqFromId(rec.review.id);
        const prop = proposalsMap.get(rec.review.change_id);
        if (prop && (rec.review.verdict === 'accept' || rec.review.verdict === 'reject')) {
          prop.status = rec.review.verdict === 'accept' ? 'accepted' : 'rejected';
        }
      }
    }
  }

  function bumpSeqFromId(id) {
    const m = /:(\d+)$/.exec(id);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > seqCounter) seqCounter = n;
    }
  }

  // ------------------------------------------------------------------ tokens & authorization

  function setTokenHash(id, role, hashBuf) {
    removeToken(id);
    tokenEntries.push({ id, role, hashBuf });
  }

  function removeToken(id) {
    for (let i = tokenEntries.length - 1; i >= 0; --i) {
      if (tokenEntries[i].id === id) tokenEntries.splice(i, 1);
    }
  }

  /**
   * Constant-time token lookup: hashes input once and scans every registered token
   * with crypto.timingSafeEqual without short-circuiting.
   */
  function authenticateToken(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken || rawToken.length > 256) return null;
    const cand = crypto.createHash('sha256').update(rawToken, 'utf8').digest();
    let matched = null;
    if (tokenEntries.length === 0) {
      crypto.timingSafeEqual(cand, dummyHash);
      return null;
    }
    for (let i = 0; i < tokenEntries.length; ++i) {
      const entry = tokenEntries[i];
      if (crypto.timingSafeEqual(cand, entry.hashBuf)) matched = entry;
    }
    if (!matched) return null;
    const person = peopleMap.get(matched.id);
    if (!person) return null;
    return { id: matched.id, role: matched.role, person: publicPerson(person) };
  }

  function resolveActor(who) {
    if (!who) return { id: '', role: 'anonymous' };
    if (typeof who === 'object') {
      const role = ROLES.includes(who.role) ? who.role : 'anonymous';
      return { id: typeof who.id === 'string' ? who.id : '', role };
    }
    if (typeof who === 'string') {
      const p = peopleMap.get(who);
      if (p) return { id: p.id, role: p.role };
      return { id: who, role: 'anonymous' };
    }
    return { id: '', role: 'anonymous' };
  }

  /**
   * Ask the single PERMISSIONS table whether `who` may perform `verb` on `id`.
   * Called at every write.
   */
  function can(who, verb, id) {
    const actor = resolveActor(who);
    const table = PERMISSIONS[actor.role];
    if (!table || !Object.prototype.hasOwnProperty.call(table, verb)) return false;
    const rule = table[verb];
    if (rule === true) return true;
    if (rule === 'own') {
      if (!id || !actor.id) return false;
      const note = notesMap.get(id);
      return !!(note && note.by === actor.id);
    }
    return false;
  }

  function extractTokenFromReq(req, url, allowQuery) {
    const auth = req.headers.authorization;
    if (typeof auth === 'string') {
      const m = /^Bearer\s+([^\s]+)$/i.exec(auth.trim());
      if (m) return m[1];
    }
    const hdr = req.headers['x-atlas-token'];
    if (typeof hdr === 'string' && hdr.trim()) return hdr.trim();
    if (allowQuery && url) {
      const q = url.searchParams.get('token');
      if (q) return q;
    }
    return '';
  }

  /** Identify the caller of an HTTP request after Host/Origin/forwarding checks. */
  function identifyRequest(req, url, allowQueryToken = false) {
    const check = checkOriginAndHost(req, { allowedHosts, allowedOrigins });
    if (!check.ok) return { ok: false, status: check.status, error: check.error };
    const rawToken = extractTokenFromReq(req, url, allowQueryToken);
    if (rawToken) {
      const auth = authenticateToken(rawToken);
      if (!auth) return { ok: false, status: 401, error: 'Invalid token' };
      return { ok: true, actor: { id: auth.id, role: auth.role }, forwarded: check.forwarded };
    }
    if (check.forwarded) {
      // A request with any forwarding header is NEVER the owner.
      return { ok: true, actor: { id: '', role: 'anonymous' }, forwarded: true };
    }
    return { ok: true, actor: { id: 'owner', role: 'owner' }, forwarded: false };
  }

  // ------------------------------------------------------------------ rate limiting

  function allowRate(key, capacity, perSec) {
    const t = now();
    let b = rateBuckets.get(key);
    if (!b) {
      if (rateBuckets.size >= MAX_RATE_BUCKETS) {
        // Evict oldest buckets so arbitrary caller keys never leak memory.
        const cutoff = t - 60_000;
        for (const [k, v] of rateBuckets) {
          if (v.at < cutoff) rateBuckets.delete(k);
        }
        if (rateBuckets.size >= MAX_RATE_BUCKETS) {
          const firstKey = rateBuckets.keys().next().value;
          if (firstKey !== undefined) rateBuckets.delete(firstKey);
        }
      }
      b = { tokens: capacity, at: t };
      rateBuckets.set(key, b);
    } else {
      const dt = Math.max(0, (t - b.at) / 1000);
      b.tokens = Math.min(capacity, b.tokens + dt * perSec);
      b.at = t;
    }
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }

  // ------------------------------------------------------------------ SSE broadcasting

  function broadcast(eventName, payload) {
    // Track monotonic sequence numbers for non-presence events so sleeping phones can catch up cleanly.
    let idLine = '';
    if (eventName !== 'presence' && eventName !== 'hello' && eventName !== 'missed') {
      const seq = ++eventSeq;
      eventLog.push({ seq, type: eventName, data: payload, at: now() });
      if (eventLog.length > MAX_EVENT_LOG) eventLog.splice(0, eventLog.length - MAX_EVENT_LOG);
      idLine = `id: ${seq}\n`;
    }
    if (!sseClients.size) return 0;
    const msg = `${idLine}event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    const bytes = Buffer.byteLength(msg, 'utf8');
    for (const client of sseClients) {
      const res = client.res;
      if (res.destroyed || res.writableEnded) {
        detachClient(client);
        continue;
      }
      try {
        res.write(msg);
        sseBytesSent += bytes;
        if (client.onBytes) client.onBytes(bytes);
      } catch {
        detachClient(client);
      }
    }
    return bytes;
  }

  /**
   * Phone-first catch-up: return at most 50 missed events after `afterSeq`, plus the exact count
   * of any remaining skipped events (`more`) and the current `seq`.
   */
  function missed(afterSeq = 0, limit = MAX_MISSED_ITEMS, filterType = '') {
    const after = Number.isFinite(Number(afterSeq)) ? Math.max(0, Math.floor(Number(afterSeq))) : 0;
    const cap = Math.max(1, Math.min(MAX_MISSED_ITEMS, Number.isFinite(Number(limit)) ? Math.floor(Number(limit)) : MAX_MISSED_ITEMS));
    if (after >= eventSeq) {
      return { seq: eventSeq, items: [], more: 0, total: 0 };
    }
    const matching = [];
    for (let i = 0; i < eventLog.length; ++i) {
      const ev = eventLog[i];
      if (ev.seq <= after) continue;
      if (filterType && ev.type !== filterType) continue;
      matching.push(ev);
    }
    const total = filterType ? matching.length : Math.max(matching.length, eventSeq - after);
    const items = matching.length > cap ? matching.slice(matching.length - cap) : matching;
    const more = Math.max(0, total - items.length);
    return { seq: eventSeq, items, more, total };
  }

  function detachClient(client) {
    if (!sseClients.delete(client)) return;
    const whos = connToWho.get(client.connId);
    if (whos) {
      connToWho.delete(client.connId);
      for (const who of whos) {
        // Clear ephemeral presence if no other live SSE connection owns this person.
        let stillConnected = false;
        for (const set of connToWho.values()) {
          if (set.has(who)) { stillConnected = true; break; }
        }
        if (!stillConnected && presenceMap.has(who)) clearPresence(who);
      }
    }
  }

  function attachSse(res, actor, connId) {
    if (sseClients.size >= MAX_SSE_CLIENTS) return null;
    const cid = connId || nextId('sse');
    const client = { res, who: actor.id || '', connId: cid };
    sseClients.add(client);
    if (actor.id) {
      let set = connToWho.get(cid);
      if (!set) { set = new Set(); connToWho.set(cid, set); }
      set.add(actor.id);
    }
    const onClose = () => detachClient(client);
    res.once('close', onClose);
    res.once('error', onClose);
    return client;
  }

  // ------------------------------------------------------------------ people & invitations

  function publicPerson(p) {
    const out = { id: p.id, name: p.name, kind: p.kind };
    if (p.color) out.color = p.color;
    return out;
  }

  function people() {
    const out = [];
    for (const p of peopleMap.values()) out.push(publicPerson(p));
    return out;
  }

  function createInvite(by, input = {}) {
    if (!can(by, 'invite')) return { ok: false, status: 403, error: 'Forbidden' };
    if (peopleMap.size >= MAX_PEOPLE) return { ok: false, status: 429, error: 'People limit reached' };
    const name = cleanName(input.name);
    if (!name) return { ok: false, status: 400, error: 'Invalid name' };
    const role = input.role === 'editor' ? 'editor' : input.role === 'guest' ? 'guest' : null;
    if (!role) return { ok: false, status: 400, error: 'Role must be editor or guest' };
    const id = input.id && isSafeId(input.id) ? cleanName(input.id) : nextId('u');
    if (!id || id === 'owner') return { ok: false, status: 400, error: 'Invalid person id' };
    const color = cleanColor(input.color) || colorFor(id);
    const token = crypto.randomBytes(32).toString('base64url');
    const hashBuf = crypto.createHash('sha256').update(token, 'utf8').digest();
    const record = { id, name, kind: 'person', color, role, explicitName: true };
    peopleMap.set(id, record);
    setTokenHash(id, role, hashBuf);
    appendLog({ t: 'person', person: record, tokenHash: hashBuf.toString('hex') });
    const pub = publicPerson(record);
    broadcast('people', { action: 'join', person: pub });
    return { ok: true, status: 201, person: pub, role, token };
  }

  function revokePerson(by, targetId) {
    if (!can(by, 'invite')) return { ok: false, status: 403, error: 'Forbidden' };
    if (!isSafeId(targetId) || targetId === 'owner' || !peopleMap.has(targetId)) {
      return { ok: false, status: 404, error: 'Person not found' };
    }
    removeToken(targetId);
    peopleMap.delete(targetId);
    clearPresence(targetId);
    appendLog({ t: 'revoke', id: targetId });
    broadcast('people', { action: 'leave', id: targetId });
    return { ok: true, status: 200, id: targetId };
  }

  function upsertPerson(by, input = {}) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') return { ok: false, status: 401, error: 'Unauthorized' };
    const name = cleanName(input.name);
    if (!name) return { ok: false, status: 400, error: 'Invalid name' };
    const targetId = input.id ? cleanName(input.id) : actor.id;
    if (!targetId) return { ok: false, status: 400, error: 'Invalid person id' };
    if (targetId !== actor.id && !can(actor, 'invite')) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    const existing = peopleMap.get(targetId);
    if (!existing && peopleMap.size >= MAX_PEOPLE) {
      return { ok: false, status: 429, error: 'People limit reached' };
    }
    const kind = input.kind === 'agent' ? 'agent' : (existing ? existing.kind : 'person');
    const role = existing ? existing.role : (kind === 'agent' ? 'editor' : actor.role);
    const color = cleanColor(input.color) || (existing ? existing.color : colorFor(targetId));
    const rec = { id: targetId, name, kind, color, role, explicitName: true };
    peopleMap.set(targetId, rec);
    appendLog({ t: 'person', person: rec });
    const pub = publicPerson(rec);
    broadcast('people', { action: 'update', person: pub });
    return { ok: true, status: 200, person: pub };
  }

  /** Ensure a worker/agent exists in peopleMap; never overwrite an explicit name with a branch fallback. */
  function ensureWorker(who, kind, branchName, explicitName) {
    const existing = peopleMap.get(who);
    if (existing) {
      if (explicitName && existing.name !== explicitName) {
        existing.name = explicitName;
        existing.explicitName = true;
        appendLog({ t: 'person', person: existing });
        broadcast('people', { action: 'update', person: publicPerson(existing) });
      }
      return existing;
    }
    if (peopleMap.size >= MAX_PEOPLE) return null;
    const rec = {
      id: who,
      name: explicitName || branchName || who,
      kind: kind === 'agent' ? 'agent' : 'person',
      color: colorFor(who),
      role: kind === 'agent' ? 'editor' : 'guest',
      explicitName: !!explicitName,
    };
    peopleMap.set(who, rec);
    appendLog({ t: 'person', person: rec });
    broadcast('people', { action: 'join', person: publicPerson(rec) });
    return rec;
  }

  // ------------------------------------------------------------------ doing & news coalescing

  /** Verify a relative file string stays strictly inside the repository (never reads or names outside). */
  function isSafeRepoFile(rawFile) {
    if (typeof rawFile !== 'string' || !rawFile || rawFile.length > 512) return '';
    if (/[\x00-\x1f\x7f\\]/.test(rawFile)) return '';
    if (path.isAbsolute(rawFile) || /^[a-zA-Z]:/.test(rawFile)) return '';
    const parts = rawFile.replace(/^\.\/+/, '').split('/');
    if (!parts.length || parts.some(p => !p || p === '.' || p === '..')) return '';
    const clean = parts.join('/');
    if (!isSafeId(clean)) return '';
    const realRoot = index.realRoot || index.root;
    const resolved = path.resolve(realRoot, clean);
    if (resolved !== realRoot && !resolved.startsWith(realRoot + path.sep)) return '';
    try {
      const real = fs.realpathSync(resolved);
      if (real !== realRoot && !real.startsWith(realRoot + path.sep)) return '';
    } catch {
      return '';
    }
    return clean;
  }

  /** Resolve a target id from explicit id, relative file path, or command name, verifying existence. */
  function resolveExistingNodeId(input) {
    if (!input || typeof input !== 'object') return '';
    if (typeof input.id === 'string' && isSafeId(input.id) && index.nodes.has(input.id)) {
      return input.id;
    }
    if (typeof input.file === 'string') {
      const clean = isSafeRepoFile(input.file);
      if (clean) {
        const fid = 'f:' + clean;
        if (index.nodes.has(fid)) return fid;
      }
    }
    if (typeof input.command === 'string' && index.commandToId) {
      const cid = index.commandToId.get(input.command);
      if (cid && index.nodes.has(cid)) return cid;
    }
    return '';
  }

  /** Insert or join a Doing entry into newsList (newest first; join same who+id+verb within 30 s). */
  function insertNews(doing) {
    for (let i = 0; i < newsList.length; ++i) {
      const cur = newsList[i];
      if (cur.who === doing.who && cur.id === doing.id && cur.verb === doing.verb) {
        if (Math.abs(doing.at - cur.at) <= JOIN_WINDOW_MS) {
          cur.at = Math.max(cur.at, doing.at);
          if (doing.what) cur.what = doing.what;
          if (doing.until !== undefined) cur.until = doing.until;
          if (doing.branch) cur.branch = doing.branch;
          if (doing.from !== undefined) {
            cur.from = cur.from !== undefined ? Math.min(cur.from, doing.from) : doing.from;
          }
          if (doing.to !== undefined) {
            cur.to = cur.to !== undefined ? Math.max(cur.to, doing.to) : doing.to;
          }
          // Keep newest-first order.
          if (i > 0) {
            newsList.splice(i, 1);
            newsList.unshift(cur);
          }
          return { doing: cur, joined: true };
        }
        break; // Most recent match for this (who, id, verb) is outside 30 s window.
      }
    }
    newsList.unshift(doing);
    // Keep strictly newest-first even if an older timestamp arrives out of order.
    let k = 0;
    while (k + 1 < newsList.length && newsList[k].at < newsList[k + 1].at) {
      const tmp = newsList[k];
      newsList[k] = newsList[k + 1];
      newsList[k + 1] = tmp;
      ++k;
    }
    if (newsList.length > MAX_NEWS) newsList.length = MAX_NEWS;
    return { doing, joined: false };
  }

  function recordDoing(by, input = {}, internalOpts = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'doing')) return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    const id = resolveExistingNodeId(input);
    if (!id) return { ok: false, status: 400, error: 'Unknown target id' };

    const verb = typeof input.verb === 'string' ? input.verb : '';
    if (!VERB_SET.has(verb)) return { ok: false, status: 400, error: 'Invalid verb' };

    // Only owner may report activity on behalf of a named agent worker; editors report as themselves.
    let who = actor.id;
    let kind = input.kind === 'agent' ? 'agent' : 'person';
    if (actor.role === 'owner' && input.who) {
      const cleanedWho = cleanName(input.who);
      if (!cleanedWho) return { ok: false, status: 400, error: 'Invalid who' };
      who = cleanedWho;
      if (input.kind === undefined) kind = 'agent';
    } else if (actor.role !== 'owner') {
      kind = peopleMap.get(actor.id)?.kind || 'person';
    }

    if (!internalOpts.skipRate && !allowRate('doing:' + who, 20, 10)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }

    const what = cleanName(typeof input.what === 'string' ? input.what : '', MAX_WHAT_LEN);
    const at = Number.isFinite(input.at) && input.at > 0 ? Math.floor(input.at) : now();
    const branch = input.branch ? cleanName(input.branch) : undefined;
    const doing = { who, kind, id, verb, what, at };
    if (Number.isFinite(input.until) && input.until >= at) doing.until = Math.floor(input.until);
    if (Number.isInteger(input.from) && input.from >= 0) {
      doing.from = input.from;
      const toVal = Number.isInteger(input.to) && input.to >= input.from ? input.to : input.from;
      doing.to = toVal;
    }
    if (branch) doing.branch = branch;

    // If a worker reports a better explicit name for an active worktree branch, upgrade that branch's label.
    if (branch && !internalOpts.fromWorktree) {
      const wtWorker = peopleMap.get('wt:' + branch);
      if (wtWorker && !wtWorker.explicitName && who !== wtWorker.id) {
        wtWorker.name = who;
        wtWorker.explicitName = true;
        appendLog({ t: 'person', person: wtWorker });
        broadcast('people', { action: 'update', person: publicPerson(wtWorker) });
      }
    }
    if (who !== 'owner') {
      ensureWorker(who, kind, branch || who, internalOpts.fromWorktree ? '' : who);
    }

    const res = insertNews(doing);
    appendLog({ t: 'doing', doing: res.doing });
    broadcast('doing', res.doing);
    if (onLiveHeat) {
      const heat = verb === 'edit' || verb === 'failed' ? 1 : verb === 'test' || verb === 'run' ? 0.75 : 0.45;
      onLiveHeat({ id, heat, what: `${who}: ${verb}${what ? ' ' + what : ''}`.slice(0, 120) });
    }
    return { ok: true, status: 200, doing: res.doing, joined: res.joined };
  }

  function news(since) {
    if (since === undefined || since === null || since === '') return newsList.slice();
    const cutoff = Number(since);
    if (!Number.isFinite(cutoff)) return newsList.slice();
    return newsList.filter(item => item.at >= cutoff);
  }

  // ------------------------------------------------------------------ presence (ephemeral, <= 10/s)

  function flushPresence(force = false) {
    if (presenceTimer) { clearTimeout(presenceTimer); presenceTimer = null; }
    if (!dirtyPresence.size && !leftPresence.size) return false;
    const t = now();
    if (!force && t - lastPresenceFlushAt < PRESENCE_FLUSH_MS) {
      schedulePresenceFlush();
      return false;
    }
    const items = [];
    for (const who of dirtyPresence) {
      const p = presenceMap.get(who);
      if (p) items.push(p);
    }
    const left = [...leftPresence];
    dirtyPresence.clear();
    leftPresence.clear();
    lastPresenceFlushAt = t;
    ++presenceFlushes;
    const payload = left.length ? { items, left } : { items };
    broadcast('presence', payload);
    return true;
  }

  function schedulePresenceFlush() {
    if (closed || presenceTimer) return;
    const wait = Math.max(1, PRESENCE_FLUSH_MS - Math.max(0, now() - lastPresenceFlushAt));
    presenceTimer = setTimeout(() => {
      presenceTimer = null;
      if (!closed) flushPresence(true);
    }, wait);
    presenceTimer.unref();
  }

  function setPresence(by, input = {}, connId) {
    const actor = resolveActor(by);
    if (!can(actor, 'presence')) return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    const who = actor.id;
    if (!who) return { ok: false, status: 401, error: 'Unauthorized' };

    if (input && input.leave === true) {
      clearPresence(who);
      return { ok: true, status: 200, left: true };
    }

    // Inbound limit: at most 10 presence updates a second per person.
    if (!allowRate('presence:' + who, PRESENCE_RATE_PER_SEC, PRESENCE_RATE_PER_SEC)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }

    const p = { who, at: now() };
    if (input.view !== undefined && input.view !== null) {
      if (typeof input.view !== 'object' || !isSafeId(input.view.id) || !index.nodes.has(input.view.id)) {
        return { ok: false, status: 400, error: 'Unknown view id' };
      }
      const cover = Number(input.view.cover);
      if (!Number.isFinite(cover)) return { ok: false, status: 400, error: 'Invalid view cover' };
      p.view = { id: input.view.id, cover: round4(clamp01(cover)) };
    }
    if (input.locked !== undefined && input.locked !== null && input.locked !== '') {
      if (!isSafeId(input.locked) || !index.nodes.has(input.locked)) {
        return { ok: false, status: 400, error: 'Unknown locked id' };
      }
      p.locked = input.locked;
    }
    if (input.point !== undefined && input.point !== null) {
      if (typeof input.point !== 'object' || !isSafeId(input.point.id) || !index.nodes.has(input.point.id)) {
        return { ok: false, status: 400, error: 'Unknown point id' };
      }
      const x = Number(input.point.x);
      const y = Number(input.point.y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) {
        return { ok: false, status: 400, error: 'Point coordinates must be 0..1' };
      }
      p.point = { id: input.point.id, x: round4(x), y: round4(y) };
    }

    presenceMap.set(who, p);
    leftPresence.delete(who);
    dirtyPresence.add(who);
    if (connId) {
      let set = connToWho.get(connId);
      if (!set) { set = new Set(); connToWho.set(connId, set); }
      set.add(who);
    }

    // Coalesce and emit at most 10 times a second.
    if (now() - lastPresenceFlushAt >= PRESENCE_FLUSH_MS) flushPresence(true);
    else schedulePresenceFlush();

    return { ok: true, status: 200, presence: p };
  }

  function clearPresence(who) {
    if (!presenceMap.delete(who)) return;
    dirtyPresence.delete(who);
    leftPresence.add(who);
    if (now() - lastPresenceFlushAt >= PRESENCE_FLUSH_MS) flushPresence(true);
    else schedulePresenceFlush();
  }

  function presence() {
    const cutoff = now() - presenceTtlMs;
    const out = [];
    for (const [who, p] of presenceMap) {
      if (p.at < cutoff) {
        presenceMap.delete(who);
        continue;
      }
      out.push(p);
    }
    return out;
  }

  // ------------------------------------------------------------------ notes, threads, reviews, proposals

  function resolveMentions(text) {
    const handles = extractMentions(text);
    const resolved = [];
    for (const h of handles) {
      const lower = h.toLowerCase();
      for (const p of peopleMap.values()) {
        if (p.id.toLowerCase() === lower || p.name.toLowerCase() === lower) {
          resolved.push(p.id);
          break;
        }
      }
    }
    return resolved;
  }

  function addNote(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'note')) return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    if (!allowRate('note:' + actor.id, 15, 5)) return { ok: false, status: 429, error: 'Rate limit exceeded' };
    if (notesMap.size >= MAX_NOTES) return { ok: false, status: 429, error: 'Notes limit reached' };

    let parent = null;
    if (input.parent_id !== undefined && input.parent_id !== null && input.parent_id !== '') {
      if (!isSafeId(input.parent_id) || !notesMap.has(input.parent_id)) {
        return { ok: false, status: 400, error: 'Unknown parent_id' };
      }
      parent = notesMap.get(input.parent_id);
      if (parent.deleted_at) return { ok: false, status: 400, error: 'Parent note was deleted' };
    }

    const on = input.on ? String(input.on) : (parent ? parent.on : '');
    if (!isSafeId(on) || !index.nodes.has(on)) {
      return { ok: false, status: 400, error: 'Unknown target id' };
    }

    const text = cleanText(input.text, MAX_BODY_BYTES);
    if (!text) return { ok: false, status: 400, error: 'Empty note text' };

    let changeIds;
    if (input.change_ids !== undefined) {
      if (!Array.isArray(input.change_ids) || input.change_ids.length > 32) {
        return { ok: false, status: 400, error: 'Invalid change_ids' };
      }
      changeIds = [];
      for (const cid of input.change_ids) {
        if (!isSafeId(cid) || !proposalsMap.has(cid)) {
          return { ok: false, status: 400, error: 'Unknown change_id' };
        }
        changeIds.push(cid);
      }
    }

    const id = nextId('n');
    const thread_id = parent ? (parent.thread_id || parent.id) : id;
    /** @type {any} */
    const note = {
      id,
      on,
      thread_id,
      by: actor.id,
      text,
      created_at: new Date(now()).toISOString(),
    };
    if (parent) note.parent_id = parent.id;
    if (typeof input.quote === 'string' && input.quote.length) {
      const q = cleanSourceText(input.quote, MAX_QUOTE_BYTES);
      if (q) note.quote = q;
    }
    if (Number.isInteger(input.block) && input.block >= 0) note.block = input.block;
    if (Number.isInteger(input.offset) && input.offset >= 0) note.offset = input.offset;
    if (changeIds && changeIds.length) note.change_ids = changeIds;

    notesMap.set(id, note);
    recordAncestors(id, on);
    appendLog({ t: 'note', note });
    const mentions = resolveMentions(text);
    broadcast('note', { action: 'add', note, ...(mentions.length ? { mentions } : {}) });
    return { ok: true, status: 201, note, mentions };
  }

  function resolveNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') return { ok: false, status: 401, error: 'Unauthorized' };
    if (!isSafeId(noteId) || !notesMap.has(noteId)) return { ok: false, status: 404, error: 'Note not found' };
    if (!can(actor, 'note.resolve', noteId)) return { ok: false, status: 403, error: 'Forbidden' };
    const note = notesMap.get(noteId);
    if (note.deleted_at) return { ok: false, status: 404, error: 'Note deleted' };
    note.resolved_at = new Date(now()).toISOString();
    appendLog({ t: 'note.patch', id: noteId, patch: { resolved_at: note.resolved_at } });
    broadcast('note', { action: 'resolve', note });
    return { ok: true, status: 200, note };
  }

  function reopenNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') return { ok: false, status: 401, error: 'Unauthorized' };
    if (!isSafeId(noteId) || !notesMap.has(noteId)) return { ok: false, status: 404, error: 'Note not found' };
    if (!can(actor, 'note.reopen', noteId)) return { ok: false, status: 403, error: 'Forbidden' };
    const note = notesMap.get(noteId);
    if (note.deleted_at) return { ok: false, status: 404, error: 'Note deleted' };
    delete note.resolved_at;
    appendLog({ t: 'note.patch', id: noteId, patch: { resolved_at: null } });
    broadcast('note', { action: 'reopen', note });
    return { ok: true, status: 200, note };
  }

  function deleteNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') return { ok: false, status: 401, error: 'Unauthorized' };
    if (!isSafeId(noteId) || !notesMap.has(noteId)) return { ok: false, status: 404, error: 'Note not found' };
    if (!can(actor, 'note.delete', noteId)) return { ok: false, status: 403, error: 'Forbidden' };
    const note = notesMap.get(noteId);
    note.deleted_at = new Date(now()).toISOString();
    note.text = '';
    delete note.quote;
    appendLog({ t: 'note.patch', id: noteId, patch: { deleted_at: note.deleted_at } });
    broadcast('note', { action: 'delete', id: noteId, deleted_at: note.deleted_at });
    return { ok: true, status: 200, note };
  }

  function notes(onId, listOpts = {}) {
    const includeDeleted = !!listOpts.includeDeleted;
    const out = [];
    for (const n of notesMap.values()) {
      if (!includeDeleted && n.deleted_at) continue;
      if (onId && n.on !== onId) continue;
      out.push(n);
    }
    return out;
  }

  /**
   * Propose a text change step { author, text, hash, seq } on an existing node id.
   * Never writes any repository file by itself.
   */
  function propose(by, id, rawText) {
    const actor = resolveActor(by);
    if (!can(actor, 'propose')) return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    if (!isSafeId(id) || !index.nodes.has(id)) return { ok: false, status: 400, error: 'Unknown target id' };
    if (proposalsMap.size >= MAX_PROPOSALS) return { ok: false, status: 429, error: 'Proposal limit reached' };
    if (typeof rawText !== 'string') return { ok: false, status: 400, error: 'Text must be a string' };

    const text = cleanSourceText(rawText, MAX_BODY_BYTES);
    const seq = (proposalSeq.get(id) || 0) + 1;
    proposalSeq.set(id, seq);
    const hash = crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
    const step = {
      id: nextId('c'),
      on: id,
      author: actor.id,
      text,
      hash,
      seq,
      status: 'pending',
      created_at: new Date(now()).toISOString(),
    };
    proposalsMap.set(step.id, step);
    appendLog({ t: 'proposal', proposal: step });
    broadcast('proposal', step);
    return { ok: true, status: 201, proposal: step };
  }

  function proposals(onId) {
    const out = [];
    for (const p of proposalsMap.values()) {
      if (onId && p.on !== onId) continue;
      out.push(p);
    }
    return out;
  }

  /**
   * Record a Tiny Little Office v2 Review row (accept / reject / comment) on a proposed change.
   * Links a Note row via change_ids; never writes any repository file.
   */
  function review(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'review')) return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    const changeId = typeof input.change_id === 'string' ? input.change_id : '';
    if (!isSafeId(changeId) || !proposalsMap.has(changeId)) {
      return { ok: false, status: 404, error: 'Proposal not found' };
    }
    const prop = proposalsMap.get(changeId);
    if (reviewsMap.size >= MAX_REVIEWS) return { ok: false, status: 429, error: 'Review limit reached' };

    const verdict = input.verdict === 'accept' || input.verdict === 'reject' || input.verdict === 'comment'
      ? input.verdict : null;
    if (!verdict) return { ok: false, status: 400, error: 'Invalid verdict' };

    const text = cleanText(typeof input.text === 'string' && input.text.trim() ? input.text : verdict, MAX_BODY_BYTES);
    if (verdict === 'accept') prop.status = 'accepted';
    else if (verdict === 'reject') prop.status = 'rejected';

    const revRow = {
      id: nextId('r'),
      on: prop.on,
      change_id: changeId,
      by: actor.id,
      verdict,
      text,
      created_at: new Date(now()).toISOString(),
    };
    reviewsMap.set(revRow.id, revRow);
    appendLog({ t: 'review', review: revRow });

    // Create a matching Note row so the map and thread UI show the review directly.
    const noteRes = addNote(actor, { on: prop.on, text: `[${verdict}] ${text}`, change_ids: [changeId] });
    broadcast('review', { review: revRow, proposal: prop, note: noteRes.ok ? noteRes.note : null });
    return { ok: true, status: 201, review: revRow, proposal: prop, note: noteRes.ok ? noteRes.note : null };
  }

  function reviews(changeId) {
    const out = [];
    for (const r of reviewsMap.values()) {
      if (changeId && r.change_id !== changeId) continue;
      out.push(r);
    }
    return out;
  }

  // ------------------------------------------------------------------ note re-anchoring across edits

  function collectFileSymbols(node, out = []) {
    for (const c of node.children) {
      if (c.isGroup) collectFileSymbols(c, out);
      else out.push(c);
    }
    return out;
  }

  function recordAncestors(noteId, nodeId) {
    const chain = [];
    let cur = index.nodes.get(nodeId);
    let guard = 0;
    while (cur && cur.parent && ++guard <= 64) {
      cur = cur.parent;
      if (!cur.isGroup) chain.push(cur.id);
    }
    if (chain.length) noteAncestors.set(noteId, chain);
  }

  function findSurvivingParent(nodeId, noteId = '') {
    const existing = index.nodes.get(nodeId);
    if (existing && existing.parent) {
      let p = existing.parent;
      while (p && p.isGroup && p.parent) p = p.parent;
      if (p && index.nodes.has(p.id)) return p.id;
    }
    if (noteId) {
      const saved = noteAncestors.get(noteId);
      if (saved) {
        for (const ancId of saved) {
          if (index.nodes.has(ancId)) return ancId;
        }
      }
    }
    // Derive enclosing target structurally when the node was already removed from index.nodes.
    if (nodeId.startsWith('s:')) {
      const hash = nodeId.indexOf('#');
      if (hash > 2) {
        const fid = 'f:' + nodeId.slice(2, hash);
        if (index.nodes.has(fid)) return fid;
        return findSurvivingParent(fid, noteId);
      }
    }
    if (nodeId.startsWith('f:')) {
      const rel = nodeId.slice(2);
      const dir = path.posix.dirname(rel);
      if (dir && dir !== '.') {
        for (const n of index.nodes.values()) {
          if ((n.kind === 'folder' || n.kind === 'role') && !n.isGroup && n.id.endsWith('/' + dir)) return n.id;
        }
      }
    }
    return index.rootId || 'system';
  }

  /**
   * Re-anchor all active notes attached to `relPath` or its symbols after the file changed.
   * Symbol notes follow by symbol name; quote notes follow nearest their old (block, offset);
   * vanished symbols move to the enclosing file with `moved_from`.
   */
  function onFileUpdated(relPath, providedText) {
    const norm = String(relPath || '').split(path.sep).join('/');
    const fileId = 'f:' + norm;
    const symPrefix = 's:' + norm + '#';
    const fileNode = index.fileNodes.get(norm) || index.nodes.get(fileId);

    // Quick check: do any active notes live on this file or its symbols?
    const affected = [];
    for (const n of notesMap.values()) {
      if (n.deleted_at) continue;
      if (n.on === fileId || n.on.startsWith(symPrefix)) affected.push(n);
    }
    if (!affected.length) return [];

    let text = typeof providedText === 'string' ? providedText : null;
    if (text === null && fileNode) {
      try {
        text = fs.readFileSync(path.join(index.root, norm), 'utf8').replace(/\r\n?/g, '\n');
      } catch {
        text = null;
      }
    } else if (text !== null) {
      text = text.replace(/\r\n?/g, '\n');
    }

    const lines = text !== null ? text.split('\n') : null;
    const fileSyms = fileNode ? collectFileSymbols(fileNode) : [];
    const changed = [];

    for (const note of affected) {
      const patch = {};
      if (note.on.startsWith(symPrefix)) {
        if (index.nodes.has(note.on)) {
          // Exact symbol id survived; update quote within symbol range if present.
          const symNode = index.nodes.get(note.on);
          if (note.quote && lines && symNode) {
            const slice = lines.slice(symNode.startLine, symNode.endLine).join('\n');
            const loc = reanchorQuote(slice, note.quote, note.block ?? 0, note.offset ?? 0);
            if (loc.block !== note.block || loc.offset !== note.offset) {
              note.block = loc.block;
              note.offset = loc.offset;
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          }
        } else {
          // Try matching the symbol by its base name (dropping any ~2 disambiguation suffix).
          const rawSym = note.on.slice(symPrefix.length);
          const baseName = rawSym.replace(/~\d+$/, '');
          const cands = fileSyms.filter(s => s.name === baseName);
          if (cands.length) {
            const targetLine = note.block ?? 0;
            cands.sort((a, b) => Math.abs(a.startLine - targetLine) - Math.abs(b.startLine - targetLine));
            const best = cands[0];
            note.on = best.id;
            patch.on = best.id;
            if (note.quote && lines) {
              const slice = lines.slice(best.startLine, best.endLine).join('\n');
              const loc = reanchorQuote(slice, note.quote, note.block ?? 0, note.offset ?? 0);
              note.block = loc.block;
              note.offset = loc.offset;
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          } else {
            // Symbol disappeared: move note to its enclosing file (or surviving parent) with moved_from.
            const prev = note.on;
            const dest = index.nodes.has(fileId) ? fileId : findSurvivingParent(prev, note.id);
            note.moved_from = prev;
            note.on = dest;
            recordAncestors(note.id, dest);
            patch.moved_from = prev;
            patch.on = dest;
            if (note.quote && text !== null && dest === fileId) {
              const loc = reanchorQuote(text, note.quote, note.block ?? 0, note.offset ?? 0);
              note.block = loc.block;
              note.offset = loc.offset;
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          }
        }
      } else if (note.on === fileId) {
        if (!index.nodes.has(fileId)) {
          const prev = note.on;
          const dest = findSurvivingParent(prev, note.id);
          note.moved_from = prev;
          note.on = dest;
          recordAncestors(note.id, dest);
          patch.moved_from = prev;
          patch.on = dest;
        } else if (note.quote && text !== null) {
          const loc = reanchorQuote(text, note.quote, note.block ?? 0, note.offset ?? 0);
          if (loc.block !== note.block || loc.offset !== note.offset) {
            note.block = loc.block;
            note.offset = loc.offset;
            patch.block = loc.block;
            patch.offset = loc.offset;
          }
        }
      }

      if (Object.keys(patch).length) {
        appendLog({ t: 'note.patch', id: note.id, patch });
        broadcast('note', { action: 'reanchor', note });
        changed.push(note);
      }
    }
    return changed;
  }

  /** Move any notes hanging on a removed node to its surviving container with moved_from. */
  function onNodeRemoved(nodeId) {
    const moved = [];
    for (const note of notesMap.values()) {
      if (note.deleted_at) continue;
      if (note.on === nodeId || (nodeId.startsWith('f:') && note.on.startsWith('s:' + nodeId.slice(2) + '#'))) {
        const prev = note.on;
        const dest = findSurvivingParent(nodeId, note.id);
        note.moved_from = prev;
        note.on = dest;
        recordAncestors(note.id, dest);
        appendLog({ t: 'note.patch', id: note.id, patch: { moved_from: prev, on: dest } });
        broadcast('note', { action: 'reanchor', note });
        moved.push(note);
      }
    }
    return moved;
  }

  // ------------------------------------------------------------------ git worktrees watcher

  async function detectMainBranch(wts) {
    if (detectedMainBranch) return detectedMainBranch;
    try {
      const sym = (await execGit(['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], index.root)).trim();
      if (sym) {
        detectedMainBranch = sym.replace(/^origin\//, '');
        return detectedMainBranch;
      }
    } catch { /* no origin/HEAD */ }
    for (const cand of ['main', 'master']) {
      try {
        await execGit(['rev-parse', '--verify', `refs/heads/${cand}`], index.root);
        detectedMainBranch = cand;
        return detectedMainBranch;
      } catch { /* try next */ }
    }
    if (wts.length && wts[0].branch) {
      detectedMainBranch = wts[0].branch;
      return detectedMainBranch;
    }
    detectedMainBranch = 'HEAD';
    return detectedMainBranch;
  }

  /** Map a worktree-relative path to an existing indexed node id (file or nearest enclosing folder). */
  function resolveWorktreeNodeId(rel) {
    const fid = 'f:' + rel;
    if (index.nodes.has(fid)) return fid;
    let dir = path.posix.dirname(rel);
    while (dir && dir !== '.') {
      for (const n of index.nodes.values()) {
        if (n.kind === 'folder' && !n.isGroup && n.id.endsWith('/' + dir)) return n.id;
      }
      const next = path.posix.dirname(dir);
      if (next === dir) break;
      dir = next;
    }
    return index.rootId || 'system';
  }

  function ensureWorktreeWatch(wtPath) {
    if (!opts.watchWorktrees || closed || wtWatchers.has(wtPath)) return;
    try {
      const w = fs.watch(wtPath, { recursive: true }, () => {
        dirtyWorktrees.add(wtPath);
      });
      w.on('error', () => {});
      wtWatchers.set(wtPath, w);
    } catch { /* recursive fs.watch unavailable; periodic poll still covers it */ }
  }

  /**
   * Poll git worktrees once: inspects branch list, diff --numstat, file mtimes, and (only on change)
   * diff -U0 hunk line ranges. Never reads or transmits file contents.
   * When `onlyDirty` is true and a worktree is watched without changes, skips git subprocesses completely.
   */
  async function pollWorktrees(pollOpts = {}) {
    if (closed || worktreePolling) return worktrees();
    worktreePolling = true;
    try {
      let wtOut;
      try {
        wtOut = await execGit(['worktree', 'list', '--porcelain'], index.root);
      } catch {
        return [];
      }
      const wts = parseWorktreeList(wtOut).filter(w => !w.bare);
      if (!wts.length) return [];
      const mainBranch = await detectMainBranch(wts);
      const seenPaths = new Set();
      const tNow = now();

      for (const wt of wts) {
        if (closed) break;
        seenPaths.add(wt.path);
        ensureWorktreeWatch(wt.path);
        const prev = worktreeCache.get(wt.path);
        if (pollOpts.onlyDirty && prev && wtWatchers.has(wt.path) && !dirtyWorktrees.has(wt.path)) {
          continue;
        }
        dirtyWorktrees.delete(wt.path);
        const branch = wt.branch || path.basename(wt.path) || (wt.head ? wt.head.slice(0, 7) : 'detached');
        const isMain = branch === mainBranch;
        const baseRef = isMain ? 'HEAD' : mainBranch;
        const workerId = 'wt:' + cleanName(branch, MAX_NAME_LEN - 3);

        let numOut = '';
        try {
          numOut = await execGit(['diff', '--numstat', baseRef], wt.path);
        } catch {
          try { numOut = await execGit(['diff', '--numstat', 'HEAD'], wt.path); } catch { continue; }
        }

        const numMap = parseNumstat(numOut);

        // Stat only the changed files (never read file bytes) to detect recent edits and mtime advances.
        /** @type {Map<string, { added: number, deleted: number, mtimeMs: number, ranges: Array<[number, number]> }>} */
        const fileEntries = new Map();
        let anyChanged = !prev || prev.numstatKey !== numOut || prev.branch !== branch;

        for (const [rel, counts] of numMap) {
          let mtimeMs = 0;
          try {
            const st = await fsp.stat(path.join(wt.path, rel));
            mtimeMs = Math.round(st.mtimeMs);
          } catch { /* deleted in worktree */ }
          const prevEntry = prev && prev.files.get(rel);
          if (!prevEntry || prevEntry.mtimeMs !== mtimeMs || prevEntry.added !== counts.added || prevEntry.deleted !== counts.deleted) {
            anyChanged = true;
          }
          fileEntries.set(rel, {
            added: counts.added,
            deleted: counts.deleted,
            mtimeMs,
            ranges: prevEntry ? prevEntry.ranges : [],
          });
        }

        // Only run `git diff -U0` when numstat or mtimes actually changed, keeping steady-state CPU tiny.
        if (anyChanged && fileEntries.size > 0) {
          let diffOut = '';
          try {
            diffOut = await execGit(['diff', '-U0', '--no-color', '--no-ext-diff', baseRef], wt.path);
          } catch {
            try { diffOut = await execGit(['diff', '-U0', '--no-color', '--no-ext-diff', 'HEAD'], wt.path); } catch { diffOut = ''; }
          }
          const rangeMap = parseDiffRanges(diffOut);
          for (const [rel, entry] of fileEntries) {
            entry.ranges = rangeMap.get(rel) || [];
          }
        }

        if (!isMain || fileEntries.size > 0) {
          // Ensure worker exists under branch name without overriding a better explicit name.
          ensureWorker(workerId, 'agent', branch, '');
        }

        // Emit Doing events for files that changed recently and differ from previous poll snapshot.
        for (const [rel, entry] of fileEntries) {
          const prevEntry = prev && prev.files.get(rel);
          const changedNow = !prevEntry
            || prevEntry.mtimeMs !== entry.mtimeMs
            || prevEntry.added !== entry.added
            || prevEntry.deleted !== entry.deleted;
          const isRecent = entry.mtimeMs === 0 || (tNow - entry.mtimeMs) <= RECENT_WORKTREE_MS;
          if (!changedNow || !isRecent) continue;

          const nodeId = resolveWorktreeNodeId(rel);
          let from, to;
          if (entry.ranges.length) {
            from = entry.ranges[0][0];
            to = entry.ranges[entry.ranges.length - 1][1];
            for (const [a, b] of entry.ranges) {
              if (a < from) from = a;
              if (b > to) to = b;
            }
          }
          const what = `+${entry.added} -${entry.deleted} (${branch})`;
          recordDoing({ id: 'owner', role: 'owner' }, {
            who: workerId,
            kind: 'agent',
            id: nodeId,
            verb: 'edit',
            what,
            at: entry.mtimeMs > 0 ? entry.mtimeMs : tNow,
            ...(from !== undefined ? { from, to } : {}),
            branch,
          }, { fromWorktree: true, skipRate: true });
        }

        worktreeCache.set(wt.path, { branch, workerId, isMain, numstatKey: numOut, files: fileEntries });
      }

      for (const oldPath of [...worktreeCache.keys()]) {
        if (!seenPaths.has(oldPath)) {
          worktreeCache.delete(oldPath);
          const w = wtWatchers.get(oldPath);
          if (w) { try { w.close(); } catch {} wtWatchers.delete(oldPath); }
        }
      }
      return worktrees();
    } finally {
      worktreePolling = false;
    }
  }

  function worktrees() {
    const out = [];
    for (const [wtPath, info] of worktreeCache) {
      const files = [];
      for (const [rel, f] of info.files) {
        files.push({ file: rel, added: f.added, deleted: f.deleted, mtimeMs: f.mtimeMs, ranges: f.ranges });
      }
      out.push({
        worker: info.workerId,
        name: peopleMap.get(info.workerId)?.name || info.branch,
        branch: info.branch,
        main: info.isMain,
        path: path.basename(wtPath),
        files,
      });
    }
    return out;
  }

  if (opts.watchWorktrees) {
    const pollMs = Math.max(1000, opts.worktreePollMs ?? DEFAULT_WORKTREE_POLL_MS);
    let sweepTick = 0;
    // Delay first automatic poll slightly so short-lived test servers shut down cleanly.
    worktreeTimer = setTimeout(() => {
      if (closed) return;
      pollWorktrees().catch(() => {});
      worktreeTimer = setInterval(() => {
        if (closed) return;
        // Fast dirty-only poll on most ticks, full reconciliation every 4th tick (~60 s).
        pollWorktrees({ onlyDirty: (++sweepTick % 4) !== 0 }).catch(() => {});
      }, pollMs);
      worktreeTimer.unref();
    }, 250);
    worktreeTimer.unref();
  }

  // ------------------------------------------------------------------ HTTP route handling

  let lastRejectedBytesRead = 0;

  function readJsonBody(req, res, cancelled, corsHeaders) {
    return new Promise(resolve => {
      const rejectTooBig = (bytesReadSoFar) => {
        lastRejectedBytesRead = bytesReadSoFar;
        const body = Buffer.from(JSON.stringify({ error: 'Payload too large' }), 'utf8');
        if (!res.destroyed && !res.writableEnded) {
          res.writeHead(413, {
            ...corsHeaders(req),
            'Content-Type': 'application/json; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Content-Length': body.length,
            Connection: 'close',
          });
          res.end(body, () => {
            try { req.destroy(); } catch { /* ignore */ }
          });
        } else {
          try { req.destroy(); } catch { /* ignore */ }
        }
      };

      const cl = parseInt(req.headers['content-length'] || '0', 10);
      if (cl > MAX_HTTP_BYTES) {
        // Refuse BEFORE reading the body at all.
        req.pause();
        rejectTooBig(0);
        return resolve({ done: true });
      }
      const chunks = [];
      let total = 0;
      let finished = false;
      const done = val => { if (!finished) { finished = true; resolve(val); } };
      const onData = part => {
        if (finished || cancelled.aborted) return;
        total += part.length;
        if (total > MAX_HTTP_BYTES) {
          req.off('data', onData);
          req.pause();
          rejectTooBig(total);
          return done({ done: true });
        }
        chunks.push(part);
      };
      req.on('data', onData);
      req.on('end', () => {
        if (finished || cancelled.aborted) return done({ done: true });
        const str = Buffer.concat(chunks).toString('utf8');
        if (!str.trim()) return done({ body: {} });
        try {
          const parsed = JSON.parse(str);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return done({ error: 'JSON object required' });
          }
          return done({ body: parsed });
        } catch {
          return done({ error: 'Invalid JSON' });
        }
      });
      req.on('error', () => done({ done: true }));
    });
  }

  function replyJson(req, res, status, obj, corsHeaders) {
    if (res.destroyed || res.writableEnded) return;
    const body = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(status, {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': body.length,
    });
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  }

  function handles(method, pathname) {
    if (pathname === '/atlas/doing'
      || pathname === '/atlas/presence'
      || pathname === '/atlas/notes'
      || pathname.startsWith('/atlas/notes/')
      || pathname === '/atlas/people'
      || pathname.startsWith('/atlas/people/')
      || pathname === '/atlas/news'
      || pathname === '/atlas/missed'
      || pathname === '/atlas/proposals'
      || pathname === '/atlas/reviews'
      || pathname === '/atlas/worktrees') return true;
    if (pathname === '/atlas/live' && (method === 'GET' || method === 'HEAD')) return true;
    return false;
  }

  async function handleHttp(req, res, url, cancelled, { corsHeaders }) {
    const method = req.method;
    const pathname = url.pathname;
    const isSse = pathname === '/atlas/live' && method === 'GET';
    const ident = identifyRequest(req, url, isSse);
    if (!ident.ok) return replyJson(req, res, ident.status, { error: ident.error }, corsHeaders);
    const actor = ident.actor;

    if (isSse) {
      if (!can(actor, 'read')) return replyJson(req, res, 401, { error: 'Unauthorized' }, corsHeaders);
      if (sseClients.size >= MAX_SSE_CLIENTS) return replyJson(req, res, 503, { error: 'Too many connections' }, corsHeaders);
      res.writeHead(200, {
        ...corsHeaders(req),
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Content-Type-Options': 'nosniff',
        'X-Accel-Buffering': 'no',
      });
      attachSse(res, actor, url.searchParams.get('conn') || undefined);
      const hello = `id: ${eventSeq}\nevent: hello\ndata: ${JSON.stringify({ seq: eventSeq, who: actor.id, role: actor.role, people: people(), presence: presence() })}\n\n`;
      res.write(hello);
      sseBytesSent += Buffer.byteLength(hello, 'utf8');
      // Phone-first reconnect: if the client sends Last-Event-ID or ?after=<seq>, send at most 50 missed items + rest count.
      const rawAfter = url.searchParams.get('after') ?? req.headers['last-event-id'];
      if (rawAfter !== undefined && rawAfter !== null && String(rawAfter).trim() !== '') {
        const catchup = missed(Number(rawAfter), MAX_MISSED_ITEMS);
        if (catchup.items.length || catchup.more > 0) {
          const msg = `id: ${catchup.seq}\nevent: missed\ndata: ${JSON.stringify(catchup)}\n\n`;
          res.write(msg);
          sseBytesSent += Buffer.byteLength(msg, 'utf8');
        }
      }
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      if (!can(actor, 'read')) return replyJson(req, res, 401, { error: 'Unauthorized' }, corsHeaders);
      if (pathname === '/atlas/people') return replyJson(req, res, 200, people(), corsHeaders);
      if (pathname === '/atlas/notes') {
        const on = url.searchParams.get('on') || url.searchParams.get('id') || undefined;
        const inc = url.searchParams.get('deleted') === '1';
        return replyJson(req, res, 200, notes(on, { includeDeleted: inc }), corsHeaders);
      }
      if (pathname === '/atlas/missed') {
        const rawAfter = url.searchParams.get('after') ?? req.headers['last-event-id'] ?? '0';
        const limit = url.searchParams.get('limit');
        const type = url.searchParams.get('type') || '';
        return replyJson(req, res, 200, missed(Number(rawAfter), limit ? Number(limit) : MAX_MISSED_ITEMS, type), corsHeaders);
      }
      if (pathname === '/atlas/news') {
        const rawAfter = url.searchParams.get('after');
        if (rawAfter !== null && rawAfter !== '') {
          const limit = url.searchParams.get('limit');
          return replyJson(req, res, 200, missed(Number(rawAfter), limit ? Number(limit) : MAX_MISSED_ITEMS, 'doing'), corsHeaders);
        }
        const since = url.searchParams.get('since');
        return replyJson(req, res, 200, news(since !== null ? Number(since) : undefined), corsHeaders);
      }
      if (pathname === '/atlas/presence') return replyJson(req, res, 200, presence(), corsHeaders);
      if (pathname === '/atlas/proposals') {
        const on = url.searchParams.get('on') || url.searchParams.get('id') || undefined;
        return replyJson(req, res, 200, proposals(on), corsHeaders);
      }
      if (pathname === '/atlas/reviews') {
        const cid = url.searchParams.get('change_id') || undefined;
        return replyJson(req, res, 200, reviews(cid), corsHeaders);
      }
      if (pathname === '/atlas/worktrees') return replyJson(req, res, 200, worktrees(), corsHeaders);
      return replyJson(req, res, 404, { error: 'Not found' }, corsHeaders);
    }

    if (method === 'DELETE') {
      if (pathname === '/atlas/presence') {
        if (!can(actor, 'presence')) return replyJson(req, res, actor.role === 'anonymous' ? 401 : 403, { error: 'Forbidden' }, corsHeaders);
        clearPresence(actor.id);
        return replyJson(req, res, 200, { ok: true }, corsHeaders);
      }
      if (pathname.startsWith('/atlas/notes/')) {
        let nid;
        try { nid = decodeURIComponent(pathname.slice('/atlas/notes/'.length)); } catch { return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders); }
        const r = deleteNote(actor, nid);
        return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
      }
      if (pathname.startsWith('/atlas/people/')) {
        let pid;
        try { pid = decodeURIComponent(pathname.slice('/atlas/people/'.length)); } catch { return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders); }
        const r = revokePerson(actor, pid);
        return replyJson(req, res, r.status, r.ok ? { ok: true, id: r.id } : { error: r.error }, corsHeaders);
      }
      return replyJson(req, res, 405, { error: 'Method not allowed' }, corsHeaders);
    }

    if (method !== 'POST') return replyJson(req, res, 405, { error: 'Method not allowed' }, corsHeaders);

    // Reject non-JSON content types on POST writes (blocks simple HTML form CSRF submissions).
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (ct && !ct.includes('application/json') && !ct.includes('text/plain')) {
      return replyJson(req, res, 415, { error: 'Content-Type must be application/json' }, corsHeaders);
    }

    const parsed = await readJsonBody(req, res, cancelled, corsHeaders);
    if (parsed.done) return;
    if (parsed.error) return replyJson(req, res, 400, { error: parsed.error }, corsHeaders);
    const body = parsed.body;

    if (pathname === '/atlas/doing') {
      const r = recordDoing(actor, body);
      return replyJson(req, res, r.status, r.ok ? { ok: true, doing: r.doing, joined: r.joined } : { error: r.error }, corsHeaders);
    }

    if (pathname === '/atlas/presence') {
      const connId = typeof body.conn === 'string' ? body.conn : undefined;
      const r = setPresence(actor, body, connId);
      return replyJson(req, res, r.status, r.ok ? { ok: true, presence: r.presence || null } : { error: r.error }, corsHeaders);
    }

    if (pathname === '/atlas/people') {
      if (body.action === 'invite') {
        const r = createInvite(actor, body);
        return replyJson(req, res, r.status, r.ok ? { person: r.person, role: r.role, token: r.token } : { error: r.error }, corsHeaders);
      }
      if (body.action === 'revoke') {
        const r = revokePerson(actor, body.id);
        return replyJson(req, res, r.status, r.ok ? { ok: true, id: r.id } : { error: r.error }, corsHeaders);
      }
      const r = upsertPerson(actor, body);
      return replyJson(req, res, r.status, r.ok ? { person: r.person } : { error: r.error }, corsHeaders);
    }

    if (pathname === '/atlas/proposals') {
      const r = propose(actor, body.id || body.on, body.text);
      return replyJson(req, res, r.status, r.ok ? r.proposal : { error: r.error }, corsHeaders);
    }

    if (pathname === '/atlas/reviews') {
      const r = review(actor, body);
      return replyJson(req, res, r.status, r.ok ? { review: r.review, proposal: r.proposal, note: r.note } : { error: r.error }, corsHeaders);
    }

    if (pathname === '/atlas/notes') {
      if (body.action === 'resolve') {
        const r = resolveNote(actor, body.id);
        return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
      }
      if (body.action === 'reopen') {
        const r = reopenNote(actor, body.id);
        return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
      }
      if (body.action === 'delete') {
        const r = deleteNote(actor, body.id);
        return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
      }
      if (body.action === 'propose') {
        const r = propose(actor, body.id || body.on, body.text);
        return replyJson(req, res, r.status, r.ok ? r.proposal : { error: r.error }, corsHeaders);
      }
      if (body.action === 'review') {
        const r = review(actor, body);
        return replyJson(req, res, r.status, r.ok ? { review: r.review, proposal: r.proposal, note: r.note } : { error: r.error }, corsHeaders);
      }
      const r = addNote(actor, body);
      return replyJson(req, res, r.status, r.ok ? { note: r.note, mentions: r.mentions } : { error: r.error }, corsHeaders);
    }

    if (pathname.startsWith('/atlas/notes/')) {
      const rest = pathname.slice('/atlas/notes/'.length);
      const slash = rest.lastIndexOf('/');
      if (slash > 0) {
        let nid;
        try { nid = decodeURIComponent(rest.slice(0, slash)); } catch { return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders); }
        const sub = rest.slice(slash + 1);
        if (sub === 'resolve') {
          const r = resolveNote(actor, nid);
          return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
        }
        if (sub === 'reopen') {
          const r = reopenNote(actor, nid);
          return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
        }
        if (sub === 'delete') {
          const r = deleteNote(actor, nid);
          return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
        }
      }
    }

    return replyJson(req, res, 404, { error: 'Not found' }, corsHeaders);
  }

  // Keepalive for /atlas/live SSE clients; unref so it never blocks shutdown.
  const keepalive = setInterval(() => {
    for (const client of sseClients) {
      const res = client.res;
      if (res.destroyed || res.writableEnded) { detachClient(client); continue; }
      try { res.write(': ping\n\n'); } catch { detachClient(client); }
    }
  }, 25_000);
  keepalive.unref();

  function stats() {
    return {
      sseClients: sseClients.size,
      people: peopleMap.size,
      tokens: tokenEntries.length,
      presence: presenceMap.size,
      news: newsList.length,
      notes: notesMap.size,
      proposals: proposalsMap.size,
      reviews: reviewsMap.size,
      rateBuckets: rateBuckets.size,
      worktrees: worktreeCache.size,
      wtWatchers: wtWatchers.size,
      eventSeq,
      sseBytesSent,
      presenceFlushes,
      lastRejectedBytesRead,
    };
  }

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(keepalive);
    if (presenceTimer) { clearTimeout(presenceTimer); presenceTimer = null; }
    if (worktreeTimer) { clearTimeout(worktreeTimer); clearInterval(worktreeTimer); worktreeTimer = null; }
    for (const w of wtWatchers.values()) { try { w.close(); } catch { /* ignore */ } }
    wtWatchers.clear();
    dirtyWorktrees.clear();
    for (const client of [...sseClients]) {
      try { client.res.end(); } catch { /* ignore */ }
      detachClient(client);
    }
    sseClients.clear();
    connToWho.clear();
  }

  loadLog();

  return {
    logPath,
    can,
    authenticateToken,
    identifyRequest,
    createInvite,
    revokePerson,
    upsertPerson,
    people,
    recordDoing,
    news,
    missed,
    get seq() { return eventSeq; },
    setPresence,
    clearPresence,
    flushPresence,
    presence,
    addNote,
    resolveNote,
    reopenNote,
    deleteNote,
    notes,
    propose,
    proposals,
    review,
    reviews,
    onFileUpdated,
    onNodeRemoved,
    pollWorktrees,
    worktrees,
    broadcast,
    attachSse,
    handles,
    handleHttp,
    stats,
    close,
  };
}
