// STELLATE 88: Multiuser OST Jamming Engine (ui/os/app/jam.js).
// Synchronizes song edits as tiny S88Ops over BroadcastChannel (zero-server local/multi-tab),
// serverless WebRTC DataChannels (copy/paste invite codes across the internet), or a WebSocket relay
// (tools/jam_relay.mjs). Every player runs the deterministic WASM engine locally — zero audio streaming.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, U = window.S88State.U, Doc = window.S88Doc, Host = window.S88Host;
const AA = /** @type {any} */ (A);
const COLORS = /** @type {Colour[]} */ (['amber', 'mB', 'mG', 'mO', 'mP', 'play', 'rec', 'white']);
const myId = 'p' + Math.random().toString(36).slice(2, 8);

/** @typedef {{ id: string, name: string, color: Colour, track: number, lastSeen: number }} JamPeer */
const J = {
  connected: false,
  room: 'STELLATE-1',
  mode: /** @type {'local' | 'p2p' | 'relay'} */ ('local'),
  relayUrl: 'ws://localhost:8888',
  name: 'PLAYER-' + myId.slice(1, 4).toUpperCase(),
  color: COLORS[Math.floor(Math.random() * COLORS.length)],
  seq: 0,
  opsSent: 0,
  opsRecv: 0,
  notesSent: 0,
  notesRecv: 0,
  status: 'OFFLINE',
  lastInvite: '',
  /** @type {Map<string, JamPeer>} */
  peers: new Map(),
  /** @type {{ at: number, text: string }[]} */
  log: [],
};

/** @type {BroadcastChannel | null} */ let bc = null;
/** @type {WebSocket | null} */ let ws = null;
/** @type {RTCPeerConnection | null} */ let pc = null;
/** @type {RTCDataChannel | null} */ let dc = null;
/** @type {ReturnType<typeof setInterval> | null} */ let hbTimer = null;
let applyingRemote = false;

/** @param {string} text */
function pushLog(text) {
  J.log.push({ at: Date.now(), text });
  if (J.log.length > 16) J.log.shift();
}

/** @param {any} msg */
function sendRaw(msg) {
  const payload = Object.assign({ room: J.room, from: myId, name: J.name, color: J.color, track: U.track | 0, ts: Date.now() }, msg);
  try {
    if (bc) bc.postMessage(payload);
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
    if (dc && dc.readyState === 'open') dc.send(JSON.stringify(payload));
  } catch (e) { /* transport closed */ }
}

/** @param {any} msg */
function onMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.from === myId) return;
  if (msg.room && msg.room !== J.room) return;
  // update live peer presence
  if (msg.from) {
    const existed = J.peers.has(msg.from);
    J.peers.set(msg.from, {
      id: String(msg.from),
      name: String(msg.name || 'GUEST').slice(0, 14),
      color: COLORS.includes(msg.color) ? msg.color : 'mB',
      track: Number.isInteger(msg.track) ? msg.track : 0,
      lastSeen: Date.now(),
    });
    if (!existed) pushLog((msg.name || 'GUEST') + ' joined the jam');
  }
  if (msg.t === 'bye') {
    const p = J.peers.get(msg.from);
    if (p) { J.peers.delete(msg.from); pushLog(p.name + ' left the jam'); }
    return;
  }
  if (msg.t === 'hello') {
    // greet newcomer & share presence
    sendRaw({ t: 'presence' });
    return;
  }
  if (msg.t === 'ops' && Array.isArray(msg.ops) && msg.ops.length) {
    applyingRemote = true;
    try {
      Doc.dispatch(msg.ops, { source: /** @type {any} */ ('remote'), history: false, label: S88L10n.t('ui-jam-jam-value-label', { value: String((msg.name || 'PEER')) }) });
      J.opsRecv += msg.ops.length;
    } finally {
      applyingRemote = false;
    }
    return;
  }
  if (msg.t === 'snapshot' && msg.song) {
    applyingRemote = true;
    try {
      Doc.load(msg.song, { source: 'remote' });
      pushLog(S88L10n.t('ui-jam-synced-full-song-from-value-notice', { value: String((msg.name || 'PEER')) }));
      Host.say(S88L10n.t('ui-jam-jam-synced-song-from-value-notice', { value: String((msg.name || 'PEER')) }));
    } finally {
      applyingRemote = false;
    }
    return;
  }
  if (msg.t === 'note' && typeof msg.n === 'number') {
    J.notesRecv++;
    const tr = Math.max(0, Math.min((M.song.tracks.length || 1) - 1, msg.track | 0));
    try {
      if (M.start) M.start();
      if (msg.on) { if (M.noteOn) M.noteOn(tr, msg.n, msg.v || 96); }
      else { if (M.noteOff) M.noteOff(tr, msg.n); }
    } catch (e) { /* headless */ }
    return;
  }
  if (msg.t === 'transport') {
    if (msg.playing && !A.playing()) C.exec('transport.loop');
    else if (!msg.playing && A.playing()) C.exec('transport.stop');
  }
}

