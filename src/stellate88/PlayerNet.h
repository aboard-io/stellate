// STELLATE 88: PlayerNet — Shared 100 Hz Neural Controller & Lightweight Neural-DDSP Voice
// Pure C++17, zero external dependencies, deterministic across x86/ARM/WASM, zero heap allocations
// on the audio thread. Drives:
//   - Melodic VOX-88 singing & speech coarticulation (continuous enunciation 0..1)
//   - Instrumental player coarticulation (BRASS lip/breath slurs, WIND embouchure, BOW phrasing)
//   - Lightweight Neural-DDSP harmonic + filtered-noise synthesis (alongside classic & physical models)
//
// Binary ROM card format ("S88PNET1", little-endian):
//   [0..7]   char[8]   magic = "S88PNET1"
//   [8..9]   uint16    version = 1
//   [10..11] uint16    role (0=VOX, 1=BRASS, 2=WIND, 3=BOW, 4=DDSP)
//   [12..13] uint16    inDim  (<= MAX_IN)
//   [14..15] uint16    hidDim (<= MAX_HID)
//   [16..17] uint16    outDim (<= MAX_OUT)
//   [18..19] uint16    rateHz (100)
//   Then for GRU cell (3 gates: z, r, n; each has W_ih [hid x in] + W_hh [hid x hid] + b [hid]):
//     For each matrix M of size rows*cols: float32 scale, int8_t[rows*cols] qweights
//     For each bias vector b of size len:  float32[len]
//   Then Linear readout W_out [out x hid] (float32 scale + int8_t) + b_out [out] (float32)
//   Then output affine range: float32 outMin[out], float32 outMax[out]
#pragma once
#include "Maths.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

namespace s88 {
namespace pnet {

constexpr int MAX_IN = 48;
constexpr int MAX_HID = 64;
constexpr int MAX_OUT = 32;

enum Role : uint16_t {
    ROLE_VOX = 0,
    ROLE_BRASS = 1,
    ROLE_WIND = 2,
    ROLE_BOW = 3,
    ROLE_DDSP = 4,
    ROLE_DDSP_FAM0 = 5,
    ROLE_DDSP_FAM15 = 20,
    ROLE_COUNT = 21,
};

inline float fastSigmoid(float x) {
    x = std::max(-12.f, std::min(12.f, x));
    return 1.f / (1.f + s88m::exp(-x));
}

inline float fastTanh(float x) {
    x = std::max(-10.f, std::min(10.f, x));
    const float e = s88m::exp(-2.f * x);
    return (1.f - e) / (1.f + e);
}

struct QMat {
    int rows = 0, cols = 0;
    float scale = 0.f;
    std::vector<int8_t> q;

    void matvecAdd(const float* x, float* y) const {
        if (!rows || !cols || q.size() < size_t(rows) * size_t(cols)) return;
        const int8_t* p = q.data();
        const float sc = scale;
        for (int r = 0; r < rows; ++r) {
            float acc = 0.f;
            for (int c = 0; c < cols; ++c) acc += float(p[c]) * x[c];
            y[r] += acc * sc;
            p += cols;
        }
    }
};

struct Model {
    uint16_t version = 1;
    uint16_t role = ROLE_VOX;
    int inDim = 0, hidDim = 0, outDim = 0;
    int rateHz = 100;
    bool loaded = false;

    // GRU gates: 0=update(z), 1=reset(r), 2=candidate(n)
    QMat wih[3], whh[3];
    std::vector<float> bh[3];

    // Linear readout
    QMat wout;
    std::vector<float> bout;
    std::vector<float> outMin, outMax;

    static bool readBytes(const uint8_t*& p, const uint8_t* end, void* dst, size_t n) {
        if (size_t(end - p) < n) return false;
        std::memcpy(dst, p, n);
        p += n;
        return true;
    }

    static bool readU16(const uint8_t*& p, const uint8_t* end, uint16_t& v) {
        uint8_t b[2];
        if (!readBytes(p, end, b, 2)) return false;
        v = uint16_t(b[0]) | (uint16_t(b[1]) << 8);
        return true;
    }

