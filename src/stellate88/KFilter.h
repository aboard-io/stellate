#pragma once
#include "Maths.h"
#include <cmath>
namespace s88 {
// BS.1770's K weighting (a shelf, then a high pass), worked out for the rate from the analogue filters
struct KFilter {
    double b[2][3] = {}, a[2][2] = {}, z[2][2] = {};
    explicit KFilter(double sr = 48000) {
        {
            const double K = s88m::tan(M_PI * 1681.974450955533 / sr), Q = 0.7071752369554196, Vh = s88m::pow(10.0, 3.999843853973347 / 20), Vb = s88m::pow(Vh, 0.4996667741545416);
            const double n = 1 + K / Q + K * K;
            b[0][0] = (Vh + Vb * K / Q + K * K) / n; b[0][1] = 2 * (K * K - Vh) / n; b[0][2] = (Vh - Vb * K / Q + K * K) / n;
            a[0][0] = 2 * (K * K - 1) / n; a[0][1] = (1 - K / Q + K * K) / n;
        }
        {
            const double K = s88m::tan(M_PI * 38.13547087602444 / sr), Q = 0.5003270373238773, n = 1 + K / Q + K * K;
            b[1][0] = 1; b[1][1] = -2; b[1][2] = 1;
            a[1][0] = 2 * (K * K - 1) / n; a[1][1] = (1 - K / Q + K * K) / n;
        }
    }
    double run(double x) {
        for (int k = 0; k < 2; ++k) {
            const double y = b[k][0] * x + z[k][0];
            z[k][0] = b[k][1] * x - a[k][0] * y + z[k][1];
            z[k][1] = b[k][2] * x - a[k][1] * y;
            for (double& v : z[k]) {
                if (!std::isfinite(v)) { for (auto& pair:z) pair[0]=pair[1]=0; return 0; }
                if (std::max(std::abs(z[k][0]),std::abs(z[k][1]))<1e-60) z[k][0]=z[k][1]=0;
            }
            x = y;
        }
        return std::isfinite(x) ? x : 0;
    }
};

}
