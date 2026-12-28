// The window of a VST3 or an Audio Unit (docs/PLUGIN-HOSTING.md 5): its maker's own, in a panel that floats over STELLATE 88
// while that is the app in front. Only s88-plugin-host.app has it. The message thread's, all of it.
#pragma once
#include <juce_gui_basics/juce_gui_basics.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <functional>
#include <memory>
#include <string>

namespace s88::host {

class PluginWindow {
public:
    virtual ~PluginWindow() = default;
    virtual void front() = 0;

    struct Told {
        std::function<void()> closed;                 // by its red button: whoever has it lets it go, later
        std::function<void(const std::string&)> key;  // one that the plug-in had no use for: "space", "undo", "redo"
        std::function<void()> tick;                   // thirty times a second, while it is there
    };
    // unseen: made, but not shown (a test's). Null: it has no window, and why says so
    struct Asked { std::string title; bool unseen = false; };
    static std::unique_ptr<PluginWindow> open(juce::AudioPluginInstance& p, const Asked& a, Told told, std::string& why);
};

} // namespace s88::host
