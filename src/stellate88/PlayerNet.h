// Speech and singing: the nets and what sounds their frames.
// The audio thread uses only preallocated state.
//
// Binary ROM card format ("S88PNET1", little-endian):
//   [0..7]   char[8]   magic = "S88PNET1"
//   [8..9]   uint16    version = 1
//   [10..11] uint16    role (0=VOX)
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
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif
#include "Maths.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <memory>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

namespace s88 {
namespace pnet {

constexpr int MAX_IN = 96;
constexpr int MAX_HID = 256;
constexpr int MAX_OUT = 64;
constexpr int MAX_LAYERS = 2;

constexpr int VOX4_MAX_PH = 512;
constexpr int VOX4_PDIM_MAX = 32;
constexpr int VOX4_ENC_MAX = 192;
constexpr int VOX4_PROJ_MAX = 80;
constexpr int VOX4_CONV_LAYERS = 4;
constexpr int VOX4_H_MAX = 36;
constexpr int VOX4_N_MAX = 12;
constexpr int VOX4_MAX_SPK = 8;
constexpr int VOX5_HID_MAX = 512; // (version 5's: a wider decoder, a pitch net, whole-number arithmetic)
constexpr int VOX5_PIT_MAX = 160;
constexpr int VOX5_PROJ_MAX = 128;
constexpr int VOX5_CONV_LAYERS = 5;
constexpr int VOX5_IN_MAX = VOX5_PROJ_MAX + 16;

enum Role : uint16_t {
    ROLE_VOX = 0,
    ROLE_COUNT = 1,
};

inline float fastTanh(float x) {
    if (x > 4.97f) return 1.f;
    if (x < -4.97f) return -1.f;
    const float x2 = x * x;
    return x * (135135.f + x2 * (17325.f + x2 * (378.f + x2)))
             / (135135.f + x2 * (62370.f + x2 * (3150.f + x2 * 28.f)));
}

inline float fastSigmoid(float x) {
    return 0.5f + 0.5f * fastTanh(0.5f * x);
}

// Deterministic lookup tables shared across all voices (zero heap alloc on audio thread)
struct FastLut {
    static constexpr int SIN_N = 2048;
    static constexpr int HANN_N = 256;
    static constexpr double TWO_PI = 6.28318530717958647692;
    static constexpr double INV_TWO_PI = 0.15915494309189533577;
    static constexpr int H_LUT_N = 72;
    float sinTab[SIN_N + 1];
    float hannTab[HANN_N + 1];
    float dctCos[13][16];
    float cepSin[H_LUT_N][13];
    float dispLog[H_LUT_N];
    float glotCos[H_LUT_N];
    float glotSin[H_LUT_N];

    FastLut() {
        for (int i = 0; i <= SIN_N; ++i)
            sinTab[i] = float(s88m::sin(TWO_PI * double(i) / double(SIN_N)));
        for (int i = 0; i <= HANN_N; ++i)
            hannTab[i] = float(0.5 - 0.5 * s88m::cos(TWO_PI * double(i) / double(HANN_N)));
        for (int n = 0; n <= 12; ++n) {
            for (int m = 0; m < 16; ++m)
                dctCos[n][m] = float(s88m::cos(3.14159265358979323846 * double(m * n) / 16.0));
        }
        for (int k = 0; k < H_LUT_N; ++k) {
            const double u = double(k) / double(H_LUT_N);
            for (int n = 0; n <= 12; ++n)
                cepSin[k][n] = float(s88m::sin(3.14159265358979323846 * u * double(n)));
            dispLog[k] = float(k) * float(s88m::log(1.0 + 0.45 * double(k)));
            // Fixed smooth LF-glottal phase dispersion: low crest factor, zero frame-to-frame phase jumps
            const double phi = -0.38 * s88m::log(1.0 + double(k)) - 0.14 * double(k) / (1.0 + 0.08 * double(k));
            glotCos[k] = float(s88m::cos(phi));
            glotSin[k] = float(s88m::sin(phi));
        }
    }

