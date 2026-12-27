// The Drone Lab's instrument (src/stellate88/Drone.h) through the engine.
//   sound: it sounds while a key is held, dies away after, and is the same whatever the block's size
//   lines: a feedback line, an insert's line, an LFO and a loop of inserts each change the sound
//   travel: from one state to another, held, back, to a third; and the weight
//   pulse: its pegs, wheels of other sizes, swing
//   wild: settings and lines thrown at random, changed under the note: finite, limited, never stuck, nothing allocated
//   build/s88drone [sound | lines | orbits | travel | pulse | live | wheels | dampers | bar | wild SEEDS]
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Drone.h"
#include "../src/stellate88/FxPack.h"
#include "../src/stellate88/Insert.h"
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <new>
#include <string>
#include <vector>

#if defined(__has_feature) // (GCC has none, and cannot read a line that calls it)
#if __has_feature(address_sanitizer)
#define S88_ASAN 1
#endif
#endif
#if !defined(__SANITIZE_ADDRESS__) && !defined(S88_ASAN)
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
    { // the bank, flat, against no bank: the same from 16 Hz up, and OUT takes nothing off the lowest
        const std::string sine = "{\"ratio\":4,\"level\":60,\"cube\":\"BASICS\",\"x\":0,\"y\":0,\"z\":0}", past = "\"wires\":[{\"from\":\"v1\",\"to\":\"out\",\"amt\":100}]";
        const auto at = [&](const std::string& more, int key) { Rig g(state("\"level\":50" + more, sine)); g.key(true, key); g.run(5); return 20 * std::log10(rms(g.l, 3, 5)); };
        double lo = 99, hi = -99, out = 0; for (int key : { 12, 19, 24, 28, 31, 36, 43, 48, 60, 72, 84 }) { const double d = at("", key) - at("," + past, key); lo = std::min(lo, d); hi = std::max(hi, d); }
        out = at("," + past, 12) - at("," + past, 60); check(hi - lo < 3, "the bank is flat from 16 Hz: within " + n2(hi - lo) + " dB"); check(std::fabs(out) < 0.4, "16 Hz leaves OUT as 260 Hz does: " + n2(out) + " dB");
        Rig g(state("\"ties\":[{\"from\":\"v1\",\"to\":\"v1\",\"amt\":90},{\"from\":\"v1\",\"to\":\"v2\",\"amt\":90}],\"level\":90," + past)); g.key(true); g.run(8); double sum = 0; for (size_t i = 3 * 48000; i < g.l.size(); ++i) sum += g.l[i]; check(std::fabs(sum / double(g.l.size() - 3 * 48000)) < 0.001, "and no offset does");
    }
    { // the order: a voice's own inserts, its level and its place, the bank, the shared inserts, the drive
        struct Two { std::vector<float> l, r; }; const auto with = [&](const std::string& voice, int id, const std::string& type = "DRIVE") { Rig g(state("\"space\":0,\"inserts\":[{\"id\":" + std::to_string(id) + ",\"type\":\"" + type + "\",\"mix\":100}],\"wires\":[" + (id < 9 ? "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100}" : "{\"from\":\"bank\",\"to\":\"i9\",\"amt\":100}") + "]", "{\"ratio\":4,\"cube\":\"SAW\"" + voice + "}")); g.key(true); g.run(3); return Two { { g.l.begin(), g.l.end() }, { g.r.begin(), g.r.end() } }; };
        const auto across = [&](int id) { const Two x = with(",\"level\":70,\"pan\":100", id, "ENSEMBLE"); const auto high = [](std::vector<float> y) { for (int k = 0; k < 3; ++k) for (size_t i = y.size() - 1; i > 0; --i) y[i] -= y[i - 1]; return y; }; return rms(high(x.l), 1, 3) / rms(high(x.r), 1, 3); }; // (above the bass, which the master makes mono)
        const double kept = across(1), spread = across(9); check(kept < 0.02 && spread > 0.2, "its own effect is put where the voice is, a shared one spreads: " + n2(kept) + ", " + n2(spread));
        const auto bent = [&](int id) { const Two x = with(",\"level\":80", id), y = with(",\"level\":30", id); const double g = rms(x.l, 1, 3) / rms(y.l, 1, 3); double d = 0, e = 0; for (size_t i = size_t(SR); i < x.l.size(); ++i) { d += std::pow(x.l[i] - g * y.l[i], 2); e += std::pow(x.l[i], 2); } return std::sqrt(d / e); };
        const double own = bent(1), all = bent(9); check(own < 0.01 && all > 3 * own, "its level does not change how hard its own effect is driven: " + n2(own) + ", a shared one " + n2(all));
    }
    differs("a voice past the bank", "\"wires\":[{\"from\":\"v1\",\"to\":\"out\",\"amt\":100}]");
    differs("the bank through the second tray, and back into the first", "\"inserts\":[{\"id\":1,\"type\":\"DRIVE\",\"p\":[90,60,50,60]},{\"id\":9,\"type\":\"CRUSHER\",\"p\":[70,60,50,50]}],\"wires\":[{\"from\":\"bank\",\"to\":\"i9\",\"amt\":100},{\"from\":\"i9\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i9\",\"to\":\"out\",\"amt\":80}]");
    differs("a voice through an insert", two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100}]");
    const auto one = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100}]")), pair = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i1\",\"to\":\"i2\",\"amt\":100}]"));
    check(apart(one, pair, 0.7) > 0.02 * loud, "an insert into another of its kind: " + n2(apart(one, pair, 0.7) / loud));
    const auto loop = play(state(mods + "," + two + "{\"from\":\"v1\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i1\",\"to\":\"i2\",\"amt\":100},{\"from\":\"i2\",\"to\":\"i1\",\"amt\":100},{\"from\":\"i2\",\"to\":\"bank\",\"amt\":100}]"), 4);
    check(peak(loop) < 1 && rms(loop, 3, 4) > 0.002, "a loop of inserts, at full: peak " + n2(peak(loop)));
}
void orbits() {
    const auto one = [](const std::string& o, const std::string& more = "") { return state(more, "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\",\"orbit\":1" + o + "}"); };
    // a circle of 2 m, a turn in 0.5 * 600^0.217 = 2 s, from the far end ahead: right of you, then left
    const std::string round = ",\"size\":55.8,\"stretch\":0,\"period\":21.7,\"start\":180";
    Rig g(one(round)); g.key(true, 81); g.run(3); double right = 0, left = 0; size_t at = 0; double far = 0, near = 99;
    for (int k = 0; k < 40; ++k) { at = g.l.size(); g.run(0.05); const Status s = g.st.engine().status(); const float* p = s.drone[0].place[0]; const double t = double(at) / SR, d = std::sqrt(double(p[0]) * p[0] + double(p[1]) * p[1] + double(p[2]) * p[2]); far = std::max(far, d); near = std::min(near, d);
        const double db = 20 * std::log10((rms(g.r, t, t + 0.05) + 1e-9) / (rms(g.l, t, t + 0.05) + 1e-9)); if (p[0] > 1.7) right = std::max(right, db); if (p[0] < -1.7) left = std::min(left, db); }
    check(right > 2 && left < -2, "round the head: " + n2(right) + " dB louder in the right ear on the right, " + n2(-left) + " in the left on the left"); check(std::fabs(far - 2) < 0.05 && std::fabs(near - 2) < 0.05, "a circle of 2 m: " + n2(near) + " to " + n2(far));
    // an ellipse: 2 m * (1 +- 0.8), and by Kepler's law it spends far more of its turn beyond 2 m than inside it
    Rig e(one(",\"size\":55.8,\"stretch\":80,\"period\":21.7,\"tilt\":40,\"turn\":70")); e.key(true); e.run(3); int beyond = 0; far = 0; near = 99; double high = 0;
    for (int k = 0; k < 400; ++k) { e.run(0.005); const Status s = e.st.engine().status(); const float* p = s.drone[0].place[0]; const double d = std::sqrt(double(p[0]) * p[0] + double(p[1]) * p[1] + double(p[2]) * p[2]); far = std::max(far, d); near = std::min(near, d); beyond += d > 2; high = std::max(high, double(p[2])); }
    check(std::fabs(far - 3.6) < 0.03 && std::fabs(near - 0.4) < 0.03, "an ellipse, the head at its focus: " + n2(near) + " to " + n2(far)); check(beyond > 280 && beyond < 310, "slow when far: " + n2(beyond / 4.0) + "% of its turn beyond the middle"); check(high > 0.5, "tilted, it passes overhead: " + n2(high) + " m");
    const auto pan = play(state("", "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\"}")), a = play(one(round), 1.5, 128), b = play(one(round), 1.5, 100), sp = play(one(round, "\"orbit\":{\"for\":\"SPEAKERS\"}")), dry = play(one(round + ",\"size\":90", "\"orbit\":{\"doppler\":0}")), wet = play(one(round + ",\"size\":90", "\"orbit\":{\"doppler\":300}"));
    check(apart(pan, a, 0.5) > 0.01 && apart(a, sp, 0.5) > 0.01 && apart(dry, wet, 0.5) > 0.01, "heard: in orbit, over speakers, with the Doppler shift"); check(apart(a, b, 0.2) < 0.02 * rms(a, 0.2, 1.5), "the same whatever the block: " + n2(apart(a, b, 0.2) / rms(a, 0.2, 1.5)));
    const auto corner = [](const std::vector<float>& x, double f, double t) { double m = 0; for (size_t i = size_t(f * SR) + 3; i < size_t(t * SR) && i < x.size(); ++i) m = std::max(m, std::fabs(double(x[i]) - 3 * double(x[i - 1]) + 3 * double(x[i - 2]) - double(x[i - 3]))); return m; };
    { // held where it is, it stays; turned the other way, it goes back from there
        const std::string slow = ",\"size\":55.8,\"stretch\":0,\"period\":40"; Rig h(one(slow)); const auto turns = [&] { return double(h.st.engine().status().drone[0].turns[0]); }; h.key(true); h.run(1); h.set(one(slow + ",\"still\":1")); h.run(0.1); const double a = turns(); h.run(1); const double b = turns(); h.set(one(slow + ",\"back\":1")); h.run(0.6); const double c = turns();
        check(a > 0.05 && a == b && c < b - 0.05, "held, it stays, and goes back from there: " + n2(a) + ", " + n2(b) + ", " + n2(c));
    }
    const std::string sine = "{\"ratio\":4,\"level\":70,\"cube\":\"BASICS\",\"x\":0,\"y\":0,\"z\":0,\"orbit\":";
    Rig q(state("", sine + "0}")); q.key(true); q.run(3); q.set(state("", sine + "1,\"size\":80,\"stretch\":70,\"period\":20}")); q.run(2); q.set(state("", sine + "1,\"size\":10,\"turn\":200,\"stretch\":0,\"start\":90}")); q.run(1); q.set(state("\"orbit\":{\"for\":\"SPEAKERS\"}", sine + "1,\"size\":10}")); q.run(1); q.set(state("", sine + "0}")); q.run(1);
    check(corner(q.l, 3, 8) < 0.004 && corner(q.r, 3, 8) < 0.004, "on, moved, over speakers, off: no click, " + n2(std::max(corner(q.l, 3, 8), corner(q.r, 3, 8))));
}
// from one state to another, and changes that take their time
std::string moving(const std::string& from, const std::string& to, double secs, const std::string& more = "") { return to.substr(0, to.size() - 1) + ",\"travel\":{\"to\":\"B\",\"secs\":" + std::to_string(secs) + (more.empty() ? ",\"n\":1" : more) + ",\"from\":" + from + "}}"; }
double corner(const std::vector<float>& x, double a, double b) { double m = 0; for (size_t i = size_t(a * SR) + 3; i < size_t(b * SR) && i < x.size(); ++i) m = std::max(m, std::fabs(double(x[i]) - 3 * double(x[i - 1]) + 3 * double(x[i - 2]) - double(x[i - 3]))); return m; }
double db(double a, double b) { return 20 * std::log10((a + 1e-9) / (b + 1e-9)); }
void travels() {
    const auto now = [](Rig& g) { return g.st.engine().status().drone[0]; };
    const std::string sineA = "{\"ratio\":4,\"level\":60,\"cube\":\"BASICS\",\"x\":0,\"y\":0,\"z\":0}", sineB = "{\"ratio\":16,\"level\":60,\"pan\":60,\"cube\":\"BASICS\",\"x\":0,\"y\":0,\"z\":0}";
    { // numbers alone: a pitch goes by equal steps of pitch, at its middle half way, and it arrives
        Rig g(moving(state("", sineA), state("", sineB), 4)); g.key(true, 45); g.run(0.01); const double a = now(g).hz[0]; g.run(1.99); const auto m = now(g); g.run(2.6); const auto z = now(g);
        check(std::fabs(a - 110) < 0.5 && std::fabs(m.hz[0] - 155.6) < 4 && std::fabs(z.hz[0] - 220) < 0.1, "an octave on the way from A to B: " + n2(a) + ", " + n2(m.hz[0]) + ", " + n2(z.hz[0])); check(std::fabs(m.moved - 0.5) < 0.01 && z.moved == 1 && m.blend == 1, "and it says how far it is: " + n2(m.moved));
        const auto one = play(state("", sineA), 2), two = play(state("", sineB), 3); check(corner(g.l, 1, 4.6) < 2.5 * std::max(corner(one, 1, 2), corner(two, 1, 3)), "with no click: " + n2(corner(g.l, 1, 4.6)) + " beside " + n2(std::max(corner(one, 1, 2), corner(two, 1, 3))));
    }
    { // everything that has no middle: another wave, kind, insert and order of inserts, LFO, orbit, delay
        const std::string A = state("\"space\":0,\"modules\":[{\"kind\":\"STRING\",\"tune\":7,\"level\":60}],\"ties\":[{\"from\":\"v1\",\"to\":\"f1\",\"amt\":60}],\"inserts\":[{\"id\":1,\"type\":\"CHORUS\"},{\"id\":2,\"type\":\"MULTIMODE\"}],\"wires\":[{\"from\":\"i1\",\"to\":\"i2\",\"amt\":100}],\"lfos\":[{\"shape\":0,\"rate\":70}],\"routes\":[{\"lfo\":1,\"to\":\"i2.p1\",\"amt\":30}],\"delay\":{\"time\":60,\"mix\":20}");
        const std::string B = state("\"space\":0,\"modules\":[{\"kind\":\"RING\",\"tune\":-5,\"level\":60}],\"ties\":[{\"from\":\"v1\",\"to\":\"f1\",\"amt\":80}],\"inserts\":[{\"id\":1,\"type\":\"MULTIMODE\"},{\"id\":2,\"type\":\"DRIVE\"}],\"wires\":[{\"from\":\"i2\",\"to\":\"i1\",\"amt\":100}],\"lfos\":[{\"shape\":1,\"rate\":80}],\"routes\":[{\"lfo\":1,\"to\":\"i1.p1\",\"amt\":30},{\"lfo\":1,\"to\":\"v1.pan\",\"amt\":40}],\"delay\":{\"div\":6,\"mix\":30}", "{\"ratio\":4,\"level\":70,\"cube\":\"SQUARE\",\"orbit\":1},{\"ratio\":13,\"level\":60,\"cube\":\"SAW\"}");
        Rig g(moving(A, B, 12)); g.key(true, 45); g.run(6); const auto mid = now(g); g.run(12); const auto a = play(A, 18), b = play(B, 18);
        check(mid.blend > 0.45 && mid.blend < 0.55 && now(g).blend == 1, "two sound on the way, one at the end"); const double end = db(rms(g.l, 14, 18), rms(b, 14, 18)); check(std::fabs(end) < 0.7, "it arrives at B: " + n2(end) + " dB from it");
        double low = 99, high = -99; const double la = rms(a, 3, 18), lb = rms(b, 3, 18); for (double t = 1.5; t < 11; t += 0.5) { const double d = db(rms(g.l, t, t + 1), 1); low = std::min(low, d); high = std::max(high, d); }
        check(low > db(std::min(la, lb), 1) - 3 && high < db(std::max(la, lb), 1) + 3, "no hole on the way, and no hump: " + n2(low) + " to " + n2(high) + " dB, A " + n2(db(la, 1)) + ", B " + n2(db(lb, 1)));
        const double most = std::max(corner(a, 2, 18), corner(b, 2, 18)); check(corner(g.l, 2, 18) < 1.6 * most, "and no click: " + n2(corner(g.l, 2, 18)) + " beside " + n2(most));
        const auto p = [&](int block) { Rig q(moving(A, B, 3)); q.key(true); q.run(4, block); return q.l; }; const auto x = p(64), y = p(100); check(apart(x, y, 0.2) < 0.02 * rms(x, 0.2, 4), "the same whatever the block: " + n2(apart(x, y, 0.2) / rms(x, 0.2, 4)));
        // held, it stands; let go on; and back, from where it is; and from there to a third
        const auto go = [&](const std::string& from, const std::string& to, int n, double secs, bool hold = false) { return to.substr(0, to.size() - 1) + ",\"travel\":{\"to\":\"B\",\"n\":" + std::to_string(n) + ",\"hold\":" + (hold ? "1" : "0") + ",\"secs\":" + std::to_string(secs) + ",\"from\":" + from + "}}"; };
        Rig h(go(A, B, 1, 4)); h.key(true); h.run(1.5); h.set(go(A, B, 1, 4, true)); h.run(2); const auto s1 = now(h); h.run(1); const auto s2 = now(h); check(s1.moved == s2.moved && s1.blend == s2.blend && s1.moved > 0.3 && s1.moved < 0.45, "held, it stands at " + n2(s1.moved));
        h.set(go(B, A, 2, 1.5)); h.run(0.3); const auto s3 = now(h); h.run(1.6); const auto s4 = now(h); check(s3.blend > 0.6 && s4.blend == 1 && s4.moved == 1, "and goes back: " + n2(s3.blend));
        h.set(go(A, B, 3, 6)); h.run(3); const std::string C = state("\"modules\":[{\"kind\":\"HOWL\",\"level\":60}],\"ties\":[{\"from\":\"v1\",\"to\":\"f1\",\"amt\":60}]"); h.set(go(B, C, 4, 2)); h.run(5); const auto s5 = now(h); const auto c = play(C, 5); check(s5.blend == 1 && s5.moved == 1 && std::fabs(db(rms(h.l, 12.5, 13.3), rms(c, 4, 5))) < 1.5, "half way, to a third: it arrives, " + n2(db(rms(h.l, 12.5, 13.3), rms(c, 4, 5))) + " dB from it"); check(corner(h.l, 1, 13) < 1.8 * std::max(most, corner(c, 1, 5)), "no click in any of it: " + n2(corner(h.l, 1, 13)));
        // the time it takes: two sound at once
        const auto cost = [](const std::string& s) { Rig q(s); q.key(true); q.run(1); const auto t = std::clock(); q.run(10); return double(std::clock() - t) / CLOCKS_PER_SEC / 10; }; const double ca = cost(A), cm = cost(moving(A, B, 11)); std::printf("     of one core: %.1f%% at A, %.1f%% on the way\n", 100 * ca, 100 * cm);
    }
    { // a state on another note
        const auto on = [&](int root, int oct) { return state("\"root\":" + std::to_string(root) + ",\"oct\":" + std::to_string(oct) + ",\"glide\":0", sineA); };
        Rig g(on(9, 2)); g.key(true, 45); g.run(1); g.set(moving(on(9, 2), on(9, 3), 4)); g.key(true, 57); g.key(false, 45); g.run(2); const double m = now(g).hz[0]; g.run(2.5); const double z = now(g).hz[0]; check(std::fabs(m - 155.6) < 6 && std::fabs(z - 220) < 0.2, "its note goes there with it: " + n2(m) + ", " + n2(z));
        Rig q(moving(on(9, 2), on(9, 3), 4)); q.key(true, 57); q.run(0.05); const double a = now(q).hz[0]; q.run(4.2); check(std::fabs(a - 110) < 1 && std::fabs(now(q).hz[0] - 220) < 0.2, "in a song too: " + n2(a) + ", " + n2(now(q).hz[0]));
    }
    { // the weight: a change by hand takes its time, whatever it is
        const std::string W = "\"weight\":4"; Rig g(state(W, sineA)); g.key(true); g.run(1); g.set(state(W, sineB)); g.run(0.1); const double a = now(g).hz[0]; g.run(0.9); const double b = now(g).hz[0]; g.run(4); const double z = now(g).hz[0];
        check(a < 111 && b > 125 && b < 200 && std::fabs(z - 220) < 1, "a ratio, over four seconds: " + n2(a) + ", " + n2(b) + ", " + n2(z));
        g.set(state(W, "{\"ratio\":16,\"level\":60,\"cube\":\"SQUARE\"}")); g.run(2); const double m = now(g).blend; g.run(2.5); check(m > 0.4 && m < 0.6 && now(g).blend == 1, "another wave: " + n2(m) + " of it half way");
        g.set(state("", sineA)); g.run(0.5); check(std::fabs(now(g).hz[0] - 110) < 0.5, "and with none, at once: " + n2(now(g).hz[0]));
    }
}
void pulses() {
    const auto one = [](const std::string& v, const std::string& p = "\"rate\":78.25") { return state("\"pulse\":{" + p + "}", "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\"" + v + "}"); }; // (78.25: 123 a minute)
    const double tick = 60 / (5 * std::pow(60, 0.7825));
    const auto hits = [](const std::vector<float>& x, double from) { std::vector<double> out; double last = -1; for (size_t i = size_t(from * SR); i < x.size(); ++i) if (std::fabs(x[i]) > 0.03) { const double t = double(i) / SR; if (last >= 0 && t - last > 0.05) out.push_back(t); last = t; } return out; }; // (the first sample out of a silence)
    const auto same = [&](const std::string& more) { return apart(play(state("")), play(state(more)), 0); }; check(same("\"pulse\":{\"rate\":100,\"swing\":80}") == 0, "with no voice shut it is as it was");
    const std::string sharp = ",\"shut\":100,\"fall\":15,\"holes\":4,\"pegs\":"; const auto a = hits(play(one(sharp + "[100,0,100,0]"), 6), 1); double off = 0; for (size_t i = 1; i < a.size(); ++i) off = std::max(off, std::fabs(a[i] - a[i - 1] - 2 * tick));
    check(a.size() >= 4 && off < 0.012, "a peg every other tooth: " + std::to_string(a.size()) + " strokes, " + n2(2 * tick) + " s apart, out by " + n2(off));
    const auto b = hits(play(one(",\"shut\":100,\"fall\":15,\"holes\":3,\"pegs\":[100,0,0]"), 7), 1); check(b.size() >= 3 && std::fabs(b[1] - b[0] - 3 * tick) < 0.012, "a wheel of three teeth comes round every three: " + n2(b.size() > 1 ? b[1] - b[0] : 0));
    const auto w = hits(play(one(sharp + "[100,100,100,100]", "\"rate\":78.25,\"swing\":60"), 6), 1); double lo = 9, hi = 0; for (size_t i = 1; i < w.size(); ++i) { lo = std::min(lo, w[i] - w[i - 1]); hi = std::max(hi, w[i] - w[i - 1]); } check(std::fabs(hi / lo - 1.3 / 0.7) < 0.08, "it swings: " + n2(hi) + " and " + n2(lo));
    const auto s = play(one(sharp + "[100,0,0,0]"), 4), h = play(one(",\"shut\":50,\"fall\":15,\"holes\":4,\"pegs\":[100,0,0,0]"), 4); const double at = 4 * tick; check(db(rms(s, 2 * at - 0.2, 2 * at - 0.05), rms(h, 2 * at - 0.2, 2 * at - 0.05)) < -40, "all the way shut, and half");
    { const auto heavy = [&](const std::string& pegs) { return state("\"weight\":60,\"pulse\":{\"rate\":78.25}", "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\"" + sharp + pegs + "}"); }; Rig q(heavy("[0,0,0,0]")); q.key(true); q.run(1); const double before = rms(q.l, 0.5, 1); q.set(heavy("[100,100,100,100]")); q.run(2); check(before < 0.001 && rms(q.l, 1.5, 3) > 0.01, "under a heavy weight a peg still answers at once: " + n2(before) + ", " + n2(rms(q.l, 1.5, 3))); }
    check(apart(play(one(sharp + "[100,0,60,0]"), 3, 64), play(one(sharp + "[100,0,60,0]"), 3, 100), 0) < 1e-4, "the same whatever the block");
    Rig g(state("\"pulse\":{\"div\":9}", "{\"ratio\":4,\"level\":70,\"cube\":\"SAW\",\"shut\":100}")); g.key(true); g.run(4); const double n = g.st.engine().status().drone[0].tick; check(n > 0.4, "and in the song's time: " + n2(n) + " ticks in 4 s");
}
// Direct clock input, including jumps that split a control interval. Read the actual
// phase and audio from Unit, with a reference in whole sixteenths independent of it.
struct WheelRig {
    drone::Unit u;
    std::shared_ptr<const drone::Spec> s;
    Clock clk;
    FxCtx ctx;
    float knobs[8] = {50,50,50,50,50,50,50,50};
    explicit WheelRig(const std::string& data, double sr = SR) : s(drone::resolve(*drone::read(data), nullptr)) {
        u.provision(*s, sr);
        clk = {0, 8 / sr, 120, sr, true};
        ctx.held = true; ctx.note = 45;
    }
    void set(const std::string& data) {
        s = drone::resolve(*drone::read(data), nullptr);
        u.provision(*s, SR);
    }
    drone::Report run(int frames, int block = 512, std::vector<float>* audio = nullptr) {
        const double start = clk.pos16;
        for (int i = 0; i < frames; i += block) {
            float l[512] = {}, r[512] = {};
            const int n = std::min(block, frames - i);
            clk.pos16 = start + i * clk.inc16;
            guarded = true; u.process(*s, knobs, l, r, n, clk, ctx); guarded = false;
            if (audio) audio->insert(audio->end(), l, l + n);
        }
        clk.pos16 = start + frames * clk.inc16;
        drone::Report out; u.report(out); return out;
    }
};
void liveWheels() {
    const long before = allocations;
    const std::string ringing = R"({"level":80,"shut":100,"fall":100,"pegs":[100,100]})";
    const std::string timed = R"("pulse":{"div":9},"lfos":[{"wheel":1}])";
    {
        WheelRig g(state(timed, ringing));
        // Integrate the tempo over each host buffer, including its fractional acceleration.
        const double dt = 512 / SR;
        drone::Report r;
        for (int i = 0; i < 55; ++i) {
            g.clk.bpm = 120 + 2.5 * i * dt;
            g.clk.inc16 = g.clk.bpm / (15 * SR);
            r = g.run(512);
            g.clk.pos16 += 1.25 * dt * dt / 15;
        }
        check(r.open[0] > .98 && std::fabs(r.tick - g.clk.pos16 / 4) < .004, "tempo ramp keeps time and strikes the second peg");
    }
    for (const auto* part : {R"("pulse":{"follower":1})", R"("pulse":{"bar":1})", R"("lfos":[{"wheel":1}])"}) {
        WheelRig g(state("", ringing));
        g.clk.pos16 = 37;
        auto a = g.run(4800);
        g.set(state(part, ringing));
        auto b = g.run(64);
        check(a.open[0] > .95 && b.open[0] > .95 && std::fabs(b.tick - a.tick) < .01, std::string("ringing through ") + part);
    }
    {
        WheelRig g(state(R"("weight":1,"lfos":[{"wheel":1}])", ringing));
        g.run(4800);
        g.set(state(R"("weight":1)", ringing));
        check(g.run(128, 64).open[0] > .95, "releasing a weighted wheel keeps the damper open");
    }
    {
        WheelRig g(state(timed, ringing));
        g.clk.pos16 = 401.2;
        auto a = g.run(64);
        g.set(state(R"("pulse":{"div":9},"lfos":[{"wheel":1,"over":3,"under":4}])", ringing));
        auto b = g.run(24000);
        check(std::fabs(std::remainder(b.lfo[0][0] - a.lfo[0][0] - 3./32, 1.)) < 1e-6, "a new ratio turns from the sounding phase");
        g.set(state(R"("weight":1,"pulse":{"div":9},"lfos":[{"wheel":1,"over":3,"under":4}])", R"({"holes":7})"));
        check(std::fabs(std::remainder(g.run(64).lfo[0][0] - b.lfo[0][0], 1.)) < .001, "changing the hole count keeps phase");
    }
    {
        WheelRig g(state(R"("pulse":{"div":9,"swing":80})"));
        auto a = g.run(24000);
        g.set(state(R"("pulse":{"div":9,"swing":80},"lfos":[{"wheel":1}])"));
        auto b = g.run(64);
        check(std::fabs(std::remainder(b.lfo[0][0] - a.lfo[0][0], 1.)) < .001, "taking hold of a swinging wheel keeps phase");
    }
    {
        WheelRig g(state(R"("pulse":{"div":9},"lfos":[{"wheel":1,"under":7}])", R"({"holes":7})"));
        g.clk.pos16 = 49 * 4;
        check(g.run(64).lfo[0][0] == 0, "seven turns of seven teeth reach the exact cycle boundary");
    }
    {
        WheelRig g(state(R"("lfos":[{"wheel":1}])"));
        g.clk.bpm = 0;
        g.clk.pos16 = 4;
        auto a = g.run(64);
        check(std::isfinite(a.tick) && std::isfinite(a.lfo[0][0]), "free wheel tolerates a missing tempo");
    }
    const auto eighths = state(R"("pulse":{"div":6},"lfos":[{"wheel":1}])");
    for (bool travel : {false, true}) {
        WheelRig g(state(timed));
        g.clk.pos16 = 64;
        auto a = g.run(64);
        g.set(travel ? moving(state(timed), eighths, .2) : eighths);
        double biggest = 0;
        for (int i = 0; i < 375; ++i) {
            auto b = g.run(64);
            biggest = std::max(biggest, std::fabs(double(b.tick - a.tick)));
            a = b;
        }
        check(biggest < .006 && std::fabs(g.run(12032).tick - a.tick - 1) < .005, travel ? "Travel changes division continuously" : "live division keeps the count");
    }
    {
        WheelRig g(state(timed + R"(,"routes":[{"lfo":2,"to":"pulse.rate","amt":100}])"));
        check(g.run(24001).tick == 1, "a stored free tempo route leaves the timed pulse alone");
    }
    {
        const auto bar = R"("pulse":{"bar":100,"div":9})";
        WheelRig g(state(bar, ringing + R"(,{"shut":100,"pegs":[0]})"));
        auto a = g.run(19200);
        g.set(state(bar, R"({"shut":0,"fall":100},{"shut":100,"pegs":[0]})"));
        float drop = 0;
        const float start = a.open[1];
        for (int i = 0; i < 750; ++i) {
            auto b = g.run(64);
            drop = std::max(drop, a.open[1] - b.open[1]);
            a = b;
        }
        check(start > .2 && drop < .003 && a.open[1] < .01, "below two voices the bar settles without a step");
    }
    {
        const auto voice = R"({"level":70,"shut":100,"fall":0,"pegs":[0,100]})";
        WheelRig g(state(timed, voice));
        auto a = g.run(28800);
        g.set(state(R"("pulse":{"div":9,"swing":80},"lfos":[{"wheel":1}])", voice));
        float peakOpen = 0;
        for (int i = 0; i < 100; ++i) peakOpen = std::max(peakOpen, g.run(64).open[0]);
        check(a.open[0] < .02 && peakOpen < .02, "raising swing past a struck peg never repeats it");
    }
    check(allocations == before, "no audio allocations during wheel edits");
}
void wheels() {
    const std::string data = state(R"("pulse":{"div":9},"lfos":[{"wheel":2,"over":5,"under":7,"shape":2},{"wheel":1,"over":3,"under":4,"shape":6}],"routes":[{"lfo":1,"to":"v1.level","amt":35}])",
                                   R"({"level":70,"holes":3},{"holes":4})");
    const long before = allocations;
    WheelRig a(data);
    auto error = [](const char* what, double actual, double want) {
        const double d = std::fabs(std::remainder(actual - want, 1.));
        std::printf("%s phase error %.17g turns\n", what, d);
        check(d < 3e-8, what);
    };
    // At 120 bpm exactly 96 million samples lead to the first sample of bar 1001.
    auto r = a.run(96000001);
    error("1000 bars", r.lfo[0][0], 2./7);
    check(r.tick == 4000, "4000 teeth");
    a.clk.pos16 = 52;
    r = a.run(1);
    error("seek", r.lfo[0][0], 9./28);
    check(r.tick == 13, "seek within a control block relocates both clocks");
    a.clk.pos16 = 112;
    check(a.run(1).lfo[0][0] == 0, "five turns against seven meet exactly");
    a.clk.pos16 = 52;
    auto loop = a.run(1);
    check(loop.lfo[0][0] == r.lfo[0][0] && loop.lfo[1][1] == r.lfo[1][1], "loop, including the random cycle");
    for (double sr : {44100., 48000., 96000.}) {
        WheelRig b(data, sr), c(data, sr);
        std::vector<float> x, y;
        const int frames = int(sr) * 2 + 1;
        auto p = b.run(frames, 64, &x), q = c.run(frames, 137, &y);
        std::printf("%.0f Hz ", sr);
        error("64 vs 137", p.lfo[0][0], q.lfo[0][0]);
        check(x == y && peak(x) > .01, "same audio at both block sizes");
    }
    // The clock of an audition runs even with transport stopped. A four-hole
    // wheel at 300 teeth/minute makes exactly 5 turns in 4 s.
    const auto freePulse = state(R"("pulse":{"rate":100},"lfos":[{"wheel":1,"over":5,"under":7,"phase":90}])", R"({"level":70,"holes":4})");
    WheelRig free(freePulse);
    free.clk.running = false;
    const auto live = free.run(192001, 123);
    error("free pulse", live.lfo[0][0], 23./28);
    free.clk.running = true;
    free.clk.pos16 = 32;
    check(free.run(1).lfo[0][0] == live.lfo[0][0], "a free pulse located at the same elapsed time");
    WheelRig swing(state(R"("pulse":{"div":9,"swing":50},"lfos":[{"wheel":1}])"));
    swing.clk.pos16 = 5;
    check(swing.run(1).lfo[0][0] == .125f, "the late tooth is at one eighth");
    auto bad = drone::read(R"({"lfos":[{"wheel":1e90,"over":-2,"under":1000},{"wheel":null,"over":"NaN","under":0}]})");
    check(bad->lfo[0].gear.wheel == 4 && bad->lfo[0].gear.over == 1 && bad->lfo[0].gear.under == 8 && bad->lfo[1].gear.wheel == 0 && bad->lfo[1].gear.under == 1, "bad ties in range");
    check(allocations == before, "no audio allocations");
}
void dampers() {
    auto data = [](int mass, int soft) {
        return state("\"pulse\":{\"div\":9,\"soft\":" + std::to_string(soft) + ",\"follower\":" + std::to_string(mass) + "}",
                     R"({"level":80,"shut":100,"fall":0,"pegs":[80]},{"level":40,"shut":100,"fall":0,"pegs":[15]})");
    };
    const long before = allocations;
    for (double sr : {44100.,48000.,96000.}) {
        WheelRig fast(data(100,12), sr), light(data(10,12), sr), soft(data(100,60), sr);
        const int n = int(.12 * sr);
        auto a = fast.run(n), b = light.run(n), c = soft.run(n);
        check(a.open[0] > .9 && b.open[0] < .06 && c.open[0] < .8, "a heavy damper flies off the steep face at " + n2(sr));
        check(std::fabs(a.open[1] - b.open[1]) < 1e-6 && a.open[1] < .02, "a low peg is traced");
        check(fast.run(n).open[0] < .02, "it lands and the damper shuts");
    }
    WheelRig a(data(100,12)), b(data(100,12));
    std::vector<float> x, y;
    a.run(72000,64,&x); b.run(72000,101,&y);
    check(x == y && peak(x) > .01 && peak(x) <= 1, "finite damper sound independent of host blocks");
    check(allocations == before, "no audio allocations");
}
void damperBar() {
    auto data = [](int bar, int high = 100, int mass = 0) {
        return state("\"pulse\":{\"div\":9,\"bar\":" + std::to_string(bar) + ",\"follower\":" + std::to_string(mass) + "}",
                     "{\"level\":0,\"shut\":100,\"fall\":100,\"pegs\":[" + std::to_string(high) + "]}," +
                     R"({"level":80,"shut":100,"fall":100,"pegs":[40]})");
    };
    const long before = allocations;
    for (double sr : {44100.,48000.,96000.}) {
        WheelRig up(data(100), sr), down(data(-100), sr), free(data(0), sr), low(data(100,0), sr);
        auto early = up.run(int(.01 * sr));
        const int frames = int(sr * .4);
        auto a = up.run(frames - int(.01 * sr)), b = down.run(frames), c = free.run(frames), d = low.run(frames);
        check(early.open[1] < .41 && a.open[1] > d.open[1] + .1 && d.open[1] > c.open[1] && b.open[1] < c.open[1] - .2,
              "a slow lift or closing from the common mounting at " + n2(sr));
        up.clk.pos16 = 17;
        check(up.run(1).open[1] == 0, "seek between pegs puts the bar at rest");
    }
    WheelRig a(data(100,100,80)), b(data(100,100,80)), c(data(-100,100,80));
    std::vector<float> x, y, z;
    a.run(48000,64,&x); b.run(48000,137,&y); c.run(48000,137,&z);
    check(x == y && peak(x) <= 1 && apart(x,z,0) > .005, "both mechanisms sound, independent of host blocks");
    check(allocations == before, "no audio allocations");
    check(play(state("")) == play(state(R"("pulse":{"bar":0,"follower":0},"lfos":[{"wheel":0,"over":5,"under":7}])")), "at rest, bit identical");
}
uint32_t rs = 1; uint32_t rnd() { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs; }
int below(int n) { return int(rnd() % uint32_t(n)); }
std::string wildState() {
    auto num = [&](int lo, int hi) { const int k = below(4); return std::to_string(k == 0 ? lo : k == 1 ? hi : lo + below(hi - lo + 1)); };
    static const char* const SETS[] = { "SAW", "SQUARE", "DRAWN", "BASICS", "NOISE", "NOT THERE" };
    static const char* const INS[] = { "FILTER", "DRIVE", "CRUSHER", "FUZZ", "COMPRESSOR", "HARMONIZER", "RESONATOR", "HALL", "SHIMMER", "ECHO", "TAPE ECHO", "PHASER", "RING MOD", "MULTIMODE", "GRANULAR", "FREQ SHIFT", "LIMITER", "CHOPPER", "VHS", "CONVOLVER" };
    std::string o = "{\"pulse\":{\"rate\":" + num(0, 100) + ",\"soft\":" + num(0, 100) + ",\"swing\":" + num(0, 100) + ",\"div\":" + std::to_string(below(6)) + "},\"drive\":" + num(0, 100) + ",\"space\":" + num(0, 100) + ",\"level\":" + num(0, 100) + ",\"feed\":" + num(0, 100) + ",\"delay\":{\"time\":" + num(0, 100) + ",\"div\":" + std::to_string(below(2) ? 0 : below(21)) + ",\"feedback\":" + num(0, 100) + ",\"tone\":" + num(0, 100) + ",\"mix\":" + num(0, 100) + "},\"orbit\":{\"for\":\"" + (below(2) ? "PHONES" : "SPEAKERS") + "\",\"speed\":" + num(0, 100) + ",\"doppler\":" + num(0, 300) + "},\"spread\":" + num(0, 360);
    auto list = [&](const char* name, int n, auto f) { o += std::string(",\"") + name + "\":["; for (int i = 0; i < n; ++i) { if (i) o += ','; o += f(i); } o += ']'; };
    const auto node = [&] { const int k = below(12); return k < 4 ? "v" + std::to_string(k + 1) : "f" + std::to_string(k - 3); };
    const auto src = [&] { const int k = below(12); return k < 4 ? "v" + std::to_string(k + 1) : k == 4 ? std::string("fb") : k == 5 ? std::string("bank") : "i" + std::to_string(1 + below(12)); };
    list("bank", 13, [&](int) { return num(0, 100); });
    list("voices", 4, [&](int) { return "{\"ratio\":" + num(0, 25) + ",\"fine\":" + num(-50, 50) + ",\"level\":" + num(0, 100) + ",\"pan\":" + num(-100, 100) + ",\"noise\":" + num(0, 100) + ",\"color\":" + num(0, 4) + ",\"shut\":" + num(0, 100) + ",\"fall\":" + num(0, 100) + ",\"holes\":" + std::to_string(1 + below(16)) + ",\"pegs\":[" + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "]" + ",\"x\":" + num(0, 127) + ",\"y\":" + num(0, 127) + ",\"z\":" + num(0, 127) + ",\"orbit\":" + std::to_string(below(2)) + ",\"back\":" + std::to_string(below(2)) + ",\"size\":" + num(0, 100) + ",\"stretch\":" + num(0, 95) + ",\"turn\":" + num(0, 360) + ",\"tilt\":" + num(-90, 90) + ",\"period\":" + num(0, 100) + ",\"start\":" + num(0, 360) + ",\"mute\":" + std::to_string(below(6) == 0) + ",\"cube\":\"" + SETS[below(6)] + "\"}"; });
    list("modules", 8, [&](int) { return std::string("{\"kind\":\"") + drone::KIND_NAMES[below(drone::KINDS)] + "\",\"tune\":" + num(-36, 36) + ",\"tone\":" + num(0, 100) + ",\"level\":" + num(0, 100) + "}"; });
    list("lfos", 12, [&](int) { return "{\"shape\":" + std::to_string(below(14)) + ",\"rate\":" + num(-48, 127) + ",\"div\":" + std::to_string(below(3) ? 0 : below(21)) + ",\"depth\":" + num(0, 100) + ",\"phase\":" + num(0, 360) + ",\"table\":\"DRAWN\",\"x\":" + num(0, 127) + "}"; });
    list("ties", below(60), [&](int) { return "{\"from\":\"" + node() + "\",\"to\":\"" + node() + "\",\"amt\":" + num(0, 100) + "}"; });
    list("inserts", below(12), [&](int i) { return "{\"id\":" + std::to_string(i + 1) + ",\"type\":\"" + INS[below(20)] + "\",\"mode\":" + std::to_string(below(4)) + ",\"on\":" + std::to_string(below(5) > 0) + ",\"mix\":" + num(0, 100) + ",\"p\":[" + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "," + num(0, 100) + "]}"; });
    list("wires", below(30), [&](int) { return "{\"from\":\"" + src() + "\",\"to\":\"" + (below(4) ? "i" + std::to_string(1 + below(12)) : std::string(below(2) ? "bank" : "out")) + "\",\"amt\":" + num(0, 100) + "}"; });
    list("routes", below(40), [&](int) { static const char* const V[] = { ".ratio", ".fine", ".level", ".x", ".pan", ".size", ".stretch", ".turn", ".tilt", ".period" }; const int k = below(7); return "{\"lfo\":" + std::to_string(1 + below(12)) + ",\"to\":\"" + (k == 0 ? "v" + std::to_string(1 + below(4)) + V[below(10)] : k == 1 ? "f" + std::to_string(1 + below(8)) + ".tune" : k == 2 ? "lfo" + std::to_string(1 + below(12)) + ".rate" : k == 3 ? node() + ">" + node() : k == 4 ? src() + ":i" + std::to_string(1 + below(8)) : k == 5 ? std::string("delay.time") : std::string("feed")) + "\",\"amt\":" + num(-100, 100) + "}"; });
    return o + "}";
}
void wild(int seeds) {
    scaleSteps("MAJOR"); // (a list the engine makes once, the first time it is asked)
    double most = 0; int bad = 0; long allocated = 0;
    for (int s = 1; s <= seeds; ++s) {
        rs = uint32_t(s) * 2654435761u | 1u; Rig g(wildState()); g.key(true, 24 + below(60));
        const long before = allocations;
        for (int k = 0; k < 6; ++k) { g.run(0.25, 32 + below(480)); const int how = below(4); std::string w = wildState(); if (how == 1) w = w.substr(0, w.size() - 1) + ",\"weight\":0.5}"; if (how > 1) w = moving(wildState(), w, 0.1 * below(12), ",\"n\":" + std::to_string(below(9))); g.set(w); if (below(3) == 0) g.key(below(2) != 0, 24 + below(60)); }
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
    if (w.empty() || w == "orbits") orbits();
    if (w.empty() || w == "travel") travels();
    if (w.empty() || w == "pulse") pulses();
    if (w.empty() || w == "live") liveWheels();
    if (w == "wheels") wheels(); // the long drift check is explicit
    if (w.empty() || w == "dampers" || w == "followers") dampers();
    if (w.empty() || w == "bar") damperBar();
    if (w.empty() || w == "wild") wild(argc > 2 ? std::atoi(argv[2]) : 40);
    std::printf("%d failures\n", failures); return failures != 0;
}
