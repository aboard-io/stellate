// Task 11 (Bonus B): Custom Genre Remix & Mastering (Genre Editor + Final Mix -> Reverb -> Delay chain)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'genre.blank', { x: 24, y: 12, w: 96, h: 36 }, () => ['design.genre.blank']);
  mountButton(s, 'genre.prog', { x: 132, y: 12, w: 96, h: 36 }, () => ['design.genre.prog.add', { value: 'I VI IV V' }]);
  mountButton(s, 'master.verb', { x: 240, y: 12, w: 96, h: 36 }, () => ['grid.put', { g: -1, cell: 0, type: 'VERBLAB' }]);
  mountButton(s, 'master.delay', { x: 348, y: 12, w: 96, h: 36 }, () => ['grid.put', { g: -1, cell: 1, type: 'DELAYLAB' }]);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'custom-genre-and-master-chain',
    ask: 'Create a custom genre in the Genre Editor (tempo, mode, custom progression, bass/lead theme, drum pattern), save it as your own, generate a song with it, then change your mind twice: revise the genre chorus progression & drum steps, regenerate/remix, and finish with a console, limiter, and Final Mix -> Reverb -> Delay chain on master.',
    done(w) {
      const s = w.song;
      if (s.tracks.length < 3) return `Expected generated song tracks, got ${s.tracks.length}`;
      const ins = Reflect.get(Object(s.mix || {}), 'inserts');
      const hasVerb = Array.isArray(ins) && ins.some(x => x && Reflect.get(Object(x), 'type') === 'VERBLAB');
      const hasDelay = Array.isArray(ins) && ins.some(x => x && Reflect.get(Object(x), 'type') === 'DELAYLAB');
      if (!hasVerb || !hasDelay) return 'Expected master VERBLAB -> DELAYLAB finishing chain';
      const hasConsole = !!Reflect.get(Object(s), 'console');
      if (!hasConsole) return 'Expected mastering console on song';
      return true;
    },
  },
  {
    name: 'custom-genre-blend-master',
    held: true,
    ask: 'Open a factory genre, customize its section parts, blend with band.slider, and finish with Final Mix -> VERBLAB -> DELAYLAB.',
    done(w) {
      const s = w.song;
      const ins = Reflect.get(Object(s.mix || {}), 'inserts');
      const hasVerb = Array.isArray(ins) && ins.some(x => x && Reflect.get(Object(x), 'type') === 'VERBLAB');
      const hasDelay = Array.isArray(ins) && ins.some(x => x && Reflect.get(Object(x), 'type') === 'DELAYLAB');
      if (!hasVerb || !hasDelay) return 'Expected master VERBLAB -> DELAYLAB finishing chain';
      if (s.tracks.length < 3) return 'Expected tracks from remixed genre song';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'designer',
    async play(task, s) {
      if (task.name === 'custom-genre-blend-master') {
        await s.run('design.genre.open', { name: 'HOUSE' });
        await s.run('design.genre.prog.add', { value: 'I V VI IV' });
        await s.run('design.genre.make');
        await s.run('band.sliderPick', {});
        await s.run('band.slider', { value: 35 });
        await s.run('grid.put', { g: -1, cell: 0, type: 'VERBLAB' });
        await s.run('grid.put', { g: -1, cell: 1, type: 'DELAYLAB' });
        await s.run('grid.join', { g: -1, from: -1, to: 0, kind: 'all', level: 100 });
        await s.run('grid.join', { g: -1, from: 0, to: 1, kind: 'all', level: 100 });
        await s.run('mix.limiter');
        return;
      }
      s.hand.press('genre.blank');
      await s.run('design.genre.num', { f: 'bpm', value: 118 });
      await s.run('design.genre.pick', { f: 'mode', value: 'DOR' });
      s.hand.press('genre.prog');
      await s.run('design.genre.tune.set', { c: 0, k: 0, value: '1-..1-..5-..3-..' });
      await s.run('design.genre.beat.hit', { k: 0, lane: 'K', step: 2, value: 'x' });
      await s.run('design.genre.save', { value: 'MY DORIAN GROOVE' });
      await s.run('design.genre.make');
      // Change mind #1: revise genre chorus chords & lead theme, save & regenerate
      await s.run('design.genre.prog.set', { p: 1, value: 'IV V I VI' });
      await s.run('design.genre.tune.set', { c: 2, k: 0, value: '5-6-5-3-1---3-2-' });
      await s.run('design.genre.save', { value: 'MY DORIAN GROOVE' });
      await s.run('design.genre.make');
      // Change mind #2: apply console + limiter + Final Mix -> Reverb -> Delay chain
      await s.run('mix.smart');
      await s.run('mix.console', { value: 'Guitar wall' });
      await s.run('mix.limiter');
      s.hand.press('master.verb');
      s.hand.press('master.delay');
      await s.run('grid.join', { g: -1, from: -1, to: 0, kind: 'all', level: 100 });
      await s.run('grid.join', { g: -1, from: 0, to: 1, kind: 'all', level: 100 });
      await s.run('insert.mix', { g: -1, slot: 0, value: 22 });
      await s.run('insert.mix', { g: -1, slot: 1, value: 16 });
      await s.run('mix.gain', { value: 2 });
    },
  },
  {
    name: 'remixer',
    async play(task, s) {
      if (task.name === 'custom-genre-blend-master') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Remixer tries to save before opening a genre -> refused -> recovers
      await s.run('design.genre.save', { value: 'EARLY SAVE' });
      const p0 = players[0]; if (p0) await p0.play(task, s);
    },
  },
];

runCreativeRehearsal({
  id: 'custom-genre-master',
  title: 'Bonus B: Custom Genre Remix & Mastering (Genre Editor + Final Mix Chain)',
  sheetFilter: /^(design\.genre|band\.slider|mix|grid|insert)\./,
  setup,
  tasks,
  players,
});
