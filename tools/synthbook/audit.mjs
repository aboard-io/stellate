// The Synth Book's audit of one record, in the engine that ships. Nothing here trusts what the record says:
//   three   each of the three is taken away and the measure it names must move the way it says, on every key and at both
//           touches, by more than an ear needs (the measure's least) and more than the sound varies by itself
//   sweep   every setting that is in the sound goes to both its ends; at most a FEW that the record does not name may
//           change the sound more than one of the three
//   trim    how much louder or softer each state must be played, so that nothing is told by loudness alone
//   await audit(record)   { faults, three, sweep, stops, trims, spectra, ... }: what the page and the build read
import { ready, state, render, RATE } from './bench.mjs';

const TAKES = 3, SWEEP_TAKES = 1, FEW = 2, MOST = 20;
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const round = (v, n = 1) => +v.toFixed(n);
const spread = l => Math.max(...l) - Math.min(...l);

/** the settings a record could name: whole numbers and parts of one, with the ends of each */
const ends = s => (s.flag ? [s.now ? 0 : 1] : [s.lo, s.hi].filter(v => Math.abs(v - s.now) > 0.02 * (s.hi - s.lo)));
/** a setting at rest puts nothing into the sound: turned up it would add, and what is not there cannot define it */
const inTheSound = s => !s.choices && !OTHER.has(s.name) && !(s.lo >= 0 && s.now === s.lo);
/** what makes it another note, or another singer out of a list: not a part of this sound that could be taken away */
const OTHER = new Set(['move-the-singers', 'tune-the-singers', 'singer', 'voice-model']);

