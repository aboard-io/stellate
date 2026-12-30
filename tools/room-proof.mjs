#!/usr/bin/env node
// THE ROOM PROVED (docs/ROOM-PLAN.md, "Testing through the graph"). No page is loaded, and nothing is built.
//   node tools/room-proof.mjs                 the quick form, under 20 seconds: the map, each relation once, every setting, every kind heard, some walks
//   node tools/room-proof.mjs long [SEED] [SECONDS]   walks from a seed for so long (60), and every start played to bar 9 and jumped to
//   node tools/room-proof.mjs map             the map as a table a person can read: docs/ROOM-PROOF.md is written
//   node tools/room-proof.mjs presets [PART OF A NAME]   the scripts of ui/spl/room: each run, played for eight bars, stopped; and no two nearly alike
//   node tools/room-proof.mjs more [PART OF A NAME]   what the map does not say: refusals, rings of three, a slot used again, mute and solo, the tape backwards
//   node tools/room-proof.mjs open [PART OF A NAME]   the ready-made Tables with no cord to the way out: as loud as before, and a microphone moved by a metre is heard
//   node tools/room-proof.mjs waiting         presets written for parts that are not here yet: which can come in now
//   node tools/room-proof.mjs run FILE.spl …  scripts, line by line, each held to the rules (what a walk left in tests/room/found/)
//   node tools/room-proof.mjs faults          ten faults put in on purpose, one at a time, on a copy: which part catches each
// It says what failed, the shortest script that still does, and what was walked. It ends with 1 when something new is wrong. What is known is in
// tests/room/known.json: it is counted, and said when it is mended.
import { fork } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

const ROOT = new URL('../', import.meta.url), here = p => fileURLToPath(new URL(p, ROOT)), { faults: KNOWN, stuck: STUCK } = JSON.parse(readFileSync(here('tests/room/known.json'), 'utf8'));
const isKnown = (e, id) => KNOWN.find(k => k.rule === e.rule && new RegExp(k.says).test(e.says) && (!k.on || new RegExp(k.on).test(id || e.at?.[0] || '')));
let RULES = {};
const NAMES = { map: 'the map', edges: 'each relation once', more: 'refused, rings, used again', settings: 'every setting', commands: 'every command from nothing', kinds: 'every kind heard', starts: 'every start heard', walks: 'walks', scripts: 'presets', open: 'in the open', known: 'what is known' };

