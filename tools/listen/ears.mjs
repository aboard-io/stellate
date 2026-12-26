// A listener that hears. A model with ears (the Codex command line, on a model that takes audio) hears takes under blind names and
// writes down what they sound like. It does not decide: Paul's marks do. It finds what is worst, before he has to.
//   node tools/listen/ears.mjs hear TAKES.json OUT.json     each take twice, in two different companies; carries on where it stopped
//   node tools/listen/ears.mjs pairs PAIRS.json OUT.json    [{ id, a, b }]: which is better, each pair in both orders
//   node tools/listen/ears.mjs words TAKES.json OUT.json  [{ id, file, words, version }]: what is sung, written down and
//                                                         counted against `words`; no listener meets the same words twice
//   node tools/listen/ears.mjs list OUT.json                the worst first
//     --jobs 3 (listeners at once), --most 40 (listenings in this run)
// Only our own synthetic sound may be given to it: the takes leave this machine. Never a real person's or a library's recording.
// Anchors, takes he has already judged, sit in every company (build/listen/anchors.json: [{ file, low, high }]): a listening
// that marks one far outside its place is thrown away.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), [what, input, output] = argv;
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const read = f => JSON.parse(readFileSync(f, 'utf8')), text = { type: 'string' }, mark = { type: 'number', minimum: 0, maximum: 10 };
const object = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), list = items => ({ type: 'array', items });

const RULES = `In this folder are sound files. Listen to each one natively, as audio, twice (load the file with the JS tool and emit it as audio).
Use no script that analyses sound and no speech recogniser. Read no other file or folder. Set "heard" to false for a file you could not hear.
You are a producer and a session player with forty years of work behind you. Be blunt and exact: the maker wants the worst thing, not comfort.
Judge the sound that is there. Say what you hear, in a musician's words, with times in seconds. Give no praise that you would not pay for.
Marks: 0 is plainly fake or broken, 5 a decent keyboard's sound, 7 good enough for a record, 10 real players in a real room.`;

const KINDS = {
  solo: {
    company: 6,
    ask: `Each file is one instrument playing alone. For each: which instrument it sounds like (your first guess); "real", how much it sounds like a real
player on a real instrument; "music", how musical the playing is; "worst", the one thing that most gives it away; "faults", each with when it is, what it is, and
whether it lies in the tone, the attack, the decay, the pitch, noise, the timing, or the playing (every note alike, bends alike, no breath); "keep", what must not be lost.`,
    each: object({ file: text, heard: { type: 'boolean' }, instrument: text, real: mark, music: mark, worst: text, keep: text,
      faults: list(object({ at: { type: 'number' }, kind: { type: 'string', enum: ['tone', 'attack', 'decay', 'pitch', 'noise', 'timing', 'playing', 'level'] }, what: text })) }),
  },
  band: {
    company: 4,
    ask: `Each file is part of a piece played by a group. For each: "style", what music it is and from where (your first guess); "players", the instruments you hear;
"real", how much it sounds like people playing together; "music", how good it is as music of that style; "together": do they listen to each other, breathe and move as one,
or is it a stack of machines; "mix", what is too loud, too soft, masked, harsh, muddy, or in a different room from the rest; "weakest", the one player to replace first and why;
"arrangement", what a good arranger would change; "wrong", notes, chords, tunings or rhythms that are wrong for the style; "worst", the one thing to mend first;
"keep", what must not be lost.`,
    each: object({ file: text, heard: { type: 'boolean' }, style: text, players: list(text), real: mark, music: mark, together: text, mix: text, weakest: text, arrangement: text,
      wrong: text, worst: text, keep: text }),
  },
  words: {
    company: 4,
    ask: `In each file somebody sings, in English, alone or with a band. Write down the words you hear, in order, as "words": only what you truly hear. For a word
you cannot make out write ?, one for each. Do not guess from what a song would say. "clear": 0 no word can be told, 10 every word at the first hearing.
"hides": what covers the voice most, or is wrong with it.`,
    each: object({ file: text, heard: { type: 'boolean' }, words: text, clear: mark, hides: text }),
  },
  pair: {
    company: 8,
    ask: `The files are pairs: the same music in two versions, NAMEa and NAMEb. For each pair: "better", a or b, or same if you hear no real difference;
"sure", 0 to 10; "why", what differs, in a musician's words; "lost", anything the better one has lost.`,
    each: object({ file: text, heard: { type: 'boolean' }, better: { type: 'string', enum: ['a', 'b', 'same'] }, sure: mark, why: text, lost: text }),
  },
};

