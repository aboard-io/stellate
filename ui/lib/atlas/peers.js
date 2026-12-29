// @ts-check
// PURE WEBRTC COLLABORATION STATE MACHINE (docs/ZUI-LIVE.md, docs/peers.tla).
// Zero network, zero RTCPeerConnection, zero timers, zero DOM: events in, effects out.
// Implements Perfect Negotiation, <= 6 full mesh with > 6 server fallback, LWW presence,
// HLC convergent op log with causal order and monotonic deletes, vector-clock catch-up,
// offline-first exactly-once server upload, and server-vouched signature verification.
// MIT

/** @typedef {{ ts: number, c: number }} Hlc */
/** Where one is. The view and the pointer are the page's own, and are not looked at here.
 * @typedef {{ who: string, clock: Hlc, view?: unknown, locked?: string, point?: unknown }} PresenceEntry */
/** @typedef {'create' | 'edit' | 'delete' | 'resolve' | 'reopen'} OpKind */
/** @typedef {{
 *   id: string,
 *   author: string,
 *   seq: number,
 *   hlc: Hlc,
 *   deps: string[],
 *   kind: OpKind,
 *   target: string,
 *   room?: string,
 *   place?: string,
 *   text?: string,
 *   sig: string
 * }} PeerOp */
/** What came from another, or out of a store: which of its fields are there, and of what kind, is still to be
 * looked at. @template T @typedef {{ [K in keyof T]?: unknown }} Raw */
/** As much of an op as puts it in its place. @typedef {Pick<PeerOp, 'id' | 'hlc' | 'author' | 'seq'>} OpPlace */
/** @typedef {{ type: 'sig.offer' | 'sig.answer', to: string, from: string, bootEpoch: number, epoch: number,
 *   connId: number, sdp: string }} Signal */
/** What goes on a data channel. @typedef {{ kind: 'op', op: PeerOp } | { kind: 'presence', data: PresenceEntry }
 *   | { kind: 'sync.vc', vc: Record<string, number>, have: string[] } | { kind: 'sync.more' }} Frame */
/** The line to one peer, as the machine has it.
 * @typedef {{
 *   peer: string,
 *   polite: boolean,
 *   state: 'idle' | 'have-local-offer' | 'have-remote-offer' | 'open',
 *   connId: number,
 *   extraOpen: number,
 *   epoch: number,
 *   remoteEpoch: number,
 *   remoteBootEpoch: number,
 *   pendingOffer: Signal | null,
 *   answerReceived: boolean,
 *   lastAnswer: Signal | null,
 *   retries: number,
 *   tieSent: boolean,
 *   dcOpen: boolean,
 *   queued: { payload: Frame, reliable: boolean }[],
 *   needsSync: boolean,
 *   sendMore: boolean,
 *   sentTo: OpPlace | null
 * }} Conn */
/** A candidate, and which offer it belongs to. @typedef {{ epoch: number, offerer: boolean,
 *   candidate: RTCIceCandidateInit }} Ice */
/** What the machine is told. What is `unknown` in it is looked at here.
 * @typedef {{ type: 'room.join', room?: unknown, members?: unknown, vouched?: unknown }
 *   | { type: 'studio.leave' } | { type: 'server.up' } | { type: 'server.down' }
 *   | { type: 'peer.joined', peer: unknown, pubKey?: unknown } | { type: 'peer.left', peer: unknown }
 *   | { type: 'server.vouch', peer: unknown, pubKey: unknown } | { type: 'server.have', ids: unknown }
 *   | { type: 'server.ack', id: unknown }
 *   | { type: 'server.nack', id: unknown, reason?: string, retryable?: boolean }
 *   | { type: 'sig.offer' | 'sig.answer', from: string, epoch: unknown, bootEpoch: unknown }
 *   | { type: 'sig.ice', from: string, candidate: Ice } | { type: 'timer.fire', key: string }
 *   | { type: 'rtc.dc.open' | 'rtc.dc.close', peer: string, connId?: number } | { type: 'rtc.dc.drain', peer: string }
 *   | { type: 'presence.local', at?: number, view?: unknown, locked?: string | undefined, point?: unknown }
 *   | { type: 'op.local', at?: number, kind: string, target?: string | undefined, room?: unknown, place?: unknown,
 *     text?: unknown }
 *   | { type: 'dc.msg' | 'server.msg', from: string, payload: unknown }} PeerEvent */
/** What the host is to do.
 * @typedef {{ type: 'rtc.close' | 'rtc.rollback', peer: string, connId: number }
 *   | { type: 'rtc.createOffer' | 'rtc.setRemoteOffer', peer: string, connId: number, epoch: number }
 *   | { type: 'rtc.setRemoteAnswer', peer: string, connId: number, epoch: number, remoteBoot: number }
 *   | { type: 'rtc.addIce', peer: string, connId: number, candidate: Ice }
 *   | { type: 'rtc.slow', peer: string, dropped: number }
 *   | { type: 'timer.set', key: string, ms: number } | { type: 'timer.clear', key: string }
 *   | { type: 'sig.send', to: string, msg: Signal } | { type: 'sig.rejected', from: string, reason: string }
 *   | { type: 'mode.change', mode: 'mesh' | 'server', members: number }
 *   | { type: 'dc.send', peer: string, connId: number, reliable: boolean, payload: Frame }
 *   | { type: 'server.push', op: PeerOp } | { type: 'server.sync', ids: string[] }
 *   | { type: 'server.catchup', reason: string } | { type: 'server.presence', data: PresenceEntry }
 *   | { type: 'persist.save', snapshot?: PeerSnapshot, delta: SaveDelta | null }
 *   | { type: 'op.ack', id: string, op: PeerOp } | { type: 'op.rejected', id?: string, reason: string }
 *   | { type: 'op.conflict', id: string, prevHash: string, newHash: string, winner: 'incoming' | 'existing' }
 *   | { type: 'op.forged', from: string, id: string, reason: string }
 *   | { type: 'ops.full', id: string, limit: number, needServerSync: boolean }
 *   | { type: 'presence.forged', from: string, who: string }} PeerEffect */
/** What is new since the last save, for a host that keeps a log.
 * @typedef {{ inFlight: string[] } | { bootEpoch: number } | { ackedIds: string[] } | { ackedId: string }
 *   | { rejectedId: string } | { addedOp: PeerOp }} SaveDelta */
/** What is kept over a reload. @typedef {{
 *   me: string,
 *   bootEpoch: number,
 *   hlc: Hlc,
 *   mySeq: number,
 *   ops: PeerOp[],
 *   deletedTargets: string[],
 *   scrubbed: [id: string, hash: string | undefined][],
 *   vc: [string, number][],
 *   pendingServer: PeerOp[],
 *   serverInFlight: string[],
 *   serverAckedFloor: [string, number][],
 *   serverAcked: string[],
 *   serverRejected: string[],
 *   vouched: [string, string][]
 * }} PeerSnapshot */
/** All that the machine is, for the model checker. @typedef {{
 *   joined: boolean,
 *   room: string | null,
 *   mode: 'mesh' | 'server',
 *   serverOnline: boolean,
 *   serverSyncPending: boolean,
 *   needsServerCatchup: boolean,
 *   bootEpoch: number,
 *   persistedBoot: number,
 *   nextConnId: number,
 *   nextNegSeq: number,
 *   hlc: Hlc,
 *   mySeq: number,
 *   ownWall: number,
 *   members: string[],
 *   vouched: [string, string][],
 *   conns: [string, Conn][],
 *   presence: [string, PresenceEntry][],
 *   ops: [string, PeerOp][],
 *   opHashes: [string, string][],
 *   opOrder: string[],
 *   deferred: [string, PeerOp][],
 *   deletedTargets: string[],
 *   vc: [string, number][],
 *   pendingServer: [string, PeerOp][],
 *   serverInFlight: string[],
 *   serverAckedFloor: [string, number][],
 *   serverAcked: string[],
 *   serverRejected: string[],
 *   forgedCount: number,
 *   conflictCount: number,
 *   slowDrops: number
 * }} PeerFull */
/** A note as all the ops together make it. A deleted one has no more than its name.
 * @typedef {{ id: string, author?: string, room?: string | null, place?: string | null, text: string, resolved?: boolean,
 *   deleted: boolean }} PeerItem */
/** @typedef {ReturnType<typeof create>} Machine */
/** @typedef {{
 *   maxMesh?: number,
 *   maxOps?: number,
 *   maxQueue?: number,
 *   maxPendingServer?: number,
 *   maxPresence?: number,
 *   maxMsgBytes?: number,
 *   maxTextBytes?: number,
 *   maxClockSkewMs?: number,
 *   retryMs?: number,
 *   maxRetries?: number,
 *   syncBatch?: number
 * }} PeerLimits */
