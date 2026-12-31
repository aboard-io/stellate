// SPDX-License-Identifier: MIT
// VERBLAB's 25 built-in stereo impulse responses (SPACE = Impulse, model 10, p[53]).
// Indices 0..24 are synthesized deterministically off the audio thread at the song's sample rate;
// index 25 (VERBLAB_IR_SAMPLE) selects a user/bank sample recording (slot.irData).
// MicroFrame's 5 core factory impulses (for DSP-88 CONV) remain untouched.
#pragma once
#include "Doomed.h"
#include "Maths.h"
#include "MicroFrame.h"
#include "Reverb.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace s88::lab {

constexpr int VERBLAB_IR_SAMPLE = 25;
constexpr int VERBLAB_IR_COUNT = 26;
constexpr int VERBLAB_IR_REVERSED = 22;

// Format 5 stores 0,20,40,60,80,100 for the original five captures and recording.
// Keep those anchors at indices 0,5,10,15,20,25.
inline double verblabIrSecs(int mode) {
    static constexpr double kSecs[VERBLAB_IR_SAMPLE] = {
        0.90, // 0: Hollow room (Reverb FX_ROOM capture)
        0.80, // 1: Wood studio
        2.60, // 2: Concert hall
        4.80, // 3: Stone cathedral
        1.15, // 4: Jazz club
        2.40, // 5: Gold plate (Reverb FX_PLATE capture)
        3.20, // 6: Parking garage
        2.80, // 7: Stairwell
        1.35, // 8: Tiled bathroom
        3.00, // 9: Dark plate
        2.00, // 10: Spring tank (Spring capture)
        3.50, // 11: Subway tunnel
        3.60, // 12: Piano harp
        1.95, // 13: Tape chamber
        5.60, // 14: Oil cistern
        0.02, // 15: Small box (1x12 cabinet)
        1.60, // 16: Forest clearing
        3.80, // 17: Empty silo
        2.50, // 18: Glass atrium
        4.40, // 19: Canyon echo
        0.03, // 20: Large box (4x12 cabinet)
        3.20, // 21: Metallic bell
        2.20, // 22: Reverse bloom
        0.04, // 23: Broken radio
        3.40, // 24: Glass harp
    };
    return mode >= 0 && mode < VERBLAB_IR_SAMPLE ? kSecs[mode] : 0.0;
}