    inline float fastSin01(double p01) const {
        p01 -= std::floor(p01);
        const double x = p01 * double(SIN_N);
        const int i = int(x);
        const float fr = float(x - double(i));
        return sinTab[i] + (sinTab[i + 1] - sinTab[i]) * fr;
    }
    inline float fastSin(double rad) const { return fastSin01(rad * INV_TWO_PI); }
    inline float fastCos(double rad) const { return fastSin01(rad * INV_TWO_PI + 0.25); }
    inline void fastSinCos(double rad, float& s, float& c) const {
        const double p01 = rad * INV_TWO_PI;
        s = fastSin01(p01);
        c = fastSin01(p01 + 0.25);
    }
    inline float fastHann(float age01) const {
        const float x = std::max(0.f, std::min(1.f, age01)) * float(HANN_N);
        const int i = std::min(HANN_N - 1, int(x));
        const float fr = x - float(i);
        return hannTab[i] + (hannTab[i + 1] - hannTab[i]) * fr;
    }
};

inline const FastLut& lut() {
    static const FastLut tab;
    return tab;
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
    uint16_t flags = 0; // bit 0: linear clamped readout (skip sigmoid)
    int numLayers = 1;
    int inDim = 0, hidDim = 0, outDim = 0;
    int rateHz = 100;
    bool loaded = false;

    // GRU layers (1 or 2): gates 0=update(z), 1=reset(r), 2=candidate(n)
    QMat wih[MAX_LAYERS][3], whh[MAX_LAYERS][3];
    std::vector<float> bh[MAX_LAYERS][3];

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
        v = uint16_t(uint16_t(b[0]) | (uint16_t(b[1]) << 8));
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
        const bool isV1 = (std::memcmp(data, "S88PNET1", 8) == 0);
        const bool isV2 = (std::memcmp(data, "S88PNET2", 8) == 0);
        if (!isV1 && !isV2) return false;
        const uint8_t* p = data + 8;
        const uint8_t* end = data + size;
        uint16_t inD = 0, hidD = 0, outD = 0, rHz = 100, nLay = 1, fl = 0;
        if (!readU16(p, end, version) || !readU16(p, end, role) ||
            !readU16(p, end, inD) || !readU16(p, end, hidD) ||
            !readU16(p, end, outD) || !readU16(p, end, rHz)) return false;
        if (isV2) {
            if (!readU16(p, end, nLay) || !readU16(p, end, fl)) return false;
            if (version != 2 || nLay < 1 || nLay > MAX_LAYERS) return false;
        } else {
            if (version != 1) return false;
        }
        if (inD < 1 || inD > MAX_IN || hidD < 1 || hidD > MAX_HID || outD < 1 || outD > MAX_OUT) return false;
        inDim = int(inD); hidDim = int(hidD); outDim = int(outD);
        rateHz = std::max(10, int(rHz)); numLayers = int(nLay); flags = fl;

        for (int l = 0; l < numLayers; ++l) {
            const int lIn = (l == 0) ? inDim : hidDim;
            for (int g = 0; g < 3; ++g) {
                if (!readQMat(p, end, hidDim, lIn, wih[l][g])) return false;
                if (!readQMat(p, end, hidDim, hidDim, whh[l][g])) return false;
                if (!readFVec(p, end, hidDim, bh[l][g])) return false;
            }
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
    float h[MAX_LAYERS][MAX_HID] = {};
    float y[MAX_OUT] = {};

    void reset() {
        for (int l = 0; l < MAX_LAYERS; ++l) std::fill(h[l], h[l] + MAX_HID, 0.f);
        std::fill(y, y + MAX_OUT, 0.f);
    }

    inline void stepLayer(const Model& m, int l, const float* xIn) {
        const int H = m.hidDim;
        float* hl = h[l];
        float z[MAX_HID], r[MAX_HID], n[MAX_HID], rh[MAX_HID];
        for (int i = 0; i < H; ++i) { z[i] = m.bh[l][0][size_t(i)]; r[i] = m.bh[l][1][size_t(i)]; }
        m.wih[l][0].matvecAdd(xIn, z);
        m.whh[l][0].matvecAdd(hl, z);
        m.wih[l][1].matvecAdd(xIn, r);
        m.whh[l][1].matvecAdd(hl, r);
        for (int i = 0; i < H; ++i) {
            z[i] = fastSigmoid(z[i]);
            r[i] = fastSigmoid(r[i]);
            rh[i] = r[i] * hl[i];
            n[i] = m.bh[l][2][size_t(i)];
        }
        m.wih[l][2].matvecAdd(xIn, n);
        m.whh[l][2].matvecAdd(rh, n);
        for (int i = 0; i < H; ++i) {
            const float cand = fastTanh(n[i]);
            hl[i] = (1.f - z[i]) * cand + z[i] * hl[i];
        }
    }

    void step(const Model& m, const float* x) {
        if (!m.loaded) return;
        const int O = m.outDim;
        stepLayer(m, 0, x);
        const float* lastH = h[0];
        if (m.numLayers >= 2) {
            stepLayer(m, 1, h[0]);
            lastH = h[1];
        }
        for (int i = 0; i < O; ++i) y[i] = m.bout[size_t(i)];
        m.wout.matvecAdd(lastH, y);
        if (m.flags & 1) {
            for (int i = 0; i < O; ++i) y[i] = std::max(m.outMin[size_t(i)], std::min(m.outMax[size_t(i)], y[i]));
        } else {
            for (int i = 0; i < O; ++i) {
                const float u = fastSigmoid(y[i]);
                y[i] = m.outMin[size_t(i)] + u * (m.outMax[size_t(i)] - m.outMin[size_t(i)]);
            }
        }
    }

    // Linear readout clamped to [outMin, outMax] — matches real-speech VOX-ML training exactly.
    void stepLinear(const Model& m, const float* x) {
        if (!m.loaded) return;
        const int O = m.outDim;
        stepLayer(m, 0, x);
        const float* lastH = h[0];
        if (m.numLayers >= 2) {
            stepLayer(m, 1, h[0]);
            lastH = h[1];
        }
        for (int i = 0; i < O; ++i) y[i] = m.bout[size_t(i)];
        m.wout.matvecAdd(lastH, y);
        for (int i = 0; i < O; ++i) {
            y[i] = std::max(m.outMin[size_t(i)], std::min(m.outMax[size_t(i)], y[i]));
        }
    }
};

// =========================================================================
// S88VOX4: Studio Native Voice (multi-speaker dilated-Conv1D phrase encoder
//          + learned phoneme duration head + 2-layer GRU frame decoder)
// Binary format ("S88VOX4\0", little-endian):
//   [0..7]  char[8]    magic = "S88VOX4\0"
//   [8..39] uint16[16] version(4), role(0), pDim, encDim, projDim, nConv, kSize,
//                      decIn, decHid, decLayers, outDim, nHBands, nNBands, nSpk, rateHz, flags
//   Metadata float32:  hHz[nHBands], nHz[nNBands], spkF0[nSpk]
//   Phrase Encoder:    For l = 0..nConv-1:
//                        inC = (l == 0 ? pDim : encDim)
//                        QMat convW[l] shape [encDim, kSize * inC] (stored [outC, k, inC]!)
//                        float32 convB[l][encDim]
//                      QMat projW [projDim, encDim], float32 projB[projDim]
//                      QMat durW  [1, encDim],       float32 durB[1]
//   Frame Decoder:     For l = 0..decLayers-1 (exact rh = r * h GRU equation):
//                        wih[l][0..2], whh[l][0..2], bh[l][0..2]
//                      QMat wout [outDim, decHid], float32 bout[outDim]
//                      float32 outMin[outDim], float32 outMax[outDim]
// Version 5 (tools/vox2_train/train_vox_v5.py) has the same header, then uint16 pitHid, frameExtra, 0, 0 and float32
// cal[4] (the consonants' level, the unvoiced noise's, how far the voice's top comes down in dB an octave over 1 kHz, how
// much its upper harmonics wander, 0..1). Every matrix is a RowMat (a scale a row: float32
// scale[rows], int8 q[rows * cols]); durW has 2 rows (log length, and where in a stop its burst falls); then a pitch net
// (one GRU of pitHid on the decoder's input less its last two, and pitW [1, pitHid], float32 pitB[1]); then the decoder,
// whose last two inputs are the pitch: semitones from the speaker's own / 6, and octaves from 150 Hz.
// Its GRUs reset after the product (n = tanh(Wx + b + r * (Uh + c))): a layer is wih [3H, in], whh [3H, H], b [3H], c [H].
// =========================================================================
struct Vox4Runner {
    float h[MAX_LAYERS][VOX5_HID_MAX] = {};
    float p[VOX5_PIT_MAX] = {};
    float y[MAX_OUT] = {};
    void reset() {
        for (int l = 0; l < MAX_LAYERS; ++l) std::fill(h[l], h[l] + VOX5_HID_MAX, 0.f);
        std::fill(p, p + VOX5_PIT_MAX, 0.f);
        std::fill(y, y + MAX_OUT, 0.f);
    }
};

// A matrix with a scale a row, multiplied in whole numbers (the vector as Q12): the sums vectorise as written and come
// out the same on every machine. A sum cannot pass 32 bits: 127 * 4096 * 1024 for a state (within +-1), 127 * 32767 * 160
// for an input
struct RowMat {
    int rows = 0, cols = 0;
    std::vector<float> scale;
    std::vector<int8_t> q;
    static void fix(const float* x, int n, int16_t* out) {
        for (int i = 0; i < n; ++i) out[i] = int16_t(std::max(-32767.f, std::min(32767.f, x[i] * 4096.f)));
    }
    // y += the matrix times x, where x is in steps of `step` (THE SINGER's states pass the 8 that Q12 holds: SingerNet.h)
    void add(const int16_t* x, float* y, float step = 1.f / 4096.f) const {
        const int8_t* p = q.data();
        for (int r = 0; r < rows; ++r, p += cols) {
            int32_t acc = 0;
            int c = 0;
#ifdef __wasm_simd128__
            // (the same sum: eight products and their four pairs in one instruction, which the compiler does not find)
            v128_t sum = wasm_i32x4_const_splat(0);
            for (; c + 8 <= cols; c += 8) sum = wasm_i32x4_add(sum, wasm_i32x4_dot_i16x8(wasm_i16x8_load8x8(p + c), wasm_v128_load(x + c)));
            acc = wasm_i32x4_extract_lane(sum, 0) + wasm_i32x4_extract_lane(sum, 1) + wasm_i32x4_extract_lane(sum, 2) + wasm_i32x4_extract_lane(sum, 3);
#endif
            for (; c < cols; ++c) acc += int32_t(p[c]) * int32_t(x[c]);
            y[r] += float(acc) * (scale[size_t(r)] * step);
        }
    }
};

struct Gru5 {
    int in = 0, hid = 0;
    RowMat wih, whh;
    std::vector<float> b, c;
    void step(const float* x, float* h) const {
        float g[3 * VOX5_HID_MAX], u[3 * VOX5_HID_MAX] = {};
        int16_t xq[VOX5_HID_MAX], hq[VOX5_HID_MAX];
        const int H = hid;
        RowMat::fix(x, in, xq);
        RowMat::fix(h, H, hq);
        std::copy(b.begin(), b.end(), g);
        wih.add(xq, g);
        whh.add(hq, u);
        for (int i = 0; i < H; ++i) {
            const float r = fastSigmoid(g[i] + u[i]), z = fastSigmoid(g[H + i] + u[H + i]); // (r, z, n: the trainer's order)
            const float n = fastTanh(g[2 * H + i] + r * (u[2 * H + i] + c[size_t(i)]));
            h[i] = (1.f - z) * n + z * h[i];
        }
    }
};

struct Vox4Model {
    uint16_t version = 4, role = ROLE_VOX, flags = 1;
    int pDim = 0, encDim = 0, projDim = 0, nConv = 0, kSize = 0;
    int decIn = 0, decHid = 0, decLayers = 0, outDim = 0;
    int nHBands = 0, nNBands = 0, nSpk = 0, rateHz = 100;
    bool loaded = false;

    float hHz[VOX4_H_MAX] = {};
    float nHz[VOX4_N_MAX] = {};
    float spkF0[VOX4_MAX_SPK] = { 124.f };

    QMat convW[VOX4_CONV_LAYERS];
    std::vector<float> convB[VOX4_CONV_LAYERS];
    QMat projW, durW;
    std::vector<float> projB, durB;

    QMat wih[MAX_LAYERS][3], whh[MAX_LAYERS][3];
    std::vector<float> bh[MAX_LAYERS][3];
    QMat wout;
    std::vector<float> bout, outMin, outMax;

    // version 5's
    int pitHid = 0, extra = 8;
    float cal[4] = { 1.f, 1.f, 0.f, 0.f };
    RowMat conv5[VOX5_CONV_LAYERS], proj5, dur5, pit5, wout5;
    std::vector<float> conv5B[VOX5_CONV_LAYERS], pitB;
    Gru5 pitch, dec5[MAX_LAYERS];

    static bool readRowMat(const uint8_t*& p, const uint8_t* end, int rows, int cols, RowMat& m) {
        m.rows = rows; m.cols = cols;
        if (!Model::readFVec(p, end, rows, m.scale)) return false;
        m.q.resize(size_t(rows) * size_t(cols));
        return Model::readBytes(p, end, m.q.data(), m.q.size());
    }
    static bool readGru5(const uint8_t*& p, const uint8_t* end, int in, int hid, Gru5& g) {
        g.in = in; g.hid = hid;
        return readRowMat(p, end, 3 * hid, in, g.wih) && readRowMat(p, end, 3 * hid, hid, g.whh) && Model::readFVec(p, end, 3 * hid, g.b) && Model::readFVec(p, end, hid, g.c);
    }
    bool load5(const uint8_t* p, const uint8_t* end) {
        uint16_t more[4] = {};
        for (int i = 0; i < 4; ++i) if (!Model::readU16(p, end, more[i])) return false;
        pitHid = more[0]; extra = more[1];
        if (pDim < 27 || pDim > VOX4_PDIM_MAX || encDim < 1 || encDim > VOX4_ENC_MAX || projDim < 1 || projDim > VOX5_PROJ_MAX || nConv < 1 || nConv > VOX5_CONV_LAYERS ||
            kSize < 1 || kSize > 9 || (kSize & 1) == 0 || extra != 10 || decIn != projDim + extra + 2 || decHid < 1 || decHid > VOX5_HID_MAX || pitHid < 1 || pitHid > VOX5_PIT_MAX ||
            decLayers < 1 || decLayers > MAX_LAYERS || nHBands < 2 || nHBands > VOX4_H_MAX || nNBands < 2 || nNBands > VOX4_N_MAX || outDim != nHBands + nNBands + 4 ||
            nSpk < 1 || nSpk > VOX4_MAX_SPK) return false;
        if (!Model::readBytes(p, end, cal, sizeof(cal)) || !Model::readBytes(p, end, hHz, size_t(nHBands) * 4) || !Model::readBytes(p, end, nHz, size_t(nNBands) * 4) || !Model::readBytes(p, end, spkF0, size_t(nSpk) * 4)) return false;
        for (int l = 0; l < nConv; ++l)
            if (!readRowMat(p, end, encDim, kSize * (l == 0 ? pDim : encDim), conv5[l]) || !Model::readFVec(p, end, encDim, conv5B[l])) return false;
        if (!readRowMat(p, end, projDim, encDim, proj5) || !Model::readFVec(p, end, projDim, projB) || !readRowMat(p, end, 2, encDim, dur5) || !Model::readFVec(p, end, 2, durB)) return false;
        if (!readGru5(p, end, decIn - 2, pitHid, pitch) || !readRowMat(p, end, 1, pitHid, pit5) || !Model::readFVec(p, end, 1, pitB)) return false;
        for (int l = 0; l < decLayers; ++l) if (!readGru5(p, end, l == 0 ? decIn : decHid, decHid, dec5[l])) return false;
        if (!readRowMat(p, end, outDim, decHid, wout5) || !Model::readFVec(p, end, outDim, bout) || !Model::readFVec(p, end, outDim, outMin) || !Model::readFVec(p, end, outDim, outMax)) return false;
        loaded = p == end;
        return loaded;
    }
    // the phrase, as encodePhrase below; burst: where in each phoneme its burst falls, 0..1 (a stop's)
    void encode5(const float* pFeat, int nPhones, float* bufA, float* bufB, float* projOut, float* durMsOut, float* burst) const {
        const int E = encDim, K = kSize;
        const float* curIn = pFeat;
        float* curOut = bufA;
        int16_t win[9 * VOX4_ENC_MAX];
        for (int l = 0; l < nConv; ++l) {
            const int inC = l == 0 ? pDim : E, dil = 1 << l;
            for (int t = 0; t < nPhones; ++t) {
                for (int k = 0; k < K; ++k) {
                    const int ti = t + (k - K / 2) * dil;
                    if (ti < 0 || ti >= nPhones) std::fill(win + k * inC, win + (k + 1) * inC, int16_t(0));
                    else RowMat::fix(curIn + size_t(ti) * size_t(inC), inC, win + k * inC);
                }
                float* dst = curOut + size_t(t) * size_t(E);
                std::copy(conv5B[l].begin(), conv5B[l].end(), dst);
                conv5[l].add(win, dst);
                for (int o = 0; o < E; ++o) dst[o] = fastTanh(dst[o]) + (l >= 1 ? curIn[size_t(t) * size_t(E) + size_t(o)] : 0.f);
            }
            curIn = curOut;
            curOut = curOut == bufA ? bufB : bufA;
        }
        for (int t = 0; t < nPhones; ++t) {
            float* pr = projOut + size_t(t) * size_t(projDim);
            RowMat::fix(curIn + size_t(t) * size_t(E), E, win);
            std::copy(projB.begin(), projB.end(), pr);
            proj5.add(win, pr);
            for (int i = 0; i < projDim; ++i) pr[i] = fastTanh(pr[i]);
            float d[2] = { durB[0], durB[1] };
            dur5.add(win, d);
            durMsOut[t] = std::max(18.f, std::min(420.f, float(s88m::exp(double(std::max(2.8f, std::min(6.1f, d[0])))))));
            burst[t] = fastSigmoid(d[1]);
        }
    }
    // a frame's pitch, semitones from the speaker's own (x: the decoder's input less its last two)
    float stepPitch(Vox4Runner& rn, const float* x) const {
        pitch.step(x, rn.p);
        int16_t hq[VOX5_PIT_MAX];
        RowMat::fix(rn.p, pitHid, hq);
        float y = pitB[0];
        pit5.add(hq, &y);
        return std::max(-9.f, std::min(9.f, y));
    }
    void step5(Vox4Runner& rn, const float* x) const {
        for (int l = 0; l < decLayers; ++l) dec5[l].step(l == 0 ? x : rn.h[l - 1], rn.h[l]);
        int16_t hq[VOX5_HID_MAX];
        RowMat::fix(rn.h[decLayers - 1], decHid, hq);
        for (int i = 0; i < outDim; ++i) rn.y[i] = bout[size_t(i)];
        wout5.add(hq, rn.y);
        for (int i = 0; i < outDim; ++i) rn.y[i] = std::max(outMin[size_t(i)], std::min(outMax[size_t(i)], rn.y[i]));
    }

    bool loadBinary(const uint8_t* data, size_t size) {
        loaded = false;
        if (!data || size < 40 || std::memcmp(data, "S88VOX4", 7) != 0) return false;
        const uint8_t* p = data + 8;
        const uint8_t* end = data + size;
        uint16_t hdr[16] = {};
        for (int i = 0; i < 16; ++i) if (!Model::readU16(p, end, hdr[i])) return false;
        version = hdr[0]; role = hdr[1];
        pDim = hdr[2]; encDim = hdr[3]; projDim = hdr[4]; nConv = hdr[5]; kSize = hdr[6];
        decIn = hdr[7]; decHid = hdr[8]; decLayers = hdr[9]; outDim = hdr[10];
        nHBands = hdr[11]; nNBands = hdr[12]; nSpk = hdr[13]; rateHz = std::max(10, int(hdr[14])); flags = hdr[15];
        if (version == 5) return load5(p, end);
        if (version != 4 || pDim < 1 || pDim > VOX4_PDIM_MAX || encDim < 1 || encDim > VOX4_ENC_MAX ||
            projDim < 1 || projDim > VOX4_PROJ_MAX || nConv < 1 || nConv > VOX4_CONV_LAYERS ||
            kSize < 1 || kSize > 9 || (kSize & 1) == 0 ||
            decIn < projDim || decIn > MAX_IN || decHid < 1 || decHid > MAX_HID ||
            decLayers < 1 || decLayers > MAX_LAYERS || outDim < 1 || outDim > MAX_OUT ||
            nHBands < 2 || nHBands > VOX4_H_MAX || nNBands < 2 || nNBands > VOX4_N_MAX ||
            nSpk < 1 || nSpk > VOX4_MAX_SPK) return false;

        if (!Model::readBytes(p, end, hHz, size_t(nHBands) * 4)) return false;
        if (!Model::readBytes(p, end, nHz, size_t(nNBands) * 4)) return false;
        if (!Model::readBytes(p, end, spkF0, size_t(nSpk) * 4)) return false;

        for (int l = 0; l < nConv; ++l) {
            const int inC = (l == 0) ? pDim : encDim;
            if (!Model::readQMat(p, end, encDim, kSize * inC, convW[l])) return false;
            if (!Model::readFVec(p, end, encDim, convB[l])) return false;
        }
        if (!Model::readQMat(p, end, projDim, encDim, projW)) return false;
        if (!Model::readFVec(p, end, projDim, projB)) return false;
        if (!Model::readQMat(p, end, 1, encDim, durW)) return false;
        if (!Model::readFVec(p, end, 1, durB)) return false;

        for (int l = 0; l < decLayers; ++l) {
            const int lIn = (l == 0) ? decIn : decHid;
            for (int g = 0; g < 3; ++g) {
                if (!Model::readQMat(p, end, decHid, lIn, wih[l][g])) return false;
                if (!Model::readQMat(p, end, decHid, decHid, whh[l][g])) return false;
                if (!Model::readFVec(p, end, decHid, bh[l][g])) return false;
            }
        }
        if (!Model::readQMat(p, end, outDim, decHid, wout)) return false;
        if (!Model::readFVec(p, end, outDim, bout)) return false;
        if (!Model::readFVec(p, end, outDim, outMin)) return false;
        if (!Model::readFVec(p, end, outDim, outMax)) return false;
        loaded = true;
        return true;
    }

    // Zero-allocation non-causal dilated Conv1D phrase encoder (caller supplies two ping-pong scratch
    // buffers of size >= nPhones * encDim floats). Produces projOut[nPhones * projDim] and durMsOut[nPhones].
    void encodePhrase(const float* pFeat, int nPhones, float* bufA, float* bufB, float* projOut, float* durMsOut) const {
        if (!loaded || nPhones <= 0 || !bufA || !bufB || !projOut || !durMsOut) return;
        const int E = encDim, K = kSize, halfK = K / 2;
        const float* curIn = pFeat;
        float* curOut = bufA;

        for (int l = 0; l < nConv; ++l) {
            const int inC = (l == 0) ? pDim : E;
            const int dil = 1 << l;
            const QMat& W = convW[l];
            const float sc = W.scale;
            const int8_t* wq = W.q.data();
            const float* b = convB[l].data();
            const int rowStride = K * inC;

            for (int t = 0; t < nPhones; ++t) {
                float* dst = curOut + size_t(t) * size_t(E);
                const int8_t* wr = wq;
                for (int o = 0; o < E; ++o) {
                    float acc = 0.f;
                    for (int ki = 0; ki < K; ++ki) {
                        const int ti = t + (ki - halfK) * dil;
                        if (ti < 0 || ti >= nPhones) continue;
                        const float* xrow = curIn + size_t(ti) * size_t(inC);
                        const int8_t* wk = wr + size_t(ki) * size_t(inC);
                        for (int c = 0; c < inC; ++c) acc += float(wk[c]) * xrow[c];
                    }
                    const float v = fastTanh(acc * sc + b[o]);
                    dst[o] = (l >= 1) ? (v + curIn[size_t(t) * size_t(E) + size_t(o)]) : v;
                    wr += rowStride;
                }
            }
            curIn = curOut;
            curOut = (curOut == bufA) ? bufB : bufA;
        }

        // Per-phoneme projection (tanh) + learned duration head (exp(logDur) clamped 18..420 ms)
        for (int t = 0; t < nPhones; ++t) {
            const float* enc = curIn + size_t(t) * size_t(E);
            float* pr = projOut + size_t(t) * size_t(projDim);
            for (int i = 0; i < projDim; ++i) pr[i] = projB[size_t(i)];
            projW.matvecAdd(enc, pr);
            for (int i = 0; i < projDim; ++i) pr[i] = fastTanh(pr[i]);

            float ld = durB[0];
            durW.matvecAdd(enc, &ld);
            const float dms = float(s88m::exp(double(std::max(2.8f, std::min(6.1f, ld)))));
            durMsOut[t] = std::max(18.f, std::min(420.f, dms));
        }
    }

    inline void stepLayer(Vox4Runner& rn, int l, const float* xIn) const {
        const int H = decHid;
        float* hl = rn.h[l];
        float z[MAX_HID], r[MAX_HID], n[MAX_HID], rh[MAX_HID];
        for (int i = 0; i < H; ++i) { z[i] = bh[l][0][size_t(i)]; r[i] = bh[l][1][size_t(i)]; }
        wih[l][0].matvecAdd(xIn, z);
        whh[l][0].matvecAdd(hl, z);
        wih[l][1].matvecAdd(xIn, r);
        whh[l][1].matvecAdd(hl, r);
        for (int i = 0; i < H; ++i) {
            z[i] = fastSigmoid(z[i]);
            r[i] = fastSigmoid(r[i]);
            rh[i] = r[i] * hl[i];
            n[i] = bh[l][2][size_t(i)];
        }
        wih[l][2].matvecAdd(xIn, n);
        whh[l][2].matvecAdd(rh, n);
        for (int i = 0; i < H; ++i) {
            const float cand = fastTanh(n[i]);
            hl[i] = (1.f - z[i]) * cand + z[i] * hl[i];
        }
    }

    void stepFrame(Vox4Runner& rn, const float* x) const {
        if (!loaded) return;
        stepLayer(rn, 0, x);
        const float* lastH = rn.h[0];
        if (decLayers >= 2) {
            stepLayer(rn, 1, rn.h[0]);
            lastH = rn.h[1];
        }
        for (int i = 0; i < outDim; ++i) rn.y[i] = bout[size_t(i)];
        wout.matvecAdd(lastH, rn.y);
        for (int i = 0; i < outDim; ++i)
            rn.y[i] = std::max(outMin[size_t(i)], std::min(outMax[size_t(i)], rn.y[i]));
    }
};

// A ROM has one immutable edition per process. Concurrent first loads can
// race to publish it. Only the winner stays resident until module teardown.
// Voices need just an acquire load, with no lock or last-owner disposal.
template<class T> class Rom {
    std::atomic<const T*> value { nullptr };
public:
    ~Rom() { delete get(); }
    const T* get() const { return value.load(std::memory_order_acquire); }
    void publish(std::unique_ptr<T> model) {
        const T* empty = nullptr;
        if (value.compare_exchange_strong(empty, model.get(), std::memory_order_release))
            model.release();
    }
#if defined(__EMSCRIPTEN__) && !defined(__EMSCRIPTEN_PTHREADS__)
    // The single worklet owns its own heap and has no concurrent readers.
    void evict() { delete value.exchange(nullptr); }
#endif
};

struct Registry {
    std::array<Rom<Model>, ROLE_COUNT> models;
    Rom<Vox4Model> speech;
    const Vox4Model empty{};

    bool loadCard(const uint8_t* data, size_t size) {
        if (size >= 40 && std::memcmp(data, "S88VOX4", 7) == 0) {
            auto v = std::make_unique<Vox4Model>();
            if (!v->loadBinary(data, size)) return false;
            speech.publish(std::move(v));
            return true;
        }
        auto m = std::make_unique<Model>();
        if (!m->loadBinary(data, size) || m->role != 0) return false;
        models[ROLE_VOX].publish(std::move(m));
        return true;
    }

    const Vox4Model& vox4() const {
        const auto* v = speech.get();
        return v ? *v : empty;
    }
    const Model* get(Role r) const {
        return r < ROLE_COUNT ? models[r].get() : nullptr;
    }
};

inline Registry& registry() {
    static Registry R;
    return R;
}

// =========================================================================
// =========================================================================
// Harmonic and noise renderer for the singing and speaking voices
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

    // Measured or predicted spectral envelopes
    bool useBands = false;     // true: use 16 Bark harmonic dB bands + 8 Bark noise dB bands
    bool purePhase = false;    // true: continuous zero-phase additive harmonics (no 10 ms cepstrum phase jumps)
    bool glottalPhase = false; // true: fixed LF-glottal phase table + organic HF aperiodicity crossover
    const float* hiHBandDb = nullptr; // optional high-res ERB harmonic envelope (28 or 36 bands)
    const float* hiHHz = nullptr;
    int hiHBands = 0;
    const float* hiNBandDb = nullptr; // optional calibrated 12-band 2-stage noise envelope
    const float* hiNHz = nullptr;
    int hiNBands = 0;
    float hBandDb[DDSP_H_BANDS] = {
        -6.f, -4.f, -2.f, 0.f, -2.f, -5.f, -8.f, -11.f,
        -14.f, -18.f, -22.f, -26.f, -31.f, -36.f, -42.f, -48.f
    };
    float nBandDb[DDSP_N_BANDS] = {
        -48.f, -46.f, -44.f, -42.f, -40.f, -42.f, -46.f, -52.f
    };
    float aperiodicity = 0.14f;   // 0..0.9: jitter/shimmer + HF aperiodic breath crossover
    float bodyMix = 0.24f;        // 0..0.65: 4-tap Hadamard acoustic body / chamber diffuser
    float bodyDamp = 0.42f;       // 0.12..0.85: chamber wall damping (wood/throat vs brass/glass)
    float formantOverlay = 0.f;   // 0..1: cascaded all-pole vocal formant sculpt on top of Bark bands
    float noisePulse = 0.f;       // 0..1: glottal/cycle pulsing of stochastic noise bands
    float airy = 0.f;             // 0..1: the upper harmonics wander as a real voice's do, more of each the higher it is
    float brightTrimDb = 0.f;     // -12..+12 dB spectral tilt user trim around 1 kHz

    // Dispersion, unison and edge
    float inharm = 0.f;           // 0..1: partial dispersion
    float unison = 0.f;           // 0..1: coupled sympathetic twin-voice unison mix
    float unisonCents = 6.f;      // 0..28: unison detune spread in cents
    float brassiness = 0.f;       // 0..1: nonlinear pressure-driven wave steepening + bell flare
    float singerRing = 0.f;       // 0..1: concert Singer's Formant (~3 kHz) + sub-glottal chest warmth

};

struct DdspVoice {
    static constexpr int MAX_HARMS = 72;
    static constexpr int UNI_HARMS = 22;
    static constexpr int BODY_MASK = 1023; // 1024-sample power-of-2 ring buffer (~21ms @ 48kHz)
    double sr = 48000.0;
    double ph = 0.0;
    double ph2 = 0.37;
    uint32_t rng = 0x58812345u;
    uint32_t airRng = 0x2545F491u; // (its own, so a voice without it sounds as it did)

