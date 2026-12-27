// The words of the commands for a tool that reads a script's parse and has no registry (ui/os/core/arg-words.js): what
// the graph written out says (ui/spl/commands.json). As window.S88C, or for one command's literal arguments.
import { readFileSync } from 'node:fs';

const graph = JSON.parse(readFileSync(new URL('../../ui/spl/commands.json', import.meta.url), 'utf8'));
const args = (/** @type {string} */ id) => graph[id]?.args || [];
export const words = {
  get: (/** @type {string} */ id) => graph[id],
  wordOf: (/** @type {string} */ id, /** @type {string} */ key) => args(id).find((/** @type {any} */ a) => a.name === key)?.word || key,
  keyOfWord: (/** @type {string} */ id, /** @type {string} */ word) => args(id).find((/** @type {any} */ a) => a.word === word)?.name,
  /** a script's arguments as the program names them; a word that the command does not take, with a mark that no check lets by */
  argsIn: (/** @type {string} */ id, /** @type {Record<string, any>} */ given) => Object.fromEntries(Object.entries(given).map(([w, v]) =>
    [words.keyOfWord(id, w) ?? (args(id).some((/** @type {any} */ a) => a.name === w) ? w + '=' : w), v])),
};
