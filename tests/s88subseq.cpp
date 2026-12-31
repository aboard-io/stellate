// SUBs, nested sequences (docs/STELLATE88.md section 19): a rectangle of a pattern whose notes change as the pattern
// loops, through a chain of variants each played rep loops. Checks: two SUBs with chains of different lengths play the
// right variant on every loop, live (looping the scene, and in the song, where a section restarts the chain) and in the
// render (renderPattern, the same code the screen's preview and SMART MIX use); a SUB of one variant, and an empty list
// of SUBs, play sample for sample as the song without them; SMART MIX weighs a variant by its share of the loops.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include "../src/stellate88/SmartMix.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <set>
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
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %.200s\n", s.c_str()); return j; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
};

const std::string saw = "{\"name\":\"P\",\"algo\":11,\"filter\":1,\"cut\":90,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]}";
std::string song(const std::string& pattern, const std::string& sections, const std::string& scenes = "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"B\",\"pats\":[0]}]") {
    return "{\"v\":5,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"pan\":0,\"human\":0,\"follow\":\"OFF\",\"patch\":" + saw +
           ",\"patterns\":[" + pattern + "]}],\"scenes\":" + scenes + ",\"sections\":" + sections + ",\"buses\":[]}";
}
// the pattern: 16 steps; 60 on step 0 and 62 on step 4 (outside both rectangles)
//   SUB 1: steps 8..11, notes 70..80; shown variant A (the pattern's 72 on 8 and 75 on 10), rep 1; B (73 on 9), rep 2
//   SUB 2: steps 12..15, notes 40..50; A (40 on 12), rep 1; shown B (the pattern's 45 on 13), rep 1; C (45 on 14), rep 2
const std::string own = "{\"s\":0,\"n\":60,\"l\":1,\"v\":100},{\"s\":4,\"n\":62,\"l\":1,\"v\":90},{\"s\":8,\"n\":72,\"l\":1,\"v\":100},{\"s\":10,\"n\":75,\"l\":1,\"v\":80},{\"s\":13,\"n\":45,\"l\":2,\"v\":110}";
const std::string subs = ",\"subs\":["
    "{\"s\":8,\"len\":4,\"lo\":70,\"hi\":80,\"sel\":0,\"vars\":[{\"rep\":1,\"notes\":[]},{\"rep\":2,\"notes\":[{\"s\":1,\"n\":3,\"l\":1,\"v\":70}]}]},"
    "{\"s\":12,\"len\":4,\"lo\":40,\"hi\":50,\"sel\":1,\"vars\":[{\"rep\":1,\"notes\":[{\"s\":0,\"n\":0,\"l\":1,\"v\":100}]},{\"rep\":1,\"notes\":[]},{\"rep\":2,\"notes\":[{\"s\":2,\"n\":5,\"l\":1,\"v\":60}]}]}]";
std::string pattern(const std::string& extra) { return "{\"name\":\"A\",\"len\":16,\"notes\":[" + own + "]" + extra + "}"; }

using Hit = std::tuple<long, int, int>; // (step, note, velocity)
// what loop L (0, 1, ...) of the pattern plays
std::vector<Hit> expected(int L) {
    std::vector<Hit> o = { { 0, 60, 100 }, { 4, 62, 90 } };
    if (L % 3 == 0) { o.emplace_back(8, 72, 100); o.emplace_back(10, 75, 80); } else o.emplace_back(9, 73, 70);
    const int v2 = L % 4;
    if (v2 == 0) o.emplace_back(12, 40, 100); else if (v2 == 1) o.emplace_back(13, 45, 110); else o.emplace_back(14, 45, 60);
    for (auto& h : o) std::get<0>(h) += long(L) * 16;
    return o;
}
std::vector<Hit> expectedRun(int loops, int from = 0) { std::vector<Hit> o; for (int L = 0; L < loops; ++L) { auto e = expected(L); for (auto h : e) { std::get<0>(h) += long(from) * 16; o.push_back(h); } } return o; }