/** the same shuffle every time, so that a run can be carried on */
function shuffled(l, seed) {
  let x = seed * 2654435761 >>> 0; const out = [...l];
  for (let i = out.length - 1; i > 0; --i) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const k = x % (i + 1); [out[i], out[k]] = [out[k], out[i]]; }
  return out;
}

/** one listening: files under blind names in a folder of their own, and what was said of each */
function listen(kind, files, n) {
  const K = KINDS[kind], dir = join(root, 'build/listen/company', String(process.pid) + '-' + n); mkdirSync(dir, { recursive: true });
  for (const [name, file] of files) copyFileSync(file, join(dir, name + '.wav'));
  const schema = join(dir, 'answer.schema.json'), answer = join(dir, 'answer.json'); writeFileSync(schema, JSON.stringify(object({ takes: list(K.each) })));
  const names = kind === 'pair' ? [...new Set(files.map(f => f[0].slice(0, -1)))] : files.map(f => f[0]);
  return new Promise(ok => {
    const c = spawn('codex', ['exec', '-C', dir, '--skip-git-repo-check', '-s', 'read-only', '-c', 'model_reasoning_effort=medium', '--output-schema', schema, '-o', answer, '-'], { stdio: ['pipe', 'ignore', 'ignore'] });
    const timer = setTimeout(() => c.kill(), 15 * 60e3);
    c.on('error', () => ok(null));
    c.on('close', () => { clearTimeout(timer); let r = null; try { r = read(answer).takes; } catch { /* nothing was said */ } rmSync(dir, { recursive: true, force: true }); ok(r); });
    c.stdin.end(RULES + '\n' + K.ask + '\nThe files, one answer for each, "file" being its name without .wav: ' + names.join(', ') + '\n');
  });
}

