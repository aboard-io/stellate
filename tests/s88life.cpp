// The automata of a LIFE SUB (docs/machine/song.md 19.2): every run in tests/fixtures/life.json, picture by picture and note
// by note, as the screen's own machine (ui/os/music/automata.js) wrote them; then a song that plays one.
#include "../src/stellate88/Life.h"
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Mangles.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <set>
#include <sstream>
#include <string>
#include <tuple>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
struct Hash { uint32_t h = 2166136261u; void eat(int v) { h = (h ^ uint32_t(v)) * 16777619u; } };

void againstTheScreen() {
    std::ifstream in(S88_LIFE_FIXTURE); std::stringstream all; all << in.rdbuf();
    bool ok = false; const Json j = Json::parse(all.str(), &ok);
    check(ok && j["cases"].size() > 100, "the fixture is there");
    int bad = 0;
    for (size_t i = 0; i < j["cases"].size(); ++i) {
        const Json& c = j["cases"][i]; const Json& l = c["life"]; const Json& v = c["voice"];
        LifeSpec s; s.rule = l["rule"].str(); s.rows = l["rows"].integer(8); s.cols = l["cols"].integer(16); s.wrap = l["wrap"].integer(1); s.fill = l["fill"].integer(30); s.seed = uint32_t(l["seed"].num(1));
        const std::string end = l["end"].str(); s.end = end == "NEW" ? LE_NEW : end == "HOLD" ? LE_HOLD : LE_AGAIN;
        s.drawn = l["cells"].isArray(); for (size_t k = 0; s.drawn && k < l["cells"].size(); ++k) s.cells.push_back(l["cells"][k].integer(0));
        LifeVoice o; o.most = v["most"].integer(4); o.join = v["join"].integer(1); o.v = v["v"].integer(100); o.flat = v["flat"].integer(0); o.fresh = v["fresh"].integer(0);
        bool ended = false; const std::vector<LifePicture> all2 = lifePictures(s, 0, ended);
        const auto run = lifeRun(s, o);
        std::string why = int(all2.size()) == c["length"].integer(0) ? "" : "length " + std::to_string(all2.size()) + " for " + std::to_string(c["length"].integer(0));
        for (int g = 0; g < j["generations"].integer(0) && why.empty(); ++g) {
            const int n = int(all2.size()), at = g < n ? g : s.end == LE_HOLD && ended ? n - 1 : g % n;
            Hash p, q; for (uint8_t x : all2[size_t(at)].cells) p.eat(x); for (uint8_t x : all2[size_t(at)].loud) p.eat(x);
            int from = 0, to = 0; run->range(g, from, to);
            for (int k = from; k < to; ++k) { const LifeNote& e = run->notes[size_t(k)]; q.eat(e.c); q.eat(e.r); q.eat(e.len); q.eat(e.v); }
            if (p.h != uint32_t(c["pictures"][size_t(2 * g)].num(0))) why = "picture " + std::to_string(g);
            else if (q.h != uint32_t(c["pictures"][size_t(2 * g + 1)].num(0))) why = "the notes of picture " + std::to_string(g);
        }
        if (!why.empty()) { ++bad; std::printf("     %s, %d by %d: %s\n", s.rule.c_str(), s.rows, s.cols, why.c_str()); }
    }
    check(bad == 0, "every rule makes the same pictures and the same notes as the screen's machine");
}

