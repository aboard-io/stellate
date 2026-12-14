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
H.intervals = q => (q != null && IV[q]) || IV.MAJ;
/** @type {Record<string,string>} */
const qualities = { MAJ:'major', MIN:'minor', DIM:'diminished', AUG:'augmented', '7':'dominant 7th',
  M7:'minor 7th', MAJ7:'major 7th', M7B5:'half-diminished 7th', DIM7:'diminished 7th',
  SUS2:'suspended 2nd', SUS4:'suspended 4th', '6':'major 6th', M6:'minor 6th',
  '9':'dominant 9th', ADD9:'add 9', MIN9:'minor 9th', '11':'dominant 11th',
  '13':'dominant 13th', '5':'power chord' };
H.qualityName = q => qualities[q] || q;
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
  const key=s.key??0, scale=s.scale || 'MAJOR', intervals=M.SCALES?.[scale] || majorSteps;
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
const SCALE = s => { const sc = M.SCALES && M.SCALES[String(s.scale)]; return sc && sc.length === 7 ? sc : [0, 2, 4, 5, 7, 9, 11]; };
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
  if (current) names[H.rootPc({root:current},s)]=current;
  return names;
};
H.noteName=(n,s,spelling)=>{
  const name=spelling || signatureNames(s)[((n%12)+12)%12];
  const octave=Math.floor(n/12)-1+(name==='Cb'?1:name==='B#'?-1:0);
  return name+octave;
};
// A chord button must promise only pitches the selected scale contains.
// Roman degrees in the engine use major for non-seven-note scales, so
// look up the actual collection and keep the chosen root explicit.
const triadTypes=['MAJ','MIN','DIM','AUG'];
/** @param {number[]} scale @param {number} step @param {string} q */
const fitsScale=(scale,step,q)=>(M.CHORD_TONES?.[q] || H.intervals(q)).every(n=>scale.includes((step+n)%12));
H.scaleTriads = s => {
  const key=s.key??0, steps=M.SCALES?.[s.scale||'MAJOR'];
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
  if (!M.SCALES || !M.chordOf) return [];
  const scale=M.SCALES[s.scale], step=((root-s.key)%12+12)%12;
  if (kind==='NOTE' || kind==='POWER' || kind==='OCTAVE') return M.chordOf(root,s,kind);
  if (!scale.includes(step)) return [];
  if (scale.length===7) return M.chordOf(root,s,kind);
  const types=kind==='SEVENTH'?['MAJ7','M7','7','M7B5']:kind==='SUS'?['SUS4']:triadTypes;
  const q=types.find(q=>fitsScale(scale,step,q));
  if (!q) return [];
  const tones=M.CHORD_TONES?.[q] || H.intervals(q);
  return (kind==='OPEN'?[0,tones[2],tones[1]+12]:tones).map(offset=>root+offset);
};
H.name = (ch, s) => { const r = ch.root ? ch.root : (ch.deg || 'I'), q = ch.q || 'MAJ'; const qs = /** @type {Record<string, string>} */ ({ MAJ: '', MIN: 'm', M7: 'm7', M7B5: 'm7b5', MAJ7: 'maj7', DIM: 'dim', AUG: '+', M6: 'm6', MIN9: 'm9', ADD9: 'add9' })[q]; return r + (qs != null ? qs : q.toLowerCase()) + (ch.inv ? ' /' + ch.inv : '') + (ch.bass ? '/' + ch.bass : ''); };
// the notes of a chord (MIDI), near `near` (the middle of the last chord), voice-led: each tone the octave closest
H.spell = (ch, s, near = 60) => {
  if (M.spellChord) try { const r = M.spellChord(ch, s, near); if (Array.isArray(r)) return r; } catch (e) { /* ours */ }
  const r = H.rootPc(ch, s), iv = H.intervals(ch.q).slice();
  for (let k = 0; k < (/** @type {number} */ (ch.inv) | 0) && k < iv.length - 1; ++k) iv.push(/** @type {number} */ (iv.shift()) + 12); // (inv | 0: none is 0)
  let notes = iv.map(i => r + i), mid = notes.reduce((a, b) => a + b, 0) / notes.length;
  const shift = Math.round((near - mid) / 12) * 12; notes = notes.map(n => n + shift);
  if (ch.bass) { const b = H.rootPc({root:ch.bass},s); if (b >= 0) { let bn = Math.min(...notes) - 1; while (bn % 12 !== b) bn--; notes.unshift(bn); } }
  return notes.sort((a, b) => a - b);
};
H.voiceLead = (chords, s) => { let near = 60; return chords.map(ch => { const n = H.spell(ch, s, near); near = n.reduce((a, b) => a + b, 0) / n.length; return n; }); };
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
  if (M.suggestChords) try { const r = M.suggestChords(ch, s, genre); if (Array.isArray(r) && r.length) return r; } catch (e) { /* ours */ }
  const d = ch && ch.deg ? String(ch.deg).replace(/^[b#]/, '').toUpperCase() : 'I';
  return (NEXT[d] || NEXT.I).map(x => ({ deg: x, q: H.diatonic(x, s), inv: 0, beats: (ch && ch.beats) || 4 }));
};
/** @param {string} name @param {string} text @returns {ChordLibEntry} */
const L = (name, text, bars = 1) => ({ name, text, bars });
H.LIBRARY = (M.CHORD_LIBRARY && M.CHORD_LIBRARY.length ? M.CHORD_LIBRARY : null) || [
  L('POP: I V VI IV', 'I V vi IV'), L('JAZZ: II V I', 'ii7 V7 Imaj7 Imaj7'), L('DOO-WOP: I VI IV V', 'I vi IV V'), L('12-BAR BLUES', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'),
  L('ANDALUSIAN', 'i VII VI V'), L('AEOLIAN: I VI III VII', 'i VI III VII'), L('CANON', 'I V vi iii IV I IV V'), L('MINOR LAMENT', 'i VII VI V'),
  L('DORIAN VAMP', 'i IV', 2), L('ROYAL ROAD', 'IV V iii vi'), L('MODAL DRONE', 'i', 4), L('TRANCE: I VI III VII', 'i VI III VII', 2)];
root.S88Chords = H;
if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