/** @typedef {{
 *   me: string,
 *   now?: () => number,
 *   random?: () => number,
 *   limits?: PeerLimits,
 *   sign?: (op: PeerOp, me: string) => string,
 *   verify?: (op: PeerOp, pubKey: string) => boolean,
 *   can?: (author: string, verb: string, target: string) => boolean,
 *   snapshots?: boolean,
 *   snapshot?: Partial<PeerSnapshot> | null | undefined,
 *   restoreFull?: PeerFull,
 *   fault?: string | null
 * }} PeerOpts */

const DEFAULTS = Object.freeze({
  maxMesh: 6,
  maxOps: 2000,
  maxQueue: 32,
  maxPendingServer: 256,
  maxPresence: 256,
  maxMsgBytes: 64 * 1024,
  maxTextBytes: 32 * 1024,
  maxClockSkewMs: 5 * 60 * 1000,
  retryMs: 1000,
  maxRetries: 5,
  syncBatch: 16,
});

/** Longest names: a tab is `person~key hash` (60 + 1 + 22), a place in the atlas has up to 512 characters. */
const MAX_AUTHOR = 100;
const MAX_ID = 128;
const MAX_PLACE = 512;
const MAX_ROOM = 600;
/** The most one clock value is counted up before its time is moved on, and the most taken from another. */
const MAX_COUNT = 1000000;
/** What a list of ids sent with a vector clock may take: more than this would not fit in one frame. */
const MAX_HAVE_CHARS = 60000;

/** @type {ReadonlySet<unknown>} */
const OP_KINDS = new Set(['create', 'edit', 'delete', 'resolve', 'reopen']);
/** @param {unknown} v @returns {v is OpKind} */
const isKind = v => OP_KINDS.has(v);
/** @param {unknown} v @returns {v is object} */
const isObject = v => typeof v === 'object' && v !== null;
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = v => Array.isArray(v);
/** A clock as it may be, and none that counts further than one of ours. @param {unknown} v @returns {v is Hlc} */
const isClock = v => {
  const { ts, c } = /** @type {Raw<Hlc>} */ (isObject(v) ? v : {});
  return typeof ts === 'number' && Number.isFinite(ts) && ts >= 0
    && typeof c === 'number' && Number.isInteger(c) && c >= 0 && c <= MAX_COUNT;
};

/** Deterministic total order on HLC timestamps. @param {Hlc} a @param {Hlc} b */
function cmpHlc(a, b) {
  if (a.ts !== b.ts) {
    return a.ts - b.ts;
  }
  return a.c - b.c;
}

/** Deterministic total order on ops: (hlc.ts, hlc.c, author, seq, id). @param {OpPlace} a @param {OpPlace} b */
function cmpOp(a, b) {
  const h = cmpHlc(a.hlc, b.hlc);
  if (h !== 0) {
    return h;
  }
  if (a.author !== b.author) {
    return a.author < b.author ? -1 : 1;
  }
  if (a.seq !== b.seq) {
    return a.seq - b.seq;
  }
  return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
}

/** Canonical signing string for an op (excludes `sig`). It throws where there is no clock. @param {Raw<PeerOp>} op */
function canonicalOpBody(op) {
  const hlc = /** @type {Raw<Hlc>} */ (op.hlc);
  return JSON.stringify([
    op.id,
    op.author,
    op.seq,
    hlc.ts,
    hlc.c,
    op.deps || [],
    op.kind,
    op.target,
    op.room || '',
    op.place || '',
    op.text || '',
  ]);
}

/** Default deterministic signer (used only when caller passes no custom sign/verify). @param {PeerOp} op @param {string} _me */
function defaultSign(op, _me) {
  return 'sig:' + op.author + ':' + canonicalOpBody(op);
}

/** Default verifier matching defaultSign against a server-vouched key string `key:<author>`. @param {PeerOp} op @param {string} pubKey */
function defaultVerify(op, pubKey) {
  if (!pubKey || typeof op.sig !== 'string') {
    return false;
  }
  return pubKey === ('key:' + op.author) && op.sig === defaultSign(op, op.author);
}

