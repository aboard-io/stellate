// Shared physical room early reflections and diffuse 8-line Hadamard FDN tail.
// Used by Band::walls (when room.on) and by Tabletop's impact/room path so all
// struck, broken, and landing bodies share real room acoustics (Eyring RT60,
// stereo early reflections, dense decorrelated late tail).
// No microphone output is fed back to a string, a stand or a mixer insert.
#pragma once
#include "Room.h"
#include "../Maths.h"
#include <algorithm>
#include <cmath>
#include <vector>

namespace s88::tabletop {

class Scatter {
    static constexpr int LINES = 8, TAPS = 6;
    struct Path {
        std::vector<float> line;
        float delay = 0, goal = 0, low = 0, gain = 0, target = 0, pole = 1;
    } p[LINES];
    // Short stereo early-reflection delay line for direct impact/source injection
    std::vector<float> er[2];
    unsigned erNow = 0, erValid = 0, erMask = 0;
    unsigned erTap[2][TAPS] = {};
    unsigned erNext[2][TAPS] = {};
    float erGain[TAPS] = {}, erGoal[TAPS] = {}, erLow[2] = {}, erPole = 1;
    float erOpen = 1;     // closed while the places of the echoes change
    bool erMoves = false;
    unsigned erStill = 0; // how long nothing has struck

    unsigned now = 0, valid = 0, mask = 0;
    float rate = 48000, tailScale = 0.3f, tailGoal = 0.3f, energy = 0;
    RoomIs last {};

    void places() {
        for (int t = 0; t < TAPS; ++t) {
            erTap[0][t] = erNext[0][t]; erTap[1][t] = erNext[1][t];
            erGain[t] = erGoal[t];
        }
        erMoves = false;
    }
    // A room that changes its size while it sounds: the early
    // echoes close, change places and open again, 2 ms each way.
    float opens() {
        if (erMoves) {
            erOpen -= 1.f / 96;
            if (erOpen <= 0) { erOpen = 0; places(); }
        } else if (erOpen < 1) erOpen = std::min(1.f, erOpen + 1.f / 96);
        return erOpen;
    }

    void configure(const RoomIs& r) {
        // Mean free path 4V/S in cm; Eyring RT60 calibrated from wall finish
        const float mean = 2.f / (1.f / r.w + 1.f / r.d + 1.f / r.h);
        const float back = WALLS[r.walls].back;
        // Diffuse absorption: WOOD (back=0.55) -> alpha=0.20 -> RT60 ~0.55s in 8x6x3m
        // STONE (0.88) -> alpha=0.084 -> ~1.4s; CURTAIN (0.22) -> alpha=0.45 -> ~0.21s
        const float alpha = std::clamp(0.075f + 0.62f * (1.f - back) * (1.f - back), 0.06f, 0.72f);
        const float rt60 = std::clamp(0.000403f * mean / (-s88m::log(1.f - alpha)), 0.12f, 1.55f);
        const float dullHz = WALLS[r.walls].dull;

        // 8 mutually incommensurate delay ratios spanning ~0.73..2.57 mean free paths
        // (6.8..24 ms for 8x6x3m): rapid echo buildup, NED -> 1 by ~60 ms, no flutter
        static constexpr float SCALE[LINES] = { 0.73f, 0.91f, 1.13f, 1.37f, 1.63f, 1.91f, 2.23f, 2.57f };
        for (int i = 0; i < LINES; ++i) {
            const float secs = std::clamp(mean * SCALE[i] / 34300.f, 0.002f, float(mask - 2) / rate);
            p[i].goal = secs * rate;
            if (!last.on) p[i].delay = p[i].goal;
            // Per-trip gain for exact Eyring RT60: 10^(-3 * tau / RT60)
            p[i].target = std::min(0.97f, s88m::pow(10.f, -3.f * secs / rt60));
            if (!last.on) p[i].gain = p[i].target;
            // Frequency-dependent wall/air damping (higher frequencies decay ~2x faster)
            const float fc = std::clamp(dullHz * (0.95f + 0.12f * float(i & 3)), 700.f, 15000.f);
            p[i].pole = 1.f - s88m::exp(-6.2831853f * fc / rate);
        }
        // Early reflection taps (6 asymmetric L/R wall/ceiling/2nd-order arrivals, 6..38 ms)
        static constexpr float ER_L[TAPS] = { 0.62f, 1.07f, 1.53f, 2.09f, 2.68f, 3.31f };
        static constexpr float ER_R[TAPS] = { 0.79f, 1.24f, 1.78f, 2.34f, 2.97f, 3.64f };
        for (int t = 0; t < TAPS; ++t) {
            erNext[0][t] = unsigned(std::clamp(mean * ER_L[t] * rate / 34300.f, 2.f, float(erMask - 2)));
            erNext[1][t] = unsigned(std::clamp(mean * ER_R[t] * rate / 34300.f, 2.f, float(erMask - 2)));
            const float distScale = 1.f / (1.f + 0.32f * float(t));
            erGoal[t] = (0.20f + 0.16f * back) * distScale * (t & 1 ? -1.f : 1.f);
        }
        if (last.on) erMoves = true;
        else places();
        erPole = 1.f - s88m::exp(-6.2831853f * std::min(dullHz * 1.25f, 15000.f) / rate);
        // Critical-distance scaling: livelier wall finish -> stronger diffuse tail
        tailGoal = 0.38f + 0.32f * back;
        if (!last.on) tailScale = tailGoal;
        last = r;
    }

