// A row of inserts as long as anybody likes (InsertPlace.h), on a track, a GROUP, a pad and the master: each effect is
// heard wherever it stands, keeps its tail when it is moved or another is taken off, is moved by its own LFO and lane past
// the third, and gives its memory back; and nothing is allocated or freed as the song plays.
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/Heap.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <new>
#include <string>
#include <vector>
#ifdef __APPLE__
#include <execinfo.h>
#include <malloc/malloc.h>
static size_t allInUse() { malloc_statistics_t s; malloc_zone_statistics(nullptr, &s); return s.size_in_use; }
#else
#include <malloc.h>
static size_t allInUse() { return mallinfo2().uordblks; }
#endif

namespace { thread_local bool sounding = false; int touched = 0; } // (in process(): anything made or freed there is counted)
void* operator new(size_t n) { if (sounding && ++touched < 6 && std::getenv("WHERE")) { sounding = false; void* a[14]; backtrace_symbols_fd(a, backtrace(a, 14), 2); fprintf(stderr, "\n"); sounding = true; } if (void* p = std::malloc(n ? n : 1)) return p; std::abort(); }
void operator delete(void* p) noexcept { if (sounding && p) ++touched; std::free(p); }
void operator delete(void* p, size_t) noexcept { operator delete(p); }

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& what) { if (!ok) ++failures; if (!ok || std::getenv("ALL")) printf("%s %s\n", ok ? "ok" : "FAIL", what.c_str()); }

enum Where { TRACK, GROUP, PAD, MASTER };
const char* const NAME[] = { "a track", "a GROUP", "a pad", "the master" };
std::string fx(const char* type, int on, const std::string& p = "[60,40,70,50]", int mix = 100) {
    return std::string(R"({"type":")") + type + R"(","on":)" + std::to_string(on) + R"(,"mix":)" + std::to_string(mix) + R"(,"p":)" + p + "}";
}
using Fx = std::vector<std::string>;
std::string joined(const Fx& f) { std::string s; for (const auto& x : f) s += (s.empty() ? "" : ",") + x; return "[" + s + "]"; }
// one note at the start of two bars, so that what is heard after it is a tail; extra: more of the track (a lane)
std::string song(Where at, const Fx& row, const std::string& lanes = "", const std::string& mod = "") {
    const std::string patch = R"({"ops":[{"type":"OSC","wave":"SAW","level":100,"env":{"a":0,"d":80,"s":0,"r":20}}],"lfo":[{"shape":0,"rate":60}],"mod":[)" + mod + "]";
    std::string s = R"({"v":5,"name":"ROWS","bpm":120,"seed":7,"tracks":[{"name":"ONE","mode":)" + std::string(at == PAD ? "3" : "1") + R"(,"out":)" + (at == GROUP ? "1" : "0") + R"(,"patch":)" + patch + "}";
    if (at == PAD) s += R"(,"kit":[)" + patch + R"(,"note":48,"strip":{"level":100,"inserts":)" + joined(row) + "}}]";
    s += R"(,"patterns":[{"len":32,"lanes":[)" + lanes + R"(],"notes":[{"s":0,"n":)" + std::string(at == PAD ? "0" : "48") + R"(,"v":110,"l":2}]}])";
    if (at == TRACK) s += R"(,"inserts":)" + joined(row);
    s += "}]";
    if (at == GROUP) s += R"(,"buses":[{"name":"BUS","level":80,"inserts":)" + joined(row) + "}]";
    if (at == MASTER) s += R"(,"mix":{"inserts":)" + joined(row) + "}";
    return s + "}";
}
std::vector<float> play(Studio& s, int blocks) {
    std::vector<float> out;
    float l[128], r[128];
    for (int i = 0; i < blocks; ++i) {
        sounding = true;
        s.engine().process(l, r, nullptr, 128, nullptr, 0);
        sounding = false;
        out.insert(out.end(), l, l + 128);
        out.insert(out.end(), r, r + 128);
        if (i % 12 == 0) s.idle();
    }
    return out;
}
double loud(const std::vector<float>& x) { double e = 0; for (float v : x) e += double(v) * v; return e; }
double apart(const std::vector<float>& a, const std::vector<float>& b) { double m = a.size() == b.size() ? 0 : 1e9; for (size_t i = 0; i < std::min(a.size(), b.size()); ++i) m = std::max(m, double(std::fabs(a[i] - b[i]))); return m; }
std::unique_ptr<Studio> playing(const std::string& text) {
    auto s = std::make_unique<Studio>();
    s->prepare(48000, 128);
    check(s->setSong(text), "the song is taken");
    s->command({ Command::Play });
    return s;
}
std::vector<float> heard(const std::string& text, int blocks = 200) { auto s = playing(text); return play(*s, blocks); }
Fx off(int n) { return Fx(size_t(n), fx("FUZZLAB", 0)); }
} // namespace

