// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again
#pragma once
#include "World.h"
#include "Airbed.h"
#include "Ball.h"
#include "Fan.h"
#include "Harp.h"
#include "Tape.h"
#include "TheDrop.h"

namespace s88 {
namespace tabletop {
constexpr int KINDS = 8;
inline const Kind KIND[KINDS] = {
    { "airbed", dials::airbed::LIST, 13, 62.f, 96.f, 38.f, 3800.f, 0, 1, []() -> Thing* { return new Airbed(); } },
    { "ball", dials::ball::LIST, 7, 20.f, 20.f, 40.f, 1900.f, 0, 1, []() -> Thing* { return new Ball(); } },
    { "fan", dials::fan::LIST, 8, 22.f, 30.f, 42.f, 2400.f, 1, 1, []() -> Thing* { return new Fan(); } },
    { "harp", dials::harp::LIST, 17, 20.f, 66.f, 14.f, 2100.f, 1, 1, []() -> Thing* { return new Harp(); } },
    { "in", nullptr, 0, 14.f, 12.f, 20.f, 1800.f, 0, 1, nullptr },
    { "out", nullptr, 0, 9.f, 6.f, 5.f, 600.f, 1, 0, nullptr },
    { "tape", nullptr, 0, 11.f, 15.f, 7.f, 1500.f, 1, 1, []() -> Thing* { return new Tape(); } },
    { "the-drop", dials::the_drop::LIST, 9, 150.f, 148.f, 240.f, 290000.f, 1, 1, []() -> Thing* { return new TheDrop(); } },
};
} // namespace tabletop
} // namespace s88