    static bool readF32(const uint8_t*& p, const uint8_t* end, float& v) {
        return readBytes(p, end, &v, 4);
    }

    static bool readQMat(const uint8_t*& p, const uint8_t* end, int rows, int cols, QMat& m) {
        m.rows = rows; m.cols = cols;
        if (!readF32(p, end, m.scale)) return false;
        const size_t n = size_t(rows) * size_t(cols);
        m.q.resize(n);
        return readBytes(p, end, m.q.data(), n);
    }

    static bool readFVec(const uint8_t*& p, const uint8_t* end, int len, std::vector<float>& v) {
        v.resize(size_t(len));
        return readBytes(p, end, v.data(), size_t(len) * 4);
    }

    bool loadBinary(const uint8_t* data, size_t size) {
        loaded = false;
        if (!data || size < 20) return false;
        if (std::memcmp(data, "S88PNET1", 8) != 0) return false;
        const uint8_t* p = data + 8;
        const uint8_t* end = data + size;
        uint16_t inD = 0, hidD = 0, outD = 0, rHz = 100;
        if (!readU16(p, end, version) || !readU16(p, end, role) ||
            !readU16(p, end, inD) || !readU16(p, end, hidD) ||
            !readU16(p, end, outD) || !readU16(p, end, rHz)) return false;
        if (version != 1 || inD < 1 || inD > MAX_IN || hidD < 1 || hidD > MAX_HID || outD < 1 || outD > MAX_OUT) return false;
        inDim = int(inD); hidDim = int(hidD); outDim = int(outD); rateHz = std::max(10, int(rHz));

        for (int g = 0; g < 3; ++g) {
            if (!readQMat(p, end, hidDim, inDim, wih[g])) return false;
            if (!readQMat(p, end, hidDim, hidDim, whh[g])) return false;
            if (!readFVec(p, end, hidDim, bh[g])) return false;
        }
        if (!readQMat(p, end, outDim, hidDim, wout)) return false;
        if (!readFVec(p, end, outDim, bout)) return false;
        if (!readFVec(p, end, outDim, outMin)) return false;
        if (!readFVec(p, end, outDim, outMax)) return false;
        loaded = true;
        return true;
    }
};

// Zero-allocation per-voice 100 Hz recurrent state runner
struct Runner {
    float h[MAX_HID] = {};
    float y[MAX_OUT] = {};

    void reset() {
        std::fill(h, h + MAX_HID, 0.f);
        std::fill(y, y + MAX_OUT, 0.f);
    }

    void step(const Model& m, const float* x) {
        if (!m.loaded) return;
        const int H = m.hidDim, O = m.outDim;
        float z[MAX_HID], r[MAX_HID], n[MAX_HID], rh[MAX_HID];

        for (int i = 0; i < H; ++i) { z[i] = m.bh[0][size_t(i)]; r[i] = m.bh[1][size_t(i)]; }
        m.wih[0].matvecAdd(x, z);
        m.whh[0].matvecAdd(h, z);
        m.wih[1].matvecAdd(x, r);
        m.whh[1].matvecAdd(h, r);

        for (int i = 0; i < H; ++i) {
            z[i] = fastSigmoid(z[i]);
            r[i] = fastSigmoid(r[i]);
            rh[i] = r[i] * h[i];
            n[i] = m.bh[2][size_t(i)];
        }
        m.wih[2].matvecAdd(x, n);
        m.whh[2].matvecAdd(rh, n);
        for (int i = 0; i < H; ++i) {
            const float cand = fastTanh(n[i]);
            h[i] = (1.f - z[i]) * cand + z[i] * h[i];
        }

        for (int i = 0; i < O; ++i) y[i] = m.bout[size_t(i)];
        m.wout.matvecAdd(h, y);
        for (int i = 0; i < O; ++i) {
            const float u = fastSigmoid(y[i]);
            y[i] = m.outMin[size_t(i)] + u * (m.outMax[size_t(i)] - m.outMin[size_t(i)]);
        }
    }
};

// Shared card registry (loaded once off-audio-thread, read-only from voices)
struct Registry {
    std::array<Model, ROLE_COUNT> models;

