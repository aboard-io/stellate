// Minimal RFC 6455 WebSocket framing and connection manager using only node:crypto.
// Supports masked client frames, fragmentation, ping/pong, close codes, 64 KB frame/message
// caps, and slow-reader back-pressure eviction (client reconnects and catches up by sequence).
// MIT
import crypto from 'node:crypto';
import { lingerClose, slowWatch } from './linger.mjs';

/** @typedef {import('node:stream').Duplex} Duplex */
/** One WebSocket, as the server has it. @typedef {ReturnType<typeof attachWebSocket>} WebSocketLine */

export const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const MAX_WS_BYTES = 64 * 1024;
export const DEFAULT_MAX_QUEUE_BYTES = 64 * 1024;

export const OP_CONT = 0x0;
export const OP_TEXT = 0x1;
export const OP_BIN = 0x2;
export const OP_CLOSE = 0x8;
export const OP_PING = 0x9;
export const OP_PONG = 0xa;

const utf8Fatal = new TextDecoder('utf-8', { fatal: true });

/** Compute the RFC 6455 Sec-WebSocket-Accept value from a client key. @param {string} clientKey */
export function acceptKey(clientKey) {
  return crypto
    .createHash('sha1')
    .update(String(clientKey || '').trim() + WS_GUID, 'latin1')
    .digest('base64');
}

/** Validate a client Sec-WebSocket-Key header (must decode to exactly 16 bytes). @param {unknown} raw @returns {raw is string} */
export function isValidWsKey(raw) {
  if (typeof raw !== 'string') {
    return false;
  }
  const s = raw.trim();
  if (!/^[A-Za-z0-9+/]{22}==$/.test(s)) {
    return false;
  }
  return Buffer.from(s, 'base64').length === 16;
}

/** Refuse an HTTP upgrade so that the client can read why, and let go of its socket whatever it does next.
 * @param {Duplex} socket @param {number} status @param {string} reason @param {number} [lingerMs] */
export function rejectUpgrade(socket, status, reason, lingerMs) {
  const msg = String(reason || 'Forbidden');
  const body = JSON.stringify({ error: msg });
  const head = [
    `HTTP/1.1 ${status} ${msg}`,
    'Content-Type: application/json; charset=utf-8',
    `Content-Length: ${Buffer.byteLength(body, 'utf8')}`,
    'Connection: close',
    '',
    body,
  ].join('\r\n');
  lingerClose(socket, head, { ms: lingerMs });
}

