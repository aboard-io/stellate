// STELLATE 88 core: CHORDS (spec 48). The song's chord sequences and tunings, and every command that edits them, with
// the logic under them: no drawing. Any surface runs the same commands by name (C.describe, C.act). What the pages share
// is on window.S88App (A).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, H = window.S88Chords, D = window.S88D, L = window.S88L;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);

// ======================================================================= helpers
// the song's chord sequences (the schema fills them in)
const PS = (/** @type {Song} */ s) => s.progs;
const progIdx = (/** @type {Song} */ s, /** @type {string | null | undefined} */ id) => Math.max(0, PS(s).findIndex(x => x.id === id));
A.progOfScene = (s, sc) => PS(s)[progIdx(s, sc && sc.prog)] || PS(s)[0];
// Share pitch spelling, membership and command order across both displays
// and the studio. A slash bass can be outside even when the triad fits.
A.chordFit=(s,ch)=>{
  const key={key:s.key??0,scale:s.scale||'MAJOR'};
  const pc=M.chordPcs(ch,key.key,key.scale), names=H.rootNames(key);
  const root=ch.root && !ch.tr?ch.root:pc && names[pc.root];
  const tones=root?M.chordKeys({root,q:pc?.q},s):[];
  const outside=tones.filter(t=>!M.inScale(t.pc,key)).map(t=>t.name);
  if (ch.bass && pc && !M.inScale(pc.bass,key) && !tones.some(t=>t.pc===pc.bass))
    outside.push(ch.tr?names[pc.bass]:ch.bass);
  const scale=names[key.key]+' '+(M.SCALE_NAMES.includes(key.scale)?key.scale:S88Scale.name(key.scale));
  const detail=outside.length?outside.join(', ')+' outside '+scale:'All notes in '+scale;
  return {tones,notes:tones.map(t=>t.name).join(' '),outside,scale,detail};
};
A.chordVoicing=(s,ch,tones)=>H.spell(ch,s,60).map(n=>
  H.noteName(n,s,tones.find(t=>t.pc===n%12)?.name));
// Keep quality indices stable for SPL, wheel editing and saved commands.
const qualities = (/** @type {ChordLike | undefined} */ ch) => ch?.q && !H.QUALS.includes(ch.q) ? [...H.QUALS, ch.q] : H.QUALS;
A.chordQualities=(s,ch)=>qualities(ch).map(label=>{
  const {notes,outside,scale}=A.chordFit(s,{...ch,q:label});
  const name=H.qualityName(label), group=outside.length?'OUTSIDE '+scale:'IN '+scale;
  const tip=name+', '+notes+', '+(outside.length?outside.join(', ')+' outside '+scale:'in '+scale);
  return {label,name,hint:notes,group,tip,firstGroup:!outside.length,outside:!!outside.length};
});
A.chordPalette=s=>{
  const triads=H.scaleTriads(s), roots=H.rootNames(s).map(root=>({root,q:'MAJ'}));
  return [...triads,...roots].map(({root,q},i)=>{
    const chord={root,q,inv:0,beats:4}, hint=A.chordFit(s,chord).notes;
    return {inKey:i<triads.length,label:root+' '+q,hint,tip:root+' '+H.qualityName(q)+', '+hint,chord};
  });
};
A.chordAddItems=(s,p,i)=>{
  const items=/** @type {ReturnType<S88AppApi['chordAddItems']>} */ ([]);
  const seen=new Set();
  let last;
  for (const {inKey,label,hint,tip,chord} of A.chordPalette(s)) {
    if (seen.has(label)) continue;
    seen.add(label);
    if (last!==inKey) {
      items.push({head:inKey?'IN '+H.rootNames(s)[s.key??0]+' '+(s.scale||'MAJOR'):'MORE MAJOR CHORDS'});
      last=inKey;
    }
    items.push({label,hint,tip,cmd:'chord.add',args:{p,i,chord}});
  }
  return items;
};
A.playingChord = p => {
  if (A.chordLoop.p() === p) return A.chordLoop.at();
  const st = M.status, i = st?.chordIndex ?? -1;
  return A.playing() && st?.chordProg === p && M.song.progs[p]?.chords[i] ? i : -1;
};
const CP = (/** @type {number} */ p, /** @type {number | null} */ i = null) => ['progs', p, 'chords'].concat(i == null ? [] : [i]);
// the one-line chord track the engine reads today follows the first sequence
const sync = (/** @type {Song} */ s0, /** @type {Op[]} */ ops) => { const s = O.applyAll(s0, ops), first = PS(s)[0]; if (!first) return ops; const text = H.toText(first.chords), bars = clamp(Math.round(((first.chords[0] || {}).beats || 8) / 4), 1, 16);
  return s.prog && s.prog.text === text && s.prog.bars === bars ? ops : ops.concat([O.set(['prog'], { text, bars })]); };
// the harmony cube's words: a move's name, a key move's, a place given bare ([x, y, z]) or as a map, what is wrong with a path
/** @type {Record<string, string>} */
const WALKS = { P: 'PARALLEL', L: 'LEADING TONE', R: 'RELATIVE', UP: 'A FIFTH UP', DOWN: 'A FIFTH DOWN' };
/** @type {Record<string, string>} */
const KEY_MOVES = { UP: 'A FIFTH UP', DOWN: 'A FIFTH DOWN', RELATIVE: 'TO THE RELATIVE', PARALLEL: 'TO THE PARALLEL' };
/** a kind of chord as it is said, by symbol, short name or notes @param {any} q */
const kindIn = q => { if (typeof q !== 'string') return null; const said = /^0 /.test(q) ? null : H.parseKind(q), t = said ? null : M.chordTones(q); return said || t && H.kindOf(t); }; // (as a musician writes it first: M7 is a major seventh, though the song's own short name for a minor one)
const frameTo = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => a.move ? H.frameMove(s, a.move) : { key: a.key != null ? clamp(a.key | 0, 0, 11) : s.key || 0, scale: a.scale || s.scale || 'MAJOR' };
const placeOf = (/** @type {any} */ e) => /** @type {HarmonyPlace} */ (Array.isArray(e) ? { at: e, beats: 4 } : e);
const pathProblem = (/** @type {any} */ path) => !Array.isArray(path) || !path.length ? 'A path is a list of places' : path.length > 512 ? 'A sequence holds 512 chords at most'
  : path.some(e => { const at = Array.isArray(e) ? e : e && e.at; return !Array.isArray(at) || at.length !== 3 || at.some(v => typeof v !== 'number' || !Number.isFinite(v)); }) ? 'Each place is [x, y, z] (or {at: [x, y, z], beats ...})'
  : path.some(e => !Array.isArray(e) && e.q != null && !H.OFF_LATTICE.includes(e.q) && (H.QUALS.includes(e.q) || !M.chordTones(e.q))) ? 'A quality kept on a place is one off the lattice: ' + H.OFF_LATTICE.join(', ') : '';
let wanders = 0; // (WANDER again: another walk)
const okChord = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!(PS(c.s)[a.p] && PS(c.s)[a.p].chords[a.i]);
C.need('chords.chord', okChord, 'a chord of a sequence (p, i)');
const chordArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ps = PS(c.s).map((x, p) => x.chords.length ? p : -1).filter(p => p >= 0); if (!ps.length) return null; const p = ps[rnd(r, ps.length)]; return { p, i: rnd(r, PS(c.s)[p].chords.length) }; };
const progArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ p: rnd(r, PS(c.s).length) });
const newProgId = (/** @type {Song} */ s) => { const used = new Set(PS(s).map(x => x.id)); let n = PS(s).length + 1; while (used.has('p' + n)) n++; return 'p' + n; };
A.copyProg = (s, p) => {
  const copy = O.clone(PS(s)[p]);
  copy.id = newProgId(s);
  const names = new Set(PS(s).map(x => x.name));
  const base = (copy.name || 'CHORDS').slice(0, 21);
  let n = 2;
  while (names.has(base + ' ' + n)) n++;
  copy.name = base + ' ' + n;
  return copy;
};
// the library: the song's own genres first (each its changes as the composer plays them and its style's idioms, in
// the song's key and scale: S88.band.chordLibrary), then the general one. A row
// is a caption ({head}) or a sequence ({name, text, bars, chords?})
/** @type {{ s: Song | null, at: number, rows: ChordLibRow[] }} */
let libMemo = { s: null, at: -1, rows: [] };
A.chordLib = s => {
  const at = clamp(U.arrange.at | 0, 0, Math.max(0, s.sections.length - 1));
  if (libMemo.s === s && libMemo.at === at) return libMemo.rows;
  /** @type {ReturnType<BandApi['chordLibrary']>} */
  let groups = [];
  try { groups = M.band && typeof M.band.chordLibrary === 'function' && s.band ? M.band.chordLibrary(/** @type {BandSong} */ (s), at) : []; } catch (e) { groups = []; }
  /** @type {ChordLibRow[]} */
  const rows = [];
  groups.forEach(g => { if (!g.items.length) return; rows.push({ head: g.genre, tip: 'For ' + g.genre + ': its own changes, then what ' + (g.style || 'its style').toLowerCase() + ' players reach for' }); g.items.forEach(x => rows.push(x)); });
  if (rows.length) rows.push({ head: 'GENERAL', tip: 'The general library' });
  H.LIBRARY.forEach(x => rows.push(x));
  libMemo = { s, at, rows };
  return rows;
};
const libAt = (/** @type {Song} */ s, /** @type {number} */ i) => { const x = A.chordLib(s)[i]; return x && !x.head ? /** @type {ChordLibSeq} */ (x) : null; };
// A mono voice retargets the same oscillator on each note. Prefer the
// selected polyphonic track, then another audible polyphonic track.
let releaseChord = /** @type {null | (()=>void)} */ (null);
const hear = (/** @type {ChordLike} */ ch, /** @type {Song} */ s) => A.hearNotes(H.spell(ch,s,60), s);
/** chord I of a sequence, as it lies after the others there */
const hearIn = (/** @type {ChordLike[]} */ chs, /** @type {number} */ i, /** @type {Song} */ s) => { const v = H.voiced(chs, s)[i]; if (v && v.notes.length) A.hearNotes(v.notes, s); };
/** the chords that chord.hear plays from: those it is given, or the song's @param {CommandCtx} c @param {CommandArgs} a @returns {ChordLike[]} */
const heardOf = (c, a) => a.chords || PS(c.s)[a.p ?? U.chords.p]?.chords || [];
/** the second chord of a move, on its way @type {ReturnType<typeof setTimeout> | undefined} */ let thenChord;
// notes heard for a moment on the track chosen (or the first that sounds): a chord edited, a note on VOICES pressed
A.hearNotes = (notes, s) => {
  const audible=(/** @type {Track} */ tr)=>(tr.level??80)>0 && !A.trackListen(s,tr).silent &&
    !s.buses?.[(tr.out||0)-1]?.mute;
  const poly=(/** @type {Track} */ tr)=>tr.mode===0 && audible(tr);
  const selected=s.tracks[U.track];
  let t=selected && poly(selected)?U.track:s.tracks.findIndex(poly);
  if (t<0) t=s.tracks.findIndex(tr=>(tr.mode===1 || tr.mode===2) && audible(tr));
  releaseChord?.();
  if (t<0 || !M.noteOn) return;
  const ns=s.tracks[t].mode===0?notes:notes.slice(0,1);
  ns.forEach(n=>M.noteOn(t,n,90));
  const release=()=>{
    clearTimeout(timer);
    releaseChord=null;
    ns.forEach(n=>M.noteOff(t,n));
  };
  const timer=setTimeout(release,500);
  releaseChord=release;
};
// who follows the chords: said when one changes, so it is clear what moved
A.followers = s => { const n = s.tracks.filter(t => t.mode !== 3 && A.followOf(t) !== 'OFF').map(t => t.name); return n.length > 3 ? n.length + ' TRACKS FOLLOW THE NEW CHORD' : n.length ? (n.length > 1 ? n.slice(0, -1).join(', ') + ' AND ' + n[n.length - 1] : n[0]) + (n.length > 1 ? ' FOLLOW' : ' FOLLOWS') + ' THE NEW CHORD' : 'NO TRACK FOLLOWS THE CHORDS'; };
// a chord put in the place of another, heard as it is voiced there
const putChord = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {Chord} */ ch) => { const chs = PS(c.s)[a.p].chords.slice(); if (O.equal(chs[a.i], ch)) return []; chs[a.i] = ch;
  const v = H.voiced(chs, c.s)[a.i]; A.hearNotes(v && v.notes && v.notes.length ? v.notes : H.spell(ch, c.s, 60), c.s); return sync(c.s, [O.set(CP(a.p, a.i), ch)]); };
