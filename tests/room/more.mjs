// WHAT THE MAP DOES NOT SAY (docs/ROOM-PLAN.md, "Settled after a reading of the plan", 9): what must be refused; three and more in a ring; a slot used
// again when its thing was taken away; mute and solo; the tape the other way.
//   cases()        [{ what, run(m) }]    run gives { steps, wrong } as an edge does
// What waits for its parts: a jump in the middle of feedback, and what stands before a mirror (the camera), ten minutes on a phone (a phone).
import { holds, stands } from './holds.mjs';
import { KINDS, breaks } from './map.mjs';
import { readFileSync } from 'node:fs';
import { playing, db } from './sound.mjs';

const T_ = id => 'room.' + id, both = () => KINDS.filter(q => q.ins.length && q.outs.length && q.class !== 'end').map(q => q.id);
/** steps one after another, each held to the rules; and what else is wrong */
const at = m => {
  const steps = [], wrong = [], no = (rule, says) => wrong.push({ rule, says, step: steps.length });
  return { steps, wrong, no, async go(id, args = {}, may = true) { const q = await m.did(id, args); steps.push([id, args]); for (const e of holds(m, q)) wrong.push({ ...e, step: steps.length, at: [id, args] }); if (may && !q.ok) no('done', `${id}: ${q.why || q.threw}`); return q; } };
};
const loud = async (m, secs = 1.5) => db((await playing(m)).render(secs).rms);

// ---------------------------------------------------------------- what must be refused, with a reason, and nothing changed
const NOT = [
  ['a kind there is none of', T_('add'), { kind: 'theremin-of-glass' }], ['a thing nobody has', T_('take'), { slot: 23 }], ['the way out chosen', T_('choose'), { slot: 'Way out' }],
  ['tied to itself', T_('tie'), { from: 1, to: 1 }], ['tied to nothing', T_('tie'), { from: 1, to: 23 }], ['out of the way out', T_('tie'), { from: 'Way out', to: 1 }], ['a belt round a piano', T_('tie'), { from: 1, to: 2, belt: true }],
  ['a string that is not there', T_('untie'), { string: 99 }], ['a dial it has not', T_('set'), { slot: 1, key: 'NOPE', value: 5 }], ['played by a machine’s own arm', 'stand.by', { slot: 2, fresh: true }], ['played by no track', 'stand.by', { slot: 1, track: 99 }],
  ['laid on what takes nothing', T_('lay'), { slot: 2, what: 'bolt', key: 60, along: 40 }], ['made of what it is not', T_('make'), { slot: 1, part: 'BELL', of: 'cheese' }], ['a start nobody made', T_('use'), { preset: 'no-such-table', t: 0 }], ['a string plucked on a wheel', T_('pluck'), { slot: 2, key: 60, along: 30 }],
];
const refused = NOT.map(([what, id, args]) => ({ what: `refused: ${what}`, async run(m) {
  m.fresh(); const s = at(m); await s.go(T_('add'), { kind: 'piano', x: 0, y: 0 }); const a = m.table().things.at(-1).slot; await s.go(T_('add'), { kind: 'fan', x: 200, y: 0 }); const b = m.table().things.at(-1).slot;
  const real = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, ['slot', 'from', 'to'].includes(k) && v === 1 ? a : ['slot', 'to'].includes(k) && v === 2 ? b : v])), q = await s.go(id, real, false); if (q.ok) s.no('no', `${what}: it was not refused${q.now === q.was ? ', and did nothing' : ''}`); return s;
} }));
refused.push({ what: 'refused: a belt with something in its way', async run(m) {
  m.fresh(); const s = at(m); for (const [kind, x] of [['mainspring', -110], ['snare', 0], ['flywheel', 110]]) await s.go(T_('add'), { kind, x, y: 170 }); const l = m.table().things.slice(-3).map(t => t.slot);
  const q = await s.go(T_('tie'), { from: l[0], to: l[2], belt: true }, false); if (q.ok) s.no('belt', 'a belt goes through a snare drum'); await s.go(T_('take'), { slot: l[1] }); await s.go(T_('tie'), { from: l[0], to: l[2], belt: true }); return s;
} });
refused.push({ what: 'refused: a thing too many', async run(m) { m.fresh(); const s = at(m); let q; for (let i = 0; i <= m.T.MOST; ++i) { q = await m.did(T_('add'), { kind: 'gong', x: i * 90 % 900 - 450, y: Math.floor(i / 10) * 90 - 200 }); s.steps.push([T_('add'), { kind: 'gong', x: i * 90 % 900 - 450, y: Math.floor(i / 10) * 90 - 200 }]); if (!q.ok) break; } if (q.ok) s.no('no', `${m.T.MOST} is the most, and there are more`); else s.wrong.push(...holds(m, q), ...stands(m).filter(e => e.rule !== 'walls')); return s; } });

