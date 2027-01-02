// SQLite persistence store for the live atlas, with an in-memory twin.
// Uses Node 24's built-in node:sqlite (DatabaseSync), WAL mode, foreign keys, prepared
// statements, ordered PRAGMA user_version migrations, FTS5 search (with LIKE fallback),
// and one-time import from a legacy .atlas/live.jsonl file.
// Presence, cursors, and typing are NEVER stored here.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @typedef {import('node:sqlite').DatabaseSync} Database */
/** @typedef {import('node:sqlite').SQLInputValue} SqlValue */
/** @typedef {import('../../ui/lib/atlas/index.js').Doing} Doing */
/** @typedef {import('../../ui/lib/atlas/index.js').Note} Note */
/** @typedef {import('../../ui/lib/atlas/index.js').Person} Person */
/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */
/** @typedef {'owner' | 'editor' | 'guest'} Role */
/** A person, with what they may do and the hash of their token.
 * @typedef {{ id: string, name: string, kind: Person['kind'], color: string | undefined, role: Role, tokenHash: string | null,
 *   explicitName: boolean, last_seen_seq: number, created_at: string }} Member */
/** @typedef {Pick<Member, 'id' | 'name' | 'kind' | 'role'> & { color?: string | undefined, tokenHash?: string | null,
 *   explicitName?: boolean, last_seen_seq?: number, created_at?: string }} NewMember */
/** @typedef {{ id: string, role: Role, hashBuf: Buffer }} TokenEntry */
/** A thing of the map that something was said of.
 * @typedef {{ id: string, path: string, name: string, lines: number, last_quote: string | null }} Place */
/** @typedef {{ id: string, path?: string, name?: string, lines?: number, last_quote?: string | null | undefined }} NewPlace */
/** @typedef {{ id: string, name: string, place_id: string | null, topic: string, created_at: string }} Room */
/** What hangs on a place: where it was put, and whether it is settled.
 * @typedef {{ id: string, place_id: string, moved_from?: string | undefined, quote?: string | undefined, block?: number | undefined,
 *   offset?: number | undefined, resolved_at?: string | undefined, created_at: string }} Thread */
/** @typedef {{ place_id?: string, moved_from?: string, quote?: string | null, block?: number, offset?: number,
 *   resolved_at?: string | null }} ThreadPatch */
/** Something said, in a room or in a thread.
 * @typedef {{ id: string, by: string, text: string, created_at: string, room_id?: string, thread_id?: string, parent_id?: string,
 *   refs?: string[], mentions?: string[], change_ids?: string[], edited_at?: string, deleted_at?: string }} Message */
/** @typedef {Pick<Message, 'id' | 'by' | 'text' | 'created_at'> & { room_id?: string | null, thread_id?: string | null,
 *   parent_id?: string | null | undefined, refs?: string[], mentions?: string[], change_ids?: string[] | undefined,
 *   edited_at?: string | undefined, deleted_at?: string | undefined }} NewMessage */
/** A message in a list, with where its thread hangs.
 * @typedef {Message & Partial<Pick<Note, 'on' | 'moved_from' | 'quote' | 'block' | 'offset' | 'resolved_at'>>} ListedMessage */
/** @typedef {{ room_id?: string | undefined, thread_id?: string | undefined, place_id?: string | undefined,
 *   includeDeleted?: boolean }} MessageFilter */
/** @typedef {{ id: string, on: string, change_id: string, by: string, verdict: 'accept' | 'reject' | 'comment', text: string,
 *   created_at: string }} Review */
/** A change of a thing that somebody asks for, and what was said to it.
 * @typedef {{ id: string, on: string, author: string, text: string, hash: string, seq: number, status: string, reviews: Review[],
 *   created_at: string }} Proposal */
/** A note as pages are told of it. @typedef {Note & { refs?: string[], edited_at?: string }} ToldNote */
/** What is left of a message that was deleted. @typedef {{ action: 'delete', id: string, deleted_at: string }} Gone */
/** What is said with each sort of news.
 * @typedef {{
 *   live: import('../../ui/lib/atlas/index.js').LiveEvent,
 *   changed: { ids: string[] },
 *   doing: Doing,
 *   people: { action: 'join' | 'update', person: Person } | { action: 'leave', id: string },
 *   message: { action: 'add', message: Message, refs: string[], mentions: string[] } | Gone,
 *   'message.edit': { message: Message, refs: string[], mentions: string[] } | Gone,
 *   'message.delete': { id: string, deleted_at: string },
 *   note: { action: 'add' | 'resolve' | 'reopen', note: ToldNote, mentions?: string[], refs?: string[] }
 *     | { action: 'reanchor', thread: Thread } | Gone,
 *   proposal: Proposal,
 *   review: { review: Review, proposal: Proposal, note: ToldNote | null }
 * }} Told */
/** Where and when of an event, by which it is found again.
 * @typedef {{ who?: string | null, kind?: string | null, place_id?: string | null, verb?: string | null, what?: string | null,
 *   from?: number | undefined, to?: number | undefined, branch?: string | null | undefined, at: number, until?: number | undefined }} EventFacts */
/** One event, of any sort or of one. @template {keyof Told} [K=keyof Told]
 * @typedef {{ [P in K]: EventFacts & { type: P, data: Told[P] } }[K]} StoreEvent */
/** An event as it is given to who missed it: its data as it was kept. @typedef {{ seq: number, type: string, data: unknown, at: number }} MissedEvent */
/** @typedef {{ seq: number, items: MissedEvent[], more: number, total: number }} Missed */
/** @typedef {{ message_id: string, sha: string | null }} PeerOpKept */
/** @typedef {{
 *   now?: (() => number) | undefined, dataDir?: string | undefined, dbPath?: string | undefined, persist?: boolean | undefined,
 *   memory?: boolean | undefined, forceNoSqlite?: boolean | undefined, disableFts5?: boolean, targetVersion?: number,
 *   importLegacy?: boolean, legacyJsonl?: string
 * }} StoreOptions */
/** What keeps the live atlas: SQLite, or the memory of this process.
 * @typedef {{
 *   kind: 'sqlite' | 'memory',
 *   fts5: boolean,
 *   dbPath: string | null,
 *   answerTransaction<T>(fn: () => T): T,
 *   userVersion(): number,
 *   integrityCheck(): string,
 *   checkpoint(): void,
 *   getPerson(id: string): Member | null,
 *   listPeople(): Member[],
 *   upsertPerson(p: NewMember): Member,
 *   deletePerson(id: string): void,
 *   listTokenEntries(): TokenEntry[],
 *   setLastSeenSeq(personId: string, seq: number): void,
 *   getLastSeenSeq(personId: string): number,
 *   upsertPlace(place: string | NewPlace): Place,
 *   getPlace(id: string): Place | null,
 *   ensureRoom(room: { id: string, name: string, place_id?: string | null, created_at?: string }): Room,
 *   getRoom(id: string): Room | null,
 *   listRooms(): Room[],
 *   createThread(t: Thread): Thread,
 *   getThread(id: string): Thread | null,
 *   listThreads(placeId?: string): Thread[],
 *   updateThread(id: string, patch: ThreadPatch): Thread | null,
 *   addMessage(m: NewMessage): Message,
 *   getMessage(id: string): Message | null,
 *   editMessage(id: string, patch: { text: string, refs?: string[], mentions?: string[], edited_at: string }): Message | null,
 *   deleteMessage(id: string, deletedAt: string): Message | null,
 *   listMessages(filter?: MessageFilter): ListedMessage[],
 *   searchMessages(query: string, searchOpts?: { limit?: number | undefined }): Message[],
 *   peerOp(opId: string): PeerOpKept | null,
 *   addPeerOp(opId: string, messageId: string, sha?: string | null): void,
 *   appendEvent<K extends keyof Told>(ev: StoreEvent<K>): number,
 *   updateDoingEvent(seq: number, doing: Doing): void,
 *   findRecentDoing(who: string, placeId: string, verb: string, minAt: number): { seq: number, doing: Doing | null } | null,
 *   listDoing(since?: number | null, limit?: number): Doing[],
 *   latestSeq(): number,
 *   getMissedEvents(afterSeq?: number, limit?: number, filterType?: string): Missed,
 *   countUnread(personId: string): { last_seen_seq: number, seq: number, unread: number },
 *   nextProposalSeq(placeId: string): number,
 *   addProposal(p: Omit<Proposal, 'status' | 'reviews'> & Partial<Pick<Proposal, 'status' | 'reviews'>>): Proposal,
 *   getProposal(id: string): Proposal | null,
 *   listProposals(placeId?: string): Proposal[],
 *   addProposalReview(changeId: string, revRow: Review, newStatus?: string | undefined): Proposal | null,
 *   importJsonlOnce(jsonlPath: string): { imported: number, skipped: boolean },
 *   close(): void
 * }} Store */

// The tables' rows, as the columns below have them.
/** @typedef {{ id: string, name: string, kind: Person['kind'], color: string | null, role: Role, token_hash: string | null,
 *   explicit_name: number, last_seen_seq: number, created_at: string }} PersonRow */
