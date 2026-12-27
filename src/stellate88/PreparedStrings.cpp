#include "PreparedStrings.h"
#include "Maths.h"
#include <type_traits>
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace prepared {
namespace {
constexpr double PI = 3.14159265358979323846, G = 9.81;
constexpr double TOP = 12000;                  // Hz: the partials kept
constexpr float SWING = 1.2e-3f;               // m: a string at its widest, for the picture

float snap(float x) { return std::fabs(x) < 1e-20f ? 0.f : x; }
void band(double sr, double hz, double q, float& a1, float& a2, float& g) {
    const double w = 2 * PI * std::min(hz, 0.45 * sr) / sr, r = s88m::exp(-w / (2 * q));
    a1 = float(2 * r * s88m::cos(w)); a2 = float(-r * r); g = float((1 - r * r) / 2);
}

// What each thing is. Lengths in m, masses in kg, springs in N/m, drags in N s/m
struct Made {
    int keys;            // how many keys it lies across
    bool both;           // wedged
    double kg, turn;     // of it that a key carries, and how it resists being rolled over
    double k, r;         // where it touches
    double back;         // how much of a blow it gives back
    double spring, drag, ground; // what holds it down where it lies; the air and the rest of it; what its own stuff eats
    double wide;         // how long the touch is, along the string
    double sideways;     // what it does to a string swinging sideways, N s/m
};
constexpr Made MADE[WHATS + 1] = {
    { 1, true, 9e-3, 1.1e-6, 1.6e5, 0.05, 1, 0, 0, 0, 1.2e-3, 0.02 },         // a bolt
    { 1, true, 4.5e-3, 0.5e-6, 1.1e5, 0.06, 1, 0, 0, 0, 1e-3, 0.02 },         // a screw, its nut loose
    { 1, true, 4e-3, 1.2e-6, 5e3, 0.22, 1, 0, 0, 0.12, 9e-3, 0.5 },            // an eraser
    { 5, true, 0.7e-3, 0.4e-6, 0.8e3, 0.12, 1, 0, 0, 0.35, 12e-3, 0.4 },       // felt, woven through
    { 1, false, 6e-3, 3.2e-7, 2e4, 0, 0.2, 25, 0.04, 0, 8e-3, 0.015 },       // a coin
    { 5, false, 0.16e-3, 1.2e-8, 7e3, 0, 0.5, 60, 0.03, 0, 6e-3, 0.02 },      // paper
    { 4, false, 1.1e-3, 1.2e-8, 3e4, 0, 0.35, 18, 0.012, 0, 4e-3, 0.008 },   // a chain
    { 1, false, 2.7e-3, 7e-7, 5e3, 0, 0.6, 0, 0.003, 0, 5e-3, 0 },           // a table tennis ball
    { 1, true, 2e-3, 4e-7, 1.5e3, 0.5, 1, 0, 0, 1.1, 8e-3, 0.8 },             // a finger
};
constexpr double GAP = 0.14e-3, NUT = 1.6e-3;  // how far a nut may go on its thread, and its mass
constexpr double APART[2] = { 3.6e-3, 2.7e-3 }; // between two strings of a key: in the bass, and above it (as they are drawn)
} // namespace

// ---------------------------------------------------------------------------------------------------- a key's strings
void Strings::build(String& q, int key) {
    const piano::Settings set;
    q.o = piano::openKey(key, set);
    const piano::Key& d = q.o.key;
    q.S = d.strings;
    int n = 0;
    const double top = std::min(TOP, 0.42 * sr);
    while (n < MOST_PARTIALS && (n + 1) * q.o.f0 * std::sqrt(1 + d.B * (n + 1) * (n + 1)) < top) ++n;
    q.P = std::max(8, n / 8 * 8);
}

void Strings::provision(double rate) {
    if (!mem.empty() && rate == sr) return;
    sr = rate; h = 1 / sr;
    size_t size = 0;
    for (int i = 0; i < KEYS; ++i) { k[i] = String {}; build(k[i], LOW + i); size += size_t(k[i].P) * (GROUPS * 6 + 12 + LEAP); }
    const piano::OpenBoard B = piano::openBoard();
    static constexpr double WIDER[2] = { 1, 1.17 };
    size_t air = 0;
    for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) air += size_t(spreadN[c][j] = std::max(1, int(B.spreadMs[j] * WIDER[c] * 1e-3 * sr)));
    mem.assign(size + air + size_t(PARTS * MOST_PORTS + HAMMERS + PLUCKS) * MOST_PARTIALS + 4, 0.f);
    float* m = mem.data();
    while (reinterpret_cast<uintptr_t>(m) & 15) ++m; // (four at a time)
    const auto take = [&](int n) { float* was = m; m += n; return was; };
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        const piano::Key& d = q.o.key;
        const int P = q.P, S = q.S;
        for (int g = 0; g < GROUPS; ++g) for (float** a : { &q.zr[g], &q.zi[g], &q.pr[g], &q.pi[g], &q.br[g], &q.bi[g] }) *a = take(P);
        for (float** a : { &q.er, &q.ei, &q.w, &q.gr, &q.gi, &q.sr1, &q.sr2, &q.si2, &q.off, &q.offSide, &q.keep, &q.hit }) *a = take(P);
        q.leap = take(P * LEAP);
        for (int n = 0; n < P; ++n) {
            const piano::OpenPartial o = piano::openPartial(q.o, n + 1);
            const auto turn = [&](int g, double w, double loss) {
                const double wd = std::sqrt(std::max(w * w - loss * loss, 1.0)), a = s88m::exp(-loss * h);
                q.br[g][n] = float(a * s88m::cos(wd * h)); q.bi[g][n] = float(a * s88m::sin(wd * h));
            };
            for (int s = 0; s < STRINGS; ++s) if (s < S) turn(s, o.w[s], o.loss);
            turn(STRINGS, o.sideW, o.sideLoss);
            if (o.side2 > 0) turn(STRINGS + 1, o.side2W, o.side2Loss);
            // the bridge, exact for strings in tune: the part that they share goes down by e^(-S eps h)
            const double ex = s88m::exp(-S * o.epsR * h);
            q.er[n] = float((1 - ex * s88m::cos(S * o.epsI * h)) / S); q.ei[n] = float(ex * s88m::sin(S * o.epsI * h) / S);
            q.w[n] = float(o.force);
            // a force held for a sample: (-i / (m wd)) (e^(lambda h) - 1) / lambda
            const double w = o.w[0], wd = std::sqrt(std::max(w * w - o.loss * o.loss, 1.0));
            const double a = s88m::exp(-o.loss * h), xr = a * s88m::cos(wd * h) - 1, xi = a * s88m::sin(wd * h), l2 = o.loss * o.loss + wd * wd;
            const double yr = (-xr * o.loss + xi * wd) / l2, yi = (-xi * o.loss - xr * wd) / l2; // (x / (-loss + i wd))
            q.gr[n] = float(yi / (q.o.mass * wd)); q.gi[n] = float(-yr / (q.o.mass * wd));
            if (w > 2 * PI * TOP) { q.gr[n] = q.gi[n] = q.w[n] = q.far[std::min(n, FAR - 1)] = 0; continue; } // (four or eight at a time: the last ones of the top keys are not there, or they would fold down)
            q.sr1[n] = float(o.side);
            q.sr2[n] = float(o.side2 * s88m::cos(o.side2Turn)); q.si2[n] = float(o.side2 * s88m::sin(o.side2Turn));
            q.off[n] = float(1 - s88m::exp(-o.damper * h)); q.offSide[n] = float(1 - s88m::exp(-0.8 * o.damper * h));
            q.keep[n] = 1;
            // (what comes over the bridge comes a sample late. Low down that is nothing. Near a quarter of the sample rate it would feed a
            // string instead of holding it, and with every damper up they would howl)
            if (n < FAR) { const double hz = w / (2 * PI), t = std::clamp((std::min(6000.0, sr / 4) - hz) / 2500, 0.0, 1.0); q.far[n] = float(-h * o.epsR / o.force * t); }
        }
        shape(q, float(d.x0), float(d.width), q.hit, q.chiHit, q.restHit);
        { // what reaches the air of a force on the bridge: a board is small beside a long wave
            const double w = 2 * PI * d.radHz / sr, al = s88m::sin(w) / (2 * 0.7071), cw = s88m::cos(w), a0 = 1 + al;
            q.hpB = float((1 + cw) / 2 / a0); q.hpA1 = float(2 * cw / a0); q.hpA2 = float(-(1 - al) / a0);
        }
        { // a string's tension goes with the square of its slope: the sums of its partials come through too, most of all about its own first wave along itself
            const double w = 2 * PI * std::min(q.o.f0 * std::sqrt(d.esT), 0.2 * sr) / sr, al = s88m::sin(w) / (2 * 30), cw = s88m::cos(w), a0 = 1 + al;
            q.phB = float((1 + cw) / 2 / a0); q.phA1 = float(2 * cw / a0); q.phA2 = float(-(1 - al) / a0);
            const double slope = 1 / (S * q.o.bridge);
            // (only neighbours, n and n + 1, move the string along itself so. The square holds every pair, and all that add up to that wave
            // begin together: two of them are the neighbours, of as many as its place in the row, less one)
            const double pairs = 2 / std::max(std::sqrt(d.esT) - 1, 2.0);
            q.phantom = float(pairs * d.phantom * d.esT * d.T * (PI / d.L) * (PI / d.L) * S * 0.25 * slope * slope);
        }
        q.bloom = float(std::clamp(d.bloom, 0.0, 0.98)); q.bloomFall = float(s88m::exp(-1e3 / (std::max(d.bloomMs, 0.1) * sr)));
        q.mf = piano::hammerSpeed(80. / 127, d.key);
        const double at = 0.785 + 0.5 * (LOW + i - 64.5) / 43.5;
        q.panL = float(1.4142 * s88m::cos(at)); q.panR = float(1.4142 * s88m::sin(at));
        q.act = P;
        q.hears = std::min(P, LOW + i < 45 ? 24 : LOW + i < 62 ? 16 : 8);
        q.open = !(d.damper > 0);
        q.damp = q.open ? 0.f : 1.f;
        turns(q);
    }
    for (int i = 0; i < PARTS * MOST_PORTS; ++i) ports[i].phi = take(MOST_PARTIALS);
    hamPhi = take(HAMMERS * MOST_PARTIALS); plPhi = take(PLUCKS * MOST_PARTIALS);
    for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) { spread[c][j] = take(spreadN[c][j]); spreadAt[c][j] = 0; }
    for (int j = 0; j < CASE; ++j) band(sr, B.caseHz[j], B.caseQ, cA1[j], cA2[j], cG[j]);
    for (int j = 0; j < BODY; ++j) { band(sr, B.bodyHz[j], B.bodyQ[j], bA1[j], bA2[j], bG[j]); bG[j] *= float(B.bodyGain[j]); }
    for (int j = 0; j < BOARD; ++j) {
        const double w = 2 * PI * B.hz[j] / sr, r = j < B.modes ? s88m::pow(10.0, -3 / (std::max(B.t60[j], 0.01) * sr)) : 0;
        gA1[j] = float(2 * r * s88m::cos(w)); gA2[j] = float(-r * r); gB[j] = j < B.modes ? float(B.level[j] * s88m::sin(w) / sr) : 0.f;
    }
    for (Part& p : part) p = Part {};
    for (Laid& o : laid) o = Laid {};
    many = 0;
    reset();
}

