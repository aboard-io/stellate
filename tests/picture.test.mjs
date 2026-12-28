// An effect's PICTURE (docs/PICTURES.md): the grammar (picture KIND, handle KNOB ROLE, ui/os/core/spl-effect.js) with
// its plain-language mistakes, and the probe (S88Effect.probe): the effect's own compiled program run on the test
// signal for its kind. The factory ECHO's taps land where TIME says, each lower by FEEDBACK; a filter's response falls
// past its cutoff; DRIVE's transfer bends; TREMOLO's and AUTOPAN's cycles last as their controls say; AUTOPAN's field
// leans as PHASE turns. Deterministic, cached, bounded for a costly or runaway effect.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { splNames, splRead } from '../tools/spl_files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console }); ctx.window = ctx;
for (const f of ['micro.js', 'micro-frame.js', 'spl.js', 'spl-bands.js', 'spl-effect.js']) vm.runInContext(readFileSync(join(root, 'ui/os/core/' + f), 'utf8'), ctx);
const E = ctx.S88Effect, S = ctx.S88Spl;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const json = x => JSON.stringify(x);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---- the grammar
// The original editable circuits remain useful input signals for the probe.
const circuit = name => JSON.parse(readFileSync(join(root, 'ui/micro', name + '.json'), 'utf8')).spl;
const lesson = splRead('lessons', 'echo').match(/^effect "SPL ECHO"[^]*?^end$/m)[0];
const echo = lesson.replace(/^[ \t]*(picture|handle) .*\n/gm, ''); // (the grammar tried on ECHO as it was, its own lines taken out)
const withLines = (src, lines) => src.replace('  line echoL = 2', lines + '\n  line echoL = 2');
{
  const r = E.from(withLines(echo, '  picture taps\n  handle TIME across\n  handle FEEDBACK up\n  handle TONE shade'));
  check(json(r.face.picture) === json({ kind: 'taps', handles: [{ knob: 'TIME', k: 0, role: 'across' }, { knob: 'FEEDBACK', k: 1, role: 'up' }, { knob: 'TONE', k: 2, role: 'shade' }] }),
    'picture taps and three handles read into the face: ' + json(r.face.picture));
  const plain = E.from(echo);
  check(plain.face.picture === undefined, 'an effect with no picture line keeps what it has');
  check(json(plain.prog.code) === json(r.prog.code) && json(plain.knobs) === json(r.knobs) && json(plain.prog.defaults) === json(r.prog.defaults),
    'the picture lines change no instruction, knob or default');
  const before = E.from(withLines(echo, '  handle MIX up\n  picture transfer'));
  check(json(before.face.picture) === json({ kind: 'transfer', handles: [{ knob: 'MIX', k: 3, role: 'up' }] }), 'a handle written before its picture line');
}
// each mistake, said plainly at its line (the line's own text given)
const fails = [
  ['  picture taps\n  picture cycle\n  handle TIME across', 'Choose one picture.', 'picture cycle'],
  ['  picture radar\n  handle TIME across', 'Use picture taps, response, transfer, cycle, field, dip, loudness, curve, harmonics, filter, contour, notes, sawmill or camshaft.', 'picture radar'],
  ['  picture taps\n  handle TIME sideways', 'Use handle KNOB across, up, shade or width.', 'handle TIME sideways'],
  ['  picture taps\n  handle TIME', 'Use handle KNOB across, up, shade or width.', 'handle TIME'],
  ['  picture taps\n  handle SPEED across', 'Declare knob SPEED first.', 'handle SPEED across'],
  ['  picture taps\n  handle TIME across\n  handle MIX across', 'Give each role one handle. across is taken.', 'handle MIX across'],
  ['  picture taps\n  handle TIME across\n  handle TIME up', 'Give TIME one handle.', 'handle TIME up'],
  ['  handle TIME across', 'Add a picture line for the handles: picture taps, response, transfer, cycle, field, dip, loudness, curve, harmonics, filter, contour, notes, sawmill or camshaft.', 'handle TIME across'],
  ['  picture taps', 'Add one to three handle lines, like handle TIME across.', 'picture taps'],
];
for (const [lines, want, text] of fails) {
  const src = withLines(echo, lines), at = src.split('\n').findIndex(l => l.trim() === text) + 1;
  try { E.from(src); check(false, JSON.stringify(lines) + ' fails'); }
  catch (e) { check(e.message === want && e.line === at, JSON.stringify(lines) + ': ' + want + ' at line ' + at + ' (' + e.line + ': ' + e.message + ')'); }
}
{
  // four handles, a handle on a switch, a handle on a knob with no control
  const four = 'effect FOUR\n  knob A = 10\n  knob B = 20\n  knob C = 30\n  knob D = 40\n  control A "A" linear 0 1 ""\n  control B "B" linear 0 1 ""\n  control C "C" linear 0 1 ""\n  control D "D" linear 0 1 ""\n  picture field\n  handle A across\n  handle B up\n  handle C shade\n  handle D width\n  left = left * A\nend';
  try { E.from(four); check(false, 'four handles fail'); } catch (e) { check(e.message === 'Use one to three handles.' && e.line === 14, 'four handles: ' + e.line + ' ' + e.message); }
  const sw = 'effect SW\n  knob A = 10\n  switch A "On"\n  picture field\n  handle A across\n  left = left * A\nend';
  try { E.from(sw); check(false, 'a handle on a switch fails'); } catch (e) { check(/^A handle moves a number/.test(e.message) && e.line === 5, 'a handle on a switch: ' + e.message); }
  const bare = 'effect BARE\n  knob A = 10\n  picture field\n  handle A across\n  left = left * A\nend';
  try { E.from(bare); check(false, 'a handle on a knob without a control fails'); } catch (e) { check(e.message === 'Declare a control for A before its handle.' && e.line === 4, 'a handle needs its control: ' + e.message); }
}
{
  // the editor's words: completion inside an effect offers the lines, the kinds and the roles
  const sc = S.scope('effect "X"\n  knob A = 1\n');
  check(['picture', 'handle', 'taps', 'response', 'transfer', 'cycle', 'field', 'across', 'up', 'shade', 'width'].every(w => sc.words.includes(w)), 'completion knows picture, handle, the kinds and the roles');
  check(json([...E.PICTURES]) === json(['taps', 'response', 'transfer', 'cycle', 'field']) && json([...E.ROLES]) === json(['across', 'up', 'shade', 'width']), 'the five kinds and four roles');
}

