# Live peers and WebRTC data channels

The system atlas talks over one local server (`tools/atlas/server.mjs` on `127.0.0.1`), one
SQLite file (`.atlas/atlas.sqlite`), and one WebSocket (`/atlas/ws`, with SSE + POST fallback
for agents and proxies that refuse upgrades). Up to 6 browsers in a room may also talk directly
over WebRTC data channels governed by the pure state machine in `ui/lib/atlas/peers.js`
(model-checked by `tools/atlas/check-peers.mjs` and specified in `docs/peers.tla`). Above 6
people, `peers.js` switches `mode` to `'server'` and closes peer connections so bandwidth stays
linear instead of quadratic.

## When WebRTC is worth it

Only three cases justify adding ICE, DTLS, and peer connection state:

1. **Low-latency presence and voice while looking at the same place.** Unreliable pointers and
   voice audio benefit from UDP without TCP head-of-line blocking.
2. **Screen or window sharing.** Live video frames from a DAW window or a locked editor belong
   on an RTP media track with congestion control, never inside `/atlas/ws` JSON frames.
3. **Two people with no server both can reach, or working offline together.** Up to 6 peers
   exchange signed ops directly and upload them to the server once each when a server returns.

Above 6 people (`members.length > limits.maxMesh`), `peers.js` emits `{ type: 'mode.change',
mode: 'server' }`, closes peer channels, and routes all traffic through `/atlas/ws`.

## How `/atlas/ws` carries offers and answers

Signalling uses the existing authenticated `/atlas/ws` socket:

| Message | Fields | Max size | Stored? |
| --- | --- | ---: | --- |
| `sig.offer` | `{ type, from, to, bootEpoch, epoch, connId, sdp }` | 16 KB | Never |
| `sig.answer` | `{ type, from, to, bootEpoch, epoch, connId, sdp }` | 16 KB | Never |
| `sig.ice` | `{ type, from, to, candidate }` | 2 KB | Never |
| `rtc.bye` | `{ type, from, to, reason? }` | 256 B | Never |

- Server rules: stamp `from: actor.id` from the verified socket identity, check `can(actor,
  'ws')` (and `'rtc'` when media is added) in the single `PERMISSIONS` table, enforce the 64 KB
  frame cap, and forward only to live `/atlas/ws` peers.
- Glare resolution uses Perfect Negotiation: `me < peer` is polite (rolls back its local offer
  and answers); the impolite side ignores colliding offers. `bootEpoch` separates a real crash
  reboot from a stale pre-rollback glare offer.

## Data-channel messages and size limits

Each peer pair opens two `RTCDataChannel`s on one `RTCPeerConnection`:

1. **`presence`** (`ordered: false`, `maxRetransmits: 0`, unreliable)
2. **`ops`** (`ordered: true`, reliable)

| Payload `kind` | Channel | Shape | Max size | Stored? |
| --- | --- | --- | ---: | --- |
| `presence` | unreliable | `{ kind, data: { who, clock, view?, locked?, point? } }` | 512 B | Never |
| `sync.vc` | reliable | `{ kind, vc: Record<author, seq>, have?: string[] }` | 4 KB | Never |
| `sync.more` | reliable | `{ kind: 'sync.more' }` | 32 B | Never |
| `op` | reliable | `{ kind, op: { id, author, seq, hlc, deps, kind, target, text?, sig } }` | 36 KB | Yes |

- `op.text` must be a UTF-8 string capped at `limits.maxTextBytes` (default 32 KB, clamped to
  `limits.maxMsgBytes`, 64 KB); objects or oversized strings are rejected.
- Incoming ops are whitelisted to the exact signed fields (`id`, `author`, `seq`, `hlc`, `deps`,
  `kind`, `target`, `room`, `place`, `text`, `sig`); unsigned extra fields are stripped before
  verification, storage, or forwarding.
- Per-peer outbound queue is capped at `limits.maxQueue` (default 32). When full, unreliable
  presence frames drop silently; reliable queues clear and mark `needsSync = true` so the slow
  peer catches up via `sync.vc` / `sync.more` once `rtc.dc.drain` fires.
- When `ops` reaches `limits.maxOps` and cannot be compacted, remote ops are refused with
  `{ type: 'ops.full', id, limit, needServerSync: true }` and the next `server.up` emits
  `{ type: 'server.catchup', reason: 'ops-full' }`. Local writes past `limits.maxPendingServer`
  are refused with `{ type: 'op.rejected', reason: 'pending-server-full' }` (never acked).

## What is trusted and what is NOT

