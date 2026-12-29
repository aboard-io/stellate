// Live collaboration, agent activity, presence, typing, chat, worktrees, notes, reviews,
// WebSocket (/atlas/ws), and permissions for the live atlas (docs/ZUI.md §9 & §13, ZUI-LIVE.md).
// Persists via tools/atlas/store.mjs (.atlas/atlas.sqlite or in-memory twin); zero SQL here.
// Presence, cursors, and typing are strictly ephemeral and NEVER written to the store.
// MIT
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { openStore } from './store.mjs';
import { parseAnswers } from './answers.mjs';
import {
  acceptUpgrade,
  attachWebSocket,
  isValidWsKey,
  rejectUpgrade,
  MAX_WS_BYTES,
  DEFAULT_MAX_QUEUE_BYTES,
} from './ws.mjs';
import { refuseBody, slowWatch } from './linger.mjs';
import { createScanner } from './running.mjs';
import { createSignals } from './signals.mjs';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */
/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */
/** @typedef {(req: Req) => import('node:http').OutgoingHttpHeaders} CorsHeaders */
/** @typedef {import('./links.mjs').Index} Index */
/** @typedef {import('./links.mjs').MapNode} MapNode */
/** @typedef {import('./ws.mjs').WebSocketLine} WebSocketLine */
/** @typedef {import('./store.mjs').Doing} Doing */
/** @typedef {import('./store.mjs').Person} Person */
/** @typedef {import('./store.mjs').Told} Told */
/** @typedef {import('./store.mjs').Message} Message */
/** @typedef {import('./store.mjs').Thread} Thread */
/** @typedef {import('./store.mjs').ToldNote} ToldNote */
/** @typedef {import('./store.mjs').Proposal} Proposal */
/** @typedef {import('./store.mjs').Review} Review */
/** @typedef {import('../../ui/lib/atlas/index.js').Presence} Presence */

/** @typedef {import('./store.mjs').Role | 'anonymous'} Role */
/** Who asks for something, and what they are here. @typedef {{ id: string, role: Role }} Actor */
/** Who asks, as a caller has it: an actor, or a person's id. @typedef {Raw<Actor> | string | null | undefined} By */
/** @typedef {'read' | 'ws' | 'presence' | 'typing' | 'rtc' | 'chat' | 'room' | 'note' | 'note.resolve' | 'note.reopen' | 'note.delete'
 *   | 'message.edit' | 'message.delete' | 'doing' | 'propose' | 'review' | 'invite'} PermissionVerb */
/** @typedef {{ ok: false, status: number, error: string }} Refusal */
/** What came of a request. @template {object} T @typedef {({ ok: true, status: number } & T) | Refusal} Outcome */
/** All that a page may ask with, in a message or in a request's body: none of it is taken at its word.
 * @typedef {Raw<{ type: string, req_id: string, action: string, id: string, file: string, command: string, name: string, role: string,
 *   color: string, kind: string, verb: string, who: string, what: string, at: number, until: number, from: number, to: number,
 *   branch: string, leave: boolean, view: object, locked: string, point: object, active: boolean, room_id: string, thread_id: string,
 *   parent_id: string, place_id: string, text: string, on: string, quote: string, block: number, offset: number, change_ids: string[],
 *   change_id: string, verdict: string, seq: number, after: number, limit: number, answers: string }>} Asked */
/** Who is writing, and where. @typedef {{ who: string, active: boolean, at: number, room_id?: string, thread_id?: string }} Typing */
/** What is told of what goes by, and is kept nowhere. @typedef {{ presence: { items: Presence[], left?: string[] }, typing: Typing }} Passing */
/** @typedef {[from: number, to: number]} LineRange */
/** @typedef {{ path: string, head: string, branch: string, bare: boolean, detached: boolean }} Worktree */
/** @typedef {{ added: number, deleted: number }} LineCounts */
/** @typedef {LineCounts & { mtimeMs: number, size: number, ranges: LineRange[] }} ChangedFile */
/** What is known of a worktree since it was last looked at.
 * @typedef {{ head: string, indexSig: string, baseRef: string, branch: string, workerId: string, isMain: boolean, numstatKey: string,
 *   files: Map<string, ChangedFile> }} SeenWorktree */
/** An event stream's reader. @typedef {{ res: Res, actor: Actor, who: string, slow: ReturnType<typeof slowWatch> }} SseClient */
/** A WebSocket's other end. @typedef {import('./signals.mjs').Client & { ws: WebSocketLine, connId: string }} WsClient */
/** @typedef {{
 *   index: Index,
 *   dataDir?: string | undefined,
 *   dbPath?: string | undefined,
 *   store?: import('./store.mjs').Store | undefined,
 *   memory?: boolean | undefined,
 *   forceNoSqlite?: boolean | undefined,
 *   persist?: boolean | undefined,
 *   now?: (() => number) | undefined,
 *   presenceTtlMs?: number | undefined,
 *   watchWorktrees?: boolean | undefined,
 *   worktreePollMs?: number | undefined,
 *   watchRunning?: boolean | undefined,
 *   processReader?: import('./running.mjs').System | undefined,
 *   wsMaxQueueBytes?: number | undefined,
 *   keepaliveMs?: number | undefined,
 *   lingerMs?: number | undefined,
 *   mainBranch?: string | undefined,
 *   iceServers?: string | readonly unknown[] | undefined,
 *   allowedHosts?: string[] | undefined,
 *   allowedOrigins?: string[] | undefined,
 *   onLiveHeat?: ((ev: Told['live']) => void) | undefined
 * }} LiveOptions */
/** @typedef {ReturnType<typeof createLive>} Live */

/** @type {readonly Doing['verb'][]} */
export const VERBS = Object.freeze(['read', 'edit', 'test', 'run', 'wait', 'done', 'failed']);
/** @type {ReadonlySet<string>} */
export const VERB_SET = new Set(VERBS);
/** @type {readonly Role[]} */
export const ROLES = Object.freeze(['owner', 'editor', 'guest', 'anonymous']);
export const MAX_NAME_LEN = 60;
export const MAX_WHAT_LEN = 200;
export const MAX_QUOTE_BYTES = 2048;
export const MAX_BODY_BYTES = 32 * 1024;
export const MAX_HTTP_BYTES = 64 * 1024;
export const JOIN_WINDOW_MS = 30_000;
export const PRESENCE_RATE_PER_SEC = 10;
export const PRESENCE_FLUSH_MS = 100;
export const MAX_MISSED_ITEMS = 50;
export const DEFAULT_WORKTREE_POLL_MS = 15_000;

const PRESENCE_TTL_MS = 60_000;
const RECENT_WORKTREE_MS = 10 * 60_000;
const MAX_PEOPLE = 500;
const MAX_SSE_CLIENTS = 256;
const MAX_WS_CLIENTS = 256;
const MAX_RATE_BUCKETS = 2048;
const KEEPALIVE_MS = 25_000;

const LOCALHOST_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const VALID_HOST = /^[a-z0-9.\[\]-]+(:\d{1,5})?$/i;
const LOOPBACK_ADDR = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PALETTE = [
  '#1d5bff', '#00a859', '#f06a00', '#7b2cbf', '#0099cc',
  '#c95b42', '#3b6ea5', '#a35d8a', '#4a8c6f', '#b8683c',
];

// Seeing any proxy/forwarding header means the caller is NEVER the local owner.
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
 * Single authorization table asked by can(who, verb, id) at every write and socket upgrade.
 * 'own' permits the action only when the target message/note belongs to `who`.
 */
/** the most lines of a change that are sent for its summary */
const CHANGED_LINES = 12;
/** @type {Readonly<Record<Role, Readonly<Record<PermissionVerb, boolean | 'own'>>>>} */
export const PERMISSIONS = Object.freeze({
  owner: Object.freeze({
    read: true,
    ws: true,
    presence: true,
    typing: true,
    rtc: true,
    chat: true,
    room: true,
    note: true,
    'note.resolve': true,
    'note.reopen': true,
    'note.delete': true,
    'message.edit': true,
    'message.delete': true,
    doing: true,
    propose: true,
    review: true,
    invite: true,
  }),
  editor: Object.freeze({
    read: true,
    ws: true,
    presence: true,
    typing: true,
    rtc: true,
    chat: true,
    room: true,
    note: true,
    'note.resolve': true,
    'note.reopen': true,
    'note.delete': 'own',
    'message.edit': 'own',
    'message.delete': 'own',
    doing: true,
    propose: true,
    review: true,
    invite: false,
  }),
  guest: Object.freeze({
    read: true,
    ws: true,
    presence: true,
    typing: true,
    rtc: true,
    chat: true,
    room: false,
    note: true,
    'note.resolve': 'own',
    'note.reopen': 'own',
    'note.delete': 'own',
    'message.edit': 'own',
    'message.delete': 'own',
    doing: false,
    propose: false,
    review: false,
    invite: false,
  }),
  anonymous: Object.freeze({
    read: false,
    ws: false,
    presence: false,
    typing: false,
    rtc: false,
    chat: false,
    room: false,
    note: false,
    'note.resolve': false,
    'note.reopen': false,
    'note.delete': false,
    'message.edit': false,
    'message.delete': false,
    doing: false,
    propose: false,
    review: false,
    invite: false,
  }),
});

/** @param {unknown} s @returns {s is RTCIceServer} */
function isIceServer(s) {
  const urls = [named(s) ? s['urls'] : null].flat();
  return urls.every(u => typeof u === 'string' && /^(stuns?|turns?):[^\s]+$/.test(u));
}

/**
 * The STUN and TURN servers a page may use: addresses with commas between, or JSON as RTCPeerConnection has it
 * (`[{ "urls": "turn:...", "username": "...", "credential": "..." }]`). What is neither stops the server: a
 * mistake here would only be seen as people who cannot hear each other.
 * @param {string | readonly unknown[] | undefined} said
 * @returns {RTCIceServer[]}
 */
export function readIce(said) {
  if (!said || !said.length) {
    return [];
  }
  /** @type {readonly unknown[]} */
  const servers = typeof said !== 'string' ? said
    : said.trim().startsWith('[') ? JSON.parse(said) : said.split(',').map(urls => ({ urls: urls.trim() }));
  /** @type {RTCIceServer[]} */
  const out = [];
  for (const s of servers) {
    if (!isIceServer(s)) {
      const urls = [named(s) ? s['urls'] : null].flat();
      throw new Error('Not a STUN or TURN address: ' + JSON.stringify(urls));
    }
    out.push(s);
  }
  return out;
}

/** @type {readonly PermissionVerb[]} */
export const PERMISSION_VERBS = Object.freeze([
  'read', 'ws', 'presence', 'typing', 'rtc', 'chat', 'room', 'note',
  'note.resolve', 'note.reopen', 'note.delete', 'message.edit', 'message.delete',
  'doing', 'propose', 'review', 'invite',
]);

// ------------------------------------------------------------------ text & validation helpers

/** Cut a UTF-8 string cleanly at `maxBytes` without splitting a UTF-16 surrogate pair. @param {string} str @param {number} maxBytes */
function sliceUtf8(str, maxBytes) {
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) {
    return str;
  }
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (Buffer.byteLength(str.slice(0, mid), 'utf8') <= maxBytes) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  let end = lo;
  if (end > 0) {
    const code = str.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) {
      end -= 1;
    }
  }
  return str.slice(0, end);
}

/**
 * Clean a single-line name or label without mangling literal code characters;
 * strips control bytes and caps length at 60 characters.
 * @param {unknown} raw @param {number} [maxLen]
 */
export function cleanName(raw, maxLen = MAX_NAME_LEN) {
  if (typeof raw !== 'string') {
    return '';
  }
  const s = raw
    .replace(/\r\n?/g, ' ')
    .replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || FORBIDDEN_KEYS.has(s)) {
    return '';
  }
  return s.length > maxLen ? s.slice(0, maxLen).trim() : s;
}

/**
 * Clean a plain-text body (chat message, note, review) preserving literal HTML/SQL text
 * verbatim (text is always served as JSON, never rendered as HTML, and bound via SQL params).
 * Strips NUL bytes and caps at 32 KB UTF-8.
 * @param {unknown} raw @param {number} [maxBytes]
 */
export function cleanText(raw, maxBytes = MAX_BODY_BYTES) {
  if (typeof raw !== 'string') {
    return '';
  }
  const s = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\x00/g, '')
    .trim();
  return sliceUtf8(s, maxBytes);
}

/** Clean source text (for quotes and proposals): preserves leading spaces, strips NUL only. @param {unknown} raw @param {number} [maxBytes] */
export function cleanSourceText(raw, maxBytes = MAX_BODY_BYTES) {
  if (typeof raw !== 'string') {
    return '';
  }
  const s = raw.replace(/\r\n?/g, '\n').replace(/\x00/g, '');
  return sliceUtf8(s, maxBytes);
}

/** @param {unknown} raw */
function cleanColor(raw) {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const s = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : undefined;
}

/** @param {string} key */
function colorFor(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; ++i) {
    h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  }
  return PALETTE[h % PALETTE.length] ?? '#1d5bff';
}

/** @param {unknown} raw @returns {raw is string} */
function isSafeId(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 512) {
    return false;
  }
  if (FORBIDDEN_KEYS.has(raw)) {
    return false;
  }
  return !/[\x00-\x1f\x7f]/.test(raw);
}

