// The bodies of the Table by themselves (src/stellate88/table/Bodies.h): when a ball lands, how hard, that a picture of them put back goes on
// to the same bits, and what a heap of them costs. Built and run by tests/table/bodies.test.mjs. The last line it prints is a number made of
// all that moved: the same in every build.
#include "../../src/stellate88/table/Bonds.h"
#include "../../src/stellate88/table/Rings.h"
#include "../../src/stellate88/table/Thrown.h"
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
            if (stone) { const int n = t.b.put(t.w, BRICK, { { 5, -9, 90 }, {} }, Held::FREE); t.b.push(n, { 0, 0, -400.f * t.b.of(n).grams }, { 5, -9, 90 }); } else t.b.ball(t.w, 0.8f, 5.4f, Of::GLASS, { 0, -10, 112 });
            t.run(3);
            int off = 0, low = 0; for (int i = 0; i < MOST_BODIES; ++i) if (t.b.there(i) && t.b.of(i).piece) { ++off; low += (t.b.of(i).is.at + along(t.b.of(i).is.turn, { 0, 0, 61 })).z < 12; }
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
    // ---- what is told of a blow is what the engine took from the body: for a brick that lands anyhow, step by step
    {
        double most = 0; int blows = 0;
        for (int go = 0; go < 6; ++go) {
            Table t; const int n = thrown::put(t.w, t.b, thrown::BRICK, { { 0, 0, 60 }, about({ 0.6f, 0.8f, 0 }, 0.4f + float(go) * 0.5f) }, { 40, 0, -200 });
            float was = t.b.of(n).v.z; int ticks = t.b.ticks; double took = 0, told = 0;
            for (int i = 0; i < 2500; ++i) {
                t.run(0.00034);
                if (t.b.ticks == ticks) continue;
                const float now = t.b.of(n).v.z; const double got = 2300. * (double(now - was) + 981 * 0.002 * (t.b.ticks - ticks));
                if (got > 20000) { took += got; ++blows; }
                was = now; ticks = t.b.ticks;
            }
            for (int k = 0; k < t.ear.n; ++k) if (const Strike& q = t.ear.told[size_t(k)].s; q.push > 20000) told += double(q.push * q.normal.z);
            most = std::max(most, std::fabs(told / took - 1));
        }
        std::printf("a brick that lands: %d blows, told and taken differ by %.1f %% at the most\n", blows, most * 100);
        CHECK(blows > 5 && most < 0.05, "%.0f %%", most * 100);
    }
    // ---- a plank that is held is as loud as one that lies loose, or less: it weighs what it weighs, whoever holds it
    {
        static const Part PLANK_[] = { { { Solid::BOX, 0, 0, 0, 60, 12, 2 }, Of::SPRUCE } }; static const Form PLANK { "plank", PLANK_, 1 };
        float loud[3] = {};
        for (const Held how : { Held::FREE, Held::STILL, Held::LED }) {
            Table t; t.b.put(t.w, PLANK, { { 0, 0, how == Held::FREE ? 0.f : 30.f }, {} }, how); t.run(0.5);
            t.b.ball(t.w, 0.3f, 0.9f, Of::BRASS, { 14, 2, how == Held::FREE ? 5.f : 35.f });
            for (int i = 0; i < 900; ++i) { t.run(0.00034); float l[STEP] = {}, r[STEP] = {}; t.r.play(l, r, STEP, 0); for (float v : l) loud[int(how)] = std::max(loud[int(how)], std::fabs(v)); }
        }
        std::printf("a plank struck: loose %.4f, screwed down %.4f, led %.4f\n", double(loud[2]), double(loud[0]), double(loud[1]));
        CHECK(loud[2] > 0 && loud[0] < 2 * loud[2] && loud[1] < 2 * loud[2] && loud[0] > 0.1f * loud[2], "%.0f dB", 20 * std::log10(double(loud[0] / loud[2])));
    }
    // ---- breaking adds nothing: the pieces weigh what the shelf weighed, and they and what broke it have no more in them than the blow had
    {
        static const Part ROUND_[] = { { { Solid::CYLINDER, 0, 0, 60, 3, 30 }, Of::SPRUCE }, { { Solid::CYLINDER, 0, 0, 30, 3, 30 }, Of::SPRUCE }, { { Solid::SPHERE, 0, 0, 22, 4 }, Of::BRASS } };
        static const Bolt PLATE_[] = { { { 0, 0, 90 }, 1e8f, 1e7f } }; static const Form POST { "post", ROUND_, 3, 2, PLATE_, 1 };
        const float weighs = (3.14159265f * 9 * 60) * made(Of::SPRUCE).dense + 4.18879f * 64 * made(Of::BRASS).dense;
        Table t; t.kind.form = &POST; t.kind.forms = 1;
        const int post = t.b.put(t.w, POST, {}, Held::STILL);
        CHECK(std::fabs(t.b.of(post).grams / weighs - 1) < 0.01f, "it weighs %.0f, not %.0f", double(t.b.of(post).grams), double(weighs));
        const int n = t.b.put(t.w, BRICK, { { -40, 0, 40 }, {} }, Held::FREE); const float m = t.b.of(n).grams, fast = 700; t.b.push(n, { fast * m, 0, 0 }, { -40, 0, 40 });
        t.run(0.12);
        double e = 0, all = 0, along_ = 0; int off = 0;
        for (int i = 0; i < MOST_BODIES; ++i) if (t.b.there(i) && i != post) { const Moving& q = t.b.of(i); e += double(t.b.energy(i)); along_ += double(q.grams * q.v.x); if (q.piece) { ++off; all += double(q.grams); } }
        const double had = 0.5 * double(m * fast * fast), fell = 981. * 981. * 0.1 * 0.1 * 0.5 * (double(m) + all);
        std::printf("a brick through a post: %d pieces of %.0f g in all (it weighed %.0f), %.2f J of %.2f, %.0f %% of the push\n", off, all, double(weighs), e * 1e-7, had * 1e-7, along_ / double(m * fast) * 100);
        CHECK(off > 0 && all < double(weighs) * 1.01, "%d off", off); CHECK(e < had + fell * 1.05 + 1e5, "%.2f J too much", (e - had) * 1e-7); CHECK(along_ < double(m * fast) * 1.01, "more push than there was");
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
        // (and what lies there goes on falling, however high its memory has been)
        for (int i = 0; i < MOST_BODIES; ++i) t.b.take(i);
        t.run(0.01);
        const int last = t.b.ball(t.w, 2, 30, Of::GLASS, { 0, 0, 100 }); t.run(3); CHECK(last >= 0 && t.b.of(last).is.at.z < 3, "after that a ball hangs in the air: %d at %.0f", last, double(t.b.of(last).is.at.z));
        const float none = std::nanf("");
        CHECK(t.b.put(t.w, BRICK, { { none, 0, 9 }, {} }) == -1 && t.b.ball(t.w, none, 5, Of::GLASS, { 0, 0, 9 }) == -1 && !t.b.of(-1).on && !t.b.of(4000).on, "a number that is none, or a body that is none, is taken");
    }
    // ---- an engine that comes to be when much of the round has gone, and one that has been empty: they do not go through what has gone by
    {
        Table t; t.w.now = 3000l * 600; const int was = t.b.ticks; const int n = t.b.ball(t.w, 2, 30, Of::GLASS, { 0, 0, 50 }); t.run(0.1); // (ten minutes)
        CHECK(t.b.ticks - was < 60, "%d steps in a tenth of a second", t.b.ticks - was); CHECK(t.b.of(n).is.at.z > 40, "it has fallen to %.1f", double(t.b.of(n).is.at.z));
    }
    // ---- no room for its pieces: the thing stays whole. And one blow has only so much in it, whatever is there to break: a wall it rubs along gives it no push upwards either
    {
        static const Part ROW_[] = { { { Solid::BOX, -20, 0, 30, 39, 10, 2 }, Of::SPRUCE }, { { Solid::BOX, 20, 0, 30, 39, 10, 2 }, Of::SPRUCE } };
        static const Bolt NAILS[] = { { { -39, 0, 30 }, 1e7f, 1e6f }, { { 39, 0, 30 }, 1e7f, 1e6f } }; static const Form ROW { "row", ROW_, 2, 0, NAILS, 2 };
        for (const bool full : { false, true }) {
            Table t; t.kind.form = &ROW; t.kind.forms = 1; const int row = t.b.put(t.w, ROW, {}, Held::STILL);
            if (full) for (int i = 0; i < MOST_BODIES; ++i) t.b.ball(t.w, 0.5f, 2, Of::GLASS, { 150 + float(i % 10) * 3, float(i / 10) * 3, 0.5f });
            else CHECK(t.b.put(t.w, BRICK, { { 0, 0, 90 }, {} }, Held::FREE) >= 0, "no brick");
            const float weighs = t.b.of(row).grams;
            if (full) t.b.cracks(t.w, row, { 0, 0, 31 }, { 0, 0, -1 }, 3e6f, 0.003f, 2e9f, 1); else { t.b.push(row + 1, { 0, 0, -600.f * t.b.of(row + 1).grams }, { 0, 0, 90 }); t.run(1); }
            float all = (t.b.of(row).parts & 3) == 3 ? weighs : 0; int off = 0; for (int i = 0; i < MOST_BODIES; ++i) if (t.b.there(i) && t.b.of(i).piece) { all += t.b.of(i).grams; ++off; }
            CHECK(full ? off == 0 && (t.b.of(row).parts & 3) == 3 : off > 0, "%s room: %d pieces, parts %u", full ? "without" : "with", off, t.b.of(row).parts & 3); CHECK(std::fabs(all / weighs - 1) < 0.01f, "it weighed %.1f, and now %.1f", double(weighs), double(all));
        }
        static const Part WALL_[] = { { { Solid::BOX, 50, 0, 0, 4, 200, 300 }, Of::OAK } }; static const Form WALL { "wall", WALL_, 1 };
        float goes[2]; for (const bool wall : { false, true }) { // (it is at the top of its way there, so that nothing slides)
            Table t; if (wall) t.b.put(t.w, WALL, {}, Held::STILL); const int n = t.b.ball(t.w, 2, 30, Of::GLASS, { 0, 0, 200 }, { 480, 0, 94.7f }); t.run(0.15); goes[wall] = t.b.of(n).v.z; CHECK((t.b.of(n).v.x < 0) == wall, "it does not come back");
        }
        CHECK(std::fabs(goes[1] - goes[0]) < 0.1f, "off a wall it goes up at %.2f, and past it at %.2f", double(goes[1]), double(goes[0]));
    }
    if (wrong) return 1;
    std::printf("%08x\n", end);
    return 0;
}
