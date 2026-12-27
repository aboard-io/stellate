// s88camshaft: CAMSHAFT (docs/CAMSHAFT.md). Keep the checks in release builds too.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "Camshaft.h"
#include "Insert.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <atomic>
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
using namespace s88::camshaft;
typedef std::vector<float> V;
static int bad = 0;
static void check(bool ok, const char* what, double got = 0) { if (!ok) { ++bad; std::printf("FAILED %s: %g\n", what, got); } }
// what is asked of the heap while `watched`
static std::atomic<bool> watched { false }; static std::atomic<long> taken { 0 };
void* operator new(size_t n) { if (watched) ++taken; if (void* p = std::malloc(n ? n : 1)) return p; std::abort(); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, size_t) noexcept { std::free(p); }

static double dB(double x) { return 20 * std::log10(x + 1e-12); }
static float list(int k, int many) { return 100.f * float(k) / float(many - 1); }
static float len(int steps) { return 100.f * float(steps - LEAST) / float(STEPS - LEAST); }
struct Two { V l, r; Two(int n = 0) : l(size_t(n)), r(size_t(n)) {} int n() const { return int(l.size()); } };
static double rms(const V& v, int a = 0, int b = -1) { if (b < 0) b = int(v.size()); double s = 0; for (int i = a; i < b; ++i) s += double(v[size_t(i)]) * double(v[size_t(i)]); return std::sqrt(s / std::max(1, b - a)); }
static double apart(const Two& a, const Two& b, int from = 0) { double m = 0; for (int i = from; i < std::min(a.n(), b.n()); ++i) m = std::max({ m, double(std::fabs(a.l[size_t(i)] - b.l[size_t(i)])), double(std::fabs(a.r[size_t(i)] - b.r[size_t(i)])) }); return m; }

