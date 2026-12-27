#!/usr/bin/env node
// What was said of the page, for the one who acts on it (docs/FEEDBACK.md). It reads the folder that the servers write to:
// STELLATE_FEEDBACK, or ~/stellate-feedback.
//   node tools/feedback/gather.mjs                            the open comments, by screen and by thing (--json, --all)
//   node tools/feedback/gather.mjs answer ID "text" [--commit HASH]     he sees it under his comment
//   node tools/feedback/gather.mjs close ID
//   node tools/feedback/gather.mjs open ID [FILE]             its address, and the song that was open, written to a file
// The start of an ID is enough, when no other starts so.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { open } from './store.mjs';

const Notes = createRequire(import.meta.url)('../../ui/feedback-notes.js'), store = open();
const words = process.argv.slice(2), flags = new Set();
let commit = '';
for (let i = 0; i < words.length;) {
  if (words[i] === '--commit') { commit = words[i + 1] || ''; words.splice(i, 2); }
  else if (/^--(json|all)$/.test(words[i])) flags.add(words.splice(i, 1)[0]);
  else ++i;
}
const stop = why => { console.error(why); process.exit(1); };
function named(id) {
  const all = store.notes(), l = all.filter(n => n.id === id);
  if (!l.length && id) l.push(...all.filter(n => n.id.startsWith(id)));
  if (l.length !== 1) stop(l.length ? `${id}: ${l.length} comments start so` : `There is no comment ${id || ''}`);
  return l[0];
}
/** text of a comment is somebody's words: what would move the terminal's cursor is left out */
const plain = s => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '');

const does = {
  list() {
    const some = store.notes().filter(n => n.state === 'open' || flags.has('--all') && n.state !== 'deleted');
    if (flags.has('--json')) return console.log(JSON.stringify(some, null, 1));
    console.log(`${some.length} ${flags.has('--all') ? 'in all' : 'open'}, in ${store.dir}`);
    const by = (list, key) => Map.groupBy(list, key);
    for (const [screen, notes] of by(some, n => plain(n.screen?.name) || 'The page')) {
      console.log(`\n${screen}`);
      for (const [thing, said] of by(notes, n => plain(n.thing?.name) || 'This whole screen')) {
        console.log(`  ${thing}`);
        for (const n of said) tell(n);
      }
    }
  },
  answer([id, text]) {
    if (!text?.trim()) stop('answer ID "text" [--commit HASH]');
    const n = named(id);
    store.append(Notes.event('answer', { id: n.id, text, ...(commit ? { commit } : {}) }));
    console.log(`answered ${n.id}`);
  },
  close([id]) {
    const n = named(id);
    store.append(Notes.event('change', { id: n.id, state: 'closed' }));
    console.log(`closed ${n.id}`);
  },
  open([id, to]) {
    const n = named(id), src = n.song?.file && store.song(n.song.file);
    console.log(plain(n.page));
    if (!src) return console.log('No song was kept with it');
    const file = path.resolve(to || path.join(store.dir, 'opened', n.id + '.spl'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, src);
    console.log(file);
  },
};
function tell(n) {
  const t = n.thing || {}, lines = plain(n.text).split('\n');
  console.log(`    ${n.id}  ${n.time.slice(0, 16).replace('T', ' ')}${n.state === 'open' ? '' : '  ' + n.state}`);
  for (const line of lines) console.log('      ' + line);
  const facts = [plain(n.page), t.k && 'data-k ' + plain(t.k), t.at && 'at ' + t.at.map(v => Math.round(v * 100) + '%').join(' across, ') + ' down',
    t.window && t.window.join(' x ') + (t.by ? ', ' + plain(t.by) : ''), n.served && n.served.commit + ' in ' + n.served.folder,
    n.song?.name && 'song ' + plain(n.song.name)].filter(Boolean);
  console.log('      (' + facts.join('; ') + ')');
  for (const line of plain(n.faults).split('\n').filter(Boolean)) console.log('      | ' + line);
  for (const line of plain(n.glitches).split('\n').filter(Boolean)) console.log('      | ' + line);
  for (const a of n.answers) console.log(`      > ${plain(a.text)}${a.commit ? ' [' + plain(a.commit) + ']' : ''}`);
}
const [act = 'list', ...rest] = words;
if (!Object.hasOwn(does, act)) stop(`There is no ${act}. There are answer, close and open, and with none of them it lists`);
does[act](rest);
