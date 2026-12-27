// MORTAR (docs/MORTAR.md). A sample goes: up to four times the rate; drive; punch; crunch; damp; the low tone joins; glue; output and
// the last clip; down. One Over4 up and one down (Shaper.h), so it is as late whatever is on, and the dry goes through the same two
// filters beside it.
//
//   punch     how loud the drum stands as it comes in (Stands: not its waves). The attack is how far that is over one that is slow to
//             rise, the sustain how far one that is slow to fall stands over the first. Both are ratios, so any level will do
//   under     a resonance (Low) that the kit's own low end strikes, in the same sample. A band-pass has a real part that is never
//             under nothing: what it adds to a tone is never against it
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

// ================================================================== the low note
// A two-pole band-pass on its note, that rings for as long as Ring says and is struck by the middle of the kit. How much of the kit
// goes in is a weight, 0..1, that nothing decides: how far a quick follower of the low end stands over a slow one, times how far its
// pitch falls, times how much of the sound it is, times how deep. While it is fed, it is held by what feeds it (FED), and so is as
// high at once with a long ring as with a short one; then it is let go and rings by itself.
class Low {
public:
    double re = 0, high = 0; // (now: the note, and how high its swing is)
    void prepare(double rate, int every) {
        sr = rate; ctl = every;
        const double t = s88m::tan(TAU / 2 * LOWS / sr); a1 = 1 / (1 + t * (t + std::sqrt(2.0))); a2 = t * a1; a3 = t * a2;
        hold1 = int(0.012 * sr); fall = 1 - part(0.02, sr); lately = part(0.006, sr); near1 = part(0.002, sr);
        const double s = sr / ctl; up = part(0.05, s); down = part(SINKS, s); fUp = part(0.02, s); fDown = part(0.05, s); onset = 1 - part(0.1, s); soft = part(0.002, s); mild = part(0.003, s); gone = part(0.025, s); long1 = 1 - part(1.5, s);
        reset();
    }
    void reset() { s1 = s2 = e = slowE = full = q1 = q2 = w = wide1 = wide2 = b1 = b2 = most = own = size = shift = turn = minds = on = re = high = 0; pitch = LOWS; held = 0; with = 1; fed.go(0, 1, true); tall.go(0, 1, true); set(); }
    // the time it slept, for what is slower than that
    void still() { s1 = s2 = q1 = q2 = wide1 = wide2 = b1 = b2 = re = high = 0; } // (what sounds, gone)
    void slept(double samples) { const double k = s88m::exp(-samples / (1.5 * sr)); most *= k; own *= k; on *= s88m::exp(-samples / (0.1 * sr));
        const double q = s88m::exp(-samples / (0.02 * sr)); e *= q; full *= q; slowE *= s88m::exp(-samples / (SINKS * sr)); pitch = LOWS + (pitch - LOWS) * q; }
    bool rings() const { return high > 1e-6; }
    // every CTL samples: what to be, and how much goes in
    void slow(double hz, double t60) {
        const double r = (e + 1e-3) / (slowE + 1e-3); slowE += (e - slowE) * (e > slowE ? up : down);
        const double f = LOWS * std::sqrt((q1 + 1e-14) / (q2 + 1e-14)); pitch += (f - pitch) * (f > pitch ? fUp : fDown); // (the filter's two states are as f to LOWS)
        // (in a roll the drum before still sounds: a pitch that has gone up tells of the next one too)
        on = std::max(ease((r * std::clamp(f / pitch, 1.0, 1.25) - 1.4) / 0.3), on * onset); if (on < 1e-9) on = 0;
        const double want = on * ease((pitch / f - 1.1) / 0.15) * ease((e / (full + 1e-9) - 0.55) / 0.25) * ease((130 - f) / 35) * ease((r - 0.6) / 0.3); // (and the last: a drum that has stopped holds nothing)
        // (which way the two stand is asked while what sounds is low, and not of a snare)
        minds += (ease((170 - f) / 40) - minds) * mild; if (minds < 1e-9) minds = 0;
        w += (want - w) * soft; if (w < 1e-9) w = 0;
        fed.go(w, ctl, false);
        most = std::max(e * w, most * long1); own = std::max(size, own * long1); size = 0; if (most < 1e-12) most = 0; if (own < 1e-12) own = 0;
        if (w > 0 || high > 0) {
            // (what is held back is let go: it does not come again when the drum has stopped)
            const double keep = 1 - std::max(0.0, 1 - 2 * with) * gone; b1 *= keep; b2 *= keep;
            tall.go(tall.end + ((own > 1e-9 ? std::min(8.0, most / own) : 0) - tall.end) * mild, ctl, false);
        } else tall.stop();
        note = hz; ring = t60; set();
        for (double* v : { &s1, &s2, &e, &slowE, &full, &q1, &q2, &wide1, &wide2, &b1, &b2 }) if (std::fabs(*v) < 1e-18) *v = 0;
    }
    void run(double x) {
        const double v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3, a = std::fabs(v2);
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; q1 += (v1 * v1 - q1) * lately; q2 += (v2 * v2 - q2) * lately;
        if (a >= e) { e = a; held = hold1; } else if (held > 0) --held; else e *= fall;
        full = std::max(std::fabs(x), full * fall);
        const double in = fed.next(), grow = tall.next();
        if (!(in > 0) && b1 == 0 && b2 == 0) { re = high = 0; return; }
        // (trapezoids: the same real part as in the air, at any rate)
        const double feed = in * open, u = 1 / (1 + g * (g + damp + feed)), d3 = feed * x - b2, y1 = u * (b1 + g * d3), y2 = b2 + g * y1; b1 = 2 * y1 - b1; b2 = 2 * y2 - b2;
        // the drum round the note, wider: which way the two stand
        const double d4 = WIDE * x - wide2, z1 = wide * (wide1 + g * d4), z2 = wide2 + g * z1; wide1 = 2 * z1 - wide1; wide2 = 2 * z2 - wide2;
        const double sq = y1 * y1 + y2 * y2, h = std::sqrt(sq); size = std::max(size, h);
        const double much = 1 / (sq * std::max(grow, 1e-9) + 1e-12); turn = (y1 * z2 - y2 * z1) * much;
        // (where this is under -1 the two are lower than the drum alone: the note steps back before)
        with += (1 - minds * (1 - ease((2 * (y1 * z1 + y2 * z2) * much + BACK) / SOFT)) - with) * near1;
        const double tall1 = grow * with; re = y1 * tall1; high = h * tall1;
    }
private:
    static constexpr double LOWS = 500, SINKS = 0.025, WIDE = 2, FED = 0.005, BACK = 0.6, SOFT = 0.3;
    static double ease(double x) { x = std::clamp(x, 0.0, 1.0); return x * x * (3 - 2 * x); }
    void set() { // (its pitch leans to where the drum turns, for as long as there is one: the two do not come apart while they are of a height)
        shift = std::clamp(60 * turn * minds, -30.0, 40.0); // (what dies soon turns slower than it would: so it is set higher by as much)
        const double dies = std::log(1000.0) / TAU / ring, hz = std::clamp(std::sqrt(note * note + dies * dies) + shift, 20.0, 240.0), x = TAU / 2 * hz / sr, by = 1 / (TAU / 2 * hz);
        g = x * (1 + x * x / 3); damp = std::log(1000.0) / ring * by; open = 1 / (TAU / 2 * note * FED); wide = 1 / (1 + g * (g + WIDE));
    }
    double sr = 48000, a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0, e = 0, slowE = 0, full = 0, fall = 0, lately = 0, q1 = 0, q2 = 0, pitch = LOWS, on = 0, w = 0; int ctl = 4, held = 0, hold1 = 0;
    double up = 0, down = 0, fUp = 0, fDown = 0, onset = 0, soft = 0, mild = 0, gone = 0, long1 = 0;
    double note = 55, ring = 1, shift = 0, turn = 0, minds = 0, g = 0, damp = 0, open = 0, wide = 0, wide1 = 0, wide2 = 0, with = 1, near1 = 0, b1 = 0, b2 = 0, size = 0, most = 0, own = 0; Way fed, tall;
};

