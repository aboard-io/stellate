// The memory a thing is reckoned to take (Reckon.h) against what it takes when it is made: never less, and not so much more
// that a song goes without what there was room for. Then what is refused (Heap.h), in words, with the song playing on.
#include "../src/stellate88/Instrument.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Micro.h"
#include "../src/stellate88/Tabletop.h"
#include "../src/stellate88/table/Kinds.h"
#include <cstdio>
#include <cstdlib>
#include <new>
#ifdef __APPLE__
#include <malloc/malloc.h>
static size_t sizeOf(void* p) { return malloc_size(p); }
static size_t allInUse() { malloc_statistics_t s; malloc_zone_statistics(nullptr, &s); return s.size_in_use; } // (with what C code asks for: PocketFFT's tables)
#else
#include <malloc.h>
static size_t sizeOf(void* p) { return malloc_usable_size(p); }
#if defined(__GLIBC_PREREQ)
#if __GLIBC_PREREQ(2, 33)
#define S88_MALLINFO2
#endif
#endif
#ifdef S88_MALLINFO2
static size_t allInUse() { return mallinfo2().uordblks; }
#else
static size_t allInUse() { return 0; } // (a C library that does not say: what goes through new is counted all the same)
#endif
#endif

namespace { size_t live, big, peak; bool on; void* got(void* p, size_t n) { if (on) { live += sizeOf(p); big = std::max(big, n); peak = std::max(peak, live); } return p; } }
void* operator new(size_t n) { return got(std::malloc(n), n); }
void operator delete(void* p) noexcept { if (p && on) live -= std::min(live, sizeOf(p)); std::free(p); }
void operator delete(void* p, size_t) noexcept { operator delete(p); }
void* operator new(size_t n, std::align_val_t a) { return got(std::aligned_alloc(size_t(a), (n + size_t(a) - 1) / size_t(a) * size_t(a)), n); }
void operator delete(void* p, std::align_val_t) noexcept { operator delete(p); }
void operator delete(void* p, size_t, std::align_val_t) noexcept { operator delete(p); }

using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const std::string& what) { if (!ok) ++failures; if (!ok || std::getenv("ALL")) printf("%s %s\n", ok ? "ok" : "FAIL", what.c_str()); }

// slack: how far over it may be, and still be a fair guess
template <class Make> void weigh(const std::string& name, const Need& n, double slack, Make make, bool checkPeak = false) {
    const size_t was = allInUse();
    live = big = peak = 0; on = true;
    { auto x = make(); on = false; live = std::max(live, allInUse() - std::min(was, allInUse())); }
    char b[200];
    std::snprintf(b, sizeof b, "%s: reckoned %.0f KB (blocks of %.0f), took %.0f (peak %.0f, blocks of %.0f)", name.c_str(), n.most() / 1024., n.piece / 1024., live / 1024., peak / 1024., big / 1024.);
    check(n.most() >= (checkPeak ? std::max(live, peak) : live) && n.piece + 1024 >= std::min(big, n.most()), b);
    check(double(n.most()) <= double(std::max(peak, live)) * slack + 140 * 1024, std::string("not too much, ") + b);
}

std::string song(int labs, int notes = 1) {
    std::string s = R"({"v":5,"name":"ROOM","bpm":120,"tracks":[)";
    for (int t = 0; t < 8; ++t) {
        s += std::string(t ? "," : "") + R"({"name":"PART )" + std::to_string(t + 1) + R"(","mode":1,"patch":{"ops":[{"type":"OSC"}]},"patterns":[{"len":16,"notes":[)";
        for (int i = 0; i < notes; ++i) s += std::string(i ? "," : "") + R"({"s":)" + std::to_string(i % 16) + R"(,"n":60,"v":100,"l":4})";
        s += R"(]}],"inserts":[)" + std::string(t < labs ? R"({"type":"BEATLAB","on":1,"mix":50})" : "") + "]}";
    }
    return s + "]}";
}
double loud(Studio& s) {
    static float l[128], r[128];
    double sum = 0;
    for (int i = 0; i < 400; ++i) { s.engine().process(l, r, nullptr, 128, nullptr, 0); for (float x : l) sum += double(x) * x; if (i % 12 == 0) s.idle(); }
    return sum;
}
} // namespace

