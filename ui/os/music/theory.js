// STELLATE 88 system software: chord sequences (docs/STELLATE88.md, "Chord sequences"). A song has many sequences
// (song.progs), each scene picks one (scene.prog). A chord: a degree in the song's key ('ii') or a fixed root ('D'), a
// quality, an inversion, an optional bass note, a length in beats. Here: the qualities and their intervals, spelling a
// chord into notes (voice-led from the chord before), reading and writing the old one-line text (song.prog), what
// usually comes next, and a library of named sequences. The engine's model.js helpers win where they exist
// (M.CHORD_QUALITIES, M.spellChord, M.suggestChords, M.CHORD_LIBRARY). Defines window.S88Chords.
(function (root) {
'use strict';
/** @type {Partial<S88Model>} */
const M = root.S88 || {};
const H = /** @type {S88ChordsApi} */ ({});
// (an older model's qualities were objects with a name)
H.QUALS = (M.CHORD_QUALITIES && M.CHORD_QUALITIES.length ? M.CHORD_QUALITIES.map(q => /** @type {{ name?: string }} */ (/** @type {unknown} */ (q)).name || q) : null) ||
  ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'AUG', 'SUS2', 'SUS4', '6', 'M6', '9', 'ADD9', 'MIN9', '11', '13', '5'];
/** @type {Record<string, number[]>} */
const IV = { MAJ: [0, 4, 7], MIN: [0, 3, 7], 7: [0, 4, 7, 10], MAJ7: [0, 4, 7, 11], M7: [0, 3, 7, 10], DIM: [0, 3, 6], M7B5: [0, 3, 6, 10], AUG: [0, 4, 8], SUS2: [0, 2, 7], SUS4: [0, 5, 7],
  6: [0, 4, 7, 9], M6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], ADD9: [0, 4, 7, 14], MIN9: [0, 3, 7, 10, 14], 11: [0, 4, 7, 10, 14, 17], 13: [0, 4, 7, 10, 14, 21], 5: [0, 7] };
H.intervals = q => (q != null && (M.chordTones ? M.chordTones(q) && [...new Set((M.chordTones(q) || []).map(v => Math.floor(v + 0.5)))] : IV[q])) || IV.MAJ; // (the keys they lie on)
/** @type {Record<string,string>} */
const qualities = { MAJ:'major', MIN:'minor', DIM:'diminished', AUG:'augmented', '7':'dominant 7th',
  M7:'minor 7th', MAJ7:'major 7th', M7B5:'half-diminished 7th', DIM7:'diminished 7th',
  SUS2:'suspended 2nd', SUS4:'suspended 4th', '6':'major 6th', M6:'minor 6th',
  '9':'dominant 9th', ADD9:'add 9', MIN9:'minor 9th', '11':'dominant 11th',
  '13':'dominant 13th', '5':'power chord' };
