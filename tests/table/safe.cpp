// The whole Table on the audio thread (docs/PHYSICS.md, "What it may use"): it takes no lock and asks for no memory, however full it is; a number that is
// none stays nowhere; a jump does not do minutes of work in one block; and what the page reads while it plays is whole.
//   MAIN=tests/table/safe.cpp sh tests/table/native.sh            SAN=thread MAIN=... : under that
//   ... play FILE SECONDS: a table as the page sends it (S88Tabletop.spec)
#include "../../src/stellate88/Tabletop.h"
#include "../../src/stellate88/FxPack.h"
#include "../../src/stellate88/Kinds.h"
#include "../../src/stellate88/Model.h"
#include "../../src/stellate88/Insert.h"
#include "../../src/stellate88/table/Bodies.h"
#include "../../src/stellate88/table/Kinds.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <dlfcn.h>
#include <fstream>
#include <new>
#include <pthread.h>
#include <string>
#include <thread>

namespace s88::unit {
#include "build-native/tan.inc"
}
namespace s88::kind {
#include "build-native/breath.inc"
}

static thread_local bool playing = false;
static std::atomic<int> locks { 0 }, asks { 0 };
static std::atomic<size_t> has { 0 };
#if !defined(__SANITIZE_THREAD__) && !defined(__SANITIZE_ADDRESS__)
extern "C" {
void* __libc_malloc(size_t); void __libc_free(void*); void* __libc_memalign(size_t, size_t);
void* malloc(size_t n) { if (playing) ++asks; has += n; return __libc_malloc(n); }
void* aligned_alloc(size_t a, size_t n) { if (playing) ++asks; has += n; return __libc_memalign(a, n); }
int pthread_mutex_lock(pthread_mutex_t* m) noexcept {
    static int (*real)(pthread_mutex_t*) = reinterpret_cast<int (*)(pthread_mutex_t*)>(dlsym(RTLD_NEXT, "pthread_mutex_lock"));
    if (playing) ++locks;
    return real(m);
}
}
#endif

using namespace s88::tabletop;
static int wrong = 0;
#define CHECK(ok, ...) { if (!(ok)) { std::printf("  WRONG: "); std::printf(__VA_ARGS__); std::printf("\n"); ++wrong; } }

struct Host {
    Unit u;
    float hands[8] = { 50, 50, 50, 50, 50, 50, 50, 50 };
    double pos = 0, sr = 48000, worst = 0;       // seconds: the longest that one block has taken
    float peak = 0; bool fine = true, live = true;
    std::vector<float> heard; bool keep = false;
    void play(const Spec& s, double secs, int block = 128, bool running = true) {
        std::vector<float> l(size_t(block), 0.f), r(size_t(block), 0.f);
        u.provision(s, sr);
        const double inc = 8 / sr;
        for (long i = 0, all = long(secs * sr); i < all; i += block) {
            std::fill(l.begin(), l.end(), 0.f); std::fill(r.begin(), r.end(), 0.f);
            s88::Clock clock { pos, inc, 120, sr, running };
            s88::StruckNotes notes; s88::FxCtx ctx; ctx.struck = &notes; ctx.live = live;
            const auto from = std::chrono::steady_clock::now();
            playing = true; u.process(s, hands, l.data(), r.data(), block, clock, ctx); playing = false;
            worst = std::max(worst, std::chrono::duration<double>(std::chrono::steady_clock::now() - from).count());
            for (float v : l) { fine = fine && std::isfinite(v); peak = std::max(peak, std::fabs(v)); }
            if (keep) heard.insert(heard.end(), l.begin(), l.end()); if (running) pos += inc * block;
        }
    }
};
static std::string thing(const char* kind, int slot, int x, int y, int turn, const char* more = "") { return std::string(slot ? "," : "") + "{\"kind\":\"" + kind + "\",\"slot\":" + std::to_string(slot) + ",\"x\":" + std::to_string(x) + ",\"y\":" + std::to_string(y) + ",\"turn\":" + std::to_string(turn) + more + "}"; }
static std::string room(const std::string& more = "") { // a piano, what ruins it, and what rolls and falls
    return "{\"bars\":4,\"chosen\":0,\"seed\":3" + more + ",\"things\":[" + thing("piano", 0, 0, 0, 0, ",\"set\":{\"LID\":66}") + thing("axe", 1, -30, 70, 270, ",\"set\":{\"FORCE\":100,\"EVERY\":10}") + thing("anvil", 2, 60, 90, 270, ",\"set\":{\"WEIGHT\":100,\"HIGH\":100,\"EVERY\":10}")
        + thing("boot", 3, -114, 98, 270, ",\"set\":{\"FORCE\":100,\"EVERY\":5}") + thing("marbles", 4, 150, -60, 0) + thing("the-drop", 5, 260, 0, 0) + thing("airbed", 6, 200, -120, 0, ",\"set\":{\"MARBLES\":60}") + thing("gong", 7, -200, 0, 0) + "]}";
}

