// A song replaced while it plays (Studio::replaceSong, COMPOSE's MIX IN and its UNDO: docs/STELLATE88.md 34).
// Checks: playing the song, the new one takes over on the next bar's first sample (the block is cut there), the
// arrangement's place kept: the old song's notes up to the edge, the new song's from it, its notes where its own bar
// puts them, with no gap and no restart; a shorter song past its end plays from its top (no rush of catch-up notes);
// stopped, the song is in at once; a newer song while one waits takes its place and still waits for the bar; the same
// on every render.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Dests.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <tuple>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
constexpr double SR = 48000;
constexpr int BLOCK = 333; // (not a divisor of a bar: the bar falls inside a block)

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    std::vector<NoteLogEntry> log;
    Rig() { studio.prepare(SR, BLOCK); log.reserve(1 << 16); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
    void runBars(double bars) { run(int(std::ceil(bars * 2 * SR / BLOCK))); } // (120 BPM: a bar is 2 s)
};

std::string pad(const char* name, int model) {
    return std::string("{\"name\":\"") + name + "\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"choke\":0,\"ops\":[{\"type\":\"DRUM\",\"wave\":" +
           std::to_string(model) + ",\"level\":100,\"env\":{\"a\":0,\"d\":200,\"s\":0,\"r\":200}}]}";
}
const std::string kit = "[" + pad("KICK", DR_CLUB_KICK) + "," + pad("SNARE", DR_CLUB_SNARE) + "," + pad("CLAP", DR_CLAP) + "," + pad("CLOSED", DR_CLOSEDHAT) + "," +
                        pad("OPEN", DR_OPENHAT) + "," + pad("TOM", DR_TOM) + "," + pad("RIM", DR_RIM) + "," + pad("RIDE", DR_CYMBAL) + "]";
// a song of one DRUMS track: `bars` bars in two sections, each section's pattern a pad on the quarters (the first
// section padA, the second padB), so a note says which song and which section played it
std::string song(int padA, int padB, int bars) {
    auto pat = [](int p) {
        std::string n;
        for (int s : { 0, 4, 8, 12 }) n += (n.empty() ? "" : ",") + std::string("{\"s\":") + std::to_string(s) + ",\"n\":" + std::to_string(p) + ",\"l\":1,\"v\":100}";
        return "{\"name\":\"P\",\"len\":16,\"notes\":[" + n + "]}";
    };
    const int a = bars / 2, b = bars - a;
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"DR\",\"mode\":3,\"level\":100,\"pan\":0,\"human\":0,\"kit\":" +
           kit + ",\"patterns\":[" + pat(padA) + "," + pat(padB) + "]}],\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"B\",\"pats\":[1]}]," +
           "\"sections\":[{\"scene\":\"s1\",\"bars\":" + std::to_string(a) + "},{\"scene\":\"s2\",\"bars\":" + std::to_string(b) + "}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); return j; }

using Hit = std::tuple<long, int>; // (sixteenth, pad)
std::vector<Hit> hits(const Rig& rig) {
    std::vector<Hit> out;
    for (const auto& n : rig.log) if (n.pos16 >= 0) out.push_back({ std::lround(n.pos16), n.n - 36 >= 0 && n.n - 36 < 8 ? n.n - 36 : n.n });
    return out;
}
std::string show(const std::vector<Hit>& h, long from, long to) {
    std::string s;
    for (const auto& [p, n] : h) if (p >= from && p < to) s += std::to_string(p) + ":" + std::to_string(n) + " ";
    return s;
}

// play `a` (SONG), at `at` bars replace it with `b`, play on to `until` bars
std::vector<Hit> scenario(const std::string& a, const std::string& b, double at, double until, Rig* keep = nullptr) {
    Rig local, &rig = keep ? *keep : local;
    rig.studio.setSong(a);
    rig.studio.setTransport(1, 0, 0, 100);
    rig.run(2);
    rig.e().noteLog = &rig.log;
    rig.studio.command({ Command::Play });
    rig.runBars(at);
    rig.studio.replaceSong(parsed(b));
    rig.runBars(until - at);
    rig.e().noteLog = nullptr;
    return hits(rig);
}
} // namespace

