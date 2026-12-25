// The singers and their ranges, and who sings for each style. MIT
import { json, list, names, range, sheet, table } from './common.mjs';

const registers = ['Bass', 'Tenor', 'Alto', 'Soprano', 'Robot', 'Whisper'];

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const cast = json(text);
  if (!cast?.voices) return null;
  const voices = Object.entries(cast.voices).map(([name, voice]) => {
    const type = voice?.op?.voiceType;
    return [name, Number.isInteger(type) && registers[type], range(voice?.range?.[0], voice?.range?.[1]),
      voice?.about];
  });
  const mix = cast.productionStyle || {};
  const leads = cast.singerStyles || {};
  const styles = new Set([...Object.keys(leads), ...Object.keys(mix)]);
  return sheet('Cast', '', [], [
    table('Singers', ['Voice', 'Part', 'MIDI range', 'Sound'], voices),
    table('Style', ['Music', 'Singer', 'Mix'], [...styles].map(k => [k, leads[k], mix[k]])),
    names('Crash in place of clap', list(cast.crash?.styles))
  ]);
}