// Hook S88Doc once: broadcast every local song mutation as tiny JSON ops!
// What a room has only taken to open is nobody else's, until it is kept. Then all of it goes, once.
Doc.listeners.push((why, applied, _, more) => {
  if (!J.connected || applyingRemote || why === 'remote') return;
  const ops = more?.others || applied || [];
  if (!ops.length) return;
  J.seq++;
  J.opsSent += ops.length;
  sendRaw({ t: 'ops', seq: J.seq, ops });
});

function stopTransports() {
  if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
  if (bc) { try { sendRaw({ t: 'bye' }); bc.close(); } catch (e) { /* noop */ } bc = null; }
  if (ws) { try { sendRaw({ t: 'bye' }); ws.close(); } catch (e) { /* noop */ } ws = null; }
  if (dc) { try { dc.close(); } catch (e) { /* noop */ } dc = null; }
  if (pc) { try { pc.close(); } catch (e) { /* noop */ } pc = null; }
}

function startHeartbeat() {
  if (hbTimer) clearInterval(hbTimer);
  hbTimer = setInterval(() => {
    if (!J.connected) return;
    sendRaw({ t: 'presence' });
    const cutoff = Date.now() - 12000;
    for (const [id, p] of J.peers.entries()) if (p.lastSeen < cutoff) J.peers.delete(id);
  }, 3000);
}

/** Join a Jam Room over BroadcastChannel (local) or WebSocket relay
 * @param {{ room?: string, name?: string, mode?: string, url?: string }} [opts] */
function join(opts = {}) {
  stopTransports();
  J.peers.clear();
  if (opts.room) J.room = String(opts.room).trim().toUpperCase().slice(0, 20) || 'STELLATE-1';
  if (opts.name) J.name = String(opts.name).trim().toUpperCase().slice(0, 14) || J.name;
  if (opts.url) J.relayUrl = String(opts.url).trim();
  const mode = opts.mode === 'relay' ? 'relay' : opts.mode === 'p2p' ? 'p2p' : 'local';
  J.mode = mode;
  J.connected = true;
  J.status = mode === 'local' ? S88L10n.t('ui-jam-live-local-tabs-reason') : mode === 'p2p' ? S88L10n.t('ui-jam-waiting-for-peer-reason') : S88L10n.t('ui-jam-connecting-relay-reason');

  if (mode === 'local') {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('s88.jam.' + J.room);
      bc.onmessage = ev => onMessage(ev.data);
      sendRaw({ t: 'hello' });
      pushLog(S88L10n.t('ui-jam-joined-local-room-room-open-another-notice', { room: String(J.room) }));
      Host.say(S88L10n.t('ui-jam-jam-live-room-local-multi-tab-notice', { room: String(J.room) }));
    } else {
      pushLog(S88L10n.t('ui-jam-joined-room-room-in-memory-harness-notice', { room: String(J.room) }));
    }
    startHeartbeat();
    return true;
  }

  if (mode === 'relay') {
    if (typeof WebSocket === 'undefined') {
      J.status = S88L10n.t('ui-jam-no-websocket-reason');
      Host.say(S88L10n.t('ui-jam-web-socket-is-unavailable-in-this-notice'));
      return false;
    }
    try {
      const sep = J.relayUrl.includes('?') ? '&' : '?';
      ws = new WebSocket(J.relayUrl + sep + 'room=' + encodeURIComponent(J.room));
      ws.onopen = () => {
        J.status = 'LIVE (RELAY)';
        sendRaw({ t: 'hello' });
        pushLog(S88L10n.t('ui-jam-connected-to-relay-relay-url-room-notice', { relayUrl: String(J.relayUrl), room: String(J.room) }));
        Host.say(S88L10n.t('ui-jam-jam-relay-connected-room-notice', { room: String(J.room) }));
      };
      ws.onmessage = ev => { try { onMessage(JSON.parse(String(ev.data))); } catch (e) { /* bad json */ } };
      ws.onclose = () => { if (J.connected && J.mode === 'relay') { J.status = S88L10n.t('ui-jam-relay-disconnected-reason'); pushLog(S88L10n.t('ui-jam-relay-disconnected-notice')); } };
      ws.onerror = () => { J.status = S88L10n.t('ui-jam-relay-error-reason'); pushLog(S88L10n.t('ui-jam-could-not-reach-relay-relay-url-reason', { relayUrl: String(J.relayUrl) })); };
      startHeartbeat();
      return true;
    } catch (e) {
      J.status = S88L10n.t('ui-jam-relay-error-reason');
      return false;
    }
  }
  startHeartbeat();
  return true;
}

