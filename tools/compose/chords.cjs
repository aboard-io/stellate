// MANY SESSIONS AT THE CHORD EDITOR. Each writes the progression of one of the app's own genres in that genre's key, then thinks again:
// another chord, a chord split in two at a beat, one more, one less (the one before it goes on), two that change places. Once by pressing and dragging, once by typing.
//   node tools/compose/chords.cjs [sessions]
'use strict';
const { chordDesk } = require('./chord-desk.cjs'), w = s => process.stdout.write(s + '\n');
(async () => {
  const d = await chordDesk(), { C, H, M, hand } = d, S = () => M.song, many = +(process.argv[2] || 60), all = M.band.genres();
  const text = () => H.write(d.c().list, S(), { bar: 4 }), key = l => H.write(l, S(), { bar: 4 });
  const weigh = f => async (...a) => { hand.clear(); const k0 = d.keys || 0, r = await f(...a), l = hand.log, keys = (d.keys || 0) - k0; let t = keys * 0.28; for (const m of l) t += 1.2 + 0.12 * Math.log2((m.travel || 0) / 42 + 1); return { motions: l.length, keys, t, r }; };
  const put = async l => { await C.exec('prog.chords', { p: d.c().p, chords: l }, { confirmed: true }); d.F.chosen.sel = 0; };
  /** the changes that a second thought makes @type {[string, (l: any[], r: any) => any[] | null, (l: any[], to: any[]) => void][]} */
  const THINK = [
    ['another chord', l => l.length > 2 && l.map((c, i) => (i === l.length - 2 ? { deg: 'II', q: 'M7', inv: 0, beats: c.beats } : c)), (l, to) => { d.pick(l.length - 2); d.find(to[l.length - 2], 'set'); }],
    ['one bar holds two', l => l.length > 1 && l[1].beats >= 2 && [l[0], { ...l[1], beats: Math.ceil(l[1].beats / 2) }, { deg: 'V', q: '7', inv: 0, beats: Math.floor(l[1].beats / 2) }, ...l.slice(2)], (l, to) => { d.split(1); d.pick(2); d.find(to[2], 'set'); }],
    ['one more at the end', l => [...l, { deg: 'IV', q: 'MAJ', inv: 0, beats: l.at(-1).beats }], (l, to) => { d.pick(l.length - 1); d.find(to.at(-1), 'add'); }],
    ['one less', l => l.length > 2 && [{ ...l[0], beats: l[0].beats + l[1].beats }, ...l.slice(2)], () => d.out(1)],
    ['two change places', l => l.length > 2 && [l[0], l[2], l[1], ...l.slice(3)], () => d.move(1, 1)],
    ['all of it again', l => l.length < 9 && [...l, ...l.map(c => ({ ...c }))], l => { l.forEach((c, j) => { d.pick(l.length + j - 1); if (c === l[0] || d.same(c, d.c().list[l.length + j - 1]) === false) d.find(c, 'add'); else d.copy(l.length + j - 1); d.long(l.length + j, c.beats); }); }],
  ];
  const sums = {}, add = (name, how, x, good) => { const q = (sums[name] ||= {})[how] ||= { n: 0, motions: 0, keys: 0, t: 0, bad: 0 }; ++q.n; q.motions += x.motions; q.keys += x.keys; q.t += x.t; if (!good) { ++q.bad; (sums.bad ||= []).push(name + ' ' + how + ': ' + text() + '   WANTED ' + want0); } };
  let want0 = '';
  let done = 0, unread = new Map(), seen = new Set();
  for (let n = 0; done < many && n < all.length; ++n) {
    const name = all[(n * 37) % all.length].name, scale = M.band.scaleOfGenre(name); if (!M.SCALES[scale]) continue;
    await C.exec('song.modulate', { key: (n * 5) % 12, scale }, { confirmed: true }); // (the list is spelt in the song's scale)
    const own = M.band.chordLibrary({ ...S(), band: { ...S().band, genre: name } }, 0)[0]?.items.find(x => x.chords?.length > 2 && !seen.has(JSON.stringify(x.chords))); if (!own) continue;
    seen.add(JSON.stringify(own.chords));
    const r = H.read(H.write(own.chords, S(), { bar: 4 }), S(), { bar: 4 }); if (r.error) { unread.set(r.word, name); continue; }
    const want = r.chords.slice(0, 12); if (want.length < 3) continue; ++done;
    want0 = key(want);
    // written from one chord, as a new sequence is
    await put([{ deg: 'I', q: 'MAJ', inv: 0, beats: 4 }]);
    const byHand = await weigh(async () => { want.forEach((t, j) => { if (j === 0) d.find(t, 'set'); else { const p = d.c().list[j - 1]; d.pick(j - 1); if (d.same(t, p) && !t.inv && !p.inv) d.copy(j - 1); else d.find(t, 'add'); d.F.chosen.sel = j; } d.long(j, t.beats); }); })();
    add('the progression', 'by hand', byHand, text() === key(want)); await put([{ deg: 'I', q: 'MAJ', inv: 0, beats: 4 }]);
    const typed = await weigh(() => d.typed(key(want)))(); add('the progression', 'typed', typed, text() === key(want));
    for (const [name, make, by] of THINK) {
      const to = make(want); if (!to) continue;
      await put(want); add(name, 'by hand', await weigh(() => by(want, to))(), text() === key(to));
      await put(want); const a = key(want).split(' '), b = key(to).split(' '); let i = 0, j = 0; while (i < a.length && a[i] === b[i]) ++i; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) ++j;
      add(name, 'typed', await weigh(() => d.typed(key(to), b.slice(i, b.length - j).join(' ').length + (a.length > b.length ? 2 : 1)))(), text() === key(to));
    }
  }
  w(`${done} sessions, a genre each, in all twelve keys. Not read: ${[...unread].slice(0, 12).map(x => x.join(' in ')).join(', ') || 'none'}\n`);
  w('per session'.padEnd(24) + 'by hand: motions  about     typed: presses  keys  about');
  for (const [name, q] of Object.entries(sums)) { if (name === 'bad') continue; const f = (x, k) => (x[k] / x.n).toFixed(1); w(name.padEnd(24) + f(q['by hand'], 'motions').padStart(12) + (f(q['by hand'], 't') + ' s').padStart(10) + f(q.typed, 'motions').padStart(14) + f(q.typed, 'keys').padStart(8) + (f(q.typed, 't') + ' s').padStart(9) + (q['by hand'].bad + q.typed.bad ? `   not right: ${q['by hand'].bad} by hand, ${q.typed.bad} typed` : '')); }
  w(`\nthe chord that was wanted was among those offered ${Math.round(100 * d.near / (d.near + d.far))} times in 100. Not offered, most often: ` + Object.entries(d.missed).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x.join(' ')).join(', ')); if (sums.bad) w(sums.bad.slice(0, 6).join('\n'));
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
