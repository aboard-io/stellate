// CHIP (docs/STELLATE88.md section 63), the voice's side: where a note is in its macros, each chip voice's counters, and
// one sample of a chip voice. Synth.cpp calls these from its control blocks and its samples; a patch without a chip never
// reaches them. Internal to the engine.
#pragma once
#include "Maths.h"
#include "Chip.h"
#include "Model.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {

struct ChipState {
    bool on = false, held = true;
    int64_t pos = 0;   // samples since the note started
    double next = 0;   // the next tick, in samples since the start
    int64_t nextS = 0; // (rounded)
    int tick = 0;      // ticks so far
    int mpos[numMacs] = {};
    // what the macros leave: ARP semitones over the note (or a note: arpAbs), PITCH cents, VOL 0..15, DUTY (-1 none), NOISE
    float arp = 0, cents = 0;
    bool arpAbs = false;
    int vol = 15, duty = -1, noise = CN_OWN;
    int cube[3] = { -1, -1, -1 }; // the cube registers: X, Y, Z for the sound's cube operators (-1: each its own)
    // each chip voice: its tone, buzzer envelope, gating square and noise counters, and its LFSR
    double ph[4] = {}, eph[4] = {}, sph[4] = {}, nph[4] = {};
    uint32_t lfsr[4] = { 1, 1, 1, 1 };
    // this block's: increments (tone, envelope, square), duty index, wave picked, noise mode, the level's centre (no DC)
    double inc[4] = {}, einc[4] = {}, sinc[4] = {};
    int dIdx[4] = {}, wsel[4] = {}, nmode[4] = {};
    float center[4] = {}, uni[4] = {};
    float dcX = 0, dcY = 0; // the console mix's DC blocker
    double ninc[4] = {};    // (63.2) the noise's shift a sample, on its chip's period table (FREE: from the pitch)
    // (63.3) the minBLEP's corrections to come, a ring of MINBLEP_LEN samples for each chip voice (in the DAC's 0..1)
    float blep[4][MINBLEP_LEN] = {};
    int bpos[4] = {};
};

namespace chipv {
inline float blep(double x, double dt) { // a two-sample polyBLEP residual, x cycles after a step
    if (x < dt) { const double t = x / dt; return float(t + t - t * t - 1); }
    if (x > 1 - dt) { const double t = (x - 1) / dt; return float(t * t + t + t + 1); }
    return 0.f;
}
inline bool repeats(int shape) { return shape <= BZ_TRIUP; }
// (63.3) the 32 steps of a TRIANGLE or a WAVE: step s's level (0..1)
inline float stepLevel(const ChipPatch& P, int cv, int wsel, int s) {
    s &= 31;
    if (cv == CV_TRI) return float(s < 16 ? 15 - s : s - 16) / 15;
    return float(P.wram[size_t(wsel)][size_t(s)]) / 15;
}
// (63.3) every step the phase crossed this sample (p after it, in steps of 32 a cycle, inc32 a sample) put into the ring
// as its minBLEP's correction: the step made band-limited over the next MINBLEP_LEN samples; then this sample's
inline float minBlep(float* ring, int& rp, const ChipPatch& P, int cv, int wsel, double p32, double inc32) {
    if (inc32 > 0) {
        const float* T = chipMinBlep();
        for (double b = std::floor(p32 - inc32) + 1; b <= p32 + 1e-12; b += 1) {
            const int s = int(b);
            const float du = stepLevel(P, cv, wsel, s) - stepLevel(P, cv, wsel, s - 1);
            if (du == 0) continue;
            const double ago = std::clamp((p32 - b) / inc32, 0.0, 1.0); // (samples since the step)
            for (int m = 0; m < MINBLEP_LEN; ++m) {
                const double x = (ago + m) * MINBLEP_OS;
                const int i = int(x);
                const float t = i >= MINBLEP_LEN * MINBLEP_OS ? 1.f : T[i] + (T[i + 1] - T[i]) * float(x - i);
                ring[(rp + m) & (MINBLEP_LEN - 1)] += du * (t - 1);
            }
        }
    }
    const float y = ring[rp];
    ring[rp] = 0;
    rp = (rp + 1) & (MINBLEP_LEN - 1);
    return y;
}
inline float meanVol() { static const float m = [] { float s = 0; for (float v : CHIP_VOL) s += v; return s / 16; }(); return m; }
} // namespace chipv

inline void chipNoteOn(ChipState& c) {
    c = ChipState();
    c.on = true;
}

