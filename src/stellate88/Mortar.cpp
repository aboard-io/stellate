// MORTAR (docs/MORTAR.md). A sample goes: up to four times the rate; drive; punch; crunch; damp; the low tone joins; glue; output and
// the last clip; down. One Over4 up and one down (Shaper.h), so it is as late whatever is on, and the dry goes through the same two
// filters beside it.
//
//   punch     three followers of the sound as it comes in. The attack is how far the first stands over one that is slow to
//             rise, the sustain how far one that is slow to fall stands over the first. Both are ratios, so any level will do
//   under     a sine that a kick starts (Kick). It leaves at the kick's own pitch and place in its turn, and goes to its note
//   even      what a curve does to loudness is worked out from how loud drums are how often (LOUD), not from the sound as it
//             plays: so nothing pumps, and a song exports the same
//   a step    of the drive's kind: 3 ms to the dry, the change, 6 ms back. Glue goes in and out over 20 ms
#include "Mortar.h"
#include "Shaper.h"
#include "Taps.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace mortar {
using simd::d4;
using simd::f4;
namespace {
constexpr double TAU = 6.283185307179586, LOG_DB = 8.685889638065035; // (dB in a natural logarithm's 1)
constexpr int TICK = 16;
inline double u01(double p) { return p > 0 ? p < 100 ? p / 100 : 1 : 0; } // (a NaN: 0)
inline double lin(double p, double a, double b) { return a + (b - a) * u01(p); }
inline double lg(double p, double a, double b) { return a * s88m::pow(b / a, u01(p)); }
inline double gain(double db) { return s88m::exp(db / LOG_DB); }
inline double fin(double x) { return x > -16 && x < 16 ? x : x >= 16 ? 16 : x <= -16 ? -16 : 0; } // (a NaN: 0)
inline int kindOf(float p) { return std::clamp(int(std::lround(u01(p) * (KINDS - 1))), 0, KINDS - 1); }
// how loud drums are, in sixteen equal parts of their time, against their own RMS (tools/mortar_lab.cpp, dist)
constexpr double LOUD[16] = { 0.033, 0.086, 0.138, 0.188, 0.234, 0.283, 0.340, 0.407, 0.487, 0.581, 0.688, 0.823, 1.000, 1.257, 1.683, 2.894 };
constexpr double USUAL = 0.064, USUAL_TOP = 0.021; // the RMS it is expected at, -24 dBFS, and that of what is over TOP

// ---- the curves: Shaper.h's, the first off its middle for even harmonics
constexpr double LEAN[KINDS] = { 0.35, 0, 0 }, INTO[KINDS] = { 1, 1.2, 2 }; // (the clip gives nothing until it is met, so it is met sooner)
template <class G> inline auto with(int kind, const G& go) {
    if (kind == VALVE) return go(curve::Diode());
    if (kind == TAPE) return go(curve::Tanh());
    return go(curve::Flat());
}
struct Safe { // the last clip: as it is to 0.7, never over 0.95
    static constexpr double AT = 0.7, ROOM = 0.25;
    static d4 f(d4 x) { const d4 a = simd::abs(x), y = AT + ROOM * curve::Diode::f((a - AT) / ROOM); return simd::sel(a < AT, x, simd::sel(x > 0.0, y, -1.0 * y)); }
    static d4 F(d4 x) { const d4 a = simd::abs(x), o = a - AT; return simd::sel(a < AT, 0.5 * a * a, 0.5 * AT * AT + AT * o + ROOM * ROOM * (curve::Diode::F(o / ROOM) - 1.0)); }
};
// a curve's mean over each step (Shaper.h says why), two frames of two channels at a time
struct Mean {
    d4 last {}, Fb {}; bool known = false;
    void calm(double x) { last = curve::all(x); known = false; }
    template <class C> d4 run(const C& c, d4 v) {
        const d4 y { last[0], last[1], v[0], v[1] }, step = v - y, mid = 0.5 * (v + y);
        const auto far = simd::abs(step) > 1e-3; // (nearer, the mean is the middle's: no digits lost)
        d4 mean;
        if (simd::any(far)) {
            if (!known) Fb = c.F(last);
            const d4 Fv = c.F(v), Fy { Fb[0], Fb[1], Fv[0], Fv[1] };
            mean = simd::all(far) ? (Fv - Fy) / step : simd::sel(far, (Fv - Fy) / simd::sel(far, step, curve::all(1)), c.f(mid));
            Fb = d4 { Fv[2], Fv[3], 0, 0 }; known = true;
        } else { mean = c.f(mid); known = false; }
        last = d4 { v[2], v[3], 0, 0 };
        return mean;
    }
};
// what makes C as loud as what went in, drums of an RMS of USUAL driven by G
template <class C> double evened(const C& c, double usual, double g, double lean) {
    const double rest = c.f(curve::all(lean))[0]; double was = 0, is = 0, mean = 0;
    for (int half = 0; half < 2; ++half) for (int k = 0; k < 16; k += 4) {
        const d4 x = d4 { LOUD[k], LOUD[k + 1], LOUD[k + 2], LOUD[k + 3] } * (half ? -usual : usual), y = c.f(x * g + lean) - rest;
        for (int j = 0; j < 4; ++j) { was += x[j] * x[j]; is += y[j] * y[j]; mean += y[j]; }
    }
    mean /= 32;
    return std::sqrt(was / std::max(1e-12, is - 32 * mean * mean));
}

// a value on its way in a straight line to the next tick
struct Way {
    double v = 0, d = 0, end = 0;
    void go(double x, int n, bool now) { if (now) { v = end = x; d = 0; } else { v = end; end = x; d = (x - v) / n; } }
    void stop() { v = end; d = 0; }
    double next() { return v += d; }
};
inline double part(double secs, double sr) { return 1 - s88m::exp(-1 / (secs * sr)); } // (how much of the way a sample goes)
} // namespace

