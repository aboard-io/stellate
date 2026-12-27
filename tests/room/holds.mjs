// WHAT MUST HOLD after any command in the room (docs/ROOM-PLAN.md, "Testing through the graph", 3), in one function that everything else uses.
//   holds(m, step)   step is what `m.did` gave. A list of what is wrong: [{ rule, says }], empty if all is well. The song is left as the step left it
//                    whole: false leaves out the song's shape, which is a third of the work: the edges and the settings look at that after their last step
//                    back: false does not undo and redo it. A walk does that once, at its end: going back also moves the track that is selected, which is not in the song
//   stands(m)        the half of it that needs no step: the song as it is now
// What is heard is sound.mjs.
/** each rule, as the report says it */
export const RULES = {
  throws: 'nothing is thrown', no: 'a refusal changes nothing and says why', undo: 'one step is one Undo, to the last digit', redo: 'and it is redone', idle: 'what changes nothing leaves no Undo', song: 'it is still a song',
  again: 'saved and read again it is the same', apart: 'nothing stands in another', belt: 'nothing is in the way of a belt', floor: 'nothing floats or sinks', walls: 'nothing lies outside the walls', ends: 'nothing leads to what is gone',
  chosen: 'the notes go to an instrument', one: 'there is one room, and one of what there is one of', told: 'the engine is told numbers', price: 'it costs no more than the prices added up',
  script: 'run as a script it is the same', done: 'what was asked for came about', finite: 'the sound is finite', limit: 'and under its limit', dies: 'it dies away when all is still', jump: 'played to bar 9 and jumped to bar 9 it is the same', heard: 'something is heard',
  alike: 'no two presets are nearly alike', map: 'what a thing says of itself is what the commands allow', led: 'a command is reached by what it says it needs',
};
import { readFileSync, readdirSync } from 'node:fs';
import { into } from './shapes.mjs';
const EN = new URL('../../ui/locales/en/', import.meta.url); let texts = null;
/** a text that is written and not yet in the generated catalogue: whoever joins the branches makes that again */
const waits = why => /^[a-z][a-z0-9-]+$/.test(why) && (texts ||= readdirSync(EN).map(f => readFileSync(new URL(f, EN), 'utf8')).join('\n')).includes(`\n${why} = `);
const LEAK = /undefined|NaN|\[object|is not a function|Cannot read|(tabletop|stand)-why-|tablething-/;

/** the song as it is now */
export function stands(m, whole = true) {
  const { T, M, w } = m, out = [], no = (rule, says) => out.push({ rule, says }), song = M.song, rooms = song.tracks.flatMap((t, k) => (t.host?.id === T.ID ? [k] : []));
  const bad = whole ? w.S88Schema.validate(song) : []; if (bad.length) no('song', JSON.stringify(bad[0]).slice(0, 200));
  if (rooms.length > 1) no('one', `tracks ${rooms} each have a room`);
  const loop = T.loop(song), kept = rooms.length ? song.tracks[rooms[0]].host.state : null;
  song.tracks.forEach((t, k) => { if (t.host?.id === 'stand' && !kept?.things.some(x => x.slot === t.host.state?.slot)) no('ends', `track ${k} stands at ${t.host.state?.slot}, where there is nothing`); });
  if (!kept) return out;
  const s = T.state(kept, loop), all = T.bodies(s, loop), name = b => (b.id[0] === 'm' ? `microphone ${+b.id.slice(1) + 1}` : `${T.at(s, +b.id.slice(1)).kind} ${b.id.slice(1)}`);
  if (!w.S88Ops.equal(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(kept)))) {
    const i = s.things.findIndex((t, k) => !w.S88Ops.equal(JSON.parse(JSON.stringify(t)), JSON.parse(JSON.stringify(kept.things[k] || null)))), key = Object.keys({ ...s, ...kept }).find(k => JSON.stringify(s[k]) !== JSON.stringify(kept[k]));
    no('again', i >= 0 ? `${JSON.stringify(kept.things[i]).slice(0, 160)} is read as ${JSON.stringify(s.things[i]).slice(0, 160)}` : `${key}: ${JSON.stringify(kept[key]).slice(0, 120)} is read as ${JSON.stringify(s[key]).slice(0, 120)}`);
  }
  // (what the song holds, not what reading it makes good)
  const raw = T.bodies(kept, loop);
  for (let i = 0; i < raw.length; ++i) for (let k = 0; k < i; ++k) { const far = w.S88TableSolid.gap(raw[i], raw[k]); if (far < -0.05) no('apart', `${name(all[i])} is ${(-far).toFixed(1)} cm into ${name(all[k])}`); }
  for (const [i, k, far] of into(raw)) no('apart', `${name(all[i])} is ${far.toFixed(1)} cm into ${name(all[k])}, measured another way`);
  for (const b of T.belts(kept)) { const [p, q] = b.ends.map(e => raw.find(x => x.id === e)); if (!w.S88TableSolid.clear(b.line(p, q), raw.filter(x => x !== p && x !== q), -0.05)) no('belt', `the belt from ${b.ends[0]} to ${b.ends[1]}`); }
  for (const b of raw) if (![b.x, b.y, b.turn].every(Number.isFinite)) no('floor', `${name(b)} stands at ${b.x}, ${b.y}`); else for (const q of b.solids) if (Array.isArray(q) && q[3] < -0.01) no('floor', `${name(b)} goes ${(-q[3]).toFixed(1)} cm into the floor`);
  for (const q of kept.thrown || []) if (!(q[4] > 0 && q[4] < (q[1] < 0 ? 60 : 300))) no('floor', `the ${q[0]} lies at a height of ${q[4]}`);
  if (kept.room) for (const b of raw) { const { w: W, d: D } = kept.room, over = Math.max(Math.abs(b.x) - W / 2, Math.abs(b.y) - D / 2); if (over > 0.05) no('walls', `${name(b)} stands ${over.toFixed(0)} cm behind a wall`); }
  const has = k => kept.things.some(t => t.slot === k);
  kept.strings.forEach((q, i) => { if (!has(q[0]) || !has(q[2])) no('ends', `string ${i} goes from ${q[0]} to ${q[2]}`); });
  for (const q of kept.thrown || []) if (q[1] >= 0 && !has(q[1])) no('ends', `a ${q[0]} lies on ${q[1]}, which is gone`);
  for (const g of kept.gestures || []) if (!has(g[0])) no('ends', `the moves of ${g[0]}, which is gone, are kept`);
  const real = kept.things.filter(t => T.playable(t.kind)); if (real.length ? !real.some(t => t.slot === kept.chosen) : kept.chosen !== -1) no('chosen', `the notes go to ${kept.chosen}`);
  for (const k of T.THINGS) if (k.one && kept.things.filter(t => t.kind === k.id).length > 1) no('one', `there are two of ${k.id}`);
  const told = T.spec(kept, song); if (/null|NaN|Infinity/.test(told.replace(/"(room|roll|by)":null/g, ''))) no('told', told.slice(Math.max(0, told.search(/null|NaN/) - 80)).slice(0, 160));
  const sum = kept.things.reduce((n, t) => n + T.kind(t.kind).price, 0.2); if (!(T.price(kept) <= sum + 0.051)) no('price', `it says ${T.price(kept)} and its things come to ${sum.toFixed(1)}`);
  return out;
}

