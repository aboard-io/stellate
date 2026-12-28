// The games written in SPL (ui/spl/games), as the text their rooms read: ui/os/app/games.js. A game is read and checked here
// first, so one that is wrong never gets there.
//   node tools/spl_games.mjs           write it
//   node tools/spl_games.mjs --check   say if it is out of date
import S88L10n from '../ui/lib/l10n/index.js';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const at = f => fileURLToPath(new URL('../ui/' + f, import.meta.url)), OUT = at('os/app/games.js');
const ctx = vm.createContext({ S88L10n, window: {} }); vm.runInContext(readFileSync(at('os/core/spl-game.js'), 'utf8'), ctx);
const games = readdirSync(at('spl/games')).filter(f => f.endsWith('.spl')).sort().map(f => [f.slice(0, -4), readFileSync(at('spl/games/' + f), 'utf8')]);
for (const [name, src] of games) try { ctx.window.S88Game.from(src); } catch (e) { console.error(`ui/spl/games/${name}.spl, line ${e.line}: ${e.message}`); process.exit(1); }
const block = s => s.slice(s.search(/^game\s/m)).split('\n').map(l => l.replace(/\s+#.*$/, '')).join('\n').replace(/\n{2,}/g, '\n').replace(/[\\`]|\$\{/g, '\\$&');
const text = '// Written by node tools/spl_games.mjs from ui/spl/games. Change the scripts there.\n\'use strict\';\nwindow.S88App.games = {\n'
  + games.map(([name, src]) => JSON.stringify(name) + ': `' + block(src).trim() + '\n`,\n').join('') + '};\n';
if (process.argv.includes('--check')) {
  let was = ''; try { was = readFileSync(OUT, 'utf8'); } catch { /* none yet */ }
  if (was !== text) { console.error('ui/os/app/games.js is out of date: node tools/spl_games.mjs'); process.exit(1); }
  console.log('ui/os/app/games.js: up to date');
} else { writeFileSync(OUT, text); console.log('games ' + games.length); }