// ================================================================== a kick
constexpr double LOWS = 150, BOTTOM = 25, SNAP = 2000;
void Kick::prepare(double rate) {
    sr = rate;
    const double g = s88m::tan(TAU / 2 * LOWS / sr), k = std::sqrt(2.0);
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    dcA = part(1 / (TAU * BOTTOM), sr); snapA = part(1 / (TAU * SNAP), sr);
    fall1 = 1 - part(0.025, sr); up2 = part(0.04, sr); fall2 = part(0.12, sr);
    fallH = 1 - part(0.008, sr); upH2 = part(0.02, sr); fallH2 = part(0.06, sr);
    busyK = part(1.2, sr); highFall = 1 - part(4, sr);
    reset();
}
void Kick::reset() {
    s1 = s2 = dc = sa = sb = e1 = e2 = h1 = h2 = before = busy = high = jump = snap = full = peak = since = tail = 0; after = 1; many = 0; asking = let = fell = passed = false; armed = true;
    truer = 1; stood = 0;
    on = 1; count = top = half1 = half2 = was = loudNow = hzNow = turnNow = 0;
}
void Kick::rest() { for (double* v : { &s1, &s2, &dc, &sa, &sb, &e1, &e2, &h1, &h2, &busy, &high }) if (std::fabs(*v) < 1e-20) *v = 0; }
// where in its turn the low end stands, whose band went through nothing AGO samples ago (the band's own lateness taken off)
double Kick::turnAt(double pitch, double side, double ago) const {
    const double r = pitch / LOWS;
    return side + s88m::atan2(std::sqrt(2.0) * r, 1 - r * r) - s88m::atan2(BOTTOM, pitch) + TAU * pitch * ago / sr;
}
double Kick::toTrue(double pitch) const { const double low = BOTTOM / pitch, high = pitch / LOWS; return std::min(1.6, std::sqrt((1 + low * low) * (1 + high * high * high * high))); }
bool Kick::run(double x) {
    const double v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    dc += (v2 - dc) * dcA;
    const double y = v2 - dc, a = std::fabs(y);
    sa += (x - sa) * snapA; const double t = x - sa; sb += (t - sb) * snapA; const double h = std::fabs(t - sb);
    e1 = std::max(a, e1 * fall1); e2 += (e1 - e2) * (e1 > e2 ? up2 : fall2);
    h1 = std::max(h, h1 * fallH); h2 += (h1 - h2) * (h1 > h2 ? upH2 : fallH2);
    high = std::max(e1, high * highFall); // (the loudest low end of late)
    busy += ((e1 > 0.12 * high && high > 1e-3 ? 1 : 0) - busy) * busyK; // (how much of the time there is one)
    if (e1 < 1e-12) { e1 = e2 = high = 0; }
    after += 1 / sr; on += 1 / sr; let = passed = false;
    if (on > 0.10) { // a kick has gone down by now, or it fell to where it is
        if (on < 0.12) tail = std::max(tail, a);
        else if (tail > 0) { let = !fell && tail > 0.8 * stood; tail = 0; }
    }
    count += 1; top = std::max(top, a);
    bool higher = false;
    if ((y > 0) != (before > 0)) {
        const double ago = y / (y - before), c = (count - ago - was) * 1000 / sr;
        if (c > 0.3) { // (its pitch falls: now it is a little lower than over the last whole turn)
            const double turn1 = c + half1, turn2 = half1 + half2;
            hzNow = 1000 / (turn1 * std::clamp(turn1 / std::max(turn2, 1e-3), 1.0, 1.12)); truer = toTrue(hzNow); loudNow = top * truer; turnNow = turnAt(hzNow, before <= 0 ? 0 : TAU / 2, ago);
            // (far higher at once, in the tail of a kick that fell: one more, which its height may not show)
            if (!asking && fell && after > 0.06 && after < 0.4 && c > 2 && c < 0.65 * std::max(half1, half2) && top > 0.35 * stood && e1 > 1e-3) {
                higher = asking = true; armed = false; jump = snap = peak = since = longest = 0; full = std::fabs(x); slid = 0; many = 0; at = -ago; rolls = true;
            }
            half2 = half1; half1 = c; was = 0; count = ago; top = 0; passed = true;
        }
    }
    bool yes = false;
    if (asking || armed) {
        const double over = e1 / (e2 + 3e-4), top = h1 / (h2 + 1e-4);
        if (!asking && over > 1.5 && e1 > 1e-3 && after > 0.06) { asking = true; armed = rolls = false; jump = snap = full = peak = since = longest = 0; many = -1; slid = 0; }
        if (asking && !higher) {
            since += 1;
            // (what it measures was nothing much, and here is a hit twice as high: it begins again with this one)
            if (many > 0 && since > 18e-3 * sr && a > 2 * *std::max_element(loud, loud + many)) { jump = over; snap = top; full = peak = since = longest = 0; many = -1; slid = 0; }
            const double ms = since * 1000 / sr;
            if (ms < 20) { jump = std::max(jump, over); snap = std::max(snap, top); }
            peak = std::max(peak, a); full = std::max(full, std::fabs(x));
            if ((y > 0) != (before > 0) && ms > 0.3) { // it went through nothing, here
                const double when = since - 1 + before / (before - y);
                if (many == MOST) { --many; ++slid; if (loud[0] > 0.12 * full) longest = std::max(longest, half[0]); std::copy(half + 1, half + MOST, half); std::copy(loud + 1, loud + MOST, loud); } // (a deep one takes many turns: the last eight)
                if (many >= 0) { half[many] = (when - at) * 1000 / sr; loud[many] = peak; }
                at = when; peak = 0; ++many;
                yes = many > 1 && answer(before <= 0 ? 0 : TAU / 2);
            }
            if (yes || ms > 75) {
                asking = false; ++asked;
                last = Asked(); last.jump = jump; last.snap = snap; last.busy = busy; last.full = full; last.many = std::max(0, many); last.yes = yes;
                std::copy_n(half, last.many, last.half); std::copy_n(loud, last.many, last.loud);
            }
        }
    } else if (e1 < 1.2 * (e2 + 3e-4)) armed = true;
    before = y;
    return yes;
}
bool Kick::answer(double side) {
    const double b = half[many - 2], c = half[many - 1], turnMs = b + c;
    // a turn of it, under 135 Hz and over 22, that is a good part of the whole sound
    if (turnMs < 7.4 || turnMs > 45 || std::min(loud[many - 1], loud[many - 2]) < 0.24 * full) return false;
    // it falls from where it began: each half of a turn longer than the one before, three with an edge to begin them, four or more
    // without; or it has just fallen to where it stays. A tone that stays, whatever its wave, has two lengths and goes from one to
    // the other and back, or was lower before
    falling = false;
    for (int from = many - 3; from >= 0 && !falling; --from) {
        const double a = half[from], by = c / a; const int run = many - from;
        if (loud[from] < 0.25 * loud[many - 1]) break;
        bool up = true, lower = longest > 1.12 * a;
        for (int k = from + 1; k < many; ++k) up = up && half[k] > 0.99 * half[k - 1];
        for (int k = 0; k < from; ++k) lower = lower || (half[k] > 1.12 * a && loud[k] > 0.12 * full);
        if (lower) continue;
        falling = (up && ((run == 3 && by > 1.18 && snap > 6) || (run == 4 && by > 1.25) || (run > 4 && by > (slid ? 1.3 : 1.18)))) || (run == 3 && !slid && jump > 2.3 && b > 1.1 * a && c > 1.1 * a && c > 0.95 * b);
    }
    // (or, uneven under a clap, whole turns that do so)
    if (!falling && many > 4 && !slid) {
        int k = many - 2; const double end = turnMs;
        while (k > 0 && half[k] + half[k + 1] > 1.01 * (half[k - 1] + half[k]) && loud[k - 1] > 0.2 * loud[many - 1]) --k;
        falling = many - 2 - k >= 3 && end > 1.3 * (half[k] + half[k + 1]);
    }
    // or it comes out of nothing, with an edge, and is lower than it began: most sampled kicks, whose turns are not so even
    if (rolls) { // (one in a roll falls evenly for five halves, a little at each)
        bool even = many > 4 && c > 1.25 * half[many - 5];
        for (int k = std::max(1, many - 4); k < many; ++k) even = even && half[k] > 0.98 * half[k - 1] && half[k] < 1.25 * half[k - 1];
        if (!even) return false;
    }
    bool alone = false;
    if (turnMs > 8.4 && jump > 8 && snap > 4 && busy < 0.55) { double first = 0; for (int k = 0; k < many - 1 && first == 0; ++k) if (loud[k] > 0.2 * full) first = half[k]; alone = first > 0 && std::max(b, c) > 1.15 * first; }
    if (!falling && !alone) return false;
    fell = falling; after = since / sr; on = tail = 0; // (after: from where it began, as the next may come soon)
    level = 0; for (int k = 0; k < many; ++k) level = std::max(level, loud[k]);
    stood = level;
    hz = 500 / (c * std::clamp(c / b, 1.0, 1.12)); // (it goes on falling)
    turn = turnAt(hz, side, since - at); truer = toTrue(hz); level *= truer;
    return true;
}