// the notes the engine plays over `bars` bars from the start: looping the scene (mode 0) or the song (mode 1)
std::vector<Hit> playback(Rig& rig, const std::string& s, int bars, int mode) {
    rig.studio.setSong(s);
    rig.studio.setTransport(mode, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(2);
    std::vector<NoteLogEntry> log;
    log.reserve(8192);
    rig.e().noteLog = &log;
    rig.studio.command({ Command::Play });
    rig.run(int(bars * 2 * SR / BLOCK) + 4);
    rig.e().noteLog = nullptr;
    rig.studio.command({ Command::Stop });
    rig.run(2);
    std::vector<Hit> out;
    for (const auto& x : log) if (x.t == 0 && x.pos16 >= 0 && x.pos16 < bars * 16 - 0.005) out.emplace_back(std::lround(x.pos16), x.n, x.v);
    std::sort(out.begin(), out.end());
    return out;
}
std::vector<Hit> rendered(const Json& notes) {
    std::vector<Hit> out;
    for (const auto& n : notes.items()) out.emplace_back(n["s"].integer(), n["n"].integer(), n["v"].integer());
    std::sort(out.begin(), out.end());
    return out;
}
std::string show(const std::vector<Hit>& a, size_t max = 12) {
    std::string s;
    for (size_t i = 0; i < a.size() && i < max; ++i) s += "(" + std::to_string(std::get<0>(a[i])) + " " + std::to_string(std::get<1>(a[i])) + ") ";
    return s;
}
std::string firstDiff(const std::vector<Hit>& a, const std::vector<Hit>& b) {
    for (size_t i = 0; i < std::max(a.size(), b.size()); ++i) {
        if (i >= a.size() || i >= b.size() || a[i] != b[i])
            return " at " + std::to_string(i) + ": got " + (i < a.size() ? show({ a[i] }) : std::string("nothing")) + " want " + (i < b.size() ? show({ b[i] }) : std::string("nothing"));
    }
    return "";
}
// the audio of a song looped from the start, both channels
std::vector<float> audio(Rig& rig, const std::string& s, int blocks) {
    rig.studio.setSong(s);
    rig.studio.setTransport(0, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(64);
    rig.studio.command({ Command::Play });
    std::vector<float> out;
    for (int b = 0; b < blocks; ++b) {
        rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK);
        rig.studio.idle();
        out.insert(out.end(), rig.L.begin(), rig.L.end());
        out.insert(out.end(), rig.R.begin(), rig.R.end());
    }
    rig.studio.command({ Command::Stop });
    return out;
}
} // namespace

