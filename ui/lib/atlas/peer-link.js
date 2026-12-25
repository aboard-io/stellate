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
// Nothing that was written is lost without a word. `refused` is told of each change of this page's that will
// not be kept, with its text; `missed`, that others wrote something which is not here, and that the notes are
// to be read from the server; `state` ('unsaved'), that this browser will not write down what the server does
// not have yet. `status().saved` is false while a page that closes would lose something.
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
 *   text: string, resolved: boolean, deleted: boolean, kept: boolean, refused: boolean }} Item */
/** @typedef {{
 *   load: (at: string) => Promise<any[]>,
 *   save: (at: string, record: any) => Promise<void>
 * }} LinkStore */
/** Voice and screens on the same lines (talk.js). `open` has what sound and picture are sent by on one line,
 * `heard` a few words the other said of theirs, and `gone` that the line is down.
 * @typedef {{
 *   open: (peer: string, line: { audio: any, video: any, say: (msg: any) => void }) => void,
 *   heard: (peer: string, msg: any) => void,
 *   gone: (peer: string) => void
 * }} LinkMedia */
/** @typedef {{
 *   send: (msg: any) => any,
 *   room?: string,
 *   change?: () => void,
 *   here?: () => void,
 *   state?: (s: any) => void,
 *   refused?: (why: { id?: string, reason: string, kind?: string, target?: string, place?: string,
 *     text?: string }) => void,
 *   missed?: (what: { reasons: string[], server: boolean }) => void,
 *   iceServers?: any[],
 *   store?: LinkStore,
 *   limits?: any,
 *   most?: number,
 *   media?: LinkMedia,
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
const MAX_MEDIA_BYTES = 256;
/** How many changes the server is asked about in one message. */
const ASK_AT_ONCE = 200;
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
  /** @type {Set<string>} changes the server is not known to have */ const unkept = new Set();
  /** @type {Map<string, string>} change to the hash of what it said: heard again, it is not checked again */
  const seen = new Map();
  /** @type {Map<string, any>} changes on their way to the server, first made first */
  const outbox = new Map();
  let pushing = '';
  /** @type {{ left: string[], have: string[] } | null} asking the server which of this tab's own it has */
  let asking = null;
  /** @type {any} what the page asked for, or what the server just answered about */ let about = null;
  /** @type {Set<string>} why something others wrote is not here */ const lacking = new Set();
  let unsaved = false;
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
    // (so is one that comes from a clock that was far ahead: nobody would take what it writes for as long)
    const skew = P.DEFAULTS.maxClockSkewMs;
    if (found && !owes(found) && found.snapshot && (found.snapshot.ops.length > FRESH_AFTER_OPS
      || found.snapshot.hlc.ts > Date.now() + skew)) {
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
      // (it is written whole here, once for all that happens in a turn: `delta` is for one who keeps a log)
      snapshots: false,
      snapshot: found && found.snapshot,
    });
    if (found && found.snapshot) {
      const { ops, scrubbed } = machine.snapshot();
      const was = new Map(scrubbed);
      for (const op of ops) {
        unkept.add(op.id);
        seen.set(op.id, was.get(op.id) || P.hashOp(op));
      }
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
      saving = store.save(at, { me, key: myKey, keys: myKeys, snapshot: machine.snapshot() }).then(() => {
        if (unsaved) {
          unsaved = false;
          say('saved');
        }
      }, err => {
        // (a full disk, a private window. The page goes on, and says so: closed now, it takes with it what
        // the server does not have)
        console.warn('peer-link: not kept', err);
        if (!unsaved) {
          unsaved = true;
          say('unsaved');
        }
        later('save', 5000, save);
      }).then(() => { saving = null; });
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

  /** Whether its author signed it; null when the server has not said what their key is. */
  async function isTheirs(/** @type {any} */ op) {
    const key = op.author === me ? myKey : keys.get(op.author);
    if (!key) {
      return null;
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

  /** This page's own change will not be kept: whoever wrote it is told, and has the words back. */
  function refuse(/** @type {string | undefined} */ id, /** @type {string} */ reason, /** @type {any} */ op) {
    if (opts.refused) {
      const { kind, target, place, text } = op || {};
      opts.refused({ id, reason, kind, target, place, text });
    }
  }

  /** Something others wrote is not here. It is told now, and again when there is a server to read it from. */
  function lack(/** @type {string} */ reason) {
    lacking.add(reason);
    later('lack', 200, tellLack);
  }

  function tellLack() {
    if (lacking.size && opts.missed) {
      opts.missed({ reasons: [...lacking], server: joined });
    }
    if (joined) {
      lacking.clear();
    }
  }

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
      const { kind } = e.payload || {};
      changed = changed || !kind || kind === 'op';
      moved = moved || !kind || kind === 'presence';
      if (changed || moved) {
        later('tell', 0, tell);
      }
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
      case 'sig.send': signal(f.to, f.msg); break;
      case 'timer.set': later(f.key, f.ms, () => run({ type: 'timer.fire', key: f.key })); break;
      case 'timer.clear': never(f.key); break;
      case 'dc.send': give(lines.get(f.peer), f); break;
      case 'server.push': outbox.set(f.op.id, f.op); push(); break;
      case 'server.sync': asking = { left: f.ids, have: [] }; askMine(); break;
      case 'server.presence': {
        const { view, locked, point } = f.data;
        opts.send({ type: 'presence', view, locked, point });
        break;
      }
      case 'persist.save': save(); break;
      case 'op.rejected': refuse(f.id, f.reason, about); break;
      case 'mode.change': say('mode'); break;
      case 'ops.full': seen.delete(f.id); lack('full'); break;
      case 'server.catchup': lack('full'); break;
      case 'op.forged': if (f.reason !== 'bad-sig') lack(f.reason); break;
      case 'sig.rejected': forget(f.from); break;
      // (`op.conflict` is told where what lost is known, in `take`. Of `presence.forged` and `rtc.slow` there
      // is nothing to do: the one is not shown, and the machine sends again after the other)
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
    for (const ch of [line.sure, line.loose, line.side]) {
      if (ch) {
        ch.onopen = ch.onclose = ch.onmessage = ch.onbufferedamountlow = null;
      }
    }
    line.pc.onicecandidate = line.pc.onconnectionstatechange = null;
    line.pc.close();
    if (line.heard && opts.media) {
      opts.media.gone(line.peer);
    }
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
      side: opts.media ? pc.createDataChannel('media', { negotiated: true, id: 2 }) : null,
      audio: null,
      video: null,
      heard: false,
      local: null,
      remote: false,
      early: [],
      opened: false,
      down: false,
      out: Promise.resolve(),
      going: 0,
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
    if (line.side) {
      line.side.onopen = () => mediaOpen(line);
      line.side.onmessage = (/** @type {any} */ e) => mediaWord(line, e.data);
    }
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
        if (opts.media) {
          // (one place each for sound and a picture, there from the start and empty: what is put in one later
          // needs no new call)
          line.audio = pc.addTransceiver('audio', { direction: 'sendrecv' });
          line.video = pc.addTransceiver('video', { direction: 'sendrecv' });
        }
        await pc.setLocalDescription(await pc.createOffer());
      } else {
        await remote(line, 'offer');
        if (opts.media) {
          takePlaces(line);
        }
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

  /** The one called uses the places in the offer: the first for sound, the first for a picture. @param {any} line */
  function takePlaces(line) {
    for (const t of line.pc.getTransceivers()) {
      const { kind } = t.receiver.track;
      const more = kind !== 'audio' && kind !== 'video' || line[kind];
      // (more than were agreed on is from no page of ours, and nothing is taken from it)
      t.direction = more ? 'inactive' : 'sendrecv';
      if (!more) {
        line[kind] = t;
      }
    }
  }

  /** @param {any} line */
  function mediaOpen(line) {
    if (line.down || !opts.media || !line.audio || !line.video) {
      return;
    }
    line.heard = true;
    const { audio, video, side } = line;
    const tell = (/** @type {any} */ msg) => {
      if (!line.down && side.readyState === 'open') {
        side.send(JSON.stringify(msg));
      }
    };
    opts.media.open(line.peer, { audio, video, say: tell });
  }

  /** What the other says of its sound and picture: a few words, counted with all else. @param {any} line @param {any} data */
  function mediaWord(line, data) {
    if (tooMuch(line, data) || data.length > MAX_MEDIA_BYTES || !line.heard || !opts.media) {
      return;
    }
    /** @type {any} */ let msg = null;
    try {
      msg = JSON.parse(data);
    } catch { /* it is nothing then */ }
    if (msg && typeof msg === 'object') {
      opts.media.heard(line.peer, msg);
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
    // (any answer will do, and to this there is one: what they have)
    line.sure.send('{"kind":"sync.more"}');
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

  /** Whether it is more than a line may bring; then the line is dropped. @param {any} line @param {any} data */
  function tooMuch(line, data) {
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
      return true;
    }
    return false;
  }

  /** Something came on a line. @param {any} line @param {any} data */
  function frame(line, data) {
    if (tooMuch(line, data)) {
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
    if (msg.kind === 'op') {
      take(msg.op, line.peer, 'dc.msg');
    } else if (msg.kind !== 'presence' || data.length <= MAX_HERE_BYTES) {
      // (whose it is, its clock and its shape the machine looks at itself; not how long it is)
      run({ type: 'dc.msg', from: line.peer, payload: msg });
    }
  }

  /**
   * Check whose a change is, in the order they came, and give it to the machine, which checks all the rest.
   * @param {any} raw
   * @param {string} from
   * @param {string} type
   */
  function take(raw, from, type) {
    let body = '';
    let hash = '';
    try {
      body = P.canonicalOpBody(raw);
      hash = P.hashOp(raw);
    } catch {
      return;
    }
    // (the machine does not know that a line and a signature are for one room)
    if (typeof raw.id !== 'string' || typeof raw.sig !== 'string' || (raw.room || room) !== room) {
      return;
    }
    ++waiting;
    inbox = inbox.then(async () => {
      if (closed) {
        return;
      }
      const again = seen.get(raw.id) === hash;
      if (!again) {
        const theirs = await isTheirs(raw);
        if (theirs === null) {
          lack('unvouched');
        }
        if (!theirs || closed) {
          return;
        }
      }
      if (type === 'server.msg') {
        unkept.delete(raw.id);
      }
      if (again) {
        changed = true;
        later('tell', 0, tell);
        return;
      }
      const before = seen.has(raw.id) || raw.author === me
        ? machine.snapshot().ops.find((/** @type {any} */ op) => op.id === raw.id) : null;
      passing = body;
      const fx = run({ type, from, payload: { kind: 'op', op: raw } });
      passing = '';
      const clash = fx.find((/** @type {any} */ f) => f.type === 'op.conflict');
      if (clash) {
        // (two changes of one name. Every page shows the same one of them; whoever wrote the other is told)
        if (raw.author === me) {
          refuse(raw.id, 'conflict', clash.winner === 'incoming' ? before : raw);
        }
        say('conflict');
      }
      const out = fx.some((/** @type {any} */ f) => f.type === 'op.forged'
        || (f.type === 'ops.full' && f.id === raw.id));
      if (out || (clash && clash.winner !== 'incoming')) {
        return;
      }
      if (seen.size > 4 * P.DEFAULTS.maxOps) {
        seen.clear();
      }
      seen.set(raw.id, hash);
      if (type === 'dc.msg') {
        unkept.add(raw.id);
        later('kept', 500, askKept);
      }
    }).catch(err => console.warn('peer-link:', err)).then(() => { --waiting; });
  }

  // ---------------------------------------------------------------- the server

  /**
   * Give them one at a time, in the order the machine did: when the server asks for one again a little later
   * (it takes so many a second), what builds on it must not go before it.
   */
  function push() {
    if (!joined || pushing || !outbox.size) {
      return;
    }
    const [op] = outbox.values();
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
    about = outbox.get(id);
    outbox.delete(id);
    if (pushing === id) {
      pushing = '';
    }
    run(event);
    about = null;
    push();
  }

  /** Not now: again in a moment. */
  function pushAgain() {
    pushing = '';
    later('push', 1000, push);
  }

  /** Ask of so many at a time: all at once would be a longer message than the server takes. */
  function askMine() {
    if (asking) {
      opts.send({ type: 'op.sync', req_id: 'mine', ids: asking.left.slice(0, ASK_AT_ONCE) });
    }
  }

  function join() {
    opts.send({ type: 'rtc.join', room_id: room, peer: me, key: myKey, most: opts.most });
  }

  /** The server would not do something. @param {any} msg */
  function denied(msg) {
    const soon = msg.status === 429 || msg.status === 503;
    if (msg.about === 'op.push') {
      pushAgain();
    } else if (msg.about === 'op.sync') {
      later('sync ' + msg.req_id, 1000, msg.req_id === 'mine' ? askMine : askKept);
    } else if (msg.about === 'rtc.join') {
      // (until it is let in nothing goes to the server from here, and `owed` says how much waits)
      say(soon ? 'full' : 'unable');
      if (soon) {
        later('join', 5000, join);
      }
    }
  }

  /** What was heard of a call that there will be no use for. @param {string} peer */
  function forget(peer) {
    heard.delete('offer ' + peer);
    heard.delete('answer ' + peer);
  }

  function serverGone() {
    joined = false;
    pushing = '';
    asking = null;
    never('join');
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
        // (a call that failed waits longer each time, in `lost`: now there is reason to try at once)
        fails.delete(peer);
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
    tellLack();
    say('joined');
  }

  /** Which of the changes here does the server have? What came directly may have been there long before. */
  function askKept() {
    if (!joined) {
      return;
    }
    const ask = [...unkept];
    for (let i = 0; i < ask.length; i += ASK_AT_ONCE) {
      opts.send({ type: 'op.sync', req_id: 'theirs', ids: ask.slice(i, i + ASK_AT_ONCE) });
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
    forget(peer);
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
        join();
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
      unkept.delete(msg.id);
      pushed(msg.id, { type: 'server.ack', id: msg.id });
      changed = true;
      later('tell', 0, tell);
    } else if (type === 'op.nack') {
      if (msg.retryable) {
        pushAgain();
      } else {
        pushed(msg.id, { type: 'server.nack', id: msg.id, reason: msg.reason });
      }
    } else if (type === 'op.have') {
      for (const id of msg.ids) {
        unkept.delete(id);
      }
      if (msg.req_id === 'mine' && asking) {
        const { left: rest, have } = asking;
        asking = { left: rest.slice(ASK_AT_ONCE), have: have.concat(msg.ids) };
        if (asking.left.length) {
          askMine();
        } else {
          const { have: ids } = asking;
          asking = null;
          run({ type: 'server.have', ids });
        }
      }
      changed = true;
      later('tell', 0, tell);
    } else if (type === 'op.from') {
      take(msg.op, msg.from, 'server.msg');
    } else if (type === 'error') {
      denied(msg);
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
      // (closing now loses nothing: what the server does not have is written down here, or there is nothing)
      saved: !seen.size || (!unsaved && !saveNext && !saving),
    };
  }

  /**
   * Make a change here: it is on this page at once. Returns its id; or '' when it was not made, and then
   * `refused` was told why and has the text.
   */
  function write(/** @type {Change} */ c) {
    const no = (/** @type {string} */ reason) => { refuse(undefined, reason, c); return ''; };
    if (!machine || closed) {
      return no('not-ready');
    }
    const text = c.text === undefined ? undefined : String(c.text);
    if ((c.kind === 'create' || c.kind === 'edit') && !(text || '').trim()) {
      return no('empty');
    }
    if (text !== undefined
      && (bytesOf(text) > MAX_TEXT_BYTES || bytesOf(JSON.stringify(text)) > MAX_PUSH_BYTES - 4096)) {
      return no('text-too-large');
    }
    const { kind, target, place } = c;
    about = c;
    const fx = run({ type: 'op.local', room, at: Date.now(), kind, target, place, text });
    about = null;
    const ack = fx.find((/** @type {any} */ f) => f.type === 'op.ack');
    if (!ack) {
      return fx.some((/** @type {any} */ f) => f.type === 'op.rejected') ? '' : no('nothing-there');
    }
    unkept.add(ack.id);
    seen.set(ack.id, P.hashOp(ack.op));
    return ack.id;
  }

  /** What was written here and by those on a line, and whether the server has all of it. @returns {Item[]} */
  function items() {
    if (!machine) {
      return [];
    }
    const wait = new Set();
    const not = new Set();
    const { ops, serverRejected } = machine.snapshot();
    const no = new Set(serverRejected);
    for (const op of ops) {
      if (no.has(op.id)) {
        not.add(op.target);
      } else if (unkept.has(op.id)) {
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
      kept: !wait.has(v.id) && !not.has(v.id),
      // (the server did not take some change of this page's to it: what the server says of it is what holds)
      refused: not.has(v.id),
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
    /**
     * Call those with no line again, now. A browser that may use the microphone tells its real addresses, and
     * so gets through where it did not before.
     */
    again() {
      if (!machine || closed) {
        return;
      }
      for (const peer of machine.state().members) {
        const line = lines.get(peer);
        if (peer !== me && !(line && line.opened)) {
          drop(line);
          never('again:' + peer);
          fails.delete(peer);
          run({ type: 'rtc.dc.close', peer });
        }
      }
    },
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

const api = { create, peerName, whoOf, authorOf, browserStore };
if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
/** @type {any} */ (root).S88AtlasPeerLink = api;
})(/** @type {any} */ (typeof globalThis !== 'undefined' ? globalThis : this));
