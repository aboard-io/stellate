// How pages that talk to each other directly (WebRTC, ui/lib/atlas/peer-link.js) find each other, over the
// WebSocket they already have. Three things and no more: who is in a room, a few words passed from one of
// them to another so that they can connect, and a change one of them made, kept once however often it is
// given.
//
// A peer is one tab. It is named after its person and its key: `person~hash of the key`. So nobody can take
// the name of another's (the person is known by their connection), nor give out another key for a name that
// is in use.
// What a peer says of itself is never passed on as it is: the server says who it is from, and passes only
// the fields it knows. Nothing here is written to the store but the changes.
// MIT
import crypto from 'node:crypto';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */
/** @typedef {import('../../ui/lib/atlas/peers.js').PeerOp} PeerOp */
/** @typedef {import('../../ui/lib/atlas/peers.js').Hlc} Hlc */
/** @typedef {import('./live.mjs').Actor} Actor */
/** @typedef {import('./live.mjs').Outcome<object>} Outcome */
/** A change as it was given: whole, but what kind it is is only looked at when it is done.
 * @typedef {Omit<PeerOp, 'kind' | 'room' | 'place' | 'text'>
 *   & { kind: string, room: string | undefined, place: string | undefined, text: string | undefined }} Op */
/** A peer's place in a room. @typedef {{ id: string, room: string, key: string }} Seat */
/** One tab, by its connection. @typedef {{ ws: Pick<import('./ws.mjs').WebSocketLine, 'sendJson'>, actor: Actor, peer?: Seat | null }} Client */
/** @typedef {{ peers: Map<string, Client>, keys: Map<string, { key: string, role: Actor['role'] }> }} Room */
/** What a page says here; none of it is taken at its word. @typedef {Raw<{ type: string, req_id: string, room_id: string, key: string,
 *   peer: string, most: number, to: string, epoch: number, candidate: RTCIceCandidateInit, offerer: boolean, boot: number, sdp: string,
 *   op: PeerOp, ids: string[] }>} Said */
/** The parts of tools/atlas/live.mjs that this needs. @typedef {{
 *   can(who: Actor, verb: 'rtc'): boolean,
 *   allowRate(key: string, capacity: number, perSec: number): boolean,
 *   store: Pick<import('./store.mjs').Store, 'getRoom' | 'getMessage' | 'peerOp' | 'addPeerOp'>,
 *   sendMessage(by: Actor, input: { room_id: string, text: string | undefined }, id: string): Outcome,
 *   addNote(by: Actor, input: { on: string, text: string | undefined }, id: string): Outcome,
 *   editMessage(by: Actor, id: string, text: string | undefined): Outcome,
 *   deleteMessage(by: Actor, id: string): Outcome,
 *   deleteNote(by: Actor, id: string): Outcome,
 *   resolveNote(by: Actor, id: string): Outcome,
 *   reopenNote(by: Actor, id: string): Outcome
 * }} Live */

export const MAX_ROOM_PEERS = 50;
export const MAX_SDP_BYTES = 16 * 1024;
export const MAX_ICE_BYTES = 1024;
/** How many people's keys a room remembers after they left, so that what they wrote can still be checked. */
export const MAX_ROOM_KEYS = 512;
const MAX_KEY_LEN = 512;
const MAX_SYNC_IDS = 512;

const RELAYED = new Set(['rtc.offer', 'rtc.answer', 'rtc.ice', 'rtc.bye']);
const TYPES = new Set(['rtc.join', 'rtc.leave', ...RELAYED, 'op.push', 'op.sync']);
const OP_ID = /^(.{1,200}):(\d{1,9})$/;

/** A peer's name: whose it is, and which key it signs with. The page makes the same one. @param {string} who @param {string} key */
export function peerName(who, key) {
  const hash = crypto.createHash('sha256').update(key, 'utf8').digest('base64url').slice(0, 22);
  return who + '~' + hash;
}

