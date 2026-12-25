// THE FIT's horn (docs/FIT.md): the BRASS model HORN against the recorded horn (its bell faces away from the listener:
// the beaming's rail starts at none)
import { brass } from './brass.mjs';
export default brass({ model: 3, preset: 'French horn, model', match: /^Horn\./, rails: { steep: [0.3, 1.0], beam: [1, 4] } });
