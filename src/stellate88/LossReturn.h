// The four returns share one stereo output. Keep protection outside the
// copying path, so the source, comparisons and printed takes stay exact.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
class LossReturn {
public:
    bool ringing() const { return std::abs(dcL) + std::abs(dcR) > 1e-9; }
    void resetDC() { dcL = dcR = 0; }
    void reset() { resetDC(); dry = -1; }
    // Slew monitor changes over at most 5 ms, independent of block size.
    void monitor(float* l, float* r, int n, double sr, float gain) {
        if (dry < 0) dry = gain;
        if (gain == 1 && dry == 1) return;
        const float step = float(200 / sr);
        for (int i=0; i<n; ++i) {
            dry += std::clamp(gain-dry, -step, step);
            l[i] *= dry;
            r[i] *= dry;
        }
    }
    void mix(const float* left, const float* right, float* mainL, float* mainR, int n, double sr) {
        const double pole = 1 - s88m::exp(-6.283185307179586 * 5 / sr);
        for (int i = 0; i < n; ++i) {
            const double l = removeDC(left[i], dcL, pole);
            const double r = removeDC(right[i], dcR, pole);
            // A shared soft knee preserves the stereo image under overload.
            const double peak = std::max(std::abs(l), std::abs(r));
            const double gain = peak <= .9 ? 1 : (1 - .1 / (1 + 10 * (peak - .9))) / peak;
            mainL[i] += float(l * gain);
            mainR[i] += float(r * gain);
        }
    }
private:
    float dry = -1;
    double dcL = 0, dcR = 0;
    static double removeDC(float in, double& dc, double pole) {
        if (!std::isfinite(in)) { dc = 0; return 0; }
        const double diff = std::clamp(double(in), -8., 8.) - dc;
        dc += pole * diff;
        return diff;
    }
};
} // namespace s88
