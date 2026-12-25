// THE FIT's tuba (docs/FIT.md): the BRASS model TUBA against the recorded tuba
import { brass } from './brass.mjs';
export default brass({ model: 4, preset: 'Tuba, model', match: /^Tuba\./, rails: { steep: [0.2, 0.8], beam: [1, 4] } });