// How loud a drum is, and not how its waves go: the most of the last 32 ms, which is a whole wave of the lowest drum, smoothed on its
// way down. It meets a hit at once. OVER: that a stroke stands over all that was in that time, if only just.
struct Stands {
    static constexpr int CELLS = 13;
    void prepare(double s) { long1 = std::max(1, int(0.0025 * s + 0.5)); eases = part(0.009, s); soon = 1 - part(0.004, s); }
    void calm() { for (double& c : cell) c = 0; now = old = most = mid = is = over = 0; }
    void hear(double a) { if (a > now) { now = a; if (a > is) is = mid = most = a; } }
    void slow() {
        over = std::max(over * soon, std::clamp((now / (old + 3e-4) - 1.2) / 0.4, 0.0, 1.0)); if (over < 1e-9) over = 0;
        if (++at >= long1) { at = 0; cell[spot] = now; spot = (spot + 1) % CELLS; now = 0; old = 0; for (double c : cell) old = std::max(old, c); if (old < 1e-12) old = 0; }
        most = std::max(old, now); mid += (most - mid) * eases; is += (mid - is) * eases; if (is < 1e-12) is = mid = 0;
    }
    double cell[CELLS] = {}, now = 0, old = 0, most = 0, mid = 0, is = 0, over = 0, eases = 1, soon = 0; int at = 0, spot = 0, long1 = 1;
};
} // namespace