// ================================================================== the effect
namespace {
class Mortar final : public fxl::Fx {
public:
    void prepare(double rate) override {
        sr = rate; up.prepare(sr); times = up.times; fast = sr * times; ctl = sr > 50000 ? 8 : 4;
        kick.prepare(sr);
        easy = 1 - s88m::exp(-TICK / (0.004 * sr)); easyOut = 1 - s88m::exp(-TICK / (0.010 * sr));
        hold1 = int(0.009 * sr); fall1 = 1 - part(0.018, sr); up2 = part(0.018, sr); fall3 = 1 - part(0.4, sr);
        soon = 1 - s88m::exp(-ctl / (0.0004 * sr));
        topA = float(1 - s88m::exp(-TAU * 900 / fast)); dampA = float(1 - s88m::exp(-TAU * 5000 / fast)); dcA = part(1 / (TAU * 5), sr);
        keyA = part(1 / (TAU * 90), sr); pkFall = 1 - part(0.06, sr); msK = part(0.01, sr);
        glueUp = 1 - s88m::exp(-ctl / (0.027 * sr)); glueDown = 1 - s88m::exp(-ctl / (0.14 * sr));
        slide = s88m::exp(-ctl / (0.022 * sr));
        asideK = part(0.008, sr); asideBack = part(0.003, sr); { const double g = s88m::tan(TAU / 2 * 150 / sr), k = std::sqrt(2.0); lowG[0] = 1 / (1 + g * (g + k)); lowG[1] = g * lowG[0]; lowG[2] = g * lowG[1]; }
        rise = 1 / (0.004 * sr); let = 1 / (0.012 * sr);
        reset();
    }
    void reset() override { met = false; calm(); }
    const float* lateDry(int c) const override { return dry[c]; }
    bool waiting() const override { return !asleep; }
    void setTapSink(TapGrSink* s, int at) override { sink = s; sinkAt = at; }

