// STELLATE 88 — State Round-Trip & Adversarial Input Resilience Suite (s88stateroundtrip)
// Learned from Shortcircuit XT (tests/host_state_tests.cpp) and Surge XT (UnitTestPatch / UnitTestIO).
//
// 1. Loads every factory song in ui/songs/*.json, renders 0.5 s of audio, saves via songJson(false),
//    loads into a brand-new Studio instance, re-renders, and asserts BIT-IDENTICAL audio (and again for C).
// 2. Feeds malformed, truncated, out-of-range, and extreme JSON inputs into Studio::setSong() +
//    Engine::process() and asserts zero crashes, finite bounded output, and healed == 0.
// 4. The page's own song, whole, which a host saves beside the one that is played (Studio::pageSong).
// 3. A host saves, and gives a song back, while the page has something in the song that is only heard (Studio::ownSong).
#include "s88_test_kit.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Audio.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <iostream>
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
        { "truncated-brace", "{\"v\":5,\"bpm\":" },
        { "null-json", "null" },
        { "array-root", "[1,2,3]" },
        { "empty-object", "{}" },
        { "negative-bpm", "{\"v\":5,\"bpm\":-999,\"tracks\":[{\"name\":\"X\",\"mode\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}]}" },
        { "huge-bpm", "{\"v\":5,\"bpm\":1e9,\"tracks\":[{\"name\":\"X\",\"mode\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}]}" },
        { "out-of-range-enums",
          "{\"v\":5,\"bpm\":120,\"fx\":[{\"type\":\"BOGUS\",\"ret\":99999,\"p\":[-500,1e6,999,-999]}],"
          "\"mix\":{\"gain\":99999,\"comp\":-500,\"limiter\":99,\"monoBass\":-5,\"dither\":42},"
          "\"tracks\":[{\"name\":\"WILD\",\"mode\":99,\"level\":99999,\"pan\":-99999,\"sends\":[999,-999,500],"
          "\"patch\":{\"algo\":999,\"filter\":999,\"cut\":-999,\"res\":9999,\"drive\":1e5,"
          "\"ops\":[{\"type\":\"OSC\",\"wave\":9999,\"level\":99999,\"env\":{\"a\":-5,\"d\":1e8,\"s\":999,\"r\":-999}}]}}]}" },
        { "extreme-notes",
          "{\"v\":5,\"bpm\":120,\"tracks\":[{\"name\":\"N\",\"mode\":0,\"level\":80,"
          "\"patterns\":[{\"name\":\"A\",\"len\":0,\"notes\":["
          "{\"s\":-10,\"n\":-50,\"l\":0,\"v\":-10},"
          "{\"s\":99999,\"n\":9999,\"l\":99999,\"v\":99999}]}]}],"
          "\"scenes\":[],\"sections\":[]}" },
        { "bad-types",
          "{\"v\":\"four\",\"bpm\":\"fast\",\"tracks\":\"none\",\"fx\":123,\"mix\":[]}" },
        { "nan-strings",
          "{\"v\":5,\"bpm\":\"NaN\",\"tracks\":[{\"name\":\"NAN\",\"mode\":0,\"level\":\"Infinity\",\"pan\":\"-Infinity\"}]}" },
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

// ---- what is only heard: a rack that is looked at, a pattern that is tried
/** a song of so many tracks, the last an AUDIO track with one take on it */
static Json small(const std::string& name, int tracks, int take) {
    Json song = Json::parse("{\"v\":5,\"bpm\":120,\"tracks\":[],\"scenes\":[],\"sections\":[]}");
    song.set("name", name);
    for (int t = 0; t < tracks; ++t)
        song.find("tracks")->push(Json::parse("{\"name\":\"KEYS\",\"mode\":0,\"level\":80,\"cur\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}"));
    Json audio = Json::parse("{\"name\":\"VOICE\",\"mode\":4,\"level\":80,\"cur\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}],\"clips\":[]}");
    Json clip = Json::object();
    clip.set("media", take); clip.set("at", 0);
    audio.find("clips")->push(clip);
    song.find("tracks")->push(audio);
    return song;
}
/** the same with a track more, which is looked at, and another take in the place of its own */
static Json lookedAt(Json song) {
    song.find("tracks")->push(Json::parse("{\"name\":\"RACK\",\"mode\":0,\"level\":80,\"cur\":0,\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}"));
    song.find("tracks")->at(1).find("clips")->at(0).set("media", 9);
    return song;
}
static void run(Studio& st, int blocks) {
    std::vector<float> L(256), R(256);
    for (int b = 0; b < blocks; ++b) { st.engine().process(L.data(), R.data(), nullptr, 256, nullptr, 0); st.idle(); }
}
static bool told(Studio& st, const char* cmd, Json what) {
    Json args = Json::array();
    args.push(std::move(what));
    bool handled = false;
    return st.call(cmd, args, handled).num(0) != 0 && handled;
}
static int restored(Studio& st) { return Json::parse(st.statusJson(false))["restored"].integer(-1); }
static size_t notes(const Json& song) { return song["tracks"][0]["patterns"][0]["notes"].size(); }

