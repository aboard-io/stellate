// A song written as a script (ui/os/doc/song-spl.js: New from song in the Script room) makes that song again when it is
// run, and written again is the same script. The songs the program comes with, and those that a share of the scripts make.
//   node tests/spl-round.test.mjs             the songs, and every 25th script: half a minute
//   node tests/spl-round.test.mjs all [K/N]   every script that makes a song (the Kth of N parts)
import { readFileSync, readdirSync } from 'node:fs';
import { machine, diff } from '../tools/manual/machine.mjs';

const { run, w } = await machine(), ui = new URL('../ui/', import.meta.url).pathname, X = w.S88SongSpl, t0 = Date.now();
const all = process.argv[2] === 'all', [part, parts] = (process.argv[3] || '0/1').split('/').map(Number);
const KINDS = /^(songs|scores|examples|racks|instruments|repertoire|sketches|genres|effects|studios)\/.*(?<!\.test)\.spl$/;
/** what a script leaves out on purpose: the song's own number, the mix as it was before a room was put on it, and the console by name (its settings are written) */
const bare = song => { const s = X.plain(song); delete s.id; delete s.mixWas; delete s.console; for (const t of s.tracks) delete t.mixWas; return s; };
const wrong = []; let n = 0;
async function round(name, song) {
  ++n;
  const text = X.write(song), r = await run(text, { script: true });
  if (!r.ok) return wrong.push(name + ': its script stops at line ' + r.line + ': ' + r.error + '\n    ' + (text.split('\n')[r.line - 1] || '').slice(0, 200));
  const again = JSON.parse(r.after), d = diff(bare(song), bare(again));
  if (d.total) wrong.push(name + ': ' + d.total + ' differ: ' + JSON.stringify(d).slice(0, 400));
  if (X.write({ ...again, id: song.id }) !== text) wrong.push(name + ': written again, it is another script');
}
if (!all) for (const f of readdirSync(ui + 'songs').filter(f => f.endsWith('.json') && f !== 'index.json')) await round(f, w.S88Schema.readSong(JSON.parse(readFileSync(ui + 'songs/' + f, 'utf8'))));
for (const [i, f] of readdirSync(ui + 'spl', { recursive: true }).filter(f => KINDS.test(f)).sort().entries()) {
  if (all ? i % parts !== part : i % 25 !== 0) continue;
  const r = await run(readFileSync(ui + 'spl/' + f, 'utf8'), { script: true }); if (r.ok && r.after !== r.before) await round(f, JSON.parse(r.after));
}
if (wrong.length) console.log(wrong.slice(0, 12).join('\n') + (wrong.length > 12 ? '\nand ' + (wrong.length - 12) + ' more' : ''));
console.log((wrong.length ? 'FAIL ' + wrong.length + ' of ' : 'ok   ') + n + ' songs, written as a script and run, in ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(wrong.length ? 1 : 0);
