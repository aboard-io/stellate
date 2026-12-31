// DESIGN's GENRE DESIGN (docs/STELLATE88.md section 49), against the real band: a factory genre opened as one of your
// own (the factory's untouched), its drum grid and its theme grids taking clicks, its chords and its meter, SAVE
// keeping it where the band and COMPOSE find it (never under a factory genre's name), HEAR IT making a song of it,
// DELETE asking first; the lints holding on the page at every stage.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, D = window.S88D, S = window.S88Schema;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what + ' ' + JSON.stringify([...K.lint.values()])); };
  const json = o => JSON.stringify(o);
  // a click on a grid's cell: the grid one region, cols by rows
  const cell = (id, c, r, cols, rows) => { H.frames(1); const h = H.hit(id); assert(h, 'the grid ' + id); H.click(h.x + (c + 0.5) * h.w / cols, h.y + (r + 0.5) * h.h / rows); };

  // MUSIC EFFECT DESIGN opens the machine's own effects (section 49): every insert, from OPEN THE MACHINE'S. The ECHO
  // and the simple inserts (49.3), ported, open as their programs (no patch to edit), at their own prices, their knobs
  // where the insert starts; the rest as a native block, the insert's four settings on the four knobs and set where the
  // insert starts, at the insert's price. Each plays as a USER insert; a FILTER's mode reaches a native block's name;
  // the lints hold on the page throughout.
  // YOUR BLOCKS (51): a MUSIC EFFECT design kept as a block; added to another design as one node, its insert knobs on
  // the block's four, it compiles to the same sound as the design itself; DELETE asks first; the lints hold.
  // FORMULA (roadmap 5): an EXPR node, its formula written with WRITE THE FORMULA, compiles to the nodes it spells and
  // sounds as them; a formula that does not read leaves the design not compiling, saying why
  // the library's factory designs (section 71): the ISOLATOR's three bands add back flat, each turned off alone; the FDN 4
  // rings longer as its DECAY goes up; both opened on the page, the lints holding
  T['design: SPL control errors identify the constructor, even inside a helper'] = async () => {
    const saved={...U.spl}, song=json(M.song), history=Doc.history.length;
    try {
      H.page('notes');
      const top='use "panels"\nlet title="Test"\n';
      for (const [body,line,detail] of [
        ['let panel=[\nslider("a","First",0,5,1),\nslider("a","Second",0,5,2)]',5,/Second.*distinct key.*"a"/],
        ['def switches(bits)\n  return steps("gate","Gate",bits)\nend\nlet panel=[switches([1,2])]',4,/Gate.*zeroes or ones/],
        ['let panel=[\nbutton("aply","Keep")]',4,/Keep.*Try "apply"/],
        ['let panel=[\nbutton("sequence","Listen")]',4,/Listen.*loopbutton/],
        ['let panel=[\npresetbutton("trun","Reset",0),\nslider("turn","Rotation",-8,8,1)]',4,/Reset.*Try "turn"/],
        ['let panel=[slider("turn","Rotation",-8,8,1),\npresetbutton("turn","Reset",20)]',4,/Reset.*Rotation.*-8 to 8/],
        ['let panel=[steps("gate","Switches",[0,1,1]),\npresetbutton("gate","Clear",[0,0])]',4,/Clear.*Switches.*3 switches/],
        ['let panel=[choice("mode","Shape",["A","B"],0),\npresetbutton("mode","Next",2)]',4,/Next.*Shape.*index.*0 to 1/],
        ['let panel=[\nslider("n","Size",5,2,3)]',4,/Size.*minimum below/],
        ['let panel=[caption("Check")]\nlet changes=[\nnewnote(0,0,1,130)]',5,/velocity.*130.*1 to 127/],
        ['let panel=[caption("Check")]\nlet changes=[\n{add:1,s:0,n:0,velocity:90}]',5,/Use v for velocity/],
        ['def edit(x)\n  return {add:1,s:0,n:0,v:x}\nend\nlet panel=[caption("Check")]\nlet changes=[edit(1),edit(1.5)]',4,/Edit 2.*velocity.*whole number/],
        ['let panel=[loopbutton("Try",1,[{rep:1,changes:[\nnewnote(0,0,0,90)]}])]',4,/duration.*0.01 to 256/]
      ]) {
        U.spl.src=top+body;
        const bad=await A.splRun(U.spl.src);
        assert(!bad.ok); assert.match(bad.error,detail);
        assert.strictEqual(bad.line,line);
        assert(!A.scriptPanel()); assert.strictEqual(json(M.song),song); assert.strictEqual(Doc.history.length,history);
      }
    } finally { A.closePanel(); Object.assign(U.spl,saved); }
  };

  T['design: SPL revisions preserve notes newly enclosed by a wider cycle and respect neighboring SUBs'] = async () => {
    const E = window.S88Edits;
    const a = M.note({s:2,n:60}), extra = M.note({s:4,n:63,v:78}), outside = M.note({s:9,n:74});
    const pat = {len:16, notes:[a,extra,outside], subs:[{s:2,len:2,lo:60,hi:61,sel:0,vars:[
      {rep:1,notes:[]},{rep:3,notes:[{s:1,n:1,v:66,w:'la'}]},{rep:1,notes:[]}
    ]}]};
    const passes = [{rep:1,notes:pat.notes},{rep:1,notes:[{...a,s:5,n:64},extra,outside]}];
    const before = json(pat), proposed = E.makeCycle(pat,passes,0);
    assert.deepStrictEqual(E.subRect(proposed),{s:2,len:4,lo:60,hi:64});
    const saved = E.expandCycle(pat,0,proposed);
    const play = v => E.variantNotes({...pat,subs:[saved]},0,v).map(n=>[n.s,n.n,n.v,n.w]);
    assert.deepStrictEqual(play(1),[[3,61,66,'la'],[4,63,78,undefined]]);
    assert.deepStrictEqual(play(2),[[4,63,78,undefined]]);
    assert.strictEqual(json(pat),before);
    const neighbor = {s:5,len:1,lo:63,hi:64,vars:[{rep:1,notes:[]}]};
    assert.match(E.makeCycle({...pat,subs:pat.subs.concat(neighbor)},passes,0),/overlap/);
  };

  T['design: SPL drum tools follow each pad clock in the preview and engine'] = async () => {
    const saved=V.clone(M.song), track=U.track, roll=V.clone(U.roll), script={...U.spl}, hear=A.hearPattern;
    try {
      await H.ready;
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); H.page('notes'); C.exec('spl.text',{value:''});
      const pat=()=>V.pattern();
      const { t, p: k } = { t: U.track, p: V.patternIndex(U.track) };
      H.write(s=>Object.assign(s.tracks[t].patterns[k],{padSteps:[5,20],
        notes:[{s:7,n:0},{s:4,n:0},{s:17,n:1}].map(n=>M.note({...n,l:1}))}));
      Doc.load(V.clone(M.song)); C.exec('sel.set',{idxs:[]});
      const before=json(pat());
      await C.exec('spl.tool',{name:'drift'});
      const view=A.scriptPanel();
      assert(view,U.spl.err);
      assert.deepEqual(view.preview.map(n=>n.s),[7,0,18]);
      assert.equal(A.panelRoll(view).to,20);
      assert.deepEqual(A.panelRoll(view).notes.map(n=>n.s),[4,17]);
      assert.equal(view.cycle.len,20);
      let heard;
      A.hearPattern=(_,p)=>{heard=p;};
      await C.exec('spl.action',{action:'sequence'});
      const steps=notes=>notes.map(n=>n.s).sort((a,b)=>a-b);
      assert.equal(heard.len,64);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===1)),[18,39,60]);
      assert.equal(json(pat()),before);
      await C.exec('spl.action',{action:'loop'});
      assert.deepEqual(S.validate(M.song),[]);
      assert.deepEqual(steps(H.eng('render',[0,0,4])),steps(heard.notes));
      Doc.undo(); assert.equal(json(pat()),before);
      await C.exec('spl.tool',{name:'ripple'});
      assert(A.scriptPanel(),U.spl.err);
      await C.exec('spl.action',{action:'after'});
      assert.equal(heard.len,20);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===0)),[4,9,14,19]);
      assert.deepEqual(steps(heard.notes.filter(n=>n.n===1)),[17,18]);
      await C.exec('spl.action',{action:'apply'});
      assert.equal(pat().notes[0].s,7,'hidden hit unchanged');
      Doc.undo(); assert.equal(json(pat()),before);
    } finally {
      A.closePanel(); A.hearPattern=hear; Doc.load(saved); V.selectTrack(track);
      Object.assign(U.roll,roll); Object.assign(U.spl,script);
    }
  };
  T['design: SPL recall distinguishes unisons from hits 64 steps later'] = async () => {
    const saved=V.clone(M.song), track=U.track, roll=V.clone(U.roll), script={...U.spl};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      V.selectTrack(0); H.page('notes'); C.exec('spl.text',{value:''});
      const { t, p: k } = { t: U.track, p: V.patternIndex(U.track) };
      H.write(s=>Object.assign(s.tracks[t].patterns[k],{padSteps:[128],
        notes:[0,0,64].map(s=>M.note({s,n:0,l:1}))}));
      Doc.load(V.clone(M.song)); C.exec('sel.set',{idxs:[1,2]});
      await C.exec('spl.tool',{name:'drift'});
      assert(A.scriptPanel()?.cycle,U.spl.err);
      await C.exec('spl.action',{action:'loop'});
      assert.deepEqual(S.validate(M.song),[]);
      Doc.load(S.readSong(JSON.parse(json(M.song)))); C.exec('sel.set',{idxs:[]});
      await C.exec('spl.recall',{k:0},{confirmed:true});
      assert.deepEqual(A.notesSel(),[1,2]);
    } finally {
      A.closePanel(); Doc.load(saved); V.selectTrack(track);
      Object.assign(U.roll,roll); Object.assign(U.spl,script);
    }
  };

  // SCRIPT (53): SPL on DESIGN. A script runs the commands as the page does, its reads of the song, its loops; what it
  // did is one undo step; a refused command stops it at its line, saying why; the page drawn with the lints.
  // the headless scripts' spl and expect lines (src/machine/main.cpp; tests/native, tools): each reads as SPL, each
  // command it names is one SPL may run, with arguments of names the command takes (the native machine is not built here)
  // GENRE DESIGN's THEMES (section 49): a theme or a variation large on a grid, edited with the mouse; variations added
  // from the menu, worked out from the theme until edited by hand
  // the song's rules and the seed (section 49): a form of the genre's own, what each theme plays in it, the chance; the
  // same seed the same song; what it is (year, place, tempo range, tags, notes) kept with it, saved and loaded back

  // the drums varied too, a variation each bar, the song's rules (length, musts, no repeats, energy, the key change),
  // a sequence heard alone, and the preview the song built, a FORM the style lays over included
  // CODE (section 49): the rules as SPL the generator calls, the same for the same seed; the preview and the song with
  // them; a mistake marked on its line
  T['design: a new chord under the same choir changes the sounding return'] = async () => {
    const b = L.band(), g = b.genre('SYNTHPOP');
    const source = await L.fetchText('spl/libraries/river-form.spl');
    const rules = await A.genreRules({ ...g, code: source }, 1);
    assert(!rules.error, rules.error);
    const build = plan => b.build(null, { genre: g.name, seed: 1, rules: plan });
    const original = await A.genreRules({ ...g, code: source.replace('[0, 1]', '[0, 0]') }, 1);
    const before = build(original), after = build(rules);
    const pitches = (song, track, bar) => (b.flatten(song, track)[bar] || []).map(n => n.n);
    const scene = bar => window.S88Edits.sceneOf(after, after.band.units.findIndex(u => u.start === bar));
    const choir = after.band.added.find(p => after.tracks[p.track].name === 'CHOIR').track;
    assert.strictEqual(scene(72).pats[choir], scene(80).pats[choir]);
    assert.notStrictEqual(scene(72).prog, scene(80).prog);
    // (what is sung is the bar's own chord, whatever key the seed gives)
    const sung = bar => [...new Set(pitches(after, choir, bar).map(n => n % 12))].sort((a, b) => a - b);
    const chord = bar => [0, 2, 4].map(k => (after.key + [0, 2, 3, 5, 7, 8, 10][(after.band.harm[bar][0] + k) % 7]) % 12).sort((a, b) => a - b);
    assert.deepStrictEqual(sung(72), chord(72));
    assert.deepStrictEqual(pitches(before, choir, 80), pitches(after, choir, 72));
    assert.deepStrictEqual(sung(80), chord(80));
    assert.notDeepStrictEqual(sung(80), sung(72));
    assert.deepStrictEqual(pitches(after, choir, 81), pitches(before, choir, 81));
    assert.deepStrictEqual(b.flatten(after, 0), b.flatten(before, 0));
    const alternating = await A.genreRules({ ...g, code: source.replace('roots: [landing]', 'roots: [0, 0, 5, 0]') }, 1);
    const roots = song => song.band.harm.slice(80, 84).map(h => h[0]), was = roots(before);
    assert.deepStrictEqual(roots(build(alternating)), [was[0], was[1], 4, was[3]]);   // (0 keeps the genre's own chord)
    assert.deepStrictEqual(roots(after), [0, ...was.slice(1)]);
    for (const value of ['[8]', '[2.5]', '["I"]', '[]', '2', '[1,2,3,4,5]']) {
      const bad = await A.genreRules({ ...g, code: source.replace('roots: [landing]', 'roots: ' + value) }, 1);
      assert.match(bad.error, /Section 15/);
    }
    assert.deepStrictEqual(S.validate(after), []);
  };
  T['design: eight musicians play independent parts and the four role switches govern their families'] = async () => {
    const b = L.band(), g = b.genre('SYNTHPOP');
    const list = ['{name:"RIM", role:"DRUMS", sound:"Club kit"}', '{name:"LOW", role:"BASS", theme:"1-------5-------"}', '{name:"AIR", role:"KEYS", sound:"Harp, sampled"}', '{name:"HIGH", role:"LEAD", sound:"FM bell"}'];
    const read = parts => A.genreRules({ ...g, code: 'def players()\n return [' + parts.join(',') + ']\nend' }, 27);
    const record = { ...g, code: 'def players()\n return [' + list.join(',') + ']\nend' };
    const preview = A.band.lineup(record), seed = U.band.seed;
    try {
      C.exec('band.seed', { value: seed === 27 ? 28 : 27 });
      const next = A.band.lineup(record);
      assert.notStrictEqual(preview, next);
      await Promise.all([preview.ready, next.ready]);
      assert.strictEqual(A.band.lineup(record), next);
      assert.deepStrictEqual(next.players.map(p => p.name), ['DRUMS', 'BASS', 'KEYS', 'LEAD', 'RIM', 'LOW', 'AIR', 'HIGH']);
      assert.deepStrictEqual(next.players.slice(4).map(p => p.role), [0, 1, 2, 3]);
    } finally { U.band.seed = seed; }
    const rules = await read(list);
    assert(!rules.error, rules.error);
    const build = opts => b.build(null, { genre: g.name, seed: 27, rules, ...opts });
    const song = build({}), bare = build({ rules: null });
    const own = bare.tracks.length;   // (the genre's band; whoever the script adds comes after it)
    assert.deepStrictEqual(song.tracks.slice(own).map(t => t.name), ['RIM', 'LOW', 'AIR', 'HIGH']);
    assert(song.tracks.every(t => t.patterns.some(p => p.notes.length)));
    assert.deepStrictEqual(song.tracks.slice(0, own).map(t => t.patterns), bare.tracks.map(t => t.patterns));
    assert.deepStrictEqual(song.tracks.map(t => t.patterns), build({}).tracks.map(t => t.patterns));
    assert.deepStrictEqual(S.validate(song), []);
    const pair = build({ members: ['keys'] });
    assert.deepStrictEqual(pair.band.added.map(a => pair.tracks[a.track].name), ['SEQUENCER', 'AIR']);   // (the genre's own second pair of hands, and hers)
    assert.deepStrictEqual(S.validate(pair), []);
    assert.match((await read(Array(13).fill(list[0]))).error, /Sixteen tracks/);
    assert.match((await read([list[0], list[0]])).error, /Two players/);
    assert.match((await read(['{name:"AIR",role:"KEYS",sound:"BAD PATCH"}'])).error, /BAD PATCH/);
  };

  // a genre is a program (spec 54, step 6): ui/spl/genres/NAME.spl in the words of ui/spl/libraries/genres.spl, over the typed commands

  T['design: a factory effect opened twice is two copies, each its own'] = async () => {
    const original=V.clone(M.song), saved={...U.design};
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      // ENSEMBLE and other legacy ported effects were retired for Labs; A.DESIGN_MACHINE now holds native blocks (e.g. FUZZLAB) opened as editable graphs.
      const value=A.DESIGN_MACHINE.findIndex(m=>m.name==='FUZZLAB');
      assert(value>=0,'FUZZLAB is in A.DESIGN_MACHINE');
      C.exec('design.tool',{value:2});
      C.exec('design.open',{value}); const first=U.design.prog;
      C.exec('design.open',{value}); const second=U.design.prog;
      assert.notStrictEqual(first,second);
      const [x,y]=[first,second].map(i=>M.song.micro[i]);
      assert.strictEqual(x.name,'FUZZLAB'); assert.strictEqual(y.name,'FUZZLAB 2');
      assert(x.graph && x.cost>0 && x.about && A.designText(x)); assert.notStrictEqual(x,y); assert.notStrictEqual(x.graph,y.graph);
      for (const k of ['about','cost','code','graph','automation']) assert.deepStrictEqual(x[k],y[k]);
      assert.strictEqual(A.designText(x),A.designText(y).replace(/FUZZLAB 2/g,'FUZZLAB'));
    } finally { Doc.load(original); Object.assign(U.design,saved); H.frames(1); }
  };
  T['design: voice preview refuses unrelated commands and expires with its source'] = async () => {
    const saved={...U.spl}, design={...U.design}, before=json(M.song), h=Doc.history.length;
    try {
      const {src}=await A.splOpen('voices/pulse');
      const state=json(U.design);
      for (const extra of ['song.init','design.use','design.new','design.add type="BAD"','design.param id="w" name="bad" value=1','design.wire from="w" to="out" in=12 out=0','design.formula id="w" value="A"']) {
        const r=await A.buildVoice(src+'\n'+extra);
        assert(!r.result.ok && !r.program,extra);
      }
      const pending=C.exec('spl.voice',{});
      C.exec('spl.text',{value:src+'\n# next'});
      await pending; assert(!A.voiceDraft());
      await C.exec('spl.voice',{}); assert(A.voiceDraft());
      C.exec('spl.text',{value:src}); assert(!A.voiceDraft());
      assert.strictEqual(json(M.song),before); assert.strictEqual(json(U.design),state); assert.strictEqual(Doc.history.length,h);
    } finally { Object.assign(U.design,design); Object.assign(U.spl,saved); H.frames(1); }
  };

  T['design: deleting an effect keeps every track, pad and group pointed at its own program'] = async () => {
    const start = V.clone(M.song), old = {...U.spl};
    try {
      await C.exec('song.init', {}, {confirmed:true});
      // effects/tremolo was retired for Labs; use the shipped SPL effect effects/string ("SECOND STRING").
      const src = (await A.splOpen('effects/string')).src;
      const name = 'ABCDEFGHIJKLMNOPQRSTUVWX';
      const long = src.replace('effect "SECOND STRING"', 'effect ' + name);
      for (const text of [long, long, src]) {
        const r = await A.splRun(text); assert(r.ok, r.error);
      }
      assert.deepStrictEqual(M.song.micro.map(p => p.name), [name,name.slice(0,22)+' 2','SECOND STRING']);
      C.exec('bus.add');
      const owners = [{t:1},{t:0,pad:0},{t:0,pad:1},{g:0},{g:0}];
      const addresses = [2,1,2,1,2];
      owners.forEach((a, k) => {
        C.exec('design.prog',{value:addresses[k]});
        C.exec('insert.add',{...a,type:'USER'});
      });
      C.exec('insert.param',{g:0,slot:1,k:1,value:83});
      C.exec('insert.bypass',{t:0,pad:1,slot:0});
      const slots = () => owners.map((a,k) => A.insList(M.song,a)[k===4 ? 1 : 0]);
      assert.deepStrictEqual(slots().map(x=>x.prog),addresses);
      const before = V.clone(slots()), h = Doc.history.length;
      C.exec('design.prog',{value:1}); await C.exec('design.remove',{}, {confirmed:true});
      assert.strictEqual(Doc.history.length,h+1);
      assert.deepStrictEqual(slots(),before.map(x=>({...x,prog:x.prog===1?-1:1})));
      assert.strictEqual(M.song.micro[slots()[2].prog].name,'SECOND STRING');
      assert.deepStrictEqual(S.validate(M.song),[]);
      Doc.undo(); assert.deepStrictEqual(slots(),before);
      assert.strictEqual(M.song.micro.length,3);
      Doc.redo(); assert.deepStrictEqual(slots().map(x=>x.prog),[1,-1,1,-1,1]);
    } finally { Object.assign(U.spl, old); Doc.load(start); }
  };
  return T;
};