constexpr double SR = 48000;
constexpr int BLOCK = 256;
using Hit = std::tuple<long, int, int, int>; // sixteenth, key, velocity, the bar
struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { studio.engine().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
    std::vector<Hit> play(int bars, int mode = 1) {
        studio.setTransport(mode, 0, 0, 100); studio.command({ Command::Stop }); studio.command({ Command::AllOff }); run(2);
        std::vector<NoteLogEntry> log; log.reserve(65536);
        studio.engine().noteLog = &log; studio.command({ Command::Play }); run(int(bars * 2 * SR / BLOCK) + 4);
        studio.engine().noteLog = nullptr; studio.command({ Command::Stop }); run(2);
        std::vector<Hit> o;
        for (const auto& x : log) if (x.pos16 < bars * 16 - 0.005) { const long at = std::lround(x.pos16); o.emplace_back(at, x.n, x.v, int(at / 16)); }
        std::sort(o.begin(), o.end());
        return o;
    }
};
const std::string patch = "{\"name\":\"P\",\"algo\":11,\"filter\":1,\"cut\":90,\"level\":90,\"ops\":[{\"type\":\"OSC\",\"wave\":2,\"level\":100,\"env\":{\"a\":1,\"d\":200,\"s\":80,\"r\":40}}]}";
// a pattern of 16 steps in C MINOR whose keys C4 to C5 are a LIFE SUB (8 rows), and a B pattern with one note
std::string song(const std::string& life, const std::string& sections, int s = 0, int len = 16) {
    return "{\"v\":3,\"name\":\"T\",\"seed\":7,\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":100,\"human\":0,\"follow\":\"OFF\",\"patch\":" + patch +
           ",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[],\"subs\":[{\"type\":\"LIFE\",\"s\":" + std::to_string(s) + ",\"len\":" + std::to_string(len) + ",\"lo\":60,\"hi\":72,\"sel\":0,\"vars\":[{\"rep\":1,\"notes\":[]}],\"life\":" + life + "}]},"
           "{\"name\":\"B\",\"len\":16,\"notes\":[{\"s\":0,\"n\":40,\"l\":1,\"v\":100}]}]}],"
           "\"scenes\":[{\"id\":\"a\",\"name\":\"A\",\"pats\":[0]},{\"id\":\"b\",\"name\":\"B\",\"pats\":[1]}],\"sections\":[" + sections + "],\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
// what the machine says picture g is, from step `at` of the song on
void picture(std::vector<Hit>& o, const LifeSpec& s, const LifeVoice& v, int g, long at, int step = 1) {
    static const int keys[8] = { 60, 62, 63, 65, 67, 68, 70, 72 };
    bool ended = false; const auto all = lifePictures(s, 0, ended);
    std::vector<LifeNote> n; lifeNotes(all[size_t(g) % all.size()], s.rows, s.cols, v, n);
    for (const LifeNote& e : n) o.emplace_back(at + e.c * step, keys[e.r], e.v, int((at + e.c * step) / 16));
}
std::string both(const std::vector<Hit>& a, const std::vector<Hit>& b) { return " (" + std::to_string(a.size()) + " notes, for " + std::to_string(b.size()) + ")"; }

void inASong() {
    Rig rig;
    const std::string life = "{\"rule\":\"B2/S/C3\",\"seed\":5,\"fill\":25,\"most\":3}";
    LifeSpec s; s.rule = "B2/S/C3"; s.seed = 5; s.fill = 25; s.rows = 8; s.cols = 16;
    LifeVoice v; v.most = 3;
    const std::string sections = "{\"scene\":\"a\",\"bars\":3},{\"scene\":\"b\",\"bars\":1},{\"scene\":\"a\",\"bars\":2}";
    rig.studio.setSong(song(life, sections));
    std::vector<Hit> want;
    for (int g = 0; g < 3; ++g) picture(want, s, v, g, g * 16);
    want.emplace_back(48, 40, 100, 3);
    for (int g = 3; g < 5; ++g) picture(want, s, v, g, (g + 1) * 16);
    for (int g = 0; g < 2; ++g) picture(want, s, v, g, (g + 6) * 16);
    std::sort(want.begin(), want.end());
    const auto a = rig.play(8);
    check(a == want, "a new picture every pass, going on in the next section, and the first again when the song starts again" + both(a, want));
    check(rig.play(8) == a, "stopped and played again: the same notes");
    Rig other; other.studio.setSong(song(life, sections));
    check(other.play(8) == a, "another engine: the same notes");
    want.clear(); for (int g = 0; g < 6; ++g) picture(want, s, v, g, g * 16);
    std::sort(want.begin(), want.end());
    const auto loop = rig.play(6, 0);
    check(loop == want, "one scene looping: a new picture every pass" + both(loop, want));
    { // what the pattern renders
        const Song q = songFromJson([&] { bool ok = false; return Json::parse(song(life, sections), &ok); }());
        int len = 0; std::vector<Hit> r;
        const Json notes = renderPattern(q, 0, 0, 6, 0, len);
        for (const auto& n : notes.items()) r.emplace_back(n["s"].integer(), n["n"].integer(), n["v"].integer(), n["s"].integer() / 16);
        std::sort(r.begin(), r.end());
        check(r == want, "what the pattern renders is what plays");
    }
    // every 2 passes, columns of 2 steps, from step 8
    s.cols = 4; want.clear(); for (int g = 0; g < 4; ++g) picture(want, s, v, g / 2, g * 16 + 8, 2);
    std::sort(want.begin(), want.end());
    rig.studio.setSong(song("{\"rule\":\"B2/S/C3\",\"seed\":5,\"fill\":25,\"most\":3,\"every\":2,\"step\":2}", "{\"scene\":\"a\",\"bars\":4}", 8, 8));
    const auto two = rig.play(4);
    check(two == want && !want.empty(), "a picture for two passes, a column for two steps, part of a pattern" + both(two, want));
    { // five of the scale's notes: C MINOR's are C Eb F G Bb
        rig.studio.setSong(song("{\"rule\":\"B2/S/C3\",\"seed\":5,\"fill\":40,\"most\":16,\"keys\":\"FIVE\"}", sections));
        std::set<int> keys; for (const Hit& h : rig.play(3)) keys.insert(std::get<1>(h));
        check(keys == std::set<int>{ 60, 63, 65, 67, 70, 72 }, "FIVE: five notes of the scale");
    }
    rig.studio.setSong(song("{\"rule\":\"nonsense\",\"seed\":-4,\"cells\":[99999999,-3],\"most\":0}", sections));
    rig.play(1); check(true, "nonsense does no harm");
}
} // namespace

int main() {
    againstTheScreen();
    inASong();
    std::printf(failures ? "%d FAILED\n" : "all ok\n", failures);
    return failures ? 1 : 0;
}