// ================================================================== the effect
namespace {
class Mortar final : public fxl::Fx {
public:
    void prepare(double rate) override {
        sr = rate; up.prepare(sr); times = up.times; fast = sr * times; ctl = sr > 50000 ? 8 : 4;
        low.prepare(sr, ctl);
        easy = 1 - s88m::exp(-TICK / (0.004 * sr)); easyOut = 1 - s88m::exp(-TICK / (0.010 * sr));
        stands.prepare(sr / ctl); up2 = part(0.018, sr / ctl); fall3 = 1 - part(0.4, sr / ctl);
        soon = 1 - s88m::exp(-ctl / (0.0004 * sr));
        topA = float(1 - s88m::exp(-TAU * 900 / fast)); dampA = float(1 - s88m::exp(-TAU * 5000 / fast)); dcA = part(1 / (TAU * 5), sr);
        keyA = part(1 / (TAU * 90), sr); pkFall = 1 - part(0.06, sr); msK = part(0.01, sr);
        glueUp = 1 - s88m::exp(-ctl / (0.027 * sr)); glueDown = 1 - s88m::exp(-ctl / (0.14 * sr));
        slide = 1 - s88m::exp(-ctl / (0.022 * sr)); anew = 1 - s88m::exp(-ctl / (0.002 * sr));
        reset();
    }
    void reset() override { met = false; calm(); }
    void missed() override { if (met) reset(); } // (nobody heard it for a while: an old kick must not ring on when it is turned up)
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
                for (int i = 0; i < n; ++i) { dry[0][i] = xl[i]; dry[1][i] = xr[i]; yl[i] = yr[i] = 0; if (sink) { sink->pushKeySample(0); sink->pushSample1(0); } }
                kind = want; begin(p); slept += n;
                return;
            }
            asleep = false; begin(p); settle(p, c); wake();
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
            sample(x, e, d);
            for (int k = 0; k < 2; ++k) dry[k][i] = float(d[k]);
            yl[i] = float(e[0]); yr[i] = float(e[1]);
            most = std::max(most, std::max(std::fabs(yl[i]), std::fabs(yr[i])));
            if (!std::isfinite(yl[i]) || !std::isfinite(yr[i])) { calm(); begin(p); yl[i] = dry[0][i] = float(x[0]); yr[i] = dry[1][i] = float(x[1]); most = 1; }
        }
        up.flush(); if (std::fabs(punch) < 1e-20) punch = 0;
        for (f4* s : { &topS, &dampS, &dampT }) *s = simd::sel(simd::abs(*s) < 1e-20f, f4 {}, *s);
        // (nothing in, nothing out, and no tone on its way: it stops)
        quiet = in <= 1e-7f && most < 2e-7f && !low.rings() ? quiet + n : 0;
        if (quiet > int(0.25 * sr)) { const double was = e3, cut1 = gr; const Low l = low; const int b = beat, at = stands.at; calm(); e3 = was; gr = cut1; low = l; low.still(); beat = b; stands.at = at; asleep = true; quiet = 1; slept = 0; }
    }

