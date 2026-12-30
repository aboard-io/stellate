// A stand-in for Schwung: it loads the module's library as the controller would, plays it and measures it. No sound is heard.
//   portable_host dsp.so MODULE_FOLDER               the correctness checks
//   portable_host dsp.so MODULE_FOLDER --time        only the time and the memory (this one can be run on a controller too)
//   portable_host dsp.so MODULE_FOLDER --raw FILE    a tune, as 16-bit stereo, for tests/portable/parity.mjs
#include "Antialias.h"
#include "Studio.h"
#include "schwung.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <climits>
#include <unistd.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <dlfcn.h>
#include <fstream>
#include <pthread.h>
#include <string>
#include <sys/resource.h>
#include <thread>
#include <vector>
#ifdef __APPLE__
#include <mach/mach.h>
extern "C" void (*malloc_logger)(uint32_t, uintptr_t, uintptr_t, uintptr_t, uintptr_t, uint32_t);
#endif

namespace {
constexpr int N = 128, RATE = 44100;
using Clock = std::chrono::steady_clock;
using Sound = std::vector<int16_t>; // (left and right in turn)
int bad = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); bad += !ok; }

// ---- every allocation made on this thread while the module is asked for sound
// (a thread_local here would allocate itself)
std::atomic<bool> playing { false };
const pthread_t me = pthread_self();
int taken = 0;
void watch() {
#ifdef __APPLE__
    malloc_logger = [](uint32_t, uintptr_t, uintptr_t, uintptr_t, uintptr_t, uint32_t) { if (playing && pthread_equal(pthread_self(), me)) ++taken; };
#endif
}
double megabytes() {
#ifdef __APPLE__
    task_vm_info_data_t t;
    mach_msg_type_number_t n = TASK_VM_INFO_COUNT;
    task_info(mach_task_self(), TASK_VM_INFO, task_info_t(&t), &n);
    return double(t.phys_footprint) / 1048576;
#else
    long all = 0, here = 0;
    std::ifstream("/proc/self/statm") >> all >> here;
    return double(here) * double(sysconf(_SC_PAGESIZE)) / 1048576;
#endif
}

SchwungPlugin* api = nullptr;
std::string folder;
float bpm() { return 98.5f; }
int clockNow() { return CLOCK_RUNNING; }

struct Player {
    void* it;
    explicit Player(const std::string& dir = folder) : it(api->create_instance(dir.c_str(), "{}")) {}
    ~Player() { api->destroy_instance(it); }
    Player(const Player&) = delete;
    std::string get(const char* key) const {
        char b[16384];
        playing = true;
        const int n = api->get_param(it, key, b, sizeof b);
        playing = false;
        return n < 0 ? "(none)" : std::string(b, size_t(n));
    }
    void set(const char* key, const std::string& v) { playing = true; api->set_param(it, key, v.c_str()); playing = false; }
    void midi(int a, int b, int c, int from = FROM_HOST) {
        const uint8_t m[] = { uint8_t(a), uint8_t(b), uint8_t(c) };
        playing = true;
        api->on_midi(it, m, 3, from);
        playing = false;
    }
    /** blocks one after another; SLOW: at the pace of a real host, so that the worker keeps up as it would */
    Sound play(int blocks, bool slow = false) {
        Sound s(size_t(blocks) * N * 2);
        for (int i = 0; i < blocks; ++i) {
            playing = true;
            api->render_block(it, &s[size_t(i) * N * 2], N);
            playing = false;
            if (slow) std::this_thread::sleep_for(std::chrono::microseconds(2900));
        }
        return s;
    }
    bool wait() const {
        char error[128] {};
        for (int i = 0; it && i < 4000; ++i) {
            if (get("ready") == "1") return true;
            if (api->get_error(it, error, sizeof error)) break;
            nap(5);
        }
        std::fprintf(stderr, "controller module did not load: %s\n", *error ? error : "creation failed or timed out");
        ++bad;
        return false;
    }
    static void nap(int ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }
};
int peak(const Sound& s, size_t from = 0) {
    int p = 0;
    for (size_t i = from; i < s.size(); ++i) p = std::max(p, std::abs(int(s[i])));
    return p;
}
/** the largest step from one sample to the next */
int step(const Sound& s, size_t from, size_t to) {
    int p = 0;
    for (size_t i = from + 2; i < to; ++i) p = std::max(p, std::abs(s[i] - s[i - 2]));
    return p;
}

