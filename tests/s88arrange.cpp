// Arrangement tests exercise the shipping catalogue and the native playback
// path. The small examples below use current song fields directly so a change to
// an import adapter cannot silently change the inputs to the playback tests.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <map>
#include <set>
#include <sstream>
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
std::string readFile(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::stringstream s;
    s << f.rdbuf();
    return s.str();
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
    Json status() { return parsed(studio.statusJson(false)); }
};

// Build an arrangement from track, scene, section and chord sequence JSON.
std::string arrangement(const std::string& tracks, const std::string& scenes, const std::string& sections, const std::string& progs = "[]", int bpm = 120) {
    return "{\"v\":" + std::to_string(songFormat) + ",\"name\":\"T\",\"bpm\":" + std::to_string(bpm) + ",\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[" + tracks +
           "],\"scenes\":" + scenes + ",\"sections\":" + sections + ",\"progs\":" + progs + ",\"buses\":[]}";
}
std::string saw = "{\"name\":\"P\",\"algo\":11,\"filter\":1,\"cut\":90,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]}";
std::string track(int mode, const std::string& patterns, const std::string& more = "") {
    return "{\"name\":\"A\",\"mode\":" + std::to_string(mode) + ",\"level\":100,\"pan\":0,\"human\":0,\"patch\":" + saw + ",\"patterns\":" + patterns + more + "}";
}
std::string notesUp(int len, int every, int n0) {
    std::string s = "[";
    for (int i = 0; i < len; i += every) s += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":" + std::to_string(n0 + (i * 5) % 12) + ",\"l\":" + std::to_string(std::max(1, every - 1)) + ",\"v\":" + std::to_string(70 + i) + "}";
    return s + "]";
}
// the notes a song plays on track t over `bars` bars (looping scene 0 from the start), as (pos in 1/100 steps, note, vel)
std::vector<std::tuple<long, int, int>> playback(Rig& rig, const std::string& song, int t, int bars, int mode = 0, double D = 1) {
    rig.studio.setSong(song);
    rig.studio.setTransport(mode, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(2);
    std::vector<NoteLogEntry> log;
    log.reserve(8192);
    rig.e().noteLog = &log;
    rig.e().notesOnly = true; // (only the notes are read: no sound made)
    rig.studio.command({ Command::Play });
    rig.run(int(bars * 2 * SR / BLOCK) + 4);
    rig.e().noteLog = nullptr;
    rig.e().notesOnly = false;
    rig.studio.command({ Command::AllOff }); // (the voices it started never ended)
    rig.studio.command({ Command::Stop });
    rig.run(2);
    std::vector<std::tuple<long, int, int>> out;
    for (const auto& x : log) if (x.t == t && x.pos16 >= 0 && x.pos16 < bars * 16 - 0.005) out.emplace_back(std::lround(x.pos16 / D * 100), x.n, x.v);
    std::sort(out.begin(), out.end());
    return out;
}
std::vector<std::tuple<long, int, int>> rendered(const Json& notes, int bars, double D = 1) {
    std::vector<std::tuple<long, int, int>> out;
    for (const auto& n : notes.items()) {
        const long at = long(n["s"].integer()) * 100 + n["o"].integer();
        if (at < long(bars * 16 / D * 100)) out.emplace_back(at, n["n"].integer(), n["v"].integer());
    }
    std::sort(out.begin(), out.end());
    return out;
}
} // namespace

