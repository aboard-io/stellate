// THE SECOND WAY: the same minuet by hands and bars (score.*). A tune of two bars first, then the piece made out of it. After each
// command what the graph would do next is kept too, to see whether it would have helped.
'use strict';
const { PIECE, show, sit, weigh } = require('./session.cjs');
const line = (part, a, b) => PIECE[part].slice(a, b).join(' | ');
sit().then(async ({ C, log, run, next, song }) => {
  const step = async (id, args) => { await run(id, args); log.at(-1).next = next(); };
  await step('score.begin', { meter: '3/4', key: 'G', bpm: 112, bars: 8, name: 'MINUET' });
  // a simple pattern: the tune of the strain, and chords found for it
  await step('score.write', { right: line('tune', 0, 2) });
  await step('score.copy', { bars: '1-2', times: 2, step: -1 });
  await step('score.write', { bar: 6, right: line('tune', 5, 8) });
  await step('score.under', {});
  // the strain again, quicker; and a second strain for both hands
  await step('score.copy', { bars: '1-8' });
  await step('score.quicken', { bars: '9-16', beat: 1 });
  await step('score.write', { bar: 17, right: line('tune3', 0, 8), left: line('bass3', 0, 8) });
  // soft and loud
  await step('score.shade', { bars: '1-8', from: 'mp', to: 'mf' });
  await step('score.shade', { bars: '9-24', from: 'p', to: 'f' });
  console.log(JSON.stringify(weigh(log), null, 1));
  console.log(JSON.stringify(show(song())), song().sections.map(s => s.bars), JSON.stringify(C.help.friction().why));
  for (const l of log) {
    console.log((l.r ? '•' : '✗') + ' ' + l.id + ' ' + JSON.stringify(l.args).slice(0, 120) + '\n     ' + l.said.join(' / ').slice(0, 200));
    if (process.argv.includes('--next')) for (const h of l.next || []) console.log('       ? ' + h.command + ' ' + JSON.stringify(h.args) + (h.ask?.length ? ' + ' + h.ask : '') + ': ' + h.why);
  }
  if (process.argv.includes('--read')) console.log((await C.run('score.read', {})).gave);
  process.exit(0);
}).catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
