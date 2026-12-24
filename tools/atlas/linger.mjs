// Saying no to someone who is still talking. TCP throws an answer away when the side that sent it closes with
// bytes it has not read: the other end gets a reset, and a reset empties what it had received and not yet read.
// So a server that refuses early answers, ends its own side, and goes on reading for a while without keeping
// anything: a bounded time and a bounded number of bytes, and then it lets go whatever the other end does.
// MIT

export const LINGER_MS = 2000;
export const LINGER_BYTES = 16 * 1024 * 1024;

/**
 * End a socket whose last words are given, and see it closed. Safe to call on one already closed.
 * @param {import('node:net').Socket} socket
 * @param {Buffer | string} [last]
 * @param {{ ms?: number, bytes?: number }} [opts]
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
  socket.on('data', part => {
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
 * Answer a request before its body is read, then drop the body as it comes. The answer is whole at once (it has
 * its length); the connection is held until the client ends, or has had its time.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {Record<string, any>} headers
 * @param {Buffer} body
 * @param {{ ms?: number, bytes?: number }} [opts]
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
  req.on('data', part => {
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
