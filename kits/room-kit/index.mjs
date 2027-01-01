// Stellate 88 RoomKit — Layer 2 (MIT)
// 3D acoustic Room, Barron seat acoustics, microphone proximity/EQ, 28 historical consoles,
// live library index verification, and genre Studio Templates (library/studio-templates/).
export { ROOM_MATERIALS, ROOM_LIMITS, estimateRt60, seatAcoustics, micProximity, applyMicEq } from './acoustics.mjs';
export {
  loadConsoles,
  loadMics,
  loadLibraryIndex,
  validateStudioTemplate,
  verifyStudioTemplate,
  loadStudioTemplates,
  loadStudioTemplate,
  templateToSpl,
} from './templates.mjs';
export { ROOM_GOALS, createRoomPart } from './part.mjs';
