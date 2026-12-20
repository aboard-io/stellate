#pragma once
#include <algorithm>
#include <cmath>

namespace s88::consoleColor {
// A matched pair at the summing junction. E(x) = x sqrt(1 + k x²).
// D(E(x)) = x, but D(E(x) + E(y)) couples simultaneous peaks.
// Only a source receives the input soft knee. A unity subgroup therefore
// decodes and re-encodes without accumulating more saturation.
inline float encode(float x, float k, bool source = true) {
    const float u = k * x * x;
    const float knee = source ? 0.35f * u : 0.f;
    return x * (std::sqrt(1.f + knee + u) / (1.f + knee));
}
inline float decode(float x, float k) {
    return x * std::sqrt(2.f / (1.f + std::sqrt(1.f + 4.f * k * x * x)));
}
inline void receive(float* left, float* right, const float* drive, int n) {
    if (!drive) return;
    for (int i = 0; i < n; ++i) {
        left[i] = decode(left[i], drive[i]);
        right[i] = decode(right[i], drive[i]);
    }
}
// Shared per-sample control for all strips, groups and returns. A short slew
// on the amount prevents clicks and reaches exact digital bypass at zero.
struct Ramp {
    float value = -1.f;
    const float* render(float* dst, int n, float amount, double rate) {
        const float target = std::clamp(amount * 0.01f, 0.f, 1.f);
        if (value < 0.f) value = target;
        if (target <= 0.f && value <= 0.f) return nullptr;
        const float step = float(1. / (0.015 * rate));
        for (int i = 0; i < n; ++i) {
            value += std::clamp(target - value, -step, step);
            dst[i] = 4.f * value * value;
        }
        return dst;
    }
};
} // namespace s88::consoleColor
