// THE FIT's trombone (docs/FIT.md): the BRASS model TROMBONE against the recorded tenor trombone (the bass trombone's
// recordings are another instrument, a wider bore: not used)
import { brass } from './brass.mjs';
export default brass({ model: 2, preset: 'Trombone, model', match: /^TenorTrombone\./, rails: { steep: [0.5, 1.0] } });
