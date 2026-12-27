// A listener that hears. A model with ears (the Codex command line, on a model that takes audio) hears takes under blind names and
// writes down what they sound like. It does not decide: Paul's marks do. It finds what is worst, before he has to.
//   node tools/listen/ears.mjs hear TAKES.json OUT.json     each take twice, in two different companies; carries on where it stopped
//   node tools/listen/ears.mjs pairs PAIRS.json OUT.json    [{ id, a, b }]: which is better, each pair in both orders
//   node tools/listen/ears.mjs which PAIRS.json OUT.json    the same, for two different pieces: which is the better music, the sound apart
//                                                         (a pair's `suits` says what music that repeats on purpose is for: loop, cycle, drone)
//   node tools/listen/ears.mjs voices PAIRS.json OUT.json  the same, for a man who sings: each is marked as a robot, a cartoon, swoopy, and a man
//   node tools/listen/ears.mjs words TAKES.json OUT.json  [{ id, file, words, version }]: what is sung, written down and
//                                                         counted against `words`; no listener meets the same words twice
//   node tools/listen/ears.mjs list OUT.json                the worst first
//     --jobs 3 (listeners at once), --most 40 (listenings in this run), --rounds 2, --company N (takes in one listening)
// A take's kind says what is asked: solo, band, or song (the piece itself, the sound apart, and its place in the company).
// Only our own synthetic sound may be given to it: the takes leave this machine. Never a real person's or a library's recording,
// but for the few free ones the owner has named (docs/GOOD-SONG.md).
// Anchors, takes he has already judged, sit in every company (build/listen/anchors.json: [{ file, low, high }]): a listening
// that marks one far outside its place is thrown away.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), argv = process.argv.slice(2), [what, input, output] = argv;
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const full = { type: 'number', minimum: 0, maximum: 100 };
const read = f => JSON.parse(readFileSync(f, 'utf8')), text = { type: 'string' }, mark = { type: 'number', minimum: 0, maximum: 10 };
const object = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), list = items => ({ type: 'array', items });

const RULES = `In this folder are sound files. Listen to each one natively, as audio, twice (load the file with the JS tool and emit it as audio).
Use no script that analyses sound and no speech recogniser. Read no other file or folder. Set "heard" to false for a file you could not hear.
You are a producer and a session player with forty years of work behind you. Be blunt and exact: the maker wants the worst thing, not comfort.
Judge the sound that is there. Say what you hear, in a musician's words, with times in seconds. Give no praise that you would not pay for.
Marks: 0 is plainly fake or broken, 5 a decent keyboard's sound, 7 good enough for a record, 10 real players in a real room.`;

// (what is judged is the piece: a model's oboe or an old record's hiss must not count for it or against it)
const APART = `Leave the sound out of it. These are plain machine instruments, or old worn records: suppose that fine players will play the same notes in a
good room. Judge only what they are given to play: tune, harmony, rhythm, the parts together, and the shape from its first bar to its last. A piece is good or bad of
its own kind: a drone need not have a tune, a dance may repeat. Marks here run from 0 to 100: 20 a machine filling bars, 40 a dull exercise, 60 honest work, 80 a piece
people would ask for again, 95 a masterpiece. Use the whole range, and no mark twice.`;
const FAULTS = ['repeats too much', 'wanders', 'no real tune', 'harmony goes nowhere', 'wrong notes', 'stiff rhythm', 'crowded', 'thin', 'parts ignore each other', 'no build or release',
  'too even in loudness', 'ends badly', 'none'];

// (what a piece is for, said to the listener when the music repeats on purpose: a pair's or a take's `suits`)
const SUITS = {
  loop: 'dance music on a loop. The loop is meant to go round: do not mark that down. Judge whether what comes in, goes out and changes over it does so in good time, and whether a floor would stay',
  cycle: 'music on a cycle of beats that its players keep going round on purpose: do not mark that down. Judge what the players do over the cycle, by the taste of its own tradition',
  drone: 'music over one held note or chord. It is not meant to go from chord to chord: do not mark that down. Judge how the line over it opens and rests',
};

