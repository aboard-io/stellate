// TUBE (spec section 21.3): the vocal tract as a tube-section waveguide, four singers at once (a SIMD lane each).
//
// The oral tract is a chain of cylindrical sections, each as long as sound travels in one tick (dx = c / fs, fs twice
// the output rate below 64 kHz: 0.365 cm at 2 x 48 kHz, 48 sections for a 17.5 cm tract), lips at the last section.
// A lane's tract starts at its glottis section g (a shorter tract starts further along; the sections before it are
// dead), and the rest of its length under a section is a fractional delay (a first-order Thiran allpass) in the
// glottis's reflection, so the length is continuous.
//
// Pressure waves: at the junction of sections j and j+1, r = (A[j] - A[j+1]) / (A[j] + A[j+1]),
//   d = r (f[j] - b[j+1]);  f'[j+1] = f[j] + d;  b'[j] = b[j+1] + d   (one multiply), times the wall loss mu.
// The glottis reflects rg = 0.97 closed .. 0.6 open (with the flow: the glottal losses that widen F1 in a breathy voice)
// and takes the source (dU/dt: the radiated form, so the lips need no differentiator). The lips reflect -1 / (1 + 2 j w
// tau), tau = 8a / (3 pi c) (a piston in a baffle, its radiation impedance an inductance and a resistance in parallel:
// a one-pole low-pass of the arriving wave, its corner 3c / (32 a)), and radiate A (f + lp) (the far field from the
// outgoing volume velocity). The nose is a second tube from the velum (a three-port junction: p = 2 sum(A_k p_k+) /
// sum(A_k), each outgoing wave p - p_k+) to the nostrils, which radiate the same way.
//
// Noise: at the tract's narrowest point, turbulence when the flow's Reynolds number passes the critical one. The flow
// comes from a lumped model of the air: the mouth's pressure P (0 .. the lungs' 1) moves toward Ag^2 / (Ag^2 + Aout^2)
// (the flow in through the glottis equal to the flow out), at a rate that grows with both openings; the jet's velocity
// at the constriction goes as sqrt(P) (Bernoulli), and over a critical velocity (the Reynolds number's threshold, its
// diameter given) the noise injected just downstream grows with the excess and the jet's width. A stop's closure builds the pressure; its release is the burst (a step of flow,
// then the noise), with no special case.
//
// The kernel is templated on the lane type: simd::f4 where clang has vectors, else L4 (four floats), and written so
// both give the same bits (no multiply and add in one vector expression: nothing for the compiler to fuse).
#pragma once
#include "Simd.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include "Maths.h"

