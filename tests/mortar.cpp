// s88mortar: MORTAR (docs/MORTAR.md). Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include "Mortar.h"
#include "Taps.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <functional>
#include <limits>
#include <thread>
#include <vector>
using namespace s88;
using namespace s88::mortar;
typedef std::vector<float> V;
static std::atomic<int> bad { 0 };
static void check(bool ok, const char* what, double got = 0) { if (!ok) { ++bad; std::printf("FAILED %s: %g\n", what, got); } }
struct P { float p[insertCapacity]; P() { for (int q = 0; q < insertCapacity; ++q) p[q] = unset(q); } float& operator[](int q) { return p[q]; } };
static P none() { P p; p[DRIVE] = 0; p[ATTACK] = p[SUSTAIN] = 50; p[CRUNCH] = p[DAMP] = p[UNDER] = p[GLUE] = 0; return p; }
static P full() { P p; p[KIND] = 50; p[DRIVE] = 50; p[ATTACK] = 80; p[SUSTAIN] = 20; p[CRUNCH] = 60; p[DAMP] = 40; p[UNDER] = 70; p[THRESHOLD] = 40; return p; }
struct Dice { uint32_t r = 77; double operator()() { r = r * 1664525u + 1013904223u; return double(r >> 8) / double(1 << 24); } };
struct Two { V l, r; Two(int n = 0) : l(size_t(n)), r(size_t(n)) {} int n() const { return int(l.size()); } };
static double rms(const V& v, int a = 0, int b = -1) { if (b < 0) b = int(v.size()); double s = 0; for (int i = a; i < b; ++i) s += double(v[size_t(i)]) * double(v[size_t(i)]); return std::sqrt(s / std::max(1, b - a)); }
static double dB(double x) { return 20 * std::log10(x + 1e-12); }
typedef std::function<void(P&, int)> Turn; // (before the block that begins at a sample)
static Two run(P p, const Two& in, double sr = 48000, int block = 128, const Turn& turn = nullptr, int key = 0) {
    auto f = fxl::makeMortar(); f->prepare(sr); Two o(in.n()); FxCtx c; c.keyPc = key;
    for (int i = 0; i < in.n(); i += block) {
        const int n = std::min(block, in.n() - i); if (turn) turn(p, i);
        V a(in.l.begin() + i, in.l.begin() + i + n), b(in.r.begin() + i, in.r.begin() + i + n);
        f->process(p.p, a.data(), b.data(), &o.l[size_t(i)], &o.r[size_t(i)], n, c);
    }
    return o;
}
static Two slot(InsertSlot s, const Two& in, double sr = 48000) {
    InsertProc pr; pr.prepare(sr); pr.provisionLib(INS_MORTAR); Two o = in; Clock k;
    for (int i = 0; i < in.n(); i += 128) pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], std::min(128, in.n() - i), k, 1);
    return o;
}
static InsertSlot fresh() { InsertSlot s; s.type = INS_MORTAR; for (int q = 0; q < insertCapacity; ++q) s.p[q] = insertUnset(s.type, q); return s; }
static Two sine(double hz, double a, int n, double sr = 48000) { Two t(n); for (int i = 0; i < n; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(a * std::sin(2 * M_PI * hz * i / sr)); return t; }
static void add(Two& t, double at, const std::function<double(double)>& f, double secs, double sr, double pan = 0) {
    const int a = int(at * sr); for (int i = 0; i < int(secs * sr) && a + i < t.n(); ++i) { const double x = f(i / sr); t.l[size_t(a + i)] += float(x * (1 - pan)); t.r[size_t(a + i)] += float(x * (1 + pan)); }
}
// a kick that falls to HZ, a snare and hats: the two sides not the same
static double kickAt(double s, double hz) { return std::exp(-s * 9) * std::sin(2 * M_PI * (hz * s + 3 * (1 - std::exp(-s * 45)))) + 0.4 * std::exp(-s * 400) * std::sin(2 * M_PI * 3100 * s); }
static void kick(Two& t, double at, double loud, double hz = 50, double sr = 48000) { add(t, at, [=](double s) { return loud * kickAt(s, hz); }, 0.8, sr); }
static Two drums(double secs, double sr = 48000, double loud = 0.3) {
    Two t(int(secs * sr)); Dice d;
    for (double b = 0; b < secs; b += 0.5) {
        kick(t, b, loud, 50, sr);
        if (std::fmod(b, 1) > 0.4) add(t, b, [&](double s) { return loud * 0.7 * std::exp(-s * 18) * ((d() * 2 - 1) * 0.6 + 0.5 * std::sin(2 * M_PI * 190 * s)); }, 0.4, sr, 0.1);
        for (double h : { 0.0, 0.25 }) { double was = 0; add(t, b + h, [&](double s) { const double w = d() * 2 - 1, y = w - was; was = w; return loud * 0.2 * std::exp(-s * 60) * y; }, 0.1, sr, -0.3); }
    }
    return t;
}
static double bin(const V& v, int from, int n, double hz, double sr) { double re = 0, im = 0; for (int i = 0; i < n; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * i / n), p = 2 * M_PI * hz * i / sr; re += w * double(v[size_t(from + i)]) * std::cos(p); im += w * double(v[size_t(from + i)]) * std::sin(p); } return std::sqrt(re * re + im * im) * 4 / n; }

