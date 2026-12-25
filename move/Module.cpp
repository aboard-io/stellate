// One of our instruments as a sound generator for the Ableton Move under Schwung (docs/CONTROLS.md, step 3): the engine
// with no JUCE and no JavaScript. What the instrument is comes in Baked.h (move/bake.mjs): its knobs, its presets' names
// and where each knob stands in each. The songs the engine plays are in bank.txt, beside the library.
//
// Two threads. The host's plays, takes MIDI and is told the knobs: it only writes numbers down (Wish). Ours, the worker,
// loads, reads the wish and puts it in the song. For another preset it asks for quiet, waits for it, changes the song and
// lets the sound back; a note that comes meanwhile waits those few milliseconds.
#include "Antialias.h"
#include "Baked.h"
#include "Studio.h"
#include "schwung.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <memory>
#include <pthread.h>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>
#ifdef __linux__
#include <sched.h>
#endif

namespace {
using s88::Json;
constexpr int RATE = 44100, BLOCK = 128, QUEUE = 256;
constexpr int DOWN = 256, UP = 64; // (samples to fall silent, and to come back)
const SchwungHost* host = nullptr;

// ------------------------------------------------------------------ text, with nothing allocated
/** Text into the host's buffer. Text that does not fit is not cut, since half a JSON is worse than none. */
struct Out {
    char* to;
    int room, n = 0;
    void add(const char* s) { while (*s) add(*s++); }
    void add(char c) { if (n < room - 1) to[n] = c; ++n; }
    void add(int v) {
        char d[12];
        int k = 0;
        if (v < 0) { add('-'); v = -v; }
        do d[k++] = char('0' + v % 10); while (v /= 10);
        while (k) add(d[--k]);
    }
    /** a number from 0 up, to so many places */
    void add(double v, int places) {
        int one = 1;
        for (int i = 0; i < places; ++i) one *= 10;
        const int all = int(std::lround(v * one));
        add(all / one);
        add('.');
        for (int d = one / 10; d; d /= 10) add(char('0' + all / d % 10));
    }
    int end() {
        if (n >= room) { to[0] = 0; return -1; }
        to[n] = 0;
        return n;
    }
};

/** the number a text begins with, or false: no number, or not a finite one */
bool number(const char* s, float& v) {
    char t[32];
    size_t n = 0;
    while (n < sizeof t - 1 && s[n] && std::strchr("+-.0123456789eE", s[n])) { t[n] = s[n]; ++n; }
    t[n] = 0;
    char* end = t;
    v = std::strtof(t, &end);
    return end != t && std::isfinite(v);
}
int knobOf(const char* id, size_t n) {
    for (int k = 0; k < KNOBS; ++k)
        if (std::strlen(KNOB[k].id) == n && !std::memcmp(KNOB[k].id, id, n)) return k;
    return -1;
}
int presetOf(const char* name, size_t n) {
    for (int i = 0; i < PRESETS; ++i)
        if (std::strlen(PRESET[i]) == n && !std::memcmp(PRESET[i], name, n)) return i;
    return -1;
}
bool is(const char* a, const char* b) { return !std::strcmp(a, b); }

/** as it is up to 0.9; from there it bends, and never reaches 1 */
int16_t sample(float x) {
    constexpr float KNEE = 0.9f, REST = 1 - KNEE;
    if (std::isnan(x)) x = 0;
    const float a = std::fabs(x);
    if (a > KNEE) x = std::copysign(KNEE + REST * std::tanh((a - KNEE) / REST), x);
    return int16_t(std::lround(x * 32767));
}

// ------------------------------------------------------------------ what is asked for
struct Wish {
    int preset = 0;
    std::array<float, KNOBS> at {}; // (each knob from 0 to 1)
};
/** The wish, written by the host's thread and read whole by the worker: an odd count says it is being written. */
class Board {
public:
    void write(const Wish& w) {
        count.fetch_add(1);
        preset.store(w.preset);
        for (size_t k = 0; k < KNOBS; ++k) at[k].store(w.at[k]);
        count.fetch_add(1);
    }
    Wish read() const {
        Wish w;
        for (;;) {
            const unsigned was = count.load();
            w.preset = preset.load();
            for (size_t k = 0; k < KNOBS; ++k) w.at[k] = at[k].load();
            if (!(was & 1) && count.load() == was) return w;
            std::this_thread::yield();
        }
    }
private:
    std::atomic<unsigned> count { 0 };
    std::atomic<int> preset { 0 };
    std::array<std::atomic<float>, KNOBS> at {};
};
Wish wishFor(int preset) {
    Wish w;
    w.preset = preset;
    std::copy(STAND[preset], STAND[preset] + KNOBS, w.at.begin());
    return w;
}

// ------------------------------------------------------------------ the instrument
class Module {
public:
    explicit Module(const char* dir) : bank(std::string(dir) + "/bank.txt") {
        board.write(wish);
        // (an ordinary thread, though the audio's should make it)
        pthread_attr_t a;
        const sched_param p {};
        pthread_attr_init(&a);
        pthread_attr_setstacksize(&a, 2 << 20);
        pthread_attr_setinheritsched(&a, PTHREAD_EXPLICIT_SCHED);
        pthread_attr_setschedpolicy(&a, SCHED_OTHER);
        pthread_attr_setschedparam(&a, &p);
        const auto go = [](void* me) -> void* { static_cast<Module*>(me)->work(); return nullptr; };
        const int no = pthread_create(&worker, &a, go, this);
        pthread_attr_destroy(&a);
        if (no) throw std::runtime_error("thread");
    }
    ~Module() {
        stop = true;
        pthread_join(worker, nullptr);
    }

