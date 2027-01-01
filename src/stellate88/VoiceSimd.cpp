// The engine's SIMD voice engine: the voices of a POLY track (one patch) run four at a time, one voice per
// lane. Every control block (envelopes, LFOs, routes, the operators' constants) is worked out first for each voice
// in turn, exactly as the reference does it (Synth.cpp's voiceControl, so the engine's dice are drawn in the same
// order); then the blocks' samples run with the four voices side by side: the classic waves and FM in the lanes
// together, the other operator types (tables, PD, FM feedback, the AND-ed waves, noise) a lane at a time with the
// reference's code, then the drive (ADAA), the filter (ZDF) and the level in the lanes together. A block that needs
// the DAC's grit (bits, rate, crush) runs the reference instead.
//
// Every expression mirrors the reference's (Simd.h), so the result is the reference's, bit for bit; s88golden
// holds it to that. S88_SIMD 0 (no clang vector extensions) runs the reference.
#include "Simd.h"
#include "PcmRead.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {

using namespace eng;

// can a patch's voices run in lanes: the operator types whose samples never change their control (a sample ends,
// a drum dies, a string is bowed with the dice, a choir sings), and a filter mode the lanes know
bool groupable(const Patch& P) {
    if (P.sampler) return false;
    if (P.source == PatchVoice::Source::Direct) return false;
    if (P.opLinksAny || P.body.on) return false; // (links feed back a sample at a time)
    if (P.filter >= isd::FILTER_ACID || P.filter2 >= isd::FILTER_ACID) return false; // (ACID 24 and the library's types: the reference)
    if (P.drv.on) return false; // (section 24: a driver's voices tick on their own, and run the reference)
    if (P.chip.on) return false; // (section 63: so do a chip's)
    for (const Op& o : P.ops) {
        if (o.sync || o.ring) return false; // (the chip tricks read another operator's phase sample by sample)
        if (o.liveProg >= 0) return false;  // (52, LIVE: a design run per voice, sample by sample)
        if (o.type == OP_TABLE && genOf(o.table) != GEN_NONE) return false; // (docs/CUBE.md: a generated set in motion, worked out by the reference)
        if (o.out || !kernels::vectorizable(kernels::program(o.type))) return false;
    }
    return true;
}

// and this voice now: a SAMPLE operator that loops forwards never ends its note from its samples (a one-shot, or
// one played backwards, would change the next block's control: that voice runs the reference)
bool Engine::laneable(const Voice& v) const {
    if (v.gen && !cur->song.tracks[size_t(v.t)].genSimd) return false; // (its own moved patch: what the lanes share must not move)
    const Patch& P = patchOf(v);
    const Bank& bank = cur->bank;
    for (int k = 0; k < numOps; ++k) {
        const Op& o = P.ops[size_t(k)];
        if (o.type != OP_SAMPLE) continue;
        const OpState& s = v.ops[k];
        const Sample* sm = s.smp >= 0 && size_t(s.smp) < bank.samples.size() ? &bank.samples[size_t(s.smp)] : nullptr;
        if (sm == nullptr || sm->length() < 2 || sm->right || o.rev) return false;
        const double end = std::min(s.end, double(sm->length()));
        if (!(sm->loop >= 0 && o.slice == -1 && sm->loop < int(end) - 1)) return false;
    }
    return true;
}

#if !S88_SIMD
float Engine::Together::renderGroup(Voice* const* vs, int nv, int i0, int i1) {
    float peak = 0;
    for (int l = 0; l < nv; ++l) peak = std::max(peak, engine.renderVoice(*vs[l], i0, i1));
    return peak;
}
#else

using simd::f4;
using simd::d4;
using simd::i4;
using simd::m4;
using simd::sel;
using simd::wide;
using simd::narrow;