    bool loadCard(const uint8_t* data, size_t size) {
        Model m;
        if (!m.loadBinary(data, size)) return false;
        if (m.role >= ROLE_COUNT) return false;
        models[m.role] = std::move(m);
        return true;
    }

    const Model* get(Role r) const {
        return (r < ROLE_COUNT && models[r].loaded) ? &models[r] : nullptr;
    }
};

inline Registry& registry() {
    static Registry R;
    return R;
}

// =========================================================================
// =========================================================================
// Neural-DDSP v2 Voice:
//   - 16 Bark-spaced log-dB harmonic envelope bands (pitch-invariant body/tract resonances)
//   - True minimum-phase harmonic dispersion via 32-pt real cepstrum at 100 Hz (zero extra trig/sample)
//   - 8-band Bark stochastic noise filterbank (bow rosin, flute chiff, breath aspiration, hammer thump)
//   - Cycle-level pitch jitter, amplitude shimmer, high-frequency aperiodicity & glottal noise pulsing
//   - Built-in 4-tap lowpass-damped acoustic body / early-reflection micro-diffuser (zero heap alloc)
// =========================================================================
static constexpr int DDSP_H_BANDS = 16;
static constexpr int DDSP_N_BANDS = 8;

static constexpr float DDSP_H_HZ[DDSP_H_BANDS] = {
    110.f, 165.f, 235.f, 330.f, 455.f, 620.f, 840.f, 1130.f,
    1510.f, 2000.f, 2630.f, 3450.f, 4500.f, 5850.f, 7600.f, 10000.f
};
static constexpr float DDSP_N_HZ[DDSP_N_BANDS] = {
    220.f, 460.f, 880.f, 1550.f, 2600.f, 4200.f, 6600.f, 10200.f
};

struct DdspParams {
    float f0 = 220.f;          // Fundamental Hz
    float amp = 0.5f;          // Voiced harmonic amplitude (0..1.5)
    float tilt = 1.4f;         // Spectral rolloff exponent (legacy / bright trim)
    float oddEven = 0.5f;      // 0 = pure odd (clarinet/hollow), 0.5 = balanced, 1 = even-boosted
    float f[3] = { 600.f, 1200.f, 2600.f };  // 3 spectral formant peaks (Hz)
    float bw[3] = { 90.f, 130.f, 220.f };    // Formant bandwidths (Hz)
    float fg[3] = { 1.0f, 0.7f, 0.45f };     // Formant weights (0..2)
    float formantMix = 0.75f;  // Legacy formant mix (when !useBands)
    float noiseAmp = 0.05f;    // Global noise scale / legacy single-band noise amp
    float noiseHz = 2800.f;    // Legacy single-band noise centre Hz
    float noiseQ = 1.6f;       // Legacy single-band noise Q

    // Neural-DDSP v2 real-audio spectral fields
    bool useBands = false;     // true: use 16 Bark harmonic dB bands + 8 Bark noise dB bands
    float hBandDb[DDSP_H_BANDS] = {
        -6.f, -4.f, -2.f, 0.f, -2.f, -5.f, -8.f, -11.f,
        -14.f, -18.f, -22.f, -26.f, -31.f, -36.f, -42.f, -48.f
    };
    float nBandDb[DDSP_N_BANDS] = {
        -48.f, -46.f, -44.f, -42.f, -40.f, -42.f, -46.f, -52.f
    };
    float aperiodicity = 0.14f;   // 0..0.9: jitter/shimmer + HF aperiodic breath crossover
    float bodyMix = 0.24f;        // 0..0.65: 4-tap acoustic body / early-reflection diffuser
    float formantOverlay = 0.f;   // 0..1: cascaded all-pole vocal formant sculpt on top of Bark bands
    float noisePulse = 0.f;       // 0..1: glottal/cycle pulsing of stochastic noise bands
    float brightTrimDb = 0.f;     // -12..+12 dB spectral tilt user trim around 1 kHz
};

struct DdspVoice {
    static constexpr int MAX_HARMS = 48;
    static constexpr int BODY_MASK = 1023; // 1024-sample power-of-2 ring buffer (~21ms @ 48kHz)
    double sr = 48000.0;
    double ph = 0.0;
    uint32_t rng = 0x58812345u;