// ---------------------------------------------------------------- rings: each gives to the next and the last to the first
const ring = (l, dress = []) => ({ what: `ring: ${l.join(', ')}`, async run(m) {
  m.fresh(); const s = at(m); await s.go('stand.add', { kind: 'snare', x: 0, y: -150 }); await s.go(T_('add'), { kind: 'out', x: 0, y: 300 }); const first = m.table().things.find(t => t.kind === 'snare').slot, slots = [];
  for (const [i, kind] of l.entries()) { await s.go(T_('add'), { kind, x: Math.round(Math.cos(i / l.length * 6.283) * 170), y: Math.round(Math.sin(i / l.length * 6.283) * 170) + 60 }); slots.push(m.table().things.at(-1).slot); }
  await s.go(T_('tie'), { from: first, to: slots[0] }); for (const [i, a] of slots.entries()) await s.go(T_('tie'), { from: a, to: slots[(i + 1) % slots.length] }); await s.go(T_('tie'), { from: slots.at(-1), to: 'Way out' });
  await s.go('track.select', { t: m.M.song.tracks.length - 1 }, false); await m.w.S88Spl.run('note.add notes=[[0,"C3",2],[8,"C3",2]]', m.A.splHost, undefined); s.steps.push(['note.add', { notes: [[0, 'C3', 2], [8, 'C3', 2]] }]);
  const e = await playing(m), a = e.render(3), b = e.render(3); if (a.peak === Infinity || b.peak === Infinity) s.no('finite', 'a ring of ' + l.join(', ')); else if (Math.max(a.peak, b.peak) > 16) s.no('limit', `its peak is ${Math.max(a.peak, b.peak).toFixed(1)}`); else if (a.first < 0) s.no('heard', 'nothing comes round');
  return s;
} });
// ---------------------------------------------------------------- a slot used again: nothing of the last one is left in it
const again = (one, two) => ({ what: `again: ${two} where ${one} was`, async run(m) {
  m.fresh(); const s = at(m); await s.go(T_('add'), { kind: 'gong', x: -260, y: 0 }); await s.go(T_('add'), { kind: one, x: 0, y: 0 }); const slot = m.table().things.at(-1).slot, k = KINDS.find(q => q.id === one), gong = m.table().things.find(t => t.kind === 'gong').slot;
  if (k.outs.length) await s.go(T_('tie'), { from: slot, to: 'Way out' }, false); if (k.lays?.length) await s.go(T_('lay'), { slot, what: k.lays[0], key: 60, along: 40 }, false); if (k.wears) await s.go(T_('wear'), { slot, what: breaks(one), which: 60, how: 1 }, false);
  if (k.made?.length) await s.go(T_('make'), { slot, part: k.made[0].part, of: k.made[0].of[1] }, false); if (k.dials[0]) await s.go(T_('set'), { slot, key: k.dials[0].id, value: 3 }); await s.go('stand.by', { slot, fresh: true }, false);
  const e = await playing(m); e.render(0.5); await s.go(T_('take'), { slot }); const stayed = m.A.standBy(slot).length > 0; await s.go(T_('add'), { kind: two, x: 0, y: 0 }); const t = m.table().things.at(-1); if (t.slot !== slot) return s;
  const table = m.table(), left = [t.lies?.length && 'what was laid', t.worn?.length && 'its wear', Object.keys(t.made || {}).length && 'its material', table.strings.some(q => q[0] === slot && q[2] !== gong) && m.T.at(table, slot).kind !== two && 'its strings', stayed && 'its player'].filter(Boolean);
  if (left.length) s.no('ends', `${two} has ${left.join(', ')} of ${one}`);
  // (the engine that had the first has the second as an engine that never saw the first)
  await s.go(T_('choose'), { slot }, false); e.call('stop'); e.call('setSong', JSON.stringify(m.w.S88Hosts.expand(m.M.song, false))); e.render(12); const f = await playing(m); f.call('stop'); f.render(12); const a = told(e, table, slot), b = told(f, table, slot);
  if (a.some((v, i) => Math.abs(v - b[i]) > 0.03 && Math.abs(Math.abs(v - b[i]) - 1) > 0.03)) s.no('ends', `in the engine ${two} tells ${JSON.stringify(a).slice(0, 90)} where ${one} was, and ${JSON.stringify(b).slice(0, 90)} in a new one`); return s;
} });
const told = (e, table, slot) => (e.status().tabletop?.things?.[table.things.findIndex(t => t.slot === slot)] || []).slice(0, 1).map(v => Math.round(v * 100) / 100);