    // Smoothed minimum-phase harmonic weights (cos/sin components, updated at 100 Hz)
    float hCos[MAX_HARMS] = {};
    float hSin[MAX_HARMS] = {};
    float hCosTgt[MAX_HARMS] = {};
    float hSinTgt[MAX_HARMS] = {};
    float ampCur = 0.f, ampTgt = 0.f;
    float f0Cur = 220.f, f0Tgt = 220.f;
    float aperiodCur = 0.14f, bodyMixCur = 0.24f, bodyDampCur = 0.42f, noisePulseCur = 0.f;
    float unisonCur = 0.f, unisonRatio = 1.003f, brassinessCur = 0.f;
    int activeHarms = 0, activeUniHarms = 0, smCnt = 0;
    bool hasNoise = false;
    float slowDriftCur = 1.f, slowDrift2Cur = 1.f;

    // Per-cycle organic pitch jitter & amplitude shimmer
    float jitWalk = 0.f, shimWalk = 0.f;
    float jitRatio = 1.f, shimGain = 1.f;
    float driftPh = 0.f, driftPh2 = 1.9f;

    // Nonlinear brassiness dynamic bell-flare radiation state
    float radHpX = 0.f, radHpY = 0.f;

    // 8-band Bark stochastic residual noise filterbank (2-pole constant-skirt resonators)
    float nbG[DDSP_N_BANDS] = {};
    float nbB[DDSP_N_BANDS] = {};
    float nbC[DDSP_N_BANDS] = {};
    float nbx1[DDSP_N_BANDS] = {}, nbx2[DDSP_N_BANDS] = {};
    float nby1[DDSP_N_BANDS] = {}, nby2[DDSP_N_BANDS] = {};
    float nAmp[DDSP_N_BANDS] = {};
    float nAmpTgt[DDSP_N_BANDS] = {};
    float noiseGateLp = 0.f;

