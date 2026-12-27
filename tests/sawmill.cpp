// s88sawmill: SAWMILL (docs/SAWMILL.md). Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "Sawmill.h"
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include "Studio.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <limits>
#include <new>
#include <string>
#include <vector>
using namespace s88;
using namespace s88::sawmill;
typedef std::vector<float> V;
static size_t made = 0, bytes = 0;
void* operator new(size_t n) { ++made; bytes += n; if (void* p = std::malloc(n)) return p; std::abort(); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, size_t) noexcept { std::free(p); }
static int bad = 0;
static void check(bool ok, const char* what, double got = 0) { if (!ok) { ++bad; std::printf("FAILED %s: %g\n", what, got); } }
struct P { float p[insertCapacity]; P() { for (int q = 0; q < insertCapacity; ++q) p[q] = unset(q); p[EVERY] = 44; p[OFFSET] = 5; /* (a run in every bar: there is more to measure) */ } float& operator[](int q) { return p[q]; } float& step(int k, int q) { return p[STEPS + k * EACH + q]; } };
static float list(int k, int many) { return 100.f * float(k) / float(many - 1); }
constexpr double AT[SIZES] = { 1 / 6., .25, 1 / 3., .375, .5, 2 / 3., .75, 1, 4 / 3., 1.5, 2, 8 / 3., 3, 4, 16 / 3., 6, 8, 12, 16 };
struct Dice { uint32_t r = 77; double operator()() { r = r * 1664525u + 1013904223u; return double(r >> 8) / double(1 << 24); } };
struct Two { V l, r; Two(int n = 0) : l(size_t(n)), r(size_t(n)) {} int n() const { return int(l.size()); } };
static double rms(const V& v, int a, int b) { double s = 0; for (int i = a; i < b; ++i) s += double(v[size_t(i)]) * double(v[size_t(i)]); return std::sqrt(s / std::max(1, b - a)); }
static double dB(double x) { return 20 * std::log10(x + 1e-12); }

// where the song is at each sample: a tempo that stands, or turns; a start anywhere; a loop
struct Play {
    double sr = 48000, bpm = 120, start = 0; double from = 0, turn = 0, origin = 0; double bar = 16, swing = 50; int late = 0; bool stands = false; std::function<double(double)> lane; // (lane: the tempo at a second)
    double tempo(int i) const { return lane ? lane(double(i / 64 * 64) / sr) : bpm; }
    double inc(int i) const { return tempo(i) / 60 * 4 / sr; }
};
struct Clocked { std::vector<double> at; Clocked(const Play& s, int n) : at(size_t(n) + 1) { double q = s.start; for (int i = 0; i <= n; ++i) { at[size_t(i)] = q; q += s.inc(i); } }
    double sample(double q) const { const auto it = std::lower_bound(at.begin(), at.end(), q); if (it == at.begin()) return *it == q ? 0 : -1; if (it == at.end()) return 1e12; const double i = double(it - at.begin()); return i - (*it - q) / (*it - *(it - 1)); } };
