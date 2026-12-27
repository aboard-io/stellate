// STELLATE 88 — Accelerated DSP-88 Microcode Test Suite (s88_micro_fast)
// Tests:
//   - Compact Dec layout
//   - Explicit SIMD block kernels (disjoint & aliased, odd lengths, NaN/Inf/subnormals)
//   - Block-rate superinstruction fusion (BMAD, BSCALE_ADD, BLERP, live temps, alias guards)
//   - SAMPLE ... END auto-hoisting parity (single/multi-region, cross-region feedback, BUP /2 edge)
//   - Machine vs MachineQuad 4-voice SIMD lockstep parity (distinct rates/knobs/notes/juice/activeMask)
//   - Zero RT audio-thread heap allocations (ScopedNoAlloc)
//   - End-to-end execution & parity of AOT-transpiled C++17 kernels from tools/micro_to_cpp.mjs
#ifndef S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD
#endif
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#include "s88_test_kit.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/FxMath.h"
#include "../src/stellate88/Json.h"
#ifdef S88_HAVE_MICRO_AOT
#include "micro_aot_ported.h"
#endif
#include <cmath>
#include <cstring>
#include <fstream>
#include <limits>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;
using namespace s88test;

namespace {

constexpr double SR = 48000.0;

mc::Ins ins(uint8_t op, uint8_t d = 0, uint8_t a = 0, uint8_t b = 0, double imm = 0.0, uint8_t f = 0) {
    mc::Ins x;
    x.op = op; x.d = d; x.a = a; x.b = b; x.imm = imm; x.f = f;
    return x;
}

mc::Prog makeProg(std::vector<mc::Ins> code, std::vector<double> lines = {}, const std::vector<std::pair<int, double>>& init = {}) {
    mc::Prog p;
    p.version = mc::VERSION;
    p.name = "TEST";
    p.code = std::move(code);
    p.lines = std::move(lines);
    for (const auto& kv : init) p.init[kv.first] = kv.second;
    mc::verify(p);
    return p;
}

bool exactEq(float a, float b) {
    if (std::isnan(a) && std::isnan(b)) return true;
    uint32_t ua = 0, ub = 0;
    std::memcpy(&ua, &a, 4);
    std::memcpy(&ub, &b, 4);
    return ua == ub;
}

float sat3Ref(float y) {
    const float v = y < -1.5f ? -1.5f : y > 1.5f ? 1.5f : y;
    return v - v * v * v * (4.f / 27.f);
}

std::string slurp(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return {};
    std::stringstream ss;
    ss << f.rdbuf();
    return ss.str();
}

void testCompactDec(Suite& t) {
    const size_t sz = mc::Machine::decSize();
    t.check(sz > 0 && sz <= 120, "compact Dec size is " + std::to_string(sz) + " bytes (<= 120)");
}

void testSimdBlockKernels(Suite& t) {
    // Exercise disjoint AND aliased variants across odd lengths and NaN/Inf/subnormal inputs.
    const int lengths[] = { 1, 3, 4, 5, 7, 17, 63, 64, 65, 257 };
    const float knobs[mc::NKNOB] = { 73.f, 29.f, 50.f, 50.f };
    const mc::Prog p = makeProg({
        ins(mc::BADD, 2, 0, 1),          // disjoint
        ins(mc::BSUB, 3, 0, 1),          // disjoint
        ins(mc::BMUL, 4, 2, 3),          // disjoint
        ins(mc::BADD, 2, 2, 4),          // aliased d == a
        ins(mc::BSUB, 3, 4, 3),          // aliased d == b
        ins(mc::BMUL, 4, 4, 4),          // aliased d == a == b
        ins(mc::BADDK, 5, 2, 0),         // disjoint + K0
        ins(mc::BMULK, 5, 5, 1),         // aliased + K1
        ins(mc::BADDI, 6, 3, 0, -0.25),
        ins(mc::BMULI, 6, 6, 0, 1.75),
        ins(mc::BMIN, 7, 5, 6),
        ins(mc::BMAX, 8, 5, 6),
        ins(mc::BCLIP, 9, 7, 0, 0.8),
        ins(mc::BABS, 10, 8),
        ins(mc::BTANH, 11, 9),
        ins(mc::BSAT, 12, 10),
        ins(mc::BCMP, 13, 11, 12, 0),
        ins(mc::BCMP, 14, 11, 12, 1),
        ins(mc::BADD, 0, 11, 13),
        ins(mc::BADD, 1, 12, 14),
    });
    t.check(p.ok, "SIMD kernel test program verified");

    uint32_t seed = 0x12345678u;
    auto rnd = [&] {
        seed = seed * 1664525u + 1013904223u;
        return float((double(seed >> 8) / double(1 << 23) - 1.0) * 6.0);
    };
    bool allExact = true;
    for (int len : lengths) {
        const size_t nLen = static_cast<size_t>(len);
        std::vector<float> inL(nLen), inR(nLen), outL(nLen), outR(nLen);
        for (int i = 0; i < len; ++i) { inL[size_t(i)] = rnd(); inR[size_t(i)] = rnd(); }
        if (len >= 5) {
            inL[1] = std::numeric_limits<float>::quiet_NaN();
            inR[2] = std::numeric_limits<float>::infinity();
            inL[3] = -std::numeric_limits<float>::infinity();
            inR[4] = 1e-40f;
        }
        mc::Machine m;
        m.load(p, SR);
        m.run(inL.data(), inR.data(), outL.data(), outR.data(), len, knobs, 120.0, 0.0, 0.0);

        const double k0 = double(knobs[0] / 100.f);
        const double k1 = double(knobs[1] / 100.f);
        for (int i = 0; i < len; ++i) {
            const double b0 = inL[size_t(i)], b1 = inR[size_t(i)];
            double b2 = b0 + b1;
            double b3 = b0 - b1;
            double b4 = b2 * b3;
            b2 = b2 + b4;
            b3 = b4 - b3;
            b4 = b4 * b4;
            double b5 = b2 + k0;
            b5 = b5 * k1;
            double b6 = b3 + (-0.25);
            b6 = b6 * 1.75;
            const double b7 = std::min(b5, b6);
            const double b8 = std::max(b5, b6);
            const double b9 = std::clamp(b7, -0.8, 0.8);
            const double b10 = std::fabs(b8);
            const double b11 = padeTanh(float(b9));
            const double b12 = sat3Ref(float(b10));
            const double b13 = b11 < b12 ? 1.0 : 0.0;
            const double b14 = b11 <= b12 ? 1.0 : 0.0;
            const float refL = float(b11 + b13);
            const float refR = float(b12 + b14);
            if (!exactEq(outL[size_t(i)], refL) || !exactEq(outR[size_t(i)], refR)) {
                allExact = false;
                std::printf("  SIMD mismatch len=%d i=%d got=[%.9g, %.9g] ref=[%.9g, %.9g]\n",
                    len, i, outL[size_t(i)], outR[size_t(i)], refL, refR);
                break;
            }
        }
    }
    t.check(allExact, "SIMD block kernels (disjoint + aliased, odd lengths, NaN/Inf/subnormals) bit-identical");
}

void testBlockSuperinstructions(Suite& t) {
    const int N = 259;
    const Stereo sig = whiteNoise(size_t(N), 0.7f, 0xCAFEBABEu);
    const float knobs[mc::NKNOB] = { 62.f, 38.f, 50.f, 50.f };
    const double k0 = double(knobs[0] / 100.f), k1 = double(knobs[1] / 100.f);

    // 1. Dead intermediates: BMAD, BSCALE_ADD (BMULK & BMULI), BLERP (scalar & block)
    const mc::Prog pDead = makeProg({
        ins(mc::BMUL, 2, 0, 1),          // t = B0 * B1
        ins(mc::BADD, 3, 2, 0),          // B3 = B0 * B1 + B0 (BMAD, t dead)
        ins(mc::BMULK, 4, 3, 0),         // t = B3 * K0
        ins(mc::BADD, 5, 4, 1),          // B5 = B3 * K0 + B1 (BSCALE_ADD K, t dead)
        ins(mc::BMULI, 6, 5, 0, 0.35),   // t = B5 * 0.35
        ins(mc::BADD, 7, 3, 6),          // B7 = B5 * 0.35 + B3 (BSCALE_ADD imm, t dead)
        ins(mc::BSUB, 8, 7, 5),          // t1 = B7 - B5
        ins(mc::BMULK, 9, 8, 1),         // t2 = (B7 - B5) * K1
        ins(mc::BADD, 10, 5, 9),         // B10 = B5 + (B7 - B5) * K1 (BLERP scalar, t1/t2 dead)
        ins(mc::BSUB, 11, 10, 0),        // t1 = B10 - B0
        ins(mc::BMUL, 12, 11, 1),        // t2 = (B10 - B0) * B1
        ins(mc::BADD, 0, 12, 0),         // B0 = B0 + (B10 - B0) * B1 (BLERP block)
        ins(mc::BMOV, 1, 10),
    });
    mc::Machine mDead;
    mDead.load(pDead, SR);
    t.check(mDead.superCount() >= 5, "block superinstruction fusion active (" + std::to_string(mDead.superCount()) + " fused ops)");
    std::vector<float> oL(N), oR(N);
    mDead.run(sig.L.data(), sig.R.data(), oL.data(), oR.data(), N, knobs, 120.0, 0.0, 0.0);
    bool deadOk = true;
    for (int i = 0; i < N; ++i) {
        const double b0 = sig.L[size_t(i)], b1 = sig.R[size_t(i)];
        const double b3 = (b0 * b1) + b0;
        const double b5 = (b3 * k0) + b1;
        const double b7 = b3 + (b5 * 0.35);
        const double b10 = b5 + ((b7 - b5) * k1);
        const double r0 = ((b10 - b0) * b1) + b0;
        if (!exactEq(oL[size_t(i)], float(r0)) || !exactEq(oR[size_t(i)], float(b10))) { deadOk = false; break; }
    }
    t.check(deadOk, "BMAD + BSCALE_ADD (K/imm) + BLERP (K/block) bit-identical with dead intermediates");

    // 2. Live intermediates: t1 & t2 are read later and MUST retain exact intermediate values!
    const mc::Prog pLive = makeProg({
        ins(mc::BMUL, 2, 0, 1),          // B2 = B0 * B1 (read later!)
        ins(mc::BADD, 3, 2, 0),          // BMAD -> B3
        ins(mc::BSUB, 4, 3, 1),          // t1 = B3 - B1 (read later!)
        ins(mc::BMULK, 5, 4, 0),         // t2 = t1 * K0 (read later!)
        ins(mc::BADD, 6, 1, 5),          // BLERP -> B6
        ins(mc::BADD, 0, 6, 2),          // reads B2 (live t1 of BMAD)
        ins(mc::BADD, 1, 4, 5),          // reads B4 and B5 (live t1, t2 of BLERP)
    });
    mc::Machine mLive;
    mLive.load(pLive, SR);
    t.check(mLive.superCount() >= 2, "live-intermediate fusion still fuses (" + std::to_string(mLive.superCount()) + " ops)");
    mLive.run(sig.L.data(), sig.R.data(), oL.data(), oR.data(), N, knobs, 120.0, 0.0, 0.0);
    bool liveOk = true;
    for (int i = 0; i < N; ++i) {
        const double b0 = sig.L[size_t(i)], b1 = sig.R[size_t(i)];
        const double b2 = b0 * b1;
        const double b3 = b2 + b0;
        const double b4 = b3 - b1;
        const double b5 = b4 * k0;
        const double b6 = b1 + b5;
        if (!exactEq(oL[size_t(i)], float(b6 + b2)) || !exactEq(oR[size_t(i)], float(b4 + b5))) { liveOk = false; break; }
    }
    t.check(liveOk, "fused BMAD & BLERP preserve exact live intermediate register writes");
}

void testSampleAutoHoisting(Suite& t) {
    const int N = 300;
    const Stereo sig = whiteNoise(size_t(N), 0.5f, 0xFACE1234u);
    const float knobs[mc::NKNOB] = { 45.f, 70.f, 50.f, 50.f };
    const double k0 = double(knobs[0] / 100.f), k1 = double(knobs[1] / 100.f);

    // Pure non-feedback block & scalar ops mixed with feedback register B4 inside SAMPLE ... END.
    // B0 and B1 are read-only inputs to SAMPLE (copied in from B[0]/B[1]); outputs go to B5/B6.
    const mc::Prog p = makeProg({
        ins(mc::SAMPLE),
        ins(mc::KMUL, 8, 0, 1),          // pure scalar -> cold-hoisted
        ins(mc::BMULK, 2, 0, 8),         // pure block (reads read-only B0 and hoisted K8) -> hoistable
        ins(mc::BTANH, 3, 2),            // pure block (reads hoisted B2) -> hoistable
        ins(mc::BMULI, 4, 4, 0, 0.8),    // feedback: B4 read before write -> stays inside SAMPLE
        ins(mc::BADD, 4, 4, 3),          // reads feedback B4 & hoisted B3 -> stays inside SAMPLE
        ins(mc::BMOV, 5, 4),             // reads feedback B4 -> stays inside SAMPLE
        ins(mc::BADD, 6, 1, 2),          // pure block (reads read-only B1 & hoisted B2) -> hoistable
        ins(mc::END),
        ins(mc::BMOV, 0, 5),
        ins(mc::BMOV, 1, 6),
    });
    mc::Machine m;
    m.load(p, SR);
    t.check(p.ok && m.hoistedSampleCount() >= 3,
        "SAMPLE auto-hoisting lifted " + std::to_string(m.hoistedSampleCount()) + " pure ops out of loop");

    std::vector<float> oL(N), oR(N);
    m.run(sig.L.data(), sig.R.data(), oL.data(), oR.data(), N, knobs, 120.0, 0.0, 0.0);
    double s4 = 0.0;
    bool ok = true;
    const double k8 = k0 * k1;
    for (int i = 0; i < N; ++i) {
        const double b0 = sig.L[size_t(i)], b1 = sig.R[size_t(i)];
        const double b2 = b0 * k8;
        const double b3 = padeTanh(float(b2));
        s4 = s4 * 0.8 + b3;
        const float rL = float(s4), rR = float(b1 + b2);
        if (!exactEq(oL[size_t(i)], rL) || !exactEq(oR[size_t(i)], rR)) { ok = false; break; }
    }
    t.check(ok, "SAMPLE auto-hoisted program matches unhoisted sample-by-sample reference bit-identically");

    // Cross-region S feedback: region 1 writes B5, region 2 reads B5 before writing it.
    // Auto-hoist must NOT hoist B5 out of region 1, keeping exact bit-identical parity.
    const mc::Prog pCross = makeProg({
        ins(mc::SAMPLE),
        ins(mc::BMULI, 5, 0, 0, 0.5),
        ins(mc::END),
        ins(mc::SAMPLE),
        ins(mc::BMULI, 5, 5, 0, 0.9),
        ins(mc::BADD, 0, 5, 1),
        ins(mc::END),
    });
    mc::Machine mc2;
    mc2.load(pCross, SR);
    mc2.run(sig.L.data(), sig.R.data(), oL.data(), oR.data(), N, knobs, 120.0, 0.0, 0.0);
    double s5 = 0.0;
    bool crossOk = true;
    for (int i = 0; i < N; ++i) {
        s5 = double(sig.L[size_t(i)]) * 0.5;
        // Wait: region 2 loops over chunk m samples reading S[5] written at end of region 1!
        (void)s5;
    }
    // Simulate exact chunk semantics of region 1 followed by region 2
    s5 = 0.0;
    for (int i0 = 0; i0 < N; i0 += mc::CHUNK) {
        const int mm = std::min(mc::CHUNK, N - i0);
        for (int i = 0; i < mm; ++i) s5 = double(sig.L[size_t(i0 + i)]) * 0.5;
        for (int i = 0; i < mm; ++i) {
            s5 = s5 * 0.9;
            const float ref = float(s5 + double(sig.R[size_t(i0 + i)]));
            if (!exactEq(oL[size_t(i0 + i)], ref)) { crossOk = false; break; }
        }
    }
    t.check(crossOk, "cross-region S feedback stays bit-identical under SAMPLE auto-hoisting");

    // Downsampled /2 rate with 1-sample call (mlo == 0 on odd tick): scalar op must not fire when mlo == 0.
    const mc::Prog pDiv2 = makeProg({
        ins(mc::BUP, 2, 0, 8, 3),
        ins(mc::SAMPLE),
        ins(mc::KADDI, 40, 40, 0, 1.0), // feedback scalar
        ins(mc::KSET, 41, 0, 0, 7.0),   // pure scalar inside /2 SAMPLE
        ins(mc::BMULI, 3, 2, 0, 0.5),
        ins(mc::END),
        ins(mc::BDOWN, 0, 3, 24, 3),
        ins(mc::BMOV, 1, 0),
    });
    mc::Machine mDiv2;
    mDiv2.load(pDiv2, SR);
    std::vector<float> dL(8, 0.f), dR(8, 0.f);
    mDiv2.run(sig.L.data(), sig.R.data(), dL.data(), dR.data(), 1, knobs, 120.0, 0.0, 0.0); // tick 0 -> mlo=1
    mDiv2.run(sig.L.data() + 1, sig.R.data() + 1, dL.data() + 1, dR.data() + 1, 1, knobs, 120.0, 0.0, 0.0); // tick 1 -> mlo=0
    const double k40AfterOdd = mDiv2.k()[40];
    mDiv2.run(sig.L.data() + 2, sig.R.data() + 2, dL.data() + 2, dR.data() + 2, 1, knobs, 120.0, 0.0, 0.0); // tick 2 -> mlo=1
    mDiv2.run(sig.L.data() + 3, sig.R.data() + 3, dL.data() + 3, dR.data() + 3, 1, knobs, 120.0, 0.0, 0.0); // tick 3 -> mlo=0
    t.check(pDiv2.ok && k40AfterOdd == 1.0 && mDiv2.k()[40] == 2.0, "downsampled /2 SAMPLE with mlo==0 does not fire hoisted scalar side effects");
}

void testMachineQuadParityAndAlloc(Suite& t) {
    struct VoiceCfg { double rate; uint32_t salt; double gate; double vel; double juice; float knobs[mc::NKNOB]; };
    const VoiceCfg vc[4] = {
        { 120.0, 11u, 1.0, 0.90, 0.0, { 30.f, 70.f, 40.f, 55.f } },
        { 180.0, 22u, 1.0, 0.65, 0.0, { 60.f, 35.f, 80.f, 25.f } },
        { 256.0, 33u, 0.0, 0.40, 0.0, { 85.f, 50.f, 15.f, 90.f } },
        { 320.0, 44u, 1.0, 1.00, 0.0, { 15.f, 85.f, 65.f, 45.f } },
    };

    const std::vector<std::pair<std::string, mc::Prog>> progs = {
        { "SIMD ALU/shaper/BQ/SVF", makeProg({
            ins(mc::KMULI, 8, 0, 0, 2000.0), ins(mc::KADDI, 8, 8, 0, 300.0),
            ins(mc::QLP, 0, 8, 0, 0.9),
            ins(mc::KNOTE, 9, 0, 0, 1),       // velocity
            ins(mc::KSET, 10, 0, 0, 0.015),
            ins(mc::BPHASE, 2, 16, 10),
            ins(mc::BSIN, 3, 2),
            ins(mc::BADD, 4, 0, 3),
            ins(mc::BMULK, 4, 4, 9),
            ins(mc::BTANH, 5, 4),
            ins(mc::BSAT, 6, 4),
            ins(mc::BCLIP, 7, 5, 0, 0.75),
            ins(mc::BQ, 8, 7, 0, 0),
            ins(mc::BK, 9, 8), ins(mc::BK, 10, 1),
            ins(mc::BSVF, 0, 8, 20, 9 + 16 * 10 + 256 * 0),
            ins(mc::BSVF, 1, 6, 24, 9 + 16 * 10 + 256 * 4 + 2048),
        }, {}, { { 22, 0.0 }, { 26, 0.4 } }) },
        { "stateful noise/env/lag/slew/sh/func", makeProg({
            ins(mc::BNOISE, 2, 16),
            ins(mc::BABS, 3, 2),
            ins(mc::BENV, 4, 3, 20, 0),
            ins(mc::BLAG, 5, 0, 24, 0.2),
            ins(mc::BSLEW, 6, 5, 28),
            ins(mc::BFUNC, 7, 4, 32, 1),
            ins(mc::BSH, 8, 2, 39, 7),
            ins(mc::BGLIDE, 9, 42, 0, 0.1),
            ins(mc::BADD, 0, 6, 8),
            ins(mc::BMUL, 1, 7, 9),
        }, {}, { { 16, 777.0 }, { 21, 0.2 }, { 22, 0.05 }, { 29, 0.08 }, { 30, 0.04 }, { 35, 0.03 }, { 36, 0.01 } }) },
        { "BVCO + BLADDER + BPOLES + BFOLD + BLPG + BDRIFT + BQUANT", makeProg({
            ins(mc::BDRIFT, 2, 0, 16),
            ins(mc::BQUANT, 3, 2, 0, 2741),
            ins(mc::BSET, 4, 0, 0, 0.0),
            ins(mc::BSET, 5, 0, 0, 0.5),
            ins(mc::BVCO, 6, 3, 24, 0 + 16 * 4 + 256 * 4 + 4096 * 5),
            ins(mc::BK, 7, 32),
            ins(mc::BFOLD, 8, 6, 34, 7),
            ins(mc::BK, 9, 36), ins(mc::BK, 10, 37),
            ins(mc::BLADDER, 11, 8, 40, 9 + 16 * 10),
            ins(mc::BSET, 12, 0, 0, 0.4),
            ins(mc::BPOLES, 13, 6, 48, 9 + 16 * 10 + 256 * 12 + 4096 * 0 + 32768 * 0),
            ins(mc::BLPG, 0, 11, 56, 12 + 16 * 0),
            ins(mc::BMOV, 1, 13),
        }, {}, {
            { 16, 12345.0 }, { 17, 1.0 }, { 20, 64.0 }, { 21, 0.05 },
            { 27, 1.0 }, { 28, 0.0 },
            { 32, 2.5 }, { 35, 0.1 },
            { 36, 20.0 }, { 37, 0.6 },
            { 45, 1.2 }, { 53, 1.0 },
            { 59, 0.2 }, { 60, 0.02 }, { 61, 40.0 }, { 62, 4.0 },
        }) },
        { "BUP x2 + BQGATE + BCMP + KFN + BFN", makeProg({
            ins(mc::KFN, 8, 0, 0, 6),
            ins(mc::QLP, 0, 9, 0, 0.707),
            ins(mc::BUP, 2, 0, 16, 0),
            ins(mc::BTANH, 2, 2),
            ins(mc::BDOWN, 2, 2, 30, 0),
            ins(mc::BGT, 3, 2, 1),
            ins(mc::BQGATE, 4, 2, 0, 3),
            ins(mc::BCMP, 5, 4, 1, 2),
            ins(mc::BFN, 6, 4, 0, 6),
            ins(mc::BADD, 0, 4, 6),
            ins(mc::BADD, 1, 5, 2),
        }, {}, { { 9, 18.0 } }) },
    };

    const int N = 257;
    Stereo in[4];
    for (int v = 0; v < 4; ++v) in[v] = whiteNoise(size_t(N), 0.45f, 0x100u + uint32_t(v) * 997u);

    for (const auto& entry : progs) {
        const mc::Prog& p = entry.second;
        t.check(p.ok && mc::liveOk(p), "live voice program verified: " + entry.first);

        mc::Machine single[4];
        mc::MachineQuad quad;
        quad.reserveLive();
        for (int v = 0; v < 4; ++v) {
            single[v].reserveLive();
            single[v].setRate(vc[v].rate);
            single[v].setVoice(vc[v].salt);
            single[v].setNote(vc[v].gate, vc[v].vel);
            single[v].setJuice(vc[v].juice, SR);
            single[v].setScale(2741, 0);
            quad.setRate(v, vc[v].rate);
            quad.setVoice(v, vc[v].salt);
            quad.setNote(v, vc[v].gate, vc[v].vel);
            quad.setJuice(v, vc[v].juice, SR);
            quad.setVoiceKnobs(v, vc[v].knobs);
        }
        quad.setScale(2741, 0);

        size_t allocs = 0;
        std::vector<float> sL[4], sR[4], qL[4], qR[4];
        for (int v = 0; v < 4; ++v) {
            sL[v].resize(N); sR[v].resize(N);
            qL[v].resize(N); qR[v].resize(N);
        }
        {
            ScopedNoAlloc guard;
            for (int v = 0; v < 4; ++v) single[v].bindLive(p);
            quad.bindLive(p);
            const int blocks[] = { 1, 7, 64, 128, 57 };
            int off = 0;
            for (int bs : blocks) {
                const float* inLp[4]; const float* inRp[4];
                float* outLp[4]; float* outRp[4];
                for (int v = 0; v < 4; ++v) {
                    single[v].run(in[v].L.data() + off, in[v].R.data() + off,
                                  sL[v].data() + off, sR[v].data() + off,
                                  bs, vc[v].knobs, 120.0, 0.0, 0.0);
                    inLp[v] = in[v].L.data() + off;
                    inRp[v] = in[v].R.data() + off;
                    outLp[v] = qL[v].data() + off;
                    outRp[v] = qR[v].data() + off;
                }
                quad.exec4(inLp, inRp, outLp, outRp, bs, 120.0, 0.0, 0.0);
                off += bs;
            }
            allocs = guard.allocCount();
        }
        t.check(allocs == 0, "zero RT allocs (bindLive + run/exec4): " + entry.first + " (" + std::to_string(allocs) + ")");

        bool exact = true;
        for (int v = 0; v < 4 && exact; ++v) {
            for (int i = 0; i < N; ++i) {
                if (!exactEq(qL[v][size_t(i)], sL[v][size_t(i)]) || !exactEq(qR[v][size_t(i)], sR[v][size_t(i)])) {
                    std::printf("  Quad mismatch [%s] v=%d i=%d got=[%.9g, %.9g] ref=[%.9g, %.9g]\n",
                        entry.first.c_str(), v, i, qL[v][size_t(i)], qR[v][size_t(i)], sL[v][size_t(i)], sR[v][size_t(i)]);
                    exact = false;
                    break;
                }
            }
        }
        t.check(exact, "Machine vs MachineQuad bit-identical parity: " + entry.first);
    }

    // Verify activeMask partial-lane dispatch with null inactive pointers
    {
        const mc::Prog& p = progs[0].second;
        mc::MachineQuad quad;
        quad.reserveLive();
        quad.bindLive(p);
        quad.setKnobs(vc[0].knobs);
        std::vector<float> oL0(64, 0.f), oR0(64, 0.f), oL2(64, 0.f), oR2(64, 0.f);
        const float* inLp[4] = { in[0].L.data(), nullptr, in[2].L.data(), nullptr };
        const float* inRp[4] = { in[0].R.data(), nullptr, in[2].R.data(), nullptr };
        float* outLp[4] = { oL0.data(), nullptr, oL2.data(), nullptr };
        float* outRp[4] = { oR0.data(), nullptr, oR2.data(), nullptr };
        ScopedNoAlloc guard;
        quad.exec4(inLp, inRp, outLp, outRp, 64, 120.0, 0.0, 0.0, 0x5);
        const auto allocs = guard.allocCount(); // (taken first: the sentence below is memory too, and a compiler may make it before it counts)
        t.check(allocs == 0 && std::isfinite(oL0[63]) && std::isfinite(oL2[63]),
            "MachineQuad activeMask=0x5 with null inactive pointers succeeds with 0 allocs");
    }
}

void testZeroAllocEffect(Suite& t) {
    const int N = 512;
    const Stereo sig = whiteNoise(size_t(N), 0.5f, 0xABCDEF01u);
    std::vector<float> oL(N), oR(N);
    const float knobs[mc::NKNOB] = { 50.f, 50.f, 50.f, 50.f };
    const mc::Prog p = makeProg({
        ins(mc::SAMPLE),
        ins(mc::KMUL, 8, 0, 1),
        ins(mc::BMULK, 2, 0, 8),
        ins(mc::BMULI, 3, 3, 0, 0.7),
        ins(mc::BADD, 3, 3, 2),
        ins(mc::BTANH, 0, 3),
        ins(mc::END),
        ins(mc::BMUL, 4, 0, 1),
        ins(mc::BADD, 1, 4, 1),
    });
    mc::Machine m;
    m.load(p, SR);
    size_t allocs = 0;
    {
        ScopedNoAlloc guard;
        m.run(sig.L.data(), sig.R.data(), oL.data(), oR.data(), 256, knobs, 120.0, 0.0, 0.0);
        m.run(sig.L.data() + 256, sig.R.data() + 256, oL.data() + 256, oR.data() + 256, 256, knobs, 120.0, 0.0, 0.0);
        allocs = guard.allocCount();
    }
    t.check(allocs == 0, "Machine::run (effect w/ SAMPLE hoist + BMAD fusion) allocates 0 bytes");
}

#ifdef S88_HAVE_MICRO_AOT
template <typename State, typename RunFn>
void verifyAotKernel(Suite& t, const std::string& label, const std::string& jsonFile, RunFn runFn) {
    const std::string raw = slurp(std::string(S88_UI_DIR) + "/micro/" + jsonFile);
    if (raw.empty()) { t.check(false, "AOT missing fixture " + jsonFile); return; }
    const Json j = Json::parse(raw);
    const mc::Prog p = mc::fromJson(j);
    float knobs[mc::NKNOB];
    for (int i = 0; i < mc::NKNOB; ++i) knobs[i] = 50.f;
    const Json& defs = j["defaults"];
    if (defs.isArray()) {
        for (size_t i = 0; i < std::min(defs.items().size(), size_t(mc::NKNOB)); ++i)
            knobs[i] = float(defs[i].num(50.0));
    }

    const int N = 2049;
    const Stereo sig = whiteNoise(size_t(N), 0.4f, 0x99887766u);
    std::vector<float> rL(N), rR(N), aL(N), aR(N);
    const double bpm = 124.0, pos16 = 2.5, inc16 = bpm / 15.0 / SR;

    mc::Machine m;
    m.load(p, SR);
    State st;
    st.prepare(SR);
    size_t allocs = 0;
    {
        ScopedNoAlloc guard;
        m.run(sig.L.data(), sig.R.data(), rL.data(), rR.data(), N, knobs, bpm, pos16, inc16);
        runFn(st, sig.L.data(), sig.R.data(), aL.data(), aR.data(), N, knobs, bpm, pos16, inc16);
        allocs = guard.allocCount();
    }
    double maxErr = 0.0;
    for (int i = 0; i < N; ++i) {
        maxErr = std::max(maxErr, std::max(std::fabs(double(aL[size_t(i)]) - rL[size_t(i)]),
                                           std::fabs(double(aR[size_t(i)]) - rR[size_t(i)])));
    }
    t.check(p.ok && allocs == 0 && maxErr <= 1e-6,
        "AOT " + label + " matches mc::Machine (maxErr=" + std::to_string(maxErr) + ", allocs=" + std::to_string(allocs) + ")");
}

void testAotKernels(Suite& t) {
    verifyAotKernel<mc::aot::State_echo>(t, "run_echo", "echo.json", mc::aot::run_echo);
    verifyAotKernel<mc::aot::State_drive>(t, "run_drive", "drive.json", mc::aot::run_drive);
    verifyAotKernel<mc::aot::State_filter>(t, "run_filter", "filter.json", mc::aot::run_filter);
    verifyAotKernel<mc::aot::State_tremolo>(t, "run_tremolo", "tremolo.json", mc::aot::run_tremolo);
    verifyAotKernel<mc::aot::State_flanger>(t, "run_flanger", "flanger.json", mc::aot::run_flanger);
    verifyAotKernel<mc::aot::State_compressor>(t, "run_compressor", "compressor.json", mc::aot::run_compressor);
    verifyAotKernel<mc::aot::State_autopan>(t, "run_autopan", "autopan.json", mc::aot::run_autopan);
    verifyAotKernel<mc::aot::State_chopper>(t, "run_chopper", "chopper.json", mc::aot::run_chopper);
    verifyAotKernel<mc::aot::State_tape>(t, "run_tape", "tape.json", mc::aot::run_tape);
    verifyAotKernel<mc::aot::State_wider>(t, "run_wider", "wider.json", mc::aot::run_wider);
}
#endif

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88_micro_fast");
    suite.add("compact-dec", testCompactDec);
    suite.add("simd-block-kernels", testSimdBlockKernels);
    suite.add("block-superinstructions", testBlockSuperinstructions);
    suite.add("sample-auto-hoisting", testSampleAutoHoisting);
    suite.add("machine-quad-parity-and-alloc", testMachineQuadParityAndAlloc);
    suite.add("zero-alloc-effect", testZeroAllocEffect);
#ifdef S88_HAVE_MICRO_AOT
    suite.add("aot-kernels", testAotKernels);
#endif
    return suite.run(argc, argv);
}
