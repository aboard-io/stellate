// THE CONSOLE (docs/STELLATE88.md 54): lines typed and run, each one undo step; the session keeping names between lines;
// a block gathered to its end; the console's words (help, ?, where, alias, !n); a part entered and left, its commands
// taking their track from it; the playing words.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, K = window.S88K, A = window.S88App, C = window.S88C, Doc = window.S88Doc, U = window.S88State.U;
  /** @param {{ k: string; s: string }} e */
  const notIn = e => e.k !== 'in';
  /** @param {{ k: string; s: string }} e */
  const msgOf = e => e.s;
  const said = () => U.console.log.filter(notIn).map(msgOf);
  /** @param {string} l */
  const run = async l => { U.console.log.length = 0; const r = await A.consoleLine(l); H.frames(1); return r; };
  T['console: a test written line by line, run again when what it tests changes, and the machine\'s own by name'] = async () => {
    A.consoleReset();
    const before = JSON.stringify(M.song);
    const up = async (/** @type {number} */ n) => { for (const l of ['def up(p)', 'return p + ' + n, 'end']) await run(l); };
    await up(7);
    await run('test "a fifth" for p in [48, 60]');
    await run('expect up(p) - p is 7');
    assert((await run('end')).ok, said().join('|'));
    assert(said().some((/** @type {string} */ s) => /ok {2}.*a fifth/.test(s)), said().join('|'));
    await up(6);
    assert(!(await run('test')).ok);
    assert(said().some((/** @type {string} */ s) => /1 of 1 failed/.test(s)), said().join('|'));
    assert((await run('test theory')).ok, said().join('|'));
    assert(said().some((/** @type {string} */ s) => /^All \d+ passed$/.test(s)), said().join('|'));
    assert(!(await run('test nothing at all')).ok);
    assert.strictEqual(JSON.stringify(M.song), before);
    A.consoleReset();
  };
  T['console: record picture controls as readable SPL and replay on a second clip in one undo'] = async () => {
    const song=V.clone(M.song), vid=A.vid, ui={...vid.ui()}, paint={...A.paint.ui()}, script={...U.spl}, tool=U.design.tool;
    A.consoleReset();
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('paint.new'); const slot=A.paint.ui().slot;
      for (const bar of [0,2]) C.exec('vid.place',{ch:0,bar,slot});
      await run('macro start repeat'); assert(!A.macroRecording());
      await run('macro start turn'); assert(A.macroRecording(),said().join('|'));
      C.exec('vid.sel',{ch:0});
      C.exec('vid.mangle',{k:0,value:A.clipTools.findIndex(t=>t.name==='11-mirror')+1});
      C.exec('vid.mangle',{k:0,value:A.clipTools.findIndex(t=>t.name==='16-bounce')+1});
      for (const value of [104,132,170]) C.exec('vid.fader',{ch:0,value});
      assert.strictEqual(A.macroRecording(),'REC turn 3');
      const pre=JSON.stringify(M.song);
      await run('macro stop');
      assert.strictEqual(JSON.stringify(M.song),pre);
      assert(A.splOpenItems(()=>{}).some(item=>item.args?.name==='macros/turn'));
      assert(A.consoleComplete('open macros/tu').text.startsWith('open macros/turn'));
      const src=A.macroSource('turn');
      assert(src,said().join('|'));
      const host=window.S88Host, save=host.download;
      let saved;
      try {
        host.download=(file,bytes)=>{saved=[file,Buffer.from(bytes).toString()];return true;};
        await run('macro save turn');
        assert.deepStrictEqual(saved,['turn.spl',src]);
      } finally { host.download=save; }
      assert(src.includes('vid.mangle mirror=1') && src.includes('alternate=1'),src);
      assert(!src.includes('k=') && !src.includes('vid.sel') && !src.includes('104'),src);
      assert.strictEqual(src.match(/vid.fader/g).length,1);
      C.exec('vid.fader',{ch:0,value:255});
      vid.ui().cue=1;
      const before=JSON.stringify(M.song), h=Doc.history.length;
      assert((await run('turn()')).ok,said().join('|'));
      assert.strictEqual(Doc.history.length,h+1);
      assert.deepStrictEqual(vid.cues(M.song)[1].mangle,vid.cues(M.song)[0].mangle);
      assert.strictEqual(vid.chan(M.song,0).fader,170);
      V.undo(); assert.strictEqual(JSON.stringify(M.song),before);
      await run('macro start turn'); assert(!A.macroRecording());
      await run('open macros/turn'); assert.strictEqual(U.spl.src,src);
      assert((await A.splRun(src)).ok);
      assert.strictEqual(vid.cues(M.song)[1].mangle.mirror,1);
      V.undo(); assert.strictEqual(JSON.stringify(M.song),before);
      await run('macro start snapshot');
      C.exec('vid.mangle',{k:0,value:A.clipTools.findIndex(t=>t.name==='23-adjust')+1});
      await run('macro stop');
      const snapshot=A.macroSource('snapshot');
      assert(snapshot && snapshot.includes('mirror=1') && snapshot.includes('alternate=1'),snapshot);
      assert(!snapshot.includes('here.clip') && !snapshot.includes('value='),snapshot);
      A.consoleReset(); assert(A.macroSource('turn') === src);
    } finally { A.consoleReset(); window.S88Scripts.drop('turn'); window.S88Scripts.drop('snapshot'); A.setSong(song); U.vid=ui; U.paint=paint; U.spl=script; U.design.tool=tool; H.frames(1); }
  };
  T['console: record Motion key times and loop settings, cancel and ignore unrelated commands'] = async () => {
    const song=V.clone(M.song), motion={...A.motion.ui()};
    A.consoleReset();
    try {
      await C.exec('song.init',{},{confirmed:true});
      await run('macro start privname');
      C.exec('song.name',{value:'PRIVATE'});
      await run('macro stop'); assert(A.macroSource('privname')?.includes('song.name value="PRIVATE"'));
      window.S88Scripts.drop('privname');
      await run('macro start tmp'); assert(A.macroRecording());
      await run('macro cancel'); assert(!A.macroRecording());
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1,bars:1});
      C.exec('motion.add',{kind:'BOX',x:40,y:100,w:12,h:12,col:2});
      await run('macro start slide');
      for(const t of [0,8]) {
        C.exec('motion.at',{value:t});
        for(const x of [10,30,50]) C.exec('motion.key',{x:x+t,y:70});
      }
      C.exec('loss.send',{k:0,t:0,value:35});
      C.exec('loss.set',{k:0,key:'bits',value:8});
      for(const value of [90,50,25]) C.exec('loss.dry',{value});
      await run('macro stop');
      const src=A.macroSource('slide');
      assert(src && src.includes('motion.at value=8') && src.includes('x=58') && !src.includes('x=30'),src || said().join('|'));
      assert(src.includes('key="bits"') && !src.includes('PRIVATE'),src);
      C.exec('motion.add',{kind:'BOX',x:20,y:30,w:8,h:8,col:3});
      C.exec('loss.set',{k:0,key:'bits',value:16});
      assert(src.includes('loss.dry value=25') && !src.includes('loss.dry value=90'),src);
      C.exec('loss.dry',{value:100});
      assert((await run('slide()')).ok,said().join('|'));
      assert.strictEqual(M.song.loss[0].bits,8);
      assert.strictEqual(M.song.lossDry,25);
      assert(A.motion.shape(M.song).keys.some(k=>k.t===8 && k.x===58));
    } finally { A.consoleReset(); window.S88Scripts.drop('slide'); A.setSong(song); Object.assign(A.motion.ui(),motion); H.frames(1); }
  };
  T['console: a line is one undo step named by it, the session keeps its names, a block runs at its end'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const bpm = M.song.bpm, h = Doc.history.length;
      assert((await run('song.bpm value=' + (bpm === 100 ? 101 : 100))).ok, 'a command ran');
      assert(Doc.history.length === h + 1 && /^song\.bpm/.test(Doc.history[h].label), 'one undo step, named by the line: ' + (Doc.history[h] || {}).label);
      await run('let n = 3'); await run('for i in 0..n');
      assert(U.console.more.length === 1 && / \.\.\.$/.test(A.consolePrompt()), 'a block gathers');
      await run('say "PASS " + i'); await run('end');
      assert(said().join('|') === 'PASS 0|PASS 1|PASS 2', 'the block ran with the name the line before made: ' + said().join('|'));
      assert(/for i in 0..n\nsay/.test(U.console.hist[U.console.hist.length - 1]), 'the block is one line of the history');
      await run('undo'); assert(M.song.bpm === bpm, 'undo, as a word');
      await run('nosuch.cmd'); assert(U.console.log.some(e => e.k === 'err' && /There is no command/.test(e.s)), 'an error is said');
      await run('? song.bpm'); assert(said().some(s => /^TEMPO: \d+/.test(s)), '? says what it is now: ' + said().join('|'));
      await run('? scene.launch'); assert(said().some(s => /SAY WHICH: scene=/.test(s)), '? asks for what is missing');
      await run('help track'); assert(said().some(s => /^track\.mute track=int/.test(s)), 'help lists a part\'s commands with their arguments');
      await run('alias zz = song.bpm value=133'); await run('zz'); assert(M.song.bpm === 133, 'a short form of one\'s own');
      await run('alias zz ='); await run('!' + U.console.hist.length); assert(said().some(s => /^= /.test(s)), '!n runs a line again');
    } finally { A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: in a track, its commands take the track; out leaves it; ls and lx loop a scene and a section'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const t = M.song.tracks.length - 1, nm = M.song.tracks[t].name;
      await run('in track ' + nm); assert(U.track === t && A.consolePrompt().includes(nm), 'in: the track chosen, the prompt shows it: ' + A.consolePrompt());
      const was = !!M.song.tracks[t].mute; await run('track.mute'); assert(!!M.song.tracks[t].mute !== was, 'track.mute took the track from the part');
      await run('out'); assert(!U.console.at.length, 'out');
      await run('in nothing here'); assert(U.console.log.some(e => e.k === 'err'), 'a part it has not got');
      await run('ls 0'); assert(C.describe('transport.loop').on, 'ls 0 loops the first scene');
      if (M.song.sections.length) { await run('in 1 loop'); assert(U.console.at[0].kind === 'section' && C.describe('transport.loop').on, 'in 1 loop: the first section, looping'); }
      await run('s'); assert(A.chart().state === 'STOPPED', 's: stop, a short form');
      await run('where'); assert(said().some(s => /^PAGE /.test(s)), 'where');
    } finally { C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: composing: a line of notes written and heard, a selection shown and moved, harmonized, links followed, each one undo step'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4 && x.patterns && x.patterns.length);
      assert(t >= 0, 'a melodic track');
      const pat = () => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0]; };
      const ns = sp => pat().notes.filter(x => x.s >= sp[0] && x.s < sp[1]).map(x => [x.s, x.n, Math.round(x.l)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      await run('in track ' + (t + 1)); await run('at bar 1');
      const h = Doc.history.length;
      assert((await run('= c4 d e g')).ok && JSON.stringify(ns([0, 16])) === JSON.stringify([[0, 60, 4], [4, 62, 4], [8, 64, 4], [12, 67, 4]]), 'a bar written as four notes: ' + JSON.stringify(ns([0, 16])));
      assert(Doc.history.length === h + 1, 'one undo step');
      assert(said().some(s => /^BAR 1: c4? d e g$/.test(s)) && said().some(s => /^\[1\] HEAR/.test(s)), 'said back, and what next as links: ' + said().join('|'));
      await run('sel bar 1'); await run('show'); assert(said().some(s => /: c4? d e g$/.test(s)), said().join('|'));
      await run('up 2'); assert(JSON.stringify(ns([0, 16]).map(x => x[1])) === '[62,64,66,69]', 'up 2: ' + JSON.stringify(ns([0, 16])));
      await run('undo'); assert(JSON.stringify(ns([0, 16]).map(x => x[1])) === '[60,62,64,67]', 'undone whole');
      await run('harm'); assert(ns([0, 16]).length === 8, 'harm: a voice a third above: ' + JSON.stringify(ns([0, 16])));
      await run('1'); assert(said().some(s => /^= hear/.test(s)) && said().some(s => /^HEARING BAR 1/.test(s)), 'a number follows its link: ' + said().join('|'));
      await run('undo'); await run('2'); assert(U.console.log.some(e => e.k === 'err'), 'a link is the last line\'s alone');
      await run('style intervals'); await run('show'); assert(said().some(s => /: c4? (\+2 \+2 \+3|\^1 \^1 \^2)$/.test(s)), said().join('|'));
      await run('style tracker'); await run('show'); assert(said().some(s => /: C-4 \.\.\. /.test(s)), said().join('|'));
      await run('style notes');
      const pv = A.consolePreview('= c5 c c c');
      assert(pv && pv.notes.filter(x => x.s < 16).length === 4 && pv.to - pv.from >= 16 && pv.ghost.length === 4 && pv.ghost[0].n === 72 && !pv.error, 'the roll: the notes, and the line typed as ghosts over them: ' + JSON.stringify(pv));
      assert(A.consolePreview('= c [d')?.error, 'the roll: a line that does not read says why');
      await run('copy'); await run('paste at bar 2');
      if (pat().len >= 32) assert(JSON.stringify(ns([16, 32]).map(x => [x[0] - 16, x[1]])) === JSON.stringify(ns([0, 16]).map(x => [x[0], x[1]])), 'pasted a bar on');
      await run('sel bar 1'); await run('del'); assert(!ns([0, 16]).length, 'del empties the selection');
      const d = M.song.tracks.findIndex(x => x.mode === 3);
      if (d >= 0) { await run('in track ' + (d + 1)); await run('= c d'); assert(U.console.log.some(e => e.k === 'err' && /DRUM/.test(e.s)), 'a drum track is refused, saying why'); }
    } finally { A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  T['console: fugue: a figure selected becomes a fugue, a voice a melodic track, one undo step; develop adds the mangles'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const mel = M.song.tracks.map((x, i) => i).filter(i => M.song.tracks[i].mode !== 3 && M.song.tracks[i].mode !== 4 && (M.song.tracks[i].patterns || []).length);
      assert(mel.length >= 3, 'three melodic tracks');
      const pat = t => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0]; };
      await run('in track ' + (mel[0] + 1)); await run('at bar 1'); await run('sel bar 1'); await run('= c4 [d e] f [e d]');
      const h = Doc.history.length;
      assert((await run('fugue 3 develop')).ok && said().some(s => /^A FUGUE IN 3 VOICES/.test(s)), 'said: ' + said().join('|'));
      assert(Doc.history.length === h + 1, 'one undo step');
      const len = pat(mel[0]).len;
      assert(len === 64 && mel.slice(0, 3).every(t => pat(t).len === len && pat(t).notes.length >= 6), 'each voice written, its first four bars in the pattern');
      assert(mel.slice(0, 3).every(t => M.song.tracks[t].patterns.some(q => q.name === 'FUGUE 2' && q.notes.length > 0)), 'the bars after them in each voice\'s FUGUE 2');
      assert(pat(mel[1]).notes.every(x => x.s >= 16), 'the second voice enters a bar later');
      const ms = pat(mel[0]).mangles || [];
      assert(ms.some(m => m.type === 'HUMANIZE') && ms.some(m => m.type === 'DEVELOP'), 'develop: the mangles: ' + ms.map(m => m.type).join(' '));
      assert(U.track === mel[0], 'back on the first voice');
      await run('undo'); assert(pat(mel[1]).len !== len || !(pat(mel[1]).mangles || []).some(m => m.type === 'DEVELOP'), 'undone whole');
      await run('sel bar 1'); await run('del'); await run('fugue'); assert(U.console.log.some(e => e.k === 'err' && /NO NOTES/.test(e.s)), 'no figure: it says to select one');
    } finally { A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  T['console: composing from SPL: phrase.put, phrase.move and phrase.fugue from a script, a run one undo step; a refusal says why'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const mel = M.song.tracks.map((x, i) => i).filter(i => M.song.tracks[i].mode !== 3 && M.song.tracks[i].mode !== 4 && (M.song.tracks[i].patterns || []).length);
      const pat = t => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0]; }, t = mel[0], sn = p => p.notes.map(x => [x.s, x.n, Math.round(x.l)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const t0 = U.track, h = Doc.history.length, before = JSON.stringify(pat(t));
      // a script, as SCRIPT's RUN runs it (no console): a line at a bar, the pattern grown to hold it, a span moved
      const r = await A.splRun('track.select track=' + t + '\nwhile len(song.tracks[' + t + '].patterns[here.pattern].notes) > 0\n  note.remove note=0\nend\ntrack.select track=' + t0 + '\n'
        + 'phrase.put track=' + t + ' bar=1 text="c4 [d e] f [e d]"\nphrase.put track=' + t + ' bar=3 text="c5 g"\nphrase.move track=' + t + ' how="oct" by=-1 bar=3 bars=1\n');
      assert(r.ok, 'the script ran: ' + r.line + ' ' + r.error);
      assert(pat(t).len === 48, 'the pattern grew to the third bar: ' + pat(t).len);
      assert.deepStrictEqual(sn(pat(t)), [[0, 60, 4], [4, 62, 2], [6, 64, 2], [8, 65, 4], [12, 64, 2], [14, 62, 2], [32, 60, 8], [40, 67, 8]], 'the line at bar 1, the line at bar 3 an octave down');
      assert(Doc.history.length === h + 1 && U.track === t0, 'the run is one undo step; the track in front stays');
      A.undo(); H.frames(1); assert(JSON.stringify(pat(t)) === before, 'undone whole');
      // at the console: the track from where it is; the fugue by stages, the voices on the melodic tracks
      U.track = t0; await run('in track ' + (t + 1)); await run('phrase.put text="c4 [d e] f [e d]" bar=1 bars=1');
      const h2 = Doc.history.length; assert((await run('phrase.fugue stage=2')).ok, 'the fugue as far as the answer');
      assert(Doc.history.length === h2 + 1 && pat(t).len === 32 && pat(mel[1]).notes.length === 6 && pat(mel[1]).notes.every(x => x.s >= 16) && !pat(mel[2]).notes.length, 'stage 2: the subject, the answer a bar later in the second voice');
      assert((await run('phrase.fugue')).ok && pat(mel[2]).notes.length > 4 && pat(t).len === 64, 'the whole fugue from the subject still at bar 1');
      const k0 = U.arrange.at | 0, sc = k => M.song.scenes.find(c => c.id === M.song.sections[k].scene), f2 = M.song.tracks[t].patterns.findIndex(q => q.name === 'FUGUE 2');
      assert(sc(k0 + 1).name === 'FUGUE 2' && f2 > 0 && sc(k0 + 1).pats[t] === f2 && M.song.sections[k0].bars === 4 && M.song.sections[k0 + 1].bars === 3, 'seven bars: four in the pattern, three in FUGUE 2, the next section of the song');
      assert(M.song.tracks[t].patterns[f2].len === 48 && M.song.tracks[t].patterns[f2].notes.some(x => x.s === 32 && x.l === 16), 'the close: the last bar of FUGUE 2');
      const nsec = M.song.sections.length; assert((await run('phrase.fugue')).ok && M.song.sections.length === nsec && M.song.tracks[t].patterns.filter(q => q.name === 'FUGUE 2').length === 1, 'again: the same patterns and sections, none added');
      assert((await run('phrase.fugue stage=3')).ok && M.song.sections.length === nsec - 1 && pat(t).len === 48, 'a shorter one: the section it no longer needs taken away');
      // what cannot be done says why, at the line
      assert(!(await run('phrase.put text="c4 zz"')).ok && U.console.log.some(e => e.k === 'err' && /cannot run here.*NOT A NOTE/.test(e.s)), 'a word that is no note: ' + said().join('|'));
      assert(!(await run('phrase.move how="sideways"')).ok && U.console.log.some(e => e.k === 'err' && /how IS up/.test(e.s)), 'a move it has not got');
      assert(!(await run('phrase.put text="c4" bar=5')).ok, 'past the pattern\'s four bars');
    } finally { A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const key = k => { K.key({ key: k }); H.frames(1); };
  const settle = async () => { for (let i = 0; i < 50; ++i) await Promise.resolve(); H.frames(1); };
  const type = s => { for (const ch of s) K.key({ key: ch }); H.frames(1); };
  T['console: Save & Start protects the previous song and refuses an unconfirmed write'] = async () => {
    const start = V.clone(M.song), call = M.call, disk = H.saved.songs;
    A.consoleReset();
    try {
      C.exec('song.name', { value: 'MY SONG' });
      C.exec('song.bpm', { value: 137 });
      const before = JSON.stringify(M.song), h = Doc.history.length;
      disk.set('MY SONG', 'original');
      M.call = async (cmd, ...args) => cmd === 'createSong' ? false : call(cmd, ...args);
      await run('lesson three save');
      assert(!A.lesson() && JSON.stringify(M.song) === before && Doc.history.length === h);
      assert(said().some(s => /still open/.test(s)));
      M.call = call;
      await run('lesson three save');
      assert(A.lesson()?.name === 'three' && disk.has('MY SONG 2'));
      assert.strictEqual(disk.get('MY SONG'), 'original');
      await run('lesson return');
      assert.strictEqual(JSON.stringify(M.song), before);
      A.consoleReset();
      await C.exec('song.init', {}, { confirmed: true });
      await C.exec('disk.open', { kind: 'user', name: 'MY SONG 2' }, { confirmed: true });
      assert.strictEqual(M.song.bpm, 137);
      assert.strictEqual(M.song.name, 'MY SONG 2');
    } finally {
      M.call = call; disk.delete('MY SONG'); disk.delete('MY SONG 2');
      C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['console: SHOW keeps the triplet timing and touch when a pitch changes'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      await run('lesson three'); await run('lesson next'); await run('lesson show');
      const notes = () => M.song.tracks[3].patterns[0].notes;
      const original = V.clone(notes());
      const line = ('= ' + said().find(s => s.includes(' (NOTES): ')).split(' (NOTES): ')[1]).replace(/g/g, 'a');
      const pv = A.consolePreview(line);
      assert.deepStrictEqual(pv.ghost.map(n => n.s), pv.notes.map(n => n.s));
      await run(line);
      assert.deepStrictEqual(notes(), original.map(n => ({ ...n, n: 69 })));
      V.undo(); assert.deepStrictEqual(notes(), original);
    } finally { C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: guided chords follow the written keys through the rest and the next chord'] = async () => {
    const start=V.clone(M.song), play=A.playStep;
    A.consoleReset();
    try {
      await run('lesson home guided');
      for (let i=0;i<3;i++) await run('lesson next');
      const keys=at=>{A.playStep=()=>at; return [...A.studyGuide().keys].sort((a,b)=>a-b);};
      assert.deepStrictEqual(keys(0),[45,60,64,67]);
      assert.deepStrictEqual(keys(7),[]);
      assert.deepStrictEqual(keys(8),[43,59,62,65]);
      const chord=()=>A.readNotes(A.pattern().notes.filter(n=>n.s===8),M.song)[0];
      assert.strictEqual(chord(),'G dominant 7th');
      C.exec('note.remove',{i:A.pattern().notes.findIndex(n=>n.n===65)});
      assert.deepStrictEqual(keys(8),[43,59,62]); assert.strictEqual(chord(),'G major');
      C.exec('edit.undo'); assert.strictEqual(chord(),'G dominant 7th');
    } finally {
      A.playStep=play; C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['console: next and back alone step a lesson (and a course) under way, not the cursor; a lesson and a course one at a time'] = async () => {
    const start = V.clone(M.song); A.consoleReset(); if (A.course()) C.exec('course.stop', {});
    const errs = () => U.console.log.filter(e => e.k === 'err').map(e => e.s);
    try {
      await run('lesson fugue'); assert(A.lesson() && A.lesson().at === 0, 'the lesson at its first step');
      const at0 = U.console.cur ? U.console.cur.at : 0, h = Doc.history.length;
      await run('next'); assert(A.lesson().at === 1 && Doc.history.length === h + 1 && (U.console.cur ? U.console.cur.at : 0) === at0, 'next: the lesson\'s next step, the cursor where it was: ' + errs().join('|'));
      await run('back'); assert(A.lesson().at === 0, 'back: the step undone');
      // a course opened over the lesson: the lesson left (its STOP); a lesson opened over the course: the course left
      await run('course counterpoint'); assert(A.course() && !A.lesson() && said().some(s => /^LEFT /.test(s)), 'a course opened: the lesson left');
      const c0 = A.course().at; await run('course skip'); assert(A.course().at === c0 + 1, 'SKIP');
      await run('back'); assert(A.course().at === c0, 'back, alone: the course\'s phase back: ' + errs().join('|'));
      await run('next');
      assert(said()[0] === '= course next' && A.course().at === c0 && errs().some(e=>/CHECK/.test(e)), 'Back requires another check or explicit Skip');
      const first=A.courseParse('counterpoint',await window.S88L.fetchText('spl/courses/counterpoint.spl')).phases[0];
      const session=window.S88Spl.session(A.splHost);
      assert((await session.run('use "course"\n'+first.answer)).ok);
      await run('course check'); assert(A.course().passed);
      await run('next'); assert(said()[0] === '= course next' && A.course().at === c0 + 1 && !errs().length, 'next, alone: the course\'s next phase: ' + said().join('|'));
      await run('lesson acid'); assert(A.lesson() && A.lesson().name === 'acid' && !A.course(), 'a lesson opened: the course left');
      await run('lesson stop'); await run('next'); assert(!A.lesson(), 'no lesson: next is the cursor\'s again');
      // another song in place of the course's (a script run, a disk, an empty song): the course left, not its card over the new song
      await run('course counterpoint'); assert(A.course(), 'the course again'); await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      assert(!A.course() && !U.course.open && A.courseProgress('counterpoint').kept, 'an empty song: the course left, where it was kept');
    } finally { C.exec('transport.stop', {}); if (A.course()) C.exec('course.stop', {}); A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  T['console: a phrase as a value: x = sel keeps one, x | up 2 moves it (said, nothing written), y = x | inv keeps the result, = x writes it; a script reads it'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const errs = () => U.console.log.filter(e => e.k === 'err').map(e => e.s), heard = [], hp = A.hearPattern; A.hearPattern = (t, p) => { heard.push(p.notes.map(x => x.n)); };
    try {
      const key = M.song.key, scale = M.song.scale; await run('song.key value=0'); await run('song.scale value="MAJOR"');
      const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4 && x.patterns && x.patterns.length), pat = () => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0]; };
      const bar1 = () => pat().notes.filter(x => x.s < 16).sort((a, b) => a.s - b.s || a.n - b.n).map(x => x.n);
      await run('in track ' + (t + 1)); await run('sel bar 1'); await run('= c4 [d e] f [e d]');
      const h = Doc.history.length; await run('x = sel');
      assert(said()[0] === 'x = c [d e] f [e d]' && Doc.history.length === h && A.consoleNames().names.includes('x'), 'x = sel: the selection kept as its line, nothing changed: ' + said().join('|'));
      heard.length = 0; await run('x | up 2'); assert(said()[0] === 'd [e f#] g [f# e]' && Doc.history.length === h && heard.length === 1 && heard[0][0] === 62, 'x | up 2: said and heard, not written: ' + said().join('|'));
      await run('y = x | inv | oct 1'); assert(/^y = c5 \[b4 a\] g \[a b\]$/.test(said()[0]), 'pipes in turn, kept under another name: ' + said()[0]);
      await run('say y'); assert(said()[0] === 'c5 [b4 a] g [a b]', 'a phrase is a string of the session\'s: SPL reads it');
      await run('= y'); assert(JSON.stringify(bar1()) === '[72,71,69,67,69,71]' && Doc.history.length === h + 1, '= y writes it, one undo step: ' + JSON.stringify(bar1()));
      await run('= x | harm'); assert(bar1().length === 12 && bar1()[0] === 60 && bar1()[1] === 64, '= x | harm: moved and written: ' + JSON.stringify(bar1()));
      await run('phrase.put text=x bar=1 bars=1'); assert(JSON.stringify(bar1()) === '[60,62,64,65,64,62]', 'a command takes the phrase by its name');
      await run('= c d | e f'); assert(!errs().length, 'a | that is no move is a bar line still');
      await run('up = sel'); assert(errs().some(s => /up IS A WORD/.test(s)), 'a word of the console is no name');
      await run('nosuch | up 2'); assert(errs().length > 0, 'a name there is not');
      await run('song.key value=' + key); await run('song.scale value="' + scale + '"');
    } finally { A.hearPattern = hp; A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  return T;
};
