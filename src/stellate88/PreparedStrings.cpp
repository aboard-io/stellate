#include "PreparedStrings.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstring>

namespace s88 {
namespace prepared {
namespace {
constexpr double PI = 3.14159265358979323846, G = 9.81;
constexpr double TOP = 12000;                  // Hz: the partials kept
constexpr float SWING = 1.2e-3f;               // m: a string at its widest, for the picture

// (a number that is none, from whoever asks, would stay in the board for good)
float real(float x, float or_) { return std::isfinite(x) ? x : or_; }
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
constexpr Made MADE[WHATS + 3] = {
    { 1, true, 9e-3, 1.1e-6, 1.6e5, 0.05, 1, 0, 0, 0, 1.2e-3, 0.02 },         // a bolt
    { 1, true, 4.5e-3, 0.5e-6, 1.1e5, 0.06, 1, 0, 0, 0, 1e-3, 0.02 },         // a screw, its nut loose
    { 1, true, 4e-3, 1.2e-6, 5e3, 0.22, 1, 0, 0, 0.12, 9e-3, 0.5 },            // an eraser
    { 5, true, 0.7e-3, 0.4e-6, 0.8e3, 0.12, 1, 0, 0, 0.35, 12e-3, 0.4 },       // felt, woven through
    { 1, false, 6e-3, 3.2e-7, 2e4, 0, 0.2, 25, 0.04, 0, 8e-3, 0.015 },       // a coin
    { 5, false, 0.16e-3, 1.2e-8, 7e3, 0, 0.5, 60, 0.03, 0, 6e-3, 0.02 },      // paper
    { 4, false, 1.1e-3, 1.2e-8, 3e4, 0, 0.35, 18, 0.012, 0, 4e-3, 0.008 },   // a chain
    { 1, false, 2.7e-3, 7e-7, 5e3, 0, 0.6, 0, 0.003, 0, 5e-3, 0 },           // a table tennis ball
    { 1, true, 2e-3, 4e-7, 1.5e3, 0.5, 1, 0, 0, 1.1, 8e-3, 0.8 },             // a finger
    { 1, false, 0.7e-3, 3e-8, 2.4e4, 0, 0.3, 9, 0.012, 0, 2e-3, 0.004 },      // the end of a snapped string
    { 1, false, 0.1, 1, 2.5e4, 0, 0.35, 0, 1.5, 0, 3e-2, 0.6 },                // what somebody threw there, as much of it as those strings carry
};
constexpr float RUSH_NOISE = 0.0055f, LAND_NOISE = 0.006f, RUSH_RUMBLE = 0.037f, LAND_RUMBLE = 0.012f, RUSH_STRINGS = 0.09f; // (set against a mf C4 as docs/PIANO.md 9.13 has them)
constexpr double GAP = 0.14e-3, NUT = 1.6e-3;  // how far a nut may go on its thread, and its mass
// how much of a damper's felt each keeps off the string, if that is where it lies
constexpr float PROP[LOAD + 1] = { 1, 0.95f, 1, 0.3f, 0.75f, 0.1f, 0.7f, 1, 0, 0.3f, 0 };
constexpr float HALF = 0.45f, CLEAR = 0.55f;   // how far down a key is as its damper stirs, and as it is off the string
constexpr double PRESS_S = 0.25, FOOT_S = 0.06; // a key that nobody is to hear goes down, and a foot
constexpr double BEDS_S = 0.5;                  // a felt that has come down lies close after so long, and begins to half way there (a recorded release shows nothing of it)
constexpr float FAINT = 1.1e-5f, STILL = 1.5e-3f; // a key is let alone under this, as it is heard, and never over that, as it is reckoned
constexpr float PLAY = 0.2f, FREE = 0.75f;     // how far down the pedal is as the dampers stir, and as they are clear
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
    for (int i = 0; i < KEYS; ++i) { k[i] = String {}; build(k[i], LOW + i); size += size_t(k[i].P) * (GROUPS * 6 + 13); }
    const piano::OpenBoard B = piano::openBoard();
    static constexpr double WIDER[2] = { 1, 1.17 };
    size_t air = 0;
    for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) air += size_t(spreadN[c][j] = std::max(1, int(B.spreadMs[j] * WIDER[c] * 1e-3 * sr)));
    mem.assign(size + air + size_t(PARTS * 2 + HAMMERS + KEYS) * MOST_PARTIALS, 0.f);
    float* m = mem.data();
    const auto take = [&](int n) { float* was = m; m += n; return was; };
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        const piano::Key& d = q.o.key;
        const int P = q.P, S = q.S;
        for (int g = 0; g < GROUPS; ++g) for (float** a : { &q.zr[g], &q.zi[g], &q.pr[g], &q.pi[g], &q.br[g], &q.bi[g] }) *a = take(P);
        for (float** a : { &q.er, &q.ei, &q.w, &q.gr, &q.gi, &q.sr1, &q.sr2, &q.si2, &q.off, &q.offSide, &q.dull, &q.keep, &q.hit }) *a = take(P);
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
        bed(q);
        turns(q);
    }
    contactShapes = take(PARTS * 2 * MOST_PARTIALS);
    hamPhi = take(HAMMERS * MOST_PARTIALS); plPhi = take(KEYS * MOST_PARTIALS);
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
    ruin.provision(*this);
    // (the pedal's works: docs/PIANO.md 9.13, as PianoField.h has them)
    rushFall = float(s88m::exp(-1 / (0.15 * sr))); landFall = float(s88m::exp(-1 / (0.12 * sr)));
    nA1 = float(1 - s88m::exp(-2 * PI * 500 / sr)); nA2 = float(1 - s88m::exp(-2 * PI * 40 / sr));
    { const double w = 2 * PI * 60 / sr, r = s88m::exp(-w / 3); tA1 = float(2 * r * s88m::cos(w)); tA2 = float(-r * r); tG = 1 - tA1 - tA2; }
    buzzHp = float(s88m::exp(-2 * PI * 400 / sr)); buzzFall = float(s88m::exp(-1 / (0.02 * sr)));
    reset();
    weigh();
    reset();
}

void Strings::weigh() {
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        strike(LOW + i, 80.f / 127);
        for (int t = 0; t < int(0.03 * sr) && std::any_of(ham, ham + HAMMERS, [](const Hammer& a) { return a.key >= 0; }); ++t) { rotate(q); for (Hammer& a : ham) if (a.key >= 0) meet(a); }
        q.mid = q.ref; q.blow = false;
    }
}
float Strings::swings(const String& q) const {
    double sum = 0;
    if (q.shared) {
        const Response& v = reply[&q - k];
        for (int n = 0; n < q.act; ++n) sum += std::fabs(v.w[n] * v.r[n]);
    } else for (int s = 0; s < q.S; ++s) for (int n = 0; n < q.act; ++n) sum += std::fabs(q.w[n] * q.zr[s][n]);
    return float(sum * 0.6);
}
void Strings::dampers(int key, float from, float to) {
    if (key < LOW || key >= LOW + KEYS) return;
    String& q = k[key - LOW];
    if (!std::isfinite(from + to) || from < 0 || to > 1 || from >= to) return;
    q.from = from; q.to = to;
    if (!mem.empty()) { bed(q); turns(q); }
}
// A wave goes past the felt twice in every period of the string, and each time some of it stays there: the more, the quicker the
// felt has to give, and the more that partial moves where the felt lies. The first partial loses what the damper was fitted to take
void Strings::bed(String& q) {
    const double wide = std::max(1e-3, double(q.to) - q.from);
    double first = 0;
    for (int n = 0; n < q.P; ++n) {
        const double i = n + 1, f = i * q.o.f0 * std::sqrt(1 + q.o.key.B * i * i);
        const double moves = 0.5 - (s88m::sin(2 * PI * i * q.to) - s88m::sin(2 * PI * i * q.from)) / (4 * PI * i * wide);
        const double takes = 2 * q.o.f0 * moves * f / (f + 600);
        if (!n) first = takes;
        q.dull[n] = q.open ? 0.f : float(1 - s88m::exp(-std::max(0.0, takes - first) * h));
    }
}
void Strings::props(int key) {
    String& q = k[key];
    q.prop = 0;
    for (const Part& p : part) if (p.n && p.x > q.from - 0.01f && p.x < q.to + 0.01f) for (int j = 0; j < p.n; ++j) if (ports[p.first + j].key == key) q.prop = std::max(q.prop, PROP[p.what]); // (a coin may lie on two keys)
}

