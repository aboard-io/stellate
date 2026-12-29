// Scalar guards shared by instruments and their players.
#pragma once
#include <cmath>

namespace s88::kind {
inline float snap0(float v) { return !std::isfinite(v) || std::fabs(v) < 1e-20f ? 0.f : v; }
inline float finiteSample(float v) { return std::isfinite(v) ? v : 0.f; }
inline double safeHz(double hz) { return !std::isfinite(hz) || hz <= 0 ? 440. : hz < 1 ? 1. : hz > 24000 ? 24000. : hz; }
} // namespace s88::kind
