// The oscillator library's cycles (OscLib.h, docs/STELLATE88.md section 31): each frame drawn at 8192 points, taken
// to its harmonics (a radix-2 FFT), and made again at each mip level from the harmonics that level keeps.
#include "OscLib.h"
#include "S88Fft.h"
#include <cmath>
#include <complex>
#include <cstdint>
#include <mutex>
#include "Maths.h"

namespace s88 {

const double SUPERSAW_OFF[7] = { -0.11002313, -0.06288439, -0.01952356, 0, 0.01991221, 0.06216538, 0.10745242 };

namespace {
constexpr double TAU = 6.28318530717958647692;
constexpr int NB = 8192;

double fold(double x) { double t = (x + 1) / 4; t -= std::floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; }
// 8-bit chip words
int u8(double x) { return std::clamp(int(x * 256), 0, 255); }
int sin8(double x) { return std::clamp(int(std::lround(127.5 + 127.5 * s88m::sin(TAU * x))), 0, 255); }
int tri8(double x) { return std::clamp(int(x < 0.5 ? x * 512 : 511.99 - x * 512), 0, 255); }

// frame i of a library wave at phase x (0..1), any scale (the spectrum is normalised)
double shapeAt(int w, int i, double x) {
    switch (w) {
    case W_HALFSINE: return std::max(0.0, s88m::sin(TAU * x));
    case W_FULLSINE: return std::fabs(s88m::sin(TAU / 2 * x));
    case W_TRISAWM: { static const double A[5] = { 0.5, 0.65, 0.8, 0.92, 1.0 }; const double a = A[i]; return x < a ? -1 + 2 * x / a : 1 - 2 * (x - a) / (1 - a); }
    case W_PARABOLIC: return (2 * x - 1) * (2 * x - 1);
    case W_EXPO: { static const double C[4] = { 1, 2.5, 5, 9 }; const double c = C[i]; return (s88m::exp(c * x) - 1) / (s88m::exp(c) - 1); }
    case W_LOG: { static const double C[4] = { 1, 2.5, 5, 9 }; const double c = C[i]; return s88m::log1p((s88m::exp(c) - 1) * x) / c; }
    case W_STEP4: case W_STEP8: case W_STEP16: {
        const int n = w == W_STEP4 ? 4 : w == W_STEP8 ? 8 : 16;
        return s88m::sin(TAU * (std::floor(x * n) + 0.5) / n);
    }
    case W_ORGAN: { // nine drawbars over a cycle of the 16': 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3', 1'; 3 dB a step
        static const int H[9] = { 1, 3, 2, 4, 6, 8, 10, 12, 16 };
        static const char* const REG[5] = { "008000000", "888000000", "838000000", "008888000", "888888888" };
        double y = 0;
        for (int d = 0; d < 9; ++d) { const int lv = REG[i][d] - '0'; if (lv > 0) y += s88m::pow(10.0, -3.0 * (8 - lv) / 20) * s88m::sin(TAU * H[d] * x); }
        return y;
    }
    case W_FORMANT: { // a vowel's formants on the harmonics of a 130 Hz note: A, E, I, O, U
        static const double F[5][3] = { { 730, 1090, 2440 }, { 530, 1840, 2480 }, { 270, 2290, 3010 }, { 570, 840, 2410 }, { 300, 870, 2240 } };
        double y = 0;
        for (int h = 1; h < 40; ++h) {
            const double f = 130.0 * h;
            double a = 0;
            for (int q = 0; q < 3; ++q) { const double d = (f - F[i][q]) / (90 + 40 * q); a += s88m::exp(-d * d) / (1 + q); }
            y += (a + 0.02 / h) * s88m::cos(TAU * h * x);
        }
        return y;
    }
    case W_BITWISE: { // the 8-bit chips' logic on a ramp, a triangle and a sine
        const int a = u8(x), t = tri8(x), s = sin8(x);
        switch (i) {
        case 0: return a ^ t;
        case 1: return a & ((a * 3) & 255);
        case 2: return a ^ (a >> 1);
        case 3: return (s & 0xF0) | (a & 0x0F);
        case 4: return (a * (a >> 3)) & 255;
        default: return t ^ s;
        }
    }
    case W_ALU: { // its arithmetic, the carry dropped
        const int a = u8(x), t = tri8(x), s = sin8(x);
        switch (i) {
        case 0: return (s + a) & 255;
        case 1: return (s * 2) & 255;
        case 2: return (t * 3) & 255;
        case 3: return (s - a) & 255;
        case 4: return (a + (a >> 1) + (s >> 2)) & 255;
        default: return (s * 3 + t) & 255;
        }
    }
    case W_FOLD: { static const double G[6] = { 1, 1.5, 2.2, 3, 4.5, 6 }; return fold(G[i] * s88m::sin(TAU * x)); }
    default: return s88m::sin(TAU * x);
    }
}
int framesOf(int w) {
    switch (w) {
    case W_TRISAWM: case W_ORGAN: case W_FORMANT: return 5;
    case W_EXPO: case W_LOG: return 4;
    case W_BITWISE: case W_ALU: case W_FOLD: return 6;
    default: return 1;
    }
}

} // namespace

OscLib::OscLib() { for (int w = W_LIB0; w <= W_LIB1; ++w) count[w] = framesOf(w); }

void OscLib::need(int w) {
    if (w < W_LIB0 || w > W_LIB1 || rows[w].load(std::memory_order_acquire) != nullptr) return;
    static auto* one = new std::mutex(); // (two engines may open songs at once; both play from this library)
    const std::lock_guard<std::mutex> only(*one);
    static std::unique_ptr<float[]> kept[W_COUNT];
    if (kept[w]) return;
    std::unique_ptr<float[]> made(new float[size_t(count[w]) * perFrame]());
    std::vector<std::complex<double>> a(NB);
    const FftPlan fwdPlan(NB);
    std::vector<FftPlan> invPlans(levels);
    for (int l = 0; l < levels; ++l) invPlans[size_t(l)].init(size(l));
    for (int i = 0; i < count[w]; ++i) {
        for (int j = 0; j < NB; ++j) a[size_t(j)] = shapeAt(w, i, double(j) / NB);
        fwdPlan.run(a, false, false);
        float* out = made.get() + size_t(i) * perFrame;
        double peak = 0;
        for (int l = 0; l < levels; ++l) {
            const int n = size(l), H = std::min(H0 >> l, n / 2 - 1);
            std::vector<std::complex<double>> b(static_cast<size_t>(n));
            for (int h = 1; h <= H; ++h) { b[size_t(h)] = a[size_t(h)] / double(NB); b[size_t(n - h)] = a[size_t(NB - h)] / double(NB); }
            invPlans[size_t(l)].run(b, true, false);
            float* t = out + offset(l);
            for (int j = 0; j < n; ++j) t[j] = float(b[size_t(j)].real());
            if (l == 0) for (int j = 0; j < n; ++j) peak = std::max(peak, std::fabs(b[size_t(j)].real()));
        }
        const float g = peak > 0 ? float(1 / peak) : 1.f; // (every level at the scale of the whole cycle)
        for (int j = 0; j < perFrame; ++j) out[j] *= g;
    }
    rows[w].store(made.get(), std::memory_order_release);
    kept[w] = std::move(made);
}

OscLib& oscLib() {
    static auto* L = new OscLib();
    return *L;
}

} // namespace s88