    // ---- the host's thread
    void midi(const uint8_t* m, int len, int source) {
        if (source == FROM_EFFECTS || source == FROM_TOUCH || len < 2) return;
        const int kind = m[0] & 0xF0;
        const bool note = kind == 0x80 || kind == 0x90;
        if (kind < 0x80 || kind == 0xC0 || kind == 0xF0 || m[1] > 127) return;
        if (kind != 0xD0 && (len < 3 || m[2] > 127)) return;
        if (note && source == FROM_MOVE && m[1] < 10) return; // (a finger on a knob)
        // (any channel is ours: the host has already chosen what comes here)
        const s88::MidiEvent e { 0, uint8_t(kind), m[1], uint8_t(kind == 0xD0 ? 0 : m[2]) };
        if (queued < QUEUE) queue[size_t(queued++)] = e;
        else if (kind == 0x80 || (kind == 0x90 && !m[2]) || kind == 0xB0) lost = true;
    }

    void set(const char* key, const char* val) {
        float v = 0;
        if (is(key, "preset")) {
            int i = presetOf(val, strnlen(val, 64));
            if (i < 0 && number(val, v) && v >= 0 && v < float(PRESETS)) i = int(v);
            if (i < 0) return;
            wish = wishFor(i);
        } else if (is(key, "state")) {
            if (!restore(val)) return;
        } else if (is(key, "all_notes_off") || is(key, "panic")) {
            lost = true;
            return;
        } else {
            const int k = knobOf(key, strnlen(key, 64));
            if (k < 0 || !number(val, v)) return;
            wish.at[size_t(k)] = std::clamp(v, 0.f, 1.f);
        }
        board.write(wish);
    }

    int get(const char* key, char* buf, int len) const {
        Out o { buf, len };
        if (is(key, "state")) state(o);
        else if (is(key, "now")) now(o);
        else if (is(key, "preset")) o.add(wish.preset);
        else if (is(key, "preset_count")) o.add(PRESETS);
        else if (is(key, "preset_name") || is(key, "name")) o.add(PRESET[wish.preset]);
        else if (is(key, "ui_hierarchy")) o.add(HIERARCHY);
        else if (is(key, "chain_params")) o.add(PARAMS);
        else if (is(key, "ready")) o.add(ready.load() ? 1 : 0);
        else if (const int k = knobOf(key, strnlen(key, 64)); k >= 0) o.add(wish.at[size_t(k)], 6);
        else return -1;
        return o.end();
    }
    int error(char* buf, int len) const {
        Out o { buf, len };
        o.add(wrong());
        return std::max(0, o.end());
    }

