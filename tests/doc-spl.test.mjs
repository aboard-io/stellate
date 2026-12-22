// The SPL in the guides runs: every ```spl block of the files below, each from an empty song, as RUN runs it.
// A part of a script that cannot run alone is fenced ```spl part and is left out. "```spl keep" goes on from the block above, and
// "```spl panel" gives the script four notes to read.
// The documents in ui/docs have their own check (tests/browser/docs.mjs).
//   node tests/doc-spl.test.mjs [FILE.md ...]
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {isAbsolute, join} from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const FILES = ['README.md', 'docs/LISTENING.md', 'docs/COUNTERPOINT.md', 'docs/RIVER.md', 'docs/GENRES.md', 'docs/PICTURES.md',
  'docs/SCENES-AND-LOSS.md', 'docs/SPL-PANELS.md', 'docs/IPHONE.md', 'docs/DEMO.md', 'ui/spl/README.md', 'ui/spl/REFERENCE.md', 'ui/spl/EFFECTS.md',
  'ui/spl/PICTURES.md', 'ui/spl/CONTRIBUTING.md', 'ui/spl/studios/README.md', 'ui/spl/faces/README.md', 'ui/tutorials/README.md'];
const given = process.argv.slice(2), names = given.length ? given : FILES;

const {boot} = createRequire(import.meta.url)('./ui/harness.js');
const H = boot(); await H.ready; // (it keeps console.error for itself: failures go straight to stderr)
const w = globalThis.window, bad = [];
let ran = 0;
for (const name of names) {
  const text = readFileSync(isAbsolute(name) ? name : join(root, name), 'utf8');
  for (const m of text.matchAll(/^( *)```spl([^\n]*)\n([\s\S]*?)^ *```$/gm)) {
    const words = m[2].trim().split(/\s+/), line = text.slice(0, m.index).split('\n').length;
    if (words.includes('part')) continue;
    if (!words.includes('keep')) { await w.S88C.exec('song.init', {}, {confirmed: true}); H.frames(1); }
    const src = m[3].split('\n').map(l => l.startsWith(m[1]) ? l.slice(m[1].length) : l).join('\n');
    // (a panel reads the notes picked: four of them, on steps 0 to 3 of a 16-step loop)
    const here = { notes: [60, 62, 64, 67].map((n, s) => ({s, n, l: 1, v: 100})), lengths: [16, 16, 16, 16], order: [0, 1, 2, 3], length: 16, values: {}, track: 1, pattern: 0 };
    const r = await w.S88Spl.run(src, words.includes('panel') ? {...w.S88App.splHost, here: () => here} : w.S88App.splHost); ++ran;
    if (!r.ok) bad.push(`${name}:${line + r.line}: ${r.error}`);
    else if (given.length) console.log(`${name}:${line}: ${r.out.join(' | ') || r.cmds + ' commands'}`);
  }
}
if (bad.length) { process.stderr.write(bad.join('\n') + `\n${bad.length} of ${ran} blocks fail\n`); process.exit(1); }
console.log(`doc SPL: ${ran} blocks run`);
process.exit(0);