    // Smoothed minimum-phase harmonic weights (cos/sin components, updated at 100 Hz)
    float hCos[MAX_HARMS] = {};
    float hSin[MAX_HARMS] = {};
    float hCosTgt[MAX_HARMS] = {};
    float hSinTgt[MAX_HARMS] = {};
    float ampCur = 0.f, ampTgt = 0.f;
    float f0Cur = 220.f, f0Tgt = 220.f;
    float aperiodCur = 0.14f, bodyMixCur = 0.24f, noisePulseCur = 0.f;

    // Per-cycle organic pitch jitter & amplitude shimmer
    float jitWalk = 0.f, shimWalk = 0.f;
    float jitRatio = 1.f, shimGain = 1.f;
    float driftPh = 0.f;

    // 8-band Bark stochastic residual noise filterbank (2-pole constant-skirt resonators)
    float nbG[DDSP_N_BANDS] = {};
    float nbB[DDSP_N_BANDS] = {};
    float nbC[DDSP_N_BANDS] = {};
    float nbx1[DDSP_N_BANDS] = {}, nbx2[DDSP_N_BANDS] = {};
    float nby1[DDSP_N_BANDS] = {}, nby2[DDSP_N_BANDS] = {};
    float nAmp[DDSP_N_BANDS] = {};
    float nAmpTgt[DDSP_N_BANDS] = {};
    float noiseGateLp = 0.f;

    // Legacy single-band bandpass (used only if !useBands)
    bool usingBands = false;
    float noiseCur = 0.f, noiseTgt = 0.f;
    float bpG = 0.f, bpB = 0.f, bpC = 0.f;
    float bx1 = 0.f, bx2 = 0.f, by1 = 0.f, by2 = 0.f;

    // 4-tap prime-delay lowpass-damped acoustic body / early-reflection diffuser
    float bodyBuf[BODY_MASK + 1] = {};
    int bodyIdx = 0;
    int bodyTap[4] = { 83, 163, 283, 467 };
    float bodyLp = 0.f;
    float dcX1 = 0.f, dcY1 = 0.f;

    static inline float dbToLin(float db) {
        return float(s88m::exp(double(std::max(-72.f, std::min(12.f, db))) * 0.11512925464970229));
    }

    static inline float sampleBarkDb(const float* bandDb, float hz) {
        if (hz <= DDSP_H_HZ[0]) return bandDb[0];
        if (hz >= DDSP_H_HZ[DDSP_H_BANDS - 1]) return bandDb[DDSP_H_BANDS - 1];
        // Binary/linear scan on 16 sorted knots (log-frequency interpolation)
        int lo = 0;
        while (lo < DDSP_H_BANDS - 2 && hz > DDSP_H_HZ[lo + 1]) ++lo;
        const float f0 = DDSP_H_HZ[lo], f1 = DDSP_H_HZ[lo + 1];
        const float u = float(s88m::log(double(hz / f0)) / s88m::log(double(f1 / f0)));
        return bandDb[lo] + (bandDb[lo + 1] - bandDb[lo]) * std::max(0.f, std::min(1.f, u));
    }

