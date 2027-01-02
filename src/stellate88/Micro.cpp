// The DSP-88's microcode: its instructions, the verifier and the interpreter (Micro.h; docs/STELLATE88.md section 49).
#include "Micro.h"
#include "MicroRest.h"
#include "RackLook.h"
#include "Taps.h"
#include "FxMath.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

namespace s88::mc {

namespace {
// name, the kinds of d, a, b, cycles a sample, scalar (once a chunk), takes an immediate. The prices: about three times
// the ns a stereo sample each takes interpreted (as FX_COST is three times the C++'s), so the ECHO in microcode costs
// what it takes, about two and a half times the C++ ECHO's 56
const OpInfo OPS[OP_COUNT] = {
#include "Instructions.inc"
};

// Internal dispatch only. The instructions retain their own operands,
// register writes, cycle prices and source locations in the program.
constexpr uint8_t SUB_MUL_ADD = OP_COUNT, MUL_ADD = OP_COUNT + 1;
constexpr uint8_t TAP_LAST = OP_COUNT + 2, FILL_WRITE = OP_COUNT + 3;
constexpr uint8_t MUL_SUB_SUB_MUL = OP_COUNT + 4, MUL_ADD_ADD = OP_COUNT + 5;
constexpr uint8_t SATURATE = OP_COUNT + 6, COMPARE = OP_COUNT + 7, POLY_STEP = OP_COUNT + 8;
constexpr uint8_t BMAD = OP_COUNT + 9, BSCALE_ADD = OP_COUNT + 10, BLERP = OP_COUNT + 11;
constexpr uint8_t DISPATCH_COUNT = OP_COUNT + 12;

constexpr double SR_SCALE[6] = { 1.0, 2.0, 4.0, 8.0, 0.5, 0.25 };

float sat3(float y) {
    const float v = y < -1.5f ? -1.5f : y > 1.5f ? 1.5f : y;
    return v - v * v * v * (4.f / 27);
}
inline bool needsCache(uint8_t op) {
    switch (op) {
    case BVCO: case BLADDER: case BPOLES: case BPHASER: case BLPG: case BQUANT: case BCOMB: case BSVF: return true;
    default: return false;
    }
}

inline simd::d4 loadD4(const double* p) {
    simd::d4 v;
    std::memcpy(&v, p, sizeof v);
    return v;
}
inline void storeD4(double* p, simd::d4 v) {
    std::memcpy(p, &v, sizeof v);
}
#if S88_SIMD
inline simd::d4 splatD4(double x) { return simd::d4{ x, x, x, x }; }
inline simd::f4 splatF4(float x) { return simd::f4{ x, x, x, x }; }
inline simd::d4 minD4(simd::d4 a, simd::d4 b) { return simd::sel(b < a, b, a); }
inline simd::d4 maxD4(simd::d4 a, simd::d4 b) { return simd::sel(a < b, b, a); }
inline simd::d4 clampD4(simd::d4 v, simd::d4 lo, simd::d4 hi) { return simd::sel(v < lo, lo, simd::sel(hi < v, hi, v)); }
inline simd::f4 padeTanhF4(simd::f4 x) {
    const simd::f4 x2 = x * x;
    const simd::f4 num = x * (135135.f + x2 * (17325.f + x2 * (378.f + x2)));
    const simd::f4 den = 135135.f + x2 * (62370.f + x2 * (3150.f + x2 * 28.f));
    simd::f4 y = num / den;
    y = simd::sel(x < -4.97f, splatF4(-1.f), y);
    y = simd::sel(x > 4.97f, splatF4(1.f), y);
    return y;
}
inline simd::f4 sat3F4(simd::f4 y) {
    constexpr float kC = 4.f / 27.f;
    simd::f4 v = simd::sel(y < -1.5f, splatF4(-1.5f), y);
    v = simd::sel(y > 1.5f, splatF4(1.5f), v);
    return v - ((v * v) * v) * kC;
}
inline simd::d4 cmpD4(simd::d4 a, simd::d4 b, int mode) {
    const simd::d4 z = splatD4(0.0), o = splatD4(1.0);
    switch (mode) {
    case 0: return simd::sel(a < b, o, z);
    case 1: return simd::sel(a <= b, o, z);
    case 2: return simd::sel(a == b, o, z);
    default: return simd::sel(a != b, o, z);
    }
}
#endif

// Disjoint (__restrict__) and safe SIMD block kernels for M==CHUNK / m>=4 (bit-identical to scalar reference under -ffp-contract=off).
inline void blkSet(double* __restrict__ d, double v, int m) {
#if S88_SIMD
    const simd::d4 vv = splatD4(v);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, vv);
    for (; i < m; ++i) d[i] = v;
#else
    for (int i = 0; i < m; ++i) d[i] = v;
#endif
}
inline void blkAddDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) + loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] + b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] + b[i];
#endif
}
inline void blkAddAliased(double* d, const double* a, const double* b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) + loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] + b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] + b[i];
#endif
}
inline void blkSubDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) - loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] - b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] - b[i];
#endif
}
inline void blkSubAliased(double* d, const double* a, const double* b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) - loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] - b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] - b[i];
#endif
}
inline void blkMulDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] * b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * b[i];
#endif
}
inline void blkMulAliased(double* d, const double* a, const double* b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] * b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * b[i];
#endif
}
inline void blkAddKDisjoint(double* __restrict__ d, const double* __restrict__ a, double k, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) + vk);
    for (; i < m; ++i) d[i] = a[i] + k;
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] + k;
#endif
}
inline void blkAddKAliased(double* d, const double* a, double k, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) + vk);
    for (; i < m; ++i) d[i] = a[i] + k;
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] + k;
#endif
}
inline void blkMulKDisjoint(double* __restrict__ d, const double* __restrict__ a, double k, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * vk);
    for (; i < m; ++i) d[i] = a[i] * k;
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * k;
#endif
}
inline void blkMulKAliased(double* d, const double* a, double k, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * vk);
    for (; i < m; ++i) d[i] = a[i] * k;
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * k;
#endif
}
inline void blkMinDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, minD4(loadD4(a + i), loadD4(b + i)));
    for (; i < m; ++i) d[i] = std::min(a[i], b[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::min(a[i], b[i]);
#endif
}
inline void blkMinAliased(double* d, const double* a, const double* b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, minD4(loadD4(a + i), loadD4(b + i)));
    for (; i < m; ++i) d[i] = std::min(a[i], b[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::min(a[i], b[i]);
#endif
}
inline void blkMaxDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, maxD4(loadD4(a + i), loadD4(b + i)));
    for (; i < m; ++i) d[i] = std::max(a[i], b[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::max(a[i], b[i]);
#endif
}
inline void blkMaxAliased(double* d, const double* a, const double* b, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, maxD4(loadD4(a + i), loadD4(b + i)));
    for (; i < m; ++i) d[i] = std::max(a[i], b[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::max(a[i], b[i]);
#endif
}
inline void blkClipDisjoint(double* __restrict__ d, const double* __restrict__ a, double c, int m) {
#if S88_SIMD
    const simd::d4 vlo = splatD4(-c), vhi = splatD4(c);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, clampD4(loadD4(a + i), vlo, vhi));
    for (; i < m; ++i) d[i] = std::clamp(a[i], -c, c);
#else
    for (int i = 0; i < m; ++i) d[i] = std::clamp(a[i], -c, c);
#endif
}
inline void blkClipAliased(double* d, const double* a, double c, int m) {
#if S88_SIMD
    const simd::d4 vlo = splatD4(-c), vhi = splatD4(c);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, clampD4(loadD4(a + i), vlo, vhi));
    for (; i < m; ++i) d[i] = std::clamp(a[i], -c, c);
#else
    for (int i = 0; i < m; ++i) d[i] = std::clamp(a[i], -c, c);
#endif
}
inline void blkAbsDisjoint(double* __restrict__ d, const double* __restrict__ a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::abs(loadD4(a + i)));
    for (; i < m; ++i) d[i] = std::fabs(a[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::fabs(a[i]);
#endif
}
inline void blkAbsAliased(double* d, const double* a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::abs(loadD4(a + i)));
    for (; i < m; ++i) d[i] = std::fabs(a[i]);
#else
    for (int i = 0; i < m; ++i) d[i] = std::fabs(a[i]);
#endif
}
inline void blkTanhDisjoint(double* __restrict__ d, const double* __restrict__ a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::tod(padeTanhF4(simd::tof(loadD4(a + i)))));
    for (; i < m; ++i) d[i] = padeTanh(float(a[i]));
#else
    for (int i = 0; i < m; ++i) d[i] = padeTanh(float(a[i]));
#endif
}
inline void blkTanhAliased(double* d, const double* a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::tod(padeTanhF4(simd::tof(loadD4(a + i)))));
    for (; i < m; ++i) d[i] = padeTanh(float(a[i]));
#else
    for (int i = 0; i < m; ++i) d[i] = padeTanh(float(a[i]));
#endif
}
inline void blkSatDisjoint(double* __restrict__ d, const double* __restrict__ a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::tod(sat3F4(simd::tof(loadD4(a + i)))));
    for (; i < m; ++i) d[i] = sat3(float(a[i]));
#else
    for (int i = 0; i < m; ++i) d[i] = sat3(float(a[i]));
#endif
}
inline void blkSatAliased(double* d, const double* a, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, simd::tod(sat3F4(simd::tof(loadD4(a + i)))));
    for (; i < m; ++i) d[i] = sat3(float(a[i]));
#else
    for (int i = 0; i < m; ++i) d[i] = sat3(float(a[i]));
#endif
}
inline void blkCmpDisjoint(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, int mode, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, cmpD4(loadD4(a + i), loadD4(b + i), mode));
    for (; i < m; ++i) {
        const double va = a[i], vb = b[i];
        d[i] = mode == 0 ? (va < vb) : mode == 1 ? (va <= vb) : mode == 2 ? (va == vb) : (va != vb);
    }
#else
    for (int i = 0; i < m; ++i) {
        const double va = a[i], vb = b[i];
        d[i] = mode == 0 ? (va < vb) : mode == 1 ? (va <= vb) : mode == 2 ? (va == vb) : (va != vb);
    }
#endif
}
inline void blkCmpAliased(double* d, const double* a, const double* b, int mode, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, cmpD4(loadD4(a + i), loadD4(b + i), mode));
    for (; i < m; ++i) {
        const double va = a[i], vb = b[i];
        d[i] = mode == 0 ? (va < vb) : mode == 1 ? (va <= vb) : mode == 2 ? (va == vb) : (va != vb);
    }
#else
    for (int i = 0; i < m; ++i) {
        const double va = a[i], vb = b[i];
        d[i] = mode == 0 ? (va < vb) : mode == 1 ? (va <= vb) : mode == 2 ? (va == vb) : (va != vb);
    }
#endif
}
inline void blkMadFast(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, const double* __restrict__ c, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * loadD4(b + i) + loadD4(c + i));
    for (; i < m; ++i) d[i] = a[i] * b[i] + c[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * b[i] + c[i];
#endif
}
inline void blkMadWrite(double* d, double* t1, const double* a, const double* b, const double* c, bool writeT1, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 vt = loadD4(a + i) * loadD4(b + i);
        const simd::d4 vd = vt + loadD4(c + i);
        if (writeT1) storeD4(t1 + i, vt);
        storeD4(d + i, vd);
    }
    for (; i < m; ++i) {
        const double vt = a[i] * b[i];
        const double vd = vt + c[i];
        if (writeT1) t1[i] = vt;
        d[i] = vd;
    }
#else
    for (int i = 0; i < m; ++i) {
        const double vt = a[i] * b[i];
        const double vd = vt + c[i];
        if (writeT1) t1[i] = vt;
        d[i] = vd;
    }
#endif
}
inline void blkScaleAddFast(double* __restrict__ d, const double* __restrict__ a, double k, const double* __restrict__ b, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) storeD4(d + i, loadD4(a + i) * vk + loadD4(b + i));
    for (; i < m; ++i) d[i] = a[i] * k + b[i];
#else
    for (int i = 0; i < m; ++i) d[i] = a[i] * k + b[i];
#endif
}
inline void blkScaleAddWrite(double* d, double* t1, const double* a, double k, const double* b, bool writeT1, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 vt = loadD4(a + i) * vk;
        const simd::d4 vd = vt + loadD4(b + i);
        if (writeT1) storeD4(t1 + i, vt);
        storeD4(d + i, vd);
    }
    for (; i < m; ++i) {
        const double vt = a[i] * k;
        const double vd = vt + b[i];
        if (writeT1) t1[i] = vt;
        d[i] = vd;
    }
#else
    for (int i = 0; i < m; ++i) {
        const double vt = a[i] * k;
        const double vd = vt + b[i];
        if (writeT1) t1[i] = vt;
        d[i] = vd;
    }
#endif
}
inline void blkLerpFastK(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, double k, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 va = loadD4(a + i);
        storeD4(d + i, va + (loadD4(b + i) - va) * vk);
    }
    for (; i < m; ++i) { const double va = a[i]; d[i] = va + (b[i] - va) * k; }
#else
    for (int i = 0; i < m; ++i) { const double va = a[i]; d[i] = va + (b[i] - va) * k; }
#endif
}
inline void blkLerpWriteK(double* d, double* t1, double* t2, const double* a, const double* b, double k, bool wt1, bool wt2, int m) {
#if S88_SIMD
    const simd::d4 vk = splatD4(k);
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 va = loadD4(a + i);
        const simd::d4 v1 = loadD4(b + i) - va;
        const simd::d4 v2 = v1 * vk;
        const simd::d4 vd = va + v2;
        if (wt1) storeD4(t1 + i, v1);
        if (wt2) storeD4(t2 + i, v2);
        storeD4(d + i, vd);
    }
    for (; i < m; ++i) {
        const double va = a[i], v1 = b[i] - va, v2 = v1 * k, vd = va + v2;
        if (wt1) t1[i] = v1;
        if (wt2) t2[i] = v2;
        d[i] = vd;
    }
#else
    for (int i = 0; i < m; ++i) {
        const double va = a[i], v1 = b[i] - va, v2 = v1 * k, vd = va + v2;
        if (wt1) t1[i] = v1;
        if (wt2) t2[i] = v2;
        d[i] = vd;
    }
#endif
}
inline void blkLerpFastB(double* __restrict__ d, const double* __restrict__ a, const double* __restrict__ b, const double* __restrict__ k, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 va = loadD4(a + i);
        storeD4(d + i, va + (loadD4(b + i) - va) * loadD4(k + i));
    }
    for (; i < m; ++i) { const double va = a[i]; d[i] = va + (b[i] - va) * k[i]; }
#else
    for (int i = 0; i < m; ++i) { const double va = a[i]; d[i] = va + (b[i] - va) * k[i]; }
#endif
}
inline void blkLerpWriteB(double* d, double* t1, double* t2, const double* a, const double* b, const double* k, bool wt1, bool wt2, int m) {
#if S88_SIMD
    int i = 0;
    for (; i + 4 <= m; i += 4) {
        const simd::d4 va = loadD4(a + i);
        const simd::d4 v1 = loadD4(b + i) - va;
        const simd::d4 v2 = v1 * loadD4(k + i);
        const simd::d4 vd = va + v2;
        if (wt1) storeD4(t1 + i, v1);
        if (wt2) storeD4(t2 + i, v2);
        storeD4(d + i, vd);
    }
    for (; i < m; ++i) {
        const double va = a[i], v1 = b[i] - va, v2 = v1 * k[i], vd = va + v2;
        if (wt1) t1[i] = v1;
        if (wt2) t2[i] = v2;
        d[i] = vd;
    }
#else
    for (int i = 0; i < m; ++i) {
        const double va = a[i], v1 = b[i] - va, v2 = v1 * k[i], vd = va + v2;
        if (wt1) t1[i] = v1;
        if (wt2) t2[i] = v2;
        d[i] = vd;
    }
#endif
}

// ---- THE RACKS' maths: doubles, with + - x / and floor alone (IEEE rounds each exactly, so the core's are the same bits)
double tanhD(double x) { // (padeTanh, in doubles)
    if (x > 4.97) return 1;
    if (x < -4.97) return -1;
    const double x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}
double tanP(double x) { const double x2 = x * x; return x * (15 - x2) / (15 - 6 * x2); } // tan, a Pade approximant (to 1.4)
double pow2(double x) { // 2^x, -24..24: a power of two (exact) times a polynomial over half an octave either side
    if (!(x >= -24)) x = -24;
    if (x > 24) x = 24;
    const double n = std::floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const double e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * std::ldexp(1.0, int(n));
}
double foldTri(double x) { double t = (x + 1) / 4; t -= std::floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; } // (OscLib's fold)
double foldInt(double x) { double t = (x + 1) / 4; t -= std::floor(t); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); } // its integral
constexpr double RPI = 3.141592653589793;
// (BSLOPE) a sample of it, the same in a block and in four voices. ST 0 follows X, 1 on its way up to 1, 2 on its way down to X. LEFT is how much
// of the sample it ended in was over, for a trigger that its own end gave: that arrives a sample late, and the time is given back, so a slope
// that sets itself off is in tune
inline double slopeStep(double x, double t, double up, double dn, double& y, double& st, double& tp, double& left) {
    const bool hit = t > 0.5 && !(tp > 0.5);
    tp = t;
    const double was = y;
    if (st == 0) {
        if (!hit) {
            const double dv = x - y;
            y = dv > up ? y + up : dv < -dn ? y - dn : x;
            left = 0;
            return y;
        }
        st = 1; y += up * (1 + left); left = 0;
    } else if (st == 1) y += up;
    else y -= dn;
    if (st == 1 && !(y < 1)) { double over = (y - 1) / up; if (over > 1) over = 1; y = 1 - over * dn; st = 2; if (y > x) return y; if (!(x < 1)) { y = 1; st = 0; return y; } left = (x - y) / dn; y = x; st = 0; return y; }
    if (st == 2 && !(y > x)) { if (was >= x) { left = (x - y) / dn; y = x; } else y = was; st = 0; }
    return y;
}
// (BRIDE) a sample of it: H the eight heights. The slope between two posts is a cosine's near enough, so a post is a round top and not a corner
inline double rideStep(double push, double brake, double go, const double* h, double grav, double drag, double chain, double brakes, double& at, double& v, double& last) {
    if (go > 0.5 && !(last > 0.5)) { const double off = 0.5 * std::sqrt(grav > 0 ? grav : 0); at = 0; v = chain > off ? chain : off; } // (shoved off: a post is flat on top)
    last = go;
    int s = int(at); if (s < 0 || s > 7) { s = 0; at = 0; }
    const double f = at - s, slope = (h[s + 1 < 8 ? s + 1 : 0] - h[s]) * 6 * f * (1 - f), b = !(brake > 0) ? 0 : brake > 1 ? 1 : brake;
    v += grav * (push - slope);
    v -= v * (drag + b * b * brakes);
    if (s == 7 && v < chain) v = chain;
    v = !(v > -0.25) ? -0.25 : v > 0.25 ? 0.25 : v;
    const double was = at;
    at += v;
    if (at >= 8) at -= 8;
    if (at < 0) at += 8;
    if (!(at >= 0 && at < 8)) at = 0;
    return was;
}
// ---- the second batch's maths (doubles, + - x / floor and sqrt: the core's the same bits)
double csatD(double x) { x = x > 1.5 ? 1.5 : x < -1.5 ? -1.5 : x; return x * (1 - x * x * (4.0 / 27)); } // (the filter library's csat)
double unit(double x) { return !(x >= 0) ? 0 : x > 1 ? 1 : x; }
/** BSVF's damping at a resonance of 0..1: down to a Q of 10; RING, to 500, where a knock on it is a bell */
double svfDamp(double r, bool ring) { const double u = unit(r), o = 1 - u; return ring ? 0.002 + 1.998 * (o * o) : 2 - 1.9 * u; }
/** and its band state, ringing: as it is up to 1, held softly past it (clipped all the way down, the ring would be eaten) */
double svfHold(double y) { const double far = std::fabs(y) - 1; return far > 0 ? (y < 0 ? -1.0 : 1.0) * (1 + 1.5 * csatD(far / 1.5)) : y; }
// 2x oversampling's half-band: two paths of three first-order all-passes (in z^2), 95 dB down past 0.29 of the high
// rate, flat to 0.21 (at 48 kHz: flat to 20 kHz, the images above 28 kHz gone). Path 0 the even coefficients
constexpr double HB[6] = { 0.04536216434896102, 0.16808748123450207, 0.33714968797907374, 0.5223778543083537, 0.7080641363635384, 0.8974455911727738 };
double hbPath(double x, double* s, int p) { // s: each section's last input and output
    for (int j = 0; j < 3; ++j) {
        const double a = HB[p + 2 * j], y = a * (x - s[2 * j + 1]) + s[2 * j];
        s[2 * j] = x; s[2 * j + 1] = y; x = y;
    }
    return x;
}
// (spec 74) the rates around a BUP .. BDOWN: imm 0 x2, 1 x4, 2 x8, 3 /2, 4 /4. Its shift (a power of two), whether it
// goes down, the price of each of the pair (a half-band stage 12 cycles at the rate it takes in), an instruction's inside
int rateShift(int code) { return code <= 2 ? code + 1 : code - 2; }
int ratePrice(int code) { static const int P[5] = { 12, 36, 84, 12, 18 }; return P[code < 0 || code > 4 ? 0 : code]; }
int rateInside(int code, int cost) { return code < 0 ? cost : code <= 2 ? cost << rateShift(code) : (cost + (1 << rateShift(code)) - 1) >> rateShift(code); }
// a half-band stage (13 numbers: the two paths' six states and the last odd sample): n samples up to 2n, or 2n down to n
void hbUp(double* s, const double* x, int n, double* y) {
    for (int i = 0; i < n; ++i) { const double v = x[i]; y[2 * i] = hbPath(v, s, 0); y[2 * i + 1] = hbPath(v, s + 6, 1); }
}
void hbDown(double* s, const double* x, int n, double* y) {
    for (int i = 0; i < n; ++i) { const double e = x[2 * i], od = x[2 * i + 1]; y[i] = 0.5 * (hbPath(e, s, 0) + hbPath(s[12], s + 6, 1)); s[12] = od; }
}
void flush(double* s, int n) { for (int q = 0; q < n; ++q) if (std::fabs(s[q]) < 1e-30) s[q] = 0; }
void lineWrite(Line& l, double v) {
    float x = float(v);
    if (!(std::fabs(x) <= 1e30f)) x = 0; // (a NaN or an infinity never kept: the line would ring with it)
    l.buf[l.w] = x;
    if (++l.w == l.buf.size()) l.w = 0;
}
// BFN, KFN: the functions (each kept finite where the maths would leave it: a log of 0 or less is the log of 1e-30)
double fn(int k, double x) {
    switch (k) {
    case 0: return s88m::log2(std::max(x, 1e-30));
    case 1: return s88m::exp2(std::clamp(x, -1000.0, 1000.0));
    case 2: return s88m::log10(std::max(x, 1e-30));
    case 3: return s88m::pow(10.0, std::clamp(x, -300.0, 300.0));
    case 4: return s88m::sin(2 * RPI * x);
    case 5: return s88m::cos(2 * RPI * x);
    case 6: return std::sqrt(std::max(x, 0.0));
    case 7: return s88m::tan(RPI * x);
    case 8: case 9: {
        const uint32_t seed = x >= 0 && x < 4294967296.0 ? uint32_t(x) : 0u;
        if (k == 8) return seed * 1664525u + 1013904223u;
        return (double(seed) - (seed >= 0x80000000u ? 4294967296.0 : 0.0)) / 2147483648.0;
    }
    default: return 0;
    }
}
// QBP: a band-pass, 0 dB at its centre
void bandpass(Biquad& b, double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * RPI * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b.b0 = al / a0; b.b1 = 0; b.b2 = -al / a0; b.a1 = -2 * c / a0; b.a2 = (1 - al) / a0;
}
uint64_t fnv(uint64_t h, const void* p, size_t n) {
    const auto* c = static_cast<const unsigned char*>(p);
    for (size_t i = 0; i < n; ++i) { h ^= c[i]; h *= 1099511628211ull; }
    return h;
}
} // namespace

int spanOf(const Ins& in) {
    if (in.op == BSTEP) return 9 + ((int(in.imm) >> 8) & 15);
    if (in.op == BPICK) return in.imm >= 32 ? 1 : 1 + (int(in.imm) & 15);
    return OPS[in.op < OP_COUNT ? in.op : 0].span;
}

// (version 4) the block registers an instruction reads and writes, its immediate's hex digits too (a region's copies in
// and out are worked out from these; the core's blockAccess is the same)
void blockAccess(const Ins& in, int* rd, int& nr, int* wr, int& nw) {
    nr = nw = 0;
    const OpInfo& o = OPS[in.op < OP_COUNT ? in.op : 0];
    const int q = o.immMax > 0 ? int(in.imm) : 0;
    if (o.a == K_B) rd[nr++] = in.a;
    if (o.b == K_B) rd[nr++] = in.b;
    switch (in.op) {
    case BSTEP: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; break;
    case BVCO: rd[nr++] = (q >> 4) & 15; rd[nr++] = (q >> 8) & 15; rd[nr++] = (q >> 12) & 15; break;
    case BLADDER: case BSVF: case BDIODE: case BPHASER: case BRING: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; break;
    case BPOLES: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; rd[nr++] = (q >> 8) & 15; break;
    case BSLOPE: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; rd[nr++] = (q >> 8) & 15; break;
    case BRIDE: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; break;
    case BCHASE: rd[nr++] = q & 15; break;
    case BFOLD: case BSH: case BLPG: case BSEL: case BQGATE: rd[nr++] = q & 15; break;
    case DLOOP: case BCOMB: rd[nr++] = (q >> 4) & 15; break;
    default: break;
    }
    if (o.d == K_B && !o.scalar) wr[nw++] = in.d;
}

// the vector instructions' lanes, counted as they run: each register's from the instruction that last wrote it (one
// never written is refused). Their price: each lane's, a stage's for a bank; -1 (and p.error) if refused
int vecLanes(const Prog& p, std::vector<uint8_t>& lanes) {
    lanes.assign(p.code.size(), 0);
    int vl[NVEC] = {}, cost = 0;
    const int nk = nkOf(p.version);
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins& in = p.code[i];
        if (in.op < VBANK || in.op > VLANE) continue;
        const std::string at = "STEP " + std::to_string(i + 1) + ": ";
        auto bad = [&](const char* e) { const_cast<Prog&>(p).error = at + e; return -1; };
        int n = 0;
        if (in.op == VBANK) {
            n = int(in.imm) & 63;
            if (n < 1 || n > NLANE) return bad("A BANK HAS 1 TO 32 BANDS");
            cost += OPS[VBANK].cost * n * (in.imm >= 64 ? 2 : 1);
            vl[in.d] = n;
        } else {
            n = vl[in.a];
            if (n == 0) return bad("A VECTOR NOT YET WRITTEN");
            if (in.op == VMUL && vl[in.b] != n) return bad("VECTORS OF DIFFERENT LANES");
            if (in.op == VROT && in.d == in.a) return bad("A VECTOR TURNED INTO ITSELF");
            if (in.op == VMIX && in.imm != 0 && (in.d + 1 >= NBUF || in.b + n > nk)) return bad("AN OPERAND OUT OF RANGE");
            if (in.op == VLANE && int(in.imm) >= n) return bad("NO SUCH LANE");
            cost += in.op == VLANE ? 0 : OPS[in.op].cost * n * (in.op == VMIX && in.imm != 0 ? 2 : 1);
            if (OPS[in.op].d == K_V) vl[in.d] = n;
        }
        lanes[i] = uint8_t(n);
    }
    return cost;
}
int vecState(const Ins& in, int n) {
    switch (in.op) {
    case VBANK: return 4 + 3 * n + 2 * n * (in.imm >= 64 ? 2 : 1); // its design's (low, high, Q, rate), each lane's, each stage's memory
    case VENV: return n;
    case VMIX: return in.imm != 0 ? 2 * n : 0; // each lane's last gains
    default: return 0;
    }
}

const OpInfo& info(int op) { return OPS[op >= 0 && op < OP_COUNT ? op : 0]; }
int opIndex(const std::string& name) {
    for (int i = 0; i < OP_COUNT; ++i) if (name == OPS[i].name) return i;
    return -1;
}

// While a knob moves, how many samples a program runs between two readings of its knobs. A line read at a place the knobs
// set is read a sample at a time, so the place slides. A register that goes on from its last chunk's by a step a chunk (a scalar
// read before it is written; the last sample of a block, KLAST, is no step) would go faster in short ones: such a program keeps
// the chunk it was written for
static int turnOf(const Prog& p) {
    bool lines = false, counts = false, region = false;
    bool set[256] = {}, asked[256] = {};
    for (const Ins& in : p.code) {
        if (in.op == NATIVE || isFrameOp(in.op)) return PIECE; // (blocks of their own inside)
        lines = lines || in.op == DTAP || in.op == DCUBIC || in.op == DLOOP || in.op == BCOMB || in.op == BRING;
        if (in.op == SAMPLE || in.op == END) region = in.op == SAMPLE;
        const OpInfo& o = OPS[in.op];
        if (region || !o.scalar) continue; // (in a region everything goes by the sample already)
        if (in.op == KLAST) { set[in.d] = true; continue; }
        if (o.a == K_K && !set[in.a]) asked[in.a] = true;
        if (o.b == K_K && !set[in.b]) asked[in.b] = true;
        if (o.d == K_KW) { counts = counts || asked[in.d]; set[in.d] = true; }
    }
    return counts ? CHUNK : lines ? 1 : PIECE;
}