void Strings::reset() {
    if (mem.empty()) return;
    for (String& q : k) {
        for (int g = 0; g < GROUPS; ++g) { std::fill_n(q.zr[g], q.P, 0.f); std::fill_n(q.zi[g], q.P, 0.f); }
        q.on = q.held = q.caught = false; q.act = q.P; q.damp = q.open ? 0.f : 1.f; q.dampStep = 0; q.after = q.stays = 0; q.bloomNow = 0; q.f = q.see = 0;
        q.hx1 = q.hx2 = q.hy1 = q.hy2 = q.px1 = q.px2 = q.py1 = q.py2 = 0;
        turns(q);
    }
    for (Hammer& a : ham) a.key = -1;
    for (Pluck& a : pl) a.key = -1;
    for (Finger& f : fin) if (f.part >= 0) { part[f.part].what = 0; part[f.part].n = 0; } // (gone with its key's list below)
    for (Finger& f : fin) f = Finger {};
    for (String& q : k) q.ports = 0;
    for (Part& p : part) { settle(p); for (int j = 0; j < p.n; ++j) ++k[ports[p.first + j].key].ports; }
    for (auto* a : { cIn, cX1, cX2, cY1, cY2, cZ1, cZ2 }) std::fill_n(a, CASE, 0.f);
    for (auto* a : { bY1, bY2 }) std::fill_n(a, BODY, 0.f);
    for (auto* a : { gY1, gY2 }) std::fill_n(a, BOARD, 0.f);
    for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) std::fill_n(spread[c][j], spreadN[c][j], 0.f);
    bX1 = bX2 = gX = all = heard = pedal = pushed = 0;
    std::memset(held, 0, sizeof held);
    awake = tick = 0; ring = 0; keeping = false;
}

// each partial's height at a place, a touch that long smoothing it, and what the partials not kept do there: how far they
// give under a newton, and how much of it they hand straight to the bridge (over all of them that share is the place itself)
void Strings::shape(const String& q, float at, float wide, float* phi, float& chi, float& rest) const {
    const piano::Key& d = q.o.key;
    const double x = PI * at, a = PI * wide / (2 * d.L), c = 2 * s88m::cos(x), ca = 2 * s88m::cos(a);
    double s0 = 0, s1 = s88m::sin(x), b0 = 0, b1 = s88m::sin(a), more = 0, here = 0;
    for (int n = 0; n < q.P * 5; ++n) {
        const double i = n + 1, ph = s1 * (a > 1e-7 ? b1 / (a * i) : 1), w = 2 * PI * i * q.o.f0, mw2 = q.o.mass * w * w * (1 + d.B * i * i);
        if (n < q.P) { phi[n] = float(ph); here += ph * q.w[n] / mw2; }
        else more += ph * ph / mw2;
        const double s2 = c * s1 - s0, b2 = ca * b1 - b0; s0 = s1; s1 = s2; b0 = b1; b1 = b2;
    }
    for (int n = q.P; n < MOST_PARTIALS; ++n) if (&phi[0] != q.hit) phi[n] = 0;
    chi = float(more); rest = float(at - here);
}

void Strings::turns(String& q) {
    const int P = q.P;
    q.leaps = false; q.steady = 0;
    for (int g = 0; g < GROUPS; ++g) {
        const float* off = g < STRINGS ? q.off : q.offSide;
        for (int n = 0; n < P; ++n) {
            const float a = (1 - q.damp * off[n]) * (g < STRINGS ? 1.f : q.keep[n]);
            q.pr[g][n] = q.br[g][n] * a; q.pi[g][n] = q.bi[g][n] * a;
        }
    }
}

void Strings::wake(String& q) {
    if (q.on) return;
    q.on = true; ++awake;
    q.act = q.P;
}

// Four partials at a time
typedef float Four __attribute__((vector_size(16), may_alias));
inline Four at4(const float* p) { Four v; std::memcpy(&v, p, 16); return v; }
inline void to4(float* p, Four v) { std::memcpy(p, &v, 16); }
// (what has died away to nothing is nothing: numbers that small cost a hundred times as much)
inline Four or0(Four v) { const Four a = v < 0.f ? -v : v; return a > 1e-20f ? v : v * 0.f; }
inline float sum4(Four v) { return (v[0] + v[1]) + (v[2] + v[3]); }