/** @param {unknown} v @param {number} most @returns {v is string} */
const isText = (v, most) => typeof v === 'string' && v.length > 0 && v.length <= most;
/** @param {unknown} v @returns {v is number} */
const isCount = v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
/** @param {unknown} v @returns {v is string | undefined} */
const isMaybeText = v => v === undefined || typeof v === 'string';
/** @param {unknown} v @returns {v is string} */
const isOpId = v => typeof v === 'string' && OP_ID.test(v);

/** What is passed on of an offer, an answer, a candidate or a goodbye; null when it is none of these. @param {string} type @param {Said} msg */
function relayed(type, msg) {
  if (type === 'rtc.bye') {
    return {};
  }
  if (!isCount(msg.epoch)) {
    return null;
  }
  if (type === 'rtc.ice') {
    /** @type {Raw<RTCIceCandidateInit>} */
    const c = named(msg.candidate) ? msg.candidate : {};
    if (typeof c.candidate !== 'string' || c.candidate.length > MAX_ICE_BYTES) {
      return null;
    }
    /** @type {RTCIceCandidateInit} */
    const out = { candidate: c.candidate };
    if (isText(c.sdpMid, 64)) {
      out.sdpMid = c.sdpMid;
    }
    if (isCount(c.sdpMLineIndex)) {
      out.sdpMLineIndex = c.sdpMLineIndex;
    }
    // (whose offer it belongs to: both sides count their own)
    return { epoch: msg.epoch, offerer: msg.offerer === true, candidate: out };
  }
  if (!isText(msg.sdp, MAX_SDP_BYTES) || !isCount(msg.boot)) {
    return null;
  }
  return { epoch: msg.epoch, boot: msg.boot, sdp: msg.sdp };
}

/** What is signed of a change, and nothing else that came with it; null when it is not one. @param {unknown} op @returns {Op | null} */
function wholeOp(op) {
  /** @type {Raw<PeerOp>} */
  const rawOp = named(op) ? op : {};
  const { id, author, seq, hlc, deps, kind, target, room, place, text, sig } = rawOp;
  /** @type {Raw<Hlc>} */
  const rawHlc = named(hlc) ? hlc : {};
  const { ts, c } = rawHlc;
  if (!isText(id, 220)) {
    return null;
  }
  const [, who, count] = OP_ID.exec(id) ?? [];
  if (!who || author !== who || !isCount(seq) || seq !== Number(count) || !isText(kind, 20)
    || !isText(target, 220) || (kind === 'create' ? target !== id : !OP_ID.test(target))
    || !isCount(ts) || !isCount(c) || !isText(sig, 200)
    || !list(deps) || deps.length > 16 || !deps.every(d => isText(d, 220))
    || !isMaybeText(text) || !isMaybeText(place) || !isMaybeText(room)) {
    return null;
  }
  return { id, author, seq, hlc: { ts, c }, deps: [...deps], kind, target, room, place, text, sig };
}

/** What a change says, to tell it from another of its name. (The signature differs each time it is made.) @param {Op} op */
function shaOf(op) {
  const said = [op.id, op.hlc.ts, op.hlc.c, op.deps, op.kind, op.target, op.room, op.place, op.text];
  return crypto.createHash('sha256').update(JSON.stringify(said), 'utf8').digest('base64url');
}