void Strings::reset(const uint32_t* keep) {
    if (mem.empty()) return;
    ruin.reset();
    awake = tick = sub = next = nextPull = wakeAt = wakeWait = 0;
    outside = masking = 0;
    std::fill_n(near, KEYS, 0);
    for (String& q : k) {
        const int key = int(&q - k) + LOW;
        q.caught = false; q.release = 64; q.fade = 0;
        if (keep && (keep[key >> 5] >> (key & 31) & 1) && q.held) {
            awake += q.on; q.stays = 0;
            continue;
        }
        for (int g = 0; g < GROUPS; ++g) { std::fill_n(q.zr[g], q.P, 0.f); std::fill_n(q.zi[g], q.P, 0.f); }
        q.shared = q.sideways = false; q.retry = 0;
        q.on = q.held = q.caught = false; q.act = q.P; q.damp = q.open ? 0.f : 1.f; q.fall = q.depth = 0; q.lift = q.open ? 1.f : 0.f; q.under = 1; q.ref = q.mid; q.stays = 0; q.lies = LAIN; q.bloomNow = 0; q.f = q.see = 0;
        q.buzz = q.bEnv = q.b1x = q.b1y = q.b2x = q.b2y = 0;
        q.hx1 = q.hx2 = q.hy1 = q.hy2 = q.px1 = q.px2 = q.py1 = q.py2 = 0;
        turns(q);
    }
    for (Hammer& a : ham) a.key = -1;
    for (Pluck& a : pl) a.key = -1;
    for (Finger& f : fin) if (f.part >= 0) { part[f.part].what = 0; part[f.part].n = 0; } // (gone with its key's list below)
    for (Finger& f : fin) f = Finger {};
    for (String& q : k) q.ports = 0;
    for (Part& p : part) { settle(p); for (int j = 0; j < p.n; ++j) ++k[ports[p.first + j].key].ports; }
    pulls = 0;
    hush();
    pedal = pushed = shock = 0;
    std::memset(held, 0, sizeof held);
    ring = 0; keeping = false;
    rush = land = n1 = n2 = n3 = nR = tY1 = tY2 = brush = 0; seed = 1; pedalWas = -1;
}

void Strings::hush() {
    ruin.hush();
    for (auto* a : { cIn, cX1, cX2, cY1, cY2, cZ1, cZ2 }) std::fill_n(a, CASE, 0.f);
    for (auto* a : { bY1, bY2 }) std::fill_n(a, BODY, 0.f);
    for (auto* a : { gY1, gY2 }) std::fill_n(a, BOARD, 0.f);
    for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) std::fill_n(spread[c][j], spreadN[c][j], 0.f);
    bX1 = bX2 = gX = all = heard = 0;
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
    const int P = q.act, i = int(&q - k);
    // Light contact at half pedal brushes just the tips of the fibres.
    const float pressure = ruin.fractured ? 1.f : q.damp * (1 - .08f * (1 - q.damp) * std::min(1.f, 12 * q.damp));
    if (q.shared) {
        Response& v = reply[i];
        for (int n = 0; n < q.act; ++n) {
            const float a = 1 - pressure * q.off[n];
            v.c[n] = v.freeR[n] * a;
            v.d[n] = v.freeI[n] * a;
            v.drive[n] = q.damp < .99f ? q.far[n] : 0;
        }
        return;
    }
    const float lain = std::max(0.f, 2 * float(q.lies) / LAIN - 1);
    for (int g = 0; g < GROUPS; ++g) {
        if (g < STRINGS && ruin.flies(i, g)) continue; // (its end is in the air: it turns as PreparedRuin.inl says)
        if (g < STRINGS ? ruin.gone(i, g) : ruin.none(i)) { std::fill_n(q.pr[g], P, 0.f); std::fill_n(q.pi[g], P, 0.f); continue; }
        const float* off = g < STRINGS ? q.off : q.offSide;
        for (int n = 0; n < P; ++n) {
            const float a = (1 - pressure * off[n]) * (1 - q.damp * lain * q.dull[n]) * (g < STRINGS ? 1.f : q.keep[n]);
            q.pr[g][n] = q.br[g][n] * a; q.pi[g][n] = q.bi[g][n] * a;
        }
    }
}

// Ratios m/n with m,n <= 6, rounded to the nearest semitone.
// Refresh on a new blow and while the played string is sounding.
void Strings::listenTo(int key) {
    for (int d : { 3, 4, 5, 7, 9, 12, 16, 19, 24, 28, 31 }) {
        if (key >= d) near[key - d] = 32;
        if (key + d < KEYS) near[key + d] = 32;
    }
}

bool Strings::admitted(int i) const {
    // Keep the scale open during a landing jolt or bridge shockwave (when not crowded).
    if (!crowded && (ruin.loud() || pushed > 0.001f || shock > 0.001f)) return true;
    // Spread the load across the scale, offsetting successive octaves.
    return i * 7 % 37 < listen;
}

bool Strings::prepared(int i) const {
    if (!k[i].ports) return false;
    for (const Part& p : part) if (p.n && p.what != WIRE && p.what != LOAD)
        for (int j = 0; j < p.n; ++j) if (ports[p.first + j].key == i) return true;
    return false;
}

void Strings::wake(String& q, int limit) {
    q.retry = 0;
    const int want = limit > 0 ? std::min(limit, q.P) : q.P;
    const bool wasShared = q.shared;
    if (wasShared) {
        const Response& v = reply[&q - k];
        for (int j = 0; j < q.S; ++j) {
            std::copy_n(v.r, q.act, q.zr[j]);
            std::copy_n(v.i, q.act, q.zi[j]);
        }
        q.shared = false;
    }
    q.fade = 0;
    q.answer = 1;
    if (q.on && q.act >= want) { if (wasShared) turns(q); return; } // (what it shared turned by another table)
    if (!q.on) { q.on = true; ++awake; }
    q.act = want;
    turns(q); // a sleeping string followed its damper without rebuilding its partials
}

// Four partials at a time
typedef float Four __attribute__((vector_size(16)));
inline Four at4(const float* p) { Four v; std::memcpy(&v, p, 16); return v; }
inline void to4(float* p, Four v) { std::memcpy(p, &v, 16); }
inline Four snap4(Four v) { return ((v > -1e-20f) & (v < 1e-20f)) ? Four{} : v; }
inline float sum4(Four v) { return (v[0] + v[1]) + (v[2] + v[3]); }