// a sample goes by: every partial turns, and the bridge takes from the strings what they have in common
template <int S> float Strings::turnAll(String& q, bool sides) {
    Four acc = {};
    for (int n = 0; n < q.act; n += 4) {
        Four r[S], i[S], sr_ = {}, si = {};
        for (int s = 0; s < S; ++s) {
            const Four a = at4(q.zr[s] + n), b = at4(q.zi[s] + n), c = at4(q.pr[s] + n), d = at4(q.pi[s] + n);
            r[s] = a * c - b * d; i[s] = a * d + b * c; sr_ += r[s]; si += i[s];
        }
        const Four er = at4(q.er + n), ei = at4(q.ei + n), dr = sr_ * er - si * ei, di = sr_ * ei + si * er;
        for (int s = 0; s < S; ++s) { to4(q.zr[s] + n, r[s] - dr); to4(q.zi[s] + n, i[s] - di); }
        Four o = sr_ - dr * float(S);
        if (sides) for (int g = STRINGS; g < GROUPS; ++g) {
            const Four a = at4(q.zr[g] + n), b = at4(q.zi[g] + n), c = at4(q.pr[g] + n), d = at4(q.pi[g] + n), u = a * c - b * d;
            to4(q.zr[g] + n, u); to4(q.zi[g] + n, a * d + b * c); o += u;
        }
        acc += at4(q.w + n) * o;
    }
    return sum4(acc);
}
// (a key has three strings, two, or in the lowest bass one)
template <class F> inline void strings(int S, F f) {
    if (S > 2) f(std::integral_constant<int, 3>()); else if (S > 1) f(std::integral_constant<int, 2>()); else f(std::integral_constant<int, 1>());
}
void Strings::rotate(String& q, int t) {
    const bool sides = q.way == MET;
    strings(q.S, [&](auto S) { q.f = turnAll<S()>(q, sides); });
    if (!sides) q.f += q.ahead[t];
}

// What nothing meets for the next samples goes on by itself, so it is turned that many samples at once, held in the registers:
// the same numbers as one at a time, without fetching and putting back every partial of the piano each sample. The strings
// of a key meet the other keys' through their first partials alone (`hears`), so those wait their turn
template <int S> void Strings::turnOn(String& q, int from, int m, float* out) {
    Four acc[16] = {};
    for (int n = from; n < q.act; n += 4) {
        Four a[S], b[S], c[S], d[S];
        for (int s = 0; s < S; ++s) { a[s] = at4(q.zr[s] + n); b[s] = at4(q.zi[s] + n); c[s] = at4(q.pr[s] + n); d[s] = at4(q.pi[s] + n); }
        const Four er = at4(q.er + n), ei = at4(q.ei + n), w = at4(q.w + n);
        for (int t = 0; t < m; ++t) {
            Four sr_ = {}, si = {};
            for (int s = 0; s < S; ++s) { const Four r = a[s] * c[s] - b[s] * d[s]; b[s] = a[s] * d[s] + b[s] * c[s]; a[s] = r; sr_ += r; si += b[s]; }
            const Four dr = sr_ * er - si * ei, di = sr_ * ei + si * er;
            for (int s = 0; s < S; ++s) { a[s] -= dr; b[s] -= di; }
            acc[t] += w * (sr_ - dr * float(S));
        }
        for (int s = 0; s < S; ++s) { to4(q.zr[s] + n, or0(a[s])); to4(q.zi[s] + n, or0(b[s])); }
    }
    for (int t = 0; t < m; ++t) out[t] += sum4(acc[t]);
}
void Strings::sidesOn(String& q, int to, int m, float* out) { // (and the ways they swing sideways, which only a blow or a finger's pull starts)
    Four acc[16] = {};
    for (int n = 0; n < to; n += 4) {
        Four a = at4(q.zr[3] + n), b = at4(q.zi[3] + n), e = at4(q.zr[4] + n), f = at4(q.zi[4] + n);
        const Four c = at4(q.pr[3] + n), d = at4(q.pi[3] + n), g = at4(q.pr[4] + n), i = at4(q.pi[4] + n), w = at4(q.w + n);
        for (int t = 0; t < m; ++t) {
            const Four u = a * c - b * d, v = e * g - f * i;
            b = a * d + b * c; a = u; f = e * i + f * g; e = v;
            acc[t] += w * (u + v);
        }
        to4(q.zr[3] + n, or0(a)); to4(q.zi[3] + n, or0(b)); to4(q.zr[4] + n, or0(e)); to4(q.zi[4] + n, or0(f));
    }
    for (int t = 0; t < m; ++t) out[t] += sum4(acc[t]);
}
// SIXTEEN AT ONCE. The strings of a key, and the ways they swing sideways, turn within a thousandth of one another at each
// partial. Seen from the first of them their sum hardly moves in sixteen samples: E(t) = E0 + b t + c t t is it to a millionth.
// So the state leaps sixteen samples on by a matrix made beforehand, and the sum is E on the first string's turning number,
// worked out from the middle both ways, for the two sides share it. (Half the work of the partials one sample at a time)
struct C4 { Four r, i; };
inline C4 operator*(C4 a, C4 b) { return { a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r }; }
inline C4 operator+(C4 a, C4 b) { return { a.r + b.r, a.i + b.i }; }
inline C4 operator-(C4 a, C4 b) { return { a.r - b.r, a.i - b.i }; }
inline C4 operator*(C4 a, float f) { return { a.r * f, a.i * f }; }
struct Leap { C4 on[STRINGS][STRINGS], side[2], back, mid, step[STRINGS + 2]; }; // sixteen on; the first string's turning undone; to the middle, weighed; what one sample adds to E