    void prepare(double sampleRate) {
        sr = std::max(8000.0, sampleRate);
        // Precompute 8-band Bark resonator coefficients (Q = 1.45 for smooth overlapping coverage)
        for (int b = 0; b < DDSP_N_BANDS; ++b) {
            const float fc = std::min(float(sr * 0.43), DDSP_N_HZ[b]);
            const float bw = std::max(85.f, fc / 1.45f);
            const double r = s88m::exp(-3.14159265358979323846 * double(bw) / sr);
            const double w0 = 2.0 * 3.14159265358979323846 * double(fc) / sr;
            nbB[b] = float(2.0 * r * s88m::cos(w0));
            nbC[b] = float(-r * r);
            // Peak-unity normalized bandpass gain scaled by sqrt(bw/fc) for balanced spectral power
            nbG[b] = float((1.0 - r * r) * 0.5);
        }
        // Scale 4 prime acoustic body / early-reflection taps to sample rate (1.7, 3.4, 5.9, 9.7 ms)
        const double sc = sr / 48000.0;
        bodyTap[0] = std::max(11, std::min(BODY_MASK - 2, int(std::lround(83.0 * sc))));
        bodyTap[1] = std::max(23, std::min(BODY_MASK - 2, int(std::lround(163.0 * sc))));
        bodyTap[2] = std::max(41, std::min(BODY_MASK - 2, int(std::lround(283.0 * sc))));
        bodyTap[3] = std::max(67, std::min(BODY_MASK - 2, int(std::lround(467.0 * sc))));
        reset();
    }

    void reset() {
        ph = 0.0;
        std::fill(hCos, hCos + MAX_HARMS, 0.f);
        std::fill(hSin, hSin + MAX_HARMS, 0.f);
        std::fill(hCosTgt, hCosTgt + MAX_HARMS, 0.f);
        std::fill(hSinTgt, hSinTgt + MAX_HARMS, 0.f);
        ampCur = ampTgt = 0.f;
        noiseCur = noiseTgt = 0.f;
        std::fill(nbx1, nbx1 + DDSP_N_BANDS, 0.f);
        std::fill(nbx2, nbx2 + DDSP_N_BANDS, 0.f);
        std::fill(nby1, nby1 + DDSP_N_BANDS, 0.f);
        std::fill(nby2, nby2 + DDSP_N_BANDS, 0.f);
        std::fill(nAmp, nAmp + DDSP_N_BANDS, 0.f);
        std::fill(nAmpTgt, nAmpTgt + DDSP_N_BANDS, 0.f);
        bx1 = bx2 = by1 = by2 = 0.f;
        std::fill(bodyBuf, bodyBuf + BODY_MASK + 1, 0.f);
        bodyIdx = 0; bodyLp = 0.f; dcX1 = dcY1 = 0.f;
        jitWalk = shimWalk = 0.f; jitRatio = shimGain = 1.f;
        driftPh = 0.f; noiseGateLp = 0.f;
    }

