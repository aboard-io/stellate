// STELLATE 88 core: THE FILM THAT A SONG HAS BY ITSELF. It is worked out from the song, by the rules in this file, each time that it is
// looked at, and never kept: so a part that gets longer, or a new one, has its pictures at once. What a hand has changed in a scene is
// kept with its section (sections.*.picture: { mine }), and stands over what is worked out, whatever look the film has next.
//   A.film.parts(song)     what the song is made of: [{ kind, name, from, to, at, bars, nth, of }], a part of many sections as one
//   A.film.made(song)      a scene for each section: { name, bars, bg, color, trans, objects, why }
//   A.film.over(made, picture), A.film.mine(made, scene, was)   a scene with the hand's changes over it, and what those changes are
//   A.film.piece(song, secs), A.film.cut(song, film, from, to)   the bars of a short piece round the first drop, and the film cut to it
// The rules, part by part:
//   INTRO  quiet pictures, each fading into the next, with the song's name on them. The sound is a thin line.
//   BUILD  cuts that come faster to its end, and a window that opens as the song's filter opens. No filter: it opens by itself.
//   PEAK   (a drop, a chorus) begins with a cut and one flash. A picture for each bar, and each jumps with the kick.
//          A part of many sections goes from whole pictures to halves, a ring, and a mirror.
//          The last one of a song jumps harder than those before it.
//   BREAK  pictures that fade into one another, slowly nearer, and nothing jumps.
//   VERSE  a picture for two bars, and the sound as low bars.
//   OUTRO  the pictures of the beginning, further away. The last part of a song comes in with a cut and a flash, and the last words land on it. The picture stays until the last sound.
// A picture lasts a second at least, and five at most. Pictures that follow one another in a part share a subject or a shape (Stock.kin). A clip goes round with the bars.
// The words last three words a second at least, and have a shade under them where a picture that they stand on is light. They stand one at a time: the song's name,
// then the sung words, then the last words. Nothing is written over a picture that has words of its own.
(function () {
'use strict';
const A = /** @type {any} */ (window.S88App), O = window.S88Ops, Names = window.S88Names, Stock = A.filmStock;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const list = (/** @type {string} */ s) => s.split(' ');

/** THE LOOKS: what each part is given, best first; two colours; the letters; and which songs it is for */
const LOOKS = [
  { id: 'CITY', name: 'The city at night', why: 'lights, streets and cars', for: /HOUSE|GARAGE|UK|R&B|DRILL|TRAP|NEO|DEEP/, bpm: [100, 135], pal: ['#ff4f9a', '#38d0ff'], bg: '#07060f', font: 'WIDE', look: 'SOLID', treat: 'DUOTONE',
    calm: list('p.city-at-night c.citynight p.golden-gate-bridge c.f-rain'), build: list('c.f-road p.rush-hour-traffic c.citydrive p.city-skyline'),
    peak: list('c.citydrive c.dancer c.f-road c.tvad p.rush-hour-traffic c.citynight c.splash p.city-at-night'), rest: list('c.f-rain p.golden-gate-bridge c.citynight'), verse: list('c.citydrive p.city-skyline c.citynight p.rush-hour-traffic') },
  { id: 'MACHINE', name: 'Machines', why: 'wheels, clocks and keys', for: /TECHNO|INDUSTRIAL|MINIMAL|ELECTRO|EBM|HARD/, bpm: [120, 150], pal: ['#ff6a2b', '#e8e2d2'], bg: '#0a0908', font: 'STENCIL', look: 'SOLID', treat: 'DUOTONE',
    calm: list('c.balance p.keyboard c.f-clock'), build: list('c.gears c.balance c.f-countdown p.keyboard'),
    peak: list('c.f-clock c.gears c.f-countdown c.balance p.keyboard g.GRID g.TUNNEL p.desk-computer'), rest: list('c.balance p.office-cubicle c.f-clock'), verse: list('c.gears c.balance c.phone p.office-cubicle') },
  { id: 'REEL', name: 'Old films', why: 'faces and streets from old reels', for: /FUNK|SOUL|JAZZ|SWING|BEBOP|DISCO|MOTOWN|GOSPEL|RAG|BIG BAND|BLUES|BOOGIE|DOO/, bpm: [60, 140], pal: ['#ffb347', '#f4e6c8'], bg: '#0d0a07', font: 'SERIF', look: 'SHADOW', treat: 'RAW', grade: { warm: 24, contrast: 14, fade: 10, grain: 34 },
    calm: list('c.marketst c.cat c.singalong'), build: list('c.f-countdown c.marketst c.phone c.devils'),
    peak: list('c.dancer c.devils c.bert c.tvad c.splash c.phone c.marketst c.sedan'), rest: list('c.cat c.singalong c.sedan'), verse: list('c.devils c.phone c.marketst c.bert') },
  { id: 'ROAD', name: 'The open road', why: 'cars, bridges and a long way to go', for: /COUNTRY|ROCK|SURF|AMERICANA|INDIE|PUNK|GRUNGE|METAL/, bpm: [80, 180], pal: ['#ff9a3c', '#8fd3ff'], bg: '#0b0d12', font: 'SANS', look: 'SHADOW', treat: 'RAW', grade: { warm: 18, contrast: 12, grain: 18 },
    calm: list('c.sedan p.golden-gate-bridge p.ocean-sunset'), build: list('c.openroad p.cars-on-road c.goldengate c.f-road'),
    peak: list('c.splash c.openroad c.citydrive p.mountain-train c.f-road c.sedan p.jumbo-jet c.goldengate'), rest: list('p.sand-dunes p.ocean-sunset p.mountain-lake'), verse: list('c.openroad p.mountain-train c.goldengate p.cars-on-road') },
  { id: 'WILD', name: 'Land and sea', why: 'water, light and animals', for: /REGGAE|DUB|SAMBA|BOSSA|FOLK|WALTZ|LATIN|SALSA|CUMBIA|AFRO|HIGHLIFE|CELTIC|FLAMENCO|SKA|CALYPSO/, bpm: [60, 130], pal: ['#ffd166', '#5fe3c0'], bg: '#06100f', font: 'ROUND', look: 'SHADOW', treat: 'RAW', grade: { colour: 14, contrast: 6 },
    calm: list('p.ocean-sunset p.forest-trail p.the-moon'), build: list('p.sand-dunes p.ship-at-sea c.f-fire p.mountain-lake'),
    peak: list('p.dolphin p.sunflowers c.f-pool p.tropical-beach p.white-horse c.f-fire p.bald-eagle p.fruit'), rest: list('p.forest-trail c.f-pool p.ocean-sunset'), verse: list('p.tropical-beach p.white-horse c.f-pool p.ship-at-sea') },
  { id: 'SPACE', name: 'Out in space', why: 'stars, the moon and a rocket', for: /TRANCE|AMBIENT|DRONE|SYNTHWAVE|SPACE|CHILL|DOWNTEMPO|PSY|PROG|NEW AGE|BERLIN/, bpm: [60, 145], pal: ['#9d8cff', '#7ff0ff'], bg: '#04040c', font: 'TECH', look: 'NEON', treat: 'RAW', grade: { contrast: 10, hue: 4 },
    calm: list('p.galaxy p.the-moon p.earth-from-space'), build: list('g.STARS p.astronaut g.TUNNEL p.earth-from-space'),
    peak: list('g.TUNNEL p.shuttle-launch g.LASER p.astronaut g.GRID p.earth-from-space g.STARS p.galaxy'), rest: list('p.astronaut p.the-moon p.galaxy'), verse: list('p.earth-from-space g.STARS p.astronaut g.GLOBE') },
  { id: 'LIGHT', name: 'Light and lines', why: 'patterns that move, and nothing else', for: /ACID|RAVE|DRUM|JUNGLE|BASS|CHIP|BREAK|DUBSTEP|HARDCORE|IDM|GLITCH|GABBER/, bpm: [125, 200], pal: ['#b6ff3c', '#ff3ca6'], bg: '#050508', font: 'WIDE', look: 'NEON', treat: 'RAW',
    calm: list('g.STARS g.GLOBE g.CYCLE'), build: list('g.GRID g.LASER g.CUBE g.SWOOP'),
    peak: list('g.TUNNEL g.LASER g.CUBE g.PLASMA g.GRID g.SWOOP g.FLARE g.NOISE'), rest: list('g.CYCLE g.GLOBE g.STARS'), verse: list('g.GRID g.SWOOP g.GLOBE g.FLARE') },
  { id: 'TAPE', name: 'Late night television', why: 'a channel nobody turned off', for: /HIP|RAP|LO-?FI|POP|VAPOR|CITY|NEW JACK|MIAMI|FREESTYLE|HYPER/, bpm: [70, 130], pal: ['#ffe14d', '#59e0ff'], bg: '#08080e', font: 'TECH', look: 'SHADOW', treat: 'VHS',
    calm: list('c.f-ident c.f-rain p.city-at-night'), build: list('c.f-countdown c.f-weather c.f-flag c.phone'),
    peak: list('c.tvad c.f-ident c.dancer c.devils c.f-weather c.bert c.splash c.f-flag'), rest: list('c.f-weather c.f-pool c.f-rain'), verse: list('c.phone c.devils c.f-weather c.cat') },
];
const lookOf = (/** @type {string} */ id) => LOOKS.find(q => q.id === id);

// ======================================================================= what the song is
const KIND = [[/INTRO|START|COUNT/, 'INTRO'], [/BUILD|RISE|PRE|LIFT/, 'BUILD'], [/DROP|CHORUS|PEAK|HOOK|REFRAIN|SHOUT/, 'PEAK'], [/BREAK|BRIDGE|MIDDLE|REST|INTERLUDE/, 'BREAK'], [/OUTRO|END|CODA|TAG|LAST$/, 'OUTRO']];
const kindOf = (/** @type {string} */ name) => /** @type {string} */ ((KIND.find(([re]) => /** @type {RegExp} */ (re).test(name)) || [])[1] || '');
/** @param {any} s */
function parts(s) {
  const named = s.sections.map((/** @type {any} */ x) => String(s.scenes.find((/** @type {any} */ q) => q.id === x.scene)?.name || '').toUpperCase());
  // (names that say nothing, A or SCENE 3, are read from what plays in them)
  const heard = named.some((/** @type {string} */ n) => !n || Names.generic(n)) ? Names.roles(s).sec : [];
  /** @type {any[]} */ const out = []; let at = 0;
  s.sections.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
    const [name, n] = named[i].split('/'), bars = Math.max(1, x.bars || 4) * (x.repeat || 1), last = out.at(-1), known = name && !Names.generic(name) ? name : String(heard[i] || name);
    if (last && last.name === name && +n > 1) { last.to = i; last.bars += bars; } else out.push({ name, kind: kindOf(known) || 'VERSE', from: i, to: i, at, bars });
    at += bars;
  });
  for (const p of out) { const same = out.filter(q => q.kind === p.kind); p.nth = same.indexOf(p); p.of = same.length; }
  return out;
}
const genreOf = (/** @type {any} */ s) => String(s.band?.form?.find((/** @type {any} */ f) => f?.genre)?.genre || s.console?.name || '').toUpperCase();
/** the look that goes with a song, and why @param {any} s */
function fits(s) {
  const genre = genreOf(s), said = genre && LOOKS.find(q => q.for.test(genre));
  if (said) return { look: said, why: 'it is ' + (/^[A-Z&\- ]{2,16}$/.test(genre) ? genre.toLowerCase() : 'that kind of song') };
  const bpm = s.bpm || 120, minor = /MIN|DORIAN|PHRY|LOCR|AEOL/.test(String(s.scale)), id = bpm < 90 ? minor ? 'SPACE' : 'WILD' : bpm < 118 ? minor ? 'TAPE' : 'ROAD' : bpm < 140 ? minor ? 'CITY' : 'REEL' : 'LIGHT';
  return { look: /** @type {any} */ (lookOf(id)), why: `it is ${bpm < 90 ? 'slow' : bpm < 118 ? 'steady' : bpm < 140 ? 'quick' : 'very fast'} and ${minor ? 'minor' : 'major'}` };
}
/** what makes the picture jump: the kick, or the lowest sound when nothing drums @param {any} s */
function kickOf(s) {
  const pads = s.tracks.flatMap((/** @type {any} */ tr, /** @type {number} */ track) => tr.mode !== 3 ? [] : [(tr.kit || []).findIndex((/** @type {any} */ p) => /KICK|BASS DR|\bBD\b|\b808\b/i.test(p?.name || ''))].filter(pad => pad >= 0).map(pad => ({ track, pad, signal: 'FALL' })));
  const plays = (/** @type {any} */ r) => s.tracks[r.track].patterns.some((/** @type {any} */ p) => p.notes.some((/** @type {any} */ n) => n.n === r.pad));
  if (pads.some(plays)) return pads.find(plays);
  const bass = s.tracks.findIndex((/** @type {any} */ tr) => /BASS|KICK|DRUM/i.test(tr.name) && tr.mode !== 4);
  return bass >= 0 ? { track: bass, signal: 'FALL' } : { track: 0, signal: 'LFO' };
}
/** the line of the song that opens most between two bars, or null @param {any} s @param {number} from @param {number} to */
function opens(s, from, to) {
  const at = (/** @type {any} */ l, /** @type {number} */ bar) => { let v = l.points[0].val, was = l.points[0]; for (const p of l.points) { if (p.bar <= bar) { v = p.val; was = p; } else { v = was.bar <= bar ? was.val + (p.val - was.val) * (bar - was.bar) / Math.max(1e-6, p.bar - was.bar) : p.val; break; } } return v; };
  const l = (s.automation || []).filter((/** @type {any} */ q) => q.on !== 0 && q.points?.length > 1).map((/** @type {any} */ q) => ({ q, up: at(q, to - .01) - at(q, from) + (q.target?.param === 'cutoff' ? .1 : 0) })).sort((/** @type {any} */ a, /** @type {any} */ b) => b.up - a.up)[0];
  return l && l.up > .25 ? l.q : null;
}
const sung = (/** @type {any} */ s, /** @type {number} */ i) => { const sc = s.scenes.find((/** @type {any} */ q) => q.id === s.sections[i].scene); return s.tracks.some((/** @type {any} */ tr, /** @type {number} */ t) => (tr.patterns[sc?.pats?.[t]]?.notes || []).some((/** @type {any} */ n) => /\p{L}/u.test(String(n.w || '')))); };

