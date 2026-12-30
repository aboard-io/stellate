// The app (not a plug-in): its input is on from the start.
// JUCE mutes it until a bar over the page is pressed, so a recording would be silent. The engine lets the input out
// only where a track is armed or monitored, so there is nothing here for the mute to guard against.
#include <juce_audio_plugin_client/detail/juce_CheckSettingMacros.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_audio_plugin_client/Standalone/juce_StandaloneFilterWindow.h>

extern int (*s88DeviceLatency)();
extern void (*s88AppOpened)();

namespace {
void inputOn() {
    if (auto* app = juce::StandalonePluginHolder::getInstance()) app->getMuteInputValue().setValue(false);
}
int deviceLatency() {
    if (auto* app = juce::StandalonePluginHolder::getInstance())
        if (auto* device = app->deviceManager.getCurrentAudioDevice())
            return device->getInputLatencyInSamples() + device->getOutputLatencyInSamples();
    return 0;
}
const bool set = [] { s88DeviceLatency = deviceLatency; s88AppOpened = inputOn; return true; }();
} // namespace