    void process(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        const int want = kindOf(p[KIND]);
        if (!met) { kind = want; begin(p); met = true; swap = 1; }
        float in = 0;
        for (int i = 0; i < n; ++i) in = std::max(in, std::max(std::fabs(xl[i]), std::fabs(xr[i])));
        if (!(in <= 1e-7f)) quiet = 0;
        if (asleep) {
            if (quiet > 0) {
                for (int i = 0; i < n; ++i) { dry[0][i] = xl[i]; dry[1][i] = xr[i]; yl[i] = yr[i] = 0; if (sink) sink->pushKeySample(0); }
                kind = want; begin(p);
                return;
            }
            asleep = false; begin(p);
        }
        float most = 0;
        const double down = 1 / (0.003 * sr), back = 1 / (0.006 * sr);
        for (int i = 0; i < n; ++i) {
            // (another kind: the drive alone leaves and comes back, and the kit goes on)
            if (want != kind) { swap -= down; if (swap <= 0) { kind = want; swap = 0; other = true; tick = 0; } }
            else if (swap < 1) swap = std::min(1.0, swap + back);
            if (tick-- <= 0) { tick = TICK - 1; settle(p, c); }
            const double x[2] = { fin(double(xl[i])), fin(double(xr[i])) };
            double e[2], d[2];
            sample(x, e, d, i);
            for (int k = 0; k < 2; ++k) dry[k][i] = float(d[k]);
            yl[i] = float(e[0]); yr[i] = float(e[1]);
            most = std::max(most, std::max(std::fabs(yl[i]), std::fabs(yr[i])));
            if (!std::isfinite(yl[i]) || !std::isfinite(yr[i])) { calm(); begin(p); yl[i] = dry[0][i] = float(x[0]); yr[i] = dry[1][i] = float(x[1]); most = 1; }
        }
        up.flush(); kick.rest(); if (std::fabs(punch) < 1e-20) punch = 0;
        for (f4* s : { &topS, &dampS, &dampT }) *s = simd::sel(simd::abs(*s) < 1e-20f, f4 {}, *s);
        // (nothing in, nothing out, and no tone on its way: it stops)
        quiet = in <= 1e-7f && most < 2e-7f && !tone[0].on && !tone[1].on ? quiet + n : 0;
        if (quiet > int(0.25 * sr)) { calm(); asleep = true; quiet = 1; }
    }

private:
    double sr = 48000, fast = 192000; int times = 4, ctl = 4;
    Over4 up; Mean drive, crunch, clip; Kick kick;
    float dry[2][256] = {};
    double sm[COUNT] = {}, easy = 1, easyOut = 1, swap = 1; int kind = 0, tick = 0, quiet = 0, beat = 0;
    bool other = false, shapes = false; double drove = -1, leveled = 1, gritted = -1, gritEven = 1;
    bool clipped = false, met = false, fresh = true, moving = false, asleep = false;
    Way into, level, rest, wet, bite, grit, dull, last, glued, thr;
    double attack = 0, sustain = 0, lean = 0, gritLean = 0, gritRest = 0; bool drives = false, crunches = false, dulls = false, listens = false;
    // punch
    double e1 = 0, e2 = 0, e3 = 0, fall1 = 0, up2 = 0, fall3 = 0, soon = 1, punch = 0; int hold = 0, hold1 = 0; Way push;
    // the filters at the high rate, and what is left of a leaning curve
    f4 topS {}, dampS {}, dampT {}; float topA = 0, dampA = 0; double dc[2] = {}, dcA = 0;
    // glue
    double keyA = 0, key[2] = {}, before[2] = {}, pk = 0, ms = 0, pkFall = 0, msK = 0, gr = 0, lift = 0, made = 0, glueUp = 0, glueDown = 0; Way cut;
    // the tone: two, so that one can leave as the next begins
    struct Tone { bool on = false, leaves = false; double re = 1, im = 0, hz = 0, amp = 0, env = 0, in = 0, out = 1, pull = 0, was = 0, mine = 0, last = 0, w = 0, back = 1, loud = 0; bool shy = false; int halves = 0, gains = 0, odds = 0, stays = 0; bool tied = false; } tone[2];
    int whose = 0; double note = 55, slide = 0, rise = 0, let = 0, ringC = 1, ringD = 0, step[2][2] = {};
    Way under, bend;
    double driven = 1, aside = 0, asideTo = 0, asideK = 0, asideBack = 0, lowG[3] = {}, low1[2] = {}, low2[2] = {}, both = 0, one = 0; // (how far the kick's own low end has stepped aside, and the band that is)
    TapGrSink* sink = nullptr; int sinkAt = 0;