/** @param {Live} live */
export function createSignals(live) {
  /** @type {Map<string, Room>} */
  const rooms = new Map();
  let relays = 0;

  const refuse = (/** @type {Client} */ client, /** @type {Said} */ msg, /** @type {number} */ status, /** @type {string} */ error) => {
    client.ws.sendJson({
      type: 'error',
      ...(typeof msg.req_id === 'string' ? { req_id: msg.req_id.slice(0, 40) } : {}),
      about: String(msg.type),
      status,
      error,
    });
  };

  const toRoom = (/** @type {Room} */ room, /** @type {Client} */ except, /** @type {object} */ obj) => {
    for (const other of [...room.peers.values()]) {
      if (other !== except) {
        other.ws.sendJson(obj);
      }
    }
  };

  /** A tab left its room: by saying so, by its connection's end (`cut`), or by its invitation's. @param {Client} client */
  function gone(client, reason = 'cut') {
    const at = client.peer;
    if (!at) {
      return;
    }
    client.peer = null;
    const room = rooms.get(at.room);
    // (the same tab may be back on a new connection before the old one is found dead)
    if (!room || room.peers.get(at.id) !== client) {
      return;
    }
    room.peers.delete(at.id);
    if (!room.peers.size) {
      rooms.delete(at.room);
      return;
    }
    toRoom(room, client, { type: 'rtc.left', peer: at.id, reason });
  }

  const about = (/** @type {Actor} */ actor, /** @type {Seat} */ seat) => ({
    peer: seat.id,
    who: actor.id,
    role: actor.role,
    key: seat.key,
  });

  /** @param {Client} client @param {Said} msg */
  function join(client, msg) {
    const { room_id: roomId, key, peer } = msg;
    if (!isText(roomId, 512) || !live.store.getRoom(roomId)) {
      return refuse(client, msg, 400, 'Unknown room_id');
    }
    if (!isText(key, MAX_KEY_LEN) || !/^[A-Za-z0-9_-]+$/.test(key)
      || peer !== peerName(client.actor.id, key)) {
      return refuse(client, msg, 400, 'Not the name of this key');
    }
    if (client.peer && (client.peer.id !== peer || client.peer.room !== roomId)) {
      gone(client, 'left');
    }
    let room = rooms.get(roomId);
    if (!room) {
      room = { peers: new Map(), keys: new Map() };
      rooms.set(roomId, room);
    }
    const before = room.peers.get(peer);
    // (pages that can only talk to so many say how many: one more is told so, and those who talk go on)
    const most = isCount(msg.most) && msg.most > 0 ? Math.min(msg.most, MAX_ROOM_PEERS) : MAX_ROOM_PEERS;
    if (!before && room.peers.size >= most) {
      return refuse(client, msg, 503, 'The room is full');
    }
    if (before && before !== client) {
      before.peer = null;
    }
    client.peer = { id: peer, room: roomId, key };
    room.peers.set(peer, client);
    room.keys.delete(peer);
    room.keys.set(peer, { key, role: client.actor.role });
    if (room.keys.size > MAX_ROOM_KEYS) {
      for (const id of room.keys.keys()) {
        if (!room.peers.has(id)) {
          room.keys.delete(id);
          break;
        }
      }
    }
    client.ws.sendJson({
      type: 'rtc.peers',
      room_id: roomId,
      peers: [...room.peers.values()].flatMap(c => (c.peer ? [about(c.actor, c.peer)] : [])),
      keys: Object.fromEntries(room.keys),
    });
    // (a connection that would not take that is closed, and has left already)
    if (client.peer) {
      toRoom(room, client, { type: 'rtc.joined', ...about(client.actor, client.peer) });
    }
  }

  /** @param {Client} client @param {string} type @param {Said} msg */
  function relay(client, type, msg) {
    const at = client.peer;
    const to = at && typeof msg.to === 'string' ? rooms.get(at.room)?.peers.get(msg.to) : null;
    if (!at || !to || to === client) {
      return refuse(client, msg, 404, 'Nobody of that name in this room');
    }
    const body = relayed(type, msg);
    if (!body) {
      return refuse(client, msg, 400, 'Not a whole message');
    }
    ++relays;
    to.ws.sendJson({ type, from: at.id, ...body });
  }

  /** Do what a change says, by the same functions and permissions as anyone's; what it makes has its name.
   * @param {Actor} actor @param {Op} op @param {string} roomId @returns {{ ok: true, id: string } | import('./live.mjs').Refusal} */
  function apply(actor, op, roomId) {
    const id = 'p:' + (op.kind === 'create' ? op.id : op.target);
    if (op.kind === 'create') {
      // (kept already, though the word that it was kept got lost: a crash between the two)
      if (live.store.getMessage(id)) {
        return { ok: true, id };
      }
      const r = op.place
        ? live.addNote(actor, { on: op.place, text: op.text }, id)
        : live.sendMessage(actor, { room_id: roomId, text: op.text }, id);
      return r.ok ? { ok: true, id } : r;
    }
    const target = live.store.getMessage(id);
    if (!target) {
      return { ok: false, status: 404, error: 'Nothing of that name' };
    }
    /** @type {{ ok: true } | import('./live.mjs').Refusal} */
    let r;
    if (op.kind === 'edit') {
      r = live.editMessage(actor, id, op.text);
    } else if (op.kind === 'delete') {
      r = target.deleted_at ? { ok: true }
        : target.thread_id ? live.deleteNote(actor, id) : live.deleteMessage(actor, id);
    } else if (op.kind === 'resolve') {
      r = live.resolveNote(actor, id);
    } else if (op.kind === 'reopen') {
      r = live.reopenNote(actor, id);
    } else {
      r = { ok: false, status: 400, error: 'Unknown kind' };
    }
    return r.ok ? { ok: true, id } : r;
  }

  /** @param {Client} client @param {Said} msg */
  function push(client, msg) {
    const at = client.peer;
    const no = (/** @type {string} */ reason, retryable = false) => {
      const id = String((named(msg.op) && msg.op['id']) || '').slice(0, 220);
      client.ws.sendJson({ type: 'op.nack', id, reason, retryable });
    };
    if (!at) {
      return no('Join a room first', true);
    }
    const op = wholeOp(msg.op);
    if (!op) {
      return no('Not a whole change');
    }
    // (only its own: what someone else wrote is theirs to give, under their own name)
    if (op.author !== at.id) {
      return no('Not yours to give');
    }
    const sha = shaOf(op);
    const had = live.store.peerOp(op.id);
    if (had) {
      // (a page that lost count, and gave a second change the name of a first: it must not think it is kept)
      if (had.sha && had.sha !== sha) {
        return no('Another change has this name');
      }
      client.ws.sendJson({ type: 'op.ack', id: op.id, message_id: had.message_id });
      return;
    }
    const r = apply(client.actor, op, at.room);
    if (!r.ok) {
      return no(r.error || 'Refused', r.status === 429);
    }
    live.store.addPeerOp(op.id, r.id, sha);
    client.ws.sendJson({ type: 'op.ack', id: op.id, message_id: r.id });
    // (those it has no direct line to hear of it too; for the others it is the same change again)
    const room = rooms.get(at.room);
    if (room) {
      toRoom(room, client, { type: 'op.from', from: at.id, op });
    }
  }

  return {
    takes: (/** @type {string} */ type) => TYPES.has(type),

    /** One message from a client whose rate is kept already; these have a limit of their own as well.
     * @param {Client} client @param {string} type @param {Said} msg */
    take(client, type, msg) {
      if (!live.can(client.actor, 'rtc')) {
        return refuse(client, msg, 403, 'Forbidden');
      }
      if (!live.allowRate('rtc:' + client.actor.id, 240, 40)) {
        if (type === 'op.push') {
          const id = String(named(msg.op) ? msg.op['id'] : msg.op).slice(0, 220);
          client.ws.sendJson({ type: 'op.nack', id, reason: 'Rate limit exceeded', retryable: true });
          return;
        }
        return refuse(client, msg, 429, 'Rate limit exceeded');
      }
      if (type === 'rtc.join') {
        join(client, msg);
      } else if (type === 'rtc.leave') {
        gone(client, 'left');
      } else if (type === 'op.push') {
        push(client, msg);
      } else if (type === 'op.sync') {
        const ids = (list(msg.ids) ? msg.ids : []).slice(0, MAX_SYNC_IDS).filter(isOpId);
        client.ws.sendJson({
          type: 'op.have',
          ...(typeof msg.req_id === 'string' ? { req_id: msg.req_id.slice(0, 40) } : {}),
          ids: client.peer ? ids.filter(id => live.store.peerOp(id)) : [],
        });
      } else {
        relay(client, type, msg);
      }
    },

    gone,
    stats: () => ({
      rtcRooms: rooms.size,
      rtcPeers: [...rooms.values()].reduce((n, r) => n + r.peers.size, 0),
      rtcRelays: relays,
    }),
  };
}
