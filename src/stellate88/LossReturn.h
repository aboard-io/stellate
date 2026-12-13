// The four returns share one stereo output. Keep protection outside the
// copying path, so the source, comparisons and printed takes stay exact.
#pragma once
#include <algorithm>
#include <cmath>

namespace s88 {
class LossReturn {
public:
    void reset() { dcL = dcR = 0; }
    void mix(const float* left, const float* right, float* mainL, float* mainR, int n, double sr) {
        const double pole = 1 - std::exp(-6.283185307179586 * 5 / sr);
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
    double dcL = 0, dcR = 0;
    static double removeDC(float in, double& dc, double pole) {
        if (!std::isfinite(in)) { dc = 0; return 0; }
        const double diff = std::clamp(double(in), -8., 8.) - dc;
        dc += pole * diff;
        return diff;
    }
};
} // namespace s88
