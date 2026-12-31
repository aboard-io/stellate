// Task 03: Writing a fugue with as few notes as possible (sparse subject, answer, stretto, minimal note budget)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'fugue.build', { x: 24, y: 12, w: 96, h: 36 }, () => ['phrase.fugue', { voices: 3, stage: 6 }]);
  mountButton(s, 'phrase.inv', { x: 132, y: 12, w: 96, h: 36 }, () => ['phrase.move', { how: 'inv', bar: 1 }]);
  mountButton(s, 'edit.undo', { x: 240, y: 12, w: 72, h: 36 }, () => ['edit.undo']);
}

/** @param {HeadlessComposeSong} song */
function countVoicesAndNotes(song) {
  const activeTracks = song.tracks.filter(tr => tr.mode !== 3 && (tr.patterns || []).some(p => (p.notes?.length || 0) > 0));
  const totalNotes = activeTracks.reduce((sum, tr) => sum + (tr.patterns || []).reduce((n, p) => n + (p.notes?.length || 0), 0), 0);
  return { voices: activeTracks.length, totalNotes };
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'minimal-note-fugue',
    ask: 'Write a 3-voice fugue with as few notes as possible: start from a 4-note sparse subject, generate the fugue, then change your mind twice — prune the episode and reduce the subject to a razor-sharp 3-note motif so the entire 3-voice fugue stays <= 48 notes.',
    done(w) {
      const { voices, totalNotes } = countVoicesAndNotes(w.song);
      if (voices < 3) return `Expected 3 active melodic voices, got ${voices}`;
      if (totalNotes < 12) return `Too few notes (${totalNotes}) for a 3-voice fugue`;
      if (totalNotes > 48) return `Too dense (${totalNotes} notes): keep total <= 48 notes`;
      // Ensure voices enter at staggered offsets (not all starting on step 0)
      const starts = w.song.tracks
        .filter(tr => tr.mode !== 3 && (tr.patterns?.[0]?.notes?.length || 0) > 0)
        .map(tr => Math.min(...(tr.patterns?.[0]?.notes || []).map(n => n.s)));
      if (new Set(starts).size < 2) return 'Expected staggered fugue voice entries';
      return true;
    },
  },
  {
    name: 'minimal-stretto-canon',
    held: true,
    ask: 'Write a 2-voice minimal canon/stretto fugue from a 3-note subject (<= 28 total notes, staggered entry, tonal/step answer).',
    done(w) {
      const { voices, totalNotes } = countVoicesAndNotes(w.song);
      if (voices < 2) return `Expected 2 active melodic voices, got ${voices}`;
      if (totalNotes > 28) return `Expected <= 28 notes, got ${totalNotes}`;
      const starts = w.song.tracks
        .filter(tr => tr.mode !== 3 && (tr.patterns?.[0]?.notes?.length || 0) > 0)
        .map(tr => Math.min(...(tr.patterns?.[0]?.notes || []).map(n => n.s)));
      if (new Set(starts).size < 2) return 'Expected staggered stretto entry offsets';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'minimalist',
    async play(task, s) {
      await s.run('song.key', { value: 2 });
      await s.run('song.scale', { value: 'MINOR' });
      await s.run('song.bpm', { value: 84 });
      await s.run('track.addPreset', { name: 'Harpsichord, model', as: 'Soprano', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Violin, model', as: 'Alto', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Cello, model', as: 'Bass', kind: 'patch' });
      while (s.world().song.tracks.length > 3) await s.run('track.remove', { t: 0 });
      if (task.name === 'minimal-stretto-canon') {
        await s.run('track.select', { t: 0 });
        await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 a4@4 f5@8' });
        await s.run('phrase.fugue', { t: 0, bar: 1, voices: 2, stage: 2 });
        return;
      }
      // Draft 1: 5-note subject, full 3-voice fugue
      await s.run('track.select', { t: 0 });
      await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 a4@2 bb4@2 a4@4 f4@4' });
      await s.run('phrase.fugue', { t: 0, bar: 1, voices: 3, stage: 6 });
      // Change mind #1: too many notes -> undo & rewrite a sparser 4-note subject, stop at stage 3 (entries + answer)
      await s.run('edit.undo');
      await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 a4@4 g4@4 f4@4' });
      await s.run('phrase.fugue', { t: 0, bar: 1, voices: 3, stage: 3 });
      // Change mind #2: even fewer notes! Rewrite 3-note subject and generate tight 3-voice exposition + stretto
      await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 a4@4 e5@8' });
      await s.run('phrase.fugue', { t: 0, bar: 1, voices: 3, stage: 3 });
    },
  },
  {
    name: 'explorer',
    async play(task, s) {
      await s.run('song.key', { value: 2 });
      await s.run('song.scale', { value: 'MINOR' });
      // Try fugue on empty song -> refused ("HAS NO NOTES")
      await s.run('track.select', { t: 1 });
      await s.run('phrase.fugue', { voices: 3, stage: 3 });
      await s.run('track.addPreset', { name: 'Flute, model', as: 'Subject', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Clarinet, model', as: 'Answer', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Cello, model', as: 'Bass', kind: 'patch' });
      while (s.world().song.tracks.length > 3) await s.run('track.remove', { t: 0 });
      if (task.name === 'minimal-stretto-canon') {
        await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 c#5@4 d5@8' });
        await s.run('phrase.fugue', { t: 0, bar: 1, voices: 2, stage: 2 });
        return;
      }
      await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@4 e5@4 f5@4 a4@4' });
      s.hand.press('fugue.build');
      // Change mind #1: invert the subject bar and try fewer stages
      s.hand.press('phrase.inv');
      await s.run('phrase.fugue', { t: 0, bar: 1, voices: 3, stage: 3 });
      // Change mind #2: prune to 3-note sparse motif
      await s.run('phrase.put', { t: 0, bar: 1, bars: 1, text: 'd5@6 f5@2 a4@8' });
      await s.run('phrase.fugue', { t: 0, bar: 1, voices: 3, stage: 3 });
    },
  },
];

runCreativeRehearsal({
  id: 'minimal-fugue',
  title: 'Minimal-Note Fugue (Sparse Subject & Stretto)',
  sheetFilter: /^(phrase|note|pattern|track|song|edit)\./,
  setup,
  tasks,
  players,
});
