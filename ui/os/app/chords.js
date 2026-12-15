// STELLATE 88 core: CHORDS (spec 48). The song's chord sequences and tunings, and every command that edits them, with
// the logic under them: no drawing. HI-RES draws them in views/v-chords.js (and the lane on ARRANGE), LO-RES in
// lores/lo-chords.js; any other surface runs the same commands by name (C.describe, C.act). What the pages share is on
// window.S88App (A): the screen's V reads through to it.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, H = window.S88Chords, D = window.S88D, L = window.S88L;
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
  const scale=names[key.key]+' '+key.scale;
  const detail=outside.length?outside.join(', ')+' outside '+scale:'All notes in '+scale;
  return {tones,notes:tones.map(t=>t.name).join(' '),outside,scale,detail};
};
A.chordVoicing=(s,ch,tones)=>H.spell(ch,s,60).map(n=>
  H.noteName(n,s,tones.find(t=>t.pc===n%12)?.name));
A.pressChordKey=(p,i,pc)=>{
  const ch=M.song.progs[p]?.chords[i];
  if (!ch) return;
  if (pc===M.chordPcs(ch)?.root) C.exec('chord.select',{p,i});
  else C.exec('chord.root',{p,i,value:(pc-(ch.tr||0)+12)%12});
};
// Keep quality indices stable for SPL, wheel editing and saved commands.
A.chordQualities=(s,ch)=>H.QUALS.map(label=>{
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
const frameTo = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => a.move ? H.frameMove(s, a.move) : { key: a.key != null ? clamp(a.key | 0, 0, 11) : s.key || 0, scale: a.scale || s.scale || 'MAJOR' };
const placeOf = (/** @type {any} */ e) => /** @type {HarmonyPlace} */ (Array.isArray(e) ? { at: e, beats: 4 } : e);
const pathProblem = (/** @type {any} */ path) => !Array.isArray(path) || !path.length ? 'A path is a list of places' : path.length > 512 ? 'A sequence holds 512 chords at most'
  : path.some(e => { const at = Array.isArray(e) ? e : e && e.at; return !Array.isArray(at) || at.length !== 3 || at.some(v => typeof v !== 'number' || !Number.isFinite(v)); }) ? 'Each place is [x, y, z] (or {at: [x, y, z], beats ...})'
  : path.some(e => !Array.isArray(e) && e.q != null && !H.OFF_LATTICE.includes(e.q)) ? 'A quality kept on a place is one off the lattice: ' + H.OFF_LATTICE.join(', ') : '';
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
const hear = (/** @type {ChordLike} */ ch, /** @type {Song} */ s) => {
  const audible=(/** @type {Track} */ tr)=>(tr.level??80)>0 && !A.trackListen(s,tr).silent &&
    !s.groups?.[(tr.out||0)-1]?.mute;
  const poly=(/** @type {Track} */ tr)=>tr.mode===0 && audible(tr);
  const selected=s.tracks[U.track];
  let t=selected && poly(selected)?U.track:s.tracks.findIndex(poly);
  if (t<0) t=s.tracks.findIndex(tr=>(tr.mode===1 || tr.mode===2) && audible(tr));
  releaseChord?.();
  if (t<0) return;
  const notes=H.spell(ch,s,60);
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
A.followers = s => { const n = s.tracks.filter(t => t.mode !== 3 && (t.follow || 'DEGREE') !== 'OFF').map(t => t.name); return n.length > 3 ? n.length + ' TRACKS FOLLOW THE NEW CHORD' : n.length ? (n.length > 1 ? n.slice(0, -1).join(', ') + ' AND ' + n[n.length - 1] : n[0]) + (n.length > 1 ? ' FOLLOW' : ' FOLLOWS') + ' THE NEW CHORD' : 'NO TRACK FOLLOWS THE CHORDS'; };
const setChord = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {Partial<Record<keyof Chord, string | number>>} */ fields) => { const ch = /** @type {Chord & Record<string, unknown>} */ (Object.assign({}, PS(c.s)[a.p].chords[a.i], fields)); Object.keys(ch).forEach(k => { if (ch[k] === '' || ch[k] == null) delete ch[k]; }); hear(ch, c.s); Host.say(A.followers(c.s)); return sync(c.s, [O.set(CP(a.p, a.i), ch)]); };

// ---- tunings (2b.4): the choices a picker shows (the built-ins, then an imported one), and which one is on
A.tuningOpts = (t, first) => (first ? [first] : []).concat(D.TUNINGS.slice(first ? 1 : 0).map((b, i) => !first && i === 0 && M.mts ? { label: 'MTS-ESP: ' + M.mts, tip: 'The DAW\'s tuning, from MTS-ESP' } : { label: b.name, tip: b.tip }), t && D.tuningIndex(t) < 0 ? [{ label: t.name, tip: 'Imported from a Scala file' }] : []);
A.tuningAt = t => !t ? 0 : D.tuningIndex(t) > 0 ? D.tuningIndex(t) : D.TUNINGS.length; // (an imported one: after the built-ins)
/** @type {(i: number) => Tuning | null} */
const tuningOf = i => i > 0 && i < D.TUNINGS.length ? JSON.parse(JSON.stringify(D.TUNINGS[i].t)) : null;
// Keyboard and playback share the engine's table. Ignore late replies after a track or key change.
/** @type {{tuning:Tuning,key:number,notes:number[]|null}|undefined} */
let display;
A.tuningTable = (tuning,key) => {
  if (!tuning) return null;
  if (display?.tuning !== tuning || display.key !== key) {
    const request = display = {tuning,key,notes:null};
    L.api('scala',{tuning,key}).then(r=>{
      if (display === request && Array.isArray(r?.notes)) display.notes = r.notes;
    });
  }
  return display.notes;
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

// ======================================================================= the commands
C.defs('global', [
  { id: 'song.tuning', args: { value: 'int' }, label: 'TUNING', short: 'TUNING', noIcon: 'a choice', tip: 'The song\'s tuning: equal, just, meantone, maqam, gamelan or a Scala file',
    get: c => A.tuningAt(c.s.tuning), gen: (c, r) => ({ value: rnd(r, D.TUNINGS.length) }),
    run: (c, a) => { if (a.value >= D.TUNINGS.length) return []; const t = tuningOf(a.value); Host.say('The song is in ' + D.TUNINGS[a.value].name + (t && t.keyed ? ' on ' + M.NOTE_NAMES[c.s.key || 0] : '')); return [O.set(['tuning'], t)]; } },
  { id: 'tuning.set', args: { t: 'obj', where: 'str' }, label: 'A TUNING', noIcon: 'internal', when: (c, a) => !!a.t && (a.where !== 'track' || !!c.tr), tip: 'Set a tuning', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song', t: {name:'X',scale:[700,1200],root:60} }),
    run: (c, a) => [O.set(a.where === 'track' ? ['tracks', c.t, 'tuning'] : ['tuning'], a.t)] },
  { id: 'tuning.import', args: { where: 'str' }, label: 'IMPORT SCALA', short: 'SCL', icon: 'import', tip: 'A Scala file: a scale, or a keyboard map over the tuning there', gen: (c, r) => ({ where: r() < 0.5 ? 'track' : 'song' }),
    run: (c, a) => { A.importTuning(a.where); } },
  // the page's three views: THE CUBE (the harmony cube, the sequence a path over the 24 triads), VOICES (each chord's
  // notes and how the voices move), FIFTHS (the circle of fifths)
  // CIRCLE and TONNETZ draw the sequence in order over the triads laid flat (V.chordMap)
  { id:'chords.view',args:{v:'int'},label:(c,a)=>['THE CUBE','VOICES','KEYS','THE CIRCLE','THE TONNETZ'][a.v]||'A VIEW',short:(c,a)=>['CUBE','VOICES','KEYS','CIRCLE','TONNETZ'][a.v]||'VIEW',noIcon:'its label',
    when:(c,a)=>a.v>=0 && a.v<5,
    tip:(c,a)=>['The 24 triads, your chords a path through them. Click a triad to add it','Each chord\'s notes, and how the voices move','Explore major and relative minor keys beside your chords',
      'Your chords drawn in order on the circle of fifths. Click a triad to add it','Your chords drawn in order where neighbours share two notes'][a.v]||'',
    on:(c,a)=>(U.chords.lattice?0:U.chords.circle?2:U.chords.map==='circle'?3:U.chords.map==='tonnetz'?4:1)===a.v,gen:(c,r)=>({v:rnd(r,5)}),
    run:(c,a)=>{ U.chords.lattice=a.v===0; U.chords.circle=a.v===2; U.chords.map=a.v===3?'circle':a.v===4?'tonnetz':''; U.chords.fifth=0; } },
  { id:'chords.inspect',args:{step:'int'},label:'INSPECT KEY',noIcon:'on the circle of fifths',
    tip:'Compare this key signature with the song. The song stays as it is.',
    gen:()=>({step:1}),run:(c,a)=>{ U.chords.fifth=((a.step%12)+12)%12; } },
  { id: 'chord.select', args: { i: 'int', p: 'int' }, label: 'A CHORD', icon: 'chord', requires: ['chords.chord'], tip: (c, a) => okChord(c, a) ? 'Edit ' + H.name(PS(c.s)[a.p].chords[a.i], c.s) : '', gen: chordArgs,
    run: (c, a) => { U.chords.p = a.p; U.chords.sel = a.i; hear(PS(c.s)[a.p].chords[a.i], c.s); } },
  { id: 'chord.close', args: {}, label: 'CLOSE', icon: 'windowClose', when: () => U.chords.sel >= 0, tip: 'Close the chord editor', gen: () => ({}), run: () => { U.chords.sel = -1; } },
  { id: 'chord.deg', get: (c, a) => { const ch = (PS(c.s)[a.p].chords[a.i] || {}); return ch.root ? 7 : Math.max(0, H.DEGREES.indexOf(String(ch.deg || 'I').replace(/^[b#]/, '').toUpperCase())); }, opts: () => H.DEGREES.concat(['ROOT']), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'DEGREE', noIcon: 'a choice', requires: ['chords.chord'], tip: 'The chord\'s degree in the song\'s key, or a fixed ROOT', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 8) }) : null; },
    run: (c, a) => a.value >= 7 ? setChord(c, a, { root: H.rootNames(c.s)[H.rootPc(PS(c.s)[a.p].chords[a.i], c.s)], deg: '' }) : setChord(c, a, { deg: H.DEGREES[a.value], root: '' }) },
  { id: 'chord.root', get: (c, a) => H.rootPc(PS(c.s)[a.p].chords[a.i] || {}, c.s), opts: (c,a) => H.rootNames(c.s,PS(c.s)[a.p]?.chords[a.i]?.root), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'ROOT', noIcon: 'a choice', requires: ['chords.chord'], tip: 'A fixed root note (it does not follow the key)', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 12) }) : null; }, run: (c, a) => setChord(c, a, { root: H.rootNames(c.s,PS(c.s)[a.p].chords[a.i].root)[a.value], deg: '' }) },
  { id: 'chord.q', get: (c, a) => Math.max(0, H.QUALS.indexOf((PS(c.s)[a.p].chords[a.i] || {}).q)), opts: () => H.QUALS, args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'QUALITY', noIcon: 'a choice', requires: ['chords.chord'], tip: 'The chord\'s quality: major, minor, sevenths, suspended ...', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, H.QUALS.length) }) : null; }, run: (c, a) => setChord(c, a, { q: H.QUALS[a.value] }) },
  { id: 'chord.inv', get: (c, a) => ((PS(c.s)[a.p].chords[a.i] || {}).inv || 0) | 0, opts: () => ['ROOT POS', '1ST INV', '2ND INV', '3RD INV'], args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'INVERSION', noIcon: 'a choice', requires: ['chords.chord'], tip: 'Which tone is lowest: root position, first, second, third inversion', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 4) }) : null; }, run: (c, a) => setChord(c, a, { inv: clamp(a.value | 0, 0, 3) }) },
  { id: 'chord.bass', get: (c, a) => { const b = (PS(c.s)[a.p].chords[a.i] || {}).bass; return b ? H.rootPc({root:b},c.s) : -1; }, opts: (c,a) => /** @type {{ label: string, tip?: string, value: number }[]} */ ([{ label: '—', tip: 'No bass note', value: -1 }]).concat(H.rootNames(c.s,PS(c.s)[a.p]?.chords[a.i]?.bass).map((n, k) => ({ label: n, value: k }))), args: { i: 'int', p: 'int', value: 'int' }, writes: ['progs', 'prog'], label: 'BASS NOTE', noIcon: 'a choice', requires: ['chords.chord'], tip: 'A bass note under the chord (a slash chord), or none', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 13) - 1 }) : null; }, run: (c, a) => setChord(c, a, { bass: a.value >= 0 ? H.rootNames(c.s,PS(c.s)[a.p].chords[a.i].bass)[a.value] : '' }) },
  { id: 'chord.beats', args: { beats: 'int?', i: 'int', p: 'int', value: 'int?' }, get: (c, a) => ((PS(c.s)[a.p].chords[a.i] || {}).beats || 0) | 0, range: { min: 1, max: 64, step: 1, def: 4 }, writes: ['progs', 'prog'], label: 'CHORD LENGTH', noIcon: 'a drag', requires: ['chords.chord'], tip: 'How many beats the chord lasts', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { beats: 1 + rnd(r, 16) }) : null; },
    run: (c, a) => { const b = clamp(Math.round(a.value != null ? a.value : a.beats), 1, 64); return PS(c.s)[a.p].chords[a.i].beats === b ? [] : sync(c.s, [O.set(CP(a.p, a.i).concat('beats'), b)]); } },
  { id: 'chord.add', args: { i: 'int', p: 'int', chord: 'obj?' }, label: 'ADD A CHORD', icon: 'plus', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length < 512 && (a.i == null || (a.i >= -1 && a.i < PS(c.s)[a.p].chords.length)) /* (not past the sequence's end: one shortened since, by a band path) */, tip: 'Add a chord after this one', gen: (c, r) => { const x = progArgs(c, r); return Object.assign(x, { i: PS(c.s)[x.p].chords.length - 1 }); },
    run: (c, a) => { const chs = PS(c.s)[a.p].chords, prev = chs[a.i], ch = a.chord || (prev ? H.suggest(prev, c.s)[0] : { deg: 'I', q: H.diatonic('I', c.s), inv: 0, beats: 4 }), at = (a.i == null ? chs.length - 1 : a.i) + 1; U.chords.p = a.p; U.chords.sel = at; hear(ch, c.s); return sync(c.s, [O.insert(CP(a.p), at, ch)]); } },
  { id: 'chord.suggest', args: { chord: 'obj', i: 'int', p: 'int' }, label: 'WHAT COMES NEXT', icon: 'star', when: (c, a) => okChord(c, a) && !!a.chord, tip: (c, a) => a.chord ? 'Add ' + H.name(a.chord, c.s) + ' after this one' : '', gen: (c, r) => { const x = chordArgs(c, r); if (!x) return null; const sg = H.suggest(PS(c.s)[x.p].chords[x.i], c.s); return Object.assign(x, { chord: sg[rnd(r, sg.length)] }); },
    run: (c, a) => /** @type {RunnableCommand} */ (C.get('chord.add')).run(c, a) },
  { id: 'chord.dup', args: { i: 'int', p: 'int' }, label: 'DUPLICATE THE CHORD', icon: 'dup', when: (c, a) => okChord(c, a) && PS(c.s)[a.p].chords.length < 512, tip: 'The same chord again, after it', gen: chordArgs, run: (c, a) => { U.chords.sel = a.i + 1; return sync(c.s, [O.insert(CP(a.p), a.i + 1, O.clone(PS(c.s)[a.p].chords[a.i]))]); } },
  { id: 'chord.remove', args: { i: 'int', p: 'int' }, writes: ['progs', 'prog'], label: 'DELETE THE CHORD', icon: 'trash', requires: ['chords.chord'], tip: 'Take the chord out of the sequence', gen: chordArgs, run: (c, a) => { U.chords.sel = Math.min(a.i, PS(c.s)[a.p].chords.length - 2); return sync(c.s, [O.remove(CP(a.p), a.i)]); } },
  { id: 'chord.move', args: { i: 'int', p: 'int', to: 'int' }, label: 'MOVE A CHORD', icon: 'hand', when: (c, a) => okChord(c, a) && a.to >= 0 && a.to < PS(c.s)[a.p].chords.length && a.to !== a.i, tip: 'Drag a chord to another place in the sequence', gen: (c, r) => { const x = chordArgs(c, r); return x ? Object.assign(x, { to: rnd(r, PS(c.s)[x.p].chords.length) }) : null; },
    run: (c, a) => { U.chords.sel = a.to; return sync(c.s, [O.move(CP(a.p), a.i, 1, a.to)]); } },
  // ---- the harmony cube (docs/CUBE.md part two, step 3): walk the lattice from a chord, a sequence from a path, the
  // song's frame moved (a key change). The sequences stay the truth: the cube is a way to see and edit them.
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
  { id: 'prog.wander', args: { p: 'int', seed: 'int?' }, writes: ['progs', 'prog'], label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => !!PS(c.s)[a.p],
    tip: 'Four chords walked from home by P, L, R or fifths, a new walk each press',
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), seed: rnd(r, 9999) }),
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++wanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const sc = M.SCALES[c.s.scale || 'MAJOR'] || [], minor = sc.includes(3) && !sc.includes(4);
      /** @type {HarmonyPlace[]} */ const path = [{ at: [0, 0, minor ? 1 : 0], beats: 4 }]; let last = '';
      while (path.length < 4) { const ok = H.MOVES.filter(mv => mv !== last && !(last === 'UP' && mv === 'DOWN') && !(last === 'DOWN' && mv === 'UP')), mv = ok[Math.floor(r() * ok.length)];
        const to = H.move(path[path.length - 1], mv); if (path.some(e => e.at.join() === to.at.join())) { last = mv; continue; } path.push(Object.assign(to, { beats: 4 })); last = mv; }
      U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'prog.record', args: { p: 'int', places: 'list' }, writes: ['progs', 'prog'], label: 'A SEQUENCE FROM A GESTURE', short: 'RETRACE', icon: 'rec', when: (c, a) => !!PS(c.s)[a.p] && Array.isArray(a.places) && a.places.length >= 2,
    whyNot: (c, a) => PS(c.s)[a.p] ? 'Move the point first: the triads it passed are the chords' : 'No such sequence',
    tip: 'The triads the point passed, each held as long as the point stayed',
    gen: (c, r) => ({ p: rnd(r, PS(c.s).length), places: Array.from({ length: 2 + rnd(r, 5) }, (_, i) => ({ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: i * 500 })) }),
    run: (c, a) => { const beatMs = 60000 / Math.max(20, c.s.bpm || 120), pl = /** @type {{ x: number, y: number, z: number, t: number }[]} */ (a.places);
      /** @type {{ at: number[], t: number }[]} */ const runs = [];
      for (const q of pl) { const at = H.pointPlace([+q.x || 0, +q.y || 0, +q.z || 0]), last = runs[runs.length - 1]; if (!last || last.at.join() !== at.join()) runs.push({ at, t: +q.t || 0 }); }
      /** @type {HarmonyPlace[]} */ const path = runs.slice(0, 64).map((e, i, l) => ({ at: e.at, beats: i < l.length - 1 ? clamp(Math.round((l[i + 1].t - e.t) / beatMs), 1, 16) : 4 }));
      U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'prog.keep', args: { p: 'int' }, label: 'KEEP AS A PATH', short: 'KEEP', icon: 'save', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 0 && (c.s.paths || []).length < M.LIB_PATHS,
    whyNot: (c, a) => !PS(c.s)[a.p] || !PS(c.s)[a.p].chords.length ? 'A sequence with chords' : 'The library holds ' + M.LIB_PATHS + ' paths',
    tip: 'The sequence as a path in the library, each chord a place, for any cube',
    gen: progArgs,
    run: (c, a) => { const pr = PS(c.s)[a.p], all = c.s.paths || [], beatMs = 60000 / Math.max(20, c.s.bpm || 120), path = H.pathOf(pr.chords, c.s);
      const places = path.slice(0, M.PATH_MAX).map((e, i, l) => { const q = H.placePoint(e.at); return M.place({ x: Math.min(127, q[0]), y: q[1], z: q[2], time: Math.round((i ? l[i - 1].beats : l[l.length - 1].beats) * beatMs), smooth: 0 }); });
      let name = String(pr.name || 'CHORDS').toUpperCase().slice(0, 12), k = 1; while (all.some(q => q.name === name)) name = String(pr.name || 'CHORDS').toUpperCase().slice(0, 12) + ' ' + ++k;
      U.pathSel = all.length; Host.say(name + ' is in the library: drag it onto a cube'); return [O.set(['paths'], all.concat([M.libPath({ name, col: all.length % 8, places, loop: 0 })]))]; } },
  { id: 'prog.lay', args: { p: 'int', i: 'int' }, writes: ['progs', 'prog'], label: 'A SEQUENCE FROM A PATH OF THE LIBRARY', icon: 'link', when: (c, a) => !!PS(c.s)[a.p] && !!(c.s.paths || [])[a.i],
    whyNot: (c, a) => PS(c.s)[a.p] ? 'No such path in the library' : 'No such sequence',
    tip: (c, a) => 'The chords from ' + (((c.s.paths || [])[a.i] || {}).name || 'a path') + ': each place the nearest triad, its time the beats',
    gen: (c, r) => (c.s.paths || []).length ? { p: rnd(r, PS(c.s).length), i: rnd(r, (c.s.paths || []).length) } : null,
    run: (c, a) => { const pl = /** @type {LibPath} */ ((c.s.paths || [])[a.i]).places || [], beatMs = 60000 / Math.max(20, c.s.bpm || 120);
      /** @type {HarmonyPlace[]} */ const path = [];
      pl.forEach((q, i) => { const at = H.pointPlace([q.x, q.y, q.z]), nx = pl[i + 1] || (pl.length > 1 ? pl[0] : null), beats = clamp(Math.round((nx ? +(nx.time || 0) : 4 * beatMs) / beatMs), 1, 16);
        const prev = path[path.length - 1]; if (prev && prev.at.join() === at.join()) prev.beats = Math.min(64, prev.beats + beats); else path.push({ at, beats }); });
      if (!path.length) return []; U.chords.sel = 0; return sync(c.s, [O.set(CP(a.p), H.chordsOf(path, c.s))]); } },
  { id: 'song.modulate', args: { key: 'int?', move: 'str?', scale: 'str?' }, label: (c, a) => a.move ? KEY_MOVES[a.move] || 'CHANGE KEY' : 'CHANGE KEY', icon: (c, a) => a.move === 'DOWN' ? 'down' : a.move === 'UP' ? 'up' : 'chord',
    when: (c, a) => a.move ? !!KEY_MOVES[a.move] : a.key != null || a.scale != null ? (a.key == null || (a.key >= 0 && a.key < 12)) && (a.scale == null || !!M.SCALES[a.scale]) : false,
    whyNot: 'A move (UP, DOWN, RELATIVE, PARALLEL), or a key 0..11 and a scale the machine knows',
    tip: (c, a) => { const to = frameTo(c.s, a); return 'Move the song to ' + M.NOTE_NAMES[to.key] + ' ' + to.scale + ', every chord and note with it'; },
    gen: (c, r) => ({ move: Object.keys(KEY_MOVES)[rnd(r, 4)] }),
    run: (c, a) => { const from = { key: c.s.key || 0, scale: c.s.scale || 'MAJOR' }, to = frameTo(c.s, a);
      if (to.key === from.key && to.scale === from.scale) return [];
      /** @type {DocOp[]} */
      const ops = [O.set(['key'], to.key), O.set(['scale'], to.scale)];
      PS(c.s).forEach((pr, p) => { ops.push(O.set(CP(p), pr.chords.map(ch => H.modulateChord(ch, from, to)))); if (pr.home) ops.push(O.set(['progs', p, 'home'], H.modulateChord(pr.home, from, to))); });
      const move = (/** @type {Note[]} */ ns) => ns.map(n => Object.assign({}, n, { n: clamp(H.modulateNote(n.n, from, to), 0, 127) }));
      c.s.tracks.forEach((tr, t) => { if (tr.mode === 3 || tr.mode === 4) return; tr.patterns.forEach((pt, k) => {
        if (pt.notes.length) ops.push(O.set(['tracks', t, 'patterns', k, 'notes'], move(pt.notes)));
        (pt.subs || []).forEach((sb, j) => ops.push(O.set(['tracks', t, 'patterns', k, 'subs', j, 'vars'], sb.vars.map(v => Object.assign({}, v, { notes: move(v.notes) }))))); }); });
      Host.say('The song is in ' + M.NOTE_NAMES[to.key] + ' ' + to.scale + ' now. Its chords and notes went with it');
      return sync(c.s, ops); } },
  { id: 'prog.transpose', args: { d: 'int', p: 'int' }, label: 'TRANSPOSE THE SEQUENCE', icon: (c, a) => a.d < 0 ? 'down' : 'up', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s)[a.p].chords.length > 0, tip: (c, a) => 'Every chord of the sequence a step ' + (a.d < 0 ? 'down' : 'up') + '', gen: (c, r) => Object.assign(progArgs(c, r), { d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => sync(c.s, PS(c.s)[a.p].chords.map((ch, i) => { const n = Object.assign({}, ch); if (n.root) n.root = H.ROOTS[((H.rootPc(n,c.s)+a.d)%12+12)%12]; else { const m = /** @type {RegExpExecArray} */ (/^(b|#)?(.+)$/.exec(n.deg || 'I')), d = (H.DEGREES.indexOf(m[2]) + a.d + 7) % 7; n.deg = (m[1] || '') + H.DEGREES[d]; n.q = H.diatonic(H.DEGREES[d], c.s) === 'MIN' && n.q === 'MAJ' ? 'MIN' : H.diatonic(H.DEGREES[d], c.s) === 'MAJ' && n.q === 'MIN' ? 'MAJ' : n.q; } return O.set(CP(a.p, i), n); })) },
  { id: 'prog.new', args: {}, label: 'A NEW SEQUENCE', icon: 'newdoc', when: c => PS(c.s).length < 64, tip: 'A new chord sequence (I IV V I to start)', gen: () => ({}),
    run: (c, a) => { const id = newProgId(c.s), lib = a.lib != null ? libAt(c.s, a.lib) : null, chords = lib ? (lib.genre && lib.chords ? O.clone(lib.chords) : H.fromText(lib.text, lib.bars, c.s)) : H.fromText('I IV V I', 1, c.s); U.chords.p = PS(c.s).length; U.chords.sel = -1;
      const ops = [O.insert(['progs'], PS(c.s).length, { id, name: lib ? (lib.genre ? lib.name : lib.name.split(':')[0]).slice(0, 24) : 'SEQUENCE ' + (PS(c.s).length + 1), chords })];
      if (a.scene != null && c.s.scenes[a.scene]) ops.push(O.set(['scenes', a.scene, 'prog'], id)); return ops; } },
  { id: 'prog.library', args: { lib: 'int' }, label: (c, a) => (libAt(c.s, a.lib) || {}).name || 'A SEQUENCE', icon: 'star', when: (c, a) => !!libAt(c.s, a.lib) && PS(c.s).length < 64, tip: (c, a) => libAt(c.s, a.lib) ? 'A new sequence: ' + /** @type {ChordLibSeq} */ (libAt(c.s, a.lib)).text : '',
    gen: (c, r) => { const ok = A.chordLib(c.s).map((x, i) => x.head ? -1 : i).filter(i => i >= 0); return { lib: ok[rnd(r, ok.length)] }; }, run: (c, a) => /** @type {RunnableCommand} */ (C.get('prog.new')).run(c, a) },
  { id: 'prog.dup', args: { p: 'int' }, label: 'DUPLICATE THE SEQUENCE', icon: 'dup', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s).length < 64, tip: 'Copy this sequence', gen: progArgs,
    run: (c, a) => { const x = A.copyProg(c.s, a.p); U.chords.p = PS(c.s).length; return [O.insert(['progs'], PS(c.s).length, x)]; } },
  { id: 'prog.rename', args: { p: 'int' }, label: 'RENAME THE SEQUENCE', icon: 'rename', when: (c, a) => !!PS(c.s)[a.p], tip: 'Rename the sequence', prompt: { title: 'RENAME SEQUENCE', text: "The sequence's name:", value: (c, a) => PS(c.s)[a.p].name || 'SEQ ' + (a.p + 1), max: 24 }, gen: (c, r) => Object.assign(progArgs(c, r), { value: 'SEQ ' + rnd(r, 99) }),
    run: (c, a) => [O.set(['progs', a.p, 'name'], String(a.value).slice(0, 24))] },
  { id: 'prog.remove', args: { p: 'int' }, label: 'DELETE THE SEQUENCE', icon: 'trash', when: (c, a) => !!PS(c.s)[a.p] && PS(c.s).length > 1, tip: 'Delete the sequence', gen: progArgs,
    run: (c, a) => { const id = PS(c.s)[a.p].id; U.chords.p = 0; U.chords.sel = -1; return sync(c.s, c.s.scenes.map((sc, k) => sc.prog === id ? O.set(['scenes', k, 'prog'], undefined) : null).filter(x => x !== null).concat([O.remove(['progs'], a.p)])); } },
  { id: 'scene.prog', args: { k: 'int', p: 'int' }, label: 'THE SCENE\'S CHORDS', icon: 'chord', when: (c, a) => !!c.s.scenes[a.k] && !!PS(c.s)[a.p], tip: (c, a) => 'This scene plays ' + ((PS(c.s)[a.p] || {}).name || '') + '', gen: (c, r) => ({ k: rnd(r, c.s.scenes.length), p: rnd(r, PS(c.s).length) }),
    run: (c, a) => { const id = PS(c.s)[a.p].id; return (c.s.scenes[a.k].prog || PS(c.s)[0].id) === id ? [] : [O.set(['scenes', a.k, 'prog'], id)]; } },
  { id: 'menu.sceneProg', args: {}, label: 'CHORDS FOR THIS SCENE', icon: 'chord', tip: 'Choose the chord sequence this scene plays', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'chords.pick', args: { value: 'int' }, label: 'A SEQUENCE', noIcon: 'a choice', tip: 'The sequence to edit', get: () => U.chords.p, gen: (c, r) => ({ value: rnd(r, PS(c.s).length) }), run: (c, a) => { U.chords.p = clamp(a.value | 0, 0, PS(M.song).length - 1); U.chords.sel = -1; } },
]);
})();