bool verify(Prog& p, int capacity) {
    p.ok = false;
    p.cost = 0;
    auto fail = [&](const std::string& e) { p.error = e; return false; };
    if (p.version < 1 || p.version > VERSION) return fail("MICROCODE VERSION " + std::to_string(p.version) + " NOT KNOWN");
    if (p.automation && p.automation != Prog::STEP && p.automation != 16 && p.automation != 32) return fail("AUTOMATION NEEDS STEP, 16 OR 32");
    if (p.code.size() > size_t(maxCodeOf(p.version))) return fail("TOO LONG");
    if (p.lines.size() > size_t(nlineOf(p.version))) return fail("TOO MANY LINES");
    double secs = 0;
    for (double s : p.lines) {
        if (!std::isfinite(s) || s <= 0) return fail("A LINE'S LENGTH");
        secs += s;
    }
    if (secs > lineSecsOf(p.version)) return fail("TOO MUCH LINE MEMORY");
    for (double v : p.init) if (!std::isfinite(v)) return fail("AN INITIAL VALUE");
    for (const Prog::Timed& t : p.timed)
        if (t.at >= int(p.code.size()) || t.at < -nkOf(p.version) || (t.at < 0 && isInput(-1 - t.at)) || t.kind < Prog::T_STEP || t.kind > Prog::T_LAG || (t.kind == Prog::T_LAG && !(t.log <= 0 && std::isfinite(t.log)))) return fail("A TIME'S PLACE");
    if (p.natives.size() > size_t(NNAT)) return fail("TOO MANY NATIVE BLOCKS");
    for (const std::string& nm : p.natives) if (nativeCost(nm) < 0) return fail("NO SUCH NATIVE BLOCK: " + nm);
    if (p.tables.size() > size_t(NTAB)) return fail("TOO MANY TABLES");
    size_t points = 0;
    for (const Prog::Table& t : p.tables) {
        const size_t n = t.data ? t.data->size() : 0;
        if (t.frames < 1 || n < size_t(2 * t.frames) || n % size_t(t.frames)) return fail("A TABLE'S SIZE");
        for (float v : *t.data) if (!std::isfinite(v)) return fail("A TABLE'S VALUE");
        points += n;
    }
    if (points > size_t(TAB_POINTS)) return fail("TOO MUCH TABLE MEMORY");
    { const std::string e = verifyFrames(p); if (!e.empty()) return fail(e); } // (49.6: its spectra and impulses)
    { // (spec 69) its declared delay: a knob it has, 0 to LATE_MS ms
        const Prog::Late& L = p.late;
        if (L.bad || L.k < -1 || L.k >= (p.version >= 4 ? NKNOB : 4) || !std::isfinite(L.lo) || !std::isfinite(L.hi) || L.lo < 0 || L.hi < 0 || L.lo > LATE_MS || L.hi > LATE_MS)
            return fail("A LATENCY OF 0 TO 50 MS ON A KNOB");
        if (L.samples < 0 || L.samples > LATE_SAMPLES) return fail("A LATENCY OF 0 TO 256 SAMPLES"); // (74.1)
    }
    int block = 0, scalar = 0, rings = 0, curves = 0, ladders = 0, vcos = 0;
    int rate = -1; // (between BUP and BDOWN: its rate, each block instruction priced by it; -1 outside)
    int region = -1, nreg = 0; // (version 4: the SAMPLE region it is in, -1 none; how many so far)
    int lineAt[NLINE]; // (each line: -2 not used yet, -1 used outside a region, else the region using it)
    for (int& x : lineAt) x = -2;
    p.region = false;
    p.rate = false;
    const int nk = nkOf(p.version); // (version 1: K0..K63)
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins& in = p.code[i];
        const std::string at = "STEP " + std::to_string(i + 1) + ": ";
        if (in.op >= OP_COUNT) return fail(at + "NO SUCH INSTRUCTION");
        const OpInfo& o = OPS[in.op];
        const uint8_t v[3] = { in.d, in.a, in.b };
        const Kind k[3] = { o.d, o.a, o.b };
        for (int q = 0; q < 3; ++q) {
            const int x = v[q];
            bool okq = true;
            switch (k[q]) {
            case K_NONE: okq = x == 0; break;
            case K_B: okq = x < NBUF; break;
            case K_K: okq = x < nk; break;
            case K_KW: okq = !isInput(x) && x < nk; break;
            case K_Q: okq = x < NBQ; break;
            case K_L: okq = x < int(p.lines.size()); break;
            case K_CH: okq = x < 2; break;
            case K_V: okq = x < NVEC; break;
            case K_F: okq = x < int(p.frames.size()); break;
            }
            if (!okq) return fail(at + "AN OPERAND OUT OF RANGE");
        }
        if (!std::isfinite(in.imm)) return fail(at + "A CONSTANT");
        if ((in.op == QLP || in.op == QHP || in.op == QAP || in.op == QBP) && !(in.imm >= 0.1 && in.imm <= 40)) return fail(at + "A Q OUT OF RANGE");
        if (in.op == BQ && !(in.imm == 0 || in.imm == 1)) return fail(at + "A CHANNEL IS 0 OR 1");
        if (in.f > 1) return fail(at + "A FLAG");
        if (o.since > p.version) return fail(at + "AN INSTRUCTION OF A LATER MICROCODE");
        if (o.immMax > 0 && !(in.imm >= 0 && in.imm <= double(o.immMax) && in.imm == std::floor(in.imm))) return fail(at + "A CONSTANT OUT OF RANGE");
        if (o.span > 0 && in.b + spanOf(in) > nk) return fail(at + "AN OPERAND OUT OF RANGE");
        if (in.op == BPICK && in.imm > 49) return fail(at + "A CONSTANT OUT OF RANGE");
        const bool inside = rate >= 0;
        if (in.op == SAMPLE) { // (spec 74: inside an UP, a sample of its rate at a time)
            if (region >= 0) return fail(at + "A SAMPLE REGION INSIDE A SAMPLE REGION");
            region = nreg++; p.region = true; block += rateInside(rate, o.cost); continue;
        }
        if (in.op == END) { if (region < 0) return fail(at + "AN END WITHOUT A SAMPLE"); region = -1; continue; }
        if (region >= 0) { // (what a sample at a time cannot do)
            if (in.op == NATIVE) return fail(at + "A NATIVE BLOCK IN A SAMPLE REGION");
            if (in.op == BUP || in.op == BDOWN) return fail(at + "AN UP OR DOWN IN A SAMPLE REGION");
            if (in.op == BSLIDE) return fail(at + "A CONTROL RAMP IN A SAMPLE REGION");
            if (in.op == BSIDE || in.op == BCLOCK || in.op == BRECV || in.op == BSEND) return fail(at + "THE KEY OR THE CLOCK IN A SAMPLE REGION");
            if (o.d == K_V || o.a == K_V || o.b == K_V) return fail(at + "A VECTOR IN A SAMPLE REGION");
            if (isFrameOp(in.op)) return fail(at + "A SPECTRUM IN A SAMPLE REGION");
        }
        { // (a line used inside a region is that region's alone)
            const int ln = (in.op == DTAP || in.op == DCUBIC) ? in.b : in.op == DWRITE ? in.d : (in.op == DLOOP || in.op == BCOMB) ? (int(in.imm) & 3) : -1;
            if (ln >= 0 && ln < NLINE) {
                if (lineAt[ln] != -2 && lineAt[ln] != region) return fail(at + "A LINE IN AND OUT OF A SAMPLE REGION");
                lineAt[ln] = region;
            }
        }
        if (in.op == NATIVE) {
            if (inside) return fail(at + "A NATIVE BLOCK BETWEEN UP AND DOWN");
            if (in.d + 1 >= NBUF || in.a + 1 >= NBUF || in.b + 3 >= nk) return fail(at + "AN OPERAND OUT OF RANGE");
            if (!(in.imm >= 0 && in.imm < double(p.natives.size()) && in.imm == std::floor(in.imm))) return fail(at + "NO SUCH NATIVE BLOCK");
            if (in.f) return fail(at + "A FLAG");
            block += nativeCost(p.natives[size_t(in.imm)]);
            continue;
        }
        const int iq = int(in.imm);
        if ((in.op == DLOOP || in.op == BCOMB) && (iq & 3) >= int(p.lines.size())) return fail(at + "A LINE IT DID NOT ASK FOR");
        if (in.op == BCOMB && (iq >> 8) > 2) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BSVF && ((iq >> 8) & 7) > 4) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BCHASE && (iq >> 4) > 2) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BRING && ++rings > NRING) return fail(at + "TWO SHORT LINES AT MOST");
        if (in.op == BCLEAN && ++curves > NCLEAN) return fail(at + std::to_string(NCLEAN) + " HARD CURVES AT MOST");
        if ((in.op == BLADDER || in.op == BPOLES) && ++ladders > NCLEAN) return fail(at + std::to_string(NCLEAN) + " LADDERS AT MOST");
        if (in.op == BVCO && ++vcos > NCLEAN) return fail(at + std::to_string(NCLEAN) + " OSCILLATORS AT MOST");
        if (in.op == TREAD && ((iq & 3) >= int(p.tables.size()) || (iq >> 4) > 2)) return fail(at + ((iq >> 4) > 2 ? "A CONSTANT OUT OF RANGE" : "A TABLE IT DID NOT ASK FOR"));
        if (in.op == BUP) {
            // (74.1: UPs side by side at one rate, a signal each; the instructions they are for come after the last)
            if (inside && !(p.code[i - 1].op == BUP && iq == rate)) return fail(at + "AN UP INSIDE AN UP");
            if (iq > 0 && p.version < 4) return fail(at + "A RATE OF A LATER MICROCODE");
            rate = iq; p.rate = p.rate || iq > 0; block += ratePrice(iq); continue;
        }
        if (in.op == BDOWN) {
            const bool beside = !inside && i > 0 && p.code[i - 1].op == BDOWN; // (74.1: DOWNs side by side)
            if (!inside && !beside) return fail(at + "A DOWN WITHOUT AN UP");
            if (iq != (beside ? int(p.code[i - 1].imm) : rate)) return fail(at + "A DOWN AT ANOTHER RATE THAN ITS UP");
            rate = -1; block += ratePrice(iq); continue;
        }
        if (inside && (in.op == DTAP || in.op == DCUBIC || in.op == DWRITE || in.op == DLOOP || in.op == BCOMB)) return fail(at + "A LINE BETWEEN UP AND DOWN");
        // (the KEY and the clock run at the song's rate, a sample of theirs a sample; a vector's lanes are priced once)
        if (inside && in.op == BSLIDE) return fail(at + "A CONTROL RAMP BETWEEN UP AND DOWN");
        if (inside && (in.op == BSIDE || in.op == BCLOCK || in.op == BRECV || in.op == BSEND)) return fail(at + "THE KEY OR THE CLOCK BETWEEN UP AND DOWN");
        if (inside && (o.d == K_V || o.a == K_V)) return fail(at + "A VECTOR BETWEEN UP AND DOWN");
        if (o.d == K_V && in.f) return fail(at + "A FLAG");
        if (isFrameOp(in.op)) { // (49.6: priced by its spectrum's size, or its impulse's length; at the song's rate)
            if (inside) return fail(at + "A SPECTRUM BETWEEN UP AND DOWN");
            std::string e;
            const int c = frameCost(p, i, e);
            if (c < 0) return fail(at + e);
            block += c;
            continue;
        }
        if (in.op >= VBANK && in.op <= VLANE && in.op != VLANE) continue; // (priced by its lanes, below)
        if (region >= 0) { block += rateInside(rate, o.cost + REGION_STEP); continue; } // (a sample at a time: each sample, a scalar too)
        (o.scalar ? scalar : block) += o.scalar ? o.cost : rateInside(rate, o.cost);
    }
    if (rate >= 0) return fail("AN UP WITHOUT A DOWN");
    if (region >= 0) return fail("A SAMPLE WITHOUT AN END");
    block += linePrice(secs); // (version 4: more than LINE_FREE seconds of lines, priced by their size)
    std::vector<uint8_t> lanes;
    const int vc = vecLanes(p, lanes);
    if (vc < 0) return fail(p.error);
    block += vc;
    p.vec = false;
    for (uint8_t n : lanes) p.vec = p.vec || n > 0;
    if (p.automation > 0) scalar *= CHUNK / p.automation;
    p.cost = block + (scalar + SCALAR_PER_CYCLE - 1) / SCALAR_PER_CYCLE;
    if (p.cost > capacity) return fail("OVER BUDGET: " + std::to_string(p.cost) + " CYCLES");
    uint64_t h = 1469598103934665603ull;
    h = fnv(h, &p.version, sizeof p.version);
    if (p.automation) h = fnv(h, &p.automation, sizeof p.automation);
    for (const Ins& in : p.code) { const uint8_t b5[5] = { in.op, in.d, in.a, in.b, in.f }; h = fnv(h, b5, 5); h = fnv(h, &in.imm, sizeof in.imm); }
    for (double s : p.lines) h = fnv(h, &s, sizeof s);
    h = fnv(h, p.init, sizeof p.init);
    for (const Prog::Timed& t : p.timed) { const int q[2] = { t.at, t.kind }; h = fnv(h, q, sizeof q); } // (none: the hash as before)
    for (const std::string& nm : p.natives) { h = fnv(h, nm.data(), nm.size()); h = fnv(h, "", 1); }
    for (const Prog::Table& t : p.tables) { h = fnv(h, &t.frames, sizeof t.frames); h = fnv(h, t.data->data(), t.data->size() * sizeof(float)); }
    h = frameHash(p, h);
    if (p.late.k >= 0 || p.late.lo > 0) { h = fnv(h, &p.late.k, sizeof p.late.k); h = fnv(h, &p.late.lo, sizeof p.late.lo); h = fnv(h, &p.late.hi, sizeof p.late.hi); } // (none: the hash as before)
    if (p.late.samples > 0) h = fnv(h, &p.late.samples, sizeof p.late.samples);
    p.aux = 0;
    for (const Ins& in : p.code) if (in.op == BSEND && in.imm >= 8) p.aux |= 1u << (int(in.imm) - 8);
    p.hash = h;
    p.latency = frameLatency(p);
    if (p.tapGainK >= nk) p.tapGainK = -1;
    if (p.tapGainB >= NBUF) p.tapGainB = -1;
    if (p.tapHitK >= nk) p.tapHitK = -1;
    if (p.tapHitB >= NBUF) p.tapHitB = -1;
    if (p.tapGainK >= 0 || p.tapGainB >= 0 || p.tapHitK >= 0 || p.tapHitB >= 0) {
        const int bindings[] = { p.tapGainK, p.tapGainB, p.tapHitK, p.tapHitB };
        p.hash = fnv(p.hash, bindings, sizeof bindings);
    }
    p.turn = turnOf(p);
    p.error.clear();
    p.ok = true;
    return true;
}

// the knobs that are lists or switches, by what the program's own text says of each (ui/spl: "switch MONO ...",
// "control SHAPE "Shape" choice ..."; one from end to end is linear, exp or powers): a bit each
static unsigned steppedKnobs(const Json& j) {
    const Json& names = j["knobs"];
    if (!j["spl"].isString() || !names.isArray()) return 0;
    const std::string& text = j["spl"].str();
    unsigned bits = 0;
    for (size_t at = 0; at < text.size();) {
        const size_t end = std::min(text.find('\n', at), text.size());
        const size_t from = text.find_first_not_of(" \t", at);
        const std::string line = from < end ? text.substr(from, end - from) : std::string();
        at = end + 1;
        const bool sw = line.rfind("switch ", 0) == 0;
        if (!sw && line.rfind("control ", 0) != 0) continue;
        const size_t a = sw ? 7 : 8, b = std::min(line.find(' ', a), line.size());
        const std::string name = line.substr(a, b - a);
        const size_t q1 = line.find('"', b), q2 = q1 == std::string::npos ? q1 : line.find('"', q1 + 1);
        const std::string kind = q2 == std::string::npos ? std::string() : line.substr(std::min(q2 + 2, line.size()));
        if (!sw && (kind.rfind("linear", 0) == 0 || kind.rfind("exp", 0) == 0 || kind.rfind("powers", 0) == 0)) continue;
        for (size_t q = 0; q < std::min(names.size(), size_t(NKNOB)); ++q) if (names[q].str("") == name) bits |= 1u << q;
    }
    return bits;
}

Prog fromJson(const Json& j) {
    Prog p;
    p.version = j["mc"].integer(VERSION);
    if (j.has("automation")) {
        const double step = j["automation"].num();
        p.automation = j["automation"].str("") == "step" ? Prog::STEP : step == 16 ? 16 : step == 32 ? 32 : -2;
    }
    p.name = j["name"].str("USER");
    if (p.name.size() > 24) p.name.resize(24);
    p.wide = j["wide"].integer(0) != 0;
    p.steps = steppedKnobs(j);
    const Json& ls = j["lines"];
    if (ls.isArray()) {
        if (ls.items().size() > size_t(NLINE)) { p.error = "TOO MANY LINES"; return p; }
        for (const Json& l : ls.items()) p.lines.push_back(l.num(0));
    }
    const Json& nat = j["natives"];
    if (nat.isArray()) {
        if (nat.items().size() > size_t(NNAT)) { p.error = "TOO MANY NATIVE BLOCKS"; return p; }
        for (const Json& x : nat.items()) p.natives.push_back(x.str(""));
    }
    const Json& tabs = j["tables"];
    if (tabs.isArray()) {
        if (tabs.items().size() > size_t(NTAB)) { p.error = "TOO MANY TABLES"; return p; }
        for (const Json& t : tabs.items()) { // [points...] or { frames, data: [points...] }
            const Json& pts = t.isArray() ? t : t["data"];
            Prog::Table tb;
            tb.frames = t.isArray() ? 1 : t["frames"].integer(1);
            auto v = std::make_shared<std::vector<float>>();
            if (pts.isArray()) {
                if (pts.items().size() > size_t(TAB_POINTS)) { p.error = "TOO MUCH TABLE MEMORY"; return p; }
                v->reserve(pts.items().size());
                for (const Json& x : pts.items()) v->push_back(float(x.num(0)));
            }
            tb.data = v;
            p.tables.push_back(tb);
        }
    }
    framesFromJson(p, j); // (49.6)
    const Json& late = j["late"]; // (spec 69) ms, or { k, lo, hi }; (74.1) or { samples }, alone or with them
    if (late.isNumber()) p.late.lo = p.late.hi = late.num(0);
    else if (late.isObject()) {
        if (late.has("samples")) { const double n = late["samples"].num(-1); p.late.samples = n >= 0 && n <= LATE_SAMPLES && n == std::floor(n) ? int(n) : -1; }
        if (late.has("k") || !late.has("samples")) { const double k = late["k"].num(-2); p.late.k = k >= 0 && k < NKNOB && k == std::floor(k) ? int(k) : -2; p.late.lo = late["lo"].num(-1); p.late.hi = late["hi"].num(-1); }
    } else if (!late.isNull()) p.late.bad = true;
    const Json& init = j["init"];
    if (init.isArray()) for (size_t i = 0; i < std::min(init.items().size(), size_t(NK)); ++i) p.init[i] = init[i].num(0);
    const Json& code = j["code"];
    if (code.isArray()) {
        if (code.items().size() > size_t(MAXCODE)) { p.error = "TOO LONG"; return p; }
        for (const Json& c : code.items()) {
            Ins in;
            const int op = c[size_t(0)].isString() ? opIndex(c[size_t(0)].str()) : c[size_t(0)].integer(-1);
            if (op < 0 || op >= OP_COUNT) { p.error = "NO SUCH INSTRUCTION"; return p; }
            in.op = uint8_t(op);
            auto operand = [&](size_t q) { const double x = c[q].num(0); return uint8_t(x >= 0 && x <= 255 ? int(x) : 255); };
            in.d = operand(1); in.a = operand(2); in.b = operand(3);
            in.imm = c[size_t(4)].num(0);
            in.f = c[size_t(5)].integer(0) ? 1 : 0;
            p.code.push_back(in);
        }
    }
    const Json& timed = j["timed"]; // what of it is a time: [place, kind, log]
    if (timed.isArray()) {
        if (timed.items().size() > size_t(MAXTIMED)) { p.error = "A TIME'S PLACE"; return p; }
        for (const Json& t : timed.items()) {
            Prog::Timed q; q.at = t[size_t(0)].integer(NK + MAXCODE); q.kind = t[size_t(1)].integer(0); q.log = t[size_t(2)].num(1);
            if (q.at >= 0 ? size_t(q.at) < p.code.size() : q.at >= -NK) q.v = q.at < 0 ? p.init[-1 - q.at] : p.code[size_t(q.at)].imm;
            p.timed.push_back(q);
        }
    }
    const Json& liveJ = j["live"];
    if (liveJ.isObject()) {
        p.tapGainK = liveJ["gainK"].integer(-1);
        p.tapGainB = liveJ["gainB"].integer(-1);
        p.tapHitK = liveJ["hitK"].integer(-1);
        p.tapHitB = liveJ["hitB"].integer(-1);
    }
    verify(p);
    return p;
}

// (a machine asleep: see letRest)
struct Machine::Nap {
    Rest plan;
    struct Lists {
        std::vector<Dec> dec; std::vector<double> opCache; std::vector<Region> regs;
        int ncold = 0, nsuper = 0, nsampleHoist = 0, nkw = 0; uint16_t coldUsedMask = 0, qused = 0;
        uint8_t kw[NK] = {}; bool coldK[NK] = {};
    } other;
    bool decoding = false, down = false, still = false;
    int quiet = 0, look = 0;                  // samples of silence in; until its memory is looked at
    size_t run[NLINE] = {}, at[NLINE] = {};   // how much of a line in a row was written silent, and where that got to
    // as it stood when it last ran asleep: its registers, its filters, the vectors' memory, and all it is told
    double k[NK] = {}, s[NBUF] = {};
    Biquad q[NBQ];
    std::vector<double> v;
    // (one that settles) as it stood when last looked at, with k, s, q and v above; what each line is full of; the loudest since
    std::vector<double> b, rmem; std::vector<float> ring; std::vector<Near> clean; std::vector<Twice> ends;
    float full[NLINE] = {}, loud = 0; bool seen = false, probe = false;
    struct Told { float p[NKNOB]; double bpm, pos, inc, gate, vel; int note, mask, key; bool running, side; } told {};
};
Machine::Machine() = default;
Machine::~Machine() = default;

// a time of a program, written in samples at 48 kHz, as it is at another rate: S 48000 over that (the core's atRate, to the bit)
static double timeAt(const Prog::Timed& t, double s) {
    return s == 1 ? t.v : t.kind == Prog::T_STEP ? t.v * s : t.kind == Prog::T_STEP2 ? t.v * s * s : t.kind == Prog::T_SPAN ? t.v / s : 1 - pow2(t.log * s);
}
void inTime(Prog& p, double hz) {
    for (const Prog::Timed& t : p.timed) (t.at < 0 ? p.init[-1 - t.at] : p.code[size_t(t.at)].imm) = timeAt(t, 48000 / hz);
}

bool Machine::load(const Prog& p, double rate, double hz) {
    nap.reset();
    pr = p;
    hertz = hz; ownRate = hz == rate;
    live = false;
    if (!pr.ok) { pr.code.clear(); pr.lines.clear(); pr.natives.clear(); }
    dec.reserve(pr.code.size());
    prepare(rate); // (decoded and reset there)
    return pr.ok;
}

void Machine::prepare(double rate) {
    srate = rate;
    if (ownRate) hertz = rate; // (a track's program: at another rate its times are other numbers)
    if (pr.ok) inTime(pr, hertz);
    // (a line at least a chunk long: a tap reads up to a chunk past where the line was written, and wraps once)
    for (int i = 0; i < NLINE; ++i) L[i].buf.assign(i < int(pr.lines.size()) ? std::max(size_t(pr.lines[size_t(i)] * srate), size_t(CHUNK)) + 4 : 0, 0.f);
    for (int i = 0; i < NNAT; ++i) N[i] = i < int(pr.natives.size()) ? makeNative(pr.natives[size_t(i)], srate) : nullptr;
    vn.clear(); vat.clear(); vst.clear(); V.clear();
    if (pr.ok && pr.vec) { // (49.4) the vector registers and each vector instruction's memory
        vecLanes(pr, vn);
        vat.assign(pr.code.size(), 0);
        size_t w = 0;
        for (size_t i = 0; i < pr.code.size(); ++i) { vat[i] = uint32_t(w); w += size_t(vecState(pr.code[i], vn[i])); }
        vst.assign(w, 0.0);
        V.assign(size_t(NVEC * NLANE * CHUNK), 0.0);
    }
    rat.clear(); rmem.clear();
    if (pr.ok && pr.rate) { // (spec 74) each BUP and BDOWN at a rate but x2: its half-bands' memory
        rat.assign(pr.code.size(), 0);
        size_t w = 0;
        for (size_t i = 0; i < pr.code.size(); ++i) if ((pr.code[i].op == BUP || pr.code[i].op == BDOWN) && pr.code[i].imm > 0) { rat[i] = uint32_t(w); w += RMEM; }
        rmem.assign(w, 0.0);
    }
    { bool any = false; for (const Ins& in : pr.code) any = any || in.op == BRING; ring.assign(any ? size_t(ringAtRate(hertz)) : 0, 0.f); }
    { size_t n = 0, l = 0, v = 0; for (const Ins& in : pr.code) { n += in.op == BCLEAN; l += in.op == BLADDER || in.op == BPOLES; v += in.op == BVCO; } clean.assign(n, Near()); ends.assign(l, Twice()); edges.assign(v, Corner()); }
    fm = makeFrames(pr, srate); // (49.6) its spectra and convolutions
    if (nap) nap->down = false;
    decode(); // (the native blocks remade, the vectors' memory: their places)
    if (nap) decodeRest();
    reset();
}

void Machine::reset() {
    if (nap) { if (nap->down) swapLists(); nap->quiet = 0; nap->still = false; }
    glideEnd();
    for (Osc& o : osc) o.met = false;
    std::memset(B, 0, sizeof B);
    std::memset(S, 0, sizeof S);
    std::fill(auxOut + 8, auxOut + 16, 0.f);
    std::memcpy(K, pr.init, sizeof K);
    for (auto& q : Q) { q = Biquad(); }
    for (auto& l : L) { std::fill(l.buf.begin(), l.buf.end(), 0.f); l.w = 0; }
    if (nring > 0) std::fill(ring.begin(), ring.end(), 0.f);
    for (uint32_t& w : ringAt) w = 0;
    for (Near& c : clean) c.reset();
    for (Twice& e : ends) e.reset();
    for (Corner& e : edges) e = Corner();
    for (auto& x : N) if (x) x->reset();
    std::fill(vst.begin(), vst.end(), 0.0);
    std::fill(V.begin(), V.end(), 0.0);
    std::fill(rmem.begin(), rmem.end(), 0.0);
    tick = 0; mlo = 0;
    if (fm) resetFrames(*fm);
    for (Dec& x : dec) if (x.ci != NO_CACHE) opCache[x.ci] = std::numeric_limits<double>::quiet_NaN(); // (nothing worked out yet)
    fresh = true;
    since = 0;
    tapHitPrev = 0.f;
}

namespace {
// the same registers, whatever its number (an immediate may name some)
bool sameReach(const Ins& x, const Ins& y) {
    int r[2][16], w[2][16], nr[2], nw[2];
    blockAccess(x, r[0], nr[0], w[0], nw[0]);
    blockAccess(y, r[1], nr[1], w[1], nw[1]);
    return spanOf(x) == spanOf(y) && nr[0] == nr[1] && nw[0] == nw[1] && std::equal(r[0], r[0] + nr[0], r[1]) && std::equal(w[0], w[0] + nw[0], w[1]);
}
}

uint64_t shapeOf(const Prog& p) {
    uint64_t h = 1469598103934665603ull;
    for (const Ins& in : p.code) {
        const uint8_t q[5] = { in.op, in.d, in.a, in.b, in.f }; h = fnv(h, q, sizeof q);
        int rd[16], wr[16], nr = 0, nw = 0; blockAccess(in, rd, nr, wr, nw);
        const int span = spanOf(in); h = fnv(h, &span, sizeof span); h = fnv(h, rd, sizeof(int) * size_t(nr));
        if (in.op == BRECV || in.op == BSEND) h = fnv(h, &in.imm, sizeof in.imm);
    }
    for (const Prog::Table& t : p.tables) h = fnv(h, t.data->data(), t.data->size() * sizeof(float));
    return h;
}

bool Machine::retune(const Prog& p) {
    if (!live || !pr.ok || p.hash == pr.hash) return live && pr.ok;
    if (p.hash == refused) return false;
    refused = p.hash;
    if (!liveOk(p) || p.rate || pr.rate || p.code.size() != pr.code.size() || p.tables.size() != pr.tables.size()) return false;
    // (its numbers as they are at this rate)
    double init[NK], imm[MAXLIVE];
    std::memcpy(init, p.init, sizeof init);
    for (size_t i = 0; i < p.code.size(); ++i) imm[i] = p.code[i].imm;
    for (const Prog::Timed& t : p.timed) (t.at < 0 ? init[-1 - t.at] : imm[t.at]) = timeAt(t, 48000 / hertz);
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins &x = pr.code[i], &y = p.code[i];
        if (x.op != y.op || x.d != y.d || x.a != y.a || x.b != y.b || x.f != y.f) return false;
        // (an immediate that names registers, as a block's second operand: the same, or it is another patch)
        if (x.imm != y.imm && !sameReach(x, y)) return false;
    }
    for (size_t i = 0; i < p.tables.size(); ++i) if (pr.tables[i].data != p.tables[i].data && *pr.tables[i].data != *p.tables[i].data) return false;
    // What a knob moves goes there over GLIDE seconds, as long as the page takes to say the next place it is at, so a
    // turned knob is one movement and not a stair. A switch, a count and a place in a list (small whole numbers, and what
    // a sequencer reads as its switches) are there at once, and so is what the program itself writes
    bool jump[NK] = {};
    for (int j = 0; j < nkw; ++j) jump[kw[j]] = true;
    for (const Ins& in : p.code) if (in.op == BPICK || in.op == BSTEP) for (int q = 0, n = spanOf(in); q < std::max(1, n) && in.b + q < NK; ++q) if (p.init[in.b + q] == std::floor(p.init[in.b + q])) jump[in.b + q] = true;
    const auto whole = [](double v) { return v == std::floor(v) && std::fabs(v) <= 16; };
    bool again = false;
    int n = 0;
    for (size_t i = 0; i < p.code.size(); ++i) {
        const double from = pr.code[i].imm, to = imm[i];
        if (from == to) continue;
        if (OPS[p.code[i].op].immMax > 0 || p.code[i].op == KNOTE) { pr.code[i].imm = to; again = true; continue; }
        if (n >= GLIDES) { pr.code[i].imm = to; again = true; continue; }
        gl[n++] = { int(i), from, to, whole(from) && whole(to) };
    }
    for (int r = 0; r < NK; ++r) {
        if (pr.init[r] == init[r]) continue;
        pr.init[r] = init[r];
        if (n >= GLIDES) { if (!isInput(r) && r >= KIN) K[r] = init[r]; continue; }
        if (!isInput(r) && r >= KIN) gl[n++] = { -1 - r, K[r], init[r], jump[r] || (whole(K[r]) && whole(init[r])) };
    }
    // (a register still on its way from the last turn, whose knob rests now: on to where it was going)
    for (int j = 0; j < glides; ++j) {
        const Glide& o = old[j];
        bool met = false; for (int q = 0; q < n && !met; ++q) met = gl[q].at == o.at;
        if (!met && o.at < 0 && n < int(std::size(gl)) && pr.init[-1 - o.at] == o.to) gl[n++] = { o.at, K[-1 - o.at], o.to, false };
    }
    if (p.timed.size() <= pr.timed.capacity()) pr.timed.assign(p.timed.begin(), p.timed.end());
    pr.hash = p.hash; pr.cost = p.cost;
    if (again) decode();
    std::copy(gl, gl + n, old);
    glides = n; gone = 0; wait = 0;
    glideStep();
    return true;
}

// (JUICE) an oscillator that is heard runs free: from wherever it was when the key went down, a few cents its own way and
// wandering a few more. One slower than can be heard keeps time, and so does one told to (bit 2 of its wave: a counter). HZ its pitch at PIT 0; what its pace is times
double Machine::wander(Osc& o, int which, double hz, double pit, double& ph) {
    const auto next = [&] { o.s = o.s * 1664525u + 1013904223u; return double(o.s >> 8) / double(1 << 23) - 1; };
    if (o.met && --o.left > 0) return o.pace;
    const bool heard = std::fabs(hz * pow2(pit)) > 25;
    if (!o.met) {
        o.met = true; o.s = ((salt + 1) * 2654435761u) ^ ((uint32_t(which) + 1) * 2246822519u); next();
        o.off = next(); o.y = next(); o.aim = next(); o.turn = 0;
        const double at = 0.5 + 0.5 * next(); if (heard && at < 1) ph = at;
    }
    if (--o.turn <= 0) { o.aim = next(); o.turn = int(0.5 * hertz / 64); }
    o.y += (o.aim - o.y) * (2.5 * 64 / hertz);
    o.left = 64; // (samples)
    return o.pace = heard ? 1 + juice * (0.0045 * o.off + 0.0030 * o.y) : 1; // (eight cents and five, at the most)
}

// the next step of what is on its way, every GLIDE_EVERY samples
void Machine::glideStep() {
    if (++gone > GLIDE_STEPS) gone = GLIDE_STEPS;
    const double t = double(gone) / GLIDE_STEPS;
    for (int j = 0; j < glides; ++j) {
        const Glide& g = gl[j];
        const double v = g.now || gone == GLIDE_STEPS ? g.to : g.from + (g.to - g.from) * t;
        if (g.at < 0) { K[-1 - g.at] = v; continue; }
        const Ins* in = &pr.code[size_t(g.at)];
        pr.code[size_t(g.at)].imm = v;
        if (in->op == BSET) cst[g.at] = v;
        for (Dec& x : dec) if (x.insIdx == uint16_t(g.at)) x.imm = v;
    }
    for (Dec& x : dec) if (x.ci != NO_CACHE) opCache[x.ci] = std::numeric_limits<double>::quiet_NaN();
    fresh = true;
    if (gone == GLIDE_STEPS) glides = 0;
}
// all of it where it was going (a note begins there)
void Machine::glideEnd() { if (glides > 0) { gone = GLIDE_STEPS; glideStep(); } }

// ---- decoding (docs/STELLATE88.md 49.5). Nothing allocated (bindLive decodes on the audio thread, into the room
// reserveLive made). What each instruction reads and writes of the scalar registers and the biquads' designs (a
// biquad's design is resource NK + q) decides what may be hoisted: a scalar instruction of the pure kinds whose result
// has no other writer and no reader before it, its operands inputs, constants or results hoisted before it. Run at the
// chunk's start, it gives every reader what it gave in its place; run only when what it follows has moved, the same.
namespace {
constexpr int NRES = NK + NBQ;
// an instruction's scalar reads and writes (resources), by its kinds and span; false when the op is not one this
// knows (an instruction added later: every register taken as read, so nothing it might read is hoisted past it)
// of a run of scalar registers from K b (OpInfo::span), how many it writes: its memory; the rest are its settings, read
int kept(int op) {
    switch (op) {
    case BVCO: case BLPG: case BFUNC: return 3;
    case BLADDER: case BPOLES: return 5;
    case BPHASER: return 13;
    case BRING: return 5;
    case BCHASE: return 6;
    case BFOLD: case BSLEW: return 1;
    case BSH: return 2;
    case BSTEP: return 6;
    case BSLOPE: return 4;
    case BRIDE: return 3;
    case BPICK: return 0;
    case BDRIFT: return 4;
    case DLOOP: case BCOMB: return 1;
    case BSVF: return 2;
    case BDIODE: return 5;
    case BUP: return 12;
    case BDOWN: return 13;
    case BENV: return 1;
    case BCLOCK: return 4;
    case VBANK: case VENV: return 0; // (their settings: their memory is their own, in vst)
    case FBAND: case FMORPH: return 0; // (49.6: their settings; a spectrum's memory is its own, in FrameMem)
    default: return 99;
    }
}
bool access(const Ins& in, int* rd, int& nr, int* wr, int& nw) {
    nr = nw = 0;
    const OpInfo& o = OPS[in.op];
    const uint8_t v[3] = { in.d, in.a, in.b };
    const Kind k[3] = { o.d, o.a, o.b };
    for (int q = 0; q < 3; ++q) {
        if (k[q] == K_K) rd[nr++] = v[q];
        else if (k[q] == K_KW) { if (!o.scalar || q > 0 || in.op == KIFNEG || in.op == KSEL) rd[nr++] = v[q]; wr[nw++] = v[q]; }
        else if (k[q] == K_Q && q == 0) wr[nw++] = NK + v[q];
        else if (k[q] == K_Q) rd[nr++] = NK + v[q];
    }
    if (o.span > 0) for (int j = 1, n = spanOf(in); j < n && in.b + j < NK; ++j) { rd[nr++] = in.b + j; if (j < kept(in.op)) wr[nw++] = in.b + j; }
    if (in.op == NATIVE) for (int j = 1; j < 4 && in.b + j < NK; ++j) rd[nr++] = in.b + j;
    if (in.op == VMIX && in.imm != 0) for (int j = 1; j < NLANE && in.b + j < NK; ++j) rd[nr++] = in.b + j; // (a pan a lane)
    return in.op < OP_COUNT; // (KNOWN: the ops this analysis knows)
}
// the scalar instructions that may be hoisted: a pure function of their operands (and, for a biquad's design, the rate)
bool pure(int op) {
    switch (op) {
    case KSET: case KMOV: case KADD: case KSUB: case KMUL: case KDIV: case KMIN: case KMAX: case KADDI: case KMULI:
    case KCMP: case KPOW: case KSIN: case KFLOOR: case KLEN: case KNOTE: case QLP: case QHP: case QAP: case KFN: case QBP: case QVAR: return true;
    default: return false;
    }
}
} // namespace
void scalarAccess(const Ins& in, int* rd, int& nr, int* wr, int& nw) { access(in, rd, nr, wr, nw); }

// (a filter is designed at the real rate's numbers, HERTZ, when its rate is a voice's: LIVE, or a print at 256 a cycle. A Hz there is a
// harmonic, and the design's floor of 10 Hz would be the tenth)
static double perNote(bool live, double sr, double hertz) { return live || sr < 8000 ? hertz / sr : 1; }

size_t Machine::decSize() { return sizeof(Dec); }

