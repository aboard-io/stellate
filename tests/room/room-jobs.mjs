// REHEARSALS of real work in the room (docs/ROOM-PLAN.md, "Testing through the graph", 8), with no page. Somebody who knows what they want and not
// what the app wants: they say a command, and when it is refused they do what it says it needs and say it again. Counted are the steps, how often
// they were told no, and what came of it, measured. What is printed is the same every time.
//   node tools/rehearse.mjs room            what changed since the numbers that were kept        node tools/rehearse.mjs room --keep
import { room } from './machine.mjs';
import { playing, db } from './sound.mjs';

const m = await room(), { C, M, Doc } = m, w = t => process.stdout.write(t + '\n');
let n, no, stuck, began;
const say = async (id, args = {}, deep = 0) => {
  const r = await m.did(id, args); if (r.ok !== false && !r.threw) { ++n; return true; } ++no;
  const c = C.get(id), needs = [c?.needs?.(C.ctx(), args) || []].flat(1), list = !needs.length ? [] : Array.isArray(needs[0]) ? needs : [needs];
  if (deep < 3 && list.length) { for (const [q, a] of list) if (!await say(q, a || {}, deep + 1)) return false; return say(id, args, deep + 1); } stuck.push(`${id}: ${r.why || r.threw?.slice(0, 90)}`); return false;
};
const at = kind => m.table()?.things.find(t => t.kind === kind)?.slot, secs = async (from, bars) => { const e = await playing(m), bar = 240 / M.song.bpm; if (from) e.render(from * bar); return e.render(bars * bar, true); };
const hiss = q => { let s = 0; for (let i = 2; i < q.L.length; ++i) s += (q.L[i] - 2 * q.L[i - 1] + q.L[i - 2]) ** 2; return db(Math.sqrt(s / q.L.length)); };
const apart = (a, b) => { let d = 0, s = 0; for (let i = 0; i < a.L.length; ++i) { d += (a.L[i] - b.L[i]) ** 2; s += a.L[i] ** 2; } return Math.round(10 * Math.log10(d / (s + 1e-12) + 1e-12)); };
/** a job: what it is, and what came of it. Everything it did is taken back at the end, and the song must be as it was */
const job = async (what, run) => {
  m.fresh(); n = no = 0; stuck = []; began = Doc.history.length; const was = m.song(), got = await run(), steps = Doc.history.length - began; let undone = 0; while (Doc.history.length > began && undone < 200) { Doc.undo(); ++undone; }
  if (stuck.length || m.song() !== was) process.exitCode = 1;
  w(`${what}\n  ${n} commands, ${no} told no, ${steps} Undos and ${m.song() === was ? 'then it is as it was' : 'IT IS NOT AS IT WAS'}`); for (const l of [].concat(got)) w('  ' + l); for (const l of stuck) w('  STUCK  ' + l);
};
const tune = l => l.map(([s, note, len]) => ({ s, n: note, l: len, v: 92 }));

await job('String a loop, and play a trombone on to it', async () => {
  await say('stand.add', { kind: 'trombone', x: -150, y: 0 }); const t = M.song.tracks.length - 1; await say('track.select', { t });
  await say('room.tape.use', { value: 'BARK' });
  await say('room.tape.bars', { value: 1 }); await say('room.tape.arm', { value: 0 }); await say('room.add', { kind: 'tape', x: 40, y: 0 });
  if (at('out') == null) await say('room.add', { kind: 'out', x: 160, y: 40 }); await say('room.tie', { from: at('trombone'), to: at('tape') }); await say('room.tie', { from: at('tape'), to: at('out') });
  await say('note.add', { notes: tune([[0, 46, 6], [8, 53, 6]]) });
  // Let only the reel play after the first bar. Repeating the stand's
  // pattern here can mask a tape machine that sleeps with its input.
  await say('section.bars', { k: 0, bars: 1 }); await say('section.add', { blank: true, bars: 8 });
  const wet = await secs(4, 2), rest = M.song.tapeTable?.bars; await say('room.tape.remove'); const dry = await secs(4, 2);
  if (!(wet.rms > 1e-4 && dry.rms < 1e-6)) stuck.push('the recorded loop must outlast its player and stop when removed');
  return `the loop is ${rest} bar long; from bar 5 it is heard at ${db(wet.rms).toFixed(0)} dB, and without the tape at ${db(dry.rms).toFixed(0)}`;
});
await job('Have a machine turn a knob of an instrument', async () => {
  await say('room.add', { kind: 'mainspring', x: 0, y: 0 }); await say('room.add', { kind: 'cam', x: 0, y: -20.6, turn: 270 }); await say('room.set', { slot: at('cam'), key: 'COUNT', value: 100 }); await say('room.add', { kind: 'quills', x: 0, y: -63 });
  const s = m.table(), l = m.T.leans(s, s.things.find(t => t.kind === 'cam')), a = await secs(0, 2); await say('room.take', { slot: at('cam') }); const b = await secs(0, 2);
  return `the rod of the cam leans on ${l.key || 'nothing'}; without the cam the sound differs by ${apart(a, b)} dB`;
});
await job('Find what makes the rattle, and take it away', async () => {
  await say('stand.add', { kind: 'trombone', x: -60, y: 0 }); const t = M.song.tracks.length - 1; await say('track.select', { t }); await say('note.add', { notes: tune([[0, 46, 6], [8, 50, 6]]) });
  for (const [kind, x] of [['cello', 220], ['snare', 70], ['harp', -260]]) await say('room.add', { kind, x, y: 20 }); await say('room.set', { slot: at('snare'), key: 'WIRES', value: 10 }); await say('room.set', { slot: at('snare'), key: 'LOUD', value: 100 });
  // (one at a time out of the room, listened to, and put back: whose going reduces the high-frequency rattle most?)
  const whole = await secs(0, 1);
  /** @type {[string, number][]} */
  const heard = []; for (const kind of ['cello', 'snare', 'harp']) { await say('room.take', { slot: at(kind) }); heard.push([kind, hiss(whole) - hiss(await secs(0, 1))]); Doc.undo(); } heard.sort((a, b) => b[1] - a[1]);
  await say('room.set', { slot: at('snare'), key: 'LEVER', value: 0 }); const quiet = await secs(0, 1);
  return [`hiss reduction without each instrument: ${heard.map(([k, v]) => `${k} ${v.toFixed(2)} dB`).join(', ')}`, `with the snare wires off the hiss goes from ${hiss(whole).toFixed(1)} to ${hiss(quiet).toFixed(1)} dB`];
});
await job('Three players in a room of stone, and then one of them farther off', async () => {
  for (const [kind, x, y] of [['cello', -120, 40], ['clarinet', 0, -20], ['trombone', 130, 40]]) await say('stand.add', { kind, x, y }); await say('room.size', { w: 1200, d: 900, h: 600, walls: 'STONE', mix: 60 });
  for (let i = 1; i <= 3; ++i) { await say('track.select', { t: M.song.tracks.length - i }); await say('note.add', { notes: tune([[(i - 1) * 4, 60 - i * 6, 6]]) }); } const near = await secs(0, 1); await say('room.move', { slot: at('trombone'), x: 450, y: -250 }); const far = await secs(0, 1), t = m.table().things.find(q => q.kind === 'trombone');
  return `three play; the trombone stands at ${Math.round(t.x)}, ${Math.round(t.y)}, and the sound differs by ${apart(near, far)} dB`;
});
w('Waiting: film the band through a kaleidoscope and cut to the snare (the camera); put two synths in and have a machine turn a filter (the synths)');
process.exit(Number(process.exitCode || 0));
