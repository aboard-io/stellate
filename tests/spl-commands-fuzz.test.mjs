// Every command a script may call, called from a script with what the graph says it takes, and sometimes with what it does
// not (ui/spl/commands.json, tools/spl/programs.mjs), on a song with something of everything. A command may refuse, in a
// sentence with its line. It may not throw, answer in JavaScript's words, or leave a song that is no song.
// (that what they do can be undone is the walk's: tests/command-walk.js)
//   node tests/spl-commands-fuzz.test.mjs              each of them, a minute
//   node tests/spl-commands-fuzz.test.mjs 5000 WORD    from seed 5000, those whose name has WORD
import { readFileSync } from 'node:fs';
import { machine } from '../tools/manual/machine.mjs';
import { commandMaker, random } from '../tools/spl/programs.mjs';

const { w, H, quiet } = await machine(), ui = new URL('../ui/', import.meta.url).pathname, [seed0 = 1, word = ''] = [Number(process.argv[2]) || 1, process.argv[3]], t0 = Date.now();
const commands = JSON.parse(readFileSync(ui + 'spl/commands.json', 'utf8')), make = commandMaker(commands), { S88App: A, S88Spl: Spl, S88Doc: Doc, S88Schema: S } = w, U = w.S88State.U;
const start = S.readSong(JSON.parse(readFileSync(ui + 'songs/band-jazz.json', 'utf8'))), LEAK = /undefined|is not a function|not iterable|Cannot (read|set|convert|mix)|\[object|NaN|before initialization|reading '/;
/** what waits for a person, a file or another machine */
const AWAY = /^(files?|disk|init|host|cloud|midi|audio\.(rec|record|input)|machine|macro|jam|render|export|share)\./;
const ids = Object.keys(commands).filter(id => commands[id].script && !AWAY.test(id) && id.includes(word || '')), wrong = [], slow = [];
const threw = []; process.on('unhandledRejection', e => threw.push(e)); process.on('uncaughtException', e => threw.push(e));
let ran = 0, did = 0;
for (const [k, id] of ids.entries()) {
  const r = random(seed0 * 1009 + k), src = 'track.select track=' + Math.floor(r() * start.tracks.length) + '\n' + make(id, r), no = why => wrong.push(why + '\n    ' + src.split('\n').join('\n    '));
  let got; threw.length = 0; const t = Date.now();
  await quiet(async () => {
    Doc.load(A.clone(start)); Object.assign(U, { track: 0, page: 'notes', pad: 0, op: 0 }); Doc.begin();
    let timer; try { got = await Promise.race([Spl.run(src, A.splHost, undefined), new Promise(f => { timer = setTimeout(() => f({ ok: false, line: 2, late: true, error: 'It did not end in 5 seconds' }), 5000); })]); } catch (e) { got = { threw: e }; } finally { clearTimeout(timer); Doc.end(); }
  });
  ++ran; if (got.ok) ++did; if (Date.now() - t > 1500) slow.push(id + ' ' + (Date.now() - t) + ' ms');
  const e = got.threw || threw[0];
  if (e) no(id + ' threw: ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' '));
  else if (got.late) no(id + ': ' + got.error);
  else if (!got.ok && (LEAK.test(got.error) || !(got.line >= 1 && got.line <= 2))) no(id + ' says at line ' + got.line + ': ' + got.error);
  const bad = S.validate(w.S88.song); if (bad.length) no(id + ' leaves no song: ' + JSON.stringify(bad).slice(0, 200));
}
if (wrong.length) console.log(wrong.join('\n')); if (slow.length) console.log('slow: ' + slow.join(', '));
console.log((wrong.length ? 'FAIL ' + wrong.length + ' of ' : 'ok   ') + ran + ' commands called from a script (' + did + ' did something), in ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(wrong.length ? 1 : 0);