export async function audit(record, { sweep = true } = {}) {
  const { Ear, Play, Form } = await ready(), faults = [];
  const measureOf = (cells, m) => cells.map(c => c.notes.map(n => Ear.measure(m.name, n, m.of)).filter(v => v != null && isFinite(v)));
  const pictureOf = cells => cells.map(c => (c.notes.some(Boolean) ? Ear.mix(c.notes.filter(Boolean).map(Ear.picture)) : null));
  const whole = await state(record, {}, { takes: TAKES }), portrait = pictureOf(whole);
  if (portrait.some(p => !p)) faults.push('the sound itself is silent at ' + whole.filter((_, i) => !portrait[i]).map(c => c.key + ' at ' + c.weight).join(', '));

  // how far a state is from the sound, and whether it still speaks: silent, or so weak that nobody would call it a note
  const still = ['tremble', 'sway', 'width'].map(name => ({ name, was: measureOf(whole, { name }), least: Ear.MEASURES[name].least }));
  // (a picture is of levels: that a note shakes, or stands wide in front of you, hardly shows in it, and an ear hears it at
  // once. So each least step of tremble, sway and width counts as a decibel, six at most)
  const wide = v => Math.max(-40, v); // (narrower than this is a point, however much narrower)
  const shaken = cells => Math.hypot(...still.map(({ name, was, least }) => {
    const is = measureOf(cells, { name }), by = was.map((l, i) => (l.length && is[i].length ? Math.abs(wide(mean(is[i])) - wide(mean(l))) / least : 0));
    return Math.min(6, mean(by));
  }));
  const far = cells => {
    const p = pictureOf(cells), both = p.map((q, i) => q && portrait[i] && Ear.apart(q, portrait[i])).filter(v => v != null);
    const level = cells.map((c, i) => (c.notes[0] ? c.notes[0].level : -200) - (whole[i].notes[0] ? whole[i].notes[0].level : 0));
    const speaks = p.every(Boolean) && Math.min(...level) > -30;
    return { by: both.length ? round(beyond(Math.hypot(mean(both), shaken(cells)), cells[0].notes.length)) : null, speaks };
  };
  // (a voice is never twice the same: how far one take of it is from all of them is not anybody's doing, and is taken off)
  let own = 0;
  const beyond = (by, takes) => Math.sqrt(Math.max(0, by * by - own * own / takes));
  own = far(whole.map(c => ({ ...c, notes: c.notes.slice(0, 1) }))).by || 0;

  // ---- the three
  const three = [], without = [];
  for (const [i, d] of record.defines.entries()) {
    const gone = await state(record, d.remove, { takes: TAKES }), m = d.measure, rule = Ear.MEASURES[m.name];
    // (a drum machine has another thing under each key: what is said of the kick is measured at the kick)
    const at = m.keys && m.keys.map(Play.keyOf), asked = cells => (at ? cells.filter(c => at.includes(c.key)) : cells);
    let was = measureOf(asked(whole), m), is = measureOf(asked(gone), m);
    let where = asked(whole).map(c => c.key + ' at ' + c.weight);
    if (rule.pair) { // (what the heavy touch has over the light one: one number a key)
      const pairs = l => l.filter((_, k) => k % 2 === 0).map((light, k) => light.map((v, t) => l[2 * k + 1][t] - v));
      [was, is] = [pairs(was), pairs(is)];
      where = where.filter((_, k) => k % 2 === 0).map(w => w.split(' ')[0]);
    }
    const way = m.goes === 'up' ? 1 : -1;
    const moved = was.map((l, k) => (l.length && is[k].length ? round((mean(is[k]) - mean(l)) * way, 2) : null));
    const need = was.map(l => Math.max(rule.least, l.length ? spread(l) : 0));
    moved.forEach((v, k) => {
      if (v == null) faults.push(`defines ${i + 1}, ${d.what}: ${m.name} cannot be measured at ${where[k]}`);
      else if (v <= need[k]) faults.push(`defines ${i + 1}, ${d.what}: ${m.name} should go ${m.goes} by more than ${round(need[k], 2)} ${rule.unit} at ${where[k]}, and went ${round(v * way, 2)}`);
    });
    const f = far(gone);
    without.push(gone);
    three.push({ was: round(mean(was.flat()), 2), is: round(mean(is.flat()), 2), least: Math.min(...moved.map(v => v ?? 0)), far: f.by });
    if (f.by == null) faults.push(`defines ${i + 1}, ${d.what}: nothing sounds without it, and silence tells nobody anything`);
  }

  // ---- the sweep
  const swept = [], stops = [], named = new Set(record.defines.flatMap(d => Object.keys(d.remove)));
  if (sweep) {
    for (const s of await Play.settings(record.sound, record.set || {})) {
      if (!inTheSound(s)) continue;
      let top = null;
      for (const v of ends(s)) {
        const f = far(await state(record, { [s.name]: v }, { takes: SWEEP_TAKES }));
        if (!f.speaks) stops.push({ name: s.name, to: v });
        else if (!top || f.by > top.by) top = { name: s.name, to: v, by: f.by };
      }
      if (top) swept.push(top);
    }
    swept.sort((a, b) => b.by - a.by);
    const few = Math.max(FEW, Math.floor(swept.length / 5));
    three.forEach((t, i) => {
      const over = swept.filter(s => !named.has(s.name) && s.by > t.far);
      t.over = over.length;
      if (over.length > few) faults.push(`defines ${i + 1}, ${record.defines[i].what}: moves the sound by ${t.far}, and ${over.length} settings the record does not name move it more: ` + over.map(s => `${s.name} to ${s.to} (${s.by})`).join(', '));
    });
  }

  // ---- one loudness, measured on the riff as the page plays it
  const riff = await Play.riff(record), beats = riff.len / 4 * 60 / riff.bpm, seconds = Math.min(10, Math.max(3, beats));
  const loud = async set => {
    const { l, r } = await render(await Play.song(record, { set, ...riff }), seconds);
    return Ear.loudness(l, r, RATE);
  };
  const base = await loud({});
  const trim = async set => {
    const l = await loud(set);
    return isFinite(l) ? round(Math.max(-MOST, Math.min(MOST, base - l))) : 0;
  };
  const trims = { defines: [], strange: [] };
  for (const d of record.defines) trims.defines.push(await trim(d.remove));
  for (const s of record.strange) trims.strange.push(await trim(s.set));

  // ---- the pictures of the spectrum: the middle key, at the heavy touch
  const draw = cells => { const c = cells[3] || cells[0], n = c.notes.find(Boolean); return n ? Ear.spectrum(n) : null; };
  const strange = [];
  for (const [i, s] of record.strange.entries()) {
    const cells = await state(record, s.set, { keys: [Play.keyOf(record.play.keys[1])], weights: [Form.WEIGHTS[1]], takes: 1 });
    const n = cells[0].notes[0];
    if (!n) faults.push(`strange ${i + 1}, ${s.name}: is silent`);
    strange.push(n ? Ear.spectrum(n) : null);
  }
  return { faults, three, sweep: swept, stops, trims, spectra: { whole: draw(whole), without: without.map(draw), strange } };
}
