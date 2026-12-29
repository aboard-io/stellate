// EACH RELATION ONCE (docs/ROOM-PLAN.md, "Testing through the graph", 2): every kind that can bear it, with one partner, and the partners
// chosen so that every pair of sorts meets. A case is made by commands alone: the thing is added, its partner is added, and the two are joined.
// Each step is held to holds.mjs. Then the thing is taken away, and nothing of it may be left.
//   cases()                 the list: [{ relation, kind, partner? }], always the same
//   run(m, case)            { wrong: [{ rule, says }], steps: [[id, args]], ran }
//   settings()              every dial at both ends, every preset, material and thing to lay on, every start: { kind | start, what, steps: [[id, args]] }
import { KINDS, RELATIONS, kindOf, join, before } from './map.mjs';
import { holds } from './holds.mjs';
import { hash } from 'node:crypto';

export function cases() {
  const out = [];
  for (const rel of RELATIONS) {
    const bear = KINDS.filter(rel.says);
    if (!rel.with) { for (const k of bear) { const p = typeof rel.partner === 'function' ? rel.partner(k) : rel.partner; out.push({ relation: rel.id, kind: k.id, ...(p ? { partner: p } : {}) }); } continue; }
    const others = KINDS.filter(rel.with), met = new Map(), used = new Map(), key = (a, b) => a.class + '-' + b.class;
    const add = (k, p) => { met.set(key(k, p), (met.get(key(k, p)) || 0) + 1); used.set(p.id, (used.get(p.id) || 0) + 1); out.push({ relation: rel.id, kind: k.id, partner: p.id }); };
    // (the one whose sort this sort has met least, and of those the one that was partner least)
    const fits = (k, p) => !((k.one || rel.id === 'turns') && p.id === k.id), least = (k, list) => list.filter(p => fits(k, p)).sort((a, b) => (met.get(key(k, a)) || 0) - (met.get(key(k, b)) || 0) || (used.get(a.id) || 0) - (used.get(b.id) || 0))[0];
    for (const k of bear) add(k, least(k, others));
    for (const a of new Set(bear.map(k => k.class))) for (const b of new Set(others.map(k => k.class))) if (!met.has(a + '-' + b)) { const k = bear.find(q => q.class === a && others.some(p => p.class === b && fits(q, p))); if (k) add(k, least(k, others.filter(p => p.class === b))); }
  }
  return out;
}

/** the same step from the same song is held to the rules once: most cases begin by standing the same thing in the same empty room */
const seen = new Set(), once = r => { const k = hash('md5', `${r.id} ${JSON.stringify(r.args)} ${r.was}`); if (seen.has(k)) return false; seen.add(k); return true; };
const held = (m, r) => (once(r) ? holds(m, r, false) : []);

export async function run(m, c) {
  const { T } = m, rel = RELATIONS.find(r => r.id === c.relation), k = kindOf(c.kind), wrong = [], steps = [], hold = r => { steps.push([r.id, r.args]); for (const q of held(m, r)) wrong.push({ ...q, step: steps.length }); return r; }, go = async (id, args) => hold(await m.did(id, args));
  m.fresh();
  const there = kind => m.table()?.things.filter(t => t.kind === kind).at(-1)?.slot, plain = q => q === 'in' || q === 'out';
  const stood = async (kind, a) => { if (plain(kind)) { if (there(kind) == null) await go('room.use', { preset: 'first' }); return there(kind); } for (const x of before(kind)) await go(...x); const r = await go('room.add', { kind, ...a }); if (!r.ok) wrong.push({ rule: 'done', says: `${kind} cannot be stood there: ${r.why}`, step: steps.length }); return there(kind); };
  if (plain(c.partner)) await go('room.add', { kind: 'fan', x: 240, y: 0 }); // (what stands there first brings the microphones and the way out)
  const slot = await stood(c.kind, { x: 0, y: 0 }); let o = null;
  if (c.partner) { const both = await stood(c.partner, { x: 40, y: 60 }); o = { slot: c.partner === c.kind ? m.table().things.filter(t => t.kind === c.kind)[0].slot : both }; if (o.slot === slot) o.slot = both; }
  let ok = true; for (const x of rel.first?.(m, slot, k, o) || []) await go(...x);
  const q = rel.ask(m, slot, k, o); if (!q) return { wrong, steps };
  if (!Array.isArray(q)) await join(m, q, go);
  else { const r = await go(...q); ok = r.ok; if (!ok && !rel.idle?.test(r.why)) wrong.push({ rule: 'done', says: `${c.kind} ${rel.id}${c.partner ? ' ' + c.partner : ''}: refused, ${r.why}`, step: steps.length }); }
  if (ok && rel.there && T.at(m.table(), slot) && !rel.there(m, slot, k, o)) wrong.push({ rule: 'done', says: `${c.kind} ${rel.id}${c.partner ? ' ' + c.partner : ''}: the command was run, and it is not so`, step: steps.length });
  await go('room.take', { slot }); if (o && T.at(m.table(), o.slot)) await go('room.take', { slot: o.slot });
  return { wrong: [...wrong, ...shape(m, steps)], steps };
}
/** the song's shape, after the last step */
const shape = (m, steps) => m.w.S88Schema.validate(m.M.song).slice(0, 1).map(e => ({ rule: 'song', says: JSON.stringify(e).slice(0, 200), step: steps.length }));

/** everything that can be set, once: a thing and what is done to it, one after the other */
export function settings(T) {
  const out = [];
  for (const k of T.THINGS) {
    if (T.plain(k.id)) continue; const add = ['room.add', { kind: k.id }], on = (id, a) => ['room.' + id, { slot: 1, ...a }], put = (what, steps) => steps.length && out.push({ kind: k.id, what, steps: [...before(k.id), add, ...steps] });
    put('dials', k.dials.flatMap(d => [on('set', { key: d.id, value: 0 }), on('set', { key: d.id, value: 100 })]));
    put('presets', k.presets.map(p => on('preset', { name: p[0] })));
    put('materials', (k.made || []).flatMap(q => q.of.slice(1).map(of => on('make', { part: q.part, of, ...(q.many > 1 ? { one: q.many - 1 } : {}) })).concat([on('make', { part: q.part, of: q.of[0] })])));
    put('laid on it', (k.lays || []).flatMap(what => { const q = k.takes?.find(x => x.what === what); return [on('lay', { what, key: q ? q.lo : 50, along: 30 }), on('carry', { one: 0, along: 70 }), on('lift', { one: 0 })]; }));
  }
  for (const p of T.START) out.push({ start: p.id, what: 'to start from', steps: [['room.use', { preset: p.id }]] }, { start: p.id, what: 'brought', steps: [['room.add', { kind: 'fan' }], ['room.bring', { preset: p.id }]] });
  return out;
}
/** steps one after the other, each held to the rules. to: called after the last */
export async function follow(m, steps, to) {
  m.fresh(); const wrong = [];
  for (const [i, [id, args]] of steps.entries()) { const r = await m.did(id, args); for (const q of held(m, r)) wrong.push({ ...q, step: i + 1 }); if (r.threw && m.song() !== r.now) break; }
  if (to) wrong.push(...await to()); return { wrong: [...wrong, ...shape(m, steps)], steps };
}