static void testSaveDuringLook(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    const Json own = small("MINE", 1, 7), looked = lookedAt(own);
    t.check(st.setSong(own) && st.savedSong()["tracks"].size() == 2, "with nothing looked at, the song is saved as it is");
    t.check(told(st, "ownSong", own.dump()) && st.setSong(looked), "a rack is looked at");
    run(st, 4);
    t.check(st.song()["tracks"].size() == 3 && st.savedSong()["tracks"].size() == 2, "the rack is heard, and is not saved");
    t.check(mediaOfSong(st.savedSong()).count(7) == 1 && mediaOfSong(st.savedSong()).count(9) == 0, "the takes that are saved are those of the song without it");

    st.setTransport(0, 1, 0, 0);
    st.command({ Command::Play });
    run(st, 20);
    st.command({ Command::LiveNoteOn, 0, 64, 100 });
    run(st, 40);
    st.command({ Command::LiveNoteOff, 0, 64, 64 });
    run(st, 10);
    t.check(notes(st.song()) == 1 && notes(st.savedSong()) == 1, "a note that is recorded meanwhile is saved");
    t.check(st.savedSong()["tracks"][0]["patterns"][0].dump() == st.song()["tracks"][0]["patterns"][0].dump(), "as long as it was held");
    st.command({ Command::Stop });
    run(st, 2);
    int level = -1;
    for (int i = 0; i < numParams && level < 0; ++i) {
        char id[32], name[32];
        if (std::string(paramInfo(i, id, name).id) == "t1_level") level = i;
    }
    if (t.check(level >= 0, "track 1 has a level")) {
        st.paramFromHost(level, 33.f);
        t.check(std::fabs(paramFromJson(st.savedSong(), level) - 33.f) < 1e-3f, "and so is what the host's hand does");
    }
    t.check(!told(st, "ownSong", "{\"v\":5,\"tracks\":[]}") && st.savedSong()["tracks"].size() == 2, "what is no song is refused");
    t.check(told(st, "ownSong", Json()) && st.savedSong()["tracks"].size() == 3, "the rack is kept: it is saved");

    t.check(told(st, "ownSong", own.dump()) && told(st, "backToOwn", Json()), "the window is closed on a rack, and another opened");
    t.check(st.song()["tracks"].size() == 2 && !told(st, "backToOwn", Json()), "the new one begins with the song without it");
}

static void testLoadDuringLook(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    const Json own = small("MINE", 1, 7), other = small("HOST", 1, 8);
    t.check(st.setSong(lookedAt(own)) && st.ownSong(own), "a rack is looked at");
    const int before = restored(st);
    t.check(!st.restoreSong("not a song") && st.savedSong()["name"].str() == "MINE" && restored(st) == before, "a state that cannot be read changes nothing");
    t.check(st.restoreSong(other.dump()), "the host gives a song back");
    run(st, 4);
    t.check(st.song()["name"].str() == "HOST" && st.savedSong()["name"].str() == "HOST", "it is what is heard, and what is saved next");
    t.check(st.savedSong()["tracks"].size() == 2, "without the rack");
    t.check(restored(st) == before + 1, "and the page is told");
}

static void testRefusedState(Suite& t) {
    Studio st;
    st.prepare(48000, 128);
    const auto good = small("GOOD", 1, 7);
    t.check(st.setSong(good), "a playable song");
    for (int v : {0, 1, 2, 3, 4, 6}) {
        auto original = small("MINE", 1, 8);
        original.set("v", v);
        t.check(!st.setSong(original) && !st.replaceSong(original) && !st.ownSong(original), "all playback paths refuse");
        t.check(st.restoreSong(original.dump()), "the host state is retained for saving");
        st.restorePage(original.dump(), {});
        t.check(st.song().dump() == good.dump() && st.savedSong().dump() == original.dump() &&
                st.songJson(true) == original.dump(), "the unsupported original survives without becoming playable");
        t.check(Json::parse(st.pageSong())["refused"].integer() && !st.setSong(good, false) &&
                !st.ownSong(good) && st.savedSong().dump() == original.dump(), "an ordinary edit cannot replace a refused session");
        t.check(!st.pageSong(good.dump(), st.songVersion()) && st.pageText() == original.dump(), "a stale page cannot overwrite it");
        t.check(st.setSong(good, true) && st.savedSong()["name"].str() == "GOOD" && st.pageText().empty(), "deliberate replacement resumes saving");
    }
}