int main() {
    const std::string ui = S88_UI_DIR, tests = S88_TESTS_DIR;

    // The same index drives the song picker. Check every listed score, including
    // its repeats, without keeping a parallel collection of snapshots.
    {
        const Json catalogue = parsed(readFile(ui + "/songs/index.json"));
        check(catalogue.isArray() && catalogue.size() > 0, "the song catalogue lists playable arrangements");
        for (const auto& item : catalogue.items()) {
            const std::string file = item["file"].str();
            const Json raw = parsed(readFile(ui + "/songs/" + file));
            const auto before = raw.dump();
            const Song song = songFromJson(raw);
            check(currentSong(raw) && raw.dump() == before,
                  file + " uses the current format and passes through import unchanged");
            check(!song.scenes.empty() && !song.sections.empty() && song.loop[1] == item["bars"].integer(),
                  file + " plays the number of bars shown in the catalogue");
        }
    }
    // ---------------------------------------------------------------- scene names: the cases ui/os/doc/names.js passes too
    {
        const Json cases = parsed(readFile(tests + "/fixtures/names.json"));
        int n = 0, same = 0;
        for (const auto& c : cases.items()) {
            std::vector<std::string> ids, want;
            for (const auto& x : c["ids"].items()) ids.push_back(x.str());
            for (const auto& x : c["want"].items()) want.push_back(x.str());
            const auto got = sceneNames(c["song"], ids);
            ++n;
            if (got == want) ++same;
            else { std::string g2; for (const auto& x : got) g2 += x + ", "; std::printf("     %s: %s\n", c["about"].str().c_str(), g2.c_str()); }
        }
        std::printf("     %d of %d naming cases (tests/fixtures/names.json)\n", same, n);
        check(n >= 8 && same == n, "a new scene is named for what it does: INTRO, VERSE, BUILD, CHORUS / DROP / PEAK, BREAK, BREAKDOWN, FILL, OUTRO, LOOP; numbered, unique");
    }

    Rig rig;

    // In C minor, C and F are the roots of i and iv. Writing the second note
    // against the first chord must change its stored pitch but preserve playback.
    {
        const std::string notes = R"([{"name":"A","len":16,"notes":[{"s":0,"n":60,"l":2},{"s":8,"n":65,"l":2}]}])";
        const std::string literal = arrangement(track(1, notes, R"(,"follow":"OFF")"),
            R"([{"id":"A","pats":[0],"prog":"P"}])", R"([{"scene":"A","bars":1}])",
            R"([{"id":"P","chords":[{"deg":"i","beats":2},{"deg":"iv","beats":2}]}])");
        const Json following = adoptFollow(parsed(literal));
        const Json& part = following["tracks"][0];
        check(part["follow"].str() == "DEGREE" && part["patterns"][0]["notes"][1]["n"].integer() == 60,
              "adoptFollow rewrites the second note relative to the home chord");
        const auto before = playback(rig, literal, 0, 1, 1);
        const auto after = playback(rig, following.dump(), 0, 1, 1);
        check(before.size() == 2 && before == after, "adoptFollow preserves note timing, pitch and velocity");
    }

    // ---------------------------------------------------------------- the band follows the chords
    {
        // per track, its pitches bar by bar over the first 16 bars of the song
        auto play = [&](const Json& j, int bars) {
            rig.studio.setSong(j);
            rig.studio.setTransport(1, 0, 0, 100);
            rig.studio.command({ Command::Stop });
            rig.studio.command({ Command::AllOff });
            rig.run(2);
            std::vector<NoteLogEntry> log;
            log.reserve(40000);
            rig.e().noteLog = &log;
            rig.e().notesOnly = true; // (only the notes are read: no sound made)
            rig.studio.command({ Command::Play });
            rig.run(int(bars * 4 * 60 / j["bpm"].num(120) * SR / BLOCK) + 2);
            rig.e().noteLog = nullptr;
            rig.e().notesOnly = false;
            rig.studio.command({ Command::AllOff }); // (the voices it started never ended)
            rig.studio.command({ Command::Stop });
            rig.run(2);
            std::vector<std::tuple<long, int, int>> out;
            for (const auto& x : log) if (x.pos16 >= 0) out.emplace_back(x.t, long(std::floor((x.pos16 + 1) / 16)), x.n);
            std::sort(out.begin(), out.end());
            return out;
        };
        int same = 0, n = 0;
        for (const char* g : { "acid-house", "bossa", "dub", "metal", "gregorian" }) {
            const Json a = parsed(readFile(tests + "/fixtures/band/" + g + ".json")), b = parsed(readFile(tests + "/fixtures/band/" + g + ".literal.json"));
            ++n;
            if (play(a, 16) == play(b, 16)) ++same; else std::printf("     %s: the band following its chords plays other notes than as written\n", g);
        }
        std::printf("     %d of %d built songs (written against the home chord, following) play their notes as written\n", same, n);
        check(same == n, "the band composer writes against the home chord: under its own chords a built song plays the notes it composed");
        // change one chord of the ACID HOUSE song's first sequence: the bass and keys move, the drums do not
        Json a = parsed(readFile(tests + "/fixtures/band/acid-house.json"));
        const auto before = play(a, 8);
        Json* progs = a.find("progs");
        Json& c0 = progs->at(0).find("chords")->at(0);
        const std::string was = c0["deg"].str();
        c0.set("deg", was == "iv" || was == "IV" ? "v" : "iv");
        const auto after = play(a, 8);
        std::map<int, int> moved, total;
        for (size_t i = 0; i < before.size(); ++i) total[std::get<0>(before[i])]++;
        std::map<int, std::multiset<std::pair<long, int>>> bt, at;
        for (const auto& x : before) bt[std::get<0>(x)].insert({ std::get<1>(x), std::get<2>(x) });
        for (const auto& x : after) at[std::get<0>(x)].insert({ std::get<1>(x), std::get<2>(x) });
        std::string line;
        for (const auto& kv : bt) line += a["tracks"][size_t(kv.first)]["name"].str("?") + (at[kv.first] == kv.second ? " same" : " moved") + ", ";
        std::printf("     ACID HOUSE, its first chord %s -> %s: %s\n", was.c_str(), c0["deg"].str().c_str(), line.c_str());
        const bool drumsSame = at[0] == bt[0], bassMoved = at[1] != bt[1], keysMoved = at[2] != bt[2];
        check(drumsSame && bassMoved && keysMoved, "change a chord of a built ACID HOUSE: the bass and keys move with it, the drums do not");
    }

    // ---------------------------------------------------------------- sections, scenes, launch, locate, loop
    {
        const std::string pats = "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":1}]},{\"name\":\"B\",\"len\":16,\"notes\":[{\"s\":0,\"n\":72,\"l\":1}]}]";
        const std::string s = arrangement(track(0, pats), "[{\"id\":\"V\",\"name\":\"VERSE\",\"pats\":[0]},{\"id\":\"C\",\"name\":\"CHORUS\",\"pats\":[1]},{\"id\":\"R\",\"name\":\"REST\",\"pats\":[-1]}]",
                                    "[{\"scene\":\"V\",\"bars\":2},{\"scene\":\"C\",\"bars\":1,\"repeat\":2},{\"scene\":\"R\",\"bars\":1},{\"scene\":\"V\",\"bars\":1}]");
        const auto p = playback(rig, s, 0, 7, 1);
        std::string seq;
        for (const auto& x : p) seq += std::to_string(std::get<1>(x)) + "@" + std::to_string(std::get<0>(x) / 1600) + " ";
        std::printf("     the song: %s\n", seq.c_str());
        check(seq == "60@0 60@1 72@2 72@3 60@5 60@6 " && songFromJson(parsed(s)).loop[1] == 6, "the song plays its sections in order (a repeat, a rest, a ghost of the verse), then round");
        // launching a scene: from the bar, then it loops; locate; loopScene back to the song
        rig.studio.setSong(s);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(1);
        std::vector<NoteLogEntry> log;
        log.reserve(4096);
        rig.e().noteLog = &log;
        rig.studio.command({ Command::Play });
        rig.run(int(0.5 * SR / BLOCK)); // a quarter into bar 1
        bool h = false;
        rig.studio.call("launchScene", parsed("[\"C\"]"), h);
        rig.run(int(4 * 2 * SR / BLOCK));
        const Json st = rig.status();
        std::string after;
        for (const auto& x : log) if (x.pos16 >= 15.9) after += std::to_string(x.n) + (std::getenv("S88_DEBUG") ? "@" + std::to_string(x.pos16) : std::string()) + " ";
        std::printf("     launch CHORUS a beat in: %s(scene %d, loopScene %d)\n", after.c_str(), st["scene"].integer(-9), int(st["loopScene"].num()));
        check(after.rfind("72 72 72 72", 0) == 0 && st["scene"].integer() == 1 && st["loopScene"].num() == 1, "launchScene(id): the scene from the next bar, looped");
        log.clear();
        rig.studio.call("loopScene", parsed("[false]"), h);
        rig.studio.call("locate", parsed("[3]"), h); // the REST section (bar 4)
        rig.run(int(2 * 2 * SR / BLOCK));
        std::string loc;
        for (const auto& x : log) loc += std::to_string(x.n) + "@" + std::to_string(long(x.pos16 / 16 + 0.01)) + " ";
        std::printf("     loopScene off, locate section 3: %s\n", loc.c_str());
        check(loc.rfind("60@5 60@6", 0) == 0, "locate(section): the song from there (a rest, then the verse)");
        rig.e().noteLog = nullptr;
        rig.studio.command({ Command::Stop });
        rig.run(2);
    }

    // ---------------------------------------------------------------- the SCENE button (Paul: "'Scene' doesn't do
    // anything, it cuts out audio"): the calls the screen's transport makes. SCENE stopped loops the current scene from
    // its start; another scene launched while looping takes over at the next bar; PLAY goes back to the song at the next
    // bar (from the looping scene's section); SCENE while the song plays loops the scene playing from the next bar. The
    // music never stops on the way: a note every beat, no silent stretch
    {
        auto beats = [](int n) { std::string s = "["; for (int i = 0; i < 16; i += 4) s += std::string(i ? "," : "") + "{\"s\":" + std::to_string(i) + ",\"n\":" + std::to_string(n) + ",\"l\":4,\"v\":100}"; return s + "]"; };
        const std::string pats = "[{\"name\":\"A\",\"len\":16,\"notes\":" + beats(60) + "},{\"name\":\"B\",\"len\":16,\"notes\":" + beats(72) + "},{\"name\":\"C\",\"len\":16,\"notes\":" + beats(84) + "}]";
        const std::string s = arrangement(track(0, pats), "[{\"id\":\"V\",\"name\":\"VERSE\",\"pats\":[0]},{\"id\":\"C\",\"name\":\"CHORUS\",\"pats\":[1]},{\"id\":\"X\",\"name\":\"OUTRO\",\"pats\":[2]}]",
                                    "[{\"scene\":\"V\",\"bars\":2},{\"scene\":\"C\",\"bars\":2},{\"scene\":\"X\",\"bars\":2}]");
        rig.studio.setSong(s);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.studio.command({ Command::Stop });
        rig.run(2);
        bool h = false;
        auto call = [&](const char* cmd, const char* args) { return rig.studio.call(cmd, parsed(args), h); };
        std::vector<NoteLogEntry> log;
        log.reserve(8192);
        rig.e().noteLog = &log;
        // the notes as they come, by the block (the clock of the room, not the song's), and the longest silence
        struct Heard { long blk; double pos; int n; };
        std::vector<Heard> heard;
        long blk = 0, quiet = 0, longest = 0;
        bool started = false;
        const double barBlocks = 2 * SR / BLOCK; // (120 BPM: a bar is 2 s)
        auto play = [&](double bars) {
            for (int b = 0; b < int(bars * barBlocks + 0.5); ++b, ++blk) {
                const size_t n0 = log.size();
                rig.run(1);
                for (size_t i = n0; i < log.size(); ++i) heard.push_back({ blk, log[i].pos16, log[i].n });
                float pk = 0;
                for (float x : rig.L) pk = std::max(pk, std::fabs(x));
                started = started || pk > 1e-3f;
                if (started) { quiet = pk < 1e-3f ? quiet + 1 : 0; longest = std::max(longest, quiet); }
            }
        };
        // the notes heard from block b0 on, as note@bar (the bar of the clock: looping, it counts on from the start)
        auto since = [&](long b0, long b1) { std::string o; for (const auto& x : heard) if (x.blk >= b0 && x.blk < b1) o += std::to_string(x.n) + "@" + std::to_string(long(std::floor(x.pos / 16 + 1e-3))) + " "; return o; }; // (a note logs the clock to the sample: a hair early)
        auto rep = [](const char* n, int bar, int k) { std::string o; for (int i = 0; i < k; ++i) o += std::string(n) + "@" + std::to_string(bar + i / 4) + " "; return o; };
        // 1. SCENE, stopped: the current scene (VERSE) now, then PATTERN, then PLAY: VERSE from its start, round and round
        call("launchScene", "[\"V\"]");
        call("transport", "[{\"mode\":\"PATTERN\"}]");
        call("play", "[]");
        long b0 = blk;
        play(3);
        std::string got = since(b0, blk);
        std::printf("     SCENE (stopped), 3 bars: %s\n", got.c_str());
        check(got.rfind(rep("60", 0, 12), 0) == 0 && got.find("72") == std::string::npos && rig.status()["loopScene"].num() == 1, "SCENE stopped: the current scene loops from its start (past its two bars, never the next section)");
        // 2. looping: another scene (OUTRO) a beat into bar 4 takes over at the next bar
        play(0.25);
        b0 = blk;
        call("launchScene", "[\"X\"]");
        play(2.75);
        got = since(b0, blk);
        std::printf("     OUTRO launched a beat in: %s(scene %d)\n", got.c_str(), rig.status()["scene"].integer(-9));
        check(got.find(rep("84", 4, 8)) != std::string::npos && got.find("60@4") == std::string::npos && got.find("84@3") == std::string::npos && got.find("60@3") != std::string::npos && rig.status()["scene"].integer() == 2, "looping, another scene: it loops from the next bar, the bar playing finished");
        // 3. PLAY: back to the song at the next bar, from the looping scene's section (OUTRO is section 2, bar 4); half a
        // bar in, so the half bar left plays first
        play(0.5);
        b0 = blk;
        call("locate", "[2]");
        play(0.25);
        check(rig.status()["loopScene"].num() == 1, "PLAY, a beat later: still looping until the bar");
        play(2.75);
        got = since(b0, blk);
        std::printf("     PLAY while looping: %s(loopScene %d)\n", got.c_str(), int(rig.status()["loopScene"].num()));
        const size_t at = got.find("84@4 84@4 84@4 84@4 84@5 84@5 84@5 84@5 60@6");
        check(at != std::string::npos && got.substr(0, at).find("60") == std::string::npos && rig.status()["loopScene"].num() == 0,
              "PLAY while looping: the bar playing finishes, then the song from the scene's section (OUTRO, bar 5), on to VERSE");
        // 4. SCENE while the song plays (VERSE now, bar 7 of the song, a beat in): the scene playing loops from the bar
        play(0.25);
        b0 = blk;
        call("loopScene", "[true]");
        play(3.75);
        got = since(b0, blk);
        std::printf("     SCENE while the song plays: %s(loopScene %d)\n", got.c_str(), int(rig.status()["loopScene"].num()));
        check(got.find("72") == std::string::npos && got.find("84") == std::string::npos && got.size() >= rep("60", 6, 15).size() && rig.status()["loopScene"].num() == 1, "SCENE while the song plays: VERSE, the scene playing, loops from the bar (never CHORUS)");
        std::printf("     the longest silence on the way: %ld blocks of %d\n", longest, BLOCK);
        check(longest < 8, "SCENE, another scene, PLAY, SCENE: never a silent stretch (under 8 blocks)");
        // 5. STOP stops
        rig.studio.command({ Command::Stop });
        rig.run(2);
        check(rig.status()["transport"]["playing"].num(1) == 0, "STOP stops");
        rig.e().noteLog = nullptr;
    }

    // ---------------------------------------------------------------- render == playback, every mangle, across loops
    {
        int total = 0, agree = 0;
        std::string bad;
        const int nm = MG_COUNT;
        for (int m = 0; m < nm; ++m) {
            const MangleInfo& info = MANGLES[m];
            for (int mode : { 0, 1, 3 }) {
                if (!(info.modes & (1 << mode))) continue;
                // the mangle with its parameters off the default (dice in its chances), on a pattern of 12 steps (it
                // goes round in a 16-step bar), with a velocity lane and a lane on the mangle's first parameter
                std::string p = "{";
                for (int k = 0; k < info.np; ++k) {
                    const MangleParam& q = info.p[k];
                    double v = q.def;
                    if (std::string(q.id) == "chance" || std::string(q.id) == "density" || std::string(q.id) == "random") v = 60;
                    if (m == MG_ARP && k == 0) v = 3; // RANDOM
                    p += std::string(k ? "," : "") + "\"" + q.id + "\":" + std::to_string(v);
                }
                if (info.text) p += std::string(info.np ? "," : "") + "\"text\":\"" + (mode == 3 ? info.textDrums : info.textDef) + "\"";
                p += "}";
                std::string lanes = "[{\"dst\":\"VELOCITY\",\"vals\":[100,-1,60,-1,127,-1,90,-1,110,-1,70,-1],\"play\":\"PINGPONG\"}";
                if (info.np > 0 && m != MG_GROOVE) lanes += ",{\"dst\":\"MANGLE 0 " + std::string(info.p[0].id) + "\",\"vals\":[0,-1,-1,127,-1,-1,64,-1,-1,30,-1,-1],\"play\":\"LOOP\"}";
                lanes += "]";
                const std::string notes = mode == 3 ? "[{\"s\":0,\"n\":0,\"v\":100},{\"s\":4,\"n\":1,\"v\":90},{\"s\":7,\"n\":2,\"v\":80},{\"s\":10,\"n\":3,\"v\":100}]" : notesUp(12, 3, 55);
                const std::string pats = "[{\"name\":\"A\",\"len\":12,\"notes\":" + notes + ",\"mangles\":[{\"type\":\"" + info.name + "\",\"on\":1,\"p\":" + p + "}],\"lanes\":" + lanes + "}]";
                const std::string s = arrangement(track(mode, pats, mode == 3 ? ",\"kit\":[" + saw + "," + saw + "," + saw + "," + saw + "," + saw + "," + saw + "," + saw + "," + saw + "]" : ""),
                                            "[{\"id\":\"A\",\"pats\":[0],\"prog\":\"P\"}]", "[{\"scene\":\"A\",\"bars\":4}]",
                                            "[{\"id\":\"P\",\"chords\":[{\"deg\":\"i\",\"beats\":6},{\"deg\":\"VI\",\"q\":\"MAJ7\",\"beats\":2},{\"deg\":\"iv\",\"inv\":1,\"beats\":4},{\"deg\":\"V\",\"q\":\"7\",\"beats\":4,\"tr\":2}]}]");
                int len = 0;
                const Json r = renderPattern(songFromJson(parsed(s)), 0, 0, 4, -1, len);
                const auto want = rendered(r, 4);
                const auto got = playback(rig, s, 0, 4, 0);
                ++total;
                // the same notes; a humanized time may round a hundredth of a step apart, and the last half step is the next bar's
                auto near = [&](std::vector<std::tuple<long, int, int>> a, std::vector<std::tuple<long, int, int>> b) {
                    auto cut = [](std::vector<std::tuple<long, int, int>>& v) { v.erase(std::remove_if(v.begin(), v.end(), [](const auto& x) { return std::get<0>(x) >= 6350; }), v.end()); };
                    cut(a); cut(b);
                    if (a.size() != b.size()) return false;
                    for (size_t i = 0; i < a.size(); ++i)
                        if (std::abs(std::get<0>(a[i]) - std::get<0>(b[i])) > 2 || std::get<1>(a[i]) != std::get<1>(b[i]) || std::get<2>(a[i]) != std::get<2>(b[i])) return false;
                    return true;
                };
                if (near(want, got) && (!got.empty() || m == MG_THIN)) ++agree;
                else {
                    bad += std::string(info.name) + "/" + std::to_string(mode) + " (" + std::to_string(want.size()) + " vs " + std::to_string(got.size()) + ") ";
                    if (std::getenv("S88_DEBUG")) {
                        for (auto& x : want) std::printf("%ld/%d/%d ", std::get<0>(x), std::get<1>(x), std::get<2>(x));
                        std::printf("\n");
                        for (auto& x : got) std::printf("%ld/%d/%d ", std::get<0>(x), std::get<1>(x), std::get<2>(x));
                        std::printf("\n");
                    }
                }
            }
        }
        std::printf("     render == playback: %d of %d (mangle x track mode)%s%s\n", agree, total, bad.empty() ? "" : "; off: ", bad.c_str());
        check(agree == total && total >= 40, "render(t, p) is playback, note for note, for every mangle on every mode it takes, over 4 bars of a 12-step pattern (lanes, RANDOM, a chord sequence)");
    }

    // ---------------------------------------------------------------- JOIN and SPLIT
    {
        auto one = [&](const std::string& mangle, const std::string& notes) {
            const std::string s = arrangement(track(1, "[{\"name\":\"A\",\"len\":16,\"notes\":" + notes + ",\"mangles\":[" + mangle + "]}]"), "[{\"id\":\"A\",\"pats\":[0]}]", "[{\"scene\":\"A\",\"bars\":1}]");
            int len = 0;
            return renderPattern(songFromJson(parsed(s)), 0, 0, 1, -1, len);
        };
        const Json j = one("{\"type\":\"JOIN\",\"p\":{\"gap\":1,\"pitch\":0}}", "[{\"s\":0,\"n\":60,\"l\":1},{\"s\":1,\"n\":60,\"l\":1},{\"s\":3,\"n\":60,\"l\":2},{\"s\":8,\"n\":60,\"l\":1},{\"s\":9,\"n\":62,\"l\":1}]");
        std::string js;
        for (const auto& n : j.items()) js += std::to_string(n["s"].integer()) + ":" + std::to_string(n["n"].integer()) + "x" + std::to_string(n["l"].integer()) + " ";
        std::printf("     JOIN gap 1, same pitch: %s\n", js.c_str());
        check(js == "0:60x5 8:60x1 9:62x1 ", "JOIN ties repeated notes within the gap into one (a different pitch stays)");
        const Json sp = one("{\"type\":\"SPLIT\",\"p\":{\"how\":0,\"count\":4,\"shape\":1,\"gate\":50}}", "[{\"s\":0,\"n\":60,\"l\":8,\"v\":100}]");
        std::string ss;
        for (const auto& n : sp.items()) ss += std::to_string(n["s"].integer()) + ":" + std::to_string(n["v"].integer()) + " ";
        std::printf("     SPLIT 4, falling: %s\n", ss.c_str());
        check(sp.size() == 4 && sp[0]["v"].integer() == 100 && sp[3]["v"].integer() == 50 && sp[1]["s"].integer() == 2, "SPLIT divides a note into repeats, their velocities shaped");
    }

    // ---------------------------------------------------------------- lanes on perform parameters: LOOP, ONCE, PINGPONG
    {
        LaneDef l;
        l.vals = { 0, 10, 20, 30 };
        l.play = LP_ONCE;
        const bool once = laneValue(l, 2, 0, 4) == 20 && laneValue(l, 0, 1, 4) == 30 && laneValue(l, 3, 5, 4) == 30;
        l.play = LP_PINGPONG;
        const bool pp = laneValue(l, 0, 0, 4) == 0 && laneValue(l, 0, 1, 4) == 30 && laneValue(l, 3, 1, 4) == 0 && laneValue(l, 1, 2, 4) == 10;
        check(once && pp, "lane play modes: ONCE holds its last value after the first pass; PINGPONG goes back on odd passes");
        // a cutoff lane: dark on the first half of the bar, bright on the second; the level lane on another track
        auto centroidOf = [&](const std::string& lanes) {
            const std::string s = arrangement(track(1, "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":48,\"l\":16}],\"lanes\":" + lanes + "}]"), "[{\"id\":\"A\",\"pats\":[0]}]", "[{\"scene\":\"A\",\"bars\":1}]");
            rig.studio.setSong(s);
            rig.studio.setTransport(0, 0, 0, 100);
            rig.run(2);
            rig.studio.command({ Command::Play });
            std::vector<float> x;
            for (int b = 0; b < int(2 * SR / BLOCK); ++b) { rig.run(1); x.insert(x.end(), rig.L.begin(), rig.L.end()); }
            rig.studio.command({ Command::Stop });
            rig.run(4);
            auto c = [&](size_t a, size_t b) { // a zero-crossing rate, as a brightness
                double z = 0, e = 0;
                for (size_t i = a + 1; i < b; ++i) { const double d = x[i] - x[i - 1]; z += d * d; e += double(x[i]) * x[i]; }
                return std::sqrt(z / std::max(1e-12, e));
            };
            const size_t h = x.size() / 2;
            return std::make_pair(c(h / 4, h), c(h + h / 4, x.size()));
        };
        const auto cl = centroidOf("[{\"dst\":\"CUTOFF\",\"vals\":[30,-1,-1,-1,-1,-1,-1,-1,120,-1,-1,-1,-1,-1,-1,-1]}]");
        std::printf("     cutoff lane 30 then 120: brightness %.3f then %.3f\n", cl.first, cl.second);
        check(cl.second > cl.first * 2, "a lane on CUTOFF moves the filter step by step");
    }

    // ---------------------------------------------------------------- perform motions, and recordLane's op
    {
        const std::string s = arrangement(track(1, "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":48,\"l\":16}]}]"), "[{\"id\":\"A\",\"pats\":[0]}]", "[{\"scene\":\"A\",\"bars\":1}]");
        rig.studio.setSong(s);
        rig.studio.setTransport(0, 0, 0, 100);
        rig.run(2);
        rig.studio.command({ Command::Play });
        bool h = false;
        rig.studio.call("motion", parsed("[\"t1_level\",[{\"t\":0,\"v\":10},{\"t\":4,\"v\":90}],\"PINGPONG\"]"), h);
        std::vector<float> lv;
        for (int b = 0; b < int(4 * SR / BLOCK); ++b) { rig.run(1); lv.push_back(rig.e().current()->song.tracks[0].level); } // 2 bars: 32 steps
        // at 120 bpm a step is 6000 samples: the motion goes 10 -> 90 over 4 steps, back over 4 ...
        auto at = [&](double step) { return lv[size_t(std::min(double(lv.size() - 1), step * 6000 / BLOCK))]; };
        std::printf("     motion PINGPONG 10..90 over 4 steps: %.0f %.0f %.0f %.0f %.0f\n", at(0.1), at(2), at(4), at(6), at(8));
        const bool moved = at(0.1) < 20 && std::fabs(at(2) - 50) < 8 && at(4) > 82 && std::fabs(at(6) - 50) < 8 && at(8) < 20;
        rig.studio.call("motionStop", parsed("[\"t1_level\"]"), h);
        rig.run(20);
        const float a0 = rig.e().current()->song.tracks[0].level;
        rig.run(100);
        check(moved && rig.e().current()->song.tracks[0].level == a0, "motion(param, points, PINGPONG) plays a gesture in musical time until motionStop");
        rig.studio.command({ Command::Stop });
        rig.run(2);
        const Json op = rig.studio.call("recordLane", parsed("[0,0,\"CUTOFF\",[10,20,30],\"ONCE\"]"), h);
        check(op["op"].str() == "splice" && op["path"].size() == 5 && op["items"][0]["vals"].size() == 16 && op["items"][0]["vals"][2].integer() == 30 &&
              op["items"][0]["play"].str() == "ONCE", "recordLane: an op (splice) adding the lane to the pattern, its values a step each");
    }

    // ---------------------------------------------------------------- chord sequences: beat by beat, spelled
    {
        const std::string pr = "[{\"id\":\"P\",\"name\":\"ANDALUSIAN\",\"chords\":[{\"deg\":\"i\",\"beats\":2},{\"deg\":\"VII\",\"beats\":2},{\"deg\":\"VI\",\"beats\":2},{\"deg\":\"V\",\"q\":\"7\",\"beats\":2}]}]";
        const Song s = songFromJson(parsed(arrangement(track(1, "[{\"name\":\"A\",\"len\":16}]"), "[{\"id\":\"A\",\"pats\":[0],\"prog\":\"P\"}]", "[{\"scene\":\"A\",\"bars\":2}]", pr)));
        const bool beats = chordAt(s, 0, 0).root == 0 && chordAt(s, 0, 1.5).root == 0 && chordAt(s, 0, 2).root == 10 && chordAt(s, 0, 5).root == 8 &&
                           chordAt(s, 0, 7).root == 7 && chordAt(s, 0, 7).n == 4 && chordAt(s, 0, 8).root == 0;
        check(beats, "the chord track, from the scene's sequence (looped)");
        // a FOLLOW line moves with the chords inside the bar
        const std::string pats = "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60},{\"s\":8,\"n\":60},{\"s\":12,\"n\":60}],\"mangles\":[{\"type\":\"FOLLOW\",\"p\":{\"how\":1}}]}]";
        int len = 0;
        const Json r = renderPattern(songFromJson(parsed(arrangement(track(1, pats), "[{\"id\":\"A\",\"pats\":[0],\"prog\":\"P\"}]", "[{\"scene\":\"A\",\"bars\":1}]", pr))), 0, 0, 1, -1, len);
        std::string f;
        for (const auto& n : r.items()) f += std::to_string(n["n"].integer()) + " ";
        std::printf("     FOLLOW (semitones) over i VII VI V7, a chord a half bar: %s\n", f.c_str());
        check(f == "60 58 58 ", "FOLLOW moves with the chord under each note, beat by beat (C, then Bb at beat 3)");
        // half of a 3/4 bar ends inside its second beat: the chord changes there, for a line that follows and for a block struck
        const std::string halves = R"([{"id":"P","chords":[{"deg":"i","beats":1.5},{"deg":"iv","beats":1.5},{"deg":"V","beats":1}]}])";
        auto inHalves = [&](const std::string& notes, const std::string& mangle) {
            const std::string pat = "[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "],\"mangles\":[" + mangle + "]}]";
            const Json got = renderPattern(songFromJson(parsed(arrangement(track(1, pat), R"([{"id":"A","pats":[0],"prog":"P"}])",
                                                                             R"([{"scene":"A","bars":1}])", halves))), 0, 0, 1, -1, len);
            std::string all;
            for (const auto& n : got.items()) all += std::to_string(n["s"].integer()) + ":" + std::to_string(n["n"].integer()) + " ";
            return all;
        };
        const std::string line = inHalves(R"({"s":5,"n":60},{"s":6,"n":60},{"s":7,"n":60},{"s":11,"n":60},{"s":12,"n":60})", R"({"type":"FOLLOW","p":{"how":1}})");
        std::printf("     FOLLOW over i iv in halves of 3/4: %s\n", line.c_str());
        check(line.rfind("5:60 6:65 7:65 11:65 12:", 0) == 0, "a chord that changes inside a beat is followed from there");
        const std::string struck = inHalves("", R"({"type":"PROGRESSION","p":{"style":0}})");
        std::printf("     PROGRESSION over them: %s\n", struck.c_str());
        check(struck.find("0:") == 0 && struck.find(" 6:") != std::string::npos && struck.find(" 8:") == std::string::npos && struck.find(" 12:") != std::string::npos,
              "a block chord is struck where the chord changes, inside a beat too");
        // the keys played by hand over the same halves: what sounds is by the chord of the moment, not by the bar's first
        rig.studio.command({ Command::Locate, 0 }); // (the song from its top: what came before left it further on)
        double gone = 0; // (sixteenths since PLAY: at 120 one is 6000 samples)
        const auto go = [&] { rig.run(1); gone += BLOCK / 6000.0; };
        const auto play = [&] { gone = 0; rig.studio.command({ Command::Play }); };
        const auto until = [&](double at) { while (gone < at) go(); };
        bool did = false;
        const auto key = [&](int n) { // (what one key sounds as, now)
            std::vector<NoteLogEntry> log;
            log.reserve(64);
            rig.e().noteLog = &log;
            rig.studio.call("liveNoteOn", parsed("[0," + std::to_string(n) + ",100]"), did);
            go();
            rig.studio.call("liveNoteOff", parsed("[0," + std::to_string(n) + "]"), did);
            go();
            rig.e().noteLog = nullptr;
            return log.size() == 1 ? log[0].n : -1;
        };
        const std::string follower = R"([{"name":"A","len":16,"notes":[],"mangles":[{"type":"FOLLOW","p":{"how":1}}]}])";
        rig.studio.setSong(arrangement(track(1, follower), R"([{"id":"A","pats":[0],"prog":"P"}])", R"([{"scene":"A","bars":2}])", halves));
        for (const int mode : { 0, 1 }) {
            rig.studio.setTransport(mode, 0, 0, 100);
            rig.run(2);
            play();
            std::string heard;
            for (const double at : { 4.5, 6.5, 8.5, 12.5, 16.5, 22.5 }) { until(at); heard += std::to_string(key(60)) + " "; }
            rig.studio.command({ Command::Stop });
            rig.run(2);
            std::printf("     a key under FOLLOW, %s: %s\n", mode ? "in the song" : "a pattern looping", heard.c_str());
            check(heard == "60 65 65 55 60 65 ", std::string("a key played live follows the chord that sounds now, ") + (mode ? "in the song" : "over a pattern that loops"));
        }
        // a loop that begins at the second bar: its first bar is that bar's scene, for the key and for the chord shown
        rig.studio.setSong(arrangement(track(1, follower), R"([{"id":"A","pats":[0],"prog":"P"},{"id":"B","pats":[0],"prog":"Q"}])",
                                       R"([{"scene":"A","bars":1},{"scene":"B","bars":2}])",
                                       halves.substr(0, halves.size() - 1) + R"(,{"id":"Q","home":{"deg":"i"},"chords":[{"deg":"VII","beats":2.5},{"deg":"iv","beats":5.5}]}])"));
        rig.studio.setTransport(1, 0, 0, 100);
        rig.run(2);
        const_cast<Song&>(rig.e().current()->song).loop[0] = 1; // (no song is read with one: the page has no such loop yet)
        play();
        std::string there;
        for (const double at : { 8.5, 10.5, 17.0, 40.5, 42.5 }) { // (two bars long: from 32 it goes round)
            until(at);
            const Status st = rig.e().status();
            there += std::to_string(st.chordProg) + "." + std::to_string(st.chordIndex) + ":" + std::to_string(key(60)) + " ";
        }
        rig.studio.command({ Command::Stop });
        rig.run(2);
        std::printf("     a loop from bar 2: %s\n", there.c_str());
        check(there == "1.0:58 1.1:65 1.1:65 1.0:58 1.1:65 ", "a loop that begins at bar 2 has that bar's chords under it, each time round");
        // recorded a little before the chord changes: the note is written against the chord it was heard over, and comes back as it was
        for (const char* how : { "SEMITONE", "DEGREE" }) {
            rig.studio.setSong(arrangement(track(1, R"([{"name":"A","len":16,"notes":[]}])", std::string(",\"follow\":\"") + how + "\""),
                                           R"([{"id":"A","pats":[0],"prog":"P"}])", R"([{"scene":"A","bars":1}])", halves));
            rig.studio.setTransport(0, 1, 0, 0);
            rig.run(2);
            play();
            for (const double at : { 5.7, 8.3, 11.7 }) { until(at); key(65); }
            until(17);
            std::vector<NoteLogEntry> log;
            log.reserve(64);
            rig.e().noteLog = &log;
            until(31);
            rig.e().noteLog = nullptr;
            const Json notes = parsed(rig.studio.songJson(false))["tracks"][0]["patterns"][0]["notes"];
            rig.studio.command({ Command::Stop });
            rig.run(2);
            std::string kept, back;
            bool early = notes.size() == 3;
            for (const auto& n : notes.items()) kept += std::to_string(n["s"].integer()) + (n["o"].integer() < 0 ? "" : "+") + std::to_string(n["o"].integer()) + ":" + std::to_string(n["n"].integer()) + " ";
            for (const int k : { 0, 2 }) early = early && notes[size_t(k)]["o"].integer() < -20;
            for (const auto& x : log) back += std::to_string(x.n) + " ";
            std::printf("     65 recorded by hand, %s: written %s, played %s\n", how, kept.c_str(), back.c_str());
            check(early && notes[0]["s"].integer() == 6 && notes[2]["s"].integer() == 12 && back == "65 65 65 ",
                  std::string("a key recorded just before a chord changes inside a beat is heard again as it was played, ") + how);
        }
        // the same for notes already written, a little early or on the change: made to follow, they sound as they did
        for (const int o : { 0, -10 }) {
            const std::string plain = arrangement(track(1, "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":6,\"n\":60,\"l\":1,\"o\":" + std::to_string(o) + "}]}]", ",\"follow\":\"OFF\""),
                                                  R"([{"id":"A","pats":[0],"prog":"P"}])", R"([{"scene":"A","bars":1}])", halves);
            const Json made = adoptFollow(parsed(plain));
            const auto was = playback(rig, plain, 0, 1, 1), now = playback(rig, made.dump(), 0, 1, 1);
            check(made["tracks"][0]["follow"].str() == "DEGREE" && (made["tracks"][0]["patterns"][0]["notes"][0]["n"].integer() == 60) == (o < 0) && was.size() == 1 && was == now,
                  "a note " + std::string(o ? "just before" : "on") + " a change inside a beat sounds the same when its track is made to follow");
        }
        rig.studio.setTransport(0, 0, 0, 100);
        // spelling with voice leading: Am -> F -> C -> G, close and smooth
        int prev[8], np = 0, out[8];
        int moved = 0;
        std::string sp;
        const char* chords[4] = { "{\"root\":\"A\",\"q\":\"MIN\"}", "{\"root\":\"F\",\"q\":\"MAJ\"}", "{\"root\":\"C\",\"q\":\"MAJ\"}", "{\"root\":\"G\",\"q\":\"MAJ\",\"inv\":1}" };
        for (const char* cj : chords) {
            Chord c;
            double b = 4;
            chordFromJson(parsed(cj), 0, "MAJOR", c, b);
            const int n = spellChord(c, prev, np, 48, out);
            for (int i = 1; i < n && np; ++i) { int best = 99; for (int k = 0; k < np; ++k) best = std::min(best, std::abs(out[i] - prev[k])); moved = std::max(moved, best); }
            for (int i = 0; i < n; ++i) sp += std::to_string(out[i]) + (i + 1 < n ? "," : " ");
            np = 0;
            for (int i = 1; i < n; ++i) prev[np++] = out[i];
        }
        std::printf("     Am F C G/B spelled: %s(largest upper-voice move %d)\n", sp.c_str(), moved);
        check(sp.rfind("57,60,64,69 ", 0) == 0 && moved <= 4 && sp.find("59,") != std::string::npos, "spellChord: the bass, close position, then each voice to its nearest");
    }

    // ---------------------------------------------------------------- a MONO slide into a note let go, then a rest
    // (ACID LINE with the ACID mangle's seed 404: its machine line sounded on through OUT, where the track is silent.
    // A slide onto a voice already released kept the released note on the mono key stack, its off long past; this
    // note's off fell back to it and the voice never ended.) The slide still carries the note on.
    {
        const std::string slidePatch = "{\"name\":\"S\",\"algo\":11,\"filter\":0,\"level\":90,\"glideMode\":2,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":600}}]}";
        const std::string pats = "[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":48,\"l\":1},{\"s\":2,\"n\":55,\"l\":1,\"g\":1}]}]";
        const std::string tr = "{\"name\":\"M\",\"mode\":1,\"level\":100,\"pan\":0,\"human\":0,\"patch\":" + slidePatch + ",\"patterns\":" + pats + "}";
        const std::string s = arrangement(tr, "[{\"id\":\"A\",\"name\":\"LINE\",\"pats\":[0]},{\"id\":\"R\",\"name\":\"REST\",\"pats\":[-1]}]",
                                    "[{\"scene\":\"A\",\"bars\":1},{\"scene\":\"R\",\"bars\":3}]");
        rig.studio.setSong(s);
        rig.studio.setTransport(1, 0, 0, 100);
        rig.studio.command({ Command::Stop });
        rig.studio.command({ Command::AllOff });
        rig.run(2);
        rig.studio.command({ Command::Play });
        auto rms = [&](double secs) { double a = 0; long n = 0; for (int b = 0; b < int(secs * SR / BLOCK); ++b) { rig.run(1); for (int i = 0; i < BLOCK; ++i) { a += double(rig.L[size_t(i)]) * rig.L[size_t(i)]; ++n; } } return 10 * std::log10(a / std::max(1L, n) + 1e-20); };
        rms(0.25);
        const double slid = rms(0.25), rest = (rms(5.25), rms(0.5)); // (the slid note; then the REST's last quarter of a bar)
        std::printf("     a slide into a released note: %.1f dB while it slides, %.1f dB at the end of the rest\n", slid, rest);
        check(slid > -40 && rest < -90, "a MONO slide onto a voice let go ends with its note: silent in the next section, where the track rests");
        rig.studio.command({ Command::Stop });
        rig.studio.command({ Command::AllOff });
        rig.run(2);
    }

    // ---------------------------------------------------------------- notes only: the same notes as with the sound
    // (Engine::notesOnly, which the slow checks above play under: no voice rendered, nothing mixed. Every note
    // triggered, as the sound has it: singers, a mono acid line with slides, the chord track, the band and its layers)
    {
        int same = 0, n = 0;
        for (const char* f : { "choir.json", "acid-jam.json", "band-jazz.json", "karaoke-mall.json" }) {
            const Json j = parsed(readFile(ui + "/songs/" + f));
            auto play = [&](bool quiet) {
                rig.studio.setSong(j);
                rig.studio.setTransport(1, 0, 0, 100);
                rig.studio.command({ Command::Stop });
                rig.studio.command({ Command::AllOff });
                rig.run(2);
                std::vector<NoteLogEntry> log;
                log.reserve(40000);
                rig.e().noteLog = &log;
                rig.e().notesOnly = quiet;
                rig.studio.command({ Command::Play });
                rig.run(int(8 * 4 * 60 / j["bpm"].num(120) * SR / BLOCK) + 2);
                rig.e().noteLog = nullptr;
                rig.e().notesOnly = false;
                rig.studio.command({ Command::Stop });
                rig.studio.command({ Command::AllOff });
                rig.run(2);
                std::vector<std::tuple<double, int, int, int, int, int>> out;
                for (const auto& x : log) out.emplace_back(x.pos16, x.t, x.n, x.v, x.flags, x.layer);
                return out;
            };
            const auto loud = play(false), quiet = play(true);
            ++n;
            if (loud == quiet && !loud.empty()) ++same;
            else std::printf("     %s: %zu notes with the sound, %zu notes only\n", f, loud.size(), quiet.size());
        }
        check(same == n, "notes only: 8 bars of " + std::to_string(n) + " demo songs trigger the same notes, at the same places, as with the sound");
    }

    std::printf("%s\n", failures ? "STELLATE 88 ARRANGEMENT TEST FAILED" : "STELLATE 88 ARRANGEMENT TEST PASSED");
    return failures ? 1 : 0;
}