// ======================================================================= the things of a scene
const pose = (/** @type {any} */ o) => ({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, rx: 18, ry: 0, opacity: 100, ...o });
const moves = (/** @type {any} */ a, /** @type {any} */ z) => ({ start: pose(a), end: pose({ ...a, ...z }) });
const THING = { visible: true, blend: 'NORMAL', react: 'OFF', ease: 'LINEAR' };
/** beats a picture may last at least: a second, in whole beats that a bar has */
const shortest = (/** @type {number} */ bpm) => bpm > 60 ? bpm > 120 ? 4 : 2 : 1;
/** three words a second, and a little to find them */
const wordsLast = (/** @type {string} */ text, /** @type {number} */ bpm) => Math.ceil((text.split(/\s+/).length / 3 + 1.2) * bpm / 60);

/** the words of a film in the letters of its look */
const wordsOf = (/** @type {any} */ L, /** @type {boolean} */ tall, /** @type {string} */ id, /** @type {string} */ text) => ({ ...THING, id, kind: 'TEXT', name: id === 'title' ? 'The title' : 'The last words', text, layer: 0, font: L.font, look: L.look, color: '#ffffff', size: tall ? 44 : 60, fadeIn: 1, fadeOut: 1, ...moves({ w: 84, h: tall ? 34 : 44 }, { scale: 104 }) });
const shade = (/** @type {number} */ opacity) => ({ ...THING, id: 'shade', kind: 'BOX', name: 'Shade', layer: 2, style: 'FILL', color: '#05060a', at: 0, len: 0, ...moves({ opacity }, {}) });
const flash = (/** @type {number} */ at, /** @type {number} */ opacity) => ({ ...THING, id: 'flash', kind: 'BOX', name: 'Flash', layer: 0, style: 'FILL', color: '#ffffff', at, len: 1, ease: 'EASE OUT', ...moves({ opacity }, { opacity: 0 }) });
/** the last words land: large for a beat, and then they stand */
const lands = (/** @type {number} */ beats) => ({ fadeIn: 0, fadeOut: 0, keys: [{ at: 0, scale: 122, ease: 'EASE OUT' }, { at: 1, scale: 100 }, { at: Math.max(2, beats), scale: 104 }] });
/** how dark the shade must be for words on these pictures, 0: they need none @param {any} scene @param {any[]} l */
const darkFor = (scene, l) => { const reads = (/** @type {number} */ o) => l.every(x => { const g = Stock.lightOf({ ...scene, objects: o ? [{ ...shade(o), layer: -1 }] : [] }, x); return g == null || 1.05 / (g + .05) >= 5; }); return [0, 48, 60, 72].find(reads) ?? 80; };
/** what the film says at its start and at its end */
const saysOf = (/** @type {any} */ s) => { const film = s.film || {}, title = film.title != null ? String(film.title) : /^(UNTITLED|NEW SONG|SONG)?$/i.test(String(s.name || '').trim()) ? '' : String(s.name); return { title, end: film.end != null ? String(film.end) : title }; };