namespace {
// the reference's helpers, in lanes (VoiceDsp.h, EngineImpl.h, Antialias.h, Filter.h): the same expressions
inline f4 fsin4(d4 p) {
    p -= simd::floor(p);
    const d4 x = p * 4096;
    const i4 i = simd::toi(x);
    const f4 fr = simd::tof(x - simd::tod(i));
    f4 a, b;
    for (int l = 0; l < 4; ++l) { a[l] = sineTable.t[i[l]]; b[l] = sineTable.t[i[l] + 1]; }
    return a + (b - a) * fr;
}
inline f4 edge4(d4 p, d4 dt) { // (a lane at a time: the reference's own, and only near an edge)
    const m4 near = p < double(isd::FineStep::HALF) * dt | p > 1 - double(isd::FineStep::HALF) * dt;
    if (!simd::any(near)) return f4(0);
    f4 y;
    for (int l = 0; l < 4; ++l) y[l] = eng::edge(p[l], dt[l]);
    return y;
}
inline f4 corners4(d4 p, d4 dt) {
    const m4 near = p < double(isd::FineStep::HALF) * dt | p > 1 - double(isd::FineStep::HALF) * dt;
    if (!simd::any(near)) return f4(0);
    f4 y;
    for (int l = 0; l < 4; ++l) y[l] = eng::corners(p[l], dt[l]);
    return y;
}
inline f4 triangle4(d4 p, d4 dt) {
    const d4 q = p - 0.5;
    return simd::tof(sel(p < 0.5, 4 * p - 1, 3 - 4 * p)) + simd::tof(8 * dt) * (corners4(p, dt) - corners4(sel(q < 0, q + 1, q), dt));
}
inline f4 tanh4(f4 x) {
    const f4 x2 = x * x;
    const f4 y = x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
    return sel(x > 4.97f, f4(1), sel(x < -4.97f, f4(-1), y));
}
inline f4 logCosh4(f4 x) {
    const f4 a = simd::abs(x);
    const f4 x2 = x * x;
    const f4 series = x2 * (0.5f + x2 * (-1.f / 12 + x2 * (1.f / 45 + x2 * (-17.f / 2520 + x2 * (31.f / 14175)))));
    const f4 u = a * isd::LogCoshTable::scale;
    const i4 big = u >= float(isd::LogCoshTable::N), small = a < 0.5f;
    if (simd::all(small)) return series;
    const i4 i = sel(small | big, i4(0), simd::toi(u));
    const f4 t = u - simd::tof(i), h = 1 / isd::LogCoshTable::scale;
    f4 F0, T0, F1, T1;
    for (int l = 0; l < 4; ++l) {
        F0[l] = isd::logCoshTable.F[i[l]];
        T0[l] = isd::logCoshTable.T[i[l]];
        F1[l] = isd::logCoshTable.F[i[l] + 1];
        T1[l] = isd::logCoshTable.T[i[l] + 1];
    }
    const f4 t2 = t * t, t3 = t2 * t;
    const f4 herm = (2 * t3 - 3 * t2 + 1) * F0 + (t3 - 2 * t2 + t) * h * T0 + (-2 * t3 + 3 * t2) * F1 + (t3 - t2) * h * T1;
    return sel(small, series, sel(big, a - 0.69314718f, herm));
}
struct Filter4 { // isd::Filter in lanes: LOW 24's ladder, and the state-variable modes
    f4 g, kq, dg, dk, G, inv;
    i4 left, grit;
    d4 a1, a2, a3, s0[2], s1[2];
    f4 z[2][4];
    void load(int l, const isd::Filter& F) {
        g[l] = F.g; kq[l] = F.k; dg[l] = F.dg; dk[l] = F.dk; left[l] = F.left; grit[l] = F.grit ? -1 : 0;
        a1[l] = F.a1; a2[l] = F.a2; a3[l] = F.a3; G[l] = F.G; inv[l] = F.inv;
        for (int c = 0; c < 2; ++c) {
            s0[c][l] = F.s[c][0]; s1[c][l] = F.s[c][1];
            for (int q = 0; q < 4; ++q) z[c][q][l] = F.z[c][q];
        }
    }
    void store(int l, isd::Filter& F) const {
        F.g = g[l]; F.k = kq[l]; F.left = left[l];
        F.a1 = a1[l]; F.a2 = a2[l]; F.a3 = a3[l]; F.G = G[l]; F.inv = inv[l];
        for (int c = 0; c < 2; ++c) {
            F.s[c][0] = s0[c][l]; F.s[c][1] = s1[c][l];
            for (int q = 0; q < 4; ++q) F.z[c][q] = z[c][q][l];
        }
    }
    void split(i4 at) { // (from mono to stereo: the right takes up from the left)
        const m4 sw = wide(at);
        s0[1] = sel(sw, s0[0], s0[1]);
        s1[1] = sel(sw, s1[0], s1[1]);
        for (int q = 0; q < 4; ++q) z[1][q] = sel(at, z[0][q], z[1][q]);
    }
    S88_INLINE void tick(int mode, f4& L, f4& R, i4 stereo) { // Filter::step and run, per channel; a mono lane's right is its left
        const i4 ramp = left > 0;
        if (simd::any(ramp)) {
            g = sel(ramp, g + dg, g);
            kq = sel(ramp, kq + dk, kq);
            left = sel(ramp, left - 1, left);
            if (mode == isd::FILTER_LP24) {
                const f4 nG = g / (1 + g);
                const f4 G2 = nG * nG;
                const f4 nInv = 1 / (1 + kq * G2 * G2);
                G = sel(ramp, nG, G);
                inv = sel(ramp, nInv, inv);
            } else {
                const d4 gg = simd::tod(g), kk = simd::tod(kq);
                const d4 na1 = 1 / (1 + gg * (gg + kk));
                const d4 na2 = gg * na1;
                const d4 na3 = gg * na2;
                const m4 rw = wide(ramp);
                a1 = sel(rw, na1, a1);
                a2 = sel(rw, na2, a2);
                a3 = sel(rw, na3, a3);
            }
        }
        f4 y[2];
        const f4 in[2] = { L, R };
        for (int c = 0; c < 2; ++c) {
            if (mode == isd::FILTER_LP24) {
                const f4 G2 = G * G, G3 = G2 * G, K = kq;
                f4 zz[4] = { z[c][0], z[c][1], z[c][2], z[c][3] };
                const f4 Sg = (G3 * zz[0] + G2 * zz[1] + G * zz[2] + zz[3]) * (1 - G);
                f4 yy = tanh4((in[c] - K * Sg) * inv);
                for (int q = 0; q < 4; ++q) {
                    const f4 vv = (yy - zz[q]) * G;
                    const f4 y2 = vv + zz[q];
                    zz[q] = y2 + vv;
                    yy = y2;
                }
                y[c] = yy * (1 + K * 0.3f);
                const i4 keep = c ? stereo : i4(-1);
                for (int q = 0; q < 4; ++q) z[c][q] = sel(keep, zz[q], z[c][q]);
            } else {
                const d4 x = simd::tod(in[c]);
                d4 ic1 = s0[c], ic2 = s1[c];
                const d4 v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
                ic1 = 2 * v1 - ic1;
                ic2 = 2 * v2 - ic2;
                const m4 gw = wide(grit);
                if (simd::any(gw)) {
                    ic1 = sel(gw, simd::round(ic1 * 2048) / 2048, ic1);
                    ic2 = sel(gw, simd::round(ic2 * 2048) / 2048, ic2);
                }
                const d4 kk = simd::tod(kq);
                const d4 out = mode == isd::FILTER_LP12 ? v2 : mode == isd::FILTER_BAND ? v1 : mode == isd::FILTER_HIGH ? x - kk * v1 - v2 : x - kk * v1;
                y[c] = simd::tof(out);
                const m4 keep = wide(c ? stereo : i4(-1));
                s0[c] = sel(keep, ic1, s0[c]);
                s1[c] = sel(keep, ic2, s1[c]);
            }
        }
        L = y[0];
        R = sel(stereo, y[1], y[0]);
    }
};
struct Sat4 { // Adaa1Tanh in lanes
    f4 x1, f1, e1;
    void take(int l, float x) { isd::Adaa1Tanh s; s.take(x); x1[l] = s.x1; f1[l] = s.f1; e1[l] = s.e1; }
    void keep(i4 on, const Sat4& was) { x1 = sel(on, x1, was.x1); f1 = sel(on, f1, was.f1); e1 = sel(on, e1, was.e1); } // (the other lanes as they were)
    f4 run(f4 x) {
        const f4 f = logCosh4(x), d = x - x1;
        const f4 y = sel(simd::abs(d) > 1.f / 128, (f - f1) / d, tanh4(0.5f * (x + x1)));
        x1 = x;
        f1 = f;
        e1 = 1.3f * y - 0.3f * e1;
        return e1;
    }
};
// WaveSet::at in lanes: each lane its own frame and level (a table per lane, gathered)
struct Table4 {
    const float* t[4];
    i4 n;
    d4 nd;
    f4 at(d4 phase) const {
        const d4 x = phase * nd;
        i4 i = simd::toi(x);
        const f4 f = simd::tof(x - simd::tod(i));
        i &= n - 1;
        const i4 i1 = (i + 1) & (n - 1);
        f4 a, b;
        for (int l = 0; l < 4; ++l) { a[l] = t[l][i[l]]; b[l] = t[l][i1[l]]; }
        return a + (b - a) * f;
    }
};
inline f4 clamp4(f4 v, float a, float b) { return sel(v < a, f4(a), sel(v > b, f4(b), v)); } // clampf
} // namespace