/** @param {unknown} v @returns {v is number} */
const isNumber = v => typeof v === 'number' && Number.isFinite(v);
/** @param {unknown} v @returns {v is number} */
const isCount = v => typeof v === 'number' && Number.isInteger(v) && v >= 0;
/** @param {import('./store.mjs').ListedMessage} m @returns {m is ToldNote} */
const hangs = m => typeof m.on === 'string';
/** @param {unknown} v @returns {v is Role} */
const isRole = v => ROLES.some(q => q === v);
/** @param {unknown} v @returns {v is Doing['verb']} */
const isVerb = v => VERBS.some(q => q === v);
const round4 = (/** @type {number} */ v) => Math.round(v * 10000) / 10000;
const clamp01 = (/** @type {number} */ v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/** Extract unique @handle mentions from plain text. @param {unknown} text */
export function extractMentions(text) {
  if (typeof text !== 'string' || !text.includes('@')) {
    return [];
  }
  /** @type {Set<string>} */
  const out = new Set();
  const rx = /(?:^|[^\w.-])@([a-zA-Z0-9][a-zA-Z0-9._-]{0,59})/g;
  for (const [, handle] of text.matchAll(rx)) {
    if (handle) {
      out.add(handle);
    }
  }
  return [...out];
}

/**
 * Extract `#nodeId` map references (e.g. `#f:ui/surface.js`, `#s:src/engine.js#fn`)
 * and keep ONLY ids that exist in `index.nodes`.
 * @param {unknown} text @param {Pick<Index, 'nodes'> | null | undefined} index
 */
export function extractPlaceRefs(text, index) {
  if (typeof text !== 'string' || !text.includes('#') || !index || !index.nodes) {
    return [];
  }
  /** @type {Set<string>} */
  const out = new Set();
  const rx = /(?:^|[\s([{"'])#([a-zA-Z0-9_./:~#-]{1,256})/g;
  for (const [, ref = ''] of text.matchAll(rx)) {
    const raw = ref.replace(/[.,;:!?)}\]]+$/, '');
    if (!raw || raw.includes('..')) {
      continue;
    }
    if (index.nodes.has(raw)) {
      out.add(raw);
    } else if (index.nodes.has('f:' + raw)) {
      out.add('f:' + raw);
    }
  }
  return [...out];
}

/** Return true if any proxy/forwarding header is present on the HTTP request. @param {import('node:http').IncomingHttpHeaders | null | undefined} headers */
export function hasForwardingHeader(headers) {
  if (!headers || typeof headers !== 'object') {
    return false;
  }
  for (const h of FORWARDING_HEADERS) {
    if (headers[h] !== undefined && String(headers[h]).trim() !== '') {
      return true;
    }
  }
  return false;
}

/**
 * Validate Host, Origin, and Sec-Fetch-Site against DNS rebinding and cross-site requests.
 * Applies to HTTP writes, SSE, and WebSocket upgrades alike.
 * @param {Pick<Req, 'headers' | 'method'> & { socket?: { remoteAddress?: string | undefined } }} req
 * @param {{ allowedHosts?: Set<string> | null, allowedOrigins?: Set<string> | null }} [opts]
 * @returns {{ ok: true, forwarded: boolean, host: string } | (Refusal & { forwarded: boolean })}
 */
export function checkOriginAndHost(req, opts = {}) {
  const headers = req.headers || {};
  const method = String(req.method || 'GET').toUpperCase();
  const isUpgrade = String(headers.upgrade || '').toLowerCase() === 'websocket';
  const isWrite = isUpgrade || (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS');
  const forwarded = hasForwardingHeader(headers);
  const addr = req.socket && req.socket.remoteAddress;
  const isLoopback = !addr || LOOPBACK_ADDR.has(addr);

  const fetchSite = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (isWrite && fetchSite === 'cross-site') {
    return { ok: false, status: 403, error: 'Cross-site request blocked', forwarded };
  }

  const host = String(headers.host || '').trim();
  const origin = headers.origin !== undefined ? String(headers.origin).trim() : undefined;

  if (!forwarded) {
    if (!isLoopback) {
      return { ok: false, status: 403, error: 'Loopback required', forwarded: false };
    }
    if (!host || !LOCALHOST_HOST.test(host)) {
      return { ok: false, status: 403, error: 'Invalid Host header', forwarded: false };
    }
    if (origin !== undefined && !LOCALHOST_ORIGIN.test(origin)) {
      return { ok: false, status: 403, error: 'Forbidden origin', forwarded: false };
    }
    return { ok: true, forwarded: false, host };
  }

  const [fwdHost = ''] = String(headers['x-forwarded-host'] || '').split(',');
  const fwdHostRaw = fwdHost.trim();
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
    /** @type {URL} */
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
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

/** @param {string} text */
function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; ++i) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

/** @param {number[]} lineStarts @param {number} pos */
function posToBlockOffset(lineStarts, pos) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((lineStarts[mid] ?? 0) <= pos) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return { block: lo, offset: pos - (lineStarts[lo] ?? 0) };
}

/**
 * Re-locate a quoted substring in edited text, choosing the match nearest its old (block, offset).
 * Exact matches always win over whitespace-normalized matches.
 * @param {unknown} text @param {string | undefined} quote @param {number} [oldBlock] @param {number} [oldOffset]
 */
export function reanchorQuote(text, quote, oldBlock = 0, oldOffset = 0) {
  if (!quote || typeof text !== 'string') {
    return { found: false, block: oldBlock, offset: oldOffset };
  }
  const lineStarts = buildLineStarts(text);
  const targetBlk = Number.isFinite(oldBlock) ? Math.max(0, oldBlock) : 0;
  const targetOff = Number.isFinite(oldOffset) ? Math.max(0, oldOffset) : 0;

  /** @type {{ block: number, offset: number } | null} */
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
  if (best) {
    return { found: true, block: best.block, offset: best.offset };
  }

  const normQuote = quote.replace(/[ \t]+/g, ' ').trim();
  if (normQuote && !normQuote.includes('\n')) {
    const lines = text.split('\n');
    for (const [i, line] of lines.entries()) {
      const normLine = line.replace(/[ \t]+/g, ' ');
      const at = normLine.indexOf(normQuote);
      if (at === -1) {
        continue;
      }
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
    if (best) {
      return { found: true, block: best.block, offset: best.offset };
    }
  }

  return {
    found: false,
    block: Math.max(0, Math.min(lineStarts.length - 1, targetBlk)),
    offset: targetOff,
  };
}

// ------------------------------------------------------------------ git worktree parsers (metadata only)

/** Parse `git worktree list --porcelain` into [{ path, head, branch, bare, detached }]. @param {string} out */
export function parseWorktreeList(out) {
  /** @type {Worktree[]} */
  const found = [];
  /** @type {Worktree | null} */
  let cur = null;
  for (const rawLine of String(out || '').split('\n')) {
    const line = rawLine.trimEnd();
    if (!line) {
      if (cur && cur.path) {
        found.push(cur);
      }
      cur = null;
      continue;
    }
    if (line.startsWith('worktree ')) {
      if (cur && cur.path) {
        found.push(cur);
      }
      cur = { path: line.slice(9), head: '', branch: '', bare: false, detached: false };
    } else if (cur) {
      if (line.startsWith('HEAD ')) {
        cur.head = line.slice(5);
      } else if (line.startsWith('branch ')) {
        cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
      } else if (line === 'bare') {
        cur.bare = true;
      } else if (line === 'detached') {
        cur.detached = true;
      }
    }
  }
  if (cur && cur.path) {
    found.push(cur);
  }
  return found;
}

/** Parse `git diff --numstat` into Map<relPath, { added, deleted }>. @param {string} out */
export function parseNumstat(out) {
  /** @type {Map<string, LineCounts>} */
  const files = new Map();
  for (const rawLine of String(out || '').split('\n')) {
    if (!rawLine) {
      continue;
    }
    const [more, less, ...name] = rawLine.split('\t');
    if (more === undefined || less === undefined || !name.length) {
      continue;
    }
    const added = more === '-' ? 0 : (parseInt(more, 10) || 0);
    const deleted = less === '-' ? 0 : (parseInt(less, 10) || 0);
    const rel = name.join('\t').replace(/^"|"$/g, '');
    if (rel) {
      files.set(rel, { added, deleted });
    }
  }
  return files;
}

/** Parse ONLY file paths and @@ hunk line ranges from `git diff -U0`; never stores file text. @param {string} out */
export function parseDiffRanges(out) {
  /** @type {Map<string, LineRange[]>} */
  const ranges = new Map();
  let curFile = '';
  for (const line of String(out || '').split('\n')) {
    if (line.startsWith('+++ b/')) {
      curFile = line.slice(6);
      if (!ranges.has(curFile)) {
        ranges.set(curFile, []);
      }
    } else if (line.startsWith('+++ /dev/null')) {
      curFile = '';
    } else if (curFile && line.startsWith('@@ ')) {
      const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
      if (!m) {
        continue;
      }
      const newStart = parseInt(m[1] ?? '', 10) || 0;
      const newCount = m[2] === undefined ? 1 : (parseInt(m[2], 10) || 0);
      const from = newStart > 0 ? newStart - 1 : 0;
      const to = newCount > 0 ? from + newCount - 1 : from;
      ranges.get(curFile)?.push([from, to]);
    }
  }
  return ranges;
}

/** Resolve git binary explicitly so an unreadable PATH entry cannot trigger EPERM. */
function resolveGitBin() {
  const dirs = String(process.env['PATH'] || '').split(path.delimiter);
  for (const dir of dirs) {
    if (!dir) {
      continue;
    }
    const cand = path.join(dir, 'git');
    try {
      fs.accessSync(cand, fs.constants.X_OK);
      return cand;
    } catch {
      // Try next PATH directory.
    }
  }
  return 'git';
}

const GIT_BIN = resolveGitBin();

/** @param {string[]} args @param {string} cwd @param {number} [timeoutMs] @returns {Promise<string>} */
function execGit(args, cwd, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    execFile(GIT_BIN, ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 1 << 23,
      timeout: timeoutMs,
    }, (err, stdout) => {
      if (err) {
        reject(err);
      } else {
        resolve(stdout);
      }
    });
  });
}

// Keep command output and child errors inside the reader. In particular,
// an execFile error can carry both stderr and the command that failed.
/** @type {import('./running.mjs').System} */
export const processReader = {
  platform: process.platform,
  uid: process.getuid?.(),
  self: process.pid,
  realpath: fsp.realpath,
  cwd: pid => fsp.readlink('/proc/' + pid + '/cwd'),
  async executable(file) {
    const stat = await fsp.stat(file);
    return stat.isFile() && !!(stat.mode & 0o111);
  },
  read(bin, args, timeout) {
    return new Promise((resolve, reject) => {
      execFile(bin, args, {
        timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 23,
        env: { LC_ALL: 'C', TZ: 'UTC0' }
      }, (err, out) => {
        // lsof exits 1 even for a partial answer if one pid has gone.
        if (!err || (bin === '/usr/sbin/lsof' && err.code === 1)) resolve(out);
        else reject(new Error('Process list unavailable'));
      });
    });
  }
};

// ------------------------------------------------------------------ live service factory

/**
 * Create the live state controller, SQLite/memory store, WebSocket + SSE hubs,
 * authorization gate, chat & note anchor tracker, and worktree watcher.
 * @param {LiveOptions} opts
 */
export function createLive(opts) {
  const index = opts.index;
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const dataDir = opts.dataDir || path.join(index.root, '.atlas');
  const presenceTtlMs = opts.presenceTtlMs ?? PRESENCE_TTL_MS;
  const wsMaxQueueBytes = opts.wsMaxQueueBytes ?? DEFAULT_MAX_QUEUE_BYTES;
  const lingerMs = opts.lingerMs;
  // (who pages may ask for a way to each other: nobody, unless whoever runs this server says so)
  const iceServers = readIce(opts.iceServers ?? process.env['ATLAS_ICE']);
  const allowedHosts = opts.allowedHosts
    ? new Set(opts.allowedHosts.map(s => s.toLowerCase()))
    : null;
  const allowedOrigins = opts.allowedOrigins
    ? new Set(opts.allowedOrigins.map(s => s.toLowerCase()))
    : null;
  const onLiveHeat = typeof opts.onLiveHeat === 'function' ? opts.onLiveHeat : null;

  const store = opts.store || openStore({
    dataDir,
    dbPath: opts.dbPath,
    persist: opts.persist,
    memory: opts.memory,
    now,
    forceNoSqlite: opts.forceNoSqlite,
  });

  // Ephemeral in-memory state (NEVER stored in SQLite).
  /** @type {Map<string, Presence>} */ const presenceMap = new Map();
  /** @type {Set<string>} */ const dirtyPresence = new Set();
  /** @type {Set<string>} */ const leftPresence = new Set();
  /** @type {Map<string, Typing>} */ const typingMap = new Map();
  /** @type {Map<string, string[]>} */ const noteAncestors = new Map();
  /** @type {Map<string, { tokens: number, at: number }>} */ const rateBuckets = new Map();
  /** @type {Set<SseClient>} */ const sseClients = new Set();
  /** @type {Set<WsClient>} */ const wsClients = new Set();
  /** @type {Map<string, fs.FSWatcher>} */ const wtWatchers = new Map();
  /** @type {Set<string>} */ const dirtyWorktrees = new Set();
  /** @type {Map<string, SeenWorktree>} */ const worktreeCache = new Map();
  /** @type {Map<string, string>} */ const wtIndexPaths = new Map();
  /** @type {string | null} */ let gitCommonDir = null;
  let lastCommonSig = '';
  let worktreeSweepTick = 0;
  let awaitingRoots = opts.watchWorktrees;
  let roots = [{ path: index.realRoot || index.root, branch: '' }];
  /** where each worktree left the main branch: `head main` -> commit @type {Map<string, string>} */
  const forks = new Map();
  /** Only a worktree's own changes count: what main did since it left is not its work @param {Worktree} wt @param {string} main */
  async function forkOf(wt, main) {
    const key = (wt.head || '') + ' ' + main;
    let fork = forks.get(key);
    if (fork === undefined) {
      if (forks.size > 200) forks.clear();
      fork = (await execGit(['merge-base', 'HEAD', main], wt.path)).trim();
      forks.set(key, fork);
    }
    return fork;
  }

  /** @type {import('./store.mjs').TokenEntry[]} */
  let tokenCache = [];
  let seqIdCounter = 0;
  let lastPresenceFlushAt = -Infinity;
  /** @type {ReturnType<typeof setTimeout> | null} */ let presenceTimer = null;
  /** @type {ReturnType<typeof setTimeout> | null} */ let worktreeTimer = null;
  let worktreePolling = false;
  let closed = false;
  let sseBytesSent = 0;
  let wsBytesSent = 0;
  let wsSlowDropped = 0;
  let sseSlowDropped = 0;
  let presenceFlushes = 0;
  let lastRejectedBytesRead = 0;
  let detectedMainBranch = opts.mainBranch || '';
  const dummyHash = Buffer.alloc(32, 0);

  // Seed local owner identity once in store.
  if (!store.getPerson('owner')) {
    store.upsertPerson({
      id: 'owner',
      name: 'owner',
      kind: 'person',
      color: PALETTE[0],
      role: 'owner',
      explicitName: true,
    });
  }
  refreshTokens();

  function refreshTokens() {
    tokenCache = store.listTokenEntries();
  }

  /** @param {string} prefix */
  function nextId(prefix) {
    const rnd = crypto.randomBytes(3).toString('hex');
    return `${prefix}:${++seqIdCounter}-${rnd}`;
  }

  /** @param {string} nodeId */
  function syncPlace(nodeId) {
    const node = index.nodes.get(nodeId);
    if (!node) {
      return;
    }
    store.upsertPlace({
      id: node.id,
      path: node.relPath || '',
      name: node.name || node.id,
      lines: Number.isFinite(node.size) ? node.size : 0,
    });
  }

  // ------------------------------------------------------------------ tokens & authorization

  /** Constant-time token check across all registered tokens with crypto.timingSafeEqual. @param {unknown} rawToken */
  function authenticateToken(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken || rawToken.length > 256) {
      return null;
    }
    const cand = crypto.createHash('sha256').update(rawToken, 'utf8').digest();
    /** @type {import('./store.mjs').TokenEntry | null} */
    let matched = null;
    if (tokenCache.length === 0) {
      crypto.timingSafeEqual(cand, dummyHash);
      return null;
    }
    for (const entry of tokenCache) {
      if (crypto.timingSafeEqual(cand, entry.hashBuf)) {
        matched = entry;
      }
    }
    if (!matched) {
      return null;
    }
    const person = store.getPerson(matched.id);
    if (!person) {
      return null;
    }
    return { id: matched.id, role: matched.role, person: publicPerson(person) };
  }

  /** @param {By} who @returns {Actor} */
  function resolveActor(who) {
    if (!who) {
      return { id: '', role: 'anonymous' };
    }
    if (typeof who === 'object') {
      const role = isRole(who.role) ? who.role : 'anonymous';
      return { id: typeof who.id === 'string' ? who.id : '', role };
    }
    if (typeof who === 'string') {
      const p = store.getPerson(who);
      if (p) {
        return { id: p.id, role: p.role };
      }
      return { id: who, role: 'anonymous' };
    }
    return { id: '', role: 'anonymous' };
  }

  /** Ask the single PERMISSIONS table whether `who` may perform `verb` on `id`. @param {By} who @param {PermissionVerb} verb @param {string} [id] */
  function can(who, verb, id) {
    const actor = resolveActor(who);
    const table = PERMISSIONS[actor.role];
    if (!table || !Object.hasOwn(table, verb)) {
      return false;
    }
    const rule = table[verb];
    if (rule === true) {
      return true;
    }
    if (rule === 'own') {
      if (!id || !actor.id) {
        return false;
      }
      const msg = store.getMessage(id);
      return !!(msg && msg.by === actor.id);
    }
    return false;
  }

  /** @param {Req} req @param {URL | null} url @param {boolean} allowQuery */
  function extractTokenFromReq(req, url, allowQuery) {
    const auth = req.headers.authorization;
    if (typeof auth === 'string') {
      const m = /^Bearer\s+([^\s]+)$/i.exec(auth.trim());
      if (m?.[1]) {
        return m[1];
      }
    }
    const hdr = req.headers['x-atlas-token'];
    if (typeof hdr === 'string' && hdr.trim()) {
      return hdr.trim();
    }
    if (allowQuery && url) {
      const q = url.searchParams.get('token');
      if (q) {
        return q;
      }
    }
    return '';
  }

  /** @param {Req} req @param {URL | null} url @param {boolean} [allowQueryToken]
   * @returns {{ ok: true, actor: Actor, forwarded: boolean } | Refusal} */
  function identifyRequest(req, url, allowQueryToken = false) {
    const check = checkOriginAndHost(req, { allowedHosts, allowedOrigins });
    if (!check.ok) {
      return { ok: false, status: check.status, error: check.error };
    }
    const rawToken = extractTokenFromReq(req, url, allowQueryToken);
    if (rawToken) {
      const auth = authenticateToken(rawToken);
      if (!auth) {
        return { ok: false, status: 401, error: 'Invalid token' };
      }
      return { ok: true, actor: { id: auth.id, role: auth.role }, forwarded: check.forwarded };
    }
    if (check.forwarded) {
      return { ok: true, actor: { id: '', role: 'anonymous' }, forwarded: true };
    }
    return { ok: true, actor: { id: 'owner', role: 'owner' }, forwarded: false };
  }

  // ------------------------------------------------------------------ rate limiting

  /** @param {string} key @param {number} capacity @param {number} perSec */
  function allowRate(key, capacity, perSec) {
    const t = now();
    let b = rateBuckets.get(key);
    if (!b) {
      if (rateBuckets.size >= MAX_RATE_BUCKETS) {
        const cutoff = t - 60_000;
        for (const [k, v] of rateBuckets) {
          if (v.at < cutoff) {
            rateBuckets.delete(k);
          }
        }
        if (rateBuckets.size >= MAX_RATE_BUCKETS) {
          const firstKey = rateBuckets.keys().next().value;
          if (firstKey !== undefined) {
            rateBuckets.delete(firstKey);
          }
        }
      }
      b = { tokens: capacity, at: t };
      rateBuckets.set(key, b);
    } else {
      const dt = Math.max(0, (t - b.at) / 1000);
      b.tokens = Math.min(capacity, b.tokens + dt * perSec);
      b.at = t;
    }
    if (b.tokens < 1) {
      return false;
    }
    b.tokens -= 1;
    return true;
  }

  // ------------------------------------------------------------------ SSE & WebSocket fanout

  /** Whether a person has any connection left, other than by what they call it. @param {string} who */
  function isConnected(who) {
    for (const client of wsClients) {
      if (client.actor.id === who) {
        return true;
      }
    }
    for (const client of sseClients) {
      if (client.who === who) {
        return true;
      }
    }
    return false;
  }

  /** One of a person's connections went: with the last of them go their pointer and their typing. @param {string} who */
  function detachWho(who) {
    if (!who || isConnected(who)) {
      return;
    }
    clearPresence(who);
    typingMap.delete(who);
  }

  /** @param {SseClient} client */
  function detachSse(client) {
    if (sseClients.delete(client)) {
      scheduleScan();
      scheduleWorktrees();
      detachWho(client.who);
    }
  }

  /** @param {WsClient} client */
  function detachWs(client) {
    if (wsClients.delete(client)) {
      scheduleScan();
      scheduleWorktrees();
      signals.gone(client);
      detachWho(client.actor.id);
    }
  }

  /** Write to an event stream, unless its reader has stopped: then let go of it (it comes back by sequence).
   * @param {SseClient} client @param {string} msg */
  function writeSse(client, msg, catchUp = false) {
    const res = client.res;
    if (res.destroyed || res.writableEnded) {
      detachSse(client);
      return;
    }
    if (!client.slow.ok()) {
      return;
    }
    const bytes = Buffer.byteLength(msg, 'utf8');
    res.write(msg);
    sseBytesSent += bytes;
    if (catchUp) {
      client.slow.allow(bytes, true);
    }
  }

  /** @template {keyof (Told & Passing)} K @param {K} eventName @param {(Told & Passing)[K]} payload @param {number} [seq] */
  function fanout(eventName, payload, seq = 0) {
    const idLine = seq > 0 ? `id: ${seq}\n` : '';
    if (sseClients.size) {
      const msg = `${idLine}event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
      for (const client of [...sseClients]) {
        if (eventName !== 'doing' || can(client.actor, 'read')) writeSse(client, msg);
      }
    }
    if (wsClients.size) {
      const frameObj = seq > 0
        ? { type: eventName, seq, data: payload }
        : { type: eventName, data: payload };
      const text = JSON.stringify(frameObj);
      for (const client of [...wsClients]) {
        if (eventName !== 'doing' || can(client.actor, 'read')) client.ws.sendText(text);
      }
    }
  }

  /** @type {[eventName: keyof Told, payload: Told[keyof Told], seq: number][] | null} */
  let deferred = null;
  /** Record a durable event in the sequence log (unless ephemeral) and fan out to SSE + WS.
   * @template {keyof Told} K @param {K} eventName @param {(Told & Passing)[K]} payload
   * @param {Partial<import('./store.mjs').EventFacts> & { seq?: number }} [meta] */
  function broadcast(eventName, payload, meta = {}) {
    /** @type {string} */
    const name = eventName;
    const ephemeral = name === 'presence'
      || name === 'live' // (what is lit right now: it is not news later)
      || name === 'typing'
      || name === 'hello'
      || name === 'missed';
    let seq = meta.seq || 0;
    if (!ephemeral && seq === 0) {
      seq = store.appendEvent({
        type: eventName,
        who: meta.who || null,
        kind: meta.kind || null,
        place_id: meta.place_id || null,
        verb: meta.verb || null,
        what: meta.what || null,
        from: meta.from,
        to: meta.to,
        branch: meta.branch || null,
        at: meta.at || now(),
        until: meta.until,
        data: payload,
      });
    }
    if (deferred) deferred.push([eventName, payload, seq]);
    else fanout(eventName, payload, seq);
    return seq;
  }

  /** @param {Res} res @param {Actor} actor */
  function attachSse(res, actor) {
    if (sseClients.size >= MAX_SSE_CLIENTS) {
      return null;
    }
    /** @type {SseClient} */
    const client = {
      res,
      actor,
      who: actor.id || '',
      slow: slowWatch({
        waiting: () => res.writableLength,
        drop: () => {
          ++sseSlowDropped;
          detachSse(client);
          res.destroy();
        },
        most: wsMaxQueueBytes,
      }),
    };
    sseClients.add(client);
    scheduleScan();
    scheduleWorktrees();
    res.on('drain', () => client.slow.drained());
    const onClose = () => {
      client.slow.stop();
      detachSse(client);
    };
    res.once('close', onClose);
    res.once('error', onClose);
    return client;
  }

  function missed(afterSeq = 0, limit = MAX_MISSED_ITEMS, filterType = '') {
    return store.getMissedEvents(afterSeq, limit, filterType);
  }

  // ------------------------------------------------------------------ people & invitations

  /** @param {import('./store.mjs').Member} p */
  function publicPerson(p) {
    /** @type {Person} */
    const out = { id: p.id, name: p.name, kind: p.kind };
    if (p.color) {
      out.color = p.color;
    }
    return out;
  }

  function people() {
    return store.listPeople().map(publicPerson);
  }

  /** @param {By} by @param {Asked} [input] @returns {Outcome<{ person: Person, role: Role, token: string }>} */
  function createInvite(by, input = {}) {
    if (!can(by, 'invite')) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    if (store.listPeople().length >= MAX_PEOPLE) {
      return { ok: false, status: 429, error: 'People limit reached' };
    }
    const name = cleanName(input.name);
    if (!name) {
      return { ok: false, status: 400, error: 'Invalid name' };
    }
    const role = input.role === 'editor' ? 'editor' : input.role === 'guest' ? 'guest' : null;
    if (!role) {
      return { ok: false, status: 400, error: 'Role must be editor or guest' };
    }
    const id = input.id && isSafeId(input.id) ? cleanName(input.id) : nextId('u');
    if (!id || id === 'owner') {
      return { ok: false, status: 400, error: 'Invalid person id' };
    }
    const color = cleanColor(input.color) || colorFor(id);
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
    const rec = store.upsertPerson({
      id,
      name,
      kind: 'person',
      color,
      role,
      tokenHash,
      explicitName: true,
    });
    refreshTokens();
    const pub = publicPerson(rec);
    broadcast('people', { action: 'join', person: pub }, { who: id });
    return { ok: true, status: 201, person: pub, role, token };
  }

  /** @param {By} by @param {unknown} targetId @returns {Outcome<{ id: string }>} */
  function revokePerson(by, targetId) {
    if (!can(by, 'invite')) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    if (!isSafeId(targetId) || targetId === 'owner' || !store.getPerson(targetId)) {
      return { ok: false, status: 404, error: 'Person not found' };
    }
    store.deletePerson(targetId);
    refreshTokens();
    // (a connection was let in by a token that is now worth nothing, so it goes with it)
    for (const client of [...wsClients]) {
      if (client.actor.id === targetId) {
        signals.gone(client, 'revoked');
        client.ws.close(1008, 'invitation taken back');
      }
    }
    for (const client of [...sseClients]) {
      if (client.who === targetId) {
        detachSse(client);
        client.res.end();
      }
    }
    clearPresence(targetId);
    broadcast('people', { action: 'leave', id: targetId }, { who: targetId });
    return { ok: true, status: 200, id: targetId };
  }

  /** @param {By} by @param {Asked} [input] @returns {Outcome<{ person: Person }>} */
  function upsertPerson(by, input = {}) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const name = cleanName(input.name);
    if (!name) {
      return { ok: false, status: 400, error: 'Invalid name' };
    }
    const targetId = input.id ? cleanName(input.id) : actor.id;
    if (!targetId) {
      return { ok: false, status: 400, error: 'Invalid person id' };
    }
    if (targetId !== actor.id && !can(actor, 'invite')) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    const existing = store.getPerson(targetId);
    if (!existing && store.listPeople().length >= MAX_PEOPLE) {
      return { ok: false, status: 429, error: 'People limit reached' };
    }
    const kind = input.kind === 'agent' ? 'agent' : (existing ? existing.kind : 'person');
    const role = existing ? existing.role : (kind === 'agent' ? 'editor' : actor.role);
    const color = cleanColor(input.color) || (existing ? existing.color : colorFor(targetId));
    const rec = store.upsertPerson({
      id: targetId,
      name,
      kind,
      color,
      role,
      explicitName: true,
    });
    const pub = publicPerson(rec);
    broadcast('people', { action: 'update', person: pub }, { who: targetId });
    return { ok: true, status: 200, person: pub };
  }

  /** @param {string} who @param {Doing['kind']} kind @param {string} branchName @param {string} explicitName */
  function ensureWorker(who, kind, branchName, explicitName) {
    const existing = store.getPerson(who);
    if (existing) {
      if (explicitName && existing.name !== explicitName) {
        const updated = store.upsertPerson({
          ...existing,
          name: explicitName,
          explicitName: true,
        });
        broadcast('people', { action: 'update', person: publicPerson(updated) }, { who });
        return updated;
      }
      return existing;
    }
    if (store.listPeople().length >= MAX_PEOPLE) {
      return null;
    }
    const rec = store.upsertPerson({
      id: who,
      name: explicitName || branchName || who,
      kind: kind === 'agent' ? 'agent' : 'person',
      color: colorFor(who),
      role: kind === 'agent' ? 'editor' : 'guest',
      explicitName: !!explicitName,
    });
    broadcast('people', { action: 'join', person: publicPerson(rec) }, { who });
    return rec;
  }

  // ------------------------------------------------------------------ doing & news coalescing

  /** @param {unknown} rawFile */
  function isSafeRepoFile(rawFile) {
    if (typeof rawFile !== 'string' || !rawFile || rawFile.length > 512) {
      return '';
    }
    if (/[\x00-\x1f\x7f\\]/.test(rawFile)) {
      return '';
    }
    if (path.isAbsolute(rawFile) || /^[a-zA-Z]:/.test(rawFile)) {
      return '';
    }
    const parts = rawFile.replace(/^\.\/+/, '').split('/');
    if (!parts.length || parts.some(p => !p || p === '.' || p === '..')) {
      return '';
    }
    const clean = parts.join('/');
    if (!isSafeId(clean)) {
      return '';
    }
    const realRoot = index.realRoot || index.root;
    const resolved = path.resolve(realRoot, clean);
    if (resolved !== realRoot && !resolved.startsWith(realRoot + path.sep)) {
      return '';
    }
    try {
      const real = fs.realpathSync(resolved);
      if (real !== realRoot && !real.startsWith(realRoot + path.sep)) {
        return '';
      }
    } catch {
      return '';
    }
    return clean;
  }

  /** @param {Asked} input */
  function resolveExistingNodeId(input) {
    if (!input || typeof input !== 'object') {
      return '';
    }
    if (typeof input.id === 'string' && isSafeId(input.id) && index.nodes.has(input.id)) {
      return input.id;
    }
    if (typeof input.file === 'string') {
      const clean = isSafeRepoFile(input.file);
      if (clean) {
        const fid = 'f:' + clean;
        if (index.nodes.has(fid)) {
          return fid;
        }
      }
    }
    if (typeof input.command === 'string' && index.commandToId) {
      const cid = index.commandToId.get(input.command);
      if (cid && index.nodes.has(cid)) {
        return cid;
      }
    }
    return '';
  }

  /** @param {By} by @param {Asked} [input] @param {{ skipRate?: boolean, fromWorktree?: boolean }} [internalOpts]
   * @returns {Outcome<{ doing: Doing, joined: boolean, seq: number }>} */
  function recordDoing(by, input = {}, internalOpts = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'doing')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    const id = resolveExistingNodeId(input);
    if (!id) {
      return { ok: false, status: 400, error: 'Unknown target id' };
    }
    const verb = input.verb;
    if (!isVerb(verb)) {
      return { ok: false, status: 400, error: 'Invalid verb' };
    }

    let who = actor.id;
    /** @type {Person['kind']} */
    let kind = input.kind === 'agent' ? 'agent' : 'person';
    if (actor.role === 'owner' && input.who) {
      const cleanedWho = cleanName(input.who);
      if (!cleanedWho) {
        return { ok: false, status: 400, error: 'Invalid who' };
      }
      who = cleanedWho;
      if (input.kind === undefined) {
        kind = 'agent';
      }
    } else if (actor.role !== 'owner') {
      const p = store.getPerson(actor.id);
      kind = p ? p.kind : 'person';
    }

    if (!internalOpts.skipRate && !allowRate('doing:' + who, 20, 10)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }

    const what = cleanName(typeof input.what === 'string' ? input.what : '', MAX_WHAT_LEN);
    const at = isNumber(input.at) && input.at > 0 ? Math.floor(input.at) : now();
    const branch = input.branch ? cleanName(input.branch) : undefined;
    /** @type {Doing} */
    const doing = { who, kind, id, verb, what, at };
    if (isNumber(input.until) && input.until >= at) {
      doing.until = Math.floor(input.until);
    }
    if (isCount(input.from)) {
      doing.from = input.from;
      doing.to = isCount(input.to) && input.to >= input.from ? input.to : input.from;
    }
    if (branch) {
      doing.branch = branch;
    }

    syncPlace(id);

    if (branch && !internalOpts.fromWorktree) {
      const wtWorker = store.getPerson('wt:' + branch);
      if (wtWorker && !wtWorker.explicitName && who !== wtWorker.id) {
        const up = store.upsertPerson({ ...wtWorker, name: who, explicitName: true });
        broadcast('people', { action: 'update', person: publicPerson(up) }, { who: up.id });
      }
    }
    if (who !== 'owner') {
      ensureWorker(who, kind, branch || who, internalOpts.fromWorktree ? '' : who);
    }

    // Coalesce same worker + same thing + same verb within 30 s.
    const recent = store.findRecentDoing(who, id, verb, at - JOIN_WINDOW_MS);
    let joined = false;
    let saved = doing;
    let seq = 0;
    if (recent && recent.doing && Math.abs(at - recent.doing.at) <= JOIN_WINDOW_MS) {
      joined = true;
      saved = { ...recent.doing };
      saved.at = Math.max(saved.at, at);
      if (doing.what) {
        saved.what = doing.what;
      }
      if (doing.until !== undefined) {
        saved.until = doing.until;
      }
      if (doing.branch) {
        saved.branch = doing.branch;
      }
      if (doing.from !== undefined) {
        saved.from = saved.from !== undefined ? Math.min(saved.from, doing.from) : doing.from;
      }
      if (doing.to !== undefined) {
        saved.to = saved.to !== undefined ? Math.max(saved.to, doing.to) : doing.to;
      }
      store.updateDoingEvent(recent.seq, saved);
      seq = recent.seq;
      fanout('doing', saved, seq);
    } else {
      seq = broadcast('doing', saved, {
        who,
        kind,
        place_id: id,
        verb,
        what,
        from: saved.from,
        to: saved.to,
        branch,
        at,
        until: saved.until,
      });
    }

    if (onLiveHeat) {
      const heat = verb === 'edit' || verb === 'failed'
        ? 1
        : (verb === 'test' || verb === 'run' ? 0.75 : 0.45);
      const label = `${who}: ${verb}${what ? ' ' + what : ''}`.slice(0, 120);
      onLiveHeat({ id, heat, what: label });
    }
    return { ok: true, status: 200, doing: saved, joined, seq };
  }

  // Running programs do not need a heartbeat in the event log. The page
  // asks for news on connection and whenever a doing arrives.
  const reader = opts.processReader ?? processReader;
  const enabled = opts.watchRunning !== false && ['darwin', 'linux'].includes(reader.platform);
  /** @type {ReturnType<typeof createScanner> | undefined} */ let scan;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let timer;
  let busy = false, nextLook = 0;
  /** @type {Doing[]} */ let running = [];

  function scheduleScan() {
    if (!enabled) return;
    if (closed || !(sseClients.size || wsClients.size)) {
      clearTimeout(timer);
      timer = scan = undefined;
      running = [];
      return;
    }
    if (timer || busy || awaitingRoots) return;
    timer = setTimeout(look, Math.max(0, Math.ceil(nextLook - performance.now())));
    timer.unref();
  }

  async function look() {
    timer = undefined;
    busy = true;
    const start = performance.now();
    const current = scan ??= createScanner(index, reader);
    try {
      const result = await current(roots, now());
      if (current !== scan) return;
      const prior = new Set(running);
      running = result.running;
      for (const run of running) {
        if (!prior.has(run)) fanout('doing', run);
      }
      for (const stop of result.stopped) {
        broadcast('doing', stop, { place_id: stop.id, at: stop.at, verb: stop.verb });
      }
    } catch {
      // A failed ps says nothing about whether a program has stopped.
    } finally {
      busy = false;
      const cost = performance.now() - start;
      nextLook = start + Math.max(3000, Math.min(60000, Math.max(cost * 10, Math.min(50000, cost * 120))));
      scheduleScan();
    }
  }

  /** @param {number} [since] */
  function news(since) {
    const rows = store.listDoing(since, 2000);
    return running.length ? rows.concat(running).sort((a, b) => b.at - a.at) : rows;
  }

  /** @param {boolean} includeWork */
  function activity(includeWork) {
    if (!includeWork) {
      /** @type {Set<string>} */ const empty = new Set();
      return { doing: empty, running };
    }
    /** @type {Set<string>} */ const doing = new Set();
    /** @type {Set<string>} */ const seen = new Set();
    const time = now();
    for (const row of store.listDoing(undefined, 2000)) {
      const key = JSON.stringify([row.who, row.id]);
      if (row.kind === 'program' || seen.has(key)) continue;
      seen.add(key);
      if (row.verb !== 'done' && row.verb !== 'failed' && time < (row.until ?? row.at + 120000)) {
        doing.add(row.id);
      }
    }
    return { doing, running };
  }

  // ------------------------------------------------------------------ ephemeral presence & typing

  function flushPresence(force = false) {
    if (presenceTimer) {
      clearTimeout(presenceTimer);
      presenceTimer = null;
    }
    if (!dirtyPresence.size && !leftPresence.size) {
      return false;
    }
    const t = now();
    if (!force && t - lastPresenceFlushAt < PRESENCE_FLUSH_MS) {
      schedulePresenceFlush();
      return false;
    }
    /** @type {Presence[]} */
    const items = [];
    for (const who of dirtyPresence) {
      const p = presenceMap.get(who);
      if (p) {
        items.push(p);
      }
    }
    const left = [...leftPresence];
    dirtyPresence.clear();
    leftPresence.clear();
    lastPresenceFlushAt = t;
    ++presenceFlushes;
    const payload = left.length ? { items, left } : { items };
    fanout('presence', payload, 0);
    return true;
  }

  function schedulePresenceFlush() {
    if (closed || presenceTimer) {
      return;
    }
    const wait = Math.max(1, PRESENCE_FLUSH_MS - Math.max(0, now() - lastPresenceFlushAt));
    presenceTimer = setTimeout(() => {
      presenceTimer = null;
      if (!closed) {
        flushPresence(true);
      }
    }, wait);
    presenceTimer.unref();
  }

  /** @param {By} by @param {Asked} [input] @returns {Outcome<{ left?: true, presence?: Presence }>} */
  function setPresence(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'presence')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    const who = actor.id;
    if (!who) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    if (input && input.leave === true) {
      clearPresence(who);
      return { ok: true, status: 200, left: true };
    }
    if (!allowRate('presence:' + who, PRESENCE_RATE_PER_SEC, PRESENCE_RATE_PER_SEC)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }

    /** @type {Presence} */
    const p = { who, at: now() };
    if (input.view !== undefined && input.view !== null) {
      /** @type {Raw<{ id: string, cover: number }>} */
      const view = named(input.view) ? input.view : {};
      if (!isSafeId(view.id) || !index.nodes.has(view.id)) {
        return { ok: false, status: 400, error: 'Unknown view id' };
      }
      const cover = Number(view.cover);
      if (!Number.isFinite(cover)) {
        return { ok: false, status: 400, error: 'Invalid view cover' };
      }
      p.view = { id: view.id, cover: round4(clamp01(cover)) };
    }
    if (input.locked !== undefined && input.locked !== null && input.locked !== '') {
      if (!isSafeId(input.locked) || !index.nodes.has(input.locked)) {
        return { ok: false, status: 400, error: 'Unknown locked id' };
      }
      p.locked = input.locked;
    }
    if (input.point !== undefined && input.point !== null) {
      /** @type {Raw<{ id: string, x: number, y: number }>} */
      const point = named(input.point) ? input.point : {};
      if (!isSafeId(point.id) || !index.nodes.has(point.id)) {
        return { ok: false, status: 400, error: 'Unknown point id' };
      }
      const x = Number(point.x);
      const y = Number(point.y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) {
        return { ok: false, status: 400, error: 'Point coordinates must be 0..1' };
      }
      p.point = { id: point.id, x: round4(x), y: round4(y) };
    }

    presenceMap.set(who, p);
    leftPresence.delete(who);
    dirtyPresence.add(who);

    if (now() - lastPresenceFlushAt >= PRESENCE_FLUSH_MS) {
      flushPresence(true);
    } else {
      schedulePresenceFlush();
    }
    return { ok: true, status: 200, presence: p };
  }

  /** @param {string} who */
  function clearPresence(who) {
    if (!presenceMap.delete(who)) {
      return;
    }
    dirtyPresence.delete(who);
    leftPresence.add(who);
    if (now() - lastPresenceFlushAt >= PRESENCE_FLUSH_MS) {
      flushPresence(true);
    } else {
      schedulePresenceFlush();
    }
  }

  function presence() {
    const cutoff = now() - presenceTtlMs;
    /** @type {Presence[]} */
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

  /** Broadcast ephemeral typing indicator (NEVER written to SQLite).
   * @param {By} by @param {Asked} [input] @returns {Outcome<{ typing: Typing }>} */
  function setTyping(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'typing')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    if (!allowRate('typing:' + actor.id, 10, 5)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }
    const active = input.active !== false;
    /** @type {Typing} */
    const ev = { who: actor.id, active, at: now() };
    if (input.room_id && isSafeId(input.room_id) && store.getRoom(input.room_id)) {
      ev.room_id = input.room_id;
    } else if (input.thread_id && isSafeId(input.thread_id) && store.getThread(input.thread_id)) {
      ev.thread_id = input.thread_id;
    } else {
      ev.room_id = 'all';
    }
    if (active) {
      typingMap.set(actor.id, ev);
    } else {
      typingMap.delete(actor.id);
    }
    fanout('typing', ev, 0);
    return { ok: true, status: 200, typing: ev };
  }

  // ------------------------------------------------------------------ rooms, chat, notes, threads

  /** @param {string} text */
  function resolveMentions(text) {
    const handles = extractMentions(text);
    if (!handles.length) {
      return [];
    }
    const allPeople = store.listPeople();
    /** @type {string[]} */
    const resolved = [];
    for (const h of handles) {
      const lower = h.toLowerCase();
      for (const p of allPeople) {
        if (p.id.toLowerCase() === lower || p.name.toLowerCase() === lower) {
          resolved.push(p.id);
          break;
        }
      }
    }
    return resolved;
  }

  /** @param {string} threadId @param {string} nodeId */
  function recordAncestors(threadId, nodeId) {
    /** @type {string[]} */
    const chain = [];
    let cur = index.nodes.get(nodeId);
    let guard = 0;
    while (cur && cur.parent && ++guard <= 64) {
      cur = cur.parent;
      if (!cur.isGroup) {
        chain.push(cur.id);
      }
    }
    if (chain.length) {
      noteAncestors.set(threadId, chain);
    }
  }

  /** @param {By} by @param {Asked} [input] @returns {Outcome<{ room: import('./store.mjs').Room }>} */
  function ensureRoom(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'room')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    const placeId = typeof input.place_id === 'string' ? input.place_id : '';
    if (!isSafeId(placeId) || !index.nodes.has(placeId)) {
      return { ok: false, status: 400, error: 'Unknown place_id' };
    }
    syncPlace(placeId);
    const node = index.nodes.get(placeId);
    const roomId = 'room:' + placeId;
    const name = cleanName(input.name || (node && node.name) || placeId);
    const room = store.ensureRoom({ id: roomId, name, place_id: placeId });
    return { ok: true, status: 201, room };
  }

  function rooms() {
    return store.listRooms();
  }

  /** Send a chat message in a room (`room_id`, default `'all'`) or inside an existing thread.
   * @param {By} by @param {Asked} [input] @param {string} [id] @returns {Outcome<{ message: Message, refs: string[], mentions: string[], seq: number }>} */
  function sendMessage(by, input = {}, id = nextId('m')) {
    const actor = resolveActor(by);
    if (!can(actor, 'chat')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    if (!allowRate('chat:' + actor.id, 20, 8)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }
    const text = cleanText(input.text, MAX_BODY_BYTES);
    if (!text) {
      return { ok: false, status: 400, error: 'Empty message text' };
    }

    /** @type {string | null} */ let roomId = null;
    /** @type {string | null} */ let threadId = null;
    /** @type {string | null} */ let parentId = null;
    /** @type {string | null} */ let placeId = null;

    if (input.thread_id) {
      const th = isSafeId(input.thread_id) ? store.getThread(input.thread_id) : null;
      if (!th) {
        return { ok: false, status: 400, error: 'Unknown thread_id' };
      }
      threadId = th.id;
      placeId = th.place_id;
    } else if (input.parent_id) {
      const parent = isSafeId(input.parent_id) ? store.getMessage(input.parent_id) : null;
      if (!parent) {
        return { ok: false, status: 400, error: 'Unknown parent_id' };
      }
      if (parent.deleted_at) {
        return { ok: false, status: 400, error: 'Parent message was deleted' };
      }
      parentId = parent.id;
      roomId = parent.room_id || null;
      threadId = parent.thread_id || null;
      if (threadId) {
        const th = store.getThread(threadId);
        placeId = th ? th.place_id : null;
      }
    } else {
      const wantRoom = input.room_id ? String(input.room_id) : 'all';
      if (!isSafeId(wantRoom)) {
        return { ok: false, status: 400, error: 'Invalid room_id' };
      }
      let room = store.getRoom(wantRoom);
      if (!room && wantRoom.startsWith('room:')) {
        const pid = wantRoom.slice(5);
        const n = index.nodes.get(pid);
        if (n) {
          syncPlace(pid);
          room = store.ensureRoom({ id: wantRoom, name: n.name || pid, place_id: pid });
        }
      }
      if (!room) {
        return { ok: false, status: 400, error: 'Unknown room_id' };
      }
      roomId = room.id;
      placeId = room.place_id || null;
    }

    const refs = extractPlaceRefs(text, index);
    const mentions = resolveMentions(text);
    const msg = store.addMessage({
      id,
      room_id: roomId,
      thread_id: threadId,
      parent_id: parentId,
      by: actor.id,
      text,
      refs,
      mentions,
      created_at: new Date(now()).toISOString(),
    });
    const seq = broadcast(
      'message',
      { action: 'add', message: msg, refs, mentions },
      { who: actor.id, place_id: placeId }
    );
    store.setLastSeenSeq(actor.id, seq);
    return { ok: true, status: 201, message: msg, refs, mentions, seq };
  }

  /** @param {By} by @param {unknown} msgId @param {unknown} rawText
   * @returns {Outcome<{ message: Message, refs: string[], mentions: string[], seq: number }>} */
  function editMessage(by, msgId, rawText) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const existing = isSafeId(msgId) ? store.getMessage(msgId) : null;
    if (!existing) {
      return { ok: false, status: 404, error: 'Message not found' };
    }
    if (!can(actor, 'message.edit', existing.id)) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    if (existing.deleted_at) {
      return { ok: false, status: 404, error: 'Message deleted' };
    }
    const text = cleanText(rawText, MAX_BODY_BYTES);
    if (!text) {
      return { ok: false, status: 400, error: 'Empty message text' };
    }
    const refs = extractPlaceRefs(text, index);
    const mentions = resolveMentions(text);
    const edited = store.editMessage(existing.id, {
      text,
      refs,
      mentions,
      edited_at: new Date(now()).toISOString(),
    });
    if (!edited) {
      return { ok: false, status: 404, error: 'Message not found' };
    }
    const seq = broadcast('message.edit', { message: edited, refs, mentions }, { who: actor.id });
    return { ok: true, status: 200, message: edited, refs, mentions, seq };
  }

  /** @param {By} by @param {unknown} msgId @returns {Outcome<{ message: Message | null, seq: number }>} */
  function deleteMessage(by, msgId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    if (!isSafeId(msgId) || !store.getMessage(msgId)) {
      return { ok: false, status: 404, error: 'Message not found' };
    }
    if (!can(actor, 'message.delete', msgId)) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    const deletedAt = new Date(now()).toISOString();
    const wiped = store.deleteMessage(msgId, deletedAt);
    const seq = broadcast('message.delete', { id: msgId, deleted_at: deletedAt }, { who: actor.id });
    return { ok: true, status: 200, message: wiped, seq };
  }

  /** @param {import('./store.mjs').MessageFilter & { q?: string | undefined, limit?: number | undefined }} [filter] */
  function messages(filter = {}) {
    if (filter.q) {
      return store.searchMessages(filter.q, { limit: filter.limit });
    }
    return store.listMessages(filter);
  }

  /** @param {By} by @param {unknown} [seq] @returns {Outcome<{ last_seen_seq: number, seq: number, unread: number }>} */
  function markSeen(by, seq) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous' || !actor.id) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const cur = store.latestSeq();
    const target = seq !== undefined && Number.isFinite(Number(seq))
      ? Math.min(cur, Math.max(0, Math.floor(Number(seq))))
      : cur;
    store.setLastSeenSeq(actor.id, target);
    return { ok: true, status: 200, ...store.countUnread(actor.id) };
  }

  /** @param {By} by @returns {Outcome<{ last_seen_seq: number, seq: number, unread: number }>} */
  function unreadFor(by) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous' || !actor.id) {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    return { ok: true, status: 200, ...store.countUnread(actor.id) };
  }

  /** Create a Note (thread root or reply on a map place), backed by threads + messages tables.
   * @param {By} by @param {Asked} [input] @param {string} [id]
   * @returns {Outcome<{ note: ToldNote, mentions: string[], refs: string[], seq: number }>} */
  function addNote(by, input = {}, id = nextId('n')) {
    const actor = resolveActor(by);
    if (!can(actor, 'note')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    if (!allowRate('note:' + actor.id, 15, 5)) {
      return { ok: false, status: 429, error: 'Rate limit exceeded' };
    }

    /** @type {Message | null} */
    let parent = null;
    if (input.parent_id !== undefined && input.parent_id !== null && input.parent_id !== '') {
      parent = isSafeId(input.parent_id) ? store.getMessage(input.parent_id) : null;
      if (!parent) {
        return { ok: false, status: 400, error: 'Unknown parent_id' };
      }
      if (parent.deleted_at) {
        return { ok: false, status: 400, error: 'Parent note was deleted' };
      }
    }

    const parentThread = parent && parent.thread_id ? store.getThread(parent.thread_id) : null;
    const on = input.on ? String(input.on) : (parentThread ? parentThread.place_id : '');
    if (!isSafeId(on) || !index.nodes.has(on)) {
      return { ok: false, status: 400, error: 'Unknown target id' };
    }

    const text = cleanText(input.text, MAX_BODY_BYTES);
    if (!text) {
      return { ok: false, status: 400, error: 'Empty note text' };
    }

    /** @type {string[] | undefined} */
    let changeIds;
    if (input.change_ids !== undefined) {
      if (!list(input.change_ids) || input.change_ids.length > 32) {
        return { ok: false, status: 400, error: 'Invalid change_ids' };
      }
      changeIds = [];
      for (const cid of input.change_ids) {
        if (!isSafeId(cid) || !store.getProposal(cid)) {
          return { ok: false, status: 400, error: 'Unknown change_id' };
        }
        changeIds.push(cid);
      }
    }

    syncPlace(on);
    const createdAt = new Date(now()).toISOString();
    /** @type {Thread} */
    let thread;
    if (parentThread) {
      thread = parentThread;
    } else {
      const quote = typeof input.quote === 'string' && input.quote.length
        ? cleanSourceText(input.quote, MAX_QUOTE_BYTES)
        : undefined;
      const block = isCount(input.block) ? input.block : undefined;
      const offset = isCount(input.offset) ? input.offset : undefined;
      thread = store.createThread({
        id,
        place_id: on,
        quote,
        block,
        offset,
        created_at: createdAt,
      });
      recordAncestors(thread.id, on);
    }

    const refs = extractPlaceRefs(text, index);
    const mentions = resolveMentions(text);
    const msg = store.addMessage({
      id,
      thread_id: thread.id,
      parent_id: parent ? parent.id : undefined,
      by: actor.id,
      text,
      refs,
      mentions,
      change_ids: changeIds,
      created_at: createdAt,
    });

    const note = composeNote(msg, thread);
    const seq = broadcast(
      'note',
      { action: 'add', note, ...(mentions.length ? { mentions } : {}), ...(refs.length ? { refs } : {}) },
      { who: actor.id, place_id: on }
    );
    store.setLastSeenSeq(actor.id, seq);
    return { ok: true, status: 201, note, mentions, refs, seq };
  }

  /** @param {Message} msg @param {Thread} thread */
  function composeNote(msg, thread) {
    /** @type {ToldNote} */
    const out = {
      id: msg.id,
      on: thread.place_id,
      thread_id: thread.id,
      by: msg.by,
      text: msg.text,
      created_at: msg.created_at,
    };
    if (msg.parent_id) {
      out.parent_id = msg.parent_id;
    }
    if (!msg.parent_id && thread.quote != null) {
      out.quote = thread.quote;
    }
    if (!msg.parent_id && thread.block != null) {
      out.block = thread.block;
    }
    if (!msg.parent_id && thread.offset != null) {
      out.offset = thread.offset;
    }
    if (msg.change_ids && msg.change_ids.length) {
      out.change_ids = msg.change_ids;
    }
    if (msg.refs && msg.refs.length) {
      out.refs = msg.refs;
    }
    if (thread.resolved_at) {
      out.resolved_at = thread.resolved_at;
    }
    if (msg.edited_at) {
      out.edited_at = msg.edited_at;
    }
    if (msg.deleted_at) {
      out.deleted_at = msg.deleted_at;
    }
    if (thread.moved_from) {
      out.moved_from = thread.moved_from;
    }
    return out;
  }

  /** @param {By} by @param {unknown} noteId @returns {Outcome<{ note: ToldNote }>} */
  function resolveNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const msg = isSafeId(noteId) ? store.getMessage(noteId) : null;
    if (!msg || !msg.thread_id) {
      return { ok: false, status: 404, error: 'Note not found' };
    }
    if (!can(actor, 'note.resolve', msg.id)) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    if (msg.deleted_at) {
      return { ok: false, status: 404, error: 'Note deleted' };
    }
    const th = store.updateThread(msg.thread_id, { resolved_at: new Date(now()).toISOString() });
    if (!th) {
      return { ok: false, status: 404, error: 'Note not found' };
    }
    const note = composeNote(msg, th);
    broadcast('note', { action: 'resolve', note }, { who: actor.id, place_id: th.place_id });
    return { ok: true, status: 200, note };
  }

  /** @param {By} by @param {unknown} noteId @returns {Outcome<{ note: ToldNote }>} */
  function reopenNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const msg = isSafeId(noteId) ? store.getMessage(noteId) : null;
    if (!msg || !msg.thread_id) {
      return { ok: false, status: 404, error: 'Note not found' };
    }
    if (!can(actor, 'note.reopen', msg.id)) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    if (msg.deleted_at) {
      return { ok: false, status: 404, error: 'Note deleted' };
    }
    const th = store.updateThread(msg.thread_id, { resolved_at: null });
    if (!th) {
      return { ok: false, status: 404, error: 'Note not found' };
    }
    const note = composeNote(msg, th);
    broadcast('note', { action: 'reopen', note }, { who: actor.id, place_id: th.place_id });
    return { ok: true, status: 200, note };
  }

  /** @param {By} by @param {unknown} noteId @returns {Outcome<{ note: ToldNote | Message | null }>} */
  function deleteNote(by, noteId) {
    const actor = resolveActor(by);
    if (actor.role === 'anonymous') {
      return { ok: false, status: 401, error: 'Unauthorized' };
    }
    const msg = isSafeId(noteId) ? store.getMessage(noteId) : null;
    if (!msg) {
      return { ok: false, status: 404, error: 'Note not found' };
    }
    if (!can(actor, 'note.delete', msg.id)) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }
    const deletedAt = new Date(now()).toISOString();
    const wiped = store.deleteMessage(msg.id, deletedAt);
    const th = msg.thread_id ? store.getThread(msg.thread_id) : null;
    if (th && !msg.parent_id) {
      store.updateThread(th.id, { quote: null });
    }
    const bare = th && store.getThread(th.id);
    const note = wiped && bare ? composeNote(wiped, bare) : wiped;
    broadcast('note', { action: 'delete', id: msg.id, deleted_at: deletedAt }, { who: actor.id });
    return { ok: true, status: 200, note };
  }

  /** @param {string} [onId] @param {{ includeDeleted?: boolean }} [listOpts] */
  function notes(onId, listOpts = {}) {
    return store.listMessages({
      place_id: onId || undefined,
      includeDeleted: !!listOpts.includeDeleted,
    }).filter(hangs);
  }

  // Apply through the same permission checks as individual writes. Do not publish before commit.
  /** @param {By} by @param {unknown} input @returns {Outcome<{ count: number }>} */
  function answer(by, input) {
    if (!can(by, 'read')) return { ok: false, status: 403, error: 'Forbidden' };
    /** @type {NonNullable<typeof deferred>} */
    const pending = [];
    let line = 1;
    let status = 400;
    deferred = pending;
    try {
      store.answerTransaction(() => {
        const rows = parseAnswers(input, id => {
          const msg = store.getMessage(id);
          if (!msg?.thread_id || msg.deleted_at) return;
          const on = store.getThread(msg.thread_id)?.place_id;
          return on && index.nodes.has(on) ? on : undefined;
        });
        for (const row of rows) {
          line = row.line;
          const result = row.action === 'reply' ? addNote(by, { parent_id: row.id, text: row.text })
            : row.action === 'resolve' ? resolveNote(by, row.id) : propose(by, row.on, row.diff);
          if (!result.ok) {
            status = result.status;
            throw Error(result.error);
          }
        }
      });
    } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      const error = /^Line \d+:/.test(why) ? why : `Line ${line}: ${why}`;
      return { ok: false, status, error };
    } finally {
      deferred = null;
    }
    for (const event of pending) fanout(...event);
    return { ok: true, status: 200, count: pending.length };
  }

  // ------------------------------------------------------------------ proposals & reviews

  /** @param {By} by @param {unknown} id @param {unknown} rawText @returns {Outcome<{ proposal: Proposal }>} */
  function propose(by, id, rawText) {
    const actor = resolveActor(by);
    if (!can(actor, 'propose')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    if (!isSafeId(id) || !index.nodes.has(id)) {
      return { ok: false, status: 400, error: 'Unknown target id' };
    }
    if (typeof rawText !== 'string') {
      return { ok: false, status: 400, error: 'Text must be a string' };
    }
    syncPlace(id);
    const text = cleanSourceText(rawText, MAX_BODY_BYTES);
    const seq = store.nextProposalSeq(id);
    const hash = crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
    const step = store.addProposal({
      id: nextId('c'),
      on: id,
      author: actor.id,
      text,
      hash,
      seq,
      status: 'pending',
      reviews: [],
      created_at: new Date(now()).toISOString(),
    });
    broadcast('proposal', step, { who: actor.id, place_id: id });
    return { ok: true, status: 201, proposal: step };
  }

  /** @param {string} [onId] */
  function proposals(onId) {
    return store.listProposals(onId);
  }

  /** @param {By} by @param {Asked} [input] @returns {Outcome<{ review: Review, proposal: Proposal, note: ToldNote | null }>} */
  function review(by, input = {}) {
    const actor = resolveActor(by);
    if (!can(actor, 'review')) {
      return { ok: false, status: actor.role === 'anonymous' ? 401 : 403, error: 'Forbidden' };
    }
    const changeId = typeof input.change_id === 'string' ? input.change_id : '';
    const prop = isSafeId(changeId) ? store.getProposal(changeId) : null;
    if (!prop) {
      return { ok: false, status: 404, error: 'Proposal not found' };
    }
    const verdict = input.verdict === 'accept'
      || input.verdict === 'reject'
      || input.verdict === 'comment'
      ? input.verdict
      : null;
    if (!verdict) {
      return { ok: false, status: 400, error: 'Invalid verdict' };
    }
    const rawBody = typeof input.text === 'string' && input.text.trim() ? input.text : verdict;
    const text = cleanText(rawBody, MAX_BODY_BYTES);
    const newStatus = verdict === 'accept'
      ? 'accepted'
      : (verdict === 'reject' ? 'rejected' : prop.status);
    /** @type {Review} */
    const revRow = {
      id: nextId('r'),
      on: prop.on,
      change_id: changeId,
      by: actor.id,
      verdict,
      text,
      created_at: new Date(now()).toISOString(),
    };
    const updatedProp = store.addProposalReview(changeId, revRow, newStatus);
    if (!updatedProp) {
      return { ok: false, status: 404, error: 'Proposal not found' };
    }
    const noteRes = addNote(actor, {
      on: prop.on,
      text: `[${verdict}] ${text}`,
      change_ids: [changeId],
    });
    broadcast(
      'review',
      { review: revRow, proposal: updatedProp, note: noteRes.ok ? noteRes.note : null },
      { who: actor.id, place_id: prop.on }
    );
    return {
      ok: true,
      status: 201,
      review: revRow,
      proposal: updatedProp,
      note: noteRes.ok ? noteRes.note : null,
    };
  }

  /** @param {string} [changeId] */
  function reviews(changeId) {
    const props = changeId ? [store.getProposal(changeId)].filter(p => p !== null) : store.listProposals();
    /** @type {Review[]} */
    const out = [];
    for (const p of props) {
      for (const r of p.reviews || []) {
        out.push(r);
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ thread re-anchoring on edit

  /** @param {MapNode} node @param {MapNode[]} [out] */
  function collectFileSymbols(node, out = []) {
    for (const c of node.children) {
      if (c.isGroup) {
        collectFileSymbols(c, out);
      } else {
        out.push(c);
      }
    }
    return out;
  }

  /** @param {string} nodeId @param {string} [threadId] @returns {string} */
  function findSurvivingParent(nodeId, threadId = '') {
    const existing = index.nodes.get(nodeId);
    if (existing && existing.parent) {
      let p = existing.parent;
      while (p && p.isGroup && p.parent) {
        p = p.parent;
      }
      if (p && index.nodes.has(p.id)) {
        return p.id;
      }
    }
    if (threadId) {
      const saved = noteAncestors.get(threadId);
      if (saved) {
        for (const ancId of saved) {
          if (index.nodes.has(ancId)) {
            return ancId;
          }
        }
      }
    }
    if (nodeId.startsWith('s:')) {
      const hash = nodeId.indexOf('#');
      if (hash > 2) {
        const fid = 'f:' + nodeId.slice(2, hash);
        if (index.nodes.has(fid)) {
          return fid;
        }
        return findSurvivingParent(fid, threadId);
      }
    }
    if (nodeId.startsWith('f:')) {
      const rel = nodeId.slice(2);
      const dir = path.posix.dirname(rel);
      if (dir && dir !== '.') {
        for (const n of index.nodes.values()) {
          if ((n.kind === 'folder' || n.kind === 'role') && !n.isGroup && n.id.endsWith('/' + dir)) {
            return n.id;
          }
        }
      }
    }
    return index.rootId || 'system';
  }

  /** @param {string} relPath @param {string} [providedText] */
  function onFileUpdated(relPath, providedText) {
    const norm = String(relPath || '').split(path.sep).join('/');
    const fileId = 'f:' + norm;
    const symPrefix = 's:' + norm + '#';
    const fileNode = index.fileNodes.get(norm) || index.nodes.get(fileId);

    const allThreads = store.listThreads();
    const affected = allThreads.filter(
      t => t.place_id === fileId || t.place_id.startsWith(symPrefix)
    );
    if (!affected.length) {
      return [];
    }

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
    /** @type {Thread[]} */
    const changed = [];

    for (const th of affected) {
      /** @type {import('./store.mjs').ThreadPatch} */
      const patch = {};
      if (th.place_id.startsWith(symPrefix)) {
        if (index.nodes.has(th.place_id)) {
          const symNode = index.nodes.get(th.place_id);
          if (th.quote && lines && symNode) {
            const slice = lines.slice(symNode.startLine, symNode.endLine).join('\n');
            const loc = reanchorQuote(slice, th.quote, th.block ?? 0, th.offset ?? 0);
            if (loc.block !== th.block || loc.offset !== th.offset) {
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          }
        } else {
          const rawSym = th.place_id.slice(symPrefix.length);
          const baseName = rawSym.replace(/~\d+$/, '');
          const targetLine = th.block ?? 0;
          const [best] = fileSyms.filter(s => s.name === baseName).sort(
            (a, b) => Math.abs(a.startLine - targetLine) - Math.abs(b.startLine - targetLine)
          );
          if (best) {
            patch.place_id = best.id;
            recordAncestors(th.id, best.id);
            if (th.quote && lines) {
              const slice = lines.slice(best.startLine, best.endLine).join('\n');
              const loc = reanchorQuote(slice, th.quote, th.block ?? 0, th.offset ?? 0);
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          } else {
            const dest = index.nodes.has(fileId) ? fileId : findSurvivingParent(th.place_id, th.id);
            patch.moved_from = th.place_id;
            patch.place_id = dest;
            recordAncestors(th.id, dest);
            if (th.quote && text !== null && dest === fileId) {
              const loc = reanchorQuote(text, th.quote, th.block ?? 0, th.offset ?? 0);
              patch.block = loc.block;
              patch.offset = loc.offset;
            }
          }
        }
      } else if (th.place_id === fileId) {
        if (!index.nodes.has(fileId)) {
          const dest = findSurvivingParent(th.place_id, th.id);
          patch.moved_from = th.place_id;
          patch.place_id = dest;
          recordAncestors(th.id, dest);
        } else if (th.quote && text !== null) {
          const loc = reanchorQuote(text, th.quote, th.block ?? 0, th.offset ?? 0);
          if (loc.block !== th.block || loc.offset !== th.offset) {
            patch.block = loc.block;
            patch.offset = loc.offset;
          }
        }
      }

      if (Object.keys(patch).length) {
        const updated = store.updateThread(th.id, patch);
        if (updated) {
          broadcast('note', { action: 'reanchor', thread: updated }, { place_id: updated.place_id });
          changed.push(updated);
        }
      }
    }
    return changed;
  }

  /** @param {string} nodeId */
  function onNodeRemoved(nodeId) {
    /** @type {Thread[]} */
    const moved = [];
    for (const th of store.listThreads()) {
      const match = th.place_id === nodeId
        || (nodeId.startsWith('f:') && th.place_id.startsWith('s:' + nodeId.slice(2) + '#'));
      if (!match) {
        continue;
      }
      const dest = findSurvivingParent(nodeId, th.id);
      const updated = store.updateThread(th.id, { moved_from: th.place_id, place_id: dest });
      recordAncestors(th.id, dest);
      if (updated) {
        broadcast('note', { action: 'reanchor', thread: updated }, { place_id: dest });
        moved.push(updated);
      }
    }
    return moved;
  }

  // ------------------------------------------------------------------ git worktrees watcher

  /** @param {Worktree[]} wts */
  async function detectMainBranch(wts) {
    if (detectedMainBranch) {
      return detectedMainBranch;
    }
    try {
      const sym = (await execGit(
        ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'],
        index.root
      )).trim();
      if (sym) {
        detectedMainBranch = sym.replace(/^origin\//, '');
        return detectedMainBranch;
      }
    } catch {
      // No remote origin/HEAD.
    }
    for (const cand of ['main', 'master']) {
      try {
        await execGit(['rev-parse', '--verify', `refs/heads/${cand}`], index.root);
        detectedMainBranch = cand;
        return detectedMainBranch;
      } catch {
        // Try next candidate.
      }
    }
    detectedMainBranch = wts[0]?.branch || 'HEAD';
    return detectedMainBranch;
  }

  /** @param {string} rel */
  function resolveWorktreeNodeId(rel) {
    const fid = 'f:' + rel;
    if (index.nodes.has(fid)) {
      return fid;
    }
    let dir = path.posix.dirname(rel);
    while (dir && dir !== '.') {
      for (const n of index.nodes.values()) {
        if ((n.kind === 'folder' || n.kind === 'role') && !n.isGroup && n.id.endsWith('/' + dir)) {
          return n.id;
        }
      }
      const next = path.posix.dirname(dir);
      if (next === dir) {
        break;
      }
      dir = next;
    }
    return index.rootId || 'system';
  }

  /** @param {string} filePath */
  async function statSig(filePath) {
    try {
      const st = await fsp.stat(filePath);
      return `${Math.round(st.mtimeMs)}:${Math.round(st.ctimeMs)}:${st.size}`;
    } catch {
      return '';
    }
  }

  /** @param {string} wtPath */
  async function gitDirOf(wtPath) {
    const dotGit = path.join(wtPath, '.git');
    try {
      const st = await fsp.stat(dotGit);
      if (st.isDirectory()) return dotGit;
      const txt = await fsp.readFile(dotGit, 'utf8');
      const m = /^gitdir:\s*(.+)$/m.exec(txt);
      return m?.[1] ? path.resolve(wtPath, m[1].trim()) : '';
    } catch {
      return '';
    }
  }

  /** @param {string} wtPath */
  async function indexPathOf(wtPath) {
    const known = wtIndexPaths.get(wtPath);
    if (known !== undefined) return known;
    const gd = await gitDirOf(wtPath);
    const p = gd ? path.join(gd, 'index') : '';
    if (p) wtIndexPaths.set(wtPath, p);
    return p;
  }

  async function commonGitDir() {
    if (gitCommonDir !== null) return gitCommonDir;
    const gd = await gitDirOf(index.root);
    if (!gd) return (gitCommonDir = '');
    try {
      const c = (await fsp.readFile(path.join(gd, 'commondir'), 'utf8')).trim();
      gitCommonDir = c ? path.resolve(gd, c) : gd;
    } catch {
      gitCommonDir = gd;
    }
    return gitCommonDir;
  }

  async function commonDirSig() {
    const dir = await commonGitDir();
    if (!dir) return '';
    const parts = await Promise.all([
      statSig(path.join(dir, 'worktrees')),
      statSig(path.join(dir, 'refs', 'heads')),
      statSig(path.join(dir, 'packed-refs')),
      statSig(path.join(dir, 'HEAD')),
    ]);
    return parts.join('|');
  }

  /** @param {string} wtPath @param {Map<string, ChangedFile>} files */
  async function filesUnchanged(wtPath, files) {
    if (!files.size) return true;
    const checks = await Promise.all([...files].map(async ([rel, entry]) => {
      try {
        const st = await fsp.stat(path.join(wtPath, rel));
        return Math.round(st.mtimeMs) === entry.mtimeMs && st.size === entry.size;
      } catch {
        return entry.mtimeMs === 0;
      }
    }));
    return checks.every(Boolean);
  }

  const IGNORE_WT_WATCH = /(^|[\\/])(\.git|\.atlas)([\\/]|$)/;

  /** @param {string} wtPath */
  function ensureWorktreeWatch(wtPath) {
    if (!opts.watchWorktrees || closed || wtWatchers.has(wtPath)) {
      return;
    }
    try {
      const w = fs.watch(wtPath, { recursive: true }, (_event, filename) => {
        if (filename && IGNORE_WT_WATCH.test(String(filename))) return;
        dirtyWorktrees.add(wtPath);
      });
      w.on('error', () => {});
      wtWatchers.set(wtPath, w);
    } catch {
      // Recursive fs.watch unavailable; periodic poll still covers it.
    }
  }

  /** @param {{ onlyDirty?: boolean }} [pollOpts] */
  async function pollWorktrees(pollOpts = {}) {
    if (closed || worktreePolling) {
      return worktrees();
    }
    worktreePolling = true;
    try {
      if (pollOpts.onlyDirty && worktreeCache.size > 0 && dirtyWorktrees.size === 0) {
        const allWatched = [...worktreeCache.keys()].every(p => wtWatchers.has(p));
        if (allWatched) {
          const sig = await commonDirSig();
          if (sig && sig === lastCommonSig) return worktrees();
        }
      }
      /** @type {string} */
      let wtOut;
      try {
        wtOut = await execGit(['worktree', 'list', '--porcelain'], index.root);
      } catch {
        return [];
      } finally {
        awaitingRoots = false;
        scheduleScan();
      }
      const wts = parseWorktreeList(wtOut).filter(w => !w.bare);
      if (!wts.length) {
        return [];
      }
      roots = wts.map(w => ({ path: w.path, branch: w.branch || 'detached' }))
        .sort((a, b) => b.path.length - a.path.length);
      const mainBranch = await detectMainBranch(wts);
      // (read mainHead straight from porcelain output when main has a worktree; saves 1 git spawn)
      let mainHead = wts.find(w => w.branch === mainBranch)?.head || '';
      if (!mainHead && wts.some(w => (w.branch || path.basename(w.path) || 'detached') !== mainBranch)) {
        try { mainHead = (await execGit(['rev-parse', mainBranch], index.root)).trim(); } catch { /* ignore */ }
      }
      /** @type {Set<string>} */
      const seenPaths = new Set();
      const tNow = now();

      /** @param {Worktree} wt */
      async function pollOne(wt) {
        if (closed) return;
        ensureWorktreeWatch(wt.path);
        const prev = worktreeCache.get(wt.path);
        const wasDirty = dirtyWorktrees.has(wt.path);
        if (pollOpts.onlyDirty && prev && wtWatchers.has(wt.path) && !wasDirty) {
          return;
        }
        dirtyWorktrees.delete(wt.path);
        const branch = wt.branch || path.basename(wt.path) || 'detached';
        const isMain = branch === mainBranch;
        let baseRef = 'HEAD';
        if (!isMain && mainHead) {
          try {
            baseRef = await forkOf(wt, mainHead) || 'HEAD';
          } catch {
            // No commit in common: what is not committed, then.
          }
        }
        const idxPath = await indexPathOf(wt.path);
        const indexSig = idxPath ? await statSig(idxPath) : '';
        if (prev && wtWatchers.has(wt.path) && !wasDirty
          && prev.head === wt.head && prev.branch === branch && prev.baseRef === baseRef
          && prev.indexSig && prev.indexSig === indexSig
          && await filesUnchanged(wt.path, prev.files)) {
          return;
        }
        const workerId = 'wt:' + cleanName(branch, MAX_NAME_LEN - 3);

        let numOut = '';
        try {
          numOut = await execGit(['diff', '--numstat', baseRef], wt.path);
        } catch {
          try {
            numOut = await execGit(['diff', '--numstat', 'HEAD'], wt.path);
          } catch {
            return;
          }
        }

        const numMap = parseNumstat(numOut);
        /** @type {Map<string, ChangedFile>} */
        const fileEntries = new Map();
        let anyChanged = !prev || prev.numstatKey !== numOut || prev.branch !== branch;

        const statList = await Promise.all([...numMap].map(async ([rel, counts]) => {
          let mtimeMs = 0, size = 0;
          try {
            const st = await fsp.stat(path.join(wt.path, rel));
            mtimeMs = Math.round(st.mtimeMs);
            size = st.size;
          } catch {
            // Deleted in worktree.
          }
          return { rel, counts, mtimeMs, size };
        }));
        for (const { rel, counts, mtimeMs, size } of statList) {
          const prevEntry = prev && prev.files.get(rel);
          if (!prevEntry || prevEntry.mtimeMs !== mtimeMs || prevEntry.size !== size
            || prevEntry.added !== counts.added || prevEntry.deleted !== counts.deleted) {
            anyChanged = true;
          }
          fileEntries.set(rel, {
            added: counts.added,
            deleted: counts.deleted,
            mtimeMs,
            size,
            ranges: prevEntry ? prevEntry.ranges : [],
          });
        }

        if (anyChanged && fileEntries.size > 0) {
          let diffOut = '';
          try {
            diffOut = await execGit(['diff', '-U0', '--no-color', '--no-ext-diff', baseRef], wt.path);
          } catch {
            try {
              diffOut = await execGit(['diff', '-U0', '--no-color', '--no-ext-diff', 'HEAD'], wt.path);
            } catch {
              diffOut = '';
            }
          }
          const rangeMap = parseDiffRanges(diffOut);
          for (const [rel, entry] of fileEntries) {
            entry.ranges = rangeMap.get(rel) || [];
          }
        }

        if (!isMain || fileEntries.size > 0) {
          ensureWorker(workerId, 'agent', branch, '');
        }

        // (A copy of the repository that has just been made has files of this minute that nobody has written. When it is first seen, and another branch
        // has all that is committed in it too, only what is not committed is its own)
        /** @type {Set<string> | null} */
        let written = null;
        if (!prev && !isMain) {
          try {
            const also = (await execGit(['for-each-ref', '--count=2', '--contains', 'HEAD', '--format=%(refname)', 'refs/heads'], wt.path)).trim().split('\n');
            if (also.length > 1) written = new Set((await execGit(['diff', '--name-only', 'HEAD'], wt.path)).split('\n'));
          } catch { /* then all of it is news */ }
        }
        for (const [rel, entry] of fileEntries) {
          if (written && !written.has(rel)) continue;
          const prevEntry = prev && prev.files.get(rel);
          const changedNow = !prevEntry
            || prevEntry.mtimeMs !== entry.mtimeMs
            || prevEntry.added !== entry.added
            || prevEntry.deleted !== entry.deleted;
          // (when a file was deleted is not known: it is news only if it was seen to go)
          const isRecent = entry.mtimeMs === 0 ? !!prev : (tNow - entry.mtimeMs) <= RECENT_WORKTREE_MS;
          if (!changedNow || !isRecent) {
            continue;
          }

          const nodeId = resolveWorktreeNodeId(rel);
          /** @type {number | undefined} */
          let from;
          /** @type {number | undefined} */
          let to;
          const first = entry.ranges[0], last = entry.ranges.at(-1);
          if (first && last) {
            from = first[0];
            to = last[1];
            for (const [a, b] of entry.ranges) {
              if (a < from) {
                from = a;
              }
              if (b > to) {
                to = b;
              }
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

        worktreeCache.set(wt.path, { head: wt.head, indexSig, baseRef, branch, workerId, isMain, numstatKey: numOut, files: fileEntries });
      }

      for (const wt of wts) seenPaths.add(wt.path);
      const limit = Math.min(4, wts.length);
      let nextIdx = 0;
      await Promise.all(Array.from({ length: limit }, async () => {
        for (let wt = wts[nextIdx++]; wt && !closed; wt = wts[nextIdx++]) await pollOne(wt);
      }));
      lastCommonSig = await commonDirSig();

      for (const oldPath of [...worktreeCache.keys()]) {
        if (!seenPaths.has(oldPath)) {
          worktreeCache.delete(oldPath);
          wtIndexPaths.delete(oldPath);
          const w = wtWatchers.get(oldPath);
          if (w) {
            try {
              w.close();
            } catch {
              // Ignore watcher close error.
            }
            wtWatchers.delete(oldPath);
          }
        }
      }
      return worktrees();
    } finally {
      worktreePolling = false;
    }
  }

  /** What a worker has changed in one file: the first lines of it, and what they are in, as git says it. The news never has the words of a file.
   * This is asked for by the owner, for one file that is known to have changed
   * @param {string} who @param {string} id */
  async function changed(who, id) {
    const rel = id.startsWith('f:') ? id.slice(2) : '';
    const at = [...worktreeCache].find(([, q]) => q.workerId === who && q.files.has(rel));
    if (!at) return null;
    const [dir, info] = at, file = info.files.get(rel);
    if (!file) return null;
    /** @type {string} */
    let diff;
    try { diff = await execGit(['diff', '-U0', '--no-color', '--no-ext-diff', info.baseRef, '--', ':(literal)' + rel], dir); } catch { return null; }
    /** @type {Array<[string, number, string]>} */ const lines = [];
    /** @type {Set<string>} */
    const where = new Set();
    let was = 0, is = 0, all = 0, begun = false;
    for (const l of diff.split('\n')) {
      const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/.exec(l);
      if (h) { begun = true; was = +(h[1] ?? 0); is = +(h[2] ?? 0); const tail = (h[3] ?? '').trim(); if (tail) where.add(tail.slice(0, 80)); continue; }
      const sign = l[0];
      if (!begun || sign !== '+' && sign !== '-') continue;
      const n = sign === '+' ? is++ : was++;
      if (!l.slice(1).trim()) continue;
      if (++all <= CHANGED_LINES) lines.push([sign, n, l.slice(1, 201)]);
    }
    return { id, who, branch: info.branch, added: file.added, deleted: file.deleted, lines, more: Math.max(0, all - lines.length), where: [...where].slice(0, 6) };
  }

  function worktrees() {
    /** @type {{ worker: string, name: string, branch: string, main: boolean, path: string,
     *   files: (LineCounts & { file: string, mtimeMs: number, ranges: LineRange[] })[] }[]} */
    const out = [];
    for (const [wtPath, info] of worktreeCache) {
      /** @type {(typeof out)[number]['files']} */
      const files = [];
      for (const [rel, f] of info.files) {
        files.push({
          file: rel,
          added: f.added,
          deleted: f.deleted,
          mtimeMs: f.mtimeMs,
          ranges: f.ranges,
        });
      }
      const p = store.getPerson(info.workerId);
      out.push({
        worker: info.workerId,
        name: p ? p.name : info.branch,
        branch: info.branch,
        main: info.isMain,
        path: path.basename(wtPath),
        files,
      });
    }
    return out;
  }

  function scheduleWorktrees() {
    if (!opts.watchWorktrees) return;
    if (closed || !(sseClients.size || wsClients.size)) {
      if (worktreeTimer) {
        clearTimeout(worktreeTimer);
        clearInterval(worktreeTimer);
        worktreeTimer = null;
      }
      return;
    }
    if (worktreeTimer) return;
    const pollMs = Math.max(1000, opts.worktreePollMs ?? DEFAULT_WORKTREE_POLL_MS);
    worktreeTimer = setTimeout(() => {
      if (closed || !(sseClients.size || wsClients.size)) {
        worktreeTimer = null;
        return;
      }
      pollWorktrees({ onlyDirty: worktreeCache.size > 0 }).catch(() => {});
      const every = setInterval(() => {
        if (closed || !(sseClients.size || wsClients.size)) {
          clearInterval(every);
          worktreeTimer = null;
          return;
        }
        pollWorktrees({ onlyDirty: (++worktreeSweepTick % 4) !== 0 }).catch(() => {});
      }, pollMs);
      worktreeTimer = every;
      every.unref();
    }, 50);
    worktreeTimer.unref();
  }

  // Pages that talk to each other directly find each other here, and give what they wrote to this store.
  const signals = createSignals({
    can,
    allowRate,
    store,
    sendMessage,
    addNote,
    editMessage,
    deleteMessage,
    deleteNote,
    resolveNote,
    reopenNote,
  });

  // ------------------------------------------------------------------ WebSocket /atlas/ws upgrade

  /** @param {WsClient} client @param {string} text */
  function handleWsMessage(client, text) {
    /** @type {unknown} */
    let said;
    try {
      said = JSON.parse(text);
    } catch {
      client.ws.sendJson({ type: 'error', error: 'Invalid JSON' });
      return;
    }
    if (!named(said)) {
      client.ws.sendJson({ type: 'error', error: 'JSON object required' });
      return;
    }
    /** @type {Asked} */
    const msg = said;
    const t = String(msg.type || '');
    const actor = client.actor;
    const reqId = typeof msg.req_id === 'string' ? msg.req_id.slice(0, 40) : undefined;
    // (whatever it asks for: reading what was missed, and being told of a mistake, cost something too)
    if (!allowRate('ws:' + client.connId, 200, 60)) {
      client.ws.sendJson({
        type: 'error',
        ...(reqId ? { req_id: reqId } : {}),
        about: t.slice(0, 40),
        status: 429,
        error: 'Rate limit exceeded',
      });
      return;
    }
    const reply = (/** @type {boolean} */ ok, /** @type {object} */ payload) => {
      if (!reqId && ok) {
        return;
      }
      client.ws.sendJson({ type: ok ? 'ack' : 'error', ...(reqId ? { req_id: reqId } : {}), ...payload });
    };

    if (t === 'presence') {
      const r = setPresence(actor, msg);
      reply(r.ok, r.ok ? { presence: r.presence || null } : { status: r.status, error: r.error });
    } else if (t === 'typing') {
      const r = setTyping(actor, msg);
      reply(r.ok, r.ok ? { typing: r.typing } : { status: r.status, error: r.error });
    } else if (t === 'chat') {
      const r = sendMessage(actor, msg);
      reply(r.ok, r.ok ? { message: r.message, seq: r.seq } : { status: r.status, error: r.error });
    } else if (t === 'note') {
      const r = addNote(actor, msg);
      reply(r.ok, r.ok ? { note: r.note, seq: r.seq } : { status: r.status, error: r.error });
    } else if (t === 'edit') {
      const r = editMessage(actor, msg.id, msg.text);
      reply(r.ok, r.ok ? { message: r.message, seq: r.seq } : { status: r.status, error: r.error });
    } else if (t === 'delete') {
      const r = deleteMessage(actor, msg.id);
      reply(r.ok, r.ok ? { id: msg.id, seq: r.seq } : { status: r.status, error: r.error });
    } else if (t === 'resolve') {
      const r = resolveNote(actor, msg.id);
      reply(r.ok, r.ok ? { note: r.note } : { status: r.status, error: r.error });
    } else if (t === 'reopen') {
      const r = reopenNote(actor, msg.id);
      reply(r.ok, r.ok ? { note: r.note } : { status: r.status, error: r.error });
    } else if (t === 'doing') {
      const r = recordDoing(actor, msg);
      reply(r.ok, r.ok ? { doing: r.doing, seq: r.seq } : { status: r.status, error: r.error });
    } else if (t === 'seen') {
      const r = markSeen(actor, msg.seq);
      reply(r.ok, r.ok ? { unread: r.unread, last_seen_seq: r.last_seen_seq } : { error: r.error });
    } else if (t === 'missed') {
      const m = missed(Number(msg.after), Number(msg.limit));
      client.ws.sendCatchUp({ type: 'missed', ...m });
    } else if (signals.takes(t)) {
      signals.take(client, t, msg);
    } else if (t === 'ping') {
      client.ws.sendJson({ type: 'pong', at: now() });
    } else {
      client.ws.sendJson({ type: 'error', ...(reqId ? { req_id: reqId } : {}), error: 'Unknown type' });
    }
  }

  /** Handle Node http.Server `upgrade` event for `/atlas/ws` with full Host/Origin/token checks.
   * @param {Req} req @param {import('node:stream').Duplex} socket @param {Buffer} head */
  function handleUpgrade(req, socket, head) {
    const refuse = (/** @type {number} */ status, /** @type {string} */ reason) => rejectUpgrade(socket, status, reason, lingerMs);
    if (closed) {
      return refuse(503, 'Closing');
    }
    /** @type {URL} */
    let url;
    try {
      url = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      return refuse(400, 'Bad URL');
    }
    if (url.pathname !== '/atlas/ws') {
      return refuse(404, 'Not Found');
    }
    if (String(req.method || '').toUpperCase() !== 'GET') {
      return refuse(405, 'Method Not Allowed');
    }
    const upgradeHdr = String(req.headers.upgrade || '').toLowerCase();
    const connHdr = String(req.headers.connection || '').toLowerCase();
    const wsVer = String(req.headers['sec-websocket-version'] || '');
    const wsKey = req.headers['sec-websocket-key'];
    if (upgradeHdr !== 'websocket' || !connHdr.includes('upgrade')
      || wsVer !== '13' || !isValidWsKey(wsKey)) {
      return refuse(400, 'Bad WebSocket Upgrade');
    }

    const ident = identifyRequest(req, url, true);
    if (!ident.ok) {
      return refuse(ident.status, ident.error);
    }
    const actor = ident.actor;
    if (!can(actor, 'ws') || !can(actor, 'read')) {
      return refuse(actor.role === 'anonymous' ? 401 : 403, 'Unauthorized');
    }
    if (wsClients.size >= MAX_WS_CLIENTS) {
      return refuse(503, 'Too Many Connections');
    }

    acceptUpgrade(socket, wsKey);
    const connId = nextId('ws');
    const ws = attachWebSocket(socket, head, {
      maxBytes: MAX_WS_BYTES,
      maxQueueBytes: wsMaxQueueBytes,
      onText: text => {
        // (a fault in one message is that message's: it does not end the server for everyone)
        try {
          handleWsMessage(client, text);
        } catch (err) {
          console.error('atlas ws:', err);
          ws.sendJson({ type: 'error', status: 500, error: 'Server error' });
        }
      },
      lingerMs,
      onClose: (_code, reason) => {
        if (reason === 'slow reader') {
          ++wsSlowDropped;
        }
        detachWs(client);
      },
      onBytes: n => { wsBytesSent += n; },
    });
    /** @type {WsClient} */
    const client = { ws, actor, connId };
    wsClients.add(client);
    scheduleScan();
    scheduleWorktrees();

    const curSeq = store.latestSeq();
    const unreadInfo = actor.id ? store.countUnread(actor.id) : { last_seen_seq: 0, unread: 0 };
    ws.sendCatchUp({
      type: 'hello',
      seq: curSeq,
      who: actor.id,
      role: actor.role,
      people: people(),
      rooms: rooms(),
      presence: presence(),
      unread: unreadInfo.unread,
      last_seen_seq: unreadInfo.last_seen_seq,
      ...(iceServers.length ? { ice: iceServers } : {}),
    });

    const rawAfter = url.searchParams.get('after') ?? req.headers['last-event-id'];
    if (rawAfter !== undefined && rawAfter !== null && String(rawAfter).trim() !== '') {
      const catchup = missed(Number(rawAfter), MAX_MISSED_ITEMS);
      if (catchup.items.length || catchup.more > 0) {
        ws.sendCatchUp({ type: 'missed', ...catchup });
      }
    }
    ws.readHead();
  }

  // ------------------------------------------------------------------ HTTP route handling

  /** @param {Req} req @param {Res} res @param {{ aborted: boolean }} cancelled @param {CorsHeaders} corsHeaders
   * @returns {Promise<{ done: true } | { error: string } | { body: Asked }>} */
  function readJsonBody(req, res, cancelled, corsHeaders) {
    return new Promise(resolve => {
      const rejectTooBig = (/** @type {number} */ bytesReadSoFar) => {
        lastRejectedBytesRead = bytesReadSoFar;
        refuseBody(req, res, 413, {
          ...corsHeaders(req),
          'Content-Type': 'application/json; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        }, Buffer.from(JSON.stringify({ error: 'Payload too large' }), 'utf8'), { ms: lingerMs });
      };

      const cl = parseInt(req.headers['content-length'] || '0', 10);
      if (cl > MAX_HTTP_BYTES) {
        rejectTooBig(0);
        return resolve({ done: true });
      }
      /** @type {Buffer[]} */
      const chunks = [];
      let total = 0;
      let finished = false;
      const done = (/** @type {Parameters<typeof resolve>[0]} */ val) => {
        if (!finished) {
          finished = true;
          resolve(val);
        }
      };
      const onData = (/** @type {Buffer} */ part) => {
        if (finished || cancelled.aborted) {
          return;
        }
        total += part.length;
        if (total > MAX_HTTP_BYTES) {
          req.off('data', onData);
          rejectTooBig(total);
          return done({ done: true });
        }
        chunks.push(part);
      };
      req.on('data', onData);
      req.on('end', () => {
        if (finished || cancelled.aborted) {
          return done({ done: true });
        }
        const str = Buffer.concat(chunks).toString('utf8');
        if (!str.trim()) {
          return done({ body: {} });
        }
        try {
          /** @type {unknown} */
          const parsed = JSON.parse(str);
          if (!named(parsed)) {
            return done({ error: 'JSON object required' });
          }
          /** @type {Asked} */
          const body = parsed;
          return done({ body });
        } catch {
          return done({ error: 'Invalid JSON' });
        }
      });
      req.on('error', () => done({ done: true }));
    });
  }

  /** @param {Req} req @param {Res} res @param {number} status @param {object | null} obj @param {CorsHeaders} corsHeaders */
  function replyJson(req, res, status, obj, corsHeaders) {
    if (res.destroyed || res.writableEnded) {
      return;
    }
    const body = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(status, {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': body.length,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  /** @param {string | undefined} method @param {string} pathname */
  function handles(method, pathname) {
    if (pathname === '/atlas/doing'
      || pathname === '/atlas/presence'
      || pathname === '/atlas/typing'
      || pathname === '/atlas/notes'
      || pathname.startsWith('/atlas/notes/')
      || pathname === '/atlas/rooms'
      || pathname === '/atlas/messages'
      || pathname.startsWith('/atlas/messages/')
      || pathname === '/atlas/unread'
      || pathname === '/atlas/people'
      || pathname.startsWith('/atlas/people/')
      || pathname === '/atlas/news'
      || pathname === '/atlas/missed'
      || pathname === '/atlas/changed'
      || pathname === '/atlas/proposals'
      || pathname === '/atlas/reviews'
      || pathname === '/atlas/worktrees') {
      return true;
    }
    if (pathname === '/atlas/live' && (method === 'GET' || method === 'HEAD')) {
      return true;
    }
    return false;
  }

  /** @param {Req} req @param {Res} res @param {URL} url @param {{ aborted: boolean }} cancelled @param {{ corsHeaders: CorsHeaders }} opts */
  async function handleHttp(req, res, url, cancelled, { corsHeaders }) {
    const method = req.method;
    const pathname = url.pathname;
    const isSse = pathname === '/atlas/live' && method === 'GET';
    const ident = identifyRequest(req, url, isSse);
    if (!ident.ok) {
      return replyJson(req, res, ident.status, { error: ident.error }, corsHeaders);
    }
    const actor = ident.actor;

    if (isSse) {
      if (!can(actor, 'read')) {
        return replyJson(req, res, 401, { error: 'Unauthorized' }, corsHeaders);
      }
      if (sseClients.size >= MAX_SSE_CLIENTS) {
        return replyJson(req, res, 503, { error: 'Too many connections' }, corsHeaders);
      }
      res.writeHead(200, {
        ...corsHeaders(req),
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Content-Type-Options': 'nosniff',
        'X-Accel-Buffering': 'no',
      });
      const client = attachSse(res, actor);
      if (!client) {
        return;
      }
      const curSeq = store.latestSeq();
      const helloData = {
        seq: curSeq,
        who: actor.id,
        role: actor.role,
        people: people(),
        rooms: rooms(),
        presence: presence(),
      };
      const hello = `id: ${curSeq}\nevent: hello\ndata: ${JSON.stringify(helloData)}\n\n`;
      writeSse(client, hello, true);

      const rawAfter = url.searchParams.get('after') ?? req.headers['last-event-id'];
      if (rawAfter !== undefined && rawAfter !== null && String(rawAfter).trim() !== '') {
        const catchup = missed(Number(rawAfter), MAX_MISSED_ITEMS);
        if (catchup.items.length || catchup.more > 0) {
          const msg = `id: ${catchup.seq}\nevent: missed\ndata: ${JSON.stringify(catchup)}\n\n`;
          writeSse(client, msg, true);
        }
      }
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      if (!can(actor, 'read')) {
        return replyJson(req, res, 401, { error: 'Unauthorized' }, corsHeaders);
      }
      if (pathname === '/atlas/people') {
        return replyJson(req, res, 200, people(), corsHeaders);
      }
      if (pathname === '/atlas/rooms') {
        return replyJson(req, res, 200, rooms(), corsHeaders);
      }
      if (pathname === '/atlas/unread') {
        const r = unreadFor(actor);
        return replyJson(req, res, r.status, r.ok ? r : { error: r.error }, corsHeaders);
      }
      if (pathname === '/atlas/messages') {
        const q = url.searchParams.get('q') || '';
        const room = url.searchParams.get('room') || undefined;
        const thread = url.searchParams.get('thread') || undefined;
        const place = url.searchParams.get('place') || undefined;
        const inc = url.searchParams.get('deleted') === '1';
        const limit = url.searchParams.get('limit');
        const found = messages({
          q: q || undefined,
          room_id: room,
          thread_id: thread,
          place_id: place,
          includeDeleted: inc,
          limit: limit ? Number(limit) : undefined,
        });
        return replyJson(req, res, 200, found, corsHeaders);
      }
      if (pathname === '/atlas/notes') {
        const on = url.searchParams.get('on') || url.searchParams.get('id') || undefined;
        const inc = url.searchParams.get('deleted') === '1';
        return replyJson(req, res, 200, notes(on, { includeDeleted: inc }), corsHeaders);
      }
      if (pathname === '/atlas/changed') {
        if (actor.role !== 'owner') return replyJson(req, res, 403, { error: 'Only the owner sees what is not committed' }, corsHeaders);
        const got = await changed(url.searchParams.get('who') || '', url.searchParams.get('id') || '');
        return got ? replyJson(req, res, 200, got, corsHeaders) : replyJson(req, res, 404, { error: 'No such change now' }, corsHeaders);
      }
      if (pathname === '/atlas/missed') {
        const rawAfter = url.searchParams.get('after') ?? req.headers['last-event-id'] ?? '0';
        const limit = url.searchParams.get('limit');
        const type = url.searchParams.get('type') || '';
        const resMissed = missed(Number(rawAfter), limit ? Number(limit) : MAX_MISSED_ITEMS, type);
        return replyJson(req, res, 200, resMissed, corsHeaders);
      }
      if (pathname === '/atlas/news') {
        const rawAfter = url.searchParams.get('after');
        if (rawAfter !== null && rawAfter !== '') {
          const limit = url.searchParams.get('limit');
          const resMissed = missed(
            Number(rawAfter),
            limit ? Number(limit) : MAX_MISSED_ITEMS,
            'doing'
          );
          return replyJson(req, res, 200, resMissed, corsHeaders);
        }
        const since = url.searchParams.get('since');
        return replyJson(req, res, 200, news(since !== null ? Number(since) : undefined), corsHeaders);
      }
      if (pathname === '/atlas/presence') {
        return replyJson(req, res, 200, presence(), corsHeaders);
      }
      if (pathname === '/atlas/proposals') {
        const on = url.searchParams.get('on') || url.searchParams.get('id') || undefined;
        return replyJson(req, res, 200, proposals(on), corsHeaders);
      }
      if (pathname === '/atlas/reviews') {
        const cid = url.searchParams.get('change_id') || undefined;
        return replyJson(req, res, 200, reviews(cid), corsHeaders);
      }
      if (pathname === '/atlas/worktrees') {
        return replyJson(req, res, 200, worktrees(), corsHeaders);
      }
      return replyJson(req, res, 404, { error: 'Not found' }, corsHeaders);
    }

    if (method === 'DELETE') {
      if (pathname === '/atlas/presence') {
        if (!can(actor, 'presence')) {
          const st = actor.role === 'anonymous' ? 401 : 403;
          return replyJson(req, res, st, { error: 'Forbidden' }, corsHeaders);
        }
        clearPresence(actor.id);
        return replyJson(req, res, 200, { ok: true }, corsHeaders);
      }
      if (pathname.startsWith('/atlas/messages/')) {
        /** @type {string} */
        let mid;
        try {
          mid = decodeURIComponent(pathname.slice('/atlas/messages/'.length));
        } catch {
          return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
        }
        const r = deleteMessage(actor, mid);
        return replyJson(req, res, r.status, r.ok ? r.message : { error: r.error }, corsHeaders);
      }
      if (pathname.startsWith('/atlas/notes/')) {
        /** @type {string} */
        let nid;
        try {
          nid = decodeURIComponent(pathname.slice('/atlas/notes/'.length));
        } catch {
          return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
        }
        const r = deleteNote(actor, nid);
        return replyJson(req, res, r.status, r.ok ? r.note : { error: r.error }, corsHeaders);
      }
      if (pathname.startsWith('/atlas/people/')) {
        /** @type {string} */
        let pid;
        try {
          pid = decodeURIComponent(pathname.slice('/atlas/people/'.length));
        } catch {
          return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
        }
        const r = revokePerson(actor, pid);
        return replyJson(req, res, r.status, r.ok ? { ok: true, id: r.id } : { error: r.error }, corsHeaders);
      }
      return replyJson(req, res, 405, { error: 'Method not allowed' }, corsHeaders);
    }

    if (method !== 'POST' && method !== 'PATCH') {
      return replyJson(req, res, 405, { error: 'Method not allowed' }, corsHeaders);
    }

    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (ct && !ct.includes('application/json') && !ct.includes('text/plain')) {
      return replyJson(req, res, 415, { error: 'Content-Type must be application/json' }, corsHeaders);
    }

    const parsed = await readJsonBody(req, res, cancelled, corsHeaders);
    if ('done' in parsed) {
      return;
    }
    if ('error' in parsed) {
      return replyJson(req, res, 400, { error: parsed.error }, corsHeaders);
    }
    const body = parsed.body;
    if (method === 'POST' && pathname === '/atlas/notes/answer') {
      const result = answer(actor, body.answers);
      return replyJson(req, res, result.status, result, corsHeaders);
    }

    if (method === 'PATCH' && pathname.startsWith('/atlas/messages/')) {
      /** @type {string} */
      let mid;
      try {
        mid = decodeURIComponent(pathname.slice('/atlas/messages/'.length));
      } catch {
        return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
      }
      const r = editMessage(actor, mid, body.text);
      const out = r.ok ? { message: r.message, refs: r.refs, mentions: r.mentions } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }

    if (pathname === '/atlas/doing') {
      const r = recordDoing(actor, body);
      const out = r.ok ? { ok: true, doing: r.doing, joined: r.joined, seq: r.seq } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }
    if (pathname === '/atlas/presence') {
      const r = setPresence(actor, body);
      const out = r.ok ? { ok: true, presence: r.presence || null } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }
    if (pathname === '/atlas/typing') {
      const r = setTyping(actor, body);
      const out = r.ok ? { ok: true, typing: r.typing } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }
    if (pathname === '/atlas/rooms') {
      const r = ensureRoom(actor, body);
      return replyJson(req, res, r.status, r.ok ? { room: r.room } : { error: r.error }, corsHeaders);
    }
    if (pathname === '/atlas/unread') {
      const r = markSeen(actor, body.seq);
      return replyJson(req, res, r.status, r.ok ? r : { error: r.error }, corsHeaders);
    }
    if (pathname === '/atlas/messages') {
      const r = sendMessage(actor, body);
      const out = r.ok
        ? { message: r.message, refs: r.refs, mentions: r.mentions, seq: r.seq }
        : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }
    if (pathname.startsWith('/atlas/messages/')) {
      const rest = pathname.slice('/atlas/messages/'.length);
      const slash = rest.lastIndexOf('/');
      if (slash > 0) {
        /** @type {string} */
        let mid;
        try {
          mid = decodeURIComponent(rest.slice(0, slash));
        } catch {
          return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
        }
        const sub = rest.slice(slash + 1);
        if (sub === 'edit') {
          const r = editMessage(actor, mid, body.text);
          const out = r.ok ? { message: r.message, refs: r.refs, mentions: r.mentions } : { error: r.error };
          return replyJson(req, res, r.status, out, corsHeaders);
        }
        if (sub === 'delete') {
          const r = deleteMessage(actor, mid);
          return replyJson(req, res, r.status, r.ok ? r.message : { error: r.error }, corsHeaders);
        }
      }
    }
    if (pathname === '/atlas/people') {
      if (body.action === 'invite') {
        const r = createInvite(actor, body);
        const out = r.ok ? { person: r.person, role: r.role, token: r.token } : { error: r.error };
        return replyJson(req, res, r.status, out, corsHeaders);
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
      const out = r.ok ? { review: r.review, proposal: r.proposal, note: r.note } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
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
        const out = r.ok ? { review: r.review, proposal: r.proposal, note: r.note } : { error: r.error };
        return replyJson(req, res, r.status, out, corsHeaders);
      }
      const r = addNote(actor, body);
      const out = r.ok ? { note: r.note, mentions: r.mentions, refs: r.refs } : { error: r.error };
      return replyJson(req, res, r.status, out, corsHeaders);
    }
    if (pathname.startsWith('/atlas/notes/')) {
      const rest = pathname.slice('/atlas/notes/'.length);
      const slash = rest.lastIndexOf('/');
      if (slash > 0) {
        /** @type {string} */
        let nid;
        try {
          nid = decodeURIComponent(rest.slice(0, slash));
        } catch {
          return replyJson(req, res, 400, { error: 'Bad id' }, corsHeaders);
        }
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

  const keepalive = setInterval(() => {
    for (const client of [...sseClients]) {
      writeSse(client, ': ping\n\n');
    }
    // (a peer that died without a word, or a laptop that sleeps, answers no ping: TCP alone takes minutes to notice)
    for (const client of [...wsClients]) {
      client.ws.stillThere();
    }
    // (someone who said where they are by a plain request has no connection whose end would say they left)
    const cutoff = now() - presenceTtlMs;
    for (const [who, p] of [...presenceMap]) {
      if (p.at < cutoff && !isConnected(who)) {
        clearPresence(who);
      }
    }
  }, opts.keepaliveMs ?? KEEPALIVE_MS);
  keepalive.unref();

  function stats() {
    return {
      storeKind: store.kind,
      fts5: store.fts5,
      sseClients: sseClients.size,
      wsClients: wsClients.size,
      people: store.listPeople().length,
      tokens: tokenCache.length,
      presence: presenceMap.size,
      typing: typingMap.size,
      news: store.listDoing(undefined, 2000).length,
      notes: store.listMessages().length,
      proposals: store.listProposals().length,
      rateBuckets: rateBuckets.size,
      worktrees: worktreeCache.size,
      wtWatchers: wtWatchers.size,
      eventSeq: store.latestSeq(),
      sseBytesSent,
      wsBytesSent,
      ...signals.stats(),
      wsSlowDropped,
      sseSlowDropped,
      presenceFlushes,
      lastRejectedBytesRead,
    };
  }

  function close() {
    if (closed) {
      return;
    }
    closed = true;
    clearInterval(keepalive);
    scheduleScan();
    if (presenceTimer) {
      clearTimeout(presenceTimer);
      presenceTimer = null;
    }
    if (worktreeTimer) {
      clearTimeout(worktreeTimer);
      clearInterval(worktreeTimer);
      worktreeTimer = null;
    }
    for (const w of wtWatchers.values()) {
      try {
        w.close();
      } catch {
        // Ignore close error.
      }
    }
    wtWatchers.clear();
    dirtyWorktrees.clear();
    for (const client of [...sseClients]) {
      try {
        client.res.end();
      } catch {
        // Ignore end error.
      }
      detachSse(client);
    }
    for (const client of [...wsClients]) {
      try {
        client.ws.close(1001, 'server closing');
      } catch {
        // Ignore close error.
      }
      detachWs(client);
    }
    sseClients.clear();
    wsClients.clear();
    if (!opts.store) {
      store.close();
    }
  }

  return {
    store,
    dbPath: store.dbPath,
    can,
    authenticateToken,
    identifyRequest,
    createInvite,
    revokePerson,
    upsertPerson,
    people,
    recordDoing,
    activity,
    news,
    missed,
    get seq() {
      return store.latestSeq();
    },
    setPresence,
    clearPresence,
    flushPresence,
    presence,
    setTyping,
    ensureRoom,
    rooms,
    sendMessage,
    editMessage,
    deleteMessage,
    messages,
    markSeen,
    unreadFor,
    answer,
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
    changed,
    broadcast,
    attachSse,
    handleUpgrade,
    handles,
    handleHttp,
    stats,
    close,
  };
}