// a sample goes by: every partial turns, and the bridge takes from the strings what they have in common
template <int S> float Strings::turnAll(String& q, float drive, int hears) {
    Four acc = {};
    const int N = q.act;
    for (int n = 0; n < N; n += 4) {
        Four r[S], i[S], sr_ = {}, si = {};
        for (int s = 0; s < S; ++s) {
            const Four a = at4(q.zr[s] + n), b = at4(q.zi[s] + n), c = at4(q.pr[s] + n), d = at4(q.pi[s] + n);
            r[s] = a * c - b * d; i[s] = a * d + b * c; sr_ += r[s]; si += i[s];
        }
        const Four er = at4(q.er + n), ei = at4(q.ei + n), dr = sr_ * er - si * ei, di = sr_ * ei + si * er;
        // The bridge acts on the next sample. Apply it while the
        // unison is in registers, keeping this sample's force unchanged.
        if (n < hears) {
            const Four push = at4(q.far + n) * drive;
            for (int s = 0; s < S; ++s) to4(q.zr[s] + n, (r[s] - dr) + push);
        } else {
            for (int s = 0; s < S; ++s) to4(q.zr[s] + n, r[s] - dr);
        }
        for (int s = 0; s < S; ++s) to4(q.zi[s] + n, i[s] - di);
        Four o = sr_ - dr * float(S);
        // Bridge recoil drives only the vertical modes. The sideways
        // pair stays at zero until a hammer or pluck excites it.
        if (q.sideways) for (int g = STRINGS; g < GROUPS; ++g) {
            const Four a = at4(q.zr[g] + n), b = at4(q.zi[g] + n), c = at4(q.pr[g] + n), d = at4(q.pi[g] + n), u = a * c - b * d;
            to4(q.zr[g] + n, u); to4(q.zi[g] + n, a * d + b * c); o += u;
        }
        acc += at4(q.w + n) * o;
    }
    return sum4(acc);
}
void Strings::rotate(String& q) { q.f = q.S > 2 ? turnAll<3>(q) : q.S > 1 ? turnAll<2>(q) : turnAll<1>(q); }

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
    if (!(vel > 0) || !std::isfinite(vel) || !std::isfinite(stays)) return; // zero: the held key alone
    // A second note-on cannot relaunch a hammer still compressing its felt.
    if (stays == 0 && q.on) for (const Hammer& a : ham)
        if (!a.own && a.key == key - LOW && a.age == a.last) return;
    vel = std::min(vel, 1.f);
    q.release = 64; q.fade = 0;
    wake(q); q.act = q.P;
    listenTo(key - LOW);
    q.held = true; q.blow = !q.blow; q.depth = 1; q.fall = 0; q.stays = int(std::clamp(stays, 0.f, 60.f) * sr);
    if (q.damp > 0) { q.damp = 0; q.lies = 0; turns(q); }
    if (ruin.mute(*this, key - LOW, vel)) return;
    Hammer* a = nullptr;
    for (Hammer& e : ham) if (e.key == key - LOW && !e.own) a = &e;
    if (!a) a = &freeHammer();
    *a = Hammer {};
    a->key = key - LOW; a->phi = q.hit; a->at = float(d.x0);
    a->kg = d.Mh; a->p = d.p + (felt - 0.5) * 0.6; a->mu = d.mu;
    a->K = d.K * s88m::pow(1e-3, d.p) * s88m::pow(10.0, (felt - 0.5) * 1.2) / s88m::pow(1e-3, a->p);
    if (cover.power > 0) { a->K *= cover.hard * s88m::pow(1e-3, a->p - cover.power); a->p = cover.power; a->mu *= cover.keeps; } // (so many times the force at a dent of a millimetre)
    // Speed at contact, after let-off. Continue below the fitted pp mark without
    // the 0.1 m/s floor of the concert patch. The hammer starts next to the string.
    const double v = vel * 127.;
    a->v = stays == 0 && v < 33 ? piano::touchSpeed(33. / 127, d.key, 50) * s88m::exp((v - 33) / 20)
                  : piano::touchSpeed(vel, d.key, 50);
    if (vel > 1) a->v *= s88m::pow(vel, 1.6f);
    double y = 0;
    // (the action moved over to the right: the hammer leaves the left one of three strings, nearly leaves that of two, and what felt meets the others is softer)
    double all_ = 0;
    for (int s = 0; s < q.S; ++s) all_ += a->hit[s] = q.o.hit[s] * (s || q.S < 2 ? 1 : q.S < 3 ? 1 - 0.85 * shift : 1 - shift);
    for (int s = 0; s < q.S; ++s) a->hit[s] /= all_;
    a->K *= 1 - 0.4 * shift; a->mu += 0.05 * shift;
    ruin.meets(key - LOW, a->hit, q.S, a->K, a->mu, a->kg);
    for (int s = 0; s < q.S; ++s) y += a->hit[s] * place(q, s, q.hit);
    a->y = y; a->chi = q.chiHit / float(q.S); a->rest = q.restHit;
    // the board lets the note out over some ms. Where the string sounded already, there is less to hold back
    const float still = std::clamp(1 - level(key) * 6, 0.f, 1.f);
    q.bloomNow = std::max(q.bloomNow, q.bloom * still);
}

#include "PreparedResume.inl"

void Strings::press(int key, float seconds) { if (key >= LOW && key < LOW + KEYS && std::isfinite(seconds) && seconds > 0) k[key - LOW].stays = std::max(k[key - LOW].stays, int(std::min(seconds, 60.f) * sr)); }

Strings::Hammer& Strings::freeHammer() {
    for (Hammer& e : ham) if (e.key < 0) return e;
    next = (next + 1) % HAMMERS;
    int best = next;
    for (int j = 1; j < HAMMERS; ++j) { const int i = (next + j) % HAMMERS; if (std::fabs(ham[i].F) < std::fabs(ham[best].F)) best = i; }
    return ham[best];
}

