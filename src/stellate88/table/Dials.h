// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "Thing.h"

namespace s88 {
namespace tabletop {
namespace dials {
struct fan {
    enum { SPEED, NEAR, SWEEP, WIDE, BLADES, WEIGHT, AIR, KEYS };
    static constexpr Dial LIST[] = {
        { "SPEED", LINEAR, 0.f, 25.f, 64.f },
        { "NEAR", LINEAR, 0.f, 100.f, 70.f },
        { "SWEEP", CHOICE, 0.f, 4.f, 0.f },
        { "WIDE", LINEAR, 0.f, 160.f, 50.f },
        { "BLADES", CHOICE, 3.f, 5.f, 0.f },
        { "WEIGHT", EXP, 0.05f, 8.f, 40.f },
        { "AIR", LINEAR, 0.f, 100.f, 15.f },
        { "KEYS", SWITCH, 0.f, 1.f, 0.f },
    };
};
struct the_drop {
    enum { HEIGHT, DROP, LANDS, FELT, ROOT, STRINGS, RING, DRY, CRASH };
    static constexpr Dial LIST[] = {
        { "HEIGHT", LINEAR, 15.f, 180.f, 30.f },
        { "DROP", SWITCH, 0.f, 1.f, 0.f },
        { "LANDS", CHOICE, 0.f, 100.f, 0.f },
        { "FELT", CHOICE, 0.f, 4.f, 25.f },
        { "ROOT", CHOICE, 0.f, 11.f, 0.f },
        { "STRINGS", LINEAR, 0.f, 100.f, 40.f },
        { "RING", EXP, 0.5f, 20.f, 72.f },
        { "DRY", LINEAR, 0.f, 100.f, 100.f },
        { "CRASH", LINEAR, 0.f, 100.f, 70.f },
    };
};
} // namespace dials
} // namespace tabletop
} // namespace s88
