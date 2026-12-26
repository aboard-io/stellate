// Effect faceplates and wired DSP patches, including the SPL saved inside a micro program. MIT
import { script } from './spl.mjs';
import { bars, command, json, sheet, table, word } from './common.mjs';
import { dsp } from './graph.mjs';

/** Match controlNumber in os/core/spl.js. @param {any[]} control @param {number} t */
function reading([, , scale, low, high, unit], t) {
  if (!Number.isFinite(low) || !Number.isFinite(high)) return Math.round(t * 100) + '%';
  const width = high - low;
  let value = low + t * width;
  if (scale === 'exp') value = low * (high / low) ** t;
  if (scale === 'choice') value = low + Math.round(t * width);
  if (scale === 'steps') value = low + Math.floor(t * (width + 0.99));
  if (scale === 'powers') {
    value = low * 2 ** (Math.sign(width) * Math.round(t * Math.abs(Math.log2(high / low))));
  }
  if (!Number.isFinite(value)) return '';
  const gap = ['%', 'x', '/16'].includes(unit) ? '' : ' ';
  return (Number(value.toPrecision(5)) + gap + word(unit)).trim();
}

/** @param {import('./common.mjs').File} file */
export function read({text, name}) {
  const body = name.endsWith('.json') ? json(text)?.spl : text;
  if (typeof body !== 'string') return null;
  const source = script(body);
  const {meta, commands} = source;
  const patch = command(source, 'design.dsp')?.sets;
  if (patch) return sheet(meta.title || patch.name, meta.about || patch.about, [], dsp(patch));
  const effect = command(source, 'effect');
  if (!effect) return null;
  const labels = new Map();
  const marks = new Map();
  const settings = [];
  let about = '';
  for (const {word: id, args, sets} of commands) {
    if (id === 'about') about = word(args[0]);
    if (id === 'knob') settings.push(...Object.entries(sets));
    if (id === 'control' || id === 'switch') labels.set(args[0], {args, toggle: id === 'switch'});
    if (id === 'mark' && typeof args[0] === 'string') marks.set(args[0] + ' ' + word(args[1]), args[2]);
  }
  const tips = [];
  const levels = [];
  for (const [key, value] of settings) {
    if (!Number.isFinite(value)) continue;
    const {args = [], toggle} = labels.get(key) || {};
    const label = args[1] || key;
    const tip = args[toggle ? 2 : 6];
    if (word(tip)) tips.push([label, tip]);
    const t = value / 100;
    const mark = word(marks.get(key + ' ' + value));
    const shown = toggle ? (value >= 50 ? 'On' : 'Off') : reading(args, t);
    levels.push([label, t, args[2] === 'choice' && mark ? mark : shown]);
  }
  const listen = word(meta.about);
  return sheet(meta.title || effect.args[0], about || listen, [], [
    bars('Knobs', levels),
    table('Controls', ['Knob', 'What it does'], tips),
    about && listen && about !== listen ? {name: 'Listen for', text: listen} : null
  ]);
}
