// THE BEAT AS A DRUMMER HAS IT: a fill that leads round, the same drum from another kit, and what a beat could do with now. The hits
// themselves, and what is done to a whole row, are ui/os/app/notes.js (drum.hit, drum.fill, drum.clear).
//   drum.fillIn   one drum takes the last beats of the pattern, louder and louder, and nothing else is hit there
//   drum.pulse   its hits on the beat are the loud ones, those between them soft
//   drum.other    the drum is the one that the next kit has in its place. What it plays, and how loud it is, stays
// Each is one step of undo.
(function () {
'use strict';
const C = window.S88C, O = window.S88Ops, M = window.S88, A = window.S88App, L = window.S88L, E = window.S88Edits, Host = window.S88Host;
const KICK = 0, SNARE = 1, HAT = 3, FIRST = 50, LAST = 122, SOFT = 0.6; // (the kits have the same drums in the same places; how loud a fill begins and ends, and a hit between the beats)

/** a beat and a bar of the song, in the steps of the track in front @param {CommandCtx} c */
const metre = c => {
  const m = window.S88Piece.metre(c.s), each = 1 / (M._internal.DIV_STEPS[c.tr.div || 0] || 1);
  return { beat: m.beat * each, bar: m.bar * each };
};
const okPad = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr);
const nameOf = (/** @type {CommandCtx} */ c, /** @type {number} */ pad) => window.S88Settings.nice((c.tr.kit[pad] || {}).name || '');
const noPad = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (!c.drum ? 'Choose a drum track' : okPad(c, a) ? '' : 'The kit has ' + M.padsOf(c.tr) + ' drums');

/** a drum's sound alone: not its note, what cuts it off, or its place in the mix @param {any} p */
const sound = p => { const { note, choke, strip, ...rest } = M.patch(O.clone(p)); void note; void choke; void strip; return rest; };
/** what the kits have in one place, each sound once @param {number} pad @returns {any[]} */
const others = pad => {
  const seen = new Set(), kits = L.loadPresets('kits') || [];
  return kits.flatMap((/** @type {any} */ k) => (k.kit?.[pad] ? [k.kit[pad]] : [])).map(sound).filter(p => { const s = JSON.stringify(p); return !seen.has(s) && seen.add(s); });
};
/** the one that comes BY places after the drum's own. One that is in no kit counts as the first of its name, or as before them all
 * @param {CommandCtx} c @param {CommandArgs} a */
function next(c, a) {
  const l = others(a.pad), mine = sound(c.tr.kit[a.pad]), by = a.by ?? 1, same = l.findIndex(p => O.equal(p, mine)), at = same >= 0 ? same : l.findIndex(p => p.name === mine.name);
  return l.length < 2 && same >= 0 ? null : l[(((at < 0 && by < 0 ? 0 : at) + by) % l.length + l.length) % l.length];
}

C.defs('global', [
  { id: 'drum.fillIn', args: { pad: 'int', beats: 'int?' }, writes: ['tracks.*.patterns'], label: 'FILL IN', icon: 'noteRepeat', words: ['fill', 'roll', 'build', 'end of the bar'],
    tip: 'A drum takes the last beats of the pattern, louder and louder, in place of all that was hit there',
    when: (c, a) => okPad(c, a) && (a.beats ?? 1) >= 1 && (a.beats ?? 1) * metre(c).beat <= c.pat.len, whyNot: (c, a) => noPad(c, a) || `The pattern has ${Math.floor(c.pat.len / metre(c).beat)} beats`,
    gen: (c, r) => ({ pad: Math.floor(r() * M.padsOf(c.tr)), beats: 1 }), examples: [{ say: 'a roll on the snare over the last two beats', args: { pad: SNARE, beats: 2 } }],
    run: (c, a) => {
      const long = Math.round((a.beats ?? 1) * metre(c).beat), end = c.pat.len, from = end - long, pad = a.pad;
      const gone = c.pat.notes.flatMap((n, i) => (n.s >= from && n.s < end ? [i] : [])), ops = E.removeNotes(c.s, c.t, c.p, gone);
      const hits = Array.from({ length: long }, (_, i) => /** @type {Note} */ (/** @type {any} */ ({ s: from + i, n: pad, l: 1, v: Math.round(FIRST + (LAST - FIRST) * i / Math.max(1, long - 1)) })));
      return A.selectAfterEdit(c, ops.concat(E.addNotes(ops.length ? O.applyAll(c.s, ops) : c.s, c.t, c.p, hits)), []);
    } },
  { id: 'drum.pulse', args: { pad: 'int' }, writes: ['tracks.*.patterns'], label: 'LOUD ON THE BEAT', icon: 'noteVelocity', words: ['accent', 'dynamics', 'breathe', 'velocity'],
    tip: 'Its hits on the beat stay as loud as the loudest, and those between them are soft',
    when: (c, a) => okPad(c, a) && c.pat.notes.some(n => n.n === a.pad), whyNot: (c, a) => noPad(c, a) || nameOf(c, a.pad) + ' has no hits here',
    gen: (c, r) => { const l = c.drum ? c.pat.notes : []; return l.length ? { pad: l[Math.floor(r() * l.length)].n } : null; }, examples: [{ say: 'hats that breathe', args: { pad: HAT } }],
    run: (c, a) => {
      const { beat } = metre(c), loud = Math.max(...c.pat.notes.flatMap(n => (n.n === a.pad ? [n.v] : [])));
      return c.pat.notes.flatMap((n, i) => { const v = n.s % beat ? Math.round(loud * SOFT) : loud; return n.n !== a.pad || n.v === v ? [] : [O.set(['tracks', c.t, 'patterns', c.p, 'notes', i, 'v'], v)]; });
    } },
  { id: 'drum.other', args: { pad: 'int', by: 'int?' }, writes: ['tracks.*.kit'], label: 'ANOTHER SOUND', icon: 'right', words: ['change the kick', 'swap', 'replace', 'next kick', 'next snare'],
    tip: 'The same drum from the next kit. What it plays and how loud it is stays',
    when: (c, a) => okPad(c, a) && !!next(c, a), whyNot: (c, a) => noPad(c, a) || 'No other kit has this drum',
    gen: (c, r) => ({ pad: Math.floor(r() * M.padsOf(c.tr)), by: r() < 0.5 ? -1 : 1 }), examples: [{ say: 'another snare', args: { pad: SNARE } }],
    run: (c, a) => {
      const was = /** @type {any} */ (c.tr.kit[a.pad]), to = /** @type {any} */ (O.clone(next(c, a)));
      for (const k of ['note', 'choke', 'strip']) if (was[k] !== undefined) to[k] = was[k];
      A.selectPad(a.pad); Host.say(window.S88Settings.nice(to.name || ''));
      return [O.replaceSound(['tracks', c.t, 'kit', a.pad], to)];
    } },
]);

// ======================================================================= what the beat could do with now
C.hints('drum', c => {
  if (!c.drum || !c.pat || c.p < 0) return [];
  const { beat, bar } = metre(c), notes = c.pat.notes.filter(n => n.s < c.pat.len), has = (/** @type {number} */ pad) => notes.some(n => n.n === pad), /** @type {any[]} */ l = [];
  if (!Number.isInteger(beat) || !Number.isInteger(bar)) return [];
  const hats = notes.filter(n => n.n === HAT);
  const bars = Math.floor(c.pat.len / bar), of = (/** @type {number} */ b) => JSON.stringify(notes.filter(n => n.s >= b * bar && n.s < (b + 1) * bar).map(n => [n.s - b * bar, n.n]).sort((x, y) => x[0] - y[0] || x[1] - y[1]));
  const hit = (/** @type {number} */ pad, /** @type {any} */ args, /** @type {string} */ why) => ({ command: 'drum.fill', args: { pad, ...args }, why: nameOf(c, pad) + ' ' + why });
  if (!has(KICK)) l.push(hit(KICK, { every: beat * 2 }, 'on every second beat is a start.'));
  if (!has(SNARE)) l.push(hit(SNARE, { every: beat * 2, from: beat }, 'could answer on beats 2 and 4.'));
  if (!has(HAT) && beat > 1) l.push(hit(HAT, { every: beat / 2 }, 'on every half beat would keep it going.'));
  if (l.length) return l;
  if (hats.length > 3 && hats.every(n => n.v === hats[0].v)) l.push({ command: 'drum.pulse', args: { pad: HAT }, why: `Every ${nameOf(c, HAT).toLowerCase()} is as loud. Louder on the beat, they breathe.` });
  const alike = Array.from({ length: bars }, (_, b) => of(b)).every(q => q === of(0));
  if (bars < 4) l.push({ command: 'pattern.double', args: { to: bar * 4 }, why: 'With four bars, the last one can be different.' });
  else if (alike) l.push({ command: 'drum.fillIn', args: { pad: SNARE, beats: 1 }, why: `All ${bars} bars are alike. A fill on the last beat leads round to the first.` });
  if ((c.s.swing || 50) === 50) l.push({ command: 'song.swing', args: { value: 57 }, why: 'Every step is on the grid. A little swing loosens it.' });
  l.push({ command: 'drum.other', args: { pad: SNARE }, why: `Hear the beat with another ${nameOf(c, SNARE).toLowerCase()}.` });
  return l;
});
})();
