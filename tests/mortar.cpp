// s88mortar: MORTAR (docs/MORTAR.md). Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include "Mortar.h"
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

static void off() {
    const Two in = drums(0.5);
    for (int k = 0; k < 2; ++k) { InsertSlot s = fresh(); if (k) s.mix = 0; else s.type = INS_OFF; const Two o = slot(s, in); check(!std::memcmp(o.l.data(), in.l.data(), size_t(in.n()) * 4) && !std::memcmp(o.r.data(), in.r.data(), size_t(in.n()) * 4), "off is bit for bit"); }
    InsertProc pr; pr.prepare(48000); pr.provisionLib(INS_MORTAR); InsertSlot s = fresh(); Two o = in; Clock k; int last = -1;
    for (int i = 0; i + 128 <= in.n(); i += 128) { s.mix = i < 9000 ? 100 : 0; pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], 128, k, 1); }
    for (int i = 0; i < in.n() - 128; ++i) if (o.l[size_t(i)] != in.l[size_t(i)]) last = i;
    check(last < 9000 + 9600, "off again within 0.2 s", last);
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
        check(up > (loud > 0.4 ? 3 : 6) && dn < -6, "attack", up); check(std::fabs(body) < 1, "attack leaves the rest", body); check(tail < -10 && more > 8, "sustain", tail); check(std::fabs(front) < 1, "sustain leaves the front", front);
    }
}
static void tops() {
    Two n(48000); Dice d; for (int i = 0; i < 48000; ++i) n.l[size_t(i)] = n.r[size_t(i)] = float(0.1 * (d() * 2 - 1));
    auto band = [&](const P& p, double hz) { const Two o = run(p, n); double s = 0; for (int k = 0; k < 24; ++k) { const double b = bin(o.l, 8192, 32768, hz * (1 + 0.005 * k), 48000); s += b * b; } return 10 * std::log10(s); };
    P p = none(); const double low = band(p, 200), high = band(p, 12000); p[DAMP] = 100; const double dl = band(p, 200) - low, dh = band(p, 12000) - high; std::printf("damp: %+.1f dB at 200 Hz, %+.1f at 12 kHz\n", dl, dh); check(std::fabs(dl) < 0.3 && dh < -6, "damp", dh);
    const Two t = sine(3000, 0.05, 48000), lo = sine(60, 0.2, 48000); p = none(); p[CRUNCH] = 100; const double h3 = dB(bin(run(p, t).l, 8192, 32768, 9000, 48000) / 0.05), l3 = dB(bin(run(p, lo).l, 8192, 32768, 180, 48000) / 0.2); std::printf("crunch: a third harmonic %.0f dB at 3 kHz, %.0f at 60 Hz\n", h3, l3); check(h3 > -20 && l3 < -30, "crunch is for the top", l3);
}
static void under() {
    P p = none(); p[UNDER] = 100; p[RING] = 60; P q = none();
    // it is on its note, silent before and after, and the same way up as the kick
    for (int midi : { 26, 31, 40 }) for (double loud : { 0.4, 0.02 }) {
        Two t(48000 * 7); kick(t, 0.5, loud, 48); p[NOTE] = float(midi - 24) / 24 * 100; const Two w = run(p, t), n = run(q, t); Two o(t.n()); for (int i = 0; i < t.n(); ++i) o.l[size_t(i)] = w.l[size_t(i)] - n.l[size_t(i)];
        const double hz = 440 * std::pow(2, (midi - 69) / 12.0); double best = 0, at = 0; for (double c = -60; c <= 60; c += 2) { const double b = bin(o.l, 31200, 24000, hz * std::pow(2, c / 1200), 48000); if (b > best) { best = b; at = c; } }
        const double level = dB(rms(o.l, 28800, 33600) / loud), was = rms(o.l, 0, 23990), after = rms(o.l, 48000 * 6, 48000 * 7);
        // (the two together are more than either: at once, and for as long as a kick lasts where it is on the kick's own note)
        double together = 0; const int from = [&] { int i = 0; while (i < o.n() - 1 && o.l[size_t(i)] == 0) ++i; return i; }(); for (int i = from; i < from + (midi == 31 ? 4000 : 500); ++i) together += double(o.l[size_t(i)]) * double(n.l[size_t(i)]);
        std::printf("under, note %d: %+.0f cents, %.1f dB of the kick, with it %s\n", midi, at, level, together > 0 ? "yes" : "NO");
        check(std::fabs(at) <= 8, "on its note", at); check(level > -20 && level < 3, "as loud as the kick is", level); check(was < 1e-7 && after == 0, "silent before, and after its time", after); check(together > 0, "in phase with the kick", together);
    }
    // it never takes from the kick: whatever the kick and the note, what is under 200 Hz with it is not 1 dB less than without
    { double least = 0; int many = 0, woke = 0; const auto near = [](const V& v, int at) { double s = 0; for (int i = -720; i < 720; ++i) s += (0.5 + 0.5 * std::cos(M_PI * i / 720)) * double(v[size_t(at + i)]) * double(v[size_t(at + i)]); return 10 * std::log10(s + 1e-12); };
      P k = none(); for (double hz : { 42.0, 50.0, 55.0, 65.0 }) for (double deep : { 60.0, 100.0, 200.0 }) for (double falls : { 0.02, 0.035 }) for (double lasts : { 0.08, 0.15, 0.3 }) {
        Two t(48000); double ph = 0; for (int i = 4800; i < t.n(); ++i) { const double s = i / 48000.0 - 0.1; ph += 2 * M_PI * (hz + deep * std::exp(-s / falls)) / 48000; t.l[size_t(i)] = t.r[size_t(i)] = float(0.5 * std::exp(-s / lasts) * std::sin(ph)); }
        k[UNDER] = 0; const Two bare = run(k, t); double top = -200; for (int i = 4800; i < 47000; i += 240) top = std::max(top, near(bare.l, i));
        for (int midi : { 24, 31, 36, 43 }) for (float u : { 33.f, 66.7f, 100.f }) for (float ring : { 30.f, 52.f, 80.f }) { k[UNDER] = u; k[NOTE] = float(midi - 24) / 24 * 100; k[RING] = ring; const Two w = run(k, t); ++many; woke += w.l != bare.l; for (int i = 4800; i < 47000; i += 240) { const double b = near(bare.l, i); if (b > top - 24) least = std::min(least, near(w.l, i) - b); } }
      }
      std::printf("under, on %d kicks and notes: %d woke it, the least of the two together %.2f dB of the kick\n", many, woke, least); check(least > -1, "the note never takes from the kick", least); check(woke == many, "each of them woke it", woke); }
    // kicks close together, each with its note, and none let go
    for (double sr : { 48000.0, 96000.0 }) for (double gap : { 0.08, 0.12, 0.16 }) { Kick d; d.prepare(sr); Two t(int(sr * 1.3)); for (int j = 0; j < 6; ++j) { double ph = 0; for (int i = 0; i < int(gap * sr); ++i) { const double s = i / sr; ph += 2 * M_PI * (50 + 130 * std::exp(-s / 0.03)) / sr; t.l[size_t(int((0.1 + j * gap) * sr) + i)] = float(0.5 * std::exp(-s / 0.06) * std::sin(ph)); } } int hits = 0, lets = 0; for (float x : t.l) { hits += d.run(double(x)); lets += d.held(); } check(hits == 6 && lets == 0, "six kicks close together", hits * 10 + lets); }
    // a thump that is no kick, and a kick upon it: the kick is still heard, and once
    { int missed = 0, twice = 0; for (double after : { 0.02, 0.035, 0.05, 0.065 }) for (double hz : { 60.0, 80.0, 110.0 }) for (double high : { 0.05, 0.1, 0.15 }) { Kick d; d.prepare(48000); int hits = 0; double ph = 0; for (int i = 0; i < 24000; ++i) { const double s = i / 48000.0 - 0.1, u = s - after; if (u > 0) ph += 2 * M_PI * (50 + 130 * std::exp(-u / 0.03)) / 48000; hits += d.run((s > 0 ? high * std::sin(2 * M_PI * hz * s) * std::exp(-s / 0.1) : 0) + (u > 0 ? 0.5 * std::exp(-u / 0.15) * std::sin(ph) : 0)); } missed += hits < 1; twice += hits > 1; }
      std::printf("a kick soon after a thump: %d missed, %d twice, of 36\n", missed, twice); check(missed <= 1, "a kick soon after a thump", missed); check(twice == 0, "and once", twice); }
    // the song's key
    { Two t(96000); kick(t, 0.1, 0.4, 48); p[RING] = 100; p[KEY] = 100; p[NOTE] = 37.5; const Two o = run(p, t, 48000, 128, nullptr, 7), n = run(p, t, 48000, 128, nullptr, 9); check(bin(o.l, 40000, 24000, 48.999, 48000) > 3 * bin(o.l, 40000, 24000, 55, 48000) && bin(n.l, 40000, 24000, 55, 48000) > 3 * bin(n.l, 40000, 24000, 48.999, 48000), "it follows the key"); p[KEY] = 0; p[RING] = 60; }
    // what is no kick: hats, a snare, a hum; a bass that plays its line
    auto extra = [&](const Two& t) { const Two w = run(p, t), n = run(q, t); double s = 0; for (int i = 0; i < t.n(); ++i) { const double e = double(w.l[size_t(i)]) - double(n.l[size_t(i)]); s += e * e; } return std::sqrt(s / t.n()); };
    { Two t(96000); Dice d; for (double b = 0; b < 2; b += 0.25) add(t, b, [&](double s) { return 0.3 * std::exp(-s * 18) * ((d() * 2 - 1) * 0.6 + 0.6 * std::sin(2 * M_PI * 190 * s)); }, 0.2, 48000); check(extra(t) == 0, "a snare does not wake it", extra(t)); }
    { Two t(96000); for (int i = 0; i < 96000; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.2 * std::min(1.0, i / 4800.0) * std::sin(2 * M_PI * 50 * i / 48000)); check(extra(t) == 0, "nor does a hum", extra(t)); }
    { // a saw bass, legato, eight notes; then the same under a kick on every beat
        Two t(48000 * 4), k(48000 * 4); double ph = 0, lp = 0; const int line[8] = { 33, 33, 40, 36, 33, 31, 38, 35 };
        for (int i = 0; i < t.n(); ++i) { const int n = i / 24000; const double s = (i % 24000) / 48000.0, f = 440 * std::pow(2, (line[n] - 69) / 12.0); ph += f / 48000; ph -= std::floor(ph); lp += (2 * ph - 1 - lp) * 0.08; t.l[size_t(i)] = t.r[size_t(i)] = float(0.25 * lp * std::min(1.0, s * 200) * (0.6 + 0.4 * std::exp(-s * 6)) * std::min(1.0, (0.5 - s) * 100)); }
        Kick d; d.prepare(48000); int hits = 0; for (int i = 0; i < t.n(); ++i) hits += d.run(double(t.l[size_t(i)])) && i > 12000; check(hits <= 1, "nor a bass", hits);
        for (double b = 0; b < 4; b += 0.5) kick(k, b, 0.5, 48); d.reset(); hits = 0; for (int i = 0; i < t.n(); ++i) hits += d.run(double(t.l[size_t(i)] + k.l[size_t(i)])); std::printf("under a bass: %d of 8 kicks\n", hits); check(hits >= 5 && hits <= 8, "it hears a kick over a bass", hits);
    }
    // kicks one after another, tones that ring over: no step where one takes over from another
    { Two t(96000); for (double b = 0.05; b < 2; b += 0.3) kick(t, b, 0.3, 48); p[RING] = 100; const Two w = run(p, t), n = run(q, t); double step = 0; for (int i = 2; i < t.n(); ++i) { auto e = [&](int j) { return double(w.l[size_t(j)]) - double(n.l[size_t(j)]); }; step = std::max(step, std::fabs(e(i) - 2 * e(i - 1) + e(i - 2))); } std::printf("under, a kick upon a tone: bends by %.5f\n", step); check(step < 0.002, "no click as it starts again", step); }
}
// a kick as a plain falling sine: from HZ + DEEP down to HZ, dying away in LASTS; it is let go between CUT and CUT + 5 ms
static Two falling(double hz, double deep, double falls, double lasts, double secs = 1.2, double loud = 0.2, double cut = 1e9, double sr = 48000) {
    Two t(int(secs * sr)); double ph = 0;
    for (int i = int(0.1 * sr); i < t.n(); ++i) { const double s = i / sr - 0.1; t.l[size_t(i)] = t.r[size_t(i)] = float(loud * std::exp(-s / lasts) * std::sin(ph) * std::clamp((cut + 0.005 - s) / 0.005, 0.0, 1.0)); ph += 2 * M_PI * (hz + deep * std::exp(-s / falls)) / sr; }
    return t;
}
static void pairs() { // the note and the kick, where they could part badly
    // the kick is cut off: the note goes to its own pitch, and does not stay where the kick was
    { P p = none(); p[UNDER] = 50; p[NOTE] = float(33 - 24) / 24 * 100; p[RING] = float(100 * std::log(1 / 0.05) / std::log(80)); const Two o = run(p, falling(55, 100, 0.035, 0.15, 1.2, 0.2, 0.045));
      std::vector<double> at; for (int i = 26400; i < 32000; ++i) if (o.l[size_t(i - 1)] <= 0 && o.l[size_t(i)] > 0) at.push_back(i - 1 + double(-o.l[size_t(i - 1)]) / double(o.l[size_t(i)] - o.l[size_t(i - 1)]));
      const double hz = at.size() > 1 ? 48000 * double(at.size() - 1) / (at.back() - at.front()) : 0; std::printf("a kick cut off: the note is %.1f Hz half a second on\n", hz); check(std::fabs(hz - 55) < 0.5, "a kick cut off lets the note go", hz); }
    // a bass that is only at the sides stays there; and a kick at one side takes nothing from the other
    { Two k = falling(55, 100, 0.035, 0.15), t = k; for (int i = 0; i < t.n(); ++i) { const float b = float(0.05 * std::sin(2 * M_PI * 60 * i / 48000)); t.l[size_t(i)] += b; t.r[size_t(i)] -= b; }
      P p = none(); p[UNDER] = 66.7f; p[NOTE] = 40; p[RING] = 70; const Two o = run(p, t); double least = 0; for (int i = 6000; i < 50000; i += 800) { double s = 0; for (int j = i; j < i + 1600; ++j) s += std::pow(0.5 * double(o.l[size_t(j)] - o.r[size_t(j)]), 2); least = std::min(least, dB(std::sqrt(s / 1600) / (0.05 / std::sqrt(2)))); }
      std::printf("a bass at the sides: %.2f dB at the least\n", least); check(least > -0.5, "a bass at the sides stays", least);
      Two one = k; std::fill(one.r.begin(), one.r.end(), 0.f); const Two q = run(p, one); double gone = 0; for (int i = 0; i < q.n(); ++i) gone = std::max(gone, std::fabs(double(q.l[size_t(i)] - q.r[size_t(i)]))); check(gone < 0.25, "a kick at one side", gone); }
    // a low one, slow to die: never 1 dB less with the note
    { double least = 0; for (double hz : { 30.0, 35.0, 40.0 }) for (float u : { 50.f, 83.3f, 100.f }) for (float n : { 0.f, 25.f, 60.f }) { const Two t = falling(hz, 120, 0.035, 0.16); P p = none(); const Two b = run(p, t); p[UNDER] = u; p[NOTE] = n; p[RING] = float(100 * std::log(0.75 / 0.05) / std::log(80)); const Two w = run(p, t);
        for (int i = 5000; i < 24000; i += 240) least = std::min(least, dB(rms(w.l, i, i + 1440) / rms(b.l, i, i + 1440))); }
      std::printf("low kicks with the note: %.2f dB at the least\n", least); check(least > -1, "a low kick loses nothing", least); }
    // the note is driven with the kit: it has overtones when there is Drive, and none without
    { const Two t = falling(55, 100, 0.035, 0.08, 1.2, 0.2, 0.06); double third[2]; for (int k = 0; k < 2; ++k) { P p = none(); p[UNDER] = 50; p[NOTE] = float(33 - 24) / 24 * 100; p[RING] = 80; p[DRIVE] = k ? 25.f : 0.f; const Two o = run(p, t); third[k] = dB(bin(o.l, 24000, 9600, 165, 48000) / bin(o.l, 24000, 9600, 55, 48000)); }
      std::printf("the note's third: %.0f dB, driven %.0f\n", third[0], third[1]); check(third[0] < -60, "the note is plain without Drive", third[0]); check(third[1] > -26 && third[1] < -10, "the note is driven", third[1]); }
    // what glue gives back does not run ahead of what it takes: Threshold turned at once, and the level never above both ends
    { P p = none(); p[GLUE] = 100; p[THRESHOLD] = 80; const Two t = sine(400, 0.2, 96000), o = run(p, t, 48000, 128, [](P& q, int i) { q[THRESHOLD] = i < 48000 ? 80.f : 30.f; }); const double a = rms(o.l, 40000, 47000), b = rms(o.l, 88000, 95000); double most = 0; for (int i = 48000; i < 70000; i += 240) most = std::max(most, rms(o.l, i, i + 480)); std::printf("Threshold at once: %.2f dB over\n", dB(most / std::max(a, b))); check(dB(most / std::max(a, b)) < 0.7, "no bump as Threshold moves", dB(most / std::max(a, b))); }
    // it hears alike at every rate
    { int first = -1; for (double sr : { 44100.0, 48000.0, 96000.0, 192000.0 }) { int hits = 0; for (double hz : { 35.0, 50.0, 65.0, 80.0 }) for (double deep : { 40.0, 100.0, 250.0 }) for (double falls : { 0.015, 0.035, 0.08 }) { Kick d; d.prepare(sr); const Two t = falling(hz, deep, falls, 0.15, 0.4, 0.2, 1e9, sr); bool y = false; for (float x : t.l) y = d.run(double(x)) || y; hits += y; } std::printf("at %g: %d of 36 sweeps\n", sr, hits); if (first < 0) first = hits; check(hits == first, "the same at every rate", hits); } }
    // two sounds, dry and with the note: the least that the second is over the first in the low end, where the first is within 24 dB of its top
    const auto least = [](const Two& b, const Two& w, int from, int to) { const auto low = [](const V& v) { V o(v.size()); double a = 0, c = 0; const double k = 1 - std::exp(-2 * M_PI * 200 / 48000); for (size_t i = 0; i < v.size(); ++i) { a += (double(v[i]) - a) * k; c += (a - c) * k; o[i] = float(c); } return o; };
        const V x = low(b.l), y = low(w.l); double top = 0, l = 0; for (int i = from; i < to; i += 240) top = std::max(top, rms(x, i, i + 960)); for (int i = from; i < to; i += 240) if (rms(x, i, i + 960) > 0.063 * top) l = std::min(l, dB(rms(y, i, i + 960) / rms(x, i, i + 960))); return l; };
    // an 808 that does not die away: the note does not stand against it
    for (float n : { 0.f, 50.f, 29.2f, 80.f }) { const Two t = falling(55, 105, 0.035, 1e9, 1.6, 0.5); P p = none(); const Two b = run(p, t); p[UNDER] = 100; p[NOTE] = n; p[RING] = 100; const double l = least(b, run(p, t), 5200, 70000); std::printf("a kick that stays: %.1f dB at the least\n", l); check(l > -1, "a kick that stays loses nothing", l); }
    // two short ones, 65 ms apart: the second is not thinned by what was left of the first
    { const Two one = falling(55, 100, 0.02, 1e9, 0.4, 0.4, 0.025); Two t(48000); for (int i = 0; i < one.n(); ++i) { t.l[size_t(i)] += one.l[size_t(i)]; t.l[size_t(i + 3120)] += one.l[size_t(i)]; } t.r = t.l;
      P p = none(); const Two b = run(p, t); p[UNDER] = 80; p[NOTE] = float(31 - 24) / 24 * 100; p[RING] = float(100 * std::log(20) / std::log(80)); const double l = least(b, run(p, t), 4800 + 3120, 4800 + 3120 + 2400); std::printf("the second of two: %.1f dB at the least\n", l); check(l > -1, "the second of two loses nothing", l); }
    // the note is as loud as the kick is heard, whatever Drive does to it
    { double size[4]; int n = 0; for (float d : { 0.f, 25.f, 66.7f, 100.f }) { const Two t = falling(50, 100, 0.03, 0.12, 1.2, 0.5); P p = none(); p[KIND] = 100; p[DRIVE] = d; const Two b = run(p, t); p[UNDER] = 53.3f; p[NOTE] = 29; p[RING] = 60; const Two w = run(p, t); V note(b.l); for (size_t i = 0; i < note.size(); ++i) note[i] = w.l[i] - b.l[i]; double k = 0, m = 0; for (int i = 5000; i < 9000; ++i) { k = std::max(k, std::fabs(double(b.l[size_t(i)]))); m = std::max(m, std::fabs(double(note[size_t(i)]))); } size[n++] = dB(m / k); }
      std::printf("the note against the kick as heard: %.1f, driven %.1f %.1f %.1f dB\n", size[0], size[1], size[2], size[3]); for (int k = 1; k < 4; ++k) check(std::fabs(size[k] - size[0]) < 2.5, "the note is as loud as the kick is heard", size[k] - size[0]); }
    // a roll whose hits run into each other
    for (double sr : { 44100.0, 48000.0, 96000.0 }) for (double lasts : { 0.04, 0.08, 0.15 }) { Kick d; d.prepare(sr); const Two one = falling(55, 100, 0.035, lasts, 0.2, 0.2, 1e9, sr); int hits = 0; const int from = int(0.1 * sr), gap = int(0.08 * sr); for (int i = 0; i < from; ++i) d.run(0); for (int j = 0; j < 6; ++j) for (int i = 0; i < gap; ++i) hits += d.run(double(one.l[size_t(from + i)])); for (int i = 0; i < from; ++i) hits += d.run(0); std::printf("a roll at %g, dying in %g: %d of 6\n", sr, lasts, hits); check(hits == 6, "a roll of kicks", hits); }
}
static void glue() { // what is 20 dB apart is nearer, and it is no louder
    P p = none(); p[GLUE] = 100; p[THRESHOLD] = 30; Two t = sine(400, 0.3, 96000); for (int i = 0; i < 96000; ++i) if (i / 24000 % 2) t.l[size_t(i)] = t.r[size_t(i)] = 0.1f * t.l[size_t(i)];
    const Two o = run(p, t); const double apart = dB(rms(o.l, 60000, 70000) / rms(o.l, 84000, 94000)); const Two d = drums(3); const double g = dB(rms(run(p, d).l) / rms(d.l)); std::printf("glue: 20 dB is %.1f, drums %+.1f dB\n", apart, g); check(apart < 14, "glue holds", apart); check(std::fabs(g) < 3, "and is no volume", g);
    // it does not hear a low end for more than it is
    const auto by = [&](double hz) { const Two a = sine(hz, 0.3, 48000); return dB(rms(run(p, a).l, 24000) / rms(a.l, 24000)); }; check(by(40) - by(400) > 3, "a low end does not pump it", by(40) - by(400));
    // nor does the note: the hats over it stand as they did
    { Two k(96000), h(96000); kick(k, 0.1, 0.4, 50); for (int i = 0; i < 96000; ++i) h.l[size_t(i)] = h.r[size_t(i)] = float(0.02 * std::sin(2 * M_PI * 6000 * i / 48000)); Two t = k; for (int i = 0; i < 96000; ++i) { t.l[size_t(i)] += h.l[size_t(i)]; t.r[size_t(i)] += h.r[size_t(i)]; }
      P a = none(); a[GLUE] = 100; a[THRESHOLD] = 20; a[RING] = 90; P b = a; b[UNDER] = 100; const Two x = run(a, t), y = run(b, t); double most = 0; for (int at = 6000; at < 80000; at += 4000) most = std::max(most, std::fabs(dB(bin(x.l, at, 4000, 6000, 48000) / bin(y.l, at, 4000, 6000, 48000)))); std::printf("glue: the note moves the hats by %.2f dB\n", most); check(most < 0.1, "the glue does not hear the note", most); }
    // off for a while and on again: no dip as it comes back
    { Two a = sine(400, 0.4, 96000); for (int i = 24000; i < 96000; ++i) a.l[size_t(i)] = a.r[size_t(i)] = 0.02f * a.l[size_t(i)]; P s = none(); s[GLUE] = 100; s[THRESHOLD] = 40; const Two o = run(s, a, 48000, 128, [](P& q, int i) { q[GLUE] = i > 23000 && i < 72000 ? 0.f : 100.f; }); const double dip = dB(rms(o.l, 72000 + 600, 72000 + 1200) / rms(o.l, 90000, 96000)); check(std::fabs(dip) < 1, "on again without a dip", dip); }
}
static void asleep() {
    auto f = fxl::makeMortar(); f->prepare(48000); FxCtx c; P p = full(); p[RING] = 100; Two t = drums(0.1); float a[96], b[96]; for (int i = 0; i < 4800; i += 96) f->process(p.p, &t.l[size_t(i)], &t.r[size_t(i)], a, b, 96, c);
    float z[96] = {}; for (int i = 0; i < 48000 * 7; i += 96) f->process(p.p, z, z, a, b, 96, c); check(!f->waiting(), "it sleeps"); check(a[95] == 0, "without a sound");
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
    for (void (*f)() : { off, kinds, pairs, lateness, pieces, sides, ill, loudness, punch, tops, under, glue, asleep, clicks, folding }) t.emplace_back(f);
    t.emplace_back([] { anything(48000, 1, 120); }); t.emplace_back([] { anything(44100, 2, 60); }); t.emplace_back([] { anything(96000, 3, 50); });
    for (auto& x : t) x.join();
    if (bad) std::printf("%d FAILED\n", int(bad)); else std::printf("all passed\n");
    return bad != 0;
}