template <int S> void Strings::leapFor(String& q) {
    Leap* l = reinterpret_cast<Leap*>(q.leap);
    for (int n = q.hears; n < q.P; n += 4, ++l) {
        C4 p[GROUPS], a[S][S], one = { at4(q.er + n) * 0.f + 1.f, at4(q.er + n) * 0.f };
        for (int g = 0; g < GROUPS; ++g) p[g] = { at4(q.pr[g] + n), at4(q.pi[g] + n) };
        const C4 e = { at4(q.er + n), at4(q.ei + n) };
        for (int r = 0; r < S; ++r) for (int c = 0; c < S; ++c) a[r][c] = (r == c ? one - e : C4 { -e.r, -e.i }) * p[c];
        C4 s3 = p[3], s4 = p[4], mid = p[0];
        for (int k = 0; k < 4; ++k) {
            C4 b[S][S];
            for (int r = 0; r < S; ++r) for (int c = 0; c < S; ++c) { b[r][c] = a[r][0] * a[0][c]; for (int m = 1; m < S; ++m) b[r][c] = b[r][c] + a[r][m] * a[m][c]; }
            for (int r = 0; r < S; ++r) for (int c = 0; c < S; ++c) a[r][c] = b[r][c];
            s3 = s3 * s3; s4 = s4 * s4;
            if (k < 3) mid = mid * mid;
        }
        for (int r = 0; r < S; ++r) for (int c = 0; c < S; ++c) l->on[r][c] = a[r][c];
        l->side[0] = s3; l->side[1] = s4;
        // (a partial over the top of what is kept does not turn at all: nothing under it)
        const auto under = [](C4 v) { const Four a = v.r * v.r + v.i * v.i, d = a > 1e-30f ? 1.f / a : a * 0.f; return C4 { v.r * d, -v.i * d }; };
        l->back = under(mid * mid);
        const Four w = at4(q.w + n);
        l->mid = { mid.r * w, mid.i * w };
        // (p / p0 - 1 is small: from the difference, or its last figures are lost)
        const C4 u = under(p[0]);
        for (int g = 0; g < GROUPS; ++g) {
            const C4 d = (p[g] - p[0]) * u;
            l->step[g] = g < STRINGS ? d - (e * float(S)) * (d + one) : d;
        }
    }
    q.leaps = true;
}
template <int S> void Strings::leapOn(String& q, float* out) {
    Four even[8] = {}, odd[8] = {}, last = {};
    const Leap* l = reinterpret_cast<const Leap*>(q.leap);
    for (int n = q.hears; n < q.act; n += 4, ++l) {
        C4 z[S], y[S];
        for (int s = 0; s < S; ++s) z[s] = { at4(q.zr[s] + n), at4(q.zi[s] + n) };
        const C4 u = { at4(q.zr[3] + n), at4(q.zi[3] + n) }, v = { at4(q.zr[4] + n), at4(q.zi[4] + n) }, u2 = u * l->side[0], v2 = v * l->side[1];
        C4 e0 = u + v, e1 = u2 + v2, d1 = u * l->step[3] + v * l->step[4];
        for (int s = 0; s < S; ++s) {
            y[s] = z[0] * l->on[s][0];
            for (int c = 1; c < S; ++c) y[s] = y[s] + z[c] * l->on[s][c];
            e0 = e0 + z[s]; e1 = e1 + y[s]; d1 = d1 + z[s] * l->step[s];
            to4(q.zr[s] + n, or0(y[s].r)); to4(q.zi[s] + n, or0(y[s].i));
        }
        to4(q.zr[3] + n, or0(u2.r)); to4(q.zi[3] + n, or0(u2.i)); to4(q.zr[4] + n, or0(v2.r)); to4(q.zi[4] + n, or0(v2.i));
        last += at4(q.w + n) * e1.r;
        // E at 0, 1 and 16, so about the middle: e + d j + c j j
        const C4 far_ = e1 * l->back - e0, c = (far_ - d1 * 16.f) * (1.f / 240), b = d1 - c;
        C4 e = (e0 + b * 8.f + c * 64.f) * l->mid;
        const C4 d = (b + c * 16.f) * l->mid, cc = c * l->mid, two = cc + cc, p = { at4(q.pr[0] + n), at4(q.pi[0] + n) };
        even[0] += e.r;
        C4 at = p, dj = d, more = cc;
        for (int j = 1; j < 8; ++j) {
            e = e + more; more = more + two;
            even[j] += at.r * e.r - at.i * dj.i; odd[j] += at.r * dj.r - at.i * e.i;
            at = at * p; dj = dj + d;
        }
    }
    out[7] += sum4(even[0]); out[15] += sum4(last);
    for (int j = 1; j < 8; ++j) { const float a = sum4(even[j]), b = sum4(odd[j]); out[7 + j] += a + b; out[7 - j] += a - b; }
}
// The first partials of a key that nothing meets, side by side for as long as they are turned a sample at a time
struct Strings::Low { static constexpr int N = FAR / 4; Four a[STRINGS][N], b[STRINGS][N], c[STRINGS][N], d[STRINGS][N], er[N], ei[N], w[N], far_[N]; const float* ahead; String* q; int many; };
template <int S> inline void Strings::lowOn(Low& l, float x, int t) {
    Four acc = {};
    const Four push = { x, x, x, x };
    for (int n = 0; n < l.many; ++n) {
        Four r[S], i[S], sr_ = {}, si = {};
        for (int s = 0; s < S; ++s) {
            r[s] = l.a[s][n] * l.c[s][n] - l.b[s][n] * l.d[s][n]; i[s] = l.a[s][n] * l.d[s][n] + l.b[s][n] * l.c[s][n];
            sr_ += r[s]; si += i[s];
        }
        const Four dr = sr_ * l.er[n] - si * l.ei[n], di = sr_ * l.ei[n] + si * l.er[n], on = l.far_[n] * push - dr;
        for (int s = 0; s < S; ++s) { l.a[s][n] = r[s] + on; l.b[s][n] = i[s] - di; }
        acc += l.w[n] * (sr_ - dr * float(S));
    }
    l.q->f = sum4(acc) + l.ahead[t];
}
void Strings::gather(Low* low) {
    lows = 0;
    for (String& q : k) if (q.on && q.way == FREE) {
        Low& l = low[lows++];
        l.many = q.hears / 4;
        for (int s = 0; s < q.S; ++s) for (int n = 0; n < l.many; ++n) { l.a[s][n] = at4(q.zr[s] + 4 * n); l.b[s][n] = at4(q.zi[s] + 4 * n); l.c[s][n] = at4(q.pr[s] + 4 * n); l.d[s][n] = at4(q.pi[s] + 4 * n); }
        for (int n = 0; n < l.many; ++n) { l.er[n] = at4(q.er + 4 * n); l.ei[n] = at4(q.ei + 4 * n); l.w[n] = at4(q.w + 4 * n); l.far_[n] = at4(q.far + 4 * n) * (q.damp < 0.99f ? 1.f : 0.f); }
        l.ahead = q.ahead; l.q = &q;
    }
}
void Strings::scatter(const Low* low) {
    for (const Low* l = low; l < low + lows; ++l) for (int s = 0; s < l->q->S; ++s) for (int n = 0; n < l->many; ++n) { to4(l->q->zr[s] + 4 * n, or0(l->a[s][n])); to4(l->q->zi[s] + 4 * n, or0(l->b[s][n])); }
}
void Strings::ahead(int m) {
    bool met[KEYS] = {};
    for (const Hammer& a : ham) if (a.key >= 0) met[a.key] = true;
    for (const Pluck& a : pl) if (a.key >= 0) met[a.key] = true;
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        if (!q.on) continue;
        q.way = met[i] ? MET : q.ports ? LAIN : FREE;
        if (q.way == MET) continue;
        std::fill_n(q.ahead, m, 0.f);
        if (q.way == FREE && m == 16 && !q.leaps && ++q.steady > 2) strings(q.S, [&](auto S) { leapFor<S()>(q); }); // (not while the felt still settles)
        const bool leap = q.way == FREE && m == 16 && q.leaps;
        sidesOn(q, leap ? q.hears : q.act, m, q.ahead);
        if (leap) strings(q.S, [&](auto S) { leapOn<S()>(q, q.ahead); });
        else if (q.way == FREE) strings(q.S, [&](auto S) { turnOn<S()>(q, q.hears, m, q.ahead); });
    }
}

float Strings::place(const String& q, int s, const float* phi) const {
    Four a = {};
    const float* z = q.zr[s];
    for (int n = 0; n < q.act; n += 4) a += at4(phi + n) * at4(z + n);
    return sum4(a);
}
// a force on one string for a sample
void Strings::press(String& q, int s, const float* phi, float F) {
    float *zr = q.zr[s], *zi = q.zi[s];
    for (int n = 0; n < q.act; n += 4) {
        const Four f = at4(phi + n) * F;
        to4(zr + n, at4(zr + n) + f * at4(q.gr + n)); to4(zi + n, at4(zi + n) + f * at4(q.gi + n));
    }
}

// ---------------------------------------------------------------------------------------------------- a hammer
void Strings::strike(int key, float vel, float stays) {
    if (key < LOW || key >= LOW + KEYS || mem.empty()) return;
    String& q = k[key - LOW];
    const piano::Key& d = q.o.key;
    wake(q); q.act = q.P;
    q.held = true; q.blow = !q.blow; q.dampStep = 0; q.after = 0; q.stays = int(stays * sr);
    if (q.damp > 0) { q.damp = 0; turns(q); }
    Hammer* a = nullptr;
    for (Hammer& e : ham) if (e.key == key - LOW && !e.own) a = &e;
    if (!a) a = &freeHammer();
    *a = Hammer {};
    a->key = key - LOW; a->phi = q.hit; a->at = float(d.x0);
    a->kg = d.Mh; a->p = d.p + (felt - 0.5) * 0.6; a->mu = d.mu;
    a->K = d.K * s88m::pow(1e-3, d.p) * s88m::pow(10.0, (felt - 0.5) * 1.2) / s88m::pow(1e-3, a->p);
    a->v = piano::touchSpeed(vel, d.key, 50);
    double y = 0;
    // (the action moved over to the right: the hammer leaves the left one of three strings, nearly leaves that of two, and what felt meets the others is softer)
    double all_ = 0;
    for (int s = 0; s < q.S; ++s) all_ += a->hit[s] = q.o.hit[s] * (s || q.S < 2 ? 1 : q.S < 3 ? 1 - 0.85 * shift : 1 - shift);
    for (int s = 0; s < q.S; ++s) a->hit[s] /= all_;
    a->K *= 1 - 0.4 * shift; a->mu += 0.05 * shift;
    for (int s = 0; s < q.S; ++s) y += a->hit[s] * place(q, s, q.hit);
    a->y = y; a->chi = q.chiHit / float(q.S); a->rest = q.restHit;
    // the board lets the note out over some ms. Where the string sounded already, there is less to hold back
    const float still = std::clamp(1 - level(key) * 6, 0.f, 1.f);
    q.bloomNow = std::max(q.bloomNow, q.bloom * still);
}

Strings::Hammer& Strings::freeHammer() {
    for (Hammer& e : ham) if (e.key < 0) return e;
    next = (next + 1) % HAMMERS;
    int best = next;
    for (int j = 1; j < HAMMERS; ++j) { const int i = (next + j) % HAMMERS; if (std::fabs(ham[i].F) < std::fabs(ham[best].F)) best = i; }
    return ham[best];
}

