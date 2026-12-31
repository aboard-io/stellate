// One of our instruments as a sound generator for the portable controller under Schwung (docs/CONTROLS.md, step 3): the engine
// with no JUCE and no JavaScript. What the instrument is comes in Baked.h (tools/portable/bake.mjs): its knobs, its presets' names
// and where each knob stands in each. The songs the engine plays are in bank.txt, beside the library.
//
// MIDI and parameter calls publish bounded messages. Only render touches the
// playing engine. A worker builds snapshots, and waits for a silent block
// before replacing a preset. No caller has to wait for that worker except destroy.
#include "Antialias.h"
#include "Baked.h"
#include "Studio.h"
#include "schwung.h"
#include "yyjson.h"
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <mutex>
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
struct Clock {
    float (*bpm)() = nullptr;
    int (*status)() = nullptr;
};
Clock callbacks;
std::mutex initLock; // init and create only
static_assert(std::atomic<uint64_t>::is_always_lock_free);
static_assert(std::atomic<unsigned>::is_always_lock_free);
static_assert(std::atomic<bool>::is_always_lock_free);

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

// A whole decimal, independent of the host locale. Bound the work and
// give the number reader its own padded input.
bool number(const char* s, double& v) {
    const size_t n = strnlen(s, 32);
    if (!n || n == 32) return false;
    char buf[64] {};
    std::memcpy(buf, s, n);
    yyjson_val x;
    if (yyjson_read_number(buf, &x, 0, nullptr, nullptr) != buf + n) return false;
    v = yyjson_get_num(&x);
    return std::isfinite(v);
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
Wish wishFor(int preset) {
    Wish w;
    w.preset = preset;
    std::copy(STAND[preset], STAND[preset] + KNOBS, w.at.begin());
    return w;
}

// The published index carries a generation to prevent reuse during a read.
// Pin before checking it again. A writer must be the only pin on a spare
// cell. The pin and index operations share the same seq_cst order on ARM.
// No waiting for a preempted writer, even in get_param.
struct Pin {
    std::atomic<unsigned>& pins;
    unsigned before;
    explicit Pin(std::atomic<unsigned>& p) : pins(p), before(p.fetch_add(1)) {}
    ~Pin() { pins.fetch_sub(1); }
};
class Board {
    static constexpr unsigned N = 4;
    struct Cell {
        std::atomic<unsigned> pins { 0 };
        Wish w = wishFor(0);
        char pool[13 * 8192 + 256] {}; // yyjson_read_max_memory_usage, off the audio stack
    } cells[N];
    std::atomic<uint64_t> front { 0 };
public:
    bool read(Wish& w) {
        for (int i = 0; i < 8; ++i) {
            const auto id = front.load();
            Cell& c = cells[id % N];
            Pin pin(c.pins);
            if (front.load() != id) continue;
            w = c.w;
            return true;
        }
        return false;
    }
    template<class Edit> void change(Edit edit) {
        for (unsigned i = 0; i < 16; ++i) {
            auto id = front.load();
            const unsigned next = (id + 1 + i % (N - 1)) % N;
            Cell& c = cells[next];
            Pin pin(c.pins);
            if (pin.before || front.load() != id) continue;
            if (!read(c.w)) continue;
            if (!edit(c.w, c.pool, sizeof c.pool)) return;
            if (front.compare_exchange_strong(id, (id / N + 1) * N + next)) return;
        }
    }
};

// Only version 1 and the original unversioned form. Parse the whole
// object before publishing anything. Nested keys never become knobs.
bool restore(Wish& w, const char* s, char* pool, size_t size) {
    const size_t n = strnlen(s, 8193);
    yyjson_alc alc;
    if (!n || n > 8192 || !yyjson_alc_pool_init(&alc, pool, size)) return false;
    auto* doc = yyjson_read_opts(const_cast<char*>(s), n, 0, &alc, nullptr);
    if (!doc) return false;
    auto* obj = yyjson_doc_get_root(doc);
    auto* version = yyjson_obj_get(obj, "v");
    bool valid = yyjson_is_obj(obj) && (!version || yyjson_get_num(version) == 1);
    if (auto* name = yyjson_obj_get(obj, "preset")) {
        const int i = yyjson_is_str(name) ? presetOf(yyjson_get_str(name), yyjson_get_len(name)) : -1;
        if (i < 0) valid = false;
        else w = wishFor(i);
    }
    for (size_t k = 0; k < KNOBS; ++k) {
        auto* x = yyjson_obj_get(obj, KNOB[k].id);
        if (!x) continue;
        if (!yyjson_is_num(x)) valid = false;
        else w.at[k] = float(std::clamp(yyjson_get_num(x), 0., 1.));
    }
    yyjson_doc_free(doc);
    return valid;
}

class Module {
public:
    Module(const char* dir, Clock clock) : host(clock), bank(std::string(dir) + "/bank.txt") {
        // (an ordinary thread, though the audio's should make it)
        pthread_attr_t a;
        const sched_param p {};
        if (pthread_attr_init(&a)) throw std::runtime_error("thread attributes");
        const auto go = [](void* me) -> void* { static_cast<Module*>(me)->work(); return nullptr; };
        const int no = pthread_attr_setstacksize(&a, 2 << 20)
            || pthread_attr_setinheritsched(&a, PTHREAD_EXPLICIT_SCHED)
            || pthread_attr_setschedpolicy(&a, SCHED_OTHER)
            || pthread_attr_setschedparam(&a, &p)
            || pthread_create(&worker, &a, go, this);
        pthread_attr_destroy(&a);
        if (no) throw std::runtime_error("thread");
    }
    ~Module() {
        stop = true;
        pthread_join(worker, nullptr);
    }

    void midi(const uint8_t* m, int len, int source) {
        if (source < 0 || source > FROM_HOST || len < 1 || len > 3) return;
        Pin pin(sending);
        if (pin.before) { panic.fetch_add(1); return; }
        auto& status = running[source];
        if (*m >= 0xf8) return; // realtime leaves running status alone
        if (*m >= 0xf0) { status = 0; return; }
        if (*m >= 0x80) { status = *m++; --len; }
        const int kind = status & 0xf0;
        if (!kind || kind == 0xc0 || len != (kind == 0xd0 ? 1 : 2)) return;
        if (m[0] > 127 || (len == 2 && m[1] > 127)) return;
        if (source == FROM_PADS && m[0] < 10 && (kind == 0x80 || kind == 0x90)) return;
        // The host routes channels. Keep running status separate for each source.
        const s88::MidiEvent e { 0, uint8_t(kind), m[0], uint8_t(len == 2 ? m[1] : 0) };
        const unsigned epoch = panic.load();
        if (kind == 0xb0 && (e.d1 == 120 || e.d1 == 121 || e.d1 == 123)) {
            // Release sustained keys before resetting their controllers.
            if (!messages.push({ epoch, { 0, 0xb0, 64, 0 } })
                || !messages.push({ epoch, { 0, 0xb0, 66, 0 } })) {
                panic.fetch_add(1);
                return;
            }
        }
        if (!messages.push({ epoch, e })) panic.fetch_add(1);
    }

    void set(const char* key, const char* val) {
        if (is(key, "all_notes_off") || is(key, "panic")) { panic.fetch_add(1); return; }
        if (!val || !*val) return;
        board.change([&](Wish& w, char* pool, size_t size) {
            double v = 0;
            if (is(key, "state")) return restore(w, val, pool, size);
            if (is(key, "preset")) {
                int i = presetOf(val, strnlen(val, 64));
                if (i < 0 && number(val, v) && v >= 0 && v < PRESETS && v == int(v)) i = int(v);
                if (i < 0) return false;
                w = wishFor(i);
            } else {
                const int k = knobOf(key, strnlen(key, 64));
                if (k < 0 || !number(val, v)) return false;
                w.at[size_t(k)] = float(std::clamp(v, 0., 1.));
            }
            return true;
        });
    }

    int get(const char* key, char* buf, int len) {
        Wish wish;
        if (!board.read(wish)) return -1;
        Out o { buf, len };
        if (is(key, "state")) state(o, wish);
        else if (is(key, "now")) now(o, wish);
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

    void fault() {
        failed.store(true);
        ready.store(false);
    }

    void render(int16_t* out, int frames) {
        Pin pin(rendering);
        if (pin.before || !ready.load() || failed.load()) {
            std::fill_n(out, 2 * frames, int16_t(0));
            return;
        }
        const s88::isd::FlushDenormals flush;
        for (int done = 0; done < frames; done += BLOCK)
            piece(out + 2 * done, std::min(BLOCK, frames - done));
    }

private:
    // An epoch cancels older queued notes without losing a later strike.
    int events(size_t available) {
        int count = 0;
        Message m;
        for (size_t i = 0; i < available && messages.pop(m); ++i) {
            if (seen != m.epoch) count = release(m.epoch);
            queue[size_t(count++)] = m.event;
        }
        const unsigned current = panic.load();
        return current == seen ? count : release(current);
    }
    int release(unsigned epoch) {
        seen = epoch;
        queue[0] = { 0, 0xb0, 64, 0 };
        queue[1] = { 0, 0xb0, 66, 0 };
        queue[2] = { 0, 0xb0, 123, 0 };
        return 3;
    }

    void piece(int16_t* out, int n) {
        const auto phase = handoff.load(std::memory_order_acquire);
        if (phase == Quiet) {
            std::fill_n(out, 2 * n, int16_t(0));
            return;
        }
        // A preset request can precede the worker's next poll by a whole block.
        // Hold its notes immediately. Consume the new snapshot once in silence.
        Wish w;
        const bool shut = phase == Fade || settling;
        // Acquire the MIDI prefix before the wish. A later strike cannot
        // sneak into this block after we have checked its preset.
        const auto available = messages.available();
        const bool play = !shut && board.read(w) && w.preset == loaded;
        settling = false;
        const int count = play ? events(available) : 0;
        studio->engine().process(left.data(), right.data(), nullptr, n, queue.data(), count);
        for (int i = 0; i < n; ++i) {
            if (shut) gain = std::max(0, gain - UP);
            else gain = std::min(FULL, gain + DOWN);
            const float g = float(gain) / FULL;
            out[2 * i] = sample(left[size_t(i)] * g);
            out[2 * i + 1] = sample(right[size_t(i)] * g);
        }
        if (phase == Fade && gain == 0) {
            settling = true;
            handoff.store(Quiet, std::memory_order_release);
        }
    }

    void state(Out& o, const Wish& wish) const {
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
    void now(Out& o, const Wish& wish) const {
        const float bpm = host.bpm ? host.bpm() : 120;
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
        o.add(host.status && host.status() == CLOCK_RUNNING ? 1 : 0);
        o.add(",\"ready\":");
        o.add(ready.load() ? 1 : 0);
        o.add(",\"error\":\"");
        o.add(wrong());
        o.add("\"}");
    }
    const char* wrong() const {
        if (!failed.load()) return "";
        return bankOk.load() ? "Sound engine failed" : "Check bank.txt";
    }

    // ---- the worker's thread
    void work() {
        try {
            calm();
            if (stop) return;
            read();
            if (stop) return;
            bankOk.store(true);
            studio = std::make_unique<s88::Studio>();
            if (stop) return;
            studio->prepare(RATE, BLOCK);
            Wish w;
            while (!stop && !board.read(w)) nap();
            if (stop) return;
            load(w);
            ready.store(true);
            for (unsigned tick = 0; !stop && !failed; ++tick) {
                if (board.read(w)) follow(w);
                if (tick % 10 == 0) studio->engine().collectGarbage();
                nap();
            }
        } catch (...) {
            fault();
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
        // Refuse pipes, overlong files, old banks and partial copies before
        // asking the engine to parse even the first song.
        std::string data(BANK_SIZE, ' ');
        const int fd = open(bank.c_str(), O_RDONLY | O_NONBLOCK | O_CLOEXEC | O_NOFOLLOW);
        if (fd < 0) throw std::runtime_error("bank");
        struct stat info {};
        size_t n = 0;
        if (!fstat(fd, &info) && S_ISREG(info.st_mode) && info.st_size == BANK_SIZE) {
            while (n < data.size() && !stop) {
                const auto got = ::read(fd, data.data() + n, data.size() - n);
                if (got <= 0) break;
                n += size_t(got);
            }
        }
        close(fd);
        if (stop) return;
        uint32_t hash = 2166136261u;
        for (unsigned char c : data) hash = (hash ^ c) * 16777619u;
        if (n != BANK_SIZE || hash != BANK_HASH) throw std::runtime_error("bank");
        for (size_t i = 0; i < n;) {
            const auto end = data.find('\n', i);
            songs.push_back(data.substr(i, end - i));
            if (end == std::string::npos) break;
            i = end + 1;
        }
        if (songs.size() != size_t(PRESETS)) throw std::runtime_error("bank");
    }
    void load(const Wish& w) {
        const Json j = Json::parse(songs[size_t(w.preset)]);
        if (!studio->setSong(j["song"], true)) throw std::runtime_error("song");
        loaded = w.preset;
        in = wishFor(w.preset);
        turn(w);
    }
    /** the knobs that are not where the song has them */
    void turn(const Wish& w) {
        if (in.at == w.at) return;
        Json edits = Json::array();
        for (size_t k = 0; k < KNOBS; ++k) {
            if (w.at[k] == in.at[k]) continue;
            in.at[k] = w.at[k];
            Json e = Json::array();
            e.push(Json::parse(KNOB[k].path));
            e.push(Json(value(KNOB[k], w.at[k])));
            edits.push(std::move(e));
        }
        if (edits.size() && !studio->setValues(edits)) throw std::runtime_error("knob");
    }
    static double value(const Knob& k, double x) {
        const double p = x * (k.n - 1);
        const int i = std::min(int(p), k.n - 2);
        return k.t[i] + (k.t[i + 1] - k.t[i]) * (p - i);
    }
    void follow(Wish w) {
        if (w.preset == in.preset) { turn(w); return; }
        handoff.store(Fade, std::memory_order_release);
        // Only audio can grant Quiet. With the transport stopped, wait for
        // render to resume or destroy to cancel. Time is never an acknowledgement.
        while (!stop && !failed && handoff.load(std::memory_order_acquire) != Quiet) nap();
        while (!stop && !board.read(w)) nap();
        if (stop || failed) return;
        load(w);
        handoff.store(Play, std::memory_order_release);
    }

    Clock host;
    Board board;
    struct Message { unsigned epoch; s88::MidiEvent event; };
    s88::Fifo<Message, QUEUE + 1> messages;
    std::atomic<unsigned> sending { 0 }, rendering { 0 }, panic { 0 };
    uint8_t running[FROM_HOST + 1] {};
    unsigned seen = 0;
    static constexpr int FULL = DOWN * UP;
    std::array<s88::MidiEvent, QUEUE + 3> queue {};
    std::array<float, BLOCK> left {}, right {};
    int gain = FULL, loaded = 0;
    bool settling = false;
    enum Phase { Play, Fade, Quiet };
    static_assert(std::atomic<Phase>::is_always_lock_free);
    std::atomic<Phase> handoff { Play };
    std::atomic<bool> bankOk { false }, ready { false }, failed { false }, stop { false };
    std::unique_ptr<s88::Studio> studio;
    std::string bank;
    std::vector<std::string> songs;
    Wish in;
    pthread_t worker {};
};

// ------------------------------------------------------------------ the host's calls
// Opaque generation handles. A late call must never dereference a freed
// module, even when its address has been reused. Only destroy waits.
constexpr uintptr_t SLOTS = 64, BUSY = 1;
struct Slot {
    std::atomic<uintptr_t> id { 0 };
    std::atomic<unsigned> users { 0 };
    Module* instance = nullptr;
};
Slot slots[SLOTS];
std::atomic<uintptr_t> generation { 1 };

struct Call {
    Pin pin;
    Module* instance;
    explicit Call(void* p) : Call(reinterpret_cast<uintptr_t>(p), slots[reinterpret_cast<uintptr_t>(p) % SLOTS]) {}
    Call(uintptr_t id, Slot& slot) : pin(slot.users),
        instance(id >= SLOTS && slot.id.load() == id ? slot.instance : nullptr) {}
};

void* create(const char* dir, const char*) noexcept {
    if (!dir || !*dir || strnlen(dir, 4096) == 4096) return nullptr;
    try {
        Clock clock;
        {
            std::lock_guard<std::mutex> guard(initLock);
            clock = callbacks;
        }
        for (uintptr_t i = 0; i < SLOTS; ++i) {
            auto& slot = slots[i];
            uintptr_t empty = 0;
            if (!slot.id.compare_exchange_strong(empty, BUSY)) continue;
            try {
                slot.instance = new Module(dir, clock);
            } catch (...) {
                slot.id.store(0);
                return nullptr;
            }
            const auto id = generation.fetch_add(1) * SLOTS + i;
            slot.id.store(id);
            return reinterpret_cast<void*>(id);
        }
    } catch (...) {}
    return nullptr;
}
void destroy(void* p) noexcept {
    auto id = reinterpret_cast<uintptr_t>(p);
    auto& slot = slots[id % SLOTS];
    if (id < SLOTS || !slot.id.compare_exchange_strong(id, BUSY)) return;
    while (slot.users.load()) std::this_thread::yield();
    delete slot.instance;
    slot.id.store(0);
}
void onMidi(void* p, const uint8_t* m, int len, int source) noexcept {
    Call c(p);
    if (c.instance && m) c.instance->midi(m, len, source);
}
void setParam(void* p, const char* key, const char* val) noexcept {
    Call c(p);
    if (c.instance && key) c.instance->set(key, val);
}
int getParam(void* p, const char* key, char* buf, int len) noexcept {
    if (!buf || len <= 0) return -1;
    *buf = 0;
    Call c(p);
    try {
        if (c.instance && key) return c.instance->get(key, buf, len);
    } catch (...) { *buf = 0; }
    return -1;
}
int getError(void* p, char* buf, int len) noexcept {
    if (!buf || len <= 0) return 0;
    *buf = 0;
    Call c(p);
    return c.instance ? c.instance->error(buf, len) : 0;
}
void render(void* p, int16_t* out, int frames) noexcept {
    if (!out || frames <= 0 || frames > 65536) return;
    Call c(p);
    try {
        if (c.instance) return c.instance->render(out, frames);
    } catch (...) { c.instance->fault(); }
    std::fill_n(out, 2 * frames, int16_t(0));
}
SchwungPlugin plugin { 2, create, destroy, onMidi, setParam, getParam, getError, render };
} // namespace

SchwungPlugin* move_plugin_init_v2(const SchwungHost* h) noexcept {
    try {
        std::lock_guard<std::mutex> guard(initLock);
        callbacks = h && h->api_version == 1 ? Clock { h->get_bpm, h->get_clock_status } : Clock {};
        return &plugin;
    } catch (...) { return nullptr; }
}
