// CHIP (docs/STELLATE88.md section 63): the macros' stepping, the period registers, the 4-bit tables, the console's mixer,
// and patch.chip read from the song. The voice's side is ChipVoice.h (run from Synth.cpp).
#include "Chip.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <vector>

namespace s88 {

// 3 dB a step: level k is 10^(-3 (15 - k) / 20), 0 silent
const float CHIP_VOL[16] = { 0.f, 0.00794f, 0.01122f, 0.01585f, 0.02239f, 0.03162f, 0.04467f, 0.06310f,
                             0.08913f, 0.12589f, 0.17783f, 0.25119f, 0.35481f, 0.50119f, 0.70795f, 1.f };
const float CHIP_DUTY[4] = { 0.125f, 0.25f, 0.5f, 0.75f };

double ChipPatch::tickHz(double bpm) const {
    static const double HZ[4] = { 50, 60, 100, 200 };
    return rate >= 4 ? std::max(1.0, bpm) / 15 * std::clamp(sync, 1, 48) : HZ[std::clamp(rate, 0, 3)];
}

int macroStep(const Macro& m, int& pos, bool held) {
    if (m.n <= 0) return 0;
    pos = std::clamp(pos, 0, m.n - 1);
    const int v = m.v[size_t(pos)];
    const int rel = m.rel < m.n ? m.rel : -1, loop = m.loop < m.n ? m.loop : -1;
    if (held && rel >= 0 && pos == rel) { if (loop >= 0 && loop <= rel) pos = loop; } // (held at the release point, or round its loop)
    else if (pos + 1 < m.n) ++pos;
    else if (loop >= 0 && (rel < 0 || loop > rel)) pos = loop; // (a loop after the release point loops once let go)
    return v;
}

void macroRelease(const Macro& m, int& pos) {
    if (m.rel >= 0 && m.rel < m.n && pos <= m.rel) pos = std::min(m.rel + 1, m.n - 1);
}

double chipQuantHz(double hz, int clock, int voice, bool buzzEnv) {
    if (clock <= CK_FREE || clock >= numChipClocks || !(hz > 0)) return hz;
    static const double MASTER[numChipClocks] = { 0, 1789773, 2000000, 4194304, 3579545 };
    double base = 0, off = 0;
    int lo = 1, hi = 2047;
    if (buzzEnv) { base = MASTER[clock] / 256; hi = 65535; }
    else switch (clock) {
    case CK_CONSOLE: base = MASTER[clock] / (voice == CV_TRI ? 32 : 16); off = 1; lo = 0; hi = 2047; break;
    case CK_BUZZER: base = MASTER[clock] / 16; hi = 4095; break;
    case CK_HANDHELD: base = voice == CV_WAVE ? 65536 : 131072; hi = 2048; break; // (the register counts up to 2048: f = base / (2048 - x))
    default: base = MASTER[clock] / 32; hi = 1023; break;                          // (CK_PSG)
    }
    const double p = std::clamp(std::round(base / hz - off), double(lo), double(hi));
    return base / (p + off);
}

int chipLevelIndex(float lin) {
    if (!(lin > 0)) return 0;
    const double k = std::round(15 + 20 * std::log10(double(lin)) / 3);
    return int(std::clamp(k, 0.0, 15.0));
}

int buzzStep(int shape, double e) {
    if (e < 0) e = 0;
    const int r = int(std::floor(e * 16)), s = r & 15, cycle = int(std::floor(e));
    switch (shape) {
    case BZ_SAWDOWN: return 15 - s;
    case BZ_SAWUP: return s;
    case BZ_TRIDOWN: return (cycle & 1) ? s : 15 - s;
    case BZ_TRIUP: return (cycle & 1) ? 15 - s : s;
    case BZ_DOWNLOW: return e < 1 ? 15 - s : 0;
    case BZ_UPLOW: return e < 1 ? s : 0;
    case BZ_DOWNHIGH: return e < 1 ? 15 - s : 15;
    default: return e < 1 ? s : 15; // BZ_UPHIGH
    }
}

float consolePulse(float pulse) { return pulse > 0 ? 95.88f / (8128.f / pulse + 100.f) : 0.f; }
float consoleTnd(float tn) { return tn > 0 ? 159.79f / (1.f / tn + 100.f) : 0.f; }
float consoleMix(float pulse, float tri, float noise) { return consolePulse(pulse) + consoleTnd(tri / 8227.f + noise / 12241.f); }

// (63.2) the noise period tables, as shift rates. The 8-bit console: its sixteen periods (CPU cycles at 1.79 MHz). The
// buzzer chip: a 5-bit period, its master clock / 16 / 1..31. The handheld: 524288 Hz / r / 2^(s+1), r 0.5 or 1..7, s
// 0..13. The four-voice PSG: its master clock / 32 / 16, 32 or 64
double chipNoiseHz(double hz, int clock) {
    if (clock <= CK_FREE || clock >= numChipClocks || !(hz > 0)) return hz;
    static const std::array<std::vector<double>, numChipClocks> TABLE = [] {
        std::array<std::vector<double>, numChipClocks> t;
        for (int p : { 4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068 }) t[CK_CONSOLE].push_back(1789773.0 / p);
        for (int p = 1; p <= 31; ++p) t[CK_BUZZER].push_back(2000000.0 / 16 / p);
        for (int s = 0; s <= 13; ++s) for (double r : { 0.5, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0 }) t[CK_HANDHELD].push_back(524288.0 / r / std::pow(2.0, s + 1));
        for (int p : { 16, 32, 64 }) t[CK_PSG].push_back(3579545.0 / 32 / p);
        return t;
    }();
    double best = TABLE[size_t(clock)][0], bd = 1e300;
    for (double r : TABLE[size_t(clock)]) { const double d = std::fabs(std::log(r / hz)); if (d < bd) { bd = d; best = r; } } // (nearest in pitch)
    return best;
}

// (63.3) the minBLEP: a windowed sinc (16 zero crossings, Blackman), made minimum phase through its real cepstrum, summed
// into a step and scaled to end at 1
namespace {
using cplx = std::complex<double>;
void fft(std::vector<cplx>& a, bool inv) {
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) { size_t bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(a[i], a[j]); }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = 2 * 3.14159265358979323846 / double(len) * (inv ? 1 : -1);
        const cplx wl(std::cos(ang), std::sin(ang));
        for (size_t i = 0; i < n; i += len) { cplx w(1); for (size_t k = 0; k < len / 2; ++k) { const cplx u = a[i + k], v = a[i + k + len / 2] * w; a[i + k] = u + v; a[i + k + len / 2] = u - v; w *= wl; } }
    }
    if (inv) for (auto& x : a) x /= double(n);
}
} // namespace

