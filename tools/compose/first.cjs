// SOMEBODY OPENS THE APP FOR THE FIRST TIME, on a phone, and wants eight bars of their own to go round. Five of them, each by another
// way: the page opens on an empty song, and the library and the lessons are in the menu at the left. They press what is in front of
// them; the page is its own code (screen.cjs).
//   node tools/compose/first.cjs [--log]
'use strict';
const { screen } = require('./screen.cjs'), { say, page } = require('./house.cjs'), log = process.argv.includes('--log');
const BARS = 8;

(async () => {
  const s = await screen(), { g, C, library: B } = s, S = s.song, W = page(), E = W.S88Edits;
  /** the bars in which two parts sound together, the beat being one: a song may begin with less */
  const full = () => S().sections.reduce((n, q, k) => n + (S().tracks.filter((tr, t) => !tr.mute && (tr.mode === 4 ? tr.clips?.length : tr.patterns[E.sceneOf(S(), k)?.pats[t] ?? -1]?.notes.length)).length > 1 ? q.bars * (q.repeat || 1) : 0), 0);
  const whole = () => full() < BARS ? `${full()} bars have two parts or more, not ${BARS}` : s.playing || 'it does not play';
  /** play, as the bar at the top has it: when the song does not play already */
  const listen = () => { if (!s.playing) s.button('play', () => g.play(), 30, 24); };
  /** a thing of the library is looked for by a word, and the first that fits is put on the track in front, or on one that fits it */
  async function fetch(/** @type {string} */ words, /** @type {(e: ScreenEntry) => unknown} */ fits) {
    s.button('library', () => {}); s.button('search', () => {}); s.type(words); s.looks++;
    /** @type {(ScreenEntry | null)[]} */ const rows = B.found(words).flatMap(x => [null, ...x.items.slice(0, B.few)]), i = rows.findIndex(e => e && e.use && fits(e)), found = rows[i];
    s.rows += i < 0 ? rows.length : i + 1;
    if (!found) return false;
    s.button('row', () => {}); s.button('use', () => {});
    return B.use(found, W.S88LibraryPreview.target(found, S().tracks, g.U.t));
  }
  const JOBS = {
    'the house lesson, with its ideas': async () => {
      await s.open('learn:first'); await s.tap('genre-house');
      // (they take what the step puts forward, the first of each kind, until the way on is open)
      for (let step = 0; step < 12 && g.entered; ++step) {
        const had = new Set();
        while (!s.what(x => x.k === 'next')) {
          const it = s.see().find(x => /^(idea|colour|second)-/.test(x.k) && !had.has(x.k.split('-')[0]));
          if (!it) throw Error('no way on: ' + s.words().slice(0, 200));
          had.add(it.k.split('-')[0]); await s.tap(it.k);
        }
        await s.tap('next');
      }
    },
    'the soul lesson': async () => {
      await s.open('learn:first'); await s.tap('genre-soul');
      const tune = [0, 2, 4, 2, 5, 4, 2, 0];
      /** @type {(string | number)[][]} */ const STEPS = [['note-0'], [1, 2, 3].map(j => 'Repeat-' + 2 * j + '-0'), [], ['chord-0'], ['chord-3'], [], ['hit-0-0', 'hit-1-2', 'hit-0-4', 'hit-1-6'], ['copy'], []];
      for (const [i, l] of STEPS.entries()) {
        for (const k of l.map(String)) { const it = s.what(x => x.k === k) || s.what(x => x.k.endsWith(k.replace(/^\w+/, ''))); if (it) await s.tap(it.k); }
        // (a line across the grid: one press for each note, until the way on is open)
        if (!s.what(x => x.k === 'next')) for (let j = 0; j < 8 && !s.what(x => x.k === 'next'); ++j) { const it = s.see().find(x => new RegExp(`-${j}-${tune[j]}$`).test(x.k)); if (it) await s.tap(it.k); }
        if (i === 7) { const it = s.see().find(x => /-3-6$/.test(x.k)); if (it) await s.tap(it.k); }
        await s.tap('next');
      }
    },
    'a genre, written for them': async () => { await s.open('room:compose?genre=HOUSE'); await s.tap('put-song'); },
    'a few notes, grown': async () => { await s.open('room:compose?idea=1'); await s.tap('put-idea'); g.leave(); await fetch('beat', e => /Grooves/.test(e.family)); },
    'from scratch, with what the library has': async () => {
      // (what is offered first in an empty song, by the page's own help)
      const offered = C.help.next({ most: 4 });
      if (log) say('   offered: ' + (offered.map(h => h.command + ' ' + JSON.stringify(h.args) + ': ' + h.why).join(' | ') || 'nothing'));
      const loop = offered.find(h => !h.ask?.length && /beat|genre/i.test(h.why));
      if (loop) { s.rows++; s.button('offer', () => {}); await C.exec(loop.command, loop.args, { confirmed: true }); await s.settle(); return; }
      await fetch('beat', e => /Grooves/.test(e.family));
      if (S().tracks[1]?.patterns.some(p => p.notes.length)) return;
      s.button('track bass', () => { g.U.t = 1; });
      await fetch('bass line', e => /Grooves/.test(e.family));
    },
  };
  /** @type {ReturnType<typeof s.weigh>[]} */ const sums = []; let jobs = 0;
  for (const [name, does] of Object.entries(JOBS)) {
    s.anew(); s.start(); /** @type {unknown} */ let why;
    try { await does(); listen(); why = whole(); } catch (e) { const x = e instanceof Error ? e : Error(String(e)); why = x.message.slice(0, 300); if (log) say(String(x.stack).split('\n').slice(0, 5).join('\n')); }
    const w = s.weigh(); jobs += +(why === true); sums.push(w);
    say(`${name}: ${why === true ? 'done' : 'NOT DONE, ' + why}. ${w.motions} motions, ${w.keys} keys, ${w.rows} things read, about ${Math.round(w.seconds)} s${s.said.length ? '; said: ' + s.said.slice(0, 3).join(' / ') : ''}`);
  }
  const all = (/** @type {'motions' | 'keys' | 'rows' | 'seconds'} */ k) => sums.reduce((n, w) => n + w[k], 0);
  say(`${jobs} of ${sums.length} jobs done, ${all('motions')} motions, ${all('keys')} keys, ${all('rows')} things read, about ${Math.round(all('seconds'))} s`);
  process.exit();
})().catch(e => { say(String(e.stack)); process.exit(1); });