// ---- a tune of single notes and slides: block, status, note, velocity (tests/portable/parity.mjs plays the same)
constexpr int TUNE[][4] = { { 0, 0x90, 36, 100 }, { 40, 0x90, 39, 127 }, { 44, 0x80, 36, 0 }, { 90, 0x80, 39, 0 },
    { 100, 0x90, 48, 60 }, { 150, 0x90, 41, 120 }, { 160, 0x80, 48, 0 }, { 200, 0x80, 41, 0 }, { 210, 0x90, 24, 90 }, { 380, 0x80, 24, 0 } };
constexpr int LONG = 700;
Sound tune(Player& p) {
    Sound all;
    for (int b = 0; b < LONG; ++b) {
        for (const auto& t : TUNE) if (t[0] == b) p.midi(t[1], t[2], t[3]);
        const Sound s = p.play(1);
        all.insert(all.end(), s.begin(), s.end());
    }
    return all;
}
/** the same tune from the engine as the plug-ins use it: the bank's song, and no module */
Sound plain(int preset) {
    std::ifstream f(folder + "/bank.txt");
    std::string line;
    for (int i = 0; i <= preset; ++i) std::getline(f, line);
    s88::Studio s;
    s.prepare(RATE, N);
    s.setSong(s88::Json::parse(line)["song"]);
    Sound all;
    for (int b = 0; b < LONG; ++b) {
        std::vector<s88::MidiEvent> m;
        for (const auto& t : TUNE) if (t[0] == b) m.push_back({ 0, uint8_t(t[1]), uint8_t(t[2]), uint8_t(t[3]) });
        float l[N], r[N];
        s.engine().process(l, r, nullptr, N, m.data(), int(m.size()));
        for (int i = 0; i < N; ++i) for (float x : { l[i], r[i] }) all.push_back(int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767)));
    }
    return all;
}
int apart(const Sound& a, const Sound& b) {
    int d = 0;
    for (size_t i = 0; i < a.size(); ++i) if (std::abs(int(b[i])) < 29400) d = std::max(d, std::abs(a[i] - b[i])); // (below the bend)
    return d;
}