/** which of a look's pictures each kind of part is given */
const ROLE = /** @type {Record<string, string>} */ ({ INTRO: 'calm', BUILD: 'build', PEAK: 'peak', BREAK: 'rest', VERSE: 'verse', OUTRO: 'calm' });
/** the whole film @param {any} s @returns {any[]} */
function make(s) {
  const film = s.film || {}, chosen = lookOf(film.look), { look: L } = chosen ? { look: chosen } : fits(s), seed = film.seed || 0, tall = film.shape === 'TALL', bpm = s.bpm || 120, all = parts(s), kick = kickOf(s), out = /** @type {any[]} */ ([]);
  const { title, end } = saysOf(s);
  // (a quiet picture lasts two bars, one where that is more than five seconds, four where it is less than three)
  const still = [16, 8, 4].find(b => b * 60 / bpm <= 5.2) || 4;
  const least = shortest(bpm), drums = kick.signal !== 'LFO';
  /** the picture of a role: the next one each time the role comes, begun elsewhere by the seed, never one of the last two, and one that goes with the picture before it (by). read: words stand on it */
  const pools = /** @type {Record<string, string[]>} */ ({ calm: L.calm, build: L.build, peak: L.peak, rest: L.rest, verse: [...new Set([...L.verse, ...L.build, ...L.calm])] });
  const used = /** @type {Record<string, number>} */ ({}), last = /** @type {string[]} */ ([]);
  const next = (/** @type {string} */ role, by = '', read = false) => {
    const from = (used[role] ?? seed * 3 - 1) + 1, l = pools[role].map((_, i, all) => ({ i: from + i, k: all[(from + i) % all.length] })).filter(q => !read || !Stock.written(q.k));
    const of = (/** @type {{ k: string }} */ q) => { const ago = last.length - 1 - last.lastIndexOf(q.k), had = last.includes(q.k); return (had && ago < 1 ? -9 : had && ago < 2 ? -4 : had && ago < 3 ? 0 : 2) - (q.k === coming ? 6 : 0) - (q.k === by ? 9 : 0) + (by && Stock.kin(by, q.k) ? 3 : 0); };
    const q = l.sort((a, b) => of(b) - of(a) || a.i - b.i)[0]; used[role] = q.i; last.push(q.k); return q.k;
  };
  let coming = ''; // (the picture that the next part begins with: this one keeps away from it)
  let shown = /** @type {Record<string, number>} */ ({}), again = 0;
  const picture = (/** @type {string} */ key, /** @type {any} */ o) => {
    // (in a look of two colours a photo has its own colours where the song is quiet, so that the loud parts are another place)
    const t = Stock.thing(key), clip = t.kind === 'CLIP', gen = t.kind === 'VSE', two = L.treat === 'DUOTONE', look = clip || (two && !o.slow) ? L.treat : 'RAW';
    if (clip) shown[t.clip] = (shown[t.clip] ?? again - 1) + 1; // (a clip that comes again goes on, and does not begin again)
    return { ...THING, ...t, name: key.slice(2).replace(/^f-/, '').replace(/-/g, ' '), layer: 3, at: 0, len: 0, color: o.color || L.pal[0], ...(gen ? { speed: o.slow ? 34 : 70 } : { clipLook: look }), ...(clip ? { loop: t.clip.startsWith('f-') ? 'LOOP' : 'PING' } : {}), ...(clip && !o.slow ? { fit: Stock.beatsOf(t.clip, bpm), ...(shown[t.clip] ? { skipB: shown[t.clip] * 4 } : {}) } : {}), ...(o.fold && !gen ? { fold: true } : {}), ...(L.grade && !gen ? { grade: L.grade } : {}), ...o.of };
  };
  const jumps = (/** @type {number} */ amount) => [{ ...kick, port: 'SCALE', amount }];
  /** pictures one after another: lengths in beats */
  const cuts = (/** @type {string} */ role, /** @type {number[]} */ lens, /** @type {(k: number) => any} */ more, read = false) => { let at = 0, by = ''; return lens.map((len, k) => { const o = more(k), one = picture(by = next(role, o.by || by, read), o), last = k === lens.length - 1; const q = { ...one, id: 'shot' + (k + 1), at, len: last ? 0 : len }; at += len; return q; }); };
  /** quiet pictures, one after another at the back: each fades in over the one before, which stays until it is there */
  const fades = (/** @type {string} */ role, /** @type {number} */ beats, /** @type {any} */ o, read = false) => cuts(role, bars(beats, still), () => o, read).map((q, k, l) => ({ ...q, len: k < l.length - 1 ? q.len + 2 : 0, ...(k ? { fadeIn: 2 } : {}) }));
  const near = (/** @type {number} */ a, /** @type {number} */ z) => moves({ scale: a }, { scale: z });
  const wave = () => ({ ...THING, id: 'line', kind: 'WAVE', name: 'The sound', layer: 1, blend: 'SCREEN', style: 'NEON', color: L.pal[1], at: 0, len: 0, ...moves({ y: tall ? 84 : 82, w: 100, h: tall ? 10 : 18, opacity: 70 }, {}) });
  const words = (/** @type {string} */ id, /** @type {string} */ text, /** @type {any} */ o) => ({ ...wordsOf(L, tall, id, text), ...o });
  const bars = (/** @type {number} */ n, /** @type {number} */ len) => { const l = []; for (let left = n; left > 0; left -= len) l.push(Math.min(len, left)); return l; };

  for (const p of all) for (let i = p.from; i <= p.to; ++i) {
    // (each part begins at a place of its own in the look's pictures, whatever came before: a part made longer leaves the others as they were)
    if (i === p.from) { for (const role of Object.keys(pools)) used[role] = seed * 3 - 1 + p.nth * 3; shown = {}; again = p.nth; last.length = 0;
      const n = all[all.indexOf(p) + 1], l = n ? pools[ROLE[n.kind]].filter(k => !(sung(s, n.from) || n.from === s.sections.length - 1) || !Stock.written(k)) : [], all1 = n ? pools[ROLE[n.kind]] : [], at = seed * 3 + (n?.kind === 'OUTRO' ? 0 : (n?.nth || 0) * 3);
      coming = all1.map((_, k) => all1[(at + k) % all1.length]).find(k => l.includes(k)) || ''; }

    const sec = s.sections[i], sc = s.scenes.find((/** @type {any} */ q) => q.id === sec.scene), nth = i - p.from, size = Math.max(1, sec.bars || 4) * (sec.repeat || 1), beats = size * 4, first = i === 0, lastOne = i === s.sections.length - 1, color = L.pal[(p.nth + nth) % 2], sings = sung(s, i);
    const text = first && (p.kind === 'INTRO' || title) ? title : lastOne && s.sections.length > 1 ? end : '', read = !!text || sings;
    /** @type {any[]} */ let l = []; let trans = { mode: 'CUT', beats: 1 }, why = '';
    if (p.kind === 'INTRO') {
      l = fades('calm', beats, { slow: true, color, of: near(104, 114) }, read); if (!sings) l.push(wave());
      if (nth) trans = { mode: 'CROSSFADE', beats: 4 }; why = 'Quiet pictures, slowly nearer';
    } else if (p.kind === 'BUILD') {
      const end = i === p.to, lens = !end || beats < 8 ? bars(beats, 8) : [...bars(beats - 8, 8), 4, ...(least > 2 ? [4] : [2, 2])];
      l = cuts('build', lens, () => ({ color, of: near(104, 112) }), read);
      // (the line that opens over the whole of the rise: builds one after another are one)
      const k = all.indexOf(p); let a = k, z = k; while (all[a - 1]?.kind === 'BUILD') --a; while (all[z + 1]?.kind === 'BUILD') ++z;
      const line = opens(s, all[a].at, all[z].at + all[z].bars) || opens(s, p.at, p.at + p.bars);
      const by = Stock.key(l[0]), all1 = L.peak.filter((/** @type {string} */ x) => !l.some(o => Stock.key(o) === x) && !Stock.written(x) && x !== coming), near1 = all1.filter((/** @type {string} */ x) => Stock.kin(by, x)), free = near1.length ? near1 : all1, inside = free[(seed * 3 + p.nth + nth) % free.length], window = { ...picture(inside, { color: L.pal[(p.nth + nth + 1) % 2] }), id: 'window', name: 'The window', layer: 1 };
      last.push(inside); // (the drop does not begin with it)
      l.push(line ? { ...window, ...moves({ w: 26, h: tall ? 16 : 30 }, {}), patch: [{ track: line.target?.track ?? 0, lane: line.id, signal: 'LINE', port: 'OPEN', amount: 80 }] }
        : { ...window, ease: 'EASE IN', ...moves({ w: 26, h: tall ? 16 : 30, scale: end && nth ? 160 : 90 }, { scale: end ? 270 : 160 }) });
      why = line ? `Cuts, and a window that opens with ${String(line.name || 'the filter').toLowerCase()}` : 'Cuts that come faster, and a window that opens';
    } else if (p.kind === 'PEAK') {
      const long = Math.max(4, least), more = p.nth > 0 && p.nth === p.of - 1, way = nth ? ['HALVES', 'RING', 'MIRROR', 'WHOLE'][(nth - 1 + p.nth + seed) % 4] : 'WHOLE';
      const shot = (/** @type {number} */ k) => ({ color: L.pal[(k + nth) % 2], fold: way === 'MIRROR', of: { ...near(k % 2 ? 112 : 104, k % 2 ? 104 : 112), patch: jumps(more ? 24 : 16) } });
      l = cuts('peak', bars(beats, way === 'MIRROR' ? long * 2 : long), shot, read);
      if (way === 'HALVES') {
        const side = (/** @type {number} */ k) => tall ? { y: k % 2 ? 25 : 75, h: 50 } : { x: k % 2 ? 25 : 75, w: 50 };
        const other = cuts('peak', bars(beats, long), k => ({ by: Stock.key(l[k]), color: L.pal[(k + nth + 1) % 2], of: { ...moves({ ...side(k), scale: 100 }, {}), patch: [] } }), read);
        l.push(...other.map((o, k) => ({ ...o, id: 'half' + (k + 1), name: o.name, layer: 2 })));
      }
      if (way === 'RING' || (way === 'WHOLE' && !sings) || (more && way === 'HALVES')) l.push({ ...THING, id: 'ring', kind: 'RING', name: 'Ring', layer: 1, blend: 'SCREEN', style: 'NEON', color: L.pal[1], at: 0, len: 0, ...moves({ w: way === 'RING' ? 62 : 44, h: way === 'RING' ? 62 : 44, opacity: way === 'RING' ? 95 : 70 }, { rot: 90 }), patch: jumps(45) });
      if (!nth) l.push(flash(0, 90));
      why = !nth ? `It hits: a cut, a flash, and all jumps with the ${drums ? 'kick' : 'beat'}` : way === 'HALVES' ? 'Two pictures at once, a new pair each bar' : way === 'MIRROR' ? 'The picture folded, longer shots' : way === 'RING' ? 'A ring that jumps with the kick' : 'A picture for each bar'; if (more && !nth) why += ', harder than the last time';
    } else if (p.kind === 'BREAK') {
      l = fades('rest', beats, { slow: true, color, of: near(100, 110) }, read);
      trans = { mode: 'CROSSFADE', beats: 4 }; why = 'Calm pictures, and nothing jumps';
    } else if (p.kind === 'OUTRO') {
      used.calm = seed * 3 - 1 + nth; l = fades('calm', beats, { slow: true, color, of: near(114, 104) }, read); if (!sings) l.push(wave());
      trans = { mode: 'CROSSFADE', beats: 4 }; why = 'The beginning again, further away';
    } else {
      l = cuts('verse', bars(beats, 8), k => ({ color: L.pal[(k + nth) % 2], of: near(k % 2 ? 110 : 102, k % 2 ? 102 : 110) }), read);
      if (!sings) l.push({ ...THING, id: 'bars', kind: 'BARSEQ', name: 'The sound', layer: 1, blend: 'SCREEN', style: 'NEON', color: L.pal[1], at: 0, len: 0, ...moves({ y: tall ? 90 : 88, w: 100, h: 14, opacity: 60 }, {}) });
      if (nth || p.nth) trans = { mode: 'CUT', beats: 1 }; why = sings ? 'A picture for two bars, and the words' : 'A picture for two bars, and the sound as bars';
    }
    // the words, and what they stand on. The sung ones wait until the others have gone (clear)
    let clear = 0;
    if (text) {
      const need = wordsLast(text, bpm) + 2, at = lastOne && !first ? 0 : Math.min(2, Math.max(0, beats - need)), long = lastOne ? beats : Math.min(beats - at, Math.max(need, 12));
      l.push(words(first ? 'title' : 'last', text, { at, len: at + long >= beats ? 0 : long, ...(first ? {} : lands(beats)) })); clear = at + long; why += first ? ', with the name of the song' : ', and the last words';
    }
    if (lastOne && !first) { trans = { mode: 'CUT', beats: 1 }; if (!l.some(o => o.id === 'flash')) l.push(flash(0, 60)); }
    if (sings && clear < beats) l.push({ ...THING, id: 'lyrics', kind: 'LYRICS', name: 'Lyrics', layer: 0, lyricStyle: p.kind === 'PEAK' && !text ? 'BIG' : 'SUBTITLE', color: L.pal[0], font: L.font, look: 'SOLID', text: '', at: clear, len: 0, ...moves({ y: 84, w: 90, h: 20 }, {}) });
    const scene = /** @type {any} */ ({ id: 'made' + (i + 1), name: sc?.name || p.name, bars: size, bg: L.bg, color, trans, objects: l, why });
    const said = l.find(o => o.kind === 'TEXT'), under = said ? l.filter(o => /^(shot|half)/.test(o.id) && o.at < said.at + (said.len || beats) && (!o.len || o.at + o.len > said.at)) : [], dark = said ? darkFor(scene, under) : 0;
    if (dark) l.splice(l.reduce((last, o, i) => (/^(shot|half)/.test(o.id) ? i + 1 : last), 0), 0, shade(dark));
    out.push(scene);
  }
  return out;
}

