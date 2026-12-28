// Shared statistical high-frequency modal continuum and contact-roughness layer
// for struck, broken, and landing bodies (Rings, Rough, Rung).
//
// Above the first few discrete bending modes, a real plate or shell enters the
// statistical overlap regime (modal density n(f) ~ sqrt(3)*S / (2*h*c_eff),
// modes/octave growing linearly with frequency) plus broadband asperity/contact
// noise during the collision itself. Six overlapping wide bandpass bands model
// this continuum and contact transient from the same contact force, material
// loss, size, and support state as the discrete modes.
#pragma once
#include "Matter.h"
#include "Thing.h"
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace s88 {
namespace tabletop {

class StatBand {
public:
    static constexpr int BANDS = 6;
    static constexpr float FC[BANDS] = { 310.f, 660.f, 1380.f, 2750.f, 5200.f, 9400.f };
    static constexpr float Q = 1.25f;

private:
    float g[BANDS] = {}, d[BANDS] = {}, norm[BANDS] = {};
    // Continuum tail (e) and short contact-phase crunch (c), stereo L/R
    float eL[BANDS] = {}, eR[BANDS] = {}, k[BANDS] = {};
    float cL[BANDS] = {}, cR[BANDS] = {}, ck[BANDS] = {};
    // TPT SVF bandpass states (stereo decorrelated)
    float s1L[BANDS] = {}, s2L[BANDS] = {}, s1R[BANDS] = {}, s2R[BANDS] = {};
    float sr = 48000.f, corr = 0.45f;
    uint32_t rng = 0x9e3779b9u;
    bool active = false;

    static float nextNoise(uint32_t& s) {
        s ^= s << 13; s ^= s >> 17; s ^= s << 5;
        return float(int32_t(s)) * (1.f / 2147483648.f); // [-1, 1], RMS = 1/sqrt(3)
    }
    static float contactLeft(float hz, float secs) {
        const float x = 2.f * hz * secs;
        if (std::fabs(x - 1.f) < 0.02f) return 0.7854f;
        if (x > 9.f) return 1.f / (x * x);
        return std::fabs(s88m::cos(1.5707963f * x) / (1.f - x * x)) + 0.03f / (1.f + x * x);
    }
    static float matLoss(Of of, float hz) {
        const int idx = int(of);
        if (idx >= 0 && idx < stuff::MANY) return stuff::loss(idx, hz);
        const Stuff m = made(of);
        return m.loses * s88m::pow(std::max(0.05f, hz * 0.001f), 0.2f);
    }

public:
    void provision(double rate) {
        sr = float(rate);
        constexpr float invQ = 1.f / Q;
        for (int b = 0; b < BANDS; ++b) {
            const float fc = std::min(FC[b], 0.42f * sr);
            g[b] = s88m::tan(3.14159265f * fc / sr);
            d[b] = 1.f / (1.f + g[b] * (g[b] + invQ));
            // Equal-RMS normalization for unit-variance white noise through peak-1 bandpass
            const float bw = fc / Q;
            norm[b] = 1.f / std::sqrt(std::max(1e-4f, 0.5236f * bw / sr));
            k[b] = s88m::exp(-60.f / sr);
            ck[b] = s88m::exp(-180.f / sr);
        }
        reset();
    }
    void reset() {
        for (int b = 0; b < BANDS; ++b) {
            eL[b] = eR[b] = cL[b] = cR[b] = 0.f;
            s1L[b] = s2L[b] = s1R[b] = s2R[b] = 0.f;
        }
        rng = 0x9e3779b9u;
        corr = 0.45f;
        active = false;
    }

    // Physical contact strike for rigid/fracturing bodies (Rings::wakes, table, pushes).
    // level: modal-equivalent pressure scale at 30 cm; secs: Hertz contact time;
    // size: cm; grams: mass; of: material; lies: resting/contact-damped; l, r: mic gains.
    void strike(float level, float secs, Vec size, float grams, Of of, bool lies, float l, float r, uint32_t seed, float brickDull = 1.f) {
        if (!(level > 1e-6f)) return;
        const Stuff m = made(of);
        const float L = std::max({ size.x, size.y, size.z, 1.f });
        const float T = std::max(0.05f, std::min({ size.x, size.y, size.z }));
        const float W = std::max(0.5f, size.x + size.y + size.z - L - T);
        const float area = L * W;
        const float cL_ = std::sqrt(m.stiff * 1e10f / m.dense);
        const float cW_ = cL_ * std::sqrt(m.across);
        const float cEff = std::sqrt(cL_ * cW_);
        const float f1 = 1.028f * T * cL_ / (L * L) / std::sqrt(1.f + 12.f * T * T / (L * L));
        // Asymptotic bending modal density n(f) [modes/Hz]
        const float nHz = 0.866025f * area / std::max(1.f, T * cEff);
        // Crossover where discrete low modes thin out and statistical continuum takes over
        const float fOv = std::clamp(2.4f * f1, 140.f, 2400.f);
        // Surface roughness / asperity factor (wood/brick/cast-iron rougher than polished brass)
        const float roughFac = std::clamp(std::sqrt(m.rough / std::max(0.2f, m.grain)) * 0.28f, 0.25f, 1.6f);
        const bool isWood = m.across < 0.9f;
        const float supEta = lies ? (isWood ? 0.036f : 0.018f) : (isWood ? 0.010f : 0.004f);

        rng ^= seed * 2654435761u + 17u;
        if (!rng) rng = 0x9e3779b9u;
        // Larger panels radiate more spatially decorrelated high frequencies
        corr = std::clamp(0.75f - 0.00018f * area, 0.20f, 0.75f);

        for (int b = 0; b < BANDS; ++b) {
            const float fc = FC[b];
            if (fc > 0.42f * sr) continue;
            const float filt = contactLeft(fc, secs) * (fc > 180.f ? brickDull : 1.f);
            const float ka = 6.2831853f * fc / 34300.f * std::sqrt(area) * 0.5f;
            const float rad = ka * ka / (1.f + ka * ka);
            // Statistical continuum grows smoothly above fOv as modal density per octave grows (~ f * n(f))
            const float rOv = fc / fOv;
            const float ovW = (rOv * rOv) / (1.f + rOv * rOv);
            const float densW = std::min(1.6f, std::sqrt(std::max(0.05f, fc * 0.693f * nHz) * 0.25f));
            // Frequency-dependent roll-off of modal velocity for constant impulse (~ 1/sqrt(f/400))
            const float tilt = 1.f / std::sqrt(1.f + fc / 850.f);
            const float ampCont = level * 0.24f * filt * rad * ovW * densW * tilt;

            // Contact-phase broadband noise (asperity crushing + local wave radiation): strong in 0.6-9 kHz
            const float cFilt = contactLeft(fc, secs * 0.65f) * (fc > 200.f ? brickDull : 1.f);
            const float ampCrun = level * 0.20f * cFilt * roughFac * (0.35f + 0.65f * rad) / std::sqrt(1.f + fc / 3000.f);

            // Support + material loss factor
            const float group = 2.f * std::sqrt(6.2831853f * fc * T * cL_ / 3.4641f);
            const float eta = matLoss(of, fc) + supEta;
            const float gamma = 3.14159265f * fc * eta + (lies ? std::min(160.f, group / (3.f * L)) : 6.f);
            const float kb = s88m::exp(-std::clamp(gamma, 8.f, 450.f) / sr);
            // Contact burst decays in 10-40 ms (faster at higher frequencies)
            const float cGamma = 110.f + 0.032f * fc + (lies ? 45.f : 0.f);
            const float ckb = s88m::exp(-std::clamp(cGamma, 90.f, 700.f) / sr);

            const float aL = ampCont * l, aR = ampCont * r;
            const float oldE = eL[b] * eL[b] + eR[b] * eR[b];
            const float newE = aL * aL + aR * aR;
            if (newE > 1e-12f) {
                k[b] = (oldE * k[b] + newE * kb) / (oldE + newE);
                eL[b] = std::sqrt(eL[b] * eL[b] + aL * aL);
                eR[b] = std::sqrt(eR[b] * eR[b] + aR * aR);
                active = true;
            }
            const float caL = ampCrun * l, caR = ampCrun * r;
            const float oldC = cL[b] * cL[b] + cR[b] * cR[b];
            const float newC = caL * caL + caR * caR;
            if (newC > 1e-12f) {
                ck[b] = (oldC * ck[b] + newC * ckb) / (oldC + newC);
                cL[b] = std::sqrt(cL[b] * cL[b] + caL * caL);
                cR[b] = std::sqrt(cR[b] * cR[b] + caR * caR);
                active = true;
            }
        }
    }

    // Simplified physical contact excitation for Rough / Rung (instrument shells, cases, cracks).
    // amp: excitation strength; centerHz: spectral center; hard: 0 (felt) .. 1 (metal/hard wood);
    // decaySec: low-mid decay time; metal: false for wood/case, true for brass/steel.
    void impact(float amp, float centerHz, float hard, float decaySec, bool metal, uint32_t seed) {
        if (!(amp > 1e-5f)) return;
        hard = std::clamp(hard, 0.f, 1.f);
        rng ^= seed * 2654435761u + 31u;
        if (!rng) rng = 0x9e3779b9u;
        corr = 0.40f;
        const float secs = 0.00018f + 0.0022f * (1.f - hard) * (1.f - hard);
        const float baseEta = metal ? 0.008f : 0.032f;
        const float minGamma = 6.9078f / std::max(0.03f, decaySec);

        for (int b = 0; b < BANDS; ++b) {
            const float fc = FC[b];
            if (fc > 0.42f * sr) continue;
            const float filt = contactLeft(fc, secs);
            const float dist = s88m::log2(fc / std::max(120.f, centerHz));
            const float shape = s88m::exp(-0.18f * dist * dist);
            const float hiBoost = fc > 1000.f ? (0.55f + 0.95f * hard) : 0.70f;
            const float ampCont = amp * 0.38f * filt * shape * hiBoost;
            const float ampCrun = amp * 0.36f * contactLeft(fc, secs * 0.55f) * (0.40f + 0.95f * hard) / std::sqrt(1.f + fc / 3800.f);

            const float gamma = std::max(minGamma, 3.14159265f * fc * baseEta * s88m::pow(fc * 0.001f, metal ? 0.05f : 0.25f));
            const float kb = s88m::exp(-std::clamp(gamma, 10.f, 450.f) / sr);
            const float cGamma = 130.f + 0.035f * fc;
            const float ckb = s88m::exp(-std::clamp(cGamma, 110.f, 700.f) / sr);

            const float oldE = eL[b] * eL[b];
            const float newE = ampCont * ampCont;
            if (newE > 1e-12f) {
                k[b] = (oldE * k[b] + newE * kb) / (oldE + newE);
                eL[b] = eR[b] = std::sqrt(oldE + newE);
                active = true;
            }
            const float oldC = cL[b] * cL[b];
            const float newC = ampCrun * ampCrun;
            if (newC > 1e-12f) {
                ck[b] = (oldC * ck[b] + newC * ckb) / (oldC + newC);
                cL[b] = cR[b] = std::sqrt(oldC + newC);
                active = true;
            }
        }
    }

    // Add stereo statistical band signal to outL, outR (block-size exact!)
    void play(float* outL, float* outR, int n, float gainL = 1.f, float gainR = 1.f) {
        if (!active) return;
        constexpr float invQ = 1.f / Q;
        const float cA = corr, cB = std::sqrt(std::max(0.f, 1.f - corr * corr));
        bool any = false;
        for (int i = 0; i < n; ++i) {
            const float w0 = nextNoise(rng);
            const float w1 = nextNoise(rng);
            const float nL = w0;
            const float nR = cA * w0 + cB * w1;
            float yL = 0.f, yR = 0.f;
            bool stepAny = false;
            for (int b = 0; b < BANDS; ++b) {
                const float ampL = eL[b] + cL[b], ampR = eR[b] + cR[b];
                if (ampL + ampR < 1e-7f) {
                    eL[b] = eR[b] = cL[b] = cR[b] = 0.f;
                    s1L[b] = s2L[b] = s1R[b] = s2R[b] = 0.f;
                    continue;
                }
                stepAny = true;
                const float gb = g[b], db = d[b], rg = invQ + gb;
                // Left TPT SVF bandpass
                const float hpL = (nL - rg * s1L[b] - s2L[b]) * db;
                const float bpL = gb * hpL + s1L[b]; s1L[b] = gb * hpL + bpL;
                const float lpL = gb * bpL + s2L[b]; s2L[b] = gb * bpL + lpL;
                // Right TPT SVF bandpass
                const float hpR = (nR - rg * s1R[b] - s2R[b]) * db;
                const float bpR = gb * hpR + s1R[b]; s1R[b] = gb * hpR + bpR;
                const float lpR = gb * bpR + s2R[b]; s2R[b] = gb * bpR + lpR;

                const float nb = norm[b];
                yL += bpL * nb * ampL;
                yR += bpR * nb * ampR;

                eL[b] *= k[b]; eR[b] *= k[b];
                cL[b] *= ck[b]; cR[b] *= ck[b];
                if (eL[b] < 1e-7f) eL[b] = 0.f;
                if (eR[b] < 1e-7f) eR[b] = 0.f;
                if (cL[b] < 1e-7f) cL[b] = 0.f;
                if (cR[b] < 1e-7f) cR[b] = 0.f;
            }
            outL[i] += yL * gainL;
            outR[i] += yR * gainR;
            if (!stepAny) { active = false; break; }
        }
    }

    // Mono sample tick for Rung (block-size exact!)
    float tickMono() {
        if (!active) return 0.f;
        constexpr float invQ = 1.f / Q;
        const float nL = nextNoise(rng);
        float y = 0.f;
        bool stepAny = false;
        for (int b = 0; b < BANDS; ++b) {
            const float amp = eL[b] + cL[b];
            if (amp < 1e-7f) {
                eL[b] = cL[b] = s1L[b] = s2L[b] = 0.f;
                continue;
            }
            stepAny = true;
            const float gb = g[b], db = d[b], rg = invQ + gb;
            const float hp = (nL - rg * s1L[b] - s2L[b]) * db;
            const float bp = gb * hp + s1L[b]; s1L[b] = gb * hp + bp;
            const float lp = gb * bp + s2L[b]; s2L[b] = gb * bp + lp;
            y += bp * norm[b] * amp;
            eL[b] *= k[b]; cL[b] *= ck[b];
            if (eL[b] < 1e-7f) eL[b] = 0.f;
            if (cL[b] < 1e-7f) cL[b] = 0.f;
        }
        if (!stepAny) active = false;
        return y;
    }

    bool quiet() const { return !active; }
};

} // namespace tabletop
} // namespace s88
