// WHAT EACH COMMAND COSTS THE AUDIO THREAD. Every command that can make its own arguments (gen) is run on a few songs. The
// change it makes is sent to a playing engine as the page would send it (M.editsBetween), and timed. A command whose
// change is small, but makes the engine read the whole song, is what this looks for.
//   node tools/edit_cost.mjs                 the list, dearest reason first
//   node tools/edit_cost.mjs --songs river,turnstile --tries 3 --json out.json
import { readFileSync, writeFileSync } from 'node:fs';
const wall = process.hrtime.bigint, ms = () => Number(wall()) / 1e6; // (the headless app has a clock of its own)
const { M, C, Doc, Hosts, O, H, engine, clone } = await import('../tests/hosts-kit.mjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const SONGS = arg('songs', 'river,matrix-room,acid-jam').split(','), TRIES = +arg('tries', 3), BLOCK = 128 / 48;
let seed = 88; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const u = seed / 0x7fffffff; return n === undefined ? u : Math.floor(u * n); };
const real = setImmediate, breathe = () => new Promise(r => real(r));
const shape = path => path.map(k => typeof k === 'number' || /^\d+$/.test(k) ? '*' : k).join('.');
const played = s => Hosts.expand(clone(s)); // (as the engine is sent it)
const rows = new Map(), skipped = { 'no arguments now': 0, 'nothing in the song': 0, refused: 0 }; let ran = 0;
const list = C.all().filter(c => typeof c.gen === 'function');
for (const name of SONGS) {
  const song = JSON.parse(readFileSync(new URL('../ui/songs/' + name + '.json', import.meta.url), 'utf8'));
  Doc.load(clone(song)); H.frames(1); const base = clone(M.song), was = played(base), text = JSON.stringify(was), e = await engine(was); e.call('transport', { mode: 'SONG' }); e.call('play'); e.play(0.5);
  for (const c of list) for (let k = 0; k < TRIES; ++k) {
    Doc.load(clone(base)); let a = null; const x = C.ctx();
    try { a = c.gen(x, rnd); } catch { a = null; } if (a == null) { ++skipped['no arguments now']; continue; }
    try { const p = C.exec(c.id, a, { confirmed: true }); H.frames(1); await Promise.race([Promise.resolve(p).catch(() => 0), breathe().then(breathe)]); } catch { ++skipped.refused; continue; }
    const now = played(M.song), edits = M.editsBetween(was, now); if (edits && !edits.length) { ++skipped['nothing in the song']; continue; } ++ran;
    const places = edits ? null : M.placesBetween(was, now);
    const send = () => edits ? e.call('setValues', edits) : places ? e.call('editSong', places) : e.call('setSong', JSON.stringify(now), 0);
    const t = ms(), ok = send(), cost = ms() - t; const no = String(ok) === 'false'; e.call('setSong', text, 0); e.play(0.02);
    const ops = O.diff(was, now), size = JSON.stringify(ops).length;
    // which of its changes is the one that will not go alone
    const why = edits && !no ? [...new Set(edits.map(q => shape(q[0])))] : [...new Set(ops.filter(o => { try { return !M.editsBetween(was, O.applyAll(clone(was), [o])); } catch { return true; } }).map(o => (o.op === 'set' ? '' : o.op + ' ') + shape(o.path)))];
    const r = rows.get(c.id) || { id: c.id, whole: 0, runs: 0, ms: 0, size: Infinity, why: new Set() }; rows.set(c.id, r);
    ++r.runs; if (!(edits || places) || no) ++r.whole; if (cost > r.ms) r.ms = cost; r.size = Math.min(r.size, size); if (!(edits || places) || no || cost > BLOCK) for (const w of why) r.why.add(w);
  }
}
const all = [...rows.values()].map(r => ({ ...r, ms: +r.ms.toFixed(2), why: [...r.why] })), slow = all.filter(r => r.whole || r.ms > BLOCK);
console.log(`${list.length} commands make their own arguments; ${all.length} of them changed a song (${ran} runs on ${SONGS.join(', ')}). A block of sound lasts ${BLOCK.toFixed(1)} ms.`);
console.log(`${all.length - slow.length} fit in a block. ${slow.length} do not: ${slow.filter(r => r.whole).length} send the whole song, ${slow.filter(r => !r.whole).length} are sent as what changed and still take too long.\n`);
const by = new Map(); for (const r of slow) for (const w of r.why.length ? r.why : ['(only together)']) { const g = by.get(w) || []; g.push(r); by.set(w, g); }
const reasons = [...by].sort((a, b) => b[1].length - a[1].length); console.log('What makes it so, and how many commands do it (small: a change under 2 KB)');
for (const [w, g] of reasons.slice(0, +arg('top', 45))) console.log(String(g.length).padStart(4), String(g.filter(r => r.size < 2000).length).padStart(4) + ' small ', w.padEnd(44), g.slice(0, 4).map(r => r.id).join(' '));
console.log('\nnot counted:', JSON.stringify(skipped)); if (arg('json')) writeFileSync(arg('json'), JSON.stringify({ all, reasons: reasons.map(([w, g]) => [w, g.map(r => r.id)]) }, null, 1));
process.exit(0);