void Machine::decode() {
    const bool one = live;
    ++decoded;
    dec.clear();
    opCache.clear();
    ncold = 0; nsuper = 0; nsampleHoist = 0; nkw = 0; qused = 0; nring = 0;
    // (the program at rest, decoded beside the whole one: places counted, and rates taken, as in the whole)
    const Ins* const whole = nap && nap->decoding ? nap->plan.code.data() : pr.code.data();
    for (size_t i = 0; i < pr.code.size(); ++i) nring += whole[i].op == BRING;
    std::memset(coldK, 0, sizeof coldK);
    if (!pr.ok) return;
    const int n = int(pr.code.size());
    if (!one) {
        size_t ncache = 0;
        for (int i = 0; i < n; ++i) ncache += needsCache(pr.code[size_t(i)].op) ? 1u : 0u;
        opCache.reserve(ncache * CACHE_STRIDE);
    }
    // each resource: its writers (and whether all are of the pure kinds), its first and last writer, its first access
    int writers[NRES] = {}, firstW[NRES], lastW[NRES], firstAcc[NRES];
    bool allPure[NRES], firstIsWrite[NRES] = {}, cand[NRES];
    for (int r = 0; r < NRES; ++r) { firstW[r] = firstAcc[r] = MAXCODE; lastW[r] = -1; allPure[r] = true; }
    bool known = true;
    int rd[48], wr[24], nrd = 0, nwr = 0; // (VMIX panned reads a run of 32)
    for (int i = 0; i < n; ++i) {
        const Ins& in = pr.code[size_t(i)];
        known = access(in, rd, nrd, wr, nwr) && known;
        for (int j = 0; j < nrd; ++j) if (firstAcc[rd[j]] > i) firstAcc[rd[j]] = i; // (a read and a write in one: the read first)
        for (int j = 0; j < nwr; ++j) {
            const int r = wr[j];
            if (firstAcc[r] > i) { firstAcc[r] = i; firstIsWrite[r] = true; }
            ++writers[r]; firstW[r] = std::min(firstW[r], i); lastW[r] = i;
            if (!pure(in.op) || nwr != 1) allPure[r] = false;
        }
        if (OPS[in.op].b == K_Q) qused |= uint16_t(1u << in.b);
        if (OPS[in.op].d == K_Q) qused |= uint16_t(1u << in.d);
    }
    for (int r = KIN; r < NK; ++r) if ((writers[r] > 0 || !known) && !isInput(r)) kw[nkw++] = uint8_t(r);
    if (!known) qused = 0xFFFF;
    // a resource is hoisted with its writers when they are all pure, it is written before it is read, each writer's
    // operands are inputs, constants or hoisted resources written before it, and every reader not hoisted comes after
    // its last writer (it reads what the chunk's start worked out); settled by going round until nothing changes
    for (int r = 0; r < NRES; ++r) cand[r] = known && r >= KIN && writers[r] > 0 && allPure[r] && firstIsWrite[r];
    const auto dst = [&](const Ins& in) { return OPS[in.op].d == K_Q ? NK + in.d : int(in.d); };
    for (bool moved = true; moved;) {
        moved = false;
        for (int i = 0; i < n; ++i) {
            const Ins& in = pr.code[size_t(i)];
            access(in, rd, nrd, wr, nwr);
            const bool up = pure(in.op) && nwr == 1 && cand[wr[0]];
            if (up) {
                for (int j = 0; j < nrd; ++j) {
                    const int r = rd[j];
                    if (r < KIN || writers[r] == 0 || (cand[r] && firstW[r] < i)) continue;
                    cand[wr[0]] = false; moved = true; break;
                }
            } else {
                for (int j = 0; j < nrd; ++j) if (cand[rd[j]] && i <= lastW[rd[j]]) { cand[rd[j]] = false; moved = true; }
            }
        }
    }
    bool hoisted[MAXCODE] = {};
    bool replay = false;
    uint16_t triggers = 0;
    uint16_t maskOf[NRES] = {}, insMask[MAXCODE] = {};
    for (int i = 0; i < n; ++i) {
        const Ins& in = pr.code[size_t(i)];
        if (!pure(in.op) || !cand[dst(in)]) continue;
        access(in, rd, nrd, wr, nwr);
        uint16_t m = maskOf[wr[0]]; // (rerun whenever an earlier writer of its register is)
        for (int j = 0; j < nrd; ++j) m |= rd[j] < KIN ? uint16_t(1u << rd[j]) : isInput(rd[j]) ? uint16_t(1u << KX) : maskOf[rd[j]];
        if (in.op == KNOTE) m |= uint16_t(in.imm == 2 ? 1u << (KIN + 2) : in.imm != 0 ? 1u << (KIN + 1) : 1u << KIN);
        if (in.op == QLP || in.op == QHP || in.op == QAP || in.op == QBP || in.op == QVAR) m |= uint16_t(1u << 4); // (designed at the rate)
        if (m == 0) m = ONCE;
        // A reused register retains only its last value between chunks. If
        // a reader can run without the writer of its intermediate value,
        // replay the pure calculation in order on any relevant change.
        for (int j = 0; j < nrd; ++j) {
            const int r = rd[j];
            if (i <= lastW[r] && (m & ~maskOf[r])) replay = true;
        }
        triggers |= m;
        hoisted[i] = true;
        insMask[i] = m;
        maskOf[wr[0]] = m;
        if (wr[0] < NK) coldK[wr[0]] = true;
    }
    // (version 4) the instructions inside a SAMPLE region: their block operands are the region's S, a sample each
    bool inReg_[MAXCODE] = {};
    for (int i = 0, r = 0; i < n; ++i) {
        const int op = pr.code[size_t(i)].op;
        if (op == SAMPLE) { r = 1; continue; }
        if (op == END) { r = 0; continue; }
        inReg_[i] = r != 0;
    }
    auto make = [&](const Ins& in, uint16_t m) {
        Dec x;
        const OpInfo& o = OPS[in.op];
        const uint16_t idx = uint16_t(&in - pr.code.data());
        const bool rg = inReg_[idx];
        struct Reg { Machine* me; bool rg; double* operator[](int r) const { return rg ? &me->S[r] : me->B[r]; } } R { this, rg };
        x.op = in.op; x.f = in.f; x.mask = m; x.insIdx = idx; x.imm = in.imm;
        if (needsCache(in.op) && opCache.size() + CACHE_STRIDE <= opCache.capacity()) {
            x.ci = uint16_t(opCache.size());
            opCache.resize(opCache.size() + CACHE_STRIDE, 0.0);
            opCache[x.ci] = std::numeric_limits<double>::quiet_NaN();
        }
        x.ka = o.a == K_K || o.a == K_KW ? &K[in.a] : &zero;
        x.kb = o.b == K_K || o.b == K_KW ? &K[in.b] : &zero;
        if (o.scalar) x.kd = &K[int(in.d) < NK ? in.d : 0];
        else if (o.d == K_B) x.d = R[in.d];
        else x.d = nullptr;
        x.a = o.a == K_B ? R[in.a] : nullptr;
        x.b = o.b == K_B ? R[in.b] : nullptr;
        const int q = o.immMax > 0 ? int(in.imm) : 0;
        switch (in.op) {
        case BPHASE: case BGLIDE: case BNOISE: x.k = &K[in.a]; break;
        case BLAG: x.k = &K[in.b]; break;
        case QLP: case QHP: case QAP: case QBP: case QVAR: x.p = &Q[in.d]; break;
        case BQ: x.p = &Q[in.b]; break;
        case BQGATE: x.p = &Q[in.b]; x.x[0] = R[q & 15]; break;
        case DCUBIC: case DTAP: x.p = &L[in.b]; break;
        case DWRITE: x.p = &L[in.d]; break;
        case NATIVE: x.p = N[int(in.imm)].get(); x.x[0] = R[in.a + 1]; x.x[1] = R[in.d + 1]; x.k = &K[in.b]; break;
        case BVCO: for (const Ins* p = whole; p < whole + idx; ++p) if (p->op == BVCO) ++x.n; x.p = &edges[x.n]; x.x[0] = R[(q >> 4) & 15]; x.x[1] = R[(q >> 8) & 15]; x.x[2] = R[(q >> 12) & 15]; break;
        case BCLEAN: for (const Ins* p = whole; p < whole + idx; ++p) if (p->op == BCLEAN) ++x.n; x.p = &clean[x.n]; break;
        case BSLOPE: x.x[2] = R[(q >> 8) & 15]; [[fallthrough]];
        case BRIDE: case BSTEP: x.x[0] = R[q & 15]; x.x[1] = R[(q >> 4) & 15]; break;
        case BFOLD: case BSH: case BLPG: x.x[0] = R[q & 15]; break;
        case DLOOP: case BCOMB: x.p = &L[q & 3]; x.x[0] = R[(q >> 4) & 15]; break;
        case BPOLES: x.x[2] = R[(q >> 8) & 15]; [[fallthrough]];
        case BLADDER: for (const Ins* p = whole; p < whole + idx; ++p) x.n += p->op == BLADDER || p->op == BPOLES; x.p = &ends[x.n]; [[fallthrough]];
        case BPHASER: case BRING: case BSVF: case BDIODE: x.x[0] = R[q & 15]; x.x[1] = R[(q >> 4) & 15];
            if (in.op == BRING) for (const Ins* p = whole; p < whole + idx; ++p) if (p->op == BRING) ++x.n;
            break;
        case TREAD: x.p = &pr.tables[size_t(q & 3)]; break;
        case BUP: case BDOWN: { // (spec 74) a rate but x2: its memory
            const size_t at = size_t(&in - pr.code.data());
            if (in.imm > 0 && at < rat.size() && rat[at] + RMEM <= rmem.size()) x.p = &rmem[rat[at]];
            break;
        }
        case BCHASE: case BSEL: x.x[0] = R[q & 15]; break;
        case VBANK: case VENV: case VMUL: case VROT: case VMIX: case VLANE: { // (49.4) its lanes and its memory
            const size_t at = size_t(&in - pr.code.data());
            x.n = at < vn.size() ? vn[at] : 0;
            x.p = at < vat.size() && vat[at] < vst.size() ? &vst[vat[at]] : nullptr;
            if (in.op == VMIX) x.x[1] = in.d + 1 < NBUF ? R[in.d + 1] : nullptr;
            break;
        }
        default: break;
        }
        if (o.span > 0) x.k = &K[in.b];
        if (!o.scalar && o.d == K_B) {
            const bool disj = (x.d != x.a) && (x.d != x.b) && (in.op != BSEL || x.d != x.x[0]);
            if (disj) x.flags |= FLAG_DISJOINT;
        }
        return x;
    };
    // (between BUP and BDOWN: twice the samples, at twice the rate)
    uint8_t osOf[MAXCODE] = {};
    hasOs = false; upShift = 0;
    for (int i = 0, in2 = 0; i < n; ++i) {
        const Ins& ci = whole[size_t(i)];
        if (ci.op == BUP) { const int r = std::clamp(int(ci.imm), 0, 4); hasOs = true; in2 = 1 + r; if (r <= 2) upShift = std::max(upShift, r + 1); continue; }
        if (ci.op == BDOWN) { in2 = 0; continue; }
        osOf[i] = uint8_t(in2);
    }
    for (int i = 0; i < n; ++i) if (hoisted[i]) { dec.push_back(make(pr.code[size_t(i)], replay ? triggers : insMask[i])); dec.back().os = osOf[i]; }
    ncold = int(dec.size());
    for (int i = 0; i < n; ++i) if (!hoisted[i]) { dec.push_back(make(pr.code[size_t(i)], 0)); dec.back().os = osOf[i]; }
    // Auto-hoist pure non-feedback instructions out of SAMPLE ... END regions to block rate (CHUNK = 64).
    // Preserves bit-identical behavior even across multiple regions and cross-region S feedback.
    if (!one) {
        int regRdBeforeWrCount[NBUF] = {};
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            if (dec[j].op != SAMPLE) continue;
            size_t e = j + 1;
            while (e < dec.size() && dec[e].op != END) ++e;
            bool wrSeen[NBUF] = {}, rdBef[NBUF] = {};
            int brd[8], bwr[2], nbr = 0, nbw = 0;
            for (size_t p = j + 1; p < e; ++p) {
                blockAccess(pr.code[dec[p].insIdx], brd, nbr, bwr, nbw);
                for (int q = 0; q < nbr; ++q) if (!wrSeen[brd[q]]) rdBef[brd[q]] = true;
                for (int q = 0; q < nbw; ++q) wrSeen[bwr[q]] = true;
            }
            for (int r = 0; r < NBUF; ++r) if (rdBef[r]) ++regRdBeforeWrCount[r];
            j = e;
        }
        auto pureBlockOp = [](uint8_t op) {
            switch (op) {
            case BSET: case BK: case BMOV: case BADD: case BSUB: case BMUL: case BADDK: case BMULK:
            case BADDI: case BMULI: case BMIN: case BMAX: case BCLIP: case BABS: case BTANH: case BSAT:
            case BDIV: case BFLOOR: case BROUND: case BSEL: case BAND: case BOR: case BGT: case BCMP: case BFN:
                return true;
            default: return false;
            }
        };
        auto pureScalarOp = [](uint8_t op) {
            switch (op) {
            case KSET: case KMOV: case KADD: case KSUB: case KMUL: case KDIV: case KMIN: case KMAX:
            case KADDI: case KMULI: case KPOW: case KSIN: case KFLOOR: case KCMP: case KFN:
                return true;
            default: return false;
            }
        };
        std::vector<Dec> rebuilt;
        rebuilt.reserve(dec.size());
        for (size_t j = 0; j < size_t(ncold); ++j) rebuilt.push_back(dec[j]);
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            if (dec[j].op != SAMPLE) { rebuilt.push_back(dec[j]); continue; }
            size_t e = j + 1;
            while (e < dec.size() && dec[e].op != END) ++e;
            const size_t bodyLen = e - (j + 1);
            if (bodyLen == 0) {
                rebuilt.push_back(dec[j]);
                if (e < dec.size()) rebuilt.push_back(dec[e]);
                j = e;
                continue;
            }
            int bWrCount[NBUF] = {}, bFirstRd[NBUF], bFirstWr[NBUF];
            int kWrCount[NK] = {}, kFirstRd[NK], kFirstWr[NK];
            for (int r = 0; r < NBUF; ++r) bFirstRd[r] = bFirstWr[r] = int(bodyLen);
            for (int r = 0; r < NK; ++r) kFirstRd[r] = kFirstWr[r] = int(bodyLen);
            int brd[8], bwr[2], nbr = 0, nbw = 0;
            for (size_t idx = 0; idx < bodyLen; ++idx) {
                const Ins& ins = pr.code[dec[j + 1 + idx].insIdx];
                blockAccess(ins, brd, nbr, bwr, nbw);
                for (int q = 0; q < nbr; ++q) if (bFirstRd[brd[q]] > int(idx)) bFirstRd[brd[q]] = int(idx);
                for (int q = 0; q < nbw; ++q) { ++bWrCount[bwr[q]]; if (bFirstWr[bwr[q]] > int(idx)) bFirstWr[bwr[q]] = int(idx); }
                access(ins, rd, nrd, wr, nwr);
                for (int q = 0; q < nrd; ++q) if (rd[q] < NK && kFirstRd[rd[q]] > int(idx)) kFirstRd[rd[q]] = int(idx);
                for (int q = 0; q < nwr; ++q) if (wr[q] < NK) { ++kWrCount[wr[q]]; if (kFirstWr[wr[q]] > int(idx)) kFirstWr[wr[q]] = int(idx); }
            }
            std::vector<uint8_t> hoistOut(bodyLen, 0);
            bool bHoisted[NBUF] = {}, kHoisted[NK] = {};
            for (size_t idx = 0; idx < bodyLen; ++idx) {
                const Dec& d = dec[j + 1 + idx];
                const Ins& ins = pr.code[d.insIdx];
                if (pureBlockOp(d.op)) {
                    if (bWrCount[ins.d] != 1 || bFirstRd[ins.d] <= int(idx) || regRdBeforeWrCount[ins.d] > 0) continue;
                    blockAccess(ins, brd, nbr, bwr, nbw);
                    bool okB = true;
                    for (int q = 0; q < nbr; ++q) {
                        const int rb = brd[q];
                        if (bWrCount[rb] > 0 && !bHoisted[rb]) { okB = false; break; }
                    }
                    if (!okB) continue;
                    access(ins, rd, nrd, wr, nwr);
                    bool okK = true;
                    for (int q = 0; q < nrd; ++q) {
                        const int rk = rd[q];
                        if (rk < NK && kWrCount[rk] > 0 && !kHoisted[rk]) { okK = false; break; }
                    }
                    if (!okK) continue;
                    hoistOut[idx] = 1;
                    bHoisted[ins.d] = true;
                } else if (pureScalarOp(d.op) && d.os <= 3) {
                    // Only hoist scalar ops when os <= 3 (guaranteed m >= 1; downsampled /2 or /4 may have mlo == 0).
                    if (int(ins.d) >= NK || kWrCount[ins.d] != 1 || kFirstRd[ins.d] <= int(idx)) continue;
                    access(ins, rd, nrd, wr, nwr);
                    bool okK = true;
                    for (int q = 0; q < nrd; ++q) {
                        const int rk = rd[q];
                        if (rk < NK && kWrCount[rk] > 0 && !kHoisted[rk]) { okK = false; break; }
                    }
                    if (!okK) continue;
                    hoistOut[idx] = 1;
                    kHoisted[ins.d] = true;
                }
            }
            for (size_t idx = 0; idx < bodyLen; ++idx) {
                if (!hoistOut[idx]) continue;
                Dec x = dec[j + 1 + idx];
                const Ins& ins = pr.code[x.insIdx];
                const OpInfo& o = OPS[ins.op];
                inReg_[x.insIdx] = false;
                if (!o.scalar && o.d == K_B) x.d = B[ins.d];
                if (o.a == K_B) x.a = B[ins.a];
                if (o.b == K_B) x.b = B[ins.b];
                if (ins.op == BSEL) x.x[0] = B[int(ins.imm) & 15];
                if (!o.scalar && o.d == K_B) {
                    const bool disj = (x.d != x.a) && (x.d != x.b) && (ins.op != BSEL || x.d != x.x[0]);
                    if (disj) x.flags |= FLAG_DISJOINT;
                    else x.flags &= uint8_t(~FLAG_DISJOINT);
                }
                rebuilt.push_back(x);
                ++nsampleHoist;
            }
            rebuilt.push_back(dec[j]);
            for (size_t idx = 0; idx < bodyLen; ++idx) {
                if (!hoistOut[idx]) rebuilt.push_back(dec[j + 1 + idx]);
            }
            if (e < dec.size()) rebuilt.push_back(dec[e]);
            j = e;
        }
        dec.swap(rebuilt);
    }
    // (version 4) each SAMPLE region: where its END is, and what it copies in and out each sample. In: a register it
    // reads and never writes. Out: every register it writes (a read of one before its write is the region's own, a sample old)
    regs.clear();
    for (size_t j = size_t(ncold); j < dec.size(); ++j) {
        if (dec[j].op != SAMPLE) continue;
        Region rg;
        size_t e = j + 1;
        while (e < dec.size() && dec[e].op != END) ++e;
        rg.end = e;
        bool rdB[NBUF] = {}, wrB[NBUF] = {};
        int brd[8], bwr[2], nbr = 0, nbw = 0;
        for (size_t p = j + 1; p < e; ++p) {
            blockAccess(pr.code[dec[p].insIdx], brd, nbr, bwr, nbw);
            for (int q = 0; q < nbr; ++q) rdB[brd[q]] = true;
            for (int q = 0; q < nbw; ++q) wrB[bwr[q]] = true;
        }
        for (int r = 0; r < NBUF; ++r) { if (rdB[r] && !wrB[r]) rg.in[rg.nin++] = uint8_t(r); if (wrB[r]) rg.out[rg.nout++] = uint8_t(r); }
        dec[j].imm = double(regs.size());
        regs.push_back(rg);
    }
    if (one && !hasOs) { // (not with BUP: a block register there holds two numbers)
        // (a voice run LIVE, a sample a call: a block register is one number) a block register filled with a scalar
        // (BK), a constant (BSET) or one of those copied (BMOV) is not filled: its readers, up to its next write, read
        // the number where it is kept. And an instruction of the plain kinds (sums, products, the shapers) whose
        // operands all hold through the call is worked out with the hoisted, when they move, into a number of its own.
        // Never into B0 or B1 (the output), never a register read before it is written at the next call. What holds:
        // an input, a constant, a scalar no instruction left writes (a hoisted result), a number so worked out
        bool hotK[NK] = {};
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            access(pr.code[dec[j].insIdx], rd, nrd, wr, nwr);
            for (int q = 0; q < nwr; ++q) if (wr[q] < NK) hotK[wr[q]] = true;
        }
        const double* const b0 = &B[0][0];
        const auto reg = [&](const double* ptr) { return ptr >= b0 && ptr < b0 + NBUF * CHUNK ? int((ptr - b0) / CHUNK) : -1; };
        // what a pointer that holds through the call follows (its mask), or 0: it does not hold
        const auto holds = [&](const double* ptr) -> uint16_t {
            if (ptr == &zero) return ONCE;
            if (ptr >= K && ptr < K + NK) { const int k = int(ptr - K); return k < KIN ? uint16_t(1u << k) : isInput(k) ? uint16_t(1u << KX) : hotK[k] ? 0 : maskOf[k] ? maskOf[k] : ONCE; }
            if (ptr >= cst && ptr < cst + MAXLIVE) return cmask[ptr - cst];
            return 0;
        };
        const auto reads = [&](Dec& x, const double** out[5]) {
            int c = 0;
            if (x.a) out[c++] = &x.a;
            if (x.b) out[c++] = &x.b;
            const int nx = x.op == BVCO || x.op == BPOLES || x.op == BSLOPE ? 3 : x.op == BRIDE || x.op == BPHASER || x.op == BRING || x.op == BLADDER || x.op == BSTEP || x.op == BSVF || x.op == BDIODE ? 2 : x.op == BFOLD || x.op == BSH || x.op == BLPG || x.op == NATIVE || x.op == DLOOP || x.op == BCOMB || x.op == BSEL || x.op == BCHASE || x.op == BQGATE ? 1 : 0;
            for (int q = 0; q < nx; ++q) out[c++] = const_cast<const double**>(&x.x[q]);
            return c;
        };
        const auto writes = [&](const Dec& x, int out[2]) {
            int c = 0;
            if (!OPS[x.op].scalar && x.d) out[c++] = reg(x.d);
            if (x.op == NATIVE) out[c++] = reg(x.x[1]);
            return c;
        };
        const auto plain = [](int op) {
            switch (op) {
            case BSET: case BK: case BMOV: case BADD: case BSUB: case BMUL: case BADDK: case BMULK: case BADDI: case BMULI:
            case BMIN: case BMAX: case BCLIP: case BABS: case BTANH: case BSAT: case BSIN: case BAND: case BOR: case BGT: case BCMP:
            case BDIV: case BFLOOR: case BROUND: case BSEL: case BFN: return true;
            default: return false;
            }
        };
        bool met[NBUF] = {}, wrapRead[NBUF] = {};
        int lastWr[NBUF];
        for (int& v : lastWr) v = -1;
        const double** rp[5];
        int wv[2];
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            const int nrp = reads(dec[j], rp), nwv = writes(dec[j], wv);
            for (int q = 0; q < nrp; ++q) { const int r = reg(*rp[q]); if (r >= 0 && !met[r]) { met[r] = true; wrapRead[r] = true; } }
            for (int q = 0; q < nwv; ++q) { met[wv[q]] = true; lastWr[wv[q]] = int(j); }
        }
        const double* alias[NBUF] = {};
        std::memset(cmask, 0, sizeof cmask);
        size_t to = size_t(ncold);
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            Dec x = dec[j];
            const int nrp = reads(x, rp), nwv = writes(x, wv);
            for (int q = 0; q < nrp; ++q) { const int r = reg(*rp[q]); if (r >= 0 && alias[r]) *rp[q] = alias[r]; }
            for (int q = 0; q < nwv; ++q) alias[wv[q]] = nullptr;
            const int r = (!OPS[x.op].scalar && x.d) ? reg(x.d) : -1;
            if (plain(x.op) && r >= 2 && (lastWr[r] > int(j) || !wrapRead[r])) {
                uint16_t m = x.op == BSET ? ONCE : 0;
                bool ok = true;
                for (int q = 0; q < nrp && ok; ++q) { const uint16_t h = holds(*rp[q]); ok = h != 0; m |= h; }
                for (const double* kp : { x.ka, x.kb }) if (ok) { const uint16_t h = holds(kp); ok = h != 0; m |= h; }
                if (ok) {
                    const int at = int(x.insIdx);
                    if (!x.f && x.op == BK) { alias[r] = x.ka; continue; }      // (its readers read the scalar)
                    if (!x.f && x.op == BMOV) { alias[r] = x.a; continue; }     // (its readers read what it copies)
                    if (!x.f && x.op == BSET) { cst[at] = x.imm; cmask[at] = ONCE; alias[r] = &cst[at]; continue; }
                    x.d = &cst[at]; x.mask = m; cmask[at] = m; alias[r] = &cst[at]; // (worked out with the hoisted)
                }
            }
            dec[to++] = x;
        }
        dec.resize(to);
        // the ones to work out with the hoisted, into their places among them (in the program's order)
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            if (!dec[j].mask) continue;
            const Dec t = dec[j];
            size_t ins = size_t(ncold);
            while (ins > 0 && dec[ins - 1].insIdx > t.insIdx) --ins;
            for (size_t q = j; q > ins; --q) dec[q] = dec[q - 1];
            dec[ins] = t;
            ++ncold;
        }
    }
    // Helper: is block register r read before being overwritten anywhere from `from` to end of dec?
    const double* const bBase = &B[0][0];
    auto bRegOf = [&](const double* ptr) -> int {
        return (ptr >= bBase && ptr < bBase + NBUF * CHUNK) ? int((ptr - bBase) / CHUNK) : -1;
    };
    auto isBlockLiveAfter = [&](size_t from, int r) -> bool {
        if (r < 0) return true;
        if (r == 0 || r == 1) return true;
        int brd[8], bwr[2], nbr = 0, nbw = 0;
        for (size_t q = from; q < dec.size(); ++q) {
            const uint8_t qop = dec[q].op;
            if (qop == SAMPLE) {
                const Region& rg = regs[size_t(dec[q].imm)];
                for (int i = 0; i < rg.nin; ++i) if (rg.in[i] == r) return true;
                bool wrote = false;
                for (size_t s = q + 1; s < rg.end; ++s) {
                    blockAccess(pr.code[dec[s].insIdx], brd, nbr, bwr, nbw);
                    for (int i = 0; i < nbr; ++i) if (brd[i] == r && !wrote) return true;
                    for (int i = 0; i < nbw; ++i) if (bwr[i] == r) wrote = true;
                }
                if (wrote) return false;
                q = rg.end;
                continue;
            }
            if (qop == END) continue;
            const Ins& qin = pr.code[dec[q].insIdx];
            blockAccess(qin, brd, nbr, bwr, nbw);
            if (qin.op == NATIVE && qin.a + 1 == r) return true;
            for (int i = 0; i < nbr; ++i) if (brd[i] == r) return true;
            if (qin.op == NATIVE && qin.d + 1 == r) return false;
            if (qin.op == VMIX && qin.imm != 0 && qin.d + 1 == r) return false;
            for (int i = 0; i < nbw; ++i) if (bwr[i] == r) return false;
        }
        return false;
    };
    // Block-rate superinstructions (BMAD, BSCALE_ADD, BLERP) outside SAMPLE regions and non-live mode.
    // Preserves exact intermediate register writes whenever a temp register is read later.
    if (!one) {
        for (size_t j = size_t(ncold); j + 1 < dec.size(); ++j) {
            Dec& d0 = dec[j];
            if (d0.f || inReg_[d0.insIdx]) continue;
            const Dec& d1 = dec[j + 1];
            if (d1.f || d1.os != d0.os || inReg_[d1.insIdx]) continue;
            // BLERP: BSUB t1, b, a; (BMULK t2, t1, k | BMUL t2, t1, kb | BMUL t2, kb, t1); BADD d, a, t2
            if (d0.op == BSUB && j + 2 < dec.size()) {
                const Dec& d2 = dec[j + 2];
                const bool okMid = (d1.op == BMULK && d1.a == d0.d) ||
                                   (d1.op == BMUL && (d1.a == d0.d || d1.b == d0.d));
                if (okMid && !d2.f && d2.os == d0.os && !inReg_[d2.insIdx] && d2.op == BADD) {
                    const double* t1 = d0.d;
                    const double* t2 = d1.d;
                    const double* va = d0.b;
                    const double* vb = d0.a;
                    const double* kbPtr = nullptr;
                    if (d1.op == BMUL) kbPtr = (d1.a == t1) ? d1.b : d1.a;
                    const bool addMatch = (d2.a == va && d2.b == t2) || (d2.b == va && d2.a == t2);
                    const bool safeAlias = (t1 != va) && (t2 != va) && (d1.op != BMUL || t1 != kbPtr);
                    if (addMatch && safeAlias) {
                        const bool wt1 = (t1 != d2.d) && (t1 != t2) && isBlockLiveAfter(j + 3, bRegOf(t1));
                        const bool wt2 = (t2 != d2.d) && isBlockLiveAfter(j + 3, bRegOf(t2));
                        d0.op = BLERP;
                        d0.flags = 0;
                        d0.d = d2.d;
                        d0.a = va;
                        d0.b = vb;
                        d0.x[1] = const_cast<double*>(t1);
                        d0.x[2] = const_cast<double*>(t2);
                        if (d1.op == BMUL) {
                            d0.flags |= FLAG_IMM_K;
                            d0.x[0] = const_cast<double*>(kbPtr);
                        } else {
                            d0.kb = d1.kb;
                        }
                        if (wt1) d0.flags |= FLAG_WRITE_T1;
                        if (wt2) d0.flags |= FLAG_WRITE_T2;
                        if (!wt1 && !wt2 && d0.d != d0.a && d0.d != d0.b && (!(d0.flags & FLAG_IMM_K) || d0.d != d0.x[0]))
                            d0.flags |= FLAG_DISJOINT;
                        ++nsuper;
                        j += 2;
                        continue;
                    }
                }
            }
            // BMAD: BMUL t, a, b; BADD d, t, c (or c, t)
            if (d0.op == BMUL && d1.op == BADD && (d1.a == d0.d || d1.b == d0.d)) {
                const double* t1 = d0.d;
                const double* vc = (d1.a == t1) ? d1.b : d1.a;
                if (t1 != vc) {
                    const bool wt1 = (t1 != d1.d) && isBlockLiveAfter(j + 2, bRegOf(t1));
                    d0.op = BMAD;
                    d0.flags = 0;
                    d0.d = d1.d;
                    d0.x[0] = const_cast<double*>(vc);
                    d0.x[1] = const_cast<double*>(t1);
                    if (wt1) d0.flags |= FLAG_WRITE_T1;
                    if (!wt1 && d0.d != d0.a && d0.d != d0.b && d0.d != d0.x[0])
                        d0.flags |= FLAG_DISJOINT;
                    ++nsuper;
                    ++j;
                    continue;
                }
            }
            // BSCALE_ADD: (BMULK | BMULI) t, a, k; BADD d, t, b (or b, t)
            if ((d0.op == BMULK || d0.op == BMULI) && d1.op == BADD && (d1.a == d0.d || d1.b == d0.d)) {
                const double* t1 = d0.d;
                const double* vb = (d1.a == t1) ? d1.b : d1.a;
                if (t1 != vb) {
                    const bool wt1 = (t1 != d1.d) && isBlockLiveAfter(j + 2, bRegOf(t1));
                    d0.op = BSCALE_ADD;
                    d0.flags = 0;
                    if (pr.code[d0.insIdx].op == BMULI) d0.flags |= FLAG_IMM_K;
                    d0.d = d1.d;
                    d0.b = vb;
                    d0.x[1] = const_cast<double*>(t1);
                    if (wt1) d0.flags |= FLAG_WRITE_T1;
                    if (!wt1 && d0.d != d0.a && d0.d != d0.b)
                        d0.flags |= FLAG_DISJOINT;
                    ++nsuper;
                    ++j;
                    continue;
                }
            }
        }
    }
    // Filters use sums of products and y + (x - y) * gain. Dispatch
    // each group together inside SAMPLE. Keep explicit float rounding
    // and independently triggered cold instructions separate.
    for (size_t j = size_t(ncold); j + 1 < dec.size(); ++j) {
        Dec& first = dec[j];
        if (first.f || !inReg_[first.insIdx]) continue;
        // SPL delay reads and writes cross from block to scalar or back.
        // Inside SAMPLE each block is one value. Dispatch the transfer
        // with its line operation, keeping the buffer visible to later uses.
        const Dec& next = dec[j + 1];
        if (!next.f && first.op == DTAP && next.op == KLAST && next.a == first.d) {
            first.op = TAP_LAST;
            ++j;
            continue;
        }
        if (!next.f && first.op == BK && next.op == DWRITE && next.a == first.d) {
            first.op = FILL_WRITE;
            ++j;
            continue;
        }
        // Saturation on a scalar takes one trip through the block clipper.
        if (first.op == BK && !next.f && next.op == BTANH && next.a == first.d &&
            j + 2 < dec.size() && !dec[j + 2].f && dec[j + 2].op == KLAST && dec[j + 2].a == next.d) {
            first.op = SATURATE;
            j += 2;
            continue;
        }
        // The SPL comparison converts a difference to a numeric flag.
        if (first.op == KSUB && next.op == KIFNEG && !next.f && j + 3 < dec.size() &&
            dec[j + 2].op == KMIN && !dec[j + 2].f && dec[j + 3].op == KMULI && !dec[j + 3].f) {
            first.op = COMPARE;
            j += 3;
            continue;
        }
        if (first.op == KMUL && next.op == KADDI && !next.f) {
            first.op = POLY_STEP;
            ++j;
            continue;
        }
        // Solve the high-pass residual, then advance an integrator.
        // These are adjacent instructions, with arbitrary register aliases.
        if (first.op == KMUL && !next.f && j + 2 < dec.size() && !dec[j + 2].f) {
            if (next.op == KADD && dec[j + 2].op == KADD) {
                first.op = MUL_ADD_ADD;
                j += 2;
                continue;
            }
            if (next.op == KSUB && dec[j + 2].op == KSUB && j + 3 < dec.size() &&
                !dec[j + 3].f && dec[j + 3].op == KMUL) {
                first.op = MUL_SUB_SUB_MUL;
                j += 3;
                continue;
            }
        }
        const bool sub = first.op == KSUB;
        const size_t k = j + (sub ? 1 : 0);
        if (k + 1 >= dec.size() || dec[k].op != KMUL || dec[k + 1].op != KADD ||
            dec[k].f || dec[k + 1].f) continue;
        first.op = sub ? SUB_MUL_ADD : MUL_ADD;
        j = k + 1;
    }
    coldUsedMask = 0;
    for (int c = 0; c < ncold; ++c) coldUsedMask |= dec[size_t(c)].mask;
    fresh = true;
}

// SPL compares the actual register values, including exact equality on switches.
static inline double compareValues(double a, double b, int mode) {
    switch (mode) {
    case 0: return a < b;
    case 1: return a <= b;
    case 2: return a == b;
    default: return a != b;
    }
}

