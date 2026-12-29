// SPDX-License-Identifier: MIT
import { duplexPair } from 'node:stream';
import { once } from 'node:events';

// Sandboxed test runners can deny loopback sockets. Keep both HTTP parsers,
// the real request handler and worker, replacing only the underlying socket.
const local = new Map();

export async function listen(server) {
  try {
    const ready = once(server,'listening');
    server.listen(0,'127.0.0.1');
    await ready;
    return 'http://127.0.0.1:' + server.address().port;
  } catch (err) {
    if (err.code !== 'EPERM') throw err;
    const host = 'test-' + local.size + '.invalid';
    local.set(host,server);
    server.once('close',()=>local.delete(host));
    return 'http://' + host;
  }
}

export function connection(url) {
  const server = local.get(url.hostname);
  if (!server) return { agent: false };
  return { createConnection() {
    const [client, peer] = duplexPair();
    peer.remoteAddress = '127.0.0.1';
    server.emit('connection',peer);
    return client;
  }};
}