- **Trusted**:
  - Server-vouched public keys (`server.vouch` / `room.roster` over authenticated `/atlas/ws`).
  - Ops whose `verify(op, vouched[op.author])` returns `true` and whose `op.id === author:seq`.
  - Server permissions (`server.ack` / `server.nack` with `retryable: false`).
  - Durable `.atlas/atlas.sqlite` history and server-assigned catch-up sequence numbers.
- **NOT trusted**:
  - Any peer's claim of another peer's identity, role, or public key.
  - Any direct-DC `presence` frame whose `data.who !== from` (`presence.forged`).
  - Any `sig.offer` from a peer not in the server-supplied room roster (`sig.rejected`).
  - Any `create` op whose `target !== id` (prevents hijacking another author's note).
  - Any future clock skew beyond `max(now, hlc.ts) + limits.maxClockSkewMs` (default 5 min).
  - Any unsigned or invalidly signed op (`op.forged`, zero state change, never forwarded).
  - Two differently-signed ops sharing one `id` (equivocation): emits `op.conflict`, picks a
    deterministic winner by `hashOp(op)`, and propagates the winner so all pages converge.
  - Peer-only state for anything meant to be kept permanently: offline ops are held in page
    storage (`persist.save` with `snapshot` + incremental `delta`, compacted by author watermarks
    so deleted/acked history stays bounded) and uploaded once each (`server.sync` gates newer
    pushes until `server.have` confirms earlier in-flight ops).
  - Late edits trying to revive a deleted message (`delete` is a permanent tombstone).

## Binding `ui/lib/atlas/peers.js` to `RTCPeerConnection` (for the lead)

`peers.js` has no WebRTC or timer calls inside it. A thin browser adapter (~120 lines) wires
events in and runs the returned `effects[]`:

1. **Create machine**: load any saved snapshot from `localStorage` / `IndexedDB`, provide
   WebCrypto `sign` (ECDSA P-256 / Ed25519 private key in memory) and `verify` (against the
   server-vouched JWK in `vouched`), plus `now: () => Date.now()`.
2. **Drive effects**:
   - `rtc.createOffer`: create `new RTCPeerConnection(iceConfig)`, create both channels
     (`pc.createDataChannel('ops', { ordered: true })` and
     `pc.createDataChannel('presence', { ordered: false, maxRetransmits: 0 })`), attach
     `onopen`/`onclose`/`onmessage`/`onbufferedamountlow`, call `setLocalDescription(offer)`,
     and send the real SDP over `/atlas/ws`.
   - `rtc.setRemoteOffer`: ensure `RTCPeerConnection` exists, attach `pc.ondatachannel`, call
     `setRemoteDescription(offer)` then `setLocalDescription(answer)`, send real SDP answer.
   - `rtc.setRemoteAnswer`: call `pc.setRemoteDescription(answer)`.
   - `rtc.rollback`: call `pc.setLocalDescription({ type: 'rollback' })`.
   - `rtc.addIce`: call `pc.addIceCandidate(candidate)`.
   - `rtc.close`: close channels and `pc.close()`.
   - `dc.send`: send `JSON.stringify(effect.payload)` on the `ops` (reliable) or `presence`
     (unreliable) channel; set `bufferedAmountLowThreshold = 16384` and feed `onbufferedamountlow`
     back as `{ type: 'rtc.dc.drain', peer }`.
   - `sig.send`: send `{ type: effect.msg.type, to: effect.to, ... }` on `/atlas/ws`.
   - `timer.set` / `timer.clear`: map `effect.key` to `setTimeout` / `clearTimeout`, feeding
     expiry back as `{ type: 'timer.fire', key }`.
   - `persist.save`: write `effect.snapshot` (or apply `effect.delta` incrementally) to
     `localStorage` / `IndexedDB`. Saved automatically on `room.join` after a reload so a double
     crash still advances `bootEpoch`.
   - `server.push` / `server.sync` / `server.catchup` / `server.presence`: send via
     `source-http.js` `connectLive()`.
3. **Feed incoming browser callbacks back to `peers.send(event)`**:
   - `/atlas/ws` open/close -> `server.up` / `server.down`; roster -> `room.join` / `peer.joined`
     / `peer.left`; vouch -> `server.vouch`; signals -> `sig.offer` / `sig.answer` / `sig.ice`;
     acks -> `server.ack` / `server.nack` / `server.have`.
   - `RTCDataChannel` -> `rtc.dc.open`, `rtc.dc.close`, `rtc.dc.drain`, `dc.msg`.
   - Page visibility / sleep on phone: leave durable snapshot saved; on wake, `/atlas/ws?after=`
     restores server history and `server.up` flushes any offline ops once.
