// The engine's anti-aliasing: the antiderivative table (Antialias.h has the rest).
#include "Antialias.h"
#include "Maths.h"
#include <cmath>

namespace s88 {
namespace isd {

LogCoshTable::LogCoshTable() {
    for (int i = 0; i < N + 2; ++i) {
        const double x = double(i) / double(scale);
        // log cosh x = x - log 2 + log1p(exp(-2x)), exact to the last digit at every x
        F[i] = float(x - 0.6931471805599453 + s88m::log1p(s88m::exp(-2 * x)));
        T[i] = float(s88m::tanh(x));
    }
}
const LogCoshTable logCoshTable;

FineStep::FineStep() {
    constexpr double PI = 3.14159265358979323846, BETA = 6.8, CUT = 0.448;
    const auto i0 = [](double x) { double s = 1, t = 1; for (int k = 1; k < 40; ++k) { t *= (x / (2 * k)) * (x / (2 * k)); s += t; } return s; };
    const auto h = [&](double x) { // the kernel, x samples from its middle
        const double r = x / HALF, w = r * r >= 1 ? 0 : i0(BETA * std::sqrt(1 - r * r)) / i0(BETA), y = 2 * PI * CUT * x;
        return w * 2 * CUT * (std::fabs(y) < 1e-9 ? 1 : s88m::sin(y) / y);
    };
    double sum = 0;
    double acc[HALF * OS + 1] = {}; // the integral from -HALF to -i / OS (Simpson, a step at a time from the far end)
    for (int i = HALF * OS - 1; i >= 0; --i) {
        const double a = double(i) / OS, b = double(i + 1) / OS;
        sum += (h(a) + 4 * h((a + b) / 2) + h(b)) / (6 * OS);
        acc[i] = sum;
    }
    for (int i = 0; i <= HALF * OS; ++i) c[i] = float(acc[i] * 0.5 / sum); // (a whole step is 1: a half at its middle)
    double tail = 0;
    for (int i = HALF * OS - 1; i >= 0; --i) { tail += (acc[i] + acc[i + 1]) * 0.25 / sum / OS; g[i] = float(tail); }
}
const FineStep fineStep;

} // namespace isd
} // namespace s88