H.qualityName = q => qualities[q] || (H.suffix ? H.suffix(q) : q);
H.DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
H.ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// A signature is a signed count of fifths from C. Spell each letter once,
// including the leading E# in F# major and the Cb in Gb major.
const majorSteps=[0,2,4,5,7,9,11];
const signatures=Array.from({length:13},(_,i)=>{
  const signature=i-6, pc=(signature*7+48)%12;
  const notes=majorSteps.map((_,d)=>{
    const letter='CDEFGAB'[(signature*4+d+28)%7];
    const order='FCGDAEB'.indexOf(letter);
    return letter+(order<signature?'#':order>=7+signature?'b':'');
  });
  return {pc,signature,notes,pitches:majorSteps.map(n=>(pc+n)%12),major:notes[0],minor:notes[5]+'m'};
});
H.fifths=s=>{
  const key=s.key??0, scale=s.scale || 'MAJOR', intervals=M.scaleSteps?.(scale) || majorSteps;
  // A mode shares all seven pitches with one major scale. Other collections
  // use a parallel major or natural minor as a labelled reference.
  const mode=majorSteps.findIndex((start,i)=>intervals.length===7 &&
    intervals.every((n,d)=>n===(majorSteps[(i+d)%7]-start+12)%12));
  const degree=mode>=0?mode:intervals.includes(3) && !intervals.includes(4)?5:0;
  const pc=(key-majorSteps[degree]+12)%12;
  const home=signatures.find(pair=>pair.pc===pc && pair.signature!==-6) || signatures[6];
  const pairs=Array.from({length:12},(_,i)=>{
    const step=(home.signature+i+12)%12;
    return signatures[6+(step>6 || (step===6 && home.signature<0)?step-12:step)];
  });
  return {pairs,home:home.notes[degree]+' '+scale,exact:mode>=0};
};
// the degrees a numeral counts: the song's scale when it has seven notes, else the major scale's (as the engine reads
// them, src/stellate88/Chords.cpp; a pentatonic or blues song's chords were read here in MINOR, there in MAJOR)
/** @param {KeyScale} s */
const SCALE = s => { const sc = M.scaleSteps && M.scaleSteps(String(s.scale)); return sc && sc.length === 7 ? sc : [0, 2, 4, 5, 7, 9, 11]; };
// the chord's root pitch class in a song
H.rootPc = (ch, s) => {
  if (ch.root) {
    const pcs=M.chordPcs?.({root:ch.root},s.key,s.scale);
    if (pcs) return pcs.root;
    const base=H.ROOTS.indexOf(ch.root[0].toUpperCase());
    return (base+(ch.root[1]==='b'?-1:ch.root[1]==='#'?1:0)+12)%12;
  }
  const m = /^(b|#)?([ivIV]+)$/.exec(ch.deg || 'I'), d = m ? Math.max(0, H.DEGREES.indexOf(m[2].toUpperCase())) : 0, acc = m && m[1] === 'b' ? -1 : m && m[1] === '#' ? 1 : 0;
  return ((s.key || 0) + SCALE(s)[d] + acc + 120) % 12;
};
// the quality the degree has in the key, for a new chord on it
H.diatonic = (deg, s) => { const sc = SCALE(s), d = Math.max(0, H.DEGREES.indexOf(String(deg).toUpperCase())), third = (sc[(d + 2) % 7] - sc[d] + 12) % 12, fifth = (sc[(d + 4) % 7] - sc[d] + 12) % 12; return fifth === 6 ? 'DIM' : fifth === 8 ? 'AUG' : third === 3 ? 'MIN' : 'MAJ'; };
// Keep the twelve command indices in pitch order. A saved spelling wins
// over the key signature when the user reopens a fixed root or bass.
const nameCache=new Map();
/** @param {KeyScale} s @returns {string[]} */
function signatureNames(s) {
  const id=(s.key??0)+'/'+(s.scale||'MAJOR');
  if (!nameCache.has(id)) {
    const signature=H.fifths(s).pairs[0], names=H.ROOTS.slice();
    signature.pitches.forEach((pc,i)=>names[pc]=signature.notes[i]);
    nameCache.set(id,names);
  }
  return nameCache.get(id);
}
H.rootNames=(s,current)=>{
  const names=signatureNames(s).slice();
  if (current && !/[\^v]/.test(current)) names[H.rootPc({root:current},s)]=current;
  return names;
};
/** @type {(s: any) => S88OctaveOf | null} */
const keysOf=s=>s?.tuning && M.octave ? M.octave(s) : null;
/** the roots there are to choose, one of them by its place, and the place of one: twelve, or the keys of the song's tuning */
H.rootChoices=(s,current)=>{ const names=H.rootNames(s,current); return keysOf(s)?.roots(names) || names.map((label,value)=>({label,value})); };
H.rootAt=(s,value,current)=>{ const names=H.rootNames(s,current); return keysOf(s)?.rootAt(value,names) ?? names[value]; };
H.rootPlace=(root,s)=>{ const o=keysOf(s), at=o ? o.rootPlace(root) : -1; return at<0 ? H.rootPc({root},s) : at; };
/** a root as it is read: a key of the tuning between two names has a sign of its own */
H.rootShown=(root='',s)=>/[\^v]/.test(root) ? keysOf(s)?.shown(root) || root.replace(/[\^v]/g,'') : root;
const marks=(/** @type {string | undefined} */ root)=>(root || '').replace(/^[A-G][#b]*/,'');
H.noteName=(n,s,spelling)=>{
  const o=keysOf(s); if (o) return o.name(n);
  const name=spelling || signatureNames(s)[((n%12)+12)%12];
  const octave=Math.floor(n/12)-1+(name==='Cb'?1:name==='B#'?-1:0);
  return name+octave;
};
// A chord button must promise only pitches the selected scale contains.
// Roman degrees in the engine use major for non-seven-note scales, so
// look up the actual collection and keep the chosen root explicit.
const triadTypes=['MAJ','MIN','DIM','AUG'];
/** @param {number[]} scale @param {number} step @param {string} q */
const fitsScale=(scale,step,q)=>H.intervals(q).every(n=>scale.includes((step+n)%12));
H.scaleTriads = s => {
  const key=s.key??0, steps=M.scaleSteps?.(s.scale||'MAJOR');
  if (!steps) return [];
  const names=H.rootNames(s);
  return steps.flatMap((step,i)=>{
    const pc=(key+step)%12;
    const root=names[pc];
    const fits=triadTypes.filter(q=>fitsScale(steps,step,q));
    if (steps.length!==7) return fits.map(q=>({root,q}));
    const preferred=H.diatonic(H.DEGREES[i],s);
    if (!fits.length) return [];
    return [{root,q:fits.includes(preferred)?preferred:fits[0]}];
  });
};
// A manual roll gesture has a fixed root. Only seven-note scales can
// use the degree offsets in chordOf. For other collections test complete
// shapes in the same order as the Chords palette. Never add a stray fifth.
H.rollPitches=(root,s,kind)=>{
  if (!M.scaleSteps || !M.chordOf) return [];
  const o=keysOf(s); if (o) return o.stamp(root,kind);
  const scale=M.scaleSteps(s.scale) || [], step=((root-s.key)%12+12)%12;
  if (kind==='NOTE' || kind==='POWER' || kind==='OCTAVE') return M.chordOf(root,s,kind);
  if (!scale.includes(step)) return [];
  if (scale.length===7) return M.chordOf(root,s,kind);
  const types=kind==='SEVENTH'?['MAJ7','M7','7','M7B5']:kind==='SUS'?['SUS4']:triadTypes;
  const q=types.find(q=>fitsScale(scale,step,q));
  if (!q) return [];
  const tones=H.intervals(q);
  return (kind==='OPEN'?[0,tones[2],tones[1]+12]:tones).map(offset=>root+offset);
};
H.name = (ch, s) => {
  const q = ch.q || 'MAJ', known = /** @type {Record<string, string>} */ ({ MAJ: '', MIN: 'm', M7: 'm7', M7B5: 'm7b5', MAJ7: 'maj7', DIM: 'dim', AUG: '+', M6: 'm6', MIN9: 'm9', ADD9: 'add9' })[q];
  return (ch.root ? H.rootShown(ch.root, s) : ch.deg || 'I') + (known ?? (H.suffix ? H.suffix(q) : q.toLowerCase())) + (ch.inv ? ' /' + ch.inv : '') + (ch.bass ? '/' + H.rootShown(ch.bass, s) : '');
};
// the notes of a chord (MIDI), near `near` (the middle of the last chord), voice-led: each tone the octave closest
// ---- the chord as the composer voices it (all optional, an old song has none of them): voicing, explicit notes in
// semitones from the chord's root placed at C4 (the root at 60 + its pitch class, 0..11, the lift (tr) included), the
// whole chord as it sounds, bass and all (inv and a slash bass then only name it); addBass, the root doubled an octave
// below the lowest note; pedal {note, span}, a bass note (a name, as bass) held under this chord and the span - 1
// chords after it (span 1: this chord alone), the lowest note of all. H.spell honours voicing and addBass, H.voiced
// and H.voiceLead the pedal too (it needs the chords before); the engine's PROGRESSION mangle plays the same.
/** the chord's root pitch class as it sounds (its lift, tr, included) @param {ChordLike} ch @param {KeyScale} s */
const soundingRoot = (ch, s) => { const o = keysOf(s), q = o && o.put(ch); if (q) return q.root; const p = M.chordPcs ? M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR') : null; return p ? p.root : mod(H.rootPc(ch, s) + ((ch.tr || 0) | 0), 12); };
H.VOICE_BASE = 60;
H.voicingRoot = (ch, s) => H.VOICE_BASE + mod(soundingRoot(ch, s) - 60, perOf(s)); // (60 is C4 in every tuning)
/** keys to the octave, and the key at a pitch @param {any} s */
const perOf = s => keysOf(s)?.per || 12, keyAt = (/** @type {any} */ s, /** @type {number} */ x) => { const o = keysOf(s); return o ? o.near(x) : x; };
/** The highest note of this class below them all, or its lowest playable key.
 * @param {number[]} notes @param {number} pc */
const below = (notes, pc, per = 12) => {
  const top = Math.min(...notes) - 1, n = top - mod(top - pc, per);
  if (per === 12) return Math.max(0, n);
  return n >= 0 ? n : pc <= 127 ? pc : null;
};
/** the chord's own notes: an explicit voicing as written, else voice-led near `near` @param {ChordLike} ch @param {KeyScale} s @param {number} near */
const ownNotes = (ch, s, near) => {
  if (Array.isArray(ch.voicing) && ch.voicing.length) {
    const r = H.voicingRoot(ch, s), o = keysOf(s), own = o?.put(ch)?.voicing || ch.voicing.map(v => Math.floor(v + 0.5));
    return own.map((/** @type {number} */ v) => o ? o.within(r + v) : Math.max(0, Math.min(127, r + v)))
      .filter((/** @type {number} */ n) => n <= 127).sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
  }
  return null;
};
H.spell = (ch, s, near = 60) => {
  const own = ownNotes(ch, s, near), notes = own || spellAuto(ch, s, near);
  if (ch.addBass && notes.length) { const b = below(notes, soundingRoot(ch, s), perOf(s)); if (b != null) notes.unshift(b); }
  return notes;
};
/** @param {ChordLike} ch @param {KeyScale} s @param {number} near @returns {number[]} */
const spellAuto = (ch, s, near) => {
  if (M.spellChord) try { const r = M.spellChord(ch, s, near); if (Array.isArray(r)) return r; } catch (e) { /* ours */ }
  const r = H.rootPc(ch, s), iv = H.intervals(ch.q).slice();
  for (let k = 0; k < (/** @type {number} */ (ch.inv) | 0) && k < iv.length - 1; ++k) iv.push(/** @type {number} */ (iv.shift()) + 12); // (inv | 0: none is 0)
  let notes = iv.map(i => r + i), mid = notes.reduce((a, b) => a + b, 0) / notes.length;
  const shift = Math.round((near - mid) / 12) * 12; notes = notes.map(n => n + shift);
  if (ch.bass) { const b = H.rootPc({root:ch.bass},s); if (b >= 0) { let bn = Math.min(...notes) - 1; while (bn % 12 !== b) bn--; notes.unshift(bn); } }
  return notes.sort((a, b) => a - b);
};
// the pedal sounding under chord i: the latest pedal begun at or before it whose span reaches it ({note, from} or null)
H.pedalAt = (chords, i) => {
  for (let j = Math.min(i, chords.length - 1); j >= 0; j--) { const pd = chords[j] && chords[j].pedal; if (pd && pd.note && j + Math.max(1, (pd.span | 0) || 1) > i) return { note: pd.note, from: j, span: Math.max(1, (pd.span | 0) || 1) }; }
  return null;
};
// each chord as it sounds: its own notes (voice-led from the last, or its voicing), the root added below (addBass),
// the pedal under it, and whether its voicing is the composer's (mine) or the voice leading's (AUTO).
// The bass goes to its nearest place, and the notes over it stay about the middle of the keyboard: led only from the
// chord before, a long sequence sank by an octave every few chords
const LOW = 33, FIRST_LOW = 38, TOP_LOW = 44; // the lowest a bass goes, the lowest a first root goes, and the highest place it is looked for from
const MID = 60, MID_LOW = 57, MID_HIGH = 65;  // about where the notes over the bass lie, and how far that wanders
const average = (/** @type {number[]} */ l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
/** @param {ChordLike} ch @param {KeyScale} s @param {number} mid @param {number | null} bass the bass before it */
const spellNext = (ch, s, mid, bass) => {
  if (!M.spellChord) return spellAuto(ch, s, mid);
  // (the nearest of a name: from five semitones under the bass before it to six over)
  // The first chord has its root lowest of all, and its inversions over that, as they are counted
  const o = keysOf(s), first = keyAt(s, FIRST_LOW), under = bass == null ? 0 : o ? bass - o.over(60, 5) : bass - 5;
  const low = bass == null ? first + (ch.bass ? 0 : mod(soundingRoot(ch, s) - first, perOf(s))) : Math.max(keyAt(s, LOW), Math.min(keyAt(s, TOP_LOW), under));
  return M.spellChord(ch, [mid], low, s.key || 0, s.scale || 'MAJOR', o ? s : undefined);
};
/** where the bass of a chord goes from the bass before it */
H.nextBass = (ch, s, bass) => spellNext(ch, s, keyAt(s, MID), bass)[0];
H.voiced = (chords, s) => {
  let mid = keyAt(s, MID), /** @type {number | null} */ last = null;
  const out = chords.map(ch => {
    const own = ownNotes(ch, s, mid), tones = own || spellNext(ch, s, mid, last);
    if (tones.length > 1) mid = Math.max(keyAt(s, MID_LOW), Math.min(keyAt(s, MID_HIGH), average(tones.slice(1))));
    if (tones.length) last = tones[0];
    const all = tones.slice();
    /** @type {{ tones: number[], notes: number[], mine: boolean, bass: number | null, pedal: number | null, pedalFrom: number }} */
    const v = { tones, notes: all, mine: !!own, bass: null, pedal: null, pedalFrom: -1 };
    if (ch.addBass && all.length) { v.bass = below(all, soundingRoot(ch, s), perOf(s)); if (v.bass != null) all.unshift(v.bass); }
    return v;
  });
  // a held bass is one note, so it lies under every chord it is held under
  out.forEach((v, i) => {
    const pd = H.pedalAt(chords, i), pc = pd && v.notes.length ? keysOf(s) ? soundingRoot({ root: pd.note }, s) : H.rootPc({ root: pd.note }, s) : -1;
    if (!pd || pc < 0) return;
    const run = out.slice(pd.from, pd.from + pd.span).filter((w, j) => H.pedalAt(chords, pd.from + j)?.from === pd.from);
    v.pedalFrom = pd.from;
    v.pedal = below(run.flatMap(w => w.bass == null ? w.tones : [w.bass, ...w.tones]), pc, perOf(s));
  });
  out.forEach(v => { if (v.pedal != null) v.notes.unshift(v.pedal); });
  return out;
};
H.voiceLead = (chords, s) => H.voiced(chords, s).map(v => v.notes);
// notes dragged on VOICES (MIDI, the pedal and an added root left out) as the chord keeps them: an inversion when they
// are the chord's tones in close position (each once, inside an octave: {inv, voicing: null}), else the notes
// themselves ({voicing}: semitones from H.voicingRoot). The lowest note decides the inversion
H.voicingOf = (ch, notes, s) => {
  const ns = notes.map(n => Math.max(0, Math.min(127, Math.round(n)))).sort((a, b) => a - b);
  if (!ns.length) return { voicing: null };
  const o = keysOf(s), per = perOf(s), r = soundingRoot(ch, s), tones = o?.put(ch)?.tones || H.intervals(ch.q), pcs = tones.map((/** @type {number} */ t) => mod(r + t, per));
  const own = ns.map(n => mod(n, per)), close = ns.length === new Set(pcs).size && ns[ns.length - 1] - ns[0] < per && pcs.every((/** @type {number} */ pc) => own.includes(pc)) && new Set(own).size === own.length;
  if (close && !ch.bass) { const k = pcs.indexOf(own[0]); if (k >= 0) return { inv: k, voicing: null }; }
  const base = H.voicingRoot(ch, s);
  return { voicing: ns.slice(0, 12).map(n => o ? o.halves(base, n, o.put(ch)?.has) : n - base) }; // (kept in half steps, whatever the keys are)
};
// the old one-line text: 'i VI III VII' or 'Dm7 Bb C', every chord `bars` bars
H.fromText = (text, bars, s) => String(text || '').trim().split(/\s+/).filter(Boolean).map(t => {
  const m = /^(b|#)?([ivIV]+)(o|°|\+)?(7|maj7|m7|6|9)?$/.exec(t);
  if (m) { const lower = m[2] === m[2].toLowerCase(); let q = m[3] ? (m[3] === '+' ? 'AUG' : 'DIM') : lower ? 'MIN' : 'MAJ'; if (m[4] === '7') q = q === 'MIN' ? 'M7' : q === 'DIM' ? 'M7B5' : '7'; else if (m[4] === 'maj7') q = 'MAJ7'; else if (m[4] === 'm7') q = 'M7'; else if (m[4] === '6') q = q === 'MIN' ? 'M6' : '6'; else if (m[4] === '9') q = q === 'MIN' ? 'MIN9' : '9';
    return { deg: (m[1] || '') + m[2].toUpperCase(), q, inv: 0, beats: bars * 4 }; }
  const n = /^([A-G])(#|b)?(m(?!aj))?(maj7|7|6|9|dim|sus2|sus4|aug|5)?(?:\/([A-G][#b]?))?$/.exec(t);
  if (n) { let q = n[3] ? 'MIN' : 'MAJ'; const x = n[4]; if (x === '7') q = n[3] ? 'M7' : '7'; else if (x === 'maj7') q = 'MAJ7'; else if (x === '6') q = n[3] ? 'M6' : '6'; else if (x === '9') q = n[3] ? 'MIN9' : '9'; else if (x) q = x.toUpperCase();
    /** @type {Chord} */
    const c = { root: n[1] + (n[2] || ''), q, inv: 0, beats: bars * 4 }; if (n[5]) c.bass = n[5]; return c; }
  return { deg: 'I', q: 'MAJ', inv: 0, beats: bars * 4 };
});
// back to the line the engine reads today (song.prog): degrees as Roman numerals, roots as names
H.toText = chords => chords.map(ch => {
  const q = ch.q || 'MAJ';
  if (ch.root) return ch.root + ({ MAJ: '', MIN: 'm', 7: '7', MAJ7: 'maj7', M7: 'm7', 6: '6', M6: 'm6', 9: '9', MIN9: 'm9' }[q] != null ? { MAJ: '', MIN: 'm', 7: '7', MAJ7: 'maj7', M7: 'm7', 6: '6', M6: 'm6', 9: '9', MIN9: 'm9' }[q] : '') + (ch.bass ? '/' + ch.bass : '');
  const minor = ['MIN', 'M7', 'M6', 'MIN9', 'DIM', 'M7B5'].includes(q), d = minor ? String(ch.deg).toLowerCase() : String(ch.deg).toUpperCase();
  return d + (q === 'DIM' ? 'o' : q === 'AUG' ? '+' : '') + ({ 7: '7', MAJ7: 'maj7', M7: '7', M7B5: '7', 6: '6', M6: '6', 9: '9', MIN9: '9' }[q] || '');
}).join(' ');
// what usually comes next (in this key and mode), as chords
/** @type {Record<string, string[]>} */
const NEXT = { I: ['IV', 'V', 'VI', 'II'], II: ['V', 'IV', 'VII'], III: ['VI', 'IV'], IV: ['V', 'I', 'II'], V: ['I', 'VI', 'IV'], VI: ['IV', 'II', 'V'], VII: ['I', 'III', 'VI'] };
H.suggest = (ch, s, genre) => {
  // (a score's chord has a letter and no degree: it is told by the degree it stands on)
  if (M.suggestChords) try { const r = M.suggestChords(ch && !ch.deg ? { ...ch, deg: H.numeral(ch, s) } : ch, s, genre); if (Array.isArray(r) && r.length) return r; } catch (e) { /* ours */ }
  const d = ch && ch.deg ? String(ch.deg).replace(/^[b#]/, '').toUpperCase() : 'I';
  return (NEXT[d] || NEXT.I).map(x => ({ deg: x, q: H.diatonic(x, s), inv: 0, beats: (ch && ch.beats) || 4 }));
};
/** @param {string} name @param {string} text @returns {ChordLibEntry} */
const L = (name, text, bars = 1) => ({ name, text, bars });
H.LIBRARY = (M.CHORD_LIBRARY && M.CHORD_LIBRARY.length ? M.CHORD_LIBRARY : null) || [
  L('POP: I V VI IV', 'I V vi IV'), L('JAZZ: II V I', 'ii7 V7 Imaj7 Imaj7'), L('DOO-WOP: I VI IV V', 'I vi IV V'), L('12-BAR BLUES', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'),
  L('ANDALUSIAN', 'i VII VI V'), L('AEOLIAN: I VI III VII', 'i VI III VII'), L('CANON', 'I V vi iii IV I IV V'), L('MINOR LAMENT', 'i VII VI V'),
  L('DORIAN VAMP', 'i IV', 2), L('ROYAL ROAD', 'IV V iii vi'), L('MODAL DRONE', 'i', 4), L('TRANCE: I VI III VII', 'i VI III VII', 2)];
// ======================================================================= the harmony cube (docs/CUBE.md, part two, step 3)
// The lattice is [3, 4, 2]: X major thirds (a circle of 3), Y minor thirds (a circle of 4), Z the quality (major, minor).
// Root = home + 4X + 3Y (mod 12), each of the twelve once, so the 24 triads each once. A key is a frame: its home (the
// song's key) and its mode (the song's scale); a place is written from home. A seventh or another colour is a setting
// on the place (add), not more lattice. Off the lattice (DIM, M7B5, AUG, SUS2, SUS4, 5): the place of the root, the
// nearest quality, and the chord's own quality kept (q), so nothing is lost; a move turns it into the triad.
H.LATTICE = [3, 4, 2];
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
/** @type {Record<string, [number, string]>} */
const ON_LATTICE = { MAJ: [0, ''], MIN: [1, ''], 7: [0, '7'], MAJ7: [0, 'MAJ7'], M7: [1, '7'], 6: [0, '6'], M6: [1, '6'], 9: [0, '9'], MIN9: [1, '9'], ADD9: [0, 'ADD9'], 11: [0, '11'], 13: [0, '13'] };
/** @type {Record<string, number>} */
const OFF_LATTICE = { DIM: 1, M7B5: 1, AUG: 0, SUS2: 0, SUS4: 0, 5: 0 };
H.OFF_LATTICE = Object.keys(OFF_LATTICE);
/** @type {Record<string, string>[]} */
const QUALITY_AT = [{ '': 'MAJ', 7: '7', MAJ7: 'MAJ7', 6: '6', 9: '9', ADD9: 'ADD9', 11: '11', 13: '13' }, { '': 'MIN', 7: 'M7', 6: 'M6', 9: 'MIN9' }];
/** @type {Record<string, string>} */
const MINOR_NEAR = { MAJ7: '7', ADD9: '9', 11: '9', 13: '9' }; // (a minor place has no major seventh, add9, 11 or 13: the nearest it has)
// the place of a root that far (semitones) above home: [x, y] with 4x + 3y = rel (mod 12)
H.latticeOf = rel => [mod(rel, 3), mod(-rel, 4)];
H.latticePc = (x, y) => mod(4 * x + 3 * y, 12);
H.latticeQuality = (z, add) => QUALITY_AT[z ? 1 : 0][add || ''] || (z ? QUALITY_AT[1][MINOR_NEAR[add || ''] || ''] : 'MAJ');
// the chord's own quality, as the song plays it (a degree's case when it has none)
/** @param {ChordLike} ch */
const qualityOf = ch => ch.q || (ch.deg && /^[b#]*[iv]/.test(ch.deg) ? 'MIN' : 'MAJ');
// the degree a pitch class (semitones above home) is on: the scale's numeral (upper case, as fromText writes them: the
// quality says major or minor), flat or sharp when it is not in the scale
/** @param {number} rel @param {KeyScale} s */
const degreeOf = (rel, s) => {
  const sc = SCALE(s), r = mod(rel, 12); let d = sc.indexOf(r), acc = '';
  if (d < 0) { d = sc.indexOf(mod(r + 1, 12)); acc = 'b'; }
  if (d < 0) { d = sc.indexOf(mod(r - 1, 12)); acc = '#'; }
  return acc + H.DEGREES[Math.max(0, d)];
};
/** the numeral a chord stands on, also when it is written by its letter @param {ChordLike} ch @param {KeyScale} s */
H.numeral = (ch, s) => ch.deg || degreeOf(H.rootPc(ch, s) - (s.key || 0), s);
H.place = (ch, s) => {
  const q = qualityOf(ch), on = ON_LATTICE[q], z = on ? on[0] : OFF_LATTICE[q] ?? (H.intervals(q).includes(3) && !H.intervals(q).includes(4) ? 1 : 0);
  const [x, y] = H.latticeOf(H.rootPc(ch, s) - (s.key || 0));
  /** @type {HarmonyPlace} */
  const e = { at: [x, y, z], beats: ch.beats != null ? ch.beats : 4 };
  if (on && on[1]) e.add = on[1];
  if (!on) e.q = q;
  if (ch.root) e.root = ch.root;
  if (ch.inv) e.inv = ch.inv;
  if (ch.bass) e.bass = ch.bass;
  if (ch.tr) e.tr = ch.tr;
  return e;
};
H.chordAt = (e, s) => {
  const at = Array.isArray(e && e.at) ? e.at : [0, 0, 0], x = mod(Math.round(+at[0] || 0), 3), y = mod(Math.round(+at[1] || 0), 4), z = +at[2] ? 1 : 0;
  const pc = mod((s.key || 0) + H.latticePc(x, y), 12), q = e.q && (OFF_LATTICE[e.q] != null || !ON_LATTICE[e.q] && M.chordTones?.(e.q)) ? e.q : H.latticeQuality(z, e.add);
  /** @type {Chord} */
  const ch = e.root ? { root: H.rootPc({ root: e.root }, s) === pc ? e.root : H.rootNames(s)[pc], q, inv: 0, beats: 4 }
    : { deg: degreeOf(pc - (s.key || 0), s), q, inv: 0, beats: 4 };
  ch.inv = Math.max(0, Math.min(5, (e.inv || 0) | 0)); ch.beats = e.beats > 0 ? +e.beats : 4;
  if (e.bass) ch.bass = e.bass;
  if (e.tr) ch.tr = e.tr | 0;
  return ch;
};
H.pathOf = (chords, s) => chords.map(ch => H.place(ch, s));
H.chordsOf = (path, s) => path.map(e => H.chordAt(e, s));
// the three smallest moves from a triad (the neo-Riemannian flips: each keeps two notes) and the slide by a fifth (one):
// P the parallel (C to C minor), L the leading-tone (C to E minor), R the relative (C to A minor); UP and DOWN a fifth
H.MOVES = ['P', 'L', 'R', 'UP', 'DOWN'];
H.move = (e, mv) => {
  let [x, y, z] = e.at;
  if (mv === 'P') z = 1 - z;
  else if (mv === 'R') { y += z ? 1 : -1; z = 1 - z; }
  else if (mv === 'L') { x += z ? -1 : 1; z = 1 - z; }
  else if (mv === 'UP') { x += 1; y += 1; }
  else if (mv === 'DOWN') { x -= 1; y -= 1; }
  /** @type {HarmonyPlace} */
  const out = Object.assign({}, e, { at: [mod(x, 3), mod(y, 4), z] });
  delete out.q; delete out.bass; // (off the lattice, a move lands on the triad; a slash bass stays with the chord it was under)
  return out;
};
H.walk = (ch, s, mv) => H.chordAt(H.move(H.place(ch, s), mv), s);
// ---- moving chords by an interval (the circle's operations): the root by semis semitones, written as it was (a
// degree stays a degree, flat or sharp where it leaves the scale; a fixed root a name in the key), its quality,
// inversion, beats and voicing kept (a voicing is written from the root, so it moves with it), a slash bass with it;
// a pedal moves only when the whole sequence does (pedal: true)
H.transpose = (ch, s, semis, pedal = false) => {
  const out = Object.assign({}, ch), names = H.rootNames(s), d = semis | 0;
  if (!d) return out;
  if (ch.root) out.root = names[mod(H.rootPc(ch, s) + d, 12)] + marks(ch.root);
  else { out.deg = degreeOf(H.rootPc(ch, s) - (s.key || 0) + d, s); out.q = qualityOf(ch); }
  if (ch.bass) out.bass = names[mod(H.rootPc({ root: ch.bass }, s) + d, 12)] + marks(ch.bass);
  if (pedal && ch.pedal && ch.pedal.note) out.pedal = Object.assign({}, ch.pedal, { note: names[mod(H.rootPc({ root: ch.pedal.note }, s) + d, 12)] });
  return out;
};
// the pedals as a note per chord (null: none), and back: a pedal begun where a run of one note starts. A reorder of
// the chords reads them, moves them with their chords, and writes them again
H.pedalRuns = chords => chords.map((_, i) => { const pd = H.pedalAt(chords, i); return pd ? pd.note : null; });
H.withPedals = (chords, runs) => chords.map((ch, i) => {
  const out = Object.assign({}, ch); delete out.pedal;
  const note = runs[i];
  if (note && (i === 0 || runs[i - 1] !== note)) { let n = 1; while (i + n < chords.length && runs[i + n] === note) n++; out.pedal = { note, span: n }; }
  return out;
});
// the sequence's whole shape changed: in reverse, turned round by d (1: the first chord goes last), its beats doubled
// or halved (time: 2 or 0.5); every chord's pedal goes with it
H.reverse = chords => H.withPedals(chords.slice().reverse(), H.pedalRuns(chords).reverse());
H.rotate = (chords, d) => { const n = chords.length; if (!n) return []; const k = mod(d | 0, n), runs = H.pedalRuns(chords); return H.withPedals(chords.slice(k).concat(chords.slice(0, k)), runs.slice(k).concat(runs.slice(0, k))); };
H.retime = (chords, f) => chords.map(ch => Object.assign({}, ch, { beats: Math.max(0.25, Math.min(256, H.beat((ch.beats || 4) * f))) }));
// WHERE CHORDS MEET. A sequence lies on its beats, counted from its start. A place is a quarter or a third of a beat (1.333 is a
// beat and a third): a twelfth where it nearly is one, or else the nearest quarter. No chord is shorter than LEAST, which is as
// short as the engine plays one.
const LEAST = 0.25, SAME = 1e-6, longOf = (/** @type {ChordLike} */ c) => c.beats || 4;
H.LEAST = LEAST;
H.beat = v => { const t = Math.round(v * 12) / 12; return Math.abs(t - v) < 0.004 ? t : Math.round(v * 4) / 4; };
const left = (/** @type {number} */ v) => { const t = Math.round(v * 12) / 12; return Math.abs(t - v) < SAME ? t : v; }; // (what sums leave behind them)
H.starts = chords => { let at = 0; return chords.map(c => { const from = at; at = left(at + longOf(c)); return from; }); };
/** what lies on either side of the line after chord i: from, the line itself, and to (there is none after the last) */
H.around = (chords, i) => { const from = H.starts(chords)[i], line = left(from + longOf(chords[i])), next = chords[i + 1]; return { from, line, to: next ? left(line + longOf(next)) : Infinity }; };
/** The line after chord i, at another beat of the sequence: one chord gets longer and the next one shorter, and nothing else moves.
 * The last line is the end of the sequence. A chord with no time left is gone. null: it can not go there */
H.moveLine = (chords, i, at) => {
  const { from, to } = H.around(chords, i), put = Math.abs(at - from) < SAME ? from : Math.abs(at - to) < SAME ? to : at, a = left(put - from), b = to - put;
  if (a < 0 || b < 0 || a > 0 && a < LEAST - SAME || b > 0 && b < LEAST - SAME || !a && chords.length < 2 || a > 256 || Number.isFinite(b) && b > 256) return null;
  if (a && b) return chords.map((c, j) => j === i ? { ...c, beats: a } : j === i + 1 && Number.isFinite(b) ? { ...c, beats: left(b) } : c);
  const gone = a ? i + 1 : i, runs = H.pedalRuns(chords), rest = chords.map((c, j) => j === i && a ? { ...c, beats: a } : j === i + 1 && b && Number.isFinite(b) ? { ...c, beats: left(b) } : c);
  return H.withPedals(rest.filter((_, j) => j !== gone), runs.filter((_, j) => j !== gone));
};
/** chord i in two of the same, that meet at a beat of the sequence. null: there is no room for two there */
H.splitAt = (chords, i, at) => {
  const { from, line } = H.around(chords, i), a = left(at - from), b = left(line - at);
  if (a < LEAST - SAME || b < LEAST - SAME) return null;
  const runs = H.pedalRuns(chords), next = chords.slice(); next.splice(i, 1, { ...chords[i], beats: a }, { ...chords[i], beats: b }); runs.splice(i, 0, runs[i]);
  return H.withPedals(next, runs);
};
/** without chord i. fill: the one before it goes on in its time (the one after the first begins sooner), so the rest stay on their bars */
H.takeOut = (chords, i, fill) => {
  const runs = H.pedalRuns(chords), to = i ? i - 1 : 1;
  const next = chords.map((c, j) => fill && j === to ? { ...c, beats: Math.min(256, left(longOf(c) + longOf(chords[i]))) } : c);
  return H.withPedals(next.filter((_, j) => j !== i), runs.filter((_, j) => j !== i));
};
// each chord flipped by a neo-Riemannian move (P: major and minor swapped; R: to its relative), its seventh or colour
// kept where the lattice has it, its beats, inversion and pedal kept (a voicing and an added root dropped: the notes changed)
H.flip = (ch, s, mv) => { const to = H.walk(ch, s, mv); /** @type {Chord} */ const out = Object.assign({}, to, { beats: ch.beats != null ? ch.beats : 4 }); if (ch.pedal) out.pedal = Object.assign({}, ch.pedal); return out; };
// a place as a point of the cube (0..127 an axis; a wrapped axis's frame k of n at 128k/n) and back (the nearest place)
H.placePoint = at => [Math.round(128 * mod(at[0], 3) / 3), 32 * mod(at[1], 4), at[2] ? 127 : 0];
H.pointPlace = pt => [mod(Math.round(pt[0] * 3 / 128), 3), mod(Math.round(pt[1] / 32), 4), pt[2] >= 64 ? 1 : 0];
// ---- moving the frame: a key change. Everything written in the key moves by its scale degree: a note keeps its degree
// (home moved the nearest way, by at most a tritone, then the step the new mode puts that degree on), a chord written
// as a degree keeps it (and its quality, when that was the old mode's own, becomes the new mode's), a fixed root and a
// fixed bass move with home. To the fifth above: home moves; to the relative: the same seven notes, a new home; to the
// parallel: the same home, the other mode.
/** @param {number} from @param {number} to */
H.frameShift = (from, to) => { const d = mod(to - from, 12); return d > 6 ? d - 12 : d; };
H.modulateNote = (n, a, b) => {
  const sa = M.scaleSteps && a.scale ? M.scaleSteps(a.scale) : null, sb = M.scaleSteps && b.scale ? M.scaleSteps(b.scale) : null, dk = H.frameShift(a.key || 0, b.key || 0);
  if (!sa || !sb || sa.length !== sb.length) return n + dk;
  const r = mod(n - (a.key || 0), 12); let d = sa.indexOf(r);
  if (d < 0) d = sa.indexOf(mod(r - 1, 12)); // (a note between two of the scale's: the degree below it, the semitone kept)
  if (d < 0) return n + dk;
  return n + dk + (sb[d] - sa[d]);
};
// a chord's own quality from the old mode to the new: a triad or a seventh that was the old mode's on its degree becomes
// the new mode's; anything chromatic stays as written
/** @param {string} deg @param {KeyScale} s */
const seventhOn = (deg, s) => { const sc = SCALE(s), d = Math.max(0, H.DEGREES.indexOf(deg.replace(/^[b#]+/, '').toUpperCase())), iv = [2, 4, 6].map(k => mod(sc[(d + k) % 7] - sc[d], 12)).join(',');
  return /** @type {Record<string, string>} */ ({ '4,7,11': 'MAJ7', '4,7,10': '7', '3,7,10': 'M7', '3,6,10': 'M7B5', '3,6,9': 'M7B5', '4,8,11': 'MAJ7' })[iv] || ''; };
H.modulateChord = (ch, a, b) => {
  const out = Object.assign({}, ch), dk = H.frameShift(a.key || 0, b.key || 0), names = H.rootNames(b);
  if (ch.root) out.root = names[mod(H.rootPc(ch, a) + dk, 12)] + marks(ch.root);
  if (ch.bass) out.bass = names[mod(H.rootPc({ root: ch.bass }, a) + dk, 12)] + marks(ch.bass);
  if (ch.pedal && ch.pedal.note) out.pedal = Object.assign({}, ch.pedal, { note: names[mod(H.rootPc({ root: ch.pedal.note }, a) + dk, 12)] });
  if (ch.deg && !/^[b#]/.test(ch.deg)) {
    const q = qualityOf(ch), dA = H.diatonic(ch.deg, a), dB = H.diatonic(ch.deg, b), sA = seventhOn(ch.deg, a), sB = seventhOn(ch.deg, b);
    if (q === dA && dB !== dA) out.q = dB; else if (sA && q === sA && sB && sB !== sA) out.q = sB;
    else if (!ch.q) out.q = q; // (a quality said by the numeral's case is written out, so the case cannot mislead)
  }
  return out;
};
// the frame a named move goes to: UP and DOWN a fifth, RELATIVE (the same notes, the place an R flip from home, in the
// mode those notes make from there), PARALLEL (the same home, major for a minor mode, minor for a major one)
H.frameMove = (s, mv) => {
  const key = s.key || 0, scale = s.scale || 'MAJOR', sc = (M.scaleSteps && M.scaleSteps(scale)) || [0, 2, 4, 5, 7, 9, 11], minor = sc.includes(3) && !sc.includes(4);
  if (mv === 'UP') return { key: mod(key + 7, 12), scale };
  if (mv === 'DOWN') return { key: mod(key + 5, 12), scale };
  if (mv === 'PARALLEL') return { key, scale: minor ? 'MAJOR' : 'MINOR' };
  if (mv === 'RELATIVE') {
    const home = mod(key + (minor ? 3 : 9), 12), pcs = sc.map(v => mod(v + key - home, 12)).sort((p, q) => p - q);
    const same = Object.keys(M.SCALES || {}).find(n => { const t = /** @type {Record<string, number[]>} */ (M.SCALES)[n]; return t.length === pcs.length && t.every((v, i) => v === pcs[i]); });
    return { key: home, scale: same || (minor ? 'MAJOR' : 'MINOR') };
  }
  return { key, scale };
};
root.S88Chords = H;
if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