    void setFrame(const DdspParams& p, bool snap = false) {
        f0Tgt = std::max(24.f, std::min(float(sr * 0.42), p.f0));
        ampTgt = std::max(0.f, std::min(1.8f, p.amp));
        aperiodCur = std::max(0.f, std::min(0.95f, p.aperiodicity));
        bodyMixCur = std::max(0.f, std::min(0.65f, p.bodyMix));
        noisePulseCur = std::max(0.f, std::min(1.f, p.noisePulse));
        usingBands = p.useBands;
        if (snap) { f0Cur = f0Tgt; ampCur = ampTgt; }

        const float nyq = float(sr * 0.45);
        const float oe = std::max(0.f, std::min(1.f, p.oddEven));
        const float tilt = std::max(0.4f, std::min(4.0f, p.tilt));
        const float fmix = std::max(0.f, std::min(1.f, p.formantMix));
        const float fOver = std::max(0.f, std::min(1.f, p.formantOverlay));

        float mag[MAX_HARMS] = {};
        float normSq = 0.f;

        for (int k = 0; k < MAX_HARMS; ++k) {
            const float h = float(k + 1);
            const float fh = f0Tgt * h;
            if (fh >= nyq) { mag[k] = 0.f; continue; }
            const float nyqFade = fh > nyq * 0.82f ? (nyq - fh) / (nyq * 0.18f) : 1.f;

            float w = 0.f;
            if (p.useBands) {
                float db = sampleBarkDb(p.hBandDb, fh);
                // Optional spectral tilt user trim pivoted around 1 kHz
                if (std::fabs(p.brightTrimDb) > 0.05f) {
                    const float oct = float(s88m::log2(double(std::max(60.f, fh) / 1000.f)));
                    db += p.brightTrimDb * std::max(-2.f, std::min(2.5f, oct)) * 0.45f;
                }
                w = dbToLin(db) * nyqFade;
                // Odd/even balance (0.5 = neutral, <0.5 boosts odd like clarinet/hollow, >0.5 boosts even)
                if (std::fabs(oe - 0.5f) > 0.02f) {
                    const float par = (k & 1) ? (0.18f + 1.64f * oe) : (1.82f - 1.64f * oe);
                    w *= (0.45f + 0.55f * par);
                }
                // Optional gentle formant focus on top of real VocalSet Bark envelope (zero extra HF tilt!)
                if (fOver > 0.01f) {
                    // VocalSet Bark bands already include natural lip radiation & vocal rolloff;
                    // apply bounded formant sculpting around F1/F2/F3 with smooth attenuation above 3.6 kHz
                    float peak = 0.14f;
                    const float weights[3] = { 1.15f, 0.78f, 0.32f };
                    for (int fi = 0; fi < 3; ++fi) {
                        const float fc = std::max(140.f, p.f[fi]);
                        const float bw = std::max(55.f, p.bw[fi]);
                        const float df = (fh - fc) / bw;
                        peak += weights[fi] / (1.f + df * df);
                    }
                    const float hfTame = fh > 3200.f ? 1.f / (1.f + (fh - 3200.f) / 2800.f) : 1.f;
                    const float vocalEnv = std::min(2.2f, std::pow(peak, 0.55f)) * hfTame;
                    w *= (1.f - fOver) + fOver * vocalEnv;
                }
            } else {
                // Upgraded legacy path: cascaded resonant envelope instead of flat +0.08 buzz leak
                float base = float(s88m::pow(double(h), double(-tilt))) * nyqFade;
                const float par = (k & 1) ? (0.18f + 1.64f * oe) : (1.82f - 1.64f * oe);
                base *= (0.5f + 0.5f * par);
                float env = 0.015f;
                for (int fi = 0; fi < 3; ++fi) {
                    const float df = (fh - p.f[fi]) / std::max(45.f, p.bw[fi]);
                    env += p.fg[fi] / (1.f + df * df);
                }
                w = base * ((1.f - fmix) + fmix * env);
            }

            // WORLD/STRAIGHT-style high-frequency aperiodicity taper:
            // softens rigid metallic upper partials as energy transfers to stochastic noise bands
            if (aperiodCur > 0.02f && fh > 1400.f) {
                const float hf = std::min(1.f, (fh - 1400.f) / 5200.f);
                w *= (1.f - aperiodCur * 0.42f * hf * hf);
            }
            mag[k] = w;
            normSq += w * w;
        }

        // Soft RMS normalization with floor (0.28) so dark/muted spectra stay naturally darker & softer
        const float rms = std::sqrt(normSq);
        const float inv = rms > 1e-6f ? (1.f / std::max(0.28f, rms)) : 0.f;
        for (int k = 0; k < MAX_HARMS; ++k) mag[k] *= inv;

        // True minimum-phase dispersion via 12-order real cepstrum on 16 log-spaced spectral points
        // Eliminates zero-phase "buzzing organ" spikes while keeping the recurrence inner loop 1 sin + 1 cos!
        float L[17];
        for (int m = 0; m <= 16; ++m) {
            const int hi = std::min(MAX_HARMS - 1, (m * (MAX_HARMS - 1)) / 16);
            L[m] = float(s88m::log(double(std::max(1e-3f, mag[hi]))));
        }
        float cep[13] = {};
        for (int n = 1; n <= 12; ++n) {
            float acc = 0.5f * L[0] + 0.5f * ((n & 1) ? -L[16] : L[16]);
            for (int m = 1; m < 16; ++m) {
                acc += L[m] * float(s88m::cos(3.14159265358979323846 * double(m * n) / 16.0));
            }
            cep[n] = acc * (1.f / 8.f);
        }

        for (int k = 0; k < MAX_HARMS; ++k) {
            if (mag[k] <= 1e-6f) { hCosTgt[k] = 0.f; hSinTgt[k] = 0.f; }
            else {
                const double u = double(k) / double(MAX_HARMS);
                float phi = 0.f;
                for (int n = 1; n <= 12; ++n) {
                    phi -= cep[n] * float(s88m::sin(3.14159265358979323846 * u * double(n)));
                }
                // Gentle physical string/bore phase dispersion so waveform feels organic, never buzz-spiked
                phi += 0.085f * float(k) * float(s88m::log(1.0 + 0.45 * double(k)));
                hCosTgt[k] = mag[k] * float(s88m::cos(double(phi)));
                hSinTgt[k] = mag[k] * float(s88m::sin(double(phi)));
            }
            if (snap) { hCos[k] = hCosTgt[k]; hSin[k] = hSinTgt[k]; }
        }

        // Update 8-band Bark stochastic noise targets (or legacy 1-band bandpass)
        if (p.useBands) {
            const float nScale = std::max(0.f, std::min(2.2f, p.noiseAmp > 0.f ? p.noiseAmp : 1.f));
            for (int b = 0; b < DDSP_N_BANDS; ++b) {
                // Gentle upper-band air lift scaled cleanly so 8 parallel bands never overpower voiced tone
                const float apLift = (b >= 4) ? (1.f + aperiodCur * 0.22f * float(b - 3)) : 1.f;
                nAmpTgt[b] = dbToLin(std::min(-12.f, p.nBandDb[b])) * nScale * apLift * 0.52f;
                if (snap) nAmp[b] = nAmpTgt[b];
            }
        } else {
            noiseTgt = std::max(0.f, std::min(1.5f, p.noiseAmp));
            if (snap) noiseCur = noiseTgt;
            const float fc = std::max(120.f, std::min(float(sr * 0.42), p.noiseHz));
            const float bw = std::max(80.f, fc / std::max(0.4f, p.noiseQ));
            const double r = s88m::exp(-3.14159265358979323846 * double(bw) / sr);
            const double w0 = 2.0 * 3.14159265358979323846 * double(fc) / sr;
            bpB = float(2.0 * r * s88m::cos(w0));
            bpC = float(-r * r);
            bpG = float((1.0 - r * r) * 0.5);
        }
    }