const float* chipMinBlep() {
    static const std::vector<float> T = [] {
        constexpr int Z = 16, OS = MINBLEP_OS, NI = 2 * Z * OS + 1;
        constexpr size_t N = 16384;
        std::vector<cplx> a(N, cplx(0));
        for (int i = 0; i < NI; ++i) {
            const double x = double(i - Z * OS) / OS, s = x == 0 ? 1 : std::sin(3.14159265358979323846 * x) / (3.14159265358979323846 * x);
            const double w = 0.42 - 0.5 * std::cos(2 * 3.14159265358979323846 * i / (NI - 1)) + 0.08 * std::cos(4 * 3.14159265358979323846 * i / (NI - 1));
            a[size_t(i)] = s * w;
        }
        fft(a, false);
        for (auto& x : a) x = std::log(std::max(std::abs(x), 1e-12));
        fft(a, true); // (the real cepstrum)
        for (size_t i = 1; i < N / 2; ++i) a[i] *= 2;
        for (size_t i = N / 2 + 1; i < N; ++i) a[i] = 0;
        fft(a, false);
        for (auto& x : a) x = std::exp(x);
        fft(a, true); // (the minimum-phase impulse)
        std::vector<float> t(size_t(MINBLEP_LEN * OS + 1));
        double acc = 0;
        for (size_t i = 0; i < t.size(); ++i) { acc += a[i].real(); t[i] = float(acc); }
        const float end = t.back();
        for (auto& x : t) x /= end;
        t.back() = 1;
        return t;
    }();
    return T.data();
}