function leave() {
  stopTransports();
  J.connected = false;
  J.peers.clear();
  J.status = 'OFFLINE';
  pushLog(S88L10n.t('ui-jam-left-jam-room-room-notice', { room: String(J.room) }));
  Host.say(S88L10n.t('ui-jam-left-jam-room-notice'));
}

/** Broadcast a live note trigger to connected peers @param {number} track @param {number} n @param {number} [v] @param {boolean} [on] */
function sendNote(track, n, v = 96, on = true) {
  if (!J.connected) return;
  J.notesSent++;
  sendRaw({ t: 'note', track, n, v, on });
}

/** Push full current song snapshot to all peers */
function syncSong() {
  if (!J.connected) { Host.say(S88L10n.t('ui-jam-join-a-jam-room-first-notice')); return false; }
  sendRaw({ t: 'snapshot', song: JSON.parse(JSON.stringify(Doc.own())) });
  pushLog(S88L10n.t('ui-jam-sent-song-snapshot-to-size-peer-notice', { size: String(J.peers.size) }));
  Host.say(S88L10n.t('ui-jam-jam-sent-full-song-to-room-notice', { room: String(J.room) }));
  return true;
}

/** Serverless WebRTC P2P offer invite generator (copy/paste across the internet, zero server!) */
async function createOffer() {
  if (typeof RTCPeerConnection === 'undefined') {
    Host.say(S88L10n.t('ui-jam-web-rtc-is-unavailable-in-this-notice'));
    return '';
  }
  stopTransports();
  J.mode = 'p2p';
  J.connected = true;
  J.status = S88L10n.t('ui-jam-creating-invite-reason');
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  dc = pc.createDataChannel('s88jam');
  wireDataChannel(dc);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitIce(pc);
  const code = btoa(JSON.stringify({ room: J.room, sdp: pc.localDescription }));
  J.lastInvite = code;
  J.status = S88L10n.t('ui-jam-invite-ready-share-code-reason');
  pushLog(S88L10n.t('ui-jam-created-p2p-invite-code-length-chars-notice', { length: String(code.length) }));
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).catch(() => {});
    Host.say(S88L10n.t('ui-jam-p2p-invite-copied-to-clipboard-send-notice'));
  } else {
    Host.say(S88L10n.t('ui-jam-p2p-invite-ready-share-it-with-notice'));
  }
  return code;
}

/** Accept either a Host's Offer (returns Answer code) or a Guest's Answer (completes P2P link)
 * @param {string} code */
async function acceptCode(code) {
  if (typeof RTCPeerConnection === 'undefined') { Host.say(S88L10n.t('ui-jam-web-rtc-unavailable-notice')); return ''; }
  let parsed = null;
  try { parsed = JSON.parse(atob(String(code || '').trim())); } catch (e) { Host.say(S88L10n.t('ui-jam-invalid-p2p-invite-code-notice')); return ''; }
  if (!parsed || !parsed.sdp) { Host.say(S88L10n.t('ui-jam-invalid-p2p-invite-code-notice')); return ''; }
  if (parsed.sdp.type === 'answer' && pc) {
    await pc.setRemoteDescription(parsed.sdp);
    J.status = S88L10n.t('ui-jam-linking-p2p-reason');
    pushLog(S88L10n.t('ui-jam-accepted-peer-answer-connecting-p2p-notice'));
    Host.say(S88L10n.t('ui-jam-jam-p2p-linking-notice'));
    return 'LINKED';
  }
  if (parsed.sdp.type === 'offer') {
    stopTransports();
    J.room = parsed.room || J.room;
    J.mode = 'p2p';
    J.connected = true;
    pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pc.ondatachannel = ev => { dc = ev.channel; wireDataChannel(dc); };
    await pc.setRemoteDescription(parsed.sdp);
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await waitIce(pc);
    const ansCode = btoa(JSON.stringify({ room: J.room, sdp: pc.localDescription }));
    J.lastInvite = ansCode;
    J.status = S88L10n.t('ui-jam-answer-ready-send-back-reason');
    pushLog(S88L10n.t('ui-jam-created-p2p-answer-code-send-back-notice'));
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ansCode).catch(() => {});
      Host.say(S88L10n.t('ui-jam-p2p-answer-copied-send-back-to-notice'));
    }
    return ansCode;
  }
  return '';
}