const setChord = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {Partial<Record<keyof Chord, string | number>>} */ fields) => { const ch = /** @type {Chord & Record<string, unknown>} */ (Object.assign({}, PS(c.s)[a.p].chords[a.i], fields)); Object.keys(ch).forEach(k => { if (ch[k] === '' || ch[k] == null) delete ch[k]; }); return putChord(c, a, ch); };

// ---- tunings (2b.4): the choices a picker shows (the built-ins, then an imported one), and which one is on
A.tuningOpts = (t, first) => (first ? [first] : []).concat(D.TUNINGS.slice(first ? 1 : 0).map((b, i) => !first && i === 0 && M.mts ? { label: 'MTS-ESP: ' + M.mts, tip: 'The DAW\'s tuning, from MTS-ESP' } : { label: b.name, tip: b.tip }), t && D.tuningIndex(t) < 0 ? [{ label: t.name, tip: 'Imported from a Scala file' }] : []);
A.tuningAt = t => !t ? 0 : D.tuningIndex(t) > 0 ? D.tuningIndex(t) : D.TUNINGS.length; // (an imported one: after the built-ins)
/** @type {(i: number) => Tuning | null} */
const tuningOf = i => i > 0 && i < D.TUNINGS.length ? JSON.parse(JSON.stringify(D.TUNINGS[i].t)) : null;

/** a tuning as a Scala file's text @param {Tuning | null | undefined} t */
A.scalaText = t => {
  const name = (t && t.name) ? String(t.name) : 'EQUAL';
  const scale = (t && Array.isArray(t.scale) && t.scale.length)
    ? t.scale
    : [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200];
  const lines = [
    '! ' + name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '.scl',
    '!',
    name,
    ' ' + scale.length,
    '!',
  ];
  for (const c of scale) lines.push(' ' + Number(c).toFixed(3));
  return lines.join('\n');
};
A.importTuning = async where => {
  const song=M.song, track=U.track, local=where==='track';
  const current=local ? song.tracks[track]?.tuning || song.tuning : song.tuning;
  const active=()=>M.song===song && (!local || U.track===track);
  const file=await L.api('importFile',['scl','kbm']);
  if (!file?.base64 || !active()) return null;
  const format=/\.kbm$/i.test(file.name || '') ? 'kbm' : 'scl';
  if (format==='kbm' && !current) { Host.say('Open a scale (.scl) before its keyboard map.'); return null; }
  const result=await L.api('scala',{format,text:atob(file.base64),tuning:current,key:song.key});
  if (!active()) return null;
  if (!result?.tuning) {
    Host.say(String(result?.problem || 'Could not open the tuning.').slice(0,160));
    return null;
  }
  const t=/** @type {Tuning} */ (result.tuning);
  t.name=(t.name.trim() || file.name || 'Scala').replace(/\.scl$/i,'').toUpperCase().slice(0,24);
  const ref=t.ref ?? t.root ?? 60, hz=t.hz ?? 440*Math.pow(2,(result.notes[ref]-69)/12);
  const range=M.noteName(t.first ?? 0)+' to '+M.noteName(t.last ?? 127);
  const target=local ? song.tracks[track].name : 'the song';
  Host.confirm({title:format==='kbm'?'KEYBOARD MAP':'SCALA SCALE',ok:'APPLY',
    text:t.name+' · '+t.scale.length+' steps. '+M.noteName(ref)+' = '+Number(hz.toFixed(3))+' Hz. Tune '+range+' on '+target+'?'},()=>{
    if (active()) C.exec('tuning.set',{where,t});
  });
  return null;
};

// ======================================================================= LOOP: a sequence heard round and round
// prog.loop plays sequence p over and over on a plain keys sound of its own (a few sine partials, streamed as the
// preview is: L.streamTest), so nothing of the song, the transport or the undo history changes. The tempo is the
// song's, read as it goes; a chord edited is heard the next time it comes round (the sequence is followed by its id,
// so an edit, or a sequence moved in the list, does not end it). STOP, Escape, another page, another sequence's LOOP,
// the sequence deleted or another song ends it. A.playingChord reads its chord, so every drawing lights it.
/** @type {{ on: boolean, p: number, id: string, gen: number, audio: boolean, t0: number, b0: number, bpm: number }} */
const LOOP = { on: false, p: -1, id: '', gen: 0, audio: false, t0: 0, b0: 0, bpm: 120 };
// the sequence looping, found by its id (LOOP.p kept up to date), or null: it is gone
const loopProg = () => { const s = M.song; if (!LOOP.on || !s) return null; const i = PS(s).findIndex(q => q.id === LOOP.id);
  if (i < 0) return null; LOOP.p = i; return PS(s)[i]; };
// another song (opened, new, built, or a whole song put back by undo) ends it
window.S88Doc.listeners.push((/** @type {string} */ why, /** @type {Op[]} */ ops) => { if (LOOP.on && (why === 'load' || (ops || []).some(op => op.path && !op.path.length))) A.chordLoop.stop(); });
const LOOP_RATE = 32000;
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** @param {ChordLike[]} chs */
const seqBeats = chs => chs.reduce((a, c) => a + Math.max(0.25, +(c.beats || 4)), 0);
// the chord at beat b of the sequence going round, and the beat (counted from the start) it ends on
/** @param {ChordLike[]} chs @param {number} b */
const slotAt = (chs, b) => { const T = seqBeats(chs); if (!T || !chs.length) return { i: -1, end: b + 1 };
  let x = ((b % T) + T) % T; const lap = b - x;
  for (let i = 0, at = 0; i < chs.length; i++) { const l = Math.max(0.25, +(chs[i].beats || 4)); if (x < l) return { i, end: lap + at + l }; x -= l; at += l; }
  return { i: chs.length - 1, end: lap + T }; };
// the loop's clock: beats since it started at the song's tempo (a tempo change starts a new stretch at the beat reached)
const loopBeats = () => { const bpm = (M.song && M.song.bpm) || 120, t = nowMs();
  if (bpm !== LOOP.bpm) { LOOP.b0 += (t - LOOP.t0) * LOOP.bpm / 60000; LOOP.t0 = t; LOOP.bpm = bpm; }
  return LOOP.b0 + (t - LOOP.t0) * bpm / 60000; };
// the keys: three partials, a quick strike that settles and fades, a short release when the chord changes
/** @typedef {{ n: number, w: number, ph: number, t: number, rel: number, lv: number, v: number }} KeysVoice */
const keysSound = (/** @type {number} */ id) => {
  let beat = 0, end = -1, /** @type {KeysVoice[]} */ voices = [], pedalFrom = -2;
  const strike = (/** @type {number} */ n, /** @type {number} */ v) => ({ n, w: 2 * Math.PI * 440 * Math.pow(2, ((window.S88TuningLine.pitchOf(M.song, null, n) ?? n) - 69) / 12) / LOOP_RATE, ph: 0, t: 0, rel: -1, lv: 0, v });
  return (/** @type {number} */ size) => {
    if (id !== LOOP.gen || !LOOP.on) return null;
    const s = /** @type {Song} */ (M.song), pr = loopProg();
    if (!pr || !pr.chords.length) { A.chordLoop.stop(); return null; }
    const chs = pr.chords, per = (s.bpm || 120) / 60 / LOOP_RATE, L2 = new Float32Array(size);
    for (let k = 0; k < size; k++, beat += per) {
      if (beat >= end) { // the next chord: what sounds now lets go, but a pedal held on
        const at = slotAt(chs, beat), v = H.voiced(chs, s)[at.i]; end = at.end;
        const keep = v.pedal != null && v.pedalFrom === pedalFrom ? v.pedal : -1;
        for (const x of voices) if (x.rel < 0 && x.n !== keep) x.rel = x.t;
        voices = voices.filter(x => x.rel < 0 || x.lv > 1e-4);
        for (const n of v.notes) if (n !== keep) voices.push(strike(n, n === v.pedal || n === v.bass ? 0.8 : 1));
        pedalFrom = v.pedal != null ? v.pedalFrom : -2;
      }
      let sum = 0;
      for (const x of voices) {
        const sec = x.t / LOOP_RATE, env = Math.min(1, sec / 0.005) * (0.35 + 0.65 * Math.exp(-sec / 0.45)) * Math.exp(-sec / 6);
        x.lv = x.rel < 0 ? env : x.lv * 0.9985;
        sum += x.lv * x.v * (Math.sin(x.ph) + 0.3 * Math.sin(2 * x.ph) + 0.12 * Math.exp(-sec / 0.25) * Math.sin(3 * x.ph));
        x.ph += x.w; if (x.ph > 2 * Math.PI) x.ph -= 2 * Math.PI; x.t++;
      }
      L2[k] = Math.tanh(sum * 0.12);
    }
    return [L2, L2];
  };
};
A.chordLoop = {
  start(p) {
    if (!M.song || !PS(M.song)[p] || !PS(M.song)[p].chords.length) return false;
    LOOP.gen++; Object.assign(LOOP, { on: true, p, id: PS(M.song)[p].id, t0: nowMs(), b0: 0, bpm: M.bpmIn(M.song.bpm) });
    LOOP.audio = !!(L.streamTest && L.streamTest(keysSound(LOOP.gen), LOOP_RATE));
    return true;
  },
  stop() { const was = LOOP.on; LOOP.on = false; LOOP.p = -1; LOOP.id = ''; LOOP.gen++; return was; },
  on() { if (LOOP.on && !loopProg()) A.chordLoop.stop(); return LOOP.on; }, // (the sequence gone: it ends)
  p: () => (LOOP.on && loopProg() ? LOOP.p : -1),
  at() { const pr = loopProg(); if (!pr || !pr.chords.length) return -1; return slotAt(pr.chords, loopBeats()).i; },
};

// ======================================================================= the sequence's own words
/** @param {Song} s @param {number} p @returns {string[]} the scenes that play sequence p (a scene with none plays the first) */
A.progScenes = (s, p) => { const id = PS(s)[p] && PS(s)[p].id; return s.scenes.filter(sc => (sc.prog || PS(s)[0].id) === id).map(sc => String(sc.name || '')); };
// where ADD TO ARRANGEMENT can give it: each scene (by name, the sections that place it, whether it plays p now)
A.progTargets = (s, p) => s.scenes.map((sc, k) => ({ k, name: String(sc.name || ''), sections: s.sections.filter(x => x.scene === sc.id).length, on: progIdx(s, sc.prog) === p }));
// the pitched tracks and how they follow: the WHO FOLLOWS row
A.followCount = s => { const pitched = s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0), off = A.unfollowing(s); return { pitched, off, following: pitched.length - off.length }; };
// every scale and mode the song can be in, in the machine's order, the one it is in lit
A.scaleList = s => M.SCALE_NAMES.map((name, i) => { const steps = M.SCALES[name], names = H.rootNames({ key: s.key || 0, scale: name });
  const notes = steps.map(st => names[((s.key || 0) + st) % 12]).join(' ');
  return { i, name, steps: steps.slice(), notes, on: (s.scale || 'MAJOR') === name, mode: steps.length === 7, tip: names[s.key || 0] + ' ' + name + ': ' + notes }; });
