// COURSES (docs/STELLATE88.md 54.2): a course run from its commands alone, a phase at a time, each one undo step; its
// examples holding their own checks; a wrong line marked and NEXT held back, a right one passing; SKIP, BACK, STOP;
// the console's word; the card and its strip on both screens, and LO-RES's COURSES card by touch. What is done kept
// between visits and RESUME; NEW CANTUS; the nearest mend and TRY THE MEND; HEAR on the transport; LO-RES SHOW fitted.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, K = window.S88K, A = window.S88App, C = window.S88C, Doc = window.S88Doc, U = window.S88State.U, P = window.S88Spl;
  const settle = async () => { for (let i = 0; i < 50; ++i) await Promise.resolve(); H.frames(1); };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  /** the state a test relies on: room under the history's cap, the transport still, no course */
  const setUp = () => { Doc.history.splice(0, Math.max(0, Doc.history.length - 100)); C.exec('transport.stop', {}); if (A.course()) C.exec('course.stop', {}); if (A.courseProgress('counterpoint').kept) C.exec('course.forget', { name: 'counterpoint' }, { confirmed: true }); };
  const notesOn = t => { const tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0].notes.slice().sort((a, b) => a.s - b.s); };
  const pitch = w => { w = w.toLowerCase(); let n = 'c d ef g a b'.indexOf(w[0]), i = 1; if (w[1] === '#') { n++; i = 2; } else if (w[1] === 'b' && w.length > 2) { n--; i = 2; } return n + 12 * (+w.slice(i) + 1); };
  const to = async i => { while (A.course().at < i) await C.exec('course.skip', {}); H.frames(1); };
  /** the course's text as the runner reads it: each phase's model answer */
  const course = async () => A.courseParse('counterpoint', await window.S88L.fetchText('spl/courses/counterpoint.spl'));
  /** a line written on LINE by the course's own words, as a learner's notes would be */
  const write = async src => { const s = P.session(A.splHost); const r = await s.run('use "course"\n' + src); assert(r.ok, 'written: ' + (r.error || '')); H.frames(1); };
  const lineOf = () => { const t = A.course().voices[1], tr = M.song.tracks[t]; return tr.patterns[tr.cur || 0].notes; };

  T['course: live intervals teach the figures and follow an edit and undo without opening a card'] = async () => {
    const start=V.clone(M.song); setUp();
    try {
      const co=await course();
      await C.exec('course.open',{name:'counterpoint'}); H.frames(2);
      assert(H.texts.some(t=>t.s.includes('intervals')));
      U.course.demoAt-=4900; H.frames(1);
      assert(H.texts.some(t=>t.s.includes('third')));
      H.clickId('course.write'); H.frames(1);
      assert(A.courseGuide().done===0 && H.hit('course.sSkip'));
      await write(co.phases[0].answer);
      assert(A.courseGuide().ok && H.hit('course.sNext') && !U.course.checked);
      C.exec('note.edit',{i:0,l:1}); H.frames(1);
      const g=A.courseGuide();
      assert(g.issue && g.done===7 && !g.complete[0] && !U.course.open && H.hit('course.sSkip'),JSON.stringify(g));
      A.undo(); H.frames(1);
      assert(A.courseGuide().ok && H.hit('course.sNext'));
      await C.exec('course.next');
      assert(A.course().at===1 && A.courseMap()[0].passed[0]);
    } finally { C.exec('course.stop',{}); A.setSong(start); H.frames(1); }
  };

  T['course: counterpoint from its commands: each phase one undo step, its example holding; CHECK holds NEXT back until the line holds; SKIP, BACK, STOP'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course(); assert(co.phases.length === 9, 'nine phases: ' + co.phases.length);
      const h0 = Doc.history.length;
      await C.exec('course.open', { name: 'counterpoint' }); H.frames(1);
      let c = A.course(); assert(c && c.at === 0 && c.phases === 9 && c.phase === 'THE INTERVALS', 'open: the first phase: ' + JSON.stringify(c));
      assert(Doc.history.length === h0 + 1 && /^COURSE 1: THE INTERVALS/.test(Doc.history[h0].label), 'one undo step, named: ' + (Doc.history[h0] || {}).label);
      assert(M.song.tracks[c.voices[0]].name === 'CANTUS' && M.song.tracks[c.voices[1]].name === 'LINE', 'the course\'s tracks');
      assert(c.exampleOk && !U.course.open && U.course.shown==='example', 'the example opens on the roll');
      assert(!C.when('course.next', {}) && /CHECK/i.test(C.whyNot('course.next', {})), 'NEXT waits for the check');
      // a wrong line: a second over the cantus's first note
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.length && /NOTHING|EMPTY|NO LINE|WRITE/i.test(U.course.marks[0].text), 'an empty line is marked: ' + JSON.stringify(U.course.marks[0]));
      await write('voice(2, "d4 f4 g4 e4 a4 g4 f4 e4", 8)');
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.some(m => m.unit === 1), 'a dissonance on the first note, marked: ' + JSON.stringify(U.course.marks));
      assert(U.course.lines.length === U.course.marks.length + 1 && /TO REVIEW/.test(U.course.lines[0]), 'a line for each mark: ' + U.course.lines.join('|'));
      assert(!C.when('course.next', {}), 'still held back');
      // the model answer passes
      await write(co.phases[0].answer); await C.exec('course.check', {});
      assert(A.course().passed && U.course.ok === 1 && /IT HOLDS/.test(U.course.lines[0]), 'the answer holds: ' + U.course.lines.join('|'));
      assert(C.when('course.next', {}), 'NEXT, now');
      // each phase: one step, its example holding its own check (a mistake its marks), and its answer passing
      for (let i = 1; i < 9; ++i) {
        const h = Doc.history.length; await C.exec('course.next', {}); H.frames(1); c = A.course();
        assert(c.at === i && Doc.history.length === h + 1, 'phase ' + (i + 1) + ', one step more: ' + (Doc.history.length - h));
        assert(new RegExp('^COURSE ' + (i + 1) + ':').test(Doc.history[Doc.history.length - 1].label), 'phase ' + (i + 1) + ' is one undo step: ' + Doc.history[Doc.history.length - 1].label);
        assert(c.exampleOk, 'phase ' + (i + 1) + ': its example keeps its rules (a mistake: is marked)');
        if (i === 3) { await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.some(m => m.rule === 'parallel'), 'the given line has its parallels marked: ' + JSON.stringify(U.course.marks)); }
        await write(co.phases[i].answer); await C.exec('course.check', {});
        assert(A.course().passed, 'phase ' + (i + 1) + ': the model answer holds: ' + U.course.lines.join('|'));
      }
      // BACK: the phase undone, and what was written in it
      const at8 = Doc.history.length; C.exec('course.back', {}); H.frames(1);
      assert(A.course().at === 7 && !A.course().passed && Doc.history.length < at8, 'BACK: phase 8, undone: ' + A.course().at);
      assert(lineOf().length && !C.when('course.next', {}), 'phase 8 again, unchecked');
      // SKIP goes on without the check; on the last phase it finishes
      await C.exec('course.skip', {}); assert(A.course().at === 8, 'SKIP');
      await C.exec('course.skip', {}); assert(!A.course() && !U.course.open, 'SKIP on the last phase finishes');
      // STOP leaves a course under way, what it made staying
      await C.exec('course.open', { name: 'counterpoint' }); assert(A.course().at === 0);
      C.exec('course.stop', {}); assert(!A.course() && !C.when('course.next', {}) && M.song.tracks.some(t => t.name === 'CANTUS'), 'STOP: left, the tracks stay');
      assert(!C.when('course.open', { name: 'nosuch' }), 'a course it has not got');
    } finally { if (A.course()) C.exec('course.stop', {}); A.setSong(start); H.frames(1); }
  };

  T['course: the card on HI-RES: open over a page, HEAR and SHOW, tucked to a strip, the marks on NOTES; the lints hold'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      H.page('arrange'); await C.exec('course.open', { name: 'counterpoint' }); H.frames(2);
      assert(H.hit('course.sSkip') && H.hit('course.write') && !H.hit('course.bg'));
      H.clickId('course.sCard'); H.frames(2);
      assert(H.hit('course.skip'), 'the card is drawn');
      lints('the course card');
      C.exec('course.hear', { which: 'example' }); H.wait(200); H.frames(1); C.exec('transport.stop', {});
      H.clickId('course.showEx'); H.frames(2);
      assert(U.page === 'notes' && U.course.shown === 'example' && !U.course.open && U.track === A.course().voices[3], 'SHOW: NOTES, the example\'s line in front, the card tucked');
      assert(A.courseOverlay() && A.courseOverlay().verts.length >= 8, 'the intervals figured');
      assert(H.hit('course.write') && H.hit('course.sCard'), 'the strip: WRITE and CARD');
      lints('NOTES with the strip and the example figured');
      assert(!C.when('course.next', {}) && A.course().at === 0, 'NEXT held back: nothing written yet');
      H.clickId('course.write'); H.frames(2); H.clickId('course.sCheck'); await settle();
      assert(U.course.open && U.course.checked && U.course.marks.length, 'CHECK from the strip: the card, the marks');
      H.clickId('course.tuck'); C.exec('course.show', { which: 'task' }); H.frames(2);
      assert(U.course.shown === 'task' && A.courseOverlay().marks.length, 'the marks over the task\'s notes');
      lints('NOTES with the marks');
      H.clickId('course.sCard'); assert(U.course.open, 'CARD brings it back');
      H.clickId('course.bg'); assert(!U.course.open, 'a click outside tucks it');
    } finally { if (A.course()) C.exec('course.stop', {}); C.exec('transport.stop', {}); A.setSong(start); H.page('arrange'); H.frames(1); }
  };

  T['course: the console\'s word lists, opens and runs a course, its ways on as links'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    const said = () => U.console.log.filter(e => e.k !== 'in').map(e => e.s);
    try {
      U.console.log.length = 0; await A.consoleLine('course'); H.frames(1);
      assert(said().some(s => /^course counterpoint: COUNTERPOINT \(9 PHASES\)/.test(s)), 'course lists them: ' + said().join('|'));
      U.console.log.length = 0; await A.consoleLine('course counterpoint'); H.frames(1);
      assert(A.course() && A.course().at === 0 && said().some(s => /^YOUR TURN:/.test(s)), 'opened, the card said: ' + said().join('|'));
      assert(U.console.links && U.console.links.some(l => l.label === 'CHECK'), 'the ways on, as links');
      U.console.log.length = 0; await A.consoleLine('course next'); assert(U.console.log.some(e => e.k === 'err' && /CHECK/.test(e.s)), 'next, held back, says why');
      U.console.log.length = 0; await A.consoleLine('course check'); assert(said().some(s => /CHOOSE WRITE/.test(s)) && said().some(s => /8 steps/.test(s)), 'an empty line gets a starting length');
      await A.consoleLine('course skip'); assert(A.course().at === 1, 'skip');
      await A.consoleLine('course back'); assert(A.course().at === 0, 'back');
      await A.consoleLine('course stop'); assert(!A.course(), 'stop');
      U.console.log.length = 0; await A.consoleLine('course nosuch'); assert(U.console.log.some(e => e.k === 'err'), 'one it has not got');
    } finally { if (A.course()) C.exec('course.stop', {}); U.console.cur = null; U.console.links = null; A.consoleReset(); A.setSong(start); H.frames(1); }
  };

  T['course: LO-RES: COURSES on MORE by touch, the card at a phone\'s width, the strip on NOTES'] = async () => {
    const start = V.clone(M.song); setUp();
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tapId = id => { H.frames(1); const h = H.hit(id); assert(h, 'no control ' + id); const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.card', { card: 'course' }); H.frames(2);
      assert(U.lo.card === 'course', 'the COURSES card');
      lints('LO-RES COURSES');
      const b = K.hits.find(h => /^lo\.course/.test(h.id) && h.cmd === 'course.open'); assert(b, 'a button for the course');
      const [x, y] = H.center(b); H.down(x, y, touch); H.up(x, y, touch); await H.until(() => !!A.course()); H.frames(2);
      assert(A.course()?.at===0 && H.hit('course.write'), 'opened by touch on the example'); tapId('course.sCard');
      lints('the course card on LO-RES');
      const words=()=>U.lo.scr['course.words'];
      words().y=words().max; H.frames(2); assert(words().y>0);
      tapId('course.check'); H.frames(2);
      assert.strictEqual(words().y,0);
      assert(H.texts.some(t=>t.s.includes('CHOOSE WRITE')), 'Check shows the first mark above the lesson');
      words().y=words().max; tapId('course.cantus'); assert(await H.until(()=>A.course().cantus===1 && !U.course.checked)); H.frames(2);
      assert.strictEqual(words().y,0); assert(!U.course.checked);
      tapId('course.showEx'); H.frames(2);
      assert(U.course.shown === 'example' && !U.course.open && H.hit('course.sCard'), 'SHOW: NOTES, the strip');
      lints('LO-RES NOTES with the strip');
      tapId('course.sCard'); tapId('course.skip'); await H.until(() => A.course().at === 1); H.frames(1); assert(A.course().at === 1, 'SKIP by touch');
      // the last phase: its way on, DONE, fits a fifth of the foot
      while (A.course().at < A.course().phases - 1) await C.exec('course.skip', {});
      U.course.open = 1; H.frames(2); assert(H.hit('course.skip'), 'the card at the last phase'); lints('the LO-RES card at the last phase');
    } finally { if (A.course()) C.exec('course.stop', {}); U.lo.card = ''; C.exec('transport.stop', {}); C.exec('view.lores', { on: 0 }); H.frames(2); A.setSong(start); H.frames(1); }
  };
  T['course: progress kept between visits: passed and skipped, where it was left; the list says it; RESUME goes back there, one undo step; BACK from there; FORGET'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    const said = () => U.console.log.filter(e => e.k !== 'in').map(e => e.s);
    try {
      const co = await course(); assert(!A.courseProgress('counterpoint').kept && !C.when('course.resume', { name: 'counterpoint' }), 'nothing kept to begin with');
      await C.exec('course.open', { name: 'counterpoint' }); await write(co.phases[0].answer); await C.exec('course.check', {}); assert(A.course().passed, 'phase 1 passes');
      await C.exec('course.next', {}); await C.exec('course.skip', {}); H.frames(1);
      assert(A.course().at === 2, 'at phase 3: ' + A.course().at);
      let g = A.courseProgress('counterpoint'); assert(g.kept && g.passed === 1 && g.skipped === 1 && g.at === 2 && g.done[0] === 'passed' && g.done[1] === 'skipped', 'kept: ' + JSON.stringify(g));
      C.exec('course.stop', {}); assert(!A.course() && A.courseProgress('counterpoint').at === 2, 'STOP keeps where it was');
      U.console.log.length = 0; await A.consoleLine('course'); H.frames(1);
      assert(said().some(s => /^course counterpoint: .*LEFT AT 3: THE MOTIONS, 1 PASSED, 1 SKIPPED/.test(s)) && U.console.links.some(l => /RESUME/.test(l.label)), 'the list says it: ' + said().join('|'));
      // opened again: at its first phase, RESUME offered on the card
      await C.exec('course.open', { name: 'counterpoint' }); C.exec('course.card',{open:true}); H.page('arrange'); H.frames(2);
      assert(A.course().at === 0 && A.course().resume === 2 && A.course().done === 'passed', 'the first phase, RESUME AT 3 offered, phase 1 passed before: ' + JSON.stringify(A.course()));
      assert(H.hit('course.resume'), 'RESUME on the card'); lints('the card with RESUME');
      const h0 = Doc.history.length; H.clickId('course.resume'); await H.until(() => A.course() && A.course().at === 2); H.frames(1);
      assert(A.course().at === 2 && Doc.history.length === h0 && /^COURSE 3:/.test(Doc.history[Doc.history.length - 1].label), 'RESUME: phase 3, the first phase taken back, one step: ' + (Doc.history.length - h0) + ' ' + Doc.history[Doc.history.length - 1].label);
      assert(M.song.tracks[A.course().voices[0]].name === 'CANTUS' && notesOn(A.course().voices[1]).length === 8, 'the course\'s tracks, the line to mend given');
      assert(!C.when('course.resume', { name: 'counterpoint' }), 'there now: no RESUME');
      await C.exec('course.back', {}); H.frames(1); assert(A.course().at === 1 && /^COURSE 2:/.test(Doc.history[Doc.history.length - 1].label), 'BACK from a phase resumed: the one before, run afresh');
      C.exec('course.stop', {});
      await C.exec('course.forget', { name: 'counterpoint' }, { confirmed: true }); g = A.courseProgress('counterpoint');
      assert(!g.kept && g.at < 0 && !C.when('course.resume', { name: 'counterpoint' }), 'FORGET: nothing kept');
    } finally { if (A.course()) C.exec('course.stop', {}); U.console.cur = null; U.console.links = null; A.consoleReset(); A.setSong(start); H.page('arrange'); H.frames(1); }
  };

  T['course: map visits a cantus directly, keeps each line and distinguishes past checks from a current pass'] = async () => {
    const start=V.clone(M.song); setUp();
    try {
      assert(!C.when('course.map',{}));
      await C.exec('course.open',{name:'counterpoint'}); H.frames(2);
      assert.strictEqual(A.consoleComplete('course ma').text,'course map ');
      assert.deepStrictEqual(A.consoleComplete('course map ').list,['1','2','3','4','5','6','7','8','9']);
      assert.deepStrictEqual(A.consoleComplete('course map 7 ').list,['1','2','3','4']);
      const co=await course(), first=co.phases[0], rows=()=>A.courseMap();
      assert(rows().length===9 && rows().every(r=>r.focus && r.passed.length===4 && !r.passed.some(Boolean)));
      await write(first.answer); await C.exec('course.check');
      const original=V.clone(lineOf()), h=Doc.history.length;
      H.clickId('course.map'); H.frames(2); lints('the phase map');
      assert(A.course().map && rows()[0].passed[0] && !rows()[0].passed[1]);
      assert.strictEqual(K.hits.filter(b=>b.cmd==='course.visit').length,36);
      H.clickId('course.map.0.0'); H.frames(1);
      assert(!A.course().map && A.course().passed && Doc.history.length===h);
      H.clickId('course.map'); H.frames(1); H.clickId('course.map.6.1');
      assert(await H.until(()=>A.course().at===6)); H.frames(2);
      assert.strictEqual(Doc.history.length,h+1);
      assert(A.course().cantus===1 && !A.course().map && !C.when('course.next',{}));
      assert.strictEqual(A.courseProgress('counterpoint').skipped,0);
      const alt=co.phases[6].choices[0];
      await write('voice(2, "'+alt.answer+'", 8)'); await C.exec('course.check');
      assert(A.course().passed && rows()[6].passed[1]);
      C.exec('track.select',{t:2}); C.exec('note.edit',{i:0,l:1});
      const draft=V.clone(lineOf());
      assert(!A.course().passed && rows()[6].passed[1]);
      await C.exec('course.back'); assert.strictEqual(A.course().at,5);
      await A.consoleLine('course map 1 1');
      assert.deepStrictEqual(lineOf(),original); assert(!C.when('course.next',{}));
      const before=Doc.history.length;
      for (const where of ['0 1','3 5','1.5 1','10 2','1 2 extra']) await A.consoleLine('course map '+where);
      assert.strictEqual(Doc.history.length,before); assert.strictEqual(A.course().at,0);
      await A.consoleLine('course map'); assert(A.course().map);
      await A.consoleLine('course map 7 2'); assert.deepStrictEqual(lineOf(),draft);
      await C.exec('course.stop'); await C.exec('course.resume',{name:'counterpoint'});
      assert.deepStrictEqual(lineOf(),draft); assert(!A.course().passed && rows()[6].passed[1]);
      assert.strictEqual(rows().flatMap(r=>r.passed).filter(Boolean).length,2);
      const song=V.clone(M.song);
      await C.exec('course.forget',{name:'counterpoint'},{confirmed:true});
      A.keepCourseDraft();
      assert(!A.course() && !A.courseProgress('counterpoint').kept);
      assert.deepStrictEqual(M.song,song);
      await C.exec('course.open',{name:'counterpoint'});
      assert(!rows().some(r=>r.passed.some(Boolean)) && !lineOf().length);
    } finally { setUp(); Doc.load(start); }
  };
  T['course: phone map scrolls to the last exercise, jumps by touch and reopens on the current row'] = async () => {
    const start=V.clone(M.song); setUp();
    const tap=id=>{ H.frames(2); const h=H.hit(id); assert(h,id);
      const [x,y]=H.center(h), touch={pointerType:'touch',pointerId:2,isPrimary:true};
      H.down(x,y,touch); H.up(x,y,touch); H.frames(2); };
    try {
      C.exec('view.lores',{on:1}); H.frames(2);
      window.S88Host.say('Outside the course'); H.frames(2);
      assert(H.texts.some(t=>t.s==='Outside the course'));
      await C.exec('course.open',{name:'counterpoint'}); H.frames(2); tap('course.sCard'); tap('course.map');
      assert(A.course().map); lints('phone map');
      for (let i=0;i<5;i++) tap('course.map.rows.sb.dn');
      lints('phone map, last four rows'); tap('course.map.8.3');
      assert(await H.until(()=>A.course().at===8));
      assert.strictEqual(A.course().cantus,3);
      await A.consoleLine('course map 2 1'); tap('course.map');
      assert(H.hit('course.map.1.0')); tap('course.map.close');
      assert(!A.course().map && U.course.open && A.course().at===1);
    } finally { setUp(); C.exec('view.lores',{on:0}); Doc.load(start); H.frames(2); }
  };
  T['course: phone score follows the tie across bars and returns to the same note at editing zoom'] = async () => {
    const start=V.clone(M.song); setUp();
    const touch={pointerType:'touch',pointerId:2,isPrimary:true};
    const tap=id=>{const [x,y]=H.center(H.hit(id)); H.down(x,y,touch); H.up(x,y,touch); H.frames(2);};
    try {
      C.exec('view.lores',{on:1}); H.frames(2);
      await C.exec('course.open',{name:'counterpoint'});
      await C.exec('course.visit',{phase:7,cantus:1});
      C.exec('course.show',{which:'example'}); H.frames(2);
      const before=V.clone(M.song), history=Doc.history.length;
      tap('lo.n.zi'); tap('course.staff');
      assert(!H.hit('lo.n.grid')); lints('phone score');
      const fills=[], G=window.S88G, fill=G.fill;
      const record=()=>{fills.length=0; G.fill=(...a)=>{ fills.push(a); fill(...a); };
        try { H.frames(1); } finally { G.fill=fill; }};
      record();
      const top=H.hit('course.score').y, mid=top+83;
      const ledger=y=>fills.some(([x,py,w,h])=>py===y && w===15 && h===1);
      assert(ledger(mid+18) && !ledger(mid-18),'middle C has a ledger line below the treble staff');
      tap('course.bar-1'); assert.strictEqual(A.courseScore().at,-1);
      tap('course.bar1'); tap('course.bar1');
      const r=H.hit('course.score'), x=s=>r.x+(s+.5)*(r.w-14)/16;
      H.down(x(0),r.y+30,touch); H.frames(2);
      assert(A.courseScore().interval.held && A.courseScore().at===32);
      assert(H.texts.some(t=>t.s.includes('HELD') && t.s.includes('FOURTH')));
      H.move(x(4),r.y+30,touch); H.up(x(4),r.y+30,touch); H.frames(2);
      assert.deepStrictEqual(A.courseScore().keys,[67,71]);
      assert(H.texts.some(t=>t.s==='MAJOR THIRD')); lints('resolution on touch');
      tap('course.staff');
      const grid=H.hit('lo.n.grid'), [px,py]=grid.spots()[4];
      assert(px>=grid.x && px<grid.x+grid.w && py>=grid.y && py<grid.y+grid.h);
      assert.deepStrictEqual(V.notesSel(),[4]); assert(!U.course.target.pending);
      C.exec('course.show',{which:'example'}); C.exec('course.read',{step:36}); record();
      assert.strictEqual(fills.filter(([x,y,w,h,col])=>w===28 && col==='amber').length,2,'both pitches lit');
      tap('course.staff'); tap('course.bar1'); tap('course.bar1');
      assert.strictEqual(A.courseScore().at,48);
      tap('course.bar-1'); assert.strictEqual(A.courseScore().at,32);
      assert.deepStrictEqual(M.song,before); assert.strictEqual(Doc.history.length,history);
    } finally { setUp(); C.exec('view.lores',{on:0}); Doc.load(start); H.frames(2); }
  };
  T['course: follow a fourth through the tie into a third on the score, roll and keyboard'] = async () => {
    const start=V.clone(M.song); setUp();
    try {
      await C.exec('course.open',{name:'counterpoint'});
      await C.exec('course.visit',{phase:7,cantus:1});
      C.exec('course.show',{which:'example'}); H.frames(2);
      const before=V.clone(M.song), r=H.hit('course.score'), x=s=>r.x+(s+.5)*(r.w-14)/64;
      H.down(x(0),r.y+25); H.frames(1);
      assert.deepStrictEqual(A.courseScore().keys,[60]);
      H.move(x(32),r.y+25); H.frames(1);
      const held=A.courseScore();
      assert(held.at===32 && held.interval.held && held.interval.num===4 && !U.course.target.pending);
      assert.deepStrictEqual(held.keys,[67,72]); assert.deepStrictEqual(V.notesSel(),[3]);
      H.move(x(36),r.y+25); H.up(x(36),r.y+25); H.frames(1);
      const resolved=A.courseScore();
      assert(resolved.at===36 && !resolved.interval.held && resolved.interval.num===3);
      assert.deepStrictEqual(resolved.keys,[67,71]); assert.deepStrictEqual(V.notesSel(),[4]);
      lints('resolution');
      H.clickId('course.staff'); H.frames(1); assert(U.course.lanes);
      H.clickId('course.staff'); H.frames(1); assert(!U.course.lanes && H.hit('course.score'));
      assert.deepStrictEqual(M.song,before);
    } finally { setUp(); Doc.load(start); H.frames(2); }
  };
  T['course: step through marks and find a sounding note or an empty step without changing the line'] = async () => {
    const start=V.clone(M.song); setUp();
    try {
      await C.exec('course.open',{name:'counterpoint'});
      await C.exec('course.visit',{phase:3,cantus:1});
      const lt=A.course().voices[1];
      C.exec('track.select',{t:lt}); C.exec('note.remove',{i:6});
      const before=V.clone(lineOf()), h=Doc.history.length;
      await C.exec('course.check',{}); H.frames(2);
      const count=U.course.marks.length, gap=U.course.marks.findIndex(m=>m.rule==='count');
      assert(gap>0 && count>1 && A.course().mend);
      assert(!U.course.lines.some(l=>l.includes('EXTEND THIS NOTE TO 16')));
      assert.deepStrictEqual(A.consoleComplete('course mark ').list,U.course.marks.map((_,i)=>String(i+1)));
      lints('mark pager'); H.clickId('course.prevMark'); H.frames(1);
      assert.strictEqual(U.course.mark,count-1);
      H.clickId('course.nextMark'); H.frames(1); assert.strictEqual(U.course.mark,0);
      H.clickId('course.find'); H.frames(2);
      assert.deepStrictEqual(V.notesSel(),[2]); assert.strictEqual(U.roll.tool,1);
      assert(!U.course.open && U.course.target.at===16 && !U.course.target.pending);
      assert(H.hit('course.score') && A.courseScore().at===16 && A.courseScore().keys.includes(before[2].n));
      await A.consoleLine('course mark '+(gap+1)); H.frames(2);
      assert.strictEqual(U.course.mark,gap); assert(!A.course().mend && !C.when('course.mend',{}));
      assert.strictEqual(U.course.marks[gap].at,48);
      C.exec('view.lores',{on:1}); H.frames(2); lints('mark on touch');
      const tap=id=>{const [x,y]=H.center(H.hit(id)), touch={pointerType:'touch',pointerId:2,isPrimary:true};
        H.down(x,y,touch); H.up(x,y,touch); H.frames(2);};
      tap('course.find');
      assert.strictEqual(U.lo.tab,'notes'); assert.strictEqual(U.roll.tool,0);
      assert.deepStrictEqual(V.notesSel(),[]);
      assert.strictEqual(U.course.target.at,48); assert(!U.course.target.pending);
      assert.strictEqual(Doc.history.length,h); assert.deepStrictEqual(lineOf(),before);
      tap('course.sCard'); tap('course.nextMark'); assert.strictEqual(U.course.mark,(gap+1)%count);
      await A.consoleLine('course find 1'); H.frames(1);
      assert.deepStrictEqual(V.notesSel(),[2]);
      C.exec('note.edit',{i:2,l:4}); H.frames(1);
      assert(!C.when('course.find',{}) && !U.course.target && U.course.mark===-1);
    } finally { C.exec('view.lores',{on:0}); setUp(); Doc.load(start); H.frames(1); }
  };
  T['course: restore the fixed cello without losing the oboe, awarding a different exercise or breaking Undo'] = async () => {
    const start=V.clone(M.song); setUp();
    try {
      const co=await course();
      await C.exec('course.open',{name:'counterpoint'});
      await C.exec('course.cantus',{});
      await write('voice(2, "' + co.phases[0].choices[0].answer + '", 8)');
      const ct=A.course().voices[0], cello=()=>M.song.tracks[ct].patterns[M.song.tracks[ct].cur||0].notes;
      const expected=V.clone(cello()), oboe=V.clone(lineOf());
      C.exec('track.select',{t:ct});
      C.exec('note.edit',{i:2,l:7});
      await C.exec('course.check',{});
      assert.strictEqual(A.course().cantus,1);
      assert(!A.course().passed && !C.when('course.next',{}) && !A.course().mend);
      assert.strictEqual(U.course.marks[0].rule,'cantus');
      assert.strictEqual(U.course.marks[0].unit,3);
      assert(!A.courseMap()[0].passed.some(Boolean));
      lints('cello changed'); const h=Doc.history.length;
      H.clickId('course.restore'); H.frames(2);
      assert.strictEqual(Doc.history.length,h+1);
      assert.deepStrictEqual(cello(),expected); assert.deepStrictEqual(lineOf(),oboe);
      assert(!A.course().restore && !U.course.checked);
      await C.exec('course.check',{});
      assert.deepStrictEqual(A.courseMap()[0].passed,[false,true,false,false]);
      Doc.undo(); assert(A.course().restore && !A.course().passed);
      await A.consoleLine('course restore');
      assert.deepStrictEqual(cello(),expected);
      C.exec('track.select',{t:ct});
      const slot=M.song.tracks[ct].cur || 0;
      C.exec('pattern.new',{});
      const other=M.song.tracks[ct].cur;
      assert.notStrictEqual(slot,other);
      await C.exec('course.check',{}); assert(A.course().restore && !A.course().passed);
      C.exec('course.restore',{});
      assert.strictEqual(M.song.tracks[ct].cur,slot);
      assert.deepStrictEqual(M.song.tracks[ct].patterns[other].notes,[]);
      assert.deepStrictEqual(cello(),expected);
      Doc.undo(); assert.strictEqual(M.song.tracks[ct].cur,other);
      Doc.redo(); assert.strictEqual(M.song.tracks[ct].cur,slot);
      C.exec('pattern.delete',{});
      assert(A.course().restore);
      const remaining=V.clone(M.song.tracks[ct].patterns);
      C.exec('course.restore',{});
      assert.deepStrictEqual(cello(),expected);
      assert.deepStrictEqual(M.song.tracks[ct].patterns.slice(0,-1),remaining);
      assert(!A.course().restore);
      Doc.undo(); assert(A.course().restore);
      Doc.undo(); assert(!A.course().restore);
      C.exec('note.remove',{i:0});
      assert(A.course().restore && A.course().cantus===1);
      await C.exec('course.stop',{});
      await C.exec('course.resume',{name:'counterpoint'});
      assert.strictEqual(A.course().cantus,1);
      assert.deepStrictEqual(lineOf(),oboe); assert.deepStrictEqual(cello(),expected);
      await C.exec('course.visit',{phase:2,cantus:1});
      await C.exec('course.visit',{phase:1,cantus:2});
      assert.strictEqual(A.course().resume,1);
      C.exec('track.select',{t:ct}); C.exec('note.edit',{i:0,l:4});
      C.exec('view.lores',{on:1}); await C.exec('course.check',{}); H.frames(2);
      lints('restore cello on touch');
      const [x,y]=H.center(H.hit('course.restore')), touch={pointerType:'touch',pointerId:2,isPrimary:true};
      H.down(x,y,touch); H.up(x,y,touch); H.frames(2);
      assert.deepStrictEqual(cello(),expected); assert.deepStrictEqual(lineOf(),oboe);
    } finally { C.exec('view.lores',{on:0}); setUp(); Doc.load(start); H.frames(1); }
  };
  T['course: counterpoint checks all 36 lines and gives a listening cue on each pass'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course();
      await C.exec('course.open', { name: 'counterpoint' });
      for (const [i, phase] of co.phases.entries()) {
        assert.strictEqual(A.course().at, i);
        if ([0,1,4,5,6,7,8].includes(i)) {
          await C.exec('course.check', {});
          const clue=({0:'8 steps',1:'8 steps',4:'4 steps',5:'2 steps',6:'Leave 4 steps',7:'short note',8:'short note'})[i];
          assert(U.course.lines[1].includes(clue), phase.title+' '+U.course.lines);
        }
        for (let k = 0; k < 4; ++k) {
          if (k) await C.exec('course.cantus', {});
          await C.exec('course.show',{which:'task'});
          await write(k ? 'voice(2, "' + phase.choices[k-1].answer + '", 8)' : phase.answer);
          assert(A.courseGuide()?.ok && A.courseGuide().done===8,phase.title+' '+JSON.stringify(A.courseGuide()));
          await C.exec('course.check', {});
          assert(A.course().passed && U.course.lines[1], phase.title + '/' + k + ' ' + U.course.lines.join(' '));
          if (i === 6 && !k) assert(/SUSPENSION RESOLVE/.test(U.course.lines[1]), U.course.lines[1]);
          if (!k) lints(phase.title + ' after Check');
        }
        await C.exec('course.next', {});
      }
      assert(A.courseProgress('counterpoint').finished);
      await C.exec('course.open',{name:'counterpoint'});
      assert.strictEqual(A.courseMap().flatMap(row=>row.passed).filter(Boolean).length,36);
    } finally { setUp(); Doc.load(start); }
  };
  T['course: counterpoint keeps separate drafts and rechecks written durations'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course();
      await C.exec('course.open', { name: 'counterpoint' }); await to(6);
      await write(co.phases[6].answer); await C.exec('course.check', {});
      assert(A.course().passed && C.when('course.next', {}));
      C.exec('track.select', { t: A.course().voices[1] });
      const ctx = C.ctx();
      Doc.dispatch(window.S88Edits.setNote(ctx.s,ctx.t,ctx.p,0,{l:2.5}));
      assert.strictEqual(lineOf()[0].l,2.5);
      assert(!C.when('course.next', {}) && !A.course().passed && !U.course.checked);
      const draft = V.clone(lineOf());
      await C.exec('course.cantus', {}); assert(!lineOf().length);
      for (let i = 0; i < 3; ++i) await C.exec('course.cantus', {});
      assert.deepStrictEqual(lineOf(), draft);
      await C.exec('course.stop', {}); await C.exec('course.resume', { name: 'counterpoint' });
      assert.deepStrictEqual(lineOf(), draft);
      await C.exec('course.check', {}); assert(U.course.marks.some(m => m.rule === 'rhythm'));
      await C.exec('course.skip', {}); await C.exec('course.back', {});
      assert.deepStrictEqual(lineOf(), draft); assert(!C.when('course.next', {}));
    } finally { setUp(); Doc.load(start); }
  };
  T['course: NEW CANTUS: the next cantus of the task, one undo step, the line cleared (or given to mend); its model answer holds; the choice kept'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      const co = await course(); assert(co.phases.every(p => p.choices.length >= 3), 'three more cantus a task: ' + co.phases.map(p => p.choices.length).join());
      await C.exec('course.open', { name: 'counterpoint' }); await to(1); const [ct, lt] = A.course().voices;
      assert(A.course().cantus === 0 && A.course().cantusOf === 4 && C.when('course.cantus', {}), 'cantus 1 of 4');
      const h0 = Doc.history.length; await C.exec('course.cantus', {}); H.frames(1);
      assert(Doc.history.length === h0 + 1 && Doc.history[h0].label === 'NEW CANTUS', 'one undo step: ' + (Doc.history[h0] || {}).label);
      const ch = co.phases[1].choices[0]; assert(notesOn(ct).map(x => x.n).join() === ch.cf.split(' ').map(pitch).join() && !notesOn(lt).length && A.course().cantus === 1, 'the next cantus up, the line cleared');
      await C.exec('course.check', {}); assert(!A.course().passed, 'nothing written: marked');
      await write(ch.answer.replace(/^/, 'voice(' + lt + ', "').replace(/$/, '", 8)')); await C.exec('course.check', {});
      assert(A.course().passed, 'its model answer holds: ' + U.course.lines.join('|'));
      while (Doc.history.length > h0) A.undo(); H.frames(1); assert(notesOn(ct).map(x => x.n).join() === 'c4 e4 d4 g4 f4 e4 d4 c4'.split(' ').map(pitch).join(), 'UNDO: the phase\'s own cantus again');
      await C.exec('course.cantus', {}); await C.exec('course.cantus', {}); assert(A.course().cantus === 2 && A.courseProgress('counterpoint').at === 1, 'the third');
      // the choice kept: the course left and resumed comes back to the same cantus
      C.exec('course.stop', {}); await C.exec('course.resume', { name: 'counterpoint' }); H.frames(1);
      assert(A.course().at === 1 && A.course().cantus === 2 && notesOn(ct).map(x => x.n).join() === co.phases[1].choices[1].cf.split(' ').map(pitch).join(), 'resumed with the cantus chosen');
      await C.exec('course.cantus', {}); await C.exec('course.cantus', {}); assert(A.course().cantus === 0, 'round again to the first');
      // a task to mend: another cantus brings its own line to mend
      await to(2); await C.exec('course.cantus', {}); H.frames(1);
      assert(notesOn(lt).map(x => x.n).join() === co.phases[2].choices[0].mend.split(' ').map(pitch).join(), 'THE MOTIONS: a line to mend over it');
      await C.exec('course.check', {}); assert(!A.course().passed && U.course.marks.length && U.course.marks.every(m => m.rule === 'hidden'), 'its hidden fifth marked: ' + JSON.stringify(U.course.marks.map(m => m.rule)));
    } finally { if (A.course()) C.exec('course.stop', {}); A.setSong(start); H.frames(1); }
  };

  T['course: the check suggests the nearest mend, TRY THE MEND moves the one note, one undo step, and it holds; on the card and at the console'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    const said = () => U.console.log.filter(e => e.k !== 'in').map(e => e.s);
    try {
      await C.exec('course.open', { name: 'counterpoint' }); await to(2); const lt = A.course().voices[1];
      assert(!C.when('course.mend', {}) && /CHECK/i.test(C.whyNot('course.mend', {})), 'no mend before a check');
      await C.exec('course.check', {}); H.page('arrange'); H.frames(2);
      assert(U.course.mends.length === U.course.marks.length && U.course.mends[0] && /TRY: A4 UP .* TO D5/.test(U.course.lines[1]), 'a mend for the hidden fifth, said: ' + U.course.lines.join('|'));
      assert(A.course().mend && H.hit('course.mend'), 'TRY THE MEND on the card'); lints('the card with a mend');
      const before = notesOn(lt).map(x => x.n), h0 = Doc.history.length; H.clickId('course.mend'); H.frames(1);
      assert(Doc.history.length === h0 + 1 && Doc.history[h0].label === 'COURSE: MOVE NOTE', 'one undo step: ' + (Doc.history[h0] || {}).label);
      assert(A.course().passed && U.course.ok && !A.course().mend, 'mended, checked again: it holds: ' + U.course.lines.join('|'));
      assert(notesOn(lt).filter((x, i) => x.n !== before[i]).length === 1, 'one note moved');
      A.undo(); await C.exec('course.check', {}); assert(!A.course().passed && A.course().mend, 'UNDO: the mark again');
      // a line changed since the check: TRY THE MEND checks again rather than move the wrong note
      const m = U.course.mends[0]; C.exec('track.select', { t: lt }); C.exec('note.edit', { i: m.i, n: m.from - 1 }); await C.exec('course.mend', {});
      assert(notesOn(lt).some(x => x.s === m.s && x.n === m.from - 1), 'the learner\'s note left as they put it');
      U.console.log.length = 0; await A.consoleLine('course check'); await A.consoleLine('course mend');
      assert(said().some(s => /TRY:/.test(s) || /IT HOLDS/.test(s)), 'at the console: ' + said().join('|'));
    } finally { if (A.course()) C.exec('course.stop', {}); U.console.cur = null; U.console.links = null; A.consoleReset(); A.setSong(start); H.page('arrange'); H.frames(1); }
  };

  T['course: HEAR plays through the transport: its scene (the pair on, the rest resting), the cursor running, once round and stopped; no undo step'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      await C.exec('course.open', { name: 'counterpoint' }); H.frames(1); const v = A.course().voices;
      const sc = M.song.scenes.find(x => x.name === 'EXAMPLE'), mine = M.song.scenes.find(x => x.name === 'YOURS');
      assert(sc && mine, 'the course\'s scenes: ' + M.song.scenes.map(x => x.name).join());
      assert(sc.pats.every((p, t) => (t === v[2] || t === v[3]) === (p >= 0)) && mine.pats.every((p, t) => (t === v[0] || t === v[1]) === (p >= 0)), 'each its pair, the rest resting: ' + JSON.stringify([sc.pats, mine.pats]));
      const h0 = Doc.history.length, c0 = H.calls.length;
      await C.exec('course.hear', { which: 'example' }); H.frames(2);
      assert(H.calls.slice(c0).some(c => c[0] === 'launchScene' && c[1] === sc.id) && M.transport.playing && U.course.hearing === 'example', 'the scene launched, the transport playing');
      assert(Doc.history.length === h0, 'no undo step for hearing');
      assert(M.playSteps[v[3]] >= 0, 'the cursor runs');
      for (let i = 0; i < 400 && M.transport.playing; ++i) H.frames(1);
      assert(!M.transport.playing && !U.course.hearing, 'stopped, once round');
      await C.exec('course.hear', { which: 'task' }); H.frames(2); assert(H.calls.slice(c0).some(c => c[0] === 'launchScene' && c[1] === mine.id) && M.transport.playing, 'HEAR MINE: YOURS');
      C.exec('transport.stop', {}); H.frames(2); assert(!U.course.hearing, 'STOP stops it sooner');
    } finally { if (A.course()) C.exec('course.stop', {}); C.exec('transport.stop', {}); A.setSong(start); H.frames(1); }
  };

  /** the engine, as the browser has it (WebAssembly, the sample library and the tables in): the song set, a scene
   * launched and played; the samples' RMS over SECS, both channels */
  const engineHears = async (song, scene, secs = 1.5) => {
    const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..', 'ui') + '/';
    const m = await require(R + 's88engine.js')({ wasmBinary: fs.readFileSync(R + 's88engine.wasm'), print() {}, printErr() {} });
    m._s88_init(48000, 128);
    const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const load = (json, wav, f) => { const j = str(fs.readFileSync(R + json, 'utf8')), b = fs.readFileSync(R + wav), q = m._malloc(b.length); m.HEAPU8.set(b, q); f(j, q, b.length); m._free(j); m._free(q); };
    load('samples.json', 'samples.wav', (j, q, n) => m._s88_load_library(j, q, n)); load('tables.json', 'tables.wav', (j, q, n) => m._s88_load_tables(j, q, n));
    const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
    call('setSong', JSON.stringify(song)); call('launchScene', scene); call('play');
    let sum = 0, n = 0;
    for (let k = 0; k < secs * 48000 / 128; ++k) { m._s88_process(128); for (const o of [m._s88_out_left() >> 2, m._s88_out_right() >> 2]) for (let i = 0; i < 128; ++i) { const x = m.HEAPF32[o + i]; sum += x * x; ++n; } }
    return Math.sqrt(sum / n);
  };

  T['course: every study plays through the audio engine and keeps making sound after a song round trip'] = async () => {
    const start = V.clone(M.song); setUp(); A.consoleReset();
    try {
      for (const [name] of A.studies) {
        await A.consoleLine('lesson ' + name);
        const count = A.lesson().steps;
        for (let i = 0; i < count; ++i) {
          if (i) await A.consoleLine('lesson next');
          assert(A.lesson().at === i, name + ' step ' + (i + 1) + ' ' + U.console.log.slice(-3).map(x => x.s).join(' '));
          const song = JSON.parse(JSON.stringify(M.song));
          const rms = await engineHears(song, song.scenes[0].id, 1.5);
          assert(Number.isFinite(rms) && rms > 0.0001, name + ' step ' + (i + 1) + ' RMS ' + rms);
        }
        await A.consoleLine('lesson stop');
      }
    } finally { C.exec('transport.stop', {}); A.consoleReset(); A.setSong(start); H.frames(1); }
  };

  T['course: HEAR is heard, through the engine (WebAssembly): every course\'s example, the transport started; on DRUM GROOVES the drums alone, through their pads'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      for (const name of A.courses()) {
        await C.exec('course.open', { name }); H.frames(1); const v = A.course().voices;
        const c0 = H.calls.length; await C.exec('course.hear', { which: 'example' }); H.frames(2);
        const sent = H.calls.slice(c0), ls = sent.find(c => c[0] === 'launchScene');
        assert(ls && sent.some(c => c[0] === 'play') && M.transport.playing && U.course.hearing === 'example', name + ': HEAR launches the scene and starts the transport: ' + sent.map(c => c[0]).join(' '));
        assert(A.chart().state === 'LOOPING SCENE' && C.describe('transport.loop').on, name + ': the transport shows it: LOOP lit (a scene, once round): ' + A.chart().state);
        const song = V.clone(M.song), sc = song.scenes.find(x => x.id === ls[1]);
        if (name === 'drums') sc.pats[v[2]] = -1; // (the bass under it resting: what is heard is the drums)
        const rms = await engineHears(song, ls[1]);
        assert(rms > 0.003, name + ': the example is heard: rms ' + rms.toFixed(4));
        C.exec('transport.stop', {}); C.exec('course.stop', {}); H.frames(1);
      }
    } finally { if (A.course()) C.exec('course.stop', {}); C.exec('transport.stop', {}); A.setSong(start); H.frames(1); }
  };

  T['course: the card over THE CONSOLE leaves its log undimmed and in reach: the card above the strip'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      H.page('arrange'); U.console.open = 1; await C.exec('course.open', { name: 'counterpoint' }); H.frames(2);
      assert(!U.console.open); C.exec('course.card',{open:true}); C.exec('console.open',{}); H.frames(2);
      const bg = H.hit('course.bg'), top = V.consoleTop(), nx = H.hit('course.skip');
      assert(top < 622 && bg && bg.y + bg.h <= top + 1 && nx && nx.y + nx.h <= top, 'the card and its dimming above the console: ' + JSON.stringify([bg && [bg.y, bg.h], nx && [nx.y, nx.h], top]));
      assert(H.hit('console.log') && H.hit('console.field'), 'the console still answers');
      U.console.open = 0; H.frames(2); const bg2 = H.hit('course.bg'); assert(bg2 && bg2.y + bg2.h > top, 'the console shut: the whole page dimmed');
    } finally { U.console.open = 0; if (A.course()) C.exec('course.stop', {}); A.setSong(start); H.frames(1); }
  };

  T['course: a drum track heard by the page (a pattern before it is picked, the console\'s hear): each hit on its own pad, at its own level'] = () => {
    const start = V.clone(M.song);
    try {
      const t = M.song.tracks.findIndex(x => x.mode === 3); assert(t >= 0, 'a drum track');
      const c0 = H.calls.length;
      A.hearPattern(t, { len: 4, notes: [{ s: 0, n: 0, l: 1, v: 120 }, { s: 1, n: 1, l: 1, v: 36 }, { s: 2, n: 7, l: 1 }] }); H.wait(2000);
      const on = H.calls.slice(c0).filter(c => c[0] === 'noteOn').map(c => [c[1], c[2], c[3]]);
      assert.deepStrictEqual(on, [[t, 0, 120], [t, 1, 36], [t, 7, 100]], 'the pads, the levels: ' + JSON.stringify(on));
    } finally { A.setSong(start); H.frames(1); }
  };

  T['course: LO-RES SHOW zoomed to fit: the whole cantus across a phone, both voices in view; - goes back to the zoom steps; the card\'s third row'] = async () => {
    const start = V.clone(M.song); setUp();
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2);
      await C.exec('course.open', { name: 'counterpoint' }); await to(1); C.exec('course.card',{open:true}); H.frames(2);
      assert(H.hit('course.cantus'), 'NEW CANTUS on the phone\'s card'); lints('the LO-RES card with NEW CANTUS');
      C.exec('course.show', { which: 'example' }); H.frames(3);
      assert(U.lo.fit === 1, 'fitted');
      const grid = H.hit('lo.n.grid'); assert(grid, 'the roll');
      const sp = grid.spots(); const xs = sp.map(p => p[0]);
      assert(xs.length === 8 && Math.min(...xs) >= grid.x && Math.max(...xs) <= grid.x + grid.w, 'every note of the line across the roll: ' + JSON.stringify(xs) + ' in ' + grid.x + '+' + grid.w);
      assert(sp.every(p => p[1] >= grid.y && p[1] <= grid.y + grid.h), 'and in view up and down: ' + JSON.stringify(sp.map(p => p[1])));
      lints('LO-RES NOTES fitted');
      C.exec('lo.zoom', { d: -1 }); H.frames(2); assert(!U.lo.fit, '- leaves the fit');
    } finally { if (A.course()) C.exec('course.stop', {}); U.lo.card = ''; U.lo.fit = 0; C.exec('transport.stop', {}); C.exec('view.lores', { on: 0 }); H.frames(2); A.setSong(start); H.frames(1); }
  };
  return T;
};
