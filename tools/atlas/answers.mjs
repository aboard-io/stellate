// Atlas answers. One JSON object per physical line, one transaction per file. MIT

// Accept one file, with hunk counts that account for every line. Never run a patch.
function checkDiff(diff, file) {
  const rows = diff.replace(/\n$/, '').split('\n');
  let i = 0;
  if (rows[i] === `diff --git a/${file} b/${file}`) i++;
  if (/^index [\da-f]+\.\.[\da-f]+(?: \d+)?$/.test(rows[i])) i++;
  if (!file || rows[i++] !== '--- a/' + file || rows[i++] !== '+++ b/' + file) {
    throw Error('Expected a unified diff for ' + (file || 'a file note'));
  }
  let edited = false;
  while (i < rows.length) {
    const match = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(?: .*)?$/.exec(rows[i++]);
    if (!match) throw Error('Invalid diff header');
    let before = Number(match[1] ?? 1);
    let after = Number(match[2] ?? 1);
    while (i < rows.length && !rows[i].startsWith('@@')) {
      const sign = rows[i++][0];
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

/** @param {string} input @param {(id:string) => string | undefined} target */
export function parseAnswers(input, target) {
  if (typeof input !== 'string') throw Error('Line 1: expected JSON lines');
  const answers = [];
  for (const [i, row] of input.split(/\r?\n/).entries()) {
    if (!row.trim()) continue;
    try {
      const value = JSON.parse(row);
      const { id, action, text, diff } = value || {};
      if (typeof id !== 'string' || !id) throw Error('Missing note id');
      const on = target(id);
      if (!on) throw Error('Unknown note or missing place');
      if (!['reply', 'resolve', 'propose'].includes(action)) throw Error('Unknown action');
      const key = action === 'reply' ? 'text' : action === 'propose' ? 'diff' : '';
      if (Object.keys(value).some(k => !['id', 'action', key].includes(k) || !k)) {
        throw Error('Unexpected field');
      }
      if (key) {
        const body = value[key];
        if (typeof body !== 'string' || !body.trim() || body.includes('\0') ||
            !body.isWellFormed() || Buffer.byteLength(body) > 32768) {
          throw Error('Expected nonempty ' + key + ' up to 32768 bytes');
        }
      }
      if (action === 'propose') {
        const file = /^(?:f|s|j):([^#]+)/.exec(on)?.[1];
        checkDiff(diff.replace(/\r\n/g, '\n'), file);
      }
      answers.push({ line: i + 1, id, on, action, text, diff });
    } catch (err) {
      const why = err instanceof SyntaxError ? 'Invalid JSON' : err.message;
      throw Error(`Line ${i + 1}: ${why}`);
    }
  }
  if (!answers.length) throw Error('Line 1: no answers');
  return answers;
}