void Strings::drop(int key, float at, float grams, float speed, float hard, float wide) {
    if (key < LOW || key >= LOW + KEYS || mem.empty() || !(grams > 0) || !(speed > 0)) return;
    String& q = k[key - LOW];
    {
        Hammer& a = freeHammer();
        const int i = int(&a - ham);
        wake(q); q.act = q.P;
        a = Hammer {};
        a.own = true; a.key = key - LOW;
        float* phi = hamPhi + i * MOST_PARTIALS; float chi, rest;
        shape(q, std::clamp(at, 0.02f, 0.98f), std::clamp(wide, 5e-4f, 3e-2f), phi, chi, rest);
        for (int s = 0; s < q.S; ++s) a.hit[s] = 1. / q.S;
        a.phi = phi; a.at = at; a.kg = grams * 1e-3; a.K = 3e5 * s88m::pow(10.0, 5. * std::clamp(hard, 0.f, 0.7f)); a.p = 1.5; a.mu = 0.15; a.v = -std::min(speed, 8.f); a.chi = chi / float(q.S); a.rest = rest;
        double y = 0;
        for (int s = 0; s < q.S; ++s) y += double(place(q, s, phi)) / q.S;
        a.y = y;
    }
}

// the felt between the hammer and the strings: F = K c^p (1 + mu dc/dt), at the middle of the sample
void Strings::meet(Hammer& a) {
    String& q = k[a.key];
    const int S = q.S;
    const double dir = a.own ? -1 : 1; // (the piano's comes from below, a ball from above)
    if (!q.on) { a.key = -1; return; }
    double y = 0;
    for (int s = 0; s < S; ++s) y += a.hit[s] * place(q, s, a.phi);
    double chi = 0;
    for (int n = 0; n < q.act; ++n) chi += double(a.phi[n]) * a.phi[n] * q.gr[n];
    double many2 = 0;
    for (int s = 0; s < S; ++s) many2 += a.hit[s] * a.hit[s];
    const double yh = a.y + a.v * h, give = chi * many2 + a.chi + h * h / (2 * a.kg), c0 = dir * (yh - y);
    double F = 0;
    if (c0 > 0 || a.c > 0) {
        const double was = std::max(a.c, 0.0);
        F = a.F;
        for (int it = 0; it < 6; ++it) { // (Newton: the force that leaves just this much felt pressed)
            const double c = std::max(c0 - give * F, 0.0), mid = 0.5 * (c + was), hy = std::max(0.0, 1 + a.mu * (c - was) / h);
            if (mid <= 0) { F *= 0.5; if (c0 <= 0) { F = 0; break; } continue; }
            const double pw = a.K * s88m::pow(mid, a.p - 1), f = pw * mid * hy, slope = pw * a.p * 0.5 * hy + pw * mid * a.mu / h;
            const double step = (F - f) / (1 + (c > 0 ? slope * give : 0));
            F = std::max(0.0, F - step);
            if (std::fabs(step) < 1e-6 * (1 + F)) break;
        }
        a.c = c0 - give * F;
    } else a.c = c0;
    a.F = F;
    ++a.age;
    if (F > 0) {
        a.last = a.age;
        for (int s = 0; s < S; ++s) press(q, s, a.phi, float(dir * F * a.hit[s]));
        const float f = float(dir * F);
        for (int n = 0; n < q.act; ++n) {
            const float g = f * a.phi[n], r = g * q.gr[n], i = g * q.gi[n];
            q.zr[3][n] += r * q.sr1[n]; q.zi[3][n] += i * q.sr1[n];
            q.zr[4][n] += r * q.sr2[n] - i * q.si2[n]; q.zi[4][n] += r * q.si2[n] + i * q.sr2[n];
        }
        q.f += f * float(a.rest);
        const double share = F / q.o.forceRef, kin = F * 0.075 * (a.own ? 0.3 : s88m::pow(share, q.o.knockPow)) * q.o.gain;
        for (int j = 0; j < CASE; ++j) cIn[j] += float(kin * q.o.knock[j]);
        gX += float(F * (a.own ? 1 : s88m::pow(share, q.o.boardPow)) * q.o.board * (a.own ? 0.3 : 1) * q.o.gain);
        ring = 1.5;
    }
    a.v -= dir * F * h / a.kg + (a.own ? G * h : 0); a.y += a.v * h;
    if (a.age - std::max(a.last, 0) > int(0.0025 * sr) || a.age > int((a.own ? 0.2 : 0.025) * sr)) {
        if (!a.own) { double sum = 0; for (int s = 0; s < S; ++s) for (int n = 0; n < q.act; ++n) sum += std::fabs(q.w[n] * q.zr[s][n]); q.ref = float(sum * 0.6); }
        a.key = -1;
    }
}

// ---------------------------------------------------------------------------------------------------- what lies on them
void Strings::port(Part& p, int key, int s, float at, float wide, float arm) {
    if (p.n >= MOST_PORTS || key < 0 || key >= KEYS || s < 0 || s >= k[key].S) return;
    Port& a = ports[p.first + p.n++];
    a.key = key; a.s = s; a.arm = arm; a.y = a.was = a.F = 0;
    shape(k[key], at, wide, a.phi, a.chi, a.rest);
    const String& q = k[key];
    for (int n = 0; n < q.P; ++n) a.chi += a.phi[n] * a.phi[n] * q.gr[n];
}
// (it lies on its springs by its weight before anything moves)
void Strings::settle(Part& p) {
    p.v = p.va = p.a = p.nut = p.nutV = 0;
    p.y = p.both || p.n < 1 ? 0 : -p.kg * G / (p.k * p.n + p.spring);
    for (int j = 0; j < p.n; ++j) { Port& a = ports[p.first + j]; a.y = 0; a.was = p.both ? 0 : float(-p.y); a.F = 0; }
}
void Strings::ready(Part& p) {
    settle(p);
    firm(p);
}
void Strings::firm(Part& p) {
    if (!p.both) return;
    // (I + C D) F = ..., C how far apart a newton at one place puts string and body at another, D the springs at mid step
    const int n = p.n;
    const double D = p.k / 2 + p.r / h, up = h * h / (2 * p.kg) / (1 + p.ground * h / p.kg), over = h * h / (2 * p.turn);
    double m[MOST_PORTS][2 * MOST_PORTS] = {};
    for (int i = 0; i < n; ++i) {
        const Port& a = ports[p.first + i];
        for (int j = 0; j < n; ++j) m[i][j] = ((i == j ? a.chi : 0) + up + over * a.arm * ports[p.first + j].arm) * D + (i == j);
        m[i][n + i] = 1;
    }
    for (int i = 0; i < n; ++i) { // (its middle is the largest in its column: no need to look for another)
        const double d = 1 / m[i][i];
        for (int j = 0; j < 2 * n; ++j) m[i][j] *= d;
        for (int r = 0; r < n; ++r) if (r != i) { const double f = m[r][i]; for (int j = 0; j < 2 * n; ++j) m[r][j] -= f * m[i][j]; }
    }
    for (int i = 0; i < n; ++i) for (int j = 0; j < n; ++j) p.g[i][j] = m[i][n + j];
}
void Strings::leans(int key) {
    String& q = k[key];
    std::fill_n(q.keep, q.P, 1.f);
    q.ports = 0;
    for (const Part& p : part) for (int j = 0; j < p.n; ++j) {
        const Port& a = ports[p.first + j];
        if (a.key != key) continue;
        ++q.ports;
        const float c = float(MADE[p.what].sideways * h / (2 * q.o.mass) / q.S);
        for (int n = 0; n < q.P; ++n) q.keep[n] /= 1 + a.phi[n] * a.phi[n] * c;
    }
    turns(q);
}
Strings::Part* Strings::spare() {
    for (int i = 0; i < PARTS; ++i) if (part[i].n == 0) { part[i] = Part {}; part[i].first = i * MOST_PORTS; return &part[i]; }
    return nullptr;
}

