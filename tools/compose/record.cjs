// A PART PLAYED IN, with no page: a hand at Record in the note editor, and a player who is early, late and sometimes wrong. The
// bass goes round under them. Each job changes its mind once.
//   node tools/compose/record.cjs [part of a job's name] [--log] [--held]
'use strict';
const { deskHost } = require('./host.cjs');
const { recordDesk } = require('./record-desk.cjs'), { play } = require('./job.cjs');
const TUNE = 'c4 e4 g4 e4|a4 g4 e4 c4|f4 a4 g4 f4|e4 d4 c4@2', EIGHTHS = '[c4 e4] g4 [e4 g4] a4|[g4 e4] c4 [d4 e4] d4|[f4 a4] g4 [f4 e4] d4|[e4 d4] e4 c4@2';
(async () => {
  const d = await recordDesk(), { p, pat, now } = d;
  /** @typedef {import('./record-desk.cjs').Played} Played */
  /** @type {Played[]} */
  let was = [];
  const window = deskHost();
  const tune = d.read(TUNE), eighths = d.read(EIGHTHS), LONG = 64;
  const far = (/** @type {number} */ x, /** @type {number} */ y) => { const q = Math.abs(x - y) % LONG; return Math.min(q, LONG - q); };
  /** what is not as it should be: every note there within NEAR of its place, and no other */
  const wrong = (/** @type {Played[]} */ want, near = 0.02) => {
    const left = now(), lost = []; for (const w of want) { const i = left.findIndex(n => n.n === w.n && far(n.at, w.at) <= near); if (i < 0) lost.push(w); else left.splice(i, 1); }
    return (lost.length ? `${lost.length} of ${want.length} notes are not where they should be; ` : '') + (left.length ? `${left.length} too many; ` : '');
  };
  const record = () => p.press('ne:rec');
  const quantize = window.S88L10n.t('writing-quantise'), halfBeat = window.S88L10n.t('notes-half-beat');
  /** notes that are not wanted are rubbed out, and those that are missing are drawn */
  const mend = async (/** @type {Played[]} */ want, /** @type {number} */ near) => { const ok = (/** @type {DeskNote} */ n) => want.some(w => w.n === n.n && far(n.s + (n.o || 0) / 100, w.at) <= near); if (pat().notes.some(n => !ok(n))) await d.rub(n => !ok(n)); };
  /** @type {import('./job.cjs').Job[]} */
  const jobs = [
    { name: 'a part played in, then played again', begin: () => d.fresh(),
      async way() { await record(); await d.perform(tune, { wrong: [5, 9] }); await record(); for (let i = 0; i < 40 && pat()?.notes.length; ++i) await d.cut('cmd+z', 'edit.undo'); await record(); await d.perform(tune); await record(); },
      check: () => wrong(tune) },
    { name: 'three times round, the best one kept', begin: () => d.fresh(),
      // (the second is the good one. The third is tried first, and is not)
      async way() {
        await record(); await d.perform(tune, { wrong: [2, 6, 11] }); await d.perform(tune, {}); await d.perform(tune, { wrong: [4, 8] }); await record();
        if (p.find('take:2')) { await p.press('take:2'); await p.press('take:1'); } else await mend(tune, 0.02);
      },
      check: () => wrong(tune) },
    { name: 'its timing mended, but not all the way', async begin() { await d.fresh(); d.M.transport.quant = 0; await record(); await d.perform(eighths, { early: 42, sloppy: 22 }); await record(); was = now(); },
      // (straight on the eighths is too stiff: half as far as that)
      async way() {
        await p.press('ne:time');
        if (p.find('w:grid')) { await p.pick('w:grid', halfBeat); await p.press(quantize); await p.press('ne:time'); await p.press('w:half'); return; }
        await p.press(quantize); const last = () => now().map(n => eighths.find(w => w.n === n.n && far(w.at, n.at) < 1.6));
        for (let i = 0; i < pat().notes.length; ++i) { const n = pat().notes[i]; if (!n) continue; const w = eighths.find(q => q.n === n.n && far(q.at, n.s) < 1.6); if (w && far(w.at, n.s) > 0.02) await d.nudge(i, w.at); } last();
        while (JSON.stringify(now()) !== JSON.stringify(was)) await d.cut('cmd+z', 'edit.undo');
        for (let i = 0; i < pat().notes.length; ++i) { const n = pat().notes[i]; if (!n) continue; const at = n.s + (n.o || 0) / 100, w = eighths.find(q => q.n === n.n && far(q.at, at) < 1.6); if (w) await d.nudge(i, (at + w.at) / 2); }
      },
      check() { const half = was.map(n => { const w = eighths.find(q => q.n === n.n && far(q.at, n.at) < 1.6); return w ? { n: n.n, at: w.at > 32 && n.at < 32 || n.at > 60 && w.at < 4 ? w.at : (n.at + w.at) / 2 } : n; }); return wrong(half, 0.06); } },
    { name: 'kept though nobody pressed Record', begin: () => d.fresh(),
      // (the letters are switched on and the part is played along to: it was good. Then it is put in time)
      async way() { await p.press('ne:keys'); await p.press('play'); await d.perform(tune, { early: 20 }); await d.until(60); await p.press('play'); await p.press('keepplaying'); if (d.p.find('ne:time')) { await p.press('ne:time'); if (p.find(quantize)) await p.press(quantize); } },
      check: () => wrong(tune) },
    { name: 'the third bar played again, the rest left', held: true, begin: () => d.fresh('c4 e4 g4 e4|a4 g4 e4 c4|f4 f4 f4 f4|e4 d4 c4@2'),
      async way() { const bar = tune.filter(n => n.at >= 32 && n.at < 48); if (!p.find('ne:over')) { d.hand.saw({ hand: 'drag', on: 'notes', at: { s: 32 }, to: { s: 47 }, travel: 200 }, () => d.run('sel.set', { idxs: pat().notes.flatMap((n, i) => n.s >= 32 && n.s < 48 ? [i] : []) })); await d.cut('Delete', 'sel.remove'); }
        await record(); await d.perform(bar); await d.until(50); await record(); },
      check: () => wrong(tune) },
  ];
  for (const j of jobs) j.show = () => now().map(n => window.S88Phrase.name(n.n) + '@' + n.at.toFixed(2)).join(' ');
  await play({ d, jobs, title: 'RECORD' });
})().catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