    void stepFdn(float inL, float inR, float& outL, float& outR) {
        float y[LINES];
        float peak = 0.f;
        for (int i = 0; i < LINES; ++i) {
            Path& a = p[i];
            a.delay += std::clamp(a.goal - a.delay, -0.05f, 0.05f);
            a.gain += (a.target - a.gain) * 0.002f;
            const unsigned n = unsigned(a.delay);
            const float f = a.delay - float(n);
            const float v = (valid >= n ? (1.f - f) * a.line[(now - n) & mask] : 0.f)
                          + (valid > n ? f * a.line[(now - n - 1) & mask] : 0.f);
            a.low += a.pole * (v - a.low);
            if (std::fabs(a.low) < 1e-20f) a.low = 0.f;
            y[i] = a.low * a.gain;
            peak = std::max(peak, std::fabs(y[i]));
        }
        // Orthogonal 8x8 Walsh-Hadamard transform (factor 1/sqrt(8) = 0.35355339f)
        const float a0 = y[0] + y[1], a1 = y[0] - y[1], a2 = y[2] + y[3], a3 = y[2] - y[3];
        const float a4 = y[4] + y[5], a5 = y[4] - y[5], a6 = y[6] + y[7], a7 = y[6] - y[7];
        const float b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3;
        const float b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
        constexpr float H = 0.35355339f;
        const float s0 = H * (b0 + b4), s1 = H * (b1 + b5), s2 = H * (b2 + b6), s3 = H * (b3 + b7);
        const float s4 = H * (b0 - b4), s5 = H * (b1 - b5), s6 = H * (b2 - b6), s7 = H * (b3 - b7);

        // Stereo balanced injection across all 8 lines (decorrelated L/R even for mono sources!)
        const float inj = 0.35355339f;
        const float m = 0.5f * (inL + inR), sd = 0.5f * (inL - inR);
        p[0].line[now] = s0 + inj * (m + sd);
        p[1].line[now] = s1 + inj * (m - sd);
        p[2].line[now] = s2 - inj * (m - sd);
        p[3].line[now] = s3 + inj * (m + sd);
        p[4].line[now] = s4 - inj * (m + sd);
        p[5].line[now] = s5 + inj * (m - sd);
        p[6].line[now] = s6 - inj * (m - sd);
        p[7].line[now] = s7 - inj * (m + sd);

        // Orthogonal stereo readout (true zero-ICC diffuse field even for mono center inputs!)
        tailScale += (tailGoal - tailScale) * 0.002f;
        outL = tailScale * H * (s0 + s1 - s2 - s3 + s4 - s5 + s6 - s7);
        outR = tailScale * H * (s0 - s1 + s2 - s3 - s4 + s5 + s6 - s7);

        now = (now + 1) & mask;
        valid = std::min(mask, valid + 1);
        energy = std::max(peak + std::fabs(inL) + std::fabs(inR), energy * 0.9995f);
        if (energy < 1e-9f) energy = 0.f;
    }

public:
    void prepare(double sr) {
        rate = float(sr);
        unsigned n = 1;
        while (float(n) < rate * 0.22f + 4) n *= 2;
        for (auto& a : p) a.line.assign(n, 0.f);
        mask = n - 1;
        unsigned en = 1;
        while (float(en) < rate * 0.183f + 4) en *= 2;
        er[0].assign(en, 0.f);
        er[1].assign(en, 0.f);
        erMask = en - 1;
        reset();
    }
    void reset() {
        now = valid = erNow = erValid = 0;
        last.on = false;
        energy = 0.f;
        erLow[0] = erLow[1] = 0.f;
        erOpen = 1; erMoves = false; erStill = 0;
        for (auto& a : p) a.low = 0.f; // (the lines keep their old sound: `valid` says how far back they may be read)
    }
    void set(const RoomIs& r, float /*open*/) {
        if (last.on && last.w == r.w && last.d == r.d && last.h == r.h && last.walls == r.walls) return;
        configure(r);
    }

