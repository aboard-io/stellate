// The JUCE end of the plugin MIDI queue.
#pragma once
#include "PluginBlock.h"
#include <limits>
#include <juce_audio_basics/juce_audio_basics.h>

namespace s88 {

class PluginMidiOutput final : private PluginMidi::Output {
public:
    PluginMidi queue;

    void prepare(bool standalone) {
        withdraw();
        // AudioProcessorPlayer reuses one buffer but doesn't reserve it.
        // After withdrawal at most one slot is still in the audio thread's
        // swap. Prepare the other one and publish it for a single block.
        if (standalone) {
            auto& slot = players[players[0].busy.load() ? 1 : 0];
            slot.midi.ensureSize(liveBytes);
            slot.busy.store(true);
            pending.store(&slot);
        }
        queue.reset();
    }

    void release() {
        withdraw();
        queue.reset();
    }

    void begin(juce::MidiBuffer& midi, bool offline, int frames, const int* delay) {
        if (frames < 0) return;
        midi.clear();
        if (pending.load()) {
            if (auto* slot = pending.exchange(nullptr)) {
                slot->midi.swapWith(midi);
                slot->busy.store(false);
            }
        }
        buffer = &midi;
        remaining = offline ? std::numeric_limits<int>::max() : liveEvents;
        queue.begin(*this, frames, delay);
    }

    void finish() {
        queue.finish();
        buffer = nullptr;
    }

private:
    // JUCE 9's AU, AUv3 and VST3 wrappers reserve 2048 bytes per buffer
    // during setup. Budget nine bytes per short message (including time
    // and length). A custom live caller must reserve the same minimum.
    // Offline addEvent may grow even a brand new buffer owned by the host.
    static constexpr int liveBytes = 2048, liveEvents = liveBytes / 9;
    struct Player { juce::MidiBuffer midi; std::atomic<bool> busy {false}; };
    Player players[2];
    std::atomic<Player*> pending {nullptr};
    // prepare/release are serialized by the processor's studioLock.
    void withdraw() {
        if (auto* slot = pending.exchange(nullptr)) slot->busy.store(false);
    }
    juce::MidiBuffer* buffer = nullptr;
    int remaining = 0;

    bool send(const Engine::MidiOut& e, int frame) override {
        if (!remaining || !buffer->addEvent(e.b, e.n, frame)) return false;
        --remaining;
        return true;
    }
};

} // namespace s88