const KINDS = {
  song: {
    company: 5, before: APART,
    ask: `Each file is a piece of music. For each: "style", what it is; "known", the name of the piece if you recognise it, else nothing; "music", how good it is, 0 to 100; "tune",
"harmony", "rhythm", "parts" (how the players leave room and answer), "shape" (how it grows, turns and closes), each 0 to 100; "place", its place among these files, 1 the best, no two alike;
"faults", up to three that hold the music back, the worst first; "best", the best moment and when; "mend", the one change to the notes that would help it most.`,
    each: object({ file: text, heard: { type: 'boolean' }, style: text, known: text, music: full, tune: full, harmony: full, rhythm: full, parts: full, shape: full,
      place: { type: 'integer', minimum: 1, maximum: 12 }, faults: list({ type: 'string', enum: FAULTS }), best: text, mend: text }),
  },
  which: {
    company: 8, before: APART,
    ask: `The files are pairs of pieces, NAMEa and NAMEb. For each pair: "better", a or b, the better piece of music, or same if you truly cannot choose; "sure", 0 to 10;
"why", in a musician's words, the thing in the notes that decides it; "faults_a" and "faults_b", up to three that hold each of the two back, the worst first; "known", the
names of any you recognise, else nothing.`,
    each: object({ file: text, heard: { type: 'boolean' }, better: { type: 'string', enum: ['a', 'b', 'same'] }, sure: mark, why: text, faults_a: list({ type: 'string', enum: FAULTS }),
      faults_b: list({ type: 'string', enum: FAULTS }), known: text }),
  },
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

// (as a person would ask: these are the owner's own words for what was wrong with him)
const MARKS = ['robot', 'cartoon', 'swoopy', 'man'];
KINDS.voice = {
  company: 6,
  ask: `The files are pairs: a man's part in a song, alone or with a band, in two versions, NAMEa and NAMEb. Listen to the singer as anybody would, not to the song.
Mark each version, 0 not at all to 10 completely: "robot", he sounds like a machine; "cartoon", he sounds like a cartoon character; "swoopy", his voice slides about and will not
stay on a note; "man", he could be a man singing. Then for each pair: "better", a or b, the one you would rather hear sing, or same if you hear no real difference; "sure", 0 to 10;
"why", in plain words, what decides it; "worst", the one thing that most spoils the better one.`,
  each: object({ file: text, heard: { type: 'boolean' }, a: object(Object.fromEntries(MARKS.map(k => [k, mark]))), b: object(Object.fromEntries(MARKS.map(k => [k, mark]))),
    better: { type: 'string', enum: ['a', 'b', 'same'] }, sure: mark, why: text, worst: text }),
};

/** the same shuffle every time, so that a run can be carried on */
function shuffled(l, seed) {
  let x = seed * 2654435761 >>> 0; const out = [...l];
  for (let i = out.length - 1; i > 0; --i) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const k = x % (i + 1); [out[i], out[k]] = [out[k], out[i]]; }
  return out;
}

/** one listening: files under blind names in a folder of their own, and what was said of each */
function listen(kind, files, n, suits = '') {
  const K = KINDS[kind], dir = mkdtempSync(join(tmpdir(), 'ears-')); // (away from the repository: nothing there to read)
  for (const [name, file] of files) copyFileSync(file, join(dir, name + '.wav'));
  const schema = join(dir, 'answer.schema.json'), answer = join(dir, 'answer.json'); writeFileSync(schema, JSON.stringify(object({ takes: list(K.each) })));
  const names = kind === 'pair' || kind === 'which' || kind === 'voice' ? [...new Set(files.map(f => f[0].slice(0, -1)))] : files.map(f => f[0]);
  return new Promise(ok => {
    const c = spawn('codex', ['exec', '-C', dir, '--skip-git-repo-check', '-s', 'read-only', '-c', 'model_reasoning_effort=medium', '--output-schema', schema, '-o', answer, '-'], { stdio: ['pipe', 'ignore', 'pipe'] }); let last = '', late = false;
    c.stderr.on('data', d => { last = (last + d).slice(-300); });
    const timer = setTimeout(() => { late = true; c.kill(); }, 20 * 60e3);
    c.on('error', () => ok(null));
    c.on('close', () => { clearTimeout(timer); let r = null; try { r = read(answer).takes; } catch { console.log(late ? 'no answer in twenty minutes' : 'no answer: ' + last.trim().split('\n').at(-1)); } rmSync(dir, { recursive: true, force: true }); ok(r); });
    c.stdin.end((K.before ? RULES.split('\n').slice(0, -1).join('\n') + '\n' + K.before : RULES) + '\n' + K.ask + '\nThe files, one answer for each, "file" being its name without .wav: ' + names.join(', ') + '\n' + suits);
  });
}

