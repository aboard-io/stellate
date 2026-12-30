/** @param {import('node:http').Server} server */
export function listeningPort(server) {
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Expected a listening TCP server.');
  }
  return address.port;
}
