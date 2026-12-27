// WALKS over the map (docs/ROOM-PLAN.md, "Testing through the graph", 4). From a seed that is written down, one command after another: at each step
// a dozen are thought of, and the one that has been walked least is taken. After every step the cheap things are looked at (holds.mjs), and at the end
// all of it is undone, redone, and run once more as a script. A walk that fails is cut down to the shortest that still does.
//   walk(m, seed, long, been, known)   { steps, wrong, seed }. been: Map of what was walked -> how often, kept from walk to walk; known(fault, command): it is written down, go on
//   cut(m, steps, wrong)        the shortest script with the same fault: { steps, tries }
import { RELATIONS, KINDS, kindOf, join } from './map.mjs';
import { holds, stands } from './holds.mjs';
import { dice } from './machine.mjs';

const FAMILIES = /^(tabletop|stand|tapeTable)\./, NOT = /^tabletop\.(print|printAll|read|pluck|finger|hit|use|off|scars|throw)$|^tapeTable\.(flick|record|dub|arm|chord|drone|remove|use|place|keep|always)$/;
/** the commands of the room that say themselves what they would be given (`gen`) */
const own = m => (m.own ||= m.C.all().filter(c => FAMILIES.test(c.id) && c.gen && !NOT.test(c.id)).map(c => c.id));
const one = (r, l) => l[Math.floor(r() * l.length)], n = (r, lo, hi) => Math.round(lo + (hi - lo) * r());