/** Pure UTF-8 byte length counter (no Node Buffer needed in browsers). @param {string} str */
function utf8Bytes(str) {
  let bytes = 0;
  for (let i = 0; i < str.length; ++i) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      bytes += 4;
      ++i;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/** Deterministic 64-bit hex hash of an op's canonical signed body for equivocation tie-breaks. @param {Raw<PeerOp>} op */
function hashOp(op) {
  const s = canonicalOpBody(op);
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < s.length; ++i) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/** Parse `${author}:${seq}` into its components, or null if malformed. @param {string} id */
function parseOpId(id) {
  if (typeof id !== 'string') {
    return null;
  }
  const idx = id.lastIndexOf(':');
  if (idx <= 0 || idx === id.length - 1) {
    return null;
  }
  const seq = Number(id.slice(idx + 1));
  if (!Number.isInteger(seq) || seq < 1) {
    return null;
  }
  return { author: id.slice(0, idx), seq };
}

/** Deep-clone plain JSON data without sharing references across states. @template T @param {T} v @returns {T} */
function clone(v) {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

/**
 * Create a pure WebRTC collaboration state machine.
 * @param {PeerOpts} opts
 */
function create(opts) {
  if (!opts || typeof opts.me !== 'string' || !opts.me) {
    throw new Error('peers.create requires non-empty string `me`');
  }
  const me = opts.me;
  const nowFn = typeof opts.now === 'function' ? opts.now : () => 0;
  const randFn = typeof opts.random === 'function' ? opts.random : () => 0;
  const signFn = typeof opts.sign === 'function' ? opts.sign : defaultSign;
  const verifyFn = typeof opts.verify === 'function' ? opts.verify : defaultVerify;
  const canFn = typeof opts.can === 'function' ? opts.can : null;
  const fault = typeof opts.fault === 'string' ? opts.fault : null;
  const lim = Object.assign({}, DEFAULTS, opts.limits || {});

  /** @type {boolean} */
  let joined = false;
  /** @type {string | null} */
  let room = null;
  /** @type {'mesh' | 'server'} */
  let mode = 'mesh';
  /** @type {boolean} */
  let serverOnline = false;
  /** @type {boolean} */
  let serverSyncPending = false;
  /** @type {boolean} */
  let needsServerCatchup = false;
  /** @type {number} */
  let bootEpoch = 1;
  /** @type {number} */
  let persistedBoot = 0;
  /** @type {number} */
  let nextConnId = 1;
  /** @type {number} */
  let nextNegSeq = 1;
  /** @type {Hlc} */
  let hlc = { ts: 0, c: 0 };
  /** @type {number} */
  let mySeq = 0;
  /** @type {number} The latest this machine's OWN clock ever said: what others may be ahead of. */
  let ownWall = 0;

  /** @type {Set<string>} */
  const members = new Set([me]);
  /** @type {Map<string, string>} Server-vouched keys: peerId -> pubKey */
  const vouched = new Map();
  /** @type {Map<string, Conn>} Active per-peer WebRTC negotiation & channel state */
  const conns = new Map();
  /** @type {Map<string, PresenceEntry>} Ephemeral LWW presence (never persisted) */
  const presence = new Map();
  /** @type {Map<string, PeerOp>} Applied op log keyed by op.id */
  const ops = new Map();
  /** @type {Map<string, string>} Original canonical body hash per op id (for equivocation checks) */
  const opHashes = new Map();
  /** @type {string[]} Arrival order of op ids (used only by seeded fault `arrival_order`) */
  const opOrder = [];
  /** @type {Map<string, PeerOp>} Ops waiting on causal deps */
  const deferred = new Map();
  /** @type {Set<string>} Permanently deleted target ids */
  const deletedTargets = new Set();
  /** @type {Map<string, number>} Vector clock: author -> highest contiguous seq */
  const vc = new Map();
  /** @type {Map<string, PeerOp>} Offline/un-acked ops waiting to be given to server */
  const pendingServer = new Map();
  /** @type {Set<string>} Op ids currently in flight to server */
  const serverInFlight = new Set();
  /** @type {Map<string, number>} Compacted watermark: author -> highest contiguous server-acked seq */
  const serverAckedFloor = new Map();
  /** @type {Set<string>} Sparse server-acked op ids above serverAckedFloor */
  const serverAcked = new Set();
  /** @type {Set<string>} Op ids explicitly rejected by server permissions */
  const serverRejected = new Set();
  /** @type {number} */
  let forgedCount = 0;
  /** @type {number} */
  let conflictCount = 0;
  /** @type {number} */
  let slowDrops = 0;

  /** @param {string} peer */
  function isPolite(peer) {
    if (fault === 'both_impolite') {
      return false;
    }
    return me < peer;
  }

  /** Own clock, never going back, and never moved by what anyone else says. @param {number} [wall] */
  function readWall(wall) {
    ownWall = Math.max(ownWall, Number.isFinite(wall) ? Math.floor(/** @type {number} */ (wall)) : 0,
      Math.floor(nowFn()));
    return ownWall;
  }

  /** @param {number} [wall] */
  function tickHlc(wall) {
    readWall(wall);
    const w = Number.isFinite(wall) ? Math.floor(/** @type {number} */ (wall)) : Math.floor(nowFn());
    if (w > hlc.ts) {
      hlc = { ts: w, c: 0 };
    } else if (hlc.c >= MAX_COUNT) {
      hlc = { ts: hlc.ts + 1, c: 0 };
    } else {
      hlc = { ts: hlc.ts, c: hlc.c + 1 };
    }
    return { ts: hlc.ts, c: hlc.c };
  }

  /** @param {Hlc} remote @param {number} [wall] */
  function mergeHlc(remote, wall) {
    const w = Number.isFinite(wall) ? Math.floor(/** @type {number} */ (wall)) : Math.floor(nowFn());
    const cap = fault === 'unbounded_clock_skew'
      ? remote.ts
      // (half of what is accepted: or what is written here next would be too far ahead for one whose clock
      // is a little behind this one)
      : Math.min(remote.ts, readWall(wall) + Math.floor(lim.maxClockSkewMs / 2));
    const maxTs = Math.max(w, hlc.ts, cap);
    let c = 0;
    if (maxTs === hlc.ts && maxTs === cap) {
      c = Math.max(hlc.c, remote.c) + 1;
    } else if (maxTs === hlc.ts) {
      c = hlc.c + 1;
    } else if (maxTs === cap) {
      c = remote.c + 1;
    }
    hlc = c > MAX_COUNT ? { ts: maxTs + 1, c: 0 } : { ts: maxTs, c };
  }

  /** Check whether an op id has already been acknowledged by the server. @param {string} id */
  function isServerAcked(id) {
    if (serverAcked.has(id)) {
      return true;
    }
    const parsed = parseOpId(id);
    if (!parsed) {
      return false;
    }
    return parsed.seq <= (serverAckedFloor.get(parsed.author) || 0);
  }

  /** Record server acknowledgment and compact contiguous watermarks per author. @param {string} id */
  function markServerAcked(id) {
    const parsed = parseOpId(id);
    if (!parsed) {
      serverAcked.add(id);
      return;
    }
    let floor = serverAckedFloor.get(parsed.author) || 0;
    if (parsed.seq <= floor) {
      return;
    }
    serverAcked.add(id);
    while (serverAcked.has(`${parsed.author}:${floor + 1}`)) {
      serverAcked.delete(`${parsed.author}:${floor + 1}`);
      ++floor;
    }
    if (floor > 0) {
      serverAckedFloor.set(parsed.author, floor);
    }
  }

  /** Recompute vector clock entry for an author (allowing tombstoned seq skips). @param {string} author */
  function updateVc(author) {
    let cur = vc.get(author) || 0;
    while (ops.has(`${author}:${cur + 1}`) || deletedTargets.has(`${author}:${cur + 1}`)) {
      ++cur;
    }
    if (cur > 0) {
      vc.set(author, cur);
    }
  }

  /** Compact already-deleted, server-acked ops and old tombstones so saved state stays bounded. */
  function compactStorage() {
    if (ops.size <= lim.maxOps && deletedTargets.size <= lim.maxOps) {
      return;
    }
    // Never evict any target that still has an op waiting for the server.
    /** @type {Set<string>} */
    const busyTargets = new Set();
    for (const op of pendingServer.values()) {
      busyTargets.add(op.target);
    }
    for (const id of serverInFlight) {
      const op = ops.get(id);
      if (op) {
        busyTargets.add(op.target);
      }
    }

    if (ops.size > lim.maxOps) {
      for (const id of opOrder.slice()) {
        if (ops.size <= lim.maxOps) {
          break;
        }
        const op = ops.get(id);
        if (!op) {
          continue;
        }
        if (deletedTargets.has(op.target) && !busyTargets.has(op.target)
          && !pendingServer.has(id) && !serverInFlight.has(id)) {
          ops.delete(id);
          opHashes.delete(id);
        }
      }
      // Trim opOrder in place to match remaining ops.
      let write = 0;
      for (const id of opOrder) {
        if (ops.has(id)) {
          opOrder[write++] = id;
        }
      }
      opOrder.length = write;
    }

    if (deletedTargets.size > lim.maxOps) {
      /** @type {Set<string>} */
      const liveTargets = new Set();
      for (const op of ops.values()) {
        liveTargets.add(op.target);
      }
      for (const t of [...deletedTargets]) {
        if (deletedTargets.size <= lim.maxOps) {
          break;
        }
        if (!liveTargets.has(t) && !busyTargets.has(t)) {
          deletedTargets.delete(t);
        }
      }
    }
  }

  /** Emit a persist.save effect with both full snapshot and incremental delta hint. @param {PeerEffect[]} fx @param {SaveDelta} delta */
  function emitSave(fx, delta) {
    persistedBoot = bootEpoch;
    // (whole each time is much work when much is kept: a host that reads it itself says `snapshots: false`)
    fx.push({
      type: 'persist.save',
      ...(opts.snapshots === false ? {} : { snapshot: snapshot() }),
      delta: delta || null,
    });
  }

  /** Produce a JSON-safe durable snapshot for page storage (never includes presence or sockets). @returns {PeerSnapshot} */
  function snapshot() {
    /** @type {PeerOp[]} */
    const opsArr = [];
    for (const op of ops.values()) {
      // Seeded fault `drop_on_crash`: drops un-synced local ops from durable snapshot.
      if (fault === 'drop_on_crash' && pendingServer.has(op.id)) {
        continue;
      }
      opsArr.push(clone(op));
    }
    const pendArr = fault === 'drop_on_crash'
      ? []
      : [...pendingServer.values()].map(op => clone(op));
    return {
      me,
      bootEpoch,
      hlc: { ts: hlc.ts, c: hlc.c },
      mySeq,
      ops: opsArr,
      deletedTargets: [...deletedTargets],
      // (a deleted note's text is gone, so what it was can no longer be told from what is kept of it)
      scrubbed: opsArr.filter(op => deletedTargets.has(op.target)).map(op => [op.id, opHashes.get(op.id)]),
      vc: [...vc.entries()],
      pendingServer: pendArr,
      serverInFlight: [...serverInFlight],
      serverAckedFloor: [...serverAckedFloor.entries()],
      serverAcked: [...serverAcked],
      serverRejected: [...serverRejected],
      vouched: [...vouched.entries()],
    };
  }

  /** Restore durable state from a crash/reload snapshot (bumping bootEpoch). @param {Partial<PeerSnapshot>} snap */
  function loadSnapshot(snap) {
    if (!snap || typeof snap !== 'object') {
      return;
    }
    const prevBoot = Number(snap.bootEpoch) || 1;
    persistedBoot = prevBoot;
    bootEpoch = prevBoot + 1;
    if (snap.hlc && Number.isFinite(snap.hlc.ts)) {
      hlc = { ts: snap.hlc.ts, c: snap.hlc.c || 0 };
    }
    mySeq = Number(snap.mySeq) || 0;
    for (const [k, v] of snap.vouched || []) {
      vouched.set(k, v);
    }
    for (const [k, v] of snap.vc || []) {
      vc.set(k, Number(v) || 0);
    }
    for (const [k, v] of snap.serverAckedFloor || []) {
      serverAckedFloor.set(k, Number(v) || 0);
    }
    for (const t of snap.deletedTargets || []) {
      deletedTargets.add(t);
    }
    const scrubbed = new Map(snap.scrubbed || []);
    for (const op of snap.ops || []) {
      const clean = sanitizeOp(op);
      if (clean) {
        ops.set(clean.id, clean);
        opHashes.set(clean.id, scrubbed.get(clean.id) || hashOp(clean));
        opOrder.push(clean.id);
        updateVc(clean.author);
      }
    }
    for (const id of snap.serverAcked || []) {
      markServerAcked(id);
    }
    for (const id of snap.serverRejected || []) {
      serverRejected.add(id);
    }
    for (const id of snap.serverInFlight || []) {
      if (!isServerAcked(id) && !serverRejected.has(id)) {
        serverInFlight.add(id);
      }
    }
    for (const op of snap.pendingServer || []) {
      if (!isServerAcked(op.id) && !serverRejected.has(op.id)) {
        const clean = sanitizeOp(op);
        if (clean) {
          pendingServer.set(clean.id, clean);
        }
      }
    }
  }

  /** Full internal state export for BFS model-checker branching (pure JSON). @returns {PeerFull} */
  function exportState() {
    /** @type {[string, Conn][]} */
    const connArr = [];
    for (const [p, c] of conns.entries()) {
      connArr.push([p, clone(c)]);
    }
    return {
      joined,
      room,
      mode,
      serverOnline,
      serverSyncPending,
      needsServerCatchup,
      bootEpoch,
      persistedBoot,
      nextConnId,
      nextNegSeq,
      hlc: { ts: hlc.ts, c: hlc.c },
      mySeq,
      ownWall,
      members: [...members],
      vouched: [...vouched.entries()],
      conns: connArr,
      presence: [...presence.entries()].map(([k, v]) => [k, clone(v)]),
      ops: [...ops.entries()].map(([k, v]) => [k, clone(v)]),
      opHashes: [...opHashes.entries()],
      opOrder: opOrder.slice(),
      deferred: [...deferred.entries()].map(([k, v]) => [k, clone(v)]),
      deletedTargets: [...deletedTargets],
      vc: [...vc.entries()],
      pendingServer: [...pendingServer.entries()].map(([k, v]) => [k, clone(v)]),
      serverInFlight: [...serverInFlight],
      serverAckedFloor: [...serverAckedFloor.entries()],
      serverAcked: [...serverAcked],
      serverRejected: [...serverRejected],
      forgedCount,
      conflictCount,
      slowDrops,
    };
  }

  /** Restore exact full internal state (used by BFS model checker). @param {PeerFull} full */
  function loadFull(full) {
    joined = !!full.joined;
    room = full.room || null;
    mode = full.mode === 'server' ? 'server' : 'mesh';
    serverOnline = !!full.serverOnline;
    serverSyncPending = !!full.serverSyncPending;
    needsServerCatchup = !!full.needsServerCatchup;
    bootEpoch = full.bootEpoch || 1;
    persistedBoot = full.persistedBoot || 0;
    nextConnId = full.nextConnId || 1;
    nextNegSeq = full.nextNegSeq || 1;
    hlc = { ts: full.hlc.ts, c: full.hlc.c };
    mySeq = full.mySeq || 0;
    ownWall = full.ownWall || 0;
    members.clear();
    for (const m of full.members || [me]) {
      members.add(m);
    }
    vouched.clear();
    for (const [k, v] of full.vouched || []) {
      vouched.set(k, v);
    }
    conns.clear();
    for (const [p, c] of full.conns || []) {
      conns.set(p, clone(c));
    }
    presence.clear();
    for (const [k, v] of full.presence || []) {
      presence.set(k, clone(v));
    }
    ops.clear();
    for (const [k, v] of full.ops || []) {
      ops.set(k, clone(v));
    }
    opHashes.clear();
    for (const [k, v] of full.opHashes || []) {
      opHashes.set(k, v);
    }
    opOrder.length = 0;
    for (const id of full.opOrder || []) {
      opOrder.push(id);
    }
    deferred.clear();
    for (const [k, v] of full.deferred || []) {
      deferred.set(k, clone(v));
    }
    deletedTargets.clear();
    for (const t of full.deletedTargets || []) {
      deletedTargets.add(t);
    }
    vc.clear();
    for (const [k, v] of full.vc || []) {
      vc.set(k, v);
    }
    pendingServer.clear();
    for (const [k, v] of full.pendingServer || []) {
      pendingServer.set(k, clone(v));
    }
    serverInFlight.clear();
    for (const id of full.serverInFlight || []) {
      serverInFlight.add(id);
    }
    serverAckedFloor.clear();
    for (const [k, v] of full.serverAckedFloor || []) {
      serverAckedFloor.set(k, v);
    }
    serverAcked.clear();
    for (const id of full.serverAcked || []) {
      serverAcked.add(id);
    }
    serverRejected.clear();
    for (const id of full.serverRejected || []) {
      serverRejected.add(id);
    }
    forgedCount = full.forgedCount || 0;
    conflictCount = full.conflictCount || 0;
    slowDrops = full.slowDrops || 0;
  }

  if (opts.restoreFull) {
    loadFull(opts.restoreFull);
  } else if (opts.snapshot) {
    loadSnapshot(opts.snapshot);
  }

  // ------------------------------------------------------------------ connection helpers

  /** @param {string} peer */
  function makeConn(peer) {
    /** @type {Conn} */
    const c = {
      peer,
      polite: isPolite(peer),
      state: 'idle',
      connId: 0,
      extraOpen: 0,
      epoch: 0,
      remoteEpoch: 0,
      remoteBootEpoch: 0,
      pendingOffer: null,
      answerReceived: false,
      lastAnswer: null,
      retries: 0,
      tieSent: false,
      dcOpen: false,
      queued: [],
      needsSync: false,
      sendMore: false,
      sentTo: null,
    };
    conns.set(peer, c);
    return c;
  }

  /** @param {string} peer */
  function getConn(peer) {
    return conns.get(peer) || makeConn(peer);
  }

  /** Close a peer connection and cancel its retry timer. @param {Conn} c @param {PeerEffect[]} fx */
  function closeConn(c, fx) {
    if (c.connId > 0) {
      fx.push({ type: 'rtc.close', peer: c.peer, connId: c.connId });
      fx.push({ type: 'timer.clear', key: 'neg:' + c.peer });
    }
    c.state = 'idle';
    c.connId = 0;
    c.extraOpen = 0;
    c.pendingOffer = null;
    c.answerReceived = false;
    c.lastAnswer = null;
    c.retries = 0;
    c.tieSent = false;
    c.dcOpen = false;
    c.queued = [];
    c.needsSync = false;
    c.sendMore = false;
    c.sentTo = null;
  }

  /** Initiate an offer to `peer` if idle and in mesh mode. @param {string} peer @param {PeerEffect[]} fx */
  function startOffer(peer, fx) {
    if (!joined || mode !== 'mesh' || peer === me) {
      return;
    }
    const c = getConn(peer);
    if (c.state !== 'idle') {
      return;
    }
    const epoch = bootEpoch * 10000 + (++nextNegSeq);
    c.connId = nextConnId++;
    c.state = 'have-local-offer';
    c.epoch = epoch;
    c.retries = 0;
    c.tieSent = false;
    c.answerReceived = false;
    c.dcOpen = false;
    /** @type {Signal} */
    const offer = {
      type: 'sig.offer',
      to: peer,
      from: me,
      bootEpoch,
      epoch,
      connId: c.connId,
      sdp: `offer:${me}->${peer}:${epoch}`,
    };
    c.pendingOffer = offer;
    fx.push({ type: 'rtc.createOffer', peer, connId: c.connId, epoch });
    fx.push({ type: 'sig.send', to: peer, msg: offer });
    fx.push({ type: 'timer.set', key: 'neg:' + peer, ms: lim.retryMs });
  }

  /** Recompute mesh vs server mode whenever membership changes. @param {PeerEffect[]} fx */
  function reconcileMode(fx) {
    const wantMode = members.size > lim.maxMesh ? 'server' : 'mesh';
    if (wantMode !== mode) {
      mode = wantMode;
      fx.push({ type: 'mode.change', mode, members: members.size });
      if (mode === 'server') {
        for (const c of conns.values()) {
          closeConn(c, fx);
        }
        return;
      }
    }
    if (joined && mode === 'mesh') {
      for (const p of members) {
        if (p !== me && (conns.get(p)?.state ?? 'idle') === 'idle') {
          startOffer(p, fx);
        }
      }
    }
  }

  /**
   * Queue or send one data-channel frame, strictly respecting `limits.maxQueue`.
   * @param {Conn} c @param {Frame} payload @param {boolean} reliable @param {PeerEffect[]} fx
   */
  function sendToPeer(c, payload, reliable, fx) {
    if (c.state !== 'open' || !c.dcOpen) {
      return;
    }
    // Check back-pressure cap so a slow peer can NEVER grow memory past limits.maxQueue.
    if (fault !== 'unbounded_queue' && c.queued.length >= lim.maxQueue) {
      ++slowDrops;
      if (!reliable) {
        return;
      }
      // Drop queued reliable frames and mark needsSync so the peer catches up via vector clock.
      c.queued = [];
      c.needsSync = true;
      c.sentTo = null;
      fx.push({ type: 'rtc.slow', peer: c.peer, dropped: slowDrops });
      return;
    }
    const frame = { payload, reliable };
    c.queued.push(frame);
    fx.push({ type: 'dc.send', peer: c.peer, connId: c.connId, reliable, payload });
  }

  /** Send our vector clock plus sparse above-gap op ids so remote sends only missing ops. @param {Conn} c @param {PeerEffect[]} fx */
  function sendVectorClock(c, fx) {
    const vcObj = Object.fromEntries(vc.entries());
    /** @type {string[]} */
    const have = [];
    for (const op of ops.values()) {
      if (op.seq > (vc.get(op.author) || 0)) {
        have.push(op.id);
      }
    }
    for (const id of deferred.keys()) {
      have.push(id);
    }
    have.sort();
    // (one left out is sent once more than it need be, which is all)
    let chars = 0;
    const fits = have.filter(id => (chars += id.length + 3) <= MAX_HAVE_CHARS);
    sendToPeer(c, { kind: 'sync.vc', vc: vcObj, have: fits }, true, fx);
  }

  /**
   * Flush ops missing from a peer's vector clock, bounded by syncBatch and remaining queue room.
   *
   * A batch goes on from where the last one ended (`sentTo`), whatever was taken of it: a peer may refuse an
   * op (no key for its author, no room left), and one that began anew would send the same for ever.
   * @param {Conn} c @param {unknown} remoteVc @param {unknown} remoteHave @param {PeerEffect[]} fx
   */
  function sendMissingOps(c, remoteVc, remoteHave, fx) {
    const haveSet = new Set(isList(remoteHave) ? remoteHave : []);
    const has = /** @type {Record<string, unknown>} */ (isObject(remoteVc) ? remoteVc : {});
    /** @type {PeerOp[]} */
    const missing = [];
    for (const op of ops.values()) {
      const seen = Number(has[op.author]) || 0;
      if (op.seq > seen && !haveSet.has(op.id)) {
        // Never send deleted create/edit ops; only send signed delete tombstones.
        if (deletedTargets.has(op.target) && op.kind !== 'delete') {
          continue;
        }
        missing.push(op);
      }
    }
    missing.sort(cmpOp);
    const roomLeft = fault === 'unbounded_queue'
      ? missing.length
      : Math.max(0, lim.maxQueue - c.queued.length);
    const { sentTo } = c;
    const rest = sentTo ? missing.filter(op => cmpOp(op, sentTo) > 0) : missing;
    const batch = rest.slice(0, Math.min(lim.syncBatch, roomLeft));
    for (const op of batch) {
      sendToPeer(c, { kind: 'op', op }, true, fx);
    }
    // (a queue that filled up meanwhile has set this back to the start)
    if (rest.length > batch.length) {
      c.sendMore = true;
      const end = batch.at(-1);
      if (end && !c.needsSync) {
        const { id, hlc: at, author, seq } = end;
        c.sentTo = { id, hlc: at, author, seq };
      }
    } else {
      c.sentTo = null;
    }
  }

  /** Flush offline/un-sent ops to the server, strictly once per op id, in causal order. @param {PeerEffect[]} fx */
  function flushServer(fx) {
    if (!serverOnline || !pendingServer.size || serverSyncPending) {
      return;
    }
    const ordered = [...pendingServer.values()].sort(cmpOp);
    /** @type {string[]} */
    const pushed = [];
    for (const op of ordered) {
      if (fault !== 'dup_server_push') {
        if (isServerAcked(op.id) || serverInFlight.has(op.id) || serverRejected.has(op.id)) {
          continue;
        }
      }
      serverInFlight.add(op.id);
      pushed.push(op.id);
      fx.push({ type: 'server.push', op: clone(op) });
    }
    if (pushed.length) {
      // Persist in-flight intent before crash so a rebooted peer queries server.sync instead of duplicating.
      emitSave(fx, { inFlight: pushed });
    }
  }

  // ------------------------------------------------------------------ op validation & application

  /**
   * Whitelist and copy ONLY signed op fields so unsigned extra fields are never kept or relayed.
   * @param {Raw<PeerOp>} op one whose kind and clock were looked at @returns {PeerOp | null}
   */
  function sanitizeOp(op) {
    if (!op || typeof op !== 'object') {
      return null;
    }
    if (fault === 'keep_unsigned') {
      return /** @type {PeerOp} */ (clone(op));
    }
    const hlc = /** @type {Hlc} */ (op.hlc);
    /** @type {string[]} */
    const deps = [];
    if (isList(op.deps)) {
      for (const d of op.deps) {
        if (typeof d === 'string' && d.length <= MAX_ID) {
          deps.push(d);
        }
      }
    }
    /** @type {Omit<PeerOp, 'sig'>} */
    const clean = {
      id: String(op.id),
      author: String(op.author),
      seq: Number(op.seq),
      hlc: { ts: Number(hlc.ts), c: Number(hlc.c) },
      deps,
      kind: /** @type {OpKind} */ (op.kind),
      target: String(op.target),
    };
    if (typeof op.room === 'string' && op.room) {
      clean.room = op.room;
    }
    if (typeof op.place === 'string' && op.place) {
      clean.place = op.place;
    }
    if (op.kind !== 'delete' && op.text !== undefined) {
      clean.text = fault === 'unchecked_text' ? /** @type {string} */ (clone(op.text)) : String(op.text);
    }
    return Object.assign(clean, { sig: typeof op.sig === 'string' ? op.sig : '' });
  }

  /** Verify structural rules, bounds, skew, ownership, and server-vouched signature on an op.
   * @param {unknown} raw @returns {{ ok: true, op: PeerOp } | { ok: false, reason: string }} */
  function validateOp(raw) {
    if (!isObject(raw)) {
      return { ok: false, reason: 'bad-shape' };
    }
    /** @type {Raw<PeerOp>} */
    const op = raw;
    if (typeof op.id !== 'string' || typeof op.author !== 'string'
      || !op.id || !op.author || op.id.length > MAX_ID || op.author.length > MAX_AUTHOR) {
      return { ok: false, reason: 'bad-id' };
    }
    if (typeof op.seq !== 'number' || !Number.isInteger(op.seq) || op.seq < 1 || op.id !== `${op.author}:${op.seq}`) {
      return { ok: false, reason: 'bad-seq' };
    }
    if (!isKind(op.kind) || typeof op.target !== 'string'
      || !op.target || op.target.length > MAX_ID) {
      return { ok: false, reason: 'bad-target' };
    }
    // A `create` op MUST create its own id so an attacker cannot overwrite someone else's note.
    if (fault !== 'hijack_create' && op.kind === 'create' && op.target !== op.id) {
      return { ok: false, reason: 'hijack-create' };
    }
    if (!isClock(op.hlc)) {
      return { ok: false, reason: 'bad-hlc' };
    }
    // Bound future clock skew so one rogue peer cannot drag everyone's HLC into the future.
    const maxTs = readWall() + lim.maxClockSkewMs;
    if (fault !== 'unbounded_clock_skew' && op.hlc.ts > maxTs) {
      return { ok: false, reason: 'clock-skew' };
    }
    if (op.room !== undefined && (typeof op.room !== 'string' || op.room.length > MAX_ROOM)) {
      return { ok: false, reason: 'bad-room' };
    }
    if (op.place !== undefined && (typeof op.place !== 'string' || op.place.length > MAX_PLACE)) {
      return { ok: false, reason: 'bad-place' };
    }
    if (op.deps !== undefined) {
      if (!isList(op.deps) || op.deps.length > 16
        || op.deps.some(d => typeof d !== 'string' || !d || d.length > MAX_ID)) {
        return { ok: false, reason: 'bad-deps' };
      }
    }
    if (fault !== 'unchecked_text' && op.text !== undefined) {
      if (typeof op.text !== 'string') {
        return { ok: false, reason: 'bad-text' };
      }
      const maxBytes = Math.min(lim.maxTextBytes, lim.maxMsgBytes);
      if (utf8Bytes(op.text) > maxBytes) {
        return { ok: false, reason: 'text-too-large' };
      }
    }
    const clean = sanitizeOp(op);
    if (!clean) {
      return { ok: false, reason: 'bad-shape' };
    }
    if (fault === 'skip_verify') {
      return { ok: true, op: clean };
    }
    const pubKey = vouched.get(clean.author);
    if (!pubKey) {
      return { ok: false, reason: 'unvouched' };
    }
    if (!verifyFn(clean, pubKey)) {
      return { ok: false, reason: 'bad-sig' };
    }
    if (canFn && !canFn(clean.author, clean.kind, clean.target)) {
      return { ok: false, reason: 'forbidden' };
    }
    return { ok: true, op: clean };
  }

  /**
   * Apply one verified, sanitized op (handling equivocation conflicts and causal deferral).
   * @param {PeerOp} op @param {boolean} isLocal @param {PeerEffect[]} fx
   * @returns {{ status: 'added' | 'replaced' | 'kept' | 'dup' | 'deferred' | 'full', winner?: PeerOp }}
   */
  function applyOp(op, isLocal, fx) {
    const incomingHash = hashOp(op);
    const prev = ops.get(op.id);
    if (prev) {
      const prevHash = opHashes.get(op.id) || hashOp(prev);
      if (incomingHash === prevHash) {
        return { status: 'dup' };
      }
      if (fault === 'equivocation_first_wins') {
        return { status: 'dup' };
      }
      // Two differently-signed ops share one id: pick deterministic winner by hash (tie-break body).
      ++conflictCount;
      const incomingWins = incomingHash > prevHash
        || (incomingHash === prevHash && canonicalOpBody(op) > canonicalOpBody(prev));
      fx.push({
        type: 'op.conflict',
        id: op.id,
        prevHash,
        newHash: incomingHash,
        winner: incomingWins ? 'incoming' : 'existing',
      });
      if (!incomingWins) {
        return { status: 'kept', winner: prev };
      }
      const storedWin = clone(op);
      if (storedWin.kind === 'delete') {
        deletedTargets.add(storedWin.target);
        storedWin.text = '';
      } else if (deletedTargets.has(storedWin.target)) {
        storedWin.text = '';
      }
      ops.set(storedWin.id, storedWin);
      opHashes.set(storedWin.id, incomingHash);
      if (!isLocal) {
        mergeHlc(storedWin.hlc);
      }
      return { status: 'replaced', winner: storedWin };
    }

    if (!isLocal && ops.size >= lim.maxOps) {
      compactStorage();
      if (ops.size >= lim.maxOps) {
        needsServerCatchup = true;
        fx.push({
          type: 'ops.full',
          id: op.id,
          limit: lim.maxOps,
          needServerSync: true,
        });
        return { status: 'full' };
      }
    }

    const deps = Array.isArray(op.deps) ? op.deps : [];
    const missingDep = deps.some(d => !ops.has(d) && !deletedTargets.has(d));
    if (missingDep) {
      if (deferred.size < lim.maxOps) {
        deferred.set(op.id, clone(op));
        return { status: 'deferred' };
      }
      needsServerCatchup = true;
      fx.push({
        type: 'ops.full',
        id: op.id,
        limit: lim.maxOps,
        needServerSync: true,
      });
      return { status: 'full' };
    }

    const stored = clone(op);
    if (stored.kind === 'delete') {
      deletedTargets.add(stored.target);
      stored.text = '';
      // Scrub text from any earlier ops on this target so deleted text never lingers in memory.
      for (const old of ops.values()) {
        if (old.target === stored.target && old.kind !== 'delete') {
          old.text = '';
        }
      }
    } else if (deletedTargets.has(stored.target)) {
      // Target already deleted: keep tombstone dominance and wipe text immediately.
      stored.text = '';
    }

    ops.set(stored.id, stored);
    opHashes.set(stored.id, incomingHash);
    opOrder.push(stored.id);
    if (!isLocal) {
      mergeHlc(stored.hlc);
    }
    updateVc(stored.author);

    // Drain any deferred ops whose deps are now satisfied.
    let progress = true;
    while (progress) {
      progress = false;
      for (const [did, dop] of [...deferred.entries()]) {
        const dDeps = Array.isArray(dop.deps) ? dop.deps : [];
        if (dDeps.every(d => ops.has(d) || deletedTargets.has(d))) {
          deferred.delete(did);
          applyOp(dop, false, fx);
          progress = true;
        }
      }
    }
    return { status: 'added', winner: stored };
  }

  /** Materialize the deterministic view from the applied op set. @returns {Record<string, PeerItem>} */
  function view() {
    /** @type {Map<string, { id: string, author: string, room: string | null, place: string | null, text: string,
     *   resolved: boolean, deleted: boolean, lastEditOp: string | null }>} */
    const byTarget = new Map();
    const list = fault === 'arrival_order'
      ? opOrder.flatMap(id => ops.get(id) ?? [])
      : [...ops.values()].sort(cmpOp);

    for (const op of list) {
      let item = byTarget.get(op.target);
      if (!item) {
        item = {
          id: op.target,
          author: op.author,
          room: op.room || null,
          place: op.place || null,
          text: '',
          resolved: false,
          deleted: false,
          lastEditOp: null,
        };
        byTarget.set(op.target, item);
      }

      if (op.kind === 'delete') {
        item.deleted = true;
        item.text = '';
        item.lastEditOp = null;
        continue;
      }

      if (item.deleted) {
        // Seeded fault `resurrect_on_late_edit`: lets an edit with higher HLC resurrect a delete.
        if (fault === 'resurrect_on_late_edit' && op.kind === 'edit') {
          item.deleted = false;
          item.text = op.text || '';
        }
        continue;
      }

      if (op.kind === 'create') {
        item.author = op.author;
        item.room = op.room || item.room;
        item.place = op.place || item.place;
        if (!item.lastEditOp) {
          item.text = op.text || '';
        }
      } else if (op.kind === 'edit') {
        item.text = op.text || '';
        item.lastEditOp = op.id;
      } else if (op.kind === 'resolve') {
        item.resolved = true;
      } else if (op.kind === 'reopen') {
        item.resolved = false;
      }
    }

    /** @type {Record<string, PeerItem>} */
    const out = {};
    const items = [...byTarget].sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [k, it] of items) {
      if (it.deleted) {
        out[k] = { id: it.id, deleted: true, text: '' };
      } else {
        out[k] = {
          id: it.id,
          author: it.author,
          room: it.room,
          place: it.place,
          text: it.text,
          resolved: it.resolved,
          deleted: false,
        };
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ main event dispatcher

  /**
   * Process one input event and return the ordered list of side effects for the host to run.
   * @param {PeerEvent} e
   * @returns {PeerEffect[]}
   */
  function send(e) {
    /** @type {PeerEffect[]} */
    const fx = [];
    if (!e || typeof e !== 'object') {
      return fx;
    }

    if (e.type === 'room.join') {
      joined = true;
      room = typeof e.room === 'string' ? e.room : 'all';
      if (isObject(e.vouched)) {
        for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (e.vouched))) {
          vouched.set(k, String(v));
        }
      }
      if (isList(e.members)) {
        members.clear();
        members.add(me);
        for (const m of e.members) {
          if (typeof m === 'string' && m) {
            members.add(m);
          }
        }
      }
      // Persist bumped bootEpoch immediately after a crash/reload so a second crash still advances it.
      if (persistedBoot > 0 && bootEpoch !== persistedBoot) {
        emitSave(fx, { bootEpoch });
      }
      reconcileMode(fx);
      return fx;
    }

    if (e.type === 'studio.leave') {
      joined = false;
      room = null;
      for (const c of conns.values()) {
        closeConn(c, fx);
      }
      conns.clear();
      members.clear();
      members.add(me);
      presence.clear();
      return fx;
    }

    if (e.type === 'peer.joined') {
      const p = e.peer;
      if (typeof p === 'string' && p && p !== me) {
        if (e.pubKey) {
          vouched.set(p, String(e.pubKey));
        }
        members.add(p);
        reconcileMode(fx);
      }
      return fx;
    }

    if (e.type === 'peer.left') {
      const p = e.peer;
      if (typeof p === 'string' && p && p !== me) {
        members.delete(p);
        presence.delete(p);
        const c = conns.get(p);
        if (c) {
          closeConn(c, fx);
          conns.delete(p);
        }
        reconcileMode(fx);
      }
      return fx;
    }

    if (e.type === 'server.vouch') {
      if (typeof e.peer === 'string' && e.peer && typeof e.pubKey === 'string' && e.pubKey) {
        vouched.set(e.peer, e.pubKey);
      }
      return fx;
    }

    if (e.type === 'server.up') {
      serverOnline = true;
      if (needsServerCatchup) {
        needsServerCatchup = false;
        fx.push({ type: 'server.catchup', reason: 'ops-full' });
      }
      if (serverInFlight.size > 0 && fault !== 'dup_server_push') {
        // Ask the server which in-flight ops it already stored before pushing ANY newer ops.
        serverSyncPending = true;
        fx.push({ type: 'server.sync', ids: [...serverInFlight] });
      } else {
        flushServer(fx);
      }
      // Network/signalling returned: reset retry budget on any stalled mesh handshakes.
      if (joined && mode === 'mesh') {
        for (const c of conns.values()) {
          if (c.state === 'have-local-offer' && c.pendingOffer) {
            c.retries = 0;
            fx.push({ type: 'timer.set', key: 'neg:' + c.peer, ms: lim.retryMs });
          }
        }
      }
      return fx;
    }

    if (e.type === 'server.have') {
      serverSyncPending = false;
      const have = new Set(isList(e.ids) ? e.ids : []);
      /** @type {string[]} */
      const ackedIds = [];
      for (const id of [...serverInFlight]) {
        serverInFlight.delete(id);
        if (have.has(id)) {
          pendingServer.delete(id);
          markServerAcked(id);
          ackedIds.push(id);
        }
      }
      compactStorage();
      emitSave(fx, { ackedIds });
      flushServer(fx);
      return fx;
    }

    if (e.type === 'server.down') {
      serverOnline = false;
      serverSyncPending = false;
      return fx;
    }

    if (e.type === 'server.ack') {
      if (typeof e.id === 'string' && e.id) {
        serverInFlight.delete(e.id);
        if (fault !== 'dup_server_push') {
          pendingServer.delete(e.id);
          markServerAcked(e.id);
        }
        compactStorage();
        emitSave(fx, { ackedId: e.id });
      }
      return fx;
    }

    if (e.type === 'server.nack') {
      if (typeof e.id === 'string' && e.id) {
        serverInFlight.delete(e.id);
        if (!e.retryable) {
          pendingServer.delete(e.id);
          serverRejected.add(e.id);
          compactStorage();
          fx.push({ type: 'op.rejected', id: e.id, reason: e.reason || 'denied' });
          emitSave(fx, { rejectedId: e.id });
        }
      }
      return fx;
    }

    // --- WebRTC Perfect Negotiation signalling ---
    if (e.type === 'sig.offer') {
      if (!joined || mode !== 'mesh' || !e.from || e.from === me) {
        return fx;
      }
      const p = e.from;
      // Reject offers from unvouched strangers so they cannot bloat memory or exit mesh mode.
      if (fault !== 'accept_stranger' && !members.has(p)) {
        fx.push({ type: 'sig.rejected', from: p, reason: 'stranger' });
        return fx;
      }
      if (fault === 'accept_stranger') {
        members.add(p);
      }
      const c = getConn(p);
      const offerEpoch = Number(e.epoch) || 0;
      const offerBoot = Number(e.bootEpoch) || 1;

      // Ignore stale offers from older boots or older epochs.
      if (offerBoot < c.remoteBootEpoch) {
        return fx;
      }
      if (offerBoot === c.remoteBootEpoch && offerEpoch < c.remoteEpoch) {
        return fx;
      }
      // Duplicate of already-accepted offer: re-send cached answer (recovers lost answer!).
      if (offerBoot === c.remoteBootEpoch && offerEpoch === c.remoteEpoch && c.lastAnswer) {
        fx.push({ type: 'sig.send', to: p, msg: c.lastAnswer });
        return fx;
      }
      // Late pre-rollback glare offer arriving after connection is already open in same boot: ignore!
      if (c.state === 'open' && offerBoot <= c.remoteBootEpoch) {
        return fx;
      }
      if (c.state === 'have-remote-offer' && offerBoot === c.remoteBootEpoch && offerEpoch <= c.remoteEpoch) {
        return fx;
      }

      const rebooted = c.remoteBootEpoch > 0 && offerBoot > c.remoteBootEpoch;
      if (rebooted) {
        // Peer crashed and rebooted since our previous session: tear down dead connection first.
        closeConn(c, fx);
      }

      const collision = c.state === 'have-local-offer';
      if (collision && !c.polite) {
        if (fault === 'dual_conn') {
          // Seeded fault `dual_conn`: impolite side wrongly opens a second connection.
          c.extraOpen += 1;
          const dupId = nextConnId++;
          /** @type {Signal} */
          const ans = {
            type: 'sig.answer',
            to: p,
            from: me,
            bootEpoch,
            epoch: offerEpoch,
            connId: dupId,
            sdp: `answer:${me}->${p}:${offerEpoch}`,
          };
          fx.push({ type: 'rtc.setRemoteOffer', peer: p, connId: dupId, epoch: offerEpoch });
          fx.push({ type: 'sig.send', to: p, msg: ans });
          return fx;
        }
        // Impolite peer ignores colliding offer; re-send pending offer once if budget allows.
        if (c.pendingOffer && c.retries < lim.maxRetries) {
          c.retries += 1;
          fx.push({ type: 'sig.send', to: p, msg: c.pendingOffer });
        }
        return fx;
      }

      if (collision && c.polite) {
        // Polite peer rolls back its own local offer and accepts the impolite peer's offer.
        fx.push({ type: 'rtc.rollback', peer: p, connId: c.connId });
        fx.push({ type: 'timer.clear', key: 'neg:' + p });
        c.pendingOffer = null;
        c.answerReceived = false;
      } else if (c.state === 'have-remote-offer'
        && (offerBoot > c.remoteBootEpoch || offerEpoch > c.remoteEpoch)) {
        // Newer offer supersedes half-open remote offer.
        closeConn(c, fx);
      }

      if (c.connId === 0) {
        c.connId = nextConnId++;
      }
      c.state = 'have-remote-offer';
      c.remoteEpoch = offerEpoch;
      c.remoteBootEpoch = offerBoot;
      c.dcOpen = false;
      /** @type {Signal} */
      const answer = {
        type: 'sig.answer',
        to: p,
        from: me,
        bootEpoch,
        epoch: offerEpoch,
        connId: c.connId,
        sdp: `answer:${me}->${p}:${offerEpoch}`,
      };
      c.lastAnswer = answer;
      fx.push({ type: 'rtc.setRemoteOffer', peer: p, connId: c.connId, epoch: offerEpoch });
      fx.push({ type: 'sig.send', to: p, msg: answer });
      return fx;
    }

    if (e.type === 'sig.answer') {
      if (!joined || mode !== 'mesh' || !e.from) {
        return fx;
      }
      const c = conns.get(e.from);
      if (!c) {
        return fx;
      }
      const ansBoot = Number(e.bootEpoch) || 1;
      // Ignore stale answers from an older boot than the session already established.
      if (ansBoot < c.remoteBootEpoch) {
        return fx;
      }
      if (c.state === 'open') {
        if (ansBoot > c.remoteBootEpoch) {
          c.remoteBootEpoch = ansBoot;
          closeConn(c, fx);
          startOffer(e.from, fx);
        }
        return fx;
      }
      if (c.state === 'have-remote-offer' && !c.polite) {
        if (ansBoot > c.remoteBootEpoch) {
          c.remoteBootEpoch = ansBoot;
        }
        closeConn(c, fx);
        startOffer(e.from, fx);
        return fx;
      }
      if (c.state === 'have-remote-offer' && c.polite && c.lastAnswer && !c.tieSent) {
        c.tieSent = true;
        fx.push({ type: 'sig.send', to: e.from, msg: c.lastAnswer });
        return fx;
      }
      if (c.state !== 'have-local-offer' || Number(e.epoch) !== c.epoch) {
        return fx;
      }
      if (ansBoot > c.remoteBootEpoch) {
        c.remoteBootEpoch = ansBoot;
      }
      // Keep pendingOffer and retry timer armed until rtc.dc.open actually succeeds,
      // because the remote peer may have crashed right after sending this answer.
      c.answerReceived = true;
      fx.push({
        type: 'rtc.setRemoteAnswer',
        peer: e.from,
        connId: c.connId,
        epoch: c.epoch,
        remoteBoot: ansBoot,
      });
      return fx;
    }

    if (e.type === 'sig.ice') {
      const c = conns.get(e.from);
      if (c && c.connId > 0) {
        fx.push({ type: 'rtc.addIce', peer: e.from, connId: c.connId, candidate: e.candidate });
      }
      return fx;
    }

    if (e.type === 'timer.fire') {
      const key = String(e.key || '');
      if (key.startsWith('neg:')) {
        const p = key.slice(4);
        const c = conns.get(p);
        if (c && joined && mode === 'mesh' && c.state === 'have-local-offer' && c.pendingOffer) {
          // Cap exponential backoff instead of giving up permanently, so links recover after loss stops.
          c.retries = Math.min(lim.maxRetries, c.retries + 1);
          const wait = lim.retryMs * Math.min(8, 1 << Math.min(3, c.retries));
          fx.push({ type: 'sig.send', to: p, msg: c.pendingOffer });
          fx.push({ type: 'timer.set', key, ms: wait });
        }
      }
      return fx;
    }

    if (e.type === 'rtc.dc.open') {
      const c = conns.get(e.peer);
      if (!c || (e.connId && e.connId !== c.connId)) {
        return fx;
      }
      // Cannot open a data channel before a remote answer has been accepted.
      if (c.state === 'have-local-offer' && !c.answerReceived) {
        return fx;
      }
      c.state = 'open';
      c.dcOpen = true;
      c.pendingOffer = null;
      fx.push({ type: 'timer.clear', key: 'neg:' + e.peer });
      sendVectorClock(c, fx);
      return fx;
    }

    if (e.type === 'rtc.dc.close') {
      const c = conns.get(e.peer);
      if (!c || (e.connId && e.connId !== c.connId)) {
        return fx;
      }
      closeConn(c, fx);
      if (joined && mode === 'mesh' && members.has(e.peer)) {
        startOffer(e.peer, fx);
      }
      return fx;
    }

    if (e.type === 'rtc.dc.drain') {
      const c = conns.get(e.peer);
      if (c) {
        c.queued = [];
        if (c.state === 'open' && c.dcOpen) {
          if (c.needsSync) {
            c.needsSync = false;
            c.sendMore = false;
            sendVectorClock(c, fx);
            sendToPeer(c, { kind: 'sync.more' }, true, fx);
          } else if (c.sendMore) {
            c.sendMore = false;
            sendToPeer(c, { kind: 'sync.more' }, true, fx);
          }
        }
      }
      return fx;
    }

    // --- Unreliable presence ---
    if (e.type === 'presence.local') {
      const clock = tickHlc(e.at);
      /** @type {PresenceEntry} */
      const entry = {
        who: me,
        clock,
        ...(e.view !== undefined ? { view: e.view } : {}),
        ...(e.locked !== undefined ? { locked: e.locked } : {}),
        ...(e.point !== undefined ? { point: e.point } : {}),
      };
      presence.set(me, entry);
      if (mode === 'server') {
        if (serverOnline) {
          fx.push({ type: 'server.presence', data: entry });
        }
      } else {
        for (const c of conns.values()) {
          sendToPeer(c, { kind: 'presence', data: entry }, false, fx);
        }
      }
      return fx;
    }

    // --- Local durable ops (create / edit / delete / resolve / reopen) ---
    if (e.type === 'op.local') {
      const kind = e.kind;
      if (!isKind(kind)) {
        return fx;
      }
      if (canFn && !canFn(me, kind, e.target || '')) {
        fx.push({ type: 'op.rejected', reason: 'forbidden' });
        return fx;
      }
      // Never acknowledge a local op if the server outbox cannot hold it for eventual upload.
      if (pendingServer.size >= lim.maxPendingServer) {
        fx.push({ type: 'op.rejected', reason: 'pending-server-full' });
        return fx;
      }
      const text = kind === 'delete' ? undefined : e.text;
      if (text !== undefined) {
        if (typeof text !== 'string') {
          fx.push({ type: 'op.rejected', reason: 'bad-text' });
          return fx;
        }
        const maxBytes = Math.min(lim.maxTextBytes, lim.maxMsgBytes);
        if (utf8Bytes(text) > maxBytes) {
          fx.push({ type: 'op.rejected', reason: 'text-too-large' });
          return fx;
        }
      }
      // (what nobody would take is not taken here either)
      if (String(e.place || '').length > MAX_PLACE || String(e.room || '').length > MAX_ROOM) {
        fx.push({ type: 'op.rejected', reason: 'bad-place' });
        return fx;
      }
      const seq = ++mySeq;
      const id = `${me}:${seq}`;
      const target = kind === 'create' ? id : String(e.target || '');
      if (!target) {
        mySeq -= 1;
        return fx;
      }
      /** @type {string[]} */
      const deps = [];
      if (kind !== 'create' && kind !== 'delete') {
        if (ops.has(target)) {
          deps.push(target);
        } else if (!deletedTargets.has(target)) {
          mySeq -= 1;
          return fx;
        }
      } else if (kind === 'delete' && !ops.has(target) && !deletedTargets.has(target)) {
        mySeq -= 1;
        return fx;
      }
      const opHlc = tickHlc(e.at);
      /** @type {PeerOp} */
      const op = {
        id,
        author: me,
        seq,
        hlc: opHlc,
        deps,
        kind,
        target,
        ...(e.room ? { room: String(e.room) } : {}),
        ...(e.place ? { place: String(e.place) } : {}),
        ...(text !== undefined ? { text } : {}),
        sig: '',
      };
      op.sig = signFn(op, me);
      applyOp(op, true, fx);
      pendingServer.set(op.id, clone(op));
      compactStorage();
      fx.push({ type: 'op.ack', id: op.id, op: clone(op) });
      emitSave(fx, { addedOp: clone(op) });

      if (mode === 'mesh') {
        for (const c of conns.values()) {
          sendToPeer(c, { kind: 'op', op }, true, fx);
        }
      }
      if (serverOnline) {
        flushServer(fx);
      }
      return fx;
    }

    // --- Incoming data-channel or server-relayed messages ---
    if (e.type === 'dc.msg' || e.type === 'server.msg') {
      if (!isObject(e.payload)) {
        return fx;
      }
      /** @type {{ kind?: unknown, data?: unknown, vc?: unknown, have?: unknown, op?: unknown }} */
      const msg = e.payload;
      /** @type {Raw<PresenceEntry>} */
      const d = isObject(msg.data) ? msg.data : {};
      if (msg.kind === 'presence' && typeof d.who === 'string') {
        // Over direct WebRTC DC, a peer may ONLY report its own presence (prevents spoofing).
        if (e.type === 'dc.msg' && fault !== 'spoof_presence' && d.who !== e.from) {
          ++forgedCount;
          fx.push({ type: 'presence.forged', from: e.from || 'unknown', who: d.who });
          return fx;
        }
        if (!isClock(d.clock)) {
          return fx;
        }
        const maxTs = readWall() + lim.maxClockSkewMs;
        if (fault !== 'unbounded_clock_skew' && d.clock.ts > maxTs) {
          return fx;
        }
        /** @type {PresenceEntry} */
        const cleanPres = {
          who: d.who,
          clock: { ts: d.clock.ts, c: d.clock.c },
          ...(d.view !== undefined ? { view: clone(d.view) } : {}),
          ...(typeof d.locked === 'string' ? { locked: d.locked.slice(0, 128) } : {}),
          ...(d.point !== undefined ? { point: clone(d.point) } : {}),
        };
        const prev = presence.get(cleanPres.who);
        if (!prev) {
          if (presence.size < lim.maxPresence) {
            presence.set(cleanPres.who, cleanPres);
          }
        } else {
          const cmp = cmpHlc(cleanPres.clock, prev.clock);
          if (cmp > 0 || (cmp === 0 && cleanPres.who > prev.who)) {
            presence.set(cleanPres.who, cleanPres);
          }
        }
        return fx;
      }

      if (msg.kind === 'sync.vc' && e.type === 'dc.msg') {
        const c = conns.get(e.from);
        if (c && c.state === 'open') {
          sendMissingOps(c, msg.vc, msg.have, fx);
        }
        return fx;
      }

      if (msg.kind === 'sync.more' && e.type === 'dc.msg') {
        const c = conns.get(e.from);
        if (c && c.state === 'open') {
          sendVectorClock(c, fx);
        }
        return fx;
      }

      if (msg.kind === 'op' && msg.op) {
        const check = validateOp(msg.op);
        if (!check.ok) {
          const { id } = /** @type {Raw<PeerOp>} */ (msg.op);
          ++forgedCount;
          fx.push({
            type: 'op.forged',
            from: e.from || 'unknown',
            id: typeof id === 'string' ? id : '',
            reason: check.reason,
          });
          return fx;
        }
        const cleanOp = check.op;
        const res = applyOp(cleanOp, false, fx);
        if (cleanOp.author === me && (res.status === 'added' || res.status === 'deferred')) {
          // One's own, from before this page's record was put back to an older one: never number another the
          // same, and give it to the server, which nobody else may do.
          mySeq = Math.max(mySeq, cleanOp.seq);
          if (e.type === 'dc.msg' && !isServerAcked(cleanOp.id) && !serverRejected.has(cleanOp.id)) {
            pendingServer.set(cleanOp.id, clone(cleanOp));
          }
        }
        if (res.status === 'added' || res.status === 'replaced') {
          // If received directly from server, never push it back to server.
          if (e.type === 'server.msg') {
            markServerAcked(cleanOp.id);
            pendingServer.delete(cleanOp.id);
          }
          compactStorage();
          emitSave(fx, { addedOp: clone(cleanOp) });
          // Forward ONLY the sanitized, signed op to other mesh peers.
          if (mode === 'mesh') {
            for (const c of conns.values()) {
              if (c.peer !== e.from) {
                sendToPeer(c, { kind: 'op', op: cleanOp }, true, fx);
              }
            }
          }
          if (cleanOp.author === me) {
            flushServer(fx);
          }
        } else if (res.status === 'kept' && res.winner && e.type === 'dc.msg'
          && !deletedTargets.has(res.winner.target)) {
          // Inform the sender of the deterministic hash winner so both sides converge.
          const c = conns.get(e.from);
          if (c && c.state === 'open') {
            sendToPeer(c, { kind: 'op', op: res.winner }, true, fx);
          }
        }
        return fx;
      }
    }

    return fx;
  }

  /** Read-only diagnostic summary of machine state. */
  function state() {
    /** @type {Record<string, { state: Conn['state'], polite: boolean, connId: number, activeCount: number, openCount: number,
     *   epoch: number, remoteEpoch: number, queued: number, needsSync: boolean }>} */
    const connSummary = {};
    for (const [p, c] of conns.entries()) {
      connSummary[p] = {
        state: c.state,
        polite: c.polite,
        connId: c.connId,
        activeCount: (c.connId > 0 ? 1 : 0) + (c.extraOpen || 0),
        openCount: (c.state === 'open' ? 1 : 0) + (c.extraOpen || 0),
        epoch: c.epoch,
        remoteEpoch: c.remoteEpoch,
        queued: c.queued.length,
        needsSync: c.needsSync,
      };
    }
    return {
      me,
      joined,
      room,
      mode,
      serverOnline,
      bootEpoch,
      hlc: { ts: hlc.ts, c: hlc.c },
      members: [...members].sort(),
      conns: connSummary,
      presence: Object.fromEntries([...presence.entries()].sort()),
      opCount: ops.size,
      opIds: [...ops.keys()].sort(),
      deferredCount: deferred.size,
      pendingServer: [...pendingServer.keys()].sort(),
      serverInFlight: [...serverInFlight].sort(),
      serverAckedFloor: Object.fromEntries([...serverAckedFloor.entries()].sort()),
      serverAcked: [...serverAcked].sort(),
      vc: Object.fromEntries([...vc.entries()].sort()),
      forgedCount,
      conflictCount,
      slowDrops,
    };
  }

  return {
    send,
    state,
    view,
    snapshot,
    exportState,
    get me() {
      return me;
    },
    get mode() {
      return mode;
    },
    get rand() {
      return randFn;
    },
  };
}

export {
  create, cmpHlc, cmpOp, canonicalOpBody, hashOp, defaultSign, defaultVerify, DEFAULTS,
};
