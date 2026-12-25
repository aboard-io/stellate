// SQLite persistence store for the STELLATE 88 live atlas, with an in-memory twin.
// Uses Node 24's built-in node:sqlite (DatabaseSync), WAL mode, foreign keys, prepared
// statements, ordered PRAGMA user_version migrations, FTS5 search (with LIKE fallback),
// and one-time import from a legacy .atlas/live.jsonl file.
// Presence, cursors, and typing are NEVER stored here.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MAX_MISSED = 50;
const MAX_MEM_EVENTS = 4000;

let cachedSqlite = undefined;
let warnedNoSqlite = false;

/** Load node:sqlite lazily so older Node runtimes can fall back cleanly without crashing. */
function loadNodeSqlite() {
  if (cachedSqlite !== undefined) {
    return cachedSqlite;
  }
  try {
    cachedSqlite = require('node:sqlite');
  } catch {
    cachedSqlite = null;
  }
  return cachedSqlite;
}

/** Escape characters that have special meaning in SQL LIKE patterns. */
function escapeLike(str) {
  return String(str).replace(/[\\%_]/g, '\\$&');
}

/** Build a safe FTS5 literal phrase query so punctuation or SQL syntax cannot error FTS5. */
function fts5Query(raw) {
  const clean = String(raw || '').replace(/"/g, '""').trim();
  if (!clean) {
    return '';
  }
  return `"${clean}"`;
}

// ------------------------------------------------------------------ ordered schema migrations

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
    const hasTopic = cols.some(c => c.name === 'topic');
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

function parseJsonSafe(raw, fallback) {
  if (typeof raw !== 'string' || !raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// ------------------------------------------------------------------ SQLite store

/** Create a SQLite-backed store at `dbPath` with WAL, FK, secure_delete, and prepared queries. */
export function createSqliteStore(opts = {}) {
  const sqlite = loadNodeSqlite();
  if (!sqlite || !sqlite.DatabaseSync) {
    throw new Error('node:sqlite DatabaseSync unavailable');
  }

  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const dbPath = opts.dbPath || path.join(opts.dataDir, 'atlas.sqlite');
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
    return Number(row && row.user_version) || 0;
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
      MIGRATIONS[nextVer - 1](db, nowIso);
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

  // Prepared statements kept on the connection for low-latency writes and reads.
  const st = {
    getMeta: db.prepare('SELECT value FROM store_meta WHERE key = ?'),
    setMeta: db.prepare(
      'INSERT INTO store_meta (key, value) VALUES (?, ?) '
      + 'ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ),

    getPerson: db.prepare('SELECT * FROM people WHERE id = ?'),
    listPeople: db.prepare('SELECT * FROM people ORDER BY created_at, id'),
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
    listTokens: db.prepare(
      'SELECT id, role, token_hash FROM people WHERE token_hash IS NOT NULL'
    ),
    setLastSeen: db.prepare(
      'UPDATE people SET last_seen_seq = MAX(last_seen_seq, ?) WHERE id = ?'
    ),

    getPlace: db.prepare('SELECT * FROM places WHERE id = ?'),
    upsertPlace: db.prepare(`
      INSERT INTO places (id, path, name, lines, last_quote)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        path = CASE WHEN excluded.path != '' THEN excluded.path ELSE places.path END,
        name = CASE WHEN excluded.name != '' THEN excluded.name ELSE places.name END,
        lines = CASE WHEN excluded.lines > 0 THEN excluded.lines ELSE places.lines END,
        last_quote = COALESCE(excluded.last_quote, places.last_quote)
    `),

    getRoom: db.prepare('SELECT * FROM rooms WHERE id = ?'),
    listRooms: db.prepare('SELECT * FROM rooms ORDER BY CASE WHEN id = \'all\' THEN 0 ELSE 1 END, id'),
    upsertRoom: db.prepare(
      'INSERT OR IGNORE INTO rooms (id, name, place_id, created_at) VALUES (?, ?, ?, ?)'
    ),

    getThread: db.prepare('SELECT * FROM threads WHERE id = ?'),
    listThreads: db.prepare('SELECT * FROM threads ORDER BY created_at, id'),
    listThreadsByPlace: db.prepare(
      'SELECT * FROM threads WHERE place_id = ? ORDER BY created_at, id'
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

    getMsg: db.prepare('SELECT * FROM messages WHERE id = ?'),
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
    listMsgByRoom: db.prepare(
      'SELECT * FROM messages WHERE room_id = ? ORDER BY created_at, id'
    ),
    listMsgByThread: db.prepare(
      'SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at, id'
    ),
    listAllThreadMsgs: db.prepare(`
      SELECT m.*, t.place_id, t.moved_from, t.quote, t.block, t.offset, t.resolved_at
      FROM messages m
      JOIN threads t ON t.id = m.thread_id
      ORDER BY m.created_at, m.id
    `),
    listPlaceThreadMsgs: db.prepare(`
      SELECT m.*, t.place_id, t.moved_from, t.quote, t.block, t.offset, t.resolved_at
      FROM messages m
      JOIN threads t ON t.id = m.thread_id
      WHERE t.place_id = ?
      ORDER BY m.created_at, m.id
    `),
    searchLike: db.prepare(`
      SELECT * FROM messages
      WHERE deleted_at IS NULL AND text LIKE ? ESCAPE '\\'
      ORDER BY created_at DESC LIMIT ?
    `),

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
    maxSeq: db.prepare("SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'events'), 0) AS s"),
    getPeerOp: version >= 4 ? db.prepare('SELECT message_id, sha FROM peer_ops WHERE op_id = ?') : null,
    addPeerOp: version >= 4
      ? db.prepare('INSERT OR IGNORE INTO peer_ops (op_id, message_id, at, sha) VALUES (?, ?, ?, ?)')
      : null,
    missedAll: db.prepare(
      'SELECT seq, type, at, payload_json FROM events WHERE seq > ? ORDER BY seq DESC LIMIT ?'
    ),
    missedType: db.prepare(
      'SELECT seq, type, at, payload_json FROM events '
      + 'WHERE seq > ? AND type = ? ORDER BY seq DESC LIMIT ?'
    ),
    countAfterAll: db.prepare('SELECT COUNT(*) AS n FROM events WHERE seq > ?'),
    countAfterType: db.prepare(
      'SELECT COUNT(*) AS n FROM events WHERE seq > ? AND type = ?'
    ),
    countUnread: db.prepare(
      "SELECT COUNT(*) AS n FROM events WHERE seq > ? AND type IN ('message','note') "
      + 'AND (who IS NULL OR who != ?)'
    ),
    listDoing: db.prepare(
      "SELECT payload_json FROM events WHERE type = 'doing' ORDER BY at DESC, seq DESC LIMIT ?"
    ),
    listDoingSince: db.prepare(
      "SELECT payload_json FROM events WHERE type = 'doing' AND at >= ? "
      + 'ORDER BY at DESC, seq DESC LIMIT ?'
    ),
    findRecentDoing: db.prepare(
      "SELECT seq, payload_json FROM events WHERE type = 'doing' "
      + 'AND who = ? AND place_id = ? AND verb = ? AND at >= ? '
      + 'ORDER BY at DESC, seq DESC LIMIT 1'
    ),

    insertProp: db.prepare(`
      INSERT INTO proposals (
        id, place_id, author, text, hash, seq, status, reviews_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    getProp: db.prepare('SELECT * FROM proposals WHERE id = ?'),
    listProps: db.prepare('SELECT * FROM proposals ORDER BY created_at, id'),
    listPropsByPlace: db.prepare(
      'SELECT * FROM proposals WHERE place_id = ? ORDER BY seq, id'
    ),
    maxPropSeq: db.prepare(
      'SELECT COALESCE(MAX(seq), 0) AS s FROM proposals WHERE place_id = ?'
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
    search: db.prepare(`
      SELECT m.* FROM messages_fts f
      JOIN messages m ON m.id = f.msg_id
      WHERE f.body MATCH ? AND m.deleted_at IS NULL
      ORDER BY bm25(messages_fts), m.created_at DESC
      LIMIT ?
    `),
  } : null;

  let txDepth = 0;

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

  function rowToPerson(r) {
    if (!r) {
      return null;
    }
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

  function rowToRoom(r) {
    if (!r) {
      return null;
    }
    return {
      id: r.id,
      name: r.name,
      place_id: r.place_id || null,
      topic: r.topic || '',
      created_at: r.created_at,
    };
  }

  function rowToThread(r) {
    if (!r) {
      return null;
    }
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

  function rowToMessage(r) {
    if (!r) {
      return null;
    }
    const out = {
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
    const refs = parseJsonSafe(r.refs_json, null);
    if (refs && refs.length) {
      out.refs = refs;
    }
    const mentions = parseJsonSafe(r.mentions_json, null);
    if (mentions && mentions.length) {
      out.mentions = mentions;
    }
    const cids = parseJsonSafe(r.change_ids_json, null);
    if (cids && cids.length) {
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

  function rowToProposal(r) {
    if (!r) {
      return null;
    }
    return {
      id: r.id,
      on: r.place_id,
      author: r.author,
      text: r.text,
      hash: r.hash,
      seq: Number(r.seq),
      status: r.status,
      reviews: parseJsonSafe(r.reviews_json, []),
      created_at: r.created_at,
    };
  }

  function ensurePlaceRow(place) {
    const id = typeof place === 'string' ? place : place.id;
    const pPath = typeof place === 'object' && place.path ? place.path : '';
    const pName = typeof place === 'object' && place.name ? place.name : id;
    const pLines = typeof place === 'object' && Number.isFinite(place.lines) ? place.lines : 0;
    const pQuote = typeof place === 'object' && place.last_quote != null ? place.last_quote : null;
    st.upsertPlace.run(id, pPath, pName, pLines, pQuote);
  }

  let closed = false;

  const api = {
    kind: 'sqlite',
    answerTransaction: runTx,
    fts5: hasFts5,
    dbPath,

    userVersion() {
      const r = db.prepare('PRAGMA user_version').get();
      return Number(r && r.user_version) || 0;
    },

    integrityCheck() {
      const r = db.prepare('PRAGMA integrity_check').get();
      return r ? String(r.integrity_check) : 'error';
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
      return rowToPerson(st.getPerson.get(id));
    },

    listPeople() {
      return st.listPeople.all().map(rowToPerson);
    },

    upsertPerson(p) {
      const created = p.created_at || new Date(now()).toISOString();
      const lastSeen = Number.isFinite(p.last_seen_seq) ? p.last_seen_seq : 0;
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
      return api.getPerson(p.id);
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
      return st.getPlace.get(id) || null;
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
        return rowToRoom(st.getRoom.get(room.id));
      });
    },

    getRoom(id) {
      return rowToRoom(st.getRoom.get(id));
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
        return rowToThread(st.getThread.get(t.id));
      });
    },

    getThread(id) {
      return rowToThread(st.getThread.get(id));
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
        return rowToThread(st.getThread.get(id));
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
        return rowToMessage(st.getMsg.get(m.id));
      });
    },

    getMessage(id) {
      return rowToMessage(st.getMsg.get(id));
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
        return rowToMessage(st.getMsg.get(id));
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
        return rowToMessage(st.getMsg.get(id));
      });
      // Checkpoint WAL so secure_delete zeroes are flushed into the main file too.
      api.checkpoint();
      return res;
    },

    listMessages(filter = {}) {
      const inc = !!filter.includeDeleted;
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
      const out = [];
      for (const r of rows) {
        if (!inc && r.deleted_at) {
          continue;
        }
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
      let rows = [];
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
      return {
        seq: Number(r.seq),
        doing: parseJsonSafe(r.payload_json, null),
      };
    },

    listDoing(since, limit = 2000) {
      const cap = Math.max(1, Math.min(2000, Number(limit) || 2000));
      const rows = since !== undefined && since !== null && Number.isFinite(Number(since))
        ? st.listDoingSince.all(Number(since), cap)
        : st.listDoing.all(cap);
      const out = [];
      for (const r of rows) {
        const d = parseJsonSafe(r.payload_json, null);
        if (d) {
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
        data: parseJsonSafe(r.payload_json, {}),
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
        return rowToProposal(st.getProp.get(p.id));
      });
    },

    getProposal(id) {
      return rowToProposal(st.getProp.get(id));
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
        const revs = parseJsonSafe(cur.reviews_json, []);
        revs.push(revRow);
        const status = newStatus || cur.status;
        st.updatePropReview.run(status, JSON.stringify(revs), changeId);
        return rowToProposal(st.getProp.get(changeId));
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
          let rec;
          try {
            rec = JSON.parse(line);
          } catch {
            continue;
          }
          if (!rec || typeof rec !== 'object' || rec.t === 'presence') {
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

/** Shared importer used by both SQLite and in-memory stores for legacy live.jsonl replay. */
function importRecordIntoStore(store, rec) {
  if (rec.t === 'person' && rec.person && rec.person.id) {
    store.upsertPerson({
      ...rec.person,
      tokenHash: rec.tokenHash || null,
    });
  } else if (rec.t === 'revoke' && rec.id) {
    store.deletePerson(rec.id);
  } else if (rec.t === 'doing' && rec.doing) {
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
  } else if (rec.t === 'note' && rec.note && rec.note.id) {
    const n = rec.note;
    const tid = n.thread_id || n.id;
    if (!store.getThread(tid)) {
      store.createThread({
        id: tid,
        place_id: n.on,
        moved_from: n.moved_from,
        quote: n.quote,
        block: n.block,
        offset: n.offset,
        resolved_at: n.resolved_at,
        created_at: n.created_at,
      });
    }
    if (!store.getMessage(n.id)) {
      store.addMessage({
        id: n.id,
        thread_id: tid,
        parent_id: n.parent_id,
        by: n.by,
        text: n.text || '',
        change_ids: n.change_ids,
        created_at: n.created_at,
        deleted_at: n.deleted_at,
      });
    }
  } else if (rec.t === 'note.patch' && rec.id && rec.patch) {
    const p = rec.patch;
    if (p.deleted_at) {
      store.deleteMessage(rec.id, p.deleted_at);
    } else {
      const msg = store.getMessage(rec.id);
      const tid = msg && msg.thread_id ? msg.thread_id : rec.id;
      const tPatch = {};
      if ('resolved_at' in p) {
        tPatch.resolved_at = p.resolved_at;
      }
      if (p.on) {
        tPatch.place_id = p.on;
      }
      if (p.moved_from) {
        tPatch.moved_from = p.moved_from;
      }
      if (p.block !== undefined) {
        tPatch.block = p.block;
      }
      if (p.offset !== undefined) {
        tPatch.offset = p.offset;
      }
      if (Object.keys(tPatch).length) {
        store.updateThread(tid, tPatch);
      }
    }
  } else if (rec.t === 'proposal' && rec.proposal && rec.proposal.id) {
    if (!store.getProposal(rec.proposal.id)) {
      store.addProposal(rec.proposal);
    }
  } else if (rec.t === 'review' && rec.review && rec.review.change_id) {
    const v = rec.review.verdict;
    const status = v === 'accept' ? 'accepted' : v === 'reject' ? 'rejected' : undefined;
    store.addProposalReview(rec.review.change_id, rec.review, status);
  }
}

// ------------------------------------------------------------------ in-memory twin

/** Pure JS in-memory store with the exact same interface as createSqliteStore. */
export function createMemoryStore(opts = {}) {
  const now = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const people = new Map();
  const places = new Map();
  const rooms = new Map();
  const threads = new Map();
  const messages = new Map();
  const proposals = new Map();
  const peerOps = new Map();
  const events = [];
  let seq = 0;
  let importedFlag = false;

  rooms.set('all', {
    id: 'all',
    name: 'All',
    place_id: null,
    topic: '',
    created_at: new Date(now()).toISOString(),
  });

  const api = {
    kind: 'memory',
    // Replies append events and may update the author, place and thread in place.
    answerTransaction(fn) {
      const tables = [people, places, threads, messages, proposals];
      const saved = structuredClone(tables);
      const count = events.length;
      const start = seq;
      try {
        return fn();
      } catch (error) {
        tables.forEach((table, i) => {
          table.clear();
          for (const [id, row] of saved[i]) table.set(id, row);
        });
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
      const prev = places.get(id) || { id, path: '', name: id, lines: 0, last_quote: null };
      if (typeof place === 'object') {
        if (place.path) {
          prev.path = place.path;
        }
        if (place.name) {
          prev.name = place.name;
        }
        if (place.lines > 0) {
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
      if (!rooms.has(room.id)) {
        rooms.set(room.id, {
          id: room.id,
          name: room.name,
          place_id: room.place_id || null,
          topic: '',
          created_at: room.created_at || new Date(now()).toISOString(),
        });
      }
      return { ...rooms.get(room.id) };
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
        cur.quote = patch.quote;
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
      const rec = { ...m };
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
      for (let i = 0; i < events.length; ++i) {
        const e = events[i];
        if (e.type !== 'message' && e.type !== 'message.edit' && e.type !== 'note') {
          continue;
        }
        const eid = (e.data && e.data.message && e.data.message.id)
          || (e.data && e.data.note && e.data.note.id);
        if (eid === id) {
          e.data = { action: 'delete', id, deleted_at: deletedAt };
        }
      }
      return { ...cur };
    },

    listMessages(filter = {}) {
      const inc = !!filter.includeDeleted;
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
      for (let i = events.length - 1; i >= 0; --i) {
        if (events[i].seq === targetSeq) {
          events[i].at = doing.at;
          events[i].what = doing.what;
          events[i].from = doing.from;
          events[i].to = doing.to;
          events[i].branch = doing.branch;
          events[i].until = doing.until;
          events[i].data = doing;
          break;
        }
      }
    },

    findRecentDoing(who, placeId, verb, minAt) {
      for (let i = events.length - 1; i >= 0; --i) {
        const e = events[i];
        if (e.type !== 'doing') {
          continue;
        }
        if (e.who === who && e.place_id === placeId && e.verb === verb && e.at >= minAt) {
          return { seq: e.seq, doing: { ...e.data } };
        }
      }
      return null;
    },

    listDoing(since, limit = 2000) {
      const cap = Math.max(1, Math.min(2000, Number(limit) || 2000));
      const hasSince = since !== undefined && since !== null && Number.isFinite(Number(since));
      const cutoff = hasSince ? Number(since) : -Infinity;
      const out = [];
      for (let i = events.length - 1; i >= 0; --i) {
        const e = events[i];
        if (e.type === 'doing' && e.at >= cutoff) {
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
      const matching = [];
      for (let i = 0; i < events.length; ++i) {
        const e = events[i];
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
      for (let i = 0; i < events.length; ++i) {
        const e = events[i];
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
      const rec = { ...p, reviews: Array.isArray(p.reviews) ? p.reviews.slice() : [] };
      proposals.set(p.id, rec);
      return { ...rec, reviews: rec.reviews.slice() };
    },

    getProposal(id) {
      const p = proposals.get(id);
      return p ? { ...p, reviews: p.reviews.slice() } : null;
    },

    listProposals(placeId) {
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
        let rec;
        try {
          rec = JSON.parse(line);
        } catch {
          continue;
        }
        if (!rec || typeof rec !== 'object' || rec.t === 'presence') {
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
