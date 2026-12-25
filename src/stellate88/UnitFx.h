// The effects as units (UnitFx.cpp): what the graph has to know of them, which is what they cost.
#pragma once
#include "Unit.h"

namespace s88 {
namespace unit {

constexpr int fxHeavySlots = 8, fxHeavyMost = 4; // a heavy effect takes eight slots or more, and a track holds four of them
int fxSlots(int cycles);                         // an insert's price (INS_COST) in slots
// SET: its settings as they are, in their order; one that a cord turns, at its most
bool fxHeavy(const Decl&, const Json& config, const float* set);
// how late it is by itself, in samples: the block it gathers and a look-ahead of its own
int fxLate(const Decl&, const Json& config, const float* set, double sr);
int fxSetting(const std::string& port); // "p3": 2, or -1
const std::vector<const Decl*>& fxDecls();

} // namespace unit
} // namespace s88
