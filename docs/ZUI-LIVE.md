# Live peers and WebRTC (designed, not built)

The system atlas talks over one local server (`tools/atlas/server.mjs` on `127.0.0.1`), one
SQLite file (`.atlas/atlas.sqlite`), and one WebSocket (`/atlas/ws`, with SSE + POST fallback
for agents and proxies that refuse upgrades). That is enough for chat, notes, activity, and
50 people moving cursors over a map.

WebRTC is not built yet. This note records when it earns its complexity, how `/atlas/ws` would
carry its signaling, and what must stay off peer connections.

## When WebRTC is worth it

Only three cases justify adding ICE, DTLS, and peer connection state:

1. **Voice while looking at the same place.** Opus audio needs sub-150 ms end-to-end delivery
   and UDP jitter handling; tunneling voice through HTTP/TCP head-of-line blocks on packet loss.
2. **Screen or window sharing.** Live video frames from a DAW window or a locked editor belong
   on an RTP media track with congestion control, never inside `/atlas/ws` JSON frames.
3. **Two people with no server both can reach.** Two machines behind home NATs that cannot
   run a reverse proxy can still establish a direct data/media path once they trade offers via
   a tiny relay or copy-pasted invite, using STUN (and TURN only when symmetric NAT blocks UDP).

Until one of those three is needed, `/atlas/ws` is simpler, easier to audit, and works cleanly
over a single reverse proxy on a phone.

## How `/atlas/ws` carries offers and answers

Signaling uses the existing authenticated `/atlas/ws` socket. No second server and no new
HTTP routes are needed:

- **Message types** (client -> server -> target peer's active `/atlas/ws` socket):
  - `{ type: 'rtc.offer',  call_id, to, sdp }`
  - `{ type: 'rtc.answer', call_id, to, sdp }`
  - `{ type: 'rtc.ice',    call_id, to, candidate }`
  - `{ type: 'rtc.bye',    call_id, to, reason? }`
- **Server rules**:
  - The server stamps `from: actor.id` from the verified socket identity (clients never spoof
    `from`), checks `can(actor, 'rtc')` in the single `PERMISSIONS` table, enforces the 64 KB
    frame cap and per-person rate limit, and forwards only if `to` has a live `/atlas/ws`.
  - Signaling frames are **ephemeral** (like presence and typing): never assigned an event
    sequence number and never written to `.atlas/atlas.sqlite`.
  - On socket close, the server sends `{ type: 'rtc.bye', from: actor.id, reason: 'left' }`
    to active peers so media tracks stop immediately.

## What must NOT go over WebRTC

Anything that is meant to be kept, searched, audited, or replayed after a phone wakes up must
**never** travel solely over a peer-to-peer WebRTC channel:

- **Chat messages, threads, notes, and quote anchors** (need one authoritative sequence order,
  FTS5 search, real `secure_delete` erasure, and `moved_from` re-anchoring on edit).
- **Proposals, reviews, and `Doing` news** (need durable history and 30 s coalescing).
- **Permissions, invitations, and revocations** (owner authority lives on the server alone).
- **Unread watermarks (`last_seen_seq`) and catch-up slices (`missed`)**.

High-rate ephemeral state (audio, video, and optionally raw cursor telemetry during an active
call) may use WebRTC. Durable state always commits to `.atlas/atlas.sqlite` through the server
so a sleeping phone, a dropped slow reader, or a newly opened tab recovers cleanly by sequence.

## Phone and failure behavior

- When a phone sleeps or changes networks, peer media tracks stop cleanly without touching
  the durable state; on wake, `/atlas/ws?after=<seq>` restores missed chat and activity first,
  and voice/screen only reconnect if the user asks.
- **Quiet mode** (`docs/ZUI.md` §11) suppresses incoming `rtc.offer` rings and ignores peer
  media until turned off.
- If ICE fails (corporate firewall, no TURN), the UI falls back to `/atlas/ws` for presence,
  typing, and chat with zero lost messages.
