// Generated from ui/transitions by tools/spl_transitions.mjs
inline constexpr int RM_COUNT = 25;
inline constexpr const char* REMIX_MODES[RM_COUNT] = { "STUTTER", "SLOWDOWN", "SPEED UP", "HALF TIME", "DOUBLE TIME", "REVERSE", "SHUFFLE", "SCRATCH", "GATE", "BUILD", "ECHO OUT", "FILTER DROP", "PICKUP", "AUTO", "CHOPPER", "SPLICER", "BRAKE", "BOUNCE", "BACKSPIN", "VAPOUR", "TRIPWIRE", "RATCHET", "TAKEOFF", "BREATH", "DROPIFY" };
inline constexpr TxOp TX_OPS[] = { { "STUTTER", RM_STUTTER }, { "SLOWDOWN", RM_SLOWDOWN }, { "SPEEDUP", RM_SPEEDUP }, { "HALF", RM_HALF }, { "DOUBLE", RM_DOUBLE }, { "REVERSE", RM_REVERSE }, { "SHUFFLE", RM_SHUFFLE }, { "SCRATCH", RM_SCRATCH }, { "GATE", RM_GATE }, { "BUILD", RM_BUILD }, { "ECHOOUT", RM_ECHOOUT }, { "FILTERDROP", RM_FILTERDROP }, { "PICKUP", RM_PICKUP }, { "AUTO", RM_AUTO }, { "CHOPPER", RM_CHOPPER }, { "SPLICER", RM_SPLICER }, { "DRY", RM_DRY }, { "REST", RM_REST } };
inline constexpr TxProgram TX_PROGRAMS[RM_COUNT] = {
    { 1, 1, { { RM_STUTTER, 1 } } }, // STUTTER
    { 1, 1, { { RM_SLOWDOWN, 1 } } }, // SLOWDOWN
    { 1, 1, { { RM_SPEEDUP, 1 } } }, // SPEED UP
    { 1, 1, { { RM_HALF, 1 } } }, // HALF TIME
    { 1, 1, { { RM_DOUBLE, 1 } } }, // DOUBLE TIME
    { 1, 1, { { RM_REVERSE, 1 } } }, // REVERSE
    { 1, 1, { { RM_SHUFFLE, 1 } } }, // SHUFFLE
    { 1, 1, { { RM_SCRATCH, 1 } } }, // SCRATCH
    { 1, 1, { { RM_GATE, 1 } } }, // GATE
    { 1, 1, { { RM_BUILD, 1 } } }, // BUILD
    { 1, 1, { { RM_ECHOOUT, 1 } } }, // ECHO OUT
    { 1, 1, { { RM_FILTERDROP, 1 } } }, // FILTER DROP
    { 1, 1, { { RM_PICKUP, 1 } } }, // PICKUP
    { 1, 1, { { RM_AUTO, 1 } } }, // AUTO
    { 1, 1, { { RM_CHOPPER, 1 } } }, // CHOPPER
    { 1, 1, { { RM_SPLICER, 1 } } }, // SPLICER
    { 2, 4, { { RM_SLOWDOWN, 3 }, { RM_REST, 1 } } }, // BRAKE
    { 4, 4, { { RM_HALF, 1 }, { RM_DOUBLE, 1 }, { RM_HALF, 1 }, { RM_DOUBLE, 1 } } }, // BOUNCE
    { 2, 4, { { RM_SCRATCH, 1 }, { RM_REVERSE, 3 } } }, // BACKSPIN
    { 2, 2, { { RM_FILTERDROP, 1 }, { RM_ECHOOUT, 1 } } }, // VAPOUR
    { 3, 4, { { RM_GATE, 2 }, { RM_CHOPPER, 1 }, { RM_REST, 1 } } }, // TRIPWIRE
    { 3, 4, { { RM_HALF, 1 }, { RM_STUTTER, 1 }, { RM_BUILD, 2 } } }, // RATCHET
    { 3, 4, { { RM_SPEEDUP, 2 }, { RM_DOUBLE, 1 }, { RM_ECHOOUT, 1 } } }, // TAKEOFF
    { 3, 4, { { RM_DRY, 2 }, { RM_REST, 1 }, { RM_PICKUP, 1 } } }, // BREATH
    { 3, 16, { { RM_DRY, 9 }, { RM_BUILD, 5 }, { RM_REST, 2 } } }, // DROPIFY
};
