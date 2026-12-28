// The app (not a plug-in): its input is on from the start, and what its output is called.
// JUCE mutes it until a bar over the page is pressed, so a recording would be silent. The engine lets the input out
// only where a track is armed or monitored, so there is nothing here for the mute to guard against.
#include <juce_audio_plugin_client/detail/juce_CheckSettingMacros.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include <juce_audio_plugin_client/Standalone/juce_StandaloneFilterWindow.h>

extern void (*s88AppOpened)();
extern juce::String (*s88AppDevice)();

namespace {
void inputOn() {
    if (auto* app = juce::StandalonePluginHolder::getInstance()) app->getMuteInputValue().setValue(false);
}
juce::String device() {
    auto* const app = juce::StandalonePluginHolder::getInstance();
    auto* const d = app != nullptr ? app->deviceManager.getCurrentAudioDevice() : nullptr;
    return d != nullptr ? d->getName() : juce::String();
}
const bool set = [] { s88AppOpened = inputOn; s88AppDevice = device; return true; }();
} // namespace
