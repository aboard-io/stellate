// s88furnace: FURNACE (docs/FURNACE.md). Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "Furnace.h"
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <limits>
#include <thread>
#include <vector>
using namespace s88;
using namespace s88::furnace;
typedef std::vector<float> V;
static std::atomic<int> bad { 0 };
static void check(bool ok, const char* what, double got = 0) { if (!ok) { ++bad; std::printf("FAILED %s: %g\n", what, got); } }
struct P { float p[insertCapacity]; P() { for (int q = 0; q < insertCapacity; ++q) p[q] = unset(q); } float& operator[](int q) { return p[q]; } float& stage(int i, int q) { return p[STAGES + i * EACH + q]; } };
static float list(int k, int many) { return 100.f * float(k) / float(many - 1); }
struct Dice { uint32_t r = 77; double operator()() { r = r * 1664525u + 1013904223u; return double(r >> 8) / double(1 << 24); } };
struct Two { V l, r; Two(int n = 0) : l(size_t(n)), r(size_t(n)) {} int n() const { return int(l.size()); } };
static double rms(const V& v, int a = 0, int b = -1) { if (b < 0) b = int(v.size()); double s = 0; for (int i = a; i < b; ++i) s += double(v[size_t(i)]) * double(v[size_t(i)]); return std::sqrt(s / std::max(1, b - a)); }
static double dB(double x) { return 20 * std::log10(x + 1e-12); }
typedef std::function<void(P&, int)> Turn; // (before the block that begins at a sample)
static Two run(P p, const Two& in, double sr = 48000, int block = 128, const Turn& turn = nullptr, int note = -1, const V* key = nullptr) {
    auto f = fxl::makeFurnace(); f->prepare(sr); Two o(in.n()); FxCtx c; c.note = note;
    for (int i = 0; i < in.n(); i += block) {
        const int n = std::min(block, in.n() - i); if (turn) turn(p, i);
        c.side = key ? &(*key)[size_t(i)] : nullptr; V a(in.l.begin() + i, in.l.begin() + i + n), b(in.r.begin() + i, in.r.begin() + i + n);
        f->process(p.p, a.data(), b.data(), &o.l[size_t(i)], &o.r[size_t(i)], n, c);
    }
    return o;
}
static Two slot(InsertSlot s, const Two& in, double sr = 48000) {
    InsertProc pr; pr.prepare(sr); pr.provisionLib(INS_FURNACE); Two o = in; Clock k;
    for (int i = 0; i < in.n(); i += 128) pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], std::min(128, in.n() - i), k, 1);
    return o;
}
static InsertSlot fresh() { InsertSlot s; s.type = INS_FURNACE; for (int q = 0; q < insertCapacity; ++q) s.p[q] = insertUnset(s.type, q); return s; }
static Two sine(double hz, double a, int n, double sr = 48000) { Two t(n); for (int i = 0; i < n; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(a * std::sin(2 * M_PI * hz * i / sr)); return t; }
// struck notes over a bass, the two sides not the same
static Two music(int n, double sr = 48000) {
    Two t(n); Dice d; double a = 0, b = 0, low = 0;
    for (int i = 0; i < n; ++i) {
        const double s = i / sr, beat = std::fmod(s, 0.25), hit = std::exp(-beat * 14), w = d() * 2 - 1; low += (w - low) * 0.2;
        a = 0.22 * hit * std::sin(2 * M_PI * 220 * s) + 0.12 * std::sin(2 * M_PI * 55 * s) + 0.10 * hit * low; b = 0.16 * hit * std::sin(2 * M_PI * 330 * s) + 0.12 * std::sin(2 * M_PI * 55 * s) + 0.08 * hit * w;
        t.l[size_t(i)] = float(a); t.r[size_t(i)] = float(b);
    }
    return t;
}
static double bin(const V& v, int from, int n, double hz, double sr) { double re = 0, im = 0; for (int i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * i / n), p = 2 * M_PI * hz * i / sr; re += w * double(v[size_t(from + i)]) * std::cos(p); im += w * double(v[size_t(from + i)]) * std::sin(p); } return std::sqrt(re * re + im * im) * 4 / n; }