// the sequence as an SPL program that makes it again (use "songs": progression)
A.progScript = (s, p) => {
  const pr = PS(s)[p]; if (!pr) return '';
  const q = (/** @type {string} */ x) => JSON.stringify(x);
  const one = (/** @type {Chord} */ ch) => { const f = [ch.root ? 'root: ' + q(ch.root) : 'deg: ' + q(ch.deg || 'I'), 'q: ' + q(ch.q || 'MAJ'), 'beats: ' + (ch.beats || 4)];
    if (ch.inv) f.push('inv: ' + ch.inv); if (ch.bass) f.push('bass: ' + q(ch.bass)); if (ch.addBass) f.push('add_bass: 1');
    if (ch.pedal) f.push('pedal: ' + q(ch.pedal.note), 'span: ' + (ch.pedal.span || 1)); if (ch.voicing) f.push('voicing: [' + ch.voicing.join(', ') + ']');
    return '{' + f.join(', ') + '}'; };
  return '# ' + (pr.name || 'CHORDS') + ', in ' + M.NOTE_NAMES[s.key || 0] + ' ' + (s.scale || 'MAJOR') + '\nuse "songs"\nprogression(' + q(pr.name || 'CHORDS') + ', [\n  ' + pr.chords.map(one).join(',\n  ') + '\n])\n';
};
// a pedal kept where it sounds when chords come and go: the note under each chord read first, then written again
/** @param {Chord[]} chs @param {(chords: Chord[], runs: (string | null)[]) => [Chord[], (string | null)[]]} f */
const keepPedals = (chs, f) => { const [c2, r2] = f(chs.slice(), H.pedalRuns(chs)); return H.withPedals(c2, r2); };
const hasPedal = (/** @type {Chord[]} */ chs) => chs.some(ch => !!ch.pedal);
// a whole sequence rewritten: one op, the chord chosen kept in range
const setProg = (/** @type {CommandCtx} */ c, /** @type {number} */ p, /** @type {Chord[]} */ chords) => { U.chords.sel = Math.min(U.chords.sel, chords.length - 1); return sync(c.s, [O.set(CP(p), chords)]); };
/** the sequence that is meant: this one, or the one that the part in front plays @param {Song} s @param {number} [p] */
const progAt = (s, p) => { if (p != null) return p; const k = Math.min(U.arrange?.at || 0, s.sections.length - 1), id = E.sceneOf(s, k)?.prog; return Math.max(0, PS(s).findIndex(x => x.id === id)); };
/** a typed line, read in the song's own bars @param {Song} s @param {CommandArgs} a */
const lineOf = (s, a) => (PS(s)[progAt(s, a.p)] || !PS(s).length ? H.read(String(a.text ?? ''), s, { bar: window.S88Piece.metre(s).bar / 4 }) : null);
/** the part of the song that is called so: Verse, or V, or Verse 2 @param {Song} s @param {string} name */
const partNamed = (s, name) => { const say = (/** @type {string} */ x) => x.trim().toLowerCase(), to = /** @type {Record<string, string>} */ ({ v: 'verse', c: 'chorus', b: 'bridge', i: 'intro', o: 'outro' })[say(name)] || say(name); return s.scenes.findIndex(x => say(x.name || '') === to); };
/** a line with named parts, each written for its own part of the song @param {Song} s0 @param {ReturnType<typeof H.read>} r @returns {Op[]} */
const writeParts = (s0, r) => {
  let s = s0; const ops = /** @type {Op[]} */ ([]), put = (/** @type {Op[]} */ l) => { ops.push(...l); s = O.applyAll(s, l); };
  for (const x of r.parts || []) {
    const k = partNamed(s, x.name), scene = s.scenes[k], p = PS(s).findIndex(q => q.id === scene.prog), chords = r.chords.slice(x.from, x.to); if (!chords.length) continue;
    // (chords that no other part plays are written over. Shared ones stay as they are for the others)
    if (p >= 0 && s.scenes.every((q, i) => i === k || q.prog !== scene.prog && !(p === 0 && !PS(s).some(y => y.id === q.prog)))) put([O.set(CP(p), H.keep(chords, PS(s)[p].chords, s))]);
    else { const id = newProgId(s); put([O.insert(['progs'], PS(s).length, { id, name: String(x.name).slice(0, 24), chords }), O.set(['scenes', k, 'prog'], id)]); }
  }
  return ops;
};
/** why a line cannot be written, or nothing @param {Song} s @param {CommandArgs} a */
const lineWrong = (s, a) => {
  const r = lineOf(s, a); if (!r) return 'No such sequence';
  if (r.error || !r.chords.length) return r.error || 'Type some chords, for example C Am F G.';
  const none = (r.parts || []).find(x => partNamed(s, x.name) < 0); if (none) return `The song has no part called ${none.name}. It has ${[...new Set(s.scenes.map(x => x.name).filter(Boolean))].slice(0, 8).join(', ')}.`;
  if (r.parts?.[0]?.from) return 'Give the first chords a name too, or take the names out.';
  return PS(s).length + (r.parts?.length || 0) > 64 ? 'A song can have up to 64 chord sequences.' : '';
};
/** what goes with chords that were just written: to hear them, and a smoother way from one to the next if there is one
 * @param {Song} s @param {number} p */