    // Calibrated 12-band 2-stage independent-PRNG noise filterbank (for S88VOX4 studio speech!)
    // Exact Sung.h design: steep 4-pole skirt avoids inter-band leak, independent PRNG avoids comb buzz,
    // and bandwidth power calibration keeps total RMS locked to dp.noiseAmp.
    bool usingHiN = false;
    int hiNCount = 0;
    float hiNHzCur[VOX4_N_MAX] = {};
    float hiNG[VOX4_N_MAX] = {}, hiNB[VOX4_N_MAX] = {}, hiNC[VOX4_N_MAX] = {}, hiNCal[VOX4_N_MAX] = {};
    float hiNX1[VOX4_N_MAX] = {}, hiNX2[VOX4_N_MAX] = {}, hiNY1[VOX4_N_MAX] = {}, hiNY2[VOX4_N_MAX] = {};
    float hiNU1[VOX4_N_MAX] = {}, hiNU2[VOX4_N_MAX] = {}, hiNZ1[VOX4_N_MAX] = {}, hiNZ2[VOX4_N_MAX] = {};
    float hiNAmp[VOX4_N_MAX] = {}, hiNAmpTgt[VOX4_N_MAX] = {};
    uint32_t hiNRng[VOX4_N_MAX] = {};

    void setupHiNoise(const float* freqs, int nB) {
        if (nB <= 0 || nB > VOX4_N_MAX || !freqs) return;
        bool same = (nB == hiNCount);
        for (int b = 0; same && b < nB; ++b) same = (std::fabs(freqs[b] - hiNHzCur[b]) < 1.f);
        if (same) return;
        hiNCount = nB;
        for (int b = 0; b < nB; ++b) {
            hiNHzCur[b] = freqs[b];
            const float fc = std::min(float(sr * 0.43), freqs[b]);
            const float lo = (b > 0) ? std::sqrt(freqs[b - 1] * freqs[b]) : freqs[0] * 0.65f;
            const float hi = (b + 1 < nB) ? std::sqrt(freqs[b] * freqs[b + 1]) : std::min(float(sr * 0.46), freqs[nB - 1] * 1.18f);
            const float bw = std::max(90.f, (hi - lo) * 1.45f);
            const double r = s88m::exp(-3.14159265358979323846 * double(bw) / sr);
            const double w0 = 2.0 * 3.14159265358979323846 * double(fc) / sr;
            hiNB[b] = float(2.0 * r * s88m::cos(w0));
            hiNC[b] = float(-r * r);
            hiNG[b] = float((1.0 - r * r) * 0.5);
            hiNCal[b] = float(std::sqrt(6.0 * sr / (3.14159265358979323846 * double(bw))));
            hiNRng[b] = 0x12345678u + uint32_t(b) * 0x9E3779B9u;
        }
    }

