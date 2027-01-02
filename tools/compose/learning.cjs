// A FIRST LESSON BY SOMEBODY WHO KNOWS NOTHING, and then what it taught in a song of their own. The lessons are the page's own
// (screen.cjs). The learner does what the lesson asks, by what they see. A job is done when the lesson says so, and when what was
// made in it sounds in their song.
//   node tools/compose/learning.cjs [--log]
'use strict';
const { screen } = require('./screen.cjs'), { say, page } = require('./house.cjs'), log = process.argv.includes('--log');

(async () => {
  const s = await screen(), { g, A, C, library: B } = s, S = s.song, W = page(), E = W.S88Edits, O = W.S88Ops;
  const front = (/** @type {number} */ k, /** @type {number} */ t) => E.sceneOf(S(), k)?.pats[t] ?? -1;
  const notes = (/** @type {number} */ k, /** @type {number} */ t) => S().tracks[t]?.patterns[front(k, t)]?.notes || [];
  const has = (/** @type {string} */ k) => s.what(x => x.k === k), pc = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
  /** all the notes of the song on pitched tracks */
  const pitched = () => S().tracks.flatMap((tr, t) => (tr.mode < 3 ? S().sections.flatMap((_, k) => notes(k, t)) : []));
  const go = (/** @type {string} */ words) => { if (s.what(words)) return s.tap(words); throw Error(`no "${words}"`); };
  /** out of the lesson and into the song: the shell's own button */
  const leave = () => { if (g.entered) s.button('back to the song', () => g.leave(), 30, 24); };
  const listen = async (/** @type {number} */ bars) => { if (!s.playing) s.button('play', () => g.play(), 30, 24); await s.pass(bars * 240000 / S().bpm); };
  async function take(/** @type {string} */ words, /** @type {number} */ t) {
    s.button('replace', () => {}); s.button('search', () => {}); s.type(words); s.looks++;
    /** @type {(ScreenEntry | null)[]} */ const rows = B.found(words).flatMap(x => [null, ...x.items.slice(0, B.few)]), i = rows.findIndex(e => e && e.use && e.name === words), found = rows[i];
    if (!found) throw Error(`${words} is not found`);
    s.rows += i + 1; s.button('row', () => {}); s.button('use', () => {}); await B.use(found, t);
  }

  // ---- what a step of a followed lesson asks for, and what a person does for it in the song's own editors
  /** @type {Record<string, (c: ScreenCheck) => Promise<void>>} */ const by = { // (a check of the step: what is done for it)
    bpm: async c => { s.button('tempo', () => {}); s.button('type', () => {}); s.type(String(c.bpm)); s.button('save', () => C.act('song.bpm', {}, c.bpm)); },
    sound: async c => { await s.tap('tshow'); await take(c.sound, c.track - 1); },
    listen: async c => { if (Array.isArray(c.listen)) { s.button('back to the start', () => s.rewind(), 30, 24); await listen(S().sections.reduce((n, q) => n + q.bars, 0) + 1); } else await listen(c.listen + 1); },
    slides: async c => { s.button('transforms', () => {}); s.button('slide', () => {}); const l = notes(0, c.track - 1); mark(c, 'g', l.findIndex((n, i) => !!l[i + 1] && l[i + 1]?.n !== n.n)); },
    accents: async c => { s.button('accent', () => {}); mark(c, 'a', notes(0, c.track - 1).findIndex(n => !n.a && !n.g)); },
    sweep: async c => { await s.tap('tshow'); for (const v of [20, 110, 60]) { s.button('cutoff', () => A.editBy([O.set(['tracks', c.track - 1, 'patch', 'cut'], v)], 'CUTOFF')); await s.pass(200); } },
    parts: async () => { s.button('add part', () => C.exec('section.copy', { k: S().sections.length - 1 })); },
    mixed: async () => { for (const k of ['more', 'mixer', 'console']) s.button(k, () => {}); s.button('balance', () => A.editBy([O.set(['tracks', 1, 'level'], (S().tracks[1]?.level || 80) - 9)], 'BALANCE')); },
    meter: async c => { s.button('tempo', () => {}); s.button('meter', () => { const [num, den] = c.meter.split('/').map(Number); C.exec('song.meter', { num, den }); }); },
    transition: async c => { s.button('transition', () => {}); s.button('kind', () => A.editBy([O.set(['sections', c.part - 1, 'transition'], { ...S().sections[c.part - 1]?.transition, mode: c.transition })], 'TRANSITION')); },
  };
  const mark = (/** @type {ScreenCheck} */ c, /** @type {'a' | 'g'} */ field, /** @type {number} */ i) => { const t = c.track - 1, p = front(0, t); s.button('lane', () => A.editBy([O.set(['tracks', t, 'patterns', p, 'notes', i, field], 1)], 'MARK')); };
  /** a lesson of the card, to its end */
  async function follow(/** @type {string} */ id) {
    const card = W.S88TutorialCard; if (!card) throw Error('There is no lesson card');
    const lesson = await card.read(await (await fetch(`tutorials/${id}.spl`)).text()), steps = lesson.steps.length;
    await s.tap('tskip'); if (has('tstart')) await s.tap('tstart');
    let was = '', stuck = 0;
    while (!has('tdone')) {
      const at = card.now?.at ?? -1, st = lesson.steps[at]; if (!st) throw Error('it does not end');
      const checks = Array.isArray(st.check) ? st.check : [st.check];
      if (!has('tback') && !has('tnext')) throw Error('the card has no way on: ' + s.words().slice(-200));
      const motions = s.hand.log.length;
      if (has('tdo')) await s.tap('tdo'); else for (const c of checks) { const done = by[Object.keys(by).find(x => x in c) ?? '']; if (!done) throw Error(`nobody knows how to do ${st.goal}: ${JSON.stringify(c)}`); await done(c); }
      await s.pass(3500);
      if (log) say(`   ${st.goal}: ${s.hand.log.length - motions} motions`);
      const now = card.now; if (!now || has('tdone')) break;
      if (now.at === at) { if (now.done[at]) { await s.tap('tnext'); continue; } if (was === st.goal && ++stuck > 1) throw Error(`stuck at ${st.goal}`); was = st.goal; } else stuck = 0;
      if (at > steps) throw Error('it does not end');
    }
  }
  const JOBS = {
    'follow the acid lesson to its end': async () => {
      await s.open('tut:acid'); await follow('acid');
      return S().sections.length > 1 && notes(1, 1).length > 5 || 'its song is not there';
    },
    'build a chord, and have it in a song': async () => {
      await s.open('learn:theory'); await go('Build a major'); await s.tap('pitch4'); await s.tap('pitch7');
      if (!has('next')) return 'the lesson does not say that it is right';
      if (has('put')) { await s.tap('put'); leave(); } else {
        leave(); s.button('track chords', () => { g.U.t = 2; }); s.button('notes', () => {});
        // (three rows of a grid that names each of them: the names were just learned)
        for (const n of [60, 64, 67]) s.button('grid', () => C.exec('notes.put', { notes: [...notes(0, 2), { s: 0, l: 16, n, v: 96 }] }, { at: { track: 2, section: 0, pattern: front(0, 2) } }));
      }
      await listen(1);
      const l = pitched(); return [0, 4, 7].every(x => l.some(n => pc(n.n) === x)) || 'the chord is not in the song';
    },
    'four chords of a pop song, and have them in a song': async () => {
      await s.open('learn:chords'); await go('Four chords'); for (const k of ['ro0', 'ro4', 'ro5', 'ro3']) await s.tap(k);
      if (!has('next')) return 'the lesson does not say that it is right';
      if (has('put')) { await s.tap('put'); leave(); } else {
        await s.tap('lmore'); const it = s.what('Put it in'); if (it) { await s.tap('Put it in'); leave(); } else {
          s.button('menu away', () => W.S88Plain?.closeMenu()); leave(); s.button('track chords', () => { g.U.t = 2; }); s.button('notes', () => {});
          for (const [k, c] of [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]].entries()) for (const n of c) s.button('grid', () => C.exec('notes.put', { notes: [...notes(0, 2), { s: k * 4, l: 4, n, v: 96 }] }, { at: { track: 2, section: 0, pattern: front(0, 2) } }));
        }
      }
      await listen(2);
      const l = pitched(), at = (/** @type {number} */ x) => l.filter(n => pc(n.n) === x).map(n => n.s); return at(7).length && at(9).length && at(5).length > 0 || 'the four chords are not in the song';
    },
    'a beat of four bars, and have it in a song': async () => {
      const l = B.shelves.find(x => x.id === 'learn')?.families?.flatMap(f => f.items) ?? []; s.rows += l.findIndex(e => e.id === 'course:drums') + 1;
      await s.open('course:drums');
      const one = [...[0, 4, 8, 12].map(x => '0.' + x), ...[4, 12].map(x => '2.' + x), ...[2, 6, 10, 14].map(x => '3.' + x)];
      for (const k of one) await s.tap('st' + k);
      if (has('every')) await s.tap('every');
      else for (const b of [1, 2, 3]) { await s.tap('Bar:' + b); for (const k of one) await s.tap('st' + k); }
      if (!has('next')) return 'the lesson does not say that it is right: ' + s.doc.querySelector('.said')?.textContent;
      if (has('put')) await s.tap('put'); else { await s.tap('lmore'); await s.tap('Put it in'); }
      leave(); await listen(4);
      const kit = S().tracks[0]?.patterns ?? [];
      return kit.some(p => p.notes.length >= 40 && front(0, 0) === kit.indexOf(p)) || 'the beat is not in the song';
    },
    'ask for a lesson in one\'s own words': async () => { // (what was asked: any of the lessons that answer it)
      /** @type {Record<string, RegExp>} */ const ASKED = { 'how do chords work': /^learn:(chords|theory)$/, 'write my own tune': /^learn:first$/, 'i want to learn': /^learn:first$/, 'learn drums': /^course:drums$/,
        'teach me to make a beat': /^(course:drums|tut:drop)$/, 'what is a bass line': /^(course:bass|tut:acid)$/, 'learn to read music': /^learn:notation$/, 'how to end a song': /^learn:form$|^tut:return$/ };
      /** @type {string[]} */ const lost = [];
      for (const [q, right] of Object.entries(ASKED)) {
        s.type(q); s.looks++;
    /** @type {(ScreenEntry | null)[]} */ const rows = B.found(q).flatMap(x => [null, ...x.items.slice(0, B.few)]), i = rows.findIndex(e => e && right.test(e.id));
        s.rows += i < 0 ? 9 : i + 1; if (i < 0 || i > 8) lost.push(q); else s.button('row', () => {});
      }
      return !lost.length || `not in sight: ${lost.join(', ')}`;
    },
  };
  /** @type {ReturnType<typeof s.weigh>[]} */ const sums = []; let jobs = 0;
  for (const [name, does] of Object.entries(JOBS)) {
    s.anew(); s.start(); /** @type {unknown} */ let why;
    try { why = await does(); } catch (e) { const x = e instanceof Error ? e : Error(String(e)); why = x.message.slice(0, 300); if (log) say(String(x.stack).split('\n').slice(0, 6).join('\n')); }
    const w = s.weigh(); jobs += +(why === true); sums.push(w);
    say(`${name}: ${why === true ? 'done' : 'NOT DONE, ' + why}. ${w.motions} motions, ${w.keys} keys, ${w.rows} things read, about ${Math.round(w.seconds)} s${s.said.length ? '; said: ' + s.said.slice(0, 3).join(' / ') : ''}`);
  }
  const all = (/** @type {'motions' | 'keys' | 'rows' | 'seconds'} */ k) => sums.reduce((n, w) => n + w[k], 0);
  say(`${jobs} of ${sums.length} jobs done, ${all('motions')} motions, ${all('keys')} keys, ${all('rows')} things read, about ${Math.round(all('seconds'))} s`);
  process.exit();
})().catch(e => { say(String(e.stack)); process.exit(1); });
