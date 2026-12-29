// Host boundary only. No device, message loop or plugin scanner.
#define S88_TEST_RT_ALLOC_GUARD
#define S88_TEST_RT_ALLOC_GUARD_IMPL
#ifdef __APPLE__
#define S88_TEST_WRAP_DARWIN
#endif
#include "s88_test_kit.h"
#include "PluginMidiOutput.h"

using namespace s88;

int main() {
    auto output = std::make_unique<PluginMidiOutput>();
    const int delays[] {0, 32, 0, 0};
    const Engine::MidiOut on {3, 1, 3, {0x90, 60, 100}}, off {7, 2, 3, {0x80, 60, 64}};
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
    std::puts("PASS fresh live and offline MIDI, standalone backpressure and session reset");
}