int main() {
    const std::string echo = fx("VERBLAB", 1, "[80,20,40,90]", 50), drive = fx("FUZZLAB", 1), crush = fx("FILTERLAB", 1);
    for (Where at : { TRACK, GROUP, PAD, MASTER }) {
        const std::string on = std::string(" on ") + NAME[at];
        const auto dry = heard(song(at, {})), one = heard(song(at, { drive }));
        check(loud(dry) > 1e-3 && apart(dry, one) > 1e-3, "an effect is heard" + on);
        for (int n : { 1, 3, 12, 40 }) { // the last of n is the one that works, and sounds as it does alone
            Fx row = off(n - 1);
            row.push_back(drive);
            check(apart(heard(song(at, row)), one) == 0, "effect " + std::to_string(n) + on + " sounds as the only one does");
            auto s = playing(song(at, Fx(size_t(n), drive)));
            const auto all = play(*s, 200);
            check(loud(all) > 1e-3 && std::all_of(all.begin(), all.end(), [](float v) { return std::isfinite(v); }) && s->leftOut().empty(), std::to_string(n) + " effects working" + on);
            // saved and opened again: the same to the last sample
            check(apart(heard(s->songJson(false)), all) == 0, std::to_string(n) + " effects saved and opened" + on);
        }
        { // a tail goes on when its effect is moved, when others are put before it, and when one before it is taken off
            const auto swapped = [&](const Fx& from, const Fx& to, bool rerouted = false) {
                auto a = playing(song(at, from)), b = playing(song(at, from));
                play(*a, 100); play(*b, 100);
                // This is an edit of the playing song. Opening a song resets its tails.
                check(b->setSong(song(at, to), false, false), "the song with its row changed");
                if (rerouted) {
                    // A bypassed Lab still has a grid input. A different predecessor
                    // crossfades that input, so check continuity and then the settled tail.
                    // Include the downstream filters settling after the 256-frame fade.
                    const double before = loud(play(*a, 16)), after = loud(play(*b, 16));
                    check(before > 1e-4 && after > before * .5 && after < before * 2, "tail during grid overlap" + on);
                }
                const auto x = play(*a, 150), y = play(*b, 150);
                return loud(x) > 1e-4 ? apart(x, y) : 1e9;
            };
            for (bool bypass : {false, true}) {
                const auto gap = fx(bypass ? "FUZZLAB" : "OFF", 0);
                Fx last(6, gap), first(6, gap), with(12, gap), few(1, gap);
                last.push_back(echo); first.insert(first.begin(), echo); with.push_back(echo); few.push_back(echo);
                // Empty slots preserve samples exactly. A live route change
                // leaves only float rounding after the overlap.
                const double tolerance = bypass ? 1e-7 : 0;
                check(swapped(last, first, bypass) <= tolerance, "a hall moved from the seventh place to the first goes on" + on);
                check(swapped(last, with, bypass) <= tolerance, "and with six more before it" + on);
                check(swapped(last, few, bypass) <= tolerance, "and with five fewer" + on);
            }
            check(swapped({ echo, crush }, { crush, echo }) < 1, "two that work change places" + on);
        }
    }
    { // two that differ, their places changed: each keeps its own tail
        const std::string other = fx("DELAYLAB", 1, "[80,20,40,90]", 50);
        auto a = playing(song(TRACK, { echo, other })), b = playing(song(TRACK, { echo, other }));
        play(*a, 100); play(*b, 100);
        check(b->setSong(song(TRACK, { other, echo }), false, false), "swap both live inserts");
        const auto x = play(*a, 60), y = play(*b, 60);
        check(loud(y) > loud(x) * 0.2, "two that ring and change places both go on");
    }
    { // destinations past the third: a lane and an LFO move the seventh effect as they would the first
        const auto lane = [](int n) { return R"({"dst":"INSERT )" + std::to_string(n) + R"( P1","vals":[10,120,10,120,60,90,0,127],"play":"LOOP","on":1})"; };
        const auto lfo = [](int n) { return R"({"src":2,"amt":80,"dst":"INSERT )" + std::to_string(n) + R"( P1"})"; };
        Fx row = off(6);
        row.push_back(drive);
        const auto still = heard(song(TRACK, { drive }));
        const auto l1 = heard(song(TRACK, { drive }, lane(1))), l7 = heard(song(TRACK, row, lane(7)));
        check(apart(l1, still) > 1e-3 && apart(l1, l7) == 0, "a lane on INSERT 7 P1 moves it as one on INSERT 1 P1 moves the first");
        const auto m1 = heard(song(TRACK, { drive }, "", lfo(1))), m7 = heard(song(TRACK, row, "", lfo(7)));
        check(apart(m1, still) > 1e-3 && apart(m1, m7) == 0, "an LFO on INSERT 7 P1 moves it as one on INSERT 1 P1 does (" + std::to_string(apart(m1, still)) + ", " + std::to_string(apart(m1, m7)) + ")");
        check(apart(heard(song(TRACK, { drive }, lane(9))), still) == 0, "a lane on an insert the track has not got moves nothing");
        check(destIndex("INSERT 40 P3") == insertDest(39, 2) && destIndex("INSERT 2 MIX") == insertDest(1, DI_MIX) && destIndex("INSERT 3 KEY HP") == insertDest(2, DI_KEYHP)
              && destIndex("INSERT 1 P17") == insertDest(0, 16) && destIndex("INSERT 0 P1") < 0 && destIndex("INSERT 4 P101") == insertDest(3, 100) && destIndex("INSERT 4 P229") == insertDest(3, 228) && destIndex("INSERT 4 P230") < 0 && destIndex("INSERT 4 P") < 0, "their names");
        for (int d : { insertDest(0, 0), insertDest(2, 99), insertDest(1, DI_KEYHP) }) check(destAt(d).id == dests()[size_t(d)].id, "the table's own");
        check(destAt(insertDest(12, DI_KEYHP)).hi == 127 && destSlot(insertDest(12, 5)) == 12 && destSlot(insertDest(2, 5)) == -1, "and those past it");
    }
    { // given back: forty halls on and off again, many times over
        auto s = playing(song(TRACK, { drive }));
        play(*s, 60); s->idle();
        size_t first = 0, most = 0;
        for (int i = 0; i < 12; ++i) {
            s->setSong(song(TRACK, Fx(40, echo)));
            play(*s, 40);
            most = std::max(most, allInUse());
            s->setSong(song(TRACK, { drive }));
            play(*s, 200); s->idle();
            if (i == 2) first = allInUse();
        }
        const size_t now = allInUse();
        check(most > now + (1 << 20) && now < first + (64 << 10), "forty halls given back: " + std::to_string(most >> 10) + " KB with them, " + std::to_string(first >> 10) + " and later " + std::to_string(now >> 10) + " without");
    }
    { // no room for all of them: those that fit are heard, the rest are named, and the song plays on
        auto s = playing(song(TRACK, { drive }));
        play(*s, 60);
        heap::pretend(4 * heap::MB);
        check(s->setSong(song(TRACK, Fx(40, fx("VERBLAB", 1, "[50,50,50,50]", 5)))), "forty VERBLABs asked for");
        const auto left = s->leftOut();
        check(!left.empty() && left[0].kind == "effect" && say(left[0]) == "There is no memory left for the VERBLAB on ONE. The song plays without it.", "some have no room, and it says so: " + (left.empty() ? "nothing" : say(left[0])));
        check(loud(play(*s, 1600)) > 1e-3, "and it plays on");
        heap::pretend(0);
    }
    check(touched == 0, "nothing is made or freed as it plays: " + std::to_string(touched));
    printf(failures ? "%d failed\n" : "ok: rows of 1, 3, 12 and 40 on a track, a GROUP, a pad and the master\n", failures);
    return failures ? 1 : 0;
}
