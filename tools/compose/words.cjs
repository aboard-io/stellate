// WORDS TO A SONG, with no page: a hand at the lyrics editor and at the words under the notes, on a song of a verse and a chorus that
// come twice, and a bridge that has no tune yet. Each job changes its mind once.
//   node tools/compose/words.cjs [part of a job's name] [--log] [--held]        PHONE=1: on a phone
'use strict';
const { wordsDesk } = require('./words-desk.cjs'), { play } = require('./job.cjs');
const TUNE = 'c4 d4 e4 f4|g4 e4 c4@2|a4 g4 f4 e4|d4 e4 d4@2', CHORUS = 'g4 g4 a4 g4|e4 e4 d4@2|g4 g4 a4 b4|c5@4';
const PARTS = ['VERSE 1', 'CHORUS', 'VERSE 2', 'CHORUS', 'BRIDGE'];
// (written for this rehearsal; a syllable a note: 14 in a verse, 12 in a chorus)
const L = {
  v1: 'Rain on the window all night long\nI kept the kettle warm', v1b: 'Rain on the window all night long\nI left the kettle on',
  v2: 'Snow on the railing by the door\nI count the steps you took', c: 'Come in out of the cold\nCome in and stay', c2: 'Come in out of the cold\nCome in with me',
  b: 'All the lamps are burning low\nstill I know the way',
};
(async () => {
  const d = await wordsDesk(), { p, U, S, sung, notes } = d, same = (a, b) => a.join(' ') === b.join(' ');
  /** a section sings a text: its syllables from the first note, and nothing but a held vowel after them */
  const wrong = async (k, text, t = 0) => { const want = await d.syl(text), has = sung(k, t), rest = has.slice(want.length); return same(has.slice(0, want.length), want) && rest.every(x => x === '-' || x === '_') ? '' : `${PARTS[k]} sings "${has.join(' ')}" and not "${want.join(' ')}"; `; };
  const all = async (...l) => { let out = ''; for (const [k, text, t] of l) out += await wrong(k, text, t); return out; };
  const song = () => d.sing([0, 1, 0, 1, -1], [TUNE, CHORUS], PARTS);
  const open = k => p.press('vocal.sec.' + k), field = k => 'vocal.words.' + k;
  /** a text put into a section of its own: opened, freed from the ones that share its notes, typed */
  const into = async (k, text, many) => { if (!p.find(field(k))) await open(k); if (p.find('vocal.own')) await p.press('vocal.own'); await p.type(field(k), text, many); };
  const ready = { ...L }, lyric = `[Verse 1]\n${L.v1}\n\n[Chorus]\n${L.c}\n\n[Verse 2]\n${L.v2}\n\n[Chorus]\n${L.c}`;
  const jobs = [
    { name: 'a verse typed, its last line changed', begin: song,
      async way() { await open(0); await p.type(field(0), L.v1); await p.type(field(0), L.v1b, 14); await p.press('vocal.sec.0'); },
      async check() { return await all([0, ready.v1b]) + (d.M.song.tracks[0].patterns[0].notes.length === 14 ? '' : 'the tune changed; '); } },
    { name: 'a whole lyric pasted, then a chorus changed', begin: song,
      async way() {
        await p.press('vocal.whole'); await p.type('vocal.lyric', lyric, 1); await p.press('vocal.apply');
        // (what did not come out as it was written is mended, section by section)
        for (const [k, text] of [[0, L.v1], [1, L.c], [2, L.v2], [3, L.c]]) if (await wrong(k, text)) await into(k, text);
        await into(3, L.c2, 8);
      },
      check: () => all([0, L.v1], [1, L.c], [2, L.v2], [3, L.c2]) },
    { name: 'words first, then a tune for them', begin: song,
      async way() {
        const row = p.find('vocal.sec.4');
        if (row) { await open(4); await p.type(field(4), L.b); if (p.find('vocal.tune')) { await p.press('vocal.tune'); await p.press('vocal.tune'); } }
        else {
          await p.press('vocal.notes.4'); const syl = await d.syl(L.b), at = [0, 4, 8, 12, 16, 20, 24, 32, 36, 40, 44, 48], n = [76, 76, 74, 72, 74, 72, 69, 69, 72, 74, 71, 72].map(x => x - 12);
          await d.draw(syl.map((_, i) => ({ s: at[i], n: n[i], l: 4 })));
          // (another tune: two of its notes are drawn elsewhere)
          for (const i of [2, 3]) { const o = notes(4)[i]; d.hand.saw({ hand: 'drag', on: 'notes', at: { s: o.s, n: o.n }, to: { s: o.s, n: o.n + 5 }, travel: 120 }, () => d.act('note.edit', { i, n: o.n + 5 })); await p.settle(); }
          await p.press('tab.sound'); await open(4); await p.type(field(4), L.b);
        }
      },
      async check() { const pat = S().tracks[0].patterns[d.g.patAt(4, 0)]; return !pat?.notes.length ? 'the bridge has no notes; ' : await all([4, L.b]) + (pat.notes.every(n => d.M.inScale(n.n, S())) ? '' : 'out of the key; '); } },
    { name: 'a syllable held over one more note', async begin() { await song(); await d.put(0, L.v1); U.tab = 'notes'; p.paint(); },
      // ("rain" is held over two notes, so all that comes after moves on by one; then not: "on" is held, and rain is not)
      async way() {
        const l = await d.syl(L.v1), keys = x => x.map(y => y.endsWith('-') ? y : y + ' ').join('').trimEnd(); // (a hyphen, and a space, both go on to the next note)
        await d.under(0);
        if (p.find('word.hold')) { await p.press('word.hold'); await p.press('word.pull'); await d.under(1); return p.press('word.hold'); }
        await d.under(1);
        await d.letters(keys(['-', ...l.slice(1)])); await d.under(1); await d.letters(keys([l[1], '-', ...l.slice(2)]));
      },
      async check() { const l = await d.syl(L.v1), want = [l[0], l[1], '-', ...l.slice(2)], has = sung(0); return same(has, want.slice(0, has.length)) ? '' : `sings "${has.join(' ')}"`; } },
    { name: 'a second voice a third under the chorus', async begin() { await song(); for (const [k, x] of [[0, L.v1], [1, L.c]]) await d.put(k, x); U.k = 1; p.paint(); },
      // (first a third above; then the singer hears that it is too high, and it goes under)
      async way() {
        if (p.find('vocal.how.THIRD')) { await p.press('vocal.how.THIRD'); await p.press('Above'); await p.press('Below'); return; }
        await p.press('tab.notes'); await d.cut('cmd+a', 'sel.all'); await d.cut('cmd+c', 'sel.copy'); await p.press('tab.sound'); await p.press('vocal.second'); await p.press('tab.notes'); await d.cut('cmd+v', 'sel.paste', { at: 0 });
        for (const dn of [1, 1, -1, -1, -1, -1]) await d.cut(dn > 0 ? 'up' : 'down', 'sel.nudge', { dn });
      },
      check() { const lead = notes(1), t = S().tracks.findIndex((x, i) => i && W(x)), low = t < 0 ? [] : notes(1, t); if (!low.length) return 'there is no second voice in the chorus';
        const sc = n => { for (let i = 0, k = n; ; --k) if (d.M.inScale(k, S())) { if (i++ === 2) return k; } };
        const off = lead.filter(n => !low.some(q => q.s === n.s && q.n === sc(n.n))).length; return (off ? off + ' notes are not a third under; ' : '') + (same(sung(1), sung(1, t)) ? '' : `it sings "${sung(1, t).join(' ')}"`); } },
    { name: 'the last chorus ends its own way, with an echo', held: true, async begin() { await song(); for (const [k, x] of [[0, L.v1], [1, L.c]]) await d.put(k, x); p.paint(); },
      async way() { await into(3, L.c2, 8); await p.press('vocal.how.DOUBLE'); await p.press('vocal.how.ECHO'); await p.pick('vocal.beats', '1 beat'); },
      async check() { const t = d.W.second(S(), 0); return await all([1, L.c], [3, L.c2]) + (t < 0 ? 'no echo' : notes(3, t)[0]?.s === 4 ? '' : 'the echo comes at step ' + notes(3, t)[0]?.s); } },
  ];
  const W = tr => d.W.sings(tr);
  for (const j of jobs) j.show = () => S().tracks.flatMap((tr, t) => W(tr) ? S().sections.map((_, k) => `${tr.name} ${PARTS[k]}: ${sung(k, t).join(' ')}`) : []).join('\n');
  await play({ d, jobs, title: 'WORDS' });
})().catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
