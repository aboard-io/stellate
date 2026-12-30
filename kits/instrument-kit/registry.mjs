// Classic scripts and ESM share the same offline asset. Read its literal data
// section only. The workstation already has this in its deferred script.
import { readText } from '../shared/assets.mjs';
const bundle = await readText(new URL('../../ui/kit/instrument-specs.js',import.meta.url));
const marker = 'const declarations = ';
const start = bundle.indexOf(marker)+marker.length;
/** @type {import('./spec.js').InstrumentSources} */
export const declarations = JSON.parse(bundle.slice(start,bundle.indexOf(';\n',start)));
