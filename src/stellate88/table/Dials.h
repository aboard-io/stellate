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
struct harp {
    enum { BOTTLE, PRESS, SLIDE, RING, WEIGHT, COUNT, TUNED, LOW, THICK, RINGS, KEYS, HARD, DRAUGHT, TOUCH, TAPE, WOOD, HEARS };
    static constexpr Dial LIST[] = {
        { "BOTTLE", LINEAR, 0.f, 24.f, 0.f },
        { "PRESS", LINEAR, 0.f, 100.f, 100.f },
        { "SLIDE", EXP, 0.01f, 2.f, 45.f },
        { "RING", LINEAR, 2.f, 98.f, 34.f },
        { "WEIGHT", EXP, 4.f, 8000.f, 8.f },
        { "COUNT", CHOICE, 5.f, 7.f, 50.f },
        { "TUNED", CHOICE, 0.f, 3.f, 67.f },
        { "LOW", CHOICE, 2.f, 5.f, 33.f },
        { "THICK", EXP, 0.02f, 0.125f, 50.f },
        { "RINGS", EXP, 0.3f, 25.f, 70.f },
        { "KEYS", CHOICE, 0.f, 2.f, 100.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
        { "DRAUGHT", LINEAR, 0.f, 400.f, 0.f },
        { "TOUCH", LINEAR, 0.f, 100.f, 0.f },
        { "TAPE", LINEAR, 0.f, 60.f, 40.f },
        { "WOOD", LINEAR, 0.f, 100.f, 65.f },
        { "HEARS", LINEAR, 0.f, 100.f, 50.f },
    };
};
} // namespace dials
} // namespace tabletop
} // namespace s88
