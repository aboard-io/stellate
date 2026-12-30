// Saying no to someone who is still talking. TCP throws an answer away when the side that sent it closes
// with bytes it has not read: the other end gets a reset, and a reset empties what it had received and not
// yet read.
// So a server that refuses early answers, ends its own side, and goes on reading for a while without keeping
// anything: a bounded time and a bounded number of bytes, and then it lets go whatever the other end does.
//
// And knowing who has stopped listening (`slowWatch`), which is not the same as who has much on the way to
// them.
// MIT

export const LINGER_MS = 2000;
export const LINGER_BYTES = 16 * 1024 * 1024;

/**
 * End a socket whose last words are given, and see it closed. Safe to call on one already closed.
 * @param {import('node:stream').Duplex} socket
 * @param {Buffer | string} [last]
 * @param {{ ms?: number | undefined, bytes?: number }} [opts]
 */
export function lingerClose(socket, last, opts = {}) {
  // (a reset can still come, and one that nobody hears would end the whole server)
  socket.on('error', () => {});
  if (socket.destroyed) {
    return;
  }
  const ms = opts.ms ?? LINGER_MS;
  const most = opts.bytes ?? LINGER_BYTES;
  let read = 0;
  const timer = setTimeout(() => socket.destroy(), ms);
  timer.unref();
  socket.once('close', () => clearTimeout(timer));
  socket.on('data', (/** @type {Buffer} */ part) => {
    read += part.length;
    if (read > most) {
      socket.destroy();
    }
  });
  socket.resume();
  if (socket.writableEnded) {
    return;
  }
  if (last === undefined) {
    socket.end();
  } else {
    socket.end(last);
  }
}

/**
 * Answer a request before its body is read, then drop the body as it comes. The answer is whole at once (it
 * has its length); the connection is held until the client ends, or has had its time.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {import('node:http').OutgoingHttpHeaders} headers
 * @param {Buffer} body
 * @param {{ ms?: number | undefined, bytes?: number }} [opts]
 */
export function refuseBody(req, res, status, headers, body, opts = {}) {
  if (res.destroyed || res.writableEnded || res.headersSent) {
    req.destroy();
    return;
  }
  const most = opts.bytes ?? LINGER_BYTES;
  let read = 0;
  let over = false;
  const finish = () => {
    if (over) {
      return;
    }
    over = true;
    clearTimeout(timer);
    res.end();
  };
  const cut = () => {
    if (!over) {
      over = true;
      clearTimeout(timer);
      req.destroy();
    }
  };
  const timer = setTimeout(cut, opts.ms ?? LINGER_MS);
  timer.unref();
  res.writeHead(status, { ...headers, 'Content-Length': body.length, Connection: 'close' });
  res.write(body);
  req.on('data', (/** @type {Buffer} */ part) => {
    read += part.length;
    if (read > most) {
      cut();
    }
  });
  req.once('end', finish);
  req.once('error', cut);
  res.once('close', cut);
  req.resume();
}

export const SLOW_MS = 2000;
export const MOST_AT_ONCE = 2 * 1024 * 1024;

/**
 * Keep count of what waits in this process for one reader, and let go of one who has stopped.
 *
 * What the kernel holds beyond this cannot be known, and costs this process nothing. A server that says two
 * thousand things in one turn has them all waiting, whoever reads: a socket is not written until the turn is
 * over. So more than `most` is slow only when it is still more after `SLOW_MS`; more than `MOST_AT_ONCE` is
 * too much at any time.
 * A catch-up is not counted until it has gone: it is as large as what was missed, and dropping someone for
 * being sent it would have them come back and be sent it again, for good.
 * @param {{ waiting: () => number, drop: () => void, most: number, ms?: number }} opts
 */
export function slowWatch({ waiting, drop, most, ms = SLOW_MS }) {
  const hard = Math.max(MOST_AT_ONCE, most);
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  let catchUp = 0;
  return {
    /** Asked before each write: whether there is still someone to write to. */
    ok() {
      const n = waiting() - catchUp;
      if (n > hard) {
        this.stop();
        drop();
        return false;
      }
      if (n > most && !timer) {
        timer = setTimeout(() => {
          timer = null;
          if (waiting() - catchUp > most) {
            drop();
          }
        }, ms);
        timer.unref();
      }
      return true;
    },
    /** A catch-up was written: one at a time but for the greeting, or asking again would fill the memory. @param {number} bytes */
    allow(bytes, greeting = false) {
      if (waiting() > 0 && (greeting || !catchUp)) {
        catchUp += bytes;
      }
    },
    /** All of it has gone. */
    drained() {
      catchUp = 0;
    },
    stop() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