// ---- the probe
const current = new Set(splNames('effects'));
const read = name => E.from(name === 'echo' ? lesson :
  current.has(name) ? splRead('effects', name) : circuit(name));
{
  const r = read('echo'), units = k => S.controlNumber(r.face.controls[0], k / 100) / 4; // (TIME in sixteenths, as beats)
  for (const [time, fb, tone] of [[20, 45, 60], [40, 80, 20], [0, 60, 90]]) {
    const d = E.probe(r, [time, fb, tone, 50], 'taps'), rep = d.taps.filter(q => q.t > 0.01), step = units(time);
    check(d.ok && !d.short && rep.length >= 2, 'ECHO ' + [time, fb, tone] + ': repeats measured: ' + json(d.taps));
    check(rep.every((q, i) => near(q.t, step * (i + 1), 0.03)), 'its taps land every ' + step + ' beats, as TIME says: ' + json(rep.map(q => +q.t.toFixed(3))));
    check(rep.every((q, i) => !i || (q.level < rep[i - 1].level && q.level <= rep[i - 1].level * fb / 100 * 1.02 && q.level > rep[i - 1].level * fb / 100 * 0.3)), 'each lower by FEEDBACK: ' + json(rep.map(q => +q.level.toFixed(3))));
    check(rep.every((q, i) => !i || q.tone <= rep[i - 1].tone + 1e-9), 'each as dark or darker: ' + json(rep.map(q => +q.tone.toFixed(3))));
    const dry = d.taps.find(q => q.t < 0.01); check(!!dry && near(dry.level, 0.5, 0.01), 'the dry click at 0, at half (MIX 50)');
    check(d.env.length === 128 && near(d.beats, 4, 1e-9), 'the level along four beats, 128 points');
  }
  const dark = E.probe(r, [20, 60, 0, 50], 'taps'), bright = E.probe(r, [20, 60, 100, 50], 'taps');
  check(dark.taps[2].tone < bright.taps[2].tone - 0.05, 'TONE darkens the repeats: ' + dark.taps[2].tone.toFixed(3) + ' < ' + bright.taps[2].tone.toFixed(3));
  const slow = E.probe(r, [20, 45, 60, 50], 'taps', { bpm: 60 });
  check(near(slow.taps.filter(q => q.t > 0.01)[0].t, 1, 0.03), 'counted in beats at any tempo');
}
{
  const r = read('zdf-filter'), hzOf = k => S.controlNumber(r.face.controls[0], k / 100);
  for (const cut of [40, 60, 75]) {
    const d = E.probe(r, [cut, 30, 0, 0], 'response'), fc = hzOf(cut), at = f => d.db[d.hz.findIndex(h => h >= f)];
    const corner = d.hz.find((h, i) => d.db[i] < d.db[0] - 3);
    check(d.hz.length === 64 && d.db.length === 64 && d.hz.every((h, i) => !i || h > d.hz[i - 1]), '64 log-spaced gains');
    check(near(d.db[0], 0, 1) && corner > fc / 1.4 && corner < fc * 1.4, 'the low-pass is flat below and 3 dB down near its cutoff ' + Math.round(fc) + ' Hz: ' + Math.round(corner));
    if (fc * 4 < d.hz[63]) check(at(fc * 4) < -12, 'and falls past it: ' + at(fc * 4).toFixed(1) + ' dB two octaves up');
  }
  const res = E.probe(r, [50, 95, 0, 0], 'response'), top = Math.max(...res.db), fc = hzOf(50), peak = res.hz[res.db.indexOf(top)];
  check(top > 6 && peak > fc / 1.5 && peak < fc * 1.5, 'RESONANCE raises a peak at the cutoff: ' + top.toFixed(1) + ' dB at ' + Math.round(peak));
  const high = E.probe(r, [50, 0, 100, 0], 'response');
  check(high.db[0] < -20 && near(high.db[60], 0, 2), 'MODE 100 a high-pass: ' + high.db[0].toFixed(1) + ' low, ' + high.db[60].toFixed(1) + ' high');
}
{
  const r = read('drive');
  for (const drive of [0, 40, 100]) {
    const d = E.probe(r, [drive, 100, 0, 60], 'transfer'), y = d.y, g = S.controlNumber(r.face.controls[0], drive / 100);
    check(d.x.length === 65 && near(d.x[0], -1, 1e-9) && near(d.x[64], 1, 1e-9) && near(d.x[32], 0, 1e-9), '65 points from -1 to 1');
    check(y.every((v, i) => !i || v >= y[i - 1] - 0.01), 'DRIVE ' + drive + ': out rises with in');
    check(near(y[32], 0, 0.02) && y[64] > 0.1 && y[0] < -0.1, 'through the middle, both ways: ' + [y[0], y[32], y[64]].map(v => v.toFixed(3)));
    const slope0 = (y[33] - y[31]) / (2 / 32), slope1 = (y[64] - y[62]) / (2 / 32);
    check(slope1 < slope0 * 0.7, 'it bends: steeper at the middle than at the ends (' + slope0.toFixed(2) + ' against ' + slope1.toFixed(2) + ')');
    if (drive) check(slope0 > 1, 'gain ' + g.toFixed(1) + ' drives the middle steeper than 1: ' + slope0.toFixed(2));
  }
}
{
  const r = E.from(`effect PULSE
  knob RATE = 50
  knob DEPTH = 65
  let phase = beatPhase(1 / pow(2, 2 * RATE - 1))
  let gain = 1 - DEPTH * (0.5 - 0.5 * cos(6.2831853 * phase))
  left = left * gain
  right = right * gain
end`);
  for (const [rate, depth] of [[0, 100], [50, 65], [100, 30]]) {
    const d = E.probe(r, [rate, depth], 'cycle'), want = 2 ** (1 - rate / 50);
    check(d.gain.length === 128 && !d.flat && near(d.beats, want, want * 0.03), 'TREMOLO ' + rate + ': a cycle of ' + want + ' beats: ' + d.beats.toFixed(3));
    check(near(Math.max(...d.gain), 1, 0.05) && near(Math.min(...d.gain), 1 - depth / 100, 0.05), 'its gain from 1 down to ' + (1 - depth / 100) + ': ' + Math.min(...d.gain).toFixed(3));
  }
  const still = E.probe(r, [50, 0], 'cycle'); check(still.flat && still.gain.every(v => near(v, 1, 0.01)), 'no depth: flat');
}
{
  const r = read('autopan');
  for (const rate of [43, 57, 71]) {
    const d = E.probe(r, [rate, 100, 0, 0], 'cycle'), want = S.controlNumber(r.face.controls[0], rate / 100);
    const corr = d.left.reduce((a, v, i) => a + (v - 1) * (d.right[i] - 1), 0);
    check(near(d.beats, want, want * 0.03), 'AUTOPAN ' + rate + ': a trip of ' + want + ' beats: ' + d.beats.toFixed(3));
    check(corr < 0, 'left and right in turn');
  }
  const right = E.probe(r, [57, 100, 0, 25], 'field'), left = E.probe(r, [57, 100, 0, 75], 'field'), mid = E.probe(r, [57, 0, 0, 0], 'field');
  check(right.right > right.left * 2 && right.pan > 0.3, 'PHASE a quarter: the sound on the right: ' + json(right));
  check(left.left > left.right * 2 && left.pan < -0.3, 'three quarters: on the left: ' + json(left));
  check(near(mid.left, 1, 0.02) && near(mid.right, 1, 0.02) && mid.pan === 0 && mid.width < 0.01, 'no depth: in the middle, a point');
  const wide = E.probe(read('doubler'), null, 'field');
  check(wide.width > 0.3, 'a doubler is wide: ' + wide.width.toFixed(3));
}
{
  // the review's cases (docs/PICTURES.md): what each picture must show as its handle's knob turns
  const rising = xs => xs.every((v, i) => !i || v > xs[i - 1]);
  // a compressor's transfer, on a dB axis: its knee (where the slope falls under 0.75) where THRESHOLD says
  const knee = d => { for (let i = 1; i < d.x.length; ++i) if ((d.y[i] - d.y[i - 1]) / (d.x[i] - d.x[i - 1]) < 0.75) return d.x[i - 1]; return d.x[d.x.length - 1]; };
  for (const [name, lo, hi] of [['compressor', -60, 0], ['look-comp', -40, 0]]) {
    const r = read(name), defs = Array.from(r.prog.defaults).slice(0, r.knobs.length);
    const at = [10, 30, 50, 70].map(t => { const k = defs.slice(); k[0] = t; return { want: lo + (hi - lo) * t / 100, d: E.probe(r, k, 'transfer') }; });
    check(at.every(q => q.d.scale === 'db' && q.d.x[0] === -60), name + ': it remembers level, so its transfer is level against level in dB');
    check(at.every(q => Math.abs(knee(q.d) - q.want) <= 4), name + ': the knee where the threshold is: ' + json(at.map(q => [q.want, knee(q.d)])));
  }
  check(['drive', 'fuzz-2x', 'folder', 'tape'].every(n => !E.probe(read(n), null, 'transfer').scale), 'a drive, a fuzz, a folder and tape keep the linear -1 to 1 curve');
  // a string's response: its lowest tooth at the pitch, rising with it
  const tooth = d => { const top = Math.max(...d.db); return d.hz[d.db.findIndex(v => v > top - 4)]; }; // (the first band near the tallest)
  for (const [name, k, hz] of [['string', 0, t => 110 * Math.pow(2, 2 * t / 100)], ['plucked-string', 0, t => 440 * Math.pow(2, (28 + 0.6 * t - 69) / 12)], ['stiff-string', 0, t => 440 * Math.pow(2, (28 + 0.6 * t - 69) / 12)]]) {
    const r = read(name), defs = Array.from(r.prog.defaults).slice(0, r.knobs.length);
    const at = [30, 50, 70, 90].map(t => { const kk = defs.slice(); kk[k] = t; return [hz(t), tooth(E.probe(r, kk, 'response'))]; });
    check(at.every(([want, got]) => got > want / 1.3 && got < want * 1.3) && rising(at.map(q => q[1])), name + ': its lowest tooth at the pitch, rising with it: ' + json(at.map(q => q.map(Math.round))));
  }
  // WIDER: a centred sound stays centred, and widens with WIDTH; DOUBLER's SPREAD widens it too
  const wider = read('wider'), ww = [0, 25, 50, 75, 100].map(w => E.probe(wider, [w, 40, 0, 30], 'field'));
  check(ww.every(d => Math.abs(d.pan) < 0.05), 'WIDER pans nothing: ' + json(ww.map(d => +d.pan.toFixed(3))));
  check(rising(ww.map(d => d.width)) && ww[4].width < 1, 'its width rises with WIDTH, short of opposite sides: ' + json(ww.map(d => +d.width.toFixed(3))));
  const dbl = read('doubler'), dd = [0, 50, 100].map(v => { const k = Array.from(dbl.prog.defaults).slice(0, dbl.knobs.length); k[dbl.knobs.indexOf('SPREAD')] = v; return E.probe(dbl, k, 'field').width; });
  check(rising(dd), 'DOUBLER\'s SPREAD widens it: ' + json(dd.map(v => +v.toFixed(3))));
  // a chorus's cycle: read after it starts to sound, and moved by DEPTH
  for (const name of ['ensemble']) {
    const r = read(name), defs = Array.from(r.prog.defaults).slice(0, r.knobs.length), dk = r.knobs.indexOf('DEPTH');
    const cs = [0, 100].map(v => { const k = defs.slice(); k[dk] = v; return E.probe(r, k, 'cycle'); });
    check(cs.every(d => d.gain[0] > 0.1 && d.gain[1] > 0.1), name + ': its period read once it sounds, not from the silence before: ' + json(cs.map(d => d.gain.slice(0, 3).map(v => +v.toFixed(2)))));
    check(cs[0].gain.some((v, i) => Math.abs(v - cs[1].gain[i]) > 0.05), name + ': DEPTH changes it');
  }
  // a repeat on the window's very end is kept: TIME at its longest
  const e4 = E.probe(read('echo'), [100, 45, 60, 35], 'taps'), p4 = E.probe(read('ping-pong'), [100, 50, 50, 50], 'taps');
  check(e4.taps.some(q => near(q.t, 4, 0.05)), 'ECHO at 16/16: its repeat at 4 beats: ' + json(e4.taps.map(q => +q.t.toFixed(3))));
  check(p4.taps.length > 0, 'PING-PONG at its longest: a repeat: ' + json(p4.taps.map(q => +q.t.toFixed(3))));
  // ECHO's TONE shades its repeats over the rail: measured at 16 kHz, its third repeat dark at 10, its own colour at 50
  const band = t => t < 0.4 ? 0 : t < 0.75 ? 1 : 2, third = t => E.probe(read('echo'), [20, 60, t, 35], 'taps').taps.filter(q => q.t > 0.01)[2];
  check(E.probe(read('echo'), null, 'taps').sr === 16000, 'ECHO\'s taps measured at 16 kHz');
  check(band(third(10).tone) < band(third(50).tone) && band(third(50).tone) <= band(third(100).tone), 'TONE darkens its third repeat: ' + [10, 50, 100].map(t => third(t).tone.toFixed(2)));
  // a draft (a handle dragged): a quarter of the work, cached apart
  const tr = read('tremolo'), full = E.probe(tr, [0, 11, 50, 0], 'cycle'), draft = E.probe(tr, [0, 11, 50, 0], 'cycle', { draft: true });
  check(draft !== full && near(draft.beats, full.beats, full.beats * 0.05), 'a draft measured apart, the same period: ' + draft.beats.toFixed(3));
  // the cache keeps the 64 used last: one asked again and again stays
  const ec = read('echo'), keep = E.probe(ec, [7, 50, 50, 50], 'taps');
  for (let i = 0; i < 70; ++i) { E.probe(ec, [7, 50, 50, 50], 'taps'); E.probe(ec, [8 + i, 50, 50, 50], 'taps', { sr: 2000 }); }
  check(E.probe(ec, [7, 50, 50, 50], 'taps') === keep, 'the one used last kept, past 64 others');
}
{
  // pure, deterministic, cached; bounded
  const a = read('echo'), b = read('echo');
  check(json(E.probe(a, [33, 50, 50, 50], 'taps')) === json(E.probe(b, [33, 50, 50, 50], 'taps')), 'the same knobs, the same picture, every time');
  check(E.probe(a, [33, 50, 50, 50], 'taps') === E.probe(a, [33, 50, 50, 50], 'taps'), 'asked again, the one measured (cached by the knobs)');
  const costly = read('vinyl'), t0 = Date.now(), d = E.probe(costly, null, 'taps');
  check(d.short && Date.now() - t0 < 3000, 'a costly effect is measured short and bounded: ' + (Date.now() - t0) + ' ms');
  const wild = E.from('effect WILD\n  state y = 1\n  y = y * 4\n  left = y\n  right = 0 - y\nend');
  const all = ['taps', 'response', 'transfer', 'cycle', 'field'].map(k => E.probe(wild, null, k));
  const finite = x => typeof x === 'number' ? Number.isFinite(x) : x && typeof x === 'object' ? Object.values(x).every(finite) : true;
  check(all.every(finite), 'a runaway effect gives finite pictures');
  let threw = ''; try { E.probe(a, null, 'radar'); } catch (e) { threw = e.message; }
  check(threw === 'A picture is taps, response, transfer, cycle, field or harmonics.', 'a kind it does not know is said');
}
{
  // every effect that declares a picture: the real parser takes its lines, and its picture, measured at the defaults,
  // is there and finite and moves when each handle's knob is turned (at 10, 30, 70 and 90) (docs/PICTURES.md)
  const vec = d => d.kind === 'taps' ? [...d.taps.flatMap(q => [q.t, q.level, q.tone]), ...d.env] : d.kind === 'response' ? d.db
    : d.kind === 'transfer' ? d.y : d.kind === 'cycle' ? [d.beats, ...d.left, ...d.right] : [d.left, d.right, d.pan, d.width];
  const there = d => d.kind === 'taps' ? d.taps.length > 0 : d.kind === 'response' ? d.db.some(x => x > -90) : d.kind === 'transfer' ? d.y.some(x => Math.abs(x) > 1e-4)
    : d.kind === 'cycle' ? !d.flat && d.gain.some(x => x > 1e-4) : d.left + d.right > 1e-4;
  const moved = (a, b) => { const x = vec(a), y = vec(b); return x.length !== y.length || x.some((v, i) => Math.abs(v - y[i]) > 1e-3); };
  let n = 0;
  const files = splNames('effects').map(name => [name, splRead('effects', name)]);
  const { readdirSync } = await import('node:fs');
  for (const file of readdirSync(join(root, 'ui/micro'))) {
    const name = file.replace(/\.json$/, '');
    if (!files.some(([id]) => id === name)) files.push([name, circuit(name)]);
  }
  for (const [name, src] of files) {
    if (!/^\s*(picture|handle)\s/m.test(src)) continue;
    let r; try { r = E.from(src); } catch (e) { check(false, name + ': its picture lines read: line ' + e.line + ': ' + e.message); continue; }
    // (drawn from the settings and the sound as it plays: nothing to probe, ui/kit/fx-dip.js. The one beside it may be)
    const pic = E.DRAWN.includes(r.face.picture.kind) ? r.face.beside : r.face.picture; if (!pic || E.DRAWN.includes(pic.kind)) continue;
    // The probe runs SPL. A native lab has its own engine and picture tests.
    if (r.face.native) {
      check(pic.handles.every(h => r.knobs[h.k] === h.knob), name + ': its native handles have controls');
      continue;
    }
    const defs = Array.from(r.prog.defaults).slice(0, r.knobs.length), base = E.probe(r, defs, pic.kind);
    if (!(vec(base).every(Number.isFinite) && there(base))) { check(false, name + ': a ' + pic.kind + ' picture at its defaults'); continue; }
    for (const h of pic.handles) {
      // (two settings at least of four away from the default: a crush finer than the picture's 65 points, or a choice
      // that reads the same at 10 as at 0, may leave one of them unmoved)
      const at = [10, 30, 70, 90].filter(v => Math.abs(defs[h.k] - v) >= 5).map(v => { const k = defs.slice(); k[h.k] = v; return E.probe(r, k, pic.kind); });
      if (!at.every(d => vec(d).every(Number.isFinite) && there(d))) check(false, name + ': its ' + pic.kind + ' there as ' + h.knob + ' turns');
      if (at.filter(d => moved(base, d)).length < 2) check(false, name + ': ' + h.knob + ' moves its ' + pic.kind + ' at two settings');
    }
    ++n;
  }
  check(n >= 30, n + ' effects declare a picture: each read, measured and moved by its handles');
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
