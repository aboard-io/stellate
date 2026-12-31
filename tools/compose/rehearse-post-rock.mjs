// Task 09: Adding effects to a post-rock song (guitars/keys + VERBLAB + DELAYLAB + Lab Main Mix + Final Mix -> Reverb -> Delay chain)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'fx.guitar.verb', { x: 24, y: 12, w: 96, h: 36 }, () => ['insert.add', { t: 0, type: 'VERBLAB' }]);
  mountButton(s, 'fx.guitar.delay', { x: 132, y: 12, w: 96, h: 36 }, () => ['insert.add', { t: 0, type: 'DELAYLAB' }]);
  mountButton(s, 'fx.master.verb', { x: 240, y: 12, w: 108, h: 36 }, () => ['grid.put', { g: -1, cell: 0, type: 'VERBLAB' }]);
  mountButton(s, 'fx.master.delay', { x: 360, y: 12, w: 108, h: 36 }, () => ['grid.put', { g: -1, cell: 1, type: 'DELAYLAB' }]);
}

/** @param {HeadlessComposeSong} s */
function hasMasterVerbDelay(s) {
  const ins = Reflect.get(Object(s.mix || {}), 'inserts');
  if (!Array.isArray(ins)) return false;
  const v = ins.find(x => x && Reflect.get(Object(x), 'type') === 'VERBLAB' && Reflect.get(Object(x), 'on') !== 0);
  const d = ins.find(x => x && Reflect.get(Object(x), 'type') === 'DELAYLAB' && Reflect.get(Object(x), 'on') !== 0);
  return !!v && !!d;
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'post-rock-fx-and-master-chain',
    ask: 'Arrange a 4-track post-rock song (Guitar, Keys, Bass, Drums), add shimmer VERBLAB & DELAYLAB to Guitar + Lab Main Mix balance, wire Final Mix -> Reverb -> Delay on master (g=-1), then change your mind twice: swap/adjust Guitar Delay & Reverb Lab Main Mix wet/dry balance, add shimmer automation via insert.wander, and refine Master Reverb -> Delay mix.',
    done(w) {
      const s = w.song;
      if (s.tracks.length < 4) return 'Expected 4 post-rock tracks';
      const gtrIns = s.tracks[0]?.inserts || [];
      const hasGtrVerb = gtrIns.some(x => Reflect.get(Object(x), 'type') === 'VERBLAB');
      const hasGtrDelay = gtrIns.some(x => Reflect.get(Object(x), 'type') === 'DELAYLAB');
      if (!hasGtrVerb || !hasGtrDelay) return 'Expected VERBLAB and DELAYLAB on Guitar track';
      if (!hasMasterVerbDelay(s)) return 'Expected active Final Mix -> VERBLAB -> DELAYLAB chain on master (g=-1)';
      const hasLanes = (s.tracks[0]?.patterns?.[0]?.lanes?.length ?? 0) > 0;
      if (!hasLanes) return 'Expected effect automation lanes from insert.wander/insert.path';
      return true;
    },
  },
  {
    name: 'post-rock-climax-swell',
    held: true,
    ask: 'Add a Climax section with FUZZLAB drive on Guitar and wetter Master Reverb -> Delay tail without breaking the serial master chain.',
    done(w) {
      const s = w.song;
      if (s.sections.length < 2) return 'Expected Climax section';
      const hasFuzz = (s.tracks[0]?.inserts || []).some(x => Reflect.get(Object(x), 'type') === 'FUZZLAB');
      if (!hasFuzz) return 'Expected FUZZLAB insert on Guitar';
      if (!hasMasterVerbDelay(s)) return 'Master VERBLAB -> DELAYLAB chain broken';
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'producer',
    async play(task, s) {
      await s.run('song.name', { value: 'Post-Rock Horizon' });
      await s.run('song.bpm', { value: 112 });
      await s.run('song.key', { value: 4 });
      await s.run('song.scale', { value: 'MINOR' });
      const init = s.world().song.tracks.length;
      await s.run('track.addPreset', { name: 'Electric guitar, model', as: 'Guitar', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Tine piano, model', as: 'Keys', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Picked bass, model', as: 'Bass', kind: 'patch' });
      await s.run('track.addPreset', { name: 'Acoustic kit, sampled', as: 'Drums', kind: 'kit' });
      for (let i = 0; i < init; i++) await s.run('track.remove', { t: 0 });
      await s.run('phrase.put', { t: 0, bar: 1, bars: 2, text: 'e4@4 b4@4 g5@4 f#5@4 | e5@8 d5@8' });
      await s.run('phrase.put', { t: 1, bar: 1, bars: 2, text: '[e4,g4,b4]@16 | [c4,e4,g4]@16' });
      await s.run('phrase.put', { t: 2, bar: 1, bars: 2, text: 'e2@8 e2@8 | c2@8 d2@8' });
      // Add Guitar VERBLAB + DELAYLAB + Lab Main Mix
      s.hand.press('fx.guitar.verb');
      s.hand.press('fx.guitar.delay');
      await s.run('insert.mix', { t: 0, slot: 0, value: 48 });
      await s.run('insert.mix', { t: 0, slot: 1, value: 42 });
      // Wire Final Mix -> Reverb -> Delay chain on Master (g=-1)
      s.hand.press('fx.master.verb');
      s.hand.press('fx.master.delay');
      await s.run('grid.join', { g: -1, from: -1, to: 0, kind: 'all', level: 100 });
      await s.run('grid.join', { g: -1, from: 0, to: 1, kind: 'all', level: 100 });
      await s.run('insert.mix', { g: -1, slot: 0, value: 24 });
      await s.run('insert.mix', { g: -1, slot: 1, value: 18 });
      if (task.name === 'post-rock-climax-swell') {
        await s.run('section.add', { name: 'Climax', at: 1, bars: 4, blank: true });
        await s.run('insert.add', { t: 0, type: 'FUZZLAB' });
        await s.run('insert.mix', { g: -1, slot: 0, value: 34 });
        await s.run('insert.mix', { g: -1, slot: 1, value: 26 });
        return;
      }
      // Change mind #1: want Delay BEFORE Reverb on Guitar & adjust Main Mix wet/dry + add wander motion
      await s.run('insert.move', { t: 0, slot: 1, to: 0 });
      await s.run('insert.mix', { t: 0, slot: 0, value: 36 });
      await s.run('insert.mix', { t: 0, slot: 1, value: 58 });
      await s.run('insert.wander', { t: 0, slot: 1, seed: 42 });
      // Change mind #2: give Master Delay slightly more tail and tame Master Reverb wet mix
      await s.run('insert.mix', { g: -1, slot: 0, value: 20 });
      await s.run('insert.mix', { g: -1, slot: 1, value: 25 });
    },
  },
  {
    name: 'guitarist',
    async play(task, s) {
      if (task.name === 'post-rock-climax-swell') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Guitarist tries to adjust Lab Main Mix before adding an insert -> refused
      await s.run('insert.mix', { t: 0, slot: 0, value: 50 });
      const p0 = players[0]; if (p0) await p0.play(task, s);
    },
  },
];

runCreativeRehearsal({
  id: 'post-rock',
  title: 'Adding Effects to a Post-Rock Song (Labs Main Mix + Final Mix -> Reverb -> Delay)',
  sheetFilter: /^(insert|grid|bus|track|phrase|section)\./,
  setup,
  tasks,
  players,
});