namespace ir_detail {

struct Rng {
    uint32_t s;
    explicit Rng(uint32_t seed) : s(seed ? seed : 1u) {}
    double next() {
        s = s * 1664525u + 1013904223u;
        return double(s >> 8) / double(1 << 23) - 1.0;
    }
};

inline double poleK(double hz, double sr) {
    return 1.0 - s88m::exp(-6.283185307179586 * std::max(1.0, hz) / std::max(1.0, sr));
}

inline double decayMul(double rt60, double sr) {
    return s88m::exp(-6.907755278982137 / (std::max(0.005, rt60) * std::max(1.0, sr)));
}

inline void addTap(std::vector<double>& y, double ms, double gain, double sr) {
    const int k = int(ms * 0.001 * sr);
    if (k >= 0 && k < int(y.size())) y[size_t(k)] += gain;
}

// Damped complex resonator mode (sine-phase decay).
inline void addMode(std::vector<double>& y, double hz, double tau, double amp, double sr, int start = 0) {
    const int n = int(y.size());
    if (start >= n || hz >= sr * 0.45) return;
    const double w = 6.283185307179586 * hz / sr;
    const double c = s88m::cos(w), s = s88m::sin(w);
    const double d = s88m::exp(-1.0 / (std::max(0.0002, tau) * sr));
    double zr = 0.0, zi = amp;
    for (int i = start; i < n; ++i) {
        y[size_t(i)] += zi;
        const double nr = (zr * c - zi * s) * d;
        const double ni = (zr * s + zi * c) * d;
        zr = nr; zi = ni;
    }
}

// Diffuse decaying noise bed with smooth fade-in and time-varying one-pole lowpass darkening.
inline void addTail(std::vector<double>& y, Rng& r, double startMs, double riseMs, double rt60,
                    double lpStartHz, double lpEndHz, double hpHz, double amp, double sr) {
    const int n = int(y.size());
    const int start = std::clamp(int(startMs * 0.001 * sr), 0, n);
    const int rise = std::max(1, int(riseMs * 0.001 * sr));
    const double dec = decayMul(rt60, sr);
    const double hpK = hpHz > 0 ? poleK(hpHz, sr) : 0.0;
    double env = 1.0, lp = 0.0, hp = 0.0;
    for (int i = start; i < n; ++i) {
        const double t = double(i - start) / double(std::max(1, n - start));
        const double up = (i - start) < rise ? double(i - start) / double(rise) : 1.0;
        const double hz = lpStartHz + (lpEndHz - lpStartHz) * t;
        const double k = poleK(hz, sr);
        lp += (r.next() - lp) * k;
        double v = lp;
        if (hpK > 0.0) { hp += (v - hp) * hpK; v -= hp; }
        y[size_t(i)] += v * env * up * amp;
        env *= dec;
    }
}

inline void lowpassPass(std::vector<double>& y, double hz, double sr) {
    const double k = poleK(hz, sr);
    double z = 0.0;
    for (double& v : y) { z += (v - z) * k; v = z; }
}

inline void highpassPass(std::vector<double>& y, double hz, double sr) {
    const double k = poleK(hz, sr);
    double z = 0.0;
    for (double& v : y) { z += (v - z) * k; v -= z; }
}

inline void combFlutter(std::vector<double>& y, double ms, double fb, int passes, double sr) {
    const int n = int(y.size());
    const int d = std::max(1, int(ms * 0.001 * sr));
    for (int p = 0; p < passes; ++p) {
        for (int i = d; i < n; ++i) y[size_t(i)] += fb * y[size_t(i - d)];
    }
}

inline void fadeEnd(std::vector<double>& y, double ms, double sr) {
    const int n = int(y.size());
    const int f = std::min(n, std::max(1, int(ms * 0.001 * sr)));
    for (int i = 0; i < f; ++i) {
        const double g = double(i) / double(f);
        y[size_t(n - 1 - i)] *= g;
    }
}

inline void normalizeStereo(std::vector<std::vector<float>>& out) {
    for (auto& ch : out) {
        double e = 0.0;
        for (float v : ch) e += v * v;
        const float g = float(1.0 / std::sqrt(std::max(e, 1e-12)));
        for (float& v : ch) {
            const float x = v * g;
            v = std::isfinite(x) ? x : 0.0f;
        }
    }
}

inline std::vector<std::vector<float>> captureProcessor(int kind, double sr) {
    const int length = std::max(1, int(verblabIrSecs(kind == 0 ? 0 : kind == 1 ? 5 : 10) * sr));
    std::vector<std::vector<float>> ir(2, std::vector<float>(size_t(length), 0.0f));
    Reverb body;
    Spring coil;
    if (kind == 2) coil.prepare(sr);
    else {
        const float knobs[] = { kind ? 0.84f : 0.65f, 0.52f, kind ? 0.0f : 0.72f, 1.0f };
        body.prepare(sr);
        body.set(kind ? FX_PLATE : FX_ROOM, knobs);
    }
    float x[128] = { 0.4f };
    const float spring[] = { 2, 19, 58, 4 };
    for (int i = 0; i < length; i += 128) {
        const int len = std::min(length - i, 128);
        float* lo = ir[0].data() + i;
        float* ro = ir[1].data() + i;
        if (kind == 2) coil.process(spring, x, x, lo, ro, len, {});
        else body.process(x, x, lo, ro, len);
        x[0] = 0.0f;
    }
    normalizeStereo(ir);
    return ir;
}

} // namespace ir_detail

