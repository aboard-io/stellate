// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "World.h"
#include "Airbed.h"
#include "Fan.h"

namespace s88 {
namespace tabletop {
constexpr int KINDS = 4;
inline const Kind KIND[KINDS] = {
    { "airbed", dials::airbed::LIST, 13, 62.f, 96.f, 38.f, 3800.f, 0, 1, []() -> Thing* { return new Airbed(); } },
    { "fan", dials::fan::LIST, 8, 22.f, 30.f, 42.f, 2400.f, 1, 1, []() -> Thing* { return new Fan(); } },
    { "in", nullptr, 0, 14.f, 12.f, 20.f, 1800.f, 0, 1, nullptr },
    { "out", nullptr, 0, 9.f, 6.f, 5.f, 600.f, 1, 0, nullptr },
};
} // namespace tabletop
} // namespace s88
