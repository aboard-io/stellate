// Runs a script from an empty song on the machine without a screen, and prints what a reference entry would show for it.
//   node tools/manual/try.mjs 'song.bpm value=96' ...     (each argument a script; \n in one is a new line)
import { outcome } from './ref.mjs';
for (const a of process.argv.slice(2)) { const src = a.replace(/\\n/g, '\n'), r = await outcome(src); console.log(src + '\n' + (r.ok ? r.text || 'The song does not change.' : 'Line ' + r.line + ': ' + r.error).replace(/^/gm, '   => ')); }
process.exit(0);
