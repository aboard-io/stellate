#!/usr/bin/env node
// Minimal zero-dependency WebSocket room relay for Stellate 88 Multiuser OST Jamming.
// Run: node tools/jam_relay.mjs [port]   (default port: 8888)
// Every client connects to ws://<host>:8888/?room=STELLATE-1 and broadcasts tiny S88Ops & note messages.
import http from 'node:http';
import crypto from 'node:crypto';
import wire from '../ui/os/app/jam-wire.js';

const PORT = Number(process.argv[2] || process.env.PORT || 8888);
/** @type {Map<string, Set<import('node:stream').Duplex>>} */
const rooms = new Map();

/** Encode a UTF-8 WebSocket text frame @param {string} text */
function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  if (len < 126) return Buffer.concat([Buffer.from([0x81, len]), payload]);
  if (len < 65536) {
    const hdr = Buffer.alloc(4);
    hdr[0] = 0x81; hdr[1] = 126; hdr.writeUInt16BE(len, 2);
    return Buffer.concat([hdr, payload]);
  }
  const hdr = Buffer.alloc(10);
  hdr[0] = 0x81; hdr[1] = 127; hdr.writeBigUInt64BE(BigInt(len), 2);
  return Buffer.concat([hdr, payload]);
}

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Stellate 88 Jam Relay active. Connect via WebSocket: ws://localhost:' + PORT + '/?room=STELLATE-1\n');
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  const url = new URL(req.url || '/', 'http://localhost');
  const room = (url.searchParams.get('room') || 'STELLATE-1').toUpperCase().slice(0, 24);
  let set = rooms.get(room);
  if (!set) rooms.set(room,set = new Set());
  set.add(socket);
  socket.on('data',receiver(frame=>{
    for (const peer of set) if (peer !== socket && !peer.destroyed) peer.write(frame);
  },()=>socket.destroy(),()=>socket.end()));
  const cleanup = () => { set.delete(socket); if (!set.size) rooms.delete(room); };
  socket.on('close', cleanup);
  socket.on('error', cleanup);
});

// One parser per connection. Reject a declared oversize frame as soon
// as its header arrives, before buffering its body.
/** @param {(frame:Buffer)=>void} forward @param {()=>void} reject @param {()=>void} close */
export function receiver(forward,reject,close) {
  const seen = new Map();
  let buf = Buffer.alloc(0);
  return (/** @type {Buffer} */ chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const first = buf.readUInt8(0), second = buf.readUInt8(1);
      const opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let len = second & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = buf.readUInt32BE(2) ? Infinity : buf.readUInt32BE(6); off = 10; }
      if (len > wire.bytes || !(first & 0x80)) { reject(); return; }
      const maskLen = masked ? 4 : 0;
      if (buf.length < off + maskLen + len) return;
      const mask = masked ? buf.subarray(off, off + 4) : null;
      const data = Buffer.from(buf.subarray(off + maskLen, off + maskLen + len));
      buf = buf.subarray(off + maskLen + len);
      if (mask) for (let i = 0; i < data.length; ++i) data[i] = data.readUInt8(i) ^ mask.readUInt8(i & 3);
      if (opcode === 0x8) { close(); return; }
      if (opcode === 0x1) {
        const text = data.toString('utf8');
        try { if (!wire.admit(JSON.parse(text),seen)) continue; }
        catch { continue; }
        forward(encodeFrame(text));
      }
    }
  };
}

if (process.argv[1] === import.meta.filename)
  server.listen(PORT, undefined, () => console.log('Stellate 88 Jam Relay listening on ws://localhost:' + PORT));
