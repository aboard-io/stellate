// The clavkeys's harp, for its sound (StruckKeys.cpp) and its thing on the Table (table/Clavkeys.h); ui/table/things/clavkeys/look.js has the
// same numbers. cm: x from the player to the back, y from the bass to the treble. A string runs from its anvil, under its key, aslant to a
// bridge that is one straight bar. Its lengths and slants are chosen, not measured (docs/TABLE-MODELS.md).
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace clavharp {
constexpr float LOW = 29, HIGH = 88, APART = 1.371f, ANVIL = -1, LONG = 74, SHORT = 14, STEEP = 3.87f, LESS = 2.4f;
inline float place(float key) { return std::clamp((key - LOW) / (HIGH - LOW), 0.f, 1.f); }
inline float across(float key) { return (key - (LOW + HIGH) / 2) * APART; }
struct Way { float x, y; }; // of length one: which way a string lies
inline Way way(float key) {
    const float t = STEEP + (LESS - STEEP) * place(key), l = float(std::sqrt(1 + double(t) * t));
    return { 1 / l, t / l };
}
// from the anvil to the bridge
inline float length(float key) {
    const Way a = way(LOW), b = way(HIGH), w = way(key);
    const float x = LONG * a.x, y = across(LOW) + LONG * a.y, dx = SHORT * b.x - x, dy = across(HIGH) + SHORT * b.y - y, from = across(std::clamp(key, LOW, HIGH));
    return (x * dy - (y - from) * dx) / (w.x * dy - w.y * dx);
}
} // namespace clavharp
} // namespace s88
