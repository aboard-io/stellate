// STELLATE 88 — State Round-Trip & Adversarial Input Resilience Suite (s88stateroundtrip)
// Learned from Shortcircuit XT (tests/host_state_tests.cpp) and Surge XT (UnitTestPatch / UnitTestIO).
//
// 1. Loads every factory song in ui/songs/*.json, renders 0.5 s of audio, saves via songJson(false),
//    loads into a brand-new Studio instance, re-renders, and asserts BIT-IDENTICAL audio (and again for C).
// 2. Feeds malformed, truncated, out-of-range, and extreme JSON inputs into Studio::setSong() +
//    Engine::process() and asserts zero crashes, finite bounded output, and healed == 0.
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;
using namespace s88test;
namespace fs = std::filesystem;

namespace {

static std::string readFile(const fs::path& p) {
    std::ifstream f(p, std::ios::binary);
    if (!f) return {};
    std::stringstream ss;
    ss << f.rdbuf();
    return ss.str();
}

static Stereo renderSong(Studio& st, double secs = 0.5, int blk = 256) {
    const size_t total = size_t(secs * 48000.0);
    Stereo out = silence(total);
    Command play;
    play.type = Command::Play;
    st.command(play);
    for (size_t i = 0; i < total; i += size_t(blk)) {
        const int n = int(std::min<size_t>(size_t(blk), total - i));
        st.engine().process(out.L.data() + i, out.R.data() + i, nullptr, n, nullptr, 0);
    }
    return out;
}

static void testFactorySongRoundTrip(Suite& t) {
#ifdef S88_UI_DIR
    const fs::path songsDir = fs::path(S88_UI_DIR) / "songs";
#else
    const fs::path songsDir = fs::path("ui") / "songs";
#endif
    if (!fs::exists(songsDir) || !fs::is_directory(songsDir)) {
        t.check(false, "songs directory not found: " + songsDir.string());
        return;
    }
    std::vector<fs::path> files;
    for (const auto& ent : fs::directory_iterator(songsDir)) {
        if (ent.is_regular_file() && ent.path().extension() == ".json" && ent.path().filename() != "index.json")
            files.push_back(ent.path());
    }
    std::sort(files.begin(), files.end());
    t.check(!files.empty(), "found factory songs in " + songsDir.string());

    int verified = 0;
    for (const auto& fp : files) {
        const std::string raw = readFile(fp);
        const std::string nm = fp.filename().string();

        Studio a;
        a.prepare(48000.0, 512);
        if (!t.check(a.setSong(raw), nm + ": initial load")) continue;
        const Stereo audA = renderSong(a, 0.35);
        t.check(allFinite(audA) && a.engine().status().healed == 0, nm + ": render A finite & unhealed");
        const std::string saved1 = a.songJson(false);

        Studio b;
        b.prepare(48000.0, 512);
        if (!t.check(b.setSong(saved1), nm + ": round-trip load B")) continue;
        const Stereo audB = renderSong(b, 0.35);
        t.check(allFinite(audB) && b.engine().status().healed == 0, nm + ": render B finite & unhealed");
        const double dAB = maxAbsDiff(audA, audB);
        t.check(bitIdentical(audA, audB), nm + ": A->B bit-identical (maxDiff=" + std::to_string(dAB) + ")");

        const std::string saved2 = b.songJson(false);
        Studio c;
        c.prepare(48000.0, 512);
        if (!t.check(c.setSong(saved2), nm + ": round-trip load C")) continue;
        const Stereo audC = renderSong(c, 0.35);
        const double dBC = maxAbsDiff(audB, audC);
        t.check(bitIdentical(audB, audC), nm + ": B->C bit-identical (maxDiff=" + std::to_string(dBC) + ")");
        ++verified;
    }
    t.ok("all " + std::to_string(verified) + " factory songs round-tripped bit-identically (A->B->C)");
}

static void testAdversarialJson(Suite& t) {
    const std::vector<std::pair<std::string, std::string>> cases = {
        { "empty-string", "" },
        { "truncated-brace", "{\"v\":4,\"bpm\":" },
        { "null-json", "null" },
        { "array-root", "[1,2,3]" },
        { "empty-object", "{}" },
        { "negative-bpm", "{\"v\":4,\"bpm\":-999,\"tracks\":[{\"name\":\"X\",\"mode\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}]}" },
        { "huge-bpm", "{\"v\":4,\"bpm\":1e9,\"tracks\":[{\"name\":\"X\",\"mode\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}]}" },
        { "out-of-range-enums",
          "{\"v\":4,\"bpm\":120,\"fx\":[{\"type\":\"BOGUS\",\"ret\":99999,\"p\":[-500,1e6,999,-999]}],"
          "\"mix\":{\"gain\":99999,\"comp\":-500,\"limiter\":99,\"monoBass\":-5,\"dither\":42},"
          "\"tracks\":[{\"name\":\"WILD\",\"mode\":99,\"level\":99999,\"pan\":-99999,\"sends\":[999,-999,500],"
          "\"patch\":{\"algo\":999,\"filter\":999,\"cut\":-999,\"res\":9999,\"drive\":1e5,"
          "\"ops\":[{\"type\":\"OSC\",\"wave\":9999,\"level\":99999,\"env\":{\"a\":-5,\"d\":1e8,\"s\":999,\"r\":-999}}]}}]}" },
        { "extreme-notes",
          "{\"v\":4,\"bpm\":120,\"tracks\":[{\"name\":\"N\",\"mode\":0,\"level\":80,"
          "\"patterns\":[{\"name\":\"A\",\"len\":0,\"notes\":["
          "{\"s\":-10,\"n\":-50,\"l\":0,\"v\":-10},"
          "{\"s\":99999,\"n\":9999,\"l\":99999,\"v\":99999}]}]}],"
          "\"scenes\":[],\"sections\":[]}" },
        { "bad-types",
          "{\"v\":\"four\",\"bpm\":\"fast\",\"tracks\":\"none\",\"fx\":123,\"mix\":[]}" },
        { "nan-strings",
          "{\"v\":4,\"bpm\":\"NaN\",\"tracks\":[{\"name\":\"NAN\",\"mode\":0,\"level\":\"Infinity\",\"pan\":\"-Infinity\"}]}" },
    };

    int ran = 0;
    for (const auto& [name, payload] : cases) {
        Studio st;
        st.prepare(48000.0, 512);
        (void)st.setSong(payload); // may legitimately return false on invalid JSON; must never crash
        std::vector<float> L(256, 0.f), R(256, 0.f);
        Command play;
        play.type = Command::Play;
        st.command(play);
        bool finite = true;
        double pk = 0.0;
        for (int b = 0; b < 8; ++b) {
            st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0);
            for (int i = 0; i < 256; ++i) {
                finite &= std::isfinite(L[i]) && std::isfinite(R[i]);
                if (std::isfinite(L[i])) pk = std::max(pk, double(std::fabs(L[i])));
                if (std::isfinite(R[i])) pk = std::max(pk, double(std::fabs(R[i])));
            }
        }
        t.check(finite, name + ": output remained finite");
        t.check(pk < 64.0, name + ": output remained bounded (peak=" + std::to_string(pk) + ")");
        t.check(st.engine().status().healed == 0, name + ": no NaN/Inf heal triggered");
        ++ran;
    }
    t.ok("all " + std::to_string(ran) + " adversarial JSON inputs handled cleanly");
}

} // namespace

int main(int argc, char** argv) {
    Suite suite("s88stateroundtrip");
    suite.add("factory-songs-bit-identical", testFactorySongRoundTrip);
    suite.add("adversarial-json-resilience", testAdversarialJson);
    return suite.run(argc, argv);
}