namespace s88 {

struct L4 { // four floats, one per lane, when there are no vectors (and the scalar reference in the tests)
    float v[4] = { 0, 0, 0, 0 };
    L4() = default;
    L4(float x) { v[0] = v[1] = v[2] = v[3] = x; }
    float& operator[](int i) { return v[i]; }
    float operator[](int i) const { return v[i]; }
};
inline L4 operator+(L4 a, L4 b) { L4 r; for (int i = 0; i < 4; ++i) r.v[i] = a.v[i] + b.v[i]; return r; }
inline L4 operator-(L4 a, L4 b) { L4 r; for (int i = 0; i < 4; ++i) r.v[i] = a.v[i] - b.v[i]; return r; }
inline L4 operator*(L4 a, L4 b) { L4 r; for (int i = 0; i < 4; ++i) r.v[i] = a.v[i] * b.v[i]; return r; }

namespace tube {
constexpr int NS = 44;      // the area function's points, glottis to lips (Story's 44 sections)
constexpr int MAXN = 120;   // oral sections at most: 19 cm at up to 2 x 96 kHz (dx 0.18 cm)
constexpr int NN = 34;      // the nose's sections (12.4 cm at 2 x 48 kHz; fewer, scaled, at other rates)
constexpr float C = 35000;  // cm/s
constexpr float MU = 0.9988f, MU_NOSE = 0.996f; // the walls' losses a tick (at 2 x 48 kHz: scaled for others)
constexpr float V_C = 0.55f, K_NOISE = 5.f, K_BURST = 1.2f; // turbulence: the critical jet velocity (as sqrt P), its gain; a release's step
// the nose's areas (cm2), velum to nostrils, after Dang & Honda's MRI (the nasopharynx, the cavity, the vestibule);
// the first is the velum's opening, set as it moves
inline constexpr float NOSE_AREA[NN] = { 0.f, 1.0f, 1.3f, 1.6f, 1.9f, 2.2f, 2.5f, 2.7f, 2.9f, 3.0f, 3.1f, 3.2f, 3.2f, 3.2f, 3.1f, 3.0f, 2.9f,
                                         2.8f, 2.6f, 2.4f, 2.2f, 2.0f, 1.8f, 1.6f, 1.4f, 1.25f, 1.1f, 1.0f, 0.9f, 0.8f, 0.75f, 0.7f, 0.65f, 0.6f };

// One mouth (the automaton) uses the same junctions without three idle lanes.
struct Mono {
    float x;
    Mono(float v = 0) : x(v) {}
    float& operator[](int) { return x; }
    float operator[](int) const { return x; }
    friend Mono operator+(Mono a, Mono b) { return a.x + b.x; }
    friend Mono operator-(Mono a, Mono b) { return a.x - b.x; }
    friend Mono operator*(Mono a, Mono b) { return a.x * b.x; }
};

template <class V> struct Core {
    static constexpr int lanes = sizeof(V) / sizeof(float);
    V incident = V(0.f); // returning room pressure at the lips
    double fs = 96000, sr = 48000;
    int os = 2, N = 54, nn = NN;
    float dx = 0.3646f, mu = MU, muN = MU_NOSE;
    int g[lanes] = {}, gmin = 53, nv[lanes] = {}, jc[lanes] = {};
    bool on[lanes] = {}, nose = false;
    float thA[lanes] = {}, thX[lanes] = {}, thY[lanes] = {}, gLp[lanes] = {}, gK = 0.5f; // (gLp: the glottis's losses rise with frequency)
    float A[lanes][MAXN] = {};
    float vel[lanes] = {}, abd[lanes] = {}, ac[lanes] = {}, P[lanes] = {}, uPrev[lanes] = {}, srcPrev[lanes] = {}, aspPrev[lanes] = {};
    int cur = 0;
    V F[2][MAXN], B[2][MAXN], K[MAXN], MUv[MAXN];
    V NF[2][NN], NB[2][NN], NK[NN];
    V lipLp = V(0.f), lipG = V(0.f), lipA = V(0.f), nosLp = V(0.f), nosG = V(0.f), nosA = V(0.f);
    // the 2x decimator (the same polyphase IIR half-band as Antialias.h's, a lane each)
    V h0a = V(0.f), k0a = V(0.f), h0b = V(0.f), k0b = V(0.f), h1a = V(0.f), k1a = V(0.f), h1b = V(0.f), k1b = V(0.f);

    void prepare(double rate) {
        sr = rate;
        os = rate < 64000 ? 2 : 1;
        fs = rate * os;
        dx = float(C / fs);
        N = std::min(MAXN, int(std::ceil(19.3f / dx)) + 2);
        nn = std::min(NN, std::max(8, int(std::lround(12.4f / dx))));
        const float k = float(96000 / fs);
        mu = s88m::pow(MU, k);
        gK = float(1 - s88m::exp(-2 * 3.14159265358979 * 3500 / fs));
        muN = s88m::pow(MU_NOSE, k);
        reset();
    }
    void reset() {
        for (int b = 0; b < 2; ++b) {
            for (int j = 0; j < MAXN; ++j) { F[b][j] = V(0.f); B[b][j] = V(0.f); }
            for (int j = 0; j < NN; ++j) { NF[b][j] = V(0.f); NB[b][j] = V(0.f); }
        }
        for (int j = 0; j < MAXN; ++j) { K[j] = V(0.f); MUv[j] = V(0.f); }
        for (int j = 0; j < NN; ++j) NK[j] = V(0.f);
        incident = lipLp = nosLp = V(0.f);
        h0a = k0a = h0b = k0b = h1a = k1a = h1b = k1b = V(0.f);
        for (int i = 0; i < lanes; ++i) { on[i] = false; g[i] = N - 1; gLp[i] = thX[i] = thY[i] = 0; P[i] = uPrev[i] = srcPrev[i] = aspPrev[i] = 0; vel[i] = 0; std::memset(A[i], 0, sizeof A[i]); }
        gmin = N - 1;
        nose = false;
        cur = 0;
    }
    void resetLane(int i) {
        for (int b = 0; b < 2; ++b) {
            for (int j = 0; j < MAXN; ++j) { F[b][j][i] = 0; B[b][j][i] = 0; }
            for (int j = 0; j < NN; ++j) { NF[b][j][i] = 0; NB[b][j][i] = 0; }
        }
        lipLp[i] = 0; nosLp[i] = 0;
        h0a[i] = k0a[i] = h0b[i] = k0b[i] = h1a[i] = k1a[i] = h1b[i] = k1b[i] = 0;
        thX[i] = thY[i] = 0; gLp[i] = 0; P[i] = uPrev[i] = srcPrev[i] = aspPrev[i] = 0;
    }

    void shape(int i, const float* area, float lenCm, float velum, float abduction, bool sing) {
        if (!sing) {
            if (on[i]) resetLane(i);
            on[i] = false;
            g[i] = N - 1;
            for (int j = 0; j < N; ++j) { MUv[j][i] = 0; K[j][i] = 0; A[i][j] = 0; }
            lipA[i] = 0; nosA[i] = 0; vel[i] = 0;
        } else {
            if (!on[i]) resetLane(i);
            on[i] = true;
            const float n = std::clamp(lenCm, 8.f, 19.3f) / dx;
            int ni = int(std::floor(n - 0.25f));
            ni = std::clamp(ni, 6, N - 2);
            const float delta = std::clamp(2 * (n - float(ni)), 0.5f, 2.5f);
            thA[i] = (1 - delta) / (1 + delta);
            const int gi = N - ni;
            g[i] = gi;
            for (int j = 0; j < N; ++j) {
                if (j < gi) { A[i][j] = 0; MUv[j][i] = 0; continue; }
                const float s = (float(j - gi) + 0.5f) / float(ni) * float(NS - 1);
                const int a = std::min(NS - 2, int(s));
                const float f = s - float(a);
                A[i][j] = std::max(0.f, area[a] + (area[a + 1] - area[a]) * f);
                MUv[j][i] = mu;
            }
            for (int j = 0; j < N - 1; ++j) {
                const float a0 = A[i][j], a1 = A[i][j + 1], s = a0 + a1;
                K[j][i] = j < gi ? 0.f : s > 1e-6f ? (a0 - a1) / s : 0.f;
            }
            K[N - 1][i] = 0;
            // the lips: the radiation's corner from their radius, and the area they radiate through
            const float al = A[i][N - 1], rad = std::sqrt(std::max(0.01f, al) / 3.14159265f);
            const float fc = 3 * C / (32 * rad);
            lipG[i] = float(1 - s88m::exp(-2 * 3.14159265358979 * std::min(double(fc), 0.45 * fs) / fs));
            lipA[i] = al;
            // the velum: 55% of the way from the glottis (Story's coupling point, 9.5 cm of 17.5)
            nv[i] = std::clamp(gi + int(std::lround(0.55f * float(ni))), gi + 1, N - 3);
            vel[i] = std::max(0.f, velum);
            // the constriction: the narrowest section past the epilarynx (the lips included)
            const int from = gi + std::max(2, ni / 6);
            float m = 1e9f;
            int mj = N - 1;
            for (int j = from; j < N; ++j) if (A[i][j] < m) { m = A[i][j]; mj = j; }
            jc[i] = mj;
            ac[i] = m;
            abd[i] = abduction;
        }
        gmin = N - 1;
        nose = false;
        for (int k = 0; k < lanes; ++k) if (on[k]) { gmin = std::min(gmin, g[k] - 1); nose = nose || vel[k] > 1e-4f; }
        gmin = std::max(0, gmin);
        // the nose: its first section is the velum's opening
        for (int k = 0; k < lanes; ++k) {
            const float a0 = on[k] ? vel[k] : 0.f, a1 = NOSE_AREA[1];
            NK[0][k] = a0 + a1 > 1e-6f ? (a0 - a1) / (a0 + a1) : -1.f;
        }
        for (int j = 1; j < nn - 1; ++j) {
            const float a0 = NOSE_AREA[std::min(NN - 1, j * NN / nn)], a1 = NOSE_AREA[std::min(NN - 1, (j + 1) * NN / nn)];
            NK[j] = V((a0 - a1) / (a0 + a1));
        }
        const float an = NOSE_AREA[NN - 1], rn = std::sqrt(an / 3.14159265f);
        nosG = V(float(1 - s88m::exp(-2 * 3.14159265358979 * std::min(double(3 * C / (32 * rn)), 0.45 * fs) / fs)));
        nosA = V(an);
    }

    // one tick of the tube: s the source a lane, rg its glottis's reflection, tn the noise at its constriction
    V tick(const float* s, const float* rg, const float* tn) {
        V* Fc = F[cur];
        V* Bc = B[cur];
        V* Fo = F[cur ^ 1];
        V* Bo = B[cur ^ 1];
        const int n1 = N - 1;
        for (int j = gmin; j < n1; ++j) {
            const V d = K[j] * (Fc[j] - Bc[j + 1]);
            const V a = Fc[j] + d;
            const V b = Bc[j + 1] + d;
            Fo[j + 1] = a * MUv[j + 1];
            Bo[j] = b * MUv[j];
        }
        // the lips: a one-pole low-pass of the arriving wave, reflected inverted; radiated, the area times (f + lp)
        const V e = Fc[n1] - lipLp;
        const V e2 = e * lipG;
        lipLp = lipLp + e2;
        const V rl = V(0.f) - lipLp;
        Bo[n1] = rl * MUv[n1];
        if constexpr (lanes == 1) Bo[n1] = Bo[n1] + incident;
        const V rad = Fc[n1] + lipLp;
        V out = rad * lipA;
        // the glottis (a lane at a time: each has its own section), and the noise at the constriction
        for (int i = 0; i < lanes; ++i) {
            if (!on[i]) continue;
            const int gi = g[i];
            const float b = Bc[gi][i];
            const float y = thA[i] * (b - thY[i]) + thX[i]; // the Thiran allpass: the fractional length
            thX[i] = b;
            thY[i] = y;
            const float inj = s[i] / std::max(0.05f, A[i][gi]);
            gLp[i] += (y - gLp[i]) * gK; // the glottal end reflects the highs less (its losses, the subglottal system's)
            Fo[gi][i] = rg[i] * gLp[i] + inj;
            if (tn[i] != 0) {
                const int jn = std::min(n1, jc[i] + 1);
                Fo[jn][i] = Fo[jn][i] + tn[i] / std::max(0.05f, A[i][jn]);
            }
        }
        if (nose) out = out + noseTick(Fc, Bc, Fo, Bo);
        cur ^= 1;
        return out;
    }

    // the velum's three-port junction (a lane at a time), then the nose's tube (the lanes together) to the nostrils
    V noseTick(const V* Fc, const V* Bc, V* Fo, V* Bo) {
        V* NFc = NF[cur];
        V* NBc = NB[cur];
        V* NFo = NF[cur ^ 1];
        V* NBo = NB[cur ^ 1];
        for (int i = 0; i < lanes; ++i) {
            if (!on[i]) { NFo[0][i] = 0; continue; }
            const int v = nv[i];
            const float aa = A[i][v], ab = A[i][v + 1], an = vel[i], sum = aa + ab + an;
            const float fa = Fc[v][i], bb = Bc[v + 1][i], bn = NBc[0][i];
            float p = 0;
            if (sum > 1e-6f) { const float t = aa * fa + ab * bb + an * bn; p = 2 * t / sum; }
            Fo[v + 1][i] = (p - bb) * mu;
            Bo[v][i] = (p - fa) * mu;
            NFo[0][i] = (p - bn) * muN;
        }
        const V mN = V(muN);
        const int n1 = nn - 1;
        for (int j = 0; j < n1; ++j) {
            const V d = NK[j] * (NFc[j] - NBc[j + 1]);
            const V a = NFc[j] + d;
            const V b = NBc[j + 1] + d;
            if (j + 1 < n1 + 1) NFo[j + 1] = a * mN;
            if (j > 0) NBo[j] = b * mN;
            else NBo[0] = b * mN; // (into the junction: read next tick)
        }
        const V e = NFc[n1] - nosLp;
        const V e2 = e * nosG;
        nosLp = nosLp + e2;
        const V rl = V(0.f) - nosLp;
        NBo[n1] = rl * mN;
        const V rad = NFc[n1] + nosLp;
        return rad * nosA;
    }

    V decimate(V early, V late) { // the half-band: chain 0 the later sample, chain 1 the earlier
        auto ap = [](float c, V x, V& xs, V& ys) { const V t = x - ys; const V u = t * V(c); const V y = u + xs; xs = x; ys = y; return y; };
        const V p0 = ap(0.66320202f, ap(0.12073212f, late, h0a, k0a), h0b, k0b);
        const V p1 = ap(0.89078683f, ap(0.39036219f, early, h1a, k1a), h1b, k1b);
        const V s = p0 + p1;
        return s * V(0.5f);
    }

    // one output sample (os ticks): src the sources, flow the glottal flows, asp the aspiration, fric the frication's
    // gain, noise a fresh noise sample a lane; out the radiated sound a lane
    void run(const float* src, const float* flow, const float* asp, const float* fric, const float* noise, float* out) {
        float s0[lanes], s1[lanes], rg[lanes], tn[lanes];
        const float dtk = float(1 / sr) * 220.f;
        for (int i = 0; i < lanes; ++i) {
            if (!on[i]) { s0[i] = s1[i] = rg[i] = tn[i] = 0; continue; }
            // the air: the mouth's pressure toward its balance, the flow at the constriction, its turbulence
            const float ag = abd[i] + 0.1f * flow[i], aout = ac[i] + std::min(vel[i], 0.6f);
            const float ag2 = ag * ag, ao2 = aout * aout;
            const float pstar = ag2 + ao2 > 1e-9f ? ag2 / (ag2 + ao2) : 0.f;
            const float k = 1 - s88m::exp(-dtk * (ag + aout + 0.02f));
            P[i] += (pstar - P[i]) * k;
            const float pp = std::clamp(P[i], 0.f, 1.f);
            const float uc = ac[i] * std::sqrt(pp);
            // the jet's velocity at the constriction (Bernoulli: sqrt P); over the critical velocity (the Reynolds number's
            // threshold for a slit this size) it is turbulent: a dipole source, stronger for a wider jet
            const float v = std::sqrt(pp);
            float t = v > V_C ? (v - V_C) * std::sqrt(std::max(0.f, ac[i])) * K_NOISE * fric[i] * noise[i] : 0.f;
            t += (uc - uPrev[i]) * K_BURST * fric[i];
            uPrev[i] = uc;
            tn[i] = t;
            // the voice weakens as the mouth's pressure rises (less across the glottis); the glottis loses more open
            const float drive = std::sqrt(std::max(0.f, 1 - pp));
            const float sv = src[i] * drive + asp[i];
            s1[i] = sv;
            s0[i] = 0.5f * (sv + srcPrev[i]);
            srcPrev[i] = sv;
            rg[i] = 0.97f - 0.37f * std::clamp(flow[i] + abd[i] * 2, 0.f, 1.f);
        }
        V y;
        if (os == 2) {
            const float z[lanes] = {};
            const V a = tick(s0, rg, tn);
            const V b = tick(s1, rg, z);
            y = decimate(a, b);
        } else y = tick(s1, rg, tn);
        for (int i = 0; i < lanes; ++i) out[i] = on[i] ? y[i] : 0.f;
    }
    void flush() {
        auto snap = [](float x) { return std::fabs(x) < 1e-20f ? 0.f : x; };
        for (int i = 0; i < lanes; ++i) {
            for (int b = 0; b < 2; ++b) {
                for (int j = 0; j < N; ++j) {
                    F[b][j][i] = snap(F[b][j][i]);
                    B[b][j][i] = snap(B[b][j][i]);
                }
                for (int j = 0; j < nn; ++j) {
                    NF[b][j][i] = snap(NF[b][j][i]);
                    NB[b][j][i] = snap(NB[b][j][i]);
                }
            }
            for (V* v : {&lipLp,&nosLp,&h0a,&h0b,&k0a,&k0b,&h1a,&h1b,&k1a,&k1b})
                (*v)[i] = snap((*v)[i]);
            for (float* a : {thX,thY,gLp,P,uPrev,srcPrev,aspPrev}) a[i] = snap(a[i]);
        }
    }
};
} // namespace tube

class Tube {
public:
#if S88_SIMD
    using V = simd::f4;
#else
    using V = L4;
#endif
    void prepare(double sr) { core.prepare(sr); }
    void reset() { core.reset(); }
    void shape(int lane, const float* area, float lenCm, float velum, float abduction, bool on) { core.shape(lane, area, lenCm, velum, abduction, on); }
    void run(const float* src, const float* flow, const float* asp, const float* fric, const float* noise, float* out) { core.run(src, flow, asp, fric, noise, out); }
    float pressure(int lane) const { return core.P[lane]; }
    bool active() const { return core.on[0] || core.on[1] || core.on[2] || core.on[3]; }
    void flush() { core.flush(); }
    double rate() const { return core.fs; }
    tube::Core<V> core;
};

} // namespace s88
