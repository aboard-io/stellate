// The Studio's icons of the kinds of synth (tools/icons/svg/T_*.svg), made from the one set of drawings in
// ui/kit/synth-icons.js: an ink line, one tint for what sounds, solid ink for its small parts.
//   node tools/icons/synths.mjs && node tools/make_icon_svgs.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const at = f => new URL('../../' + f, import.meta.url), box = { window: {} }; vm.runInNewContext(fs.readFileSync(at('ui/kit/synth-icons.js'), 'utf8'), box);
// the Studio's types, and three more that are not sources: a rack, a studio, recordings on the timeline
const TYPES = 'OSC FM TABLE PD PLUCK SAMPLE VOICE DRUM PHYS ADD SPECTRA VECTOR SPLICE SHAPER FORMANT CHAOS FM6 FM4 PIANO WIND BRASS BUILT GUITAR STRUCK NET WILD RACK STUDIO AUDIO'.split(' ');
const HUE = ['#ffb84d', '#ff8f66', '#6fcf97', '#5cc4d6', '#7fa8ff', '#b79cff', '#ff8fc4', '#ff8a84'], TINT = { TABLE: 4, WIND: 0, BRASS: 0, GUITAR: 1, PIANO: 4, VOICE: 6, SAMPLE: 3, DRUM: 7, STRUCK: 2, WILD: 1, ORGAN: 0 };
TYPES.forEach((k, i) => {
  const [, lines, tint, solid] = box.window.S88SynthIcons.all[k], c = HUE[TINT[k] ?? i % 8], put = (d, a) => d ? `  <path d="${d}"${a}/>\n` : '';
  // (a curve alone has a wide pale line under it, so it is as heavy as the others)
  fs.writeFileSync(at(`tools/icons/svg/T_${k}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\n  <title>T_${k}</title>\n${tint ? put(tint, ` stroke="none" style="fill:var(--accent,${c})"`) : put(lines, ` stroke-width="2.5" style="stroke:var(--accent,${c})"`)}${put(lines, ' stroke-width="1"')}${put(solid, ' fill="currentColor" stroke="none"')}</svg>\n`);
});
console.log(TYPES.length + ' drawings in tools/icons/svg');