// Heavy stateful & rare ops factored out of the hot dispatch loops so exec<1> keeps a tight I-cache footprint
// and exec<CHUNK>/exec<1> share a single source of truth.
void Machine::execHeavy(Dec& xi, int m, double sr, double bpm, double pos16, double inc16, int i0) {
    const Ins& in = pr.code[xi.insIdx];
    double* const d = xi.d;
    const double* const a = xi.a;
    const double* const b = xi.b;
    const double ka = *xi.ka, kb = *xi.kb, im = xi.imm;
    double& kd = *xi.kd;
    (void)ka; (void)bpm; (void)pos16; (void)inc16; (void)i0;
    switch (xi.op) {
        case NATIVE: {
            const double* a1 = xi.x[0];
            for (int i = 0; i < m; ++i) { nl[i] = float(a[i]); nr[i] = float(a1[i]); }
            if (Native* x = N[int(im)].get()) {
                float q[4];
                for (int c = 0; c < 4; ++c) q[c] = float(K[in.b + c]);
                x->run(nl, nr, m, q, bpm, pos16 + inc16 * i0, inc16);
            }
            double* d1 = xi.x[1];
            for (int i = 0; i < m; ++i) { d[i] = nl[i]; d1[i] = nr[i]; }
            break;
        }
        case BVCO: {
            const int q = int(im), wave = q & 3;
            const double* fm_ = xi.x[0];
            const double* sy = xi.x[1];
            const double* pw = xi.x[2];
            double* k = &K[in.b];
            Corner& late = *static_cast<Corner*>(xi.p);
            double ph = k[0], z = k[1], sp = k[2];
            double base = k[3] / sr; const double amt = k[4];
            if (juice > 0 && live && xi.n < NOSC && !(q & 4)) base *= wander(osc[xi.n], xi.n, base * hertz, a[0], ph);
            for (int i = 0; i < m; ++i) {
                const double pit = a[i], s = sy[i];
                double* vc = cacheOf(xi);
                if (!(pit == vc[0])) { vc[0] = pit; vc[1] = pow2(pit); } // (2^pitch: kept while the pitch holds)
                double inc = (pit == 0 ? base : base * vc[1]) * (1 + fm_[i] * amt), w = pw[i];
                if (!(inc <= 0.5)) inc = 0.5;
                if (inc < -0.5) inc = -0.5;
                w = !(w >= 0.02) ? 0.02 : w > 0.98 ? 0.98 : w;
                simd::d4 add {}; // (what the steps since the last sample put on it, and on the three to come)
                const auto step = [&](double h, double t) { add += h * Corner::step(t); }; // a step of h, a corner of dl, t of a sample ago
                const auto ramp = [&](double dl, double t) { add += dl * Corner::bend(t); };
                const auto naive = [&](double p) { return wave == 1 ? (p < w ? 1.0 : -1.0) : wave == 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : 2 * p - 1; };
                // the phase from P on by BY, over the edges in its way, AFTER of a sample before now
                const auto walk = [&](double p, double by, double after) {
                    double p1 = p + by;
                    if (inc > 0) {
                        if (wave == 1 && p < w && p1 >= w) step(-2, after + (p1 - w) / inc);
                        if (wave == 2 && p < 0.5 && p1 >= 0.5) ramp(-8 * inc, after + (p1 - 0.5) / inc);
                        if (p1 >= 1) {
                            p1 -= 1;
                            const double t = after + p1 / inc;
                            if (wave == 1) { step(2, t); if (p1 >= w) step(-2, after + (p1 - w) / inc); }
                            else if (wave == 2) ramp(8 * inc, t);
                            else step(-2, t);
                        }
                    } else if (inc < 0) {
                        if (wave == 1 && p >= w && p1 < w) step(2, after + (p1 - w) / inc);
                        if (wave == 2 && p >= 0.5 && p1 < 0.5) ramp(8 * inc, after + (p1 - 0.5) / inc);
                        if (p1 < 0) {
                            p1 += 1;
                            const double t = after + (p1 - 1) / inc;
                            if (wave == 1) { step(-2, t); if (p1 < w) step(2, after + (p1 - w) / inc); }
                            else if (wave == 2) ramp(-8 * inc, t);
                            else step(2, t);
                        }
                    }
                    return p1;
                };
                if (s > 0 && !(sp > 0)) { // hard sync: the phase starts over where the input crossed zero
                    const double al = s / (s - sp), px = walk(ph, inc * (1 - al), al);
                    const double v0 = naive(px), v1 = wave == 1 ? (inc >= 0 ? 1.0 : -1.0) : wave == 2 ? -1.0 : (inc >= 0 ? -1.0 : 1.0);
                    step(v1 - v0, al);
                    if (wave == 2) ramp((inc >= 0 ? 4 * inc : -4 * inc) - (px < 0.5 ? 4 * inc : -4 * inc), al);
                    ph = walk(inc < 0 ? 1 : 0, inc * al, 0);
                } else ph = walk(ph, inc, 0);
                sp = s;
                d[i] = z + add[0];
                // (the slope a little behind, as the steps are)
                z = naive(ph) - Corner::LAG * (wave == 1 ? 0.0 : wave == 2 ? (ph < 0.5 ? 4 * inc : -4 * inc) : 2 * inc) + late.a + add[1];
                late.a = late.b + add[2]; late.b = add[3];
            }
            if (!(ph >= 0 && ph <= 1)) ph = 0;
            k[0] = ph; k[1] = z; k[2] = sp;
            break;
        }
        case BLADDER: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            double* k = &K[in.b];
            Twice& ends_ = *static_cast<Twice*>(xi.p);
            double s1 = k[0], s2 = k[1], s3 = k[2], s4 = k[3], y = k[4];
            const double hard = live ? 1 + 0.5 * push : 1, soft = live && push > 0 ? 1 / (1 + 0.46 * push) : 1; // (JUICE: driven harder, and as loud)
            const double drive = k[5] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr; // (4.8 Hz at 48 kHz; a voice's rate is a cycle, its Hz a harmonic)
            double* c = cacheOf(xi); // (its cutoff, resonance and rate when last worked out, and G and kf: kept from call to call)
            double G = c[3], kf = c[4];
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) { // (worked out again only when the cutoff or the resonance moves)
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                    // (the feedback is a step late: the cutoff and the resonance moved to where it then rings in tune)
                    const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                    double xc = x / rho;
                    if (xc > 1.2) xc = 1.2;
                    const double g = tanP(xc);
                    G = c[3] = g / (1 + g); kf = c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
                }
                double u[2], z[2];
                ends_.in(a[i] * drive, u);
                for (int o = 0; o < 2; ++o) {
                    const double x0 = ends_.bend(u[o] - kf * (y + 0.5 * (y - ends_.before)));
                    ends_.before = y;
                    double v = (x0 - s1) * G;
                    const double y1 = v + s1; s1 = y1 + v;
                    v = (y1 - s2) * G;
                    const double y2 = v + s2; s2 = y2 + v;
                    v = (y2 - s3) * G;
                    const double y3 = v + s3; s3 = y3 + v;
                    v = (y3 - s4) * G;
                    z[o] = y = v + s4; s4 = y + v;
                }
                d[i] = ends_.out(z[0], z[1]) * soft;
            }
            if (std::fabs(s1) < 1e-30) s1 = 0; // (silence in: its memory to nothing, not down among the denormals)
            if (std::fabs(s2) < 1e-30) s2 = 0;
            if (std::fabs(s3) < 1e-30) s3 = 0;
            if (std::fabs(s4) < 1e-30) s4 = 0;
            if (std::fabs(y) < 1e-30) y = 0;
            k[0] = s1; k[1] = s2; k[2] = s3; k[3] = s4; k[4] = y;
            break;
        }
        case BPOLES: { // (BLADDER, its stages mixed: kept apart so that one costs no more)
            const double *hz = xi.x[0], *rs = xi.x[1], *mo = xi.x[2];
            const int q = int(im);
            const double *A = POLES[(q >> 12) & 7], *Z = POLES[8 + ((q >> 15) & 7)];
            double* k = &K[in.b];
            Twice& ends_ = *static_cast<Twice*>(xi.p);
            double s1 = k[0], s2 = k[1], s3 = k[2], s4 = k[3], y = k[4];
            const double hard = live ? 1 + 0.5 * push : 1, soft = live && push > 0 ? 1 / (1 + 0.46 * push) : 1;
            const double drive = k[5] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            double* c = cacheOf(xi);
            double G = c[3], kf = c[4];
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i], t2 = mo[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                    const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                    double xc = x / rho;
                    if (xc > 1.2) xc = 1.2;
                    const double g = tanP(xc);
                    G = c[3] = g / (1 + g); kf = c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
                }
                t2 = !(t2 >= 0) ? 0 : t2 > 1 ? 1 : t2;
                const double e0 = A[0] + (Z[0] - A[0]) * t2, e1 = A[1] + (Z[1] - A[1]) * t2, e2 = A[2] + (Z[2] - A[2]) * t2, e3 = A[3] + (Z[3] - A[3]) * t2, e4 = A[4] + (Z[4] - A[4]) * t2;
                double u[2], z[2];
                ends_.in(a[i] * drive, u);
                for (int o = 0; o < 2; ++o) {
                    const double x0 = ends_.bend(u[o] - kf * (y + 0.5 * (y - ends_.before)));
                    ends_.before = y;
                    double v = (x0 - s1) * G;
                    const double y1 = v + s1; s1 = y1 + v;
                    v = (y1 - s2) * G;
                    const double y2 = v + s2; s2 = y2 + v;
                    v = (y2 - s3) * G;
                    const double y3 = v + s3; s3 = y3 + v;
                    v = (y3 - s4) * G;
                    y = v + s4; s4 = y + v;
                    z[o] = e0 * x0 + e1 * y1 + e2 * y2 + e3 * y3 + e4 * y;
                }
                d[i] = ends_.out(z[0], z[1]) * soft;
            }
            if (std::fabs(s1) < 1e-30) s1 = 0;
            if (std::fabs(s2) < 1e-30) s2 = 0;
            if (std::fabs(s3) < 1e-30) s3 = 0;
            if (std::fabs(s4) < 1e-30) s4 = 0;
            if (std::fabs(y) < 1e-30) y = 0;
            k[0] = s1; k[1] = s2; k[2] = s3; k[3] = s4; k[4] = y;
            break;
        }
        case BPHASER: {
            const double *hz = xi.x[0], *fb = xi.x[1];
            static constexpr int STAGES[4] = { 4, 6, 8, 12 };
            const int n = STAGES[(int(im) >> 8) & 3], half = n / 2;
            double* k = &K[in.b];
            double* c = cacheOf(xi);
            double y = k[12];
            const double far = k[13], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            for (int i = 0; i < m; ++i) {
                const double f = hz[i];
                if (!(f == c[0] && far == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = far; c[2] = sr;
                    for (int h = 0; h < 2; ++h) {
                        double fh = h ? f * far : f;
                        fh = !(fh >= low) ? low : fh > top ? top : fh;
                        const double g = tanP(fh * w);
                        c[3 + h] = g / (1 + g);
                    }
                }
                double r = fb[i];
                r = !(r >= -0.98) ? -0.98 : r > 0.98 ? 0.98 : r;
                double x = a[i] + r * tanhD(y);
                for (int j = 0; j < n; ++j) {
                    const double v = (x - k[j]) * c[j < half ? 3 : 4], lo = v + k[j];
                    k[j] = lo + v;
                    x = 2 * lo - x;
                }
                d[i] = y = x;
            }
            for (int j = 0; j < 12; ++j) if (std::fabs(k[j]) < 1e-30) k[j] = 0;
            k[12] = std::fabs(y) < 1e-30 ? 0 : y;
            break;
        }
        case BRING: {
            const double *hz = xi.x[0], *fb = xi.x[1];
            if (ring.size() < size_t(RING)) { for (int i = 0; i < m; ++i) d[i] = 0; break; }
            const uint32_t half = uint32_t(ring.size() / 2), len = nring > 1 ? half : 2 * half, mask = len - 1;
            const double most = std::min(double(len), (nring > 1 ? RING / 2 : RING) * (hertz / 48000)) - 4; // (as far back in seconds at every rate)
            float* buf = &ring[size_t(xi.n) * half];
            double* k = &K[in.b];
            double lp = k[0], hx = k[1], hy = k[2], sum = 0;
            const double tone = k[5], late = tone > 1e-6 ? (1 - tone) / tone : 0, dc = 0.0013 * (48000 / hertz); // (10 Hz)
            uint32_t at = ringAt[xi.n];
            bool taps = false;
            for (int j = 0; j < 6; ++j) taps = taps || k[6 + j] != 0;
            static constexpr double TAP[6] = { 0.119, 0.199, 0.359, 0.519, 0.838, 1 }; // (places that share no beat)
            const auto read = [&](double back) { // (between four samples; BACK 2 or more)
                const uint32_t n0 = uint32_t(back);
                const double t = back - n0;
                const double p0 = buf[(at - n0 + 1) & mask], p1 = buf[(at - n0) & mask], p2 = buf[(at - n0 - 1) & mask], p3 = buf[(at - n0 - 2) & mask];
                return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
            };
            for (int i = 0; i < m; ++i) {
                const double f = hz[i], far = f > 0 ? sr / f : len;
                double back = far - late; // (the tone's own lateness taken off, so that a loop is in tune)
                back = !(back >= 2) ? 2 : back > most ? most : back;
                const double o = read(back);
                lp += tone * (o - lp);
                hy = (1 - dc) * (hy + lp - hx); hx = lp;
                double r = fb[i];
                r = !(r >= -1.1) ? -1.1 : r > 1.1 ? 1.1 : r;
                if (taps) { sum = 0; for (int j = 0; j < 6; ++j) if (k[6 + j] != 0) { const double b_ = back * TAP[j]; sum += k[6 + j] * read(b_ < 2 ? 2 : b_); } }
                float v = float(a[i] + tanhD(r * hy));
                if (!(std::fabs(v) <= 1e30f) || std::fabs(v) < 1e-25f) v = 0;
                buf[at & mask] = v;
                at = (at + 1) & mask;
                d[i] = o;
            }
            if (std::fabs(lp) < 1e-30) lp = 0;
            if (std::fabs(hy) < 1e-30) hy = 0;
            k[0] = lp; k[1] = hx; k[2] = hy; k[3] = sum; ringAt[xi.n] = at;
            break;
        }
        case BCHASE: {
            const double* hz = xi.x[0];
            const int type = int(im) >> 4;
            double* k = &K[in.b];
            double ph = k[0], s = k[1], st = k[2], in1 = k[3], own = k[4], sq = k[5];
            const double lag = k[6], reach = k[7];
            double times = std::floor(k[8] + 0.5);
            times = !(times >= 1) ? 1 : times > 32 ? 32 : times;
            const auto blep = [](double p, double dt) { if (p < dt) { const double t = p / dt; return t + t - t * t - 1; } if (p > 1 - dt) { const double t = (p - 1) / dt; return t * t + t + t + 1; } return 0.0; };
            for (int i = 0; i < m; ++i) {
                const double was = in1, mine = own;
                in1 = a[i] > 0.02 ? 1 : a[i] < -0.02 ? 0 : in1;
                own = ph < 0.5 * times ? 1 : 0;
                const bool up = in1 > was, ours = own > mine;
                double err;
                if (type == 0) err = in1 != own ? 1 : -1;
                else if (type == 1) { if (up) st += 1; if (ours) st -= 1; st = st > 1 ? 1 : st < -1 ? -1 : st; err = st; }
                else { if (up) st = 1; else if (ours) st = -1; err = st; }
                s += lag * (err - s);
                double inc = hz[i] * pow2(reach * (s + 0.1 * err)) / sr;
                inc = !(inc > 0) ? 0 : inc > 0.45 ? 0.45 : inc;
                const double p = ph - std::floor(ph), h = p < 0.5 ? p + 0.5 : p - 0.5;
                d[i] = 2 * p - 1 - blep(p, inc);
                sq = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep(h, inc);
                ph += inc;
                if (ph >= times) ph -= times;
                if (!(ph >= 0 && ph < times)) ph = 0;
            }
            k[0] = ph; k[1] = s; k[2] = st; k[3] = in1; k[4] = own; k[5] = sq;
            break;
        }
        case BFOLD: {
            const double* g = xi.x[0];
            double* k = &K[in.b];
            double x0 = k[0];
            const double bias = k[1];
            for (int i = 0; i < m; ++i) {
                const double x1 = a[i] * g[i] + bias, dx = x1 - x0;
                d[i] = std::fabs(dx) > 1e-6 ? (foldInt(x1) - foldInt(x0)) / dx : foldTri(0.5 * (x1 + x0));
                x0 = x1;
            }
            k[0] = x0;
            break;
        }
        case BCLEAN: {
            Near& c = *static_cast<Near*>(xi.p);
            switch (int(im)) {
            case 0: { const curve::Bend f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            case 1: { const curve::Cubic f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            case 2: { const curve::Flat f { std::fabs(kb) }; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            default: { const curve::Fold f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            }
            break;
        }
        case BLPG: {
            const int q = int(im), mode = (q >> 4) & 3;
            const double* c = xi.x[0];
            double* k = &K[in.b];
            double v = k[0], s1 = k[1], s2 = k[2];
            const double up = k[3], dn = k[4], hz = k[5], oct = k[6], w = RPI / sr, top = 0.45 * sr;
            double* cc = cacheOf(xi); // (its level, Hz, octaves and rate when last worked out, and G: kept from call to call)
            double G = cc[4];
            for (int i = 0; i < m; ++i) {
                double t = c[i];
                t = !(t >= 0) ? 0 : t > 1 ? 1 : t;
                if (t > v) v += (t - v) * up;
                else v += (t - v) * dn * (0.25 + 1.5 * v); // (the fall quick from the top, slow at the bottom)
                double y = a[i];
                if (mode != 1) {
                    if (!(v == cc[0] && hz == cc[1] && oct == cc[2] && sr == cc[3])) {
                        cc[0] = v; cc[1] = hz; cc[2] = oct; cc[3] = sr;
                        double f = hz * pow2((v - 1) * oct);
                        if (f > top) f = top;
                        const double g = tanP(f * w);
                        G = cc[4] = g / (1 + g);
                    }
                    double e = (y - s1) * G;
                    const double y1 = e + s1; s1 = y1 + e;
                    e = (y1 - s2) * G;
                    y = e + s2; s2 = y + e;
                }
                d[i] = mode == 2 ? y : y * v;
            }
            if (v < 1e-12) v = 0; // (shut: its level and its memory to nothing)
            if (std::fabs(s1) < 1e-30) s1 = 0;
            if (std::fabs(s2) < 1e-30) s2 = 0;
            k[0] = v; k[1] = s1; k[2] = s2;
            break;
        }
        case BFUNC: {
            const int mode = int(im);
            double* k = &K[in.b];
            double y = k[0], st = k[1], tp = k[2];
            const double ri = k[3], fi = k[4], sk = k[5];
            for (int i = 0; i < m; ++i) {
                const double t = a[i];
                const bool hi = t > 0.5;
                if (hi && !(tp > 0.5)) st = 1;
                else if (mode == 1 && st != 1 && st != 2) st = 1;
                tp = t;
                if (st == 1) {
                    if (mode == 2 && !hi) st = 2;
                    else { y += ri; if (!(y < 1)) { y = 1; if (mode != 2) st = 2; } }
                } else if (st == 2) {
                    y -= fi;
                    if (!(y > 0)) { y = 0; st = mode == 1 ? 1 : 0; }
                }
                d[i] = sk == 0 ? y : y * (1 + sk) / (1 + sk * y);
            }
            k[0] = y; k[1] = st; k[2] = tp;
            break;
        }
        case BSH: {
            const double* tr = xi.x[0];
            double* k = &K[in.b];
            double h = k[0], tp = k[1];
            for (int i = 0; i < m; ++i) {
                const double t = tr[i], x = a[i];
                if (t > 0.5 && !(tp > 0.5)) h = x;
                tp = t;
                d[i] = h;
            }
            k[0] = h; k[1] = tp;
            break;
        }
        case BSTEP: {
            const double *pu = xi.x[0], *rs = xi.x[1];
            double* k = &K[in.b];
            const int q = int(im), n = ((q >> 8) & 15) + 1, play = int(k[6]);
            const bool once = (q & 4096) != 0;
            const double timing = k[7];
            double ph = k[0], lp = k[2], lr = k[3], at = k[4], pace = k[5];
            int st = std::clamp(int(k[1]), 0, n - 1);
            int first = 0;
            while (first < n - 1 && !((play >> first) & 1)) ++first;
            if (!((play >> first) & 1)) first = 0; // (none plays: it rests on the first)
            const auto next = [&] { for (int s = st + 1; s < n; ++s) if ((play >> s) & 1) return s; return -1; };
            if (at < 0) { st = first; ph = 0; }
            for (int i = 0; i < m; ++i) {
                const double p = pu[i], r = rs[i];
                if (r > 0.5 && !(lr > 0.5)) { st = first; ph = 0; }
                else if (p > 0.5 && !(lp > 0.5)) { const int s = next(); st = s < 0 ? first : s; ph = 0; }
                lp = p; lr = r;
                if (at != st) { at = st; pace = timing == 0 ? 1 : pow2(timing * k[8 + st]); }
                d[i] = st + ph;
                double inc = a[i] * pace;
                if (!(inc > 0)) inc = 0;
                if (inc > 0.5) inc = 0.5;
                ph += inc;
                if (ph >= 1) {
                    const int s = next();
                    if (s < 0 && once) ph = 0.999999; // (it stays at the end of its last stage)
                    else { ph -= 1; st = s < 0 ? first : s; }
                }
            }
            k[0] = ph; k[1] = st; k[2] = lp; k[3] = lr; k[4] = at; k[5] = pace;
            break;
        }
        case BSLOPE: {
            const double *tr = xi.x[0], *uo = xi.x[1], *fo = xi.x[2];
            double* k = &K[in.b];
            const bool hasUp = (int(im) & 4096) != 0, hasDn = (int(im) & 8192) != 0;
            double y = k[0], st = k[1], tp = k[2], left = k[3], up = k[4], dn = k[5], ou = 0, od = 0;
            for (int i = 0; i < m; ++i) {
                if (hasUp && uo[i] != ou) { ou = uo[i]; up = k[4] * pow2(ou); }
                if (hasDn && fo[i] != od) { od = fo[i]; dn = k[5] * pow2(od); }
                d[i] = slopeStep(a[i], tr[i], up, dn, y, st, tp, left);
            }
            k[0] = y; k[1] = st; k[2] = tp; k[3] = left;
            break;
        }
        case BRIDE: {
            const double *br = xi.x[0], *go = xi.x[1];
            double* k = &K[in.b];
            const double brakes = 0.01 * (48000 / hertz);
            double at = k[0], v = k[1], last = k[2];
            for (int i = 0; i < m; ++i) d[i] = rideStep(a[i], br[i], go[i], k + 6, k[3], k[4], k[5], brakes, at, v, last);
            k[0] = at; k[1] = v; k[2] = last;
            break;
        }
        case BPICK: {
            const double* k = &K[in.b];
            const int q = int(im), n = (q & 15) + 1;
            for (int i = 0; i < m; ++i) {
                const double x = a[i], fl = std::floor(x);
                if (q == 49) { d[i] = fl >= 0 && fl < 16 ? (int(k[0]) >> int(fl)) & 1 : 0; continue; } // (a switch a stage, 16 in one number)
                if (q == 48) { d[i] = x - fl < 0.5 ? 1 : 0; continue; }
                if (q >= 32) { d[i] = fl == q - 32 ? 1 : 0; continue; }
                const int s = !(fl > 0) ? 0 : fl > n - 1 ? n - 1 : int(fl);
                d[i] = q < 16 ? k[s] : k[s] + (k[s + 1 < n ? s + 1 : 0] - k[s]) * (x - fl);
            }
            break;
        }
        case BSLEW: {
            double* k = &K[in.b];
            double y = k[0];
            const double up = k[1], dn = k[2];
            for (int i = 0; i < m; ++i) {
                double dv = a[i] - y;
                if (dv > up) dv = up;
                else if (dv < -dn) dv = -dn;
                y += dv;
                d[i] = y;
            }
            k[0] = y;
            break;
        }
        case BQUANT: {
            const int q = int(im), own = q & 0xFFF, mask = own ? own : scaleMask, key = own ? (q >> 12) % 12 : scaleKey;
            double* qc = cacheOf(xi); // (the input, scale and key when last worked out, and the note: kept from call to call)
            double ly = qc[3];
            for (int i = 0; i < m; ++i) {
                const double x = a[i];
                if (!(x == qc[0] && double(mask) == qc[1] && double(key) == qc[2])) {
                    qc[0] = x; qc[1] = double(mask); qc[2] = double(key);
                    const double s = x * 12 - key;
                    double c = std::floor(s + 0.5);
                    if (!(c >= -240)) c = -240;
                    if (c > 240) c = 240;
                    const int n = int(c), up = s >= c ? 1 : -1;
                    int pick = n;
                    for (int r = 0; r < 12; ++r) { // the nearest note of the scale, the side the input leans first
                        const int n1 = n + up * r, n2 = n - up * r;
                        if ((mask >> (((n1 % 12) + 12) % 12)) & 1) { pick = n1; break; }
                        if ((mask >> (((n2 % 12) + 12) % 12)) & 1) { pick = n2; break; }
                    }
                    ly = qc[3] = double(pick + key) / 12;
                }
                d[i] = ly;
            }
            break;
        }
        case BAND: for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 && b[i] > 0.5 ? 1 : 0; break;
        case BOR: for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 || b[i] > 0.5 ? 1 : 0; break;
        case BGT: for (int i = 0; i < m; ++i) d[i] = a[i] > b[i] ? 1 : 0; break;
        case BDRIFT: {
            // (mode 1, an old oscillator's drift: K b+1 below -1.5 says so, its count kept there as -3 less it; its pace
            // fixed, a new aim every two seconds and a tenth of the way there in that time, so it keeps four values and
            // not six; its first sample starts at its first aim, an offset of its own each note)
            double* k = &K[in.b];
            const double sd = k[0];
            uint32_t s = sd >= 0 && sd < 4294967296.0 ? uint32_t(sd) : 0u;
            const double c1 = k[1];
            const bool old_ = c1 < -1.5;
            double cnt = old_ ? (c1 < -2.5 ? -3 - c1 : -1) : c1, tg = k[2], y = k[3];
            const double per = old_ ? 2 * hertz : k[4], co = old_ ? 0.3 / (2 * hertz) : k[5];
            if (cnt < 0) { // (its first sample: each note its own wander)
                s ^= salt * 2654435761u; cnt = 0;
                if (old_) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; y = tg; cnt = per; }
            }
            for (int i = 0; i < m; ++i) {
                if (!(cnt > 0)) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; cnt = per; }
                cnt -= 1;
                y += (tg - y) * co;
                d[i] = y;
            }
            k[0] = double(s); k[1] = old_ ? -3 - cnt : cnt; k[2] = tg; k[3] = y;
            break;
        }
        case KNOTE: kd = im == 2 ? double(trackNote) : im != 0 ? vel : gate; break;
        // ---- the second batch (49.5)
        case DLOOP: {
            Line& l = *static_cast<Line*>(xi.p);
            const double* dl = xi.x[0];
            double* k = xi.k;
            double z = k[0];
            const double fb = k[1], dm = 1 - k[2];
            const bool tapOut = (int(im) >> 8) & 1;
            for (int i = 0; i < m; ++i) {
                const double t = l.tap(dl[i], 0); // (what was written a delay ago: this chunk's samples too)
                z += (t - z) * dm;
                const double v = a[i] + fb * z;
                lineWrite(l, v);
                d[i] = tapOut ? t : v;
            }
            k[0] = std::fabs(z) < 1e-30 ? 0 : z;
            break;
        }
        case BCOMB: {
            Line& l = *static_cast<Line*>(xi.p);
            const double* hz = xi.x[0];
            const int mode = (int(im) >> 8) & 3;
            double* k = xi.k;
            double z = k[0];
            const double r = unit(k[1]), sh = unit(k[2]), top = double(l.buf.size() - 3), mx = 2 * sh - 1;
            const double fb = mode == 2 ? (mx < 0 ? -0.9 : 0.9) * r : (mode == 1 ? -0.985 : 0.985) * r;
            const double dm = 1 - 0.92 * sh, mg = 1 / (1 + std::fabs(mx)), og = std::sqrt(1 - fb * fb * 0.9);
            double* c = cacheOf(xi); // (the Hz and rate the delay was worked out from, and the delay: kept from call to call)
            double D = c[1];
            for (int i = 0; i < m; ++i) {
                const double f = hz[i];
                if (!(f == c[0] && sr == c[2])) {
                    c[0] = f; c[2] = sr;
                    double dd = mode == 1 ? sr / (2 * f) : sr / f; // (COMB -: its pitch the cutoff's, half the delay with the sign turned)
                    D = c[1] = !(dd >= 1) ? 1 : dd > top ? top : dd;
                }
                const double t = l.tap(D, 0), x = a[i];
                double v, out;
                if (mode == 2) { v = x + fb * t; out = (x + mx * t) * mg; }
                else { z += (t - z) * dm; v = x + fb * tanhD(z); out = v * og; }
                lineWrite(l, std::fabs(v) < 1e-15 ? 0 : v);
                d[i] = out;
            }
            k[0] = std::fabs(z) < 1e-30 ? 0 : z;
            break;
        }
        case BSVF: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            const int mode = (int(im) >> 8) & 7;
            const bool clean_ = (int(im) >> 11) & 1, ring = (int(im) >> 12) & 1;
            double* k = xi.k;
            double s0 = k[0], s1 = k[1];
            const double sh = unit(k[2]), mg = 1 / (sh > 0.5 ? sh : 1 - sh), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            double* c = cacheOf(xi); // (Hz, resonance, rate; a1, a2, a3, k: kept from call to call)
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    const double g = tanP(f * w), kk = svfDamp(r, ring), a1 = 1 / (1 + g * (g + kk));
                    c[3] = a1; c[4] = g * a1; c[5] = g * c[4]; c[6] = kk;
                }
                const double x = a[i], v3 = x - s1, v1 = c[3] * s0 + c[4] * v3, v2 = s1 + c[4] * s0 + c[5] * v3;
                s0 = clean_ ? 2 * v1 - s0 : ring ? svfHold(2 * v1 - s0) : 2.5 * csatD((2 * v1 - s0) * 0.4); // (the band integrator's soft clip; clean: none)
                s1 = 2 * v2 - s1;
                const double lp = v2, bp = v1, hp = x - c[6] * bp - lp;
                d[i] = mode == 0 ? lp : mode == 1 ? bp : mode == 2 ? hp : mode == 3 ? lp + hp : ((1 - sh) * lp + sh * hp) * mg;
            }
            k[0] = std::fabs(s0) < 1e-30 ? 0 : s0;
            k[1] = std::fabs(s1) < 1e-30 ? 0 : s1;
            break;
        }
        case BDIODE: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            double* k = xi.k;
            double z0 = k[0], z1 = k[1], z2 = k[2], z3 = k[3], z4 = k[4];
            const double thin = unit(k[5]), drive = k[6], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            // (I - g M) y = s + g e1 u, M tridiagonal: the elimination's factors, and the answer for u = 1; worked out
            // again only when the cutoff or the resonance moves
            double lf = 0, lr = 0, i1 = 0, i2 = 0, i3 = 0, i4 = 0, c1 = 0, c2 = 0, c3 = 0, o = 0, q8 = 0, q9 = 0, q10 = 0, q11 = 0, Gh = 0, Kh = 0, og = 0, iu = 0;
            bool have = false;
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!have || f != lf || r != lr) {
                    lf = f; lr = r; have = true;
                    f = !(f >= low) ? low : f > top ? top : f;
                    const double g = tanP(f * w), gd = g / 1.195, dg = 1 + 2 * gd;
                    o = -gd;
                    i1 = 1 / dg; c1 = o * i1;
                    i2 = 1 / (dg - o * c1); c2 = o * i2;
                    i3 = 1 / (dg - o * c2); c3 = o * i3;
                    i4 = 1 / (1 + gd - o * c3);
                    const double r1 = gd * i1, r2 = -o * r1 * i2, r3 = -o * r2 * i3, r4 = -o * r3 * i4;
                    q11 = r4; q10 = r3 - c3 * q11; q9 = r2 - c2 * q10; q8 = r1 - c1 * q9;
                    const double gh = g * 0.6 * thin;
                    Gh = gh / (1 + gh); Kh = 18.4 * 1.04 * unit(r) * (1 - Gh); og = 1 + Kh * 0.35; iu = 1 / (1 + Kh * q11);
                }
                const double p1 = z0 * i1, p2 = (z1 - o * p1) * i2, p3 = (z2 - o * p2) * i3, p4 = (z3 - o * p3) * i4;
                const double s4 = p4, s3 = p3 - c3 * s4, s2 = p2 - c2 * s3, s1 = p1 - c1 * s2;
                const double u = tanhD((a[i] * drive - Kh * (s4 - z4)) * iu);
                const double y1 = s1 + u * q8, y2 = s2 + u * q9, y3 = s3 + u * q10, y4 = s4 + u * q11;
                z0 = 2 * y1 - z0; z1 = 2 * y2 - z1; z2 = 2 * y3 - z2; z3 = 2 * y4 - z3;
                const double v = (y4 - z4) * Gh, yh = v + z4;
                z4 = yh + v;
                d[i] = y4 * og;
            }
            double* zs[5] = { &z0, &z1, &z2, &z3, &z4 };
            for (int q = 0; q < 5; ++q) k[q] = std::fabs(*zs[q]) < 1e-30 ? 0 : *zs[q];
            break;
        }
        case BUP: {
            const int code = int(im);
            double x[CHUNK], y[CHUNK];
            if (code == 0) {
                double* k = xi.k;
                for (int i = 0; i < m; ++i) x[i] = a[i]; // (d may be a: twice as long)
                for (int i = 0; i < m; ++i) { d[2 * i] = hbPath(x[i], k, 0); d[2 * i + 1] = hbPath(x[i], k + 6, 1); }
                for (int q = 0; q < 12; ++q) if (std::fabs(k[q]) < 1e-30) k[q] = 0;
                break;
            }
            double* s = static_cast<double*>(xi.p);
            if (code <= 2) { // (spec 74) x4, x8: half-bands in cascade, each doubling
                int nn = m;
                for (int i = 0; i < m; ++i) x[i] = a[i];
                for (int st = 0; st <= code; ++st, nn *= 2) {
                    double* o = st == code ? d : y;
                    hbUp(s + 13 * st, x, nn, o);
                    flush(s + 13 * st, 13);
                    if (st < code) for (int i = 0; i < 2 * nn; ++i) x[i] = y[i];
                }
                break;
            }
            // (spec 74) /2, /4: a half-band (two) taking every other sample, on the samples' place since reset (tick)
            const bool four = code == 4;
            int k = 0;
            for (int i = 0; i < m; ++i) { // (in place is safe: d[k] written after a[i] is read, k <= i)
                const uint32_t c = tick + uint32_t(i);
                double v = a[i];
                if (c & 1) { s[12] = v; continue; }
                v = 0.5 * (hbPath(v, s, 0) + hbPath(s[12], s + 6, 1));
                if (four) {
                    if ((c >> 1) & 1) { s[25] = v; continue; }
                    v = 0.5 * (hbPath(v, s + 13, 0) + hbPath(s[25], s + 19, 1));
                }
                d[k++] = v;
            }
            flush(s, 26);
            mlo = k;
            break;
        }
        case BDOWN: {
            const int code = int(im);
            if (code == 0) {
                double* k = xi.k;
                for (int i = 0; i < m; ++i) { // (in place is safe: sample i written after 2i and 2i + 1 are read)
                    const double e = a[2 * i], od = a[2 * i + 1];
                    d[i] = 0.5 * (hbPath(e, k, 0) + hbPath(k[12], k + 6, 1));
                    k[12] = od;
                }
                for (int q = 0; q < 13; ++q) if (std::fabs(k[q]) < 1e-30) k[q] = 0;
                break;
            }
            double* s = static_cast<double*>(xi.p);
            double x[CHUNK], y[CHUNK];
            if (code <= 2) { // (spec 74) x4, x8: down a half-band at a time, from the top
                int nn = m << (code + 1);
                for (int i = 0; i < nn; ++i) x[i] = a[i];
                for (int st = 0; st <= code; ++st) {
                    nn /= 2;
                    double* o = st == code ? d : y;
                    hbDown(s + 13 * st, x, nn, o);
                    flush(s + 13 * st, 13);
                    if (st < code) for (int i = 0; i < nn; ++i) x[i] = y[i];
                }
                break;
            }
            // (spec 74) /2, /4: each sample taken (where BUP took one) made two or four by the half-bands, played in turn
            const bool four = code == 4;
            const uint32_t msk = four ? 3 : 1;
            double* const qv = s + 39;
            const int nl_ = mlo;
            for (int i = 0; i < nl_; ++i) x[i] = a[i];
            int k = 0;
            for (int i = 0; i < m; ++i) {
                const uint32_t c = tick + uint32_t(i);
                if ((c & msk) == 0) {
                    const double v = k < nl_ ? x[k++] : 0;
                    if (!four) { qv[0] = hbPath(v, s, 0); qv[1] = hbPath(v, s + 6, 1); }
                    else {
                        const double m0 = hbPath(v, s + 13, 0), m1 = hbPath(v, s + 19, 1);
                        qv[0] = hbPath(m0, s, 0); qv[1] = hbPath(m0, s + 6, 1); qv[2] = hbPath(m1, s, 0); qv[3] = hbPath(m1, s + 6, 1);
                    }
                }
                d[i] = qv[c & msk];
            }
            flush(s, 26);
            break;
        }
        case TREAD: {
            const Prog::Table& t = *static_cast<const Prog::Table*>(xi.p);
            const float* T = t.data->data();
            const int fr = t.frames, np = int(t.data->size()), len = np / fr, mode = (int(im) >> 4) & 3;
            for (int i = 0; i < m; ++i) {
                if (mode == 0) { // a cycle: phase a (wrapped), frame b (0..1, between frames)
                    double ph = a[i] - std::floor(a[i]);
                    if (!(ph >= 0 && ph < 1)) ph = 0;
                    const double xp = ph * len, yf = unit(b[i]) * (fr - 1);
                    int p0 = int(xp), f0 = int(yf);
                    if (p0 >= len) p0 = len - 1;
                    if (f0 >= fr - 1) f0 = fr > 1 ? fr - 2 : 0;
                    const int p1 = p0 + 1 == len ? 0 : p0 + 1, f1 = fr > 1 ? f0 + 1 : 0;
                    const double fx = xp - p0, fy = yf - f0;
                    const float* r0 = T + f0 * len;
                    const float* r1 = T + f1 * len;
                    const double v0 = r0[p0] + (double(r0[p1]) - r0[p0]) * fx, v1 = r1[p0] + (double(r1[p1]) - r1[p0]) * fx;
                    d[i] = v0 + (v1 - v0) * fy;
                } else { // a place in points: once (silent outside) or looped
                    double xp = a[i];
                    if (mode == 2) { xp -= std::floor(xp / np) * np; if (!(xp >= 0 && xp < np)) xp = 0; }
                    if (!(xp >= 0 && xp <= np - 1)) { d[i] = 0; continue; }
                    const int p0 = int(xp), p1 = p0 + 1 < np ? p0 + 1 : mode == 2 ? 0 : p0;
                    d[i] = T[p0] + (double(T[p1]) - T[p0]) * (xp - p0);
                }
            }
            break;
        }
        // ---- BENV and the second input, clock, band bank (BDIV..KFN, QVAR, QBP handled inline in execSwitch/exec<1>)
        case BENV: {
            double* k = xi.k;
            double e = k[0];
            const double up = k[1], dn = k[2];
            if (im != 0) for (int i = 0; i < m; ++i) { e = a[i] > e ? a[i] : e * dn; d[i] = e; }
            else for (int i = 0; i < m; ++i) { e += (a[i] - e) * (a[i] > e ? up : dn); d[i] = e; }
            k[0] = std::fabs(e) < 1e-30 ? 0 : e;
            break;
        }
        case BSIDE: { // (read every sample: never hoisted, never kept)
            const float* sd = side;
            if (im != 0) { const double v = sd ? 1.0 : 0.0; for (int i = 0; i < m; ++i) d[i] = v; }
            else if (sd) for (int i = 0; i < m; ++i) d[i] = double(sd[i0 + i]);
            else for (int i = 0; i < m; ++i) d[i] = 0;
            break;
        }
        case BRECV: for (int i = 0; i < m; ++i) d[i] = double(auxIn[int(im)]); break;
        case BSEND: auxOut[int(im)] = float(a[m - 1]); break;
        case BCLOCK: { // (the transport, read every chunk: never hoisted)
            double* k = xi.k;
            const double nb = std::max(k[0], 1.0 / 16);
            const bool go = running || im == 0;
            const double p0 = running ? pos16 + inc16 * i0 : k[3], st = go ? inc16 : 0;
            for (int i = 0; i < m; ++i) {
                const double c = (p0 + st * i) / (4 * nb);
                d[i] = im == 2 && (!running || c < 0) ? -1 : c - std::floor(c);
            }
            const double pos = p0 + st * (m - 1), c = pos / (4 * nb);
            k[1] = std::floor(c); k[2] = std::floor(pos / 4);
            k[3] = go ? pos + inc16 : pos;
            break;
        }
        case VBANK: {
            const int n = xi.n, st = (im >= 64) ? 2 : 1;
            double* s0 = static_cast<double*>(xi.p);
            double* co = s0 + 4;
            double* z = co + 3 * n;
            const double* kb3 = &K[in.b];
            const double lo = std::clamp(kb3[0], 10.0, sr * 0.45), hi = std::clamp(kb3[1], 10.0, sr * 0.45), q = std::clamp(kb3[2], 0.1, 40.0);
            if (s0[0] != lo || s0[1] != hi || s0[2] != q || s0[3] != sr) { // (designed again only when it moves)
                s0[0] = lo; s0[1] = hi; s0[2] = q; s0[3] = sr;
                for (int l = 0; l < n; ++l) {
                    const double hz = n > 1 ? lo * s88m::pow(hi / lo, double(l) / (n - 1)) : lo;
                    const double w = 2 * RPI * hz / sr, al = s88m::sin(w) / (2 * q), a0 = 1 + al;
                    co[3 * l] = al / a0; co[3 * l + 1] = -2 * s88m::cos(w) / a0; co[3 * l + 2] = (1 - al) / a0;
                }
            }
            for (int l = 0; l < n; ++l) {
                const double b0 = co[3 * l], a1 = co[3 * l + 1], a2 = co[3 * l + 2];
                double* y = vreg(in.d, l);
                const double* x = a;
                for (int g = 0; g < st; ++g) {
                    double z1 = z[(l * st + g) * 2], z2 = z[(l * st + g) * 2 + 1];
                    for (int i = 0; i < m; ++i) { // (transposed direct form II; b1 0, b2 -b0)
                        const double xi0 = x[i], yi = b0 * xi0 + z1;
                        z1 = z2 - a1 * yi;
                        z2 = -b0 * xi0 - a2 * yi;
                        y[i] = yi;
                    }
                    z[(l * st + g) * 2] = std::isfinite(z1) ? z1 : 0; z[(l * st + g) * 2 + 1] = std::isfinite(z2) ? z2 : 0;
                    x = y;
                }
            }
            break;
        }
        case VENV: {
            const int n = xi.n;
            double* e = static_cast<double*>(xi.p);
            const double up = K[in.b], dn = K[in.b + 1];
            for (int l = 0; l < n; ++l) {
                const double* x = vreg(in.a, l);
                double* y = vreg(in.d, l);
                double v = e[l];
                for (int i = 0; i < m; ++i) { const double ax = std::fabs(x[i]); v += (ax - v) * (ax > v ? up : dn); y[i] = v; }
                e[l] = std::isfinite(v) && std::fabs(v) > 1e-30 ? v : 0;
            }
            break;
        }
        case VMUL:
            for (int l = 0; l < xi.n; ++l) { const double* x = vreg(in.a, l); const double* w = vreg(in.b, l); double* y = vreg(in.d, l); for (int i = 0; i < m; ++i) y[i] = x[i] * w[i]; }
            break;
        case VROT: {
            const int n = xi.n;
            const double r = std::round(kb);
            const int sh = std::isfinite(r) ? int(std::fmod(std::fmod(r, n) + n, n)) : 0;
            for (int l = 0; l < n; ++l) std::memcpy(vreg(in.d, l), vreg(in.a, (l + sh) % n), sizeof(double) * size_t(m));
            break;
        }
        case VMIX: {
            const int n = xi.n;
            if (im == 0) {
                for (int i = 0; i < m; ++i) d[i] = 0;
                for (int l = 0; l < n; ++l) { const double* x = vreg(in.a, l); for (int i = 0; i < m; ++i) d[i] += x[i]; }
                break;
            }
            double* dr = xi.x[1];
            double* g = static_cast<double*>(xi.p);
            double tl[CHUNK], tr[CHUNK];
            for (int i = 0; i < m; ++i) tl[i] = tr[i] = 0;
            for (int l = 0; l < n; ++l) {
                const double pk = K[in.b + l], pn = std::clamp(std::isfinite(pk) ? pk : 0.0, -1.0, 1.0), th = (pn + 1) * RPI / 4;
                const double gl_ = s88m::cos(th) * 1.4142135623730951, gr = s88m::sin(th) * 1.4142135623730951;
                const double gl0 = g[2 * l], gr0 = g[2 * l + 1], dl = (gl_ - gl0) / m, dg = (gr - gr0) / m;
                const double* x = vreg(in.a, l);
                for (int i = 0; i < m; ++i) { tl[i] += x[i] * (gl0 + dl * (i + 1)); tr[i] += x[i] * (gr0 + dg * (i + 1)); }
                g[2 * l] = gl_; g[2 * l + 1] = gr;
            }
            for (int i = 0; i < m; ++i) { d[i] = tl[i]; dr[i] = tr[i]; }
            break;
        }
        case VLANE: { const double* x = vreg(in.a, int(im)); for (int i = 0; i < m; ++i) d[i] = x[i]; break; }
        // ---- (49.6) the frame instructions: each one's state its own (FrameMem, by its place), never hoisted
        case FFT: case IFFT: case FBAND: case FCURVE: case FFREEZE: case FBLUR: case FSHIFT: case FMORPH: case FKEEP: case FROBOT: case FVOCODE: case CONV:
            if (fm) frameRun(*fm, size_t(xi.insIdx), in, B, K, m);
            break;
        default: break;
    }
}