const bare = f => String(f).replace(/\.wav$/, '').replace(/.*\//, '');

async function run(kind, companies, keep) {
  const todo = companies.slice(0, +opt('most', 40)); let next = 0, bad = 0;
  await Promise.all(Array.from({ length: +opt('jobs', 3) }, async () => {
    while (next < todo.length) {
      const n = next++, c = todo[n], said = await listen(kind, c.files, n, c.suits);
      if (!said || !keep(c, new Map(said.map(s => [bare(s.file), s])))) { ++bad; console.log('listening ' + (n + 1) + ' thrown away'); if (bad > 5 && bad > n / 2) { console.error('too many bad listenings: stopped'); next = todo.length; } } else console.log('listening ' + (n + 1) + ' of ' + todo.length);
    }
  }));
  if (companies.length > todo.length) console.log((companies.length - todo.length) + ' listenings are left: run it again');
}

const rounds = Array.from({ length: +opt('rounds', 2) }, (_, i) => i + 1), sizeOf = kind => +opt('company', KINDS[kind].company);
const cut = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

/** companies of n pairs in which no take is heard twice */
function dealt(l, n) {
  const out = [];
  for (const p of l) { const to = out.find(c => c.length < n && !c.some(q => q.a === p.a || q.b === p.b)); if (to) to.push(p); else out.push([p]); }
  return out;
}

if (what === 'hear') {
  const takes = read(input), kind = takes[0].kind, done = existsSync(output) ? read(output) : {}, file = join(root, 'build/listen/anchors.json');
  const anchors = existsSync(file) ? read(file).filter(a => a.kind === kind) : [], companies = [];
  for (const round of rounds) {
    const left = shuffled(takes.filter(t => !(done[t.id]?.said || []).some(s => s.round === round)), round);
    cut(left, sizeOf(kind)).forEach((l, i) => {
      const some = shuffled(anchors, round * 100 + i).slice(0, 2), all = shuffled([...l.map(t => ({ t })), ...some.map(a => ({ a }))], round * 1000 + i);
      companies.push({ round, all, files: all.map((x, k) => ['s' + (k + 1), (x.t || x.a).file]) });
    });
  }
  await run(kind, companies, (c, said) => {
    const met = Date.now().toString(36); // (who was heard together)
    if (c.all.some((x, k) => { const s = said.get('s' + (k + 1)); return x.a && (!s || !s.heard || s.real < x.a.low || s.real > x.a.high); })) return false;
    c.all.forEach((x, k) => {
      const s = said.get('s' + (k + 1)); if (!x.t || !s || !s.heard) return;
      const { file: _, heard: __, ...rest } = s, d = done[x.t.id] ||= { ...x.t, said: [] }; d.said.push({ round: c.round, met, seat: k + 1, ...rest });
    });
    writeFileSync(output, JSON.stringify(done, null, 1)); return true;
  });
} else if (what === 'pairs' || what === 'which' || what === 'voices') {
  const sort = { pairs: 'pair', which: 'which', voices: 'voice' }[what], pairs = read(input), done = existsSync(output) ? read(output) : {}, companies = [];
  for (const round of rounds) {
    const left = shuffled(pairs.filter(p => !(done[p.id]?.said || []).some(s => s.round === round)), round);
    dealt(left, sizeOf(sort) / 2).forEach(l => {
      const turned = p => (sort === 'which' ? pairs.indexOf(p) % 2 === 1 : shuffled([0, 1], p.id.length * 7 + p.id.charCodeAt(0))[0] === 1) === (round === 1);
      const suits = l.map((p, k) => (SUITS[p.suits] ? 'p' + (k + 1) + ' is ' + SUITS[p.suits] + '.\n' : '')).join('');
      companies.push({ round, l, turned, suits, files: l.flatMap((p, k) => [['p' + (k + 1) + 'a', turned(p) ? p.b : p.a], ['p' + (k + 1) + 'b', turned(p) ? p.a : p.b]]) });
    });
  }
  await run(sort, companies, (c, said) => {
    c.l.forEach((p, k) => {
      const s = said.get('p' + (k + 1)); if (!s || !s.heard) return;
      const better = s.better === 'same' ? 'same' : (s.better === 'a') === c.turned(p) ? 'b' : 'a', d = done[p.id] ||= { ...p, said: [] };
      const faults = s.faults_a ? { faults: c.turned(p) ? { a: s.faults_b, b: s.faults_a } : { a: s.faults_a, b: s.faults_b } } : {};
      const marks = s.a ? { marks: c.turned(p) ? { a: s.b, b: s.a } : { a: s.a, b: s.b }, worst: s.worst } : {};
      d.said.push({ round: c.round, better, sure: s.sure, why: s.why, ...marks, lost: s.lost, known: s.known, ...faults, heardAs: c.turned(p) ? 'b first' : 'a first' });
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
} else { console.error('hear, pairs, which, voices, words or list: see the top of this file'); process.exit(1); }