// ---------------------------------------------------------------- mute and solo (docs/ROOM.md, "How it goes")
const muted = { what: 'mute and solo', async run(m) {
  m.fresh(); const s = at(m), rule = async (what, t, on, want) => { for (const [id, k] of on) await s.go(id, { t: k }); const l = await loud(m); if (want === 'none' ? l > -90 : l < -70) s.no('done', `${what}: it is at ${l.toFixed(0)} dB`); for (const _ of on) m.Doc.undo(); return l; };
  await s.go('stand.add', { kind: 'clarinet', x: -120, y: 0 }); await s.go('stand.add', { kind: 'marimba', x: 120, y: 0 }); const n = m.M.song.tracks.length, [a, b] = [n - 2, n - 1], room = m.M.song.tracks.findIndex(t => t.host?.id === 'tabletop');
  for (const [t, key] of [[a, 'C4'], [b, 'C3']]) { await s.go('track.select', { t }, false); await m.w.S88Spl.run(`note.add notes=[[0,"${key}",8]]`, m.A.splHost, undefined); }
  const all = await loud(m); if (all < -40) s.no('heard', `two players are at ${all.toFixed(0)} dB`);
  await rule('both players muted, nobody plays', 0, [['track.mute', a], ['track.mute', b]], 'none'); await rule('a track outside alone, and nobody in the room plays', 0, [['track.solo', 0]], 'none'); await rule('one player alone', 0, [['track.solo', a]], 'some');
  const pair = await rule('the room alone, and all play', 0, [['track.solo', room]], 'some'); if (pair > all - 0.5) s.no('done', 'the room alone is as loud as all of it: the near microphones are still open'); return s;
} };
const nobody = { what: 'mute: what nobody plays', async run(m) { // (a machine strikes it, so only the pair hears it)
  m.fresh(); const s = at(m); await s.go(T_('add'), { kind: 'mainspring', x: 0, y: 0 }); await s.go(T_('add'), { kind: 'pegwheel', x: -14.9, y: 0 }); await s.go(T_('turn'), { slot: m.table().things.at(-1).slot, value: 180 }); await s.go(T_('pins'), { slot: m.table().things.at(-1).slot, list: [[0, 100], [6, 60], [8, 90]] }); const on = await loud(m, 3); await s.go('track.mute', { t: m.M.song.tracks.findIndex(t => t.host?.id === 'tabletop') }); const off = await loud(m, 3);
  if (on < -70) s.no('heard', `a drum that a clock beats is at ${on.toFixed(0)} dB`); if (off > -90) s.no('done', `the room is muted, and a drum that a clock beats is at ${off.toFixed(0)} dB`); return s;
} };
// ---------------------------------------------------------------- the tape the other way
const back = { what: 'the tape backwards', async run(m) {
  m.fresh(); const s = at(m); for (const l of readFileSync(new URL('../../ui/spl/room/tape-loops/music-box-on-tape.spl', import.meta.url), 'utf8').split('\n').filter(l => /^room\./.test(l))) { const r = await m.w.S88Spl.run(l, m.A.splHost, undefined); if (!r.ok) s.no('script', `${l}: ${r.error}`); } const e = await playing(m), one = e.render(10, true); await s.go('room.tape.back', { value: 1 }, false); if (!m.M.song.tapeTable?.back) { s.no('done', 'the tape does not go back'); return s; }
  const f = await playing(m), two = f.render(10, true); e.call('setSong', JSON.stringify(m.w.S88Hosts.expand(m.M.song, false))); const live = e.render(4); let far = 0; for (let i = 0; i < two.L.length; ++i) far += (one.L[i] - two.L[i]) ** 2;
  if ([one, two, live].some(x => x.peak === Infinity)) s.no('finite', 'the tape turned round'); if (db(two.rms) < -60 || db(live.rms) < -60) s.no('heard', `backwards it is at ${db(two.rms).toFixed(0)} dB, and turned while it plays at ${db(live.rms).toFixed(0)}`); if (db(Math.sqrt(far / two.L.length)) < -70) s.no('done', 'backwards it sounds as it does forwards'); return s;
} };

const landing = { what: 'a brick clears the rope of The Drop', async run(m) {
  m.fresh();
  const s = at(m);
  await s.go('room.add', { kind: 'the-drop' });
  await s.go('room.throw', { what: 'brick', slot: 1 });
  if (!m.table().thrown?.length) s.no('floor', 'the brick went missing');
  return s;
} };

export function cases() {
  const l = both(), box = [...l].sort((a, b) => KINDS.find(k => k.id === a).price - KINDS.find(k => k.id === b).price), rings = []; for (let i = 0; i + 3 <= box.length && rings.length < 6; i += 3) rings.push(ring(box.slice(i, i + 3))); if (box.length > 4) rings.push(ring(box.slice(0, 5)));
  const pairs = [['piano', 'snare'], ['snare', 'piano'], ['guitar', 'fan'], ['clarinet', 'cello'], ['comb', 'comb'], ['pendulum', 'snare'], ['marimba', 'pipes'], ['tape', 'pane'], ['harp', 'mirror'], ['kick', 'cam']];
  return [...refused, ...rings, ...pairs.map(p => again(...p)), muted, nobody, back, landing];
}
