// NET (src/stellate88/Net.h): Neural 9's graph played through the engine: a song, MIDI, blocks of any size.
//   every shipped patch sounds, is finite, allocates nothing; the same whatever the block's size
//   shared units: a crowd's notes let go, the open strings ring on
//   a song edited under a sounding note: numbers, cables, units; no click, nothing allocated, the string not struck again
//   a mono slur goes on; pressure and a bend reach the patch; a broken patch is refused in words
//   build/s88net [name]
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Net.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <sstream>
#include <new>
#include <string>
#include <vector>

static std::atomic<bool> guarded { false };
static std::atomic<long> allocations { 0 };
void* operator new(std::size_t n) { if (guarded.load(std::memory_order_relaxed)) allocations.fetch_add(1); if (void* p = std::malloc(n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[](std::size_t n) { return operator new(n); }
static std::atomic<long> frees { 0 };
void operator delete(void* p) noexcept { if (p && guarded.load(std::memory_order_relaxed)) frees.fetch_add(1); std::free(p); }
void operator delete[](void* p) noexcept { operator delete(p); }
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }
void operator delete[](void* p, std::size_t) noexcept { operator delete(p); }

using namespace s88;
namespace {
int failures = 0;
constexpr double SR = 48000;
void check(bool ok, const std::string& w) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", w.c_str()); if (!ok) ++failures; }
std::string num(double v) { char b[32]; std::snprintf(b, sizeof b, "%.4g", v); return b; }
std::string song(int wave, const std::string& net, int mode = 0, const std::string& more = "") {
    return "{\"v\":3,\"name\":\"N\",\"bpm\":120,\"key\":0,\"scale\":\"MINOR\",\"master\":100,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"T\",\"mode\":" + std::to_string(mode) + ",\"level\":100,\"pan\":0,\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\",\"algo\":11,\"level\":80,\"filter\":{\"type\":\"OFF\"},\"ops\":[{\"type\":\"NET\",\"wave\":" + std::to_string(wave) + ",\"level\":100,\"pos\":0,\"posY\":0,\"posZ\":0" + (net.empty() ? "" : ",\"net\":" + net) + more +
           "},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mod\":[]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"fx\":[{\"type\":\"HALL\",\"ret\":0},{\"type\":\"ECHO\",\"ret\":0},{\"type\":\"ENSEMBLE\",\"ret\":0}]}";
}
struct Rig {
    Studio st; std::vector<float> y; std::vector<MidiEvent> ev;
    explicit Rig(const std::string& s, int most = 512) { st.engine().prepare(SR, most); st.setSong(s); }
    void midi(int a, int b, int c) { ev.push_back({ 0, uint8_t(a), uint8_t(b), uint8_t(c) }); }
    void run(double secs, int block = 256) {
        std::vector<float> L(size_t(block), 0.f), R(size_t(block), 0.f);
        for (long left = long(secs * SR); left > 0; left -= block) {
            const int n = int(std::min(long(block), left));
            guarded = true; st.engine().process(L.data(), R.data(), nullptr, n, ev.data(), int(ev.size())); guarded = false; st.idle();
            ev.clear();
            for (int i = 0; i < n; ++i) y.push_back(.5f * (L[size_t(i)] + R[size_t(i)]));
        }
    }
};
double rms(const std::vector<float>& a, double f, double t) { double s = 0; long n = 0; for (long i = long(f * SR); i < long(t * SR) && i < long(a.size()); ++i) { s += double(a[size_t(i)]) * a[size_t(i)]; ++n; } return std::sqrt(s / double(std::max(1l, n))); }
// the largest third difference in a stretch: a click is large in it, a tone is not
double edge(const std::vector<float>& a, double f, double t) { double m = 0; for (long i = std::max(3l, long(f * SR)); i < long(t * SR) && i < long(a.size()); ++i) { const size_t k = size_t(i); m = std::max(m, std::fabs(double(a[k]) - 3. * a[k - 1] + 3. * a[k - 2] - a[k - 3])); } return m; }
bool finite(const std::vector<float>& a) { for (float x : a) if (!std::isfinite(x)) return false; return true; }

void shipped() {
    std::printf("-- shipped\n");
    for (int i = 0; i < graph::libraryCount(); ++i) {
        const auto c = graph::check(graph::libraryText(i));
        if (!c.ok) { check(false, "patch " + std::to_string(i) + ": " + c.why); continue; }
        Rig a(song(i, "")); a.run(.05); allocations = frees = 0;
        a.midi(0x90, 57, 100); a.run(.6); a.midi(0x80, 57, 0); a.run(.4);
        Rig b(song(i, "")); b.run(.05); b.midi(0x90, 57, 100); b.run(.6, 480); b.midi(0x80, 57, 0); b.run(.4, 480);
        double most = 0; for (float x : a.y) most = std::max(most, double(std::fabs(x)));
        check(finite(a.y) && rms(a.y, .2, .6) > 1e-4 && most < 1.2, std::string(Json::parse(graph::libraryText(i))["name"].str("")) + ": level " + num(rms(a.y, .2, .6)) + ", peak " + num(most) + ", " + std::to_string(c.prog->cost) + " slots, " + std::to_string(allocations) + " allocated, " + std::to_string(frees) + " freed");
        check(allocations == 0 && frees == 0, "  and nothing is allocated or freed");
        check(std::fabs(rms(b.y, .2, .6) / rms(a.y, .2, .6) - 1) < .12, "  in blocks of 480 as in blocks of 256: level " + num(rms(b.y, .2, .6)));
    }
}
void shared() {
    std::printf("-- shared\n");
    Rig r(song(2, "")); r.run(.05);
    for (int k : { 48, 55, 60 }) r.midi(0x90, k, 110);
    r.run(1); for (int k : { 48, 55, 60 }) r.midi(0x80, k, 0);
    r.run(2);
    const double on = rms(r.y, .5, 1), ring = rms(r.y, 1.6, 2);
    check(ring > on * .003, "a crowd let go, the piano's open strings ring on: " + num(on) + " then " + num(ring) + " and " + num(rms(r.y, 2.6, 3)));
    for (double t = 1; t < 3; t += .2) std::printf(" %.2g", rms(r.y, t, t + .2)); std::printf("\n");
}
void edited() {
    std::printf("-- edited\n");
    const std::string a = R"({"v":2,"slots":[{"unit":"bow"},{"unit":"string"}],"joints":[["bow.hair","string.contact"]]})";
    const std::string louder = R"({"v":2,"slots":[{"unit":"bow"},{"unit":"string","level":0.6}],"joints":[["bow.hair","string.contact"]]})";
    const std::string more = R"({"v":2,"slots":[{"unit":"bow"},{"unit":"string"},{"unit":"osc","level":0.2}],"cables":[["osc","string.level",0.2]],"joints":[["bow.hair","string.contact"]]})";
    const std::string held = R"({"v":2,"slots":[{"unit":"crowd","level":0.5},{"unit":"open_strings"}],"joints":[["crowd.air","open_strings.bridge","turn"]]})";
    const std::string held2 = R"({"v":2,"slots":[{"unit":"crowd","level":0.5},{"unit":"open_strings"},{"unit":"osc","level":0.1}],"joints":[["crowd.air","open_strings.bridge","turn"]]})";
    const struct { const char* what; std::string from, to; } cases[] = { { "a level", a, louder }, { "a unit and a cable more", a, more }, { "a unit and a cable fewer", more, a }, { "a unit more beside shared strings", held, held2 }, { "the same patch back", held2, held } };
    for (const auto& c : cases) {
        Rig r(song(0, c.from)); r.run(.05); r.midi(0x90, 45, 100); r.run(1.2);
        r.st.setSong(song(0, c.to)); allocations = frees = 0; r.run(.8);
        const double before = std::max(edge(r.y, .8, 1.2), edge(r.y, 1.6, 2)), at = edge(r.y, 1.24, 1.32), was = rms(r.y, .9, 1.2), is = rms(r.y, 1.24, 1.34);
        check(finite(r.y) && is > was * .3 && at < 4 * before + 1e-4 && allocations == 0 && frees == 0, std::string(c.what) + ": level " + num(was) + " to " + num(is) + ", edges " + num(before) + " and " + num(at) + ", " + std::to_string(allocations) + " allocated, " + std::to_string(frees) + " freed");
    }
}
void rested() { // another sound chosen on a track whose shared instrument has long gone quiet: it is heard at once
    std::printf("-- rested\n");
    const std::string one = R"({"v":2,"slots":[{"name":"touch","unit":"PHYS:TONEWHEEL","level":0},{"name":"speaker","unit":"fx:ROTARY","set":{"mix":100}}],"cables":[["touch.sound","speaker.left",1],["touch.sound","speaker.right",1]]})";
    const std::string two = R"({"v":2,"slots":[{"name":"touch","unit":"GUITAR:ELECTRIC","level":0},{"name":"amp","unit":"fx:AMP","level":0.5,"set":{"mix":100}}],"cables":[["touch.sound","amp.left",2.5]]})";
    for (double rest : { .3, 3. }) {
        Rig r(song(0, one)); r.run(.05); r.midi(0x90, 48, 100); r.run(.5); r.midi(0x80, 48, 0); r.run(rest);
        r.st.setSong(song(0, two)); r.run(.1); const double at = double(r.y.size()) / SR;
        r.midi(0x90, 48, 100); r.run(.8);
        check(finite(r.y) && rms(r.y, .1, .5) > 1e-3 && rms(r.y, at + .1, at + .8) > 1e-3, "after " + num(rest) + " s of rest: " + num(rms(r.y, .1, .5)) + ", then the other sound: " + num(rms(r.y, at + .1, at + .8)));
    }
}
void played() {
    std::printf("-- played\n");
    const std::string p = R"({"v":2,"slots":[{"unit":"osc","level":0}],"cables":[["note.press","osc.level",0.5]]})";
    Rig r(song(0, p)); r.run(.05); r.midi(0x90, 57, 100); r.run(.3); const double none = rms(r.y, .2, .3);
    r.midi(0xD0, 127, 0); r.run(.3);
    check(none < 1e-5 && rms(r.y, .5, .65) > .01, "pressure reaches the patch: " + num(none) + " then " + num(rms(r.y, .5, .65)));
    Rig m(song(0, "", 1)); m.run(.05); m.midi(0x90, 57, 100); m.run(1.5); m.midi(0x90, 59, 100); m.run(.5);
    double low = 1e9; for (double t = 1.52; t < 1.75; t += .02) low = std::min(low, rms(m.y, t, t + .03));
    check(low > .3 * rms(m.y, 1.2, 1.5), "a mono slur goes on: " + num(rms(m.y, 1.2, 1.5)) + ", the least after it " + num(low));
    { // an operator with nothing but its type sounds, soon, and follows the key
        double at[2]; int i = 0;
        for (int v : { 20, 127 }) { Rig b(song(0, "")); b.run(.05); b.midi(0x90, 57, v); b.run(.8); at[i++] = rms(b.y, .5, .8); if (v == 127) check(rms(b.y, .1, .2) > 5e-3, "the plain operator speaks within a tenth of a second: " + num(rms(b.y, .1, .2))); }
        check(at[1] > 1.5 * at[0], "a harder key is louder: " + num(at[0]) + " then " + num(at[1]));
    }
    bool h = false; const Json bad = m.st.call("net.check", Json::parse(R"([{"net":{"v":2,"slots":[{"unit":"harp"}]}}])"), h);
    check(h && bad["ok"].integer(1) == 0 && !bad["why"].str("").empty(), "a patch that cannot be played is refused: " + bad["why"].str(""));
    Rig q(song(0, R"({"v":2,"slots":[{"unit":"harp"}]})")); q.midi(0x90, 57, 100); q.run(.2);
    check(finite(q.y) && rms(q.y, 0, .2) < 1e-6, "and in a song it is silent");
    Rig s(song(0, "")); s.run(.05); for (int i = 0; i < 40; ++i) { s.midi(0x90, 40 + i, 100); s.run(.02); } s.run(.2);
    check(finite(s.y), "forty notes on it, stolen from each other");
}
void guide() { // the patches in docs/MODELLER-GUIDE.md play as written
    std::printf("-- guide\n");
    std::ifstream f("docs/MODELLER-GUIDE.md"); std::stringstream ss; ss << f.rdbuf(); const std::string t = ss.str(); int n = 0;
    for (size_t at = 0; (at = t.find("```json\n", at)) != std::string::npos; ++n) {
        at += 8; const std::string j = t.substr(at, t.find("```", at) - at);
        const auto c = graph::check(j); Rig r(song(0, j)); r.run(.05); r.midi(0x90, 57, 100); r.run(.6);
        check(c.ok && finite(r.y) && rms(r.y, .3, .6) > 1e-3, "example " + std::to_string(n + 1) + ": level " + num(rms(r.y, .3, .6)) + " " + c.why);
    }
    check(n >= 2, "the guide has its examples");
}
} // namespace
// a patch hears the song's beat: a level that rises over each beat, at two tempos, played and stopped, a voice's unit and
// the instrument's
void beat() {
    std::printf("-- the song's beat\n");
    for (const char* life : { "note", "instrument" }) for (int bpm : { 120, 60 }) for (int playing = 0; playing < 2; ++playing) {
        // (an instrument's unit sounds while a voice plays it: here the crowd that is held to the strings)
        const bool all = std::string(life) == "instrument";
        std::string text = song(0, all ? R"({"v":2,"slots":[{"unit":"crowd","level":0},{"unit":"open_strings","level":0},{"unit":"osc","life":"instrument","level":0}],"cables":[["song.beat","osc.level",1]],"joints":[["crowd.air","open_strings.bridge"]]})"
                                       : R"({"v":2,"slots":[{"unit":"osc","level":0}],"cables":[["song.beat","osc.level",1]]})");
        text.replace(text.find("\"bpm\":120"), 9, "\"bpm\":" + std::to_string(bpm));
        Rig r(text); if (playing) r.st.engine().play();
        r.midi(0x90, 57, 100); r.run(4.1);
        const double b = 60. / bpm; double low = 0, high = 1e9; // (the quiet after each beat, the loud before the next)
        for (double t = 2; t + b <= 4; t += b) { low = std::max(low, rms(r.y, t + .1 * b, t + .2 * b)); high = std::min(high, rms(r.y, t + .8 * b, t + .9 * b)); }
        check(finite(r.y) && high > 1e-3 && low < .4 * high, std::string(life) + ", " + std::to_string(bpm) + (playing ? ", playing" : ", stopped") + ": " + num(low) + " after a beat, " + num(high) + " before the next");
    }
}

int main(int argc, char** argv) {
    const std::string only = argc > 1 ? argv[1] : "";
    const std::pair<const char*, void (*)()> all[] = { { "shipped", shipped }, { "shared", shared }, { "edited", edited }, { "rested", rested }, { "played", played }, { "guide", guide }, { "beat", beat } };
    for (const auto& a : all) if (std::string(a.first).find(only) != std::string::npos) a.second();
    std::printf(failures ? "%d FAILED\n" : "NET TEST PASSED\n", failures);
    return failures != 0;
}
