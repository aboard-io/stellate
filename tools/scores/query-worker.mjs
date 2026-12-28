// SPDX-License-Identifier: MIT
// Read-only SQLite query worker thread so /scores HTTP handlers never block Node's event loop.
import { parentPort, workerData } from 'node:worker_threads';
import zlib from 'node:zlib';
import { openScores } from './store.mjs';

const store = openScores(workerData.dbFile, { publicOnly: !!workerData.publicOnly });

if (parentPort) {
  parentPort.on('message', msg => {
    const { id, op, args } = msg;
    try {
      if (op === 'summary') {
        parentPort.postMessage({ id, ok: true, data: store.summary() });
      } else if (op === 'composers') {
        parentPort.postMessage({ id, ok: true, data: store.composers(args) });
      } else if (op === 'find') {
        parentPort.postMessage({ id, ok: true, data: store.find(args) });
      } else if (op === 'spl') {
        const got = store.getSpl(args.id);
        if (!got) {
          parentPort.postMessage({ id, ok: true, data: null });
        } else {
          const payload = args.acceptsGz ? got.gz : zlib.gunzipSync(got.gz);
          parentPort.postMessage({
            id,
            ok: true,
            data: { payload, credit: got.credit, key: got.key, gzipped: !!args.acceptsGz },
          });
        }
      } else {
        parentPort.postMessage({ id, ok: false, error: 'unknown op' });
      }
    } catch (err) {
      parentPort.postMessage({ id, ok: false, error: String(/** @type {any} */ (err)?.message || err) });
    }
  });
}
