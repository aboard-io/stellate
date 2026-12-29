// The score library alone, for the public site: node tools/scores/serve.mjs PORT DB. It listens on this machine only, and
// nginx passes /scores to it (ops/exe/nginx-releases.conf). Scores by living composers are never listed or opened.
import http from 'node:http';
import { scoreKeeper } from './store.mjs';

const [port, db] = process.argv.slice(2);
if (!port || !db) throw new Error('node tools/scores/serve.mjs PORT DB');
const scores = scoreKeeper({ db, publicOnly: true });
const server = http.createServer(async (q, r) => {
  if (await scores(q, r)) return;
  r.writeHead(404);
  r.end();
});
server.listen(Number(port), '127.0.0.1');
const stop = () => { scores.close(); server.close(); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