void Strings::drop(int key, float at, float grams, float speed, float hard, float wide) {
    if (key < LOW || key >= LOW + KEYS || mem.empty() || !(grams > 0) || grams > 1e6f || !(speed > 0) || ruin.none(key - LOW) || !std::isfinite(at + grams + speed + hard + wide)) return;
    String& q = k[key - LOW];
    {
        Hammer& a = freeHammer();
        const int i = int(&a - ham);
        // A loaded board absorbs the short waves. Keep any note
        // already sounding and the modes of deliberate preparations.
        const bool buried = compact() && !q.held && !prepared(key - LOW) && (!q.on || q.act <= 8);
        wake(q, buried ? 8 : 0);
        a = Hammer {};
        a.own = true; a.key = key - LOW;
        float* phi = hamPhi + i * MOST_PARTIALS; float chi, rest;
        shape(q, std::clamp(at, 0.02f, 0.98f), std::clamp(wide, 5e-4f, 3e-2f), phi, chi, rest);
        for (int s = 0; s < q.S; ++s) a.hit[s] = 1. / q.S;
        // A heavy falling object cannot deflect a single string past the board/frame clearance;
        // effective hammer mass into the transverse wave saturates gently while excess impulse goes into the bridge.
        const float effGrams = grams <= 11.f ? grams : 11.f * s88m::pow(grams / 11.f, 0.20f);
        a.phi = phi; a.at = at; a.kg = effGrams * 1e-3; a.K = 3e5 * s88m::pow(10.0, 5. * std::clamp(hard, 0.f, 0.7f)); a.p = 1.5; a.mu = 0.15; a.v = -std::min(speed, 8.f); a.chi = chi / float(q.S); a.rest = rest;
        if (double K = 0, mu = 0, kg = 0; true) ruin.meets(key - LOW, a.hit, q.S, K, mu, kg); // (only on the strings that are there)
        double y = 0;
        for (int s = 0; s < q.S; ++s) y += place(q, s, phi) / float(q.S);
        a.y = y;
        // (a string that is thrown down leaves the felt that lay on it: that comes back in its own time)
        if (const float throws = std::clamp((grams * speed * 1e-3f - 0.02f) * 6, 0.f, 1.f); throws > 0 && 1 - throws < q.damp) { q.damp = 1 - throws; q.fall = 0; turns(q); }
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
    // The point, mass and unisons stay fixed throughout this
    // contact. Recompute compliance only if more modes wake.
    if (a.modes != q.act) {
        a.modes = q.act;
        double chi = 0, many2 = 0;
        for (int n = 0; n < q.act; ++n) chi += double(a.phi[n]) * a.phi[n] * q.gr[n];
        for (int s = 0; s < S; ++s) many2 += a.hit[s] * a.hit[s];
        a.give = chi * many2 + a.chi + h * h / (2 * a.kg);
    }
    const double yh = a.y + a.v * h, give = a.give, c0 = dir * (yh - y);
    double F = 0;
    if (c0 > 0 || a.c > 0) {
        const double was = std::max(a.c, 0.0);
        F = a.F;
        for (int it = 0; it < 6; ++it) { // (Newton: the force that leaves just this much felt pressed)
            const double c = std::max(c0 - give * F, 0.0), mid = 0.5 * (c + was), hy = std::max(0.0, 1 + a.mu * (c - was) / h);
            if (mid <= 0) { F *= 0.5; if (c0 <= 0) { F = 0; break; } continue; }
            const double pw = a.K * (a.p == 1.5 ? std::sqrt(mid) : s88m::pow(mid, a.p - 1)), f = pw * mid * hy, slope = pw * a.p * 0.5 * hy + pw * mid * a.mu / h;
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
        q.sideways = true;
        const float f = float(dir * F);
        for (int n = 0; n < q.act; ++n) {
            const float g = f * a.phi[n], r = g * q.gr[n], i = g * q.gi[n];
            q.zr[3][n] += r * q.sr1[n]; q.zi[3][n] += i * q.sr1[n];
            q.zr[4][n] += r * q.sr2[n] - i * q.si2[n]; q.zi[4][n] += r * q.si2[n] + i * q.sr2[n];
        }
        q.f += f * float(a.rest) * (a.own ? 0.35f : 1.f);
        const double share = F / q.o.forceRef, kin = F * 0.075 * (a.own ? 0.12 : s88m::pow(share, q.o.knockPow)) * q.o.gain;
        for (int j = 0; j < CASE; ++j) cIn[j] += float(kin * q.o.knock[j]);
        gX += float(F * (a.own ? 1 : s88m::pow(share, q.o.boardPow)) * q.o.board * (a.own ? 0.12 : 1) * q.o.gain);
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
    // All unisons under a contact share a shape. A wide felt has
    // two edges, a coin can straddle two keys. Neither needs six copies.
    const int second = p.n && (ports[p.first].key != key || p.at != at);
    if (!p.n) p.at = at;
    if (k[key].shared) wake(k[key]);
    Port& a = ports[p.first + p.n++];
    a.phi = contactShapes + (2 * (p.first / MOST_PORTS) + second) * MOST_PARTIALS;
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
    // The arms and masses stay fixed between changes of contact.
    // Reuse the compliance matrix on every pass of the force solver.
    if (!p.both) {
        const double up = h * h / (2 * p.kg), over = h * h / (2 * p.turn);
        for (int j = 0; j < p.n; ++j) {
            const Port& a = ports[p.first + j];
            for (int i = 0; i < p.n; ++i)
                p.g[j][i] = (i == j ? a.chi + up : up) + over * a.arm * ports[p.first + i].arm;
        }
        return;
    }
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
    props(key);
    turns(q);
}
Strings::Part* Strings::spare() {
    for (int i = 0; i < PARTS; ++i) if (part[i].n == 0) { part[i] = Part {}; part[i].first = i * MOST_PORTS; return &part[i]; }
    return nullptr;
}

void Strings::put(const Laid& o, int object) {
    const Made& made = MADE[o.what];
    if (!std::isfinite(o.at + o.key)) return;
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
            const int adjacent = key + (side > 0 ? 1 : -1);
            if (std::fabs(side) > 0.18f && adjacent >= 0 && adjacent < KEYS) for (int s = 0; s < k[adjacent].S; ++s) port(*p, adjacent, s, at, w, (float(s) - float(k[adjacent].S - 1) / 2) * a + (side > 0 ? 1 - side : -1 - side) * 0.0135f);
        } else {
            const float along = o.what == CHAIN ? std::clamp(at + 0.035f * float(j) - 0.05f, 0.02f, 0.98f) : at; // (a chain lies aslant)
            p->x = along;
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

void Strings::loads(const Laid* list, const float* grams, int n) {
    if (mem.empty()) return;
    n = std::min(n, LOADS);
    bool there[LOADS] = {};
    for (Part& p : part) if (p.n && p.what == LOAD) {
        const int key = ports[p.first].key; bool stays = false;
        for (int i = 0; i < n && !stays; ++i) if (!there[i] && int(list[i].key) == key + LOW && list[i].at == p.x && double(grams[i]) * 1e-3 == p.kg) stays = there[i] = true;
        if (!stays) { p.n = 0; leans(key); }
    }
    for (int i = 0; i < n; ++i) if (const int key = int(list[i].key) - LOW; !there[i] && key >= 0 && key < KEYS) {
        Part* p = spare();
        if (!p) return;
        const Made& made = MADE[LOAD];
        p->object = -2 - FINGERS; p->what = LOAD; p->x = list[i].at;
        p->kg = grams[i] * 1e-3; p->turn = made.turn; p->k = made.k; p->back = made.back; p->drag = made.drag;
        for (int s = 0; s < k[key].S; ++s) port(*p, key, s, p->x, float(made.wide), 0);
        ready(*p); leans(key);
    }
}

template<int N> void Strings::solve(Part& p) {
    const int n = N ? N : p.n;
    double d0[MOST_PORTS], F[MOST_PORTS] = {};
    const double up = h * h / (2 * p.kg), over = h * h / (2 * p.turn);
    // where the body would be with nothing under it, and the strings with nothing on them
    const double pull = p.both ? -p.ground * p.v : -p.kg * G - p.load - p.spring * p.y - p.drag * p.v;
    const double upG = p.both ? up / (1 + p.ground * h / p.kg) : up;
    const double yb = p.y + p.v * h + pull * upG, ab = p.a + p.va * h;
    float y[MOST_PORTS];
    bool aloft = !p.both;
    for (int j = 0; j < n; ++j) {
        const Port& a = ports[p.first + j];
        const String& q = k[a.key];
        y[j] = q.on ? place(q, a.s, a.phi) : 0.f;
        d0[j] = y[j] - (yb + ab * a.arm);
        aloft &= d0[j] <= 0 && a.was <= 0 && a.F == 0;
    }
    if (p.both) {
        const double D = p.k / 2, R = p.r / h;
        double b[MOST_PORTS];
        for (int j = 0; j < n; ++j) { const double was = ports[p.first + j].was; b[j] = -D * (d0[j] + was) - R * (d0[j] - was); }
        for (int j = 0; j < n; ++j) for (int i = 0; i < n; ++i) F[j] += p.g[j][i] * b[i];
    } else if (!aloft) {
        // With clear air at both ends of the step and no initial
        // force, every pass would give zero at every contact.
        for (int j = 0; j < n; ++j) F[j] = ports[p.first + j].F;
        for (int it = 0; it < (n == 1 ? 1 : 3); ++it) for (int j = 0; j < n; ++j) {
            const Port& a = ports[p.first + j];
            const double own = p.g[j][j], was = a.was;
            double free = d0[j];
            for (int i = 0; i < n; ++i) if (i != j) free += p.g[j][i] * F[i];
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
    if (key < LOW || key >= LOW + KEYS || mem.empty() || !std::isfinite(at + how)) return;
    String& q = k[key - LOW];
    const piano::Key& d = q.o.key;
    at = std::clamp(at, 0.02f, 0.98f); how = std::clamp(how, 0.f, 1.f);
    // A sweep can touch every key. Keep a circular pool of whole gestures,
    // sharing the shape across a unison and retiring the oldest group on overflow.
    const int group = nextPull;
    nextPull = (nextPull + 1) % KEYS;
    float chi, rest;
    shape(q, at, 1.5e-3f, plPhi + group * MOST_PARTIALS, chi, rest);
    for (int s = 0; s < STRINGS; ++s) {
        const int i = group * STRINGS + s;
        if (s >= q.S || ruin.gone(key - LOW, s)) { pl[i].key = -1; continue; }
        pulls = std::max(pulls, i + 1);
        Pluck& a = pl[i];
        a = Pluck {};
        a.key = key - LOW; a.s = s; a.wait = int(s * 0.004 * sr);
        a.rise = int(0.006 * sr); a.fall = std::max(2, int((0.45 - 0.3 * how) * 1e-3 * sr));
        a.force = float((0.12 + 0.8 * how * how) * 1e-3 * std::min(1.0, d.L / 0.62) * d.T / (at * (1 - at) * d.L));
        a.chi = chi; a.rest = rest;
    }
    wake(q); q.act = q.P;
}
void Strings::finger(int which, int key, float at, float press_) {
    if (which < 0 || which >= FINGERS || mem.empty()) return;
    Finger& f = fin[which];
    const bool off = !(press_ > 0) || !std::isfinite(at + press_) || key < LOW || key >= LOW + KEYS;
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
        if (p->n) { double y = 0; for (int j = 0; j < p->n; ++j) y += ports[p->first + j].y / float(p->n); p->y = y; for (int j = 0; j < p->n; ++j) ports[p->first + j].was = float(ports[p->first + j].y - y); }
    }
}

// ---------------------------------------------------------------------------------------------------- the keys and the pedal
void Strings::keyUp(int key, int speed) {
    if (key >= LOW && key < LOW + KEYS) k[key - LOW].release = std::clamp(speed, 0, 127);
}
void Strings::keys(const uint32_t* down, float ped, bool keeps) {
    pedal = std::clamp(real(ped, 0), 0.f, 1.f);
    for (int i = 0; i < 4; ++i) held[i] = down[i];
    // (its rod goes under the tabs of the dampers that stand high enough by now, and under no other)
    if (keeps != keeping) for (int i = 0; i < KEYS; ++i) k[i].caught = keeps && !k[i].open && (k[i].depth - HALF) / (1 - HALF) > 0.4f; // (a key struck this moment has not lifted it yet, as it is reckoned here)
    keeping = keeps;
}
float Strings::lifted(int key) const { return key < LOW || key >= LOW + KEYS ? 0.f : ruin.lifted(key - LOW) ? 1.f : k[key - LOW].lift; }
float Strings::level(int key) const { return key < LOW || key >= LOW + KEYS || !k[key - LOW].on ? 0.f : k[key - LOW].see; }
float Strings::height(int object) const {
    if (object < 0 || object >= many) return 0;
    float most = 0;
    for (const Part& p : part) if (p.n && p.object == order[object]) most = std::max(most, float(std::fabs(p.y) * 100));
    return most;
}

void Strings::control() {
    ruin.control(*this);
    // A blow or an incoming sound has no known pitch. Each note
    // otherwise excites just the courses with a close partial.
    const bool broad = outside > 0.006f || pushed > 0.001f || shock > 0.001f || std::fabs(brush) > .006f ||
        ruin.loud() || !awake;
    outside = 0;
    if (pedal != pedalWas) {
        if (pedalWas >= 0) { // (what its works say goes with how fast it moves, where it moves the dampers)
            const float by = std::clamp(pedal, PLAY, FREE) - std::clamp(pedalWas, PLAY, FREE), fast = std::min(1.f, std::fabs(by) * float(FOOT_S * sr / 16));
            float& to = by > 0 ? rush : land;
            if (by != 0) { to = std::max(to, fast * fast); ring = std::max(ring, 0.6); }
        }
        pedalWas = pedal;
        // (a heavy string gets through a felt that only brushes it, and a light one is stopped)
        const float off = std::clamp((pedal - PLAY) / (FREE - PLAY), 0.f, 1.f);
        for (int i = 0; i < KEYS; ++i) k[i].under = off >= 1 ? 0.f : off <= 0 ? 1.f : s88m::pow(1 - off, 2.5f + 2.5f * std::max(0.f, 1 - float(i) / 45.f));
    }
    const int beds = std::max(1, int(BEDS_S * sr / 16 / LAIN));
    const float risen = std::clamp((pedal - PLAY) / (1 - PLAY), 0.f, 1.f);
    if (wakeWait > 0) --wakeWait;
    int wakeBudget = compact() ? (wakeWait > 0 ? 0 : 1) : KEYS;
    const int scan0 = compact() ? wakeAt : 0;
    for (int step_ = 0; step_ < KEYS; ++step_) {
        const int i = (scan0 + step_) % KEYS;
        String& q = k[i];
        const int note = LOW + i;
        if (q.retry > 0 && (tick & 15) == 0)
            q.retry = q.retry < .006f ? 0 : q.retry * .92f;
        const bool timed = q.stays > 0;
        if (timed) q.stays -= 16;
        const bool now = (held[note >> 5] >> (note & 31) & 1) || q.stays > 0;
        if (q.held && !now) { // let go: the key comes back up, and the felt lands
            ring = std::max(ring, 0.3);
            const float contact = q.open || q.caught ? 0.f : q.under;
            const float speed = float(q.release) / 64;
            // Timed blows have no returning finger. Keep their own impact level.
            const float knock = timed ? q.ref * (contact > 0.5f ? 1.f : 0.3f) : q.mid * speed * (0.3f + 0.7f * contact);
            const float t = knock * float(q.o.gain * 12 * 0.6);
            for (int j = 0; j < CASE; ++j) cIn[j] += t * float(q.o.release[j]);
        }
        if (now && !q.held) { q.release = 64; q.ref = 0.1f * q.mid; }
        q.held = now;
        if (now && q.depth < 1) q.depth = std::min(1.f, q.depth + float(16 / (PRESS_S * sr)));
        if (!now && q.depth > 0) {
            const float speed = 0.5f + float(q.release) / 128; // even the gentlest key returns under its weight
            q.depth = std::max(0.f, q.depth - speed * (1 - HALF) * float(16 / (q.o.key.damperMs * 1e-3 * sr)));
        }
        if (!q.open) {
            const float own = std::clamp((CLEAR - q.depth) / (CLEAR - HALF), 0.f, 1.f), felts = (q.caught ? 0.f : std::min(own, q.under)) * (1 - loose);
            q.weight = felts;
            q.lift = std::max({ (q.depth - HALF) / (1 - HALF), risen, q.caught ? 1.f : 0.f, q.prop * 0.8f, 0.f });
            const float to = ruin.lifted(i) ? 0.f : std::min(felts, 1 - q.prop);
            if (to < q.damp) {
                q.damp = to;
                if (to == 0) q.lies = 0;
                q.fall = 0;
                if (q.on) turns(q);
            } else if (to > q.damp) { // it settles, and longer on a string that swings wide
                if (!(q.fall > 0)) {
                    const float wide = q.on ? swings(q) / std::max(q.mid, 1e-9f) / 0.3f : 0.f;
                    q.fall = float(16 / (q.o.rampMs * 1e-3 * sr)) / std::clamp(s88m::pow(std::max(wide, 1e-6f), 0.8f), 0.3f, 3.f);
                    q.buzz = q.on ? float(q.o.buzz) * std::clamp(wide / 2.5f, 0.2f, 1.f) : 0.f;
                }
                q.damp = std::min(to, q.damp + q.fall);
                if (q.on) turns(q);
            } else if (to > 0 && q.lies < LAIN && tick % beds == 0) {
                if (++q.lies > LAIN / 2 && q.on) turns(q);
            }
            if (q.damp >= to) q.fall = 0;
        }
        // Ease in the bridge drive above the wake threshold. Even the undamped
        // treble can otherwise join all at once on a very soft external sound.
        if (!q.on || q.answer < 1) {
            const float threshold = q.open ? 0.006f : 0.02f;
            if (!q.on) {
                if (q.damp >= 0.5f || heard <= threshold) continue;
                if (!near[i] && !broad && !q.held && !q.ports) continue;
                if (!admitted(i) || (q.retry > heard && !q.held)) continue;
                if (compact() && !q.held && wakeBudget <= 0) continue;
                if (q.ports || ruin.busy(i) || ruin.gone(i, 0) ||
                    ruin.gone(i, 1) || ruin.gone(i, 2)) {
                    wake(q, compact() ? 4 : q.hears);
                } else {
                    q.shared = q.on = true;
                    q.fade = 0; ++awake;
                    // Sympathetic strings keep 8 partials (2 SIMD ops) so heavy crashes retain metallic bloom.
                    q.act = (listen == 37 && (near[i] || masking == 0)) || compact() ? 8 : 4;
                    Response& v = reply[i];
                    // Average the unisons, then take out their shared
                    // bridge loss S*eps. Cache it as the felt moves.
                    for (int n = 0; n < q.act; ++n) {
                        v.r[n] = v.i[n] = 0;
                        v.w[n] = q.w[n] * float(q.S);
                        float re = 0, im = 0;
                        for (int j = 0; j < q.S; ++j) {
                            re += q.br[j][n]; im += q.bi[j][n];
                        }
                        const float a = 1.f / float(q.S) - q.er[n], b = q.ei[n];
                        v.freeR[n] = a * re + b * im;
                        v.freeI[n] = a * im - b * re;
                    }
                    turns(q);
                }
                if (compact() && !q.held) { --wakeBudget; wakeWait = 8; wakeAt = (i + 1) % KEYS; }
            }
            q.answer = std::clamp(heard / threshold - 1, 0.f, 1.f);
        }
    }
    for (Part& p : part) if (p.n && !p.both) {
        p.load = 0;
        for (int j = 0, was = -1; j < p.n; ++j) if (const int i = ports[p.first + j].key; i != was) { const String& q = k[i]; was = i; if (p.x > q.from - 0.01f && p.x < q.to + 0.01f && !q.open && !ruin.lifted(i)) p.load += 0.2 * q.weight; }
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
    if (compact()) {
        bool played[KEYS] = {};
        for (const auto& a : ham) if (a.key >= 0) played[a.key] = true;
        for (const auto& a : pl) if (a.key >= 0) played[a.key] = true;
        // Let a wire or a fallen load buzz against the lower modes.
        // Deliberate preparations and playing keep their full bandwidth.
        for (const Part& p : part) if (p.n && p.what != WIRE && p.what != LOAD)
            for (int j = 0; j < p.n; ++j) played[ports[p.first + j].key] = true;
        for (int i = 0; i < KEYS; ++i) {
            String& q = k[i];
            const int keep = std::min(q.shared ? 8 : 4, q.P);
            if (!q.on || played[i] || q.held || (q.act <= keep && admitted(i))) continue;
            for (int g = 0; g < GROUPS; ++g) {
                if (q.act > keep) {
                    std::fill(q.zr[g] + keep, q.zr[g] + q.act, 0.f);
                    std::fill(q.zi[g] + keep, q.zi[g] + q.act, 0.f);
                }
            }
            // Keep courses spread across the scale. Offset successive
            // octaves so that the same pitch class never dominates.
            q.act = (admitted(i) || q.ports || ruin.busy(i)) ? keep : 0;
            if (!q.act) {
                for (int g = 0; g < GROUPS; ++g) {
                    std::fill_n(q.zr[g], keep, 0.f);
                    std::fill_n(q.zi[g], keep, 0.f);
                }
                q.on = q.shared = false;
                q.act = q.P;
                q.f = q.see = 0;
                q.hx1 = q.hx2 = q.hy1 = q.hy2 = q.px1 = q.px2 = q.py1 = q.py2 = 0;
                --awake;
            }
        }
    }
    if (++tick % 16) return;
    // what has died away is let alone
    for (int& n : near) if (n) --n;
    // Follow the loudest played course, measured at its output.
    masking = masking > FAINT ? masking * .9f : 0;
    const int were = awake;
    awake = 0;
    bool pulled[KEYS] = {};
    for (int i = 0; i < pulls; ++i) if (pl[i].key >= 0) pulled[pl[i].key] = true;
    bool under[KEYS] = {}; // (what is in the air over a string comes down on it, and is heard)
    for (const Part& p : part) if (p.n && p.moves && !p.both) {
        bool aloft = true;
        for (int j = 0; j < p.n; ++j) aloft = aloft && ports[p.first + j].was < -3e-5;
        if (aloft) for (int j = 0; j < p.n; ++j) under[ports[p.first + j].key] = true;
    }
    for (int i = 0; i < KEYS; ++i) {
        String& q = k[i];
        if (!q.on) continue;
        float sum = 0, low = 0;
        for (int g = 0; g < (q.shared ? 1 : GROUPS); ++g) {
            if (g < STRINGS && g >= q.S) continue;
            for (int n = 0; n < q.act; ++n) {
                const float a = q.shared ? std::fabs(reply[i].r[n]) + std::fabs(reply[i].i[n])
                                         : std::fabs(q.zr[g][n]) + std::fabs(q.zi[g][n]);
                const float f = a * std::fabs(q.w[n]);
                sum += f; if (n < 5) low += a;
            }
        }
        if (q.shared) { low *= float(q.S); sum *= float(q.S); }
        const float strength = sum * float(q.o.gain);
        const bool fine = std::isfinite(sum) && sum < 1e6f;
        if (fine && !q.shared && strength > FAINT) {
            masking = std::max(masking, strength);
            if (strength > .001f * masking) listenTo(i);
        }
        const float saw = q.see;
        q.see = std::min(1.f, low / float(q.S) / SWING);
        // (set going under its damper, a long string throws it, and a short one hardly stirs it)
        if (q.damp > 0.5f && q.see > saw * 1.3f + 0.02f) {
            const float lifted = 1 - std::clamp(float(q.o.rampMs - 20) / 200, 0.f, 0.9f) * std::min(1.f, q.see * 2);
            if (lifted < q.damp) { q.damp = lifted; q.fall = 0; turns(q); }
        }
        bool busy = under[i] || pulled[i] || ruin.busy(i);
        for (const Hammer& a : ham) busy = busy || a.key == i;
        // Cut inaudible packets from the top. Nothing under a hammer,
        // a finger or a loose wire changes its contact compliance.
        if (fine && !busy && !q.shared && !q.ports) {
            const float floor = .0004f * std::max(sum, masking / float(q.o.gain));
            while (q.act > 4) {
                const int n = q.act - 4;
                Four packet = {};
                for (int g = 0; g < GROUPS; ++g) {
                    const Four r = at4(q.zr[g] + n), z = at4(q.zi[g] + n);
                    packet += r * r + z * z;
                }
                const Four w = at4(q.w + n);
                if (sum4(packet * w * w) > floor * floor) break;
                for (int g = 0; g < GROUPS; ++g) {
                    to4(q.zr[g] + n, Four{}); to4(q.zi[g] + n, Four{});
                }
                q.act = n;
            }
        }
        if (!fine) hush();
        // Fade over 256 samples below -60 dB. Require fresh drive
        // before restarting, with the threshold falling as the note dies.
        const bool faint = !busy && (q.shared ? strength < .001f * masking ||
            (strength < FAINT && !near[i] && !broad) : sum < STILL && strength < FAINT);
        if (!fine || (faint && q.fade)) {
            if (!q.shared) q.sideways = false;
            if (!q.shared) for (int g = 0; g < GROUPS; ++g) {
                std::fill_n(q.zr[g], q.P, 0.f);
                std::fill_n(q.zi[g], q.P, 0.f);
            }
            q.retry = q.shared ? 1.25f * heard : 0;
            q.on = q.shared = false; q.f = q.see = 0; q.hx1 = q.hx2 = q.hy1 = q.hy2 = q.px1 = q.px2 = q.py1 = q.py2 = 0; q.act = q.P;
            continue;
        }
        q.fade = faint ? 256 : 0;
        ++awake;
    }
    if (!awake && were) ring = std::max(ring, 0.3); // (the board and the air run out after the last string)
    if (!awake) ring -= 256 * h;
}

void Strings::shake(float how) {
    if (mem.empty()) return;
    how = std::clamp(real(how, 0), 0.f, 1.f);
    for (int j = 0; j < CASE; ++j) cIn[j] += how * 0.4f * float(k[60 - LOW].o.release[j]);
    ring = std::max(ring, 0.5);
    for (Part& p : part) if (p.n && !p.both) {
        for (int j = 0; j < p.n; ++j) wake(k[ports[p.first + j].key]);
        if (!p.moves) { p.moves = true; settle(p); }
        p.v += how * 0.35; p.va += how * 6 * (p.object & 1 ? 1 : -1);
    }
}

void Strings::thump(float push, bool iron) {
    if (mem.empty() || !(push > 0) || !std::isfinite(push)) return;
    // Below 12 N s: calibrated for brick and pile cello without per-piano compression.
    // Above 12 N s: structural crash scales bridge & cast-iron frame shockwave smoothly with energy.
    const float raw = push;
    const float base = raw <= 12.f ? float(36.0 * s88m::pow(double(raw) / 9.0, 0.7)) : float(36.0 * s88m::pow(12.0 / 9.0, 0.7));
    const float boardPush = raw <= 12.f ? base * 0.55f : base * 0.55f * s88m::pow(raw / 12.f, 0.45f);
    const auto& mid = k[60 - LOW].o;
    if (!iron) gX += float(boardPush * 900 * mid.board * mid.gain) * float(sr / 48000);
    for (int j = 0; j < CASE; ++j) cIn[j] += boardPush * (iron ? 0.6f : 4.f) * float(mid.release[j]);
    // (over a millisecond, or a quarter of that from iron: which partials of the strings it wakes)
    pushFall = float(s88m::exp(-1 / ((iron ? 0.00025 : 0.001) * sr)));
    // (what the bridge gives the strings. With the dampers up they roar
    // some fifteen decibels under the blow, and die away for seconds)
    if (raw <= 12.f) {
        pushed += base * (iron ? 16 : 20);
    } else {
        // Above 12 N s: continuous bridge acceleration scaling with energy, plus a fast cast-iron
        // frame shockwave (0.10 ms -> ~1.6 kHz) that ramps smoothly in above 15 N s for heavy crashes.
        const float ratio = raw / 12.f;
        pushed += base * (iron ? 16.f : 20.f) * s88m::pow(ratio, 1.48f);
        if (raw > 15.f) {
            shockFall = float(s88m::exp(-1.0 / (0.00010 * sr)));
            shock += base * 340.f * ((raw - 15.f) / 12.f);
        }
    }
    heard = std::max(heard, 0.1f);
    ring = std::max(ring, 1.5);
}

// a rumble under 60 Hz and a breath under 500 as the dampers go up, and as they come down; and the strings that they brush
float Strings::feet() {
    seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
    const float z = float(int32_t(seed)) * (1.f / 2147483648.f);
    nR += nA2 * (z - nR);
    n1 += nA1 * (z - n1); n3 += nA1 * (n1 - n3); n2 += nA2 * (n3 - n2);
    const float band = n3 - n2, y = tG * (z - nR) * (rush * RUSH_RUMBLE + land * LAND_RUMBLE) + tA1 * tY1 + tA2 * tY2;
    tY2 = tY1; tY1 = std::fabs(y) < 1e-9f ? 0.f : y;
    brush = rush > 1e-3f ? band * rush * RUSH_STRINGS : 0.f;
    const float o = y + band * (rush * RUSH_NOISE + land * LAND_NOISE);
    rush *= rushFall; land *= landFall;
    if (rush < 1e-4f) rush = 0;
    if (land < 1e-4f) land = 0;
    return o;
}

void Strings::play(float* L, float* R, int n, const float* in) {
    if (mem.empty()) return;
    String* active[KEYS];
    Part* touching[PARTS];
    Hammer* hitting[HAMMERS];
    int count = 0, contacts = 0, hits = 0;
    for (int t = 0; t < n; ++t) {
        if (sub == 0) control();
        // Nothing can wake between control and the next incoming blow.
        if (!t || !sub) {
            count = contacts = hits = 0;
            for (String& q : k) if (q.on) active[count++] = &q;
            for (Part& p : part) if (p.n) {
                bool on = false;
                for (int j = 0; j < p.n; ++j) on = on || k[ports[p.first + j].key].on;
                if (on) touching[contacts++] = &p;
                else if (p.moves) { p.moves = false; settle(p); }
            }
            for (Hammer& a : ham) if (a.key >= 0) hitting[hits++] = &a;
        }
        if (++sub >= 16) sub = 0;
        float led = in ? std::clamp(real(in[t], 0), -16.f, 16.f) * LEADS : 0;
        if (pushed != 0) { led += pushed; pushed *= pushFall; if (std::fabs(pushed) < 1e-3f) pushed = 0; }
        if (shock != 0) { led += shock; shock *= shockFall; if (std::fabs(shock) < 1e-3f) shock = 0; }
        led += ruin.push(gX);
        const float works = rush > 1e-4f || land > 1e-4f || tY1 != 0 ? feet() : 0;
        outside = std::max(outside, std::fabs(led));
        led += brush;
        if (quiet() && std::fabs(led) < 0.006f) { all = heard = 0; continue; }
        // everything turns
        for (int i = 0; i < count; ++i) {
            String& q = *active[i];
            const float x = (all + led - q.f) * q.answer; // (the bridge, as the others move it)
            if (q.shared) {
                Response& v = reply[&q - k];
                Four total = {};
                for (int j = 0; j < q.act; j += 4) {
                    const Four a = at4(v.r + j), b = at4(v.i + j);
                    const Four c = at4(v.c + j), d = at4(v.d + j), z = a * c - b * d;
                    to4(v.r + j, z + at4(v.drive + j) * x);
                    to4(v.i + j, a * d + b * c);
                    total += z * at4(v.w + j);
                }
                q.f = sum4(total);
                continue;
            }
            const int hears = q.damp < .99f ? q.hears : 0;
            q.f = q.S > 2 ? turnAll<3>(q, x, hears) :
                  q.S > 1 ? turnAll<2>(q, x, hears) : turnAll<1>(q, x, hears);
        }
        // everything touches
        for (int i = 0; i < hits; ++i) if (hitting[i]->key >= 0) meet(*hitting[i]);
        while (pulls > 0 && pl[pulls - 1].key < 0) --pulls;
        if (!pulls) nextPull = 0;
        for (int i = 0; i < pulls; ++i) if (pl[i].key >= 0) {
            Pluck& a = pl[i];
            if (a.key < 0) continue;
            if (a.wait > 0) { --a.wait; continue; }
            String& q = k[a.key];
            const int t1 = a.t - a.rise;
            const float u = t1 < 0 ? float(a.t) / float(a.rise) : 1 - float(t1) / float(a.fall);
            if (u <= 0 && t1 >= 0) { a.key = -1; continue; }
            const float f = a.force * (t1 < 0 ? u * u * (3 - 2 * u) : u);
            q.sideways = true;
            press(q, a.s, plPhi + (i / STRINGS) * MOST_PARTIALS, f);
            for (int j = 0; j < q.act; ++j) { const float g = f * plPhi[(i / STRINGS) * MOST_PARTIALS + j] * 0.6f; q.zr[3][j] += g * q.gr[j]; q.zi[3][j] += g * q.gi[j]; }
            q.f += f * a.rest;
            ++a.t;
        }
        for (int i = 0; i < contacts; ++i) {
            Part& p = *touching[i];
            p.moves = true;
            // A loose wire or a load usually covers just one unison.
            switch (p.n) {
            case 1: solve<1>(p); break;
            case 2: solve<2>(p); break;
            case 3: solve<3>(p); break;
            default: solve<0>(p); break;
            }
        }
        // the bridge, the board and the air
        float l = 0, r = 0, body = 0;
        all = 0;
        for (int i = 0; i < count; ++i) {
            String& q = *active[i];
            if (q.fade) { q.f *= float(q.fade) / 256; if (q.fade > 1) --q.fade; }
            all += q.f;
            float x = q.f;
            if (!q.shared) {
                const float f2 = q.f * q.f;
                const float ph = q.phB * (f2 - 2 * q.px1 + q.px2) + q.phA1 * q.py1 + q.phA2 * q.py2;
                q.px2 = q.px1; q.px1 = f2; q.py2 = q.py1; q.py1 = snap(ph);
                x += ph * q.phantom;
                if (q.buzz > 0) { // (what the felt clips off a wide swing while it settles, and nothing of it under 400 Hz)
                    const float bell = q.fall > 0 ? 4 * q.damp * (1 - q.damp) : 0;
                    q.bEnv = std::max(std::fabs(q.f), q.bEnv * buzzFall);
                    const float a = q.bEnv * (1 - 0.6f * bell), ex = q.f - std::clamp(q.f, -a, a), h1 = buzzHp * (q.b1y + ex - q.b1x), h2 = buzzHp * (q.b2y + h1 - q.b2x);
                    q.b1x = ex; q.b1y = snap(h1); q.b2x = h1; q.b2y = snap(h2);
                    x += h2 * q.buzz * bell;
                    if (q.fall <= 0) q.buzz = q.bEnv = q.b1x = q.b1y = q.b2x = q.b2y = 0;
                }
            }
            const float hp = q.hpB * (x - 2 * q.hx1 + q.hx2) + q.hpA1 * q.hy1 + q.hpA2 * q.hy2;
            q.hx2 = q.hx1; q.hx1 = x; q.hy2 = q.hy1; q.hy1 = snap(hp);
            float o = hp * float(q.o.gain);
            if (!q.shared && q.bloomNow > 1e-5f) { o *= 1 - q.bloomNow; q.bloomNow *= q.bloomFall; }
            l += o * q.panL; r += o * q.panR; body += o * float(q.o.body) * 0.5f;
        }
        float more = works;
        static_assert(BODY % 4 == 0 && BOARD % 4 == 0);
        for (int j = 0; j < BODY; j += 4) {
            const Four prev = at4(bY1 + j);
            const Four y = at4(bG + j) * (body - bX2) + at4(bA1 + j) * prev + at4(bA2 + j) * at4(bY2 + j);
            to4(bY2 + j, prev);
            to4(bY1 + j, snap4(y));
            for (int lane = 0; lane < 4; ++lane) more += y[lane];
        }
        bX2 = bX1; bX1 = body;
        for (int j = 0; j < CASE; ++j) {
            const float y = cG[j] * (cIn[j] - cX2[j]) + cA1[j] * cY1[j] + cA2[j] * cY2[j], z = cG[j] * (y - cY2[j]) + cA1[j] * cZ1[j] + cA2[j] * cZ2[j];
            cY2[j] = cY1[j]; cY1[j] = snap(y); cZ2[j] = cZ1[j]; cZ1[j] = snap(z); cX2[j] = cX1[j]; cX1[j] = cIn[j]; cIn[j] = 0;
            more += z;
        }
        for (int j = 0; j < BOARD; j += 4) {
            const Four prev = at4(gY1 + j);
            const Four y = at4(gA1 + j) * prev + at4(gA2 + j) * at4(gY2 + j) + at4(gB + j) * gX;
            to4(gY2 + j, prev);
            to4(gY1 + j, snap4(y));
            for (int lane = 0; lane < 4; ++lane) more += y[lane];
        }
        gX = 0;
        if (ruin.crack > 0.01f) more -= ruin.buzz(*this, l + r + more);
        heard = std::max(std::fabs(all) + std::fabs(led), heard * 0.9995f);
        float o[2] = { l + more, r + more };
        if (ruin.crack > 0.01f) ruin.thin(o);
        for (int c = 0; c < 2; ++c) for (int j = 0; j < piano::OPEN_SPREAD; ++j) {
            float& d = spread[c][j][spreadAt[c][j]];
            const float y = d - 0.6f * o[c];
            d = snap(o[c] + 0.6f * y);
            if (++spreadAt[c][j] >= spreadN[c][j]) spreadAt[c][j] = 0;
            o[c] = y;
        }
        if (!std::isfinite(o[0] + o[1])) { hush(); continue; }
        L[t] += std::clamp(o[0], -32.f, 32.f); R[t] += std::clamp(o[1], -32.f, 32.f);
    }
}

} // namespace prepared
} // namespace s88
#include "PreparedRuin.inl"
