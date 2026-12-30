// Export Atlas threads and import JSON lines. Uses the same local server settings as say.mjs. MIT
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import * as People from '../../ui/lib/atlas/people-view.js';
import { buildIndex } from './index.mjs';
import { createLive, MAX_HTTP_BYTES } from './live.mjs';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @typedef {import('../../ui/lib/atlas/index.js').Note} Note */
/** @typedef {import('../../ui/lib/atlas/index.js').Content} Content */
/** @param {unknown} v @returns {v is Content} */
const isContent = v => named(v) && typeof v['type'] === 'string' && v['type'] !== 'none';
/** @param {unknown} v @returns {v is Note[]} */
const isNoteList = v => list(v);

const usage = 'Expected export [--open] [--on ID] [--json] or answer FILE (use - for stdin)';

async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { open: { type: 'boolean' }, on: { type: 'string' }, json: { type: 'boolean' } }
  });
  const [command, file] = positionals;
  /** @type {string | undefined} */
  let answers;
  if (command === 'answer' && file !== undefined && positionals.length === 2 && !Object.keys(values).length) {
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
  /** @param {string} route @param {string} [body] @returns {Promise<unknown>} */
  async function request(route, body) {
    /** @type {Record<string, string>} */
    const headers = { 'Content-Type': 'application/json' };
    if (ATLAS_TOKEN) headers['Authorization'] = 'Bearer ' + ATLAS_TOKEN;
    const response = await fetch(base + route, {
      method: body ? 'POST' : 'GET', headers, body: body ?? null, redirect: 'error', signal: AbortSignal.timeout(10000)
    });
    /** @type {unknown} */
    const data = await response.json();
    if (!response.ok) throw Error(String((named(data) && data['error']) || 'HTTP ' + response.status));
    return data;
  }

  // Only a refused local connection means offline. Never retry an ambiguous write.
  /** @type {import('./live.mjs').Live | undefined} */ let live;
  /** @type {import('./links.mjs').Index | undefined} */ let index;
  /** @type {unknown} */ let rows;
  try {
    if (process.env['ATLAS_OFFLINE'] !== '1') rows = await request('/notes');
  } catch (err) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
    const code = err instanceof Error && named(err.cause) ? err.cause['code'] : undefined;
    if (!local || code !== 'ECONNREFUSED') throw err;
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
      /** @type {import('../../ui/lib/atlas/peers.js').Raw<{ ok: boolean, error: string, count: number }>} */
      const res = named(result) ? result : {};
      const { ok, error, count } = res;
      if (!ok) throw Error(String(error));
      console.log('Accepted ' + count);
    } else {
      // (what the atlas says of its own notes and files is what it keeps, and is not checked again here)
      const content = async (/** @type {string} */ id, /** @type {number} */ from) => {
        const got = index ? await index.readContent(id, from)
          : await request('/content/' + encodeURIComponent(id) + '?from=' + from);
        return isContent(got) ? got : null;
      };
      const all = live ? live.notes() : rows;
      if (!isNoteList(all)) throw Error('Not a list of notes');
      process.stdout.write(await People.exportNotes(all, content, values));
    }
  } finally {
    live?.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  run().catch((/** @type {unknown} */ error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