// ======================================================================= a short piece of it
/** the bars of a piece of about so many seconds, in fours if they fit, with the song's first big moment in its middle: { from, to }, counted from 0, to is not in it @param {any} s @param {number} secs */
function piece(s, secs) {
  const all = parts(s), total = all.reduce((/** @type {number} */ n, /** @type {any} */ p) => n + p.bars, 0), bars = secs * (s.bpm || 120) / 240, round = [4, 2, 1].find(k => { const b = Math.round(bars / k) * k; return b && Math.abs(b - bars) < bars * .08; }) || 1, n = Math.min(total, Math.max(2, Math.round(bars / round) * round)), half = Math.floor(n / 2);
  const peaks = all.filter((/** @type {any} */ p) => p.kind === 'PEAK'), hit = peaks.find((/** @type {any} */ p) => p.at >= half && p.at - half + n <= total) || peaks[0] || { at: total >> 1 }, from = clamp(hit.at - half, 0, total - n);
  return { from, to: from + n };
}
/** a film's scenes for a piece of the song: its words stand at the start and the end of the piece. film: as it is shown, changed here
 * @param {any} s @param {any} film @param {number} from @param {number} to */
function cut(s, film, from, to) {
  const L = lookOf(s.film?.look) || fits(s).look, tall = film.shape === 'TALL', { title, end } = saysOf(s), bpm = s.bpm || 120; let at = 0;
  const spans = film.scenes.map((/** @type {any} */ sc) => { const q = { sc, at, bars: sc.bars }; at += sc.bars; return q; }), of = (/** @type {number} */ bar) => spans.find((/** @type {any} */ q) => bar < q.at + q.bars) || spans.at(-1);
  // (scenes after the song's last bar are there to be printed into the others, and are never come to)
  at = Math.min(at, parts(s).reduce((/** @type {number} */ n, /** @type {any} */ p) => n + p.bars, 0) || at);
  if (from <= 0 && to >= at) return film;
  const say = (/** @type {string} */ id, /** @type {string} */ text, /** @type {number} */ bar) => {
    const q = of(bar), beats = q.bars * 4, start = (bar - q.at) * 4, len = id === 'last' ? (to - bar) * 4 : Math.min(beats - start, wordsLast(text, bpm) + 2); if (!text || !q) return;
    // (the sung words make way for them: at the end they stop, at the start they stand below)
    q.sc.objects = q.sc.objects.flatMap((/** @type {any} */ o) => o.kind !== 'LYRICS' ? [o] : id === 'last' ? start ? [{ ...o, len: start }] : [] : [{ ...o, lyricStyle: 'SUBTITLE' }]);
    q.sc.objects = q.sc.objects.filter((/** @type {any} */ o) => o.id !== id); const under = q.sc.objects.filter((/** @type {any} */ o) => o.layer >= 2 && o.kind !== 'BOX' && (o.at || 0) < start + len && (!o.len || o.at + o.len > start)), ends = id === 'last';
    q.sc.objects.push({ ...wordsOf(L, tall, id, text), at: start, len, ...(ends ? lands(len) : {}) }, { ...shade(Math.max(48, darkFor(q.sc, under))), id: id + 'Shade', layer: 1, at: start, len, fadeIn: ends ? 0 : 1, fadeOut: ends ? 0 : 1 }, ...(ends ? [flash(start, 60)] : []));
  };
  if (from > 0) say('title', title, from);
  if (to < at) { const long = Math.ceil((wordsLast(end, bpm) + 4) / 4), q = of(to - .01); say('last', end, Math.max(q.at, to - long)); }
  return film;
}