/** something that could be done next: { key, say(): [[id, args]] or { join } }. key is what is counted */
function thought(m, r) {
  const { T, M } = m, s = m.table(), things = s ? s.things : [], real = things.filter(t => !T.plain(t.kind)), t = real.length ? one(r, real) : null, k = t && kindOf(t.kind), x = Math.floor(r() * 24), slot = t?.slot;
  const go = (key, ...say) => ({ key, say }), T_ = id => 'tabletop.' + id;
  if (!t || x < (real.length < 6 ? 5 : 2)) { const q = one(r, KINDS.filter(q => q.class !== 'end')); return go('add ' + q.id, [T_('add'), { kind: q.id, x: n(r, -200, 200), y: n(r, -160, 160) }]); }
  if (x < 11) { // a relation that this one can bear, with somebody who is there
    const rel = one(r, RELATIONS.filter(q => q.says(k))), o = one(r, things.filter(q => q !== t && (!rel.with || rel.with(kindOf(q.kind))))); if ((rel.with || rel.partner) && !o) return null;
    if (rel.partner && rel.id === 'is pushed' && o.kind !== 'cam') return null;
    return { key: `${rel.id} ${t.kind}`, relation: rel, slot, k, o };
  }
  switch (x) {
    case 11: return go('take ' + t.kind, [T_('take'), { slot }]);
    case 12: return go('move ' + t.kind, [T_('move'), { slot, x: n(r, -300, 300), y: n(r, -250, 250) }]);
    case 13: return go('turn ' + t.kind, [T_('turn'), { slot, value: n(r, -400, 400) }]);
    case 14: { if (!k.dials.length) return null; const d = one(r, k.dials); return go(`dial ${t.kind} ${d.id}`, [T_('set'), { slot, key: d.id, value: one(r, [0, 100, n(r, 1, 99)]) }]); }
    case 15: { if (!k.lays) return null; const what = one(r, k.lays), q = k.takes?.find(e => e.what === what); return t.lies.length && r() < 0.4 ? go('lift ' + t.kind, [T_('lift'), { slot, ...(r() < 0.7 ? { one: n(r, 0, t.lies.length - 1) } : {}) }]) : go(`lay ${t.kind} ${what}`, [T_('lay'), { slot, what, key: q ? n(r, q.lo, q.hi) : n(r, 21, 108), along: n(r, 0, 100) }]); }
    case 16: return k.pins ? go('pegs ' + t.kind, [T_('pins'), { slot, list: Array.from({ length: n(r, 0, 20) }, () => [n(r, 0, 31) + (r() < 0.2 ? 0.5 : 0), n(r, 1, 100)]) }]) : k.wears && k.roll ? go('scars ' + t.kind, [T_('scars'), { slot, list: [['tune', n(r, 21, 108), n(r, -80, 80)], ['crack', 0, n(r, 1, 100)], ['leg', n(r, 0, 2), 100]] }]) : null;
    case 17: { const go_ = things.filter(() => r() < 0.5).map(q => [q.slot, q.x + n(r, -60, 60), q.y + n(r, -60, 60), n(r, 0, 359)]); return go('place', [T_('place'), { things: go_, mics: [[0, n(r, -200, 200), n(r, -200, 200)]] }]); }
    case 18: { const l = M.song.tracks, a = n(r, 0, l.length - 1); return one(r, [go('track removed', ['track.remove', { t: a }]), go('track copied', ['track.duplicate', { t: a }]), go('track moved', ['track.move', { from: a, to: n(r, 0, l.length - 1) }]), go('track in the room', ['stand.put', { t: a, ...(r() < 0.5 ? { kind: one(r, T.stands.PLAYED) } : {}) }]), go('nobody plays it', ['stand.by', { slot }])]); }
    case 19: { const p = one(r, T.START); return r() < 0.5 ? go('start ' + p.id, [T_('use'), { preset: p.id, t: n(r, 0, M.song.tracks.length - 1) }]) : go('bring ' + p.id, [T_('bring'), { preset: p.id }]); }
    case 20: return go('throw ' + t.kind, [T_('throw'), { what: one(r, T.THROWS), slot, ...(s.thrown?.length && r() < 0.3 ? { one: n(r, 0, s.thrown.length - 1) } : {}) }]);
    case 21: return one(r, [ // what cannot be: it is refused, and nothing has changed
      go('no such place', [T_('move'), { slot: 23, x: 0, y: 0 }]), go('no such name', [T_('take'), { slot: 'Trumpet' }]), go('no such dial', [T_('set'), { slot, key: 'NOPE', value: 5 }]), go('tied to itself', [T_('tie'), { from: slot, to: slot }]), go('no such kind', [T_('add'), { kind: 'tuba' }]),
      go('far away', [T_('move'), { slot, x: 900, y: -900 }]), go('not a number', [T_('move'), { slot, x: NaN, y: 0 }]), go('no such string', [T_('untie'), { string: 99 }]), go('no such track', ['stand.by', { slot, track: 99 }]), go('the way in taken', [T_('take'), { slot: things[0].slot }]), go('no such preset', [T_('preset'), { slot, name: 'Nope' }]), go('no peg there', [T_('unpin'), { slot, step: 31.5 }])]);
    case 22: if (r() < 0.2) return go('off', [T_('off'), {}]); // falls through
    default: { const id = one(r, own(m)), c = m.C.get(id), ctx = m.C.ctx(), need = c.needs?.(ctx, {}); if (need?.length) return go('needs ' + id, Array.isArray(need[0]) ? need[0] : need); const a = c.gen(ctx, r); return a ? go('command ' + id, [id, a]) : null; }
  }
}

