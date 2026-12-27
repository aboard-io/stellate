// A SONG TAKEN TOWARD ANOTHER GENRE, with no page: a hand at the genre slider, on a soul song of the band's. What the song was is
// kept beside it, so that a check can say what moved and what did not. Each job changes its mind once.
//   node tools/compose/remix.cjs [part of a job's name] [--log] [--held]
'use strict';
const { remixDesk } = require('./remix-desk.cjs'), { play } = require('./job.cjs');
(async () => {
  const d = await remixDesk(), { p, S } = d, O = window.S88Ops, GS = window.S88GenreSlider, pos = id => d.row(id)?.pos || 0;
  const hold = async (...l) => { for (const id of l) if (!(id in d.at().held)) await p.press('sl-hold-' + id); };
  /** how much of the tune is not where it was, and as high */
  const tune = () => { const was = d.line(d.was), now = d.line(S()), off = was.filter(x => !now.includes(x)).length + now.filter(x => !was.includes(x)).length; return off ? `${off} notes of the tune moved, went or came; ` : ''; };
  const at = n => Math.abs(d.at().position - n) <= 1 ? '' : `the slider is at ${d.at().position} and not ${n}; `, crossed = (...l) => l.filter(id => pos(id) < 50).map(id => id + ' did not cross; ').join('');
  let edited = null;
  const jobs = [
    { name: 'to house with the tune kept, then half back', begin: () => d.fresh('SOUL'),
      // (all the way first: the tune is not itself any more, which is heard)
      async way() {
        await d.toward('HOUSE'); await p.drag('sl-pos', 100);
        if (p.find('sl-tune')) { if (tune()) await p.press('sl-tune'); } else { await p.drag('sl-pos', 0); await hold('scale', 'ornament'); await p.drag('sl-pos', 100); }
        await p.drag('sl-pos', 50);
      },
      check: () => tune() + at(50) + crossed('feel', 'drums') },
    { name: 'a note changed on the way, then half back', async begin() { await d.fresh('SOUL'); edited = null; },
      async way() {
        await d.toward('HOUSE'); await p.drag('sl-pos', 70); const t = d.tune.leadTrack, pi = S().tracks[t].patterns.findIndex(q => q.notes.length > 3), n = S().tracks[t].patterns[pi].notes[2]; edited = { t, pi, s: n.s, dn: 5 };
        await d.edit(t, pi, 2, 5);
        if (d.at().position < 60) { p.keys += 1; d.hand.saw({ hand: 'key', on: 'keyboard', by: 'cmd+z' }, () => d.run('edit.undo')); await p.settle(); d.g.paint(); await p.drag('sl-pos', 35); await d.edit(t, pi, S().tracks[t].patterns[pi].notes.findIndex(x => x.s === n.s), 5); }
        else await p.drag('sl-pos', 35);
      },
      // (the song that the slider gives at 35 from the one it began with, and one note of it a fourth higher)
      check() {
        const st = window.S88State.U.slider, want = GS.slide(O.clone(d.was), GS.makeTarget({ M: d.M, band: d.M.band, S: window.S88Schema }, { genre: 'HOUSE', blendGenre: '', blendAmount: 0 }, st.seed), { position: 35, held: {}, crossings: {}, seed: st.seed, deps: { M: d.M, band: d.M.band, S: window.S88Schema } }).song;
        const pat = s => s.tracks[edited.t].patterns[edited.pi].notes, w = pat(want), x = pat(S()), i = w.findIndex(n => n.s === edited.s);
        return (S().bpm === want.bpm ? '' : `the tempo is ${S().bpm} and not ${want.bpm}; `) + (x.find(n => n.s === edited.s)?.n === w[i].n + 5 ? '' : 'the note that was changed is not as it was left; ')
          + (S().tracks.every((tr, t) => t === edited.t || O.equal(tr.patterns.map(q => q.notes), want.tracks[t]?.patterns.map(q => q.notes))) ? '' : 'the others are not half way; ') + (d.at().position === 35 || d.long ? '' : `the slider says ${d.at().position}: no further from here; `);
      } },
    { name: 'only its drums and bass, then only its drums', begin: () => d.fresh('SOUL'),
      async way() {
        await d.toward('HOUSE'); const rest = ['feel', 'harmony', 'scale', 'ornament', 'instruments', 'formMix'];
        if (p.find('sl-none')) { await p.press('sl-none'); await p.press('sl-hold-drums'); await p.press('sl-hold-bass'); await p.drag('sl-pos', 100); await p.press('sl-hold-bass'); return; }
        await hold(...rest); await p.drag('sl-pos', 100); await p.drag('sl-pos', 0); await hold(...rest, 'bass'); await p.drag('sl-pos', 100);
      },
      check: () => ['feel', 'bass', 'harmony', 'scale', 'ornament', 'instruments', 'formMix'].filter(pos).map(id => id + ' moved; ').join('') + (pos('drums') === 100 ? '' : 'the drums did not cross; ') + (d.same('bass', d.tune.bassTrack) ? '' : 'the bass is another; ') + tune() },
    { name: 'a second genre in it, then the second changed', held: true, begin: () => d.fresh('SOUL'),
      async way() { await d.toward('HOUSE'); await d.toward('JAZZ', 'blend'); await p.drag('sl-mix', 30); await p.drag('sl-pos', 60); await d.toward('SAMBA', 'blend'); if (d.at().blendAmount !== 30) await p.drag('sl-mix', 30); },
      check: () => at(60) + (d.at().blendGenre === 'SAMBA' && d.at().genre === 'HOUSE' ? '' : 'the genres are not those; ') + (Math.abs(d.at().blendAmount - 30) < 2 ? '' : `there is ${d.at().blendAmount} of the second; `) },
  ];
  for (const j of jobs) j.show = () => d.at().account.map(a => `${a.id} ${a.pos}`).join(', ') + ' ' + d.p.see().slice(5, 12).join(' / ');
  await play({ d, jobs, title: 'REMIX' });
})().catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
