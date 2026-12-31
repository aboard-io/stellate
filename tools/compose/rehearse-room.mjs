// Task 05: Fooling around in the room (stands, tape loops, clockwork, finishes, mics, moving things)
import { mountButton, runCreativeRehearsal } from './rehearse-common.mjs';

/** @param {import('./rehearse-common.mjs').AppStage} s */
function setup(s) {
  mountButton(s, 'room.tape', { x: 24, y: 12, w: 96, h: 36 }, () => ['room.use', { preset: 'tape', notes: false }]);
  mountButton(s, 'room.stone', { x: 132, y: 12, w: 96, h: 36 }, () => ['room.size', { w: 1200, d: 900, h: 550, walls: 'STONE', mix: 55 }]);
  mountButton(s, 'room.wood', { x: 240, y: 12, w: 96, h: 36 }, () => ['room.size', { w: 900, d: 700, h: 420, walls: 'WOOD', mix: 35 }]);
}

/** @type {readonly import('./rehearse-common.mjs').CreativeTask[]} */
const tasks = [
  {
    name: 'room-playful-studio',
    ask: 'Fool around in the Room: set up a tape table, add a trombone stand + snare + clockwork spring/cam, wire trombone into tape and out, set STONE walls with 55% room mics, then change your mind twice: move trombone further into the room, swap walls to WOOD with 35% mic mix, and toggle snare wires.',
    done(w) {
      const tbl = w.A.tabletop?.();
      if (!tbl) return 'No tabletop state';
      const hasTrombone = tbl.things.some(t => t.kind === 'trombone');
      const hasTape = tbl.things.some(t => t.kind === 'tape');
      const hasOut = tbl.things.some(t => t.kind === 'out');
      if (!hasTrombone || !hasTape || !hasOut) return 'Expected trombone, tape, and out in room';
      if ((tbl.strings?.length ?? 0) < 2) return 'Expected trombone -> tape -> out wiring';
      if (tbl.room?.walls !== 'WOOD') return `Expected WOOD walls after revision, got ${tbl.room?.walls}`;
      if (tbl.room?.mix !== 35) return `Expected 35% room mic mix, got ${tbl.room?.mix}`;
      const trombone = tbl.things.find(t => t.kind === 'trombone');
      if (!trombone || trombone.x < 100) return 'Expected trombone moved further across the room (x >= 100)';
      return true;
    },
  },
  {
    name: 'room-curtain-ensemble',
    held: true,
    ask: 'Build an acoustic duo (cello + clarinet) in a CURTAIN room (mix 42%), move clarinet back, and route tape at 2 bars.',
    done(w) {
      const tbl = w.A.tabletop?.();
      if (!tbl) return 'No tabletop state';
      const hasCello = tbl.things.some(t => t.kind === 'cello');
      const hasClarinet = tbl.things.some(t => t.kind === 'clarinet');
      if (!hasCello || !hasClarinet) return 'Expected cello and clarinet stands';
      if (tbl.room?.walls !== 'CURTAIN' || tbl.room?.mix !== 42) return `Expected CURTAIN room at 42% mix`;
      return true;
    },
  },
];

/** @type {readonly import('./rehearse-common.mjs').CreativePlayer[]} */
const players = [
  {
    name: 'tinkerer',
    async play(task, s) {
      if (task.name === 'room-curtain-ensemble') {
        await s.run('room.use', { preset: 'tape', notes: false });
        await s.run('stand.add', { kind: 'cello', x: -120, y: 20 });
        await s.run('stand.add', { kind: 'clarinet', x: 80, y: -40 });
        await s.run('room.size', { w: 1000, d: 800, h: 480, walls: 'CURTAIN', mix: 42 });
        await s.run('room.move', { slot: 'clarinet', x: 240, y: -160 });
        await s.run('room.tape.bars', { value: 2 });
        return;
      }
      s.hand.press('room.tape');
      await s.run('stand.add', { kind: 'trombone', x: -140, y: 10 });
      await s.run('room.add', { kind: 'snare', x: 40, y: 30 });
      await s.run('room.add', { kind: 'mainspring', x: -30, y: -60 });
      await s.run('room.add', { kind: 'out', x: 160, y: 40 });
      await s.run('room.tie', { from: 'trombone', to: 'tape' });
      await s.run('room.tie', { from: 'tape', to: 'out' });
      s.hand.press('room.stone');
      // Change mind #1: move trombone further across the room & turn snare wires
      await s.run('room.move', { slot: 'trombone', x: 260, y: -140 });
      await s.run('room.set', { slot: 'snare', key: 'WIRES', value: 20 });
      // Change mind #2: switch finish from STONE to warm WOOD and dial room mics to 35%
      s.hand.press('room.wood');
      await s.run('room.tape.bars', { value: 2 });
    },
  },
  {
    name: 'curious',
    async play(task, s) {
      if (task.name === 'room-curtain-ensemble') {
        const p0 = players[0]; if (p0) await p0.play(task, s);
        return;
      }
      // Curious player tries to tie before adding the things -> hits refusal -> reads & recovers
      await s.run('room.tie', { from: 'trombone', to: 'tape' });
      await s.run('room.use', { preset: 'tape', notes: false });
      await s.run('stand.add', { kind: 'trombone', x: -120, y: 0 });
      await s.run('room.add', { kind: 'out', x: 160, y: 20 });
      await s.run('room.tie', { from: 'trombone', to: 'tape' });
      await s.run('room.tie', { from: 'tape', to: 'out' });
      await s.run('room.size', { w: 1100, d: 850, h: 500, walls: 'STONE', mix: 55 });
      // Change mind twice: move trombone + switch room walls to WOOD 35%
      await s.run('room.move', { slot: 'trombone', x: 210, y: -110 });
      await s.run('room.size', { w: 900, d: 700, h: 420, walls: 'WOOD', mix: 35 });
    },
  },
];

runCreativeRehearsal({
  id: 'room',
  title: 'Fooling Around in the Room (Finishes, Mics, Wiring, Movement)',
  sheetFilter: /^(room|stand)\./,
  setup,
  tasks,
  players,
});
