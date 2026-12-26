// The Tape Table (docs/TAPE-TABLE.md), driven with no engine.
#include "../src/stellate88/TapeTable.h"
#include <algorithm>
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <functional>
#include <memory>
#include <vector>

using namespace s88;
static constexpr double SR = 48000, TAU = 6.283185307179586;
static int failed = 0;
static void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "  ok  " : "  FAIL", what); if (!ok) ++failed; }
static double db(double v) { return 20 * std::log10(std::max(v, 1e-9)); }

// a table on a clock: 120 a minute, 6000 samples a sixteenth
struct Rig {
    TapeTable t;
    TableSettings s;
    std::vector<std::unique_ptr<TapeReel>> reels;
    std::vector<float> L, R, splice, air;
    double at = 0, sps = 6000;
    bool playing = true;
    int block = 128;
    long made = 0;
    Rig() : splice(TapeTable::spliceRoom), air(TapeAir::room) { t.prepare(SR, 4096); t.lend(splice.data(), air.data()); s.on = true; s.hiss = 0; s.heads[0] = { TH_PLAY, 0, 1, 0 }; }
    TapeReel* reel(long n, double steps) { reels.emplace_back(TapeReel::make(n)); reels.back()->steps = reels.back()->wholeSteps = steps; reels.back()->speed = s.speed; return reels.back().get(); }
    void run(long n, const std::function<void(long, float&, float&)>& in = nullptr) {
        std::vector<float> a(4096), b(4096);
        while (n > 0) {
            const int m = int(std::min<long>(n, block));
            for (int i = 0; i < m; ++i) { a[size_t(i)] = b[size_t(i)] = 0; if (in) in(made + i, a[size_t(i)], b[size_t(i)]); }
            const size_t z = L.size();
            L.resize(z + size_t(m)); R.resize(z + size_t(m));
            TapeTable::Ctx c { playing, at, sps, m, SR };
            for (auto& q : reels) q->supply();
            t.play(c, s, L.data() + z, R.data() + z);
            t.record(c, s, a.data(), b.data());
            if (playing) at += m / sps;
            n -= m; made += m;
        }
    }
    double peak(long a, long b) const { double m = 0; for (long i = a; i < b; ++i) m = std::max(m, double(std::max(std::fabs(L[size_t(i)]), std::fabs(R[size_t(i)])))); return m; }
    double rms(long a, long b) const { double m = 0; for (long i = a; i < b; ++i) m += double(L[size_t(i)]) * L[size_t(i)]; return std::sqrt(m / double(b - a)); }
    // the largest second difference: a click stands out of a slow tone
    double corner(long a, long b) const { double m = 0; for (long i = a + 1; i < b - 1; ++i) m = std::max(m, std::fabs(double(L[size_t(i - 1)]) - 2 * L[size_t(i)] + L[size_t(i + 1)])); return m; }
};
static void chord(long i, float& l, float& r) { l = r = float(0.2 * std::sin(TAU * 220 * double(i) / SR) + 0.2 * std::sin(TAU * 277.3 * double(i) / SR) + 0.1 * std::sin(TAU * 331.1 * double(i) / SR)); }
static TapeReel* tone(Rig& g, long n, double hz, double steps = 0) {
    TapeReel* r = g.reel(n, steps);
    const double f = std::round(hz * double(n) / SR) / double(n); // (whole turns, so it closes)
    for (long i = 0; i < n; ++i) r->at(r->take, i)[0] = r->at(r->take, i)[1] = int16_t(std::lround(9000 * std::sin(TAU * f * double(i))));
    r->fresh(); r->full = true;
    return r;
}

// a place as the engine has it, to be set by hand
static TapeCell& own(TapeReel& r, int c) { TapeCell& q = r.cell[size_t(c / TapeReel::partCells)][c % TapeReel::partCells]; q = r.cellNow(c); return q; }
static std::vector<float> sound(const TapeReel& r) { std::vector<float> x; for (long i = 0; i < r.n; ++i) for (int ch = 0; ch < 2; ++ch) x.push_back(r.now(i, ch)); return x; }

// four posts in a square, a loop of `n` frames round them, and room for more: what moves the tape stands in the last places
static void square(TableSettings& s, long n, std::initializer_list<TapeThing> more) {
    const float side = float((double(n) / SR * s.speed - TAU * 2) / 4);
    const float X[] = { 0, side, side, 0 }, Y[] = { 0, 0, side, side };
    for (int k = 0; k < 4; ++k) { s.things[k] = {}; s.things[k].kind = TT_POST; s.things[k].x = X[k]; s.things[k].y = Y[k]; s.things[k].at = k / 4.; }
    int k = 4; for (const TapeThing& t : more) s.things[k++] = t;
    s.path.make(s.things, s.heads);
}
static TapeThing thing(int kind, double at, float press, float x = 0, float y = 0, float vx = 0, float vy = 0) { TapeThing t; t.kind = kind; t.at = at; t.press = press; t.x = x; t.y = y; t.r = kind == TT_MARBLE ? 1.7f : 2; t.vx = vx; t.vy = vy; t.period = 1.7f; t.spin = 24; return t; }
// how fast a tone goes by, against its own speed: one number each hundredth of a second (by the turn of its phase)
static std::vector<double> speeds(const std::vector<float>& x, long from, long to, double hz) {
    std::vector<double> out; const int hop = 24; double was = 0; bool any = false;
    for (long a = from; a + 480 < to; a += hop) {
        double c = 0, d = 0; for (int i = 0; i < 480; ++i) { const double w = 0.5 - 0.5 * std::cos(TAU * i / 480), p = TAU * hz * double(a + i) / SR; c += w * x[size_t(a + i)] * std::cos(p); d -= w * x[size_t(a + i)] * std::sin(p); }
        const double ph = std::atan2(d, c); if (any) { double e = ph - was; e -= TAU * std::round(e / TAU); out.push_back(1 + e / (TAU * hz * hop / SR)); } was = ph; any = true;
    }
    return out;
}