// one tick: every table with values moves on
inline void chipTick(ChipState& c, const ChipPatch& P) {
    for (int k = 0; k < numMacs; ++k) {
        const Macro& m = P.mac[size_t(k)];
        if (m.n <= 0) continue;
        const int v = macroStep(m, c.mpos[k], c.held);
        switch (k) {
        case MAC_ARP: c.arp = float(v); c.arpAbs = m.mode == 1; break;
        case MAC_PITCH: c.cents = m.mode == 1 ? float(v) : std::clamp(c.cents + float(v), -4800.f, 4800.f); break;
        case MAC_VOL: c.vol = std::clamp(v, 0, 15); break;
        case MAC_DUTY: c.duty = std::clamp(v, 0, 7); break;
        case MAC_CUBE: case MAC_CUBEY: case MAC_CUBEZ: c.cube[k - MAC_CUBE] = std::clamp(v, 0, 127); break;
        default: c.noise = std::clamp(v, 0, 2); break;
        }
    }
    ++c.tick;
}

inline void chipRelease(ChipState& c, const ChipPatch& P) {
    if (!c.held) return;
    c.held = false;
    for (int k = 0; k < numMacs; ++k) macroRelease(P.mac[size_t(k)], c.mpos[k]);
}

// a control block's constants for the chip voices (opHz: each operator's pitch, already on its period register)
inline void chipBlock(ChipState& c, const ChipPatch& P, const std::array<Op, numOps>& ops, const double* opHz, double sr) {
    for (int k = 0; k < 4; ++k) {
        const int cv = P.voice[k];
        if (cv == CV_NONE || ops[size_t(k)].type != OP_OSC) continue;
        c.inc[k] = opHz[k] / sr;
        // the duty: the DUTY table's, else the nearest of the four to the operator's own width
        if (c.duty >= 0) c.dIdx[k] = c.duty & 3;
        else { const float pw = ops[size_t(k)].pw; c.dIdx[k] = pw < 18.75f ? 0 : pw < 37.5f ? 1 : pw < 62.5f ? 2 : 3; }
        c.wsel[k] = std::clamp(c.duty < 0 ? 0 : c.duty, 0, std::max(1, P.nw) - 1);
        c.nmode[k] = c.noise != CN_OWN ? c.noise : cv == CV_NOISE ? CN_LONG : CN_OWN;
        if (c.nmode[k] != CN_OWN && P.clock != CK_FREE) c.ninc[k] = chipNoiseHz(opHz[k] * (c.nmode[k] == CN_SHORT ? 93 : 32), P.clock) / sr; // (63.2)
        if (cv == CV_WAVE) {
            float s = 0;
            for (uint8_t x : P.wram[size_t(c.wsel[k])]) s += float(x);
            c.center[k] = s / (15.f * wramLen);
        } else if (cv == CV_BUZZ) {
            const int shape = c.duty >= 0 ? c.duty : P.buzz; // (DUTY picks the buzzer's shape)
            c.dIdx[k] = shape;
            c.einc[k] = chipQuantHz(opHz[k] * double(P.ratio), P.clock, cv, true) / sr;
            c.sinc[k] = chipQuantHz(opHz[k] * s88m::pow(2.0, double(P.semi) / 12), P.clock, CV_PULSE) / sr;
            const float g = P.sq / 100;
            const float lev = chipv::repeats(shape) || c.eph[k] < 1 ? chipv::meanVol() : (shape == BZ_DOWNHIGH || shape == BZ_UPHIGH ? 1.f : 0.f);
            c.center[k] = lev * (1 - 0.5f * g);
        } else c.center[k] = 0.5f;
    }
}

