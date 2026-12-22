// SPL from the command line (docs/STELLATE88.md 54): the screen booted headless (tests/ui/harness.js), a script run
// through the app's host as RUN runs it (every command's checks; `use` from ui/spl), and the song it leaves written.
//   node tools/spl.js SCRIPT.spl [OUT.json]       run it from an empty machine (song.init), print what it SAYs,
//                                                 write the song (the demo songs: ui/spl/songs/NAME.spl -> ui/songs)
//   node tools/spl.js --write SONG.json [OUT.spl] a song as a script (os/doc/song-spl.js), its about from the songs' list
//   node tools/spl.js --keep SCRIPT.spl           run it on the factory's first song instead of an empty one
//   node tools/spl.js --commands [PART]           every command a script may run, with its arguments (PART: a filter)
//   node tools/spl.js --commands --json [PART]    the same as data: id, args, label, tip (for a program driving it)
//   node tools/spl.js --reference [TOPIC ...]   compact JSON for authors, with library parameters and imports
//   node tools/spl.js --repl [--keep]             THE CONSOLE on stdin: a line in, what it said out (errors after !)
'use strict';
const fs = require('fs'), path = require('path');
const { boot } = require('../tests/ui/harness');

(async () => {
  const argv = process.argv.slice(2), keep = argv.includes('--keep'), list = argv.includes('--commands'), repl = argv.includes('--repl'), json = argv.includes('--json');
  const rest = argv.filter(a => !a.startsWith('--'));
  const reference=argv.includes('--reference');
  if (!reference && !list && !repl && !rest.length) { process.stderr.write('node tools/spl.js SCRIPT.spl [OUT.json] | --commands [PART]\n'); process.exit(2); }
  const H = boot(); await H.ready;
  const A = global.window.S88App, C = global.window.S88C;
  if (reference) {
    const P=global.window.S88Spl, libraries=Object.create(null), commands=Object.create(null);
    const match=name=>!rest.length || rest.some(topic=>name===topic || name.startsWith(topic+'.'));
    function include(name) {
      const lib=A.splLibraries[name];
      if (!lib?.funcs || libraries[name]) return;
      libraries[name]=lib;
      lib.uses.forEach(include);
    }
    for (const name of Object.keys(A.splLibraries).filter(match)) include(name);
    for (const id of A.splCommands().filter(match)) commands[id]=Object.fromEntries(A.splArgs(id));
    if (!Object.keys(libraries).length && !Object.keys(commands).length)
      throw Error('No library or command matches '+rest.join(', '));
    const data={keywords: P.KEYWORDS, builtins:P.FUNCS,
      syntax:{library:'use "music"',call:'say pitch("C4")',command:'song.bpm value=124',optional:'?',firstIndex:0},
      libraries,commands};
    process.stdout.write(JSON.stringify(data)+'\n',()=>process.exit(0));
    return;
  }
  if (list) {
    const want = rest[0] || '';
    const cs = C.all().filter(c => A.splHost.has(c.id) && c.id.includes(want)).sort((a, b) => a.id < b.id ? -1 : 1);
    if (json) process.stdout.write(JSON.stringify(cs.map(c => ({ id: c.id, args: c.args || {}, label: C.labelOf(c.id, {}), tip: C.tipOf(c.id, {}) })), null, 1) + '\n');
    else for (const c of cs) process.stdout.write(c.id + Object.entries(c.args || {}).map(([k, t]) => ' ' + k + '=' + t).join('') + '\n');
    process.exit(0);
  }
  if (repl) {
    if (!keep) { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); }
    const U = global.window.S88State.U, rl = require('readline').createInterface({ input: process.stdin, terminal: false });
    const show = () => { const l = U.console.log; for (const e of l.filter(e => e.k !== 'in')) process.stdout.write((e.k === 'err' ? '! ' : '') + e.s + '\n'); l.length = 0; };
    const ask = () => { if (process.stdin.isTTY) process.stdout.write(A.consolePrompt() + ' '); };
    ask();
    for await (const line of rl) { await A.consoleLine(line); H.frames(1); show(); ask(); }
    process.exit(0);
  }
  if (argv.includes('--write')) {
    const file = path.basename(rest[0]), listed = JSON.parse(fs.readFileSync(path.join(__dirname, '../ui/songs/index.json'), 'utf8')).find(x => x.file === file);
    const text = global.window.S88SongSpl.write(JSON.parse(fs.readFileSync(rest[0], 'utf8')), { about: listed && listed.about });
    if (rest[1]) fs.writeFileSync(rest[1], text); else process.stdout.write(text);
    process.exit(0);
  }
  const src = fs.readFileSync(rest[0], 'utf8');
  if (!keep) { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); }
  const Doc = global.window.S88Doc; Doc.begin(); let r; try { r = await global.window.S88Spl.run(src, A.splHost); } finally { Doc.end(); }
  for (const l of r.out) process.stdout.write(l + '\n');
  if (!r.ok) { process.stderr.write(rest[0] + ':' + r.line + ': ' + r.error + '\n'); process.exit(1); }
  process.stderr.write(r.cmds + ' commands, ' + r.steps + ' steps\n');
  if (rest[1]) { fs.writeFileSync(rest[1], JSON.stringify(global.window.S88.song, null, 1) + '\n'); process.stderr.write('wrote ' + path.relative(process.cwd(), rest[1]) + '\n'); }
  process.exit(0);
})().catch(e => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(2); });
