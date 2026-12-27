// A HOUSE TUNE FOR THE VIDEO, AND WHAT IS LACKING IN ITS FILM, read as data: which picture is there at each bar, what follows the
// sound, how long the words stand and what they stand on. The film is read the way the page reads it (S88VideoEngine.filmProject).
'use strict';
const BEATS = 4;
/** the tune: HOUSE as the app writes it, and a filter that opens over each build, as somebody would have drawn it */
async function house(b, seed = 1) {
  const s = JSON.parse(JSON.stringify(await window.S88App.bandMake('HOUSE', seed)));
  s.name = 'NIGHT SHIFT';
  await b.C.run('song.load', { song: s, fresh: true });
  const t = b.M.song.tracks.findIndex(tr => tr.name === 'SYNTH'), l = parts(b.M.song), points = [{ bar: 0, val: .3 }];
  for (const p of l.filter(q => q.kind === 'BUILD')) points.push({ bar: p.at, val: .2 }, { bar: p.at + p.bars, val: .9 });
  const last = l.at(-1); points.push({ bar: last.at, val: .7 }, { bar: last.at + last.bars, val: .2 });
  await b.C.run('auto.add', { track: t, param: 'cutoff', name: 'FILTER', points });
}
/** the parts, by the names that the song gives them: sections in a row that are one part are one */
function parts(s) {
  const out = []; let at = 0;
  s.sections.forEach((sec, i) => {
    const name = (s.scenes.find(x => x.id === sec.scene) || {}).name || '', bars = sec.bars * (sec.repeat || 1), [part, n] = name.split('/'), was = out.at(-1);
    if (was && was.name === part && n && n !== '1') { was.bars += bars; was.to = i; } else out.push({ name: part, kind: (/INTRO|BUILD|DROP|BREAK|OUTRO/.exec(part) || [''])[0], at, bars, from: i, to: i });
    at += bars;
  });
  return out;
}
const length = s => s.sections.reduce((n, x) => n + x.bars * (x.repeat || 1), 0);
/** the film of a page, or of a song @param {any} film */
function read(film) { let at = 0; return film.scenes.map(sc => { const q = { ...sc, at, bars: sc.bars || 4 }; at += q.bars; return q; }); }
const fills = o => ['VSE', 'CLIP', 'PHOTO', 'BOX', 'SOLID'].includes(o.kind) && Math.min(o.start.w * o.start.scale, o.start.h * o.start.scale) >= 9500 && o.start.opacity >= 40;
const seen = (sc, o, beat) => o.visible !== false && !((sc.layers || [])[o.layer] || {}).mute && (o.at || 0) <= beat + 1e-6 && (!o.len || o.at + o.len > beat + 1e-6);
/** what a picture is, so that two can be told apart */
const looks = o => [o.kind, o.clip && o.kind === 'CLIP' ? o.clip + '@' + (o.from || 0) : o.kind === 'PHOTO' ? o.photo : o.kind === 'VSE' ? o.gen : '', o.clipLook, o.tapePrint ? o.tapePrint.length : ''].join(' ');
const behind = (sc, beat) => sc.objects.filter(o => fills(o) && !(o.kind === 'BOX' && o.start.opacity < 90) && seen(sc, o, beat)).reverse().sort((a, b) => a.layer - b.layer)[0]; // (of two on a layer the later one is over the other)
const follows = o => (o.react && o.react !== 'OFF') || (o.patch || []).some(r => r.amount);
const words = o => String(o.text || '').trim().split(/\s+/).filter(Boolean).length;
const light = hex => { const n = parseInt(String(hex).slice(1), 16) || 0, f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
/** what is lacking in the film as a film: [] is a film that goes with its song. secs: how long a beat is */
function lacks(song, film, VE = {}) {
  const l = read(film), out = [], all = length(song), beat = 60 / (song.bpm || 120), end = l.reduce((n, q) => n + q.bars, 0), list = parts(song);
  for (const q of l) for (const o of q.objects.filter(x => x.kind === 'TEXT' && x.text && Math.abs(x.start.y - 50) < 25)) {
    const big = q.objects.find(x => x.kind === 'LYRICS' && x.lyricStyle === 'BIG' && [0, .5, 1].some(k => seen(q, x, (o.at || 0) + k * ((o.len || q.bars * BEATS - (o.at || 0)) - .01)))); if (big) out.push(`“${o.text}” and the sung words stand on each other`);
  }
  if (end < all) out.push(`the film ends at bar ${end} and the song at ${all}`);
  for (const q of l) for (let b = 0; b < q.bars; ++b) if (q.at + b < all && !behind(q, b * BEATS)) { out.push(`bar ${q.at + b + 1} has no picture`); break; }
  for (const [i, q] of list.entries()) {
    const k = l.findIndex(x => Math.abs(x.at - q.at) < 1 / 16);
    if (k < 0) { out.push(`nothing changes where ${q.name} begins, bar ${q.at + 1}`); continue; }
    if (i && k && looks(behind(l[k], 0) || {}) === looks(behind(l[k - 1], l[k - 1].bars * BEATS - .1) || {})) out.push(`${q.name} has the picture of the part before it`);
  }
  const heard = list.filter(q => l.some(x => x.at < q.at + q.bars && x.at + x.bars > q.at && x.objects.some(o => o.visible !== false && follows(o))));
  if (heard.length * 3 < list.length) out.push(`only ${heard.length} of ${list.length} parts follow the sound`);
  for (const q of l) for (const o of q.objects.filter(x => x.kind === 'TEXT' && x.visible !== false && words(x))) {
    const long = (o.len || q.bars * BEATS - (o.at || 0)) - (o.fadeIn || 0) - (o.fadeOut || 0), where = `“${o.text}” at bar ${q.at + 1}`;
    if (long * beat < words(o) / 3) out.push(`${where} is gone in ${(long * beat).toFixed(1)} s`);
    const box = VE.textBox?.(o, film.shape);
    for (const p of [o.start, o.end]) {
      const px = 28 * p.scale / 100, w = box ? box.w : px * .72 * o.text.length / 384 * 100, h = box ? box.h : px / 216 * 100;
      if (p.x - w / 2 < 4.9 || p.x + w / 2 > 95.1 || p.y - h / 2 < 4.9 || p.y + h / 2 > 95.1) { out.push(`${where} leaves the picture`); break; }
    }
    const ground = behind(q, o.at || 0), on = window.S88App.filmStock?.lightOf(q, ground) ?? null;
    if (on != null) { const a = light(o.color), [hi, lo] = a > on ? [a, on] : [on, a], r = (hi + .05) / (lo + .05); if (r < 3 && !o.plate) out.push(`${where} cannot be read on its picture (${r.toFixed(1)} to 1)`); }
  }
  // (words stand one at a time, whatever their letters, and not over a picture with words of its own)
  const Stock = window.S88App.filmStock, spans = (q, o) => [o.at || 0, o.len ? (o.at || 0) + o.len : q.bars * BEATS], meet = (a, b) => a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6, talks = o => o.visible !== false && (o.kind === 'LYRICS' || (o.kind === 'TEXT' && !!words(o)));
  for (const q of l) {
    const said = q.objects.filter(talks), where = ` at bar ${q.at + 1}`;
    if (said.some((o, i) => said.slice(i + 1).some(x => meet(spans(q, o), spans(q, x))))) out.push('two sets of words at once' + where);
    const own = q.objects.find(o => o.visible !== false && fills(o) && Stock.written(Stock.key(o)) && said.some(x => meet(spans(q, o), spans(q, x)))); if (own) out.push(`words over ${Stock.key(own)}, which has words of its own,` + where);
  }
  // (no picture stands longer than two bars or five seconds and a bit, and the last bar has one)
  let was = '', since = 0;
  for (let b = 0; b < all * BEATS; ++b) {
    const q = l.find(x => b < (x.at + x.bars) * BEATS), sc = q || l.at(-1), o = q && behind(sc, b - sc.at * BEATS), now = o && /^(shot|half)\d/.test(o.id) ? looks(o) + o.color : ''; // (what a hand put there stands as long as the hand likes)
    if (now !== was) { was = now; since = b; } else if (now && (b - since) === Math.ceil(Math.max(BEATS * 2, 5.4 / beat))) out.push(`one picture for longer than ${((b - since) * beat).toFixed(1)} s from bar ${since / BEATS + 1}`);
  }
  if (l.at(-1)?.objects.some(o => o.visible !== false && o.kind === 'BOX' && o.end.opacity > 90 && fills({ ...o, start: o.end }) && light(o.color) < .02 && spans(l.at(-1), o)[1] >= l.at(-1).bars * BEATS)) out.push('it is black before the music ends');
  for (const q of l) {
    const flashes = q.objects.filter(o => o.kind === 'BOX' && fills(o) && light(o.color) > .5 && o.visible !== false).map(o => q.at * BEATS + (o.at || 0)).sort((a, b) => a - b);
    if (flashes.some((x, i) => i > 2 && (x - flashes[i - 3]) * beat < 1)) out.push(`it flashes more than three times a second at bar ${q.at + 1}`);
  }
  return out;
}
/** the drop hits: something happens on its first beat, and the break is calm */
function moves(song, film) {
  const l = read(film), out = [], list = parts(song), of = kind => list.filter(q => q.kind === kind), within = q => l.filter(x => x.at >= q.at - 1e-6 && x.at < q.at + q.bars - 1e-6), things = q => within(q).flatMap(x => x.objects.filter(o => o.visible !== false));
  const kick = o => (o.patch || []).some(r => r.amount && /DRUM|KICK/.test(song.tracks[r.track]?.name || '') && (r.pad == null || /KICK/.test(song.tracks[r.track].kit?.[r.pad]?.name || song.tracks[r.track].pads?.[r.pad]?.name || 'KICK')));
  if (!list.some(q => things(q).some(kick))) out.push('nothing pulses with the kick');
  if (!list.some(q => things(q).some(o => (o.patch || []).some(r => r.signal === 'LINE' && r.amount)))) out.push('nothing opens with the filter');
  for (const q of of('DROP')) {
    const x = within(q)[0]; if (!x) { out.push(`${q.name} has no picture of its own`); continue; }
    const hit = (x.trans?.mode === 'CUT' || x.trans?.beats <= 1) && x.objects.some(o => o.visible !== false && (o.at || 0) < .3 && ((o.len > 0 && o.len <= 2) || follows(o)));
    if (!hit) out.push(`${q.name} does not hit`);
  }
  for (const q of of('BREAK')) if (things(q).some(o => (o.patch || []).some(r => Math.abs(r.amount) > 12 && r.signal !== 'LINE') || (o.react && o.react !== 'OFF'))) out.push(`${q.name} is not calm`);
  return out;
}
module.exports = { house, parts, read, lacks, moves, looks, behind, length, follows };
