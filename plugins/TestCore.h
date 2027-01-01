// SPDX-License-Identifier: MIT
#pragma once
#define S88_CORE_CHECK 1 // (the core gives its parameters the call a host turns them by)
// A host small enough to read, for the tests that hold a plug-in's core directly (settings-check, shell-check): sound, MIDI,
// a listener, and the main thread's timer. It passes on what a careful wrapper would not.
#include "Core.h"
#include <CoreFoundation/CoreFoundation.h>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <pthread.h>

namespace native { bool isMain() { return pthread_main_np() != 0; } }
namespace {
std::filesystem::path baked; // (the folder of the plug-in this process is)
std::string fileText(const std::filesystem::path &file) {
    std::ifstream stream(file, std::ios::binary);
    if (!stream) throw std::runtime_error("Missing " + file.string());
    return {std::istreambuf_iterator<char>(stream), {}};
}
std::string resource(const char *name) {
    // Read the same bytes bundle-check compares to the packed entries.
    const std::string key(name);
    const auto host = baked / "host/plugin.json";
    return fileText(key == "plugin.json" && std::filesystem::is_regular_file(host) ? host
        : key.find('/') != std::string::npos ? baked / "page" / key.substr(key.find('/') + 1)
        : baked / key);
}

std::string fixed(double v, int places) {
    char text[64];
    std::snprintf(text, sizeof text, "%.*f", places, v);
    return text;
}
std::string padded(std::string s, size_t width) { s.resize(std::max(s.size(), width), ' '); return s; }
double now() { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
void rest(int ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }
/** lets the main thread's timers run for MS */
void pump(int ms) { for (const double end = now() + ms; now() < end;) CFRunLoopRunInMode(kCFRunLoopDefaultMode, std::max(0., end - now()) / 1000, false); }

class Sound {
    int frames;
    std::array<std::vector<float>, 2> data;
  public:
    explicit Sound(int n) : frames(n), data{std::vector<float>(size_t(n)), std::vector<float>(size_t(n))} {}
    int size() const { return frames; }
    float get(int c, int i) const { return data[size_t(c)][size_t(i)]; }
    void set(int c, int i, float v) { data[size_t(c)][size_t(i)] = v; }
    float *at(int c) { return data[size_t(c)].data(); }
    const float *at(int c) const { return data[size_t(c)].data(); }
    void clear() { for (auto &d : data) std::fill(d.begin(), d.end(), 0.f); }
    void put(int from, const Sound &s) { for (int c = 0; c < 2; ++c) std::copy_n(s.at(c), s.size(), at(c) + from); }
};

struct Midi {
    struct Event { int numBytes, samplePosition; std::array<uint8_t, 3> data; };
    std::vector<Event> events; // (by time, and in the order they were added where the time is the same)
    void add(const std::array<int, 3> &m, int time) {
        const Event e{3, time, {uint8_t(m[0]), uint8_t(m[1]), uint8_t(m[2])}};
        events.insert(std::upper_bound(events.begin(), events.end(), time, [](int t, const Event &x) { return t < x.samplePosition; }), e);
    }
    /** what of M falls in the LEN samples from FROM, from there on */
    void add(const Midi &m, int from, int len) {
        for (auto e : m.events) if (e.samplePosition >= from && e.samplePosition < from + len) { e.samplePosition -= from; events.push_back(e); }
    }
    void clear() { events.clear(); }
    int getNumEvents() const { return int(events.size()); }
    auto begin() const { return events.begin(); }
    auto end() const { return events.end(); }
};
std::array<int, 3> noteOn(int k, int v) { return {0x90, k, v}; }
std::array<int, 3> noteOff(int k) { return {0x80, k, 0}; }
std::array<int, 3> control(int n, int v) { return {0xB0, n, v}; }
const std::array<int, 3> allNotesOff{0xB0, 123, 0};

struct Random {
    uint64_t state;
    explicit Random(uint64_t seed) : state(seed) {}
    uint32_t next() { state = state * 6364136223846793005u + 1442695040888963407u; return uint32_t(state >> 32); }
    int below(int n) { return int(next() % uint32_t(n)); }
    float unit() { return float(next() >> 8) / float(1 << 24); }
};

/** what a host is told */
struct Listener {
    virtual ~Listener() = default;
    virtual void value(int, float) {}
    virtual void program() {}
    virtual void begins(int) {}
    virtual void ends(int) {}
};

class ShellProcessor : public Core {
    CFRunLoopTimerRef timer = nullptr;
  public:
    ShellProcessor() {
        CFRunLoopTimerContext self{0, this, nullptr, nullptr, nullptr};
        timer = CFRunLoopTimerCreate(nullptr, CFAbsoluteTimeGetCurrent() + 1. / 60, 1. / 60, 0, 0,
            [](CFRunLoopTimerRef, void *p) { static_cast<ShellProcessor *>(p)->timerCallback(); }, &self);
        CFRunLoopAddTimer(CFRunLoopGetMain(), timer, kCFRunLoopDefaultMode);
    }
    ~ShellProcessor() { CFRunLoopTimerInvalidate(timer); CFRelease(timer); }
    void addListener(Listener *l) {
        notify = [l](char kind, int index, float v) {
            if (kind == 'p') l->program();
            if (kind == '=') l->value(index, v);
            if (kind == '(') l->begins(index);
            if (kind == ')') l->ends(index);
        };
    }
    void removeListener() { notify = {}; }
    bool running = false;
    double beat = 0;
    void processBlock(Sound &b, const Midi &m, bool muted = false) {
        auto *l = b.at(0), *r = b.at(1);
        Block block{b.size(), l, r, l, r};
        if (is.id == "clockwork") {
            block.rolls = running;
            block.bpm = 120;
            block.sixteenth = beat;
            block.located = true;
            if (running) beat += 8.0 * block.n / getSampleRate();
        }
        play(block, m, muted);
    }
    void open(const std::string &state) { if (!restore(state)) std::abort(); }
};
} // namespace