    // Legacy single-band bandpass (used only if !useBands)
    bool usingBands = false;
    float noiseCur = 0.f, noiseTgt = 0.f;
    float bpG = 0.f, bpB = 0.f, bpC = 0.f;
    float bx1 = 0.f, bx2 = 0.f, by1 = 0.f, by2 = 0.f;

    // 4-tap Hadamard-coupled acoustic body / early-reflection chamber (zero heap alloc)
    float bodyBuf[4][BODY_MASK + 1] = {};
    int bodyIdx = 0;
    int bodyTap[4] = { 89, 173, 293, 479 };
    float bodyLp[4] = {};
    float dcX1 = 0.f, dcY1 = 0.f;

    static inline float dbToLin(float db) {
        return float(s88m::exp(double(std::max(-72.f, std::min(12.f, db))) * 0.11512925464970229));
    }

    static inline float sampleBandsDb(const float* bandDb, const float* freqs, int nBands, float hz) {
        if (hz <= freqs[0]) return bandDb[0];
        if (hz >= freqs[nBands - 1]) return bandDb[nBands - 1];
        int lo = 0;
        while (lo < nBands - 2 && hz > freqs[lo + 1]) ++lo;
        const float f0 = freqs[lo], f1 = freqs[lo + 1];
        const float u = float(s88m::log(double(hz / f0)) / s88m::log(double(f1 / f0)));
        return bandDb[lo] + (bandDb[lo + 1] - bandDb[lo]) * std::max(0.f, std::min(1.f, u));
    }

