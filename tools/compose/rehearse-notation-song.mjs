// Task 04: Writing a song in notation (score.begin + notation.* multi-voice notes, rests, ties, repeats/endings)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'notation.bar', { x: 132, y: 12, w: 84, h: 36 }, () => ['notation.bar.insert', { at: 2, count: 1 }]);
  mountButton(s, 'notation.vary', { x: 228, y: 12, w: 96, h: 36 }, () => ['notation.vary', { kind: 'sequence', steps: 1, fromBar: 0, toBar: 1, mode: 'after' }]);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'notation-multi-voice-song',
    ask: 'Start a 3/4 piece in G via score.begin, write a 2-voice notation phrase with chords, an explicit voice-2 rest, a tie, slurs, dynamics, and inserted bar, then change your mind twice: shift the key to D major (2 sharps) and revise voice 2 + phrase variation.',
    done(w) {
      const s = w.song;
      if (s.key !== 2) return `Expected D major (key=2), got key=${s.key}`;
      const score = Reflect.get(Object(s), 'score');
      const rests = Reflect.get(Object(score || {}), 'rests');
      if (!Array.isArray(rests) || !rests.length) return 'Expected explicit notation rest in score.rests';
      const right = s.tracks[0]?.patterns?.flatMap(p => p.notes || []) || [];
      if (right.length < 6) return `Expected >= 6 melody notes on right hand, got ${right.length}`;
      const hasVc2 = right.some(n => Reflect.get(Object(n), 'vc') === 2);
      if (!hasVc2) return 'Expected voice 2 notes (vc=2)';
      const hasTie = right.some(n => (n.s % 12) + (n.l ?? 0) > 12);
      if (!hasTie) return 'Expected tied note crossing barline in score';
      return true;
    },
  },
  {
    name: 'notation-repeat-ending',
    held: true,
    ask: 'Compose a 4-bar 4/4 phrase in C, vary bars 1-2 into a 2nd ending (1st/2nd volta endings + repeat block), and add dynamics.',
    done(w) {
      const s = w.song;
      const score = Reflect.get(Object(s), 'score');
      const repeats = Reflect.get(Object(score || {}), 'repeats');
      if (!Array.isArray(repeats) || !repeats.length) return 'Expected repeat block in score.repeats';
      const firstRepeat = repeats[0];
      const endings = firstRepeat ? Reflect.get(Object(firstRepeat), 'endings') : null;
      if (!Array.isArray(endings) || endings.length < 2) return 'Expected 1st and 2nd volta endings';
      return true;
    },
  },
];

/** @typedef {import('../../ui/lib/command-graph/index.js').JsonObject} JsonObject */

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'engraver',
    async play(task, s) {
      if (task.name === 'notation-repeat-ending') {
        await s.run('score.begin', { meter: '4/4', key: 'C', bpm: 108, bars: 4, sound: 'Grand piano, model' });
        await s.run('notation.note.put', { t: 0, bar: 0, step: 0, n: 64, l: 4, dy: 'mp', slur: 'start' });
        await s.run('notation.note.put', { t: 0, bar: 0, step: 4, n: 67, l: 4 });
        await s.run('notation.note.put', { t: 0, bar: 0, step: 8, n: 72, l: 8, slur: 'stop' });
        await s.run('notation.note.put', { t: 0, bar: 1, step: 0, n: 71, l: 8, art: 'tenuto' });
        await s.run('notation.note.put', { t: 0, bar: 1, step: 8, n: 67, l: 8 });
        await s.run('notation.vary', { t: 0, kind: 'transpose', semitones: 2, fromBar: 0, toBar: 1, mode: 'ending' });
        return;
      }
      await s.run('score.begin', { meter: '3/4', key: 'G', bpm: 96, bars: 4, sound: 'Grand piano, model' });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 0, n: 67, l: 4, vc: 1 });
      await s.run('notation.note.edit', { t: 0, bar: 0, i: 0, dy: 'mp', slur: 'start' });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 4, n: 71, l: 4, vc: 1 });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 8, n: 74, l: 4, vc: 1 });
      await s.run('notation.note.edit', { t: 0, bar: 0, i: 2, tie: 'start', slur: 'stop' });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 0, rest: true, l: 4, vc: 2 });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 4, vc: 2, notes: [{ n: 62, l: 8 }, { n: 67, l: 8 }] });
      await s.run('notation.note.put', { t: 0, bar: 1, step: 4, n: 72, l: 8, vc: 1 });
      // Insert bar and sequence phrase
      s.hand.press('notation.bar');
      s.hand.press('notation.vary');
      // Change mind #1: change key signature to D major (2 sharps)
      await s.run('notation.attr.set', { t: 0, fifths: 2, minor: false });
      // Change mind #2: revise voice 2 chord articulation and raise melody bar 0 note 1
      await s.run('notation.select', { tracks: [0], fromBar: 0, toBar: 0 });
      await s.run('notation.note.edit', { t: 0, bar: 0, i: 0, dn: 2, art: 'tenuto' });
    },
  },
  {
    name: 'copyist',
    async play(task, s) {
      if (task.name === 'notation-repeat-ending') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Copyist tries an invalid note pitch -> refused, then starts score cleanly
      await s.run('notation.note.put', { t: 0, bar: 0, step: 0, n: 200, l: 4 });
      await s.run('score.begin', { meter: '3/4', key: 'G', bpm: 96, bars: 4, sound: 'Grand piano, model' });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 0, n: 67, l: 4, vc: 1 });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 4, n: 69, l: 4, vc: 1 });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 8, n: 71, l: 4, vc: 1 });
      await s.run('notation.note.edit', { t: 0, bar: 0, i: 2, tie: 'start' });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 0, rest: true, l: 4, vc: 2 });
      await s.run('notation.note.put', { t: 0, bar: 0, step: 4, n: 62, l: 8, vc: 2 });
      await s.run('notation.note.put', { t: 0, bar: 1, step: 4, n: 74, l: 8, vc: 1 });
      // Change mind #1: switch key to D major
      await s.run('notation.attr.set', { t: 0, fifths: 2, minor: false });
      // Change mind #2: copy/vary phrase and add dynamic marking
      await s.run('notation.vary', { t: 0, kind: 'sequence', steps: 1, fromBar: 0, toBar: 1, mode: 'after' });
      await s.run('notation.note.edit', { t: 0, bar: 0, i: 0, dy: 'mf' });
    },
  },
];

runCreativeRehearsal({
  id: 'notation-song',
  title: 'Writing a Song in Notation (Multi-Voice, Rests, Ties, Endings)',
  sheetFilter: /^(score|notation)\./,
  setup,
  tasks,
  players,
});