/** @param {RTCDataChannel} ch */
function wireDataChannel(ch) {
  ch.onopen = () => {
    J.status = 'LIVE (P2P)';
    sendRaw({ t: 'hello' });
    pushLog('P2P direct link established!');
    Host.say(S88L10n.t('ui-jam-jam-p2p-connected-notice'));
    startHeartbeat();
  };
  ch.onmessage = ev => { try { onMessage(JSON.parse(String(ev.data))); } catch (e) { /* ignore */ } };
  ch.onclose = () => { if (J.connected && J.mode === 'p2p') { J.status = S88L10n.t('ui-jam-p2p-closed-reason'); pushLog('P2P link closed'); } };
}

/** @param {RTCPeerConnection} conn */
function waitIce(conn) {
  return new Promise(resolve => {
    if (conn.iceGatheringState === 'complete') { resolve(null); return; }
    const done = () => { conn.removeEventListener('icegatheringstatechange', check); resolve(null); };
    const check = () => { if (conn.iceGatheringState === 'complete') done(); };
    conn.addEventListener('icegatheringstatechange', check);
    setTimeout(done, 1500);
  });
}

/** Start or stop playback locally and broadcast transport sync to all connected jam peers */
function syncPlay() {
  const next = !A.playing();
  if (next) C.exec('transport.loop');
  else C.exec('transport.stop');
  if (J.connected) {
    sendRaw({ t: 'transport', playing: next });
    pushLog((next ? 'Started' : 'Stopped') + ' synced playback for room ' + J.room);
    Host.say(next ? S88L10n.t('ui-jam-jam-synced-play-sent-to-room-notice') : S88L10n.t('ui-jam-jam-synced-stop-sent-to-room-notice'));
  }
  return next;
}

AA.jam = {
  state: J,
  myId,
  join,
  leave,
  syncSong,
  syncPlay,
  sendNote,
  createOffer,
  acceptCode,
  receive: onMessage, // exposed for deterministic multi-peer unit tests
  peersList: () => Array.from(J.peers.values()),
};

C.defs('studios', [
  { id: 'jam.join', args: { room: 'str?', mode: 'str?', url: 'str?' }, label: () => J.connected ? S88L10n.t('command-jam-join-label') : S88L10n.t('command-jam-join-label-2'), icon: 'pBand',
    on: () => J.connected,
    copyKeys: 't',
    when: () => true, gen: () => ({ room: 'STELLATE-1', mode: 'local' }),
    run: (c, a) => { join({ room: a.room, mode: a.mode, url: a.url }); } },
  { id: 'jam.leave', args: {}, copyKeys: 'lt', icon: 'stop',

    when: () => J.connected, whyNot: () => S88L10n.t('command-jam-leave-why-1'), gen: () => ({}),
    run: () => { leave(); } },
  { id: 'jam.sync', args: {}, copyKeys: 'lt', icon: 'check',

    when: () => J.connected, whyNot: () => S88L10n.t('command-jam-sync-why-1'), gen: () => ({}),
    run: () => { syncSong(); } },
  { id: 'jam.syncPlay', args: {}, label: () => A.playing() ? S88L10n.t('command-jam-sync-play-label') : S88L10n.t('command-jam-sync-play-label-2'), icon: 'play',
    copyKeys: 't',
    when: () => J.connected, whyNot: () => S88L10n.t('command-jam-sync-play-why-1'), gen: () => ({}),
    run: () => { syncPlay(); } },
  { id: 'jam.name', args: { value: 'str?' }, copyKeys: 'lt', icon: 'pencil',

    when: () => true, gen: () => ({ value: 'ALEX' }),
    run: (c, a) => {
      if (a.value != null && String(a.value).trim()) {
        J.name = String(a.value).trim().toUpperCase().slice(0, 14);
        if (J.connected) sendRaw({ t: 'presence' });
        Host.say(S88L10n.t('ui-jam-jam-name-name-notice', { name: String(J.name) }));
        return;
      }
      if (Host.prompt) Host.prompt({ title: S88L10n.t('ui-jam-jam-nickname-title'), text: S88L10n.t('ui-jam-your-name-in-the-jam-room-text'), value: J.name, max: 14 }, v => {
        if (v && String(v).trim()) C.exec('jam.name', { value: String(v).trim() });
      });
    } },
  { id: 'jam.offer', args: {}, copyKeys: 'lt', icon: 'link',

    when: () => true, gen: () => ({}),
    run: async () => { await createOffer(); return null; } },
  { id: 'jam.accept', args: { code: 'str?' }, copyKeys: 'lt', icon: 'import',

    when: () => true, gen: () => ({}),
    run: async (c, a) => {
      if (a.code) { await acceptCode(String(a.code)); return null; }
      if (Host.prompt) Host.prompt({ title: S88L10n.t('ui-jam-paste-p2p-code-title'), text: S88L10n.t('ui-jam-paste-a-friend-s-invite-or-text'), value: '', max: 8000 }, v => {
        if (v && String(v).trim()) acceptCode(String(v).trim());
      });
      return null;
    } },
]);
})();
