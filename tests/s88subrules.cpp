// The lines and the groups of a SUB (docs/machine/song.md 19.1): which of a variant's notes play on each pass. Checks each
// rule on what the pattern renders, that an engine playing live plays the same notes, and that a song read twice does.
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <functional>
#include <map>
#include <set>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) { std::printf("bad json: %.200s\n", s.c_str()); ++failures; } return j; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;
const std::string patch = "{\"name\":\"P\",\"algo\":11,\"filter\":1,\"cut\":90,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]}";
// one SUB over the whole pattern of 16 steps, whose shown variant is `notes`
std::string song(const std::string& notes, const std::string& groups = "[]", const std::string& more = "", int rep = 1) {
    return "{\"v\":3,\"name\":\"T\",\"seed\":7,\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"human\":0,\"follow\":\"OFF\",\"patch\":" + patch +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "],\"subs\":[{\"type\":\"LINKS\",\"s\":0,\"len\":16,\"lo\":0,\"hi\":127,\"sel\":0,\"vars\":[{\"rep\":" + std::to_string(rep) + ",\"notes\":[],\"groups\":" + groups + "}" + more + "]}]}]}],"
           "\"scenes\":[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":64}],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string note(int s, int n, const std::string& extra = "", int p = 100) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":1,\"v\":100,\"p\":" + std::to_string(p) + (extra.empty() ? "" : "," + extra) + "}"; }
std::string line(int from, const char* when, const char* then) { return "{\"from\":" + std::to_string(from) + ",\"when\":\"" + when + "\",\"then\":\"" + then + "\"}"; }

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { studio.engine().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
};
using Passes = std::vector<std::set<int>>; // the keys each pass plays
Passes played(Rig& rig, const std::string& s, int bars) {
    rig.studio.setSong(s); rig.studio.setTransport(1, 0, 0, 100);
    rig.studio.command({ Command::Stop }); rig.studio.command({ Command::AllOff }); rig.run(2);
    std::vector<NoteLogEntry> log; log.reserve(65536);
    rig.studio.engine().noteLog = &log; rig.studio.command({ Command::Play });
    rig.run(int(bars * 2 * SR / BLOCK) + 4);
    rig.studio.engine().noteLog = nullptr; rig.studio.command({ Command::Stop }); rig.run(2);
    Passes o{ size_t(bars) };
    for (const auto& x : log) { const long b = std::lround(std::floor(x.pos16 / 16 + 1e-3)); if (x.t == 0 && b >= 0 && b < bars) o[size_t(b)].insert(x.n); }
    return o;
}
int count(const Passes& p, int n) { return int(std::count_if(p.begin(), p.end(), [&](const std::set<int>& x) { return x.count(n) != 0; })); }
bool every(const Passes& p, const std::function<bool(const std::set<int>&)>& f) { return std::all_of(p.begin(), p.end(), f); }
} // namespace

