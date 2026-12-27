// A GUEST CUTS A FILM TO THE HOUSE TUNE: the sheet that is all they are told, written from the graph, and their steps played. What came
// of it is the film as data, and what is still lacking in it (video-desk.cjs).
//   node tools/compose/video-guest.cjs --sheet        node tools/compose/video-guest.cjs STEPS.json
'use strict';
const { page } = require('./page.cjs'), { guests } = require('./guests.cjs'), D = require('./video-desk.cjs');
const ids = Object.keys(require('../../ui/spl/commands.json')).filter(id => /^film\./.test(id) && !/^film\.(load|link|dup|move|add|remove)$/.test(id));
const film = b => b.W.S88VideoEngine.filmProject(b.song()) || { scenes: [] };
const said = o => [o.id, o.kind, o.kind === 'TEXT' ? `“${o.text}” ${o.font} ${o.color}` : D.looks(o).split(' ').slice(1).join(' ').trim(), `layer ${o.layer}`, o.at || o.len ? `beat ${o.at || 0}${o.len ? ' for ' + o.len : ''}` : '', o.react && o.react !== 'OFF' ? 'reacts ' + o.react : '', o.rate && o.rate !== 1 ? 'speed ' + o.rate : '', o.rev ? 'backwards' : '', o.grade ? 'colour ' + Object.entries(o.grade).map(q => q.join(' ')).join(' ') : '', (o.fx || []).map((x, i) => `effect ${i} ${x.type} ${x.amount}${x.drive && x.drive !== 'HELD' ? ' by ' + x.drive : ''}`).join(' '), (o.patch || []).map(r => `${r.signal} of ${r.lane || 't=' + r.track + (r.pad == null ? '' : ' pad ' + r.pad)} on ${r.port} ${r.amount}`).join(', ')].filter(Boolean).join(', ');
guests({
  ids: [...ids, 'section.copy', 'section.bars', 'edit.undo'], skip: ['from'],
  async begin() { const p = await page({ song: D.house }); return Object.assign(p, { song: () => p.S() }); },
  intro(b) {
    const s = b.song(), M = window.S88, E = b.W.S88VideoEngine; let at = 0;
    return [`The song: ${s.name}, house, ${s.bpm} bpm, ${D.length(s)} bars of four beats. Its film has a scene for each section, i, from 0:`,
      ...s.sections.map((x, i) => { const a = at; at += x.bars * (x.repeat || 1); return `  i=${i} ${s.scenes.find(q => q.id === x.scene).name}, bar ${a + 1} to ${at}`; }),
      `Tracks, t: ${s.tracks.map((t, i) => i + ' ' + t.name).join(', ')}. Pads of the drums: ${s.tracks[0].kit.map((q, i) => i + ' ' + q.name).slice(0, 8).join(', ')}.`,
      `Lines over the song: ${(s.automation || []).map(l => `${l.id} ${l.name} of t=${l.target.track}`).join(', ')}, open towards the end of each build.`,
      `A thing: { kind, name, layer (0 front to 3 back), at and len in beats (len 0: to the end), color, start and end: { x, y, w, h (percent of the picture), scale, rot, opacity }, fadeIn, fadeOut (beats), react: ${E.REACT_MODES.join(' ')},`,
      `  patch: [{ track, signal: ${Object.keys(b.W.S88NewSchool.signals).join(' ')}, port: ${Object.keys(b.W.S88NewSchool.ports).join(' ')}, amount: -100 to 100, pad (one drum alone), lane (for LINE: a line over the song, by its id) }] }`,
      `The looks a film can have: ${window.S88App.film.LOOKS.map(l => `${l.id} (${l.why})`).join(', ')}.`,
      'The song has a film already, worked out from it. What is in each scene, by id:',
      ...D.read(film(b)).map((q, i) => `  i=${i} ${q.why}. ${q.objects.map(said).join(' | ')}`),
      'What you change stays when the film gets another look or the song gets longer. film.reset takes it back. Leave what is good as it is.',
      `Kinds: ${E.OBJ_KINDS.map(k => k.id).join(' ')}. TEXT has text, font (${E.FONT_MODES.join(' ')}) and look (${E.LOOK_MODES.join(' ')}). VSE has gen (${E.VSE_GENS.join(' ')}). CLIP has clip and clipLook (${E.CLIP_LOOKS.join(' ')}). PHOTO has photo.`,
      `Clips: ${E.BUILTIN_CLIPS.map(c => c.file).join(' ')}`, `Photos: ${require('../../ui/photos/index.json').map(q => q.file).join(' ')}`,
      `Changes, for film.change mode: ${E.TRANS_MODES.map(t => t.id || t).slice(0, 26).join(', ')}`, '', 'Commands:'].join('\n');
  },
  did(b, was) {
    const s = b.song(), now = D.read(film(b)).map((q, i) => ({ key: s.sections[i].id || '', name: q.name, bars: q.bars, l: new Map(q.objects.map(o => [o.id, said(o)])) })); now.shape = film(b).shape || 'WIDE'; if (!was) return now;
    const out = was.shape === now.shape ? [] : [`the whole film is now ${now.shape}: every scene and its words are set out again`], more = now.length - was.length; let from = 0; while (from < was.length && now[from]?.name === was[from].name) ++from;
    if (more) out.push(more > 0 ? `scenes put in: i=${from}${more > 1 ? ' to ' + (from + more - 1) : ''}; what was i=${from} and after is now ${more} later` : `scenes taken out from i=${from}`);
    now.forEach((q, i) => { const w = was[more && i >= from + Math.max(0, more) ? i - more : i]; if (!w || (more > 0 && i >= from && i < from + more)) return;
      const d = [q.bars !== w.bars && `${w.bars} bars, now ${q.bars}`, ...[...new Set([...w.l.keys(), ...q.l.keys()])].map(id => { const x = w.l.get(id), y = q.l.get(id); return x === y ? '' : !y ? id + ' gone' : !x ? 'new ' + y : `${x}  ->  ${y}`; })].filter(Boolean); if (d.length) out.push(`i=${i}: ${d.slice(0, 3).join(' | ')}${d.length > 3 ? ' | and ' + (d.length - 3) + ' more' : ''}`); });
    return out.length > 6 ? [...out.slice(0, 5), `and ${out.length - 5} more scenes`] : out;
  },
  end(b) {
    const f = film(b), s = b.song(), out = D.read(f).map((q, i) => `i=${i} ${q.name}, bar ${q.at + 1}, ${q.bars} bars, in by ${q.trans.mode}: ${q.objects.map(said).join(' | ')}`);
    return [...out, '', 'STILL LACKING', ...D.lacks(s, f, b.W.S88VideoEngine), ...D.moves(s, f)];
  },
});
