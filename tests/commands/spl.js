// The machine written in SPL (docs/STELLATE88.md 54): each ported part run as a script through the app's host, from
// an empty machine. A demo song: ui/spl/songs/NAME.spl, against the file made from it, ui/songs/NAME.json,
// both opened as the FILES page opens a song (A.setSong: the schema's defaults filled in), then compared on what plays:
// the song's settings, each track's sound, feel and mix, each pattern's notes and mangles, the sections in order.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, Doc = window.S88Doc;
  const root = path.join(__dirname, '..', '..', 'ui');
  // (a chord's numeral with its quality given: I and i are one chord to the engine, Chords.cpp)
  const deg = ch => ch && ch.q && typeof ch.deg === 'string' ? Object.assign({}, ch, { deg: ch.deg.toUpperCase() }) : ch;
  // (a note's slide and accent 0 where not given, schema.js; in any order)
  const notes = ns => ns.map(n => JSON.stringify(Object.assign({ g: 0, a: 0 }, n))).sort();
  // (an operator's engine is the voice model, read by a VOICE operator alone: on any other kind it says nothing)
  const sound = p => Array.isArray(p) ? p.map(sound) : p && p.ops ? Object.assign({}, p, { ops: p.ops.map(o => o.type === 'VOICE' ? o : Object.assign({}, o, { engine: 0 })) }) : p;
  /** what a song plays (drum tracks: their kit, not a patch; FOLLOW is for notes only) */
  const plays = s => ({
    song: { name: s.name, bpm: s.bpm, swing: s.swing, swingDiv: s.swingDiv, key: s.key, scale: s.scale, master: s.master, mix: s.mix, buses: s.buses, progs: s.progs.map(p => ({ chords: p.chords.map(deg), home: deg(p.home || p.chords[0]) })) }, // (no home: the first chord, schema.js)
    tracks: s.tracks.map(t => ({ name: t.name, mode: t.mode, level: t.level, pan: t.pan, sends: t.sends, human: t.human, groove: t.groove, div: t.div, inserts: t.inserts, eq: t.eq,
      follow: t.mode === 3 ? null : t.follow, sound: t.mode === 3 ? sound(t.kit) : sound(t.patch),
      pats: t.patterns.map(p => ({ name: p.name, len: p.len, notes: notes(p.notes), mangles: p.mangles, lanes: p.lanes, subs: (p.subs || []).map(u => Object.assign({}, u, { vars: u.vars.map(x => ({ rep: x.rep, notes: notes(x.notes) })) })) })) })),
    sections: s.sections.map(x => { const sc = s.scenes.find(c => c.id === x.scene) || {}; return { bars: x.bars, scene: sc.name, pats: sc.pats, prog: Math.max(0, s.progs.findIndex(p => p.id === sc.prog)) }; }), // (a scene without a sequence plays the first, A.progOfScene)
  });
  /** the first place two values part, as a path */
  const canon = (/** @type {any} */ v) => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(q => [q, o[q]])) : o);
  const apart = (x, y, p = '') => {
    if (canon(x) === canon(y)) return null; // (the same values: a field's place in its object plays no part)
    if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = apart(x[k], y[k], p + '.' + k); if (d) return d; } }
    return p + ': ' + String(JSON.stringify(x)).slice(0, 120) + ' (the script) against ' + String(JSON.stringify(y)).slice(0, 120) + ' (the file)';
  };
  for (const name of fs.readdirSync(path.join(root, 'spl', 'songs')).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')))
    T['spl: the demo song ' + name.toUpperCase().replace(/-/g, ' ') + ': its script and its file (tools/make_songs.js) play the same'] = async () => {
      const start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const r = await window.S88Spl.run(fs.readFileSync(path.join(root, 'spl', 'songs', name + '.spl'), 'utf8'), A.splHost);
        assert(r.ok, name + '.spl, line ' + r.line + ': ' + r.error);
        const made = V.clone(M.song);
        A.setSong(made); H.frames(1); const a = plays(V.clone(M.song));
        A.setSong(JSON.parse(fs.readFileSync(path.join(root, 'songs', name + '.json'), 'utf8'))); H.frames(1); const b = plays(V.clone(M.song));
        const d = apart(a, b); assert(!d, 'they part at ' + d);
      } finally { A.setSong(start); H.frames(1); }
    };
  T['spl: PLAYS INTO: a track by name or number, no loops; the link follows its track and goes with it; a script says it by name'] = async () => {
    const start = V.clone(M.song), E = window.S88Edits, X = window.S88SongSpl, into = t => M.song.tracks[t].playsInto ?? -1;
    try {
      A.setSong(X.build({ name: 'HANDS', bpm: 90, tracks: [{ name: 'BASS' }, { name: 'RIGHT', patch: { name: 'PIANO' } }, { name: 'LEFT', playsInto: 'RIGHT' }, { name: 'KIT', mode: 'DRUMS' }, { name: 'OTHER' }],
        scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0, 0, 0] }], sections: [{ scene: 's1', bars: 1 }] })); H.frames(1);
      assert(into(2) === 1 && M.song.tracks[2].patch.name === 'PIANO', 'named in the script; its own sound a copy, kept for when it is unlinked');
      const text = X.write(M.song); assert(/playsInto: "RIGHT"/.test(text) && !/^left\.patch/m.test(text), 'and written so, the piano once');
      assert.throws(() => X.build({ tracks: [{ name: 'A', playsInto: 'NOBODY' }] }), /no track has that name/);
      assert.throws(() => X.build({ tracks: [{ name: 'A', playsInto: 1 }, { name: 'B', playsInto: 0 }] }), /plays into another track/);
      assert(!C.can('track.playsInto', { t: 1, value: 1 }) && /LEFT plays into RIGHT/.test(C.whyNot('track.playsInto', { t: 1, value: 1 })), 'what others play into cannot play into another');
      assert(!C.can('track.playsInto', { t: 0, value: 3 }) && !C.can('track.playsInto', { t: 0, value: 1 }) && !C.can('track.playsInto', { t: 0, value: 4 }), 'nor into one that does, itself, or a kit');
      const r = await window.S88Spl.run('track.select track=4\ntrack.playsInto value="RIGHT"', A.splHost); assert(r.ok && into(4) === 1, 'the command, by name: ' + r.error);
      assert.deepStrictEqual(E.handsOf(M.song, 1), [2, 4]);
      Doc.dispatch(E.moveTrack(M.song, 1, 3)); assert(M.song.tracks[3].name === 'RIGHT' && into(1) === 3 && into(4) === 3, 'moved: they follow');
      Doc.dispatch(E.duplicateTrack(M.song, 1)); assert(M.song.tracks[4].name === 'RIGHT' && into(1) === 4 && into(2) === 4 && into(5) === 4, 'a source copied: both play into it');
      Doc.dispatch(E.removeTrack(M.song, 0)); assert(into(0) === 3 && into(1) === 3 && into(4) === 3, 'one before it removed');
      Doc.dispatch(E.removeTrack(M.song, 3)); assert(M.song.tracks.every(t => (t.playsInto ?? -1) < 0), 'it is removed: they play their own');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    } finally { A.setSong(start); H.frames(1); }
  };
  // what the demo songs' scripts lean on: a sung line in one note.add, SAME WORDS AS counted as vid.from counts, and
  // FOLLOW on a drum track (OFF from the start, OFF taken, the rest refused)
  T['spl: a line that is nearly right is told how to write it'] = async () => {
    const said = async (/** @type {string} */ src) => String((await window.S88Spl.run(src, A.splHost)).error);
    for (const [src, want] of [['song.bpm 124', 'song.bpm is given its value by name: song.bpm value=124'], ['track.select "KEYS"', 'track.select is given its track by name: track.select track="KEYS"'],
      ['tempo 124', 'What is tempo? The command is song.bpm'], ['volume 90', 'The command is track.level'], ['mute', 'The command is track.mute'], ['play', 'The command is transport.play'],
      ['key.set value=1', 'There is no command key.set. Did you mean song.key?'], ['song.tempo value=9', 'Did you mean song.bpm?'], ['pattern.' + 'len value=32', 'Did you mean pattern.length?'], ['tarck.mute', 'Did you mean track.mute?'], ['insret.add', 'Did you mean insert.add?'],
      ['song.zebra', 'There is no command song.zebra'], ['zebra', 'What is zebra?']]) { const e = await said(src); assert(e.endsWith(want), src + ': ' + e); }
  };
  T['spl: note.add writes the words, track.wordsFrom counts tracks from 1, a drum track follows nothing'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      const drums = M.song.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0);
      assert(drums.length && drums.every(i => M.song.tracks[i].follow === 'OFF'), 'the empty machine\'s drum tracks follow nothing: ' + drums.map(i => M.song.tracks[i].follow));
      const r = await window.S88Spl.run([
        'track.follow track=' + drums[0] + ' value=0',
        'track.select track=2', 'pattern.length value=16',
        'note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}, {s: 4, n: 55, l: 2}, {s: 8, n: 64, l: 4, w: "home"}] words="wea- ther"',
        'track.select track=3', 'note.add notes=[{s: 0, n: 48, l: 2}]', 'track.wordsFrom value=3',
      ].join('\n'), A.splHost);
      assert(r.ok, 'line ' + r.line + ': ' + r.error);
      const ns = M.song.tracks[2].patterns[M.song.tracks[2].cur].notes, w = ns.map(n => n.w || '');
      assert.deepStrictEqual(w, ['wea-', 'ther', '', 'home'], 'a syllable an onset (the chord\'s top note), a note\'s own word kept: ' + JSON.stringify(w));
      assert.strictEqual(M.song.tracks[3].wordsFrom, 2, 'value=3 is the third track (index 2), as vid.from counts');
      assert.strictEqual(C.describe('track.wordsFrom', {}).value, 3, 'and the control shows the same number');
      assert(C.exec('track.wordsFrom', { value: 0 }) !== false && M.song.tracks[3].wordsFrom === -1, 'value=0: its own words');
      assert(C.exec('track.wordsFrom', { value: 4 }) !== false && M.song.tracks[3].wordsFrom === -1, 'itself: no choice, its own');
      const byName = await window.S88Spl.run('track.wordsFrom value="' + M.song.tracks[2].name + '"', A.splHost);
      assert(byName.ok && M.song.tracks[3].wordsFrom === 2, 'a track by its name: ' + byName.error);
      assert(!C.can('track.follow', { t: drums[0], value: 1 }) && /drum track follows nothing/.test(C.whyNot('track.follow', { t: drums[0], value: 1 })), 'DEGREE on a drum track: refused, and why');
      const bad = await window.S88Spl.run('track.select track=' + drums[0] + '\nnote.add notes=[{s: 0, n: 0}] words="la"', A.splHost);
      assert(!bad.ok, 'words on a drum track: refused');
    } finally { A.setSong(start); H.frames(1); }
  };
  // SCRIPT's editor: line numbers, colours by kind, the caret's line, brackets, an error marked on its line, the keys
  // (Enter keeps the indent, Tab and shift-Tab indent and outdent the lines selected), FIND, undo
  const editor = () => { const U = H.U; H.page('design'); window.S88C.exec('design.tool', { value: 6 }); H.frames(2); return U; };
  T['spl-editor: the colours by kind: keywords, numbers, strings, comments, commands, functions'] = () => {
    const src = 'say 1  # hi\nsong.bpm value=124\nlet b = max(1, 2)\nsay "X " + b\nmangle M\nend\n', k = window.S88Spl.paint(src), at = w => k[src.indexOf(w)];
    assert.deepStrictEqual([at('say'), at('1  #'), at('# hi'), at('song.bpm'), at('124'), at('let'), at('max'), at('"X '), at('mangle'), at('b\nmangle'), at('value')], [1, 2, 4, 5, 2, 1, 6, 3, 7, 0, 0]);
    assert.strictEqual(k.length, src.length, 'a kind a character');
    assert.strictEqual(window.S88Spl.paint('say "open').length, 9, 'a broken line coloured as far as it reads');
  };
  T['spl-editor: spelling hints keep the failing line and decline ambiguous guesses'] = async () => {
    const P = window.S88Spl;
    const source = fs.readFileSync(path.join(root, 'spl', A.splPaths['effects/tremolo'] + '.spl'), 'utf8');
    const parsed = P.parse(source.replace('DEPTH *', 'DETPH *'));
    assert(!parsed.ok && parsed.line === source.split('\n').findIndex(line=>line.includes('DEPTH *'))+1 && parsed.error.includes('Did you mean DEPTH?'), JSON.stringify(parsed));
    const run = src => P.run(src, A.splHost);
    const cmd = await run('song.bpmx value=90');
    assert(!cmd.ok && !cmd.cmds && cmd.line === 1 && cmd.error.includes('song.bpm?'), JSON.stringify(cmd));
    const local = await run('let colour = 1\nsay coluor');
    assert(!local.ok && local.line === 2 && local.error.includes('colour?'), JSON.stringify(local));
    const tied = await run('let blue = 1\nlet glue = 2\nsay flue');
    assert(!tied.ok && !tied.error.includes('Did you mean'));
    const lib = await run('use "panels"\nlet x = slidr()');
    assert(!lib.ok && lib.error.includes('slider?'), JSON.stringify(lib));
  };
  T['spl-editor: a failed new-song study restores the song, selection, undo and redo'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),track=U.track,design={...U.design};
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('song.bpm',{value:137}); C.exec('song.swing',{value:61}); Doc.undo();
      V.selectTrack(3);
      const before=JSON.stringify(M.song),past=Doc.history.slice(),future=Doc.future.slice();
      const result=await A.splRun('use "studios"\nsong.init\nlet delta = 60\ntool(1,"TAPE LOOP",{length:40})\ntool(2,"PLATE",{decay:delta*2})');
      assert(!result.ok && result.line===5 && result.cmds>0,result.error);
      assert.match(result.error,/PLATE DECAY/);
      assert.strictEqual(M.song.bpm,137);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.strictEqual(U.track,3);
      assert.deepStrictEqual(Doc.history,past);assert.deepStrictEqual(Doc.future,future);
      assert(Doc.knows());
      Doc.redo();assert.strictEqual(M.song.swing,61);
      for (let i=0;i<205;i++) {Doc.seal(); C.exec('song.bpm',{value:137+i%2});}
      const full=Doc.history.slice();
      const failed=await A.splRun('song.init\nsong.bpm value=93\nfail "Stopped"');
      assert.match(failed.error,/Song restored/);
      assert.strictEqual(Doc.history.length,200);
      assert.strictEqual(Doc.history[0],full[0]);
      assert.strictEqual(Doc.history.at(-1),full.at(-1));
      const success=await A.splRun('song.init\nsong.bpm value=99');
      assert(success.ok);assert.strictEqual(M.song.bpm,99);
      Doc.undo();assert.strictEqual(M.song.bpm,137);assert.strictEqual(M.song.swing,61);
    } finally {Doc.load(song);V.selectTrack(track);Object.assign(U.spl,saved);Object.assign(U.design,design);H.frames(1);}
  };
  T['spl-editor: an intervening edit prevents a failed study from rewinding someone else’s work'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),host=A.splHost,exec=host.exec;
    try {
      await C.exec('song.init',{},{confirmed:true}); C.exec('song.bpm',{value:137});
      let release;
      host.exec=(id,args)=>{
        const result=exec(id,args);
        return id==='song.init'?new Promise(resolve=>{release=()=>resolve(result);}):result;
      };
      const pending=A.splRun('song.init\nfail "Stopped"');
      C.exec('song.swing',{value:65});
      release();
      const r=await pending;
      assert(!r.ok && !r.error.includes('restored'));
      assert.strictEqual(M.song.swing,65);
      Doc.undo();assert.strictEqual(M.song.bpm,120,'the swing edit is independent');
      Doc.undo();assert.strictEqual(M.song.bpm,137);
    } finally {host.exec=exec;Doc.load(song);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['spl-editor: a library wait never captures a separate edit in Run'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song),host=A.splHost,lib=host.lib;
    try {
      await C.exec('song.init',{},{confirmed:true});
      let release;
      host.lib=()=>new Promise(resolve=>{release=resolve;});
      const pending=A.splRun('use "slow"\nsong.bpm value=135');
      C.exec('song.swing',{value:65});
      release('def noop()\n  return 0\nend');
      assert((await pending).ok);
      Doc.undo();assert.strictEqual(M.song.bpm,120);
      assert.strictEqual(M.song.swing,65);
      Doc.undo();assert.notStrictEqual(M.song.swing,65);
    } finally {host.lib=lib;Doc.load(song);Object.assign(U.spl,saved);H.frames(1);}
  };
  T['spl-editor: Loss controls share names, units and errors with the machine panels'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song);
    const tab=s=>A.splComplete(s,s.length);
    const lead='loss.set loop=0 key="';
    try {
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song);
      assert.equal(tab(lead+'playb').insert,'ack');
      assert.equal(tab(lead+'target" value="Play').insert,'back');
      assert.equal(tab(lead+'speed" value="3.75 ').insert,'ips');
      assert.equal(tab(lead+'speed" value="3.7 ips').insert,'');
      assert.equal(tab('# '+lead+'target" value="Play').insert,'');
      const tip=lead+'playback" value="50%"';
      assert.match(A.splCallHint(tip,tip.length),/octave down/);
      for(const [bad,pattern] of [['playbak" value=100',/playback/],['speed" value="50%"',/3.75 ips/],
          ['playback" value=375',/50%/],['target" value="speed"',/Drift/],['period" value=-3',/Hz/]]) {
        const src='song.bpm value=140\nif 1\n  '+lead+bad+'\nend';
        const issue=A.splInspect(src);
        assert.equal(issue.line,3);
        assert.match(issue.error,pattern);
        const r=await A.splRun(src);
        assert(!r.ok && r.line===3 && !r.cmds,r.error);
        assert.equal(JSON.stringify(M.song),before);
      }
      const r=await A.splRun('loss.length loop=0 tracks=1 value="1 bar"\n'+
        ['medium" value="Tape"', 'playback" value="50%"', 'speed" value="3.75 ips"',
         'copy" value="Freeze"', 'target" value="Playback"', 'amount" value="40%"',
         'period" value="3 beats"'].map(s=>lead+s).join('\n'));
      assert(r.ok,r.error);
      const {medium,playback,speed,copy,target,amount,period}=M.song.loss[0];
      assert.deepEqual([medium,playback,speed,copy,target,amount,period],[1,50,375,0,6,40,12]);
      Doc.undo(); assert.equal(JSON.stringify(M.song),before);
      const dynamic=await A.splRun('let rate=376\n'+lead+'speed" value=rate');
      assert(!dynamic.ok && dynamic.line===2 && /3\.75 ips/i.test(dynamic.error),dynamic.error);
    } finally {Doc.load(song);Object.assign(U.spl,saved);}
  };
  T['spl-editor: a command or an argument there is not is said as it is typed'] = () => {
    for (const [src, line, pattern] of [['song.bpm value=90\nsong.bmp value=90', 2, /Did you mean song\.bpm/], ['song.bpm valeu=90', 1, /Try value= instead of valeu=/], ['if 0\n  no.such.thing\nend', 2, /./]]) {
      const r = A.splInspect(src); assert(!r.ok && r.line === line && pattern.test(r.error), src + ': ' + r.line + ' ' + r.error);
    }
    assert(A.splInspect('song.bpm value=90').ok);
  };
  T['spl-editor: capture lengths use the Record labels and catch mistakes before edits'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song);
    const lead='loss.length loop=0 tracks=1 value="';
    const tab=s=>A.splComplete(s,s.length);
    try {
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song);
      assert.equal(tab(lead+'2 ba').insert,'rs');
      assert.equal(tab(lead+'5 bars').insert,'');
      assert.equal(tab('insert.duration track=0 slot=0 value="1 ba').insert,'r');
      for (let n=1;n<=64;n++) assert.equal(A.durationWords.get('loss.length')[A.durationName(n).toLowerCase()],n);
      assert.equal(tab(lead+'dotted 1/8').insert,'');
      assert.equal(tab('# '+lead+'2 ba').insert,'');
      assert.match(A.splCallHint(lead+'2 bars"',lead.length+7),/Loss +2 bars +32 steps/);
      for (const invalid of [lead+'5 bars"',lead+'Free"','insert.duration track=0 slot=0 value="2 bars"']) {
        const src='song.bpm value=72\nif 1\n  '+invalid+'\nend';
        assert.equal(A.splInspect(src).line,3);
        const r=await A.splRun(src);
        assert(!r.ok && r.line===3 && !r.cmds,r.error);
        assert.equal(JSON.stringify(M.song),before);
      }
      const r=await A.splRun('let length="Dotted 1/8"\n'+lead+'2 bars"\nloop.length loop=1 value=length');
      assert(r.ok,r.error);
      assert.equal(M.song.loss[0].length,32);
      assert.equal(M.song.loss[1].inputSteps,3);
      Doc.undo(); assert.equal(JSON.stringify(M.song),before);
    } finally {Doc.load(song);Object.assign(U.spl,saved);}
  };
  T['spl-editor: studio measurements match every displayed setting and reject invalid units before edits'] = async () => {
    const U=editor(), saved={...U.spl}, song=V.clone(M.song), track=U.track, design={...U.design};
    const top='use "studios"\n', lead=top+'tool(1, "TAPE LOOP", ';
    const hint=s=>A.splCallHint(s,s.length);
    try {
      let knobs=0;
      for (const family of A.STUDIOS) for (const tool of family.tools) {
        for (const c of A.studioControlsOf(tool)) if (c.unit) {
          knobs++;
          for (let n=0;n<=100;n++) {
            const text=A.faceValue(c,n,100);
            assert.equal(window.S88Spl.knobValue(c,text).value,n,tool.name+' '+c.label+' '+n+' '+text);
          }
        }
      }
      assert.equal(knobs,33);
      assert.match(hint(lead+'{length: "500ms"'),/^63 = 507ms/);
      assert.match(hint(lead+'{length: "500ms'),/^63 = 507ms/);
      const tab=s=>A.splComplete(s,s.length);
      assert.equal(tab(lead+'{length: "500m').insert,'s');
      assert.equal(tab(lead+'[".5').insert,'s');
      assert.equal(tab(lead+'[1, "60').insert,'%');
      assert.equal(tab(lead+'{length: "1 ba').insert,'r');
      assert.match(hint(lead+'{length: "1 bar"'),/Four echoes per turn, 1 beat apart/);
      assert.equal(tab(lead+'{tone: "2k').insert,'Hz');
      assert.equal(tab(lead+'{tone: "50').insert,'');
      assert.deepStrictEqual(tab(top+'tool(1,"WOBBULATOR", [1,2,"0.01').list,[]);
      assert.deepStrictEqual([...tab(top+'tool(1,"RING MODULATOR",["20').list],[]);
      assert.match(hint(lead+'[".5 s"'),/^63 = 507ms/);
      const code=lead+'{tone: "1.5kHz"})';
      assert.match(A.splCallHint(code,code.indexOf('kHz')),/^31 = .*Hz/);
      await C.exec('song.init',{},{confirmed:true});
      const before=JSON.stringify(M.song), history=Doc.history.length;
      for (const text of ['12','-1ms','0.01s','1.6s','1..2ms','Hz','8Hz','NaNms','500ms!','1e3ms']) {
        for (const src of [top+'song.bpm value=72\ntool(1,"TAPE LOOP",{\nlength:"'+text+'"})',
          top+'let x="'+text+'"\ntool(1,"TAPE LOOP",[x])']) {
          const r=await A.splRun(src);
          assert(!r.ok && r.cmds===0,r.error);
          assert.match(r.error,/LENGTH.*80ms.*1500ms/);
          assert.equal(r.line,src.split('\n').length);
        }
      }
      assert.equal(JSON.stringify(M.song),before);
      assert.equal(Doc.history.length,history);
      const run=async s=>{const r=await A.splRun(top+s);assert(r.ok,r.error);};
      const settings=()=>A.inserts(M.song.tracks[1]).map(i=>i.p);
      await run('tool(1,"TAPE LOOP",{length:"500ms",tone:"1.5 kHz",again:"95%",mix:42})');
      assert.deepStrictEqual(settings(),[[63,100,31,42]]);
      V.undo();assert.equal(JSON.stringify(M.song),before);
      V.redo();
      await run('let size = "400ms"\ntool(1,"GRAIN CLOUD",[size,"1x","5ms","0.5s"])');
      assert.deepStrictEqual(settings()[1],[100,50,0,100]);
      await run('tool(1,"TAPE LOOP",{length:"1 bar",mix:42})');
      assert.equal(A.tapeDuration({t:1,slot:2}),16);
      assert.equal(settings()[2][3],42);
      V.undo();
      await run('let time = "Dotted 1/8"\ntool(1,"TAPE LOOP",[time])');
      assert.equal(A.tapeDuration({t:1,slot:2}),3);
      V.undo();
      await run('tool(1,"TAPE LOOP",{length:"1/4"})');
      assert.equal(A.tapeDuration({t:1,slot:2}),4);
    } finally {V.setSong(song);V.selectTrack(track);Object.assign(U.spl,saved);Object.assign(U.design,design);H.frames(1);}
  };
  T['spl: a command takes a note by its name, in a list too, and says what is no note'] = async () => {
    const before=structuredClone(M.song), was=V.track;
    try {
      const run=s=>A.splRun(s), ok=async s=>{const r=await run(s);assert(r.ok,r.error);};
      V.selectTrack(1);
      const p=()=>M.song.tracks[1].patterns[0];
      await ok('pattern.clear');
      await ok('note.add notes=[{s:0,n:"c4"},{s:4,n:"eb4"},{s:8,n:67}]');
      assert.deepStrictEqual(p().notes.map(n=>n.n),[60,63,67]);
      await ok('note.edit note=0 pitch="f#4"');assert.equal(p().notes[0].n,66);
      await ok('note.edit note=0 pitch=60');assert.equal(p().notes[0].n,60);
      await ok('sub.add step=0 length=4 low="c4" high="c5"');
      const u=p().subs.at(-1);assert.deepStrictEqual([u.lo,u.hi],[60,72]);
      await ok('song.modulate key="Bb"');assert.equal(M.song.key,10);
      assert.match((await run('note.edit note=0 pitch="h4"')).error,/no note/);
      assert.match((await run('song.modulate key="q"')).error,/no key/);
      await ok('pattern.clear');
      await ok('note.add notes=[[0,"eb4",4],[4,"Bb3"]]');
      assert.deepStrictEqual(p().notes.map(n=>n.n),[63,58],'in rows too');
    } finally {V.setSong(before);V.selectTrack(was);H.frames(1);}
  };
  return T;
};
