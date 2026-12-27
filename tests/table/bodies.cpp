// The bodies of the Table by themselves (src/stellate88/table/Bodies.h): when a ball lands, how hard, that a picture of them put back goes on
// to the same bits, and what a heap of them costs. Built and run by tests/table/bodies.test.mjs. The last line it prints is a number made of
// all that moved: the same in every build.
#include "../../src/stellate88/table/Bonds.h"
#include "../../src/stellate88/table/Rings.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
using namespace s88::tabletop;
static bool playing = false;
void* operator new(size_t n) { if (playing) { std::puts("memory asked for while it plays"); std::abort(); } void* p = std::malloc(n ? n : 1); if (!p) std::abort(); return p; }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, size_t) noexcept { std::free(p); }
static int wrong = 0;
#define CHECK(yes, ...) do { if (!(yes)) { ++wrong; std::printf("line %d: ", __LINE__); std::printf(__VA_ARGS__); std::puts(""); } } while (0)

struct Told { Strike s; double at; };
struct Notes : Thing { // it writes down all that its bodies meet
    std::vector<Told> list; std::vector<Told> told = std::vector<Told>(4096); int n = 0;
    bool met(World& w, const Strike& s) override { if (!s.rub && n < 4096) told[size_t(n++)] = { s, (double(w.now) * STEP + double(s.when)) / w.sr }; return false; }
};
struct Table {
    World w; Bodies b; Rings r; Notes ear; Kind kind {};
    explicit Table(double sr = 48000) {
        w.sr = sr; w.dt = float(STEP / sr); w.bodies = &b; w.rings = &r; b.make(); b.adopt(); b.rate(sr); r.provision(sr);
        w.things = 1; w.put[0].kind = &kind; w.thing[0] = &ear; w.self = 0; b.bare(w);
    }
    void run(double secs) { playing = true; for (const long to = w.now + long(secs * w.sr / STEP); w.now < to; ++w.now) { w.self = 0; r.step(STEP); b.step(w); w.nKnocks = 0; } playing = false; }
    uint32_t hash() const { uint32_t h = 2166136261u; for (int i = 0; i < MOST_BODIES; ++i) if (b.there(i)) { const Moving& m = b.of(i); unsigned char q[52]; std::memcpy(q, &m.is, 28); std::memcpy(q + 28, &m.v, 12); std::memcpy(q + 40, &m.spin, 12); for (unsigned char c : q) h = (h ^ c) * 16777619u; } return h; }
};
static const Part BRICK_[] = { { { Solid::BOX, 0, 0, -3.25f, 21.5f, 10.2f, 6.5f }, Of::BRICK } };
static const Form BRICK { "brick", BRICK_, 1 };