const after = (s, p) => {
  const l = PS(s)[p]?.chords || [], far = (/** @type {Chord[]} */ x) => H.voiced(x, s).map(v => v.notes[0]).reduce((v, n, i, all) => (i ? v + Math.abs(n - all[i - 1]) : 0), 0);
  const leaps = H.voiced(l, s).some((v, i, all) => i && Math.abs(v.notes[0] - all[i - 1].notes[0]) > 5);
  return [{ command: 'prog.loop', args: { p }, why: 'Hear the chords round and round. The song stays as it is.' },
    ...(l.length > 2 && leaps && far(l) > 10 ? [{ command: 'prog.smooth', args: { p }, why: 'The bass jumps between these chords. Inversions can bring its notes closer.' }] : [])];
};
const progHas = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 0;
const progWhy = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => PS(c.s)[a.p] ? 'The sequence has no chords yet' : 'No such sequence';
// the inversion next to this one, D up or down (null: there is none that way). A chord with a bass or notes of its own goes from
// where its lowest note lies among them
const nextTurn = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => {
  const list = PS(s)[a.p].chords, all = window.S88ChordWhy.inversions(list, s, a.i), at = all.findIndex(v => v.on), d = a.d < 0 ? -1 : 1;
  if (at >= 0) return all[at + d] || null;
  const low = H.voiced(list, s)[a.i].tones[0];
  return (d > 0 ? all.find(v => v.low > low) : all.filter(v => v.low < low).pop()) || null;
};
/** the sequence with the line after a chord at a beat of it, or null @param {Song} s @param {CommandArgs} a */
const lineTo = (s, a) => { const l = PS(s)[a.p].chords, { from, to } = H.around(l, a.i), near = (/** @type {number} */ v) => Math.abs(a.at - v) < 0.004; return H.moveLine(l, a.i, near(from) ? from : near(to) ? to : H.beat(a.at)); };
/** and with the chord as two of the same. In its middle, on a whole beat where there is one @param {Song} s @param {CommandArgs} a */
const splitOf = (s, a) => { const l = PS(s)[a.p].chords, { from, line } = H.around(l, a.i), half = (line - from) / 2; return H.splitAt(l, a.i, a.at != null ? H.beat(a.at) : half >= 1 ? from + Math.round(half) : H.beat(from + half)); };
const shortBeat = (/** @type {number} */ v) => String(Math.round(v * 1000) / 1000);
// a chord sent whole (prog.chords, SPL): its fields checked and kept in range, null when it is not a chord
// (a note by name: Bb; and in a tuning with keys between, C^, a key of it over C, and Ev)
const NOTE = /^[A-G][#b]?[\^v]{0,6}$/;
/** @param {any} x @returns {Chord | null} */
const chordIn = x => {
  if (!x || typeof x !== 'object') return null;
  const deg = typeof x.deg === 'string' && /^[b#]?[ivIV]+$/.test(x.deg) ? x.deg : '', root = typeof x.root === 'string' && H.rootPc({ root: x.root }, { key: 0, scale: 'MAJOR' }) >= 0 && NOTE.test(x.root) ? x.root : '';
  if (!deg && !root) return null;
  /** @type {Chord} */ const ch = root ? { root, q: 'MAJ', beats: 4 } : { deg, q: 'MAJ', beats: 4 };
  ch.q = typeof x.q === 'string' && M.chordTones(x.q) ? x.q : root ? 'MAJ' : /^[b#]?[iv]/.test(deg) ? 'MIN' : 'MAJ';
  if (deg) ch.deg = deg.replace(/[iv]+/, (/** @type {string} */ m) => m.toUpperCase());
  ch.beats = clamp(H.beat(+x.beats || 4), H.LEAST, 256);
  ch.inv = clamp((x.inv | 0), 0, 11);
  if (typeof x.bass === 'string' && NOTE.test(x.bass)) ch.bass = x.bass;
  if (x.tr) ch.tr = clamp(x.tr | 0, -12, 12);
  if (x.addBass || x.add_bass) ch.addBass = 1;
  const pd = x.pedal && typeof x.pedal === 'object' ? x.pedal : typeof x.pedal === 'string' ? { note: x.pedal, span: x.span } : null;
  if (pd && typeof pd.note === 'string' && NOTE.test(pd.note)) ch.pedal = { note: pd.note, span: clamp((pd.span | 0) || 1, 1, 512) };
  if (Array.isArray(x.voicing) && x.voicing.length && x.voicing.every((/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v))) ch.voicing = x.voicing.slice(0, 12).map((/** @type {number} */ v) => clamp(Math.round(v * 1000) / 1000, -48, 48));
  return ch;
};

// ======================================================================= SETS: sequences kept across songs
// The factory's sets are the library's groups (the song's genres, then GENERAL: A.chordLib). The composer's own are
// kept with the user's library (L.saveUser('chordsets', name, {name, seqs})), as saved genres are, so every song sees
// them. A kept sequence remembers the key it was written in: it comes into a song moved to that song's key.
const SETS = 'chordsets', SET_MAX = 64, SEQ_MAX = 64;
let setsAsked = false;
/** @returns {{ name: string, seqs: { name: string, key: number, scale: string, chords: Chord[] }[] }[]} */
const userSets = () => {
  if (!setsAsked) { setsAsked = true; try { L.loadPresets(SETS); } catch (e) { /* no library: none */ } }
  return (L.user[SETS] || []).map(u => { try { const o = typeof u.json === 'string' ? JSON.parse(u.json) : u.json; return o && Array.isArray(o.seqs) ? { name: String(u.name), seqs: o.seqs.filter((/** @type {any} */ q) => q && Array.isArray(q.chords)) } : null; } catch (e) { return null; } })
    .filter(/** @returns {x is { name: string, seqs: any[] }} */ x => !!x);
};
A.chordSets = s => {
  /** @type {ReturnType<S88AppApi['chordSets']>} */
  const out = [];
  /** @type {ReturnType<S88AppApi['chordSets']>[number] | null} */
  let g = null;
  A.chordLib(s).forEach((row, lib) => {
    if (row.head) { g = { name: row.head, factory: true, tip: row.tip || '', seqs: [] }; out.push(g); return; }
    if (!g) { g = { name: 'GENERAL', factory: true, tip: 'The general library', seqs: [] }; out.push(g); }
    const q = /** @type {ChordLibSeq} */ (row);
    g.seqs.push({ name: q.name, text: q.text, lib, chords: q.genre && q.chords ? O.clone(q.chords) : H.fromText(q.text, q.bars, s) });
  });
  const to = { key: s.key || 0, scale: s.scale || 'MAJOR' };
  for (const u of userSets()) out.push({ name: u.name, factory: false, tip: 'Your set: ' + u.seqs.length + (u.seqs.length === 1 ? ' sequence' : ' sequences'),
    seqs: u.seqs.map(q => { const from = { key: (q.key | 0) % 12, scale: M.scaleSteps(q.scale) ? q.scale : 'MAJOR' }, chords = q.chords.map(ch => H.modulateChord(/** @type {Chord} */ (chordIn(ch) || { deg: 'I', q: 'MAJ', beats: 4 }), from, to));
      return { name: String(q.name || 'CHORDS'), text: H.toText(chords), lib: -1, chords }; }) });
  return out;
};
const setNamed = (/** @type {Song} */ s, /** @type {string} */ name, mine = false) => A.chordSets(s).filter(x => x.name === name && (!mine || !x.factory)).sort((a, b) => +a.factory - +b.factory)[0] || null;
const mySet = (/** @type {string} */ name) => userSets().find(x => x.name === name) || null;
const saveSet = (/** @type {string} */ name, /** @type {any[]} */ seqs) => seqs.length ? L.saveUser(SETS, name, { name, seqs }) : L.api('deletePreset', SETS, name).then(() => L.refreshUser(SETS));
let lastSet = 'MY SEQUENCES';

/** @param {Song} s @param {number} [pickup] */
function findWhy(s, pickup = 0) {
  if (M.perOctave(s) !== 12) return 'Choose a tuning with twelve keys to the octave.';
  if (pickup < 0 || pickup * 4 >= window.S88Piece.metre(s).bar || !Number.isInteger(pickup * 4)) return 'Give the pickup in quarter notes, shorter than a bar.';
  const used = new Set(s.sections.map(x => x.scene));
  const taken = new Set(s.scenes.filter(sc => used.has(sc.id)).map(sc => sc.prog || PS(s)[0]?.id));
  if (used.size + PS(s).filter(p => !taken.has(p.id)).length > 64) return 'Make room for one progression per scene in the song.';
  return s.scenes.some(sc => used.has(sc.id) && sc.pats.some((p, t) => {
    const tr = s.tracks[t];
    return tr && tr.mode !== 3 && tr.mode !== 4 && tr.patterns[p]?.notes.length;
  })) ? '' : 'Write or import pitched notes into the song first.';
}

// ======================================================================= the commands
C.defs('global', [
  { id: 'song.tuning', args: { value: 'int' }, label: 'TUNING', short: 'TUNING', noIcon: 'a choice', tip: 'The song\'s tuning: equal, just, meantone, maqam, gamelan or a Scala file',
    get: c => A.tuningAt(c.s.tuning), gen: (c, r) => ({ value: rnd(r, D.TUNINGS.length) }),
    run: (c, a) => { if (a.value >= D.TUNINGS.length) return []; const t = tuningOf(a.value); Host.say('The song is in ' + D.TUNINGS[a.value].name + (t && t.keyed ? ' on ' + M.NOTE_NAMES[c.s.key || 0] : '')); return [O.set(['tuning'], t)]; } },
  { id: 'tuning.set', whyNot: 'Select a track first', args: { t: 'obj?', where: 'str' }, label: 'A TUNING', noIcon: 'internal', when: (c, a) => a.where !== 'track' || !!c.tr, tip: (c, a) => a.t ? 'Set a tuning' : a.where === 'track' ? 'This track in the song\'s tuning' : 'The song in equal temperament', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song', t: {name:'X',scale:[700,1200],root:60} }),
    run: (c, a) => [O.set(a.where === 'track' ? ['tracks', c.t, 'tuning'] : ['tuning'], a.t || null)] },
  { id: 'tuning.export', outside: 'it hands over a file', args: { where: 'str' }, label: 'EXPORT SCALA', short: 'SCL', icon: 'export', tip: 'The tuning as a Scala file', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song' }),
    run: (c, a) => { const t = (a.where === 'track' && c.tr.tuning) || c.s.tuning, name = String(t && t.name || 'equal').toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '.scl'; if (!A.give(name, new TextEncoder().encode(A.scalaText(t)), 'text/plain')) return false; Host.say('Saved ' + name); return { name }; } },
  { id: 'tuning.import', outside: 'it reads a file', screen: 'It asks for a file', args: { where: 'str' }, label: 'IMPORT SCALA', short: 'SCL', icon: 'import', tip: 'A Scala file: a scale, or a keyboard map over the tuning there', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song' }),
    run: (c, a) => { A.importTuning(a.where); } },
  // the page's two views: SEQUENCE (the circle of fifths, the sequence drawn on it, and the table of its chords) and
  // VOICES (each chord's notes, dragged to voice it, and how the voices move)
  { id: 'chord.press', args: { i: 'int', p: 'int', pc: 'int' }, writes: ['progs', 'prog'], label: 'PRESS A KEY', noIcon: 'a key of a small piano', requires: ['chords.chord'], tip: 'The key is the root of the chord from now on. On the root that it has, it is heard',
    gen: (c, r) => { const x = chordArgs(c, r); return x && { ...x, pc: rnd(r, 12) }; },
    run: (c, a) => {
      const { p, i } = a, ch = /** @type {ChordLike} */ (PS(c.s)[p].chords[i]), pc = ((a.pc % 12) + 12) % 12;
      if (pc === M.chordPcs(ch)?.root) C.exec('chord.select', { p, i }); else C.exec('chord.root', { p, i, value: (pc - (ch.tr || 0) + 12) % 12 });
    } },
  { id: 'chord.select', args: { i: 'int', p: 'int' }, label: 'A CHORD', icon: 'chord', requires: ['chords.chord'], tip: (c, a) => okChord(c, a) ? 'Edit ' + H.name(PS(c.s)[a.p].chords[a.i], c.s) : '', gen: chordArgs,
    run: (c, a) => { U.chords.p = a.p; U.chords.sel = a.i; hearIn(PS(c.s)[a.p].chords, a.i, c.s); } },
  { id: 'chord.deg', get: (c, a) => { const ch = (PS(c.s)[a.p].chords[a.i] || {}); return ch.root ? 7 : Math.max(0, H.DEGREES.indexOf(String(ch.deg || 'I').replace(/^[b#]/, '').toUpperCase())); }, opts: () => H.DEGREES.concat(['ROOT']), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'DEGREE', noIcon: 'a choice', requires: ['chords.chord'], tip: 'The chord\'s degree in the song\'s key, or a fixed ROOT', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 8) }) : null; },
    run: (c, a) => a.value >= 7 ? setChord(c, a, { root: H.rootNames(c.s)[H.rootPc(PS(c.s)[a.p].chords[a.i], c.s)], deg: '' }) : setChord(c, a, { deg: H.DEGREES[a.value], root: '' }) },
  { id: 'chord.root', get: (c, a) => { const ch = PS(c.s)[a.p].chords[a.i] || {}; return ch.root ? H.rootPlace(ch.root, c.s) : H.rootPc(ch, c.s); }, opts: (c,a) => { const now = PS(c.s)[a.p]?.chords[a.i]?.root; return M.octave(c.s) ? H.rootChoices(c.s, now) : H.rootNames(c.s, now); }, args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'ROOT', noIcon: 'a choice', requires: ['chords.chord'], tip: 'A fixed root note (it does not follow the key)', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 12) }) : null; }, run: (c, a) => setChord(c, a, { root: H.rootAt(c.s, a.value, PS(c.s)[a.p].chords[a.i].root), deg: '' }) },
  { id: 'chord.q', get: (c, a) => Math.max(0, qualities(PS(c.s)[a.p].chords[a.i]).indexOf((PS(c.s)[a.p].chords[a.i] || {}).q)), opts: (c, a) => qualities(PS(c.s)[a.p]?.chords[a.i]), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'QUALITY', noIcon: 'a choice', requires: ['chords.chord'], tip: 'The chord\'s quality: major, minor, sevenths, suspended ...', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, H.QUALS.length) }) : null; }, run: (c, a) => setChord(c, a, { q: qualities(PS(c.s)[a.p].chords[a.i])[a.value] }) },
  { id: 'chord.kind', args: { i: 'int', p: 'int', q: 'str' }, writes: ['progs', 'prog'], label: 'KIND OF CHORD', icon: 'chord', requires: ['chords.chord'], words: ['quality', 'extension', 'altered', 'custom chord'],
    tip: 'Make the chord any kind there is: by its symbol, or by its notes over the root', examples: [{ say: 'a flat ninth', args: { i: 0, p: 0, q: '7b9' } }, { say: 'by its notes', args: { i: 0, p: 0, q: '0 4 7 10 13' } }],
    when: (c, a) => okChord(c, a) && !!kindIn(a.q), whyNot: (c, a) => okChord(c, a) ? a.q + ' is not a kind of chord. Try maj7#11, or its notes: 0 4 7 11 18' : 'No such chord',
    gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { q: ['maj9', '7b9', '13sus4', 'dim7', '0 2 7', 'm11', '6/9'][rnd(r, 7)] }) : null; }, run: (c, a) => setChord(c, a, { q: kindIn(a.q) || 'MAJ', voicing: '' }) },
  { id: 'chord.inv', get: (c, a) => ((PS(c.s)[a.p].chords[a.i] || {}).inv || 0) | 0, opts: () => ['ROOT POS', '1ST INV', '2ND INV', '3RD INV'], args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'INVERSION', noIcon: 'a choice', requires: ['chords.chord'], tip: 'Which tone is lowest: root position, first, second, third inversion', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 4) }) : null; }, run: (c, a) => setChord(c, a, { inv: clamp(a.value | 0, 0, 3), voicing: '' }) }, // (notes dragged on VOICES would hide it)
  // one step through the inversions there are, in the order of the lowest note as it sounds here (S88ChordWhy), and no further
  // than the last. A slash bass and notes of its own give way: they would hide it
  { id: 'chord.invert', args: { d: 'int', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.d < 0 ? 'INVERT DOWN' : 'INVERT UP', icon: 'chord', requires: ['chords.chord'], when: (c, a) => okChord(c, a) && !!nextTurn(c.s, a),
    whyNot: 'There is no inversion further that way', tip: (c, a) => { const v = okChord(c, a) ? nextTurn(c.s, a) : null; return v ? 'Turn it to ' + v.name : 'Turn the chord so that another of its notes is the lowest'; },
    gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { d: r() < 0.5 ? -1 : 1 }) : null; },
    run: (c, a) => { const v = nextTurn(c.s, a); return v ? setChord(c, a, { inv: v.inv, voicing: '', bass: '' }) : []; } },
  { id: 'chord.bass', get: (c, a) => { const b = (PS(c.s)[a.p].chords[a.i] || {}).bass; return b ? H.rootPlace(b,c.s) : -1; }, opts: (c,a) => /** @type {{ label: string, tip?: string, value: number }[]} */ ([{ label: '—', tip: 'No bass note', value: -1 }]).concat(H.rootChoices(c.s,PS(c.s)[a.p]?.chords[a.i]?.bass)), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'BASS NOTE', noIcon: 'a choice', requires: ['chords.chord'], tip: 'A bass note under the chord (a slash chord), or none', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 13) - 1 }) : null; }, run: (c, a) => setChord(c, a, { bass: a.value >= 0 ? H.rootAt(c.s, a.value, PS(c.s)[a.p].chords[a.i].bass) : '' }) },
  { id: 'chord.beats', args: { beats: 'num?', i: 'int', p: 'int', value: 'num?' }, get: (c, a) => ((PS(c.s)[a.p].chords[a.i] || {}).beats || 0), range: { min: 0.25, max: 64, step: 0.25, def: 4 }, writes: ['progs', 'prog'], label: 'CHORD LENGTH', noIcon: 'a drag', requires: ['chords.chord'], tip: 'How many beats the chord lasts. The chords after it move along', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { beats: 1 + rnd(r, 16) }) : null; },
    run: (c, a) => { const b = clamp(H.beat(a.value != null ? a.value : a.beats), H.LEAST, 64); return PS(c.s)[a.p].chords[a.i].beats === b ? [] : sync(c.s, [O.set(CP(a.p, a.i).concat('beats'), b)]); } },
  // the line between two chords, and the end of the sequence after the last: only that line moves
  { id: 'chord.line', args: { at: 'num', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: 'MOVE A CHORD CHANGE', noIcon: 'a drag', requires: ['chords.chord'], words: ['chord boundary', 'chord edge', 'resize a chord', 'harmonic rhythm', 'triplet'],
    tip: 'Move the change after this chord to another beat of the sequence. One chord gets longer and the next one shorter; the rest stay on their bars. After the last chord it is the end of the sequence',
    examples: [{ say: 'the first change on beat three', args: { i: 0, p: 0, at: 2 } }, { say: 'a third of a beat later', args: { i: 0, p: 0, at: 4.333 } }],
    when: (c, a) => okChord(c, a) && !!lineTo(c.s, a), whyNot: (c, a) => { if (!okChord(c, a)) return 'No such chord'; const { from, to } = H.around(PS(c.s)[a.p].chords, a.i);
      return a.at < from || a.at > to ? 'Give a beat from ' + shortBeat(from) + (Number.isFinite(to) ? ' to ' + shortBeat(to) : ' on') + ', counted from the start of the sequence' : 'That would leave less than a quarter of a beat for a chord'; },
    gen: (c, r) => { const x = chordArgs(c, r); if (!x) return null; const { from, line, to } = H.around(PS(c.s)[x.p].chords, x.i), end = Number.isFinite(to) ? to : line + 4; return Object.assign(x, { at: from + H.beat(1 + r() * Math.max(0, end - from - 1)) }); },
    run: (c, a) => { const was = PS(c.s)[a.p].chords, now = /** @type {Chord[]} */ (lineTo(c.s, a)); if (now.length < was.length) return setProg(c, a.p, now);
      return sync(c.s, now.flatMap((ch, j) => ch.beats === was[j].beats ? [] : [O.set(CP(a.p, j).concat('beats'), ch.beats)])); } },
  { id: 'chord.split', args: { at: 'num?', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: 'SPLIT THE CHORD', icon: 'noteSplit', requires: ['chords.chord'], words: ['cut a chord', 'two chords in a bar', 'divide'],
    tip: 'Make two of the same chord out of this one, at a beat of the sequence or in its middle. Then change one of them',
    examples: [{ say: 'in its middle', args: { i: 0, p: 0 } }, { say: 'at its last beat', args: { i: 0, p: 0, at: 3 } }],
    when: (c, a) => okChord(c, a) && PS(c.s)[a.p].chords.length < 512 && !!splitOf(c.s, a), whyNot: (c, a) => { if (!okChord(c, a)) return 'No such chord'; if (PS(c.s)[a.p].chords.length >= 512) return 'A sequence holds 512 chords at most';
      const { from, line } = H.around(PS(c.s)[a.p].chords, a.i); return line - from < 2 * H.LEAST ? 'The chord is too short to split' : 'Give a beat inside the chord, between ' + shortBeat(from) + ' and ' + shortBeat(line); },
    gen: chordArgs, run: (c, a) => { const now = /** @type {Chord[]} */ (splitOf(c.s, a)); Object.assign(U.chords, { p: a.p, sel: a.i + 1 }); return setProg(c, a.p, now); } },
  { id: 'chord.add', whyNot: (c, a) => !PS(c.s)[a.p] ? 'The song has no such sequence' : PS(c.s)[a.p].chords.length >= 512 ? 'A sequence holds 512 chords' : 'The sequence has no such chord', args: { i: 'int', p: 'int', chord: 'obj?' }, label: 'ADD A CHORD', icon: 'plus', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length < 512 && (a.i == null || (a.i >= -1 && a.i < PS(c.s)[a.p].chords.length)) /* (not past the sequence's end: one shortened since, by a band path) */, tip: 'Add a chord after this one', gen: (c, r) => { const x = progArgs(c, r); return Object.assign(x, { i: PS(c.s)[x.p].chords.length - 1 }); },
    run: (c, a) => { const chs = PS(c.s)[a.p].chords, prev = chs[a.i], ch = a.chord || (prev ? H.suggest(prev, c.s)[0] : { deg: 'I', q: H.diatonic('I', c.s), inv: 0, beats: 4 }), at = (a.i == null ? chs.length - 1 : a.i) + 1; U.chords.p = a.p; U.chords.sel = at; hearIn([...chs.slice(0, at), ch, ...chs.slice(at)], at, c.s);
      if (hasPedal(chs)) { const add = /** @type {Chord} */ (Object.assign({}, ch)); delete add.pedal; return setProg(c, a.p, keepPedals(chs, (cs, rs) => { cs.splice(at, 0, add); rs.splice(at, 0, at > 0 && rs[at - 1] && rs[at] === rs[at - 1] ? rs[at - 1] : null); return [cs, rs]; })); } // (put inside a pedal, it holds under the new chord too)
      return sync(c.s, [O.insert(CP(a.p), at, ch)]); } },
  { id: 'chord.suggest', whyNot: (c, a) => a.chord ? 'The sequence has no such chord' : 'Choose a chord', args: { chord: 'obj', i: 'int', p: 'int' }, label: 'WHAT COMES NEXT', icon: 'star', when: (c, a) => okChord(c, a) && !!a.chord, tip: (c, a) => a.chord ? 'Add ' + H.name(a.chord, c.s) + ' after this one' : '', gen: (c, r) => { const x = chordArgs(c, r); if (!x) return null; const sg = H.suggest(PS(c.s)[x.p].chords[x.i], c.s); return Object.assign(x, { chord: sg[rnd(r, sg.length)] }); },
    run: (c, a) => /** @type {RunnableCommand} */ (C.get('chord.add')).run(c, a) },
  { id: 'chord.hear', args: { i: 'int', p: 'int?', chords: 'list?', from: 'int?' }, writes: [], label: 'HEAR THE CHORD', icon: 'speaker', when: (c, a) => !!heardOf(c, a)[a.i] && (a.from == null || !!heardOf(c, a)[a.from]), whyNot: 'No such chord',
    tip: 'Play one chord as it lies among its neighbours, or a move from one chord to another', gen: chordArgs, examples: [{ say: 'the first chord', args: { i: 0, p: 0 } }, { say: 'a change that is not in the song', args: { chords: [{ deg: 'V' }, { deg: 'I' }], from: 0, i: 1 } }],
    run: (c, a) => {
      if (M.onlyTried?.('noteOn')) return;
      const chs = heardOf(c, a);
      clearTimeout(thenChord); M.start?.();
      if (a.from == null) return hearIn(chs, a.i, c.s);
      hearIn(chs, a.from, c.s); thenChord = setTimeout(() => hearIn(chs, a.i, M.song), 600);
    } },
  { id: 'chord.duplicate', whyNot: (c, a) => okChord(c, a) ? 'A sequence holds 512 chords' : 'The sequence has no such chord', args: { i: 'int', p: 'int' }, label: 'DUPLICATE THE CHORD', icon: 'dup', when: (c, a) => okChord(c, a) && PS(c.s)[a.p].chords.length < 512, tip: 'The same chord again, after it', gen: chordArgs, run: (c, a) => { const chs = PS(c.s)[a.p].chords; U.chords.sel = a.i + 1;
      if (hasPedal(chs)) return setProg(c, a.p, keepPedals(chs, (cs, rs) => { cs.splice(a.i + 1, 0, O.clone(cs[a.i])); rs.splice(a.i + 1, 0, rs[a.i]); return [cs, rs]; }));
      return sync(c.s, [O.insert(CP(a.p), a.i + 1, O.clone(chs[a.i]))]); } },
  { id: 'chord.remove', args: { fill: 'bool?', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: 'DELETE THE CHORD', icon: 'trash', requires: ['chords.chord'], tip: 'Take the chord out of the sequence. The rest move up, or with fill the chord before it goes on and they stay on their bars',
    examples: [{ say: 'and close the gap', args: { i: 1, p: 0 } }, { say: 'and let the one before it go on', args: { fill: true, i: 1, p: 0 } }], gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, r() < 0.5 && { fill: true }) : null; },
    run: (c, a) => { const chs = PS(c.s)[a.p].chords; U.chords.sel = Math.min(a.i, chs.length - 2);
      return hasPedal(chs) || a.fill && chs.length > 1 ? setProg(c, a.p, H.takeOut(chs, a.i, !!a.fill)) : sync(c.s, [O.remove(CP(a.p), a.i)]); } },
  { id: 'chord.move', whyNot: (c, a) => !okChord(c, a) ? 'No such chord' : a.to === a.i ? 'The chord is there already' : 'The sequence has places 0 to ' + ((PS(c.s)[a.p]?.chords.length ?? 1) - 1), args: { i: 'int', p: 'int', to: 'int' }, label: 'MOVE A CHORD', icon: 'hand', when: (c, a) => okChord(c, a) && a.to >= 0 && a.to < PS(c.s)[a.p].chords.length && a.to !== a.i, tip: 'Drag a chord to another place in the sequence', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { to: rnd(r, PS(c.s)[x.p].chords.length) }) : null; },
    run: (c, a) => { const chs = PS(c.s)[a.p].chords; U.chords.sel = a.to; // (a pedal stays where it sounds: the chord moves over it)
      if (hasPedal(chs)) return setProg(c, a.p, keepPedals(chs, (cs, rs) => { cs.splice(a.to, 0, cs.splice(a.i, 1)[0]); return [cs, rs]; }));
      return sync(c.s, [O.move(CP(a.p), a.i, 1, a.to)]); } },
  // a chord dragged on the circle of fifths: another root there, major or minor. Its length, pedal and added bass stay
  { id: 'chord.triad', args: { i: 'int', minor: 'bool?', p: 'int', pc: 'int' }, writes: ['progs', 'prog'], label: 'MOVE ON THE CIRCLE', icon: 'hand', requires: ['chords.chord'], when: (c, a) => a.pc >= 0 && a.pc < 12, whyNot: 'A root is a pitch class, 0 (C) to 11 (B)',
    tip: (c, a) => 'Make this chord ' + M.NOTE_NAMES[clamp(a.pc | 0, 0, 11)] + (a.minor ? ' minor' : ' major'), gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { pc: rnd(r, 12), minor: r() < 0.5 }) : null; },
    run: (c, a) => { const was = PS(c.s)[a.p].chords[a.i], at = H.latticeOf(a.pc - (c.s.key || 0)), ch = H.chordAt({ at: [at[0], at[1], a.minor ? 1 : 0], beats: was.beats ?? 4 }, c.s);
      if (was.pedal) ch.pedal = O.clone(was.pedal); if (was.addBass) ch.addBass = 1; return putChord(c, a, ch); } },
  // ---- the harmony cube (docs/CUBE.md part two, step 3): walk the lattice from a chord, a sequence from a path, the
  // song's frame moved (a key change). The sequences stay the truth: the cube is a way to see and edit them.
  { id: 'prog.smooth', args: { p: 'int' }, writes: ['progs', 'prog'], label: 'SMOOTH BASS', icon: 'chord', when: (c, a) => progHas(c, a), whyNot: progWhy, tip: 'Choose inversions that help the bass move in smaller steps', gen: progArgs,
    run: (c, a) => { const was = PS(c.s)[a.p].chords, now = window.S88ChordWhy.smooth(was, c.s); return now.some((x, i) => x !== was[i]) ? setProg(c, a.p, now) : []; } },
  { id: 'chord.walk', args: { i: 'int', move: 'str', p: 'int' }, label: (c, a) => WALKS[a.move] || 'WALK THE LATTICE', icon: 'chord', when: (c, a) => okChord(c, a) && H.MOVES.includes(a.move) && PS(c.s)[a.p].chords.length < 512,
    whyNot: (c, a) => okChord(c, a) && !H.MOVES.includes(a.move) ? 'A move is P, L, R, UP or DOWN' : '',
    tip: (c, a) => { if (!okChord(c, a) || !H.MOVES.includes(a.move)) return 'One step on the lattice from this chord, added after it'; const ch = PS(c.s)[a.p].chords[a.i], to = H.walk(ch, c.s, a.move); return 'Add ' + H.name(to, c.s) + ' after ' + H.name(ch, c.s) + (a.move === 'UP' || a.move === 'DOWN' ? ': a fifth ' + a.move.toLowerCase() + ', one note kept' : ': two notes kept'); },
    gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { move: H.MOVES[rnd(r, H.MOVES.length)] }) : null; },
    run: (c, a) => /** @type {RunnableCommand} */ (C.get('chord.add')).run(c, { p: a.p, i: a.i, chord: H.walk(PS(c.s)[a.p].chords[a.i], c.s, a.move) }) },
  { id: 'prog.path', args: { p: 'int', path: 'list' }, writes: ['progs', 'prog'], label: 'A SEQUENCE FROM A PATH', icon: 'chord', when: (c, a) => !!PS(c.s)[a.p] && !pathProblem(a.path), whyNot: (c, a) => PS(c.s)[a.p] ? pathProblem(a.path) : 'No such sequence',
    tip: 'Set the chords from a path through the harmony cube, a chord a place',
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), path: Array.from({ length: 1 + rnd(r, 6) }, () => ({ at: [rnd(r, 3), rnd(r, 4), rnd(r, 2)], beats: 4 })) }),
    run: (c, a) => { const chords = H.chordsOf(a.path.map(placeOf), c.s); U.chords.sel = Math.min(U.chords.sel, chords.length - 1); return sync(c.s, [O.set(CP(a.p), chords)]); } },
  // the sequence and the song's PATHS library (docs/HIG.md 13): a walk of the lattice, a progression kept as a path,
  // a path of the library laid on the harmony cube as a progression (each place the nearest triad, its time the beats)
  { id: 'prog.wander', whyNot: 'The song has no such sequence', args: { p: 'int', seed: 'int?' }, writes: ['progs', 'prog'], label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => !!PS(c.s)[a.p],
    tip: 'Four chords walked from home by P, L, R or fifths, a new walk each press',
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), seed: rnd(r, 9999) }),
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++wanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const sc = M.scaleSteps(c.s.scale || 'MAJOR') || [], minor = sc.includes(3) && !sc.includes(4);
      /** @type {HarmonyPlace[]} */ const path = [{ at: [0, 0, minor ? 1 : 0], beats: 4 }]; let last = '';
      while (path.length < 4) { const ok = H.MOVES.filter(mv => mv !== last && !(last === 'UP' && mv === 'DOWN') && !(last === 'DOWN' && mv === 'UP')), mv = ok[Math.floor(r() * ok.length)];
        const to = H.move(path[path.length - 1], mv); if (path.some(e => e.at.join() === to.at.join())) { last = mv; continue; } path.push(Object.assign(to, { beats: 4 })); last = mv; }
      U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'prog.record', args: { p: 'int', places: 'list' }, writes: ['progs', 'prog'], label: 'A SEQUENCE FROM A GESTURE', short: 'RETRACE', icon: 'rec', when: (c, a) => !!PS(c.s)[a.p] && Array.isArray(a.places) && a.places.length >= 2,
    whyNot: (c, a) => PS(c.s)[a.p] ? 'Move the point first: the triads it passed are the chords' : 'No such sequence',
    tip: 'The triads the point passed, each held as long as the point stayed',
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), places: Array.from({ length: 2 + rnd(r, 5) }, (_, i) => ({ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: i * 500 })) }),
    run: (c, a) => { const beatMs = 60000 / (c.s.bpm || 120), pl = /** @type {{ x: number, y: number, z: number, t: number }[]} */ (a.places);
      /** @type {{ at: number[], t: number }[]} */ const runs = [];
      for (const q of pl) { const at = H.pointPlace([+q.x || 0, +q.y || 0, +q.z || 0]), last = runs[runs.length - 1]; if (!last || last.at.join() !== at.join()) runs.push({ at, t: +q.t || 0 }); }
      /** @type {HarmonyPlace[]} */ const path = runs.slice(0, 64).map((e, i, l) => ({ at: e.at, beats: i < l.length - 1 ? clamp(Math.round((l[i + 1].t - e.t) / beatMs), 1, 16) : 4 }));
      U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'prog.keep', args: { p: 'int' }, label: 'KEEP AS A PATH', short: 'KEEP', icon: 'save', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 0 && (c.s.paths || []).length < M.LIB_PATHS,
    whyNot: (c, a) => !PS(c.s)[a.p] || !PS(c.s)[a.p].chords.length ? 'A sequence with chords' : 'The library holds ' + M.LIB_PATHS + ' paths',
    tip: 'The sequence as a path in the library, each chord a place, for any cube',
    gen: progArgs,
    run: (c, a) => { const pr = PS(c.s)[a.p], all = c.s.paths || [], beatMs = 60000 / (c.s.bpm || 120), path = H.pathOf(pr.chords, c.s);
      const places = path.slice(0, M.PATH_MAX).map((e, i, l) => { const q = H.placePoint(e.at); return M.place({ x: Math.min(127, q[0]), y: q[1], z: q[2], time: Math.round((i ? l[i - 1].beats : l[l.length - 1].beats) * beatMs), smooth: 0 }); });
      let name = String(pr.name || 'CHORDS').toUpperCase().slice(0, 12), k = 1; while (all.some(q => q.name === name)) name = String(pr.name || 'CHORDS').toUpperCase().slice(0, 12) + ' ' + ++k;
      Host.say(name + ' is in the library: drag it onto a cube'); return [O.set(['paths'], all.concat([M.libPath({ name, col: all.length % 8, places, loop: 0 })]))]; } },
  { id: 'prog.lay', args: { p: 'int', i: 'int' }, writes: ['progs', 'prog'], label: 'A SEQUENCE FROM A PATH OF THE LIBRARY', icon: 'link', when: (c, a) => !!PS(c.s)[a.p] && !!(c.s.paths || [])[a.i],
    whyNot: (c, a) => PS(c.s)[a.p] ? 'No such path in the library' : 'No such sequence',
    tip: (c, a) => 'The chords from ' + (((c.s.paths || [])[a.i] || {}).name || 'a path') + ': each place the nearest triad, its time the beats',
    gen: (c, r) => (c.s.paths || []).length ? { p: rnd(r, PS(c.s).length), i: rnd(r, (c.s.paths || []).length) } : null,
    run: (c, a) => { const pl = /** @type {LibPath} */ ((c.s.paths || [])[a.i]).places || [], beatMs = 60000 / (c.s.bpm || 120);
      /** @type {HarmonyPlace[]} */ const path = [];
      pl.forEach((q, i) => { const at = H.pointPlace([q.x, q.y, q.z]), nx = pl[i + 1] || (pl.length > 1 ? pl[0] : null), beats = clamp(Math.round((nx ? +(nx.time || 0) : 4 * beatMs) / beatMs), 1, 16);
        const prev = path[path.length - 1]; if (prev && prev.at.join() === at.join()) prev.beats = Math.min(64, prev.beats + beats); else path.push({ at, beats }); });
      if (!path.length) return []; U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'song.modulate', args: { key: 'int?', move: 'str?', scale: 'str?' }, label: (c, a) => a.move ? KEY_MOVES[a.move] || 'CHANGE KEY' : 'CHANGE KEY', icon: (c, a) => a.move === 'DOWN' ? 'down' : a.move === 'UP' ? 'up' : 'chord',
    when: (c, a) => a.move ? !!KEY_MOVES[a.move] : a.key != null || a.scale != null ? (a.key == null || (a.key >= 0 && a.key < 12)) && (a.scale == null || !!M.scaleSteps(a.scale)) : false,
    whyNot: 'A move (UP, DOWN, RELATIVE, PARALLEL), or a key 0..11 and a scale the machine knows',
    tip: (c, a) => { const to = frameTo(c.s, a); return 'Move the song to ' + M.NOTE_NAMES[to.key] + ' ' + S88Scale.name(to.scale).toLowerCase() + ', every chord and note with it'; },
    gen: (c, r) => ({ move: Object.keys(KEY_MOVES)[rnd(r, 4)] }),
    run: (c, a) => { const from = { key: c.s.key || 0, scale: c.s.scale || 'MAJOR' }, to = frameTo(c.s, a);
      if (to.key === from.key && to.scale === from.scale) return [];
      /** @type {Op[]} */
      const ops = [O.set(['key'], to.key), O.set(['scale'], to.scale)];
      PS(c.s).forEach((pr, p) => { ops.push(O.set(CP(p), pr.chords.map(ch => H.modulateChord(ch, from, to)))); if (pr.home) ops.push(O.set(['progs', p, 'home'], H.modulateChord(pr.home, from, to))); });
      let own = /** @type {any} */ (null), then = /** @type {any} */ (null); // (the keys of a track whose octave is not twelve, before and after)
      const move = (/** @type {Note[]} */ ns) => ns.map(n => Object.assign({}, n, { n: clamp(own && then ? own.moved(n.n, then) : H.modulateNote(n.n, from, to), 0, 127) }));
      c.s.tracks.forEach((tr, t) => { own = M.octave(c.s, tr); then = own && M.octave({ ...c.s, ...to }, tr); if (tr.mode === 3 || (tr.mode === 4 && (tr.clips || []).length)) return; tr.patterns.forEach((pt, k) => {
        E.musics(pt).forEach(({ at, q }) => { const T = ['tracks', t, 'patterns', k, ...at];
          if (q.notes.length) ops.push(O.set(T.concat('notes'), move(q.notes)));
          (q.subs || []).forEach((/** @type {Sub} */ sb, /** @type {number} */ j) => ops.push(O.set(T.concat('subs', j, 'vars'), sb.vars.map(v => Object.assign({}, v, { notes: move(v.notes) }))))); }); }); });
      Host.say('The song is in ' + M.NOTE_NAMES[to.key] + ' ' + S88Scale.name(to.scale).toLowerCase() + '. Its chords and notes went with it');
      return sync(c.s, ops); } },
  { id: 'prog.transpose', whyNot: (c, a) => PS(c.s)[a.p] ? 'The sequence has no chords to move' : 'The song has no such sequence', args: { d: 'int', p: 'int' }, label: 'TRANSPOSE THE SEQUENCE', icon: (c, a) => a.d < 0 ? 'down' : 'up', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 0, tip: (c, a) => 'Every chord of the sequence a step ' + (a.d < 0 ? 'down' : 'up') + '', gen: (c, r) => Object.assign(progArgs(c, r), { d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => sync(c.s, PS(c.s)[a.p].chords.map((ch, i) => { const n = Object.assign({}, ch); if (n.root) n.root = H.ROOTS[((H.rootPc(n,c.s)+a.d)%12+12)%12] + n.root.replace(/^[A-G][#b]*/, ''); else { const m = /** @type {RegExpExecArray} */ (/^(b|#)?(.+)$/.exec(n.deg || 'I')), d = (H.DEGREES.indexOf(m[2]) + a.d + 7) % 7; n.deg = (m[1] || '') + H.DEGREES[d]; n.q = H.diatonic(H.DEGREES[d], c.s) === 'MIN' && n.q === 'MAJ' ? 'MIN' : H.diatonic(H.DEGREES[d], c.s) === 'MAJ' && n.q === 'MIN' ? 'MAJ' : n.q; } return O.set(CP(a.p, i), n); })) },
  { id: 'prog.new', whyNot: 'A song holds 64 chord sequences', args: {}, label: 'A NEW SEQUENCE', icon: 'newdoc', when: c => PS(c.s).length < 64, tip: 'A new chord sequence (I IV V I to start)', gen: () => ({}),
    run: (c, a) => { const id = newProgId(c.s), lib = a.lib != null ? libAt(c.s, a.lib) : null, chords = lib ? (lib.genre && lib.chords ? O.clone(lib.chords) : H.fromText(lib.text, lib.bars, c.s)) : H.fromText('I IV V I', 1, c.s); U.chords.p = PS(c.s).length; U.chords.sel = -1;
      const ops = [O.insert(['progs'], PS(c.s).length, { id, name: lib ? (lib.genre ? lib.name : lib.name.split(':')[0]).slice(0, 24) : 'SEQUENCE ' + (PS(c.s).length + 1), chords })];
      if (a.scene != null && c.s.scenes[a.scene]) ops.push(O.set(['scenes', a.scene, 'prog'], id)); return ops; } },
  { id: 'prog.library', whyNot: (c, a) => libAt(c.s, a.lib) ? 'A song holds 64 chord sequences' : 'The library has no such sequence', args: { lib: 'int' }, label: (c, a) => (libAt(c.s, a.lib) || {}).name || 'A SEQUENCE', icon: 'star', when: (c, a) => !!libAt(c.s, a.lib) && PS(c.s).length < 64, tip: (c, a) => libAt(c.s, a.lib) ? 'A new sequence: ' + /** @type {ChordLibSeq} */ (libAt(c.s, a.lib)).text : '',
    gen: (c, r) => { const ok = A.chordLib(c.s).map((x, i) => x.head ? -1 : i).filter(i => i >= 0); return { lib: ok[rnd(r, ok.length)] }; }, run: (c, a) => /** @type {RunnableCommand} */ (C.get('prog.new')).run(c, a) },
  { id: 'prog.duplicate', whyNot: (c, a) => PS(c.s)[a.p] ? 'A song holds 64 chord sequences' : 'The song has no such sequence', args: { p: 'int' }, label: 'DUPLICATE THE SEQUENCE', icon: 'dup', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s).length < 64, tip: 'Copy this sequence', gen: progArgs,
    run: (c, a) => { const x = A.copyProg(c.s, a.p); U.chords.p = PS(c.s).length; return [O.insert(['progs'], PS(c.s).length, x)]; } },
  { id: 'prog.rename', whyNot: 'The song has no such sequence', args: { p: 'int' }, label: 'RENAME THE SEQUENCE', icon: 'rename', when: (c, a) => !!PS(c.s)[a.p], tip: 'Give the chord sequence another name', prompt: { title: 'RENAME SEQUENCE', text: "The sequence's name:", value: (c, a) => PS(c.s)[a.p].name || 'SEQ ' + (a.p + 1), max: 24 }, gen: (c, r) => Object.assign(progArgs(c, r), { value: 'SEQ ' + rnd(r, 99) }),
    run: (c, a) => [O.set(['progs', a.p, 'name'], String(a.value).slice(0, 24))] },
  { id: 'prog.remove', whyNot: (c, a) => PS(c.s)[a.p] ? 'A song keeps at least one chord sequence' : 'No such chord sequence', args: { p: 'int' }, label: 'DELETE THE SEQUENCE', icon: 'trash', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s).length > 1, tip: 'Take the chord sequence out of the song. Parts that used it have none', gen: progArgs,
    run: (c, a) => { const id = PS(c.s)[a.p].id; U.chords.p = 0; U.chords.sel = -1; if (LOOP.on) A.chordLoop.stop(); return sync(c.s, c.s.scenes.map((sc, k) => sc.prog === id ? O.set(['scenes', k, 'prog'], undefined) : null).filter(x => x !== null).concat([O.remove(['progs'], a.p)])); } },
  { id: 'scene.prog', whyNot: (c, a) => c.s.scenes[a.k] ? 'The song has no such sequence' : 'The song has parts 1 to ' + c.s.scenes.length, args: { k: 'int', p: 'int' }, label: 'THE SCENE\'S CHORDS', icon: 'chord', when: (c, a) => !!c.s.scenes[a.k] && !!PS(c.s)[a.p], tip: (c, a) => 'This scene plays ' + ((PS(c.s)[a.p] || {}).name || '') + '', gen: (c, r) => ({ k: rnd(r, c.s.scenes.length), p: rnd(r, PS(c.s).length) }),
    run: (c, a) => { const id = PS(c.s)[a.p].id; return (c.s.scenes[a.k].prog || PS(c.s)[0].id) === id ? [] : [O.set(['scenes', a.k, 'prog'], id)]; } },
  // ARRANGE's NEW SEQUENCE FROM HERE: a copy of what the scene plays, given to it alone, opened on CHORDS
  { id: 'scene.newProg', args: { k: 'int', open: 'bool?' }, label: 'NEW SEQUENCE FROM HERE', icon: 'newdoc', when: (c, a) => !!c.s.scenes[a.k] && PS(c.s).length > 0 && PS(c.s).length < 64,
    whyNot: (c, a) => !c.s.scenes[a.k] ? 'No such scene' : 'A song holds 64 sequences', tip: (c, a) => 'A copy of these chords for this scene' + (a.open === false ? ' alone' : ', opened on CHORDS'),
    gen: (c, r) => ({ k: rnd(r, c.s.scenes.length) }),
    run: (c, a) => { const from = progIdx(c.s, c.s.scenes[a.k].prog), x = A.copyProg(c.s, from), name = String(c.s.scenes[a.k].name || '').slice(0, 24); U.chords.p = PS(c.s).length; U.chords.sel = -1;
      if (name && !PS(c.s).some(q => q.name === name)) x.name = name; // (called what its scene is)
      if (a.open !== false) Host.go('chords'); return [O.insert(['progs'], PS(c.s).length, x), O.set(['scenes', a.k, 'prog'], x.id)]; } },
  { id: 'chords.pick', args: { value: 'int' }, label: 'A SEQUENCE', noIcon: 'a choice', tip: 'The sequence to edit', get: () => U.chords.p, gen: (c, r) => ({ value: rnd(r, PS(c.s).length) }), run: (c, a) => { U.chords.p = clamp(a.value | 0, 0, PS(M.song).length - 1); U.chords.sel = -1; } },
]);
// ---- the composer's tools (the CHORDS page's circle, table and VOICES): the loop, a chord voiced and
// moved, the sequence turned and moved, who follows, the song's scale, the arrangement and the sets
/** @param {(c: CommandCtx, r: () => number) => CommandArgs | null} f @param {(r: () => number) => CommandArgs} more */
const withArgs = (f, more) => (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const x = f(c, r); return x ? Object.assign(x, more(r)) : null; };
const sign = (/** @type {number} */ d) => (d < 0 ? -1 : 1);
C.defs('global', [
  { id: 'prog.loopStop', args: {}, label: 'STOP THE LOOP', icon: 'stop', tip: 'The chords that go round stop', when: () => A.chordLoop.on(), whyNot: 'No sequence goes round', gen: () => null, run: () => { A.chordLoop.stop(); } },
  { id: 'prog.loop', args: { p: 'int' }, label: 'LOOP', icon: 'loop', on: (c, a) => A.chordLoop.p() === a.p, when: progHas, whyNot: progWhy,
    tip: (c, a) => A.chordLoop.p() === a.p ? 'Stop the loop' : 'Hear the sequence round and round on keys. The song is not changed',
    gen: progArgs, run: (c, a) => { if (A.chordLoop.p() === a.p) { A.chordLoop.stop(); Host.say('LOOP OFF'); return; }
      A.chordLoop.stop(); if (A.chordLoop.start(a.p)) Host.say('LOOP: ' + (PS(c.s)[a.p].name || 'CHORDS') + ' round and round'); } },
  // ---- one chord: its notes (VOICES: dragged), the root doubled below, a pedal under it, moved by a semitone or a fifth
  { id: 'chord.voicing', args: { i: 'int', p: 'int', notes: 'list|null' }, writes: ['progs', 'prog'], label: (c, a) => a.notes ? 'VOICE THE CHORD' : 'RESET VOICING', icon: (c, a) => a.notes ? 'piano' : 'init',
    requires: ['chords.chord'], when: (c, a) => a.notes == null || (Array.isArray(a.notes) && a.notes.length > 0 && a.notes.length <= 12 && a.notes.every((/** @type {unknown} */ n) => typeof n === 'number' && n >= 0 && n <= 127)),
    whyNot: 'The notes are 1 to 12 keys, 0 to 127, or none to reset', tip: (c, a) => a.notes ? 'Keep these notes as the chord\'s voicing' : 'Back to the voice leading: AUTO',
    gen: withArgs(chordArgs, r => r() < 0.3 ? { notes: null } : { notes: [48 + rnd(r, 12), 60 + rnd(r, 12), 64 + rnd(r, 12)] }),
    run: (c, a) => { const ch = PS(c.s)[a.p].chords[a.i];
      if (!a.notes) return ch.voicing ? setChord(c, a, { voicing: '' }) : [];
      const v = H.voicingOf(ch, a.notes, c.s); return setChord(c, a, v.voicing ? { voicing: /** @type {any} */ (v.voicing) } : { voicing: '', inv: v.inv || 0 }); } },
  { id: 'chord.addBass', args: { i: 'int', p: 'int', on: 'bool?' }, writes: ['progs', 'prog'], label: 'ADD BASS', icon: 'noteOctaveDown', requires: ['chords.chord'],
    on: (c, a) => okChord(c, a) && !!PS(c.s)[a.p].chords[a.i].addBass, tip: 'Double the root an octave below the chord', gen: withArgs(chordArgs, r => ({ on: r() < 0.5 })),
    run: (c, a) => { const was = !!PS(c.s)[a.p].chords[a.i].addBass, on = a.on != null ? !!a.on : !was; return on === was ? [] : setChord(c, a, { addBass: on ? 1 : '' }); } },
  { id: 'chord.pedal', args: { i: 'int', p: 'int', note: 'str|int|null', span: 'int?' }, writes: ['progs', 'prog'], label: (c, a) => a.note == null ? 'NO PEDAL' : 'PEDAL', icon: (c, a) => a.note == null ? 'del' : 'noteTie', requires: ['chords.chord'],
    when: (c, a) => a.note == null || (typeof a.note === 'number' ? a.note >= 0 && a.note < 12 + (M.octave(c.s)?.per || 0) : NOTE.test(a.note)), whyNot: 'A pedal is a note name (C, F#, Bb), a pitch class 0 to 11, or none',
    tip: (c, a) => a.note == null ? 'Take the held bass away from under this chord' : 'Hold a bass note under this chord and the ones after it',
    gen: withArgs(chordArgs, r => r() < 0.3 ? { note: null } : { note: rnd(r, 12), span: 1 + rnd(r, 4) }),
    run: (c, a) => { const chs = PS(c.s)[a.p].chords, runs = H.pedalRuns(chs), i = a.i;
      if (a.note == null) { if (!runs[i]) return []; const note = runs[i]; for (let k = i; k < runs.length && runs[k] === note; k++) runs[k] = null; }
      else { const name = typeof a.note === 'number' ? H.rootAt(c.s, a.note) : a.note, span = clamp(a.span != null ? a.span | 0 : (chs[i].pedal && chs[i].pedal.span) || 1, 1, chs.length - i);
        for (let k = i + 1; k < runs.length && runs[k] === runs[i] && runs[i]; k++) runs[k] = null; // (its own pedal's chords let go, then held again as far as span reaches)
        for (let k = i; k < i + span; k++) runs[k] = name; }
      const next = H.withPedals(chs, runs); hear(next[i], c.s); return setProg(c, a.p, next); } },
  { id: 'chord.semitone', args: { d: 'int', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.d < 0 ? 'A SEMITONE DOWN' : 'A SEMITONE UP', icon: (c, a) => a.d < 0 ? 'noteLower' : 'noteRaise', requires: ['chords.chord'],
    tip: (c, a) => 'Move this chord ' + (a.d < 0 ? 'down' : 'up') + ' a semitone, its voicing with it', gen: withArgs(chordArgs, r => ({ d: r() < 0.5 ? -1 : 1 })),
    run: (c, a) => setChord(c, a, /** @type {any} */ (H.transpose(PS(c.s)[a.p].chords[a.i], c.s, sign(a.d)))) },
  { id: 'chord.fifth', args: { d: 'int', i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.d < 0 ? 'A FIFTH DOWN' : 'A FIFTH UP', icon: (c, a) => a.d < 0 ? 'left' : 'right', requires: ['chords.chord'],
    tip: (c, a) => 'Move this chord a fifth ' + (a.d < 0 ? 'down, a step anticlockwise' : 'up, a step clockwise'), gen: withArgs(chordArgs, r => ({ d: r() < 0.5 ? -1 : 1 })),
    run: (c, a) => setChord(c, a, /** @type {any} */ (H.transpose(PS(c.s)[a.p].chords[a.i], c.s, sign(a.d) * 7))) },
  // ---- the whole sequence
  { id: 'prog.find', args: { pickup: 'num?' }, writes: ['progs', 'prog', 'scenes'], label: 'Find the chords', icon: 'chord',
    tip: 'Replace the chords of each scene from the notes in the song. For an unpadded pickup, give its length in quarter notes.',
    words: ['detect', 'analyse', 'harmony', 'notes', 'MIDI'], when: (c, a) => !findWhy(c.s, a.pickup), whyNot: (c, a) => findWhy(c.s, a.pickup), gen: () => ({}),
    run: (c, a) => {
      const Q = window.S88Piece, line = Q.findChords(c.s, (a.pickup || 0) * 4);
      if (!line.length) return [];
      const { scenes, progs, prog } = Q.withChords(c.s, line);
      if (progs.some(p => p.chords.length > 512)) { Host.say('Split long sections so each has at most 512 chords.'); return []; }
      U.chords.p = 0; U.chords.sel = 0;
      return [O.set(['progs'], progs), O.set(['scenes'], scenes), O.set(['prog'], prog)];
    } },
  { id: 'prog.chords', args: { p: 'int', chords: 'list' }, writes: ['progs', 'prog'], label: 'SET THE CHORDS', icon: 'chord', when: (c, a) => !!PS(c.s)[a.p] && Array.isArray(a.chords) && a.chords.length <= 512 && a.chords.every((/** @type {unknown} */ x) => !!chordIn(x)),
    whyNot: (c, a) => PS(c.s)[a.p] ? 'Each chord has a deg (I to VII) or a root (C to B), and may have q, inv, bass, beats, pedal' : 'No such sequence',
    tip: 'Write every chord of the sequence at once', gen: (c, r) => ({ p: rnd(r, PS(c.s).length), chords: [{ deg: 'I', q: 'MAJ', beats: 4 }, { deg: H.DEGREES[rnd(r, 7)], q: H.QUALS[rnd(r, 4)], beats: 2 + 2 * rnd(r, 3) }] }),
    run: (c, a) => setProg(c, a.p, /** @type {Chord[]} */ (a.chords.map(chordIn))) },
  { id: 'prog.write', args: { text: 'str', p: 'int?' }, writes: ['progs', 'prog', 'scenes'], label: 'WRITE CHORDS', icon: 'pencil',
    tip: 'Type a chord progression, one chord a bar. Put bar lines between bars to fit more in one.', words: ['type', 'progression', 'harmony', 'chord chart', 'changes', 'enter chords'], spares: ['chord.add', 'chord.beats', 'chord.root', 'chord.deg', 'chord.q', 'prog.chords'],
    examples: [{ say: 'four chords, a bar each', args: { text: 'C Am F G' } }, { say: 'two chords in the second bar', args: { text: 'C | Am F | G' } }, { say: 'by degrees, which follow the key', args: { text: 'ii7 V7 Imaj7@2' } }, { say: 'the same bars twice, then an ending', args: { text: '(C Am)*2 F G' } }, { say: 'two parts of the song at once', args: { text: 'Verse: Am F C G // Chorus: F G Am C' } }],
    when: (c, a) => !lineWrong(c.s, a), whyNot: (c, a) => lineWrong(c.s, a),
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), text: ['C Am F G', 'i VI | III VII', 'ii7 V7 Imaj7@2', '(Dm G)*2 % C/E'][rnd(r, 4)] }), next: (c, a) => after(c.s, progAt(c.s, a.p)),
    run: (c, a) => { const p = progAt(c.s, a.p), r = /** @type {any} */ (lineOf(c.s, a)); if (r.parts) return sync(c.s, writeParts(c.s, r));
      U.chords.p = p;
      // (a song with no chords yet: every part plays these)
      return PS(c.s).length ? setProg(c, p, H.keep(r.chords, PS(c.s)[p].chords, c.s)) : sync(c.s, [O.insert(['progs'], 0, { id: newProgId(c.s), name: 'CHORDS', chords: r.chords })]); } },
  { id: 'prog.semitone', args: { d: 'int', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.d < 0 ? 'ALL A SEMITONE DOWN' : 'ALL A SEMITONE UP', icon: (c, a) => a.d < 0 ? 'noteLower' : 'noteRaise', when: progHas, whyNot: progWhy,
    tip: (c, a) => 'Move every chord ' + (a.d < 0 ? 'down' : 'up') + ' a semitone, pedals too', gen: withArgs(progArgs, r => ({ d: r() < 0.5 ? -1 : 1 })),
    run: (c, a) => setProg(c, a.p, PS(c.s)[a.p].chords.map(ch => H.transpose(ch, c.s, sign(a.d), true))) },
  { id: 'prog.fifth', args: { d: 'int', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.d < 0 ? 'ALL A FIFTH DOWN' : 'ALL A FIFTH UP', icon: (c, a) => a.d < 0 ? 'left' : 'right', when: progHas, whyNot: progWhy,
    tip: (c, a) => 'Move every chord a fifth ' + (a.d < 0 ? 'down' : 'up') + ' round the circle', gen: withArgs(progArgs, r => ({ d: r() < 0.5 ? -1 : 1 })),
    run: (c, a) => setProg(c, a.p, PS(c.s)[a.p].chords.map(ch => H.transpose(ch, c.s, sign(a.d) * 7, true))) },
  { id: 'prog.relative', args: { p: 'int' }, writes: ['progs', 'prog'], label: 'ALL TO THE RELATIVE', icon: 'laneBounce', when: progHas, whyNot: progWhy,
    tip: 'Each chord to its relative: C to A minor, D minor to F', gen: progArgs,
    run: (c, a) => setProg(c, a.p, PS(c.s)[a.p].chords.map(ch => H.flip(ch, c.s, 'R'))) },
  { id: 'prog.parallel', args: { p: 'int' }, writes: ['progs', 'prog'], label: 'ALL TO THE PARALLEL', icon: 'noteFlip', when: progHas, whyNot: progWhy,
    tip: 'Each chord major for minor and minor for major on its root', gen: progArgs,
    run: (c, a) => setProg(c, a.p, PS(c.s)[a.p].chords.map(ch => H.flip(ch, c.s, 'P'))) },
  { id: 'prog.reverse', args: { p: 'int' }, writes: ['progs', 'prog'], label: 'REVERSE', icon: 'noteReverse', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 1, whyNot: 'A sequence of two chords or more',
    tip: 'The chords in the opposite order', gen: progArgs, run: (c, a) => setProg(c, a.p, H.reverse(PS(c.s)[a.p].chords)) },
  { id: 'prog.rotate', args: { d: 'int', p: 'int' }, writes: ['progs', 'prog'], label: 'ROTATE', icon: 'quarterTurn', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 1, whyNot: 'A sequence of two chords or more',
    tip: (c, a) => (a.d < 0 ? 'The last chord moves to the start' : 'The first chord moves to the end'), gen: withArgs(progArgs, r => ({ d: r() < 0.5 ? -1 : 1 })),
    run: (c, a) => setProg(c, a.p, H.rotate(PS(c.s)[a.p].chords, a.d | 0 || 1)) },
  { id: 'prog.time', args: { how: 'str', p: 'int' }, writes: ['progs', 'prog'], label: (c, a) => a.how === 'half' ? 'HALF TIME' : 'DOUBLE TIME', icon: (c, a) => a.how === 'half' ? 'clipHalf' : 'clipDouble',
    when: (c, a) => progHas(c, a) && (a.how === 'double' || a.how === 'half'), whyNot: (c, a) => progHas(c, a) ? 'How is double or half' : progWhy(c, a),
    tip: (c, a) => a.how === 'half' ? 'Every chord twice as long' : 'Every chord half as long', gen: withArgs(progArgs, r => ({ how: r() < 0.5 ? 'double' : 'half' })),
    run: (c, a) => setProg(c, a.p, H.retime(PS(c.s)[a.p].chords, a.how === 'half' ? 2 : 0.5)) },
  // ---- who follows the chords, every track at once
  { id: 'follow.all', args: {}, label: 'ALL FOLLOW', icon: 'follow', when: c => A.unfollowing(c.s).length > 0, whyNot: 'Every pitched track follows already',
    needs: c => { const t = A.followCount(c.s).pitched[0]; return t != null ? ['track.follow', { t, value: 0 }] : null; },
    tip: 'Every pitched track goes with the chords, sounding as it does now', gen: () => ({}),
    run: c => /** @type {RunnableCommand} */ (C.get('follow.adopt')).run(c, {}) },
  { id: 'follow.none', args: {}, label: 'NONE FOLLOW', icon: 'del', when: c => A.followCount(c.s).following > 0, whyNot: 'No track follows the chords',
    needs: c => { const t = A.followCount(c.s).pitched[0]; return t != null ? ['track.follow', { t, value: 1 }] : null; },
    tip: 'No track follows the chords: each plays its notes as written', gen: () => ({}),
    run: c => { const ts = A.followCount(c.s).pitched.filter(t => A.followOf(c.s.tracks[t]) !== 'OFF'); Host.say(ts.length + (ts.length === 1 ? ' track plays' : ' tracks play') + ' as written now'); return ts.flatMap(t => [O.set(['tracks', t, 'follow'], 'OFF'), O.set(['tracks', t, 'still'], 1)]); } },
  // ---- the song's scale: any of them, every chord and note moved into it (song.modulate)
  { id: 'song.mode', args: { value: 'int' }, label: (c, a) => M.SCALE_NAMES[a.value] || 'A SCALE', icon: 'scale', when: (c, a) => a.value >= 0 && a.value < M.SCALE_NAMES.length, whyNot: 'One of the scales the machine knows (A.scaleList)',
    on: (c, a) => (c.s.scale || 'MAJOR') === M.SCALE_NAMES[a.value], tip: (c, a) => 'The song in ' + M.NOTE_NAMES[c.s.key || 0] + ' ' + (M.SCALE_NAMES[a.value] || '') + ', its chords and notes moved into it',
    gen: (c, r) => ({ value: rnd(r, M.SCALE_NAMES.length) }), run: (c, a) => /** @type {RunnableCommand} */ (C.get('song.modulate')).run(c, { scale: M.SCALE_NAMES[a.value] }) },
  // ---- the arrangement: the sequence given to a scene by name, or to every one
  { id: 'prog.toArrange', args: { k: 'int', p: 'int' }, label: (c, a) => a.k < 0 ? 'TO EVERY SCENE' : 'TO ' + ((c.s.scenes[a.k] || {}).name || 'A SCENE'), icon: 'scene',
    when: (c, a) => !!PS(c.s)[a.p] && (a.k === -1 || !!c.s.scenes[a.k]), whyNot: (c, a) => PS(c.s)[a.p] ? 'A scene of the song, or -1 for every one' : 'No such sequence',
    tip: (c, a) => (a.k < 0 ? 'Every scene' : (c.s.scenes[a.k] || {}).name || 'The scene') + ' plays ' + ((PS(c.s)[a.p] || {}).name || 'this sequence'),
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), k: rnd(r, c.s.scenes.length + 1) - 1 }),
    run: (c, a) => { const id = PS(c.s)[a.p].id, ks = a.k < 0 ? c.s.scenes.map((_, k) => k) : [a.k], ops = ks.filter(k => progIdx(c.s, c.s.scenes[k].prog) !== a.p).map(k => O.set(['scenes', k, 'prog'], id));
      Host.say((PS(c.s)[a.p].name || 'The sequence') + ' plays in ' + (a.k < 0 ? 'every scene' : c.s.scenes[a.k].name)); return ops; } },
  // ---- the sets: the factory's groups and the composer's own, kept with the library across songs
  { id: 'prog.set.add', args: { i: 'int', set: 'str', scene: 'int?' }, label: (c, a) => { const g = setNamed(c.s, a.set); return (g && g.seqs[a.i] && g.seqs[a.i].name) || 'A SEQUENCE'; }, icon: 'plus',
    when: (c, a) => { const g = setNamed(c.s, a.set); return !!g && !!g.seqs[a.i] && PS(c.s).length < 64; }, whyNot: (c, a) => PS(c.s).length >= 64 ? 'A song holds 64 sequences' : 'No such sequence in ' + a.set,
    tip: (c, a) => { const g = setNamed(c.s, a.set), q = g && g.seqs[a.i]; return q ? 'A new sequence: ' + q.text.slice(0, 50) : ''; },
    gen: (c, r) => { const gs = A.chordSets(c.s).filter(g => g.seqs.length); if (!gs.length) return null; const g = gs[rnd(r, gs.length)]; return { set: g.name, i: rnd(r, g.seqs.length) }; },
    run: (c, a) => { const g = /** @type {NonNullable<ReturnType<typeof setNamed>>} */ (setNamed(c.s, a.set)), q = g.seqs[a.i], id = newProgId(c.s); U.chords.p = PS(c.s).length; U.chords.sel = -1;
      /** @type {Op[]} */ const ops = [O.insert(['progs'], PS(c.s).length, { id, name: (g.factory && !(/** @type {ChordLibSeq} */ (A.chordLib(c.s)[q.lib]) || {}).genre ? q.name.split(':')[0] : q.name).slice(0, 24), chords: O.clone(q.chords) })];
      if (a.scene != null && c.s.scenes[a.scene]) ops.push(O.set(['scenes', a.scene, 'prog'], id)); return ops; } },
  { id: 'prog.set.keep', outside: 'it keeps something on this computer', args: { p: 'int', set: 'str?' }, label: 'KEEP IN A SET', icon: 'save', when: progHas, whyNot: progWhy,
    tip: (c, a) => 'Keep this sequence in ' + (a.set || 'a set of yours') + ', for any song', gen: (c, r) => ({ p: rnd(r, PS(c.s).length), set: 'SET ' + rnd(r, 3) }),
    run: (c, a) => { const pr = PS(c.s)[a.p];
      if (a.set == null) { Host.prompt({ title: 'KEEP IN A SET', text: 'The set to keep it in:', value: lastSet, max: 24, upper: true }, (/** @type {string} */ v) => { if (String(v).trim()) C.exec('prog.set.keep', { p: a.p, set: String(v).trim() }); }); return; }
      const name = String(a.set).trim().toUpperCase().slice(0, 24) || 'MY SEQUENCES', had = mySet(name), seqs = had ? had.seqs.slice() : [];
      if (!had && userSets().length >= SET_MAX) { Host.say('The library holds ' + SET_MAX + ' sets'); return; }
      const keep = { name: String(pr.name || 'CHORDS'), key: c.s.key || 0, scale: c.s.scale || 'MAJOR', chords: O.clone(pr.chords) }, at = seqs.findIndex(q => q.name === keep.name);
      if (at >= 0) seqs[at] = keep; else if (seqs.length < SEQ_MAX) seqs.push(keep); else { Host.say(name + ' holds ' + SEQ_MAX + ' sequences'); return; }
      lastSet = name; return saveSet(name, seqs).then(() => { Host.say(keep.name + ' is kept in ' + name); return null; }); } },
  { id: 'prog.set.remove', outside: 'it takes away what this computer kept', args: { i: 'int?', set: 'str' }, label: (c, a) => a.i == null ? 'DELETE THE SET' : 'TAKE IT OUT OF THE SET', icon: 'trash', when: (c, a) => { const g = mySet(a.set); return !!g && (a.i == null || !!g.seqs[a.i]); }, whyNot: 'Only a set of yours, and a sequence in it',
    needs: () => userSets().length ? null : ['prog.set.keep', { p: 0, set: 'MY SEQUENCES' }],
    confirm: { title: 'SETS', text: (c, a) => a.i == null ? 'Delete the set ' + a.set + '?' : 'Take ' + (((mySet(a.set) || { seqs: [] }).seqs[a.i] || {}).name || 'it') + ' out of ' + a.set + '?', ok: 'DELETE' },
    tip: (c, a) => a.i == null ? 'Delete this set of yours from the library' : 'Take this sequence out of the set', gen: (c, r) => { const gs = userSets(); if (!gs.length) return null; const g = gs[rnd(r, gs.length)]; return r() < 0.3 ? { set: g.name } : { set: g.name, i: rnd(r, g.seqs.length) }; },
    run: (c, a) => { const g = /** @type {NonNullable<ReturnType<typeof mySet>>} */ (mySet(a.set)), seqs = a.i == null ? [] : g.seqs.filter((_, k) => k !== a.i); return saveSet(g.name, seqs).then(() => { Host.say(a.i == null || !seqs.length ? 'The set ' + g.name + ' is gone' : 'Taken out of ' + g.name); return null; }); } },
  { id: 'prog.set.rename', args: { i: 'int?', set: 'str' }, label: (c, a) => a.i == null ? 'RENAME THE SET' : 'RENAME IN THE SET', icon: 'rename', when: (c, a) => { const g = mySet(a.set); return !!g && (a.i == null || !!g.seqs[a.i]); }, whyNot: 'Only a set of yours, and a sequence in it',
    needs: () => userSets().length ? null : ['prog.set.keep', { p: 0, set: 'MY SEQUENCES' }],
    prompt: { title: 'RENAME', text: (c, a) => a.i == null ? 'The set\'s name:' : 'The sequence\'s name:', value: (c, a) => { const g = mySet(a.set); return a.i == null ? a.set : ((g && g.seqs[a.i]) || { name: '' }).name; }, max: 24, upper: true },
    tip: (c, a) => a.i == null ? 'Give this set of yours a new name' : 'Give this kept sequence a new name', gen: (c, r) => { const gs = userSets(); if (!gs.length) return null; const g = gs[rnd(r, gs.length)]; return Object.assign({ set: g.name, value: 'SET ' + rnd(r, 9) }, r() < 0.5 ? {} : { i: rnd(r, g.seqs.length) }); },
    run: (c, a) => { const g = /** @type {NonNullable<ReturnType<typeof mySet>>} */ (mySet(a.set)), v = String(a.value || '').trim().toUpperCase().slice(0, 24); if (!v) return;
      if (a.i != null) { const seqs = g.seqs.map((q, k) => k === a.i ? Object.assign({}, q, { name: v }) : q); return saveSet(g.name, seqs).then(() => null); }
      if (v === g.name) return; if (mySet(v)) { Host.say('A set is called ' + v + ' already'); return; }
      return saveSet(v, g.seqs).then(() => saveSet(g.name, [])).then(() => { if (lastSet === g.name) lastSet = v; Host.say('The set is called ' + v + ' now'); return null; }); } },
]);
})();
