// THE CONSOLE (docs/STELLATE88.md 54): lines typed and run, each one undo step; the session keeping names between lines;
// a block gathered to its end; the console's words (help, ?, where, alias, !n); a part entered and left, its commands
// taking their track from it; the playing words.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, K = window.S88K, A = window.S88App, C = window.S88C, Doc = window.S88Doc, U = window.S88State.U;
  const said = () => U.console.log.filter(e => e.k !== 'in').map(e => e.s);
  const run = async l => { U.console.log.length = 0; const r = await A.consoleLine(l); H.frames(1); return r; };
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
      A.consoleReset(); assert(!A.macroSource('turn'));
    } finally { A.consoleReset(); A.setSong(song); U.vid=ui; U.paint=paint; U.spl=script; U.design.tool=tool; H.frames(1); }
  };
  T['console: record Motion key times and loop settings, cancel and ignore unrelated commands'] = async () => {
    const song=V.clone(M.song), motion={...A.motion.ui()};
    A.consoleReset();
    try {
      await C.exec('song.init',{},{confirmed:true});
      await run('macro start slide');
      C.exec('song.name',{value:'PRIVATE'});
      await run('macro stop'); assert(!A.macroSource('slide'));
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
    } finally { A.consoleReset(); A.setSong(song); Object.assign(A.motion.ui(),motion); H.frames(1); }
  };
  T['console: a line is one undo step named by it, the session keeps its names, a block runs at its end'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      const bpm = M.song.bpm, h = Doc.history.length;
      assert((await run('song.bpm value=' + (bpm === 100 ? 101 : 100))).ok, 'a command ran');
      assert(Doc.history.length === h + 1 && /^song\.bpm/.test(Doc.history[h].label), 'one undo step, named by the line: ' + (Doc.history[h] || {}).label);
      await run('let n = 3'); await run('repeat n as i');
      assert(U.console.more.length === 1 && / \.\.\.$/.test(A.consolePrompt()), 'a block gathers');
      await run('say "PASS " + i'); await run('end');
      assert(said().join('|') === 'PASS 0|PASS 1|PASS 2', 'the block ran with the name the line before made: ' + said().join('|'));
      assert(/repeat n as i\nsay/.test(U.console.hist[U.console.hist.length - 1]), 'the block is one line of the history');
      await run('undo'); assert(M.song.bpm === bpm, 'undo, as a word');
      await run('nosuch.cmd'); assert(U.console.log.some(e => e.k === 'err' && /NO COMMAND/.test(e.s)), 'an error is said');
      await run('? song.bpm'); assert(said().some(s => /^TEMPO: \d+/.test(s)), '? says what it is now: ' + said().join('|'));
      await run('? scene.launch'); assert(said().some(s => /SAY WHICH: i=/.test(s)), '? asks for what is missing');
      await run('help track'); assert(said().some(s => /^track\.mute t=int/.test(s)), 'help lists a part\'s commands with their arguments');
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
      await run('sel bar 1'); await run('show'); assert(/^= c4? d e g$/.test(U.console.prefill), 'show puts the line in the field to edit: ' + U.console.prefill);
      await run('up 2'); assert(JSON.stringify(ns([0, 16]).map(x => x[1])) === '[62,64,66,69]', 'up 2: ' + JSON.stringify(ns([0, 16])));
      await run('undo'); assert(JSON.stringify(ns([0, 16]).map(x => x[1])) === '[60,62,64,67]', 'undone whole');
      await run('harm'); assert(ns([0, 16]).length === 8, 'harm: a voice a third above: ' + JSON.stringify(ns([0, 16])));
      await run('1'); assert(said().some(s => /^= hear/.test(s)) && said().some(s => /^HEARING BAR 1/.test(s)), 'a number follows its link: ' + said().join('|'));
      await run('undo'); await run('2'); assert(U.console.log.some(e => e.k === 'err'), 'a link is the last line\'s alone');
      await run('style intervals'); await run('show'); assert(/^= c4? (\+2 \+2 \+3|\^1 \^1 \^2)$/.test(U.console.prefill), 'the same as intervals: ' + U.console.prefill);
      await run('style tracker'); await run('show'); assert(/^= C-4 \.\.\. /.test(U.console.prefill), 'the same as a tracker\'s rows: ' + U.console.prefill);
      await run('style notes');
      const pv = A.consolePreview('= c5 c c c');
      assert(pv && pv.notes.filter(x => x.s < 16).length === 4 && pv.to - pv.from >= 16 && pv.ghost.length === 4 && pv.ghost[0].n === 72 && !pv.error, 'the roll: the notes, and the line typed as ghosts over them: ' + JSON.stringify(pv));
      assert(A.consolePreview('= c [d')?.error, 'the roll: a line that does not read says why');
      await run('copy'); await run('paste at bar 2');
      if (pat().len >= 32) assert(JSON.stringify(ns([16, 32]).map(x => [x[0] - 16, x[1]])) === JSON.stringify(ns([0, 16]).map(x => [x[0], x[1]])), 'pasted a bar on');
      await run('sel bar 1'); await run('del'); assert(!ns([0, 16]).length, 'del empties the selection');
      const d = M.song.tracks.findIndex(x => x.mode === 3);
      if (d >= 0) { await run('in track ' + (d + 1)); await run('= c d'); assert(U.console.log.some(e => e.k === 'err' && /DRUM/.test(e.s)), 'a drum track is refused, saying why'); }
    } finally { A.consoleReset(); U.console.cur = null; U.console.links = null; U.console.prefill = ''; A.setSong(start); H.frames(1); }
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
      const r = await A.splRun('track.select t=' + t + '\nwhile len(song.tracks[' + t + '].patterns[here.pattern].notes) > 0\n  note.remove i=0\nend\ntrack.select t=' + t0 + '\n'
        + 'phrase.put t=' + t + ' bar=1 text="c4 [d e] f [e d]"\nphrase.put t=' + t + ' bar=3 text="c5 g"\nphrase.move t=' + t + ' how="oct" by=-1 bar=3 bars=1\n');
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
      assert(!(await run('phrase.put text="c4 zz"')).ok && U.console.log.some(e => e.k === 'err' && /REFUSED.*NOT A NOTE/.test(e.s)), 'a word that is no note: ' + said().join('|'));
      assert(!(await run('phrase.move how="sideways"')).ok && U.console.log.some(e => e.k === 'err' && /HOW IS UP/.test(e.s)), 'a move it has not got');
      assert(!(await run('phrase.put text="c4" bar=5')).ok, 'past the pattern\'s four bars');
    } finally { A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const key = k => { K.key({ key: k }); H.frames(1); };
  const settle = async () => { for (let i = 0; i < 50; ++i) await Promise.resolve(); H.frames(1); };
  const type = s => { for (const ch of s) K.key({ key: ch }); H.frames(1); };
  T['console: a study opens its live chip and returns to the same step without discarding a draft'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      H.page('notes'); H.frames(2);
      assert(H.hit('status.learn'));
      if (!U.console.open) C.exec('console.open');
      await run('lesson tremolo'); await run('lesson next');
      assert(H.hit('study.chip') && A.lesson().chip === 'TREMOLO');
      const before = Doc.history.length;
      await run('lesson chip'); H.frames(2);
      assert(U.page === 'design' && !U.console.open && H.hit('dz.text'));
      assert(H.hit('dz.live.on') && H.hit('dz.live.1') && !H.hit('dz.live.2'));
      assert.strictEqual(Doc.history.length, before);
      await run('turn("depth", 32)');
      assert.strictEqual(A.inserts(M.song.tracks[U.track])[0].p[1], 32);
      const changed = Doc.history.length;
      await run('turn("DEPTH", 101)');
      assert(said().some(s => /whole number/i.test(s)));
      await run('turn("PITCH", 60)');
      assert(said().some(s => /PITCH/.test(s)));
      assert.strictEqual(Doc.history.length, changed);
      const draft = A.designText(A.designProg(M.song)) + '\n# keep this draft';
      C.exec('design.textDraft', { value: draft });
      await run('lesson resume');
      assert(U.page === 'notes' && U.console.open && A.lesson().at === 1);
      assert.strictEqual(A.inserts(M.song.tracks[U.track])[0].p[1], 32);
      await run('lesson chip');
      assert(U.page === 'notes' && U.design.text === draft && said().some(s => /draft/.test(s)));
    } finally {
      C.exec('design.textRevert'); C.exec('transport.stop'); A.consoleReset();
      if (U.console.open) C.exec('console.open');
      A.setSong(start); H.frames(1);
    }
  };
  T['console: a finished study can save its line and open the course named in SPL'] = async () => {
    const start=V.clone(M.song), call=M.call, disk=H.saved.songs, open=U.console.open;
    A.consoleReset();
    try {
      if (!open) C.exec('console.open');
      for (const [study,target] of [['ground','bass'],['home','harmony'],['three','drums'],['voices','counterpoint']]) {
        await run('lesson '+study);
        const count=A.lesson().steps;
        for (let i=0; i<count; i++) await run('lesson next');
        assert(!A.lesson());
        assert.strictEqual(U.console.links[4].line,'course '+target+' save');
        assert(H.hit('console.choice.4') && said().some(s=>s.includes('saves a copy in Files')));
      }
      C.exec('song.bpm',{value:129});
      const before=JSON.stringify(M.song), h=Doc.history.length;
      disk.set('TWO VOICES','untouched');
      M.call=async (cmd,...args)=>cmd==='createSong'?false:call(cmd,...args);
      await run('5');
      assert(!A.course() && said().some(s=>s.includes('still open')));
      assert.strictEqual(JSON.stringify(M.song),before); assert.strictEqual(Doc.history.length,h);
      assert.strictEqual(U.console.links[1].line,'course counterpoint save');
      M.call=async (cmd,...args)=>{
        const result=await call(cmd,...args);
        if (cmd==='createSong') C.exec('song.bpm',{value:141});
        return result;
      };
      await run('2');
      assert(!A.course() && M.song.bpm===141 && disk.has('TWO VOICES 2'));
      assert(said().some(s=>s.includes('music changed')));
      M.call=call;
      if (U.console.open) C.exec('console.open');
      C.exec('view.lores',{on:1}); H.frames(2); C.exec('console.open'); H.frames(2);
      const touch={pointerType:'touch',pointerId:2,isPrimary:true};
      const tap=id=>{ const [x,y]=H.center(H.hit(id)); H.down(x,y,touch); H.up(x,y,touch); H.frames(2); };
      assert(!H.hit('lo.kb.bg'), 'no desktop keyboard over the touch links');
      tap('lo.con.link1');
      assert(await H.until(()=>A.course()?.at===0 && U.course.shown==="example"),said().join('|'));
      assert.strictEqual(A.course().name,'counterpoint');
      assert.strictEqual(disk.get('TWO VOICES'),'untouched');
      C.exec('course.stop'); C.exec('view.lores',{on:0});
      for (const [name,tempo] of [['TWO VOICES 2',129],['TWO VOICES 3',141]]) {
        await C.exec('disk.open',{kind:'user',name},{confirmed:true});
        assert.strictEqual(M.song.bpm,tempo);
        assert.deepStrictEqual(M.song.tracks[3].patterns[0].notes,JSON.parse(before).tracks[3].patterns[0].notes);
      }
    } finally {
      M.call=call; for (const suffix of ['',' 2',' 3']) disk.delete('TWO VOICES'+suffix);
      if (A.course()) C.exec('course.stop');
      if (U.lo.on) C.exec('view.lores',{on:0});
      if (U.console.open!==open) C.exec('console.open');
      C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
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
  T['console: finish saves the edited study, asks before replacing it and reopens the running program'] = async () => {
    const start = V.clone(M.song), name = 'MY PULSE'; A.consoleReset();
    try {
      await run('lesson tremolo');
      for (let i = 1; i < 4; ++i) await run('lesson next');
      await run('turn("depth", 76)');
      await run('lesson next');
      assert(!A.lesson() && U.console.links[0].line === 'lesson save');
      await run('1');
      assert(K.dialog && K.dialog.title === 'SAVE AS');
      H.frames(1); H.clickId('dlg.b0');
      await C.exec('file.saveAs', { value: name, checkName: true });
      const original = H.saved.songs.get(name);
      assert(original && M.song.name === name);
      C.exec('song.bpm', { value: 154 });
      await C.exec('file.saveAs', { value: name, checkName: true });
      assert(K.dialog && K.dialog.title === 'REPLACE SONG');
      H.frames(1); H.clickId('dlg.b0');
      assert.strictEqual(H.saved.songs.get(name), original);
      await C.exec('song.init', {}, { confirmed: true });
      await C.exec('disk.open', { kind: 'user', name }, { confirmed: true });
      assert.strictEqual(M.song.bpm, 90);
      assert.strictEqual(A.inserts(M.song.tracks[2])[0].p[1], 76);
      assert(M.song.micro[0].spl.includes('effect TREMOLO'));
    } finally {
      H.saved.songs.delete(name);
      C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['console: lesson return restores the previous composition even with full undo history'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      for (let i = 0; i < 205; ++i) { Doc.seal(); C.exec('song.bpm', { value: 90 + i % 2 }); }
      const before = V.clone(M.song);
      await run('lesson one'); await run('lesson next');
      assert(A.lesson().words[0].includes('second note'));
      await run('lesson back'); assert(A.lesson().at === 0 && A.lesson().words[0].includes('pluck'));
      await run('lesson return');
      assert(!A.lesson() && M.song.bpm === before.bpm && M.song.name === before.name);
      assert.deepStrictEqual(M.song.tracks, before.tracks);
      await run('lesson ground'); Doc.clearHistory();
      await run('lesson return'); assert(A.lesson() && M.song.name === 'GROUND' && said().some(s => /undo history/.test(s)));
      assert.strictEqual(U.console.links[0].line, 'lesson restore');
      await run('1');
      assert(!A.lesson() && M.song.name === before.name);
      assert.deepStrictEqual(M.song.tracks, before.tracks);
      A.undo(); assert.strictEqual(M.song.name, 'GROUND');
    } finally { C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: Leave offers both songs without changing either until chosen'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      if (!U.console.open) C.exec('console.open');
      await run('lesson three');
      const piece = JSON.stringify(M.song);
      await run(H.hit('study.leave').args.value);
      assert.strictEqual(JSON.stringify(M.song), piece);
      assert.strictEqual(U.console.links.map(l => l.label).join(' '), 'KEEP RETURN CONTINUE');
      await run(H.hit('console.choice.2').args.value);
      assert(A.lesson().at === 0 && H.hit('study.next'));
      await run('lesson leave');
      await run(H.hit('console.choice.1').args.value);
      assert(!A.lesson() && M.song.name === start.name);
      await run('lesson three'); await run('lesson leave');
      await run(H.hit('console.choice.0').args.value);
      assert(!A.lesson() && M.song.name === 'THREE AGAINST TWO');
    } finally {
      C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['console: SHOW keeps the triplet timing and touch when a pitch changes'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      await run('lesson three'); await run('lesson next'); await run('lesson show');
      const notes = () => M.song.tracks[3].patterns[0].notes;
      const original = V.clone(notes());
      const line = (U.console.prefill || U.console.draft).replace(/g/g, 'a');
      const pv = A.consolePreview(line);
      assert.deepStrictEqual(pv.ghost.map(n => n.s), pv.notes.map(n => n.s));
      await run(line);
      assert.deepStrictEqual(notes(), original.map(n => ({ ...n, n: 69 })));
      V.undo(); assert.deepStrictEqual(notes(), original);
    } finally { C.exec('transport.stop'); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: listening notes leave the player on the same step with the same music'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      if (!U.console.open) C.exec('console.open');
      for (const [name, composer] of [['three','Debussy'], ['voices','Bach'], ['bell','Chowning']]) {
        await run('lesson ' + name); await run('lesson next');
        const before = JSON.stringify(M.song), mark = Doc.history.length, words = A.lesson().words;
        assert(H.hit('study.context') && !H.hit('study.prompt'));
        const action = H.hit('study.context').args.value;
        await run(action);
        assert(A.lesson().inContext && A.lesson().words[0].includes(composer));
        assert(H.texts.some(t => t.s.includes(composer)) && H.hit('study.prompt'));
        await run(H.hit('study.prompt').args.value);
        assert.deepStrictEqual(A.lesson().words, words);
        assert.strictEqual(A.lesson().at, 1); assert.strictEqual(Doc.history.length, mark);
        assert.strictEqual(JSON.stringify(M.song), before);
        if (name === 'three') {
          const notes = M.song.tracks[3].patterns[0].notes;
          assert.strictEqual(notes.length, 12);
          const preview = A.consolePreview('');
          assert.strictEqual(preview.notes.length, 12);
          preview.notes.forEach((n,i) => assert(Math.abs(n.s - i * 4/3) < 1e-6, 'the roll shows even triplets'));
          notes.forEach((n,i) => assert(Math.abs(n.s + n.o / 100 - i * 4/3) < 1e-6));
          await run('lesson next'); assert(!M.song.tracks[2].mute);
        } else if (name === 'voices') {
          await run('lesson next'); await run('lesson next');
          assert.deepStrictEqual(M.song.tracks[3].patterns[0].notes.map(n => [n.n,n.l]), [[64,4],[62,4],[60,8]]);
        } else {
          const ratio = () => M.song.tracks[2].patch.ops.map(o => window.S88D.RATIOS[o.ratio]);
          assert.deepStrictEqual(ratio().slice(0,2), [2,1]);
          await run('lesson next'); assert.deepStrictEqual(ratio().slice(0,2), [3.5,1]);
        }
        await run('lesson stop');
      }
      await run('lesson one'); assert(!H.hit('study.context'));
    } finally {
      C.exec('transport.stop'); K.edit = null; U.console.open = 0; A.consoleReset(); A.setSong(start); H.frames(1);
    }
  };
  T['console: studies follow a changed pitch, undo a step and keep the final score'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const pitches = t => M.song.tracks[t].patterns[0].notes.slice().sort((a,b) => a.s-b.s).map(n => n.n);
    try {
      C.exec('console.open'); H.frames(2);
      for (const [name, count] of [['one', 10], ['ground', 4], ['bell', 5]]) {
        await run('lesson ' + name);
        assert(A.lesson().at === 0 && H.hit('study.next'), said().join('|'));
        if (name === 'one') {
          const mark = Doc.history.length;
          await run('lesson source');
          assert(said().some(s => s.startsWith('phrase.put')) && Doc.history.length === mark && A.lesson().at === 0);
          await run('= g4 ~ ~ ~');
        }
        for (let i = 1; i < count; i++) {
          await run('lesson next');
          assert(A.lesson().at === i, name + ' ' + i + ' ' + said().join('|'));
          if (i === 2) {
            await run('lesson back'); assert(A.lesson().at === 1);
            await run('lesson next'); assert(A.lesson().at === i);
          }
        }
        await run('lesson next'); assert(!A.lesson() && !H.hit('study.next'));
        if (name === 'one') {
          assert.deepStrictEqual(pitches(2), [67,67,74,79]);
          assert.deepStrictEqual(pitches(3), [55,62,55]);
        } else if (name === 'ground') assert.deepStrictEqual(pitches(2), [50,48,46,45]);
        else assert.deepStrictEqual(pitches(2), [62,69,65]);
      }
    } finally { C.exec('transport.stop', {}); K.edit = null; U.console.open = 0; A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: bounce study plays eight drawings against four kicks, then changes only the landing'] = async () => {
    const start = V.clone(M.song), clip = () => A.paint.clip(M.song, 0);
    A.consoleReset();
    try {
      await run('lesson bounce');
      assert(A.lesson()?.at === 0, said().join('|'));
      assert.strictEqual(U.page, 'vid');
      assert.strictEqual(clip().n, 8);
      assert(H.hit('vid.beats0') && !H.hit('vid.speed0'));
      C.exec('paint.slot', { value: 4 });
      assert.strictEqual(C.bind('paint.beats', { slot: 0 }).get(), 1);
      assert.strictEqual(clip().beats, 1);
      assert.strictEqual(A.vid.chan(M.song, 1).fader, 0);
      assert.deepStrictEqual(M.song.tracks[0].patterns[0].notes.map(n => n.s), [0, 4, 8, 12]);
      assert.strictEqual(A.vid.chan(M.song, 0).gen, 'CLIP');
      assert(C.describe('transport.loop').on);
      const frames = clip().fd.slice(), music = JSON.stringify(M.song.tracks);
      assert.strictEqual(new Set(frames).size, 5);
      await run('lesson next'); assert.strictEqual(clip().beats, 2);
      assert.deepStrictEqual(clip().fd, frames);
      await run('lesson back'); assert.strictEqual(clip().beats, 1);
      await run('lesson next'); await run('lesson next');
      assert.notStrictEqual(clip().fd[0], frames[0]);
      assert.deepStrictEqual(clip().fd.slice(1), frames.slice(1));
      assert.strictEqual(JSON.stringify(M.song.tracks), music);
      await run('lesson restore');
      assert.deepStrictEqual(M.song, start);
    } finally { C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: guided open edits follow actual drags, taps and undo on both displays'] = async () => {
    const start=V.clone(M.song), lo=U.lo.on, paint=V.studyTarget;
    const guide=()=>A.studyGuide(), progress=()=>guide().progress;
    const last=async name=>{
      await run('lesson '+name+' guided');
      for(let i=1;i<A.lesson().steps;i++) { await run('lesson next'); assert.strictEqual(A.lesson().at,i); }
      H.frames(2); assert.strictEqual(progress(),0);
    };
    let target;
    V.studyTarget=(x,y,w,h,first)=>{ if(first) target=[x+w/2,y+h/2,h]; paint(x,y,w,h,first); };
    try {
      const parse=window.S88Spl.studyGoal;
      assert(!parse('pitch last 0') && !parse('move pad 8') && !parse('pitch last here.track'));
      for (const on of [0,1]) {
        const opts=on?{pointerType:'touch',pointerId:2,isPrimary:true}:{};
        C.exec('view.lores',{on});
        const drag=(dx,dy)=>{
          target=null; H.frames(1); assert(target,'a visible note to drag');
          const [x,y,h]=target;
          H.drag(x,y,x+dx,y+dy*h,6,opts);
        };
        await last('one');
        C.exec('note.edit',{i:0,n:A.pattern().notes[0].n+1}); H.frames(1);
        assert(guide().wrong && H.hit('study.undo'));
        H.clickId('study.undo'); H.frames(1);
        assert(!guide().wrong && !progress());
        drag(0,-1); assert.strictEqual(progress(),1,'one on '+on);
        await run('lesson details'); await run('lesson focus'); assert.strictEqual(progress(),1);
        await run('lesson stop');
        await last('three');
        C.exec('note.edit',{i:guide().targets[0],s:11}); H.frames(1);
        assert(guide().wrong && guide().text.includes('rhythm'));
        H.clickId('study.undo',opts); H.frames(1);
        const timing=()=>A.pattern().notes.map(n=>[n.s,n.o,n.l]), before=timing();
        drag(0,-1); assert.strictEqual(progress(),.5,'first triplet on '+on);
        drag(0,-1); assert.strictEqual(progress(),1,'second triplet on '+on);
        assert.deepStrictEqual(timing(),before);
        C.exec('edit.undo'); assert.strictEqual(progress(),.5,'triplet undo '+on);
        C.exec('edit.redo'); assert.strictEqual(progress(),1);
        await run('lesson stop');
        await last('echo');
        C.exec('note.remove',{i:guide().targets[0]}); H.frames(1);
        assert(guide().wrong && guide().text.includes('disappeared'));
        H.clickId('study.undo',opts); H.frames(1);
        drag(on?36:90,0); assert.strictEqual(progress(),1,'echo on '+on);
        await run('lesson stop');
        await last('space');
        const hit=s=>{
          if(on) H.clickId('lo.n.st'+s,opts);
          else { const g=H.hit('dg.grid'); H.click(g.x+(s+.5)*g.w/16,g.y+g.h/16); }
          H.frames(1);
        };
        hit(3); assert.strictEqual(progress(),.5,'space '+on+' '+guide().text);
        hit(0); assert.strictEqual(progress(),1);
        C.exec('drum.hit',{s:4,pad:2}); assert(guide().wrong && !progress());
        lints('wrong pad '+on); H.clickId('study.undo',opts); H.frames(1);
        assert.strictEqual(progress(),1);
        if (on) {
          assert.strictEqual(H.hit('study.try0').cmd,'drum.pad');
          H.clickId('study.try0',opts); H.frames(1); assert.strictEqual(U.pad,0);
        }
        hit(3); assert.strictEqual(progress(),.5,'space '+on+' '+guide().text);
        hit(0); assert.strictEqual(progress(),0);
        await run('lesson stop');
      }
    } finally {
      V.studyTarget=paint; C.exec('transport.stop'); A.consoleReset(); U.console.open=0; K.edit=null;
      C.exec('view.lores',{on:lo}); A.setSong(start); H.frames(1);
    }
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
  T['console: guided pitch, sound and picture controls perform the same edit as their SPL'] = async () => {
    const start=V.clone(M.song), lo=U.lo.on;
    A.consoleReset();
    try {
      const parse=window.S88Spl.studyAction;
      assert(!parse('paint.beats slot=0 value=17') && !parse('note.edit i=0 n=128'));
      assert(!parse('insert.param slot=0 k=1 value=90') && !parse('op.value k=0 key="damp" value=101'));
      const op=()=>M.song.tracks[2].patch.ops[0], knob=k=>M.song.tracks[2].inserts[0].p[k];
      for (const on of [0,1]) {
        C.exec('view.lores',{on});
        for (const [name,step,label,get,value] of [
          ['one',0,'G4',()=>M.song.tracks[2].patterns[0].notes[0].n,67],
          ['fugue',0,'G4',()=>M.song.tracks[2].patterns[0].notes[0].n,67],
          ['bell',3,'DECAY 900',()=>op().env.d,900],
          ['string',2,'DAMP 50',()=>op().damp,50],
          ['string',6,'TUNE 50',()=>knob(0),50],
          ['echo',2,'FEEDBACK 0',()=>knob(1),0],
          ['tremolo',1,'DEPTH 0',()=>knob(1),0],
          ['tremolo',3,'DEPTH 90',()=>knob(1),90],
          ['bounce',2,'1 BEAT',()=>C.bind('paint.beats',{slot:0}).get(),1]
        ]) {
          await run('lesson '+name+' guided');
          for(let i=0;i<step;i++) await run('lesson next');
          const a=A.studyGuide().actions[0], before=get();
          assert.strictEqual(a.label,label);
          assert(said().includes('Try '+a.source) && before!==value,name+' offers an edit');
          H.clickId('study.try0'); H.frames(1);
          assert.strictEqual(get(),value,name+' on the grid');
          C.exec('edit.undo'); assert.strictEqual(get(),before,name+' undo');
          await run('lesson details'); await run(a.source);
          assert.strictEqual(get(),value,name+' in the console');
          await run('lesson stop');
        }
      }
    } finally {
      C.exec('transport.stop'); A.consoleReset(); U.console.open=0; K.edit=null;
      C.exec('view.lores',{on:lo}); A.setSong(start); H.frames(1);
    }
  };
  T['console: guided studies share one action across the console, grid and touch'] = async () => {
    const start=V.clone(M.song), lo=U.lo.on;
    A.consoleReset();
    try {
      const parse=window.S88Spl.studyAction;
      assert(!parse('song.init') && !parse('step.slide s=here.track') &&
        !parse('step.slide s=0\nsong.init') && !parse('step.slide s=2 t=1'));
      for (const on of [0,1]) {
        C.exec('view.lores',{on});
        V.startStudy('acid'); H.frames(1);
        assert(K.dialog?.title==='START A STUDY');
        H.clickId('dlg.b1');
        await settle();
        H.frames(2);
        assert(A.studyGuide()?.actions[0].label==='D2 AT 1');
        H.clickId('study.try0'); H.frames(1);
        await run('lesson next');
        const notes=()=>M.song.tracks[1].patterns[0].notes;
        assert(notes()[0].n===38,'the next step uses the pitch the player chose');
        await run('lesson next'); await run('lesson next');
        assert(said().includes('Try step.slide s=2'));
        assert(!A.studyGuide().text.includes('step.') && A.studyGuide().actions[0].label==='SLIDE 3');
        assert(A.studyGuide().actions[0].hint===(on?'Tap SLIDE 3.':'Click slide on step 3.'));
        assert(H.hit('study.try0').args.s===2 && H.hit(on?'lo.n.fl2':'st.slide'));
        C.exec('step.slide',{s:1});
        assert(A.studyGuide().text.includes('step 2. Try step 3.'));
        C.exec('edit.undo'); H.frames(1);
        const slide=()=>!!notes().find(n=>n.s===2).g, before=slide();
        H.clickId('study.try0'); H.frames(1);
        assert(slide()!==before && !A.studyGuide().wrong,'the button toggles the intended slide');
        await run('lesson details');
        assert(!A.studyGuide() && said().includes('Try step.slide s=2'));
        if (on) assert(H.hit('lo.con.guide'));
        await run('lesson focus');
        assert(A.studyGuide()?.at===3 && slide()!==before,'same step and edit after switching');
        await run('lesson stop');
      }
    } finally {
      C.exec('transport.stop'); A.consoleReset(); C.exec('view.lores',{on:lo}); A.setSong(start); H.frames(1);
    }
  };
  T['console: lesson: a lesson runs a step at a time, each said, looping and one undo step; NEXT, AGAIN, BACK, SHOW, STOP; it goes on from the learner\'s notes'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const pat = t => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0]; }, errs = () => U.console.log.filter(e => e.k === 'err').map(e => e.s);
    try {
      await run('lesson');
      assert(U.console.links[0].line === 'lesson one' && U.console.links.at(-1).label === 'MORE');
      await run(String(U.console.links.length));
      assert(said().some(s => /^lesson fugue/.test(s)) && said().some(s => /^lesson acid/.test(s)));
      const h = Doc.history.length; await run(String(U.console.links.findIndex(l => l.line === 'lesson fugue') + 1));
      assert(A.lesson() && A.lesson().name === 'fugue' && A.lesson().at === 0 && A.lesson().steps === 8, 'the link starts the lesson at its first step');
      assert(M.song.name === 'FUGUE LESSON' && pat(2).notes.length === 1 && pat(2).notes[0].n === 60 && Doc.history.length === h + 1 && /^LESSON 1: ONE NOTE/.test(Doc.history[h].label), 'step 1: an empty song, one note, one undo step: ' + Doc.history[h].label);
      assert(said().some(s => /1 OF 8: ONE NOTE/.test(s)) && said().some(s => /^Listen to the harpsichord/.test(s)), 'the step said');
      assert(U.console.links.map(l => l.label).join(' ') === 'NEXT AGAIN BACK SHOW LEAVE' && !!C.describe('transport.loop').on && U.track === 2, 'the way on as links; the scene looping; the lesson\'s track in front');
      assert(A.consolePreview('').notes.length === 1, 'the little roll shows the note');
      // the learner's own note, then on: the figure starts from it
      await run('= g4 ~ ~ ~'); assert(U.console.links.some(l => l.line === 'lesson next'), 'a line of the learner\'s keeps the way on in reach');
      await run('where'); assert(U.console.links && U.console.links[0].line === 'lesson next', 'after any other line the lesson\'s links still answer');
      await run('1'); assert(A.lesson().at === 1 && pat(2).notes.length === 6 && pat(2).notes.slice().sort((a, b) => a.s - b.s)[0].n === 67, 'step 2: a figure from the learner\'s G: ' + JSON.stringify(pat(2).notes.map(x => x.n)));
      await run('lesson show'); assert(/^= g/.test(U.console.prefill || U.console.draft), 'SHOW: the notes in the line to edit: ' + U.console.prefill); U.console.prefill = '';
      await run('lesson again'); assert(said().some(s => /^AGAIN: A FIGURE/.test(s)) && A.lesson().at === 1, 'AGAIN hears the step, the lesson where it was');
      // on through the fugue's stages, each one undo step
      for (let i = 2; i < 8; ++i) { const h2 = Doc.history.length; await run('lesson next'); assert(!errs().length && A.lesson().at === i && Doc.history.length === h2 + 1, 'step ' + (i + 1) + ' ran, one undo step: ' + errs().join('|')); 
        if (i === 3) assert(pat(3).notes.length === 6 && pat(3).notes.every(x => x.s >= 16) && !pat(1).notes.length, 'the answer alone in the second voice'); }
      assert(M.song.sections.length === 2 && M.song.sections[0].bars === 4 && M.song.sections[1].bars === 3 && C.describe('transport.play').on, 'the close: a song of two sections, playing from its start');
      assert(U.console.links[0].label === 'FINISH', 'the last step: FINISH');
      // BACK: the step undone, and what was changed after it
      await run('track.level t=2 value=50'); await run('lesson back');
      assert(A.lesson().at === 6 && M.song.sections[1].bars === 2 && M.song.tracks[2].level !== 50, 'BACK: the close undone, the change made after it too');
      await run('lesson next'); await run('lesson next'); assert(!A.lesson() && said().some(s => /DONE/.test(s)) && M.song.sections.length === 2, 'FINISH: the lesson over, the song left');
      // an acid track, by its links to the end; STOP leaves one part way
      await run('lesson acid'); for (let i = 1; i < 7; ++i) { await run('1'); assert(!errs().length && A.lesson().at === i, 'acid step ' + (i + 1) + ': ' + errs().join('|')); }
      const ms = pat(1).mangles.map(m => m.type);
      assert(M.song.name === 'ACID LESSON' && pat(1).notes.length === 16 && ms.includes('ACID') && ms.includes('SLIDE') && pat(1).lanes.some(l => l.dst === 'CUTOFF') && pat(0).notes.length > 8 && M.song.sections.length === 3, 'acid: the line, the mangles, the filter\'s lane, the drums, three sections');
      await run('lesson back'); await run('lesson stop'); assert(!A.lesson() && M.song.sections.length === 1 && pat(0).notes.length > 8 && said().some(s => /^LEFT /.test(s)), 'STOP: what the lesson made stays');
      await run('lesson nosuch'); assert(errs().some(s => /NO LESSON CALLED NOSUCH/.test(s)), 'a lesson there is not');
    } finally { C.exec('transport.stop', {}); A.consoleReset(); U.console.cur = null; U.console.links = null; U.console.prefill = ''; A.setSong(start); H.frames(1); }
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
  T['console: sound and osc: what the track could play and what its operator could be, as numbered links; one chosen is put on and heard, another number tries another, undo steps back'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const errs = () => U.console.log.filter(e => e.k === 'err').map(e => e.s), heard = [], hp = A.hearPattern; A.hearPattern = (t, p) => { heard.push({ t, n: p.notes.length, len: p.len }); };
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 1 && x.patterns && x.patterns.length), tr = () => M.song.tracks[t], was = tr().patch.name;
      await run('in track ' + (t + 1)); await run('sound');
      assert(said().some(s => /SOUNDS, BY KIND/.test(s)) && U.console.links.some(l => l.line === 'sound bass') && U.console.links[U.console.links.length - 1].label === 'MORE', 'sound: the kinds as links, a page of them: ' + said().join('|'));
      await run('sound bass'); const list = U.console.links.map(l => l.line);
      assert(list.length === 10 && /^sound use /.test(list[0]) && /^sound bass \/2$/.test(list[9]) && said().some(s => /PAGE 1 OF/.test(s)), 'a kind\'s sounds, nine to a page and MORE: ' + list.join('|'));
      const h = Doc.history.length; heard.length = 0; await run('2');
      const name = list[1].replace(/^sound use /, '');
      assert(tr().patch.name === name && Doc.history.length === h + 1 && heard.length === 1 && heard[0].t === t && said().some(s => /NOW PLAYS/.test(s)), 'a number puts the sound on, one undo step, and plays it: ' + tr().patch.name + ' ' + said().join('|'));
      await run('3'); assert(tr().patch.name === list[2].replace(/^sound use /, '') && heard.length === 2, 'another number tries another from the same list');
      await run('undo'); await run('undo'); assert(tr().patch.name === was, 'undo steps back to the sound it had');
      await run('sound acid box'); assert(U.console.links.some(l => l.line === 'sound use ACID BOX'), 'part of a name finds a sound');
      await run('sound use nosuch thing'); assert(errs().some(s => /NO SOUND CALLED NOSUCH THING/.test(s)), 'a sound there is not');
      // the operator: its kind, then its wave; the selection heard when there is one
      await run('osc a'); assert(said().some(s => /OPERATOR A: \w+/.test(s)) && U.console.links.map(l => l.label).slice(0, 9).join(' ') === 'OFF OSC FM TABLE PD PLUCK SAMPLE VOICE DRUM', 'osc: what it is, the kinds it could be: ' + said().join('|'));
      const h2 = Doc.history.length; await run(String(1 + U.console.links.findIndex(l => l.label === 'PD')));
      const op0 = () => tr().patch.ops[0]; // (OSC and PD are the one oscillator: a TABLE on BASICS or on PD, docs/CUBE.md)
      assert(op0().type === 'TABLE' && op0().table === 'PD' && Doc.history.length === h2 + 1 && said().some(s => /IS NOW PD .*HEAR/.test(s)), 'a kind put on and heard: ' + said().join('|'));
      await run(String(1 + U.console.links.findIndex(l => l.label === 'FM'))); assert(op0().type === 'FM', 'a number tries another');
      await run(String(1 + U.console.links.findIndex(l => l.label === 'OSC'))); assert(op0().type === 'TABLE' && op0().table === 'BASICS', 'another number, another kind');
      await run('osc wave'); const waves = U.console.links.map(l => l.label); assert(waves.includes('SAW') && waves.includes('PULSE'), 'osc wave: the waves: ' + waves.join(' '));
      await run('= c2 c3 c2 eb'); await run('sel bar 1'); heard.length = 0; await run('osc wave pulse');
      assert(op0().table === 'BASICS' && op0().pos === M.genPos('BASICS', 3) && heard.some(x => x.n === 4) && said().some(s => /HEAR THE SELECTION/.test(s)), 'a wave put on, the selection heard with it');
      await run('undo'); assert(op0().pos !== M.genPos('BASICS', 3), 'undo: the wave it had');
      await run('osc b'); assert(U.op === 1 && said().some(s => /OPERATOR B:/.test(s)), 'osc b: the second operator');
      await run('osc nosuch'); assert(errs().some(s => /NO KIND OF OPERATOR/.test(s)), 'a kind there is not');
      // a drum track: its kits
      const d = M.song.tracks.findIndex(x => x.mode === 3); await run('in track ' + (d + 1)); await run('sound boom'); assert(U.console.links.some(l => l.line === 'sound use BOOM') && said().some(s => /KIT/.test(s)), 'a drum track: kits: ' + said().join('|'));
    } finally { A.hearPattern = hp; U.op = 0; A.consoleReset(); U.console.cur = null; U.console.links = null; A.setSong(start); H.frames(1); }
  };
  T['console: open: the machine\'s own scripts by kind as links; one opened into SCRIPT and said, run as one undo step; spl.open and the OPEN menu on SCRIPT'] = async () => {
    const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', '..', 'ui', 'spl');
    const start = V.clone(M.song), src0 = U.spl.src, name0 = U.spl.name; A.consoleReset(); Doc.history.splice(0, Math.max(0, Doc.history.length - 100)); // (room under the history's cap)
    const errs = () => U.console.log.filter(e => e.k === 'err').map(e => e.s);
    try {
      // the lists are the folders
      const filed = (/** @type {string} */ kind) => fs.readdirSync(path.join(dir, kind)).flatMap(f => fs.statSync(path.join(dir, kind, f)).isDirectory() ? fs.readdirSync(path.join(dir, kind, f)).filter(g => A.splPaths[kind + '/' + g.replace(/\.spl$/, '')] === kind + '/' + f + '/' + g.replace(/\.spl$/, '')) : [f]).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')).filter(f => kind !== 'libraries' || !(f.startsWith('ui-') || f.startsWith('gm-bank') || f === 'universal-gm')).sort(); // (not the host's libraries, tools/spl_catalog.mjs; one folder down too, effects/filter; not mangles/patched, the alternatives the catalog leaves out)
      const data = kind => fs.readdirSync(path.join(dir, '..', kind)).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')).sort(); // (those that are data now, not scripts: ui/wipes, ui/tutorials ...)
      for (const k of A.SPL_SHIPPED) assert.deepStrictEqual(k.files, fs.existsSync(path.join(dir, k.kind)) ? filed(k.kind) : data(k.kind), 'the ' + k.name + ' listed are ui/spl/' + k.kind + '\'s');
      await run('open'); assert(U.console.links.some(l => l.line === 'open songs') && U.console.links.some(l => l.line === 'open studios'), 'open: the kinds as links: ' + U.console.links.map(l => l.line).join('|'));
      await run('open studies'); assert(U.console.links.some(l => l.line === 'open studios/' + A.SPL_SHIPPED.find(k => k.kind === 'studios').files[0]), 'a kind: its scripts as links');
      const genres = JSON.parse(fs.readFileSync(path.join(dir, 'genres/index.json'), 'utf8')).genres;
      await run('open genres'); assert(said().some(s => s.startsWith(genres.length + ' GENRES')) && U.console.links.some(l => l.line === 'open genres/house'), 'the genres, from their index: ' + said().join('|'));
      await run('open examples/fugue');
      assert(U.spl.name === 'examples/fugue' && /^# A FUGUE FROM A SUBJECT/.test(U.spl.src) && said().some(s => /A FUGUE FROM A SUBJECT/.test(s)) && U.console.links.map(l => l.label).join(' ') === 'RUN SHOW THE LIST', 'opened into SCRIPT, its first lines said, the way on: ' + said().join('|'));
      await run('open show'); assert(said().some(s => /^ {2}1 # A FUGUE FROM A SUBJECT/.test(s)) && said().length > 20, 'SHOW: every line, numbered');
      const h = Doc.history.length; await run('open run');
      assert(errs().length === 0 && M.song.name === 'A FUGUE FROM A SUBJECT' && M.song.sections.length === 4 && Doc.history.length === h + 1, 'RUN: the fugue phrase.fugue writes, one undo step: ' + errs().join('|'));
      await run('undo'); assert(M.song.name === start.name, 'undo brings the song back');
      await run('open house'); assert(U.spl.name === 'genres/house' && /genre\(/.test(U.spl.src), 'a genre by its name alone');
      await run('open tape-study'); assert(U.spl.name === 'studios/tape-study', 'a study by its name alone');
      await run('open libraries/music'); assert.strictEqual(U.spl.name, 'libraries/music');
      await run('open panels/orbit'); assert.strictEqual(U.spl.name, 'panels/orbit');
      await run('open examples/first'); assert(!said().some(s => s.includes('replaces your piece') || s.includes('replaces the current piece')), 'the chord example leaves the song alone');
      await run('open effects/tremolo');
      const before = Doc.history.length;
      await run('open chip');
      assert(said().some(s => /TREMOLO on DSP-88/.test(s)) && said().some(s => /RATE.*DEPTH/.test(s)) &&
        said().some(s => /^Instructions .*BCLOCK x1/.test(s)) && Doc.history.length === before, 'inspect without changing the song: ' + said().join('|'));
      await run('open nosuch'); assert(errs().some(s => /NO SCRIPT CALLED NOSUCH/.test(s)), 'a script there is not');
      await C.exec('spl.open', { name: 'east' }); assert(U.spl.name === 'racks/east' && /^# EAST/.test(U.spl.src), 'spl.open, by a rack\'s name');
      assert(!C.when('spl.open', { name: '../x' }), 'a name, not a path');
      // the menu beside AN EXAMPLE
      H.page('design'); U.design.tool = 6; H.frames(2); assert(H.hit('sp.open'), 'OPEN on SCRIPT');
      K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on SCRIPT with OPEN');
      H.clickId('sp.open'); H.frames(1);
      const items = K.menu.opts;
      assert.strictEqual(items[0].label, 'START HERE');
      assert.strictEqual(items[13].label, 'ALL FOLDERS');
      assert.strictEqual(new Set(items.slice(1,13).map(it => it.args.name)).size, 12);
      assert(items.some(i => i.label === 'STUDIOS'));
      H.clickId('menu.14'); H.frames(1);
      assert(K.menu.opts.some(i => i.cmd === 'spl.open' && i.args.name === 'songs/fifty-hertz'));
      H.clickId('menu.0'); H.frames(1);
      assert.strictEqual(K.menu.opts[0].label, 'START HERE');
      const song = JSON.stringify(M.song);
      H.clickId('menu.1'); await settle(); H.frames(2);
      assert.strictEqual(U.spl.name, 'lessons/one');
      assert(H.texts.some(t => t.s === 'LISTEN'));
      H.clickId('sp.study'); H.frames(1);
      assert(K.dialog?.title === 'START A STUDY' && K.dialog.buttons[2].label === 'SAVE & START');
      H.clickId('dlg.b0'); H.frames(1);
      await run('open picks');
      assert.strictEqual(U.console.links[0].line, 'open lessons/one');
      await run('open picks /2');
      assert(U.console.links.some(l => l.line === 'open songs/new-river'));
      for (const pick of A.splPicks) {
        await run('open ' + pick.path);
        assert.strictEqual(U.spl.name, pick.path);
        assert(said().includes(pick.cue));
        if (pick.path.startsWith('lessons/')) assert(U.console.links.some(l => l.line === 'lesson ' + pick.path.split('/')[1] + ' save'));
      }
      assert.strictEqual(JSON.stringify(M.song), song, 'browsing never executes the script');
    } finally { A.consoleReset(); U.console.links = null; U.spl.src = src0; U.spl.name = name0; A.setSong(start); H.page('notes'); H.frames(1); }
  };
  T['console: Tab completes what lesson, sound, osc and open take next'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const tab = l => A.consoleComplete(l);
    try {
      assert.strictEqual(tab('lesson fu').text, 'lesson fugue ', 'a lesson');
      assert(tab('lesson ').list.includes('acid') && tab('lesson ').list.includes('next'), 'the lessons and the ways on: ' + tab('lesson ').list.join(' '));
      const t = M.song.tracks.findIndex(x => x.mode === 1 && x.patterns && x.patterns.length); await A.consoleLine('in track ' + (t + 1));
      assert(tab('sound ').list.includes('use') && tab('sound ').list.includes('bass'), 'sound: use and the kinds: ' + tab('sound ').list.slice(0, 12).join(' '));
      assert.strictEqual(tab('sound use acid bo').text, 'sound use acid box ', 'a sound by its name');
      assert(tab('osc p').list.includes('pd') && tab('osc p').list.includes('pluck'), 'osc: the kinds of operator: ' + tab('osc p').list.join(' '));
      assert(tab('osc ').list.includes('wave') && tab('osc ').list.includes('b'), 'osc: wave and the operators');
      await A.consoleLine('osc a'); await A.consoleLine('osc osc'); // (the oscillator, with its waves, whatever a test before left on the track)
      assert(tab('osc wave sa').text === 'osc wave saw ' || tab('osc wave sa').list.includes('saw'), 'osc wave: the waves: ' + JSON.stringify(tab('osc wave sa')));
      assert.strictEqual(tab('open songs/fif').text, 'open songs/fifty-hertz ', 'open: a kind\'s script');
      assert.strictEqual(tab('open tape-s').text, 'open tape-study ', 'open: a script by its name');
      assert.strictEqual(tab('ope').text, 'open ', 'the word itself');
    } finally { A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: Design opens a live SPL prompt and the window button closes it'] = async () => {
    A.consoleReset();
    try {
      H.page('design'); H.clickId('t.console'); H.frames(2);
      assert.strictEqual(K.edit.id, 'console.field');
      for (const line of ['let bars = 4', 'say bars * 2']) {
        type(line); key('Enter'); await settle(); H.frames(1);
      }
      assert.strictEqual(said().at(-1), '8');
      H.clickId('console.close'); H.frames(2);
      assert(!U.console.open && !K.edit);
    } finally { K.edit = null; U.console.open = 0; A.consoleReset(); H.frames(1); }
  };
  T['console: HI-RES, ` opens the strip typing; Return runs, Tab completes, up brings a line back, Escape closes; the lints hold'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      C.exec('console.open'); H.frames(2);
      assert(K.edit && K.edit.id === 'console.field', 'the strip opens typing');
      lints('THE CONSOLE');
      type('where'); key('Enter'); await settle(); H.frames(1);
      assert(said().some(s => /^PAGE /.test(s)), 'Return ran the line: ' + said().slice(-3).join('|'));
      assert(K.edit && K.edit.id === 'console.field' && K.edit.value === '', 'still typing, the line empty');
      type('song.b'); key('Tab'); assert(K.edit.value === 'song.bpm ', 'Tab completed: ' + K.edit.value);
      type('value=1'); lints('a line being typed, its signature shown');
      key('Escape'); key('ArrowUp');
      C.exec('console.open'); H.frames(2); C.exec('console.open'); H.frames(2); key('ArrowUp'); assert(K.edit.value === 'where', 'up: the line before: ' + K.edit.value);
      key('Escape'); assert(!U.console.open && !K.edit, 'Escape closes');
    } finally { K.edit = null; U.console.open = 0; A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: LO-RES, the CONSOLE card of MORE by touch: HELP, a line typed and RUN, TAB, CLEAR, a phrase and a fugue'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    H.touched = H.touched || new Set();
    const tapId = id => { H.frames(1); const h = H.hit(id); assert(h, 'no control ' + id); const [x, y] = H.center(h); const was = new Map(C.reached);
      H.down(x, y, touch); H.up(x, y, touch); H.frames(1); for (const [c, k] of C.reached) if (k !== (was.get(c) || 0)) H.touched.add(c); };
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('console.open'); H.frames(2);
      assert(U.lo.card === 'console', 'console.open on LO-RES: the card');
      U.console.log.length = 0; tapId('lo.con.help'); await settle();
      assert(said().some(s => /^WORDS:/.test(s)), 'HELP');
      U.console.draft = 'whe'; tapId('lo.con.tab'); assert(U.console.draft === 'where ', 'TAB: ' + U.console.draft);
      tapId('lo.con.run'); await settle(); H.frames(1); assert(said().some(s => /^PAGE /.test(s)), 'RUN');
      tapId('lo.con.clear'); assert(!U.console.log.length, 'CLEAR');
      await A.consoleLine('lesson');
      const listed=[];
      for (let page=0;page<A.studies.length;page++) {
        const links=U.console.links, last=links.at(-1);
        assert(links.length<=5 && ['MORE','FIRST'].includes(last.label));
        listed.push(...links.slice(0,-1).map(l=>l.line));
        tapId('lo.con.link'+(links.length-1)); await settle();
        if (last.label==='FIRST') break;
      }
      assert.deepStrictEqual(listed,A.studies.map(([name])=>'lesson '+name));
      assert.strictEqual(U.console.links[0].line,'lesson one');
      // composing by touch: the roll at the top, what to do next a button each, show filling the line
      const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4 && x.patterns && x.patterns.length);
      await A.consoleLine('in track ' + (t + 1)); await A.consoleLine('= c4 e g b'); H.frames(1);
      assert(H.hit('lo.con.link0') && H.hit('lo.con.link3'), 'the links, a button each');
      tapId('lo.con.link1'); await settle(); H.frames(1); assert(/^= c4? e g b$/.test(U.console.draft), 'SHOW: the line to edit: ' + U.console.draft);
      lints('the CONSOLE card composing');
      // a lesson by touch: its five links a button each, NEXT a tap
      await A.consoleLine('lesson acid'); H.frames(2);
      assert(H.hit('lo.con.link0') && H.hit('lo.con.link4') && A.lesson().at === 0, 'the lesson\'s links, a button each');
      tapId('lo.con.link0'); await settle(); await settle(); H.frames(1); assert(A.lesson() && A.lesson().at === 1, 'NEXT by touch: ' + JSON.stringify(A.lesson()));
      lints('the CONSOLE card in a lesson');
      await A.consoleLine('lesson return'); await A.consoleLine('lesson three');
      tapId('lo.con.context'); await settle(); H.frames(2);
      assert(A.lesson().inContext && U.lo.scr['lo.study'].y === 0, 'read from the start of the listening note');
      lints('the listening note');
      tapId('lo.con.context'); await settle(); H.frames(2);
      assert(!A.lesson().inContext && A.lesson().at === 0, 'STEP returns to the same prompt');
      await A.consoleLine('lesson return');
      // a list to choose from: four to a page and MORE, a button each
      await A.consoleLine('lesson stop'); await A.consoleLine('in track ' + (t + 1)); await A.consoleLine('osc'); H.frames(2);
      assert(U.console.links.map(l => l.label).join(' ') === 'OFF OSC FM TABLE MORE' && H.hit('lo.con.link4'), 'osc: the kinds four to a page: ' + U.console.links.map(l => l.label).join(' '));
      lints('the CONSOLE card with a list');
      tapId('lo.con.link4'); await settle(); H.frames(1); assert(U.console.links.map(l => l.label).join(' ') === 'PD PLUCK SAMPLE VOICE MORE', 'MORE: the next page');
      tapId('lo.con.link0'); await settle(); H.frames(1); { const op = M.song.tracks[t].patch.ops[U.op | 0]; assert(op.type === 'PD' || (op.type === 'TABLE' && op.table === 'PD'), 'a kind chosen by touch (PD: the oscillator on its PD set, docs/CUBE.md): ' + op.type + ' ' + op.table); }
      // composing from SPL's commands, a line typed and RUN by touch: a line of notes, moved, a fugue from it
      const runLine = async line => { U.console.draft = line; const was = new Map(C.reached); tapId('lo.con.run'); await settle(); await settle(); H.frames(1);
        for (const [c, k] of C.reached) if (k !== (was.get(c) || 0)) H.touched.add(c); };
      U.console.log.length = 0;
      await runLine('phrase.put t=' + t + ' bar=1 bars=1 text="c4 [d e] f [e d]"');
      await runLine('phrase.move t=' + t + ' bar=1 bars=1 how="up" by=2');
      await runLine('phrase.fugue t=' + t + ' stage=2');
      assert(!U.console.log.some(e => e.k === 'err') && ['phrase.put', 'phrase.move', 'phrase.fugue'].every(c => H.touched.has(c)), 'the three by RUN: ' + said().join('|'));
      lints('the CONSOLE card after a fugue');
    } finally { U.console.cur = null; U.console.links = null; K.edit = null; U.lo.card = ''; C.exec('transport.stop', {}); C.exec('view.lores', { on: 0 }); H.frames(2); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: HI-RES, Tab filters what the word could be as it is typed, Tab again steps through them, off the moment the line is left'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      C.exec('console.open'); H.frames(2); assert(!U.console.tab, 'off until Tab');
      type('song.'); assert(!H.hit('console.match.0'), 'no list before Tab');
      key('Tab'); const all = A.consoleFilter(K.edit.value);
      assert(all && all.list.length > 3 && all.list.every(x => x.startsWith('song.')) && H.hit('console.match.0'), 'Tab: the list, a row each: ' + JSON.stringify(all));
      // (song. goes no further: Tab steps, the one it is on lit; again, the next)
      const v1 = K.edit.value; assert(all.list.includes(v1.trim()) && all.cur === 0, 'stepping: the first in the line: ' + v1);
      key('Tab'); const f2 = A.consoleFilter(K.edit.value); assert(f2.cur === 1 && K.edit.value === all.list[1] && f2.list.length === all.list.length, 'Tab again: the next, the list kept: ' + K.edit.value);
      lints('the console filtering');
      // typing narrows it, live
      K.edit.value = ''; K.edit.caret = K.edit.anchor = 0; type('song.b');
      const f3 = A.consoleFilter(K.edit.value); assert(f3 && f3.list.length >= 1 && f3.list.length < all.list.length && f3.list.every(x => x.startsWith('song.b')), 'typing filters: ' + JSON.stringify(f3));
      // Return runs the line: off
      key('Enter'); await settle(); assert(!U.console.tab, 'a line run: off');
      type('track.'); key('Tab'); assert(U.console.tab, 'on again'); key('Escape'); H.frames(1); assert(!U.console.tab, 'Escape: off');
      C.exec('console.open'); H.frames(2); type('track.'); key('Tab'); assert(U.console.tab, 'on');
      H.down(500, 200); H.up(500, 200); H.frames(2); assert(!U.console.tab, 'a click off the line: off');
    } finally { K.edit = null; U.console.open = 0; U.console.tab = null; A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: a command\'s docs under the pointer: the console\'s list, help\'s lines, a button that runs one'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    try {
      await A.help.load(); A.cmdDoc('transport.play');
      const d = A.cmdDoc('transport.play');
      assert(/^transport\.play/m.test(d) && /FRONT PANEL/.test(d) && d.split('\n').length === 3, 'its tip and keys, its arguments, the manual\'s words: ' + d);
      assert(/value=num|value=/.test(A.cmdDoc('song.bpm')), 'its arguments: ' + A.cmdDoc('song.bpm'));
      C.exec('console.open'); H.frames(2); type('song.'); key('Tab');
      const f = A.consoleFilter(K.edit.value), id = f.list[0], row = H.hit('console.match.0');
      assert(row && row.tipInEdit && row.tip === A.cmdDoc(id), 'a row: its docs, shown while typing: ' + (row && row.tip));
      H.move(...H.center(row)); H.frames(1); assert(K.hover && K.hover.id === row.id, 'hovered');
      row.click(); H.frames(1); assert(K.edit.value === id + ' ', 'a click fills it in: ' + K.edit.value);
      key('Escape');
      C.exec('console.open'); H.frames(2); K.edit.value = ''; K.edit.caret = K.edit.anchor = 0; type('help transport'); key('Enter'); await settle(); H.frames(1);
      const cr = K.hits.find(h => /^console\.cmd\./.test(h.id)); assert(cr && cr.tipInEdit && /\ntransport\./.test(cr.tip), 'help\'s lines: a command\'s docs under it');
      key('Escape');
      const b = K.hits.find(h => !h.layer && h.cmd === 'transport.play'); assert(b, 'a button that runs transport.play');
      const dl = K.docLines(b); assert(dl.some(l => /^transport\.play/.test(l)) && dl.some(l => /FRONT PANEL/.test(l)), 'a button\'s tooltip: the docs under its tip: ' + dl.join('|'));
      assert(!K.docLines({ cmd: 'list.choose', tip: 'x' }).length, 'the toolkit\'s own: none');
    } finally { K.edit = null; U.console.open = 0; U.console.tab = null; A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  T['console: LO-RES, TAB filters what the word could be, a button each, a long press says what it does; off when the card is left'] = async () => {
    const start = V.clone(M.song); A.consoleReset();
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tapId = id => { H.frames(1); const h = H.hit(id); assert(h, 'no control ' + id); const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    try {
      await A.help.load();
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('console.open'); H.frames(2);
      U.console.draft = 'song.'; tapId('lo.con.tab'); H.frames(1);
      assert(U.console.tab && H.hit('lo.con.match0') && H.hit('lo.con.match2'), 'TAB: what it could be, a button each');
      const m0 = H.hit('lo.con.match0'), t = window.S88V.lo.tipOf(m0); assert(/^song\./m.test(t) && t.split('\n').length >= 2, 'a long press: its docs: ' + t);
      lints('the CONSOLE card filtering');
      tapId('lo.con.tab'); const f = A.consoleFilter(U.console.draft); assert(f.cur === 1 && U.console.draft === f.list[1], 'TAB again: the next: ' + U.console.draft);
      U.console.draft = 'song.b'; H.frames(1); assert(A.consoleFilter(U.console.draft).list.every(x => x.startsWith('song.b')), 'the draft filters it');
      tapId('lo.con.match0'); assert(/^song\.b\w* $/.test(U.console.draft), 'a tap fills it in: ' + U.console.draft);
      U.lo.card = ''; H.frames(2); assert(!U.console.tab, 'the card left: off');
    } finally { K.edit = null; U.lo.card = ''; U.console.tab = null; C.exec('view.lores', { on: 0 }); H.frames(2); A.consoleReset(); A.setSong(start); H.frames(1); }
  };
  return T;
};