export function holds(m, r, whole = true, back = true) {
  const { Doc } = m, out = [], no = (rule, says) => out.push({ rule, says });
  if (r.threw) no('throws', String(r.threw).split('\n').slice(0, 2).join(' ').slice(0, 260));
  if (!r.ok) {
    if (r.now !== r.was || r.steps) no('no', 'it said no and changed the song');
    if (!r.threw && (!r.why || r.why.length < 6 || (LEAK.test(r.why) && !waits(r.why)))) no('no', `it says no, and why is ${JSON.stringify(r.why)}`);
    return out; // (the song is as it was, and that was looked at)
  }
  if (r.now === r.was) { if (r.steps) no('idle', `${r.steps} steps to undo, and nothing changed`); return out; }
  if (r.steps !== 1) no('undo', `it is ${r.steps} steps to undo`);
  if (!back) return [...out, ...stands(m, whole)];
  for (let i = 0; i < r.steps; ++i) Doc.undo(); if (m.song() !== r.was) no('undo', 'undone, the song is not as it was: ' + unlike(r.was, m.song()));
  for (let i = 0; i < r.steps; ++i) Doc.redo(); if (m.song() !== r.now) no('redo', 'redone, the song is not as it was: ' + unlike(r.now, m.song()));
  if (m.song() !== r.now) m.load(r.now);
  return [...out, ...stands(m, whole)];
}
/** the first place where two texts of a song differ */
export const unlike = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) ++i; return `…${a.slice(Math.max(0, i - 50), i + 40)}… and …${b.slice(Math.max(0, i - 10), i + 40)}…`; };
