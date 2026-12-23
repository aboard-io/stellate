// BBD (Bbd.h; docs/STELLATE88.md section 66): the bucket-brigade line, its clock, filters, compander and clip.
#include "Bbd.h"
#include "FilterLib.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
constexpr double PI_D = 3.14159265358979323846;
inline double logRange(double lo, double hi, float p) { return lo * s88m::pow(hi / lo, double(std::clamp(p, 0.f, 100.f)) / 100); }
} // namespace

int Bbd::stagesOf(int m) { return m == ECHO ? 4096 : m == FLANGE ? 1024 : 256; }

double Bbd::bandwidthOf(double clockHz, double rate) { return std::min({ 0.38 * clockHz, 0.45 * rate, 18000.0 }); }

double Bbd::timeOf(int m, float t) {
    switch (m) {
    case ECHO: return logRange(0.03, 0.7, t);
    case FLANGE: return logRange(0.0003, 0.01, t);
    default: return logRange(0.0015, 0.008, t);
    }
}

double Bbd::rateOf(int m, float r) {
    static const double HZ[MODES] = { 0.5, 0.83, 8.0, 0.6, 0.25 };
    return HZ[std::clamp(m, 0, MODES - 1)] * s88m::exp2((double(std::clamp(r, 0.f, 100.f)) - 50) / 50 * 3);
}

double Bbd::depthOf(int m, float dp, double base) {
    const double k = double(std::clamp(dp, 0.f, 100.f)) / 50; // (50: the mode's own)
    double sw;
    switch (m) {
    case CHORUS_I: sw = 0.0012 * k; break;
    case CHORUS_II: sw = 0.0018 * k; break;
    case CHORUS_I_II: sw = 0.00015 * k; break;
    case ECHO: sw = base * 0.002 * k; break; // (the clock's wow)
    default: sw = base * 0.45 * k; break;    // FLANGE: up to 0.9 of its time
    }
    return std::min(sw, base * 0.9);
}

void Bbd::prepare(double rate, double maxSec) {
    sr = rate;
    line.assign(size_t(rate * maxSec) + 8, 0.f);
    kA = float(1 - s88m::exp(-1 / (0.004 * rate)));  // the followers: 4 ms up,
    kR = float(1 - s88m::exp(-1 / (0.040 * rate)));  // 40 ms down (the pump: the expander a little behind the compressor)
    reset();
}

void Bbd::reset() {
    std::fill(line.begin(), line.end(), 0.f);
    w = 0;
    for (Biq* b : { &in[0], &in[1], &out[0], &out[1], &out2[0], &out2[1] }) b->z1 = b->z2 = 0;
    envC = envE = envE2 = 0;
    lfo = whPh = 0;
    rs = 0x1234567u;
    last = 0;
    ctlCount = 0;
    left = 0;
    d = dTarget = 0.005;
    mode = -1;
    filters(bandwidthOf(fc, sr));
}

// the anti-alias filters, in and out: two Butterworth sections each (24 dB an octave) at hz
void Bbd::filters(double hz) {
    bw = std::min(hz, 0.45 * sr);
    const double K = s88m::tan(PI_D * bw / sr), K2 = K * K;
    static const double Q[2] = { 0.5411961, 1.3065630 };
    for (int s = 0; s < 2; ++s) {
        const double nm = 1 / (1 + K / Q[s] + K2);
        Biq& a = in[s];
        a.b0 = float(K2 * nm); a.b1 = 2 * a.b0; a.b2 = a.b0;
        a.a1 = float(2 * (K2 - 1) * nm); a.a2 = float((1 - K / Q[s] + K2) * nm);
        Biq& b = out[s];
        for (Biq* o : { &b, &out2[s] }) { o->b0 = a.b0; o->b1 = a.b1; o->b2 = a.b2; o->a1 = a.a1; o->a2 = a.a2; }
    }
}

void Bbd::set(int st, double delaySec, int ramp) {
    stages = std::max(16, st);
    const double dMax = double(line.size() - 4) / sr, dMin = 2 / sr;
    dTarget = std::clamp(delaySec, dMin, dMax);
    if (ramp > 0 && dTarget != d) { dStep = (dTarget - d) / ramp; left = ramp; }
    else { d = dTarget; left = 0; fc = clockFor(stages, d); filters(bandwidthOf(fc, sr)); ctlCount = 0; }
}