/** @typedef {{ id: string, name: string, place_id: string | null, topic?: string, created_at: string }} RoomRow */
/** @typedef {{ place_id: string, moved_from: string | null, quote: string | null, block: number | null, offset: number | null,
 *   resolved_at: string | null }} AnchorColumns */
/** @typedef {AnchorColumns & { id: string, created_at: string }} ThreadRow */
/** @typedef {{ id: string, room_id: string | null, thread_id: string | null, parent_id: string | null, by: string, text: string,
 *   refs_json: string | null, mentions_json: string | null, change_ids_json: string | null, created_at: string,
 *   edited_at: string | null, deleted_at: string | null }} MessageRow */
/** @typedef {{ id: string, place_id: string, author: string, text: string, hash: string, seq: number, status: string,
 *   reviews_json: string, created_at: string }} ProposalRow */
/** @typedef {{ seq: number, type: string, at: number, payload_json: string }} EventRow */
/** A question whose answers are such rows.
 * @template {object} R @typedef {{ get(...values: SqlValue[]): R | undefined, all(...values: SqlValue[]): R[] }} Query */

const require = createRequire(import.meta.url);
const MAX_MISSED = 50;
const MAX_MEM_EVENTS = 4000;

/** @type {typeof import('node:sqlite') | null | undefined} */
let cachedSqlite = undefined;
let warnedNoSqlite = false;

/** Load node:sqlite lazily so older Node runtimes can fall back cleanly without crashing. */
function loadNodeSqlite() {
  if (cachedSqlite !== undefined) {
    return cachedSqlite;
  }
  try {
    /** @type {typeof import('node:sqlite')} */ const sqlite = require('node:sqlite');
    cachedSqlite = sqlite;
  } catch {
    cachedSqlite = null;
  }
  return cachedSqlite;
}

/** Escape characters that have special meaning in SQL LIKE patterns. @param {string} str */
function escapeLike(str) {
  return String(str).replace(/[\\%_]/g, '\\$&');
}

