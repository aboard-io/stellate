// Export Atlas threads and import JSON lines. Uses the same local server settings as say.mjs. MIT
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import * as People from '../../ui/lib/atlas/people-view.js';
import { buildIndex } from './index.mjs';
import { createLive, MAX_HTTP_BYTES } from './live.mjs';

const usage = 'Expected export [--open] [--on ID] [--json] or answer FILE (use - for stdin)';

async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { open: { type: 'boolean' }, on: { type: 'string' }, json: { type: 'boolean' } }
  });
  const [command, file] = positionals;
  let answers;
  if (command === 'answer' && positionals.length === 2 && !Object.keys(values).length) {
    answers = fs.readFileSync(file === '-' ? 0 : file, 'utf8');
    if (Buffer.byteLength(JSON.stringify({ answers })) > MAX_HTTP_BYTES) {
      const lines = answers.split('\n');
      let bytes = Buffer.byteLength('{"answers":""}');
      for (const [i, line] of lines.entries()) {
        bytes += Buffer.byteLength(JSON.stringify(line)) - 2 + (i ? 2 : 0);
        if (bytes > MAX_HTTP_BYTES) throw Error(`Line ${i + 1}: batch exceeds 64 KB`);
      }
    }
  } else if (command !== 'export' || positionals.length !== 1 || values.on === '') {
    throw Error(usage);
  }

  const { ATLAS_URL, ATLAS_PORT, ATLAS_TOKEN } = process.env;
  const base = (ATLAS_URL || 'http://127.0.0.1:' + (ATLAS_PORT || 8097) + '/atlas').replace(/\/+$/, '');
  async function request(route, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (ATLAS_TOKEN) headers.Authorization = 'Bearer ' + ATLAS_TOKEN;
    const response = await fetch(base + route, {
      method: body ? 'POST' : 'GET', headers, body, redirect: 'error', signal: AbortSignal.timeout(10000)
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'HTTP ' + response.status);
    return data;
  }

  // Only a refused local connection means offline. Never retry an ambiguous write.
  let live;
  let index;
  let rows;
  try {
    if (process.env.ATLAS_OFFLINE !== '1') rows = await request('/notes');
  } catch (err) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
    if (!local || err.cause?.code !== 'ECONNREFUSED') throw err;
  }
  if (rows === undefined) {
    index = buildIndex(process.cwd());
    live = createLive({ index });
  }
  try {
    const actor = live && ATLAS_TOKEN ? live.authenticateToken(ATLAS_TOKEN) : 'owner';
    if (live && (!actor || !live.can(actor, 'read'))) throw Error('Unauthorized');
    if (answers !== undefined) {
      const result = live ? live.answer(actor, answers)
        : await request('/notes/answer', JSON.stringify({ answers }));
      if (!result.ok) throw Error(result.error);
      console.log('Accepted ' + result.count);
    } else {
      const content = index ? index.readContent
        : (id, from) => request('/content/' + encodeURIComponent(id) + '?from=' + from);
      process.stdout.write(await People.exportNotes(rows ?? live.notes(), content, values));
    }
  } finally {
    live?.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
