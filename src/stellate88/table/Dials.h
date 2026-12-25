// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "Thing.h"

namespace s88 {
namespace tabletop {
namespace dials {
struct ball {
    enum { BAT, PUSH, EASY, SKIN, TUNE, RING, HARD };
    static constexpr Dial LIST[] = {
        { "BAT", EXP, 0.2f, 40.f, 80.f },
        { "PUSH", LINEAR, 0.f, 100.f, 55.f },
        { "EASY", SWITCH, 0.f, 1.f, 100.f },
        { "SKIN", CHOICE, 0.f, 3.f, 0.f },
        { "TUNE", EXP, 0.5f, 2.f, 50.f },
        { "RING", EXP, 0.03f, 3.f, 45.f },
        { "HARD", LINEAR, 0.f, 100.f, 45.f },
    };
};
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
