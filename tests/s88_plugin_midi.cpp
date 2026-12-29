// Host boundary only. No device, message loop or plugin scanner.
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#ifdef __APPLE__
#define S88_TEST_WRAP_DARWIN
#endif
#include "s88_test_kit.h"
#include "PluginMidiOutput.h"
#include <thread>

using namespace s88;

int main() {
    auto output = std::make_unique<PluginMidiOutput>();
    const int delays[] {0, 32, 0, 0};
    const Engine::MidiOut on {3, 1, 3, {0x90, 60, 100}}, off {7, 2, 3, {0x80, 60, 64}};
    bool ordered = true, retained = true, clean = true;
    for (bool prepare : {false, true}) {
        juce::MidiBuffer current, next;
        current.ensureSize(2048);
        if (!prepare) next.ensureSize(2048);
        output->prepare(false);
        output->begin(current, false, 32, delays);
        output->queue.event(on);
        output->queue.event({3, 1, 3, {0x80, 60, 64}});
        output->finish();
        int i = 0;
        for (const auto m : current)
            ordered &= m.samplePosition == 3 && m.data[0] == (i++ ? 0x80 : 0x90);
        ordered &= i == 2;

        output->begin(current, false, 32, delays);
        if (prepare) output->prepare(true);
        else output->release();
        s88test::ScopedNoAlloc guard;
        output->queue.event(on);
        output->queue.event(off);
        output->finish();
        retained &= current.getNumEvents() == 1 && (*current.begin()).samplePosition == 3;
        output->begin(next, false, 32, delays);
        output->queue.event({4, 1, 3, {0x90, 62, 100}});
        output->finish();
        clean &= next.getNumEvents() == 1 && (*next.begin()).data[1] == 62;
        if (guard.allocCount() || guard.freeCount()) return 7;
    }
    if (!ordered) std::puts("FAIL same-frame on then off");
    if (!retained) std::puts("FAIL lifecycle change disconnected the in-flight buffer");
    if (!clean) std::puts("FAIL prior session events in the next buffer");
    if (!ordered || !retained || !clean) return 8;

    // Race the control-side handoff against borrowing, sending and returning
    // storage. Every block must finish even if its session ends mid-write.
    juce::MidiBuffer live;
    live.ensureSize(2048);
    std::atomic<bool> started {false}, done {false};
    std::thread control([&] {
        while (!started.load()) std::this_thread::yield();
        for (int i = 0; i < 10000; ++i) {
            output->prepare(true);
            output->release();
        }
        done.store(true);
    });
    bool intact = true;
    {
        s88test::ScopedNoAlloc guard;
        started.store(true);
        do {
            output->begin(live, false, 32, delays);
            for (int i = 0; i < 64; ++i) output->queue.event(on);
            output->finish();
            intact &= live.getNumEvents() == 64;
        } while (!done.load());
        intact &= !guard.allocCount() && !guard.freeCount();
    }
    control.join();
    if (!intact) return 9;

    // Also exercise a custom caller with no reserve. JUCE must allocate
    // its initial storage there, just as it does for a fresh offline buffer.
    enum Mode { Live, Offline, Unreserved };
    for (auto mode : {Live, Offline, Unreserved}) {
        output->prepare(false);
        int count = 0;
        for (int i = 0; i <= 10000; ++i) {
            juce::MidiBuffer fresh;
            if (mode == Live) fresh.ensureSize(2048);
            s88test::ScopedNoAlloc guard;
            output->begin(fresh, mode == Offline, 32, delays);
            if (i < 10000) {
                output->queue.event(on);
                output->queue.event(off);
            }
            output->finish();
            if (mode == Live && (guard.allocCount() || guard.freeCount())) return 1;
            if (fresh.getNumEvents() != (i == 0 || i == 10000 ? 1 : 2)) return 2;
            for (const auto m : fresh) {
                if (m.samplePosition != (m.data[0] == 0x90 ? 3 : 7)) return 2;
                ++count;
            }
        }
        if (count != 20000) return 3;
    }

    juce::MidiBuffer player;
    output->prepare(true);
    int sent = 0;
    for (int i = 0; i < 5; ++i) {
        s88test::ScopedNoAlloc guard;
        output->begin(player, false, 32, delays);
        if (!i) for (int j = 0; j < 1000; ++j) output->queue.event(off);
        output->finish();
        if (guard.allocCount() || guard.freeCount()) return 4;
        sent += player.getNumEvents();
    }
    if (sent != 4 * (2048 / 9)) return 5;
    for (bool prepare : {false, true}) {
        output->begin(player, false, 32, delays);
        output->queue.event(off);
        output->finish();
        if (prepare) output->prepare(true);
        else output->release();
        output->begin(player, false, 32, delays);
        output->finish();
        if (!player.isEmpty()) return 6;
    }
    std::puts("PASS fresh live and offline MIDI, standalone backpressure, arrival order and overlapping resets");
}
