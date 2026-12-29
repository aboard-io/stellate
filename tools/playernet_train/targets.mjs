// Inputs and output units follow SynthParts.h, including the different control
// layout for bow. All fitted quantities are relative to the note's own peak.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const db = power => 10 * Math.log10(Math.max(1e-5, power));

// PlayerExciter mixes a sine with a rising saw (opposite fundamental phase)
// and white noise. Estimate relative power in the fundamental, partials 2–5
// and the remaining band. This is a control-domain proxy, before ADSR/filtering.
function spectrum(bright, air, f0) {
  const saw = 2 * bright / Math.PI;
  const fundamental = .5 * (1 - bright - saw) ** 2;
  const mid = .5 * saw ** 2 * (1/4 + 1/9 + 1/16 + 1/25);
  const high = .5 * saw ** 2 * (.181323 - f0 / 22050);
  const noise = air ** 2 / 3, unit = f0 / 22050;
  const sum = fundamental + mid + high + noise;
  return [(fundamental + 1.5 * unit * noise) / sum,
    (mid + 4 * unit * noise) / sum, (high + (1 - 5.5 * unit) * noise) / sum].map(db);
}

export function playerBands(bow, y, fr) {
  const bright = bow ? clamp(.3*y[2]+.12*y[1], .05, .5) : clamp(y[2], .05, 1);
  const air = bow ? fr.contact * y[3] : clamp(y[3], 0, .6);
  return spectrum(bright, air, fr.f0);
}

export function playerSequence(note, bow) {
  const {midi, dynamic, f0, vib, cents} = note;
  const drive = {pp: .35, mf: .68, ff: .96}[dynamic], pressure = .85;
  return note.level.map((level, t) => {
    const age = t/100, contact = bow ? .09 * Math.max(0, 1 - age*12) : 1;
    const x = bow ? [1, 0, 0, clamp((midi-48)/36), drive, pressure, age, 0]
      : [clamp((midi-24)/72), drive*pressure, age, 1, .5, .2, Math.exp(-18*age), pressure];
    const bands = note.bands[t].map(db);
    // Invert the oscillator mix on each frame. The same measured note thus
    // teaches both the attack and how spectral tilt changes with level.
    let best = Infinity, bright, air;
    for (let b = .05; b <= (bow ? .42 : .60); b += .02) {
      for (const a of contact ? [.003, .015, .04, .08, .16, .32, .55] : [.01]) {
        const estimate = spectrum(b, contact*a, f0);
        const error = estimate.reduce((sum, v, i) => sum + (v-bands[i])**2, 0);
        if (error < best) { best = error; bright = b; air = a; }
      }
    }
    // The wind/brass engine applies its own 5.2 Hz vibrato. Learn onset
    // detune and only the residual measured modulation in its pitch channel.
    const pitch = clamp(cents[t]/100, -.35, .35);
    const y = bow ? [level, bright/.42, bright/.42, air, pitch, vib]
      : [level, pitch * (t < 12 ? 1 : vib), bright, air, pitch, vib];
    return {x, y, f0, bands, contact};
  });
}

export function ddspSequence(note, general) {
  const {prog, fam, midi, body} = note;
  const sub = prog % 8, angle = Math.PI*sub/4;
  return note.frames.map((f, t) => {
    const x = [prog/127, general ? fam/15 : sub/7, clamp((midi-24)/72),
      .85, t/150, 1, .5, .25, .5, .25];
    if (general) for (let i = 0; i < 16; i++) x.push(+(i === fam));
    x.push(Math.sin(angle), Math.cos(angle), Math.sin(2*angle), Math.cos(2*angle));
    return {x, y: [...f.hBandDb, ...f.nBandDb, f.amp, f.oddEven, f.aperiodicity, body]};
  });
}
