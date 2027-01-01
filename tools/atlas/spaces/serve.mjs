// ANY SPACE ON A PAGE (docs/ZUI-SPACES.md): the map of ui/atlas.html over a space that is not this
// repository, on this machine alone.
//   node tools/atlas/spaces/serve.mjs repo --root <a clone>
//   node tools/atlas/spaces/serve.mjs html5 [--cache <dir>] [--source <toc.html>]
//   node tools/atlas/spaces/serve.mjs religions --zim <file.zim> --from <the folder of gather.mjs>
//   node tools/atlas/spaces/serve.mjs time --zim <file.zim> --from <the folder of gather.mjs>
// It serves the page and the space from one address, as tools/serve.mjs does for this repository. What it
// shows is untrusted and is only read:
// nothing in it is run, and notes made on it are kept in memory unless --data says where. MIT
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildIndex } from '../index.mjs';
import { createAtlas } from '../server.mjs';
/** @import { buildLinks } from '../links.mjs' */
import { gather } from './gather.mjs';
import { html5 } from './html5.mjs';
import { religions } from './religions.mjs';
import { time } from './time.mjs';
import { openZim } from './zim.mjs';

const UI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../ui');
const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.json': 'application/json',
});

/** a space, with what its page may ask besides what every space can. page: the one a visitor is sent to
 * @typedef {import('../index.mjs').Index & { links?: ReturnType<typeof import('./tree.mjs').indexTree>['links'], page?: string,
 *   routes?: Record<string, (what: string, q: URLSearchParams) => unknown> }} Space */

/** @type {Record<string, { says: string, make: (o: Record<string, string>) => Promise<Space> }>} */
export const SPACES = {
  repo: { says: '--root <a clone>', make: async o => {
    const index = await buildIndex(need(o, 'root'));
    return Object.assign(index, { about: { title: path.basename(path.resolve(need(o, 'root'))) } });
  } },
  html5: { says: '[--source <toc.html>] [--cache <dir>]',
    make: async o => html5({
      ...(o['source'] ? { source: o['source'] } : {}),
      ...(o['cache'] ? { cache: o['cache'] } : {}),
    }) },
  religions: { says: '--zim <file.zim> --from <the folder of gather.mjs>',
    make: async o => religions({ from: await gathered(o), zim: openZim(need(o, 'zim')) }) },
  time: { says: '--zim <file.zim> --from <the folder of gather.mjs>',
    make: async o => time({ from: await gathered(o), zim: openZim(need(o, 'zim')) }) },
};

/** the folder that a ZIM file was gathered to: it is read through the first time, which takes some minutes
 * @param {Record<string, string>} o */
async function gathered(o) {
  const dir = o['from'] || need(o, 'zim') + '.gathered';
  if (!fs.existsSync(path.join(dir, 'about.json'))) {
    console.log('reading every article once, into ' + dir);
    console.log(await gather(need(o, 'zim'), dir));
  }
  return dir;
}

/** @param {Record<string, string>} o @param {string} k */
function need(o, k) {
  const v = o[k];
  if (!v) throw Error('it needs --' + k);
  return v;
}

/** A server of a page and a space. page: the page a visitor to / is sent to
 * @param {Space} index @param {{ port?: number | undefined, data?: string | undefined, page?: string | undefined }} [o] */
export async function serveSpace(index, o = {}) {
  const rawLinks = index.links;
  /** @type {ReturnType<typeof buildLinks> | undefined} */
  const links = rawLinks ? {
    rev: rawLinks.rev,
    buildMs: 0,
    minCertainty: 1,
    all: rawLinks.all,
    forNode: rawLinks.forNode,
    between: rawLinks.between,
    updateFile: () => ({ changed: false, ms: 0, rev: rawLinks.rev }),
    stats: () => ({ nodes: 0, edges: rawLinks.count, dropped: 0, byKind: {} }),
  } : undefined;
  const own = createAtlas({ index, links, watch: false, watchWorktrees: false, memory: !o.data,
    persist: !!o.data, dataDir: o.data });
  const server = http.createServer((q, r) => {
    const { pathname, searchParams } = new URL(q.url || '/', 'http://x');
    if (pathname.startsWith('/atlas/')) {
      own.atlas(q, r);
      return;
    }
    // (what a space can be asked besides what every space can)
    for (const [at, answer] of Object.entries(index.routes || {})) if (pathname.startsWith(at)) {
      const got = answer(pathname.slice(at.length), searchParams);
      const small = /\bgzip\b/.test(String(q.headers['accept-encoding'] || ''));
      r.writeHead(got ? 200 : 404,
        { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache',
        ...(small ? { 'Content-Encoding': 'gzip' } : {}) });
      const body = got ? JSON.stringify(got) : '';
      r.end(small ? gzipSync(body) : body);
      return;
    }
    if (pathname === '/') {
      r.writeHead(302, { Location: o.page || '/atlas.html' }).end();
      return;
    }
    let f = '';
    try { f = path.join(UI, path.normalize(decodeURIComponent(pathname)));
      } catch { /* it is not an address */ }
    if (!f.startsWith(UI + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
      r.writeHead(404).end();
      return;
    }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream',
      'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(r);
  });
  server.on('upgrade', (q, socket, head) => own.live.handleUpgrade(q, socket, head));
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(o.port ?? 8098, '127.0.0.1', () => done(null));
  });
  const at = server.address(), url = `http://127.0.0.1:${at && typeof at === 'object' ? at.port : 0}/`;
  return { url, index, close: async () => { own.close(); server.closeAllConnections();
    await new Promise(done => server.close(() => done(null))); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , name = '', ...rest] = process.argv, o = /** @type {Record<string, string>} */ ({});
  for (let i = 0; i < rest.length; i += 2) o[(rest[i] ?? '').replace(/^--/, '')] = rest[i + 1] ?? '';
  const space = SPACES[name];
  if (!space) {
    console.log('which space? ' + Object.entries(SPACES).map(([k, s]) => `${k} ${s.says}`).join(', or '));
    process.exit(2);
  }
  const index = await space.make(o),
    s = await serveSpace(index,
    { port: o['port'] ? Number(o['port']) : undefined, data: o['data'], page: index.page });
  console.log(`${name}: ${s.url} (${index.nodes.size.toLocaleString('en')} things, ${index.chunks.size.toLocaleString('en')} chunks, ${Math.round(index.buildMs)} ms)`);
  process.on('SIGINT', () => s.close().then(() => process.exit(0)));
}
