// @ts-check
// Pages that talk to each other directly. peers.js decides (events in, effects out, no browser in it); this
// does what it says: RTCPeerConnection and two data channels to each of the others, the first words through
// the WebSocket the page has already (tools/atlas/signals.mjs), keys and signatures by Web Crypto, and what
// was written kept in this browser until the server has it.
//
//   const link = S88AtlasPeerLink.create({ send: m => live.send(m), change: () => draw(link.items()) });
//   const live = source.connectLive({ '*': link.hear, ...handlers });
//   link.write({ kind: 'create', place: 'f:ui/surface.js', text: 'Look here' });
//
// The server is where a note is kept. What goes directly is quicker, and goes on when the server cannot be
// reached; each change still goes to the server from the page that made it, once. An item says
// which: `kept`.
//
// Nothing outside is asked for anything: `iceServers` is empty unless the page sets it, so peers find each
// other on this machine and this network only.
// MIT
(function (root) {
'use strict';

/** @typedef {{
 *   kind: 'create' | 'edit' | 'delete' | 'resolve' | 'reopen',
 *   target?: string,
 *   place?: string,
 *   text?: string
 * }} Change */
/** @typedef {{ id: string, messageId: string, author: string, who: string, place: string | null,
 *   text: string, resolved: boolean, deleted: boolean, kept: boolean }} Item */
/** @typedef {{
 *   load: (at: string) => Promise<any[]>,
 *   save: (at: string, record: any) => Promise<void>
 * }} LinkStore */
/** @typedef {{
 *   send: (msg: any) => any,
 *   room?: string,
 *   change?: () => void,
 *   here?: () => void,
 *   state?: (s: any) => void,
 *   refused?: (why: { id?: string, reason: string }) => void,
 *   iceServers?: any[],
 *   store?: LinkStore,
 *   limits?: any,
 *   openMs?: number,
 *   peers?: any,
 *   RTCPeerConnection?: any
 * }} LinkOpts */

const KEY = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
/** The longest a frame may be on a data channel, and a change to the server (its frames stop at 64 KB). */
const MAX_FRAME = 200 * 1024;
const MAX_PUSH_BYTES = 60 * 1024;
const MAX_TEXT_BYTES = 32 * 1024;
const MAX_HERE_BYTES = 2048;
/** How far ahead of this machine's clock a change may say it was made. */
const MAX_AHEAD_MS = 24 * 3600 * 1000;
/** How long one whom the server does not see may say nothing before they are taken to be gone. */
const SILENCE_MS = 4000;
const LOW_WATER = 64 * 1024;
const MAX_WAITING = 1000;
const RATE_MS = 10000;
const RATE_FRAMES = 3000;
/** A device's own memory is begun again when it is this long and all of it is with the server. */
const FRESH_AFTER_OPS = 500;

const utf8 = new TextEncoder();
const bytesOf = (/** @type {string} */ s) => utf8.encode(s).length;
const subtle = () => /** @type {SubtleCrypto} */ (root.crypto.subtle);

/** @param {ArrayBuffer | Uint8Array} buf */
function toText64(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) {
    s += String.fromCharCode(b);
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} s */
function fromText64(s) {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/**
 * A tab's name, as the server makes it: whose it is, and the hash of its key.
 * @param {string} who
 * @param {string} key
 */
async function peerName(who, key) {
  return who + '~' + toText64(await subtle().digest('SHA-256', utf8.encode(key))).slice(0, 22);
}

/** Whose tab it is. @param {string} peer */
const whoOf = peer => peer.slice(0, peer.lastIndexOf('~'));
/** Which tab made it. @param {string} op an id of a change, or of what a change made */
const authorOf = op => op.slice(0, op.lastIndexOf(':'));

/**
 * This browser's own store. The key goes in as it is: a page can use it and no page can read it.
 * @returns {LinkStore}
 */
function browserStore() {
  /** @type {Promise<IDBDatabase> | null} */
  let opened = null;
  const db = () => {
    opened = opened || new Promise((ok, no) => {
      const q = indexedDB.open('stellate-atlas-peers', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('me');
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    });
    return opened;
  };
  /** @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest} ask */
  const run = async (mode, ask) => {
    const t = (await db()).transaction('me', mode);
    const q = ask(t.objectStore('me'));
    return new Promise((ok, no) => {
      t.oncomplete = () => ok(q.result);
      t.onerror = () => no(t.error);
      t.onabort = () => no(t.error);
    });
  };
  return {
    load: async at => {
      const mine = IDBKeyRange.bound(at + '|', at + '|\uffff');
      return /** @type {any} */ (await run('readonly', s => s.getAll(mine)));
    },
    save: async (at, record) => {
      const name = at + '|' + record.me;
      await run('readwrite', s => (record.gone ? s.delete(name) : s.put(record, name)));
    },
  };
}

/**
 * Hold a name in this browser for as long as this tab is open.
 * @param {string} name
 * @returns {Promise<(() => void) | null>}
 */
function hold(name) {
  const locks = root.navigator && root.navigator.locks;
  // (without locks two tabs could both think they are the same one: then a tab is always a new one)
  if (!locks) {
    return Promise.resolve(null);
  }
  return new Promise(ok => {
    locks.request('atlas-peer:' + name, { ifAvailable: true }, (/** @type {any} */ got) => {
      if (!got) {
        ok(null);
        return undefined;
      }
      return new Promise(let_go => ok(() => let_go(undefined)));
    }).catch(() => ok(null));
  });
}

/** Only what a change is made of, of the right kinds; null when it is not one. @param {any} op */
function wholeOp(op) {
  const str = (/** @type {any} */ v, /** @type {number} */ most) => typeof v === 'string' && v.length <= most;
  if (!op || typeof op !== 'object' || !str(op.id, 300) || !str(op.author, 280) || !str(op.target, 300)
    || !str(op.kind, 20) || !str(op.sig, 200) || !Number.isSafeInteger(op.seq)
    || !op.hlc || !Number.isSafeInteger(op.hlc.ts) || !Number.isSafeInteger(op.hlc.c)
    || op.hlc.ts < 0 || op.hlc.c < 0
    // (what a change makes is named after the change, so nobody makes a thing that is another's)
    || (op.kind === 'create' && op.target !== op.id)
    || !Array.isArray(op.deps) || op.deps.length > 8 || !op.deps.every((/** @type {any} */ d) => str(d, 300))
    || (op.text !== undefined && (!str(op.text, MAX_TEXT_BYTES) || bytesOf(op.text) > MAX_TEXT_BYTES))
    || (op.place !== undefined && !str(op.place, 512)) || (op.room !== undefined && !str(op.room, 512))) {
    return null;
  }
  /** @type {any} */
  const out = {
    id: op.id,
    author: op.author,
    seq: op.seq,
    hlc: { ts: op.hlc.ts, c: op.hlc.c },
    deps: op.deps.slice(),
    kind: op.kind,
    target: op.target,
    sig: op.sig,
  };
  for (const k of ['room', 'place', 'text']) {
    if (op[k] !== undefined) {
      out[k] = op[k];
    }
  }
  return out;
}

/** @param {LinkOpts} opts */
function create(opts) {
  const P = opts.peers || root.S88AtlasPeers;
  const Rtc = opts.RTCPeerConnection || root.RTCPeerConnection;
  if (!P || !P.create) {
    throw new Error('peer-link needs peers.js');
  }
  const room = opts.room || 'all';
  const store = opts.store || browserStore();
  const openMs = opts.openMs || 20000;
  const say = (/** @type {string} */ what) => {
    if (opts.state) {
      opts.state({ what, ...summary() });
    }
  };

  /** @type {any} */ let machine = null;
  let me = '';
  let myKey = '';
  /** @type {any} */ let myKeys = null;
  /** @type {(() => void) | null} */ let letGo = null;
  let at = '';
  let role = 'guest';
  let joined = false;
  let closed = false;
  /** @type {Promise<any> | null} */ let starting = null;

  /** @type {Map<string, string>} peer to key, as the server said */
  const keys = new Map();
  /** @type {Map<string, string>} */ const roles = new Map();
  /** @type {Map<string, any>} the line to each peer that there is or is about to be */
  const lines = new Map();
  /** @type {Map<string, Map<number, string>>} descriptions heard, by peer and epoch */
  const heard = new Map();
  /** @type {Map<string, any>} */ const timers = new Map();
  /** @type {Map<string, number>} */ const fails = new Map();
  /** @type {Set<string>} peers the server lost sight of and this page did not: their lines stay */
  const outOfSight = new Set();
  /** @type {Map<string, boolean>} change to whether the server has it */ const kept = new Map();
  /** @type {Map<string, any>} changes on their way to the server, first made first */
  const outbox = new Map();
  let pushing = '';
  let asking = false;
  /** What the signature of the change now given to the machine was found good for. */
  let passing = '';
  /** @type {Map<string, any>} */ const imported = new Map();
  /** @type {Promise<any>} */ let inbox = Promise.resolve();
  let waiting = 0;

  const later = (/** @type {string} */ key, /** @type {number} */ ms, /** @type {() => void} */ fn) => {
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => { timers.delete(key); if (!closed) fn(); }, ms));
  };
  const never = (/** @type {string} */ key) => { clearTimeout(timers.get(key)); timers.delete(key); };

  // ---------------------------------------------------------------- who this is, and what it remembers

  /** The one kept record this tab may be, or a new one. @param {string} who */
  async function begin(who) {
    at = who + '|' + room;
    /** @type {any[]} */ let records = [];
    try {
      records = await store.load(at);
    } catch (err) {
      console.warn('peer-link: nothing kept here', err);
    }
    // (first one with something the server does not have yet)
    const owes = (/** @type {any} */ r) => ((r.snapshot && r.snapshot.pendingServer) || []).length;
    records.sort((a, b) => owes(b) - owes(a));
    /** @type {any} */ let found = null;
    for (let turn = 0; turn < 2 && !found; ++turn) {
      for (const r of records) {
        letGo = await hold(at + '|' + r.me);
        if (letGo) {
          found = r;
          break;
        }
      }
      // (a page that reloads is let go of a moment after the new one starts)
      if (!found && records.some(owes)) {
        await new Promise(ok => setTimeout(ok, 300));
      } else {
        break;
      }
    }
    if (found && !owes(found) && found.snapshot && found.snapshot.ops.length > FRESH_AFTER_OPS) {
      await store.save(at, { me: found.me, gone: true }).catch(() => {});
      if (letGo) {
        letGo();
      }
      found = null;
    }
    if (found) {
      me = found.me;
      myKey = found.key;
      myKeys = found.keys;
    } else {
      myKeys = await subtle().generateKey(KEY, false, ['sign', 'verify']);
      myKey = toText64(await subtle().exportKey('raw', myKeys.publicKey));
      me = await peerName(who, myKey);
      letGo = await hold(at + '|' + me);
    }
    machine = P.create({
      me,
      now: Date.now,
      // (what a page writes with no server is held until there is one, all of it)
      limits: { maxPendingServer: 2000, ...opts.limits },
      // (Web Crypto answers later and the machine asks now: a change of ours is signed as it goes out, and
      // one of theirs is checked before the machine sees it)
      sign: () => '',
      // (the machine asks of its own copy, cut to what is signed: so what was checked is compared, not which)
      verify: (/** @type {any} */ op) => passing !== '' && P.canonicalOpBody(op) === passing,
      can,
      snapshot: found && found.snapshot,
    });
    for (const op of (found && found.snapshot && found.snapshot.ops) || []) {
      kept.set(op.id, false);
    }
    // (that it has begun again is written down before anyone hears of it: its count of beginnings orders its
    // offers)
    await save();
  }

  /** The same rules as the server's table, by whose it is; the server decides again when it comes there. */
  function can(/** @type {string} */ author, /** @type {string} */ verb, /** @type {string} */ target) {
    if (verb === 'create' || !target) {
      return true;
    }
    if (whoOf(authorOf(target)) === whoOf(author)) {
      return true;
    }
    const r = author === me ? role : roles.get(author) || 'guest';
    return r === 'owner' || (r === 'editor' && (verb === 'resolve' || verb === 'reopen'));
  }

  /** @type {Promise<any> | null} */ let saving = null;
  /** @type {Promise<any> | null} */ let saveNext = null;
  /** Write down what is known, one write at a time; the promise is of one that began after this was asked. */
  function save() {
    if (saveNext) {
      return saveNext;
    }
    const write = async () => {
      // (always a turn later, so that what happens in one turn is one write)
      await saving;
      saveNext = null;
      saving = store.save(at, { me, key: myKey, keys: myKeys, snapshot: machine.snapshot() })
        .catch(err => console.warn('peer-link: not kept', err))
        .then(() => { saving = null; });
      return saving;
    };
    saveNext = write();
    return saveNext;
  }

  // ---------------------------------------------------------------- signatures

  const signed = (/** @type {any} */ op) => utf8.encode('atlas-op\n' + room + '\n' + P.canonicalOpBody(op));

  async function sign(/** @type {any} */ op) {
    if (op.author !== me || op.sig) {
      return op;
    }
    return { ...op, sig: toText64(await subtle().sign(SIGN, myKeys.privateKey, signed(op))) };
  }

  async function isTheirs(/** @type {any} */ op) {
    const key = op.author === me ? myKey : keys.get(op.author);
    if (!key) {
      return false;
    }
    try {
      let k = imported.get(key);
      if (!k) {
        k = await subtle().importKey('raw', fromText64(key), KEY, false, ['verify']);
        if (imported.size > 600) {
          imported.clear();
        }
        imported.set(key, k);
      }
      return await subtle().verify(SIGN, k, fromText64(op.sig), signed(op));
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------- the machine

  let changed = false;
  let moved = false;
  const tell = () => {
    if (changed && opts.change) {
      opts.change();
    }
    if (moved && opts.here) {
      opts.here();
    }
    changed = false;
    moved = false;
  };

  /** One event in, and what it says to do. @param {any} e */
  function run(e) {
    if (closed || !machine) {
      return [];
    }
    const fx = machine.send(e);
    for (const f of fx) {
      act(f);
    }
    if (e.type === 'dc.msg' || e.type === 'server.msg' || e.type === 'op.local' || e.type === 'peer.left') {
      if (!e.payload || e.payload.kind !== 'presence') {
        changed = true;
      }
      if (!e.payload || e.payload.kind === 'presence') {
        moved = true;
      }
      later('tell', 0, tell);
    }
    return fx;
  }

  /** @param {any} f */
  function act(f) {
    switch (f.type) {
      case 'rtc.createOffer': dial(f.peer, f.connId, f.epoch, true); break;
      case 'rtc.setRemoteOffer': dial(f.peer, f.connId, f.epoch, false); break;
      case 'rtc.setRemoteAnswer': answered(f); break;
      case 'rtc.rollback': drop(lines.get(f.peer)); break;
      case 'rtc.close': {
        const line = lines.get(f.peer);
        if (line && line.connId === f.connId) {
          drop(line);
        }
        break;
      }
      case 'rtc.addIce': candidate(f.peer, f.candidate); break;
      case 'rtc.slow': {
        // (what was dropped is asked for again by the one who did not get it, when there is room)
        const line = lines.get(f.peer);
        if (line) {
          line.owed = true;
        }
        break;
      }
      case 'sig.send': signal(f.to, f.msg); break;
      case 'timer.set': later(f.key, f.ms, () => run({ type: 'timer.fire', key: f.key })); break;
      case 'timer.clear': never(f.key); break;
      case 'dc.send': give(lines.get(f.peer), f); break;
      case 'server.push': outbox.set(f.op.id, f.op); push(); break;
      case 'server.sync': asking = true; opts.send({ type: 'op.sync', req_id: 'mine', ids: f.ids }); break;
      case 'server.presence': {
        const { view, locked, point } = f.data;
        opts.send({ type: 'presence', view, locked, point });
        break;
      }
      case 'persist.save': save(); break;
      case 'op.rejected': if (opts.refused) opts.refused({ id: f.id, reason: f.reason }); break;
      case 'mode.change': say('mode'); break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- lines

  /** Take a line down with no word to the machine. @param {any} line */
  function drop(line) {
    if (!line || line.down) {
      return;
    }
    line.down = true;
    never('open:' + line.peer);
    if (lines.get(line.peer) === line) {
      lines.delete(line.peer);
    }
    for (const ch of [line.sure, line.loose]) {
      ch.onopen = ch.onclose = ch.onmessage = ch.onbufferedamountlow = null;
    }
    line.pc.onicecandidate = line.pc.onconnectionstatechange = null;
    line.pc.close();
  }

  /** A line that broke, or never came: tell the machine, which tries again. @param {any} line */
  function lost(line) {
    if (line.down || closed) {
      return;
    }
    const { peer, connId, opened } = line;
    drop(line);
    if (outOfSight.delete(peer)) {
      run({ type: 'peer.left', peer });
      say('left');
      return;
    }
    if (opened) {
      run({ type: 'rtc.dc.close', peer, connId });
      say('lost');
      return;
    }
    // (one that cannot be made is not tried again at once, for good)
    const n = fails.get(peer) || 0;
    fails.set(peer, n + 1);
    later('again:' + peer, Math.min(300000, 500 * 2 ** n), () => run({ type: 'rtc.dc.close', peer, connId }));
  }

  /** @param {string} peer @param {number} connId @param {number} epoch @param {boolean} offerer */
  function dial(peer, connId, epoch, offerer) {
    drop(lines.get(peer));
    never('again:' + peer);
    const pc = new Rtc({ iceServers: opts.iceServers || [] });
    /** @type {any} */
    const line = {
      peer,
      connId,
      epoch,
      offerer,
      pc,
      // (both sides make both channels, so there is nothing to wait for and nothing the other side can
      // choose)
      sure: pc.createDataChannel('ops', { negotiated: true, id: 0, ordered: true }),
      loose: pc.createDataChannel('here', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }),
      local: null,
      remote: false,
      early: [],
      opened: false,
      down: false,
      out: Promise.resolve(),
      going: 0,
      owed: false,
      news: false,
      frames: 0,
      since: Date.now(),
    };
    lines.set(peer, line);
    line.sure.bufferedAmountLowThreshold = LOW_WATER;
    line.sure.onbufferedamountlow = () => drained(line);
    line.sure.onopen = () => {
      line.opened = true;
      never('open:' + peer);
      fails.delete(peer);
      run({ type: 'rtc.dc.open', peer, connId });
      say('open');
    };
    line.sure.onclose = () => lost(line);
    line.sure.onmessage = (/** @type {any} */ e) => frame(line, e.data);
    line.loose.onmessage = (/** @type {any} */ e) => frame(line, e.data);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        lost(line);
      }
    };
    pc.onicecandidate = (/** @type {any} */ e) => {
      const c = e.candidate;
      if (!c || !c.candidate) {
        return;
      }
      // (never before the offer or the answer it belongs to)
      line.local.then(() => {
        if (!line.down) {
          opts.send({
            type: 'rtc.ice',
            to: peer,
            epoch,
            offerer,
            candidate: { candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex },
          });
        }
      }, () => {});
    };
    line.local = (async () => {
      if (offerer) {
        await pc.setLocalDescription(await pc.createOffer());
      } else {
        await remote(line, 'offer');
        await pc.setLocalDescription(await pc.createAnswer());
      }
      return pc.localDescription.sdp;
    })();
    line.local.catch((/** @type {any} */ err) => {
      if (!line.down) {
        console.warn('peer-link:', String(err));
        lost(line);
      }
    });
    // (an answer lost, a network between them that lets nothing through: neither says so by itself)
    later('open:' + peer, openMs, () => { if (!line.opened) lost(line); });
  }

  /** @param {any} line @param {'offer' | 'answer'} type */
  async function remote(line, type) {
    const sdp = (heard.get(type + ' ' + line.peer) || new Map()).get(line.epoch);
    if (!sdp) {
      throw new Error('no ' + type + ' for ' + line.epoch);
    }
    await line.pc.setRemoteDescription({ type, sdp });
    line.remote = true;
    for (const c of line.early.splice(0)) {
      line.pc.addIceCandidate(c).catch(() => {});
    }
  }

  /** @param {any} f */
  function answered(f) {
    const line = lines.get(f.peer);
    if (!line || line.connId !== f.connId || line.remote || line.answering) {
      return;
    }
    line.answering = true;
    line.local.then(() => remote(line, 'answer')).catch((/** @type {any} */ err) => {
      if (!line.down) {
        console.warn('peer-link:', String(err));
        lost(line);
      }
    });
  }

  /** @param {string} peer @param {any} c */
  function candidate(peer, c) {
    const line = lines.get(peer);
    // (it belongs to one offer, and both sides count their own)
    if (!line || line.epoch !== c.epoch || line.offerer === c.offerer) {
      return;
    }
    if (line.remote) {
      line.pc.addIceCandidate(c.candidate).catch(() => {});
    } else if (line.early.length < 64) {
      line.early.push(c.candidate);
    }
  }

  /**
   * The machine says that an offer or an answer goes; what is in it is the browser's.
   * @param {string} to
   * @param {any} msg
   */
  function signal(to, msg) {
    const line = lines.get(to);
    const type = msg.type === 'sig.offer' ? 'rtc.offer' : 'rtc.answer';
    if (!line || line.epoch !== msg.epoch || line.offerer !== (type === 'rtc.offer')) {
      return;
    }
    line.local.then((/** @type {string} */ sdp) => {
      if (!line.down) {
        opts.send({ type, to, epoch: msg.epoch, boot: msg.bootEpoch, sdp });
      }
    }, () => {});
  }

  /** @param {any} line @param {any} f */
  function give(line, f) {
    if (!line || line.connId !== f.connId) {
      return;
    }
    ++line.going;
    line.out = line.out.then(async () => {
      let { payload } = f;
      if (payload.kind === 'op' && payload.op.author === me) {
        // (written down here before anyone else has it: a number given out and forgotten would be given out
        // twice)
        await save();
        payload = { kind: 'op', op: await sign(payload.op) };
      }
      const ch = f.reliable ? line.sure : line.loose;
      if (!line.down && ch.readyState === 'open' && (f.reliable || ch.bufferedAmount < 16384)) {
        ch.send(JSON.stringify(payload));
      }
    }).catch((/** @type {any} */ err) => {
      console.warn('peer-link:', String(err));
      lost(line);
    }).then(() => {
      --line.going;
      drained(line);
    });
  }

  /** @param {any} line */
  function drained(line) {
    if (line.down || line.going || line.sure.bufferedAmount > LOW_WATER) {
      return;
    }
    run({ type: 'rtc.dc.drain', peer: line.peer });
    if (line.owed && line.sure.readyState === 'open') {
      line.owed = false;
      line.sure.send('{"kind":"link.ask"}');
    }
  }

  /** Say what this side has, so that the other sends what is missing. @param {any} line */
  function tellHave(line) {
    if (!line.down && line.sure.readyState === 'open') {
      line.sure.send(JSON.stringify({ kind: 'sync.vc', vc: machine.state().vc }));
    }
  }

  /**
   * The server lost sight of someone: either their way to it is cut, or their tab is gone, and a browser
   * takes half a minute to find that out by itself. So they are asked, now and as long as they are out of
   * sight.
   * @param {string} peer
   */
  function stillThere(peer) {
    outOfSight.add(peer);
    const line = lines.get(peer);
    if (!line || !line.opened || line.sure.readyState !== 'open') {
      return;
    }
    line.quiet = true;
    line.sure.send('{"kind":"link.ask"}');
    later('there:' + peer, SILENCE_MS, () => {
      if (!outOfSight.has(peer) || line.down) {
        return;
      }
      if (line.quiet) {
        lost(line);
      } else {
        stillThere(peer);
      }
    });
  }

  /** Something came on a line. @param {any} line @param {any} data */
  function frame(line, data) {
    const now = Date.now();
    line.quiet = false;
    if (now - line.since > RATE_MS) {
      line.since = now;
      line.frames = 0;
    }
    if (++line.frames > RATE_FRAMES || waiting > MAX_WAITING
      || typeof data !== 'string' || data.length > MAX_FRAME) {
      // (it is asked for again, by a line made anew, and each time later)
      line.opened = false;
      fails.set(line.peer, Math.max(4, fails.get(line.peer) || 0));
      lost(line);
      return;
    }
    /** @type {any} */ let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') {
      return;
    }
    if (msg.kind === 'presence') {
      const d = msg.data;
      // (a line is one person's: where someone else is comes on theirs)
      if (d && d.who === line.peer && data.length <= MAX_HERE_BYTES && d.clock
        && Number.isSafeInteger(d.clock.ts) && Number.isSafeInteger(d.clock.c)
        && d.clock.ts < now + MAX_AHEAD_MS) {
        run({ type: 'dc.msg', from: line.peer, payload: { kind: 'presence', data: d } });
      }
    } else if (msg.kind === 'sync.vc' && msg.vc && typeof msg.vc === 'object') {
      run({ type: 'dc.msg', from: line.peer, payload: { kind: 'sync.vc', vc: msg.vc } });
    } else if (msg.kind === 'link.ask') {
      tellHave(line);
    } else if (msg.kind === 'op') {
      take(msg.op, line.peer, 'dc.msg', line);
    }
  }

  /**
   * Check a change, in the order they came, and give it to the machine.
   * @param {any} raw
   * @param {string} from
   * @param {string} type
   * @param {any} line
   */
  function take(raw, from, type, line) {
    const op = wholeOp(raw);
    if (!op || (op.room !== undefined && op.room !== room) || op.hlc.ts > Date.now() + MAX_AHEAD_MS) {
      return;
    }
    ++waiting;
    inbox = inbox.then(async () => {
      const had = kept.has(op.id);
      if (closed || (had && type === 'dc.msg') || !await isTheirs(op)) {
        return;
      }
      kept.set(op.id, kept.get(op.id) || type === 'server.msg');
      passing = P.canonicalOpBody(op);
      run({ type, from, payload: { kind: 'op', op } });
      passing = '';
      if (line && !had) {
        later('kept', 500, askKept);
        // (the machine sends so many at a time: having got these, say so, and the rest come)
        later('have:' + line.peer, 150, () => tellHave(line));
      }
    }).catch(err => console.warn('peer-link:', err)).then(() => { --waiting; });
  }

  // ---------------------------------------------------------------- the server

  /** Give it one at a time, in the order they were made: an edit before what it edits would be refused. */
  function push() {
    if (!joined || asking || pushing || !outbox.size) {
      return;
    }
    const op = [...outbox.values()].reduce((a, b) => (b.seq < a.seq ? b : a));
    pushing = op.id;
    // (signed for the others, whom the server passes it on to)
    save().then(() => sign(op)).then(whole => {
      if (joined && pushing === op.id) {
        opts.send({ type: 'op.push', op: whole });
      }
    });
  }

  /** @param {string} id @param {any} event */
  function pushed(id, event) {
    outbox.delete(id);
    if (pushing === id) {
      pushing = '';
    }
    run(event);
    push();
  }

  function serverGone() {
    joined = false;
    pushing = '';
    asking = false;
    outbox.clear();
    run({ type: 'server.down' });
    say('down');
  }

  /** @param {any} p a peer as the server tells of it */
  function meet(p) {
    keys.set(p.peer, p.key);
    roles.set(p.peer, p.role);
    outOfSight.delete(p.peer);
  }

  /** @param {any} msg */
  function inRoom(msg) {
    keys.clear();
    for (const [peer, k] of Object.entries(msg.keys || {})) {
      keys.set(peer, k.key);
      roles.set(peer, k.role);
    }
    const there = new Set(msg.peers.map((/** @type {any} */ p) => p.peer));
    msg.peers.forEach(meet);
    joined = true;
    const { conns } = machine.state();
    for (const peer of Object.keys(conns)) {
      const line = lines.get(peer);
      if (line && line.opened) {
        // (still talking to it: that the server does not see it, or did not see this page, is no reason to
        // stop)
        if (!there.has(peer)) {
          stillThere(peer);
        }
      } else {
        // (one that was being called when the server went may have given up: begin again)
        run({ type: 'peer.left', peer });
      }
    }
    run({
      type: 'room.join',
      room,
      members: [...there, ...outOfSight],
      vouched: Object.fromEntries(keys),
    });
    run({ type: 'server.up' });
    askKept();
    say('joined');
  }

  /** Which of the changes here does the server have? What came directly may have been there long before. */
  function askKept() {
    if (!joined) {
      return;
    }
    const ask = [...kept].filter(([, k]) => !k).map(([id]) => id);
    for (let i = 0; i < ask.length; i += 200) {
      opts.send({ type: 'op.sync', req_id: 'theirs', ids: ask.slice(i, i + 200) });
    }
  }

  /** @param {string} peer @param {string} reason */
  function left(peer, reason) {
    const line = lines.get(peer);
    if (reason === 'cut' && line && line.opened) {
      stillThere(peer);
      return;
    }
    outOfSight.delete(peer);
    run({ type: 'peer.left', peer });
    say('left');
  }

  /** Every message from the server, as connectLive has it. @param {any} msg */
  function hear(msg) {
    if (closed || !msg) {
      return;
    }
    const { type } = msg;
    if (type === 'hello') {
      role = msg.role;
      if (!Rtc || !root.crypto || !root.crypto.subtle || !msg.who) {
        say('unable');
        return;
      }
      starting = starting || begin(msg.who);
      starting.then(() => {
        const known = new Set((msg.people || []).map((/** @type {any} */ p) => p.id));
        for (const peer of [...lines.keys()]) {
          if (!known.has(whoOf(peer))) {
            left(peer, 'revoked');
          }
        }
        opts.send({ type: 'rtc.join', room_id: room, peer: me, key: myKey });
      }).catch(err => { console.warn('peer-link:', err); say('unable'); });
      return;
    }
    if (!machine) {
      return;
    }
    if (type === 'state') {
      if (msg.state !== 'open') {
        serverGone();
      }
    } else if (type === 'rtc.peers' && msg.room_id === room) {
      inRoom(msg);
    } else if (type === 'rtc.joined') {
      meet(msg);
      const line = lines.get(msg.peer);
      if (!line || !line.opened) {
        run({ type: 'peer.left', peer: msg.peer });
      }
      run({ type: 'peer.joined', peer: msg.peer, pubKey: msg.key });
    } else if (type === 'rtc.left') {
      left(msg.peer, msg.reason);
    } else if (type === 'rtc.offer' || type === 'rtc.answer') {
      if (!keys.has(msg.from)) {
        return;
      }
      const kind = type.slice(4) + ' ' + msg.from;
      const m = heard.get(kind) || new Map();
      heard.set(kind, m);
      m.delete(msg.epoch);
      m.set(msg.epoch, msg.sdp);
      if (m.size > 4) {
        m.delete(m.keys().next().value);
      }
      run({ type: 'sig.' + type.slice(4), from: msg.from, epoch: msg.epoch, bootEpoch: msg.boot });
    } else if (type === 'rtc.ice') {
      run({
        type: 'sig.ice',
        from: msg.from,
        candidate: { epoch: msg.epoch, offerer: msg.offerer, candidate: msg.candidate },
      });
    } else if (type === 'op.ack') {
      kept.set(msg.id, true);
      pushed(msg.id, { type: 'server.ack', id: msg.id });
      changed = true;
      later('tell', 0, tell);
    } else if (type === 'op.nack') {
      if (msg.retryable) {
        pushing = '';
        later('push', 1000, push);
      } else {
        pushed(msg.id, { type: 'server.nack', id: msg.id, reason: msg.reason });
      }
    } else if (type === 'op.have') {
      for (const id of msg.ids) {
        kept.set(id, true);
      }
      if (msg.req_id === 'mine') {
        run({ type: 'server.have', ids: msg.ids });
        asking = false;
        push();
      }
      changed = true;
      later('tell', 0, tell);
    } else if (type === 'op.from') {
      take(msg.op, msg.from, 'server.msg', null);
    } else if (type === 'people' && msg.data && msg.data.action === 'leave') {
      // (someone who may no longer be here is cut off by each of the others too)
      for (const peer of [...lines.keys()]) {
        if (whoOf(peer) === msg.data.id) {
          left(peer, 'revoked');
        }
      }
    }
  }

  // ---------------------------------------------------------------- what a page uses

  function summary() {
    const open = [...lines.values()].filter(l => l.opened && !l.down).map(l => l.peer);
    const s = machine ? machine.state() : null;
    return {
      me,
      room,
      server: joined,
      mode: s ? s.mode : 'mesh',
      members: s ? s.members : [],
      open,
      owed: s ? s.pendingServer.length : 0,
    };
  }

  /** Make a change here: it is on this page at once. Returns its id, or '' when it may not be made. */
  function write(/** @type {Change} */ c) {
    if (!machine || closed) {
      return '';
    }
    const text = c.text === undefined ? undefined : String(c.text);
    if ((c.kind === 'create' || c.kind === 'edit') && !(text || '').trim()) {
      return '';
    }
    if (text !== undefined
      && (bytesOf(text) > MAX_TEXT_BYTES || bytesOf(JSON.stringify(text)) > MAX_PUSH_BYTES - 4096)) {
      throw new Error('too long for one note');
    }
    const { kind, target, place } = c;
    const fx = run({ type: 'op.local', room, at: Date.now(), kind, target, place, text });
    const ack = fx.find((/** @type {any} */ f) => f.type === 'op.ack');
    if (!ack) {
      return '';
    }
    if (!kept.has(ack.id)) {
      kept.set(ack.id, false);
    }
    return ack.id;
  }

  /** What was written here and by those on a line, and whether the server has all of it. @returns {Item[]} */
  function items() {
    if (!machine) {
      return [];
    }
    const wait = new Set();
    for (const op of machine.snapshot().ops) {
      if (!kept.get(op.id)) {
        wait.add(op.target);
      }
    }
    return Object.values(machine.view()).map((/** @type {any} */ v) => ({
      id: v.id,
      messageId: 'p:' + v.id,
      // (whose it is stands in its name, which a deleted one still has)
      author: authorOf(v.id),
      who: whoOf(authorOf(v.id)),
      place: v.place || null,
      text: v.text || '',
      resolved: !!v.resolved,
      deleted: !!v.deleted,
      kept: !wait.has(v.id),
    }));
  }

  // (a page that goes says so, or the others would wait for it)
  const bye = () => handle.close();
  if (typeof root.addEventListener === 'function' && root.document) {
    root.addEventListener('pagehide', bye);
  }

  const handle = {
    hear,
    write,
    items,
    /** Where this one is: view, what is locked, the pointer; sent directly and forgotten. @param {any} p */
    here(p) {
      run({ type: 'presence.local', at: Date.now(), view: p.view, locked: p.locked, point: p.point });
    },
    /** Where the others are, by tab. */
    others() {
      const all = machine ? Object.values(machine.state().presence) : [];
      return all.filter((/** @type {any} */ p) => p.who !== me)
        .map((/** @type {any} */ p) => ({
          peer: p.who,
          who: whoOf(p.who),
          view: p.view,
          locked: p.locked,
          point: p.point,
        }));
    },
    status: summary,
    close() {
      if (closed) {
        return;
      }
      if (joined) {
        opts.send({ type: 'rtc.leave' });
      }
      for (const line of [...lines.values()]) {
        drop(line);
      }
      closed = true;
      if (typeof root.removeEventListener === 'function') {
        root.removeEventListener('pagehide', bye);
      }
      for (const t of timers.values()) {
        clearTimeout(t);
      }
      timers.clear();
      const last = saveNext || saving || Promise.resolve();
      last.then(() => { if (letGo) letGo(); });
    },
  };
  return handle;
}

const api = { create, peerName, whoOf, authorOf, browserStore, wholeOp };
if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
/** @type {any} */ (root).S88AtlasPeerLink = api;
})(/** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : this));
