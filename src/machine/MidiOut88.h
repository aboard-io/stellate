// The IO-88's MIDI out (spec 60, 13.1): the engine's MIDI out (a track's notes, its controllers, the clock) to the
// computer's MIDI destinations, as the browser sends it to Web MIDI's (ui/midi-io.js) and the plugin to its host.
// The sound chips' thread hands each block's events over (block(): each at the time its frame is heard on the steady
// clock, moved by its port's offset); the machine's loop drains them (drain()) to the destination each port A..D is
// routed to (host::midiSend, which schedules by that time). One pusher, one drainer: a ring, no locks on the chips'
// side and no memory taken after it is made. The routing is the screen's (M.midiSetup's out: a destination's name a
// port, '' none) behind a mutex the chips never touch. No SDL, no platform: tests/s88nativemidi.cpp drives it.
#pragma once
#include "Engine.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cstdint>
#include <mutex>
#include <string>

namespace s88m {

class MidiOut88 {
public:
    struct Msg { int64_t ns = 0; uint8_t port = 0, n = 0; uint8_t b[3] = {}; };
    static constexpr uint32_t kSize = 4096; // messages (a power of two)

    // the chips' thread: a block's events (Engine::midiOut); heardNs: when the block's first frame is heard (the steady
    // clock, ns), rate: the chips' rate. Each port's offset (Engine::outOffsetMs, ms; negative: early) moves its own.
    // What does not fit waits for no one: it is counted and let go
    void block(const s88::Engine::MidiOut* ev, int n, int64_t heardNs, double rate, const int offsetMs[4]) {
        for (int i = 0; i < n; ++i) {
            const int p = std::clamp(int(ev[i].port), 1, 4) - 1;
            const uint32_t at = w.load(std::memory_order_relaxed);
            if (at - r.load(std::memory_order_acquire) >= kSize) { lost.fetch_add(1, std::memory_order_relaxed); continue; }
            Msg& m = ring[at & (kSize - 1)];
            m.ns = heardNs + int64_t(double(ev[i].offset) / rate * 1e9 + 0.5) + int64_t(offsetMs[p]) * 1000000;
            m.port = uint8_t(p + 1);
            m.n = uint8_t(std::clamp(int(ev[i].n), 1, 3));
            m.b[0] = ev[i].b[0]; m.b[1] = ev[i].b[1]; m.b[2] = ev[i].b[2];
            w.store(at + 1, std::memory_order_release);
        }
    }
    // the drainer: every message waiting, in the order made, to sink(dest, bytes, n, ns) for the destination its port
    // goes to (none: let go); how many went
    template <class F> int drain(F&& sink) {
        std::array<std::string, 4> to;
        { const std::lock_guard<std::mutex> g(lock); to = dest; }
        int sent = 0;
        for (uint32_t i = r.load(std::memory_order_relaxed), end = w.load(std::memory_order_acquire); i != end; ++i) {
            const Msg& m = ring[i & (kSize - 1)];
            const std::string& d = to[size_t(m.port - 1)];
            if (!d.empty()) { sink(d, m.b, int(m.n), m.ns); ++sent; }
            r.store(i + 1, std::memory_order_release);
        }
        return sent;
    }
    // port p (0..3) to a destination by its name ('' none); any thread but the chips'
    void route(int p, const std::string& name) { if (p < 0 || p > 3) return; const std::lock_guard<std::mutex> g(lock); dest[size_t(p)] = name; }
    std::string routeOf(int p) const { if (p < 0 || p > 3) return {}; const std::lock_guard<std::mutex> g(lock); return dest[size_t(p)]; }
    uint32_t dropped() const { return lost.load(std::memory_order_relaxed); }

private:
    std::array<Msg, kSize> ring {};
    std::atomic<uint32_t> w { 0 }, r { 0 }, lost { 0 };
    mutable std::mutex lock;
    std::array<std::string, 4> dest;
};

} // namespace s88m