static void off() {
    const Two in = music(24000);
    for (int k = 0; k < 2; ++k) { InsertSlot s = fresh(); if (k) s.mix = 0; else s.type = INS_OFF; const Two o = slot(s, in); check(!std::memcmp(o.l.data(), in.l.data(), size_t(in.n()) * 4) && !std::memcmp(o.r.data(), in.r.data(), size_t(in.n()) * 4), "off is bit for bit"); }
    // turned off as it plays: soon the same bits again
    InsertProc pr; pr.prepare(48000); pr.provisionLib(INS_FURNACE); InsertSlot s = fresh(); Two o = in; Clock k; int last = -1;
    for (int i = 0; i + 128 <= in.n(); i += 128) { s.mix = i < 9000 ? 100 : 0; pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], 128, k, 1); }
    for (int i = 0; i < in.n() - 128; ++i) if (o.l[size_t(i)] != in.l[size_t(i)]) last = i;
    check(last < 9000 + 9600, "off again within 0.2 s", last);
    const Two z = run(P(), Two(48000)); check(rms(z.l) == 0 && rms(z.r) == 0, "silence in, silence out", rms(z.l));
}
static void lateness() {
    for (double sr : { 44100.0, 48000.0, 96000.0 }) {
        P p; p.stage(0, ON) = 0; const Two in = sine(1000, 0.1, int(sr / 2), sr), o = run(p, in, sr);
        // the turn of a tone's phase, in samples
        double re = 0, im = 0, r0 = 0, i0 = 0; for (int i = int(sr / 4); i < int(sr / 2); ++i) { const double w = 2 * M_PI * 1000 * i / sr; re += double(o.l[size_t(i)]) * std::cos(w); im += double(o.l[size_t(i)]) * std::sin(w); r0 += double(in.l[size_t(i)]) * std::cos(w); i0 += double(in.l[size_t(i)]) * std::sin(w); }
        double turn = std::atan2(re, im) - std::atan2(r0, i0); const double got = -turn / (2 * M_PI * 1000) * sr;
        std::printf("late at %.0f: %.3f, said %d\n", sr, got, late(sr)); check(std::fabs(got - late(sr)) < 0.4, "late as it says", got);
        // half and half with its dry: no comb
        for (double hz : { 100.0, 1000.0, 5000.0, 12000.0 }) {
            InsertSlot s = fresh(); s.p[STAGES + ON] = 0; s.mix = 50; const Two t = sine(hz, 0.1, int(sr / 2), sr), a = slot(s, t, sr); s.mix = 100; const Two b = slot(s, t, sr);
            const double g = dB(rms(a.l, int(sr / 4)) / rms(b.l, int(sr / 4))); check(std::fabs(g) < 0.1, "half dry stands in phase", g);
        }
    }
}
static void apart() { // the three bands add up, and to the dry that goes beside them
    P p; p[JOIN] = list(BANDS, JOINS); for (int i = 0; i < 3; ++i) p.stage(i, ON) = 0; p[CLIP] = 0;
    double worst = 0; for (double hz = 40; hz < 11000; hz *= 1.3) { const Two t = sine(hz, 0.1, 24000), o = run(p, t); worst = std::max(worst, std::fabs(dB(rms(o.l, 12000) / rms(t.l, 12000)))); }
    std::printf("bands, flat within %.3f dB\n", worst); check(worst < 0.15, "the bands add up flat", worst);
    InsertSlot s = fresh(); std::copy_n(p.p, insertCapacity, s.p); const Two t = music(24000); const Two a = slot(s, t); s.mix = 50; const Two b = slot(s, t); double e = 0; for (int i = 12000; i < 24000; ++i) e = std::max(e, double(std::fabs(a.l[size_t(i)] - b.l[size_t(i)]))); check(e < 5e-3, "the bands' dry turns as they do", e);
}
static void pieces() {
    for (int j = 0; j < JOINS; ++j) { P p; p[JOIN] = list(j, JOINS); p[FEED] = 40; p[RATIO] = 50; p[MOVEAMOUNT] = 70; const Two t = music(12000), a = run(p, t, 48000, 256), b = run(p, t, 48000, 37); check(a.l == b.l && a.r == b.r, "the same in pieces of any length", j); }
}
static void sides() { // the same on both sides stays so; changed over, it comes out changed over
    for (int c = 0; c < CURVES; ++c) for (int f = 0; f < FILTERS; ++f) {
        P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, FILTER) = list(f, FILTERS); p[FEED] = 30; Two t = music(6000), m = t, x = t; m.r = m.l; std::swap(x.l, x.r);
        if (c == NOISE) continue; // (wide on purpose)
        const Two a = run(p, m), b = run(p, t), d = run(p, x); check(a.l == a.r, "mono stays mono", c * 100 + f); double e = 0; for (int i = 0; i < t.n(); ++i) e = std::max(e, double(std::fabs(b.l[size_t(i)] - d.r[size_t(i)]))); check(e < 1e-6, "left and right alike", e);
    }
}
// any settings, any automation, any sound: bounded, no NaN, and it is itself again afterwards
static void anything(double sr, int seed, int many) {
    Dice d; d.r = uint32_t(seed); float most = 0;
    for (int go = 0; go < many; ++go) {
        P p; const int n = int(sr * 1.2); Two t(n); const int kind = go % 5;
        for (int i = 0; i < n; ++i) { const double w = 2 * d() - 1; t.l[size_t(i)] = float(kind == 0 ? w : kind == 1 ? (i / 300 % 2 ? 1 : -1) : kind == 2 ? 3 * w : kind == 3 ? std::sin(i * 0.02) : i < n / 4 ? w : 0); t.r[size_t(i)] = float(kind == 1 ? 1 : 2 * d() - 1); }
        auto all = [&](P& q) { for (int k = 0; k < COUNT; ++k) { const double u = d(); q[k] = float(u < 0.2 ? 0 : u > 0.8 ? 100 : (u - 0.2) / 0.6 * 100); } if (go % 2) q[FEED] = 100; q[CLIP] = go % 3 ? 100 : 0; };
        all(p); const bool wild = go % 4 == 3; int next = 0; auto f = fxl::makeFurnace(); f->prepare(sr); FxCtx c; float a[128], b[128];
        for (int i = 0; i + 128 <= n; i += 128) {
            if (wild && i >= next) { all(p); next = i + int(d() * 3000); }
            f->process(p.p, &t.l[size_t(i)], &t.r[size_t(i)], a, b, 128, c);
            for (float* s : { a, b }) for (int k = 0; k < 128; ++k) { if (!std::isfinite(s[k]) || std::fabs(s[k]) > 12) { check(false, "bounded", double(s[k])); return; } if (go % 3 && !wild) most = std::max(most, std::fabs(s[k])); }
        }
        // back to where it starts, with music: what a new one gives
        const Two m = music(int(sr * 2)); P st; Two o(m.n()); for (int i = 0; i + 128 <= m.n(); i += 128) { V x(m.l.begin() + i, m.l.begin() + i + 128), y(m.r.begin() + i, m.r.begin() + i + 128); f->process(st.p, x.data(), y.data(), &o.l[size_t(i)], &o.r[size_t(i)], 128, c); }
        const Two w = run(st, m, sr); const double g = dB(rms(o.l, m.n() * 3 / 4, m.n() - 128) / rms(w.l, m.n() * 3 / 4, m.n() - 128)); check(std::fabs(g) < 0.1, "itself again after anything", g);
    }
    check(most <= 1.001f, "with the clip on, under 0 dB", double(most)); std::printf("anything at %.0f: %d settings, highest with the clip %.3f\n", sr, many, double(most));
}
static void ill() { // a NaN, an infinity and a huge number come in
    Two t = music(48000); t.l[5000] = std::numeric_limits<float>::quiet_NaN(); t.r[9000] = std::numeric_limits<float>::infinity(); t.l[12000] = 1e30f; P p; p[FEED] = 60;
    const Two o = run(p, t), w = run(p, music(48000)); bool fine = true; for (float v : o.l) fine = fine && std::isfinite(v); check(fine, "a NaN in, none out"); check(std::fabs(dB(rms(o.l, 40000) / rms(w.l, 40000))) < 0.5, "and it goes on");
}
// every setting thrown from one end to the other and back under a low tone: how far the sound breaks, beside what it does at rest
static void clicks() {
    const Two t = sine(110, 0.2, 48000); double worst = 0; int which = -1;
    auto bend = [](const Two& o, int a, int b) { double m = 0; for (int i = std::max(a, 4); i < b; ++i) { const double x[5] = { double(o.l[size_t(i)]), double(o.l[size_t(i - 1)]), double(o.l[size_t(i - 2)]), double(o.l[size_t(i - 3)]), 0 }; m = std::max(m, std::fabs(x[0] - 3 * x[1] + 3 * x[2] - x[3])); } return m; };
    for (int mode = 0; mode < 3; ++mode) for (int q = 0; q < COUNT; ++q) {
        P p; if (mode == 1) { p[JOIN] = list(ROW, JOINS); p[FEED] = 40; p[TONE] = 70; p.stage(0, FILTER) = list(LP, FILTERS); p.stage(1, FILTER) = list(MORPHING, FILTERS); p.stage(2, FILTER) = list(PEAK, FILTERS); p[RATIO] = 40; p[THRESHOLD] = 30; p[MOVEAMOUNT] = 60; }
        if (mode == 2) { p[JOIN] = list(LATE, JOINS); p[FEED] = 30; p.stage(0, FILTER) = list(COMB, FILTERS); p.stage(1, FILTER) = list(SMEAR, FILTERS); }
        const int k = q >= STAGES && q < FEED ? (q - STAGES) % EACH : -1;
        double rest = 0; float ends[2] = { 0, 100 }; if (k == CURVE) ends[1] = list(VALVE, CURVES); if (k == FILTER) ends[1] = list(MORPHING, FILTERS); // (the broken ones break the sound by themselves)
        for (float e : ends) { P r = p; r[q] = e; rest = std::max(rest, bend(run(r, t), 24000, 48000)); }
        const Two o = run(p, t, 48000, 128, [&](P& r, int i) { r[q] = ends[(i / 4800) % 2]; }); const double got = bend(o, 4000, 48000);
        const double over = got / std::max(rest, 2e-4); if (got > 0.004 && over > worst) { worst = over; which = mode * 100 + q; }
        if (got > 0.012 && over > 3) { int at = 0; for (int i = 4000; i < 48000; ++i) if (bend(o, i, i + 1) >= got) at = i; std::printf("  mode %d setting %d: %.4f, at rest %.4f, %d past a turn (%d)\n", mode, q, got, rest, at % 4800, at / 4800); }
        check(got < 0.03 || over < 3, "no click", mode * 100 + q);
    }
    std::printf("clicks: the worst is setting %d, %.1f times its rest\n", which, worst);
}
static void loudness() {
    const Two t = music(96000); double g = dB(rms(run(P(), t).l) / rms(t.l)); std::printf("as it starts: %+.2f dB\n", g); check(std::fabs(g) < 1, "it starts within 1 dB", g);
    for (int c = 0; c < CURVES; ++c) { std::printf("  curve %2d", c); for (int a = 0; a <= 100; a += 25) { P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, AMOUNT) = float(a); g = dB(rms(run(p, t).l) / rms(t.l)); std::printf(" %+5.1f", g); check(g < 3 && g > -4, "the amount is not a volume", g); } std::printf("\n"); }
}
static void loops() {
    // tuned, all the way up: it howls, on the note, held; and it dies when the sound has stopped, if it is told to
    for (int midi : { 45, 57, 69 }) for (bool flip : { false, true }) {
        P p; p[FEED] = 80; p[CLOCK] = list(2, 4); p[NOTE] = float(midi - 24) / 60 * 100; p[FLIP] = flip ? 100 : 0; p[HUSH] = 0; Two t = music(48000 * 4); for (int i = 24000; i < t.n(); ++i) t.l[size_t(i)] = t.r[size_t(i)] = 0;
        const Two o = run(p, t); const double lv = dB(rms(o.l, 144000)); check(lv > -40 && lv < 0, "a howl holds", lv);
        const double hz = 440 * std::pow(2, (midi - 69) / 12.0); double best = 0, at = 0; for (double c = -100; c <= 100; c += 2) { double s = 0; for (int h = 1; h < 4; ++h) s += bin(o.l, 96000, 65536, h * hz * std::pow(2, c / 1200), 48000); if (s > best) { best = s; at = c; } }
        if (std::getenv("HOWL")) for (double f = hz / 2; f < hz * 8; f *= 1.002) { const double g = dB(bin(o.l, 96000, 65536, f, 48000)); if (g > -45) std::printf("   %.1f %.0f\n", f, g); }
        std::printf("howl %d%s: %+.0f cents, %.1f dB\n", midi, flip ? " over" : "", at, lv); check(std::fabs(at) < (midi < 50 ? 30 : 10), "in tune", at);
        p[HUSH] = 100; const Two q = run(p, t); check(dB(rms(q.l, 144000)) < -90, "and dies", dB(rms(q.l, 144000)));
    }
    // free: what comes back is late by what it says
    P p; p[FEED] = 40; p[MS] = float(100 * std::log(100.0) / std::log(1000.0)); p.stage(0, CURVE) = 0; p.stage(0, AMOUNT) = 0; p[HUSH] = 0; Two t(24000); for (int i = 0; i < 48; ++i) t.l[size_t(i + 100)] = t.r[size_t(i + 100)] = float(0.2 * std::sin(M_PI * i / 48)); const Two o = run(p, t);
    int at = 0; for (int i = 2000; i < 7500; ++i) if (std::fabs(o.l[size_t(i)]) > std::fabs(o.l[size_t(at)]) || at == 0) at = i; std::printf("a loop of 100 ms: %.2f ms\n", (at - 124 - late(48000)) / 48.0); check(std::abs(at - 124 - late(48000) - 4800) < 20, "a loop's time", at);
}
static void asleep() {
    auto f = fxl::makeFurnace(); f->prepare(48000); FxCtx c; P p; p[FEED] = 50; Two t = music(4800); float a[96], b[96]; for (int i = 0; i < 4800; i += 96) f->process(p.p, &t.l[size_t(i)], &t.r[size_t(i)], a, b, 96, c);
    float z[96] = {}; for (int i = 0; i < 48000 * 6; i += 96) f->process(p.p, z, z, a, b, 96, c); check(!f->waiting(), "it sleeps"); check(a[95] == 0, "without a sound");
    f->process(p.p, &t.l[0], &t.r[0], a, b, 96, c); check(f->waiting(), "and wakes");
}
static void follows() { // the ear: a key turns the first stage up
    P p; p[MOVEAMOUNT] = 100; p[EVEN] = 0; const Two t = sine(200, 0.02, 48000); V no(48000), key(48000); for (int i = 0; i < 48000; ++i) key[size_t(i)] = float(0.8 * std::sin(i * 0.1));
    const double g = dB(rms(run(p, t, 48000, 128, nullptr, -1, &key).l, 24000) / rms(run(p, t, 48000, 128, nullptr, -1, &no).l, 24000)); std::printf("a loud key turns it up %.1f dB\n", g); check(g > 8, "the ear hears its key", g);
}
// what folds back under a tone of 5001 Hz driven 20 dB: all that stands on none of its overtones (docs/FURNACE.md has the rest)
static void folding() {
    constexpr int N = 16384, TURNS = 1707; const double most[CURVES] = { -80, -77, -75, -81, -65, -50, -60, -45, -67, -78, 0, -53, -45 };
    for (int c = 0; c < CURVES; ++c) {
        if (c == NOISE) continue;
        P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, AMOUNT) = 20.f / 48 * 100; Two t(2 * N); for (int i = 0; i < 2 * N; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.5 * std::sin(2 * M_PI * TURNS * i / N));
        const Two o = run(p, t); double all = 0, tone = 0, mean = 0; for (int i = N; i < 2 * N; ++i) { all += double(o.l[size_t(i)]) * double(o.l[size_t(i)]) / N; mean += double(o.l[size_t(i)]) / N; }
        for (int h = 1; h * TURNS < N / 2; ++h) { double re = 0, im = 0; for (int i = N; i < 2 * N; ++i) { const double w = 2 * M_PI * double((int64_t(h) * TURNS * i) % N) / N; re += double(o.l[size_t(i)]) * std::cos(w); im += double(o.l[size_t(i)]) * std::sin(w); } tone += 2 * (re * re + im * im) / (double(N) * N); }
        const double g = 10 * std::log10(std::max(1e-14, all - tone - mean * mean) / tone); std::printf("  curve %2d folds %.0f dB\n", c, g); check(g < most[c], "aliasing", c);
    }
}
// ---- the second round: what a reader of the code said of it, each measured
static Two burst(int on, int n) { Two t(n); Dice d; for (int i = 0; i < on; ++i) { const double w = std::sin(M_PI * i / on); t.l[size_t(i)] = float(w * (0.25 * std::sin(i * 0.031) + 0.2 * (2 * d() - 1))); t.r[size_t(i)] = float(w * (0.25 * std::sin(i * 0.031 + 1) + 0.2 * (2 * d() - 1))); } return t; }
static float feedback(double percent) { return float(percent / 1.5); }
static double peak(const Two& t, int a, int b) { double m = 0; for (int i = a; i < b; ++i) m = std::max(m, double(std::max(std::fabs(t.l[size_t(i)]), std::fabs(t.r[size_t(i)])))); return m; }
static void all(int many, const std::function<void(int)>& go) { std::atomic<int> next { 0 }; std::vector<std::thread> t; for (int k = 0; k < 3; ++k) t.emplace_back([&] { for (int i; (i = next++) < many;) go(i); }); for (auto& x : t) x.join(); }
// a short burst, then nothing: under 100 % it dies away, over it a howl stays under what Held at says. The gate and the clip are off
static void rounds() {
    struct Case { P p; double fd; int n; }; std::vector<Case> l;
    for (int j = 0; j < JOINS; ++j) for (int c = 0; c < CURVES; ++c) for (int tilt = 0; tilt < 5; ++tilt) for (int bal = 0; bal < 3; ++bal) for (double fd : { 26., 60., 95., 130. }) {
        if ((bal != 1 && (j == ONE || j == ROW || j == ROUND)) || (bal != 1 && tilt) || (fd == 26 && !tilt && bal == 1)) continue;
        Case k; P& p = k.p; k.fd = fd; k.n = int(l.size()); p[JOIN] = list(j, JOINS); p[BALANCE] = float(bal * 50); p[FEED] = feedback(fd); p[MS] = float(100 * std::log(7.0) / std::log(1000.0)); p[LOOPLOW] = 0; p[LOOPHIGH] = 100;
        p[HUSH] = 0; p[CLIP] = 0; p[HOLD] = 100 * 24.f / 36; p[TONE] = tilt == 0 ? 50.f : tilt < 3 ? 0.f : 100.f; p[UNDO] = tilt % 2 ? 0.f : 100.f;
        for (int i = 0; i < 3; ++i) { p.stage(i, CURVE) = list(c, CURVES); p.stage(i, AMOUNT) = float(20 + 25 * ((k.n + i) % 4)); p.stage(i, LEAN) = float(50 + 15 * ((k.n / 4 + i) % 3)); }
        l.push_back(k);
    }
    if (!std::getenv("ROUNDS")) { size_t to = 0; for (size_t i = 0; i < l.size(); i += 5) l[to++] = l[i]; l.resize(to); } // (one in five; ROUNDS=1 for all 2145, and each that fails by name)
    Dice d; for (int go = 0; go < 300; ++go) { // (and at random: filters, levels, drive, order too)
        Case k; P& p = k.p; for (int q = 0; q < COUNT; ++q) p[q] = float(100 * d()); k.fd = go % 3 ? 30 + 65 * d() : 105 + 45 * d(); k.n = 10000 + go; p[FEED] = feedback(k.fd); p[HUSH] = 0; p[CLIP] = 0; p[HOLD] = 100 * 24.f / 36; p[OUTPUT] = 50; p[RATIO] = 0; p[CLOCK] = 0; p[MS] = float(20 + 15 * d()); p[MOVEAMOUNT] = p[MOVEFILTER] = 50; l.push_back(k);
    }
    std::vector<double> late_(l.size()), high(l.size()); const Two t = burst(3000, 48000 * 3);
    all(int(l.size()), [&](int i) { const Two o = run(l[size_t(i)].p, t); late_[size_t(i)] = dB(peak(o, 48000 * 3 - 9600, 48000 * 3)); high[size_t(i)] = dB(peak(o, 48000, 48000 * 3)) + 12; });
    int alive[JOINS] = {}, over[JOINS] = {}, curveAlive[CURVES] = {}, n = 0; double worst = -200, most = -200;
    for (size_t i = 0; i < l.size(); ++i) { P& p = l[i].p; const int j = choice(p[JOIN], JOINS); ++n; if (l[i].fd < 100) { worst = std::max(worst, late_[i]); if (late_[i] > -60) { ++alive[j]; ++curveAlive[choice(p.stage(0, CURVE), CURVES)]; if (std::getenv("ROUNDS")) std::printf("  alive %d: join %d curve %d fd %.0f tone %.0f undo %.0f balance %.0f drive %.0f: %.1f\n", l[i].n, j, choice(p.stage(0, CURVE), CURVES), l[i].fd, double(p[TONE]), double(p[UNDO]), double(p[BALANCE]), double(p[DRIVE]), late_[i]); } } most = std::max(most, high[i]); if (high[i] > 3) { ++over[j]; if (std::getenv("ROUNDS")) std::printf("  over %d: join %d curve %d fd %.0f: %+.1f\n", l[i].n, j, choice(p.stage(0, CURVE), CURVES), l[i].fd, high[i]); } }
    std::printf("rounds: %d settings; after 3 s under 100 %% at most %.0f dB; a howl at most %+.1f dB beside Held at\n  still there, by join:", n, worst, most); for (int v : alive) std::printf(" %d", v); std::printf("; by curve:"); for (int v : curveAlive) std::printf(" %d", v); std::printf("; too loud, by join:"); for (int v : over) std::printf(" %d", v); std::printf("\n");
    check(worst < -60, "under 100 % it dies", worst); check(most < 3, "a howl stays where it is held", most);
}
// nothing in, and a hand on a leaning stage: nothing out
static void stillness() {
    double worst = 0; int which = 0;
    for (int c = 0; c < CURVES; ++c) for (int q : { AMOUNT, LEAN }) {
        P p; p.stage(0, CURVE) = list(c, CURVES); p.stage(0, LEAN) = 80; p.stage(0, AMOUNT) = 10; Two t = sine(200, 0.1, 24000); for (int i = 4800; i < 24000; ++i) t.l[size_t(i)] = t.r[size_t(i)] = 0;
        const Two o = run(p, t, 48000, 128, [&](P& r, int i) { r.stage(0, q) = (i / 2400) % 2 ? 95.f : 10.f; }); const double m = peak(o, 14400, 24000); if (m > worst) { worst = m; which = c * 10 + q; }
        if (std::getenv("ROUNDS")) std::printf("  still, curve %d setting %d: %.1f dB\n", c, q, dB(m));
    }
    std::printf("a hand on a leaning stage in silence: %.1f dB (%d)\n", dB(worst), which); check(worst < 1e-3, "silence while a hand moves", dB(worst));
}
static void unused() { // a stage that is not heard may be changed without a sound
    const Two t = music(24000); P p; const Two a = run(p, t), b = run(p, t, 48000, 128, [&](P& r, int i) { if (i > 9000) { r.stage(2, CURVE) = list(FOLD, CURVES); r.stage(1, FILTER) = list(LP, FILTERS); r[ORDER] = 20; } });
    double e = 0; for (int i = 0; i < 24000; ++i) e = std::max(e, double(std::fabs(a.l[size_t(i)] - b.l[size_t(i)]))); std::printf("a stage not in use, changed: %.4f\n", e); check(e == 0, "a stage not in use is not heard to change", e);
}
static void notNumbers() {
    auto f = fxl::makeFurnace(); f->prepare(48000); FxCtx c; P p; p[FEED] = 50; p[CLOCK] = list(3, 4); float z[128] = {}, x[128], a[128], b[128]; for (int i = 0; i < 48000 * 2; i += 128) f->process(p.p, z, z, a, b, 128, c);
    check(!f->waiting(), "asleep"); std::copy_n(z, 128, x); x[7] = std::numeric_limits<float>::quiet_NaN(); f->process(p.p, x, x, a, b, 128, c); bool fine = true; for (int i = 0; i < 128; ++i) fine = fine && std::isfinite(a[i]) && std::isfinite(f->lateDry(0)[i]); std::printf("a NaN while asleep: %s\n", fine ? "gone" : "comes through"); check(fine, "a NaN while it sleeps");
    // a bend that is no number, then none: it still finds its note
    auto level = [&](bool ill) { auto g = fxl::makeFurnace(); g->prepare(48000); FxCtx k; P q; q[FEED] = 80; q[CLOCK] = list(3, 4); const Two t = music(48000); V o(48000), r(48000); for (int i = 0; i + 128 <= 48000; i += 128) { k.note = i < 9600 ? 57 : -1; k.bend = ill && i >= 9000 && i < 9600 ? std::numeric_limits<float>::quiet_NaN() : 0; V u(t.l.begin() + i, t.l.begin() + i + 128), v(t.r.begin() + i, t.r.begin() + i + 128); g->process(q.p, u.data(), v.data(), &o[size_t(i)], &r[size_t(i)], 128, k); } return o; };
    const V u = level(false), v = level(true); double e = 0; for (int i = 24000; i < 47000; ++i) e = std::max(e, double(std::fabs(u[size_t(i)] - v[size_t(i)]))); std::printf("a bend that is no number: %.3f away\n", e); check(e < 0.05, "a NaN bend does not stay", e);
}
static void top() { // the very top, and half dry: a small sound, no filters
    for (int n = 0; n <= 3; ++n) { P p; p[JOIN] = list(ROW, JOINS); for (int i = 0; i < 3; ++i) { p.stage(i, ON) = i < n ? 100 : 0; p.stage(i, CURVE) = list(DIODE, CURVES); p.stage(i, AMOUNT) = 0; } p[EVEN] = 0;
        std::printf("%d in a row:", n); double lost = 0, comb = 0;
        for (double hz : { 10000., 15000., 20000. }) { const Two t = sine(hz, 0.01, 24000); InsertSlot s = fresh(); std::copy_n(p.p, insertCapacity, s.p); const double w = dB(rms(slot(s, t).l, 12000) / rms(t.l, 12000)); s.mix = 50; const double h = dB(rms(slot(s, t).l, 12000) / rms(t.l, 12000)) - w / 2; std::printf("  %.0f Hz %+.2f dB, half dry %+.2f", hz, w, h); lost = std::max(lost, std::fabs(w)); comb = std::max(comb, std::fabs(h)); }
        std::printf("\n"); check(lost < 0.5, "the top is kept", lost); check(comb < 0.15, "no comb with the dry", comb); }
}
static void tunes() { // on the note, whatever the loop goes through
    struct Case { int join, filter, midi; }; for (Case k : { Case { BANDS, NONE, 45 }, { BANDS, NONE, 57 }, { ROW, LP, 45 }, { ONE, LP, 57 }, { ONE, PEAK, 57 }, { ONE, HP, 57 }, { SIDE, NONE, 45 }, { ONE, NONE, 96 }, { ONE, NONE, 103 }, { ONE, NONE, 108 } }) {
        P p; p[JOIN] = list(k.join, JOINS); p[FEED] = 80; p[CLOCK] = list(3, 4); p[HUSH] = 0; p[LOOPHIGH] = 100; p.stage(0, FILTER) = list(k.filter, FILTERS); p.stage(0, FREQ) = float(100 * std::log(700 / 30.0) / std::log(600.0));
        Two t = music(48000 * 3); for (int i = 24000; i < t.n(); ++i) t.l[size_t(i)] = t.r[size_t(i)] = 0; const Two o = run(p, t, 48000, 128, nullptr, k.midi);
        const double hz = 440 * std::pow(2, (k.midi - 69) / 12.0); double best = 0, at = 0, mid = 0;
        for (double f = 40; f < 6000; f += 8) { const double g = bin(o.l, 72000, 4096, f, 48000); if (g > best) { best = g; mid = f; } }
        best = 0; for (double f = std::max(20., mid - 16); f < mid + 16; f += 0.4) { const double g = bin(o.l, 72000, 32768, f, 48000); if (g > best) { best = g; at = f; } }
        const double oct = std::log2(at / hz), cents = 1200 * std::log2(at / (hz * std::max(1.0, std::round(at / hz)))), below = 1200 * (oct - std::round(oct)); const double off = std::fabs(cents) < std::fabs(below) ? cents : below;
        std::printf("join %d filter %d note %d: stands on %.1f Hz, %+.0f cents off a tone of the note\n", k.join, k.filter, k.midi, at, off); check(std::fabs(off) < 30, "in tune", off);
    }
}
static void mono() { P p; p.stage(0, CURVE) = list(NOISE, CURVES); p.stage(0, AMOUNT) = 70; const Two t = sine(300, 0.2, 48000), o = run(p, t); V m(48000), s(48000); for (int i = 0; i < 48000; ++i) { m[size_t(i)] = 0.5f * (o.l[size_t(i)] + o.r[size_t(i)]); s[size_t(i)] = 0.5f * (o.l[size_t(i)] - o.r[size_t(i)]); }
    double hm = 0, hs = 0; for (double f = 2000; f < 9000; f += 170) { hm += std::pow(bin(m, 12000, 32768, f, 48000), 2); hs += std::pow(bin(s, 12000, 32768, f, 48000), 2); } std::printf("the noise in mono: %.1f dB beside its sides\n", 10 * std::log10(hm / hs)); check(hm > hs * 0.3, "the noise is there in mono", 10 * std::log10(hm / hs)); }
int main(int argc, char** argv) {
    const std::pair<const char*, void (*)()> second[] = { { "rounds", rounds }, { "stillness", stillness }, { "unused", unused }, { "notNumbers", notNumbers }, { "top", top }, { "tunes", tunes }, { "mono", mono } };
    if (argc > 1) { for (auto& q : second) if (!std::strcmp(argv[1], q.first)) q.second(); std::printf(bad ? "%d FAILED\n" : "all passed\n", int(bad)); return bad != 0; } // (one part alone)
    std::vector<std::thread> t;
    for (void (*f)() : { off, lateness, apart, pieces, sides, ill, loudness, loops, asleep, follows, clicks, folding }) t.emplace_back(f);
    t.emplace_back([] { anything(48000, 1, 160); }); t.emplace_back([] { anything(44100, 2, 100); }); t.emplace_back([] { anything(96000, 3, 80); });
    for (auto& x : t) x.join();
    for (auto& q : second) q.second();
    if (bad) std::printf("%d FAILED\n", int(bad)); else std::printf("all passed\n");
    return bad != 0;
}
