// Atlas answers. One JSON object per physical line, one transaction per file. MIT
import { named } from '../../ui/lib/command-graph/json.js';
/** @template T @typedef {import('../../ui/lib/atlas/peers.js').Raw<T>} Raw */

// Accept one file, with hunk counts that account for every line. Never run a patch.
/** @param {string} diff @param {string | undefined} file */
function checkDiff(diff, file) {
  const rows = diff.replace(/\n$/, '').split('\n');
  let i = 0;
  if (rows[i] === `diff --git a/${file} b/${file}`) i++;
  if (/^index [\da-f]+\.\.[\da-f]+(?: \d+)?$/.test(rows[i] ?? '')) i++;
  if (!file || rows[i++] !== '--- a/' + file || rows[i++] !== '+++ b/' + file) {
    throw Error('Expected a unified diff for ' + (file || 'a file note'));
  }
  let edited = false;
  while (i < rows.length) {
    const match = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(?: .*)?$/.exec(rows[i++] ?? '');
    if (!match) throw Error('Invalid diff header');
    let before = Number(match[1] ?? 1);
    let after = Number(match[2] ?? 1);
    for (let row = rows[i]; row !== undefined && !row.startsWith('@@'); row = rows[i]) {
      i++;
      const sign = row[0];
      if (!sign || !' +-'.includes(sign)) throw Error('Invalid diff line');
      if (sign !== '+') before--;
      if (sign !== '-') after--;
      if (sign !== ' ') edited = true;
      if (rows[i] === '\\ No newline at end of file') i++;
    }
    if (before || after) throw Error('Diff line counts do not match');
  }
  if (!edited) throw Error('No change in diff');
}

/** What an answer says, when it says something and not too much. @param {unknown} body @param {string} key */
function words(body, key) {
  if (typeof body !== 'string' || !body.trim() || body.includes('\0') ||
      !body.isWellFormed() || Buffer.byteLength(body) > 32768) {
    throw Error('Expected nonempty ' + key + ' up to 32768 bytes');
  }
  return body;
}

/** What a model answers to a note, with the line it is on and the thing that the note hangs on
 * @typedef {{ line: number, id: string, on: string } & ({ action: 'reply', text: string } | { action: 'resolve' }
 *   | { action: 'propose', diff: string })} Answer */
/** @param {unknown} input @param {(id:string) => string | undefined} target @returns {Answer[]} */
export function parseAnswers(input, target) {
  if (typeof input !== 'string') throw Error('Line 1: expected JSON lines');
  /** @type {Answer[]} */
  const answers = [];
  for (const [i, row] of input.split(/\r?\n/).entries()) {
    if (!row.trim()) continue;
    try {
      /** @type {unknown} */
      const value = JSON.parse(row);
      const said = named(value) ? value : {};
      /** @type {Raw<{ id: string, action: string, text: string, diff: string }>} */
      const fields = said;
      const { id, action, text, diff } = fields;
      if (typeof id !== 'string' || !id) throw Error('Missing note id');
      const on = target(id);
      if (!on) throw Error('Unknown note or missing place');
      if (action !== 'reply' && action !== 'resolve' && action !== 'propose') throw Error('Unknown action');
      const key = action === 'reply' ? 'text' : action === 'propose' ? 'diff' : '';
      if (Object.keys(said).some(k => !['id', 'action', key].includes(k) || !k)) {
        throw Error('Unexpected field');
      }
      const at = { line: i + 1, id, on };
      if (action === 'reply') answers.push({ ...at, action, text: words(text, key) });
      else if (action === 'propose') {
        const change = words(diff, key);
        checkDiff(change.replace(/\r\n/g, '\n'), /^(?:f|s|j):([^#]+)/.exec(on)?.[1]);
        answers.push({ ...at, action, diff: change });
      } else answers.push({ ...at, action });
    } catch (err) {
      const why = err instanceof SyntaxError ? 'Invalid JSON' : err instanceof Error ? err.message : String(err);
      throw Error(`Line ${i + 1}: ${why}`);
    }
  }
  if (!answers.length) throw Error('Line 1: no answers');
  return answers;
}
