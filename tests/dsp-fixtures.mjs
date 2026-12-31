import { readFileSync } from 'node:fs';
export { program } from '../tools/micro-programs.mjs';

/** @param {string} name */
export const patchSource = name =>
  readFileSync(new URL('fixtures/dsp/' + name + '.spl', import.meta.url), 'utf8');