int main() {
    // the pads: what a drum note's number is in the log (a kit's pad p plays note p, or 36 + p: either way, told apart)
    const std::string A = song(0, 1, 8), B = song(2, 3, 8), C = song(4, 5, 2);

    // ---- 1. playing: B takes over at the bar after 2.5 bars (bar 3, sixteenth 48), in its own bar 3 (its first section)
    {
        const auto h = scenario(A, B, 2.5, 5.2);
        long lastOld = -1, firstNew = 1 << 30;
        bool order = true;
        int nNew = 0;
        auto isOld = [](int n) { return n % 36 == 0 || n % 36 == 1; };
        for (const auto& [p, n] : h) {
            if (isOld(n)) lastOld = std::max(lastOld, p);
            else { firstNew = std::min(firstNew, p); ++nNew; }
            if (isOld(n) && p >= 48) order = false;
            if (!isOld(n) && p < 48) order = false;
        }
        check(order, "the old song's notes before the bar, the new song's from it: " + show(h, 40, 56));
        check(lastOld == 44, "the old song plays to the bar's last beat (44): " + std::to_string(lastOld));
        check(firstNew == 48, "the new song from the bar's first sixteenth (48), no gap: " + std::to_string(firstNew));
        // its bar 3 is its first section (pad 2), bar 4 its second (pad 3): the arrangement's place kept
        bool place = true;
        for (const auto& [p, n] : h) if (p >= 48 && p < 64 && n % 36 != 2) place = false; else if (p >= 64 && p < 80 && n % 36 != 3) place = false;
        check(place, "the arrangement's place kept: bar 4 the new song's first section, bar 5 its second: " + show(h, 48, 80));
        int beats = 0;
        for (const auto& [p, n] : h) if (p >= 48 && p < 80) ++beats;
        check(beats == 8, "every beat once over the next two bars (8): " + std::to_string(beats));
        const auto again = scenario(A, B, 2.5, 5.2);
        check(again == h, "the same on every render");
    }
    // ---- 2. a shorter song (2 bars) at bar 6: from its top, then it loops on; no catch-up rush
    {
        const auto h = scenario(A, C, 5.5, 9.2);
        std::vector<long> at;
        bool pads = true;
        for (const auto& [p, n] : h) if (p >= 96) { at.push_back(p); const int q = n % 36; if ((p < 112 && q != 4) || (p >= 112 && p < 128 && q != 5) || (p >= 128 && p < 144 && q != 4)) pads = false; }
        bool even = !at.empty() && at.front() == 96;
        for (size_t i = 1; i < at.size(); ++i) even = even && at[i] - at[i - 1] == 4;
        check(even, "past the shorter song's end: from its top at the bar, a beat every quarter (no rush): " + show(h, 92, 150));
        check(pads, "its first section, its second, its first again (it loops): " + show(h, 96, 150));
    }
    // ---- 3. stopped: in at once (the next play is the new song's)
    {
        Rig rig;
        rig.studio.setSong(A);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(2);
        rig.studio.replaceSong(parsed(B));
        rig.run(1);
        rig.e().noteLog = &rig.log;
        rig.studio.command({ Command::Play });
        rig.runBars(0.5);
        const auto h = hits(rig);
        check(!h.empty() && std::get<0>(h.front()) == 0 && std::get<1>(h.front()) % 36 == 2, "stopped: the new song in at once, from the top: " + show(h, 0, 16));
    }
    // ---- 4. a newer song while one waits: it waits in its place, for the same bar
    {
        Rig rig;
        rig.studio.setSong(A);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(2);
        rig.e().noteLog = &rig.log;
        rig.studio.command({ Command::Play });
        rig.runBars(1.25);
        rig.studio.replaceSong(parsed(B));
        rig.runBars(0.25);
        rig.studio.setSong(C); // (an edit sent as a whole song while B waits)
        rig.runBars(1.5);
        const auto h = hits(rig);
        bool ok = true;
        for (const auto& [p, n] : h) { const int q = n % 36; if ((p < 32 && q != 0) || (p >= 32 && p < 48 && q != 4)) ok = false; }
        check(ok, "a newer song while one waits: in at the same bar (32), not at once: " + show(h, 24, 48));
    }
    // ---- 5. the same song replaced: nothing heard changes (the notes as if nothing were sent)
    {
        Rig rig;
        rig.studio.setSong(A);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(2);
        rig.e().noteLog = &rig.log;
        rig.studio.command({ Command::Play });
        rig.runBars(3.5);
        const auto plain = hits(rig);
        const auto h = scenario(A, A, 1.7, 3.5);
        bool same = true;
        for (const auto& x : plain) if (std::get<0>(x) < 52 && std::find(h.begin(), h.end(), x) == h.end()) same = false;
        for (const auto& x : h) if (std::get<0>(x) < 52 && std::find(plain.begin(), plain.end(), x) == plain.end()) same = false;
        check(same, "the same song replaced: the notes as if nothing were sent: " + show(h, 24, 44));
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
