// Reads unified diffs and git patches: files with lines added and removed as bars. MIT
import { clamp01, clean, clip, count } from '../shared/util.mjs';

/** Clean a diff path (strip a/ or b/ git prefix and trailing timestamp).
 * @param {string} raw
 * @returns {string} */
function cleanDiffPath(raw) {
  const noTab = raw.split('\t')[0].trim();
  if (noTab === '/dev/null') return '';
  return noTab.replace(/^[ab]\//, '');
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  let subject = '';
  let author = '';
  let date = '';
  let sawHeader = true;

  /** @type {Array<{ path: string, status: string, added: number, removed: number, hunks: number }>} */
  const files = [];
  /** @type {{ path: string, status: string, added: number, removed: number, hunks: number } | null} */
  let cur = null;
  let inHunk = false;
  let oldPath = '';

  const flush = () => {
    if (cur && cur.path) files.push(cur);
    cur = null;
    inHunk = false;
    oldPath = '';
  };

  for (const line of lines) {
    if (sawHeader) {
      if (line.startsWith('diff --git ') || line.startsWith('--- ')) {
        sawHeader = false;
      } else {
        if (!subject && line.startsWith('Subject: ')) {
          subject = clean(line.slice(9).replace(/^\[PATCH[^\]]*\]\s*/i, ''));
        } else if (!author && line.startsWith('From: ')) {
          author = clean(line.slice(6).replace(/<[^>]*>/g, ''));
        } else if (!date && line.startsWith('Date: ')) {
          date = clean(line.slice(6));
        }
        continue;
      }
    }

    if (line.startsWith('diff --git ')) {
      flush();
      const parts = line.slice(11).split(' ');
      const target = parts.length >= 2 ? cleanDiffPath(parts[parts.length - 1]) : '';
      cur = { path: target, status: 'modified', added: 0, removed: 0, hunks: 0 };
      continue;
    }
    if (line.startsWith('new file mode ')) {
      if (cur) cur.status = 'new';
      continue;
    }
    if (line.startsWith('deleted file mode ')) {
      if (cur) cur.status = 'deleted';
      continue;
    }
    if (line.startsWith('rename to ')) {
      if (cur) {
        cur.status = 'renamed';
        cur.path = clean(line.slice(10));
      }
      continue;
    }
    if (line.startsWith('--- ')) {
      const p = cleanDiffPath(line.slice(4));
      if (!cur) {
        oldPath = p;
      } else if (!p) {
        cur.status = 'new';
      }
      inHunk = false;
      continue;
    }
    if (line.startsWith('+++ ')) {
      const p = cleanDiffPath(line.slice(4));
      if (!cur) {
        const chosen = p || oldPath;
        const status = !oldPath ? 'new' : !p ? 'deleted' : 'modified';
        cur = { path: chosen, status, added: 0, removed: 0, hunks: 0 };
      } else if (p) {
        cur.path = p;
      } else {
        cur.status = 'deleted';
      }
      inHunk = false;
      continue;
    }
    if (line.startsWith('@@ ')) {
      if (cur) {
        cur.hunks += 1;
        inHunk = true;
      }
      continue;
    }
    if (inHunk && cur) {
      if (line.startsWith('+')) cur.added += 1;
      else if (line.startsWith('-')) cur.removed += 1;
      else if (line.startsWith('diff ')) inHunk = false;
    }
  }
  flush();

  if (!files.length) return null;

  const totalAdded = files.reduce((a, f) => a + f.added, 0);
  const totalRemoved = files.reduce((a, f) => a + f.removed, 0);
  const totalHunks = files.reduce((a, f) => a + f.hunks, 0);

  /** @type {Array<[string, string]>} */
  const facts = [
    ['Files', count(files.length, 'file')],
    ['Added', '+' + count(totalAdded, 'line')],
    ['Removed', '-' + count(totalRemoved, 'line')]
  ];
  if (totalHunks) facts.push(['Hunks', count(totalHunks, 'hunk')]);
  if (author) facts.push(['Author', clip(author, 40)]);
  if (date) facts.push(['Date', clip(date, 32)]);

  const sorted = files.slice().sort((a, b) => (b.added + b.removed) - (a.added + a.removed));
  const maxTotal = Math.max(1, sorted[0].added + sorted[0].removed);

  /** @type {Array<[string, number, string]>} */
  const bars = sorted.map(f => {
    const tag = f.status === 'new' ? ' (new)'
      : f.status === 'deleted' ? ' (deleted)'
      : f.status === 'renamed' ? ' (renamed)' : '';
    const total = f.added + f.removed;
    const summary = f.added && f.removed ? `+${f.added} -${f.removed}`
      : f.added ? `+${f.added}`
      : f.removed ? `-${f.removed}` : '0';
    return [f.path + tag, clamp01(total / maxTotal), summary];
  });

  return {
    name: subject || name,
    facts,
    parts: [{ name: 'Changed files', bars }]
  };
}
