// SPL libraries, the arguments to each function and the author's notes above it. MIT
import { script } from './spl.mjs';
import { join, sheet, table, title, word } from './common.mjs';
import { board } from './rack.mjs';

/** Keep the first paragraph of prose, without examples of calls. @param {string[]} lines */
function prose(lines) {
  const words = [];
  for (const line of lines) {
    if (!line || /[{}\x60]|^(?:use |let |----|@|#)/.test(line)) break;
    words.push(line);
  }
  const text = join(words, ' ');
  const sentence = text.indexOf('. ');
  return sentence >= 0 ? text.slice(0, sentence + 1) : text;
}

/** @param {import('./common.mjs').File} file */
export function read({text, name, path}) {
  const source = script(text);
  const functions = [];
  const modules = [];
  let notes = [];
  let module = '';
  let groupName = '';
  const rows = text.split('\n');
  for (const row of rows) {
    const comment = /^#\s?(.*)/.exec(row);
    if (comment) {
      const t = comment[1].trim();
      if (t.startsWith('---- ')) groupName = t.slice(5);
      else if (t.startsWith('@module ')) module = t.slice(8);
      else notes.push(t);
      continue;
    }
    const def = /^(?:def|export dsp)\s+(\w+)\s*\(([^)]*)\)/.exec(row);
    if (def) {
      const purpose = prose(notes) || groupName;
      functions.push([def[1], def[2].trim(), purpose]);
      if (module) modules.push([def[1], module]);
    }
    if (row.trim() || !module) {
      module = '';
      notes = [];
    }
  }
  if (!functions.length) return null;
  const parts = [
    table('Functions', ['Name', 'Arguments', 'Use'], functions),
    table('Modules', ['Function', 'Panel and settings'], modules)
  ];
  if (path.includes('/modular/')) {
    let group = [];
    let label = '';
    for (const c of source.commands) {
      if (c.word === 'def') label = word(c.args[0]).split('(')[0];
      if (c.deep) group.push(c);
      if (c.word === 'end' && !c.deep) {
        for (const part of board(group)) {
          if (part && part.name !== 'Modules') parts.push({...part, name: label + ' · ' + part.name});
        }
        group = [];
      }
    }
  }
  const heading = source.meta.title || title(name.slice(0, -4));
  return sheet(heading, source.meta.about || prose([source.title, ...source.notes]), [
    ['Uses', join(source.uses)]
  ], parts);
}