int main() {
    const int LOOPS = 13; // past the chains' common cycle (12 loops)
    const std::string withSubs = pattern(subs);

    // ---------------------------------------------------------------- the model reads the SUBs
    {
        const Song s = songFromJson(parsed(song(withSubs, "[{\"scene\":\"s1\",\"bars\":13}]")));
        const Pattern& P = s.tracks[0].patterns[0];
        check(P.subs.size() == 2 && P.subs[0].total == 3 && P.subs[1].total == 4, "two SUBs read, chains of 3 and 4 loops");
        bool ok = true;
        for (int L = 0; L < 24; ++L) ok = ok && P.subs[0].variantAt(L) == (L % 3 == 0 ? 0 : 1) && P.subs[1].variantAt(L) == (L % 4 == 0 ? 0 : L % 4 == 1 ? 1 : 2);
        check(ok, "variantAt: A once then B twice; A, B, then C twice; round again");
        check(P.subs[0].vars[1].notes.size() == 1 && P.subs[0].vars[1].notes[0].s == 9 && P.subs[0].vars[1].notes[0].n == 73, "a variant's notes are kept from the rectangle's corner");
        const Song bad = songFromJson(parsed(song(pattern(",\"subs\":[{\"s\":0,\"len\":8,\"lo\":0,\"hi\":127,\"vars\":[{\"rep\":1}]},{\"s\":4,\"len\":8,\"lo\":60,\"hi\":61,\"vars\":[{\"rep\":1}]},{\"s\":20,\"len\":4,\"lo\":0,\"hi\":127,\"vars\":[{\"rep\":1}]}]"), "[]")));
        check(bad.tracks[0].patterns[0].subs.size() == 1, "an overlapping SUB and one past the pattern's end are not read");
    }

    Rig rig;
    // ---------------------------------------------------------------- live: looping the scene
    {
        const auto got = playback(rig, song(withSubs, "[{\"scene\":\"s1\",\"bars\":13}]"), LOOPS, 0);
        const auto want = expectedRun(LOOPS);
        check(got == want, "live, looping the scene: loops 1 to 13 play each SUB's variant" + firstDiff(got, want));
    }
    // ---------------------------------------------------------------- live: the song, where a section restarts the chains
    {
        const auto got = playback(rig, song(withSubs, "[{\"scene\":\"s1\",\"bars\":5},{\"scene\":\"s2\",\"bars\":8}]"), LOOPS, 1);
        auto want = expectedRun(5);
        const auto more = expectedRun(8, 5);
        want.insert(want.end(), more.begin(), more.end());
        std::sort(want.begin(), want.end());
        check(got == want, "live, the song: the chains run through a section and start again at the next" + firstDiff(got, want));
    }
    // ---------------------------------------------------------------- the render: playback's own code
    {
        const Song s = songFromJson(parsed(song(withSubs, "[{\"scene\":\"s1\",\"bars\":13}]")));
        int len = 0;
        const auto got = rendered(renderPattern(s, 0, 0, LOOPS, 0, len));
        const auto want = expectedRun(LOOPS);
        check(len == LOOPS * 16 && got == want, "the render (13 bars) plays the same variants as playback" + firstDiff(got, want));
        const auto one = rendered(renderPattern(s, 0, 0, 0, 0, len));
        check(one == expected(0), "the render of one loop is the first variants");
    }
    // ---------------------------------------------------------------- songs without SUBs are as they were
    {
        const std::string plain = song(pattern(""), "[{\"scene\":\"s1\",\"bars\":4}]");
        const std::string empty = song(pattern(",\"subs\":[]"), "[{\"scene\":\"s1\",\"bars\":4}]");
        // one variant, the shown one: the pattern's own notes, every loop
        const std::string single = song(pattern(",\"subs\":[{\"s\":8,\"len\":4,\"lo\":70,\"hi\":80,\"sel\":0,\"vars\":[{\"rep\":3,\"notes\":[]}]}]"), "[{\"scene\":\"s1\",\"bars\":4}]");
        const int blocks = int(4 * 2 * SR / BLOCK);
        Rig r1, r2, r3, r4; // (each its own engine, from the same start)
        const auto a = audio(r1, plain, blocks), a2 = audio(r4, plain, blocks), b = audio(r2, empty, blocks), c = audio(r3, single, blocks);
        check(a == a2, "the plain song twice: the same samples (the check can see a difference)");
        double peak = 0;
        for (float x : a) peak = std::max(peak, double(std::fabs(x)));
        check(peak > 0.01, "the plain song sounds");
        check(a == b, "an empty list of SUBs plays sample for sample as none");
        check(a == c, "a SUB of one variant (the shown one) plays sample for sample as none");
    }
    // ---------------------------------------------------------------- SMART MIX: a variant weighed by its share of the loops
    {
        // a note on every step of the rectangle (all 16); the chain: those (shown) once, then nothing for 3 loops
        std::string full;
        for (int i = 0; i < 16; ++i) full += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":60,\"l\":1,\"v\":110}";
        const std::string pa = "{\"name\":\"A\",\"len\":16,\"notes\":[" + full + "]}";
        const std::string pb = "{\"name\":\"A\",\"len\":16,\"notes\":[" + full + "],\"subs\":[{\"s\":0,\"len\":16,\"lo\":0,\"hi\":127,\"sel\":0,\"vars\":[{\"rep\":1,\"notes\":[]},{\"rep\":3,\"notes\":[]}]}]}";
        const std::string secs = "[{\"scene\":\"s1\",\"bars\":16}]";
        const Song sa = songFromJson(parsed(song(pa, secs))), sb = songFromJson(parsed(song(pb, secs)));
        const auto ea = smart::analyze(sa), eb = smart::analyze(sb);
        const double act = eb.tracks[0].activity / std::max(1e-9, ea.tracks[0].activity);
        std::printf("     SMART MIX: activity %.2f -> %.2f (x%.2f)\n", ea.tracks[0].activity, eb.tracks[0].activity, act);
        check(act > 0.2 && act < 0.4, "SMART MIX: notes playing one loop in four play about a quarter of the song");
    }

    std::printf("\n%s (%d failures)\n", failures ? "FAILED" : "all passed", failures);
    return failures ? 1 : 0;
}
