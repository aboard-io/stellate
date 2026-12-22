// The controls of the Studio, window by window: data/controls.json has the order, data/controls/NAME.json each window.
import { existsSync, readFileSync } from 'node:fs';
const read = f => JSON.parse(readFileSync(new URL('./data/' + f, import.meta.url), 'utf8'));
/** { about, intro, guide, screens: [{ title, about, address, controls: [{ name, range, about, tip }] }] } */
export const controls = () => { if (!existsSync(new URL('./data/controls.json', import.meta.url))) return { screens: [] }; const d = read('controls.json'); return { ...d, screens: d.screens.map(n => ({ file: n, ...read('controls/' + n + '.json') })) }; };