static void testPageSong(Suite& t) {
    Studio st;
    st.prepare(48000.0, 512);
    const Json own = small("MINE", 1, 7);
    const auto page = [&] { bool ok = false; Json j = Json::parse(st.pageSong(), &ok); t.check(ok, "it is JSON"); return j; };
    const std::string text = R"({"v":5,"name":"MINE","labs":{"drone":1},"tracks":[{"mode":0,"kindWas":{"AUDIO":{"mode":)" + std::to_string(int(MODE_AUDIO)) + R"(,"clips":[{"media":12}]}}}]})";
    t.check(st.setSong(own) && page().isNull(), "a page that has said nothing: there is none");
    t.check(!st.pageSong(text, st.songVersion() - 1) && page().isNull(), "one that has not seen the last notes is refused");
    t.check(st.pageSong(text, st.songVersion()) && page()["song"].dump() == Json::parse(text).dump() && !page().has("sent"), "the page's song is kept as it is");
    t.check(st.pageMedia().count(12) == 1 && mediaOfSong(st.savedSong()).count(12) == 0, "with the takes that only it has");
    const Json was = st.song();
    int level = -1;
    for (int i = 0; i < numParams && level < 0; ++i) {
        char id[32], name[32];
        if (std::string(paramInfo(i, id, name).id) == "t1_level") level = i;
    }
    st.paramFromHost(level, 33.f);
    t.check(page()["sent"].dump() == was.dump(), "the host moves a level: the song there was before goes with it");
    // a session, saved and opened again
    const std::string song = st.savedSong().dump(), kept = st.pageText(), sent = st.pageSent();
    Studio next;
    next.prepare(48000.0, 512);
    t.check(next.restoreSong(song), "the session is opened");
    next.restorePage(kept, sent);
    t.check(next.pageSong() == st.pageSong(), "with the page's song, and what it was sent");
    t.check(next.restoreSong(small("HOST", 1, 8).dump()) && next.pageSong() == "null", "another session, from before: nothing of the last one");
}

} // namespace

int main(int argc, char** argv) {
    // tests/s88-admission.test.mjs supplies exactly the same documents to both builds.
    if (argc == 2 && std::string(argv[1]) == "--admission") {
        Studio st;
        st.prepare(48000, 512);
        for (std::string line; std::getline(std::cin, line);) {
            const Json row = Json::parse(line);
            const auto& song = row["song"];
            const auto& base = row["base"];
            Json result = Json::object();
            auto reset = [&] { if (!st.setSong(base, true)) std::abort(); };
            reset();
            result.set("setSong", st.setSong(song));
            reset();
            result.set("replaceSong", st.replaceSong(song));
            reset();
            result.set("ownSong", st.ownSong(song));
            reset();
            result.set("pageSong", st.pageSong(song.dump(), st.songVersion()));
            reset();
            for (bool values : {false, true}) {
                const auto before = st.song().dump();
                const bool ok = values ? st.setValues(row["edits"]) : st.editSong(row["edits"]);
                result.set(values ? "setValues" : "editSong", ok);
                if (!ok && st.song().dump() != before) std::abort();
                reset();
            }
            // An app retains a refused session for lossless re-save, without publishing it.
            if (!st.restoreSong(song.dump())) std::abort();
            result.set("restoreSong", !Json::parse(st.pageSong())["refused"].integer());
            reset();
            st.restorePage(song.dump(), {});
            if (st.pageText() != song.dump()) std::abort();
            result.set("restorePage", Json::parse(st.pageSong()).has("song"));
            std::cout << result.dump() << '\n';
        }
        return 0;
    }
    Suite suite("s88stateroundtrip");
    suite.add("factory-songs-bit-identical", testFactorySongRoundTrip);
    suite.add("adversarial-json-resilience", testAdversarialJson);
    suite.add("save-during-a-look", testSaveDuringLook);
    suite.add("load-during-a-look", testLoadDuringLook);
    suite.add("refused-host-state", testRefusedState);
    suite.add("the-pages-own-song", testPageSong);
    return suite.run(argc, argv);
}