void sound() {
    Player p;
    check(peak(p.play(4)) == 0, "silent before it is ready, and it does not wait");
#ifdef __APPLE__
    check(taken == 0, "no allocation in the first silent block: " + std::to_string(taken));
    taken = 0;
#endif
    p.wait();
    check(p.get("ready") == "1", "ready");
#if defined(__aarch64__)
    const auto fpcr = [] {
        uint64_t value;
        __asm__ __volatile__("mrs %0, fpcr" : "=r"(value));
        return value;
    };
    const auto saved = fpcr();
    bool flushes;
    {
        const s88::isd::FlushDenormals flush;
        flushes = (fpcr() & (1ull << 24)) != 0;
    }
#endif
    const Sound s = tune(p);
#if defined(__aarch64__)
    check(flushes && fpcr() == saved, "denormals flushed and the host FPCR restored");
#endif
    check(peak(s) > 3000, "it plays: peak " + std::to_string(peak(s)));
    check(apart(s, plain(0)) <= 1, "as the engine itself plays it, within 1 of 32767: " + std::to_string(apart(s, plain(0))));
    p.play(1800);
    check(peak(p.play(100)) <= 1, "silent after the last note");
}
void loud() {
    Player p;
    p.wait();
    int most = 0;
    for (int i = 0; i < std::stoi(p.get("preset_count")); ++i) {
        p.set("preset", std::to_string(i));
        for (const char* k : { "resonance", "contour", "accent", "drive", "wild", "volume" }) p.set(k, "1");
        p.play(20, true);
        for (int n : { 24, 36, 43, 60 }) { p.midi(0x90, n, 127); most = std::max(most, peak(p.play(60))); p.midi(0x80, n, 0); }
    }
    check(most > 20000 && most < 32767, "every knob up, it stays under full scale: " + std::to_string(most));
}
void presets() {
    Player p;
    p.wait();
    int worst = 0;
    bool names = true, falls = true;
    const int count = std::stoi(p.get("preset_count"));
    for (int i = 1; i <= count; ++i) {
        p.midi(0x90, 36, 100);
        const Sound before = p.play(60, true);
        p.set("preset", std::to_string(i % count));
        names = names && p.get("preset") == std::to_string(i % count) && !p.get("preset_name").empty();
        const Sound s = p.play(40, true);
        const Sound after = p.play(60, true);
        const int usual = std::max(step(before, 0, before.size()), step(after, 0, after.size()));
        worst = std::max(worst, step(s, 0, s.size()) - usual);
        size_t quiet = 0;
        for (size_t k = 0; k < s.size(); ++k) quiet += s[k] == 0;
        falls = falls && quiet >= N;
        p.midi(0x80, 36, 0);
        p.play(1500);
        const int left = peak(p.play(50));
        if (left > 1) { check(false, "a note held through a change of preset stays: " + std::to_string(left)); return; }
    }
    check(names, "presets by number and name");
    check(falls, "a new preset comes in out of silence");
    check(worst <= 300, "and with no step larger than the sounds have themselves: " + std::to_string(worst));
    p.set("preset", "Scream");
    check(p.get("preset_name") == "Scream", "a preset by its name");
    // (a note given in the moment of the change is late, not lost)
    p.play(200, true);
    p.set("preset", "Deep");
    p.midi(0x90, 36, 100);
    Player::nap(90); // longer than the old timeout without any render
    check(peak(p.play(1)) == 0, "an immediate note never starts on the old preset");
    check(peak(p.play(60, true)) > 1000, "a note in the middle of the change is heard");
}
void knobs() {
    Player p;
    p.wait();
    for (const char* k : { "resonance", "contour", "accent", "drive", "wave" }) p.set(k, "0");
    p.midi(0x90, 36, 100);
    p.play(200, true);
    const Sound was = p.play(60, true);
    Sound s;
    for (int i = 0; i <= 100; ++i) { p.set("cutoff", std::to_string(i / 100.)); const Sound x = p.play(2, true); s.insert(s.end(), x.begin(), x.end()); }
    const Sound now = p.play(60, true);
    check(peak(s) > 500 && step(now, 0, now.size()) != step(was, 0, was.size()), "a knob is heard");
    const int usual = std::max(step(was, 0, was.size()), step(now, 0, now.size()));
    check(step(s, 0, s.size()) <= usual * 1.3 + 100, "turning it makes no click: " + std::to_string(step(s, 0, s.size())) + " beside " + std::to_string(usual));
    p.set("cutoff", "7");
    check(p.get("cutoff") == "1.000000", "a knob stops at its end");
}
void state() {
    Player a, b;
    a.set("preset", "Rubber"); // (before it is ready, as a host restoring a set may)
    a.set("cutoff", "0.71");
    a.set("decay", "0.123456");
    const std::string s = a.get("state");
    b.set("state", s);
    check(b.get("state") == s && s.find("Rubber") != std::string::npos, "the state comes back: " + s.substr(0, 60));
    a.wait();
    b.wait();
    check(tune(a) == tune(b), "and sounds the same to the bit");
    b.set("state", "{\"cutoff\": 0.5, \"later\": [1, {\"x\": \"y\"}], \"preset\" : \"Deep\"}");
    check(b.get("preset_name") == "Deep" && b.get("cutoff") == "0.500000", "a state in another order, with things it does not know");
    for (const char* k : { "ui_hierarchy", "chain_params", "state", "now" }) {
        const s88::Json j = s88::Json::parse(b.get(k));
        check(j.isObject() || j.isArray(), std::string(k) + " is JSON");
    }
    check(b.get("now").find("98.5") != std::string::npos, "it passes on the tempo");
    char small[8];
    check(api->get_param(b.it, "chain_params", small, 8) == -1, "an answer with no room is refused, not cut");
}
void nonsense() {
    for (void* none : { static_cast<void*>(nullptr) }) {
        int16_t out[256];
        char b[8];
        api->on_midi(none, nullptr, 3, 0);
        api->set_param(none, nullptr, nullptr);
        api->get_param(none, "state", b, 8);
        api->get_error(none, b, 8);
        api->render_block(none, out, 128);
        api->destroy_instance(none);
    }
    check(api->create_instance(nullptr, nullptr) == nullptr, "no folder, no instance");
    {
        Player lost("/nowhere");
        char e[64] {};
        for (int i = 0; i < 100 && !api->get_error(lost.it, e, 64); ++i) Player::nap(5);
        check(*e && peak(lost.play(10)) == 0, std::string("no bank: silent with error ") + e);
    }
    Player p;
    std::string deep(100000, '[');
    unsigned r = 5;
    const auto roll = [&r](int n) { r = r * 1103515245u + 12345u; return int(r >> 16) % n; };
    const std::vector<std::string> keys = { "", "preset", "state", "cutoff", "volume", "sweep", "x", "ui_hierarchy", deep };
    const std::vector<std::string> vals = { "", "-1", "99999999999", "nan", "inf", "1e99", "0.5", "{", "{\"", "{\"preset\"", "{\"preset\":\"", "{\"cutoff\":}",
        "{\"cutoff\":1e99,\"preset\":\"Climb\"}", "\"\"\"\":::", "\xff\xfe", deep, "\"" + deep, "3" };
    bool sane = true;
    for (int i = 0; i < 6000; ++i) {
        const uint8_t m[] = { uint8_t(roll(256)), uint8_t(roll(256)), uint8_t(roll(256)) };
        playing = true;
        api->on_midi(p.it, m, roll(5) - 1, roll(7));
        playing = false;
        if (!roll(4)) p.set(keys[size_t(roll(int(keys.size())))].c_str(), vals[size_t(roll(int(vals.size())))]);
        if (!roll(8)) p.get(keys[size_t(roll(int(keys.size())))].c_str());
        int16_t out[2 * 1000 + 2];
        const int n = std::vector<int> { 128, 0, -5, 1, 127, 129, 1000 }[size_t(roll(7))];
        out[2 * std::max(0, n)] = 1234;
        playing = true;
        api->render_block(p.it, out, n);
        playing = false;
        sane = sane && out[2 * std::max(0, n)] == 1234;
        if (!roll(40)) Player::nap(3);
    }
    check(sane, "nonsense in every call, and nothing written past the end");
    for (int i = 0; i < 1000; ++i) { p.midi(0x90, 30 + i % 40, 100); if (i > 500) p.midi(0x80, 30 + i % 40, 0); }
    p.play(40, true);
    p.set("preset", "0");
    p.play(40, true);
    p.midi(0x90, 40, 100);
    check(peak(p.play(80, true)) > 1000, "it still plays");
    p.midi(0x80, 40, 0);
    p.set("all_notes_off", "1");
    p.play(1800);
    check(peak(p.play(50)) <= 1, "and no note is stuck, though more came than it has room for");
    p.midi(0x90, 3, 127, FROM_PADS);
    check(peak(p.play(50)) <= 1, "a finger on a knob is not a note");
    for (int i = 0; i < 20; ++i) Player quick;
    check(true, "made and let go twenty times before it was ready");
}
void boundaries() {
    Player p;
    const auto before = p.get("state");
    for (const char* badState : { R"({"v":2,"cutoff":0})", R"({"v":1,"cutoff":0)",
                                  R"({"later":{"preset":"Deep","cutoff":0}})", R"({"preset":"Gone","cutoff":0})" })
        p.set("state", badState);
    p.set("state", R"({"cutoff":0})" + std::string(9000, ' '));
    p.set("cutoff", "0junk");
    p.set("preset", "1.5");
    check(before == p.get("state"), "future, malformed, nested and oversized state ignored");
    char b[3] = { 'x', 'x', 'x' };
    const bool shortAnswer = api->get_param(p.it, "preset", b, 1) == -1 && !b[0] && b[1] == 'x';
    check(shortAnswer && api->get_param(p.it, "preset", b, 2) == 1 && b[1] == 0 && b[2] == 'x',
          "exact fit includes the terminator");
    check(api->get_param(p.it, "unknown", b, 3) == -1 && !b[0], "no stale output");
    b[0] = 'x';
    api->get_error(p.it, b, -1);
    api->get_param(p.it, nullptr, b, 0);
    api->get_param(p.it, "now", nullptr, INT_MAX);
    api->set_param(p.it, nullptr, nullptr);
    api->on_midi(p.it, nullptr, INT_MAX, FROM_HOST);
    api->render_block(p.it, nullptr, 128);
    int16_t one = 7;
    api->render_block(p.it, &one, INT_MAX);
    check(b[0] == 'x' && one == 7 && !api->create_instance("", nullptr), "invalid arguments are harmless");
    char temp[] = "/tmp/s88-bank-XXXXXX";
    if (!mkdtemp(temp)) { check(false, "temporary bank"); return; }
    const auto file = std::string(temp) + "/bank.txt";
    std::ifstream bank(folder + "/bank.txt");
    std::string data((std::istreambuf_iterator<char>(bank)), {});
    data.resize(data.size() - 5); // same number of lines
    std::ofstream(file) << data;
    {
        Player cut(temp);
        char error[64] {};
        for (int i = 0; i < 100 && !api->get_error(cut.it, error, 64); ++i) Player::nap(5);
        check(*error && cut.get("ready") == "0" && !peak(cut.play(2)), "cut last preset refuses the whole bank");
    }
    std::remove(file.c_str());
    rmdir(temp);
}
void notes() {
    Player p;
    if (!p.wait()) return;
    p.midi(0x90, 42, 127);
    check(peak(p.play(20)) > 1000, "note on");
    const uint8_t up[] = { 42, 0 }, down[] = { 42, 110 }, clock[] = { 0xf8 };
    api->on_midi(p.it, clock, 1, FROM_HOST);
    api->on_midi(p.it, up, 2, FROM_HOST);
    p.play(1600);
    check(peak(p.play(10)) <= 1, "running status and velocity zero release the note");
    api->on_midi(p.it, down, 2, FROM_USB);
    check(peak(p.play(10)) <= 1, "running status stays with its source");
    p.midi(0xb0, 64, 127);
    p.midi(0x90, 42, 100);
    p.midi(0xb0, 66, 127);
    p.play(10);
    p.set("panic", "1");
    p.midi(0x90, 43, 100);
    check(peak(p.play(30)) > 1000, "a note after panic in the same block survives");
    p.midi(0x90, 43, 0);
    p.play(1600);
    check(peak(p.play(10)) <= 1, "both pedals come up on panic");
    for (int cc : { 120, 123, 121 }) {
        p.midi(0x90, 42, 110);
        p.play(10);
        p.midi(0xb0, 64, 127);
        p.midi(0x90, 42, 0);
        p.midi(0xb0, cc, 0);
        p.play(1600);
        check(peak(p.play(10)) <= 1, "pedal release on CC " + std::to_string(cc));
    }
    p.midi(0x90, 42, 110);
    p.play(10);
    for (int i = 0; i < 300; ++i) p.midi(0x90, 43, 110);
    p.midi(0x80, 43, 0);
    p.play(1600);
    check(peak(p.play(10)) <= 1, "overflow recovers without an explicit panic");
}
void threads() {
    Player p;
    if (!p.wait()) return;
    p.midi(0x90, 36, 100);
    p.play(5);
    p.set("preset", "Rubber");
    const auto a = p.get("state");
    p.set("preset", "Deep");
    const auto b = p.get("state");
    std::atomic<bool> done { false };
    std::thread controls([&] {
        for (unsigned i = 0; !done; ++i) {
            api->set_param(p.it, "state", (i % 2 ? a : b).c_str());
            if (i % 50 == 0) Player::nap(1);
        }
    });
    std::thread churn([] {
        for (int i = 0; i < 10; ++i) {
            Player other;
            Player::nap(i % 2 ? 22 : 1);
            api->set_param(other.it, "preset", "Deep");
            int16_t block[2 * N];
            api->render_block(other.it, block, N);
        }
    });
    bool whole = true;
    for (int i = 0; i < 80; ++i) {
        const auto value = p.get("state");
        if (value != a && value != b) whole = false;
        p.play(1, true);
    }
    done = true;
    controls.join();
    churn.join();
    check(whole, "other instances come and go during concurrent state and render calls");
    void* late = p.it;
    p.it = nullptr;
    done = false;
    std::thread audio([&] {
        int16_t block[2 * N];
        while (!done) api->render_block(late, block, N);
    });
    Player::nap(5);
    api->destroy_instance(late);
    done = true;
    audio.join();
    Player next;
    api->destroy_instance(late);
    api->set_param(late, "preset", "Deep");
    int16_t pair[] = { 1, 1 };
    api->render_block(late, pair, 1);
    check(!pair[0] && !pair[1] && next.get("preset") == "0", "late calls cannot reach a replacement");
}
void times() {
    const double before = megabytes();
    const auto t0 = Clock::now();
    Player p;
    if (!p.wait()) return;
    const double loaded = std::chrono::duration<double, std::milli>(Clock::now() - t0).count(), one = megabytes();
    p.set("wild", "1");
    p.set("drive", "1");
    p.play(20, true);
    int high = 0;
    std::vector<double> us;
    for (int i = 0; i < 6000; ++i) {
        if (i % 40 == 0) p.midi(0x90, 30 + i / 40 % 24, i % 80 ? 127 : 90);
        if (i % 40 == 30) p.midi(0x80, 30 + i / 40 % 24, 0);
        int16_t out[2 * N];
        const auto a = Clock::now();
        api->render_block(p.it, out, N);
        us.push_back(std::chrono::duration<double, std::micro>(Clock::now() - a).count());
        for (auto x : out) high = std::max(high, std::abs(int(x)));
    }
    if (!high || p.get("ready") != "1") { check(false, "timing run lost sound"); return; }
    std::sort(us.begin(), us.end());
    double sum = 0;
    for (double u : us) sum += u;
    {
        Player q;
        if (!q.wait()) return;
        std::printf("memory: %.0f MiB before, %.0f MiB with one, %.0f MiB with two\n", before, one, megabytes());
    }
    std::printf("loading: %.0f ms, on its own thread\n", loaded);
    std::printf("a block of 128 (2902 us long): %.1f us on average, %.1f median, %.1f at 99%%, %.1f at worst\n",
        sum / double(us.size()), us[us.size() / 2], us[us.size() * 99 / 100], us.back());
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 3) { std::puts("portable_host dsp.so MODULE_FOLDER [--time | --raw FILE]"); return 2; }
    void* lib = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!lib) { std::puts(dlerror()); return 1; }
    const auto init = reinterpret_cast<decltype(&move_plugin_init_v2)>(dlsym(lib, "move_plugin_init_v2"));
    if (!init) { std::puts("no move_plugin_init_v2"); return 1; }
    folder = argv[2];
    SchwungHost host {};
    host.api_version = 1; host.sample_rate = RATE; host.frames_per_block = N; host.get_bpm = bpm; host.get_clock_status = clockNow;
    api = init(&host);
    if (!api || api->api_version != 2) { std::puts("wrong module API"); return 1; }
    const std::string how = argc > 3 ? argv[3] : "";
    if (how == "--raw" && argc > 4) {
        Player p;
        if (!p.wait()) return 1;
        const Sound s = tune(p);
        std::ofstream(argv[4], std::ios::binary).write(reinterpret_cast<const char*>(s.data()), long(s.size() * 2));
        return 0;
    }
    if (how != "--time") {
        host.get_bpm = nullptr; // the host table is borrowed only during init

        watch();
        check(api->api_version == 2, "api_version 2");
        for (const auto& part : { sound, loud, presets, knobs, state, nonsense, boundaries, notes, threads }) {
            const int was = taken;
            part();
            if (taken != was) std::printf("allocations in preceding test: %d\n", taken - was);
        }
#ifdef __APPLE__
        check(taken == 0, "after it, nothing allocated or freed in any call but create and destroy: " + std::to_string(taken));
#endif
    }
    if (how == "--time") times();
    dlclose(lib);
    if (how != "--time") std::printf(bad ? "%d FAILED\n" : "all good\n", bad);
    return bad ? 1 : 0;
}
