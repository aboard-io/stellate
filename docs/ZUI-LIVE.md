# Live peers, voices and screens

**What goes where.** The server and its SQLite file are the truth for notes, chat and who is here, whatever the
direct lines do. The page uses those lines for voices and screens only ([below](#voices-and-screens-on-the-page)). Pointers are
not sent by them: the map shows people by the thing they are at, which the server's presence says already.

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

Above 6 tabs (`members.length > limits.maxMesh`), `peers.js` emits `{ type: 'mode.change',
mode: 'server' }`, closes peer channels, and routes all traffic through `/atlas/ws`.

## Messages on `/atlas/ws` (`tools/atlas/signals.mjs`)

A peer is one tab, named `person~first 22 characters of base64url(sha256(its public key))`. The person is
known by the connection, so nobody can take another's name or give out another key for one in use.

| Page to server | Fields | Limit |
| --- | --- | --- |
| `rtc.join` | `room_id, peer, key, most?` | 50 peers in a room, or `most` if that is fewer, else `503` |
| `rtc.leave` | | |
| `rtc.offer`, `rtc.answer` | `to, epoch, boot, sdp` | `sdp` 16 KB |
| `rtc.ice` | `to, epoch, offerer, candidate` | `candidate` 1 KB |
| `rtc.bye` | `to` | (relayed; the page itself uses `rtc.leave`) |
| `op.push` | `op` | one frame, 64 KB |
| `op.sync` | `ids, req_id` | 512 ids (the page asks of 200 at a time) |

| Server to page | Fields |
| --- | --- |
| `rtc.peers` | `room_id, peers: [{ peer, who, role, key }], keys: { peer: { key, role } }` |
| `rtc.joined` | `peer, who, role, key` |
| `rtc.left` | `peer, reason`: `cut` (its connection ended), `left`, `revoked` |
| `rtc.offer`, `rtc.answer`, `rtc.ice`, `rtc.bye` | as sent, with `from` in place of `to` |
| `op.ack` | `id, message_id` (`p:` and the id of the change that made the note) |
| `op.nack` | `id, reason, retryable` |
| `op.have` | `ids, req_id` |
| `op.from` | `from, op`: a change that was kept, for those with no direct line |
| `error` | `about` (the type it answers), `status, error, req_id?` |

- `from` is written by the server; only the fields above are passed on, and only between two in one room.
  Offers, answers and candidates are never stored. The verb is `rtc` in the `PERMISSIONS` table: owner,
  editor and guest, not anonymous.
- Rates: 200 messages at once and 60 a second for a connection; 240 and 40 a second of the above for a person.
- `op.push` is taken only from the author's own tab, and goes through the same functions, permissions and rates
  as any note. `peer_ops` holds each change's id and a hash of what it said: given twice it is kept once, and
  another change of the same id is refused (`Another change has this name`).
- A room remembers the keys of 512 tabs that left, in memory only.
- `most` is how many the page can talk with. A seventh is refused, tries again every 5 s, and those who talk are not
  cut off. (Without `most` a seventh comes in, and the machine closes every line.)
- `hello` has `ice`, the STUN and TURN servers, only when whoever runs the server gave some.

## On the direct lines

Data channels on one `RTCPeerConnection`, made by both sides (`negotiated`), so neither waits for the
other's: `ops` (id 0, ordered, reliable), `here` (id 1, unordered, `maxRetransmits: 0`), and with `media` given,
`media` (id 2, ordered, reliable) and one place each for sound and a picture. The places are in the first call and
empty; a track is put in with `replaceTrack`, so nothing is called again when someone talks or shares.

| `kind` | Channel | Shape | Limit |
| --- | --- | --- | --- |
| `presence` | `here` | `{ data: { who, clock, view?, locked?, point? } }` | 2 KB |
| `sync.vc` | `ops` | `{ vc: { author: seq }, have: [id] }` | `have` 60 000 characters |
| `sync.more` | `ops` | asks for `sync.vc`; also how one asks whether the other is still there | |
| `op` | `ops` | `{ op: { id, author, seq, hlc, deps, kind, target, room?, place?, text?, sig } }` | below |

- A frame is at most 200 KB and a line takes 3000 in 10 s; past either the line is dropped, and called again
  later each time. A text is at most 32 KB, a place 512 characters, an author 100, an id 128, 16 deps.
- The signature is ECDSA P-256 over `'atlas-op\n' + room + '\n' + canonicalOpBody(op)`. Fields that are not
  signed are taken out before a change is kept or passed on.
- 32 frames wait for a peer at most. Past that a change is not queued, and the two compare what they have once
  there is room. What is missing goes in batches of 16, each from where the last ended: a change that the
  other will not take is sent once in a round and not for ever.
- More than 6 tabs in a room (`limits.maxMesh`) and there are no lines: all goes through the server.
- A page takes no more changes of others once it holds 2000 (`limits.maxOps`). Its own are always taken, past that
  too, while no more than 2000 of them wait for the server.

On `media`: `{ mic: 'off' | 'on' | 'muted', screen: boolean, hear: boolean }`, 256 bytes at most, counted with the
frames above. Sound is played only of one who says that their microphone is on.

## Voices and screens on the page

`ui/lib/atlas/talk.js` does it, `talk-view.js` draws it at the top of the People panel, on each of its tabs.

| A person | What happens |
| --- | --- |
| opens the map | They hear and see whoever is on, once they have pressed anything (browsers play no sound before that). Nothing is asked of them |
| presses **Talk** | The browser asks for the microphone, then and never before. All who have the map open hear them |
| presses **Mute** | The microphone sends silence, and their name says "muted" |
| presses **Share screen** or **Share this map** | The browser asks which. The second is there only where the browser can offer its own tab (Chrome and Edge on a computer) |
| presses a screen | It fills the window. **Actual size** shows it dot for dot, to be moved about. Escape closes it |
| presses **Leave** | Microphone and screen stop at once, and they no longer hear the others, until those have finished or **Listen** is pressed |

- **Who is talking** is known by how loud their sound is, not by what they say of themselves. It is told by a word and a
  sign: in the panel, and on their mark on the map. The People button says that your microphone is on with the panel shut.
- **One tab of a browser** has the lines (a Web Lock says which), or a voice would be heard twice. Talk in another tab takes
  them there. Another device of the same person shows your voice and does not play it, or it would echo.
- **Six tabs** at most, whether they talk or not: each sends to every other.
- **Not recorded, not relayed**: sound and pictures go from browser to browser, encrypted by them (DTLS-SRTP). A line can
  only be made through the server's WebSocket, so by one with an invitation, or at the server's own computer. When an
  invitation is taken back the others drop the line. A person who may use the microphone shows their network addresses to
  the others who are in; before that browsers hide them behind made-up names.
- A screen is sent at 15 pictures a second, 1920 by 1200 at most, 2.5 Mbit a second to each. Its sound is not sent.

**An invitation** is opened as `atlas.html?key=<token>` (`POST /atlas/people`, `{ "action": "invite", "name": "Ada" }`). The page
takes the key out of the address and keeps it for that tab. With no key, at the server's own computer, one is the owner.

**What it needs.** `https`, or `localhost`: browsers give no microphone to any other page, and the panel says so. And a
way from one browser to the other:

| Where the two are | With no server outside (the default) |
| --- | --- |
| One computer, or one local network that passes on multicast | It works |
| Both in one Tailscale network | It should, once one of them has pressed Talk: then their browser gives its real addresses, the Tailscale one with them, and calls again. Not tried yet |
| A local network that keeps its devices apart, as in a hotel | Most likely not. The panel names whom you have no line to |
| Two homes, a phone on its own network | No. It needs `ATLAS_ICE` |

`ATLAS_ICE='stun:stun.example:3478'` when the server is started (or `iceServers` in `createAtlas`) names the servers a page
may ask for its address from outside (STUN), or that pass on what cannot go directly (TURN; as JSON:
`[{"urls":"turn:turn.example","username":"u","credential":"c"}]`). Whoever runs one learns the network addresses of those who talk
and when. A TURN server passes on what it cannot read. None is ever used unless it is given here.

## What is trusted and what is NOT

- **Trusted**:
  - Server-vouched public keys (`rtc.peers` / `rtc.joined` over authenticated `/atlas/ws`).
  - Ops whose `verify(op, vouched[op.author])` returns `true` and whose `op.id === author:seq`.
  - Server permissions (`server.ack` / `server.nack` with `retryable: false`).
  - Durable `.atlas/atlas.sqlite` history and server-assigned catch-up sequence numbers.
- **NOT trusted**:
  - Any peer's claim of another peer's identity, role, or public key.
  - Any direct-DC `presence` frame whose `data.who !== from` (`presence.forged`).
  - Any offer from a peer not in the server-supplied room roster (`sig.rejected`).
  - Any `create` op whose `target !== id` (prevents hijacking another author's note).
  - Any clock more than `limits.maxClockSkewMs` (5 min) ahead of the latest this machine's OWN clock said.
    What others say never widens that, and moves this page's clock by half of it at most, so that what is
    written next is still taken by one whose clock is a little behind.
  - Any unsigned or invalidly signed op (`op.forged`, zero state change, never forwarded).
  - Two differently-signed ops sharing one `id` (equivocation): emits `op.conflict`, picks a
    deterministic winner by `hashOp(op)`, and propagates the winner so all pages converge.
  - Peer-only state for anything meant to be kept permanently: offline ops are held in page
    storage (compacted by author watermarks so deleted/acked history stays bounded) and uploaded once each (`server.sync` gates newer
    pushes until `server.have` confirms earlier in-flight ops).
  - Late edits trying to revive a deleted message (`delete` is a permanent tombstone).

## The binding: `ui/lib/atlas/peer-link.js`

```js
const link = S88AtlasPeerLink.create({ room: 'all', send: m => live.send(m), change, here, state, refused, missed });
const live = source.connectLive({ '*': link.hear, ...handlers });
```

Load `peers.js`, then `peer-link.js`. `iceServers` is empty unless given: peers find each other on this machine
and this network, and nobody outside is asked. The key pair (not extractable) and the machine's snapshot are in
IndexedDB, `stellate-atlas-peers`; Web Locks keep two tabs from being the same peer.

**Nothing written is lost without a word.** What the page must listen to:

| | When | What to do |
| --- | --- | --- |
| `write()` returns `''` | it was not made; `refused` was told | |
| `refused({ id?, reason, kind, target, place, text })` | a change of this page's will not be kept: `text-too-large`, `pending-server-full`, `forbidden`, `bad-place`, `nothing-there`, `empty`, `not-ready`, `conflict`, or the server's own words | show the reason and give the text back |
| `missed({ reasons, server })` | others wrote something that is not here: `full`, `unvouched`, `clock-skew`, `forbidden`, ... | when `server` is true, read the notes from the server again; it is told a second time when the server is back |
| `state({ what: 'unsaved' })`, then `'saved'` | the browser will not write it down | warn before the page is closed |
| `state({ what: 'full' })` | the room has 50 tabs; it is tried again every 5 s | `owed` is how many changes wait |
| `status().saved`, `.owed` | closing now loses something unless `saved`; `owed` are not with the server yet | the page asks before it closes |
| `items()[i].kept`, `.refused` | whether the server has all of it; it would not take a change to it | the server's own note is what holds |

What it does with the machine's effects: `ops.full` and `server.catchup` call `missed`; `op.conflict` tells the
author of the one that lost; `op.rejected` calls `refused`; `op.forged` with a good signature calls `missed`;
`sig.rejected` forgets what was heard of the call; `persist.save` writes the whole record, once a turn (it runs the
machine with `snapshots: false` and does not use `delta`); `presence.forged` and `rtc.slow` need nothing.

What it looks at itself, before the machine: the signature (Web Crypto answers later, and the machine asks at
once), the room, the size and number of frames, the size of a presence.

## What was checked, and what was not

| Command | What |
| --- | --- |
| `node tests/atlas-peers.test.mjs` | the machine: every order of a call between 2 peers (23 718 states, all of them); of changes among 3 only the first 12 000 states, 7 steps deep, not all; 15 faults put in and found; long random runs of 6 |
| `node tests/atlas-peers-review.mjs` | the machine: what a reader found that the checker does not model |
| `node tests/atlas-peer-link.test.mjs` | the binding: a hostile peer with real keys, and that nothing is lost in silence (the browser's part is played by the test) |
| `node tests/atlas-net.test.mjs` | the server on real TCP, signals and `op.push` included |
| `node tests/browser/run.mjs atlas-talk` | the page itself. Chromium, with a microphone and a screen it makes up: sound arrives and stops when muted, a screen arrives, a late third has both, another tab, leaving, a refused microphone, a seventh. WebKit, with a tone and a drawing in their place: talk, a screen, mute and leave |
| `node tests/browser/run.mjs atlas-peers` | two, three and four tabs in Chromium over real lines, the server cut off, a tab closed and come back; with no line possible, Chromium and WebKit |

Not checked: Firefox (not installed here); a real microphone, a real screen or a real phone; two machines, other networks,
Tailscale, STUN or TURN; six who all talk at once, and what that costs; a phone that sleeps. That one who cannot be
reached is named after 15 s is written and not tested.

Known to be weak:

- After the server starts again it does not know the keys of tabs that have left. What they wrote cannot be checked
  by a page that did not have it (`missed`, `unvouched`); once with the server it is there as a note.
- Only its author's tab gives a change to the server. If that tab never comes back, those who have it on a direct
  line see it with `kept: false`, and nobody else does.
- `can` is asked when a change comes, with the roles known then: two pages may differ over one until the server has
  decided.
- One person who edits a note on two devices at once: the server keeps what came last to it, the pages what was
  written last.
- One whose clock is more than 5 minutes ahead is not heard on direct lines; what they write goes by the server.
