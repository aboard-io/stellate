// A GUEST MIXES, or looks for a sound: a list of commands from a file is played on the band of jobs.cjs, and each says what came of it
// and what the app would suggest next. The sheet is all that a guest needs to know, and it is written from the graph.
//   node tools/compose/band-guest.cjs --sheet
//   node tools/compose/band-guest.cjs STEPS.json     { steps: [["track.level", { t: 1, value: 60 }], ...] }
'use strict';
const fs = require('fs'), { begin } = require('./session.cjs'), { band } = require('./jobs.cjs'), w = s => process.stdout.write(s + '\n');
/** what a mix and a sound are made with: the families, and from the large ones what somebody would ask for by name */
const SAID = `track.select track.level track.pan track.send track.mute track.solo track.out bus.add bus.level bus.out insert.add insert.makeRoom insert.mix insert.param insert.bypass insert.remove
  mix.ab mix.abForget mix.smart mix.smartUndo mix.voiceRoom mix.glue mix.limiter mix.console library.find library.use library.alike sound.keep patch.set patch.value
  mod.wire mod.amt mod.remove mod.modulate lfo.sync lfo.rate lfo.shape lfo.depth edit.undo`.split(/\s+/);
const short = v => { const s = JSON.stringify(v); return s == null ? '' : s.length > 900 ? s.slice(0, 900) + '…' : s; };
(async () => {
  const d = await begin(), { C, M } = d, D = window.S88D; await band(d);
  const S = () => M.song, name = x => (x.type === 'USER' ? S().micro[x.prog]?.name : x.type);
  const line = (tr, t) => `t=${t} ${tr.name}: level ${tr.level}, pan ${tr.pan || 0}, sends ${JSON.stringify(tr.sends)}, sound ${tr.mode === 3 ? 'a drum kit' : tr.patch.name || 'the first one'}`
    + (tr.out ? `, into bus ${tr.out - 1}` : '') + (tr.inserts || []).map((x, i) => (x && x.type !== 'OFF' ? `, insert ${i} ${name(x)} mix ${x.mix}${x.key >= 0 ? ` hears t=${x.key}` : ''}` : '')).join('')
    + (tr.patch?.mod || []).map((r, i) => (r.src && r.dst !== 'OFF' ? `, route ${i} ${M.MOD_SRCS[r.src]} to ${M.destId(r.dst)} by ${r.amt}` : '')).join('');
  if (process.argv[2] === '--sheet') {
    w('THE SONG. Tracks are t, from 0. The buses are g, or k where something is sent to one, from 0: ' + S().buses.map((q, i) => `${i} ${q.name}`).join(', ') + '.');
    S().tracks.forEach((tr, t) => w('  ' + line(tr, t))); w('\nTHE COMMANDS');
    for (const c of SAID.filter(Boolean)) {
      const a = C.help.about(c); w(`${c}  ${a.doc || a.tip || C.describe(c, {}).tip}`);
      for (const q of C.argsOf(c, C.info(c, undefined, { now: false }).example || {}, { now: false })) {
        const all = (q.choices || []).map(x => (x?.label != null && x.label !== x.value ? `${x.value} ${x.label}` : x?.value ?? x)), far = q.max != null ? ` ${q.min ?? 0} to ${q.max}` : '';
        w(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}${far}${q.def != null ? `, usually ${q.def}` : ''}${q.tip ? '. ' + q.tip : ''}${all.length ? ` [${all.slice(0, 60).join(', ')}${all.length > 60 ? ', …' : ''}]` : ''}`);
      }
      for (const x of a.examples || []) w(`    e.g. ${x.say}: ${JSON.stringify(x.args || x.input)}`);
    }
    process.exit();
  }
  const { steps } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); let bad = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = S(); let r; try { r = await C.run(id, args); } catch (e) { r = { ok: false, why: e.message }; }
    const other = S() !== was, next = C.help.next({ most: 2 }).map(q => `\n   suggests ${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`).join(''); if (!r.ok) ++bad;
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? (r.said || (other ? 'done' : 'the song is as it was')) + (r.gave == null ? '' : '. Gives ' + short(r.gave)) : 'NO: ' + r.why}${next}`);
  }
  w('\nTHE SONG NOW'); S().tracks.forEach((tr, t) => w('  ' + line(tr, t))); S().buses.forEach((g, i) => w(`  g=${i} ${g.name}: level ${g.level}`));
  w(`\n${steps.length} steps, ${bad} refused`); process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
