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
        release();
        // AudioProcessorPlayer reuses one buffer but doesn't reserve it.
        // Give it storage once, before the first write, even with no timer.
        supplyPlayer = standalone;
        if (standalone) player.ensureSize(liveBytes);
    }

    void release() {
        queue.reset();
        buffer = nullptr;
        supplyPlayer = false;
    }

    void begin(juce::MidiBuffer& midi, bool offline, int frames, const int* delay) {
        midi.clear();
        if (supplyPlayer) {
            player.clear();
            player.swapWith(midi);
            supplyPlayer = false;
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
    juce::MidiBuffer player;
    bool supplyPlayer = false;
    juce::MidiBuffer* buffer = nullptr;
    int remaining = 0;

    bool send(const Engine::MidiOut& e, int frame) override {
        if (!remaining || !buffer->addEvent(e.b, e.n, frame)) return false;
        --remaining;
        return true;
    }
};

} // namespace s88
