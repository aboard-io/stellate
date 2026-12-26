// The coach of Stoats (docs/STOATS.md): what is right in a beat, what to listen for next, and how to say it. A first hint says how
// to listen, a second where, a third says it plainly. It hears nothing and draws nothing: `t` gives a message its words.
(function (root) {
'use strict';
const FIRST = { kick: 'stoats-coach-kick', snare: 'stoats-coach-snare', clap: 'stoats-coach-snare', hat: 'stoats-coach-hat', open: 'stoats-coach-open', rim: 'stoats-coach-line', bell: 'stoats-coach-line', tom: 'stoats-coach-tom' };
const sum = a => a.reduce((x, y) => x + y, 0);

/** where a step is: its bar, its beat (from 0), how far into the beat and how long that beat is */
function spot(p, s) {
  const bar = Math.floor(s / p.bar), r = s % p.bar; let beat = 0, at = 0; while (r >= at + p.groups[beat]) at += p.groups[beat++];
  return { bar, beat, off: r - at, size: p.groups[beat] };
}
/** the steps on which a beat begins */
const starts = p => Array.from({ length: p.len }, (_, s) => s).filter(s => spot(p, s).off === 0);

/** a path against the path it should be. mine and goal: strokes, { tile, count } or null */
function path(goal, mine, len) {
  const out = { right: [], missing: [], extra: [], size: [], accent: [], len: null }, n = Math.max(goal.length, mine.length);
  if (mine.length !== goal.length && (goal.short || mine.length < len)) out.len = { is: mine.length, wants: goal.length };
  for (let s = 0; s < n; ++s) {
    const w = goal[s], c = mine[s]; if (!w && !c || (!w && s >= goal.length)) continue;
    if (!c) out.missing.push(s); else if (!w) out.extra.push(s);
    else if ((c.tile === 'soft') !== (w.tile === 'soft') || c.count !== w.count) out.size.push({ s, wants: w, is: c });
    else { out.right.push(s); if (c.tile !== w.tile) out.accent.push({ s, wants: w, is: c }); }
  }
  return out;
}
/** the order in which one learns to hear it: what keeps the time, what answers it, and then what is between */
function order(p) {
  const has = Object.keys(p.drums), on = p.drums.kick, floor = on && starts(p).every(s => on[s % on.length]), out = [];
  const add = (...l) => { for (const k of l) if (has.includes(k) && !out.includes(k)) out.push(k); };
  if (floor) add('kick'); if (!has.includes('snare') && !has.includes('clap')) add('rim', 'bell'); add('snare', 'clap', 'kick', 'rim', 'bell', 'tom', 'hat', 'open'); return out;
}
/** @param {any} p a pattern of the book @param {Record<string, any[]>} mine @param {number} [swing] what is missing of it, 0 when it is near enough */
function judge(p, mine, swing = 0) {
  const drums = {}; for (const k of new Set([...order(p), ...Object.keys(mine)])) drums[k] = path(p.drums[k] || [], mine[k] || [], p.len);
  for (const [k, d] of Object.entries(drums)) if (!p.drums[k]) d.extra = (mine[k] || []).flatMap((c, s) => (c ? [s] : [])), d.len = null;
  const all = Object.values(drums), of = sum(Object.values(p.drums).map(c => c.filter(Boolean).length)), found = sum(all.map(d => d.right.length));
  const notes = found === of && all.every(d => !d.extra.length && !d.len), built = notes && !swing;
  return { drums, of, found, notes, swing, built, perfect: built && all.every(d => !d.accent.length), empty: !all.some(d => d.right.length || d.extra.length || d.size.length) };
}
const clean = d => !d.missing.length && !d.extra.length && !d.size.length && !d.len;

/** words for a place: "on 2", "just before 3", "halfway between 2 and 3" */
function place(p, s, t) {
  const { bar, beat, off, size } = spot(p, s), b = beat + 1, after = beat + 1 >= p.groups.length ? 1 : b + 1, a = { beat: b, next: after };
  const w = off === 0 ? t('stoats-at-on', a) : off === size - 1 && size > 2 ? t('stoats-at-before', a) : off * 2 === size ? t('stoats-at-half', a) : off === 1 ? t('stoats-at-after', a) : t('stoats-at-step', { ...a, step: off + 1 });
  return p.len > p.bar ? t('stoats-at-bar', { place: w, bar: bar + 1 }) : w;
}
/** and for the neighbourhood of one, which does not give it away */
function region(p, s, t) {
  const { bar, beat, off } = spot(p, s), a = { beat: beat + 1 }, w = off === 0 ? t('stoats-by-beat') : t('stoats-by-after', a);
  return p.len > p.bar ? t('stoats-at-bar', { place: w, bar: bar + 1 }) : w;
}

/** the one thing to speak of now: { kind, drum, s ... }, or null when it is all there @param {any} p @param {any} j @param {string} [last] the drum just touched */
function matter(p, j, last) {
  const line = order(p), odd = Object.keys(j.drums).filter(k => !line.includes(k)), look = [...new Set([last, ...odd, ...line])].filter(k => k && j.drums[k]);
  if (j.empty) return { kind: 'start', drum: line[0], s: j.drums[line[0]].missing[0] };
  for (const k of look) for (const s of j.drums[k].extra) {
    const m = j.drums[k].missing, near = m.filter(q => Math.abs(q - s) <= 1)[0] ?? m.filter(q => Math.abs(q - s) <= 2)[0], other = line.find(o => o !== k && j.drums[o].missing.includes(s));
    if (s % p.bar === 0 && p.drums[k] && !p.drums[k].some((c, i) => c && i % p.bar === 0)) return { kind: 'one', drum: k, s };
    if (near != null) return { kind: near > s ? 'early' : 'late', drum: k, s, to: near };
    if (other) return { kind: 'other', drum: k, s, other };
    return { kind: 'extra', drum: k, s };
  }
  const ghost = (k, s) => p.drums[k][s].tile === 'soft' && p.drums[k].some(c => c && c.tile !== 'soft');
  for (const soft of [false, true]) for (const k of line) { const m = j.drums[k].missing.filter(s => ghost(k, s) === soft); if (m.length) return { kind: soft ? 'ghost' : 'missing', drum: k, s: m[0], left: m.length, none: !j.drums[k].right.length && !j.drums[k].size.length }; }
  for (const k of line) { const q = j.drums[k].size[0]; if (q) return { kind: q.wants.count !== q.is.count ? q.wants.count > 1 ? 'roll' : 'single' : q.wants.tile === 'soft' ? 'soft' : 'firm', drum: k, s: q.s, count: q.wants.count }; }
  for (const k of line) if (j.drums[k].len) return { kind: 'length', drum: k, s: 0, steps: j.drums[k].len.wants };
  if (j.swing) return { kind: j.swing > 0 ? 'swing' : 'straight', drum: '', s: 0 };
  for (const k of line) { const q = j.drums[k].accent[0]; if (q) return { kind: q.wants.tile === 'loud' ? 'accent' : 'plain', drum: k, s: q.s }; }
  return null;
}
/** a hint. ask: 1 how to listen, 2 whereabouts, 3 plainly. t: words; name: a drum's name
 *  @returns {{ text: string, hear: string, key: string, plain: boolean } | null} hear: the drum to listen to alone */
function hint(p, j, ask, { t, name, last = '' }) {
  const m = matter(p, j, last); if (!m) return null; const drum = m.drum && name(m.drum), at = m.drum && place(p, m.s, t), by = m.drum && region(p, m.s, t), n = Math.min(3, Math.max(1, ask)), a = { drum, at, by, left: m.left || 0 };
  const say = {
    start: () => [t('stoats-coach-pulse', { drum, beats: p.groups.length }), t('stoats-coach-count', { drum, count: p.drums[m.drum].filter(Boolean).length, by }), t('stoats-coach-put', a)],
    missing: () => [m.none ? t(FIRST[m.drum], a) : t('stoats-coach-more', a), t('stoats-coach-near', a), t('stoats-coach-put', a)],
    ghost: () => [t('stoats-coach-ghosts', a), t('stoats-coach-ghost-near', a), t('stoats-coach-put-soft', a)],
    one: () => [t('stoats-coach-one', a), t('stoats-coach-one', a), t('stoats-coach-take', a)],
    early: () => [t('stoats-coach-early', a), t('stoats-coach-early-at', a), t('stoats-coach-move', { ...a, to: place(p, m.to ?? 0, t) })],
    late: () => [t('stoats-coach-late', a), t('stoats-coach-late-at', a), t('stoats-coach-move', { ...a, to: place(p, m.to ?? 0, t) })],
    other: () => [t('stoats-coach-other', a), t('stoats-coach-other-at', a), t('stoats-coach-other-is', { ...a, other: name(m.other) })],
    extra: () => [p.drums[m.drum] ? t('stoats-coach-extra', a) : t('stoats-coach-silent', a), t('stoats-coach-extra-near', a), t('stoats-coach-take', a)],
    soft: () => [t('stoats-coach-soft', a), t('stoats-coach-soft-near', a), t('stoats-coach-soft-at', a)],
    firm: () => [t('stoats-coach-firm', a), t('stoats-coach-firm-near', a), t('stoats-coach-firm-at', a)],
    roll: () => [t('stoats-coach-roll', a), t('stoats-coach-roll-near', a), t('stoats-coach-roll-at', { ...a, count: m.count })],
    single: () => [t('stoats-coach-single', a), t('stoats-coach-single-at', a), t('stoats-coach-single-at', a)],
    length: () => [t('stoats-coach-length', a), t('stoats-coach-length-at', { ...a, steps: m.steps }), t('stoats-coach-length-at', { ...a, steps: m.steps })],
    swing: () => [t('stoats-coach-swing'), t('stoats-coach-swing-more'), t('stoats-coach-swing-at', { value: Math.round(p.swing || 50) })],
    straight: () => [t('stoats-coach-straight'), t('stoats-coach-straight'), t('stoats-coach-swing-at', { value: Math.round(p.swing || 50) })],
    accent: () => [t('stoats-coach-accent', a), t('stoats-coach-accent-near', a), t('stoats-coach-accent-at', a)],
    plain: () => [t('stoats-coach-plain', a), t('stoats-coach-plain', a), t('stoats-coach-plain-at', a)],
  }[m.kind]();
  return { text: say[n - 1], hear: m.drum === '' ? '' : m.kind === 'other' && n === 3 ? m.other : p.drums[m.drum] ? m.drum : '', key: [m.kind, m.drum, m.s].join(), plain: n === 3, kind: m.kind };
}
/** what to say of what the player has just done, unasked. Nothing here names a step that is still to be found
 *  edit: { drum, s, had, has } the strokes there before and after; known: another pattern this beat is, or null */
function answer(p, j, edit, { t, name, known = null }) {
  const { drum, s, has } = edit, d = j.drums[drum], label = name(drum), at = place(p, s, t); if (!d) return null;
  if (known) { const one = p.drums.kick && !p.drums.kick[0]; return { kind: 'known', hear: '', text: one ? t('stoats-coach-known-one', { name: known.name }) : t('stoats-coach-known', { name: known.name }) }; }
  if (!has) return null;
  const goal = p.drums.kick, floor = drum === 'kick' && goal && starts(p).every(q => d.right.includes(q) || d.extra.includes(q)) && !starts(p).every(q => goal[q % goal.length]);
  if (floor && d.right.length + d.extra.length === starts(p).length) return { kind: 'floor', hear: 'kick', text: t('stoats-coach-floor') };
  if (d.right.includes(s)) {
    if (clean(d)) { const next = order(p).find(k => !clean(j.drums[k])); return { kind: 'row', hear: next || '', text: next ? t('stoats-coach-row', { drum: label, next: name(next) }) : t('stoats-coach-row-last', { drum: label }) }; }
    const more = d.missing.filter(q => q > s)[0] ?? d.missing[0]; if (more == null) return { kind: 'right', hear: drum, text: t('stoats-coach-right', { drum: label, at }) };
    return { kind: 'right', hear: drum, text: t('stoats-coach-right-more', { drum: label, at, left: d.missing.length, by: region(p, more, t) }) };
  }
  if (d.size.some(q => q.s === s)) return { kind: 'size', hear: drum, text: t('stoats-coach-weight', { drum: label, at }) };
  if (d.extra.includes(s)) { const j2 = { ...j, empty: false, drums: { ...j.drums, [drum]: { ...d, extra: [s] } } }, m = matter(p, j2, drum), a = { drum: label, at };
    if (m?.kind === 'one') return { kind: 'one', hear: drum, text: t('stoats-coach-one', a) };
    if (m?.kind === 'other') return { kind: 'other', hear: drum, text: t('stoats-coach-other-at', a) };
    if (m?.kind === 'early') return { kind: 'early', hear: drum, text: t('stoats-coach-near-early', a) }; if (m?.kind === 'late') return { kind: 'late', hear: drum, text: t('stoats-coach-near-late', a) };
    const { beat, off } = spot(p, s), back = ['snare', 'clap'].includes(drum) && off === 0 && beat % 2 === 1; return { kind: 'extra', hear: p.drums[drum] ? drum : '', text: back ? t('stoats-coach-backbeat', a) : t('stoats-coach-not-here', a) }; }
  return null;
}
root.S88StoatsCoach = { judge, hint, answer, matter, order, place, region, spot, starts, clean };
})(window);
