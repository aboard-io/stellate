// New School. Patch the written notes of any music track into a picture.
// Resolve from the score on every seek. A frame needs no previous note-on.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ports = { GATE: 'Gate', SCALE: 'Size', TURN: 'Turn', GLOW: 'Glow', SCAN: S88L10n.t('ui-new-school-scan-height-notice'), RATE: 'Frame' };
const signals = { GATE: 'Gate', PITCH: 'Pitch', VELOCITY: 'Velocity', FALL: 'Decay', LFO: S88L10n.t('ui-new-school-beat-sine-notice') };
function position(song, bar) {
  let step = Math.max(0, bar * 16);
  const sections = song.sections || [];
  const total = sections.reduce((sum, s) => sum + s.bars * (s.repeat || 1) * 16, 0);
  if (total) step %= total;
  for (const sec of sections) {
    const length = sec.bars * 16;
    if (step < length * (sec.repeat || 1)) return { scene: song.scenes.find(s => s.id === sec.scene), step: step % length };
    step -= length * (sec.repeat || 1);
  }
  return { scene: song.scenes?.[song.curScene || 0], step };
}
function notes(song, track, bar) {
  const t = song.tracks[track];
  if (!t) return [];
  const { scene, step } = position(song, bar);
  const pat = t.patterns[scene?.pats?.[track] ?? t.cur ?? 0];
  if (!pat) return [];
  const at = step % Math.max(1, pat.len);
  return pat.notes.filter(n => n.s <= at && at < n.s + n.l && n.v > 0 && n.p !== 0)
    .map(n => ({ pitch: n.n, velocity: n.v / 127, age: at - n.s, duration: n.l }))
    .sort((a, b) => a.age - b.age || b.velocity - a.velocity).slice(0, 8);
}
function clock(song, bar) {
  const tracks = new Map();
  return { bar, read(track) {
    if (!tracks.has(track)) tracks.set(track, notes(song, track, bar));
    return tracks.get(track);
  } };
}
function patch(p, routes, cv) {
  if (!cv || !Array.isArray(routes)) return;
  for (const r of routes.slice(0, 6)) {
    const n = cv.read(r.track)[0];
    const x = r.signal === 'LFO' ? .5 - .5 * Math.cos(cv.bar * 8 * Math.PI)
      : !n ? 0 : r.signal === 'PITCH' ? n.pitch / 127 : r.signal === 'FALL' ? n.velocity * Math.exp(-n.age * .75)
      : r.signal === 'VELOCITY' ? n.velocity : 1;
    const value = x * clamp(r.amount / 100, -1, 1);
    switch (r.port) {
      case 'GATE': p.opacity *= r.amount < 0 ? 1 + value : 1 - r.amount / 100 + value; break;
      case 'SCALE': p.scale *= Math.max(.04, 1 + value); break;
      case 'TURN': p.rot += 360 * value; p.ry += 180 * value; break;
      case 'GLOW': p.glowBoost = clamp(p.glowBoost + value, 0, 2); p.light = value; break;
      case 'SCAN': p.scan = value; break;
      case 'RATE': p.frame = Math.round(Math.abs(value) * 63); break;
    }
  }
}
// A scan processor bends the raster by the brightness of the incoming picture.
let source;
function raster(g, draw, p, color) {
  if (!source) { source = document.createElement('canvas'); source.width = 384; source.height = 216; }
  const c = source.getContext('2d', { willReadFrequently: true });
  c.clearRect(0, 0, 384, 216); draw(c);
  const pixels = c.getImageData(0, 0, 384, 216).data;
  g.save(); g.strokeStyle = color; g.lineWidth = 1.35; g.shadowBlur = 3; g.shadowColor = color;
  for (let y = 3; y < 216; y += 5) {
    g.beginPath();
    for (let x = 0; x < 384; x += 2) {
      const i = (y * 384 + x) * 4, a = pixels[i + 3] / 255;
      const l = (pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) / 1020;
      if (a) g.lineTo(x, 25 + y * .8 - p.scan * l * a * 48);
      else g.moveTo(x, 25 + y * .8);
    }
    g.stroke();
  }
  g.restore();
}
root.S88NewSchool = { clock, notes, patch, ports, signals, raster };
})(typeof window !== 'undefined' ? window : globalThis);