    void render(int16_t* out, int frames) {
        const s88::isd::FlushDenormals flush;
        if (!ready.load()) {
            // (the engine keeps a little memory for each thread, which the system allocates when a thread first asks for
            // it. That is here, once, while there is no sound to disturb)
            [[maybe_unused]] static thread_local volatile char own;
            own = 1;
            std::fill(out, out + 2 * frames, int16_t(0));
            queued = 0;
            return;
        }
        for (int done = 0; done < frames; done += BLOCK) piece(out + 2 * done, std::min(BLOCK, frames - done));
    }

private:
    // ---- the host's thread
    void piece(int16_t* out, int n) {
        auto& e = studio->engine();
        const bool quiet = hush.load();
        if (!quiet && rest > 0) --rest; // (the first piece after a change takes the new song in, unheard)
        const bool shut = quiet || rest > 0;
        if (lost && !shut) { // (the pedal up, then every note off: there is always room for these two)
            queue[size_t(queued++)] = { 0, 0xB0, 64, 0 };
            queue[size_t(queued++)] = { 0, 0xB0, 123, 0 };
            lost = false;
        }
        const int count = shut ? 0 : queued; // (while it is shut the notes wait for the new song)
        if (!shut) queued = 0;
        e.process(left.data(), right.data(), nullptr, n, queue.data(), count);
        for (int i = 0; i < n; ++i) {
            if (shut) gain = std::max(0, gain - UP);
            else gain = std::min(FULL, gain + DOWN);
            const float g = float(gain) / FULL;
            out[2 * i] = sample(left[size_t(i)] * g);
            out[2 * i + 1] = sample(right[size_t(i)] * g);
        }
        if (quiet && gain == 0) { rest = 2; still.store(true); }
    }

    /** {"v":1,"preset":"Climb","cutoff":0.5, ...}: what it does not know it passes over */
    bool restore(const char* s) {
        const char* const end = s + strnlen(s, 8192);
        Wish w = wish;
        bool any = false;
        for (int pass = 0; pass < 2; ++pass) // (the preset first, wherever it stands; then the knobs)
            for (const char* p = s; (p = std::find(p, end, '"')) < end;) {
                const char* key = ++p;
                p = std::find(p, end, '"');
                const size_t n = size_t(p - key);
                if (p < end) ++p;
                while (p < end && *p == ' ') ++p;
                if (p == end || *p != ':') continue;
                ++p;
                while (p < end && *p == ' ') ++p;
                if (p < end && *p == '"') {
                    const char* word = ++p;
                    p = std::find(p, end, '"');
                    const int i = presetOf(word, size_t(p - word));
                    if (p < end) ++p;
                    if (pass || i < 0 || n != 6 || std::memcmp(key, "preset", 6)) continue;
                    w = wishFor(i);
                    any = true;
                } else if (float v = 0; pass && number(p, v)) {
                    const int k = knobOf(key, n);
                    if (k < 0) continue;
                    w.at[size_t(k)] = std::clamp(v, 0.f, 1.f);
                    any = true;
                }
            }
        if (any) wish = w;
        return any;
    }
    void state(Out& o) const {
        o.add("{\"v\":1,\"preset\":\"");
        o.add(PRESET[wish.preset]);
        o.add('"');
        for (size_t k = 0; k < KNOBS; ++k) {
            o.add(",\"");
            o.add(KNOB[k].id);
            o.add("\":");
            o.add(wish.at[k], 6);
        }
        o.add('}');
    }
    /** all its own screen shows, in one answer, since each question costs the screen time */
    void now(Out& o) const {
        const float bpm = host && host->get_bpm ? host->get_bpm() : 120;
        o.add("{\"preset\":");
        o.add(wish.preset);
        o.add(",\"at\":[");
        for (size_t k = 0; k < KNOBS; ++k) {
            if (k) o.add(',');
            o.add(wish.at[k], 4);
        }
        o.add("],\"bpm\":");
        o.add(bpm > 0 && bpm < 1000 ? double(bpm) : 120., 1);
        o.add(",\"playing\":");
        o.add(host && host->get_clock_status && host->get_clock_status() == CLOCK_RUNNING ? 1 : 0);
        o.add(",\"ready\":");
        o.add(ready.load() ? 1 : 0);
        o.add(",\"error\":\"");
        o.add(wrong());
        o.add("\"}");
    }
    const char* wrong() const { return failed.load() ? "bank.txt cannot be read" : ""; }

