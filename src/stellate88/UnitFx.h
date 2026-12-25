// The effects as units (UnitFx.cpp): what the graph has to know of them, which is what they cost.
#pragma once
#include "Unit.h"

namespace s88 {
namespace unit {

constexpr int fxHeavySlots = 8, fxHeavyMost = 4; // a heavy effect takes eight slots or more, and a rack holds four of them
int fxSlots(int cycles);                         // an insert's price (INS_COST) in slots
bool fxHeavy(const Decl&, const Json& config);
const std::vector<const Decl*>& fxDecls();

} // namespace unit
} // namespace s88
