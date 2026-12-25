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

/** A peer's name: whose it is, and which key it signs with. The page makes the same one. */
export function peerName(who, key) {
  const hash = crypto.createHash('sha256').update(key, 'utf8').digest('base64url').slice(0, 22);
  return who + '~' + hash;
}

const isText = (v, most) => typeof v === 'string' && v.length > 0 && v.length <= most;
const isCount = v => Number.isSafeInteger(v) && v >= 0;

/** What is passed on of an offer, an answer, a candidate or a goodbye; null when it is none of these. */
function relayed(type, msg) {
  if (type === 'rtc.bye') {
    return {};
  }
  if (!isCount(msg.epoch)) {
    return null;
  }
  if (type === 'rtc.ice') {
    const c = msg.candidate;
    if (!c || typeof c !== 'object' || typeof c.candidate !== 'string'
      || c.candidate.length > MAX_ICE_BYTES) {
      return null;
    }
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

/** What is signed of a change, and nothing else that came with it; null when it is not one. */
function wholeOp(op) {
  const parts = op && typeof op === 'object' && isText(op.id, 220) ? OP_ID.exec(op.id) : null;
  if (!parts || op.author !== parts[1] || op.seq !== Number(parts[2]) || !isText(op.kind, 20)
    || (op.kind === 'create' ? op.target !== op.id : !isText(op.target, 220) || !OP_ID.test(op.target))
    || !op.hlc || !isCount(op.hlc.ts) || !isCount(op.hlc.c) || !isText(op.sig, 200)
    || !Array.isArray(op.deps) || op.deps.length > 16 || !op.deps.every(d => isText(d, 220))
    || ['text', 'place', 'room'].some(k => op[k] !== undefined && typeof op[k] !== 'string')) {
    return null;
  }
  const { id, author, seq, kind, target, sig, text, place, room } = op;
  const { ts, c } = op.hlc;
  return { id, author, seq, hlc: { ts, c }, deps: [...op.deps], kind, target, room, place, text, sig };
}

/** What a change says, to tell it from another of its name. (The signature differs each time it is made.) */
function shaOf(op) {
  const said = [op.id, op.hlc.ts, op.hlc.c, op.deps, op.kind, op.target, op.room, op.place, op.text];
  return crypto.createHash('sha256').update(JSON.stringify(said), 'utf8').digest('base64url');
}

/**
 * @param {Record<string, any>} live the parts of tools/atlas/live.mjs this needs
 */
export function createSignals(live) {
  /** @type {Map<string, { peers: Map<string, any>, keys: Map<string, { key: string, role: string }> }>} */
  const rooms = new Map();
  let relays = 0;

  const refuse = (client, msg, status, error) => {
    client.ws.sendJson({
      type: 'error',
      ...(typeof msg.req_id === 'string' ? { req_id: msg.req_id.slice(0, 40) } : {}),
      about: String(msg.type),
      status,
      error,
    });
  };

  const toRoom = (room, except, obj) => {
    for (const other of [...room.peers.values()]) {
      if (other !== except) {
        other.ws.sendJson(obj);
      }
    }
  };

  /** A tab left its room: by saying so, by its connection's end (`cut`), or by its invitation's. */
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

  const about = client => ({
    peer: client.peer.id,
    who: client.actor.id,
    role: client.actor.role,
    key: client.peer.key,
  });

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
      peers: [...room.peers.values()].map(about),
      keys: Object.fromEntries(room.keys),
    });
    // (a connection that would not take that is closed, and has left already)
    if (client.peer) {
      toRoom(room, client, { type: 'rtc.joined', ...about(client) });
    }
  }

  function relay(client, type, msg) {
    const at = client.peer;
    const to = at && typeof msg.to === 'string' ? rooms.get(at.room).peers.get(msg.to) : null;
    if (!to || to === client) {
      return refuse(client, msg, 404, 'Nobody of that name in this room');
    }
    const body = relayed(type, msg);
    if (!body) {
      return refuse(client, msg, 400, 'Not a whole message');
    }
    ++relays;
    to.ws.sendJson({ type, from: at.id, ...body });
  }

  /** Do what a change says, by the same functions and permissions as anyone's; what it makes has its name. */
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
      return { ...r, id };
    }
    const target = live.store.getMessage(id);
    if (!target) {
      return { ok: false, status: 404, error: 'Nothing of that name' };
    }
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
    return { ...r, id };
  }

  function push(client, msg) {
    const at = client.peer;
    const no = (reason, retryable = false) => {
      const id = String((msg.op && msg.op.id) || '').slice(0, 220);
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
    takes: type => TYPES.has(type),

    /** One message from a client whose rate is kept already; these have a limit of their own as well. */
    take(client, type, msg) {
      if (!live.can(client.actor, 'rtc')) {
        return refuse(client, msg, 403, 'Forbidden');
      }
      if (!live.allowRate('rtc:' + client.actor.id, 240, 40)) {
        if (type === 'op.push') {
          const id = String(msg.op && msg.op.id).slice(0, 220);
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
        const ids = (Array.isArray(msg.ids) ? msg.ids : []).slice(0, MAX_SYNC_IDS)
          .filter(id => typeof id === 'string' && OP_ID.test(id));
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