    void begin(const float* p) { for (int q = 0; q < COUNT; ++q) sm[q] = double(p[q]); fresh = true; tick = 0; beat = 0; }
    void calm() {
        up.reset(); drive.calm(lean); crunch.calm(gritLean); clip.calm(0); kick.reset();
        e1 = e2 = e3 = punch = 0; hold = 0; push.go(1, 1, true); cut.go(1, 1, true);
        topS = dampS = dampT = f4 {}; dc[0] = dc[1] = key[0] = key[1] = before[0] = before[1] = pk = ms = gr = 0;
        for (Tone& t : tone) t = Tone();
        aside = asideTo = low1[0] = low1[1] = low2[0] = low2[1] = both = one = 0;
        quiet = 0; beat = 0; asleep = false; fresh = true;
    }
    // every sixteen samples: the settings on their way, and what follows from them
    void settle(const float* p, const FxCtx& c) {
        bool moved = fresh || other;
        for (int q = 0; q < COUNT; ++q) {
            const double to = p[q] == p[q] ? double(p[q]) : 0, d = to - sm[q];
            if (std::fabs(d) < 1e-9) continue;
            moved = true;
            sm[q] = fresh || std::fabs(d) < 0.002 ? to : sm[q] + d * (q == OUTPUT ? easyOut : easy);
        }
        // the note: its own, or the song's key where it stands nearest to that
        double midi = lin(double(p[NOTE]), 24, 48); midi = std::floor(midi + 0.5);
        if (p[KEY] >= 50) { int d = (c.keyPc - int(midi)) % 12; if (d < 0) d += 12; if (d > 6) d -= 12; midi += d; }
        if (c.tune) midi = double(c.tune[std::clamp(int(midi), 0, 127)]);
        note = std::clamp(440 * s88m::exp((midi - 69) * 0.05776226504666211), 20.0, 200.0);
        if (!moved) { if (moving) { moving = false; for (Way* a : ways) a->stop(); parts(); } return; }
        for (Way* a : ways) a->stop();
        moving = true;
        auto go = [&](Way& a, double x) { a.go(x, TICK, fresh); };
        const double* v = sm;
        // (over its first 3 dB the curve comes in beside the sound as it is, so none is none)
        const double db = lin(v[DRIVE], 0, 36), g = gain(db) * INTO[kind];
        const bool now = fresh || other;
        if (now) { lean = LEAN[kind]; drive.calm(lean); }
        if (now || db != drove) { drove = db; with(kind, [&](const auto& q) { rest.go(q.f(curve::all(lean))[0], TICK, now); leveled = evened(q, USUAL, g, lean); return 0; }); }
        level.go(leveled, TICK, now); into.go(g, TICK, now); go(wet, std::min(1.0, db / 3));
        attack = lin(v[ATTACK], -12, 12); sustain = lin(v[SUSTAIN], -24, 24);
        shapes = attack != 0 || sustain != 0;
        const double k = u01(v[CRUNCH]), cg = gain(8 + 20 * k);
        if (k != gritted) { gritted = k; gritEven = evened(curve::Diode(), USUAL_TOP, cg, 0.25); }
        gritLean = 0.25; gritRest = curve::Diode::f(curve::all(gritLean))[0]; if (fresh) crunch.calm(gritLean);
        go(bite, cg); go(grit, gain(2.5 * k) * std::min(1.0, 1.6 * k) * gritEven); go(top, 1 - std::min(1.0, 1.6 * k));
        // (2.5 dB: what the hats lose to the snare, when both are bent as one)
        go(dull, gain(-lin(v[DAMP], 0, 12)));
        go(bend, std::min(4.0, db / 4)); go(under, lin(v[UNDER], 0, 1.5));
        const double T = lg(v[RING], 0.05, 4) * sr, far = s88m::exp(-5.0); // (it falls 43 dB and then to nothing: at T there is none)
        ringC = s88m::exp(-5 / T); ringD = far / (1 - far) * (1 - ringC);
        go(glued, u01(v[GLUE])); go(thr, lin(v[THRESHOLD], -40, 0));
        go(last, gain(lin(v[OUTPUT], -24, 24))); lift = -std::max(-6.0, down(-18, thr.end)); if (fresh) { made = lift; cut.go(gain(made * glued.end), 1, true); }
        fresh = other = false; parts();
    }
    // which parts are at work: also when a setting has come to rest, so that one turned to nothing costs nothing
    void parts() {
        drives = wet.end > 0 || wet.v > 0; crunches = grit.end > 0 || grit.v > 0 || top.end < 1 || top.v < 1;
        dulls = dull.end < 1 || dull.v < 1; listens = under.end > 0 || under.v > 0;
        if (!listens && (tone[0].on || tone[1].on)) { tone[0] = tone[1] = Tone(); asideTo = 0; }
    }
    // how much louder a low tone A high comes out of the drive (its first overtone's own part of the curve)
    double heard(double a) const {
        if (!drives || a < 1e-9) return 1;
        const d4 turn { 0.19509032201612825, 0.5555702330196022, 0.8314696123025452, 0.9807852804032304 };
        const d4 y = with(kind, [&](const auto& c) { return (c.f(turn * (a * into.v) + lean) - c.f(turn * (-a * into.v) + lean)) * turn; });
        return 1 - wet.v + wet.v * level.v * 0.25 * (y[0] + y[1] + y[2] + y[3]) / a;
    }
    Way top; Way* const ways[13] = { &into, &level, &rest, &wet, &bite, &grit, &top, &dull, &last, &glued, &thr, &under, &bend };
    static double down(double x, double t) { const double o = x - t; return o < -4 ? 0 : o > 4 ? -0.6 * o : -0.6 * (o + 4) * (o + 4) / 16; } // (2.5:1, a soft knee of 8 dB)

