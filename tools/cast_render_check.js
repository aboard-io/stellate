// The casting, heard (ctest s88cast; docs/STELLATE88.md 27): DEATH METAL and GRAND OPERA built by the band and their
// singers rendered through the engine (build/s88cast voice). The growl sits low (F0 under about 200 Hz, a man's chest
// voice and lower) and is rough (its loud frames less periodic than the trained soprano's: her own spectrum has breath in it now,
// so how flat it is says nothing); the soprano sits high and is clean.
//   node tools/cast_render_check.js <build/s88cast> [out dir] [--wav]   (--wav: the mixes too, to listen to)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui');
const exe = process.argv[2], dir = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : fs.mkdtempSync(path.join(os.tmpdir(), 's88cast-'));
if (!exe) { console.log('usage: node tools/cast_render_check.js <s88cast> [dir] [--wav]'); process.exit(2); }
global.window = {};
require(path.join(UI, 'model.js'));
const band = require(path.join(UI, 'stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(UI, 'genres.json'))));
const P = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f)));
band.usePresets({ patches: P('patches.json'), kits: P('kits.json') });
fs.mkdirSync(dir, { recursive: true });
const SECS = 60, res = {}, bad = [];
for (const genre of ['DEATH METAL', 'GRAND OPERA']) {
  const s = band.build(null, { genre, seed: 1 });
  // (who is heard alone: the soprano, not the crowd. A guitar has the growl's part in the band of today, and the growler of the
  // shelf takes it here, two octaves lower)
  const one = s.tracks.find(t => t.name === (genre === 'DEATH METAL' ? 'LEAD GUITAR' : 'SOPRANO'));
  for (const t of s.tracks) if (t.role === 'VOICE') t.role = 'LEAD';
  one.role = 'VOICE';
  if (genre === 'DEATH METAL') {
    const l = P('patches.json');
    one.patch = structuredClone((l.patches || l).find(q => q.name === 'Old growler').patch);
    for (const p of one.patterns) for (const n of p.notes) n.n -= 24;
  }
  s.bpm = Math.min(s.bpm, 158); // (a growl's short notes at 214 read an octave or two high)
  s.tracks.forEach((t, i) => { t.midiCh = i + 1; });
  const f = path.join(dir, genre.toLowerCase().replace(/ /g, '-') + '.json');
  fs.writeFileSync(f, JSON.stringify(s));
  res[genre] = JSON.parse(execFileSync(exe, ['voice', f, String(SECS), UI]).toString().trim());
  console.log(genre.padEnd(12) + ' singer: F0 ' + res[genre].f0 + ' Hz, voiced ' + res[genre].voiced + ', aperiodicity ' + res[genre].ap + ', flatness ' + res[genre].flat);
  if (process.argv.includes('--wav')) execFileSync(exe, ['render', f, f.replace(/\.json$/, '.wav'), String(SECS), UI]);
}
const dm = res['DEATH METAL'], op = res['GRAND OPERA'];
if (!(dm.f0 > 0 && dm.f0 < 200)) bad.push('the death metal singer is not low: F0 ' + dm.f0 + ' Hz');
if (!(dm.ap > op.ap + 0.05)) bad.push('the growl is no rougher than the soprano (aperiodicity ' + dm.ap + ' against ' + op.ap + ')');
if (!(op.f0 > 250)) bad.push('the soprano is not high: F0 ' + op.f0 + ' Hz');
if (bad.length) { console.log('FAIL\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('PASS: the growl is low and rough, the soprano high and clean');