static P low(double percent, double midi, double ring);
static void off() {
    const Two in = drums(0.5);
    for (int k = 0; k < 2; ++k) { InsertSlot s = fresh(); if (k) s.mix = 0; else s.type = INS_OFF; const Two o = slot(s, in); check(!std::memcmp(o.l.data(), in.l.data(), size_t(in.n()) * 4) && !std::memcmp(o.r.data(), in.r.data(), size_t(in.n()) * 4), "off is bit for bit"); }
    InsertProc pr; pr.prepare(48000); pr.provisionLib(INS_MORTAR); InsertSlot s = fresh(); Two o = in; Clock k; int last = -1;
    for (int i = 0; i + 128 <= in.n(); i += 128) { s.mix = i < 9000 ? 100 : 0; pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], 128, k, 1); }
    for (int i = 0; i < in.n() - 128; ++i) if (o.l[size_t(i)] != in.l[size_t(i)]) last = i;
    check(last < 9000 + 9600, "off again within 0.2 s", last);
    // turned right down while a kick rings, and up again a second later: what nobody heard is over
    { InsertProc q; q.prepare(48000); q.provisionLib(INS_MORTAR); InsertSlot l = fresh(); { P p = low(80, 33, 4); std::copy_n(p.p, 10, l.p); } Clock c; double most = 0; bool rang = false;
      for (int i = 0; i < 48000 * 2; i += 128) { V a(128), b(128); for (int j = 0; j < 128 && i < 9600; ++j) a[size_t(j)] = b[size_t(j)] = float(std::sin(2 * M_PI * 55 * (i + j) / 48000) * std::exp(-(i + j) / 4000.)) * 0.8f;
          l.mix = i < 12000 || i > 60000 ? 100 : 0; q.process(l, a.data(), b.data(), 128, c, 1); if (i > 11000 && i < 12000) rang = rang || rms(a) > 1e-4; if (i > 60200) most = std::max(most, rms(a)); }
      check(rang && most < 1e-6, "an old kick does not come back with the mix", most); }
    const Two z = run(full(), Two(48000)); check(rms(z.l) == 0 && rms(z.r) == 0, "silence in, silence out", rms(z.l));
}
static void lateness() {
    for (double sr : { 44100.0, 48000.0, 96000.0 }) {
        const Two in = sine(1000, 0.1, int(sr / 2), sr), o = run(none(), in, sr);
        double re = 0, im = 0, r0 = 0, i0 = 0; for (int i = int(sr / 4); i < int(sr / 2); ++i) { const double w = 2 * M_PI * 1000 * i / sr; re += double(o.l[size_t(i)]) * std::cos(w); im += double(o.l[size_t(i)]) * std::sin(w); r0 += double(in.l[size_t(i)]) * std::cos(w); i0 += double(in.l[size_t(i)]) * std::sin(w); }
        const double got = -(std::atan2(re, im) - std::atan2(r0, i0)) / (2 * M_PI * 1000) * sr;
        std::printf("late at %.0f: %.3f, said %d\n", sr, got, late(sr)); check(std::fabs(got - late(sr)) < 0.45, "late as it says", got);
        for (double hz : { 40.0, 100.0, 1000.0, 5000.0, 12000.0 }) { // half and half with its dry: no comb; and with nothing on, nothing is done
            InsertSlot s = fresh(); const P q = none(); std::copy_n(q.p, insertCapacity, s.p); s.mix = 50; const Two t = sine(hz, 0.1, int(sr / 2), sr), a = slot(s, t, sr); s.mix = 100; const Two b = slot(s, t, sr);
            const double g = dB(rms(a.l, int(sr / 4)) / rms(b.l, int(sr / 4))), h = dB(rms(b.l, int(sr / 4)) / rms(t.l, int(sr / 4))); check(std::fabs(g) < 0.1, "half dry stands in phase", g); check(std::fabs(h) < 0.25, "with nothing on, flat", h);
        }
    }
}
static void pieces() { const Two t = drums(0.8), a = run(full(), t, 48000, 256), b = run(full(), t, 48000, 37); check(a.l == b.l && a.r == b.r, "the same in pieces of any length"); }
static void sides() {
    Two t = drums(0.6), m = t, x = t; m.r = m.l; std::swap(x.l, x.r);
    const Two a = run(full(), m), b = run(full(), t), d = run(full(), x); check(a.l == a.r, "mono stays mono"); double e = 0; for (int i = 0; i < t.n(); ++i) e = std::max(e, double(std::fabs(b.l[size_t(i)] - d.r[size_t(i)]))); check(e < 1e-6, "left and right alike", e);
}
static void anything(double sr, int seed, int many) { // any settings, any automation, any sound: bounded, no NaN, and it is itself again afterwards
    Dice d; d.r = uint32_t(seed); float most = 0;
    for (int go = 0; go < many; ++go) {
        P p; const int n = int(sr * 1.2); Two t(n); const int kind = go % 5;
        for (int i = 0; i < n; ++i) { const double w = 2 * d() - 1; t.l[size_t(i)] = float(kind == 0 ? w : kind == 1 ? (i / 300 % 2 ? 1 : -1) : kind == 2 ? 3 * w : kind == 3 ? std::sin(i * 0.02) : i < n / 4 ? w : 0); t.r[size_t(i)] = float(kind == 1 ? 1 : 2 * d() - 1); }
        if (kind == 3) t = drums(1.2, sr, 1.0);
        auto all = [&](P& q) { for (int k = 0; k < COUNT; ++k) { const double u = d(); q[k] = float(u < 0.2 ? 0 : u > 0.8 ? 100 : (u - 0.2) / 0.6 * 100); } };
        all(p); int next = 0; auto f = fxl::makeMortar(); f->prepare(sr); FxCtx c; float a[128], b[128];
        for (int i = 0; i + 128 <= n; i += 128) {
            if (go % 4 == 3 && i >= next) { all(p); next = i + int(d() * 3000); }
            f->process(p.p, &t.l[size_t(i)], &t.r[size_t(i)], a, b, 128, c);
            for (float* s : { a, b }) for (int k = 0; k < 128; ++k) { if (!std::isfinite(s[k]) || std::fabs(s[k]) > 1) { check(false, "never over the clip", double(s[k])); return; } most = std::max(most, std::fabs(s[k])); }
        }
        const Two m = drums(2, sr); P st; Two o(m.n()); for (int i = 0; i + 128 <= m.n(); i += 128) { V x(m.l.begin() + i, m.l.begin() + i + 128), y(m.r.begin() + i, m.r.begin() + i + 128); f->process(st.p, x.data(), y.data(), &o.l[size_t(i)], &o.r[size_t(i)], 128, c); }
        const Two w = run(st, m, sr); const double g = dB(rms(o.l, m.n() * 3 / 4, m.n() - 128) / rms(w.l, m.n() * 3 / 4, m.n() - 128)); check(std::fabs(g) < 0.2, "itself again after anything", g);
    }
    std::printf("anything at %.0f: %d settings, the highest %.3f\n", sr, many, double(most));
}
static void ill() {
    Two t = drums(2); t.l[5000] = std::numeric_limits<float>::quiet_NaN(); t.r[9000] = std::numeric_limits<float>::infinity(); t.l[12000] = 1e30f;
    const Two o = run(full(), t), w = run(full(), drums(2)); bool fine = true; for (float v : o.l) fine = fine && std::isfinite(v); check(fine, "a NaN in, none out"); check(std::fabs(dB(rms(o.l, 72000) / rms(w.l, 72000))) < 1, "and it goes on", dB(rms(o.l, 72000) / rms(w.l, 72000)));
    P p = full(); p[DRIVE] = std::numeric_limits<float>::quiet_NaN(); for (float v : run(p, drums(0.2)).l) fine = fine && std::isfinite(v); check(fine, "a setting that is no number");
}
// every setting thrown from one end to the other and back under a low tone: how far the sound breaks, beside what it does at rest
static void clicks() {
    const Two t = sine(110, 0.2, 48000); double worst = 0; int which = -1;
    auto bend = [](const Two& o, int a, int b) { double m = 0; for (int i = std::max(a, 4); i < b; ++i) { const double x[4] = { double(o.l[size_t(i)]), double(o.l[size_t(i - 1)]), double(o.l[size_t(i - 2)]), double(o.l[size_t(i - 3)]) }; m = std::max(m, std::fabs(x[0] - 3 * x[1] + 3 * x[2] - x[3])); } return m; };
    for (int mode = 0; mode < 2; ++mode) for (int q = 0; q < COUNT; ++q) {
        P p = mode ? full() : P(); double rest = 0; const float ends[2] = { 0, 100 };
        for (float e : ends) { P r = p; r[q] = e; rest = std::max(rest, bend(run(r, t), 24000, 48000)); }
        const double got = bend(run(p, t, 48000, 128, [&](P& r, int i) { r[q] = ends[(i / 4800) % 2]; }), 4000, 48000), over = got / std::max(rest, 2e-4);
        if (got > 0.004 && over > worst) { worst = over; which = mode * 100 + q; }
        check(got < 0.012 || over < 3, "no click", mode * 100 + q);
    }
    std::printf("clicks: the worst is setting %d, %.1f times its rest\n", which, worst);
}
static void loudness() {
    const Two t = drums(3); double g = dB(rms(run(P(), t).l) / rms(t.l)); std::printf("as it starts: %+.2f dB\n", g); check(std::fabs(g) < 1.5, "it starts about as loud", g);
    for (int c = 0; c < KINDS; ++c) { std::printf("  kind %d", c); for (int a = 0; a <= 100; a += 25) { P p = none(); p[KIND] = float(50 * c); p[DRIVE] = float(a); g = dB(rms(run(p, t).l) / rms(t.l)); std::printf(" %+5.1f", g); check(std::fabs(g) < 3, "drive is not a volume", g); } std::printf("\n"); }
}
static void kinds() { // another kind while OUT is far down: the kit is never let through as it came
    P p = none(); p[DRIVE] = 40; p[OUTPUT] = 0; const Two t = sine(500, 0.3, 48000); const Two o = run(p, t, 48000, 128, [](P& q, int i) { q[KIND] = float(i / 4800 % 3 * 50); }); double most = 0, rest = rms(o.l, 3000, 4700); for (int i = 4800; i + 240 < 48000; i += 120) most = std::max(most, rms(o.l, i, i + 240)); check(dB(most / rest) < 4, "another kind is no burst", dB(most / rest));
}
static void punch() { // the front and the rest, apart; and the same at any level
    for (double loud : { 0.5, 0.05, 0.005 }) {
        Two t(48000); add(t, 0.1, [&](double s) { return loud * std::exp(-s * 8) * std::sin(2 * M_PI * 200 * s); }, 0.9, 48000);
        auto part = [&](int q, float v, double a, double b) { P p = none(); p[q] = v; return dB(rms(run(p, t).l, int((0.1 + a) * 48000), int((0.1 + b) * 48000)) / rms(run(none(), t).l, int((0.1 + a) * 48000), int((0.1 + b) * 48000))); };
        const double up = part(ATTACK, 100, 0.001, 0.012), body = part(ATTACK, 100, 0.2, 0.6), dn = part(ATTACK, 0, 0.001, 0.012), tail = part(SUSTAIN, 0, 0.3, 0.6), front = part(SUSTAIN, 0, 0, 0.01), more = part(SUSTAIN, 100, 0.3, 0.6);
        std::printf("a hit of %.3f: attack %+.1f %+.1f, its rest %+.1f; sustain %+.1f %+.1f, its front %+.1f\n", loud, up, dn, body, tail, more, front);
        { Two q(48000 * 2); add(q, 0.1, [&](double s) { return s < 0.05 ? loud * std::sin(2 * M_PI * 200 * s) : loud * 0.01 * std::sin(2 * M_PI * 200 * s); }, 1.8, 48000); P p = none(); p[SUSTAIN] = 0; double most = 0; const V w = run(p, q).l, b = run(none(), q).l; for (int i = 8000; i < 90000; i += 480) most = std::min(most, dB(rms(w, i, i + 480) / rms(b, i, i + 480))); std::printf("  Sustain -25 dB takes %.1f\n", most); check(most > -25.5 && (loud < 0.1 || most < -21), "Sustain takes what it says", most); }
        { double g[2]; for (int first = 0; first < 2; ++first) { Two q(48000); for (int k = first; k < 2; ++k) add(q, 0.1 + 0.15 * k, [&](double s) { return (k ? 0.1 : 1) * loud * std::exp(-s * 25) * std::sin(2 * M_PI * 200 * s); }, 0.14, 48000); P p = none(); p[SUSTAIN] = 0; const int a = 12000, z = a + 1900; g[first] = dB(rms(run(p, q).l, a, z) / rms(run(none(), q).l, a, z)); } std::printf("  a stroke 20 dB down, 150 ms on, at Sustain -25 dB: %.1f, by itself %.1f\n", g[0], g[1]); check(loud < 0.01 || g[0] > g[1] - 5, "a quiet stroke keeps more of itself", g[0] - g[1]); }
        check(up > (loud > 0.4 ? 3 : 6) && dn < -6, "attack", up); check(std::fabs(body) < 1, "attack leaves the rest", body); check(tail < -10 && more > 8, "sustain", tail); check(std::fabs(front) < 1, "sustain leaves the front", front);
    }
}
// Punch's own gain, in dB each millisecond: the drum at the left, and at the right a tone too faint to be followed, which the gain moves
static V gainOf(const V& drum, float attack, float sustain) {
    Two t(int(drum.size())); t.l = drum; for (int i = 0; i < t.n(); ++i) t.r[size_t(i)] = float(0.0005 * std::sin(2 * M_PI * 6000 * i / 48000.0));
    P p = none(); p[ATTACK] = attack; p[SUSTAIN] = sustain; const V a = run(p, t).r, b = run(none(), t).r; V g;
    for (int i = 48; i + 48 <= t.n(); i += 48) g.push_back(float(dB(rms(a, i, i + 48) / rms(b, i, i + 48)))); return g;
}
// how far it turns back on its way: up and down once is the shape of a hit, and all else is a rattle
static double back(const V& g, int from, int to, bool sustain, bool up) {
    int peak = from; if (!sustain) for (int i = from; i < from + 60; ++i) if (up ? g[size_t(i)] > g[size_t(peak)] : g[size_t(i)] < g[size_t(peak)]) peak = i;
    const double way = sustain == up ? 1 : -1; double far = -1e9, worst = 0; for (int i = peak; i < to; ++i) { const double x = way * double(g[size_t(i)]); far = std::max(far, x); worst = std::max(worst, far - x); } return worst;
}
static void rattle() {
    double worst = 0; for (double hz : { 35.0, 40.0, 50.0, 60.0, 80.0, 120.0 }) for (double lasts : { 0.08, 0.15, 0.3 }) for (int kind = 0; kind < 3; ++kind) { // (even; its halves unlike; and with a fall in pitch)
        V d(28800); for (int i = 4800; i < 28800; ++i) { const double s = i / 48000.0 - 0.1, x = std::sin(2 * M_PI * (hz * s + (kind == 2 ? 3 * (1 - std::exp(-s / 0.03)) : 0))); d[size_t(i)] = float(0.5 * std::exp(-s / lasts) * (kind == 1 && x < 0 ? 0.5 * x : x)); }
        for (int k = 0; k < 4; ++k) { const bool up = k % 2, sus = k > 1; const double b = back(gainOf(d, sus ? 50.f : up ? 90.f : 10.f, sus ? up ? 76.f : 0.f : 50.f), 100, 300, sus, up); if (b > 0.3) std::printf("  %s %s, %g Hz dying in %g, kind %d: turns back by %.1f dB\n", sus ? "Sustain" : "Attack", up ? "up" : "down", hz, lasts, kind, b); worst = std::max(worst, b); } }
    std::printf("Punch under the waves of a drum: turns back by %.2f dB at the most\n", worst); check(worst <= 0.3, "Punch does not rattle", worst);
    // a quiet stroke soon after a loud one
    { double g[2][2]; for (int late : { 0, 1 }) for (int alone : { 0, 1 }) { const double gap = late ? 0.15 : 0.08; Two q(48000); for (int k = alone; k < 2; ++k) add(q, 0.1 + gap * k, [&](double s) { return (k ? 0.05 : 0.5) * std::exp(-s / 0.04) * std::sin(2 * M_PI * 200 * s); }, 0.3, 48000); P p = none(); p[SUSTAIN] = 0; const int a = int((0.1 + gap) * 48000); g[late][alone] = dB(rms(run(p, q).l, a, a + 1920) / rms(run(none(), q).l, a, a + 1920)); }
      std::printf("a ghost stroke 80 ms on: %.1f dB, alone %.1f; 150 ms on: %.1f\n", g[0][0], g[0][1], g[1][0]); check(g[0][0] > -12, "a ghost stroke 80 ms on", g[0][0]); check(g[1][0] > g[1][1] - 5, "and 150 ms on", g[1][0]); }
}
static void tops() {
    Two n(48000); Dice d; for (int i = 0; i < 48000; ++i) n.l[size_t(i)] = n.r[size_t(i)] = float(0.1 * (d() * 2 - 1));
    auto band = [&](const P& p, double hz) { const Two o = run(p, n); double s = 0; for (int k = 0; k < 24; ++k) { const double b = bin(o.l, 8192, 32768, hz * (1 + 0.005 * k), 48000); s += b * b; } return 10 * std::log10(s); };
    P p = none(); const double low = band(p, 200), high = band(p, 12000); p[DAMP] = 100; const double dl = band(p, 200) - low, dh = band(p, 12000) - high; std::printf("damp: %+.1f dB at 200 Hz, %+.1f at 12 kHz\n", dl, dh); check(std::fabs(dl) < 0.3 && dh < -6, "damp", dh);
    for (double is : { 3.0, 6.0, 10.0 }) { P q = none(); q[DAMP] = float(is / 10 * 100); const Two t = sine(10000, 0.1, 48000); const double g = dB(rms(run(q, t).l, 24000) / rms(run(none(), t).l, 24000)); std::printf("Damp %.0f dB takes %.1f at 10 kHz\n", is, -g); check(std::fabs(g + is) < 0.3, "Damp is what it says", g); }
    const Two t = sine(3000, 0.05, 48000), lo = sine(60, 0.2, 48000); p = none(); p[CRUNCH] = 100; const double h3 = dB(bin(run(p, t).l, 8192, 32768, 9000, 48000) / 0.05), l3 = dB(bin(run(p, lo).l, 8192, 32768, 180, 48000) / 0.2); std::printf("crunch: a third harmonic %.0f dB at 3 kHz, %.0f at 60 Hz\n", h3, l3); check(h3 > -20 && l3 < -30, "crunch is for the top", l3);
}
// a kick as a plain falling sine: from HZ + DEEP down to HZ, dying away in LASTS, from AT on
static void fall(Two& t, double at, double hz, double deep, double falls, double lasts, double loud, double sr = 48000, double l = 1, double r = 1) {
    for (int i = int(std::ceil(at * sr)); i < t.n(); ++i) { const double s = i / sr - at, x = loud * std::exp(-s / lasts) * std::sin(2 * M_PI * (hz * s + deep * falls * (1 - std::exp(-s / falls)))); t.l[size_t(i)] += float(x * l); t.r[size_t(i)] += float(x * r); }
}
static Two falling(double hz, double deep, double falls, double lasts, double secs = 1.2, double loud = 0.2, double sr = 48000) { Two t(int(secs * sr)); fall(t, 0.1, hz, deep, falls, lasts, loud, sr); return t; }
static float noteAt(double midi) { return float((midi - 24) / 24 * 100); }
static float ringAt(double secs) { return float(100 * std::log(secs / 0.04) / std::log(100)); }
static P low(double percent, double midi, double ring) { P p = none(); p[UNDER] = float(percent / 1.5); p[NOTE] = noteAt(midi); p[RING] = ringAt(ring); return p; }
static double top(const V& v, int a = 0, int b = 1 << 30) { double m = 0; for (int i = std::max(0, a); i < std::min(b, int(v.size())); ++i) m = std::max(m, std::fabs(double(v[size_t(i)]))); return m; }
static V less(const V& a, const V& b) { V o(a); for (size_t i = 0; i < o.size(); ++i) o[i] -= b[i]; return o; }
// the least that W is over B in any 20 ms, where B is within DEEP dB of its loudest
static double least(const V& b, const V& w, double sr = 48000, double deep = 40) { const int n = int(0.02 * sr); double most = 0, l = 99; for (int i = 0; i + n <= int(b.size()); i += n / 4) most = std::max(most, rms(b, i, i + n)); for (int i = 0; i + n <= int(b.size()); i += n / 4) { const double x = rms(b, i, i + n); if (x > most * std::pow(10, -deep / 20)) l = std::min(l, dB(rms(w, i, i + n) / x)); } return l; }