void Strings::put(const Laid& o, int object) {
    const Made& made = MADE[o.what];
    const float at = std::clamp(o.at, 0.02f, 0.985f), over = o.key - LOW;
    const int mid = std::clamp(int(std::floor(over + 0.5f)), 0, KEYS - 1);
    const float side = over - float(mid);
    for (int j = 0; j < made.keys; ++j) {
        const int key = mid + (j & 1 ? -(j + 1) / 2 : j / 2);
        if (key < 0 || key >= KEYS) continue;
        Part* p = spare();
        if (!p) return;
        p->object = object; p->what = o.what; p->both = made.both; p->x = at;
        p->kg = made.kg; p->turn = made.turn; p->k = made.k; p->r = made.r; p->back = made.back; p->spring = made.spring; p->drag = made.drag; p->ground = made.ground;
        const int S = k[key].S;
        const float w = float(made.wide), a = float(APART[key >= 41 - LOW]);
        if (o.what == BOLT || o.what == SCREW) { // a screw goes between two of them, and the third is as it was. A bolt is thick: it pushes one against the third
            const int s = S > 2 && side >= 0 ? 1 : 0; // (the two on the right, unless it is laid to the left of the key's middle: those that the soft pedal leaves)
            port(*p, key, s, at, w, -a / 2); port(*p, key, s + 1, at, w, a / 2);
            if (o.what == BOLT && S > 2) port(*p, key, s ? 0 : 2, at, w, s ? -1.5f * a : 1.5f * a);
        } else if (o.what == COIN) { // over the next key's too, if it lies between them
            for (int s = 0; s < S; ++s) port(*p, key, s, at, w, (float(s) - float(S - 1) / 2) * a - side * 0.0135f);
            const int next = key + (side > 0 ? 1 : -1);
            if (std::fabs(side) > 0.18f && next >= 0 && next < KEYS) for (int s = 0; s < k[next].S; ++s) port(*p, next, s, at, w, (float(s) - float(k[next].S - 1) / 2) * a + (side > 0 ? 1 - side : -1 - side) * 0.0135f);
        } else {
            const float along = o.what == CHAIN ? std::clamp(at + 0.035f * float(j) - 0.05f, 0.02f, 0.98f) : at; // (a chain lies aslant)
            // (rubber and felt are wide: held at two places, nothing on the string finds a node under all of it)
            const float half = o.what == ERASER ? 0.008f : o.what == FELT ? 0.011f : 0.f;
            for (int e = half > 0 ? -1 : 0; e < 2; e += 2) for (int s = 0; s < S; ++s)
                port(*p, key, s, std::clamp(along + float(e) * half / float(k[key].o.key.L), 0.01f, 0.99f), w, (float(s) - float(S - 1) / 2) * a);
        }
        if (S < 2 && (o.what == BOLT || o.what == SCREW)) p->both = false; // (nothing to wedge it against: it only lies there)
        ready(*p);
    }
}

void Strings::lay(const Laid* list, int n) {
    if (mem.empty()) return;
    n = std::min(n, MOST_OBJECTS);
    if (n == many) { bool same = true; for (int i = 0; i < n; ++i) same = same && laid[order[i]] == list[i]; if (same) return; }
    bool stays[MOST_OBJECTS] = {}, there[MOST_OBJECTS] = {}, touched[KEYS] = {};
    for (int i = 0; i < n; ++i) for (int j = 0; j < MOST_OBJECTS; ++j) if (!stays[j] && laid[j].what >= 0 && laid[j] == list[i]) { stays[j] = there[i] = true; order[i] = j; break; }
    const auto mark = [&](int object) { for (Part& p : part) if (p.n && p.object == object) for (int j = 0; j < p.n; ++j) touched[ports[p.first + j].key] = true; };
    for (int j = 0; j < MOST_OBJECTS; ++j) if (!stays[j] && laid[j].what >= 0) {
        mark(j);
        for (Part& p : part) if (p.n && p.object == j) p.n = 0;
        laid[j].what = -1;
    }
    for (int i = 0; i < n; ++i) {
        if (there[i]) continue;
        for (int j = 0; j < MOST_OBJECTS; ++j) if (laid[j].what < 0) {
            laid[j] = list[i]; order[i] = j;
            if (list[i].what >= 0 && list[i].what < WHATS) { put(list[i], j); mark(j); }
            break;
        }
    }
    many = n;
    for (int i = 0; i < KEYS; ++i) if (touched[i]) leans(i);
}

void Strings::solve(Part& p) {
    const int n = p.n;
    double d0[MOST_PORTS], F[MOST_PORTS] = {};
    const double up = h * h / (2 * p.kg), over = h * h / (2 * p.turn);
    // where the body would be with nothing under it, and the strings with nothing on them
    const double pull = p.both ? -p.ground * p.v : -p.kg * G - p.spring * p.y - p.drag * p.v;
    const double upG = p.both ? up / (1 + p.ground * h / p.kg) : up;
    const double yb = p.y + p.v * h + pull * upG, ab = p.a + p.va * h;
    float y[MOST_PORTS];
    for (int j = 0; j < n; ++j) {
        const Port& a = ports[p.first + j];
        const String& q = k[a.key];
        y[j] = q.on ? place(q, a.s, a.phi) : 0.f;
        d0[j] = y[j] - (yb + ab * a.arm);
    }
    if (p.both) {
        const double D = p.k / 2, R = p.r / h;
        double b[MOST_PORTS];
        for (int j = 0; j < n; ++j) { const double was = ports[p.first + j].was; b[j] = -D * (d0[j] + was) - R * (d0[j] - was); }
        for (int j = 0; j < n; ++j) for (int i = 0; i < n; ++i) F[j] += p.g[j][i] * b[i];
    } else {
        for (int j = 0; j < n; ++j) F[j] = ports[p.first + j].F;
        for (int it = 0; it < 3; ++it) for (int j = 0; j < n; ++j) {
            const Port& a = ports[p.first + j];
            const double own = a.chi + up + over * a.arm * a.arm, was = a.was;
            double free = d0[j];
            for (int i = 0; i < n; ++i) if (i != j) free += (up + over * a.arm * ports[p.first + i].arm) * F[i];
            // how far in it would be, c, from the force -F: c = free - own f, f = K (c+^2 - was+^2) / 2 (c - was)
            const double K = p.k * (free < was ? p.back * p.back : 1);
            double f;
            if (was > 0) {
                f = K * (free + was) / (2 + own * K);
                if (free - own * f < 0) { // it leaves within the step: (free - c)(was - c) = own K was^2 / 2
                    const double b = free + was, e = free * was - own * K * was * was / 2;
                    const double c = 0.5 * (b - std::sqrt(std::max(0.0, b * b - 4 * e)));
                    f = c < was ? K * was * was / (2 * (was - c)) : 0;
                }
            } else if (free > 0) { // it lands: f (c - was) = K c^2 / 2
                const double A = 1 + own * K / 2, b = free + was, e = free * was;
                const double c = (b + std::sqrt(std::max(0.0, b * b - 4 * A * e))) / (2 * A);
                f = c > 0 ? K * c * c / (2 * (c - was) + 1e-30) : 0;
            } else f = 0;
            F[j] = -std::max(0.0, f);
        }
    }
    double sum = 0, twist = 0;
    for (int j = 0; j < n; ++j) {
        Port& a = ports[p.first + j];
        String& q = k[a.key];
        sum -= F[j]; twist -= F[j] * a.arm; a.F = float(F[j]);
        if (q.on && F[j] != 0) {
            press(q, a.s, a.phi, a.F);
            q.f += a.F * a.rest;
        }
    }
    const double ny = yb + sum * upG, na = ab + twist * over;
    p.v = p.both ? (p.v + sum * h / p.kg) / (1 + p.ground * h / p.kg) : p.v + (sum + pull) * h / p.kg;
    p.va += twist * h / p.turn;
    p.y = ny; p.a = na;
    if (p.what == SCREW) { // its nut goes to and fro on the thread
        p.nut += p.nutV * h;
        const double off = p.nut - p.y, in = std::fabs(off) - GAP;
        if (in > 0) {
            const double to = off > 0 ? 1 : -1, rel = (p.nutV - p.v) * to;
            if (rel > 0) { const double J = 1.62 * rel / (1 / NUT + 1 / p.kg); p.nutV -= to * J / NUT; p.v += to * J / p.kg; }
            p.nut = p.y + to * GAP;
        }
    }
    for (int j = 0; j < n; ++j) {
        Port& a = ports[p.first + j];
        a.y = y[j] + a.chi * a.F;
        a.was = float(a.y - (p.y + p.a * a.arm));
    }
}