// a slot of it with these rows, every other lane empty, and the settings that a test turns
struct Slot : InsertSlot {
    Slot(std::vector<std::pair<int, std::string>> rows = {}) {
        type = INS_CAMSHAFT; for (int q = 0; q < insertCapacity; ++q) p[q] = insertUnset(type, q);
        auto r = std::make_shared<Rows>(); for (auto& [l, t] : rows) readRow(t, l, r->at[size_t(l)]); cams = r;
        p[OUTPUT] = 50;
    }
    Slot& set(int q, float v) { p[q] = v; return *this; }
    Slot& lane(int l, int steps, float amount = 100) { p[LANE + l * EACH + LENGTH] = len(steps); p[LANE + l * EACH + AMOUNT] = amount; return *this; }
};
struct Song_ { double bpm = 120, at = 0; bool running = true; SongGrid grid; std::function<double(double)> tempo, moves; std::function<bool(int)> stops; FxCtx ctx; bool withCtx = false; };
typedef std::function<void(InsertSlot&, int)> Turn;
static Two run(InsertSlot s, const Two& in, double sr = 48000, int block = 128, const Song_& song = {}, const Turn& turn = nullptr, InsertProc* own = nullptr) {
    std::unique_ptr<InsertProc> made; if (!own) { made.reset(new InsertProc()); own = made.get(); own->prepare(sr, true, true, true); own->provisionSteps(s); own->atOnce(); }
    Two o = in; double pos = song.at;
    for (int i = 0; i < in.n(); i += block) {
        const int n = std::min(block, in.n() - i); if (turn) turn(s, i);
        Clock k; k.sr = sr; k.bpm = song.tempo ? song.tempo(pos) : song.bpm; k.inc16 = k.bpm / 15 / sr; k.pos16 = song.tempo ? pos : song.at + i * k.inc16; k.running = song.running && !(song.stops && song.stops(i)); if (song.moves) k.pos16 = song.moves(k.pos16); k.grid = song.grid;
        FxCtx c = song.ctx; c.pos16 = k.pos16; c.inc16 = k.inc16; c.bpm = k.bpm; c.running = k.running;
        own->process(s, &o.l[size_t(i)], &o.r[size_t(i)], n, k, 1, song.withCtx ? &c : nullptr); pos += n * k.inc16;
    }
    return o;
}
static Two flat(int n, float v = 0.5f) { Two t(n); std::fill(t.l.begin(), t.l.end(), v); t.r = t.l; return t; }
static Two sine(double hz, double a, int n, double sr = 48000) { Two t(n); for (int i = 0; i < n; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(a * std::sin(2 * M_PI * hz * i / sr)); return t; }
static Two pad(int n, double sr = 48000, double a = 0.045) { // a chord of saws, a little apart on both sides
    Two t(n); const double hz[5] = { 110, 164.81, 220, 261.63, 329.63 };
    for (int v = 0; v < 5; ++v) for (int c = 0; c < 2; ++c) for (int h = 1; h < 14; ++h) { const double f = hz[v] * (1 + (c ? 0.0021 : -0.0017) * (v % 2 ? 1 : -1)) * h, g = a / h / (1 + 0.012 * f / 100 * h / 3); V& o = c ? t.r : t.l; double re = 1, im = 0; const double cr = std::cos(2 * M_PI * f / sr), ci = std::sin(2 * M_PI * f / sr); for (int i = 0; i < n; ++i) { o[size_t(i)] += float(g * im); const double x = re * cr - im * ci; im = re * ci + im * cr; re = x; } }
    return t;
}
static Two drums(int n, double sr = 48000) { // a kick on the beat, a hiss on the off beats
    Two t(n); uint32_t r = 7; const double beat = 0.5 * sr;
    for (int i = 0; i < n; ++i) { const double s = std::fmod(i, beat) / sr, h = std::fmod(i + beat / 2, beat) / sr; r = r * 1664525u + 1013904223u; const double w = double(r >> 8) / double(1 << 23) - 1; const double k = 0.6 * std::exp(-s * 9) * std::sin(2 * M_PI * (52 * s + 1.6 * (1 - std::exp(-s * 40)))); t.l[size_t(i)] = float(k + 0.12 * w * std::exp(-h * 50)); t.r[size_t(i)] = float(k + 0.10 * w * std::exp(-h * 50)); }
    return t;
}
// every lane at work
static Slot busy() {
    Slot s({ { LEVEL, "100 60?70 . 80_ 90 40/ 100" }, { FILTER, "10/ 90 40 60/ 20" }, { CRUSH, ". . 60 . 30/ . 90" }, { PITCH, ". 7 . -5 12?50 . 3/ ." }, { PAN, "-80 80/ 0" }, { ECHO, ". . 80 . . . 60?50 ." }, { ROOM, "70 . . . 50/ . ." } });
    s.lane(LEVEL, 7).lane(FILTER, 5).lane(CRUSH, 9).lane(PITCH, 8).lane(PAN, 3).lane(ECHO, 11).lane(ROOM, 13); return s;
}

static void off() {
    const Two in = pad(24000);
    InsertSlot none; Slot dry = busy(); dry.mix = 0; const Slot empty;
    for (const InsertSlot& s : { none, InsertSlot(dry) }) { const Two o = run(s, in); check(apart(o, in) == 0, "off is the same bits"); }
    check(apart(run(empty, in), in) == 0, "no steps is the same bits", apart(run(empty, in), in));
    const Two z = run(busy(), Two(96000)); check(rms(z.l) == 0 && rms(z.r) == 0, "silence in, silence out", rms(z.l));
}
// ---- the grid: a steady 0.5 goes in, and where the level passes its middle is where a step begins (less half its ramp, which is over as the step begins)
static std::vector<double> opens(const Two& o) { std::vector<double> at; const float mid = *std::max_element(o.l.begin(), o.l.end()) / 2; for (int i = 1; i < o.n(); ++i) if (o.l[size_t(i - 1)] < mid && o.l[size_t(i)] >= mid) at.push_back(i - 1 + double((mid - o.l[size_t(i - 1)]) / (o.l[size_t(i)] - o.l[size_t(i - 1)]))); return at; }
static void grid() {
    double worst = 0; int seen = 0;
    for (double sr : { 44100.0, 48000.0, 96000.0 }) for (double bpm : { 71.3, 120.0, 178.0 }) for (int g = 0; g < GRIDS; ++g) for (double swing : { 50.0, 62.0 }) {
        Slot s({ { LEVEL, "100 ." } }); s.lane(LEVEL, 2).set(GRID, list(g, GRIDS)).set(RISE, 0).set(FALL, 0).set(LONG, 100);
        Song_ song; song.bpm = bpm; song.at = 3; song.grid.swing = swing; const Two o = run(s, flat(int(sr * 3)), sr, 128, song); const double D = sixteenths(list(g, GRIDS)), per = sr * 15 / bpm;
        for (double at : opens(o)) {
            const double q = 3 + (at + 0.0015 * sr) / per; double near = 1e9; if (at < sr * 0.02) continue;
            for (long k = long(q / D) / 2 * 2 - 4; k < q / D + 5; k += 2) { const double w = double(k) * D, b = g % 2 ? w : swungAt(w, swing, 16); near = std::fabs(q - b) < std::fabs(near) ? (q - b) : near; }
            worst = std::max(worst, std::fabs(near) * per / sr); ++seen;
        }
    }
    std::printf("the grid: %d steps at six divisions, three tempos, three rates, even and swung: at most %.4f ms off\n", seen, worst * 1000); check(worst < 0.00004 && seen > 1500, "on the grid", worst * 1000);
    // the tempo turns from 90 to 150 while it plays: the place is what counts
    Slot s({ { LEVEL, "100 ." } }); s.lane(LEVEL, 2).set(RISE, 0).set(FALL, 0).set(LONG, 100); Song_ song; song.tempo = [](double at) { return 90 + 60 * std::min(1.0, at / 48); };
    Two in(48000 * 8); in.l.assign(in.l.size(), 0.5f); in.r = in.l; const Two o = run(s, in, 48000, 32, song); double pos = 0; std::vector<double> places; for (int i = 0; i < in.n(); i += 32) { places.push_back(pos); pos += 32 * song.tempo(pos) / 15 / 48000; }
    double off = 0; int n = 0; for (double at : opens(o)) { if (at < 1000) continue; const double t = at + 0.0015 * 48000; const size_t b = size_t(t / 32); const double q = places[b] + (t - double(b) * 32) * song.tempo(places[b]) / 15 / 48000; const double e = std::fabs(q - 2 * std::round(q / 2)) * 15 / song.tempo(q); off = std::max(off, e); ++n; }
    std::printf("the tempo from 90 to 150: %d steps, at most %.4f ms off\n", n, off * 1000); check(off < 0.0001 && n > 20, "on the grid as the tempo turns", off * 1000);
}
// ---- a loop's seam: bars 3 and 4 over and over. Every round has the same steps, a lane of 5 among them, from the seam's own sample
static void seam() {
    Slot s = busy(); s.lane(LEVEL, 5); s.p[LANE + ECHO * EACH + ON] = 0; s.p[LANE + ROOM * EACH + ON] = 0; s.p[LANE + PITCH * EACH + ON] = 0; s.p[LANE + CRUSH * EACH + ON] = 0; s.p[LANE + FILTER * EACH + ON] = 0;
    Song_ song; song.grid.start = 32; song.grid.length = 32; const int round = 48000 * 4; const Two o = run(s, flat(round * 3), 48000, 128, song);
    double worst = 0; for (int i = 400; i < round - 200; ++i) worst = std::max(worst, double(std::fabs(o.l[size_t(i + round)] - o.l[size_t(i + 2 * round)]))); check(worst < 1e-5, "every round of a loop is the same", worst);
    // and it is what the song has there, played straight through
    Song_ through; through.at = 16; const Two w = run(s, flat(48000 * 6), 48000, 128, through); worst = 0; for (int i = 9000; i < round - 200; ++i) worst = std::max(worst, double(std::fabs(o.l[size_t(i + round)] - w.l[size_t(i + 48000 * 2)]))); check(worst < 1e-5, "a loop has what the song has there", worst);
    // begun in the middle of a bar: from the second step on, the same
    Song_ mid; mid.at = 21.4; const Two m = run(s, flat(48000 * 4), 48000, 128, mid); const int shift = int(std::lround(5.4 * 6000)); worst = 0; for (int i = 8000; i < 48000 * 4 - shift; ++i) worst = std::max(worst, double(std::fabs(m.l[size_t(i)] - w.l[size_t(i + shift)]))); check(worst < 1e-5, "begun in the middle of a bar", worst);
    // the insert is given its sound late: its steps are as late
    Song_ late; late.at = 16; late.grid.late = 777; const Two l = run(s, flat(48000 * 4), 48000, 128, late); worst = 0; for (int i = 9000; i < 48000 * 4 - 777; ++i) worst = std::max(worst, double(std::fabs(l.l[size_t(i + 777)] - w.l[size_t(i)]))); check(worst < 1e-5, "as late as its sound", worst);
}
static void unlike() { // a lane of 5 against one of 16: at the middle of each step, both have their own
    Slot s({ { LEVEL, "100 80 60 40 20" }, { PAN, "-100 . . . . . . . . . . . . . . 100" } }); s.lane(LEVEL, 5).lane(PAN, 16).set(LONG, 100); const float lv[5] = { 100, 80, 60, 40, 20 };
    Two o = run(s, flat(6000 * 96)); double worst = 0; const float up = float(0.5 * std::sqrt(2)) / o.l[4500]; for (int i = 0; i < o.n(); ++i) { o.l[size_t(i)] *= up; o.r[size_t(i)] *= up; }
    for (int k = 0; k < 96; ++k) { const double g = double(lv[k % 5]) * double(lv[k % 5]) * 1e-4 * 0.5, l = k % 16 == 0 ? std::sqrt(2) : k % 16 == 15 ? 0 : 1, r = k % 16 == 15 ? std::sqrt(2) : k % 16 == 0 ? 0 : 1; const size_t i = size_t(k * 6000 + 4500); worst = std::max({ worst, std::fabs(double(o.l[i]) - g * l), std::fabs(double(o.r[i]) - g * r) }); }
    check(worst < 1e-3, "lanes of 5 and of 16 each go their own way", worst);
}
static void words() { // held, gliding, likely
    Slot s({ { LEVEL, "100_ 30 . 0/ 100_ 50/ ." } }); s.lane(LEVEL, 7).set(LONG, 50).set(FALL, 0); const Two o = run(s, flat(6000 * 7)); const auto at = [&](double step) { return double(o.l[size_t(step * 6000)]) / double(o.l[5400]); }; // (the make-up is the same for all)
    check(std::fabs(at(0.9) - 1) < 1e-3 && at(1.2) < 1e-3, "two steps held together are one, half as long as both", at(0.9)); check(at(2.5) < 1e-6, "a rest is silent", at(2.5));
    check(std::fabs(at(3.476) - 0.5) < 0.01 && std::fabs(at(4.4) - 1) < 1e-3, "a step glides to the next", at(3.5)); check(std::fabs(at(5.476) - 0.5) < 0.01, "a held pair glides over its last step", at(5.5));
    std::array<Step, STEPS> r; readRow("  50?25_  -3 12.5/ x 7", FILTER, r); check(r[0].much == 50 && r[0].likely == 25 && r[0].tied && r[1].much == 0 && r[2].much == 12.5f && r[2].glides && r[4].much == 7, "a row is read, whatever is in it");
    readRow("-30 9?0", PITCH, r); check(r[0].much == -24 && r[1].likely == 0, "a row's ends");
}
static void dice() {
    Slot s({ { LEVEL, "100?50" } }); s.lane(LEVEL, 2).set(LONG, 100).set(RISE, 0); auto r = std::make_shared<Rows>(); for (Step& x : r->at[LEVEL]) { x.much = 100; x.likely = 50; } s.cams = r;
    const auto falls_ = [&](float seed, float again, double from, int steps) { Slot q = s; q.set(SEED, seed).set(AGAIN, again); Song_ song; song.at = from; const Two o = run(q, flat(6000 * steps), 48000, 128, song); std::string t; for (int k = 0; k < steps; ++k) t += o.l[size_t(k * 6000 + 3000)] > 0.25f ? 'x' : '.'; return t; };
    const std::string a = falls_(7, 100, 0, 128); check(a == falls_(7, 100, 0, 128), "the same dice again"); check(a != falls_(8, 100, 0, 128), "another seed, other dice");
    check(a.substr(40) == falls_(7, 100, 40, 88), "begun later, the same dice"); const long n = std::count(a.begin(), a.end(), 'x'); check(n > 45 && n < 83, "half of them", double(n));
    const std::string bar = falls_(7, 0, 0, 64); check(bar.substr(0, 16) == bar.substr(16, 16) && bar.substr(0, 16) == bar.substr(48, 16), "again each bar"); check(a.substr(0, 16) != a.substr(16, 16), "never again: another bar, other dice");
    // a bar is the song's own: 12 sixteenths in 3/4, 14 in 7/8, and there again from the middle
    for (double metre : { 12.0, 14.0, 20.0 }) { Slot q = s; q.set(SEED, 7).set(AGAIN, 0); const auto it = [&](double from) { Song_ song; song.at = from; song.grid.bar = metre; const Two o = run(q, flat(6000 * 60), 48000, 128, song); std::string t; for (int k = 0; k < 60; ++k) t += o.l[size_t(k * 6000 + 3000)] > 0.25f ? 'x' : '.'; return t; };
        const std::string t = it(0); const size_t b = size_t(metre); check(t.substr(0, b) == t.substr(b, b) && t.substr(0, b) == t.substr(2 * b, b), "again each bar of its own metre", metre); check(t.substr(0, 16) != t.substr(16, 16), "and not each sixteen", metre); check(it(b)[5] == t[5], "from a later bar too", metre); }
}
// ---- block sizes, a pause
static void pieces() {
    Song_ song; song.ctx.lowest = 45; song.withCtx = true; song.grid.swing = 58;
    for (double sr : { 44100.0, 48000.0, 96000.0 }) { const Two in = pad(int(sr * 3), sr), a = run(busy(), in, sr, 128, song); double worst = 0; for (int b : { 1, 37, 256, 1000 }) worst = std::max(worst, apart(a, run(busy(), in, sr, b, song))); std::printf("blocks of 1, 37, 256 and 1000 at %.0f: at most %.1e apart\n", sr, worst); check(worst < 1e-5, "any block size", worst); }
    // a sound, a pause in which all of it rings out, the sound again: as if there had been nothing before it
    Two in = pad(48000 * 14); for (int i = 24000; i < 48000 * 12; ++i) in.l[size_t(i)] = in.r[size_t(i)] = 0; Two again = in; for (int i = 0; i < 24000; ++i) again.l[size_t(i)] = again.r[size_t(i)] = 0;
    for (int b : { 64, 128, 512 }) { const Two x = run(busy(), in, 48000, b, song), y = run(busy(), again, 48000, b, song); const double d = apart(x, y, 48000 * 12); check(d < 1e-5, "after a pause it is as new", d); check(rms(x.l, 48000 * 11, 48000 * 12) == 0, "it rings out to nothing", rms(x.l, 48000 * 11, 48000 * 12)); }
    // MIX to nothing with an echo in the air, and up again: the old echo is gone
    Slot s({ { ECHO, "100" } }); s.lane(ECHO, 2); s.set(TIME, 100).set(BACK, 95); Two hit(48000 * 6); for (int i = 0; i < 4800; ++i) hit.l[size_t(i)] = hit.r[size_t(i)] = 0.5f * float(std::sin(i * 0.05)); hit.l[48000 * 4] = 1e-3f;
    const Two o = run(s, hit, 48000, 128, {}, [](InsertSlot& q, int i) { q.mix = i > 12000 && i < 96000 ? 0.f : 100.f; }); check(rms(o.l, 96100, 48000 * 4) == 0, "what was turned down does not come back", rms(o.l, 96100, 48000 * 4));
    // the lane switched off: what was thrown still rings
    const Two q = run(s, hit, 48000, 128, {}, [](InsertSlot& x, int i) { if (i > 12000) x.p[LANE + ECHO * EACH + ON] = 0; }); check(rms(q.l, 96000, 110000) > 0.01, "a throw rings on when its lane is off", rms(q.l, 96000, 110000));
}
// ---- clicks. How far the sound goes off a smooth path (its fifth difference), against what it does in the middle of a step
static double rough(const Two& o, int a, int b) { double m = 0; for (int i = std::max(a, 6); i < b; ++i) { const V& x = o.l; const size_t k = size_t(i); m = std::max(m, std::fabs(double(x[k]) - 4 * double(x[k - 1]) + 6 * double(x[k - 2]) - 4 * double(x[k - 3]) + double(x[k - 4]))); } return m; }
static double above(const V& v, double hz, double sr, int from = 4800, int to = 1 << 30) { // the loudest millisecond over a frequency, in a part of it
    Biquad a, b; a.highpass(hz, 0.54, sr); b.highpass(hz, 1.31, sr); double e = 0, m = 0; const double k = 1 / (0.001 * sr); for (int i = 0; i < std::min(int(v.size()), to); ++i) { const double y = double(b.run(a.run(v[size_t(i)], 0), 0)); e += (y * y - e) * k; if (i >= from) m = std::max(m, e); } return std::sqrt(m);
}
static void clicks() {
    const int n = 48000 * 4; double worst = -200; const char* which = "";
    struct Case { const char* name; Slot s; };
    std::vector<Case> cases;
    { Slot s({ { LEVEL, "100 . 100 . . 100 40 100" } }); s.lane(LEVEL, 8).set(RISE, 0).set(FALL, 0).set(LONG, 30).set(GRID, list(4, GRIDS)); cases.push_back({ "the hardest gate", s }); }
    { Slot s({ { PAN, "-100 100" } }); s.lane(PAN, 2); cases.push_back({ "from side to side", s }); }
    { Slot s({ { FILTER, "100 . 100 0 50" } }); s.lane(FILTER, 5).set(SLIDE, 0).set(CUTOFF, 30); cases.push_back({ "the filter", s }); }
    { Slot s({ { PITCH, "12 . -12 7 . -5 19 0" } }); s.lane(PITCH, 8).set(TUNE, 50); cases.push_back({ "the pitch", s }); }
    { Slot s({ { ECHO, "100 . . 100 ." }, { ROOM, ". 100 . . ." } }); s.lane(ECHO, 5).lane(ROOM, 5); cases.push_back({ "the throws", s }); }
    for (auto& c : cases) for (double hz : { 55.0, 110.0, 440.0 }) {
        const Two o = run(c.s, sine(hz, 0.5, n)); const double top = hz > 200 ? 11000 : 4000, e = dB(std::max(above(o.l, top, 48000), above(o.r, top, 48000)) / 0.354); if (e > worst) { worst = e; which = c.name; } // (over the tone itself, two octaves up)
        std::printf("  %s, a tone of %.0f Hz: %.1f dB of it over %.0f Hz\n", c.name, hz, e, top); check(e < -50, c.name, e);
    }
    std::printf("clicks: the worst is %s, %.1f dB\n", which, worst);
    // every setting thrown from one end to the other as it plays
    const Two t = sine(110, 0.3, 48000 * 2); double most = -200; int at = -1;
    const V alone = [&] { Slot s = busy(); s.p[LANE + CRUSH * EACH + ON] = 0; return run(s, t).l; }(); const double loud = rms(alone, 4800), rest = dB(above(alone, 5000, 48000) / loud);
    for (int q = 0; q < COUNT; ++q) { Slot s = busy(); s.p[LANE + CRUSH * EACH + ON] = 0; if (q >= LANE + CRUSH * EACH && q < LANE + PITCH * EACH) continue; const Two o = run(s, t, 48000, 128, {}, [&](InsertSlot& x, int i) { x.p[q] = (i / 4096) % 2 ? 100.f : 0.f; }); const double e = dB(above(o.l, 5000, 48000) / loud); if (e > most && q != TIME) { most = e; at = q; } // (another echo time: the head runs to it, as on a tape, and the tone goes up with it)
         check(e < (q == TIME ? -24 : std::max(-36.0, rest + 3)), "no click as a setting is thrown", q + e / 1000); }
    std::printf("a setting thrown: the worst is %d, %.1f dB over 5 kHz\n", at, most); std::printf("  (left alone %.1f)\n", rest);
}
// a kick's tail of 40 to 80 Hz through it: nothing may go up and down with the waves (no lane follows the sound, and the pitch may not flutter)
static void rattle() {
    double worst = -200;
    for (double hz : { 40.0, 52.0, 65.0, 80.0 }) for (int kind = 0; kind < 3; ++kind) {
        const int n = 96000; Two t(n); for (int i = 0; i < n; ++i) t.l[size_t(i)] = t.r[size_t(i)] = float(0.8 * std::exp(-i / 24000.0) * std::sin(2 * M_PI * hz * i / 48000));
        Slot s = kind == 0 ? Slot({ { LEVEL, "100 70" } }) : kind == 1 ? Slot({ { PITCH, "-5" } }) : Slot({ { FILTER, "60" } }); s.lane(LEVEL, 2).lane(FILTER, 2, 60).lane(PITCH, 2).set(LONG, 100).set(TUNE, 50); if (kind == 1) { auto r = std::make_shared<Rows>(); for (Step& x : r->at[PITCH]) x.much = -5; s.cams = r; }
        const Two o = run(s, t); double e = 0, m = 0; for (int from = 4800; from + 9600 <= n; from += 4800) { e = above(o.l, 600, 48000, from, from + 9600); m = std::max(m, e / rms(o.l, from, from + 9600)); } const double g = dB(m); worst = std::max(worst, g); check(g < (kind == 0 ? -34 : -55), "a low tail stays smooth", hz + kind / 10.0);
    }
    std::printf("a kick's tail of 40 to 80 Hz: at most %.1f dB of it over 600 Hz\n", worst);
}
static void pitch() {
    const auto hz = [](const Two& o, double near) { double best = 0, at = 0; for (double c = -60; c <= 60; c += 1) { const double f = near * std::pow(2, c / 1200); double re = 0, im = 0; for (int i = 24000; i < 24000 + 32768; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * M_PI * (i - 24000) / 32768); re += w * double(o.l[size_t(i)]) * std::cos(2 * M_PI * f * i / 48000); im += w * double(o.l[size_t(i)]) * std::sin(2 * M_PI * f * i / 48000); } if (re * re + im * im > best) { best = re * re + im * im; at = c; } } return at; };
    const auto all = [](float much) { auto r = std::make_shared<Rows>(); for (Step& s : r->at[PITCH]) s.much = much; return r; };
    for (double f : { 82.4, 220.0, 660.0 }) for (int k : { -12, -5, 3, 7, 12, 24 }) { Slot s; s.set(TUNE, 50); s.cams = all(float(k)); s.lane(PITCH, 16); const Two o = run(s, sine(f, 0.3, 60000)); const double c = hz(o, f * std::pow(2, k / 12.0)), g = dB(rms(o.l, 24000) / rms(sine(f, 0.3, 60000).l, 24000)); check(std::fabs(c) <= 6, "in tune", c); check(std::fabs(g) < 1, "as loud", g); }
    // nothing of the sound as it was is left in it, an octave and two octaves up
    for (double f : { 100.0, 220.0, 523.0 }) for (int k : { 12, 24 }) for (double sr : { 48000.0, 96000.0 }) { Slot s; s.set(TUNE, 50); s.cams = all(float(k)); s.lane(PITCH, 16); const Two o = run(s, sine(f, 0.3, int(sr * 2), sr), sr); double re = 0, im = 0; const int from = int(sr), n = int(sr); for (int i = 0; i < n; ++i) { const double w = 1 - std::cos(2 * M_PI * i / n); re += w * double(o.l[size_t(from + i)]) * std::cos(2 * M_PI * f * i / sr); im += w * double(o.l[size_t(from + i)]) * std::sin(2 * M_PI * f * i / sr); } const double left = dB(2 * std::sqrt(re * re + im * im) / n / 0.3); std::printf("  %+d at %.0f Hz, rate %.0f: %.1f dB of the sound as it came\n", k, f, sr, left); check(left < -40, "nothing unshifted", left); }
    // two steps up C major from its third is a fifth: 3 half steps; from its root, 4
    for (auto [low, want] : { std::pair<int, int> { 64, 3 }, { 60, 4 }, { 62, 3 } }) { Slot s; s.set(TUNE, 0); s.cams = all(2); s.lane(PITCH, 16); Song_ song; song.withCtx = true; song.ctx.lowest = low; song.ctx.keyPc = 0; song.ctx.scale = 0xAB5; const double c = hz(run(s, sine(220, 0.3, 60000), 48000, 128, song), 220 * std::pow(2, want / 12.0)); check(std::fabs(c) <= 6, "two steps up the scale", low + c / 1000); }
}
static void anything() { // any steps and settings, any sound: bounded, no NaN, no memory asked for, and itself again afterwards
    uint32_t r = 5; const auto d = [&] { r = r * 1664525u + 1013904223u; return double(r >> 8) / double(1 << 24); }; float most = 0;
    for (int go = 0; go < 40; ++go) {
        const double sr = go % 3 == 0 ? 44100 : go % 3 == 1 ? 48000 : 96000; Slot s = busy(); auto rows = std::make_shared<Rows>(); for (int l = 0; l < LANES; ++l) for (Step& x : rows->at[size_t(l)]) { x.much = float(l == PITCH ? 48 * d() - 24 : l == PAN ? 200 * d() - 100 : 100 * d()); x.likely = uint8_t(100 * d()); x.tied = d() < 0.2; x.glides = d() < 0.2; } s.cams = rows;
        for (int q = 0; q < COUNT; ++q) if (q >= LONG || q < LANE || (q - LANE) % EACH) s.p[q] = float(100 * d()); s.p[OUTPUT] = 50;
        InsertProc pr; pr.prepare(sr, true, true, true); pr.provisionSteps(s); Two t { int(sr) }; for (int i = 0; i < t.n(); ++i) { t.l[size_t(i)] = float(go % 4 == 0 ? 2 * d() - 1 : std::sin(i * 0.03) * (i % 9000 < 4000)); t.r[size_t(i)] = float(d() - 0.5); } if (go % 5 == 0) t.l[5000] = std::numeric_limits<float>::infinity();
        Song_ song; song.bpm = 40 + 260 * d(); Two o = t; Clock k; k.sr = sr; k.bpm = song.bpm; k.inc16 = k.bpm / 15 / sr; watched = true;
        for (int i = 0; i + 128 <= t.n(); i += 128) { k.pos16 = go % 7 == 3 && i % 12800 == 0 ? 400 * d() : i * k.inc16; if (go % 2 && i % 2560 == 0) s.p[int(d() * COUNT)] = float(100 * d()); pr.process(s, &o.l[size_t(i)], &o.r[size_t(i)], 128, k, 1); }
        watched = false; if (go % 5) for (int i = 0; i + 128 <= t.n(); ++i) { const float a = std::max(std::fabs(o.l[size_t(i)]), std::fabs(o.r[size_t(i)])); if (!(a < 60)) { check(false, "bounded", double(a)); break; } most = std::max(most, a); }
    }
    check(taken == 0, "no memory is asked for as it plays", double(taken)); std::printf("anything: 40 patterns, the loudest %.2f\n", double(most));
}
// ---- the first pattern: each beat's kick is as loud as it came, and the chord under it moves
static void beat() {
    Slot s; s.cams = nullptr; for (int q = 0; q < COUNT; ++q) s.p[q] = unset(q);
    const Two in = drums(48000 * 8), o = run(s, in); double least = 1e9, most = -1e9;
    for (int b = 1; b < 16; ++b) { const int a = b * 24000; const double g = dB(rms(o.l, a, a + 7200) / rms(in.l, a, a + 7200)); least = std::min(least, g); most = std::max(most, g); }
    std::printf("as it starts: each kick between %+.1f and %+.1f dB\n", least, most); check(least > -1.5, "every beat stands as it starts", least); check(most - least < 1.5, "the beats are even", most - least);
    const Two p = pad(48000 * 8), m = run(s, p); double lo = 1e9, hi = 0; for (int k = 32; k < 48; ++k) { const double g = rms(m.l, k * 6000 + 600, k * 6000 + 3000) / rms(p.l, k * 6000 + 600, k * 6000 + 3000); lo = std::min(lo, g); hi = std::max(hi, g); } check(dB(hi / lo) > 10, "a chord moves", dB(hi / lo));
}
// ---- the transport stands: the pattern begins with the sound, whenever that comes and wherever the clock is, goes on in time, and begins again after a rest
static void stands() {
    Slot s({ { LEVEL, "100 50 . 80 ." } }); s.lane(LEVEL, 5).set(LONG, 100).set(RISE, 0).set(FALL, 0).set(OUTPUT, 50);
    const auto play = [&](int at, double pos, int block, bool frozen) { Two in(48000 * 3); for (int i = at; i < at + 48000; ++i) in.l[size_t(i)] = in.r[size_t(i)] = 0.5f; for (int i = at + 48000 + 30000; i < in.n(); ++i) in.l[size_t(i)] = in.r[size_t(i)] = 0.5f; Song_ song; song.running = false; song.at = pos; if (frozen) song.moves = [](double) { return 7.3; }; return run(s, in, 48000, block, song); };
    const Two a = play(4000, 0, 128, false); const double top = double(a.l[4000 + 3000]);
    const double want[5] = { 1, 0.25, 0, 0.64, 0 }; double worst = 0; for (int k = 0; k < 8; ++k) worst = std::max(worst, std::fabs(double(a.l[size_t(4000 + k * 6000 + 3000)]) / top - want[k % 5])); check(worst < 1e-3 && top > 0.4, "it begins with the sound, and goes on in time", worst);
    check(std::fabs(double(a.l[4000]) / top - 1) < 1e-3, "open with the first sample", double(a.l[4000]) / top);
    const int again = 4000 + 48000 + 30000; worst = 0; for (int k = 0; k < 8; ++k) worst = std::max(worst, std::fabs(double(a.l[size_t(again + k * 6000 + 3000)]) / top - want[k % 5])); check(worst < 1e-3, "after a rest it begins again", worst);
    for (int at : { 4000, 9111 }) for (double pos : { 0.0, 5.37, 1003.9 }) for (int block : { 32, 441 }) for (bool frozen : { false, true }) { const Two b = play(at, pos, block, frozen); worst = 0; for (int i = 0; i < 48000 * 2; ++i) worst = std::max(worst, double(std::fabs(b.l[size_t(i + at)] - a.l[size_t(i + 4000)]))); check(worst < 1e-5, "wherever the clock is", worst + at); }
    // it stops as a chord rings: the pattern goes on from its place
    Song_ stop; stop.stops = [](int i) { return i >= 25600; }; const Two x = run(s, flat(96000), 48000, 128, stop), y = run(s, flat(96000), 48000, 128, {}); check(apart(x, y) < 1e-5, "what rings as it stops goes on", apart(x, y));
}
// ---- the insert is given its sound late and the tempo changes: each step is still on its own sound
static void lateTempo() {
    for (bool ramp : { false, true }) for (int late : { 0, 1000, 5000 }) {
        Slot s({ { LEVEL, "100 ." } }); s.lane(LEVEL, 2).set(LONG, 100).set(RISE, 0).set(FALL, 0);
        const auto bpm = [&](double at) { return ramp ? 90 + 60 * std::min(1.0, at / 48) : at < 16.2 ? 120.0 : at < 32.3 ? 60.0 : 170.0; };
        Song_ song; song.tempo = bpm; const Two plain = run(s, flat(48000 * 6), 48000, 64, song); song.grid.late = late; const Two o = run(s, flat(48000 * 6), 48000, 64, song);
        const std::vector<double> a = opens(plain), b = opens(o); double worst = 0; int n = 0; for (double t : a) if (t > 9000 && t < 48000 * 6 - late - 3000) { double near = 1e9; for (double u : b) near = std::min(near, std::fabs(u - late - t)); worst = std::max(worst, near); ++n; }
        std::printf("%s, %d samples late: %d steps, at most %.2f ms off\n", ramp ? "a ramp of the tempo" : "two leaps of the tempo", late, n, worst / 48); check(worst < 48 * 1.6 && n > 10 && std::labs(long(a.size()) - long(b.size())) < 5, "on its own sound across a change of tempo", worst);
    }
}
// ---- another setting is turned all the time: a long fall falls all the same
static void turning() {
    Slot s({ { LEVEL, "100 . . . . . . ." } }); s.lane(LEVEL, 8).set(LONG, 100).set(FALL, 100); const auto turn = [](InsertSlot& q, int i) { q.p[WIDE] = float(i / 128 % 100); }; const Two a = run(s, flat(48000)), b = run(s, flat(48000), 48000, 128, {}, turn);
    check(apart(a, b) < 1e-4, "turning one setting leaves the other lanes alone", apart(a, b)); check(double(b.l[6000 + 28800 + 200]) < 1e-3, "it closes", double(b.l[6000 + 28800 + 200]));
    // and its own is followed: the filter's amount moved in every block, over a slide of 400 ms
    Slot f({ { PAN, "100 100" } }); f.lane(PAN, 2); const Two p = run(f, flat(48000), 48000, 128, {}, [](InsertSlot& q, int i) { q.p[LANE + PAN * EACH + AMOUNT] = float(std::min(100, i / 240)); }); check(double(p.l[24000 + 1200]) < 0.01, "an amount moved all the time is followed", double(p.l[24000 + 1200]));
}
// ---- a step glides as the tempo slows: it ends where the next begins, and goes no further
static void glides() {
    Slot s({ { LEVEL, "0/ 100/" } }); s.cams = [] { auto r = std::make_shared<Rows>(); readRow("1/ 100/", LEVEL, r->at[LEVEL]); return r; }(); s.lane(LEVEL, 2).set(LONG, 100).set(GRID, 0); Song_ song; song.tempo = [](double at) { return 160 - 100 * std::min(1.0, at / 30); };
    const Two o = run(s, flat(48000 * 5), 48000, 128, song); double top = 0, jump = 0; for (int i = 1000; i < o.n(); ++i) { top = std::max(top, double(o.l[size_t(i)])); jump = std::max(jump, std::fabs(double(o.l[size_t(i)]) - double(o.l[size_t(i - 1)]))); } Song_ even; const Two e = run(s, flat(48000 * 5), 48000, 128, even); double want = 0; for (int i = 1000; i < e.n(); ++i) want = std::max(want, double(e.l[size_t(i)])); check(top < want * 1.0005, "a glide goes no further than its end", top / want); check(jump < 4e-4, "nor leaps to it", jump);
}
// ---- the steps past a lane's length do not play, and do not count
static void hidden() {
    const Two in = pad(48000); for (int l : { int(LEVEL), int(FILTER), int(PITCH) }) { Slot s({ { l, ". . 7" } }); s.lane(l, 2); check(apart(run(s, in), in) == 0, "a step past the end is not heard", l); }
    Slot a({ { LEVEL, "100?50 100?50 100?50 100?50 100?50 100?50 100?50 100?50" } }); a.lane(LEVEL, 8); InsertProc p, q; for (InsertProc* x : { &p, &q }) { x->prepare(48000, true, true, true); x->provisionSteps(a); x->atOnce(); } Two u = flat(96000), v = u; for (int i = 0; i + 128 <= 96000; i += 128) { Clock k; k.running = true; k.inc16 = 1 / 6000.0; k.pos16 = i * k.inc16; p.process(a, &u.l[size_t(i)], &u.r[size_t(i)], 128, k, 1); q.process(a, &v.l[size_t(i)], &v.r[size_t(i)], 128, k, 2); } check(apart(u, v) > 0.1, "two of them have their own dice", apart(u, v));
    // one bad sample
    Two bad_ = pad(48000); bad_.l[9000] = std::numeric_limits<float>::infinity(); bad_.r[9001] = std::numeric_limits<float>::quiet_NaN(); const Two o = run(busy(), bad_); bool ok = true; for (int i = 0; i < o.n(); ++i) if (i / 128 != 9000 / 128) ok = ok && std::isfinite(o.l[size_t(i)]) && std::isfinite(o.r[size_t(i)]); check(ok && rms(o.l, 24000, 48000) > 0.001, "one bad sample does not stay");
}
// ---- the lane of the level is switched off: no leap
static void even() {
    const Two in = pad(48000 * 8); for (const char* row : { "100 . 90 80 . 90 100 .", ". 85 100 80", "100 80 60 100?50" }) { Slot s({ { LEVEL, row } }); s.lane(LEVEL, row[0] == '.' || row[5] == '0' ? 4 : 8, 95).set(LONG, 80); const double a = rms(run(s, in).l, 24000) / rms(in.l, 24000); s.p[LANE + ON] = 0; const double b = rms(run(s, in).l, 24000) / rms(in.l, 24000); check(std::fabs(dB(b)) < 0.1, "off, it is as it came", dB(b)); check(std::fabs(dB(a)) < 1.5, "on, it is as loud", dB(a)); }
}
static void prices() {
    const Two t = pad(48000 * 4); const auto time = [&](const Slot& s) { double best = 1e9; InsertProc pr; pr.prepare(48000, true, true, true); pr.provisionSteps(s); for (int k = 0; k < 3; ++k) { const auto a = std::chrono::steady_clock::now(); run(s, t, 48000, 128, {}, nullptr, &pr); best = std::min(best, std::chrono::duration<double, std::nano>(std::chrono::steady_clock::now() - a).count() / t.n()); } return best; };
    const char* NAMES[LANES] = { "level", "filter", "crush", "pitch", "pan", "echo", "room" }; const double none = time(Slot()); std::printf("ns a sample: no steps %.1f", none);
    for (int l = 0; l < LANES; ++l) { Slot s; auto r = std::make_shared<Rows>(); for (Step& x : r->at[size_t(l)]) x.much = l == PITCH ? 7 : 60; r->at[size_t(l)][3].much = l == PITCH ? -5 : 20; s.cams = r; std::printf(", %s +%.1f", NAMES[l], time(s) - none); }
    Slot start; start.cams = nullptr; std::printf(", as it starts %.1f, all %.1f\n", time(start), time(busy()));
    std::printf("KB at 48000: no steps %zu, as it starts %zu, all %zu\n", bytes(Slot().cams.get(), 48000) / 1024, bytes(nullptr, 48000) / 1024, bytes(busy().cams.get(), 48000) / 1024);
    long was = taken; (void)was;
}
static void loudness() {
    Slot s; s.cams = nullptr; std::copy_n(InsertSlot().p, 0, s.p); for (int q = 0; q < COUNT; ++q) s.p[q] = unset(q);
    const Two p = pad(48000 * 8), d = drums(48000 * 8); const Two a = run(s, p), b = run(s, d); const double g = dB(rms(a.l) / rms(p.l)), h = dB(rms(b.l) / rms(d.l)); std::printf("as it starts: a pad %+.2f dB, drums %+.2f dB\n", g, h); check(std::fabs(g) < 1, "a pad within 1 dB as it starts", g);
}
int main() {
    off(); words(); grid(); seam(); beat(); stands(); lateTempo(); turning(); glides(); hidden(); even(); unlike(); dice(); pieces(); clicks(); rattle(); pitch(); anything(); loudness(); prices();
    std::printf(bad ? "s88camshaft: %d failed\n" : "s88camshaft: all is well\n", bad); return bad ? 1 : 0;
}