template <int M>
void Machine::execSwitch(Dec* it, Dec* const end, int mm, double bpm, double pos16, double inc16, int i0) {
    for (; it != end; ++it) {
        Dec& xi = *it;
        const int m = (M == 1) ? 1 : (M == CHUNK && xi.os == 0) ? CHUNK : (inReg ? 1 : xi.os == 0 ? (M ? M : mm) : xi.os <= 3 ? (M ? M : mm) << xi.os : mlo);
        switch (xi.op) {
        case NOP: break;
        case KSET: *xi.kd = xi.imm; break;
        case KMOV: *xi.kd = *xi.ka; break;
        case KADD: *xi.kd = *xi.ka + *xi.kb; break;
        case KSUB: *xi.kd = *xi.ka - *xi.kb; break;
        case KMUL: *xi.kd = *xi.ka * *xi.kb; break;
        case KDIV: { const double kb = *xi.kb; *xi.kd = kb == 0 ? 0 : *xi.ka / kb; break; }
        case KMIN: *xi.kd = std::min(*xi.ka, *xi.kb); break;
        case KMAX: *xi.kd = std::max(*xi.ka, *xi.kb); break;
        case KADDI: *xi.kd = *xi.ka + xi.imm; break;
        case KMULI: *xi.kd = *xi.ka * xi.imm; break;
        case KPOW: { const double ka = *xi.ka; *xi.kd = ka < 0 ? 0 : s88m::pow(ka, *xi.kb); break; }
        case KSIN: *xi.kd = sin2pi(*xi.ka); break;
        case KFLOOR: *xi.kd = std::floor(*xi.ka); break;
        case KCMP: *xi.kd = compareValues(*xi.ka, *xi.kb, int(xi.imm)); break;
        case KSEL: if (*xi.kb > 0.5) *xi.kd = *xi.ka; break;
        case KIFNEG: if (*xi.kd < 0) *xi.kd = *xi.ka; break;
        case KLEN: *xi.kd = double(L[pr.code[xi.insIdx].a].buf.size()); break;
        case KLAST: if constexpr (M == 1) { *xi.kd = xi.a[0]; } else if (m > 0) { *xi.kd = xi.a[m - 1]; } break;
        case QLP: { const double sr = srate * SR_SCALE[xi.os]; const double s = perNote(live, sr, hertz); Q[pr.code[xi.insIdx].d].lowpass(*xi.ka * s, xi.imm, sr * s); break; }
        case QHP: { const double sr = srate * SR_SCALE[xi.os]; const double s = perNote(live, sr, hertz); Q[pr.code[xi.insIdx].d].highpass(*xi.ka * s, xi.imm, sr * s); break; }
        case QAP: { const double sr = srate * SR_SCALE[xi.os]; const double s = perNote(live, sr, hertz); Q[pr.code[xi.insIdx].d].allpass(*xi.ka * s, xi.imm, sr * s); break; }
        case QBP: { const double sr = srate * SR_SCALE[xi.os]; const double s = perNote(live, sr, hertz); bandpass(Q[pr.code[xi.insIdx].d], *xi.ka * s, xi.imm, sr * s); break; }
        case QVAR: {
            const double sr = srate * SR_SCALE[xi.os], q = std::clamp(*xi.kb, .1, 128.), s = perNote(live, sr, hertz), ka = *xi.ka;
            const int dIdx = pr.code[xi.insIdx].d, im = int(xi.imm);
            if (im == 0) Q[dIdx].lowpass(ka * s, q, sr * s);
            else if (im == 1) Q[dIdx].highpass(ka * s, q, sr * s);
            else if (im == 2) Q[dIdx].allpass(ka * s, q, sr * s);
            else bandpass(Q[dIdx], ka * s, q, sr * s);
            break;
        }
        case KFN: *xi.kd = fn(int(xi.imm), *xi.ka); break;
        case KNOTE: { const double im = xi.imm; *xi.kd = im == 2 ? double(trackNote) : im != 0 ? vel : gate; break; }
        case SATURATE: {
            *xi.d = *xi.ka;
            const Dec& clip = *++it;
            *clip.d = padeTanh(float(*clip.a));
            const Dec& read = *++it;
            *read.kd = *read.a;
            continue;
        }
        case COMPARE: {
            *xi.kd = *xi.ka - *xi.kb;
            const Dec& test = *++it;
            if (*test.kd < 0) *test.kd = *test.ka;
            const Dec& cap = *++it;
            *cap.kd = std::min(*cap.ka, *cap.kb);
            const Dec& scale = *++it;
            *scale.kd = *scale.ka * scale.imm;
            continue;
        }
        case POLY_STEP: {
            *xi.kd = *xi.ka * *xi.kb;
            const Dec& add = *++it;
            *add.kd = *add.ka + add.imm;
            continue;
        }
        case MUL_SUB_SUB_MUL: {
            *xi.kd = *xi.ka * *xi.kb;
            const Dec& first = *++it;
            *first.kd = *first.ka - *first.kb;
            const Dec& second = *++it;
            *second.kd = *second.ka - *second.kb;
            const Dec& last = *++it;
            *last.kd = *last.ka * *last.kb;
            continue;
        }
        case MUL_ADD_ADD: {
            *xi.kd = *xi.ka * *xi.kb;
            const Dec& first = *++it;
            *first.kd = *first.ka + *first.kb;
            const Dec& last = *++it;
            *last.kd = *last.ka + *last.kb;
            continue;
        }
        case SUB_MUL_ADD:
            *xi.kd = *xi.ka - *xi.kb;
            ++it;
            [[fallthrough]];
        case MUL_ADD: {
            const Dec& mul = *it;
            *mul.kd = *mul.ka * *mul.kb;
            const Dec& add = *++it;
            *add.kd = *add.ka + *add.kb;
            continue;
        }
        case TAP_LAST: {
            const double v = L[pr.code[xi.insIdx].b].tap(*xi.a, 0);
            *xi.d = v;
            *(++it)->kd = v;
            continue;
        }
        case FILL_WRITE: {
            const double ka = *xi.ka;
            *xi.d = ka;
            lineWrite(L[pr.code[(++it)->insIdx].d], ka);
            continue;
        }
        case BMAD: {
            if constexpr (M == 1) {
                const double vt = *xi.a * *xi.b;
                const double vd = vt + *xi.x[0];
                if (xi.flags & FLAG_WRITE_T1) *xi.x[1] = vt;
                *xi.d = vd;
            } else if ((xi.flags & (FLAG_DISJOINT | FLAG_WRITE_T1)) == FLAG_DISJOINT) {
                blkMadFast(xi.d, xi.a, xi.b, xi.x[0], m);
            } else {
                blkMadWrite(xi.d, xi.x[1], xi.a, xi.b, xi.x[0], (xi.flags & FLAG_WRITE_T1) != 0, m);
            }
            ++it;
            continue;
        }
        case BSCALE_ADD: {
            const double k = (xi.flags & FLAG_IMM_K) ? xi.imm : *xi.kb;
            if constexpr (M == 1) {
                const double vt = *xi.a * k;
                const double vd = vt + *xi.b;
                if (xi.flags & FLAG_WRITE_T1) *xi.x[1] = vt;
                *xi.d = vd;
            } else if ((xi.flags & (FLAG_DISJOINT | FLAG_WRITE_T1)) == FLAG_DISJOINT) {
                blkScaleAddFast(xi.d, xi.a, k, xi.b, m);
            } else {
                blkScaleAddWrite(xi.d, xi.x[1], xi.a, k, xi.b, (xi.flags & FLAG_WRITE_T1) != 0, m);
            }
            ++it;
            continue;
        }
        case BLERP: {
            if constexpr (M == 1) {
                const double va = *xi.a, v1 = *xi.b - va;
                const double k = (xi.flags & FLAG_IMM_K) ? *xi.x[0] : *xi.kb;
                const double v2 = v1 * k, vd = va + v2;
                if (xi.flags & FLAG_WRITE_T1) *xi.x[1] = v1;
                if (xi.flags & FLAG_WRITE_T2) *xi.x[2] = v2;
                *xi.d = vd;
            } else if (xi.flags & FLAG_IMM_K) {
                if ((xi.flags & (FLAG_DISJOINT | FLAG_WRITE_T1 | FLAG_WRITE_T2)) == FLAG_DISJOINT) blkLerpFastB(xi.d, xi.a, xi.b, xi.x[0], m);
                else blkLerpWriteB(xi.d, xi.x[1], xi.x[2], xi.a, xi.b, xi.x[0], (xi.flags & FLAG_WRITE_T1) != 0, (xi.flags & FLAG_WRITE_T2) != 0, m);
            } else {
                const double k = *xi.kb;
                if ((xi.flags & (FLAG_DISJOINT | FLAG_WRITE_T1 | FLAG_WRITE_T2)) == FLAG_DISJOINT) blkLerpFastK(xi.d, xi.a, xi.b, k, m);
                else blkLerpWriteK(xi.d, xi.x[1], xi.x[2], xi.a, xi.b, k, (xi.flags & FLAG_WRITE_T1) != 0, (xi.flags & FLAG_WRITE_T2) != 0, m);
            }
            it += 2;
            continue;
        }
        case BSET:
            if constexpr (M == 1) { *xi.d = xi.imm; } else { blkSet(xi.d, xi.imm, m); }
            break;
        case BK:
            if constexpr (M == 1) { *xi.d = *xi.ka; } else { blkSet(xi.d, *xi.ka, m); }
            break;
        case BMOV:
            if constexpr (M == 1) { *xi.d = *xi.a; } else if (xi.d != xi.a) { std::memcpy(xi.d, xi.a, size_t(m) * sizeof(double)); }
            break;
        case BADD:
            if constexpr (M == 1) { *xi.d = *xi.a + *xi.b; } else if (xi.flags & FLAG_DISJOINT) { blkAddDisjoint(xi.d, xi.a, xi.b, m); } else { blkAddAliased(xi.d, xi.a, xi.b, m); }
            break;
        case BSUB:
            if constexpr (M == 1) { *xi.d = *xi.a - *xi.b; } else if (xi.flags & FLAG_DISJOINT) { blkSubDisjoint(xi.d, xi.a, xi.b, m); } else { blkSubAliased(xi.d, xi.a, xi.b, m); }
            break;
        case BMUL:
            if constexpr (M == 1) { *xi.d = *xi.a * *xi.b; } else if (xi.flags & FLAG_DISJOINT) { blkMulDisjoint(xi.d, xi.a, xi.b, m); } else { blkMulAliased(xi.d, xi.a, xi.b, m); }
            break;
        case BADDK:
            if constexpr (M == 1) { *xi.d = *xi.a + *xi.kb; } else if (xi.flags & FLAG_DISJOINT) { blkAddKDisjoint(xi.d, xi.a, *xi.kb, m); } else { blkAddKAliased(xi.d, xi.a, *xi.kb, m); }
            break;
        case BMULK:
            if constexpr (M == 1) { *xi.d = *xi.a * *xi.kb; } else if (xi.flags & FLAG_DISJOINT) { blkMulKDisjoint(xi.d, xi.a, *xi.kb, m); } else { blkMulKAliased(xi.d, xi.a, *xi.kb, m); }
            break;
        case BADDI:
            if constexpr (M == 1) { *xi.d = *xi.a + xi.imm; } else if (xi.flags & FLAG_DISJOINT) { blkAddKDisjoint(xi.d, xi.a, xi.imm, m); } else { blkAddKAliased(xi.d, xi.a, xi.imm, m); }
            break;
        case BMULI:
            if constexpr (M == 1) { *xi.d = *xi.a * xi.imm; } else if (xi.flags & FLAG_DISJOINT) { blkMulKDisjoint(xi.d, xi.a, xi.imm, m); } else { blkMulKAliased(xi.d, xi.a, xi.imm, m); }
            break;
        case BMIN:
            if constexpr (M == 1) { *xi.d = std::min(*xi.a, *xi.b); } else if (xi.flags & FLAG_DISJOINT) { blkMinDisjoint(xi.d, xi.a, xi.b, m); } else { blkMinAliased(xi.d, xi.a, xi.b, m); }
            break;
        case BMAX:
            if constexpr (M == 1) { *xi.d = std::max(*xi.a, *xi.b); } else if (xi.flags & FLAG_DISJOINT) { blkMaxDisjoint(xi.d, xi.a, xi.b, m); } else { blkMaxAliased(xi.d, xi.a, xi.b, m); }
            break;
        case BCLIP: {
            const double c = std::fabs(xi.imm);
            if constexpr (M == 1) { *xi.d = std::clamp(*xi.a, -c, c); } else if (xi.flags & FLAG_DISJOINT) { blkClipDisjoint(xi.d, xi.a, c, m); } else { blkClipAliased(xi.d, xi.a, c, m); }
            break;
        }
        case BABS:
            if constexpr (M == 1) { *xi.d = std::fabs(*xi.a); } else if (xi.flags & FLAG_DISJOINT) { blkAbsDisjoint(xi.d, xi.a, m); } else { blkAbsAliased(xi.d, xi.a, m); }
            break;
        case BTANH:
            if constexpr (M == 1) { *xi.d = padeTanh(float(*xi.a)); } else if (xi.flags & FLAG_DISJOINT) { blkTanhDisjoint(xi.d, xi.a, m); } else { blkTanhAliased(xi.d, xi.a, m); }
            break;
        case BSAT:
            if constexpr (M == 1) { *xi.d = sat3(float(*xi.a)); } else if (xi.flags & FLAG_DISJOINT) { blkSatDisjoint(xi.d, xi.a, m); } else { blkSatAliased(xi.d, xi.a, m); }
            break;
        case BCMP:
            if constexpr (M == 1) { *xi.d = compareValues(*xi.a, *xi.b, int(xi.imm)); } else if (xi.flags & FLAG_DISJOINT) { blkCmpDisjoint(xi.d, xi.a, xi.b, int(xi.imm), m); } else { blkCmpAliased(xi.d, xi.a, xi.b, int(xi.imm), m); }
            break;
        case BSIN: { double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = sin2pi(a[i]); break; }
        case BDIV:
            if constexpr (M == 1) { const double vb = *xi.b; *xi.d = vb == 0 ? 0 : *xi.a / vb; } else { double* const d = xi.d; const double* const a = xi.a; const double* const b = xi.b; for (int i = 0; i < m; ++i) d[i] = b[i] == 0 ? 0 : a[i] / b[i]; }
            break;
        case BFLOOR:
            if constexpr (M == 1) { *xi.d = std::floor(*xi.a); } else { double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = std::floor(a[i]); }
            break;
        case BROUND:
            if constexpr (M == 1) { *xi.d = std::round(*xi.a); } else { double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = std::round(a[i]); }
            break;
        case BSEL: {
            const double* const c = xi.x[0];
            if constexpr (M == 1) { *xi.d = *c > 0.5 ? *xi.a : *xi.b; } else { double* const d = xi.d; const double* const a = xi.a; const double* const b = xi.b; for (int i = 0; i < m; ++i) d[i] = c[i] > 0.5 ? a[i] : b[i]; }
            break;
        }
        case BFN: {
            const int k = int(xi.imm);
            if constexpr (M == 1) { *xi.d = fn(k, *xi.a); } else { double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = fn(k, a[i]); }
            break;
        }
        case BAND: { double* const d = xi.d; const double* const a = xi.a; const double* const b = xi.b; for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 && b[i] > 0.5 ? 1 : 0; break; }
        case BOR:  { double* const d = xi.d; const double* const a = xi.a; const double* const b = xi.b; for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 || b[i] > 0.5 ? 1 : 0; break; }
        case BGT:  { double* const d = xi.d; const double* const a = xi.a; const double* const b = xi.b; for (int i = 0; i < m; ++i) d[i] = a[i] > b[i] ? 1 : 0; break; }
        case BPHASE: {
            double& ph = K[pr.code[xi.insIdx].a];
            const double kb = *xi.kb;
            double* const d = xi.d;
            for (int i = 0; i < m; ++i) { ph += kb; if (ph >= 1) ph -= 1; d[i] = ph; }
            if (!(ph >= 0 && ph < 1)) ph = 0;
            break;
        }
        case BSLIDE: {
            const double ka = *xi.ka, kb = *xi.kb, delta = kb - ka;
            double* const d = xi.d;
            for (int i = 0; i < m; ++i) d[i] = ka + delta * (double(i0 + i + 1) / renderLength);
            if (i0 + m == renderLength) { d[m - 1] = kb; K[pr.code[xi.insIdx].a] = kb; }
            break;
        }
        case BGLIDE: {
            double& g = K[pr.code[xi.insIdx].a];
            const double kb = *xi.kb, im = xi.imm;
            double* const d = xi.d;
            for (int i = 0; i < m; ++i) { g += (kb - g) * im; d[i] = g; }
            break;
        }
        case BNOISE: {
            const int r = pr.code[xi.insIdx].a;
            const double v = K[r];
            uint32_t s = v >= 0 && v < 4294967296.0 ? uint32_t(v) : 0u;
            double* const d = xi.d;
            for (int i = 0; i < m; ++i) { s = s * 1664525u + 1013904223u; d[i] = double(s >> 8) / double(1 << 23) - 1; }
            K[r] = double(s);
            break;
        }
        case BLAG: {
            double& g = K[pr.code[xi.insIdx].b];
            const double im = xi.imm;
            double* const d = xi.d;
            const double* const a = xi.a;
            for (int i = 0; i < m; ++i) { g += (a[i] - g) * im; d[i] = g; }
            break;
        }
        case BQGATE: {
            Biquad& filter = Q[pr.code[xi.insIdx].b];
            const int channel = int(xi.imm) >> 4;
            double* const d = xi.d;
            const double* const a = xi.a;
            const double* const gt = xi.x[0];
            for (int i = 0; i < m; ++i) d[i] = gt[i] > 0 ? filter.run(float(a[i]), channel) : a[i];
            break;
        }
        case BQ: {
            Biquad& q = Q[pr.code[xi.insIdx].b];
            const int c = xi.imm != 0 ? 1 : 0;
            double* const d = xi.d;
            const double* const a = xi.a;
            for (int i = 0; i < m; ++i) d[i] = q.run(float(a[i]), c);
            break;
        }
        case DCUBIC: { const Line& l = L[pr.code[xi.insIdx].b]; double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = l.cubic(a[i], size_t(i)); break; }
        case DTAP:   { const Line& l = L[pr.code[xi.insIdx].b]; double* const d = xi.d; const double* const a = xi.a; for (int i = 0; i < m; ++i) d[i] = l.tap(a[i], size_t(i)); break; }
        case DWRITE: { Line& l = L[pr.code[xi.insIdx].d]; const double* const a = xi.a; for (int i = 0; i < m; ++i) lineWrite(l, a[i]); break; }
        case SAMPLE: {
            const Region& r = regs[size_t(xi.imm)];
            Dec* const e = dec.data() + r.end;
            inReg = true;
            for (int i = 0; i < m; ++i) {
                for (int q = 0; q < r.nin; ++q) S[r.in[q]] = B[r.in[q]][i];
                exec<1>(it + 1, e, 1, bpm, pos16, inc16, i0 + i);
                if (tapSink && &r == &regs.back()) tapScalar(i0 + i);
                for (int q = 0; q < r.nout; ++q) B[r.out[q]][i] = S[r.out[q]];
            }
            inReg = false;
            it = e;
            continue;
        }
        case END: break;
        default:
            execHeavy(xi, m, srate * SR_SCALE[xi.os], bpm, pos16, inc16, i0);
            break;
        }
        if (__builtin_expect(xi.f, 0)) {
            if (OPS[xi.op].scalar) { if (OPS[xi.op].d == K_KW) *xi.kd = double(float(*xi.kd)); }
            else if (xi.d) for (int i = 0, mf = xi.op == BUP ? (int(xi.imm) == 0 ? 2 * m : int(xi.imm) <= 2 ? m << (int(xi.imm) + 1) : mlo) : m; i < mf; ++i) xi.d[i] = double(float(xi.d[i]));
        }
    }
}

template <int M>
void Machine::exec(Dec* it, Dec* const end, int mm, double bpm, double pos16, double inc16, int i0) {
    execSwitch<M>(it, end, mm, bpm, pos16, inc16, i0);
}