// ---------------------------------------------------------------------------------------------------- the hand
void Strings::pluck(int key, float at, float how) {
    if (key < LOW || key >= LOW + KEYS || mem.empty()) return;
    String& q = k[key - LOW];
    const piano::Key& d = q.o.key;
    at = std::clamp(at, 0.02f, 0.98f); how = std::clamp(how, 0.f, 1.f);
    for (int s = 0; s < q.S; ++s) {
        int i = pull = (pull + 1) % PLUCKS;
        for (int j = 0; j < PLUCKS && pl[i].key >= 0; ++j) if (pl[j].key < 0 || pl[j].t > pl[i].t) i = j; // (with none free, the string that was pulled first is let go)
        Pluck& a = pl[i];
        a = Pluck {};
        a.key = key - LOW; a.s = s; a.wait = int(s * 0.004 * sr);
        a.rise = int(0.006 * sr); a.fall = std::max(2, int((0.45 - 0.3 * how) * 1e-3 * sr));
        a.force = float((0.12 + 0.8 * how * how) * 1e-3 * std::min(1.0, d.L / 0.62) * d.T / (at * (1 - at) * d.L));
        shape(q, at, 1.5e-3f, plPhi + i * MOST_PARTIALS, a.chi, a.rest);
    }
    wake(q); q.act = q.P;
    if (!q.held) q.after = int(5 * sr); // (who plucks a string holds its key down without a sound, or the felt would stop it at once)
}
void Strings::finger(int which, int key, float at, float press_) {
    if (which < 0 || which >= FINGERS || mem.empty()) return;
    Finger& f = fin[which];
    const bool off = !(press_ > 0) || key < LOW || key >= LOW + KEYS;
    if (off || f.key != key - LOW) {
        if (f.part >= 0) { part[f.part].n = 0; const int was = f.key; f.part = -1; f.key = -1; leans(was); }
        if (off) { f.want = 0; return; }
        f.at = f.to = std::clamp(at, 0.02f, 0.98f); f.v = 0;
    }
    f.to = std::clamp(at, 0.02f, 0.98f); f.want = std::clamp(press_, 0.f, 1.f);
    if (f.part < 0) {
        Part* p = spare();
        if (!p) return;
        const Made& made = MADE[FINGER];
        p->object = -2 - which; p->what = FINGER; p->both = true; p->x = f.at;
        p->kg = made.kg; p->turn = made.turn; p->k = made.k * (0.15 + 3 * f.want); p->r = made.r * (0.15 + 1.2 * f.want); p->ground = made.ground * (0.3 + f.want);
        f.key = key - LOW; f.part = int(p - part);
        for (int s = 0; s < k[f.key].S; ++s) port(*p, f.key, s, f.at, float(made.wide), float((s - (k[f.key].S - 1) * 0.5) * APART[f.key >= 41 - LOW]));
        ready(*p); leans(f.key);
        for (int j = 0; j < p->n; ++j) { Port& a = ports[p->first + j]; a.y = place(k[f.key], a.s, a.phi); a.was = 0; } // (it comes down where the string is)
        if (p->n) { double y = 0; for (int j = 0; j < p->n; ++j) y += double(ports[p->first + j].y) / p->n; p->y = y; for (int j = 0; j < p->n; ++j) ports[p->first + j].was = float(ports[p->first + j].y - y); }
    }
}

// ---------------------------------------------------------------------------------------------------- the keys and the pedal
void Strings::keys(const uint32_t* down, float ped, bool keeps) {
    pedal = std::clamp(ped, 0.f, 1.f);
    for (int i = 0; i < 4; ++i) held[i] = down[i];
    if (keeps != keeping) for (int i = 0; i < KEYS; ++i) k[i].caught = keeps && !k[i].open && (k[i].damp < 0.5f || (held[(LOW + i) >> 5] >> ((LOW + i) & 31) & 1));
    keeping = keeps;
}
float Strings::lifted(int key) const { return key < LOW || key >= LOW + KEYS ? 0.f : 1 - k[key - LOW].damp; }
float Strings::level(int key) const { return key < LOW || key >= LOW + KEYS || !k[key - LOW].on ? 0.f : k[key - LOW].see; }
float Strings::height(int object) const {
    if (object < 0 || object >= many) return 0;
    float most = 0;
    for (const Part& p : part) if (p.n && p.object == order[object]) most = std::max(most, float(std::fabs(p.y) * 100));
    return most;
}

void Strings::control() {
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        const int note = LOW + i;
        if (q.stays > 0) q.stays -= 16;
        const bool now = (held[note >> 5] >> (note & 31) & 1) || q.stays > 0;
        if (q.held && !now) { // let go: the key comes back up, and the felt lands
            q.after = int(q.o.key.damperMs * 1e-3 * sr);
            ring = std::max(ring, 0.3);
            const bool lands = !q.open && !q.caught && pedal < 0.5f; // (or only the key comes back)
            const float t = q.ref * float(q.o.gain * 12 * 0.6) * (lands ? 1.f : 0.3f);
            for (int j = 0; j < CASE; ++j) cIn[j] += t * float(q.o.release[j]);
        }
        q.held = now;
        if (q.after > 0) q.after -= 16;
        const float to = q.held || q.caught || q.open || q.after > 0 ? 0.f : 1 - pedal;
        if (q.damp != to) {
            const float most = to < q.damp ? 1.f : float(16 / (0.03 * sr)); // (up at once, down as felt settles)
            q.damp += std::clamp(to - q.damp, -most, most);
            turns(q);
        }
        if (!q.on) { if (q.damp < 0.5f && heard > (q.open ? 0.006f : 0.02f)) { wake(q); q.act = q.hears; } continue; }
    }
    // a finger that moves along: its shape there, a little at a time
    for (Finger& f : fin) if (f.part >= 0) {
        const float was = f.at;
        f.at += (f.to - f.at) * float(1 - s88m::exp(-16 / (0.012 * sr)));
        if (std::fabs(f.at - was) > 2e-5f) {
            Part& p = part[f.part];
            String& q = k[f.key];
            for (int j = 0; j < p.n; ++j) {
                Port& a = ports[p.first + j];
                shape(q, f.at, float(MADE[FINGER].wide), a.phi, a.chi, a.rest);
                for (int n = 0; n < q.P; ++n) a.chi += a.phi[n] * a.phi[n] * q.gr[n];
                const float y = place(q, a.s, a.phi);
                a.was += y - a.y; a.y = y; // (the string under it is another piece of string)
            }
            firm(p);
        }
        f.v = float((f.at - was) * k[f.key].o.key.L / (16 * h));
    }
    if (++tick % 16) return;
    // what has died away is let alone
    const int were = awake;
    awake = 0;
    bool under[KEYS] = {}; // (what is in the air over a string comes down on it, and is heard)
    for (const Part& p : part) if (p.n && p.moves && !p.both) {
        bool aloft = true;
        for (int j = 0; j < p.n; ++j) aloft = aloft && ports[p.first + j].was < -3e-5;
        if (aloft) for (int j = 0; j < p.n; ++j) under[ports[p.first + j].key] = true;
    }
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        if (!q.on) continue;
        float sum = 0, low = 0, top = 0;
        const int from = std::max(q.hears, q.act - 8);
        bool fine = true;
        for (int g = 0; g < GROUPS; ++g) {
            if (g < STRINGS && g >= q.S) continue;
            for (int n = 0; n < q.act; ++n) {
                if (std::fabs(q.zr[g][n]) < 1e-20f) q.zr[g][n] = 0;
                if (std::fabs(q.zi[g][n]) < 1e-20f) q.zi[g][n] = 0;
                const float a = std::fabs(q.zr[g][n]) + std::fabs(q.zi[g][n]), f = a * std::fabs(q.w[n]);
                sum += f; if (n < 5) low += a; if (n >= from) top += f;
            }
        }
        fine = std::isfinite(sum) && sum < 1e6f;
        q.see = std::min(1.f, low / float(q.S) / SWING);
        bool busy = under[i];
        for (const Hammer& a : ham) busy = busy || a.key == i;
        for (const Pluck& a : pl) busy = busy || a.key == i;
        if (fine && !busy && q.act > q.hears && q.ports == 0 && top < 1.5e-5f) {
            for (int g = 0; g < GROUPS; ++g) { std::fill_n(q.zr[g] + q.act - 8, 8, 0.f); std::fill_n(q.zi[g] + q.act - 8, 8, 0.f); }
            q.act -= 8;
        }
        if (!fine || (!busy && sum < 1.5e-3f && !(q.damp < 0.5f && heard > (q.open ? 0.006f : 0.02f)))) {
            for (int g = 0; g < GROUPS; ++g) { std::fill_n(q.zr[g], q.P, 0.f); std::fill_n(q.zi[g], q.P, 0.f); }
            q.on = false; q.f = q.see = 0; q.hx1 = q.hx2 = q.hy1 = q.hy2 = q.px1 = q.px2 = q.py1 = q.py2 = 0; q.act = q.P;
            continue;
        }
        ++awake;
    }
    if (!awake && were) ring = std::max(ring, 0.3); // (the board and the air run out after the last string)
    if (!awake) ring -= 256 * h;
}

