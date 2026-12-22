// The converters' models: LADDER and 8-BIT (Converter.h; spec section 20).
#include "Converter.h"
#include <algorithm>
#include "Maths.h"

namespace s88 {
namespace isd {

namespace {
constexpr double SIGMA = 8e-5;     // the ladder's resistors: each bit's weight off by this, relative (one sigma)
constexpr double SKEW = 3e-4;        // each bit's switching skew, in samples of 48 kHz (one sigma, about 6 ns)
constexpr float NOISE = 2.7e-5f;     // the noise per tick, uniform +-: -96 dBFS RMS
constexpr float TONE = 3.2e-6f;      // the clock's feedthrough, a square at the clock over 4: -110 dBFS
constexpr double FILTER_HZ = 17500, FILTER_Q = 1.0, POLE_HZ = 22000;
constexpr float LIFT = 0.082f;    // the droop's correction: +1 dB at 10 kHz, +1.8 at 15
constexpr float QUIET = 1e-7f;
// 8-BIT: looser resistors, a lower filter, a louder floor
constexpr double SIGMA8 = 2e-3, SKEW8 = 6e-4;
constexpr float NOISE8 = 8.7e-4f, TONE8 = 1e-4f;
constexpr double FILTER8_HZ = 11000, FILTER8_Q = 0.8, POLE8_HZ = 13000;
constexpr float LIFT8 = 0.05f;

uint64_t mix64(uint64_t x) { // splitmix64, as the voice cards
    x += 0x9E3779B97F4A7C15ull;
    x = (x ^ (x >> 30)) * 0xBF58476D1CE4E5B9ull;
    x = (x ^ (x >> 27)) * 0x94D049BB133111EBull;
    return x ^ (x >> 31);
}
} // namespace

Ladder Ladder::make(int chip) {
    Ladder l;
    uint64_t h = mix64(uint64_t(chip) * 977 + 0xDAC88);
    auto uni = [&h]() { h = mix64(h); return (double(h >> 11) + 0.5) / double(1ull << 53); }; // (0, 1)
    auto gauss = [&]() { const double u = uni(), v = uni(); return std::sqrt(-2 * s88m::log(u)) * s88m::cos(6.283185307179586 * v); };
    double W[16], T[16];
    for (int k = 0; k < 16; ++k) {
        double e = SIGMA * gauss();
        if (k == 15) { // the MSB: every chip has its own crossover, between 0.8 and 2 sigma either way
            const double m = 0.8 + 0.8 * uni();
            e = (uni() < 0.5 ? -m : m) * SIGMA;
        }
        W[k] = std::ldexp(1.0, k) * (1 + e);
        T[k] = SKEW * gauss();
        l.errLsb[k] = float(std::ldexp(1.0, k) * e);
    }
    for (int b = 0; b < 256; ++b) {
        double hi = -W[15], lo = 0, ghi = 0, glo = 0; // the word 0x8000 (the MSB alone) is the ladder's zero
        for (int k = 0; k < 8; ++k)
            if ((b >> k) & 1) { hi += W[k + 8]; lo += W[k]; ghi += W[k + 8] * T[k + 8]; glo += W[k] * T[k]; }
        l.lv[0][b] = float(hi / 16384);
        l.lv[1][b] = float(lo / 16384);
        l.gl[0][b] = float(ghi / 16384);
        l.gl[1][b] = float(glo / 16384);
    }
    return l;
}

Ladder Ladder::make8(int chip) {
    Ladder l;
    uint64_t h = mix64(uint64_t(chip) * 977 + 0xDAC86);
    auto uni = [&h]() { h = mix64(h); return (double(h >> 11) + 0.5) / double(1ull << 53); };
    auto gauss = [&]() { const double u = uni(), v = uni(); return std::sqrt(-2 * s88m::log(u)) * s88m::cos(6.283185307179586 * v); };
    double W[8], T[8];
    for (int k = 0; k < 8; ++k) {
        double e = SIGMA8 * gauss();
        if (k == 7) { const double m = 0.8 + 0.8 * uni(); e = (uni() < 0.5 ? -m : m) * SIGMA8; }
        W[k] = std::ldexp(1.0, k) * (1 + e);
        T[k] = SKEW8 * gauss();
        l.errLsb[k] = float(std::ldexp(1.0, k) * e);
    }
    for (int b = 0; b < 256; ++b) { // (the high byte is the word; 0x80 the ladder's zero; the low byte weighs nothing)
        double v = -W[7], g = 0;
        for (int k = 0; k < 8; ++k) if ((b >> k) & 1) { v += W[k]; g += W[k] * T[k]; }
        l.lv[0][b] = float(v / 64);
        l.gl[0][b] = float(g / 64);
        l.lv[1][b] = 0;
        l.gl[1][b] = 0;
    }
    return l;
}

void Converter::prepare(double sr_, const Ladder* l, int chip_) {
    sr = sr_;
    chip = chip_;
    seed = uint32_t(mix64(uint64_t(chip) + 0x5EED) & 0x7FFFFF) | 1u;
    ph = 0;
    ticks = 0;
    setModel(eight, l);
}

void Converter::setModel(bool eight8, const Ladder* l) {
    eight = eight8;
    lad = l;
    noise = eight ? NOISE8 : NOISE;
    tone = eight ? TONE8 : TONE;
    lift = eight ? LIFT8 : LIFT;
    step = uint64_t(std::llround((eight ? CHIP_CLOCK_86 : CHIP_CLOCK) / sr * 4294967296.0));
    const double fc = std::min(eight ? FILTER8_HZ : FILTER_HZ, 0.45 * sr), fp = std::min(eight ? POLE8_HZ : POLE_HZ, 0.47 * sr);
    const double g = s88m::tan(3.141592653589793 * fc / sr), k = 1 / (eight ? FILTER8_Q : FILTER_Q);
    a1 = float(1 / (1 + g * (g + k)));
    a2 = float(g * a1);
    a3 = float(g * a2);
    const double gp = s88m::tan(3.141592653589793 * fp / sr);
    G1 = float(gp / (1 + gp));
    hang = std::max(1, int(sr / 2));
    reset();
}

void Converter::reset() {
    for (int c = 0; c < 2; ++c) {
        o1[c] = o2[c] = x1[c] = x2[c] = x3[c] = held[c] = pend[c] = g1[c] = s3[c] = 0;
        ic1[c] = ic2[c] = 0;
        code[c] = 32768;
    }
    lfsr = seed;
    awake = 0;
    asleep = true;
}

void Converter::process(float* L, float* R, int i0, int i1, bool live) {
    if (lad == nullptr || i1 <= i0) return;
    if (asleep && !live) { ph += step * uint64_t(i1 - i0); ticks += uint32_t(ph >> 32); ph &= 0xFFFFFFFFull; return; } // (silence in, silence out: the clock runs on)
    float* io[2] = { L, R };
    const double inv = 1.0 / double(step);
    for (int i = i0; i < i1; ++i) {
        const float x[2] = { L[i], R[i] };
        if (asleep) {
            if (x[0] == 0 && x[1] == 0) { ph += step; ticks += uint32_t(ph >> 32); ph &= 0xFFFFFFFFull; continue; }
            asleep = false;
        }
        if (x[0] != 0 || x[1] != 0) awake = hang;
        // the last sample's output (a tick between it and this one corrects it), and this one's so far
        float out[2] = { pend[0] + g1[0], pend[1] + g1[1] };
        float now[2] = { held[0], held[1] };
        g1[0] = g1[1] = 0;
        ph += step;
        const int nt = int(ph >> 32);
        ph &= 0xFFFFFFFFull;
        for (int j = nt - 1; j >= 0; --j) { // each tick, the earliest first: a samples before this one
            const float a = std::min(1.f, float((double(ph) + std::ldexp(double(j), 32)) * inv));
            ++ticks;
            float add = 0;
            if (awake > 0) {
                const uint32_t b = ((lfsr >> 22) ^ (lfsr >> 17)) & 1u;
                lfsr = ((lfsr << 1) | b) & 0x7FFFFFu;
                add = (float(lfsr & 0xFFFF) / 32767.5f - 1) * noise + ((ticks >> 1) & 1 ? tone : -tone);
            }
            for (int c = 0; c < 2; ++c) {
                // the mix at the tick (a sample later, so four points around it: a 4-point cubic)
                const float t = 1 - a, p0 = x3[c], p1 = x2[c], p2 = x1[c], p3 = x[c];
                const float xi = p1 + 0.5f * t * ((p2 - p0) + t * ((2 * p0 - 5 * p1 + 4 * p2 - p3) + t * (3 * (p1 - p2) + p3 - p0)));
                const uint32_t cd = eight ? uint32_t(std::clamp(std::lrint(xi * 64.f), -128L, 127L) + 128) << 8 // (8-BIT: the word in the high byte)
                                          : uint32_t(std::clamp(std::lrint(xi * 16384.f), -32768L, 32767L) + 32768);
                const float lev = lad->level(cd) + add;
                const float A = lad->glitch(cd) - lad->glitch(code[c]);
                code[c] = cd;
                const float d = lev - held[c], b1 = 1 - a;
                out[c] += d * 0.5f * a * a + A * a;  // the step, band-limited (polyBLEP), and the glitch split
                now[c] += d - d * 0.5f * b1 * b1;    // between the two samples around the tick
                g1[c] += A * b1;
                held[c] = lev;
            }
        }
        for (int c = 0; c < 2; ++c) {
            x3[c] = x2[c];
            x2[c] = x1[c];
            x1[c] = x[c];
            pend[c] = now[c];
            // the reconstruction filter (TPT: two poles, then one), then the output amplifier
            // the hold's droop made up (a gentle sin(x)/x lift, symmetric: a sample later), then the filter
            const float e = (1 + 2 * lift) * o1[c] - lift * (o2[c] + out[c]);
            o2[c] = o1[c];
            o1[c] = out[c];
            const float v3 = e - ic2[c], v1 = a1 * ic1[c] + a2 * v3, v2 = ic2[c] + a2 * ic1[c] + a3 * v3;
            ic1[c] = 2 * v1 - ic1[c];
            ic2[c] = 2 * v2 - ic2[c];
            const float u = (v2 - s3[c]) * G1, y = u + s3[c];
            s3[c] = y + u;
            io[c][i] = opAmp(y);
        }
        if (awake > 0) --awake;
        else if (code[0] == 32768 && code[1] == 32768 && held[0] == 0 && held[1] == 0 && x1[0] == 0 && x1[1] == 0 && o1[0] == 0 && o1[1] == 0 && o2[0] == 0 && o2[1] == 0 && x2[0] == 0 && x2[1] == 0 && std::fabs(pend[0]) + std::fabs(pend[1]) + std::fabs(g1[0]) + std::fabs(g1[1]) < QUIET
                 && std::fabs(s3[0]) + std::fabs(s3[1]) < QUIET && std::fabs(ic1[0]) + std::fabs(ic2[0]) + std::fabs(ic1[1]) + std::fabs(ic2[1]) < QUIET) {
            reset(); // asleep: the chip's output is silent until the voices play again (its clock runs on)
        }
    }
}

} // namespace isd
} // namespace s88
