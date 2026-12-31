// Task 10 (Bonus A): Maqam & Canvas Improvisation (microtonal scale + Canvas chalk/dots strokes)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'maqam.bayati', { x: 24, y: 12, w: 96, h: 36 }, () => ['scale.write', { text: 'D Bayati' }]);
  mountButton(s, 'chalk.melody', { x: 132, y: 12, w: 96, h: 36 }, () => ['chalk.new', { kind: 'melody', name: 'Oud Chalk' }]);
  mountButton(s, 'chalk.drums', { x: 240, y: 12, w: 96, h: 36 }, () => ['chalk.new', { kind: 'drums', name: 'Riq Dots' }]);
  mountButton(s, 'chalk.straight', { x: 348, y: 12, w: 84, h: 36 }, () => ['chalk.straighten', { value: 75 }]);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'maqam-canvas-improvisation',
    ask: 'Set D Bayati microtonal maqam, open Canvas chalk tracks (melody + drums), draw freehand pitch-gliding maqam phrases and rhythmic drum dots, slice & straighten strokes, then change your mind twice: transpose/shift the maqam chalk phrase, switch between slide and keys modes, and re-quantize drum dots.',
    done(w) {
      const s = w.song;
      if (s.tuning?.scale?.[1] !== 150) return 'Expected D Bayati microtonal 150-cent tuning';
      const chalkTracks = s.tracks.filter(tr => {
        const ch = Reflect.get(Object(tr), 'chalk');
        const strokes = ch ? Reflect.get(Object(ch), 'strokes') : null;
        return Array.isArray(strokes) && strokes.length > 0;
      });
      if (chalkTracks.length < 2) return `Expected at least 2 drawn Canvas chalk tracks, got ${chalkTracks.length}`;
      const noteCount = chalkTracks.reduce((n, tr) => n + (tr.patterns || []).reduce((m, p) => m + (p.notes?.length || 0), 0), 0);
      if (noteCount < 4) return `Expected compiled Canvas notes (>=4), got ${noteCount}`;
      return true;
    },
  },
  {
    name: 'maqam-canvas-call-response',
    held: true,
    ask: 'Add a second Canvas layer in D Hijaz/Bayati with rhythmic dots responding to the melody chalk.',
    done(w) {
      const s = w.song;
      const hasMultiLayer = s.tracks.some(tr => {
        const ch = Reflect.get(Object(tr), 'chalk');
        const layers = ch ? Reflect.get(Object(ch), 'layers') : null;
        return Array.isArray(layers) && layers.length >= 2;
      });
      if (!hasMultiLayer) return 'Expected multi-layer Canvas chalk track';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'improviser',
    async play(task, s) {
      s.hand.press('maqam.bayati');
      s.hand.press('chalk.melody');
      const melT = s.world().song.tracks.length - 1;
      await s.run('track.select', { t: melT });
      // Draw freehand maqam phrase on Canvas
      await s.run('chalk.draw', {
        t: melT,
        strokes: [
          { k: 0, m: [0, 6200, 92, 192, 6400, 88, 384, 6500, 96, 576, 6200, 84] },
          { k: 0, m: [768, 6700, 100, 960, 6500, 90, 1152, 6400, 85] },
        ],
      });
      if (task.name === 'maqam-canvas-call-response') {
        await s.run('chalk.layer', { t: melT, add: true });
        await s.run('chalk.draw', { t: melT, strokes: [{ k: 0, layer: 1, m: [192, 6900, 88, 576, 6700, 84] }] });
        return;
      }
      // Add drum dots Canvas track
      s.hand.press('chalk.drums');
      const drumT = s.world().song.tracks.length - 1;
      await s.run('chalk.draw', {
        t: drumT,
        strokes: [
          { k: 1, m: [0, 50, 110] },
          { k: 1, m: [256, 150, 85] },
          { k: 1, m: [512, 50, 105] },
          { k: 1, m: [640, 250, 75] },
        ],
      });
      await s.run('chalk.rhythm', { t: drumT, id: '1/8' });
      // Change mind #1: slice and shift melody stroke up a step and straighten intonation
      await s.run('chalk.slice', { t: melT, list: [0], grid: 4 });
      await s.run('chalk.change', { t: melT, list: [0], by: 4, up: 200 });
      await s.run('track.select', { t: melT });
      s.hand.press('chalk.straight');
      // Change mind #2: test keys mode vs slide mode on melody chalk, keep slide
      await s.run('chalk.set', { t: melT, how: 'keys' });
      await s.run('chalk.set', { t: melT, how: 'slide' });
    },
  },
  {
    name: 'sketcher',
    async play(task, s) {
      if (task.name === 'maqam-canvas-call-response') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Sketcher tries to transform chalk before drawing anything -> refused
      await s.run('chalk.change', { t: 0, by: 4 });
      const p0 = players[0]; if (p0) await p0.play(task, s);
    },
  },
];

runCreativeRehearsal({
  id: 'maqam-canvas',
  title: 'Bonus A: Maqam & Canvas Improvisation (Microtonal + Chalk/Dots)',
  sheetFilter: /^(scale|theory|chalk)\./,
  setup,
  tasks,
  players,
});