export async function walk(m, seed, long, been = new Map(), known = () => false) {
  const r = dice(seed), steps = [], wrong = [], kept = []; m.fresh(); const go = async (id, args) => { const q = await m.did(id, args); steps.push([id, args]); kept.push(q); for (const e of holds(m, q, false, false)) if (!known(e, id)) wrong.push({ ...e, step: steps.length, at: [id, args] }); return q; }, from = m.song(), before = m.Doc.history.length;
  while (steps.length < long && !wrong.length) {
    let best = null, least = Infinity; for (let i = 0; i < 12; ++i) { const q = thought(m, r); if (!q) continue; const had = been.get(q.key) || 0; if (had < least) { least = had; best = q; } } if (!best) continue;
    been.set(best.key, least + 1);
    if (best.say) { for (const [id, a] of best.say) await go(id, a); continue; }
    const { relation: rel, slot, k, o } = best; for (const e of rel.first?.(m, slot, k, null) || []) await go(...e); const q = rel.ask(m, slot, k, o); if (!q) continue;
    if (Array.isArray(q)) { const d = await go(...q); if (d.ok && rel.there && !rel.partner && m.T.at(m.table(), slot) && d.now !== d.was && !rel.there(m, slot, k, o)) wrong.push({ rule: 'done', says: `${k.id} ${rel.id}: the command was run, and it is not so`, step: steps.length, at: q }); } else await join(m, q, go);
  }
  if (!wrong.length) { // (all the way back, and all the way here again)
    const now = m.song(), long = m.Doc.history.length - before, end = (rule, says) => wrong.push({ rule, says, step: steps.length }); for (const e of stands(m)) if (!known(e, '')) wrong.push({ ...e, step: steps.length });
    for (let i = 0; i < long; ++i) m.Doc.undo(); if (m.song() !== from) end('undo', `${long} steps undone, the song is not as it was: ${unlike(from, m.song())}`); for (let i = 0; i < long; ++i) m.Doc.redo(); if (m.song() !== now) end('redo', `redone, it is not as it was: ${unlike(now, m.song())}`);
  }
  if (!wrong.length) { const s = await again(m, steps, kept); if (s) wrong.push(s); }
  return { seed, steps, wrong };
}
/** all of it as one script, from the same beginning: null, or what is wrong. kept: what each step did, when they were run just now.
 *  What is refused stops a script, so only what was done is in it */
export async function again(m, steps, kept = null) {
  if (!kept) m.fresh(); const did = []; for (const [i, [id, args]] of steps.entries()) { const q = kept ? kept[i] : await m.did(id, args); if (q.ok && q.now !== q.was && m.C.info(id) && m.A.splHost.has(id)) did.push([id, args]); else if (q.ok && q.now !== q.was) return null; }
  const now = m.song(), s = await m.script(did.map(m.line).join('\n')); if (!s.ok) return { rule: 'script', says: `line ${s.line}, ${m.line(did[s.line - 1] || ['?', {}]).slice(0, 120)}: ${s.error}`, step: steps.length };
  return s.now === now ? null : { rule: 'script', says: 'the song is another: ' + unlike(now, s.now), step: steps.length };
}
const unlike = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) ++i; return `…${a.slice(Math.max(0, i - 50), i + 40)}… and …${b.slice(Math.max(0, i - 10), i + 40)}…`; };

/** what a list of steps does wrong @returns {Promise<any[]>} */
export async function told(m, steps, script = false) {
  m.fresh(); const wrong = []; for (const [i, [id, args]] of steps.entries()) { const q = await m.did(id, args); for (const e of holds(m, q)) wrong.push({ ...e, step: i + 1, at: [id, args] }); if (wrong.length) return wrong; }
  if (script) { const e = await again(m, steps); if (e) wrong.push(e); } return wrong;
}
/** what a fault is, whichever things and numbers it happens to */
export const same = e => e.rule + ' ' + (e.rule === 'throws' || e.rule === 'no' ? String(e.says).replace(/[-\d.]+/g, '#').slice(0, 60) : '');
/** halves first, then smaller and smaller pieces, then one by one, until no step can be left out */
export async function cut(m, steps, wrong, most = 400) {
  const is = same(wrong), script = wrong.rule === 'script'; let tries = 0, l = steps.slice(0, wrong.step), size = Math.ceil(l.length / 2);
  const fails = async q => { ++tries; return (await told(m, q, script)).some(e => same(e) === is); };
  for (; tries < most;) {
    let less = false; for (let i = 0; i < l.length && tries < most;) { const q = [...l.slice(0, i), ...l.slice(i + size)]; if (q.length && await fails(q)) { l = q; less = true; } else i += size; }
    if (size === 1 && !less) break; if (size > 1) size = Math.ceil(size / 2);
  }
  return { steps: l, tries };
}