// ---------------------------------------------------------------- one worker: its share of each part
async function work({ part, of, parts, seed, long, secs, count, only }) {
  const [{ room }, map, edges, plays, walks] = await Promise.all(['machine', 'map', 'edges', 'plays', 'walks'].map(f => import(new URL(`tests/room/${f}.mjs`, ROOT)))), t0 = performance.now(), late = setTimeout(() => { process.stderr.write('the song’s commands were not ready in 40 s'); process.exit(3); }, 40000), m = await room(), out = { boot: performance.now() - t0, parts: {}, faults: [], known: {} };
  clearTimeout(late); const words = steps => steps.map(m.line), told = (name, of_, wrong, steps) => { for (const e of wrong) { const at = e.at?.[0] || steps[(e.step || steps.length) - 1]?.[0], k = isKnown(e, at); if (k) out.known[k.id] = (out.known[k.id] || 0) + 1; else out.faults.push({ part: name, of: of_, rule: e.rule, says: e.says, script: words(e.step ? steps.slice(0, e.step) : steps) }); } };
  const mine = l => l.filter((_, i) => i % of === part);
  const does = {
    async map() { if (part) return { n: 0 }; const q = await map.map(m); for (const d of q.differ) out.faults.push({ part: 'map', of: d.kind, rule: 'map', says: `${d.kind} ${d.relation}: ${d.says ? 'its thing.spl says so, and' : 'its thing.spl says nothing of it, and'} ${d.asks != null ? (d.asks ? 'the command does it' : 'the command refuses') : ''} ${d.why}`, script: [] }); return { n: q.rows.reduce((n, r) => n + Object.keys(r.cells).length, 0), rows: q.rows, differ: q.differ }; },
    async edges() { const l = mine(edges.cases()), met = []; let steps = 0; for (const c of l) { const r = await edges.run(m, c); steps += r.steps.length; met.push(`${c.relation} ${c.kind}`); told('edges', `${c.kind} ${c.relation} ${c.partner || ''}`, r.wrong, r.steps); } return { n: l.length, steps, met }; },
    async settings() { const l = mine(edges.settings(m.T)); let steps = 0; for (const c of l) { const r = await edges.follow(m, c.steps); steps += r.steps.length; told('settings', `${c.kind || c.start}, ${c.what}`, r.wrong, r.steps); } return { n: l.length, steps }; },
    async more() { const { cases } = await import(new URL('tests/room/more.mjs', ROOT)), l = mine(cases().filter(c => !only || c.what.includes(only))); let steps = 0; for (const c of l) { const r = await c.run(m); steps += r.steps.length; told('more', c.what, r.wrong, r.steps); } return { n: l.length, steps }; },
    async commands() { const l = await plays.commands(m, part, of); for (const c of l) { told('commands', c.of, c.wrong, c.steps); if (c.stuck && !STUCK.includes(c.of)) out.faults.push({ part: 'commands', of: c.of, rule: 'led', says: c.stuck, script: words(c.steps) }); } return { n: l.length, stuck: l.filter(c => c.stuck).map(c => [c.of, c.stuck]) }; },
    async kinds() { const l = await plays.kinds(m, part, of); for (const c of l) told('kinds', c.of, c.wrong, c.steps); return { n: l.length }; },
    async starts() { const l = await plays.starts(m, part, of, !!long); for (const c of l) told('starts', c.of, c.wrong, c.steps); return { n: l.length }; },
    async walks() {
      const been = new Map(), end = secs ? performance.now() + secs * 1000 : Infinity, seen = new Map(); let n = 0, steps = 0, tries = 0;
      for (let k = 0; secs ? performance.now() < end : k < count; ++k) {
        const s = seed + part + k * of, r = await walks.walk(m, s, secs ? 40 : 30, been, (e, id) => { const q = isKnown(e, id); if (q) out.known[q.id] = (out.known[q.id] || 0) + 1; return !!q; }); ++n; steps += r.steps.length; if (!r.wrong.length) continue;
        const e = r.wrong[0], key = walks.same(e); if (seen.has(key)) { seen.get(key).times++; continue; }
        const c = await walks.cut(m, r.steps, e, secs ? 300 : 40), f = { part: 'walks', of: `seed ${s}`, rule: e.rule, says: e.says, script: words(c.steps), times: 1 }; tries += c.tries; seen.set(key, f); out.faults.push(f);
      }
      return { n, steps, tries, been: [...been] };
    },
    async open() { const { check } = await import(new URL('tests/room/open.mjs', ROOT)), l = mine(m.T.START.filter(p => p.things?.length && p.id.includes(only || ''))), got = []; for (const p of l) { const r = await check(m, p); if (r.lufs != null || r.wrong.length) got.push({ id: p.id, ...r }); for (const e of r.wrong) out.faults.push({ part: 'open', of: p.id, rule: e.rule, says: e.says, script: [] }); } return { n: got.length, got }; },
    async scripts() { const { list, play } = await import(new URL('tests/room/scripts.mjs', ROOT)), l = mine(list().filter(p => p.id.includes(only || ''))), got = []; for (const p of l) { const r = await play(m, p); got.push(r); for (const e of r.wrong) { const k = isKnown(e, ''); if (k) out.known[k.id] = (out.known[k.id] || 0) + 1; else out.faults.push({ part: 'scripts', of: p.id, rule: e.rule, says: e.says, script: [] }); } } return { n: l.length, got }; },
    async known() { if (part) return { n: 0 }; const mended = []; for (const k of KNOWN) if (k.script && !(await runScript(m, k.script)).some(e => isKnown(e, k.script[(e.step || k.script.length) - 1].split(' ')[0])?.id === k.id)) mended.push(k.id); return { n: KNOWN.length, mended }; },
  };
  for (const p of parts) { const t = performance.now(); let r; try { r = await does[p](); } catch (e) { r = { n: 0 }; out.faults.push({ part: p, of: `worker ${part}`, rule: 'throws', says: String(e?.stack || e).slice(0, 400), script: [] }); } out.parts[p] = { ...r, ms: performance.now() - t }; }
  return out;
}
/** a script, line by line, each line one step held to the rules: what is wrong */
async function runScript(m, lines) {
  const { holds, stands } = await import(new URL('tests/room/holds.mjs', ROOT)), { Spl, Doc } = { Spl: m.w.S88Spl, Doc: m.Doc }, wrong = []; m.fresh();
  for (const [i, l] of lines.entries()) {
    const id = l.split(' ')[0]; m.H.wait(1000); Doc.seal(); const was = m.song(), before = Doc.history.length, errors = m.H.errors.length; let r; try { r = await Spl.run(l, m.A.splHost, undefined); await m.H.tick(1); } catch (e) { r = { ok: false, error: String(e) }; }
    const now = m.song(), step = { id, ok: r.ok, why: r.error, was, now, steps: Doc.history.length - before, threw: m.H.errors.slice(errors).join('\n') };
    if (!r.ok && now === was) { wrong.push({ rule: 'script', says: `line ${i + 1}: ${r.error}`, step: i + 1 }); return wrong; } for (const e of holds(m, step)) wrong.push({ ...e, step: i + 1 });
  }
  wrong.push(...stands(m)); return wrong;
}

