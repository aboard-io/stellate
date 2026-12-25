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
} // namespace dials
} // namespace tabletop
} // namespace s88
