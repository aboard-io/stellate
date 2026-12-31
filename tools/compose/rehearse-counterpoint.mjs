// Task 02: Learning counterpoint (course.open, cantus, check, mend, voice 2 revision)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'course.check', { x: 148, y: 12, w: 84, h: 36 }, () => ['course.check']);
  mountButton(s, 'course.mend', { x: 244, y: 12, w: 84, h: 36 }, () => ['course.mend']);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'counterpoint-species-study',
    ask: 'Open the Counterpoint course, complete a phase with checking and mending, then change your mind twice: switch to a new cantus, revise voice 2 (oboe LINE) using contrary motion, and pass the counterpoint rule check.',
    done(w) {
      const cp = w.win.S88Counterpoint;
      if (!cp) return 'Counterpoint engine missing';
      const cf = w.song.tracks[1]?.patterns?.[0]?.notes?.map(n => ({ s: n.s, n: n.n, l: n.l ?? 8 })) || [];
      const line = w.song.tracks[2]?.patterns?.[0]?.notes?.map(n => ({ s: n.s, n: n.n, l: n.l ?? 8 })) || [];
      if (cf.length < 8) return `Expected cantus on track 1 (>=8 notes), got ${cf.length}`;
      if (line.length < 8) return `Expected voice 2 on track 2 (>=8 notes), got ${line.length}`;
      const checked = cp.check({ cf, cp: line, species: 1, key: w.song.key ?? 0, scale: w.song.scale ?? 'MAJOR' });
      if (!checked.ok) return `Counterpoint check failed: ${JSON.stringify(checked.marks.slice(0, 2))}`;
      return true;
    },
  },
  {
    name: 'counterpoint-second-species',
    held: true,
    ask: 'Write a 2-notes-against-1 (second species) counterpoint line over the cantus with clean passing dissonance and cadential suspension.',
    done(w) {
      const cp = w.win.S88Counterpoint;
      if (!cp) return 'Counterpoint engine missing';
      const cf = w.song.tracks[1]?.patterns?.[0]?.notes?.map(n => ({ s: n.s, n: n.n, l: n.l ?? 8 })) || [];
      const line = w.song.tracks[2]?.patterns?.[0]?.notes?.map(n => ({ s: n.s, n: n.n, l: n.l ?? 4 })) || [];
      if (line.length < 14) return `Expected second-species line (>=14 notes), got ${line.length}`;
      const checked = cp.check({ cf, cp: line, species: 2, key: w.song.key ?? 0, scale: w.song.scale ?? 'MAJOR' });
      if (!checked.ok) return `Second species check failed: ${JSON.stringify(checked.marks.slice(0, 2))}`;
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'composer',
    async play(task, s) {
      await s.run('course.open', { name: 'counterpoint' });
      await s.run('course.skip'); // Move to FIRST SPECIES (phase 2)
      if (task.name === 'counterpoint-second-species') {
        await s.run('course.skip'); // phase 3: MOTIONS
        await s.run('course.skip'); // phase 4: PARALLELS
        await s.run('course.skip'); // phase 5: TWO AGAINST ONE (second species)
        // Cantus in phase 5: C4 D4 F4 E4 G4 F4 D4 C4 (8-step notes)
        // Second species passing counterpoint (4-step half notes ending on octave C5):
        await s.run('phrase.put', {
          t: 2, bar: 1, bars: 4,
          text: 'c5@4 a4@4 b4@4 c5@4 | b4@4 a4@4 e5@4 d5@4 | f5@4 d5@4 c5@4 e5@4 | a4@4 b4@4 c5@8',
        });
        await s.run('course.check');
        return;
      }
      // First species: write an initial flawed draft (with parallel fifths) to verify check + mend
      await s.run('phrase.put', {
        t: 2, bar: 1, bars: 4,
        text: 'g4@8 a4@8 | g4@8 d5@8 | c5@8 b4@8 | a4@8 c5@8',
      });
      await s.run('course.check');
      // Change mind #1: switch to another cantus with NEW CANTUS
      await s.run('course.cantus');
      // Cantus 2 is c4 e4 f4 g4 e4 f4 d4 c4; write a first draft on voice 2, then revise it cleanly
      await s.run('phrase.put', {
        t: 2, bar: 1, bars: 4,
        text: 'g4@8 g4@8 | a4@8 b4@8 | g4@8 a4@8 | f4@8 c5@8',
      });
      await s.run('course.check');
      // Change mind #2: revise voice 2 with clean contrary motion and consonances
      await s.run('phrase.put', {
        t: 2, bar: 1, bars: 4,
        text: 'c5@8 b4@8 | a4@8 b4@8 | c5@8 d5@8 | b4@8 c5@8',
      });
      await s.run('course.check');
      await s.run('course.hear', { which: 'task' });
      await s.run('course.show', { which: 'task' });
    },
  },
  {
    name: 'student',
    async play(task, s) {
      // Student tries checking/advancing before opening a course -> hits refusals, follows hints
      await s.run('course.check');
      await s.run('course.next');
      await s.run('course.open', { name: 'counterpoint' });
      await s.run('course.next'); // Refused before check or phase needs check -> falls back to skip
      await s.run('course.skip');
      if (task.name === 'counterpoint-second-species') {
        await s.run('course.skip');
        await s.run('course.skip');
        await s.run('course.skip');
        await s.run('phrase.put', {
          t: 2, bar: 1, bars: 4,
          text: 'c5@4 a4@4 b4@4 c5@4 | b4@4 a4@4 e5@4 d5@4 | f5@4 d5@4 c5@4 e5@4 | a4@4 b4@4 c5@8',
        });
        s.hand.press('course.check');
        return;
      }
      // Go to phase 3 ("THE MOTIONS") which has a cantus with a mendable parallel fifth
      await s.run('course.skip');
      s.hand.press('course.check');
      s.hand.press('course.mend');
      // Change mind #1: try another cantus
      await s.run('course.cantus');
      // Return to phase 2 for full first-species composition & voice 2 revision
      await s.run('course.back');
      await s.run('phrase.put', {
        t: 2, bar: 1, bars: 4,
        text: 'c5@8 b4@8 | a4@8 b4@8 | c5@8 d5@8 | b4@8 c5@8',
      });
      await s.run('course.check');
    },
  },
];

runCreativeRehearsal({
  id: 'counterpoint',
  title: 'Learning Counterpoint (2-Voice Species & Revision)',
  sheetFilter: /^(course|phrase|note|sel|track)\./,
  setup,
  tasks,
  players,
});