int main() {
    static Song S;
    S.bpm = 60;
    // the Room: each kind of thing alone, and as many players as a large song has (table/Kinds.h)
    for (double sr : { 48000.0, 96000.0 }) {
        const auto weighed = [&](const std::string& name, const char* kind, int many) {
            std::string t = R"({"things":[)";
            for (int i = 0; i < many; ++i) t += std::string(i ? "," : "") + R"({"slot":)" + std::to_string(i) + R"(,"kind":")" + kind + R"(","x":)" + std::to_string(i * 90) + R"(,"y":0,"turn":0,"set":{}})";
            const auto spec = tabletop::read(t + "]}");
            Need n = tabletop::roomNeed(*spec, sr);
            if (tabletop::goes(*spec)) n += tabletop::bodiesNeed();
            weigh("the Room with " + name, n, 1.6, [&] { auto u = std::make_unique<tabletop::Unit>(); u->provision(*spec, sr); return u; }, true);
        };
        for (const auto& k : tabletop::KIND) weighed(k.id, k.id, 1);
        weighed("nothing", "none", 0);
        weighed("32 loudspeakers", "speaker", 32);
        weighed("8 NET players", "overdriven-guitar", 8);
        weighed("8 BUILT players", "closed-hat", 8);
    }
    for (double sr : { 48000.0, 96000.0 }) {
        for (int mode = 0; mode < CONV_SAMPLE; ++mode) {
            InsertSlot s;
            s.type = INS_VERBLAB;
            s.p[4] = 1000.f / 11; // convolver
            s.p[53] = mode * 20.f;
            weigh("Verblab impulse " + std::to_string(mode) + " at " + std::to_string(int(sr)), insertNeed(s, S, sr), 1.6, [&] {
                auto i = std::make_unique<InsertProc>();
                i->prepare(sr, true, true, true);
                i->provisionPack(s.type); i->provisionMicro(s, S); i->provisionSteps(s);
                return i;
            }, true);
        }
        for (int t = 1; t < INS_COUNT; ++t) for (int mode = 0; mode < 1; ++mode) {
            if (t == INS_USER) continue;
            InsertSlot s;
            s.type = t; s.mode = mode;
            for (float& p : s.p) p = 100;
            weigh(std::string(INSERT_NAMES[t]) + " " + std::to_string(mode) + " at " + std::to_string(int(sr)), insertNeed(s, S, sr), 1.6, [&] {
                auto i = std::make_unique<InsertProc>();
                i->prepare(sr, true, true, true);
                i->provisionRing(t); i->provisionPack(t); i->provisionMicro(s, S); i->provisionSteps(s); i->provisionTest(t);
                return i;
            });
        }
    }
    for (int notes : { 1, 400, 4000 }) { // a song: its document, and what the engine reads of it
        const std::string text = song(0, notes);
        const SongNeed n = songNeed(text);
        weigh("the document of " + std::to_string(text.size() / 1024) + " KB", { n.doc, n.doc }, 4, [&] { return std::make_unique<Json>(Json::parse(text)); });
        const Json j = Json::parse(text);
        weigh("its song", { n.song, n.song }, 4, [&] { return std::make_unique<Song>(songFromJson(j)); });
        weigh("its song, from the document", { songNeed(j).song, songNeed(j).song }, 4, [&] { return std::make_unique<Song>(songFromJson(j)); });
    }

    // ---- refused, and playing on
    auto s = std::make_unique<Studio>();
    s->prepare(48000, 128);
    check(s->setSong(song(2)) && s->leftOut().empty(), "with room for all of it, nothing is left out");
    s->command({ Command::Play });
    check(loud(*s) > 0, "it plays");
    heap::pretend(3 * heap::MB); // (a BEATLAB is more)
    check(s->setSong(song(3)), "a song with one BEATLAB more is taken");
    const auto left = s->leftOut();
    check(left.size() == 1 && left[0].kind == "effect" && left[0].what == "BEATLAB" && left[0].where == "PART 3", "the third is left out, and those that are there stay");
    check(!left.empty() && say(left[0]) == "There is no memory left for the BEATLAB on PART 3. The song plays without it.", "and it says so");
    check(s->statusJson(false).find("\"left\":[{") != std::string::npos, "the page is told");
    check(loud(*s) > 0, "the song plays on");
    check(!s->setSong(song(0, 60000)), "a song far too large is refused");
    check(s->songJson(false).find("BEATLAB") != std::string::npos && loud(*s) > 0, "and the one before it plays on");
    check(!s->leftOut().empty() && s->leftOut()[0].kind == "song", "and it says that too");
    // ---- the memory made larger for the song, once the one before is gone
    heap::pretend(3 * heap::MB, 32 * heap::MB);
    check(s->setSong(song(2)), "the song before");
    loud(*s); loud(*s);
    const size_t had = heap::grown();
    check(s->setSong(song(3)) && s->leftOut().empty(), "one BEATLAB more, and nothing is said to be missing");
    loud(*s); loud(*s);
    check(had == 0 && heap::grown() == 16 * heap::MB && s->leftOut().empty() && s->statusJson(false).find("\"grown\":16") != std::string::npos, "it is there, in 16 MB, and the page is told");
    check(!s->setSong(song(0, 60000)) && heap::grown() == 16 * heap::MB, "a song too large for the top takes nothing");
    heap::pretend(0);
    loud(*s); // (idle asks again)
    for (const auto& l : s->leftOut()) check(l.kind != "effect", "what was left out is there once there is room: " + say(l));
    { // The room travels with its song, including a pad or a later program.
        auto engine = std::make_unique<Engine>();
        auto publish = [&](int source, unsigned performance) {
            auto next = std::make_unique<Snapshot>();
            next->performance = performance;
            next->song = songFromJson(Json::parse(R"({"v":5,"bpm":120,"tracks":[{"mode":0,"patterns":[{"len":16}]}]})"));
            Track& tr = next->song.tracks[0];
            if (source == 1) { tr.mode = MODE_DRUMS; tr.kit.resize(8); }
            if (source == 2) tr.sounds.resize(1);
            if (source) {
                Op& op = (source == 1 ? tr.kit[0] : tr.sounds[0].patch).ops[0];
                op.type = OP_PHYS;
                op.wave = kind::PHYS_PIPES;
            }
            Snapshot* view = next.get();
            engine->setSnapshot(std::move(next));
            return view;
        };
        auto* pads = publish(1, 1);
        engine->prepare(48000, 128);
        auto* space = pads->organRooms[0].get();
        check(space && space->air.size() == 12000 && space->input.size() == 128, "pipe pad before prepare");
        float l[512], r[512];
        engine->process(l, r, nullptr, 128);
        auto* edit = publish(2, 1);
        check(space && edit->organRooms[0].get() == space, "alternate sound keeps the room");
        engine->prepare(96000, 512);
        check(space && space->air.size() == 24000 && space->input.size() == 512, "rate and block change before adoption");
        engine->process(l, r, nullptr, 512);
        if (space) space->air[0] = 1;
        auto* fresh = publish(2, 2);
        engine->process(l, r, nullptr, 512);
        check(fresh->organRooms[0] && fresh->organRooms[0]->air[0] == 0, "opening clears the pipe return");
        std::weak_ptr<OrganConsole::Room> old = fresh->organRooms[0];
        check(!publish(0, 3)->organRooms[0], "no pipes, no room");
        engine->process(l, r, nullptr, 512);
        engine->collectGarbage();
        check(old.expired(), "the last pipe room retires with its song");
    }
    printf(failures ? "%d failed\n" : "ok: reckoned, refused and played on\n", failures);
    return failures ? 1 : 0;
}
