// The Drone Lab's instrument (src/stellate88/Drone.h) through the engine.
//   sound: it sounds while a key is held, dies away after, and is the same whatever the block's size
//   lines: a feedback line, an insert's line, an LFO and a loop of inserts each change the sound
//   wild: settings and lines thrown at random, changed under the note: finite, limited, never stuck, nothing allocated
//   build/s88drone [sound | lines | wild SEEDS]
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Drone.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <string>
#include <vector>

#if !defined(__SANITIZE_ADDRESS__) && !(defined(__has_feature) && __has_feature(address_sanitizer))
static std::atomic<bool> guarded { false };
static std::atomic<long> allocations { 0 };
void* operator new(std::size_t n) { if (guarded.load(std::memory_order_relaxed)) allocations.fetch_add(1); if (void* p = std::malloc(n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[](std::size_t n) { return operator new(n); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }
#else
static bool guarded; static long allocations;
#endif

using namespace s88;
namespace {
int failures = 0;
constexpr double SR = 48000;
void check(bool ok, const std::string& w) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", w.c_str()); if (!ok) ++failures; }
std::string n2(double v) { char b[32]; std::snprintf(b, sizeof b, "%.5g", v); return b; }
std::string quoted(const std::string& s) { std::string o = "\""; for (char c : s) { if (c == '"' || c == '\\') o += '\\'; o += c; } return o + '"'; }
std::string song(const std::string& drone) {
    return "{\"v\":3,\"name\":\"D\",\"bpm\":120,\"key\":0,\"scale\":\"CHROMATIC\",\"master\":100,\"machine\":{\"dac\":\"CLEAN\"},\"tracks\":[{\"name\":\"T\",\"mode\":1,\"level\":80,\"pan\":0,\"sends\":[0,0,0],\"follow\":\"OFF\",\"inserts\":[{\"type\":\"USER\",\"p\":[50,50,50,50,50,50,50,50],\"mix\":100,\"on\":1,\"drone\":" + quoted(drone) +
           "}],\"patch\":{\"name\":\"P\",\"level\":0,\"filter\":{\"type\":\"OFF\"},\"ops\":[{\"type\":\"OSC\",\"level\":0,\"env\":{\"a\":0,\"d\":100,\"s\":100,\"r\":1400}},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}],\"mod\":[]},\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}],\"scenes\":[{\"id\":\"s1\",\"pats\":[0]}],\"sections\":[{\"scene\":\"s1\",\"bars\":1}],\"fx\":[{\"type\":\"OFF\",\"ret\":0},{\"type\":\"OFF\",\"ret\":0},{\"type\":\"OFF\",\"ret\":0}]}";
}
struct Rig {
    Studio st; std::vector<float> l, r; std::vector<MidiEvent> ev;
    explicit Rig(const std::string& d) { st.engine().prepare(SR, 512); st.setSong(song(d)); }
    void key(bool on, int note = 45) { ev.push_back({ 0, uint8_t(on ? 0x90 : 0x80), uint8_t(note), 100 }); }
    void set(const std::string& d) { bool ok = false; st.setValues(Json::parse("[[[\"tracks\",0,\"inserts\",0,\"drone\"]," + quoted(d) + "]]", &ok)); }
    void run(double secs, int block = 128) {
        std::vector<float> L(size_t(block), 0.f), R(size_t(block), 0.f);
        for (long left = long(secs * SR); left > 0; left -= block) {
            const int n = int(std::min(long(block), left));
            guarded = true; st.engine().process(L.data(), R.data(), nullptr, n, ev.data(), int(ev.size())); guarded = false; st.idle(); ev.clear();
            l.insert(l.end(), L.begin(), L.begin() + n); r.insert(r.end(), R.begin(), R.begin() + n);
        }
    }
};
double rms(const std::vector<float>& a, double f, double t) { double s = 0; long n = 0; for (size_t i = size_t(f * SR); i < size_t(t * SR) && i < a.size(); ++i) { s += double(a[i]) * a[i]; ++n; } return std::sqrt(s / double(std::max(1l, n))); }
double apart(const std::vector<float>& a, const std::vector<float>& b, double f) { double s = 0; long n = 0; for (size_t i = size_t(f * SR); i < a.size() && i < b.size(); ++i) { const double d = double(a[i]) - b[i]; s += d * d; ++n; } return std::sqrt(s / double(std::max(1l, n))); }
double peak(const std::vector<float>& a) { double m = 0; for (float x : a) { if (!std::isfinite(x)) return 1e9; m = std::max(m, double(std::fabs(x))); } return m; }

const char* const VOICE = "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\"}";
std::string state(const std::string& more, const std::string& voices = std::string(VOICE) + ",{\"ratio\":11,\"level\":60,\"pan\":40,\"cube\":\"SQUARE\"}") { return "{\"feed\":80,\"level\":80,\"space\":0,\"voices\":[" + voices + "]" + (more.empty() ? "" : "," + more) + "}"; }
std::vector<float> play(const std::string& d, double secs = 1.5, int block = 128) { Rig g(d); g.key(true); g.run(secs, block); return g.l; }

void sound() {
    Rig g(state("")); g.run(0.3); check(rms(g.l, 0, 0.3) < 1e-6, "silent before a key");
    g.key(true); g.run(2); check(rms(g.l, 1.3, 2.3) > 0.01, "sounds under a key: " + n2(rms(g.l, 1.3, 2.3)));
    g.key(false); g.run(6); check(rms(g.l, 8, 8.3) < 1e-5, "dies away: " + n2(rms(g.l, 8, 8.3)));
    g.key(true, 52); g.run(1.5); check(rms(g.l, 9, 9.7) > 0.005, "and comes back");
    const std::string d = state("\"modules\":[{\"kind\":\"STRING\",\"tune\":0,\"tone\":70,\"level\":60}],\"ties\":[{\"from\":\"v1\",\"to\":\"f1\",\"amt\":50},{\"from\":\"f1\",\"to\":\"f1\",\"amt\":90},{\"from\":\"f1\",\"to\":\"v2\",\"amt\":40}],\"lfos\":[{\"shape\":0,\"rate\":90}],\"routes\":[{\"lfo\":1,\"to\":\"v1.fine\",\"amt\":20}]");
    const auto a = play(d, 1.5, 128), b = play(d, 1.5, 64), c = play(d, 1.5, 100);
    check(apart(a, b, 0.2) < 1e-4 && apart(a, c, 0.2) < 1e-3, "the same whatever the block: " + n2(apart(a, b, 0.2)) + ", " + n2(apart(a, c, 0.2)));
}
void glides() {
    auto hz = [](Rig& g) { const Status s = g.st.engine().status(); return double(s.drone[0].hz[0]); };
    Rig g(state("\"glide\":4")); g.key(true, 45); g.run(1); check(std::fabs(hz(g) - 110) < 0.1, "on its note: " + n2(hz(g)));
    g.key(true, 57); g.key(false, 45); g.run(0.2); const double a = hz(g); g.run(1.8); const double b = hz(g); g.run(2.4); const double c = hz(g);
    check(a < 112 && std::fabs(b - 155.6) < 6 && std::fabs(c - 220) < 0.2, "an octave in four seconds: " + n2(a) + ", " + n2(b) + ", " + n2(c));
}
void lines() {
    const std::string mods = "\"modules\":[{\"kind\":\"STRING\",\"tune\":7,\"level\":70},{\"kind\":\"HOWL\",\"tune\":12,\"level\":70},{\"kind\":\"ECHO\",\"tune\":0,\"level\":70},{\"kind\":\"FOLD\",\"tune\":0,\"level\":70},{\"kind\":\"SHIFT\",\"tune\":20,\"level\":70},{\"kind\":\"RING\",\"tune\":5,\"level\":70},{\"kind\":\"BREATH\",\"tune\":0,\"level\":70}]";
    const auto dry = play(state(mods)); const double loud = rms(dry, 0.7, 1.5);
    auto differs = [&](const std::string& what, const std::string& more) { const auto y = play(state(mods + "," + more)); const double d = apart(dry, y, 0.7) / loud; check(d > 0.02 && peak(y) < 1, what + ": " + n2(d) + ", peak " + n2(peak(y))); };
    for (int k = 1; k <= 7; ++k) differs("a voice into " + std::string(drone::KIND_NAMES[k - 1]), "\"ties\":[{\"from\":\"v1\",\"to\":\"f" + std::to_string(k) + "\",\"amt\":80}]");
    differs("a voice into itself", "\"ties\":[{\"from\":\"v1\",\"to\":\"v1\",\"amt\":60}]");
    differs("a voice into a voice", "\"ties\":[{\"from\":\"v1\",\"to\":\"v2\",\"amt\":60}]");
    differs("an LFO to a ratio", "\"lfos\":[{\"shape\":4,\"rate\":70}],\"routes\":[{\"lfo\":1,\"to\":\"v1.ratio\",\"amt\":30}]");
    const std::string two = "\"inserts\":[{\"id\":1,\"type\":\"CRUSHER\",\"p\":[80,80,50,50],\"mix\":100},{\"id\":2,\"type\":\"CRUSHER\",\"p\":[30,60,50,50],\"mix\":100}],\"wires\":[";
    differs("another tuning", "\"ratios\":[0.5,0.75,0.9,1,1.1,1.21,1.33,1.46,1.61,1.77,1.95,2.14]");
    { const std::string hiss = "{\"ratio\":4,\"level\":70,\"noise\":100,\"color\":", tail = ",\"cube\":\"SAW\"}"; const auto a = play(state("", hiss + "0" + tail)), b = play(state("", hiss + "4" + tail)); check(apart(a, b, 0.7) > 0.1 * loud, "brown noise and violet"); }
    differs("the delay", "\"delay\":{\"time\":40,\"feedback\":60,\"tone\":70,\"mix\":50}");
    differs("the delay in the song's time", "\"delay\":{\"div\":6,\"feedback\":60,\"tone\":70,\"mix\":50}");
    { // at its most, for a long time; and moved from end to end while it sounds
        const auto with = [&](int time, int mix) { return state(mods + ",\"drive\":100,\"delay\":{\"time\":" + std::to_string(time) + ",\"feedback\":100,\"tone\":100,\"mix\":" + std::to_string(mix) + "}"); };
        Rig g(with(0, 100)); g.key(true); g.run(20); check(peak(g.l) < 1 && rms(g.l, 18, 20) > 0.01, "the delay at full feedback: peak " + n2(peak(g.l)));
        g.key(false); g.run(12); check(rms(g.l, 31, 32) < 1e-3, "and it dies when the key goes: " + n2(rms(g.l, 31, 32)));
        const auto corner = [](const std::vector<float>& x, double a, double b) { double m = 0; for (size_t i = size_t(a * 48000) + 3; i < size_t(b * 48000) && i < x.size(); ++i) m = std::max(m, std::fabs(double(x[i]) - 3 * double(x[i - 1]) + 3 * double(x[i - 2]) - double(x[i - 3]))); return m; };
        const std::string sine = "{\"ratio\":4,\"level\":70,\"cube\":\"BASICS\",\"x\":0,\"y\":0,\"z\":0}", d0 = "\"delay\":{\"feedback\":70,\"tone\":60,\"mix\":60,\"time\":";
        Rig q(state(d0 + "70}", sine)); q.key(true); q.run(5); q.set(state(d0 + "30}", sine)); q.run(3); q.set(state(d0 + "90}", sine)); q.run(3);
        check(corner(q.l, 5, 11) < 2.5 * corner(q.l, 3, 5) + 0.002, "its time moves without a click: " + n2(corner(q.l, 5, 11)) + " beside " + n2(corner(q.l, 3, 5)));
    }
    differs("a voice past the bank", "\"wires\":[{\"from\":\"v1\",\"to\":\"out\",\"amt\":100}]");
    differs("the bank through the second tray, and back into the first", "\"inserts\":[{\"id\":1,\"type\":\"DRIVE\",\"p\":[90,60,50,60]},{\"id\":9,\"type\":\"CRUSHER\",\"p\":[70,60,50,50]}],\"wires\":[{\"from\":\"bank\",\"to\":\"i9\",\"amt\":100},{\"from\":\"i9\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i9\",\"to\":\"out\",\"amt\":80}]");
    differs("a voice through an insert", two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100}]");
    const auto one = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100}]")), pair = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i1\",\"to\":\"i2\",\"amt\":100}]"));
    check(apart(one, pair, 0.7) > 0.02 * loud, "an insert into another of its kind: " + n2(apart(one, pair, 0.7) / loud));
    const auto loop = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i1\",\"to\":\"i2\",\"amt\":100},{\"from\":\"i2\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i2\",\"to\":\"bank\",\"amt\":100}]"), 4);
    check(peak(loop) < 1 && rms(loop, 3, 4) > 0.002, "a loop of inserts, at full: peak " + n2(peak(loop)));
}
uint32_t rs = 1; uint32_t rnd() { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs; }
int below(int n) { return int(rnd() % uint32_t(n)); }
std::string wildState() {
    auto num = [&](int lo, int hi) { const int k = below(4); return std::to_string(k == 0 ? lo : k == 1 ? hi : lo + below(hi - lo + 1)); };
    static const char* const SETS[] = { "SAW", "SQUARE", "DRAWN", "BASICS", "NOISE", "NOT THERE" };
    static const char* const INS[] = { "FILTER", "DRIVE", "CRUSHER", "FUZZ", "COMPRESSOR", "HARMONIZER", "RESONATOR", "HALL", "SHIMMER", "ECHO", "TAPE ECHO", "PHASER", "RING MOD", "MULTIMODE", "GRANULAR", "FREQ SHIFT", "LIMITER", "CHOPPER", "VHS", "CONVOLVER" };
    std::string o = "{\"drive\":" + num(0, 100) + ",\"space\":" + num(0, 100) + ",\"level\":" + num(0, 100) + ",\"feed\":" + num(0, 100) + ",\"delay\":{\"time\":" + num(0, 100) + ",\"div\":" + std::to_string(below(2) ? 0 : below(21)) + ",\"feedback\":" + num(0, 100) + ",\"tone\":" + num(0, 100) + ",\"mix\":" + num(0, 100) + "},\"spread\":" + num(0, 360);
    auto list = [&](const char* name, int n, auto f) { o += std::string(",\"") + name + "\":["; for (int i = 0; i < n; ++i) { if (i) o += ','; o += f(i); } o += ']'; };
    const auto node = [&] { const int k = below(12); return k < 4 ? "v" + std::to_string(k + 1) : "f" + std::to_string(k - 3); };
    const auto src = [&] { const int k = below(12); return k < 4 ? "v" + std::to_string(k + 1) : k == 4 ? std::string("fb") : k == 5 ? std::string("bank") : "i" + std::to_string(1 + below(12)); };
    list("bank", 12, [&](int) { return num(0, 100); });
    list("voices", 4, [&](int) { return "{\"ratio\":" + num(0, 25) + ",\"fine\":" + num(-50, 50) + ",\"level\":" + num(0, 100) + ",\"pan\":" + num(-100, 100) + ",\"noise\":" + num(0, 100) + ",\"color\":" + num(0, 4) + ",\"x\":" + num(0, 127) + ",\"y\":" + num(0, 127) + ",\"z\":" + num(0, 127) + ",\"mute\":" + std::to_string(below(6) == 0) + ",\"cube\":\"" + SETS[below(6)] + "\"}"; });
    list("modules", 8, [&](int) { return std::string("{\"kind\":\"") + drone::KIND_NAMES[below(drone::KINDS)] + "\",\"tune\":" + num(-36, 36) + ",\"tone\":" + num(0, 100) + ",\"level\":" + num(0, 100) + "}"; });
    list("lfos", 12, [&](int) { return "{\"shape\":" + std::to_string(below(14)) + ",\"rate\":" + num(-48, 127) + ",\"div\":" + std::to_string(below(3) ? 0 : below(21)) + ",\"depth\":" + num(0, 100) + ",\"phase\":" + num(0, 360) + ",\"table\":\"DRAWN\",\"x\":" + num(0, 127) + "}"; });
    list("ties", below(60), [&](int) { return "{\"from\":\"" + node() + "\",\"to\":\"" + node() + "\",\"amt\":" + num(0, 100) + "}"; });
    list("inserts", below(12), [&](int i) { return "{\"id\":" + std::to_string(i + 1) + ",\"type\":\"" + INS[below(20)] + "\",\"mode\":" + std::to_string(below(4)) + ",\"on\":" + std::to_string(below(5) > 0) + ",\"mix\":" + num(0, 100) + ",\"p\":[" + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "]}"; });
    list("wires", below(30), [&](int) { return "{\"from\":\"" + src() + "\",\"to\":\"" + (below(4) ? "i" + std::to_string(1 + below(12)) : std::string(below(2) ? "bank" : "out")) + "\",\"amt\":" + num(0, 100) + "}"; });
    list("routes", below(40), [&](int) { static const char* const V[] = { ".ratio", ".fine", ".level", ".x", ".pan" }; const int k = below(7); return "{\"lfo\":" + std::to_string(1 + below(12)) + ",\"to\":\"" + (k == 0 ? "v" + std::to_string(1 + below(4)) + V[below(5)] : k == 1 ? "f" + std::to_string(1 + below(8)) + ".tune" : k == 2 ? "lfo" + std::to_string(1 + below(12)) + ".rate" : k == 3 ? node() + ">" + node() : k == 4 ? src() + ":i" + std::to_string(1 + below(8)) : k == 5 ? std::string("delay.time") : std::string("feed")) + "\",\"amt\":" + num(-100, 100) + "}"; });
    return o + "}";
}
void wild(int seeds) {
    double most = 0; int bad = 0; long allocated = 0;
    for (int s = 1; s <= seeds; ++s) {
        rs = uint32_t(s) * 2654435761u | 1u; Rig g(wildState()); g.key(true, 24 + below(60));
        const long before = allocations;
        for (int k = 0; k < 6; ++k) { g.run(0.25, 32 + below(480)); g.set(wildState()); if (below(3) == 0) g.key(below(2) != 0, 24 + below(60)); }
        allocated += allocations - before;
        const double p = std::max(peak(g.l), peak(g.r)); most = std::max(most, p);
        if (p > 1.05) { ++bad; std::printf("     seed %d: peak %g\n", s, p); }
        // and quiet settings after: it comes back to an ordinary sound
        g.set(state("")); g.key(true); g.run(1); const size_t at = g.l.size(); g.run(0.5);
        std::vector<float> tail(g.l.begin() + long(at), g.l.end()); if (!(rms(tail, 0, 0.5) > 0.004)) { ++bad; std::printf("     seed %d: stuck, %g\n", s, rms(tail, 0, 0.5)); }
    }
    check(bad == 0, std::to_string(seeds) + " at random: finite, limited, never stuck; the loudest " + n2(most)); check(allocated == 0, "nothing allocated while it sounds: " + std::to_string(allocated));
}
} // namespace
int main(int argc, char** argv) {
    const std::string w = argc > 1 ? argv[1] : "";
    if (w.empty() || w == "sound") sound();
    if (w.empty() || w == "sound") glides();
    if (w.empty() || w == "lines") lines();
    if (w.empty() || w == "wild") wild(argc > 2 ? std::atoi(argv[2]) : 40);
    std::printf("%d failures\n", failures); return failures != 0;
}