    // ---- the worker's thread
    void work() {
        calm();
        try {
            auto s = std::make_unique<s88::Studio>();
            s->prepare(RATE, BLOCK);
            read();
            studio = std::move(s);
            load(board.read());
            ready.store(true);
            for (int turn = 0; !stop.load(); ++turn) {
                follow();
                if (turn % 10 == 0) studio->idle();
                nap();
            }
        } catch (...) {
            failed.store(true); // (a sound already playing plays on)
            hush.store(false);
        }
    }
    /** off the core the audio has for itself */
    static void calm() {
#ifdef __linux__
        cpu_set_t cores;
        CPU_ZERO(&cores);
        for (int i = 0; i < 3; ++i) CPU_SET(i, &cores);
        sched_setaffinity(0, sizeof cores, &cores);
#endif
    }
    static void nap() { std::this_thread::sleep_for(std::chrono::milliseconds(3)); }
    void read() {
        std::ifstream f(bank);
        for (std::string line; std::getline(f, line);) if (!line.empty()) songs.push_back(line);
        if (songs.size() != size_t(PRESETS)) throw std::runtime_error("bank");
    }
    void load(const Wish& w) {
        const Json j = Json::parse(songs[size_t(w.preset)]);
        if (!studio->setSong(j["song"])) throw std::runtime_error("song");
        in = wishFor(w.preset);
        turn(w);
    }
    /** the knobs that are not where the song has them */
    void turn(const Wish& w) {
        Json edits = Json::array();
        for (size_t k = 0; k < KNOBS; ++k) {
            if (w.at[k] == in.at[k]) continue;
            in.at[k] = w.at[k];
            Json e = Json::array();
            e.push(Json::parse(KNOB[k].path));
            e.push(Json(value(KNOB[k], w.at[k])));
            edits.push(std::move(e));
        }
        if (edits.size()) studio->setValues(edits);
    }
    static double value(const Knob& k, double x) {
        const double p = x * (k.n - 1);
        const int i = std::min(int(p), k.n - 2);
        return k.t[i] + (k.t[i + 1] - k.t[i]) * (p - i);
    }
    void follow() {
        const Wish w = board.read();
        if (w.preset == in.preset) { turn(w); return; }
        still.store(false);
        hush.store(true);
        for (int i = 0; i < 20 && !still.load() && !stop.load(); ++i) nap(); // (a host that plays nothing gives no answer)
        load(board.read());
        hush.store(false);
    }

    // (the host's thread alone)
    static constexpr int FULL = DOWN * UP;
    Wish wish = wishFor(0);
    std::array<s88::MidiEvent, QUEUE + 2> queue {};
    std::array<float, BLOCK> left {}, right {};
    int queued = 0, gain = FULL, rest = 0;
    bool lost = false; // (a note let go that had no room: all are let go)
    // (between the two)
    Board board;
    std::atomic<bool> ready { false }, failed { false }, stop { false }, hush { false }, still { false };
    // (the worker's; the engine inside plays on the host's thread once it is ready)
    std::unique_ptr<s88::Studio> studio;
    std::string bank;
    std::vector<std::string> songs;
    Wish in;
    pthread_t worker {};
};

// ------------------------------------------------------------------ the host's calls
Module* at(void* p) { return static_cast<Module*>(p); }
void* create(const char* dir, const char*) {
    try { return dir ? new Module(dir) : nullptr; } catch (...) { return nullptr; }
}
void destroy(void* p) { delete at(p); }
void onMidi(void* p, const uint8_t* m, int len, int source) { if (p && m) at(p)->midi(m, len, source); }
void setParam(void* p, const char* key, const char* val) { if (p && key && val) at(p)->set(key, val); }
int getParam(void* p, const char* key, char* buf, int len) { return p && key && buf && len > 0 ? at(p)->get(key, buf, len) : -1; }
int getError(void* p, char* buf, int len) { return p && buf && len > 0 ? at(p)->error(buf, len) : 0; }
void render(void* p, int16_t* out, int frames) {
    if (!out || frames <= 0) return;
    if (p) at(p)->render(out, frames);
    else std::fill(out, out + 2 * frames, int16_t(0));
}
SchwungPlugin plugin { 2, create, destroy, onMidi, setParam, getParam, getError, render };
} // namespace

SchwungPlugin* move_plugin_init_v2(const SchwungHost* h) {
    host = h;
    return &plugin;
}
