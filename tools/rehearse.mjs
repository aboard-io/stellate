// A REHEARSAL: real jobs done with no page, by simulated hands and by guests, and weighed against the last time. A tour (tests/gestures)
// proves that each control works; this asks whether the work goes well. The method: the README of the command-graph package.
//   node tools/rehearse.mjs                   the parts of the app that have a stage, and those that want one
//   node tools/rehearse.mjs notes             its players play, and what changed since the numbers that were kept is shown
//   node tools/rehearse.mjs notes --keep      and these are the numbers to beat from now on
//   node tools/rehearse.mjs notes --guests    Codex and Gemini get the sheet, do the job, and see what came of it (build/rehearsal)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), at = (...p) => path.join(root, ...p);
/** play: the scripts whose print is compared. guest: the script that writes the sheet and plays a guest's steps. */
const { stages, wanted } = JSON.parse(fs.readFileSync(at('tools/compose/stages.json'), 'utf8'));
// Fail at registration, even when listing stages. Rendering tests have their own runner.
for(const [name,spec] of Object.entries(stages)){
  for(const line of [...spec.play,...(spec.guest?[spec.guest]:[])]){
    const file=path.normalize(line.split(' ')[0]).split(path.sep);
    if(file.includes('browser')) throw Error(name+' registers a browser test. Rehearse the map in Node. See ui/lib/command-graph/skills/rehearsal/SKILL.md');
  }
}
const [part, ...how] = process.argv.slice(2), stage = stages[part], say = t => process.stdout.write(t + '\n');

/** a program run to its end @returns {Promise<{ out: string, err: string, ok: boolean, secs: number }>} */
const run = (cmd, args, { input = '', cwd = root, limit = 300 } = {}) => new Promise(done => {
  const from = Date.now(), p = spawn(cmd, args, { cwd, stdio: 'pipe' }), stop = setTimeout(() => p.kill(), limit * 1000);
  let out = '', err = '';
  p.stdout.on('data', d => { out += d; });
  p.stderr.on('data', d => { err += d; });
  const end = ok => { clearTimeout(stop); done({ out, err, ok, secs: Math.round((Date.now() - from) / 1000) }); };
  p.on('error', e => { err += e.message; end(false); });
  p.on('close', code => end(code === 0));
  p.stdin.on('error', () => {});
  p.stdin.end(input);
});
const list = () => {
  say('With a stage:');
  for (const [k, q] of Object.entries(stages)) say(`  ${k.padEnd(12)} ${q.jobs}`);
  say('Wanting one:');
  for (const [k, jobs] of Object.entries(wanted)) say(`  ${k.padEnd(12)} ${jobs}`);
};

/** what the players print now, beside what was kept */
async function play() {
  for (const line of stage.play) {
    const [file, ...args] = line.split(' ');
    const key=path.basename(file,'.cjs')+(args.length?'-'+args.join('-').replace(/[^a-z0-9_-]/gi,'_'):'');
    const kept=at('tools/compose/kept',key+'.txt');
    const r = await run(process.execPath, [at(file), ...args]);
    if (!r.ok) { say(`${line}: it did not get to the end\n${r.out.slice(-800)}\n${r.err.slice(-800)}`); process.exitCode = 1; continue; }
    const failed = r.out.split('\n').filter(x => /\bNOT DONE\b|: ERR\b|^\s*STUCK  |IT IS NOT AS IT WAS/.test(x));
    if (failed.length) {
      say(line + ': unfinished work\n' + failed.join('\n'));
      process.exitCode = 1;
    }
    const was = fs.existsSync(kept) ? fs.readFileSync(kept, 'utf8').split('\n') : null, now = r.out.split('\n');
    if (!failed.length && how.includes('--keep')) { fs.mkdirSync(path.dirname(kept), { recursive: true }); fs.writeFileSync(kept, r.out); }
    if (!was) { say(`${line}, for the first time:\n${r.out}`); continue; }
    const lost = was.filter(x => !now.includes(x)), found = now.filter(x => !was.includes(x));
    say(lost.length || found.length ? `${line}\n${lost.map(x => '- ' + x).join('\n')}\n${found.map(x => '+ ' + x).join('\n')}` : `${line}: as before`);
  }
}

const GUESTS = {
  codex: (ask, cwd) => run('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-c', 'model_reasoning_effort=low', '-'], { input: ask, cwd }),
  gemini: async (ask, cwd) => {
    const r = await run('agy', ['--sandbox', '--mode', 'auto', '--model', 'gemini-4-neon-low', '--output-format', 'json', '-p', ask], { cwd });
    try { r.out = JSON.parse(r.out).response; } catch { r.ok = false; }
    return r;
  },
};
/** each guest in an empty folder, so that all it knows of the app is the sheet: once to do the job, once more to look back */
const guest = () => { const [file, ...args] = stage.guest.split(' '); return [at(file), ...args]; };
async function guests() {
  const out = at('build/rehearsal', part), sheet = (await run(process.execPath, [...guest(), '--sheet'])).out;
  const plain = 'Do not read any files or run anything. Answer at once, with ONE JSON object and nothing else:\n';
  const first = `${stage.ask}\n${plain}{"title": "...", "steps": [["command", {...}], ...], "wishes": [{"what": "an improvement", "why": "what in this work made you want it"}]}\n`
    + `15 to 30 steps. Your three most wanted improvements, the most important first.\n\nWhat can be asked for:\n${sheet}`;
  const all = await Promise.all(Object.entries(GUESTS).map(async ([name, ask]) => {
    const dir = path.join(out, name, 'empty'), to = f => path.join(out, name, f);
    fs.mkdirSync(dir, { recursive: true });
    const r = await ask(first, dir), found = /\{[\s\S]*\}/.exec(r.out || '')?.[0];
    let took = null;
    try { took = JSON.parse(found || ''); } catch { /* (told below) */ }
    if (!took) { say(`${name}: no answer that can be read (${r.secs} s) ${r.err.slice(-200)}`); return null; }
    fs.writeFileSync(to('steps.json'), JSON.stringify(took, null, 1));
    const played = await run(process.execPath, [...guest(), to('steps.json')]);
    fs.writeFileSync(to('play.txt'), played.out + played.err);
    say(`${name}: ${took.steps?.length} steps in ${r.secs} s; wishes: ${(took.wishes || []).map(w => w.what).join(' | ')}`);
    return { name, ask, dir, to, took, played: played.out };
  }));
  const here = all.filter(q => !!q), wishes = here.map(q => `${q.name}: ${JSON.stringify(q.took.wishes)}`).join('\n');
  await Promise.all(here.map(async q => {
    const r = await q.ask(`You worked at a new app a few minutes ago. Here is what came of each of your steps, and what it would have offered next:\n${q.played.slice(0, 24000)}\n\n`
      + `The wishes of all who worked with it:\n${wishes}\n\n${plain}{"ranking": ["the wish to grant first, and the step that shows it", "..."], "faults": ["a step that did something wrong or said something unclear, by its number"], "offers": "were the offers useful, in two sentences"}`, q.dir);
    fs.writeFileSync(q.to('look-back.txt'), r.out);
    say(`\n${q.name} looks back (${r.secs} s):\n${r.out.trim()}`);
  }));
  say(`\nAll of it: ${path.relative(root, out)}. Check each fault in the code before mending it.`);
}

if (!part) list();
else if (!stage) { say(`${part} has no stage yet.`); list(); process.exitCode = 1; }
else if (how.includes('--guests') && !stage.guest) say(`${part} has no script for guests yet: it wants one like tools/compose/guest.cjs or guest-play.cjs.`);
else await (how.includes('--guests') ? guests() : play());
