#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <type_traits>

namespace s88 {
// The Room has 16-bit pages. Loop Lab uses the same units and rounding
// but retains the high bits of a hot take through every generation.
template<class T> inline T copyWord(double x) {
    if constexpr (std::is_same_v<T,float>) return float(std::round(x));
    else return int16_t(std::clamp(std::lround(x), -32768L, 32767L));
}
}
