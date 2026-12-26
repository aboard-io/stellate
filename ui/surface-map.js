// WHAT THE MAP SHOWS (docs/SHELLS.md, "The plan"): the song's things put where ui/surface-plan.js says, their pictures, the lines
// from each to what it feeds, and what moves while the song plays. The pictures are those of the rest of the page: the notes of the
// clips, the lanes of movement, the drawn instruments and what each effect does. Zoom Atlas draws them. The bodies that open are in
// ui/surface.js. Defines window.S88SurfaceMap(g, { pictures, changed }).
(function (W) {
'use strict';
const Plan = W.S88SurfacePlan, M = W.S88, msg = W.S88L10n.t, S = () => M.song;
/** the colours of the tracks, by the names they have in the plug-in */ const COLORS = 8;
const ink = t => 'track' + t % COLORS;
/** the most marks that one lane has. A track with more notes shows them joined where they nearly touch */ const MARKS = 1500;
const trackOf = id => Number(/^t(\d+)/.exec(id)[1]);
const busy = x => !!x && x.type !== 'OFF';
/** a box a little smaller on each side */
const inset = ({ x, y, w, h }, a, b = a) => [x + a, y + b, Math.max(.01, w - 2 * a), Math.max(.01, h - 2 * b)];
const quad = q => [q.x, q.y, q.w, q.h];

W.S88SurfaceMap = function (g, { pictures, library, pictureOf, chapterOf, changed }) {
const Near = W.S88SurfaceNear(g);
// ======================================================================= where things are
const NAMES = () => ({ song: msg('surface-stage-clips'), sound: msg('tabs-sound'), effects: msg('tabs-effects'),
  mix: msg('tabs-mix'), shared: msg('surface-stage-returns'), master: msg('daw-master') });
const layouts = {
  /** the song, the studios, the library and the manual, from the top down */
  bands: {
    name: 'Bands', small: 'keep', fits: l => l.some(t => t.id === 'whole'),
    tall: () => Plan.windows(plan(), rowsNow(), Plan.LANES.length),
    place(l, box) {
      const at = Plan.bands(box, plan(), rowsNow(), Plan.LANES.length), gap = Math.min(box.w, box.h) * .008;
      const of = { whole: 'song', rooms: 'studios', library: 'library', manual: 'manual' };
      return l.map(t => {
        const [y, h] = at[of[t.id]];
        return inset({ x: 0, y, w: box.w, h }, gap, gap / 2);
      });
    },
  },
  /** the song: a row for each track, over each other, on the same bars */
  song: {
    name: 'Song', small: 'keep', fits: () => false,
    place(l, box) {
      const at = planned(box), { across } = at, gap = Math.min(at.each * .05, box.w * .002);
      const shared = l.filter(t => /^(bus|group)\d/.test(t.id)), lane = y => ({ x: across.song[0], y: y[0], w: across.song[1], h: y[1] });
      return l.map(t => {
        if (t.kind === 'track') return inset({ x: 0, y: at.rows[trackOf(t.id)][0], w: box.w, h: at.each }, 0, gap);
        if (Plan.LANES.includes(t.id)) return inset(lane(at.over[Plan.LANES.indexOf(t.id)]), 0, gap * .6);
        // (what to do first in an empty song, under its tracks)
        if (t.kind === 'first') {
          const n = l.filter(q => q.kind === 'first').length, i = Number(t.id.slice(5));
          // (in a narrow window they take the room of the stages too, which have nothing in this row)
          const w = ((whole.w < whole.h ? across.shared[0] : across.sound[0]) - across.song[0]) / n;
          return inset({ x: across.song[0] + w * i, y: at.rows.at(-1)[0], w, h: at.each }, gap);
        }
        const col = across[t.id];
        // (all of the mixer is behind the name of its column)
        if (t.id === 'mix') return inset({ x: col[0], y: at.over.at(-1)[0], w: col[1], h: at.over.at(-1)[1] }, gap);
        if (t.id === 'master') return inset({ x: col[0], y: at.tracks[0], w: col[1], h: at.tracks[1] }, gap * 2, gap);
        // (a line goes by at the foot of the shared effects, from the tracks to the master, and down the gap at their left)
        const [x, w] = across.shared, high = at.tracks[1] * .94 / shared.length, i = shared.indexOf(t);
        const [left, wide] = plan().head ? [.13, .83] : [.2, .74];
        return inset({ x: x + w * left, y: at.tracks[0] + high * i, w: w * wide, h: high }, 0, gap);
      });
    },
    heads(l, box) {
      const at = planned(box), { across } = at, [y, h] = at.over.at(-1), all = NAMES(), names = across.names[1];
      return [
        { name: all.song, at: [across.song[0], 0, across.song[1], at.stages[1]], side: 'top', fills: across.song },
        ...Plan.STAGES.slice(1).map(q => ({ name: all[q], at: [across[q][0], y, across[q][1], h], side: 'top', fills: across[q],
          ...(q === 'mix' || q === 'master' ? { id: q, opens: true, fills: undefined } : {}) })),
        ...l.filter(t => Plan.LANES.includes(t.id)).map(t => ({ name: t.id === 'song' ? msg('surface-parts') : t.name, id: t.id, side: 'left',
          at: [0, at.over[Plan.LANES.indexOf(t.id)][0], names, h] })),
        ...l.filter(t => t.kind === 'track').map(t => ({ name: t.name, id: t.id, color: g.color(trackOf(t.id)), side: 'left', on: () => trackOf(t.id) === g.U.t && !g.U.bus,
          at: [0, at.rows[trackOf(t.id)][0], names, at.each] })),
      ];
    },
  },
  /** the studios, the library and the manual: the name where the tracks have theirs, and what is in it in a grid beside that.
   * On a phone that is upright the name is over it, and it has the whole width */
  band: {
    name: 'Band', small: 'keep', fits: () => false,
    place(l, box, of) {
      const p = plan(), x = p.head ? 0 : Plan.along(p.across, box.w).song[0], y = headOf(box, of), gap = Math.min(3, box.w * .008);
      return Plan.grid(l.length, { x, y, w: box.w - x, h: box.h - y }, p.grid?.[bandOf(of)])
        .map(([x, y, w, h]) => inset({ x, y, w, h }, p.head ? gap : box.w * .001, gap));
    },
    heads(l, box, of) {
      const name = of?.name || '';
      return plan().head ? [{ name, at: [0, 0, box.w, headOf(box, of)], side: 'top' }]
        : [{ name, at: [0, 0, Plan.along(shape(), box.w).names[1], box.h], side: 'left' }];
    },
  },
  /** a track: its notes over what moves it, its sound, its effects and its channel. The shares are those of the whole song */
  track: {
    name: 'Track', small: 'keep', fits: () => false,
    place(l, box) {
      const at = Plan.track({ w: box.w, h: box.h }, Plan.along(shape(), box.w), l.some(t => t.kind === 'lines'));
      const gap = box.w * .0015;
      return l.map(t => {
        const q = at[t.kind === 'strip' ? 'mix' : t.kind];
        return t.kind === 'notes' || t.kind === 'lines' ? quad(q) : inset(q, gap, 0);
      });
    },
  },
};
/** which of the two plans: by the box that the whole map has, for a row does not tell it. */
let whole = null;
/** the window is another shape than the map was made for (a phone was turned, a window was dragged): it is made again for this one */
function turned() {
  const now = { w: innerWidth, h: innerHeight };
  if (!whole || Math.abs(Math.log(whole.w / whole.h * now.h / now.w)) < .12) return false;
  whole = now;
  return true;
}
const bandOf = of => ({ rooms: 'studios' })[of?.id] || of?.id;
/** how much of a band its name has over it */
const headOf = (box, of) => (plan().head || 0) / plan().down[bandOf(of)] * box.h;
const plan = () => Plan.shapeOf(whole ||= { w: innerWidth, h: innerHeight }), shape = () => plan().across;
/** a song that nobody has written anything in yet has a row more, for what to do first */
const rowsNow = () => S().tracks.length + (g.isEmpty() ? 1 : 0);
const planned = box => Plan.song(box, { rows: rowsNow(), top: Plan.LANES.length, shape: plan() });

// ======================================================================= the pictures
/** the clips of a track on the bars of the whole song, as they are cut and moved there, the same as in the Song view:
 * { name, from, to, empty, notes: [at, long, pitch] in bars } */
const played = new Map();
function clips(t) {
  const s = S(), tr = s.tracks[t], from = [s.sections, s.scenes, tr.patterns, tr.clips, tr.mode, s.meter], had = played.get(t);
  if (had && from.every((x, i) => x === had.from[i])) return had;
  const drum = tr.mode === 3, out = [];
  let low = Infinity, high = -Infinity, count = 0;
  if (tr.mode === 4) for (const c of g.clipSpans(t)) out.push({ name: '', from: c.from, to: c.to, notes: [] });
  else for (const c of W.S88Cells.clips(s, t)) {
    const per = W.S88Cells.steps(tr), notes = [];
    // (a piece for each part it stands in: its pattern goes round from the step it begins at)
    for (const { pat, from, to, phase } of c.list) for (let o = from - phase; o < to; o += pat.len) for (const n of pat.notes) {
      const at = o + n.s;
      if (n.s >= pat.len || at < from || at >= to) continue;
      const pitch = drum ? -n.n : n.n;
      notes.push([at / per, (drum ? Math.min(.5, n.l) : n.l) / per, pitch]);
      low = Math.min(low, pitch);
      high = Math.max(high, pitch);
    }
    count += notes.length;
    // (a pattern can also make its notes by itself)
    const empty = !notes.length && !c.list.some(q => q.pat.subs?.length);
    out.push({ name: g.nice(c.list[0].name), from: c.from / per, to: c.to / per, empty, notes });
  }
  // (what nearly touches is joined, more and more, until there are few enough)
  for (let gap = .03; count > MARKS; gap *= 2) count = out.reduce((sum, c) => sum + (c.notes = joined(c.notes, gap)).length, 0);
  const now = { from, l: out, low, high };
  played.set(t, now);
  return now;
}
function joined(notes, gap) {
  const last = new Map(), out = [];
  for (const [at, long, pitch] of [...notes].sort((a, b) => a[0] - b[0])) {
    const q = last.get(pitch);
    if (q && at - (q[0] + q[1]) < gap) q[1] = Math.max(q[1], at + long - q[0]);
    else { const n = [at, long, pitch]; last.set(pitch, n); out.push(n); }
  }
  return out;
}
/** an SVG as an image that needs nothing of the page. styles: the ends of the addresses of the sheets it needs, and what of them */
const rules = new Map();
function rulesOf(sheet, about) {
  if (!rules.has(sheet)) {
    // (a build joins the page's sheets into one: then the rules are looked for in all of them)
    const all = [...document.styleSheets].filter(s => s.href), from = all.filter(s => s.href.split('?')[0].endsWith(sheet));
    rules.set(sheet, (from.length ? from : all).flatMap(s => [...s.cssRules]).map(r => r.cssText)
      .filter(t => t.includes(about)).join('\n').replaceAll('.pl ', ''));
  }
  return rules.get(sheet);
}
const image = (inside, w, h, style = '', cls = '', box = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}" class="${cls}">` +
  (style ? `<style>${style.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</style>` : '') + inside + '</svg>';
/** The pictures that were made here have addresses, and the browser holds each until it is given back. Those that were asked for
 * longest ago are, and are made again if they are needed: MOST is more than can be in sight at once */
const MOST = 400, addresses = new Map();
/** a picture for KEY, made once. kept: where it is found by that @param {any} key @param {{ get: any, set: any, delete: any }} kept */
function addressed(key, kept, svg) {
  const had = kept.get(key), url = had || URL.createObjectURL(new Blob([svg()], { type: 'image/svg+xml' }));
  kept.set(key, url);
  addresses.delete(url);
  addresses.set(url, () => kept.delete(key));
  for (const [old, forget] of addresses) {
    if (addresses.size <= MOST) break;
    addresses.delete(old);
    URL.revokeObjectURL(old);
    forget();
  }
  return url;
}

/** A picture as large as it is shown, so that it is sharp near by: [its address, one that is there until that is loaded].
 * at: each size that it has been made in. make(size) gives the SVG for that */
function sharp(at, sizes, wide, make) {
  const size = sizes.find(q => wide <= q * 1.15) || sizes.at(-1);
  const near = [...at.keys()].filter(q => q !== size).sort((a, b) => Math.abs(a - size) - Math.abs(b - size))[0];
  return [addressed(size, at, () => make(size)), near && at.get(near)];
}
const FINE = devicePixelRatio > 1 ? 2 : 1;
/** the same lines in a picture so many times as large */
const bolder = (css, by) => css.replace(/(stroke-width|stroke-dasharray):\s*([\d. ]+)/g, (_, name, l) =>
  name + ': ' + l.trim().split(/\s+/).map(n => n * by).join(' '));
/** Pictures are made between the frames of the map, one at a time, so none of them holds a frame up. make: true when it is there */
const due = new Map();
let making = 0;
function later(key, make) {
  if (!key || due.has(key)) return;
  due.set(key, make);
  making ||= setTimeout(next, 0);
}
function next() {
  making = 0;
  // (as many as go in half a frame, and then they are shown together)
  const until = performance.now() + 8;
  let some = false;
  for (const [key, make] of due) {
    due.delete(key);
    some = make() || some;
    if (performance.now() > until) break;
  }
  if (some) changed();
  if (due.size) making = setTimeout(next, 4);
}
/** a modelled instrument as it stands in the room, or the sign of the machine that a sound is made with: { src(wide), name, wide, sign }.
 * sign: that of every sound, all of one size, for where there is no room for the instrument itself */
const sounds = new WeakMap(), machines = new Map();
const signOf = (id, wide = 0) => {
  if (!machines.has(id)) machines.set(id, new Map());
  return sharp(machines.get(id), [96, 384], wide * FINE, size =>
    image(W.S88Plain.icon(id, 24).innerHTML.replaceAll('currentColor', '#1c1e21'), size, size, '', '', '0 0 24 24'));
};
function soundPicture(t) {
  const tr = S().tracks[t], key = tr.mode === 3 ? tr.kit : tr.patch || tr, is = W.S88SynthIcons.of(tr), had = key && sounds.get(key);
  if (had?.id === is.id) {
    const [sign] = signOf(is.id);
    const src = wide => (had.drawn ? sharp(had.at, [360, 720, 1440], wide * FINE, size => had.drawn(size / 360)) : signOf(is.id, wide));
    return { ...had, sign, src };
  }
  // (its sign, until it is drawn)
  if (key) later(key, () => { sounds.set(key, soundOf(tr, is)); return true; });
  return { id: is.id, name: is.name, wide: 1, src: () => [''], sign: '' };
}
function soundOf(tr, is) {
  const model = tr.mode < 3 && (tr.patch.ops || []).filter(o => busy(o) && o.level > 0)
    .map(o => W.S88LibraryPreview?.instrument(o, tr.patch, pictures) || pictures.modelPic(o, tr.patch)).find(Boolean);
  const drawn = model ? model.querySelector('svg') : null;
  return { id: is.id, name: is.name, wide: drawn ? 360 / 210 : 1,
    at: new Map(), drawn: drawn && (by => image(drawn.innerHTML, 360 * by, 210 * by, bolder(rulesOf('model-pictures.css', '.mp'), by),
      'mp', '0 0 360 210')) };
}
/** what an effect does, as its face in the list has it, so wide. null while it is still measured */
const doing = new WeakMap();
const asked = new WeakMap();
/** the pictures of all of these are there, or have been waited for long enough: until then each has its mark */
const shownAll = l => l.every(([x, color, send]) => effectPicture(x, color, send) || performance.now() - asked.get(x) > 4000);
function effectPicture(x, color, send, wide = 0) {
  if (!asked.has(x)) asked.set(x, performance.now());
  const draw = w => W.S88FxPictures.image({ song: S, get: () => x, send }, w, w * .6, changed);
  const make = w => image(draw(w), w * FINE, w * .6 * FINE, rulesOf('daw.css', '.fxp') + `.fxp { --c: ${color} }`, 'fxp', `0 0 ${w} ${w * .6}`);
  const at = doing.get(x);
  if (at) return sharp(at, [150, 300, 600], wide, make);
  later(x, () => {
    const there = !!draw(150);
    if (there) doing.set(x, new Map());
    return there;
  });
  return null;
}
/** The plain mark of an effect, for where its picture is too small to read: one for each kind of picture that there is
 * (ui/kit/fx-measure.js): echoes fall, a room dies away, a filter bends, and so on */
const GLYPHS = {
  taps: 'M4 3v18M12 9v12M20 15v6', decay: 'M3 4v17h18c-10-2-16-7-18-17z', response: 'M2 8h8c6 0 6 11 12 12',
  transfer: 'M3 20c9 0 9-16 18-16', level: 'M3 21L12 9l9-3', cycle: 'M2 12c3-11 7-11 10 0s7 11 10 0',
  drift: 'M2 8c4-7 6 7 10 0s6 7 10 0M2 18c4-7 6 7 10 0s6 7 10 0', pitch: 'M3 20h6v-8h6V4h6', field: 'M12 21L3 5M12 21l9-16M12 21V3',
  hits: 'M4 4v16M9.500 9v6M15 4v16M20.500 9v6', harmonics: 'M3 3v18M9 8v13M15 13v8M21 17v4', notes: 'M3 18h6v-6h6V6h6',
  snap: 'M3 18h6v-6h6V6h6', dip: 'M2 5h5l5 15 5-15h5', loudness: 'M3 12h2M8 7v10M12 3v18M16 7v10M19 12h2',
};
const marked = new Map();
function mark(x, color, send) {
  const kind = W.S88FxMeasure.kindOf({ ...x, send }), key = kind + color;
  return addressed(key, marked, () => image(`<path d="${GLYPHS[kind] || GLYPHS.hits}" fill="${kind === 'decay' ? color : 'none'}" stroke="${color}"
    stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"></path>`, 72, 72, '', '', '0 0 24 24'));
}
/** its picture is drawn from this width on */
const READS = 38;
/** How names of one kind are written: by the rule of the Song view, whole or shorter (Ch 1, C1). l: [name, the room it has]. Gives what
 * writes one so. Where one of them has no room even for the shortest, none is written, and it gives null: one here and none there
 * says that something is missing */
function written(pen, look, l) {
  const way = (name, room) => W.S88MusicLabels.nameIn(name, q => pen.measure(q, look) <= room);
  return l.every(([name, room]) => !name || way(name, room)) ? way : null;
}
/** the rows of one kind have one size, though each is drawn to whole px: so all of them go by the first */
const evened = new Map();
function even(pen, id) {
  const kind = id.replace(/\d+/, ''), l = evened.get(kind) || [];
  let one = l.find(q => Math.abs(q.w - pen.w) < 1.6 && Math.abs(q.h - pen.h) < 1.6);
  if (!one) evened.set(kind, [one = { w: pen.w, h: pen.h }, ...l].slice(0, 12));
  const call = name => (...q) => pen[name](...q);
  return { ...one, ...Object.fromEntries(['rect', 'line', 'text', 'wrap', 'sign', 'image', 'sheet', 'measure', 'base'].map(q => [q, call(q)])) };
}
/** An effect as a card: its picture, and its name in one line or two under it. All of the effects of the tracks have as many lines as
 * the longest of their names takes, and so have those that are shared: so all have the same picture or mark, and all a name or none */
function card(pen, x, color, box, { send = false, plate = true } = {}) {
  const { x: x0, y, w } = box, h = box.h - Near.footOf(w, box.h);
  if (plate) pen.rect(x0, y, w, box.h, { fill: x.on === 0 || x.on === false ? 'lane' : 'plate', corner: Math.min(6, h / 6) });
  const name = g.nice(x.type), look = { size: 'note', weight: 'opens', ink: 'dark' }, fits = q => pen.measure(q, look) <= w - 6;
  const kind = (send ? S().fx.map(q => [q, color, true]) : S().tracks.flatMap((tr, t) => (tr.inserts || []).map(q => [q, g.color(t)])))
    .filter(([q]) => busy(q)), all = kind.map(([q]) => g.nice(q.type));
  const one = all.every(fits), two = !one && h >= 56 && all.every(q => fits(q) || q.split(/(?<=[\s-])/).length > 1);
  // (one of them cannot have its whole name: then the pictures are alone, and all have their names a little nearer)
  const rows = h >= 40 && (one || two) ? two ? 2 : 1 : 0, foot = rows * 14 + (rows ? 2 : 0);
  const room = h - foot - 4, wide = Math.min(w - 4, room * 150 / 90), top = (room - wide * .6) / 2;
  const src = shownAll(kind) && effectPicture(x, color, send, wide);
  const small = src && wide >= READS ? 0 : Math.min(w - 2, 22, h - 4);
  if (small >= 5) pen.image(mark(x, color, send), x0 + (w - small) / 2, y + (h - foot - small) / 2, small, small, name);
  else if (src) pen.image(src[0], x0 + (w - wide) / 2, y + 2 + top, wide, wide * .6, name, src[1]);
  // (it begins where its picture does, if there is room for it there)
  const from = small < 5 && fits(name) && pen.measure(name, look) <= (w + wide) / 2 - 3 ? Math.max(3, (w - wide) / 2) : 3;
  if (rows) pen.wrap(name, x0 + from, small >= 5 ? y + (h - foot + small) / 2 + 2 : y + 4 + top + wide * .6, w - 3 - from, rows, look);
}

/** The clips of all of the tracks have their names in one way. It is found once for a width, for each row asks for it */
let clipsNamed = { at: '', of: null, say: null };
function clipNames(pen, look) {
  const at = pen.w + '|' + g.tick;
  if (clipsNamed.of === S() && clipsNamed.at === at) return clipsNamed.say;
  const least = new Map();
  S().tracks.forEach((_, t) => {
    for (const { name, from, to } of clips(t).l) if (name) {
      least.set(name, Math.min((to - from) / g.bars() * pen.w - 8, least.get(name) ?? Infinity));
    }
  });
  clipsNamed = { at, of: S(), say: written(pen, look, [...least]) };
  return clipsNamed.say;
}
const pictured = {
  /** the ruler: the parts, with the names that go in whole, and the numbers of their bars where there is room */
  arrangement(pen) {
    const s = S(), bars = g.bars(), X = b => b / bars * pen.w, look = { size: 'text', weight: 'opens', ink: 'dark' };
    // (parts in a row with one name are one, as in the Song view)
    const runs = [];
    s.sections.forEach((q, k) => {
      const name = g.secName(k), was = runs.at(-1), room = X(g.secBars(q));
      if (was?.name === name) was.room += room; else runs.push({ k, name, room: room - 7 });
    });
    const say = pen.h < 13 ? null : written(pen, look, runs.map(q => [q.name, q.room]));
    const least = Math.min(...s.sections.map(q => X(g.secBars(q)))), numbers = pen.h >= 34 && least > 20;
    s.sections.forEach((q, k) => {
      const x = X(g.secStart(k)), w = X(g.secBars(q));
      const run = runs.find(q => q.k === k);
      if (run) pen.rect(x, 0, Math.max(1, run.room + 6), pen.h, { fill: 'part', corner: Math.min(4, pen.h / 5) });
      if (say && run) pen.text(say(run.name, run.room), x + 4, numbers ? 4 : (pen.h - 14) / 2, look);
      if (numbers) pen.text(String(g.secStart(k) + 1), x + 4, pen.h - 16, { size: 'note', ink: 'faint' });
    });
  },
  chords(pen) {
    const bars = g.bars(), look = { size: 'note', weight: 'leaf', ink: 'dark' };
    // (from far off, the chord that each part begins with)
    const all = g.X.chordsAlong(), first = S().sections.flatMap((q, k) => {
      const c = all.find(x => x.k === k);
      return c ? [{ ...c, long: g.secBars(q) }] : [];
    });
    // (nearer, each of them: as they are called, or only their roots, or without a name)
    const root = q => /^[A-G][#b♯♭]?(m(?!aj))?/.exec(q)?.[0] || q, whole = q => q, small = pen.h < 12;
    const goes = (l, say) => l.every(({ long, c }) => long / bars * pen.w >= 2 && pen.measure(say(g.chordName(c)), look) <= long / bars * pen.w - 4);
    const [l, say] = small ? [first, null] : [[all, whole], [all, root], [first, whole], [first, root]].find(q => goes(...q)) || [first, null];
    for (const { at, long, c } of l) {
      const x = at / bars * pen.w, w = long / bars * pen.w;
      if (w < 2) continue;
      pen.rect(x, 0, Math.max(1, w - 1), pen.h, { fill: 'chord', corner: Math.min(3, pen.h / 5) });
      if (say) pen.text(say(g.chordName(c)), x + 3, (pen.h - 13) / 2, look);
    }
  },
  /** what is done to the whole song as it plays: how each part goes over into the next */
  moves(pen) {
    const s = S(), bars = g.bars(), look = { size: 'note', weight: 'leaf', ink: 'dark' };
    pen.rect(0, 0, pen.w, pen.h, { fill: 'lane', corner: Math.min(4, pen.h / 5) });
    const w = Math.max(5, 1 / bars * pen.w), over = s.sections.flatMap((q, k) => q.transition?.mode
      ? [{ end: (g.secStart(k) + g.secBars(q)) / bars * pen.w, name: g.nice(q.transition.mode), room: g.secBars(q) / bars * pen.w - w - 6 }] : []);
    // (one of these is only told by the whole of its name)
    const say = pen.h >= 13 && over.every(q => pen.measure(q.name, look) <= q.room);
    for (const { end, name } of over) {
      pen.rect(end - w, 0, w, pen.h, { fill: 'part', corner: 3 });
      if (say) pen.text(name, end - w - pen.measure(name, look) - 4, (pen.h - 13) / 2, look);
    }
  },
  /** the scenes of its film, once that is open */
  video(pen) {
    const bars = g.bars(), look = { size: 'note', weight: 'leaf', ink: 'dark' };
    pen.rect(0, 0, pen.w, pen.h, { fill: 'lane', corner: Math.min(4, pen.h / 5) });
    let at = 0;
    const l = g.X.scenes(), say = pen.h < 13 ? null : written(pen, look, l.map(q => [q.name, q.bars / bars * pen.w - 8]));
    for (const q of l) {
      const x = at / bars * pen.w, w = Math.min(pen.w - x, q.bars / bars * pen.w);
      at += q.bars;
      if (w <= 1) break;
      pen.rect(x, 0, w - 1, pen.h, { fill: 'part', corner: 3 });
      if (say) pen.text(say(q.name, w - 8), x + 4, (pen.h - 13) / 2, look);
    }
  },
  /** the clips of a track on the bars of the song, and nearer, their notes and their names */
  notes(pen, thing) {
    const t = trackOf(thing.id), { l, low, high } = clips(t), bars = g.bars(), X = b => b / bars * pen.w, tr = S().tracks[t];
    pen.rect(0, 0, pen.w, pen.h, { fill: 'lane', corner: Math.min(4, pen.h / 5) });
    const look = { size: 'note', weight: 'opens' }, say = pen.h >= 46 ? clipNames(pen, look) : null;
    const named = !!say, top = named ? 17 : pen.h * .12, room = pen.h - top - pen.h * .12;
    const many = Math.max(tr.mode === 3 ? 6 : 10, high - low + 1), each = room / many, thick = Math.max(1, Math.min(6, each * .85));
    for (const c of l) {
      const x = X(c.from), w = Math.max(1, X(c.to) - x - 1);
      // (one that nothing is written in is pale)
      pen.rect(x, 0, w, pen.h, { fill: c.empty ? 'tint' + t % COLORS : ink(t), corner: Math.min(5, pen.h / 5, w / 3) });
      if (named && c.name) pen.text(say(c.name, w - 7), x + 4, 3, { ...look, ink: c.empty ? 'dark' : 'note' });
      // (from far off a clip is a shape)
      if (pen.h < 10 || pen.w / bars < 3) continue;
      const lift = (many - (high - low + 1)) / 2;
      for (const [at, long, pitch] of c.notes) {
        const n = X(at);
        pen.rect(n, top + (high - pitch + lift) * each + (each - thick) / 2, Math.max(1.2, Math.min(X(long) - .6, x + w - n)), thick,
          { fill: 'note' });
      }
    }
  },
  /** what moves in a track, each lane with its name, under its notes */
  lines(pen, thing) {
    const t = trackOf(thing.id), l = g.moves.lanes(t), bars = g.bars(), each = pen.h / Math.max(1, l.length);
    pen.rect(0, 0, pen.w, pen.h, { fill: l.length ? 'tint' + t % COLORS : 'lane', corner: Math.min(4, pen.h / 5) });
    l.forEach((lane, i) => {
      const y = i * each;
      // (a picture has so many points and no more: for a wobble over the whole of a long song they are further apart)
      const long = Math.min(pen.w, 1700 / l.length), wide = pen.w / long, line = g.moves.path(t, lane, long, Math.max(3, each - 2));
      if (line.band) pen.rect(0, y + 1 + line.band[0], pen.w, Math.max(1, line.band[1] - line.band[0]), { fill: 'half' + t % COLORS });
      else pen.line(line.map((v, k) => k % 2 ? y + 1 + v : v * wide), { ink: ink(t), width: 1.4 });
    });
  },
  sound(pen, thing) {
    const t = trackOf(thing.id), { src, name, wide, sign } = soundPicture(t), look = { size: 'text', weight: 'opens', ink: 'dark' };
    pen.rect(0, 0, pen.w, pen.h, { fill: 'plate', corner: Math.min(6, pen.h / 6) });
    // (near enough: its name at the top of the card, whole, and the instrument itself in the rest)
    if (pen.h >= 74 && pen.w < pen.h * 4) {
      const rows = pen.measure(name, look) > pen.w - 16 ? 2 : 1, top = 6 + rows * 16 + 4, w = Math.min(pen.w - 16, (pen.h - top - 8) * wide);
      pen.wrap(name, 8, 6, pen.w - 16, rows, look);
      const [now, until] = src(w);
      pen.image(now, (pen.w - w) / 2, top + (pen.h - top - 8 - w / wide) / 2, w, w / wide, name, until);
      return;
    }
    const w = Math.min(pen.w - 8, pen.h - 6, pen.w * .4, 40), room = pen.w - w - 12;
    const two = pen.h >= 34 && pen.measure(name, look) > room && name.includes(' '), words = pen.h >= 12.5 && room >= 44;
    pen.image(sign, words ? 4 : (pen.w - w) / 2, (pen.h - w) / 2, w, w, name);
    if (words) pen.wrap(name, w + 9, (pen.h - (two ? 32 : 16)) / 2, room, two ? 2 : 1, look);
  },
  effects(pen, thing) {
    const t = trackOf(thing.id), l = (S().tracks[t].inserts || []).filter(busy), { w, gap } = Plan.slots(pen.w);
    // (the sound goes straight through, with effects on its way or without)
    pen.rect(0, pen.h / 2 - 1, pen.w, 2, { fill: 'half' + t % COLORS });
    l.slice(0, M.MAX_INSERTS).forEach((x, i) => card(pen, x, g.color(t), { x: i * (w + gap), y: 0, w, h: pen.h }));
  },
  /** a channel: how loud, and nearer, where from left to right and how much goes to each shared effect */
  strip(pen, thing) {
    const t = trackOf(thing.id), tr = S().tracks[t], long = pen.w - 12, low = pen.h >= 34;
    pen.rect(0, 0, pen.w, pen.h, { fill: 'plate', corner: Math.min(6, pen.h / 6) });
    if (long < 4) return;
    const thick = Math.max(2, Math.min(8, pen.h * .3)), y = low ? pen.h * .28 - thick / 2 : (pen.h - thick) / 2;
    pen.rect(6, y, long, thick, { fill: 'part', corner: thick / 2 });
    pen.rect(6, y, long * tr.level / 100, thick, { fill: tr.mute ? 'faint' : ink(t), corner: thick / 2 });
    if (!low) return;
    const mid = pen.h * .55, at = 6 + long * ((tr.pan || 0) + 100) / 200;
    pen.rect(6, mid - .5, long, 1, { fill: 'faint' });
    pen.rect(at - 2, mid - 4, 4, 8, { fill: 'dark', corner: 2 });
    if (pen.h < 56) return;
    const sends = S().fx.map((f, i) => ({ f, v: tr.sends?.[i] || 0 })).filter(q => busy(q.f)), each = long / Math.max(1, sends.length);
    sends.forEach(({ f, v }, i) => {
      const x = 6 + i * each, name = g.nice(f.type), look = { size: 'note', ink: 'dark' };
      pen.rect(x, pen.h * .78, each - 4, 4, { fill: 'part', corner: 2 });
      if (v) pen.rect(x, pen.h * .78, (each - 4) * v / 100, 4, { fill: ink(t), corner: 2 });
      if (pen.h > 90 && each > 34) pen.text(name, x, pen.h * .78 + 7, { ...look, most: each - 6 });
    });
  },
  bus(pen, thing) {
    const group = thing.id.startsWith('group'), i = Number(thing.id.match(/\d+/)[0]);
    const x = group ? { type: thing.name } : S().fx[i];
    if (!x) return;
    if (!group) return card(pen, x, '#555a60', { x: 0, y: 0, w: pen.w, h: pen.h }, { send: true });
    pen.rect(0, 0, pen.w, pen.h, { fill: 'plate', corner: 6 });
    if (pen.h > 15) pen.wrap(thing.name, 4, 4, pen.w - 8, 2, { size: 'note', weight: 'opens', ink: 'dark' });
  },
  /** the level of the whole song, and the steps it goes through at the end, the first at the top */
  master(pen) {
    const { master, mix } = S(), now = mix || {}, look = { size: 'note', weight: 'opens', ink: 'dark' };
    pen.rect(0, 0, pen.w, pen.h, { fill: 'plate', corner: 6 });
    const steps = [[msg('parts-eq'), !!now.eq && now.eq.on !== 0], [msg('parts-compressor-short'), !!now.bus],
      [msg('parts-glue'), now.glue > 0], [msg('parts-limiter'), !!now.limiter]];
    const small = steps.every(([q]) => pen.measure(q, look) < pen.w - 20), high = small && pen.h > 170 ? 20 : 0;
    if (high) steps.forEach(([name, on], i) => {
      pen.rect(7, 10 + i * high, 6, 6, { fill: on ? 'lit' : 'part', corner: 3 });
      pen.text(name, 17, 6 + i * high, look);
    });
    const top = 8 + high * steps.length + 6, long = pen.h - top - 10, w = Math.min(14, pen.w * .3), x = (pen.w - w) / 2;
    if (long < 12) return;
    pen.rect(x, top, w, long, { fill: 'part', corner: w / 2 });
    pen.rect(x, top + long * (1 - master / 100), w, long * master / 100, { fill: 'faint', corner: w / 2 });
  },
  /** what to do first in an empty song: what it is, in the middle of its place */
  first(pen, thing) {
    const look = { size: 'text', weight: 'opens', ink: 'dark' };
    pen.rect(0, 0, pen.w, pen.h, { fill: 'plate', corner: Math.min(8, pen.h / 5) });
    const rows = pen.measure(thing.name, look) > pen.w - 16 ? 2 : 1;
    pen.wrap(thing.name, 8, (pen.h - rows * 16) / 2, pen.w - 16, rows, look);
  },
  /** (its name is that of the column, which is drawn over it) */
  mix() {},
};
/** a studio has the picture that it has in the library, or its icon there, and a folder of them those of its first ones */
const thumbOf = id => id.startsWith('room:') ? 'kit/shelf/room-' + id.slice(5) + '.webp' : thumb(g.browse.get(id));
const thumb = e => e?.src && (W.S88Shelf.pictured(e.src) || g.photographed?.has(e.id)) ? 'kit/shelf/' + W.S88Shelf.thumb(e.src) + '.webp' : '';
function studio(pen, thing) {
  const e = g.browse.get(thing.id), src = thumbOf(thing.id), w = Math.min(pen.w, pen.h * 1.6), size = Math.min(48, pen.h, pen.w);
  if (src) pen.image(src, 0, 0, w, w / 1.6, thing.name);
  else if (e?.icon) pen.image(iconOf(e.icon), 0, 0, size, size, '');
}
function studios(pen, thing) {
  const ids = thing.data?.first || [], shown = ids.map(thumbOf).filter(Boolean), gap = 4;
  const pictures = shown.length ? shown : [...new Set(ids.map(id => iconOf(g.browse.get(id).icon)))], wide = shown.length ? 1.6 : 1;
  const h = Math.min(pen.h, pen.w / wide, shown.length ? 200 : 36), w = h * wide;
  for (let i = 0; i < pictures.length && (i + 1) * (w + gap) - gap <= pen.w + .5; ++i) pen.image(pictures[i], i * (w + gap), 0, w, h, '');
}
/** a shelf of the library has its icon */
function shelf(pen, thing) {
  const q = g.browse.shelves.find(s => 'world.' + s.id === thing.id), size = Math.min(40, pen.h, pen.w);
  if (q) pen.image(iconOf(q.icon), 0, 0, size, size, '');
}
/** a folder of the library has the icon of what is in it, and a thing its picture, or its icon */
function folder(pen, thing) {
  const icon = library()?.icon(thing.id), size = Math.min(40, pen.h, pen.w);
  if (icon) pen.image(iconOf(icon), 0, 0, size, size, '');
}
/** what each thing of the library looks like: an address, or { svg } */
const drawnOf = new Map(), entries = new Map();
function entry(pen, thing) {
  const from = library(), { id } = thing;
  if (!from) return;
  // (a sound's own drawing takes a moment, and there may be hundreds in sight)
  if (thing.data.more & 8 && pen.w > 60 && pen.h > 34 && !drawnOf.has(id)) {
    drawnOf.set(id, '');
    later(id, () => { pictureOf(id).then(src => { if (src) { drawnOf.set(id, src); changed(); } }, () => {}); });
  }
  const own = drawnOf.get(id), src = own?.svg ? addressed(id, entries, () => own.svg) : own;
  const icon = from.icon(id), wide = Math.min(pen.w, pen.h * 1.6), size = Math.min(40, pen.h, pen.w);
  if (src) pen.image(src, 0, 0, wide, wide / 1.6, thing.name); else if (icon) pen.image(iconOf(icon), 0, 0, size, size, '');
}
/** a chapter says what it is about, and under that what is in it, as far as there is room */
function chapter(pen, thing) {
  const c = chapterOf(thing.id.slice(7)), about = { size: 'text', ink: 'dark' }, head = { size: 'note', weight: 'opens', ink: 'dark' };
  if (!c) return;
  const say = c.about || (c.md || '').replace(/<!--.*?-->/gs, '').split(/\n\n+/).find(q => /^[A-Z]/.test(q.trim())) || '', wide = Math.min(pen.w * .92, 460);
  const plain = say.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  if (pen.h < 34 || wide < 90) return;
  // (a small picture has 400 letters at most)
  let y = 4 + pen.wrap(plain, 0, 4, wide, Math.max(1, Math.min(4, Math.floor(pen.h / 34))), about) + 10, left = pen.w < 360 || pen.h < 240 ? 390 - plain.length : 1e4;
  for (const q of c.heads || []) {
    if (y + 26 > pen.h || (left -= q.text.length) < 0) return;
    y += pen.wrap(q.text, 0, y, wide, 1, head) + 4;
  }
}
const signs = new Map();
function iconOf(name) {
  return addressed(name, signs, () => image((/^synth:/.test(name) ? W.S88Plain.icon(name, 24).innerHTML : W.S88Icons.svg(name, 24)
    .replace(/var\(--accent-in,var\(--accent,([^()]+)\)\)|var\(--accent,([^()]+)\)/g, '$1$2')).replaceAll('currentColor', '#1c1e21'),
  96, 96, '', '', '0 0 24 24'));
}
rulesOf('daw.css', '.fxp');
rulesOf('model-pictures.css', '.mp');

// ======================================================================= what feeds what, and what moves
/** where the lanes are on the window now, for a press on one */ let lanes = () => null;
const flow = {
  marks: () => [],
  joins() {
    const { tracks, fx, groups } = S(), out = [];
    tracks.forEach((tr, t) => {
      const from = `t${t}.strip`, level = () => g.playing() ? Math.min(1, (M.meters[t] || 0) * 1.4) : 0, mine = t === g.U.t;
      fx.forEach((f, i) => {
        const v = tr.sends?.[i] || 0;
        if (busy(f) && v) out.push({ from, to: 'bus' + i, color: ink(t), much: v / 100, faint: !mine });
      });
      const to = tr.out && groups?.[tr.out - 1] ? 'group' + (tr.out - 1) : 'master';
      // (straight to the master they are all one line, which is of no track)
      out.push({ from, to, color: to === 'master' ? 'faint' : ink(t), much: .4, faint: to !== 'master' && !mine, under: to === 'master', level });
      const way = ['sound', 'effects', 'strip'].map(q => `t${t}.${q}`);
      for (let i = 1; i < way.length; ++i) out.push({ from: way[i - 1], to: way[i], color: 'half' + t % COLORS, much: .5 });
    });
    fx.forEach((f, i) => busy(f) && out.push({ from: 'bus' + i, to: 'master', color: 'faint', much: .3 }));
    (groups || []).forEach((_, i) => out.push({ from: 'group' + i, to: 'master', color: 'faint', much: .5 }));
    return out;
  },
  /** the bars along the top, over the held names of the stages */
  ruler(pen, at) { time(pen, at); },
  controls: (box, at) => Near.put(box, at, edgeOf(at) || namesOf(at)),
  live(pen, at) {
    lanes = at.of;
    names(pen, at);
    hand(pen, at);
    if (!g.playing()) return false;
    sounding(pen, at);
    const loud = W.S88DawTracks.meterOf;
    S().tracks.forEach((_, t) => {
      const q = at.of(`t${t}.strip`), v = loud(M.meters[t] || 0);
      if (q && v > .01 && q.h > 8) pen.rect(q.x + 6, q.y + q.h - 4, (q.w - 12) * v, 2.5, { fill: v > .97 ? 'now' : 'lit', corner: 1 });
    });
    const q = at.of('master'), v = loud(M.masterMeter || 0);
    if (q && v > .01) pen.rect(q.x + q.w - 6, q.y + q.h - 8 - (q.h - 16) * v, 3, (q.h - 16) * v, { fill: v > .97 ? 'now' : 'lit', corner: 1 });
    return true;
  },
};
/** where the names of the tracks end on the window: they are held over the bars once these have been left behind */
function edgeOf(at) {
  const row = S().tracks.map((_, t) => at.of('t' + t)).find(Boolean);
  if (!row || row.x >= -1) return 0;
  const { names } = Plan.along(shape(), row.w);
  return Math.min(names[1], Math.max(Math.min(132, at.w * .3), row.x + names[1]));
}
/** where the names of the tracks end while they stand in their own places */
function namesOf(at) {
  const row = S().tracks.map((_, t) => at.of('t' + t)).find(Boolean);
  return row ? row.x + Plan.along(shape(), row.w).names[1] : 0;
}
/** a line around the clip that is chosen, as in the Song view */
function hand(pen, at) {
  const clip = g.TR.hand.chosen(), notes = clip && at.of(`t${clip.t}.notes`), edge = edgeOf(at);
  if (!notes) return;
  const X = b => notes.x + b / g.bars() * notes.w, x = Math.max(X(clip.from), edge), w = X(clip.to) - x - 1;
  if (w > 2 && notes.h > 5) pen.rect(x, notes.y, w, notes.h, { edge: 'dark', width: 2, corner: Math.min(5, notes.h / 5) });
}
/** the clip of each track that plays now has a line of light around it */
function sounding(pen, at) {
  const now = g.where(), edge = edgeOf(at);
  S().tracks.forEach((_, t) => {
    const q = at.of(`t${t}.notes`), c = q && q.y < at.h && q.y + q.h > 0 && clips(t).l.find(c => now >= c.from && now < c.to);
    if (!c || c.empty || q.h < 10) return;
    const X = b => q.x + b / g.bars() * q.w, x = Math.max(X(c.from), edge) + 1.5, w = X(c.to) - x - 2.5, y = q.y + 1.5, h = q.h - 3;
    if (w < 3) return;
    pen.rect(x, y, w, h, { edge: 'note', width: 1.5, corner: Math.min(4, h / 5, w / 3) });
  });
}
/** The bars of the song over its clips, held at the top as the names of the stages are: their numbers, as many as can be read, a
 * line for each beat or bar when they are near, the loop that is on, and where the song is */
const STEPS = [1, 2, 4, 8, 16, 32, 64, 128], HELD = 26;
function time(pen, at) {
  const first = at.of('song'), rows = S().tracks.map((_, t) => at.of(`t${t}.notes`)), lane = first || rows.find(Boolean);
  if (!lane || !(lane.w > 0)) return;
  const bars = g.bars(), each = lane.w / bars, X = b => lane.x + b * each, edge = Math.max(edgeOf(at), 0);
  const step = STEPS.find(n => n * each >= 38 && (each >= 14 || n >= 8)) || 128;
  const y = Math.max(0, first ? first.y - Math.max(HELD, first.h) : 0), low = y + (y ? Math.max(HELD, first.h) : HELD);
  const fine = each >= 36 ? .25 : each >= 9 ? 1 : 0, from = Math.max(0, Math.floor((edge - lane.x) / each)), to = Math.min(bars, (at.w - lane.x) / each);
  const { barLoop } = W.S88App, r = barLoop.on() ? barLoop.range() : null;
  if (r) {
    const x = Math.max(edge, X(r.from)), w = Math.min(at.w, X(r.to)) - x;
    if (w > 0) pen.rect(x, low - 5, w, 4, { fill: 'loop', corner: 2 });
  }
  if (fine) for (let b = from; b < to; b += fine) if (X(b) >= edge) pen.rect(X(b), low - 4, 1, 3, { fill: b % 1 ? 'part' : 'faint' });
  // (the word Clips stands at the left of them)
  const word = pen.measure(NAMES().song, { size: 'name', weight: 'heading' }) + 14;
  for (let b = Math.ceil(from / step) * step; b < to; b += step) {
    if (X(b) < Math.max(edge, lane.x) + word || X(b) + 18 > Math.min(at.w, lane.x + lane.w)) continue;
    pen.rect(X(b), low - 9, 1, 8, { fill: 'faint' });
    pen.text(String(b + 1), X(b) + 4, low - 17, { size: 'note', ink: 'faint' });
  }
  const x = X(Math.min(bars, g.where())), seen = [first, ...rows].filter(Boolean), foot = Math.max(...seen.map(q => q.y + q.h));
  if (x < Math.max(edge, lane.x - 1) || x > at.w) return;
  pen.rect(x - 1, low - 8, 2, foot - low + 8, { fill: 'now' });
  // (its head, but not where it would hide the word)
  if (x > Math.max(edge, lane.x) + word - 8 || each > 6) pen.rect(x - 5, low - 9, 10, 7, { fill: 'now', corner: 3 });
}
/** What each lane of movement is, at the edge of the window, so it is there wherever in the song one looks */
function names(pen, at) {
  const look = { size: 'note', weight: 'opens', ink: 'dark' }, edge = edgeOf(at);
  S().tracks.forEach((_, t) => {
    const q = at.of(`t${t}.lines`);
    if (!q || q.y > at.h || q.y + q.h < 0) return;
    const l = g.moves.lanes(t), each = q.h / Math.max(1, l.length), x = Math.max(q.x, edge) + 4;
    if (each < 15) return;
    (l.length ? l.map(lane => lane.name) : [msg('districts-movement')]).forEach((name, i) => {
      const w = pen.measure(name, look), y = q.y + each * i + (each - 15) / 2;
      if (x + w + 8 > q.x + q.w) return;
      if (l.length) pen.rect(x, y, w + 8, 15, { fill: 'plate', corner: 4 });
      pen.text(name, x + 4, y + 1, l.length ? look : { size: 'note', ink: 'faint' });
    });
  });
}
/** the bar of the song that is at X of the window in the lane of a track, or null */
function barAt(id, x) {
  const q = lanes(id);
  if (!q || x < q.x || x > q.x + q.w) return null;
  return (x - q.x) / q.w * g.bars();
}
const PAPER = { part: '#dfe3e3', chord: '#f3ead0', lane: '#eceeee', plate: '#fbfbf9', note: '#ffffff', dark: '#1c1e21', faint: '#8a9095',
  lit: '#2f9e5b', now: '#d23b1e', loop: '#2b62c4' };
/** a colour with so much white in it, 0 to 1 */
const paler = (c, by) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - by) + 255 * by)
  .toString(16).padStart(2, '0')).join('');
const colors = () => Object.fromEntries([
  ...Array.from({ length: COLORS }, (_, t) => [[ink(t), 0], ['half' + t, .55], ['tint' + t, .84]]
    .map(([name, pale]) => [name, { value: paler(g.color(t), pale), role: 'fill' }])).flat(),
  ...Object.entries(PAPER).map(([name, value]) => [name, { value, role: 'fill' }])]);
// (a map that is still showing the song before this one has tracks that are gone)
const here = draw => (pen, thing) => /^t\d/.test(thing.id) && !S().tracks[trackOf(thing.id)] ? undefined
  : draw(/^(t\d+\.(notes|sound|effects|strip)|bus\d+)$/.test(thing.id) ? even(pen, thing.id) : pen, thing);
for (const [name, draw] of Object.entries(pictured)) pictured[name] = here(draw);
return { layouts, turned, pictures: pictured, studio, studios, shelf, folder, entry, chapter, flow, barAt, colors, ink };
};
})(window);