// ======================================================================= what a hand has changed
const kept = new WeakMap();
const made = (/** @type {any} */ s) => { let l = kept.get(s); if (!l) { l = make(s); kept.set(s, l); } return l; };
const SCENE = ['name', 'bg', 'color', 'layers'];
/** what says which picture a thing is: one choice, kept whole, or another look would show half of it */
const WHICH = ['kind', 'clip', 'photo', 'gen', 'solid'], WITH = ['name', 'clipLook'];
/** what is done to one picture for its own sake: whoever does it has chosen the picture */
const DONE = ['rate', 'rev', 'loop', 'fit', 'from', 'to', 'keys', 'clipLook', 'grade', 'fx'], PICTURES = ['CLIP', 'PHOTO', 'VSE', 'SOLID3D'];
/** a thing that stands in only some of the scenes: another part put in can move it on. One that a hand has changed stays where it is (whole: all of it) */
const STAYS = /^(ring|window|half\d*)$/;
/** a thing with some of its settings changed: null takes one away @param {any} o @param {any} set */
const dressed = (o, set) => { const n = { ...o }; for (const [k, v] of Object.entries(set)) if (k === 'whole') continue; else if (v === null) delete n[k]; else n[k] = v; return n; };
/** @param {any} scene @param {any} picture */
function over(scene, picture) {
  const m = picture?.mine; if (!m) return picture?.objects ? picture : scene;
  const things = m.things || {}, l = scene.objects.filter((/** @type {any} */ o) => things[o.id] !== null).map((/** @type {any} */ o) => things[o.id] ? dressed(o, things[o.id]) : o).concat(m.more || []);
  for (const [k, v] of Object.entries(things)) if (v?.whole && !l.some((/** @type {any} */ o) => o.id === k)) l.push(v.whole);
  if (m.order) { const at = (/** @type {any} */ o) => { const k = m.order.indexOf(o.id); return k < 0 ? 1e3 : k; }; l.sort((/** @type {any} */ a, /** @type {any} */ b) => at(a) - at(b)); }
  return { ...scene, ...m.set, objects: l };
}
/** a hand has chosen the picture of this thing before */
const chose = (/** @type {any} */ old, /** @type {string} */ id) => 'kind' in (old.things?.[id] || {});
/** @param {any} scene as it was made @param {any} n as it is wanted @param {any} was what was changed before
 * @param {{ id?: any, keys?: string[], all?: boolean }} [said] settings a hand has set, which are kept also where the film has them so already; all: it was done to every picture, so it chooses none */