/** Write the HTTP 101 Switching Protocols response for a verified upgrade request. @param {Duplex} socket @param {string} clientKey */
export function acceptUpgrade(socket, clientKey) {
  const acc = acceptKey(clientKey);
  const head = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${acc}`,
    '',
    '',
  ].join('\r\n');
  socket.write(head);
}

/** Encode one RFC 6455 frame. Server frames are unmasked; client frames set masked=true.
 * @param {number} opcode @param {Buffer | string} payloadBuf @param {{ fin?: boolean, masked?: boolean, maskKey?: Buffer }} [opts] */
export function encodeFrame(opcode, payloadBuf, opts = {}) {
  const data = Buffer.isBuffer(payloadBuf)
    ? payloadBuf
    : Buffer.from(String(payloadBuf || ''), 'utf8');
  const fin = opts.fin === false ? 0 : 0x80;
  const masked = !!opts.masked;
  const len = data.length;

  let headLen = 2;
  if (len >= 126 && len <= 65535) {
    headLen += 2;
  } else if (len > 65535) {
    headLen += 8;
  }
  if (masked) {
    headLen += 4;
  }

  const out = Buffer.allocUnsafe(headLen + len);
  out[0] = fin | (opcode & 0x0f);
  const maskBit = masked ? 0x80 : 0;
  let off = 2;
  if (len < 126) {
    out[1] = maskBit | len;
  } else if (len <= 65535) {
    out[1] = maskBit | 126;
    out.writeUInt16BE(len, 2);
    off = 4;
  } else {
    out[1] = maskBit | 127;
    out.writeBigUInt64BE(BigInt(len), 2);
    off = 10;
  }

  if (masked) {
    const key = opts.maskKey || crypto.randomBytes(4);
    key.copy(out, off, 0, 4);
    off += 4;
    for (let i = 0; i < len; ++i) {
      out[off + i] = /** @type {number} */ (data[i]) ^ /** @type {number} */ (key[i & 3]);
    }
  } else {
    data.copy(out, off);
  }
  return out;
}

/** Build a close frame payload carrying a 2-byte status code and optional UTF-8 reason. @param {number} code */
export function closePayload(code, reason = '') {
  const rBuf = Buffer.from(String(reason).slice(0, 120), 'utf8');
  const buf = Buffer.allocUnsafe(2 + rBuf.length);
  buf.writeUInt16BE(code, 0);
  rBuf.copy(buf, 2);
  return buf;
}

/** @param {number} code */
function isValidCloseCode(code) {
  if (code < 1000 || code >= 5000) {
    return false;
  }
  if (code === 1004 || code === 1005 || code === 1006 || code === 1015) {
    return false;
  }
  if (code >= 1016 && code < 3000) {
    return false;
  }
  return true;
}

/**
 * Wrap an upgraded socket as an RFC 6455 server-side WebSocket connection.
 * Enforces client masking, fragmentation, ping/pong, close codes and 64 KB limits.
 * A reader who stopped is dropped (`slowWatch`), and comes back by sequence.
 * @param {Duplex} socket @param {Buffer | null | undefined} head
 * @param {{ maxBytes?: number, maxQueueBytes?: number, lingerMs?: number | undefined, onText?: (text: string) => void,
 *   onClose?: (code: number, reason: string) => void, onPong?: (payload: Buffer) => void, onBytes?: (bytes: number) => void }} [opts]
 */
export function attachWebSocket(socket, head, opts = {}) {
  const maxBytes = opts.maxBytes || MAX_WS_BYTES;
  const maxQueueBytes = opts.maxQueueBytes || DEFAULT_MAX_QUEUE_BYTES;
  const lingerMs = opts.lingerMs;
  const onText = typeof opts.onText === 'function' ? opts.onText : () => {};
  const onClose = typeof opts.onClose === 'function' ? opts.onClose : () => {};
  const onPong = typeof opts.onPong === 'function' ? opts.onPong : null;
  const onBytes = typeof opts.onBytes === 'function' ? opts.onBytes : null;

  /** @type {Buffer} */
  let buf = Buffer.alloc(0);
  /** @type {Buffer[] | null} */
  let fragChunks = null;
  let fragBytes = 0;
  let closed = false;
  let closeCode = 1006;
  let heard = true;
  let greeting = true;

  const slow = slowWatch({
    waiting: () => socket.writableLength,
    drop: () => close(1008, 'slow reader', true),
    most: maxQueueBytes,
  });

  /** @param {number} code */
  function finish(code, reason = '') {
    if (closed) {
      return;
    }
    slow.stop();
    closed = true;
    closeCode = code;
    buf = Buffer.alloc(0);
    fragChunks = null;
    fragBytes = 0;
    socket.off('data', onData);
    socket.off('drain', onDrain);
    socket.off('close', onSocketClose);
    socket.off('end', onSocketEnd);
    socket.off('error', onSocketError);
    // (a reset can still come after the end, and one that nobody hears would end the whole server)
    socket.on('error', () => {});
    onClose(code, reason);
  }

  /** @param {Buffer} frame @returns {boolean} */
  function sendRaw(frame) {
    if (closed || socket.destroyed) {
      return false;
    }
    if (!slow.ok()) {
      return false;
    }
    try {
      socket.write(frame);
      if (onBytes) {
        onBytes(frame.length);
      }
      return true;
    } catch {
      close(1006, 'write error', true);
      return false;
    }
  }

  /** @param {string} str */
  function sendText(str) {
    return sendRaw(encodeFrame(OP_TEXT, Buffer.from(str, 'utf8')));
  }

  /** @param {object} obj */
  function sendJson(obj) {
    return sendText(JSON.stringify(obj));
  }

  /** Send what someone missed: large, asked for, and not held against them. @param {object} obj */
  function sendCatchUp(obj) {
    const frame = encodeFrame(OP_TEXT, Buffer.from(JSON.stringify(obj), 'utf8'));
    const ok = sendRaw(frame);
    if (ok) {
      slow.allow(frame.length, greeting);
    }
    return ok;
  }

  function onDrain() {
    slow.drained();
  }

  /**
   * Ask whether the other end is still there, once in a while: true when anything at all came since the last time
   * this was asked. A count of asks and not of seconds, so a machine that slept does not find everyone gone.
   */
  function stillThere() {
    if (closed) {
      return false;
    }
    if (!heard) {
      close(1006, 'no answer', true);
      return false;
    }
    heard = false;
    ping('ka');
    return !closed;
  }

  /** @param {Buffer | string} [payload] */
  function ping(payload = '') {
    const p = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
    return sendRaw(encodeFrame(OP_PING, p.subarray(0, 125)));
  }

  /**
   * Close, telling the other end why. `now` lets go at once, for one who reads nothing: there is no use in waiting
   * to tell them. Otherwise the socket lingers a bounded time so that the close frame can be read.
   */
  function close(code = 1000, reason = '', now = false) {
    if (closed) {
      return;
    }
    finish(code, reason);
    if (now) {
      socket.destroy();
      return;
    }
    lingerClose(socket, encodeFrame(OP_CLOSE, closePayload(code, reason)), { ms: lingerMs });
  }

  /** @param {number} opcode @param {Buffer} payload */
  function handleControl(opcode, payload) {
    if (opcode === OP_PING) {
      sendRaw(encodeFrame(OP_PONG, payload));
      return;
    }
    if (opcode === OP_PONG) {
      if (onPong) {
        onPong(payload);
      }
      return;
    }
    if (opcode === OP_CLOSE) {
      let code = 1000;
      let reason = '';
      if (payload.length === 1) {
        return close(1002, 'bad close frame');
      }
      if (payload.length >= 2) {
        code = payload.readUInt16BE(0);
        if (!isValidCloseCode(code)) {
          return close(1002, 'invalid close code');
        }
        if (payload.length > 2) {
          try {
            reason = utf8Fatal.decode(payload.subarray(2));
          } catch {
            return close(1007, 'invalid utf-8');
          }
        }
      }
      close(code, reason);
    }
  }

  /** @param {Buffer} rawBuf */
  function deliverText(rawBuf) {
    /** @type {string} */
    let text;
    try {
      text = utf8Fatal.decode(rawBuf);
    } catch {
      return close(1007, 'invalid utf-8');
    }
    onText(text);
  }

  function processBuffer() {
    while (!closed && buf.length >= 2) {
      const b0 = buf.readUInt8(0);
      const b1 = buf.readUInt8(1);
      const fin = (b0 & 0x80) !== 0;
      const rsv = b0 & 0x70;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;

      if (rsv !== 0) {
        return close(1002, 'non-zero rsv');
      }
      if (!masked) {
        // RFC 6455 §5.1: every client-to-server frame MUST be masked.
        return close(1002, 'client frame must be masked');
      }

      const isControl = (opcode & 0x08) !== 0;
      if (isControl && !fin) {
        return close(1002, 'fragmented control frame');
      }
      if (opcode !== OP_CONT && opcode !== OP_TEXT && opcode !== OP_BIN
        && opcode !== OP_CLOSE && opcode !== OP_PING && opcode !== OP_PONG) {
        return close(1002, 'unknown opcode');
      }

      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (buf.length < 4) {
          return;
        }
        len = buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (buf.length < 10) {
          return;
        }
        // Reject frames with MSB set or length beyond 64 KB immediately before reading payload.
        if ((buf.readUInt8(2) & 0x80) !== 0) {
          return close(1002, 'invalid 64-bit length');
        }
        const bigLen = buf.readBigUInt64BE(2);
        if (bigLen > BigInt(maxBytes)) {
          return close(1009, 'frame too large');
        }
        len = Number(bigLen);
        off = 10;
      }

      if (isControl && len > 125) {
        return close(1002, 'control frame too large');
      }
      if (len > maxBytes) {
        return close(1009, 'frame too large');
      }
      if (buf.length < off + 4 + len) {
        return;
      }

      const mask = buf.subarray(off, off + 4);
      const payload = Buffer.allocUnsafe(len);
      const dataStart = off + 4;
      for (let i = 0; i < len; ++i) {
        payload[i] = /** @type {number} */ (buf[dataStart + i]) ^ /** @type {number} */ (mask[i & 3]);
      }
      buf = buf.subarray(dataStart + len);

      if (isControl) {
        handleControl(opcode, payload);
        continue;
      }

      if (opcode === OP_BIN) {
        return close(1003, 'text frames only');
      }

      if (opcode === OP_TEXT) {
        if (fragChunks !== null) {
          return close(1002, 'interleaved data frame');
        }
        if (fin) {
          deliverText(payload);
        } else {
          fragChunks = [payload];
          fragBytes = payload.length;
        }
      } else if (opcode === OP_CONT) {
        if (fragChunks === null) {
          return close(1002, 'unexpected continuation');
        }
        fragBytes += payload.length;
        if (fragBytes > maxBytes) {
          return close(1009, 'message too large');
        }
        fragChunks.push(payload);
        if (fin) {
          const full = Buffer.concat(fragChunks, fragBytes);
          fragChunks = null;
          fragBytes = 0;
          deliverText(full);
        }
      }
    }
  }

  /** @param {Buffer} chunk */
  function onData(chunk) {
    if (closed) {
      return;
    }
    heard = true;
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    // What is left after this is part of one frame, and a frame that says it is over `maxBytes` has been refused.
    processBuffer();
  }

  function onSocketClose() {
    finish(closeCode, 'closed');
  }

  // The other end has said its last with no close frame. Node keeps this side open (an HTTP server's sockets may
  // be half open), and a connection nobody will use again would be held for good.
  function onSocketEnd() {
    finish(closeCode, 'end');
    lingerClose(socket, undefined, { ms: lingerMs });
  }

  function onSocketError() {
    finish(1006, 'error');
  }

  socket.on('data', onData);
  socket.on('drain', onDrain);
  socket.on('close', onSocketClose);
  socket.on('end', onSocketEnd);
  socket.on('error', onSocketError);

  return {
    socket,
    sendText,
    sendJson,
    sendCatchUp,
    ping,
    stillThere,
    close,
    // What came in the same segment as the upgrade: read when the owner is ready for it, not before this returns.
    readHead() {
      greeting = false;
      if (head && head.length) {
        onData(head);
      }
    },
    get closed() {
      return closed;
    },
  };
}