    // every four samples: what is worked out in logarithms
    void slow() {
        if (!shapes && std::fabs(punch) < 1e-3) { punch = 0; if (push.v != 1) push.go(1, ctl, false); else push.stop(); }
        else {
        const double eps = 3e-4, rises = e1 > 0 ? s88m::log((e1 + eps) / (e2 + eps)) : 0, tail = s88m::log((e3 + eps) / (e1 + eps)) * LOG_DB;
        const double to = attack * (1 - s88m::exp(-std::max(0.0, rises) / 0.7)) + sustain / 24 * std::clamp(tail, 0.0, sustain < 0 ? 36.0 : 24.0);
        punch += (to - punch) * soon;
        push.go(gain(punch), ctl, false);
        }
        if (glued.v > 0 || gr < -1e-3) {
            const double lv = LOG_DB / 4 * s88m::log((pk + 1e-9) * (pk + 1e-9) * (ms + 1e-12)), want = glued.v > 0 ? down(lv, thr.v) : 0;
            gr += (want - gr) * (want < gr ? glueUp : glueDown);
        } else gr = 0;
        if (std::fabs(gr) < 1e-12) gr = 0;
        // (what it gives back moves as what it takes: neither runs ahead when Threshold is turned)
        if (glued.v > 0) { made += (lift - made) * (lift > made ? glueUp : glueDown); if (std::fabs(lift - made) < 1e-6) made = lift; } else made = lift;
        cut.go(gain((gr + made) * glued.v), ctl, false);
        for (int k = 0; k < 2; ++k) if (tone[k].on) {
            Tone& t = tone[k];
            if (t.tied && kick.still() > 1.6 / (2 * t.hz)) { t.tied = t.shy = false; t.pull = 0; asideTo = 0; } // (nothing is there to turn with)
            if (!t.tied && t.hz != note) { t.hz = note + (t.hz - note) * slide; if (std::fabs(t.hz - note) < 1e-3) t.hz = note; }
            const double w = TAU * t.hz / sr + t.pull, m = 1.5 - 0.5 * (t.re * t.re + t.im * t.im);
            t.re *= m; t.im *= m; if (w != t.w) { t.w = w; step[k][0] = s88m::cos(w); step[k][1] = s88m::sin(w); }
        }
    }
    // the kick's low end went through nothing. The tone turns with it for as long as the two are of a height, or one would take from
    // the other. Once it is as high as the kick and outlasts it, the kick's own low end steps aside, and then the tone goes to its
    // own note. It goes too when what is there does not die away as a kick does
    void follow() {
        Tone& t = tone[whose]; if (!t.on || t.leaves) { asideTo = 0; return; }
        driven = heard(kick.loudNow);
        const double there = kick.loudNow * driven * push.v, mine = t.amp * t.env * under.v, by = mine / std::max(1e-12, there), had = t.mine / std::max(1e-12, t.was);
        double e = kick.turnNow - s88m::atan2(t.im, t.re); e -= TAU * std::floor(e / TAU + 0.5);
        // (a drum of several tones comes back half a turn round)
        t.shy = std::fabs(e) > 1.8 && by < (t.tied ? 1.6 : 1.0) && kick.loudNow > 0.02 * t.loud;
        if (!t.tied) { asideTo = std::min(asideTo, std::clamp(2.3 - by, 0.0, 1.0)); if (by < 0.8) asideTo = 0; return; }
        t.stays = ++t.halves > 8 && kick.loudNow > 0.995 * t.last && kick.loudNow < 1.15 * t.last && kick.loudNow > 0.5 * t.loud ? t.stays + 1 : 0;
        const bool still = t.stays > 2, far = kick.hzNow > 1.25 * t.hz || kick.hzNow < 0.6 * t.hz, odd = far && ++t.odds < 4; // (an odd turn or three of a kick that wobbles are ridden through, and then it goes along)
        if (!odd) t.odds = 0;
        // (what stays, and is not far under the note: the two would beat, so the note leaves it alone)
        if (still && by < 4) { t.leaves = true; asideTo = 0; return; }
        t.gains = t.halves > 1 && by >= had ? t.gains + 1 : 0;
        t.tied = !(by > 8 || (by > 1.2 && (t.gains > 1 || by > 2) && aside > 0.9) || still);
        asideTo = still || by > 8 ? 0 : t.gains > 1 || by > 2 || asideTo > 0 ? std::clamp((by - 0.95) / 0.2, 0.0, 1.0) : 0;
        t.mine = mine; t.was = there; t.last = kick.loudNow; t.pull = 0;
        if (!t.tied || odd) return;
        t.hz = std::clamp(kick.hzNow, 20.0, 160.0); t.pull = 0.8 * e * 2 * t.hz / sr; // (made good by the next time)
    }
    double hum() {
        double sum = 0;
        for (int k = 0; k < 2; ++k) {
            Tone& t = tone[k]; if (!t.on) continue;
            const double re = t.re * step[k][0] - t.im * step[k][1]; t.im = t.re * step[k][1] + t.im * step[k][0]; t.re = re;
            t.in = std::min(1.0, t.in + rise);
            if (t.leaves) t.out -= let;
            t.env = t.env * ringC - ringD;
            if (t.env <= 0 || t.out <= 0) { t = Tone(); continue; }
            t.back += ((t.shy ? 0.0 : 1.0) - t.back) * asideBack; // (it steps back while it stands against the kick)
            const double b = bend.v * bend.v; // (driven with the kit, and as high as before)
            sum += t.im * std::sqrt((1 + b) / (1 + b * t.im * t.im)) * t.amp * t.env * t.in * t.out * t.back;
        }
        return sum;
    }
    void strike(double loud, double hz, double turn) {
        tone[whose].leaves = true; tone[whose].tied = false; tone[whose].pull = 0; whose ^= 1;
        Tone& t = tone[whose]; t = Tone(); both = one = asideTo = 0; driven = heard(loud);
        t.on = t.tied = true; t.env = 1; t.loud = loud; t.amp = loud * driven; t.hz = std::clamp(hz, 20.0, 160.0);
        t.re = s88m::cos(turn); t.im = s88m::sin(turn);
        const double w = t.w = TAU * t.hz / sr; step[whose][0] = s88m::cos(w); step[whose][1] = s88m::sin(w);
    }