function mine(scene, n, was, said = {}) {
  const old = was?.mine || {}, m = /** @type {any} */ ({}), set = /** @type {any} */ ({}), things = /** @type {any} */ ({}), ids = scene.objects.map((/** @type {any} */ o) => o.id);
  for (const k of SCENE) if (n[k] !== undefined && !O.equal(n[k], scene[k])) set[k] = n[k];
  // (what was changed in a thing that this look has not got waits for a look that has it)
  for (const [k, v] of Object.entries(old.things || {})) if (!ids.includes(k)) { if (!v?.whole) things[k] = v; else if (!n.objects.some((/** @type {any} */ q) => q.id === k)) things[k] = null; }
  for (const o of scene.objects) {
    const x = n.objects.find((/** @type {any} */ q) => q.id === o.id); if (!x) { things[o.id] = null; continue; }
    const had = old.things?.[o.id], d = /** @type {any} */ ({}); for (const k of new Set([...Object.keys(o), ...Object.keys(x)])) if (!O.equal(o[k], x[k]) || (had && k in had && O.equal(had[k], x[k])) || (said.id === o.id && said.keys?.includes(k))) d[k] = x[k] === undefined ? null : x[k];
    const chosen = !said.all && PICTURES.includes(x.kind) && DONE.some(k => k in d && !O.equal(d[k], had?.[k]));
    if (chosen || WHICH.some(k => k in d) || (chose(old, o.id) && WHICH.every(k => O.equal(x[k], old.things[o.id][k] ?? undefined)))) for (const k of [...WHICH, ...WITH]) d[k] = x[k] === undefined ? null : x[k];
    if (Object.keys(d).length) things[o.id] = STAYS.test(o.id) ? { ...d, whole: x } : d;
  }
  const more = n.objects.filter((/** @type {any} */ o) => !ids.includes(o.id)), order = n.objects.map((/** @type {any} */ o) => o.id), plain = ids.filter((/** @type {string} */ id) => things[id] !== null).concat(more.map((/** @type {any} */ o) => o.id));
  if (Object.keys(set).length) m.set = set; if (Object.keys(things).length) m.things = things; if (more.length) m.more = more; if (!O.equal(order, plain)) m.order = order;
  return Object.keys(m).length ? { mine: m } : null;
}
/** the film stops at a bar, and its picture there goes on for as long as the music rings: what stood to that bar stands to the new end. The bars it got
 * @param {any} film @param {number} to @param {number} bars */