template <>
void Machine::exec<1>(Dec* it, Dec* const end, int mm, double bpm, double pos16, double inc16, int i0) {
#if defined(__clang__) || defined(__GNUC__)
    if (it == end) return;
    static_assert(OP_COUNT == 113, "Update computed-goto table when OP_COUNT changes");
    static const void* const kDispatch[DISPATCH_COUNT] = {
        &&lbl_NOP, &&lbl_KSET, &&lbl_KMOV, &&lbl_KADD, &&lbl_KSUB, &&lbl_KMUL, &&lbl_KDIV, &&lbl_KMIN, &&lbl_KMAX, &&lbl_KADDI,
        &&lbl_KMULI, &&lbl_KPOW, &&lbl_KSIN, &&lbl_KFLOOR, &&lbl_KIFNEG, &&lbl_KLEN, &&lbl_KLAST, &&lbl_QLP, &&lbl_QHP, &&lbl_QAP,
        &&lbl_BSET, &&lbl_BK, &&lbl_BMOV, &&lbl_BADD, &&lbl_BSUB, &&lbl_BMUL, &&lbl_BADDK, &&lbl_BMULK, &&lbl_BADDI, &&lbl_BMULI,
        &&lbl_BMIN, &&lbl_BMAX, &&lbl_BCLIP, &&lbl_BABS, &&lbl_BTANH, &&lbl_BSAT, &&lbl_BSIN, &&lbl_BPHASE, &&lbl_BGLIDE, &&lbl_BNOISE,
        &&lbl_BLAG, &&lbl_BQ, &&lbl_DTAP, &&lbl_DWRITE, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_BAND, &&lbl_BOR, &&lbl_BGT, &&lbl_HEAVY, &&lbl_KNOTE, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_BDIV, &&lbl_BFLOOR, &&lbl_BROUND, &&lbl_BSEL, &&lbl_BFN,
        &&lbl_KFN, &&lbl_HEAVY, &&lbl_QBP, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_SAMPLE, &&lbl_NOP, &&lbl_QVAR, &&lbl_BSLIDE, &&lbl_KCMP, &&lbl_BCMP, &&lbl_KSEL,
        &&lbl_DCUBIC, &&lbl_BQGATE, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_HEAVY, &&lbl_HEAVY, &&lbl_HEAVY,
        &&lbl_SUB_MUL_ADD, &&lbl_MUL_ADD, &&lbl_TAP_LAST, &&lbl_FILL_WRITE, &&lbl_MUL_SUB_SUB_MUL, &&lbl_MUL_ADD_ADD,
        &&lbl_SATURATE, &&lbl_COMPARE, &&lbl_POLY_STEP, &&lbl_BMAD, &&lbl_BSCALE_ADD, &&lbl_BLERP
    };
    (void)mm;
    auto roundOne = [&](Dec& xi) {
        if (OPS[xi.op].scalar) { if (OPS[xi.op].d == K_KW) *xi.kd = double(float(*xi.kd)); }
        else if (xi.d) { *xi.d = double(float(*xi.d)); }
    };
#define MC_DISPATCH_NEXT do { if (__builtin_expect(it->f, 0)) roundOne(*it); if (++it == end) return; goto *kDispatch[it->op]; } while (0)
#define MC_DISPATCH_SKIP do { if (++it == end) return; goto *kDispatch[it->op]; } while (0)
    goto *kDispatch[it->op];

    lbl_NOP: MC_DISPATCH_SKIP;
    lbl_KSET: *it->kd = it->imm; MC_DISPATCH_NEXT;
    lbl_KMOV: *it->kd = *it->ka; MC_DISPATCH_NEXT;
    lbl_KADD: *it->kd = *it->ka + *it->kb; MC_DISPATCH_NEXT;
    lbl_KSUB: *it->kd = *it->ka - *it->kb; MC_DISPATCH_NEXT;
    lbl_KMUL: *it->kd = *it->ka * *it->kb; MC_DISPATCH_NEXT;
    lbl_KDIV: { const double kb = *it->kb; *it->kd = kb == 0 ? 0 : *it->ka / kb; } MC_DISPATCH_NEXT;
    lbl_KMIN: *it->kd = std::min(*it->ka, *it->kb); MC_DISPATCH_NEXT;
    lbl_KMAX: *it->kd = std::max(*it->ka, *it->kb); MC_DISPATCH_NEXT;
    lbl_KADDI: *it->kd = *it->ka + it->imm; MC_DISPATCH_NEXT;
    lbl_KMULI: *it->kd = *it->ka * it->imm; MC_DISPATCH_NEXT;
    lbl_KPOW: { const double ka = *it->ka; *it->kd = ka < 0 ? 0 : s88m::pow(ka, *it->kb); } MC_DISPATCH_NEXT;
    lbl_KSIN: *it->kd = sin2pi(*it->ka); MC_DISPATCH_NEXT;
    lbl_KFLOOR: *it->kd = std::floor(*it->ka); MC_DISPATCH_NEXT;
    lbl_KIFNEG: if (*it->kd < 0) *it->kd = *it->ka; MC_DISPATCH_NEXT;
    lbl_KLEN: *it->kd = double(L[pr.code[it->insIdx].a].buf.size()); MC_DISPATCH_NEXT;
    lbl_KLAST: *it->kd = it->a[0]; MC_DISPATCH_NEXT;
    lbl_QLP: { const double sr = srate * SR_SCALE[it->os], s = perNote(live, sr, hertz); Q[pr.code[it->insIdx].d].lowpass(*it->ka * s, it->imm, sr * s); } MC_DISPATCH_SKIP;
    lbl_QHP: { const double sr = srate * SR_SCALE[it->os], s = perNote(live, sr, hertz); Q[pr.code[it->insIdx].d].highpass(*it->ka * s, it->imm, sr * s); } MC_DISPATCH_SKIP;
    lbl_QAP: { const double sr = srate * SR_SCALE[it->os], s = perNote(live, sr, hertz); Q[pr.code[it->insIdx].d].allpass(*it->ka * s, it->imm, sr * s); } MC_DISPATCH_SKIP;
    lbl_QBP: { const double sr = srate * SR_SCALE[it->os], s = perNote(live, sr, hertz); bandpass(Q[pr.code[it->insIdx].d], *it->ka * s, it->imm, sr * s); } MC_DISPATCH_SKIP;
    lbl_QVAR: {
        const double sr = srate * SR_SCALE[it->os], q = std::clamp(*it->kb, .1, 128.), s = perNote(live, sr, hertz), ka = *it->ka;
        const int dIdx = pr.code[it->insIdx].d, im = int(it->imm);
        if (im == 0) Q[dIdx].lowpass(ka * s, q, sr * s);
        else if (im == 1) Q[dIdx].highpass(ka * s, q, sr * s);
        else if (im == 2) Q[dIdx].allpass(ka * s, q, sr * s);
        else bandpass(Q[dIdx], ka * s, q, sr * s);
    } MC_DISPATCH_SKIP;
    lbl_KFN: *it->kd = fn(int(it->imm), *it->ka); MC_DISPATCH_NEXT;
    lbl_KNOTE: { const double im = it->imm; *it->kd = im == 2 ? double(trackNote) : im != 0 ? vel : gate; } MC_DISPATCH_NEXT;
    lbl_KCMP: *it->kd = compareValues(*it->ka, *it->kb, int(it->imm)); MC_DISPATCH_NEXT;
    lbl_KSEL: if (*it->kb > 0.5) *it->kd = *it->ka; MC_DISPATCH_NEXT;
    lbl_BSET: *it->d = it->imm; MC_DISPATCH_NEXT;
    lbl_BK: *it->d = *it->ka; MC_DISPATCH_NEXT;
    lbl_BMOV: *it->d = *it->a; MC_DISPATCH_NEXT;
    lbl_BADD: *it->d = *it->a + *it->b; MC_DISPATCH_NEXT;
    lbl_BSUB: *it->d = *it->a - *it->b; MC_DISPATCH_NEXT;
    lbl_BMUL: *it->d = *it->a * *it->b; MC_DISPATCH_NEXT;
    lbl_BADDK: *it->d = *it->a + *it->kb; MC_DISPATCH_NEXT;
    lbl_BMULK: *it->d = *it->a * *it->kb; MC_DISPATCH_NEXT;
    lbl_BADDI: *it->d = *it->a + it->imm; MC_DISPATCH_NEXT;
    lbl_BMULI: *it->d = *it->a * it->imm; MC_DISPATCH_NEXT;
    lbl_BMIN: *it->d = std::min(*it->a, *it->b); MC_DISPATCH_NEXT;
    lbl_BMAX: *it->d = std::max(*it->a, *it->b); MC_DISPATCH_NEXT;
    lbl_BCLIP: { const double c = std::fabs(it->imm); *it->d = std::clamp(*it->a, -c, c); } MC_DISPATCH_NEXT;
    lbl_BABS: *it->d = std::fabs(*it->a); MC_DISPATCH_NEXT;
    lbl_BTANH: *it->d = padeTanh(float(*it->a)); MC_DISPATCH_NEXT;
    lbl_BSAT: *it->d = sat3(float(*it->a)); MC_DISPATCH_NEXT;
    lbl_BSIN: *it->d = sin2pi(*it->a); MC_DISPATCH_NEXT;
    lbl_BCMP: *it->d = compareValues(*it->a, *it->b, int(it->imm)); MC_DISPATCH_NEXT;
    lbl_BDIV: { const double vb = *it->b; *it->d = vb == 0 ? 0 : *it->a / vb; } MC_DISPATCH_NEXT;
    lbl_BFLOOR: *it->d = std::floor(*it->a); MC_DISPATCH_NEXT;
    lbl_BROUND: *it->d = std::round(*it->a); MC_DISPATCH_NEXT;
    lbl_BSEL: *it->d = *it->x[0] > 0.5 ? *it->a : *it->b; MC_DISPATCH_NEXT;
    lbl_BFN: *it->d = fn(int(it->imm), *it->a); MC_DISPATCH_NEXT;
    lbl_BAND: *it->d = (*it->a > 0.5 && *it->b > 0.5) ? 1.0 : 0.0; MC_DISPATCH_NEXT;
    lbl_BOR: *it->d = (*it->a > 0.5 || *it->b > 0.5) ? 1.0 : 0.0; MC_DISPATCH_NEXT;
    lbl_BGT: *it->d = (*it->a > *it->b) ? 1.0 : 0.0; MC_DISPATCH_NEXT;
    lbl_BPHASE: {
        double& ph = K[pr.code[it->insIdx].a];
        ph += *it->kb; if (ph >= 1) ph -= 1; *it->d = ph;
        if (!(ph >= 0 && ph < 1)) ph = 0;
    } MC_DISPATCH_NEXT;
    lbl_BSLIDE: {
        const double ka = *it->ka, kb = *it->kb;
        *it->d = ka + (kb - ka) * (double(i0 + 1) / renderLength);
        if (i0 + 1 == renderLength) { *it->d = kb; K[pr.code[it->insIdx].a] = kb; }
    } MC_DISPATCH_NEXT;
    lbl_BGLIDE: {
        double& g = K[pr.code[it->insIdx].a];
        g += (*it->kb - g) * it->imm; *it->d = g;
    } MC_DISPATCH_NEXT;
    lbl_BNOISE: {
        const int r = pr.code[it->insIdx].a;
        const double v = K[r];
        uint32_t s = v >= 0 && v < 4294967296.0 ? uint32_t(v) : 0u;
        s = s * 1664525u + 1013904223u;
        *it->d = double(s >> 8) / double(1 << 23) - 1;
        K[r] = double(s);
    } MC_DISPATCH_NEXT;
    lbl_BLAG: {
        double& g = K[pr.code[it->insIdx].b];
        g += (*it->a - g) * it->imm; *it->d = g;
    } MC_DISPATCH_NEXT;
    lbl_BQ: *it->d = Q[pr.code[it->insIdx].b].run(float(*it->a), it->imm != 0 ? 1 : 0); MC_DISPATCH_NEXT;
    lbl_BQGATE: *it->d = *it->x[0] > 0 ? Q[pr.code[it->insIdx].b].run(float(*it->a), int(it->imm) >> 4) : *it->a; MC_DISPATCH_NEXT;
    lbl_DCUBIC: *it->d = L[pr.code[it->insIdx].b].cubic(*it->a, 0); MC_DISPATCH_NEXT;
    lbl_DTAP: *it->d = L[pr.code[it->insIdx].b].tap(*it->a, 0); MC_DISPATCH_NEXT;
    lbl_DWRITE: lineWrite(L[pr.code[it->insIdx].d], *it->a); MC_DISPATCH_SKIP;
    lbl_SATURATE: {
        *it->d = *it->ka;
        const Dec& clip = *++it;
        *clip.d = padeTanh(float(*clip.a));
        const Dec& read = *++it;
        *read.kd = *read.a;
    } MC_DISPATCH_SKIP;
    lbl_COMPARE: {
        *it->kd = *it->ka - *it->kb;
        const Dec& test = *++it;
        if (*test.kd < 0) *test.kd = *test.ka;
        const Dec& cap = *++it;
        *cap.kd = std::min(*cap.ka, *cap.kb);
        const Dec& scale = *++it;
        *scale.kd = *scale.ka * scale.imm;
    } MC_DISPATCH_SKIP;
    lbl_POLY_STEP: {
        *it->kd = *it->ka * *it->kb;
        const Dec& add = *++it;
        *add.kd = *add.ka + add.imm;
    } MC_DISPATCH_SKIP;
    lbl_MUL_SUB_SUB_MUL: {
        *it->kd = *it->ka * *it->kb;
        const Dec& first = *++it;
        *first.kd = *first.ka - *first.kb;
        const Dec& second = *++it;
        *second.kd = *second.ka - *second.kb;
        const Dec& last = *++it;
        *last.kd = *last.ka * *last.kb;
    } MC_DISPATCH_SKIP;
    lbl_MUL_ADD_ADD: {
        *it->kd = *it->ka * *it->kb;
        const Dec& first = *++it;
        *first.kd = *first.ka + *first.kb;
        const Dec& last = *++it;
        *last.kd = *last.ka + *last.kb;
    } MC_DISPATCH_SKIP;
    lbl_SUB_MUL_ADD:
        *it->kd = *it->ka - *it->kb;
        ++it;
    lbl_MUL_ADD: {
        const Dec& mul = *it;
        *mul.kd = *mul.ka * *mul.kb;
        const Dec& add = *++it;
        *add.kd = *add.ka + *add.kb;
    } MC_DISPATCH_SKIP;
    lbl_TAP_LAST: {
        const double v = L[pr.code[it->insIdx].b].tap(*it->a, 0);
        *it->d = v;
        *(++it)->kd = v;
    } MC_DISPATCH_SKIP;
    lbl_FILL_WRITE: {
        const double ka = *it->ka;
        *it->d = ka;
        lineWrite(L[pr.code[(++it)->insIdx].d], ka);
    } MC_DISPATCH_SKIP;
    lbl_BMAD: {
        const double vt = *it->a * *it->b;
        const double vd = vt + *it->x[0];
        if (it->flags & FLAG_WRITE_T1) *it->x[1] = vt;
        *it->d = vd;
        ++it;
    } MC_DISPATCH_SKIP;
    lbl_BSCALE_ADD: {
        const double k = (it->flags & FLAG_IMM_K) ? it->imm : *it->kb;
        const double vt = *it->a * k;
        const double vd = vt + *it->b;
        if (it->flags & FLAG_WRITE_T1) *it->x[1] = vt;
        *it->d = vd;
        ++it;
    } MC_DISPATCH_SKIP;
    lbl_BLERP: {
        const double va = *it->a, v1 = *it->b - va;
        const double k = (it->flags & FLAG_IMM_K) ? *it->x[0] : *it->kb;
        const double v2 = v1 * k, vd = va + v2;
        if (it->flags & FLAG_WRITE_T1) *it->x[1] = v1;
        if (it->flags & FLAG_WRITE_T2) *it->x[2] = v2;
        *it->d = vd;
        it += 2;
    } MC_DISPATCH_SKIP;
    lbl_SAMPLE: {
        const Region& r = regs[size_t(it->imm)];
        Dec* const e = dec.data() + r.end;
        inReg = true;
        for (int q = 0; q < r.nin; ++q) S[r.in[q]] = B[r.in[q]][0];
        exec<1>(it + 1, e, 1, bpm, pos16, inc16, i0);
        if (tapSink && &r == &regs.back()) tapScalar(i0);
        for (int q = 0; q < r.nout; ++q) B[r.out[q]][0] = S[r.out[q]];
        inReg = false;
        it = e;
    } MC_DISPATCH_SKIP;
    lbl_HEAVY:
        execHeavy(*it, 1, srate * SR_SCALE[it->os], bpm, pos16, inc16, i0);
        MC_DISPATCH_NEXT;
#undef MC_DISPATCH_NEXT
#undef MC_DISPATCH_SKIP
#else
    execSwitch<1>(it, end, mm, bpm, pos16, inc16, i0);
#endif
}

// ---- a rack's lamps (RackLook.h). A scalar register is its value's own, so it is read when the sample is done; a block
// register is another's soon after, so the program stops there to be read and goes on. An instruction left out of the
// list, or worked out with the hoisted, is read where decode() keeps what it comes to
void Machine::findLook() {
    RackLook& l = *look;
    const RackLook::List& q = l.list();
    l.machine = this; l.madeOf = decoded; l.madeAt = l.turn; l.stops = l.rest = 0;
    if (!pr.ok || !regs.empty() || int(pr.code.size()) != q.size) return;
    const auto place = [&](int ins) {
        for (size_t j = 0; j < dec.size(); ++j) if (int(dec[j].insIdx) == ins) return int(j);
        return -1;
    };
    int rd[8], wr[2], nrd = 0, nwr = 0;
    int waits = 0; // (those to stop for are kept from the end of the list till they are in order)
    for (int i = 0; i < q.count; ++i) {
        const RackLook::Ask& a = q.ask[i];
        if (a.unit != 0 || a.after < 0 || a.after >= q.size || pr.code[size_t(a.after)].op != a.op) continue;
        if (!a.block) { l.at[l.rest++] = { &K[a.reg], int16_t(i), -1 }; continue; }
        int r = a.reg, till = a.after;
        const double* from = r < NBUF ? B[r] : nullptr;
        bool held = false;
        for (int w = till; w >= 0 && from != nullptr; --w) {
            const Ins& in = pr.code[size_t(w)];
            blockAccess(in, rd, nrd, wr, nwr);
            if (nwr == 0 || wr[0] != r) continue;
            const int j = place(w);
            if (j >= ncold) break;                                     // (it runs each sample)
            if (j >= 0 || in.op == BSET) { from = &cst[w]; held = true; break; }
            if (in.op == BK) { from = &K[in.a]; held = true; break; }
            if (in.op != BMOV) { from = nullptr; break; }
            r = in.a; from = B[r];                                     // (what it copied, as it stood here)
            till = w;
        }
        if (from == nullptr) continue;
        if (held) { l.at[l.rest++] = { from, int16_t(i), -1 }; continue; }
        int stop = ncold;
        while (stop < int(dec.size()) && int(dec[size_t(stop)].insIdx) <= till) ++stop;
        l.at[RackLook::MOST - ++waits] = { from, int16_t(i), int16_t(stop - ncold) };
    }
    // the stops in order, before the rest
    RackLook::At* const w0 = l.at + RackLook::MOST - waits;
    std::sort(w0, w0 + waits, [](const RackLook::At& x, const RackLook::At& y) { return x.stop < y.stop; });
    std::rotate(l.at, w0, l.at + RackLook::MOST);
    l.stops = waits;
}

void Machine::runLooked(Dec* from, Dec* to, double bpm, double pos16, double inc16, int i0) {
    RackLook& l = *look;
    if (l.machine != this || l.madeOf != decoded || l.madeAt != l.turn) findLook();
    const auto go = [&](Dec* a, Dec* b) {
        if (a == b) return;
        if (hasOs) exec<0>(a, b, 1, bpm, pos16, inc16, i0);
        else exec<1>(a, b, 1, bpm, pos16, inc16, i0);
    };
    Dec* at = from;
    for (int i = 0; i < l.stops; ++i) {
        Dec* const stop = from + l.at[i].stop;
        go(at, stop);
        at = stop;
        l.saw(l.at[i].place, *l.at[i].from);
    }
    go(at, to);
    for (int i = l.stops; i < l.stops + l.rest; ++i) l.saw(l.at[i].place, *l.at[i].from);
}

void Machine::tapTrigger(int sample, float v) {
    if (tapHitPrev <= 0.5f && v > 0.5f) tapSink->pushHit(tapOff + sample, v);
    tapHitPrev = v;
}

// Sample code writes its state before END. Waiting for the end of the
// chunk loses every shorter excursion, including entire trigger pulses.
void Machine::tapScalar(int sample) {
    if (pr.tapGainB < 0 && pr.tapGainK >= 0) tapSink->pushSample1(float(K[pr.tapGainK]));
    if (tapSink->wantHits && pr.tapHitB < 0 && pr.tapHitK >= 0)
        tapTrigger(sample, float(K[pr.tapHitK]));
}

void Machine::run(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16) {
    if (!pr.ok) { // (refused: silence, as an insert's wet)
        for (int i = 0; i < n; ++i) outL[i] = outR[i] = 0;
        return;
    }
    if (live && n != 1) { // (a voice's machine runs a sample a call: its block registers are one number each)
        for (int i = 0; i < n; ++i) run(inL + i, inR + i, outL + i, outR + i, 1, p, bpm, pos16 + inc16 * i, inc16);
        return;
    }
    if (glides > 0 && (wait += n) >= GLIDE_EVERY) { wait = 0; glideStep(); }
    if (lvOn) { bpm = lvBpm; pos16 = lvPos; inc16 = lvInc; if (running) lvPos += lvInc * n; side = lvSide; if (lvSide) lvSide += n; }
    renderLength = n;
    const int chunk = std::min(CHUNK >> upShift, pr.automation > 0 ? pr.automation : CHUNK); // (BUP: x2, x4, x8 the chunk fits a block register)
    for (int i0 = 0; i0 < n; i0 += chunk) {
        const int m = std::min(chunk, n - i0);
        for (int q = 0; q < 4; ++q) K[q] = double(std::clamp(p[q], 0.f, 100.f) / 100); // (as a send slot's: a float)
        for (int q = 4; q < NKNOB; ++q) K[KP5 + q - 4] = double(std::clamp(p[q], 0.f, 100.f) / 100); // (version 4: P5..P16)
        if (lvOn) { // (setLive: a rack's own knobs and the song's clock)
            for (int q = 0; q < 12; ++q) K[KP5 + q] = double(std::clamp(lvK[q], 0.f, 100.f) / 100);
            if (lvYZ) { K[1] = double(std::clamp(lvK[12], 0.f, 100.f) / 100); K[2] = double(std::clamp(lvK[13], 0.f, 100.f) / 100); }
        }
        K[4] = srate; K[5] = bpm; K[6] = 1 / srate; K[7] = pos16 + inc16 * i0;
        for (int i = 0; i < m; ++i) { B[0][i] = inL[i0 + i]; B[1][i] = inR[i0 + i]; }
        if (coldUsedMask) { // the hoisted: only check input groups that actually feed a hoisted instruction
            unsigned ch = fresh ? 0xFFFFu : 0u;
            if (coldUsedMask & ((1u << KIN) - 1u)) {
                for (int q = 0; q < KIN; ++q) if ((coldUsedMask & (1u << q)) && !(K[q] == seen[q])) { ch |= 1u << q; seen[q] = K[q]; }
            }
            if ((coldUsedMask & (1u << KIN)) && !(gate == seen[KIN])) { ch |= 1u << KIN; seen[KIN] = gate; }
            if ((coldUsedMask & (1u << (KIN + 1))) && !(vel == seen[KIN + 1])) { ch |= 1u << (KIN + 1); seen[KIN + 1] = vel; }
            if ((coldUsedMask & (1u << (KIN + 2))) && !(double(trackNote) == seen[KIN + 2])) { ch |= 1u << (KIN + 2); seen[KIN + 2] = double(trackNote); }
            if (coldUsedMask & (1u << KX)) {
                for (int q = 0; q < NKNOB - 4; ++q) if (!(K[KP5 + q] == seen[KIN + 3 + q])) { ch |= 1u << KX; seen[KIN + 3 + q] = K[KP5 + q]; }
            }
            fresh = false;
            if (ch) for (int c = 0; c < ncold; ++c) if (dec[size_t(c)].mask & ch) exec<1>(&dec[size_t(c)], &dec[size_t(c)] + 1, 1, bpm, pos16, inc16, i0);
        }
        if (fm) frameChunk(*fm); // (49.6: last chunk's spectra no longer new)
        Dec* const from = dec.data() + ncold, * const to = dec.data() + dec.size();
        if (m == CHUNK) exec<CHUNK>(from, to, m, bpm, pos16, inc16, i0);
        else if (look && live && (++look->pace & unsigned(RackLook::EVERY - 1)) == 0) runLooked(from, to, bpm, pos16, inc16, i0);
        else if (m == 1 && !hasOs) exec<1>(from, to, m, bpm, pos16, inc16, i0);
        else exec<0>(from, to, m, bpm, pos16, inc16, i0);
        for (int i = 0; i < m; ++i) { outL[i0 + i] = float(B[0][i]); outR[i0 + i] = float(B[1][i]); }
        if (tapSink) {
            for (int i = 0; i < m; ++i) {
                if (regs.empty()) tapScalar(i0 + i);
                if (pr.tapGainB >= 0) tapSink->pushSample1(float(B[pr.tapGainB][i]));
                if (tapSink->wantHits && pr.tapHitB >= 0)
                    tapTrigger(i0 + i, float(B[pr.tapHitB][i]));
            }
        }
        tick = (tick + uint32_t(m)) & 7;
    }
    // (what a program keeps, kept finite: a NaN or an infinity in a register or a biquad's memory starts it over at 0,
    // looked at once a chunk's worth of samples has run, so a voice's machine, a sample a call, looks every 64th; a
    // hoisted result so zeroed is worked out again)
    if ((since += n) < CHUNK) return;
    since = 0;
    for (int j = 0; j < nkw; ++j) {
        double& v = K[kw[j]];
        if (!std::isfinite(v)) { v = 0; if (coldK[kw[j]]) fresh = true; }
    }
    if (qused) for (int q = 0; q < NBQ; ++q) if ((qused >> q) & 1) if (!std::isfinite(Q[q].z1[0] + Q[q].z1[1] + Q[q].z2[0] + Q[q].z2[1])) Q[q].reset();
    // (49.4) the vector instructions' memory likewise (the vector registers themselves keep nothing: verify has each
    // written before it is read, every chunk)
    for (double& v : vst) if (!std::isfinite(v)) v = 0;
    if (pr.region) for (double& v : S) if (!std::isfinite(v)) v = 0; // (version 4: a region's feedback likewise)
    for (double& v : rmem) if (!std::isfinite(v)) v = 0; // (spec 74: the rates' half-bands)
}

// ============================================================================
// MachineQuad: 4-voice polyphonic SIMD execution in lockstep (zero RT allocs)
// ============================================================================
// ---- at rest (MicroRest.h). Asleep, the machine's two lists of instructions change places: the whole program's, and what
// goes on by itself. The registers are the same ones, so there is nothing to bring up to date when it wakes
bool Machine::restOn = true;

void Machine::letRest() {
    if (live || !pr.ok) return;
    std::unique_ptr<Nap> x(new Nap());
    x->plan = restOf(pr);
    if (!x->plan.can) return;
    x->v.assign(vst.size(), 0.0);
    if (x->plan.settles) { x->b.assign(size_t(NBUF * CHUNK), 0.0); x->rmem = rmem; x->ring = ring; x->clean = clean; x->ends = ends; }
    nap = std::move(x);
    decodeRest();
}
void Machine::decodeRest() {
    if (!nap->plan.runs) return;
    swapLists();
    nap->down = false;
    pr.code.swap(nap->plan.code); // (each instruction kept is where it was, so the lists share the one program after)
    nap->decoding = true;
    dec.reserve(pr.code.size());
    decode();
    nap->decoding = false;
    pr.code.swap(nap->plan.code);
    swapLists();
    nap->down = false;
}
void Machine::swapLists() { // (nothing allocated)
    Nap::Lists& o = nap->other;
    dec.swap(o.dec); opCache.swap(o.opCache); regs.swap(o.regs);
    std::swap(ncold, o.ncold); std::swap(nsuper, o.nsuper); std::swap(nsampleHoist, o.nsampleHoist);
    std::swap(nkw, o.nkw); std::swap(coldUsedMask, o.coldUsedMask); std::swap(qused, o.qused);
    std::swap(kw, o.kw); std::swap(coldK, o.coldK);
    nap->down = !nap->down;
    fresh = true; // (what follows only the knobs is worked out again, the same)
}
bool Machine::canRest() const { return nap != nullptr; }
bool Machine::resting() const { return nap && nap->down; }

namespace {
constexpr float SILENT = 1e-9f;    // -180 dB: a sound under it is none, in and in what remembers it
constexpr float UNHEARD = 1e-7f;   // -140 dB: the most that may still come out as it falls asleep
constexpr double NOTHING = 1e-12;  // a scalar kept (a level squared is one, -120 dB)
bool under(const double* x, size_t n, double most) { bool ok = true; for (size_t i = 0; i < n; ++i) ok = ok && std::fabs(x[i]) < most; return ok; } // (a NaN is not)
}

// all that was supposed zero is as good as zero
bool Machine::memoryQuiet() const {
    const Rest& r = nap->plan;
    for (uint8_t l : r.lines) if (nap->run[l] < L[l].buf.size()) return false;
    for (uint8_t x : r.lookK) if (!(std::fabs(K[x]) < NOTHING)) return false;
    for (uint8_t x : r.lookS) if (!(std::fabs(S[x]) < double(SILENT))) return false;
    for (uint8_t x : r.lookB) if (!under(B[x], CHUNK, double(SILENT))) return false;
    for (uint8_t x : r.q) if (!(std::fabs(Q[x >> 1].z1[x & 1]) < double(SILENT) && std::fabs(Q[x >> 1].z2[x & 1]) < double(SILENT))) return false;
    for (uint16_t i : r.own) {
        const Ins& in = pr.code[i];
        int nth = 0;
        const auto place = [&](auto is) { for (size_t j = 0; j < i; ++j) nth += is(pr.code[j].op); return size_t(nth); };
        switch (in.op) {
        case BLADDER: case BPOLES: if (!(ends[place([](int o) { return o == BLADDER || o == BPOLES; })].most() < double(SILENT))) return false; break;
        case BCLEAN: if (!(clean[place([](int o) { return o == BCLEAN; })].most() < double(SILENT))) return false; break;
        case BRING: {
            const float* x = &ring[place([](int o) { return o == BRING; }) * (ring.size() / 2)];
            for (size_t j = 0, n = nring > 1 ? ring.size() / 2 : ring.size(); j < n; ++j) if (!(std::fabs(x[j]) < SILENT)) return false;
            break;
        }
        case BUP: case BDOWN: if (in.imm > 0 && !under(&rmem[rat[i]], RMEM, double(SILENT))) return false; break;
        case VBANK: { const size_t d = size_t(4 + 3 * vn[i]); if (!under(&vst[vat[i] + d], size_t(vecState(in, vn[i])) - d, double(SILENT))) return false; break; }
        case VENV: if (!under(&vst[vat[i]], vn[i], NOTHING)) return false; break;
        case CONV: if (nap->quiet < int((IR_SECS + 0.01) * srate) + 4 * CONV_HEAD) return false; break; // (an impulse is no longer than this)
        default: break;
        }
    }
    return !r.frames || framesQuiet(*fm, double(SILENT));
}

// one that settles: what it keeps, noted; and whether it all stands where it was noted
void Machine::noteStand() {
    Nap& a = *nap;
    std::copy(K, K + NK, a.k); std::copy(S, S + NBUF, a.s); std::copy(Q, Q + NBQ, a.q); std::copy(vst.begin(), vst.end(), a.v.begin());
    std::copy(&B[0][0], &B[0][0] + NBUF * CHUNK, a.b.begin()); std::copy(rmem.begin(), rmem.end(), a.rmem.begin());
    std::copy(ring.begin(), ring.end(), a.ring.begin()); std::copy(clean.begin(), clean.end(), a.clean.begin()); std::copy(ends.begin(), ends.end(), a.ends.begin());
}
bool Machine::stands() const {
    const Nap& a = *nap;
    const Rest& r = a.plan;
    const auto same = [](const auto* x, const auto* y, size_t n) { for (size_t i = 0; i < n; ++i) if (!(std::fabs(double(x[i]) - double(y[i])) < NOTHING)) return false; return true; };
    for (uint8_t l : r.lines) if (a.run[l] < L[l].buf.size()) return false;
    for (uint8_t x : r.lookK) if (!same(&K[x], &a.k[x], 1)) return false;
    for (uint8_t x : r.lookS) if (!same(&S[x], &a.s[x], 1)) return false;
    for (uint8_t x : r.lookB) if (!same(B[x], &a.b[size_t(x) * CHUNK], CHUNK)) return false;
    for (uint8_t x : r.q) if (!same(&Q[x >> 1].z1[x & 1], &a.q[x >> 1].z1[x & 1], 1) || !same(&Q[x >> 1].z2[x & 1], &a.q[x >> 1].z2[x & 1], 1)) return false;
    for (uint16_t i : r.own) {
        const Ins& in = pr.code[i];
        if ((in.op == BUP || in.op == BDOWN) && in.imm > 0 && !same(&rmem[rat[i]], &a.rmem[rat[i]], RMEM)) return false;
        if ((in.op == VBANK || in.op == VENV) && !same(&vst[vat[i]], &a.v[vat[i]], in.op == VENV ? size_t(vn[i]) : size_t(vecState(in, vn[i])))) return false;
        if (in.op == BRING && !same(ring.data(), a.ring.data(), ring.size())) return false;
        if (in.op == BCLEAN) for (size_t j = 0; j < clean.size(); ++j) if (!(clean[j].from(a.clean[j]) < NOTHING)) return false;
        if (in.op == BLADDER || in.op == BPOLES) for (size_t j = 0; j < ends.size(); ++j) if (!(ends[j].from(a.ends[j]) < NOTHING)) return false;
    }
    return true;
}

void Machine::fallAsleep() {
    const Rest& r = nap->plan;
    if (r.settles) { if (r.runs) swapLists(); else nap->down = true; nap->still = false; return; }
    for (uint8_t x : r.zeroK) K[x] = 0;
    for (uint8_t x : r.zeroS) S[x] = 0;
    for (uint8_t x : r.zeroB) std::fill(B[x], B[x] + CHUNK, 0.0);
    for (uint8_t x : r.q) Q[x >> 1].z1[x & 1] = Q[x >> 1].z2[x & 1] = 0;
    for (uint8_t x : r.v) std::fill(vreg(x, 0), vreg(x, 0) + NLANE * CHUNK, 0.0);
    for (uint16_t i : r.own) {
        const Ins& in = pr.code[i];
        size_t nth = 0;
        for (size_t j = 0; j < i; ++j) nth += pr.code[j].op == in.op || (in.op == BLADDER && pr.code[j].op == BPOLES) || (in.op == BPOLES && pr.code[j].op == BLADDER);
        switch (in.op) {
        case BLADDER: case BPOLES: ends[nth].calm(); break;
        case BCLEAN: clean[nth].calm(); break;
        case BRING: std::fill_n(&ring[nth * (ring.size() / 2)], nring > 1 ? ring.size() / 2 : ring.size(), 0.f); break;
        case BUP: case BDOWN: if (in.imm > 0) std::fill_n(&rmem[rat[i]], RMEM, 0.0); break;
        case VBANK: { const size_t d = size_t(4 + 3 * vn[i]); std::fill_n(&vst[vat[i] + d], size_t(vecState(in, vn[i])) - d, 0.0); break; }
        case VENV: std::fill_n(&vst[vat[i]], vn[i], 0.0); break;
        default: break; // (a line's silence is written as zeros while it is waited for: linesHeard)
        }
    }
    if (r.frames) framesCalm(*fm);
    if (r.runs) swapLists(); else nap->down = true;
    nap->still = false;
}

// how long each line has been written silent; what was, made zero, so that when all of it is there is nothing in it
void Machine::linesHeard() {
    for (uint8_t l : nap->plan.lines) {
        Line& x = L[l];
        const size_t n = x.buf.size();
        size_t& run = nap->run[l];
        if (nap->plan.settles) { // (the same all along)
            for (size_t i = nap->at[l]; i != x.w; i = i + 1 == n ? 0 : i + 1) { if (std::fabs(x.buf[i] - nap->full[l]) < SILENT) ++run; else { nap->full[l] = x.buf[i]; run = 1; } }
            nap->at[l] = x.w;
            continue;
        }
        for (size_t i = nap->at[l]; i != x.w; i = i + 1 == n ? 0 : i + 1) {
            if (std::fabs(x.buf[i]) < SILENT) { x.buf[i] = 0; ++run; } else run = 0;
        }
        nap->at[l] = x.w;
    }
}

// a block, as run() has it, or nothing to do: true if it rested (what comes out is silence)
bool Machine::process(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16) {
    if (!nap || !pr.ok) { run(inL, inR, outL, outR, n, p, bpm, pos16, inc16); return false; }
    Nap& a = *nap;
    bool silent = restOn && tapSink == nullptr; // (what is watched is what the whole program says)
    if (silent) { float most = 0; bool sane = true; for (int i = 0; i < n; ++i) { const float x = std::fabs(inL[i]), y = std::fabs(inR[i]); most = std::max(most, std::max(x, y)); sane = sane && x == x && y == y; } silent = sane && most < SILENT; }
    if (silent && a.plan.key && side != nullptr) for (int i = 0; i < n; ++i) if (!(std::fabs(side[i]) < SILENT)) { silent = false; break; }
    if (a.plan.settles && !tell(p, bpm, pos16, inc16)) silent = false; // (it stands where what it is told holds it)
    if (a.down && silent) { restFor(n, p, bpm, pos16, inc16); std::fill_n(outL, n, 0.f); std::fill_n(outR, n, 0.f); return true; }
    if (a.down) { if (a.plan.runs) swapLists(); else { a.down = false; fresh = true; } a.quiet = 0; }
    if (!silent) { run(inL, inR, outL, outR, n, p, bpm, pos16, inc16); a.quiet = 0; return false; }
    if (a.quiet == 0) { for (uint8_t l : a.plan.lines) { a.at[l] = L[l].w; a.run[l] = 0; } a.look = 0; a.loud = 0; a.seen = a.probe = false; }
    int i0 = 0;
    bool stood = false;
    if (a.probe && n > 1) { // (it stood a fiftieth of a second; and does it, a sample on? A clock's round could be as long as that)
        noteStand();
        run(inL, inR, outL, outR, 1, p, bpm, pos16, inc16);
        stood = stands();
        i0 = 1;
        a.probe = false;
        const float* const sd = side;
        if (side) ++side;
        run(inL + 1, inR + 1, outL + 1, outR + 1, n - 1, p, bpm, pos16 + inc16, inc16);
        side = sd;
    } else run(inL, inR, outL, outR, n, p, bpm, pos16, inc16);
    linesHeard();
    for (int i = 0; i < n; ++i) { const float x = std::max(std::fabs(outL[i]), std::fabs(outR[i])); a.loud = x <= a.loud ? a.loud : x == x ? x : 1.f; }
    if (stood && a.loud < UNHEARD) { fallAsleep(); return false; }
    if (i0) a.seen = false;
    a.quiet = std::min(a.quiet + n, 1 << 30);
    // (after a tenth of a second, and its own delay; then looked at every fiftieth)
    if (a.quiet < int(0.1 * srate) || (a.look -= n) > 0) return false;
    a.look = int(0.02 * srate);
    if (!a.plan.settles) { if (a.loud < UNHEARD && memoryQuiet()) fallAsleep(); }
    else { a.probe = a.seen && a.loud < UNHEARD && stands(); noteStand(); a.seen = true; }
    a.loud = 0;
    return false;
}