    // extFlow: optional glottal flow 0..1 from Choir::glottis() for authentic pulsed vocal aspiration
    float tick(float extFlow = -1.f) {
        const float sm = 0.008f;
        f0Cur += (f0Tgt - f0Cur) * sm;
        ampCur += (ampTgt - ampCur) * sm;

        // Subtle slow organic pitch drift (~0.7 Hz, ±2.5 cents) so held notes breathe like real players
        driftPh += float(2.0 * 3.14159265358979323846 * 0.72 / sr);
        if (driftPh > 6.2831853f) driftPh -= 6.2831853f;
        const float slowDrift = 1.f + float(s88m::sin(double(driftPh))) * 0.0014f * (0.35f + aperiodCur);

        const double effF0 = double(f0Cur) * double(jitRatio * slowDrift);
        const double dph = 2.0 * 3.14159265358979323846 * effF0 / sr;
        ph += dph;
        if (ph >= 2.0 * 3.14159265358979323846) {
            ph -= 2.0 * 3.14159265358979323846;
            // Per-cycle natural micro-jitter & micro-shimmer (1/f-like leaky random walk)
            rng = rng * 1664525u + 1013904223u;
            const float u1 = float(int32_t(rng)) / 2147483648.f;
            rng = rng * 1664525u + 1013904223u;
            const float u2 = float(int32_t(rng)) / 2147483648.f;
            jitWalk = jitWalk * 0.62f + u1 * 0.38f;
            shimWalk = shimWalk * 0.58f + u2 * 0.42f;
            const float jAmt = 0.0012f + 0.0042f * aperiodCur; // ~2..9 cents natural human micro-jitter
            const float sAmt = 0.015f + 0.045f * aperiodCur;   // ~1.5..6% natural shimmer
            jitRatio = 1.f + jitWalk * jAmt;
            shimGain = 1.f + shimWalk * sAmt;
        }

        // Minimum-phase recurrence harmonic bank (only 1 sin + 1 cos per sample!)
        const float c1 = float(s88m::cos(ph));
        const float s1 = float(s88m::sin(ph));
        float sk = s1, ck = c1;
        float voiced = 0.f;
        const float nyq = float(sr * 0.45);
        for (int k = 0; k < MAX_HARMS; ++k) {
            if (f0Cur * float(k + 1) >= nyq) break;
            hCos[k] += (hCosTgt[k] - hCos[k]) * sm;
            hSin[k] += (hSinTgt[k] - hSin[k]) * sm;
            voiced += hCos[k] * sk + hSin[k] * ck;
            const float ns = sk * c1 + ck * s1;
            const float nc = ck * c1 - sk * s1;
            sk = ns; ck = nc;
        }

        // Stochastic residual noise path (8-band Bark filterbank or legacy 1-band)
        rng = rng * 1664525u + 1013904223u;
        const float w = float(int32_t(rng)) / 2147483648.f;
        float noiseOut = 0.f;
        if (usingBands) {
            for (int b = 0; b < DDSP_N_BANDS; ++b) {
                nAmp[b] += (nAmpTgt[b] - nAmp[b]) * sm;
                const float nb = nbG[b] * (w - nbx2[b]) + nbB[b] * nby1[b] + nbC[b] * nby2[b];
                nbx2[b] = nbx1[b]; nbx1[b] = w;
                nby2[b] = nby1[b]; nby1[b] = nb;
                noiseOut += nb * nAmp[b];
            }
            // Glottal / cycle-synchronous breath & bow pulsing
            const float flow = extFlow >= 0.f ? extFlow : (0.5f - 0.5f * c1);
            const float pulse = (1.f - noisePulseCur) + noisePulseCur * (0.28f + 1.44f * flow);
            noiseOut *= pulse;
        } else {
            noiseCur += (noiseTgt - noiseCur) * sm;
            const float nb = bpG * (w - bx2) + bpB * by1 + bpC * by2;
            bx2 = bx1; bx1 = w; by2 = by1; by1 = nb;
            noiseOut = nb * noiseCur * 0.45f;
        }

        float dry = voiced * ampCur * shimGain * 0.62f + noiseOut;

        // Subtle 4-tap lowpass-damped acoustic body / early-reflection diffuser (zero heap alloc)
        float out = dry;
        if (bodyMixCur > 0.005f) {
            const float t0 = bodyBuf[(bodyIdx - bodyTap[0]) & BODY_MASK];
            const float t1 = bodyBuf[(bodyIdx - bodyTap[1]) & BODY_MASK];
            const float t2 = bodyBuf[(bodyIdx - bodyTap[2]) & BODY_MASK];
            const float t3 = bodyBuf[(bodyIdx - bodyTap[3]) & BODY_MASK];
            const float refl = 0.36f * t0 - 0.28f * t1 + 0.22f * t2 - 0.16f * t3;
            bodyLp += (refl - bodyLp) * 0.42f; // warm wood/room damping (~4 kHz)
            bodyBuf[bodyIdx] = dry + bodyLp * 0.22f;
            bodyIdx = (bodyIdx + 1) & BODY_MASK;
            out = dry * (1.f - 0.28f * bodyMixCur) + bodyLp * bodyMixCur * 1.15f;
        }

        // Gentle DC blocker (15 Hz)
        const float y = out - dcX1 + 0.997f * dcY1;
        dcX1 = out; dcY1 = y;
        return std::isfinite(y) ? y : 0.f;
    }
};

} // namespace pnet
} // namespace s88