// one sample of chip voice k: bipolar (its average taken off); c.uni[k] keeps the DAC's 0..1 for the console mix
inline float chipSample(ChipState& c, const ChipPatch& P, int k) {
    const int cv = P.voice[k];
    double& p = c.ph[k];
    const double inc = c.inc[k];
    p += inc;
    const bool wrapped = p >= 1;
    if (wrapped) p -= std::floor(p);
    float u = 0, w = 0;
    const int nm = c.nmode[k];
    bool noiseBit = false;
    if (nm != CN_OWN) { // the LFSR, clocked from the voice's pitch: 15 bits, or its short loop (93 steps: a tone)
        const bool sh = nm == CN_SHORT;
        c.nph[k] += P.clock == CK_FREE ? inc * (sh ? 93 : 32) : c.ninc[k];
        uint32_t& r = c.lfsr[k];
        while (c.nph[k] >= 1) {
            c.nph[k] -= 1;
            const uint32_t fb = (r ^ (r >> (sh ? 6 : 1))) & 1u;
            r = (r >> 1) | (fb << 14);
        }
        noiseBit = (r & 1u) == 0;
    }
    switch (cv) {
    case CV_PULSE: {
        if (nm != CN_OWN) { u = noiseBit ? 1.f : 0.f; w = 2 * u - 1; break; }
        const double d = CHIP_DUTY[c.dIdx[k] & 3], dt = std::min(inc, 0.25);
        double t2 = p - d;
        if (t2 < 0) t2 += 1;
        const float x = (p < d ? 1.f : -1.f) + chipv::blep(p, dt) - chipv::blep(t2, dt);
        u = std::clamp((x + 1) * 0.5f, 0.f, 1.f);
        w = x - float(2 * d - 1);
        break;
    }
    case CV_TRI: {
        if (nm != CN_OWN) { u = noiseBit ? 1.f : 0.f; w = 2 * u - 1; break; }
        const int st = std::min(31, int(p * 32)), lv = st < 16 ? 15 - st : st - 16;
        u = float(lv) / 15;
        if (P.blep) u += chipv::minBlep(c.blep[k], c.bpos[k], P, cv, 0, p * 32 + (wrapped ? 32 : 0), inc * 32); // (63.3)
        w = 2 * u - 1;
        break;
    }
    case CV_WAVE: {
        if (nm != CN_OWN) { u = noiseBit ? 1.f : 0.f; w = 2 * u - 1; break; }
        u = float(P.wram[size_t(c.wsel[k])][size_t(std::min(31, int(p * 32)))]) / 15;
        if (P.blep) u += chipv::minBlep(c.blep[k], c.bpos[k], P, cv, c.wsel[k], p * 32 + (wrapped ? 32 : 0), inc * 32); // (63.3)
        w = 2 * (u - c.center[k]);
        break;
    }
    case CV_NOISE:
        u = noiseBit ? 1.f : 0.f;
        w = 2 * u - 1;
        break;
    default: { // CV_BUZZ: the envelope repeated at audio rate, gated by the square (and by the noise, if the table asks)
        const int shape = c.dIdx[k];
        double& e = c.eph[k];
        e += c.einc[k];
        if (chipv::repeats(shape)) { if (e >= 2) e -= 2 * std::floor(e / 2); }
        else if (e > 2) e = 2;
        float lev = CHIP_VOL[buzzStep(shape, e)];
        c.sph[k] += c.sinc[k];
        if (c.sph[k] >= 1) c.sph[k] -= std::floor(c.sph[k]);
        const float g = P.sq / 100;
        if (g > 0 && c.sph[k] >= 0.5) lev *= 1 - g;
        if (nm != CN_OWN && !noiseBit) lev = 0;
        u = lev;
        w = 2 * (u - c.center[k]);
        break;
    }
    }
    c.uni[k] = u;
    return w;
}

// the console mix of the chip voices (lv: each one's level, on the 4-bit table): the pulse DAC takes PULSE and BUZZ,
// the other the TRIANGLE and WAVE (as the triangle) and the NOISE; made as loud as one pulse is in the linear mix, its
// average let go (a 20 Hz high-pass, as the console's output)
// what the voices put into the console's two DACs: the pulse DAC's input, the triangle-noise DAC's (tri and noise
// weighted as its resistors weigh them: consoleTnd)
inline void chipConsoleIn(const ChipState& c, const ChipPatch& P, const float* lv, const bool* chipOp, float& pu, float& tr, float& nz) {
    pu = tr = nz = 0;
    for (int k = 0; k < 4; ++k) {
        if (!chipOp[k]) continue;
        const float a = c.uni[k] * 15 * std::min(1.f, lv[k]);
        const int cv = P.voice[k];
        if (cv == CV_PULSE || cv == CV_BUZZ) pu += a;
        else if (cv == CV_NOISE) nz += a;
        else tr += a;
    }
}
inline float chipConsole(ChipState& c, const ChipPatch& P, const float* lv, const bool* chipOp, double sr) {
    float pu, tr, nz;
    chipConsoleIn(c, P, lv, chipOp, pu, tr, nz);
    const float y = consoleMix(pu, tr, nz) * 13.39f;
    const float hp = y - c.dcX + c.dcY * float(1 - 2 * 3.14159265358979 * 20 / sr);
    c.dcX = y;
    c.dcY = std::fabs(hp) < 1e-20f ? 0.f : hp;
    return c.dcY;
}

} // namespace s88