#ifdef __clang__
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: what it is told, and what stands still, bit for bit
#endif
// what the machine is told, kept: whether it is as it was
bool Machine::tell(const float (&p)[NKNOB], double bpm, double pos16, double inc16) {
    Nap::Told t {};
    std::copy(p, p + NKNOB, t.p);
    t.bpm = bpm; t.gate = gate; t.vel = vel; t.note = trackNote; t.mask = scaleMask; t.key = scaleKey; t.running = running; t.side = side != nullptr;
    if (nap->plan.pos) { t.pos = pos16; t.inc = inc16; }
    const Nap::Told& o = nap->told;
    const bool same = std::equal(t.p, t.p + NKNOB, o.p) && t.bpm == o.bpm && t.pos == o.pos && t.inc == o.inc && t.gate == o.gate && t.vel == o.vel
        && t.note == o.note && t.mask == o.mask && t.key == o.key && t.running == o.running && t.side == o.side;
    nap->told = t;
    return same;
}
#ifdef __clang__
#pragma clang diagnostic pop
#endif

#ifdef __clang__
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wfloat-equal" // exact on purpose: what it is told, and what stands still, bit for bit
#endif
// N samples asleep: what goes on by itself, unless it stands still and nothing it is told has changed
void Machine::restFor(int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16) {
    Nap& a = *nap;
    if (a.plan.frames) framesSkip(*fm, pr, n);
    if (!a.plan.runs) { tick = (tick + uint32_t(n)) & 7; return; }
    if (a.plan.still) {
        const bool same = a.plan.settles || tell(p, bpm, pos16, inc16);
        if (a.still && same && !(a.plan.side && side != nullptr)) { tick = (tick + uint32_t(n)) & 7; return; }
        std::copy(K, K + NK, a.k); std::copy(S, S + NBUF, a.s); std::copy(Q, Q + NBQ, a.q); std::copy(vst.begin(), vst.end(), a.v.begin());
        for (int i = 0; i < 4; ++i) a.k[i] = K[i] = double(std::clamp(p[i], 0.f, 100.f) / 100); // (what it is told is compared above)
        a.k[7] = 0;
    }
    float none[256] = {}, l[256], r[256];
    for (int i = 0; i < n; i += 256) {
        const float* const sd = side;
        if (side) side += i;
        run(none, none, l, r, std::min(256, n - i), p, bpm, pos16 + inc16 * i, inc16);
        side = sd;
    }
    for (uint8_t x : a.plan.free) if (std::fabs(K[x]) < (a.plan.settles ? 1e-30 : NOTHING)) K[x] = 0;
    if (!a.plan.still) return;
    a.still = true;
    for (int i = KIN; i < NK && a.still; ++i) a.still = isInput(i) || K[i] == a.k[i];
    for (int i = 0; i < NBUF && a.still; ++i) a.still = S[i] == a.s[i];
    for (int i = 0; i < NBQ && a.still; ++i) for (int c = 0; c < 2; ++c) a.still = a.still && Q[i].z1[c] == a.q[i].z1[c] && Q[i].z2[c] == a.q[i].z2[c] && Q[i].b0 == a.q[i].b0 && Q[i].a1 == a.q[i].a1 && Q[i].a2 == a.q[i].a2;
    for (size_t i = 0; i < a.v.size() && a.still; ++i) a.still = vst[i] == a.v[i];
}
#ifdef __clang__
#pragma clang diagnostic pop
#endif

void MachineQuad::reserveLive(double hz) {
    pr.timed.reserve(MAXTIMED);
    for (int v = 0; v < 4; ++v) {
        ring[v].assign(size_t(ringAtRate(hz)), 0.f);
        clean[v].assign(size_t(NCLEAN), Near());
        ends[v].assign(size_t(NCLEAN), Twice());
        edges[v].assign(size_t(NCLEAN), Corner());
    }
    pr.code.reserve(MAXLIVE);
    pr.tables.reserve(NTAB);
    dec.reserve(MAXLIVE);
    opCache.reserve(size_t(MAXLIVE) * 4u * CACHE_STRIDE);
}

bool MachineQuad::bindLive(const Prog& p, double hz) {
    if (!liveOk(p) || p.code.size() > pr.code.capacity() || p.timed.size() > pr.timed.capacity()) {
        pr.ok = false;
        dec.clear();
        return false;
    }
    if (pr.ok && hertz[0] == hz && pr.hash == p.hash && pr.code.size() == p.code.size()) {
        reset();
        return true;
    }
    pr.code.assign(p.code.begin(), p.code.end());
    std::memcpy(pr.init, p.init, sizeof pr.init);
    pr.timed.assign(p.timed.begin(), p.timed.end());
    for (double& h : hertz) h = hz;
    inTime(pr, hz);
    pr.lines.clear();
    pr.natives.clear();
    pr.tables.assign(p.tables.begin(), p.tables.end());
    pr.ok = true;
    pr.cost = p.cost;
    pr.hash = p.hash;
    pr.vec = false;
    pr.aux = p.aux;
    decode();
    reset();
    return true;
}

void MachineQuad::decode() {
    dec.clear();
    opCache.clear();
    nkw = 0; qused = 0; nring = 0;
    if (!pr.ok) return;
    bool writtenK[NK] = {};
    int rd[48], wr[24], nrd = 0, nwr = 0;
    uint8_t curOs = 0;
    uint8_t nVco = 0, nClean = 0, nLadder = 0, nRingIdx = 0;
    for (size_t i = 0; i < pr.code.size(); ++i) {
        const Ins& in = pr.code[i];
        if (in.op == BUP) curOs = uint8_t(1 + std::clamp(int(in.imm), 0, 4));
        DecQ q;
        q.op = in.op;
        q.f = in.f;
        q.os = (in.op == BUP || in.op == BDOWN) ? uint8_t(0) : curOs;
        q.insIdx = uint16_t(i);
        q.imm = in.imm;
        if (in.op == BDOWN) curOs = 0;
        if (in.op == BVCO) q.n = nVco++;
        else if (in.op == BCLEAN) q.n = nClean++;
        else if (in.op == BLADDER || in.op == BPOLES) q.n = nLadder++;
        else if (in.op == BRING) { q.n = nRingIdx++; ++nring; }
        if (needsCache(in.op) && opCache.size() + 4u * CACHE_STRIDE <= opCache.capacity()) {
            q.ci = uint16_t(opCache.size());
            opCache.resize(opCache.size() + 4u * CACHE_STRIDE, 0.0);
        }
        access(in, rd, nrd, wr, nwr);
        for (int j = 0; j < nwr; ++j) if (wr[j] < NK) writtenK[wr[j]] = true;
        if (OPS[in.op].b == K_Q) qused |= uint16_t(1u << in.b);
        if (OPS[in.op].d == K_Q) qused |= uint16_t(1u << in.d);
        dec.push_back(q);
    }
    for (int r = KIN; r < NK; ++r) if (writtenK[r] && !isInput(r)) kw[nkw++] = uint8_t(r);
}

void MachineQuad::reset() {
    for (int v = 0; v < 4; ++v) resetVoice(v);
    since = 0;
    tick = 0;
}

void MachineQuad::resetVoice(int v) {
    if (v < 0 || v >= 4) return;
    for (Osc& o : osc[v]) o.met = false;
    for (int r = 0; r < NBUF; ++r) B[r][0][v] = B[r][1][v] = 0.0;
    for (int r = 0; r < NK; ++r) K[r][v] = pr.init[r];
    for (int q = 0; q < NBQ; ++q) Q[q].resetLane(v);
    for (int j = 8; j < 16; ++j) auxOut[v][j] = 0.f;
    if (nring > 0) std::fill(ring[v].begin(), ring[v].end(), 0.f);
    for (uint32_t& w : ringAt[v]) w = 0;
    for (Near& c : clean[v]) c.reset();
    for (Twice& e : ends[v]) e.reset();
    for (Corner& e : edges[v]) e = Corner();
    const double nan = std::numeric_limits<double>::quiet_NaN();
    for (const DecQ& q : dec) {
        if (q.ci != NO_CACHE) opCache[q.ci + size_t(v) * CACHE_STRIDE] = nan;
    }
}

double MachineQuad::wander(Osc& o, int v, int which, double hz, double pit, double& ph) {
    const auto next = [&] { o.s = o.s * 1664525u + 1013904223u; return double(o.s >> 8) / double(1 << 23) - 1; };
    if (o.met && --o.left > 0) return o.pace;
    const bool heard = std::fabs(hz * pow2(pit)) > 25;
    if (!o.met) {
        o.met = true; o.s = ((salt[v] + 1) * 2654435761u) ^ ((uint32_t(which) + 1) * 2246822519u); next();
        o.off = next(); o.y = next(); o.aim = next(); o.turn = 0;
        const double at = 0.5 + 0.5 * next(); if (heard && at < 1) ph = at;
    }
    if (--o.turn <= 0) { o.aim = next(); o.turn = int(0.5 * hertz[v] / 64); }
    o.y += (o.aim - o.y) * (2.5 * 64 / hertz[v]);
    o.left = 64;
    return o.pace = heard ? 1 + juice[v] * (0.0045 * o.off + 0.0030 * o.y) : 1;
}

void MachineQuad::runLaneOp(const DecQ& xi, const Ins& in, int m, int v, double bpm, double pos16, double inc16, int i0) {
    const double sr = srate[v] * SR_SCALE[xi.os];
    const double im = xi.imm;
    double* c = (xi.ci != NO_CACHE) ? &opCache[xi.ci + size_t(v) * CACHE_STRIDE] : nullptr;
    (void)bpm; (void)pos16; (void)inc16; (void)i0;
    switch (xi.op) {
    case KPOW: { const double ka = K[in.a][v]; K[in.d][v] = ka < 0 ? 0 : s88m::pow(ka, K[in.b][v]); break; }
    case KFN: K[in.d][v] = fn(int(im), K[in.a][v]); break;
    case BFN: B[in.d][0][v] = fn(int(im), B[in.a][0][v]); break;
    case QLP: {
        const double s = hertz[v] / sr;
        Biquad tmp; tmp.lowpass(K[in.a][v] * s, im, sr * s);
        Q[in.d].b0[v] = tmp.b0; Q[in.d].b1[v] = tmp.b1; Q[in.d].b2[v] = tmp.b2; Q[in.d].a1[v] = tmp.a1; Q[in.d].a2[v] = tmp.a2;
        break;
    }
    case QHP: {
        const double s = hertz[v] / sr;
        Biquad tmp; tmp.highpass(K[in.a][v] * s, im, sr * s);
        Q[in.d].b0[v] = tmp.b0; Q[in.d].b1[v] = tmp.b1; Q[in.d].b2[v] = tmp.b2; Q[in.d].a1[v] = tmp.a1; Q[in.d].a2[v] = tmp.a2;
        break;
    }
    case QAP: {
        const double s = hertz[v] / sr;
        Biquad tmp; tmp.allpass(K[in.a][v] * s, im, sr * s);
        Q[in.d].b0[v] = tmp.b0; Q[in.d].b1[v] = tmp.b1; Q[in.d].b2[v] = tmp.b2; Q[in.d].a1[v] = tmp.a1; Q[in.d].a2[v] = tmp.a2;
        break;
    }
    case QBP: {
        const double s = hertz[v] / sr;
        Biquad tmp; bandpass(tmp, K[in.a][v] * s, im, sr * s);
        Q[in.d].b0[v] = tmp.b0; Q[in.d].b1[v] = tmp.b1; Q[in.d].b2[v] = tmp.b2; Q[in.d].a1[v] = tmp.a1; Q[in.d].a2[v] = tmp.a2;
        break;
    }
    case QVAR: {
        const double s = hertz[v] / sr, q = std::clamp(K[in.b][v], .1, 128.), ka = K[in.a][v];
        Biquad tmp;
        if (im == 0) tmp.lowpass(ka * s, q, sr * s);
        else if (im == 1) tmp.highpass(ka * s, q, sr * s);
        else if (im == 2) tmp.allpass(ka * s, q, sr * s);
        else bandpass(tmp, ka * s, q, sr * s);
        Q[in.d].b0[v] = tmp.b0; Q[in.d].b1[v] = tmp.b1; Q[in.d].b2[v] = tmp.b2; Q[in.d].a1[v] = tmp.a1; Q[in.d].a2[v] = tmp.a2;
        break;
    }
    case BVCO: {
        const int q = int(im), wave = q & 3;
        const double fm = B[(q >> 4) & 15][0][v], s = B[(q >> 8) & 15][0][v], pw0 = B[(q >> 12) & 15][0][v];
        Corner& late = edges[v][xi.n];
        double ph = K[in.b][v], z = K[in.b + 1][v], sp = K[in.b + 2][v];
        double base = K[in.b + 3][v] / sr;
        const double amt = K[in.b + 4][v];
        if (juice[v] > 0 && xi.n < NOSC && !(q & 4)) base *= wander(osc[v][xi.n], v, xi.n, base * hertz[v], B[in.a][0][v], ph);
        for (int i = 0; i < m; ++i) {
            const double pit = B[in.a][0][v];
            if (!(pit == c[0])) { c[0] = pit; c[1] = pow2(pit); }
            double inc = (pit == 0 ? base : base * c[1]) * (1 + fm * amt);
            double w = pw0;
            if (!(inc <= 0.5)) inc = 0.5;
            if (inc < -0.5) inc = -0.5;
            w = !(w >= 0.02) ? 0.02 : w > 0.98 ? 0.98 : w;
            simd::d4 add {};
            const auto step = [&](double h, double t) { add += h * Corner::step(t); };
            const auto ramp = [&](double dl, double t) { add += dl * Corner::bend(t); };
            const auto naive = [&](double p) { return wave == 1 ? (p < w ? 1.0 : -1.0) : wave == 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : 2 * p - 1; };
            const auto walk = [&](double p, double by, double after) {
                double p1 = p + by;
                if (inc > 0) {
                    if (wave == 1 && p < w && p1 >= w) step(-2, after + (p1 - w) / inc);
                    if (wave == 2 && p < 0.5 && p1 >= 0.5) ramp(-8 * inc, after + (p1 - 0.5) / inc);
                    if (p1 >= 1) {
                        p1 -= 1;
                        const double t = after + p1 / inc;
                        if (wave == 1) { step(2, t); if (p1 >= w) step(-2, after + (p1 - w) / inc); }
                        else if (wave == 2) ramp(8 * inc, t);
                        else step(-2, t);
                    }
                } else if (inc < 0) {
                    if (wave == 1 && p >= w && p1 < w) step(2, after + (p1 - w) / inc);
                    if (wave == 2 && p >= 0.5 && p1 < 0.5) ramp(8 * inc, after + (p1 - 0.5) / inc);
                    if (p1 < 0) {
                        p1 += 1;
                        const double t = after + (p1 - 1) / inc;
                        if (wave == 1) { step(-2, t); if (p1 < w) step(2, after + (p1 - w) / inc); }
                        else if (wave == 2) ramp(-8 * inc, t);
                        else step(2, t);
                    }
                }
                return p1;
            };
            if (s > 0 && !(sp > 0)) {
                const double al = s / (s - sp), px = walk(ph, inc * (1 - al), al);
                const double v0 = naive(px), v1 = wave == 1 ? (inc >= 0 ? 1.0 : -1.0) : wave == 2 ? -1.0 : (inc >= 0 ? -1.0 : 1.0);
                step(v1 - v0, al);
                if (wave == 2) ramp((inc >= 0 ? 4 * inc : -4 * inc) - (px < 0.5 ? 4 * inc : -4 * inc), al);
                ph = walk(inc < 0 ? 1 : 0, inc * al, 0);
            } else ph = walk(ph, inc, 0);
            sp = s;
            B[in.d][0][v] = z + add[0];
            z = naive(ph) - Corner::LAG * (wave == 1 ? 0.0 : wave == 2 ? (ph < 0.5 ? 4 * inc : -4 * inc) : 2 * inc) + late.a + add[1];
            late.a = late.b + add[2]; late.b = add[3];
        }
        if (!(ph >= 0 && ph <= 1)) ph = 0;
        K[in.b][v] = ph; K[in.b + 1][v] = z; K[in.b + 2][v] = sp;
        break;
    }
    case BLADDER: {
        const int q = int(im);
        double f = B[q & 15][0][v], r = B[(q >> 4) & 15][0][v];
        Twice& en = ends[v][xi.n];
        double s1 = K[in.b][v], s2 = K[in.b + 1][v], s3 = K[in.b + 2][v], s4 = K[in.b + 3][v], y = K[in.b + 4][v];
        const double hard = 1 + 0.5 * push[v], soft = push[v] > 0 ? 1 / (1 + 0.46 * push[v]) : 1;
        const double drive = K[in.b + 5][v] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
        if (!(f == c[0] && r == c[1] && sr == c[2])) {
            c[0] = f; c[1] = r; c[2] = sr;
            f = !(f >= low) ? low : f > top ? top : f;
            r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
            const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
            double xc = x / rho; if (xc > 1.2) xc = 1.2;
            const double g = tanP(xc);
            c[3] = g / (1 + g); c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
        }
        const double G = c[3], kf = c[4];
        double u[2], z[2];
        en.in(B[in.a][0][v] * drive, u);
        for (int o = 0; o < 2; ++o) {
            const double x0 = en.bend(u[o] - kf * (y + 0.5 * (y - en.before)));
            en.before = y;
            double dv = (x0 - s1) * G; const double y1 = dv + s1; s1 = y1 + dv;
            dv = (y1 - s2) * G; const double y2 = dv + s2; s2 = y2 + dv;
            dv = (y2 - s3) * G; const double y3 = dv + s3; s3 = y3 + dv;
            dv = (y3 - s4) * G; z[o] = y = dv + s4; s4 = y + dv;
        }
        B[in.d][0][v] = en.out(z[0], z[1]) * soft;
        K[in.b][v] = std::fabs(s1) < 1e-30 ? 0 : s1;
        K[in.b + 1][v] = std::fabs(s2) < 1e-30 ? 0 : s2;
        K[in.b + 2][v] = std::fabs(s3) < 1e-30 ? 0 : s3;
        K[in.b + 3][v] = std::fabs(s4) < 1e-30 ? 0 : s4;
        K[in.b + 4][v] = std::fabs(y) < 1e-30 ? 0 : y;
        break;
    }
    case BPOLES: {
        const int q = int(im);
        double f = B[q & 15][0][v], r = B[(q >> 4) & 15][0][v], t2 = B[(q >> 8) & 15][0][v];
        const double *A = POLES[(q >> 12) & 7], *Z = POLES[8 + ((q >> 15) & 7)];
        Twice& en = ends[v][xi.n];
        double s1 = K[in.b][v], s2 = K[in.b + 1][v], s3 = K[in.b + 2][v], s4 = K[in.b + 3][v], y = K[in.b + 4][v];
        const double hard = 1 + 0.5 * push[v], soft = push[v] > 0 ? 1 / (1 + 0.46 * push[v]) : 1;
        const double drive = K[in.b + 5][v] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
        if (!(f == c[0] && r == c[1] && sr == c[2])) {
            c[0] = f; c[1] = r; c[2] = sr;
            f = !(f >= low) ? low : f > top ? top : f;
            r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
            const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
            double xc = x / rho; if (xc > 1.2) xc = 1.2;
            const double g = tanP(xc);
            c[3] = g / (1 + g); c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
        }
        const double G = c[3], kf = c[4];
        t2 = !(t2 >= 0) ? 0 : t2 > 1 ? 1 : t2;
        const double e0 = A[0] + (Z[0] - A[0]) * t2, e1 = A[1] + (Z[1] - A[1]) * t2, e2 = A[2] + (Z[2] - A[2]) * t2, e3 = A[3] + (Z[3] - A[3]) * t2, e4 = A[4] + (Z[4] - A[4]) * t2;
        double u[2], z[2];
        en.in(B[in.a][0][v] * drive, u);
        for (int o = 0; o < 2; ++o) {
            const double x0 = en.bend(u[o] - kf * (y + 0.5 * (y - en.before)));
            en.before = y;
            double dv = (x0 - s1) * G; const double y1 = dv + s1; s1 = y1 + dv;
            dv = (y1 - s2) * G; const double y2 = dv + s2; s2 = y2 + dv;
            dv = (y2 - s3) * G; const double y3 = dv + s3; s3 = y3 + dv;
            dv = (y3 - s4) * G; y = dv + s4; s4 = y + dv;
            z[o] = e0 * x0 + e1 * y1 + e2 * y2 + e3 * y3 + e4 * y;
        }
        B[in.d][0][v] = en.out(z[0], z[1]) * soft;
        K[in.b][v] = std::fabs(s1) < 1e-30 ? 0 : s1;
        K[in.b + 1][v] = std::fabs(s2) < 1e-30 ? 0 : s2;
        K[in.b + 2][v] = std::fabs(s3) < 1e-30 ? 0 : s3;
        K[in.b + 3][v] = std::fabs(s4) < 1e-30 ? 0 : s4;
        K[in.b + 4][v] = std::fabs(y) < 1e-30 ? 0 : y;
        break;
    }
    case BPHASER: {
        const int q = int(im);
        const double f = B[q & 15][0][v];
        static constexpr int STAGES[4] = { 4, 6, 8, 12 };
        const int ns = STAGES[(q >> 8) & 3], half = ns / 2;
        double y = K[in.b + 12][v];
        const double far = K[in.b + 13][v], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
        if (!(f == c[0] && far == c[1] && sr == c[2])) {
            c[0] = f; c[1] = far; c[2] = sr;
            for (int h = 0; h < 2; ++h) {
                double fh = h ? f * far : f;
                fh = !(fh >= low) ? low : fh > top ? top : fh;
                const double g = tanP(fh * w);
                c[3 + h] = g / (1 + g);
            }
        }
        double r = B[(q >> 4) & 15][0][v];
        r = !(r >= -0.98) ? -0.98 : r > 0.98 ? 0.98 : r;
        double x = B[in.a][0][v] + r * tanhD(y);
        for (int j = 0; j < ns; ++j) {
            const double dv = (x - K[in.b + j][v]) * c[j < half ? 3 : 4], lo = dv + K[in.b + j][v];
            K[in.b + j][v] = lo + dv;
            x = 2 * lo - x;
        }
        B[in.d][0][v] = y = x;
        for (int j = 0; j < 12; ++j) if (std::fabs(K[in.b + j][v]) < 1e-30) K[in.b + j][v] = 0;
        K[in.b + 12][v] = std::fabs(y) < 1e-30 ? 0 : y;
        break;
    }
    case BRING: {
        const int q = int(im);
        if (ring[v].size() < size_t(RING)) { B[in.d][0][v] = 0; break; }
        const uint32_t half = uint32_t(ring[v].size() / 2), len = nring > 1 ? half : 2 * half, mask = len - 1;
        const double most = std::min(double(len), (nring > 1 ? RING / 2 : RING) * (hertz[v] / 48000)) - 4;
        float* buf = &ring[v][size_t(xi.n) * half];
        double lp = K[in.b][v], hx = K[in.b + 1][v], hy = K[in.b + 2][v], sum = 0;
        const double tone = K[in.b + 5][v], late = tone > 1e-6 ? (1 - tone) / tone : 0, dc = 0.0013 * (48000 / hertz[v]);
        uint32_t at = ringAt[v][xi.n];
        bool taps = false;
        for (int j = 0; j < 6; ++j) taps = taps || K[in.b + 6 + j][v] != 0;
        static constexpr double TAP[6] = { 0.119, 0.199, 0.359, 0.519, 0.838, 1 };
        const auto read = [&](double back) {
            const uint32_t n0 = uint32_t(back);
            const double t = back - n0;
            const double p0 = buf[(at - n0 + 1) & mask], p1 = buf[(at - n0) & mask], p2 = buf[(at - n0 - 1) & mask], p3 = buf[(at - n0 - 2) & mask];
            return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
        };
        const double f = B[q & 15][0][v], far = f > 0 ? sr / f : len;
        double back = far - late;
        back = !(back >= 2) ? 2 : back > most ? most : back;
        const double o = read(back);
        lp += tone * (o - lp);
        hy = (1 - dc) * (hy + lp - hx); hx = lp;
        double r = B[(q >> 4) & 15][0][v];
        r = !(r >= -1.1) ? -1.1 : r > 1.1 ? 1.1 : r;
        if (taps) { sum = 0; for (int j = 0; j < 6; ++j) if (K[in.b + 6 + j][v] != 0) { const double tb = back * TAP[j]; sum += K[in.b + 6 + j][v] * read(tb < 2 ? 2 : tb); } }
        float val = float(B[in.a][0][v] + tanhD(r * hy));
        if (!(std::fabs(val) <= 1e30f) || std::fabs(val) < 1e-25f) val = 0;
        buf[at & mask] = val;
        at = (at + 1) & mask;
        B[in.d][0][v] = o;
        K[in.b][v] = std::fabs(lp) < 1e-30 ? 0 : lp;
        K[in.b + 1][v] = hx;
        K[in.b + 2][v] = std::fabs(hy) < 1e-30 ? 0 : hy;
        K[in.b + 3][v] = sum;
        ringAt[v][xi.n] = at;
        break;
    }
    case BCHASE: {
        const int q = int(im), type = q >> 4;
        const double hz = B[q & 15][0][v], ax = B[in.a][0][v];
        double ph = K[in.b][v], s = K[in.b + 1][v], st = K[in.b + 2][v], in1 = K[in.b + 3][v], own = K[in.b + 4][v], sq = K[in.b + 5][v];
        const double lag = K[in.b + 6][v], reach = K[in.b + 7][v];
        double times = std::floor(K[in.b + 8][v] + 0.5);
        times = !(times >= 1) ? 1 : times > 32 ? 32 : times;
        const auto blep = [](double p, double dt) { if (p < dt) { const double t = p / dt; return t + t - t * t - 1; } if (p > 1 - dt) { const double t = (p - 1) / dt; return t * t + t + t + 1; } return 0.0; };
        const double was = in1, mine = own;
        in1 = ax > 0.02 ? 1 : ax < -0.02 ? 0 : in1;
        own = ph < 0.5 * times ? 1 : 0;
        const bool up = in1 > was, ours = own > mine;
        double err;
        if (type == 0) err = in1 != own ? 1 : -1;
        else if (type == 1) { if (up) st += 1; if (ours) st -= 1; st = st > 1 ? 1 : st < -1 ? -1 : st; err = st; }
        else { if (up) st = 1; else if (ours) st = -1; err = st; }
        s += lag * (err - s);
        double inc = hz * pow2(reach * (s + 0.1 * err)) / sr;
        inc = !(inc > 0) ? 0 : inc > 0.45 ? 0.45 : inc;
        const double p = ph - std::floor(ph), h = p < 0.5 ? p + 0.5 : p - 0.5;
        B[in.d][0][v] = 2 * p - 1 - blep(p, inc);
        sq = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep(h, inc);
        ph += inc; if (ph >= times) ph -= times; if (!(ph >= 0 && ph < times)) ph = 0;
        K[in.b][v] = ph; K[in.b + 1][v] = s; K[in.b + 2][v] = st; K[in.b + 3][v] = in1; K[in.b + 4][v] = own; K[in.b + 5][v] = sq;
        break;
    }
    case BFOLD: {
        const double g = B[int(im) & 15][0][v];
        const double x0 = K[in.b][v], x1 = B[in.a][0][v] * g + K[in.b + 1][v], dx = x1 - x0;
        B[in.d][0][v] = std::fabs(dx) > 1e-6 ? (foldInt(x1) - foldInt(x0)) / dx : foldTri(0.5 * (x1 + x0));
        K[in.b][v] = x1;
        break;
    }
    case BCLEAN: {
        Near& nc = clean[v][xi.n];
        const double ax = B[in.a][0][v];
        switch (int(im)) {
        case 0: { const curve::Bend f; B[in.d][0][v] = nc.run(f, ax); break; }
        case 1: { const curve::Cubic f; B[in.d][0][v] = nc.run(f, ax); break; }
        case 2: { const curve::Flat f { std::fabs(K[in.b][v]) }; B[in.d][0][v] = nc.run(f, ax); break; }
        default: { const curve::Fold f; B[in.d][0][v] = nc.run(f, ax); break; }
        }
        break;
    }
    case BLPG: {
        const int q = int(im), mode = (q >> 4) & 3;
        double t = B[q & 15][0][v];
        double lv = K[in.b][v], s1 = K[in.b + 1][v], s2 = K[in.b + 2][v];
        const double up = K[in.b + 3][v], dn = K[in.b + 4][v], hz = K[in.b + 5][v], oct = K[in.b + 6][v], w = RPI / sr, top = 0.45 * sr;
        t = !(t >= 0) ? 0 : t > 1 ? 1 : t;
        if (t > lv) lv += (t - lv) * up;
        else lv += (t - lv) * dn * (0.25 + 1.5 * lv);
        double y = B[in.a][0][v];
        if (mode != 1) {
            if (!(lv == c[0] && hz == c[1] && oct == c[2] && sr == c[3])) {
                c[0] = lv; c[1] = hz; c[2] = oct; c[3] = sr;
                double f = hz * pow2((lv - 1) * oct); if (f > top) f = top;
                const double g = tanP(f * w);
                c[4] = g / (1 + g);
            }
            const double G = c[4];
            double e = (y - s1) * G; const double y1 = e + s1; s1 = y1 + e;
            e = (y1 - s2) * G; y = e + s2; s2 = y + e;
        }
        B[in.d][0][v] = mode == 2 ? y : y * lv;
        K[in.b][v] = lv < 1e-12 ? 0 : lv;
        K[in.b + 1][v] = std::fabs(s1) < 1e-30 ? 0 : s1;
        K[in.b + 2][v] = std::fabs(s2) < 1e-30 ? 0 : s2;
        break;
    }
    case BSTEP: {
        const int q = int(im), ns = ((q >> 8) & 15) + 1, play = int(K[in.b + 6][v]);
        const bool once = (q & 4096) != 0;
        const double timing = K[in.b + 7][v];
        double ph = K[in.b][v], lp = K[in.b + 2][v], lr = K[in.b + 3][v], at = K[in.b + 4][v], pace = K[in.b + 5][v];
        int st = std::clamp(int(K[in.b + 1][v]), 0, ns - 1);
        int first = 0; while (first < ns - 1 && !((play >> first) & 1)) ++first;
        if (!((play >> first) & 1)) first = 0;
        const auto next = [&] { for (int s = st + 1; s < ns; ++s) if ((play >> s) & 1) return s; return -1; };
        if (at < 0) { st = first; ph = 0; }
        const double p = B[q & 15][0][v], r = B[(q >> 4) & 15][0][v];
        if (r > 0.5 && !(lr > 0.5)) { st = first; ph = 0; }
        else if (p > 0.5 && !(lp > 0.5)) { const int s = next(); st = s < 0 ? first : s; ph = 0; }
        lp = p; lr = r;
        if (at != st) { at = st; pace = timing == 0 ? 1 : pow2(timing * K[in.b + 8 + st][v]); }
        B[in.d][0][v] = st + ph;
        double inc = B[in.a][0][v] * pace;
        if (!(inc > 0)) inc = 0;
        if (inc > 0.5) inc = 0.5;
        ph += inc;
        if (ph >= 1) {
            const int s = next();
            if (s < 0 && once) ph = 0.999999;
            else { ph -= 1; st = s < 0 ? first : s; }
        }
        K[in.b][v] = ph; K[in.b + 1][v] = st; K[in.b + 2][v] = lp; K[in.b + 3][v] = lr; K[in.b + 4][v] = at; K[in.b + 5][v] = pace;
        break;
    }
    case BSLOPE: {
        const int q = int(im);
        const double up = K[in.b + 4][v] * (q & 4096 ? pow2(B[(q >> 4) & 15][0][v]) : 1), dn = K[in.b + 5][v] * (q & 8192 ? pow2(B[(q >> 8) & 15][0][v]) : 1);
        double y = K[in.b][v], st = K[in.b + 1][v], tp = K[in.b + 2][v], left = K[in.b + 3][v];
        B[in.d][0][v] = slopeStep(B[in.a][0][v], B[q & 15][0][v], up, dn, y, st, tp, left);
        K[in.b][v] = y; K[in.b + 1][v] = st; K[in.b + 2][v] = tp; K[in.b + 3][v] = left;
        break;
    }
    case BRIDE: {
        const int q = int(im);
        double h[8]; for (int j = 0; j < 8; ++j) h[j] = K[in.b + 6 + j][v];
        double at = K[in.b][v], sp = K[in.b + 1][v], last = K[in.b + 2][v];
        B[in.d][0][v] = rideStep(B[in.a][0][v], B[q & 15][0][v], B[(q >> 4) & 15][0][v], h, K[in.b + 3][v], K[in.b + 4][v], K[in.b + 5][v], 0.01 * (48000 / hertz[v]), at, sp, last);
        K[in.b][v] = at; K[in.b + 1][v] = sp; K[in.b + 2][v] = last;
        break;
    }
    case BPICK: {
        const int q = int(im), ns = (q & 15) + 1;
        const double x = B[in.a][0][v], fl = std::floor(x);
        if (q == 49) B[in.d][0][v] = fl >= 0 && fl < 16 ? (int(K[in.b][v]) >> int(fl)) & 1 : 0;
        else if (q == 48) B[in.d][0][v] = x - fl < 0.5 ? 1 : 0;
        else if (q >= 32) B[in.d][0][v] = fl == q - 32 ? 1 : 0;
        else {
            const int s = !(fl > 0) ? 0 : fl > ns - 1 ? ns - 1 : int(fl);
            B[in.d][0][v] = q < 16 ? K[in.b + s][v] : K[in.b + s][v] + (K[in.b + (s + 1 < ns ? s + 1 : 0)][v] - K[in.b + s][v]) * (x - fl);
        }
        break;
    }
    case BQUANT: {
        const int q = int(im), own = q & 0xFFF, mask = own ? own : scaleMask, key = own ? (q >> 12) % 12 : scaleKey;
        const double x = B[in.a][0][v];
        if (!(x == c[0] && double(mask) == c[1] && double(key) == c[2])) {
            c[0] = x; c[1] = double(mask); c[2] = double(key);
            const double s = x * 12 - key;
            double cc = std::floor(s + 0.5);
            if (!(cc >= -240)) cc = -240;
            if (cc > 240) cc = 240;
            const int ni = int(cc), up = s >= cc ? 1 : -1;
            int pick = ni;
            for (int r = 0; r < 12; ++r) {
                const int n1 = ni + up * r, n2 = ni - up * r;
                if ((mask >> (((n1 % 12) + 12) % 12)) & 1) { pick = n1; break; }
                if ((mask >> (((n2 % 12) + 12) % 12)) & 1) { pick = n2; break; }
            }
            c[3] = double(pick + key) / 12;
        }
        B[in.d][0][v] = c[3];
        break;
    }
    case BDRIFT: {
        const double sd = K[in.b][v];
        uint32_t s = sd >= 0 && sd < 4294967296.0 ? uint32_t(sd) : 0u;
        const double c1 = K[in.b + 1][v];
        const bool old = c1 < -1.5;
        double cnt = old ? (c1 < -2.5 ? -3 - c1 : -1) : c1, tg = K[in.b + 2][v], y = K[in.b + 3][v];
        const double per = old ? 2 * hertz[v] : K[in.b + 4][v], co = old ? 0.3 / (2 * hertz[v]) : K[in.b + 5][v];
        if (cnt < 0) {
            s ^= salt[v] * 2654435761u; cnt = 0;
            if (old) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; y = tg; cnt = per; }
        }
        if (!(cnt > 0)) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; cnt = per; }
        cnt -= 1;
        y += (tg - y) * co;
        B[in.d][0][v] = y;
        K[in.b][v] = double(s); K[in.b + 1][v] = old ? -3 - cnt : cnt; K[in.b + 2][v] = tg; K[in.b + 3][v] = y;
        break;
    }
    case BSVF: {
        const int q = int(im), mode = (q >> 8) & 7;
        const bool cl = (q >> 11) & 1, ring = (q >> 12) & 1;
        double s0 = K[in.b][v], s1 = K[in.b + 1][v];
        const double sh = unit(K[in.b + 2][v]), mg = 1 / (sh > 0.5 ? sh : 1 - sh), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
        double f = B[q & 15][0][v], r = B[(q >> 4) & 15][0][v];
        if (!(f == c[0] && r == c[1] && sr == c[2])) {
            c[0] = f; c[1] = r; c[2] = sr;
            f = !(f >= low) ? low : f > top ? top : f;
            const double g = tanP(f * w), kk = svfDamp(r, ring), a1 = 1 / (1 + g * (g + kk));
            c[3] = a1; c[4] = g * a1; c[5] = g * c[4]; c[6] = kk;
        }
        const double x = B[in.a][0][v], v3 = x - s1, v1 = c[3] * s0 + c[4] * v3, v2 = s1 + c[4] * s0 + c[5] * v3;
        s0 = cl ? 2 * v1 - s0 : ring ? svfHold(2 * v1 - s0) : 2.5 * csatD((2 * v1 - s0) * 0.4);
        s1 = 2 * v2 - s1;
        const double lp = v2, bp = v1, hp = x - c[6] * bp - lp;
        B[in.d][0][v] = mode == 0 ? lp : mode == 1 ? bp : mode == 2 ? hp : mode == 3 ? lp + hp : ((1 - sh) * lp + sh * hp) * mg;
        K[in.b][v] = std::fabs(s0) < 1e-30 ? 0 : s0;
        K[in.b + 1][v] = std::fabs(s1) < 1e-30 ? 0 : s1;
        break;
    }
    case BDIODE: {
        const int q = int(im);
        double f = B[q & 15][0][v], r = B[(q >> 4) & 15][0][v];
        double z0 = K[in.b][v], z1 = K[in.b + 1][v], z2 = K[in.b + 2][v], z3 = K[in.b + 3][v], z4 = K[in.b + 4][v];
        const double thin = unit(K[in.b + 5][v]), drive = K[in.b + 6][v], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
        f = !(f >= low) ? low : f > top ? top : f;
        const double g = tanP(f * w), gd = g / 1.195, dg = 1 + 2 * gd;
        const double o = -gd;
        const double i1 = 1 / dg, c1 = o * i1;
        const double i2 = 1 / (dg - o * c1), c2 = o * i2;
        const double i3 = 1 / (dg - o * c2), c3 = o * i3;
        const double i4 = 1 / (1 + gd - o * c3);
        const double r1 = gd * i1, r2 = -o * r1 * i2, r3 = -o * r2 * i3, r4 = -o * r3 * i4;
        const double q11 = r4, q10 = r3 - c3 * q11, q9 = r2 - c2 * q10, q8 = r1 - c1 * q9;
        const double gh = g * 0.6 * thin, Gh = gh / (1 + gh), Kh = 18.4 * 1.04 * unit(r) * (1 - Gh), og = 1 + Kh * 0.35, iu = 1 / (1 + Kh * q11);
        const double p1 = z0 * i1, p2 = (z1 - o * p1) * i2, p3 = (z2 - o * p2) * i3, p4 = (z3 - o * p3) * i4;
        const double s4 = p4, s3 = p3 - c3 * s4, s2 = p2 - c2 * s3, s1 = p1 - c1 * s2;
        const double u = tanhD((B[in.a][0][v] * drive - Kh * (s4 - z4)) * iu);
        const double y1 = s1 + u * q8, y2 = s2 + u * q9, y3 = s3 + u * q10, y4 = s4 + u * q11;
        z0 = 2 * y1 - z0; z1 = 2 * y2 - z1; z2 = 2 * y3 - z2; z3 = 2 * y4 - z3;
        const double dv = (y4 - z4) * Gh, yh = dv + z4;
        z4 = yh + dv;
        B[in.d][0][v] = y4 * og;
        K[in.b][v] = std::fabs(z0) < 1e-30 ? 0 : z0;
        K[in.b + 1][v] = std::fabs(z1) < 1e-30 ? 0 : z1;
        K[in.b + 2][v] = std::fabs(z2) < 1e-30 ? 0 : z2;
        K[in.b + 3][v] = std::fabs(z3) < 1e-30 ? 0 : z3;
        K[in.b + 4][v] = std::fabs(z4) < 1e-30 ? 0 : z4;
        break;
    }
    case BUP: {
        double ktmp[12];
        for (int j = 0; j < 12; ++j) ktmp[j] = K[in.b + j][v];
        const double x = B[in.a][0][v];
        B[in.d][0][v] = hbPath(x, ktmp, 0);
        B[in.d][1][v] = hbPath(x, ktmp + 6, 1);
        for (int j = 0; j < 12; ++j) K[in.b + j][v] = std::fabs(ktmp[j]) < 1e-30 ? 0 : ktmp[j];
        break;
    }
    case BDOWN: {
        double ktmp[13];
        for (int j = 0; j < 13; ++j) ktmp[j] = K[in.b + j][v];
        const double e = B[in.a][0][v], od = B[in.a][1][v];
        B[in.d][0][v] = 0.5 * (hbPath(e, ktmp, 0) + hbPath(ktmp[12], ktmp + 6, 1));
        ktmp[12] = od;
        for (int j = 0; j < 13; ++j) K[in.b + j][v] = std::fabs(ktmp[j]) < 1e-30 ? 0 : ktmp[j];
        break;
    }
    case TREAD: {
        const Prog::Table& t = pr.tables[size_t(int(im) & 3)];
        const float* T = t.data->data();
        const int fr = t.frames, np = int(t.data->size()), len = np / fr, mode = (int(im) >> 4) & 3;
        if (mode == 0) {
            double ph = B[in.a][0][v] - std::floor(B[in.a][0][v]);
            if (!(ph >= 0 && ph < 1)) ph = 0;
            const double xp = ph * len, yf = unit(B[in.b][0][v]) * (fr - 1);
            int p0 = int(xp), f0 = int(yf);
            if (p0 >= len) p0 = len - 1;
            if (f0 >= fr - 1) f0 = fr > 1 ? fr - 2 : 0;
            const int p1 = p0 + 1 == len ? 0 : p0 + 1, f1 = fr > 1 ? f0 + 1 : 0;
            const double fx = xp - p0, fy = yf - f0;
            const float* r0 = T + f0 * len;
            const float* r1 = T + f1 * len;
            const double v0 = r0[p0] + (double(r0[p1]) - r0[p0]) * fx, v1 = r1[p0] + (double(r1[p1]) - r1[p0]) * fx;
            B[in.d][0][v] = v0 + (v1 - v0) * fy;
        } else {
            double xp = B[in.a][0][v];
            if (mode == 2) { xp -= std::floor(xp / np) * np; if (!(xp >= 0 && xp < np)) xp = 0; }
            if (!(xp >= 0 && xp <= np - 1)) { B[in.d][0][v] = 0; break; }
            const int p0 = int(xp), p1 = p0 + 1 < np ? p0 + 1 : mode == 2 ? 0 : p0;
            B[in.d][0][v] = T[p0] + (double(T[p1]) - T[p0]) * (xp - p0);
        }
        break;
    }
    default: break;
    }
}

