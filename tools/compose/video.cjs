// A FILM FOR A HOUSE TUNE, REHEARSED: a picture for each part, what moves with the music, words at both ends, two changes of mind,
// and last a cut of thirty seconds for a phone. The checks read the film as data (video-desk.cjs), whoever made it.
//   node tools/compose/video.cjs            JOB=moves LOG=1 for one of them, motion by motion       --held: the one kept for the end
'use strict';
const { rehearse } = require('./jobs.cjs'), D = require('./video-desk.cjs');
const film = p => p.W.S88Video.project(), all = p => p.g.root.querySelectorAll('button');
/** a button by what it says */
const say = (p, words) => { const e = all(p).find(b => b.textContent.trim() === words); if (!e) throw Error(`no “${words}”`); return p.press(e); };
const open = async p => { if (p.view().startsWith('video')) return; await p.press('song'); await p.choose('Video'); for (let i = 0; i < 12; ++i) await p.idle(4); };
const starts = (p, kind) => D.parts(p.S()).filter(q => q.kind === kind).map(q => q.from);
const lines = song => [song.name, 'SEE YOU TOMORROW'];
/** the words are in the film, at its start and at its end */
function wordsAt(song, f) {
  const l = D.read(f), has = (q, t) => q.objects.some(o => o.kind === 'TEXT' && o.visible !== false && o.text.toUpperCase().includes(t)), [a, z] = lines(song), out = [], end = D.length(song);
  if (!l.some(q => q.at < 8 && has(q, a))) out.push('the title is not at the start');
  if (!l.some(q => q.at + q.bars > end - 8 && has(q, z))) out.push('its words are not at the end');
  return out;
}
const A = p => p.W.S88App.film, pictures = (p, n) => JSON.stringify(film(p).scenes.slice(0, n).map(q => D.looks(D.behind(q, 0) || {})));
const JOBS = [
  { id: 'film', song: D.house, asks: 'A house tune gets a film from start to end that goes with it: a picture for each part, a change where the music changes, cuts on the bar',
    way: [['the video', open]],
    lacks: (s, was, p) => D.lacks(s, film(p), p.W.S88VideoEngine) },
  { id: 'moves', song: D.house, asks: 'It moves with the music: something pulses with the kick, something opens with the filter, the drops hit, the break is calm',
    way: [['the video', open]],
    lacks: (s, was, p) => [...D.moves(s, film(p)), ...D.lacks(s, film(p), p.W.S88VideoEngine)] },
  { id: 'words', song: D.house, asks: 'The title at the start and words at the end, readable, inside the picture',
    way: [['the video', open], ['the words at the end', async p => { await p.press('v.end'); await p.type(lines(p.S())[1]); }]],
    lacks: (s, was, p) => [...wordsAt(s, film(p)), ...D.lacks(s, film(p), p.W.S88VideoEngine)] },
  { id: 'mind', song: D.house, asks: 'Another look for the whole film in one go, and then the song gets eight more bars before the drop: the film follows',
    way: [['the video', async p => { await open(p); p.looked = pictures(p); }], ['another look', p => p.select('v.look', /Machines/)],
      ['eight more bars before the drop', async p => { const k = starts(p, 'DROP')[0]; await p.C.run('section.copy', { k: k - 2 }); await p.C.run('section.copy', { k: k - 1 }); await p.idle(); }]],
    lacks: (s, was, p) => [p.looked === pictures(p, was.sections.length) && 'the look is the same', D.length(s) !== D.length(was) + 8 && 'the song has not grown', ...D.lacks(s, film(p), p.W.S88VideoEngine)] },
  { id: 'own', song: D.house, asks: 'The second drop has a picture that the person chose, found by saying what is in it. It jumps with the kick, and it is still there when the film gets another look',
    way: [['the video', open], ['the second drop', p => p.press('vid.sc' + starts(p, 'DROP')[1])],
      ['a picture, by its words', async p => { await p.press('vid.find'); await p.type('something with a turning planet'); await p.press(p.g.root.querySelectorAll('[data-k]').find(b => /^vid\.pic/.test(b.dataset.k))); }],
      ['it jumps with the kick', p => p.select('v.moves', /The kick/)], ['another look', p => p.select('v.look', /Machines/)]],
    lacks: (s, was, p) => { const sc = film(p).scenes[starts(p, 'DROP')[1]], o = sc.objects.find(q => /earth|GLOBE|planet/i.test([q.photo, q.gen, q.solid].join())); return [!o && 'the picture is not there', o && !(o.patch || []).some(r => r.pad != null) && 'it does not move with the kick', A(p).fits(s).look.id === (s.film || {}).look && 'the look is the same', ...D.lacks(s, film(p), p.W.S88VideoEngine)]; } },
  { id: 'phone', held: true, song: D.house, asks: 'From nothing to a film of thirty seconds of the tune for a phone, upright, the drop in the middle',
    way: [['Export', async p => { await p.press('song'); await p.choose('Export…'); await p.idle(20); }], ['the video', p => p.press('ex-video')], ['upright', p => say(p, 'Upright')], ['thirty seconds round the drop', async p => { await p.press('ex30'); p.G.X.videoMods(); for (let i = 0; i < 12; ++i) await p.idle(4); }]],
    lacks: (s, was, p) => {
      const n = k => +p.g.root.querySelectorAll('[data-k]').find(e => e.dataset.k === k)?.value, from = n('exfrom') - 1, to = n('exto'), bar = 240 / s.bpm, drop = D.parts(s).find(q => q.kind === 'DROP').at, long = (to - from) * bar;
      const f = A(p).cut(s, JSON.parse(JSON.stringify(film(p))), from, to), l = D.read(f), text = (q, a, z) => q.objects.filter(o => o.kind === 'TEXT' && o.text && q.at * 4 + (o.at || 0) >= a * 4 - 1e-6 && q.at * 4 + (o.at || 0) < z * 4);
      return [f.shape !== 'TALL' && 'it is not upright', !(long > 25 && long < 33) && `it is ${long.toFixed(1)} s long`, Math.abs((drop - from) / (to - from) - .5) > .1 && 'the drop is not in the middle',
        !l.some(q => text(q, from, from + 2).length) && 'it has no title at its start', !l.some(q => text(q, to - 5, to).length) && 'it has no words at its end', p.g.root.querySelectorAll('[data-k]').find(e => e.dataset.k === 'exgo' && !e.disabled) == null && 'it cannot be exported', ...D.lacks(s, f, p.W.S88VideoEngine)];
    } },
];
module.exports = { JOBS };
if (require.main === module) rehearse(JOBS).then(() => process.exit(), e => { process.stdout.write(e.stack + '\n'); process.exit(1); });