    void sample(const double came[2], double out[2], double dryOut[2], int i) {
        const double x[2] = { std::clamp(came[0], -4.0, 4.0), std::clamp(came[1], -4.0, 4.0) }; // (one wild number is not remembered)
        // the followers
        const double a = std::max(std::fabs(x[0]), std::fabs(x[1]));
        if (a >= e1) { e1 = a; hold = hold1; } else if (hold > 0) --hold; else e1 *= fall1;
        e2 = e1 > e2 ? e2 + (e1 - e2) * up2 : e1; e3 = std::max(e1, e3 * fall3);
        if (e3 < 1e-12) e1 = e2 = e3 = 0;
        // the tone
        double low = 0;
        if (listens) {
            if (kick.run(0.5 * (x[0] + x[1]))) { strike(kick.level, kick.hz, kick.turn); if (sink) sink->pushHit(sinkAt + i, float(kick.level)); }
            else if (kick.held()) tone[whose].leaves = true;
            else if (kick.passed) follow();
        }
        if (tone[0].on || tone[1].on) {
            low = hum() * under.v;
        }
        if (sink) sink->pushKeySample(float(low));
        if (beat-- <= 0) { beat = ctl - 1; slow(); }
        // up
        f4 u[4] {};
        up.up(f4 { float(x[0]), float(x[1]), float(came[0]), float(came[1]) }, u);
        const int h = times / 2;
        if (moving) for (Way* w : ways) w->next();
        const double g = into.v, lv = level.v, rs = rest.v, wt = wet.v * swap, pu = push.next(), bi = bite.v, gt = grit.v, tp = top.v, du = dull.v;
        d4 y[2] {};
        for (int k = 0; k < h; ++k) y[k] = d4 { double(u[2 * k][0]), double(u[2 * k][1]), double(u[2 * k + 1][0]), double(u[2 * k + 1][1]) };
        if (drives) with(kind, [&](const auto& c) { for (int k = 0; k < h; ++k) y[k] = y[k] * (1 - wt) + (drive.run(c, y[k] * g + lean) - rs) * (lv * wt); return 0; });
        for (int k = 0; k < h; ++k) y[k] = y[k] * pu;
        if (crunches) {
            for (int k = 0; k < h; ++k) {
                const f4 v = simd::tof(y[k]), first { v[0], v[1], 0, 0 }, second { v[2], v[3], 0, 0 };
                const f4 l0 = topS + (first - topS) * topA; topS = l0 + (second - l0) * topA;
                const d4 lows { double(l0[0]), double(l0[1]), double(topS[0]), double(topS[1]) }, highs = y[k] - lows;
                y[k] = lows + highs * tp + (crunch.run(curve::Diode(), highs * bi + gritLean) - gritRest) * gt;
            }
        }
        if (dulls) {
            for (int k = 0; k < h; ++k) {
                for (f4* s : { &dampS, &dampT }) { // (one shelf after another, half the way each: its slope is twice as steep)
                    const f4 v = simd::tof(y[k]), first { v[0], v[1], 0, 0 }, second { v[2], v[3], 0, 0 };
                    const f4 l0 = *s + (first - *s) * dampA; *s = l0 + (second - l0) * dampA;
                    const d4 lows { double(l0[0]), double(l0[1]), double((*s)[0]), double((*s)[1]) };
                    y[k] = lows + (y[k] - lows) * du;
                }
            }
        }
        // the constant that a leaning curve makes, out: under 5 Hz. Then the tone, and what holds them together
        if (drives || crunches || dc[0] != 0 || dc[1] != 0) {
            const d4 sum = h == 2 ? y[0] + y[1] : y[0];
            for (int c = 0; c < 2; ++c) dc[c] += ((sum[c] + sum[c + 2]) / times - dc[c]) * dcA;
            if (std::fabs(dc[0]) + std::fabs(dc[1]) < 1e-15) dc[0] = dc[1] = 0;
        }
        if (glued.v > 0) {
            double sq = 0, e = 0;
            for (int c = 0; c < 2; ++c) { key[c] += (before[c] - key[c]) * keyA; const double q = before[c] - key[c]; e = std::max(e, std::fabs(q)); sq += 0.5 * q * q; }
            pk = std::max(e, pk * pkFall); ms += (sq - ms) * msK; if (pk < 1e-15) pk = 0; if (ms < 1e-30) ms = 0;
            for (double& q : key) if (std::fabs(q) < 1e-15) q = 0;
        } else key[0] = key[1] = pk = ms = 0; // (it begins anew when it is asked for again)
        before[0] = before[1] = 0;
        for (int k = 0; k < h; ++k) { before[0] += (y[k][0] + y[k][2]) / times; before[1] += (y[k][1] + y[k][3]) / times; }
        before[0] -= dc[0]; before[1] -= dc[1]; // (the glue hears the kit, and not the note)
        double less[2] = {};
        if (tone[0].on || tone[1].on || aside > 1e-6) {
            if (!tone[0].on && !tone[1].on) asideTo = 0;
            const Tone& t = tone[whose]; const double far = std::min(asideTo, std::clamp((t.amp * t.env * under.v / std::max(1e-12, kick.height() * driven * push.v) - 0.95) / 0.2, 0.0, 1.0)); // (never while the kick is the higher)
            aside += (far - aside) * (far < aside ? asideBack : asideK);
            double under1[2];
            for (int c = 0; c < 2; ++c) { // (all under 150 Hz: the low and the middle of a filter whose high is what stays)
                const double v3 = before[c] - low2[c], v1 = lowG[0] * low1[c] + lowG[1] * v3, v2 = low2[c] + lowG[1] * low1[c] + lowG[2] * v3;
                low1[c] = 2 * v1 - low1[c]; low2[c] = 2 * v2 - low2[c]; under1[c] = v2 + std::sqrt(2.0) * v1;
            }
            // (the kick's own part: what the two sides have together, at each as much as the kick stands there since it began)
            const double mid = 0.5 * (under1[0] + under1[1]), side = 0.5 * (under1[0] - under1[1]); both += mid * mid; one += mid * side;
            const double at = std::clamp(one / std::max(1e-12, both), -1.0, 1.0), lean1 = std::copysign(std::max(0.0, std::fabs(at) - 0.2) / 0.8, at);
            less[0] = aside * mid * (1 + lean1); less[1] = aside * mid * (1 - lean1);
        } else aside = low1[0] = low1[1] = low2[0] = low2[1] = both = one = 0;
        const d4 add { low - dc[0] - less[0], low - dc[1] - less[1], low - dc[0] - less[0], low - dc[1] - less[1] };
        const double og = cut.next() * last.v;
        for (int k = 0; k < h; ++k) {
            y[k] = y[k] + add;
            y[k] = y[k] * og;
        }
        // (under 0.7 the clip is a straight line, whose mean over a step is its middle)
        const d4 high = simd::sel(simd::abs(y[0]) > simd::abs(y[h - 1]), simd::abs(y[0]), simd::abs(y[h - 1]));
        if (clipped || simd::any(!(high < Safe::AT))) {
            for (int k = 0; k < h; ++k) y[k] = clip.run(Safe(), curve::hold(y[k], 16));
            clipped = simd::any(high >= Safe::AT);
        } else for (int k = 0; k < h; ++k) { const d4 v = y[k]; y[k] = 0.5 * (v + d4 { clip.last[0], clip.last[1], v[0], v[1] }); clip.last = d4 { v[2], v[3], 0, 0 }; clip.known = false; }
        f4 t[4] {};
        for (int k = 0; k < h; ++k) { const f4 v = simd::tof(y[k]); t[2 * k] = f4 { v[0], v[1], u[2 * k][2], u[2 * k][3] }; t[2 * k + 1] = f4 { v[2], v[3], u[2 * k + 1][2], u[2 * k + 1][3] }; }
        const f4 o = up.down(t);
        for (int c = 0; c < 2; ++c) { out[c] = o[c] == o[c] ? std::clamp(double(o[c]), -1.0, 1.0) : double(o[c]); dryOut[c] = double(o[c + 2]); }
    }
};
} // namespace

float unset(int q) {
    constexpr float AT[COUNT] = { 0, 17, 54, 50, 0, 0, 0, 38, 0, 50, 100, 60, 50 };
    return q < 0 || q >= COUNT ? 0 : AT[q];
}
bool steps(int q) { return q == KIND || q == NOTE || q == KEY || q == GLUE || q >= COUNT; }
int late(double sr) { return sr > 50000 ? 2 : 4; }
double shape(int kind, double x) { return with(kind, [&](const auto& c) { return c.f(curve::all(x + LEAN[kind]))[0] - c.f(curve::all(LEAN[kind]))[0]; }); }
} // namespace mortar
std::unique_ptr<fxl::Fx> fxl::makeMortar() { return std::unique_ptr<Fx>(new mortar::Mortar()); }
} // namespace s88