typedef std::function<void(P&, int)> Turn;
static Two run(P p, const Two& in, const Play& s, int block = 128, const Turn& turn = nullptr, std::vector<std::vector<float>>* seen = nullptr) {
    auto f = fxl::makeSawmill(); f->prepare(s.sr); Two o(in.n()); const Clocked k(s, in.n()); size_t was = 0;
    V a(256), b(256);
    for (int i = 0; i < in.n();) {
        int n = std::min(block, in.n() - i); if (s.lane) n = std::min(n, 64 - i % 64); // (the engine cuts a block where the tempo turns)
        if (turn) turn(p, i);
        FxCtx c; c.pos16 = k.at[size_t(i)]; c.inc16 = s.inc(i); c.bpm = s.tempo(i); c.running = !s.stands; c.seed = 5; SongGrid grid; grid.from = s.origin; grid.start = s.from; grid.length = s.turn; grid.bar = s.bar; grid.swing = s.swing; grid.late = s.late; c.late = s.late; if (s.stands) c.pos16 = s.start, c.inc16 = 0; c.grid = &grid;
        std::copy_n(&in.l[size_t(i)], n, a.data()); std::copy_n(&in.r[size_t(i)], n, b.data());
        was = made; f->process(p.p, a.data(), b.data(), &o.l[size_t(i)], &o.r[size_t(i)], n, c); check(made == was, "nothing is made as it plays");
        if (seen) { std::vector<float> m(METERS); f->meters(m.data()); m.push_back(float(i)); seen->push_back(m); }
        i += n;
    }
    return o;
}
static Two noise(int n, uint32_t seed = 9) { Two t(n); Dice d; d.r = seed; float a = 0, b = 0; for (int i = 0; i < n; ++i) { a += (float(d() * 2 - 1) - a) * 0.4f; b += (float(d() * 2 - 1) - b) * 0.4f; t.l[size_t(i)] = a * 0.3f; t.r[size_t(i)] = b * 0.3f; } return t; }
/** how far back the sound at a place comes from: the shift at which it is the same to the bit; -1 none near */
static int shift(const Two& o, const Two& in, int at, int guess, int reach = 4) {
    for (int k = 0; k <= reach; ++k) for (int s : { k, -k }) {
        const int from = at - guess - s; if (from < 0 || at + 12 >= o.n()) continue;
        if (!std::memcmp(&o.l[size_t(at)], &in.l[size_t(from)], 12 * 4)) return guess + s;
    }
    return -1000000;
}
// a kit: a kick, a snare, hats. Made up here, nothing sampled. early: hits that come that much before the line, seconds
static Two kit(const Play& s, int n, double early = 0) {
    Two t(n); const Clocked k(s, n); Dice d;
    for (int bar = int(s.start / 16); bar < int(k.at.back() / 16) + 1; ++bar) for (int j = 0; j < 16; ++j) {
        const double at = k.sample(bar * 16 + j) - early * s.sr; if (at < 0 || at >= n) continue;
        const bool kick = j == 0 || j == 7 || j == 10, snare = j == 4 || j == 12, hat = j % 2 == 0;
        for (int i = int(std::ceil(at)); i < std::min(n, int(at + 0.3 * s.sr)); ++i) {
            const double u = (i - at) / s.sr; double x = 0, y = 0;
            if (kick) x += 0.7 * std::exp(-u * 14) * std::sin(2 * M_PI * (50 * u + 4 * (1 - std::exp(-u * 40))));
            if (snare) x += 0.35 * std::exp(-u * 22) * std::sin(2 * M_PI * 190 * u) + 0.3 * std::exp(-u * 26) * (d() * 2 - 1);
            if (hat) y += 0.12 * std::exp(-u * 90) * (d() * 2 - 1);
            t.l[size_t(i)] += float(x + y * 0.8); t.r[size_t(i)] += float(x + y);
        }
    }
    return t;
}
static Two tone(double hz, int n, double sr) { Two t(n); for (int i = 0; i < n; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(std::min(1.0, double(i) * i / (0.0009 * sr * sr)) * 0.4 * std::sin(2 * M_PI * hz * i / sr) + std::min(1.0, double(i) * i / (0.0009 * sr * sr)) * 0.1 * std::sin(2 * M_PI * hz * 2.99 * i / sr)); return t; }
static P plain() { P p; p[EVERY] = 0; p[CHANGE] = list(SAME, CHANGES); p[SIZE] = list(10, SIZES); return p; }

static void bare() { // as it comes, to the bit
    Play s; const Two in = kit(s, 96000);
    P p; p[EVERY] = 0; Two o = run(p, in, s); check(!std::memcmp(o.l.data(), in.l.data(), 96000 * 4) && !std::memcmp(o.r.data(), in.r.data(), 96000 * 4), "nothing to do is bit for bit");
    p[PLAYS] = 100; o = run(p, in, s); check(!std::memcmp(o.l.data(), in.l.data(), 96000 * 4), "slices in their own places are bit for bit");
    o = run(P(), in, s); const int four = int(Clocked(s, 96000).sample(12)); check(!std::memcmp(o.l.data(), in.l.data(), size_t(four) * 4), "bit for bit up to the run");
    P q; q[HEARD] = 100; o = run(q, in, s); check(rms(o.l, 0, four) == 0, "only the repeats: nothing before", rms(o.l, 0, four)); check(rms(o.l, four + 14000, 90000) > 0.01, "and then they are heard");
    // over it: the dry sound is all there
    q[HEARD] = 50; o = run(q, in, s); double most = 0; for (int i = 0; i < four; ++i) most = std::max(most, double(std::fabs(o.l[size_t(i)] - in.l[size_t(i)]))); check(most == 0, "over: the same up to the run", most);
}
static void grid() { // every division, tempo and rate: where each repeat is read from, to the sample
    double worst = 0; int n = 0;
    for (double sr : { 44100.0, 48000.0, 96000.0 }) for (double bpm : { 60.0, 120.0, 174.0 }) for (int z = 0; z < SIZES; ++z) {
        Play s; s.sr = sr; s.bpm = bpm; s.start = 3.37; const double d = AT[z], L = 16 + 16 * (z % 2), one = 60 / bpm / 4 * sr;
        const Two in = noise(int((L - s.start + d * 5) * one)); const Clocked k(s, in.n());
        P p = plain(); p[SIZE] = list(z, SIZES); const int press = int(std::ceil(k.sample(L) / 32) * 32);
        const Two o = run(p, in, s, 32, [&](P& q, int i) { q[HOLD] = i >= press ? 100 : 0; });
        for (int r = 1; r < 4; ++r) {
            const double line = k.sample(L + r * d), src = k.sample(L), next = k.sample(L + (r + 1) * d); if (next >= in.n()) break;
            const int at = int(line) + int(one * d * 0.35), got = shift(o, in, at, int(std::lround(line - src)));
            const double off = std::fabs(got - (line - src)); worst = std::max(worst, off); ++n;
            if (off > 1.01) { std::printf("  %g %g size %d repeat %d\n", sr, bpm, z, r); check(false, "a repeat stands on the grid", got - (line - src)); return; }
            // and it is all there from its line on
            const int first = int(std::ceil(line)) + 1; if (shift(o, in, first, got, 0) != got) { std::printf("  %g %g size %d repeat %d\n", sr, bpm, z, r); check(false, "the line itself is whole"); return; }
        }
    }
    std::printf("grid: %d repeats, the furthest %.2f samples from its line\n", n, worst);
}
static void lane() { // a tempo that turns while it repeats
    Play s; s.start = 0; s.lane = [](double t) { return 90 + 40 * std::min(1.0, t / 5); };
    const Two in = noise(48000 * 6); const Clocked k(s, in.n()); double worst = 0;
    for (int z : { 7, 8, 10, 12, 13 }) {
        P p = plain(); p[SIZE] = list(z, SIZES); const double L = 16, d = AT[z]; const int press = int(std::ceil(k.sample(L) / 32) * 32);
        const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= press ? 100 : 0; });
        for (int r = 1; L + (r + 1) * d < k.at.back() - 1; ++r) { const double line = k.sample(L + r * d), g = line - k.sample(L); const int got = shift(o, in, int(line) + 200, int(std::lround(g)), 40); worst = std::max(worst, std::fabs(got - g)); }
    }
    std::printf("a tempo from 90 to 130: the furthest %.2f samples from its line\n", worst); check(worst <= 2, "a tempo lane", worst);
}
static void pressed() { // a button that comes late plays at once what the line began; one let go gives the sound back
    Play s; const Two in = noise(48000 * 4); const Clocked k(s, in.n());
    for (double after : { 0.02, 0.5, 1.3, 3.9 }) {
        P p = plain(); const double L = 18, d = 2; const int press = int(k.sample(L + after) / 128) * 128 + 128, go = int(k.sample(L + 9.3) / 128) * 128;
        const double grid = L + std::floor((k.at[size_t(press)] - L) / d) * d, src = k.sample(grid);
        const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= press && i < go ? 100 : 0; });
        const double line = k.sample(grid + d * 2); check(std::fabs(shift(o, in, int(line) + 3000, int(std::lround(line - src))) - (line - src)) <= 1, "held: from the line before it", after);
        const int back = go + 400; check(!std::memcmp(&o.l[size_t(back)], &in.l[size_t(back)], size_t(in.n() - back) * 4), "let go: as it comes, within 9 ms", after);
        check(!std::memcmp(o.l.data(), in.l.data(), size_t(press) * 4), "nothing before it is pressed");
    }
    // on the line: it ends with a beat
    P p = plain(); p[LETGO] = 100; const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= 48000 && i < 62000 ? 100 : 0; });
    const auto last = [&](const Two& x) { int at = 0; for (int i = 0; i < in.n(); ++i) if (x.l[size_t(i)] != in.l[size_t(i)]) at = i; return double(at); };
    check(last(o) < k.sample(24) + 700, "at its end: it ends with the piece", last(o) - k.sample(24));
    // let go on a line, as a lane does: no piece more
    for (int late : { 0, 128, 512 }) { const int go = int(k.sample(20)) + late; const Two e = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= 48000 && i < go ? 100 : 0; }); check(last(e) < go + 700, "let go on the line, it is over", last(e) - go); }
}
static void byItself() { // where the runs are, in a loop and from the middle
    for (double bpm : { 60.0, 120.0, 123.0, 174.3 }) { Play s; s.bpm = bpm; std::vector<std::vector<float>> m; const Two in = noise(48000 * 20); P p = plain(); p[EVERY] = list(6, EVERIES); p[OFFSET] = list(4, 64); p[LENGTH] = list(3, LENGTHS);
    // every 2 bars, a bar on, half a bar long. A loop of 3 bars from the fifth: at 16 .. 24 of each 48
    Play loop = s; loop.from = 64; loop.turn = 48; run(p, in, loop, 32, nullptr, &m); const Clocked k(s, in.n());
    int wrong = 0, on = 0; for (const auto& x : m) { const double q = k.at[size_t(x.back())], at = std::fmod(q, 48); const bool should = at > 18.1 && at < 23.8, isn = at < 15.9 || at > 24.1; if (x[2] == 1) ++on; if ((should && x[2] != 1) || (isn && x[2] == 1)) ++wrong; }
    std::printf("runs in a loop at %g: %d wrong of %d\n", bpm, wrong, on); check(wrong == 0 && on > 500, "a loop's runs are where the song has them", wrong);
    // a loop that began when the transport was already at 16 (SongGrid.from): the song is at 64 there, and the runs are where they were
    Play late = loop; late.start = late.origin = 16; m.clear(); run(p, in, late, 32, nullptr, &m); const Clocked kl(late, in.n());
    wrong = on = 0; for (const auto& x : m) { const double at = std::fmod(kl.at[size_t(x.back())] - 16, 48); if (x[2] == 1) { ++on; if (at < 15.9 || at > 24.1) ++wrong; } }
    check(wrong == 0 && on > 500, "and so when it began later", wrong);
    // from the middle of a run: from its next line on the same cut as ever
    Play mid = s; mid.start = 16 + 1.3; P r = plain(); r[EVERY] = list(4, EVERIES); r[OFFSET] = 0; r[LENGTH] = list(5, LENGTHS); r[SIZE] = list(10, SIZES);
    const Two o = run(r, in, mid); const Clocked km(mid, in.n()); const double line = km.sample(22), g = line - km.sample(18); check(std::fabs(shift(o, in, int(line) + 2000, int(std::lround(g))) - g) <= 1, "started in the middle, it is on the grid", g); }
}
static void turns() { // a run's sizes
    const auto seq = [](int change, int first, int until, int after, double span) { P p; p[CHANGE] = list(change, CHANGES); p[UNTIL] = list(until, SIZES); p[AFTER] = list(after - 1, 8); Sizes s; s.begin(p.p, AT[first], span); std::vector<double> v; double sum = 0; while (sum < (span > 0 ? span : 16) - 1e-6 && v.size() < 200) { v.push_back(s.now()); sum += s.now(); s.next(); } v.push_back(sum); return v; };
    check(seq(HALVES, 10, 7, 1, 4) == std::vector<double>({ 2, 1, 1, 4 }), "halves"); check(seq(DOUBLES, 7, 13, 1, 16)[3] == 4, "doubles");
    for (int c : { FASTER, SLOWER }) for (double span : { 4.0, 8.0, 16.0 }) { const auto v = seq(c, c == FASTER ? 10 : 4, c == FASTER ? 4 : 10, 2, span); check(std::fabs(v.back() - span) < 1e-6, "a run that speeds up ends on its line", v.back()); check(c == FASTER ? v[1] < v[0] : v[1] > v[0], "and it goes the right way"); }
    for (int z = 0; z < SIZES; ++z) check(std::fabs(size(list(z, SIZES)) - AT[z]) < 1e-9, "a size"); for (int k = -32; k <= 32; ++k) check(slice(sliceAt(k)) == k, "a slice", k);
}
static void pattern() { // each step plays the slice it says
    Play s; const Two in = noise(48000 * 8); const Clocked k(s, in.n()); P p = plain(); p[PLAYS] = 100; p[CUT] = 50;
    const int to[16] = { 1, 2, 1, 4, 13, 6, 7, 5, 9, 9, 9, 12, 16, 14, 3, 0 }; for (int j = 0; j < 16; ++j) p.step(j, SLICE) = sliceAt(to[j]);
    const Two o = run(p, in, s); int wrong = 0;
    for (int bar = 1; bar < 4; ++bar) for (int j = 0; j < 16; ++j) {
        const double line = k.sample(bar * 16 + j); const int at = int(line) + 1500;
        if (to[j] == 0) { if (rms(o.l, at, at + 1000) != 0) ++wrong; continue; }
        double back = j - (to[j] - 1); if (back < 0) back += 16;
        const double g = line - k.sample(bar * 16 + j - back); if (std::fabs(shift(o, in, at, int(std::lround(g))) - g) > 1.01) { ++wrong; std::printf("  bar %d step %d\n", bar, j); }
    }
    check(wrong == 0, "every step plays its slice", wrong);
    // the first bar has none behind it: it comes as it is, and nothing is silent that should not be
    check(rms(o.l, int(k.sample(4)) + 500, int(k.sample(5)) - 900) > 0.02, "the first bar sounds");
    // backwards
    P b = plain(); b[PLAYS] = 100; b[CUT] = 50; b.step(5, SLICE) = sliceAt(-1); const Two w = run(b, in, s); const int a = int(k.sample(16 + 5)), z = int(k.sample(17)); double best = 1;
    for (int d = -12; d <= 12; ++d) { double e = 0, t = 0; for (int i = 1000; i < 4000; ++i) { const double x = double(w.l[size_t(a + i)]), y = double(in.l[size_t(z - i + d)]); e += (x - y) * (x - y); t += y * y; } best = std::min(best, e / t); } check(best < 0.05, "backwards", best);
    // up an octave
    const Two t = tone(200, 48000 * 6, 48000); P h = plain(); h[PLAYS] = 100; h.step(6, SLICE) = sliceAt(3); h.step(6, HIGH) = 50 + 12 / 48.f * 100; const Two u = run(h, t, s); int cross = 0; const int f = int(k.sample(16 + 6)) + 300; for (int i = f; i < f + 2000; ++i) cross += u.l[size_t(i)] <= 0 && u.l[size_t(i + 1)] > 0; check(cross >= 16 && cross <= 18, "an octave up", cross);
}
static void clicks() { // the steepest bend of a smooth sound, at every seam, against the sound itself
    struct Case { const char* name; std::function<void(P&)> set; double most; };
    const Case all[] = {
        { "the default", [](P&) {}, 0 }, { "1/64", [](P& p) { p[SIZE] = list(1, SIZES); p[CHANGE] = 0; p[LENGTH] = 100 * 5 / 7.f; }, 0 }, { "1/64 T", [](P& p) { p[SIZE] = 0; p[CHANGE] = 0; }, 0 },
        { "backwards", [](P& p) { p[TURN] = 100; p[CHANGE] = 0; }, 0 }, { "pitch down", [](P& p) { p[PITCH] = list(9, 25); }, 0 }, { "pitch up", [](P& p) { p[PITCH] = list(17, 25); }, 0 },
        { "tape stop", [](P& p) { p[STOP] = 100; }, 0 }, { "gate", [](P& p) { p[GATE] = 40; }, 0 }, { "speeds up", [](P& p) { p[CHANGE] = list(FASTER, CHANGES); p[LENGTH] = 100 * 5 / 7.f; p[UNTIL] = list(1, SIZES); }, 0 },
        { "slices", [](P& p) { p[PLAYS] = 100; for (int j = 0; j < 16; ++j) p.step(j, SLICE) = sliceAt(j % 3 ? (j * 5) % 16 + 1 : -(j + 1)); }, 0 }, { "slices in 32", [](P& p) { p[PLAYS] = 100; p[CUT] = 100; for (int j = 0; j < 32; ++j) { p.step(j, SLICE) = sliceAt((j * 7) % 32 + 1); p.step(j, OPEN) = 60; } }, 0 },
        { "by hand", [](P& p) { p[EVERY] = 0; }, 0 } };
    for (double sr : { 44100.0, 48000.0, 96000.0 }) for (const Case& c : all) {
        Play s; s.sr = sr; const int n = int(sr * 8); const Two in = tone(80, n, sr); P p; c.set(p);
        const Two o = run(p, in, s, 128, c.name[0] == 'b' && c.name[1] == 'y' ? Turn([&](P& q, int i) { q[HOLD] = (i / 13000) % 2 ? 100 : 0; }) : Turn(nullptr));
        const auto bend = [&](const V& v) { double m = 0; for (int i = 2; i < n; ++i) m = std::max(m, std::fabs(double(v[size_t(i)]) - 2 * double(v[size_t(i - 1)]) + double(v[size_t(i - 2)]))); return m; };
        const auto step = [&](const V& v) { double m = 0; for (int i = 1; i < n; ++i) m = std::max(m, std::fabs(double(v[size_t(i)]) - double(v[size_t(i - 1)]))); return m; };
        const double a = step(o.l) / step(in.l), b = bend(o.l) * sr * sr / 48000 / 48000; if (sr == 48000) std::printf("seams, %-14s steepest step %.2f of the dry, sharpest bend %.4f (dry %.4f)\n", c.name, a, b, bend(in.l));
        if (b > 0.004) for (int i = 2, k = 0; i < n && k < 4; ++i) if (std::fabs(double(o.l[size_t(i)]) - 2 * double(o.l[size_t(i - 1)]) + double(o.l[size_t(i - 2)])) * sr * sr / 48000 / 48000 > 0.004) { ++k; std::printf("  %s %.0f: at %d, %.5f sixteenths\n", c.name, sr, i, i / sr * 8); }
        check(a < 4.5, c.name, a); check(b < 0.012, c.name, b);
    }
}
static void whole() { // a hit on the line keeps its attack; one just before it is not cut in two
    for (double early : { 0.0, 0.004, 0.010, 0.018 }) for (int z : { 7, 10, 13 }) {
        Play s; const Two in = kit(s, 48000 * 6, early); const Clocked k(s, in.n()); P p; p[CHANGE] = 0; p[SIZE] = list(z, SIZES); p[EVERY] = list(4, EVERIES); p[OFFSET] = list(2, 64); p[LENGTH] = list(3, LENGTHS);
        const Two o = run(p, in, s); double worst = 0;
        for (int bar = 1; bar < 3; ++bar) for (double at = AT[z]; at < 8 - 1e-9; at += AT[z]) {
            const double line = k.sample(bar * 16 + 8 + at), src = k.sample(bar * 16 + 8); const int g = int(std::lround(line - src));
            // from the hit's start (it may be early) its first 20 ms are those of the hit that was cut
            const int a = int(line - early * 48000); double e = 0, t = 0; for (int i = 0; i < 960; ++i) { const double x = double(o.l[size_t(a + i)]), y = double(in.l[size_t(a + i - g)]); e += (x - y) * (x - y); t += y * y; }
            worst = std::max(worst, std::sqrt(e / t));
        }
        std::printf("a hit %.0f ms before the line, size %.0f/16: its attack differs %.1f dB\n", early * 1000, AT[z], dB(worst)); check(worst < 0.35, "the attack is whole", worst);
    }
}
static void seeds() { // the same dice each time; other ones for another seed
    Play s; const Two in = noise(48000 * 24); P p; p[CHANCE] = 50; p[VARY] = 60; p[EVERY] = list(1, EVERIES); p[LENGTH] = list(1, LENGTHS); p[OFFSET] = 0;
    const Two a = run(p, in, s), b = run(p, in, s); check(a.l == b.l && a.r == b.r, "the same each time"); P q = p; q[SEED] = list(41, 100); const Two c = run(q, in, s); check(a.l != c.l, "another seed, other dice");
    // each pass of a loop of four bars falls the same: what sounds is taken from the same places
    Play l = s; l.turn = 64; std::vector<std::vector<float>> m; run(p, in, l, 128, nullptr, &m); int diff = 0, on = 0; const int pass = 48000 * 8 / 128; for (int i = pass / 2; i < pass; ++i) { on += m[size_t(i)][2] == 1; diff += m[size_t(i)][2] != m[size_t(i + pass)][2] || std::fabs(m[size_t(i)][3] - m[size_t(i + pass)][3]) > 1e-4f; } check(diff == 0 && on > 100, "a loop falls the same each pass", diff);
    // and half of them come
    p[VARY] = 0; m.clear(); run(p, noise(48000 * 60), s, 128, nullptr, &m); double have = 0; for (const auto& x : m) have += x[2] == 1; const double share = have / double(m.size()) / 0.5; std::printf("chance 50 %%: %.0f %% of the runs\n", share * 100); check(share > 0.38 && share < 0.62, "the chance is what it says", share);
    P d; d[PLAYS] = 100; d[DICE] = 60; const Two e = run(d, in, s), f = run(d, in, s); check(e.l == f.l && e.l != in.l, "the pattern's dice too");
}
static void blocks() { // the same sound at any block size
    const auto same = [](const P& p, const char* what) {
        Play s; s.bpm = 133.7; const Two in = kit(s, 48000 * 8); const Two a = run(p, in, s, 128); double m = 0;
        for (int block : { 1, 17, 64, 100, 256 }) { const Two b = run(p, in, s, block); for (int i = 0; i < in.n(); ++i) m = std::max(m, double(std::max(std::fabs(a.l[size_t(i)] - b.l[size_t(i)]), std::fabs(a.r[size_t(i)] - b.r[size_t(i)])))); }
        std::printf("blocks of 1, 17, 64, 100, 256, %s: %g apart at most\n", what, m); check(m < 1e-4, "any block sounds the same", m);
    };
    same(P(), "the default"); P p; p[PITCH] = 60; p[FILTER] = 30; p[FALL] = 20; p[STOP] = 40; p[PAN] = 50; p[TURN] = 50; p[VARY] = 50; p[CHANGE] = list(FASTER, CHANGES); same(p, "all of it");
    P q; q[PLAYS] = 100; q[DICE] = 50; for (int j = 0; j < 16; ++j) { q.step(j, SLICE) = sliceAt((j * 11) % 16 + 1); q.step(j, HIGH) = j % 4 == 1 ? 62.5f : 50; } same(q, "slices");
}
static void becomes() { // what becomes of each repeat
    Play s; const Two in = tone(300, 48000 * 4, 48000); const Clocked k(s, in.n()); P base; base[CHANGE] = 0; base[LENGTH] = list(5, LENGTHS); base[OFFSET] = 0; base[SIZE] = list(13, SIZES);
    const auto level = [&](const Two& o, const V& v, int r) { (void)o; const int a = int(k.sample(16 + 4 * r)) + 2000; return rms(v, a, a + 12000); };
    P p = base; p[FALL] = 50; Two o = run(p, in, s); for (int r = 1; r < 4; ++r) check(std::fabs(dB(level(o, o.l, r) / level(o, o.l, r - 1)) + 6) < 0.3, "each falls 6 dB", dB(level(o, o.l, r) / level(o, o.l, r - 1)));
    p = base; p[PAN] = 100; o = run(p, in, s); check(level(o, o.r, 1) < 0.01 && level(o, o.l, 2) < 0.01 && level(o, o.r, 2) > 0.1, "side to side", level(o, o.r, 1));
    p = base; p[FILTER] = 0; const Two n = noise(48000 * 4); o = run(p, n, s); check(level(o, o.l, 3) < level(o, o.l, 1) * 0.8, "it closes", level(o, o.l, 3) / level(o, o.l, 1));
    p = base; p[PITCH] = list(7, 25); o = run(p, in, s); int cross = 0; const int a = int(k.sample(16 + 4)) + 2000; for (int i = a; i < a + 9600; ++i) cross += o.l[size_t(i)] <= 0 && o.l[size_t(i + 1)] > 0; std::printf("a repeat 5 semitones down of 300 Hz: %.0f Hz\n", cross * 5.0); check(std::fabs(cross * 5.0 - 224.7) < 6, "in tune", cross * 5.0);
    p = base; p[GATE] = 50; o = run(p, in, s); const int h = int(k.sample(16 + 4 + 2.2)); check(rms(o.l, h, h + 6000) < 1e-5, "the gate is shut");
}
static void ill() { // a NaN, an infinity, a huge number; settings that are none; a place that jumps about
    Play s; Two in = kit(s, 96000 * 2); in.l[50000] = std::numeric_limits<float>::quiet_NaN(); in.r[70000] = std::numeric_limits<float>::infinity(); in.l[80000] = 1e30f; const Two o = run(P(), in, s); const int k = int(Clocked(s, in.n()).sample(28));
    for (int i = k + 800; i < in.n(); ++i) if (!std::isfinite(o.l[size_t(i)]) || std::fabs(o.l[size_t(i)]) > 4) { check(false, "what is held is a number", i); break; }
    Dice d; auto f = fxl::makeSawmill(); f->prepare(48000); double top = 0; const Two t = kit(s, 256 * 40);
    for (int r = 0; r < 4000; ++r) {
        P p; if (r % 3 == 0) for (int q = 0; q < COUNT; ++q) p[q] = float(d() * 100); p[HOLD] = d() < 0.3 ? 100 : 0;
        FxCtx c; const double bpm = 10 + d() * 600; c.inc16 = bpm / 60 * 4 / 48000; c.pos16 = d() < 0.2 ? d() * 4000 - 100 : r * 0.02; c.running = d() < 0.8; c.bpm = bpm; SongGrid grid; grid.late = d() < 0.1 ? 5000 : 0; if (d() < 0.3) grid.bar = 1 + int(d() * 512); if (d() < 0.3) grid.swing = 50 + d() * 25; if (d() < 0.3) { grid.start = 32; grid.length = 16 * (1 + int(d() * 4)); } c.grid = &grid;
        const int n = 1 + int(d() * 256); V a(t.l.begin() + (r % 40) * 256, t.l.begin() + (r % 40) * 256 + n), b = a, x(256), y(256); f->process(p.p, a.data(), b.data(), x.data(), y.data(), n, c); for (int i = 0; i < n; ++i) { if (!std::isfinite(x[size_t(i)])) { check(false, "always a number", r); return; } top = std::max(top, double(std::fabs(x[size_t(i)]))); }
    }
    std::printf("4000 blocks of anything: the loudest %.2f\n", top); check(top < 40, "never far too loud", top); // (+12 dB of LEVEL, and what goes over)
}
static void asleep() { // silence costs nothing, and a held piece is not lost to it
    Play s; Two in(48000 * 20); const Two kitOnly = kit(s, 48000 * 2); std::copy(kitOnly.l.begin(), kitOnly.l.end(), in.l.begin()); std::copy(kitOnly.r.begin(), kitOnly.r.end(), in.r.begin());
    P p = plain(); const Two o = run(p, in, s, 128, [](P& q, int i) { q[HOLD] = i > 60000 ? 100 : 0; }); check(rms(o.l, 48000 * 18, 48000 * 20) > 0.01, "a held piece sounds as long as it is held", rms(o.l, 48000 * 18, 48000 * 20));
    InsertProc pr; pr.prepare(48000); pr.provisionLib(INS_SAWMILL); InsertSlot sl; sl.type = INS_SAWMILL; for (int q = 0; q < insertCapacity; ++q) sl.p[q] = insertUnset(sl.type, q); Clock k; k.inc16 = 1 / 6000.0; k.running = true; V l(128), r(128); double quiet = 0;
    for (int i = 0; i < 48000 * 8 / 128; ++i) { std::fill(l.begin(), l.end(), i < 200 ? 0.1f : 0.f); r = l; pr.process(sl, l.data(), r.data(), 128, k, 1); k.pos16 += 128 * k.inc16; if (i > 48000 * 7 / 128) quiet += rms(l, 0, 128); } check(quiet == 0, "silence", quiet);
}
// in a song: after an effect that is late, and round a loop, the same cuts
static std::vector<float> render(const std::string& js, int late, int blocks, int mode, bool still = false) {
    Studio studio; studio.prepare(48000, 128); check(studio.setSong(js), "the song is read"); studio.setTransport(mode, 0, 0, 100); Engine& e = studio.engine(); V l(128), r(128), out;
    e.process(l.data(), r.data(), nullptr, 128); if (late) e.testLatency(0, 0, late); for (int b = 0; b < 3; ++b) { e.process(l.data(), r.data(), nullptr, 128); studio.idle(); }
    if (!still) e.command({ Command::Play }); for (int b = 0; b < blocks; ++b) { e.process(l.data(), r.data(), nullptr, 128); out.insert(out.end(), l.begin(), l.end()); } return out;
}
static void inSong() {
    std::string notes; for (int i = 0; i < 16; ++i) notes += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":" + std::to_string(40 + (i * 7) % 19) + ",\"l\":1,\"v\":100}";
    const auto song = [&](const std::string& mill) { return "{\"v\":3,\"name\":\"T\",\"bpm\":123,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"loop\":[1,3],\"tracks\":[{\"name\":\"A\",\"phase\":1,\"mode\":0,\"level\":80,\"pan\":0,\"inserts\":[{\"type\":\"FILTER\",\"on\":0}" + mill + "],\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}}"; };
    const std::string on = song(",{\"type\":\"SAWMILL\"}"), off = song("");
    const int bar = int(48000 * 240 / 123.0), blocks = bar * 5 / 128; const V a = render(on, 0, blocks, 0), z = render(off, 0, blocks, 0), b = render(on, 1000, blocks, 0);
    const auto apart = [](const V& x, const V& y, int d, int from, int to) { double e = 0, t = 1e-12; for (int i = from; i < to; ++i) { const double u = double(x[size_t(i + d)]) - double(y[size_t(i)]); e += u * u; t += double(y[size_t(i)]) * double(y[size_t(i)]); } return std::sqrt(e / t); };
    const int end = blocks * 128 - 2000; check(apart(a, z, 0, bar, end) > 0.2, "it is heard in a song", apart(a, z, 0, bar, end)); check(rms(z, bar, end) > 0.01, "the song sounds");
    double best = 9; int at = 0; for (int d = 900; d <= 1100; ++d) { const double x = apart(b, a, d, bar, end); if (x < best) { best = x; at = d; } } std::printf("after an effect 1000 samples late: the same %d later, %.4f apart\n", at, best); check(at == 1000 && best < 0.02, "late, it cuts where it did", best);
    const V loop = render(on, 0, blocks, 1), dry = render(off, 0, blocks, 1); double worst = 0; // (in the song: a loop of two bars. Each pass as the one before)
    worst = apart(loop, loop, 2 * bar, bar / 2, bar * 5 / 2); std::printf("a loop's pass against the one before: %.4f apart\n", worst); check(apart(loop, dry, 0, bar, end) > 0.2, "it is heard in a loop"); check(worst < 0.1, "each pass the same", worst);
}
static void lanes() { // the song's lanes reach its settings, the hundredth and past it too, in the first insert and in the third
    std::string notes; for (int i = 0; i < 16; ++i) notes += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":" + std::to_string(40 + (i * 7) % 19) + ",\"l\":1,\"v\":100}";
    std::string p; for (int q = 0; q < COUNT; ++q) p += (q ? "," : "") + std::to_string(int(q == PLAYS || q == CUT ? 100 : unset(q)));
    const auto song = [&](int slot, const std::string& to) {
        std::string ins, vals; for (int k = 0; k < slot; ++k) ins += "{\"type\":\"FILTER\",\"on\":0},"; for (int k = 0; k < 16; ++k) vals += (k ? "," : "") + std::string("5");
        return "{\"v\":3,\"name\":\"T\",\"bpm\":123,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"phase\":1,\"mode\":0,\"level\":80,\"pan\":0,\"inserts\":[" + ins + "{\"type\":\"SAWMILL\",\"mix\":100,\"p\":[" + p + "]}],\"patch\":{\"algo\":11,\"filter\":0,\"level\":90,\"slop\":0,\"ops\":[{\"type\":\"OSC\",\"wave\":0,\"level\":100,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":0}}]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]" + (to.empty() ? "" : ",\"lanes\":[{\"dst\":\"" + to + "\",\"vals\":[" + vals + "],\"play\":\"LOOP\",\"on\":1}]") + "}]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":4}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"machine\":{\"dac\":\"CLEAN\"}}"; };
    const int blocks = int(48000 * 240 / 123.0) * 3 / 128; int moved = 0, all = 0; double least = 9;
    for (int slot : { 0, 2 }) { const V still = render(song(slot, ""), 0, blocks, 0);
        for (int k : { 27, 28, 29, 99, 100, 101, 102, 105, 130, 153, 155 }) { const V x = render(song(slot, "INSERT " + std::to_string(slot + 1) + " P" + std::to_string(k)), 0, blocks, 0); double e = 0, t = 1e-12; for (size_t i = x.size() / 3; i < x.size(); ++i) { e += double(x[i] - still[i]) * double(x[i] - still[i]); t += double(still[i]) * double(still[i]); } const double d = std::sqrt(e / t); ++all; moved += d > 0.02; least = std::min(least, d); if (d <= 0.02) std::printf("insert %d P%d does not move: %g\n", slot + 1, k, d); } }
    std::printf("lanes: %d of %d settings move the sound, the least by %.3f of it\n", moved, all, least); check(moved == all, "a lane reaches it", moved);
}
static void price() {
    using clock = std::chrono::steady_clock; Play s; const int n = 48000 * 4; const Two in = kit(s, n);
    const auto time = [&](const P& p, int type) { double best = 1e9; for (int r = 0; r < 5; ++r) { auto f = type == INS_SAWMILL ? fxl::makeSawmill() : fxl::make(type); f->prepare(48000); V x(128), y(128), a, b; double sum = 0; for (int i = 0; i + 128 <= n; i += 128) { a.assign(in.l.begin() + i, in.l.begin() + i + 128); b.assign(in.r.begin() + i, in.r.begin() + i + 128); FxCtx c; c.pos16 = i / 6000.0; c.inc16 = 1 / 6000.0; c.running = true; const auto t = clock::now(); f->process(p.p, a.data(), b.data(), x.data(), y.data(), 128, c); sum += std::chrono::duration<double, std::nano>(clock::now() - t).count(); } best = std::min(best, sum / n); } return best; };
    P none; none[EVERY] = 0; P all; all[EVERY] = list(4, EVERIES); all[OFFSET] = 0; all[LENGTH] = list(5, LENGTHS); all[SIZE] = list(4, SIZES); all[CHANGE] = 0; all[PITCH] = list(14, 25); all[FILTER] = 30; P cut = all; cut[PITCH] = 50; cut[FILTER] = 50; P up = all; up[PITCH] = 100; P h; for (int q = 0; q < 16; ++q) h[q] = 50;
    const double hall = time(h, INS_HALL16), a = time(none, INS_SAWMILL), b = time(cut, INS_SAWMILL), c = time(all, INS_SAWMILL), d = time(up, INS_SAWMILL); const auto cy = [&](double x) { return x / hall * 364; };
    std::printf("a sample: as it comes %.1f ns, repeats %.1f, pitched and filtered %.1f, up octaves %.1f. HALL 16, whose price is 364, %.1f: so %.0f, %.0f, %.0f and %.0f; asked %d, %d, %d, %d\n", a, b, c, d, hall, cy(a), cy(b), cy(c), cy(d), cost(none.p), cost(cut.p), cost(all.p), cost(up.p));
}
static void memory() {
    for (double sr : { 44100.0, 48000.0, 96000.0 }) { const size_t was = bytes; auto f = fxl::makeSawmill(); f->prepare(sr); const double mb = double(bytes - was) / 1048576; std::printf("memory at %.0f: %.2f MB, the longest piece %.2f s\n", sr, mb, longest(sr)); check(mb < (sr > 50000 ? 4.2 : 2.2), "memory", mb); check(std::fabs(longest(sr) - 5.35) < 1e-9, "as long at any rate, and a bar at 45 BPM fits", longest(sr)); }
    std::printf("an insert slot without it: %zu bytes\n", sizeof(InsertSlot));
}
// ---- the third round's: a line each for what was found (docs/SAWMILL.md, Round 3)
static double back(const Two& o, const Two& in, double line, double src, int into = 600) { return shift(o, in, int(line) + into, int(std::lround(line - src)), 3) - (line - src); } // (how far off its place a piece was taken; huge: not from there)
static void metre() { // a bar is the song's: in a waltz 12 sixteenths, in 7/8 14, in 5/4 20
    for (double bar : { 12.0, 14.0, 20.0 }) {
        Play s; s.bar = bar; const Two in = noise(48000 * 12); const Clocked k(s, in.n()); int wrong = 0;
        // the pattern: a bar's steps, each a sixteenth, and step 3 plays slice 1 in every bar
        P p = plain(); p[PLAYS] = 100; p.step(2, SLICE) = sliceAt(1); Two o = run(p, in, s);
        for (int b = 1; b < 4; ++b) for (int j = 0; j < int(bar); ++j) { const double at = k.sample(b * bar + j); if (!(std::fabs(back(o, in, at, j == 2 ? k.sample(b * bar) : at)) <= 1.01)) ++wrong; }
        check(wrong == 0, "the pattern begins again with the bar", wrong);
        // every bar, a beat before its end (three beats in, as it starts, is past a waltz's end)
        P q = plain(); q[EVERY] = list(4, EVERIES); q[OFFSET] = list(63, 64); q[LENGTH] = list(1, LENGTHS); q[SIZE] = list(7, SIZES); o = run(q, in, s); wrong = 0;
        for (int b = 1; b < 4; ++b) for (int j = 0; j < int(bar); ++j) { const double at = k.sample(b * bar + j), end = b * bar + bar - 4; if (!(std::fabs(back(o, in, at, j > bar - 4 ? k.sample(end) : at)) <= 1.01)) ++wrong; }
        check(wrong == 0, "every bar, at its last beat", wrong);
        // held: a bar of it
        P h = plain(); h[SIZE] = 100; const int press = int(k.sample(bar + 1)); o = run(h, in, s, 128, [&](P& x, int i) { x[HOLD] = i >= press ? 100 : 0; });
        check(std::fabs(back(o, in, k.sample(3 * bar + 5), k.sample(bar + 5))) <= 1.01, "a held bar is the song's bar", bar);
    }
}
static void swung() { // a swung song is cut on its swung lines
    Play s; s.swing = 66; const Two in = noise(48000 * 8); const Clocked k(s, in.n()); P p = plain(); p[PLAYS] = 100; for (int j = 0; j < 16; ++j) p.step(j, SLICE) = sliceAt((j + 3) % 16 + 1);
    const Two o = run(p, in, s); int wrong = 0; for (int b = 1; b < 4; ++b) for (int j = 0; j < 13; ++j) { const auto line = [&](double q) { return k.sample(swayedAt(q, 66, 16, 0)); }; const double at = line(b * 16 + j); if (!(std::fabs(back(o, in, at, line(b * 16 - 16 + j + 3), 100)) <= 2)) ++wrong; }
    check(wrong == 0, "slices are cut on the swung lines", wrong);
}
static void stands() { // the transport stands: what is held repeats in time, and ends when it is let go
    for (float end : { 0.f, 100.f }) { Play s; s.stands = true; s.start = 5.3; const Two in = noise(48000 * 6); P p = plain(); p[LETGO] = end; const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= 60000 && i < 150000 ? 100 : 0; });
        // (its own clock began with the sound: an eighth is 12000 samples from there)
        check(shift(o, in, 48000 + 12000 * 6 + 2000, 12000 * 5) > 0, "held, it goes round"); int last = 0; for (int i = 0; i < in.n(); ++i) if (o.l[size_t(i)] != in.l[size_t(i)]) last = i; check(last > 140000 && last < 150000 + 12000 + 1000, "let go, it is over", last); }
}
static void finer() { // cut finer or coarser as it plays: on the lines of the new cut, and no click
    const Two in = noise(48000 * 10), low = tone(80, 48000 * 10, 48000); Play s; const Clocked k(s, in.n());
    for (int to : { 0, 100 }) for (double at : { 34.6, 35.1, 36.9 }) { P p = plain(); p[PLAYS] = 100; p[CUT] = float(100 - to); for (int j = 0; j < 32; ++j) p.step(j, SLICE) = sliceAt((j * 3 + 1) % (to ? 32 : 8) + 1); const int when = int(k.sample(at) / 128) * 128; const Turn turn = [&](P& q, int i) { if (i >= when) q[CUT] = float(to); };
        const Two o = run(p, in, s, 128, turn), l = run(p, low, s, 128, turn); const int C = to ? 32 : 8; const double len = 16.0 / C; int wrong = 0; for (int j = 0; j < C; ++j) { const int m = (j * 3 + 1) % C; if (!(std::fabs(back(o, in, k.sample(48 + j * len), k.sample((m <= j ? 48 : 32) + m * len))) <= 1.01)) ++wrong; } check(wrong == 0, "another cut, on its own lines", wrong);
        double most = 0; for (int i = when - 10; i < when + 24000; ++i) most = std::max(most, std::fabs(double(l.l[size_t(i)]) - 2 * double(l.l[size_t(i - 1)]) + double(l.l[size_t(i - 2)]))); check(most < 0.001, "and without a click", most); }
}
static void leaps() { // the transport leaps by whole bars: the run is over, and what is heard is what comes in
    auto f = fxl::makeSawmill(); f->prepare(48000); Two in = noise(48000 * 24); Two o(in.n()); P p = plain(); p[EVERY] = list(7, EVERIES); p[OFFSET] = 0; p[LENGTH] = list(5, LENGTHS); SongGrid g; double q = 0;
    for (int i = 0; i + 128 <= 48000 * 4; i += 128) { FxCtx c; c.grid = &g; c.running = true; c.bpm = 120; c.inc16 = 1 / 6000.0; if (i == 375 * 128) q += 32; c.pos16 = q; f->process(p.p, &in.l[size_t(i)], &in.r[size_t(i)], &o.l[size_t(i)], &o.r[size_t(i)], 128, c); q += 128 / 6000.0; }
    check(shift(o, in, 40000, 36000) == 36000, "it ran"); check(!std::memcmp(&o.l[49000], &in.l[49000], 40000 * 4), "a leap of two bars ends the run");
    // out of the way for a while (Mix at 0): nothing of then is heard
    for (bool cut : { false, true }) { f->prepare(48000); double loud = 0; P h = plain(); h[PLAYS] = cut ? 100.f : 0.f; for (int j = 0; j < 16; ++j) h.step(j, SLICE) = sliceAt((j + 3) % 16 + 1); V none(128); q = 0;
        // (it hears two bars, is out of the way for two, and hears nothing for two)
        for (int i = 0; i + 128 <= 48000 * 12; i += 128) { FxCtx c; c.grid = &g; c.running = true; c.bpm = 120; c.inc16 = 1 / 6000.0; c.pos16 = i / 6000.0; const int part = i / (48000 * 4); h[HOLD] = !cut && i > 60000 ? 100.f : 0.f; if (part == 1) { f->missed(); continue; }
            std::fill(none.begin(), none.end(), 0.f); V x(none), y(none); f->process(h.p, part ? none.data() : &in.l[size_t(i)], part ? none.data() : &in.r[size_t(i)], x.data(), y.data(), 128, c); if (part) loud = std::max(loud, rms(x, 0, 128)); }
        check(loud == 0, "back again, nothing of what it held before", loud); }
}
static void slower() { // the tempo turns while a piece repeats: no hole, also behind an effect that is late, and however long it is held
    { Play s; s.lane = [](double t) { return t < 1.6 ? 160 : 100; }; const Two in = tone(300, 48000 * 4, 48000); const Clocked k(s, in.n()); P p = plain(); p[SIZE] = list(13, SIZES); const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= int(k.sample(8.5)) ? 100 : 0; });
      double least = 9; for (int i = 48000; i + 480 < in.n(); i += 240) least = std::min(least, rms(o.l, i, i + 480)); check(least > 0.15, "slower, and no hole before the next piece", least); }
    { Play s; s.late = 4800; s.lane = [](double t) { return t < 2 ? 100 : 160; }; const Two in = noise(48000 * 5); const Clocked k(s, in.n()); P p = plain(); const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= 72000 ? 100 : 0; });
      // (the sound is 4800 samples behind the transport: so are its lines)
      const double src = k.sample(std::floor(k.at[72000 - 4800] / 2) * 2) + 4800; int wrong = 0; for (double q = 16; q < 28; q += 2) { const double line = k.sample(q) + 4800; if (line < in.n() - 4000 && !(std::fabs(back(o, in, line, src)) <= 2)) ++wrong; } check(wrong == 0, "late, another tempo is no leap, and each line is where the sound has it", wrong); }
    { Play s; s.lane = [](double t) { return 120 + 30 * std::sin(t); }; const Two in = noise(48000 * 40); const Clocked k(s, in.n()); P p = plain(); const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i >= 48000 ? 100 : 0; }); const double src = k.sample(std::floor(k.at[48000] / 2) * 2); int wrong = 0;
      for (double q = 200; q < k.at.back() - 4; q += 2) if (!(std::fabs(back(o, in, k.sample(q), src)) <= 2)) ++wrong; check(wrong == 0, "held for 40 seconds as the tempo turns, it is still the same piece", wrong); }
}
static void middle() { // begun in the middle of a run of dotted eighths, its lines are the run's own; and a loop's seam ends a run
    Play s; s.start = 24; const Two in = noise(48000 * 6); const Clocked k(s, in.n()); P p = plain(); p[EVERY] = list(6, EVERIES); p[OFFSET] = list(5, 64); p[LENGTH] = list(5, LENGTHS); p[SIZE] = list(12, SIZES); const Two o = run(p, in, s); // (from 20: 23, 26, 29, 32)
    for (double at : { 28.3, 31.3, 34.3 }) check(at < 29 ? shift(o, in, int(k.sample(at)), 0) == 0 : std::fabs(back(o, in, k.sample(at), k.sample(28.3))) <= 1.01, "the lines of the run it is in", at);
    Play l; l.turn = 32; P q = plain(); q[EVERY] = list(6, EVERIES); q[OFFSET] = list(6, 64); q[LENGTH] = list(6, LENGTHS); q[SIZE] = list(10, SIZES); const Two z = run(q, noise(48000 * 8), l), y = noise(48000 * 8); const Clocked c(l, y.n());
    check(std::fabs(back(z, y, c.sample(30), c.sample(24))) <= 1.01, "it runs up to the loop's seam"); int wrong = 0; for (double at = 32; at < 56; at += 2) wrong += std::memcmp(&z.l[size_t(c.sample(at)) + 700], &y.l[size_t(c.sample(at)) + 700], 4000) != 0; check(wrong == 0, "and not over it", wrong);
}
static void beyond() { // nothing is read that has not been heard: not what the ring had five seconds ago
    const int n = 1 << 18; Two in(n + 60000); const Two loud = noise(60000); std::copy(loud.l.begin(), loud.l.end(), in.l.begin()); std::copy(loud.r.begin(), loud.r.end(), in.r.begin());
    Play s; P p = plain(); p[SIZE] = list(10, SIZES); p[CHANGE] = list(DOUBLES, CHANGES); p[UNTIL] = 100; p[PITCH] = 100; const Two o = run(p, in, s, 128, [&](P& q, int i) { q[HOLD] = i > n + 3000 ? 100 : 0; }); check(rms(o.l, n, n + 58000) == 0, "twice as long and an octave up, it is not read past its end", rms(o.l, n, n + 58000));
    P d = plain(); d[PLAYS] = 100; check(cost(d.p) == 24, "slices as they are"); d[PITCH] = 100; check(cost(d.p) == 400, "slices, and what a hand can hold over them", cost(d.p)); d[PITCH] = 50; d[STOP] = 50; check(cost(d.p) == 220, "and its tape stop", cost(d.p));
}
int main(int argc, char** argv) {
    struct { const char* name; void (*go)(); } all[] = { { "bare", bare }, { "grid", grid }, { "lane", lane }, { "pressed", pressed }, { "byItself", byItself }, { "turns", turns }, { "pattern", pattern }, { "clicks", clicks }, { "whole", whole }, { "seeds", seeds }, { "blocks", blocks }, { "becomes", becomes }, { "ill", ill }, { "asleep", asleep }, { "inSong", inSong }, { "lanes", lanes }, { "metre", metre }, { "swung", swung }, { "stands", stands }, { "finer", finer }, { "leaps", leaps }, { "slower", slower }, { "middle", middle }, { "beyond", beyond }, { "memory", memory }, { "price", price } };
    for (const auto& t : all) if (argc < 2 || !std::strcmp(argv[1], t.name)) { const int was = bad; t.go(); std::printf("%s %s\n", bad == was ? "ok" : "NOT", t.name); }
    std::printf(bad ? "%d FAILED\n" : "sawmill: all well\n", bad); return bad != 0;
}
