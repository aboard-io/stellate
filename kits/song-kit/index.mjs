// Stellate 88 SongKit — Layer 0 (optional, MIT)
// Canonical sound kinds (MODEL + QUARTET, replacing Neuron), Quartet 4-instrument blender,
// classic notation score catalog (ui/spl/scores/), and Ops document store helpers.
export {
  SOUND_KINDS,
  QUARTET_SLOT_KINDS,
  createQuartet,
  blendWeights,
  evaluateQuartetMix,
  createQuartetPart,
} from './quartet.mjs';

export {
  listScores,
  groupScoresByComposer,
  readScoreSource,
} from './scores.mjs';

export { Ops, createDocumentStore } from '../command-kit/index.mjs';
