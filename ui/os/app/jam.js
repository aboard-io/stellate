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

const wire = window.S88JamWire;
/** @type {Map<string,JamSequence>} */
const seen = new Map();
let session = Date.now();
/** @param {string} text */
const fits = text => text.length <= wire.bytes && new TextEncoder().encode(text).length <= wire.bytes;

/** @param {Omit<JamMessage,'from'>} msg */
function sendRaw(msg) {
  const payload = { room:J.room, from:myId, name:J.name, color:J.color, track:U.track | 0,
    ts:Date.now(), session, seq:++J.seq, ...msg };
  try {
    if (msg.ops && msg.ops.length > wire.ops) return false;
    const text = JSON.stringify(payload);
    if (!fits(text)) return false;
    if (bc) bc.postMessage(payload);
    if (ws && ws.readyState === 1) ws.send(text);
    if (dc && dc.readyState === 'open') dc.send(text);
    return true;
  } catch { return false; }
}

/** Bound text before parsing it. Local tabs deliver objects instead.
 * @param {unknown} data */
function onMessage(data) {
  try {
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    if (fits(text)) receive(JSON.parse(text));
  } catch { pushLog('Invalid Jam message'); }
}

/** @param {JamMessage} msg */
function receive(msg) {
  if (!msg || msg.from === myId || msg.room && msg.room !== J.room || !wire.admit(msg,seen)) return;
  // update live peer presence
  if (msg.from) {
    const existed = J.peers.has(msg.from);
    J.peers.set(msg.from, {
      id: String(msg.from),
      name: String(msg.name || 'GUEST').slice(0, 14),
      color: msg.color && COLORS.includes(msg.color) ? msg.color : 'mB',
      track: msg.track !== undefined && Number.isInteger(msg.track) ? msg.track : 0,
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
  // Explicit Sync is a root edit. It gets no special load privileges.
  const ops = msg.t === 'snapshot' && msg.song ? [window.S88Ops.set([],msg.song)] : msg.t === 'ops' && msg.ops;
  if (Array.isArray(ops) && ops.length) {
    applyingRemote = true;
    try {
      if (Doc.receive(ops, 'JAM ' + (msg.name || 'PEER'))) {
        J.opsRecv += ops.length;
        if (msg.t === 'snapshot') Host.say('JAM: Synced song from ' + (msg.name || 'PEER'));
      }
    } catch { pushLog('Invalid Jam edit'); }
    finally { applyingRemote = false; }
    return;
  }
  if (msg.t === 'note' && typeof msg.n === 'number') {
    J.notesRecv++;
    const tr = Math.max(0, Math.min((M.song.tracks.length || 1) - 1, (msg.track ?? 0) | 0));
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

function recordingNotice() {
  Host.say('Jam cannot send sampler recordings. Share a disk PNG or SFZ zip.');
}
// Hook S88Doc once: broadcast every local song mutation as tiny JSON ops!
// What a room has only taken to open is nobody else's, until it is kept. Then all of it goes, once.
Doc.listeners.push((why, applied, _, more) => {
  if (!J.connected || applyingRemote || why === 'remote') return;
  const changes = more?.others || applied || [];
  // The room has no local sample bank. Keep the affected map here,
  // including edits to its rows, while sending independent tracks.
  const ops=changes.filter(op=>{
    const sampler=op.path.indexOf('sampler');
    // A field change depends on its map even when the value is a number.
    if (sampler>=0) return !window.S88L.hasMappedSamples(window.S88Ops.get(M.song,op.path.slice(0,sampler)));
    if (op.path.length && op.path[0]!=='tracks') return true;
    if (op.path.at(-1)==='sample') return !window.S88L.hasMappedSamples(window.S88Ops.get(M.song,op.path.slice(0,-1)));
    if (op.path.at(-1)==='units') return !window.S88L.hasMappedSamples({units:window.S88Ops.get(M.song,op.path)});
    return op.op==='move' || !window.S88L.hasMappedSamples(op.op==='set'?op.value:op.items);
  });
  if (ops.length<changes.length) recordingNotice();
  if (!ops.length) return;
  if (sendRaw({ t: 'ops', ops })) J.opsSent += ops.length;
  else Host.say('JAM: Could not send edit (1 MiB or 1024 ops maximum)');
});

function stopTransports() {
  if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
  if (bc) { try { sendRaw({ t: 'bye' }); bc.close(); } catch (e) { /* noop */ } bc = null; }
  if (ws) { try { sendRaw({ t: 'bye' }); ws.close(); } catch (e) { /* noop */ } ws = null; }
  if (dc) { try { dc.close(); } catch (e) { /* noop */ } dc = null; }
  if (pc) { try { pc.close(); } catch (e) { /* noop */ } pc = null; }
  session = Math.max(Date.now(),session+1);
  J.seq = 0;
  seen.clear();
}

function startHeartbeat() {
  if (hbTimer) clearInterval(hbTimer);
  hbTimer = setInterval(() => {
    if (!J.connected) return;
    sendRaw({ t: 'presence' });
    const cutoff = Date.now() - 12000;
    for (const [id, p] of J.peers.entries()) if (p.lastSeen < cutoff) { J.peers.delete(id); seen.delete(id); }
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
  J.status = mode === 'local' ? 'LIVE (LOCAL TABS)' : mode === 'p2p' ? 'WAITING FOR PEER' : 'CONNECTING RELAY...';

  if (mode === 'local') {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('s88.jam.' + J.room);
      bc.onmessage = ev => onMessage(ev.data);
      sendRaw({ t: 'hello' });
      pushLog('Joined local room ' + J.room + ' (open another tab to jam!)');
      Host.say('JAM LIVE: ' + J.room + ' (local multi-tab sync active)');
    } else {
      pushLog('Joined room ' + J.room + ' (in-memory harness mode)');
    }
    startHeartbeat();
    return true;
  }

  if (mode === 'relay') {
    if (typeof WebSocket === 'undefined') {
      J.status = 'NO WEBSOCKET';
      Host.say('WebSocket is unavailable in this environment');
      return false;
    }
    try {
      const sep = J.relayUrl.includes('?') ? '&' : '?';
      ws = new WebSocket(J.relayUrl + sep + 'room=' + encodeURIComponent(J.room));
      ws.onopen = () => {
        J.status = 'LIVE (RELAY)';
        sendRaw({ t: 'hello' });
        pushLog('Connected to relay ' + J.relayUrl + ' (' + J.room + ')');
        Host.say('JAM RELAY CONNECTED: ' + J.room);
      };
      ws.onmessage = ev => onMessage(ev.data);
      ws.onclose = () => { if (J.connected && J.mode === 'relay') { J.status = 'RELAY DISCONNECTED'; pushLog('Relay disconnected'); } };
      ws.onerror = () => { J.status = 'RELAY ERROR'; pushLog('Could not reach relay ' + J.relayUrl); };
      startHeartbeat();
      return true;
    } catch (e) {
      J.status = 'RELAY ERROR';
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
  pushLog('Left jam room ' + J.room);
  Host.say('Left Jam Room');
}

/** Broadcast a live note trigger to connected peers @param {number} track @param {number} n @param {number} [v] @param {boolean} [on] */
function sendNote(track, n, v = 96, on = true) {
  if (!J.connected) return;
  J.notesSent++;
  sendRaw({ t: 'note', track, n, v, on });
}

/** Push full current song snapshot to all peers */
function syncSong() {
  if (!J.connected) { Host.say('Join a Jam Room first'); return false; }
  const song=Doc.own();
  if (window.S88L.hasMappedSamples(song)) { recordingNotice(); return false; }
  if (!sendRaw({ t:'snapshot', song })) {
    Host.say('JAM: Could not send song (1 MiB maximum)');
    return false;
  }
  pushLog('Sent song snapshot to ' + J.peers.size + ' peer(s)');
  Host.say('JAM: Sent full song to room ' + J.room);
  return true;
}

/** Serverless WebRTC P2P offer invite generator (copy/paste across the internet, zero server!) */
async function createOffer() {
  if (typeof RTCPeerConnection === 'undefined') {
    Host.say('WebRTC is unavailable in this browser');
    return '';
  }
  stopTransports();
  J.mode = 'p2p';
  J.connected = true;
  J.status = 'CREATING INVITE...';
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  dc = pc.createDataChannel('s88jam');
  wireDataChannel(dc);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitIce(pc);
  const code = btoa(JSON.stringify({ room: J.room, sdp: pc.localDescription }));
  J.lastInvite = code;
  J.status = 'INVITE READY (SHARE CODE)';
  pushLog('Created P2P invite code (' + code.length + ' chars)');
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).catch(() => {});
    Host.say('P2P invite copied to clipboard! Send to your friend.');
  } else {
    Host.say('P2P invite ready — share it with your friend');
  }
  return code;
}

/** Accept either a Host's Offer (returns Answer code) or a Guest's Answer (completes P2P link)
 * @param {string} code */
async function acceptCode(code) {
  if (typeof RTCPeerConnection === 'undefined') { Host.say('WebRTC unavailable'); return ''; }
  let parsed = null;
  try { parsed = JSON.parse(atob(String(code || '').trim())); } catch (e) { Host.say('Invalid P2P invite code'); return ''; }
  if (!parsed || !parsed.sdp) { Host.say('Invalid P2P invite code'); return ''; }
  if (parsed.sdp.type === 'answer' && pc) {
    await pc.setRemoteDescription(parsed.sdp);
    J.status = 'LINKING P2P...';
    pushLog('Accepted peer answer — connecting P2P');
    Host.say('JAM P2P linking...');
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
    J.status = 'ANSWER READY (SEND BACK)';
    pushLog('Created P2P answer code — send back to host');
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ansCode).catch(() => {});
      Host.say('P2P answer copied! Send back to the host to connect.');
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
    Host.say('JAM P2P CONNECTED!');
    startHeartbeat();
  };
  ch.onmessage = ev => onMessage(ev.data);
  ch.onclose = () => { if (J.connected && J.mode === 'p2p') { J.status = 'P2P CLOSED'; pushLog('P2P link closed'); } };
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
    Host.say(next ? 'JAM: Synced PLAY sent to room' : 'JAM: Synced STOP sent to room');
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
  { id: 'jam.join', args: { room: 'str?', mode: 'str?', url: 'str?' }, label: () => J.connected ? 'REJOIN JAM' : 'START JAM', icon: 'pBand',
    on: () => J.connected,
    tip: 'Start or join a live multiuser OST jam room',
    when: () => true, gen: () => ({ room: 'STELLATE-1', mode: 'local' }),
    run: (c, a) => { join({ room: a.room, mode: a.mode, url: a.url }); } },
  { id: 'jam.leave', args: {}, label: 'LEAVE JAM', icon: 'stop',
    tip: 'Disconnect from the current multiuser jam room',
    when: () => J.connected, whyNot: () => 'Not connected to a jam room', gen: () => ({}),
    run: () => { leave(); } },
  { id: 'jam.sync', args: {}, label: 'SYNC SONG', icon: 'check',
    tip: 'Send your current song snapshot to everyone in the jam room',
    when: () => J.connected, whyNot: () => 'Join a jam room first', gen: () => ({}),
    run: () => { syncSong(); } },
  { id: 'jam.syncPlay', args: {}, label: () => A.playing() ? 'SYNC STOP' : 'SYNC PLAY', icon: 'play',
    tip: 'Toggle playback and broadcast Play or Stop to every peer in the room',
    when: () => J.connected, whyNot: () => 'Join a jam room first', gen: () => ({}),
    run: () => { syncPlay(); } },
  { id: 'jam.name', args: { value: 'str?' }, label: 'SET NAME', icon: 'pencil',
    tip: 'Set your musician nickname shown to other players in the jam',
    when: () => true, gen: () => ({ value: 'ALEX' }),
    run: (c, a) => {
      if (a.value != null && String(a.value).trim()) {
        J.name = String(a.value).trim().toUpperCase().slice(0, 14);
        if (J.connected) sendRaw({ t: 'presence' });
        Host.say('JAM NAME: ' + J.name);
        return;
      }
      if (Host.prompt) Host.prompt({ title: 'JAM NICKNAME', text: 'Your name in the jam room:', value: J.name, max: 14 }, v => {
        if (v && String(v).trim()) C.exec('jam.name', { value: String(v).trim() });
      });
    } },
  { id: 'jam.offer', outside: 'it speaks to another player', args: {}, label: 'P2P INVITE', icon: 'link',
    tip: 'Create a serverless WebRTC invite code to jam across the internet',
    when: () => true, gen: () => ({}),
    run: async () => { await createOffer(); return null; } },
  { id: 'jam.accept', outside: 'it asks a person', args: { code: 'str?' }, label: 'PASTE INVITE', icon: 'import',
    tip: 'Paste a peer P2P invite or answer code to link directly',
    when: () => true, gen: () => ({}),
    run: async (c, a) => {
      if (a.code) { await acceptCode(String(a.code)); return null; }
      if (Host.prompt) Host.prompt({ title: 'PASTE P2P CODE', text: 'Paste a friend\'s invite or answer code:', value: '', max: 8000 }, v => {
        if (v && String(v).trim()) acceptCode(String(v).trim());
      });
      return null;
    } },
]);
})();
