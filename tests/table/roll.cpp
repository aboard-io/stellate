// The piano's roll of paper by itself (src/stellate88/PianoRoll.h): keys that have no pipe, a note that is held for ever, and the
// same key twice at once. Built and run by tests/table/roll-paper.test.mjs, with every index checked.
#include "../../src/stellate88/PianoRoll.h"
#include <cassert>
#include <chrono>
#include <cstdio>
#include <vector>
extern "C" float s88m_cosf(float a) { return std::cos(a); }
extern "C" float s88m_sinf(float a) { return std::sin(a); }
using namespace s88::tabletop;
static World w;
struct Played { int key; float how; double at; };
struct Player {
    std::vector<Hole> holes; Paper paper; RollOfPaper roll; std::vector<Played> played;
    explicit Player(std::vector<Hole> l, float length = 4096, uint32_t cut = 1) : holes(std::move(l)) {
        Roll& r = w.put[0].roll;
        r = Roll {}; r.holes = holes.data(); r.many = int(holes.size()); r.length = length; r.cut = cut;
        for (const Hole& h : holes) r.most = std::max(r.most, h.len);
        w.pos16 = 0; roll.start(w);
    }
    void go(int steps, float hand = 1) { for (int i = 0; i < steps; ++i) { roll.step(w, paper, hand, true, [&](int k, float how) { played.push_back({ k, how, roll.at }); }, [](float) {}); w.pos16 += w.inc16 * w.span; } }
    // what is open, looked for the long way
    void same() const { for (int k = 0; k < 128; ++k) { bool on = false; if (Paper::pipe(k)) for (const Hole& h : holes) on = on || (h.key == k && double(h.at) <= roll.at + 1e-6 && roll.at < double(h.at) + double(h.len) - 1e-6); assert(roll.holds(k) == on); } }
};
int main() {
    w.things = 1; w.running = true; w.inc16 = 8. / 48000; // (120 beats a minute)
    const double step = w.inc16 * STEP;
    { // every key a byte can hold: only the piano's own and its two pedals are played, and nothing is written where there is nothing
        std::vector<Hole> l; for (int k = 0; k < 256; ++k) l.push_back({ 1 + float(k) * 0.01f, 8, 0.5f, uint8_t(k) });
        Player p(l); p.go(int(5 / step)); p.same();
        assert(p.played.size() == 90); for (const Played& q : p.played) assert(q.key == 0 || q.key == 1 || (q.key >= 21 && q.key <= 108));
        assert(!p.roll.holds(200) && !p.roll.holds(-1));
    }
    { // the same key twice at once is one stroke, as hard as the harder; and a hole within another does not end it, nor strike again
        Player p({ { 1, 2, 0.3f, 60 }, { 1, 1, 0.9f, 60 }, { 1, 3, 0.5f, 60 }, { 2, 0.5f, 1, 60 }, { 6, 1, 0.4f, 60 } }); p.go(int(3.5 / step)); p.same();
        assert(p.played.size() == 1 && std::fabs(p.played[0].how - 0.9f) < 1e-6f); p.go(int(4 / step)); assert(p.played.size() == 2);
    }
    { // the song is edited as it plays: the same holes in another copy of it cost nothing, others are taken up where the paper is, and what begins there is as hard as itself
        const std::vector<Hole> l { { 1, 1, 1, 60 }, { 3, 1, 0.2f, 60 }, { 5, 1, 0.3f, 60 } };
        Player p(l); p.go(int(2.5 / step)); const std::vector<Hole> copy = l; w.put[0].roll.holes = copy.data(); const int past = p.paper.past; assert(past == 1);
        p.paper.take(w.put[0].roll, p.roll.at); assert(p.paper.past == past && p.paper.holes == copy.data());
        while (p.roll.at + step < 3) p.go(1);
        w.put[0].roll.cut = 2; p.go(1); p.same();
        assert(p.played.size() == 2 && std::fabs(p.played[1].how - 0.2f) < 1e-6f);
        w.put[0].roll.cut = 1;
    }
    { // on and back and on again, it is what one would find by looking at every hole
        std::vector<Hole> l; uint32_t x = 7; const auto next = [&] { x = x * 1664525u + 1013904223u; return float(x >> 8) / 16777216.f; };
        for (int i = 0; i < 400; ++i) l.push_back({ float(i) * 0.25f, 0.1f + 6 * next() * next(), 0.5f, uint8_t(21 + int(next() * 88)) });
        Player p(l); for (float hand : { 1.f, -1.5f, 0.f, 2.f, -2.f, 1.f, 1.f }) for (int k = 0; k < 6; ++k) { p.go(int(1.7 / step), hand); p.same(); }
    }
    { // a pedal that is held through all of it, and four thousand notes over it: it costs no more than a short one
        const auto cost = [&](float held) {
            std::vector<Hole> l { { 0, held, 1, 0 } }; for (int i = 1; i < MOST_HOLES; ++i) l.push_back({ float(i) * 0.05f, 0.05f, 0.5f, uint8_t(21 + i % 88) });
            Player p(l); p.go(int(190 / step)); p.played.reserve(1 << 14); // (nearly all of it has gone by)
            double best = 1e9;
            for (int t = 0; t < 7; ++t) { const auto a = std::chrono::steady_clock::now(); p.go(3000, 0); best = std::min(best, std::chrono::duration<double>(std::chrono::steady_clock::now() - a).count()); }
            p.same(); return best;
        };
        const double some = cost(1), all = cost(256); std::fprintf(stderr, "a second of paper: %.3f ms, with a note held through it %.3f ms\n", some * 1e3, all * 1e3);
        assert(all < 3 * some + 1e-4 && all < 5e-3);
    }
    std::puts("ok");
}
