// THIRD COPY (docs/THIRD-COPY.md): a bar of a track on an office copier. The settings belong to the song. The sheets are
// in this window only until one is kept, and then it is a clip like any other. S88App.copier is what the room shows.
(function () {
'use strict';
const { S88: M, S88C: C, S88App: A, S88Ops: O } = window;
const msg = /** @type {any} */ (window).S88L10n.t;
const { sheets: Desk } = A;
const icon = 'noteCopy', ROOT2 = Math.SQRT2, MOST = 16, PAGE = [566, 400];

const table = {
  size: { lo: 25, hi: 400, def: 100, step: 1 },
  contrast: { lo: 0, hi: 100, def: 30, step: 1 },
  crooked: { lo: 0, hi: 12, def: .2, step: .1 },
  wear: { lo: 0, hi: 100, def: 25, step: 1 },
  dirt: { lo: 0, hi: 100, def: 0, step: 1 },
  line: { lo: 400, hi: 9000, def: 2349, step: 1 },
  jam: { lo: 0, hi: 100, def: 0, step: 1 },
  jamAt: { lo: 0, hi: 100, def: 50, step: 1 },
  seed: { lo: 0, hi: 65535, def: 7, step: 1 },
};
const store = Desk.settings('copier', table);
const clean = { size: 100, contrast: 0, crooked: 0, wear: 0, dirt: 0, line: 2349, jam: 0, jamAt: 50 };
const presets = {
  best: { ...clean, contrast: 30, crooked: .2, wear: 25 },
  toner: { ...clean, contrast: 66, crooked: .3, wear: 72 },
  drum: { ...clean, contrast: 34, crooked: .2, wear: 30, dirt: 55 },
  hurry: { ...clean, contrast: 30, crooked: 5, wear: 25 },
  jam: { ...clean, contrast: 34, crooked: 1, wear: 30, jam: 55, jamAt: 72 },
  perfect: clean,
};
// 141% is said, and the square root of 2 is meant.
const factor = percent => percent === 141 ? ROOT2 : percent === 71 ? 1 / ROOT2 : percent / 100;

/** what is on the desk. on: the sheet on the glass. rev: goes up with every change */
const desk = { list: [], on: 0, busy: '', error: '', rev: 0, next: 1 };
const find = id => desk.list.find(q => q.id === (id ?? desk.on));
const turn = () => { ++desk.rev; };
function lay(q) {
  q.id = desk.next++;
  desk.list.push(q);
  desk.on = q.id;
  while (desk.list.length > MOST) desk.list.splice(desk.list.findIndex(x => x.id !== desk.on), 1);
  turn();
  return q;
}
/** one thing at a time: it is an office */
async function during(what, run) {
  Desk.wake(); // (now, while the hand is down: what is made is heard)
  desk.busy = what;
  desk.error = '';
  turn();
  try { await run(); return null; } catch (e) {
    desk.error = String(e?.message || e);
    window.S88Host.say(desk.error);
    return false;
  } finally { desk.busy = ''; turn(); }
}
const { total } = Desk;

const whole = (v, lo, hi) => v === undefined || Number.isInteger(v) && v >= lo && v <= hi;
function glassError(c, a) {
  if (desk.busy) return msg('copier-busy');
  const bar = a.bar ?? 1, bars = a.bars ?? 1;
  return c.s.tracks[a.t ?? c.t] && whole(bar, 1, 9999) && whole(bars, 1, 4) && bar + bars - 1 <= total(c.s)
    ? '' : msg('copier-no-bar');
}
function glass(c, a) {
  const t = a.t ?? c.t, bar = a.bar ?? 1, bars = a.bars ?? 1, song = c.s;
  return during('glass', async () => {
    const sheet = await Desk.piece(song, t, bar, bars);
    if (Desk.loud(sheet) < 1e-4) throw new Error(msg('copier-blank', { track: song.tracks[t].name, bar }));
    const done = await Desk.work({ tool: 'look', sheet, page: PAGE });
    lay({ kind: 'original', gen: 0, size: 1, t, bar, bars, track: song.tracks[t].name, step: sheet.step, bpm: sheet.bpm, ...done });
  });
}
/** The sheet that came with the machine, for a song with nothing in it: four strokes, and a chord that climbs */
function test() {
  const rate = 48000, n = 2 * rate, left = new Float32Array(n), right = new Float32Array(n);
  let roll = 5;
  for (let k = 0; k < 8; ++k) for (let i = 0; i < rate / 2 && k * 12000 + i < n; ++i) {
    const t = i / rate, at = k * 12000 + i, hz = 220 * 2 ** ([0, 3, 7, 12, 15, 12, 7, 3][k] / 12);
    roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0;
    let v = k % 2 ? 0 : .25 * Math.exp(-t * 90) * (roll / 2147483648 - 1);
    for (let p = 1; p < 9; ++p) v += .12 / p * Math.exp(-t * (4 + p)) * Math.min(1, i / 40) * Math.sin(2 * Math.PI * hz * p * t);
    left[at] += v * (k % 3 ? 1 : .7);
    right[at] += v * (k % 3 ? .7 : 1);
  }
  return during('glass', async () => {
    const done = await Desk.work({ tool: 'look', sheet: { left, right, rate, bpm: 120 }, page: PAGE });
    lay({ kind: 'original', gen: 0, size: 1, t: 0, bar: 1, bars: 1, track: msg('copier-test'), step: .125, bpm: 120, ...done });
  });
}
const sized = (q, by) => q.size * by >= .249 && q.size * by <= 4.01;
function copyError(c, a) {
  if (desk.busy) return msg('copier-busy');
  const q = find(a.sheet);
  if (!q) return msg(a.sheet === undefined ? 'copier-empty' : 'copier-no-sheet');
  if (!whole(a.times, 1, 12) || a.size !== undefined && !store.fits('size', a.size)) return msg('copier-bad-value');
  const by = factor(a.size ?? store.at(c.s, q.bar - 1).size);
  return sized(q, by ** (a.times ?? 1)) ? '' : msg('copier-paper');
}
/** what the machine does wrong at the bar on the glass, with its dice for the next sheet */
function wrong(song, q) {
  const { size, ...how } = store.at(song, q.bar - 1);
  return { ...how, step: q.step, seed: Math.round(how.seed) * 97 + desk.next };
}
const offspring = (q, by, done, kind) => ({ kind, gen: q.gen + 1, of: q.id, size: q.size * by, t: q.t, bar: q.bar, bars: q.bars,
  track: q.track, step: q.step * by, bpm: q.bpm, ...done });
function copy(c, a) {
  const by = factor(a.size ?? store.at(c.s, find(a.sheet).bar - 1).size);
  return during('copy', async () => {
    let q = find(a.sheet);
    for (let k = 0; k < (a.times ?? 1); ++k) {
      const how = { ...wrong(c.s, q), size: by };
      const done = await Desk.work({ tool: 'copy', sheet: q.sheet, how, page: PAGE, top: 12000 * q.size * by });
      q = lay({ ...offspring(q, by, done, 'copy'), how });
    }
  });
}
const sizesOf = text => String(text ?? '71 100 141').split(/[\s,]+/).filter(Boolean).map(Number);
function lampError(c, a) {
  if (desk.busy) return msg('copier-busy');
  const q = find(a.sheet), sizes = sizesOf(a.sizes);
  if (!q) return msg('copier-empty');
  if (sizes.length < 2 || sizes.length > 6 || !sizes.every(s => store.fits('size', s))) return msg('copier-bad-value');
  return sizes.every(s => sized(q, factor(s))) ? '' : msg('copier-paper');
}
function lamp(c, a) {
  const q = find(a.sheet), sizes = sizesOf(a.sizes).map(factor), by = Math.max(...sizes);
  return during('copy', async () => {
    const done = await Desk.work({ tool: 'lamp', sheet: q.sheet, sizes, how: wrong(c.s, q), page: PAGE, top: 12000 * q.size * by });
    lay(offspring(q, by, done, 'lamp'));
  });
}
function hear(q) {
  if (Desk.at()?.name === 'copier' + q.id) return;
  Desk.play('copier' + q.id, [{ sheet: q.sheet }]);
}
const heard = () => {
  const now = Desk.at(), id = now && now.name.startsWith('copier') ? +now.name.slice(6) : 0;
  return id && find(id) ? { ...now, id } : null;
};

// ------------------------------------------------------------ keeping one
/** an audio track for the copies with nothing on it from step AT for STEPS, or -1 */
function room(song, at, steps) {
  const clear = c => {
    const info = (M.takes || []).find(x => x.id === c.media), long = info ? (c.len || info.frames) / info.rate : 0;
    return c.at >= at + steps || c.at + long * (song.bpm || 120) / 15 * (c.loops || 1) <= at;
  };
  return song.tracks.findIndex(tr => tr.mode === 4 && tr.name === msg('copier-track') && (tr.clips || []).every(clear));
}
function keepError(c, a) {
  const q = find(a.sheet);
  if (desk.busy) return msg('copier-busy');
  if (!q) return msg('copier-empty');
  if (a.t !== undefined && c.s.tracks[a.t]?.mode !== 4) return msg('copier-no-track');
  return whole(a.bar, 1, 9999) ? '' : msg('copier-no-bar');
}
async function keep(c, a) {
  const q = find(a.sheet), at = ((a.bar ?? q.bar) - 1) * 16, tempo = c.s.bpm || 120;
  const steps = q.sheet.left.length / q.sheet.rate * tempo / 15;
  let id = 0;
  if (await during('keep', async () => {
    id = await Desk.save(msg('copier-clip', { gen: q.gen, size: Math.round(q.size * 100) }), { ...q.sheet, bpm: tempo });
    if (!(id > 0)) throw new Error(msg('copier-not-kept'));
  }) === false) return false;
  const song = M.song, clip = { media: id, at, lock: 0, bpm: tempo, fadeOut: 240 };
  const t = a.t ?? room(song, at, steps);
  q.kept = 1;
  turn();
  const say = window.S88Host.say, ops = t >= 0 ? window.S88Cells.fitted(song, [O.insert(['tracks', t, 'clips'], (song.tracks[t].clips || []).length, clip)], say)
    : Desk.beside(song, Math.min(q.t, song.tracks.length - 1), msg('copier-track'), clip);
  if (ops?.length) return ops;
  q.kept = 0;
  if (!ops) say(msg('copier-full')); // (none: it was said why)
  return false;
}

A.copier = { table, presets, desk, store, find, factor, heard, sized, test, somewhere: Desk.somewhere, reset() { if (heard()) Desk.stop(); Object.assign(desk, { list: [], on: 0, busy: '', error: '', next: 1 }); turn(); } };
window.S88Doc.listeners.push(why => { if (why === 'load') A.copier.reset(); });

const setError = (c, a) => store.fits(a.key, a.value) ? '' : msg('copier-bad-value');
const sheetError = (c, a) => find(a.sheet) ? '' : msg(a.sheet === undefined ? 'copier-empty' : 'copier-no-sheet');
const needs = () => find() ? null : ['copier.glass', {}];
const say = key => ({ icon, label: () => msg('copier-' + key), tip: () => msg('copier-' + key + '-help') });
C.defs('copier', [
  { id: 'copier.glass', outside: 'it waits for a picture', args: { t: 'int?', bar: 'int?', bars: 'int?' }, ...say('glass'),
    when: (c, a) => !glassError(c, a), whyNot: glassError, gen: () => null, run: glass },
  { id: 'copier.lay', args: { sheet: 'int' }, ...say('lay'), needs,
    when: (c, a) => !sheetError(c, a), whyNot: sheetError, gen: () => null,
    run(c, a) { desk.on = a.sheet; turn(); } },
  { id: 'copier.copy', args: { sheet: 'int?', size: 'num?', times: 'int?' }, ...say('copy'), needs,
    when: (c, a) => !copyError(c, a), whyNot: copyError, gen: () => null, run: copy },
  { id: 'copier.lamp', args: { sizes: 'str?', sheet: 'int?' }, ...say('lamp'), needs,
    when: (c, a) => !lampError(c, a), whyNot: lampError, gen: () => null, run: lamp },
  { id: 'copier.hear', args: { sheet: 'int?' }, ...say('hear'), needs,
    when: (c, a) => !sheetError(c, a), whyNot: sheetError, gen: () => null,
    run(c, a) { hear(find(a.sheet)); } },
  { id: 'copier.stop', args: {}, gen: () => null, ...say('stop'), when: () => !!heard(), whyNot: 'Nothing is playing here', run() { Desk.stop(); } },
  { id: 'copier.keep', args: { sheet: 'int?', t: 'int?', bar: 'int?' }, ...say('keep'), needs,
    when: (c, a) => !keepError(c, a), whyNot: keepError, gen: () => null, run: keep },
  { id: 'copier.bin', args: { sheet: 'int?' }, ...say('bin'), needs,
    when: (c, a) => !sheetError(c, a), whyNot: sheetError, gen: () => null,
    run(c, a) {
      const q = find(a.sheet);
      if (heard()?.id === q.id) Desk.stop();
      desk.list.splice(desk.list.indexOf(q), 1);
      if (desk.on === q.id) desk.on = desk.list.at(-1)?.id ?? 0;
      turn();
    } },
  { id: 'copier.set', args: { key: 'str', value: 'num' }, writes: ['labs'], ...say('set'),
    when: (c, a) => !setError(c, a), whyNot: setError, gen: () => ({ key: 'contrast', value: 60 }),
    run: (c, a) => store.write(c.s, { [a.key]: a.value }) },
  { id: 'copier.use', args: { preset: 'str' }, writes: ['labs'], ...say('use'),
    when: (c, a) => Object.hasOwn(presets, a.preset),
    whyNot: (c, a) => Object.hasOwn(presets, a.preset) ? '' : msg('copier-bad-value'),
    gen: () => ({ preset: 'toner' }), run: (c, a) => store.write(c.s, presets[a.preset]) },
]);
})();