    static inline float sampleBarkDb(const float* bandDb, float hz) {
        return sampleBandsDb(bandDb, DDSP_H_HZ, DDSP_H_BANDS, hz);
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
            nbG[b] = float((1.0 - r * r) * 0.5);
        }
        // Scale 4 prime Hadamard acoustic chamber taps to sample rate (1.85, 3.6, 6.1, 10.0 ms)
        const double sc = sr / 48000.0;
        bodyTap[0] = std::max(13, std::min(BODY_MASK - 2, int(std::lround(89.0 * sc))));
        bodyTap[1] = std::max(29, std::min(BODY_MASK - 2, int(std::lround(173.0 * sc))));
        bodyTap[2] = std::max(47, std::min(BODY_MASK - 2, int(std::lround(293.0 * sc))));
        bodyTap[3] = std::max(71, std::min(BODY_MASK - 2, int(std::lround(479.0 * sc))));
        reset();
    }

    void reset() {
        ph = 0.0;
        ph2 = 0.37;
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
        std::fill(hiNX1, hiNX1 + VOX4_N_MAX, 0.f);
        std::fill(hiNX2, hiNX2 + VOX4_N_MAX, 0.f);
        std::fill(hiNY1, hiNY1 + VOX4_N_MAX, 0.f);
        std::fill(hiNY2, hiNY2 + VOX4_N_MAX, 0.f);
        std::fill(hiNU1, hiNU1 + VOX4_N_MAX, 0.f);
        std::fill(hiNU2, hiNU2 + VOX4_N_MAX, 0.f);
        std::fill(hiNZ1, hiNZ1 + VOX4_N_MAX, 0.f);
        std::fill(hiNZ2, hiNZ2 + VOX4_N_MAX, 0.f);
        std::fill(hiNAmp, hiNAmp + VOX4_N_MAX, 0.f);
        std::fill(hiNAmpTgt, hiNAmpTgt + VOX4_N_MAX, 0.f);
        usingHiN = false;
        bx1 = bx2 = by1 = by2 = 0.f;
        for (int c = 0; c < 4; ++c) {
            std::fill(bodyBuf[c], bodyBuf[c] + BODY_MASK + 1, 0.f);
            bodyLp[c] = 0.f;
        }
        bodyIdx = 0; dcX1 = dcY1 = 0.f; radHpX = radHpY = 0.f;
        jitWalk = shimWalk = 0.f; jitRatio = shimGain = 1.f;
        driftPh = 0.f; driftPh2 = 1.9f; noiseGateLp = 0.f;
        activeHarms = 0; activeUniHarms = 0; smCnt = 0; hasNoise = false;
        slowDriftCur = 1.f; slowDrift2Cur = 1.f;
    }

