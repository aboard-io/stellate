// Read across the joins first. A section may cut a printed bar in two.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const Q = root.S88Piece;

/** @type {S88PieceApi['findChords']} */
const findChords = (s, pickup = 0) => {
  const length = Q.long(s);
  const notes = s.tracks.flatMap((tr, t) => {
    if (tr.mode === 3 || tr.mode === 4) return [];
    const step = root.S88._internal?.DIV_STEPS?.[tr.div ?? 1] || 1;
    return Q.notes(s, t, 0, length).map(n => ({ n: n.n, s: n.s + (n.o || 0) * step / 100, l: n.l }));
  });
  return root.S88Chords.readHarmony(notes, s, length, { ...Q.metre(s), pickup });
};

/** @type {S88PieceApi['withChords']} */
const withChords = (s, line) => {
  const scenes = s.scenes.map(x => ({ ...x })), seen = new Set();
  /** @type {Prog[]} */ const progs = [];
  // Keep the ids of existing progressions where possible. Other scenes
  // and a person's unused progressions must survive a reading.
  const old = s.progs || [], ids = new Set(old.map(p => p.id)), claimed = new Set();
  let next = 1;
  let at = 0, left = line[0]?.beats || 0;
  for (const section of s.sections) {
    const scene = scenes.find(x => x.id === section.scene);
    let beats = section.bars * 4 * (section.repeat || 1);
    /** @type {Chord[]} */ const chords = [];
    while (beats > 0 && left > 0) {
      const cur = line[at];
      if (!cur) break;
      const take = Math.min(256, beats, left);
      chords.push({ ...cur, beats: take });
      left -= take; beats -= take;
      if (!left) left = line[++at]?.beats || 0;
    }
    // A reused scene owns one progression, just as it owns one set of patterns.
    if (!scene || seen.has(scene.id)) continue;
    seen.add(scene.id);
    const prior = old.find(p => p.id === scene.prog) || old[0];
    if (prior && !claimed.has(prior.id)) scene.prog = prior.id;
    else {
      while (ids.has('p' + next)) ++next;
      scene.prog = 'p' + next++;
    }
    claimed.add(scene.prog);
    progs.push({ id: scene.prog, name: scene.name || 'CHORDS', chords });
  }
  for (const p of old) if (!claimed.has(p.id)) progs.push(p);
  const first = progs[0]?.chords || [];
  const prog = { text: root.S88Chords.toText(first), bars: Math.max(1, Math.min(16, Math.round((first[0]?.beats || 4) / 4))) };
  return { scenes, progs, prog };
};
root.S88PieceChords = { findChords, withChords };
})(typeof window !== 'undefined' ? window : globalThis);
