// s88-plugin-host.app: the process of one VST3 or Audio Unit (docs/PLUGIN-HOSTING.md 1). An app of its own so that the
// plug-in's window can be, with no place in the Dock. STELLATE 88 starts it; nobody else has a use for it.
//   --serve           hosts one plug-in, as SandboxServer.cpp has it
//   --scan <what>     what a bundle (or an Audio Unit's id) has in it
//   --units [maker]   the Audio Units this Mac knows of, by name alone
#include "JucePlugin.h"
#import <AppKit/AppKit.h>
#include <juce_gui_basics/juce_gui_basics.h>

int main(int argc, char** argv) {
    using namespace s88::host;
    const std::string what = argc > 1 ? argv[1] : "", which = argc > 2 ? argv[2] : "";
    if (what != "--serve" && what != "--scan" && what != "--units") { std::fprintf(stderr, "s88-plugin-host is started by STELLATE 88\n"); return 1; }
    dieQuietly();
    dieWithTheApp();
    [NSApplication sharedApplication]; // (JUCE's loop is this one's, and does not make it)
    const juce::ScopedJuceInitialiser_GUI juceIsUp;
    auto* const messages = juce::MessageManager::getInstance();
    messages->setCurrentThreadAsMessageThread();
    // (macOS slows down an app with no window; this one plays)
    id<NSObject> const awake = [[NSProcessInfo processInfo] beginActivityWithOptions:NSActivityUserInitiatedAllowingIdleSystemSleep | NSActivityLatencyCritical reason:@"It plays a plug-in"];
    if (what == "--serve") {
        std::thread([] { serve({ loadJucePlugin, [](std::function<void()> f) { juce::MessageManager::callAsync(std::move(f)); } }); }).detach();
        messages->runDispatchLoop();
    } else {
        std::string error;
        const auto found = what == "--units" ? listAudioUnits(which) : scanJucePlugin(which, &error);
        tellScan(found, error);
    }
    [[NSProcessInfo processInfo] endActivity:awake];
    std::_Exit(0); // (a plug-in's last words are not waited for)
}