    void setFrame(const DdspParams& p, bool snap = false) {
        f0Tgt = std::max(24.f, std::min(float(sr * 0.42), p.f0));
        ampTgt = std::max(0.f, std::min(1.8f, p.amp));
        aperiodCur = std::max(0.f, std::min(0.95f, p.aperiodicity));
        bodyMixCur = std::max(0.f, std::min(0.75f, p.bodyMix));
        bodyDampCur = std::max(0.12f, std::min(0.85f, p.bodyDamp));
        noisePulseCur = std::max(0.f, std::min(1.f, p.noisePulse));
        unisonCur = std::max(0.f, std::min(1.f, p.unison));
        unisonRatio = float(s88m::exp2(double(std::max(0.f, std::min(28.f, p.unisonCents))) / 1200.0));
        brassinessCur = std::max(0.f, std::min(1.f, p.brassiness));
        usingBands = p.useBands;
        if (snap) { f0Cur = f0Tgt; ampCur = ampTgt; }
        const float nyq = float(sr * 0.45);
        const FastLut& L = lut();
        activeHarms = std::min(MAX_HARMS, std::max(1, int(nyq / std::max(24.f, f0Tgt))));
        activeUniHarms = std::min(UNI_HARMS, activeHarms);
        const float oe = std::max(0.f, std::min(1.f, p.oddEven));
        const float tilt = std::max(0.4f, std::min(4.0f, p.tilt));
        const float fmix = std::max(0.f, std::min(1.f, p.formantMix));
        const float fOver = std::max(0.f, std::min(1.f, p.formantOverlay));
        const float sRing = std::max(0.f, std::min(1.f, p.singerRing));

        float mag[MAX_HARMS] = {};
        float normSq = 0.f;

        for (int k = 0; k < activeHarms; ++k) {
            const float h = float(k + 1);
            const float fh = f0Tgt * h;
            if (fh >= nyq) { mag[k] = 0.f; continue; }
            const float nyqFade = fh > nyq * 0.82f ? (nyq - fh) / (nyq * 0.18f) : 1.f;

            float w = 0.f;
            if (p.useBands) {
                float db = (p.hiHBandDb && p.hiHHz && p.hiHBands >= 2)
                    ? sampleBandsDb(p.hiHBandDb, p.hiHHz, p.hiHBands, fh)
                    : sampleBarkDb(p.hBandDb, fh);
                if (std::fabs(p.brightTrimDb) > 0.05f) {
                    const float oct = float(s88m::log2(double(std::max(60.f, fh) / 1000.f)));
                    db += p.brightTrimDb * std::max(-2.f, std::min(2.5f, oct)) * 0.45f;
                }
                w = dbToLin(db) * nyqFade;
                if (std::fabs(oe - 0.5f) > 0.02f) {
                    const float par = (k & 1) ? (0.18f + 1.64f * oe) : (1.82f - 1.64f * oe);
                    w *= (0.45f + 0.55f * par);
                }
                if (fOver > 0.01f) {
                    float peak = 0.14f;
                    const float weights[3] = { 1.15f, 0.78f, 0.34f };
                    for (int fi = 0; fi < 3; ++fi) {
                        const float fc = std::max(140.f, p.f[fi]);
                        const float bw = std::max(55.f, p.bw[fi]);
                        const float df = (fh - fc) / bw;
                        peak += weights[fi] / (1.f + df * df);
                    }
                    const float hfTame = fh > 3800.f ? 1.f / (1.f + (fh - 3800.f) / 3000.f) : 1.f;
                    const float vocalEnv = std::min(2.4f, s88m::pow(peak, 0.55f)) * hfTame;
                    w *= (1.f - fOver) + fOver * vocalEnv;
                }
                if (sRing > 0.01f) {
                    const float dRing = (fh - 2950.f) / 340.f;
                    const float dChest = (fh - 255.f) / 115.f;
                    const float ringBoost = 1.f + sRing * (1.25f / (1.f + dRing * dRing) + 0.32f / (1.f + dChest * dChest));
                    w *= ringBoost;
                }
            } else {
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

            if (aperiodCur > 0.02f && fh > (p.glottalPhase ? 1600.f : 1400.f)) {
                const float hf = std::min(1.f, (fh - (p.glottalPhase ? 1600.f : 1400.f)) / 5000.f);
                w *= p.glottalPhase
                    ? std::sqrt(std::max(0.08f, 1.f - aperiodCur * 0.78f * hf))
                    : (1.f - aperiodCur * 0.42f * hf * hf);
            }
            mag[k] = w;
            normSq += w * w;
        }

        const float rms = std::sqrt(normSq);
        const float inv = rms > 1e-6f ? (1.f / std::max(0.28f, rms)) : 0.f;
        for (int k = 0; k < activeHarms; ++k) mag[k] *= inv;

        if (p.glottalPhase) {
            auto rnd = [&] { airRng = airRng * 1664525u + 1013904223u; return float(int32_t(airRng)) / 2147483648.f; };
            for (int k = 0; k < activeHarms; ++k) {
                float c = mag[k] * L.glotCos[k], q = mag[k] * L.glotSin[k];
                // a harmonic is part steady, part a narrow noise about it (a new draw a frame, smoothed between): from
                // 1 kHz, all of `airy` by 5 kHz. The power stays as it was (each sum of two draws has a variance of 2/3)
                const float m = p.airy > 0.f ? std::min(0.95f, p.airy) * std::max(0.f, std::min(1.f, (f0Tgt * float(k + 1) - 1000.f) / 4000.f)) : 0.f;
                if (m > 0.f) {
                    const float a = std::sqrt(1.f - m), n = std::sqrt(m * 0.75f), u = a + n * (rnd() + rnd()), v = n * (rnd() + rnd()), c0 = c;
                    c = c0 * u - q * v; q = q * u + c0 * v;
                }
                hCosTgt[k] = c;
                hSinTgt[k] = q;
                if (snap) { hCos[k] = hCosTgt[k]; hSin[k] = hSinTgt[k]; }
            }
        } else if (p.purePhase) {
            for (int k = 0; k < activeHarms; ++k) {
                hCosTgt[k] = 0.f;
                hSinTgt[k] = mag[k];
                if (snap) { hCos[k] = 0.f; hSin[k] = mag[k]; }
            }
        } else {
            // True minimum-phase dispersion via precomputed 12-order real cepstrum DCT/IDCT tables
            float Lv[17];
            for (int m = 0; m <= 16; ++m) {
                const int hi = std::min(activeHarms - 1, (m * (activeHarms - 1)) / 16);
                Lv[m] = float(s88m::log(double(std::max(1e-3f, mag[hi]))));
            }
            float cep[13] = {};
            for (int n = 1; n <= 12; ++n) {
                float acc = 0.5f * Lv[0] + 0.5f * ((n & 1) ? -Lv[16] : Lv[16]);
                for (int m = 1; m < 16; ++m) acc += Lv[m] * L.dctCos[n][m];
                cep[n] = acc * (1.f / 8.f);
            }

            const float dispScale = 0.085f + 0.28f * std::max(0.f, std::min(1.f, p.inharm));
            for (int k = 0; k < activeHarms; ++k) {
                if (mag[k] <= 1e-6f) { hCosTgt[k] = 0.f; hSinTgt[k] = 0.f; }
                else {
                    float phi = 0.f;
                    for (int n = 1; n <= 12; ++n) phi -= cep[n] * L.cepSin[k][n];
                    phi += dispScale * L.dispLog[k];
                    float sp, cp;
                    L.fastSinCos(double(phi), sp, cp);
                    hCosTgt[k] = mag[k] * cp;
                    hSinTgt[k] = mag[k] * sp;
                }
                if (snap) { hCos[k] = hCosTgt[k]; hSin[k] = hSinTgt[k]; }
            }
        }
        for (int k = activeHarms; k < MAX_HARMS; ++k) { hCosTgt[k] = 0.f; hSinTgt[k] = 0.f; if (snap) { hCos[k] = 0.f; hSin[k] = 0.f; } }

        // The noise
        if (p.useBands && p.hiNBandDb && p.hiNHz && p.hiNBands >= 2 && p.hiNBands <= VOX4_N_MAX) {
            usingHiN = true;
            setupHiNoise(p.hiNHz, p.hiNBands);
            const float nScale = std::max(0.f, std::min(2.4f, p.noiseAmp));
            float eSum = 0.f;
            float lin[VOX4_N_MAX] = {};
            for (int b = 0; b < p.hiNBands; ++b) {
                lin[b] = dbToLin(std::min(0.f, p.hiNBandDb[b]));
                eSum += lin[b] * lin[b];
            }
            // Power-normalize 12-band envelope so total RMS matches dp.noiseAmp cleanly!
            const float norm = (eSum > 1e-8f) ? (nScale / std::sqrt(eSum)) : 0.f;
            bool anyN = false;
            for (int b = 0; b < p.hiNBands; ++b) {
                const float v = lin[b] * norm;
                hiNAmpTgt[b] = v;
                if (v > 2e-4f || hiNAmp[b] > 2e-4f) anyN = true;
                if (snap) hiNAmp[b] = v;
            }
            hasNoise = anyN;
        } else if (p.useBands) {
            usingHiN = false;
            const float nScale = std::max(0.f, std::min(2.2f, p.noiseAmp > 0.f ? p.noiseAmp : 1.f));
            bool anyN = false;
            for (int b = 0; b < DDSP_N_BANDS; ++b) {
                const float apLift = (b >= 4) ? (1.f + aperiodCur * 0.22f * float(b - 3)) : 1.f;
                const float dbCeil = p.purePhase ? -6.f : -12.f;
                const float v = dbToLin(std::min(dbCeil, p.nBandDb[b])) * nScale * apLift * (p.purePhase ? 0.95f : 0.52f);
                nAmpTgt[b] = v;
                if (v > 2e-4f || nAmp[b] > 2e-4f) anyN = true;
                if (snap) nAmp[b] = v;
            }
            hasNoise = anyN;
        } else {
            noiseTgt = std::max(0.f, std::min(1.5f, p.noiseAmp));
            if (snap) noiseCur = noiseTgt;
            hasNoise = (noiseTgt > 1e-4f || noiseCur > 1e-4f);
            if (hasNoise) {
                const float fc = std::max(120.f, std::min(float(sr * 0.42), p.noiseHz));
                const float bw = std::max(80.f, fc / std::max(0.4f, p.noiseQ));
                const double r = s88m::exp(-3.14159265358979323846 * double(bw) / sr);
                const double w0 = 2.0 * 3.14159265358979323846 * double(fc) / sr;
                bpB = float(2.0 * r * s88m::cos(w0));
                bpC = float(-r * r);
                bpG = float((1.0 - r * r) * 0.5);
            }
        }
    }

    // extFlow: optional glottal flow 0..1 from Choir::glottis()
    float tick(float extFlow = -1.f) {
        const FastLut& L = lut();
        // Sub-block 16-sample parameter & harmonic smoothing (cuts ~90% of smoothing work with zero zipper noise)
        if (++smCnt >= 16) {
            smCnt = 0;
            constexpr float sm16 = 0.12f;
            f0Cur += (f0Tgt - f0Cur) * sm16;
            ampCur += (ampTgt - ampCur) * sm16;
            driftPh += float(FastLut::TWO_PI * 0.72 * 16.0 / sr);
            if (driftPh > 6.2831853f) driftPh -= 6.2831853f;
            slowDriftCur = 1.f + L.fastSin(double(driftPh)) * 0.0014f * (0.35f + aperiodCur);
            if (unisonCur > 0.01f) {
                driftPh2 += float(FastLut::TWO_PI * 0.51 * 16.0 / sr);
                if (driftPh2 > 6.2831853f) driftPh2 -= 6.2831853f;
                slowDrift2Cur = 1.f + 0.0011f * L.fastSin(double(driftPh2));
            }
            if (activeHarms > 0) {
                for (int k = 0; k < activeHarms; ++k) {
                    hCos[k] += (hCosTgt[k] - hCos[k]) * sm16;
                    hSin[k] += (hSinTgt[k] - hSin[k]) * sm16;
                }
            }
            if (hasNoise) {
                if (usingHiN) {
                    for (int b = 0; b < hiNCount; ++b) hiNAmp[b] += (hiNAmpTgt[b] - hiNAmp[b]) * sm16;
                } else if (usingBands) {
                    for (int b = 0; b < DDSP_N_BANDS; ++b) nAmp[b] += (nAmpTgt[b] - nAmp[b]) * sm16;
                } else {
                    noiseCur += (noiseTgt - noiseCur) * sm16;
                }
            }
        }

        const double effF0 = double(f0Cur) * double(jitRatio * slowDriftCur);
        const double dph = FastLut::TWO_PI * effF0 / sr;
        ph += dph;
        if (ph >= FastLut::TWO_PI) {
            ph -= FastLut::TWO_PI;
            rng = rng * 1664525u + 1013904223u;
            const float u1 = float(int32_t(rng)) / 2147483648.f;
            rng = rng * 1664525u + 1013904223u;
            const float u2 = float(int32_t(rng)) / 2147483648.f;
            jitWalk = jitWalk * 0.62f + u1 * 0.38f;
            shimWalk = shimWalk * 0.58f + u2 * 0.42f;
            jitRatio = 1.f + jitWalk * (0.0012f + 0.0042f * aperiodCur);
            shimGain = 1.f + shimWalk * (0.015f + 0.045f * aperiodCur);
        }

        const bool needHarm = activeHarms > 0;
        float s1 = 0.f, c1 = 1.f;
        if (needHarm || hasNoise) L.fastSinCos(ph, s1, c1);

        // 4-lane parallel harmonic oscillator bank (SIMD-friendly angle-addition recurrence)
        float voicedHarm = 0.f;
        if (needHarm) {
            const int nH = activeHarms;
            const int n4 = nH & ~3;
            if (n4 >= 4) {
                const float s2 = 2.f * s1 * c1;
                const float c2 = c1 * c1 - s1 * s1;
                const float s3 = s2 * c1 + c2 * s1;
                const float c3 = c2 * c1 - s2 * s1;
                const float s4 = 2.f * s2 * c2;
                const float c4 = c2 * c2 - s2 * s2;
                float ls0 = s1, lc0 = c1;
                float ls1 = s2, lc1 = c2;
                float ls2 = s3, lc2 = c3;
                float ls3 = s4, lc3 = c4;
                float a0 = 0.f, a1 = 0.f, a2 = 0.f, a3 = 0.f;
                for (int k = 0; k < n4; k += 4) {
                    a0 += hCos[k] * ls0 + hSin[k] * lc0;
                    a1 += hCos[k + 1] * ls1 + hSin[k + 1] * lc1;
                    a2 += hCos[k + 2] * ls2 + hSin[k + 2] * lc2;
                    a3 += hCos[k + 3] * ls3 + hSin[k + 3] * lc3;
                    const float ns0 = ls0 * c4 + lc0 * s4; lc0 = lc0 * c4 - ls0 * s4; ls0 = ns0;
                    const float ns1 = ls1 * c4 + lc1 * s4; lc1 = lc1 * c4 - ls1 * s4; ls1 = ns1;
                    const float ns2 = ls2 * c4 + lc2 * s4; lc2 = lc2 * c4 - ls2 * s4; ls2 = ns2;
                    const float ns3 = ls3 * c4 + lc3 * s4; lc3 = lc3 * c4 - ls3 * s4; ls3 = ns3;
                }
                voicedHarm = (a0 + a1) + (a2 + a3);
                if (n4 < nH) {
                    float sk = ls0, ck = lc0;
                    for (int k = n4; k < nH; ++k) {
                        voicedHarm += hCos[k] * sk + hSin[k] * ck;
                        const float ns = sk * c1 + ck * s1; ck = ck * c1 - sk * s1; sk = ns;
                    }
                }
            } else {
                float sk = s1, ck = c1;
                for (int k = 0; k < nH; ++k) {
                    voicedHarm += hCos[k] * sk + hSin[k] * ck;
                    const float ns = sk * c1 + ck * s1; ck = ck * c1 - sk * s1; sk = ns;
                }
            }
        }

        // Advance coupled sympathetic twin phase whenever UNISON > 0
        if (unisonCur > 0.01f) {
            ph2 += dph * double(unisonRatio * slowDrift2Cur);
            if (ph2 >= FastLut::TWO_PI) ph2 -= FastLut::TWO_PI;
            if (needHarm && activeUniHarms > 0) {
                float su, cu;
                L.fastSinCos(ph2, su, cu);
                float sk2 = su, ck2 = cu, twin = 0.f;
                const int nU = activeUniHarms;
                for (int k = 0; k < nU; ++k) {
                    twin += hCos[k] * sk2 + hSin[k] * ck2;
                    const float ns = sk2 * cu + ck2 * su; ck2 = ck2 * cu - sk2 * su; sk2 = ns;
                }
                const float uMix = 0.45f * unisonCur;
                voicedHarm = voicedHarm * (1.f - 0.35f * uMix) + twin * uMix;
            }
        }

        // Stochastic residual noise
        rng = rng * 1664525u + 1013904223u;
        const float w = float(int32_t(rng)) / 2147483648.f;
        float noiseOut = 0.f;
        if (hasNoise) {
            if (usingHiN) {
                for (int b = 0; b < hiNCount; ++b) {
                    const float na = hiNAmp[b];
                    if (na < 1e-4f) continue;
                    hiNRng[b] = hiNRng[b] * 1664525u + 1013904223u;
                    const float wb = float(int32_t(hiNRng[b])) / 2147483648.f;
                    const float y1 = hiNG[b] * (wb - hiNX2[b]) + hiNB[b] * hiNY1[b] + hiNC[b] * hiNY2[b];
                    hiNX2[b] = hiNX1[b]; hiNX1[b] = wb;
                    hiNY2[b] = hiNY1[b]; hiNY1[b] = y1;
                    const float y2 = hiNG[b] * (y1 - hiNU2[b]) + hiNB[b] * hiNZ1[b] + hiNC[b] * hiNZ2[b];
                    hiNU2[b] = hiNU1[b]; hiNU1[b] = y1;
                    hiNZ2[b] = hiNZ1[b]; hiNZ1[b] = y2;
                    noiseOut += y2 * hiNCal[b] * na;
                }
                // Match unit-RMS stochastic noise bank to harmonic bank (two-stage BW calibration = sqrt(2) * 0.5 ~ 1.0)
                noiseOut *= 1.38f;
            } else if (usingBands) {
                for (int b = 0; b < DDSP_N_BANDS; ++b) {
                    const float na = nAmp[b];
                    if (na < 1e-4f) continue;
                    const float nb = nbG[b] * (w - nbx2[b]) + nbB[b] * nby1[b] + nbC[b] * nby2[b];
                    nbx2[b] = nbx1[b]; nbx1[b] = w;
                    nby2[b] = nby1[b]; nby1[b] = nb;
                    noiseOut += nb * na;
                }
                const float flow = extFlow >= 0.f ? extFlow : (0.5f - 0.5f * c1);
                const float pulse = (1.f - noisePulseCur) + noisePulseCur * (0.28f + 1.44f * flow);
                noiseOut *= pulse;
            } else {
                const float nb = bpG * (w - bx2) + bpB * by1 + bpC * by2;
                bx2 = bx1; bx1 = w; by2 = by1; by1 = nb;
                noiseOut = nb * noiseCur * 0.45f;
            }
        }

        float tone = voicedHarm * ampCur * shimGain * 0.92f;

        // Nonlinear pressure-driven wave steepening (brass blare / bow-bite / reed-edge / vocal belt)
        if (brassinessCur > 0.015f) {
            const float k = brassinessCur * std::min(1.35f, 0.45f + 0.85f * ampCur);
            const float shaped = fastTanh(tone * (1.f + 2.6f * k)) + 0.24f * k * tone * tone;
            const float hp = shaped - radHpX + 0.86f * radHpY;
            radHpX = shaped; radHpY = hp;
            tone = tone * (1.f - 0.65f * k) + (shaped + 0.35f * k * hp) * (0.65f * k);
        }

        const float dry = tone + noiseOut;

        // 4-tap orthogonal Hadamard-coupled acoustic body / chamber diffuser
        float out = dry;
        if (bodyMixCur > 0.02f) {
            float t[4];
            for (int c = 0; c < 4; ++c) {
                t[c] = bodyBuf[c][(bodyIdx - bodyTap[c]) & BODY_MASK];
                bodyLp[c] += (t[c] - bodyLp[c]) * bodyDampCur;
            }
            const float s0 = 0.5f * (bodyLp[0] + bodyLp[1] + bodyLp[2] + bodyLp[3]);
            const float s1_ = 0.5f * (bodyLp[0] - bodyLp[1] + bodyLp[2] - bodyLp[3]);
            const float s2 = 0.5f * (bodyLp[0] + bodyLp[1] - bodyLp[2] - bodyLp[3]);
            const float s3 = 0.5f * (bodyLp[0] - bodyLp[1] - bodyLp[2] + bodyLp[3]);
            const float fb = 0.26f + 0.22f * bodyMixCur;
            bodyBuf[0][bodyIdx] = dry * 0.55f + s0 * fb;
            bodyBuf[1][bodyIdx] = -dry * 0.45f + s1_ * fb;
            bodyBuf[2][bodyIdx] = dry * 0.45f + s2 * fb;
            bodyBuf[3][bodyIdx] = -dry * 0.35f + s3 * fb;
            bodyIdx = (bodyIdx + 1) & BODY_MASK;
            const float wet = 0.38f * (s0 - s1_ + s2 - s3);
            out = dry * (1.f - 0.30f * bodyMixCur) + wet * bodyMixCur * 1.15f;
        }

        // Gentle DC blocker (15 Hz)
        const float y = out - dcX1 + 0.997f * dcY1;
        dcX1 = out; dcY1 = y;
        return std::isfinite(y) ? y : 0.f;
    }
};

} // namespace pnet
} // namespace s88