const bare = f => String(f).replace(/\.wav$/, '').replace(/.*\//, '');

async function run(kind, companies, keep) {
  const todo = companies.slice(0, +opt('most', 40)); let next = 0, bad = 0;
  await Promise.all(Array.from({ length: +opt('jobs', 3) }, async () => {
    while (next < todo.length) {
      const n = next++, c = todo[n], said = await listen(kind, c.files, n);
      if (!said || !keep(c, new Map(said.map(s => [bare(s.file), s])))) { ++bad; console.log('listening ' + (n + 1) + ' thrown away'); if (bad > 5 && bad > n / 2) { console.error('too many bad listenings: stopped'); next = todo.length; } } else console.log('listening ' + (n + 1) + ' of ' + todo.length);
    }
  }));
  if (companies.length > todo.length) console.log((companies.length - todo.length) + ' listenings are left: run it again');
}

const cut = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

if (what === 'hear') {
  const takes = read(input), kind = takes[0].kind, done = existsSync(output) ? read(output) : {}, file = join(root, 'build/listen/anchors.json');
  const anchors = existsSync(file) ? read(file).filter(a => a.kind === kind) : [], companies = [];
  for (const round of [1, 2]) {
    const left = shuffled(takes.filter(t => !(done[t.id]?.said || []).some(s => s.round === round)), round);
    cut(left, KINDS[kind].company).forEach((l, i) => {
      const some = shuffled(anchors, round * 100 + i).slice(0, 2), all = shuffled([...l.map(t => ({ t })), ...some.map(a => ({ a }))], round * 1000 + i);
      companies.push({ round, all, files: all.map((x, k) => ['s' + (k + 1), (x.t || x.a).file]) });
    });
  }
  await run(kind, companies, (c, said) => {
    if (c.all.some((x, k) => { const s = said.get('s' + (k + 1)); return x.a && (!s || !s.heard || s.real < x.a.low || s.real > x.a.high); })) return false;
    c.all.forEach((x, k) => {
      const s = said.get('s' + (k + 1)); if (!x.t || !s || !s.heard) return;
      const { file: _, heard: __, ...rest } = s, d = done[x.t.id] ||= { ...x.t, said: [] }; d.said.push({ round: c.round, ...rest });
    });
    writeFileSync(output, JSON.stringify(done, null, 1)); return true;
  });
} else if (what === 'pairs') {
  const pairs = read(input), done = existsSync(output) ? read(output) : {}, companies = [];
  for (const round of [1, 2]) {
    const left = shuffled(pairs.filter(p => !(done[p.id]?.said || []).some(s => s.round === round)), round);
    cut(left, KINDS.pair.company / 2).forEach(l => {
      const turned = p => (shuffled([0, 1], p.id.length * 7 + p.id.charCodeAt(0))[0] === 1) === (round === 1);
      companies.push({ round, l, turned, files: l.flatMap((p, k) => [['p' + (k + 1) + 'a', turned(p) ? p.b : p.a], ['p' + (k + 1) + 'b', turned(p) ? p.a : p.b]]) });
    });
  }
  await run('pair', companies, (c, said) => {
    c.l.forEach((p, k) => {
      const s = said.get('p' + (k + 1)); if (!s || !s.heard) return;
      const better = s.better === 'same' ? 'same' : (s.better === 'a') === c.turned(p) ? 'b' : 'a', d = done[p.id] ||= { ...p, said: [] };
      d.said.push({ round: c.round, better, sure: s.sure, why: s.why, lost: s.lost, heardAs: c.turned(p) ? 'b first' : 'a first' });
    });
    writeFileSync(output, JSON.stringify(done, null, 1)); return true;
  });
} else if (what === 'words') {
  const takes = read(input), done = existsSync(output) ? read(output) : {}, companies = [];
  const versions = [...new Set(takes.map(t => t.version))], songs = [...new Set(takes.map(t => t.words))];
  for (const round of [1, 2]) versions.forEach((_, v) => {
    const all = songs.map((w, i) => takes.find(t => t.words === w && t.version === versions[(i + v) % versions.length])).filter(t => t && !(done[t.id]?.said || []).some(s => s.round === round));
    for (const l of cut(shuffled(all, round * 10 + v), KINDS.words.company)) companies.push({ round, l, files: l.map((t, k) => ['s' + (k + 1), t.file]) });
  });
  const plain = s => s.toLowerCase().replace(/[^a-z'? ]/g, ' ').split(/ +/).filter(Boolean);
  const right = (sung, heard) => { // the words in their order: the longest line of them that both have
    const a = plain(sung), b = plain(heard), t = Array(b.length + 1).fill(0);
    for (const w of a) for (let k = 0, was = 0; k < b.length; ++k) { const up = t[k + 1]; t[k + 1] = w === b[k] ? was + 1 : Math.max(up, t[k]); was = up; }
    return t[b.length] / a.length;
  };
  await run('words', companies, (c, said) => {
    c.l.forEach((t, k) => {
      const s = said.get('s' + (k + 1)); if (!s || !s.heard) return;
      (done[t.id] ||= { ...t, said: [] }).said.push({ round: c.round, right: right(t.words, s.words), words: s.words, clear: s.clear, hides: s.hides });
    });
    writeFileSync(output, JSON.stringify(done, null, 1)); return true;
  });
  for (const v of versions) {
    const all = Object.values(done).filter(d => d.version === v).flatMap(d => d.said), mean = k => (all.reduce((n, s) => n + s[k], 0) / all.length).toFixed(2);
    if (all.length) console.log(v.padEnd(24) + ' words right ' + mean('right') + ', clear ' + mean('clear') + ', of ' + all.length + ' hearings');
  }
} else if (what === 'list') {
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  const rows = Object.values(read(input)).filter(d => d.said[0]?.real != null).map(d => ({ d, real: mean(d.said.map(s => s.real)), music: mean(d.said.map(s => s.music)), apart: d.said.length > 1 ? Math.abs(d.said[0].real - d.said[1].real) : NaN }));
  rows.sort((a, b) => a.real + a.music - b.real - b.music);
  for (const { d, real, music, apart } of rows) {
    console.log(real.toFixed(1) + ' ' + music.toFixed(1) + (apart > 2 ? ' ?' : '  ') + ' ' + (d.sound || d.genre) + (d.sound ? ' (in ' + d.genre + ')' : ''));
    for (const s of d.said) console.log('        ' + (s.instrument || s.style) + ': ' + s.worst + (s.weakest ? ' | replace: ' + s.weakest : ''));
  }
  const both = rows.filter(r => !Number.isNaN(r.apart)); if (both.length) console.log(rows.length + ' takes, mean ' + mean(rows.map(r => r.real)).toFixed(1) + '; two hearings are ' + mean(both.map(r => r.apart)).toFixed(1) + ' apart on average');
} else { console.error('hear, pairs, words or list: see the top of this file'); process.exit(1); }
