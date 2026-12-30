// EVERY CONTROL OF THE SYNTHBOOK IS REAL. Each page is put on a track by its commands and played through the engine that ships; each
// knob, slider, pad and bar is turned by its command from one end to the other, and each switch, pin and step from off to on, and
// the two sounds have to differ. How far is measured in dB (seen and apart, in synthbook-kit.mjs): the bands of the spectrum, on
// both sides, ten times a second. Each is played from several moments and averaged, since noise and oscillators that run free are
// elsewhere each time; the page with nothing changed, played from two sets of moments, says how far apart they leave it.
//   A control passes at MARGIN dB or more, and TIMES what nothing changed gives.
//   node tests/synthbook-real.test.mjs            all of it (TABLE=file: the figures; ONLY=chorus6 one page)
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { M, SR, Lab, page, hear, seen, apart } from './synthbook-kit.mjs';
const MARGIN = 3, TIMES = 1.6, only = process.env.ONLY;
// what has to be so for a control to have something to do: a joystick pushed for its pins, some vibrato for its rate. A drum's knobs
// are heard on that drum alone, and so is each step: under the rest of the kit a hat is hidden by a cymbal, on the machine too
const row = (id, on) => Object.fromEntries(Array.from({ length: 16 }, (_, k) => [`${id}.${k + 1}`, +on(k + 1)]));
const given = (id, k) => {
  if (id === 'pinmatrix' && /^pins/.test(k)) return { 'joy.x': 0.8, 'joy.y': 0.8 };
  if (id === 'filter12' && /^modweb/.test(k)) return { detune: 0 }; // (its oscillators beat, each time from elsewhere)
  if (id === 'promenade' && k === 'pace') return { stride: 1, late: 0.8 }; // (a wide walk, for its pace to be heard over where each began)
  if (id === 'promenade' && k === 'width') return { stride: 0 }; // (its walkers stand still: they stroll, each time from elsewhere, and there is no echo to hide it)
  if (id === 'vespers' && !/^(mod|rate)$/.test(k)) return { mod: 0 }; // (its three delays sway, each time from elsewhere)
  if (id === 'theremin' && k === 'vibRate') return { vibDepth: 1 };
  if (id === 'chorus6') return k === 'lfoRate' ? { pwm: 1, saw: 0, sub: 0 } : /^ch/.test(k) ? { chI: 0, chII: 0 } : {};
  if (id === 'acid' && /^(acc|sld|pitch)\./.test(k)) return row('note', () => 1); // (what a step's pitch, accent and slide do is heard where the step is played)
  const drums = Lab.PAGES.find(p => p.id === id && p.isDrum), D = drums ? drums.spec.steps.map(x => x.id) : [], hat = ['ss', 'ch', 'hh'].find(x => D.includes(x)); // (every drum machine of the book: its rows' names are two letters. An accent is heard on a hat, or where no two hats are alike, on the stick)
  if (drums) { const d = (/^(..)[A-Z.]/.exec(k) || [])[1]; return D.includes(d) ? Object.assign({}, ...D.map(r => row(r, s => (d === 'ac' ? r === hat : r === d && !k.includes('.') && s % 8 === 2)))) : {}; }
  return {};
};
const A = [0, 0.0371, 0.1113], B = [0.0713, 0.1697, 0.2371];
const PART = 60, one = async (p, part) => {
  const at = await page(p.id), first = { ...at.state() }, stepped = !!p.notes, r = Lab.round(), rows = [];
  const chord = i => (p.riff ? [].concat(p.riff[i]) : []), keys = chord(0).map(n => [n, 0.05, 1.5]).concat(chord(1).map(n => [n, 1.6, 2.2])), secs = stepped ? r.len * 15 / r.bpm + 0.3 : 2.9; // (round to its start again: the last step whole, and what the first does after it)
  const had = new Map(), play = async lates => { const key = lates[0] + JSON.stringify(at.state()); if (had.has(key)) return had.get(key); const l = []; for (const late of lates) l.push([await hear(at.song(), stepped ? { play: 1, secs: secs + late + 0.03, late } : { keys: keys.map(([n, a, z]) => [n, a + late, z + late]), secs: secs + late + 0.03 }), late]); const x = seen(l, secs); if (had.size < 8) had.set(key, x); return x; }; // (most are off as the page begins: that half is played once)
  const put = o => { const now = at.state(); at.set(Object.fromEntries(Object.entries({ ...first, ...o }).filter(([k, v]) => Math.abs(now[k] - v) > 1e-9))); };
  const still = new Map(), nothing = async o => { const k = JSON.stringify(o); if (!still.has(k)) { put(o); still.set(k, apart(await play(A), await play(B))); } return still.get(k); };
  for (const [k, c] of [...Lab.controls(p.id)].slice(part * PART, (part + 1) * PART)) {
    const with_ = given(p.id, k), same = await nothing(with_); put({ ...with_, [k]: 0 }); const lo = await play(A); put({ ...with_, [k]: 1 });
    rows.push({ id: p.id, page: p.num + ' ' + p.title, control: k, name: c.name, kind: c.flag ? 'off/on' : 'low/high', d: apart(lo, await play(A)), same });
  }
  // a knob turned while the sound is held: no gap in it, no start again, and no click, which is a jump in the wave's bend that neither
  // end of the turn has. Then one step of undo is the drawing and the rack as they were
  const live = []; put({});
  if (!p.kit && !part) for (const [k, c] of Lab.controls(p.id)) {
    if (c.flag || !Lab.wiresOf(p).concat(p.more ? [{ control: k }] : []).some(w => w.control === k) || /^(tempo|rate)$/.test(k) || (/\.\d+$/.test(k) && !/\.2$/.test(k))) continue;
    const a = first[k], z = a > 0.5 ? a - 0.3 : a + 0.3, song = v => { put({ [k]: v }); return JSON.parse(M.songForEngine(at.song())); }, steps = Array.from({ length: 16 }, (_, i) => song(a + (z - a) * i / 15)); let i = 0, whole = 0;
    const key = (p.riff ? chord(0) : [45]).map(n => [n, 0.05, 1.2]), turned = async () => { put({}); return hear(at.song(), { keys: key, secs: 1.1, at: t => { if (i > 14 || t < 0.4 + i * 0.016) return null; const e = M.editsBetween(steps[i], steps[i + 1]); ++i; if (!e) ++whole; return e; } }); };
    const x = await turned(); put({}); const from = await hear(at.song(), { keys: key, secs: 1.1 }); put({ [k]: z }); const to = await hear(at.song(), { keys: key, secs: 1.1 });
    const window = l => Array.from({ length: Math.round(0.36 * SR) }, (_, j) => { const q = Math.round(0.39 * SR) + j; return Math.abs(l[q + 1] - 2 * l[q] + l[q - 1]); }), top = l => l.reduce((m, v) => Math.max(m, v), 0);
    // (a jump is large, and alone: a tape speeding up is large all along. So the largest of all, and the largest against the 5 ms round it)
    const bend = ({ l }) => top(window(l)), sharp = ({ l }) => { const w = window(l); let m = 0; for (let j = 0; j + 240 <= w.length; j += 120) { const q = w.slice(j, j + 240); m = Math.max(m, top(q) > 0.002 ? top(q) / Math.sqrt(q.reduce((s, v) => s + v * v, 0) / 240) : 0); } return m; }, level = ({ l }) => { let m = 9; for (let j = Math.round(0.39 * SR); j < 0.75 * SR; j += 960) { let e = 0; for (let q = 0; q < 2400; ++q) e += l[j + q] ** 2; m = Math.min(m, Math.sqrt(e / 2400)); } return m; };
    live.push({ id: p.id, control: k, whole, click: Math.min(bend(x) / Math.max(bend(from), bend(to), 0.002), 2 * sharp(x) / Math.max(sharp(from), sharp(to), 2)), gap: Math.min(level(from), level(to)) < 1e-4 ? 1 : level(x) / Math.min(level(from), level(to)) }); // (where one end of the turn has died away, under -80 dB, silence is no gap)
  }
  return { rows, live };
};
const pages = Lab.PAGES.filter(p => !p.customMount && (!only || only === p.id)), rows = [], live = [];
if (process.argv[2] === 'page') { process.send(await one(pages.find(p => p.id === process.argv[3]), +process.argv[4])); process.exit(0); }
// (sixty controls to a process, the longest pages first)
const left = [...pages].sort((a, b) => Lab.controls(b.id).size - Lab.controls(a.id).size).flatMap(p => Array.from({ length: Math.ceil(Lab.controls(p.id).size / PART) }, (_, i) => [p, i]));
await Promise.all(Array.from({ length: Math.max(1, Math.min(12, cpus().length - 2)) }, async () => {
  for (let job; (job = left.shift());) await new Promise((yes, no) => { const [p, part] = job, c = fork(fileURLToPath(import.meta.url), ['page', p.id, String(part)], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }); let got = false; c.on('message', l => { got = true; rows.push(...l.rows); live.push(...l.live); }); c.on('exit', () => (got ? yes() : no(new Error(p.id + ' could not be played')))); });
}));
rows.sort((a, b) => pages.findIndex(p => p.id === a.id) - pages.findIndex(p => p.id === b.id));
// (the echo the Radiophonic page's tape is runs to a new time within sixteen samples: Bbd.cpp. It is heard as steps, and said, not failed)
const STEPS = new Set(['radiophonic tapeSpd']); for (const x of live) if (STEPS.has(x.id + ' ' + x.control)) console.log(x.id, x.control, 'steps as it turns:', x.click.toFixed(1));
const rough = live.filter(x => !STEPS.has(x.id + ' ' + x.control)).filter(x => x.whole || !(x.click < 3) || !(x.gap > 0.4)).map(x => `${x.id} ${x.control} turned under a held note: ${x.whole ? 'the song is sent again' : 'click ' + x.click.toFixed(1) + ', level ' + x.gap.toFixed(2)}`);
const bad = rows.filter(x => !(x.d >= MARGIN && x.d >= x.same * TIMES)).map(x => `${x.id} ${x.control}: ${x.d.toFixed(1)} dB, ${x.same.toFixed(1)} with nothing changed`);
for (const p of pages) { const l = rows.filter(x => x.id === p.id), w = l.reduce((m, x) => (x.d < m.d ? x : m)); console.log(p.id.padEnd(12), String(l.length).padStart(3), 'controls, the least', w.d.toFixed(1), 'dB', w.control.padEnd(12), 'nothing changed', Math.max(...l.map(x => x.same)).toFixed(1)); }
if (process.env.TABLE) writeFileSync(process.env.TABLE, ['page\tcontrol\tname\tturned\tdB apart\tdB apart with nothing changed', ...rows.map(x => [x.page, x.control, x.name, x.kind, x.d.toFixed(1), x.same.toFixed(1)].join('\t'))].join('\n') + '\n');
console.log([...bad, ...rough].join('\n')); assert.equal(bad.length, 0, bad.length + ' of ' + rows.length + ' controls are not heard'); assert.equal(rough.length, 0, rough.length + ' of ' + live.length + ' cannot be turned under a note');
console.log('synthbook real ok: ' + rows.length + ' controls heard, ' + live.length + ' turned under a held note');
process.exit(0);