int main() {
    if (const char* only = std::getenv("MOTION"); true) { // ---- what rolls and pulls
        const long n = 16 * 48000; // (305 cm: a side is 73)
        struct Kind { const char* name; TapeThing t; } kinds[] = {
            { "marble", thing(TT_MARBLE, 0, 0.5f, 30, 30, 70, 33) }, { "cam", thing(TT_CAM, 0.12, 0.5f) }, { "hammer", thing(TT_HAMMER, 0.12, 0.5f) },
            { "arm", thing(TT_ARM, 0.12, 0.5f) }, { "roller", thing(TT_ROLLER, 0.12, 0.5f) }, { "pinch", thing(TT_PINCH, 0.12, 0.4f) }, { "honey", thing(TT_HONEY, 0.12, 0.5f) }, { "stone", thing(TT_STONE, 0.12, 0.5f) } };
        for (auto& e : kinds) {
            Rig g; g.s.heads[0].at = 0.2; g.s.floor.dish = 0.25f; square(g.s, n, { e.t }); g.s.things[4].rough = e.t.kind == TT_STONE ? 0.7f : 0;
            g.t.act(TA_LOAD, tone(g, n, 600)); g.playing = false; g.s.bars = false;
            const clock_t c0 = clock(); g.run(n); const double cpu = double(clock() - c0) / CLOCKS_PER_SEC / 16;
            const auto v = speeds(g.L, 96000, n, 600); double lo = 9, hi = 0, mean = 0; for (double x : v) { lo = std::min(lo, x); hi = std::max(hi, x); mean += x; } mean /= double(v.size());
            std::printf("       %-7s speed %.2f to %.2f, mean %.4f; corner %.4f; peak %.2f; %.2f%% of a core\n", e.name, lo, hi, mean, g.corner(96000, n), g.peak(96000, n), cpu * 100);
            check(hi - lo > 0.02, "it moves the tape");
            check(hi < 2.8 && g.corner(96000, n) < 0.07 && std::fabs(mean - 1) < 0.03, "within bounds, with no click, and it is as far on as the motor in the end");
            float end[2]; for (int k = 0; k < 2; ++k) { Rig q; q.block = k ? 517 : 128; q.s = g.s; q.t.act(TA_LOAD, tone(q, n, 600)); q.playing = false; q.run(8 * 48000); const auto& w = q.t.current()->motion; end[k] = w.of[4].x + w.of[4].y + w.of[4].d + w.of[4].a + w.of[4].phase; }
            check(end[0] == end[1], "the same each time, in blocks of any size");
        }
        { // tape against tape: the far side of a square pushed over the near side, so both go round one post, in two layers
            const float X[] = { 0, 74, 74, 0, 37 }, Y[] = { 0, 0, 74, 74, -10 };
            const int back[] = { 128, 260, 129, 130, 196, 131 }, face[] = { 195, 132, 194, 193, 324, 192 }; // (the one way round their backs meet, the other way the oxide)
            const auto rig = [&](Rig& g, const int* way, float y) {
                for (int k = 0; k < 5; ++k) { g.s.things[k] = {}; g.s.things[k].kind = TT_POST; g.s.things[k].x = X[k]; g.s.things[k].y = k == 4 ? y : Y[k]; }
                g.s.path.make(g.s.things, g.s.heads, way, 6); g.s.bars = false; g.playing = false; g.s.heads[0].at = 0.3;
                const long m = std::lround(g.s.path.length / 19.05 * SR); g.t.act(TA_LOAD, tone(g, m, 600)); return m;
            };
            for (const float y : { -3.f, -10.f, -30.f }) {
                Rig g; const long m = rig(g, face, y); const auto& r = g.s.path.rub[0]; check(g.s.path.rubs == 1 && r.dir == -1 && r.face == 2, "two stretches meet, oxide to oxide, running opposite ways");
                const long some = m / 5; g.run(some);
                const TapeReel& T = *g.t.current(); int worn = 0, not_ = 0, stray = 0; float least = 1;
                for (int c = 0; c < T.cells; ++c) { bool by = false, near_ = false; for (double at : { r.at, r.on }) { double d = c / double(T.cells) + at; d -= std::floor(d); const double far = double(some) / double(m); by |= d > 0.01 && d < far - 0.01; near_ |= d < far + 0.02 || d > 0.98; } const float ox = T.cellNow(c).ox[0]; least = std::min(least, ox); if (by) { if (ox < 1) ++worn; else ++not_; } else if (!near_ && ox < 1) ++stray; }
                const auto v = speeds(g.L, 4800, some, 600); double lo = 9, hi = 0; for (double q : v) { lo = std::min(lo, q); hi = std::max(hi, q); }
                std::printf("       pressed %.2f: %d places worn, the most to %.3f; speed %.2f to %.2f; corner %.4f; peak %.2f\n", double(r.press), worn, double(least), lo, hi, g.corner(4800, some), g.peak(0, some));
                check(worn > 100 && not_ == 0 && stray == 0, "both wear where they have rubbed, and nowhere else");
                check(g.peak(0, some) < 0.8 && g.corner(4800, some) < 0.08, "the sound of it is bounded");
                Rig q; q.block = 517; rig(q, face, y); q.run(some); bool same = true; for (long i = 0; i < some; ++i) same &= g.L[size_t(i)] == q.L[size_t(i)]; check(same, "and the same in blocks of any size");
            }
            double left[2], ghost[2]; for (int e = 0; e < 2; ++e) { // half of the tape blank: what does it hear of the other half?
                Rig g; const long m = rig(g, e ? back : face, -30); TapeReel* T = g.reels.back().get(); for (long i = m / 2; i < m; ++i) T->at(T->take, i)[0] = T->at(T->take, i)[1] = 0;
                g.run(8 * m); double sum = 0; long many = 0; for (long i = m * 6 / 10; i < m * 9 / 10; ++i, ++many) sum += double(T->now(i, 0)) * T->now(i, 0); ghost[e] = db(std::sqrt(sum / double(many)) / (9000. / 32767 / std::sqrt(2.))); left[e] = 1 - T->gone / (2. * T->cells);
            }
            std::printf("       after 8 laps: oxide to oxide %.3f left, a ghost at %.1f dB; back to back %.3f, %.1f dB\n", left[0], ghost[0], left[1], ghost[1]);
            check(left[0] < left[1] - 0.05 && left[1] < 1, "oxide against oxide wears the most, back against back a little");
            check(ghost[0] < -20 && ghost[0] > -36 && ghost[1] < ghost[0] - 10 && ghost[1] > -60, "and each leaves its ghost on the other");
        }
        { // a loop hung from the ceiling, with and without a weight in it
            double wow[2]; for (int e = 0; e < 2; ++e) {
                Rig g; const float X[] = { -100, 100, 0, 60 }, Z[] = { 150, 160, 5.3f, 80 }; const int way[] = { 128, 129, 131, 130 }, n = 3 + e;
                for (int k = 0; k < n; ++k) { g.s.things[k] = {}; g.s.things[k].kind = k == 2 ? TT_POST : k == 3 ? TT_WEIGHT : TT_PULLEY; g.s.things[k].x = X[k]; g.s.things[k].y = k == 2 ? 40.f : 0.f; g.s.things[k].z = Z[k]; g.s.things[k].press = 0.8f; }
                const int bare[] = { 128, 129, 130 }; g.s.path.make(g.s.things, g.s.heads, e ? way : bare, n); g.s.bars = false; g.playing = false; const long m = std::lround(g.s.path.length / 19.05 * SR); g.t.act(TA_LOAD, tone(g, m, 600)); g.run(6 * long(SR));
                check(g.s.path.hungs == n, "the free lengths are known"); const auto v = speeds(g.L, 48000, 6 * long(SR), 600); double lo = 9, hi = 0; for (double q : v) { lo = std::min(lo, q); hi = std::max(hi, q); } wow[e] = hi - lo;
                std::printf("       hung, %s: %.0f cm, sags %.2f cm, speed %.4f to %.4f, corner %.4f\n", e ? "a weight in it" : "no weight", double(g.s.path.length), double(g.s.path.hung[0].sag), lo, hi, g.corner(4800, 6 * long(SR)));
                check(lo > 0.9 && hi < 1.1 && hi - lo > 0.0005 && g.peak(0, 6 * long(SR)) < 0.8, "it sways, and the pitch with it, a little");
                Rig q; q.block = 517; for (int k = 0; k < n; ++k) q.s.things[k] = g.s.things[k]; q.s.path = g.s.path; q.s.bars = false; q.playing = false; q.t.act(TA_LOAD, tone(q, m, 600)); q.run(6 * long(SR)); bool same = true; for (size_t i = 0; i < 6 * size_t(SR); ++i) same &= g.L[i] == q.L[i]; check(same, "the same in blocks of any size");
            }
            check(wow[1] < wow[0], "a weight steadies it");
        }
        { // all of them at once, a play head and a loss head after it: with nothing between the two that wears, it is silent, however the tape runs
            Rig g; g.s.bars = false; g.s.floor.tilt = 2; g.s.floor.rock = 5; g.s.heads[0] = { TH_PLAY, 0.05, 0, 0 }; g.s.heads[1] = { TH_LOSS, 0.4, 1, 0 };
            square(g.s, n, { thing(TT_MARBLE, 0, 0.8f, 30, 30, 90, 40), thing(TT_MARBLE, 0, 0.5f, 50, 40, -60, 40), thing(TT_CAM, 0.12, 0.7f), thing(TT_HAMMER, 0.2, 0.7f), thing(TT_ROLLER, 0.3, 0.6f), thing(TT_ARM, 0.45, 0.5f), thing(TT_PINCH, 0.8, 0.5f) });
            g.t.act(TA_LOAD, tone(g, n, 600)); g.playing = false; g.run(3 * n);
            const TapeReel& T = *g.t.current(); int folded = 0; for (int c = 0; c < T.cells; ++c) folded += T.cellNow(c).crease > 0;
            std::printf("       loss head, the tape pulled about: %.1f dB; %d places creased of %d\n", db(g.peak(n, 3 * n)), folded, T.cells);
            check(g.peak(n, 3 * n) == 0, "the loss head is silent with nothing lost, though the tape runs fast and slow");
            check(folded > 10 && folded < T.cells / 3, "the jaws leave creases on the tape");
            g.s.things[10].kind = TT_NONE; g.s.heads[0].level = 1; g.s.heads[1].kind = TH_OFF; g.s.hold = true; g.run(2 * n);
            check(std::fabs(g.t.current()->motion.shift(0.2, g.s.things, g.s.path)) < 1e-3, "held, the tape is where the motor has it");
        }
        { // backwards
            const auto freq = [&](const Rig& g, long a, long b, double hz) { double re = 0, im = 0; for (long i = a; i < b; ++i) { re += g.L[size_t(i)] * std::cos(TAU * hz * double(i) / SR); im += g.L[size_t(i)] * std::sin(TAU * hz * double(i) / SR); } return std::hypot(re, im) / double(b - a); };
            // a rising sweep, turned about: the pitch falls to nothing, comes up again, and the sweep falls
            Rig g; g.s.bars = false; g.playing = false; const long m = 4 * 48000; TapeReel* r = g.reel(m, 0); for (long i = 0; i < m; ++i) { const double t = double(i) / SR; const int16_t v = int16_t(9000 * std::sin(TAU * (300 * t + 75 * t * t))); r->at(r->take, i)[0] = r->at(r->take, i)[1] = v; } r->fresh(); r->full = true;
            g.t.act(TA_LOAD, r); g.run(2 * 48000); TapeStatus a; g.t.status(a); g.s.back = true; g.run(3 * 48000); TapeStatus b; g.t.status(b);
            std::printf("       turned about: speed %.2f to %.2f, corner %.4f, laps %.3f to %.3f\n", a.speed, b.speed, g.corner(4800, 5 * 48000 - 100), a.laps, b.laps);
            check(a.speed > 19 && b.speed < -19 && b.laps > a.laps + 0.5, "it runs the other way, and its laps go on counting"); check(g.corner(4800, 96000) * 1.6 > g.corner(96000, 144000), "with no click");
            const long z = 3 * 48000 - 12000; double was = 1e9; int falls = 0; for (int k = 0; k < 8; ++k) { double best = 0, at = 0; for (double hz = 200; hz < 1000; hz += 10) { const double e = freq(g, z + k * 4800, z + k * 4800 + 4800, hz); if (e > best) { best = e; at = hz; } } falls += at < was; was = at; } check(falls == 8, "what rose falls");
            double quiet = 9; for (long i = 96000; i < 120000; i += 480) quiet = std::min(quiet, g.peak(i, i + 480)); check(quiet < 0.08, "and at nothing it is silent");
            { Rig q; q.block = 517; q.s = g.s; q.s.back = false; q.playing = false; TapeReel* e = q.reel(m, 0); for (long i = 0; i < m; ++i) for (int ch = 0; ch < 2; ++ch) e->at(e->take, i)[ch] = r->at(r->take, i)[ch]; e->fresh(); e->full = true; q.t.act(TA_LOAD, e); q.block = 480; q.run(2 * 48000); q.s.back = true; q.run(3 * 48000); double off = 0; for (size_t i = 0; i < g.L.size(); ++i) off = std::max(off, double(std::fabs(g.L[i] - q.L[i]))); check(off < 1e-4, "the same in blocks of any size"); }
            // in bars: a click on each beat is a click on each beat backwards, whenever it is turned
            for (const double when : { 1.0, 1.37, 2.81 }) {
                Rig q; q.s.heads[0].at = 0.3; const long loop = 96000; TapeReel* e = q.reel(loop, 16); for (long i = 0; i < loop; ++i) { const long p = i % 24000; e->at(e->take, i)[0] = e->at(e->take, i)[1] = p < 24 || p > 23976 ? int16_t(20000) : int16_t(0); } e->fresh(); e->full = true;
                q.t.act(TA_LOAD, e); q.run(long(when * SR)); q.s.back = true; q.run(6 * 48000); TapeStatus st; q.t.status(st); const long from = q.made - 96000; double worst = 0; int hits = 0; for (long i = from; i < q.made; ++i) if (std::fabs(q.L[size_t(i)]) > 0.45) { ++hits; const long p = i % 24000; worst = std::max(worst, double(std::min(p, 24000 - p))); }
                q.s.back = false; q.run(6 * 48000); double worst2 = 0; int hits2 = 0; for (long i = q.made - 96000; i < q.made; ++i) if (std::fabs(q.L[size_t(i)]) > 0.45) { ++hits2; const long p = i % 24000; worst2 = std::max(worst2, double(std::min(p, 24000 - p))); }
                std::printf("       in bars, turned at %.2f s: %d loud samples, the farthest %.0f from a beat; and forwards again %d, %.0f\n", when, hits, worst, hits2, worst2); check(hits > 80 && worst < 40 && hits2 > 80 && worst2 < 40, "backwards or forwards, a beat falls on a beat");
            }
            { // it wears both ways, a pine more against the grain; a loss head in the middle of it stays silent with nothing between
                double left[2]; for (int e = 0; e < 2; ++e) { Rig q; q.s.bars = false; q.playing = false; q.s.back = e; TapeThing p = thing(TT_PINE, 0.6, 0.4f); square(q.s, 96000, { p }); q.t.act(TA_LOAD, tone(q, 96000, 600)); q.run(6 * 96000); left[e] = 1 - q.t.current()->gone / (2. * q.t.current()->cells); } std::printf("       six laps of pine: %.3f left with the grain, %.3f against it\n", left[0], left[1]); check(left[1] < left[0] - 0.02, "against the grain it wears faster");
                Rig q; q.s.bars = false; q.playing = false; q.s.heads[0] = { TH_PLAY, 0.05, 0, 0 }; q.s.heads[1] = { TH_LOSS, 0.4, 1, 0 }; square(q.s, n, { thing(TT_CAM, 0.12, 0.7f), thing(TT_ROLLER, 0.3, 0.6f), thing(TT_HAMMER, 0.2, 0.7f) }); q.t.act(TA_LOAD, tone(q, n, 600)); q.run(n); q.s.back = true; q.run(2 * n); q.s.back = false; q.run(n); std::printf("       loss head, both ways: %.1f dB\n", db(q.peak(0, 4 * n))); check(q.peak(0, 4 * n) == 0, "a loss head with nothing between is silent both ways");
                Rig w; w.s.bars = false; w.playing = false; w.s.back = true; w.s.heads[0] = { TH_PLAY, 0.05, 0, 0 }; w.s.heads[1] = { TH_LOSS, 0.4, 1, 0 }; square(w.s, 96000, { thing(TT_PINE, 0.7, 0.8f) }); w.t.act(TA_LOAD, tone(w, 96000, 600)); w.run(4 * 96000); check(w.peak(2 * 96000, 4 * 96000) > 0.001, "and with a log on the way back, it is heard");
            }
            for (const float tilt : { 0.f, 1.f }) { // a head records as it runs back: read forwards, it is turned round
                Rig q; q.s.bars = false; q.playing = false; q.s.back = true; q.s.keep = 0; q.s.heads[0] = { TH_REC, 0.25, 1, 0 }; q.s.heads[0].set.drive = tilt * 3; TapeReel* e = q.reel(96000, 0); e->fresh(); e->full = true; q.t.act(TA_LOAD, e);
                q.run(90000, [](long i, float& l, float& rr) { const double t = double(i) / SR; l = rr = float(0.25 * std::sin(TAU * (300 * t + 150 * t * t))); });
                q.s.back = false; q.s.heads[0] = { TH_PLAY, 0.25, 1, 0 }; q.run(96000); int down = 0; double last = 1e9; for (int k = 0; k < 6; ++k) { double best = 0, at = 0; const long z0 = 90000 + 30000 + k * 6000; for (double hz = 200; hz < 1100; hz += 10) { const double v = freq(q, z0, z0 + 6000, hz); if (v > best) { best = v; at = hz; } } down += at < last && best > 0.03; last = at; std::printf(" %.0f:%.3f", at, best); } check(down == 6, "sound laid down backwards is backwards");
            }
            { // by hand: pulled back and let go, it goes on
                Rig q; q.s.bars = false; q.playing = false; q.t.act(TA_LOAD, tone(q, 96000, 600)); q.run(48000); TapeStatus x, y, w; q.t.status(x); q.t.act(TA_ROCK, nullptr, -10); q.run(24000); q.t.status(y); q.run(24000); q.t.status(w); const double cm = (y.pos - x.pos - std::round(y.pos - x.pos)) * 96000 / SR * 19.05; std::printf("       pulled 10 cm back: %.2f cm, corner %.4f\n", cm, q.corner(4800, 95000)); check(std::fabs(cm + 10) < 0.3 && std::fabs(y.pos - w.pos) < 1e-3, "a hand pulls the tape so far, and holds it there");
                q.t.act(TA_LETGO); q.run(48000); q.t.status(w); check(w.speed > 19, "let go, it runs on"); check(q.peak(0, q.made) < 0.5, "and it is bounded");
            }
        }
        { // in time with the song, lap after lap
            Rig g; g.s.heads[0].at = 0.3; const long m = 4 * 96000; square(g.s, m, { thing(TT_PINCH, 0.2, 0.6f), thing(TT_ROLLER, 0.7, 0.8f) }); g.t.act(TA_LOAD, tone(g, m, 600, 64)); g.run(20 * m);
            TapeStatus st; g.t.status(st); const double off = st.pos * double(m) - std::fmod(g.at * g.sps, double(m)); std::printf("       after 20 laps by the bar: %.2f samples from the song\n", off); check(std::fabs(off) < 2 || std::fabs(std::fabs(off) - double(m)) < 2, "it keeps to the song");
        }
        for (const bool back : { false, true }) { // sections in time: a loop of thirteen beats, and heads three beats and then four after the first
            Rig g; const long m = 13 * 24000; const double steps = 52; g.s.back = back; g.s.heads[0] = { TH_PLAY, 0.1, 1, -1 }; g.s.heads[1] = { TH_PLAY, 0.1 + 12 / steps, 1, 1 }; g.s.heads[2] = { TH_LOSS, 0.1 + 28 / steps, 0, 0 };
            TapeThing log = thing(TT_PINE, 0.62, 0.02f), swing = thing(TT_MAGNET, 0.8, 0); swing.strength = 0; swing.every = 12; log.every = 20; square(g.s, m, { log, swing });
            TapeReel* e = g.reel(m, steps); for (long i = 0; i < 24; ++i) e->at(e->take, i)[0] = e->at(e->take, i)[1] = 20000; e->fresh(); e->full = true; g.t.act(TA_LOAD, e);
            const auto clicks = [&](const std::vector<float>& x, long from) { std::vector<long> l; for (long i = from; i < long(x.size()); ++i) if (std::fabs(x[size_t(i)]) > 0.1) { l.push_back(i); i += 12000; } return l; };
            double worst = 0, lap = 0; int seen = 0;
            const auto hear = [&](long from) { const auto l = clicks(g.L, from), r = clicks(g.R, from); const double beat = 4 * g.sps;
                for (size_t i = 1; i < l.size(); ++i) lap = std::max(lap, std::fabs(double(l[i] - l[i - 1]) - 13 * beat));
                for (const long q : r) for (const long p : l) if (const double d = std::fabs(double(back ? p - q : q - p) - 3 * beat); d < beat / 2) { worst = std::max(worst, d); ++seen; } };
            g.run(30 * m); hear(g.made - 4 * m); const double a = worst, b = lap; g.sps = 60. / 97 / 4 * SR; g.run(2 * m); const long z = g.made; g.run(6 * m); hear(z);
            g.at += 7; g.run(m); const long y = g.made; g.run(5 * m); hear(y); // (the song is put somewhere else)
            TapeStatus st; g.t.status(st); const TapeReel& T = *g.t.current(); const auto off = [&](double v, double every, double sign) { double d = v - sign * g.at / every; return std::fabs(d - std::round(d)); };
            std::printf("       in time%s: %d echoes, the worst %.0f samples off, %.0f after a tempo change and a jump; a lap %.0f, %.0f\n", back ? ", backwards" : "", seen, a, worst, b, lap); check(seen > 9 && worst < 24 && lap < 24, "an echo of three beats is three beats, after many laps and at another tempo");
            check(off(T.swung[5], 12, 1) < 0.01 && off(T.spun[4], 20, 1) < 0.01, "a swing and a turn keep to the song too");
        }
        { // a lump that comes round every three beats
            Rig g; TapeThing w = thing(TT_CAM, 0.3, 0.6f); w.every = 12; const long m = 96000; square(g.s, m, { w }); TapeReel* e = g.reel(m, 16); e->fresh(); e->full = true; g.t.act(TA_LOAD, e); g.run(480); int hits = 0; float was = g.t.current()->motion.of[4].count; double worst = 0;
            for (int i = 0; i < 8000; ++i) { if (i == 4000) g.sps = 7421; g.run(128); const float c = g.t.current()->motion.of[4].count; if (c != was) { was = c; ++hits; const double d = std::fmod(g.at, 12) * g.sps; worst = std::max(worst, d); } }
            std::printf("       a lump every three beats: %d, the latest %.0f samples after\n", hits, worst); check(hits >= 12 && worst < 200, "a lumpy wheel strikes in time");
        }
        for (const int kind : { TT_GLASS, TT_TIN, TT_POST }) { // what is heard of them on a blank tape: a squeal by fits, a hum
            Rig g; g.s.bars = false; g.s.hiss = 0; g.s.heads[0].at = 0.3; const long m = 16 * 48000; TapeThing w = thing(kind, 0.12, 0.75f); w.rough = 0.7f; square(g.s, m, { w });
            TapeReel* r = g.reel(m, 0); r->fresh(); r->full = true; g.t.act(TA_LOAD, r); g.playing = false; g.run(m); double most = 0; int loud = 0; const int part = 2400;
            for (long i = 48000; i + part <= m; i += part) { double e = 0; for (int j = 0; j < part; ++j) e += double(g.L[size_t(i + j)]) * g.L[size_t(i + j)]; e = std::sqrt(e / part); most = std::max(most, e); loud += e > 0.003; }
            const double share = double(loud) * part / double(m - 48000); std::printf("       %-2d on blank tape: at most %.1f dB, heard %.0f%% of the time\n", kind, db(most + 1e-9), share * 100);
            check(kind == TT_POST ? most < 1e-6 : kind == TT_GLASS ? most > 0.01 && share > 0.15 && share < 0.85 : most > 0.003, kind == TT_POST ? "a post is silent" : kind == TT_GLASS ? "glass squeals, and stops, and squeals" : "tin hums");
        }
        for (const int kind : { TT_PINE, TT_BIRCH, TT_OAK, TT_SAND, TT_STONE, TT_GLASS, TT_FELT, TT_IRON, TT_TIN, TT_ICE, TT_HONEY }) { // what each does in eight laps
            Rig g; g.s.bars = false; g.s.heads[0].at = 0.3; const long m = 4 * 48000; TapeThing w = thing(kind, 0.12, 0.6f); w.rough = 0.6f; w.spin = 1.5f; square(g.s, m, { w }); TapeReel* r = g.reel(m, 0); for (long i = 0; i < m; ++i) { float a, b; chord(i, a, b); const float hi = float(0.1 * std::sin(TAU * 5000 * double(i) / SR)); r->at(r->take, i)[0] = r->at(r->take, i)[1] = int16_t((a * 0.6f + hi) * 32767); } r->fresh(); r->full = true;
            g.t.act(TA_LOAD, r); g.playing = false; g.run(8 * m); const long z = long(g.L.size());
            const auto band = [&](double hz, long a) { double c = 0, d = 0, e = 0; for (long k = 0; k < m / 480; ++k) { c = d = 0; for (int i = 0; i < 480; ++i) { const double p = TAU * hz * i / SR, w2 = 0.5 - 0.5 * std::cos(TAU * i / 480); c += w2 * g.L[size_t(a + k * 480 + i)] * std::cos(p); d += w2 * g.L[size_t(a + k * 480 + i)] * std::sin(p); } e += c * c + d * d; } return std::sqrt(e); };
            double ro = 0, di = 0, pr = 0, wt = 0; const TapeReel& T = *g.t.current(); for (int c = 0; c < T.cells; ++c) { const TapeCell q = T.cellNow(c); ro += q.rough[0]; di += q.dirt; pr += q.print; wt += q.wet; } TapeStatus st; g.t.status(st);
            std::printf("       %-2d after 8 laps: low %5.1f dB, high %5.1f dB; oxide %.2f, rough %4.1f um, dirt %.2f, printed %.2f, wet %.2f\n", kind, db(band(250, z - m) / band(250, m)), db(band(5000, z - m) / band(5000, m)), st.left, ro / T.cells, di / T.cells, pr / T.cells / 65535, wt / T.cells / 65535);
        }
        if (only) return failed;
    }
    const long bar = 96000;
    { // one bar taken from a held chord that never repeats by itself: it goes round with no click, in time
        Rig g; g.run(500, chord); g.playing = true;
        g.t.act(TA_RECORD, g.reel(bar, 16));
        g.run(bar * 5, chord);
        TapeStatus st; g.t.status(st);
        check(st.state == TS_PLAY && st.frames == bar, "a take of one bar, then it plays");
        check(st.laps > 2.9 && st.laps < 4.1, "it goes round and round by itself");
        const long from = 2 * bar + 4000; // (recorded from bar 1 to bar 2; heard after)
        const double smooth = 0.2 * std::pow(TAU * 220 / SR, 2) + 0.2 * std::pow(TAU * 277.3 / SR, 2) + 0.1 * std::pow(TAU * 331.1 / SR, 2);
        std::printf("       corner %.6f, the chord's own %.6f\n", g.corner(from, from + 2 * bar + 9000), smooth);
        check(g.corner(from, from + 2 * bar + 9000) < smooth * 1.6, "no click at the splice");
        double lo = 9, hi = 0; for (long k = from; k < from + 2 * bar; k += 4800) { const double v = g.rms(k, k + 4800); lo = std::min(lo, v); hi = std::max(hi, v); }
        std::printf("       level from %.1f to %.1f dB\n", db(lo), db(hi));
        check(db(hi) - db(lo) < 5, "no hole or bump there");
        const auto swell = [&](long i, float& l, float& r) { const uint32_t h = uint32_t(i + 1) * 2654435761u; l = r = 0.3f * std::clamp(float(i) / float(2 * bar), 0.1f, 1.f) * (float((h ^ (h >> 15)) * 2246822519u >> 8) / 8388608.f - 1); };
        double jump[2];
        for (int k = 0; k < 2; ++k) {
            Rig w; w.s.cut = k ? 0.5f : 0.03f; w.run(bar, swell); w.t.act(TA_RECORD, w.reel(bar, 16)); w.run(bar * 3, swell);
            double was = w.rms(2 * bar, 2 * bar + 4800); jump[k] = 0;
            for (long i = 2 * bar + 4800; i < 4 * bar; i += 4800) { const double v = w.rms(i, i + 4800); jump[k] = std::max(jump[k], std::fabs(db(v) - db(was))); was = v; }
        }
        std::printf("       a swelling sound: a step of %.1f dB at a short cut, %.1f at a long one\n", jump[0], jump[1]);
        check(jump[1] < jump[0] * 0.75, "a long cut carries a swelling sound over");
        // in time: a tick on the bar comes back on the bar
        Rig q; q.t.act(TA_RECORD, q.reel(bar, 16));
        q.run(bar * 3, [&](long i, float& l, float& r) { l = r = i == 24000 ? 0.6f : 0.f; });
        long best = 0; for (long i = bar; i < 2 * bar; ++i) if (std::fabs(q.L[size_t(i)]) > std::fabs(q.L[size_t(best)])) best = i;
        std::printf("       a tick at 24000 came back at %ld\n", best - bar);
        check(std::labs(best - bar - 24000) <= 1, "what is played in time comes back in time");
    }
    { // the gap law: 5 microns at 19 cm/s take 14.3 dB at 10 kHz and 1.4 at 1 kHz
        for (const auto& [hz, want] : { std::pair { 1000., 1.43 }, { 5000., 7.17 }, { 10000., 14.33 } }) {
            Rig g; g.t.act(TA_LOAD, tone(g, 48000, hz)); g.s.bars = false;
            g.run(24000); const double a = g.rms(12000, 24000);
            Rig q; TapeReel* r = tone(q, 48000, hz); for (int c = 0; c < r->cells; ++c) { TapeCell& e = own(*r, c); e.rough[0] = e.rough[1] = 5; }
            q.s.bars = false; q.t.act(TA_LOAD, r); q.run(24000); const double b = q.rms(12000, 24000);
            std::printf("       5 microns at %.0f Hz: %.2f dB (the law: %.2f)\n", hz, db(a) - db(b), want);
            check(std::fabs(db(a) - db(b) - want) < 0.8, "the spacing law");
        }
        for (const auto& [hz, ox] : { std::pair { 100., .5 }, { 1000., .5 }, { 10000., .5 }, { 3000., .15 } }) { // thin oxide: (1 - e^-kt) / (1 - e^-kt0)
            Rig g; g.t.act(TA_LOAD, tone(g, 48000, hz)); g.s.bars = false; g.run(24000);
            Rig q; TapeReel* r = tone(q, 48000, hz); for (int c = 0; c < r->cells; ++c) { TapeCell& e = own(*r, c); e.ox[0] = e.ox[1] = float(ox); }
            q.s.bars = false; q.t.act(TA_LOAD, r); q.run(24000);
            const double k = TAU * hz / 0.1905, want = db((1 - std::exp(-k * 1e-5 * ox)) / (1 - std::exp(-k * 1e-5))), is = db(q.rms(12000, 24000)) - db(g.rms(12000, 24000));
            std::printf("       oxide %.2f at %.0f Hz: %.2f dB (the law: %.2f)\n", ox, hz, is, want);
            check(std::fabs(is - want) < 1.5, "the thickness law");
        }
    }
    { // wear stays at its place, goes on lap by lap, and hold stops it
        Rig g; g.s.things[0] = { TT_PINE, 0.5f, 0.9f, 0.9f, 0.2f, 0 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16));
        g.run(1); // (the object finds its place)
        g.run(bar / 4);
        const TapeReel& T = *g.t.current();
        int touched = 0, clean = 0; for (int c = 0; c < T.cells; ++c) (T.cellNow(c).ox[0] < 1 || T.cellNow(c).ox[1] < 1 ? touched : clean)++;
        std::printf("       a quarter lap: %d patches worn of %d\n", touched, T.cells);
        check(std::abs(touched - T.cells / 4) < 4, "only what passed the bark is worn");
        // the worn patches are the ones that went by: those from the place under the log back
        const int under = int(std::fmod(T.pos - 0.5 * T.n + T.n, double(T.n)) / tapeCell);
        bool right = true; for (int d = 2; d < touched - 2; ++d) right &= T.cellNow((under - d + T.cells) % T.cells).ox[0] < 1; for (int d = 2; d < 200; ++d) right &= T.cellNow((under + d) % T.cells).ox[0] == 1;
        check(right, "and they are where the log was");
        g.run(bar * 2); TapeStatus a; g.t.status(a); g.run(bar * 10); TapeStatus b; g.t.status(b);
        std::printf("       oxide left: %.3f after %.1f laps, %.3f after %.1f\n", a.left, a.laps, b.left, b.laps);
        check(b.left < a.left - 0.02, "each lap takes more");
        g.s.hold = true; g.run(200);
        const std::vector<float> was = sound(T); std::vector<TapeCell> cells; for (int c = 0; c < T.cells; ++c) cells.push_back(T.cellNow(c));
        g.run(bar * 2);
        bool same = was == sound(T); for (int c = 0; c < T.cells; ++c) same &= cells[size_t(c)].ox[0] == T.cellNow(c).ox[0] && cells[size_t(c)].rough[1] == T.cellNow(c).rough[1] && cells[size_t(c)].slip == T.cellNow(c).slip;
        check(same && g.peak(long(g.L.size()) - bar, long(g.L.size())) > 0.01, "hold: it plays on and nothing more goes");
        g.s.hold = false; g.t.act(TA_RESTART); g.run(3000); g.s.hold = true; g.run(bar * 2);
        TapeStatus e; g.t.status(e);
        const double back = g.rms(long(g.L.size()) - bar, long(g.L.size()));
        std::printf("       started again: %.4f left, level %.4f of %.4f\n", e.left, back, 9000 / 32767. / std::sqrt(2.));
        check(e.left > 0.99 && std::fabs(back / (9000 / 32767. / std::sqrt(2.)) - 1) < 0.02, "start again: as it was recorded");
    }
    { // the loss head
        Rig g; g.s.heads[0] = { TH_PLAY, 0.1f, 0, 0 }; g.s.heads[1] = { TH_LOSS, 0.4f, 1, 0 };
        g.s.things[0] = { TT_OAK, 0.7f, 1, 1, 0, 3 };
        g.s.things[1] = { TT_MAGNET, 0.85f, 0, 0, 0, 0, 1, 1, 1.7f, 3 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16));
        g.run(bar * 6);
        std::printf("       nothing between the heads: %.1f dB\n", db(g.peak(0, bar * 6)));
        check(g.peak(0, bar * 6) == 0, "the loss head is silent with nothing between");
        Rig r; r.s.heads[0] = g.s.heads[0]; r.s.heads[1] = g.s.heads[1]; // a take made while it listens, then a layer on it
        r.t.act(TA_RECORD, r.reel(bar, 16)); r.run(bar * 3, chord);
        r.t.act(TA_DUB); r.run(bar, chord); r.t.act(TA_DUB); r.run(bar * 2);
        std::printf("       a take and a layer made under it: %.1f dB\n", db(r.peak(0, bar * 6)));
        check(r.peak(0, bar * 6) < 2e-4, "nor does it take a recording for a loss");
        g.s.things[0].at = 0.25f; g.run(bar); const long z = long(g.L.size()); g.run(bar * 3);
        std::printf("       bark between them: %.1f dB\n", db(g.peak(z, z + bar * 3)));
        check(g.peak(z, z + bar * 3) > 0.003, "and with bark between, it is what the bark took");
        g.s.hold = true; g.run(bar * 2); const long y = long(g.L.size()); g.run(bar);
        check(g.peak(y, y + bar) == 0, "held: nothing is taken, nothing is heard");
    }
    { // the magnet: some of what passes, more when it is over the tape
        Rig g; g.s.things[0] = { TT_MAGNET, 0.5f, 0, 0, 0, 0, 0.8f, 1.2f, 4, 4 };
        g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(bar * 7);
        double lo = 9, hi = 0; for (long k = bar * 6; k < bar * 7; k += 4800) { const double v = g.rms(k, k + 4800); lo = std::min(lo, v); hi = std::max(hi, v); }
        std::printf("       after 6 laps: %.1f to %.1f dB\n", db(lo), db(hi));
        check(db(hi) - db(lo) > 3 && hi > 0.01, "the magnet leaves dips where it swung over");
    }
    { // any block size, any order of blocks: an export is the live sound
        std::vector<float> out[2];
        for (int k = 0; k < 2; ++k) {
            Rig g; g.block = k ? 517 : 64; g.s.hiss = 0.5f;
            g.s.things[0] = { TT_PINE, 0.3f, 0.8f, 0.9f, 0, 2 }; g.s.things[1] = { TT_MAGNET, 0.6f, 0, 0, 0, 0, 0.7f, 1.2f, 1.3f, 3 };
            g.s.heads[1] = { TH_PLAY, 0.4f, 0.7f, 0.6f }; g.s.heads[2] = { TH_REC, 0.8f, 0.4f, 0 }; g.s.feed = 0.5f; g.s.keep = 0.7f;
            g.s.armAt = 0; TapeReel* r = g.reel(bar, 16); g.t.act(TA_ARM, r);
            g.run(bar * 8, [](long i, float& l, float& rr) { if (i < 96000) chord(i, l, rr); });
            out[k] = g.L;
        }
        double worst = 0; for (size_t i = 0; i < out[0].size(); ++i) worst = std::max(worst, double(std::fabs(out[0][i] - out[1][i])));
        std::printf("       blocks of 64 and of 517 differ by %.1f dB\n", db(worst));
        check(worst < 1e-3, "live and export are one sound");
    }
    { // stop, start, locate: it goes on, with no click, and in place
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 220, 16)); g.run(bar + 1234);
        const double own = 9000 / 32767. * std::pow(TAU * 220 / SR, 2);
        long z = long(g.L.size()); g.playing = false; g.run(20000);
        check(g.rms(z + 10000, z + 20000) > 0.1, "the song stops, the tape turns on");
        g.at = 4; g.playing = true; g.run(20000); g.at = 100.3; g.run(20000);
        std::printf("       corner %.6f, the tone's own %.6f\n", g.corner(z - 100, long(g.L.size())), own);
        check(g.corner(z - 100, long(g.L.size())) < own * 2, "stop, start and locate do not click");
        check(std::fabs(std::fmod(g.at, 16) / 16 - g.t.current()->pos / bar) < 1e-3, "and it is where the song is");
        g.s.always = false; g.playing = false; g.run(48000 * 3);
        check(g.peak(long(g.L.size()) - 4800, long(g.L.size())) < 1e-4, "or it stops with the song");
    }
    { // a record head fed by its own play heads stays on the tape
        Rig g; g.s.heads[0].at = 0.3f; g.s.heads[1] = { TH_REC, 0, 1, 0 }; g.s.heads[2] = { TH_PLAY, 0.55f, 1, 0 }; g.s.feed = 1; g.s.keep = 1;
        g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(bar * 40);
        std::printf("       40 laps at full: peak %.2f\n", g.peak(bar * 20, bar * 40));
        check(g.peak(bar * 20, bar * 40) <= 2.2, "feedback is bounded");
        int hot = 0; const TapeReel& T = *g.t.current(); for (float v : sound(T)) hot += std::fabs(v) > 1.0001f;
        check(hot == 0, "nothing past the tape's ceiling");
    }
    { // moved, a playing head bends the pitch and settles
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(24000);
        auto turns = [&](long a, long b) { int k = 0; for (long i = a + 1; i < b; ++i) k += g.L[size_t(i - 1)] <= 0 && g.L[size_t(i)] > 0; return k * SR / double(b - a); };
        const double was = turns(12000, 24000); g.s.heads[0].at = 0.04f; g.run(4000); const double on = turns(24400, 27000); g.run(60000); const double after = turns(long(g.L.size()) - 24000, long(g.L.size()));
        std::printf("       %.0f Hz, then %.0f, then %.0f\n", was, on, after);
        check(std::fabs(on - was) > 30 && std::fabs(after - was) < 6, "a moved head bends the pitch");
    }
    { // overdub, erase
        Rig g; g.t.act(TA_LOAD, tone(g, bar, 440, 16)); g.run(1000); g.t.act(TA_DUB);
        g.run(bar, [](long i, float& l, float& r) { l = r = float(0.2 * std::sin(TAU * 900 * double(i) / SR)); });
        g.t.act(TA_DUB); g.run(bar * 2); const double two = g.rms(long(g.L.size()) - bar, long(g.L.size()));
        const double want = std::sqrt(std::pow(9000 / 32767., 2) / 2 + 0.02);
        std::printf("       a layer on it: %.4f (%.4f)\n", two, want);
        check(std::fabs(two - want) < 0.01, "overdub adds a layer");
        g.t.act(TA_ERASE); g.run(bar * 2);
        check(g.peak(long(g.L.size()) - bar, long(g.L.size())) == 0, "erased, it is blank");
        g.t.act(TA_RESTART); g.run(bar * 2);
        check(std::fabs(g.rms(long(g.L.size()) - bar, long(g.L.size())) - want) < 0.01, "and the recording is kept");
    }
    { // the loop made longer and shorter under a recording: nothing of it is lost
        Rig g; TapeReel* r = tone(g, bar, 440, 16); g.t.act(TA_LOAD, r); g.run(bar);
        const double was = g.rms(bar / 2, bar);
        const auto length = [&](long n, double steps) { r->room(n); r->nextN = n; r->nextSteps = steps; g.t.act(TA_LENGTH); g.run(4 * bar); };
        const auto level = [&](long a, long b) { const long z = long(g.L.size()) - 2 * bar; return g.rms(z + a, z + b); };
        length(2 * bar, 32);
        double quiet = 9, loud = 0; for (long i = 0; i < 2 * bar; i += 9600) { const double v = level(i, i + 9600); quiet = std::min(quiet, v); loud = std::max(loud, v); }
        const long z = long(g.L.size()) - 3 * bar;
        std::printf("       twice as long: from %.1f to %.1f dB; corner %.5f\n", db(quiet), db(loud), g.corner(z, z + 3 * bar));
        check(quiet < 1e-6 && std::fabs(loud - was) < 0.005, "a longer loop has blank tape after the recording");
        check(g.corner(z, z + 3 * bar) < 0.004, "with no click where it begins and ends");
        length(bar / 2, 8);
        check(r->n == bar / 2 && std::fabs(level(0, bar) - was) < 0.01, "a shorter one goes round what is left of it");
        length(bar, 16);
        double least = 9; for (long i = 0; i < bar; i += 9600) least = std::min(least, level(i, i + 9600));
        check(std::fabs(least - was) < 0.005, "and long again, the end of the recording is back");
    }
    for (const bool feeds : { false, true }) { // laps gone by unheard are the laps they would have been
        double left[2], level[2]; std::vector<float> ox[2];
        for (int k = 0; k < 2; ++k) {
            Rig g; g.s.things[0] = {}; g.s.things[0].kind = TT_PINE; g.s.things[0].at = 0.4; g.s.things[0].press = 0.5f; g.s.things[0].rough = 0.6f; g.s.things[0].spin = 1.3f;
            if (feeds) { g.s.heads[0].at = 0.3; g.s.heads[1] = { TH_REC, 0, 0.7f, 0 }; g.s.feed = 0.3f; g.s.keep = 0.9f; }
            g.t.act(TA_LOAD, tone(g, 2 * bar, 440, 32)); g.playing = false; g.run(bar);
            const double from = g.t.current()->travel;
            if (k) { g.t.act(TA_LATER, nullptr, 20); long n = 0; TapeStatus st; do { g.run(1280); n += 1280; g.t.status(st); } while (n < 5000 || st.later > 0); if (k) std::printf("       20 laps%s in %.2f of a lap\n", feeds ? ", a head writing," : "", double(n) / double(2 * bar)); }
            else g.run(40 * bar);
            const TapeReel& T = *g.t.current();
            std::printf("       went %.2f laps\n", (T.travel - from) / double(T.n));
            double sum = 0; for (int c = 0; c < T.cells; ++c) { ox[k].push_back(T.cellNow(c).ox[0]); sum += T.cellNow(c).ox[0]; }
            left[k] = sum / T.cells; g.run(4 * bar); level[k] = g.rms(long(g.L.size()) - 2 * bar, long(g.L.size()));
        }
        double off = 0; for (size_t c = 0; c < ox[0].size(); ++c) off += std::fabs(ox[0][c] - ox[1][c]); off /= double(ox[0].size());
        std::printf("       waited: %.4f left, %.1f dB; run on: %.4f, %.1f dB; a place differs by %.4f\n", left[0], db(level[0]), left[1], db(level[1]), off);
        check(std::fabs(left[0] - left[1]) < 0.01 && off < 0.02 && std::fabs(db(level[0]) - db(level[1])) < 0.5, feeds ? "run on with a head writing, it is what waiting makes of it" : "run on, it is what waiting makes of it");
    }
    { // half an hour a lap: 343 m at 19 cm/s, a head a minute behind another, a loss head after a log
        Rig g; const long n = long(1800 * SR);
        g.s.bars = false; g.s.things[0].kind = TT_PINE; g.s.things[0].at = 0.002; g.s.things[0].press = 0.6f; g.s.things[0].rough = 0.6f;
        g.s.heads[1] = { TH_PLAY, 60. / 1800, 0.5f, 0 }; g.s.heads[2] = { TH_LOSS, 65. / 1800, 0.5f, 0 };
        g.reels.emplace_back(TapeReel::make(n, false)); TapeReel* r = g.reels.back().get(); r->speed = g.s.speed;
        g.t.act(TA_RECORD, r); g.run(long(90 * SR), chord);
        TapeStatus st; g.t.status(st);
        int parts = 0; for (auto* q : r->take) parts += q != nullptr;
        check(st.state == TS_REC && parts <= 70, "a long tape's memory comes as it records");
        TapeReel* f = tone(g, n, 440); g.t.act(TA_LOAD, f); // (and one already full)
        const clock_t c0 = clock(); g.run(long(130 * SR)); const double cpu = double(clock() - c0) / CLOCKS_PER_SEC / 130;
        int heard = 0, own = 0; size_t mem = 0; for (auto* q : f->heard) heard += q != nullptr; for (auto* q : f->mag) own += q != nullptr; for (auto* q : f->take) mem += q ? size_t(TapeReel::partFrames) * 4 : 0; for (auto* q : f->cell) mem += q ? sizeof(TapeCell) * size_t(TapeReel::partCells) : 0;
        std::printf("       half an hour: %.0f MB, and %d parts heard, %d written; %.2f%% of real time\n", double(mem) / 1e6, heard, own, cpu * 100);
        check(own == 0 && heard <= 10, "no more is kept than is wanted");
        check(g.rms(long(100 * SR), long(110 * SR)) > 0.01 && g.corner(long(91 * SR), long(200 * SR)) < 0.01, "it plays, with heads a minute apart");
        const clock_t c1 = clock(); g.t.act(TA_LATER, nullptr, 1); long w = 0; do { g.run(4800); w += 4800; g.t.status(st); } while (w < 20000 || st.later > 0);
        std::printf("       a lap run on in %.1f s of the music, %.2f s of the machine; %.3f left\n", double(w) / SR, double(clock() - c1) / CLOCKS_PER_SEC, st.left);
        check(st.laps > 1 && st.left < 0.999, "and a lap of it can go by in seconds");
    }
    std::printf(failed ? "%d FAILED\n" : "all good\n", failed);
    return failed ? 1 : 0;
}