int main(int argc, char** argv) {
    std::setbuf(stdout, nullptr);
    const std::string mode = argc > 1 ? argv[1] : "";
    if (mode == "play") { // ---- play FILE SECONDS: a table as the page sends it, to look into
        std::ifstream f(argv[2]); const auto one = read(std::string(std::istreambuf_iterator<char>(f), {})); Host p; p.live = false; const double secs = argc > 3 ? std::atof(argv[3]) : 4;
        for (double at = 0; at < secs; at += 0.1) p.play(*one, 0.1);
        std::printf("peak %.3f, the longest block %.1f ms\n", double(p.peak), p.worst * 1000); return p.fine ? 0 : 1;
    }
    const auto s = read(room()), lies = read(room(R"(,"thrown":[[0,20,150,3.3,0,0,0,1],[3,-60,150,3,0,0,0,1],[4,0,170,3,0,0,0,1]])"));
    if (mode != "threads") { // ---- no lock, no memory
        const size_t before = has;
        Host p; p.u.provision(*s, 48000);
        std::printf("a room of eight takes %.1f MB\n", double(has - before) / 1048576);
        p.play(*s, 1); p.u.toss(0, { { 0, 200, 150 }, {} }, { 0, -500, 0 }, {}, -1); p.play(*s, 2);
        p.play(*lies, 1); p.play(*s, 0.2); p.play(*lies, 6); p.pos = 9; p.play(*lies, 1);
        std::printf("eleven seconds of it: %d locks, memory asked for %d times\n", int(locks), int(asks));
        CHECK(!locks, "it locks"); CHECK(!asks, "it asks for memory"); CHECK(p.fine, "not a number");
    }
    if (mode != "threads") { // ---- nothing goes about: it costs next to nothing
        const auto still = read(R"({"things":[{"kind":"gong","slot":0},{"kind":"harp","slot":1,"x":60}]})"), roll = read(R"({"things":[{"kind":"gong","slot":0},{"kind":"harp","slot":1,"x":60},{"kind":"marbles","slot":2,"x":-60}]})");
        size_t a = has; Host p; p.u.provision(*still, 48000); const double none = double(has - a) / 1048576; a = has; Host q; q.u.provision(*roll, 48000); const double some = double(has - a) / 1048576;
        std::printf("where nothing goes about %.2f MB, with marbles %.2f MB\n", none, some);
        CHECK(none < 3, "%.2f MB", none);
        CHECK(some - none < double(Bodies::needs(false)) / 1048576 + 0.5, "the song is told of %.2f MB for them", double(Bodies::needs(false)) / 1048576);
        // (and what is thrown there goes about all the same)
        p.play(*still, 0.3); const uint32_t n = p.u.toss(1, { { 0, 60, 60 }, {} }, {}, {}, -1); p.play(*still, 0.2); CHECK(n && p.u.lain(n).is == Unit::Lain::FLIES, "it does not fly"); p.play(*still, 9); CHECK(p.u.lain(n).is == Unit::Lain::LIES, "it does not lie: %d", int(p.u.lain(n).is));
    }
    if (mode != "threads") { // ---- thrown again and again, and nobody writes it down
        Host p; p.play(*s, 0.1); int went = 0; for (int i = 0; i < 9; ++i) { went += p.u.toss(0, { { float(i * 20 - 300), 200, 20 }, {} }, {}, {}, -1) ? 1 : 0; p.play(*s, 7); }
        CHECK(went == 9, "%d of nine went", went);
        const float none = std::numeric_limits<float>::quiet_NaN();
        p.u.toss(0, { { none, 0, 100 }, {} }, {}, {}, -1); p.u.toss(0, { { 0, 200, 100 }, {} }, { 1e38f, 1e38f, 1e38f }, {}, -1); p.play(*s, 1); CHECK(p.fine, "not a number");
    }
    if (mode != "threads") { // ---- what a knock throws up does not knock harder where it comes down: bricks beside a machine come to rest between its strokes
        const auto one = read("{\"bars\":4,\"things\":[" + thing("piano", 0, 0, 0, 0) + thing("boot", 1, -114, 98, 270, ",\"set\":{\"EVERY\":0}") + "]}");
        Host p; p.play(*one, 0.1); for (float x : { -20.f, 4.f }) p.u.toss(0, { { x, 150, 30 }, {} }, { 0, 0, -1500 }, {}, -1);
        p.play(*one, 5); Report r; float fast = 0; for (int i = 0; i < 25; ++i) { p.play(*one, 0.04); p.u.report(r); for (const auto& q : r.body) if (q[0] >= 0 && q[1] == -1) fast = std::max(fast, std::fabs(q[12])); }
        std::printf("two bricks thrown down, five seconds later: the fastest goes %.1f cm a second\n", double(fast)); CHECK(fast < 1, "they hop on");
    }
    if (mode != "threads") { // ---- what is broken is as the song says: undone, it is whole again; and what is only written down as it is stays as it lies
        const auto piano = [](const std::string& more, const char* wear = "") { return read("{\"bars\":4,\"things\":[" + thing("piano", 0, 0, 0, 0, (more + wear).c_str()) + "]}"); };
        const auto shards = [](const std::vector<double>& l) { std::string s; for (size_t i = 0; i + 11 < l.size(); i += 12) { s += s.empty() ? "[" : ",["; for (size_t k = 0; k < (l[i + 4] != 0 ? 12 : 4); ++k) if (k != 4) s += (k ? "," : "") + std::to_string(l[i + k]); s += "]"; } return s; };
        const auto whole = piano(""); Host p; p.play(*whole, 0.1);
        for (int i = 0; i < 6; ++i) { p.u.toss(4, { { -150, -67.4f, 30 }, {} }, { 1400, 0, 0 }, {}, -1); p.play(*whole, 0.5); }
        const size_t broke = p.u.broken(0).size();
        CHECK(broke > 0, "an axe at its leg does nothing");
        const auto now = p.u.worn(0); std::string wear; for (size_t i = 0; i + 2 < now.size(); i += 3) wear += (i ? ",[" : "[") + std::to_string(int(now[i])) + "," + std::to_string(int(now[i + 1])) + "," + std::to_string(double(now[i + 2])) + "]";
        const auto written = piano(",\"worn\":[" + wear + "],\"broken\":[" + shards(p.u.broken(0)) + "]"); p.play(*written, 0.3);
        CHECK(p.u.broken(0).size() == broke, "written down it is another: %zu, not %zu", p.u.broken(0).size(), broke);
        const auto only = piano(",\"broken\":[" + shards(p.u.broken(0)) + "]"); p.play(*only, 0.3); // (and nothing worn, so that only that is another)
        const auto undone = piano(""); p.play(*undone, 0.3);
        std::printf("a piano broken, written down and undone: %zu numbers of what is broken, then %zu\n", broke, p.u.broken(0).size());
        CHECK(p.u.broken(0).empty() && p.u.worn(0).empty(), "it stays broken: %zu, %zu", p.u.broken(0).size(), p.u.worn(0).size());
    }
    if (mode != "threads") { // ---- the same to the sample, whatever the blocks: with blows, a leg that breaks and a round's end
        std::vector<float> first; double at = 9; float most = 0; int worst = 0;
        for (const int block : { 128, 37, 512, 1 }) {
            Host p; p.keep = true; p.live = false; p.play(*s, block == 1 ? 1.5 : 9, block);
            if (first.empty()) { first = p.heard; continue; }
            for (size_t i = 0; i < std::min(first.size(), p.heard.size()); ++i) if (const float d = std::fabs(first[i] - p.heard[i]); d > 1e-6f) { at = std::min(at, double(i) / 48000); if (d > most) { most = d; worst = block; } }
        }
        std::printf("in blocks of 128, 37, 512 and 1: at most %.2g apart\n", double(most)); CHECK(most == 0, "blocks of %d, from %.4f s on", worst, at);
    }
    if (mode != "threads") { // ---- the song jumps to the end of the longest round there is
        const auto far = read([] { std::string q = room(); q.replace(q.find("\"bars\":4"), 8, "\"bars\":64"); return q; }());
        Host p; p.play(*far, 0.1); p.worst = 0; p.pos = 16 * 63; p.play(*far, 0.5);
        std::printf("a jump over 63 bars: the longest block takes %.1f ms\n", p.worst * 1000);
        CHECK(p.worst < 0.05, "%.0f ms", p.worst * 1000);
        // (and it comes to the same place as all at once does)
        const auto short_ = read(room());
        Host a, b; b.live = false; for (Host* q : { &a, &b }) { q->play(*short_, 0.05); q->pos = 40; q->play(*short_, 0.7); }
        const auto where = [&](Host& q) { Report r; q.u.report(r); return std::vector<float>(&r.body[0][0], &r.body[0][0] + 15 * MOST_BODIES); };
        const auto x = where(a), y = where(b);
        int off = 0; for (size_t i = 0; i < x.size(); ++i) off += x[i] != y[i];
        std::printf("a jump in blocks and all at once: %d numbers of the bodies differ\n", off); CHECK(!off, "it comes to another place");
    }
    // ---- what the song itself throws, and from where one listens (docs/PHYSICS.md, "The same from anywhere")
    const auto where = [](Host& q) { static Report r; q.u.report(r); return std::vector<float>(&r.body[0][0], &r.body[0][0] + 15 * MOST_BODIES); };
    const auto flown = [&](Host& q) { int n = 0; const auto x = where(q); for (int i = 0; i < MOST_BODIES; ++i) n += x[size_t(i) * 15] >= 0 && x[size_t(i) * 15 + 1] == -1; return n; };
    const auto apart = [&](Host& a, Host& b) { const auto x = where(a), y = where(b); int off = 0; for (size_t i = 0; i < x.size(); ++i) off += x[i] != y[i]; return off; };
    const auto harp = [](const std::string& more) { return read(R"({"bars":)" + more + R"(,"things":[{"kind":"harp","slot":0},{"kind":"out","slot":1,"x":80}]})"); };
    if (mode != "threads") { // ---- a song that throws late in a long round, begun in front of that: nothing has gone about until then, and nobody reckons what did not happen
        const auto one = harp(R"(64,"flings":[[1000,1,0,120,60,0,-200,0,0,0,0]])");
        Host a, b; b.live = false; a.play(*one, 0.05); for (Host* q : { &a, &b }) { q->pos = 999.9; q->worst = 0; q->play(*one, 2.8); }
        std::printf("a ball thrown at the end of 64 bars, begun a moment before: the longest block takes %.1f ms\n", a.worst * 1000);
        CHECK(a.worst < 0.03, "%.0f ms", a.worst * 1000); CHECK(flown(a) == 1 && flown(b) == 1, "%d and %d fly", flown(a), flown(b)); CHECK(!apart(a, b), "%d numbers of it differ", apart(a, b));
        Host c, d; c.live = d.live = false; c.pos = 999.9; c.play(*one, 1.2); d.pos = 996; d.play(*one, 1.2 + 3.9 / 8); const auto x = where(c), y = where(d); double far = 0; for (int k = 3; k < 6; ++k) for (int i = 0; i < MOST_BODIES; ++i) far = std::max(far, double(std::fabs(x[size_t(i * 15 + k)] - y[size_t(i * 15 + k)])));
        CHECK(far < 0.7, "begun earlier it is %.2f cm elsewhere", far);
    }
    if (mode != "threads") { // ---- each once, wherever it lies between two steps, and at the very start of a round that is no whole number of samples long
        for (const double at : { 0., 0.144, 0.001, 3.9999, 17.3 }) for (const int block : { 128, 64, 1 }) {
            const auto one = harp("4,\"flings\":[[" + std::to_string(at) + ",1,0,120,60,0,-200,0,0,0,0]]");
            Host p; p.live = false; p.play(*one, at / 8 + 0.1, block); CHECK(flown(p) == 1, "at %.4f in blocks of %d there are %d", at, block, flown(p));
        }
        const auto odd = harp(R"(4,"flings":[[0,1,0,120,60,0,-200,0,0,0,0]])");
        Host p; p.live = false; p.sr = 44100 * 1.0007; for (int r = 0; r < 4; ++r) { p.play(*odd, (64 * (r + 1) + 1 - p.pos) / 8); CHECK(flown(p) == 1, "round %d has %d", r, flown(p)); }
    }
    if (mode != "threads") { // ---- one that is put in or taken out while it plays: it is as if it had always been so
        const auto none = harp("4"), one = harp(R"(4,"flings":[[4,0,0,120,60,0,-500,0,0,0,0]])"), two = harp(R"(4,"flings":[[4,0,0,120,60,0,-500,0,0,0,0],[30,1,0,120,60,0,-200,0,0,0,0]])");
        const auto plays = [&](std::initializer_list<const Spec*> l) { auto p = std::make_unique<Host>(); p->live = false; for (const Spec* q : l) p->play(*q, 1.6); return p; };
        CHECK(flown(*plays({ none.get(), one.get() })) == 1, "put in, it is not there"); CHECK(!apart(*plays({ none.get(), one.get() }), *plays({ one.get(), one.get() })), "put in, it is elsewhere");
        CHECK(flown(*plays({ one.get(), none.get() })) == 0, "taken out, it is still there");
        CHECK(!apart(*plays({ one.get(), two.get() }), *plays({ two.get(), two.get() })), "one that is still to come changes what was");
        CHECK(flown(*plays({ one.get(), one.get(), two.get() })) == 2, "one that is still to come does not come");
    }
    if (mode != "threads") { // ---- the sound: in blocks of any size, and from the middle, once what sounded before has died
        const auto one = read(R"({"bars":8,"mics":[[-20,60,45],[20,60,45]],"walk":[[[0,-20,60,45],[40,-200,200,45],[100,-20,60,45]],[]],"things":[{"kind":"harp","slot":0},{"kind":"snare","slot":2,"x":-60},{"kind":"out","slot":1,"x":80}],
            "flings":[[4.3,0,0,120,60,0,-900,0,0,0,0],[37.77,1,-60,100,60,0,-300,-100,0,0,0],[80.123,0,0,120,60,0,-900,0,0,0,0]]})");
        std::vector<float> all;
        for (const int block : { 128, 64, 1000, 1 }) {
            Host p; p.keep = true; p.live = false; p.play(*one, block == 1 ? 1.5 : 12.5, block); CHECK(p.fine && p.peak > 0.01f, "it is silent");
            if (all.empty()) { all = p.heard; continue; }
            float most = 0; for (size_t i = 0; i < std::min(all.size(), p.heard.size()); ++i) most = std::max(most, std::fabs(all[i] - p.heard[i])); CHECK(most == 0, "blocks of %d are %.2g apart", block, double(most));
        }
        for (const double from : { 48., 64. }) for (const bool live : { false, true }) {
            Host p; p.keep = true; p.live = live; if (live) p.play(*one, 0.05); p.heard.clear(); p.pos = from; p.play(*one, 12.5 - from / 8);
            const size_t skip = size_t(from / 8 * 48000), late = size_t(9.9 * 48000); float most = 0, loud = 0;
            for (size_t i = late; i < skip + p.heard.size() && i < all.size(); ++i) { most = std::max(most, std::fabs(all[i] - p.heard[i - skip])); loud = std::max(loud, std::fabs(all[i])); }
            std::printf("begun at bar %.0f%s: the brick at bar 6 is %.0f dB under itself another one\n", from / 16 + 1, live ? ", while it plays" : "", 20 * std::log10(double(most / loud) + 1e-9)); CHECK(most < 0.002f * loud, "%.2g of %.2g", double(most), double(loud));
        }
    }
    if (mode != "threads") { // ---- a song from a stranger: numbers that are far too large, more pieces than there can be, lists without an end
        std::string points; for (int i = 0; i < 60000; ++i) points += (i ? "," : "") + std::to_string(i % 7) + "," + std::to_string(i % 100);
        std::string many; for (int i = 0; i < 300; ++i) many += std::string(i ? "," : "") + "[2,7,0,0,0,0,0,0,0,0,1]";
        const auto bad = read(R"({"bars":4,"mics":[[1e300,-1e300,1e30],[0,0,-1e9]],"walk":[[[1e300,1,1,1],[-1e300,1e200,1,1]],[[0,1e30,1e30,1e30],[1e-9,0,0,0]]],"pour":[1e30,-1e30],"flings":[[1e300,0,1e300,0,0,1e300,0,0,0,0,0],[0,-7,0,0,1e30,0,0,-1e30,1e30,0,0]],)"
            R"("gestures":[[0,"LID",[)" + points + "]],[0,\"LID\",[" + points + "]],[0,\"LID\",[" + points + R"(]]],"things":[{"kind":"piano","slot":0,"turn":1e30,"worn":[[1,1e30,1e30],[3,-1e30,-1e30]],"broken":[)" + many + R"(]},{"kind":"harp","slot":1,"x":1e30}]})");
        Host p; p.play(*bad, 1); p.pos = 40; p.play(*bad, 0.5); CHECK(p.fine, "not a number");
        Host q; q.play(*read(R"({"things":[{"kind":"piano","slot":0,"broken":[)" + many + "]}]}"), 0.2); CHECK(q.u.broken(0).empty(), "of a thing with too many pieces some are there: %zu", q.u.broken(0).size());
    }
    if (mode == "threads") { // ---- somebody looks while it plays, throws, and puts more things there
        const auto more = read([] { std::string q = room(); q.insert(q.size() - 2, "," + thing("harp", 9, 120, 160, 0) + "," + thing("gong", 10, -260, 60, 0)); return q; }());
        { Host q; q.u.provision(*s, 48000); std::thread put([&] { for (int i = 0; i < 6; ++i) { q.u.provision(i % 2 ? *s : *more, 48000); for (int k = 0; k < 3; ++k) { const uint32_t n = q.u.toss(k, { { float(k * 40), 200, 60 }, {} }, { 0, -200, 0 }, {}, k - 1); q.u.lain(n); std::this_thread::sleep_for(std::chrono::milliseconds(3)); } } }); for (int i = 0; i < 4; ++i) { q.play(*s, 0.3); q.play(*more, 0.3); } put.join(); }
        Host p; p.u.provision(*s, 48000); std::atomic<bool> done { false };
        std::thread look([&] { while (!done) { for (int i = 0; i < 8; ++i) { p.u.broken(i); p.u.worn(i); } p.u.lain(1); p.u.toss(1, { { 0, 150, 100 }, {} }, {}, {}, -1); std::this_thread::sleep_for(std::chrono::microseconds(300)); } });
        p.play(*s, 4); done = true; look.join(); std::printf("looked at while it plays\n");
    }
    return wrong ? 1 : 0;
}