    // Called by Band::walls (input l, r are already 1st-order wall reflections;
    // impL, impR are optional direct impact sounds fed into early reflections + the SAME FDN in one pass)
    void add(float& l, float& r, float impL = 0.f, float impR = 0.f) {
        float eL = 0.f, eR = 0.f;
        if (impL != 0.f || impR != 0.f || erLow[0] != 0.f || erLow[1] != 0.f || erValid > 0) {
            er[0][erNow] = impL;
            er[1][erNow] = impR;
            for (int t = 0; t < TAPS; ++t) {
                if (erValid >= erTap[0][t]) eL += er[0][(erNow - erTap[0][t]) & erMask] * erGain[t];
                if (erValid >= erTap[1][t]) eR += er[1][(erNow - erTap[1][t]) & erMask] * erGain[t];
            }
            const float open = opens();
            eL *= open; eR *= open;
            erNow = (erNow + 1) & erMask;
            erValid = std::min(erMask, erValid + 1);
            erStill = impL != 0.f || impR != 0.f ? 0 : erStill + 1;
            if (erStill > erMask) erValid = 0;
            erLow[0] += erPole * (eL - erLow[0]);
            erLow[1] += erPole * (eR - erLow[1]);
            if (std::fabs(erLow[0]) < 1e-20f) erLow[0] = 0.f;
            if (std::fabs(erLow[1]) < 1e-20f) erLow[1] = 0.f;
        } else if (erMoves) places();
        float tL, tR;
        stepFdn(l * 1.35f + erLow[0] + 0.35f * impL, r * 1.35f + erLow[1] + 0.35f * impR, tL, tR);
        l += erLow[0] + tL * 1.15f;
        r += erLow[1] + tR * 1.15f;
    }

    // Direct source/impact room processor: computes stereo early reflections + feeds the same 8-line FDN tail.
    // Adds wet early reflections + diffuse tail to outL, outR (does not overwrite direct!).
    void addSpace(const float* inL, const float* inR, float* outL, float* outR, int n, float wet = 1.f) {
        for (int i = 0; i < n; ++i) {
            if (energy == 0.f && std::fabs(inL[i]) + std::fabs(inR[i]) < 1e-9f) {
                if (erMoves) places();
                continue;
            }
            er[0][erNow] = inL[i];
            er[1][erNow] = inR[i];
            float eL = 0.f, eR = 0.f;
            // Opposite polarity on alternate R taps decorrelates early reflections for mono center sources
            for (int t = 0; t < TAPS; ++t) {
                if (erValid >= erTap[0][t]) eL += er[0][(erNow - erTap[0][t]) & erMask] * erGain[t];
                if (erValid >= erTap[1][t]) eR += er[1][(erNow - erTap[1][t]) & erMask] * erGain[t] * (t == 1 || t == 4 ? -1.f : 1.f);
            }
            const float open = opens();
            eL *= open; eR *= open;
            erNow = (erNow + 1) & erMask;
            erValid = std::min(erMask, erValid + 1);
            erLow[0] += erPole * (eL - erLow[0]);
            erLow[1] += erPole * (eR - erLow[1]);
            if (std::fabs(erLow[0]) < 1e-20f) erLow[0] = 0.f;
            if (std::fabs(erLow[1]) < 1e-20f) erLow[1] = 0.f;

            // Feed early reflections + calibrated direct into 8-line FDN for realistic D/Late (~6-10 dB)
            float tL, tR;
            stepFdn(erLow[0] + 0.38f * inL[i], erLow[1] + 0.38f * inR[i], tL, tR);
            outL[i] += wet * (erLow[0] + tL);
            outR[i] += wet * (erLow[1] + tR);
        }
    }

    bool quiet() const { return energy < 1e-6f; }
};

} // namespace s88::tabletop