int main() {
    // ---- a ball let go 50 cm up lands when it should, and so does each of its bounces, at any rate
    for (double sr : { 44100., 48000., 96000. }) {
        Table t(sr);
        const float r = 0.8f; const int n = t.b.ball(t.w, r, 5.4f, Of::GLASS, { 0, 0, 50 + r }, {}, {}, 5);
        t.run(1.5);
        double at = 5 / sr + std::sqrt(2 * 50 / 981.), v = std::sqrt(2 * 981 * 50.);
        const double e = double(bounces(made(Of::GLASS).springs, made(Of::GLASS), made(Of::OAK).springs, made(Of::OAK)));
        double off = 0;
        for (int k = 0; k < 4 && k < t.ear.n; ++k) {
            const Told& q = t.ear.told[size_t(k)];
            off = std::max(off, std::fabs(q.at - at));
            CHECK(std::fabs(double(q.s.speed) / v - 1) < 0.03 && std::fabs(double(q.s.push) / (5.4 * v * (1 + e)) - 1) < 0.06, "blow %d: %.1f cm/s with %.0f, not %.1f with %.0f", k, double(q.s.speed), double(q.s.push), v, 5.4 * v * (1 + e));
            v *= e; at += 2 * v / 981;
        }
        std::printf("a ball at %.0f: %d blows, the first four %.3f ms off at the most\n", sr, t.ear.n, off * 1000);
        CHECK(t.ear.n >= 4 && off < 0.0005, "%d blows, %.3f ms off", t.ear.n, off * 1000);
        CHECK(t.b.of(n).is.at.z > r - 0.02f && t.b.of(n).is.at.z < r + 0.02f, "it lies at %.3f", double(t.b.of(n).is.at.z));
    }
    // ---- what holds a leg bears the push on its foot, and that times the leg; and a shelf holds a ball, gives under a stone, and lies there in pieces
    {
        static const Part LEG_[] = { { { Solid::BOX, 0, 0, 0, 13, 13, 11 }, Of::BRASS }, { { Solid::BOX, 0, 0, 11, 13, 13, 51 }, Of::MAPLE } };
        static const Bolt PLATE[] = { { { 0, 0, 62 }, 5e8f, 6e9f } };
        static const Form LEG { "leg", LEG_, 2, 2, PLATE, 1 };
        bonds::Bond k[bonds::MOST]; bonds::Bears q[bonds::MOST];
        const int many = bonds::all(LEG, k); const float grams[] = { 16000, 6000 };
        bonds::bears(LEG, k, many, 3, 0, grams, { 0, { 0, 0, 5 }, { 1e8f, 0, 0 } }, q);
        const bonds::Bears& at = q[many - 1];
        std::printf("a kilonewton at the castor: its plate bears %.1f N and %.1f N m\n", double(length(at.push)) / 1e5, double(length(at.turn)) / 1e7);
        CHECK(many == 2 && std::fabs(length(at.push) / 1e8f - 1) < 0.01f && std::fabs(length(at.turn) / 5.7e9f - 1) < 0.01f, "%d bonds", many);
        static const Part SHELF_[] = { { { Solid::BOX, 0, -10, 60, 80, 10, 2 }, Of::SPRUCE }, { { Solid::BOX, 0, 0, 60, 80, 10, 2 }, Of::SPRUCE }, { { Solid::BOX, 0, 10, 60, 80, 10, 2 }, Of::SPRUCE } };
        static const Bolt SCREWS[] = { { { -38, 10, 60 }, 1e8f, 1e7f }, { { 38, 10, 60 }, 1e8f, 1e7f } };
        static const Form SHELF { "shelf", SHELF_, 3, 0, SCREWS, 2 };
        for (const bool stone : { false, true }) {
            Table t; t.kind.form = &SHELF; t.kind.forms = 1;
            const int shelf = t.b.put(t.w, SHELF, {}, Held::STILL);
            if (stone) { const int n = t.b.put(t.w, BRICK, { { 5, -9, 90 }, {} }, Held::FREE); t.b.push(n, { 5, -9, 90 }, { 0, 0, -400.f * t.b.of(n).grams }); } else t.b.ball(t.w, 0.8f, 5.4f, Of::GLASS, { 0, -10, 112 });
            t.run(3);
            int off = 0, low = 0; for (int i = 0; i < MOST_BODIES; ++i) if (t.b.there(i) && t.b.of(i).piece) { ++off; low += t.b.of(i).is.at.z < -50; }
            std::printf("%s on a shelf: %d pieces of it off, %d down, %u left\n", stone ? "a brick" : "a marble", off, low, t.b.of(shelf).parts & 7);
            CHECK(stone ? off > 0 && low == off : off == 0 && (t.b.of(shelf).parts & 7) == 7, "%d off", off);
        }
    }
    // ---- aimed: off the table and down on a place 100 cm away after just a quarter of a second
    {
        Table t; const Vec to { 100, 0, 20.8f };
        static const Part STEP_[] = { { { Solid::BOX, 100, 0, 0, 10, 10, 20 }, Of::OAK } }; static const Form BLOCK { "block", STEP_, 1 };
        const int block = t.b.put(t.w, BLOCK, {}, Held::STILL);
        t.b.ball(t.w, 0.8f, 5.4f, Of::GLASS, { 0, 0, 0.9f }, Bodies::reaches({ 0, 0, 0.9f }, to, 0.25f));
        t.run(0.4);
        double at = 0; for (int i = 0; i < t.ear.n && !at; ++i) if (t.ear.told[size_t(i)].s.other == block) at = t.ear.told[size_t(i)].at;
        std::printf("aimed for 250 ms, it lands at %.3f\n", at * 1000);
        CHECK(std::fabs(at - 0.25) < 0.0003, "it lands at %.3f ms", at * 1000);
    }
    // ---- two balls that meet keep what they have between them
    {
        Table t; const int a = t.b.ball(t.w, 2, 100, Of::SPRING_STEEL, { -20, 0, 200 }, { 100, 0, 0 }), c = t.b.ball(t.w, 2, 50, Of::SPRING_STEEL, { 20, 0, 200 }, { -100, 0, 0 });
        t.run(0.3); const float px = 100 * t.b.of(a).v.x + 50 * t.b.of(c).v.x;
        CHECK(std::fabs(px - 5000) < 10 && t.b.of(a).v.x < 0, "%.1f together, not 5000; the heavy one goes %.1f", double(px), double(t.b.of(a).v.x));
        CHECK(t.ear.n > 0 && std::fabs(t.ear.told[0].at - 0.18) < 0.0004, "they meet at %.3f ms", t.ear.told[0].at * 1000);
    }
    { Table t; std::printf("an empty table's picture is %zu kB\n", t.b.size() >> 10); }
    // ---- a heap of sixty bricks and balls: a picture put back goes on the same, all come to rest, and at rest they cost nothing
    uint32_t end = 0;
    {
        Table t;
        for (int i = 0; i < 60; ++i) { const Vec at { float(i % 4) * 9 - 14, float(i / 4 % 3) * 11 - 11, 20 + float(i) * 5 }; if (i % 3) t.b.put(t.w, BRICK, { at, about({ 0.6f, 0, 0.8f }, float(i)) }); else t.b.ball(t.w, 3, 300, Of::RUBBER, at); }
        t.run(0.6);
        std::vector<unsigned char> was(t.b.size()); t.b.keep(was.data()); const long now = t.w.now;
        const auto from = std::chrono::steady_clock::now(); const int ticks = t.b.ticks;
        t.run(1);
        const double us = std::chrono::duration<double, std::micro>(std::chrono::steady_clock::now() - from).count() / (t.b.ticks - ticks);
        end = t.hash();
        t.b.back(was.data()); t.w.now = now; t.run(1);
        CHECK(t.hash() == end, "put back, it goes another way");
        t.run(14);
        std::printf("a heap of 60: a picture of it is %zu kB, the most memory %zu kB, a step %.0f us (%.1f %% of a core)\n", was.size() >> 10, t.b.room() >> 10, us, us / 20);
        CHECK(t.b.room() < (4u << 20), "it ran out of memory"); CHECK(t.b.still(), "it does not come to rest");
        const int then = t.b.ticks; t.run(1); CHECK(t.b.ticks == then, "asleep it takes %d steps a second", t.b.ticks - then);
        for (int i = 0; i < MOST_BODIES; ++i) if (t.b.there(i)) CHECK(t.b.of(i).is.at.z > 0.5f, "one has gone through the table: %.2f", double(t.b.of(i).is.at.z));
    }
    // ---- the worst there can be: as much as fits, all in one heap, all touching. It never asks for more memory than there is, and what does not fit is not put there
    {
        static std::vector<Part> many; for (int i = 0; i < 32; ++i) many.push_back({ { Solid::BOX, float(i % 4) * 3 - 4, float(i / 4 % 4) * 3 - 4, float(i / 16) * 3, 3, 3, 3 }, Of::OAK });
        static const Form CRATE { "crate", many.data(), 32 };
        Table t; int in = 0, no = 0;
        for (int round = 0; round < 6; ++round) {
            for (int i = 0; i < 100; ++i) (t.b.put(t.w, CRATE, { { float(i % 3) * 2, float(i % 5) * 2, 8 + float(i % 7) }, about({ 0, 0, 1 }, float(i)) }) >= 0 ? in : no)++;
            t.run(0.15);
            for (int i = round; i < MOST_BODIES; i += 3) t.b.take(i);
        }
        std::printf("crates in one heap: %d went in, %d did not fit, the most memory %zu kB\n", in, no, t.b.room() >> 10);
        CHECK(t.b.room() < (4u << 20), "it ran out of memory"); CHECK(in > 60 && no > 0, "%d in, %d not", in, no);
        const float none = std::nanf("");
        CHECK(t.b.put(t.w, BRICK, { { none, 0, 9 }, {} }) == -1 && t.b.ball(t.w, none, 5, Of::GLASS, { 0, 0, 9 }) == -1 && !t.b.of(-1).on && !t.b.of(4000).on, "a number that is none, or a body that is none, is taken");
    }
    if (wrong) return 1;
    std::printf("%08x\n", end);
    return 0;
}
