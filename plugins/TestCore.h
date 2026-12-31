#pragma once
// The old tests use the same host buffers, listener and clock for either
// processor. Only these test executables link the host's framework.
#include "Core.h"
#include <fstream>
#include <juce_audio_utils/juce_audio_utils.h>

namespace native { bool isMain() { return juce::MessageManager::getInstance()->isThisTheMessageThread(); } }
namespace {
juce::String operator+(const std::string &a, const juce::String &b) {
    return juce::String(a) + b;
}
juce::File baked;
std::string resource(const char *name) {
    // Read the same bytes bundle-check compares to the packed entries.
    const std::string key(name);
    const auto host = baked.getChildFile("host/plugin.json");
    const auto file = key == "plugin.json" && host.existsAsFile() ? host
        : key.find('/') != std::string::npos ? baked.getChildFile("page").getChildFile(key.substr(key.find('/') + 1))
        : baked.getChildFile(name);
    std::ifstream stream(file.getFullPathName().toStdString(), std::ios::binary);
    if (!stream) throw std::runtime_error("Missing " + key);
    return {std::istreambuf_iterator<char>(stream), {}};
}
class ShellProcessor : public Core, private juce::Timer {
    void timerCallback() override { Core::timerCallback(); }

  public:
    ShellProcessor() { startTimerHz(60); }
    ~ShellProcessor() override { stopTimer(); }
    void addListener(juce::AudioProcessorListener *listener) {
        notify = [listener](char kind, int index, float v) {
            if (kind == 'p')
                listener->audioProcessorChanged(nullptr, juce::AudioProcessorListener::ChangeDetails{}
                    .withProgramChanged(true));
            if (kind == '=')
                listener->audioProcessorParameterChanged(nullptr, index, v);
            if (kind == '(')
                listener->audioProcessorParameterChangeGestureBegin(nullptr, index);
            if (kind == ')')
                listener->audioProcessorParameterChangeGestureEnd(nullptr, index);
        };
    }
    void removeListener(juce::AudioProcessorListener *) { notify = {}; }
    void setNonRealtime(bool b) { setOffline(b); }
    bool running = false;
    double beat = 0;
    void processBlock(juce::AudioBuffer<float> &b, juce::MidiBuffer &m, bool muted = false) {
        auto *l = b.getWritePointer(0);
        auto *r = b.getWritePointer(1);
        Block block{b.getNumSamples(), l, r, l, r};
        if (is.id == "clockwork") {
            block.rolls = running;
            block.bpm = 120;
            block.sixteenth = beat;
            block.located = true;
            if (running) beat += 8.0 * block.n / getSampleRate();
        }
        play(block, m, muted);
    }
    void processBlockBypassed(juce::AudioBuffer<float> &b, juce::MidiBuffer &m) { processBlock(b, m, true); }
    void getStateInformation(juce::MemoryBlock &b) {
        auto s = save();
        b.replaceAll(s.data(), s.size());
    }
    void setStateInformation(const void *data, int size) {
        if (!restore({static_cast<const char *>(data), size_t(size)}))
            std::abort();
    }
};
} // namespace
