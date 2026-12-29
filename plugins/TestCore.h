#pragma once
// The old tests use the same host buffers, listener and clock for either
// processor. Only these test executables link the host's framework.
#include "Core.h"
#include <juce_audio_utils/juce_audio_utils.h>

namespace native { bool isMain() { return juce::MessageManager::getInstance()->isThisTheMessageThread(); } }
namespace {
juce::String operator+(const std::string &a, const juce::String &b) {
    return juce::String(a) + b;
}
juce::File baked;
std::string resource(const char *name) {
    return baked.getChildFile(name).loadFileAsString().toStdString();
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
    void processBlock(juce::AudioBuffer<float> &b, juce::MidiBuffer &m, bool muted = false) {
        auto *l = b.getWritePointer(0);
        auto *r = b.getWritePointer(1);
        play(Block{b.getNumSamples(), l, r, l, r}, m, muted);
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