// one lane's operator sample for the types the lanes do not share: a looping SAMPLE here (the reference's, less what laneable rules out), the rest the shared opWave (VoiceDsp.h)
static inline float laneWave(OpState& s, const Op& o, const kernels::PcmRead& pcm, int k, int u, const VoiceBlock& b, float pm, float fbk, int j) {
    if (b.program[k] == kernels::Kernel::PCM) return pcm.tick(s, u, b.srate[k][u], pm);
    bool wrapped = false; // (no chip tricks in the lanes: groupable)
    return opWave(s, o, o.wave, k, u, b, pm, fbk, j, wrapped); // (o.wave: no driver in the lanes)
}

float Engine::Together::renderGroup(Voice* const* vs, int nv, int i0, int i1) {
    if (nv < 2) return nv == 1 ? engine.renderVoice(*vs[0], i0, i1) : 0.f;
    // every voice's control blocks, a voice at a time (the reference's order: its dice)
    const int stride = engine.maxBlock / CTL + 2;
    int nblk[4] = {};
    for (int l = 0; l < nv; ++l) {
        Voice& v = *vs[l];
        if (v.graceAt > 0 && engine.sampleClock + uint64_t(i0) >= v.graceAt) engine.release(v, false);
        int bi = 0;
        for (int i = i0; i < i1; i += CTL, ++bi) {
            VoiceBlock& b = *engine.currentVblocks()[size_t(l * stride + bi)];
            b.n = std::min(CTL, i1 - i);
            if (!engine.voiceControl(v, i, b)) break;
        }
        nblk[l] = bi;
    }
    const Patch& P = engine.patchOf(*vs[0]);
    const Algo A = algoOf(P);
    float* outL = &engine.trackBuf[size_t(vs[0]->t * 2 * engine.maxBlock)];
    float* outR = outL + engine.maxBlock;
    float peak = 0;
    int bi = 0;
    for (int i = i0; i < i1; i += CTL, ++bi) {
        bool act[4] = {};
        int na = 0, first = -1;
        for (int l = 0; l < nv; ++l) if (bi < nblk[l]) { act[l] = true; ++na; if (first < 0) first = l; }
        if (na == 0) break;
        // the lanes take a block of plain voices; the DAC's grit and a lone voice go the reference's way
        bool useSimd = na >= 2;
        const VoiceBlock& b0 = *engine.currentVblocks()[size_t(first * stride + bi)];
        for (int l = 0; l < nv && useSimd; ++l) {
            if (!act[l]) continue;
            const VoiceBlock& b = *engine.currentVblocks()[size_t(l * stride + bi)];
            if (b.bits > 0 || b.crush || b.dacInc > 0 || b.filt != b0.filt || b.filt >= isd::FILTER_ACID || b.filt2 != b0.filt2) useSimd = false;
        }
        if (!useSimd) {
            for (int l = 0; l < nv; ++l) if (act[l]) peak = std::max(peak, engine.renderScalar(*vs[l], *engine.currentVblocks()[size_t(l * stride + bi)], i));
            continue;
        }
        Voice* V[4];
        const VoiceBlock* B[4];
        for (int l = 0; l < 4; ++l) {
            const int src = l < nv && act[l] ? l : first;
            V[l] = vs[src];
            B[l] = engine.currentVblocks()[size_t(src * stride + bi)].get();
        }
        const int n = b0.n, filt = b0.filt, filt2 = b0.filt2;
        i4 live = { act[0] ? -1 : 0, act[1] && nv > 1 ? -1 : 0, act[2] && nv > 2 ? -1 : 0, act[3] && nv > 3 ? -1 : 0 };
        // the filter and the crush's coefficients for the block, as the reference sets them
        for (int l = 0; l < 4; ++l) {
            if (!live[l]) continue;
            if (filt) V[l]->flt.set(filt, B[l]->fc, B[l]->rr, engine.sr, B[l]->grit, B[l]->ramp);
            if (filt2) V[l]->flt2.set(filt2, B[l]->fc2, B[l]->rr2, engine.sr, B[l]->grit, B[l]->ramp);
        }
        // the lanes' constants and state
        f4 curve0, curve1, push0, push1, lift0, lift1;
        for (int l = 0; l < 4; ++l) {
            curve0[l] = B[l]->curve0; curve1[l] = B[l]->curve;
            push0[l] = B[l]->push0; push1[l] = B[l]->push; lift0[l] = B[l]->lift0; lift1[l] = B[l]->lift;
        }
        const bool bend0 = simd::any(curve0 > 0 | curve1 > 0), allBent = simd::all(curve0 >= 1 & curve1 >= 1); // (the drive's curve in any lane, all of it in every one)
        const i4 taking = curve0 == 0 & curve1 > 0;
        f4 fm4, drive4, vlev4, opLv[4], opLv0[4], opPan[4], fbScale[4], pwv[4], wp[4];
        for (int l = 0; l < 4; ++l) {
            fm4[l] = B[l]->fm; drive4[l] = B[l]->drive; vlev4[l] = B[l]->vlev;
            for (int k = 0; k < 4; ++k) {
                opLv[k][l] = B[l]->opLv[k]; opLv0[k][l] = B[l]->opLv0[k]; opPan[k][l] = B[l]->opPan[k]; fbScale[k][l] = B[l]->fbScale[k];
                pwv[k][l] = B[l]->pwv[k]; wp[k][l] = B[l]->wp[k];
            }
        }
        // Operator by operator through the block (each operator's lanes and unison voices in registers), when no
        // operator hears a later one (FEEDBACK LOOP does) nor its own last sample (feedback on a non-FM operator):
        // the same sums in the same order as sample by sample, so the same result
        bool opMajor = true;
        for (int k = 0; k < 4; ++k) {
            const Op& o = P.ops[size_t(k)];
            if (b0.program[k] == kernels::Kernel::Silent) continue;
            if (o.fb != 0 && b0.program[k] != kernels::Kernel::FM) opMajor = false;
            for (int m = 0; m < A.numMods[k]; ++m) if (A.mods[k][m] >= k) opMajor = false;
        }
        // which operators run in lanes (the rest a lane at a time), and which lanes an operator is quiet in; a table
        // runs in lanes (operator by operator) when every lane blends as many frames
        bool vec[4], tab[4], ld[4];
        i4 opLive[4];
        kernels::PcmRead pcm[4][4];
        int nus[4];
        for (int k = 0; k < 4; ++k) {
            const Op& o = P.ops[size_t(k)];
            vec[k] = (b0.program[k] == kernels::Kernel::Analog && o.sub <= 0 && (o.wave == W_SINE || o.wave == W_TRIANGLE || o.wave == W_SAW || o.wave == W_PULSE)) ||
                     (b0.program[k] == kernels::Kernel::FM && o.fb == 0);
            nus[k] = b0.nus[k];
            tab[k] = opMajor && b0.program[k] == kernels::Kernel::Table && b0.tc[k].n >= 1 && b0.tc[k].n <= 8;
            // (still: every lane blends as many frames; moving: every lane moving, the shorter mixes padded with nothing)
            for (int l = 0; l < 4 && tab[k]; ++l)
                if (B[l]->tmx[k].still != b0.tmx[k].still || (b0.tmx[k].still && B[l]->tc[k].n != b0.tc[k].n)) tab[k] = false;
            ld[k] = vec[k] || tab[k];
            if (b0.program[k] == kernels::Kernel::PCM) for (int l = 0; l < 4; ++l) if (live[l]) pcm[l][k].open(V[l]->ops[k], o, B[l]->smp[k]);
            for (int l = 0; l < 4; ++l) opLive[k][l] = live[l] && !(opLv[k][l] == 0 && V[l]->ops[k].done) ? -1 : 0;
        }
        d4 ph[4][8], prv[4][8], inc[4][8];
        f4 fy1[4][8], fy2[4][8], o1[4], o2[4], outv[4];
        for (int k = 0; k < 4; ++k) {
            for (int l = 0; l < 4; ++l) { o1[k][l] = V[l]->ops[k].o1; o2[k][l] = V[l]->ops[k].o2; outv[k][l] = V[l]->outv[k]; }
            if (!ld[k]) continue;
            for (int u = 0; u < nus[k]; ++u)
                for (int l = 0; l < 4; ++l) {
                    const OpState& s = V[l]->ops[k];
                    ph[k][u][l] = s.ph[u]; prv[k][u][l] = s.prev[u]; inc[k][u][l] = B[l]->inc[k][u];
                    fy1[k][u][l] = s.fy1[u]; fy2[k][u][l] = s.fy2[u];
                }
        }
        // the drive and the filter
        Sat4 sat0, sat1;
        i4 stereo;
        f4 fade, fadeStep;
        Filter4 F1, F2;
        for (int l = 0; l < 4; ++l) {
            const Voice& v = *V[l];
            sat0.x1[l] = v.sat[0].x1; sat0.f1[l] = v.sat[0].f1; sat0.e1[l] = v.sat[0].e1;
            sat1.x1[l] = v.sat[1].x1; sat1.f1[l] = v.sat[1].f1; sat1.e1[l] = v.sat[1].e1;
            stereo[l] = v.stereo ? -1 : 0;
            fade[l] = v.fade; fadeStep[l] = v.fadeStep;
            F1.load(l, v.flt);
            if (filt2) F2.load(l, v.flt2);
        }
        const bool chain = filt || filt2 || P.drive > 0;
        const f4 gk = filt || filt2 ? 1.4f / simd::sqrt(drive4) : 1 / simd::sqrt(drive4);
        const f4 gain0 = vlev4 * 0.3f;
        i4 ended = i4(0);
        f4 Lb[CTL], Rb[CTL];
        if (opMajor) {
            f4 ob[4][CTL]; // each operator's output per sample (outv)
            for (int j = 0; j < n; ++j) Lb[j] = Rb[j] = 0;
            for (int k = 0; k < 4; ++k) {
                const Op& o = P.ops[size_t(k)];
                if (b0.program[k] == kernels::Kernel::Silent || !simd::any(opLive[k])) { for (int j = 0; j < n; ++j) ob[k][j] = 0; outv[k] = 0; continue; }
                const i4 on = opLive[k];
                const bool ring = A.ring[k];
                f4 pmj[CTL], ringJ[CTL], mono[CTL], sumL[CTL], sumR[CTL];
                for (int j = 0; j < n; ++j) {
                    f4 pm = 0;
                    for (int m = 0; m < A.numMods[k]; ++m) pm += ob[A.mods[k][m]][j];
                    pm *= fm4;
                    ringJ[j] = pm / 2.2f;
                    pmj[j] = ring ? f4(0) : pm;
                    mono[j] = sumL[j] = sumR[j] = 0;
                }
                const f4 fbk = 0; // (no feedback here but FM's, which is its own)
                const int nu = nus[k];
                // a table op's frames per lane (when every lane blends as many frames: the reference's three cases)
                Table4 tq[16];
                f4 tw[8];
                const bool table_ = tab[k], moving = table_ && !b0.tmx[k].still;
                int tn = table_ ? b0.tc[k].n : 0;
                const WaveSet* tabWs = table_ ? (o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0]) : nullptr;
                bool evenCorners = true;
                if (table_) for (int l = 1; l < 4; ++l) if (B[l]->tc[k].n != tn) evenCorners = false;
                if (moving) { // each lane's frames and levels; a lane with fewer reads its first frame at weight 0 (adds +0)
                    const WaveSet* ws = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
                    tn = 0;
                    for (int l = 0; l < 4; ++l) tn = std::max(tn, B[l]->tmx[k].n);
                    for (int q = 0; q < tn; ++q)
                        for (int l = 0; l < 4; ++l) {
                            const VoiceBlock::TableMix& tm = B[l]->tmx[k];
                            const int qq = q < tm.n ? q : 0;
                            const int sl = ws->stored(tm.frame[qq], tm.lvl[qq]); // (Tables.h: the level the frame holds)
                            tq[q].t[l] = ws->level(tm.frame[qq], sl);
                            tq[q].n[l] = ws->size(sl);
                            tq[q].nd[l] = ws->size(sl);
                        }
                } else if (table_) {
                    const WaveSet* ws = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
                    for (int q = 0; q < tn; ++q)
                        for (int l = 0; l < 4; ++l) {
                            const Corners& c = B[l]->tc[k];
                            const int lv = B[l]->mip[k];
                            const bool has = q < c.n; // (a lane with fewer corners reads its first at weight 0)
                            const int sl = ws->stored(c.frame[has ? q : 0], lv); // (Tables.h: the level the frame holds)
                            tq[q].t[l] = ws->level(c.frame[has ? q : 0], sl);
                            tq[q].n[l] = ws->size(sl);
                            tq[q].nd[l] = ws->size(sl);
                            tw[q][l] = has ? c.w[q] : 0.f;
                        }
                }
                if (vec[k] || table_) {
                    const m4 onw = wide(on);
                    const d4 fbv = simd::tod(fbk);
                    const bool fmOp = b0.program[k] == kernels::Kernel::FM, bendable = b0.program[k] != kernels::Kernel::FM && simd::any(wp[k] > 0);
                    const m4 bend = wide(wp[k] > 0);
                    const d4 bb = simd::tod((128 - wp[k]) / 256);
                    const d4 pw = simd::tod(pwv[k]);
                    for (int u = 0; u < nu; ++u) {
                        d4 phu = ph[k][u], prvu = prv[k][u];
                        const d4 incu = inc[k][u];
                        f4 f1u = fy1[k][u], f2u = fy2[k][u];
                        const f4 pp = nu > 1 ? clamp4(opPan[k] + b0.side[k][u], -1, 1) : f4(0);
                        for (int j = 0; j < n; ++j) {
                            d4 phv = phu + incu;
                            phv = sel(phv >= 1, phv - simd::floor(phv), phv);
                            phu = phv;
                            d4 p = phv + simd::tod(pmj[j]) + fbv;
                            p = p - simd::floor(p);
                            d4 dtp = p - prvu;
                            dtp -= simd::floor(dtp);
                            dtp = sel(dtp > 0.5 | dtp < 1e-7, incu, dtp);
                            dtp = sel(0.25 < dtp, d4(0.25), dtp);
                            prvu = p;
                            const d4 raw = p;
                            if (bendable) p = sel(bend, sel(p < bb, p * 0.5 / bb, 0.5 + (p - bb) * 0.5 / (1 - bb)), p);
                            f4 w;
                            if (moving) {
                                w = 0;
                                for (int q = 0; q < tn; ++q) {
                                    f4 wq;
                                    for (int l = 0; l < 4; ++l) wq[l] = q < B[l]->tmx[k].n ? B[l]->tmx[k].w[q][j] : 0.f;
                                    w += tq[q].at(p) * wq;
                                }
                            } else if (table_ && !evenCorners) { // (lanes on different numbers of corners: each lane as the scalar voice adds them)
                                for (int l = 0; l < 4; ++l) {
                                    const Corners& c = B[l]->tc[k];
                                    const int lv = B[l]->mip[k];
                                    float v;
                                    if (c.n == 1) v = tabWs->at(c.frame[0], lv, p[l]);
                                    else if (c.n == 2) { const float a = tabWs->at(c.frame[0], lv, p[l]); v = a + (tabWs->at(c.frame[1], lv, p[l]) - a) * c.w[1]; }
                                    else { v = 0; for (int q = 0; q < c.n; ++q) v += tabWs->at(c.frame[q], lv, p[l]) * c.w[q]; }
                                    w[l] = v;
                                }
                            } else if (table_) {
                                if (tn == 1) w = tq[0].at(p);
                                else if (tn == 2) { const f4 a = tq[0].at(p); w = a + (tq[1].at(p) - a) * tw[1]; }
                                else { w = 0; for (int q = 0; q < tn; ++q) w += tq[q].at(p) * tw[q]; }
                            } else if (fmOp) {
                                w = fsin4(p);
                                f2u = f1u;
                                f1u = w;
                            } else switch (o.wave) {
                                case W_SINE: w = fsin4(p); break;
                                case W_TRIANGLE: w = triangle4(p, dtp); break;
                                case W_SAW: w = simd::tof(2 * p - 1) - 2 * edge4(p, dtp); break;
                                default: { // W_PULSE
                                    d4 t2 = p - pw;
                                    t2 = sel(t2 < 0, t2 + 1, t2);
                                    w = sel(narrow(p < pw), f4(1), f4(-1)) + 2 * edge4(p, dtp) - 2 * edge4(t2, dtp);
                                    break;
                                }
                            }
                            if (bendable && !table_) for (int l = 0; l < 4; ++l) if (wp[k][l] > 0 && on[l]) w[l] = eng::plainWave(o.wave, raw[l], dtp[l], pwv[k][l], (128 - wp[k][l]) / 256); // (BEND: the reference's own)
                            if (ring) w *= ringJ[j];
                            mono[j] += w;
                            if (nu > 1) {
                                sumL[j] += w * (1 - pp);
                                sumR[j] += w * (1 + pp);
                            }
                        }
                        ph[k][u] = sel(onw, phu, ph[k][u]);
                        prv[k][u] = sel(onw, prvu, prv[k][u]);
                        fy1[k][u] = sel(on, f1u, fy1[k][u]);
                        fy2[k][u] = sel(on, f2u, fy2[k][u]);
                    }
                } else {
                    // a lane at a time, sample by sample (a noise's clock is shared by its unison voices)
                    for (int l = 0; l < 4; ++l) {
                        if (!on[l]) continue;
                        OpState& s = V[l]->ops[k];
                        for (int j = 0; j < n; ++j)
                            for (int u = 0; u < nu; ++u) {
                                float w = laneWave(s, o, pcm[l][k], k, u, *B[l], pmj[j][l], fbk[l], j);
                                if (ring) w *= ringJ[j][l];
                                mono[j][l] += w;
                                if (nu > 1) {
                                    const float pp = clampf(opPan[k][l] + b0.side[k][u], -1, 1);
                                    sumL[j][l] += w * (1 - pp);
                                    sumR[j][l] += w * (1 + pp);
                                }
                            }
                    }
                }
                for (int j = 0; j < n; ++j) {
                    const f4 lv2 = opLv0[k] + (opLv[k] - opLv0[k]) * (float(j + 1) / float(n));
                    const f4 outm = mono[j] / float(nu) * lv2;
                    o2[k] = sel(on, o1[k], o2[k]);
                    o1[k] = sel(on, mono[j] / float(nu), o1[k]);
                    ob[k][j] = sel(on, outm * 2.2f, f4(0));
                    if (A.out[k]) {
                        f4 nL = Lb[j], nR = Rb[j];
                        if (nu > 1) { nL += sumL[j] * b0.uni[k] * lv2; nR += sumR[j] * b0.uni[k] * lv2; }
                        else { const f4 pp = opPan[k]; nL += outm * (1 - pp); nR += outm * (1 + pp); }
                        Lb[j] = sel(on, nL, Lb[j]);
                        Rb[j] = sel(on, nR, Rb[j]);
                    }
                }
                outv[k] = ob[k][n - 1];
            }
        }
        for (int j = 0; j < n; ++j) {
            f4 L = 0, R = 0;
            if (opMajor) { L = Lb[j]; R = Rb[j]; } else for (int k = 0; k < 4; ++k) {
                const Op& o = P.ops[size_t(k)];
                if (b0.program[k] == kernels::Kernel::Silent || !simd::any(opLive[k])) { outv[k] = 0; continue; }
                const i4 on = opLive[k];
                f4 pm = 0;
                for (int m = 0; m < A.numMods[k]; ++m) pm += outv[A.mods[k][m]];
                pm *= fm4;
                const bool ring = A.ring[k];
                const f4 ringIn = pm / 2.2f;
                if (ring) pm = 0;
                const f4 fbk = o.fb != 0 && b0.program[k] != kernels::Kernel::FM ? (o1[k] + o2[k]) * 0.5f * fbScale[k] : f4(0);
                const int nu = nus[k];
                f4 sumL = 0, sumR = 0, mono = 0;
                for (int u = 0; u < nu; ++u) {
                    f4 w = 0;
                    if (vec[k]) {
                        const m4 onw = wide(on);
                        d4 phv = ph[k][u] + inc[k][u];
                        phv = sel(phv >= 1, phv - simd::floor(phv), phv);
                        ph[k][u] = sel(onw, phv, ph[k][u]);
                        const d4 fbv = simd::tod(fbk);
                        d4 p = phv + simd::tod(pm) + fbv;
                        p = p - simd::floor(p);
                        d4 dtp = p - prv[k][u];
                        dtp -= simd::floor(dtp);
                        dtp = sel(dtp > 0.5 | dtp < 1e-7, inc[k][u], dtp);
                        dtp = sel(0.25 < dtp, d4(0.25), dtp);
                        prv[k][u] = sel(onw, p, prv[k][u]);
                        const d4 raw = p;
                        if (b0.program[k] == kernels::Kernel::FM) {
                            w = fsin4(p);
                            fy2[k][u] = sel(on, fy1[k][u], fy2[k][u]);
                            fy1[k][u] = sel(on, w, fy1[k][u]);
                        } else switch (o.wave) {
                            case W_SINE: w = fsin4(p); break;
                            case W_TRIANGLE: w = triangle4(p, dtp); break;
                            case W_SAW: w = simd::tof(2 * p - 1) - 2 * edge4(p, dtp); break;
                            case W_PULSE: {
                                const d4 pw = simd::tod(pwv[k]);
                                d4 t2 = p - pw;
                                t2 = sel(t2 < 0, t2 + 1, t2);
                                w = sel(narrow(p < pw), f4(1), f4(-1)) + 2 * edge4(p, dtp) - 2 * edge4(t2, dtp);
                                break;
                            }
                            default: break;
                        }
                        if (b0.program[k] != kernels::Kernel::FM && simd::any(wp[k] > 0)) for (int l = 0; l < 4; ++l) if (wp[k][l] > 0 && on[l]) w[l] = eng::plainWave(o.wave, raw[l], dtp[l], pwv[k][l], (128 - wp[k][l]) / 256); // (BEND: the reference's own)
                    } else {
                        for (int l = 0; l < 4; ++l)
                            if (on[l]) w[l] = laneWave(V[l]->ops[k], o, pcm[l][k], k, u, *B[l], pm[l], fbk[l], j);
                    }
                    if (ring) w *= ringIn;
                    mono += w;
                    if (nu > 1) {
                        const f4 pp = clamp4(opPan[k] + b0.side[k][u], -1, 1);
                        sumL += w * (1 - pp);
                        sumR += w * (1 + pp);
                    }
                }
                const f4 lv2 = opLv0[k] + (opLv[k] - opLv0[k]) * (float(j + 1) / float(n)), outm = mono / float(nu) * lv2;
                o2[k] = sel(on, o1[k], o2[k]);
                o1[k] = sel(on, mono / float(nu), o1[k]);
                outv[k] = sel(on, outm * 2.2f, f4(0));
                if (A.out[k]) {
                    // (as the reference writes it, so the multiply-adds fuse the same way; then the quiet lanes keep theirs)
                    f4 nL = L, nR = R;
                    if (nu > 1) { nL += sumL * b0.uni[k] * lv2; nR += sumR * b0.uni[k] * lv2; }
                    else { const f4 pp = opPan[k]; nL += outm * (1 - pp); nR += outm * (1 + pp); }
                    L = sel(on, nL, L);
                    R = sel(on, nR, R);
                }
            }
            // a lane in the middle so far takes the left channel's state to the right when they first differ
            const i4 split = ~stereo & (L != R);
            if (simd::any(split)) {
                sat1.x1 = sel(split, sat0.x1, sat1.x1);
                sat1.f1 = sel(split, sat0.f1, sat1.f1);
                sat1.e1 = sel(split, sat0.e1, sat1.e1);
                F1.split(split);
                if (filt2) F2.split(split);
                stereo |= split;
            }
            const auto driven = [&](int at) { // (the reference's: clean, the curve, or on the way from one to the other)
                const f4 c0 = L * (drive4 * gk), c1 = R * (drive4 * gk);
                if (!bend0) { L = c0; R = sel(stereo, c1, c0); return; }
                const float t = float(at + 1) / float(n);
                const f4 curve = curve0 + (curve1 - curve0) * t, push = push0 + (push1 - push0) * t, lift = lift0 + (lift1 - lift0) * t;
                const f4 in0 = L * drive4 * push, in1 = R * drive4 * push;
                if (at == 0 && simd::any(taking)) for (int l = 0; l < 4; ++l) if (taking[l]) { sat0.take(l, in0[l]); sat1.take(l, in1[l]); }
                const i4 on = curve > 0;
                const Sat4 keep0 = sat0, keep1 = sat1;
                f4 y0 = sat0.run(in0) * gk * lift, y1 = sat1.run(in1) * gk * lift;
                if (!allBent) {
                    sat0.keep(on, keep0);
                    y0 = sel(on, sel(curve >= 1, y0, c0 * (1 - curve) + y0 * curve), c0);
                    y1 = sel(on, sel(curve >= 1, y1, c1 * (1 - curve) + y1 * curve), c1);
                }
                sat1.keep(on & stereo, keep1);
                L = y0;
                R = sel(stereo, y1, y0);
            };
            if (filt && filt2) F1.tick(filt, L, R, stereo); // (with a second filter, the first comes before the drive)
            if (chain) {
                driven(j);
                if (filt2) F2.tick(filt2, L, R, stereo);
                else if (filt) F1.tick(filt, L, R, stereo);
            }
            f4 gain = gain0;
            const i4 fading = fadeStep > 0;
            if (simd::any(fading)) {
                const f4 nf = fade - fadeStep;
                const i4 gone = fading & (nf <= 0);
                fade = sel(fading, sel(gone, f4(0), nf), fade);
                ended |= gone;
                gain = sel(fading, gain * fade, gain);
            }
            L *= gain;
            R *= gain;
            L = sel(simd::abs(L) < 1e-20f, f4(0), L);
            R = sel(simd::abs(R) < 1e-20f, f4(0), R);
            const int ix = i + j;
            const f4 a = simd::abs(L) + simd::abs(R);
            for (int l = 0; l < 4; ++l) {
                if (!live[l]) continue;
                outL[ix] += L[l];
                outR[ix] += R[l];
                if (a[l] > peak) peak = a[l];
            }
        }
        // the lanes' state back to their voices
        for (int l = 0; l < 4; ++l) {
            if (!live[l]) continue;
            Voice& v = *V[l];
            for (int k = 0; k < 4; ++k) {
                OpState& s = v.ops[k];
                v.outv[k] = outv[k][l];
                s.o1 = o1[k][l];
                s.o2 = o2[k][l];
                if (!ld[k]) continue;
                for (int u = 0; u < nus[k]; ++u) {
                    s.ph[u] = ph[k][u][l]; s.prev[u] = prv[k][u][l];
                    s.fy1[u] = fy1[k][u][l]; s.fy2[u] = fy2[k][u][l];
                }
            }
            v.sat[0].x1 = sat0.x1[l]; v.sat[0].f1 = sat0.f1[l]; v.sat[0].e1 = sat0.e1[l];
            v.sat[1].x1 = sat1.x1[l]; v.sat[1].f1 = sat1.f1[l]; v.sat[1].e1 = sat1.e1[l];
            if (stereo[l] && !v.stereo) { // as the reference's split: the crush's and ACID's states too
                v.crushLp.s[1][0] = v.crushLp.s[0][0];
                v.crushLp.s[1][1] = v.crushLp.s[0][1];
                for (int q = 0; q < 5; ++q) v.flt.nd[1][q] = v.flt.nd[0][q];
                if (filt2) for (int q = 0; q < 5; ++q) v.flt2.nd[1][q] = v.flt2.nd[0][q];
            }
            v.stereo = stereo[l] != 0;
            v.fade = fade[l];
            if (ended[l]) v.stop();
            F1.store(l, v.flt);
            if (filt2) F2.store(l, v.flt2);
        }
    }
    for (int l = 0; l < nv; ++l) engine.voiceFlush(*vs[l]);
    return peak;
}
#endif

} // namespace s88