float Bbd::tick(float x) {
    if (left > 0) { d += dStep; if (--left == 0) d = dTarget; }
    if (++ctlCount >= 16) { ctlCount = 0; fc = clockFor(stages, d); filters(bandwidthOf(fc, sr)); } // (the band follows the clock)
    // into the chip: the anti-alias filter, the compressor (2:1 about REF), the line's headroom
    const float u = in[1].run(in[0].run(x));
    const float a = std::fabs(u);
    envC += (a - envC) * (a > envC ? kA : kR);
    float c = isd::fl::sat(u * std::sqrt(REF / std::max(envC, 1e-4f)));
    // the line's hiss, and the clock leaking through (folded down to where the converter hears it)
    rs = rs * 1664525u + 1013904223u;
    const float nz = float(int32_t(rs) >> 8) * (1.f / 8388608.f);
    double fw = std::fmod(fc, sr);
    if (fw > sr / 2) fw = sr - fw;
    whPh += fw / sr;
    whPh -= std::floor(whPh);
    c += noiseAmp * nz + whineAmp * isd::fl::sin2pi(whPh);
    inner = c;
    // the line: written, read d late (between two buckets)
    const int N = int(line.size());
    line[size_t(w)] = c;
    double rp = double(w) - d * sr;
    if (rp < 0) rp += N;
    const int i0 = int(rp), i1 = i0 + 1 >= N ? 0 : i0 + 1;
    const float f = float(rp - i0);
    const float rd = line[size_t(i0)] + (line[size_t(i1)] - line[size_t(i0)]) * f;
    if (++w >= N) w = 0;
    // out of the chip: the filter again, then the expander (a follower of what comes out: it undoes the compressor)
    const float y = out[1].run(out[0].run(rd));
    const float b = std::fabs(y);
    envE += (b - envE) * (b > envE ? kA : kR);
    return y * envE * (1 / REF);
}

// the second chip: the same line as written, its sweep the other way (its band is the first one's: they differ by little)
float Bbd::other(double mid) {
    const int N = int(line.size());
    const double d2 = std::clamp(2 * mid - d, 2 / sr, double(N - 4) / sr);
    double rp = double(w - 1) - d2 * sr; // (tick() has moved on by one)
    if (rp < 0) rp += N;
    const int i0 = int(rp), i1 = i0 + 1 >= N ? 0 : i0 + 1;
    const float f = float(rp - i0);
    const float y = out2[1].run(out2[0].run(line[size_t(i0)] + (line[size_t(i1)] - line[size_t(i0)]) * f));
    const float b = std::fabs(y);
    envE2 += (b - envE2) * (b > envE2 ? kA : kR);
    return y * envE2 * (1 / REF);
}

void Bbd::process(int m, const float* p, float* L, float* R, int n, float target, float& wet, float wk) {
    m = std::clamp(m, 0, MODES - 1);
    if (m != mode) { mode = m; set(stagesOf(m), timeOf(m, p[0]), 0); }
    const double base = timeOf(m, p[0]), hz = rateOf(m, p[2]), dep = depthOf(m, p[1], base);
    const float regen = std::clamp(p[3], 0.f, 100.f) / 100 * (m == ECHO ? 0.95f : m == FLANGE ? 0.9f : 0.4f);
    for (int i = 0; i < n; i += 16) {
        const int e = std::min(n, i + 16);
        lfo += hz * (e - i) / sr;
        lfo -= std::floor(lfo);
        const double tri = 4 * std::fabs(lfo - 0.5) - 1; // -1..1
        set(stagesOf(m), base + dep * tri, e - i);
        for (int j = i; j < e; ++j) {
            const float y = tick(0.5f * (L[j] + R[j]) + regen * last);
            last = std::fabs(y) < 1e-15f ? 0.f : y;
            float yl, yr;
            if (m == ECHO) { yl = L[j] + y; yr = R[j] + y; }
            else if (m == FLANGE) { yl = 0.7f * (L[j] + y); yr = 0.7f * (R[j] + y); }
            else { yl = L[j] + 0.7f * y; yr = R[j] + 0.7f * other(base); } // (the chorus: a chip a side)
            wet += (target - wet) * wk;
            L[j] += (yl - L[j]) * wet;
            R[j] += (yr - R[j]) * wet;
        }
    }
    if (std::fabs(envC) < 1e-15f) envC = 0;
    if (std::fabs(envE) < 1e-15f) envE = 0;
    if (std::fabs(envE2) < 1e-15f) envE2 = 0;
    for (Biq* b : { &in[0], &in[1], &out[0], &out[1], &out2[0], &out2[1] }) { if (std::fabs(b->z1) < 1e-15f) b->z1 = 0; if (std::fabs(b->z2) < 1e-15f) b->z2 = 0; }
}

} // namespace s88
