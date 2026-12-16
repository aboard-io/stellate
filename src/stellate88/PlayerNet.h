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
    ROLE_COUNT = 5,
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
// Lightweight Neural-DDSP Voice (Harmonic Bank + 3-Formant Spectral Envelope + Filtered Noise)
// Zero-dependency, aliasing-free, runs smoothly for VOX-ML singing and Neural-DDSP GM instruments.
// =========================================================================
struct DdspParams {
    float f0 = 220.f;          // Fundamental Hz
    float amp = 0.5f;          // Voiced harmonic amplitude (0..1)
    float tilt = 1.4f;         // Spectral rolloff exponent (0.6 bright .. 3.0 dark)
    float oddEven = 0.5f;      // 0 = pure odd (clarinet/hollow), 0.5 = balanced, 1 = even-boosted
    float f[3] = { 600.f, 1200.f, 2600.f };  // 3 spectral formant peaks (Hz)
    float bw[3] = { 90.f, 130.f, 220.f };    // Formant bandwidths (Hz)
    float fg[3] = { 1.0f, 0.7f, 0.45f };     // Formant weights (0..2)
    float formantMix = 0.75f;  // 0 = raw harmonic synth, 1 = full formant-sculpted vocal/acoustic
    float noiseAmp = 0.05f;    // Filtered noise / breath / bow / fricative amplitude (0..1)
    float noiseHz = 2800.f;    // Noise filter centre Hz
    float noiseQ = 1.6f;       // Noise filter resonance Q
};

struct DdspVoice {
    static constexpr int MAX_HARMS = 40;
    double sr = 48000.0;
    double ph = 0.0;
    uint32_t rng = 0x58812345u;
    // Current smoothed harmonic weights (updated at 100 Hz control frames)
    float hAmp[MAX_HARMS] = {};
    float hAmpTarget[MAX_HARMS] = {};
    float ampCur = 0.f, ampTgt = 0.f;
    float noiseCur = 0.f, noiseTgt = 0.f;
    float f0Cur = 220.f, f0Tgt = 220.f;
    // 2-pole bandpass state for stochastic noise path
    float bpG = 0.f, bpB = 0.f, bpC = 0.f;
    float bx1 = 0.f, bx2 = 0.f, by1 = 0.f, by2 = 0.f;
    float lpZ = 0.f;

    void prepare(double sampleRate) {
        sr = std::max(8000.0, sampleRate);
        reset();
    }

    void reset() {
        ph = 0.0;
        std::fill(hAmp, hAmp + MAX_HARMS, 0.f);
        std::fill(hAmpTarget, hAmpTarget + MAX_HARMS, 0.f);
        ampCur = ampTgt = 0.f;
        noiseCur = noiseTgt = 0.f;
        bx1 = bx2 = by1 = by2 = lpZ = 0.f;
    }

    void setFrame(const DdspParams& p, bool snap = false) {
        f0Tgt = std::max(24.f, std::min(float(sr * 0.42), p.f0));
        ampTgt = std::max(0.f, std::min(1.5f, p.amp));
        noiseTgt = std::max(0.f, std::min(1.5f, p.noiseAmp));
        if (snap) { f0Cur = f0Tgt; ampCur = ampTgt; noiseCur = noiseTgt; }

        const float nyq = float(sr * 0.45);
        const float tilt = std::max(0.4f, std::min(4.0f, p.tilt));
        const float oe = std::max(0.f, std::min(1.f, p.oddEven));
        const float fmix = std::max(0.f, std::min(1.f, p.formantMix));

        float normSq = 0.f;
        for (int k = 0; k < MAX_HARMS; ++k) {
            const float h = float(k + 1);
            const float fh = f0Tgt * h;
            if (fh >= nyq) { hAmpTarget[k] = 0.f; continue; }
            // Smooth rolloff near Nyquist to prevent aliasing
            const float nyqFade = fh > nyq * 0.8f ? (nyq - fh) / (nyq * 0.2f) : 1.f;
            float base = s88m::pow(h, -tilt) * nyqFade;
            // Odd/even balance
            const float par = (k & 1) ? (0.15f + 1.7f * oe) : (1.85f - 1.7f * oe);
            base *= (0.5f + 0.5f * par);

            // Formant spectral envelope (sum of 3 Lorentzian formant peaks)
            float env = 0.08f;
            for (int fi = 0; fi < 3; ++fi) {
                const float df = (fh - p.f[fi]) / std::max(45.f, p.bw[fi]);
                env += p.fg[fi] / (1.f + df * df);
            }
            const float w = base * ((1.f - fmix) + fmix * env);
            hAmpTarget[k] = w;
            normSq += w * w;
        }
        const float inv = normSq > 1e-8f ? 1.f / std::sqrt(normSq) : 0.f;
        for (int k = 0; k < MAX_HARMS; ++k) {
            hAmpTarget[k] *= inv;
            if (snap) hAmp[k] = hAmpTarget[k];
        }

        // Update 2-pole resonant noise bandpass
        const float fc = std::max(120.f, std::min(float(sr * 0.42), p.noiseHz));
        const float bw = std::max(80.f, fc / std::max(0.4f, p.noiseQ));
        const double r = s88m::exp(-3.14159265358979323846 * double(bw) / sr);
        const double w0 = 2.0 * 3.14159265358979323846 * double(fc) / sr;
        bpB = float(2.0 * r * s88m::cos(w0));
        bpC = float(-r * r);
        bpG = float((1.0 - r * r) * 0.5);
    }

    float tick() {
        // Gentle per-sample parameter smoothing (~4 ms)
        const float sm = 0.008f;
        f0Cur += (f0Tgt - f0Cur) * sm;
        ampCur += (ampTgt - ampCur) * sm;
        noiseCur += (noiseTgt - noiseCur) * sm;

        const double dph = 2.0 * 3.14159265358979323846 * double(f0Cur) / sr;
        ph += dph;
        if (ph >= 2.0 * 3.14159265358979323846) ph -= 2.0 * 3.14159265358979323846;

        // Chebyshev harmonic recurrence: sin(k*ph) with only 1 sin + 1 cos per sample!
        const float c1 = float(s88m::cos(ph));
        const float s1 = float(s88m::sin(ph));
        float sk = s1, ck = c1;
        float voiced = 0.f;
        const float nyq = float(sr * 0.45);
        for (int k = 0; k < MAX_HARMS; ++k) {
            if (f0Cur * float(k + 1) >= nyq) break;
            hAmp[k] += (hAmpTarget[k] - hAmp[k]) * sm;
            voiced += hAmp[k] * sk;
            const float ns = sk * c1 + ck * s1;
            const float nc = ck * c1 - sk * s1;
            sk = ns; ck = nc;
        }

        // Filtered noise (breath / bow rosin / sibilant frication)
        rng = rng * 1664525u + 1013904223u;
        const float w = float(int32_t(rng)) / 2147483648.f;
        const float nb = bpG * (w - bx2) + bpB * by1 + bpC * by2;
        bx2 = bx1; bx1 = w; by2 = by1; by1 = nb;

        const float out = voiced * ampCur * 0.65f + nb * noiseCur * 0.45f;
        return std::isfinite(out) ? out : 0.f;
    }
};

} // namespace pnet
} // namespace s88