private:
    double sr = 48000, fast = 192000; int times = 4, ctl = 4;
    Over4 up; Mean drive, crunch, clip; Low low;
    float dry[2][256] = {};
    double sm[COUNT] = {}, easy = 1, easyOut = 1, swap = 1; int kind = 0, tick = 0, quiet = 0, beat = 0; double slept = 0, midiNow = -1, damped = -1;
    bool other = false, shapes = false; double drove = -1, leveled = 1, gritted = -1, gritEven = 1;
    bool tuned = false, clipped = false, met = false, fresh = true, moving = false, asleep = false;
    Way into, level, rest, wet, bite, grit, dull, last, glued, thr;
    double attack = 0, sustain = 0, lean = 0, gritLean = 0, gritRest = 0; bool drives = false, crunches = false, dulls = false, listens = false;
    // punch
    Stands stands; double e2 = 0, e3 = 0, up2 = 0, fall3 = 0, soon = 1, punch = 0; Way push;
    // the filters at the high rate, and what is left of a leaning curve
    f4 topS {}, dampS {}, dampT {}; float topA = 0, dampA = 0; double dc[2] = {}, dcA = 0;
    // glue
    double keyA = 0, key[2] = {}, before[2] = {}, pk = 0, ms = 0, pkFall = 0, msK = 0, gr = 0, lift = 0, made = 0, glueUp = 0, glueDown = 0; Way cut;
    double note = 55, tone = 55, ring = 1, slide = 0, anew = 0; Way under, bend;
    TapGrSink* sink = nullptr; int sinkAt = 0;

    void begin(const float* p) { for (int q = 0; q < COUNT; ++q) sm[q] = double(p[q]); fresh = true; tick = 0; }
    void calm() {
        up.reset(); drive.calm(lean); crunch.calm(gritLean); clip.calm(0); low.reset();
        stands.calm(); e2 = e3 = punch = 0; push.go(1, 1, true); cut.go(1, 1, true);
        topS = dampS = dampT = f4 {}; dc[0] = dc[1] = key[0] = key[1] = before[0] = before[1] = pk = ms = gr = 0;
        quiet = 0; beat = 0; asleep = false; fresh = true; damped = -1;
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
        const double song = p[KEY] >= 50 ? c.keyPc : -1, at = std::floor(lin(double(p[NOTE]), 24, 48) + 0.5) + 128 * song;
        if (at != midiNow || c.tune || tuned) { midiNow = at; tuned = c.tune; double midi = at - 128 * song;
            if (song >= 0) { int d = (c.keyPc - int(midi)) % 12; if (d < 0) d += 12; if (d > 6) d -= 12; midi += d; }
            if (c.tune) midi = double(c.tune[std::clamp(int(midi), 0, 127)]);
            note = std::clamp(440 * s88m::exp((midi - 69) * 0.05776226504666211), 20.0, 200.0); }
        if (fresh || !listens) tone = note;
        if (!moved) { if (moving) { moving = false; for (Way* a : ways) a->stop(); parts(); } return; }
        for (Way* a : ways) a->stop();
        moving = true;
        auto go = [&](Way& a, double x) { a.go(x, TICK, fresh); };
        const double* v = sm;
        // (over its first 3 dB the curve comes in beside the sound as it is, so none is none)
        const double db = lin(v[DRIVE], 0, 40), g = gain(db) * INTO[kind];
        const bool now = fresh || other;
        if (now) { lean = LEAN[kind]; drive.calm(lean); }
        if (now || db != drove) { drove = db; with(kind, [&](const auto& q) { rest.go(q.f(curve::all(lean))[0], TICK, now); leveled = evened(q, USUAL, g, lean); return 0; }); }
        level.go(leveled, TICK, now); into.go(g, TICK, now); go(wet, std::min(1.0, db / 3));
        attack = lin(v[ATTACK], -12.5, 12.5); sustain = lin(v[SUSTAIN], -25, 25);
        shapes = attack != 0 || sustain != 0;
        const double k = u01(v[CRUNCH]), cg = gain(8 + 20 * k);
        if (k != gritted) { gritted = k; gritEven = evened(curve::Diode(), USUAL_TOP, cg, 0.25); }
        gritLean = 0.25; gritRest = curve::Diode::f(curve::all(gritLean))[0]; if (fresh) crunch.calm(gritLean);
        go(bite, cg); go(grit, gain(2.5 * k) * std::min(1.0, 1.6 * k) * gritEven); go(top, 1 - std::min(1.0, 1.6 * k));
        // (2.5 dB: what the hats lose to the snare, when both are bent as one)
        if (v[DAMP] != damped) { damped = v[DAMP]; dullTo = shelf(lin(damped, 0, 10)); }
        go(dull, dullTo);
        go(bend, std::min(4.0, db / 4)); go(under, lin(v[UNDER], 0, 1.5));
        ring = lg(v[RING], 0.04, 4);
        go(glued, u01(v[GLUE])); go(thr, lin(v[THRESHOLD], -40, 0));
        go(last, gain(lin(v[OUTPUT], -25, 25))); lift = -std::max(-6.0, down(-18, thr.end)); if (fresh) { made = glued.end > 0 ? lift : 0; cut.go(gain(made * glued.end), 1, true); }
        fresh = other = false; parts();
    }
    // which parts are at work: also when a setting has come to rest, so that one turned to nothing costs nothing
    void parts() {
        drives = wet.end > 0 || wet.v > 0; crunches = grit.end > 0 || grit.v > 0 || top.end < 1 || top.v < 1;
        dulls = dull.end < 1 || dull.v < 1; listens = under.end > 0 || under.v > 0;
        if (!listens) low.reset();
    }
    // what each of the two shelves leaves of what is over 5 kHz, so that the two take DB at 10 kHz
    double shelf(double db) const {
        const double w = TAU * 10000 / fast, a = double(dampA), b = 1 - a, c = s88m::cos(w), n = 1 - 2 * b * c + b * b;
        const double lr = a * (1 - b * c) / n, li = -a * b * s88m::sin(w) / n, hr = 1 - lr, A = hr * hr + li * li, B = lr * hr - li * li, C = lr * lr + li * li - gain(-db);
        return std::clamp((std::sqrt(std::max(0.0, B * B - A * C)) - B) / A, 0.0, 1.0);
    }
    // it slept: what is slower than the quarter of a second that it waited goes on from where it would be
    void wake() {
        e3 *= s88m::exp(-slept / (0.4 * sr)); gr *= s88m::exp(-slept / (0.14 * sr)); low.slept(slept);
        cut.go(gain((gr + made) * glued.v), 1, true);
        if (shapes) { double rises; punch = shaped(rises); push.go(gain(punch), 1, true); }
        // (and what is counted goes on as if it had not)
        const int cell = stands.long1 * ctl, n = (stands.at * ctl + ctl - 1 - beat + int(std::fmod(slept, double(cell)))) % cell; stands.at = n / ctl; beat = ctl - 1 - n % ctl; tick = 0;
    }
    double dullTo = 1;
    Way top; Way* const ways[13] = { &into, &level, &rest, &wet, &bite, &grit, &top, &dull, &last, &glued, &thr, &under, &bend };
    static double down(double x, double t) { const double o = x - t; return o < -4 ? 0 : o > 4 ? -0.6 * o : -0.6 * (o + 4) * (o + 4) / 16; } // (2.5:1, a soft knee of 8 dB)

    // how much louder it is to be, in dB, by where the three followers stand
    double shaped(double& rises) const {
        const double eps = 3e-4, e1 = stands.is; rises = e1 > 0 ? s88m::log((e1 + eps) / (e2 + eps)) : 0;
        return attack * (1 - s88m::exp(-std::max(0.0, rises) / 0.7)) + sustain / 25 * std::clamp(s88m::log((e3 + eps) / (e1 + eps)) * LOG_DB, 0.0, 25.0);
    }
    // every four samples: what is worked out in logarithms
    void slow() {
        stands.slow(); const double e1 = stands.is; e2 = e1 > e2 ? e2 + (e1 - e2) * up2 : e1; e3 = std::max(e1, e3 * fall3); if (e3 < 1e-12) e2 = e3 = 0;
        if (!shapes && std::fabs(punch) < 1e-3) { punch = 0; if (push.v != 1) push.go(1, ctl, false); else push.stop(); }
        else {
        double rises; const double to = shaped(rises);
        punch += (to - punch) * soon;
        // (a new hit is what the rest is measured by, more than the one before it was)
        const double fresh1 = std::max(stands.over, std::clamp((rises - 0.5) / 0.7, 0.0, 1.0)); if (fresh1 > 0) e3 += (e1 - e3) * fresh1 * anew;
        push.go(gain(punch), ctl, false);
        }
        if (glued.v > 0 || gr < -1e-3) {
            const double lv = LOG_DB / 4 * s88m::log((pk + 1e-9) * (pk + 1e-9) * (ms + 1e-12)), want = glued.v > 0 ? down(lv, thr.v) : 0;
            gr += (want - gr) * (want < gr ? glueUp : glueDown);
        } else gr = 0;
        if (std::fabs(gr) < 1e-12) gr = 0;
        // (what it gives back moves as what it takes: neither runs ahead when Threshold is turned)
        if (glued.v > 0) { made += (lift - made) * (lift > made ? glueUp : glueDown); if (std::fabs(lift - made) < 1e-6) made = lift; } else if (made != 0) { made -= made * glueDown; if (std::fabs(made) < 1e-6) made = 0; }
        cut.go(gain((gr + made) * glued.v), ctl, false);
        if (listens) { tone += (note - tone) * slide; low.slow(tone, ring); }
    }

    void sample(const double came[2], double out[2], double dryOut[2]) {
        const double x[2] = { std::clamp(came[0], -4.0, 4.0), std::clamp(came[1], -4.0, 4.0) }; // (one wild number is not remembered)
        stands.hear(std::max(std::fabs(x[0]), std::fabs(x[1])));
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
            for (double& q : dc) if (std::fabs(q) < 1e-15) q = 0;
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
        // the note, struck by the middle of the kit as it now stands, and driven as the kit is, no lower for that
        double deep = 0;
        if (listens) {
            low.run(0.5 * (before[0] + before[1])); deep = low.re;
            const double b = bend.v * bend.v; if (b > 0 && low.high > 0) { const double s = deep / low.high; deep *= std::sqrt((1 + b) / (1 + b * s * s)); }
            deep *= under.v;
        }
        if (sink) { sink->pushKeySample(float(deep)); sink->pushSample1(float(gr * glued.v)); }
        const d4 add { deep - dc[0], deep - dc[1], deep - dc[0], deep - dc[1] };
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
    constexpr float AT[COUNT] = { 0, 15, 54, 50, 0, 0, 0, 38, 0, 50, 100, 60, 50 };
    return q < 0 || q >= COUNT ? 0 : AT[q];
}
bool steps(int q) { return q == KIND || q == NOTE || q == KEY || q == GLUE || q >= COUNT; }
int late(double sr) { return sr > 50000 ? 2 : 4; }
double shape(int kind, double x) { return with(kind, [&](const auto& c) { return c.f(curve::all(x + LEAN[kind]))[0] - c.f(curve::all(LEAN[kind]))[0]; }); }
} // namespace mortar
std::unique_ptr<fxl::Fx> fxl::makeMortar() { return std::unique_ptr<Fx>(new mortar::Mortar()); }
} // namespace s88
