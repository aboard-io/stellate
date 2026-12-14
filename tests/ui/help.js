// HELP, the machine's manual (roadmap 11; ui/os/app/help.js, ui/os/hires/pages/v-help.js, ui/manual): every command a
// person can run is explained in one chapter's area, so the manual cannot fall behind the machine; each chapter is
// well formed (its words within their lengths, plain ASCII); the HELP page draws every chapter cleanly (the lints);
// F1 over a control opens the manual at it, lit, and BACK returns; the icon glossary is every icon there is; and each
// tutorial, played step by step, makes its song.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, A = window.S88App;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const ready = async () => { await A.help.load(); H.frames(1); };
  T['help: every command a person can run is in exactly one chapter, and every chapter is well formed'] = async () => {
    await ready();
    const H2 = A.help, seen = new Map(), bad = [];
    const ascii = s => /^[\x20-\x7e]*$/.test(s);
    const str = (w, s, max) => { if (typeof s !== 'string' || !s.length) bad.push(w + ': missing'); else { if (s.length > max) bad.push(w + ': ' + s.length + ' characters (at most ' + max + ')'); if (!ascii(s)) bad.push(w + ': not plain ASCII'); } };
    for (const k of H2.CHAPTERS) {
      const c = H2.ch[k]; if (!c) { bad.push(k + ': no chapter'); continue; }
      assert.strictEqual(c.key, k, k + ': its key');
      str(k + ' title', c.title, 40); str(k + ' lead', c.lead, 400);
      (c.about || []).forEach((p, i) => str(k + ' about ' + i, p, 400));
      for (const a of c.areas || []) {
        str(k + ' area name', a.name, 40); str(k + ' ' + a.name, a.text, 400); if (a.where) str(k + ' ' + a.name + ' where', a.where, 80);
        for (const id of a.cmds || []) { if (!C.get(id)) bad.push(k + ' ' + a.name + ': no command ' + id); if (seen.has(id)) bad.push(id + ': in ' + seen.get(id) + ' and ' + k); else seen.set(id, k); }
      }
      for (const h of c.howto || []) { str(k + ' how-to', h.title, 60); h.steps.forEach((s, i) => str(k + ' ' + h.title + ' ' + (i + 1), s, 160)); }
    }
    const missing = C.all().filter(c => c.scope !== 'lores' && c.scope !== 'ui' && !/^test\./.test(c.id) && !seen.has(c.id)).map(c => c.scope + ' ' + c.id);
    assert.deepStrictEqual(bad, [], 'the chapters');
    assert.deepStrictEqual(missing, [], 'every command explained in one chapter (put a new one in its page\'s chapter, ui/manual)');
  };
  T['help: the HELP page draws every chapter, the icons and the tutorials, the lints holding'] = async () => {
    await ready();
    H.page('notes'); C.exec('help.open', { cmd: '' }); H.frames(2);
    assert.strictEqual(U.page, 'help'); assert.strictEqual(U.help.ch, 'notes', 'opened at the page it was opened from');
    for (const ch of A.help.CHAPTERS.concat(A.help.EXTRA)) {
      C.exec('help.chapter', { ch }); H.frames(1); lints('HELP ' + ch);
      // scrolled to the end, too
      const sc = K.scrolls['hp.text']; sc.v = 1e6; H.frames(1); lints('HELP ' + ch + ' at its end'); sc.v = 0;
    }
    // THE BLOCKS: every node kind of the three microcodes, a page each, its sockets and settings
    const fams = A.help.blocks(), count = o => Object.keys(o.NODES).length;
    assert.deepStrictEqual(fams.map(f => f.nodes.length), [count(window.S88Micro), count(window.S88Note), count(window.S88Pix)], 'every node kind');
    const lp = fams[0].nodes.find(b => b.type === 'LOWPASS'); assert(lp && /HZ \(C\)/.test(lp.ins) && /Q 0.1 TO 40 \(0.707\)/.test(lp.params), 'its sockets and settings: ' + JSON.stringify(lp));
    C.exec('help.chapter', { ch: 'blocks' }); H.frames(1); assert(H.texts.some(x => x.s === 'THE BLOCKS'), 'THE BLOCKS drawn');
    // a sound block heard: its own small patch round the test sound, made on the screen; NATIVE none
    const c0 = L.calls.length; C.exec('help.hear', { type: 'LOWPASS' });
    assert.deepStrictEqual(L.calls.slice(c0).filter(x => x[0] === 'playBuffer'), [['playBuffer', 2, 64000, 32000]], 'two seconds of it');
    assert.strictEqual(C.exec('help.hear', { type: 'NATIVE' }), false, 'NATIVE: nothing to hear');
    const s = window.S88Micro.demoSound('DELAY', 32000), dry = window.S88Micro.demoSound('IN', 32000); assert(s && dry && s.L.some((v, i) => Math.abs(v - dry.L[i]) > 0.01), 'the DELAY heard as itself, not the dry sound');
    C.exec('help.back'); H.frames(1);
    assert.strictEqual(U.page, 'notes', 'BACK returns to the page');
  };
  T['help: F1 over a control opens the manual at it, lit'] = async () => {
    await ready();
    H.page('mix'); H.frames(1);
    const b = H.hit('t.play'); assert.ok(b, 'PLAY on the top bar');
    H.move(...H.center(b)); H.frames(1);
    H.key('F1'); H.frames(2);
    assert.strictEqual(U.page, 'help'); assert.strictEqual(U.help.ch, 'machine'); assert.strictEqual(U.help.cmd, 'transport.play');
    const lit = K.hits.find(h => /^hp\.text\.\d+$/.test(h.id) && K.scrolls['hp.text']);
    assert.ok(lit, 'the chapter drawn');
    lints('HELP at PLAY');
    C.exec('help.back'); H.frames(1); assert.strictEqual(U.page, 'mix');
    // and a page's own control: its chapter
    C.exec('help.open', { cmd: 'mix.smart' }); H.frames(1);
    assert.strictEqual(U.help.ch, 'mix');
    C.exec('help.back'); H.frames(1);
    for (const [cmd,ch] of [['vid.capture','vid'],['loss.send','audio'],['course.read','machine'],['chords.inspect','chords']]) {
      C.exec('help.open',{cmd}); H.frames(2);
      assert.strictEqual(U.help.ch,ch);
      assert.strictEqual(U.help.cmd,cmd);
      assert(K.scrolls['hp.text'].v>0,cmd+' scrolls to its explanation');
      C.exec('help.back'); H.frames(1);
    }
  };
  T['icons: drawing a personal button, switching sizes and restoring the original leaves the song alone'] = async () => {
    await ready();
    const G = window.S88G, E = A.iconEditor, song = JSON.stringify(M.song);
    for (const name of Object.keys(G.ICONS)) for (const n of G.iconSizes(name)) {
      const px = G.iconSource(name, n);
      assert.strictEqual(px.length, n*n, name);
      assert(px.some(c => c !== '.') && px.every(c => /^(?:ink|accent|\.|#[a-fA-F0-9]{6})$/.test(c)), name + n);
    }
    const act = action => C.exec('icon.action', { action });
    C.exec('help.open', {ch:'icons'}); C.exec('icon.edit', {name:'play',size:12}); lints('edit play');
    const d = E.current;
    act('CLEAR'); assert(!C.when('icon.action', {action:'APPLY'}));
    H.clickId('icon.tool.LINE'); H.frames(1);
    const g = K.hits.find(h => h.id === 'icon.grid');
    H.down(g.x+2,g.y+2); H.move(g.x+g.w-2,g.y+g.h-2); H.up(g.x+g.w-2,g.y+g.h-2);
    assert.strictEqual(d.pixels.filter(c => c === 'ink').length,12);
    act('UNDO'); assert(d.pixels.every(c => c === '.')); act('REDO');
    C.exec('icon.tool',{tool:'FILL'}); C.exec('icon.ink',{colour:'#fe0088'});
    C.exec('icon.stroke',{pts:[[0,1]]}); assert.strictEqual(d.pixels.filter(c => c === '#fe0088').length,66);
    act('APPLY'); assert.deepStrictEqual(E.saved(d),d.pixels);
    C.exec('icon.edit',{name:'play',size:24}); assert.strictEqual(E.current.n,24);
    act('DONE'); C.exec('icon.edit',{name:'play'}); assert.strictEqual(E.current,d);
    act('ORIGINAL'); act('APPLY'); assert.deepStrictEqual(E.saved(d),G.iconSource('play',12));
    C.exec('icon.tool',{tool:'DRAW'}); C.exec('icon.ink',{colour:'ink'});
    C.exec('help.back'); assert.strictEqual(E.current,null); C.exec('help.back');
    assert.strictEqual(JSON.stringify(M.song),song);
  };
  T['help: the icon glossary is every icon there is, each what it is a picture of'] = async () => {
    await ready();
    const named = new Set(A.help.icons.flatMap(f => f.icons.map(i => i.name)));
    const all = Object.keys(window.S88G.ICONS).filter(n => !named.has(n));
    assert.deepStrictEqual(all, [], 'icons with no entry (each drawing\'s is:, tools/icons/src; node tools/make_icons.mjs)');
  };
  T['help: SPL tutorial drafts watch actions without performing them and reject a bad step before opening'] = async () => {
    await ready();
    const before=V.clone(M.song), original=U.track, library=A.help.tuts;
    const src=['tutorial("Test", {page:"notes"})',
      'watch("track.select", "Choose the first track.", {args:{t:0}, miss:"Try the first row.", done:"First row selected.", focus:"trk.0"})'].join('\n');
    try {
      const short='tutorial("Find the keys", {page:"notes"})\nwatch("track.select","Select the third track.",{args:{t:2}})';
      const step=window.S88Spl.tutorial(window.S88Spl.parse(short)).value.steps[0];
      assert.strictEqual(step.focus,'trk.2');
      assert.strictEqual(step.miss,'Choose track 3.');
      assert.strictEqual(step.page,'notes');
      assert.deepStrictEqual(step.touch,['TRACK 3','Pick it in the list.']);
      assert.strictEqual(A.splInspect(short.replace('t:2','t:-1')).line,2);
      const unlink='tutorial("Links")\nwatch("section.unlink","Split the repeat.",{args:{k:1}})';
      assert.strictEqual(A.splInspect(unlink.replace('k:1','k:-1')).line,2);
      assert.strictEqual(A.splInspect(unlink.replace('k:1','k:512')).line,2);
      const prefix=short.slice(0,short.indexOf('track.select'));
      const tab=text=>A.splChange(text,text.length,text.length,'Tab',false,'script');
      assert.strictEqual(tab(prefix+'track.selec').text,'t');
      const typo=tab(prefix+'track.selet');
      assert.strictEqual(typo.from,prefix.length);
      assert.strictEqual(typo.text,'track.select');
      assert.strictEqual(tab(prefix+'track.select", "track.selec').text,'');
      const unfinished=prefix+'track.select", "Try it", {\n  args: {';
      assert.match(A.splCallHint(unfinished,unfinished.length),/track.select.*t:/);
      for (const [badStep,hint] of [
        [short.replace('track.select','track.selet'),'track.select'],
        [short.replace('args:', 'agrs:'),'args'],
        [short.replace('args:{t:2}','mark:{side:"left",span:24}'),'paint.stroke'],
        [short.replace('track.select','paint.stroke').replace('args:{t:2}','mark:{side:"right",span:0}'),'span'],
        [short.replace('t:2','track:2'),'use t:'],
        [short.replace('args:{t:2}', 'try:{track:2}'),'In try use t:'],
        [short.replace('t:2','t:1,t:2'),'Duplicate tutorial field t'],
      ]) {
        const check=A.splInspect(badStep);
        assert(!check.ok && check.line===2 && check.error.includes(hint),JSON.stringify(check));
        const run=await A.splRun(badStep);
        assert(!run.ok && run.line===2 && run.error===check.error && !A.help.tut(),JSON.stringify(run));
      }
      const bad=src+'\nsong.init';
      assert.strictEqual(A.splInspect(bad).line,3);
      assert(!(await A.splRun(bad)).ok && !A.help.tut());
      assert.strictEqual(A.splInspect(src.replace('track.select','track.typo')).line,2);
      assert.strictEqual(A.splInspect(src.replace('miss:', 'oops:')).line,2);
      assert.strictEqual(A.splInspect(src.replace('miss:', 'pointer:[2,0], miss:')).line,2);
      const r=await A.splRun(src); H.frames(2);
      assert(r.ok && r.cmds===0 && !U.help.ready && A.help.tut().title==='Test',r.error);
      assert.strictEqual(U.track,original);
      assert(r.tutorial && A.help.tuts===library);
      C.exec('track.select',{t:1}); H.frames(2);
      assert(!U.help.ready && H.texts.some(t=>t.s.includes('Try the first row.')));
      C.exec('track.select',{t:0}); H.frames(2);
      assert(U.help.ready && H.texts.some(t=>t.s.includes('First row selected.')));
      H.clickId('tut.skip'); H.frames(2);
      assert(!A.help.step());
      assert.deepStrictEqual(M.song,before);
    } finally { C.exec('tutorial.stop'); C.exec('track.select',{t:original}); H.frames(2); }
  };

  T['help: checked notes reject impossible SPL targets before opening a guide'] = () => {
    const sample=A.help.tuts.find(t=>t.key==='rock').steps.find(s=>s.part?.check==='notes').try.notes;
    const src=(check,notes)=>'tutorial("Check")\nwatch("note.add","Try.",{part:{k:0,t:2,check:"'+check+'"},try:{notes:'+JSON.stringify(notes)+'}})';
    for(const [check,notes] of [['notes',[]],['notes',[sample[0],sample[0]]],['beats',sample],['other',sample],
        ['notes',[{...sample[0],l:0}]],['notes',[{...sample[0],n:128}]],['beats',[{...sample[0],s:1}]]]) {
      const bad=A.splInspect(src(check,notes));
      assert(!bad.ok && bad.line===2,bad.error);
    }
    assert(A.splInspect(src('notes',sample)).ok);
  };
  T['help: listening cues wait for the song, recover from Stop and reject missing sections'] = async () => {
    await ready();
    const saved=V.clone(M.song), before=H.statusPatch;
    const src='tutorial("Follow")\nwatch("section.launch","Follow.",{args:{k:0},listen:["Opening","Return"]})';
    try {
      for (const bad of [src.replace('section.launch','section.select'),src.replace('k:0','k:511'),src.replace(',"Return"','')])
        assert.equal(A.splInspect(bad).line,2);
      await C.exec('song.init',{},{confirmed:true});
      H.page('arrange');
      const result=await A.splRun(src);assert(result.ok,result.error);
      C.exec('section.launch',{k:0});H.frames(2);
      assert.match(A.help.listening().hint,/missing/);
      C.exec('section.ghost',{k:0});H.frames(1);
      C.exec('section.launch',{k:1});H.frames(1);
      assert(!A.help.stepReady() && U.help.mistake.includes('section 1'));
      C.exec('section.launch',{k:0});
      H.statusPatch={section:0,transport:{playing:true,mode:'PATTERN',posSteps:1}};H.frames(2);
      assert.match(A.help.listening().hint,/Stop/);
      C.exec('transport.stop'); H.statusPatch=before; H.frames(2);
      assert(!A.help.stepReady() && U.help.mistake.includes('Restart'));
      C.exec('section.launch',{k:0});H.frames(1);
      H.listenThrough();
      C.exec('transport.stop');H.frames(2);
      assert(A.help.stepReady());
    } finally {H.statusPatch=before;C.exec('tutorial.stop');C.exec('transport.stop');V.setSong(saved);}
  };
  T['help: The Return validates one-based step ranges in SPL'] = () => {
    const src=range=>'tutorial("When")\nwatch("note.add","Draw.",{part:{k:0,t:2,range:'+range+'}})';
    for(const invalid of ['[0,1]','[1]','[4,2]','[1,257]','[1,2.5]','"early"']) {
      const check=A.splInspect(src(invalid));
      assert(!check.ok && check.line===2 && /range/.test(check.error),invalid);
    }
    assert(!A.splInspect(src('[1,4]').replace('note.add','track.select')).ok);
    assert(A.splInspect(src('[1,1]')).ok);
  };
  T['help: The Return follows the intended pattern through a detour and Undo'] = async () => {
    await ready();
    const original=V.clone(M.song);
    try {
      C.exec('tutorial.start',{key:'return'}); H.frames(1);
      const t=A.help.tut(), last=t.steps.findIndex(s=>s.part?.separate);
      assert(last>0);
      for(let i=0;i<last;i++){
        const s=A.help.step();
        if (U.page!==s.page) {
          assert.strictEqual(H.hit('tut.go').cmd,'go.'+s.page);
          H.clickId('tut.go'); H.frames(1);
          assert.strictEqual(U.page,s.page);
        }
        if (s.guide) assert(H.texts.some(x=>x.s===s.guide),s.guide);
        if (s.part?.range) {
          const [first,last]=s.part.range, grid=H.hit('roll.grid'), frames=[], draw=H.G.frame;
          H.G.frame=(x,y,w,h,c)=>{if(y===grid.y && c==='amber') frames.push([x,w]); return draw(x,y,w,h,c);};
          try { H.frames(1); } finally { H.G.frame=draw; }
          const sw=grid.w/C.ctx().pat.len;
          assert(frames.some(([x,w])=>Math.abs(x-grid.x-(first-1)*sw)<=1 && Math.abs(w-(last-first+1)*sw)<=1),'only the requested steps are lit');
          const wrong=first===1?last:first-2;
          C.exec(s.cmd,{notes:s.try.notes.map(n=>({...n,s:wrong}))}); H.frames(1);
          assert(!A.help.stepReady() && H.texts.some(t=>t.s.includes(first===1?'Late.':'Early.')));
          C.exec('edit.undo'); assert(!A.help.stepReady());
        }
        if (s.cmd==='cell.set') {
          const before=V.clone(M.song);
          C.exec('cell.set',{...s.args,k:0}); H.frames(2);
          assert(A.help.arrangeGoal().undo && !A.help.stepReady());
          assert.match(A.help.arrangeGoal().hint,/Section 1.*2/);
          C.exec('section.bars',{k:0,bars:3});
          assert(!A.help.arrangeGoal().undo);
          C.exec('edit.undo'); assert(A.help.arrangeGoal().undo);
          C.exec('edit.undo'); assert(!A.help.arrangeGoal().undo);
          C.exec('edit.redo'); assert(A.help.arrangeGoal().undo);
          C.exec('edit.undo'); assert.deepStrictEqual(M.song,before);
        }
        if (s.cmd==='cell.copyNotes') {
          const before=V.clone(M.song);
          C.exec('cell.editNotes',s.args); H.frames(2);
          assert(H.texts.some(x=>x.s.includes('Edits reach 2 sections')));
          assert(!A.help.arrangeGoal()?.undo && !A.help.stepReady());
          C.exec('note.add',t.steps[last].try); H.frames(1);
          assert(A.help.arrangeGoal()?.undo);
          assert.match(A.help.arrangeGoal().hint,/Changed 2 sections/);
          C.exec('edit.undo'); H.frames(1);
          assert.deepStrictEqual(M.song,before);
          H.clickId('tut.go'); H.frames(1);
          for (const [cmd,args,hint] of [
            ['cell.copyNotes',{...s.args,t:3},/KEYS/],
            ['cell.newNotes',s.args,/empty/],
            ['cell.set',{...s.args,p:-1},/silences/]
          ]) {
            C.exec(cmd,args); H.frames(2);
            assert(A.help.arrangeGoal()?.undo && !A.help.stepReady(),cmd);
            assert.match(A.help.arrangeGoal().hint,hint);
            C.exec('edit.undo'); H.frames(1);
            assert(!A.help.arrangeGoal()?.undo && !A.help.stepReady());
            assert.deepStrictEqual(M.song,before);
            if (H.hit('tut.go')) { H.clickId('tut.go'); H.frames(1); }
          }
        }
        await C.exec(s.cmd,{...s.try,...s.args},{confirmed:true}); H.frames(2);
        if (s.listen) H.listenThrough();
        if (s.part?.range) {
          C.exec('edit.undo'); assert(!A.help.stepReady());
          C.exec('edit.redo'); H.frames(1); assert(A.help.stepReady());
          const [first,last]=s.part.range;
          C.exec('note.edit',{i:0,s:first===1?last:first-2});
          assert(!A.help.stepReady(),'moving outside the strip reopens the task');
          C.exec('edit.undo'); H.frames(1); assert(A.help.stepReady());
        }
        assert(A.help.stepReady() && U.help.step===i && H.texts.some(t=>t.s==='NEXT'));
        H.clickId('tut.skip'); H.frames(1);
        assert.strictEqual(U.help.step,i+1);
      }
      const s=A.help.step();
      assert(!H.hit('tut.go'));
      V.undo(); H.frames(2);
      assert.strictEqual(H.hit('tut.go').cmd,'cell.copyNotes');
      H.clickId('tut.go'); H.frames(2);
      assert.strictEqual(U.help.step,last);
      assert(!H.hit('tut.go'));
      const copy=V.clone(M.song);
      C.exec('cell.editNotes',{k:0,t:2}); H.frames(2);
      C.exec('note.add',s.try); H.frames(2);
      assert(!A.help.stepReady() && U.help.mistake);
      assert.strictEqual(U.help.step,last,'a note in the opening does not finish the return');
      V.undo(); H.frames(2);
      assert.deepStrictEqual(M.song,copy);
      C.exec('track.select',{t:3}); H.frames(2);
      assert.strictEqual(H.hit('tut.go').cmd,'cell.editNotes');
      H.clickId('tut.go'); H.frames(2);
      assert.strictEqual(A.help.partAction(s.part),null);
      assert.deepStrictEqual(M.song,copy,'returning to the pattern leaves the song unchanged');
      C.exec('note.add',s.try); H.frames(2);
      assert(A.help.stepReady());
      H.clickId('tut.skip'); H.frames(1);
      assert.strictEqual(U.help.step,last+1);
    } finally { C.exec('tutorial.stop'); C.exec('transport.stop'); V.setSong(original); H.frames(2); }
  };
  T['help: drum tutorials follow the real row, including wrong hits, undo and redo'] = async () => {
    const song=V.clone(M.song), track=U.track, guide=A.help;
    try {
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(0);
      const t=guide.tuts.find(t=>t.key==='acid'), step=t.steps.find(s=>s.hits);
      const [first,...rest]=step.hits;
      guide.preview({...t,page:'notes',steps:[step]});
      const hit=(n,pad=step.args.pad)=>C.exec('drum.hit',{pad,s:n-1});
      hit(first,1); assert.match(U.help.mistake,/Wrong row/);
      assert.strictEqual(guide.drumGoal().count,0); C.exec('edit.undo');
      assert.strictEqual(U.help.mistake,'');
      for (const n of rest.reverse()) hit(n);
      assert.deepStrictEqual(guide.drumGoal().missing,[first]);
      hit(first); lints('complete drum row');
      assert(guide.stepReady() && H.texts.some(t=>t.s==='NEXT'));
      C.exec('edit.undo'); assert(!guide.stepReady());
      C.exec('edit.redo'); assert(guide.stepReady());
      hit(first); assert(!guide.stepReady()); hit(first);
      const extra=first+1; hit(extra);
      assert(!guide.stepReady()); assert.deepStrictEqual(guide.drumGoal().extra,[extra]);
      lints('one extra hit'); assert(H.texts.some(t=>t.s.includes('Remove step '+extra)));
      hit(extra); assert(guide.stepReady());
      const header='tutorial("Check")\n';
      for (const hits of ['[]','[0]','[17]','[1,1]','[1.5]']) {
        const result=A.splInspect(header+'watch("drum.hit","Check",{args:{pad:0}, hits:'+hits+'})');
        assert.strictEqual(result.line,2,hits);
      }
      assert.strictEqual(A.splInspect(header+'watch("drum.hit","Check",{hits:[1]})').line,2);
      assert.strictEqual(A.splInspect(header+'watch("track.select","Check",{args:{pad:0},hits:[1]})').line,2);
    } finally { C.exec('tutorial.stop'); V.setSong(song); V.selectTrack(track); }
  };
  T['help: Acid listens for a sweep on the right track in either direction'] = async () => {
    await ready();
    const song=V.clone(M.song), track=U.track, guide=A.help;
    const acid=guide.tuts.find(t=>t.key==='acid'), step=acid.steps.find(s=>s.sweep);
    const src='tutorial("Test")\nwatch("patch.value","Sweep",{args:{key:"cut"},sweep:{track:1,left:"Close",right:"Open"}})';
    for(const bad of [src.replace('track:1','track:9'),src.replace('patch.value','track.select'),src.replace('left:"Close",','')])
      assert.equal(A.splInspect(bad).line,2);
    const set=(value,key='cut')=>C.exec('patch.value',{key,value});
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('transport.play'); H.frames(2);
      for (const sign of [-1,1]) {
        V.selectTrack(1);set(64);
        guide.preview({...acid,page:'sound',steps:[step]}); H.frames(2);
        { const f0=H.G.frame, marks=[];
          H.G.frame=(fx,fy,fw,fh,c,...r)=>{ if (c==='amber' || c==='plus') marks.push([fx,fy,fw,fh]); return f0(fx,fy,fw,fh,c,...r); };
          try { H.frames(1); } finally { H.G.frame=f0; }
          const pt=H.hit('v.cube.wire.pt'); assert(pt, 'the filter\'s cube in WIRE, its point'); // (where it was drawn that frame)
          assert(marks.some(([fx,fy,fw,fh])=>fx<=pt.x && fx+fw>=pt.x+pt.w && fy<=pt.y && fy+fh>=pt.y+pt.h && fw<60), 'the guide marks the point: '+JSON.stringify(marks.slice(0,6))); }
        V.selectTrack(2);set(4);set(110);
        assert(guide.sweepGoal().wrongTrack && !guide.stepReady());
        V.selectTrack(1);set(32,'res');
        assert(U.help.mistake && !guide.stepReady());
        set(64+sign*3);assert(guide.sweepGoal().progress<.5);
        set(64+sign*35);H.frames(2);
        assert(!guide.stepReady() && guide.sweepGoal().direction===sign);
        assert(H.texts.some(t=>t.s.includes(sign>0?'Brighter':'Darker')));
        set(64+sign*33);assert(!guide.stepReady());
        set(64);assert(guide.stepReady());
        C.exec('edit.undo');assert(!guide.stepReady());
        C.exec('tutorial.stop');
      }
    } finally {C.exec('tutorial.stop');C.exec('transport.stop');V.setSong(song);V.selectTrack(track);}
  };
  T['help: Acid checks the played steps, including a real pitch change, slide and accent'] = async () => {
    const song=V.clone(M.song), track=U.track, guide=A.help;
    try {
      const watch='tutorial("Steps", {page:"notes"})\nwatch("step.gate","Try it.",{steps:{track:1,count:3}})';
      for (const bad of ['track:-1','count:17','count:0','count:1.5','key:2']) {
        assert.strictEqual(A.splInspect(watch.replace('track:1,count:3',bad)).line,2);
      }
      assert.strictEqual(A.splInspect(watch.replace('step.gate','step.slide')).line,2);
      const comparison=watch.replace('step.gate','step.accent').replace('count:3','section:1,compare:0');
      assert(A.splInspect(comparison).ok);
      for (const bad of ['compare:1','compare:-1','compare:512','other:0'])
        assert.equal(A.splInspect(comparison.replace('compare:0',bad)).line,2);
      await C.exec('song.init',{}, {confirmed:true}); V.selectTrack(1);
      C.exec('track.mode',{v:1}); C.exec('notes.view',{v:1});
      const t=guide.tuts.find(t=>t.key==='acid');
      guide.preview({...t,page:'notes',steps:t.steps.filter(s=>s.steps)});
      const state=()=>guide.stepGoal(), hit=s=>C.exec('step.gate',{s});
      hit(0); assert.strictEqual(state().count,1); assert(!guide.stepReady());
      hit(0); assert.strictEqual(state().count,0);
      for (let i=0;i<state().total;i++) hit(i*2);
      assert(guide.stepReady());
      C.exec('edit.undo'); assert(!guide.stepReady()); C.exec('edit.redo');
      V.selectTrack(2); assert(!guide.stepReady()); assert.strictEqual(state().focus,'trk.1');
      V.selectTrack(1); assert(guide.stepReady()); C.exec('tutorial.skip');
      assert.strictEqual(state().focus,'st.gate'); assert(!guide.stepReady());
      hit(1); assert.strictEqual(state().focus,'st.notes');
      C.exec('roll.select'); assert.strictEqual(state().focus,'roll.draw');
      C.exec('roll.draw'); assert.strictEqual(state().focus,'st.notes');
      assert(!guide.stepReady(),'equal pitches are not a jump');
      const n=C.ctx().pat.notes.find(x=>x.s===0).n;
      C.exec('step.pitch',{s:1,n:n+1}); assert(guide.stepReady()); C.exec('tutorial.skip');
      C.exec('step.slide',{s:0}); assert(!guide.stepReady()); assert(U.help.mistake);
      assert(state().marks.includes(1)); lints('slide targets');
      C.exec('step.slide',{s:1}); assert(guide.stepReady());
      C.exec('edit.undo'); assert(!guide.stepReady()); C.exec('edit.redo'); assert(guide.stepReady());
      C.exec('tutorial.skip'); assert(!guide.stepReady());
      C.exec('step.accent',{s:1}); assert(guide.stepReady());
      C.exec('step.accent',{s:1}); assert(!guide.stepReady());
    } finally { C.exec('tutorial.stop'); V.setSong(song); V.selectTrack(track); }
  };
  T['help: Save waits for storage and ignores late replies after restarting'] = async () => {
    await ready();
    const save=V.saveSong, help=A.help, step=help.tuts.find(t=>t.key==='minuet').steps.at(-1);
    const begin=()=>help.preview({key:'save',title:'SAVE',page:'files',steps:[step]});
    try {
      let finish;
      V.saveSong=()=>new Promise(resolve=>finish=resolve);
      begin();
      const failed=C.exec('file.save');
      assert(!help.stepReady()); finish(null);await failed;
      assert(!help.stepReady());assert.match(U.help.mistake,/Save failed/);
      const stale=C.exec('file.save');
      C.exec('tutorial.stop');begin();finish(new Uint8Array(1));await stale;
      assert(!help.stepReady());
      const retry=C.exec('file.save');
      finish(new Uint8Array(1));await retry;
      assert(help.stepReady() && !U.help.mistake);
    } finally {V.saveSong=save;C.exec('tutorial.stop');}
  };
  T['help: a section watch counts partial loops and catches the wrong section'] = async () => {
    await ready();
    const original=V.clone(M.song), track=U.track, arrange={...U.arrange};
    try {
      const src='tutorial("Count", {})\nwatch("section.bars","Set BARS.",{loopTrack:2,args:{k:0,bars:3}})';
      assert(A.splInspect(src).ok);
      for(const bad of [src.replace('Track:2','Track:8'),src.replace('bars:3','bars:0'),
          src.replace('k:0','k:-1'),src.replace('section.bars','section.copy').replace(',bars:3','')])
        assert(!A.splInspect(bad).ok,bad);
      await C.exec('song.init',{},{confirmed:true});
      V.selectTrack(2);C.exec('pattern.len',{value:12});
      C.exec('section.ghost',{k:0});C.exec('section.select',{k:1});
      const step=A.help.tuts.find(t=>t.key==='minuet').steps.find(s=>s.cmd==='section.bars');
      A.help.preview({key:'count',title:'COUNT',page:'arrange',steps:[step]});H.frames(2);
      assert.match(A.help.arrangeGoal().hint,/Select section 1/);
      assert.strictEqual(V.arrangeFocus.rect.y,H.hit('song.scenes').y+2);
      C.exec('section.bars',{k:1,bars:3});H.frames(2);
      assert(A.help.arrangeGoal().undo && !A.help.stepReady());
      assert(H.texts.some(t=>t.s.includes('Resized section 2. Undo.')));
      C.exec('edit.undo');C.exec('section.select',{k:0});
      C.exec('section.bars',{k:0,bars:4});H.frames(2);
      assert(!A.help.stepReady());
      assert(H.texts.some(t=>t.s.includes('5 loops + 4 steps.')));
      assert.deepStrictEqual(A.help.arrangeGoal().ruler,{track:'KEYS',len:12,steps:64,bars:4});
      assert(H.texts.some(t=>t.s==='KEYS / 12 STEPS'));
      C.exec('section.bars',{k:0,bars:3});H.frames(2);
      assert(A.help.stepReady() && H.texts.some(t=>t.s.includes('4 loops.')));
      C.exec('edit.undo');assert.strictEqual(A.help.arrangeGoal().count,'5 loops + 4 steps');
      C.exec('edit.redo');assert(A.help.stepReady());
    } finally { C.exec('tutorial.stop'); V.setSong(original); V.selectTrack(track);Object.assign(U.arrange,arrange); }
  };
  T['help: Minuet checks the length of the requested instrument and follows Undo'] = async () => {
    await ready();
    const original=V.clone(M.song), track=U.track;
    try {
      const watch='tutorial("Length", {})\nwatch("pattern.len","Set Steps.",{part:{k:0,t:2},args:{value:12}})';
      assert(A.splInspect(watch).ok);
      for(const bad of ['0','257','1.5']) assert.match(A.splInspect(watch.replace('12',bad)).error,/1 to 256/);
      C.exec('song.init',{},{confirmed:true});
      C.exec('tutorial.start',{key:'minuet'});
      while (A.help.step() && A.help.step().cmd!=='pattern.len') C.exec('tutorial.skip');
      H.page('notes'); C.exec('track.select',{t:0});
      C.exec('pattern.len',{value:12}); H.frames(2);
      assert(!A.help.stepReady());
      assert(A.help.arrangeGoal().undo);
      assert(H.texts.some(x=>x.s.includes('Wrong pattern')));
      C.exec('edit.undo'); H.frames(2);
      assert(!A.help.arrangeGoal().undo);
      H.clickId('tut.go'); H.frames(2);
      assert.strictEqual(U.track,2);
      C.exec('pattern.len',{value:13}); H.frames(2);
      assert.strictEqual(A.help.arrangeGoal().hint,'1 step shorter.');
      C.exec('pattern.len',{value:12}); H.frames(2);
      assert(A.help.stepReady());
      C.exec('edit.undo'); assert(!A.help.stepReady());
      C.exec('edit.redo'); assert(A.help.stepReady());
      lints('length correction');
      for (const t of [3,1]) {
        do { C.exec('tutorial.skip'); } while (A.help.step() && A.help.step().cmd!=='pattern.len');
        H.frames(2);
        assert.strictEqual(A.help.step().part.t,t);
        assert(!A.help.stepReady(),'the last instrument already has 12 steps');
        H.clickId('tut.go'); H.frames(2);
        assert.strictEqual(U.track,t);
        C.exec('pattern.len',{value:12}); H.frames(2);
        assert(A.help.stepReady());
      }
      assert.deepEqual(M.song.tracks.slice(0,4).map(t=>t.patterns[0].len),[16,12,12,12]);
    } finally { C.exec('tutorial.stop'); V.setSong(original); V.selectTrack(track); }
  };
  T['help: each tutorial, played step by step, makes its song'] = async () => {
    await ready();
    assert.ok(A.help.tuts.length >= 3, 'three first songs');
    for (const t of A.help.tuts) {
      C.exec('song.init', {}, { confirmed: true }); H.frames(1);
      C.exec('tutorial.start', { key: t.key }); H.frames(1);
      for (let i = 0; i < t.steps.length; ++i) {
        const s = t.steps[i]; assert.strictEqual(U.help.step, i, t.key + ': on step ' + (i + 1));
        if (s.page) H.page(s.page);
        if (s.page==='arrange') {
          const rect=V.arrangeFocus?.rect;
          if (s.cmd==='section.bars') assert.strictEqual(rect?.x,H.hit('song.bars').x,'focus the length control, not the ruler');
          if (s.cmd==='section.launch') assert(rect && rect.w<H.hit('song.scenes').w,'highlight just one heading');
          if (s.cmd==='cell.copyNotes' && t.key==='acid')
            assert(H.texts.some(q=>q.s.includes('shares notes across sections 1, 2')));
          if (s.cmd==='cell.set' || s.cmd==='cell.copyNotes') {
            const grid=H.hit('song.grid');
            assert(rect && rect.w<grid.w && rect.h<grid.h && rect.y>=grid.y,'focus a single cell');
          }
        }
        const id = s.cmd || s.cmds[0], c = C.get(id); assert.ok(c, t.key + ' step ' + (i + 1) + ': no command ' + id);
        let args = Object.assign({}, s.try || {}, s.args || {});
        if (!s.try && !s.args && c.gen) { const g = c.gen(C.ctx(), () => 0.5); if (g) args = g; }
        if (id==='vid.clipLength') C.exec('vid.findClip',{ch:0,k:0});
        if (s.clipBar && id!=='vid.scrub') args.k=A.vid.ui().cue;
        if (s.clipTool) args.value=1+A.clipTools.findIndex(tool=>tool.name===s.clipTool);
        if (s.painting) args.slot=A.paint.ui().slot;
        if (s.bar) {
          C.exec('vid.scrub',{step:-1});
          assert.strictEqual(U.help.step,i,'leaving the ruler does not count');
        }
        if (s.clipTool) {
          C.exec('vid.mangle',{k:0,value:args.value});
          assert.strictEqual(U.help.step,i,'the other clip does not count');
          C.exec('vid.mangle',{k:0,reset:1});
          C.exec('vid.mangle',{k:args.k,value:1+A.clipTools.findIndex(tool=>tool.name==='02-normal')});
          assert.strictEqual(U.help.step,i,'a different tool does not count');
        }
        if (s.steps) {
          if (s.steps.compare!=null) {
            C.exec('cell.editNotes',{k:s.steps.compare,t:s.steps.track});H.frames(1);
            assert(!A.help.stepReady() && H.hit('tut.go').cmd==='cell.editNotes');
            H.clickId('tut.go');C.exec('notes.view',{v:1});H.frames(1);
          }
          const goal=A.help.stepGoal();
          if (id==='step.gate') {
            for (let j=0;j<goal.total-1;j++) C.exec(id,{s:j});
            args.s=goal.total-1;
          } else {
            args.s=goal.marks[0];
            if (id==='step.pitch') args.n=C.ctx().pat.notes.find(n=>n.s===args.s).n+1;
          }
          assert(!A.help.stepReady());
        }
        if (s.hits) {
          for (const step of s.hits.slice(0,-1)) {
            C.exec(id,{...args,s:step-1});
            assert(!A.help.stepReady(),'a partial row cannot finish the step');
          }
          args.s=s.hits.at(-1)-1;
        }
        if (s.part?.check) {
          const goal=()=>A.help.noteGoal();
          for (let n=0;n<3 && A.help.noteTool();n++) {
            const tool=A.help.noteTool();
            assert(H.texts.some(t=>t.s.includes(tool.hint.split('.')[0])),tool.hint);
            H.clickId(tool.focus); H.frames(2);
          }
          const grid=H.hit('roll.grid');
          assert(grid,t.key+' step '+(i+1)+' needs the roll');
          const total=goal().total;
          assert.strictEqual(total,s.part.check==='beats'?C.ctx().pat.len/s.try.notes[0].l:s.try.notes.length);
          for(let j=0;j<total;j++) {
            const g=goal();
            assert.strictEqual(g.count,j); assert(!A.help.stepReady());
            assert(H.texts.some(t=>t.s.includes(j+'/'+total)),g.hint);
            const {x,step,row,height}=V.tutorialGrid;
            const y=g.pitch==null ? grid.y+grid.h/2 : row(g.pitch)+height/2;
            assert(y>=grid.y && y<grid.y+grid.h,'reveal requested pitch');
            const start=x+(g.first-.5)*step, end=x+(g.last-.5)*step;
            if (j===0 && g.pitch!=null && t.key==='rock') {
              H.click(start,y+height); H.frames(1);
              assert(!A.help.stepReady() && goal().repair);
              assert(goal().hint.includes(A.noteName(g.pitch-1)) && goal().hint.includes(A.noteName(g.pitch)));
              C.exec('edit.undo'); H.frames(1);
              assert(!goal().repair);
            }
            if (j===0 && g.last>g.first) {
              H.click(start,y); H.frames(1);
              assert(!A.help.stepReady() && goal().repair && goal().edge===g.first);
              assert(H.texts.some(t=>t.s.includes('right edge')));
              H.drag(x+step*g.first-2,y,end,y,6);
            } else H.drag(start,y,end,y,6);
            H.frames(2);
            assert.strictEqual(goal().count,j+1,JSON.stringify([t.key,g,goal(),C.ctx().pat.notes]));
          }
          assert(A.help.stepReady());
          C.exec('edit.undo'); assert(!A.help.stepReady());
          C.exec('edit.redo'); assert(A.help.stepReady());
          lints(t.key+' step '+(i+1));
          H.clickId('tut.skip'); H.frames(1);
          continue;
        }
        if (id==='section.unlink') {
          const k=args.k;
          C.exec('section.select',{k:0});H.frames(2);
          assert(V.arrangeFocus.rect.w<H.hit('song.scenes').w,'find the right heading first');
          C.exec('section.unlink',{k:0});H.frames(1);
          assert(!A.help.stepReady() && A.help.arrangeGoal().undo,'undo the wrong unlink');
          C.exec('edit.undo');C.exec('section.select',{k});H.frames(2);
          C.exec('cell.copyNotes',{k,t:1});H.frames(1);
          assert(!A.help.stepReady() && A.help.arrangeGoal().undo,'copying notes also detaches the scene');
          C.exec('edit.undo'); H.page('arrange'); C.exec('section.select',{k}); H.frames(2);
          assert.strictEqual(V.arrangeFocus.rect.x,H.hit('song.unlink').x);
          assert(H.texts.some(q=>q.s.includes('shared by sections 1, 2')));
          C.exec('section.copy',{k});H.frames(1);
          assert(!A.help.stepReady() && A.help.arrangeGoal().undo,'copy adds a section');
          C.exec('edit.undo');C.exec('section.select',{k});H.frames(1);
        }
        if (id==='section.copy' || id==='section.ghost' || id==='section.append') {
          const repeat=id==='section.copy', k=Number(args.k || 0);
          C.exec(repeat?'section.ghost':'section.copy',{k}); H.frames(2);
          assert(!A.help.stepReady());
          assert(A.help.arrangeGoal().undo);
          C.exec('section.bars',{k,bars:M.song.sections[k].bars+1});
          assert(!A.help.arrangeGoal().undo,'do not point to undo for an unrelated edit');
          C.exec('edit.undo'); H.frames(1);
          assert(A.help.arrangeGoal().undo);
          assert(H.texts.some(line=>line.s.includes(repeat?'Repeat shares':'Copy made')),t.key+' explains sharing');
          C.exec('edit.undo'); H.frames(2);
          assert(!A.help.stepReady() && !A.help.arrangeGoal().hint);
          C.exec('section.select',{k});
        }
        if (s.sweep) {
          const {min,max}=C.range(id,args);
          C.exec(id,{...args,value:min}); H.frames(1);
          assert(!A.help.stepReady());
          C.exec(id,{...args,value:max}); H.frames(1);
          if (!A.help.stepReady()) C.exec(id,{...args,value:min});
          assert(A.help.stepReady(),JSON.stringify(A.help.sweepGoal()));
          args.value=Math.round((min+max)/2);
        }
        assert.ok(C.when(id, args), t.key + ' step ' + (i + 1) + ' (' + s.text + '): ' + id + ' cannot run now');
        const r = C.exec(id, args, { confirmed: true }); if (r && typeof r.then === 'function') await r; H.frames(1);
        if (s.listen) H.listenThrough();
        lints(t.key + ' step ' + (i + 1));
        assert(A.help.stepReady() && U.help.step===i,t.key+' step '+(i+1));
        if (id==='section.unlink') {
          assert(H.texts.some(q=>q.s.includes('belongs to section 2 alone')));
          assert.strictEqual(V.arrangeFocus.rect.y,H.hit('song.scenes').y+2);
        }
        if (A.help.arrangeGoal()) {
          C.exec('edit.undo'); H.frames(1);
          assert(!A.help.stepReady(),id+' reopens after undo');
          C.exec('edit.redo'); H.frames(1);
          assert(A.help.stepReady(),id+' follows redo');
        }
        H.clickId('tut.skip'); H.frames(1);
      }
      assert.strictEqual(A.help.step(), null, t.key + ': every step done');
      if (t.key==='mirror') {
        const [first,second]=A.vid.cues(M.song);
        assert.strictEqual(first.slot,second.slot);
        assert.strictEqual(first.mangle,undefined);
        assert.strictEqual(second.mangle.mirror,1);
        assert.strictEqual(second.mangle.bypass,0);
        assert.strictEqual(second.join,1);
        assert.strictEqual(second.bar,1);
        assert(H.hit('tut.save'));
      }
      if (t.key==='acid') {
        const [first,second]=M.song.sections.map((_,k)=>window.S88Edits.sceneOf(M.song,k));
        assert.strictEqual(M.song.sections.length,2);
        assert.notStrictEqual(first.id,second.id);
        assert.strictEqual(first.pats[0],second.pats[0],'drums stay shared');
        assert.notStrictEqual(first.pats[1],second.pats[1],'only the bass is copied');
      }
      if (t.key==='rock') {
        const song=M.song, scenes=song.sections.map((_,k)=>window.S88Edits.sceneOf(song,k));
        assert.deepStrictEqual(song.sections.map(s=>s.bars),[8,4,4]);
        assert.strictEqual(scenes[0].pats[2],-1,'guitar rests in the opening');
        assert.strictEqual(scenes[1].pats[2],0,'guitar plays in the chorus');
        assert.strictEqual(scenes[1].id,scenes[2].id,'the two choruses share a scene');
      }
      if (t.key==='minuet') {
        const song=M.song;
        assert.strictEqual(song.scale,'MAJOR');
        assert.deepStrictEqual(song.sections.map(s=>s.bars),[3,3]);
        for (const t of [1,2,3]) {
          const length=song.tracks[t].patterns[0].len;
          assert.strictEqual(song.sections[0].bars*16/length,4,'four complete passes');
        }
      }
      if (t.key === 'return') {
        assert(H.hit('tut.save'), 'the finished piece can be named and saved');
        const song = M.song, keys = song.tracks[2], parts = song.sections.map((_, k) => window.S88Edits.sceneOf(song, k).pats);
        assert.deepStrictEqual(song.sections.map(sec => sec.bars), [2, 2, 4]);
        assert.strictEqual(parts[1][2], -1, 'the high voice rests in the middle');
        assert.deepStrictEqual(parts.map(p => p[3]), [0, 0, 0], 'the low voice plays throughout');
        assert.strictEqual(keys.patterns[parts[0][2]].notes.length, 1, 'the opening is unchanged');
        assert.strictEqual(keys.patterns[parts[2][2]].notes.length, 2, 'the return has an extra note');
      }
      C.exec('tutorial.stop'); H.frames(1);
    }
  };
  return T;
};