inline std::vector<std::vector<float>> verblabMakeIr(int mode, double sr) {
    mode = std::clamp(mode, 0, VERBLAB_IR_SAMPLE - 1);
    // Preserve exact original captures for Hollow room, Gold plate, Spring tank, Small box, Large box.
    if (mode == 0) return ir_detail::captureProcessor(0, sr);
    if (mode == 5) return ir_detail::captureProcessor(1, sr);
    if (mode == 10) return ir_detail::captureProcessor(2, sr);
    if (mode == 15 || mode == 20) {
        const int coreIdx = mode == 15 ? 3 : 4;
        std::vector<std::vector<float>> ir(2);
        ir[0] = mc::factoryImpulse(coreIdx, 0, sr, mc::CONVOLVER_SECS);
        ir[1] = mc::factoryImpulse(coreIdx, 1, sr, mc::CONVOLVER_SECS);
        return ir;
    }

    // Moving three new rooms out of the original capture slots must keep their noise seeds.
    const int seed = mode == 8 ? 5 : mode == 11 ? 15 : mode == 12 ? 20 : mode;
    const int n = std::max(1, int(verblabIrSecs(mode) * sr));
    std::vector<std::vector<float>> out(2, std::vector<float>(size_t(n), 0.0f));
    for (int c = 0; c < 2; ++c) {
        std::vector<double> y(size_t(n), 0.0);
        ir_detail::Rng r(0x5B41A0u + uint32_t(seed) * 1999u + uint32_t(c) * 1299709u);
        const double sgn = c ? -1.0 : 1.0;

        switch (mode) {
        case 1: { // Wood studio: 18 asymmetric early taps + warm dual-band tail
            for (int k = 0; k < 18; ++k) {
                const double ms = 3.0 + double(k) * 1.3 + (r.next() + 1.0) * 0.9 + (c ? 0.6 : 0.0);
                const double g = (0.75 - double(k) * 0.032) * (r.next() < 0 ? -1.0 : 1.0);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addTail(y, r, 10.0, 14.0, 0.75, 5200, 1600, 90, 0.30, sr);
            ir_detail::addTail(y, r, 10.0, 10.0, 0.42, 11000, 3800, 2200, 0.16, sr);
            break;
        }
        case 2: { // Concert hall: 20 ms pre-gap, lateral reflections, lush shoebox bloom
            for (int k = 0; k < 24; ++k) {
                const double ms = 18.0 + double(k) * 3.1 + (r.next() + 1.0) * 2.4 + (c ? 1.8 : 0.0);
                const double g = (0.62 - double(k) * 0.021) * ((k + c) & 1 ? 1.0 : -0.88);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addTail(y, r, 22.0, 38.0, 2.60, 3200, 950, 70, 0.32, sr);
            ir_detail::addTail(y, r, 20.0, 32.0, 2.15, 7600, 2100, 400, 0.28, sr);
            ir_detail::addTail(y, r, 20.0, 24.0, 1.35, 13000, 4800, 3000, 0.14, sr);
            break;
        }
        case 3: { // Stone cathedral: sparse high vaults + deep 4.8 s bloom
            for (int k = 0; k < 16; ++k) {
                const double ms = 18.0 + double(k) * 4.7 + (r.next() + 1.0) * 3.8 + (c ? 2.9 : 0.0);
                const double g = (0.58 - double(k) * 0.028) * (r.next() < 0 ? -0.9 : 1.0);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addTail(y, r, 28.0, 85.0, 4.80, 2800, 680, 60, 0.38, sr);
            ir_detail::addTail(y, r, 28.0, 70.0, 3.20, 6400, 1600, 500, 0.24, sr);
            ir_detail::addTail(y, r, 32.0, 55.0, 2.10, 11000, 3000, 2500, 0.12, sr);
            break;
        }
        case 4: { // Jazz club: tight intimate cluster, warm 240 Hz body, rolled highs
            for (int k = 0; k < 14; ++k) {
                const double ms = 4.0 + double(k) * 1.35 + (r.next() + 1.0) * 0.8 + (c ? 0.5 : 0.0);
                const double g = (0.72 - double(k) * 0.04) * ((k + c) & 1 ? 1.0 : -0.82);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addMode(y, 240.0 + sgn * 4.5, 0.18, 0.16, sr);
            ir_detail::addTail(y, r, 8.0, 14.0, 1.10, 3800, 1100, 80, 0.34, sr);
            ir_detail::lowpassPass(y, 4500.0, sr);
            break;
        }
        case 8: { // Tiled bathroom: sharp ceramic flutter combs + bright glassy modes
            ir_detail::addTap(y, c ? 0.8 : 0.2, 0.85, sr);
            ir_detail::addTap(y, c ? 6.1 : 5.5, 0.65, sr);
            ir_detail::addTap(y, c ? 9.0 : 8.2, -0.58, sr);
            ir_detail::addTap(y, c ? 12.6 : 11.7, 0.52, sr);
            ir_detail::addMode(y, 195.0 + sgn * 3.0, 0.22, 0.14, sr);
            ir_detail::addMode(y, 385.0 - sgn * 5.0, 0.18, 0.12, sr);
            ir_detail::addMode(y, 610.0 + sgn * 7.0, 0.14, 0.10, sr);
            ir_detail::addTail(y, r, 4.0, 6.0, 1.25, 11500, 5200, 160, 0.26, sr);
            ir_detail::combFlutter(y, c ? 11.3 : 10.7, 0.36, 1, sr);
            break;
        }
        case 6: { // Parking garage: rhythmic concrete pillar bounces + cavernous slab decay
            static constexpr double pillars[] = { 14, 29, 47, 68, 93, 122, 158 };
            for (int k = 0; k < 7; ++k) {
                ir_detail::addTap(y, pillars[k] + (c ? 2.4 : 0.0), (0.78 - 0.08 * k) * (k & 1 ? -0.9 : 1.0), sr);
            }
            ir_detail::addTail(y, r, 16.0, 26.0, 3.15, 4200, 1200, 140, 0.34, sr);
            ir_detail::addMode(y, 165.0 + sgn * 2.5, 0.42, 0.12, sr);
            ir_detail::highpassPass(y, 120.0, sr);
            break;
        }
        case 7: { // Stairwell: accelerating vertical flutter echoes + metallic stair-rail ring
            static constexpr double steps[] = { 11, 23, 36, 51, 68, 88, 111, 138 };
            for (int k = 0; k < 8; ++k) {
                ir_detail::addTap(y, steps[k] + (c ? 1.5 : 0.0), (0.70 - 0.065 * k) * ((k + c) & 1 ? 1.0 : -0.88), sr);
            }
            ir_detail::addMode(y, 420.0 + sgn * 4.0, 0.38, 0.14, sr);
            ir_detail::addMode(y, 890.0 - sgn * 9.0, 0.28, 0.11, sr);
            ir_detail::addTail(y, r, 10.0, 18.0, 2.75, 8600, 2600, 180, 0.28, sr);
            break;
        }
        case 9: { // Dark plate: instantaneous dense steel plate, thick warm body, silky HF rolloff
            ir_detail::addTail(y, r, 0.0, 1.5, 2.95, 3600, 900, 75, 0.46, sr);
            ir_detail::addTail(y, r, 0.0, 2.0, 1.15, 6500, 2000, 2200, 0.18, sr);
            ir_detail::lowpassPass(y, 4800.0, sr);
            break;
        }
        case 13: { // Tape chamber: 30 ms pre-slap + subtle multi-head echoes into warm 5 kHz chamber
            ir_detail::addTap(y, 30.0 + (c ? 1.8 : 0.0), 0.72, sr);
            ir_detail::addTap(y, 115.0 + (c ? 4.2 : 0.0), -0.44, sr);
            ir_detail::addTap(y, 230.0 + (c ? 6.5 : 0.0), 0.28, sr);
            ir_detail::addTail(y, r, 26.0, 20.0, 1.90, 4400, 1100, 130, 0.34, sr);
            ir_detail::lowpassPass(y, 5000.0, sr);
            break;
        }
        case 14: { // Oil cistern: slow eerie wall bounces, huge 5.6 s resonant boom, subtle steel shimmer
            static constexpr double bounces[] = { 45, 92, 148, 204, 260 };
            for (int k = 0; k < 5; ++k) {
                ir_detail::addTap(y, bounces[k] + (c ? 6.0 : 0.0), (0.68 - 0.10 * k) * (k & 1 ? -0.92 : 1.0), sr);
            }
            ir_detail::addMode(y, 82.0 + sgn * 1.2, 1.35, 0.20, sr);
            ir_detail::addMode(y, 164.0 - sgn * 2.1, 0.95, 0.12, sr);
            ir_detail::addMode(y, 1140.0 + sgn * 8.5, 0.75, 0.06, sr);
            ir_detail::addTail(y, r, 40.0, 95.0, 5.55, 2900, 540, 45, 0.42, sr);
            break;
        }
        case 11: { // Subway tunnel: arched concrete resonances + rolling distant tunnel flutter
            ir_detail::addMode(y, 135.0 + sgn * 2.0, 0.68, 0.18, sr);
            ir_detail::addMode(y, 270.0 - sgn * 3.5, 0.52, 0.14, sr);
            ir_detail::addMode(y, 540.0 + sgn * 6.0, 0.36, 0.09, sr);
            for (int k = 0; k < 9; ++k) {
                ir_detail::addTap(y, 30.0 + k * 31.0 + (c ? 5.0 : 0.0), (0.62 - 0.055 * k) * (k & 1 ? -1.0 : 1.0), sr);
            }
            ir_detail::addTail(y, r, 24.0, 40.0, 3.45, 3800, 820, 90, 0.32, sr);
            break;
        }
        case 16: { // Forest clearing: no close walls, soft scatter off distant trunks, crisp open air
            for (int k = 0; k < 28; ++k) {
                const double ms = 32.0 + double(k) * 5.2 + (r.next() + 1.0) * 6.0 + (c ? 3.5 : 0.0);
                const double g = (0.34 - double(k) * 0.009) * (r.next() < 0 ? -0.9 : 1.0);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addTail(y, r, 36.0, 60.0, 1.45, 9800, 4200, 260, 0.22, sr);
            ir_detail::highpassPass(y, 200.0, sr);
            break;
        }
        case 17: { // Empty silo: radial cylindrical standing waves + spinning wall-slap flutter
            ir_detail::addMode(y, 178.0 + sgn * 2.2, 0.92, 0.20, sr);
            ir_detail::addMode(y, 356.0 - sgn * 3.8, 0.72, 0.14, sr);
            ir_detail::addMode(y, 574.0 + sgn * 6.4, 0.56, 0.11, sr);
            ir_detail::addMode(y, 862.0 - sgn * 9.0, 0.42, 0.08, sr);
            ir_detail::addTap(y, c ? 22.0 : 12.0, 0.55, sr);
            ir_detail::addTail(y, r, 14.0, 25.0, 3.70, 5600, 1500, 110, 0.30, sr);
            ir_detail::combFlutter(y, c ? 29.0 : 24.0, 0.34, 1, sr);
            break;
        }
        case 18: { // Glass atrium: crystalline high-frequency early shimmer, sparkling upper-mids
            for (int k = 0; k < 22; ++k) {
                const double ms = 8.0 + double(k) * 2.1 + (r.next() + 1.0) * 1.4 + (c ? 1.1 : 0.0);
                const double g = (0.58 - double(k) * 0.020) * (k & 1 ? -1.0 : 1.0);
                ir_detail::addTap(y, ms, g, sr);
            }
            ir_detail::addTail(y, r, 10.0, 20.0, 1.40, 2200, 700, 90, 0.18, sr);
            ir_detail::addTail(y, r, 10.0, 26.0, 2.45, 14500, 6200, 1600, 0.32, sr);
            break;
        }
        case 19: { // Canyon echo: wide stereo boulder slap echoes into mountain wash
            struct Echo { double ms; double amp; double lp; };
            static constexpr Echo echoes[5] = {
                { 135.0, 0.85, 6200.0 },
                { 245.0, 0.68, 4800.0 },
                { 390.0, 0.54, 3600.0 },
                { 560.0, 0.42, 2600.0 },
                { 780.0, 0.32, 1900.0 },
            };
            for (int k = 0; k < 5; ++k) {
                const bool hit = (k == 4) || ((k & 1) == c);
                if (!hit) continue;
                const double ms = echoes[k].ms + (k == 4 && c ? 14.0 : 0.0);
                const int st = int(ms * 0.001 * sr);
                std::vector<double> burst(size_t(n), 0.0);
                ir_detail::addTail(burst, r, ms, 8.0, 0.45 + 0.25 * k, echoes[k].lp, echoes[k].lp * 0.45, 180, echoes[k].amp, sr);
                if (st < n) burst[size_t(st)] += echoes[k].amp * 0.28;
                for (int i = st; i < n; ++i) y[size_t(i)] += burst[size_t(i)];
            }
            ir_detail::addTail(y, r, 140.0, 280.0, 3.80, 2800, 800, 150, 0.18, sr);
            break;
        }
        case 12: { // Piano harp: sympathetic open strings (C2 G2 D3 A3 E4 B4 D5 F#5) + wood body
            static constexpr double notes[8] = { 65.41, 98.00, 146.83, 220.00, 329.63, 493.88, 587.33, 739.99 };
            for (int k = 0; k < 8; ++k) {
                const double pan = double(k) / 7.0; // low left, high right
                const double chGain = c ? (0.35 + 0.65 * pan) : (1.0 - 0.65 * pan);
                const double f = notes[k] * (1.0 + sgn * 0.0008);
                const double tau = 1.6 - 0.11 * k;
                ir_detail::addMode(y, f, tau, 0.18 * chGain, sr);
                ir_detail::addMode(y, f * 2.0012, tau * 0.65, 0.07 * chGain, sr);
                ir_detail::addMode(y, f * 3.0036, tau * 0.40, 0.03 * chGain, sr);
            }
            ir_detail::addTail(y, r, 2.0, 12.0, 1.85, 3400, 900, 120, 0.14, sr);
            break;
        }
        case 21: { // Metallic bell: 12 inharmonic bronze gong partials with L/R beating + crisp strike
            static constexpr double ratios[12] = { 1.00, 2.00, 2.76, 4.07, 5.40, 6.76, 8.21, 9.83, 11.42, 13.10, 14.95, 16.70 };
            const double base = 185.0;
            ir_detail::addTap(y, c ? 0.3 : 0.0, 0.28, sr);
            for (int k = 0; k < 12; ++k) {
                const double hz = base * ratios[k] * (1.0 + sgn * (0.0012 + 0.0004 * k));
                const double tau = 1.45 / (1.0 + 0.42 * k);
                const double amp = 0.22 / (1.0 + 0.38 * k);
                ir_detail::addMode(y, hz, tau, amp, sr);
            }
            ir_detail::addTail(y, r, 0.0, 3.0, 1.65, 9200, 2400, 400, 0.12, sr);
            break;
        }
        case VERBLAB_IR_REVERSED: { // Reverse bloom: cathedral tail built forward, reversed in time, 8 ms end taper
            for (int k = 0; k < 12; ++k) {
                const double ms = 4.0 + double(k) * 5.0 + (r.next() + 1.0) * 2.5 + (c ? 2.0 : 0.0);
                ir_detail::addTap(y, ms, (0.55 - 0.03 * k) * (k & 1 ? -1.0 : 1.0), sr);
            }
            ir_detail::addTail(y, r, 0.0, 6.0, 2.40, 5600, 1100, 90, 0.40, sr);
            std::reverse(y.begin(), y.end());
            ir_detail::fadeEnd(y, 8.0, sr);
            break;
        }
        case 23: { // Broken radio: vintage AM transistor speaker (plastic resonances + 380-3100 Hz)
            ir_detail::addTap(y, 0.0, 0.24, sr);
            ir_detail::addMode(y, 680.0 + sgn * 18.0, 0.0045, 0.48, sr);
            ir_detail::addMode(y, 1450.0 - sgn * 32.0, 0.0028, 0.42, sr);
            ir_detail::addMode(y, 2450.0 + sgn * 45.0, 0.0018, 0.32, sr);
            ir_detail::highpassPass(y, 380.0, sr);
            ir_detail::highpassPass(y, 380.0, sr);
            ir_detail::lowpassPass(y, 3100.0, sr);
            ir_detail::lowpassPass(y, 3100.0, sr);
            break;
        }
        case 24: { // Glass harp: shimmering crystal / wine-glass harmonic halo
            static constexpr double modes[5] = { 523.25, 783.99, 1174.66, 1567.98, 2349.32 };
            for (int k = 0; k < 5; ++k) {
                const double hz = modes[k] * (1.0 + sgn * (0.0011 + 0.0003 * k));
                const double tau = 1.55 - 0.16 * k;
                ir_detail::addMode(y, hz, tau, 0.19 - 0.02 * k, sr);
                ir_detail::addMode(y, hz * 2.0025, tau * 0.45, 0.045, sr);
            }
            ir_detail::addTail(y, r, 12.0, 60.0, 2.80, 12000, 4600, 900, 0.16, sr);
            break;
        }
        default:
            y[0] = 1.0;
            break;
        }

        ir_detail::fadeEnd(y, mode == 23 ? 1.5 : 8.0, sr);
        for (int i = 0; i < n; ++i) out[size_t(c)][size_t(i)] = float(y[size_t(i)]);
    }
    ir_detail::normalizeStereo(out);
    return out;
}

} // namespace s88::lab
