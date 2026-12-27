// JOBS PLAYED AND WEIGHED: what words.cjs, record.cjs and remix.cjs share. A job is a name, a song to begin with, a hand's way to do
// it and a check that says '' (done) or what is missing. The way tries what the app offers now, and goes the long way where it does
// not, so the same job can be played before and after a change.
//   await play({ d, jobs, log: process.argv.includes('--log') })   d: a stage with p (paper.cjs) or its own hand, C and H
// --held plays the job that is kept back until the end too. --log: each motion with what it did.
'use strict';
const w = s => process.stdout.write(s + '\n'), SWITCH = /^(tab|part|track|room)\./;
/** what a hand did, in numbers: motions, letters, goings from one view to another, refusals, times that help had nothing to offer */
function weigh(d, keys, mute) {
  const { goings, ...f } = d.hand.friction(), l = d.hand.log, hands = l.filter(m => m.hand !== 'type');
  let time = keys * 0.28; for (const m of hands) time += 1.2 + 0.12 * Math.log2((m.travel || 0) / 42 + 1);
  return { motions: hands.length, keys, switches: l.filter(m => SWITCH.test(m.at?.k || '')).length, refused: l.filter(m => !m.ok).length + (d.g?.said || []).filter(t => d.no?.has(t)).length, scrolls: f.scrolls, travel: Math.round(f.travel), mute, time: Math.round(time) };
}
async function play({ d, jobs, title }) {
  const only = process.argv.slice(2).find(a => !a.startsWith('--')), loud = process.argv.includes('--log'), held = process.argv.includes('--held'), sum = {};
  w(`${title}${process.env.PHONE ? ', on a phone' : ''}\n${'job'.padEnd(44)} motions keys switches refused scrolls travel no-help about`);
  let done = 0, n = 0;
  for (const j of jobs) {
    if (only ? !j.name.includes(only) : j.held && !held) continue;
    await j.begin(); d.hand.clear(); if (d.g) d.g.said.length = 0; d.p.keys = 0;
    let mute = 0, was = 0; const quiet = [];
    /** after a motion that changed the song: is there a next thing to offer? */
    d.p.after = () => { const l = d.hand.log.slice(was); was = d.hand.log.length; if (!l.some(m => m.did?.length)) return; const next = d.C.help.next({ most: 3 }); if (!next.length) { ++mute; quiet.push(l.flatMap(m => m.did).join()); } };
    let missing; try { await j.way(); await d.p.settle(); missing = await j.check(); } catch (e) { missing = 'it broke: ' + e.stack.split('\n').slice(0, 3).join(' '); }
    d.p.after = null;
    const q = weigh(d, d.p.keys, mute); ++n; if (!missing) ++done;
    for (const k in q) sum[k] = (sum[k] || 0) + q[k];
    w(`${(j.held ? 'HELD BACK: ' + j.name : j.name).slice(0, 43).padEnd(44)} ${row(q)}  ${missing ? 'NOT DONE: ' + missing : 'done'}`);
    if (loud) { for (const m of d.hand.log) w(`   ${m.ok ? m.did.length ? '•' : ' ' : '✗'} ${m.hand} ${m.on} ${JSON.stringify(m.at ?? m.by ?? '')}${m.to ? ' → ' + JSON.stringify(m.to) : ''} ${m.did.join(' ')} ${m.why || ''}`); w('   said: ' + (d.g?.said || []).join(' | ') + (quiet.length ? '\n   nothing offered after: ' + [...new Set(quiet)].join(' ; ') : '')); }
    if (loud && j.show) w('   ' + j.show().replace(/\n/g, '\n   '));
  }
  w(`${`all: ${done} of ${n} done`.padEnd(44)} ${row(sum)}`);
  if (d.H.errors.length) w('errors: ' + d.H.errors.slice(0, 3).join(' | '));
  process.exit(0);
}
const row = q => [q.motions, q.keys, q.switches, q.refused, q.scrolls, q.travel, q.mute, q.time + 's'].map((v, i) => String(v).padStart([7, 4, 8, 7, 7, 6, 7, 5][i])).join(' ');
module.exports = { play, w };