static void under() {
    // it is on its note, silent before and after, and with the kick
    for (int midi : { 26, 31, 40 }) for (double loud : { 0.4, 0.02 }) {
        Two t(48000 * 7); kick(t, 0.5, loud, 48); const P p = low(100, midi, 2); const V b = run(none(), t).l, o = less(run(p, t).l, b); const double hz = 440 * std::pow(2, (midi - 69) / 12.0);
        double best = 0, at = 0; for (double c = -60; c <= 60; c += 2) { const double x = bin(o, 60000, 24000, hz * std::pow(2, c / 1200), 48000); if (x > best) { best = x; at = c; } }
        const double level = dB(top(o) / loud); std::printf("under, note %d: %+.0f cents, %.1f dB of the kick\n", midi, at, level);
        check(std::fabs(at) <= 10, "on its note", at); check(level > -12 && level < 3, "as loud as the kick is", level); check(top(o, 0, 23990) < 1e-7 && top(o, 48000 * 6) == 0, "silent before, and after its time", top(o, 48000 * 6));
    }
    // it falls 60 dB in Ring, and is as loud whether it is short or long
    { double loud[4]; int k = 0; for (double ring : { 0.1, 0.3, 1.0, 4.0 }) { const Two t = falling(50, 100, 0.03, 0.06, 6); const V o = less(run(low(100, 31, ring), t).l, run(none(), t).l); loud[k++] = dB(top(o) / 0.2); if (ring > 0.5) { const double a = dB(top(o, 40000, 44000) / top(o, 40000 + int(ring * 24000), 44000 + int(ring * 24000))); std::printf("Ring %.1f s: %.1f dB in half of it\n", ring, a); check(std::fabs(a - 30) < 1.5, "Ring is what it says", a); } }
      std::printf("the note at Ring 0.1, 0.3, 1, 4 s: %.1f %.1f %.1f %.1f dB of the kick\n", loud[0], loud[1], loud[2], loud[3]); for (double x : loud) check(std::fabs(x - loud[2]) < 2, "as loud short as long", x); }
    // the song's key
    { Two t(96000); kick(t, 0.1, 0.4, 48); P p = low(100, 33, 4); p[KEY] = 100; const Two o = run(p, t, 48000, 128, nullptr, 7), n = run(p, t, 48000, 128, nullptr, 9); check(bin(o.l, 40000, 24000, 48.999, 48000) > 3 * bin(o.l, 40000, 24000, 55, 48000) && bin(n.l, 40000, 24000, 55, 48000) > 3 * bin(n.l, 40000, 24000, 48.999, 48000), "it follows the key"); }
    // Note turned while it rings: it goes there, and is neither louder nor broken
    { Two t(96000); kick(t, 0.1, 0.3, 48); const V o = less(run(low(100, 28, 4), t, 48000, 128, [](P& q, int i) { if (i > 38400) q[NOTE] = noteAt(43); }).l, run(none(), t).l); const double a = rms(o, 32000, 38000), b = rms(o, 42000, 48000); double step = 0; for (int i = 36000; i < 48000; ++i) step = std::max(step, std::fabs(double(o[size_t(i)]) - 2 * double(o[size_t(i - 1)]) + double(o[size_t(i - 2)]))); std::printf("Note turned while it rings: %+.1f dB, bends by %.6f\n", dB(b / a), step); check(dB(b / a) < 1 && dB(b / a) > -5 && step < 0.002, "Note turned while it rings", dB(b / a)); check(bin(o, 48000, 24000, 97.999, 48000) > 5 * bin(o, 48000, 24000, 41.2, 48000), "and it goes there"); }
    // what is no kick: hats, a snare; a tone that stays is left alone
    const auto extra = [&](const Two& t, int from = 0) { return rms(less(run(low(100, 31, 0.8), t).l, run(none(), t).l), from) / rms(t.l, from); };
    { Two t(96000); Dice d; for (double b = 0; b < 2; b += 0.25) add(t, b, [&](double s) { return 0.3 * std::exp(-s * 18) * ((d() * 2 - 1) * 0.6 + 0.6 * std::sin(2 * M_PI * 190 * s)); }, 0.2, 48000); const double e = dB(extra(t)); std::printf("a snare: %.0f dB of a note\n", e); check(e < -30, "a snare does not wake it", e); }
    for (double hz : { 40.0, 55.0, 80.0 }) { Two t = sine(hz, 0.3, 48000 * 4); const double e = dB(extra(t, 48000 * 2)); std::printf("a tone of %.0f Hz that stays: %.0f dB of a note\n", hz, e); check(e < -45, "a tone that stays is left alone", e); }
    // kicks one after another, tones that ring over: no step
    { Two t(96000); for (double b = 0.05; b < 2; b += 0.3) kick(t, b, 0.3, 48); const V e = less(run(low(100, 31, 4), t).l, run(none(), t).l); double step = 0; for (size_t i = 2; i < e.size(); ++i) step = std::max(step, std::fabs(double(e[i]) - 2 * double(e[i - 1]) + double(e[i - 2]))); std::printf("under, a kick upon a tone: bends by %.5f\n", step); check(step < 0.002, "no click as it starts again", step); }
    // it is driven with the kit: overtones when there is Drive, and none without
    { Two t = falling(55, 100, 0.035, 0.05); double third[2]; for (int k = 0; k < 2; ++k) { P p = low(75, 33, 2); p[DRIVE] = k ? 25.f : 0.f; const Two o = run(p, t); third[k] = dB(bin(o.l, 28000, 9600, 165, 48000) / bin(o.l, 28000, 9600, 55, 48000)); } std::printf("the note's third: %.0f dB, driven %.0f\n", third[0], third[1]); check(third[0] < -50, "the note is plain without Drive", third[0]); check(third[1] > -26 && third[1] < -10, "the note is driven", third[1]); }
    // and as loud as the kick is heard, whatever Drive does to it
    { double size[4]; int n = 0; for (float d : { 0.f, 25.f, 66.7f, 100.f }) { const Two t = falling(50, 100, 0.03, 0.12, 1.2, 0.5); P p = low(80, 31, 0.6); p[KIND] = 100; p[DRIVE] = d; P q = p; q[UNDER] = 0; const V b = run(q, t).l, o = less(run(p, t).l, b); size[n++] = dB(top(o) / top(b)); }
      std::printf("the note against the kick as heard: %.1f, driven %.1f %.1f %.1f dB\n", size[0], size[1], size[2], size[3]); for (int k = 1; k < 4; ++k) check(std::fabs(size[k] - size[0]) < 3, "as loud as the kick is heard", size[k] - size[0]); }
}
// the note takes nothing from what it is put under. A band-pass has a real part that is never under nothing, so what it adds to a
// steady sound is with that sound; and with a drum, whose pitch moves, none of any 20 ms is 1 dB less
static void never() {
    { double l = 99; int many = 0, poor = 0; for (double hz : { 35.0, 42.0, 50.0, 55.0, 65.0 }) for (double deep : { 60.0, 100.0, 200.0 }) for (double falls : { 0.02, 0.05 }) for (double lasts : { 0.08, 0.15, 0.3 }) { const Two t = falling(hz, deep, falls, lasts, 1.0, 0.3); const V b = run(none(), t).l; for (int midi : { 24, 28, 31, 36 }) for (double ring : { 0.1, 0.5, 2.0 }) { const double x = least(b, run(low(100, midi, ring), t).l, 48000, 24); ++many; poor += x < -1; l = std::min(l, x); } }
      std::printf("the note under %d kicks: %d have less, the least %.2f dB\n", many, poor, l); check(l > -1.2, "the note never takes from the kick", l); }
    // and any kick, note and ring, some that never die away
    { Dice d; d.r = 2024; double l = 99; int poor = 0; for (int k = 0; k < 700; ++k) { const double hz = 32 + d() * 45, deep = 40 + d() * 200, falls = 0.012 + d() * 0.05, lasts[4] = { 0.07, 0.15, 0.4, 1e9 }, midi = 24 + std::floor(d() * 25), ring = 0.08 * std::pow(50, d()); const Two t = falling(hz, deep, falls, lasts[k % 4], 1.1, 0.25); const double x = least(run(none(), t).l, run(low(100, midi, ring), t).l, 48000, 24); poor += x < -1; l = std::min(l, x); }
      std::printf("the note under any 700: %d have 1 dB less, the least %.2f dB\n", poor, l); check(l > -1.5 && poor <= 7, "nor from any", l); }
    // (a) a kick of two tones
    { Two t = falling(50, 105, 0.02, 0.1); for (int i = 4800; i < t.n(); ++i) { const double s = i / 48000.0 - 0.1, x = 0.1 * std::exp(-s / 0.22) * std::sin(2 * M_PI * 35 * s); t.l[size_t(i)] += float(x); t.r[size_t(i)] += float(x); } const double l = least(run(none(), t).l, run(low(100, 31, 0.75), t).l); std::printf("a kick of two tones: %.2f dB at the least\n", l); check(l > -1, "a kick of two tones", l);
      // (b) let go at 0.1 s, then next to nothing: nothing comes back
      for (int i = 4800; i < t.n(); ++i) { const double s = i / 48000.0 - 0.1; const float g = float(std::clamp((0.105 - s) / 0.005, 0.0, 1.0)), h = s > 0.4 ? float(0.0005 * std::sin(2 * M_PI * 90 * s)) : 0.f; t.l[size_t(i)] = t.r[size_t(i)] = t.l[size_t(i)] * g + h; } const double e = top(less(run(low(100, 31, 0.1), t).l, run(none(), t).l), 24500); std::printf("next to nothing after it: %.6f\n", e); check(e < 0.0006, "nothing comes back that is over what came", e); }
    // (c) a roll whose tails run on: each is heard in the note
    for (double ring : { 0.1, 0.75, 4.0 }) { Two t(48000); for (int k = 0; k < 6; ++k) fall(t, 0.1 + k * 0.08, 55, 100, 0.035, 0.15, 0.2); const V o = less(run(low(100, 31, ring), t).l, run(none(), t).l); double few = 9; std::printf("a roll, Ring %.2f:", ring); for (int k = 0; k < 6; ++k) { const double x = top(o, int((0.1 + k * 0.08) * 48000), int((0.18 + k * 0.08) * 48000)); few = std::min(few, x); std::printf(" %.3f", x); } std::printf("\n"); check(few > 0.06, "each of a roll is in the note", few); }
    // (d) one at the left, one at the right 65 ms on, over a bass at the sides: no step in what is added, and the sides stay
    { Two t(48000); fall(t, 0.1, 50, 100, 0.03, 0.1, 0.4, 48000, 1, 0); fall(t, 0.165, 50, 100, 0.03, 0.1, 0.4, 48000, 0, 1); for (int i = 0; i < 48000; ++i) { const float b = float(0.1 * std::sin(2 * M_PI * 60 * i / 48000)); t.l[size_t(i)] += b; t.r[size_t(i)] -= b; }
      const Two b = run(none(), t), w = run(low(100, 31, 0.75), t); const V l = less(w.l, b.l), r = less(w.r, b.r); double step = 0, apart = 0; for (size_t i = 2; i < l.size(); ++i) { step = std::max(step, std::fabs(double(l[i]) - 2 * double(l[i - 1]) + double(l[i - 2]))); apart = std::max(apart, std::fabs(double(l[i] - r[i]))); } std::printf("two at two sides: bends by %.5f, the sides move by %.6f\n", step, apart); check(step < 0.002 && apart < 1e-4, "two at two sides", step); }
    // (e) the same at every rate
    { double first = 0; std::printf("the note at each rate:"); for (double sr : { 48000.0, 44100.0, 88200.0, 96000.0, 192000.0 }) { double s = 0; for (int k = 0; k < 3; ++k) { const Two t = falling(45 + 10 * k, 100, 0.03, 0.12, 1.0, 0.3, sr); s += dB(rms(less(run(low(100, 31, 0.5), t, sr).l, run(none(), t, sr).l))) / 3; } if (first == 0) first = s; std::printf(" %.2f", s); check(std::fabs(s - first) < 0.5, "the same at every rate", s - first); } std::printf(" dB\n"); }
    // a tone that begins as a kick and stays, and a bass with a kick upon it: neither has less
    for (int midi : { 24, 31, 36, 43 }) { const Two t = falling(55, 105, 0.035, 1e9, 1.6, 0.2); const double l = least(run(none(), t).l, run(low(150, midi, 4), t).l); std::printf("a kick that stays: %.2f dB at the least\n", l); check(l > -1, "a kick that stays loses nothing", l); }
}
// (f) after silence it is itself, whatever the blocks: a quiet stroke after a loud one and a pause
static void pauses() {
    for (double gap : { 0.3, 0.6, 1.5 }) { Two t(48000 * 3); add(t, 0.1, [](double s) { return s < 0.03 ? 0.6 * std::sin(2 * M_PI * 200 * s) * std::exp(-s * 40) * std::min(1.0, (0.03 - s) * 500) : 0; }, 0.03, 48000); fall(t, 0.13 + gap, 50, 100, 0.03, 0.12, 0.03); P p = low(100, 31, 0.1); p[SUSTAIN] = 100; p[ATTACK] = 70; p[GLUE] = 100; p[THRESHOLD] = 25; V first;
        for (int block : { 128, 1, 64, 256 }) { const V o = run(p, t, 48000, block).l; if (first.empty()) first = o; const double e = dB(top(less(o, first)) / top(first, int((0.13 + gap) * 48000))); if (block != 128) std::printf("a pause of %.1f s, blocks of %d: %.0f dB apart\n", gap, block, e); check(e < -40, "a pause in blocks of any length", e); } }
}
// what the fourth review found
static void again() {
    // a note held back does not come again when the drum stops
    { Two t(48000); fall(t, 0.1, 59, 145, 0.035, 0.6, 0.2); for (int i = 0; i < 48000; ++i) { const double s = i / 48000.0 - 0.1; const float g = float(std::clamp((0.36 - s) / 0.005, 0.0, 1.0)); t.l[size_t(i)] *= g; t.r[size_t(i)] *= g; } const V o = less(run(low(100, 42, 4), t).l, run(none(), t).l); const double a = dB(rms(o, 4800 + 15360, 4800 + 16800)), b = dB(rms(o, 4800 + 18240, 4800 + 19200)); std::printf("a note held back: %.0f dB, and once the drum stops %.0f\n", a, b); check(b < std::max(a + 6, -50.0), "it does not come again", b); }
    // a roll keeps its note: each stroke's own part
    for (double gap : { 0.08, 0.11, 0.15, 0.22 }) for (double hz : { 40.0, 50.0 }) { V o; { Two t(72000); for (int k = 0; k < 6; ++k) fall(t, 0.1 + gap * k, hz, 100, 0.02, 0.25, 0.2); o = less(run(low(100, 31, 0.1), t).l, run(none(), t).l); } double first = 0, few = 9; for (int k = 0; k < 6; ++k) { const double x = top(o, int((0.1 + gap * k) * 48000), int((0.1 + gap * (k + 1)) * 48000)); if (!k) first = x; few = std::min(few, x); } std::printf("a roll each %.0f ms to %.0f Hz: the least %.1f dB of the first\n", gap * 1000, hz, dB(few / first)); check(dB(few / first) > -8, "a roll keeps its note", dB(few / first)); }
    // a quiet kick after a sleep, in blocks of any length
    { Two t(72000); add(t, 0, [](double s) { return 0.6 * std::sin(2 * M_PI * 200 * s) * std::min(1.0, (0.1 - s) * 500); }, 0.1, 48000); fall(t, 1.0, 50, 100, 0.03, 0.12, 0.004); double most = -99, least = 99; for (int block : { 1, 64, 128, 256 }) { const double x = dB(top(less(run(low(100, 31, 0.1), t, 48000, block).l, run(none(), t, 48000, block).l), 48000) / 0.004); most = std::max(most, x); least = std::min(least, x); } std::printf("a quiet kick after a sleep: %.1f to %.1f dB\n", least, most); check(most - least < 0.5, "whatever the blocks", most - least); }
    // a short ring stands on its note too
    { const Two t = falling(36, 80, 0.02, 0.008, 1.0, 0.5); const V o = less(run(low(100, 24, 0.1), t).l, run(none(), t).l); std::vector<double> at; for (int i = 4800 + 4800; i < 4800 + 10600; ++i) if (o[size_t(i - 1)] <= 0 && o[size_t(i)] > 0) at.push_back(i - 1 + double(-o[size_t(i - 1)]) / double(o[size_t(i)] - o[size_t(i - 1)])); const double hz = at.size() > 1 ? 48000 * double(at.size() - 1) / (at.back() - at.front()) : 0; std::printf("C1 with a ring of 0.1 s: %.1f Hz\n", hz); check(std::fabs(hz - 32.7) < 1, "a short ring is on its note", hz); }
    // Glue off for 50 ms and on again
    { const Two s = sine(400, 0.5, 96000); P p = none(); p[GLUE] = 100; p[THRESHOLD] = 25; const V o = run(p, s, 48000, 96, [](P& q, int i) { q[GLUE] = i >= 48000 && i < 50400 ? 0.f : 100.f; }).l; const double rest = rms(o, 40000, 47000); double least1 = 9; for (int i = 47000; i < 80000; i += 60) least1 = std::min(least1, rms(o, i, i + 240)); std::printf("Glue off for 50 ms: %.2f dB under\n", dB(least1 / rest)); check(dB(least1 / rest) > -0.7, "Glue off and soon on again", dB(least1 / rest)); }
}
// what the other reader of the fourth round found
static double turnsAt(const V& o, int from, int to) { std::vector<double> at; for (int i = from; i < to; ++i) if (o[size_t(i - 1)] <= 0 && o[size_t(i)] > 0) at.push_back(i - 1 + double(-o[size_t(i - 1)]) / double(o[size_t(i)] - o[size_t(i - 1)])); return at.size() > 1 ? 48000 * double(at.size() - 1) / (at.back() - at.front()) : 0; }
static void tail() {
    // Ring is what it says from the kick on, and not only later
    for (double lasts : { 0.03, 0.06, 0.1 }) for (double ring : { 1.0, 4.0 }) { const Two t = falling(50, 100, 0.03, lasts, 2); const V o = less(run(low(100, 31, ring), t).l, run(none(), t).l); const double at = dB(top(o, 4800 + 9600, 4800 + 12000) / top(o)), want = -60 * 0.2 / ring; std::printf("a kick of %.0f ms, Ring %.0f s: %.1f dB down after 0.2 s, by itself %.1f\n", lasts * 1000, ring, at, want); check(at > want - 10, "a short kick does not take the ring away", at); }
    // and Note is where it is heard, once the kick is over (while a long one sounds beside it, the note leans to it: it would take from it)
    for (double lasts : { 0.05, 0.1 }) { const Two t = falling(55, 100, 0.03, lasts, 2); const V o = less(run(low(100, 29, 1), t).l, run(none(), t).l); const double c = 1200 * std::log2(turnsAt(o, 4800 + 16800, 4800 + 31200) / 43.654), l = dB(top(o, 4800 + 16800, 4800 + 19200) / top(o)); std::printf("F1 under a kick of 55 Hz, %.0f ms: %+.0f cents from 0.35 to 0.65 s, %.0f dB down there\n", lasts * 1000, c, l); if (lasts < 0.06) check(std::fabs(c) < 10, "it goes to its note", c); }
    // a snare or a hat while it rings leaves it alone
    for (double hz : { 190.0, 6000.0 }) { V a[2]; for (int k = 0; k < 2; ++k) { Two t(96000); fall(t, 0.1, 50, 100, 0.03, 0.08, 0.2); if (k) add(t, 0.55, [&](double s) { return 0.3 * std::exp(-s / 0.06) * std::sin(2 * M_PI * hz * s); }, 0.5, 48000); a[k] = less(run(low(100, 29, 1), t).l, run(none(), t).l); } const double d = dB(rms(a[1], 36000, 40800) / rms(a[0], 36000, 40800)); std::printf("%g Hz on its tail: %+.1f dB after it\n", hz, d); check(std::fabs(d) < 2, "a snare leaves the tail alone", d); }
    // it wakes with the glue where it would be
    { Two t(48000); for (int i = 0; i < 4800; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.6 * std::sin(2 * M_PI * 400 * i / 48000.0)); for (int i = 17536; i < 24000; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.2 * std::cos(2 * M_PI * 400 * (i - 17536) / 48000.0)); P p = none(); p[GLUE] = 100; p[THRESHOLD] = 25; const V a = run(p, t, 48000, 128).l, b = run(p, t, 48000, 256).l; double d = 0; for (int i = 17400; i < 24000; ++i) d = std::max(d, std::fabs(double(a[size_t(i)]) - double(b[size_t(i)]))); std::printf("Glue after a sleep, blocks of 128 and 256: %.5f apart\n", d); check(d < 0.002, "Glue wakes where it would be", d); }
    // another rate: Damp is worked out again
    { const auto hearAt = [](fxl::Fx& m, const P& p, double sr) { m.prepare(sr); m.reset(); const Two t = sine(10000, 0.1, 19200, sr); Two o(t.n()); FxCtx c; for (int i = 0; i < t.n(); i += 128) { V x(t.l.begin() + i, t.l.begin() + i + 128), y = x; m.process(p.p, x.data(), y.data(), &o.l[size_t(i)], &o.r[size_t(i)], 128, c); } return o.l; };
      auto m = fxl::makeMortar(); P p = none(); p[DAMP] = 60; const V a = hearAt(*m, p, 44100), b = hearAt(*m, p, 192000), c = hearAt(*fxl::makeMortar(), p, 192000); const double d = dB(rms(b, 9000, 18000) / rms(c, 9000, 18000)); std::printf("Damp at another rate: %.2f dB apart\n", d); check(std::fabs(d) < 0.02, "Damp at another rate", d); }
}
static void glue() { // what is 20 dB apart is nearer, and it is no louder
    P p = none(); p[GLUE] = 100; p[THRESHOLD] = 30; Two t = sine(400, 0.3, 96000); for (int i = 0; i < 96000; ++i) if (i / 24000 % 2) t.l[size_t(i)] = t.r[size_t(i)] = 0.1f * t.l[size_t(i)];
    const Two o = run(p, t); const double apart = dB(rms(o.l, 60000, 70000) / rms(o.l, 84000, 94000)); const Two d = drums(3); const double g = dB(rms(run(p, d).l) / rms(d.l)); std::printf("glue: 20 dB is %.1f, drums %+.1f dB\n", apart, g); check(apart < 14, "glue holds", apart); check(std::fabs(g) < 3, "and is no volume", g);
    // it does not hear a low end for more than it is
    const auto by = [&](double hz) { const Two a = sine(hz, 0.3, 48000); return dB(rms(run(p, a).l, 24000) / rms(a.l, 24000)); }; check(by(40) - by(400) > 3, "a low end does not pump it", by(40) - by(400));
    // nor does the note: the hats over it stand as they did
    { Two k(96000), h(96000); kick(k, 0.1, 0.4, 50); for (int i = 0; i < 96000; ++i) h.l[size_t(i)] = h.r[size_t(i)] = float(0.02 * std::sin(2 * M_PI * 6000 * i / 48000)); Two t = k; for (int i = 0; i < 96000; ++i) { t.l[size_t(i)] += h.l[size_t(i)]; t.r[size_t(i)] += h.r[size_t(i)]; }
      P a = none(); a[GLUE] = 100; a[THRESHOLD] = 20; a[RING] = 90; P b = a; b[UNDER] = 100; const Two x = run(a, t), y = run(b, t); double most = 0; for (int at = 6000; at < 80000; at += 4000) most = std::max(most, std::fabs(dB(bin(x.l, at, 4000, 6000, 48000) / bin(y.l, at, 4000, 6000, 48000)))); std::printf("glue: the note moves the hats by %.2f dB\n", most); check(most < 0.1, "the glue does not hear the note", most); }
    // on and off over a loud sound: never over both ends, nor under both
    { const Two a = sine(400, 0.4, 96000); P s = none(); s[THRESHOLD] = 40; const V o = run(s, a, 48000, 128, [](P& q, int i) { q[GLUE] = i >= 24000 && i < 72000 ? 100.f : 0.f; }).l; const double x = rms(o, 12000, 23000), y = rms(o, 60000, 71000); double hi = 0, lo = 9; for (int i = 24000; i < 90000; i += 60) { const double z = rms(o, i, i + 240); hi = std::max(hi, z); lo = std::min(lo, z); } std::printf("Glue on and off: %.2f dB over, %.2f under\n", dB(hi / std::max(x, y)), dB(lo / std::min(x, y))); check(dB(hi / std::max(x, y)) < 0.7, "Glue comes in together", dB(hi / std::max(x, y))); check(dB(lo / std::min(x, y)) > -0.7, "and leaves together", dB(lo / std::min(x, y))); }
    // what it gives back does not run ahead of what it takes as Threshold is turned
    { P q = none(); q[GLUE] = 100; q[THRESHOLD] = 80; const Two s = sine(400, 0.2, 96000), w = run(q, s, 48000, 128, [](P& v, int i) { v[THRESHOLD] = i < 48000 ? 80.f : 30.f; }); const double a = rms(w.l, 40000, 47000), b = rms(w.l, 88000, 95000); double most = 0; for (int i = 48000; i < 70000; i += 240) most = std::max(most, rms(w.l, i, i + 480)); check(dB(most / std::max(a, b)) < 0.7, "no bump as Threshold moves", dB(most / std::max(a, b))); }
}
static void taps() { // what the page is told: what the glue takes, and the note
    InsertProc pr; pr.prepare(48000); pr.provisionLib(INS_MORTAR); InsertSlot s = fresh(); s.p[GLUE] = 100; s.p[THRESHOLD] = 20; s.p[UNDER] = 60; Two t(48000); kick(t, 0.1, 0.8, 50); Clock k; TapGrSink sink; sink.prepare(1024); double least = 0, note = 0; int short1 = 0;
    for (int i = 0; i + 1024 <= t.n(); i += 1024) { sink.reset(0, 0, true, false); pr.process(s, &t.l[size_t(i)], &t.r[size_t(i)], 1024, k, 1, nullptr, nullptr, &sink); short1 += sink.grCount != 1024 || sink.keyCount != 1024; for (int j = 0; j < sink.grCount; ++j) least = std::min(least, double(sink.gr[size_t(j)].db[0])); for (int j = 0; j < sink.keyCount; ++j) note = std::max(note, std::fabs(double(sink.key[size_t(j)]))); }
    std::printf("the page is told of %.1f dB of glue and a note of %.2f\n", least, note); check(least < -3 && least > -30, "it says what the glue takes", least); check(note > 0.05, "and how high the note is", note); check(short1 == 0, "for every sample", short1);
}
static void asleep() {
    auto f = fxl::makeMortar(); f->prepare(48000); FxCtx c; P p = full(); p[RING] = 100; Two t = drums(0.1); float a[96], b[96]; for (int i = 0; i < 4800; i += 96) f->process(p.p, &t.l[size_t(i)], &t.r[size_t(i)], a, b, 96, c);
    float z[96] = {}; for (int i = 0; i < 48000 * 9; i += 96) f->process(p.p, z, z, a, b, 96, c); check(!f->waiting(), "it sleeps"); check(a[95] == 0, "without a sound");
    f->process(p.p, &t.l[0], &t.r[0], a, b, 96, c); check(f->waiting(), "and wakes");
    // Under turned to nothing and left: no note is begun that nobody hears, so it sleeps soon after the kick
    { auto g = fxl::makeMortar(); g->prepare(48000); P q = none(); q[RING] = 100; q[UNDER] = 50; Two k = falling(50, 100, 0.03, 0.05, 1.0, 0.4); for (int i = 0; i < 960; i += 96) g->process(q.p, z, z, a, b, 96, c); q[UNDER] = 0; for (int i = 0; i < 960; i += 96) g->process(q.p, z, z, a, b, 96, c);
      for (int i = 4608; i + 96 <= k.n(); i += 96) g->process(q.p, &k.l[size_t(i)], &k.r[size_t(i)], a, b, 96, c); for (int i = 0; i < 24000; i += 96) g->process(q.p, z, z, a, b, 96, c); check(!g->waiting(), "it sleeps when Under was turned to nothing"); }
}
static void folding() { // what folds back under a tone of 5001 Hz driven 18 dB: all that stands on none of its overtones
    constexpr int N = 16384, TURNS = 1707;
    for (int c = 0; c < KINDS; ++c) {
        P p = none(); p[KIND] = float(50 * c); p[DRIVE] = 50; Two t(2 * N); for (int i = 0; i < 2 * N; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.25 * std::sin(2 * M_PI * TURNS * i / N));
        const Two o = run(p, t); double all = 0, tone = 0, mean = 0; for (int i = N; i < 2 * N; ++i) { all += double(o.l[size_t(i)]) * double(o.l[size_t(i)]) / N; mean += double(o.l[size_t(i)]) / N; }
        for (int h = 1; h * TURNS < N / 2; ++h) { double re = 0, im = 0; for (int i = N; i < 2 * N; ++i) { const double w = 2 * M_PI * double((int64_t(h) * TURNS * i) % N) / N; re += double(o.l[size_t(i)]) * std::cos(w); im += double(o.l[size_t(i)]) * std::sin(w); } tone += 2 * (re * re + im * im) / (double(N) * N); }
        const double g = 10 * std::log10(std::max(1e-14, all - tone - mean * mean) / tone); std::printf("  kind %d folds %.0f dB\n", c, g); check(g < -60, "aliasing", c);
    }
}
int main() {
    std::vector<std::thread> t;
    for (void (*f)() : { off, kinds, never, pauses, lateness, pieces, sides, ill, loudness, punch, rattle, again, tail, tops, under, glue, taps, asleep, clicks, folding }) t.emplace_back(f);
    t.emplace_back([] { anything(48000, 1, 120); }); t.emplace_back([] { anything(44100, 2, 60); }); t.emplace_back([] { anything(96000, 3, 50); });
    for (auto& x : t) x.join();
    if (bad) std::printf("%d FAILED\n", int(bad)); else std::printf("all passed\n");
    return bad != 0;
}