void Strings::shake(float how) {
    if (mem.empty()) return;
    how = std::min(how, 1.f);
    for (int j = 0; j < CASE; ++j) cIn[j] += how * 0.4f * float(k[60 - LOW].o.release[j]);
    ring = std::max(ring, 0.5);
    for (Part& p : part) if (p.n && !p.both) {
        for (int j = 0; j < p.n; ++j) wake(k[ports[p.first + j].key]);
        if (!p.moves) { p.moves = true; settle(p); }
        p.v += how * 0.35; p.va += how * 6 * (p.object & 1 ? 1 : -1);
    }
}

void Strings::thump(float push, bool iron) {
    if (mem.empty() || !(push > 0)) return;
    push = float(36 * s88m::pow(std::min(push, 12.f) / 9., 0.7)); // (a kilogram and a half at six metres a second on the board is as loud as a hard chord; what is light is short and heard more than its weight)
    const auto& mid = k[60 - LOW].o;
    if (!iron) gX += float(push * 900 * mid.board * mid.gain) * float(sr / 48000);
    for (int j = 0; j < CASE; ++j) cIn[j] += push * (iron ? 0.6f : 4.f) * float(mid.release[j]);
    // (over a millisecond, or a quarter of that from iron: which partials of the strings it wakes)
    pushFall = float(s88m::exp(-1 / ((iron ? 0.00025 : 0.001) * sr)));
    pushed += push * (iron ? 4 : 5);
    heard = std::max(heard, 0.1f);
    ring = std::max(ring, 1.5);
}

void Strings::play(float* L, float* R, int n, const float* in) {
    if (mem.empty()) return;
    int from = 0, till = 0; // (how far they have been turned ahead)
    Low low[KEYS];
    for (int t = 0; t < n; ++t) {
        if (sub == 0) control();
        if (t == till) { till = std::min(n, t + 16 - sub); from = t; ahead(till - t); gather(low); }
        if (++sub >= 16) sub = 0;
        float led = in ? in[t] * 9 : 0;
        if (pushed != 0) { led += pushed; pushed *= pushFall; if (std::fabs(pushed) < 1e-3f) pushed = 0; }
        if (quiet() && std::fabs(led) < 0.02f) { all = heard = 0; continue; }
        // everything turns
        for (Low* l = low; l < low + lows; ++l) { const float x = all + led - l->q->f; strings(l->q->S, [&](auto S) { lowOn<S()>(*l, x, t - from); }); }
        if (t + 1 == till) scatter(low);
        for (String& q : k) if (q.on && q.way != FREE) {
            const float x = all + led - q.f; // (the bridge, as the others move it)
            rotate(q, t - from);
            if (q.damp < 0.99f) for (int s = 0; s < q.S; ++s) for (int j = 0; j < q.hears; ++j) q.zr[s][j] += q.far[j] * x;
        }
        // everything touches
        for (Hammer& a : ham) if (a.key >= 0) meet(a);
        for (int i = 0; i < PLUCKS; ++i) if (pl[i].key >= 0) {
            Pluck& a = pl[i];
            if (a.wait > 0) { --a.wait; continue; }
            String& q = k[a.key];
            const int t1 = a.t - a.rise;
            const float u = t1 < 0 ? float(a.t) / float(a.rise) : 1 - float(t1) / float(a.fall);
            if (u <= 0 && t1 >= 0) { a.key = -1; continue; }
            const float f = a.force * (t1 < 0 ? u * u * (3 - 2 * u) : u);
            press(q, a.s, plPhi + i * MOST_PARTIALS, f);
            for (int j = 0; j < q.act; ++j) { const float g = f * plPhi[i * MOST_PARTIALS + j] * 0.6f; q.zr[3][j] += g * q.gr[j]; q.zi[3][j] += g * q.gi[j]; }
            q.f += f * a.rest;
            ++a.t;
        }
        for (Part& p : part) if (p.n) {
            bool on = false;
            for (int j = 0; j < p.n; ++j) on = on || k[ports[p.first + j].key].on;
            if (on) { p.moves = true; solve(p); }
            else if (p.moves) { p.moves = false; settle(p); }
        }
        // the bridge, the board and the air
        float l = 0, r = 0, body = 0;
        all = 0;
        for (String& q : k) if (q.on) {
            all += q.f;
            const float f2 = q.f * q.f;
            const float ph = q.phB * (f2 - 2 * q.px1 + q.px2) + q.phA1 * q.py1 + q.phA2 * q.py2;
            q.px2 = q.px1; q.px1 = f2; q.py2 = q.py1; q.py1 = snap(ph);
            const float x = q.f + ph * q.phantom;
            const float hp = q.hpB * (x - 2 * q.hx1 + q.hx2) + q.hpA1 * q.hy1 + q.hpA2 * q.hy2;
            q.hx2 = q.hx1; q.hx1 = x; q.hy2 = q.hy1; q.hy1 = snap(hp);
            float o = hp * float(q.o.gain);
            if (q.bloomNow > 1e-5f) { o *= 1 - q.bloomNow; q.bloomNow *= q.bloomFall; }
            l += o * q.panL; r += o * q.panR; body += o * float(q.o.body) * 0.5f;
        }
        float more = 0;
        for (int j = 0; j < BODY; ++j) {
            const float y = bG[j] * (body - bX2) + bA1[j] * bY1[j] + bA2[j] * bY2[j];
            bY2[j] = bY1[j]; bY1[j] = snap(y); more += y;
        }
        bX2 = bX1; bX1 = body;
        for (int j = 0; j < CASE; ++j) {
            const float y = cG[j] * (cIn[j] - cX2[j]) + cA1[j] * cY1[j] + cA2[j] * cY2[j], z = cG[j] * (y - cY2[j]) + cA1[j] * cZ1[j] + cA2[j] * cZ2[j];
            cY2[j] = cY1[j]; cY1[j] = snap(y); cZ2[j] = cZ1[j]; cZ1[j] = snap(z); cX2[j] = cX1[j]; cX1[j] = cIn[j]; cIn[j] = 0;
            more += z;
        }
        for (int j = 0; j < BOARD; ++j) {
            const float y = gA1[j] * gY1[j] + gA2[j] * gY2[j] + gB[j] * gX;
            gY2[j] = gY1[j]; gY1[j] = snap(y); more += y;
        }
        gX = 0;
        heard = std::max(std::fabs(all) + std::fabs(led), heard * 0.9995f);
        float o[2] = { l + more, r + more };
        for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) {
            float& d = spread[c][j][spreadAt[c][j]];
            const float y = d - 0.6f * o[c];
            d = snap(o[c] + 0.6f * y);
            if (++spreadAt[c][j] >= spreadN[c][j]) spreadAt[c][j] = 0;
            o[c] = y;
        }
        L[t] += std::clamp(o[0], -4.f, 4.f); R[t] += std::clamp(o[1], -4.f, 4.f);
    }
}

} // namespace prepared
} // namespace s88
