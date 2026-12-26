// The steps of a console lesson and what it asks the learner to listen for. MIT
import { script } from './spl.mjs';
import { command, count, join, sheet, word } from './common.mjs';

/** @param {import('./common.mjs').File} file */
export function read({text}) {
  const s = script(text);
  const lesson = command(s, 'lesson');
  if (!lesson) return null;
  const steps = [];
  /** @type {{name:string, lines:string[]} | undefined} */
  let step;
  for (const {word: id, args, deep} of s.commands) {
    if (deep) continue;
    if (id === 'step' && word(args[0])) {
      step = {name: word(args[0]), lines: []};
      steps.push(step);
    }
    if (step && id === 'say' && args.length === 1) step.lines.push(args[0]);
  }
  return sheet(s.meta.title || lesson.args[0], s.meta.study?.replace(/^\d+\s+/, ''), [
    ['Tempo', count(command(s, 'song.bpm')?.sets.value, 'bpm')],
    ['Song', command(s, 'song.name')?.sets.value]
  ], steps.map(({name, lines}) => {
    const text = join(lines, ' ');
    return text ? {name, text} : null;
  }));
}