// ---------------------------------------------------------------- all of them, and what they say
async function all(job, workers = Math.min(4, cpus().length), file = fileURLToPath(import.meta.url)) {
  const t = performance.now(), got = await Promise.all(Array.from({ length: workers }, (_, part) => new Promise((ok, no) => {
    const p = fork(file, [], { env: { ...process.env, ROOM_WORKER: '1' }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] }); let err = '', done = false; p.stderr.on('data', d => { err += d; });
    p.on('message', r => { done = true; ok(r); }); p.on('exit', c => { if (!done) no(new Error(`worker ${part} ended with ${c}: ${err.slice(-600)}`)); }); p.send({ ...job, part, of: workers });
  })));
  const parts = {}; for (const r of got) for (const [id, p] of Object.entries(r.parts)) { const q = (parts[id] ||= { n: 0, steps: 0, tries: 0, ms: 0, met: [], stuck: [], been: new Map(), mended: [] }); q.n += p.n; q.steps += p.steps || 0; q.tries += p.tries || 0; q.ms = Math.max(q.ms, p.ms); q.met.push(...p.met || []); q.stuck.push(...p.stuck || []); q.mended.push(...p.mended || []); for (const [k, v] of p.been || []) q.been.set(k, (q.been.get(k) || 0) + v); if (p.got) q.got = [...(q.got || []), ...p.got]; if (p.rows) Object.assign(q, { rows: p.rows, differ: p.differ }); }
  const known = {}; for (const r of got) for (const [k, n] of Object.entries(r.known)) known[k] = (known[k] || 0) + n;
  return { parts, known, faults: got.flatMap(r => r.faults), boot: Math.max(...got.map(r => r.boot)), ms: performance.now() - t };
}
const s1 = ms => (ms / 1000).toFixed(1) + ' s';
function say(r) {
  console.log(`\n${'part'.padEnd(28)}${'cases'.padStart(7)}${'steps'.padStart(8)}${'time'.padStart(9)}`);
  for (const [id, p] of Object.entries(r.parts)) console.log(`${NAMES[id].padEnd(28)}${String(p.n).padStart(7)}${String(p.steps || '').padStart(8)}${s1(p.ms).padStart(9)}`);
  const c = r.cover; if (c) console.log(`\nof the map: ${c.edges} of ${c.of} relations of a kind tried once; ${c.walked} of ${c.of} also in walks, among other things`);
  if (r.parts.walks) console.log(`walked: ${r.parts.walks.been.size} sorts of step`);
  if (r.parts.commands) console.log(`commands: ${r.parts.commands.n - r.parts.commands.stuck.length} of ${r.parts.commands.n} are reached from an empty song by what they say they need`);
  for (const k of KNOWN) if (r.known[k.id]) console.log(`known, ${r.known[k.id]} times: ${k.what}. ${k.owner}`);
  for (const id of r.parts.known?.mended || []) console.log(`mended, take it out of tests/room/known.json: ${id}`);
  const by = new Map(); for (const f of r.faults) { const k = `${f.part} ${f.rule}`; if (!by.has(k)) by.set(k, []); by.get(k).push(f); }
  for (const l of by.values()) { l.sort((a, b) => a.script.length - b.script.length); console.log(`\nWRONG, ${NAMES[l[0].part]}, ${l.reduce((n, f) => n + (f.times || 1), 0)} times. ${RULES[l[0].rule] || l[0].rule}. The shortest: ${l[0].of}\n  ${l[0].says}\n${l[0].script.map(q => '    ' + q).join('\n')}`); }
  console.log(`\n${r.faults.length ? `${r.faults.length} wrong` : 'nothing new is wrong'}, in ${s1(r.ms)}`);
}
/** what of the map was tried: a relation of a kind is one place on it */
async function cover(r) {
  const { KINDS, RELATIONS } = await import(new URL('tests/room/map.mjs', ROOT)), places = RELATIONS.flatMap(q => KINDS.filter(k => q.says(k)).map(k => `${q.id} ${k.id}`)), met = new Set(r.parts.edges?.met), been = r.parts.walks?.been || new Map();
  return { of: places.length, edges: places.filter(p => met.has(p)).length, walked: places.filter(p => been.has(p)).length };
}
async function main([form = 'quick', ...rest]) {
  ({ RULES } = await import(new URL('tests/room/holds.mjs', ROOT)));
  if (form === 'quick') { const r = await all({ parts: ['map', 'commands', 'edges', 'more', 'settings', 'kinds', 'scripts', 'walks', 'known'], seed: 1, count: 3 }); r.cover = await cover(r); if (rest[0] === '--json') console.log(JSON.stringify({ ms: r.ms, faults: r.faults.map(({ part, rule, says, script }) => ({ part, rule, says, script })) })); else say(r); process.exitCode = r.faults.length ? 1 : 0; return; }
  if (form === 'long') {
    const seed = +(rest[0] ?? 1), secs = +(rest[1] ?? 60), r = await all({ parts: ['walks', 'starts'], seed, secs, long: true }); r.cover = await cover(r); say(r); const dir = here('tests/room/found/'); mkdirSync(dir, { recursive: true });
    for (const f of r.faults) { if (!f.script.length) continue; const name = `${f.rule}-${f.of.replace(/\W+/g, '-')}.spl`; writeFileSync(dir + name, `-- ${RULES[f.rule]}. ${f.says.replace(/\s+/g, ' ').slice(0, 200)}\n-- found by: ${NAMES[f.part]}, ${f.of}\n${f.script.join('\n')}\n`); console.log('kept: tests/room/found/' + name); } process.exitCode = r.faults.length ? 1 : 0; return;
  }
  if (form === 'presets') {
    const r = await all({ parts: ['scripts'], only: rest[0] }), { alike } = await import(new URL('tests/room/scripts.mjs', ROOT)), l = r.parts.scripts.got.sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const { a, b, by } of alike(l)) r.faults.push({ part: 'scripts', of: a, rule: 'alike', says: `${a} is nearly ${b} (${by.toFixed(2)} of 1)`, script: [] });
    console.log('first heard, the loudest moment, each bar in dB, right over left, what it costs of a core, two seconds after the stop, and what taking its idea away changes, in dB'); for (const p of l) if (p.print) console.log(`${p.id.padEnd(40)}${p.first.toFixed(2).padStart(6)} s${p.peak.toFixed(0).padStart(5)}  ${p.bars.map(x => String(Math.max(-99, x)).padStart(4)).join('')}${String(p.side).padStart(5)}${p.core.toFixed(0).padStart(5)} %${Math.max(-99, p.after).toFixed(0).padStart(5)}${(p.took == null ? '-' : p.took.toFixed(0)).padStart(5)}`);
    for (const f of r.faults) console.log(`WRONG  ${f.of}: ${RULES[f.rule] || f.rule}. ${f.says}`); console.log(`\n${l.length} presets, ${r.faults.length ? r.faults.length + ' wrong' : 'nothing is wrong'}, in ${s1(r.ms)}`); process.exitCode = r.faults.length ? 1 : 0; return;
  }
  if (form === 'open') {
    const r = await all({ parts: ['open'], only: rest[0] }); console.log('how loud, how loud by its cord, the loudest moment, and what a metre changes, in dB'); for (const p of r.parts.open.got.sort((a, b) => (a.id < b.id ? -1 : 1))) if (p.lufs != null) console.log(`${p.id.padEnd(18)}${p.lufs.toFixed(1).padStart(7)}${String(p.was?.toFixed(1) ?? '').padStart(7)}${p.peak.toFixed(1).padStart(7)}${p.moves.toFixed(1).padStart(7)}`);
    for (const f of r.faults) console.log(`WRONG  ${f.says}`); console.log(`\n${r.parts.open.got.length} in the open, ${r.faults.length ? r.faults.length + ' wrong' : 'nothing is wrong'}, in ${s1(r.ms)}`); process.exitCode = r.faults.length ? 1 : 0; return;
  }
  if (form === 'run') {
    const { room } = await import(new URL('tests/room/machine.mjs', ROOT)), m = await room(); let bad = 0;
    for (const f of rest) { const w = await runScript(m, readFileSync(f, 'utf8').split('\n').filter(l => l.trim() && !/^\s*(--|#)/.test(l))); bad += w.length; console.log(`${w.length ? 'WRONG' : 'ok   '} ${f}`); for (const e of w) console.log(`        line ${e.step || 'end'}: ${e.rule}, ${e.says}`); } process.exit(bad ? 1 : 0);
  }
  if (form === 'waiting') { // (presets for parts that are not here yet: each says which kinds it waits for)
    const { room } = await import(new URL('tests/room/machine.mjs', ROOT)), { stands } = await import(new URL('tests/room/holds.mjs', ROOT)), m = await room(), dir = here('tests/room/waiting/');
    for (const f of readdirSync(dir).sort()) {
      const src = readFileSync(dir + f, 'utf8'), said = k => src.match(new RegExp(`^# @${k} (.*)$`, 'm'))?.[1] || '', none = said('waits').split(' ').filter(k => !m.T.THINGS.some(t => t.id === k)); if (none.length) { console.log(`waits  ${f}: for ${none.join(', ')}`); continue; }
      const r = await m.script(src), bad = r.ok ? stands(m) : [{ says: `line ${r.line}: ${r.error}` }]; if (bad.length) process.exitCode = 1; console.log(bad.length ? `WRONG  ${f}: ${bad.map(e => e.says).join('. ')}` : `ready  ${f}: it runs here. Its place is ui/spl/room/${said('folder')}/, and claims.json is to say what to take away from it`);
    }
    process.exit();
  }
  if (form === 'more') { const r = await all({ parts: ['more'], only: rest[0] }); say(r); if (r.faults.length) process.exitCode = 1; return; }
  if (form === 'map') { const r = await all({ parts: ['map', 'commands', 'edges', 'known'] }); r.cover = await cover(r); const { page } = await import(new URL('tests/room/page.mjs', ROOT)); writeFileSync(here('docs/ROOM-PROOF.md'), await page(r, KNOWN)); console.log('docs/ROOM-PROOF.md'); return; }
  if (form === 'faults') { const { faults } = await import(new URL('tests/room/faults.mjs', ROOT)); await faults(here('.'), rest); return; }
  console.error('quick, long, map, presets, run or faults'); process.exitCode = 2;
}

if (process.env.ROOM_WORKER) { process.on('message', async job => { const say = console.error; console.error = () => {}; const r = await work(job); console.error = say; process.send(r, () => process.exit(0)); }); }
else await main(process.argv.slice(2));