/** Build a safe FTS5 literal phrase query so punctuation or SQL syntax cannot error FTS5. @param {string} raw */
function fts5Query(raw) {
  const clean = String(raw || '').replace(/"/g, '""').trim();
  if (!clean) {
    return '';
  }
  return `"${clean}"`;
}

// ------------------------------------------------------------------ ordered schema migrations

/** @typedef {(db: Database, nowIso: string) => void} Migration */
/** @type {Migration[]} */
const MIGRATIONS = [
  // Version 1: core tables for people, places, rooms, threads, messages, events, proposals.
  (db, nowIso) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS store_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS people (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('agent','person')),
        color TEXT,
        role TEXT NOT NULL CHECK(role IN ('owner','editor','guest')),
        token_hash TEXT,
        explicit_name INTEGER NOT NULL DEFAULT 0,
        last_seen_seq INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS places (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL DEFAULT '',
        lines INTEGER NOT NULL DEFAULT 0,
        last_quote TEXT
      );

      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS threads (
        id TEXT PRIMARY KEY,
        place_id TEXT NOT NULL REFERENCES places(id),
        moved_from TEXT,
        quote TEXT,
        block INTEGER,
        offset INTEGER,
        resolved_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_threads_place ON threads(place_id);

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        room_id TEXT REFERENCES rooms(id) ON DELETE CASCADE,
        thread_id TEXT REFERENCES threads(id) ON DELETE CASCADE,
        parent_id TEXT REFERENCES messages(id) ON DELETE SET NULL,
        by TEXT NOT NULL,
        text TEXT NOT NULL,
        refs_json TEXT,
        mentions_json TEXT,
        change_ids_json TEXT,
        created_at TEXT NOT NULL,
        edited_at TEXT,
        deleted_at TEXT,
        CHECK ((room_id IS NOT NULL) != (thread_id IS NOT NULL))
      );
      CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, created_at);

      CREATE TABLE IF NOT EXISTS events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        who TEXT,
        kind TEXT,
        place_id TEXT,
        verb TEXT,
        what TEXT,
        from_line INTEGER,
        to_line INTEGER,
        branch TEXT,
        at INTEGER NOT NULL,
        until INTEGER,
        payload_json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_events_type_at ON events(type, at DESC);
      CREATE INDEX IF NOT EXISTS idx_events_who_place ON events(who, place_id, verb, at DESC);

      CREATE TABLE IF NOT EXISTS proposals (
        id TEXT PRIMARY KEY,
        place_id TEXT NOT NULL REFERENCES places(id),
        author TEXT NOT NULL,
        text TEXT NOT NULL,
        hash TEXT NOT NULL,
        seq INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        reviews_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_proposals_place ON proposals(place_id, seq);
    `);

    const seedRoom = db.prepare(
      'INSERT OR IGNORE INTO rooms (id, name, place_id, created_at) VALUES (?, ?, NULL, ?)'
    );
    seedRoom.run('all', 'All', nowIso);
  },

  // Version 2: room topics, event timestamp index, and FTS5 message search index if available.
  (db) => {
    const cols = db.prepare('PRAGMA table_info(rooms)').all();
    const hasTopic = cols.some((/** @type {{ name?: unknown }} */ c) => c['name'] === 'topic');
    if (!hasTopic) {
      db.exec("ALTER TABLE rooms ADD COLUMN topic TEXT NOT NULL DEFAULT ''");
    }
    db.exec('CREATE INDEX IF NOT EXISTS idx_events_at ON events(at DESC)');
    try {
      db.exec(
        'CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts '
        + 'USING fts5(msg_id UNINDEXED, body)'
      );
      db.exec('DELETE FROM messages_fts');
      db.exec(
        'INSERT INTO messages_fts (msg_id, body) '
        + 'SELECT id, text FROM messages WHERE deleted_at IS NULL AND length(text) > 0'
      );
    } catch {
      // FTS5 unavailable in this SQLite build; searchMessages falls back to LIKE.
    }
  },

  // Version 3: which changes made between peers have reached this store, so that one given twice is kept once.
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS peer_ops (
        op_id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        at INTEGER NOT NULL
      ) WITHOUT ROWID;
    `);
  },
  // Version 4: what a change said, so that another of the same name is not taken for it.
  db => {
    db.exec('ALTER TABLE peer_ops ADD COLUMN sha TEXT');
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

/** What a column of JSON has in it; null: nothing, or no JSON. @param {string | null} raw @returns {unknown} */
function parseJsonSafe(raw) {
  if (typeof raw !== 'string' || !raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** @param {unknown} v @returns {v is string} */
const isText = v => typeof v === 'string';
/** @param {unknown} v @returns {v is number} */
const isNumber = v => typeof v === 'number' && Number.isFinite(v);

/** The texts in such a column. @param {string | null} raw @returns {string[]} */
function textsOf(raw) {
  const v = parseJsonSafe(raw);
  return list(v) ? v.filter(isText) : [];
}

/** @type {ReadonlySet<unknown>} */
const VERBS = new Set(['read', 'edit', 'test', 'run', 'wait', 'done', 'failed']);
/** @param {unknown} v @returns {v is Doing} */
function isDoing(v) {
  if (!named(v)) {
    return false;
  }
  /** @type {Raw<Doing>} */ const d = v;
  return isText(d.who) && isText(d.id) && isText(d.what) && VERBS.has(d.verb) && isNumber(d.at)
    && (d.kind === 'agent' || d.kind === 'person' || d.kind === 'program');
}

/** A review out of a file, or null. @param {unknown} v @returns {Review | null} */
function toReview(v) {
  /** @type {Raw<Review>} */ const r = named(v) ? v : {};
  const { id, on, change_id, by, verdict, text, created_at } = r;
  return isText(change_id) && (verdict === 'accept' || verdict === 'reject' || verdict === 'comment')
    ? { id: textOr(id), on: textOr(on), change_id, by: textOr(by), verdict, text: textOr(text), created_at: textOr(created_at) }
    : null;
}
/** @param {unknown} v */
const textOr = (v, or = '') => isText(v) ? v : or;

/** The reviews in such a column. @param {string} raw @returns {Review[]} */
function reviewsOf(raw) {
  const v = parseJsonSafe(raw);
  return list(v) ? v.map(toReview).filter(r => r !== null) : [];
}

/** The row that was written just now. @template R @param {R | undefined} row @returns {R} */
function kept(row) {
  if (row === undefined) {
    throw new Error('The store has lost the row that it wrote just now');
  }
  return row;
}
/** @template R, T @param {R | undefined} row @param {(row: R) => T} make @returns {T | null} */
const orNull = (row, make) => row ? make(row) : null;

// What the tables' rows are read by. A column that is not what the schema says is an error here, and not further on.
/** @typedef {Record<string, null | number | bigint | string | Uint8Array>} Columns */
/** @param {Columns} r @param {string} name @returns {string} */
function textIn(r, name) {
  const v = r[name];
  if (typeof v !== 'string') {
    throw new TypeError(`The store has no text in "${name}"`);
  }
  return v;
}
/** @param {Columns} r @param {string} name @returns {string | null} */
const textOrNull = (r, name) => r[name] == null ? null : textIn(r, name);
/** @param {Columns} r @param {string} name @returns {number} */
function numberIn(r, name) {
  const v = Number(r[name] ?? NaN);
  if (!Number.isFinite(v)) {
    throw new TypeError(`The store has no number in "${name}"`);
  }
  return v;
}
/** @param {Columns} r @param {string} name @returns {number | null} */
const numberOrNull = (r, name) => r[name] == null ? null : numberIn(r, name);
/** (the table takes no other) @param {Columns} r @returns {Role} */
function roleIn(r) {
  const v = r['role'];
  if (v !== 'owner' && v !== 'editor' && v !== 'guest') {
    throw new TypeError('The store has no role in "role"');
  }
  return v;
}

const asValue = (/** @type {Columns} */ r) => ({ value: textIn(r, 'value') });
const asCount = (/** @type {Columns} */ r) => ({ n: numberIn(r, 'n') });
const asSeq = (/** @type {Columns} */ r) => ({ s: numberIn(r, 's') });
/** @param {Columns} r @returns {PersonRow} */
const asPerson = r => ({
  id: textIn(r, 'id'), name: textIn(r, 'name'), kind: r['kind'] === 'agent' ? 'agent' : 'person', color: textOrNull(r, 'color'),
  role: roleIn(r), token_hash: textOrNull(r, 'token_hash'), explicit_name: numberIn(r, 'explicit_name'),
  last_seen_seq: numberIn(r, 'last_seen_seq'), created_at: textIn(r, 'created_at'),
});
const asToken = (/** @type {Columns} */ r) => ({ id: textIn(r, 'id'), role: roleIn(r), token_hash: textIn(r, 'token_hash') });
/** @param {Columns} r @returns {Place} */
const asPlace = r => ({
  id: textIn(r, 'id'), path: textIn(r, 'path'), name: textIn(r, 'name'), lines: numberIn(r, 'lines'), last_quote: textOrNull(r, 'last_quote'),
});
/** (a table of the first version has no topic) @param {Columns} r @returns {RoomRow} */
const asRoom = r => ({
  id: textIn(r, 'id'), name: textIn(r, 'name'), place_id: textOrNull(r, 'place_id'), topic: textOrNull(r, 'topic') ?? '', created_at: textIn(r, 'created_at'),
});
/** @param {Columns} r @returns {AnchorColumns} */
const asAnchor = r => ({
  place_id: textIn(r, 'place_id'), moved_from: textOrNull(r, 'moved_from'), quote: textOrNull(r, 'quote'), block: numberOrNull(r, 'block'),
  offset: numberOrNull(r, 'offset'), resolved_at: textOrNull(r, 'resolved_at'),
});
/** @param {Columns} r @returns {ThreadRow} */
const asThread = r => ({ id: textIn(r, 'id'), ...asAnchor(r), created_at: textIn(r, 'created_at') });
/** @param {Columns} r @returns {MessageRow} */
const asMessage = r => ({
  id: textIn(r, 'id'), room_id: textOrNull(r, 'room_id'), thread_id: textOrNull(r, 'thread_id'), parent_id: textOrNull(r, 'parent_id'),
  by: textIn(r, 'by'), text: textIn(r, 'text'), refs_json: textOrNull(r, 'refs_json'), mentions_json: textOrNull(r, 'mentions_json'),
  change_ids_json: textOrNull(r, 'change_ids_json'), created_at: textIn(r, 'created_at'), edited_at: textOrNull(r, 'edited_at'),
  deleted_at: textOrNull(r, 'deleted_at'),
});
/** @param {Columns} r @returns {MessageRow & AnchorColumns} */
const asPlaced = r => ({ ...asMessage(r), ...asAnchor(r) });
/** @param {Columns} r @returns {PeerOpKept} */
const asPeerOp = r => ({ message_id: textIn(r, 'message_id'), sha: textOrNull(r, 'sha') });
const asPayload = (/** @type {Columns} */ r) => ({ payload_json: textIn(r, 'payload_json') });
const asSeqPayload = (/** @type {Columns} */ r) => ({ seq: numberIn(r, 'seq'), payload_json: textIn(r, 'payload_json') });
/** @param {Columns} r @returns {EventRow} */
const asEvent = r => ({ seq: numberIn(r, 'seq'), type: textIn(r, 'type'), at: numberIn(r, 'at'), payload_json: textIn(r, 'payload_json') });
/** @param {Columns} r @returns {ProposalRow} */
const asProposal = r => ({
  id: textIn(r, 'id'), place_id: textIn(r, 'place_id'), author: textIn(r, 'author'), text: textIn(r, 'text'), hash: textIn(r, 'hash'),
  seq: numberIn(r, 'seq'), status: textIn(r, 'status'), reviews_json: textIn(r, 'reviews_json'), created_at: textIn(r, 'created_at'),
});

// ------------------------------------------------------------------ SQLite store

/** Create a SQLite-backed store at `dbPath` with WAL, FK, secure_delete, and prepared queries.
 * @param {StoreOptions} [opts] @returns {Store} */
export function createSqliteStore(opts = {}) {
  const sqlite = loadNodeSqlite();
  if (!sqlite || !sqlite.DatabaseSync) {
    throw new Error('node:sqlite DatabaseSync unavailable');
  }

  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const dbPath = opts.dbPath || path.join(opts.dataDir || '.atlas', 'atlas.sqlite');
  const maxVersion = opts.targetVersion !== undefined
    ? Math.max(1, Math.min(LATEST_SCHEMA_VERSION, opts.targetVersion))
    : LATEST_SCHEMA_VERSION;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new sqlite.DatabaseSync(dbPath);
  // (first, or two servers that start at once do not wait for each other in what follows, and one of them stops)
  db.exec('PRAGMA busy_timeout = 5000;');
  // WAL allows concurrent readers and safe crash recovery; secure_delete zeroes deleted text.
  // (two who change to it at the same moment are refused at once, whatever the timeout: so it is asked again)
  for (let tries = 0; ; ++tries) {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
      break;
    } catch (err) {
      if (tries >= 100 || !/locked|busy/.test(String(err))) {
        db.close();
        throw err;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 + Math.random() * 20);
    }
  }
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA secure_delete = ON;');

  const readVersion = () => {
    const row = db.prepare('PRAGMA user_version').get();
    return Number(row && row['user_version']) || 0;
  };
  let version = readVersion();
  const nowIso = new Date(now()).toISOString();

  while (version < maxVersion) {
    db.exec('BEGIN IMMEDIATE');
    try {
      // (asked again now that nobody else can change it: another may have done this one while we waited)
      version = readVersion();
      if (version >= maxVersion) {
        db.exec('COMMIT');
        break;
      }
      const nextVer = version + 1;
      const migrate = MIGRATIONS[nextVer - 1];
      if (!migrate) {
        throw new Error(`The store has no version ${nextVer}`);
      }
      migrate(db, nowIso);
      db.exec(`PRAGMA user_version = ${nextVer}`);
      db.exec('COMMIT');
      version = nextVer;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback error if transaction already aborted.
      }
      db.close();
      throw err;
    }
  }

  let hasFts5 = false;
  if (opts.disableFts5 !== true && version >= 2) {
    try {
      db.prepare('SELECT count(*) AS n FROM messages_fts').get();
      hasFts5 = true;
    } catch {
      hasFts5 = false;
    }
  }

  /** A question, and how a row of its answer is read. @template {object} R @param {string} sql @param {(row: Columns) => R} read @returns {Query<R>} */
  const ask = (sql, read) => {
    const q = db.prepare(sql);
    return {
      get(...values) {
        const row = q.get(...values);
        return row && read(row);
      },
      all: (...values) => q.all(...values).map(row => read(row)),
    };
  };
  // Prepared statements kept on the connection for low-latency writes and reads.
  const st = {
    getMeta: ask('SELECT value FROM store_meta WHERE key = ?', asValue),
    setMeta: db.prepare(
      'INSERT INTO store_meta (key, value) VALUES (?, ?) '
      + 'ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ),

    getPerson: ask('SELECT * FROM people WHERE id = ?', asPerson),
    listPeople: ask('SELECT * FROM people ORDER BY created_at, id', asPerson),
    upsertPerson: db.prepare(`
      INSERT INTO people (
        id, name, kind, color, role, token_hash, explicit_name, last_seen_seq, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        kind = excluded.kind,
        color = COALESCE(excluded.color, people.color),
        role = excluded.role,
        token_hash = COALESCE(excluded.token_hash, people.token_hash),
        explicit_name = MAX(people.explicit_name, excluded.explicit_name)
    `),
    deletePerson: db.prepare('DELETE FROM people WHERE id = ?'),
    listTokens: ask(
      'SELECT id, role, token_hash FROM people WHERE token_hash IS NOT NULL', asToken
    ),
    setLastSeen: db.prepare(
      'UPDATE people SET last_seen_seq = MAX(last_seen_seq, ?) WHERE id = ?'
    ),

    getPlace: ask('SELECT * FROM places WHERE id = ?', asPlace),
    upsertPlace: db.prepare(`
      INSERT INTO places (id, path, name, lines, last_quote)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        path = CASE WHEN excluded.path != '' THEN excluded.path ELSE places.path END,
        name = CASE WHEN excluded.name != '' THEN excluded.name ELSE places.name END,
        lines = CASE WHEN excluded.lines > 0 THEN excluded.lines ELSE places.lines END,
        last_quote = COALESCE(excluded.last_quote, places.last_quote)
    `),

    getRoom: ask('SELECT * FROM rooms WHERE id = ?', asRoom),
    listRooms: ask('SELECT * FROM rooms ORDER BY CASE WHEN id = \'all\' THEN 0 ELSE 1 END, id', asRoom),
    upsertRoom: db.prepare(
      'INSERT OR IGNORE INTO rooms (id, name, place_id, created_at) VALUES (?, ?, ?, ?)'
    ),

    getThread: ask('SELECT * FROM threads WHERE id = ?', asThread),
    listThreads: ask('SELECT * FROM threads ORDER BY created_at, id', asThread),
    listThreadsByPlace: ask(
      'SELECT * FROM threads WHERE place_id = ? ORDER BY created_at, id', asThread
    ),
    insertThread: db.prepare(`
      INSERT INTO threads (
        id, place_id, moved_from, quote, block, offset, resolved_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateThreadAnchor: db.prepare(`
      UPDATE threads SET
        place_id = ?, moved_from = ?, quote = ?, block = ?, offset = ?, resolved_at = ?
      WHERE id = ?
    `),

    getMsg: ask('SELECT * FROM messages WHERE id = ?', asMessage),
    insertMsg: db.prepare(`
      INSERT INTO messages (
        id, room_id, thread_id, parent_id, by, text,
        refs_json, mentions_json, change_ids_json, created_at, edited_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    editMsg: db.prepare(`
      UPDATE messages SET
        text = ?, refs_json = ?, mentions_json = ?, edited_at = ?
      WHERE id = ? AND deleted_at IS NULL
    `),
    deleteMsg: db.prepare(`
      UPDATE messages SET
        text = '', refs_json = NULL, mentions_json = NULL,
        edited_at = NULL, deleted_at = ?
      WHERE id = ?
    `),
    scrubEvents: db.prepare(`
      UPDATE events SET payload_json = ?
      WHERE type IN ('message', 'message.edit', 'note')
        AND payload_json LIKE ? ESCAPE '\\'
    `),
    listMsgByRoom: ask(
      'SELECT * FROM messages WHERE room_id = ? ORDER BY created_at, id', asMessage
    ),
    listMsgByThread: ask(
      'SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at, id', asMessage
    ),
    listAllThreadMsgs: ask(`
      SELECT m.*, t.place_id, t.moved_from, t.quote, t.block, t.offset, t.resolved_at
      FROM messages m
      JOIN threads t ON t.id = m.thread_id
      ORDER BY m.created_at, m.id
    `, asPlaced),
    listPlaceThreadMsgs: ask(`
      SELECT m.*, t.place_id, t.moved_from, t.quote, t.block, t.offset, t.resolved_at
      FROM messages m
      JOIN threads t ON t.id = m.thread_id
      WHERE t.place_id = ?
      ORDER BY m.created_at, m.id
    `, asPlaced),
    searchLike: ask(`
      SELECT * FROM messages
      WHERE deleted_at IS NULL AND text LIKE ? ESCAPE '\\'
      ORDER BY created_at DESC LIMIT ?
    `, asMessage),

    insertEvent: db.prepare(`
      INSERT INTO events (
        type, who, kind, place_id, verb, what,
        from_line, to_line, branch, at, until, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateEvent: db.prepare(`
      UPDATE events SET
        what = ?, from_line = ?, to_line = ?, branch = ?,
        at = ?, until = ?, payload_json = ?
      WHERE seq = ?
    `),
    prune: db.prepare(`DELETE FROM events WHERE type IN ('live', 'doing', 'changed')
      AND (at < ? OR seq <= (SELECT MAX(seq) FROM events) - 20000)`),
    // (not the largest there is: old news is taken out, and the count must not go back when the last of it was)
    maxSeq: ask("SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'events'), 0) AS s", asSeq),
    getPeerOp: version >= 4 ? ask('SELECT message_id, sha FROM peer_ops WHERE op_id = ?', asPeerOp) : null,
    addPeerOp: version >= 4
      ? db.prepare('INSERT OR IGNORE INTO peer_ops (op_id, message_id, at, sha) VALUES (?, ?, ?, ?)')
      : null,
    missedAll: ask(
      'SELECT seq, type, at, payload_json FROM events WHERE seq > ? ORDER BY seq DESC LIMIT ?', asEvent
    ),
    missedType: ask(
      'SELECT seq, type, at, payload_json FROM events '
      + 'WHERE seq > ? AND type = ? ORDER BY seq DESC LIMIT ?', asEvent
    ),
    countAfterAll: ask('SELECT COUNT(*) AS n FROM events WHERE seq > ?', asCount),
    countAfterType: ask(
      'SELECT COUNT(*) AS n FROM events WHERE seq > ? AND type = ?', asCount
    ),
    countUnread: ask(
      "SELECT COUNT(*) AS n FROM events WHERE seq > ? AND type IN ('message','note') "
      + 'AND (who IS NULL OR who != ?)', asCount
    ),
    listDoing: ask(
      "SELECT payload_json FROM events WHERE type = 'doing' ORDER BY at DESC, seq DESC LIMIT ?", asPayload
    ),
    listDoingSince: ask(
      "SELECT payload_json FROM events WHERE type = 'doing' AND at >= ? "
      + 'ORDER BY at DESC, seq DESC LIMIT ?', asPayload
    ),
    findRecentDoing: ask(
      "SELECT seq, payload_json FROM events WHERE type = 'doing' "
      + 'AND who = ? AND place_id = ? AND verb = ? AND at >= ? '
      + 'ORDER BY at DESC, seq DESC LIMIT 1', asSeqPayload
    ),

    insertProp: db.prepare(`
      INSERT INTO proposals (
        id, place_id, author, text, hash, seq, status, reviews_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    getProp: ask('SELECT * FROM proposals WHERE id = ?', asProposal),
    listProps: ask('SELECT * FROM proposals ORDER BY created_at, id', asProposal),
    listPropsByPlace: ask(
      'SELECT * FROM proposals WHERE place_id = ? ORDER BY seq, id', asProposal
    ),
    maxPropSeq: ask(
      'SELECT COALESCE(MAX(seq), 0) AS s FROM proposals WHERE place_id = ?', asSeq
    ),
    updatePropReview: db.prepare(
      'UPDATE proposals SET status = ?, reviews_json = ? WHERE id = ?'
    ),
  };
  // what was done is kept for a month, and no more than the last 20,000 of it; notes and messages are kept
  st.prune.run(Date.now() - 30 * 86400000);


  const fts = hasFts5 ? {
    insert: db.prepare('INSERT INTO messages_fts (msg_id, body) VALUES (?, ?)'),
    remove: db.prepare('DELETE FROM messages_fts WHERE msg_id = ?'),
    search: ask(`
      SELECT m.* FROM messages_fts f
      JOIN messages m ON m.id = f.msg_id
      WHERE f.body MATCH ? AND m.deleted_at IS NULL
      ORDER BY bm25(messages_fts), m.created_at DESC
      LIMIT ?
    `, asMessage),
  } : null;

  let txDepth = 0;

  /** @template T @param {() => T} fn @returns {T} */
  function runTx(fn) {
    if (txDepth > 0) {
      ++txDepth;
      try {
        return fn();
      } finally {
        --txDepth;
      }
    }
    db.exec('BEGIN IMMEDIATE');
    ++txDepth;
    try {
      const res = fn();
      db.exec('COMMIT');
      return res;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure.
      }
      throw err;
    } finally {
      --txDepth;
    }
  }

  /** @param {PersonRow} r @returns {Member} */
  function rowToPerson(r) {
    return {
      id: r.id,
      name: r.name,
      kind: r.kind,
      color: r.color || undefined,
      role: r.role,
      tokenHash: r.token_hash || null,
      explicitName: !!r.explicit_name,
      last_seen_seq: Number(r.last_seen_seq) || 0,
      created_at: r.created_at,
    };
  }

  /** @param {RoomRow} r @returns {Room} */
  function rowToRoom(r) {
    return {
      id: r.id,
      name: r.name,
      place_id: r.place_id || null,
      topic: r.topic || '',
      created_at: r.created_at,
    };
  }

  /** @param {ThreadRow} r @returns {Thread} */
  function rowToThread(r) {
    return {
      id: r.id,
      place_id: r.place_id,
      moved_from: r.moved_from || undefined,
      quote: r.quote != null ? r.quote : undefined,
      block: r.block != null ? Number(r.block) : undefined,
      offset: r.offset != null ? Number(r.offset) : undefined,
      resolved_at: r.resolved_at || undefined,
      created_at: r.created_at,
    };
  }

  /** @param {MessageRow} r @returns {Message} */
  function rowToMessage(r) {
    /** @type {Message} */ const out = {
      id: r.id,
      by: r.by,
      text: r.text,
      created_at: r.created_at,
    };
    if (r.room_id) {
      out.room_id = r.room_id;
    }
    if (r.thread_id) {
      out.thread_id = r.thread_id;
    }
    if (r.parent_id) {
      out.parent_id = r.parent_id;
    }
    const refs = textsOf(r.refs_json);
    if (refs.length) {
      out.refs = refs;
    }
    const mentions = textsOf(r.mentions_json);
    if (mentions.length) {
      out.mentions = mentions;
    }
    const cids = textsOf(r.change_ids_json);
    if (cids.length) {
      out.change_ids = cids;
    }
    if (r.edited_at) {
      out.edited_at = r.edited_at;
    }
    if (r.deleted_at) {
      out.deleted_at = r.deleted_at;
    }
    return out;
  }

  /** @param {ProposalRow} r @returns {Proposal} */
  function rowToProposal(r) {
    return {
      id: r.id,
      on: r.place_id,
      author: r.author,
      text: r.text,
      hash: r.hash,
      seq: Number(r.seq),
      status: r.status,
      reviews: reviewsOf(r.reviews_json),
      created_at: r.created_at,
    };
  }

  /** @param {string | NewPlace} place */
  function ensurePlaceRow(place) {
    /** @type {NewPlace} */
    const p = typeof place === 'string' ? { id: place } : place;
    const id = p.id;
    const pPath = p.path || '';
    const pName = p.name || id;
    const pLines = isNumber(p.lines) ? p.lines : 0;
    const pQuote = p.last_quote ?? null;
    st.upsertPlace.run(id, pPath, pName, pLines, pQuote);
  }

  let closed = false;

  /** @type {Store} */
  const api = {
    kind: 'sqlite',
    answerTransaction: runTx,
    fts5: hasFts5,
    dbPath,

    userVersion() {
      const r = db.prepare('PRAGMA user_version').get();
      return Number(r && r['user_version']) || 0;
    },

    integrityCheck() {
      const r = db.prepare('PRAGMA integrity_check').get();
      return r ? String(r['integrity_check']) : 'error';
    },

    checkpoint() {
      if (closed) {
        return;
      }
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      } catch {
        // Busy writer in another process; WAL remains valid.
      }
    },

    // --- people ---
    getPerson(id) {
      return orNull(st.getPerson.get(id), rowToPerson);
    },

    listPeople() {
      return st.listPeople.all().map(rowToPerson);
    },

    upsertPerson(p) {
      const created = p.created_at || new Date(now()).toISOString();
      const lastSeen = isNumber(p.last_seen_seq) ? p.last_seen_seq : 0;
      st.upsertPerson.run(
        p.id,
        p.name,
        p.kind,
        p.color || null,
        p.role,
        p.tokenHash || null,
        p.explicitName ? 1 : 0,
        lastSeen,
        created
      );
      return rowToPerson(kept(st.getPerson.get(p.id)));
    },

    deletePerson(id) {
      st.deletePerson.run(id);
    },

    listTokenEntries() {
      return st.listTokens.all().map(r => ({
        id: r.id,
        role: r.role,
        hashBuf: Buffer.from(r.token_hash, 'hex'),
      }));
    },

    setLastSeenSeq(personId, seq) {
      const n = Math.max(0, Math.floor(Number(seq) || 0));
      st.setLastSeen.run(n, personId);
    },

    getLastSeenSeq(personId) {
      const p = st.getPerson.get(personId);
      return p ? Number(p.last_seen_seq) || 0 : 0;
    },

    // --- places ---
    upsertPlace(place) {
      ensurePlaceRow(place);
      const id = typeof place === 'string' ? place : place.id;
      return kept(st.getPlace.get(id));
    },

    getPlace(id) {
      return st.getPlace.get(id) || null;
    },

    // --- rooms ---
    ensureRoom(room) {
      return runTx(() => {
        if (room.place_id) {
          ensurePlaceRow({ id: room.place_id, name: room.name || room.place_id });
        }
        const created = room.created_at || new Date(now()).toISOString();
        st.upsertRoom.run(room.id, room.name, room.place_id || null, created);
        return rowToRoom(kept(st.getRoom.get(room.id)));
      });
    },

    getRoom(id) {
      return orNull(st.getRoom.get(id), rowToRoom);
    },

    listRooms() {
      return st.listRooms.all().map(rowToRoom);
    },

    // --- threads ---
    createThread(t) {
      return runTx(() => {
        ensurePlaceRow({ id: t.place_id, last_quote: t.quote ?? null });
        st.insertThread.run(
          t.id,
          t.place_id,
          t.moved_from || null,
          t.quote != null ? t.quote : null,
          t.block != null ? t.block : null,
          t.offset != null ? t.offset : null,
          t.resolved_at || null,
          t.created_at
        );
        return rowToThread(kept(st.getThread.get(t.id)));
      });
    },

    getThread(id) {
      return orNull(st.getThread.get(id), rowToThread);
    },

    listThreads(placeId) {
      const rows = placeId ? st.listThreadsByPlace.all(placeId) : st.listThreads.all();
      return rows.map(rowToThread);
    },

    updateThread(id, patch) {
      return runTx(() => {
        const cur = st.getThread.get(id);
        if (!cur) {
          return null;
        }
        const placeId = patch.place_id !== undefined ? patch.place_id : cur.place_id;
        ensurePlaceRow({
          id: placeId,
          last_quote: patch.quote !== undefined ? patch.quote : cur.quote,
        });
        const movedFrom = patch.moved_from !== undefined ? patch.moved_from : cur.moved_from;
        const quote = patch.quote !== undefined ? patch.quote : cur.quote;
        const block = patch.block !== undefined ? patch.block : cur.block;
        const offset = patch.offset !== undefined ? patch.offset : cur.offset;
        const resolved = 'resolved_at' in patch ? patch.resolved_at : cur.resolved_at;
        st.updateThreadAnchor.run(
          placeId,
          movedFrom || null,
          quote != null ? quote : null,
          block != null ? block : null,
          offset != null ? offset : null,
          resolved || null,
          id
        );
        return orNull(st.getThread.get(id), rowToThread);
      });
    },

    // --- messages ---
    addMessage(m) {
      return runTx(() => {
        const refsJson = m.refs && m.refs.length ? JSON.stringify(m.refs) : null;
        const mentJson = m.mentions && m.mentions.length ? JSON.stringify(m.mentions) : null;
        const cidJson = m.change_ids && m.change_ids.length
          ? JSON.stringify(m.change_ids)
          : null;
        st.insertMsg.run(
          m.id,
          m.room_id || null,
          m.thread_id || null,
          m.parent_id || null,
          m.by,
          m.text,
          refsJson,
          mentJson,
          cidJson,
          m.created_at,
          m.edited_at || null,
          m.deleted_at || null
        );
        if (fts && !m.deleted_at && m.text) {
          fts.insert.run(m.id, m.text);
        }
        return rowToMessage(kept(st.getMsg.get(m.id)));
      });
    },

    getMessage(id) {
      return orNull(st.getMsg.get(id), rowToMessage);
    },

    editMessage(id, patch) {
      return runTx(() => {
        const refsJson = patch.refs && patch.refs.length ? JSON.stringify(patch.refs) : null;
        const mentJson = patch.mentions && patch.mentions.length
          ? JSON.stringify(patch.mentions)
          : null;
        st.editMsg.run(patch.text, refsJson, mentJson, patch.edited_at, id);
        if (fts) {
          fts.remove.run(id);
          if (patch.text) {
            fts.insert.run(id, patch.text);
          }
        }
        return orNull(st.getMsg.get(id), rowToMessage);
      });
    },

    deleteMessage(id, deletedAt) {
      const res = runTx(() => {
        const row = st.getMsg.get(id);
        if (!row) {
          return null;
        }
        st.deleteMsg.run(deletedAt, id);
        if (fts) {
          fts.remove.run(id);
        }
        // Scrub any historical event copies so nothing of the deleted text remains on disk.
        const tombstone = JSON.stringify({ action: 'delete', id, deleted_at: deletedAt });
        const needle = `%"id":"${escapeLike(id)}"%`;
        st.scrubEvents.run(tombstone, needle);
        return orNull(st.getMsg.get(id), rowToMessage);
      });
      // Checkpoint WAL so secure_delete zeroes are flushed into the main file too.
      api.checkpoint();
      return res;
    },

    listMessages(filter = {}) {
      const inc = !!filter.includeDeleted;
      /** @type {(MessageRow & Partial<AnchorColumns>)[]} */
      let rows;
      if (filter.room_id) {
        rows = st.listMsgByRoom.all(filter.room_id);
      } else if (filter.thread_id) {
        rows = st.listMsgByThread.all(filter.thread_id);
      } else if (filter.place_id) {
        rows = st.listPlaceThreadMsgs.all(filter.place_id);
      } else {
        rows = st.listAllThreadMsgs.all();
      }
      /** @type {ListedMessage[]} */
      const out = [];
      for (const r of rows) {
        if (!inc && r.deleted_at) {
          continue;
        }
        /** @type {ListedMessage} */
        const m = rowToMessage(r);
        if (r.place_id) {
          m.on = r.place_id;
          if (r.moved_from) {
            m.moved_from = r.moved_from;
          }
          if (r.quote != null && !r.parent_id) {
            m.quote = r.quote;
          }
          if (r.block != null && !r.parent_id) {
            m.block = Number(r.block);
          }
          if (r.offset != null && !r.parent_id) {
            m.offset = Number(r.offset);
          }
          if (r.resolved_at) {
            m.resolved_at = r.resolved_at;
          }
        }
        out.push(m);
      }
      return out;
    },

    searchMessages(query, searchOpts = {}) {
      const q = String(query || '').trim();
      if (!q) {
        return [];
      }
      const limit = Math.max(1, Math.min(100, Number(searchOpts.limit) || 50));
      /** @type {MessageRow[]} */
      let rows;
      if (fts) {
        const expr = fts5Query(q);
        try {
          rows = fts.search.all(expr, limit);
        } catch {
          rows = st.searchLike.all(`%${escapeLike(q)}%`, limit);
        }
      } else {
        rows = st.searchLike.all(`%${escapeLike(q)}%`, limit);
      }
      return rows.map(rowToMessage);
    },

    // --- events & doing ---
    /** What a change between peers was kept as (`message_id`, `sha` of what it said); null: it has not come. */
    peerOp(opId) {
      return (st.getPeerOp && st.getPeerOp.get(opId)) || null;
    },

    addPeerOp(opId, messageId, sha = null) {
      if (st.addPeerOp) {
        st.addPeerOp.run(opId, messageId, now(), sha);
      }
    },

    appendEvent(ev) {
      const payload = JSON.stringify(ev.data);
      const info = st.insertEvent.run(
        ev.type,
        ev.who || null,
        ev.kind || null,
        ev.place_id || null,
        ev.verb || null,
        ev.what || null,
        ev.from !== undefined ? ev.from : null,
        ev.to !== undefined ? ev.to : null,
        ev.branch || null,
        ev.at,
        ev.until !== undefined ? ev.until : null,
        payload
      );
      return Number(info.lastInsertRowid);
    },

    updateDoingEvent(seq, doing) {
      st.updateEvent.run(
        doing.what || null,
        doing.from !== undefined ? doing.from : null,
        doing.to !== undefined ? doing.to : null,
        doing.branch || null,
        doing.at,
        doing.until !== undefined ? doing.until : null,
        JSON.stringify(doing),
        seq
      );
    },

    findRecentDoing(who, placeId, verb, minAt) {
      const r = st.findRecentDoing.get(who, placeId, verb, minAt);
      if (!r) {
        return null;
      }
      const doing = parseJsonSafe(r.payload_json);
      return { seq: Number(r.seq), doing: isDoing(doing) ? doing : null };
    },

    listDoing(since, limit = 2000) {
      const cap = Math.max(1, Math.min(2000, Number(limit) || 2000));
      const rows = since !== undefined && since !== null && Number.isFinite(Number(since))
        ? st.listDoingSince.all(Number(since), cap)
        : st.listDoing.all(cap);
      /** @type {Doing[]} */
      const out = [];
      for (const r of rows) {
        const d = parseJsonSafe(r.payload_json);
        if (isDoing(d)) {
          out.push(d);
        }
      }
      return out;
    },

    latestSeq() {
      const r = st.maxSeq.get();
      return Number(r && r.s) || 0;
    },

    getMissedEvents(afterSeq = 0, limit = MAX_MISSED, filterType = '') {
      const after = Math.max(0, Math.floor(Number(afterSeq) || 0));
      const cap = Math.max(1, Math.min(MAX_MISSED, Math.floor(Number(limit) || MAX_MISSED)));
      const curSeq = api.latestSeq();
      if (after >= curSeq) {
        return { seq: curSeq, items: [], more: 0, total: 0 };
      }
      const totalRow = filterType
        ? st.countAfterType.get(after, filterType)
        : st.countAfterAll.get(after);
      const total = Number(totalRow && totalRow.n) || 0;
      const rows = filterType
        ? st.missedType.all(after, filterType, cap)
        : st.missedAll.all(after, cap);
      rows.reverse();
      const items = rows.map(r => ({
        seq: Number(r.seq),
        type: r.type,
        data: parseJsonSafe(r.payload_json) ?? {},
        at: Number(r.at),
      }));
      const more = Math.max(0, total - items.length);
      return { seq: curSeq, items, more, total };
    },

    countUnread(personId) {
      const lastSeen = api.getLastSeenSeq(personId);
      const r = st.countUnread.get(lastSeen, personId);
      return {
        last_seen_seq: lastSeen,
        seq: api.latestSeq(),
        unread: Number(r && r.n) || 0,
      };
    },

    // --- proposals & reviews ---
    nextProposalSeq(placeId) {
      const r = st.maxPropSeq.get(placeId);
      return (Number(r && r.s) || 0) + 1;
    },

    addProposal(p) {
      return runTx(() => {
        ensurePlaceRow(p.on);
        st.insertProp.run(
          p.id,
          p.on,
          p.author,
          p.text,
          p.hash,
          p.seq,
          p.status || 'pending',
          JSON.stringify(p.reviews || []),
          p.created_at
        );
        return rowToProposal(kept(st.getProp.get(p.id)));
      });
    },

    getProposal(id) {
      return orNull(st.getProp.get(id), rowToProposal);
    },

    listProposals(placeId) {
      const rows = placeId ? st.listPropsByPlace.all(placeId) : st.listProps.all();
      return rows.map(rowToProposal);
    },

    addProposalReview(changeId, revRow, newStatus) {
      return runTx(() => {
        const cur = st.getProp.get(changeId);
        if (!cur) {
          return null;
        }
        const revs = reviewsOf(cur.reviews_json);
        revs.push(revRow);
        const status = newStatus || cur.status;
        st.updatePropReview.run(status, JSON.stringify(revs), changeId);
        return orNull(st.getProp.get(changeId), rowToProposal);
      });
    },

    // --- one-time legacy live.jsonl import ---
    importJsonlOnce(jsonlPath) {
      const already = st.getMeta.get('imported_jsonl');
      if (already) {
        return { imported: 0, skipped: true };
      }
      if (!jsonlPath || !fs.existsSync(jsonlPath)) {
        return { imported: 0, skipped: false };
      }
      /** @type {string} */
      let raw;
      try {
        raw = fs.readFileSync(jsonlPath, 'utf8');
      } catch {
        return { imported: 0, skipped: false };
      }
      let imported = 0;
      runTx(() => {
        for (const line of raw.split('\n')) {
          if (!line) {
            continue;
          }
          const rec = parseJsonSafe(line);
          if (!named(rec) || rec['t'] === 'presence') {
            continue;
          }
          importRecordIntoStore(api, rec);
          ++imported;
        }
        st.setMeta.run('imported_jsonl', new Date(now()).toISOString());
      });
      return { imported, skipped: false };
    },

    close() {
      if (closed) {
        return;
      }
      closed = true;
      try {
        db.close();
      } catch {
        // Ignore double-close.
      }
    },
  };

  return api;
}

/** Shared importer used by both SQLite and in-memory stores for legacy live.jsonl replay. What a line does not say of itself is
 * left empty, and a line that does not say what it is of is passed over.
 * @param {Store} store @param {Raw<{ t: string, id: string, person: Member, tokenHash: string, doing: Doing, note: Note, patch: Note,
 *   proposal: Proposal, review: Review }>} rec */
function importRecordIntoStore(store, rec) {
  const id = textOr(rec.id);
  if (rec.t === 'person' && named(rec.person)) {
    /** @type {Raw<Member>} */ const p = rec.person;
    if (isText(p.id) && p.id) {
      store.upsertPerson({
        id: p.id,
        name: textOr(p.name, p.id),
        kind: p.kind === 'agent' ? 'agent' : 'person',
        color: textOr(p.color) || undefined,
        role: p.role === 'owner' || p.role === 'editor' ? p.role : 'guest',
        explicitName: !!p.explicitName,
        last_seen_seq: Number(p.last_seen_seq) || 0,
        created_at: textOr(p.created_at),
        tokenHash: textOr(rec.tokenHash) || null,
      });
    }
  } else if (rec.t === 'revoke' && id) {
    store.deletePerson(id);
  } else if (rec.t === 'doing' && isDoing(rec.doing)) {
    const d = rec.doing;
    store.appendEvent({
      type: 'doing',
      who: d.who,
      kind: d.kind,
      place_id: d.id,
      verb: d.verb,
      what: d.what,
      from: d.from,
      to: d.to,
      branch: d.branch,
      at: d.at,
      until: d.until,
      data: d,
    });
  } else if (rec.t === 'note' && named(rec.note)) {
    /** @type {Raw<Note>} */ const n = rec.note;
    const nid = textOr(n.id);
    const on = textOr(n.on);
    if (!nid || !on) {
      return;
    }
    const tid = textOr(n.thread_id) || nid;
    const created = textOr(n.created_at);
    if (!store.getThread(tid)) {
      store.createThread({
        id: tid,
        place_id: on,
        moved_from: textOr(n.moved_from) || undefined,
        quote: isText(n.quote) ? n.quote : undefined,
        block: isNumber(n.block) ? n.block : undefined,
        offset: isNumber(n.offset) ? n.offset : undefined,
        resolved_at: textOr(n.resolved_at) || undefined,
        created_at: created,
      });
    }
    if (!store.getMessage(nid)) {
      store.addMessage({
        id: nid,
        thread_id: tid,
        parent_id: textOr(n.parent_id) || undefined,
        by: textOr(n.by),
        text: textOr(n.text),
        change_ids: list(n.change_ids) ? n.change_ids.filter(isText) : undefined,
        created_at: created,
        deleted_at: textOr(n.deleted_at) || undefined,
      });
    }
  } else if (rec.t === 'note.patch' && id && named(rec.patch)) {
    /** @type {Raw<Note>} */ const p = rec.patch;
    if (isText(p.deleted_at) && p.deleted_at) {
      store.deleteMessage(id, p.deleted_at);
    } else {
      const msg = store.getMessage(id);
      const tid = msg && msg.thread_id ? msg.thread_id : id;
      /** @type {ThreadPatch} */
      const tPatch = {};
      if ('resolved_at' in p) {
        tPatch.resolved_at = textOr(p.resolved_at) || null;
      }
      if (isText(p.on) && p.on) {
        tPatch.place_id = p.on;
      }
      if (isText(p.moved_from) && p.moved_from) {
        tPatch.moved_from = p.moved_from;
      }
      if (isNumber(p.block)) {
        tPatch.block = p.block;
      }
      if (isNumber(p.offset)) {
        tPatch.offset = p.offset;
      }
      if (Object.keys(tPatch).length) {
        store.updateThread(tid, tPatch);
      }
    }
  } else if (rec.t === 'proposal' && named(rec.proposal)) {
    /** @type {Raw<Proposal>} */ const p = rec.proposal;
    const pid = textOr(p.id);
    const on = textOr(p.on);
    if (pid && on && !store.getProposal(pid)) {
      store.addProposal({
        id: pid,
        on,
        author: textOr(p.author),
        text: textOr(p.text),
        hash: textOr(p.hash),
        seq: Number(p.seq) || 0,
        status: textOr(p.status) || 'pending',
        reviews: list(p.reviews) ? p.reviews.map(toReview).filter(r => r !== null) : [],
        created_at: textOr(p.created_at),
      });
    }
  } else if (rec.t === 'review') {
    const r = toReview(rec.review);
    if (r) {
      const status = r.verdict === 'accept' ? 'accepted' : r.verdict === 'reject' ? 'rejected' : undefined;
      store.addProposalReview(r.change_id, r, status);
    }
  }
}

/** A message as it is kept: without what is not there. @param {NewMessage} m @returns {Message} */
function toMessage({ id, by, text, created_at, room_id, thread_id, parent_id, refs, mentions, change_ids, edited_at, deleted_at }) {
  return {
    id, by, text, created_at,
    ...(room_id ? { room_id } : {}),
    ...(thread_id ? { thread_id } : {}),
    ...(parent_id ? { parent_id } : {}),
    ...(refs?.length ? { refs } : {}),
    ...(mentions?.length ? { mentions } : {}),
    ...(change_ids?.length ? { change_ids } : {}),
    ...(edited_at ? { edited_at } : {}),
    ...(deleted_at ? { deleted_at } : {}),
  };
}

// ------------------------------------------------------------------ in-memory twin

/** The way to have a table as it is now. @template R @param {Map<string, R>} table */
function putBack(table) {
  const saved = structuredClone(table);
  return () => {
    table.clear();
    for (const [id, row] of saved) table.set(id, row);
  };
}

/** Pure JS in-memory store with the exact same interface as createSqliteStore.
 * @param {StoreOptions} [opts] @returns {Store} */
export function createMemoryStore(opts = {}) {
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  /** @type {Map<string, Member>} */ const people = new Map();
  /** @type {Map<string, Place>} */ const places = new Map();
  /** @type {Map<string, Room>} */ const rooms = new Map();
  /** @type {Map<string, Thread>} */ const threads = new Map();
  /** @type {Map<string, Message>} */ const messages = new Map();
  /** @type {Map<string, Proposal>} */ const proposals = new Map();
  /** @type {Map<string, PeerOpKept>} */ const peerOps = new Map();
  /** (their data is looked at when it is read, as it is in a file) @type {(EventFacts & { seq: number, type: string, data: unknown })[]} */ const events = [];
  let seq = 0;
  let importedFlag = false;

  rooms.set('all', {
    id: 'all',
    name: 'All',
    place_id: null,
    topic: '',
    created_at: new Date(now()).toISOString(),
  });

  /** @type {Store} */
  const api = {
    kind: 'memory',
    // Replies append events and may update the author, place and thread in place.
    answerTransaction(fn) {
      const back = [putBack(people), putBack(places), putBack(threads), putBack(messages), putBack(proposals)];
      const count = events.length;
      const start = seq;
      try {
        return fn();
      } catch (error) {
        for (const undo of back) undo();
        events.length = count;
        seq = start;
        throw error;
      }
    },
    fts5: false,
    dbPath: null,

    userVersion() {
      return LATEST_SCHEMA_VERSION;
    },

    integrityCheck() {
      return 'ok';
    },

    checkpoint() {},

    getPerson(id) {
      const p = people.get(id);
      return p ? { ...p } : null;
    },

    listPeople() {
      return [...people.values()].map(p => ({ ...p }));
    },

    upsertPerson(p) {
      const prev = people.get(p.id);
      const rec = {
        id: p.id,
        name: p.name,
        kind: p.kind,
        color: p.color || (prev ? prev.color : undefined),
        role: p.role,
        tokenHash: p.tokenHash || (prev ? prev.tokenHash : null),
        explicitName: !!(p.explicitName || (prev && prev.explicitName)),
        last_seen_seq: prev ? prev.last_seen_seq : (Number(p.last_seen_seq) || 0),
        created_at: prev ? prev.created_at : (p.created_at || new Date(now()).toISOString()),
      };
      people.set(p.id, rec);
      return { ...rec };
    },

    deletePerson(id) {
      people.delete(id);
    },

    listTokenEntries() {
      /** @type {TokenEntry[]} */
      const out = [];
      for (const p of people.values()) {
        if (p.tokenHash) {
          out.push({ id: p.id, role: p.role, hashBuf: Buffer.from(p.tokenHash, 'hex') });
        }
      }
      return out;
    },

    setLastSeenSeq(personId, s) {
      const p = people.get(personId);
      if (p) {
        p.last_seen_seq = Math.max(p.last_seen_seq, Math.floor(Number(s) || 0));
      }
    },

    getLastSeenSeq(personId) {
      const p = people.get(personId);
      return p ? p.last_seen_seq : 0;
    },

    upsertPlace(place) {
      const id = typeof place === 'string' ? place : place.id;
      /** @type {Place} */
      const prev = places.get(id) || { id, path: '', name: id, lines: 0, last_quote: null };
      if (typeof place === 'object') {
        if (place.path) {
          prev.path = place.path;
        }
        if (place.name) {
          prev.name = place.name;
        }
        if (place.lines !== undefined && place.lines > 0) {
          prev.lines = place.lines;
        }
        if (place.last_quote != null) {
          prev.last_quote = place.last_quote;
        }
      }
      places.set(id, prev);
      return { ...prev };
    },

    getPlace(id) {
      const p = places.get(id);
      return p ? { ...p } : null;
    },

    ensureRoom(room) {
      if (room.place_id) {
        api.upsertPlace({ id: room.place_id, name: room.name || room.place_id });
      }
      let rec = rooms.get(room.id);
      if (!rec) {
        rec = {
          id: room.id,
          name: room.name,
          place_id: room.place_id || null,
          topic: '',
          created_at: room.created_at || new Date(now()).toISOString(),
        };
        rooms.set(room.id, rec);
      }
      return { ...rec };
    },

    getRoom(id) {
      const r = rooms.get(id);
      return r ? { ...r } : null;
    },

    listRooms() {
      return [...rooms.values()].map(r => ({ ...r }));
    },

    createThread(t) {
      api.upsertPlace({ id: t.place_id, last_quote: t.quote ?? null });
      const rec = { ...t };
      threads.set(t.id, rec);
      return { ...rec };
    },

    getThread(id) {
      const t = threads.get(id);
      return t ? { ...t } : null;
    },

    listThreads(placeId) {
      /** @type {Thread[]} */
      const out = [];
      for (const t of threads.values()) {
        if (!placeId || t.place_id === placeId) {
          out.push({ ...t });
        }
      }
      return out;
    },

    updateThread(id, patch) {
      const cur = threads.get(id);
      if (!cur) {
        return null;
      }
      if (patch.place_id !== undefined) {
        cur.place_id = patch.place_id;
        api.upsertPlace(patch.place_id);
      }
      if (patch.moved_from !== undefined) {
        cur.moved_from = patch.moved_from;
      }
      if (patch.quote !== undefined) {
        cur.quote = patch.quote ?? undefined;
      }
      if (patch.block !== undefined) {
        cur.block = patch.block;
      }
      if (patch.offset !== undefined) {
        cur.offset = patch.offset;
      }
      if ('resolved_at' in patch) {
        if (patch.resolved_at) {
          cur.resolved_at = patch.resolved_at;
        } else {
          delete cur.resolved_at;
        }
      }
      return { ...cur };
    },

    addMessage(m) {
      const rec = toMessage(m);
      messages.set(m.id, rec);
      return { ...rec };
    },

    getMessage(id) {
      const m = messages.get(id);
      return m ? { ...m } : null;
    },

    editMessage(id, patch) {
      const cur = messages.get(id);
      if (!cur || cur.deleted_at) {
        return null;
      }
      cur.text = patch.text;
      cur.edited_at = patch.edited_at;
      if (patch.refs && patch.refs.length) {
        cur.refs = patch.refs;
      } else {
        delete cur.refs;
      }
      if (patch.mentions && patch.mentions.length) {
        cur.mentions = patch.mentions;
      } else {
        delete cur.mentions;
      }
      return { ...cur };
    },

    deleteMessage(id, deletedAt) {
      const cur = messages.get(id);
      if (!cur) {
        return null;
      }
      cur.text = '';
      delete cur.refs;
      delete cur.mentions;
      delete cur.edited_at;
      cur.deleted_at = deletedAt;
      for (const e of events) {
        if (e.type !== 'message' && e.type !== 'message.edit' && e.type !== 'note') {
          continue;
        }
        const said = !named(e.data) ? null : 'message' in e.data ? e.data['message'] : e.data['note'];
        if (named(said) && said['id'] === id) {
          e.data = { action: 'delete', id, deleted_at: deletedAt };
        }
      }
      return { ...cur };
    },

    listMessages(filter = {}) {
      const inc = !!filter.includeDeleted;
      /** @type {ListedMessage[]} */
      const out = [];
      for (const m of messages.values()) {
        if (!inc && m.deleted_at) {
          continue;
        }
        if (filter.room_id && m.room_id !== filter.room_id) {
          continue;
        }
        if (filter.thread_id && m.thread_id !== filter.thread_id) {
          continue;
        }
        if (!filter.room_id && !filter.thread_id && !m.thread_id) {
          continue;
        }
        /** @type {ListedMessage} */
        const copy = { ...m };
        if (m.thread_id) {
          const t = threads.get(m.thread_id);
          if (filter.place_id && (!t || t.place_id !== filter.place_id)) {
            continue;
          }
          if (t) {
            copy.on = t.place_id;
            if (t.moved_from) {
              copy.moved_from = t.moved_from;
            }
            if (t.quote != null && !m.parent_id) {
              copy.quote = t.quote;
            }
            if (t.block != null && !m.parent_id) {
              copy.block = t.block;
            }
            if (t.offset != null && !m.parent_id) {
              copy.offset = t.offset;
            }
            if (t.resolved_at) {
              copy.resolved_at = t.resolved_at;
            }
          }
        }
        out.push(copy);
      }
      return out;
    },

    searchMessages(query, searchOpts = {}) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) {
        return [];
      }
      const limit = Math.max(1, Math.min(100, Number(searchOpts.limit) || 50));
      /** @type {Message[]} */
      const hits = [];
      for (const m of messages.values()) {
        if (m.deleted_at) {
          continue;
        }
        if (m.text.toLowerCase().includes(q)) {
          hits.push({ ...m });
        }
      }
      hits.reverse();
      return hits.slice(0, limit);
    },

    peerOp(opId) {
      return peerOps.get(opId) || null;
    },

    addPeerOp(opId, messageId, sha = null) {
      peerOps.set(opId, { message_id: messageId, sha });
    },

    appendEvent(ev) {
      const s = ++seq;
      events.push({ ...ev, seq: s });
      if (events.length > MAX_MEM_EVENTS) {
        events.splice(0, events.length - MAX_MEM_EVENTS);
      }
      return s;
    },

    updateDoingEvent(targetSeq, doing) {
      const e = events.findLast(q => q.seq === targetSeq);
      if (e?.type === 'doing') {
        e.at = doing.at;
        e.what = doing.what;
        e.from = doing.from;
        e.to = doing.to;
        e.branch = doing.branch;
        e.until = doing.until;
        e.data = doing;
      }
    },

    findRecentDoing(who, placeId, verb, minAt) {
      for (let i = events.length - 1; i >= 0; --i) {
        const e = events[i];
        if (e?.type !== 'doing') {
          continue;
        }
        if (e.who === who && e.place_id === placeId && e.verb === verb && e.at >= minAt) {
          return { seq: e.seq, doing: isDoing(e.data) ? { ...e.data } : null };
        }
      }
      return null;
    },

    listDoing(since, limit = 2000) {
      const cap = Math.max(1, Math.min(2000, Number(limit) || 2000));
      const hasSince = since !== undefined && since !== null && Number.isFinite(Number(since));
      const cutoff = hasSince ? Number(since) : -Infinity;
      /** @type {Doing[]} */
      const out = [];
      for (let i = events.length - 1; i >= 0; --i) {
        const e = events[i];
        if (e?.type === 'doing' && e.at >= cutoff && isDoing(e.data)) {
          out.push(e.data);
        }
      }
      out.sort((a, b) => b.at - a.at);
      return out.slice(0, cap);
    },

    latestSeq() {
      return seq;
    },

    getMissedEvents(afterSeq = 0, limit = MAX_MISSED, filterType = '') {
      const after = Math.max(0, Math.floor(Number(afterSeq) || 0));
      const cap = Math.max(1, Math.min(MAX_MISSED, Math.floor(Number(limit) || MAX_MISSED)));
      if (after >= seq) {
        return { seq, items: [], more: 0, total: 0 };
      }
      /** @type {MissedEvent[]} */
      const matching = [];
      for (const e of events) {
        if (e.seq <= after) {
          continue;
        }
        if (filterType && e.type !== filterType) {
          continue;
        }
        matching.push({ seq: e.seq, type: e.type, data: e.data, at: e.at });
      }
      const total = filterType ? matching.length : Math.max(matching.length, seq - after);
      const items = matching.length > cap ? matching.slice(matching.length - cap) : matching;
      return { seq, items, more: Math.max(0, total - items.length), total };
    },

    countUnread(personId) {
      const lastSeen = api.getLastSeenSeq(personId);
      let unread = 0;
      for (const e of events) {
        if (e.seq > lastSeen && (e.type === 'message' || e.type === 'note') && e.who !== personId) {
          ++unread;
        }
      }
      return { last_seen_seq: lastSeen, seq, unread };
    },

    nextProposalSeq(placeId) {
      let max = 0;
      for (const p of proposals.values()) {
        if (p.on === placeId && p.seq > max) {
          max = p.seq;
        }
      }
      return max + 1;
    },

    addProposal(p) {
      api.upsertPlace(p.on);
      const rec = { ...p, status: p.status || 'pending', reviews: p.reviews ? p.reviews.slice() : [] };
      proposals.set(p.id, rec);
      return { ...rec, reviews: rec.reviews.slice() };
    },

    getProposal(id) {
      const p = proposals.get(id);
      return p ? { ...p, reviews: p.reviews.slice() } : null;
    },

    listProposals(placeId) {
      /** @type {Proposal[]} */
      const out = [];
      for (const p of proposals.values()) {
        if (!placeId || p.on === placeId) {
          out.push({ ...p, reviews: p.reviews.slice() });
        }
      }
      return out;
    },

    addProposalReview(changeId, revRow, newStatus) {
      const p = proposals.get(changeId);
      if (!p) {
        return null;
      }
      p.reviews.push(revRow);
      if (newStatus) {
        p.status = newStatus;
      }
      return { ...p, reviews: p.reviews.slice() };
    },

    importJsonlOnce(jsonlPath) {
      if (importedFlag || !jsonlPath || !fs.existsSync(jsonlPath)) {
        return { imported: 0, skipped: importedFlag };
      }
      /** @type {string} */
      let raw;
      try {
        raw = fs.readFileSync(jsonlPath, 'utf8');
      } catch {
        return { imported: 0, skipped: false };
      }
      let imported = 0;
      for (const line of raw.split('\n')) {
        if (!line) {
          continue;
        }
        const rec = parseJsonSafe(line);
        if (!named(rec) || rec['t'] === 'presence') {
          continue;
        }
        importRecordIntoStore(api, rec);
        ++imported;
      }
      importedFlag = true;
      return { imported, skipped: false };
    },

    close() {},
  };

  return api;
}

/**
 * Open the atlas store: SQLite by default when persist !== false and node:sqlite is present,
 * otherwise the in-memory twin (warning once if node:sqlite is missing).
 * @param {StoreOptions} [opts] @returns {Store}
 */
export function openStore(opts = {}) {
  if (opts.memory === true || opts.persist === false) {
    return createMemoryStore(opts);
  }
  const sqlite = opts.forceNoSqlite ? null : loadNodeSqlite();
  if (!sqlite || !sqlite.DatabaseSync) {
    if (!warnedNoSqlite) {
      warnedNoSqlite = true;
      console.warn('atlas store: node:sqlite unavailable; running in memory without keeping data');
    }
    return createMemoryStore(opts);
  }
  const dataDir = opts.dataDir || '.atlas';
  const dbPath = opts.dbPath || path.join(dataDir, 'atlas.sqlite');
  const store = createSqliteStore({ ...opts, dbPath });
  const legacyJsonl = opts.legacyJsonl || path.join(dataDir, 'live.jsonl');
  if (opts.importLegacy !== false) {
    store.importJsonlOnce(legacyJsonl);
  }
  return store;
}
