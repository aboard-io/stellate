// A script laid out as the formatter lays it out (ui/os/core/spl-fmt.js), for the tools that write one.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = vm.createContext({ window: {} });
vm.runInContext(readFileSync(new URL('../../ui/os/core/spl-fmt.js', import.meta.url), 'utf8'), page);
/** @param {string} text @returns {string} */
export const laidOut = text => page.window.S88SplFmt.format(text);