function held(film, to, bars) {
  const more = Math.ceil(bars - 1e-6); let at = 0, i = 0; if (!film.scenes.length || !(more > 0)) return 0;
  while (i < film.scenes.length - 1 && at + (film.scenes[i].bars || 4) < to - 1e-6) at += film.scenes[i++].bars || 4;
  const q = film.scenes[i], end = (to - at) * 4;
  q.objects = q.objects.filter((/** @type {any} */ o) => (o.at || 0) < end - 1e-6);
  q.bars = Math.max(q.bars || 4, to - at + more);
  const finish = end + bars * 4;
  for (const o of q.objects) {
    const start = o.at || 0;
    if (o.len > 0 && start + o.len < end - 1e-6) continue;
    o.len = o.fadeOut && finish < q.bars * 4 - 1e-6 ? finish - start : 0;
  }
  // (but a scene that is printed into one of these is kept)
  const byId = new Map(film.scenes.map((/** @type {any} */ s) => [s.id, s]));
  const keep = new Set(film.scenes.slice(0, i + 1));
  const add = (/** @type {string} */ id) => { if (id && byId.has(id)) keep.add(byId.get(id)); };
  for (const scene of keep) for (const o of scene.objects) {
    add(o.scene);
    for (const f of o.fx || []) add(f.with?.scene);
  }
  film.scenes = film.scenes.filter((/** @type {any} */ s) => keep.has(s));
  return more;
}
Object.assign(A.film, { MASTER: { trails: 0, bloom: 24, vignette: 30, scan: false, guides: true, showLyrics: false }, LOOKS, lookOf, fits, kickOf, parts, piece, cut, held, made, over, mine });
})();
