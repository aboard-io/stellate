// JOBS AT A DESK, WEIGHED. Each job is played on a fresh song, step by step; it ends with a check, which says what is missing. What is
// told of each: whether it was done, the motions, the changes of thing under the hand, the travel, how often something was refused,
// the steps at which help had nothing to offer, and about how long a hand takes for it (the measure of layers.cjs).
//   await play(async () => desk(), JOBS)      JOBS: [name, async (d, step) => missing[], held?]
'use strict';
const w = s => process.stdout.write(s + '\n');
/** seconds that a hand takes: finding another thing, going there, and holding on for a drag */
const seconds = l => { let time = 0, on = ''; for (const m of l) { time += (m.on === on ? 0.4 : 1.2) + 0.12 * Math.log2(m.travel / 14 + 1) + (m.hand === 'drag' ? 0.3 : 0); on = m.on; } return time; };
const HEAD = ['', 'motions', 'switches', 'scrolls', 'refused', 'no help', 'travel', 'seconds'];

/** @param {() => Promise<any>} fresh @param {[string, (d: any, step: (name: string) => void) => any, boolean?][]} jobs */
async function play(fresh, jobs) {
  // (--held: the job that was held back too. --steps: what each step cost. A word: the jobs with it in their name)
  const args = process.argv.slice(2), word = args.find(a => !a.startsWith('-')), out = [], sum = Array(7).fill(0);
  for (const [name, job, held] of jobs) {
    if (held && !args.includes('--held') || word && !name.includes(word)) continue;
    const d = await fresh(), steps = [];
    d.hand.clear();
    const step = what => { d.settle?.(); steps.push({ what, from: d.hand.log.length, help: d.C.help.next({ most: 3 }).map(q => q.command) }); };
    const missing = (await job(d, step)).filter(Boolean), l = d.hand.log, q = d.hand.friction();
    const row = [q.motions, q.between, q.scrolls, q.refused, steps.filter(s => !s.help.length).length, q.travel, Math.round(seconds(l))];
    row.forEach((v, i) => { sum[i] += v; });
    out.push([(missing.length ? 'NOT DONE  ' : 'done  ') + name, ...row]);
    if (missing.length) out.push(...missing.map(m => ['    missing: ' + m]));
    if (args.includes('--steps')) steps.forEach((s, i) => { const mine = l.slice(s.from, steps[i + 1]?.from), bad = mine.filter(m => !m.ok).map(m => m.why); out.push([`    ${s.what}`, String(mine.length), '', '', '', s.help.length ? '' : '1', '', seconds(mine).toFixed(0)], ...bad.map(b => ['      refused: ' + b]), ...(args.includes('--log') ? mine.map(m => [`      ${m.hand} ${m.on} ${JSON.stringify(m.at ?? m.by ?? '')}${m.to ? ' to ' + JSON.stringify(m.to) : ''} -> ${m.did.join(' ')}`]) : []), ...(s.help.length ? [['      help: ' + s.help.join(', ')]] : [])); });
  }
  for (const r of [HEAD, ...out, ['all', ...sum]]) w(r.map((v, i) => i ? String(v).padStart(9) : String(v).padEnd(58)).join('').trimEnd());
}
/** play, and tell what went wrong where it did */
const main = (fresh, jobs) => play(fresh, jobs).then(() => process.exit(0), e => { w('ERR ' + e.stack); process.exit(1); });
module.exports = { main, play, seconds };
