// WHY a chord (ui/os/music/chord-why.js): in every key and seven scales, each thing said of an offered chord or of an
// inversion is checked here against the notes, by a reading of its own. The core alone, no page.
//   node tests/chord-why.test.mjs
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0, claims = 0;
const check = (ok, what) => { if (!ok) ++failures; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
/** many small checks, said only when one fails */
const claim = (ok, what) => { ++claims; if (!ok && ++failures < 40) console.log('FAIL ' + what()); };

const H = createRequire(import.meta.url)(join(root, 'tests', 'headless.js')).boot();
await H.ready;
const { S88: M, S88Chords: C, S88ChordWhy: W, S88L10n: L } = globalThis.window;
const mod = n => ((n % 12) + 12) % 12, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = name => mod(PC[name[0]] + (name.match(/#/g) || []).length - (name.slice(1).match(/b/g) || []).length);
/** 'I vi:M7:2': degree, kind, inversion */
const chords = text => text.split(' ').map(x => { const [d, q, inv] = x.split(':'); return { deg: d.replace(/[iv]+/, m => m.toUpperCase()), q: q || (/^[b#]*[iv]/.test(d) ? 'MIN' : 'MAJ'), inv: +inv || 0, beats: 4 }; });
const words = r => [L.t(r.head, r.a), L.t(r.says, r.a)];
const C_MAJ = { key: 0, scale: 'MAJOR' };

// ---- the case it was made for: why go from C to Am7, and why with E below
{
  const l = chords('I vi:M7:2 IV'), why = W.at(l, C_MAJ, 1), [head, says] = words(why);
  check(why.id === 'keeps-all' && head === 'Keep the sound of C', 'C to Am7: ' + head + '. ' + says);
  check(why.facts.shared.join() === 'C,E,G' && why.facts.added.join() === 'A', 'C, E and G are in both, and A is new');
  const inv = W.inversions(l, C_MAJ, 1), e = inv.find(v => v.inv === 2);
  check(e.on && e.name === 'Am7/E' && e.why.id === 'steps-on' && words(e.why)[1] === 'The bass steps up from E to F.', 'with E below: ' + words(e.why)[1]);
  check(inv.map(v => v.name).join(' ') === 'Am7/G Am7 Am7/C Am7/E', 'in the order of the lowest note: ' + inv.map(v => v.name).join(' '));
}
// ---- the reasons, each in a place that calls for it
const reason = (text, i, id, scale = 'MAJOR') => { const w = W.at(chords(text), { key: 0, scale }, i); check(w && w.id === id, text + ' at ' + (i + 1) + ': ' + (w ? w.id + (w.id === id ? '' : ', not ' + id) : 'none')); };
reason('V:7 I', 1, 'arrives'); reason('V:7 vi', 1, 'not-yet'); reason('V:7 VI:MAJ', 1, 'not-yet', 'MINOR'); reason('I VI:7 ii', 1, 'own-pull'); reason('I VI:7 IV', 1, 'points');
reason('IV iv I', 1, 'darkens'); reason('I iv I', 1, 'borrowed-four'); reason('I #I:DIM ii', 1, 'slips'); reason('IV I:SUS4 I', 1, 'waits'); reason('IV I:SUS4 I', 2, 'settles');
reason('I I:MAJ7', 1, 'shimmers'); reason('I I:7 IV', 1, 'leans-on'); reason('i i:M7', 1, 'widens', 'MINOR'); reason('I V:SUS4 vi', 1, 'open'); reason('I bVI', 1, 'one-thread');
reason('i IV', 1, 'bright-four', 'DORIAN'); reason('I bVII', 1, 'borrowed'); reason('I VII', 1, 'seven-below', 'MIXOLYDIAN'); reason('I I::1 IV', 1, 'under'); reason('I I IV', 1, 'again');
reason('I:7 IV:7 I:7', 1, 'blues-four'); reason('vi:M7 I', 1, 'lets-go'); reason('i II', 1, 'two-above', 'PHRYGIAN');
reason('i bII', 1, 'above-home', 'DORIAN'); reason('i:M7 i', 1, 'lets-go', 'MINOR'); reason('i i:MIN9', 1, 'colours', 'MINOR');
// the first chord of all has its root lowest, and turns up from there: in every key
check([...Array(12).keys()].every(key => W.inversions(chords('I:MAJ7 V'), { key, scale: 'MAJOR' }, 0).map(v => v.inv).join() === '0,1,2,3'), 'the first chord goes up from its root');
const turn = (text, i, id) => { const l = chords(text), v = W.inversions(l, C_MAJ, i).find(x => x.on); check(v && v.why.id === id, text + ', its bass: ' + (v ? v.why.id : 'none')); };
turn('ii I::2 V I', 1, 'waits'); turn('I V::2 I::1', 1, 'passes'); turn('I IV::2 I', 1, 'rocks'); turn('IV V:7:3 I::1', 1, 'seventh-falls'); turn('I I::1 IV', 1, 'steps-on');

// ---- in every key and scale, after and before every chord of the scale: nothing is said that the notes do not do
const SCALES = ['MAJOR', 'MINOR', 'DORIAN', 'MIXOLYDIAN', 'PHRYGIAN', 'HARMONIC MIN', 'PENTA MINOR'], ids = new Set(), kinds = [];
const testFacts = (l, s, b, i, f, say) => {
  const V = C.voiced(l, s), a = V[b].notes, x = V[i].notes, up = [a.slice(1), x.slice(1)];
  claim(f.stay.length === up[0].filter(n => up[1].includes(n)).length, () => say() + ': as many stay as sound in both');
  claim(f.stay.every(n => up[0].some(m => mod(m) === pcOf(n) && up[1].includes(m))), () => say() + ': what stays sounds in both: ' + f.stay);
  claim(f.moves.every(m => up[0].some(n => mod(n) === pcOf(m.from) && up[1].includes(n + m.by) && mod(n + m.by) === pcOf(m.to))), () => say() + ': what moves goes there');
  claim(f.stay.length + f.moves.length + f.gone.length === up[0].length && f.stay.length + f.moves.length + f.come.length === up[1].length, () => say() + ': every note is accounted for');
  claim(f.bass.by === x[0] - a[0] && pcOf(f.bass.to) === mod(x[0]), () => say() + ': the bass');
};
/** what a reason's words claim, read again from pitch classes */
const testReason = (l, s, b, n, i, w, say) => {
  const set = k => k < 0 ? null : new Set(M.chordPcs(l[k], s.key, s.scale).tones.map(t => mod(M.chordPcs(l[k], s.key, s.scale).root + t))), p = set(b), x = set(i), y = set(n), a = w.a, home = mod(s.key), one = (u, v) => mod(pcOf(v) - pcOf(u)) === 1;
  if (w.id === 'keeps-all') claim([...p].every(q => x.has(q)) && x.size === p.size + 1 && !p.has(pcOf(a.note)), () => say() + ': all of the chord before is there');
  if (w.id === 'lets-go') claim([...x].every(q => p.has(q)) && p.size - x.size === a.count, () => say() + ': it leaves, and nothing comes');
  if (w.id === 'above-home') claim(one(a.home, a.note) && pcOf(a.home) === home, () => say() + ': one key over home');
  if (w.id === 'one-thread') claim([...x].filter(q => p.has(q)).join() === String(pcOf(a.note)), () => say() + ': one note in both');
  if (w.id === 'arrives' || w.id === 'not-yet') claim(one(a.lead, a.home) && p.has(pcOf(a.lead)) && x.has(home) && pcOf(a.home) === home, () => say() + ': the leading note rises home');
  if (w.id === 'own-pull') claim(one(a.lead, a.to) && x.has(pcOf(a.lead)) && y.has(pcOf(a.to)), () => say() + ': its third leads to the next root');
  if (w.id === 'points') claim(one(a.lead, a.to) && x.has(pcOf(a.lead)), () => say() + ': its third lies under the root it points to');
  if (w.id === 'restless') claim(one(a.up, a.home) && x.has(pcOf(a.up)) && x.has(pcOf(a.down)) && pcOf(a.home) === home, () => say() + ': the two that pull');
  if (w.id === 'darkens') claim(one(a.to, a.from) && p.has(pcOf(a.from)) && x.has(pcOf(a.to)), () => say() + ': a third falls');
  if (w.id === 'brightens') claim(one(a.from, a.to) && p.has(pcOf(a.from)) && x.has(pcOf(a.to)), () => say() + ': a third rises');
  if (w.id === 'shimmers') claim(one(a.note, a.root), () => say() + ': the added note is under the root');
  if (w.id === 'slips') claim(Math.abs(mod(pcOf(a.bass) - pcOf(a.from) + 6) - 6) === 1 && Math.abs(mod(pcOf(a.to) - pcOf(a.bass) + 6) - 6) === 1, () => say() + ': two small steps');
  if (['inside', 'one-moves', 'seven-below', 'two-above', 'two-bright'].includes(w.id)) claim([...x].every(q => M.inScale(q, s)), () => say() + ': all in the scale');
  if (['six', 'relative', 'sidestep'].includes(w.id)) claim([...x].filter(q => [0, 4, 3, 7].map(t => mod(home + t)).includes(q)).length >= 2, () => say() + ': two notes shared with home');
};
for (const scale of SCALES) for (let key = 0; key < 12; ++key) {
  const s = { key, scale }, own = C.scaleTriads(s).map(t => ({ ...t, inv: 0, beats: 4 }));
  own.forEach((from, k) => {
    for (const next of [null, own[(k + 2) % own.length], own[0]]) for (const set of [false, true]) {
      const list = set ? [from, own[(k + 1) % own.length], ...(next ? [next] : [])] : [from, ...(next ? [next] : [])], all = W.offers(list, s, set ? 1 : 0, { set });
      const say = () => key + ' ' + scale + ' ' + list.map(c => W.name(c, s)).join(' ') + (set ? ' (in its place)' : '');
      claim(all.length >= 5 && all.length <= 8, () => say() + ': ' + all.length + ' chords offered');
      claim(new Set(all.map(f => f.name)).size === all.length, () => say() + ': none twice: ' + all.map(f => f.name));
      claim(new Set(all.map(f => f.why.kind)).size >= 3, () => say() + ': several kinds: ' + all.map(f => f.why.kind)); kinds.push(new Set(all.map(f => f.why.kind)).size);
      for (const f of all) {
        ids.add(f.why.id);
        const l = set ? list.map((c, j) => j === 1 ? f.chord : c) : [from, f.chord, ...(next ? [next] : [])], here = () => say() + ' + ' + f.name + ' ' + f.why.id, [head, says] = words(f.why);
        claim(!/\{|chord-why|chord-help|undefined/.test(head + says) && head.split(' ').length <= 7 && says.split(' ').length <= 27, () => here() + ': words: ' + head + ' / ' + says);
        testFacts(l, s, 0, 1, f.why.facts, here); testReason(l, s, 0, next ? 2 : -1, 1, f.why, here);
      }
    }
    // its inversions: every one there is, by the lowest note, each different, one the best, and what is said of the bass is so
    const l = [own[(k + 3) % own.length], from, own[(k + 1) % own.length]], inv = W.inversions(l, s, 1), here = () => key + ' ' + scale + ' ' + l.map(c => W.name(c, s)).join(' ');
    claim(inv.length === 3 && new Set(inv.map(v => v.inv)).size === 3 && inv.every((v, j) => !j || v.low > inv[j - 1].low) && inv.filter(v => v.best).length === 1 && inv.filter(v => v.on).length === 1, () => here() + ': its inversions ' + inv.map(v => v.name + ' ' + v.low));
    for (const v of inv) { const V = C.voiced(l.map((c, j) => j === 1 ? v.chord : c), s).map(q => q.notes[0]), u = V[1] - V[0], w = V[2] - V[1], id = v.why.id; ids.add('turn ' + id);
      const step = d => d === 1 || d === 2, [head, says] = words(v.why); claim(!/\{|chord-turn/.test(head + says + L.t(v.why.brief, v.why.a)), () => here() + ': ' + says);
      claim({ climbs: step(u) && step(w), descends: step(-u) && step(-w), 'steps-on': step(Math.abs(w)), 'steps-in': step(Math.abs(u)), holds: !u && !w, stays: !u, early: !w, waits: !w }[id] ?? true, () => here() + ': ' + id + ' ' + V); }
  });
}
check(true, claims + ' claims checked, ' + ids.size + ' different reasons met; ' + (kinds.reduce((a, b) => a + b, 0) / kinds.length).toFixed(1) + ' kinds of effect to a list');

// ---- smooth voices: the bass travels less, the first chord and what somebody set stay as they are
{
  const travel = l => { const b = C.voiced(l, C_MAJ).map(v => v.notes[0]); return b.slice(1).reduce((a, n, i) => a + Math.abs(n - b[i]), 0); };
  for (const text of ['I V vi iii IV I IV V', 'I vi IV V', 'ii:M7 V:7 I:MAJ7 VI:7', 'I bVII IV I']) { const l = chords(text), q = W.smooth(l, C_MAJ); check(travel(q) < travel(l) && q[0].inv === 0, text + ': ' + q.map(c => W.name(c, C_MAJ)).join(' ') + ', the bass moves ' + travel(l) + ' keys, then ' + travel(q)); }
  const kept = chords('I V vi IV'); kept[1].bass = 'C'; kept[2].voicing = [0, 3, 7]; const q = W.smooth(kept, C_MAJ);
  check(q[1] === kept[1] && q[2] === kept[2], 'a slash bass and notes of its own are left alone');
}
// ---- a long sequence stays where it began: its notes neither sink nor climb
{
  const l = Array.from({ length: 12 }, () => chords('I V vi iii IV I IV V')).flat(), v = C.voiced(l, C_MAJ).map(x => x.notes), low = Math.min(...v.flat()), high = Math.max(...v.flat());
  check(low >= 36 && high <= 76, 'ninety-six chords lie between ' + low + ' and ' + high);
  check(JSON.stringify(v.slice(8, 16)) === JSON.stringify(v.slice(88, 96)), 'and the last time round is the second');
}
// ---- names: by the letter of the degree
{
  const named = (text, key, scale = 'MAJOR') => chords(text).map(c => W.name(c, { key, scale })).join(' ');
  check(named('bII:7 #I:DIM bVI bVII III:7', 0) === 'Db7 C#dim Ab Bb E7', 'in C: ' + named('bII:7 #I:DIM bVI bVII III:7', 0));
  check(named('I::1 V:7:1 iv', 9) === 'A/C# E7/G# Dm', 'in A: ' + named('I::1 V:7:1 iv', 9));
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