int main() {
    Rig rig;
    const int N = 48;
    { // the four lines, from a note that plays half the time to one that never would, or always would
        const auto a = [&](const char* when, const char* then, int p) { return played(rig, song(note(0, 60, "\"id\":1", 50) + "," + note(4, 64, "\"lines\":[" + line(1, when, then) + "]", p)), N); };
        auto x = a("PLAYS", "PLAY", 0);
        check(count(x, 60) > 10 && count(x, 60) < 38, "the source plays about half the passes: " + std::to_string(count(x, 60)) + " of 48");
        check(every(x, [](const auto& s) { return s.count(60) == s.count(64); }), "PLAYS, PLAY: a silent note plays exactly when its source does");
        x = a("PLAYS", "STOP", 100); check(every(x, [](const auto& s) { return s.count(60) != s.count(64); }), "PLAYS, STOP: it rests exactly when its source plays");
        x = a("RESTS", "PLAY", 0); check(every(x, [](const auto& s) { return s.count(60) != s.count(64); }), "RESTS, PLAY: it plays exactly when its source rests");
        x = a("RESTS", "STOP", 100); check(every(x, [](const auto& s) { return s.count(60) == s.count(64); }), "RESTS, STOP: it rests exactly when its source rests");
    }
    { // STOP wins over PLAY; a chain passes it on, whatever order the notes are written in
        auto x = played(rig, song(note(0, 60, "\"id\":1") + "," + note(2, 62, "\"id\":2") + "," + note(4, 64, "\"lines\":[" + line(1, "PLAYS", "PLAY") + "," + line(2, "PLAYS", "STOP") + "]")), 4);
        check(count(x, 64) == 0 && count(x, 60) == 4, "one line plays it and one stops it: it rests");
        x = played(rig, song(note(8, 67, "\"lines\":[" + line(2, "PLAYS", "PLAY") + "]", 0) + "," + note(4, 64, "\"id\":2,\"lines\":[" + line(1, "PLAYS", "PLAY") + "]", 0) + "," + note(0, 60, "\"id\":1", 50)), N);
        check(count(x, 60) > 0 && every(x, [](const auto& s) { return s.count(60) == s.count(64) && s.count(64) == s.count(67); }), "a chain of three goes all the way");
        x = played(rig, song(note(4, 64, "\"lines\":[" + line(1, "PLAYS", "PLAY") + "]", 0) + "," + note(4, 60, "\"id\":1", 50)), N);
        check(every(x, [](const auto& s) { return s.count(60) == s.count(64); }), "two notes on one step: the source is decided first");
        x = played(rig, song(note(4, 64, "\"lines\":[" + line(9, "RESTS", "PLAY") + "]", 0)), 4);
        check(count(x, 64) == 0, "a line from a note that is not there does nothing");
    }
    { // a line back in time reads the pass before; a circle is no trouble
        auto x = played(rig, song(note(8, 60, "\"id\":1", 50) + "," + note(0, 64, "\"lines\":[" + line(1, "PLAYS", "PLAY") + "]", 0)), N);
        bool ok = x[0].count(64) == 0;
        for (size_t k = 1; k < x.size(); ++k) ok = ok && x[k].count(64) == x[k - 1].count(60);
        check(ok, "a line from a later note counts on the next pass");
        x = played(rig, song(note(0, 60, "\"id\":1,\"lines\":[" + line(1, "PLAYS", "STOP") + "]")), 8);
        ok = true; for (size_t k = 0; k < x.size(); ++k) ok = ok && int(x[k].count(60)) == int(k % 2 == 0);
        check(ok, "a note that stops itself plays every other pass");
        x = played(rig, song(note(0, 60, "\"id\":1,\"lines\":[" + line(2, "PLAYS", "PLAY") + "]", 0) + "," + note(0, 64, "\"id\":2,\"lines\":[" + line(1, "RESTS", "PLAY") + "]", 0)), 8);
        check(count(x, 64) > 0 && count(x, 60) > 0, "two notes in a circle on one step settle");
    }
    const auto four = [&](const std::string& how, int n, const std::vector<int>& p = { 100, 100, 100, 100 }) {
        std::string s;
        for (int i = 0; i < 4; ++i) s += (i ? "," : "") + note(i * 4, 60 + i, "\"group\":1,\"place\":" + std::to_string((i * 3) % 4 + 1), p[size_t(i)]); // places 1 4 3 2
        return song(s + "," + note(1, 40), "[{\"how\":\"" + how + "\",\"n\":" + std::to_string(n) + "}]");
    };
    { // the groups
        auto x = played(rig, four("RANDOM", 1), N);
        check(every(x, [](const auto& s) { return s.size() == 2 && s.count(40); }), "RANDOM: one of the four a pass, and the note outside the group always");
        check(count(x, 60) > 3 && count(x, 61) > 3 && count(x, 62) > 3 && count(x, 63) > 3, "RANDOM: each has its share");
        x = played(rig, four("RANDOM", 2), N); check(every(x, [](const auto& s) { return s.size() == 3; }), "RANDOM, 2: two different ones a pass");
        x = played(rig, four("RANDOM", 1, { 100, 0, 100, 10 }), 64);
        check(count(x, 61) == 0 && count(x, 63) < count(x, 60), "RANDOM: a note's chance is its weight, and 0 is never picked");
        x = played(rig, four("IN TURN", 1), 8);
        const int want[4] = { 60, 63, 62, 61 };
        bool ok = true; for (size_t k = 0; k < 8; ++k) ok = ok && x[k].size() == 2 && x[k].count(want[k % 4]);
        check(ok, "IN TURN: one a pass, in the order of their places");
        x = played(rig, four("SHUFFLE", 1), N);
        ok = true; std::set<std::vector<int>> orders;
        for (size_t k = 0; k + 4 <= x.size(); k += 4) { std::set<int> all; std::vector<int> o; for (size_t q = 0; q < 4; ++q) for (int n : x[k + q]) if (n >= 60) { all.insert(n); o.push_back(n); } ok = ok && all.size() == 4; orders.insert(o); }
        check(ok && orders.size() > 3, "SHUFFLE: each once before any comes again, in " + std::to_string(orders.size()) + " orders of 12");
    }
    { // IN TURN counts the passes of its own variant
        const std::string b = ",{\"rep\":1,\"notes\":[" + note(0, 50) + "]}";
        const auto x = played(rig, song(note(0, 60, "\"group\":1,\"place\":1") + "," + note(0, 61, "\"group\":1,\"place\":2") + "," + note(0, 62, "\"group\":1,\"place\":3"), "[{\"how\":\"IN TURN\",\"n\":1}]", b, 2), 9);
        const int want[9] = { 60, 61, 50, 62, 60, 50, 61, 62, 50 };
        bool ok = true; for (size_t k = 0; k < 9; ++k) ok = ok && x[k] == std::set<int>{ want[k] };
        check(ok, "IN TURN goes on where it stopped when its variant comes round again");
    }
    { // the same every time, and the same rendered as played
        const std::string s = four("RANDOM", 2);
        const auto a = played(rig, s, N), b = played(rig, s, N);
        Rig other; const auto c = played(other, s, N);
        check(a == b && a == c, "the same song plays the same notes again, on another engine too");
        Song q = songFromJson(parsed(s));
        Passes r{ size_t(N) };
        int len = 0;
        const Json notes = renderPattern(q, 0, 0, N, 0, len);
        for (const auto& n : notes.items()) r[size_t(n["s"].integer() / 16)].insert(n["n"].integer());
        check(r == a, "what the pattern renders is what plays");
    }
    std::printf(failures ? "%d FAILED\n" : "all passed\n", failures);
    return failures ? 1 : 0;
}