void MachineQuad::run4v(const float* const inL[4], const float* const inR[4],
                        float* const outL[4], float* const outR[4],
                        int n, double bpm, double pos16, double inc16,
                        uint8_t activeMask) {
    if (!pr.ok || (activeMask & 0xFu) == 0) {
        for (int v = 0; v < 4; ++v) {
            if ((activeMask & (1u << v)) == 0) continue;
            if (outL && outL[v]) std::memset(outL[v], 0, size_t(n) * sizeof(float));
            if (outR && outR[v]) std::memset(outR[v], 0, size_t(n) * sizeof(float));
        }
        return;
    }
    renderLength = n;
    for (int i0 = 0; i0 < n; ++i0) {
        for (int v = 0; v < 4; ++v) {
            for (int q = 0; q < 4; ++q) K[q][v] = double(std::clamp(knobs[v][q], 0.f, 100.f) / 100.f);
            for (int q = 4; q < NKNOB; ++q) K[KP5 + q - 4][v] = double(std::clamp(knobs[v][q], 0.f, 100.f) / 100.f);
            K[4][v] = srate[v];
            K[5][v] = bpm;
            K[6][v] = 1.0 / srate[v];
            K[7][v] = pos16 + inc16 * i0;
            B[0][0][v] = (inL && inL[v]) ? double(inL[v][i0]) : 0.0;
            B[1][0][v] = (inR && inR[v]) ? double(inR[v][i0]) : 0.0;
        }
        for (const DecQ& q : dec) {
            const Ins& in = pr.code[q.insIdx];
            const double im = q.imm;
            const int slots = (q.os == 1 && !OPS[q.op].scalar) ? 2 : 1;
            for (int slot = 0; slot < slots; ++slot) {
            bool handled = true;
            switch (q.op) {
            case NOP: break;
#if S88_SIMD
            case KSET: storeD4(K[in.d], splatD4(im)); break;
            case KMOV: storeD4(K[in.d], loadD4(K[in.a])); break;
            case KADD: storeD4(K[in.d], loadD4(K[in.a]) + loadD4(K[in.b])); break;
            case KSUB: storeD4(K[in.d], loadD4(K[in.a]) - loadD4(K[in.b])); break;
            case KMUL: storeD4(K[in.d], loadD4(K[in.a]) * loadD4(K[in.b])); break;
            case KDIV: {
                const simd::d4 va = loadD4(K[in.a]), vb = loadD4(K[in.b]);
                storeD4(K[in.d], simd::sel(vb == 0.0, splatD4(0.0), va / vb));
                break;
            }
            case KMIN: storeD4(K[in.d], minD4(loadD4(K[in.a]), loadD4(K[in.b]))); break;
            case KMAX: storeD4(K[in.d], maxD4(loadD4(K[in.a]), loadD4(K[in.b]))); break;
            case KADDI: storeD4(K[in.d], loadD4(K[in.a]) + splatD4(im)); break;
            case KMULI: storeD4(K[in.d], loadD4(K[in.a]) * splatD4(im)); break;
            case KSIN: {
                simd::d4 x = loadD4(K[in.a]);
                x = x - simd::floor(x);
                const simd::m4 lo = x < 0.5;
                const simd::d4 y = simd::sel(lo, x, x - 0.5) * 2.0;
                const simd::d4 sgn = simd::sel(lo, splatD4(1.0), splatD4(-1.0));
                const simd::d4 t = y * (1.0 - y);
                storeD4(K[in.d], sgn * 16.0 * t / (5.0 - 4.0 * t));
                break;
            }
            case KFLOOR: storeD4(K[in.d], simd::floor(loadD4(K[in.a]))); break;
            case KCMP: storeD4(K[in.d], cmpD4(loadD4(K[in.a]), loadD4(K[in.b]), int(im))); break;
            case KSEL: storeD4(K[in.d], simd::sel(loadD4(K[in.b]) > 0.5, loadD4(K[in.a]), loadD4(K[in.d]))); break;
            case KIFNEG: storeD4(K[in.d], simd::sel(loadD4(K[in.d]) < 0.0, loadD4(K[in.a]), loadD4(K[in.d]))); break;
            case KLEN: storeD4(K[in.d], splatD4(0.0)); break;
            case KLAST: storeD4(K[in.d], loadD4(B[in.a][q.os == 1 ? 1 : 0])); break;
            case KNOTE: storeD4(K[in.d], im == 2 ? splatD4(double(trackNote)) : im != 0 ? loadD4(vel) : loadD4(gate)); break;
            case BSET: storeD4(B[in.d][slot], splatD4(im)); break;
            case BK: storeD4(B[in.d][slot], loadD4(K[in.a])); break;
            case BMOV: storeD4(B[in.d][slot], loadD4(B[in.a][slot])); break;
            case BADD: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) + loadD4(B[in.b][slot])); break;
            case BSUB: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) - loadD4(B[in.b][slot])); break;
            case BMUL: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) * loadD4(B[in.b][slot])); break;
            case BADDK: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) + loadD4(K[in.b])); break;
            case BMULK: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) * loadD4(K[in.b])); break;
            case BADDI: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) + splatD4(im)); break;
            case BMULI: storeD4(B[in.d][slot], loadD4(B[in.a][slot]) * splatD4(im)); break;
            case BMIN: storeD4(B[in.d][slot], minD4(loadD4(B[in.a][slot]), loadD4(B[in.b][slot]))); break;
            case BMAX: storeD4(B[in.d][slot], maxD4(loadD4(B[in.a][slot]), loadD4(B[in.b][slot]))); break;
            case BCLIP: { const double c = std::fabs(im); storeD4(B[in.d][slot], clampD4(loadD4(B[in.a][slot]), splatD4(-c), splatD4(c))); break; }
            case BABS: storeD4(B[in.d][slot], simd::abs(loadD4(B[in.a][slot]))); break;
            case BTANH: storeD4(B[in.d][slot], simd::tod(padeTanhF4(simd::tof(loadD4(B[in.a][slot]))))); break;
            case BSAT: storeD4(B[in.d][slot], simd::tod(sat3F4(simd::tof(loadD4(B[in.a][slot]))))); break;
            case BSIN: {
                simd::d4 x = loadD4(B[in.a][slot]);
                x = x - simd::floor(x);
                const simd::m4 lo = x < 0.5;
                const simd::d4 y = simd::sel(lo, x, x - 0.5) * 2.0;
                const simd::d4 sgn = simd::sel(lo, splatD4(1.0), splatD4(-1.0));
                const simd::d4 t = y * (1.0 - y);
                storeD4(B[in.d][slot], sgn * 16.0 * t / (5.0 - 4.0 * t));
                break;
            }
            case BCMP: storeD4(B[in.d][slot], cmpD4(loadD4(B[in.a][slot]), loadD4(B[in.b][slot]), int(im))); break;
            case BDIV: {
                const simd::d4 va = loadD4(B[in.a][slot]), vb = loadD4(B[in.b][slot]);
                storeD4(B[in.d][slot], simd::sel(vb == 0.0, splatD4(0.0), va / vb));
                break;
            }
            case BFLOOR: storeD4(B[in.d][slot], simd::floor(loadD4(B[in.a][slot]))); break;
            case BROUND: storeD4(B[in.d][slot], simd::round(loadD4(B[in.a][slot]))); break;
            case BSEL: storeD4(B[in.d][slot], simd::sel(loadD4(B[int(im) & 15][slot]) > 0.5, loadD4(B[in.a][slot]), loadD4(B[in.b][slot]))); break;
            case BAND: storeD4(B[in.d][slot], simd::sel((loadD4(B[in.a][slot]) > 0.5) & (loadD4(B[in.b][slot]) > 0.5), splatD4(1.0), splatD4(0.0))); break;
            case BOR:  storeD4(B[in.d][slot], simd::sel((loadD4(B[in.a][slot]) > 0.5) | (loadD4(B[in.b][slot]) > 0.5), splatD4(1.0), splatD4(0.0))); break;
            case BGT:  storeD4(B[in.d][slot], simd::sel(loadD4(B[in.a][slot]) > loadD4(B[in.b][slot]), splatD4(1.0), splatD4(0.0))); break;
            case BPHASE: {
                simd::d4 ph = loadD4(K[in.a]) + loadD4(K[in.b]);
                ph = simd::sel(ph >= 1.0, ph - 1.0, ph);
                storeD4(B[in.d][slot], ph);
                ph = simd::sel(ph >= 0.0, simd::sel(ph < 1.0, ph, splatD4(0.0)), splatD4(0.0));
                storeD4(K[in.a], ph);
                break;
            }
            case BGLIDE: {
                simd::d4 g = loadD4(K[in.a]);
                g = g + (loadD4(K[in.b]) - g) * splatD4(im);
                storeD4(K[in.a], g);
                storeD4(B[in.d][slot], g);
                break;
            }
            case BLAG: {
                simd::d4 g = loadD4(K[in.b]);
                g = g + (loadD4(B[in.a][slot]) - g) * splatD4(im);
                storeD4(K[in.b], g);
                storeD4(B[in.d][slot], g);
                break;
            }
            case BENV: {
                simd::d4 e = loadD4(K[in.b]);
                const simd::d4 ax = loadD4(B[in.a][slot]), up = loadD4(K[in.b + 1]), dn = loadD4(K[in.b + 2]);
                if (im != 0) e = simd::sel(ax > e, ax, e * dn);
                else e = e + (ax - e) * simd::sel(ax > e, up, dn);
                storeD4(B[in.d][slot], e);
                storeD4(K[in.b], simd::sel(simd::abs(e) < 1e-30, splatD4(0.0), e));
                break;
            }
            case BSLEW: {
                simd::d4 y = loadD4(K[in.b]);
                const simd::d4 up = loadD4(K[in.b + 1]), dn = loadD4(K[in.b + 2]);
                simd::d4 dv = loadD4(B[in.a][slot]) - y;
                dv = simd::sel(dv > up, up, simd::sel(dv < -dn, -dn, dv));
                y = y + dv;
                storeD4(K[in.b], y);
                storeD4(B[in.d][slot], y);
                break;
            }
            case BSH: {
                const simd::d4 tr = loadD4(B[int(im) & 15][slot]), ax = loadD4(B[in.a][slot]);
                const simd::d4 tp = loadD4(K[in.b + 1]);
                const simd::m4 trig = (tr > 0.5) & ~(tp > 0.5);
                const simd::d4 h = simd::sel(trig, ax, loadD4(K[in.b]));
                storeD4(K[in.b], h);
                storeD4(K[in.b + 1], tr);
                storeD4(B[in.d][slot], h);
                break;
            }
            case BQ: {
                Biquad4& bq = Q[in.b];
                const int ch = im != 0 ? 1 : 0;
                const simd::d4 x = simd::tod(simd::tof(loadD4(B[in.a][slot])));
                const simd::d4 z1 = loadD4(bq.z1[ch]), z2 = loadD4(bq.z2[ch]);
                const simd::d4 y = loadD4(bq.b0) * x + z1;
                storeD4(bq.z1[ch], loadD4(bq.b1) * x - loadD4(bq.a1) * y + z2);
                storeD4(bq.z2[ch], loadD4(bq.b2) * x - loadD4(bq.a2) * y);
                storeD4(B[in.d][slot], simd::tod(simd::tof(y)));
                break;
            }
            case BQGATE: {
                Biquad4& bq = Q[in.b];
                const int ch = int(im) >> 4;
                const simd::d4 ax = loadD4(B[in.a][slot]);
                const simd::m4 on = loadD4(B[int(im) & 15][slot]) > 0.0;
                const simd::d4 x = simd::tod(simd::tof(ax));
                const simd::d4 z1 = loadD4(bq.z1[ch]), z2 = loadD4(bq.z2[ch]);
                const simd::d4 y = loadD4(bq.b0) * x + z1;
                const simd::d4 nz1 = loadD4(bq.b1) * x - loadD4(bq.a1) * y + z2;
                const simd::d4 nz2 = loadD4(bq.b2) * x - loadD4(bq.a2) * y;
                storeD4(bq.z1[ch], simd::sel(on, nz1, z1));
                storeD4(bq.z2[ch], simd::sel(on, nz2, z2));
                storeD4(B[in.d][slot], simd::sel(on, simd::tod(simd::tof(y)), ax));
                break;
            }
            case BSLIDE: {
                const simd::d4 ka = loadD4(K[in.a]), kb = loadD4(K[in.b]);
                const double t = double(i0 + 1) / renderLength;
                const simd::d4 v = ka + (kb - ka) * splatD4(t);
                storeD4(B[in.d][slot], i0 + 1 == renderLength ? kb : v);
                if (i0 + 1 == renderLength) storeD4(K[in.a], kb);
                break;
            }
#endif
            case BNOISE:
                for (int v = 0; v < 4; ++v) {
                    const double val = K[in.a][v];
                    uint32_t s = val >= 0 && val < 4294967296.0 ? uint32_t(val) : 0u;
                    s = s * 1664525u + 1013904223u;
                    B[in.d][slot][v] = double(s >> 8) / double(1 << 23) - 1;
                    K[in.a][v] = double(s);
                }
                break;
            case BFUNC:
                for (int v = 0; v < 4; ++v) {
                    const int mode = int(im);
                    double y = K[in.b][v], st = K[in.b + 1][v], tp = K[in.b + 2][v];
                    const double ri = K[in.b + 3][v], fi = K[in.b + 4][v], sk = K[in.b + 5][v];
                    const double t = B[in.a][slot][v];
                    const bool hi = t > 0.5;
                    if (hi && !(tp > 0.5)) st = 1;
                    else if (mode == 1 && st != 1 && st != 2) st = 1;
                    tp = t;
                    if (st == 1) {
                        if (mode == 2 && !hi) st = 2;
                        else { y += ri; if (!(y < 1)) { y = 1; if (mode != 2) st = 2; } }
                    } else if (st == 2) {
                        y -= fi;
                        if (!(y > 0)) { y = 0; st = mode == 1 ? 1 : 0; }
                    }
                    B[in.d][slot][v] = sk == 0 ? y : y * (1 + sk) / (1 + sk * y);
                    K[in.b][v] = y; K[in.b + 1][v] = st; K[in.b + 2][v] = tp;
                }
                break;
            case BRECV:
                for (int v = 0; v < 4; ++v) B[in.d][slot][v] = double(auxIn[v][int(im)]);
                break;
            case BSEND:
                for (int v = 0; v < 4; ++v) auxOut[v][int(im)] = float(B[in.a][slot][v]);
                break;
            case BSIDE:
                for (int v = 0; v < 4; ++v) B[in.d][slot][v] = 0.0;
                break;
            case BCLOCK:
                for (int v = 0; v < 4; ++v) {
                    const double nb = std::max(K[in.b][v], 1.0 / 16);
                    const bool go = running || im == 0;
                    const double p0 = running ? pos16 + inc16 * i0 : K[in.b + 3][v];
                    const double c = p0 / (4 * nb);
                    B[in.d][slot][v] = im == 2 && (!running || c < 0) ? -1 : c - std::floor(c);
                    K[in.b + 1][v] = std::floor(c);
                    K[in.b + 2][v] = std::floor(p0 / 4);
                    K[in.b + 3][v] = go ? p0 + inc16 : p0;
                }
                break;
            default:
                handled = false;
                break;
            }
            if (!handled) {
#if !S88_SIMD
                switch (q.op) {
                case KSET: for (int v = 0; v < 4; ++v) K[in.d][v] = im; break;
                case KMOV: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v]; break;
                case KADD: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v] + K[in.b][v]; break;
                case KSUB: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v] - K[in.b][v]; break;
                case KMUL: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v] * K[in.b][v]; break;
                case KDIV: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.b][v] == 0 ? 0 : K[in.a][v] / K[in.b][v]; break;
                case KMIN: for (int v = 0; v < 4; ++v) K[in.d][v] = std::min(K[in.a][v], K[in.b][v]); break;
                case KMAX: for (int v = 0; v < 4; ++v) K[in.d][v] = std::max(K[in.a][v], K[in.b][v]); break;
                case KADDI: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v] + im; break;
                case KMULI: for (int v = 0; v < 4; ++v) K[in.d][v] = K[in.a][v] * im; break;
                case KSIN: for (int v = 0; v < 4; ++v) K[in.d][v] = sin2pi(K[in.a][v]); break;
                case KFLOOR: for (int v = 0; v < 4; ++v) K[in.d][v] = std::floor(K[in.a][v]); break;
                case KCMP: for (int v = 0; v < 4; ++v) K[in.d][v] = compareValues(K[in.a][v], K[in.b][v], int(im)); break;
                case KSEL: for (int v = 0; v < 4; ++v) if (K[in.b][v] > 0.5) K[in.d][v] = K[in.a][v]; break;
                case KIFNEG: for (int v = 0; v < 4; ++v) if (K[in.d][v] < 0) K[in.d][v] = K[in.a][v]; break;
                case KLEN: for (int v = 0; v < 4; ++v) K[in.d][v] = 0; break;
                case KLAST: for (int v = 0; v < 4; ++v) K[in.d][v] = B[in.a][q.os == 1 ? 1 : 0][v]; break;
                case KNOTE: for (int v = 0; v < 4; ++v) K[in.d][v] = im == 2 ? double(trackNote) : im != 0 ? vel[v] : gate[v]; break;
                case BSET: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = im; break;
                case BK: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = K[in.a][v]; break;
                case BMOV: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v]; break;
                case BADD: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] + B[in.b][slot][v]; break;
                case BSUB: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] - B[in.b][slot][v]; break;
                case BMUL: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] * B[in.b][slot][v]; break;
                case BADDK: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] + K[in.b][v]; break;
                case BMULK: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] * K[in.b][v]; break;
                case BADDI: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] + im; break;
                case BMULI: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.a][slot][v] * im; break;
                case BMIN: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::min(B[in.a][slot][v], B[in.b][slot][v]); break;
                case BMAX: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::max(B[in.a][slot][v], B[in.b][slot][v]); break;
                case BCLIP: { const double c = std::fabs(im); for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::clamp(B[in.a][slot][v], -c, c); break; }
                case BABS: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::fabs(B[in.a][slot][v]); break;
                case BTANH: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = padeTanh(float(B[in.a][slot][v])); break;
                case BSAT: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = sat3(float(B[in.a][slot][v])); break;
                case BSIN: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = sin2pi(B[in.a][slot][v]); break;
                case BCMP: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = compareValues(B[in.a][slot][v], B[in.b][slot][v], int(im)); break;
                case BDIV: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[in.b][slot][v] == 0 ? 0 : B[in.a][slot][v] / B[in.b][slot][v]; break;
                case BFLOOR: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::floor(B[in.a][slot][v]); break;
                case BROUND: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = std::round(B[in.a][slot][v]); break;
                case BSEL: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = B[int(im) & 15][slot][v] > 0.5 ? B[in.a][slot][v] : B[in.b][slot][v]; break;
                case BAND: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = (B[in.a][slot][v] > 0.5 && B[in.b][slot][v] > 0.5) ? 1.0 : 0.0; break;
                case BOR: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = (B[in.a][slot][v] > 0.5 || B[in.b][slot][v] > 0.5) ? 1.0 : 0.0; break;
                case BGT: for (int v = 0; v < 4; ++v) B[in.d][slot][v] = (B[in.a][slot][v] > B[in.b][slot][v]) ? 1.0 : 0.0; break;
                case BPHASE: for (int v = 0; v < 4; ++v) { double ph = K[in.a][v] + K[in.b][v]; if (ph >= 1) ph -= 1; B[in.d][slot][v] = ph; if (!(ph >= 0 && ph < 1)) ph = 0; K[in.a][v] = ph; } break;
                case BGLIDE: for (int v = 0; v < 4; ++v) { K[in.a][v] += (K[in.b][v] - K[in.a][v]) * im; B[in.d][slot][v] = K[in.a][v]; } break;
                case BLAG: for (int v = 0; v < 4; ++v) { K[in.b][v] += (B[in.a][slot][v] - K[in.b][v]) * im; B[in.d][slot][v] = K[in.b][v]; } break;
                case BENV: for (int v = 0; v < 4; ++v) { double e = K[in.b][v]; const double ax = B[in.a][slot][v]; if (im != 0) e = ax > e ? ax : e * K[in.b + 2][v]; else e += (ax - e) * (ax > e ? K[in.b + 1][v] : K[in.b + 2][v]); B[in.d][slot][v] = e; K[in.b][v] = std::fabs(e) < 1e-30 ? 0 : e; } break;
                case BSLEW: for (int v = 0; v < 4; ++v) { double y = K[in.b][v], dv = B[in.a][slot][v] - y; const double up = K[in.b + 1][v], dn = K[in.b + 2][v]; if (dv > up) dv = up; else if (dv < -dn) dv = -dn; y += dv; K[in.b][v] = y; B[in.d][slot][v] = y; } break;
                case BSH: for (int v = 0; v < 4; ++v) { const double tr = B[int(im) & 15][slot][v], tp = K[in.b + 1][v]; if (tr > 0.5 && !(tp > 0.5)) K[in.b][v] = B[in.a][slot][v]; K[in.b + 1][v] = tr; B[in.d][slot][v] = K[in.b][v]; } break;
                case BQ: for (int v = 0; v < 4; ++v) { Biquad4& bq = Q[in.b]; const int ch = im != 0 ? 1 : 0; const double x = double(float(B[in.a][slot][v])); const double y = bq.b0[v] * x + bq.z1[ch][v]; bq.z1[ch][v] = bq.b1[v] * x - bq.a1[v] * y + bq.z2[ch][v]; bq.z2[ch][v] = bq.b2[v] * x - bq.a2[v] * y; B[in.d][slot][v] = double(float(y)); } break;
                case BQGATE: for (int v = 0; v < 4; ++v) { Biquad4& bq = Q[in.b]; const int ch = int(im) >> 4; const double ax = B[in.a][slot][v]; if (B[int(im) & 15][slot][v] > 0) { const double x = double(float(ax)); const double y = bq.b0[v] * x + bq.z1[ch][v]; bq.z1[ch][v] = bq.b1[v] * x - bq.a1[v] * y + bq.z2[ch][v]; bq.z2[ch][v] = bq.b2[v] * x - bq.a2[v] * y; B[in.d][slot][v] = double(float(y)); } else B[in.d][slot][v] = ax; } break;
                case BSLIDE: for (int v = 0; v < 4; ++v) { const double ka = K[in.a][v], kb = K[in.b][v]; B[in.d][slot][v] = i0 + 1 == renderLength ? kb : ka + (kb - ka) * (double(i0 + 1) / renderLength); if (i0 + 1 == renderLength) K[in.a][v] = kb; } break;
                default:
                    if (slot == 1) {
                        int brd[8], bwr[2], nbr = 0, nbw = 0, uniq[10], nu = 0;
                        blockAccess(in, brd, nbr, bwr, nbw);
                        for (int k = 0; k < nbr; ++k) { bool dup = false; for (int u = 0; u < nu; ++u) if (uniq[u] == brd[k]) dup = true; if (!dup) uniq[nu++] = brd[k]; }
                        for (int k = 0; k < nbw; ++k) { bool dup = false; for (int u = 0; u < nu; ++u) if (uniq[u] == bwr[k]) dup = true; if (!dup) uniq[nu++] = bwr[k]; }
                        for (int u = 0; u < nu; ++u) for (int v = 0; v < 4; ++v) std::swap(B[uniq[u]][0][v], B[uniq[u]][1][v]);
                        for (int v = 0; v < 4; ++v) runLaneOp(q, in, 1, v, bpm, pos16, inc16, i0);
                        for (int u = 0; u < nu; ++u) for (int v = 0; v < 4; ++v) std::swap(B[uniq[u]][0][v], B[uniq[u]][1][v]);
                    } else {
                        for (int v = 0; v < 4; ++v) runLaneOp(q, in, 1, v, bpm, pos16, inc16, i0);
                    }
                    break;
                }
#else
                if (slot == 1) {
                    int brd[8], bwr[2], nbr = 0, nbw = 0, uniq[10], nu = 0;
                    blockAccess(in, brd, nbr, bwr, nbw);
                    for (int k = 0; k < nbr; ++k) { bool dup = false; for (int u = 0; u < nu; ++u) if (uniq[u] == brd[k]) dup = true; if (!dup) uniq[nu++] = brd[k]; }
                    for (int k = 0; k < nbw; ++k) { bool dup = false; for (int u = 0; u < nu; ++u) if (uniq[u] == bwr[k]) dup = true; if (!dup) uniq[nu++] = bwr[k]; }
                    for (int u = 0; u < nu; ++u) for (int v = 0; v < 4; ++v) std::swap(B[uniq[u]][0][v], B[uniq[u]][1][v]);
                    for (int v = 0; v < 4; ++v) runLaneOp(q, in, 1, v, bpm, pos16, inc16, i0);
                    for (int u = 0; u < nu; ++u) for (int v = 0; v < 4; ++v) std::swap(B[uniq[u]][0][v], B[uniq[u]][1][v]);
                } else {
                    for (int v = 0; v < 4; ++v) runLaneOp(q, in, 1, v, bpm, pos16, inc16, i0);
                }
#endif
            }
            if (__builtin_expect(q.f, 0)) {
                if (OPS[q.op].scalar) {
                    if (OPS[q.op].d == K_KW) for (int v = 0; v < 4; ++v) K[in.d][v] = double(float(K[in.d][v]));
                } else if (OPS[q.op].d == K_B) {
                    for (int v = 0; v < 4; ++v) B[in.d][slot][v] = double(float(B[in.d][slot][v]));
                    if (q.op == BUP) for (int v = 0; v < 4; ++v) B[in.d][1][v] = double(float(B[in.d][1][v]));
                }
            }
            }
        }
        for (int v = 0; v < 4; ++v) {
            if ((activeMask & (1u << v)) == 0) continue;
            if (outL && outL[v]) outL[v][i0] = float(B[0][0][v]);
            if (outR && outR[v]) outR[v][i0] = float(B[1][0][v]);
        }
        tick = (tick + 1u) & 7u;
        if (++since >= CHUNK) {
            since = 0;
            for (int j = 0; j < nkw; ++j) {
                const int r = kw[j];
                for (int v = 0; v < 4; ++v) if (!std::isfinite(K[r][v])) K[r][v] = 0.0;
            }
            if (qused) for (int q = 0; q < NBQ; ++q) if ((qused >> q) & 1) {
                for (int v = 0; v < 4; ++v)
                    if (!std::isfinite(Q[q].z1[0][v] + Q[q].z1[1][v] + Q[q].z2[0][v] + Q[q].z2[1][v])) Q[q].resetLane(v);
            }
        }
    }
}

} // namespace s88::mc