namespace {
Macro macroFrom(const Json& j, int lo, int hi, int modes) {
    Macro m;
    if (!j.isObject()) return m;
    for (const auto& x : j["v"].items()) {
        if (m.n >= macLen) break;
        m.v[size_t(m.n++)] = int16_t(std::clamp(x.integer(0), lo, hi));
    }
    m.loop = std::clamp(j["loop"].integer(-1), -1, macLen - 1);
    m.rel = std::clamp(j["rel"].integer(-1), -1, macLen - 1);
    m.mode = std::clamp(j["mode"].integer(0), 0, modes - 1);
    return m;
}
} // namespace

ChipPatch chipFrom(const Json& j) {
    ChipPatch c;
    // wave RAM's first wave as it comes: a sine, 4 bits deep
    for (int i = 0; i < wramLen; ++i) c.wram[0][size_t(i)] = uint8_t(std::lround(7.5 + 7.5 * s88m::sin(2 * 3.14159265358979 * (i + 0.5) / wramLen)));
    if (!j.isObject()) return c;
    c.on = true;
    c.rate = std::clamp(j["rate"].integer(0), 0, 4);
    c.sync = std::clamp(j["sync"].integer(6), 1, 48);
    const Json& vj = j["voice"];
    for (size_t k = 0; k < 4; ++k) c.voice[k] = std::clamp(vj[k].integer(CV_NONE), 0, numChipVoices - 1);
    c.clock = std::clamp(j["clock"].integer(CK_FREE), 0, numChipClocks - 1);
    c.mix = std::clamp(j["mix"].integer(CM_LINEAR), 0, 1);
    c.buzz = std::clamp(j["buzz"].integer(BZ_SAWDOWN), 0, numBuzzShapes - 1);
    c.ratio = std::clamp(float(j["ratio"].num(1)), 0.125f, 8.f);
    c.sq = std::clamp(float(j["sq"].num(0)), 0.f, 100.f);
    c.semi = std::clamp(float(j["semi"].num(0)), -24.f, 24.f);
    c.blep = j["blep"].integer(0) != 0;
    const Json& wj = j["wram"];
    if (wj.isArray() && wj.size() > 0) {
        c.nw = int(std::min<size_t>(wramWaves, wj.size()));
        for (int w = 0; w < c.nw; ++w)
            for (size_t i = 0; i < size_t(wramLen); ++i) c.wram[size_t(w)][i] = uint8_t(std::clamp(wj[size_t(w)][i].integer(0), 0, 15));
    }
    c.mac[MAC_ARP] = macroFrom(j["arp"], -96, 127, 2);
    c.mac[MAC_PITCH] = macroFrom(j["pitch"], -4800, 4800, 2);
    c.mac[MAC_VOL] = macroFrom(j["vol"], 0, 15, 1);
    c.mac[MAC_DUTY] = macroFrom(j["duty"], 0, 7, 1);
    c.mac[MAC_NOISE] = macroFrom(j["noise"], 0, 2, 1);
    c.mac[MAC_CUBE] = macroFrom(j["cube"], 0, 127, 1);
    c.mac[MAC_CUBEY] = macroFrom(j["cubeY"], 0, 127, 1);
    c.mac[MAC_CUBEZ] = macroFrom(j["cubeZ"], 0, 127, 1);
    c.step = j["step"].integer(0) != 0;
    return c;
}

int chipCost(const ChipPatch& c) { return c.on ? 1 : 0; }

} // namespace s88
