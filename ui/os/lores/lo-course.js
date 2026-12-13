// STELLATE 88: LO-RES COURSES (docs/STELLATE88.md 54.2), a card of MORE: the courses, each a button that starts it,
// and the one under way (its phase, CARD to bring the card back over the page, and the way on); what is done of each
// (kept between visits), RESUME AT where it was left, FORGET PROGRESS. The card itself, and the marks on NOTES, are
// drawn for both screens by os/hires/course-card.js; the runner is os/app/course.js.
(function () {
'use strict';
const G = window.S88G, V = window.S88V, U = V.U, A = window.S88App, LO = /** @type {S88LoRes} */ (V.lo);
const ABOUT = /** @type {Record<string, string>} */ ({ counterpoint: 'TWO TUNES AT ONCE, EACH ITS OWN: NINE PHASES, FROM TWO NOTES TO A SHORT PIECE OVER A CANTUS. A CARD EACH, AN EXAMPLE TO HEAR AND SEE, A LINE TO WRITE, AND A CHECK.',
  harmony: 'FOUR VOICES IN THE CHORALE STYLE: THE TRIAD, SPACING AND DOUBLING, PARALLELS, COMMON TONES, INVERSIONS, CADENCES, THE SEVENTH, A TUNE HARMONISED.',
  bass: 'BASS LINES UNDER CHORDS: THE ROOT, THE BEAT, ROOT AND FIFTH, THE CHORD\'S TONES, OCTAVES, LEADING IN, WALKING, OFF THE BEAT, AN ACID LINE.',
  drums: 'A GROOVE A FAMILY, EACH ON ONE OF THE KITS: FOUR ON THE FLOOR, THE BACKBEAT, THE HATS\' SHAPE, GHOST NOTES, SWING, HALF TIME, THE CLAVE, A BROKEN BEAT, A FILL.' });
LO.add({ key: 'course', name: 'COURSES', icon: 'mCOURSE', tab: 'more', hi: null, tip: 'Courses: a craft a phase at a time, with an example, a task and a check',
  views: [{ key: 'list', name: 'COURSES', covers: ['course.open', 'course.map', 'course.visit', 'course.mark', 'course.find', 'course.restore', 'course.resume', 'course.forget', 'course.next', 'course.back', 'course.hear', 'course.show', 'course.check', 'course.skip', 'course.stop', 'course.card', 'course.cantus', 'course.mend'] }],
  draw(r, p) {
    const b = LO.header(r, p, { title: 'COURSES' }), c = A.course(), w = LO.textW(b), R = /** @type {any[]} */ ([]);
    const para = (/** @type {string} */ s, /** @type {string | undefined} */ col = undefined) => G.wrap(s, w, 'small').forEach(l => R.push({ text: l, col }));
    if (c) {
      R.push({ head: 'UNDER WAY: ' + c.title + ', ' + (c.at + 1) + ' OF ' + c.phases });
      para(c.phase, 'select'); if (c.task) para('YOUR TURN: ' + c.task);
      for (const l of U.course.lines) para(l, U.course.ok ? 'plusDk' : 'rec');
      R.push({ btn: { cmd: 'course.card', args: { open: true }, label: 'THE CARD' } });
      if (c.check) R.push({ btn: { cmd: 'course.check', args: {}, label: 'CHECK' } });
      if (c.mend) R.push({ btn: { cmd: 'course.mend', args: {}, label: 'TRY THE MEND' } });
      if (c.cantusOf > 1) R.push({ btn: { cmd: 'course.cantus', args: {}, label: 'NEW CANTUS (' + (c.cantus + 1) + ' OF ' + c.cantusOf + ')' } });
      R.push({ btn: { cmd: 'course.next', args: {}, label: c.at >= c.phases - 1 ? 'FINISH' : 'NEXT' } }, { btn: { cmd: 'course.stop', args: {}, label: 'STOP' } });
    }
    R.push({ head: 'THE COURSES' });
    for (const n of A.courses()) {
      const g = A.courseProgress(n);
      R.push({ btn: { cmd: 'course.open', args: { name: n }, label: g.kept ? n.toUpperCase() + ' FROM THE START' : n.toUpperCase() } });
      if (g.at >= 0) R.push({ btn: { cmd: 'course.resume', args: { name: n }, label: 'RESUME AT ' + (g.at + 1) } });
      if (ABOUT[n]) para(ABOUT[n], 'g5');
      if (g.kept) { para((g.finished ? 'FINISHED. ' : g.at >= 0 ? 'LEFT AT PHASE ' + (g.at + 1) + '. ' : '') + g.passed + ' PASSED' + (g.skipped ? ', ' + g.skipped + ' SKIPPED' : ''), 'select');
        R.push({ btn: { cmd: 'course.forget', args: { name: n }, label: 'FORGET PROGRESS' } }); }
    }
    LO.form('lo.course', b, R, { pair: false });
  } });
// what a finger does first (the touch walk follows it): a course begun; a phase on (SKIP), to go BACK from, to FORGET, to leave and
// RESUME; THE MOTIONS (phase 3), whose line comes with a hidden fifth: CHECK finds its mend, and once mended NEXT goes on
LO.PATHS = LO.PATHS || {};
const OPEN = /** @type {LoStep[]} */ ([['course.open', { name: 'counterpoint' }]]), ON = OPEN.concat([['course.skip', {}]]), MOTIONS = ON.concat([['course.skip', {}], ['course.check', {}]]);
LO.PATHS['course.staff'] = OPEN.concat([['course.show',{which:'example'}]]);
LO.PATHS['course.read'] = LO.PATHS['course.staff'].concat([['course.staff',{}]]);
LO.PATHS['course.map'] = LO.PATHS['course.cantus'] = OPEN;
LO.PATHS['course.visit'] = OPEN.concat([['course.map', {}]]);
LO.PATHS['course.back'] = LO.PATHS['course.forget'] = ON;
LO.PATHS['course.resume'] = ON.concat([['course.stop', {}]]);
LO.PATHS['course.mend'] = MOTIONS;
LO.PATHS['course.find'] = MOTIONS;
LO.PATHS['course.mark'] = MOTIONS;
LO.PATHS['course.restore'] = OPEN.concat([['track.select',{t:1}],['note.edit',{i:0,l:4}]]);
LO.PATHS['course.next'] = MOTIONS.concat([['course.mend', {}]]);
})();
